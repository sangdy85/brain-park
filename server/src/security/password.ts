/**
 * 비밀번호 해시·정책 (지침 8.4)
 * - Argon2id, OWASP 권장 최소값 m=19 MiB, t=2, p=1. Salt 는 argon2 라이브러리가 16바이트 무작위로 만든다.
 * - 평문·복호화 가능한 형태로 저장하지 않는다. 해시 문자열($argon2id$...)만 저장.
 * - 흔한 비밀번호 차단: 저장소 안의 목록(common-passwords.ts) + 규칙(반복·연속·아이디 포함).
 *   유출 비밀번호 DB(예: HIBP k-익명 API) 대조는 외부 서비스 호출이라 이번 단계에서 쓰지 않는다 (승인 필요 항목).
 */
import argon2 from 'argon2';
import { COMMON_PASSWORDS } from './common-passwords.ts';

const OPTS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (plain: string) => argon2.hash(plain, OPTS);

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

/** 계정이 없을 때도 같은 시간만큼 계산해 응답 시간으로 계정 존재를 알 수 없게 한다 */
let dummy: Promise<string> | null = null;
export async function burnPasswordCheck(plain: string): Promise<void> {
  dummy ??= hashPassword('dummy-password-for-timing-' + Math.random());
  await verifyPassword(await dummy, plain);
}

export type PasswordProblem = 'TOO_SHORT' | 'TOO_LONG' | 'COMMON' | 'REPEATED' | 'SEQUENTIAL' | 'CONTAINS_IDENTIFIER';

const isSequential = (s: string) => {
  if (s.length < 4) return false;
  const codes = [...s].map((c) => c.charCodeAt(0));
  const d = codes[1]! - codes[0]!;
  return Math.abs(d) === 1 && codes.every((c, i) => i === 0 || c - codes[i - 1]! === d);
};

export function checkPasswordPolicy(pw: string, minLength: number, identifier?: string): PasswordProblem[] {
  const problems: PasswordProblem[] = [];
  if ([...pw].length < minLength) problems.push('TOO_SHORT');
  if (pw.length > 128) problems.push('TOO_LONG');
  const lower = pw.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) problems.push('COMMON');
  if (/^(.)\1+$/.test(pw)) problems.push('REPEATED');
  if (isSequential(lower)) problems.push('SEQUENTIAL');
  if (identifier) {
    const id = identifier.toLowerCase().split('@')[0]!;
    if (id.length >= 4 && lower.includes(id)) problems.push('CONTAINS_IDENTIFIER');
  }
  return problems;
}
