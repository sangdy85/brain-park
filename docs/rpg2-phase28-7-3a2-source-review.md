# Phase 28.7-3A-2 장비 마스터 원본 검토 (구현 전, 승인 요청)

작성: 2026-12-12. 기준: PR #27 (`claude/phase28-7-3a1-equip-ledger`, HEAD `353f6e3`). 준비 문서: `docs/rpg2-phase28-7-3a2-master-prep.md` (이하 '준비서'). 설계서: `docs/rpg2-phase28-7-3-equipment-design.md`.

**이 단계에서 만든 코드는 없다.** `tools/equip-master.js`, `tools/equip-map.json`, `rpg2/equip-data.js`, `tests/rpg2-equip-master.test.js` 는 이 문서 검토와 승인 뒤에 만든다. 원본에 없는 수치·확률·가격은 만들지 않았고, 원본과 엔진이 다른 곳은 통합하지 않고 목록으로만 남겼다.

## 0. 받은 파일

2026-12-12 15:38 (KST) 업로드. 원본 파일은 저장소에 올리지 않았다 (저장소가 공개라서, 6.6절 결정 필요). 사본은 프로젝트 파일 `a2/source/` 에 그대로 두었다.

| 파일 | 버전 필드 | 상태 필드 | 크기 | SHA-256 |
|---|---|---|---:|---|
| `brainpark_equipment_stat_rules_v1_2.json` | `schema_version` 1.2.0 | `user_level_ranges_updated_catalog_draft_not_implemented` | 115,455 B | `ecdf103b36feb6a6c1bfda6dcadfedb154cc8379905ece65c03990270a4dd025` |
| `brainpark_skill_detail_v12.json` | `12.0-ep1-balance-v3.7` | (없음) | 421,622 B | `93ee0826477695c561ae99f62ab22c0085a9fa29d9428eeb3dbef01d66b85513` |
| `brainpark_recovery_policy_v3.json` | `3.0-draft` | `design_overlay_not_runtime_implementation` | 3,437 B | `fe6f1325e911bed4e9ee27fc7a2d6760c9e469fe818e1bd7a0ea144a439145c6` |
| `brainpark_ep1_monster_balance_v2.json` | `2.0-ep1-monster-draft` | `standalone_model_estimate_not_runtime_verified` | 42,367 B | `1dccae444155f68ccc29b923e413b7f69a787f7972c8524920c642c7e094c80f` |
| (묶음) `brainpark_source_json_3files.zip` | — | — | 61,597 B | `9268d51af6158b67ef590af2c2554d3febf15768479c30556f2a16c3890946e8` |

- 네 JSON 모두 UTF-8 로 정상 파싱된다.
- 장비 원본의 `source`: "2026-12-09 user equipment specification; weapon Lv.21–50 pattern extension requested by user; 2026-12-11 user grade level range revision".
- 장비 원본의 `item_catalog` 는 **빈 배열**이고, `item_catalog_note` 는 `brainpark_equipment_catalog_v2.xlsx` 를 가리킨다. 이 엑셀 파일은 받지 않았다. 그래서 아이템 이름·판매가·드롭률 같은 카탈로그 정보는 없다.
- 스킬 v12 의 `reference_files` 는 장비 `v1_2`, 회복 `v3`, 몬스터 `v2` 를 가리켜 네 파일의 조합이 서로 맞다. 다만 몬스터 v2 의 `sources` 는 스킬 **v5** 와 `brainpark_ep1_balance_v1.xlsx`·`brainpark_ep1_combat_plan_v1.xlsx` 이고, 장비는 "기존 v1 캐릭터 70% 세팅값"을 썼다고 적혀 있다 (장비 v1.2 로 다시 돌린 결과가 아님).

재현: 분석 스크립트 `a2/tools/analyze.py`, `a2/tools/engine_cmp.py` 와 결과 `a2/source-analysis.json` (프로젝트 파일).

## 1. 400개 능력치 검증

### 1.1 구조

| 항목 | 원본 v1.2 |
|---|---|
| 부위 | 8개: weapon 무기, hat 모자, top 상의, bottom 하의, gloves 장갑, shoes 신발, ring 반지, necklace 목걸이. `rpg2/data.js EQUIP_SLOTS` 의 8개 이름과 글자까지 같다 |
| 레벨 | 부위마다 Lv1~50 레벨 키 객체. 빠짐·중복 없음. **8 × 50 = 400 행** |
| 한 행의 구성 | `primary`(주요) · `secondary`(보조) · `additional`(추가) 3칸, 각 칸 `[최소, 최대]` 정수 (양끝 포함) |
| 반지 | 예외. `levels` 대신 `pool_by_level`: 레벨마다 후보 4종(`max_hp`, `max_mp`, `critical_unspecified_pct`, `evasion_pct`)의 범위. 주요·보조·추가 3칸 모두 이 후보에서 섞어 뽑음 (`mixed_pool`) |
| 목걸이 | 예외. 주요·추가 칸이 `{max_hp:[..], max_mp:[..]}` 두 능력치를 함께 가짐 |
| 능력치 종류 (9) | `attack`, `defense`, `max_hp`, `max_mp`, `critical_damage_pct`, `accuracy_pct`, `evasion_pct`, `status_resist_pct`, `critical_unspecified_pct` |

부위별 능력치 배정:

