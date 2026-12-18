/**
 * API 서버 조립 (모듈형 모놀리스, 지침 4.2). 모든 API 는 /api/v1 아래.
 * 보안 기본값: 요청 크기 64KB, 보안 헤더(helmet), CORS 허용 목록, IP 요청 제한, JSON 만 받음,
 * 오류 응답은 { success:false, error:{code,message}, requestId } 형식으로 내부 정보 없이.
 */
import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { randomBytes } from 'node:crypto';
import type { AppContext } from './context.ts';
import { AppError, MESSAGES } from './common/errors.ts';
import { hmacHex } from './security/crypto.ts';
import { registerHealthRoutes } from './modules/health/routes.ts';
import { registerAuthRoutes } from './modules/auth/routes.ts';
import { registerPlayerRoutes } from './modules/players/routes.ts';
import { registerParentRoutes } from './modules/parents/routes.ts';
import { registerEntitlementRoutes } from './modules/entitlements/routes.ts';
import { registerAdminRoutes } from './modules/admin/routes.ts';
import { registerSaveRoutes } from './modules/saves/routes.ts';
import { registerGameStatic } from './modules/game/static.ts';

/** 로그에서 지우는 값: 인증 헤더·쿠키·Set-Cookie. 요청·응답 본문은 애초에 로그에 남기지 않는다 */
export const LOG_REDACT = ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-csrf-token"]', 'res.headers["set-cookie"]'];

export async function buildApp(ctx: AppContext, opts: { logger?: object | boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: opts.logger ?? { level: ctx.config.LOG_LEVEL, redact: { paths: LOG_REDACT, censor: '[REDACTED]' } },
    bodyLimit: 64 * 1024,
    trustProxy: ctx.config.TRUST_PROXY,
    genReqId: () => 'req_' + randomBytes(9).toString('base64url'),
    requestIdHeader: false,
    routerOptions: { maxParamLength: 100 },
  });

  // 등록된 API 목록 (OpenAPI 명세와 비교하는 테스트용)
  const registered: string[] = [];
  app.addHook('onRoute', (r) => {
    if (!r.url.startsWith('/api/')) return; // API 만 (게임 화면 파일 경로 제외)
    for (const m of [r.method].flat()) if (m !== 'HEAD' && m !== 'OPTIONS') registered.push(`${m} ${r.url}`);
  });
  app.decorate('registeredRoutes', registered);
  app.decorateRequest('auth', null);
  app.decorateRequest('ipHash', '');
  app.addHook('onRequest', async (req, reply) => {
    req.ipHash = hmacHex(ctx.config.IP_HASH_SECRET, 'ip:' + req.ip);
    reply.header('x-request-id', req.id);
    reply.header('cache-control', 'no-store');
  });

  await app.register(helmet, { contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }, hsts: ctx.config.COOKIE_SECURE });
  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // 같은 출처·앱(모바일) 요청
      cb(null, ctx.config.corsOrigins.includes(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['content-type', 'authorization', 'x-csrf-token'],
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    global: true,
    max: ctx.config.RATE_LIMIT_GLOBAL_PER_MIN,
    timeWindow: '1 minute',
    keyGenerator: (req) => req.ip,
    errorResponseBuilder: (req) => ({ statusCode: 429, success: false, error: { code: 'RATE_LIMITED', message: MESSAGES.RATE_LIMITED }, requestId: req.id }),
  });

  app.setErrorHandler((e, req, reply) => {
    if (e instanceof AppError) {
      const body: Record<string, unknown> = { code: e.code, message: e.message };
      if (e.details !== undefined) body.details = e.details;
      return reply.status(e.status).send({ success: false, error: body, requestId: req.id });
    }
    const fe = e as { statusCode?: number; code?: string; validation?: unknown };
    if (fe.statusCode === 429) return reply.status(429).send({ success: false, error: { code: 'RATE_LIMITED', message: MESSAGES.RATE_LIMITED }, requestId: req.id });
    if (fe.statusCode === 413 || fe.code === 'FST_ERR_CTP_BODY_TOO_LARGE')
      return reply.status(413).send({ success: false, error: { code: 'PAYLOAD_TOO_LARGE', message: MESSAGES.PAYLOAD_TOO_LARGE }, requestId: req.id });
    if (fe.statusCode && fe.statusCode >= 400 && fe.statusCode < 500)
      return reply.status(fe.statusCode === 415 ? 415 : 400).send({ success: false, error: { code: 'VALIDATION_FAILED', message: MESSAGES.VALIDATION_FAILED }, requestId: req.id });
    // 내부 오류: 자세한 내용은 서버 로그에만 (SQL·접속 정보·스택은 응답에 넣지 않음)
    req.log.error({ err: e }, 'unhandled error');
    return reply.status(500).send({ success: false, error: { code: 'INTERNAL_ERROR', message: MESSAGES.INTERNAL_ERROR }, requestId: req.id });
  });
  app.setNotFoundHandler((req, reply) => reply.status(404).send({ success: false, error: { code: 'NOT_FOUND', message: MESSAGES.NOT_FOUND }, requestId: req.id }));

  await app.register(
    async (api) => {
      registerHealthRoutes(api, ctx);
      registerAuthRoutes(api, ctx);
      registerPlayerRoutes(api, ctx);
      registerParentRoutes(api, ctx);
      registerEntitlementRoutes(api, ctx);
      registerAdminRoutes(api, ctx);
      registerSaveRoutes(api, ctx);
    },
    { prefix: '/api/v1' },
  );
  // 게임 화면 파일 (GAME_STATIC_DIR 가 있을 때만). API 와 같은 주소라 로그인 쿠키를 그대로 쓴다
  if (ctx.config.GAME_STATIC_DIR) await app.register(async (g) => registerGameStatic(g, ctx));
  return app;
}
