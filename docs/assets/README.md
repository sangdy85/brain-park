# 그림 에셋 목록

**지금 앱의 그림은 모두 임시 리소스예요** (캔버스로 그린 그림, 이모지, SVG). 실제 일러스트는 아직 없어요.

- 기계가 읽는 목록: [`assets/manifest.json`](../../assets/manifest.json) (에셋 ID, 파일 이름, 경로, 크기, 투명 여부, 생성 프롬프트)
- 목록 다시 만들기: `node tools/gen-asset-manifest.js` (데이터를 바꾼 뒤, playwright 필요)
- 그림 넣기·검사: 파일을 해당 폴더에 넣고 `node tools/assets.js` → 잘못된 이름·빠진 그림·깨진 파일·크기·투명 여부를 알려 주고 `assets/present.js`를 새로 만들어요. 앱은 이 목록을 읽어 코드 수정 없이 그림을 바꿔요. 못 불러온 그림은 원래 임시 그림으로 돌아가요.
- 오프라인: `sw.js`가 `assets/present.js`를 읽어 넣은 그림도 함께 캐시해요. 외부 주소를 쓰지 말고 저장소 안 파일만 써요.

## 공통 스타일 (모든 프롬프트 앞부분)

Cute 2D cartoon game art for children aged 6 to 10. Thick rounded dark-purple outlines (#2b2140), bright friendly flat colors with soft cel shading, simple readable silhouette, gentle and not scary. No text, no letters, no numbers, no watermark, no signature.

## 카테고리

| 카테고리 | 폴더 | 개수 | 기본 크기 | 투명 | 문서 |
| --- | --- | --- | --- | --- | --- |
| 직업 캐릭터 (RPG) | `assets/classes/` | 4 | 240×260 | 예 | [classes.md](classes.md) |
| 몬스터 (RPG) | `assets/monsters/` | 100 | 320×320 | 예 | [monsters.md](monsters.md) |
| 전투 배경 (RPG) | `assets/backgrounds/` | 20 | 1920×880 | 아니요 | [backgrounds.md](backgrounds.md) |
| 장비·물약 아이콘 (RPG) | `assets/items/` | 71 | 128×128 | 예 | [items.md](items.md) |
| 학습 보상 펫 (RPG) | `assets/pets/` | 3 | 128×128 | 예 | [pets.md](pets.md) |
| 영어 단어 그림 | `assets/english/` | 1000 | 512×512 | 예 | [english.md](english.md) |
| 짝꿍 카드 그림 | `assets/memory/` | 139 | 256×256 | 예 | [memory.md](memory.md) |
| 명탐정 (등장인물·증거) | `assets/detective/` | 1011 | 256×256 | 예 | [detective.md](detective.md) |
| 과학 실험실 이야기 그림 | `assets/science/` | 40 | 800×480 | 아니요 | [science.md](science.md) |
| 숨은그림 (배경·물건) | `assets/hidden/` | 217 | 128×128 | 예 | [hidden.md](hidden.md) |
| 도형 퍼즐 | `assets/shapes/` | 1 | 256×256 | 예 | [shapes.md](shapes.md) |

전체 2606장. 영어 단어 중 지금 그림 없이 뜻 카드로만 나오는 단어 546개는 `priority: high`로 표시했어요 (각 단어마다 따로 쓴 프롬프트).
명탐정 증거 그림은 많아서 `priority: low`예요. 넣지 않으면 이모지로 나와요.
짝꿍 카드의 숫자·영어 알파벳 카드는 글자 자체가 내용이라 목록에서 뺐어요. 몬스터 카드는 RPG 몬스터 그림(mon.*)을 그대로 써요.
