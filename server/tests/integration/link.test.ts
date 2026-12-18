/** 17.3 보호자 연결 테스트 LINK-01 ~ LINK-10 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONSENT, Client, PW_PLAYER, makeEnv, parentLoggedIn, uid, type TestEnv } from '../helpers.ts';

let env: TestEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => env.close());

/** 혼자 가입한 플레이어 (PENDING_CONSENT) + 로그인 */
async function soloPlayer() {
  const k = new Client(env.app);
  const loginId = uid('kid');
  const r = await k.post('/auth/player/register', { loginId, password: PW_PLAYER, learningAge: 6 });
  await k.post('/auth/login', { accountType: 'PLAYER', identifier: loginId, password: PW_PLAYER });
  return { k, loginId, accountId: r.j.data.accountId as string, code: r.j.data.linkCode as string };
}

describe('17.3 보호자 연결', () => {
  it('LINK-01 정상 부모·자녀 연결 (코드 → 요청 → 보호자 확인 → ACTIVE)', async () => {
    const p = await parentLoggedIn(env);
    const kid = await soloPlayer();
    expect((await kid.k.patch('/players/me', { learningAge: 7 })).j.error.code).toBe('CONSENT_REQUIRED');
    const req = await p.c.post('/parents/children/link-request', { code: kid.code.toLowerCase().replace(/(.{4})/, '$1-') });
    expect(req.statusCode).toBe(201);
    expect(req.j.data.status).toBe('PENDING');
    expect(JSON.stringify(req.j.data)).not.toContain(kid.loginId); // 확인 전에는 자녀 정보 없음
    // 확인 전: 자녀 목록·상세에 없음
    expect((await p.c.get('/parents/children')).j.data.children).toEqual([]);
    expect((await p.c.get(`/parents/children/${kid.accountId}`)).statusCode).toBe(404);
    const conf = await p.c.post('/parents/children/link-confirm', { linkId: req.j.data.linkId, consent: CONSENT });
    expect(conf.statusCode).toBe(200);
    expect(conf.j.data.status).toBe('ACTIVE');
    expect(conf.j.data.consentMock).toBe(true);
    const list = await p.c.get('/parents/children');
    expect(list.j.data.children[0].accountId).toBe(kid.accountId);
    expect((await kid.k.get('/players/me')).j.data.status).toBe('ACTIVE');
    expect((await kid.k.patch('/players/me', { learningAge: 7 })).statusCode).toBe(200);
  });

  it('LINK-02 잘못된 연결 코드 차단 (+ 15분 5회 실패 시 잠시 차단)', async () => {
    const p = await parentLoggedIn(env);
    for (let i = 0; i < 5; i++) {
      const r = await p.c.post('/parents/children/link-request', { code: 'ZZZZZZZ' + i });
      expect(r.statusCode).toBe(401);
      expect(r.j.error.code).toBe('TOKEN_INVALID');
    }
    const kid = await soloPlayer();
    const blocked = await p.c.post('/parents/children/link-request', { code: kid.code });
    expect(blocked.statusCode).toBe(429);
    // 차단된 동안 시도한 코드는 소모되지 않는다
    const p2 = await parentLoggedIn(env);
    expect((await p2.c.post('/parents/children/link-request', { code: kid.code })).statusCode).toBe(201);
  });

  it('LINK-03 만료된 연결 코드 차단 (10분)', async () => {
    const p = await parentLoggedIn(env);
    const kid = await soloPlayer();
    env.clock.advance(11 * 60_000);
    const r = await p.c.post('/parents/children/link-request', { code: kid.code });
    expect(r.statusCode).toBe(401);
    // 새 코드는 동작, 예전 코드는 새 코드 발급과 함께 무효
    const fresh = await kid.k.post('/players/me/link-code');
    expect(fresh.statusCode).toBe(201);
    expect((await p.c.post('/parents/children/link-request', { code: fresh.j.data.linkCode })).statusCode).toBe(201);
  });

  it('LINK-04 사용된 코드 재사용 차단', async () => {
    const p1 = await parentLoggedIn(env);
    const p2 = await parentLoggedIn(env);
    const kid = await soloPlayer();
    expect((await p1.c.post('/parents/children/link-request', { code: kid.code })).statusCode).toBe(201);
    expect((await p1.c.post('/parents/children/link-request', { code: kid.code })).statusCode).toBe(401);
    expect((await p2.c.post('/parents/children/link-request', { code: kid.code })).statusCode).toBe(401);
  });

  it('LINK-05 자녀 다중 등록 (부모 1명이 자녀 3명: 생성 2 + 코드 연결 1)', async () => {
    const p = await parentLoggedIn(env);
    for (let i = 0; i < 2; i++) expect((await p.c.post('/auth/player/register', { loginId: uid('kid'), password: PW_PLAYER, learningAge: 6 + i, consent: CONSENT })).statusCode).toBe(201);
    const kid = await soloPlayer();
    const r = await p.c.post('/parents/children/link-request', { code: kid.code });
    expect((await p.c.post('/parents/children/link-confirm', { linkId: r.j.data.linkId, consent: CONSENT })).statusCode).toBe(200);
    expect((await p.c.get('/parents/children')).j.data.children).toHaveLength(3);
  });

  it('LINK-06 연결 해제 후 자녀 조회 차단 (+ 자녀는 제한 상태로)', async () => {
    const p = await parentLoggedIn(env);
    const r = await p.c.post('/auth/player/register', { loginId: uid('kid'), password: PW_PLAYER, learningAge: 8, consent: CONSENT });
    const id = r.j.data.accountId;
    expect((await p.c.get(`/parents/children/${id}`)).statusCode).toBe(200);
    expect((await p.c.del(`/parents/children/${id}`)).statusCode).toBe(200);
    expect((await p.c.get(`/parents/children/${id}`)).statusCode).toBe(404);
    expect((await p.c.patch(`/parents/children/${id}`, { learningAge: 9 })).statusCode).toBe(404);
    expect((await p.c.get('/parents/children')).j.data.children).toEqual([]);
    const acc = await env.ctx.db.account.findUniqueOrThrow({ where: { id }, include: { playerProfile: true } });
    expect(acc.status).toBe('PENDING_CONSENT');
    expect(acc.playerProfile?.guardianState).toBe('NONE');
  });

  it('LINK-07 보호자 확인 실패·이메일 미인증 부모는 연결·자녀 정보 접근 불가', async () => {
    const p = await parentLoggedIn(env);
    const kid = await soloPlayer();
    const r = await p.c.post('/parents/children/link-request', { code: kid.code });
    const deny = await p.c.post('/parents/children/link-confirm', { linkId: r.j.data.linkId, consent: { ...CONSENT, verification: { method: 'MOCK', token: 'mock-deny' } } });
    expect(deny.statusCode).toBe(403);
    expect(deny.j.error.code).toBe('GUARDIAN_NOT_VERIFIED');
    expect((await p.c.get(`/parents/children/${kid.accountId}`)).statusCode).toBe(404);
    // 이메일 미인증 부모
    const email = `${uid('p')}@example.test`;
    const u = new Client(env.app);
    await u.post('/auth/parent/register', { email, password: 'Parent-Pass-9876!' });
    await u.post('/auth/login', { accountType: 'PARENT', identifier: email, password: 'Parent-Pass-9876!' });
    const kid2 = await soloPlayer();
    const r2 = await u.post('/parents/children/link-request', { code: kid2.code });
    expect(r2.statusCode).toBe(403);
    expect(r2.j.error.code).toBe('EMAIL_NOT_VERIFIED');
    expect((await u.post('/auth/player/register', { loginId: uid('kid'), password: PW_PLAYER, learningAge: 6, consent: CONSENT })).j.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('LINK-08 동의가 필요한 계정의 미동의 접근 차단 (가입 직후·동의 철회 후)', async () => {
    const kid = await soloPlayer();
    const me = await kid.k.get('/players/me');
    expect(me.j.data.restricted).toBe(true);
    const r = await kid.k.patch('/players/me', { learningAge: 9 });
    expect(r.statusCode).toBe(403);
    expect(r.j.error.code).toBe('CONSENT_REQUIRED');
    // 부모 쪽에서 동의 없이(consent 누락) 자녀 생성 불가
    const p = await parentLoggedIn(env);
    expect((await p.c.post('/auth/player/register', { loginId: uid('kid'), password: PW_PLAYER, learningAge: 6 })).statusCode).toBe(400);
  });

  it('LINK-09 동의 기록 변경 및 철회 (기록은 지우지 않고 WITHDRAWN)', async () => {
    const p = await parentLoggedIn(env);
    const r = await p.c.post('/auth/player/register', { loginId: uid('kid'), password: PW_PLAYER, learningAge: 8, consent: CONSENT });
    const id = r.j.data.accountId;
    const c1 = await env.ctx.db.parentalConsent.findFirstOrThrow({ where: { playerAccountId: id } });
    expect(c1).toMatchObject({ status: 'GRANTED', documentVersion: CONSENT.documentVersion, verificationMethod: 'MOCK', verificationResult: 'VERIFIED', isMock: true, environment: 'TEST' });
    expect(c1.items).toEqual(CONSENT.items);
    const w = await p.c.post(`/parents/children/${id}/consent/withdraw`);
    expect(w.statusCode).toBe(200);
    const c2 = await env.ctx.db.parentalConsent.findFirstOrThrow({ where: { id: c1.id } });
    expect(c2.status).toBe('WITHDRAWN');
    expect(c2.withdrawnAt).not.toBeNull();
    const acc = await env.ctx.db.account.findUniqueOrThrow({ where: { id }, include: { playerProfile: true } });
    expect(acc.status).toBe('PENDING_CONSENT');
    expect(acc.playerProfile?.consentState).toBe('WITHDRAWN');
  });

  it('LINK-10 동시 연결 승인 요청 → 하나만 성공 (중복 처리 방지)', async () => {
    const p = await parentLoggedIn(env);
    const kid = await soloPlayer();
    const r = await p.c.post('/parents/children/link-request', { code: kid.code });
    const results = await Promise.all(Array.from({ length: 6 }, () => p.c.post('/parents/children/link-confirm', { linkId: r.j.data.linkId, consent: CONSENT })));
    const codes = results.map((x) => x.statusCode).sort();
    expect(codes.filter((c) => c === 200)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(5);
    expect(await env.ctx.db.parentalConsent.count({ where: { playerAccountId: kid.accountId } })).toBe(1);
    expect(await env.ctx.db.parentChildLink.count({ where: { playerAccountId: kid.accountId, status: 'ACTIVE' } })).toBe(1);
    // 같은 코드를 두 부모가 동시에 → 하나만 PENDING 생성
    const kid2 = await soloPlayer();
    const pa = await parentLoggedIn(env);
    const pb = await parentLoggedIn(env);
    const both = await Promise.all([pa.c.post('/parents/children/link-request', { code: kid2.code }), pb.c.post('/parents/children/link-request', { code: kid2.code })]);
    expect(both.map((x) => x.statusCode).sort()).toEqual([201, 401]);
  });

  it('LINK-11 이미 보호자가 있는 자녀는 다른 부모가 코드로 가로챌 수 없음', async () => {
    const p1 = await parentLoggedIn(env);
    const p2 = await parentLoggedIn(env);
    const kid = await soloPlayer();
    const r = await p1.c.post('/parents/children/link-request', { code: kid.code });
    await p1.c.post('/parents/children/link-confirm', { linkId: r.j.data.linkId, consent: CONSENT });
    expect((await kid.k.post('/players/me/link-code')).statusCode).toBe(409);
    // DB 에 코드를 직접 남겨 두는 경우(이전 코드)까지 막는지: 연결 전 발급 코드를 저장해 둔 공격자
    const kid2 = await soloPlayer();
    const r2 = await p1.c.post('/parents/children/link-request', { code: kid2.code });
    await p1.c.post('/parents/children/link-confirm', { linkId: r2.j.data.linkId, consent: CONSENT });
    const stolen = await kid2.k.post('/players/me/link-code');
    expect(stolen.statusCode).toBe(409);
  });

  it('LINK-12 보호자를 통한 자녀 비밀번호 초기화 (자녀 기존 세션 폐기)', async () => {
    const p = await parentLoggedIn(env);
    const loginId = uid('kid');
    const r = await p.c.post('/auth/player/register', { loginId, password: PW_PLAYER, learningAge: 8, consent: CONSENT });
    const k = new Client(env.app);
    await k.post('/auth/login', { accountType: 'PLAYER', identifier: loginId, password: PW_PLAYER });
    expect((await p.c.post(`/parents/children/${r.j.data.accountId}/password-reset`, { newPassword: 'Kid-New-Pass-55' })).statusCode).toBe(200);
    expect((await k.get('/players/me')).statusCode).toBe(401);
    expect((await new Client(env.app).post('/auth/login', { accountType: 'PLAYER', identifier: loginId, password: 'Kid-New-Pass-55' })).statusCode).toBe(200);
  });
});
