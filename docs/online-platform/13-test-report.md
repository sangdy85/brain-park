# 13. 테스트 결과 보고서 (ONLINE-01O)

모든 결과는 2026-12-18 이 작업 환경(4코어 Xeon, 16GB, Node 22.23, PostgreSQL 16 Docker)에서 **실제로 실행한 것**이다. 실행하지 않은 항목은 "미실행"으로 적었다.

## 1. 요약

| 구분 | 실행 | 통과 | 실패 | 비고 |
|---|---|---|---|---|
| 서버 단위·통합 테스트 (Vitest) | 89 | 89 | 0 | `npm test`, 아래 2절 |
| 타입 검사 (tsc --noEmit) | 1 | 1 | 0 | |
| 의존성 취약점 (`npm audit`) | 1 | 1 | 0 | 0건 |
| 백업·복구 검사 | 1 | 1 | 0 | 테이블 22개 행 수·내용 해시 일치 |
| 부하 검증 | 1 | 조건부 | — | 조회 P97.5 108ms·오류 0%, **로그인 P95 약 600ms (목표 300ms 미달)** — 4절 |
| 기존 게임 회귀 (CI 목록 111 + 도구 검사 5) | 116 | 112 | 4 | 실패 4건은 **작업 시작 커밋에서 이미 실패** (저장소에 없는 세계 지도 그림 404) — 5절 |
| 서버 실행 확인 (/health·/ready·잘못된 로그인) | 3 | 3 | 0 | 수동 |
| CLI 확인 (seed·admin:create·부트스트랩 꺼짐 거부) | 3 | 3 | 0 | 수동 |
| 변이 검사 (보안 코드 일부러 제거 → 테스트가 잡는지) | 2 | 2 | 0 | 3절 |

미실행: 실제 메일 발송, 실제 보호자 확인 수단, 스테이징·운영 환경, 다중 서버 부하, 외부 보안 점검(모의 해킹), 모바일 앱 실제 연동.

## 2. 서버 테스트 (지침 ID 대응)

지침의 AUTH-01~14, RBAC-01~10, LINK-01~10, ENT-01~08 은 모두 같은 번호로 구현했고, 추가 검사(AUTH-15~18, LINK-11~12, AUDIT, SEC, STAB, OAS)를 더했다. ENT-05 와 ENT-06 은 한 테스트에서 함께 확인한다.