| 부위 | 주요 | 보조 | 추가 | 특수 예시 (원문) |
|---|---|---|---|---|
| 무기 | attack | critical_damage_pct | attack | 한 번 더 공격 / 화염으로 약간의 추가 피해 / 일정 확률로 번개 추가 피해 |
| 모자 | max_mp | max_hp | max_mp | 일정 확률로 스킬 사용 시 마나 회복 |
| 상의 | max_hp | defense | max_hp | 적의 크리티컬 피격 시 받은 피해의 50% 회복 |
| 하의 | defense | max_hp | defense | 일정 확률로 공격 회피 |
| 장갑 | attack | accuracy_pct | attack | (없음) |
| 신발 | evasion_pct | defense | evasion_pct | (없음) |
| 반지 | 혼합 후보 | 혼합 후보 | 혼합 후보 | (없음) |
| 목걸이 | max_hp + max_mp | status_resist_pct | max_hp + max_mp | "전체 체력의 2% 상승" 이 두 번 기재 |

### 1.2 검사 결과 (준비서 V1~V14)

| # | 검사 | 결과 |
|---|---|---|
| V1 | 해시·버전 | 통과. 위 0절 |
| V2 | 부위 8개, 대응표 1:1 | 통과. 이름이 엔진과 같아 대응표가 항등 |
| V3 | Lv1~50 빠짐·중복 없음 (400행) | 통과. 400행 |
| V4 | 유한 정수, 음수 없음, 최소 ≤ 최대 | 통과. 모든 칸이 1 이상 정수, 최소 ≤ 최대. 형식 오류 0 |
| V5 | 레벨이 오를 때 값이 줄지 않음 | **경고 7건** (1.3절 A1·A2) |
| V6 | 부위-능력치 대응 | 원본 규칙대로 읽힘. 다만 엔진에는 atk·def·hp·mp 4종만 있음 (4절 C15) |
| V7 | 등급 구성 | 6등급 있음. **고급(uncommon)은 생성 꺼짐** (2절) |
| V8 | 범위가 등급과 무관 | 통과. 원본 `grade_changes_enabled_options_not_full_ranges: true` 와 설계서 3절이 같다 |
| V9 | 옵션 후보·확률 합 | 확률 자체가 원본에 없음 → `pending` |
| V10 | 동일 옵션 최대 2개 | 위반 없음 (2.3절) |
| V11 | 등급별 드롭률 | 원본에 없음 → `pending` |
| V12 | 판매 가격 | 원본에 없음 → `pending` |
| V13 | 원본에 없는 키를 만들지 않음 | 변환 도구 구현 때 검사 |
| V14 | 두 번 변환 시 바이트 동일 | 변환 도구 구현 때 검사 |

### 1.3 원본 안의 이상·확인 필요 항목

원본 값은 바꾸지 않았다. 아래는 사람이 확인해야 할 곳이다.

| # | 위치 | 내용 | 판단 |
|---|---|---|---|
| A1 | Lv50 의 HP 5곳: 모자 보조, 상의 주요·추가, 하의 보조, 반지 후보 `max_hp` | Lv49 는 고정 106 인데 Lv50 은 `[50,108]`. 최소가 106 → 50 으로 떨어짐 | 오기 가능성 높음. Lv6~49 는 모두 고정 `2L+8` 이므로 Lv50 은 108 고정이거나 다른 범위였을 수 있음. **확인 필요** |
| A2 | 장갑 주요 attack | Lv3 고정 2 → Lv4 `[1,3]` (최소 감소). Lv32 `[16,20]` → Lv33~48 고정 21,21,22,…,29 → Lv49 `[24,30]` (최소 29 → 24 감소) | 원본 `unresolved.fixed_values` 가 "장갑 Lv.33 공격력 21" 을 예로 들어 '범위 생략인지 확인 필요' 라고 이미 적어 둠. **확인 필요** |
| A3 | HP 고정값 (Lv6~49) | 상의 주요·추가, 모자 보조, 하의 보조, 반지 `max_hp` 가 Lv1~5 는 범위 `[L, 2L+8]`, Lv6 부터는 고정 `2L+8` | 원본 `unresolved.fixed_values` (상의 Lv6 HP 20 예시). 최대값만 적은 것인지 확인 필요. 그대로 두면 Lv6 부터 HP 옵션은 무작위가 아님 |
| A4 | 다른 고정값 구간 | 무기 추가 attack Lv1~50 전부 고정, 신발 추가 evasion Lv1~50 전부 고정, 하의 추가 defense Lv1~10 고정 2, 모자 추가 mp Lv1~5 고정 5, 장갑 추가 attack Lv1~5 고정 1 | 원본 `range_encoding.single_number`: "고정값으로 보존, 해석은 확인 대기". 그대로 보존 |
| A5 | 무기 Lv1~9 와 확장 공식 | 원본 `extension_note` 공식(주요 `[floor(3L/5), L]`, 보조 `[1, ceil(L/2)]`, 추가 `2+ceil(L/5)`)으로 다시 계산하면 Lv10~50 은 전부 일치, Lv1~9 의 13칸이 다름 | 원본이 "Lv1~20 원문 보존, Lv21~50 확장" 이라고 명시. 문제 아님 (Lv1~9 원문 우선) |
| A6 | 무기 Lv21~50 | 원본 문구 "extrapolated from Lv.11–20, not combat-tested" | 전투 검증 안 된 확장값임을 표시해 둠 |
| A7 | 목걸이 특수 | "전체 체력의 2% 상승" 이 두 번 | 원본 `unresolved.necklace_duplicate`. HP·MP 각각인지 중복 기재인지 미정 |
| A8 | 반지 Lv50 | `max_hp [50,108]` (A1 과 같은 형태) | A1 과 같이 확인 |

