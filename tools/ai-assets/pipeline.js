// 생성 파이프라인: 계획(dry-run) → 기준 이미지 업로드 → 작업 제출 → 완료 확인 → 다운로드 → 후처리 → 검수 대기
// 그리고 검수(승인·반려·재생성)와 게임 설치(승인된 것만, 기존 파일 덮어쓰지 않음)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const PNG = require('./png');
const IO = require('./image-ops');
const WF = require('./workflow');
const P = require('./prompts');
const { ComfyError, uuid } = require('./comfy-client');
const { workflowPath } = require('./config');
const { displayStatus } = require('./state');

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
const FATAL = new Set(['SERVER_DOWN', 'MODEL_MISSING', 'NODE_MISSING', 'SAMPLER_MISSING', 'SCHEDULER_MISSING', 'LOCKED', 'WORKFLOW_ROLE']);

function typeFolder(a) { return a.target ? path.dirname(a.target.path).split('/').pop() : 'trial'; }
function outDir(cfg, a) { return path.join(cfg.generatedDir, typeFolder(a), IO.safeName(a.assetId)); }
function approvedPath(cfg, a) { return path.join(cfg.approvedDir, typeFolder(a), a.target ? path.basename(a.target.path) : `${IO.safeName(a.assetId)}.png`); }

function referencePath(cfg, a) {
  if (!a.referenceImage) return null;
  const p = path.join(cfg.referencesDir, a.referenceImage);
  return fs.existsSync(p) ? p : null;
}

// 지금 이 에셋의 대표 결과 이미지 (승인본 > 현재 시도의 가공본)
function bestImage(ctx, id) {
  const s = ctx.state.get(id); if (!s) return null;
  if (s.reviewStatus === 'approved' && s.approvedPath && fs.existsSync(s.approvedPath)) return { path: s.approvedPath, raw: (ctx.state.attempt(id, s.approvedAttempt) || {}).rawPath };
  const at = ctx.state.attempt(id);
  return at && at.processedPath && fs.existsSync(at.processedPath) ? { path: at.processedPath, raw: at.rawPath } : null;
}

function nextSeed(ctx, a, opts) {
  if (opts.seed != null) return Number(opts.seed);
  const s = ctx.state.get(a.assetId);
  const n = s ? s.attempts.filter(x => x.method !== 'recolor').length : 0;
  // 재생성 요청이거나 --new-seed면 시드를 바꾼다 (기록에 남으므로 재현 가능)
  const bump = opts.newSeed || (s && s.reviewStatus === 'regenerate') ? n : 0;
  return (a.seed + bump * 1000003) % 2147483647;
}

