// 4차 왕국 루프 (사냥 → 골드 → 건설 → 업그레이드) 저장 묶음 검사: 실제 시험 환경 저장 경로(LAB.build = SAVE.tx 한 번) 그대로.
// 같은 요청 두 번·다중 탭 동시 요청·골드 부족·쓰기 중 중단(새로고침)·예전 백업 복원·왕국 복귀 회복 유지.
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),KD=require('../rpg2/lab-kingdom.js'),ST=require('../rpg2/store.js'),D=require('../rpg2/data.js');
function mkLs(){const m=new Map();const o={m,fail:null,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{if(o.fail&&o.fail(k))throw new Error('crash');m.set(k,String(v))},removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}};return o}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const spent=d=>(d.kingdom&&d.kingdom.log||[]).filter(x=>x.kind==='build').reduce((s,x)=>s-(x.amount|0),0);
const levels=d=>KD.CANDIDATES.reduce((s,b)=>s+KD.levelOf(d.kingdom,b.id),0);
const costTo=(d)=>KD.CANDIDATES.reduce((s,b)=>{const l=KD.levelOf(d.kingdom,b.id);return s+b.cost.slice(0,l).reduce((a,c)=>a+c,0)},0);
async function setup(gold){const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});await LAB.newChar(L,'mage');await L.SAVE.tx('t-gold',d=>{d.gold=gold;return {ok:true}});return {ls,locks,L}}

