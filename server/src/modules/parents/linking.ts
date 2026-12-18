/**
 * 부모·자녀 연결 (지침 9)
 * 방식 A: 부모가 자녀 계정 생성 (보호자 확인·동의 → 활성)       → createChildByParent
 * 방식 B: 기존 플레이어 연결
 *   ① 플레이어가 일회용 연결 코드 발급 (10분, 해시만 저장)         → issueLinkCode
 *   ② 부모가 코드 입력 → 연결 요청 PENDING (코드는 이때 소모)      → requestLink
 *   ③ 부모가 보호자 확인·동의 → 연결 ACTIVE, 플레이어 활성         → confirmLink
 * 코드만 알아서는 자녀 정보를 볼 수 없다: ③(보호자 확인)을 통과해 ACTIVE 가 되기 전에는 자녀 정보 응답이 없다.
 * 보호자 동의(parental_consents)는 연결 상태와 따로 기록한다.
 */
import type { FastifyRequest } from 'fastify';
import type { ConsentInput } from '@brainpark/shared-contracts';
import type { AppContext } from '../../context.ts';
import type { Tx } from '../../db.ts';
import { err } from '../../common/errors.ts';
import { hmacHex, humanCode, normalizeCode } from '../../security/crypto.ts';
import { securityEvent } from '../audit.ts';

export const LINK_CODE_TTL_MS = 10 * 60_000;
export const LINK_PENDING_TTL_MS = 24 * 60 * 60_000;
export const LINK_CODE_FAIL_LIMIT = 5; // 부모 1명당 15분에 잘못된 코드 5번 → 잠시 차단
export const LINK_CODE_FAIL_WINDOW_MS = 15 * 60_000;
export const LINK_CODE_ISSUE_LIMIT = 5; // 플레이어 1명당 1시간에 5개
const CONSENT_PURPOSE = '어린이 계정 생성 및 학습·게임 기록 저장 (동의 문서 본문은 운영 출시 전 법률 검토)';

const codeHash = (ctx: AppContext, code: string) => hmacHex(ctx.config.TOKEN_HASH_SECRET, 'link:' + normalizeCode(code));

export async function issueLinkCode(ctx: AppContext, tx: Tx, playerAccountId: string) {
  const now = ctx.now();
  const recent = await tx.linkCode.count({ where: { playerAccountId, createdAt: { gt: new Date(now.getTime() - 60 * 60_000) } } });
  if (recent >= LINK_CODE_ISSUE_LIMIT) throw err('RATE_LIMITED');
  // 이전에 발급한 미사용 코드는 즉시 만료 (마지막 코드 하나만 유효)
  await tx.linkCode.updateMany({ where: { playerAccountId, consumedAt: null, expiresAt: { gt: now } }, data: { expiresAt: now } });
  const code = humanCode(8);
  const expiresAt = new Date(now.getTime() + LINK_CODE_TTL_MS);
  await tx.linkCode.create({ data: { playerAccountId, codeHash: codeHash(ctx, code), expiresAt, createdAt: now } });
  return { code, expiresAt };
}

/** 보호자 확인(확인 수단 호출)은 DB 트랜잭션 밖에서 먼저 한다 */
export async function verifyGuardian(ctx: AppContext, parentAccountId: string, playerAccountId: string, consent: ConsentInput) {
  const v = await ctx.consent.verify({ ...consent.verification, parentAccountId, playerAccountId });
  if (v.isMock && ctx.config.isProduction) throw err('NOT_AVAILABLE_IN_ENVIRONMENT');
  if (!v.ok) throw err('GUARDIAN_NOT_VERIFIED');
  return v;
}

