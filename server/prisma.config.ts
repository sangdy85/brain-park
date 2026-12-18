// Prisma 7 설정: 연결 주소는 환경 변수 DATABASE_URL 에서만 읽는다 (비밀값을 파일에 두지 않음)
import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// 로컬 개발: server/.env 가 있으면 읽는다 (Node 내장 기능, 이미 설정된 환경 변수가 우선)
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