(async()=>{
// 1. 비용 차감과 레벨 상승은 한 저장: 기록된 비용 합 = 지금 레벨까지의 비용 합 = 줄어든 골드
{const {L}=await setup(1000);await LAB.build(L,'hall','q1');await LAB.build(L,'library','q2');await LAB.build(L,'inn','q3');const d=LAB.read(L);
 check(d.gold===1000-80-100&&spent(d)===180&&costTo(d)===180,'건설 3건: 골드 −180 = 기록 비용 = 레벨별 비용 ('+d.gold+')')}
// 2. 같은 요청 두 번 (두 번 누름·새로고침 뒤 다시 보냄)
{const {ls,locks,L}=await setup(500);const a=await LAB.build(L,'hall','dup1');const b=await LAB.build(L,'library','dup2');const c=await LAB.build(L,'library','dup2');
 const L2=LAB.open({ls,locks});const e=await LAB.build(L2,'library','dup2');const d=LAB.read(L2);
 check(a.ok&&b.ok&&c.dup&&e.dup&&d.gold===420&&KD.levelOf(d.kingdom,'library')===1,'같은 요청 ID 는 한 번만 (두 번 누름·다른 창·새로고침)')}
// 3. 다중 탭 동시 요청: 골드가 하나만 될 때 하나만 성공, 골드 음수 없음
{const {ls,locks,L}=await setup(100);await LAB.build(L,'hall','h');const T=[LAB.open({ls,locks}),LAB.open({ls,locks}),LAB.open({ls,locks})];
 const rs=await Promise.all([LAB.build(T[0],'inn','t1'),LAB.build(T[1],'library','t2'),LAB.build(T[2],'market','t3')]);const d=LAB.read(L);
 check(rs.filter(r=>r.ok).length===1&&rs.filter(r=>r.why==='gold').length===2&&d.gold>=0&&d.gold===100-costTo(d),'세 창 동시 건설 (골드 100): 하나만 성공, 나머지 골드 부족, 음수 없음 ('+rs.map(r=>r.ok?'ok':r.why).join(',')+')')}
// 4. 골드 부족은 저장을 바꾸지 않음
{const {ls,L}=await setup(50);await LAB.build(L,'hall','g0');const before=ls.getItem('bp2lab:brainpark-rpg2-v1');const r=await LAB.build(L,'inn','g1');
 check(r.why==='gold'&&ls.getItem('bp2lab:brainpark-rpg2-v1')===before,'골드 부족: 거부, 저장 그대로')}
// 5. 쓰기 중 중단: 본 저장 쓰기가 실패하면 골드도 레벨도 그대로 (반쪽 반영 없음), 다시 보내면 한 번만
{const {ls,locks,L}=await setup(300);await LAB.build(L,'hall','c0');ls.fail=k=>k==='bp2lab:brainpark-rpg2-v1';let r;try{r=await LAB.build(L,'library','c1')}catch(e){r={ok:false,why:'throw'}}ls.fail=null;
 const L2=LAB.open({ls,locks});const d1=LAB.read(L2);check(!r.ok&&d1.gold===300&&KD.levelOf(d1.kingdom,'library')===0,'본 저장 쓰기 실패: 골드·레벨 모두 그대로 ('+r.why+')');
 const r2=await LAB.build(L2,'library','c1');const d2=LAB.read(L2);check(r2.ok&&d2.gold===220&&KD.levelOf(d2.kingdom,'library')===1,'새로고침 뒤 같은 요청: 한 번 반영')}
// 6. 백업 쓰기 중 중단 → 본 저장이 깨지면 백업으로: 백업도 골드·레벨이 같이 맞음 (불변식: 골드 + 쓴 비용 = 처음 골드)
{const {ls,locks,L}=await setup(1000);await LAB.build(L,'hall','b0');await LAB.build(L,'inn','b1');
 ls.fail=k=>k==='bp2lab:brainpark-rpg2-backup-v1';try{await LAB.build(L,'library','b2')}catch(e){}ls.fail=null;
 ls.m.set('bp2lab:brainpark-rpg2-v1','{broken');const L2=LAB.open({ls,locks});const d=LAB.read(L2);
 check(d&&d.gold+costTo(d)===1000&&d.gold+spent(d)===1000,'본 저장 손상 → 백업 복원: 골드 + 쓴 비용 = 처음 골드 ('+(d&&d.gold)+', 레벨합 '+(d&&levels(d))+')');
 const r=await LAB.build(L2,'library','b2');const d2=LAB.read(L2);check(d2.gold+costTo(d2)===1000&&KD.levelOf(d2.kingdom,'library')===1,'예전 백업에서 다시 보낸 요청: 맞게 한 번 반영')}
// 7. 사냥 골드 → 건설 루프 + 왕국 복귀 회복 유지
{const {L}=await setup(0);await LAB.startBattle(L);for(let i=0;i<200;i++){const v=LAB.battleView(L);if(!v||v.rec.end)break;
  if(v.B.phase==='monster')await LAB.act(L,{kind:'def',tier:'fail'},v.n,v.rec.bid);else await LAB.act(L,{kind:'atk',skill:v.rec.skills[0],mg:'success'},v.n,v.rec.bid)}
 const d0=LAB.read(L);const hunt=(d0.kingdom.log||[]).filter(x=>x.kind==='hunt').reduce((s,x)=>s+(x.amount|0),0);
 check(d0.gold>0&&hunt===d0.gold,'사냥 골드가 왕국 기록과 같음 ('+d0.gold+')');
 await LAB.endBattle(L);const hpBefore=LAB.read(L).hp;await LAB.kingdom(L);const d1=LAB.read(L);check(d1.hp===ST.maxHp(d1),'왕국 복귀 회복 100% 그대로 ('+hpBefore+'→'+d1.hp+')');
 const r=await LAB.build(L,'hall','loop1');check(r.ok&&LAB.read(L).gold===d0.gold,'왕궁 Lv1 (비용 0)');
 const can=KD.canUpgrade(LAB.read(L),'library');const r2=await LAB.build(L,'library','loop2');check(can.ok?r2.ok&&LAB.read(L).gold===d0.gold-80:r2.why==='gold','도서관: 골드 되면 −80, 아니면 골드 부족')}
// 8. 전투 중 건설 (현재 규칙): 허용 여부를 기록 — 전투 기록·골드 일관성만 확인
{const {L}=await setup(500);await LAB.build(L,'hall','w0');await LAB.startBattle(L);const r=await LAB.build(L,'library','w1');const d=LAB.read(L);
 check(d.labBattle&&!d.labBattle.end&&d.gold+costTo(d)===500,'전투 중 건설 요청: 전투 기록 유지·골드 일관 ('+(r.ok?'허용':'거부 '+r.why)+')')}
done('4차 왕국 루프')})();