export async function recordConsent(
  ctx: AppContext,
  tx: Tx,
  o: { parentAccountId: string; playerAccountId: string; linkId: string; consent: ConsentInput; verification: { method: string; reference: string | null; isMock: boolean } },
) {
  const now = ctx.now();
  await tx.parentalConsent.create({
    data: {
      parentAccountId: o.parentAccountId,
      playerAccountId: o.playerAccountId,
      linkId: o.linkId,
      documentVersion: o.consent.documentVersion,
      items: [...new Set(o.consent.items)],
      purpose: CONSENT_PURPOSE,
      verificationMethod: o.verification.method,
      verificationRef: o.verification.reference,
      verificationResult: 'VERIFIED',
      isMock: o.verification.isMock,
      environment: ctx.config.APP_ENV,
      status: 'GRANTED',
      grantedAt: now,
    },
  });
  await tx.parentProfile.update({
    where: { accountId: o.parentAccountId },
    data: { guardianVerification: 'VERIFIED', guardianVerifiedAt: now, guardianVerificationMeth: o.verification.method },
  });
  await tx.playerProfile.update({ where: { accountId: o.playerAccountId }, data: { consentState: 'GRANTED', guardianState: 'LINKED' } });
  await tx.account.updateMany({ where: { id: o.playerAccountId, status: 'PENDING_CONSENT' }, data: { status: 'ACTIVE', version: { increment: 1 } } });
}

/** 부모 회원은 이메일 인증을 마친 활성 계정이어야 자녀를 연결할 수 있다 */
export async function assertParentReady(ctx: AppContext, parentAccountId: string) {
  const p = await ctx.db.account.findUnique({ where: { id: parentAccountId }, include: { parentProfile: true } });
  if (!p || p.accountType !== 'PARENT') throw err('FORBIDDEN');
  if (p.status !== 'ACTIVE' || !p.parentProfile?.emailVerifiedAt) throw err('EMAIL_NOT_VERIFIED');
  return p;
}

export async function requestLink(ctx: AppContext, req: FastifyRequest, parentAccountId: string, rawCode: string) {
  const now = ctx.now();
  await assertParentReady(ctx, parentAccountId);
  const fails = await ctx.db.accountSecurityEvent.count({
    where: { accountId: parentAccountId, type: 'LINK_CODE_FAILED', createdAt: { gt: new Date(now.getTime() - LINK_CODE_FAIL_WINDOW_MS) } },
  });
  if (fails >= LINK_CODE_FAIL_LIMIT) throw err('RATE_LIMITED');
  const fail = async (why: string) => {
    await securityEvent(ctx.db, req, 'LINK_CODE_FAILED', parentAccountId, { why });
    return err('TOKEN_INVALID', '연결 코드가 올바르지 않거나 만료되었습니다.');
  };
  const code = normalizeCode(rawCode);
  if (!/^[A-Z0-9]{6,12}$/.test(code)) throw await fail('format');
  const lc = await ctx.db.linkCode.findUnique({ where: { codeHash: codeHash(ctx, code) } });
  if (!lc) throw await fail('unknown');
  if (lc.consumedAt) throw await fail('used');
  if (lc.expiresAt <= now) throw await fail('expired');
  const player = await ctx.db.account.findUnique({ where: { id: lc.playerAccountId } });
  if (!player || player.accountType !== 'PLAYER' || player.status === 'SUSPENDED' || player.status === 'DELETED') throw await fail('player');
  const activeGuardian = await ctx.db.parentChildLink.findFirst({ where: { playerAccountId: player.id, status: 'ACTIVE' } });
  if (activeGuardian) {
    // 이미 다른(또는 같은) 보호자와 연결된 자녀: 코드를 알아도 새 연결 불가 (자녀 탈취 방지). 공동 보호자는 후속 단계
    await securityEvent(ctx.db, req, 'LINK_BLOCKED_ALREADY_LINKED', parentAccountId, {});
    throw err('CONFLICT', '이미 보호자와 연결된 계정입니다.');
  }
  return ctx.db.$transaction(async (tx) => {
    const claimed = await tx.linkCode.updateMany({ where: { id: lc.id, consumedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now, consumedByParentId: parentAccountId } });
    if (claimed.count !== 1) throw err('TOKEN_INVALID', '연결 코드가 올바르지 않거나 만료되었습니다.');
    // 같은 쌍의 예전 PENDING 은 만료 처리 후 새로 만든다
    await tx.parentChildLink.updateMany({
      where: { parentAccountId, playerAccountId: player.id, status: 'PENDING' },
      data: { status: 'EXPIRED', version: { increment: 1 } },
    });
    const link = await tx.parentChildLink.create({
      data: { parentAccountId, playerAccountId: player.id, status: 'PENDING', method: 'LINK_CODE', expiresAt: new Date(now.getTime() + LINK_PENDING_TTL_MS), requestedAt: now },
    });
    await securityEvent(tx, req, 'LINK_REQUESTED', parentAccountId, { linkId: link.id });
    await tx.playerProfile.update({ where: { accountId: player.id }, data: { guardianState: 'PENDING' } });
    // 자녀 정보는 돌려주지 않는다: 보호자 확인 전
    return { linkId: link.id, status: link.status, expiresAt: link.expiresAt, next: 'POST /api/v1/parents/children/link-confirm (보호자 확인·동의)' };
  });
}

