# 02. 서버 아키텍처 (ONLINE-01B)

## 1. 최종 기술 선택 (버전은 lockfile 에 고정)

| 구성 | 선택 | 버전 | 라이선스 | 비고 |
|---|---|---|---|---|
| 런타임 | Node.js | 22 LTS (검증: 22.23) | MIT | 기존 테스트·CI 와 같은 버전 |
| 언어 | TypeScript | 6.0.3 | Apache-2.0 | 실행은 `tsx` 4.23 (빌드 산출물 없이) |
| 웹 프레임워크 | Fastify | 5.12.10 | MIT | + `@fastify/cookie` 11.1.6, `cors` 11.4.3, `helmet` 13.2.1, `rate-limit` 11.3.0 |
| DB | PostgreSQL | 16 (Docker `postgres:16-alpine`) | PostgreSQL | |
| ORM | Prisma | 7.10.1 + `@prisma/adapter-pg` + `pg` 8.23.1 | Apache-2.0 / MIT | 8.0 은 RC 라 7.x 안정판 사용 |
| 입력 검증 | Zod | 4.6.7 | MIT | 스키마는 `packages/shared-contracts` 에 (서버·클라이언트 공용) |
| 비밀번호 | argon2 (Argon2id) | 0.45.3 | MIT | |
| MFA | TOTP 자체 구현 (Node crypto) | — | — | RFC 6238·4226 시험 벡터로 검증 |
| 로그 | pino (Fastify 내장) JSON | — | MIT | 인증 헤더·쿠키 자동 가림 |
| 테스트 | Vitest | 5.1.2 | MIT | 실제 PostgreSQL 테스트 DB 사용 |
| 부하 | autocannon | 9.0.0 | MIT | |

- 보안 점검: `npm audit` 0건. Prisma CLI 가 쓰는 `effect` 3.20.0 에 ReDoS 경고(GHSA-7589-6fvf-x4pw, 개발 도구 전용)가 있어 `overrides` 로 3.22.6 고정.
- 유료 API·유료 클라우드·유료 라이브러리 없음. 외부 네트워크 호출 없음 (메일·보호자 확인은 개발용 구현).

## 2. 구조 — 모듈형 모놀리스

```
클라이언트 (기존 게임 PWA / Android / Windows / 향후 부모 웹·관리자 웹)
        │ HTTPS, /api/v1, JSON
        ▼
┌──────────────── server (Fastify 한 프로세스) ────────────────┐
│ app.ts: 보안 헤더 · CORS 허용 목록 · IP 요청 제한 · 64KB 본문 제한 │
│         요청 ID · 오류 형식 통일 · 로그 가림                        │
│ middleware/auth.ts: 세션 확인 · CSRF · 권한(RBAC) · MFA 대기 차단  │
│ modules/                                                         │
│   health   auth   players   parents(연결·동의)   entitlements   │
│   admin(관리자 인증·관리 기능)   audit(보안 이벤트·감사 로그)      │
│   notify(메일: 개발용)                                           │
│ security/: Argon2id · 토큰 HMAC · AES-GCM · TOTP                 │
└──────────────────────────────┬───────────────────────────────┘
                               │ Prisma (매개변수화 쿼리, 트랜잭션)
                               ▼
                     PostgreSQL 16 (UTC)
```

- 모듈은 `AppContext`(설정·DB·메일·보호자 확인·시계)만 받아 동작한다. 모듈 사이 직접 호출은 `parents/linking.ts`(연결 서비스)·`auth/sessions.ts`(세션) 두 곳뿐이라 나중에 서비스로 떼어 내기 쉽다.
- 마이크로서비스·Kubernetes·메시지 큐는 쓰지 않는다 (지침 4.2).
- 요청 제한은 프로세스 메모리 기준이다. 서버를 여러 대로 늘릴 때 Redis 같은 공유 저장소가 필요 (후속 결정, 유료 여부 확인 필요).

## 3. 디렉터리 (실제)

```
server/
  prisma/schema.prisma, prisma/migrations/{init_accounts_auth, reference_data}
  prisma.config.ts               DATABASE_URL 은 환경 변수에서만
  src/app.ts, main.ts, context.ts, db.ts
  src/config/env.ts              환경 설정 검증 + 운영 안전장치
  src/common/                    오류 형식, 응답 도구
  src/security/                  password, crypto, totp, common-passwords
  src/middleware/auth.ts
  src/modules/{health,auth,players,parents,entitlements,admin,notify}/, audit.ts
  src/cli/                       create-admin, seed, seed-load, gen-reference-sql, gen-openapi
  tests/unit, tests/integration, tests/load
packages/shared-contracts/       계정 유형·역할·권한·기능 코드·오류 코드·요청 스키마
infra/docker/                    docker-compose.yml, .env.example, initdb/
infra/scripts/                   db-backup.sh, db-restore.sh, verify-backup-restore.sh
docs/online-platform/            이 문서들 + openapi.json
```

지침 4.3 의 `characters/`, `game-save/`, `kingdom/`, `learning/`, `questions/`, `subscriptions/` 모듈 폴더는 이번 단계에 기능이 없어 만들지 않았다 (빈 폴더·동작하지 않는 API 금지). 설계는 08~11 문서.

## 4. 요청 처리 순서

1. `onRequest`: 요청 ID(`req_…`), IP 해시(HMAC), `Cache-Control: no-store`
2. helmet 보안 헤더, CORS(허용 목록만), IP 요청 제한(전역 분당 300, 인증 경로 분당 10)
3. 라우트 `preHandler: authenticate(scope)`: 토큰 → 세션(HMAC 조회) → 만료·폐기·계정 상태 → MFA 대기 → CSRF
4. 핸들러: Zod 검증(알 수 없는 필드 거부) → 권한 `need(req, permission)` → 소유권(DB 조건) → 트랜잭션
5. 오류 처리기: `{success:false,error:{code,message},requestId}` — 내부 오류는 메시지만 일반화하고 상세는 서버 로그에만
