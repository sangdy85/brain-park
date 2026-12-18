/**
 * 부하 검증용 데이터 (지침 17.6): 플레이어 1,000명 + 부모 500명(자녀 2명씩 연결, 동의 기록 포함).
 * LOCAL·TEST 의 부하 전용 DB 에서만 (DB 이름이 _load 로 끝나야 함). 비밀번호는 실행 때 정한 값 하나를 모든 계정이 같이 쓴다
 * (시드 시간을 줄이려고 Argon2id 해시를 한 번만 계산. 로그인 부하 시험에서는 매 요청 Argon2id 검증이 그대로 일어난다).
 *   LOAD_PASSWORD=... npm run db:seed:load
 */
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createDb } from '../db.ts';
import { hashPassword } from '../security/password.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const url = process.env.LOAD_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_load')) {
  console.error('LOAD_DATABASE_URL (DB 이름이 _load 로 끝나는 부하 전용 DB) 이 필요합니다');
  process.exit(2);
}
if (process.env.APP_ENV === 'PRODUCTION' || process.env.APP_ENV === 'STAGING') process.exit(2);
const password = process.env.LOAD_PASSWORD;
if (!password || password.length < 10) {
  console.error('LOAD_PASSWORD(10자 이상)를 지정하세요');
  process.exit(2);
}
const PARENTS = Number(process.env.LOAD_PARENTS ?? 500);
const PLAYERS = Number(process.env.LOAD_PLAYERS ?? 1000);
const db = createDb(url, 4);
const hash = await hashPassword(password);
const now = new Date();
const t0 = Date.now();
try {
  const existing = await db.account.count();
  if (existing > 0) {
    console.error(`부하 DB 에 이미 계정 ${existing}개가 있습니다. 비운 뒤 실행하세요 (npm run load 가 자동으로 비움).`);
    process.exit(2);
  }
  const parents = Array.from({ length: PARENTS }, (_, i) => ({ id: randomUUID(), email: `load-parent-${i}@example.test` }));
  const players = Array.from({ length: PLAYERS }, (_, i) => ({ id: randomUUID(), loginId: `loadkid${i}` }));
  const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  for (const c of chunk(parents, 250)) {
    await db.account.createMany({ data: c.map((p) => ({ id: p.id, accountType: 'PARENT' as const, status: 'ACTIVE' as const, email: p.email, passwordHash: hash })) });
    await db.accountRole.createMany({ data: c.map((p) => ({ accountId: p.id, roleCode: 'PARENT' })) });
    await db.parentProfile.createMany({ data: c.map((p) => ({ accountId: p.id, emailVerifiedAt: now, guardianVerification: 'VERIFIED' as const, guardianVerifiedAt: now, guardianVerificationMeth: 'MOCK' })) });
  }
  for (const c of chunk(players, 250)) {
    await db.account.createMany({ data: c.map((p) => ({ id: p.id, accountType: 'PLAYER' as const, status: 'ACTIVE' as const, loginId: p.loginId, passwordHash: hash })) });
    await db.accountRole.createMany({ data: c.map((p) => ({ accountId: p.id, roleCode: 'PLAYER' })) });
    await db.playerProfile.createMany({ data: c.map((p, i) => ({ accountId: p.id, learningAge: 6 + (i % 5), consentState: 'GRANTED' as const, guardianState: 'LINKED' as const })) });
  }
  // 부모 i ↔ 플레이어 2i, 2i+1
  const links = parents.flatMap((p, i) => [players[2 * i], players[2 * i + 1]].filter(Boolean).map((k) => ({ id: randomUUID(), parentAccountId: p.id, playerAccountId: k!.id })));
  for (const c of chunk(links, 500)) {
    await db.parentChildLink.createMany({ data: c.map((l) => ({ ...l, status: 'ACTIVE' as const, method: 'PARENT_CREATED' as const, activatedAt: now })) });
    await db.parentalConsent.createMany({
      data: c.map((l) => ({
        parentAccountId: l.parentAccountId,
        playerAccountId: l.playerAccountId,
        linkId: l.id,
        documentVersion: 'load',
        items: ['ACCOUNT_CREATE'],
        purpose: 'load test',
        verificationMethod: 'MOCK',
        verificationResult: 'VERIFIED',
        isMock: true,
        environment: 'TEST',
        status: 'GRANTED' as const,
        grantedAt: now,
      })),
    });
  }
  console.log(JSON.stringify({ parents: PARENTS, players: PLAYERS, links: links.length, ms: Date.now() - t0 }));
} finally {
  await db.$disconnect();
}
