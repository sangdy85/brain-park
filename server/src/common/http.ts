import type { FastifyReply, FastifyRequest } from 'fastify';
import type { ZodType } from 'zod';
import { err } from './errors.ts';

/** 성공 응답 형식: { success: true, data, requestId } */
export function ok<T>(req: FastifyRequest, reply: FastifyReply, data: T, status = 200) {
  return reply.status(status).send({ success: true, data, requestId: req.id });
}

/** 입력 검증. 실패하면 어떤 필드가 틀렸는지만 알려 준다 (입력값 자체는 되돌려 주지 않음) */
export function parse<T>(schema: ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input ?? {});
  if (!r.success) {
    throw err(
      'VALIDATION_FAILED',
      undefined,
      r.error.issues.map((i) => ({ path: i.path.join('.'), code: i.code })),
    );
  }
  return r.data;
}

export const uuidParam = (req: FastifyRequest, name = 'id'): string => {
  const v = (req.params as Record<string, string>)[name];
  if (!v || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) throw err('NOT_FOUND');
  return v.toLowerCase();
};