// 실행 계획 (서버에 아무것도 보내지 않음)
function plan(ctx, a, opts = {}) {
  const { cfg } = ctx, g = cfg.generation;
  let method = opts.method || 'auto';
  let ref = opts.sourceImage || null;
  if (!ref && opts.sourceFrom) {
    // 다른 에셋의 결과를 기준으로 속성 변형 (흰 배경 원본이 있으면 그것을, 없으면 가공본)
    const b = bestImage(ctx, opts.sourceFrom);
    if (!b) return { assetId: a.assetId, method, blocked: `변형 기준(${opts.sourceFrom})의 결과가 아직 없어요. 먼저 ${opts.sourceFrom}을(를) 생성해 주세요` };
    ref = b.raw && fs.existsSync(b.raw) ? b.raw : b.path;
  }
  if (!ref && !opts.sourceFrom) ref = referencePath(cfg, a);
  if (method === 'auto') method = ref ? 'img2img' : 'txt2img';
  const p = { assetId: a.assetId, assetType: a.assetType, method, seed: null, checkpoint: opts.checkpoint || cfg.checkpoint || a.checkpoint,
    width: g.width, height: g.height, steps: g.steps, cfg: g.cfg, sampler: g.sampler, scheduler: g.scheduler,
    positive: a.positivePrompt + (opts.extraPrompt ? `, ${opts.extraPrompt}` : ''), negative: a.negativePrompt,
    target: a.target, outDir: outDir(cfg, a) };
  if (method === 'recolor') {
    const from = opts.from || 'mon.slime', src = bestImage(ctx, from);
    p.from = from; p.source = src && src.path; p.color = opts.color || P.ELEMENT_COLOR[a.element] || a.color;
    if (!p.source) p.blocked = `색 변형 원본(${from})의 결과 이미지가 아직 없어요. 먼저 ${from}을(를) 생성해 주세요`;
    return p;
  }
  p.seed = nextSeed(ctx, a, opts);
  if (method === 'img2img') {
    if (!ref) { p.blocked = `기준 이미지가 없어요: ${a.referenceImage ? path.join(cfg.referencesDir, a.referenceImage) : '(지정 안 됨)'}`; }
    p.reference = ref;
    if (opts.variant) {
      const [lo, hi] = g.variantDenoise, d = opts.denoise != null ? Number(opts.denoise) : +((lo + hi) / 2).toFixed(2);
      if (d < lo || d > hi) throw new ComfyError('BAD_OPTION', `속성 변형 denoise는 ${lo}~${hi} 사이여야 해요 (받은 값 ${d})`);
      p.denoise = d;
    } else p.denoise = opts.denoise != null ? Number(opts.denoise) : g.img2imgDenoise;
    if (!(p.denoise > 0 && p.denoise <= 1)) throw new ComfyError('BAD_OPTION', `denoise 값이 올바르지 않아요: ${p.denoise}`);
  }
  p.workflowFile = workflowPath(cfg, method === 'img2img' ? 'img2img.api.json' : 'txt2img.api.json');
  const wf = WF.loadWorkflow(p.workflowFile);
  const { graph, roles } = WF.apply(wf, { seed: p.seed, steps: p.steps, cfg: p.cfg, sampler: p.sampler, scheduler: p.scheduler, denoise: p.denoise,
    positive: p.positive, negative: p.negative, checkpoint: p.checkpoint, width: p.width, height: p.height, image: method === 'img2img' ? 'brainpark/(upload).png' : undefined,
    filenamePrefix: `brainpark/${IO.safeName(a.assetId)}/plan` });
  if (roles.mode !== method) throw new ComfyError('WORKFLOW_ROLE', `${path.basename(p.workflowFile)}는 ${roles.mode} 워크플로인데 ${method}로 쓰려고 했어요`);
  p.roles = roles; p.graph = graph;
  return p;
}

// 중복 생성 방지: 이미 결과가 있으면 건너뜀 (--force로 무시)
function skipReason(ctx, a, opts) {
  if (opts.force) return null;
  const s = ctx.state.get(a.assetId);
  if (s && s.reviewStatus === 'approved') return '이미 승인된 그림이 있어요';
  if (s && (opts.method === 'recolor' || opts.variant) && s.attempts.some(x => x.method === opts.method && x.status === 'generated' && (opts.method === 'recolor' || x.variant))) return `같은 방식(${opts.method}${opts.variant ? ' 변형' : ''}) 결과가 이미 있어요 (--force로 다시)`;
  if (s && s.reviewStatus === 'pending-review' && opts.method !== 'recolor' && !opts.variant) return '검수 대기 중인 그림이 있어요 (반려·재생성 뒤 다시 만들거나 --force)';
  if (s && s.generationStatus === 'generating' && !s.inflight) return '생성 중으로 표시되어 있어요';
  if (a.target && fs.existsSync(path.join(ctx.cfg.repo, a.target.path)) && !opts.allowExistingGameFile) return `게임에 이미 그림 파일이 있어요 (${a.target.path})`;
  return null;
}

async function preflight(ctx) {
  const h = await ctx.client.health();
  if (!h.ok) throw new ComfyError(h.code || 'SERVER_DOWN', h.error || 'ComfyUI 서버에 연결할 수 없어요');
  const info = await ctx.client.objectInfo();
  return { health: h, info };
}

