import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../../context.ts';
import { err } from '../../common/errors.ts';
import { ok } from '../../common/http.ts';

export function registerHealthRoutes(app: FastifyInstance, ctx: AppContext) {
  /** 프로세스 생존 확인 (DB 를 보지 않는다) */
  app.get('/health', async (req, reply) => ok(req, reply, { status: 'ok', env: ctx.config.APP_ENV }));

  /** DB 연결·마이그레이션 적용 확인. 실패해도 접속 정보·SQL 오류는 응답에 넣지 않는다 */
  app.get('/ready', async (req, reply) => {
    try {
      await ctx.db.$queryRawUnsafe('SELECT 1');
      const roles = await ctx.db.role.count();
      if (roles === 0) throw new Error('reference data missing');
      return ok(req, reply, { status: 'ready', db: 'ok' });
    } catch (e) {
      req.log.error({ err: { message: (e as Error).message?.slice(0, 200) } }, 'readiness check failed');
      throw err('SERVICE_UNAVAILABLE');
    }
  });
}
