/** 17.4 구독 권한 테스트 ENT-01 ~ ENT-08 (결제 없음: 개발용 부여만) */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { adminLoggedIn, childOf, makeEnv, parentLoggedIn, type TestEnv } from '../helpers.ts';
import { computeEntitlements } from '../../src/modules/entitlements/service.ts';
import { loadConfig } from '../../src/config/env.ts';

let env: TestEnv;
let billing: Awaited<ReturnType<typeof adminLoggedIn>>;
beforeAll(async () => {
  env = await makeEnv();
});
// 테스트마다 새 결제 관리자 로그인 (시계를 앞으로 돌리는 테스트가 있어 관리자 세션 유휴 만료 30분을 넘기 때문)
beforeEach(async () => {
  billing = await adminLoggedIn(env, ['BILLING_OPERATOR']);
});
afterAll(async () => env.close());

const allowed = async (c: { get: (u: string) => Promise<{ j: any }> }, f: string) => (await c.get(`/entitlements/me/${f}`)).j.data.allowed as boolean;

describe('17.4 구독 권한', () => {
  it('ENT-01 FREE 기본 기능 사용 가능', async () => {
    const p = await parentLoggedIn(env);
    expect(await allowed(p.c, 'PARENT_BASIC_DASHBOARD')).toBe(true);
    expect(await allowed(p.c, 'PARENT_PLAY_TIME_CONTROL')).toBe(true); // 안전 기능은 무료
  });

  it('ENT-02 FREE 유료 기능 차단', async () => {
    const p = await parentLoggedIn(env);
    for (const f of ['CUSTOM_QUESTION_CREATE', 'LEARNING_REPORT_ADVANCED', 'AI_QUESTION_GENERATION']) expect(await allowed(p.c, f), f).toBe(false);
  });

  it('ENT-03 테스트 PLUS 기능 권한', async () => {
    const p = await parentLoggedIn(env);
    const g = await billing.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'PLUS', days: 30, reason: 'QA PLUS test' });
    expect(g.statusCode).toBe(201);
    expect(await allowed(p.c, 'CUSTOM_QUESTION_CREATE')).toBe(true);
    expect(await allowed(p.c, 'CUSTOM_QUESTION_BULK_IMPORT')).toBe(false); // FAMILY 전용
    expect((await p.c.get('/entitlements/me')).j.data.planCode).toBe('PLUS');
  });

  it('ENT-04 테스트 FAMILY 기능 권한 (기존 구독은 교체)', async () => {
    const p = await parentLoggedIn(env);
    await billing.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'PLUS', days: 30, reason: 'QA PLUS' });
    await billing.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'FAMILY', days: 30, reason: 'QA FAMILY' });
    expect(await allowed(p.c, 'CUSTOM_QUESTION_BULK_IMPORT')).toBe(true);
    expect(await env.ctx.db.subscription.count({ where: { parentAccountId: p.accountId, status: 'ACTIVE' } })).toBe(1);
  });

  it('ENT-05·06 구독 만료 후 유료 권한 차단, 무료 기능·자녀 데이터 유지', async () => {
    const p = await parentLoggedIn(env);
    const ch = await childOf(env, p.c);
    await billing.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'PLUS', days: 1, reason: 'QA expiry' });
    expect(await allowed(p.c, 'CUSTOM_QUESTION_CREATE')).toBe(true);
    env.clock.advance(25 * 60 * 60_000); // 기간 지남
    // 웹 세션 유휴 만료(8h) 때문에 다시 로그인
    await p.c.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: 'Parent-Pass-9876!' });
    expect(await allowed(p.c, 'CUSTOM_QUESTION_CREATE')).toBe(false);
    expect(await allowed(p.c, 'PARENT_BASIC_DASHBOARD')).toBe(true);
    expect((await p.c.get(`/parents/children/${ch.accountId}`)).statusCode).toBe(200);
    // 관리자 만료 처리 경로 (시계를 돌렸으므로 관리자 다시 로그인)
    billing = await adminLoggedIn(env, ['BILLING_OPERATOR']);
    const p2 = await parentLoggedIn(env);
    const g = await billing.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p2.accountId, planCode: 'PLUS', days: 30, reason: 'QA expire api' });
    expect((await billing.c.post(`/admin/subscriptions/${g.j.data.subscriptionId}/expire`, { reason: 'QA expire' })).statusCode).toBe(200);
    expect(await allowed(p2.c, 'CUSTOM_QUESTION_CREATE')).toBe(false);
  });

  it('ENT-07 부모가 아닌 계정의 유료 권한 변경 차단', async () => {
    const p = await parentLoggedIn(env);
    const ch = await childOf(env, p.c);
    // 자녀·부모 계정은 부여 API 자체 불가
    expect((await ch.k.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'PLUS', days: 30, reason: 'kid' })).statusCode).toBe(401);
    // 플레이어 대상 부여 불가 (부모 계정만 구독 대상)
    expect((await billing.c.post('/admin/subscriptions/dev-grant', { parentAccountId: ch.accountId, planCode: 'PLUS', days: 30, reason: 'player target' })).statusCode).toBe(404);
    // 결제 역할이 아닌 관리자 불가
    const game = await adminLoggedIn(env, ['GAME_OPERATOR']);
    expect((await game.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'PLUS', days: 30, reason: 'wrong role' })).statusCode).toBe(403);
    expect((await ch.k.get('/entitlements/me')).j.data.features.every((f: { allowed: boolean }) => !f.allowed)).toBe(true);
  });

  it('ENT-08 운영 환경에서 테스트 권한 사용 차단 (부여 API 차단 + 계산에서 제외)', async () => {
    const p = await parentLoggedIn(env);
    await billing.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'FAMILY', days: 30, reason: 'QA prod guard' });
    // 같은 DB 를 운영 설정으로 계산 → 개발용 부여는 무시
    const prodCfg = loadConfig({
      ...process.env,
      NODE_ENV: 'production',
      APP_ENV: 'PRODUCTION',
      GUARDIAN_CONSENT_MODE: 'required',
      GAME_STATIC_DIR: '',
      DATABASE_URL: process.env.TEST_DATABASE_URL,
      EMAIL_PROVIDER: 'none',
      PARENT_CONSENT_PROVIDER: 'none',
      COOKIE_SECURE: 'true',
      CORS_ORIGINS: 'https://parent.example.test',
      APP_BASE_URL: 'https://parent.example.test',
      ADMIN_BOOTSTRAP_ENABLED: 'false',
    });
    const prodCtx = { ...env.ctx, config: prodCfg };
    const v = await computeEntitlements(prodCtx, p.accountId, 'PARENT');
    expect(v.planCode).toBe('FREE');
    expect(v.features.find((f) => f.code === 'CUSTOM_QUESTION_BULK_IMPORT')?.allowed).toBe(false);
    // 운영 설정 서버에서 부여 API 호출 → NOT_AVAILABLE_IN_ENVIRONMENT
    const { makeEnv: mk } = await import('../helpers.ts');
    const prodEnv = await mk({
      NODE_ENV: 'production',
      APP_ENV: 'PRODUCTION',
      EMAIL_PROVIDER: 'none',
      PARENT_CONSENT_PROVIDER: 'none',
      COOKIE_SECURE: 'true',
      CORS_ORIGINS: 'https://parent.example.test',
      APP_BASE_URL: 'https://parent.example.test',
    }, new (await import('../../src/modules/parents/consent-provider.ts')).UnavailableConsentVerifier());
    const b2 = await adminLoggedIn(prodEnv, ['BILLING_OPERATOR']);
    const r = await b2.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'PLUS', days: 30, reason: 'prod attempt' });
    expect(r.statusCode).toBe(403);
    expect(r.j.error.code).toBe('NOT_AVAILABLE_IN_ENVIRONMENT');
    expect(await env.ctx.db.adminAuditLog.count({ where: { adminAccountId: b2.accountId, action: 'SUBSCRIPTION_DEV_GRANT', success: false } })).toBe(1);
    await prodEnv.close();
  });
});