// 후처리: 배경 제거 → (외부 마스크면 내부 보호) → 알파 검증 → 정규화 → PNG/WebP → 체크섬
async function postprocess(ctx, a, rawPath, base) {
  const rawBuf = fs.readFileSync(rawPath);
  const raw = PNG.decode(rawBuf);
  const T = a.target || { size: [a.width, a.height], transparent: true, anchor: 'bottom' };
  const out = { rawPath, steps: [] };
  let img = raw;
  if (T.transparent) {
    let r = null;
    if (ctx.cfg.bgRemover && ctx.cfg.bgRemover.command) {
      try {
        const masked = await IO.externalRemoveBackground(rawPath, `${base}-mask.png`, ctx.cfg);
        const prot = IO.protectInterior(masked, raw, { maxHoleFrac: ctx.cfg.holeProtectFrac });
        r = { image: prot.image, method: 'external+protect-interior', restoredPixels: prot.restoredPixels, keptLargeHoles: prot.keptLargeHoles };
      } catch (e) { out.steps.push({ step: 'external-bg', error: e.message }); }
    }
    if (!r) r = IO.removeBackground(raw, ctx.cfg.bgOptions || {});
    img = r.image; out.steps.push({ step: 'remove-background', method: r.method, background: r.background, removedFrac: r.removedFrac, restoredPixels: r.restoredPixels });
    const v = IO.validateAlpha(img);
    out.alpha = v; out.steps.push({ step: 'validate-alpha', ok: v.ok, errors: v.errors, warnings: v.warnings });
    if (!v.ok) { out.ok = false; out.error = v.errors.join(' / '); }
    if (v.report.bbox) {
      const n = IO.normalize(img, { width: T.size[0], height: T.size[1], anchor: T.anchor || 'bottom' });
      img = n.image; out.placed = n.placed; out.anchorPoint = n.anchorPoint;
      out.steps.push({ step: 'normalize', size: T.size, anchor: T.anchor || 'bottom', placed: n.placed });
    }
  } else {
    // 배경 그림: 비율을 지키며 꽉 채운 뒤 가운데를 자른다
    const [W, H] = T.size, s = Math.max(W / raw.width, H / raw.height), w = Math.round(raw.width * s), h = Math.round(raw.height * s);
    const big = IO.resize(raw, w, h); img = IO.crop(big, { x: Math.round((w - W) / 2), y: Math.round((h - H) / 2), w: W, h: H });
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
    out.steps.push({ step: 'cover-resize', size: T.size });
  }
  const buf = PNG.encode(img);
  const processedPath = `${base}-processed.png`;
  fs.writeFileSync(processedPath, buf);
  // 다시 읽어서 저장이 맞는지 확인 (이미지 파일 검증)
  const back = PNG.decode(fs.readFileSync(processedPath));
  if (back.width !== img.width || back.height !== img.height) throw new Error('저장한 PNG를 다시 읽었더니 크기가 달라요');
  out.processedPath = processedPath; out.width = img.width; out.height = img.height; out.fileSize = buf.length; out.checksum = IO.sha256(buf);
  // 휴대폰용 절반 크기(-m): 게임 로더가 작은 화면에서 이 파일을 받는다 (모바일 로딩 최적화)
  const mobilePath = `${base}-processed-m.png`;
  fs.writeFileSync(mobilePath, PNG.encode(IO.resize(img, Math.max(1, Math.round(img.width / 2)), Math.max(1, Math.round(img.height / 2)))));
  out.mobilePath = mobilePath;
  const wp = await IO.toWebp(processedPath, `${base}-processed.webp`, ctx.cfg);
  if (wp.ok) await IO.toWebp(mobilePath, `${base}-processed-m.webp`, ctx.cfg);
  out.webp = wp.ok ? { path: `${base}-processed.webp`, tool: wp.tool, fileSize: fs.statSync(`${base}-processed.webp`).size } : { skipped: true, reason: wp.reason };
  if (out.ok === undefined) out.ok = true;
  return out;
}

