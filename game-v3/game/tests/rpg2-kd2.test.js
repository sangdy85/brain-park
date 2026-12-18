/* 통합 개선 v2.0 · 왕국 엔진 검사 (PHASE 01~04·07·13.5): node tests/rpg2-kd2.test.js */
'use strict';
process.env.TZ=process.env.TZ||'Asia/Seoul';
const assert=require('assert');
const K=require('../rpg2/kd2-data.js'),KD=require('../rpg2/kd2.js');
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++};const eq=(a,b,m)=>{assert.deepStrictEqual(a,b,m);n++};
const M=60000,H=3600000;
const T0=new Date(2026,11,14,9,0,0).getTime();
const sum=(rows,i)=>rows.reduce((a,r)=>a+r[i],0);

/* 1. 표 합계가 지시서와 같다 */
eq([sum(K.PALACE_COST,0),sum(K.PALACE_COST,1),sum(K.PALACE_COST,2),sum(K.PALACE_COST,4)],[38400,4950,3670,189],'왕궁 합계');
eq([sum(K.SMITH_COST,0),sum(K.SMITH_COST,1),sum(K.SMITH_COST,2),sum(K.SMITH_COST,3),sum(K.SMITH_COST,4)],[20500,2025,1370,1160,163],'대장간 합계');
eq([sum(K.ARMORY_COST,0),sum(K.ARMORY_COST,1),sum(K.ARMORY_COST,2),sum(K.ARMORY_COST,3),sum(K.ARMORY_COST,4)],[18040,1675,1135,1005,139],'방어구 합계');
eq([sum(K.MINE_COST,0),sum(K.MINE_COST,1),sum(K.MINE_COST,2),sum(K.MINE_COST,3),sum(K.MINE_COST,4)],[11680,1210,1750,550,127],'광산 합계');
eq(K.BUILDINGS.length,16,'건물 16종');ok(!K.BUILDINGS.some(b=>/연금|여관/.test(b.n)),'연금술·여관 없음');
eq(K.costOf('quarry',1),{gold:90,wood:9,stone:14,ore:0,min:1},'채석장 = 광산 × 0.9 올림');
eq(K.costOf('enchant',2),{gold:270,wood:20,stone:33,ore:0,min:3},'마법 강화소 = 광산 × 1.5·1.3·1.3 올림');
eq(K.costOf('wall',5),{gold:0,wood:0,stone:0,ore:0,min:0},'담장 비용 0');
for(let lv=1;lv<=10;lv++){const p=K.GRADE_P[lv-1];eq(p.reduce((a,b)=>a+b,0),100,'등급 확률 합 100 Lv'+lv)}

/* 2. 시작 상태·해금·동시 건설 */
const d={gold:5000,bag:[]};const k=KD.create(T0,7);const ctx={plv:5,cls:'sword'};
eq(KD.palaceLv(k),1,'왕궁 Lv1 무료');eq(KD.lvOf(k,'wall'),1,'담장 자동 Lv1');
eq(KD.canBuild(k,d,'sawmill').why,'palace-lock','제재소는 왕궁 Lv2');
eq(KD.canBuild(k,d,'warehouse').why,'order-farm','창고는 농장 레벨 이하');
eq(KD.canBuild(k,d,'wall').why,'auto','담장은 건설 슬롯·비용 없음');
let r=KD.startBuild(k,d,'farm',null,T0,'r1',ctx);ok(r.ok,'농장 건설 시작');
eq(KD.canBuild(k,d,'market').why,'slots','왕궁 Lv1 동시 건설 1개');
r=KD.startBuild(k,d,'farm',null,T0,'r1',ctx);ok(r.dup,'같은 요청 두 번 = 한 번');
eq(KD.lvOf(k,'farm'),0,'완료 전에는 이전 레벨');
KD.tick(k,T0+0.5*M,ctx);eq(KD.lvOf(k,'farm'),0,'진행 중');KD.tick(k,T0+M,ctx);eq(KD.lvOf(k,'farm'),1,'건설 완료(1분, 0.8 올림)');
ok(KD.startBuild(k,d,'warehouse',null,T0+M,'r2',ctx).ok,'창고 Lv1 (농장 Lv1)');KD.tick(k,T0+3*M,ctx);
eq(KD.canBuild(k,d,'palace').why,'gate','왕궁 Lv2 는 CH04 완료 뒤');
KD.setFlag(k,'ch4');r=KD.startBuild(k,d,'palace',null,T0+3*M,'r3',ctx);ok(r.ok,'왕궁 Lv2 건설 (CH04 뒤)');KD.tick(k,T0+5*M,ctx);eq(KD.palaceLv(k),2,'왕궁 Lv2');eq(KD.lvOf(k,'wall'),2,'담장 자동 Lv2');
eq(KD.canBuild(k,d,'palace').why,'gate','Lv3 은 CH07 독립권');KD.setFlag(k,'ch7');eq(KD.canBuild(k,d,'palace').why,'ticket-only','Lv3 은 승급권 (이중 비용 없음)');
const g0=d.gold;ok(KD.useTicket(k,3,T0+6*M,'t3',ctx).ok,'승급권 사용 → Lv3');eq(d.gold,g0,'승급권은 골드 차감 없음');
KD.setFlag(k,'ch17');eq(KD.canTicket(k,5).why,'order','Lv5 승급권은 Lv4 전에는 못 씀 (건너뛰기 금지)');
KD.setFlag(k,'ch9');ok(KD.useTicket(k,4,T0+6*M,'t4',ctx).ok,'Lv4');ok(KD.useTicket(k,5,T0+6*M,'t5',ctx).ok,'Lv5');eq(KD.useTicket(k,5,T0+6*M,'t5b',ctx).why,'no-ticket','승급권 한 번');
eq(KD.canBuild(k,d,'palace').why,'gate','Lv6 은 CH24');
eq(KD.canBuild(k,d,'mine').why,'story-lock','광산은 CH10 광부 구출 뒤');

