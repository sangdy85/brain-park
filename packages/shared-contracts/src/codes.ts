// ---------- 계정 ----------
export const ACCOUNT_TYPES = ['PLAYER', 'PARENT', 'ADMIN'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_STATUSES = ['PENDING_CONSENT', 'PENDING_EMAIL', 'ACTIVE', 'SUSPENDED', 'DELETED'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const LINK_STATUSES = ['PENDING', 'ACTIVE', 'REVOKED', 'EXPIRED'] as const;
export type LinkStatus = (typeof LINK_STATUSES)[number];

/** 기존 게임(rpg2/data.js CLASSES)의 직업 ID 와 같다: 검사·궁수·마법사·도사 */
export const JOB_CODES = ['sword', 'archer', 'mage', 'tao'] as const;
export type JobCode = (typeof JOB_CODES)[number];

/** 학습 연령: 6·7·8·9·10(10세 이상). 기존 미니게임 연령 단계(rpg2/mg2-core.js AGES)와 같다. 법적 연령이 아니다 */
export const LEARNING_AGES = [6, 7, 8, 9, 10] as const;

// ---------- 역할 ----------
export const PLAYER_ROLE = 'PLAYER' as const;
export const PARENT_ROLE = 'PARENT' as const;
export const ADMIN_ROLES = [
  'SUPER_ADMIN',
  'GAME_OPERATOR',
  'EDUCATION_OPERATOR',
  'CUSTOMER_SUPPORT',
  'BILLING_OPERATOR',
  'ANALYTICS_VIEWER',
] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
export type RoleCode = typeof PLAYER_ROLE | typeof PARENT_ROLE | AdminRole;

// ---------- 권한 ----------
export const PERMISSIONS = {
  'self.read': '본인 정보 조회',
  'self.update': '본인 정보 수정',
  'game.play': '게임 플레이 (ONLINE-02 이후 연결)',
  'character.own.create': '본인 캐릭터 생성 (ONLINE-02 이후 연결)',
  'game.own.data': '본인 게임 데이터 (ONLINE-02 이후 연결)',
  'player.link.request': '보호자 연결 코드 발급',
  'parent.children.link': '자녀 계정 연결·생성',
  'parent.children.read': '연결된 자녀 정보 조회',
  'parent.children.manage': '연결된 자녀 관리 (학습 연령·비밀번호 초기화·연결 해제)',
  'learning.own.read': '본인 학습 기록 (후속 단계)',
  'learning.children.read': '연결 자녀 학습 기록 (후속 단계)',
  'subscription.own.use': '본인 구독·기능 권한 조회',
  'custom_question.use': '개인 문제 출제 (기능 권한 별도 필요, 후속 단계)',
  'admin.access': '관리자 영역 접근',
  'admin.admins.manage': '관리자 계정 생성·권한 관리',
  'admin.audit.read': '감사 로그 조회',
  'admin.accounts.read': '회원 정보 조회 (감사 기록)',
  'admin.accounts.suspend': '회원 정지·해제',
  'admin.game.manage': '게임 콘텐츠·밸런스 관리 (후속 단계)',
  'admin.education.manage': '공식 문제은행·교육 콘텐츠 관리 (후속 단계)',
  'admin.billing.manage': '구독·결제·환불 관리 (이번 단계: 개발용 구독 부여만)',
  'admin.analytics.read': '집계 통계 조회 (후속 단계)',
} as const;
export type PermissionCode = keyof typeof PERMISSIONS;

/**
 * 역할별 권한 (기본 거부: 여기에 없는 권한은 허용하지 않는다).
 * SUPER_ADMIN 에게도 모든 권한을 주지 않는다 (지침 5.4): 게임 밸런스·교육·결제는 각 운영 역할만.
 */
export const ROLE_PERMISSIONS: Record<RoleCode, readonly PermissionCode[]> = {
  PLAYER: ['self.read', 'self.update', 'game.play', 'character.own.create', 'game.own.data', 'player.link.request', 'learning.own.read'],
  PARENT: [
    'self.read',
    'self.update',
    'parent.children.link',
    'parent.children.read',
    'parent.children.manage',
    'learning.children.read',
    'subscription.own.use',
    'custom_question.use',
  ],
  SUPER_ADMIN: ['self.read', 'self.update', 'admin.access', 'admin.admins.manage', 'admin.audit.read', 'admin.accounts.read', 'admin.accounts.suspend', 'admin.analytics.read'],
  GAME_OPERATOR: ['self.read', 'self.update', 'admin.access', 'admin.game.manage'],
  EDUCATION_OPERATOR: ['self.read', 'self.update', 'admin.access', 'admin.education.manage'],
  CUSTOMER_SUPPORT: ['self.read', 'self.update', 'admin.access', 'admin.accounts.read', 'admin.accounts.suspend'],
  BILLING_OPERATOR: ['self.read', 'self.update', 'admin.access', 'admin.billing.manage'],
  ANALYTICS_VIEWER: ['self.read', 'self.update', 'admin.access', 'admin.analytics.read'],
};

// ---------- 구독 기능 권한 (지침 12) ----------
export const FEATURES = {
  PARENT_BASIC_DASHBOARD: { free: true, description: '기본 자녀 학습 현황' },
  PARENT_PLAY_TIME_CONTROL: { free: true, description: '안전을 위한 플레이 시간 관리 (무료)' },
  CUSTOM_QUESTION_CREATE: { free: false, description: '개인 문제 등록' },
  CUSTOM_QUESTION_EDIT: { free: false, description: '개인 문제 수정' },
  CUSTOM_QUESTION_ASSIGN: { free: false, description: '개인 문제 출제' },
  CUSTOM_QUESTION_BULK_IMPORT: { free: false, description: '문제 일괄 등록' },
  LEARNING_ASSIGNMENT_CREATE: { free: false, description: '학습 과제 설정' },
  LEARNING_REPORT_ADVANCED: { free: false, description: '상세 학습 분석' },
  WRONG_ANSWER_REVIEW: { free: false, description: '오답 복습 관리' },
  LEARNING_DUNGEON_ACCESS: { free: false, description: '학습 던전 (후속 단계)' },
  AI_QUESTION_GENERATION: { free: false, description: 'AI 문제 초안 생성 (후속 단계)' },
} as const;
export type FeatureCode = keyof typeof FEATURES;

/** 개발용 상품 구분. 가격·한도는 확정하지 않는다 (null = 미정) */
export const PLAN_CODES = ['FREE', 'PLUS', 'FAMILY'] as const;
export type PlanCode = (typeof PLAN_CODES)[number];
export const PLAN_FEATURES: Record<PlanCode, readonly FeatureCode[]> = {
  FREE: ['PARENT_BASIC_DASHBOARD', 'PARENT_PLAY_TIME_CONTROL'],
  PLUS: [
    'PARENT_BASIC_DASHBOARD',
    'PARENT_PLAY_TIME_CONTROL',
    'CUSTOM_QUESTION_CREATE',
    'CUSTOM_QUESTION_EDIT',
    'CUSTOM_QUESTION_ASSIGN',
    'LEARNING_ASSIGNMENT_CREATE',
    'LEARNING_REPORT_ADVANCED',
    'WRONG_ANSWER_REVIEW',
  ],
  FAMILY: [
    'PARENT_BASIC_DASHBOARD',
    'PARENT_PLAY_TIME_CONTROL',
    'CUSTOM_QUESTION_CREATE',
    'CUSTOM_QUESTION_EDIT',
    'CUSTOM_QUESTION_ASSIGN',
    'CUSTOM_QUESTION_BULK_IMPORT',
    'LEARNING_ASSIGNMENT_CREATE',
    'LEARNING_REPORT_ADVANCED',
    'WRONG_ANSWER_REVIEW',
  ],
};

// ---------- 보호자 동의 ----------
/** 동의 항목 코드 (동의 문서 본문·법률 검토는 운영 출시 전 별도 승인) */
export const CONSENT_ITEMS = ['ACCOUNT_CREATE', 'LEARNING_RECORD', 'GAME_PROGRESS'] as const;
export type ConsentItem = (typeof CONSENT_ITEMS)[number];

// ---------- 오류 코드 ----------
export const ERROR_CODES = {
  VALIDATION_FAILED: 400,
  PASSWORD_POLICY: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  TOKEN_INVALID: 401,
  MFA_REQUIRED: 401,
  CSRF_FAILED: 403,
  FORBIDDEN: 403,
  CONSENT_REQUIRED: 403,
  EMAIL_NOT_VERIFIED: 403,
  GUARDIAN_NOT_VERIFIED: 403,
  ENTITLEMENT_REQUIRED: 403,
  NOT_AVAILABLE_IN_ENVIRONMENT: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  SAVE_CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;
export type ErrorCode = keyof typeof ERROR_CODES;

export interface ErrorResponse {
  success: false;
  error: { code: ErrorCode; message: string; details?: unknown };
  requestId: string;
}
export interface SuccessResponse<T> {
  success: true;
  data: T;
  requestId: string;
}