// 에셋 하나 생성
async function runOne(ctx, a, opts = {}) {
  const { cfg, client, state, log = () => {} } = ctx;
  const reason = skipReason(ctx, a, opts);
  if (reason) return { assetId: a.assetId, result: 'skipped', reason };
  const p = plan(ctx, a, opts);
  if (p.blocked && opts.dryRun && (opts.from || opts.sourceFrom)) return { assetId: a.assetId, result: 'dry-run', reason: `${opts.method}${opts.variant ? ' 변형' : ''}: ${opts.from || opts.sourceFrom} 결과가 생긴 뒤 실행돼요`, plan: { method: opts.method, from: opts.from || opts.sourceFrom, denoise: opts.denoise } };
  if (p.blocked) return { assetId: a.assetId, result: 'blocked', reason: p.blocked };
  if (opts.dryRun) return { assetId: a.assetId, result: 'dry-run', plan: summarizePlan(p) };
  fs.mkdirSync(p.outDir, { recursive: true });

  if (p.method === 'recolor') {
    const attemptId = `${stamp()}-recolor`;
    const base = path.join(p.outDir, attemptId);
    const src = PNG.decode(fs.readFileSync(p.source));
    const rc = IO.recolor(src, { target: p.color });
    const rawPath = `${base}-raw.png`; fs.writeFileSync(rawPath, PNG.encode(rc.image));
    const pp = await postprocess(ctx, a, rawPath, base);
    const att = { attemptId, method: 'recolor', from: p.from, sourcePath: p.source, color: p.color, changedPixels: rc.changed, startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(),
      status: pp.ok ? 'generated' : 'invalid', rawPath, processedPath: pp.processedPath, mobilePath: pp.mobilePath, webp: pp.webp, width: pp.width, height: pp.height, fileSize: pp.fileSize, checksum: pp.checksum, post: pp.steps, error: pp.error };
    fs.writeFileSync(`${base}.json`, JSON.stringify({ asset: pick(a), attempt: att }, null, 1));
    state.addAttempt(a.assetId, att);
    state.update(a.assetId, { generationStatus: pp.ok ? 'generated' : 'error', reviewStatus: pp.ok ? 'pending-review' : 'none', imagePath: pp.processedPath, width: pp.width, height: pp.height, fileSize: pp.fileSize, checksum: pp.checksum, lastError: pp.ok ? null : { code: 'INVALID_IMAGE', message: pp.error } });
    return { assetId: a.assetId, result: pp.ok ? 'generated' : 'invalid', attemptId, processedPath: pp.processedPath, rawPath, error: pp.error };
  }

  const s0 = state.get(a.assetId);
  let promptId = null, attemptId = null, recovered = false;
  // 지난번에 응답을 못 받은 작업이 있으면 먼저 서버에서 찾는다 (중복 제출 방지)
  if (s0 && s0.inflight) {
    const where = await client.findJob(s0.inflight.promptId);
    if (where) { promptId = s0.inflight.promptId; attemptId = s0.inflight.attemptId; recovered = true; log(`${a.assetId}: 지난 작업 ${promptId}를 서버에서 찾았어요 (${where}). 새로 제출하지 않아요`); }
    else state.update(a.assetId, { inflight: null });
  }
  const { info } = await preflight(ctx);
  const problems = WF.validate(p.graph, p.roles, info);
  const fatal = problems.find(x => FATAL.has(x.code));
  if (fatal) throw new ComfyError(fatal.code, fatal.message);

  let att;
  if (!recovered) {
    attemptId = `${stamp()}-${p.method}-s${p.seed}`;
    let imageName;
    if (p.method === 'img2img') {
      const buf = fs.readFileSync(p.reference);
      PNG.decode(buf); // 깨진 기준 이미지는 올리지 않음
      const up = await client.uploadImage(buf, `bp-${IO.sha256(buf).slice(0, 12)}.png`);
      imageName = up.loadImageValue;
    }
    const { graph } = WF.apply(WF.loadWorkflow(p.workflowFile), { seed: p.seed, steps: p.steps, cfg: p.cfg, sampler: p.sampler, scheduler: p.scheduler, denoise: p.denoise,
      positive: p.positive, negative: p.negative, checkpoint: p.checkpoint, width: p.width, height: p.height, image: imageName, filenamePrefix: `brainpark/${IO.safeName(a.assetId)}/${attemptId}` });
    promptId = uuid();
    att = { attemptId, method: p.method, workflow: path.basename(p.workflowFile), seed: p.seed, denoise: p.denoise ?? 1, steps: p.steps, cfg: p.cfg, sampler: p.sampler, scheduler: p.scheduler,
      checkpoint: p.checkpoint, reference: p.reference || null, variant: !!opts.variant, positive: p.positive, negative: p.negative, promptId, startedAt: new Date().toISOString(), status: 'queued' };
    state.addAttempt(a.assetId, att);
    // 제출 전에 prompt_id를 먼저 기록: 응답을 못 받아도 다음 실행이 서버에서 찾을 수 있다
    state.update(a.assetId, { generationStatus: 'queued', inflight: { promptId, attemptId }, lastError: null });
    fs.writeFileSync(path.join(p.outDir, `${attemptId}.workflow.json`), JSON.stringify(graph, null, 1));
    let oomLeft = cfg.oomRetries;
    const sub = await client.submitPrompt(graph, { promptId });
    if (sub.recovered) log(`${a.assetId}: 제출 응답은 늦었지만 서버에 작업이 있어요 (${sub.where})`);
    state.update(a.assetId, { generationStatus: 'generating' });
    try { return await finish(ctx, a, p, promptId, attemptId); }
    catch (e) {
      if (e.code === 'OOM' && oomLeft-- > 0) {
        log(`${a.assetId}: GPU 메모리 부족 → 모델·캐시를 비우고 같은 시드로 한 번만 다시 해요`);
        await client.free();
        const pid2 = uuid();
        state.patchAttempt(a.assetId, attemptId, { oomRetryOf: promptId, promptId: pid2 });
        state.update(a.assetId, { inflight: { promptId: pid2, attemptId } });
        await client.submitPrompt(graph, { promptId: pid2 });
        return await finish(ctx, a, p, pid2, attemptId);
      }
      throw e;
    }
  }
  state.update(a.assetId, { generationStatus: 'generating' });
  return finish(ctx, a, p, promptId, attemptId);
}