### 1.4 레벨별 장비 능력치 합 (반지·목걸이 제외, 6부위)

반지·목걸이는 배분 규칙이 미정이라 뺐다. '전설 최대' = 주요+보조+추가 모두 최대값.

| Lv | 등장 가능 등급 | 일반 최대 (atk/def/hp/mp) | 희귀 최대 | 전설 최대 (atk/def/hp/mp) | 전설 최대 % 옵션 (치피/명중/회피) |
|---:|---|---|---|---|---|
| 1 | 일반 | 3 / 1 / 10 / 11 | — | — | — |
| 5 | 일반 | 10 / 5 / 18 / 15 | — | — | — |
| 6 | 일반·희귀 | 11 / 6 / 20 / 16 | 11 / 16 / 60 / 16 | — | — |
| 10 | 일반·희귀 | 16 / 10 / 28 / 20 | 16 / 26 / 84 / 20 | — | — |
| 20 | 일반~전설 | 31 / 20 / 48 / 30 | 31 / 51 / 144 / 30 | 41 / 55 / 192 / 45 | 10 / 11 / 8 |
| 30 | 일반~신화 | 48 / 30 / 68 / 40 | 48 / 76 / 204 / 40 | 62 / 82 / 272 / 55 | 15 / 16 / 11 |
| 50 | 일반~신화 | 80 / 50 / 108 / 60 | 80 / 126 / 324 / 60 | 102 / 136 / 432 / 90 | 25 / 26 / 15 |

## 2. 등급·옵션 정책 대조

### 2.1 등급

| 원본 id | 이름 | 아이템 레벨 | 출처 (원문) | 주요 | 보조 | 추가 | 특수 | 생성 |
|---|---|---|---|---:|---:|---:|---|---|
| common | 일반 | 1~50 | 상점 | 1 | 0 | 0 | 없음 | 켜짐 |
| uncommon | 고급 | 3~30 | 일반 몬스터, 상급 몬스터 드롭 | 1 | **0.5** | 0 | 없음 | **꺼짐** (`pending_user_confirmation_preserved_legacy`) |
| rare | 희귀 | 6~50 | 상급 몬스터, 네임드 드롭, 제작 | 1 | 1 | 0 | 없음 | 켜짐 |
| epic | 영웅 | 11~50 | 네임드, 4대 천왕 드롭, 재료 제작 | 1 | 1 | **0.5** | 없음 | 켜짐 |
| legendary | 전설 | 16~50 | 상위 천왕, 화염룡 드롭, 특정 조건 달성 | 1 | 1 | 1 | 없음 | 켜짐 |
| mythic | 신화 | 21~50 | "Lv.21~50 허용; 몬스터별 드롭 조건 및 확률 미확정" | 1 | 1 | 1 | 확률형, `special_probability: null` | 켜짐 |

- 레벨 필터: `generation_enabled` 이고 `min ≤ 아이템 레벨 ≤ max`. 신화에 바르카이온 처치 조건을 두지 않음 (원문).
- **아이템 레벨별 생성 가능 등급**: Lv1~5 일반만, Lv6~10 일반·희귀, Lv11~15 +영웅, Lv16~20 +전설, Lv21~50 +신화.

### 2.2 설계서·준비서와의 대조

