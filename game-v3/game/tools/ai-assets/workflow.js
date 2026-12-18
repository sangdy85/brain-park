// ComfyUI API 형식 워크플로(JSON)에서 노드 "역할"을 찾아 파라미터를 넣는다.
// 노드 ID(“3”, “6” …)에 기대지 않는다. SaveImage에서 위로 연결을 따라가며 역할을 정한다:
//   SaveImage ← VAEDecode ← KSampler
//   KSampler.positive → (조건 노드들을 지나) CLIPTextEncode = 긍정 프롬프트
//   KSampler.negative → CLIPTextEncode = 부정 프롬프트
//   KSampler.model    → (LoRA 등을 지나) CheckpointLoaderSimple = 체크포인트
//   KSampler.latent_image → EmptyLatentImage (txt2img) 또는 VAEEncode ← (크기 조절 노드) ← LoadImage (img2img)
// FLUX.2 Klein (7차): SaveImage ← VAEDecode ← SamplerCustomAdvanced
//   .noise → RandomNoise(seed) · .guider → CFGGuider(cfg, model ← UNETLoader, positive ← CLIPTextEncode, negative ← ConditioningZeroOut 가능)
//   .sampler → KSamplerSelect · .sigmas → Flux2Scheduler 등(steps·width·height) · .latent_image → EmptyFlux2LatentImage 등
// 노드 제목(_meta.title)에 [bp:positive] / [bp:negative] / [bp:save] 를 넣으면 그 노드를 우선 쓴다.
'use strict';
const fs = require('fs');
const { ComfyError, comboOptions } = require('./comfy-client');

const SAMPLERS = new Set(['KSampler', 'KSamplerAdvanced']);
const isLink = v => Array.isArray(v) && v.length === 2 && (typeof v[0] === 'string' || typeof v[0] === 'number') && Number.isInteger(v[1]);

function loadWorkflow(file) {
  const g = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (g && Array.isArray(g.nodes) && Array.isArray(g.links))
    throw new Error(`${file}: ComfyUI 화면용(UI) 저장 형식이에요. ComfyUI 메뉴의 "Export (API)"로 저장한 API 형식 JSON을 써 주세요`);
  for (const [id, n] of Object.entries(g)) if (!n || typeof n.class_type !== 'string' || typeof n.inputs !== 'object') throw new Error(`${file}: 노드 ${id}가 API 형식이 아니에요 (class_type/inputs 필요)`);
  return g;
}

const titled = (g, tag) => Object.keys(g).find(id => ((g[id]._meta && g[id]._meta.title) || '').toLowerCase().includes(`[bp:${tag}]`));

// 링크를 따라 위로 올라가며 조건에 맞는 첫 노드를 찾는다 (너비 우선, 순환 방지)
function upstream(g, startId, pred, prefer = []) {
  const seen = new Set(), q = [startId];
  while (q.length) {
    const id = String(q.shift());
    if (seen.has(id) || !g[id]) continue;
    seen.add(id);
    const n = g[id];
    if (pred(n, id)) return id;
    const keys = Object.keys(n.inputs);
    keys.sort((a, b) => (prefer.includes(b) ? 1 : 0) - (prefer.includes(a) ? 1 : 0));
    for (const k of keys) if (isLink(n.inputs[k])) q.push(String(n.inputs[k][0]));
  }
  return null;
}

const CUSTOM = new Set(['SamplerCustomAdvanced']);
const LOADERS = { CheckpointLoaderSimple: 'ckpt_name', CheckpointLoader: 'ckpt_name', UNETLoader: 'unet_name', UnetLoaderGGUF: 'unet_name' };   // 11차: GGUF(ComfyUI-GGUF 확장) 저사양 후보
const EMPTY_LATENT = /^Empty.*LatentImage$/;

