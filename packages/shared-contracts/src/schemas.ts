/**
 * 요청 스키마 (Zod). 서버는 이 스키마로 입력을 검증하고, 알 수 없는 필드는 거부한다(strict).
 * → 요청 본문에 role·accountType·plan 등을 넣어 권한을 바꾸려는 시도는 VALIDATION_FAILED 로 막힌다.
 */
import { z } from 'zod';
import { CONSENT_ITEMS, FEATURES, PLAN_CODES, ADMIN_ROLES } from './codes.ts';

/** 비밀번호: 최대 128자 (Argon2id 입력 상한을 넉넉하게). 최소 길이는 계정 유형별로 서버 정책에서 검사 */
export const passwordSchema = z.string().min(1).max(128);

/** 플레이어·관리자 로그인 ID: 영문 소문자·숫자·밑줄·하이픈 4~20자 (서버가 소문자로 정규화). 캐릭터 닉네임과 별개 */
export const loginIdSchema = z
  .string()
  .trim()
  .min(4)
  .max(20)
  .regex(/^[A-Za-z0-9_-]+$/, '영문·숫자·밑줄·하이픈만 사용할 수 있습니다.');

export const emailSchema = z.string().trim().max(254).pipe(z.email());

export const learningAgeSchema = z.number().int().min(6).max(10);

export const consentInputSchema = z
  .object({
    documentVersion: z.string().min(1).max(40),
    items: z.array(z.enum(CONSENT_ITEMS)).min(1),
    /** 확인 수단별 증빙 (Mock: 개발·테스트 전용 토큰) */
    verification: z.object({ method: z.string().min(1).max(40), token: z.string().min(1).max(200) }).strict(),
  })
  .strict();

export const playerRegisterSchema = z
  .object({
    loginId: loginIdSchema,
    password: passwordSchema,
    learningAge: learningAgeSchema,
    /** 부모 세션으로 호출할 때만 (방식 A: 부모가 자녀 계정 생성) */
    consent: consentInputSchema.optional(),
  })
  .strict();

export const parentRegisterSchema = z.object({ email: emailSchema, password: passwordSchema }).strict();

export const loginSchema = z
  .object({
    accountType: z.enum(['PLAYER', 'PARENT']),
    identifier: z.string().trim().min(1).max(254),
    password: passwordSchema,
    client: z.enum(['web', 'mobile']).default('web'),
  })
  .strict();

export const adminLoginSchema = z
  .object({ loginId: loginIdSchema, password: passwordSchema, client: z.enum(['web', 'mobile']).default('web') })
  .strict();

export const mfaVerifySchema = z.object({ code: z.string().regex(/^\d{6}$/) }).strict();

export const refreshSchema = z.object({ refreshToken: z.string().min(20).max(200) }).strict();

export const tokenSchema = z.object({ token: z.string().min(20).max(200) }).strict();

export const passwordChangeSchema = z.object({ currentPassword: passwordSchema, newPassword: passwordSchema }).strict();

export const passwordForgotSchema = z.object({ email: emailSchema }).strict();

export const passwordResetSchema = z.object({ token: z.string().min(20).max(200), newPassword: passwordSchema }).strict();

export const linkRequestSchema = z.object({ code: z.string().trim().min(6).max(20) }).strict();

export const linkConfirmSchema = z.object({ linkId: z.uuid(), consent: consentInputSchema }).strict();

export const childUpdateSchema = z.object({ learningAge: learningAgeSchema }).strict();

export const childPasswordResetSchema = z.object({ newPassword: passwordSchema }).strict();

export const playerUpdateSchema = z.object({ learningAge: learningAgeSchema }).strict();

export const featureCodeSchema = z.enum(Object.keys(FEATURES) as [keyof typeof FEATURES, ...(keyof typeof FEATURES)[]]);

export const devGrantSchema = z
  .object({
    parentAccountId: z.uuid(),
    planCode: z.enum(PLAN_CODES).exclude(['FREE']),
    days: z.number().int().min(1).max(366),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export const adminReasonSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();

export const adminCreateSchema = z
  .object({
    loginId: loginIdSchema,
    roles: z.array(z.enum(ADMIN_ROLES)).min(1).max(ADMIN_ROLES.length),
    isTestAccount: z.boolean().default(false),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export type PlayerRegisterInput = z.infer<typeof playerRegisterSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ConsentInput = z.infer<typeof consentInputSchema>;

// ----- 게임 저장 (계정별 클라우드 저장) -----
/** 서버에 올리는 브라우저 저장 키: 운영 게임 키(brainpark-*)만. 시험 화면(lab) 키는 받지 않는다 */
export const SAVE_KEY_PATTERN = /^brainpark-(?!.*lab)[a-z0-9][a-z0-9-]{0,59}$/;
export const SAVE_MAX_KEYS = 32;

export const gameSavePutSchema = z
  .object({
    /** 이 기기가 마지막으로 받은(또는 올린) 서버 저장 번호. 처음이면 0 */
    baseRevision: z.number().int().min(0),
    clientId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
    /** 저장 키 → 원문 문자열 (게임이 localStorage 에 쓴 값 그대로) */
    keys: z
      .record(z.string().regex(SAVE_KEY_PATTERN), z.string())
      .refine((o) => Object.keys(o).length >= 1 && Object.keys(o).length <= SAVE_MAX_KEYS, { message: `저장 키는 1~${SAVE_MAX_KEYS}개` }),
  })
  .strict();

export const gameSaveRestoreSchema = z.object({ revision: z.number().int().min(1), baseRevision: z.number().int().min(0) }).strict();
