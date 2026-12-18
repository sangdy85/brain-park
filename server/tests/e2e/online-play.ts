/// <reference lib="dom" />
/**
 * 브라우저 통합 시험: 실제 서버(게임 화면 + API) + Chromium 두 개(기기 A·B).
 *   가입 → 플레이(게임 저장 변경) → 자동 저장 → 다른 기기에서 로그인해 이어하기 → 두 기기 충돌 → 고르기 → 로그아웃,
 *   그리고 서버 없이(정적 호스팅) 열면 온라인 기능이 꺼져 기존과 똑같이 동작하는지.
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
  GAME_STATIC_DIR: '..',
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
async function device(name: string) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 } });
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
/** 게임 저장에 표시 하나를 넣는다 (게임이 저장하는 것과 같은 방식: localStorage 에 원문을 씀) */
const play = (p: Page, tag: string) =>
  p.evaluate((t: string) => {
    const k = 'brainpark-v2';
    let o: any = {};
    try {
      o = JSON.parse(localStorage.getItem(k) || '{}') || {};
    } catch {}
    o.__e2e = t;
    localStorage.setItem(k, JSON.stringify(o));
  }, tag);
const tagOf = (p: Page) => p.evaluate(() => (JSON.parse(localStorage.getItem('brainpark-v2') || '{}') || {}).__e2e ?? null);
const LOGIN = 'e2ekid01',
  PASS = 'Kid-Pass-1234';

