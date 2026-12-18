/* 두뇌 RPG · 4차 시험 환경 실제 플레이 경로 (lab/rpg2-lab.html 전용, 운영 화면에서 싣지 않음)
   - 공격·강화·필살·초필살기는 기존 신규 미니게임 15종(BP2.MG2·MG2UI)을 그대로 쓴다. 출제·난이도(스킬 등급 × 연령)·결과(성공·실패·시간 초과)는 기존 규칙 그대로.
     초필살기는 필살기 등급(ult) 미니게임.
   - 몬스터 턴은 기존 타이밍 방어 게이지(BP2.DEF·DEFUI) 그대로 (몬스터 레벨별 게이지).
   - 문제·진행 스냅숏·결과는 시험 저장의 전투 기록(labBattle.pend)에 정해지는 순간 남긴다 → 이탈·재접속 때 같은 문제를 이어 하거나 정해진 결과로 판정.
   - 판정은 LAB.act(L,{fromPend:true},n,bid) — 저장된 결과에서만 꺼낸다. 실제 플레이 캐릭터는 결과를 직접 받는 진단 경로를 쓰지 못한다 (lab.js 'real-only').
   BP2.LAB_PLAY.attack(L, host, {kind:'atk'|'super', skill}) / defend(L, host) / resume(L, host) → Promise<{ok, ...}> */
