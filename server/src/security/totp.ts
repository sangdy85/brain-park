/** TOTP (RFC 6238, HMAC-SHA1, 30초, 6자리). 외부 라이브러리 없이 Node crypto 로 구현하고 RFC 시험 벡터로 검사한다 */
import { createHmac, randomBytes } from 'node:crypto';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.replace(/=+$/, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error('bad base32');
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export const newTotpSecret = () => base32Encode(randomBytes(20));

export function hotp(secret: Buffer, counter: bigint, digits = 6): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(counter);
  const h = createHmac('sha1', secret).update(msg).digest();
  const off = h[h.length - 1]! & 0x0f;
  const bin = ((h[off]! & 0x7f) << 24) | (h[off + 1]! << 16) | (h[off + 2]! << 8) | h[off + 3]!;
  return String(bin % 10 ** digits).padStart(digits, '0');
}

export const stepOf = (ms: number) => BigInt(Math.floor(ms / 1000 / 30));

export function totp(secretB32: string, ms = Date.now(), digits = 6): string {
  return hotp(base32Decode(secretB32), stepOf(ms), digits);
}

/** 앞뒤 1구간(±30초) 허용. 맞으면 그 구간 번호를 돌려준다 (같은 코드 재사용 방지용) */
export function verifyTotp(secretB32: string, code: string, ms = Date.now()): bigint | null {
  const key = base32Decode(secretB32);
  const now = stepOf(ms);
  for (const d of [0n, -1n, 1n]) {
    if (hotp(key, now + d) === code) return now + d;
  }
  return null;
}

export const otpauthUri = (label: string, secretB32: string) =>
  `otpauth://totp/${encodeURIComponent('BrainPark Admin:' + label)}?secret=${secretB32}&issuer=${encodeURIComponent('BrainPark Admin')}&algorithm=SHA1&digits=6&period=30`;
