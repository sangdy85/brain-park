# 17. 사용자 계정 + 플레이 (v3 게임 연결)

대상 게임: 사용자 PC 의 **v3 캐릭터 사본** (`D:\AI\BrainPark\v3\app`, 첫 화면 `proto/index.html`).
GitHub 의 `index.html`(학습 왕국)·`lab/rpg2-lab.html`(두뇌 RPG 시험판)은 옛 화면이라 연결하지 않는다 (앞서 넣었던 연결은 모두 되돌림).
보호자 기능은 설계만 유지하고(문서 03·07·09), 지금은 `GUARDIAN_CONSENT_MODE=deferred` 로 스스로 가입한 플레이어가 바로 플레이한다.

## 1. 연결 방식 — 게임 폴더는 바꾸지 않는다

| 항목 | 내용 |
| --- | --- |
| 게임 파일 | 바꾸지 않음. 서버가 `GAME_ENTRY`(기본 `/proto/index.html`)를 보낼 때만 첫 `<script>` 앞에 `/online/config.js`·`/online/account.js` 2줄을 끼워 넣는다 |
| 여는 폴더 | `GAME_DIRS`(기본 `proto,game`)만. 숨김 파일·`tools/`·상위 폴더·모르는 확장자는 404 |
| 계정 공간 | v3-core.js 가 이미 `ACCT = ?acct= → localStorage 'bp-v3-acct' → 'trial'` 로 저장 공간을 나눈다. 로그인하면 `bp-v3-acct = on-<계정 번호>` 로 정하고 새로 고침 → 그 계정 전용 공간에서 게임이 돈다 |
| 로그인 전 | `trial` 공간 그대로 ("로그인 없이 이 기기에서만 하기"). 처음 가입할 때 trial 진행이 있으면 가져올지 묻고, 가져와도 trial 은 남는다 |
| `?acct=` | 시험용 계정 지정이므로 온라인을 끈다 (기존 시험 방식 그대로) |
| 서버 없이 열기 | `static-server.js`·파일 직접 열기에서는 스크립트가 끼워지지 않아 기존과 똑같다 |

## 2. 계정에 올리는 범위 (형식 `bp3-v1`)

- `bp2lab-v3:<ACCT>:` 로 시작하는 localStorage 키 전부 (캐릭터 `brainpark-rpg2-v1`, 백업·손상 보관 키 등), 앞머리를 뗀 이름으로
- 계정별 키: `bp-v3-ui:v1:<ACCT>` → `x.ui`, `bp-arena-trial:v1:<ACCT>` → `x.arena`, `bp-trial-mgintro:v1:<ACCT>` → `x.mgintro`
- IndexedDB `brainpark-v3-<ACCT>` 의 `meta`·`rec`·`quar` (장비 정산 기록)
- 올리지 않음: 기기 설정 키(`bp-acx-opts`, `bp-cp-fx`, `bp-cp-q`, `bp-dr-theme`, `bp-kb-*`, `bp2lab-gfx*`) — 기기마다 다를 수 있는 화면 설정

읽기·쓰기는 게임 저장 잠금(`<이름 공간>brainpark-rpg2-save`) 안에서 한다. 게임 규칙·저장 형식은 해석하지 않고 원문 그대로 옮긴다.

## 3. 동기화 규칙

- 20초마다, 화면을 떠날 때 변경이 있으면 올린다. 서버 저장 번호(revision)로만 덮어쓴다.
- 다른 기기가 먼저 저장했으면(409) "다른 기기 진행으로 / 이 기기 진행으로" 를 고른다. 고르지 않은 쪽은 서버 이력(20개) 또는 기기 보관본(IndexedDB `bponline-stash`, 10개)에 남는다.
- 게임은 시작할 때마다 저장을 다시 쓴다(백업 시각 등). 시작 전 상태가 마지막 동기화와 같고 사용자가 아직 손대지 않았으면 그 다시 쓰기는 변경으로 보지 않는다 → 열기만 한 기기가 저장 번호를 올려 다른 기기에 충돌 질문을 띄우지 않는다.
- 서버 저장을 넣기 전에는 연출 재생·명령 입력 중(`CP.busy()`, `__cpBattle.isLocked()`)이면 최대 15초 기다린다.
- 로그아웃: 올린 뒤 이 기기의 계정 공간을 비우고(보관본은 남김) trial 로 돌아간다.

## 4. 실행 (사용자 PC, Docker 없이)

```
(Node 22 이상. PC 에 Node 20 만 있으면 nodejs.org 휴대용 zip 을 따로 풀어 그 창에서만 씀)
cd packages\shared-contracts && npm ci && cd ..\..\server
npm ci
copy .env.example .env      (CHANGE_ME 와 비밀키 4개를 무작위 값으로, GAME_STATIC_DIR=D:\AI\BrainPark\v3\app)
play-local.cmd              (개발용 DB 켜기 → DB 구조 맞추기 → 서버 시작)
```

브라우저에서 `http://127.0.0.1:4000/` 을 연다. 개발용 DB 는 `npm run db:local` (embedded-postgres, 무료·MIT, 설치나 서비스 등록 없음, 데이터는 `server/.local-pg`).

## 5. 시험

| 시험 | 결과 |
| --- | --- |
| 서버 자동 시험 (vitest) | 104/104 통과 (WEB-01~03 은 v3 모양의 시험용 게임 폴더로 다시 작성, SAVE-11 옛 형식) |
| 브라우저 시험 (`npm run test:e2e`, Chromium 두 기기) | 30/30 통과. 시험용 가짜 게임(`tests/fixtures/v3-game`)은 실제 v3 의 저장 방식(ACCT·이름 공간·IndexedDB·잠금·시작 시 다시 쓰기)만 흉내 낸다 |
| 개발용 DB (`db:local`) | 리눅스에서 시작·DB 생성·마이그레이션 적용 확인 |
| 실제 v3 게임에서 확인 (사용자 PC, 2026-12-18) | 첫 화면 로그인 창 → 가입 → 계정 공간(on-…)으로 새로 고침 → 검사 캐릭터 생성·월드맵 정상 → 30초 뒤 서버 저장 1번 → 빈 브라우저에서 같은 아이디로 로그인해 같은 캐릭터. 콘솔 오류·404 없음. 전투로 레벨을 올린 뒤 이어지는지는 아직 확인 안 함 |
| PC 확인에서 고친 것 | 계정 표시가 월드맵 아래 메뉴(영웅·기술·가방)를 가려 오른쪽 가장자리 작은 아이콘으로 옮김. 그래픽 모듈(pixi)의 blob: 워커가 화면 보안 정책에 막혀 `worker-src blob:` 허용 |

## 6. 남은 일

- 지도 사본(v3-envB)과 합친 뒤에도 같은 방식으로 동작하는지 확인 (게임 파일을 바꾸지 않으므로 합쳐도 따로 옮길 것 없음).
- 앱(안드로이드) 연결: 쿠키 대신 토큰, 앱 화면 정책 변경 필요.
- 서버 쪽 진행 검증(부정 방지)은 없음. 저장은 원문 보관만 한다.
