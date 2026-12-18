// 8차: 출시 후보 전 잔여 결함 재현 (합성 마스터·합성 편성·합성 v12, 원본 아님). 고친 결함은 검사로 고정.
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),PL=require('../rpg2/lab-plan.js'),D=require('../rpg2/data.js'),V12=require('../rpg2/lab-v12.js'),F3=require('../rpg2/lab-fx3.js'),KD=require('../rpg2/lab-kingdom.js'),GR=require('../rpg2/growth.js');
const {synthV12,V3}=require('./_synth-v12');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const FIX=require('./fixtures/ep1-synthetic.json');const M0=LM.build(FIX).master;
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
const M=PL.attach(M0,PL.build(M0,PL.parseCsv(CSV).rows)).master;
const v=L=>LAB.battleView(L);
// 실제 판정으로 끝까지 (결과만 성공으로 고정: 전투 공식·보상은 엔진 그대로)
async function fight(L,pays){let x=v(L);for(let i=0;i<300&&!x.rec.end;i++){if(x.B.phase==='player'){const ids=x.rec.skills.filter(id=>id!==LAB.superId(LAB.read(L).cls)&&x.B.canUse(id).ok);const r=await LAB.act(L,{kind:'atk',skill:ids[0],mg:'success'},x.n,x.rec.bid);if(r.ok&&pays)for(const p of r.pays||[])pays.push(p)}else await LAB.act(L,{kind:'def',tier:'great'},x.n,x.rec.bid);x=v(L)}return x.rec.end}
async function fresh(cls){const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});LAB.useMaster(L,M);await LAB.newChar(L,cls||'sword',{master:M.id,baseSet:true});return {L,ls,locks}}
const mon=id=>FIX.monsters.find(m=>m.id===id);
(async()=>{
// 1. 챕터 완료 골드 = 실제로 잡은 몬스터의 골드 범위 안, 저장 골드 증가 = 지급 기록 합 = 왕국 골드 기록 합
{const {L}=await fresh();const g0=LAB.read(L).gold;const pays=[];let lose=0;
 for(const ch of [1,3]){await LAB.startChapter(L,ch);for(let b=0;b<5;b++){const d=LAB.read(L);if(!d.labHunt||d.labHunt.done||d.labHunt.mode!=='chapter')break;await LAB.startBattle(L);const e=await fight(L,pays);await LAB.endBattle(L);if(e!=='win'){lose++;break}}await LAB.kingdom(L)}
 const d=LAB.read(L),done=Object.keys(d.labCh.done).map(Number);const ids=['SYN_A1','SYN_A2','SYN_B1','SYN_B2','SYN_B4'];
 const lo=ids.reduce((s,id)=>s+mon(id).gold_min,0),hi=ids.reduce((s,id)=>s+mon(id).gold_max,0),got=pays.reduce((s,p)=>s+(p.gold|0),0);
 const logEarn=(d.kingdom&&d.kingdom.log||[]).filter(e=>e.amount>0&&/^(gold|pay|hunt)/.test(e.kind||'')).reduce((s,e)=>s+e.amount,0);
 check(lose===0&&done.join()==='1,3','챕터 1·3 실제 판정으로 완료 (재도전 없음)');
 check(got>=lo&&got<=hi,`챕터 골드 ${got} = 처치 몬스터 골드 범위 ${lo}~${hi} 안`);
 check(d.gold-g0===got,`저장 골드 증가 ${d.gold-g0} = 지급 기록 합 ${got}`);
 check(pays.length===ids.length&&new Set(pays.map(p=>p.key||p.uid||JSON.stringify(p))).size===pays.length,'몬스터마다 지급 1번 (중복 지급 키 없음)');}
// 2. 같은 스킬 버전명에 다른 원본 내용: 진행 중 v12 전투는 바꾸지 않음, 전투 뒤에는 내용 바뀜으로 알림
{const {L}=await fresh();const J=synthV12();const C1=V12.convert(J);const u=LAB.useJobs(L,C1,{});check(u.ok,'합성 v12 연결');
 await L.SAVE.tx('t-lv',d=>{d.exp=99999;return {ok:true}});const n1=L.jobs.tree.find(n=>n.base==='sword'&&n.tier===1);const adv=await LAB.advanceJob6(L,n1.id,[n1.quest&&n1.quest.id].filter(Boolean));
 const d0=LAB.read(L);const own=d0.owned.find(id=>/^v12:/.test(id)&&D.SKILL[id].cat==='sub');const eq=own?await LAB.equipSkill(L,own):{ok:false};check(adv.ok&&eq.ok,'전직 후 v12 스킬 장착');await LAB.setHunt(L,{region:M.regions[0].id,kind:'region'});await LAB.startBattle(L);
 const J2=JSON.parse(JSON.stringify(J));J2.attack_skills.forEach(a=>{a.normal=[90,99]});const C2=V12.convert(J2);   // 버전명 그대로, 위력만 다름
 const r=LAB.useJobs(L,C2,{});check(!r.ok&&r.why==='battle-v12','같은 버전명·다른 내용 원본: 진행 중 v12 전투면 거부 ('+(r.why||'ok')+')');
 await fight(L);await LAB.endBattle(L);const r2=LAB.useJobs(L,C2,{});check(r2.ok&&r2.contentChanged===true,'전투 뒤에는 연결하고 내용 바뀜 표시 '+JSON.stringify({ok:r2.ok,cc:r2.contentChanged}))}
// 3. 전직 경로 장착 자격: 경로 밖 직업 스킬이 가진 목록에 끼어 있어도(복원·조작) 장착 거부
{const {L}=await fresh('mage');const C=V12.convert(synthV12());LAB.useJobs(L,C,{});L.jobs.policy=F3.policyFromV3(V3);
 await L.SAVE.tx('t-lv',d=>{d.exp=GR.expFor?GR.expFor(15):99999;return {ok:true}});
 const T=L.jobs.tree;const t1=T.filter(n=>n.base==='mage'&&n.tier===1);const a=await LAB.advanceJob6(L,t1[0].id,[t1[0].quest&&t1[0].quest.id].filter(Boolean));
 check(a.ok&&a.fx&&a.fx.ok&&a.fx.jobs.includes(t1[0].name)&&!a.fx.jobs.includes(t1[1].name),'전직 → 그 경로 효과만 자동 연결 ('+(a.fx&&a.fx.jobs.join('>'))+')');
 const other=C.attacks.find(x=>x.cls==='mage'&&x.job===t1[1].name);const oid='v12:'+other.entry;
 const mine=LAB.read(L).owned.find(id=>{const k=D.SKILL[id];return /^v12:/.test(id)&&C.attacks.some(x=>'v12:'+x.entry===id&&x.job===t1[0].name)});
 check(!!mine&&(await LAB.equipSkill(L,mine)).ok,'경로 직업 스킬 장착 가능');
 await L.SAVE.tx('t-forge',d=>{d.owned.push(oid);return {ok:true}});J6reg(L,C,other);
 const e=await LAB.equipSkill(L,oid);check(!e.ok&&e.why==='not-on-path','경로 밖 직업 스킬 장착 거부 ('+(e.why||'ok')+')')}
// 4. 장시간 반복: 500전투(9차: 상자 열기 포함) 뒤에도 저장 크기가 계속 늘지 않음 (기록 목록 상한)
{const {L,ls}=await fresh();const size=()=>[...ls.m.values()].reduce((s,x)=>s+x.length,0);const pts=[];
 await LAB.setHunt(L,{region:M.regions[0].id,kind:'region'});
 for(let b=1;b<=500;b++){if(b%10===0){const dd=LAB.read(L);for(const x of (dd.drops||[]).filter(x=>x&&x.bid&&!LAB.boxOpened(dd,x.bid)))await LAB.openBox(L,x.bid);await L.SAVE.tx('t-bag',z=>{z.bag=[];return {ok:true}})}   /* 9차: 10전투마다 상자 열기 시도·가방 비움. Node 에는 IndexedDB 원장이 없어 개봉은 거부됨 → 실제 개봉·판매·상한은 rpg2-round9-longrun(Chromium)이 검사 */
  let d=LAB.read(L);if(!d.labHunt||d.labHunt.done){await LAB.kingdom(L);await LAB.setHunt(L,{region:M.regions[0].id,kind:'region'})}
  const s=await LAB.startBattle(L);if(!s.ok){await LAB.kingdom(L);await LAB.setHunt(L,{region:M.regions[0].id,kind:'region'});continue}const e=await fight(L);await LAB.endBattle(L);if(e!=='win')await LAB.kingdom(L);
  if(b%100===0){pts.push(size());if(process.env.DBG){const dd=LAB.read(L);console.log(b,Object.entries(dd).map(([k,x])=>[k,JSON.stringify(x||'').length]).filter(x=>x[1]>1500).map(x=>x[0]+':'+x[1]).join(' '))}}}
 const d=LAB.read(L);const big=Object.entries(d).map(([k,x])=>[k,JSON.stringify(x||'').length]).sort((a,b)=>b[1]-a[1]).slice(0,5);
 check(pts[4]<200*1024,'500전투 뒤 저장 '+Math.round(pts[4]/1024)+'KB (< 200KB)');
 {const bids=(d.drops||[]).map(x=>x.bid).filter(Boolean);check(new Set(bids).size===bids.length,'열린 상자 기록 정리 뒤에도 상자 번호 중복 없음 ('+bids.length+'개)')}
 const growth=pts[4]-pts[3],dropGrow=0;check(Object.keys(d.paid).length<=600&&growth<12*1024&&(d.drops||[]).filter(x=>x&&LAB.boxOpened(d,x.bid)).length<=100,'400→500전투 증가 (지급 키·열린 상자 기록 상한이 찬 뒤) '+Math.round(growth/1024)+'KB (< 12KB, 지급 키 '+Object.keys(d.paid).length+'개 ≤ 600) '+pts.map(x=>Math.round(x/1024)+'KB').join('→')+' 큰 칸 '+big.map(x=>x[0]+':'+Math.round(x[1]/1024)+'KB').join(','))}
done('8차 잔여 결함')})();
function J6reg(L,C,a){const J6=require('../rpg2/lab-jobs6.js');J6.register(C,D,[a])}
