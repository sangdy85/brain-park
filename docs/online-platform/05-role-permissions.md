# 05. 역할·권한 (ONLINE-01D)

원본: `packages/shared-contracts/src/codes.ts` (`PERMISSIONS`, `ROLE_PERMISSIONS`) → 마이그레이션 `reference_data` → 서버는 DB 의 `role_permissions` 로 검사. 코드와 DB 가 같은지 테스트 STAB-05 가 확인.

## 1. 원칙

- 기본 거부. 라우트가 요구한 권한이 역할에 없으면 `403 FORBIDDEN`.
- 계정 유형 확인 + **데이터 소유권**(부모 ↔ ACTIVE 연결 자녀)을 DB 조건으로 확인. 다른 가정 자녀는 `404` (존재 여부도 숨김).
- 화면에서 메뉴 숨김은 보안으로 보지 않는다.
- 요청 본문·헤더로 역할·계정 유형·구독 상품을 바꿀 수 있는 경로가 없다 (스키마가 알 수 없는 필드 거부, RBAC-06·09).
- 최고 관리자에게도 모든 권한을 주지 않는다 (게임 밸런스·교육·결제는 각 운영 역할만).

## 2. 권한 매트릭스 (지침 6.2 ↔ 실제 구현)

| 기능 | PLAYER | PARENT | ADMIN | 실제 상태 |
|---|---|---|---|---|
| 본인 정보 조회 | 허용 `/players/me` | 허용 `/parents/me` | 허용 `/admin/me` | 구현 |
| 본인 정보 수정 | 허용 (동의 완료 후) | 허용 (비밀번호 변경) | 허용 (비밀번호 변경) | 구현 |
| 게임 플레이 | 허용 (`game.play`) | 불가 | 별도 테스트 | 권한만 정의 (게임 연결은 ONLINE-02) |
| 본인 캐릭터 생성 | 허용 (`character.own.create`) | 불가 | 제한적 관리 | 권한만 정의 |
| 본인 게임 데이터 | 허용 | 연결 자녀 조회 | 권한별 | 권한만 정의 |
| 자녀 계정 연결 | 요청 (`player.link.request` 코드 발급) | 허용 (`parent.children.link`) | 권한별 | 구현 |
| 자녀 학습 기록 | 본인 | 연결 자녀 | 권한별 | 권한만 정의 |
| 개인 문제 출제 | 불가 | 이용권한 필요 (`custom_question.use` + 기능 권한) | 관리 권한 | 권한·기능 권한 계산만 |
| 구독 상품 이용 | 불가 | 허용 (`subscription.own.use`) | 관리 권한 (`admin.billing.manage`) | 권한 계산 구현, 결제 없음 |
| 공식 문제 관리 | 불가 | 불가 | 교육 관리자 (`admin.education.manage`) | 권한만 정의 |
| 게임 밸런스 수정 | 불가 | 불가 | 게임 관리자 (`admin.game.manage`) | 권한만 정의 |
| 관리자 계정 생성 | 불가 | 불가 | 최고 관리자 (`admin.admins.manage`) | 구현 |

## 3. 역할별 권한 (DB 실제 값)

| 역할 | 권한 |
|---|---|
| PLAYER | self.read, self.update, game.play, character.own.create, game.own.data, player.link.request, learning.own.read |
| PARENT | self.read, self.update, parent.children.link, parent.children.read, parent.children.manage, learning.children.read, subscription.own.use, custom_question.use |
| SUPER_ADMIN | self.read, self.update, admin.access, admin.admins.manage, admin.audit.read, admin.accounts.read, admin.accounts.suspend, admin.analytics.read |
| GAME_OPERATOR | self.read, self.update, admin.access, admin.game.manage |
| EDUCATION_OPERATOR | self.read, self.update, admin.access, admin.education.manage |
| CUSTOMER_SUPPORT | self.read, self.update, admin.access, admin.accounts.read, admin.accounts.suspend (관리자 계정 정지는 불가) |
| BILLING_OPERATOR | self.read, self.update, admin.access, admin.billing.manage |
| ANALYTICS_VIEWER | self.read, self.update, admin.access, admin.analytics.read |

## 4. 필수 차단 항목 (지침 6.3) ↔ 테스트

| 차단 항목 | 구현 | 테스트 |
|---|---|---|
| 플레이어의 관리자 API 접근 | 관리자 경로는 관리자 계정 + MFA 세션만 | RBAC-02 |
| 부모의 다른 가정 자녀 데이터 접근 | ACTIVE 연결 + 본인 부모 조건 | RBAC-04, RBAC-05 |
| 플레이어 A 의 플레이어 B 캐릭터 수정 | 다른 계정 ID 를 받는 플레이어 API 없음 (캐릭터 API 는 ONLINE-02 에서 소유권 조건으로) | RBAC-05 (경로 없음 404) |
| 클라이언트 요청으로 역할 변경 | strict 스키마, 역할 변경 API 없음 | RBAC-06 |
| 클라이언트 요청으로 구독 등급 변경 | 권한은 서버 계산, 변경 API 없음 | RBAC-09, ENT-07 |
| 탈퇴·정지 계정의 토큰 재사용 | 매 요청 계정 상태 확인 → 세션 폐기, 정지 시 전 세션·Refresh 폐기 | RBAC-08 |
| 연결 해제된 부모의 자녀 재조회 | REVOKED 는 소유권 조건 불만족 | LINK-06 |
| 보호자 동의 미완료 계정의 제한 기능 | `requireConsent` | LINK-08 |
| 제한된 관리자의 권한 초과 | 권한 검사 + 실패도 감사 기록 | RBAC-07 |
