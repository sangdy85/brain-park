/// <reference lib="dom" />
/**
 * 브라우저 통합 시험: 실제 서버(v3 게임 화면 + API) + Chromium 두 개(기기 A·B).
 *   게임은 tests/fixtures/v3-game (실제 v3 의 저장 방식만 흉내 낸 가짜 게임). 실제 게임 확인은 사용자 PC 에서 따로 한다.
 *   로그인 없이 하기(trial) → 가입 → trial 진행 가져오기 → 계정 공간에서 자동 저장 → 다른 기기에서 이어하기
 *   → 두 기기 충돌 → 고르기 → 다시 열어도 묻지 않음 → 로그아웃(trial 로 돌아감), 그리고 ?acct= 로 열면 온라인이 꺼지는지.
 *   npm run test:e2e   (TEST_DATABASE_URL 필요, 테스트 DB 를 초기화한다)
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../../src/config/env.ts';
import { createDb } from '../../src/db.ts';
import { buildApp } from '../../src/app.ts';
import { MemoryMailer } from '../../src/modules/notify/email.ts';
import { MockConsentVerifier } from '../../src/modules/parents/consent-provider.ts';

const require = createRequire(import.meta.url);
type Page = any;
let pw: any;
try {
  pw = require('playwright');
} catch {
  pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
}
if (existsSync('.env')) process.loadEnvFile('.env');
const url = process.env.TEST_DATABASE_URL!;
if (!/_test(\?|$)/.test(new URL(url).pathname)) throw new Error('TEST_DATABASE_URL 이름은 _test 로 끝나야 합니다');
await (await import('../global-setup.ts')).default();

let fails = 0,
  n = 0;
const check = (ok: unknown, name: string) => {
  n++;
  if (ok) console.log('  ✓', name);
  else {
    fails++;
    console.log('  ✗', name);
  }
};

const config = loadConfig({
  ...process.env,
  NODE_ENV: 'test',
  APP_ENV: 'TEST',
  DATABASE_URL: url,
  EMAIL_PROVIDER: 'memory',
  PARENT_CONSENT_PROVIDER: 'mock',
  GUARDIAN_CONSENT_MODE: 'deferred',
  GAME_STATIC_DIR: 'tests/fixtures/v3-game',
  LOG_LEVEL: 'warn',
  HOST: '127.0.0.1',
});
const db = createDb(url, 10);
const app = await buildApp({ config, db, mailer: new MemoryMailer(), consent: new MockConsentVerifier('TEST'), now: () => new Date() }, { logger: false });
await app.listen({ port: 0, host: '127.0.0.1' });
const addr = app.server.address() as { port: number };
const BASE = `http://127.0.0.1:${addr.port}`;


const browser = await pw.chromium.launch();
const errors: string[] = [];
const devs: Record<string, { page: Page }> = {};
async function device(name: string, viewport = { width: 1280, height: 800 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('pageerror', (e: Error) => errors.push(`${name} pageerror ${e.message}`));
  page.on('console', (m: any) => {
    if (m.type() === 'error') errors.push(`${name} console ${m.text()}`);
  });
  devs[name] = { page };
  return { ctx, page };
}
const state = (p: Page) => p.evaluate(() => ({ ...(window as any).BP_ACCOUNT, syncNow: undefined, logout: undefined, snapshot: undefined, hashOf: undefined }));
const waitFor = (p: Page, fn: (a: any) => unknown, arg: unknown = null, ms = 15000) => p.waitForFunction(fn, arg, { timeout: ms });
const game = (p: Page) => p.evaluate(() => ({ acct: (window as any).FAKE_V3.ACCT, d: (window as any).FAKE_V3.read(), text: document.getElementById('state')?.textContent }));
const recIds = (p: Page) =>
  p.evaluate(
    () =>
      new Promise<string[]>((ok) => {
        const a = (window as any).FAKE_V3.ACCT;
        const r = indexedDB.open('brainpark-v3-' + a);
        r.onsuccess = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains('rec')) return (db.close(), ok([]));
          const q = db.transaction('rec').objectStore('rec').getAllKeys();
          q.onsuccess = () => (db.close(), ok((q.result as string[]).sort()));
        };
      }),
  );
const hunt = (p: Page) => p.evaluate(() => (window as any).FAKE_V3.hunt());
const sync = (p: Page) => p.evaluate(() => (window as any).BP_ACCOUNT.syncNow().then((r: any) => (r && r.status) || (r && Object.keys(r)[0])));
/** 새로 고침(location.reload)을 기다린 뒤 온라인이 자리 잡을 때까지 */
async function settled(p: Page) {
  await p.waitForLoadState('load');
  await waitFor(p, () => (window as any).BP_ACCOUNT && (window as any).FAKE_V3);
}
async function waitAccount(p: Page) {
  await waitFor(p, () => {
    const s = (window as any).BP_ACCOUNT;
    return s && s.mode === 'account' && s.sync === 'saved' && !document.getElementById('bpacc');
  });
}
async function loginAs(p: Page, id: string, pw: string, signup = false) {
  await p.waitForSelector('#bpacc-id');
  if (signup) await p.click('#bpacc-tab-signup');
  await p.fill('#bpacc-id', id);
  await p.fill('#bpacc-pw', pw);
  if (signup) {
    await p.fill('#bpacc-pw2', pw);
    await p.click('[data-age="7"]');
  }
  await p.click('#bpacc-go');
}
const LOGIN = 'e2ekid' + Date.now().toString(36).slice(-6);
const PW = 'dragon-castle-42';

