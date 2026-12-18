// 4차 EP1 시험 마스터 화면 검사 (lab/rpg2-lab.html 실제 플레이 모드, Chromium). 기본은 합성 자료(tests/fixtures/ep1-synthetic.json).
//   로컬 화면 캡처: EP1_JSON=원본경로 LAB_SHOT_DIR=폴더 node tests/rpg2-lab-master-ui.test.js
// 원본 파일 선택 → 마스터 캐릭터 → 지역 고르기 → 실제 미니게임으로 전투 → 시험 몬스터 보상 → 새로고침 뒤 마스터 유지 → 모바일 390px
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const path=require('path'),fs=require('fs');
const PORT=+process.env.PORT||8894,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest`;const SHOT=process.env.LAB_SHOT_DIR||null;
const SRC=process.env.EP1_JSON&&fs.existsSync(process.env.EP1_JSON)?process.env.EP1_JSON:path.join(__dirname,'fixtures/ep1-synthetic.json');const SYN=/synthetic/.test(SRC);
const FAST=['mg2:stroop','mg2:oddone','mg2:anagram'];
const st=p=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);if(!d)return null;const B=d.labBattle;return {cls:d.cls,master:d.labMaster,pick:d.labPick,gold:d.gold,exp:d.exp,skills:d.skills,battle:B&&{bid:B.bid,end:B.end,spawn:B.spawn.map(m=>m.id)},loaded:!!L.master}});
async function open(ctx,errs){const p=await ctx.newPage();p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.evaluate(f=>{window.__labMgPool=f},FAST);return p}
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:120000});
async function turn(p,SOLVE){await p.waitForSelector('[data-use]:not([disabled]),#sup:not([disabled])',{timeout:30000});const sel=(await p.$('#sup:not([disabled])'))?'#sup':'[data-use]:not([disabled])';await p.click(sel);
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});const id=await p.evaluate(()=>__m2.S.id);await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done',null,{timeout:15000});
 try{await SOLVE[id]()}catch(e){}await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
 for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p)}
const shot=(p,n)=>SHOT?p.screenshot({path:path.join(SHOT,n)}):null;

(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{
 const ctx=await br.newContext({viewport:{width:1280,height:900},serviceWorkers:'block',deviceScaleFactor:SHOT?2:1});const p=await open(ctx,errs);
 const SOLVE={'mg2:stroop':()=>PLAY.LG.solveStroop(p,PLAY.LG.input(p,null),false),'mg2:anagram':()=>PLAY.LG.solveAnagram(p,PLAY.LG.input(p,null),false),'mg2:oddone':()=>PLAY.LG.solveOdd(p,PLAY.LG.input(p,null))};
 check(!!(await p.$('#mfile'))&&!(await p.$('#usem')),'마스터를 안 불러왔을 때: 파일 선택만 보이고 기본 사냥 그대로');
 await p.setInputFiles('#mfile',SRC);await p.waitForSelector('#usem');
 const keyLen=await p.evaluate(()=>(window.__lab.L.ls.getItem('master:ep1')||'').length);check(keyLen>0,'불러온 원본은 이 브라우저 시험 저장 공간(bp2lab:)에만 ('+keyLen+'자)');
 const prodKeys=await p.evaluate(()=>Object.keys(localStorage).filter(k=>!/^bp2lab/.test(k)&&/master|ep1/i.test(k)));check(prodKeys.length===0,'운영 키에는 아무것도 쓰지 않음');
 await shot(p,'m1-master-loaded.png');
 await p.selectOption('#age','8');await p.click('[data-c="sword"]');await p.waitForSelector('#region');
 let s=await st(p);check(s.master==='ep1-v2-test'&&s.skills.length===4,'마스터 캐릭터 (기본 스킬 4종 시작 선택)');
 await p.click('#bstart');await p.waitForFunction(()=>!window.__lab.busy);check(/사냥 지역을 먼저/.test(await p.textContent('#log'))&&!(await st(p)).battle,'지역을 안 고르고 시작하면 안내, 전투 없음');
 const lockInfo=await p.evaluate(()=>({dis:document.querySelectorAll('#region option[disabled]').length,all:document.querySelectorAll('#region option').length,ch:document.querySelectorAll('#chapters tr[data-ch]').length,nch:window.__lab.L.master.chapters.length}));
 check(lockInfo.dis===lockInfo.all-1&&lockInfo.ch===lockInfo.nch,'지역 잠금 표시(첫 지역만 열림) · 챕터 진행 표 '+JSON.stringify(lockInfo));
 const regs=await p.$$eval('#region option',o=>o.map(x=>x.value));await p.selectOption('#region',regs[0]);await p.click('#hset');await idle(p);
 await p.click('#bstart');await p.waitForFunction(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labBattle&&!d.labBattle.end});s=await st(p);
 check(s.battle.spawn.every(id=>/^ep1t_/.test(id)),'첫 전투: 시험 마스터 몬스터 ('+s.battle.spawn.length+'마리)');await shot(p,'m2-battle.png');
 const g0=s.gold;let end=null;for(let i=0;i<30;i++){s=await st(p);if(s.battle.end){end=s.battle.end;break}await turn(p,SOLVE)}
 check(end==='win'||end==='lose','실제 미니게임·방어 게이지로 전투 끝 ('+end+')');s=await st(p);if(end==='win')check(s.gold>g0&&s.exp>0,'승리 보상 (골드 '+g0+'→'+s.gold+', 경험치 '+s.exp+')');
 await shot(p,'m3-after.png');
 // 보스 도전 (실제 미니게임): 첫 지역 돌파를 시험 설정으로 기록(처치 수) → 다음 지역 열림 → 보스 도전 1전투
 await p.evaluate(()=>{const {L,LAB}=window.__lab;const M=L.master;const ids=window.BP2.LAB_MASTER.clearOf(M,M.regions[0]);return L.SAVE.tx('t-clear',d=>{if(d.labBattle&&!d.labBattle.end)d.labBattle.end='lose';d.labHunt=null;ids.forEach(id=>{d.kills[id]=(d.kills[id]|0)+1});return true})});
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.evaluate(f=>{window.__labMgPool=f},FAST);if(await p.$('#bclose')){await p.click('#bclose');await idle(p)}
 const r2=await p.evaluate(()=>{const M=window.__lab.L.master;const op=window.BP2.LAB_MASTER.unlocked(M,window.__lab.LAB.read(window.__lab.L).kills);const r=M.regions.find(x=>op.includes(x.id)&&x.mons.some(id=>/군단장|최종/.test(M.monsters[id].rank)));return r&&r.id});
 check(!!r2&&!(await p.$(`#region option[value="${r2}"][disabled]`)),'첫 지역 돌파 뒤 다음 지역 선택 가능 ('+r2+')');
 await p.selectOption('#region',r2);await p.selectOption('#hkind','boss');await p.click('#hset');await idle(p);await p.click('#bstart');
 await p.waitForFunction(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labBattle&&!d.labBattle.end});
 const boss=await p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return d.labBattle.spawn.map(m=>L.master.monsters[m.id].rank)});check(boss.length===1&&/군단장|최종 보스/.test(boss[0]),'보스 도전: '+boss.join(','));
 await p.evaluate(()=>window.__lab.L.SAVE.tx('t-boss-hp',d=>{d.labBattle.spawn.forEach(m=>{m.hp=m.maxHp=Math.min(m.maxHp,6)});return true}));   // 시험 설정: 레벨 1 캐릭터가 끝까지 갈 수 있게 보스 HP 6
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.evaluate(f=>{window.__labMgPool=f},FAST);
 let bend=null;for(let i=0;i<20;i++){const x=await st(p);if(x.battle.end){bend=x.battle.end;break}await turn(p,SOLVE)}
 const after=await p.evaluate(r=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const LMx=window.BP2.LAB_MASTER;return {cleared:LMx.cleared(L.master,d.kills,L.master.regions.find(x=>x.id===r)),open:LMx.unlocked(L.master,d.kills).length,regions:L.master.regions.length,done:d.labHunt&&d.labHunt.done}},r2);
 check(bend==='win'?after.cleared&&after.done&&after.open===Math.min(after.regions,3):bend==='lose','보스 전투 끝 ('+bend+'), 승리면 그 지역 돌파 (다음 지역이 있으면 열림) '+JSON.stringify(after));await shot(p,'m6-boss.png');
 // 새로고침: 마스터 다시 설치, 같은 캐릭터 이어서
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);s=await st(p);check(s.loaded&&s.master==='ep1-v2-test','새로고침 뒤 시험 마스터 자동으로 다시 불러옴');
 // 마스터 원본을 지우면: 기록은 그대로, 진행 막고 다시 불러오라고 안내
 await p.evaluate(()=>window.__lab.L.ls.removeItem('master:ep1'));await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 check(!!(await p.$('#battle #mfile'))&&/다시 불러오세요/.test(await p.textContent('#battle')),'원본이 없으면 전투 칸에 다시 불러오기 안내 (기록 보존)');
 await p.setInputFiles('#battle #mfile',SRC);await p.waitForSelector('#bstart');s=await st(p);check(s.loaded&&s.master==='ep1-v2-test'&&!!s.battle,'다시 불러오면 같은 캐릭터·전투 기록으로 이어서');
 // 전직 특수 버튼 (시험 자리표시): Lv15 + 1차 전직 뒤 새 전투에서 행동 없이 사용
 await p.evaluate(async()=>{const {L,LAB}=window.__lab,B=window.BP2;await L.SAVE.tx('t',d=>{if(d.labBattle&&!d.labBattle.end)d.labBattle.end='win';d.exp=B.GROWTH.totalExpForLevel(15);B.GROWTH.syncLevel(d,LAB.cfg());return {ok:true}});
  await LAB.endBattle(L);await LAB.kingdom(L);const ch=B.LAB_JOBS.choices(LAB.read(L));await LAB.advanceJob(L,ch[0].id,B.LAB_JOBS.TEST_TREE.filter(n=>n.quest).map(n=>n.quest.id))});
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.evaluate(f=>{window.__labMgPool=f},FAST);await p.click('#hset');await idle(p);await p.click('#bstart');await p.waitForSelector('[data-fx]:not([disabled])');
 const n0=await p.evaluate(()=>window.__lab.LAB.battleView(window.__lab.L).n);await p.click('[data-fx]');await idle(p);
 const fx=await p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);return {n:v.n,pct:v.B.player.dmgPct,txt:document.querySelector('[data-fx]').textContent,dis:document.querySelector('[data-fx]').disabled}});
 check(fx.n===n0&&fx.pct===20&&fx.dis&&/지속 3턴/.test(fx.txt),'특수 버튼: 행동 소모 없이 피해 +20%, 지속 3턴 표시 '+JSON.stringify(fx));await shot(p,'m5-special.png');
 // 상점·물약 (시험 후보): 전투 중 '쓰기' 막힘, 사기는 화면 버튼
 await p.evaluate(()=>window.__lab.L.SAVE.tx('t-g',d=>{d.gold=(d.gold|0)+100;return true}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 /* 2026-12-15 물약 상점: 묶음 구매 → 확인창 */await p.click('[data-offer$="~1"]');await p.waitForSelector('#confirm.ps-ask');await p.click('#cyes');await idle(p);const pot=await p.evaluate(()=>({n:(window.__lab.LAB.read(window.__lab.L).labPotions||{})['hp-t1']|0,useDis:document.querySelector('[data-pu="hp-t1"]').disabled,inb:!!document.querySelector('[data-use]')}));
 check(pot.n===1&&(pot.inb?pot.useDis:true)&&(await p.$$('[data-shop]')).length===8,'상점 화면: 물약 사기, 전투 중 쓰기 막힘, 장비 진열 8 '+JSON.stringify(pot));
 // 모바일
 const m=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:SHOT?3:1});const q=await open(m,errs);
 await q.setInputFiles('#mfile',SRC);await q.waitForSelector('#usem');await q.click('[data-c="tao"]');await q.waitForSelector('#region');await q.click('#hset');await q.click('#bstart');
 await q.waitForSelector('[data-use]');const ov=await q.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);check(ov<=1,'모바일 390px: 가로 넘침 없음 ('+ov+')');await shot(q,'m4-mobile.png');
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' / '));
}catch(e){check(false,'예외: '+e.message)}finally{await br.close();srv.kill()}
done('EP1 시험 마스터 화면'+(SYN?'':' (원본)'))})();
