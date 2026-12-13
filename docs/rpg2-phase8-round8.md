# RPG2 8차 — EP1 완성·출시 후보 시험판 (시험 환경)

원본 수치는 저장소에 넣지 않았어요. 원본에서 나온 시뮬·실제 입력 결과·묶음 파일은 프로젝트 보고서 `rpg2-round8/` 에 있어요.
운영(LIVE·MAIN false)·운영 저장·sf:2·rv3 운영에는 아무것도 반영하지 않았고, 병합·배포도 하지 않았어요.

## 바뀐 것 (시험 환경)
- 시험 데이터 묶음: `tools/rpg2-rc-bundle.js` 로 마스터·편성·v12·회복 v3 를 JSON 한 파일로. 시작 화면에서 한 번 고르면 다음부터 자동 (`#rcfile`). 내 정보 화면에 묶음·정책 버전.
- 시험판 패키지: `tools/rpg2-rc-package.js` → zip 하나 (시험 화면만, 로컬 서버·안내·버전 기록). 운영 화면·서비스 워커·비공개 원본 없음. 안내: `docs/rpg2-rc-guide.md`.
- 전투 화면: 전직 경로에서 자동 연결된 특수 스킬 버튼 (원본 효과 문구·켜짐·다시 쓰기 대기·일부만 적용 표시), 패시브는 상시 표시.
- 연출: 레벨 업·장비 획득(상자 열기)·건설 완료 (기존 popup 동작 재사용, 동작 줄이기면 움직임 없음, 화면을 막지 않음).
- 그림: 시험 화면 전용 등록 경로 `install --lab` → `lab/art/present-lab.js` (운영 `assets/present.js` 는 그대로, `lab/art/*.png` 는 git 제외). Klein 4B 세트 라이선스 확인 → verified-allowed.
- 저장 안전 (결함 재현 후 수정): 같은 버전 이름·다른 내용 v12 를 v12 전투 중 연결 거부(내용 해시), 전직 경로 밖 스킬 장착 거부, 지급 기록 600건까지만 보관(장기 플레이 저장 증가), 백업 복원 뒤 화면을 열 때 원장 정산.
- 시뮬: `JOBS=1` 전직 포함 캠페인, 경제 지표(`econ`: 수입·판매·건설·물약·상점·건설 완료 시점).

## 검사 (CI 추가)
- `tests/rpg2-round8-safety.test.js` 13 · `tests/rpg2-round8-ledger-ui.test.js` 9 · `tests/rpg2-rc-bundle.test.js` 11
- `tests/rpg2-round8-fx3-ui.test.js` 17: 화면 전직·새 스킬 장착·특수 버튼·설명=실제 보정·새 스킬 실제 발동
- `tests/rpg2-round8-labart.test.js` 9 · `tests/rpg2-round8-cele.test.js` 9 · `tests/rpg2-rc-package.test.js` 13
- 미니게임 15종 전체(`LAB_PLAY_ALL=1`, 휴대폰 흉내 `LAB_MG15_MOBILE=1`)는 CI 빠른 3종과 따로 실행해 결과를 보고서에 붙임.

## 못 한 것·이유
- 그림 생성 0장 (GPU 없음). 사용자 PC 실행 목록만 (`rpg2-round8/graphics/local-pc-run.md`).
- Firefox·WebKit·실기기 미확인 (이 환경은 Chromium 만, Playwright 브라우저 추가 설치 안 함).
- 2차(Lv30)·3차(Lv45) 전직과 v12 초필살기는 EP1 자연 진행 밖이라 거의 검증되지 않음 (실제 입력 1번 2차 도달).