/* 3. 자원 생산: 창고 + 시설 미수령 합산 한도, 12시간분, 이월 없음 */
{const k=KD.create(T0,1);const d={gold:99999,bag:[]};k.res.wood=0;KD.setFlag(k,'ch4');
 k.b.farm=[{lv:2,busy:null}];k.b.warehouse=[{lv:2,busy:null}];k.b.palace=[{lv:2,busy:null}];k.b.sawmill=[{lv:1,busy:null}];
 KD.tick(k,T0,ctx);k.res.wood=300;KD.tick(k,T0+5*H,ctx);eq(k.pend.sawmill.wood,50,'창고 300 + 시설 50 = 한도 350 에서 멈춤');
 eq(KD.totalOf(k,'wood'),350,'합산 350');KD.collect(k,d,'sawmill',T0+5*H,'c1',null,ctx);KD.tick(k,T0+9*H,ctx);eq(KD.totalOf(k,'wood'),350,'수령만으로는 다시 생산하지 않음');
 k.res.wood-=100;KD.tick(k,T0+9.5*H,ctx);eq(KD.totalOf(k,'wood'),250,'소비 직후 (주기 전)');KD.tick(k,T0+10*H,ctx);eq(KD.totalOf(k,'wood'),262,'소비 뒤 다음 주기부터 생산');
 const k2=KD.create(T0,2);k2.b.palace=[{lv:10,busy:null}];k2.b.farm=[{lv:10,busy:null}];k2.b.warehouse=[{lv:10,busy:null}];k2.b.sawmill=[{lv:1,busy:null}];k2.res.wood=0;
 KD.tick(k2,T0,ctx);KD.tick(k2,T0+7*24*H,ctx);eq(k2.pend.sawmill.wood,12*12,'7일 미접속도 시설 보관 12시간분');
 const k3=KD.create(T0,3);k3.b.market=[{lv:3,busy:null}];KD.tick(k3,T0,ctx);KD.tick(k3,T0+72*H,ctx);eq(k3.pend.market.gold,12*12,'시장 골드 12시간분');const d3={gold:10,bag:[]};KD.collect(k3,d3,'market',T0+72*H,'g',null,ctx);eq(d3.gold,154,'시장 골드는 골드 잔액으로');
 const k4=KD.create(T0,4);k4.b.sawmill=[{lv:1,busy:null}];k4.res.wood=0;KD.tick(k4,T0,ctx);KD.tick(k4,T0+3*H,ctx);const d4={gold:0,bag:[]};
 ok(KD.collect(k4,d4,'sawmill',T0+3*H,'p1',{wood:10},ctx).ok,'부분 수령');eq(k4.res.wood,10,'10만');eq(k4.pend.sawmill.wood,26,'남은 26');eq(KD.collect(k4,d4,'sawmill',T0+3*H,'p1',{wood:10},ctx).dup,true,'중복 수령 방지')}

