# Brain Park 서버 (Phase ONLINE-01)

계정·인증·권한·부모-자녀 연결·동의 기록·기능 권한·관리자 감사 로그를 담당하는 API 서버.
게임 화면(정적 웹)과는 아직 연결하지 않았다 — 게임은 기존처럼 브라우저 저장소로 동작한다.

- 기술: Node.js 22 · TypeScript · Fastify 5 · PostgreSQL 16 · Prisma 7 · Zod 4 · Argon2id · Vitest
- 공통 계약(코드값·요청 스키마): `../packages/shared-contracts`
- 문서: `../docs/online-platform/` (00~16), API 명세 `openapi.json`

## 빠른 시작

```bash
cp ../infra/docker/.env.example ../infra/docker/.env   # POSTGRES_PASSWORD 입력
docker compose -f ../infra/docker/docker-compose.yml --env-file ../infra/docker/.env up -d
cp .env.example .env                                   # DB 비밀번호·비밀키 4개 입력
npm ci
npm run db:migrate
npm run dev                                            # http://127.0.0.1:4000/api/v1/health
```

## 명령

| 명령 | 내용 |
|---|---|
| `npm run dev` / `npm start` | 서버 실행 (dev 는 파일 변경 시 재시작) |
| `npm run typecheck` | 타입 검사 |
| `npm test` | 단위 + 통합 테스트 (`TEST_DATABASE_URL` 을 매번 초기화) |
| `npm run verify` | 타입 검사 + 전체 테스트 |
| `npm run load` | 부하 검증 (`LOAD_DATABASE_URL`, 약 1분) → `test-results/load-report.json` |
| `npm run db:migrate` | 마이그레이션 적용 (`migrate deploy`) |
| `npm run db:seed` | LOCAL/TEST 예시 데이터 |
| `npm run admin:create -- --login-id <id> --roles SUPER_ADMIN --reason "<사유>"` | 관리자 생성 (`ADMIN_BOOTSTRAP_ENABLED=true` 필요, 비밀번호·MFA 비밀값은 1회만 출력) |
| `npm run db:backup` / `npm run db:restore` | `../infra/scripts/` 백업·복구 |

## 개발 환경 주의

- 보호자 확인은 Mock(`method: "MOCK"`, `token: "mock-approve"`) — 운영 설정에서는 서버가 시작을 거부한다.
- 메일은 `server/.dev-mail/` 에 JSON 파일로만 저장되고 실제로 발송되지 않는다.
- `.env`, `.dev-mail/`, `.backups/`, `test-results/`, `src/generated/` 는 Git 에 올리지 않는다.
