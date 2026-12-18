# 06. 인증·보안 (ONLINE-01F)

## 1. 인증 방식

| 계정 | 방식 | 경로 |
|---|---|---|
| 플레이어 | 로그인 ID + 비밀번호 | `POST /api/v1/auth/login` (`accountType:"PLAYER"`) |
| 부모 | 이메일 + 비밀번호, 이메일 인증 | 같은 경로 (`"PARENT"`), `POST /auth/email/verify` |
| 관리자 | 로그인 ID + 비밀번호 → TOTP | `POST /admin/auth/login` → `POST /admin/auth/mfa/verify` (전용 경로·전용 쿠키) |

- 일반 로그인 경로는 `accountType: ADMIN` 을 받지 않는다. 관리자 쿠키(`bp_admin_sid`)는 `/api/v1/admin` 경로에만 붙고, 일반 쿠키(`bp_sid`)로는 관리자 API 를 쓸 수 없다 (AUTH-18).
- 향후 확장: 등록 기기 PIN(기기 보안 저장소의 기기 키와 묶어서만, PIN 단독 온라인 인증 금지), 구글·애플·카카오(`account_identities(provider, subject)` 테이블 추가로 확장 — 이번 단계 미구현).

## 2. 비밀번호 (지침 8.4)

| 항목 | 구현 |
|---|---|
| 해시 | Argon2id m=19 MiB, t=2, p=1, 무작위 Salt (AUTH-13: 저장된 모든 해시 형식 검사, 평문 0건) |
| 길이 | 최소: 플레이어 8·부모 10·관리자 14 (설정값), 최대 128 |
| 흔한 비밀번호 | 저장소 내 목록 122개 + 규칙(같은 글자 반복·연속 문자·아이디 포함) — **유출 비밀번호 DB(HIBP 등) 대조는 외부 서비스라 미적용 (승인 필요 항목)** |
| 실패 제한 | 계정 5회 실패 → 15분 잠금 (잠겨도 응답은 같은 `INVALID_CREDENTIALS`), IP 기준 인증 경로 분당 10회 |
| 계정 존재 비노출 | 없는 계정·잘못된 비밀번호·잠김·정지 모두 같은 응답, 없는 계정도 Argon2id 계산(응답 시간 차이 줄임), 가입·비밀번호 찾기 응답 동일 |
| 초기화 토큰 | 256비트 무작위, HMAC 저장, 30분, 1회(조건부 갱신), 새 요청 시 이전 토큰 폐기 |
| 변경·초기화 후 | 그 계정의 모든 세션·Refresh Token 폐기 (AUTH-09, AUTH-17, LINK-12) |

## 3. 세션 (지침 8.5)

| | 웹 | 모바일 |
|---|---|---|
| 전달 | `bp_sid` 쿠키: HttpOnly, Secure(운영 필수), SameSite=Strict, Path=/api/v1 | `Authorization: Bearer` |
| 수명 | 유휴 8시간 · 절대 7일 (관리자 30분 · 12시간) | Access 15분 (관리자 10분), Refresh 30일 (관리자 12시간) |
| CSRF | 상태 변경 요청에 `X-CSRF-Token` = HMAC(세션 ID) 필요 (AUTH-16) | 해당 없음 (브라우저가 자동으로 붙이지 않음) |
| 세션 고정 | 로그인마다 새 무작위 토큰, 관리자 MFA 통과 시 토큰 교체 | 같음 |
| 회수 | 로그아웃·비밀번호 변경·정지 시 서버 세션 폐기 | + Refresh 회전, **이미 쓴 Refresh 재사용 → 세션 전체 폐기 + 보안 이벤트** (AUTH-08) |
| 저장 | 토큰의 HMAC-SHA256 만 DB 에 | 같음 |

- 웹 쿠키 토큰을 Bearer 로, 모바일 토큰을 쿠키로 바꿔 쓰는 것은 거부.
- Android·iOS 앱은 Refresh Token 을 Keystore/Keychain 기반 보안 저장소에 둔다 (앱 연동 시 구현, ONLINE-02 이후).

## 4. 관리자 MFA

- 생성 시 TOTP 비밀값을 만들어 AES-256-GCM(`MFA_ENCRYPTION_KEY`)으로 저장. 등록 정보(otpauth URI)는 생성 순간 한 번만 보여 줌.
- 30초 구간 ±1 허용, **같은 코드 재사용 거부**(마지막 구간 저장, 조건부 갱신), 15분 5회 실패 시 대기 세션 폐기.
- MFA 대기 세션은 5분, MFA 확인·로그아웃 외 모든 관리자 API 에서 `MFA_REQUIRED`.

## 5. 로그·비밀값

- 로그: JSON(pino). `authorization`·`cookie`·`x-csrf-token`·`set-cookie` 가림, 요청·응답 본문은 기록하지 않음. 전체 흐름 뒤 로그에 비밀번호·토큰·쿠키·초기화 토큰·TOTP 비밀값·이메일이 없는지 검사 (SEC-01).
- 보안 이벤트·감사 로그: 키 이름 기준으로 비밀값 제거(`scrub`), IP 는 HMAC (SEC-02, AUDIT-01).
- 비밀키: `TOKEN_HASH_SECRET`, `CSRF_SECRET`, `IP_HASH_SECRET`, `MFA_ENCRYPTION_KEY` — 환경 변수로만, 운영에서 서로 같으면 시작 거부. `.env` 는 Git 제외.

## 6. 운영 안전장치 (`src/config/env.ts`)

`APP_ENV=PRODUCTION` 이면 다음 중 하나라도 있으면 서버가 시작하지 않는다: Mock 보호자 확인, 개발용 메일(file/memory), 비보안 쿠키, 관리자 초기화 켜짐, http CORS·APP_BASE_URL, 비밀키 재사용, NODE_ENV 불일치 (단위 테스트 7건).