```
## integration/audit-security.test.ts 13
PASS | AUDIT-01 중요 작업 기록 (정지·해제·개인정보 조회·구독 부여·관리자 생성) + 비밀값 없음
PASS | AUDIT-02 감사 로그는 수정·삭제 불가 (DB 트리거: 애플리케이션 DB 계정으로도)
PASS | SEC-01 로그에 비밀번호·토큰·쿠키·인증 코드가 남지 않음 (전체 흐름 뒤 로그 검사)
PASS | SEC-02 보안 이벤트에도 비밀값 없음
PASS | SEC-03 요청 크기 제한·JSON 외 형식 거부·알 수 없는 필드 거부
PASS | SEC-04 SQL 인젝션 문자열은 그냥 값으로 처리 (Prisma 매개변수화)
PASS | SEC-05 보안 헤더·CORS 허용 목록
PASS | SEC-06 DB 장애 때 /ready 503, 내부 정보(SQL·접속 주소·스택) 비노출
PASS | STAB-01 동시 회원가입: 같은 아이디 20건 → 1건만 생성
PASS | STAB-02 동시 부모 가입: 같은 이메일 10건 → 계정 1개
PASS | STAB-03 트랜잭션 중간 실패 → 전부 되돌림 (부분 생성 없음)
PASS | STAB-04 DB 제약: 계정 유형별 식별자, 학습 연령 범위, 자녀당 활성 보호자 1명
PASS | STAB-05 참조 데이터(역할·권한·기능·상품)가 공통 계약 코드와 일치
## integration/auth.test.ts 19
PASS | AUTH-01 플레이어 정상 등록 (보호자 동의 전 PENDING_CONSENT + 연결 코드)
PASS | AUTH-01b 부모가 자녀 계정 생성 (방식 A: 보호자 확인 후 즉시 ACTIVE)
PASS | AUTH-02 부모 정상 회원가입 → 이메일 인증 → 로그인
PASS | AUTH-03 중복 로그인 ID 등록 차단 (대소문자 무시)
PASS | AUTH-04 중복 이메일 등록 차단 (계정 1개만, 응답은 같아 가입 여부 비노출)
PASS | AUTH-05 잘못된 비밀번호 → 로그인 실패 (계정 없음과 같은 응답)
PASS | AUTH-06 정상 로그인 (웹: HttpOnly·SameSite=Strict 쿠키 + CSRF 토큰 / 모바일: Access·Refresh)
PASS | AUTH-07 로그아웃 후 세션 재사용 차단 (쿠키·Bearer 모두)
PASS | AUTH-08 만료된 인증 정보 차단 (Access 15분, 웹 유휴 8시간)
PASS | AUTH-09 비밀번호 초기화 정상 처리 + 기존 세션 무효화
PASS | AUTH-10 초기화 토큰 재사용·만료 차단
PASS | AUTH-11 반복 로그인 공격 제한 (계정 잠금 5회 + IP 요청 제한)
PASS | AUTH-12 관리자 공개 회원가입 차단
PASS | AUTH-13 비밀번호 평문 저장 0건 (모든 계정이 Argon2id 해시)
PASS | AUTH-14 관리자 MFA: 비밀번호만으로는 관리 API 불가, 틀린·재사용 코드 거부, 맞는 코드면 통과
PASS | AUTH-15 비밀번호 정책 (짧음·흔함·아이디 포함 거부)
PASS | AUTH-16 쿠키 세션의 상태 변경 요청은 CSRF 토큰 필요
PASS | AUTH-17 비밀번호 변경 후 모든 세션 무효화
PASS | AUTH-18 관리자 세션 토큰은 일반 사용자 경로 쿠키로 쓰이지 않고, 일반 세션은 관리자 경로 불가
## integration/entitlements.test.ts 7
PASS | ENT-01 FREE 기본 기능 사용 가능
PASS | ENT-02 FREE 유료 기능 차단
PASS | ENT-03 테스트 PLUS 기능 권한
PASS | ENT-04 테스트 FAMILY 기능 권한 (기존 구독은 교체)
PASS | ENT-05·06 구독 만료 후 유료 권한 차단, 무료 기능·자녀 데이터 유지
PASS | ENT-07 부모가 아닌 계정의 유료 권한 변경 차단
PASS | ENT-08 운영 환경에서 테스트 권한 사용 차단 (부여 API 차단 + 계산에서 제외)
## integration/link.test.ts 12
PASS | LINK-01 정상 부모·자녀 연결 (코드 → 요청 → 보호자 확인 → ACTIVE)
PASS | LINK-02 잘못된 연결 코드 차단 (+ 15분 5회 실패 시 잠시 차단)
PASS | LINK-03 만료된 연결 코드 차단 (10분)
PASS | LINK-04 사용된 코드 재사용 차단
PASS | LINK-05 자녀 다중 등록 (부모 1명이 자녀 3명: 생성 2 + 코드 연결 1)
PASS | LINK-06 연결 해제 후 자녀 조회 차단 (+ 자녀는 제한 상태로)
PASS | LINK-07 보호자 확인 실패·이메일 미인증 부모는 연결·자녀 정보 접근 불가
PASS | LINK-08 동의가 필요한 계정의 미동의 접근 차단 (가입 직후·동의 철회 후)
PASS | LINK-09 동의 기록 변경 및 철회 (기록은 지우지 않고 WITHDRAWN)
PASS | LINK-10 동시 연결 승인 요청 → 하나만 성공 (중복 처리 방지)
PASS | LINK-11 이미 보호자가 있는 자녀는 다른 부모가 코드로 가로챌 수 없음
PASS | LINK-12 보호자를 통한 자녀 비밀번호 초기화 (자녀 기존 세션 폐기)
## integration/openapi.test.ts 3
PASS | OAS-01 명세의 구현 API 와 서버에 등록된 경로가 정확히 같다
PASS | OAS-02 설계 전용 API 는 서버에 없음 (실제 동작하는 것처럼 보이지 않음)
PASS | OAS-03 저장소의 openapi.json 이 최신 (npx tsx src/cli/gen-openapi.ts 로 재생성)
## integration/rbac.test.ts 10
PASS | RBAC-01 플레이어의 부모 전용 API 접근 차단
PASS | RBAC-02 플레이어의 관리자 API 접근 차단 (쿠키·Bearer 모두)
PASS | RBAC-03 부모의 관리자 API 접근 차단
PASS | RBAC-04 부모의 다른 가정 자녀 조회 차단 (존재 여부도 비노출: 404)
PASS | RBAC-05 타인의 플레이어 프로필 수정 차단
PASS | RBAC-06 요청 데이터의 역할·계정 유형 변조 차단
PASS | RBAC-07 제한된 관리자의 권한 초과 차단 (+ 실패도 감사 기록)
PASS | RBAC-08 정지된 계정의 API 접근 차단 (기존 토큰 즉시 무효, 다시 로그인 불가)
PASS | RBAC-09 구독 권한의 클라이언트 변조 차단
PASS | RBAC-10 정상적인 본인 데이터 접근 성공
## unit/security.test.ts 25
PASS | T=59 → 94287082
PASS | T=1111111109 → 07081804
PASS | T=1111111111 → 14050471
PASS | T=1234567890 → 89005924
PASS | T=2000000000 → 69279037
PASS | T=20000000000 → 65353130
PASS | RFC 4226 HOTP 벡터
PASS | ±30초 허용, 그 밖은 거부
PASS | AES-256-GCM 왕복, 변조 거부
PASS | HMAC 은 비밀키마다 다르고 결정적
PASS | 연결 코드: 헷갈리는 글자 없음, 정규화
PASS | Argon2id 해시·검증, 같은 비밀번호도 매번 다른 해시(Salt)
PASS | 정책: 길이·흔한 비밀번호·반복·연속·아이디 포함
PASS | 개발 설정은 통과
PASS | 필수 비밀값이 없거나 짧으면 거부, 오류 메시지에 값 자체는 없음
PASS | 운영: 정상 설정은 통과
PASS | 운영: Mock 보호자 확인 → 시작 거부
PASS | 운영: 개발용 메일 → 시작 거부
PASS | 운영: 비보안 쿠키 → 시작 거부
PASS | 운영: 관리자 초기화 켜짐 → 시작 거부
PASS | 운영: http CORS → 시작 거부
PASS | 운영: 같은 비밀키 재사용 → 시작 거부
PASS | 운영: NODE_ENV 불일치 → 시작 거부
PASS | Mock 보호자 확인은 PRODUCTION 에서 만들 수도, 실행될 수도 없음
PASS | 비밀값 키 이름은 [REDACTED]
```

