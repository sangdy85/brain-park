# 10. 구독 기능 권한 (ONLINE-01J)

## 1. 구현 (결제 없음)

- 단일 `isPremium` 없음. **기능 코드 단위**(`features` 11개)로 계산.
- 계산 위치: 서버 `computeEntitlements()` — 무료 기능(`is_free`) + 활성 구독(ACTIVE, 기간 안, 현재 환경)의 상품 기능. 클라이언트 값은 받지 않음.
- API: `GET /entitlements/me`, `GET /entitlements/me/{feature}` (읽기 전용).
- 개발용 부여: `POST /admin/subscriptions/dev-grant` (결제 관리자만, 감사 기록), `POST /admin/subscriptions/{id}/expire`.
- 유료 기능 API 가 생기면 `hasFeature()` 로 `ENTITLEMENT_REQUIRED` 반환.

## 2. 상품 (개발용, 가격·한도 미정)

| 기능 | FREE | PLUS | FAMILY |
|---|---|---|---|
| PARENT_BASIC_DASHBOARD | ✓ | ✓ | ✓ |
| PARENT_PLAY_TIME_CONTROL (안전 기능, 무료) | ✓ | ✓ | ✓ |
| CUSTOM_QUESTION_CREATE / EDIT / ASSIGN | | ✓ | ✓ |
| CUSTOM_QUESTION_BULK_IMPORT | | | ✓ |
| LEARNING_ASSIGNMENT_CREATE | | ✓ | ✓ |
| LEARNING_REPORT_ADVANCED | | ✓ | ✓ |
| WRONG_ANSWER_REVIEW | | ✓ | ✓ |
| LEARNING_DUNGEON_ACCESS, AI_QUESTION_GENERATION | | | (후속) |

PLUS·FAMILY 구성은 개발 검증용 임시안이며 실제 상품 구성·가격·한도(문제 등록 수, 적용 자녀 수, AI 생성 횟수)는 사용자 결정 항목. 한도는 `plan_features.usage_limit`(현재 모두 NULL=미정), 사용량은 후속 `entitlement_usage`.

## 3. 무료로 보장 (구독과 무관)

기본 RPG, 미니게임 15종, 캐릭터 생성·육성, 게임 저장, 기본 자녀 연결, 기본 학습 현황, 플레이 시간 관리, 개인정보 열람·삭제, 보호자 동의·철회. 플레이어 계정·기본 캐릭터 생성은 부모 구독과 연동하지 않는다.

## 4. 운영 환경 차단 (ENT-08)

1. `dev-grant` API: `APP_ENV=PRODUCTION` 이면 `NOT_AVAILABLE_IN_ENVIRONMENT` + 실패 감사 기록
2. 권한 계산: PRODUCTION 에서는 `source=DEV_GRANT`·`is_dev_only` 상품·다른 환경에서 만든 구독을 계산에 넣지 않음 (DB 를 잘못 복제해도 효력 없음)

## 5. 만료 정책

- 기본 게임·캐릭터·학습 기록·부모가 등록한 문제: 유지 (삭제 없음)
- 유료 기능만 차단 (ENT-05·06 검증)
- 재구독하면 기존 데이터 그대로 사용
- 만료 후 읽기·출제·수정 범위 세부는 구독 시스템 단계에서 결정

## 6. 결제 (논리 설계만)

- 결제 화면은 부모 영역에서만. 자녀 화면에서 결제 유도 금지.
- 상태는 서버 검증, 결제사 Webhook 서명 검증 + `payment_events.event_id UNIQUE`(중복 처리 방지), 카드번호·CVC 저장 금지(결제사 토큰만).
- 플랫폼별 정책(구글 플레이 결제 정책·앱스토어 인앱 결제) 검토 필요 — 결제사 선택은 비용이 드는 외부 서비스라 **사용자 승인 항목**.
