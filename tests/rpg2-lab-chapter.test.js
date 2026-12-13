// 6차: EP1 챕터 플레이 엔진 (lab-chapter + lab.js). 합성 마스터·합성 편성 CSV (원본 편성 없음 — 추정 편성 아님)
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),PL=require('../rpg2/lab-plan.js'),CH=require('../rpg2/lab-chapter.js'),D=require('../rpg2/data.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const M0=LM.build(require('./fixtures/ep1-synthetic.json')).master;M0.nonBattle=[2];   // 합성: CH2 를 비전투로 (CH21 과 같은 처리)
const CSV='챕터,전투,몬스터,마리\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
const att=PL.attach(M0,PL.build(M0,PL.parseCsv(CSV).rows));const M=att.master;
const CSV2=CSV.replace('3,2,SYN_B2,1','3,2,SYN_B3,1');const M2=PL.attach(M0,PL.build(M0,PL.parseCsv(CSV2).rows)).master;
const v=L=>LAB.battleView(L);
const winNow=async L=>{await L.SAVE.tx('t-weak',d=>{d.labBattle.spawn.forEach(m=>{m.hp=1});return {ok:true}});let x=v(L);for(let i=0;i<6&&!x.rec.end;i++){if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:s,mg:'success'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'evade'},x.n,x.rec.bid);x=v(L)}return x.rec.end};
const loseNow=async L=>{await L.SAVE.tx('t-strong',d=>{const b=d.labBattle;b.p0.hp=1;d.hp=1;b.spawn.forEach(m=>{m.hp=m.maxHp=9999;m.atk=[50,50]});return {ok:true}});let x=v(L);for(let i=0;i<6&&!x.rec.end;i++){if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:s,mg:'fail'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'fail'},x.n,x.rec.bid);x=v(L)}return x.rec.end};
(async()=>{
check(att.ok&&M.planComplete===true,'합성 편성 연결 (검증 통과한 편성만)');
{/* 7차 회귀: 원본처럼 노트로 비전투 챕터가 정해진 마스터 (chapters 에도 비전투 줄이 들어감) → CH 한 번만, 편성 완료 판정 */const fx=JSON.parse(JSON.stringify(require('./fixtures/ep1-synthetic.json')));fx.model_notes=[['목표','CH02 전투 없음','']];
 const Mn=LM.build(fx).master;const Pn=CH.planOf(Mn);const r=PL.build(Mn,PL.parseCsv(CSV).rows);check(Pn.chapters.filter(c=>c.ch===2).length===1&&Pn.chapters.find(c=>c.ch===2).nonBattle&&r.complete===true,'노트 비전투 챕터: 한 번만·비전투, 편성 완료 판정 ('+Pn.chapters.map(c=>c.ch+(c.nonBattle?'n':'')).join()+', complete '+r.complete+')')}
const P=CH.planOf(M);check(P.chapters.map(c=>c.ch).join()==='1,2,3'&&P.chapters[1].nonBattle&&P.chapters[0].battles.length===2&&P.chapters[2].battles[2][0]==='ep1t_SYN_B4','챕터 순서·비전투·전투 편성 (편성 해시 '+P.hash+')');
check(CH.planOf(M2).hash!==P.hash&&CH.planOf(JSON.parse(JSON.stringify(M))).hash===P.hash,'편성 해시: 편성이 바뀌면 달라지고 같은 편성은 같음');
const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});LAB.useMaster(L,M);L.chReward=ch=>({gold:10*ch});
await LAB.newChar(L,'mage',{master:M.id,baseSet:true});
let cv=LAB.chapterView(L);check(cv.next===1&&cv.list.map(c=>c.state).join()==='open,locked,locked','처음: CH1 만 열림');
check((await LAB.startChapter(L,3)).why==='locked','잠긴 챕터 시작 불가');
let r=await LAB.startChapter(L,1);check(r.ok&&r.battles===2&&r.attempt===1,'CH1 시작: 전투 2개');
await LAB.startBattle(L);check(v(L).rec.spawn[0].id==='ep1t_SYN_A1','전투 1 = 편성 첫 전투');
check((await LAB.startChapter(L,1)).why==='battle','전투 중 챕터 조작 불가');
let end=await winNow(L);let d=LAB.read(L);check(end==='win'&&d.labCh.cur.won===1&&!d.labCh.done[1],'전투 1 승리 → 챕터 진행 1/2');
await LAB.endBattle(L);await L.SAVE.tx('t-pot',d=>{d.labPotions={'hp-s':1};d.hp=Math.max(1,(d.hp|0)-10);return {ok:true}});const pu=await LAB.usePotion(L,'hp-s','p1',{n:(LAB.read(L).labShopN|0)});
check(pu.ok||pu.why==='full','전투 사이 비전투 상태에서 물약 사용 ('+(pu.ok?'사용':pu.why)+')');
// 중간 저장·복구
const L2=LAB.open({ls,locks});LAB.useMaster(L2,M);L2.chReward=L.chReward;cv=LAB.chapterView(L2);check(cv.cur&&cv.cur.ch===1&&cv.cur.won===1,'다시 열어도 챕터 진행 그대로');
r=await LAB.startChapter(L2,1);check(r.ok&&r.resumed&&r.at===1,'같은 챕터 이어 하기 (전투 2부터)');
await LAB.startBattle(L2);check(v(L2).rec.spawn[0].id==='ep1t_SYN_A2','전투 2 = 편성 두 번째');const g0=LAB.read(L2).gold;
end=await winNow(L2);d=LAB.read(L2);const last=d.labBattle;check(end==='win'&&d.labCh.done[1]&&d.labCh.rewards[1].gold===10&&d.gold-g0>=10,'마지막 전투 승리 → CH1 완료, 완료 보상 1번 (시험 값 10골드)');
const dup=CH.onBattle(d.labCh,CH.planOf(M),{bid:last.bid,planHash:P.hash,won:true,last:true});check(dup.ok===false||dup.dup,'같은 전투 결과 재처리 → 무시 (보상 중복 없음)');
await LAB.endBattle(L2);cv=LAB.chapterView(L2);check(cv.next===2&&cv.list[1].state==='open','다음 챕터 해금 (CH2)');
// 비전투 챕터
const g1=LAB.read(L2).gold;r=await LAB.startChapter(L2,2);check(r.ok&&r.nonBattle&&r.cleared&&LAB.read(L2).gold===g1+20,'비전투 챕터(CH21 처리): 전투 없이 완료, 보상 1번');
r=await LAB.startChapter(L2,2);check(r.ok&&!r.reward&&LAB.read(L2).gold===g1+20,'완료 챕터 다시 하기: 보상 없음');
// 다시 하기 CH1: 보상 없음
r=await LAB.startChapter(L2,1);await LAB.startBattle(L2);await winNow(L2);await LAB.endBattle(L2);await LAB.startBattle(L2);const g2=LAB.read(L2).gold;await winNow(L2);d=LAB.read(L2);
check(d.labCh.done[1].clears===2&&d.labCh.rewards[1].gold===10&&Object.keys(d.labCh.rewards).length===2,'CH1 다시 하기: 완료 2회, 완료 보상은 처음 한 번 (보상 기록 그대로)');await LAB.endBattle(L2);
// 실패·재도전
r=await LAB.startChapter(L2,3);check(r.ok&&r.battles===3,'CH3 시작');await LAB.startBattle(L2);end=await loseNow(L2);d=LAB.read(L2);
check(end==='lose'&&d.labCh.cur.over&&d.labCh.fails[3]===1&&!d.labCh.done[3],'패배 → 그 시도 끝, 실패 기록');
await LAB.kingdom(L2);r=await LAB.startChapter(L2,3);check(r.ok&&r.attempt===2&&r.battles===3&&LAB.read(L2).labHunt.at===0,'재도전: 첫 전투부터 (시험 후보)');
// 챕터 도중 왕국 복귀 → 시도 끝
await LAB.startBattle(L2);await winNow(L2);await LAB.endBattle(L2);await LAB.kingdom(L2);d=LAB.read(L2);check(d.labCh.cur.over&&d.labCh.log.some(e=>e.ev==='leave'),'챕터 도중 왕국 복귀 → 그 시도 끝 (시험 후보)');
// 편성 해시: 진행 중 편성이 바뀌면 이어 하지 않음
r=await LAB.startChapter(L2,3);await LAB.startBattle(L2);await winNow(L2);await LAB.endBattle(L2);
LAB.useMaster(L2,M2);check((await LAB.startBattle(L2)).why==='plan-changed'&&(await LAB.startChapter(L2,3)).why==='plan-changed','진행 중 편성이 바뀜 → 이어 하기 거부 (plan-changed)');
LAB.useMaster(L2,M);await LAB.startBattle(L2);await winNow(L2);await LAB.endBattle(L2);await LAB.startBattle(L2);check(v(L2).rec.spawn[0].id==='ep1t_SYN_B4','원래 편성으로 돌아오면 이어 감 (보스 전투)');
end=await winNow(L2);d=LAB.read(L2);check(end==='win'&&d.labCh.done[3]&&d.labCh.boss[3].includes('ep1t_SYN_B4')&&d.labCh.rewards[3].gold===30,'CH3 완료: 보스 처치 기록 (군단장), 보상 1번');
cv=LAB.chapterView(L2);check(cv.next===null&&cv.list.every(c=>c.state==='done'),'모든 챕터 완료');
// 편성 없는 챕터는 시작 안 함
{const Mx=JSON.parse(JSON.stringify(M0));const L3=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L3,Mx);await LAB.newChar(L3,'tao',{master:Mx.id,baseSet:true});check((await LAB.startChapter(L3,1)).why==='no-plan','편성이 없으면 챕터 시작 안 함 (추정 편성 없음)')}
done('6차 EP1 챕터 플레이 엔진')})();
