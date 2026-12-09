# Phase 27.5-1 — 신규 스킬 미니게임 15종 공통 엔진·공통 화면

기준: main `3286b290e6d596217b610b66b9da662b977bbd01` (Phase 27 PR #14 병합본). 작업 브랜치 `claude/phase27-5-minigame-core`.

이번 단계는 **공통 엔진과 공통 화면 기반만** 만든다. 15종 게임 자체는 구현하지 않았고, 운영 전투의 신규 출제는 꺼져 있다 (기존 8종 그대로).

## 1. 기존 구조 조사

| 파일 | 역할 | 이번 단계와의 관계 |
|---|---|---|
| `rpg2/rng.js` | 씨앗 난수 `seeded`, `fixed`, `int/pick/shuffle` | 신규 엔진도 그대로 사용 |
| `rpg2/rules.js` | 확정 규칙 `CONFIRMED.games`(분류별 8종), 크리 10%, 실패 시 약한 공격 25% | 변경 없음 |
| `rpg2/data.js` | `GAMES`(기존 8종 이름), `CATS`(sub·main·power·ult) | 변경 없음. 신규 등급 ID로 `CATS` ID를 그대로 씀 |
| `rpg2/minigames.js` | 기존 8종 문제 생성·검증·출제 이력(`hist[game]`, 최근 30개)·실행기 `createRun` | 변경 없음 |
| `rpg2/minigame-ui.js` | 기존 미니게임 창 `MGUI.play()` → `'success'|'fail'|'timeout'` | 변경 없음 |
| `rpg2/battle.js` | 상태 `player → minigame → monster/win`. `begin()`이 분류에서 같은 확률로 출제, `playerAttack(skill, mg)`은 `success·fail·timeout`만 받음. 상태 검사로 중복 공격·중복 MP 차감 방지 | 변경 없음 (결과 계약을 맞춤) |
| `rpg2/ui.js` | 전투 화면. `useSkill()`에서 `makeProblem` → `MGUI.play` → `playerAttack` | 신규 엔진 분기 몇 줄 추가 (운영에서는 항상 기존 경로) |
| `rpg2/store.js` | 저장 `brainpark-rpg2-v1`, `hist` 필드 | 변경 없음. `hist.__mg2`만 새로 쓰일 수 있음 |
| `index.html`, `sw.js` | 스크립트 순서, 캐시 목록 | 신규 파일 2개 추가, 캐시 버전 v19 |

결과 계약: 기존 전투는 미니게임 결과를 `'success'|'fail'|'timeout'` 하나로 받고, 실패·시간 초과는 같은 실패 규칙(불발 75%·약한 공격 25%)을 쓴다.

## 2. 신규 파일 구조

- `rpg2/mg2-core.js` (`BP2.MG2`, Node에서도 그대로 실행) — 순수 로직
- `rpg2/mg2-ui.js` (`BP2.MG2UI`) — 공통 화면 (C안)
- `tests/rpg2-mg2-core.test.js` — 엔진 단위 검사 (91개)
- `tests/rpg2-mg2-ui.test.js` — 화면 검사 PC·휴대폰 4종 (71개)

ID는 `mg2:` 네임스페이스를 쓴다 (`mg2:pattern`, `mg2:balance` …). 기존 `pattern`·`balance`와 겹치지 않고, 기존 코드를 덮어쓰지 않는다.

## 3. 공통 엔진 (`rpg2/mg2-core.js`)

| 기능 | 구현 |
|---|---|
| 등록·조회 | `LIST`(01~15, 이름, 시간표), `ids()`, `get(id)` |
| 구현 여부 | `register(id, module)`로 게임 구현을 붙여야 `isImplemented`. 15종 ID만, 같은 게임 두 번 등록 불가 |
| 공통 출제 대상 | 모든 등급이 같은 15종 목록. `candidates()` = 구현된 게임만 |
| 같은 확률 출제·직전 제외 | `pick({rng, hist, pool})`: 직전 게임을 뺀 후보에서 같은 확률. 직전 게임은 `hist.__mg2.last`에 저장 (기존 이력 키와 별도) |
| 연령 정규화 | `ageKey`: 6 미만→6, 10 이상→10 (10세 이상) |
| 등급별 설정 | `config(id, age, tier)` → `{timeSec, limited, bonusSec, params, pending}`. 300조합 |
| 생명주기 | `createSession`: 안내(시간 안 흐름) → 기억 단계(따로) → 풀이 → 끝 |
| 문제 생성·검증 | `makeProblem(id, cfg)`: 검증 통과 문제만, 직전 문제 제외, 최근 30개 피함. 이력 키 = 게임 ID |
| 시간 | 확정 시간표, `null` = 무제한(시간 초과 없음), `addTime`(애너그램 정답 +3초) |
| 라운드·생명·기회·점수·목표 | `roundClear`, `lives`, `attempts`, `score/goal(autoGoal)` — 게임이 쓰는 것만 설정 |
| 정답·오답 | `answerCorrect`, `answerWrong`, `submit(ok)` |
| 결과 | `success·fail·timeout·giveup`, `onResult` 정확히 1번, 끝난 뒤 입력 무시 |
| 도전 포기 | `giveUp()` (어느 단계에서든) |
| 정리 | `createScope()`: 이벤트·타이머·interval·애니메이션 프레임을 모아 한 번에 정리 |
| 전투 결과 계약 | `toBattle`: success→success, timeout→timeout, fail·giveup→fail |

재도전(생명·기회 소모)과 라운드 진행은 풀이 시간을 되돌리지 않는다. 시간을 늘리는 방법은 `addTime`뿐이다.

## 4. 확정 시간표 (초, null = 무제한)

| 게임 | 보조 | 주 | 강화 | 필살기 |
|---|---:|---:|---:|---:|
| 패턴 | 10 | 20 | null | null |
| 저울 | 15 | 30 | null | null |
| Longcat | 15 | 30 | null | null |
| 선 잇기 | 15 | 30 | null | null |
| 각도 조절 | null | null | null | null |
| 카드 짝맞추기 | null | null | null | null |
| 스택타워 | null | null | null | null |
| 스트룹 | 10 | 20 | 30 | 45 |
| 순간기억력 | null | null | null | null |
| 핑퐁 | null | null | null | null |
| 애너그램 | 10 (+3) | 25 (+3) | null | null |
| 단어찾기 | 10 | 30 | null | null |
| 다른 그림 찾기 | 5 | 15 | null | null |
| 색깔 누르기 | null | null | null | null |
| 우봉고 | 15 | 30 | null | null |

## 5. 공통 화면 (`rpg2/mg2-ui.js`, C안)

- PC: 전투 화면 위에 큰 창(최대 980×780). 위쪽 줄에 HP·MP 막대, 몬스터 이름·레벨·HP, 사용 스킬. 마우스·키보드(버튼 포커스 + Enter/Space, 게임별 키).
- 휴대폰(640px 이하): 화면 전체. 맨 위 간결한 전투 상태, 그 아래 이름·도움말·포기, 나머지는 게임 영역. 뒤 페이지 스크롤 잠금, 게임 영역만 스크롤. 드래그 게임은 `data-drag`로 `touch-action:none`.
- 항상 표시: HP·MP, 몬스터 상태, 사용 스킬, 게임 이름, 간단한 방법, 도움말, 도전 포기(두 번 눌러야 포기).
- 필요할 때만: 남은 시간(제한 있을 때만), 외우기 시간, 생명, 기회, 점수/목표, 라운드, 제출 버튼(`submit:'button'`인 게임만).
- 안내 화면에서는 풀이 시간이 흐르지 않는다. 끝나면 결과를 보여 주고 1초 뒤 닫히며, 모든 타이머·이벤트를 정리한다.

## 6. 전투 연결과 보호

- `ui.js`의 `mg2Pick()`: 운영에서는 `MG2.liveEnabled()`가 `false`라서 항상 기존 8종 경로. 테스트 화면(`#bptest`)에서만 `window.__r2mg2pool`로 테스트 게임을 출제해 본다.
- 결과는 `toBattle()`로 바꿔 기존 `playerAttack`에 한 번만 넘긴다. 피해·크리·불발/약한 공격·MP·방어 게이지·대상 선택·사냥·보상·회복은 그대로다.
- 미니게임 중에는 전투 상태가 `minigame`이라서 다른 스킬·추가 공격이 막힌다 (브라우저 검사로 확인).

## 7. 검증 결과

- `rpg2-mg2-core` 91개 통과: 등록 15종, ID 충돌, 나이 5구간·등급 4개, **설정 300조합** 시간표 일치, 같은 확률(150,000번 카이제곱), 직전 제외, 씨앗 재현성, 제한 시간 경계(등급 4개), 무제한 100시간, +3초, 기억 단계, 생명·기회·점수·라운드, 포기, 결과 1번, 정리, 미구현 게임 운영 출제 0.
- `rpg2-mg2-ui` 71개 통과 (3번 반복): PC 공통 요소, 안내 중 시간 정지, 도움말, Enter 시작, 제출 버튼 연속 클릭, 다른 스킬 중복 발동 차단, 포기, 무제한·자동 제출, 키보드, 기억 단계·라운드, 시간 초과 전달, 직전 게임 제외, 휴대폰 320·360·390·430px(가로 넘침, 상단 상태, 게임 영역 비율, 버튼 44px, 스크롤 잠금, 터치 드래그, 연속 터치).
- **300개 실제 게임 플레이 검증은 하지 않았다.** 15종 게임이 아직 없기 때문이다. 화면 검사는 테스트 전용 가짜 게임(`test:quiz`, `test:tap`, `test:mem`)으로만 했다.
- 기존 테스트 17종 전부 그대로 통과 (기대값 변경 없음).

## 8. 미확정 정책 (확인 필요)

1. 게임별 난이도 값: 나이·등급별 문제 수, 크기, 복잡도, 목표 (`params`는 300조합 모두 `null`).
2. 백그라운드 전환 중 시간: 지금은 따로 처리하지 않아 실제 시간 기준으로 계속 흐른다.
3. 도움말을 연 동안 시간: 지금은 계속 흐른다.
4. 도전 포기의 전투 처리: 지금은 실패(불발 75%·약한 공격 25%)로 넘긴다. 포기 확인은 두 번 누르기 방식이다.
5. 구현된 게임이 직전 게임 하나뿐일 때: 신규 게임을 내지 않는다(null). 전투 연결 시에는 기존 8종으로 대체된다.
6. 기억·공개·점등 시간: 게임별 값(`memorizeMs`)은 미정이다. 엔진은 풀이 시간과 따로 관리한다.
7. 운영 활성화 조건: `LIVE.enabled`는 `false`로 고정. 15종 구현 후 켜는 시점과 방식은 승인을 받아야 한다.