// SamplerCustomAdvanced 계열 (FLUX.2 Klein 공식 구조)
function identifyCustom(g, save) {
  const sampler = upstream(g, save, n => CUSTOM.has(n.class_type));
  if (!sampler) return null;
  const s = g[sampler].inputs, at = (k, pred) => isLink(s[k]) ? upstream(g, s[k][0], pred) : null;
  const guider = at('guider', n => /Guider$/.test(n.class_type));
  if (!guider) throw new ComfyError('WORKFLOW_ROLE', 'SamplerCustomAdvanced.guider에 연결된 CFGGuider를 찾지 못했어요');
  const G = g[guider].inputs;
  const pos = titled(g, 'positive') || (isLink(G.positive) ? upstream(g, G.positive[0], n => /CLIPTextEncode/.test(n.class_type) && typeof n.inputs.text === 'string', ['conditioning']) : null);
  if (!pos) throw new ComfyError('WORKFLOW_ROLE', 'CFGGuider.positive에 연결된 CLIPTextEncode를 찾지 못했어요');
  // 부정: ConditioningZeroOut 이면 글자 프롬프트가 없음 (distilled 권장 구조) → null
  let neg = titled(g, 'negative');
  if (!neg && isLink(G.negative)) { const nid = String(G.negative[0]); neg = g[nid] && /CLIPTextEncode/.test(g[nid].class_type) && typeof g[nid].inputs.text === 'string' ? nid : null; }
  if (neg && neg === pos) throw new ComfyError('WORKFLOW_ROLE', '긍정·부정 프롬프트가 같은 노드에 연결되어 있어요');
  const checkpoint = isLink(G.model) ? upstream(g, G.model[0], n => !!LOADERS[n.class_type]) : null;
  if (!checkpoint) throw new ComfyError('WORKFLOW_ROLE', 'CFGGuider.model에 연결된 UNETLoader(또는 체크포인트 로더)를 찾지 못했어요');
  const noise = at('noise', n => 'noise_seed' in n.inputs);
  const select = at('sampler', n => 'sampler_name' in n.inputs);
  const sigmas = at('sigmas', n => 'steps' in n.inputs);
  const latent = at('latent_image', n => EMPTY_LATENT.test(n.class_type));
  if (!noise || !select || !sigmas || !latent) throw new ComfyError('WORKFLOW_ROLE', 'SamplerCustomAdvanced의 noise·sampler·sigmas·latent_image 연결을 모두 찾지 못했어요 (txt2img 만 지원)');
  const samplersAll = Object.keys(g).filter(id => SAMPLERS.has(g[id].class_type) || CUSTOM.has(g[id].class_type));
  return { mode: 'txt2img', family: 'custom', save, sampler, positive: pos, negative: neg, checkpoint, ckptKey: LOADERS[g[checkpoint].class_type], latent, loadImage: null, scale: null,
    guider, noise, select, sigmas, extraSamplers: samplersAll.filter(x => x !== sampler) };
}