async function finish(ctx, a, p, promptId, attemptId) {
  const { client, state, log = () => {} } = ctx;
  const done = await client.waitForJob(promptId, { onProgress: st => log(`${a.assetId}: ${st}`) });
  const im = done.images[0];
  const buf = await client.view(im);
  if (!PNG.isPng(buf)) throw new ComfyError('BAD_IMAGE', '받은 결과가 PNG가 아니에요');
  const base = path.join(p.outDir, attemptId);
  const rawPath = `${base}-raw.png`;
  fs.writeFileSync(rawPath, buf);
  const pp = await postprocess(ctx, a, rawPath, base);
  const patch = { status: pp.ok ? 'generated' : 'invalid', finishedAt: new Date().toISOString(), comfyOutput: im, rawPath, processedPath: pp.processedPath, mobilePath: pp.mobilePath, webp: pp.webp,
    width: pp.width, height: pp.height, fileSize: pp.fileSize, checksum: pp.checksum, post: pp.steps, error: pp.error };
  const att = state.patchAttempt(a.assetId, attemptId, patch);
  fs.writeFileSync(`${base}.json`, JSON.stringify({ asset: pick(a), attempt: att }, null, 1));
  state.update(a.assetId, { inflight: null, generationStatus: pp.ok ? 'generated' : 'error', reviewStatus: pp.ok ? 'pending-review' : 'none',
    imagePath: pp.processedPath, width: pp.width, height: pp.height, fileSize: pp.fileSize, checksum: pp.checksum, lastError: pp.ok ? null : { code: 'INVALID_IMAGE', message: pp.error } });
  return { assetId: a.assetId, result: pp.ok ? 'generated' : 'invalid', attemptId, promptId, rawPath, processedPath: pp.processedPath, error: pp.error };
}