(function(root){
'use strict';
const BP2=root.BP2,LAB=BP2.LAB,MG2=BP2.MG2,D=BP2.DATA,DEF=BP2.DEF;
/* 문제 만들기 (저장 거래 안에서, 최신 저장의 출제 이력 d.hist 로): 기존 전투와 같은 MG2.pick → MG2.prepare(게임, 연령, 등급) */
function makeProblem(d,cat){if(!d.hist||typeof d.hist!=='object')d.hist={};const pool=root.__labMgPool||null;
 const id=MG2.pick(Object.assign({hist:d.hist,commit:false},pool?{pool}:{}));if(!id)throw new Error('no game');
 const o=MG2.prepare(id,d.labAge||7,cat,{hist:d.hist});let problem=o.problem;
 /* 5차 시험 후보 (P17, 시험 환경에서만): 비교한 후보 3종 중 추천 '입력으로 패들을 움직인 뒤 공을 받아야 득점'(moveHit).
    ('공을 한 번 받기' 후보는 무조작 성공을 줄이지 못해 바꿈.) 문제에 넣어 저장 → 이탈·복구 뒤에도 같은 규칙. d.labOpts.pongRule 로 바꿀 수 있고 'off' 면 기존 규칙 */
 /* 2026-12-15 최종 난이도: 핑퐁 득점은 '그 랠리에서 한 번 이상 받기'(문제의 rallyHit)가 기본 — 5차 후보(moveHit)는 명시할 때만 */
 const pr=d.labOpts&&d.labOpts.pongRule!=null?d.labOpts.pongRule:'off';
 if(id==='mg2:pong'&&pr!=='off')problem=Object.assign({},problem,{q:Object.assign({},problem.q,pr==='requireHit'?{requireHit:true}:{pongRule:pr}),rule:'pong-'+pr+' (시험 후보)'});
 return {kind:'mg2',game:id,tier:cat,age:d.labAge||7,problem}}
/* 스냅숏 저장은 순서대로 하나씩 (늦게 끝난 앞선 저장이 뒤 저장을 덮지 않게) */
function queue(){let p=Promise.resolve();return f=>(p=p.then(f,f))}
const status=v=>({player:{hp:v.B.player.hp,maxHp:v.B.player.maxHp,mp:v.B.player.mp,maxMp:v.B.player.maxMp},mons:v.B.mons.map(m=>({n:m.n,lv:m.lv,hp:m.hp,maxHp:m.maxHp,dead:m.dead,target:m.uid===v.B.target}))});
const TEST=()=>root.__R2TEST===true;
/* v2.0 (PHASE 11.3): 미니게임 첫 실행 설명 — 프로필(이 브라우저 시험 저장) 단위 기록. 캐릭터를 새로 만들어도 유지. 규칙이 바뀌면 판(INTRO_VER)을 올려 다시 보여 준다.
   실제 계정이 없어서 기기 사이 동기화는 안 된다. 자동 검사(#labtest)에서는 __labFirstRun 을 켤 때만 */
const INTRO_VER=Object.freeze({_all:1});const IKEY='mgintro:v1';
function introFor(L,id){if(!root.BP2.LAB_V2_MODE||(TEST()&&!root.__labFirstRun))return null;let m={};try{m=JSON.parse(L.ls.getItem(IKEY)||'{}')||{}}catch(e){m={}}const ver=INTRO_VER[id]||INTRO_VER._all;
 return {seen:m[id]===ver,ver,mark:()=>{let x={};try{x=JSON.parse(L.ls.getItem(IKEY)||'{}')||{}}catch(e){}x[id]=ver;try{L.ls.setItem(IKEY,JSON.stringify(x))}catch(e){}}}}
async function attack(L,host,o){const v=LAB.battleView(L);if(!v||v.missing||v.rec.end)return {ok:false,why:v&&v.missing?'master-missing':'no-battle'};
 const key={n:v.n,bid:v.rec.bid};const r=await LAB.prepPend(L,Object.assign({kind:o.kind,skill:o.skill,target:o.target||null},key),makeProblem);if(!r.ok)return r;
 if(r.cur.result==null){const P=r.prep,s=D.SKILL[r.cur.skill];let cf,rules;
  try{cf=MG2.config(P.game,P.age,P.tier);rules=MG2.rulesOf(P.game,cf,P.problem)}catch(e){return {ok:false,why:'config',err:String(e.message||e)}}
  const q=queue();let resSaved=null;const mk=Object.assign({iid:r.cur.iid,game:P.game},key);
  const out=await BP2.MG2UI.play(host,{id:P.game,cfg:cf,problem:P.problem,rules,skill:s,status:()=>status(LAB.battleView(L)||v),restore:r.cur.state||null,firstRun:r.cur.state?null:introFor(L,P.game),
   onCheckpoint:snap=>{q(()=>LAB.savePend(L,mk,{state:snap}))},
   onResult:res=>{resSaved=q(()=>LAB.savePend(L,mk,{result:MG2.toBattle(res)}))},
   manualRetry:root.__labAutoRetry===true?false:true,   /* 2026-12-15 최종 난이도: 기회가 남아도 자동 재시작 없이 '다시 도전하기' (시험 화면 v1·v2 모두) */
   autoStart:TEST()&&root.__labAuto===true,fast:TEST()&&!root.__labSlow,timeScale:TEST()&&root.__labMgScale>0?root.__labMgScale:1});
  if(out&&out.cancelled){await q(()=>null);return {ok:false,why:'cancelled'}}   // 안내 화면에서 취소 (시작 전): 판정 없음, 같은 문제가 남음
  let sv=resSaved?await resSaved:out&&out.battle?await q(()=>LAB.savePend(L,mk,{result:out.battle})):null;
  if(sv&&sv.ok===false)return sv}   // 다른 창이 미니게임을 바꿨으면 이 결과는 반영하지 않음 (stale-mg)
 return LAB.act(L,{fromPend:true},key.n,key.bid)}
async function defend(L,host){const v=LAB.battleView(L);if(!v||v.missing||v.rec.end||v.B.phase!=='monster')return {ok:false,why:'phase'};
 const key={n:v.n,bid:v.rec.bid};const r=await LAB.prepPend(L,Object.assign({kind:'def'},key),null);if(!r.ok)return r;
 if(!r.cur.done){const cfg=LAB.cfg(),attackers=v.B.alive().filter(m=>!m.frozen).length;const g=attackers&&DEF.gaugeReady(cfg)?DEF.gaugeFor(r.cur.lv,cfg):null;
  if(!g)await LAB.savePend(L,key,{tier:null});   // 얼어서 공격 없음·게이지 값 없음: 방어 없이 (기존 전투와 같음)
  else{const q=queue();let resSaved=null;const dk=Object.assign({iid:r.cur.iid},key);const el0=r.cur.state?r.cur.state.elapsed:0;
   const d=await BP2.DEFUI.play(host,g,{count:attackers,elapsed:el0,gate:!!r.cur.state,fast:TEST()&&!root.__labSlow,
    onCheckpoint:st=>{q(()=>LAB.savePend(L,dk,{state:st}))},onResult:x=>{resSaved=q(()=>LAB.savePend(L,dk,{tier:x.tier,timeout:x.timeout}))}});
   if(d&&d.cancelled){await q(()=>null);return {ok:false,why:'cancelled'}}
   const sv=resSaved?await resSaved:await q(()=>LAB.savePend(L,dk,{tier:d.tier,timeout:d.timeout}));if(sv&&sv.ok===false)return sv}}
 return LAB.act(L,{fromPend:true},key.n,key.bid)}
/* 이어 하기: 저장된 진행이 있으면 그대로 (결과가 정해졌으면 판정만), 몬스터 턴이면 방어 */
async function resume(L,host){const v=LAB.battleView(L);if(!v||v.missing||v.rec.end)return {ok:false,why:v&&v.missing?'master-missing':'no-battle'};const P=LAB.pendOf(L),cur=P&&P.cur;
 if(cur&&cur.kind!=='def'&&(cur.result!=null||cur.state!=null))return attack(L,host,{kind:cur.kind,skill:cur.skill});
 if(v.B.phase==='monster')return defend(L,host);return {ok:true,idle:true}}
const API={makeProblem,attack,defend,resume};
(root.BP2=root.BP2||{}).LAB_PLAY=API;
})(window);
