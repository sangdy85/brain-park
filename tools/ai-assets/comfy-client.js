// ComfyUI 로컬 API 클라이언트 (Node 18+ 기본 fetch 사용, 설치할 것 없음)
//   GET  /system_stats       서버·GPU 상태
//   GET  /object_info        설치된 노드 스키마 (체크포인트·샘플러 목록 확인)
//   POST /upload/image       기준 이미지 등록 (LoadImage 노드 입력)
//   POST /prompt             작업 제출 (클라이언트가 정한 prompt_id(UUID)를 함께 보냄)
//   GET  /queue              실행 중·대기 작업
//   GET  /history/{id}       완료 기록 (출력 이미지·오류)
//   GET  /view               결과 이미지 받기
//   POST /free               (선택) 메모리 부족 뒤 모델·캐시 비우기
// 원칙
//   - GET은 정해진 횟수만큼만 재시도한다
//   - POST /prompt는 자동으로 다시 보내지 않는다. 제한 시간이 지나면 같은 prompt_id가 큐·기록에 있는지 먼저 확인하고,
//     확인되지 않으면 SUBMIT_UNCONFIRMED 오류를 낸다 (중복 생성 방지)
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const { assertLocalUrl } = require('./config');

class ComfyError extends Error {
  constructor(code, message, extra = {}) { super(message); this.name = 'ComfyError'; this.code = code; Object.assign(this, extra); }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const uuid = () => crypto.randomUUID();

const OOM_RE = /out of memory|OutOfMemory|CUDA error: out of memory|not enough memory|allocat(e|ion) .*memory|DefaultCPUAllocator/i;

function classifyFetchError(e, what, timeoutMs) {
  if (e instanceof ComfyError) return e;
  const cause = e && (e.cause || e);
  const code = (cause && cause.code) || (cause && Array.isArray(cause.errors) && cause.errors[0] && cause.errors[0].code);
  if (e && (e.name === 'TimeoutError' || e.name === 'AbortError')) return new ComfyError('TIMEOUT', `${what}: ${timeoutMs}ms 안에 응답이 없어요`);
  if (code === 'ECONNREFUSED' || code === 'ECONNRESET' || code === 'EHOSTUNREACH' || code === 'UND_ERR_SOCKET' || code === 'UND_ERR_CONNECT_TIMEOUT')
    return new ComfyError('SERVER_DOWN', `${what}: ComfyUI 서버에 연결할 수 없어요 (${code}). ComfyUI가 켜져 있는지 확인해 주세요`);
  return new ComfyError('NETWORK', `${what}: ${e && e.message || e}`);
}

class ComfyClient {
  constructor(opts = {}) {
    this.base = assertLocalUrl(opts.url || 'http://127.0.0.1:8188');
    const c = opts.client || {};
    this.requestTimeoutMs = c.requestTimeoutMs ?? 15000;
    this.submitTimeoutMs = c.submitTimeoutMs ?? 30000;
    this.uploadTimeoutMs = c.uploadTimeoutMs ?? 60000;
    this.jobTimeoutMs = c.jobTimeoutMs ?? 600000;
    this.pollIntervalMs = c.pollIntervalMs ?? 1500;
    this.getRetries = c.getRetries ?? 2;
    this.retryBackoffMs = c.retryBackoffMs ?? 800;
    this.clientId = opts.clientId || `brainpark-${uuid()}`;
    this.errorLog = opts.errorLog || null; // 파일 경로 (JSON Lines)
    this.errors = [];
    this.fetch = opts.fetch || globalThis.fetch;
  }

  logError(err, ctx = {}) {
    const rec = { time: new Date().toISOString(), code: err.code || 'ERROR', message: err.message, ...ctx };
    this.errors.push(rec);
    if (this.errorLog) { try { fs.appendFileSync(this.errorLog, JSON.stringify(rec) + '\n'); } catch (e) { /* 기록 실패는 무시 */ } }
    return rec;
  }

  async _req(method, path, { body, headers, timeoutMs, raw } = {}) {
    const t = timeoutMs || this.requestTimeoutMs;
    let res;
    try {
      res = await this.fetch(this.base + path, { method, body, headers, signal: AbortSignal.timeout(t) });
    } catch (e) { throw classifyFetchError(e, `${method} ${path}`, t); }
    if (!res.ok) {
      let detail = '';
      try { detail = await res.text(); } catch (e) { /* 무시 */ }
      let json = null; try { json = JSON.parse(detail); } catch (e) { /* 무시 */ }
      throw new ComfyError(`HTTP_${res.status}`, `${method} ${path}: HTTP ${res.status} ${detail.slice(0, 400)}`, { status: res.status, body: json });
    }
    if (raw) return Buffer.from(await res.arrayBuffer());
    const txt = await res.text();
    try { return txt ? JSON.parse(txt) : {}; } catch (e) { throw new ComfyError('BAD_RESPONSE', `${method} ${path}: JSON이 아닌 응답`); }
  }

