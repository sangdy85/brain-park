/**
 * 인증·권한 검사 (지침 6). 기본 정책은 거부: 라우트가 명시적으로 요구한 권한만 허용한다.
 * - 화면에서 메뉴를 숨기는 것은 보안이 아니다 → 모든 민감한 API 는 여기서 서버가 직접 확인
 * - 역할 → 권한은 DB(role_permissions)에서 읽는다. 요청 본문으로 역할을 바꿀 수 있는 경로는 없다
 * - 데이터 소유권(부모 ↔ 연결 자녀)은 각 서비스에서 DB 조건으로 한 번 더 확인한다
 */
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AppContext, AuthState } from '../context.ts';
import { err } from '../common/errors.ts';
import { safeEqual } from '../security/crypto.ts';
import { COOKIE_ADMIN, COOKIE_USER, csrfFor, revokeSession, tokenHash } from '../modules/auth/sessions.ts';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
const TOUCH_MS = 60_000;

export type Scope = 'user' | 'admin';

export function readToken(req: FastifyRequest, scope: Scope): { token: string; via: 'cookie' | 'bearer' } | null {
  const h = req.headers.authorization;
  if (h && /^Bearer\s+/i.test(h)) {
    const t = h.replace(/^Bearer\s+/i, '').trim();
    return t ? { token: t, via: 'bearer' } : null;
  }
  const c = req.cookies?.[scope === 'admin' ? COOKIE_ADMIN : COOKIE_USER];
  return c ? { token: c, via: 'cookie' } : null;
}

export async function loadAuth(ctx: AppContext, req: FastifyRequest, scope: Scope): Promise<AuthState | null> {
  const t = readToken(req, scope);
  if (!t || t.token.length > 200) return null;
  const now = ctx.now();
  const s = await ctx.db.authSession.findUnique({
    where: { tokenHash: tokenHash(ctx, t.token) },
    include: { account: { include: { roles: { include: { role: { include: { permissions: true } } } } } } },
  });
  if (!s || s.revokedAt) return null;
  if (s.expiresAt <= now || s.idleExpiresAt <= now) return null;
  if (s.clientType === 'MOBILE' && (!s.accessExpiresAt || s.accessExpiresAt <= now)) return null;
  // 웹 쿠키 세션 토큰을 Bearer 로, 모바일 토큰을 쿠키로 쓰는 것은 허용하지 않는다
  if ((s.clientType === 'WEB') !== (t.via === 'cookie')) return null;
  const a = s.account;
  if (a.status === 'SUSPENDED' || a.status === 'DELETED') {
    await revokeSession(ctx.db, s.id, 'ACCOUNT_STATUS', now);
    return null;
  }
  if (now.getTime() - s.lastSeenAt.getTime() > TOUCH_MS) {
    const policyIdle = s.idleExpiresAt.getTime() - s.lastSeenAt.getTime();
    await ctx.db.authSession.update({
      where: { id: s.id },
      data: { lastSeenAt: now, idleExpiresAt: new Date(Math.min(now.getTime() + policyIdle, s.expiresAt.getTime())) },
    });
  }
  const roles = a.roles.map((r) => r.roleCode);
  const permissions = new Set(a.roles.flatMap((r) => r.role.permissions.map((p) => p.permissionCode)));
  return { sessionId: s.id, via: t.via, accountId: a.id, accountType: a.accountType, status: a.status, roles, permissions, mfaPending: s.mfaPending };
}

/** 라우트 preHandler: 인증 필수. admin 범위는 관리자 계정 + MFA 통과 세션만 */
export function authenticate(ctx: AppContext, scope: Scope, opts: { allowMfaPending?: boolean } = {}) {
  return async (req: FastifyRequest, _reply: FastifyReply) => {
    const auth = await loadAuth(ctx, req, scope);
    if (!auth) throw err('UNAUTHENTICATED');
    if (scope === 'admin' && auth.accountType !== 'ADMIN') throw err('FORBIDDEN');
    if (auth.mfaPending && !opts.allowMfaPending) throw err('MFA_REQUIRED');
    checkCsrf(ctx, req, auth);
    req.auth = auth;
  };
}

/** 쿠키 세션의 상태 변경 요청은 X-CSRF-Token 헤더가 세션별 값과 같아야 한다 (Bearer 토큰 요청은 브라우저가 자동으로 붙이지 않으므로 제외) */
export function checkCsrf(ctx: AppContext, req: FastifyRequest, auth: AuthState) {
  if (auth.via !== 'cookie' || SAFE.has(req.method)) return;
  const sent = req.headers['x-csrf-token'];
  if (typeof sent !== 'string' || !safeEqual(sent, csrfFor(ctx, auth.sessionId))) throw err('CSRF_FAILED');
}

export function requireAuth(req: FastifyRequest): AuthState {
  if (!req.auth) throw err('UNAUTHENTICATED');
  return req.auth;
}

export function need(req: FastifyRequest, permission: string): AuthState {
  const a = requireAuth(req);
  if (!a.permissions.has(permission)) throw err('FORBIDDEN');
  return a;
}
