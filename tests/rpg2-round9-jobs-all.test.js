// 9차: 전체 직업 경로 검증 — 모든 마지막 단계 직업까지 경로마다 Lv50(시험 설정: 경험치 직접 넣음)에서 전직 → 
//   ① 전직 모두 성공 ② 연결된 특수·패시브는 경로 직업 것만, 효과 = 원본 문구 분류 결과 그대로 ③ 가진 v12 스킬 = 경로 스킬 칸, 모두 장착 가능
//   (32개 경로를 한 프로세스에서 이어 만들어, 앞 캐릭터가 전직으로 등록한 스킬이 새 캐릭터 기본 세트에 섞이던 결함을 재현·고정)
//   ④ 경로의 모든 공격 스킬을 실제 판정으로 한 번씩 발동(미니게임 결과만 성공 고정, 전투 공식 그대로) ⑤ 조건 없는 공격력 보정 특수는 쓰면 보정이 문구 값만큼 바뀜.
// 기본: 합성 v12(tests/_synth-v12.js). 원본 검증(로컬): V12_SRC=<v12 JSON> V3_SRC=<회복 v3 JSON> JOBS_OUT=<결과 JSON> — 원본 수치는 저장소에 남기지 않음.
'use strict';
const {check,done}=require('./_util');const fs=require('fs');
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),PL=require('../rpg2/lab-plan.js'),V12=require('../rpg2/lab-v12.js'),F2=require('../rpg2/lab-fx2.js'),F3=require('../rpg2/lab-fx3.js'),J6=require('../rpg2/lab-jobs6.js');
const {synthV12,V3}=require('./_synth-v12');
function mkLs(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return {request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}}}
const FIX=require('./fixtures/ep1-synthetic.json');const M0=LM.build(FIX).master;const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
const M=PL.attach(M0,PL.build(M0,PL.parseCsv(CSV).rows)).master;
const SRC=process.env.V12_SRC?JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8')):synthV12();const RV3=process.env.V3_SRC?JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8')):V3;const C=V12.convert(SRC);
const v=L=>LAB.battleView(L);
async function toEnd(L){let x=v(L);for(let i=0;i<400&&!x.rec.end;i++){if(x.B.phase==='player'){const ids=x.rec.skills.filter(id=>id!==LAB.superId(LAB.read(L).cls)&&x.B.canUse(id).ok);if(!ids.length)break;await LAB.act(L,{kind:'atk',skill:ids[0],mg:'success'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'great'},x.n,x.rec.bid);x=v(L)}
 if(!v(L).rec.end){await LAB.kingdom(L)}else await LAB.endBattle(L)}
const out={src:process.env.V12_SRC?'원본':'합성',version:C.version,paths:[],skills:{fired:0,blocked:{},total:0},fx:{checked:0,mismatch:[]},adv:{ok:0,fail:[]},offPath:0,unusable:{}};
(async()=>{
 const L0=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L0,M);LAB.useJobs(L0,C,{});const T=L0.jobs.tree;const maxTier=Math.max(...T.map(n=>n.tier|0));
 const pathOf=n=>{const p=[n];let c=n;while(c.parent){c=T.find(x=>x.id===c.parent);if(!c)break;p.unshift(c)}return p.filter(x=>(x.tier|0)>=1)};
 const leaves=T.filter(n=>n.tier===maxTier);const fired=new Set(),allPathAtk=new Set();
 for(const leaf of leaves){const path=pathOf(leaf);const cls=leaf.base;const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,M);LAB.useJobs(L,C,{});L.jobs.policy=F3.policyFromV3(RV3);await LAB.newChar(L,cls,{master:M.id,baseSet:true});   /* 시험판 순서: 묶음(v12) 연결 뒤 캐릭터 생성 */
  await L.SAVE.tx('t-exp',d=>{d.exp=99999999;return {ok:true}});const row={cls,leaf:leaf.name,path:path.map(n=>n.name),adv:[],fx:0,atk:0,fired:0};
  for(const n of path){const a=await LAB.advanceJob6(L,n.id,[n.quest&&n.quest.id].filter(Boolean));row.adv.push(a.ok?'ok':a.why);if(a.ok)out.adv.ok++;else out.adv.fail.push(cls+':'+n.name+':'+a.why)}
  const d=LAB.read(L);const rec=d.labFx&&d.labFx.groups?d.labFx:null;
  const groups=(J6.fxGroupsFor(C,d,T).groups);row.fx=groups.length;
  for(const g of groups){if(!row.path.includes(g.job))out.offPath++;out.fx.checked++;if(g.kind==='super'){const sx=C.supers.find(x=>g.id==='sup:'+x.id);const c=sx&&F3.classifySuper?F3.classifySuper(sx.effect):null;if(!sx||(c&&JSON.stringify(c.effects)!==JSON.stringify(g.effects)))out.fx.mismatch.push(g.id);continue}
   const src=C.specials.concat(C.passives).find(x=>'v12:'+x.id===g.id);const c=F2.classify(src&&src.text);if(JSON.stringify(c.effects)!==JSON.stringify(g.effects))out.fx.mismatch.push(g.id)}
  const all=J6.attacksFor(C,cls,path,50);const uu=new Map(J6.register(C,require('../rpg2/data.js'),all).no.map(x=>['v12:'+x.entry,x.why]));for(const [k,w] of uu)out.unusable[k]=w;   /* 엔진에 없는 모양(원본 규칙 없음): 효과를 지어내지 않고 '사용 불가(엔진 미지원)' 로 표시 */
  const want=all.map(a=>'v12:'+a.entry).filter(x=>!uu.has(x));want.forEach(x=>allPathAtk.add(x));const own=(d.owned||[]).filter(x=>/^v12:/.test(x));row.atk=want.length;
  row.ownMatch=want.every(x=>own.includes(x))&&own.every(x=>want.includes(x));
  // 경로의 공격 스킬마다: 장착 → 전투 → 그 스킬로 실제 판정
  for(const id of want){if(fired.has(id))continue;const e=await LAB.equipSkill(L,id);if(!e.ok&&!LAB.read(L).skills.includes(id)){out.skills.blocked[id]='equip:'+e.why;continue}
   await LAB.setHunt(L,{region:M.regions[0].id,kind:'region'}).catch(()=>{});const s=await LAB.startBattle(L);if(!s.ok){out.skills.blocked[id]='start:'+s.why;continue}
   let x=v(L);let ok=false;for(let i=0;i<40&&!x.rec.end&&!ok;i++){if(x.B.phase==='player'){if(x.B.canUse(id).ok){const r=await LAB.act(L,{kind:'atk',skill:id,mg:'success'},x.n,x.rec.bid);ok=r.ok&&v(L).rec.acts.some(a=>a.skill===id)}else{out.skills.blocked[id]='canUse:'+x.B.canUse(id).why;break}}else await LAB.act(L,{kind:'def',tier:'great'},x.n,x.rec.bid);x=v(L)}
   if(ok){fired.add(id);row.fired++;delete out.skills.blocked[id]}await toEnd(L);await L.SAVE.tx('t-heal',dd=>{dd.hp=dd.maxHp;dd.mp=dd.maxMp;return {ok:true}})}
  // 조건 없는 공격력 보정 특수: 사용 전후 보정 차이 = 문구 값
  const sp=groups.filter(g=>g.kind==='special'&&g.effects.length&&g.effects.every(e=>(e.type==='atkPct'||e.type==='dmgPct')&&!e.cond));
  for(const g of sp){await LAB.startBattle(L);let x=v(L);for(let i=0;i<5&&x.B.phase!=='player'&&!x.rec.end;i++){await LAB.act(L,{kind:'def',tier:'great'},x.n,x.rec.bid);x=v(L)}
   if(x.rec.end||!x.rec.fx3){await toEnd(L);continue}const before=x.B.player.dmgPct;const r=await LAB.act(L,{kind:'fx3',id:g.id},x.n,x.rec.bid);const after=v(L).B.player.dmgPct;const want=g.effects.reduce((s,e)=>s+e.v,0);
   (row.spCheck=row.spCheck||[]).push({id:g.id,ok:r.ok&&after-before===want,delta:after-before,want});await toEnd(L)}
  // 3차 전직(Lv45) 뒤 초필살기: 게이지 100(시험 설정) → 실제 판정으로 사용, 경로 초필살 효과 묶음이 그 공격에 연결
  {await L.SAVE.tx('t-sg',dd=>{dd.sg.g=100;dd.hp=dd.maxHp;dd.mp=dd.maxMp;return {ok:true}});const s=await LAB.startBattle(L);let x=v(L);for(let i=0;i<5&&x.B.phase!=='player'&&!x.rec.end;i++){await LAB.act(L,{kind:'def',tier:'great'},x.n,x.rec.bid);x=v(L)}
   const sup=(x.rec.fx3&&x.rec.fx3.groups||[]).filter(g=>g.kind==='super');const g0=LAB.read(L).sg.g;const r=s.ok&&!x.rec.end?await LAB.act(L,{kind:'super',mg:'success'},x.n,x.rec.bid):{ok:false,why:'start'};const y=v(L);
   row.super={ok:!!r.ok,why:r.why||null,groups:sup.length,linked:sup.every(g=>(y.rec.fx3use||[]).some(u=>u.id===g.id)),acted:y.rec.acts.some(a=>a.kind==='super'),gauge:[g0,LAB.read(L).sg.g]};await toEnd(L)}
  out.paths.push(row)}
 out.skills.total=allPathAtk.size;out.unusableN=Object.keys(out.unusable).length;out.skills.fired=fired.size;
 check(leaves.length>0&&out.adv.fail.length===0,`마지막 단계 경로 ${leaves.length}개 모두 전직 성공 (${out.adv.ok}번) ${out.adv.fail.slice(0,3).join(' ')}`);
 check(out.offPath===0,'연결된 특수·패시브는 모두 경로 직업 것');
 check(out.fx.mismatch.length===0,`연결 효과 = 원본 문구 분류 결과 (${out.fx.checked}개) ${out.fx.mismatch.slice(0,3).join(' ')}`);
 check(out.paths.every(r=>r.ownMatch),'가진 v12 스킬 = 경로 스킬 칸 (모든 경로)');
 const blocked=Object.entries(out.skills.blocked);
 check(blocked.length===0&&out.skills.fired===out.skills.total,`경로 공격 스킬(엔진 사용 가능) ${out.skills.total}개 중 ${out.skills.fired}개 실제 판정 발동 · 엔진 미지원 표시 ${out.unusableN}개${blocked.length?' · 못 씀 '+blocked.slice(0,4).map(b=>b.join('=')).join(' '):''}`);
 const spc=out.paths.flatMap(r=>r.spCheck||[]);check(spc.length>0&&spc.every(s=>s.ok),`공격력 보정 특수 ${spc.length}개: 사용 전후 보정 차이 = 문구 값 ${spc.filter(s=>!s.ok).slice(0,3).map(s=>s.id+':'+s.delta+'/'+s.want).join(' ')}`);
 const su=out.paths.map(r=>r.super);check(su.every(x=>x.ok&&x.acted&&x.linked&&x.groups>0&&x.gauge[1]<x.gauge[0]),`3차 전직 뒤 초필살기 ${su.filter(x=>x.ok).length}/${su.length} 경로 실제 사용·경로 초필살 효과 연결·게이지 소모 ${JSON.stringify(su.find(x=>!(x.ok&&x.acted&&x.linked&&x.groups>0))||'')}`);
 if(process.env.JOBS_OUT)fs.writeFileSync(process.env.JOBS_OUT,JSON.stringify(out,null,1));
 done('9차 전체 직업 경로·스킬·효과')})().catch(e=>{console.error(e);process.exit(1)});
