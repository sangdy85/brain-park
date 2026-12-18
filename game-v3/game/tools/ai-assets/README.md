# Brain Park AI 그래픽 에셋 파이프라인 (Phase 20)

이 컴퓨터에서 돌아가는 ComfyUI(`http://127.0.0.1:8188`)로 게임 그림을 만들고, 후처리·검수를 거쳐 **승인한 그림만** 게임 `assets/` 폴더에 넣는 도구예요.

- 유료 AI API·외부 AI 서비스를 부르지 않아요. ComfyUI 주소는 `localhost`/`127.0.0.1`만 허용해요 (다른 주소는 설정 단계에서 거부).
- 게임은 이 도구나 ComfyUI 없이 돌아가요. 게임은 `assets/present.js`에 등록된 PNG/WebP 파일만 읽고, 없으면 원래 캔버스 그림을 써요.
- 설치할 패키지 없음: Node.js 18 이상(20 이상 권장)만 있으면 돼요. 배경 제거·PNG 처리는 Node 기본 기능으로 해요.

## 폴더

| 용도 | 기본 경로 (Windows) | 바꾸는 법 |
| --- | --- | --- |
| 워크플로 JSON | `C:\AI\BrainPark\workflows` | `BP_AI_WORKFLOWS` |
| 기준 이미지 | `C:\AI\BrainPark\references` | `BP_AI_REFERENCES` |
| 생성 원본·가공본 | `C:\AI\BrainPark\generated` | `BP_AI_GENERATED` |
| 승인본 | `C:\AI\BrainPark\approved` | `BP_AI_APPROVED` |
| 상태·리포트·오류 기록 | `C:\AI\BrainPark\state` | `BP_AI_STATE` |

한 번에 바꾸려면 `BP_AI_ROOT`. ComfyUI 주소는 `BP_COMFY_URL`, 체크포인트는 `BP_AI_CHECKPOINT`.
환경변수 대신 `tools/ai-assets/config.example.json`을 `config.local.json`으로 복사해서 고쳐도 돼요 (이 파일은 Git에 올라가지 않아요).
Windows가 아니면 기본 작업 폴더는 `~/BrainParkAI`예요.

워크플로는 작업 폴더의 `workflows\txt2img.api.json`, `img2img.api.json`을 먼저 쓰고, 없으면 저장소에 든 기본 파일(`tools/ai-assets/workflows/`)을 써요.
직접 만든 워크플로를 쓰려면 ComfyUI에서 **Export (API)** 로 저장해 같은 이름으로 넣으세요. 노드 번호가 달라도 괜찮아요:
SaveImage → VAEDecode → KSampler 연결을 따라가서 긍정·부정 프롬프트(CLIPTextEncode), 체크포인트, EmptyLatentImage 또는 LoadImage를 찾아요.
노드 제목에 `[bp:positive]`, `[bp:negative]`, `[bp:save]`를 넣으면 그 노드를 우선 써요.

## 처음 한 번

PowerShell에서 저장소 폴더로 이동한 뒤:

```powershell
node tools\ai-assets\cli.js init          # 작업 폴더 만들기 + 기본 워크플로 복사
node tools\ai-assets\cli.js status        # ComfyUI 연결·GPU·큐 확인 (ComfyUI가 켜져 있어야 함)
node tools\ai-assets\cli.js models        # 설치된 체크포인트와 DreamShaper_8_pruned.safetensors 확인
```

기준 이미지(선택): 몬스터 **종류마다 따로** `C:\AI\BrainPark\references\monsters\<base>.png`에 넣어요 (예: `slime.png`, `goblin.png`, `dragon.png`).
기준 이미지가 있으면 img2img(denoise 0.30), 없으면 txt2img로 만들어요. 슬라임 기준 이미지는 슬라임에만 쓰여요.
몬스터의 base 이름(slime, goblin, mushroom, dragon …)은 `tools/ai-assets/registry.json`의 `base`에서 볼 수 있어요.

## 최초 시범: 슬라임 5종

```powershell
node tools\ai-assets\cli.js slimes                # 계획만 보기 (dry-run, 서버에 아무것도 보내지 않음)
node tools\ai-assets\cli.js slimes --execute      # 실제 생성
node tools\ai-assets\cli.js review serve          # 검수 화면 http://127.0.0.1:8190
```