function pick(a) { const { assetId, assetType, gameEntityId, name, rarity, element, seed, checkpoint, license, target } = a; return { assetId, assetType, gameEntityId, name, rarity, element, seed, checkpoint, license, target }; }
function summarizePlan(p) {
  const o = Object.assign({}, p); delete o.graph;
  if (p.workflowFile) o.workflowFile = p.workflowFile;
  if (p.roles) o.roles = { mode: p.roles.mode, sampler: p.roles.sampler, positive: p.roles.positive, negative: p.roles.negative, checkpoint: p.roles.checkpoint, loadImage: p.roles.loadImage, save: p.roles.save };
  return o;
}

function recordError(ctx, a, e) {
  const rec = ctx.client.logError(e, { assetId: a.assetId });
  const s = ctx.state.get(a.assetId);
  const keepInflight = e.code === 'SUBMIT_UNCONFIRMED' || e.code === 'JOB_TIMEOUT';
  ctx.state.update(a.assetId, { generationStatus: 'error', lastError: rec, inflight: keepInflight ? (s && s.inflight) : null });
  if (s && s.current) ctx.state.patchAttempt(a.assetId, s.current, { status: 'error', error: e.message, code: e.code, finishedAt: new Date().toISOString() });
}

// 일괄 실행 (한 번에 하나씩). PAUSE 파일이나 Ctrl+C면 지금 작업을 끝낸 뒤 멈추고, resume으로 이어 간다
async function runBatch(ctx, items, opts = {}) {
  const { state, log = () => {} } = ctx;
  let batch = opts.resumeBatch || { batchId: `batch-${stamp()}`, createdAt: new Date().toISOString(), options: opts.saveOptions || {}, items: items.map(x => ({ assetId: x.assetId, opts: x.opts || {}, status: 'pending' })) };
  if (!opts.dryRun) state.writeBatch(batch);
  const results = [];
  let stopped = null;
  for (const it of batch.items) {
    if (it.status !== 'pending') continue;
    if (!opts.dryRun && (state.paused() || (ctx.stopRequested && ctx.stopRequested()))) { stopped = 'paused'; break; }
    const a = ctx.registry.get(it.assetId);
    if (!a) { it.status = 'error'; it.error = '레지스트리에 없는 ID'; results.push({ assetId: it.assetId, result: 'error', error: it.error }); continue; }
    try {
      const r = await runOne(ctx, a, Object.assign({}, opts.common || {}, it.opts, { dryRun: opts.dryRun }));
      results.push(r); it.status = r.result === 'generated' ? 'done' : r.result; it.attemptId = r.attemptId;
      if (!opts.dryRun) log(`${a.assetId}: ${r.result}${r.reason ? ` (${r.reason})` : ''}${r.error ? ` (${r.error})` : ''}`);
    } catch (e) {
      if (!opts.dryRun) recordError(ctx, a, e);
      it.status = 'error'; it.error = e.message; it.code = e.code;
      results.push({ assetId: a.assetId, result: 'error', code: e.code, error: e.message });
      log(`${a.assetId}: 오류 ${e.code || ''} ${e.message}`);
      if (FATAL.has(e.code)) { stopped = e.code; break; }
    }
    if (!opts.dryRun) state.writeBatch(batch);
  }
  const pending = batch.items.filter(x => x.status === 'pending').length;
  if (!opts.dryRun && !pending) state.clearBatch();
  const summary = results.reduce((o, r) => (o[r.result] = (o[r.result] || 0) + 1, o), {});
  const report = { batchId: batch.batchId, mode: opts.dryRun ? 'dry-run' : 'execute', startedAt: batch.createdAt, finishedAt: new Date().toISOString(), comfyUrl: ctx.cfg.comfyUrl,
    stopped, pending, summary, results, errors: ctx.client.errors };
  report.reportPath = ctx.state.writeReport(`${batch.batchId}${opts.dryRun ? '-dry-run' : ''}`, report);
  return report;
}

