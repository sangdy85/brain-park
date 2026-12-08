// 이미지 후처리 (설치할 것 없음, Node 기본 기능만): 배경 제거 → 알파 검증 → 다듬기 → 캔버스 정규화(중앙·하단 기준) → 색 변형 → 체크섬
//
// 배경 제거 원칙 (흰 눈동자·반투명 몸 보호)
//   - 이미지 "테두리에서 이어진" 배경색 영역만 지운다 (flood fill). 몸 안쪽에 갇힌 흰 눈동자·하이라이트는 배경색과 같아도 지우지 않는다
//   - 외부 도구(rembg 등, 별도 가상환경)로 만든 마스크를 쓸 때도, 테두리와 이어지지 않은 작은 투명 구멍(눈동자 등)은 원래대로 되살린다
//   - 경계는 1~2px 부드럽게(안티앨리어싱) 하고 배경색이 섞인 가장자리 색을 되돌린다
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const PNG = require('./png');

const idx = (w, x, y) => (y * w + x);
const dist = (d, i, c) => { const dr = d[i * 4] - c[0], dg = d[i * 4 + 1] - c[1], db = d[i * 4 + 2] - c[2]; return Math.sqrt(dr * dr + dg * dg + db * db); };

function clone(img) { return { width: img.width, height: img.height, data: new Uint8Array(img.data) }; }

function borderPixels(w, h) {
  const out = [];
  for (let x = 0; x < w; x++) { out.push(idx(w, x, 0)); out.push(idx(w, x, h - 1)); }
  for (let y = 1; y < h - 1; y++) { out.push(idx(w, 0, y)); out.push(idx(w, w - 1, y)); }
  return out;
}

// 테두리 색의 중앙값 = 배경색 추정
function estimateBackground(img) {
  const { width: w, height: h, data: d } = img, b = borderPixels(w, h);
  const ch = [0, 1, 2].map(c => b.map(i => d[i * 4 + c]).sort((a, z) => a - z)[b.length >> 1]);
  const spread = b.filter(i => dist(d, i, ch) > 40).length / b.length;
  return { color: ch, uniform: spread < 0.25, spread };
}

// 테두리에서 이어진 배경 영역 지우기
function removeBackground(img0, opts = {}) {
  const img = clone(img0), { width: w, height: h, data: d } = img;
  const n = w * h;
  // 이미 투명 배경이면(테두리 대부분 투명) 그대로 둔다
  const b = borderPixels(w, h);
  if (b.filter(i => d[i * 4 + 3] < 16).length / b.length > 0.9) return { image: img, method: 'existing-alpha', background: null, removed: 0 };
  const bg = opts.background || estimateBackground(img).color;
  const tol = opts.tolerance ?? 38, soft = opts.softness ?? 30;
  const isBg = new Uint8Array(n);
  const stack = [];
  for (const i of b) if (dist(d, i, bg) <= tol) { isBg[i] = 1; stack.push(i); }
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i / w) | 0;
    const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
    for (const j of nb) if (j >= 0 && !isBg[j] && dist(d, j, bg) <= tol) { isBg[j] = 1; stack.push(j); }
  }
  let removed = 0;
  for (let i = 0; i < n; i++) if (isBg[i]) { d[i * 4 + 3] = 0; removed++; }
  // 가장자리: 배경과 닿은 전경 픽셀은 배경색과 가까운 만큼 반투명 + 색 되돌리기
  for (let i = 0; i < n; i++) {
    if (isBg[i]) continue;
    const x = i % w, y = (i / w) | 0;
    const touch = (x > 0 && isBg[i - 1]) || (x < w - 1 && isBg[i + 1]) || (y > 0 && isBg[i - w]) || (y < h - 1 && isBg[i + w]);
    if (!touch) continue;
    const dd = dist(d, i, bg);
    if (dd < tol + soft) {
      const a = Math.max(0.15, (dd - tol) / soft);
      for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.max(0, Math.min(255, Math.round((d[i * 4 + c] - bg[c] * (1 - a)) / a)));
      d[i * 4 + 3] = Math.round(d[i * 4 + 3] * a);
    }
  }
  return { image: img, method: 'flood-fill', background: bg, removed, removedFrac: removed / n };
}

