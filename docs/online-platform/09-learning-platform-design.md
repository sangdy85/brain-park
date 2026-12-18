# 09. 학습 플랫폼 설계 (설계 전용)

> 테이블·API 없음. ONLINE-03 이후 구현.

## 1. 원칙

- 학습 기록은 **플레이어 계정 단위**로 모은다. 필요하면 `character_id` 를 추가로 적는다 → 직업을 바꾸거나 새 캐릭터를 만들어도 학습 기록은 남는다.
- 기존 15종 미니게임·연령별 난이도(6~10세)·문제 생성 규칙은 바꾸지 않는다. 서버는 결과를 기록·검증만 한다.
- 지능·발달 평가처럼 보이는 표현 금지 (기존 부모 대시보드 원칙 "놀이 기록" 유지).

## 2. 테이블 설계

| 테이블 | 핵심 열 |
|---|---|
| `learning_profiles` | player_account_id(PK), learning_age, recommended_stage, settings |
| `learning_sessions` | id, player_account_id, character_id?, started_at, ended_at, source(minigame/assignment) |
| `minigame_attempts` | id, player_account_id, character_id?, game_id(기존 ID: `pattern`, `mg2:…`), tier(sub/main/power/ult), age, seed, result, stars, duration_ms, request_id UNIQUE |
| `learning_attempts` | id, player_account_id, question_id/version, answer, correct, hints, duration_ms |
| `question_banks` | id, owner_type(OFFICIAL/PARENT), owner_account_id?, name |
| `questions` / `question_versions` | id, bank_id, current_version / question_id, version, body jsonb, answer, created_by |
| `question_sets` / `question_set_items` | 문제 세트와 구성 |
| `learning_assignments` | id, parent_account_id, player_account_id, set_id, due_at, status |
| `assignment_progress` | assignment_id, attempts, correct, completed_at |
| `wrong_answer_records` | player_account_id, question 또는 미니게임 문제 서명, count, last_at |
| `learning_reports` | player_account_id, period, summary jsonb |
| `play_restrictions` | player_account_id, daily_minutes, allowed_hours (부모 설정, **무료 안전 기능**) |

## 3. 접근 규칙

- 공식 문제은행: 교육 관리자(`admin.education.manage`)만 수정.
- 개인 문제은행: 만든 부모 + 명시적으로 허용된(ACTIVE 연결) 자녀만 읽기. 수정·출제는 기능 권한(`CUSTOM_QUESTION_*`) 필요.
- 구독이 끝나도 부모가 만든 문제는 즉시 삭제하지 않는다 (10 문서).
- 부모는 ACTIVE 연결 자녀의 학습 기록만 조회 (`learning.children.read` + 소유권).

## 4. 기존 데이터와의 관계

- 기존 학습 기록은 `brainpark-v2.learn`(기기 로컬). 온라인 이전은 08 문서의 이전 절차와 같은 방식(읽기 전용 → 검증 → 미리보기 → 비교)으로 후속 결정.
