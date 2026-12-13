# RPG2 EP1 그림 — 사용자 PC 단일 절차서 (9차)

이 문서 하나로 준비 → 생성 → 배경 제거 → 검사 → 검수 → 다시 만들기 → 이어 하기 → 시험 화면 등록 → 표시 확인까지 진행합니다.
모든 생성은 **사용자 PC 의 로컬 ComfyUI(127.0.0.1)** 에서만 합니다. 유료 API·외부 생성 서비스는 쓰지 않습니다.
클라우드 작업 환경에는 GPU 가 없어 지금까지 만든 그림은 **0장**입니다 (생성·검수·등록·표시 모두 0).

## 1. 준비물

| 항목 | 내용 |
|---|---|
| GPU | FLUX.2 Klein 4B: VRAM 12~16GB 급 권장 (4 steps). 4GB 노트북은 `--model sd15`(기존 설정, 라이선스 미확인 → 등록 보류) |
| ComfyUI | 최신 portable. FLUX.2 노드(UNETLoader·CLIPLoader type `flux2`·VAELoader)가 있는 버전 |
| Node.js | 20 이상 (도구는 의존성 설치 없음) |
| 저장소 | 브랜치 `claude/rpg2-ep1-play` 를 `git pull` |

## 2. 모델 파일과 경로 (이 3개만, 이 주소에서 받은 것만)

| 파일 | 넣을 곳 (ComfyUI 폴더 기준) | 받는 곳 | 라이선스 |
|---|---|---|---|
| `flux-2-klein-4b-fp8.safetensors` | `models/diffusion_models/` | huggingface.co/black-forest-labs/FLUX.2-klein-4b-fp8 | Apache-2.0 |
| `qwen_3_4b.safetensors` | `models/text_encoders/` | huggingface.co/Comfy-Org/flux2-klein-4B | Apache-2.0 |
| `flux2-vae.safetensors` | `models/vae/` | huggingface.co/Comfy-Org/flux2-klein-4B | Apache-2.0 |

- 쓰지 않는 것: FLUX.2 Klein **9B**, FLUX.2 **dev** 본체와 dev 저장소 VAE (비상업 라이선스).
- 워크플로: 저장소 `tools/ai-assets/workflows/flux2-klein-4b.txt2img.api.json` (작업 폴더 `workflows/` 에 같은 이름이 있으면 그것을 먼저 씀).
- 라이선스 기록: `tools/ai-assets/models.json` (위 3개 `verified-allowed`, 2026-12-13 모델 카드 확인. DreamShaper 8 은 `unverified`).

## 3. 설정 (처음 한 번)

`tools/ai-assets/config.example.json` → `tools/ai-assets/config.local.json` 으로 복사(Git 에 안 올라감)하고 고칩니다.
```json
{ "comfyUrl": "http://127.0.0.1:8188", "root": "C:\\AI\\BrainPark", "model": "flux2-klein-4b" }
```
- `comfyUrl` 은 localhost/127.0.0.1 만 허용됩니다.
- 후보 그림은 `<root>/ep1/<그룹>/` 에 쌓이고, 저장소 `assets/` 에는 자동으로 들어가지 않습니다.

## 4. 작업 목록

| 묶음 | 만들기 | 건수 |
|---|---|---|
| 1차 우선 | 파일 필요 없음: `--set first` | 22 (직업 4·기존 몬스터 6·첫 지역 배경·기본 장비 아이콘 등) |
| 전체 | `node tools/rpg2-ep1-assets.js <몬스터 v2 원본 JSON> > ep1-assets-tasks.json` (원본은 저장소 밖) | 134 중 프롬프트 있는 127 |

프롬프트 없는 7건(등급 테두리 6·손상 표시 1)은 지금 CSS 등급 칩으로 그리므로 생성하지 않습니다.
프롬프트는 모두 `assets/manifest.json` 의 공통 스타일 문장으로 시작합니다 (`doctor` 가 확인). 원본 이름으로 만든 프롬프트는 '새 규격 초안' 표시가 붙습니다.

### 규격 (생성 크기 → 최종 크기)

| 그룹 | 건수 | 생성 | 최종 | 배경 | 맞춤 |
|---|---|---|---|---|---|
| 몬스터 | 53 | 1024×1024 | 320×320 | 투명 | 아래 기준 |
| 직업 | 4 | 960×1024 | 240×260 | 투명 | 아래 기준 |
| 장비 아이콘 | 36 | 1024×1024 | 128×128 | 투명 | 가운데 |
| 이펙트 | 19 | 1024×1024 | 256×256 | 투명 | 아래 기준 |
| 왕국 건물 | 5 | 1024×832 / 1024×1024 | 256×208 / 256×256 | 투명 | 아래 기준 |
| UI | 4 | 1024×1024 | 96×96 | 투명 | 아래 기준 |
| 배경 | 6 | 1024×448 / 1024×576 | 1920×880 / 960×540 | 있음 | 늘이기 |

## 5. 실행 순서