| 항목 | 설계서/준비서 가정 | 원본 v1.2 | 일치 | 조치 |
|---|---|---|---|---|
| 부위 8 | weapon·top·bottom·hat·gloves·shoes·ring·necklace | 같음 (원본 순서는 weapon·hat·top·bottom·gloves·shoes·ring·necklace) | 일치 | 엔진 `EQUIP_SLOTS` 순서 사용, 대응표 항등 |
| 레벨 | 1~50 | 1~50 | 일치 | — |
| 400개 의미 (O2) | 부위 8 × Lv 50 주요 능력치로 추정 | 부위 8 × Lv 50 행, 행마다 주요·보조·추가 범위 | 대체로 일치 | 한 행 = 3칸 (반지는 후보 4종) |
| 능력치 종류 | atk·def·hp·mp | 9종 (% 5종 추가) | **불일치** | C15: % 5종은 '미연결' 표시, 새 능력치 만들지 않음 |
| 등급 6 | common·uncommon·rare·hero·legend·myth | common·uncommon·rare·epic·legendary·mythic | 이름만 다름 | 원본 id 사용 확정 (6.7절) |
| 등급 구성 (설계서 3절) | 일반 주요 / 고급 +보조50% / 희귀 +보조 / 영웅 +추가50% / 전설 +추가 / 신화 +특수 | 숫자로 같은 구조 (0.5 = 50%) | 일치 | — |
| 고급 등급 사용 | 사용 | **생성 꺼짐, 보류** | 불일치 | U1 |
| 50% 규칙 (O5·O10) | 미확정 | `slight_multiplier: 0.5` = 값에 0.5 곱함. 반올림 `unspecified; preserve exact half before rounding policy` | 해석 하나로 좁혀짐 | 반올림·최소 보장은 U2 |
| 범위와 등급 무관 | 확정 | `grade_changes_enabled_options_not_full_ranges: true` | 일치 | — |
| 옵션 후보·확률 (O4) | 미확정 | 부위마다 주요·보조·추가 능력치가 고정 (후보 추첨 없음). 반지만 후보 4종, 배분 규칙 미정 | 부분 | U5·U6 |
| 비율·특수 옵션 (O6) | 미확정 | % 능력치 5종, 특수 예시만 (수치·확률 없음) | 부분 | U7·U8 |
| 동일 옵션 최대 2개 | 확정 | 반지 `same_stat_in_all_three_options: false` (= 3중복 금지). 다른 부위는 주요·추가가 같은 능력치라 최대 2개 | 일치 | — |
| 등급별 등장 레벨 | 미확정 | 2.1절 표 | 새로 확정 | 반영 |
| 무작위 분포 | 미확정 | `distribution: unspecified` | 미확정 | U3 |
| 굴림 시점 | 설계서: 판정 때 1번, 저장 | `roll_at: on acquisition; persist per instance` | 일치 | — |
| 아이템 레벨 = 착용 레벨 | 설계서 2절 가정 (`lv` = 요구 레벨 = 생성 레벨) | `item_level_vs_equip_requirement: unspecified` | 미확정 | U4 |
| 등급별 드롭률 (O3) | 미확정 | 없음 | — | U9 |
| 판매 가격 (O7) | 미확정 | 없음 (카탈로그 xlsx 미수령) | — | U10 |
| 상자 개봉 (O8) | 설계서 14절 안 | 없음 | — | U11 |
| 직업별 제한 | P5 80:20, 반지·목걸이 공용 | 없음 (직업 언급 없음) | 충돌 없음 | 설계서 그대로 |
| 신화 특수 능력 (O10) | 미확정 | 확률형, 확률 null, 예시 문구만 | 미확정 | U7 |

### 2.3 옵션 중복

- 무기·장갑(attack), 모자(mp), 상의(hp), 하의(def), 신발(evasion) 은 주요와 추가가 같은 능력치다. 전설·신화에서 같은 능력치 2개가 되며, 3개는 생기지 않는다.
- 목걸이는 주요·추가가 모두 hp+mp 라 hp 2개·mp 2개. 3개는 생기지 않는다.
- 반지는 원본 규칙이 '같은 능력치를 세 칸 모두에 두지 않음' 으로 최대 2개를 강제한다. 다만 한 칸에 여러 능력치를 나눠 담을 수 있고(`allow_multiple_stats_per_option: true`), 그때 중복을 어떻게 세는지는 미정 (U6).
- 결론: 동일 옵션 최대 2개 확정 정책과 충돌하는 조합은 없다.

## 3. 대조 자료 요약

### 3.1 스킬 상세 v12 (`12.0-ep1-balance-v3.7`)

- 공격 스킬 256칸, 특수·패시브 56, 초필살기 32. EP1 범위는 공격 64칸 + 특수 8.
- 피해식: `D = (스킬 피해 S + 장비 공격력 A) × 위력 계수 K`. 장비 공격력은 스킬당 1번. 방어는 비율식 `100/(100+DEF)`.
- 크리: 기본 10% + 보너스, 상한 60% (제안). 크리 피해 보너스는 크리일 때 전체 기본 공격력에 적용.
- 명중: 기본 100% − 적 회피 + 명중 보너스, 0~100%.
- 신화 효과별 수치·전체 확률표는 "별도 확정 필요" (v12 원문).
- 기준 장비는 "70% 세팅" 이며 장비 v1.2 로 실제 돌린 검증이 아니다 (`legacy_validation_v7~v11`: "장비 70%, 회복 장비 및 물약 없음").

### 3.2 회복 정책 v3 (`3.0-draft`, `base_equipment` = 장비 v1.2)

- 자동 회복은 **승리 후 1번만**, 전투 중 0. 자동(장비·직업) 하위 한도 HP 전투 5%·챕터 12%, MP 6%·15%. 전체 한도 HP 30%·60%, MP 15%·30%. 입장 최대치 기준, 정수 내림.
- 장비 효과 재정의: HP 자동회복 1~5%, MP 자동회복 1~5%, 피격 크리 회복(발동 10~20%, 받은 피해 50%), HP/MP 흡수, MP 미소모 10~20%.
- 상태 `design_overlay_not_runtime_implementation`.

### 3.3 EP1 몬스터 밸런스 v2 (`2.0-ep1-monster-draft`)

- 몬스터 53종, Lv1~30, 지역 6곳. 등급: 일반 24, 상급 12, 중간 보스 12, 군단장 4, 최종 보스 1 (바르카이온 Lv30).
- 몬스터마다 hp·attack·**defense**·xp·gold 범위. 장비 드롭 정보 없음.
- 상태 `standalone_model_estimate_not_runtime_verified`, "게임 코드 / GitHub 수정 없음".

## 4. 현재 게임 엔진과의 충돌

준비서 C1~C14 를 원본 수치로 다시 계산하고, 새로 찾은 충돌 C15~C24 를 더했다. **어느 것도 코드에 반영하지 않았다.**

