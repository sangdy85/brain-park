// 테스트용 가짜 ComfyUI 서버 (실제 ComfyUI 0.4x API 응답 형식을 흉내 냄). 이미지를 실제로 생성하지 않고 합성 그림을 돌려준다.
//   GET /system_stats, /object_info[/cls], /queue, /history/{id}, /view   POST /upload/image, /prompt, /free
// 장애 주입(opts / srv.mock.set): models(설치된 체크포인트), failNext(실행 오류), oomNext(메모리 부족 횟수),
//   slowSubmitMs(작업은 받되 응답을 늦게), dropSubmit(응답도 안 하고 큐에도 안 넣음), runMs(작업 시간)
'use strict';
const http = require('http'), zlib = require('zlib');
const PNG = require('../tools/ai-assets/png');

// ComfyUI SaveImage처럼 8비트 RGB PNG(색 형식 2)로 저장
function encodeRGB(w, h, px) {
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = px[i]; raw[o + 1] = px[i + 1]; raw[o + 2] = px[i + 2]; } }
  const chunk = (t, b) => { const l = Buffer.alloc(4); l.writeUInt32BE(b.length); const tb = Buffer.concat([Buffer.from(t), b]); const c = Buffer.alloc(4); c.writeUInt32BE(PNG.crc32(tb)); return Buffer.concat([l, tb, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// 흰 배경 위 슬라임: 어두운 외곽선, 몸색, 흰 눈(검은 눈동자) — 흰 눈이 배경 제거에서 지워지지 않는지 검사용
function slimePicture(w, h, body = [95, 211, 106], seed = 1) {
  const px = new Uint8Array(w * h * 4);
  const cx = w / 2 + (seed % 7) - 3, cy = h * 0.62, rx = w * 0.3, ry = h * 0.24;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; let c = [255, 255, 255];
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d <= 1) c = body; if (d > 0.86 && d <= 1) c = [43, 33, 64];
    for (const ex of [-0.35, 0.25]) { const e = ((x - (cx + ex * rx)) / (rx * 0.16)) ** 2 + ((y - (cy - ry * 0.25)) / (ry * 0.22)) ** 2;
      if (e <= 1) c = [255, 255, 255]; const p = ((x - (cx + ex * rx + rx * 0.04)) / (rx * 0.06)) ** 2 + ((y - (cy - ry * 0.2)) / (ry * 0.09)) ** 2; if (p <= 1) c = [20, 16, 30]; }
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255;
  }
  return px;
}
const COLOR = { orange: [255, 122, 47], blue: [143, 216, 255], purple: [155, 93, 229], green: [95, 211, 106], red: [229, 72, 77] };

const combo = opts => [opts, {}];
function objectInfo(st) {
  return {
    CheckpointLoaderSimple: { input: { required: { ckpt_name: combo(st.models) } }, output: ['MODEL', 'CLIP', 'VAE'] },
    CLIPTextEncode: { input: { required: { text: ['STRING', { multiline: true }], clip: ['CLIP'] } }, output: ['CONDITIONING'] },
    EmptyLatentImage: { input: { required: { width: ['INT', {}], height: ['INT', {}], batch_size: ['INT', {}] } }, output: ['LATENT'] },
    // 최신 형식(COMBO)으로 내보내 클라이언트가 두 형식을 모두 읽는지 확인
    KSampler: { input: { required: { seed: ['INT', {}], steps: ['INT', {}], cfg: ['FLOAT', {}], sampler_name: ['COMBO', { options: ['euler', 'dpmpp_2m', 'dpmpp_2m_sde'] }], scheduler: ['COMBO', { options: ['normal', 'karras'] }], denoise: ['FLOAT', {}], model: ['MODEL'], positive: ['CONDITIONING'], negative: ['CONDITIONING'], latent_image: ['LATENT'] } }, output: ['LATENT'] },
    VAEDecode: { input: { required: { samples: ['LATENT'], vae: ['VAE'] } }, output: ['IMAGE'] },
    VAEEncode: { input: { required: { pixels: ['IMAGE'], vae: ['VAE'] } }, output: ['LATENT'] },
    SaveImage: { input: { required: { images: ['IMAGE'], filename_prefix: ['STRING', {}] } }, output: [] },
    LoadImage: { input: { required: { image: combo(Object.keys(st.uploads)) } }, output: ['IMAGE', 'MASK'] },
    ImageScale: { input: { required: { image: ['IMAGE'], upscale_method: combo(['nearest-exact', 'bilinear', 'lanczos']), width: ['INT', {}], height: ['INT', {}], crop: combo(['disabled', 'center']) } }, output: ['IMAGE'] },
    LoraLoader: { input: { required: { model: ['MODEL'], clip: ['CLIP'], lora_name: combo([]), strength_model: ['FLOAT', {}], strength_clip: ['FLOAT', {}] } }, output: ['MODEL', 'CLIP'] },
  };
}

function multipart(buf, ct) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/.exec(ct || ''); if (!m) return {};
  const b = Buffer.from('--' + (m[1] || m[2])), out = {};
  let i = buf.indexOf(b);
  while (i >= 0) {
    const s = i + b.length + 2, e = buf.indexOf(b, s); if (e < 0) break;
    const part = buf.subarray(s, e - 2), he = part.indexOf('\r\n\r\n'), head = part.subarray(0, he).toString(), body = part.subarray(he + 4);
    const name = (/name="([^"]+)"/.exec(head) || [])[1], fn = (/filename="([^"]*)"/.exec(head) || [])[1];
    if (name) out[name] = fn !== undefined ? { filename: fn, data: body } : body.toString();
    i = e;
  }
  return out;
}