// ---- 검수 ----
function approve(ctx, id, attemptId) {
  const a = ctx.registry.get(id); if (!a) throw new Error(`레지스트리에 없는 ID: ${id}`);
  const at = ctx.state.attempt(id, attemptId);
  if (!at || !at.processedPath || !fs.existsSync(at.processedPath)) throw new Error(`${id}: 승인할 가공본이 없어요`);
  if (at.status !== 'generated') throw new Error(`${id}: 검증을 통과하지 못한 결과는 승인할 수 없어요 (${at.error || at.status})`);
  const v = IO.validateAlpha(PNG.decode(fs.readFileSync(at.processedPath)));
  if (a.target && a.target.transparent && !v.ok) throw new Error(`${id}: 알파 검증 실패 → ${v.errors.join(', ')}`);
  const dst = approvedPath(ctx.cfg, a);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(at.processedPath, dst);
  // 같은 이름 규칙(tools/assets.js): .webp, 휴대폰용 -m.png / -m.webp. 예전 승인본의 남은 파일은 지운다
  const sidecars = [[at.webp && at.webp.path, '.webp'], [at.mobilePath, '-m.png'], [at.mobilePath && at.mobilePath.replace(/\.png$/, '.webp'), '-m.webp']];
  for (const [src, suf] of sidecars) { const d = dst.replace(/\.png$/, suf); if (src && fs.existsSync(src)) fs.copyFileSync(src, d); else if (fs.existsSync(d)) fs.unlinkSync(d); }
  const buf = fs.readFileSync(dst);
  const meta = { assetId: id, gameEntityId: a.gameEntityId, attemptId: at.attemptId, method: at.method, seed: at.seed, denoise: at.denoise, checkpoint: at.checkpoint || a.checkpoint, license: a.license,
    width: at.width, height: at.height, fileSize: buf.length, checksum: IO.sha256(buf), approvedAt: new Date().toISOString(), target: a.target };
  fs.writeFileSync(dst.replace(/\.png$/, '.json'), JSON.stringify(meta, null, 1));
  ctx.state.update(id, { reviewStatus: 'approved', approvedAttempt: at.attemptId, approvedPath: dst, imagePath: dst, checksum: meta.checksum, fileSize: meta.fileSize, reviewNote: null });
  return { assetId: id, approvedPath: dst, checksum: meta.checksum };
}
function reject(ctx, id, reason = '') {
  const s = ctx.state.get(id); if (!s || !s.attempts.length) throw new Error(`${id}: 반려할 결과가 없어요`);
  if (s.reviewStatus === 'approved' && s.approvedPath && fs.existsSync(s.approvedPath)) {
    // 승인 취소: 승인 폴더에서 빼고(게임 파일은 건드리지 않음) 반려로 바꾼다
    for (const ext of ['.png', '.webp', '-m.png', '-m.webp', '.json']) { const f = s.approvedPath.replace(/\.png$/, ext); if (fs.existsSync(f)) fs.unlinkSync(f); }
  }
  ctx.state.patchAttempt(id, null, { review: 'rejected', reviewNote: reason });
  return ctx.state.update(id, { reviewStatus: 'rejected', reviewNote: reason, approvedPath: null });
}
function requestRegenerate(ctx, id, reason = '') {
  ctx.state.ensure(id);
  return ctx.state.update(id, { reviewStatus: 'regenerate', reviewNote: reason, generationStatus: ctx.state.get(id).generationStatus === 'error' ? 'error' : 'generated' });
}

