// 게임형 화면 전투 연출 검사 (rpg2/gui-battle.js, BT-01~BT-11). 합성 묶음(챕터1 첫 전투 몬스터 1~4마리), Chromium 실제 화면 조작.
// 확인: 고른 몬스터만 맞음 · 순서(내 공격 연출 → 몬스터 공격 안내 → 방어 게이지 → 몬스터 차례 공격) · 연출 중 스킬 다시 눌러도 판정 1번
//       · 처치된 몬스터는 공격하지 않음 · 미니게임 실패 연출 · 화면 회전 뒤 상태 유지 · 연출이 끝나도 같은 피해 숫자를 다시 띄우지 않음
//       · 같은 전투 기록을 게임 화면 끈 페이지에서 다시 계산해도 HP·MP 가 같음 (연출은 결과를 바꾸지 않음) · 화면 오류 0
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const CONTENT=require('../tools/rpg2-app-content.js');const {synthV12,V3}=require('./_synth-v12');const PLAY=require('./_mg2play');
const PORT=+process.env.PORT||8898,URL=h=>`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#${h}`;
const sha=t=>crypto.createHash('sha256').update(t).digest('hex').slice(0,16);
function bundle(ch1){const M=CONTENT.master();let pl=CONTENT.plan(M);if(ch1)pl=pl.replace(/^1,1,[^\n]*$/m,ch1);const ms=JSON.stringify(M),v=JSON.stringify(synthV12()),rv=JSON.stringify(V3);
 const b={kind:'bp2-rc-bundle',version:1,created:'2026-12-14T00:00:00.000Z',policy:'GUI 전투 검사 (합성)',data:{master:{file:'m.json',version:M.version,sha:sha(ms)},plan:{file:'p.csv',kind:'합성',sha:sha(pl)},v12:{file:'v.json',version:'synthetic-v12',sha:sha(v)},rv3:{file:'r.json',sha:sha(rv)}},master:ms,plan:pl,v12:v,rv3:rv};
 const f=path.join(os.tmpdir(),'bp2-guib-'+sha(pl)+'.json');fs.writeFileSync(f,JSON.stringify(b));return f}
