/** 토큰·해시·암호화 도구. Node 내장 crypto 만 사용 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/** URL 에 안전한 무작위 토큰 (기본 32바이트 = 256비트) */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

/** 토큰 저장용 HMAC-SHA256 (DB 가 유출돼도 원본 토큰으로 되돌릴 수 없고, 비밀키 없이는 대조표도 만들 수 없다) */
export const hmacHex = (secret: string, value: string) => createHmac('sha256', Buffer.from(secret, 'hex')).update(value).digest('hex');

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** 사람이 옮겨 적는 연결 코드: 헷갈리는 글자(0 O 1 I L) 제외 31자 × 8자리 ≈ 8.5×10^11 */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function humanCode(len = 8): string {
  let s = '';
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[\s-]/g, '');

/** AES-256-GCM (관리자 MFA 비밀값 저장용). 형식: v1.<iv>.<tag>.<암호문> (base64url) */
export function encrypt(keyHex: string, plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), enc.toString('base64url')].join('.');
}
export function decrypt(keyHex: string, box: string): string {
  const [v, iv, tag, data] = box.split('.');
  if (v !== 'v1' || !iv || !tag || !data) throw new Error('bad ciphertext');
  const d = createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), Buffer.from(iv, 'base64url'));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(data, 'base64url')), d.final()]).toString('utf8');
}