export async function confirmLink(ctx: AppContext, req: FastifyRequest, parentAccountId: string, linkId: string, consent: ConsentInput) {
  const now = ctx.now();
  await assertParentReady(ctx, parentAccountId);
  const link = await ctx.db.parentChildLink.findFirst({ where: { id: linkId, parentAccountId } });
  if (!link) throw err('NOT_FOUND');
  if (link.status !== 'PENDING') throw err('CONFLICT');
  if (link.expiresAt && link.expiresAt <= now) {
    await ctx.db.parentChildLink.updateMany({ where: { id: link.id, status: 'PENDING' }, data: { status: 'EXPIRED', version: { increment: 1 } } });
    throw err('TOKEN_INVALID', '연결 요청이 만료되었습니다.');
  }
  const v = await verifyGuardian(ctx, parentAccountId, link.playerAccountId, consent);
  try {
    return await ctx.db.$transaction(async (tx) => {
      // 동시 승인 요청: PENDING → ACTIVE 조건부 갱신이 한 번만 성공한다 (+ DB 부분 UNIQUE: 자녀당 ACTIVE 1개)
      const upd = await tx.parentChildLink.updateMany({
        where: { id: link.id, status: 'PENDING' },
        data: { status: 'ACTIVE', activatedAt: now, expiresAt: null, version: { increment: 1 } },
      });
      if (upd.count !== 1) throw err('CONFLICT');
      await recordConsent(ctx, tx, { parentAccountId, playerAccountId: link.playerAccountId, linkId: link.id, consent, verification: v });
      await securityEvent(tx, req, 'LINK_ACTIVATED', parentAccountId, { linkId: link.id, consentMock: v.isMock });
      return { linkId: link.id, status: 'ACTIVE' as const, childAccountId: link.playerAccountId, consentMock: v.isMock };
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw err('CONFLICT');
    throw e;
  }
}

/** 활성 연결된 자녀만 (소유권 검증). 없으면 NOT_FOUND (다른 가정 자녀의 존재 여부도 알려 주지 않음) */
export async function activeLinkOrThrow(ctx: AppContext, parentAccountId: string, playerAccountId: string) {
  const link = await ctx.db.parentChildLink.findFirst({ where: { parentAccountId, playerAccountId, status: 'ACTIVE' } });
  if (!link) throw err('NOT_FOUND');
  return link;
}

export function isUniqueViolation(e: unknown): boolean {
  const any = e as { code?: string; cause?: { code?: string; originalCode?: string }; meta?: { driverAdapterError?: { cause?: { originalCode?: string } } } };
  return (
    any?.code === 'P2002' ||
    any?.cause?.code === '23505' ||
    any?.cause?.originalCode === '23505' ||
    any?.meta?.driverAdapterError?.cause?.originalCode === '23505'
  );
}