| 시범 | 실제 게임 ID | 그림 키 |
| --- | --- | --- |
| 기본 슬라임 | `slime` (초록 슬라임, 2단계) | `mon.slime` |
| 화염 슬라임 | `lavaSlime` (용암 슬라임, 51단계) | `mon.lavaSlime` |
| 냉기 슬라임 | `snowSlime` (눈송이 슬라임, 41단계) | `mon.snowSlime` |
| 독 슬라임 | **게임에 없음** | `trial.slime.poison` (비교용, 게임에 설치하지 않음) |
| 암흑 슬라임 | `shadowSlime` (그림자 슬라임, 81단계) | `mon.shadowSlime` |

1. 기본 슬라임을 만들고 (기준 이미지가 있으면 img2img 0.30, 없으면 txt2img)
2. 나머지 4종은 두 방법으로 만들어 검수 화면에서 나란히 비교해요
   - **색 변형**(먼저 권장): 기본 슬라임 가공본의 몸색만 속성색으로 바꿈. 실루엣이 같고, 흰 눈·외곽선·투명도는 그대로. ComfyUI를 쓰지 않아요
   - **img2img 변형**: 기본 슬라임 원본에서 denoise 0.40~0.55(기본 0.475 → 0.48)로 속성 프롬프트를 더해 다시 그림. `--denoise 0.5`로 바꿀 수 있어요
3. 마음에 드는 쪽을 승인하고, 나머지는 반려하거나 재생성 요청을 해요

슬라임 시범을 하나 이상 승인하기 전에는 `batch`가 실행되지 않아요(품질 게이트). 몬스터·장비·펫 전체 생성은 품질 검수 뒤에 해 주세요.

## 명령

```powershell
node tools\ai-assets\cli.js list --type monster              # 생성 대상 (monster boss equipment consumable pet material skill-effect stage-background hero building)
node tools\ai-assets\cli.js list --status pending-review     # 상태로 거르기
node tools\ai-assets\cli.js missing --type monster           # 게임에도 없고 승인본도 없는 것
node tools\ai-assets\cli.js generate mon.goblin --dry-run    # 계획만
node tools\ai-assets\cli.js generate mon.goblin              # 몬스터 하나 생성
node tools\ai-assets\cli.js generate mon.goblin --new-seed   # 다른 시드로 (시드는 기록에 남음)
node tools\ai-assets\cli.js generate mon.iceBat --method recolor --from mon.caveBat --color "#8fd8ff"   # 같은 실루엣 색 변형
node tools\ai-assets\cli.js batch --type monster --limit 5             # 일괄 계획 (dry-run)
node tools\ai-assets\cli.js batch --type monster --limit 5 --execute   # 일괄 실행 (기본 최대 5개, --all로 전체)
node tools\ai-assets\cli.js pause                            # 다른 창에서: 지금 그림을 끝낸 뒤 멈춤 (Ctrl+C도 같음)
node tools\ai-assets\cli.js resume --execute                 # 멈춘 일괄 작업 이어 하기
node tools\ai-assets\cli.js retry --execute                  # 오류·재생성 요청 다시
node tools\ai-assets\cli.js review list
node tools\ai-assets\cli.js review approve mon.slime [--attempt <시도 ID>]
node tools\ai-assets\cli.js review reject mon.snowSlime --reason "눈이 흐림"
node tools\ai-assets\cli.js review regenerate mon.snowSlime
node tools\ai-assets\cli.js install                          # 게임에 넣을 목록 미리 보기
node tools\ai-assets\cli.js install --execute                # 승인본만 assets\ 로 복사 + tools\assets.js 자동 실행
node tools\ai-assets\cli.js report                           # 마지막 리포트
node tools\ai-assets\cli.js registry --check                 # 레지스트리가 게임 데이터와 맞는지 (게임 데이터를 바꾸면 --write)
```

모든 명령에 `--json`을 붙이면 결과를 JSON으로 출력해요. 실행 결과 리포트는 `state\reports\*.json`에 저장돼요.

## 상태

