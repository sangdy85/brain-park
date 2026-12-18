# 01. 기존 게임 전수 분석 (ONLINE-01A)

- 분석 대상: `feature/online-platform-phase-01` 의 출발점 `54940f1` (= `origin/claude/rpg2-trial-art-build`, 원격의 모든 브랜치 포함). 사용자 PC 의 커밋 안 된 작업(그래픽·지도·스토리)은 이 분석에 들어 있지 않다.
- 방법: 소스 직접 읽기 + 기존 테스트 실행(13-test-report.md). 게임 코드는 수정하지 않았다.

## 1. 분석 항목

| 구분 | 확인 내용 (실제 소스 기준) |
|---|---|
| 프로젝트 구조 | 빌드 도구 없는 정적 웹앱. 루트 `index.html`(앱 본체·기존 수학 RPG, 약 240KB) + `learn/`(학습 왕국) + `rpg/`(Phase 19 경제 모듈) + `rpg2/`(현재 주력 두뇌 RPG, JS 61개·약 13,500줄) + `lab/rpg2-lab.html`(격리 시험 화면) + `platform/`(Android·Windows 래퍼) |
| 개발 언어 | 순수 JavaScript (ES2020, 모듈 번들러 없음, `(function(root){...})` 패턴으로 Node·브라우저 공용). TypeScript 없음 |
| 실행 환경 | 브라우저 PWA(`manifest.webmanifest`, `sw.js` 오프라인 캐시) · Android(Capacitor 9.2, 패키지 `com.brainpark.kingdom`) · Windows(Electron 45.7) — 둘 다 `tools/rpg2-app-build.js` 가 만든 `www/` 를 그대로 싣는다 |
| 게임 엔진 | 자체 구현. 규칙(순수 함수) ↔ 화면(DOM·Canvas) 분리: `rpg2/rules.js`·`data.js`·`damage.js`·`battle.js`·`hunt.js`·`growth.js`·`kd2.js`(왕국) / 화면 `ui.js`·`battle-ui.js`·`minigame-ui.js`·`mg2-*-views.js` |
| 게임 상태 | 캐릭터 1명 = 저장 객체 하나 (`rpg2/store.js defaults()`: `cls, lv, exp, gold, hp, mp, owned, skills, eq, bag, drops, paid, hist, kills, hunt, jd, kingdom`). 전투 진행은 별도 키 |
| 저장 방식 | **localStorage**(캐릭터·전투·백업) + **IndexedDB**(장비 정산 원장) + Web Locks(다중 탭 잠금). 서버 저장 없음 |
| 저장 키 | 아래 2절 표 |
| 캐릭터 | 직업 ID `mage`·`archer`·`sword`·`tao` (`rpg2/data.js CLASSES`), 기본 HP 45/45/50/50, Lv 1~50 (`growth.js MAX_LEVEL`), 경험치 누적 `exp`, 전직은 기존 수학 RPG(`index.html`) 5차까지 |
| 전투 | 피해 `damage.js`(스킬 피해 + 무기 공격력 × 배율), 승패·턴 `battle.js`, 판정 난수 = 전투 ID + 턴 씨앗(`recovery.js seedOf`). **모두 클라이언트에서 계산** |
| 보상 | `hunt.js` 가 보상을 정하고 `store.js pay(d,key,rw)` 가 지급 키로 한 번만 반영 (`d.paid`), 판정 저널 `recovery.js`(write-ahead) |
| 미니게임 | 기존 8종 `rpg2/minigames.js` + 신규 15종 `mg2-core.js`(+lang·memory·physics·puzzles). 문제 생성·정답 판정 모두 클라이언트. 나이 6~10 단계 |
| 인벤토리 | `d.bag`·`d.eq`(착용) + `equip.js`·`equip-bag.js`·`equip-gen.js`(장비 생성·판매·상자), 정산 원본 IndexedDB `ledger.js` |
| 왕국 | `kd2.js`: `tick(now)` 로 지난 시간만큼 건설·생산 진행. 시각은 **기기 시계**(뒤로 감기는 막지만 앞으로 돌리기는 로컬만으로 못 막는다고 소스 주석에 명시) |
| 테스트 | Node 스크립트 + Playwright(브라우저) 테스트 111개 명령 (`.github/workflows/tests.yml`), 데이터 검사 도구 5개. 프레임워크 없이 `node tests/x.test.js` |
| 빌드 | 웹: 빌드 없음. 앱: `node tools/rpg2-app-build.js --out www` → Android `cap sync`·Gradle / Windows `electron-builder` (`.github/workflows/platform.yml`) |
| 보안 | 외부 서버 통신 없음 (그림 로딩·서비스 워커만, ComfyUI 는 개발 도구·localhost 한정). 앱 빌드에 CSP 주입. **부모 대시보드 비밀번호가 소스에 고정값 `PIN='0011'` (`index.html:508`)** — 로컬 잠금용이며 온라인 인증으로 쓰면 안 됨 |

