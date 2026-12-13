# RPG2 EP1 출시 후보 시험판 — 만들기·실행·초기화·오류 확인 (8차)

시험판은 **시험 화면(`lab/rpg2-lab.html`)만** 담은 zip 하나와, 사용자가 따로 가진 **시험 데이터 묶음 JSON 한 파일**로 움직인다.
운영 화면(`index.html`)·서비스 워커·운영 저장은 들어가지도, 읽히지도 않는다. 비공개 원본은 저장소와 zip 어디에도 넣지 않는다.

## 1. 만들기 (사용자 PC)

| 무엇 | 명령 | 결과 |
|---|---|---|
| 시험 데이터 묶음 (비공개 원본 포함, 저장소 밖에 보관) | `node tools/rpg2-rc-bundle.js --master <몬스터 v2 JSON> --plan <편성 CSV> --v12 <스킬 v12 JSON> --rv3 <회복 v3 JSON> --plan-kind 후보 > brainpark-ep1-rc-bundle.json` | 묶음 JSON (마스터·편성·v12·회복 v3, 각 파일 sha·버전 기록) |
| 시험판 패키지 | `node tools/rpg2-rc-package.js --label "8차 출시 후보"` | `dist/brainpark-rpg2-rc.zip` (`dist/` 는 git 제외) |

패키지 안: 시험 화면 HTML, 그 HTML 이 읽는 스크립트만(외부 주소는 거부), `assets/present.js` 와 실제 그림, `lab/art/present-lab.js`(시험 전용 그림),
`rc-server.js`(의존성 없는 127.0.0.1 서버), `README-RC.txt`(아래 2~4절 요약), `rc-manifest.json`(코드 커밋·시험 정책 `lab-1`·묶음 형식·파일별 sha).

## 2. 실행

- **PC**: 압축 풀기 → `node rc-server.js` (Node 없으면 `python -m http.server 8765 --bind 127.0.0.1`) → `http://127.0.0.1:8765/lab/rpg2-lab.html#tabs`
  → 시작 화면 **시험 데이터 묶음 불러오기** 에서 묶음 JSON 선택(한 번만, 다음부터 자동) → 직업 선택.
- **모바일**: 같은 집 와이파이의 PC 에서 서버를 켜고 `rc-server.js` 의 `127.0.0.1` 을 PC 내부 IP 로 바꿔 연다. 묶음 JSON 은 휴대폰의 파일 고르기로 넣는다.
  실제 휴대폰 확인은 아직 안 함(자동 검사는 모바일 화면 크기·터치 흉내만).
- 개발자 도구는 필요 없다.

## 3. 초기화

화면 위 **시험 자료 지우기** → 확인. `bp2lab:` 키와 IndexedDB `brainpark-rpg2-lab-ledger` 만 지운다. 운영 저장(`brainpark-*`)은 그대로.

## 4. 오류 확인

- 화면 아래 기록에 `거부:` 와 이유가 나온다 (예: 사냥 지역을 먼저 고르세요).
- 주소 끝을 `#diag` 로 바꾸면 진단 화면(전투 번호·판정·정산 상태). 진단 저장은 플레이 저장과 따로.
- 보고할 때: 화면 캡처 + 내 정보 화면의 **시험 데이터** 줄(묶음 파일·버전·정책).

## 5. 시험 전용 그림 등록 (운영과 분리)

`node tools/rpg2-ep1-gen.js install <작업 목록> <id…> --lab` → `lab/art/<파일>` + `lab/art/present-lab.js` 만 바뀐다.
`assets/`·`assets/present.js`(운영)는 그대로. `lab/art/*.png` 는 git 제외. 운영 등록은 지금처럼 `--lab` 없이 (라이선스 확인 전에는 보류).

## 6. 자동 검사

`tests/rpg2-rc-package.test.js`(zip 정상·운영 파일/원본 없음·압축 풀어 서버로 열기·묶음으로 시작·새로고침 복구·운영 키 그대로),
`tests/rpg2-rc-bundle.test.js`, `tests/rpg2-round8-labart.test.js`.
