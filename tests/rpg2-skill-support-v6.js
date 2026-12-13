// 6차: 스킬 원본 대조표 (CI 아님, 원본 필요). 공격 256칸 + 특수 24·패시브 32·초필살기 32·신화 24 → 5단계 상태
//   V12_SRC=... [FX3_SUPPORT=5차 fx3-battle-support.json] OUT=... node tests/rpg2-skill-support-v6.js
// 공격 칸: 확정 엔진 스킬(기본 1세트)과 값 대조 / 그 밖의 칸은 시험 엔진 스킬로 바꿔 격리 시험 전투에서 실제 타격(피해 범위·대상 수·빙결)을 확인한다.
// '완전 지원' = 효과 절이 모두 확정 엔진 경로이고 실제 전투에서 확인됨. 후보 판정기 경로(lab-fx4)·대상별 배율은 '일부 지원'.
'use strict';
const fs=require('fs');const LAB=require('../rpg2/lab.js'),GR=require('../rpg2/growth.js'),D=require('../rpg2/data.js'),V=require('../rpg2/lab-v12.js'),F4=require('../rpg2/lab-fx4.js');
function mkLs(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(nm,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const J=JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8'));const C=V.convert(J);
const ENG=D.SKILLS.filter(s=>!s.lab);const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function engineMatch(a){if(a.stage!==0||!/_base_0[1-4]$/.test(a.id))return null;return ENG.find(s=>s.cls===a.cls&&s.cat===a.cat)||null}
// 격리 전투: 대상 n 마리, 큰 HP, 미니게임 성공 고정. 타격 기록 반환
async function fire(cls,skillId,nT,times){const L=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L,cls);
 await L.SAVE.tx('s',d=>{d.skills=[skillId];d.owned=[skillId];return {ok:true}});
 // MP 가 모자라면 새 전투 (전투 기록을 버림: 시험 스크립트 전용). 대상 n 마리 큰 HP
 const fresh=async()=>{await L.SAVE.tx('r',d=>{d.labBattle=null;d.mp=null;d.hp=null;if(d.labHunt)d.labHunt.done=false;return {ok:true}});const s=await LAB.startBattle(L);if(!s.ok)throw new Error('start '+s.why);
  await L.SAVE.tx('m',d=>{const b=d.labBattle;const m0=b.spawn[0];b.spawn=Array.from({length:nT},(_,i)=>Object.assign({},m0,{uid:'t'+i,hp:99999,maxHp:99999}));return {ok:true}})};
 await fresh();const out=[];for(let i=0;i<times;i++){let v=LAB.battleView(L);if(v.rec.end||!v.B.canUse(skillId).ok&&v.B.phase==='player'){await fresh();v=LAB.battleView(L)}if(v.B.phase!=='player'){await LAB.act(L,{kind:'def',tier:'evade'},v.n,v.rec.bid);v=LAB.battleView(L);if(!v.B.canUse(skillId).ok){await fresh();v=LAB.battleView(L)}}
  const r=await LAB.act(L,{kind:'atk',skill:skillId,mg:'success'},v.n,v.rec.bid);if(!r.ok){out.push({err:r.why,i,phase:v.B.phase,mp:v.B.player.mp});break}const B=LAB.battleView(L).B;const l=B.log.filter(x=>x.t==='atk').pop();out.push({hits:(l&&l.hits)||[],status:(l&&l.status)||[]})}
 return out}
(async()=>{const rows=[];const S=GR.skillMult(1);
 for(const a of C.attacks){const em=engineMatch(a);let o={},run=null;
  if(em){const diff=[];if(!eq(em.dmg,a.normal))diff.push(`일반 ${a.normal.join('~')}→확정 ${em.dmg.join('~')}`);const ec=em.crit||em.dmg;if(!eq(ec,a.critical))diff.push(`크리 ${a.critical.join('~')}→확정 ${ec.join('~')}`);o.confirmedDiff=diff;o.engineId=em.id}
  const conv=F4.toEngineSkill(a);let sid=em?em.id:null;if(!em&&conv.ok){D.SKILL[conv.skill.id]=conv.skill;sid=conv.skill.id}
  if(sid){const sk=D.SKILL[sid];const res={};let ok=true;const lo=Math.floor(Math.min(...sk.dmg)*S)-1,hiAll=Math.ceil(Math.max(...(sk.crit||sk.dmg))*S)+1;
   for(const nT of [1,2,3]){const shots=await fire(a.cls,sid,nT,30);const errs=shots.filter(x=>x.err);if(errs.length){ok=false;res[nT]={err:errs[0]};continue}
    const uids=new Set(),raws=[];let frz=0;shots.forEach(s=>{s.hits.forEach(h=>{if(!h.miss){uids.add(h.uid);raws.push(h.raw)}});frz+=s.status.filter(x=>x.freeze).length});
    const multi=!!(sk.aoe||sk.volley||sk.rain);const tgtOk=multi?uids.size===nT:uids.size===1;
    const per=sk.aoe&&sk.aoe.type==='pct'&&nT>1?sk.aoe.pct[nT]:sk.aoe&&sk.aoe.type==='split'?1/nT:1;const rngOk=sk.volley||sk.rain?true:raws.every(x=>x>=lo*per-1&&x<=hiAll*per+1);
    res[nT]={targets:uids.size,tgtOk,rngOk,minRaw:Math.min(...raws),maxRaw:Math.max(...raws),freeze:frz};if(!tgtOk||!rngOk)ok=false;if(sk.status&&sk.status.freeze&&nT===1&&!frz)ok=false}
   run=res;o.verified=ok}
  const c=F4.classifyAttack(a,o);c.run=run;c.engine=em?em.id:conv.ok?conv.skill.id:null;c.mp=a.mp;c.K=a.K;rows.push(c)}
 const sum={};for(const r of rows){sum[r.status]=(sum[r.status]||0)+1}
 const byCls={};for(const r of rows){const k=r.cls;byCls[k]=byCls[k]||{};byCls[k][r.status]=(byCls[k][r.status]||0)+1}
 // 특수·패시브·초필살기·신화: 5차 시험 전투 결과 + 6차 후보 판정기
 const CAND_T=new Set(['critPp','accPp','evadePp','defPenPct','delayChance','enemyAtkDebuff','debuffPp','resistPp']);const POL_T=new Set(['maxHpPct','maxHpMul','maxMpMul']);
 const POL_WHY=/원소|정령|기계|드론|소환|사신|무기 변경|영력|선택|생기|씨앗|음양|결계|검 상태|MP 대체/;const CAND_WHY=/직업 자원|표식|화상|지속 피해|상태 이상|저항|행동 지연/;
 let other=[];if(process.env.FX3_SUPPORT&&fs.existsSync(process.env.FX3_SUPPORT)){const R5=JSON.parse(fs.readFileSync(process.env.FX3_SUPPORT,'utf8'));
  other=R5.rows.map(r=>{const eff=Object.entries(r.effects||{});const un=r.unsupported||[];let st;const why=[];
   const conf=eff.filter(([,s])=>s==='실전 확인').length,cond=eff.filter(([,s])=>/조건 미충족/.test(s)).map(([t])=>t),notl=eff.filter(([,s])=>/연결 안 됨/.test(s)).map(([t])=>t);
   const pol=notl.filter(t=>POL_T.has(t)).concat(un.filter(u=>POL_WHY.test(u)));const cand=notl.filter(t=>CAND_T.has(t)).concat(un.filter(u=>CAND_WHY.test(u)&&!POL_WHY.test(u)));const none=notl.filter(t=>!POL_T.has(t)&&!CAND_T.has(t)).concat(un.filter(u=>!POL_WHY.test(u)&&!CAND_WHY.test(u)));
   if(pol.length){st='policy';why.push('정책 결정 필요: '+pol.join(' / '))}
   else if(!eff.length&&none.length){st='unsupported';why.push('규칙 없음: '+none.join(' / '))}
   else if(none.length){st='partial';why.push('일부 절 규칙 없음: '+none.join(' / '))}
   else if(cand.length){st='partial';why.push('후보 판정기 경로만: '+cand.join(' / '))}
   else if(cond.length){st='unverified';why.push('조건이 짧은 시험 전투에서 안 생김: '+cond.join(', '))}
   else st=conf?'full':'unverified';
   return {src:r.src,kind:r.kind,cls:r.cls,job:r.job,text:r.text,status:st,why,battle5:r.battle}})}
 const sum2={};for(const r of other){const k=r.kind;sum2[k]=sum2[k]||{};sum2[k][r.status]=(sum2[k][r.status]||0)+1}
 const P=F4.paramsFromV12(J);
 fs.writeFileSync(process.env.OUT,JSON.stringify({note:'6차 스킬 원본 대조 (시험). 상태: full 완전 지원 · partial 일부 지원 · unverified 구현됐으나 실제 발동 미검증 · unsupported 미지원 · policy 정책 결정 필요',
  params:P,attack:{total:rows.length,summary:sum,byCls},others:sum2,K:'원본 고유 위력 계수 K 는 확정 엔진에 없음 (전 칸 공통, 정책 결정 필요)',rows,otherRows:other},null,1));
 console.log(JSON.stringify({attack:sum,byCls,others:sum2},null,1))})();