## 3. 변이 검사

테스트가 실제로 보안 규칙을 지키는지 보려고 코드를 일부러 망가뜨린 뒤 실행하고 원래대로 되돌렸다.

| 망가뜨린 곳 | 실패한 테스트 |
|---|---|
| `activeLinkOrThrow` 에서 부모 조건 제거 (다른 가정 자녀 조회 허용) | RBAC-04, RBAC-05 |
| `checkCsrf` 호출 제거 | AUTH-16 |

## 4. 부하 검증 (`npm run load`, `server/test-results/load-report.json`)

조건: 부모 500·플레이어 1,000·활성 연결 1,000 을 만든 별도 DB(`brainpark_load`), 서버와 DB·부하 도구가 같은 4코어 장비, 요청 제한은 측정을 위해 해제. 가상 사용자 100.

| 시나리오 | 요청 | 초당 | P50 | P90 | P97.5 | P99 | 최대 | 오류 |
|---|---|---|---|---|---|---|---|---|
| 로그인 15초 (100 동시) | 2,480 | 165 | 582ms | 615ms | 633ms | 784ms | 3,547ms | 0% |
| 조회 혼합 30초 (부모 50 + 플레이어 50: /auth/me·/parents/children·/players/me·/entitlements/me) | 39,032 | 1,301 | 71ms | 98ms | 108ms | 118ms | 389ms | 0% |
| 다른 가정 자녀 조회 시도 2,000건 | 2,000 | — | — | — | — | — | — | 2,000건 모두 404 (데이터 노출 0) |