## 2. 저장 키 (기존 데이터 위치)

| 키 | 저장소 | 내용 | 쓰는 곳 |
|---|---|---|---|
| `brainpark-v2` | localStorage | 앱 전체(이름·나이·코인·학습 기록 `learn`·기존 수학 RPG `rpg`) | `index.html`, `learn/core.js` |
| `brainpark-rpg2-v1` | localStorage | 두뇌 RPG 캐릭터 저장 (`v:1`, 형식 `sf:1`) | `rpg2/store.js` |
| `brainpark-rpg2-backup-v1` | localStorage | 정상 저장 백업 `{v,at,sum,data}` | `store.js saveSafe` |
| `brainpark-rpg2-corrupt-v1` / `-premig-v1` | localStorage | 손상 원본·Lv51+ 보정 전 원본 보존 | `store.js` |
| `brainpark-rpg2-battle-v1` | localStorage | 진행 중 전투·판정 저널 | `rpg2/recovery.js` |
| `brainpark-rpg2-ledger` | IndexedDB | 장비 정산 원본 (판매·상자) | `rpg2/ledger.js` |
| `bp2lab:*` / `brainpark-rpg2-lab-ledger` | localStorage / IndexedDB | 시험 화면 격리 저장 | `rpg2/lab.js` |
| `bp2lab-app:*` / `brainpark-rpg2-lab-app-ledger` | localStorage / IndexedDB | Android·Windows 시험 앱 저장 (+ 파일 백업 `platform/common/app-backup.js`) | 앱 빌드 |

## 3. 데이터 흐름 (게임 실행 → 저장)

| 단계 | 관련 파일 | 핵심 함수 | 데이터 구조 | 저장 시점 | 서버 전환 필요 | 위험도 | 기존 게임 영향 (이번 단계) |
|---|---|---|---|---|---|---|---|
| 게임 실행 | `index.html`, `rpg2/ui.js`, `sw.js` | 앱 부트, 서비스 워커 | — | — | 아니오 (정적 배포 유지) | 낮음 | 없음 |
| 캐릭터 초기화 | `rpg2/store.js` | `defaults()`, `chooseClass()` | 저장 객체 (직업 1회 선택) | 직업 선택 즉시 | 예 (ONLINE-02: 계정당 캐릭터 여러 개 → `characters`) | 중 | 없음 |
| 데이터 불러오기 | `rpg2/store.js`, `rpg2/save.js` | `loadSafe()`, `parseMain()`, `SAVE.tx()` | JSON 문자열, 백업·손상 복구 | 화면 진입 | 예 (서버 상태 + 오프라인 캐시) | 높음 | 없음 |
| 전투 | `battle.js`, `damage.js`, `recovery.js` | `createBattle()`, `computeHits()`, 판정 저널 | 전투 키 + `jd` | 판정마다 (write-ahead) | 단계적 (결과 검증부터, 지침 11.2) | 높음 | 없음 |
| 학습(미니게임) | `minigames.js`, `mg2-*.js`, `learn/core.js` | 문제 생성·판정 | 출제 이력 `hist`, 학습 기록 `brainpark-v2.learn` | 판 종료 | 예 (학습 기록 계정 단위 통합) | 중 | 없음 |
| 보상 지급 | `hunt.js`, `store.js` | `pay(d,key,rw)` (지급 키로 1회) | `paid`, `gold`, `exp`, `drops` | 처치·승리 | **예 (서버 검증 1순위: 골드·경험치)** | 높음 | 없음 |
| 상태 변경 | `growth.js`, `kd2.js`, `equip*.js` | `gainExp()`, `tick(now)`, 판매·상자 | `lv`, `kd2`, `bag`, 원장 | 즉시 | 예 (왕국 시간은 서버 시각) | 높음 | 없음 |
| 저장 | `store.js`, `save.js`, `ledger.js` | `saveSafe()` (쓰기 → 다시 읽어 확인 → 백업) | 문자열 전체 덮어쓰기 | 변경마다 | 예 (전체 덮어쓰기 금지 → 행동 단위, 버전 번호) | 높음 | 없음 |