function start(opts = {}) {
  const st = { models: ['DreamShaper_8_pruned.safetensors'], uploads: {}, jobs: new Map(), order: [], history: {}, files: {}, submits: [], frees: 0, failNext: 0, oomNext: 0, slowSubmitMs: 0, dropSubmit: false, runMs: 30, requests: [] };
  Object.assign(st, opts);
  let running = null;
  function pump() {
    if (running) return;
    const id = st.order.shift(); if (!id) return;
    running = id; const job = st.jobs.get(id); job.state = 'running';
    setTimeout(() => {
      const g = job.prompt; const save = Object.keys(g).find(k => g[k].class_type === 'SaveImage');
      const ks = Object.values(g).find(n => n.class_type === 'KSampler');
      if (st.oomNext > 0) { st.oomNext--; st.history[id] = { prompt: [0, id, g, {}, []], outputs: {}, status: { status_str: 'error', completed: false, messages: [['execution_start', {}], ['execution_error', { prompt_id: id, node_id: '3', node_type: 'KSampler', exception_type: 'torch.OutOfMemoryError', exception_message: 'CUDA out of memory. Tried to allocate 512.00 MiB' }]] } }; }
      else if (st.failNext > 0) { st.failNext--; st.history[id] = { prompt: [0, id, g, {}, []], outputs: {}, status: { status_str: 'error', completed: false, messages: [['execution_error', { prompt_id: id, node_id: '8', node_type: 'VAEDecode', exception_type: 'RuntimeError', exception_message: 'mock failure' }]] } }; }
      else {
        const text = Object.values(g).filter(n => n.class_type === 'CLIPTextEncode').map(n => n.inputs.text).join(' ');
        const col = Object.keys(COLOR).find(k => text.includes(`${k} body`)) || 'green';
        const lat = Object.values(g).find(n => n.class_type === 'EmptyLatentImage');
        const w = lat ? lat.inputs.width : 512, h = lat ? lat.inputs.height : 512;
        const prefix = g[save].inputs.filename_prefix, sub = prefix.includes('/') ? prefix.slice(0, prefix.lastIndexOf('/')) : '', base = prefix.slice(prefix.lastIndexOf('/') + 1);
        const filename = `${base}_00001_.png`;
        st.files[`${sub}/${filename}`] = encodeRGB(w, h, slimePicture(w, h, COLOR[col], ks ? ks.inputs.seed : 1));
        st.history[id] = { prompt: [0, id, g, {}, [save]], outputs: { [save]: { images: [{ filename, subfolder: sub, type: 'output' }] } }, status: { status_str: 'success', completed: true, messages: [] } };
      }
      st.jobs.delete(id); running = null; pump();
    }, st.runMs);
  }
  const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  const srv = http.createServer((req, res) => {
    const chunks = []; req.on('data', c => chunks.push(c));
    req.on('end', () => {
      const u = new URL(req.url, 'http://x'), body = Buffer.concat(chunks);
      st.requests.push(`${req.method} ${u.pathname}`);
      if (req.method === 'GET' && u.pathname === '/system_stats') return json(res, 200, { system: { os: 'win32', ram_total: 17e9, ram_free: 9e9, comfyui_version: '0.47.0', python_version: '3.13.14', pytorch_version: '2.14.1+cu130', embedded_python: true, argv: ['main.py'] }, devices: [{ name: 'cuda:0 NVIDIA GeForce RTX 2050 : cudaMallocAsync', type: 'cuda', index: 0, vram_total: 4294443008, vram_free: 3500000000, torch_vram_total: 0, torch_vram_free: 0 }] });
      if (req.method === 'GET' && u.pathname === '/object_info') return json(res, 200, objectInfo(st));
      if (req.method === 'GET' && u.pathname.startsWith('/object_info/')) { const c = decodeURIComponent(u.pathname.slice(13)), o = objectInfo(st); return json(res, 200, o[c] ? { [c]: o[c] } : {}); }
      if (req.method === 'POST' && u.pathname === '/upload/image') {
        const f = multipart(body, req.headers['content-type']);
        if (!f.image || !f.image.filename) { res.writeHead(400); return res.end(); }
        const sub = f.subfolder || ''; st.uploads[sub ? `${sub}/${f.image.filename}` : f.image.filename] = f.image.data;
        return json(res, 200, { name: f.image.filename, subfolder: sub, type: f.type || 'input' });
      }
      if (req.method === 'POST' && u.pathname === '/prompt') {
        const j = JSON.parse(body.toString());
        st.submits.push(j.prompt_id);
        const ck = Object.values(j.prompt).find(n => n.class_type === 'CheckpointLoaderSimple');
        if (ck && !st.models.includes(ck.inputs.ckpt_name)) return json(res, 400, { error: { type: 'prompt_outputs_failed_validation', message: 'Prompt outputs failed validation', details: '', extra_info: {} }, node_errors: { 4: { errors: [{ type: 'value_not_in_list', message: 'Value not in list', details: `ckpt_name: '${ck.inputs.ckpt_name}' not in ${JSON.stringify(st.models)}`, extra_info: {} }], dependent_outputs: ['9'], class_type: 'CheckpointLoaderSimple' } } });
        const li = Object.values(j.prompt).find(n => n.class_type === 'LoadImage');
        if (li && !st.uploads[li.inputs.image]) return json(res, 400, { error: { type: 'prompt_outputs_failed_validation', message: 'Prompt outputs failed validation' }, node_errors: { 10: { errors: [{ type: 'value_not_in_list', message: 'Invalid image file', details: `image - Invalid image file: ${li.inputs.image}` }] } } });
        if (st.dropSubmit) return; // 응답하지 않음 (클라이언트 제한 시간)
        const id = j.prompt_id;
        if (st.jobs.has(id) || st.history[id]) return json(res, 400, { error: { type: 'duplicate', message: 'duplicate prompt_id' }, node_errors: {} });
        st.jobs.set(id, { prompt: j.prompt, state: 'pending' }); st.order.push(id);
        const reply = () => { json(res, 200, { prompt_id: id, number: st.submits.length, node_errors: {} }); pump(); };
        if (st.slowSubmitMs) { setTimeout(pump, 5); setTimeout(() => { if (!res.destroyed) reply(); }, st.slowSubmitMs); } else reply();
        return;
      }
      if (req.method === 'GET' && u.pathname === '/queue') {
        const item = id => [0, id, st.jobs.get(id).prompt, {}, []];
        return json(res, 200, { queue_running: running ? [item(running)] : [], queue_pending: st.order.map(item) });
      }
      if (req.method === 'GET' && u.pathname.startsWith('/history/')) { const id = decodeURIComponent(u.pathname.slice(9)); return json(res, 200, st.history[id] ? { [id]: st.history[id] } : {}); }
      if (req.method === 'GET' && u.pathname === '/view') {
        const k = `${u.searchParams.get('subfolder') || ''}/${u.searchParams.get('filename')}`;
        const f = st.files[k]; if (!f) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(f);
      }
      if (req.method === 'POST' && u.pathname === '/free') { st.frees++; return json(res, 200, {}); }
      res.writeHead(404); res.end();
    });
  });
  return new Promise(ok => srv.listen(opts.port || 0, '127.0.0.1', () => { srv.mock = st; srv.url = `http://127.0.0.1:${srv.address().port}`; ok(srv); }));
}

module.exports = { start, slimePicture, encodeRGB, COLOR };