/* 4. 장비 자동 생산: 미수령 1개·수령 뒤 다음 생산·일일 상한·가방 가득·재추첨 없음 */
{const k=KD.create(T0,9);const d={gold:0,bag:[]};k.b.smith=[{lv:1,busy:null}];const c={plv:12,cls:'sword'};
 KD.tick(k,T0,c);ok(k.eq.smith.job,'대장간 Lv1 생산 시작');const job=JSON.stringify(k.eq.smith.job);KD.tick(k,T0+60*M,c);eq(JSON.stringify(k.eq.smith.job),job,'새로고침해도 재추첨 없음');
 KD.tick(k,T0+48*H,c);ok(k.eq.smith.ready&&!k.eq.smith.job,'48시간 미접속 → 1개만');eq(k.eq.smith.ready.lv,12,'시작 당시 플레이어 Lv');eq(k.eq.smith.ready.grade,'common','Lv1 은 일반 100%');
 eq(KD.claimEq(k,d,'smith',T0+48*H,'e1',{bagFree:0,ctx:c}).why,'bag-full','가방 가득 → 수령 불가');ok(!k.eq.smith.job,'가방 가득이면 다음 생산 없음');
 const t1=T0+48*H+M;r=KD.claimEq(k,d,'smith',t1,'e2',{bagFree:5,ctx:c});ok(r.ok,'수령');ok(k.eq.smith.job&&k.eq.smith.job.s===t1,'수령 시각에 다음 생산');
 eq(KD.claimEq(k,d,'smith',t1,'e2',{bagFree:5,ctx:c}).dup,true,'수령 중복 처리 방지');
 // 하루 상한 (Lv1: 2개)
 const k2=KD.create(T0,10);k2.b.smith=[{lv:1,busy:null}];let t=new Date(2026,11,15,0,10).getTime();KD.tick(k2,t,c);let made=0;
 for(let i=0;i<12;i++){t+=121*M;KD.tick(k2,t,c);if(k2.eq.smith.ready){KD.claimEq(k2,{bag:[]},'smith',t,'x'+i,{bagFree:9,ctx:c});made++}if(KD.dayKey(t)!==KD.dayKey(new Date(2026,11,15,0,10).getTime()))break}
 ok(made<=2,'대장간 Lv1 하루 2개 이하 ('+made+')');
 // 시계 되감기
 const k3=KD.create(T0,11);k3.b.smith=[{lv:1,busy:null}];KD.tick(k3,T0,c);KD.tick(k3,T0+130*M,c);KD.claimEq(k3,{bag:[]},'smith',T0+130*M,'a',{bagFree:9,ctx:c});const before=JSON.stringify(k3.eq.smith);
 KD.tick(k3,T0-24*H,c);eq(JSON.stringify(k3.eq.smith),before,'시계 되감기 → 진행 없음');ok(k3.clockBack>=1,'되감기 기록');
 // 등급 이전 (플레이어 레벨 제한)
 eq(KD.gradeTable(10,5),[100,0,0,0],'Lv5 플레이어: 희귀 이상 → 일반');eq(KD.gradeTable(10,12),[0,79,21,0],'Lv12: 전설 1% → 영웅');
 // 방어구 부위
 eq(K.armorSlotsAt(1),['top','bottom']);eq(K.armorSlotsAt(4).length,5);eq(K.armorSlotsAt(9).length,5)}

/* 5. 직접 제작·분해 */
{const k=KD.create(T0,12);const d={gold:10000,bag:[]};k.b.smith=[{lv:6,busy:null}];k.b.palace=[{lv:6,busy:null}];k.res.ore=100;k.res.rare=10;
 eq(KD.craftCost('weapon','rare',20),{gold:300,ore:25,rare:5,hero:0,boss:0},'Lv20 희귀 무기');eq(KD.craftCost('weapon','common',7),{gold:35,ore:4,rare:0,hero:0,boss:0},'레벨 비례 올림');
 eq(KD.canCraft(k,d,'smith','epic','weapon',20).why,'building-lv','영웅은 건물 Lv8');eq(KD.canCraft(k,d,'smith','rare','weapon',5).why,'player-lv','희귀는 플레이어 Lv6');
 r=KD.startCraft(k,d,'smith','rare','weapon',20,T0,'cr1',ctx);ok(r.ok,'희귀 무기 제작 시작');eq(d.gold,9700,'골드 차감');eq(k.res.ore,75,'광물 차감');
 eq(KD.canCraft(k,d,'smith','common','weapon',20).why,'crafting','동시 제작 1개');eq(KD.claimCraft(k,d,'smith',T0+5*M,'cc',{bagFree:3}).why,'not-ready');
 r=KD.claimCraft(k,d,'smith',T0+10*M,'cc2',{bagFree:3,gen:s=>({uid:'u1',slot:'weapon',grade:s.grade,lv:s.lv})});ok(r.ok,'제작 수령');
 const it={uid:'u1',slot:'weapon',grade:'rare',lv:20};const y=KD.dismantleYield(k,it,()=>0.999);ok(y.y.ore<=12&&(y.y.rare|0)<=2,'제작 장비 분해 ≤ 투입 절반');
 eq(KD.canDismantle(k,{eq:{weapon:'u1'}},it).why,'equipped','착용 중 분해 불가');KD.setLock(k,'u1',true);eq(KD.canDismantle(k,{eq:{}},it).why,'locked','잠금 분해 불가');KD.setLock(k,'u1',false);
 eq(KD.canDismantle(k,{eq:{}},{uid:'r',slot:'ring',grade:'rare',lv:10}).why,'accessory','장신구는 분해 대상 아님');
 eq(KD.canDismantle(k,{eq:{}},{uid:'m',slot:'weapon',grade:'mythic',lv:30}).why,'mythic-policy','신화 분해 정책 미확정');
 ok(KD.canDismantle(k,{eq:{}},{uid:'e',slot:'weapon',grade:'epic',lv:20}).confirm,'영웅 이상 추가 확인');
 const a=KD.applyDismantle(k,{uid:'z1',slot:'weapon',grade:'legendary',lv:20});ok(a.ok&&!a.y.boss,'전설 보스 재료는 분해로 안 생김');eq(KD.applyDismantle(k,{uid:'z1',slot:'weapon',grade:'legendary',lv:20}).dup,true,'분해 결과 한 번');
 const low=KD.dismantleYield(k,{uid:'q',slot:'weapon',grade:'common',lv:1},()=>0.999);ok(low.y.ore>=1&&low.y.ore<=1,'Lv1 일반 무기 분해 보정')}

