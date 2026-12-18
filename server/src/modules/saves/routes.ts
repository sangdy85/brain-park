/**
 * 게임 저장 API (계정별 클라우드 저장). 플레이어 본인 저장만 — 경로에 계정 ID 를 받지 않는다.
 * - 게임은 지금처럼 브라우저 저장소에서 동작하고, 저장 키 묶음(brainpark-*)을 원문 그대로 서버에 맡긴다.
 *   서버는 내용을 해석·수정하지 않는다 (게임 규칙·보상·저장 형식은 그대로).
 * - 동시 수정 방지: 클라이언트는 마지막으로 받은 revision 을 baseRevision 으로 보내고, 서버의 현재 번호와 다르면 409 SAVE_CONFLICT.
 *   다른 기기의 진행을 모르고 덮어쓰는 일을 막는다. 사용자가 고른 뒤에만 현재 번호로 다시 보내 덮어쓸 수 있다.
 * - 이전 저장은 최근 SAVE_HISTORY_KEEP 개를 보관하고, 그중 하나를 새 번호로 되돌릴 수 있다.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { gameSavePutSchema, gameSaveRestoreSchema } from '@brainpark/shared-contracts';
import type { AppContext } from '../../context.ts';
import { err } from '../../common/errors.ts';
import { ok, parse } from '../../common/http.ts';
import { authenticate, need } from '../../middleware/auth.ts';
import { requireConsent } from '../players/routes.ts';
import { isUniqueViolation } from '../parents/linking.ts';
import { securityEvent } from '../audit.ts';
import type { Db, Prisma, Tx } from '../../db.ts';

function player(req: FastifyRequest) {
  const a = need(req, 'game.own.data');
  if (a.accountType !== 'PLAYER') throw err('FORBIDDEN');
  return a;
}

async function conflict(ctx: AppContext, tx: Tx | Db, accountId: string): Promise<never> {
  const cur = await tx.gameSave.findUnique({ where: { accountId }, select: { revision: true, updatedAt: true, sizeBytes: true } });
  throw err('SAVE_CONFLICT', undefined, { revision: cur?.revision ?? 0, updatedAt: cur?.updatedAt ?? null, sizeBytes: cur?.sizeBytes ?? 0 });
}

/** baseRevision 이 현재 번호와 같을 때만 새 번호로 저장 + 이력 1건 + 오래된 이력 정리 */
async function writeSave(
  ctx: AppContext,
  accountId: string,
  base: number,
  keys: Record<string, string>,
  sizeBytes: number,
  clientId: string,
  reason: 'UPLOAD' | 'RESTORE',
) {
  const now = ctx.now();
  const data = keys as Prisma.InputJsonValue;
  try {
    return await ctx.db.$transaction(async (tx) => {
      let revision: number;
      if (base === 0) {
        const exists = await tx.gameSave.findUnique({ where: { accountId }, select: { revision: true } });
        if (exists) await conflict(ctx, tx, accountId);
        await tx.gameSave.create({ data: { accountId, revision: 1, data, sizeBytes, clientId, updatedAt: now } });
        revision = 1;
      } else {
        const r = await tx.gameSave.updateMany({ where: { accountId, revision: base }, data: { revision: base + 1, data, sizeBytes, clientId, updatedAt: now } });
        if (r.count !== 1) await conflict(ctx, tx, accountId);
        revision = base + 1;
      }
      await tx.gameSaveRevision.create({ data: { accountId, revision, data, sizeBytes, clientId, reason, createdAt: now } });
      await tx.gameSaveRevision.deleteMany({ where: { accountId, revision: { lte: revision - ctx.config.SAVE_HISTORY_KEEP } } });
      return { revision, updatedAt: now, sizeBytes };
    });
  } catch (e) {
    // 같은 순간 두 기기가 처음 저장(create)하거나 같은 번호 이력을 쓰면 DB 고유 제약이 하나만 통과시킨다
    if (isUniqueViolation(e)) await conflict(ctx, ctx.db, accountId);
    throw e;
  }
}

export function registerSaveRoutes(app: FastifyInstance, ctx: AppContext) {
  const pre = { preHandler: authenticate(ctx, 'user') };
  // 본문은 JSON 문자열 이스케이프로 커질 수 있어 원문 한도의 2배 + 여유. 실제 한도는 아래에서 원문 크기로 다시 잰다
  const bodyLimit = ctx.config.SAVE_MAX_BYTES * 2 + 8192;

  app.get('/players/me/save', pre, async (req, reply) => {
    const a = player(req);
    await requireConsent(ctx, a.accountId);
    const s = await ctx.db.gameSave.findUnique({ where: { accountId: a.accountId } });
    if (!s) return ok(req, reply, { revision: 0, keys: null, updatedAt: null, sizeBytes: 0 });
    return ok(req, reply, { revision: s.revision, keys: s.data, updatedAt: s.updatedAt, sizeBytes: s.sizeBytes });
  });

  app.put('/players/me/save', { ...pre, bodyLimit }, async (req, reply) => {
    const a = player(req);
    const body = parse(gameSavePutSchema, req.body);
    await requireConsent(ctx, a.accountId);
    const sizeBytes = Object.entries(body.keys).reduce((n, [k, v]) => n + Buffer.byteLength(k) + Buffer.byteLength(v), 0);
    if (sizeBytes > ctx.config.SAVE_MAX_BYTES) throw err('PAYLOAD_TOO_LARGE');
    const out = await writeSave(ctx, a.accountId, body.baseRevision, body.keys, sizeBytes, body.clientId, 'UPLOAD');
    return ok(req, reply, out);
  });

  app.get('/players/me/save/revisions', pre, async (req, reply) => {
    const a = player(req);
    await requireConsent(ctx, a.accountId);
    const list = await ctx.db.gameSaveRevision.findMany({
      where: { accountId: a.accountId },
      orderBy: { revision: 'desc' },
      select: { revision: true, sizeBytes: true, reason: true, createdAt: true },
    });
    return ok(req, reply, { revisions: list });
  });

  app.post('/players/me/save/restore', pre, async (req, reply) => {
    const a = player(req);
    const body = parse(gameSaveRestoreSchema, req.body);
    await requireConsent(ctx, a.accountId);
    const old = await ctx.db.gameSaveRevision.findUnique({ where: { accountId_revision: { accountId: a.accountId, revision: body.revision } } });
    if (!old) throw err('NOT_FOUND');
    const out = await writeSave(ctx, a.accountId, body.baseRevision, old.data as Record<string, string>, old.sizeBytes, old.clientId, 'RESTORE');
    await securityEvent(ctx.db, req, 'GAME_SAVE_RESTORED', a.accountId, { from: body.revision, to: out.revision });
    return ok(req, reply, { ...out, restoredFrom: body.revision });
  });
}
