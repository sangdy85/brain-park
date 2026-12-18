/** 보안 도구 단위 테스트 (DB 없음) */
import { describe, expect, it } from 'vitest';
import { base32Encode, hotp, totp, verifyTotp } from '../../src/security/totp.ts';
import { decrypt, encrypt, hmacHex, humanCode, normalizeCode, safeEqual } from '../../src/security/crypto.ts';
import { checkPasswordPolicy, hashPassword, verifyPassword } from '../../src/security/password.ts';
import { ConfigError, loadConfig } from '../../src/config/env.ts';
import { MockConsentVerifier, createConsentVerifier } from '../../src/modules/parents/consent-provider.ts';
import { scrub } from '../../src/modules/audit.ts';

const K = 'a'.repeat(64);
const base = {
  APP_ENV: 'LOCAL',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  TOKEN_HASH_SECRET: '1'.repeat(64),
  CSRF_SECRET: '2'.repeat(64),
  IP_HASH_SECRET: '3'.repeat(64),
  MFA_ENCRYPTION_KEY: '4'.repeat(64),
  APP_BASE_URL: 'http://localhost:5173',
  EMAIL_PROVIDER: 'file',
  PARENT_CONSENT_PROVIDER: 'mock',
};
const prod = { ...base, NODE_ENV: 'production', APP_ENV: 'PRODUCTION', EMAIL_PROVIDER: 'none', PARENT_CONSENT_PROVIDER: 'none', COOKIE_SECURE: 'true', CORS_ORIGINS: 'https://p.example', APP_BASE_URL: 'https://p.example' };

describe('TOTP (RFC 6238 부록 B 시험 벡터, SHA-1)', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  it.each([
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
  ])('T=%i → %s', (t, code) => {
    expect(totp(secret, t * 1000, 8)).toBe(code);
  });
  it('RFC 4226 HOTP 벡터', () => {
    const k = Buffer.from('12345678901234567890');
    expect([0n, 1n, 2n, 9n].map((c) => hotp(k, c))).toEqual(['755224', '287082', '359152', '520489']);
  });
  it('±30초 허용, 그 밖은 거부', () => {
    const now = 1_800_000_000_000;
    expect(verifyTotp(secret, totp(secret, now - 30_000), now)).not.toBeNull();
    expect(verifyTotp(secret, totp(secret, now - 90_000), now)).toBeNull();
  });
});

describe('암호화·토큰', () => {
  it('AES-256-GCM 왕복, 변조 거부', () => {
    const box = encrypt(K, 'JBSWY3DPEHPK3PXP');
    expect(decrypt(K, box)).toBe('JBSWY3DPEHPK3PXP');
    const parts = box.split('.');
    parts[3] = parts[3]!.slice(0, -2) + (parts[3]!.endsWith('A') ? 'BB' : 'AA');
    expect(() => decrypt(K, parts.join('.'))).toThrow();
    expect(() => decrypt('b'.repeat(64), box)).toThrow();
  });
  it('HMAC 은 비밀키마다 다르고 결정적', () => {
    expect(hmacHex(K, 'x')).toBe(hmacHex(K, 'x'));
    expect(hmacHex(K, 'x')).not.toBe(hmacHex('b'.repeat(64), 'x'));
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
  });
  it('연결 코드: 헷갈리는 글자 없음, 정규화', () => {
    for (let i = 0; i < 200; i++) expect(humanCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$/);
    expect(normalizeCode('abcd-efgh ')).toBe('ABCDEFGH');
  });
});

