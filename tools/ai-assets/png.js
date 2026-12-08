// PNG 읽기·쓰기 (Node 기본 zlib만 사용, 설치할 것 없음)
// - 읽기: 8비트 회색·회색+알파·RGB·RGBA·팔레트(+tRNS), 비인터레이스. ComfyUI SaveImage 결과(8비트 RGB/RGBA)를 읽기에 충분하다
// - 쓰기: 8비트 RGBA (투명 PNG)
// 이미지 객체: {width, height, data: Uint8Array(width*height*4) RGBA}
'use strict';
const zlib = require('zlib');

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function isPng(buf) {
  return Buffer.isBuffer(buf) && buf.length > 33 && buf.subarray(0, 8).equals(SIG);
}

function decode(buf) {
  if (!isPng(buf)) throw new Error('PNG 형식이 아니에요');
  let pos = 8, w = 0, h = 0, depth = 0, ct = 0, interlace = 0, palette = null, trns = null, ended = false;
  const idat = [];
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos), type = buf.toString('ascii', pos + 4, pos + 8);
    if (pos + 12 + len > buf.length) throw new Error('PNG가 끝까지 저장되지 않았어요 (잘린 파일)');
    const body = buf.subarray(pos + 8, pos + 8 + len);
    const crc = buf.readUInt32BE(pos + 8 + len);
    if (crc32(buf.subarray(pos + 4, pos + 8 + len)) !== crc) throw new Error(`PNG ${type} 조각의 CRC가 맞지 않아요 (깨진 파일)`);
    if (type === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); depth = body[8]; ct = body[9]; interlace = body[12]; }
    else if (type === 'PLTE') palette = body;
    else if (type === 'tRNS') trns = body;
    else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') { ended = true; break; }
    pos += 12 + len;
  }
  if (!ended) throw new Error('PNG에 IEND가 없어요 (잘린 파일)');
  if (!w || !h) throw new Error('PNG 크기를 읽을 수 없어요');
  if (depth !== 8) throw new Error(`8비트 PNG만 지원해요 (이 파일: ${depth}비트)`);
  if (interlace) throw new Error('인터레이스 PNG는 지원하지 않아요');
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct];
  if (!ch) throw new Error(`지원하지 않는 PNG 색 형식 ${ct}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  if (raw.length < h * (stride + 1)) throw new Error('PNG 픽셀 데이터가 모자라요');
  const out = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride), cur = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? cur[x - ch] : 0, b = prev[x], c = x >= ch ? prev[x - ch] : 0;
      let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      else if (f !== 0) throw new Error(`알 수 없는 PNG 필터 ${f}`);
      cur[x] = v & 0xff;
    }
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, i = x * ch;
      if (ct === 6) { out[o] = cur[i]; out[o + 1] = cur[i + 1]; out[o + 2] = cur[i + 2]; out[o + 3] = cur[i + 3]; }
      else if (ct === 2) {
        out[o] = cur[i]; out[o + 1] = cur[i + 1]; out[o + 2] = cur[i + 2]; out[o + 3] = 255;
        if (trns && trns.length >= 6 && cur[i] === trns[1] && cur[i + 1] === trns[3] && cur[i + 2] === trns[5]) out[o + 3] = 0;
      } else if (ct === 0) { out[o] = out[o + 1] = out[o + 2] = cur[i]; out[o + 3] = trns && trns.length >= 2 && cur[i] === trns[1] ? 0 : 255; }
      else if (ct === 4) { out[o] = out[o + 1] = out[o + 2] = cur[i]; out[o + 3] = cur[i + 1]; }
      else if (ct === 3) {
        const k = cur[i];
        if (!palette || k * 3 + 2 >= palette.length) throw new Error('PNG 팔레트 범위를 벗어났어요');
        out[o] = palette[k * 3]; out[o + 1] = palette[k * 3 + 1]; out[o + 2] = palette[k * 3 + 2];
        out[o + 3] = trns && k < trns.length ? trns[k] : 255;
      }
    }
    [prev, cur] = [cur, prev];
  }
  return { width: w, height: h, data: out, colorType: ct, hasAlphaChannel: ct === 4 || ct === 6 || !!trns };
}

function chunk(type, body) {
  const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
  const tb = Buffer.concat([Buffer.from(type, 'ascii'), body]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(tb));
  return Buffer.concat([len, tb, crc]);
}

// RGBA 8비트로 저장. 행마다 필터 0(없음)/1(Sub)/2(Up) 중 작은 쪽을 고른다
function encode(img, opts = {}) {
  const { width: w, height: h, data } = img;
  if (data.length !== w * h * 4) throw new Error('이미지 데이터 크기가 맞지 않아요');
  const stride = w * 4, raw = Buffer.alloc(h * (stride + 1));
  const tmp = [Buffer.alloc(stride), Buffer.alloc(stride), Buffer.alloc(stride)];
  for (let y = 0; y < h; y++) {
    const row = data.subarray(y * stride, (y + 1) * stride), up = y ? data.subarray((y - 1) * stride, y * stride) : null;
    let best = 0, bestSum = Infinity;
    for (let f = 0; f < 3; f++) {
      const t = tmp[f]; let s = 0;
      for (let x = 0; x < stride; x++) {
        const v = f === 0 ? row[x] : f === 1 ? (row[x] - (x >= 4 ? row[x - 4] : 0)) & 0xff : (row[x] - (up ? up[x] : 0)) & 0xff;
        t[x] = v; s += v < 128 ? v : 256 - v;
      }
      if (s < bestSum) { bestSum = s; best = f; }
    }
    raw[y * (stride + 1)] = best; tmp[best].copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const parts = [SIG, chunk('IHDR', ihdr)];
  if (opts.text) for (const [k, v] of Object.entries(opts.text)) parts.push(chunk('tEXt', Buffer.from(`${k}\0${v}`, 'latin1')));
  parts.push(chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}

function create(w, h, rgba = [0, 0, 0, 0]) {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(rgba, i * 4);
  return { width: w, height: h, data };
}

module.exports = { decode, encode, create, isPng, crc32 };
