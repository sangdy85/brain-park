import { ERROR_CODES, type ErrorCode } from '@brainpark/shared-contracts';

/** 사용자에게 보여 줄 수 있는 오류. 내부 오류(SQL·스택)는 INTERNAL_ERROR 로만 응답한다 */
export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.status = ERROR_CODES[code];
  }
}

export const MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_FAILED: '입력값이 올바르지 않습니다.',
  PASSWORD_POLICY: '비밀번호 규칙에 맞지 않습니다.',
  UNAUTHENTICATED: '로그인이 필요합니다.',
  INVALID_CREDENTIALS: '아이디 또는 비밀번호가 올바르지 않습니다.',
  TOKEN_INVALID: '유효하지 않거나 만료된 요청입니다.',
  MFA_REQUIRED: '추가 인증이 필요합니다.',
  CSRF_FAILED: '요청을 확인할 수 없습니다. 다시 시도해 주세요.',
  FORBIDDEN: '접근 권한이 없습니다.',
  CONSENT_REQUIRED: '보호자 동의가 필요합니다.',
  EMAIL_NOT_VERIFIED: '이메일 인증이 필요합니다.',
  GUARDIAN_NOT_VERIFIED: '보호자 확인이 완료되지 않았습니다.',
  ENTITLEMENT_REQUIRED: '이용 권한이 없는 기능입니다.',
  NOT_AVAILABLE_IN_ENVIRONMENT: '이 환경에서는 사용할 수 없는 기능입니다.',
  NOT_FOUND: '대상을 찾을 수 없습니다.',
  CONFLICT: '이미 처리되었거나 사용할 수 없는 요청입니다.',
  SAVE_CONFLICT: '다른 기기에서 더 최근에 저장했습니다.',
  PAYLOAD_TOO_LARGE: '요청이 너무 큽니다.',
  RATE_LIMITED: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
  INTERNAL_ERROR: '일시적인 오류가 발생했습니다.',
  SERVICE_UNAVAILABLE: '서비스를 일시적으로 사용할 수 없습니다.',
};

export const err = (code: ErrorCode, message?: string, details?: unknown) => new AppError(code, message ?? MESSAGES[code], details);