/* 6. 병영·방어·파손·수리 */
{const k=KD.create(T0,13);const d={gold:50,bag:[]};k.b.palace=[{lv:3,busy:null}];k.b.farm=[{lv:3,busy:null}];k.b.warehouse=[{lv:3,busy:null}];k.b.barracks=[{lv:2,busy:null}];k.troops=[0];k.res.food=10;
 KD.tick(k,T0,ctx);KD.tick(k,T0+3*H,ctx);eq(k.troops[0],5,'식량 10 → 5명 (2개씩), 식량 부족 시 멈춤');eq(k.res.food,0);
 k.res.food=1000;KD.tick(k,T0+30*H,ctx);eq(k.troops[0],20,'병영 Lv2 최대 20명');
 KD.setAuto(k,false);k.troops[0]=0;KD.tick(k,T0+40*H,ctx);eq(k.troops[0],0,'자동 충원 끔');
 eq(KD.defense(k),200,'방어력 = 병력×(10+(훈련-1)×2) + 담장');k.troops[0]=20;eq(KD.defense(k),20*10+200,'담장 Lv3 = 200');
 r=KD.damage(k,T0+41*H,'dm',ctx);ok(r.broken.length>=1&&r.broken.length<=2,'1~2개 파손');ok(!r.broken.some(x=>['palace','warehouse','wall'].includes(x.id)),'왕궁·창고·담장 제외');
 const key=KD.brkKey(r.broken[0].id,r.broken[0].i);const lvB=KD.lvOf(k,r.broken[0].id,r.broken[0].i);ok(lvB>0,'레벨 유지');
 const rep=KD.repair(k,{gold:0},key,T0+41*H,'rp',{ctx});eq(rep.why,'gold','골드 부족');ok(KD.repair(k,{gold:0},key,T0+41*H,'rp2',{free:true,ctx}).ok,'무료 느린 수리 (영구 정지 없음)');
 KD.tick(k,T0+42*H,ctx);ok(!k.brk[key],'수리 완료')}

/* 7. 대기 보상·우편함·길드 */
{const k=KD.create(T0,14);const d={gold:0,bag:[]};k.res.ore=150;
 eq(KD.canAdd(k,{ore:100}).ok,false,'창고 150 + 대기 75 초과 → 거부');ok(KD.canAdd(k,{ore:75}).ok,'대기 한도 안');KD.addRes(k,{ore:75});eq(k.over.ore,75,'대기 보상');
 KD.mail(k,'ch3',{wood:50,gold:10},'CH03');eq(KD.mail(k,'ch3',{wood:50}),false,'우편 한 번');ok(KD.claimMail(k,d,'ch3',T0,'m1',ctx).ok);eq(d.gold,10);
 k.res.ore-=100;KD.tick(k,T0+M,ctx);eq(k.over.ore|0,0,'여유가 생기면 대기 → 창고');eq(k.res.ore,125);
 eq(KD.dispatch(k,'g1',T0,'gd1',ctx).why,'need-guild');k.b.palace=[{lv:5,busy:null}];k.b.guild=[{lv:1,busy:null}];ok(KD.dispatch(k,'g1',T0,'gd2',ctx).ok,'파견');
 eq(KD.dispatch(k,'g1',T0,'gd3',ctx).why,'slots','미수령이면 그 칸 다시 파견 안 함');eq(KD.claimGuild(k,d,0,T0+10*M,'gc',ctx).why,'not-ready');ok(KD.claimGuild(k,d,0,T0+31*M,'gc2',ctx).ok,'수령')}

console.log('rpg2-kd2: '+n+' checks ok');