describe('비밀번호', () => {
  it('Argon2id 해시·검증, 같은 비밀번호도 매번 다른 해시(Salt)', async () => {
    const a = await hashPassword('Correct-Horse-9');
    const b = await hashPassword('Correct-Horse-9');
    expect(a).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(a).not.toBe(b);
    expect(await verifyPassword(a, 'Correct-Horse-9')).toBe(true);
    expect(await verifyPassword(a, 'correct-horse-9')).toBe(false);
    expect(await verifyPassword('not-a-hash', 'x')).toBe(false);
  });
  it('정책: 길이·흔한 비밀번호·반복·연속·아이디 포함', () => {
    expect(checkPasswordPolicy('Short1', 8)).toContain('TOO_SHORT');
    expect(checkPasswordPolicy('x'.repeat(129), 8)).toContain('TOO_LONG');
    expect(checkPasswordPolicy('Password123', 8)).toContain('COMMON');
    expect(checkPasswordPolicy('zzzzzzzzzz', 8)).toContain('REPEATED');
    expect(checkPasswordPolicy('abcdefghij', 8)).toContain('SEQUENTIAL');
    expect(checkPasswordPolicy('minsu-2026!x', 8, 'minsu')).toContain('CONTAINS_IDENTIFIER');
    expect(checkPasswordPolicy('Kid-Pass-1234', 8, 'kid12')).toEqual([]);
    expect(checkPasswordPolicy('긴한글비밀번호입니다', 8)).toEqual([]);
  });
});

describe('환경 설정 (운영 안전장치)', () => {
  it('개발 설정은 통과', () => {
    expect(loadConfig(base as NodeJS.ProcessEnv).isProduction).toBe(false);
  });
  it('필수 비밀값이 없거나 짧으면 거부, 오류 메시지에 값 자체는 없음', () => {
    expect(() => loadConfig({ ...base, TOKEN_HASH_SECRET: 'short' } as NodeJS.ProcessEnv)).toThrow(ConfigError);
    try {
      loadConfig({ ...base, CSRF_SECRET: 'secretvalue123' } as NodeJS.ProcessEnv);
    } catch (e) {
      expect(String(e)).not.toContain('secretvalue123');
    }
  });
  it('운영: 정상 설정은 통과', () => {
    expect(loadConfig(prod as NodeJS.ProcessEnv).isProduction).toBe(true);
  });
  it.each([
    ['Mock 보호자 확인', { PARENT_CONSENT_PROVIDER: 'mock' }],
    ['개발용 메일', { EMAIL_PROVIDER: 'file' }],
    ['비보안 쿠키', { COOKIE_SECURE: 'false' }],
    ['관리자 초기화 켜짐', { ADMIN_BOOTSTRAP_ENABLED: 'true' }],
    ['http CORS', { CORS_ORIGINS: 'http://p.example' }],
    ['같은 비밀키 재사용', { CSRF_SECRET: '1'.repeat(64) }],
    ['NODE_ENV 불일치', { NODE_ENV: 'development' }],
    ['보호자 동의 보류 모드', { GUARDIAN_CONSENT_MODE: 'deferred' }],
  ])('운영: %s → 시작 거부', (_n, over) => {
    expect(() => loadConfig({ ...prod, ...over } as NodeJS.ProcessEnv)).toThrow(ConfigError);
  });
  it('Mock 보호자 확인은 PRODUCTION 에서 만들 수도, 실행될 수도 없음', async () => {
    expect(() => createConsentVerifier('mock', 'PRODUCTION')).toThrow();
    await expect(new MockConsentVerifier('PRODUCTION').verify({ method: 'MOCK', token: 'mock-approve' })).rejects.toThrow();
    const v = await new MockConsentVerifier('TEST').verify({ method: 'MOCK', token: 'mock-approve' });
    expect(v).toMatchObject({ ok: true, isMock: true });
  });
});

describe('감사 기록 정리', () => {
  it('비밀값 키 이름은 [REDACTED]', () => {
    expect(scrub({ status: 'A', password: 'x', nested: { refreshToken: 'y', email: 'a@b', ok: 1 } })).toEqual({
      status: 'A',
      password: '[REDACTED]',
      nested: { refreshToken: '[REDACTED]', email: '[REDACTED]', ok: 1 },
    });
  });
});
