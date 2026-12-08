/* 두뇌 RPG 리뉴얼 (Phase 25) · 확정 데이터
   - 이 파일의 숫자는 모두 사용자 명세(Phase 25)에 적힌 값이다. 명세에 없는 값은 넣지 않는다.
   - 아직 정해지지 않은 규칙은 RULES에 모으고, 값이 정해지지 않은 것은 null + PENDING 번호로 표시한다.
   - 기존 Phase 19 직업 능력치·장비·스킬 숫자는 가져오지 않는다 (그림·연출만 재사용). */
(function(root){
'use strict';

/* ---------- 직업 4종 (명세 5) ---------- */
// cls 아이디는 기존 그림·연출(drawHero, BPFX.SKILL)과 같은 이름을 쓴다
const CLASSES={
 mage:{id:'mage',n:'마법사',en:'Wizard',hp:45,col:'#7b5cff'},
 archer:{id:'archer',n:'궁수',en:'Archer',hp:45,col:'#16a463'},
 sword:{id:'sword',n:'검사',hp:50,col:'#e5484d'},
 tao:{id:'tao',n:'도사',hp:50,col:'#00b5ad'}};
const CLASS_ORDER=['mage','archer','sword','tao'];
// 기본 무기: 직업별, 옵션은 공격력 +1 (명세 5·22)
const BASE_WEAPON={mage:{id:'w0_mage',n:'견습 지팡이'},archer:{id:'w0_archer',n:'견습 활'},sword:{id:'w0_sword',n:'견습 검'},tao:{id:'w0_tao',n:'견습 부채'}};
const BASE_WEAPON_ATK=1;

/* ---------- 스킬 분류와 발동 미니게임 (명세 6) ---------- */
const CATS={
 sub:{n:'보조 스킬',games:['memory','numseq']},
 main:{n:'주 스킬',games:['arith','pattern']},
 power:{n:'강화 스킬',games:['shapefit','tangram']},
 ult:{n:'필살기',games:['rulefind']}};
const CAT_ORDER=['sub','main','power','ult'];
const MAX_EQUIP=4;

/* ---------- 기본 스킬 16종 (명세 7~10) ----------
   dmg: 일반 피해 [최소,최대], crit: 크리티컬 피해 [최소,최대] (null = 크리티컬 없음)
   aoe: 적이 여러 명일 때 자동 광역
     {type:'pct', pct:{2:.6,3:.4}}  대상마다 일반/크리 피해의 비율
     {type:'split'}                 발생한 피해량을 대상 수로 나눔
   volley: 다단 화살 {shots:{1:[3],2:[2,2],3:[1,1,1]}, dmg3, crit3} (적 3명일 때 발당 피해·크리)
   rain:   화살 비 {arrows:[5,7], perExtra:1, hit:.7}
   status: {freeze:.5} 50% 확률 결빙
   fx: 기존 Phase 17 스킬 연출 (BPFX.SKILL[직업][d-1]) 번호와 크기 배율 */
const SKILLS=[
 // 마법사
 {id:'mage_missile',cls:'mage',cat:'sub',n:'매직 미사일',alias:'마법 화살',desc:'마법으로 만든 유도탄 발사',dmg:[1,3],crit:[5,5],fx:{d:1,s:1}},
 {id:'mage_fireball',cls:'mage',cat:'main',n:'파이어볼',desc:'손 위로 화염구를 모아 적에게 던진다',dmg:[3,5],crit:[8,8],aoe:{type:'pct',pct:{2:.6,3:.4}},fx:{d:5,s:1}},
 {id:'mage_bigfire',cls:'mage',cat:'power',n:'강화 파이어볼',desc:'파이어볼보다 1.5배 큰 화염구',dmg:[5,8],crit:[10,10],aoe:{type:'pct',pct:{2:.6,3:.4}},fx:{d:5,s:1.5}},
 {id:'mage_meteor',cls:'mage',cat:'ult',n:'메테오',desc:'하늘에서 화염 운석 낙하',dmg:[10,13],crit:[15,25],aoe:{type:'pct',pct:{2:.7,3:.5}},fx:{d:10,s:1}},
 // 궁수
 {id:'archer_shot',cls:'archer',cat:'sub',n:'기본 활 쏘기',desc:'화살 1발 발사',dmg:[2,5],crit:[6,6],fx:{d:1,s:1}},
 {id:'archer_triple',cls:'archer',cat:'main',n:'연속 활 3번 쏘기',desc:'화살을 연달아 쏜다',dmg:[3,5],crit:[6,6],
  volley:{shots:{1:[3],2:[2,2],3:[1,1,1]},dmg3:[4,5],crit3:[7,7]},fx:{d:6,s:1}},
 {id:'archer_rain',cls:'archer',cat:'power',n:'화살 비',desc:'하늘로 마법 화살을 쏘아 화살비를 내린다',dmg:[5,6],crit:[7,7],
  rain:{arrows:[5,7],perExtra:1,hit:.7},fx:{d:9,s:1}},
 {id:'archer_frozen',cls:'archer',cat:'ult',n:'프로즌 미사일',desc:'초대형 얼음 화살 발사',dmg:[10,15],crit:[17,20],status:{freeze:.5},fx:{d:5,s:1.6}},
 // 검사
 {id:'sword_slash',cls:'sword',cat:'sub',n:'기본 검 베기',desc:'검을 크게 휘둘러 벤다',dmg:[3,3],crit:null,fx:{d:1,s:1}},
 {id:'sword_x',cls:'sword',cat:'main',n:'연속 베기(X자)',desc:'X자로 두 번 벤다',dmg:[5,5],crit:null,fx:{d:3,s:1}},
 {id:'sword_earth',cls:'sword',cat:'power',n:'대지 가르기',desc:'검 장풍으로 대지를 가르는 공격',dmg:[7,7],crit:[12,12],aoe:{type:'split'},fx:{d:8,s:1}},
 {id:'sword_flash',cls:'sword',cat:'ult',n:'섬광검',desc:'빠른 속도로 일직선의 적을 베는 공격',dmg:[13,13],crit:[30,30],fx:{d:9,s:1}},
 // 도사
 {id:'tao_ki',cls:'tao',cat:'sub',n:'기공파',desc:'손바닥에서 약한 장풍 발사',dmg:[1,2],crit:[6,7],fx:{d:2,s:1}},
 {id:'tao_lotus',cls:'tao',cat:'main',n:'연꽃 손바닥',desc:'연꽃 형태의 기공 공격',dmg:[3,4],crit:[9,10],fx:{d:4,s:1}},
 {id:'tao_dragon',cls:'tao',cat:'power',n:'청룡부',desc:'강한 청룡 형상의 장풍 공격',dmg:[5,6],crit:[11,12],fx:{d:5,s:1}},
 {id:'tao_taiji',cls:'tao',cat:'ult',n:'태극권',desc:'태극 무늬 이펙트의 공격',dmg:[10,12],crit:[20,25],fx:{d:7,s:1}}];
const SKILL=Object.fromEntries(SKILLS.map(s=>[s.id,s]));
// 수치 미정 후속 스킬: 이름만 기록하고 게임에는 넣지 않는다
const LATER_SKILLS={sword:['용사의 일격'],tao:['백호참','뇌전부','천지개벽','봉황부']};

/* ---------- 모험가의 숲 몬스터 (명세 21) ----------
   art: 기존 그림(drawMon)에 넘길 모양. 레벨 6 이상 몬스터는 만들지 않는다 */
const MONSTERS={
 slime:{id:'slime',n:'슬라임',lv:1,hp:[15,20],atk:[3,3],exp:1,gold:[1,2],drop:null,
  art:{look:'slime',col:'#5fd36a',sz:1.05,box:75,atkType:'hop'}},
 goblin:{id:'goblin',n:'고블린',lv:1,hp:[15,20],atk:[4,4],exp:1,gold:[1,2],drop:null,
  art:{look:'goblin',col:'#7cc44a',sz:1,box:90,atkType:'lunge'}},
 skeleton:{id:'skeleton',n:'스켈레톤',lv:2,hp:[20,25],atk:[5,5],exp:2,gold:[3,4],drop:{p:.05,pool:[{lv:1,kind:'weapon'},{lv:1,kind:'armor'}]},
  art:{base:'skeleton',look:'skeletonSoldier',col:'#f2ead8',acc:[],sz:1,box:150,atkType:'lunge'}},
 golem:{id:'golem',n:'돌 골렘',lv:3,hp:[30,35],atk:[7,7],exp:3,gold:[5,7],drop:{p:.1,pool:[{lv:1,kind:'weapon'},{lv:1,kind:'armor'}]},
  art:{base:'golem',look:'rockGolem',col:'#9b8b7a',acc:[],sz:1,box:170,atkType:'slam'}},
 orc:{id:'orc',n:'오크',lv:4,hp:[30,35],atk:[7,10],exp:5,gold:[7,10],drop:{p:.1,pool:[{lv:2,kind:'weapon'},{lv:2,kind:'armor'}]},
  art:{look:'orc',col:'#5f8a4a',sz:1,box:170,atkType:'slam'}},
 goblinKing:{id:'goblinKing',n:'고블린 킹',lv:5,hp:[50,50],atk:[12,12],exp:7,gold:[10,15],boss:true,
  drop:{p:.1,pool:[{lv:2,kind:'weapon'},{lv:2,kind:'armor'},{lv:1,kind:'accessory'}]},
  art:{look:'goblinKing',col:'#6cb04a',sz:1.08,box:175,atkType:'slam',boss:true}}};
const MON_BY_LV=lv=>Object.values(MONSTERS).filter(m=>m.lv===lv);

/* ---------- 장비 슬롯 (명세 22) ---------- */
const EQUIP_SLOTS=[['weapon','무기'],['top','상의'],['bottom','하의'],['hat','모자'],['gloves','장갑'],['shoes','신발'],['ring','반지'],['necklace','목걸이']];
// 드롭 종류 → 들어갈 수 있는 슬롯 (장비 데이터가 정해지면 여기에 연결)
const DROP_KIND_SLOTS={weapon:['weapon'],armor:['top','bottom','hat','gloves','shoes'],accessory:['ring','necklace']};

/* ---------- 월드맵 (명세 3) ----------
   왕국은 맨 아래(y=0), 위쪽으로 장소를 놓는다. 이번에는 모험가의 숲만 */
const WORLD={kingdom:{id:'kingdom',n:'나의 왕국',x:.5,y:0},
 places:[{id:'forest',n:'모험가의 숲',kind:'field',x:.5,y:1,from:'kingdom',lv:[1,5]}]};

/* ---------- 사냥터 기본형 구성 (명세 3) ---------- */
const BASIC_PLAN=[
 {id:'first',n:'첫 전투',pick:[{lv:[1,1],n:1}]},
 {id:'middle',n:'중간 구간',pick:[{lv:[1,4],n:3}]},
 {id:'final',n:'마지막 전투',pick:[{fixed:'goblinKing'},{lv:[1,2],n:1}]}];

/* ---------- 미니게임 (명세 11~19) ---------- */
const GAMES={
 memory:{n:'기억력 카드',cat:'sub'},
 numseq:{n:'숫자 순서 기억하기',cat:'sub'},
 arith:{n:'덧셈·뺄셈',cat:'main'},
 pattern:{n:'다음 숫자 패턴 맞추기',cat:'main'},
 shapefit:{n:'도형 맞추기',cat:'power'},
 tangram:{n:'칠교놀이',cat:'power'},
 rulefind:{n:'규칙에 맞는 그림 찾기',cat:'ult'},
 balance:{n:'저울 맞추기',cat:null}};   // 연결할 스킬 분류 미정 (PENDING 12)
const GAME_ORDER=['memory','numseq','arith','pattern','shapefit','tangram','rulefind','balance'];

/* ---------- 확률 (명세 4) ---------- */
const ODDS={successCrit:.1,failWeak:.25};   // 성공: 일반 90% · 크리 10% / 실패: 공격 실패 75% · 약한 공격 25%

/* ---------- 아직 정해지지 않은 규칙 (명세 26) ----------
   값이 null인 것은 "정해지지 않음". 엔진은 null이면 임시 동작(provisional)을 쓰고 결과에 pending 번호를 붙인다.
   사용자가 정하면 여기 값만 바꾸면 된다. */
const RULES={
 defense:null,           // 1 방어 미니게임 방식 (null: 방어 없이 몬스터 공격력만큼 피해 = 임시)
 multiAttack:null,       // 2 다수 몬스터 공격 턴 (null: 살아 있는 몬스터가 1번씩 = 임시)
 catLimit:null,          // 3 분류별 장착 제한 (null: 제한 없음, 합계 4개만)
 gamePick:null,          // 4 같은 분류 안 미니게임 선택 (null: 둘 중 무작위 = 임시)
 ultLimit:null,          // 5 필살기 사용 제한 (null: 제한 없음)
 weakDamage:null,        // 6 약한 공격 피해량 (null: 피해 0으로 표시 = 임시)
 rainAoeHit:null,        // 7 화살 비 광역 적중률 (null: 70% 그대로 = 임시)
 multiCrit:null,         // 8 다단 공격 크리 판정 단위 'cast'|'hit' (null: 공격 1번에 1번 판정 = 임시)
 weaponUnit:null,        // 9 기본 무기 +1 적용 단위 'cast'|'hit'|'target' (null: 공격 1번에 1번 = 임시)
 rounding:null,          // 10 광역 소수점 'round'|'floor'|'ceil' (null: 반올림 = 임시)
 singleTarget:null,      // 11 광역 아닌 스킬 대상 선택 (null: 플레이어가 누른 몬스터, 기본은 맨 앞 = 임시)
 balanceCat:null,        // 12 저울 맞추기 스킬 분류 (null: 연결 안 함), balance 10세 이상 난이도 (없음)
 middleSpawn:null,       // 13 기본형 중간 3마리 'together'|'sequential' (null: 함께 등장 = 임시)
 explore:null,           // 14 탐험형 맵 크기·재생성·종료 (null: 임시 맵 9×7, 재생성 없음, 모두 잡거나 돌아가면 끝)
 hpCarry:null,           // 15 전투 사이 체력·왕국 회복 (null: 한 사냥 안에서는 이어지고, 왕국에서 출발할 때 가득 = 임시)
 levelUp:null,           // 16 레벨업 경험치·성장 (null: 경험치만 쌓고 레벨은 1)
 equipDefs:null,         // 17 장비 정의·드롭 지급 (null: 드롭은 '미정 장비 상자'로 기록만)
 kingdom:null,           // 18 왕국 건설 (null: 건설 없음)
 rulefindTime:null};     // 19 그림 찾기 제한 시간 (null: 제안값 15초 = 임시)
const PROVISIONAL={rulefindMs:15000,exploreW:9,exploreH:7,exploreMonsters:6};

/* 사용자 확인이 필요한 19개 (명세 26 순서 그대로) */
const PENDING=[
 [1,'방어 미니게임 방식','defense'],[2,'다수 몬스터의 공격 턴 처리','multiAttack'],[3,'스킬 분류별 장착 제한','catLimit'],
 [4,'같은 분류 내 미니게임 선택 방식','gamePick'],[5,'필살기 사용 제한 여부','ultLimit'],[6,'미니게임 실패 후 약한 공격 피해량','weakDamage'],
 [7,'화살 비 광역 공격 적중률','rainAoeHit'],[8,'다단 공격 크리티컬 판정 단위','multiCrit'],[9,'기본 무기 공격력 +1 적용 단위','weaponUnit'],
 [10,'광역 공격 소수점 피해 처리','rounding'],[11,'광역이 아닌 스킬의 대상 선택 방식','singleTarget'],[12,'저울 맞추기 스킬 분류 및 10세 이상 난이도','balanceCat'],
 [13,'기본형 중간 몬스터 3마리의 등장 방식','middleSpawn'],[14,'탐험형 맵 및 몬스터 재생성·종료 조건','explore'],[15,'전투 간 체력 및 왕국 복귀 후 회복','hpCarry'],
 [16,'레벨업에 필요한 경험치와 성장 수치','levelUp'],[17,'기본 무기 외 장비 정의 및 실제 드롭 지급 방식','equipDefs'],[18,'왕국 건설 세부 규칙','kingdom'],
 [19,'그림 찾기 미니게임 제한 시간','rulefindTime']];

const API={CLASSES,CLASS_ORDER,BASE_WEAPON,BASE_WEAPON_ATK,CATS,CAT_ORDER,MAX_EQUIP,SKILLS,SKILL,LATER_SKILLS,MONSTERS,MON_BY_LV,
 EQUIP_SLOTS,DROP_KIND_SLOTS,WORLD,BASIC_PLAN,GAMES,GAME_ORDER,ODDS,RULES,PROVISIONAL,PENDING};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else (root.BP2=root.BP2||{}).DATA=API;
})(typeof window!=='undefined'?window:globalThis);
