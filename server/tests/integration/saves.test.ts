/** 게임 저장 API (계정별 클라우드 저장) + 보호자 동의 보류 모드 + 게임 화면 파일 제공 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, PW_PLAYER, childOf, makeEnv, parentLoggedIn, uid, type TestEnv } from '../helpers.ts';

const SAVE = (n: number) => ({
  format: 'bp3-v1',
  ls: { 'brainpark-rpg2-v1': JSON.stringify({ lv: n, gold: n * 10 }), 'brainpark-rpg2-backup-v1': JSON.stringify({ lv: n }) },
  idb: { meta: [['meta', { k: 'meta', v: 1, seq: n }]], rec: [[`sell:${n}`, { id: `sell:${n}`, seq: n, st: 'done' }]] },
});
type Bundle = ReturnType<typeof SAVE> | Record<string, unknown>;

async function soloPlayer(env: TestEnv, loginId = uid('kid')) {
  const c = new Client(env.app);
  const r = await c.post('/auth/player/register', { loginId, password: PW_PLAYER, learningAge: 7 });
  if (r.statusCode !== 201) throw new Error('register ' + r.body);
  const l = await c.post('/auth/login', { accountType: 'PLAYER', identifier: loginId, password: PW_PLAYER });
  if (l.statusCode !== 200) throw new Error('login ' + l.body);
  return { c, loginId, reg: r.j.data };
}
const login = async (env: TestEnv, loginId: string) => {
  const c = new Client(env.app);
  await c.post('/auth/login', { accountType: 'PLAYER', identifier: loginId, password: PW_PLAYER });
  return c;
};
const put = (c: Client, base: number, save: Bundle, clientId = 'device-aaaa') => c.put('/players/me/save', { baseRevision: base, clientId, save });
const lsOnly = (ls: Record<string, string>) => ({ format: 'bp3-v1', ls, idb: {} });

describe('보호자 동의 보류 모드 (deferred, 개발·시험)', () => {
  let env: TestEnv;
  beforeAll(async () => (env = await makeEnv({ GUARDIAN_CONSENT_MODE: 'deferred', SAVE_HISTORY_KEEP: '3', SAVE_MAX_BYTES: '20000' })));
  afterAll(() => env.close());

  it('SAVE-01 스스로 가입한 플레이어가 바로 ACTIVE → 저장 없음(0) → 첫 저장 → 다시 받기', async () => {
    const { c, reg } = await soloPlayer(env);
    expect(reg.status).toBe('ACTIVE');
    const me = await c.get('/players/me');
    expect(me.j.data).toMatchObject({ status: 'ACTIVE', consentState: 'REQUIRED', restricted: false, guardianMode: 'deferred' });
    const g0 = await c.get('/players/me/save');
    expect(g0.j.data).toMatchObject({ revision: 0, save: null });
    const p1 = await put(c, 0, SAVE(1));
    expect(p1.statusCode).toBe(200);
    expect(p1.j.data.revision).toBe(1);
    const g1 = await c.get('/players/me/save');
    expect(g1.j.data.revision).toBe(1);
    expect(g1.j.data.save).toEqual(SAVE(1));
  });

  it('SAVE-02 다른 기기에서 이어하기 + 충돌: 옛 번호로 올리면 409 와 현재 번호, 현재 번호로 다시 올리면 성공', async () => {
    const { c: a, loginId } = await soloPlayer(env);
    expect((await put(a, 0, SAVE(1), 'device-A111')).j.data.revision).toBe(1);
    const b = await login(env, loginId);
    const gb = await b.get('/players/me/save');
    expect(gb.j.data.save).toEqual(SAVE(1)); // 새 기기에서 그대로 이어짐
    expect((await put(a, 1, SAVE(2), 'device-A111')).j.data.revision).toBe(2);
    const stale = await put(b, 1, SAVE(9), 'device-B222');
    expect(stale.statusCode).toBe(409);
    expect(stale.j.error.code).toBe('SAVE_CONFLICT');
    expect(stale.j.error.details.revision).toBe(2);
    expect((await b.get('/players/me/save')).j.data.save).toEqual(SAVE(2)); // 덮어쓰지 않았음
    const forced = await put(b, 2, SAVE(9), 'device-B222');
    expect(forced.j.data.revision).toBe(3);
  });

  it('SAVE-03 같은 번호로 동시에 10번 올리면 하나만 성공 (첫 저장·이후 저장 모두)', async () => {
    const { c } = await soloPlayer(env);
    const first = await Promise.all(Array.from({ length: 10 }, (_, i) => put(c, 0, SAVE(i), 'device-' + i + 'xxxxxx')));
    expect(first.filter((r) => r.statusCode === 200)).toHaveLength(1);
    expect(first.filter((r) => r.statusCode === 409)).toHaveLength(9);
    const next = await Promise.all(Array.from({ length: 10 }, (_, i) => put(c, 1, SAVE(i), 'device-' + i + 'xxxxxx')));
    expect(next.filter((r) => r.statusCode === 200)).toHaveLength(1);
    expect((await c.get('/players/me/save')).j.data.revision).toBe(2);
  });

  it('SAVE-04 입력 검사: 형식·키 이름·정산 저장소 이름·빈 저장·크기·개수 한도', async () => {
    const { c } = await soloPlayer(env);
    expect((await put(c, 0, { ...SAVE(1), format: 'other' })).statusCode).toBe(400);
    expect((await put(c, 0, lsOnly({ '../x': 'x' }))).statusCode).toBe(400);
    expect((await put(c, 0, lsOnly({ 'bad key': 'x' }))).statusCode).toBe(400);
    expect((await put(c, 0, { format: 'bp3-v1', ls: { a: 'x' }, idb: { other: [] } })).statusCode).toBe(400);
    expect((await put(c, 0, { format: 'bp3-v1', ls: { a: 1 }, idb: {} })).statusCode).toBe(400);
    expect((await put(c, 0, lsOnly({}))).statusCode).toBe(400); // 빈 저장
    const many = Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`k${i}`, 'x']));
    expect((await put(c, 0, lsOnly(many))).statusCode).toBe(400);
    const big = await put(c, 0, lsOnly({ 'brainpark-rpg2-v1': 'x'.repeat(20001) }));
    expect(big.statusCode).toBe(413);
    expect(big.j.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect((await c.put('/players/me/save', { baseRevision: 0, clientId: 'device-aaaa', save: SAVE(1), accountId: 'x' })).statusCode).toBe(400);
    expect((await c.get('/players/me/save')).j.data.revision).toBe(0);
  });

  it('SAVE-05 본인 저장만: 다른 플레이어는 내 저장을 볼 수 없고, 부모·관리자 계정은 이 API 를 쓸 수 없음', async () => {
    const a = await soloPlayer(env);
    await put(a.c, 0, SAVE(5));
    const b = await soloPlayer(env);
    expect((await b.c.get('/players/me/save')).j.data.revision).toBe(0);
    const p = await parentLoggedIn(env);
    expect((await p.c.get('/players/me/save')).statusCode).toBe(403);
    expect((await p.c.put('/players/me/save', { baseRevision: 0, clientId: 'device-aaaa', save: SAVE(1) })).statusCode).toBe(403);
    expect((await new Client(env.app).get('/players/me/save')).statusCode).toBe(401);
  });

  it('SAVE-06 쿠키 로그인의 저장 올리기는 CSRF 토큰 필요', async () => {
    const { c } = await soloPlayer(env);
    const r = await c.req('PUT', '/players/me/save', { baseRevision: 0, clientId: 'device-aaaa', save: SAVE(1) }, { 'x-csrf-token': 'wrong' });
    expect(r.statusCode).toBe(403);
    expect(r.j.error.code).toBe('CSRF_FAILED');
  });

  it('SAVE-07 이전 저장 보관(최근 3개)과 되돌리기', async () => {
    const { c } = await soloPlayer(env);
    for (let i = 0; i < 5; i++) expect((await put(c, i, SAVE(i + 1))).j.data.revision).toBe(i + 1);
    const list = await c.get('/players/me/save/revisions');
    expect(list.j.data.revisions.map((r: { revision: number }) => r.revision)).toEqual([5, 4, 3]);
    expect((await c.post('/players/me/save/restore', { revision: 1, baseRevision: 5 })).statusCode).toBe(404); // 정리됨
    expect((await c.post('/players/me/save/restore', { revision: 3, baseRevision: 4 })).statusCode).toBe(409); // 옛 번호
    const r = await c.post('/players/me/save/restore', { revision: 3, baseRevision: 5 });
    expect(r.j.data).toMatchObject({ revision: 6, restoredFrom: 3 });
    expect((await c.get('/players/me/save')).j.data.save).toEqual(SAVE(3));
  });

  it('SAVE-08 보호자가 동의를 철회한 자녀는 보류 모드에서도 저장 차단', async () => {
    const p = await parentLoggedIn(env);
    const k = await childOf(env, p.c);
    expect((await put(k.k, 0, SAVE(1))).statusCode).toBe(200);
    expect((await p.c.post(`/parents/children/${k.accountId}/consent/withdraw`)).statusCode).toBe(200);
    const k2 = await login(env, k.loginId);
    const r = await k2.get('/players/me/save');
    expect(r.statusCode).toBe(403);
    expect(r.j.error.code).toBe('CONSENT_REQUIRED');
  });

  it('SAVE-09 저장 내용은 서버 로그에 남지 않음', async () => {
    const { c } = await soloPlayer(env);
    const marker = 'SECRET-SAVE-MARKER-' + uid();
    await put(c, 0, lsOnly({ 'brainpark-rpg2-v1': marker }));
    expect(env.logs.join('\n')).not.toContain(marker);
  });
});

describe('보호자 동의 필수 모드 (required, 기본·운영)', () => {
  let env: TestEnv;
  beforeAll(async () => (env = await makeEnv({ GUARDIAN_CONSENT_MODE: 'required' })));
  afterAll(() => env.close());

  it('SAVE-10 스스로 가입한 플레이어는 보호자 동의 전 저장 불가, 부모가 만든(동의 완료) 자녀는 가능', async () => {
    const { c, reg } = await soloPlayer(env);
    expect(reg.status).toBe('PENDING_CONSENT');
    expect((await c.get('/players/me/save')).j.error.code).toBe('CONSENT_REQUIRED');
    expect((await put(c, 0, SAVE(1))).j.error.code).toBe('CONSENT_REQUIRED');
    const p = await parentLoggedIn(env);
    const k = await childOf(env, p.c);
    expect((await put(k.k, 0, SAVE(1))).statusCode).toBe(200);
  });
});

describe('게임 화면 파일 제공 (GAME_STATIC_DIR = v3 게임 폴더)', () => {
  let env: TestEnv;
  const FIX = 'tests/fixtures/v3-game';
  beforeAll(async () => (env = await makeEnv({ GAME_STATIC_DIR: FIX, GUARDIAN_CONSENT_MODE: 'deferred' })));
  afterAll(() => env.close());
  const get = (url: string) => env.app.inject({ method: 'GET', url });

  it('WEB-01 첫 화면(proto/index.html)에 온라인 스크립트를 게임 스크립트보다 먼저 끼워 보냄, 게임 폴더 파일은 그대로', async () => {
    const root = await get('/');
    expect(root.statusCode).toBe(302);
    expect(root.headers.location).toBe('/proto/index.html');
    const home = await get('/proto/index.html');
    expect(home.statusCode).toBe(200);
    expect(home.headers['content-type']).toContain('text/html');
    const b = home.body;
    expect(b.indexOf('/online/config.js')).toBeGreaterThan(0);
    expect(b.indexOf('/online/account.js')).toBeLessThan(b.indexOf('js/safe-area.js'));
    expect(b.indexOf('/online/account.js')).toBeLessThan(b.indexOf('fake-v3.js'));
    expect(readFileSync(`${FIX}/proto/index.html`, 'utf8')).not.toContain('/online/');
    expect(String(home.headers['content-security-policy'])).toContain("connect-src 'self'");
    expect((await get('/game/rpg2/fake-v3.js')).headers['content-type']).toContain('text/javascript');
    const cfg = await get('/online/config.js');
    expect(cfg.body).toContain('window.BP_ONLINE=');
    expect(cfg.body).toContain('"api":"/api/v1"');
    const acc = await get('/online/account.js');
    expect(acc.statusCode).toBe(200);
    expect(acc.body).toContain("'bp-v3-acct'");
  });

  it('WEB-02 허용 목록 밖 파일은 열지 않음 (도구·숨김 파일·상위 폴더·서버 쪽 파일)', async () => {
    for (const u of [
      '/tools/static-server.js',
      '/.env',
      '/proto/.env',
      '/%2e%2e/%2e%2e/.env.example',
      '/proto/..%2f..%2f..%2f.env.example',
      '/proto/%2e%2e/tools/static-server.js',
      '/proto/',
      '/proto/index.html%00.png',
      '/online/config.ts',
      '/online/..%2fpackage.json',
      '/index.html',
      '/compare.html',
    ]) {
      const r = await get(u);
      expect(r.statusCode, u).toBe(404);
    }
  });

  it('WEB-04 GAME_START 로 첫 주소 이동 위치를 바꿀 수 있음 (프롤로그 켜기), 끼워 넣기는 그대로', async () => {
    const e2 = await makeEnv({ GAME_STATIC_DIR: FIX, GUARDIAN_CONSENT_MODE: 'deferred', GAME_START: '/proto/index.html?theme=c&story=all' });
    try {
      const r = await e2.app.inject({ method: 'GET', url: '/' });
      expect(r.headers.location).toBe('/proto/index.html?theme=c&story=all');
      const h = await e2.app.inject({ method: 'GET', url: '/proto/index.html?theme=c&story=all' });
      expect(h.body).toContain('/online/account.js');
    } finally {
      await e2.close();
    }
  });

  it('WEB-03 API 응답의 보안 정책은 그대로 (default-src none)', async () => {
    const h = await get('/api/v1/health');
    expect(String(h.headers['content-security-policy'])).toContain("default-src 'none'");
    expect(h.headers['cache-control']).toBe('no-store');
  });
});

describe('옛 두뇌 RPG 시험판 형식(bp2-v1)도 받음', () => {
  let env: TestEnv;
  beforeAll(async () => (env = await makeEnv({ GUARDIAN_CONSENT_MODE: 'deferred' })));
  afterAll(() => env.close());
  it('SAVE-11 bp2-v1 저장, 모르는 형식은 거절', async () => {
    const { c } = await soloPlayer(env);
    expect((await put(c, 0, { format: 'bp2-v1', ls: { a: 'x' }, idb: {} })).statusCode).toBe(200);
    expect((await put(c, 1, { format: 'bp9-v1', ls: { a: 'x' }, idb: {} })).statusCode).toBe(400);
  });
});