| 표시 | 값 | 뜻 |
| --- | --- | --- |
| 생성 대기 | `queued` | 제출함 (prompt_id 기록됨) |
| 생성 중 | `generating` | ComfyUI가 실행 중 |
| 생성 완료 | `generated` | 받았고 후처리 끝 |
| 검수 대기 | `pending-review` | 사람이 볼 차례 |
| 승인 | `approved` | `approved\` 폴더로 복사됨. `install`의 대상 |
| 반려 | `rejected` | 쓰지 않음 (승인 취소도 반려) |
| 재생성 | `regenerate` | `retry --execute` 때 새 시드로 다시 |
| 오류 | `error` | `state\errors.log`와 리포트에 이유 |

## 생성 조건 (기본값)

512×512, batch 1, 동시 작업 1개, steps 24, CFG 6.0, `dpmpp_2m` + `karras`, img2img denoise 0.30, 속성 변형 0.40~0.55.
시드는 에셋 ID로 정해져서(재현 가능) 같은 명령은 같은 시드를 써요. `--new-seed`나 재생성 요청이면 바뀌고, 모든 시도의 시드·프롬프트·워크플로가 `generated\...\<시도>.json`, `.workflow.json`에 남아요.

## 안전장치

- **중복 생성 방지**: 승인본·검수 대기 결과가 있거나, 게임에 이미 그 그림 파일이 있으면 건너뜀 (`--force`로 무시). 한 번에 하나만 실행(잠금 파일).
- **제출 제한 시간**: `POST /prompt`는 자동으로 다시 보내지 않아요. 보내기 전에 prompt_id(UUID)를 상태 파일에 적고, 응답이 늦으면 `/queue`·`/history`에서 같은 작업을 찾아요. 못 찾으면 오류(SUBMIT_UNCONFIRMED)로 멈추고, 다음 `retry`가 서버 기록을 먼저 확인한 뒤에만 새로 보내요.
- **GET 재시도**: 서버가 잠깐 바쁠 때(시간 초과·5xx) 2번까지만.
- **서버 꺼짐·모델 누락**: 일괄 작업을 바로 멈춰요 (모든 에셋을 오류로 만들지 않음). `/object_info`로 체크포인트·샘플러·노드를 먼저 확인해요.
- **메모리 부족(OOM)**: `/free`로 모델·캐시를 비운 뒤 같은 시드로 한 번만 다시. 계속 부족하면 ComfyUI를 `--lowvram`으로 켜 주세요.
- **일괄 생성**: `--execute` 없으면 dry-run, 기본 최대 5개, 슬라임 시범 승인 전에는 거부.

## 후처리

1. 배경 제거: 그림 테두리에서 **이어진** 배경색 영역만 지워요. 몸 안에 갇힌 흰 눈동자·하이라이트는 배경과 같은 흰색이어도 남아요. 가장자리는 1~2px 부드럽게, 배경색이 섞인 테두리 색을 되돌려요.
   - 더 좋은 배경 제거가 필요하면 별도 가상환경에 rembg를 설치해 `config.local.json`의 `bgRemover`로 연결하세요 (예시는 `config.example.json`). 그 결과에도 "몸 안의 작은 구멍 되살리기"를 적용해 눈동자가 지워지지 않게 해요(큰 구멍은 일부러 뚫린 곳일 수 있어 유지, `holeProtectFrac`).
   - **ComfyUI 내장 Python(`python_embeded`)에는 아무것도 설치하지 마세요.** 예: `py -3.12 -m venv C:\AI\BrainPark\venv-rembg` → `C:\AI\BrainPark\venv-rembg\Scripts\pip install "rembg[cpu]" pillow`
2. 알파 검증: 테두리가 투명한지, 대상이 너무 작거나 배경이 남지 않았는지, 반투명 비율 경고.
3. 정규화: 대상만 잘라 종횡비를 지키며 기준 캔버스에 맞춤 (몬스터 320×320, 가로 중앙·**아래 기준**(발) / 아이콘은 가운데). 휴대폰용 절반 크기 `-m.png`도 함께.
4. WebP: `cwebp`가 있거나 `webpCommand`를 설정하면 무손실 WebP도 만들어요. 없으면 PNG만 (게임은 PNG로 충분).
5. 파일 이름은 `assets/manifest.json` 규칙(`mon-lava-slime.png`), SHA-256 체크섬 기록.

## 게임 적용

- `install --execute`는 **승인된 그림만**, 레지스트리의 `target.path`(= `assets/manifest.json`의 경로)로 복사하고 `node tools/assets.js`를 실행해 `assets/present.js`를 다시 만들어요. 게임 코드 수정은 필요 없어요.
- 기존 게임 파일은 덮어쓰지 않아요 (`--overwrite` 필요). 게임 ID가 없는 시범 에셋(독 슬라임)은 설치하지 않아요.
- 몬스터 그림은 `mon.<look>` 키로 매핑돼요 (look = 게임 몬스터 표의 ID). 장비 `item.<부위>[.<직업>].<등급>`, 펫 `pet.<id>[.<egg|baby|teen|adult>]`, 재료 `mat.<id>`도 같은 방식이에요.
- 그림이 없거나 못 불러오면 원래 캔버스 그림으로 그리고 `window.BP_ASSET_FAIL`에 기록해요. 대기·공격·사망은 기존 위치·크기·회전·투명도 애니메이션이 그림에도 그대로 적용되고, 피격은 깜빡임으로 보여요.
- 실제로 게임에 반영(커밋·배포)하는 일은 사람이 확인한 뒤에 해요.

## 라이선스

`tools/ai-assets/models.json`에 모델별 라이선스를 기록해요. DreamShaper 8은 SD 1.5 계열(CreativeML OpenRAIL-M)이지만 **상업적 이용 여부를 아직 직접 확인하지 않았어요** (`commercialUse: "unverified"`).
모델 페이지에서 확인한 뒤 `commercialUse`를 `verified-allowed`로, `checkedOn`·`checkedBy`를 채워 주세요. 그 전에는 AI로 만든 그림의 `install`에 `--accept-license`가 필요해요 (색 변형은 원본 승인본에서 나온 것이라 원본 모델 기록을 따름).

## 레지스트리

`tools/ai-assets/registry.json` (388개): 게임 데이터(`index.html`의 1~10단계 몬스터, `rpg/world.js`, `rpg/items.js`, `rpg/pets.js`, `assets/manifest.json`)에서 만든 정의예요. 게임 데이터는 읽기만 해요.
필드: assetId, assetType, gameEntityId, name, rarity, element, referenceImage, positivePrompt, negativePrompt, seed, checkpoint, workflow, generationStatus, reviewStatus, imagePath, width, height, fileSize, checksum, license (+ target, base, acc 등).
생성·검수 상태는 작업 폴더의 `state\registry-state.json`에 따로 저장되고 `list`가 합쳐 보여 줘요.
`element`는 게임에 속성 필드가 없어서 이름·장식·지역 테마로 이끌어 낸 값이에요 (프롬프트용, 게임 규칙에는 쓰지 않음).
학습 미니게임 그림(영어·명탐정 등)은 이 파이프라인 범위 밖이에요 (`assets/manifest.json`과 `tools/assets.js`가 계속 관리).

## 문제 해결

| 증상 | 확인 |
| --- | --- |
| `SERVER_DOWN` | ComfyUI 실행(`run_nvidia_gpu.bat`), 주소가 `127.0.0.1:8188`인지 |
| `MODEL_MISSING` | `ComfyUI\models\checkpoints\DreamShaper_8_pruned.safetensors`, `models` 명령 |
| `OOM` | 다른 GPU 프로그램 종료, ComfyUI `--lowvram`, 한 번에 하나만 |
| `SUBMIT_UNCONFIRMED`, `JOB_TIMEOUT` | ComfyUI 창에서 작업이 끝났는지 본 뒤 `retry --execute` (서버 기록부터 확인해서 중복 없음) |
| `LOCKED` | 다른 창의 생성이 끝나길 기다리기. 비정상 종료였다면 `state\run.lock` 삭제 |
| 배경이 덜 지워짐 | 검수 화면 배경을 "어두운"으로 바꿔 확인, `bgOptions.tolerance` 조정 또는 rembg 연결 |

## 테스트

```
node tests/ai-assets.test.js   # 가짜 ComfyUI(tests/mock-comfy.js)로 API·오류·중복 방지·후처리·CLI·검수·설치
node tests/ai-game.test.js     # 설치된 그림이 게임 전투에 쓰이는지, 없을 때 원래 그림, ComfyUI 없이 동작 (Playwright)
```
