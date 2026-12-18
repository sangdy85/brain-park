/**
 * OpenAPI 3.1 명세 생성 (docs/online-platform/openapi.json).
 * 요청 본문 스키마는 서버가 실제로 쓰는 Zod 스키마(shared-contracts)에서 만든다 → 문서와 구현이 어긋나지 않게.
 * tests/integration/openapi.test.ts 가 "서버에 등록된 경로 = 명세의 경로"를 확인한다.
 *   npx tsx src/cli/gen-openapi.ts
 */
import { writeFileSync } from 'node:fs';
import * as C from '@brainpark/shared-contracts';

type Auth = 'none' | 'user' | 'user-optional' | 'admin' | 'admin-mfa-pending';
interface Op {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  summary: string;
  auth: Auth;
  body?: unknown;
  ok: number;
  errors: string[];
  tag: string;
  note?: string;
}

const S = (schema: unknown) => C.toJSONSchema(schema as never, { io: 'input', unrepresentable: 'any' });

export const OPERATIONS: Op[] = [
  { method: 'get', path: '/health', summary: '서버 상태 (DB 미확인)', auth: 'none', ok: 200, errors: [], tag: 'system' },
  { method: 'get', path: '/ready', summary: 'DB 연결·참조 데이터 준비 상태', auth: 'none', ok: 200, errors: ['SERVICE_UNAVAILABLE'], tag: 'system' },
  {
    method: 'post',
    path: '/auth/player/register',
    summary: '플레이어 등록. 로그인 없이 → PENDING_CONSENT + 연결 코드 / 부모 세션 + consent → 보호자 확인 후 ACTIVE·연결',
    auth: 'user-optional',
    body: S(C.playerRegisterSchema),
    ok: 201,
    errors: ['VALIDATION_FAILED', 'PASSWORD_POLICY', 'CONFLICT', 'EMAIL_NOT_VERIFIED', 'GUARDIAN_NOT_VERIFIED', 'FORBIDDEN', 'RATE_LIMITED'],
    tag: 'auth',
  },
  { method: 'post', path: '/auth/parent/register', summary: '부모 회원가입 (응답은 항상 202, 이메일 인증 메일 발송)', auth: 'none', body: S(C.parentRegisterSchema), ok: 202, errors: ['VALIDATION_FAILED', 'PASSWORD_POLICY', 'RATE_LIMITED'], tag: 'auth' },
  { method: 'post', path: '/auth/login', summary: '플레이어·부모 로그인 (web: HttpOnly 쿠키 + csrfToken / mobile: accessToken·refreshToken)', auth: 'none', body: S(C.loginSchema), ok: 200, errors: ['INVALID_CREDENTIALS', 'VALIDATION_FAILED', 'RATE_LIMITED'], tag: 'auth' },
  { method: 'post', path: '/auth/logout', summary: '로그아웃 (서버 세션 폐기)', auth: 'user', ok: 200, errors: ['UNAUTHENTICATED', 'CSRF_FAILED'], tag: 'auth' },
  { method: 'post', path: '/auth/refresh', summary: 'Refresh Token 회전 (재사용 감지 시 세션 전체 폐기)', auth: 'none', body: S(C.refreshSchema), ok: 200, errors: ['TOKEN_INVALID'], tag: 'auth' },
  { method: 'post', path: '/auth/email/verify', summary: '부모 이메일 인증 (1회용, 24시간)', auth: 'none', body: S(C.tokenSchema), ok: 200, errors: ['TOKEN_INVALID'], tag: 'auth' },
  { method: 'post', path: '/auth/password/forgot', summary: '부모 비밀번호 찾기 (응답은 항상 202)', auth: 'none', body: S(C.passwordForgotSchema), ok: 202, errors: ['RATE_LIMITED'], tag: 'auth' },
  { method: 'post', path: '/auth/password/reset', summary: '비밀번호 초기화 (토큰 1회·30분, 모든 세션 폐기)', auth: 'none', body: S(C.passwordResetSchema), ok: 200, errors: ['TOKEN_INVALID', 'PASSWORD_POLICY'], tag: 'auth' },
  { method: 'post', path: '/auth/password/change', summary: '본인 비밀번호 변경 (모든 세션 폐기)', auth: 'user', body: S(C.passwordChangeSchema), ok: 200, errors: ['INVALID_CREDENTIALS', 'PASSWORD_POLICY', 'CSRF_FAILED'], tag: 'auth' },
  { method: 'get', path: '/auth/me', summary: '현재 로그인 계정·역할·권한 (+ 쿠키 세션의 csrfToken)', auth: 'user', ok: 200, errors: ['UNAUTHENTICATED'], tag: 'auth' },
  { method: 'get', path: '/players/me', summary: '플레이어 프로필 (보호자 동의 전이면 restricted:true)', auth: 'user', ok: 200, errors: ['FORBIDDEN'], tag: 'players' },
  { method: 'patch', path: '/players/me', summary: '학습 연령 수정 (보호자 동의 완료 계정만)', auth: 'user', body: S(C.playerUpdateSchema), ok: 200, errors: ['CONSENT_REQUIRED', 'FORBIDDEN'], tag: 'players' },
  { method: 'post', path: '/players/me/link-code', summary: '보호자 연결 코드 발급 (10분, 마지막 코드만 유효)', auth: 'user', ok: 201, errors: ['CONFLICT', 'RATE_LIMITED', 'FORBIDDEN'], tag: 'players' },
  { method: 'get', path: '/players/me/save', summary: '내 두뇌 RPG 저장 받기 (없으면 revision 0, save null)', auth: 'user', ok: 200, errors: ['CONSENT_REQUIRED', 'FORBIDDEN'], tag: 'saves' },
  {
    method: 'put',
    path: '/players/me/save',
    summary: '내 두뇌 RPG 저장 올리기: 기기 저장소 키 + 장비 정산 기록 (baseRevision 이 서버 번호와 같을 때만, 아니면 409 SAVE_CONFLICT + 현재 번호)',
    auth: 'user',
    body: S(C.gameSavePutSchema),
    ok: 200,
    errors: ['SAVE_CONFLICT', 'PAYLOAD_TOO_LARGE', 'CONSENT_REQUIRED', 'CSRF_FAILED', 'FORBIDDEN'],
    tag: 'saves',
  },
  { method: 'get', path: '/players/me/save/revisions', summary: '보관된 이전 저장 목록 (최근 SAVE_HISTORY_KEEP 개)', auth: 'user', ok: 200, errors: ['CONSENT_REQUIRED', 'FORBIDDEN'], tag: 'saves' },
  { method: 'post', path: '/players/me/save/restore', summary: '이전 저장을 새 번호로 되돌리기', auth: 'user', body: S(C.gameSaveRestoreSchema), ok: 200, errors: ['SAVE_CONFLICT', 'NOT_FOUND', 'CONSENT_REQUIRED', 'CSRF_FAILED', 'FORBIDDEN'], tag: 'saves' },
  { method: 'get', path: '/parents/me', summary: '부모 프로필', auth: 'user', ok: 200, errors: ['FORBIDDEN'], tag: 'parents' },
  { method: 'get', path: '/parents/children', summary: '연결된(ACTIVE) 자녀 목록 + 보호자 확인 대기 요청(자녀 정보 없음)', auth: 'user', ok: 200, errors: ['FORBIDDEN'], tag: 'parents' },
  { method: 'get', path: '/parents/children/{id}', summary: '연결된 자녀 상세 (다른 가정·해제·대기 → 404)', auth: 'user', ok: 200, errors: ['NOT_FOUND', 'FORBIDDEN'], tag: 'parents' },
  { method: 'patch', path: '/parents/children/{id}', summary: '연결된 자녀 학습 연령 수정', auth: 'user', body: S(C.childUpdateSchema), ok: 200, errors: ['NOT_FOUND', 'FORBIDDEN'], tag: 'parents' },
  { method: 'delete', path: '/parents/children/{id}', summary: '연결 해제 (REVOKED + 이 보호자의 동의 철회 → 자녀 제한 상태)', auth: 'user', ok: 200, errors: ['NOT_FOUND'], tag: 'parents' },
  { method: 'post', path: '/parents/children/link-request', summary: '연결 코드 입력 → PENDING 연결 (코드 소모, 자녀 정보 미반환)', auth: 'user', body: S(C.linkRequestSchema), ok: 201, errors: ['TOKEN_INVALID', 'CONFLICT', 'EMAIL_NOT_VERIFIED', 'RATE_LIMITED'], tag: 'parents' },
  { method: 'post', path: '/parents/children/link-confirm', summary: '보호자 확인·동의 → ACTIVE (동시 요청 중 하나만 성공)', auth: 'user', body: S(C.linkConfirmSchema), ok: 200, errors: ['GUARDIAN_NOT_VERIFIED', 'CONFLICT', 'NOT_FOUND', 'TOKEN_INVALID'], tag: 'parents' },
  { method: 'post', path: '/parents/children/{id}/consent/withdraw', summary: '보호자 동의 철회 (기록 보존, 자녀 제한 상태)', auth: 'user', ok: 200, errors: ['NOT_FOUND'], tag: 'parents' },
  { method: 'post', path: '/parents/children/{id}/password-reset', summary: '보호자를 통한 자녀 비밀번호 초기화 (자녀 세션 폐기)', auth: 'user', body: S(C.childPasswordResetSchema), ok: 200, errors: ['NOT_FOUND', 'PASSWORD_POLICY'], tag: 'parents' },
  { method: 'get', path: '/entitlements/me', summary: '본인 기능 권한 (서버 계산, 플레이어는 모두 false)', auth: 'user', ok: 200, errors: [], tag: 'entitlements' },
  { method: 'get', path: '/entitlements/me/{feature}', summary: '기능 하나 이용 가능 여부', auth: 'user', ok: 200, errors: ['VALIDATION_FAILED'], tag: 'entitlements' },
  { method: 'post', path: '/admin/auth/login', summary: '관리자 로그인 1단계 (비밀번호) → MFA 대기 세션', auth: 'none', body: S(C.adminLoginSchema), ok: 200, errors: ['INVALID_CREDENTIALS', 'MFA_REQUIRED'], tag: 'admin' },
  { method: 'post', path: '/admin/auth/mfa/verify', summary: '관리자 로그인 2단계 (TOTP). 성공 시 토큰 교체', auth: 'admin-mfa-pending', body: S(C.mfaVerifySchema), ok: 200, errors: ['INVALID_CREDENTIALS', 'CONFLICT'], tag: 'admin' },
  { method: 'post', path: '/admin/auth/logout', summary: '관리자 로그아웃', auth: 'admin-mfa-pending', ok: 200, errors: [], tag: 'admin' },
  { method: 'get', path: '/admin/me', summary: '관리자 권한 확인', auth: 'admin', ok: 200, errors: ['FORBIDDEN', 'MFA_REQUIRED'], tag: 'admin' },
  { method: 'post', path: '/admin/admins', summary: '관리자 계정 생성 (최고 관리자, 초기 비밀번호·MFA 1회 표시)', auth: 'admin', body: S(C.adminCreateSchema), ok: 201, errors: ['FORBIDDEN', 'CONFLICT'], tag: 'admin' },
  { method: 'get', path: '/admin/audit-logs', summary: '감사 로그 조회 (조회도 기록)', auth: 'admin', ok: 200, errors: ['FORBIDDEN'], tag: 'admin' },
  { method: 'get', path: '/admin/accounts/{id}', summary: '회원 정보 조회 (개인정보 접근 감사 기록)', auth: 'admin', ok: 200, errors: ['FORBIDDEN', 'NOT_FOUND'], tag: 'admin' },
  { method: 'post', path: '/admin/accounts/{id}/suspend', summary: '회원 정지 (세션 전부 폐기)', auth: 'admin', body: S(C.adminReasonSchema), ok: 200, errors: ['FORBIDDEN', 'NOT_FOUND', 'CONFLICT'], tag: 'admin' },
  { method: 'post', path: '/admin/accounts/{id}/unsuspend', summary: '정지 해제 (동의·이메일 상태로 복귀)', auth: 'admin', body: S(C.adminReasonSchema), ok: 200, errors: ['FORBIDDEN', 'NOT_FOUND', 'CONFLICT'], tag: 'admin' },
  { method: 'post', path: '/admin/subscriptions/dev-grant', summary: '개발·시험용 구독 부여 (결제 없음, PRODUCTION 차단)', auth: 'admin', body: S(C.devGrantSchema), ok: 201, errors: ['FORBIDDEN', 'NOT_FOUND', 'NOT_AVAILABLE_IN_ENVIRONMENT'], tag: 'admin' },
  { method: 'post', path: '/admin/subscriptions/{id}/expire', summary: '구독 만료 처리', auth: 'admin', body: S(C.adminReasonSchema), ok: 200, errors: ['FORBIDDEN', 'NOT_FOUND'], tag: 'admin' },
];

