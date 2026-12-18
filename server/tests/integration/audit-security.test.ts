/** 15 관리자 감사 로그 · 14 보안 · 17.6 서버 안정성 일부 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { CONSENT, Client, PW_PARENT, PW_PLAYER, adminLoggedIn, childOf, makeEnv, parentLoggedIn, uid, type TestEnv } from '../helpers.ts';
import { ADMIN_ROLES, FEATURES, PERMISSIONS, PLAN_FEATURES, ROLE_PERMISSIONS } from '@brainpark/shared-contracts';
import { buildApp } from '../../src/app.ts';
import { createDb } from '../../src/db.ts';
import { MemoryMailer } from '../../src/modules/notify/email.ts';
import { MockConsentVerifier } from '../../src/modules/parents/consent-provider.ts';

let env: TestEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => env.close());

describe('관리자 감사 로그', () => {
  it('AUDIT-01 중요 작업 기록 (정지·해제·개인정보 조회·구독 부여·관리자 생성) + 비밀값 없음', async () => {
    const sa = await adminLoggedIn(env, ['SUPER_ADMIN']);
    const bill = await adminLoggedIn(env, ['BILLING_OPERATOR']);
    const p = await parentLoggedIn(env);
    const ch = await childOf(env, p.c);
    await sa.c.get(`/admin/accounts/${ch.accountId}`);
    await sa.c.post(`/admin/accounts/${p.accountId}/suspend`, { reason: 'audit test suspend' });
    await sa.c.post(`/admin/accounts/${p.accountId}/unsuspend`, { reason: 'audit test unsuspend' });
    await bill.c.post('/admin/subscriptions/dev-grant', { parentAccountId: p.accountId, planCode: 'PLUS', days: 7, reason: 'audit test grant' });
    const created = await sa.c.post('/admin/admins', { loginId: uid('adm'), roles: ['EDUCATION_OPERATOR'], reason: 'audit test create' });
    expect(created.statusCode).toBe(201);
    const rows = await env.ctx.db.adminAuditLog.findMany({ where: { adminAccountId: { in: [sa.accountId, bill.accountId] } }, orderBy: { createdAt: 'asc' } });
    const actions = rows.map((r) => r.action);
    for (const a of ['CHILD_ACCOUNT_VIEW', 'ACCOUNT_SUSPEND', 'ACCOUNT_UNSUSPEND', 'SUBSCRIPTION_DEV_GRANT', 'ADMIN_CREATE']) expect(actions).toContain(a);
    const sus = rows.find((r) => r.action === 'ACCOUNT_SUSPEND')!;
    expect(sus).toMatchObject({ targetType: 'account', targetId: p.accountId, reason: 'audit test suspend', success: true, adminRoles: ['SUPER_ADMIN'] });
    expect(sus.before).toEqual({ status: 'ACTIVE' });
    expect(sus.requestId).toMatch(/^req_/);
    const all = JSON.stringify(rows);
    expect(all).not.toContain(created.j.data.initialPassword);
    expect(all).not.toContain(created.j.data.totpSecret);
    expect(all).not.toContain(PW_PARENT);
    // 감사 로그 조회도 기록
    const list = await sa.c.get('/admin/audit-logs?limit=5');
    expect(list.statusCode).toBe(200);
    expect(await env.ctx.db.adminAuditLog.count({ where: { adminAccountId: sa.accountId, action: 'AUDIT_LOG_READ' } })).toBe(1);
  });

  it('AUDIT-02 감사 로그는 수정·삭제 불가 (DB 트리거: 애플리케이션 DB 계정으로도)', async () => {
    const sa = await adminLoggedIn(env, ['SUPER_ADMIN']);
    await sa.c.get('/admin/audit-logs');
    const c = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await c.connect();
    await expect(c.query(`UPDATE admin_audit_logs SET success = false WHERE admin_account_id = $1`, [sa.accountId])).rejects.toThrow(/append-only/);
    await expect(c.query(`DELETE FROM admin_audit_logs WHERE admin_account_id = $1`, [sa.accountId])).rejects.toThrow(/append-only/);
    await expect(c.query(`TRUNCATE admin_audit_logs`)).rejects.toThrow(/append-only/);
    await c.end();
    expect(await env.ctx.db.adminAuditLog.count({ where: { adminAccountId: sa.accountId } })).toBe(1);
    // API 에도 수정·삭제 경로 없음
    const any = await sa.c.del('/admin/audit-logs');
    expect(any.statusCode).toBe(404);
  });
});

describe('보안·개인정보', () => {
  it('SEC-01 로그에 비밀번호·토큰·쿠키·인증 코드가 남지 않음 (전체 흐름 뒤 로그 검사)', async () => {
    const e = await makeEnv();
    const p = await parentLoggedIn(e);
    const ch = await childOf(e, p.c);
    const m = new Client(e.app);
    const l = await m.post('/auth/login', { accountType: 'PLAYER', identifier: ch.loginId, password: PW_PLAYER, client: 'mobile' });
    m.bearer = l.j.data.accessToken;
    await m.get('/players/me');
    const rr = await m.post('/auth/refresh', { refreshToken: l.j.data.refreshToken });
    await new Client(e.app).post('/auth/password/forgot', { email: p.email });
    const resetToken = e.mail.lastTo(p.email, 'PASSWORD_RESET')!.vars.token;
    const adm = await adminLoggedIn(e, ['SUPER_ADMIN']);
    await adm.c.get('/admin/me');
    const logs = e.logs.join('\n');
    expect(e.logs.length).toBeGreaterThan(20);
    const secrets = [PW_PARENT, PW_PLAYER, l.j.data.accessToken, l.j.data.refreshToken, rr.j.data.accessToken, resetToken, adm.initialPassword, adm.totpSecret, p.c.cookies.get('bp_sid')!, p.c.csrf!];
    for (const s of secrets) expect(logs.includes(s), 'leaked: ' + s.slice(0, 4)).toBe(false);
    expect(logs).not.toMatch(/"authorization":"Bearer/i);
    expect(logs).not.toContain(p.email); // 요청 본문을 로그에 남기지 않음
    await e.close();
  });

  it('SEC-02 보안 이벤트에도 비밀값 없음', async () => {
    const rows = await env.ctx.db.accountSecurityEvent.findMany({ take: 2000 });
    const s = JSON.stringify(rows);
    expect(s).not.toContain(PW_PARENT);
    expect(s).not.toContain(PW_PLAYER);
    expect(rows.every((r) => r.ipHash === null || /^[0-9a-f]{64}$/.test(r.ipHash))).toBe(true);
  });

  it('SEC-03 요청 크기 제한·JSON 외 형식 거부·알 수 없는 필드 거부', async () => {
    const c = new Client(env.app);
    const big = await c.post('/auth/login', { accountType: 'PLAYER', identifier: 'a', password: 'x'.repeat(70_000) });
    expect(big.statusCode).toBe(413);
    const form = await env.app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'accountType=PLAYER' });
    expect(form.statusCode).toBe(415);
    const extra = await c.post('/auth/login', { accountType: 'PLAYER', identifier: 'abcd', password: 'x', isAdmin: true });
    expect(extra.statusCode).toBe(400);
  });

  it('SEC-04 SQL 인젝션 문자열은 그냥 값으로 처리 (Prisma 매개변수화)', async () => {
    const c = new Client(env.app);
    const r = await c.post('/auth/login', { accountType: 'PARENT', identifier: "x' OR '1'='1", password: "' OR 1=1 --" });
    expect(r.statusCode).toBe(401);
    const r2 = await c.post('/auth/player/register', { loginId: "kid'; DROP TABLE accounts;--", password: PW_PLAYER, learningAge: 7 });
    expect(r2.statusCode).toBe(400);
    expect(await env.ctx.db.account.count()).toBeGreaterThan(0);
  });

  it('SEC-05 보안 헤더·CORS 허용 목록', async () => {
    const r = await env.app.inject({ method: 'GET', url: '/api/v1/health', headers: { origin: 'https://evil.example' } });
    expect(r.headers['access-control-allow-origin']).toBeUndefined();
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(String(r.headers['content-security-policy'])).toContain("default-src 'none'");
    expect(r.headers['cache-control']).toBe('no-store');
    const ok = await env.app.inject({ method: 'GET', url: '/api/v1/health', headers: { origin: 'http://localhost:5173' } });
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('SEC-06 DB 장애 때 /ready 503, 내부 정보(SQL·접속 주소·스택) 비노출', async () => {
    const bad = createDb('postgresql://nobody:wrong@127.0.0.1:1/nodb', 1);
    const app = await buildApp({ config: env.ctx.config, db: bad, mailer: new MemoryMailer(), consent: new MockConsentVerifier('TEST'), now: () => new Date() }, { logger: false });
    const r = await app.inject({ method: 'GET', url: '/api/v1/ready' });
    expect(r.statusCode).toBe(503);
    expect(r.json().error.code).toBe('SERVICE_UNAVAILABLE');
    const l = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { accountType: 'PLAYER', identifier: 'abcd', password: 'x' } });
    expect(l.statusCode).toBe(500);
    expect(l.body).not.toMatch(/postgres|127\.0\.0\.1|nobody|ECONNREFUSED|at \w+ \(|prisma/i);
    expect(l.json()).toEqual({ success: false, error: { code: 'INTERNAL_ERROR', message: '일시적인 오류가 발생했습니다.' }, requestId: expect.stringMatching(/^req_/) });
    expect((await app.inject({ method: 'GET', url: '/api/v1/health' })).statusCode).toBe(200);
    await app.close();
    await bad.$disconnect();
  });
});

describe('서버 안정성', () => {
  it('STAB-01 동시 회원가입: 같은 아이디 20건 → 1건만 생성', async () => {
    const loginId = uid('race');
    const rs = await Promise.all(Array.from({ length: 20 }, () => new Client(env.app).post('/auth/player/register', { loginId, password: PW_PLAYER, learningAge: 7 })));
    expect(rs.filter((r) => r.statusCode === 201)).toHaveLength(1);
    expect(rs.filter((r) => r.statusCode === 409)).toHaveLength(19);
    expect(await env.ctx.db.account.count({ where: { loginId } })).toBe(1);
  });

  it('STAB-02 동시 부모 가입: 같은 이메일 10건 → 계정 1개', async () => {
    const email = `${uid('race')}@example.test`;
    const rs = await Promise.all(Array.from({ length: 10 }, () => new Client(env.app).post('/auth/parent/register', { email, password: PW_PARENT })));
    expect(rs.every((r) => r.statusCode === 202)).toBe(true);
    expect(await env.ctx.db.account.count({ where: { email } })).toBe(1);
    expect(await env.ctx.db.parentProfile.count({ where: { account: { email } } })).toBe(1);
  });

  it('STAB-03 트랜잭션 중간 실패 → 전부 되돌림 (부분 생성 없음)', async () => {
    const loginId = uid('rb');
    await expect(
      env.ctx.db.$transaction(async (tx) => {
        const a = await tx.account.create({ data: { accountType: 'PLAYER', status: 'PENDING_CONSENT', loginId, passwordHash: 'x' } });
        await tx.playerProfile.create({ data: { accountId: a.id, learningAge: 7 } });
        await tx.playerProfile.create({ data: { accountId: a.id, learningAge: 99 } }); // CHECK·PK 위반
      }),
    ).rejects.toThrow();
    expect(await env.ctx.db.account.count({ where: { loginId } })).toBe(0);
    // 보호자 확인 실패(방식 A) 시 자녀 계정이 남지 않음
    const p = await parentLoggedIn(env);
    const kid = uid('kid');
    const r = await p.c.post('/auth/player/register', { loginId: kid, password: PW_PLAYER, learningAge: 7, consent: { ...CONSENT, verification: { method: 'MOCK', token: 'mock-deny' } } });
    expect(r.statusCode).toBe(403);
    expect(await env.ctx.db.account.count({ where: { loginId: kid } })).toBe(0);
  });

  it('STAB-04 DB 제약: 계정 유형별 식별자, 학습 연령 범위, 자녀당 활성 보호자 1명', async () => {
    const db = env.ctx.db;
    await expect(db.account.create({ data: { accountType: 'PARENT', status: 'ACTIVE', loginId: uid('x'), passwordHash: 'x' } })).rejects.toThrow();
    const a = await db.account.create({ data: { accountType: 'PLAYER', status: 'ACTIVE', loginId: uid('x'), passwordHash: 'x' } });
    await expect(db.playerProfile.create({ data: { accountId: a.id, learningAge: 5 } })).rejects.toThrow();
    const p1 = await parentLoggedIn(env);
    const p2 = await parentLoggedIn(env);
    const ch = await childOf(env, p1.c);
    await expect(db.parentChildLink.create({ data: { parentAccountId: p2.accountId, playerAccountId: ch.accountId, status: 'ACTIVE', method: 'LINK_CODE' } })).rejects.toThrow();
  });

  it('STAB-05 참조 데이터(역할·권한·기능·상품)가 공통 계약 코드와 일치', async () => {
    const db = env.ctx.db;
    const perms = await db.permission.findMany();
    expect(perms.map((p) => p.code).sort()).toEqual(Object.keys(PERMISSIONS).sort());
    const rp = await db.rolePermission.findMany();
    for (const [role, ps] of Object.entries(ROLE_PERMISSIONS)) expect(rp.filter((x) => x.roleCode === role).map((x) => x.permissionCode).sort(), role).toEqual([...ps].sort());
    const roles = await db.role.findMany();
    expect(roles.filter((r) => r.isAdmin).map((r) => r.code).sort()).toEqual([...ADMIN_ROLES].sort());
    const feats = await db.feature.findMany();
    expect(feats.map((f) => f.code).sort()).toEqual(Object.keys(FEATURES).sort());
    for (const [plan, fs] of Object.entries(PLAN_FEATURES)) {
      const pf = await db.planFeature.findMany({ where: { plan: { code: plan } } });
      expect(pf.map((x) => x.featureCode).sort(), plan).toEqual([...fs].sort());
    }
    // 최고 관리자에게 모든 권한을 주지 않음
    expect(ROLE_PERMISSIONS.SUPER_ADMIN).not.toContain('admin.billing.manage');
    expect(ROLE_PERMISSIONS.SUPER_ADMIN).not.toContain('admin.game.manage');
  });
});