### 4.1 준비서 C1~C14 재계산

| # | 항목 | 원본 수치로 계산한 결과 | 판단 |
|---|---|---|---|
| C1 | 승리 회복 10%·왕국 100% (`rules.js recover`) | 장비 HP 는 기본 HP 대비 Lv1 일반 최대 +22%, Lv20 전설 최대 +45%, Lv50 +51% (반지·목걸이 제외). 승리 회복량도 같은 비율로 커짐 | 회복 v3 와 충돌 (C21) |
| C2 | MP 소모 vs 최대 MP | 장비 MP 는 기본 MP 대비 Lv1 +44% (기본 MP 가 가장 낮은 검사 25 기준), Lv10 +16%, Lv50 +22%. 필살기 소모 Lv1 20 → Lv50 98 | 장비로 MP 관리가 Lv1 에서 특히 쉬워짐. 바꿀지는 결정 사항 |
| C3 | 마나 꺼짐 설정 | 영향 없음 (finalMp 가 null) | 충돌 없음 |
| C4 | 교체 때 HP·MP (P1) | 영향 없음 | 충돌 없음 |
| C5 | 레벨업 100% 회복 | 장비 포함 최대로 회복 | 설계서와 같음 |
| C6 | 무기 몫 레벨 성장 제외 | 마법 화살(보조) 기준 무기 몫: Lv1 일반 33% → Lv5 50% → Lv50 일반 60%, 전설 66%. 메테오(필살, 배율 2) 전설 Lv50 51% | **무기가 피해의 절반 이상**. 28.7-2 확정 스킬 성장 S(L) 와 겹쳐 직업 차이를 줄일 수 있음. 밸런스 재검증 필요 (C12) |
| C7 | rv3 금지 | equip-data 는 수치만 | 지킴 |
| C8 | 상자·80:20 | 원본에 상자·직업 규칙 없음 | 설계서 14절 그대로. 단 C17 참고 |
| C9 | `mv` | 원본 1.2.0 → `mv:1` 제안 | 6.4절 |
| C10 | 최종 반올림 | 원본은 50% 반올림 미정 | U2 |
| C11 | 몬스터 공격력 vs 방어력 (차감식, 최소 피해 1 없음) | Lv1 일반 하의 방어 최대 1, Lv5 최대 5. 모험가의 숲 몬스터 공격 2~7 (rv2) → Lv5 일반 하의 하나로 슬라임·고블린·스켈레톤·돌 골렘·고블린 킹 피해 0 가능. EP1 v2 몬스터에 대입하면 Lv10 희귀 최대 방어 26 vs 군단장 그라모크 공격 25 → 0, Lv25 전설 70 vs 벨카르딘 50 → 0 | **심각한 충돌.** 차감식 + 최소 피해 없음 + 원본 방어 범위 조합으로 피해 0 구간이 넓다. 비율식(v12)으로는 같은 경우 19.8·29.4. 최소 피해 정책은 확정값이라 바꾸지 않았고, 결정 필요 (U12) |
| C12 | 밸런스 재검증 약속 | C6·C11 때문에 필요성 확정 | 승인 뒤 계획 |
| C13 | 회복 정책 v3 | 받음. 코드와 차이 큼 | C21 |
| C14 | 직업별 장비 제한 | 원본에 규칙 없음 | 설계서 그대로 |

### 4.2 새로 찾은 충돌 C15~C24

