/**
 * 회원 인증 API (지침 8·13.1)
 * 플레이어: 로그인 ID + 비밀번호 / 부모: 이메일 + 비밀번호 + 이메일 인증 / 관리자: admin/routes.ts (비밀번호 + MFA)
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  loginSchema,
  parentRegisterSchema,
  passwordChangeSchema,
  passwordForgotSchema,
  passwordResetSchema,
  playerRegisterSchema,
  refreshSchema,
  tokenSchema,
} from '@brainpark/shared-contracts';
import type { AppContext } from '../../context.ts';
import { err } from '../../common/errors.ts';
import { ok, parse } from '../../common/http.ts';
import { authenticate, checkCsrf, loadAuth, requireAuth } from '../../middleware/auth.ts';
import { burnPasswordCheck, checkPasswordPolicy, hashPassword, verifyPassword } from '../../security/password.ts';
import { hmacHex, randomToken } from '../../security/crypto.ts';
import { securityEvent } from '../audit.ts';
import { COOKIE_USER, csrfFor, issueSession, revokeAllSessions, revokeSession, rotateRefresh, type IssuedSession } from './sessions.ts';
import { isUniqueViolation, issueLinkCode, recordConsent, verifyGuardian, assertParentReady } from '../parents/linking.ts';

const EMAIL_VERIFY_TTL = 24 * 60 * 60_000;
const RESET_TTL = 30 * 60_000;

export const normEmail = (e: string) => e.trim().toLowerCase();
export const normLoginId = (s: string) => s.trim().toLowerCase();

export function policyOrThrow(pw: string, min: number, identifier?: string) {
  const p = checkPasswordPolicy(pw, min, identifier);
  if (p.length) throw err('PASSWORD_POLICY', undefined, { problems: p, minLength: min });
}

export function setSessionCookie(ctx: AppContext, reply: FastifyReply, name: string, path: string, s: IssuedSession) {
  reply.setCookie(name, s.token, {
    httpOnly: true,
    secure: ctx.config.COOKIE_SECURE,
    sameSite: 'strict',
    path,
    expires: s.expiresAt,
  });
}
export function clearCookie(ctx: AppContext, reply: FastifyReply, name: string, path: string) {
  reply.clearCookie(name, { path, httpOnly: true, secure: ctx.config.COOKIE_SECURE, sameSite: 'strict' });
}

export function sessionBody(s: IssuedSession, client: 'web' | 'mobile') {
  return client === 'mobile'
    ? { accessToken: s.token, accessExpiresAt: s.accessExpiresAt, refreshToken: s.refreshToken, sessionExpiresAt: s.expiresAt }
    : { csrfToken: s.csrfToken, sessionExpiresAt: s.expiresAt };
}

/** 로그인 실패 처리: 실패 횟수 → 일정 횟수 넘으면 잠금. 잠금 여부는 응답에 드러내지 않는다 */
export async function loginFailure(ctx: AppContext, req: FastifyRequest, accountId: string | null) {
  if (!accountId) {
    await securityEvent(ctx.db, req, 'LOGIN_FAILED', null, { reason: 'unknown_account' });
    return;
  }
  const now = ctx.now();
  const a = await ctx.db.account.update({ where: { id: accountId }, data: { failedLoginCount: { increment: 1 } } });
  await securityEvent(ctx.db, req, 'LOGIN_FAILED', accountId, { reason: 'bad_password' });
  if (a.failedLoginCount >= ctx.config.LOGIN_LOCK_THRESHOLD) {
    await ctx.db.account.update({
      where: { id: accountId },
      data: { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + ctx.config.LOGIN_LOCK_MINUTES * 60_000) },
    });
    await securityEvent(ctx.db, req, 'ACCOUNT_LOCKED', accountId, { minutes: ctx.config.LOGIN_LOCK_MINUTES });
  }
}