부하 후 무결성: 계정 1,500, 활성 연결 1,000, 중복 아이디 0, 중복 이메일 0, 보호자 2명인 자녀 0, 역할 불일치 0.

판정:
- 조회 API: P95 목표 300ms 충족 (P97.5 = 108ms), 오류율 0% (< 1%).
- 로그인: **P95 목표 미달 (약 615~633ms)**. 원인은 의도한 비밀번호 해시 비용(Argon2id 19MiB·2회)이 4코어에서 초당 약 165회로 포화된 것. 로그인은 사용자당 드물게 일어나므로 보안 비용을 낮추지 않았다. 운영에서는 서버 수평 확장으로 해결하며, 비용 조정이 필요하면 사용자 결정 사항으로 남긴다.
- 이 값은 개발 장비 측정이며 운영 수용 인원으로 해석하지 않는다.

## 5. 기존 게임 회귀 테스트

`.github/workflows/tests.yml` 의 명령 111개 + 도구 검사 5개를 그대로 순서대로 실행 (장시간 검사는 CI 와 같은 3,000회). 총 2,828초.

실패 4건 (모두 같은 원인):

| 테스트 | 실패 항목 |
|---|---|
| rpg2-lab-ui | 페이지 오류 없음 — 404 |
| rpg2-lab-play-ui | 페이지 오류 없음 — 404 |
| rpg2-lab-master-ui | 페이지 오류 없음 — 404 |
| rpg2-lab-screens | 페이지 오류 없음 — 404 |

원인: 시험 화면이 사용자 제공 세계 지도 `lab/art/eresia-world.webp` 를 불러 보는데, 이 그림은 코드 주석대로 "저장소에는 넣지 않음" 이라 404 가 나고, 테스트는 콘솔 오류를 실패로 센다. 이 코드는 작업 시작 커밋 `54940f1` (그래픽 작업 쪽)에서 들어왔고 이번 작업은 게임·그래픽 파일을 하나도 바꾸지 않았다 (`git status` 로 확인). 그래픽 작업 쪽에서 처리할 사항으로 넘긴다.

전체 목록 (종료 코드 · 초 · 명령):

