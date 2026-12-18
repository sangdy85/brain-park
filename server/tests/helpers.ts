/** 통합 테스트 도구: 실제 DB + app.inject (네트워크 없이 HTTP 요청), 바꿀 수 있는 시계, 메모리 메일함 */
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { loadConfig, type AppConfig } from '../src/config/env.ts';
import { createDb, type Db } from '../src/db.ts';
import { buildApp } from '../src/app.ts';
import { MemoryMailer } from '../src/modules/notify/email.ts';
import { MockConsentVerifier, type ConsentVerifier } from '../src/modules/parents/consent-provider.ts';
import type { AppContext } from '../src/context.ts';
import { createAdminAccount } from '../src/modules/admin/service.ts';
import { totp } from '../src/security/totp.ts';
import type { AdminRole } from '@brainpark/shared-contracts';

if (existsSync('.env')) process.loadEnvFile('.env');

export const uid = (p = 'u') => (p + randomBytes(5).toString('hex')).slice(0, 20);
export const PW_PLAYER = 'Kid-Pass-1234';
export const PW_PARENT = 'Parent-Pass-9876!';
export const CONSENT = { documentVersion: 'consent-2026-12-draft', items: ['ACCOUNT_CREATE', 'LEARNING_RECORD', 'GAME_PROGRESS'], verification: { method: 'MOCK', token: 'mock-approve' } };

let sharedDb: Db | null = null;
export function testDb(): Db {
  sharedDb ??= createDb(process.env.TEST_DATABASE_URL!, 20);
  return sharedDb;
}

export interface TestEnv {
  app: FastifyInstance;
  ctx: AppContext;
  mail: MemoryMailer;
  clock: { t: number; advance(ms: number): void };
  logs: string[];
  close(): Promise<void>;
}

export async function makeEnv(over: Partial<Record<string, string>> = {}, consent?: ConsentVerifier): Promise<TestEnv> {
  const config: AppConfig = loadConfig({
    ...process.env,
    NODE_ENV: 'test',
    APP_ENV: 'TEST',
    DATABASE_URL: process.env.TEST_DATABASE_URL,
    EMAIL_PROVIDER: 'memory',
    PARENT_CONSENT_PROVIDER: 'mock',
    RATE_LIMIT_GLOBAL_PER_MIN: '100000',
    RATE_LIMIT_AUTH_PER_MIN: '100000',
    LOG_LEVEL: 'info',
    // 개발 .env 값과 무관하게 테스트 기본값은 운영과 같은 '보호자 동의 필수', 게임 화면 제공 없음
    GUARDIAN_CONSENT_MODE: 'required',
    GAME_STATIC_DIR: '',
    ...over,
  });
  const mail = new MemoryMailer();
  const clock = {
    t: Date.now(),
    advance(ms: number) {
      this.t += ms;
    },
  };
  const ctx: AppContext = { config, db: testDb(), mailer: mail, consent: consent ?? new MockConsentVerifier(config.APP_ENV), now: () => new Date(clock.t) };
  const logs: string[] = [];
  const stream = { write: (s: string) => void logs.push(s) };
  const { LOG_REDACT } = await import('../src/app.ts');
  const app = await buildApp(ctx, { logger: { level: 'info', stream, redact: { paths: LOG_REDACT, censor: '[REDACTED]' } } });
  await app.ready();
  return { app, ctx, mail, clock, logs, close: () => app.close() };
}

/** 쿠키·CSRF·Bearer 를 기억하는 간단한 클라이언트 */
export class Client {
  cookies = new Map<string, string>();
  csrf: string | null = null;
  bearer: string | null = null;
  constructor(private app: FastifyInstance) {}
  async req(method: string, url: string, body?: unknown, headers: Record<string, string> = {}): Promise<LightMyRequestResponse & { j: any }> {
    const h: Record<string, string> = { ...headers };
    if (this.cookies.size) h.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    if (this.csrf && method !== 'GET' && !('x-csrf-token' in h)) h['x-csrf-token'] = this.csrf;
    if (this.bearer) h.authorization = `Bearer ${this.bearer}`;
    const r = await this.app.inject({ method: method as 'GET', url: '/api/v1' + url, headers: h, ...(body !== undefined ? { payload: body as object } : {}) });
    for (const c of r.cookies as { name: string; value: string; maxAge?: number; expires?: Date }[]) {
      if (!c.value || (c.expires && c.expires.getTime() <= Date.now())) this.cookies.delete(c.name);
      else this.cookies.set(c.name, c.value);
    }
    let j: any = null;
    try {
      j = r.json();
    } catch {
      j = null;
    }
    if (j?.data?.csrfToken) this.csrf = j.data.csrfToken;
    return Object.assign(r, { j });
  }
  get = (u: string) => this.req('GET', u);
  post = (u: string, b?: unknown, h?: Record<string, string>) => this.req('POST', u, b ?? {}, h);
  put = (u: string, b?: unknown) => this.req('PUT', u, b ?? {});
  patch = (u: string, b?: unknown) => this.req('PATCH', u, b ?? {});
  del = (u: string) => this.req('DELETE', u);
}

/** 가입 → 이메일 인증 → 로그인한 부모 */
export async function parentLoggedIn(env: TestEnv, email = `${uid('p')}@example.test`) {
  const c = new Client(env.app);
  const r = await c.post('/auth/parent/register', { email, password: PW_PARENT });
  if (r.statusCode !== 202) throw new Error('parent register ' + r.body);
  const m = env.mail.lastTo(email, 'EMAIL_VERIFY')!;
  const v = await c.post('/auth/email/verify', { token: m.vars.token });
  if (v.statusCode !== 200) throw new Error('verify ' + v.body);
  const l = await c.post('/auth/login', { accountType: 'PARENT', identifier: email, password: PW_PARENT });
  if (l.statusCode !== 200) throw new Error('login ' + l.body);
  return { c, email, accountId: l.j.data.account.id as string };
}

/** 부모가 만든(동의 완료) 자녀 계정 + 그 자녀로 로그인한 클라이언트 */
export async function childOf(env: TestEnv, parent: Client, loginId = uid('kid')) {
  const r = await parent.post('/auth/player/register', { loginId, password: PW_PLAYER, learningAge: 8, consent: CONSENT });
  if (r.statusCode !== 201) throw new Error('child create ' + r.body);
  const k = new Client(env.app);
  const l = await k.post('/auth/login', { accountType: 'PLAYER', identifier: loginId, password: PW_PLAYER });
  if (l.statusCode !== 200) throw new Error('child login ' + l.body);
  return { k, loginId, accountId: r.j.data.accountId as string };
}

export async function adminLoggedIn(env: TestEnv, roles: AdminRole[], isTestAccount = true) {
  const loginId = uid('adm');
  const n = await env.ctx.db.$transaction((tx) => createAdminAccount(env.ctx, tx, { loginId, roles, isTestAccount, createdBy: null }));
  const c = new Client(env.app);
  const l = await c.post('/admin/auth/login', { loginId, password: n.initialPassword });
  if (l.statusCode !== 200) throw new Error('admin login ' + l.body);
  const m = await c.post('/admin/auth/mfa/verify', { code: totp(n.totpSecret, env.clock.t) });
  if (m.statusCode !== 200) throw new Error('admin mfa ' + m.body);
  return { c, ...n };
}
