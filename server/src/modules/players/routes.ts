/** 플레이어 API. 본인 데이터만 (경로에 다른 계정 ID 를 받는 API 가 없다) */
import type { FastifyInstance } from 'fastify';
import { playerUpdateSchema } from '@brainpark/shared-contracts';
import type { AppContext } from '../../context.ts';
import { err } from '../../common/errors.ts';
import { ok, parse } from '../../common/http.ts';
import { authenticate, need } from '../../middleware/auth.ts';
import { issueLinkCode } from '../parents/linking.ts';
import { securityEvent } from '../audit.ts';

/** 보호자 동의가 필요한 기능: 활성 계정 + 동의 GRANTED 일 때만 (동의 철회·미완료 계정 차단) */
export async function requireConsent(ctx: AppContext, accountId: string) {
  const p = await ctx.db.playerProfile.findUnique({ where: { accountId }, include: { account: true } });
  if (!p || p.account.status !== 'ACTIVE') throw err('CONSENT_REQUIRED');
  // deferred(개발·시험): 활성 계정이면 동의 전이라도 허용. 운영은 설정에서 required 만 허용된다
  if (p.consentState !== 'GRANTED' && ctx.config.GUARDIAN_CONSENT_MODE !== 'deferred') throw err('CONSENT_REQUIRED');
  return p;
}

export function registerPlayerRoutes(app: FastifyInstance, ctx: AppContext) {
  const pre = { preHandler: authenticate(ctx, 'user') };

  app.get('/players/me', pre, async (req, reply) => {
    const a = need(req, 'self.read');
    if (a.accountType !== 'PLAYER') throw err('FORBIDDEN');
    const acc = await ctx.db.account.findUniqueOrThrow({ where: { id: a.accountId }, include: { playerProfile: true } });
    const p = acc.playerProfile!;
    return ok(req, reply, {
      accountId: acc.id,
      loginId: acc.loginId,
      status: acc.status,
      learningAge: p.learningAge,
      guardianState: p.guardianState,
      consentState: p.consentState,
      restricted: acc.status !== 'ACTIVE' || (p.consentState !== 'GRANTED' && ctx.config.GUARDIAN_CONSENT_MODE !== 'deferred'),
      guardianMode: ctx.config.GUARDIAN_CONSENT_MODE,
      createdAt: acc.createdAt,
      lastLoginAt: acc.lastLoginAt,
    });
  });

  // 학습 연령 수정: 보호자 동의가 끝난 계정만
  app.patch('/players/me', pre, async (req, reply) => {
    const a = need(req, 'self.update');
    if (a.accountType !== 'PLAYER') throw err('FORBIDDEN');
    const body = parse(playerUpdateSchema, req.body);
    await requireConsent(ctx, a.accountId);
    const p = await ctx.db.playerProfile.update({ where: { accountId: a.accountId }, data: { learningAge: body.learningAge } });
    return ok(req, reply, { learningAge: p.learningAge });
  });

  // 보호자 연결 코드 발급 (10분, 마지막 코드만 유효). 코드는 이 응답에서 한 번만 보여 준다
  app.post('/players/me/link-code', pre, async (req, reply) => {
    const a = need(req, 'player.link.request');
    const active = await ctx.db.parentChildLink.findFirst({ where: { playerAccountId: a.accountId, status: 'ACTIVE' } });
    if (active) throw err('CONFLICT', '이미 보호자와 연결되어 있습니다.');
    const out = await ctx.db.$transaction((tx) => issueLinkCode(ctx, tx, a.accountId));
    await securityEvent(ctx.db, req, 'LINK_CODE_ISSUED', a.accountId);
    return ok(req, reply, { linkCode: out.code, expiresAt: out.expiresAt }, 201);
  });
}
