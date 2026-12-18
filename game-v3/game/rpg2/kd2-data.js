/* 두뇌 RPG · 통합 개선 v2.0 — 왕국 건설 마스터 (BP2.KD2_DATA)
   지시서 v2.0 PHASE 01~04 의 표를 그대로 옮긴 시험 초기값이다 (운영 확정 아님, status:'trial').
   - 건물 16종 (건설 15 + 왕궁 레벨에 따라 자동으로 자라는 담장 1). 연금술·여관 건물 없음.
   - 비용 표: 왕궁·대장간·방어구 제작소·광산은 지시서 표 값. 나머지는 광산 표 × 배수(소수점 올림).
   - 시간 단위는 분. 엔진(kd2.js)은 ms 로 바꿔 쓴다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const F=Object.freeze;
const VERSION='kd2-trial-1';

/* 레벨 1~10 비용 행: [골드, 목재, 석재, 일반 광물, 분] (인덱스 0 = Lv1) */
const PALACE_COST=F([[0,0,0,0,0],[200,20,10,0,1],[600,50,30,0,3],[1000,100,60,0,5],[1600,180,120,0,10],[2500,300,200,0,15],[4000,500,350,0,20],[6000,800,600,0,30],[9000,1200,900,0,45],[13500,1800,1400,0,60]].map(F));
const SMITH_COST=F([[150,10,5,0,1],[250,20,10,10,2],[450,40,20,20,4],[700,65,35,35,6],[1050,100,60,55,10],[1500,150,100,80,15],[2200,220,150,120,20],[3200,320,220,180,25],[4500,450,320,260,35],[6500,650,450,400,45]].map(F));
const ARMORY_COST=F([[120,10,5,5,1],[220,15,10,10,2],[400,30,20,20,3],[600,50,30,30,5],[900,80,50,50,8],[1300,120,80,70,12],[1900,180,120,100,16],[2800,260,180,150,22],[4000,380,260,220,30],[5800,550,380,350,40]].map(F));
const MINE_COST=F([[100,10,15,0,1],[180,15,25,0,2],[300,25,40,10,3],[450,40,60,15,5],[650,60,90,25,8],[900,90,130,40,12],[1300,130,190,60,16],[1800,190,270,90,20],[2500,270,380,130,25],[3500,380,550,180,35]].map(F));
/* 4.8 기타 건물: 광산 표 × [골드, 자원, 시간] 배수 */
const MULT=F({sawmill:[0.8,0.8,0.8],quarry:[0.9,0.9,0.9],farm:[0.8,0.8,0.8],warehouse:[1.0,1.2,1.0],barracks:[0.5,0.5,0.6],training:[1.2,1.0,1.0],
 market:[1.0,0.9,1.0],library:[0.8,0.8,0.8],enchant:[1.5,1.3,1.3],guild:[1.2,1.0,1.0],petcare:[1.2,1.0,1.0]});
/* 부동소수 오차로 정수가 한 칸 올라가지 않게 (예: 0.9 × 100 = 90.00000000000001) */
const ceil=x=>Math.ceil(Math.round(x*1e6)/1e6);
function scaledRow(row,m){return F([ceil(row[0]*m[0]),ceil(row[1]*m[1]),ceil(row[2]*m[1]),ceil(row[3]*m[1]),ceil(row[4]*m[2])])}

