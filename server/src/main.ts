/** 서버 실행: 설정 검증 → DB 연결 → 시작. SIGINT·SIGTERM 에서 요청을 마무리하고 DB 연결을 닫는다 */
import { existsSync } from 'node:fs';
import { loadConfig } from './config/env.ts';
import { createDb } from './db.ts';
import { buildApp } from './app.ts';
import { createMailer } from './modules/notify/email.ts';
import { createConsentVerifier } from './modules/parents/consent-provider.ts';

if (existsSync('.env') && process.env.APP_ENV !== 'PRODUCTION') process.loadEnvFile('.env');

const config = loadConfig();
const db = createDb(config.DATABASE_URL);
const app = await buildApp({
  config,
  db,
  mailer: createMailer(config.EMAIL_PROVIDER, config.EMAIL_FILE_DIR),
  consent: createConsentVerifier(config.PARENT_CONSENT_PROVIDER, config.APP_ENV),
  now: () => new Date(),
});

let closing = false;
async function shutdown(signal: string) {
  if (closing) return;
  closing = true;
  app.log.info({ signal }, 'shutting down');
  const t = setTimeout(() => process.exit(1), 10_000);
  try {
    await app.close();
    await db.$disconnect();
  } finally {
    clearTimeout(t);
    process.exit(0);
  }
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ port: config.PORT, host: config.HOST });
} catch (e) {
  app.log.error({ err: e }, 'failed to start');
  await db.$disconnect();
  process.exit(1);
}
