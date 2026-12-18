# 07. 부모·자녀 연결 (ONLINE-01G)

부모와 자녀는 독립 계정이고 `parent_child_links` 로 연결한다. 보호자 동의(`parental_consents`)는 연결 상태와 따로 기록한다.

## 1. 방식 A — 부모가 자녀 계정 생성 (구현)

1. 부모 로그인 (이메일 인증 완료 필수)
2. `POST /auth/player/register` + `{loginId, password, learningAge, consent}`
3. 동의 안내 문서 버전·항목 확인 (`consent.documentVersion`, `items`)
4. 보호자 확인 (`consent.verification` → 확인 수단 호출, 현재 Mock) — **계정을 만들기 전에** 확인. 실패하면 계정이 남지 않음 (STAB-03)
5. 한 트랜잭션: 플레이어 계정 → 연결 ACTIVE → 동의 기록 → 플레이어 ACTIVE

## 2. 방식 B — 기존 플레이어 연결 (구현)

1. 플레이어: 가입 응답 또는 `POST /players/me/link-code` 로 **일회용 연결 코드** (8자, 헷갈리는 글자 제외, 10분, 마지막 코드만 유효, 시간당 5개)
2. 부모: `POST /parents/children/link-request {code}` → 코드 소모 + 연결 `PENDING`(24시간). **응답에 자녀 정보 없음**
3. 부모: `POST /parents/children/link-confirm {linkId, consent}` → 보호자 확인
4. 성공 시 한 트랜잭션: PENDING→ACTIVE(조건부 갱신) + 동의 기록 + 플레이어 ACTIVE

**코드만 알아서는 자녀 데이터를 볼 수 없다**: PENDING 단계에서는 목록·상세 모두 404, 보호자 확인(3)을 통과해야 ACTIVE.

## 3. 보안 (지침 9.2)

| 항목 | 구현 | 테스트 |
|---|---|---|
| 유효기간 | 코드 10분, 대기 연결 24시간 | LINK-03 |
| 일회용 | 소모 시각 조건부 갱신 (동시 2명 중 1명만) | LINK-04, LINK-10 |
| 안전한 난수 | `crypto.randomInt` | 단위 |
| 해시 저장 | HMAC(`TOKEN_HASH_SECRET`) | — |
| 입력 횟수 제한 | 부모당 15분 5회 실패 → `RATE_LIMITED` (DB 기록 기준, 서버 재시작에도 유지) | LINK-02 |
| 요청·승인 기록 | 보안 이벤트 `LINK_CODE_ISSUED/FAILED`, `LINK_REQUESTED`, `LINK_ACTIVATED`, `LINK_REVOKED`, `CONSENT_WITHDRAWN` | — |
| 해제·권한 회수 | `DELETE /parents/children/:id` → REVOKED + 이 보호자 동의 철회 + 자녀 제한 상태 | LINK-06 |
| 다른 가정 자녀 탈취 방지 | 자녀당 ACTIVE 연결 1개(DB 부분 UNIQUE) + 이미 연결된 자녀는 코드 발급·연결 요청 거부 | LINK-11, STAB-04 |
| 동시 승인 | PENDING→ACTIVE 조건부 갱신 + UNIQUE | LINK-10 (6건 동시 → 1건 성공) |

공동 보호자(부모 2명이 한 자녀 관리)는 이번 단계에서 막아 두었다 — 기존 보호자의 승인 절차를 정한 뒤 허용 (사용자 결정 항목).

## 4. 상태

연결: `PENDING → ACTIVE → REVOKED`, `PENDING → EXPIRED`. 동의: `GRANTED → WITHDRAWN` (기록은 지우지 않음).
동의 기록 항목: 문서 버전, 항목, 목적, 확인 수단, 확인 참조값, 결과, Mock 여부, 환경, 동의·철회 시각 (LINK-09).

## 5. 보호자 확인 수단 — Mock 과 운영

- 개발·테스트: `MockConsentVerifier` (`method:"MOCK"`, `token:"mock-approve"` 성공 / 그 밖 실패). 동의 기록에 `is_mock=true`, `environment` 가 남는다.
- 운영: Mock 은 설정 검증에서 시작 거부 + 실행 시 예외 + 동의 기록 단계에서 다시 거부 (3중). 운영용 확인 수단(예: 휴대폰 본인확인)은 비용·계약·법률 검토가 필요해 **미구현 → 운영 출시 차단**.
- 개인정보 보호법 제22조의2(만 14세 미만 아동 개인정보 처리 시 법정대리인 동의)에 맞춘 실제 동의 문서·확인 수단은 운영 출시 전 법률 검토·사용자 승인 대상.

## 6. 자녀 관리 (부모)

- 목록·상세·학습 연령 수정·비밀번호 초기화(자녀 세션 폐기)·동의 철회·연결 해제 — 모두 ACTIVE 연결 소유권 검사.
