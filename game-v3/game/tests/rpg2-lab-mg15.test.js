// 4차 후속: 실제 미니게임 15종 × (성공·실패·시간 초과·이탈→복구) 실제 입력 검사 (시험 화면 실제 플레이 모드, Chromium)
//   LAB_PLAY_ALL=1 → 15종 전부, 없으면 빠른 3종 (CI). 결과: LAB_MG15_OUT=파일 (JSON). LAB_MG15_MOBILE=1 → 휴대폰 크기·터치 흉내
// 실제 입력: 성공 = 기존 15종 UI 검사의 입력 풀이 함수, 실패 = 화면의 '포기' 버튼 두 번, 시간 초과 = 아무 입력 없이 시간이 흐르게(시험 배속), 이탈 = 새로고침 → '이어서 하기' → 풀이.
// 나이 6~10·스킬 등급(보조·주·강화·필살기)을 게임마다 돌려 가며 실제 출제 설정을 기록. 강제 결과 입력(진단)은 쓰지 않는다.
// 준비(시험 설정, 기록함): 합성 EP1 마스터 캐릭터(기본 스킬 4종), 몬스터 HP 999, 매 턴 전 HP·MP 가득(전투 기록의 마지막 판정 값도), 같은 게임 연속 출제를 위해 출제 이력 비움.
'use strict';
const {chromium,ctxOpts}=require('./_pw');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const path=require('path'),fs=require('fs');
const PORT=+process.env.PORT||8898,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest`;const J=JSON.stringify;
const ALL=!!process.env.LAB_PLAY_ALL;const FX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
function solvers(p){const io={pz:PLAY.PZ.pointer(p,null),mm:PLAY.MM.input(p,null),ph:PLAY.PH.input(p,null),lg:PLAY.LG.input(p,null)};
 return {'mg2:pattern':()=>PLAY.PZ.playPattern(p,io.pz),'mg2:balance':()=>PLAY.PZ.playBalance(p,io.pz),'mg2:longcat':()=>PLAY.PZ.playLongcat(p,io.pz,'key'),'mg2:connect':()=>PLAY.PZ.playConnect(p,io.pz),'mg2:ubongo':()=>PLAY.PZ.playUbongo(p,io.pz),
  'mg2:cardmatch':()=>PLAY.MM.solveCards(p,io.mm),'mg2:instantmemory':()=>PLAY.MM.solveInstant(p,io.mm),'mg2:colorsequence':()=>PLAY.MM.solveColor(p,io.mm),
  'mg2:angle':()=>PLAY.PH.solveAngle(p,io.ph,'btn'),'mg2:stacktower':()=>PLAY.solveStack(p),'mg2:pong':()=>PLAY.solvePong(p),
  'mg2:stroop':()=>PLAY.LG.solveStroop(p,io.lg,false),'mg2:anagram':()=>PLAY.LG.solveAnagram(p,io.lg,false),'mg2:wordsearch':()=>PLAY.LG.solveWords(p,io.lg),'mg2:oddone':()=>PLAY.LG.solveOdd(p,io.lg)}}
const prep=async(p,age)=>{await p.evaluate(a=>{const {L}=window.__lab;return L.SAVE.tx('test-prep',d=>{d.labAge=a;d.hist={};/* 같은 게임을 연속으로 고르게 출제 이력만 비움 (시험 설정) */const B=window.BP2;d.hp=B.STORE.maxHp(d);d.mp=B.STORE.maxMp(d,window.__lab.LAB.cfg());
 if(d.labBattle&&!d.labBattle.end){const R=d.labBattle;R.spawn.forEach(m=>{m.hp=m.maxHp=999});const last=R.acts.length?R.acts[R.acts.length-1]:null;if(last&&last.p){if(last.p.maxMp!=null)last.p.mp=last.p.maxMp;last.p.hp=last.p.maxHp}else if(R.p0.maxMp!=null)R.p0.mp=R.p0.maxMp}return true})},age);/* 시험 설정은 저장만 바꾸므로 화면을 다시 그린다 */await p.reload();await p.waitForFunction(()=>window.__labReady===true)};
async function defendAll(p){for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
 if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p)}
async function ensureBattle(p){const ok=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return !!(d.labBattle&&!d.labBattle.end)});if(ok)return;
 if(await p.$('#bclose'))await p.click('#bclose');await idle(p);if(await p.$('#hset')){await p.click('#hset');await idle(p)}await p.click('#bstart');
 await p.waitForFunction(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labBattle&&!d.labBattle.end},null,{timeout:10000});
 await p.evaluate(()=>window.__lab.L.SAVE.tx('t-hp',d=>{d.labBattle.spawn.forEach(m=>{m.hp=m.maxHp=999});return true}));await p.reload();await p.waitForFunction(()=>window.__labReady===true)}
const actCount=p=>p.evaluate(()=>window.__lab.LAB.battleView(window.__lab.L).rec.acts.filter(x=>x.kind!=='def').length);
/* 미니게임 창이 닫힌 뒤 판정 저장이 끝날 때까지 기다린 다음 마지막 공격 판정을 읽는다 (창 닫힘과 저장 사이 시간차로 이전 판정을 읽지 않게) */
let ACT0=0;const mark=async p=>{ACT0=await actCount(p)};
const lastAct=async p=>{await p.waitForFunction(c=>window.__lab.LAB.battleView(window.__lab.L).rec.acts.filter(x=>x.kind!=='def').length>c,ACT0,{timeout:10000}).catch(()=>{});return p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);const a=v.rec.acts.filter(x=>x.kind!=='def');return a.length?a[a.length-1]:null})};
async function start(p,cat){const sel=`[data-use]`;await p.waitForSelector(sel+':not([disabled])',{timeout:30000});
 const sid=await p.evaluate(c=>{const v=window.__lab.LAB.battleView(window.__lab.L);return v.rec.skills.find(s=>window.BP2.DATA.SKILL[s]&&window.BP2.DATA.SKILL[s].cat===c)},cat);
 await p.waitForSelector(`[data-use="${sid}"]:not([disabled])`,{timeout:15000}).catch(async()=>{throw new Error('skill disabled '+sid+' '+JSON.stringify(await p.evaluate(x=>{const v=window.__lab.LAB.battleView(window.__lab.L);return {can:v.B.canUse(x),mp:v.B.player.mp,maxMp:v.B.player.maxMp,phase:v.B.phase,busy:window.__lab.busy}},sid)))});
 await p.click(`[data-use="${sid}"]`);await p.waitForSelector('.m2 .m2-start',{timeout:20000}).catch(async e=>{throw new Error('no mg for '+sid+' log='+(await p.textContent('#log')).slice(0,300))});const info=await p.evaluate(()=>({id:__m2.S.id,tier:__m2.S.cfg.tier,age:__m2.S.cfg.age}));return Object.assign(info,{sid})}

(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];const out={all:ALL,rows:[]};
try{const MOB=!!process.env.LAB_MG15_MOBILE;/* 8차: LAB_MG15_MOBILE=1 → 휴대폰 화면 크기·터치 흉내(390×844, isMobile·hasTouch). 실제 기기 확인은 아님 */const ctx=await br.newContext(ctxOpts(MOB?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}:{viewport:{width:1280,height:900},serviceWorkers:'block'}));const p=await ctx.newPage();p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#mfile',FX);await p.waitForSelector('#usem');await p.click('[data-c="sword"]');await p.waitForSelector('#hset');await p.click('#hset');await idle(p);
 const SOLVE=solvers(p);const ids=ALL?Object.keys(SOLVE):['mg2:stroop','mg2:oddone','mg2:anagram'];const CATS=['sub','main','power','ult'];
 for(let i=+(process.env.LAB_MG_FROM||0);i<(process.env.LAB_MG_TO?+process.env.LAB_MG_TO:ids.length);i++){const id=ids[i],age=6+i%5,cat=CATS[i%4];const row={id,age,cat};await p.evaluate(x=>{window.__labMgPool=[x];window.__labMgScale=0},id);
  // 성공
  await ensureBattle(p);await prep(p,age);await p.evaluate(x=>{window.__labMgPool=[x]},id);await mark(p);let s=await start(p,cat);row.cfg={tier:s.tier,age:s.age};
  await p.click('.m2-start');await p.waitForFunction(()=>['memorize','play','done'].includes(__m2.S.phase),null,{timeout:15000});
  if(!/cardmatch|instantmemory|colorsequence/.test(id))await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');try{await SOLVE[id]()}catch(e){row.solveErr=e.message}
  await p.waitForFunction(()=>__m2.S.result,null,{timeout:240000}).catch(()=>{});row.success=await p.evaluate(()=>__m2.S.result);if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
  await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});row.successAct=(await lastAct(p)).mg;await defendAll(p);
  // 실패: 포기 버튼 두 번 (실제 클릭)
  await ensureBattle(p);await prep(p,age);await p.evaluate(x=>{window.__labMgPool=[x]},id);await mark(p);s=await start(p,cat);await p.click('.m2-start');await p.waitForFunction(()=>['memorize','play'].includes(__m2.S.phase),null,{timeout:15000});
  await p.click('.m2 [data-a="quit"]');await p.click('.m2 [data-a="quit"]');await p.waitForFunction(()=>__m2.S.result,null,{timeout:10000});row.fail=await p.evaluate(()=>__m2.S.result);
  await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});row.failAct=(await lastAct(p)).mg;row.failActs=await p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);return v.rec.acts.map(a=>a.kind+':'+(a.mg||a.tier)).join(',')+' n='+v.n});await defendAll(p);
  // 시간 초과: 입력 없이 (시험 배속 40배)
  await ensureBattle(p);await prep(p,age);await p.evaluate(x=>{window.__labMgPool=[x];window.__labMgScale=40},id);await mark(p);s=await start(p,cat);await p.click('.m2-start');
  await p.waitForFunction(()=>__m2.S.result,null,{timeout:90000}).catch(()=>{});row.timeout=await p.evaluate(()=>__m2.S.result||'no-timer');if(row.timeout==='no-timer')await p.evaluate(()=>__m2.S.giveUp());
  await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});row.timeoutAct=(await lastAct(p)).mg;await p.evaluate(()=>{window.__labMgScale=0});await defendAll(p);
  // 이탈 → 복구: 시작·체크포인트 뒤 새로고침 → 같은 게임 '이어서 하기' → 풀이 → 판정 1번
  await ensureBattle(p);await prep(p,age);await p.evaluate(x=>{window.__labMgPool=[x]},id);await mark(p);s=await start(p,cat);await p.click('.m2-start');
  await p.waitForFunction(()=>['memorize','play'].includes(__m2.S.phase),null,{timeout:15000});
  await p.waitForFunction(()=>{const P=window.__lab.LAB.pendOf(window.__lab.L);return P&&P.cur&&P.cur.state},null,{timeout:8000}).catch(()=>{});
  const {n:n0,a0}=await p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);return {n:v.n,a0:v.rec.acts.filter(x=>x.kind!=='def').length}});const st0=await p.evaluate(()=>{const P=window.__lab.LAB.pendOf(window.__lab.L);return {iid:P.cur.iid,state:!!P.cur.state,game:P.cur.game}});
  await p.reload();await p.waitForFunction(()=>window.__labReady===true);
  // 체크포인트 전 이탈이면 저장된 진행이 없어 자동으로 열리지 않는다 → 같은 스킬을 다시 누르면 같은 문제(준비된 문제 재사용)
  if(!st0.state){await idle(p);await p.evaluate(x=>{window.__labMgPool=[x]},id);await p.click(`[data-use="${s.sid}"]`)}
  await p.waitForSelector('.m2',{timeout:15000});
  const gate=await p.evaluate(()=>({id:__m2.S.id,gate:!!(__m2.gate&&__m2.gate.on),iid:window.__lab.LAB.pendOf(window.__lab.L).cur.iid}));row.leave={checkpoint:st0.state,sameGame:gate.id===id&&st0.game===id,sameInstance:gate.iid===st0.iid,gate:gate.gate};
  if(!st0.state&&await p.$('.m2 .m2-start'))await p.click('.m2-start');
  if(await p.$('.m2-resume'))await p.click('.m2-resume');await p.waitForFunction(()=>['memorize','play','done'].includes(__m2.S.phase)||__m2.S.result,null,{timeout:10000});
  try{await SOLVE[id]()}catch(e){row.resumeErr=e.message}await p.waitForFunction(()=>__m2.S.result,null,{timeout:240000}).catch(()=>{});row.resume=await p.evaluate(()=>__m2.S.result);if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
  await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
  // 화면이 닫힌 뒤 판정 저장이 끝날 때까지 기다린 다음 센다 (긴 전투에서는 저장이 화면 닫힘보다 늦을 수 있음 — 5차 전체 실행에서 확인). 판정은 정확히 1번이어야 한다.
  row.resumeAct=(await lastAct(p)).mg;const n1=await p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);return {n:v.n,acts:v.rec.acts.filter(a=>a.kind!=='def').length}});
  row.leave.oneJudge=(n1.n>n0&&n1.acts===a0+1);await defendAll(p);
  out.rows.push(row);process.stderr.write(id+' ');
  check(row.cfg.age===age&&row.cfg.tier===cat,`${id}: 출제 설정 = 나이 ${age} × 등급 ${cat}`);
  check(row.success==='success'&&row.successAct==='success',`${id}: 실제 입력 풀이 → 성공 판정`);
  check(row.fail==='giveup'||row.fail==='fail',`${id}: 포기 버튼 → ${row.fail}`);check(row.failAct!=='success',`${id}: 포기 → 공격 실패 판정 (${row.failAct})`);
  check(row.timeout!=='success'&&row.timeoutAct!=='success',`${id}: 입력 없음 → ${row.timeout} (판정 ${row.timeoutAct})`);
  check(row.leave.sameGame&&row.leave.sameInstance&&(row.leave.checkpoint?row.leave.gate:true)&&row.leave.oneJudge&&row.resumeAct===row.resume,`${id}: 이탈 → 같은 게임·인스턴스 ${row.leave.checkpoint?'이어서':'(체크포인트 전) 다시 시작'} → 판정 1번 (${row.resume})`)}
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' / '));
}catch(e){check(false,'예외: '+e.message)}finally{if(process.env.LAB_MG15_OUT)fs.writeFileSync(process.env.LAB_MG15_OUT,J(out,null,1));await br.close();srv.kill()}
done('미니게임 '+(ALL?'15종':'3종')+' 실제 입력 (성공·실패·시간 초과·이탈)')})();