async function open(br,vp,hash,bf,cls){const ctx=await br.newContext({viewport:{width:vp[0],height:vp[1]},hasTouch:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL(hash));await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#rcfile',bf);await p.waitForFunction(()=>!!document.querySelector('[data-c]'));
 if(cls){await p.click(`[data-c="${cls}"]`);await p.waitForSelector('#g-dock [data-g="adv"]')}return {p,ctx,errs}}
async function toBattle(p){await p.click('#g-dock [data-g="adv"]');await p.click('.g-mapgoal [data-gch]');await p.click('#g-chgo');
 for(let i=0;i<8;i++){const n=await p.$('.g-dlg .g-next');if(!n)break;await n.click()}await p.waitForSelector('.g-skillbar [data-use]');await p.waitForTimeout(400)}
const view=p=>p.evaluate(()=>{const v=__lab.LAB.battleView(__lab.L);return {phase:v.B.phase,end:v.rec.end||null,acts:v.rec.acts.length,mons:v.B.mons.map(m=>({uid:m.uid,hp:m.hp,dead:!!m.dead})),hp:v.B.player.hp,mp:v.B.player.mp,last:v.B.log.filter(e=>e.t==='atk').slice(-1)[0]||null}});
/* 한 턴: 대상 누르기 → 스킬 → 미니게임(성공 또는 포기) → 연출 → 방어 → 연출 */
async function turn(p,o){const io=PLAY.LG.input(p,null);
 if(o.tap){const el=await p.$(`.stage .st-mon[data-uid="${o.tap}"]`);await el.tap();await p.waitForTimeout(150)}
 await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});const dl0=await p.evaluate(()=>BP2.GUI.director.log.length);
 const bs=await p.$$('.g-skillbar [data-use]:not([disabled])');await bs[Math.min(bs.length-1,o.skill|0)].click();
 await p.waitForSelector('.m2 .m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');
 if(o.fail)await p.evaluate(()=>__m2.S.giveUp());else{const g=await p.evaluate(()=>String(__m2.problem&&__m2.problem.game||''));if(/odd/.test(g))await PLAY.LG.solveOdd(p,io);else await PLAY.LG.solveStroop(p,io)}
 await p.waitForFunction(()=>__m2.S.result||__m2.S.phase==='done',null,{timeout:60000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:30000});
 /* 연출 중 스킬 다시 누르기 (막혀야 함) */
 await p.waitForTimeout(120);const again=await p.$('.g-skillbar [data-use]');if(again)await again.click({force:true}).catch(()=>{});
 if(o.rotate)await p.setViewportSize({width:o.rotate[0],height:o.rotate[1]});
 const def=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)?'def':(!__lab.busy?'idle':null),null,{timeout:60000}).then(h=>h.jsonValue());
 const atDef=def==='def'?await p.evaluate(()=>BP2.GUI.director.log.slice()):null;
 if(def==='def')await p.evaluate(()=>{const S=window.__r2def;S.press(250/S.g.cps)});
 await p.waitForFunction(()=>!__lab.busy,null,{timeout:60000});await p.waitForTimeout(200);
 const dl=await p.evaluate(n=>BP2.GUI.director.log.slice(n).filter(x=>!x.startsWith('sfx:')),dl0);return {dl,atDef:atDef&&atDef.slice(dl0).filter(x=>!x.startsWith('sfx:')),def}}
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errsAll=[];
 try{
  // 1) 1:3 마법사(원거리) — 오른쪽 아래 몬스터를 골라 두 턴
  {const {p,ctx,errs}=await open(br,[1366,768],'labtest&tabs&gui',bundle('1,1,APP_1_1,3'),'mage');await toBattle(p);
   const v0=await view(p);const tgt=v0.mons[2].uid;
   const t1=await turn(p,{tap:tgt});const v1=await view(p);
   check(v1.last&&v1.last.hits.length&&v1.last.hits.every(h=>h.uid===tgt),'1:3 고른 몬스터만 맞음 '+JSON.stringify(v1.last&&v1.last.hits.map(h=>h.uid)));
   check(v1.mons.filter(m=>m.uid!==tgt).every(m=>m.hp===v0.mons.find(x=>x.uid===m.uid).hp),'다른 몬스터 HP 그대로');
   check(t1.atDef&&t1.atDef[0]&&t1.atDef[0].startsWith('atk:')&&t1.atDef.some(x=>x.startsWith('announce:'))&&!t1.atDef.some(x=>x.startsWith('mon:')),'방어 게이지 전: 내 공격 연출 → 몬스터 공격 안내 (몬스터 공격 연출은 아직) '+JSON.stringify(t1.atDef));
   const monN=t1.dl.filter(x=>x.startsWith('mon:')).length;check(t1.def==='def'&&monN===v1.mons.filter(m=>!m.dead).length,`방어 뒤 살아 있는 몬스터마다 차례로 공격 연출 (${monN})`);
   check(v1.acts===2,'연출 중 스킬 다시 눌러도 판정은 공격 1번 + 방어 1번 (acts '+v1.acts+')');
   const pops=await p.$$eval('.stage .pop:not(.kill):not(.g-dpop)',x=>x.length);check(pops===0,'연출 뒤 같은 피해 숫자를 다시 띄우지 않음 ('+pops+')');
   const t2=await turn(p,{tap:tgt});const v2=await view(p);check(v2.last.hits.every(h=>h.uid===tgt),'2턴째도 같은 대상');
   // 같은 기록 → 게임 화면 끈 페이지에서 다시 계산
   const rec=await p.evaluate(()=>__lab.LAB.read(__lab.L).labBattle);const {p:q,ctx:c2}=await open(br,[800,600],'labtest&tabs&gui=0',bundle('1,1,APP_1_1,3'),null);
   const re=await q.evaluate(r=>{const B=BP2.LAB.rebuild(r);return {mons:B.mons.map(m=>m.hp),hp:B.player.hp,mp:B.player.mp}},rec);await c2.close();
   check(JSON.stringify(re)===JSON.stringify({mons:v2.mons.map(m=>m.hp),hp:v2.hp,mp:v2.mp}),'게임 화면 끈 페이지에서 다시 계산해도 같은 결과 '+JSON.stringify(re));
   errsAll.push(...errs);await ctx.close()}
  // 2) 1:2 검사(근접) — 처치 뒤 죽은 몬스터는 공격 안 함, 대상 표시는 남은 몬스터로
  {const {p,ctx,errs}=await open(br,[844,390],'labtest&tabs&gui',bundle('1,1,APP_1_1,2'),'sword');await toBattle(p);
   let v=await view(p);const tgt=v.mons[1].uid;let killed=false;
   for(let i=0;i<8&&!v.end;i++){const t=await turn(p,{tap:v.mons.find(m=>m.uid===tgt).dead?null:tgt});v=await view(p);
    if(v.mons.find(m=>m.uid===tgt).dead&&!killed){killed=true;check(!t.dl.some(x=>x.startsWith('mon:'+tgt+':')),'처치된 몬스터는 공격 연출 없음');
     const mk=await p.$$eval('.stage .st-mon.g-tgt',x=>x.map(e=>e.dataset.uid));check(v.end||mk.length===1&&mk[0]!==tgt,'대상 표시가 남은 몬스터로 '+mk);
     const dead=await p.$eval(`.stage .st-mon[data-uid="${tgt}"]`,e=>e.classList.contains('dead'));check(dead,'처치된 몬스터 자리 유지 (dead 표시)');
     if(!v.end){await p.tap(`.stage .st-mon[data-uid="${tgt}"]`).catch(()=>{});const u=await p.evaluate(()=>__lab.LAB?null:null);const sel=await p.$$eval('.stage .st-mon.g-tgt',x=>x.map(e=>e.dataset.uid));check(!sel.includes(tgt),'죽은 몬스터는 고를 수 없음')}
     break}}
   check(killed,'1:2 에서 고른 몬스터 처치');errsAll.push(...errs);await ctx.close()}
  // 3) 미니게임 실패 + 화면 회전 (가로 → 세로) 1:4 도사
  {const {p,ctx,errs}=await open(br,[844,390],'labtest&tabs&gui',bundle('1,1,APP_1_1,4'),'tao');await toBattle(p);const v0=await view(p);
   const t=await turn(p,{fail:true,rotate:[390,844]});const v1=await view(p);
   // 미니게임 실패 → 엔진 규칙대로 불발 75% · 약한 공격 25% (rules.failWeak). 어느 쪽이든 연출은 엔진 결과를 따른다
   const oc=(t.dl[0]||'').split(':')[2];check(oc==='fail'||oc==='weak','미니게임 실패 → 불발 또는 약한 공격 연출 '+t.dl[0]);
   const hit={};((v1.last&&v1.last.hits)||[]).forEach(h=>{hit[h.uid]=(hit[h.uid]||0)+(h.dmg||0)});
   check(v1.mons.every((m,i)=>v0.mons[i].hp-m.hp===Math.min(v0.mons[i].hp,oc==='fail'?0:(hit[m.uid]||0))),(oc==='fail'?'불발: 몬스터 HP 그대로':'약한 공격: 엔진 피해만큼만 줄어듦')+' '+JSON.stringify(hit));
   check(v1.phase==='player'||v1.end,'회전 뒤에도 다음 턴으로 ('+v1.phase+')');
   const sc=await p.evaluate(()=>document.scrollingElement.scrollHeight>innerHeight+1);check(!sc,'세로로 돌린 뒤 페이지 스크롤 없음');
   errsAll.push(...errs);await ctx.close()}
  check(errsAll.length===0,'화면 오류 0 '+errsAll.slice(0,3).join(' | '));
 }catch(e){check(false,'예외 '+(e&&e.stack||e))}
 finally{await br.close();srv.kill();done('rpg2-gui-battle')}})();