/** 후속 단계 API: 설계만 (서버에 없음, 호출하면 404). x-status: designed-only */
export const DESIGNED_ONLY = [
  'GET /characters',
  'POST /characters',
  'GET /characters/{id}',
  'GET /characters/{id}/state',
  'POST /characters/{id}/actions',
  'GET /characters/{id}/inventory',
  'POST /battles/start',
  'POST /battles/{id}/actions',
  'POST /battles/{id}/finish',
  'GET /kingdoms/{id}',
  'POST /kingdoms/{id}/buildings/upgrade',
  'POST /kingdoms/{id}/production/claim',
  'GET /learning/history',
  'GET /learning/reports',
  'POST /learning/attempts',
  'GET /parents/question-banks',
  'POST /parents/questions',
  'PATCH /parents/questions/{id}',
  'POST /parents/assignments',
  'GET /subscriptions/plans',
  'GET /subscriptions/me',
  'POST /subscriptions/checkout',
];

const security: Record<Auth, object[] | undefined> = {
  none: [],
  user: [{ userCookie: [] }, { bearer: [] }],
  'user-optional': [{}, { userCookie: [] }, { bearer: [] }],
  admin: [{ adminCookie: [] }, { bearer: [] }],
  'admin-mfa-pending': [{ adminCookie: [] }, { bearer: [] }],
};

