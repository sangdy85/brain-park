/**
 * 테스트 DB 초기화: 이름이 _test 로 끝나는 DB 만 비우고(public 스키마 재생성) 마이그레이션을 처음부터 적용한다.
 * 개발 DB·운영 DB 는 건드리지 않는다 (이름 검사).
 */
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import pg from 'pg';

export default async function setup() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL 이 필요합니다');
  const dbName = new URL(url).pathname.slice(1);
  if (!dbName.endsWith('_test')) throw new Error(`테스트 DB 이름은 _test 로 끝나야 합니다 (현재: ${dbName})`);
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  await c.query('DROP SCHEMA IF EXISTS public CASCADE');
  await c.query('CREATE SCHEMA public');
  await c.end();
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' });
}
