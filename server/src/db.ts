/** PostgreSQL 연결 (Prisma 7 + pg 드라이버 어댑터). 연결 주소는 설정에서만 받는다 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';

export type Db = InstanceType<typeof PrismaClient>;
export type Tx = Parameters<Parameters<Db['$transaction']>[0]>[0];

export function createDb(url: string, poolMax = 10): Db {
  const adapter = new PrismaPg({ connectionString: url, max: poolMax, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000 });
  return new PrismaClient({ adapter });
}

export * from './generated/prisma/client.ts';