// 투명 영역 중 테두리와 이어지지 않은(=몸 안에 갇힌) 구멍 찾기
function enclosedHoles(img, alphaMax = 16) {
  const { width: w, height: h, data: d } = img, n = w * h;
  const mark = new Int32Array(n).fill(-1);
  const holes = [];
  const outside = new Uint8Array(n);
  const st = [];
  for (const i of borderPixels(w, h)) if (d[i * 4 + 3] <= alphaMax && !outside[i]) { outside[i] = 1; st.push(i); }
  while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && !outside[j] && d[j * 4 + 3] <= alphaMax) { outside[j] = 1; st.push(j); } }
  for (let i = 0; i < n; i++) {
    if (outside[i] || d[i * 4 + 3] > alphaMax || mark[i] >= 0) continue;
    const id = holes.length, px = []; mark[i] = id; st.push(i);
    while (st.length) { const k = st.pop(); px.push(k); const x = k % w, y = (k / w) | 0;
      for (const j of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1]) if (j >= 0 && !outside[j] && mark[j] < 0 && d[j * 4 + 3] <= alphaMax) { mark[j] = id; st.push(j); } }
    holes.push(px);
  }
  return holes;
}

// 외부 마스크(rembg 등)를 쓴 뒤: 몸 안에 갇힌 작은 구멍(흰 눈동자 등)을 원본에서 되살린다
// 큰 구멍(몸 면적의 maxHoleFrac 이상)은 일부러 뚫린 곳(고리·팔 사이)일 수 있으므로 그대로 둔다
function protectInterior(masked, original, opts = {}) {
  const out = clone(masked), { data: d } = out, o = original.data;
  const subject = countOpaque(out, 16);
  const maxPx = Math.max(4, subject * (opts.maxHoleFrac ?? 0.03));
  let restored = 0, kept = 0;
  for (const hole of enclosedHoles(out)) {
    if (hole.length <= maxPx) { for (const i of hole) { d[i * 4] = o[i * 4]; d[i * 4 + 1] = o[i * 4 + 1]; d[i * 4 + 2] = o[i * 4 + 2]; d[i * 4 + 3] = o[i * 4 + 3] || 255; } restored += hole.length; }
    else kept++;
  }
  return { image: out, restoredPixels: restored, keptLargeHoles: kept };
}

function countOpaque(img, t = 16) { let c = 0; for (let i = 3; i < img.data.length; i += 4) if (img.data[i] > t) c++; return c; }

function bbox(img, t = 16) {
  const { width: w, height: h, data: d } = img;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > t) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// 알파 채널 검증
function alphaReport(img) {
  const { width: w, height: h, data: d } = img, n = w * h;
  let transparent = 0, opaque = 0, semi = 0;
  for (let i = 0; i < n; i++) { const a = d[i * 4 + 3]; if (a <= 8) transparent++; else if (a >= 247) opaque++; else semi++; }
  const b = borderPixels(w, h), borderClear = b.filter(i => d[i * 4 + 3] <= 8).length / b.length;
  const box = bbox(img);
  return { width: w, height: h, transparentFrac: transparent / n, opaqueFrac: opaque / n, semiFrac: semi / n, borderClearFrac: borderClear, bbox: box, enclosedHoles: enclosedHoles(img).length };
}

function validateAlpha(img, opts = {}) {
  const r = alphaReport(img), errors = [], warnings = [];
  if (!r.bbox) errors.push('그림이 비어 있어요 (모두 투명)');
  else {
    const cover = (r.opaqueFrac + r.semiFrac);
    if (cover < (opts.minCover ?? 0.04)) errors.push(`대상이 너무 작아요 (화면의 ${(cover * 100).toFixed(1)}%)`);
    if (cover > (opts.maxCover ?? 0.92)) errors.push(`배경이 지워지지 않은 것 같아요 (불투명 ${(cover * 100).toFixed(1)}%)`);
  }
  if (r.borderClearFrac < 0.98) errors.push(`테두리가 투명하지 않아요 (${(r.borderClearFrac * 100).toFixed(1)}%만 투명) → 배경 제거 실패 또는 대상이 잘림`);
  if (r.semiFrac > 0.25) warnings.push(`반투명 픽셀이 많아요 (${(r.semiFrac * 100).toFixed(1)}%). 반투명 몸이면 정상, 아니면 배경 제거 확인`);
  return { ok: !errors.length, errors, warnings, report: r };
}

