# RPG2 EP1 출시 후보 시험판 — 만들기·실행·초기화·오류 확인 (8·9차)

시험판은 **시험 화면(`lab/rpg2-lab.html`)만** 담은 zip 하나와, 사용자가 따로 가진 **시험 데이터 묶음 JSON 한 파일**로 움직인다.
운영 화면(`index.html`)·서비스 워커·운영 저장은 들어가지도, 읽히지도 않는다. 비공개 원본은 저장소와 zip 어디에도 넣지 않는다.

## 1. 만들기 (사용자 PC)

| 무엇 | 명령 | 결과 |
|---|---|---|
| 시험 데이터 묶음 (비공개 원본 포함, 저장소 밖에 보관) | `node tools/rpg2-rc-bundle.js --master <몬스터 v2 JSON> --plan <편성 CSV> --v12 <스킬 v12 JSON> --rv3 <회복 v3 JSON> --plan-kind 후보 > brainpark-ep1-rc-bundle.json` | 묶음 JSON (마스터·편성·v12·회복 v3, 각 파일 sha·버전 기록) |
| 시험판 패키지 | `node tools/rpg2-rc-package.js --label "8차 출시 후보"` | `dist/brainpark-rpg2-rc.zip` + `dist/brainpark-rpg2-rc.zip.sha256`(zip 전체 SHA256) (`dist/` 는 git 제외) |

패키지 안: 시험 화면 HTML, 그 HTML 이 읽는 스크립트만(외부 주소는 거부), `assets/present.js` 와 실제 그림, `lab/art/present-lab.js`(시험 전용 그림),
`rc-server.js`(의존성 없는 서버, 기본 127.0.0.1), `start-rc.bat`·`stop-rc.bat`(Windows), `start-rc.sh`·`stop-rc.sh`(macOS·Linux), `README-RC.txt`(아래 2~4절 요약),
`rc-manifest.json`(코드 커밋·시험 정책 `lab-1`·묶음 형식·파일별 전체 SHA256), `SHA256SUMS.txt`(zip 안 모든 파일, `sha256sum -c SHA256SUMS.txt` 로 확인).
Windows 에서 확인: `certutil -hashfile brainpark-rpg2-rc.zip SHA256` 결과가 `.sha256` 파일과 같은지 본다.

## 2. 실행

- **Windows**: 압축 '모두 풀기' → `start-rc.bat` 두 번 누르기 (Node 가 있으면 `node rc-server.js 8765 --open`, 없으면 Python 서버) → 브라우저가 열림
  → 시작 화면 **시험 데이터 묶음 불러오기** 에서 묶음 JSON 선택(한 번만, 다음부터 자동) → 직업 선택.
  끄기: `stop-rc.bat` (= `node rc-server.js --stop`: 서버가 남긴 `rc-server.pid` 의 비밀값으로 127.0.0.1 에서만 끄기 요청) 또는 서버 창에서 Ctrl+C.
  포트가 이미 쓰이면 안내가 나오고 끝남 → `node rc-server.js 8766`.
- **macOS·Linux**: `sh start-rc.sh` / `sh stop-rc.sh`.
- **모바일**: 기본 서버는 127.0.0.1 에만 열리므로 휴대폰에서 보려면 사용자가 직접 `node rc-server.js 8765 --host <PC 내부 IP>` 로 켠다 (집 안 네트워크만, 방화벽은 '개인 네트워크'만).
  http 내부 IP 는 보안 컨텍스트가 아니어서 Web Locks(여러 탭 보호)가 없다. 저장·원장은 동작한다(9차 실측). 여러 탭 보호까지 보려면 아래 '모바일 보안 컨텍스트'.
  실제 휴대폰 확인은 아직 안 함(자동 검사는 모바일 화면 크기·터치 흉내와 내부 IP 접속 흉내).

### 모바일 보안 컨텍스트 (시험 전용)
1. Android + USB: `adb reverse tcp:8765 tcp:8765` → 휴대폰에서 `http://127.0.0.1:8765/lab/rpg2-lab.html#tabs` (휴대폰에게는 127.0.0.1 이라 보안 컨텍스트, 방화벽·인증서 불필요).
2. 자체 서명 HTTPS: `openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 30 -subj "/CN=<IP>" -addext "subjectAltName=IP:<IP>"`
   → `node rc-server.js 8765 --host <IP> --https --cert cert.pem --key key.pem` → `https://<IP>:8765/...` 인증서 경고에서 계속. 시험 뒤 key.pem 삭제.
   공유기 포트 개방·외부 공개 금지.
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
`tests/rpg2-round9-rc-play.test.js`(9차: SHA256 확인 → 풀린 zip 의 rc-server.js 로 직업 선택·묶음·실제 미니게임 전투·CH1 완료·장비 착용·물약·건설·`--stop` 뒤 재실행·저장 복구·초기화, 18개),
`tests/rpg2-rc-bundle.test.js`, `tests/rpg2-round8-labart.test.js`.
