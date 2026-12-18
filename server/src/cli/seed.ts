/**
 * 개발용 예시 데이터 (LOCAL·TEST 전용). 운영·스테이징에서는 실행 거부.
 * 부모 2명(인증 완료), 각 부모의 자녀 계정(Mock 보호자 확인), 혼자 가입한 플레이어 1명을 만든다.
 * 비밀번호는 실행할 때마다 무작위로 만들어 이 터미널에만 출력한다.
 */
import { existsSync } from 'node:fs';
import { loadConfig } from '../config/env.ts';
import { createDb } from '../db.ts';
import { hashPassword } from '../security/password.ts';
import { randomToken } from '../security/crypto.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const config = loadConfig();
if (config.APP_ENV !== 'LOCAL' && config.APP_ENV !== 'TEST') {
  console.error(`거부: 예시 데이터는 LOCAL·TEST 에서만 (현재 ${config.APP_ENV})`);
  process.exit(2);
}
const db = createDb(config.DATABASE_URL, 2);
const pw = 'Seed-' + randomToken(9);
const hash = await hashPassword(pw);
const tag = Date.now().toString(36);
const out: string[] = [];
try {
  for (const n of [1, 2]) {
    const email = `seed-parent${n}-${tag}@example.test`;
    await db.$transaction(async (tx) => {
      const p = await tx.account.create({ data: { accountType: 'PARENT', status: 'ACTIVE', email, passwordHash: hash } });
      await tx.accountRole.create({ data: { accountId: p.id, roleCode: 'PARENT' } });
      await tx.parentProfile.create({ data: { accountId: p.id, emailVerifiedAt: new Date(), guardianVerification: 'VERIFIED', guardianVerifiedAt: new Date(), guardianVerificationMeth: 'MOCK' } });
      const loginId = `seedkid${n}${tag}`.slice(0, 20);
      const c = await tx.account.create({ data: { accountType: 'PLAYER', status: 'ACTIVE', loginId, passwordHash: hash } });
      await tx.accountRole.create({ data: { accountId: c.id, roleCode: 'PLAYER' } });
      await tx.playerProfile.create({ data: { accountId: c.id, learningAge: 6 + n, consentState: 'GRANTED', guardianState: 'LINKED' } });
      const link = await tx.parentChildLink.create({ data: { parentAccountId: p.id, playerAccountId: c.id, status: 'ACTIVE', method: 'PARENT_CREATED', activatedAt: new Date() } });
      await tx.parentalConsent.create({
        data: {
          parentAccountId: p.id,
          playerAccountId: c.id,
          linkId: link.id,
          documentVersion: 'seed',
          items: ['ACCOUNT_CREATE', 'LEARNING_RECORD', 'GAME_PROGRESS'],
          purpose: 'seed',
          verificationMethod: 'MOCK',
          verificationResult: 'VERIFIED',
          isMock: true,
          environment: config.APP_ENV,
          status: 'GRANTED',
          grantedAt: new Date(),
        },
      });
      out.push(`부모 ${email} / 자녀 ${loginId}`);
    });
  }
  const solo = `seedsolo${tag}`.slice(0, 20);
  await db.$transaction(async (tx) => {
    const c = await tx.account.create({ data: { accountType: 'PLAYER', status: 'PENDING_CONSENT', loginId: solo, passwordHash: hash } });
    await tx.accountRole.create({ data: { accountId: c.id, roleCode: 'PLAYER' } });
    await tx.playerProfile.create({ data: { accountId: c.id, learningAge: 6 } });
  });
  out.push(`보호자 동의 전 플레이어 ${solo}`);
  console.log(['예시 데이터를 만들었습니다 (모든 계정 같은 비밀번호, 이 터미널에만 표시):', `  비밀번호: ${pw}`, ...out.map((s) => '  ' + s)].join('\n'));
} finally {
  await db.$disconnect();
}
