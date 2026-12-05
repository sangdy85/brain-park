/* Phase 19 장비·재료 데이터 (그림 없이도 동작, 계산은 index.html의 itemDef·pstats가 이 표를 읽는다)
   - 등급 10단계: 기존 6등급(0~5)의 id·값은 그대로 두고 고대·천상·초월·창조(6~9)를 뒤에 붙였다.
   - 장비 key 형식도 그대로: 'armor:7', 'weapon:sword:9'. 기존 저장의 장비 id는 바뀌지 않는다.
   - 무기의 unlock(쓸 수 있는 스킬 최대 숫자)은 10에서 멈춘다. 등급·강화·세트·펫은 공격 숫자를 바꾸지 않는다. */
(function(){
const GRADES=['일반','고급','희귀','영웅','전설','신화','고대','천상','초월','창조'];
const GRADE_COL=['#9aa0a6','#3cb371','#2f8cff','#a64dff','#ff8c1a','#ff3b5c','#1fb5a3','#5ac8ff','#ffd23f','#ff5fd2'];
// 상점 값. 창조(9)는 상점에서 팔지 않는다(대장간 제작 전용). 값은 tools/sim-balance.js로 맞춘 값 (docs/rpg-balance.md)
const PRICE=[40,100,220,480,1000,2200,3600,6000,9500,15000];
// 상점에서 열리는 단계(그 단계를 깨야 함). 창조는 100단계(드래곤 왕)를 깬 뒤 대장간에서만
const GRADE_NEED=[0,0,3,6,10,30,50,70,90,100];
const SHOP_MAX=8,CRAFT_ONLY=9;
const NEW_NAMES={
 armor:['고대 거인의 갑옷','천상의 날개 갑옷','초월의 성광 갑옷','창조의 근원 갑옷'],
 shield:['고대 석판 방패','천상의 빛 방패','초월의 결계 방패','창조의 세계 방패'],
 helm:['고대 왕의 투구','천상의 후광 투구','초월의 별자리 투구','창조의 왕관'],
 gloves:['고대 룬 장갑','천상의 손길','초월의 건틀릿','창조의 손'],
 boots:['고대 바람 장화','천상의 구름 신발','초월의 번개 신발','창조의 별길 신발'],
 neck:['고대 룬 목걸이','천상의 눈물','초월의 심장','창조의 생명 목걸이'],
 ring:['고대 인장 반지','천상의 고리','초월의 반지','창조의 무한 반지'],
 weapon:{sword:['고대 용사의 검','천상의 검','초월의 성검','창조의 검'],mage:['고대 현자의 지팡이','천상의 지팡이','초월의 별 지팡이','창조의 지팡이'],
  tao:['고대 선인의 부채','천상의 부채','초월의 태극선','창조의 부채'],archer:['고대 사냥꾼의 활','천상의 활','초월의 바람 활','창조의 활']}};
// 기존 6등급 값(앞 6개)은 그대로. 무기의 bonus는 새 등급에만 (기존 무기 능력치는 변하지 않음)
const STAT={armor:{def:[1,2,4,6,9,13,17,22,28,35]},shield:{def:[1,2,3,5,7,10,13,17,21,26]},helm:{hp:[10,20,35,55,80,110,145,185,230,280]},
 gloves:{def:[0,1,1,2,3,4,5,6,8,10],hp:[5,8,12,18,25,35,46,58,72,88]},boots:{eva:[2,3,5,7,9,12,14,16,18,20]},neck:{pot:[10,15,25,35,50,70,85,100,120,140]},
 ring:{bonus:[5,10,15,20,30,40,45,50,55,60]},weapon:{unlock:[6,7,8,9,10,10,10,10,10,10],bonus:[0,0,0,0,0,0,5,8,12,15]}};
// 능력치 상한: 회피 45%(기존), 코인·경험치 보너스 120%
const CAPS={eva:45,bonus:120,expBonus:120};
/* 재료: 지역 재료(일반/희귀), 강화석 4단계, 장비 제작 결정, 끝판 재료 */
const MATS={
 twig:{n:'나뭇가지',ic:'🪵',col:'#a8784a',reg:0},slimeg:{n:'슬라임 결정',ic:'🟢',col:'#7cd36a',reg:0,rare:1},gleather:{n:'고블린 가죽',ic:'🟫',col:'#8a6a3a',reg:0,rare:1},
 soul:{n:'영혼의 결정',ic:'💠',col:'#b49bff',reg:1},moon:{n:'달빛 가루',ic:'🌙',col:'#e8e0ff',reg:1,rare:1},
 ore:{n:'철광석',ic:'🪨',col:'#8a8f99',reg:2},qshard:{n:'수정 조각',ic:'🔷',col:'#8fd3ff',reg:2,rare:1},
 gsand:{n:'황금 모래',ic:'✨',col:'#f0d37a',reg:3},rune:{n:'고대의 룬',ic:'🔶',col:'#e0a040',reg:3,rare:1},
 icec:{n:'얼음 결정',ic:'❄️',col:'#bfe8ff',reg:4},frost:{n:'서리 구슬',ic:'🔵',col:'#5ab0ff',reg:4,rare:1},
 fstone:{n:'화염석',ic:'🔥',col:'#ff7a2f',reg:5},pfeather:{n:'불사조 깃털',ic:'🪶',col:'#ff4f4f',reg:5,rare:1},
 pearl:{n:'심해 진주',ic:'⚪',col:'#f4f0ff',reg:6},coral:{n:'산호 결정',ic:'🪸',col:'#ff8aa0',reg:6,rare:1},
 skyf:{n:'천상의 깃털',ic:'🕊️',col:'#ffffff',reg:7},bolt:{n:'번개 결정',ic:'⚡',col:'#ffe14a',reg:7,rare:1},
 mana:{n:'마력 결정',ic:'🔮',col:'#9b59ff',reg:8},drune:{n:'어둠의 룬',ic:'🌑',col:'#4a3a6a',reg:8,rare:1},
 dscale:{n:'드래곤 비늘',ic:'🐲',col:'#3cb371',reg:9},dcore:{n:'용의 결정',ic:'💎',col:'#ff5fd2',reg:9,rare:1},
 stone1:{n:'하급 강화석',ic:'🔹',col:'#9ac8ff',stone:1},stone2:{n:'중급 강화석',ic:'🔷',col:'#4a9dff',stone:2},
 stone3:{n:'상급 강화석',ic:'💎',col:'#a64dff',stone:3},stone4:{n:'최상급 강화석',ic:'🌟',col:'#ffb700',stone:4},
 cryst:{n:'장비 제작 결정',ic:'🧊',col:'#5ac8ff'},
 legend:{n:'전설의 정수',ic:'🏵️',col:'#ffcf4a',end:1},tower:{n:'시련의 증표',ic:'🗼',col:'#c0a0ff',end:1}};
const MAT_KEYS=Object.keys(MATS);
// 지역별 재료: [일반(처치마다 확정), 희귀...]
const REGION_MATS=[['twig','slimeg','gleather'],['soul','moon'],['ore','qshard'],['gsand','rune'],['icec','frost'],['fstone','pfeather'],['pearl','coral'],['skyf','bolt'],['mana','drune'],['dscale','dcore']];
const STONE_OF_REGION=r=>r<=2?'stone1':r<=5?'stone2':r<=8?'stone3':'stone4';

function names(slot,cls,g){if(g<6)return null;return slot==='weapon'?NEW_NAMES.weapon[cls]&&NEW_NAMES.weapon[cls][g-6]:NEW_NAMES[slot][g-6]}
window.BP_ITEMS={GRADES,GRADE_COL,PRICE,GRADE_NEED,SHOP_MAX,CRAFT_ONLY,NEW_NAMES,STAT,CAPS,MATS,MAT_KEYS,REGION_MATS,STONE_OF_REGION,names,
 matName:k=>(MATS[k]||{}).n||k,
 matChip:(k,n)=>{const m=MATS[k];if(!m)return '';return `<span class="mchip" style="--mc:${m.col}" data-mat="${k}"><i>${m.ic}</i>${m.n}${n!=null?` ×${n}`:''}</span>`},
 sellPrice:g=>Math.floor(PRICE[g]/2)};
})();
