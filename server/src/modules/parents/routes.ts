/**
 * 부모 회원 API. 자녀 데이터는 "활성(ACTIVE) 연결 + 본인이 그 연결의 부모"일 때만 (activeLinkOrThrow).
 * 다른 가정 자녀·해제된 연결·대기 중 연결은 모두 NOT_FOUND (존재 여부도 알려 주지 않음).
 */
import type { FastifyInstance } from 'fastify';
import { childPasswordResetSchema, childUpdateSchema, linkConfirmSchema, linkRequestSchema } from '@brainpark/shared-contracts';
import type { AppContext } from '../../context.ts';
import type { Tx } from '../../db.ts';
import { err } from '../../common/errors.ts';
import { ok, parse, uuidParam } from '../../common/http.ts';
import { authenticate, need } from '../../middleware/auth.ts';
import { hashPassword } from '../../security/password.ts';
import { securityEvent } from '../audit.ts';
import { policyOrThrow } from '../auth/routes.ts';
import { revokeAllSessions } from '../auth/sessions.ts';
import { activeLinkOrThrow, assertParentReady, confirmLink, requestLink } from './linking.ts';

/** 동의 철회: 동의 기록은 지우지 않고 WITHDRAWN 으로, 플레이어는 제한 상태(PENDING_CONSENT)로 */
async function withdrawConsent(tx: Tx, parentAccountId: string, playerAccountId: string, at: Date) {
  await tx.parentalConsent.updateMany({ where: { parentAccountId, playerAccountId, status: 'GRANTED' }, data: { status: 'WITHDRAWN', withdrawnAt: at } });
  await tx.playerProfile.update({ where: { accountId: playerAccountId }, data: { consentState: 'WITHDRAWN' } });
  await tx.account.updateMany({ where: { id: playerAccountId, status: 'ACTIVE' }, data: { status: 'PENDING_CONSENT', version: { increment: 1 } } });
}