try {
  console.log('기기 A: 처음 접속 → 가입');
  const A = await device('A');
  await A.page.goto(BASE + '/');
  await waitFor(A.page, () => !!document.querySelector('#bpacc #bpacc-id'));
  check(true, '로그인 화면이 게임 위에 뜸');
  await A.page.screenshot({ path: 'test-results/e2e-login-pc.png' });
  {
    const M = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const mp = await M.newPage();
    await mp.goto(BASE + '/');
    await mp.waitForSelector('#bpacc #bpacc-id');
    await mp.click('#bpacc-tab-signup');
    await mp.screenshot({ path: 'test-results/e2e-signup-mobile.png' });
    await M.close();
  }
  check((await A.page.title()).includes('두뇌'), '게임 화면도 함께 열림');
  await A.page.click('#bpacc-tab-signup');
  await A.page.fill('#bpacc-id', LOGIN);
  await A.page.fill('#bpacc-pw', PASS);
  await A.page.fill('#bpacc-pw2', PASS);
  await A.page.click('#bpacc [data-age="7"]');
  await A.page.click('#bpacc-go');
  await waitFor(A.page, () => { const a = (window as any).BP_ACCOUNT; return a.mode === 'account' && !document.querySelector('#bpacc'); });
  let s = await state(A.page);
  check(s.loginId === LOGIN, '가입 뒤 바로 로그인 (' + s.loginId + ')');
  check(!(await A.page.$('#bpacc')), '빈 기기라 "가져오기" 질문 없이 바로 시작');
  check(await A.page.isVisible('#bpchip'), '계정 표시(저장 상태) 보임');

  console.log('기기 A: 실제 게임 화면에서 시작 (이름·나이 입력 → 놀이 시작) → 자동 저장');
  await A.page.fill('#nm', '민수');
  await A.page.click('#ages [data-a="7"]');
  await A.page.click('#start');
  await A.page.waitForTimeout(500);
  const gameSaved = await A.page.evaluate(() => JSON.parse(localStorage.getItem('brainpark-v2') || '{}'));
  check(gameSaved.name === '민수' && gameSaved.age === 7, '게임이 스스로 이 기기에 저장 (이름·나이)');
  await A.page.screenshot({ path: 'test-results/e2e-home-pc.png' });
  await play(A.page, 'A-1');
  await A.page.evaluate(() => (window as any).BP_ACCOUNT.syncNow());
  s = await state(A.page);
  const revA1 = s.revision;
  check(revA1 >= 1 && s.sync === 'saved', '플레이한 진행을 올림 (저장 번호 ' + revA1 + ')');
  const acc = await db.account.findUniqueOrThrow({ where: { loginId: LOGIN }, include: { gameSave: true } });
  check(acc.status === 'ACTIVE', '보호자 없이 가입한 계정이 ACTIVE (보류 모드)');
  check(acc.gameSave && JSON.parse((acc.gameSave.data as any)['brainpark-v2']).__e2e === 'A-1', '서버에 A 의 진행이 저장됨 (저장 번호 ' + revA1 + ')');

  console.log('기기 B: 다른 기기에서 로그인 → 이어하기');
  const B = await device('B');
  await B.page.goto(BASE + '/');
  await waitFor(B.page, () => !!document.querySelector('#bpacc #bpacc-id'));
  await B.page.fill('#bpacc-id', LOGIN);
  await B.page.fill('#bpacc-pw', PASS);
  await B.page.click('#bpacc-go');
  await B.page.waitForEvent('load', { timeout: 15000 }); // 서버 저장을 게임 시작 전에 넣으려고 한 번 새로 고침
  await waitFor(B.page, () => { const a = (window as any).BP_ACCOUNT; return !!a && a.mode === 'account' && a.sync === 'saved'; });
  check((await tagOf(B.page)) === 'A-1', 'B 에서 A 의 진행이 그대로 이어짐');
  check(!(await B.page.$('#nm')), 'B 는 이름 입력 화면 없이 A 에서 만든 진행(민수, 7살)으로 바로 시작');
  await B.page.screenshot({ path: 'test-results/e2e-device-b-continue.png' });
  check(!(await B.page.$('#bpacc')), 'B 에 로그인 화면이 다시 뜨지 않음 (세션 유지)');

  console.log('B 가 먼저 저장, A 는 모른 채 저장 → 충돌');
  await play(B.page, 'B-2');
  await B.page.evaluate(() => (window as any).BP_ACCOUNT.syncNow());
  const revB = (await state(B.page)).revision;
  check(revB === revA1 + 1, 'B 저장 번호 ' + revB);
  await play(A.page, 'A-3');
  await A.page.evaluate(() => (window as any).BP_ACCOUNT.syncNow());
  await waitFor(A.page, () => !!document.querySelector('#bpacc [data-k=b]'));
  await A.page.screenshot({ path: 'test-results/e2e-conflict-pc.png' });
  check((await state(A.page)).sync === 'conflict', 'A 에 "저장이 두 개" 선택 화면 (덮어쓰지 않음)');
  let sv = await db.gameSave.findUniqueOrThrow({ where: { accountId: acc.id } });
  check(JSON.parse((sv.data as any)['brainpark-v2']).__e2e === 'B-2', '고르기 전에는 서버에 B 의 진행 그대로');
  await A.page.click('#bpacc [data-k=b]'); // 이 기기 진행으로 저장
  await waitFor(A.page, (r: number) => { const a = (window as any).BP_ACCOUNT; return a.sync === 'saved' && a.revision > r; }, revB);
  sv = await db.gameSave.findUniqueOrThrow({ where: { accountId: acc.id } });
  check(JSON.parse((sv.data as any)['brainpark-v2']).__e2e === 'A-3', 'A 를 고르자 서버에 A 의 진행 (저장 번호 ' + sv.revision + ')');
  const hist = await db.gameSaveRevision.findMany({ where: { accountId: acc.id }, orderBy: { revision: 'asc' } });
  check(hist.some((h) => JSON.parse((h.data as any)['brainpark-v2']).__e2e === 'B-2'), 'B 의 진행도 이전 저장으로 보관됨 (되돌리기 가능)');

  console.log('B 다시 열기 → 최신(A) 진행 받기');
  await B.page.reload();
  await B.page.waitForEvent('load', { timeout: 15000 });
  await waitFor(B.page, (r: number) => { const a = (window as any).BP_ACCOUNT; return !!a && a.mode === 'account' && a.sync === 'saved' && a.revision === r; }, sv.revision);
  check((await tagOf(B.page)) === 'A-3', 'B 가 다시 열 때 최신 진행으로 바뀜');
  const stash = await B.page.evaluate(
    () =>
      new Promise<number>((res) => {
        const q = indexedDB.open('bponline-stash', 1);
        q.onsuccess = () => {
          const r = q.result.transaction('s').objectStore('s').count();
          r.onsuccess = () => res(r.result);
        };
        q.onerror = () => res(-1);
      }),
  );
  check(stash >= 1, '바뀌기 전 B 의 진행은 이 기기에 사본으로 남음 (' + stash + '개)');

  console.log('B 로그아웃');
  await B.page.evaluate(() => (window as any).BP_ACCOUNT.logout());
  await B.page.waitForEvent('load', { timeout: 15000 });
  await waitFor(B.page, () => !!document.querySelector('#bpacc #bpacc-id'));
  check((await tagOf(B.page)) === null, '로그아웃하면 이 기기에서 계정 진행이 지워지고 로그인 화면');
  check(JSON.parse((await B.page.evaluate(() => localStorage.getItem('bponline:v1'))) || '{}').mode === 'out', '로그아웃 상태 표시');

  console.log('서버 없이(정적 호스팅) 열기');
  const { serve } = require('../../../tests/_util.js');
  const srv = await serve(8877);
  const C = await device('C');
  await C.page.goto('http://127.0.0.1:8877/index.html');
  await C.page.waitForTimeout(1500);
  check((await C.page.evaluate(() => (window as any).BP_ACCOUNT && (window as any).BP_ACCOUNT.enabled)) === false, '온라인 꺼짐 (BP_ONLINE 없음)');
  check(!(await C.page.$('#bpacc')) && !(await C.page.$('#bpchip')), '로그인 화면·계정 표시 없음 → 기존 게임 그대로');
  srv.kill();

  await A.page.screenshot({ path: 'test-results/e2e-playing-pc.png' });
  const real = errors.filter((e) => !/favicon|fonts\.g|Failed to load resource: net::ERR|status of 409 \(Conflict\)/.test(e));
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