```
node tools/rpg2-ep1-gen.js doctor --set first --model flux2-klein-4b        # ComfyUI 연결·GPU·모델 파일·노드·라이선스·프롬프트 점검
node tools/rpg2-ep1-gen.js plan   --set first --model flux2-klein-4b        # 무엇을 만들지 (생성 안 함)
node tools/rpg2-ep1-gen.js run    --set first --model flux2-klein-4b --seed 1234
node tools/rpg2-ep1-gen.js check  --set first --model flux2-klein-4b        # 크기·PNG·투명 검사
node tools/rpg2-ep1-gen.js sheet  --set first --model flux2-klein-4b        # 검수 시트 <root>/ep1/review.html
```
전체 127건은 `--set first` 대신 `ep1-assets-tasks.json` 을 주고, 그룹별로 `--only 몬스터` 처럼 나눠 돌려도 됩니다.

### 배경 제거 (자동)
- 투명 그룹은 생성 직후 `image-ops.removeBackground` 가 테두리에서 이어진 배경색만 지우고(가장자리 반투명 처리), 몸 안에 갇힌 작은 구멍(흰 눈동자 등)은 보호합니다. 그다음 최종 크기로 줄이고 맞춤(가운데/아래 기준)을 합니다.
- 배경 그룹은 지우지 않고 최종 크기로 맞춥니다.
- 결과는 `check` 가 투명 비율·크기로 다시 검사합니다. 실패한 것은 다시 만들기 대상입니다.

### 이어 하기
- `run` 은 이미 있는 후보 파일을 건너뜁니다. 메모리 부족(OOM)·ComfyUI 꺼짐이면 그 자리에서 멈추고, 같은 명령을 다시 실행하면 남은 것부터 이어 합니다.
- 각 후보 옆 `.json` 에 시드·모델·체크포인트·라이선스·검사 결과가 남습니다.

## 6. 검수 (사람이 눈으로)
1. `sheet` 로 만든 `<root>/ep1/review.html` 을 브라우저로 엽니다 (로컬 파일, 외부 주소 없음). 투명 그림은 바둑판 배경 위에 보입니다.
2. 쓸 것에 체크하면 **시험 화면 등록 명령**이, 마음에 안 드는 것에 체크하면 **다시 만들기 명령**이 아래 칸에 만들어집니다. 복사해서 실행합니다.

## 7. 다시 만들기
```
node tools/rpg2-ep1-gen.js run --set first --id mon.goblin,hero.mage --model flux2-klein-4b --force --seed 5678
```
- `--id` 로 고른 것만, `--force` 로 덮어써서 새로 만듭니다. 덮어쓰기 전 이전 후보는 `<root>/ep1/_old/<이름>.<시각>.png` 로 보관됩니다.
- 시드를 바꾸면 다른 그림이 나옵니다. 다시 `check` → `sheet`.

## 8. 시험 화면에만 등록 (검수 통과한 것만)
```
node tools/rpg2-ep1-gen.js install --set first <고른 id ...> --model flux2-klein-4b --lab
```
- `lab/art/<파일>` 과 `lab/art/present-lab.js` 만 바뀝니다. 운영 `assets/`·`assets/present.js` 는 그대로입니다 (`lab/art/*.png` 는 Git 제외).
- 검사(`check`)를 통과하지 못한 파일, 상업 이용이 확인되지 않은 모델의 파일은 등록되지 않습니다.
- 운영 등록(`--lab` 없이)은 운영 반영 단계라 이번에는 하지 않습니다.

## 9. 화면 표시 확인
1. `node tools/rpg2-rc-package.js --label "그림 확인"` 으로 시험판을 다시 만들면 `lab/art` 그림이 zip 에 함께 들어갑니다 (또는 저장소에서 바로 `lab/rpg2-lab.html` 을 로컬 서버로 열기).
2. 시험 화면에서 전투 무대(몬스터), 가방(장비 아이콘), 직업 화면(직업 그림)을 열어 그림이 이모지 대신 보이는지 확인하고 캡처합니다.
3. 아래 표에 셉니다.

| 단계 | 1차 22 | 전체 127 | 기록 위치 |
|---|---|---|---|
| 생성 | | | `<root>/ep1/<그룹>/*.png` + `.json` |
| 검수 통과(사람이 고름) | | | review.html 에서 고른 id |
| 시험 화면 등록 | | | `<root>/ep1/registered-lab.json`, `lab/art/present-lab.js` |
| 화면 표시 확인 | | | 시험 화면 캡처 |

## 10. 라이선스 의무 (모델과 결과물을 나눠서)

| 대상 | 의무 |
|---|---|
| 모델 파일 3개 (Apache-2.0) | 모델 파일을 **다시 배포할 때만** 라이선스 전문과 NOTICE 를 함께 넣어야 함. 이 프로젝트는 모델 파일을 저장소·시험판에 넣지 않으므로 해당 없음 (`rpg2-rc-package.js` 는 `.safetensors` 를 거부) |
| 생성한 그림 | Apache-2.0 은 결과물 사용을 제한하지 않음. 다만 어떤 모델·시드로 만들었는지 `.json` 기록을 보관 (나중에 출처 확인용) |
| 모델 출처 | 위 표의 공식 주소에서 받은 파일만. 다른 곳에서 받은 파일이면 다시 받기 |
| DreamShaper 8 (SD 1.5) | 상업 이용 미확인 → 그 모델로 만든 그림은 `--accept-license` 없이는 등록 안 됨 (보류) |
| 프롬프트 내용 | 실제 게임·캐릭터·상표를 흉내 내는 문구를 넣지 않음 (공통 스타일 문장 사용) |

법률 자문이 아닙니다. 출시 전에 모델 카드의 라이선스를 한 번 더 확인하세요.