  // GET은 서버가 잠깐 바쁠 때를 위해 정해진 횟수만큼 다시 시도 (서버 꺼짐은 바로 알림)
  async _get(path, opts = {}) {
    let last;
    for (let i = 0; i <= this.getRetries; i++) {
      try { return await this._req('GET', path, opts); }
      catch (e) {
        last = e;
        const retryable = e.code === 'TIMEOUT' || e.code === 'NETWORK' || (e.status >= 500 && e.status < 600);
        if (!retryable || i === this.getRetries) break;
        await sleep(this.retryBackoffMs * (i + 1));
      }
    }
    throw last;
  }

  systemStats() { return this._get('/system_stats'); }
  objectInfo(nodeClass) { return this._get(nodeClass ? `/object_info/${encodeURIComponent(nodeClass)}` : '/object_info', { timeoutMs: Math.max(this.requestTimeoutMs, 60000) }); }
  queue() { return this._get('/queue'); }
  history(promptId) { return this._get(`/history/${encodeURIComponent(promptId)}`); }
  view({ filename, subfolder = '', type = 'output' }) {
    const q = new URLSearchParams({ filename, subfolder, type });
    return this._get(`/view?${q}`, { raw: true, timeoutMs: Math.max(this.requestTimeoutMs, 60000) });
  }

  // 서버 상태 요약: 꺼져 있으면 {ok:false}
  async health() {
    try {
      const s = await this.systemStats();
      const dev = (s.devices || [])[0] || {};
      return { ok: true, version: s.system && s.system.comfyui_version, python: s.system && s.system.python_version, pytorch: s.system && s.system.pytorch_version,
        device: dev.name, vramTotal: dev.vram_total, vramFree: dev.vram_free, ramTotal: s.system && s.system.ram_total, ramFree: s.system && s.system.ram_free, raw: s };
    } catch (e) { return { ok: false, code: e.code, error: e.message }; }
  }

  // 설치된 체크포인트 목록 (CheckpointLoaderSimple 입력 스키마에서 읽음)
  async listCheckpoints(info) {
    info = info || await this.objectInfo('CheckpointLoaderSimple');
    const node = info.CheckpointLoaderSimple;
    if (!node) throw new ComfyError('NODE_MISSING', 'CheckpointLoaderSimple 노드가 서버에 없어요');
    return comboOptions(node.input && node.input.required && node.input.required.ckpt_name);
  }

  // 기준 이미지 올리기. 같은 이름은 덮어써서 매번 새 파일이 쌓이지 않게 한다 (파일 이름에 내용 해시를 넣어 구분)
  async uploadImage(buf, filename, { subfolder = 'brainpark', overwrite = true } = {}) {
    const fd = new FormData();
    fd.append('image', new Blob([buf], { type: 'image/png' }), filename);
    fd.append('type', 'input');
    fd.append('subfolder', subfolder);
    fd.append('overwrite', overwrite ? 'true' : 'false');
    const r = await this._req('POST', '/upload/image', { body: fd, timeoutMs: this.uploadTimeoutMs });
    if (!r || !r.name) throw new ComfyError('BAD_RESPONSE', '/upload/image 응답에 name이 없어요');
    // LoadImage 입력 값: 하위 폴더가 있으면 "폴더/파일"
    return { ...r, loadImageValue: r.subfolder ? `${r.subfolder}/${r.name}` : r.name };
  }

  // 이 prompt_id가 이미 서버에 있는지: running / pending / history / null
  async findJob(promptId) {
    const q = await this.queue();
    const has = list => (list || []).some(it => Array.isArray(it) ? it[1] === promptId : it && it.prompt_id === promptId);
    if (has(q.queue_running)) return 'running';
    if (has(q.queue_pending)) return 'pending';
    const h = await this.history(promptId);
    if (h && h[promptId]) return 'history';
    return null;
  }

