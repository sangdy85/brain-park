# game-v3 — 마지막 v3 APK 에 들어간 합친 게임 (2026-12-18)

`D:\AI\BrainPark\unified\app` 의 `proto\` 와 `game\` 을 그대로 옮긴 사본입니다.
합친 시각과 출처는 `MERGE-META.json` (원본 `.merge-meta.json`, mergedAt 2026-12-18T12:49:28Z) 에 있습니다.

## 무엇을 합쳤나
- **v3 캐릭터 사본** (`D:\AI\BrainPark\v3\app`, 12-18 12:35 시점): 4직업 캐릭터·전투 연출·장비 그림
- **v3-envB** (HEAD `62a0562`): 월드맵·지역맵·전투 공터·왕국 등 B 트랙 환경
- **v3-story** (`story-player` 브랜치 `9e5b366` + 커밋하지 않은 변경 포함): 프롤로그(오프닝) 재생
- **미니게임 가로 배치** (`proto/ds/mg-land.css`, `proto/js/mg-land.js`)
- **글자 색 보정** (`proto/ds/ev-read.css`)

> 프롤로그 장면 그림은 **승인 전 후보**입니다. 확정 그림이 아닙니다.

## 실행 방법
`server\.env` 에 다음 두 줄을 넣고 서버를 켭니다.
```
GAME_STATIC_DIR=../game-v3
GAME_START=/proto/index.html?theme=c&story=all
```

## 다시 합치는 방법
원본 폴더(v3, v3-envB, v3-story)가 바뀌었으면 저장소 루트에서:
```
node infra/local/merge-v3-envb.mjs --v3 D:\AI\BrainPark\v3\app --envb D:\AI\BrainPark\v3-envB\app --story D:\AI\BrainPark\v3-story\app --out D:\AI\BrainPark\unified\app
```
결과는 `D:\AI\BrainPark\unified\app` 에 생기며, 그 안의 `proto\`, `game\`, `.merge-meta.json` 을 이 폴더로 다시 복사합니다.
(`--dry` 를 붙이면 쓰지 않고 판단만 출력합니다. 옵션은 스크립트 머리말 참고.)
