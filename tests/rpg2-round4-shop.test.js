// 4차 후속: 비전투 물약·물약 상점·일반 장비 상점 (시험 후보) Node 검사
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),SH=require('../rpg2/lab-shop.js'),ST=require('../rpg2/store.js'),KD=require('../rpg2/lab-kingdom.js'),EG=require('../rpg2/equip-gen.js'),D=require('../rpg2/data.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const X=L=>({n:LAB.read(L).labShopN|0});   // 5차: 화면이 본 상점 상태 번호
(async()=>{
check(SH.POTIONS.every(p=>p.status==='candidate')&&SH.POTION_RULE.status==='candidate'&&SH.SHOP.status==='candidate','물약·상점 값은 모두 미확정 후보 표시');
const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});await LAB.newChar(L,'mage');await L.SAVE.tx('g',d=>{d.gold=500;d.hp=5;return {ok:true}});
// 물약 사기: 요청 한 번만, 골드 부족, 소지 한도
{const a=await LAB.buyPotion(L,'hp-s','p1',X(L)),b=await LAB.buyPotion(L,'hp-s','p1',X(L));const d=LAB.read(L);check(a.ok&&b.dup&&d.gold===480&&d.labPotions['hp-s']===1,'물약 사기: 같은 요청 한 번만 (골드 −20)');
 const L2=LAB.open({ls,locks});const [x,y]=await Promise.all([LAB.buyPotion(L,'hp-m','p2',X(L)),LAB.buyPotion(L2,'hp-m','p2',X(L2))]);check([x,y].filter(r=>r.ok&&!r.dup).length===1&&LAB.read(L).labPotions['hp-m']===1,'두 창 같은 요청: 한 번');
 const k=(KD.check(LAB.read(L).kingdom)||{log:[]}).log.filter(e=>e.kind==='shop');check(k.length===2&&k.every(e=>e.amount<0),'구매는 왕국 골드 기록에 지출로')}
// 전투 중 사용 금지, 비전투 사용, 횟수 제한, 왕국 복귀 초기화
{await LAB.startBattle(L);const r=await LAB.usePotion(L,'hp-s','u1',X(L));check(r.why==='battle'&&LAB.read(L).labPotions['hp-s']===1,'전투 중 물약 거부 (사용자 설계: 비전투만)');
 await L.SAVE.tx('end',d=>{d.labBattle.end='win';return {ok:true}});await LAB.endBattle(L);const hp0=LAB.read(L).hp;const u=await LAB.usePotion(L,'hp-s','u2',X(L));const d=LAB.read(L);
 check(u.ok&&d.hp===Math.min(ST.maxHp(d),hp0+Math.round(ST.maxHp(d)*.3))&&d.labPotions['hp-s']===0,'전투 뒤 사용: HP +30% (후보) '+hp0+'→'+d.hp);
 check((await LAB.usePotion(L,'hp-s','u3',X(L))).why==='none','없으면 거부');
 await L.SAVE.tx('more',d=>{d.labPotions['hp-m']=5;d.hp=1;return {ok:true}});for(let i=0;i<2;i++){await L.SAVE.tx('low',d=>{d.hp=1;return {ok:true}});await LAB.usePotion(L,'hp-m','v'+i,X(L))}
 await L.SAVE.tx('low',d=>{d.hp=1;return {ok:true}});check((await LAB.usePotion(L,'hp-m','v9',X(L))).why==='limit','사냥 한 번 사용 3번 (후보)');
 await LAB.kingdom(L);await L.SAVE.tx('low',d=>{d.hp=1;return {ok:true}});check((await LAB.usePotion(L,'hp-m','v10',X(L))).ok,'왕국 복귀 뒤 횟수 초기화');
 check((await LAB.usePotion(L,'hp-m','v10',X(L))).dup,'같은 요청 두 번은 한 번만')}
// 일반 장비 상점: 시장 필요, 일반만, 결정적 진열, 구매 뒤 진열 바뀜·uid 다름, 판매 가능
{const st=LAB.shopStock(L);check(st.length===8&&st.every(it=>{const x=Object.assign({},it);delete x.shopPrice;return it.grade==='common'&&EG.checkItem(x)==null})&&st.every(it=>it.shopPrice===it.lv*8),'진열: 부위 8 · 일반 · 구매가 Lv×8 (후보)');
 check((await LAB.buyItem(L,'top','b1',X(L))).why==='market','시장 Lv1 전에는 구매 불가 (후보)');
 await L.SAVE.tx('m',d=>{d.gold=2000;return {ok:true}});await LAB.build(L,'hall','k1');await LAB.build(L,'market','k2');
 const g0=LAB.read(L).gold,pv=LAB.shopStock(L).find(x=>x.slot==='top'),u0=pv.uid;const r=await LAB.buyItem(L,'top','b2',Object.assign(X(L),{item:u0}));const d=LAB.read(L);const it=d.bag.find(x=>x.uid===r.uid);
 check(r.ok&&it&&JSON.stringify(it.opts)===JSON.stringify(pv.opts)&&it.lv===pv.lv&&r.uid!==u0&&it.grade==='common'&&EG.checkItem(it)==null&&d.gold===g0-r.price,'구매: 진열한 그 장비(같은 능력치, uid 는 구매 때 새로), 검사 통과, 골드 −'+r.price);
 const u1=LAB.shopStock(L).find(x=>x.slot==='top').uid;check(u1!==u0,'구매 뒤 진열이 바뀌어 uid 가 겹치지 않음');
 check((await LAB.buyItem(L,'top','b2',X(L))).dup&&LAB.read(L).bag.filter(x=>x.uid===r.uid).length===1,'같은 요청 두 번: 한 번만')}
done('4차 상점·물약 (시험 후보)')})();
