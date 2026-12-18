# 11. API 명세 (ONLINE-01K)

- 기계용 명세: [`openapi.json`](openapi.json) (OpenAPI 3.1, `server/src/cli/gen-openapi.ts` 로 생성 — 요청 스키마는 서버가 실제로 쓰는 Zod 스키마에서 변환)
- 구현과 일치 검사: `tests/integration/openapi.test.ts` — 서버에 등록된 경로 집합 = 명세의 구현 경로 집합, 설계 전용 경로는 서버에 없음, 저장소의 `openapi.json` 이 최신
- 기준 주소: `/api/v1` · JSON 만 · 요청 본문 최대 64KB · 모든 시각 UTC ISO-8601

## 1. 응답 형식

```json
{ "success": true, "data": { }, "requestId": "req_…" }
{ "success": false, "error": { "code": "FORBIDDEN", "message": "접근 권한이 없습니다." }, "requestId": "req_…" }
```

오류 코드 ↔ HTTP: VALIDATION_FAILED·PASSWORD_POLICY 400 · UNAUTHENTICATED·INVALID_CREDENTIALS·TOKEN_INVALID·MFA_REQUIRED 401 · FORBIDDEN·CSRF_FAILED·CONSENT_REQUIRED·EMAIL_NOT_VERIFIED·GUARDIAN_NOT_VERIFIED·ENTITLEMENT_REQUIRED·NOT_AVAILABLE_IN_ENVIRONMENT 403 · NOT_FOUND 404 · CONFLICT·SAVE_CONFLICT 409 · PAYLOAD_TOO_LARGE 413 · (JSON 아닌 형식 415) · RATE_LIMITED 429 · INTERNAL_ERROR 500 · SERVICE_UNAVAILABLE 503. 내부 SQL·접속 정보·스택은 응답에 넣지 않는다 (SEC-06).

## 2. 실제 구현 API (41개)

지침 13.1 의 19개 + 운영에 필요한 18개 + 게임 저장 4개 (17번 문서).

| Method | 경로 | 인증 | 지침 13.1 |
|---|---|---|---|
| GET | /health | 없음 | ✓ |
| GET | /ready | 없음 | ✓ |
| POST | /auth/player/register | 없음 또는 부모 | ✓ |
| POST | /auth/parent/register | 없음 | ✓ |
| POST | /auth/login | 없음 | ✓ |
| POST | /auth/logout | 사용자 | ✓ |
| POST | /auth/refresh | Refresh Token | ✓ |
| POST | /auth/email/verify | 토큰 | ✓ |
| POST | /auth/password/forgot | 없음 | ✓ |
| POST | /auth/password/reset | 토큰 | ✓ |
| POST | /auth/password/change | 사용자 | 추가 (변경 후 세션 무효화) |
| GET | /auth/me | 사용자 | ✓ |
| GET | /players/me | 플레이어 | ✓ |
| PATCH | /players/me | 플레이어 (동의 완료) | 추가 (동의 검증 대상) |
| POST | /players/me/link-code | 플레이어 | 추가 (연결 방식 B 1단계) |
| GET | /players/me/save | 플레이어 | 추가 (게임 저장 받기) |
| PUT | /players/me/save | 플레이어 | 추가 (게임 저장 올리기, 충돌 409 SAVE_CONFLICT) |
| GET | /players/me/save/revisions | 플레이어 | 추가 (이전 저장 목록) |
| POST | /players/me/save/restore | 플레이어 | 추가 (이전 저장으로 되돌리기) |
| GET | /parents/me | 부모 | ✓ |
| GET | /parents/children | 부모 | ✓ |
| GET | /parents/children/{id} | 부모 (연결 자녀) | 추가 |
| PATCH | /parents/children/{id} | 부모 (연결 자녀) | 추가 |
| DELETE | /parents/children/{id} | 부모 (연결 자녀) | ✓ |
| POST | /parents/children/link-request | 부모 | ✓ |
| POST | /parents/children/link-confirm | 부모 | ✓ |
| POST | /parents/children/{id}/consent/withdraw | 부모 | 추가 (동의 철회) |
| POST | /parents/children/{id}/password-reset | 부모 | 추가 (보호자 통한 복구) |
| GET | /entitlements/me | 사용자 | ✓ |
| GET | /entitlements/me/{feature} | 사용자 | 추가 |
| POST | /admin/auth/login | 없음 | 추가 (관리자 전용 경로) |
| POST | /admin/auth/mfa/verify | 관리자 (MFA 대기) | 추가 |
| POST | /admin/auth/logout | 관리자 | 추가 |
| GET | /admin/me | 관리자 | ✓ |
| POST | /admin/admins | 최고 관리자 | 추가 |
| GET | /admin/audit-logs | 최고 관리자 | 추가 |
| GET | /admin/accounts/{id} | 최고 관리자·고객지원 | 추가 |
| POST | /admin/accounts/{id}/suspend | 최고 관리자·고객지원 | 추가 |
| POST | /admin/accounts/{id}/unsuspend | 최고 관리자·고객지원 | 추가 |
| POST | /admin/subscriptions/dev-grant | 결제 관리자 (운영 차단) | 추가 |
| POST | /admin/subscriptions/{id}/expire | 결제 관리자 | 추가 |

## 3. 설계 전용 API (22개, 서버에 없음 → 404)

지침 13.2 목록 그대로 `openapi.json` 에 `x-status: designed-only` 로 표시: characters 6, battles 3, kingdoms 3, learning 3, parent questions·assignments 4, subscriptions 3. 완성되지 않은 기능을 동작하는 것처럼 보이지 않게 라우트를 만들지 않았다 (OAS-02 검사).

## 4. 사용 예 (로컬)

```bash
# 부모 가입 → (메일: server/.dev-mail/*.json 의 token) → 인증 → 로그인
curl -s localhost:4000/api/v1/auth/parent/register -H 'content-type: application/json' \
  -d '{"email":"mom@example.test","password":"Parent-Pass-9876!"}'
curl -s localhost:4000/api/v1/auth/email/verify -H 'content-type: application/json' -d '{"token":"<메일의 token>"}'
curl -s -c jar localhost:4000/api/v1/auth/login -H 'content-type: application/json' \
  -d '{"accountType":"PARENT","identifier":"mom@example.test","password":"Parent-Pass-9876!"}'   # data.csrfToken
# 자녀 계정 생성 (개발 환경 Mock 보호자 확인)
curl -s -b jar localhost:4000/api/v1/auth/player/register -H 'content-type: application/json' -H 'x-csrf-token: <csrfToken>' \
  -d '{"loginId":"minsu01","password":"Kid-Pass-1234","learningAge":8,"consent":{"documentVersion":"draft-1","items":["ACCOUNT_CREATE","LEARNING_RECORD","GAME_PROGRESS"],"verification":{"method":"MOCK","token":"mock-approve"}}}'
```