```
0 · 0 · node tools/gen-detective.js && git diff --exit-code learn/data/detective.js
0 · 0 · node tools/assets.js --check
0 · 1 · node tools/check-content.js
0 · 0 · node tools/ai-assets/cli.js registry --check
0 · 0 · node tools/equip-master.js --check
0 · 19 · node tests/assets.test.js
0 · 4 · node tests/rewards.test.js
0 · 12 · node tests/rpg.test.js
0 · 69 · node tests/detective.test.js
0 · 5 · node tests/hunt.test.js
0 · 7 · node tests/job.test.js
0 · 5 · node tests/balance.test.js
0 · 7 · node tests/content.test.js
0 · 57 · node tests/combat-fx.test.js
0 · 35 · node tests/economy.test.js
0 · 5 · node tests/ai-assets.test.js
0 · 1 · node tests/rpg2-ep1-gen.test.js
0 · 12 · node tests/ai-game.test.js
0 · 3 · node tests/rpg2-logic.test.js
0 · 1 · node tests/rpg2-phase26.test.js
0 · 33 · node tests/rpg2.test.js
0 · 94 · node tests/rpg2-phase26-ui.test.js
0 · 16 · node tests/rpg2-phase27-ui.test.js
0 · 0 · node tests/rpg2-mg2-core.test.js
0 · 144 · node tests/rpg2-mg2-ui.test.js
0 · 2 · node tests/rpg2-mg2-puzzles.test.js
0 · 123 · node tests/rpg2-mg2-puzzles-ui.test.js
0 · 0 · node tests/rpg2-mg2-memory.test.js
0 · 171 · node tests/rpg2-mg2-memory-ui.test.js
0 · 16 · node tests/rpg2-mg2-physics.test.js
0 · 266 · node tests/rpg2-mg2-physics-ui.test.js
0 · 1 · node tests/rpg2-mg2-lang.test.js
0 · 209 · node tests/rpg2-mg2-lang-ui.test.js
0 · 11 · node tests/rpg2-integration.test.js
0 · 193 · node tests/rpg2-integration-ui.test.js
0 · 11 · node tests/rpg2-final-qa.test.js
0 · 189 · node tests/rpg2-final-qa-ui.test.js
0 · 0 · node tests/rpg2-operation-policy.test.js
0 · 48 · node tests/rpg2-operation-policy-ui.test.js
0 · 7 · node tests/rpg2-battle-recovery.test.js
0 · 291 · node tests/rpg2-battle-recovery-ui.test.js
0 · 0 · node tests/rpg2-growth.test.js
0 · 39 · node tests/rpg2-growth-ui.test.js
0 · 0 · node tests/rpg2-skill-growth.test.js
0 · 1 · node tests/rpg2-skill-drop.test.js
0 · 63 · node tests/rpg2-skill-growth-ui.test.js
0 · 0 · node tests/rpg2-save-safety.test.js
0 · 25 · node tests/rpg2-save-safety-ui.test.js
0 · 16 · node tests/rpg2-a0-mp-leave-ui.test.js
0 · 0 · node tests/rpg2-ledger.test.js
0 · 3 · node tests/rpg2-ledger-ui.test.js
0 · 15 · node tests/rpg2-ledger-defects.test.js
0 · 0 · node tools/equip-master.js --check
0 · 1 · node tests/rpg2-equip-master.test.js
0 · 0 · node tests/rpg2-equip-gen.test.js
0 · 0 · node tests/rpg2-equip.test.js
0 · 0 · node tests/rpg2-equip-bag.test.js
0 · 2 · node tests/rpg2-equip-flow-ui.test.js
0 · 1 · node tests/rpg2-equip-echeck.test.js
0 · 0 · node tests/rpg2-policy-confirm.test.js
0 · 0 · node tests/rpg2-super-gauge.test.js
0 · 0 · node tests/rpg2-lab.test.js
0 · 0 · node tests/rpg2-lab-modules.test.js
1 · 4 · node tests/rpg2-lab-ui.test.js
0 · 0 · node tests/rpg2-round4-risks.test.js
0 · 0 · node tests/rpg2-lab-master.test.js
0 · 0 · node tests/rpg2-round4-kingdom.test.js
0 · 0 · node tests/rpg2-round4-jobs.test.js
0 · 0 · node tests/rpg2-round4-safety.test.js
0 · 0 · node tests/rpg2-round4-shop.test.js
0 · 2 · node tests/rpg2-round4-risks-ui.test.js
1 · 65 · node tests/rpg2-lab-play-ui.test.js
1 · 3 · node tests/rpg2-lab-master-ui.test.js
0 · 0 · node tests/rpg2-lab-v12.test.js
0 · 1 · node tests/rpg2-pong-rule.test.js
0 · 0 · node tests/rpg2-lab-fx2.test.js
0 · 0 · node tests/rpg2-lab-fx3.test.js
0 · 0 · node tests/rpg2-fx3-abuse.test.js
0 · 0 · node tests/rpg2-fx3-battle.test.js
0 · 0 · node tests/rpg2-lab-fx4.test.js
0 · 0 · node tests/rpg2-fx3-combo.test.js
0 · 0 · node tests/rpg2-lab-jobs6.test.js
0 · 0 · node tests/rpg2-lab-chapter.test.js
1 · 4 · node tests/rpg2-lab-screens.test.js
0 · 1 · node tests/rpg2-lab-gfx.test.js   # G-33 시험용 그래픽: 그림이 설치되지 않은 CI 에서는 기본 꺼짐만 확인
0 · 0 · node tests/rpg2-lab-gfx-av.test.js   # G-46~53 시험 소리·화면 디자인: CI 에서는 기본 꺼짐만 확인
0 · 7 · node tests/rpg2-pong-touch.test.js
0 · 5 · node tests/rpg2-round6-flow.test.js
0 · 0 · node tests/rpg2-round7-safety.test.js
0 · 32 · node tests/rpg2-round7-ui.test.js
0 · 5 · node tests/rpg2-round8-safety.test.js
0 · 2 · node tests/rpg2-round8-ledger-ui.test.js
0 · 1 · node tests/rpg2-rc-bundle.test.js
0 · 8 · node tests/rpg2-round8-fx3-ui.test.js
0 · 8 · node tests/rpg2-round8-labart.test.js
0 · 4 · node tests/rpg2-round8-cele.test.js
0 · 6 · node tests/rpg2-rc-package.test.js
0 · 1 · node tests/rpg2-round9-jobs-all.test.js
0 · 54 · node tests/rpg2-round9-longrun.test.js   # 3000전투: 상한이 다 찬 뒤 구간(2700→3000)으로 증가량을 잼 (1000전투째는 아직 채워지는 중)
0 · 9 · node tests/rpg2-round9-rc-play.test.js
0 · 0 · node tests/rpg2-round10-tune.test.js
0 · 0 · node tests/rpg2-round10-econ.test.js
0 · 0 · node tests/rpg2-round10-art.test.js
0 · 2 · node tests/rpg2-round10-ux.test.js
0 · 36 · node tests/rpg2-round11-fxsafe.test.js
0 · 6 · node tests/rpg2-round12-ux.test.js
0 · 39 · node tests/rpg2-round12-recovery.test.js
0 · 16 · node tests/rpg2-round12-mobile.test.js
0 · 22 · node tests/rpg2-round13-mg75.test.js
0 · 4 · node tests/rpg2-round13-security.test.js
0 · 0 · node tests/rpg2-round5-shop.test.js
0 · 0 · node tests/rpg2-lab-plan.test.js
0 · 3 · node tests/rpg2-round5-qa.test.js
0 · 125 · node tests/rpg2-lab-mg15.test.js
0 · 3 · node tests/rpg2-app-release.test.js
0 · 116 · node tests/rpg2-app-backup.test.js
```

