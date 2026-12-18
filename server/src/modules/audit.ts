/**
 * 보안 이벤트·관리자 감사 로그 (지침 15)
 * - 비밀번호·토큰·불필요한 개인정보를 넣지 않는다 (scrub 으로 키 이름 기준 한 번 더 제거)
 * - 감사 로그는 추가만 가능 (DB 트리거가 UPDATE·DELETE·TRUNCATE 거부)
 */
import type { FastifyRequest } from 'fastify';
import type { Db, Tx } from '../db.ts';

const SECRET_KEYS = /pass|token|secret|code|otp|mfa|cookie|authorization|email/i;

export function scrub(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(scrub);
  if (v && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) o[k] = SECRET_KEYS.test(k) ? '[REDACTED]' : scrub(x);
    return o;
  }
  return v;
}

export async function securityEvent(
  db: Db | Tx,
  req: FastifyRequest | null,
  type: string,
  accountId: string | null,
  detail?: Record<string, unknown>,
) {
  await db.accountSecurityEvent.create({
    data: {
      type,
      accountId,
      ipHash: req?.ipHash ?? null,
      requestId: req?.id ?? null,
      detail: detail ? (scrub(detail) as object) : undefined,
    },
  });
}

export async function adminAudit(
  db: Db | Tx,
  req: FastifyRequest,
  e: { action: string; targetType?: string; targetId?: string; reason?: string; before?: unknown; after?: unknown; success: boolean },
) {
  const a = req.auth;
  if (!a) return;
  await db.adminAuditLog.create({
    data: {
      adminAccountId: a.accountId,
      adminRoles: a.roles,
      action: e.action,
      targetType: e.targetType ?? null,
      targetId: e.targetId ?? null,
      reason: e.reason ?? null,
      before: e.before === undefined ? undefined : (scrub(e.before) as object),
      after: e.after === undefined ? undefined : (scrub(e.after) as object),
      requestId: req.id,
      success: e.success,
    },
  });
}
