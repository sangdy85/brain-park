# EP1 그림 일괄 생성: 내 PC에서 실행하는 방법

이 저장소의 개발 환경(클라우드)에는 GPU와 ComfyUI가 없어서 **그림을 한 장도 만들지 않았어요.**
아래 순서는 사용자 PC(Windows, RTX 2050 4GB 기준)에서 실행하는 방법이에요. 유료 서비스나 외부 API는 쓰지 않아요.

## 준비 (한 번만)
1. ComfyUI 를 설치하고 켜 둡니다 (기본 주소 `http://127.0.0.1:8188`). 다른 컴퓨터 주소는 도구가 거부해요.
2. 체크포인트 `DreamShaper_8_pruned.safetensors` 를 ComfyUI `models/checkpoints` 에 넣습니다.
   다른 모델을 쓰려면 `tools/ai-assets/config.local.json` 의 `checkpoint` 또는 환경변수 `BP_AI_CHECKPOINT`.
3. Node.js 18 이상. 설치할 패키지는 없어요.
4. 작업 폴더 기본값: `C:\AI\BrainPark` (환경변수 `BP_AI_ROOT` 로 변경). 생성 후보는 `<작업 폴더>\ep1\` 에 쌓여요.
5. 워크플로: `tools/ai-assets/workflows/txt2img.api.json` (기본 제공). 직접 만든 워크플로를 쓰려면 `<작업 폴더>\workflows\` 에 같은 이름으로 넣으면 그쪽을 써요.

## FLUX.2 Klein 4B 로 만들기 (7차, 16GB 급 GPU)
데스크톱(RTX 5060 Ti 16GB, ComfyUI 0.48)에 설치한 FLUX.2 Klein 4B distilled 를 쓰려면 명령마다 `--model flux2-klein-4b` 를 붙여요.
- 필요한 파일: `models/diffusion_models/flux-2-klein-4b-fp8.safetensors`, `models/text_encoders/qwen_3_4b.safetensors`, `models/vae/flux2-vae.safetensors` (Klein 4B 저장소의 VAE. flux2-dev 저장소 VAE 는 비상업이라 쓰지 않아요).
- 워크플로: `tools/ai-assets/workflows/flux2-klein-4b.txt2img.api.json` (UNETLoader · CLIPLoader type flux2 · ConditioningZeroOut · Flux2Scheduler 4 steps · KSamplerSelect euler · CFGGuider cfg 1.0 · SamplerCustomAdvanced). 같은 이름의 파일을 작업 폴더 `workflows\` 에 두면 그쪽을 써요.
- 긴 변 1024 로 만든 뒤 규격 크기로 줄여요. 흰 배경은 기존 배경 제거(테두리 색 채우기)로 투명하게 바꿔요. 데스크톱 시험 그림 8장으로 확인했을 때 모두 투명 검사를 통과했고, 발밑 옅은 그림자는 남아요.
- `doctor --model flux2-klein-4b` 가 확산 모델·CLIP·VAE 파일 설치, 노드, 샘플러를 서버 목록과 비교해요.
- 라이선스: 8차에 세 파일 모두 모델 카드에서 Apache-2.0 을 직접 확인해 `verified-allowed` 로 기록했어요 (공식·Comfy-Org 저장소에서 받은 파일일 때만). DreamShaper 8(SD 1.5)은 상업 이용이 확인되지 않아 **출시용 등록 금지**예요. `install` 은 `--accept-license` 를 붙여도 승인 기록이 없으면 거부해요(11차).

```
node tools/rpg2-ep1-gen.js doctor  --set first --model flux2-klein-4b
node tools/rpg2-ep1-gen.js run     --set first --model flux2-klein-4b
node tools/rpg2-ep1-gen.js check   --set first
node tools/rpg2-ep1-gen.js approve --set first mon.slime --by 이름            # 사람이 눈으로 본 뒤
node tools/rpg2-ep1-gen.js install --set first mon.slime --lab
```

## 먼저 점검
```
node tools/rpg2-ep1-gen.js doctor --set first
```
ComfyUI 연결, GPU 메모리(4GB면 --lowvram 안내), 한 번에 한 장 설정, 체크포인트 설치, 워크플로 노드·샘플러, 프롬프트 공통 스타일을 확인해요. `run` 도 시작 전에 같은 점검을 하고, 통과하지 못하면 한 장도 보내지 않아요.

## 1차 우선 묶음 (22장)
직업 4종, 엔진 기존 몬스터 6종(슬라임·고블린·해골 병사·바위 골렘·오크·고블린 왕), 첫 지역 배경 2장(현재 엔진 첫 지역 '초보자의 숲' + EP1 첫 지역 '새벽골 마을' 초안), 기본 장비 아이콘 10종(무기 0단계 4종·상의·모자·장갑·신발·반지·목걸이).

```
node tools/rpg2-ep1-gen.js plan  --set first        # 무엇을 만들지 표로 보기 (생성 안 함)
node tools/rpg2-ep1-gen.js run   --set first        # 생성 (한 장씩, 이미 있는 것은 건너뜀)
node tools/rpg2-ep1-gen.js check --set first        # 크기·PNG·투명 배경 검사
```
그다음 `<작업 폴더>\ep1\` 의 그림(또는 `sheet` 로 만든 검수 화면)을 **눈으로 보고** 쓸 것만 승인한 뒤 등록해요:
```
node tools/rpg2-ep1-gen.js approve --set first mon.slime hero.sword item.ring.0 --by 이름
node tools/rpg2-ep1-gen.js install --set first mon.slime hero.sword item.ring.0
```
- `approve` 는 자동 검사를 통과한 파일만 받고, 누가 승인했는지(`--by`), 파일 SHA-256, 모델, 씨앗, 프롬프트, 라이선스를 `<작업 폴더>\ep1\approvals.json` 에 남겨요. **자동 검사 통과는 승인이 아니에요.**
- `install` 은 승인 기록이 없거나, 승인 뒤 파일이 바뀌어 SHA-256 이 다르면 거부해요.
- manifest 규격이 있는 그림은 저장소 `assets/` 의 정해진 경로로 복사되고, `tools/assets.js` 가 `assets/present.js` 를 자동으로 새로 만들어 앱이 바로 그 그림을 써요.
- EP1 새 규격 초안(예: 새벽골 마을 배경)은 manifest 에 아직 없어서 `assets/` 에 넣지 않고 `<작업 폴더>\ep1\approved\` 에만 모아요. 규격(이름·외형)이 확정되면 manifest 에 추가한 뒤 등록합니다.
- 검사에 실패했거나 파일이 없는 그림은 등록되지 않고, 완료로 세지 않아요.

## 전체 134장
```
node tools/rpg2-ep1-assets.js <EP1 원본 JSON> > ep1-assets-tasks.json
node tools/rpg2-ep1-gen.js plan ep1-assets-tasks.json --only 몬스터
node tools/rpg2-ep1-gen.js run  ep1-assets-tasks.json --only 몬스터 --limit 10
```
그룹: 직업, 몬스터, 배경, 장비 아이콘, 이펙트, 왕국 건물, UI. 새 규격 초안 88장은 이름만으로 만든 프롬프트라 외형 설명이 확정된 뒤 다시 만드는 것을 권해요.

## 저사양 GPU·중단·재개
- 동시에 한 장만 생성해요 (`maxConcurrentJobs` 1 고정).
- 긴 변 512px(배경은 768px) 근처로 만든 뒤 규격 크기로 줄이거나 늘려요. 배경(1920×880)은 확대라 흐릴 수 있어요. 품질이 모자라면 ComfyUI 업스케일 워크플로를 따로 쓰세요.
- 메모리 부족이나 서버 꺼짐이면 그 자리에서 멈춰요. 같은 명령을 다시 실행하면 이미 있는 후보는 건너뛰고 이어서 만들어요. 다시 만들려면 `--force`.
- 씨앗(seed)은 그림 이름에서 정해져서 같은 명령은 같은 그림을 만들어요. 다른 후보를 원하면 `--seed 숫자` 또는 후보 파일을 지우고 다시 실행해요.
- 각 후보 옆 `.json` 에 프롬프트·씨앗·체크포인트·검사 결과가 남아요.

## 검수 기준 (자동)
- PNG 형식, 규격 크기와 정확히 같음.
- 투명 그림: 테두리 98% 이상 투명, 대상이 화면의 4~92%, 반투명 25% 넘으면 경고.
- 자동 검사를 통과해도 아이 대상 화풍·무섭지 않음·글자 없음은 사람이 봐야 해요.

## 게임 화면 표시
`install` 로 `assets/` 에 들어간 그림은 `tools/assets.js` 가 `assets/present.js` 목록에 넣고, 게임(`index.html`)의 `assets/loader.js` 가 같은 키(예: `mon.slime`)로 불러와 캔버스 임시 그림 대신 그려요. 시험 화면(`lab/rpg2-lab.html`)은 아직 그림 목록을 쓰지 않아요.

## 4GB GPU (RTX 2050 4GB · RAM 16GB) 저사양 절차 (11차)
**이 절차는 클라우드 작업 환경에서 실제 GPU 로 돌려 보지 못했어요.** 아래 설정은 문서·워크플로 구조 검사·가짜 서버 시험까지만 확인했고, 사용자 PC 에서 1장 시험으로 확인해야 해요. 실제로 만들지 않은 그림은 생성 완료로 세지 않아요.

ComfyUI 공식 안내 기준 Klein 4B distilled 는 VRAM 약 8.4GB 를 써서 4GB 카드에는 그대로 올라가지 않아요. 그래서 권장 설정(16GB 급, `flux2-klein-4b`)과 따로 두 가지 저사양 설정을 만들었어요.

| 설정 | 워크플로 | 모델 파일 | 바뀐 점 | 라이선스 |
|---|---|---|---|---|
| `flux2-klein-4b` (권장, 16GB 급) | `flux2-klein-4b.txt2img.api.json` | FP8 확산 + Qwen3 4B + VAE | 긴 변 1024 | 확인됨 (Apache-2.0) |
| `flux2-klein-4b-lowvram` (4GB 1순위) | `flux2-klein-4b-lowvram.txt2img.api.json` | 위와 같은 파일 | 텍스트 인코더를 CPU 에서 실행, 512×512 로 만들고 규격 크기로 늘림 | 같은 파일이라 확인됨 |
| `flux2-klein-4b-gguf` (4GB 2순위) | `flux2-klein-4b-gguf.txt2img.api.json` | `flux-2-klein-4b-Q4_K_M.gguf` (제3자 변환본) | ComfyUI-GGUF 확장의 UnetLoaderGGUF 로 작은 양자화 파일 사용 | **미확인 → 출시용 등록 금지** |

### 순서
1. ComfyUI 를 저사양 옵션으로 켜요: `python main.py --lowvram` (그래도 메모리 부족이면 `--novram`). 다른 프로그램(브라우저·게임)은 닫아요. Qwen3 4B 인코더를 CPU 에서 돌리면 RAM 을 많이 써서 16GB 에서는 빠듯할 수 있어요. Windows 가상 메모리(페이지 파일)를 자동으로 두세요.
2. 점검: `node tools/rpg2-ep1-gen.js doctor --set first --model flux2-klein-4b-lowvram`
3. **1장만 시험**: `node tools/rpg2-ep1-gen.js run --set first --model flux2-klein-4b-lowvram --limit 1` → 걸린 시간과 작업 관리자의 GPU 메모리를 적어 두세요(성능 수치는 이 실측으로만 정해요).
4. 1장이 괜찮으면 1차 22장: `run --set first --model flux2-klein-4b-lowvram`. 한 번에 한 장(batch 1)만 보내요.
5. 중간에 멈추면(메모리 부족·서버 꺼짐) 같은 명령을 다시 실행해요. 이미 만든 그림은 건너뛰어요. 실패한 것만 다시: `run --set first --model flux2-klein-4b-lowvram --retry-failed` (실패 목록 `<작업 폴더>\ep1\failed.json`).
6. `check` → `sheet` 로 검수 화면 → 사람이 고른 것만 `approve ... --by 이름` → `install`.
7. 1차 22장의 품질과 GPU 안정성(연속 생성 중 멈춤 없음)을 확인한 뒤에만 전체 목록으로 넘어가요.

### 1차 22장 중 이미 있는 것
데스크톱 그래픽 작업(16GB GPU)의 슬롯 기록을 대조하면 1차 22장 중 21장은 **같은 키로 사용자 승인된 그림이 이미 있어요**(새벽골 마을 배경 `ep1-1` 1장만 없음). 그 그림들은 다시 만들지 말고 그대로 쓰는 것을 권해요. 4GB PC 에서 새로 만들 대상은 대조표의 “기존 그림 없음”·“유사 후보 거절” 항목이에요.

### GGUF 를 쓸 때
- ComfyUI-GGUF 확장을 설치해야 `UnetLoaderGGUF` 노드가 생겨요. `doctor` 가 노드가 없으면 알려 줘요.
- 변환본은 BFL 공식 파일이 아니에요. 받은 저장소 주소와 그 저장소의 라이선스 표기를 `tools/ai-assets/models.json` 의 GGUF 항목에 사람이 적고 확인하기 전에는 출시용 등록이 막혀 있어요.

### 메모리 부족(OOM) 때 도구가 하는 일
- 그 그림을 `failed.json` 에 적고 멈춰요. 안내 문구로 `--lowvram`/`--novram`, 저사양 설정, `--retry-failed` 를 알려 줘요.
- 크기를 더 줄이려면 작업 폴더 `workflows\` 에 같은 이름의 워크플로를 두고 latent 크기를 바꾸면 그쪽을 써요.

## 검사
`node tests/rpg2-ep1-gen.test.js` (가짜 ComfyUI 서버로 계획 → 생성 → 이어 하기 → 실패 → 검사 → 등록 흐름 22개 확인 (점검 실패 시 제출 0 포함). 실제 그림 생성은 아님).
