/**
 * Docker 없이 이 컴퓨터에서 개발용 PostgreSQL 을 띄운다 (embedded-postgres, 무료·MIT, 설치·서비스 등록 없음).
 *   npm run db:local        → 켜 두는 동안 DB 가 돈다 (Ctrl+C 로 끔)
 * - 주소·계정·비밀번호는 .env 의 DATABASE_URL 을 그대로 쓴다 (127.0.0.1 만). 데이터는 server/.local-pg 폴더 (Git 에 올리지 않음).
 * - DATABASE_URL·TEST_DATABASE_URL 의 데이터베이스가 없으면 만든다.
 * - 운영용이 아니다: APP_ENV=PROD 이면 시작하지 않는다.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

if (existsSync('.env')) process.loadEnvFile('.env');
if ((process.env.APP_ENV ?? '').toUpperCase().startsWith('PROD')) throw new Error('운영 환경에서는 쓰지 않습니다');
const main = new URL(process.env.DATABASE_URL ?? '');
if (!['127.0.0.1', 'localhost'].includes(main.hostname)) throw new Error('DATABASE_URL 은 127.0.0.1 이어야 합니다');
const user = decodeURIComponent(main.username);
const password = decodeURIComponent(main.password);
if (!user || !password) throw new Error('DATABASE_URL 에 계정과 비밀번호가 필요합니다');
const port = Number(main.port || 5432);
const dataDir = path.resolve(process.env.LOCAL_PG_DIR || '.local-pg');

const pg = new EmbeddedPostgres({ databaseDir: dataDir, user, password, port, persistent: true, onLog: () => {}, onError: (e) => console.error(String(e)) });
if (!existsSync(path.join(dataDir, 'PG_VERSION'))) {
  console.log('처음 실행: 데이터 폴더를 만듭니다', dataDir);
  await pg.initialise();
}
await pg.start();
const names = [main, ...[process.env.TEST_DATABASE_URL].filter(Boolean).map((u) => new URL(u!))]
  .filter((u) => Number(u.port || 5432) === port)
  .map((u) => u.pathname.slice(1));
const client = pg.getPgClient();
await client.connect();
for (const name of new Set(names)) {
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error('데이터베이스 이름: ' + name);
  const r = await client.query('select 1 from pg_database where datname = $1', [name]);
  if (!r.rowCount) {
    await client.query(`create database ${name}`);
    console.log('데이터베이스를 만들었습니다:', name);
  }
}
await client.end();
console.log(`개발용 PostgreSQL 실행 중: 127.0.0.1:${port} (끄려면 Ctrl+C)`);
const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
