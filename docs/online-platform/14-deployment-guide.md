# 14. 개발 실행·배포 가이드 (ONLINE-01N)

> 운영 배포는 이번 단계 범위가 아니다. 아래 "운영" 절은 준비 사항이며, 실제 운영 서버·DB 는 만들지도 접속하지도 않았다.

## 1. 환경

| APP_ENV | 용도 | DB | 보호자 확인 | 메일 |
|---|---|---|---|---|
| LOCAL | 개발자 PC | `brainpark_dev` (Docker) | mock | file (`server/.dev-mail/`) |
| TEST | 자동 테스트 | `brainpark_test` (테스트마다 초기화) | mock | memory |
| STAGING | 출시 전 검증 (미구축) | 별도 DB·별도 비밀키 | mock 가능 | 실제 서비스(테스트 주소) |
| PRODUCTION | 운영 (미구축) | 별도 DB·별도 비밀키 | **실제 수단 필수 (mock 시작 거부)** | 실제 서비스 |

테스트 계정·데이터는 운영으로 복제하지 않는다. 개발용 구독·Mock 동의는 운영에서 효력이 없다 (10·07 문서).

## 2. 로컬 실행 (실제로 실행해 확인한 순서)

준비: Node.js 22, Docker (또는 PostgreSQL 16 직접 설치), PostgreSQL 16 클라이언트(pg_dump·psql, 백업 스크립트용).

```bash
# 1) DB
cp infra/docker/.env.example infra/docker/.env        # POSTGRES_PASSWORD 를 채운다 (openssl rand -hex 16)
docker compose -f infra/docker/docker-compose.yml --env-file infra/docker/.env up -d
#    brainpark_dev + brainpark_test 가 만들어진다 (127.0.0.1:55432 에만 열림)

# 2) 서버 설정
cd server
cp .env.example .env                                   # DATABASE_URL·TEST_DATABASE_URL 비밀번호, 비밀키 4개(openssl rand -hex 32) 채우기
npm ci                                                 # postinstall 에서 prisma generate
npm run db:migrate                                     # 마이그레이션 2개 적용
npm run db:seed                                        # (선택) 예시 부모 2·자녀 3, 비밀번호는 터미널에 1회 출력
ADMIN_BOOTSTRAP_ENABLED=true npm run admin:create -- --login-id ops-root --roles SUPER_ADMIN --reason "local bootstrap"
npm run dev                                            # http://127.0.0.1:4000/api/v1/health

# 3) 검증
npm run verify                                         # 타입 검사 + 단위·통합 테스트 (테스트 DB 초기화 포함)
npm run load                                           # 부하 검증 (LOAD_DATABASE_URL=…brainpark_load 필요, 약 1분)
```

명령 모음 (`server/package.json`): `dev`, `start`, `typecheck`, `db:migrate`, `db:migrate:dev`, `db:seed`, `db:seed:load`, `admin:create`, `test`, `test:unit`, `test:integration`, `verify`, `load`, `db:backup`, `db:restore`.

## 3. 환경 변수 (`server/.env.example`)

| 이름 | 설명 |
|---|---|
| NODE_ENV / APP_ENV | development·test·production / LOCAL·TEST·STAGING·PRODUCTION |
| PORT / HOST | 기본 4000 / 127.0.0.1 |
| DATABASE_URL | PostgreSQL 연결 (비밀번호 포함 → .env 에만) |
| TEST_DATABASE_URL / LOAD_DATABASE_URL | 테스트용 (이름이 `_test` / `_load` 로 끝나야 함) |
| TOKEN_HASH_SECRET, CSRF_SECRET, IP_HASH_SECRET | 각 32바이트 hex, 서로 다르게 |
| MFA_ENCRYPTION_KEY | 정확히 32바이트 hex (관리자 TOTP 비밀값 암호화). 바꾸면 기존 관리자 MFA 재등록 필요 |
| CORS_ORIGINS | 쉼표 구분 허용 출처 |
| APP_BASE_URL | 메일 링크 기준 주소 |
| COOKIE_SECURE / TRUST_PROXY | 운영 true / 프록시 뒤면 true |
| ADMIN_BOOTSTRAP_ENABLED | 관리자 CLI 초기화 허용 (서버 실행 중에는 false) |
| EMAIL_PROVIDER / EMAIL_FILE_DIR | file·memory·none |
| PARENT_CONSENT_PROVIDER | mock·none |
| LOG_LEVEL, RATE_LIMIT_*, LOGIN_LOCK_*, *_PASSWORD_MIN | 정책 값 |

## 4. 운영 준비 사항 (승인 전 미실행)

1. 관리형 PostgreSQL(자동 백업·PITR) 또는 자체 운영 — 비용 발생, **사용자 승인 필요**
2. 앱 서버 2대 이상 + TLS 종료 프록시, `TRUST_PROXY=true`, 공유 요청 제한 저장소
3. DB 계정 분리: 마이그레이션 계정(DDL) ↔ 앱 계정(DML 만)
4. 비밀키 보관소, 정기 교체
5. 실제 메일·보호자 확인 서비스 계약 (비용·법률)
6. `prisma migrate deploy` 를 배포 파이프라인에서 실행 (`migrate dev`·`reset` 금지)
7. 운영 첫 관리자: `ADMIN_BOOTSTRAP_ENABLED=true` 로 CLI 1회 → 즉시 false
