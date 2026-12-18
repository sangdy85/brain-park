# 03. 데이터베이스 설계 (ONLINE-01E)

공통 규칙: UUID 식별자, 모든 시각 UTC(`timestamptz(3)`), 생성·수정 시각, 외래키, UNIQUE, 중요한 행은 `version`, 마이그레이션으로만 변경, 비밀값은 HMAC·Argon2id·AES-GCM 으로만 저장.

## 1. 실제 마이그레이션 (21개 테이블)

`server/prisma/migrations/20261218051135_init_accounts_auth` (구조 + DB 규칙) · `20261218052000_reference_data` (역할·권한·기능·상품, `src/cli/gen-reference-sql.ts` 로 생성)

| 영역 | 테이블 | 비고 |
|---|---|---|
| 공통 회원 | `accounts` | 유형별 식별자 CHECK (부모=email, 플레이어·관리자=login_id), 실패 횟수·잠금, `version` |
| | `roles`, `permissions`, `role_permissions`, `account_roles` | 역할 8 · 권한 22 · 역할별 권한 44행 |
| 프로필 | `player_profiles` | 학습 연령 CHECK 6~10, 보호자 연결 상태, 동의 상태 |
| | `parent_profiles` | 이메일 인증 시각, 보호자 확인 상태(이메일 인증과 별개) |
| | `admin_profiles` | MFA 비밀값(AES-256-GCM 암호문), 마지막 TOTP 구간(재사용 방지), 테스트 계정 표시 |
| 연결·동의 | `parent_child_links` | PENDING/ACTIVE/REVOKED/EXPIRED. 부분 UNIQUE: 같은 쌍 진행 중 1개, **자녀당 ACTIVE 1개** |
| | `link_codes` | 코드 HMAC 만 저장, 만료·소모 시각 |
| | `parental_consents` | 문서 버전·항목·목적·확인 수단·결과·Mock 여부·환경·철회 시각 |
| 인증 | `auth_sessions` | 토큰 HMAC, 유휴·절대 만료, 모바일 Access 만료, MFA 대기, 폐기 사유 |
| | `refresh_tokens` | 회전 체인(`used_at`, `replaced_by`), 재사용 탐지 |
| | `email_verifications`, `password_reset_tokens` | 1회용 토큰 HMAC, 만료 |
| | `account_security_events` | 로그인 실패·잠금·연결 코드 실패 등 (IP 는 HMAC) |
| 운영 | `admin_audit_logs` | **트리거로 UPDATE·DELETE·TRUNCATE 거부** |
| 구독 | `features`, `subscription_plans`, `plan_features`, `subscriptions` | 부모당 ACTIVE 구독 1개(부분 UNIQUE), 출처 `DEV_GRANT` 만 |

## 2. ERD (실제 테이블)

```mermaid
erDiagram
  accounts ||--o{ account_roles : has
  roles ||--o{ account_roles : ""
  roles ||--o{ role_permissions : ""
  permissions ||--o{ role_permissions : ""
  accounts ||--o| player_profiles : ""
  accounts ||--o| parent_profiles : ""
  accounts ||--o| admin_profiles : ""
  accounts ||--o{ parent_child_links : "parent"
  accounts ||--o{ parent_child_links : "player"
  accounts ||--o{ link_codes : "player issues"
  parent_child_links ||--o{ parental_consents : ""
  accounts ||--o{ parental_consents : "parent/player"
  accounts ||--o{ auth_sessions : ""
  auth_sessions ||--o{ refresh_tokens : rotates
  accounts ||--o{ email_verifications : ""
  accounts ||--o{ password_reset_tokens : ""
  accounts ||--o{ account_security_events : ""
  accounts ||--o{ admin_audit_logs : "admin"
  accounts ||--o{ subscriptions : "parent"
  subscription_plans ||--o{ subscriptions : ""
  subscription_plans ||--o{ plan_features : ""
  features ||--o{ plan_features : ""
```

## 3. 설계만 한 테이블 (후속 마이그레이션)

기능을 구현할 때 함께 만든다 (지침 7.6: 필요하지 않은 테이블을 먼저 만들지 않음).

### 3.1 게임 (ONLINE-02~03)