| # | 항목 | 원본·대조 자료 | 지금 엔진 | 영향 | 조치 |
|---|---|---|---|---|---|
| C15 | % 능력치 5종 | 치명 피해%, 명중%, 회피%, 상태이상 저항%, 반지 크리% | 엔진 능력치는 atk·def·hp·mp 뿐. 크리 확률은 고정 10% (`rules.js crit`), 크리 피해는 스킬별 범위. 플레이어 명중·회피·상태이상 수치 없음 (방어 게이지의 '완전 회피' 는 미니게임 결과) | 신발 주요·추가, 장갑 보조, 무기 보조, 목걸이 보조, 반지 일부가 **효과 없음** | 마스터에는 원본대로 싣고 `unconnected` 로 표시. 연결은 별도 단계 (U13) |
| C16 | 장갑 공격력 | 장갑 주요·추가 attack | `weaponAtk(d) = eq.weapon.atk` 하나 | 장갑 공격력을 어디에 더할지 없음 | U14 (무기 공격력에 합산할지) |
| C17 | 등급과 드롭 출처 | 일반 = 상점만, 희귀 Lv6~ | 상점 없음. 모험가의 숲 드롭은 Lv1·Lv2 장비 | **지금 드롭되는 Lv1·2 장비에 줄 수 있는 등급이 없다** (고급은 꺼짐, 일반은 상점 전용) | U1·U15 (결정 전에는 생성 엔진 없음) |
| C18 | 출처 이름 | 상급 몬스터, 네임드, 4대 천왕, 상위 천왕, 화염룡 | 엔진 몬스터는 `boss:true` 하나 (고블린 킹). 몬스터 v2 등급은 일반·상급·중간 보스·군단장·최종 보스 | 출처 이름과 몬스터 등급 대응표가 없음 (예: 군단장 4명 = 4대 천왕?, 화염룡 = 바르카이온?) | U16 |
| C19 | 몬스터 목록 | 몬스터 v2: 53종 Lv1~30, 방어력 있음. 슬라임 hp15·atk2·def1 | 엔진: 숲 6종 Lv1~5, 방어력 없음. 슬라임 hp 8~10·atk 2 | v2 는 다른(이후) 게임 모델. 엔진에 섞지 않음 | 참고만. 반영 안 함 |
| C20 | 피해·방어 공식 | v12: `(S+A)×K`, 방어 `100/(100+DEF)`, 크리 상한 60% | 엔진: `스킬 피해 × S(L) + 무기 × 분류 배율(1/1.2/1.5/2)`, 플레이어 방어는 차감식 | 장비 수치가 v12 공식 기준으로 맞춰졌다면 엔진에서는 다르게 작동 (C11 이 대표) | 통합 안 함. U12 |
| C21 | 회복 | v3: 자동 회복은 승리 후 장비·직업 출처만, 한도 HP 5%/12%, 전투 중 0, 챕터 단위 | 엔진: 승리 후 고정 10% (장비와 무관), 왕국 100%, 챕터 개념 없음 | v3 를 적용하면 지금의 승리 10% 회복이 사라지거나 바뀜 | 이번 단계 금지 (rv3·회복 변경). U17 |
| C22 | 장비 효과 출처 | 회복 v3 가 HP/MP 자동회복 1~5%, 피격 크리 회복 10~20%, 흡수, MP 미소모 10~20% 를 '기존 롤' 로 언급 | 장비 v1.2 에는 이 옵션들이 **없다** (특수 예시 문구 2개만 비슷함) | v3 의 기준 장비가 v1.2 인데 v1.2 에 해당 옵션이 없음 → 카탈로그 xlsx 나 다른 자료에 있을 수 있음 | U18 |
| C23 | 레벨 범위 | 몬스터 v2 는 Lv30 까지 | 장비·캐릭터는 Lv50 | Lv31~50 장비 출처 없음 | 참고 (EP2 이후) |
| C24 | 신화 공격 효과 | v12 `아이템 연계`: 번뇌 +50% 피해 예산, 화염 1~15 추가 예산 | 장비 v1.2 신화는 확률 null, 효과 수치 없음 | 신화 효과 정의가 v12 쪽에만 일부 있음 | U7 |

## 5. 미확정 정책 (결정 필요)

원본에 없거나 원본이 '미정' 이라고 적은 것. 결정 전에는 해당 부분을 구현하지 않는다.

| # | 항목 | 원본 상태 | 막히는 것 |
|---|---|---|---|
| U1 | 고급 등급 사용 여부 | `generation_enabled:false`, 보류 | 생성 엔진, Lv1~5 드롭 (C17) |
| U2 | 50% 반올림·최소 보장 | `slight_rounding: unspecified`. 보조·추가 범위에 들어 있는 값의 약 절반이 홀수라 0.5 가 생김 (예: 1 × 0.5 = 0.5) | 고급·영웅 값 |
| U3 | 무작위 분포 | `distribution: unspecified` (균등인지 등) | 생성 엔진 |
| U4 | 아이템 레벨과 착용 레벨 | `unspecified` | 착용 조건 |
| U5 | 단일값의 뜻 | 고정값으로 기록, '범위 생략인지 확인 필요' (A3·A4) | 원본 해석 |
| U6 | 반지 배분 | 비율 분배, 가중치·반올림·최소값 미정. 원문 Lv1 예시 3개만 (`{hp:10}`, `{hp:5,mp:5}`, `{hp:1,mp:1,crit:1}`) | 반지 생성 |
| U7 | 신화 특수 | 확률 null, 효과 수치·중복·판정 순서 미정 (`unresolved.special_rules`). 장갑·신발·반지 예시 없음 | 신화 생성 |
| U8 | 반지 크리%·단위 | 확률인지 피해인지 미정 (`ring_critical`), 장갑 명중·신발 회피는 % 로 해석 (`glove_shoe_units`) | % 능력치 연결 |
| U9 | 등급별 드롭률 | 없음 | 드롭 |
| U10 | 판매 가격 | 없음 (카탈로그 xlsx 미수령) | 판매 (3A-1 정산 기록은 가격이 정해져야 실제 금액을 씀) |
| U11 | 상자 개봉 규칙 | 없음 | 설계서 14절 안 유지 |
| U12 | 피해 0 구간 (C11) | 차감식 + 최소 피해 없음(확정) + 원본 방어 범위 | 방어구 연결 전 결정 필요 |
| U13 | % 능력치 연결 (C15) | 엔진에 대응 없음 | 연결 단계 |
| U14 | 장갑 공격력 (C16) | 엔진에 자리 없음 | 연결 단계 |
| U15 | Lv1~5 장비 출처 (C17) | 일반 = 상점 전용 | 드롭 |
| U16 | 출처 이름 ↔ 몬스터 대응 (C18) | 없음 | 드롭 |
| U17 | 회복 v3 적용 시점 (C21) | v3 는 초안 | 회복 변경 (별도 승인) |
| U18 | 회복 v3 의 장비 효과 출처 (C22) | v1.2 에 없음 | 회복 옵션 |
| U19 | Lv50 HP·장갑 이상값 (A1·A2) | 원본 확인 필요 | 변환 도구가 승인 없이는 통과시키지 않음 (6.3절) |
| U20 | 목걸이 hp+mp 동시 부여 / 특수 2% 중복 (A7) | 미정 | 목걸이 생성 |