function identify(g) {
  const ids = Object.keys(g);
  let save = titled(g, 'save') || null;
  const saves = ids.filter(id => g[id].class_type === 'SaveImage');
  const samplersAll = ids.filter(id => SAMPLERS.has(g[id].class_type));
  if (!save) {
    // KSampler 결과로 이어지는 SaveImage
    save = saves.find(id => upstream(g, id, n => SAMPLERS.has(n.class_type))) || null;
  }
  if (!save) { const cs = saves.find(id => upstream(g, id, n => CUSTOM.has(n.class_type))); if (cs) return identifyCustom(g, cs); }
  else { const c = upstream(g, save, n => SAMPLERS.has(n.class_type) || CUSTOM.has(n.class_type)); if (c && CUSTOM.has(g[c].class_type)) return identifyCustom(g, save); }
  if (!save) throw new ComfyError('WORKFLOW_ROLE', '워크플로에서 KSampler 결과를 저장하는 SaveImage 노드를 찾지 못했어요');
  const sampler = upstream(g, save, n => SAMPLERS.has(n.class_type));
  if (!sampler) throw new ComfyError('WORKFLOW_ROLE', '워크플로에서 KSampler를 찾지 못했어요');
  const s = g[sampler].inputs;
  const textNode = (link, tag) => {
    const t = titled(g, tag);
    if (t) return t;
    if (!isLink(link)) return null;
    return upstream(g, link[0], n => /CLIPTextEncode/.test(n.class_type) && typeof n.inputs.text === 'string', ['conditioning', 'conditioning_1', 'conditioning_to']);
  };
  const positive = textNode(s.positive, 'positive');
  const negative = textNode(s.negative, 'negative');
  if (!positive || !negative) throw new ComfyError('WORKFLOW_ROLE', 'KSampler의 positive/negative에 연결된 CLIPTextEncode를 찾지 못했어요');
  if (positive === negative) throw new ComfyError('WORKFLOW_ROLE', '긍정·부정 프롬프트가 같은 노드에 연결되어 있어요');
  const checkpoint = isLink(s.model) ? upstream(g, s.model[0], n => n.class_type === 'CheckpointLoaderSimple' || n.class_type === 'CheckpointLoader') : null;
  if (!checkpoint) throw new ComfyError('WORKFLOW_ROLE', 'KSampler.model에 연결된 CheckpointLoaderSimple을 찾지 못했어요');
  let mode = null, latent = null, loadImage = null, vaeEncode = null;
  if (isLink(s.latent_image)) {
    const lid = String(s.latent_image[0]);
    latent = upstream(g, lid, n => n.class_type === 'EmptyLatentImage' || /VAEEncode/.test(n.class_type));
    if (latent && g[latent].class_type === 'EmptyLatentImage') mode = 'txt2img';
    else if (latent) {
      vaeEncode = latent;
      loadImage = upstream(g, latent, n => n.class_type === 'LoadImage', ['pixels', 'image']);
      if (!loadImage) throw new ComfyError('WORKFLOW_ROLE', 'img2img 워크플로에서 VAEEncode에 연결된 LoadImage 노드를 찾지 못했어요');
      mode = 'img2img';
    }
  }
  if (!mode) throw new ComfyError('WORKFLOW_ROLE', 'KSampler.latent_image가 EmptyLatentImage나 VAEEncode에 연결되어 있지 않아요');
  // 이미지 크기 조절 노드 (img2img에서 크기를 맞출 때)
  const scale = mode === 'img2img' ? upstream(g, vaeEncode, n => /^ImageScale/.test(n.class_type) && 'width' in n.inputs && 'height' in n.inputs, ['pixels', 'image']) : null;
  return { mode, family: 'ksampler', ckptKey: 'ckpt_name', save, sampler, positive, negative, checkpoint, latent, loadImage, scale, extraSamplers: samplersAll.filter(x => x !== sampler) };
}

// 파라미터를 넣은 새 그래프를 돌려준다 (원본은 바꾸지 않음)
function apply(g0, p) {
  const g = JSON.parse(JSON.stringify(g0));
  const r = identify(g);
  if (r.family === 'custom') {
    if (p.seed != null) g[r.noise].inputs.noise_seed = p.seed;
    if (p.steps != null) g[r.sigmas].inputs.steps = p.steps;
    if (p.cfg != null) g[r.guider].inputs.cfg = p.cfg;
    if (p.sampler) g[r.select].inputs.sampler_name = p.sampler;
    if (p.positive != null) g[r.positive].inputs.text = p.positive;
    if (p.negative != null && r.negative) g[r.negative].inputs.text = p.negative;   // ZeroOut 구조면 부정 프롬프트 없음
    if (p.checkpoint) g[r.checkpoint].inputs[r.ckptKey] = p.checkpoint;
    const L = g[r.latent].inputs, Sg = g[r.sigmas].inputs;
    if (p.width) { L.width = p.width; if ('width' in Sg) Sg.width = p.width; }
    if (p.height) { L.height = p.height; if ('height' in Sg) Sg.height = p.height; }
    if ('batch_size' in L) L.batch_size = 1;
    if (p.filenamePrefix) g[r.save].inputs.filename_prefix = p.filenamePrefix;
    return { graph: g, roles: r };
  }
  const S = g[r.sampler].inputs;
  if (p.seed != null) { if ('seed' in S || g[r.sampler].class_type === 'KSampler') S.seed = p.seed; else S.noise_seed = p.seed; }
  if (p.steps != null) S.steps = p.steps;
  if (p.cfg != null) S.cfg = p.cfg;
  if (p.sampler) S.sampler_name = p.sampler;
  if (p.scheduler) S.scheduler = p.scheduler;
  if (p.denoise != null && g[r.sampler].class_type === 'KSampler') S.denoise = r.mode === 'txt2img' ? 1.0 : p.denoise;
  if (p.positive != null) g[r.positive].inputs.text = p.positive;
  if (p.negative != null) g[r.negative].inputs.text = p.negative;
  if (p.checkpoint) g[r.checkpoint].inputs.ckpt_name = p.checkpoint;
  if (r.mode === 'txt2img') {
    const L = g[r.latent].inputs;
    if (p.width) L.width = p.width;
    if (p.height) L.height = p.height;
    L.batch_size = 1;
  } else {
    if (!p.image) throw new ComfyError('WORKFLOW_PARAM', 'img2img에는 기준 이미지(업로드한 파일 이름)가 필요해요');
    g[r.loadImage].inputs.image = p.image;
    if (r.scale && p.width && p.height) { g[r.scale].inputs.width = p.width; g[r.scale].inputs.height = p.height; }
  }
  if (p.filenamePrefix) g[r.save].inputs.filename_prefix = p.filenamePrefix;
  return { graph: g, roles: r };
}

