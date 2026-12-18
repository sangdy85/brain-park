// 10차: CH24 몬스터 능력치 시험 정책 (lab-tune). 원본 자료 수정 없음, 전투 기록(spawn)에 고정 → 다시 만들어도 같음, 대상 챕터만, 시험 저장만.
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),PL=require('../rpg2/lab-plan.js'),D=require('../rpg2/data.js'),TUNE=require('../rpg2/lab-tune.js'),BT=require('../rpg2/battle.js');
function mkLs(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const FIX=require('./fixtures/ep1-synthetic.json');const M0=LM.build(FIX).master;
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';const M=PL.attach(M0,PL.build(M0,PL.parseCsv(CSV).rows)).master;
(async()=>{
 check(Object.keys(TUNE.CANDS).join()==='A,B,C,D,E'&&TUNE.CANDS.B.hp===-10&&TUNE.CANDS.C.atk===-5&&TUNE.CANDS.D.hp===-20&&TUNE.CANDS.D.atk===-10&&TUNE.CANDS.E.atk===-10&&TUNE.CANDS.E.hp===0,'후보 A~E = 지시서 값');
 check(TUNE.TARGET.join()==='25','대상은 최종 보스 챕터 CH25 만 (2026-12-15 25챕터 개정, 옛 CH24)');TUNE.setTargets([24]);   // 아래 옛 검사(합성 편성 CH24)는 대상만 바꿔 그대로
 check(TUNE.of({lab:true,labOpts:{ch24:'D'}},{mode:'chapter',ch:23})===null&&TUNE.of({lab:true,labOpts:{ch24:'D'}},{mode:'region'})===null,'다른 챕터·지역 사냥에는 적용 안 함');
 check(TUNE.of({lab:false,labOpts:{ch24:'D'}},{mode:'chapter',ch:24})===null,'시험 저장이 아니면 적용 안 함');
 check(TUNE.of({lab:true,labOpts:{ch24:'A'}},{mode:'chapter',ch:24})===null,'A안(기존 유지)이면 보정 없음');
 const sp=[{uid:'m0',id:'x',hp:1000,maxHp:1000}];TUNE.apply(sp,TUNE.of({lab:true,labOpts:{ch24:'D'}},{mode:'chapter',ch:24}));
 check(sp[0].hp===800&&sp[0].maxHp===800&&sp[0].atkPct===90&&sp[0].tune==='D','D안: HP 1000→800, 공격 90%');
 // 통합: 합성 편성 CH3 을 대상으로 바꿔 실제 startBattle·전투 엔진 확인
 LM.install(M,D);const SNAP=JSON.stringify(D.MONSTERS);TUNE.setTargets([3]);
 const mk=async t=>{const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,M);await LAB.newChar(L,'sword',{master:M.id,baseSet:true});await L.SAVE.tx('t-opt',d=>{d.labOpts={ch24:t};d.labCh={cur:null,done:{1:{at:1}},fails:{},log:[],rewards:{}};return {ok:true}});return L};
 const base=require('../rpg2/data.js');
 for(const t of ['A','C','E']){const L=await mk(t);const r=await LAB.startChapter(L,3);if(!r.ok){check(false,'CH3 시작 '+r.why);continue}await LAB.startBattle(L);const v=LAB.battleView(L);const m=v.B.mons[0];const src=D.MONSTERS[m.id];const sp0=v.rec.spawn[0];
  const exp=TUNE.CANDS[t];const atkOk=JSON.stringify(m.atk)===JSON.stringify(src.atk.map(x=>Math.max(0,Math.round(x*(100+exp.atk)/100))));
  check(atkOk&&(t==='A'?sp0.tune==null:sp0.tune===t)&&src.hp[0]<=Math.round(sp0.hp/((100+exp.hp)/100))+1,`${t}안: 전투 엔진 몬스터 공격 ${JSON.stringify(src.atk)}→${JSON.stringify(m.atk)}, 기록 고정 ${sp0.tune||'-'}`);
  const again=LAB.battleView(L);check(JSON.stringify(again.B.mons.map(q=>[q.hp,q.atk]))===JSON.stringify(v.B.mons.map(q=>[q.hp,q.atk])),`${t}안: 다시 만들어도 같은 HP·공격`)}
 {const L=await mk('D');const r=await LAB.startChapter(L,1);await LAB.startBattle(L);const v=LAB.battleView(L);check(!v.rec.spawn.some(x=>x.tune)&&v.B.mons.every(q=>JSON.stringify(q.atk)===JSON.stringify(D.MONSTERS[q.id].atk)),'대상이 아닌 챕터(CH1)는 원본 그대로')}
 check(JSON.stringify(D.MONSTERS)===SNAP,'전투를 여러 번 만든 뒤에도 몬스터 자료(D.MONSTERS)는 그대로');
 // 운영 전투(atkPct 없음)는 기존과 같음
 {const B=BT.createBattle({rng:()=>0.5,player:{cls:'sword',lv:1,hp:50,maxHp:50,weaponAtk:1,def:0},skills:[],monsters:[{uid:'a',id:Object.keys(D.MONSTERS)[0],hp:10}]});check(JSON.stringify(B.mons[0].atk)===JSON.stringify(D.MONSTERS[Object.keys(D.MONSTERS)[0]].atk)&&B.mons[0].atkPct===undefined,'보정 없는 전투(운영 경로)는 공격력 그대로')}
 {const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,M);await LAB.newChar(L,'sword',{master:M.id,baseSet:true});
  const a=await LAB.setLabOpts(L,{ch24:'Z'}),b=await LAB.setLabOpts(L,{potCap:4}),c=await LAB.setLabOpts(L,{ch24:'C',potCap:2,kdCost:'D2'});
  check(!a.ok&&!b.ok&&c.ok&&JSON.stringify(LAB.read(L).labOpts)==='{"ch24":"C","potCap":2,"kdCost":"D2"}','시험 후보 설정: 틀린 값 거절, 맞는 값만 저장');
  await L.SAVE.tx('t-ch',d=>{d.labCh={cur:null,done:{},fails:{},boss:{},log:[],rewards:{}};return {ok:true}});await LAB.startChapter(L,1);const sb=await LAB.startBattle(L);const e=await LAB.setLabOpts(L,{ch24:'A'});check(!e.ok&&e.why==='battle'&&LAB.read(L).labOpts.ch24==='C','전투 중에는 후보를 바꾸지 않음 '+JSON.stringify([sb.ok,sb.why,e.why]))}
 TUNE.setTargets([24]);done('10차 CH24 시험 정책');
})().catch(e=>{console.error(e);process.exit(1)});