// 크기 바꾸기: 미리 곱한 알파(premultiplied)로 계산해 투명 가장자리에 검은/흰 테두리가 생기지 않게 한다
function resize(img, W, H) {
  const { width: w, height: h, data: d } = img, out = new Uint8Array(W * H * 4);
  const sx = w / W, sy = h / H;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    let r = 0, g = 0, b = 0, a = 0, wt = 0;
    if (sx >= 1 && sy >= 1) { // 줄이기: 영역 평균
      const x0 = X * sx, x1 = x0 + sx, y0 = Y * sy, y1 = y0 + sy;
      for (let y = Math.floor(y0); y < Math.ceil(y1); y++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
        const fx = Math.min(x + 1, x1) - Math.max(x, x0), fy = Math.min(y + 1, y1) - Math.max(y, y0), f = fx * fy;
        if (f <= 0 || x >= w || y >= h) continue;
        const i = (y * w + x) * 4, al = d[i + 3] / 255;
        r += d[i] * al * f; g += d[i + 1] * al * f; b += d[i + 2] * al * f; a += al * f; wt += f;
      }
    } else { // 키우기: 쌍선형
      const fx = Math.max(0, (X + 0.5) * sx - 0.5), fy = Math.max(0, (Y + 0.5) * sy - 0.5);
      const x0 = Math.min(w - 1, Math.floor(fx)), y0 = Math.min(h - 1, Math.floor(fy)), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
      const ax = fx - x0, ay = fy - y0;
      for (const [x, y, f] of [[x0, y0, (1 - ax) * (1 - ay)], [x1, y0, ax * (1 - ay)], [x0, y1, (1 - ax) * ay], [x1, y1, ax * ay]]) {
        const i = (y * w + x) * 4, al = d[i + 3] / 255;
        r += d[i] * al * f; g += d[i + 1] * al * f; b += d[i + 2] * al * f; a += al * f; wt += f;
      }
    }
    const o = (Y * W + X) * 4;
    if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); }
    out[o + 3] = Math.round(255 * a / (wt || 1));
  }
  return { width: W, height: H, data: out };
}

function crop(img, b) {
  const out = new Uint8Array(b.w * b.h * 4);
  for (let y = 0; y < b.h; y++) out.set(img.data.subarray(((b.y + y) * img.width + b.x) * 4, ((b.y + y) * img.width + b.x + b.w) * 4), y * b.w * 4);
  return { width: b.w, height: b.h, data: out };
}

// 기준 캔버스로 맞추기: 대상만 잘라 종횡비를 지키며 줄이고, 가로 중앙·아래(발) 기준으로 놓는다
//   anchor 'bottom': 대상 아래쪽이 H - bottomPad 에 닿음 (게임은 몬스터 그림의 아래 중앙을 발 위치로 그림)
//   anchor 'center': 가운데 (아이템·재료 아이콘)
function normalize(img, { width: W, height: H, padding = 0.06, bottomPad = 0.04, anchor = 'bottom' } = {}) {
  const b = bbox(img);
  if (!b) throw new Error('대상이 없어 정규화할 수 없어요');
  const sub = crop(img, b);
  const maxW = Math.round(W * (1 - padding * 2)), maxH = Math.round(H * (1 - padding - (anchor === 'bottom' ? bottomPad : padding)));
  const s = Math.min(maxW / b.w, maxH / b.h);
  const nw = Math.max(1, Math.round(b.w * s)), nh = Math.max(1, Math.round(b.h * s));
  const scaled = resize(sub, nw, nh);
  const out = PNG.create(W, H);
  const ox = Math.round((W - nw) / 2);
  const oy = anchor === 'bottom' ? Math.round(H * (1 - bottomPad)) - nh : Math.round((H - nh) / 2);
  for (let y = 0; y < nh; y++) out.data.set(scaled.data.subarray(y * nw * 4, (y + 1) * nw * 4), ((oy + y) * W + ox) * 4);
  return { image: out, placed: { x: ox, y: oy, w: nw, h: nh, scale: s }, anchorPoint: { x: Math.round(W / 2), y: oy + nh } };
}

// ---- 색 변형 (같은 실루엣의 속성 변형: AI 재생성보다 먼저 비교) ----
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const dd = mx - mn; s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn); h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h /= 6; }
  return [h, s, l]; }
function hsl2rgb(h, s, l) { if (!s) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)]; }
const hex2rgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h); if (!m) throw new Error(`색 코드가 올바르지 않아요: ${h}`); const v = parseInt(m[1], 16); return [v >> 16, (v >> 8) & 255, v & 255]; };