## 4. 온라인 전환에 쓸 수 있는 기존 설계

- **지급 키로 한 번만 지급**(`pay`), **판정 ID 로 한 번만 반영**(`jd`) → 서버의 요청 ID(멱등 키)·`reward_transactions` 의 고유 키로 그대로 옮길 수 있다.
- **결정적 난수**(전투 ID + 턴 씨앗) → 서버가 같은 판정을 다시 계산해 검증 가능.
- **저장 형식 버전**(`v`, `sf`) + 미래 형식 읽기 전용 → 서버 `save_version`·스키마 버전과 맞춤.
- 직업 ID(`mage/archer/sword/tao`)와 학습 연령(6~10) → `packages/shared-contracts` 에 같은 값으로 고정 (`JOB_CODES`, `LEARNING_AGES`).

## 5. 권장 아키텍처와의 충돌 검사

| 지침 권장 | 기존 환경 | 판단 |
|---|---|---|
| Node.js LTS + TypeScript 서버 | 게임은 JS, 테스트는 Node 22 | 충돌 없음. 서버를 별도 패키지(`server/`)로 |
| Fastify·Prisma·PostgreSQL·Zod·Vitest | 게임에 서버·DB 없음 | 충돌 없음 |
| Playwright E2E | 기존 테스트가 Playwright 사용 | 같은 도구. 서버는 HTTP 주입 테스트(Vitest)로 충분해 이번 단계 E2E 브라우저 테스트는 없음 |
| 모노레포 워크스페이스 | 루트 `package.json` 없음, CI 가 루트에서 `npm install --no-save` | **루트 워크스페이스를 만들지 않음** (CI 동작 변경 방지). `server` 가 `packages/shared-contracts` 를 `file:` 의존성으로 씀 |

→ **중대한 충돌 없음**: 게임 엔진 교체·데이터 삭제·대규모 이동 없이 ONLINE-01B 이후를 진행했다.

## 6. 발견한 기존 문제·주의 사항 (수정하지 않고 기록만)

1. 부모 대시보드 비밀번호 고정값 `0011` (`index.html:508`, `learn/core.js pinGate`). 오프라인 잠금으로만 쓰이고 있으며 온라인 부모 인증과 연결하면 안 된다. 온라인 부모 대시보드는 부모 계정 로그인으로 대체 (ONLINE-02 이후).
2. 모든 보상·전투·미니게임 판정이 클라이언트 → 온라인 재화는 서버 검증 전까지 신뢰할 수 없다 (08 문서).
3. 왕국 생산은 기기 시계 기준 (소스 주석에 "시계를 앞으로 돌리는 조작은 로컬 저장만으로는 막을 수 없다" 명시) → 온라인에서는 서버 시각.
4. 기기당 캐릭터 1명 저장 구조 → 계정당 여러 캐릭터 구조로 옮길 때 변환 필요 (08 문서).