  // 작업 제출. 자동 재제출 없음
  async submitPrompt(graph, { promptId = uuid() } = {}) {
    const body = JSON.stringify({ prompt: graph, client_id: this.clientId, prompt_id: promptId, extra_data: { brainpark: true } });
    try {
      const r = await this._req('POST', '/prompt', { body, headers: { 'Content-Type': 'application/json' }, timeoutMs: this.submitTimeoutMs });
      if (r.node_errors && Object.keys(r.node_errors).length && !r.prompt_id) throw new ComfyError('PROMPT_INVALID', '워크플로 검증 실패', { nodeErrors: r.node_errors });
      return { promptId: r.prompt_id || promptId, number: r.number, recovered: false };
    } catch (e) {
      if (e.code === 'HTTP_400') {
        const b = e.body || {};
        const msg = JSON.stringify(b).slice(0, 2000);
        const missing = /value_not_in_list|not in list|ckpt_name/i.test(msg) && /ckpt_name|safetensors|checkpoint/i.test(msg);
        throw new ComfyError(missing ? 'MODEL_MISSING' : 'PROMPT_INVALID', missing ? '체크포인트(모델)가 서버에 없어요. models/checkpoints 폴더를 확인해 주세요' : `워크플로 검증 실패: ${(b.error && b.error.message) || msg}`, { nodeErrors: b.node_errors, body: b });
      }
      if (e.code === 'TIMEOUT' || e.code === 'NETWORK') {
        // 서버가 받았는지 모르는 상태: 다시 보내기 전에 같은 prompt_id를 찾는다
        for (let i = 0; i < 3; i++) {
          await sleep(this.retryBackoffMs * (i + 1));
          let where = null;
          try { where = await this.findJob(promptId); } catch (e2) { if (e2.code === 'SERVER_DOWN') break; }
          if (where) return { promptId, recovered: true, where };
        }
        throw new ComfyError('SUBMIT_UNCONFIRMED', `작업 제출 응답이 없고 서버에서 같은 작업(${promptId})을 찾지 못했어요. 중복을 막기 위해 다시 보내지 않았어요. 'retry' 명령이 먼저 서버 기록을 확인한 뒤 다시 보내요`, { promptId });
      }
      throw e;
    }
  }

  // 완료까지 기다리기. 성공: {status:'success', outputs, images:[{filename,subfolder,type,nodeId}]}
  async waitForJob(promptId, { timeoutMs = this.jobTimeoutMs, onProgress } = {}) {
    const t0 = Date.now();
    let lastState = '';
    while (Date.now() - t0 < timeoutMs) {
      const h = await this.history(promptId);
      const rec = h && h[promptId];
      if (rec) return parseHistory(promptId, rec);
      const q = await this.queue();
      const running = (q.queue_running || []).some(it => it[1] === promptId);
      const pendIdx = (q.queue_pending || []).findIndex(it => it[1] === promptId);
      const state = running ? 'running' : pendIdx >= 0 ? `pending#${pendIdx + 1}` : 'unknown';
      if (state !== lastState && onProgress) onProgress(state);
      lastState = state;
      await sleep(this.pollIntervalMs);
    }
    throw new ComfyError('JOB_TIMEOUT', `작업 ${promptId}이(가) ${Math.round(timeoutMs / 1000)}초 안에 끝나지 않았어요. 서버에서 계속 실행 중일 수 있어요 ('status' 명령으로 확인)`, { promptId });
  }

  async free({ unloadModels = true, freeMemory = true } = {}) {
    try { await this._req('POST', '/free', { body: JSON.stringify({ unload_models: unloadModels, free_memory: freeMemory }), headers: { 'Content-Type': 'application/json' } }); return true; }
    catch (e) { return false; }
  }
}

function comboOptions(spec) {
  if (!spec) return [];
  // 예전 형식: [[옵션...], {...}] / 새 형식: ["COMBO", {options:[...]}]
  if (Array.isArray(spec[0])) return spec[0].slice();
  if (spec[0] === 'COMBO' && spec[1] && Array.isArray(spec[1].options)) return spec[1].options.slice();
  return [];
}

function parseHistory(promptId, rec) {
  const st = rec.status || {};
  const msgs = st.messages || [];
  const errMsg = msgs.find(m => m[0] === 'execution_error');
  if (st.status_str === 'error' || errMsg) {
    const d = (errMsg && errMsg[1]) || {};
    const text = `${d.exception_type || ''} ${d.exception_message || ''}`.trim() || '실행 오류';
    const oom = OOM_RE.test(text);
    throw new ComfyError(oom ? 'OOM' : 'EXECUTION_ERROR', oom ? `GPU/메모리 부족: ${text}` : `생성 실패 (노드 ${d.node_type || d.node_id || '?'}): ${text}`, { promptId, node: d.node_id, nodeType: d.node_type });
  }
  if (msgs.some(m => m[0] === 'execution_interrupted')) throw new ComfyError('INTERRUPTED', '작업이 중단되었어요', { promptId });
  const images = [];
  for (const [nodeId, out] of Object.entries(rec.outputs || {})) for (const im of out.images || []) if (im.type !== 'temp') images.push({ ...im, nodeId });
  if (!images.length) throw new ComfyError('NO_OUTPUT', '작업은 끝났지만 저장된 이미지가 없어요 (SaveImage 노드 확인)', { promptId });
  return { status: 'success', promptId, outputs: rec.outputs, images };
}

module.exports = { ComfyClient, ComfyError, comboOptions, parseHistory, OOM_RE, uuid };