## 6. 변환 도구 상세 설계 (승인 뒤 구현)

### 6.1 파일

| 파일 | 역할 |
|---|---|
| `tools/equip-master.js` | 원본 → 검사 → `rpg2/equip-data.js` 생성. `--check` 는 생성 결과와 저장소 파일 비교만 |
| `tools/equip-map.json` | 사람이 승인한 대응표와 이상값 승인 목록만. 수치 없음 |
| `rpg2/equip-data.js` | 얼린 읽기 전용 마스터. `index.html`·`sw.js` 에 싣지 않음 (검사에서만 주입) |
| `tests/rpg2-equip-master.test.js` | 재생성 일치, 각 검사 실패 사례, 얼림, 범위 밖 `null` |
| `data/equip/1.2.0/brainpark_equipment_stat_rules_v1_2.json` | 원본 보존 (6.6절 결정 뒤) |

### 6.2 `tools/equip-map.json` (예시: 구조만, 수치 없음)

```json
{
  "map_version": 1,
  "source": {"file": "brainpark_equipment_stat_rules_v1_2.json",
             "sha256": "ecdf103b36feb6a6c1bfda6dcadfedb154cc8379905ece65c03990270a4dd025",
             "schema_version": "1.2.0", "mv": 1},
  "slots": {"weapon":"weapon","hat":"hat","top":"top","bottom":"bottom",
            "gloves":"gloves","shoes":"shoes","ring":"ring","necklace":"necklace"},
  "grades": {"common":"common","uncommon":"uncommon","rare":"rare",
             "epic":"epic","legendary":"legendary","mythic":"mythic"},
  "stats": {"attack":"atk","defense":"def","max_hp":"hp","max_mp":"mp",
            "critical_damage_pct":null,"accuracy_pct":null,"evasion_pct":null,
            "status_resist_pct":null,"critical_unspecified_pct":null},
  "accepted_anomalies": []
}
```

- `stats` 값이 `null` 이면 원본 키 그대로 싣고 `unconnected` 목록에 넣는다 (새 엔진 능력치를 만들지 않음).
- 등급 이름: 설계서의 `hero·legend·myth` 는 원본이 없을 때 붙인 임시 이름이라 **원본 id(`epic·legendary·mythic`)를 쓰는 안**을 제안한다. 아직 저장된 장비가 없어 바꿔도 이전 문제가 없다.
- `accepted_anomalies`: 1.3절 A1·A2 같은 V5 경고 id 를 사용자가 승인했을 때만 넣는다.

### 6.3 처리 순서

1. 원본 바이트 읽기 → SHA-256 계산 → `equip-map.json` 의 `sha256` 과 다르면 중단 (다른 원본을 몰래 쓰지 않음).
2. JSON 파싱 → `schema_version` 확인 → V2~V4, V6~V10 검사. 하나라도 실패하면 사유 목록 출력, 종료 코드 1, 결과물 안 씀.
3. V5 (값 감소) 경고를 고정 id(`v5:<부위>:<칸>:<능력치>:<Lv>`)로 만든다. 승인 목록에 없는 경고가 있으면 **실패**. 현재 원본은 7건이므로 사용자가 A1·A2 를 승인하거나 원본을 고칠 때까지 결과물이 만들어지지 않는다.
4. 행 변환: `[min,max]` 를 그대로 `{min,max}` 로 옮김. 고정값·확장값을 고치거나 보간하지 않음. 무기 Lv21~50 은 원본 `extension_note` 를 `notes` 에 그대로 실음.
5. 등급 규칙: `primary/secondary/additional` 계수, 레벨 범위, `generation_enabled`, `special`, `status` 를 그대로 실음. 계수 0.5 를 반올림하지 않음.
6. `pending`: 원본의 `unspecified`·`null`·`unresolved` 항목 이름과 5절 U 목록 중 원본에 없는 것 (`gradeDropRates`, `sellPrice`, `boxRules`, `optionWeights`, `catalog`)을 정렬해 넣음.
7. 출력: 키 정렬, 들여쓰기 고정, LF, 시간 정보 없음 → 같은 입력이면 같은 바이트 (V14). 결과물 안에 원본 SHA-256 과 `map_version` 을 기록.
8. `--check`: 1~7 을 메모리에서 하고 저장소의 `rpg2/equip-data.js` 와 바이트 비교. 다르면 종료 코드 1.

### 6.4 `rpg2/equip-data.js` 모양

```
BP2.EQUIP_MASTER[1] = deepFreeze({
  mv: 1, source: 'brainpark_equipment_stat_rules_v1_2.json', sourceVersion: '1.2.0',
  sourceHash: 'ecdf…d025', mapVersion: 1,
  slots: ['weapon','top','bottom','hat','gloves','shoes','ring','necklace'],   // EQUIP_SLOTS 순서
  grades: { common:{lv:[1,50], primary:1, secondary:0, additional:0, special:'none', on:true}, … },
  rows: { weapon: [null, {primary:{atk:{min,max}}, secondary:{critical_damage_pct:{min,max}}, additional:{atk:{min,max}}}, …50] , …},
  ringPool: [null, {hp:{min,max}, mp:{…}, critical_unspecified_pct:{…}, evasion_pct:{…}}, …],
  rules: { sameStatMax: 2, ringSameStatInAll3: false, rollAt: 'acquisition', slightMultiplier: 0.5 },
  unconnected: ['accuracy_pct','critical_damage_pct','critical_unspecified_pct','evasion_pct','status_resist_pct'],
  notes: { weaponExtension: {...원본 그대로}, specialExamples: {...원본 그대로} },
  pending: [...]
})
```