/* 1.1 건물 표. unlock = 해금 왕궁 레벨, max = 최대 수량, story = 추가 해금 조건(스토리 플래그) */
const BUILDINGS=F([
 F({id:'palace',n:'왕궁',ic:'🏰',max:1,unlock:1,fn:'건물 해금, 왕국 성장'}),
 F({id:'smith',n:'대장간',ic:'⚒️',max:1,unlock:1,fn:'무기 자동 생산, 제작, 분해'}),
 F({id:'armory',n:'방어구 제작소',ic:'🛡️',max:1,unlock:3,fn:'방어구 자동 생산, 제작, 분해'}),
 F({id:'mine',n:'광산',ic:'⛏️',max:1,unlock:2,story:'ch10',fn:'일반·희귀 광물 생산 및 가공'}),
 F({id:'sawmill',n:'제재소',ic:'🪵',max:1,unlock:2,fn:'목재 생산'}),
 F({id:'quarry',n:'채석장',ic:'🪨',max:1,unlock:2,fn:'석재 생산'}),
 F({id:'farm',n:'농장',ic:'🌾',max:1,unlock:1,fn:'식량 생산'}),
 F({id:'warehouse',n:'창고',ic:'📦',max:1,unlock:1,fn:'자원 보관'}),
 F({id:'barracks',n:'병영',ic:'⛺',max:10,unlock:1,fn:'인구 및 병력 충원'}),
 F({id:'training',n:'훈련소',ic:'🎯',max:1,unlock:3,fn:'병종 해금 및 병력 강화'}),
 F({id:'wall',n:'담장',ic:'🧱',max:1,unlock:1,auto:true,fn:'왕국 방어 (왕궁 레벨에 따라 자동 성장)'}),
 F({id:'market',n:'시장',ic:'🏪',max:1,unlock:1,fn:'골드 생산, 물품 거래'}),
 F({id:'library',n:'도서관',ic:'📚',max:1,unlock:4,fn:'미니게임 연습, 시험 복습'}),
 F({id:'enchant',n:'마법 강화소',ic:'🔮',max:1,unlock:4,fn:'장비 강화, 재료 합성'}),
 F({id:'guild',n:'모험가 길드',ic:'🧭',max:1,unlock:5,fn:'모험가 파견'}),
 F({id:'petcare',n:'펫 육성소',ic:'🐣',max:1,unlock:6,fn:'펫 부화, 먹이, 성장'})]);
const MAX_LV=10;
const byId=id=>BUILDINGS.find(b=>b.id===id)||null;
/* 레벨 lv(1~10) 로 올리는 비용 {gold,wood,stone,ore,min} */
function costOf(id,lv){if(!(lv>=1&&lv<=MAX_LV))return null;let row;
 if(id==='palace')row=PALACE_COST[lv-1];else if(id==='smith')row=SMITH_COST[lv-1];else if(id==='armory')row=ARMORY_COST[lv-1];else if(id==='mine')row=MINE_COST[lv-1];
 else if(id==='wall')return F({gold:0,wood:0,stone:0,ore:0,min:0});else if(MULT[id])row=scaledRow(MINE_COST[lv-1],MULT[id]);else return null;
 return F({gold:row[0],wood:row[1],stone:row[2],ore:row[3],min:row[4]})}

/* 1.2 왕궁 성장 시점 (스토리 연동). ticket = 그 시점 보상이 '왕궁 승급권'(비용·시간 없이 1단계) */
const PALACE_GATES=F([F({lv:1,need:null,txt:'게임 시작'}),F({lv:2,need:'ch4',txt:'CH04 완료'}),F({lv:3,need:'ch7',txt:'CH07 독립권 획득',ticket:true}),F({lv:4,need:'ch9',txt:'CH09 완료',ticket:true}),
 F({lv:5,need:'ch17',txt:'CH17 연합군 합류',ticket:true}),F({lv:6,need:'ch25',txt:'CH25 완료 (EP1 최종)'}),F({lv:7,need:'ep2',txt:'EP2 완료'}),F({lv:8,need:'ep3',txt:'EP3 완료'}),F({lv:9,need:'ep4',txt:'EP4 완료'}),F({lv:10,need:'ep5',txt:'EP5 완료'})]);
const BUILD_SLOTS=lv=>lv>=7?3:lv>=4?2:1;
/* 4.1 병영: 왕궁 레벨 = 최대 병영 수 (지시서 표 'Lv'를 왕궁 레벨로 읽음 — 보고서 해석 기록), 병영당 병력 = 병영 레벨 × 10 */
const BARRACKS_MAX=lv=>Math.max(1,Math.min(10,lv|0));
const TROOPS_PER=lv=>(lv|0)*10;
const RECRUIT=F({foodPer:2,everyMin:30});
/* 4.2 훈련소·담장 */
const TRAINING=F(['보병','보병 강화','궁병','보병·궁병 강화','마법병','전체 병력 강화','기사','상급 병력 강화','정예 병력 강화','최고 단계 병력']);
const WALL_DEF=F([50,100,200,350,550,800,1200,1700,2400,3500]);
const WALL_CUT=F([2,4,6,8,10,12,14,16,18,20]);
const WALL_LOOK=lv=>lv>=9?'높은 성벽':lv>=7?'성벽':lv>=5?'강철 울타리':lv>=3?'나무 울타리':'기본 울타리';
/* 4.3 시장 */
const MARKET_SLOTS=F([4,5,6,7,8,9,10,12,14,16]);
const MARKET_UNLOCK=F(['기본 HP·MP 물약, 일반 장비','일반 제작 재료','일반 장비·재료 확대','중급 물약','희귀 장비','희귀 제작 재료','상급 물약','희귀 강화 재료','제한적 영웅 장비','최고 등급 물약 및 특수 상품']);