try {
  console.log('1. 로그인 없이 이 기기에서만 하기 (trial)');
  const A = await device('A');
  await A.page.goto(BASE + '/');
  await settled(A.page);
  check(A.page.url().endsWith('/proto/index.html'), '첫 주소 / → /proto/index.html');
  await A.page.waitForSelector('#bpacc-id');
  await A.page.screenshot({ path: 'test-results/e2e-v3-login-pc.png' });
  check((await game(A.page)).acct === 'trial', '로그인 전 게임은 trial 공간');
  await A.page.click('#bpacc-local');
  await A.page.click('.mk[data-c="sword"]');
  await hunt(A.page);
  await hunt(A.page);
  check((await game(A.page)).d?.lv === 3, 'trial 에서 레벨 3까지 진행');
  check((await state(A.page)).mode === 'local', '이 기기에만 저장 상태');

  console.log('2. 가입 → trial 진행 가져오기 → 계정 공간');
  await A.page.click('#bpchip');
  await loginAs(A.page, LOGIN, PW, true);
  await A.page.waitForSelector('[data-k=a]');
  check((await A.page.textContent('#bpacc'))!.includes('가져올까요'), '가져오기 질문');
  await Promise.all([A.page.waitForEvent('load'), A.page.click('[data-k=a]')]);
  await settled(A.page);
  await waitAccount(A.page);
  let g = await game(A.page);
  check(g.acct.startsWith('on-') && g.d?.lv === 3, `새로 고침 뒤 계정 공간(${g.acct})에서 레벨 3`);
  let s = await state(A.page);
  check(s.loginId === LOGIN && s.revision >= 1, `서버에 올라감 (저장 번호 ${s.revision})`);
  check(
    await A.page.evaluate(() => !!localStorage.getItem('bp2lab-v3:trial:brainpark-rpg2-v1')),
    'trial 진행은 그대로 남음',
  );
  const acc = await db.account.findUniqueOrThrow({ where: { loginId: LOGIN }, include: { gameSave: true } });
  const saved = acc.gameSave!.data as any;
  check(saved.format === 'bp3-v1' && !!saved.ls['brainpark-rpg2-v1'] && !!saved.ls['x.ui'], '서버 저장: bp3-v1, 캐릭터 키 + 화면 상태(x.ui)');
  check(!Object.keys(saved.ls).some((k: string) => k.startsWith('bp2lab-v3:')), '서버 저장 키에는 기기 공간 앞머리가 없음');

  console.log('3. 계정 공간에서 진행 → 자동 저장');
  await hunt(A.page);
  check((await sync(A.page)) === 200, '지금 저장 → 200');
  s = await state(A.page);
  const revA = s.revision;
  check((await game(A.page)).d?.lv === 4, '레벨 4');

  console.log('4. 다른 기기(B)에서 로그인 → 이어하기');
  const B = await device('B');
  await B.page.goto(BASE + '/');
  await settled(B.page);
  await loginAs(B.page, LOGIN, PW);
  await B.page.waitForEvent('load');
  await settled(B.page);
  await waitAccount(B.page);
  g = await game(B.page);
  check(g.d?.lv === 4 && g.d?.gold === 30, `B 에서 같은 진행 (레벨 ${g.d?.lv}, 금화 ${g.d?.gold})`);
  check(g.text?.includes('숲 4'), 'B 화면 상태(위치)도 이어짐');
  check(JSON.stringify(await recIds(B.page)) === JSON.stringify(await recIds(A.page)), '정산 기록(IndexedDB)도 같음');
  check((await state(B.page)).revision === revA, 'B 저장 번호 = A');
  await B.page.screenshot({ path: 'test-results/e2e-v3-device-b-continue.png' });

  console.log('5. 두 기기 충돌 → 고르기');
  await hunt(A.page);
  check((await sync(A.page)) === 200, 'A 먼저 저장');
  await hunt(B.page);
  await hunt(B.page);
  check((await sync(B.page)) === 409, 'B 저장 → 409 (다른 기기가 먼저 저장)');
  await B.page.waitForSelector('[data-k=a]');
  await B.page.screenshot({ path: 'test-results/e2e-v3-conflict-pc.png' });
  await Promise.all([B.page.waitForEvent('load'), B.page.click('[data-k=a]')]);
  await settled(B.page);
  await waitAccount(B.page);
  check((await game(B.page)).d?.lv === 5, 'B 가 다른 기기(A) 진행(레벨 5)을 받음');
  const stash = await B.page.evaluate(
    () =>
      new Promise<number>((ok) => {
        const r = indexedDB.open('bponline-stash', 1);
        r.onsuccess = () => {
          const q = r.result.transaction('s').objectStore('s').count();
          q.onsuccess = () => ok(q.result);
        };
      }),
  );
  check(stash >= 1, `B 의 덮어쓴 진행은 기기 보관본에 남음 (${stash}개)`);

  console.log('6. 다시 열어도(게임이 시작하며 저장을 다시 써도) 묻지 않음');
  const revBefore = (await db.gameSave.findUniqueOrThrow({ where: { accountId: acc.id } })).revision;
  await B.page.reload();
  await settled(B.page);
  await waitAccount(B.page);
  await B.page.waitForTimeout(800);
  check(!(await B.page.$('#bpacc')), '충돌 질문 없음');
  s = await state(B.page);
  check(s.bootClean === true, '시작 시 깨끗한 기기로 판단');
  await B.page.waitForTimeout(3000);
  check((await sync(B.page)) === 'same', '열기만 한 기기는 다시 올리지 않음');
  check((await db.gameSave.findUniqueOrThrow({ where: { accountId: acc.id } })).revision === revBefore, '서버 저장 번호 그대로');

  console.log('7. 로그아웃 → trial 로 돌아감, 계정 공간은 이 기기에서 지움');
  await B.page.evaluate(() => (window as any).BP_ACCOUNT.logout());
  await settled(B.page);
  await B.page.waitForSelector('#bpacc-id');
  g = await game(B.page);
  check(g.acct === 'trial', '로그아웃 뒤 trial 공간');
  check(
    await B.page.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('bp2lab-v3:on-') || k.startsWith('bp-v3-ui:v1:on-'))),
    '이 기기의 계정 공간 키 없음',
  );
  check((await db.gameSave.findUniqueOrThrow({ where: { accountId: acc.id } })).revision >= revA + 1, '서버 저장은 그대로');

  console.log('8. 휴대폰 화면 + ?acct= 로 열면 온라인 꺼짐');
  const M = await device('M', { width: 390, height: 844 });
  await M.page.goto(BASE + '/proto/index.html');
  await settled(M.page);
  await M.page.waitForSelector('#bpacc-id');
  await M.page.click('#bpacc-tab-signup');
  await M.page.screenshot({ path: 'test-results/e2e-v3-signup-mobile.png' });
  await M.page.goto(BASE + '/proto/index.html?acct=qa1');
  await waitFor(M.page, () => (window as any).FAKE_V3 && (window as any).BP_ACCOUNT);
  check((await state(M.page)).enabled === false && !(await M.page.$('#bpacc')), '?acct= 시험 계정: 온라인 꺼짐, 로그인 창 없음');
  check((await game(M.page)).acct === 'qa1', '게임은 ?acct= 공간 그대로');

  const real = errors.filter((e) => !/favicon|Failed to load resource|status of 409 \(Conflict\)|status of 401/.test(e));
  check(real.length === 0, '페이지 오류 없음' + (real.length ? ' ' + real.slice(0, 5).join(' | ') : ''));
} catch (e) {
  fails++;
  console.log('  ✗ 예외', e);
  for (const [nm, d] of Object.entries(devs)) {
    try {
      console.log('   ', nm, JSON.stringify(await state(d.page)), '| 화면:', await d.page.evaluate(() => document.querySelector('#bpacc')?.textContent ?? '(없음)'));
    } catch {}
  }
  console.log('   오류:', errors.slice(0, 8));
} finally {
  await browser.close();
  await app.close();
  await db.$disconnect();
}
console.log(`온라인 계정 브라우저 시험: ${fails ? '실패 ' + fails + '건' : '통과'} (검사 ${n}개)`);
process.exit(fails ? 1 : 0);
