/* 두뇌 RPG 리뉴얼 (Phase 25·26) · 확정 데이터
   - 이 파일의 숫자는 모두 사용자 명세(Phase 25·26)에 적힌 값이다. 명세에 없는 값은 넣지 않는다.
   - 전투 규칙(확률·배율·방어·회복)과 미정 19개는 rpg2/rules.js 에 있다.
   - 기존 Phase 19 직업 능력치·장비·스킬 숫자는 가져오지 않는다 (그림·연출만 재사용). */
(function(root){
'use strict';
const RU=(typeof module!=='undefined'&&module.exports)?require('./rules.js'):root.BP2.RULES;

/* ---------- 직업 4종 (Phase 26 명세 5) ----------
   기본 MP 는 미정(1) → rules.js UNDECIDED.classMp */
// cls 아이디는 기존 그림·연출(drawHero, BPFX.SKILL)과 같은 이름을 쓴다
const CLASSES={
 mage:{id:'mage',n:'마법사',en:'Wizard',hp:45,range:'ranged',col:'#7b5cff'},
 archer:{id:'archer',n:'궁수',en:'Archer',hp:45,range:'ranged',col:'#16a463'},
 sword:{id:'sword',n:'검사',hp:50,range:'melee',col:'#e5484d'},
 tao:{id:'tao',n:'도사',hp:50,range:'melee',col:'#00b5ad'}};
const RANGE_N={ranged:'원거리',melee:'근거리'};
const CLASS_ORDER=['mage','archer','sword','tao'];
// 기본 무기: 직업별, 옵션은 공격력 +1 (명세 5·22)
const BASE_WEAPON={mage:{id:'w0_mage',n:'견습 지팡이'},archer:{id:'w0_archer',n:'견습 활'},sword:{id:'w0_sword',n:'견습 검'},tao:{id:'w0_tao',n:'견습 부채'}};
const BASE_WEAPON_ATK=1;

/* ---------- 스킬 분류와 발동 미니게임 (Phase 26 명세 6·17) ---------- */
const CN={sub:'보조 스킬',main:'주 스킬',power:'강화 스킬',ult:'필살기'};
const CATS=Object.fromEntries(Object.keys(CN).map(k=>[k,{n:CN[k],games:RU.CONFIRMED.games[k].slice(),mana:k!=='sub'}]));
const CAT_ORDER=['sub','main','power','ult'];
const MAX_EQUIP=RU.CONFIRMED.maxEquip;

/* ---------- 기본 스킬 16종 (명세 7~10) ----------
   dmg: 일반 피해 [최소,최대], crit: 크리티컬 피해 [최소,최대] (null = 크리티컬 없음)
   aoe: 적이 여러 명일 때 자동 광역
     {type:'pct', pct:{2:.6,3:.4}}  대상마다 일반/크리 피해의 비율
     {type:'split'}                 발생한 피해량을 대상 수로 나눔
   volley: 다단 화살 {shots:{1:[3],2:[2,2],3:[1,1,1]}, dmg3, crit3} (적 3명일 때 발당 피해·크리)
   rain:   화살 비 (화살 수·적중률은 rules.js CONFIRMED.rain, 몬스터 수별)
   wmult:  무기 공격력 배율 (없으면 분류 배율 rules.js CONFIRMED.weaponMult)
   status: {freeze:.5} 50% 확률 결빙
   fx: 기존 Phase 17 스킬 연출 (BPFX.SKILL[직업][d-1]) 번호와 크기 배율 */
const SKILLS=[
 // 마법사
 {id:'mage_missile',cls:'mage',cat:'sub',n:'매직 미사일',alias:'마법 화살',desc:'마법으로 만든 유도탄 발사',dmg:[2,4],crit:[5,5],fx:{d:1,s:1}},
 {id:'mage_fireball',cls:'mage',cat:'main',n:'파이어볼',desc:'손 위로 화염구를 모아 적에게 던진다',dmg:[3,5],crit:[8,8],aoe:{type:'pct',pct:{2:.6,3:.4}},fx:{d:5,s:1}},
 {id:'mage_bigfire',cls:'mage',cat:'power',n:'강화 파이어볼',desc:'파이어볼보다 1.5배 큰 화염구',dmg:[5,8],crit:[10,10],aoe:{type:'pct',pct:{2:.6,3:.4}},fx:{d:5,s:1.5}},
 {id:'mage_meteor',cls:'mage',cat:'ult',n:'메테오',desc:'하늘에서 화염 운석 낙하',dmg:[10,13],crit:[15,25],aoe:{type:'pct',pct:{2:.7,3:.5}},fx:{d:10,s:1}},
 // 궁수
 {id:'archer_shot',cls:'archer',cat:'sub',n:'기본 활 쏘기',desc:'화살 1발 발사',dmg:[2,5],crit:[6,6],fx:{d:1,s:1}},
 {id:'archer_triple',cls:'archer',cat:'main',n:'연속 활 3번 쏘기',desc:'화살을 연달아 쏜다',dmg:[3,5],crit:[6,6],
  volley:{shots:{1:[3],2:[2,2],3:[1,1,1]},dmg3:[4,5],crit3:[7,7]},wmult:.4,fx:{d:6,s:1}},
 {id:'archer_rain',cls:'archer',cat:'power',n:'화살 비',desc:'하늘로 마법 화살을 쏘아 화살비를 내린다',dmg:[5,6],crit:[7,7],
  rain:true,wmult:.25,fx:{d:9,s:1}},
 {id:'archer_frozen',cls:'archer',cat:'ult',n:'프로즌 미사일',desc:'초대형 얼음 화살 발사',dmg:[10,15],crit:[17,20],status:{freeze:RU.CONFIRMED.freeze.p},fx:{d:5,s:1.6}},
 // 검사
 {id:'sword_slash',cls:'sword',cat:'sub',n:'기본 검 베기',desc:'검을 크게 휘둘러 벤다',dmg:[3,3],crit:null,fx:{d:1,s:1}},
 {id:'sword_x',cls:'sword',cat:'main',n:'연속 베기(X자)',desc:'X자로 두 번 벤다',dmg:[5,5],crit:null,fx:{d:3,s:1}},
 {id:'sword_earth',cls:'sword',cat:'power',n:'대지 가르기',desc:'검 장풍으로 대지를 가르는 공격',dmg:[7,7],crit:[12,12],aoe:{type:'split'},fx:{d:8,s:1}},
 {id:'sword_flash',cls:'sword',cat:'ult',n:'섬광검',desc:'빠른 속도로 일직선의 적을 베는 공격',dmg:[13,13],crit:[30,30],fx:{d:9,s:1}},
 // 도사
 {id:'tao_ki',cls:'tao',cat:'sub',n:'기공파',desc:'손바닥에서 약한 장풍 발사',dmg:[2,3],crit:[6,7],fx:{d:2,s:1}},
 {id:'tao_lotus',cls:'tao',cat:'main',n:'연꽃 손바닥',desc:'연꽃 형태의 기공 공격',dmg:[3,4],crit:[9,10],fx:{d:4,s:1}},
 {id:'tao_dragon',cls:'tao',cat:'power',n:'청룡부',desc:'강한 청룡 형상의 장풍 공격',dmg:[5,6],crit:[11,12],fx:{d:5,s:1}},
 {id:'tao_taiji',cls:'tao',cat:'ult',n:'태극권',desc:'태극 무늬 이펙트의 공격',dmg:[10,12],crit:[20,25],fx:{d:7,s:1}}];
const SKILL=Object.fromEntries(SKILLS.map(s=>[s.id,s]));
// 수치 미정 후속 스킬: 이름만 기록하고 게임에는 넣지 않는다
const LATER_SKILLS={sword:['용사의 일격'],tao:['백호참','뇌전부','천지개벽','봉황부']};

/* ---------- 모험가의 숲 몬스터 (명세 21, Phase 28.7-2 사용자 확정 수치 2026-12-10) ----------
   art: 기존 그림(drawMon)에 넘길 모양. 레벨 6 이상 몬스터는 만들지 않는다 */
const MONSTERS={
 slime:{id:'slime',n:'슬라임',lv:1,hp:[8,10],atk:[2,2],exp:12,gold:[1,2],drop:null,
  art:{look:'slime',col:'#5fd36a',sz:1.05,box:75,atkType:'hop'}},
 goblin:{id:'goblin',n:'고블린',lv:1,hp:[9,12],atk:[2,3],exp:14,gold:[1,2],drop:null,
  art:{look:'goblin',col:'#7cc44a',sz:1,box:90,atkType:'lunge'}},
 skeleton:{id:'skeleton',n:'스켈레톤',lv:2,hp:[12,15],atk:[3,3],exp:18,gold:[3,4],drop:{p:.05,pool:[{lv:1,kind:'weapon'},{lv:1,kind:'armor'}]},
  art:{base:'skeleton',look:'skeletonSoldier',col:'#f2ead8',acc:[],sz:1,box:150,atkType:'lunge'}},
 golem:{id:'golem',n:'돌 골렘',lv:3,hp:[16,20],atk:[4,4],exp:24,gold:[5,7],drop:{p:.1,pool:[{lv:1,kind:'weapon'},{lv:1,kind:'armor'}]},
  art:{base:'golem',look:'rockGolem',col:'#9b8b7a',acc:[],sz:1,box:170,atkType:'slam'}},
 orc:{id:'orc',n:'오크',lv:4,hp:[22,28],atk:[5,7],exp:30,gold:[7,10],drop:{p:.1,pool:[{lv:2,kind:'weapon'},{lv:2,kind:'armor'}]},
  art:{look:'orc',col:'#5f8a4a',sz:1,box:170,atkType:'slam'}},
 goblinKing:{id:'goblinKing',n:'고블린 킹',lv:5,hp:[22,26],atk:[5,6],exp:45,gold:[10,15],boss:true,
  drop:{p:.1,pool:[{lv:2,kind:'weapon'},{lv:2,kind:'armor'},{lv:1,kind:'accessory'}]},
  art:{look:'goblinKing',col:'#6cb04a',sz:1.08,box:175,atkType:'slam',boss:true}}};
const MON_BY_LV=lv=>Object.values(MONSTERS).filter(m=>m.lv===lv);

/* ---------- Phase 28.7-2 전투 규칙 버전 (rv) ----------
   rv 2 = 지금 규칙 (위 몬스터·스킬 수치, 스킬 공격력·MP 레벨 성장, 스킬 드롭).
   rv 1 = Phase 28.7-1 까지의 규칙. 업데이트 전에 시작한 진행 중 전투(전투 기록에 rv 없음)는 시작 당시 규칙으로 끝까지 한다:
          몬스터 공격력·처치 경험치(골드·장비 드롭 확률은 같음), 매직 미사일 1~3·기공파 1~2, 레벨 성장 없음(×1), MP 기본값.
   몬스터 HP 는 전투 기록에 저장된 값을 그대로 쓴다 (다시 만들지 않음) */
const RULE_VERSION=2;
const R1=Object.freeze({monsters:Object.freeze({slime:{atk:[3,3],exp:1},goblin:{atk:[4,4],exp:1},skeleton:{atk:[5,5],exp:2},golem:{atk:[7,7],exp:3},orc:{atk:[7,10],exp:5},goblinKing:{atk:[12,12],exp:7}}),
 skillDmg:Object.freeze({mage_missile:[1,3],tao_ki:[1,2]})});
const rvOf=v=>v===RULE_VERSION?RULE_VERSION:Number.isInteger(v)&&v>RULE_VERSION?v:1;
/* 규칙 버전별 몬스터 공격력·경험치, 스킬 일반 피해 범위 */
function monStat(id,rv){const m=MONSTERS[id];if(!m)return null;if(rv===1&&R1.monsters[id])return Object.assign({},m,R1.monsters[id]);return m}
function skillOf(id,rv){const s=SKILL[id];if(!s)return null;if(rv===1&&R1.skillDmg[id])return Object.assign({},s,{dmg:R1.skillDmg[id]});return s}

/* ---------- Phase 28.7-2 스킬 획득 (사용자 확정 2026-12-10) ----------
   몬스터별 드롭 분류·확률. 대상 스킬 = 지금 직업의 그 분류 스킬 (다른 직업 스킬 없음, 장비 80:20 규칙 적용 안 함).
   스켈레톤: 지금 직업의 메인 스킬이 없으면 처치 기록과 관계없이 확정 (2026-12-10 확정), 있으면 30% 판정(이미 가짐). 이미 가진 스킬은 다시 주지 않고 다른 보상으로 바꾸지 않는다 */
const SKILL_DROP=Object.freeze({slime:null,goblin:null,skeleton:Object.freeze({cat:'main',p:.3,first:true}),golem:Object.freeze({cat:'power',p:.15}),orc:Object.freeze({cat:'power',p:.2}),goblinKing:Object.freeze({cat:'ult',p:.25})});
const dropSkillOf=(cls,cat)=>SKILLS.find(s=>s.cls===cls&&s.cat===cat)||null;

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
 {id:'second',n:'두 번째 전투',pick:[{fixed:'skeleton'}]},
 {id:'third',n:'세 번째 전투',pick:[{fixed:'golem'}]},
 {id:'fourth',n:'네 번째 전투',pick:[{fixed:'skeleton',n:2}]},
 {id:'final',n:'마지막 전투',pick:[{fixed:'goblinKing'},{lv:[1,2],n:1}]}];

/* ---------- 미니게임 (Phase 26 명세 17·18) ---------- */
const GAMES={
 memory:{n:'기억력 카드',cat:'sub'},
 numseq:{n:'숫자 순서 기억하기',cat:'sub'},
 arith:{n:'덧셈·뺄셈',cat:'main'},
 pattern:{n:'다음 숫자 패턴 맞추기',cat:'main'},
 balance:{n:'저울 맞추기',cat:'main'},     // Phase 26: 주 스킬 미니게임으로 편입
 shapefit:{n:'도형 맞추기',cat:'power'},
 tangram:{n:'칠교놀이',cat:'power'},
 rulefind:{n:'규칙에 맞는 그림 찾기',cat:'ult'}};
const GAME_ORDER=['memory','numseq','arith','pattern','balance','shapefit','tangram','rulefind'];

/* ---------- 확률 (Phase 26 명세 9) ---------- */
const ODDS={successCrit:RU.CONFIRMED.crit,failWeak:RU.CONFIRMED.failWeak};   // 성공: 크리 10% / 실패: 불발 75% · 약한 공격 25%
/* Phase 27: 확정된 탐험 규칙. 배회 시간·거리와 화면 크기는 초기 구현값으로 조정 가능. */
const EXPLORE={w:20,h:20,counts:{slime:4,goblin:4,skeleton:3,golem:2,orc:2},respawnMs:60000,wanderMs:2000,wanderRadius:2,cellPx:40};
const PENDING=RU.PENDING;

const API={CLASSES,CLASS_ORDER,BASE_WEAPON,BASE_WEAPON_ATK,CATS,CAT_ORDER,MAX_EQUIP,SKILLS,SKILL,LATER_SKILLS,MONSTERS,MON_BY_LV,RULE_VERSION,R1,rvOf,monStat,skillOf,SKILL_DROP,dropSkillOf,
 EQUIP_SLOTS,DROP_KIND_SLOTS,WORLD,BASIC_PLAN,GAMES,GAME_ORDER,ODDS,EXPLORE,PENDING,RANGE_N};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else (root.BP2=root.BP2||{}).DATA=API;
})(typeof window!=='undefined'?window:globalThis);