export function buildSpec() {
  const paths: Record<string, Record<string, object>> = {};
  const errRef = { $ref: '#/components/schemas/Error' };
  for (const op of OPERATIONS) {
    const params = [...op.path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: 'path', required: true, schema: m[1] === 'feature' ? { type: 'string', enum: Object.keys(C.FEATURES) } : { type: 'string', format: 'uuid' } }));
    const responses: Record<string, object> = { [op.ok]: { description: '성공', content: { 'application/json': { schema: { $ref: '#/components/schemas/Success' } } } } };
    for (const e of op.errors) {
      const st = String(C.ERROR_CODES[e as C.ErrorCode]);
      responses[st] ??= { description: '', content: { 'application/json': { schema: errRef } } };
      (responses[st] as { description: string }).description = [(responses[st] as { description: string }).description, e].filter(Boolean).join(', ');
    }
    responses['500'] = { description: 'INTERNAL_ERROR (내부 정보 미노출)', content: { 'application/json': { schema: errRef } } };
    (paths[op.path] ??= {})[op.method] = {
      tags: [op.tag],
      summary: op.summary,
      'x-status': 'implemented',
      security: security[op.auth],
      ...(params.length ? { parameters: params } : {}),
      ...(op.body ? { requestBody: { required: true, content: { 'application/json': { schema: op.body } } } } : {}),
      responses,
      ...(op.auth === 'user' || op.auth === 'admin' ? { 'x-csrf': '쿠키 세션의 POST/PATCH/DELETE 는 X-CSRF-Token 헤더 필요' } : {}),
    };
  }
  for (const d of DESIGNED_ONLY) {
    const [m, p] = d.split(' ') as [string, string];
    (paths[p] ??= {})[m.toLowerCase()] = {
      tags: ['designed-only'],
      summary: '후속 단계 설계 전용 (ONLINE-01 에서 구현하지 않음: 호출하면 404)',
      'x-status': 'designed-only',
      responses: { '404': { description: '구현되지 않음', content: { 'application/json': { schema: errRef } } } },
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Brain Park Online API', version: '0.1.0-online01', description: 'ONLINE-01: 회원·인증·권한·부모 자녀 연결·구독 권한 기반. 모든 시각은 UTC ISO-8601.' },
    servers: [{ url: '/api/v1' }],
    components: {
      securitySchemes: {
        userCookie: { type: 'apiKey', in: 'cookie', name: 'bp_sid' },
        adminCookie: { type: 'apiKey', in: 'cookie', name: 'bp_admin_sid' },
        bearer: { type: 'http', scheme: 'bearer', description: '모바일 Access Token (15분) / 관리자 모바일 MFA 토큰' },
      },
      schemas: {
        Success: { type: 'object', required: ['success', 'data', 'requestId'], properties: { success: { const: true }, data: {}, requestId: { type: 'string' } } },
        Error: {
          type: 'object',
          required: ['success', 'error', 'requestId'],
          properties: {
            success: { const: false },
            error: { type: 'object', required: ['code', 'message'], properties: { code: { type: 'string', enum: Object.keys(C.ERROR_CODES) }, message: { type: 'string' }, details: {} } },
            requestId: { type: 'string' },
          },
        },
      },
    },
    paths,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = process.argv[2] ?? '../docs/online-platform/openapi.json';
  writeFileSync(out, JSON.stringify(buildSpec(), null, 2) + '\n');
  console.log('wrote', out, OPERATIONS.length, 'implemented +', DESIGNED_ONLY.length, 'designed-only');
}
