/**
 * 관리자 계정 안전 초기화 CLI (지침 5.4)
 *   ADMIN_BOOTSTRAP_ENABLED=true npm run admin:create -- --login-id ops-root --roles SUPER_ADMIN [--test] --reason "최초 관리자"
 * - 기본 관리자 비밀번호는 소스에 없다: 실행할 때마다 무작위 초기 비밀번호 + MFA(TOTP) 비밀값을 만들어 이 터미널에 한 번만 출력
 * - ADMIN_BOOTSTRAP_ENABLED=true 일 때만 동작. PRODUCTION 에서는 SUPER_ADMIN 이 이미 있으면 거부 (그 뒤로는 관리자 API 로 생성·감사 기록)
 * - 감사 로그에 ADMIN_BOOTSTRAP 을 남긴다 (비밀번호·MFA 비밀값은 남기지 않음)
 */
import { existsSync } from 'node:fs';
import { ADMIN_ROLES, loginIdSchema, type AdminRole } from '@brainpark/shared-contracts';
import { loadConfig } from '../config/env.ts';
import { createDb } from '../db.ts';
import { createAdminAccount } from '../modules/admin/service.ts';
import { createMailer } from '../modules/notify/email.ts';
import { UnavailableConsentVerifier } from '../modules/parents/consent-provider.ts';

if (existsSync('.env') && process.env.APP_ENV !== 'PRODUCTION') process.loadEnvFile('.env');

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const bootstrapEnv = process.env.ADMIN_BOOTSTRAP_ENABLED === 'true';
// 운영 서버 설정 검증은 ADMIN_BOOTSTRAP_ENABLED=false 를 요구하므로, CLI 는 그 항목만 빼고 검증한다
const config = loadConfig({ ...process.env, ADMIN_BOOTSTRAP_ENABLED: 'false' });
if (!bootstrapEnv) {
  console.error('거부: ADMIN_BOOTSTRAP_ENABLED=true 로 실행할 때만 관리자 초기화를 할 수 있습니다.');
  process.exit(2);
}
const loginId = loginIdSchema.parse(arg('--login-id') ?? '').toLowerCase();
const roles = (arg('--roles') ?? 'SUPER_ADMIN').split(',').map((s) => s.trim()) as AdminRole[];
if (!roles.every((r) => (ADMIN_ROLES as readonly string[]).includes(r))) {
  console.error(`거부: 역할은 ${ADMIN_ROLES.join(', ')} 중에서`);
  process.exit(2);
}
const reason = arg('--reason') ?? 'bootstrap';
const isTest = process.argv.includes('--test');
if (config.isProduction && isTest) {
  console.error('거부: 운영 환경에 테스트 관리자 계정을 만들 수 없습니다.');
  process.exit(2);
}

const db = createDb(config.DATABASE_URL, 2);
try {
  if (config.isProduction) {
    const supers = await db.accountRole.count({ where: { roleCode: 'SUPER_ADMIN' } });
    if (supers > 0) {
      console.error('거부: 운영 환경에 최고 관리자가 이미 있습니다. 추가 관리자는 관리자 API(감사 기록)로 만드세요.');
      process.exit(2);
    }
  }
  const ctx = { config, db, mailer: createMailer('none', ''), consent: new UnavailableConsentVerifier(), now: () => new Date() };
  const n = await db.$transaction(async (tx) => {
    const created = await createAdminAccount(ctx, tx, { loginId, roles, isTestAccount: isTest, createdBy: null });
    await tx.adminAuditLog.create({
      data: { adminAccountId: created.accountId, adminRoles: roles, action: 'ADMIN_BOOTSTRAP', targetType: 'account', targetId: created.accountId, reason, after: { roles, isTestAccount: isTest, via: 'cli' }, success: true },
    });
    return created;
  });
  // 비밀값은 이 터미널에만 한 번 출력 (로그 파일·Git 에 남기지 말 것)
  process.stdout.write(
    [
      '관리자 계정을 만들었습니다. 아래 값은 다시 볼 수 없습니다.',
      `  계정 ID     : ${n.accountId}`,
      `  로그인 ID   : ${n.loginId}`,
      `  역할        : ${roles.join(', ')}${isTest ? ' (테스트 계정)' : ''}`,
      `  초기 비밀번호: ${n.initialPassword}`,
      `  MFA 등록    : ${n.otpauthUri}`,
      '',
    ].join('\n'),
  );
} catch (e) {
  console.error('실패:', (e as Error).message.split('\n')[0]);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
