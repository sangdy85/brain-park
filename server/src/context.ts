import type { AppConfig } from './config/env.ts';
import type { Db } from './db.ts';
import type { Mailer } from './modules/notify/email.ts';
import type { ConsentVerifier } from './modules/parents/consent-provider.ts';

/** 서버 전체가 함께 쓰는 의존성. 테스트는 시계(now)·메일·보호자 확인을 바꿔 끼운다 */
export interface AppContext {
  config: AppConfig;
  db: Db;
  mailer: Mailer;
  consent: ConsentVerifier;
  now: () => Date;
}

export interface AuthState {
  sessionId: string;
  via: 'cookie' | 'bearer';
  accountId: string;
  accountType: 'PLAYER' | 'PARENT' | 'ADMIN';
  status: string;
  roles: string[];
  permissions: Set<string>;
  mfaPending: boolean;
}

declare module 'fastify' {
  interface FastifyInstance {
    registeredRoutes: string[];
  }
  interface FastifyRequest {
    auth: AuthState | null;
    ipHash: string;
  }
}