/** 공통 자격 확인. 계정 없음·잠김·비밀번호 틀림·정지·탈퇴 모두 같은 INVALID_CREDENTIALS (계정 존재 여부 비노출) */
export async function checkCredentials(ctx: AppContext, req: FastifyRequest, where: { loginId?: string; email?: string }, type: 'PLAYER' | 'PARENT' | 'ADMIN', password: string) {
  const now = ctx.now();
  const a = await ctx.db.account.findFirst({ where: { ...where, accountType: type } });
  if (!a) {
    await burnPasswordCheck(password);
    await loginFailure(ctx, req, null);
    throw err('INVALID_CREDENTIALS');
  }
  if (a.lockedUntil && a.lockedUntil > now) {
    await burnPasswordCheck(password);
    await securityEvent(ctx.db, req, 'LOGIN_WHILE_LOCKED', a.id);
    throw err('INVALID_CREDENTIALS');
  }
  const good = await verifyPassword(a.passwordHash, password);
  if (!good) {
    await loginFailure(ctx, req, a.id);
    throw err('INVALID_CREDENTIALS');
  }
  if (a.status === 'SUSPENDED' || a.status === 'DELETED') {
    await securityEvent(ctx.db, req, 'LOGIN_BLOCKED_STATUS', a.id, { status: a.status });
    throw err('INVALID_CREDENTIALS');
  }
  await ctx.db.account.update({ where: { id: a.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: now } });
  return a;
}

