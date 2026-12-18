/**
 * 관리자 API (지침 5.4·8.3·15). 관리자 전용 로그인 경로 + 비밀번호 + MFA(TOTP).
 * - 관리자 세션 쿠키는 /api/v1/admin 경로에만 붙는다 (bp_admin_sid). 일반 사용자 세션으로는 이 경로를 쓸 수 없다
 * - 권한 부족·환경 차단도 감사 로그(success=false)에 남긴다
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { adminCreateSchema, adminLoginSchema, adminReasonSchema, devGrantSchema, mfaVerifySchema } from '@brainpark/shared-contracts';
import type { AppContext } from '../../context.ts';
import { err } from '../../common/errors.ts';
import { ok, parse, uuidParam } from '../../common/http.ts';
import { authenticate, requireAuth } from '../../middleware/auth.ts';
import { decrypt, randomToken } from '../../security/crypto.ts';
import { verifyTotp } from '../../security/totp.ts';
import { adminAudit, securityEvent } from '../audit.ts';
import { checkCredentials, clearCookie, normLoginId, sessionBody, setSessionCookie } from '../auth/routes.ts';
import { COOKIE_ADMIN, SESSION_POLICY, csrfFor, issueSession, revokeAllSessions, revokeSession, tokenHash } from '../auth/sessions.ts';
import { isUniqueViolation } from '../parents/linking.ts';
import { createAdminAccount } from './service.ts';

const ADMIN_PATH = '/api/v1/admin';
const MFA_FAIL_LIMIT = 5;

export function registerAdminRoutes(app: FastifyInstance, ctx: AppContext) {
  const strict = { config: { rateLimit: { max: ctx.config.RATE_LIMIT_AUTH_PER_MIN, timeWindow: '1 minute' } } };
  const pre = { preHandler: authenticate(ctx, 'admin') };

  async function needAdmin(req: FastifyRequest, perm: string, action: string, target?: { type: string; id: string }) {
    const a = requireAuth(req);
    if (!a.permissions.has(perm)) {
      await adminAudit(ctx.db, req, { action, targetType: target?.type, targetId: target?.id, success: false, after: { denied: perm } });
      throw err('FORBIDDEN');
    }
    return a;
  }

  app.post('/admin/auth/login', strict, async (req, reply) => {
    const body = parse(adminLoginSchema, req.body);
    const a = await checkCredentials(ctx, req, { loginId: normLoginId(body.loginId) }, 'ADMIN', body.password);
    const prof = await ctx.db.adminProfile.findUnique({ where: { accountId: a.id } });
    if (!prof?.mfaSecretEnc || !prof.mfaEnabledAt) {
      // MFA 미설정 관리자는 어떤 환경에서도 로그인 불가 (운영 지침: MFA 없는 관리자 접근 금지)
      await securityEvent(ctx.db, req, 'ADMIN_LOGIN_NO_MFA', a.id);
      throw err('MFA_REQUIRED');
    }
    const s = await issueSession(ctx, ctx.db, { accountId: a.id, client: body.client, admin: true, mfaPending: true, userAgent: req.headers['user-agent'], ipHash: req.ipHash });
    if (body.client === 'web') setSessionCookie(ctx, reply, COOKIE_ADMIN, ADMIN_PATH, s);
    await securityEvent(ctx.db, req, 'ADMIN_PASSWORD_OK', a.id);
    return ok(req, reply, { mfaRequired: true, ...(body.client === 'mobile' ? { mfaToken: s.token } : { csrfToken: s.csrfToken }), expiresAt: s.expiresAt });
  });

  app.post('/admin/auth/mfa/verify', { ...strict, preHandler: authenticate(ctx, 'admin', { allowMfaPending: true }) }, async (req, reply) => {
    const a = requireAuth(req);
    if (!a.mfaPending) throw err('CONFLICT');
    const body = parse(mfaVerifySchema, req.body);
    const now = ctx.now();
    const prof = await ctx.db.adminProfile.findUniqueOrThrow({ where: { accountId: a.accountId } });
    const step = verifyTotp(decrypt(ctx.config.MFA_ENCRYPTION_KEY, prof.mfaSecretEnc!), body.code, now.getTime());
    if (step === null || (prof.mfaLastStep !== null && step <= prof.mfaLastStep)) {
      await securityEvent(ctx.db, req, 'ADMIN_MFA_FAILED', a.accountId, { session: a.sessionId, replay: step !== null });
      const fails = await ctx.db.accountSecurityEvent.count({
        where: { accountId: a.accountId, type: 'ADMIN_MFA_FAILED', createdAt: { gt: new Date(now.getTime() - 15 * 60_000) } },
      });
      if (fails >= MFA_FAIL_LIMIT) await revokeSession(ctx.db, a.sessionId, 'MFA_FAILED', now);
      throw err('INVALID_CREDENTIALS', '인증 코드가 올바르지 않습니다.');
    }
    // 같은 코드 재사용 방지 (조건부 갱신: 동시에 같은 코드로 두 번 오면 하나만)
    const upd = await ctx.db.adminProfile.updateMany({
      where: { accountId: a.accountId, OR: [{ mfaLastStep: null }, { mfaLastStep: { lt: step } }] },
      data: { mfaLastStep: step },
    });
    if (upd.count !== 1) throw err('INVALID_CREDENTIALS', '인증 코드가 올바르지 않습니다.');
    // 권한이 올라가는 순간이므로 토큰을 새로 바꾼다 (세션 고정 방지)
    const s = await ctx.db.authSession.findUniqueOrThrow({ where: { id: a.sessionId } });
    const mobile = s.clientType === 'MOBILE';
    const p = mobile ? SESSION_POLICY.ADMIN_MOBILE : SESSION_POLICY.ADMIN_WEB;
    const token = randomToken();
    const expiresAt = new Date(now.getTime() + p.absolute);
    await ctx.db.authSession.update({
      where: { id: s.id },
      data: {
        tokenHash: tokenHash(ctx, token),
        mfaPending: false,
        mfaVerifiedAt: now,
        idleExpiresAt: new Date(now.getTime() + p.idle),
        expiresAt,
        accessExpiresAt: mobile ? new Date(now.getTime() + SESSION_POLICY.ADMIN_MOBILE.access) : null,
        lastSeenAt: now,
      },
    });
    let refreshToken: string | null = null;
    if (mobile) {
      refreshToken = randomToken();
      await ctx.db.refreshToken.create({ data: { sessionId: s.id, tokenHash: tokenHash(ctx, refreshToken), expiresAt } });
    }
    const issued = { sessionId: s.id, token, csrfToken: mobile ? null : csrfFor(ctx, s.id), refreshToken, accessExpiresAt: mobile ? new Date(now.getTime() + SESSION_POLICY.ADMIN_MOBILE.access) : null, expiresAt };
    if (!mobile) setSessionCookie(ctx, reply, COOKIE_ADMIN, ADMIN_PATH, issued);
    await securityEvent(ctx.db, req, 'ADMIN_LOGIN_SUCCESS', a.accountId);
    return ok(req, reply, { mfaVerified: true, ...sessionBody(issued, mobile ? 'mobile' : 'web') });
  });

  app.post('/admin/auth/logout', { preHandler: authenticate(ctx, 'admin', { allowMfaPending: true }) }, async (req, reply) => {
    const a = requireAuth(req);
    await revokeSession(ctx.db, a.sessionId, 'LOGOUT', ctx.now());
    clearCookie(ctx, reply, COOKIE_ADMIN, ADMIN_PATH);
    return ok(req, reply, { loggedOut: true });
  });

  app.get('/admin/me', pre, async (req, reply) => {
    const a = await needAdmin(req, 'admin.access', 'ADMIN_ME');
    const acc = await ctx.db.account.findUniqueOrThrow({ where: { id: a.accountId }, include: { adminProfile: true } });
    return ok(req, reply, {
      accountId: acc.id,
      loginId: acc.loginId,
      roles: a.roles,
      permissions: [...a.permissions].sort(),
      mfaEnabled: !!acc.adminProfile?.mfaEnabledAt,
      isTestAccount: acc.adminProfile?.isTestAccount ?? false,
      csrfToken: a.via === 'cookie' ? csrfFor(ctx, a.sessionId) : null,
    });
  });

  // 관리자 계정 생성: 최고 관리자만. 초기 비밀번호·MFA 등록 정보는 이 응답에서 한 번만 (감사 로그에는 남기지 않음)
  app.post('/admin/admins', pre, async (req, reply) => {
    await needAdmin(req, 'admin.admins.manage', 'ADMIN_CREATE');
    const body = parse(adminCreateSchema, req.body);
    const loginId = normLoginId(body.loginId);
    try {
      const out = await ctx.db.$transaction(async (tx) => {
        const n = await createAdminAccount(ctx, tx, { loginId, roles: body.roles, isTestAccount: body.isTestAccount, createdBy: req.auth!.accountId });
        await adminAudit(tx, req, { action: 'ADMIN_CREATE', targetType: 'account', targetId: n.accountId, reason: body.reason, after: { roles: body.roles, isTestAccount: body.isTestAccount }, success: true });
        return n;
      });
      return ok(req, reply, out, 201);
    } catch (e) {
      if (isUniqueViolation(e)) throw err('CONFLICT');
      throw e;
    }
  });

  app.get('/admin/audit-logs', pre, async (req, reply) => {
    await needAdmin(req, 'admin.audit.read', 'AUDIT_LOG_READ');
    const q = req.query as { limit?: string; action?: string };
    const limit = Math.min(Math.max(parseInt(q.limit ?? '50', 10) || 50, 1), 200);
    const rows = await ctx.db.adminAuditLog.findMany({ where: q.action ? { action: String(q.action).slice(0, 60) } : {}, orderBy: { createdAt: 'desc' }, take: limit });
    await adminAudit(ctx.db, req, { action: 'AUDIT_LOG_READ', success: true, after: { count: rows.length } });
    return ok(req, reply, { items: rows });
  });

  // 회원 정보 조회 (개인정보 접근 → 감사 기록). 최소 정보만
  app.get('/admin/accounts/:id', pre, async (req, reply) => {
    const id = uuidParam(req);
    await needAdmin(req, 'admin.accounts.read', 'ACCOUNT_VIEW', { type: 'account', id });
    const acc = await ctx.db.account.findUnique({ where: { id }, include: { playerProfile: true, parentProfile: true } });
    if (!acc) throw err('NOT_FOUND');
    await adminAudit(ctx.db, req, { action: acc.accountType === 'PLAYER' ? 'CHILD_ACCOUNT_VIEW' : 'ACCOUNT_VIEW', targetType: 'account', targetId: id, success: true });
    return ok(req, reply, {
      accountId: acc.id,
      accountType: acc.accountType,
      status: acc.status,
      loginId: acc.loginId,
      email: acc.email,
      learningAge: acc.playerProfile?.learningAge ?? null,
      consentState: acc.playerProfile?.consentState ?? null,
      emailVerified: acc.parentProfile ? !!acc.parentProfile.emailVerifiedAt : null,
      createdAt: acc.createdAt,
      lastLoginAt: acc.lastLoginAt,
    });
  });

  app.post('/admin/accounts/:id/suspend', pre, async (req, reply) => {
    const id = uuidParam(req);
    const a = await needAdmin(req, 'admin.accounts.suspend', 'ACCOUNT_SUSPEND', { type: 'account', id });
    const body = parse(adminReasonSchema, req.body);
    const acc = await ctx.db.account.findUnique({ where: { id } });
    if (!acc) throw err('NOT_FOUND');
    if (acc.id === a.accountId) throw err('CONFLICT', '자기 계정은 정지할 수 없습니다.');
    if (acc.accountType === 'ADMIN' && !a.permissions.has('admin.admins.manage')) {
      await adminAudit(ctx.db, req, { action: 'ACCOUNT_SUSPEND', targetType: 'account', targetId: id, reason: body.reason, success: false, after: { denied: 'admin.admins.manage' } });
      throw err('FORBIDDEN');
    }
    if (acc.status === 'SUSPENDED' || acc.status === 'DELETED') throw err('CONFLICT');
    const now = ctx.now();
    await ctx.db.$transaction(async (tx) => {
      await tx.account.update({ where: { id }, data: { status: 'SUSPENDED', version: { increment: 1 } } });
      await revokeAllSessions(tx, id, 'SUSPENDED', now);
      await adminAudit(tx, req, { action: 'ACCOUNT_SUSPEND', targetType: 'account', targetId: id, reason: body.reason, before: { status: acc.status }, after: { status: 'SUSPENDED' }, success: true });
    });
    return ok(req, reply, { accountId: id, status: 'SUSPENDED' });
  });

  app.post('/admin/accounts/:id/unsuspend', pre, async (req, reply) => {
    const id = uuidParam(req);
    const a = await needAdmin(req, 'admin.accounts.suspend', 'ACCOUNT_UNSUSPEND', { type: 'account', id });
    const body = parse(adminReasonSchema, req.body);
    const acc = await ctx.db.account.findUnique({ where: { id }, include: { playerProfile: true, parentProfile: true } });
    if (!acc) throw err('NOT_FOUND');
    if (acc.accountType === 'ADMIN' && !a.permissions.has('admin.admins.manage')) {
      await adminAudit(ctx.db, req, { action: 'ACCOUNT_UNSUSPEND', targetType: 'account', targetId: id, reason: body.reason, success: false, after: { denied: 'admin.admins.manage' } });
      throw err('FORBIDDEN');
    }
    if (acc.status !== 'SUSPENDED') throw err('CONFLICT');
    // 정지 해제 뒤 상태는 동의·이메일 인증 상태로 다시 정한다 (해제로 동의 절차를 건너뛰지 않음)
    const next =
      acc.accountType === 'PLAYER' ? (acc.playerProfile?.consentState === 'GRANTED' ? 'ACTIVE' : 'PENDING_CONSENT') : acc.accountType === 'PARENT' ? (acc.parentProfile?.emailVerifiedAt ? 'ACTIVE' : 'PENDING_EMAIL') : 'ACTIVE';
    await ctx.db.$transaction(async (tx) => {
      await tx.account.update({ where: { id }, data: { status: next, version: { increment: 1 } } });
      await adminAudit(tx, req, { action: 'ACCOUNT_UNSUSPEND', targetType: 'account', targetId: id, reason: body.reason, before: { status: 'SUSPENDED' }, after: { status: next }, success: true });
    });
    return ok(req, reply, { accountId: id, status: next });
  });

  // 개발·시험용 구독 부여 (결제 없음). PRODUCTION 에서는 차단
  app.post('/admin/subscriptions/dev-grant', pre, async (req, reply) => {
    await needAdmin(req, 'admin.billing.manage', 'SUBSCRIPTION_DEV_GRANT');
    const body = parse(devGrantSchema, req.body);
    if (ctx.config.isProduction) {
      await adminAudit(ctx.db, req, { action: 'SUBSCRIPTION_DEV_GRANT', targetType: 'account', targetId: body.parentAccountId, reason: body.reason, success: false, after: { blocked: 'PRODUCTION' } });
      throw err('NOT_AVAILABLE_IN_ENVIRONMENT');
    }
    const parent = await ctx.db.account.findUnique({ where: { id: body.parentAccountId } });
    if (!parent || parent.accountType !== 'PARENT') throw err('NOT_FOUND');
    const plan = await ctx.db.subscriptionPlan.findUniqueOrThrow({ where: { code: body.planCode } });
    const now = ctx.now();
    const sub = await ctx.db.$transaction(async (tx) => {
      const prev = await tx.subscription.findFirst({ where: { parentAccountId: parent.id, status: 'ACTIVE' }, include: { plan: true } });
      if (prev) await tx.subscription.update({ where: { id: prev.id }, data: { status: 'CANCELED', version: { increment: 1 } } });
      const s = await tx.subscription.create({
        data: {
          parentAccountId: parent.id,
          planId: plan.id,
          status: 'ACTIVE',
          source: 'DEV_GRANT',
          environment: ctx.config.APP_ENV,
          startsAt: now,
          endsAt: new Date(now.getTime() + body.days * 86_400_000),
          createdBy: req.auth!.accountId,
        },
      });
      await adminAudit(tx, req, {
        action: 'SUBSCRIPTION_DEV_GRANT',
        targetType: 'account',
        targetId: parent.id,
        reason: body.reason,
        before: prev ? { plan: prev.plan.code, subscriptionId: prev.id } : null,
        after: { plan: plan.code, subscriptionId: s.id, endsAt: s.endsAt },
        success: true,
      });
      return s;
    });
    return ok(req, reply, { subscriptionId: sub.id, planCode: plan.code, endsAt: sub.endsAt, source: sub.source }, 201);
  });

  app.post('/admin/subscriptions/:id/expire', pre, async (req, reply) => {
    const id = uuidParam(req);
    await needAdmin(req, 'admin.billing.manage', 'SUBSCRIPTION_EXPIRE', { type: 'subscription', id });
    const body = parse(adminReasonSchema, req.body);
    const now = ctx.now();
    const out = await ctx.db.$transaction(async (tx) => {
      const c = await tx.subscription.updateMany({ where: { id, status: 'ACTIVE' }, data: { status: 'EXPIRED', endsAt: now, version: { increment: 1 } } });
      if (c.count !== 1) throw err('NOT_FOUND');
      await adminAudit(tx, req, { action: 'SUBSCRIPTION_EXPIRE', targetType: 'subscription', targetId: id, reason: body.reason, after: { status: 'EXPIRED' }, success: true });
      return { subscriptionId: id, status: 'EXPIRED' };
    });
    return ok(req, reply, out);
  });
}
