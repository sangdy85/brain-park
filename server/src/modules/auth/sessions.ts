/**
 * 세션·토큰 (지침 8.5)
 * - 웹: HttpOnly 쿠키의 세션 토큰. 로그인할 때마다 새 토큰 발급 (세션 고정 방지). 상태 변경 요청은 CSRF 토큰 필요
 * - 모바일: 짧은 Access Token(15분) + Refresh Token 회전. 이미 쓴 Refresh Token 이 다시 오면 탈취로 보고 세션 전체를 폐기
 * - DB 에는 토큰의 HMAC 만 저장. 토큰은 로그에 남기지 않는다
 */
import type { AppContext } from '../../context.ts';
import type { Db, Tx } from '../../db.ts';
import { hmacHex, randomToken } from '../../security/crypto.ts';
import { err } from '../../common/errors.ts';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const SESSION_POLICY = {
  WEB: { idle: 8 * HOUR, absolute: 7 * DAY },
  ADMIN_WEB: { idle: 30 * MIN, absolute: 12 * HOUR },
  MOBILE: { access: 15 * MIN, idle: 30 * DAY, absolute: 30 * DAY, refresh: 30 * DAY },
  ADMIN_MOBILE: { access: 10 * MIN, idle: 12 * HOUR, absolute: 12 * HOUR, refresh: 12 * HOUR },
  MFA_PENDING: { absolute: 5 * MIN },
} as const;

export const COOKIE_USER = 'bp_sid';
export const COOKIE_ADMIN = 'bp_admin_sid';

export const tokenHash = (ctx: AppContext, token: string) => hmacHex(ctx.config.TOKEN_HASH_SECRET, token);
export const csrfFor = (ctx: AppContext, sessionId: string) => hmacHex(ctx.config.CSRF_SECRET, 'csrf:' + sessionId).slice(0, 43);

export interface IssuedSession {
  sessionId: string;
  token: string;
  csrfToken: string | null;
  refreshToken: string | null;
  accessExpiresAt: Date | null;
  expiresAt: Date;
}

export async function issueSession(
  ctx: AppContext,
  tx: Tx | Db,
  o: { accountId: string; client: 'web' | 'mobile'; admin: boolean; mfaPending: boolean; userAgent?: string; ipHash?: string },
): Promise<IssuedSession> {
  const now = ctx.now().getTime();
  const token = randomToken();
  const mobile = o.client === 'mobile';
  let idle: number, absolute: number, access: number | null, refresh: number | null;
  if (o.mfaPending) {
    idle = absolute = SESSION_POLICY.MFA_PENDING.absolute;
    access = mobile ? absolute : null;
    refresh = null;
  } else if (mobile) {
    const p = o.admin ? SESSION_POLICY.ADMIN_MOBILE : SESSION_POLICY.MOBILE;
    ({ idle, absolute, access, refresh } = p);
  } else {
    const p = o.admin ? SESSION_POLICY.ADMIN_WEB : SESSION_POLICY.WEB;
    ({ idle, absolute } = p);
    access = refresh = null;
  }
  const s = await tx.authSession.create({
    data: {
      accountId: o.accountId,
      clientType: mobile ? 'MOBILE' : 'WEB',
      tokenHash: tokenHash(ctx, token),
      mfaPending: o.mfaPending,
      accessExpiresAt: access ? new Date(now + access) : null,
      idleExpiresAt: new Date(now + idle),
      expiresAt: new Date(now + absolute),
      userAgent: o.userAgent?.slice(0, 200) ?? null,
      ipHash: o.ipHash ?? null,
      createdAt: new Date(now),
      lastSeenAt: new Date(now),
    },
  });
  let refreshToken: string | null = null;
  if (refresh) {
    refreshToken = randomToken();
    await tx.refreshToken.create({ data: { sessionId: s.id, tokenHash: tokenHash(ctx, refreshToken), expiresAt: new Date(now + refresh) } });
  }
  return {
    sessionId: s.id,
    token,
    csrfToken: mobile ? null : csrfFor(ctx, s.id),
    refreshToken,
    accessExpiresAt: s.accessExpiresAt,
    expiresAt: s.expiresAt,
  };
}

