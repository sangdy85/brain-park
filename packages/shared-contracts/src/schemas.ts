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
// 게임 저장 전체: localStorage 게임 이름 공간 키(앞머리를 뗀 이름) + IndexedDB 장비 정산 기록. 서버는 내용을 해석하지 않고 원문 그대로 보관한다.
// bp3-v1: Brain Park v3 (proto/index.html, 이름 공간 'bp2lab-v3:<계정>:', 화면 상태 등 계정별 키는 x.* 이름)
// bp2-v1: 이전 두뇌 RPG 시험판 (lab/rpg2-lab.html, 이름 공간 'bp2lab:')
export const SAVE_FORMATS = ['bp3-v1', 'bp2-v1'] as const;
export const SAVE_FORMAT = SAVE_FORMATS[0];
export const SAVE_LS_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9:_.-]{0,100}$/;
export const SAVE_MAX_KEYS = 64;
const idbRows = z.array(z.tuple([z.unknown(), z.unknown()])).max(200_000);

export const gameSaveBundleSchema = z
  .object({
    format: z.enum(SAVE_FORMATS),
    /** 저장 키(이름 공간 앞머리 없음) → 원문 문자열 */
    ls: z
      .record(z.string().regex(SAVE_LS_KEY_PATTERN), z.string())
      .refine((o) => Object.keys(o).length <= SAVE_MAX_KEYS, { message: `저장 키는 ${SAVE_MAX_KEYS}개까지` }),
    /** IndexedDB 장비 정산 기록: 저장소별 [키, 값] 목록 */
    idb: z.object({ meta: idbRows, rec: idbRows, quar: idbRows }).partial().strict(),
  })
  .strict()
  .refine((b) => Object.keys(b.ls).length > 0 || Object.values(b.idb).some((r) => r && r.length > 0), { message: '빈 저장은 올리지 않습니다' });

export const gameSavePutSchema = z
  .object({
    /** 이 기기가 마지막으로 받은(또는 올린) 서버 저장 번호. 처음이면 0 */
    baseRevision: z.number().int().min(0),
    clientId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
    save: gameSaveBundleSchema,
  })
  .strict();

export const gameSaveRestoreSchema = z.object({ revision: z.number().int().min(1), baseRevision: z.number().int().min(0) }).strict();
