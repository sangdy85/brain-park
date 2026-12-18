import type { FastifyInstance } from 'fastify';
import { featureCodeSchema } from '@brainpark/shared-contracts';
import type { AppContext } from '../../context.ts';
import { ok, parse } from '../../common/http.ts';
import { authenticate, need } from '../../middleware/auth.ts';
import { computeEntitlements } from './service.ts';

export function registerEntitlementRoutes(app: FastifyInstance, ctx: AppContext) {
  const pre = { preHandler: authenticate(ctx, 'user') };

  app.get('/entitlements/me', pre, async (req, reply) => {
    const a = need(req, 'self.read');
    return ok(req, reply, await computeEntitlements(ctx, a.accountId, a.accountType));
  });

  /** 기능 하나의 이용 가능 여부 (유료 기능 화면이 생기기 전 검증용, 읽기 전용) */
  app.get('/entitlements/me/:feature', pre, async (req, reply) => {
    const a = need(req, 'self.read');
    const code = parse(featureCodeSchema, (req.params as { feature: string }).feature);
    const v = await computeEntitlements(ctx, a.accountId, a.accountType);
    const f = v.features.find((x) => x.code === code)!;
    return ok(req, reply, { feature: code, allowed: f.allowed, source: f.source, planCode: v.planCode });
  });
}