// 몸의 주된 색(채도 있는 픽셀의 색상 중앙값)
function dominantHue(img) {
  const hs = [], d = img.data;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]); if (s > 0.25 && l > 0.15 && l < 0.85) hs.push([h, s, l]); }
  if (!hs.length) return null;
  // 원형 평균
  let x = 0, y = 0; for (const [h] of hs) { x += Math.cos(h * 2 * Math.PI); y += Math.sin(h * 2 * Math.PI); }
  const s = hs.map(v => v[1]).sort((a, b) => a - b)[hs.length >> 1], l = hs.map(v => v[2]).sort((a, b) => a - b)[hs.length >> 1];
  return { h: ((Math.atan2(y, x) / (2 * Math.PI)) + 1) % 1, s, l, count: hs.length };
}

// 목표 색으로 바꾸기. 무채색(흰 눈동자·하이라이트·어두운 외곽선)은 건드리지 않는다. 알파(반투명 몸)는 그대로
function recolor(img, { target, satScale, lightShift = 0, neutralSat = 0.18 } = {}) {
  const out = clone(img), d = out.data;
  const dom = dominantHue(img);
  if (!dom) return { image: out, changed: 0, note: '바꿀 색이 없어요 (무채색 그림)' };
  const [tr, tg, tb] = hex2rgb(target), [th, ts, tl] = rgb2hsl(tr, tg, tb);
  const dh = th - dom.h, sMul = satScale ?? (dom.s ? Math.min(2.5, ts / dom.s) : 1), lAdd = lightShift + (tl - dom.l) * 0.6;
  let changed = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
    if (s < neutralSat || l > 0.93 || l < 0.08) continue; // 흰 눈동자·외곽선 보존
    // 몸 색 근처(색상 차 0.2 이내)만 크게, 나머지 색(장식)은 살짝만 바꾼다
    let hd = Math.abs(h - dom.h); hd = Math.min(hd, 1 - hd);
    const w = hd < 0.2 ? 1 : 0.35;
    const nh = (h + dh * w + 1) % 1, ns = Math.max(0, Math.min(1, s * (1 + (sMul - 1) * w))), nl = Math.max(0.05, Math.min(0.92, l + lAdd * w));
    const [r, g, b] = hsl2rgb(nh, ns, nl); d[i] = r; d[i + 1] = g; d[i + 2] = b; changed++;
  }
  return { image: out, changed, from: dom, to: target };
}

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

// 파일 이름 정규화: 소문자·숫자·하이픈만
function safeName(s) { return String(s).replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/[.]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, ''); }

function run(cmd, args, timeout = 120000) {
  return new Promise((ok, no) => execFile(cmd, args, { timeout, windowsHide: true }, (e, so, se) => e ? no(Object.assign(e, { stderr: se })) : ok(so)));
}

// WebP 변환: cwebp(무손실·알파 보존) → 설정한 명령(예: 별도 가상환경의 Pillow) 순서로 시도. 없으면 건너뛴다
async function toWebp(pngPath, webpPath, cfg = {}) {
  const tries = [];
  if (cfg.webpCommand) tries.push([cfg.webpCommand.command, cfg.webpCommand.args.map(a => a.replace('{in}', pngPath).replace('{out}', webpPath))]);
  tries.push(['cwebp', ['-quiet', '-lossless', '-exact', '-alpha_q', '100', pngPath, '-o', webpPath]]);
  for (const [c, a] of tries) {
    try { await run(c, a); if (fs.existsSync(webpPath) && fs.statSync(webpPath).size > 30) return { ok: true, tool: path.basename(c) }; } catch (e) { /* 다음 방법 */ }
  }
  return { ok: false, skipped: true, reason: 'WebP 변환 도구가 없어요 (cwebp 설치 또는 config의 webpCommand 설정). PNG만 저장했어요' };
}

// 외부 배경 제거 도구 (예: 별도 가상환경의 rembg). ComfyUI 내장 Python은 건드리지 않는다
async function externalRemoveBackground(inPath, outPath, cfg) {
  const c = cfg.bgRemover;
  if (!c || !c.command) return null;
  await run(c.command, c.args.map(a => a.replace('{in}', inPath).replace('{out}', outPath)), c.timeoutMs || 300000);
  return PNG.decode(fs.readFileSync(outPath));
}

module.exports = { estimateBackground, removeBackground, protectInterior, enclosedHoles, alphaReport, validateAlpha, bbox, crop, resize, normalize,
  recolor, dominantHue, rgb2hsl, hsl2rgb, hex2rgb, sha256, safeName, toWebp, externalRemoveBackground, clone, countOpaque };