## 6. 백업·복구 검사 출력

```
백업 완료: <임시폴더>/brainpark_dev-20261218T052838Z.dump (72K), sha256 27f7ce73fdf491568f51cc8cdd5ba99d60767f624f98e617c28a0ddd7e56221f
복구 완료: <임시폴더>/brainpark_dev-20261218T052838Z.dump → brainpark_restore_check
--- 원본 (테이블:행 수:내용 해시)
_prisma_migrations:2:3ad1c6278916405a0dbdc1ab4d4732e0
account_roles:6:bef7e59d7e0217eb69c333367dbba64d
account_security_events:0:d41d8cd98f00b204e9800998ecf8427e
accounts:6:bbf6d055322e583a3fd0e6909f21f8a7
admin_audit_logs:1:25ee63f7048d8e80706eb1c67d8c2f91
admin_profiles:1:836a9f0ef92de136c056be59f3ed2c40
auth_sessions:0:d41d8cd98f00b204e9800998ecf8427e
email_verifications:0:d41d8cd98f00b204e9800998ecf8427e
features:11:0e228a99d5720c82133bd301f763a8ac
link_codes:0:d41d8cd98f00b204e9800998ecf8427e
parent_child_links:2:4327d3de0b6e36efc8dd9905b712bf3c
parent_profiles:2:dd5d476b6b95444cfa0025af97fecda2
parental_consents:2:4af472ba5cbba5a9806829da3d3e5440
password_reset_tokens:0:d41d8cd98f00b204e9800998ecf8427e
permissions:22:854c889b6cfa01472f8696d880640166
plan_features:19:98c80048af4dc6ff12e8c9dcd36b2630
player_profiles:3:bb26b5ee85cf89213bfd87b407487a20
refresh_tokens:0:d41d8cd98f00b204e9800998ecf8427e
role_permissions:44:a3c1831835a792503a33d1c8eb5ad559
roles:8:e8e84e5ad32b2f0893f0e65d989701db
subscription_plans:3:e0f32b586fd7a32e55106112cb63962c
subscriptions:0:d41d8cd98f00b204e9800998ecf8427e
RESULT: PASS — 테이블 22개 행 수·내용 해시 모두 일치
복구본 감사 로그 수정 금지 트리거: 유지
```