| 테이블 | 핵심 열 | 규칙 |
|---|---|---|
| `characters` | id, player_account_id, nickname, nickname_norm(UNIQUE), job(`mage/archer/sword/tao`), advancement, status, save_version, created_at, last_played_at | 계정당 슬롯 수는 설정값(기본 4) |
| `character_progress` | character_id, level(1~50), exp, episode, chapter, version | 경험치 변경은 서버 트랜잭션 |
| `character_stats`, `character_skills`, `skill_loadouts` | | 분류별 1개·4개 장착 규칙(`rpg2/rules.js`) 서버 재검증 |
| `inventories`, `inventory_items`, `item_instances`, `equipment_slots` | item uid UNIQUE | 기존 장비 uid(`e:…`) 형식 유지 |
| `wallets` | character_id, gold(bigint ≥0), version | |
| `currency_transactions` | id, character_id, delta, reason, request_id **UNIQUE**, balance_after | 중복 지급 방지 = 기존 `paid` 지급 키 |
| `reward_transactions` | character_id, reward_key **UNIQUE**(=기존 `pay` 키), payload | |
| `quest_progress`, `chapter_progress`, `achievements` | | |
| `kingdoms`, `kingdom_buildings`, `production_jobs` | started_at/ready_at (서버 시각) | 기존 `kd2.js` 규칙 그대로, 시각만 서버 |
| `game_save_states` | character_id, save_version, schema_version(`sf`), state jsonb, checksum, request_id | 낙관적 잠금: `WHERE save_version = $expected` |

### 3.2 학습·문제은행 (09 문서)

`learning_profiles`, `learning_sessions`, `minigame_attempts`(player_account_id 필수, character_id 선택), `learning_attempts`, `question_banks`(owner: OFFICIAL 또는 parent_account_id), `questions`, `question_versions`, `question_sets`, `question_set_items`, `learning_assignments`, `assignment_progress`, `wrong_answer_records`, `learning_reports`, `play_restrictions`.

### 3.3 결제 (10 문서, 논리 설계)

`payments`(provider, provider_payment_id UNIQUE, amount, currency, status), `payment_events`(webhook 원문 해시·서명 검증 결과, event_id UNIQUE), `refunds`, `entitlement_usage`(feature_code, period, used, limit). 카드번호·CVC 저장 열 없음.

### 3.4 운영

`security_events`(계정 무관 이벤트 — 이번 단계는 `account_security_events` 의 account_id NULL 로 대신), `service_settings`, `game_config_versions`, `feature_flags`, `announcements`, `system_events`.

## 4. 인덱스·제약 (실제)

- 검색: `accounts.login_id`·`email` UNIQUE, `(account_type,status)`, 세션 `(account_id,revoked_at)`, 보안 이벤트 `(account_id,type,created_at)`·`(type,created_at)`, 감사 `(admin_account_id,created_at)`·`(action,created_at)`·`(target_type,target_id)`
- 닉네임 검색 인덱스는 `characters.nickname_norm` (후속)
- CHECK: 계정 식별자 유형, 실패 횟수 ≥0, 학습 연령 6~10, 구독 기간
- 부분 UNIQUE 3개 (연결 쌍, 자녀당 활성 보호자, 부모당 활성 구독)

## 5. 삭제 정책 (설계)

| 데이터 | 정책 |
|---|---|
| 계정 개인정보 (login_id, email, 비밀번호 해시) | 탈퇴 요청 → `DELETED` + 세션 폐기 → 유예 기간(예: 30일, 법률 검토 후 확정) 뒤 **익명화(식별자 치환)·해시 삭제**. 무기한 소프트 삭제 금지 |
| 보호자 동의 기록 | 법정 보관 기간 동안 보관 후 삭제 (기간은 법률 검토) |
| 게임 진행 데이터 | 계정 삭제 시 함께 삭제 (개인 식별 불가 통계만 남김) |
| 감사 로그 | 보관 기간(예: 1년) 경과분은 DB 관리자 권한의 정기 작업으로만 보관소 이동 (트리거 때문에 앱 계정으로는 불가) |
| 보안 이벤트 | 90일 보관 후 삭제 (설계) |

이번 단계에 탈퇴·익명화 API·정기 삭제 작업은 구현하지 않았다 → 운영 출시 차단 사항(16 문서).