/* 3.2 시간당 생산 [일반 광물, 희귀 광물, 목재, 석재, 식량, 골드] */
const PROD=F([[8,0,12,10,20,5],[12,0,18,15,30,8],[16,1,25,22,45,12],[20,1,35,30,60,18],[25,2,45,40,80,25],[30,2,60,50,100,35],[36,3,75,65,130,45],[42,4,90,80,160,60],[50,5,110,100,200,80],[60,6,140,120,250,100]].map(F));
/* 생산 건물 → 자원 */
const PRODUCERS=F({mine:F(['ore','rare']),sawmill:F(['wood']),quarry:F(['stone']),farm:F(['food']),market:F(['gold'])});
const PROD_COL=F({ore:0,rare:1,wood:2,stone:3,food:4,gold:5});
const PROD_HOURS_CAP=12;
const MINE_RARE_LV=3,MINE_PROCESS_LV=5;
const PROCESS=F({ore:20,gold:50,min:1,maxN:20});
/* 3.4 창고 한도 [일반 광물, 희귀 광물, 목재, 석재, 식량]. 창고가 아직 없으면(0) Lv1 한도 (자원 교착 방지, 시험 해석) */
const STORAGE=F([[150,15,150,150,150],[350,35,350,350,350],[600,60,600,600,600],[1000,100,1000,1000,1000],[1500,150,1500,1500,1500],[2200,220,2200,2200,2200],[3200,320,3200,3200,3200],[4500,450,4500,4500,4500],[6500,650,6500,6500,6500],[9000,900,9000,9000,9000]].map(F));
const STORE_COL=F({ore:0,rare:1,wood:2,stone:3,food:4});
const RES=F(['ore','rare','wood','stone','food']);                       // 창고 한도가 있는 자원
const MATS=F(['hero','boss']);                                          // 영웅 재료·전설 보스 재료 (창고 한도 미지정 — 사냥·보스로만)
const RES_UI=F({ore:F({n:'일반 광물',ic:'🪨'}),rare:F({n:'희귀 광물',ic:'💎'}),wood:F({n:'목재',ic:'🪵'}),stone:F({n:'석재',ic:'🧱'}),food:F({n:'식량',ic:'🌾'}),gold:F({n:'골드',ic:'💰'}),hero:F({n:'영웅 재료',ic:'🟣'}),boss:F({n:'전설 보스 재료',ic:'🔥'})});
/* 초기 지급 (자원 교착 방지): 왕궁 Lv2(목 20·석 10), 대장간 Lv1(목 10·석 5)·Lv2(광물 10), 농장·창고·병영·시장 Lv1 */
const START=F({wood:120,stone:90,ore:30,rare:0,food:60,hero:0,boss:0});
/* 대기 보상(창고 초과분) 상한: 자원별 창고 한도의 50% — 무한 보관 금지 */
const OVERFLOW_PCT=0.5;

/* 3.5 장비 가방: 왕궁 레벨별 칸 (기본 100, 최대 200). 착용 장비 포함 */
const BAG_CAP=F([100,110,120,130,140,150,160,170,185,200]);