export function registerAuthRoutes(app: FastifyInstance, ctx: AppContext) {
  const strict = { config: { rateLimit: { max: ctx.config.RATE_LIMIT_AUTH_PER_MIN, timeWindow: '1 minute' } } };

  // ----- 플레이어 등록 -----
  // 방식 A: 부모 세션으로 호출 + consent → 보호자 확인 후 즉시 활성·연결
  // 방식 B: 로그인 없이 호출 → PENDING_CONSENT 계정 + 보호자에게 줄 일회용 연결 코드
  app.post('/auth/player/register', strict, async (req, reply) => {
    const body = parse(playerRegisterSchema, req.body);
    const loginId = normLoginId(body.loginId);
    policyOrThrow(body.password, ctx.config.PLAYER_PASSWORD_MIN, loginId);
    const parentAuth = await loadAuth(ctx, req, 'user');
    if (parentAuth) {
      checkCsrf(ctx, req, parentAuth);
      if (parentAuth.mfaPending) throw err('MFA_REQUIRED');
    }
    const byParent = parentAuth?.accountType === 'PARENT';
    if (parentAuth && !byParent) throw err('FORBIDDEN');
    if (byParent && !body.consent) throw err('VALIDATION_FAILED', '보호자 동의 정보가 필요합니다.', [{ path: 'consent', code: 'required' }]);
    if (!byParent && body.consent) throw err('VALIDATION_FAILED', '동의는 보호자 계정에서만 할 수 있습니다.', [{ path: 'consent', code: 'not_allowed' }]);
    if (byParent) {
      if (!parentAuth!.permissions.has('parent.children.link')) throw err('FORBIDDEN');
      await assertParentReady(ctx, parentAuth!.accountId);
    }
    const hash = await hashPassword(body.password);
    const now = ctx.now();
    const dup = await ctx.db.account.findUnique({ where: { loginId } });
    if (dup) throw err('CONFLICT', '이미 사용 중인 아이디입니다.');
    try {
      if (byParent) {
        const parentId = parentAuth!.accountId;
        // 보호자 확인은 계정을 만들기 전에 (확인 수단에는 아직 없는 플레이어 ID 대신 'new' 로 요청)
        const v = await verifyGuardian(ctx, parentId, 'new', body.consent!);
        const out = await ctx.db.$transaction(async (tx) => {
          const a = await tx.account.create({
            data: { accountType: 'PLAYER', status: 'PENDING_CONSENT', loginId, passwordHash: hash, createdAt: now, passwordChangedAt: now },
          });
          await tx.accountRole.create({ data: { accountId: a.id, roleCode: 'PLAYER', grantedBy: parentId } });
          await tx.playerProfile.create({ data: { accountId: a.id, learningAge: body.learningAge } });
          const link = await tx.parentChildLink.create({
            data: { parentAccountId: parentId, playerAccountId: a.id, status: 'ACTIVE', method: 'PARENT_CREATED', activatedAt: now, requestedAt: now },
          });
          await recordConsent(ctx, tx, { parentAccountId: parentId, playerAccountId: a.id, linkId: link.id, consent: body.consent!, verification: v });
          await securityEvent(tx, req, 'PLAYER_CREATED_BY_PARENT', parentId, { playerAccountId: a.id, consentMock: v.isMock });
          return { accountId: a.id, status: 'ACTIVE', linkId: link.id, consentMock: v.isMock };
        });
        return ok(req, reply, out, 201);
      }
      // 보호자 동의 보류 모드(deferred, 개발·시험 전용): 바로 ACTIVE 로 플레이. 동의 상태는 REQUIRED 그대로 남겨 나중에 보호자 연결로 채운다
      const status = ctx.config.GUARDIAN_CONSENT_MODE === 'deferred' ? 'ACTIVE' : 'PENDING_CONSENT';
      const out = await ctx.db.$transaction(async (tx) => {
        const a = await tx.account.create({
          data: { accountType: 'PLAYER', status, loginId, passwordHash: hash, createdAt: now, passwordChangedAt: now },
        });
        await tx.accountRole.create({ data: { accountId: a.id, roleCode: 'PLAYER' } });
        await tx.playerProfile.create({ data: { accountId: a.id, learningAge: body.learningAge } });
        const code = await issueLinkCode(ctx, tx, a.id);
        await securityEvent(tx, req, 'PLAYER_REGISTERED', a.id, { guardianMode: ctx.config.GUARDIAN_CONSENT_MODE });
        return { accountId: a.id, status, linkCode: code.code, linkCodeExpiresAt: code.expiresAt };
      });
      return ok(req, reply, out, 201);
    } catch (e) {
      if (isUniqueViolation(e)) throw err('CONFLICT', '이미 사용 중인 아이디입니다.');
      throw e;
    }
  });

  // ----- 부모 회원가입 (응답은 항상 같다: 이미 가입한 이메일인지 알려 주지 않음, 중복 계정은 만들지 않음) -----
  app.post('/auth/parent/register', strict, async (req, reply) => {
    const body = parse(parentRegisterSchema, req.body);
    const email = normEmail(body.email);
    policyOrThrow(body.password, ctx.config.PARENT_PASSWORD_MIN, email);
    const hash = await hashPassword(body.password);
    const now = ctx.now();
    const existing = await ctx.db.account.findUnique({ where: { email } });
    if (existing) {
      await ctx.mailer.send({ to: email, template: 'EMAIL_ALREADY_REGISTERED', vars: { loginUrl: `${ctx.config.APP_BASE_URL}/parent/login` } });
      await securityEvent(ctx.db, req, 'PARENT_REGISTER_DUPLICATE', existing.id);
      return ok(req, reply, { status: 'VERIFICATION_EMAIL_SENT' }, 202);
    }
    let token = '';
    try {
      await ctx.db.$transaction(async (tx) => {
        const a = await tx.account.create({ data: { accountType: 'PARENT', status: 'PENDING_EMAIL', email, passwordHash: hash, createdAt: now, passwordChangedAt: now } });
        await tx.accountRole.create({ data: { accountId: a.id, roleCode: 'PARENT' } });
        await tx.parentProfile.create({ data: { accountId: a.id } });
        token = randomToken();
        await tx.emailVerification.create({
          data: { accountId: a.id, email, tokenHash: hmacHex(ctx.config.TOKEN_HASH_SECRET, 'ev:' + token), expiresAt: new Date(now.getTime() + EMAIL_VERIFY_TTL) },
        });
        await securityEvent(tx, req, 'PARENT_REGISTERED', a.id);
      });
    } catch (e) {
      if (isUniqueViolation(e)) return ok(req, reply, { status: 'VERIFICATION_EMAIL_SENT' }, 202); // 동시 가입: 하나만 생성
      throw e;
    }
    await ctx.mailer.send({ to: email, template: 'EMAIL_VERIFY', vars: { token, url: `${ctx.config.APP_BASE_URL}/parent/verify-email#token=${token}` } });
    return ok(req, reply, { status: 'VERIFICATION_EMAIL_SENT' }, 202);
  });

  // ----- 로그인 (플레이어·부모). 관리자는 /admin/auth/login 만 -----
  app.post('/auth/login', strict, async (req, reply) => {
    const body = parse(loginSchema, req.body);
    const where = body.accountType === 'PARENT' ? { email: normEmail(body.identifier) } : { loginId: normLoginId(body.identifier) };
    const a = await checkCredentials(ctx, req, where, body.accountType, body.password);
    const s = await issueSession(ctx, ctx.db, { accountId: a.id, client: body.client, admin: false, mfaPending: false, userAgent: req.headers['user-agent'], ipHash: req.ipHash });
    if (body.client === 'web') setSessionCookie(ctx, reply, COOKIE_USER, '/api/v1', s);
    await securityEvent(ctx.db, req, 'LOGIN_SUCCESS', a.id, { client: body.client });
    return ok(req, reply, { account: { id: a.id, accountType: a.accountType, status: a.status }, ...sessionBody(s, body.client) });
  });

  app.post('/auth/logout', { preHandler: authenticate(ctx, 'user') }, async (req, reply) => {
    const a = requireAuth(req);
    await revokeSession(ctx.db, a.sessionId, 'LOGOUT', ctx.now());
    clearCookie(ctx, reply, COOKIE_USER, '/api/v1');
    await securityEvent(ctx.db, req, 'LOGOUT', a.accountId);
    return ok(req, reply, { loggedOut: true });
  });

  app.post('/auth/refresh', strict, async (req, reply) => {
    const body = parse(refreshSchema, req.body);
    const r = await rotateRefresh(ctx, body.refreshToken);
    if (!r.ok) {
      if (r.why === 'reuse') await securityEvent(ctx.db, req, 'REFRESH_REUSE', r.accountId ?? null);
      throw err('TOKEN_INVALID');
    }
    return ok(req, reply, { accessToken: r.accessToken, accessExpiresAt: r.accessExpiresAt, refreshToken: r.refreshToken });
  });

  app.post('/auth/email/verify', strict, async (req, reply) => {
    const body = parse(tokenSchema, req.body);
    const now = ctx.now();
    const ev = await ctx.db.emailVerification.findUnique({ where: { tokenHash: hmacHex(ctx.config.TOKEN_HASH_SECRET, 'ev:' + body.token) } });
    if (!ev || ev.usedAt || ev.expiresAt <= now) throw err('TOKEN_INVALID');
    await ctx.db.$transaction(async (tx) => {
      const c = await tx.emailVerification.updateMany({ where: { id: ev.id, usedAt: null }, data: { usedAt: now } });
      if (c.count !== 1) throw err('TOKEN_INVALID');
      const a = await tx.account.findUnique({ where: { id: ev.accountId } });
      if (!a || a.email !== ev.email) throw err('TOKEN_INVALID');
      await tx.parentProfile.update({ where: { accountId: a.id }, data: { emailVerifiedAt: now } });
      await tx.account.updateMany({ where: { id: a.id, status: 'PENDING_EMAIL' }, data: { status: 'ACTIVE', version: { increment: 1 } } });
      await securityEvent(tx, req, 'EMAIL_VERIFIED', a.id);
    });
    return ok(req, reply, { verified: true });
  });

  // ----- 비밀번호 찾기 (부모). 응답은 항상 같다 -----
  app.post('/auth/password/forgot', strict, async (req, reply) => {
    const body = parse(passwordForgotSchema, req.body);
    const email = normEmail(body.email);
    const now = ctx.now();
    const a = await ctx.db.account.findFirst({ where: { email, accountType: 'PARENT', status: { in: ['ACTIVE', 'PENDING_EMAIL'] } } });
    if (a) {
      const token = randomToken();
      await ctx.db.$transaction(async (tx) => {
        await tx.passwordResetToken.updateMany({ where: { accountId: a.id, usedAt: null }, data: { usedAt: now } }); // 이전 토큰 폐기
        await tx.passwordResetToken.create({
          data: { accountId: a.id, tokenHash: hmacHex(ctx.config.TOKEN_HASH_SECRET, 'pr:' + token), expiresAt: new Date(now.getTime() + RESET_TTL) },
        });
        await securityEvent(tx, req, 'PASSWORD_RESET_REQUESTED', a.id);
      });
      await ctx.mailer.send({ to: email, template: 'PASSWORD_RESET', vars: { token, url: `${ctx.config.APP_BASE_URL}/parent/reset-password#token=${token}` } });
    }
    return ok(req, reply, { status: 'IF_ACCOUNT_EXISTS_EMAIL_SENT' }, 202);
  });

  app.post('/auth/password/reset', strict, async (req, reply) => {
    const body = parse(passwordResetSchema, req.body);
    const now = ctx.now();
    const t = await ctx.db.passwordResetToken.findUnique({ where: { tokenHash: hmacHex(ctx.config.TOKEN_HASH_SECRET, 'pr:' + body.token) }, include: { account: true } });
    if (!t || t.usedAt || t.expiresAt <= now || t.account.status === 'SUSPENDED' || t.account.status === 'DELETED') throw err('TOKEN_INVALID');
    policyOrThrow(body.newPassword, ctx.config.PARENT_PASSWORD_MIN, t.account.email ?? undefined);
    const hash = await hashPassword(body.newPassword);
    await ctx.db.$transaction(async (tx) => {
      const c = await tx.passwordResetToken.updateMany({ where: { id: t.id, usedAt: null }, data: { usedAt: now } });
      if (c.count !== 1) throw err('TOKEN_INVALID');
      await tx.passwordResetToken.updateMany({ where: { accountId: t.accountId, usedAt: null }, data: { usedAt: now } });
      await tx.account.update({
        where: { id: t.accountId },
        data: { passwordHash: hash, passwordChangedAt: now, failedLoginCount: 0, lockedUntil: null, version: { increment: 1 } },
      });
      await revokeAllSessions(tx, t.accountId, 'PASSWORD_RESET', now);
      await securityEvent(tx, req, 'PASSWORD_RESET', t.accountId);
    });
    return ok(req, reply, { reset: true });
  });

  // ----- 본인 비밀번호 변경 → 모든 세션 폐기 (다시 로그인) -----
  app.post('/auth/password/change', { ...strict, preHandler: authenticate(ctx, 'user') }, async (req, reply) => {
    const a = requireAuth(req);
    const body = parse(passwordChangeSchema, req.body);
    const acc = await ctx.db.account.findUniqueOrThrow({ where: { id: a.accountId } });
    if (!(await verifyPassword(acc.passwordHash, body.currentPassword))) {
      await loginFailure(ctx, req, acc.id);
      throw err('INVALID_CREDENTIALS');
    }
    const min = acc.accountType === 'PARENT' ? ctx.config.PARENT_PASSWORD_MIN : acc.accountType === 'ADMIN' ? ctx.config.ADMIN_PASSWORD_MIN : ctx.config.PLAYER_PASSWORD_MIN;
    policyOrThrow(body.newPassword, min, acc.email ?? acc.loginId ?? undefined);
    const hash = await hashPassword(body.newPassword);
    const now = ctx.now();
    await ctx.db.$transaction(async (tx) => {
      await tx.account.update({ where: { id: acc.id }, data: { passwordHash: hash, passwordChangedAt: now, version: { increment: 1 } } });
      await revokeAllSessions(tx, acc.id, 'PASSWORD_CHANGED', now);
      await securityEvent(tx, req, 'PASSWORD_CHANGED', acc.id);
    });
    clearCookie(ctx, reply, COOKIE_USER, '/api/v1');
    return ok(req, reply, { changed: true, reloginRequired: true });
  });

  app.get('/auth/me', { preHandler: authenticate(ctx, 'user') }, async (req, reply) => {
    const a = requireAuth(req);
    const acc = await ctx.db.account.findUniqueOrThrow({ where: { id: a.accountId } });
    return ok(req, reply, {
      account: { id: acc.id, accountType: acc.accountType, status: acc.status, loginId: acc.loginId, lastLoginAt: acc.lastLoginAt, createdAt: acc.createdAt },
      roles: a.roles,
      permissions: [...a.permissions].sort(),
      csrfToken: a.via === 'cookie' ? csrfFor(ctx, a.sessionId) : null,
    });
  });
}