// 서버의 /object_info와 비교: 없는 노드, 없는 모델, 지원하지 않는 샘플러·스케줄러
function validate(g, roles, info) {
  const problems = [];
  for (const [id, n] of Object.entries(g)) if (!info[n.class_type]) problems.push({ code: 'NODE_MISSING', message: `노드 ${id}의 종류 ${n.class_type}가 서버에 설치되어 있지 않아요` });
  const opt = (cls, key) => { const n = info[cls]; if (!n || !n.input) return null; const s = (n.input.required || {})[key] || (n.input.optional || {})[key]; return s ? comboOptions(s) : null; };
  const ck = g[roles.checkpoint], ckKey = roles.ckptKey || 'ckpt_name';
  const ckOpts = opt(ck.class_type, ckKey);
  if (ckOpts && !ckOpts.includes(ck.inputs[ckKey])) problems.push({ code: 'MODEL_MISSING', message: `${ckKey === 'unet_name' ? '모델(UNET)' : '체크포인트'} ${ck.inputs[ckKey]}이(가) 서버에 없어요. 설치된 것: ${ckOpts.join(', ') || '(없음)'}` });
  // FLUX.2: CLIP·VAE 파일도 확인
  for (const [id, n] of Object.entries(g)) for (const k of ['clip_name', 'vae_name']) if (typeof n.inputs[k] === 'string') { const o = opt(n.class_type, k); if (o && !o.includes(n.inputs[k])) problems.push({ code: 'MODEL_MISSING', message: `노드 ${id}의 ${k} ${n.inputs[k]}이(가) 서버에 없어요` }); }
  if (roles.family === 'custom') {
    const sel = g[roles.select], so = opt(sel.class_type, 'sampler_name');
    if (so && !so.includes(sel.inputs.sampler_name)) problems.push({ code: 'SAMPLER_MISSING', message: `샘플러 ${sel.inputs.sampler_name}을(를) 서버가 지원하지 않아요` });
    return problems;
  }
  const sm = g[roles.sampler];
  const sOpts = opt(sm.class_type, 'sampler_name'), schOpts = opt(sm.class_type, 'scheduler');
  if (sOpts && !sOpts.includes(sm.inputs.sampler_name)) problems.push({ code: 'SAMPLER_MISSING', message: `샘플러 ${sm.inputs.sampler_name}을(를) 서버가 지원하지 않아요` });
  if (schOpts && !schOpts.includes(sm.inputs.scheduler)) problems.push({ code: 'SCHEDULER_MISSING', message: `스케줄러 ${sm.inputs.scheduler}을(를) 서버가 지원하지 않아요` });
  return problems;
}

module.exports = { loadWorkflow, identify, apply, validate, isLink, LOADERS };