/* 2.2 자동 생산 시간(분)·일일 상한 */
const AUTO=F({smith:F({min:F([120,110,100,90,80,70,60,50,45,40]),cap:F([2,2,2,3,3,3,4,4,4,5])}),armory:F({min:F([100,90,80,70,60,55,50,45,40,35]),cap:F([2,2,3,3,3,4,4,4,5,5])})});
/* 2.3 등급 확률 [일반, 희귀, 영웅, 전설] % */
const GRADE_P=F([[100,0,0,0],[100,0,0,0],[95,5,0,0],[85,15,0,0],[75,23,2,0],[60,35,5,0],[0,95,5,0],[0,90,10,0],[0,85,15,0],[0,79,20,1]].map(F));
const GRADES=F(['common','rare','epic','legendary']);
const GRADE_MIN_LV=F({common:1,rare:6,epic:11,legendary:16});
const ITEM_MAX_LV=50;
/* 2.4 방어구 부위 해금 */
const ARMOR_SLOTS=F([F(['top','bottom']),F(['top','bottom','hat']),F(['top','bottom','hat','shoes']),F(['top','bottom','hat','shoes','gloves'])]);
const armorSlotsAt=lv=>lv<1?F([]):ARMOR_SLOTS[Math.min(lv,4)-1];
/* 2.5 직접 제작 */
const CRAFT=F({common:F({bld:2,plv:1,wMin:3,aMin:3}),rare:F({bld:6,plv:6,wMin:10,aMin:8}),epic:F({bld:8,plv:11,wMin:20,aMin:15}),legendary:F({bld:10,plv:16,wMin:40,aMin:30})});
/* Lv20 기준 재료 [골드, 일반 광물, 희귀 광물, 영웅 재료, 전설 보스 재료]. 골드·일반 광물은 장비 레벨 비례(올림), 나머지 고정 */
const CRAFT_MAT=F({weapon:F({common:F([100,10,0,0,0]),rare:F([300,25,5,0,0]),epic:F([800,40,15,3,0]),legendary:F([2000,60,30,10,3])}),
 armor:F({common:F([80,8,0,0,0]),rare:F([240,20,4,0,0]),epic:F([640,32,12,3,0]),legendary:F([1600,48,24,8,3])})});
/* 2.6 분해 [일반 광물 범위, 희귀 광물 범위, 영웅 재료 범위] */
const DISMANTLE=F({weapon:F({common:F([[1,3],[0,0],[0,0]]),rare:F([[3,5],[1,1],[0,0]]),epic:F([[5,8],[2,3],[1,1]]),legendary:F([[8,12],[4,5],[2,3]])}),
 armor:F({common:F([[1,2],[0,0],[0,0]]),rare:F([[2,4],[1,1],[0,0]]),epic:F([[4,6],[2,2],[1,1]]),legendary:F([[6,10],[3,4],[2,2]])})});

/* 7장 방어전 실패 시 파손·수리 */
const REPAIR=F({pct:0.10,minMin:1,maxMin:5,minBroken:1,maxBroken:2,exempt:F(['palace','warehouse','wall'])});
/* 4.6 모험가 길드: 레벨별 동시 파견 수와 지역 (시험 초기값) */
const GUILD=F({slots:lv=>lv>=8?3:lv>=4?2:lv>=1?1:0,
 areas:F([F({id:'g1',n:'새벽골 주변 순찰',lv:1,min:30,gold:[20,40],mat:F({wood:[5,10],stone:[3,8]})}),F({id:'g2',n:'잿빛 숲 채집',lv:3,min:60,gold:[40,80],mat:F({wood:[15,25],food:[10,20]})}),
  F({id:'g3',n:'붉은 바위 탐사',lv:5,min:90,gold:[70,120],mat:F({stone:[20,30],ore:[10,15]})}),F({id:'g4',n:'용암 광산 수색',lv:7,min:120,gold:[100,160],mat:F({ore:[15,25],rare:[1,2]})}),
  F({id:'g5',n:'검은 성채 정찰',lv:9,min:180,gold:[150,240],mat:F({ore:[20,30],rare:[2,3],hero:[0,1]})})])});
/* 4.7 펫 육성소: 먹이 생산(시간당)·보관 한도 */
const PET=F({foodPerHour:lv=>lv>0?2+lv:0,cap:lv=>lv>0?12*(2+lv):0,feedCost:3});

const API={VERSION,BUILDINGS,MAX_LV,byId,costOf,PALACE_GATES,BUILD_SLOTS,BARRACKS_MAX,TROOPS_PER,RECRUIT,TRAINING,WALL_DEF,WALL_CUT,WALL_LOOK,MARKET_SLOTS,MARKET_UNLOCK,
 PROD,PRODUCERS,PROD_COL,PROD_HOURS_CAP,MINE_RARE_LV,MINE_PROCESS_LV,PROCESS,STORAGE,STORE_COL,RES,MATS,RES_UI,START,OVERFLOW_PCT,BAG_CAP,
 AUTO,GRADE_P,GRADES,GRADE_MIN_LV,ITEM_MAX_LV,armorSlotsAt,CRAFT,CRAFT_MAT,DISMANTLE,REPAIR,GUILD,PET,MULT,MINE_COST,PALACE_COST,SMITH_COST,ARMORY_COST};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).KD2_DATA=API;
})(typeof window!=='undefined'?window:globalThis);