// 승인된 그림만 게임 폴더(assets/...)로 복사. 기본은 미리 보기, --execute로 실제 복사. 기존 파일은 덮어쓰지 않음(--overwrite 필요)
function install(ctx, opts = {}) {
  const { cfg } = ctx, out = [];
  const lic = require('./registry').models().checkpoints;
  for (const [id, s] of Object.entries(ctx.state.data.assets)) {
    if (s.reviewStatus !== 'approved') continue;
    const a = ctx.registry.get(id);
    if (!a) { out.push({ assetId: id, result: 'skipped', reason: '레지스트리에 없음' }); continue; }
    if (!a.install || !a.target) { out.push({ assetId: id, result: 'skipped', reason: '게임 ID가 없는 시범 에셋 (설치 안 함)' }); continue; }
    const src = s.approvedPath;
    if (!src || !fs.existsSync(src)) { out.push({ assetId: id, result: 'error', reason: '승인 파일이 없어요' }); continue; }
    const m = lic.find(x => x.file === (ctx.state.attempt(id, s.approvedAttempt) || {}).checkpoint) || lic.find(x => x.file === a.checkpoint);
    const recolor = (ctx.state.attempt(id, s.approvedAttempt) || {}).method === 'recolor';
    if (!recolor && (!m || m.commercialUse !== 'verified-allowed') && !opts.acceptLicense) { out.push({ assetId: id, result: 'blocked', reason: `모델 라이선스 확인 전이에요 (${m ? m.commercialUse : '기록 없음'}). tools/ai-assets/models.json을 확인하고 기록하거나 --accept-license` }); continue; }
    const dst = path.join(cfg.repo, a.target.path);
    const same = fs.existsSync(dst) && IO.sha256(fs.readFileSync(dst)) === IO.sha256(fs.readFileSync(src));
    if (same) { out.push({ assetId: id, result: 'same', path: a.target.path }); continue; }
    if (fs.existsSync(dst) && !opts.overwrite) { out.push({ assetId: id, result: 'skipped', reason: `게임에 이미 파일이 있어요 (${a.target.path}). 바꾸려면 --overwrite` }); continue; }
    if (opts.execute) {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      for (const suf of ['.webp', '-m.png', '-m.webp']) { const ss = src.replace(/\.png$/, suf); if (fs.existsSync(ss)) fs.copyFileSync(ss, dst.replace(/\.png$/, suf)); }
    }
    out.push({ assetId: id, result: opts.execute ? 'installed' : 'would-install', path: a.target.path });
  }
  let assetsTool = null;
  if (opts.execute && out.some(x => x.result === 'installed')) {
    try { assetsTool = execFileSync(process.execPath, [path.join(cfg.repo, 'tools/assets.js')], { cwd: cfg.repo, encoding: 'utf8' }); }
    catch (e) { assetsTool = `tools/assets.js 오류: ${e.stdout || e.message}`; }
  }
  return { results: out, assetsTool };
}

function statusRows(ctx, filter = {}) {
  const rows = [];
  for (const a of ctx.registry.values()) {
    if (filter.type && a.assetType !== filter.type) continue;
    if (filter.ids && !filter.ids.includes(a.assetId)) continue;
    const s = ctx.state.get(a.assetId);
    const st = displayStatus(s);
    if (filter.status && st !== filter.status) continue;
    const inGame = a.target ? fs.existsSync(path.join(ctx.cfg.repo, a.target.path)) : false;
    rows.push({ assetId: a.assetId, assetType: a.assetType, gameEntityId: a.gameEntityId, name: a.name, element: a.element, status: st, inGame, attempts: s ? s.attempts.length : 0, lastError: s && s.lastError ? s.lastError.message : null });
  }
  return rows;
}

module.exports = { plan, runOne, runBatch, postprocess, approve, reject, requestRegenerate, install, statusRows, skipReason, bestImage, approvedPath, outDir, referencePath, FATAL, summarizePlan };
