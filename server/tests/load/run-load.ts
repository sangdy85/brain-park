/**
 * 초기 부하 검증 (지침 17.6). 실제 서버(HTTP)를 이 프로세스에서 띄우고 autocannon 으로 측정한다.
 *  1) 부하 DB 비우기 → 마이그레이션 → 플레이어 1,000 / 부모 500 생성
 *  2) 가상 사용자 100명 로그인(모바일 토큰) — 인증 API (Argon2id) 는 따로 측정
 *  3) 조회 API 혼합(GET /auth/me, /parents/children, /entitlements/me, /players/me) 동시 연결 100, 30초
 *  4) 끝난 뒤 데이터 정합성 검사 (계정·연결 수, 중복, 부모마다 자녀 2명)
 * 결과: test-results/load-report.json. 이 숫자는 이 개발 장비 기준이며 운영 수용 인원이 아니다.
 *   LOAD_DATABASE_URL=...brainpark_load npm run load
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import pg from 'pg';
import autocannon from 'autocannon';
import { loadConfig } from '../../src/config/env.ts';
import { createDb } from '../../src/db.ts';
import { buildApp } from '../../src/app.ts';
import { MemoryMailer } from '../../src/modules/notify/email.ts';
import { MockConsentVerifier } from '../../src/modules/parents/consent-provider.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const url = process.env.LOAD_DATABASE_URL!;
if (!url || !new URL(url).pathname.endsWith('_load')) throw new Error('LOAD_DATABASE_URL (…_load) 필요');
const DURATION = Number(process.env.LOAD_SECONDS ?? 30);
const VUS = Number(process.env.LOAD_VUS ?? 100);
const PASSWORD = 'Load-' + Math.random().toString(36).slice(2) + '-pw';

// 1) 초기화·시드
const c0 = new pg.Client({ connectionString: url });
await c0.connect();
await c0.query('DROP SCHEMA IF EXISTS public CASCADE');
await c0.query('CREATE SCHEMA public');
await c0.end();
execFileSync('npx', ['prisma', 'migrate', 'deploy'], { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' });
const seedOut = execFileSync('npx', ['tsx', 'src/cli/seed-load.ts'], { env: { ...process.env, LOAD_PASSWORD: PASSWORD, APP_ENV: 'TEST' } }).toString().trim();
console.log('seed', seedOut);

// 2) 서버 시작 (요청 제한은 부하 측정을 위해 크게. 운영 기본값은 그대로)
const config = loadConfig({ ...process.env, APP_ENV: 'TEST', NODE_ENV: 'test', DATABASE_URL: url, EMAIL_PROVIDER: 'memory', PARENT_CONSENT_PROVIDER: 'mock', RATE_LIMIT_GLOBAL_PER_MIN: '10000000', RATE_LIMIT_AUTH_PER_MIN: '10000000', LOG_LEVEL: 'warn' });
const db = createDb(url, 20);
const app = await buildApp({ config, db, mailer: new MemoryMailer(), consent: new MockConsentVerifier('TEST'), now: () => new Date() }, { logger: { level: 'warn' } });
const addr = await app.listen({ port: 0, host: '127.0.0.1' });
const base = addr + '/api/v1';

async function login(accountType: 'PLAYER' | 'PARENT', identifier: string) {
  const r = await fetch(base + '/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountType, identifier, password: PASSWORD, client: 'mobile' }) });
  if (r.status !== 200) throw new Error('login failed ' + r.status);
  return ((await r.json()) as { data: { accessToken: string } }).data.accessToken;
}

const run = (opts: autocannon.Options) => new Promise<autocannon.Result>((res, rej) => autocannon(opts, (e, r) => (e ? rej(e) : res(r))));
const pct = (r: autocannon.Result) => ({
  requests: r.requests.total,
  rps: Math.round(r.requests.average),
  p50ms: r.latency.p50,
  p90ms: r.latency.p90,
  p97_5ms: r.latency.p97_5,
  p99ms: r.latency.p99,
  maxMs: r.latency.max,
  non2xx: r.non2xx,
  errors: r.errors,
  timeouts: r.timeouts,
  errorRatePct: +(((r.non2xx + r.errors + r.timeouts) / Math.max(1, r.requests.total)) * 100).toFixed(3),
});

// 3-a) 인증 API: 동시 로그인 (Argon2id 검증 비용 포함) — 연결 수 동일, 15초
const parentsN = 500;
let li = 0;
const authRes = await run({
  url: base + '/auth/login',
  connections: VUS,
  duration: 15,
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  requests: [
    {
      setupRequest: (req) => {
        const i = li++ % parentsN;
        return { ...req, body: JSON.stringify({ accountType: 'PARENT', identifier: `load-parent-${i}@example.test`, password: PASSWORD, client: 'mobile' }) };
      },
    },
  ],
});
// 로그인 부하로 생긴 세션은 측정 뒤 정리 (조회 측정에 영향 없게)
await db.authSession.deleteMany({});

// 3-b) 조회 API 혼합: 가상 사용자 100명(부모 50 + 플레이어 50) 각자 토큰
const tokens: { t: string; kind: 'P' | 'K' }[] = [];
for (let i = 0; i < VUS / 2; i++) tokens.push({ t: await login('PARENT', `load-parent-${i}@example.test`), kind: 'P' });
for (let i = 0; i < VUS / 2; i++) tokens.push({ t: await login('PLAYER', `loadkid${i * 2 + 1}`), kind: 'K' });
let ri = 0;
const P_PATHS = ['/auth/me', '/parents/children', '/entitlements/me', '/parents/me'];
const K_PATHS = ['/auth/me', '/players/me', '/entitlements/me'];
const readRes = await run({
  url: base,
  connections: VUS,
  duration: DURATION,
  requests: [
    {
      setupRequest: (req) => {
        const u = tokens[ri % tokens.length]!;
        const paths = u.kind === 'P' ? P_PATHS : K_PATHS;
        const path = paths[Math.floor(ri / tokens.length) % paths.length]!;
        ri++;
        return { ...req, method: 'GET', path: '/api/v1' + path, headers: { authorization: 'Bearer ' + u.t } };
      },
    },
  ],
});

// 3-c) 권한 차단이 부하 중에도 유지되는지: 부모 0 이 다른 가정 자녀(부모 1 의 자녀) 조회 → 언제나 404
const p0 = tokens[0]!.t;
const other = await db.parentChildLink.findFirstOrThrow({ where: { parent: { email: 'load-parent-1@example.test' } } });
const crossRes = await run({ url: `${base}/parents/children/${other.playerAccountId}`, connections: 20, amount: 2000, headers: { authorization: 'Bearer ' + p0 } });
const crossStatus = crossRes['4xx'];

// 4) 정합성 검사
const q = async (sql: string) => (await db.$queryRawUnsafe<{ n: bigint }[]>(sql))[0]!.n;
const integrity = {
  accounts: Number(await q('SELECT count(*)::bigint n FROM accounts')),
  parents: Number(await q(`SELECT count(*)::bigint n FROM accounts WHERE account_type='PARENT'`)),
  players: Number(await q(`SELECT count(*)::bigint n FROM accounts WHERE account_type='PLAYER'`)),
  activeLinks: Number(await q(`SELECT count(*)::bigint n FROM parent_child_links WHERE status='ACTIVE'`)),
  duplicateLoginIds: Number(await q('SELECT count(*)::bigint n FROM (SELECT login_id FROM accounts WHERE login_id IS NOT NULL GROUP BY login_id HAVING count(*)>1) x')),
  duplicateEmails: Number(await q('SELECT count(*)::bigint n FROM (SELECT email FROM accounts WHERE email IS NOT NULL GROUP BY email HAVING count(*)>1) x')),
  playersWithTwoActiveGuardians: Number(await q(`SELECT count(*)::bigint n FROM (SELECT player_account_id FROM parent_child_links WHERE status='ACTIVE' GROUP BY 1 HAVING count(*)>1) x`)),
  parentsWithoutTwoChildren: Number(await q(`SELECT count(*)::bigint n FROM (SELECT a.id FROM accounts a LEFT JOIN parent_child_links l ON l.parent_account_id=a.id AND l.status='ACTIVE' WHERE a.account_type='PARENT' GROUP BY a.id HAVING count(l.id)<>2) x`)),
  rolesMismatch: Number(await q(`SELECT count(*)::bigint n FROM accounts a LEFT JOIN account_roles r ON r.account_id=a.id WHERE r.role_code IS DISTINCT FROM a.account_type::text`)),
};

const report = {
  at: new Date().toISOString(),
  machine: { cpus: os.cpus().length, cpuModel: os.cpus()[0]?.model, memGB: Math.round(os.totalmem() / 2 ** 30), node: process.version, db: 'PostgreSQL 16 (Docker, 같은 장비)' },
  seed: JSON.parse(seedOut),
  virtualUsers: VUS,
  auth_login_15s: pct(authRes),
  read_mix: { durationSec: DURATION, ...pct(readRes) },
  cross_family_probe: { requests: crossRes.requests.total, status4xx: crossStatus, status2xx: crossRes['2xx'] },
  integrity,
  note: '개발 장비(로컬 Docker DB) 측정값. 운영 서버의 실제 수용 인원으로 해석하지 않는다.',
};
mkdirSync('test-results', { recursive: true });
writeFileSync('test-results/load-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await app.close();
await db.$disconnect();
