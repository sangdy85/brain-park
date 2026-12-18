/** 관리자 계정 생성 (CLI 초기화·최고 관리자 API 공용). 공개 회원가입 경로는 없다 */
import type { AdminRole } from '@brainpark/shared-contracts';
import type { AppContext } from '../../context.ts';
import type { Tx } from '../../db.ts';
import { encrypt, randomToken } from '../../security/crypto.ts';
import { hashPassword } from '../../security/password.ts';
import { newTotpSecret, otpauthUri } from '../../security/totp.ts';

export interface NewAdmin {
  accountId: string;
  loginId: string;
  /** 한 번만 보여 주는 초기 비밀번호 (첫 로그인 뒤 변경 권장). 저장·로그 금지 */
  initialPassword: string;
  /** 한 번만 보여 주는 MFA 등록 정보 */
  totpSecret: string;
  otpauthUri: string;
}

/** MFA 비밀값을 만들어 암호화 저장하고, 등록 완료 상태로 만든다 (MFA 없는 관리자는 만들 수 없음) */
export async function createAdminAccount(
  ctx: AppContext,
  tx: Tx,
  o: { loginId: string; roles: readonly AdminRole[]; isTestAccount: boolean; createdBy: string | null },
): Promise<NewAdmin> {
  const initialPassword = randomToken(18); // 24자, 144비트
  const hash = await hashPassword(initialPassword);
  const secret = newTotpSecret();
  const now = ctx.now();
  const a = await tx.account.create({
    data: { accountType: 'ADMIN', status: 'ACTIVE', loginId: o.loginId, passwordHash: hash, createdAt: now, passwordChangedAt: now },
  });
  await tx.adminProfile.create({
    data: {
      accountId: a.id,
      mfaSecretEnc: encrypt(ctx.config.MFA_ENCRYPTION_KEY, secret),
      mfaEnabledAt: now,
      isTestAccount: o.isTestAccount,
      createdBy: o.createdBy,
    },
  });
  for (const r of new Set(o.roles)) await tx.accountRole.create({ data: { accountId: a.id, roleCode: r, grantedBy: o.createdBy } });
  return { accountId: a.id, loginId: o.loginId, initialPassword, totpSecret: secret, otpauthUri: otpauthUri(o.loginId, secret) };
}
