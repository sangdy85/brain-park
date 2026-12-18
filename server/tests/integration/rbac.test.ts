/** 17.2 권한 테스트 RBAC-01 ~ RBAC-10 + 6.3 필수 차단 항목 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, PW_PLAYER, adminLoggedIn, childOf, makeEnv, parentLoggedIn, uid, type TestEnv } from '../helpers.ts';

let env: TestEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => env.close());

describe('17.2 권한', () => {
  it('RBAC-01 플레이어의 부모 전용 API 접근 차단', async () => {
    const p = await parentLoggedIn(env);
    const { k } = await childOf(env, p.c);
    for (const [m, u] of [
      ['GET', '/parents/me'],
      ['GET', '/parents/children'],
      ['POST', '/parents/children/link-request'],
    ] as const) {
      const r = await k.req(m, u, m === 'GET' ? undefined : { code: 'ABCDEFGH' });
      expect(r.statusCode, u).toBe(403);
      expect(r.j.error.code).toBe('FORBIDDEN');
    }
  });

  it('RBAC-02 플레이어의 관리자 API 접근 차단 (쿠키·Bearer 모두)', async () => {
    const p = await parentLoggedIn(env);
    const { k, loginId } = await childOf(env, p.c);
    expect((await k.get('/admin/me')).statusCode).toBe(401);
    const m = new Client(env.app);
    const l = await m.post('/auth/login', { accountType: 'PLAYER', identifier: loginId, password: PW_PLAYER, client: 'mobile' });
    m.bearer = l.j.data.accessToken;
    const r = await m.get('/admin/me');
    expect(r.statusCode).toBe(403);
    expect(r.j.error.code).toBe('FORBIDDEN');
    expect((await m.get('/admin/audit-logs')).statusCode).toBe(403);
  });

  it('RBAC-03 부모의 관리자 API 접근 차단', async () => {
    const p = await parentLoggedIn(env);
    const m = new Client(env.app);
    const l = await m.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: 'Parent-Pass-9876!', client: 'mobile' });
    m.bearer = l.j.data.accessToken;
    for (const u of ['/admin/me', '/admin/audit-logs', `/admin/accounts/${p.accountId}`]) expect((await m.get(u)).statusCode, u).toBe(403);
    expect((await m.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'PLUS', days: 30, reason: 'self grant' })).statusCode).toBe(403);
  });

  it('RBAC-04 부모의 다른 가정 자녀 조회 차단 (존재 여부도 비노출: 404)', async () => {
    const a = await parentLoggedIn(env);
    const b = await parentLoggedIn(env);
    const childB = await childOf(env, b.c);
    const r = await a.c.get(`/parents/children/${childB.accountId}`);
    expect(r.statusCode).toBe(404);
    const missing = await a.c.get(`/parents/children/00000000-0000-4000-8000-000000000000`);
    expect(r.j.error).toEqual(missing.j.error);
    expect((await a.c.get('/parents/children')).j.data.children).toEqual([]);
    expect((await b.c.get(`/parents/children/${childB.accountId}`)).statusCode).toBe(200);
  });

  it('RBAC-05 타인의 플레이어 프로필 수정 차단', async () => {
    const a = await parentLoggedIn(env);
    const b = await parentLoggedIn(env);
    const childB = await childOf(env, b.c);
    expect((await a.c.patch(`/parents/children/${childB.accountId}`, { learningAge: 10 })).statusCode).toBe(404);
    expect((await a.c.post(`/parents/children/${childB.accountId}/password-reset`, { newPassword: 'Hijack-Pass-777' })).statusCode).toBe(404);
    expect((await a.c.del(`/parents/children/${childB.accountId}`)).statusCode).toBe(404);
    // 플레이어끼리: 다른 플레이어를 지정할 경로 자체가 없다
    const childA = await childOf(env, a.c);
    expect((await childA.k.patch(`/players/${childB.accountId}`, { learningAge: 10 })).statusCode).toBe(404);
    const prof = await env.ctx.db.playerProfile.findUniqueOrThrow({ where: { accountId: childB.accountId } });
    expect(prof.learningAge).toBe(8);
    expect((await b.c.post('/auth/login', { accountType: 'PLAYER', identifier: childB.loginId, password: PW_PLAYER })).statusCode).toBe(200);
  });

  it('RBAC-06 요청 데이터의 역할·계정 유형 변조 차단', async () => {
    const p = await parentLoggedIn(env);
    const { k } = await childOf(env, p.c);
    const r1 = await k.patch('/players/me', { learningAge: 9, role: 'SUPER_ADMIN' });
    const r2 = await k.patch('/players/me', { learningAge: 9, accountType: 'ADMIN', permissions: ['admin.access'] });
    expect(r1.statusCode).toBe(400);
    expect(r2.statusCode).toBe(400);
    const r3 = await new Client(env.app).post('/auth/parent/register', { email: `${uid('x')}@example.test`, password: 'Parent-Pass-9876!', roles: ['SUPER_ADMIN'] });
    expect(r3.statusCode).toBe(400);
    // 헤더로 역할을 흉내 내도 무시
    const r4 = await k.req('GET', '/admin/me', undefined, { 'x-role': 'SUPER_ADMIN', 'x-account-type': 'ADMIN' });
    expect(r4.statusCode).toBe(401);
    const me = await k.get('/auth/me');
    expect(me.j.data.roles).toEqual(['PLAYER']);
  });

  it('RBAC-07 제한된 관리자의 권한 초과 차단 (+ 실패도 감사 기록)', async () => {
    const viewer = await adminLoggedIn(env, ['ANALYTICS_VIEWER']);
    const support = await adminLoggedIn(env, ['CUSTOMER_SUPPORT']);
    const p = await parentLoggedIn(env);
    expect((await viewer.c.get('/admin/me')).statusCode).toBe(200);
    expect((await viewer.c.get(`/admin/accounts/${p.accountId}`)).statusCode).toBe(403);
    expect((await viewer.c.post(`/admin/accounts/${p.accountId}/suspend`, { reason: 'test overreach' })).statusCode).toBe(403);
    expect((await viewer.c.post('/admin/admins', { loginId: uid('adm'), roles: ['SUPER_ADMIN'], reason: 'escalate' })).statusCode).toBe(403);
    // 고객지원: 회원 정지는 가능, 관리자 생성·감사 로그·결제는 불가, 관리자 계정 정지도 불가
    expect((await support.c.post('/admin/admins', { loginId: uid('adm'), roles: ['SUPER_ADMIN'], reason: 'escalate' })).statusCode).toBe(403);
    expect((await support.c.get('/admin/audit-logs')).statusCode).toBe(403);
    expect((await support.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'PLUS', days: 3, reason: 'overreach' })).statusCode).toBe(403);
    expect((await support.c.post(`/admin/accounts/${viewer.accountId}/suspend`, { reason: 'suspend another admin' })).statusCode).toBe(403);
    const denied = await env.ctx.db.adminAuditLog.count({ where: { adminAccountId: { in: [viewer.accountId, support.accountId] }, success: false } });
    expect(denied).toBeGreaterThanOrEqual(6);
  });

  it('RBAC-08 정지된 계정의 API 접근 차단 (기존 토큰 즉시 무효, 다시 로그인 불가)', async () => {
    const support = await adminLoggedIn(env, ['CUSTOMER_SUPPORT']);
    const p = await parentLoggedIn(env);
    const m = new Client(env.app);
    const l = await m.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: 'Parent-Pass-9876!', client: 'mobile' });
    m.bearer = l.j.data.accessToken;
    const s = await support.c.post(`/admin/accounts/${p.accountId}/suspend`, { reason: 'abuse report #1' });
    expect(s.statusCode).toBe(200);
    expect((await p.c.get('/parents/me')).statusCode).toBe(401);
    expect((await m.get('/auth/me')).statusCode).toBe(401);
    expect((await m.post('/auth/refresh', { refreshToken: l.j.data.refreshToken })).statusCode).toBe(401);
    expect((await new Client(env.app).post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: 'Parent-Pass-9876!' })).statusCode).toBe(401);
    const u = await support.c.post(`/admin/accounts/${p.accountId}/unsuspend`, { reason: 'resolved' });
    expect(u.j.data.status).toBe('ACTIVE');
    expect((await new Client(env.app).post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: 'Parent-Pass-9876!' })).statusCode).toBe(200);
  });

  it('RBAC-09 구독 권한의 클라이언트 변조 차단', async () => {
    const p = await parentLoggedIn(env);
    const before = await p.c.get('/entitlements/me');
    expect(before.j.data.planCode).toBe('FREE');
    expect((await p.c.patch('/entitlements/me', { planCode: 'FAMILY' })).statusCode).toBe(404);
    expect((await p.c.post('/entitlements/me', { features: ['CUSTOM_QUESTION_CREATE'] })).statusCode).toBe(404);
    expect((await p.c.req('GET', '/entitlements/me/CUSTOM_QUESTION_CREATE', undefined, { 'x-plan': 'FAMILY' })).j.data.allowed).toBe(false);
    expect((await p.c.get('/entitlements/me?plan=FAMILY')).j.data.planCode).toBe('FREE');
  });

  it('RBAC-10 정상적인 본인 데이터 접근 성공', async () => {
    const p = await parentLoggedIn(env);
    const ch = await childOf(env, p.c);
    expect((await p.c.get('/parents/me')).statusCode).toBe(200);
    const list = await p.c.get('/parents/children');
    expect(list.j.data.children.map((x: { accountId: string }) => x.accountId)).toEqual([ch.accountId]);
    expect((await p.c.get(`/parents/children/${ch.accountId}`)).statusCode).toBe(200);
    const me = await ch.k.get('/players/me');
    expect(me.statusCode).toBe(200);
    expect(me.j.data.restricted).toBe(false);
    expect((await ch.k.patch('/players/me', { learningAge: 9 })).statusCode).toBe(200);
    expect((await ch.k.get('/entitlements/me')).j.data.planCode).toBe('NONE');
  });
});