- `mv` 별로 쌓고 지우지 않는다. 옛 `mv` 장비는 그 버전 표로 해석 (C9).
- 접근 함수 `rowOf(mv, slot, lv)`, `gradeOf(mv, grade)`, `gradesAt(mv, lv)` 는 범위 밖이면 `null`. 값을 지어내지 않는다.
- 생성·드롭·판매·착용 연결 없음.

### 6.5 검사 계획 (`tests/rpg2-equip-master.test.js`)

- 원본에서 다시 만든 결과가 저장소 파일과 바이트 동일 (V14), 두 번 실행 동일.
- 원본에서 **한 칸만 바꾼 사본**으로 각 검사가 실패하는지: 해시 불일치, 레벨 빠짐, 최소 > 최대, 음수, 소수, 부위 추가, 반지 3중복 허용, 승인 안 된 V5 경고.
- 400행 전부 원본 값과 같은지 (원본을 직접 읽어 칸마다 비교).
- 얼림 확인, 범위 밖 `null`, `unconnected`·`pending` 목록이 원본과 일치.
- CI 에 `node tools/equip-master.js --check` 와 이 검사 추가.

### 6.6 원본 보존 위치 (결정 필요)

저장소 `sangdy85/brain-park` 는 **공개** 저장소다. 원본 JSON 을 `data/equip/1.2.0/` 에 올리면 장비 설계 원본이 공개된다. 두 가지 안:

- (가) 저장소에 원본을 올림: 변환이 저장소 안에서 완결되고 CI 가 원본으로 검사 가능.
- (나) 원본은 프로젝트 파일에만 두고, 저장소에는 해시와 변환 결과만: CI 는 결과물 모양·해시 기록만 검사하고 원본 재생성 검사(`--check`)는 원본이 있는 곳에서만 돌아감.

결과물 `rpg2/equip-data.js` 자체도 원본 수치를 모두 담으므로, 공개 범위는 (가)·(나) 차이가 크지 않다. 결정 전까지 원본은 프로젝트 파일 `a2/source/` 에만 있다.

## 6.7 구현 결과 (2026-12-12 사용자 승인 반영, 브랜치 `claude/phase28-7-3a2-equip-master`)

사용자 결정 (2026-12-12 16:15 KST):
- 원본을 공개 저장소 `data/equip/1.2.0/` 에 보존 (바이트 변경 없음, 이후 버전이 와도 지우거나 덮어쓰지 않음). 스킬·회복·몬스터 대조 자료는 저장소에 올리지 않음.
- 이상값 7건(A1 5건, A2 2건)은 원본 그대로 보존 승인 → `tools/equip-map.json accepted_anomalies` 에 경고 id 마다 값까지 개별 등록. **최종 적용 승인은 아니며 3B(생성 엔진) 전에 다시 검토** (U19 유지).
- 등급 id 는 원본 `common·uncommon·rare·epic·legendary·mythic`. 고급 `generation_enabled:false` 유지.

6.4절 모양에서 바뀐 점: 최상위 필드는 `mv, source, sourceVersion, sourceHash, mapVersion, slots, grades, rows, ringPool, rules, unconnected, notes, pending` (+ `slotOrder, gradeOrder, stats`). 반지는 `rows` 대신 `ringPool[L].pool`, `rowOf(mv,'ring',L)` 도 이것을 돌려준다. 원본 `generation_rules`·`range_encoding`·반지 `rules` 는 `rules` 아래, 원본 상태·출처 문구·카탈로그·`unresolved`·승인 이상값은 `notes` 아래에 원문 그대로. `BP2.EQUIP_MASTER[1]` 로도 읽는다.

## 7. 검토·승인 요청

구현을 시작하려면 다음이 필요하다.

1. **원본 이상값 A1·A2 (U19)**: Lv50 HP `[50,108]` 5곳과 장갑 Lv3·Lv33~49 를 원본대로 승인할지, 고친 원본(v1.2.1 등)을 줄지.
2. **등급 id**: 원본 `epic·legendary·mythic` 사용 (제안) 또는 설계서 `hero·legend·myth`.
3. **원본 보존 위치** (6.6절 가·나).
4. 위 1~3 이 정해지면 6절대로 `tools/equip-master.js`·`tools/equip-map.json`·`rpg2/equip-data.js`·`tests/rpg2-equip-master.test.js` 를 구현해도 되는지.

U1~U18 은 변환 도구(읽기 전용 마스터)에는 필요하지 않고, 이후 생성·드롭·판매·연결 단계에서 필요하다. 변환 결과물에는 `pending` 으로 남긴다.

계속 금지: 장비 기능 연결, 기존 저장 자동 이전, `sf:2`, rv3·회복 v3 적용, 병합, 운영 배포, LIVE·MAIN 변경.
