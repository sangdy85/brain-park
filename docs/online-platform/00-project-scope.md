# 00. ONLINE-01 범위

- 작성: 2026-12-18 (UTC) · 브랜치 `feature/online-platform-phase-01` (로컬, 원격에 올리지 않음)
- 출발점: `origin/claude/rpg2-trial-art-build` @ `54940f1` — 원격의 다른 모든 브랜치(`main` 포함)를 포함하는 가장 최근 통합 브랜치
- 목표: 기존 게임을 바꾸지 않고, 계정 기반 온라인 서비스의 서버·DB·회원·권한·부모 자녀 연결·구독 권한 기반을 만든다

## 1. 이번 단계에서 실제로 만든 것

| 영역 | 상태 | 위치 |
|---|---|---|
| API 서버 (Node.js 22 · TypeScript · Fastify 5) | 구현·실행 확인 | `server/src` |
| PostgreSQL 16 + Prisma 7 스키마·마이그레이션 2개 (21개 테이블) | 구현·적용 확인 | `server/prisma` |
| 3종 계정 (PLAYER·PARENT·ADMIN) 인증·세션 | 구현·테스트 | `server/src/modules/auth`, `admin` |
| RBAC (역할 8개·권한 22개, 기본 거부) + 데이터 소유권 검사 | 구현·테스트 | `server/src/middleware/auth.ts`, `packages/shared-contracts` |
| 부모·자녀 연결 (부모가 생성 / 연결 코드) + 보호자 동의 기록 | 구현·테스트 (보호자 확인은 Mock) | `server/src/modules/parents` |
| 구독 기능 권한 (FREE·PLUS·FAMILY, 결제 없음) | 구현·테스트 (개발용 부여만) | `server/src/modules/entitlements` |
| 관리자 감사 로그 (DB 트리거로 수정·삭제 금지) | 구현·테스트 | `server/src/modules/audit.ts`, 마이그레이션 |
| OpenAPI 3.1 명세 (구현 37 + 설계 전용 22) | 생성·구현과 일치 검사 | `docs/online-platform/openapi.json` |
| 개발 실행 환경 (Docker Compose PostgreSQL, .env 예시, CLI) | 구현·실행 확인 | `infra/`, `server/.env.example` |
| 백업·복구 스크립트 | 구현·실제 복구 검사 | `infra/scripts` |

## 2. 설계만 한 것 (코드·테이블 없음)

캐릭터, 게임 저장, 왕국, 학습 기록, 문제은행, 결제 테이블과 그 API (지침 7.2~7.5·13.2). → `03`, `08`, `09`, `10`, `11` 문서.

## 3. Mock·개발 전용

| 항목 | 내용 | 운영에서 |
|---|---|---|
| 보호자(법정대리인) 확인 | `MockConsentVerifier` — 토큰 `mock-approve` 이면 확인 성공 | 설정 검증이 서버 시작을 거부 + 실행 시 예외 (이중 차단). **실제 확인 수단 없음 = 운영 출시 차단** |
| 메일 발송 | `memory`(테스트)·`file`(로컬 파일) | 운영 설정에서 거부. **실제 메일 서비스 없음 = 운영 출시 차단** |
| 구독 부여 | `DEV_GRANT` (관리자가 결제 없이 부여) | 부여 API 차단 + 권한 계산에서 제외 |

## 4. 하지 않은 것 (지침 20)

실제 결제, 상품 가격, 캐릭터 생성 화면, 부모·관리자 웹 화면, 전투 로직 서버 이전, 기존 세이브 이관, 문제 출제 UI, AI 문제 생성, 학습 던전, 멀티플레이·채팅·길드, 운영 배포, 스토어 출시. 원격 Push·PR·배포 없음.

## 5. 기존 게임 보호

- 기존 게임 파일(`index.html`, `rpg/`, `rpg2/`, `learn/`, `lab/`, `platform/`, `tools/`, `tests/`, `assets/`, `data/`, `release/`, `sw.js`)은 한 줄도 바꾸지 않았다. 바뀐 기존 파일은 `.gitignore`(비밀값·생성 파일 제외 규칙 추가) 하나.
- 새 코드는 `server/`, `packages/`, `infra/`, `docs/online-platform/` 에만 있다.
- 저장소 루트에 `package.json` 을 만들지 않았다 (기존 CI 가 루트에서 `npm install --no-save playwright` 를 하므로, 워크스페이스를 만들면 CI 동작이 바뀜).
- 게임은 지금도 서버 없이(오프라인) 그대로 동작한다. 서버 연결 코드는 게임에 넣지 않았다.
