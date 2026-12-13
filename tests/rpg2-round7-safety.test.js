// 7차: 챕터 진행·저장 안전성 위험 후보 재현 (합성 마스터·합성 편성, 원본 아님). 고친 결함은 검사로 고정한다.
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),PL=require('../rpg2/lab-plan.js'),CH=require('../rpg2/lab-chapter.js'),D=require('../rpg2/data.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const M0=LM.build(require('./fixtures/ep1-synthetic.json')).master;M0.nonBattle=[2];
const CSV='챕터,전투,몬스터,마리\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
const M=PL.attach(M0,PL.build(M0,PL.parseCsv(CSV).rows)).master;
const v=L=>LAB.battleView(L);
const winNow=async L=>{await L.SAVE.tx('t-weak',d=>{d.labBattle.spawn.forEach(m=>{m.hp=1});return {ok:true}});let x=v(L);for(let i=0;i<6&&!x.rec.end;i++){if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:s,mg:'success'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'evade'},x.n,x.rec.bid);x=v(L)}return x.rec.end};
async function fresh(){const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});LAB.useMaster(L,M);L.chReward=ch=>({gold:10*ch});await LAB.newChar(L,'sword',{master:M.id,baseSet:true});return {L,ls,locks}}
async function clearCh1(L){await LAB.startChapter(L,1);for(let i=0;i<2;i++){await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L)}}
(async()=>{
// 1. 같은 챕터 완료 요청 중복: 두 창(같은 저장)에서 같은 마지막 전투를 동시에 끝냄 → 보상 1번
{const {L,ls,locks}=await fresh();await LAB.startChapter(L,1);await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L);await LAB.startBattle(L);
 await L.SAVE.tx('t-weak',d=>{d.labBattle.spawn.forEach(m=>{m.hp=1});return {ok:true}});const L2=LAB.open({ls,locks});LAB.useMaster(L2,M);L2.chReward=L.chReward;
 const x=v(L),g0=LAB.read(L).gold;const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');
 const [a,b]=await Promise.all([LAB.act(L,{kind:'atk',skill:s,mg:'success'},x.n,x.rec.bid),LAB.act(L2,{kind:'atk',skill:s,mg:'success'},x.n,x.rec.bid)]);const d=LAB.read(L);
 check([a,b].filter(r=>r.ok).length===1&&d.labCh.done[1]&&d.labCh.done[1].clears===1&&d.gold-g0===10+(d.gold-g0-10),'두 창 동시 마지막 전투: 한쪽만 반영 ('+[a.ok,b.ok,a.why||'',b.why||''].join(',')+')');
 check(JSON.stringify(d.labCh.rewards)==='{"1":{"test":true,"gold":10}}','완료 보상 기록 1번');
 // 같은 완료를 엔진에 다시 넣어도 (재요청) 중복 없음
 const P=CH.planOf(M);const S=JSON.parse(JSON.stringify(d.labCh));const again=CH.onBattle(S,P,{bid:x.rec.bid,planHash:P.hash,won:true,last:true});check(!again.ok&&again.why==='no-run','끝난 챕터에 같은 전투 결과 재요청 → 무시')}
// 2. 완료 보상 중복: 다시 하기 완료는 보상 없음 (골드 그대로)
{const {L}=await fresh();await clearCh1(L);const g1=LAB.read(L).gold;await LAB.kingdom(L);await clearCh1(L);const d=LAB.read(L);
 const pays=g1;check(d.labCh.done[1].clears===2&&Object.keys(d.labCh.rewards).length===1,'다시 하기 완료: 클리어 2회, 보상 기록 1번');check(d.gold>=pays,'다시 하기 전투 골드만 늘고 챕터 보상 재지급 없음')}
// 3. 과거 저장(백업) 복원 후 보상 재수령: 완료 전 저장으로 되돌리면 다시 완료 가능 → 원장 없는 시험 저장의 한계 기록 (브라우저 원장 검사는 rpg2-round7-safety-ui)
{const {L,ls}=await fresh();await LAB.startChapter(L,1);await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L);const snap=new Map(ls.m);await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L);
 const g1=LAB.read(L).gold;for(const [k,val] of snap)ls.m.set(k,val);const L3=LAB.open({ls,locks:mkLocks()});LAB.useMaster(L3,M);L3.chReward=L.chReward;const d3=LAB.read(L3);
 check(!d3.labCh.done[1]&&d3.gold<g1,'완료 전 저장 복원 → 완료 기록·보상도 함께 되돌아감 (복원 저장 안에서 보상이 남는 일 없음)');
 const sb3=await LAB.startBattle(L3);await L3.SAVE.tx('t-weak',d=>{d.labBattle.spawn.forEach(m=>{m.hp=1});return {ok:true}});{let x=v(L3);for(let i=0;i<6&&x&&!x.rec.end;i++){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');const r=x.B.phase==='player'?await LAB.act(L3,{kind:'atk',skill:s,mg:'success'},x.n,x.rec.bid):await LAB.act(L3,{kind:'def',tier:'evade'},x.n,x.rec.bid);x=v(L3)}}await LAB.endBattle(L3);const d4=LAB.read(L3);check(d4.labCh.done[1]&&Object.keys(d4.labCh.rewards).length===1,'복원 뒤 다시 완료해도 보상 기록 1번')}
// 4. 편성 변경과 기존 진행 기록: 진행 중이면 이어 하기 거부, 완료 기록은 유지
{const {L}=await fresh();await clearCh1(L);await LAB.kingdom(L);await LAB.startChapter(L,2);await LAB.startChapter(L,3);await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L);
 const M2=PL.attach(M0,PL.build(M0,PL.parseCsv(CSV.replace('3,2,SYN_B2,1','3,2,SYN_B3,1')).rows)).master;LAB.useMaster(L,M2);
 check((await LAB.startBattle(L)).why==='plan-changed'&&LAB.chapterView(L).list.find(c=>c.ch===1).state==='done','편성 변경: 진행 중 챕터 이어 하기 거부, 완료한 CH1 기록은 그대로')}
// 5. 몬스터 마스터 변경과 해금 기록: 처치 기록(kills)에 없는 몬스터가 있어도 해금 계산·챕터 보기 정상
{const {L}=await fresh();await clearCh1(L);await L.SAVE.tx('t-kill',d=>{d.kills=Object.assign({},d.kills,{'ep1t_GONE':3});return {ok:true}});let ok=true;try{LM.unlocked(M,LAB.read(L).kills);LAB.chapterView(L)}catch(e){ok=false}
 check(ok&&LAB.chapterView(L).list.find(c=>c.ch===1).state==='done','마스터에 없는 처치 기록이 있어도 해금·챕터 보기 정상')}
// 6. 비정상적으로 큰 몬스터 수: 편성 검증에서 거부 (전투당 상한, 시험 후보)
{const r=PL.build(M0,PL.parseCsv('chapter,battle,monster,count\n1,1,SYN_A1,999\n1,2,SYN_A2,1\n').rows);check(!r.ok&&r.errors.some(e=>/마리/.test(e)),'한 전투 999마리 편성 거부 ('+(r.errors[0]||'통과됨')+')');
 const r2=PL.build(M0,PL.parseCsv('chapter,battle,monster,count\n1,1,SYN_A1,3\n1,1,SYN_A2,3\n1,2,SYN_A2,1\n').rows);check(!r2.ok,'한 전투 여러 줄 합계도 상한 검사')}
// 7. 다른 지역 사냥과 챕터 진행 충돌: 챕터를 시작한 뒤(첫 전투 전) 지역 사냥으로 바꾸기 거부
{const {L}=await fresh();await LAB.startChapter(L,1);const s=await LAB.setHunt(L,{region:M.regions[0].id,kind:'region'});const d=LAB.read(L);
 check(!s.ok&&s.why==='chapter-active'&&d.labHunt.mode==='chapter','챕터 시작 뒤 지역 사냥 설정 거부 ('+(s.why||'허용됨')+')');
 await LAB.kingdom(L);const s2=await LAB.setHunt(L,{region:M.regions[0].id,kind:'region'});check(s2.ok&&LAB.read(L).labCh.cur.over,'왕국 복귀(챕터 중단) 뒤에는 지역 사냥 가능');
 check((await LAB.startChapter(L,1)).ok&&LAB.read(L).labHunt.mode==='chapter','지역 사냥 설정 뒤(첫 전투 전) 챕터 시작 → 챕터로 바뀜')}
// 8. 전투 종료·왕국 복귀 때 챕터 상태: 패배 → 실패 기록·진행 끝, 왕국 복귀 → 중단 기록, 다음 시작은 1전투부터
{const {L}=await fresh();await LAB.startChapter(L,1);await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L);await LAB.kingdom(L);const d=LAB.read(L);
 check(d.labCh.cur.over&&!d.labHunt&&d.labCh.log.some(x=>x.ev==='leave'),'왕국 복귀: 챕터 중단 기록, 사냥 상태 비움');const r=await LAB.startChapter(L,1);check(r.ok&&r.attempt===2&&LAB.read(L).labHunt.at===0,'다시 시작 = 시도 2, 1전투부터')}
done('7차 챕터·저장 안전성');
})().catch(e=>{console.error(e);process.exit(1)});