export function registerParentRoutes(app: FastifyInstance, ctx: AppContext) {
  const pre = { preHandler: authenticate(ctx, 'user') };
  const parentOnly = (req: Parameters<typeof need>[0], perm: string) => {
    const a = need(req, perm);
    if (a.accountType !== 'PARENT') throw err('FORBIDDEN');
    return a;
  };

  app.get('/parents/me', pre, async (req, reply) => {
    const a = parentOnly(req, 'self.read');
    const acc = await ctx.db.account.findUniqueOrThrow({ where: { id: a.accountId }, include: { parentProfile: true } });
    const children = await ctx.db.parentChildLink.count({ where: { parentAccountId: a.accountId, status: 'ACTIVE' } });
    return ok(req, reply, {
      accountId: acc.id,
      email: acc.email,
      status: acc.status,
      emailVerified: !!acc.parentProfile?.emailVerifiedAt,
      guardianVerification: acc.parentProfile?.guardianVerification,
      linkedChildren: children,
      createdAt: acc.createdAt,
      lastLoginAt: acc.lastLoginAt,
    });
  });

  app.get('/parents/children', pre, async (req, reply) => {
    const a = parentOnly(req, 'parent.children.read');
    const links = await ctx.db.parentChildLink.findMany({
      where: { parentAccountId: a.accountId, status: 'ACTIVE' },
      include: { player: { include: { playerProfile: true } } },
      orderBy: { activatedAt: 'asc' },
    });
    const pending = await ctx.db.parentChildLink.findMany({
      where: { parentAccountId: a.accountId, status: 'PENDING', expiresAt: { gt: ctx.now() } },
      select: { id: true, requestedAt: true, expiresAt: true },
    });
    return ok(req, reply, {
      children: links.map((l) => ({
        accountId: l.playerAccountId,
        loginId: l.player.loginId,
        status: l.player.status,
        learningAge: l.player.playerProfile?.learningAge,
        consentState: l.player.playerProfile?.consentState,
        linkId: l.id,
        linkedAt: l.activatedAt,
        method: l.method,
      })),
      // 보호자 확인 전 요청: 자녀 정보 없이 요청 번호만
      pendingLinks: pending.map((p) => ({ linkId: p.id, requestedAt: p.requestedAt, expiresAt: p.expiresAt })),
    });
  });

  app.get('/parents/children/:id', pre, async (req, reply) => {
    const a = parentOnly(req, 'parent.children.read');
    const childId = uuidParam(req);
    const link = await activeLinkOrThrow(ctx, a.accountId, childId);
    const c = await ctx.db.account.findUniqueOrThrow({ where: { id: childId }, include: { playerProfile: true } });
    return ok(req, reply, {
      accountId: c.id,
      loginId: c.loginId,
      status: c.status,
      learningAge: c.playerProfile?.learningAge,
      consentState: c.playerProfile?.consentState,
      linkId: link.id,
      linkedAt: link.activatedAt,
      lastLoginAt: c.lastLoginAt,
    });
  });

  app.patch('/parents/children/:id', pre, async (req, reply) => {
    const a = parentOnly(req, 'parent.children.manage');
    const childId = uuidParam(req);
    const body = parse(childUpdateSchema, req.body);
    await activeLinkOrThrow(ctx, a.accountId, childId);
    const p = await ctx.db.playerProfile.update({ where: { accountId: childId }, data: { learningAge: body.learningAge } });
    await securityEvent(ctx.db, req, 'CHILD_PROFILE_UPDATED', childId, { byParent: a.accountId, fields: ['learningAge'] });
    return ok(req, reply, { accountId: childId, learningAge: p.learningAge });
  });

  app.post('/parents/children/link-request', pre, async (req, reply) => {
    const a = parentOnly(req, 'parent.children.link');
    const body = parse(linkRequestSchema, req.body);
    return ok(req, reply, await requestLink(ctx, req, a.accountId, body.code), 201);
  });

  app.post('/parents/children/link-confirm', pre, async (req, reply) => {
    const a = parentOnly(req, 'parent.children.link');
    const body = parse(linkConfirmSchema, req.body);
    return ok(req, reply, await confirmLink(ctx, req, a.accountId, body.linkId, body.consent));
  });

  // 연결 해제: 연결 REVOKED + 이 보호자의 동의 철회 → 자녀는 새 보호자 동의 전까지 제한 상태
  app.delete('/parents/children/:id', pre, async (req, reply) => {
    const a = parentOnly(req, 'parent.children.manage');
    const childId = uuidParam(req);
    const link = await activeLinkOrThrow(ctx, a.accountId, childId);
    const now = ctx.now();
    await ctx.db.$transaction(async (tx) => {
      const c = await tx.parentChildLink.updateMany({
        where: { id: link.id, status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: now, revokedBy: a.accountId, version: { increment: 1 } },
      });
      if (c.count !== 1) throw err('CONFLICT');
      await withdrawConsent(tx, a.accountId, childId, now);
      await tx.playerProfile.update({ where: { accountId: childId }, data: { guardianState: 'NONE' } });
      await securityEvent(tx, req, 'LINK_REVOKED', a.accountId, { linkId: link.id });
    });
    return ok(req, reply, { linkId: link.id, status: 'REVOKED' });
  });

  app.post('/parents/children/:id/consent/withdraw', pre, async (req, reply) => {
    const a = parentOnly(req, 'parent.children.manage');
    const childId = uuidParam(req);
    await activeLinkOrThrow(ctx, a.accountId, childId);
    const now = ctx.now();
    await ctx.db.$transaction(async (tx) => {
      await withdrawConsent(tx, a.accountId, childId, now);
      await securityEvent(tx, req, 'CONSENT_WITHDRAWN', a.accountId, { playerAccountId: childId });
    });
    return ok(req, reply, { accountId: childId, consentState: 'WITHDRAWN' });
  });

  // 자녀 비밀번호 초기화 (플레이어 계정 복구는 연결된 보호자를 통해서만)
  app.post('/parents/children/:id/password-reset', pre, async (req, reply) => {
    const a = parentOnly(req, 'parent.children.manage');
    const childId = uuidParam(req);
    const body = parse(childPasswordResetSchema, req.body);
    await assertParentReady(ctx, a.accountId);
    await activeLinkOrThrow(ctx, a.accountId, childId);
    const child = await ctx.db.account.findUniqueOrThrow({ where: { id: childId } });
    policyOrThrow(body.newPassword, ctx.config.PLAYER_PASSWORD_MIN, child.loginId ?? undefined);
    const hash = await hashPassword(body.newPassword);
    const now = ctx.now();
    await ctx.db.$transaction(async (tx) => {
      await tx.account.update({ where: { id: childId }, data: { passwordHash: hash, passwordChangedAt: now, failedLoginCount: 0, lockedUntil: null, version: { increment: 1 } } });
      await revokeAllSessions(tx, childId, 'PASSWORD_RESET_BY_GUARDIAN', now);
      await securityEvent(tx, req, 'PASSWORD_RESET_BY_GUARDIAN', childId, { byParent: a.accountId });
    });
    return ok(req, reply, { accountId: childId, reset: true });
  });
}
