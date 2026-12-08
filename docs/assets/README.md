# 그림 에셋 목록

**지금 앱의 그림은 모두 임시 리소스예요** (캔버스로 그린 그림, 이모지, SVG). 실제 일러스트는 아직 없어요.

- 기계가 읽는 목록: [`assets/manifest.json`](../../assets/manifest.json) (에셋 ID, 파일 이름, 경로, 크기, 투명 여부, 생성 프롬프트)
- 목록 다시 만들기: `node tools/gen-asset-manifest.js` (데이터를 바꾼 뒤, playwright 필요)
- 그림 넣기·검사: 파일을 해당 폴더에 넣고 `node tools/assets.js` → 잘못된 이름·빠진 그림·깨진 파일·크기·투명 여부를 알려 주고 `assets/present.js`를 새로 만들어요. 앱은 이 목록을 읽어 코드 수정 없이 그림을 바꿔요. 못 불러온 그림은 원래 임시 그림으로 돌아가요.
- 형식: PNG(목록의 파일 이름) 또는 같은 이름의 `.webp`. 둘 다 있으면 WebP를 지원하는 기기는 WebP를 받아요. 투명 배경이 필요한 그림은 알파 채널을 넣어 주세요.
- 모바일용 작은 그림(선택): 같은 이름 끝에 `-m`을 붙여 절반 크기로 넣으면(예: `en-dog-m.webp`) 작은 화면·데이터 절약 모드에서 그 그림을 받아요.
- 불러오기: 처음 접속 때 모든 그림을 받지 않아요 (`assets/loader.js`). 화면에 나온 그림만 동시에 4장까지 받고, RPG는 지금 전투의 몬스터·배경·영웅·펫을 먼저, 다음 몬스터를 나중에 받아요.
- 오프라인: `sw.js`가 본 그림만 최대 300장 캐시해요(오래된 것부터 지움). 설정 → 소리·화면 설정 → '그림 모두 받기'로 모든 그림을 미리 받아 둘 수 있어요. 앱 기본 기능은 그림 없이도 오프라인에서 돌아가요. 외부 주소를 쓰지 말고 저장소 안 파일만 써요.
- 영웅 그림(`classes`)은 무기·방패·망토·투구 없이 기준점에 맞춰 그려요. 장비·학습 보상·전직 장식은 앱이 레이어로 겹쳐 그려요 (manifest의 `anchors`).

## 공통 스타일 (모든 프롬프트 앞부분)

Cute 2D cartoon game art for children aged 6 to 10. Thick rounded dark-purple outlines (#2b2140), bright friendly flat colors with soft cel shading, simple readable silhouette, gentle and not scary. No text, no letters, no numbers, no watermark, no signature.

## 카테고리

| 카테고리 | 폴더 | 개수 | 기본 크기 | 투명 | 문서 |
| --- | --- | --- | --- | --- | --- |
| 직업 캐릭터 (RPG) | `assets/classes/` | 10 | 240×260 | 예 | [classes.md](classes.md) |
| 몬스터 (RPG) | `assets/monsters/` | 100 | 320×320 | 예 | [monsters.md](monsters.md) |
| 전투 배경 (RPG) | `assets/backgrounds/` | 20 | 1920×880 | 아니요 | [backgrounds.md](backgrounds.md) |
| 장비·물약 아이콘 (RPG) | `assets/items/` | 115 | 128×128 | 예 | [items.md](items.md) |
| 펫 (RPG, 성장 단계 포함) | `assets/pets/` | 60 | 128×128 | 예 | [pets.md](pets.md) |
| 재료·강화석 (RPG, Phase 19) | `assets/materials/` | 28 | 128×128 | 예 | [materials.md](materials.md) |
| 마을 건물 (RPG, Phase 19) | `assets/town/` | 11 | 256×208 | 예 | [town.md](town.md) |
| 전투 이펙트·공격 동작 (RPG, 선택) | `assets/effects/` | 43 | 256×256 | 예 | [effects.md](effects.md) |
| 영어 단어 그림 | `assets/english/` | 1000 | 512×512 | 예 | [english.md](english.md) |
| 짝꿍 카드 그림 | `assets/memory/` | 139 | 256×256 | 예 | [memory.md](memory.md) |
| 명탐정 (등장인물·증거) | `assets/detective/` | 1011 | 256×256 | 예 | [detective.md](detective.md) |
| 과학 실험실 이야기 그림 | `assets/science/` | 40 | 800×480 | 아니요 | [science.md](science.md) |
| 숨은그림 (배경·물건) | `assets/hidden/` | 217 | 128×128 | 예 | [hidden.md](hidden.md) |
| 도형 퍼즐 | `assets/shapes/` | 1 | 256×256 | 예 | [shapes.md](shapes.md) |

전체 2795장. 영어 단어 중 지금 그림 없이 뜻 카드로만 나오는 단어 546개는 `priority: high`로 표시했어요 (각 단어마다 따로 쓴 프롬프트).
명탐정 증거 그림은 많아서 `priority: low`예요. 넣지 않으면 이모지로 나와요.
짝꿍 카드의 숫자·영어 알파벳 카드는 글자 자체가 내용이라 목록에서 뺐어요. 몬스터 카드는 RPG 몬스터 그림(mon.*)을 그대로 써요.
