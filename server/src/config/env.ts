/**
 * 환경 설정 (ONLINE-01N). 모든 값은 환경 변수에서만 읽고, 시작할 때 검증한다.
 * 환경 구분: LOCAL · TEST · STAGING · PRODUCTION (APP_ENV). 각 환경은 DB 와 비밀키를 따로 쓴다.
 * PRODUCTION 에서는 개발용 기능(Mock 보호자 확인, 파일·메모리 메일, 관리자 초기화, 비보안 쿠키)이 켜져 있으면 시작하지 않는다.
 */
import { z } from 'zod';

const hexSecret = z.string().regex(/^[0-9a-fA-F]{64,}$/, '32바이트 이상 hex 비밀값이 필요합니다 (openssl rand -hex 32)');
const bool = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ENV: z.enum(['LOCAL', 'TEST', 'STAGING', 'PRODUCTION']),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('127.0.0.1'),
  DATABASE_URL: z.string().startsWith('postgresql://'),
  TOKEN_HASH_SECRET: hexSecret,
  CSRF_SECRET: hexSecret,
  IP_HASH_SECRET: hexSecret,
  MFA_ENCRYPTION_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, 'MFA_ENCRYPTION_KEY 는 정확히 32바이트 hex 여야 합니다'),
  CORS_ORIGINS: z.string().default(''),
  APP_BASE_URL: z.string().url(),
  COOKIE_SECURE: bool,
  TRUST_PROXY: bool,
  ADMIN_BOOTSTRAP_ENABLED: bool,
  EMAIL_PROVIDER: z.enum(['file', 'memory', 'none']),
  EMAIL_FILE_DIR: z.string().default('.dev-mail'),
  PARENT_CONSENT_PROVIDER: z.enum(['mock', 'none']),
  /** required: 플레이어는 보호자 동의 후에만 게임 저장 등 사용 / deferred: 보호자 기능은 나중 단계 — 스스로 가입한 플레이어도 바로 플레이 (운영 금지) */
  GUARDIAN_CONSENT_MODE: z.enum(['required', 'deferred']).default('required'),
  /** 게임 화면 파일을 이 서버가 함께 제공할 때 저장소 루트 경로 (비우면 API 만) */
  GAME_STATIC_DIR: z.string().default(''),
  /** 게임 첫 화면 (서버가 온라인 스크립트를 끼워 넣는 파일) */
  GAME_ENTRY: z.string().regex(/^\/[A-Za-z0-9_./-]+\.html$/).default('/proto/index.html'),
  /** 첫 주소(/)에서 보낼 곳. 비우면 GAME_ENTRY. 예: /proto/index.html?theme=c&story=all (프롤로그 켜기) */
  GAME_START: z
    .string()
    .regex(/^(\/[A-Za-z0-9_./-]+\.html(\?[A-Za-z0-9_=&.-]*)?)?$/)
    .default(''),
  /** 게임 폴더에서 열어 줄 최상위 폴더 (쉼표로 구분) */
  GAME_DIRS: z.string().regex(/^[A-Za-z0-9_-]+(,[A-Za-z0-9_-]+)*$/).default('proto,game'),
  SAVE_MAX_BYTES: z.coerce.number().int().min(10_000).max(8_000_000).default(2_000_000),
  SAVE_HISTORY_KEEP: z.coerce.number().int().min(1).max(100).default(20),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  RATE_LIMIT_GLOBAL_PER_MIN: z.coerce.number().int().min(1).default(300),
  RATE_LIMIT_AUTH_PER_MIN: z.coerce.number().int().min(1).default(10),
  LOGIN_LOCK_THRESHOLD: z.coerce.number().int().min(1).default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).default(15),
  PLAYER_PASSWORD_MIN: z.coerce.number().int().min(6).default(8),
  PARENT_PASSWORD_MIN: z.coerce.number().int().min(8).default(10),
  ADMIN_PASSWORD_MIN: z.coerce.number().int().min(12).default(14),
});

export type AppConfig = z.infer<typeof schema> & { corsOrigins: string[]; isProduction: boolean };

export class ConfigError extends Error {}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    // 값 자체는 출력하지 않는다 (비밀값 노출 방지): 항목 이름과 이유만
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new ConfigError(`환경 설정 오류: ${issues}`);
  }
  const c = parsed.data;
  const isProduction = c.APP_ENV === 'PRODUCTION';
  const corsOrigins = c.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  if (isProduction) {
    const bad: string[] = [];
    if (c.NODE_ENV !== 'production') bad.push('NODE_ENV=production 이어야 합니다');
    if (c.PARENT_CONSENT_PROVIDER === 'mock') bad.push('운영 환경에서 Mock 보호자 확인을 쓸 수 없습니다');
    if (c.EMAIL_PROVIDER === 'file' || c.EMAIL_PROVIDER === 'memory') bad.push('운영 환경에서 개발용 메일(file/memory)을 쓸 수 없습니다');
    if (!c.COOKIE_SECURE) bad.push('운영 환경은 COOKIE_SECURE=true 여야 합니다');
    if (c.GUARDIAN_CONSENT_MODE !== 'required') bad.push('운영 환경은 GUARDIAN_CONSENT_MODE=required 여야 합니다 (보호자 동의 없는 플레이 금지)');
    if (c.ADMIN_BOOTSTRAP_ENABLED) bad.push('운영 서버 실행 중에는 ADMIN_BOOTSTRAP_ENABLED=false 여야 합니다 (초기화는 CLI 로만)');
    if (corsOrigins.some((o) => !o.startsWith('https://'))) bad.push('운영 CORS 허용 주소는 https 만');
    if (!c.APP_BASE_URL.startsWith('https://')) bad.push('운영 APP_BASE_URL 은 https 여야 합니다');
    const secrets = [c.TOKEN_HASH_SECRET, c.CSRF_SECRET, c.IP_HASH_SECRET, c.MFA_ENCRYPTION_KEY];
    if (new Set(secrets).size !== secrets.length) bad.push('비밀키는 서로 달라야 합니다');
    if (bad.length) throw new ConfigError(`운영 환경 설정 거부: ${bad.join('; ')}`);
  }
  return { ...c, corsOrigins, isProduction };
}
