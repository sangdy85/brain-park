/** 17.1 회원 인증 테스트 AUTH-01 ~ AUTH-14 (실제 PostgreSQL 테스트 DB) */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, CONSENT, PW_PARENT, PW_PLAYER, adminLoggedIn, makeEnv, parentLoggedIn, uid, type TestEnv } from '../helpers.ts';
import { createAdminAccount } from '../../src/modules/admin/service.ts';
import { totp } from '../../src/security/totp.ts';

let env: TestEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => env.close());

describe('17.1 회원 인증', () => {
  it('AUTH-01 플레이어 정상 등록 (보호자 동의 전 PENDING_CONSENT + 연결 코드)', async () => {
    const c = new Client(env.app);
    const loginId = uid('kid');
    const r = await c.post('/auth/player/register', { loginId, password: PW_PLAYER, learningAge: 7 });
    expect(r.statusCode).toBe(201);
    expect(r.j.data.status).toBe('PENDING_CONSENT');
    expect(r.j.data.linkCode).toMatch(/^[A-Z0-9]{8}$/);
    const acc = await env.ctx.db.account.findUnique({ where: { loginId }, include: { playerProfile: true, roles: true } });
    expect(acc?.accountType).toBe('PLAYER');
    expect(acc?.email).toBeNull();
    expect(acc?.playerProfile?.learningAge).toBe(7);
    expect(acc?.playerProfile?.consentState).toBe('REQUIRED');
    expect(acc?.roles.map((x) => x.roleCode)).toEqual(['PLAYER']);
  });

  it('AUTH-01b 부모가 자녀 계정 생성 (방식 A: 보호자 확인 후 즉시 ACTIVE)', async () => {
    const p = await parentLoggedIn(env);
    const r = await p.c.post('/auth/player/register', { loginId: uid('kid'), password: PW_PLAYER, learningAge: 9, consent: CONSENT });
    expect(r.statusCode).toBe(201);
    expect(r.j.data.status).toBe('ACTIVE');
    const link = await env.ctx.db.parentChildLink.findUnique({ where: { id: r.j.data.linkId } });
    expect(link?.status).toBe('ACTIVE');
  });

  it('AUTH-02 부모 정상 회원가입 → 이메일 인증 → 로그인', async () => {
    const p = await parentLoggedIn(env);
    const me = await p.c.get('/parents/me');
    expect(me.statusCode).toBe(200);
    expect(me.j.data.emailVerified).toBe(true);
    expect(me.j.data.status).toBe('ACTIVE');
    expect(me.j.data.guardianVerification).toBe('UNVERIFIED'); // 이메일 인증 ≠ 보호자 확인
  });

  it('AUTH-03 중복 로그인 ID 등록 차단 (대소문자 무시)', async () => {
    const c = new Client(env.app);
    const id = uid('dup');
    expect((await c.post('/auth/player/register', { loginId: id, password: PW_PLAYER, learningAge: 6 })).statusCode).toBe(201);
    const r = await c.post('/auth/player/register', { loginId: id.toUpperCase(), password: PW_PLAYER, learningAge: 6 });
    expect(r.statusCode).toBe(409);
    expect(r.j.error.code).toBe('CONFLICT');
    expect(await env.ctx.db.account.count({ where: { loginId: id } })).toBe(1);
  });

  it('AUTH-04 중복 이메일 등록 차단 (계정 1개만, 응답은 같아 가입 여부 비노출)', async () => {
    const email = `${uid('dup')}@example.test`;
    const c = new Client(env.app);
    const a = await c.post('/auth/parent/register', { email, password: PW_PARENT });
    const b = await c.post('/auth/parent/register', { email: email.toUpperCase(), password: 'Another-Pass-777' });
    expect(a.statusCode).toBe(202);
    expect(b.statusCode).toBe(202);
    expect(b.j.data).toEqual(a.j.data);
    expect(await env.ctx.db.account.count({ where: { email } })).toBe(1);
    expect(env.mail.lastTo(email)?.template).toBe('EMAIL_ALREADY_REGISTERED');
  });

  it('AUTH-05 잘못된 비밀번호 → 로그인 실패 (계정 없음과 같은 응답)', async () => {
    const p = await parentLoggedIn(env);
    const c = new Client(env.app);
    const bad = await c.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: 'wrong-password-1' });
    const none = await c.post('/auth/login', { accountType: 'PARENT', identifier: `${uid('none')}@example.test`, password: 'wrong-password-1' });
    expect(bad.statusCode).toBe(401);
    expect(none.statusCode).toBe(401);
    expect(bad.j.error).toEqual(none.j.error);
    expect(c.cookies.size).toBe(0);
  });

  it('AUTH-06 정상 로그인 (웹: HttpOnly·SameSite=Strict 쿠키 + CSRF 토큰 / 모바일: Access·Refresh)', async () => {
    const p = await parentLoggedIn(env);
    const c = new Client(env.app);
    const r = await c.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: PW_PARENT });
    expect(r.statusCode).toBe(200);
    const sc = String(r.headers['set-cookie']);
    expect(sc).toMatch(/bp_sid=/);
    expect(sc).toMatch(/HttpOnly/i);
    expect(sc).toMatch(/SameSite=Strict/i);
    expect(r.j.data.csrfToken).toBeTruthy();
    expect(r.j.data.accessToken).toBeUndefined();
    const m = new Client(env.app);
    const mr = await m.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: PW_PARENT, client: 'mobile' });
    expect(mr.statusCode).toBe(200);
    expect(mr.headers['set-cookie']).toBeUndefined();
    expect(mr.j.data.accessToken).toBeTruthy();
    expect(mr.j.data.refreshToken).toBeTruthy();
    m.bearer = mr.j.data.accessToken;
    expect((await m.get('/auth/me')).statusCode).toBe(200);
  });

  it('AUTH-07 로그아웃 후 세션 재사용 차단 (쿠키·Bearer 모두)', async () => {
    const p = await parentLoggedIn(env);
    const saved = new Map(p.c.cookies);
    expect((await p.c.post('/auth/logout')).statusCode).toBe(200);
    p.c.cookies = saved; // 예전 쿠키를 그대로 다시 보냄
    expect((await p.c.get('/auth/me')).statusCode).toBe(401);
    const m = new Client(env.app);
    const mr = await m.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: PW_PARENT, client: 'mobile' });
    m.bearer = mr.j.data.accessToken;
    expect((await m.post('/auth/logout')).statusCode).toBe(200);
    expect((await m.get('/auth/me')).statusCode).toBe(401);
    expect((await m.post('/auth/refresh', { refreshToken: mr.j.data.refreshToken })).statusCode).toBe(401);
  });

  it('AUTH-08 만료된 인증 정보 차단 (Access 15분, 웹 유휴 8시간)', async () => {
    const p = await parentLoggedIn(env);
    const m = new Client(env.app);
    const mr = await m.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: PW_PARENT, client: 'mobile' });
    m.bearer = mr.j.data.accessToken;
    env.clock.advance(16 * 60_000);
    expect((await m.get('/auth/me')).statusCode).toBe(401);
    // Refresh 로 새 Access 발급 → 다시 사용 가능, 예전 Refresh 재사용은 탈취로 보고 세션 폐기
    const rr = await m.post('/auth/refresh', { refreshToken: mr.j.data.refreshToken });
    expect(rr.statusCode).toBe(200);
    m.bearer = rr.j.data.accessToken;
    expect((await m.get('/auth/me')).statusCode).toBe(200);
    const reuse = await m.post('/auth/refresh', { refreshToken: mr.j.data.refreshToken });
    expect(reuse.statusCode).toBe(401);
    expect((await m.get('/auth/me')).statusCode).toBe(401); // 세션 전체 폐기됨
    expect(await env.ctx.db.accountSecurityEvent.count({ where: { accountId: p.accountId, type: 'REFRESH_REUSE' } })).toBe(1);
    // 웹 유휴 만료
    env.clock.advance(9 * 60 * 60_000);
    expect((await p.c.get('/auth/me')).statusCode).toBe(401);
  });

  it('AUTH-09 비밀번호 초기화 정상 처리 + 기존 세션 무효화', async () => {
    const p = await parentLoggedIn(env);
    const c = new Client(env.app);
    const f = await c.post('/auth/password/forgot', { email: p.email });
    expect(f.statusCode).toBe(202);
    const none = await c.post('/auth/password/forgot', { email: `${uid('none')}@example.test` });
    expect(none.j.data).toEqual(f.j.data); // 가입 여부 비노출
    const token = env.mail.lastTo(p.email, 'PASSWORD_RESET')!.vars.token;
    const r = await c.post('/auth/password/reset', { token, newPassword: 'Brand-New-Pass-42' });
    expect(r.statusCode).toBe(200);
    expect((await p.c.get('/auth/me')).statusCode).toBe(401); // 기존 세션 폐기
    expect((await c.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: PW_PARENT })).statusCode).toBe(401);
    expect((await c.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: 'Brand-New-Pass-42' })).statusCode).toBe(200);
  });

  it('AUTH-10 초기화 토큰 재사용·만료 차단', async () => {
    const p = await parentLoggedIn(env);
    const c = new Client(env.app);
    await c.post('/auth/password/forgot', { email: p.email });
    const token = env.mail.lastTo(p.email, 'PASSWORD_RESET')!.vars.token;
    expect((await c.post('/auth/password/reset', { token, newPassword: 'First-New-Pass-11' })).statusCode).toBe(200);
    const again = await c.post('/auth/password/reset', { token, newPassword: 'Second-New-Pass-22' });
    expect(again.statusCode).toBe(401);
    expect(again.j.error.code).toBe('TOKEN_INVALID');
    await c.post('/auth/password/forgot', { email: p.email });
    const t2 = env.mail.lastTo(p.email, 'PASSWORD_RESET')!.vars.token;
    env.clock.advance(31 * 60_000);
    expect((await c.post('/auth/password/reset', { token: t2, newPassword: 'Third-New-Pass-33' })).statusCode).toBe(401);
  });

  it('AUTH-11 반복 로그인 공격 제한 (계정 잠금 5회 + IP 요청 제한)', async () => {
    const p = await parentLoggedIn(env);
    const c = new Client(env.app);
    for (let i = 0; i < 5; i++) await c.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: 'bad-guess-' + i });
    const acc = await env.ctx.db.account.findUniqueOrThrow({ where: { id: p.accountId } });
    expect(acc.lockedUntil && acc.lockedUntil > new Date(env.clock.t)).toBe(true);
    // 잠긴 동안은 올바른 비밀번호도 실패 (응답은 같은 INVALID_CREDENTIALS: 잠금 여부 비노출)
    const locked = await c.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: PW_PARENT });
    expect(locked.statusCode).toBe(401);
    expect(locked.j.error.code).toBe('INVALID_CREDENTIALS');
    env.clock.advance(16 * 60_000);
    expect((await c.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: PW_PARENT })).statusCode).toBe(200);
    // IP 기준 요청 제한 (분당 10회 설정)
    const limited = await makeEnv({ RATE_LIMIT_AUTH_PER_MIN: '10' });
    const lc = new Client(limited.app);
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push((await lc.post('/auth/login', { accountType: 'PLAYER', identifier: 'nobody' + i, password: 'x' })).statusCode);
    await limited.close();
    expect(codes.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(codes.slice(10)).toEqual([429, 429]);
  });

  it('AUTH-12 관리자 공개 회원가입 차단', async () => {
    const c = new Client(env.app);
    const r1 = await c.post('/auth/player/register', { loginId: uid('adm'), password: PW_PLAYER, learningAge: 8, accountType: 'ADMIN' });
    const r2 = await c.post('/auth/parent/register', { email: `${uid('a')}@example.test`, password: PW_PARENT, role: 'SUPER_ADMIN' });
    const r3 = await c.post('/admin/register', { loginId: uid('adm'), password: 'x' });
    const r4 = await c.post('/admin/admins', { loginId: uid('adm'), roles: ['SUPER_ADMIN'], reason: 'self signup' });
    expect(r1.statusCode).toBe(400);
    expect(r2.statusCode).toBe(400);
    expect(r3.statusCode).toBe(404);
    expect(r4.statusCode).toBe(401);
    // 일반 로그인 경로로 관리자 로그인 불가 (accountType ADMIN 은 스키마에서 거부)
    expect((await c.post('/auth/login', { accountType: 'ADMIN', identifier: 'x', password: 'y' })).statusCode).toBe(400);
  });

  it('AUTH-13 비밀번호 평문 저장 0건 (모든 계정이 Argon2id 해시)', async () => {
    const rows = await env.ctx.db.account.findMany({ select: { passwordHash: true } });
    expect(rows.length).toBeGreaterThan(5);
    const bad = rows.filter((r) => !/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/.test(r.passwordHash));
    expect(bad).toEqual([]);
    for (const pw of [PW_PLAYER, PW_PARENT]) expect(rows.some((r) => r.passwordHash.includes(pw))).toBe(false);
  });

  it('AUTH-14 관리자 MFA: 비밀번호만으로는 관리 API 불가, 틀린·재사용 코드 거부, 맞는 코드면 통과', async () => {
    const loginId = uid('adm');
    const n = await env.ctx.db.$transaction((tx) => createAdminAccount(env.ctx, tx, { loginId, roles: ['SUPER_ADMIN'], isTestAccount: true, createdBy: null }));
    const c = new Client(env.app);
    const l = await c.post('/admin/auth/login', { loginId, password: n.initialPassword });
    expect(l.statusCode).toBe(200);
    expect(l.j.data.mfaRequired).toBe(true);
    expect((await c.get('/admin/me')).j.error.code).toBe('MFA_REQUIRED');
    expect((await c.post('/admin/auth/mfa/verify', { code: '000000' === totp(n.totpSecret, env.clock.t) ? '111111' : '000000' })).statusCode).toBe(401);
    const code = totp(n.totpSecret, env.clock.t);
    const v = await c.post('/admin/auth/mfa/verify', { code });
    expect(v.statusCode).toBe(200);
    const me = await c.get('/admin/me');
    expect(me.statusCode).toBe(200);
    expect(me.j.data.roles).toEqual(['SUPER_ADMIN']);
    // 같은 코드로 두 번째 로그인 → 재사용 거부
    const c2 = new Client(env.app);
    await c2.post('/admin/auth/login', { loginId, password: n.initialPassword });
    expect((await c2.post('/admin/auth/mfa/verify', { code })).statusCode).toBe(401);
    // MFA 미설정 관리자는 로그인 불가
    await env.ctx.db.adminProfile.update({ where: { accountId: n.accountId }, data: { mfaEnabledAt: null } });
    const c3 = new Client(env.app);
    const l3 = await c3.post('/admin/auth/login', { loginId, password: n.initialPassword });
    expect(l3.statusCode).toBe(401);
    expect(l3.j.error.code).toBe('MFA_REQUIRED');
    expect(c3.cookies.size).toBe(0);
  });

  it('AUTH-15 비밀번호 정책 (짧음·흔함·아이디 포함 거부)', async () => {
    const c = new Client(env.app);
    const id = uid('kid');
    for (const pw of ['short1', 'password123', 'qwerty123', `${id}-x1`, 'aaaaaaaaaa', '12345678']) {
      const r = await c.post('/auth/player/register', { loginId: id, password: pw, learningAge: 6 });
      expect(r.statusCode, pw).toBe(400);
      expect(r.j.error.code).toBe('PASSWORD_POLICY');
    }
  });

  it('AUTH-16 쿠키 세션의 상태 변경 요청은 CSRF 토큰 필요', async () => {
    const p = await parentLoggedIn(env);
    const r = await p.c.req('POST', '/auth/logout', {}, { 'x-csrf-token': 'forged' });
    expect(r.statusCode).toBe(403);
    expect(r.j.error.code).toBe('CSRF_FAILED');
    expect((await p.c.get('/auth/me')).statusCode).toBe(200);
  });

  it('AUTH-17 비밀번호 변경 후 모든 세션 무효화', async () => {
    const p = await parentLoggedIn(env);
    const other = new Client(env.app);
    await other.post('/auth/login', { accountType: 'PARENT', identifier: p.email, password: PW_PARENT });
    const r = await p.c.post('/auth/password/change', { currentPassword: PW_PARENT, newPassword: 'Changed-Pass-555' });
    expect(r.statusCode).toBe(200);
    expect((await other.get('/auth/me')).statusCode).toBe(401);
    expect((await p.c.get('/auth/me')).statusCode).toBe(401);
  });

  it('AUTH-18 관리자 세션 토큰은 일반 사용자 경로 쿠키로 쓰이지 않고, 일반 세션은 관리자 경로 불가', async () => {
    const adm = await adminLoggedIn(env, ['SUPER_ADMIN']);
    expect((await adm.c.get('/auth/me')).statusCode).toBe(401);
    const p = await parentLoggedIn(env);
    const r = await p.c.get('/admin/me');
    expect(r.statusCode).toBe(401);
  });
});