export async function revokeSession(db: Db | Tx, sessionId: string, reason: string, at: Date) {
  await db.authSession.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: at, revokeReason: reason } });
  await db.refreshToken.updateMany({ where: { sessionId, revokedAt: null }, data: { revokedAt: at } });
}

/** 비밀번호 변경·초기화·정지·탈퇴 때: 그 계정의 모든 세션과 Refresh Token 폐기 */
export async function revokeAllSessions(db: Db | Tx, accountId: string, reason: string, at: Date) {
  await db.authSession.updateMany({ where: { accountId, revokedAt: null }, data: { revokedAt: at, revokeReason: reason } });
  await db.refreshToken.updateMany({ where: { session: { accountId }, revokedAt: null }, data: { revokedAt: at } });
}

/**
 * Refresh Token 회전. 한 번 쓴 토큰을 다시 쓰면(재사용) 그 세션 전체를 폐기하고 REFRESH_REUSE 보안 이벤트를 남긴다.
 * 동시에 같은 토큰으로 두 번 요청하면 하나만 성공한다 (usedAt IS NULL 조건부 갱신).
 */
export async function rotateRefresh(ctx: AppContext, refreshToken: string) {
  const now = ctx.now();
  const h = tokenHash(ctx, refreshToken);
  const rt = await ctx.db.refreshToken.findUnique({ where: { tokenHash: h }, include: { session: { include: { account: true } } } });
  if (!rt) return { ok: false as const, why: 'unknown', accountId: null };
  const s = rt.session;
  if (rt.usedAt || rt.revokedAt) {
    if (rt.usedAt && !s.revokedAt) {
      await revokeSession(ctx.db, s.id, 'REFRESH_REUSE', now);
      return { ok: false as const, why: 'reuse', accountId: s.accountId };
    }
    return { ok: false as const, why: 'revoked', accountId: s.accountId };
  }
  if (rt.expiresAt <= now || s.revokedAt || s.expiresAt <= now || s.mfaPending) return { ok: false as const, why: 'expired', accountId: s.accountId };
  if (s.account.status === 'SUSPENDED' || s.account.status === 'DELETED') {
    await revokeSession(ctx.db, s.id, 'ACCOUNT_STATUS', now);
    return { ok: false as const, why: 'status', accountId: s.accountId };
  }
  const admin = s.account.accountType === 'ADMIN';
  const p = admin ? SESSION_POLICY.ADMIN_MOBILE : SESSION_POLICY.MOBILE;
  const newAccess = randomToken();
  const newRefresh = randomToken();
  return ctx.db.$transaction(async (tx) => {
    const claimed = await tx.refreshToken.updateMany({ where: { id: rt.id, usedAt: null, revokedAt: null }, data: { usedAt: now } });
    if (claimed.count !== 1) {
      // 같은 순간 다른 요청이 먼저 썼다: 재사용으로 본다
      await revokeSession(tx, s.id, 'REFRESH_REUSE', now);
      return { ok: false as const, why: 'reuse', accountId: s.accountId };
    }
    const next = await tx.refreshToken.create({
      data: { sessionId: s.id, tokenHash: tokenHash(ctx, newRefresh), expiresAt: new Date(Math.min(now.getTime() + p.refresh, s.expiresAt.getTime())) },
    });
    await tx.refreshToken.update({ where: { id: rt.id }, data: { replacedBy: next.id } });
    const accessExpiresAt = new Date(now.getTime() + p.access);
    await tx.authSession.update({
      where: { id: s.id },
      data: { tokenHash: tokenHash(ctx, newAccess), accessExpiresAt, idleExpiresAt: new Date(Math.min(now.getTime() + p.idle, s.expiresAt.getTime())), lastSeenAt: now },
    });
    return { ok: true as const, accountId: s.accountId, accessToken: newAccess, refreshToken: newRefresh, accessExpiresAt };
  });
}

export function assertNotPending(mfaPending: boolean) {
  if (mfaPending) throw err('MFA_REQUIRED');
}
