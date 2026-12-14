// UI 재설계(rpg2/gui.js·gui.css) 검사: 게임 화면 프레임·전투 HUD·스킬바·다수 몬스터 배치·대상 터치·지도·왕국·켜고 끄기.
// 자료: 출시 모의 내장 합성 묶음(tools/rpg2-app-content.js)에 챕터1 첫 전투 몬스터 수만 1~5 로 바꾼 묶음 (원본 아님).
// 해상도: PC 1920×1080·1366×768, 모바일 가로 844×390·667×375, 모바일 세로 390×844·375×667 (UI-11 대표 해상도).
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const CONTENT=require('../tools/rpg2-app-content.js');const {synthV12,V3}=require('./_synth-v12');
const PORT=+process.env.PORT||8897,URL=h=>`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#${h}`;const SHOT=process.env.GUI_SHOT_DIR||null;
const sha=t=>crypto.createHash('sha256').update(t).digest('hex').slice(0,16);
function bundle(ch1){const M=CONTENT.master();let pl=CONTENT.plan(M);if(ch1)pl=pl.replace(/^1,1,[^\n]*$/m,ch1);const ms=JSON.stringify(M),v=JSON.stringify(synthV12()),rv=JSON.stringify(V3);
 const b={kind:'bp2-rc-bundle',version:1,created:'2026-12-14T00:00:00.000Z',policy:'GUI 검사 (합성)',data:{master:{file:'m.json',version:M.version,sha:sha(ms)},plan:{file:'p.csv',kind:'합성',sha:sha(pl)},v12:{file:'v.json',version:'synthetic-v12',sha:sha(v)},rv3:{file:'r.json',sha:sha(rv)}},master:ms,plan:pl,v12:v,rv3:rv};
 const f=path.join(os.tmpdir(),'bp2-gui-'+sha(pl)+'.json');fs.writeFileSync(f,JSON.stringify(b));return f}
const VIEWS=[[1920,1080],[1366,768],[844,390],[667,375],[390,844],[375,667]];
const box=(p,sel)=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height}).map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,r:r.right}}),sel);
async function open(br,vp,hash,bf,cls){const ctx=await br.newContext({viewport:{width:vp[0],height:vp[1]},hasTouch:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL(hash));await p.waitForFunction(()=>window.__labReady===true);if(await p.$('#rcfile')){await p.setInputFiles('#rcfile',bf);await p.waitForFunction(()=>!!document.querySelector('[data-c]'))}
 if(cls){await p.click(`[data-c="${cls}"]`);await p.waitForSelector('#g-dock [data-g="adv"]')}return {p,ctx,errs}}
async function toBattle(p){await p.click('#g-dock [data-g="adv"]');await p.waitForSelector('.g-mapgoal [data-gch]');await p.click('.g-mapgoal [data-gch]');await p.click('#g-chgo');
 for(let i=0;i<6;i++){const n=await p.$('.g-dlg .g-next');if(!n)break;await n.click()}await p.waitForSelector('.g-skillbar [data-use]');await p.waitForTimeout(300)}
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();
 try{
  // 1) 켜고 끄기: 플레이 화면은 켬, #gui=0·#diag·#labtest(gui 없이)는 기존 화면 그대로
  const B0=bundle(null);
  for(const [h,want] of [['tabs',true],['tabs&gui=0',false],['labtest',false],['labtest&tabs&gui',true]]){const {p,ctx}=await open(br,[844,390],h,B0);const on=await p.evaluate(()=>document.body.classList.contains('game'));check(on===want,`게임 화면 켜짐 ${h}: ${on} (기대 ${want})`);await ctx.close()}
  // 2) 해상도별: 페이지 스크롤 없음 · 스킬 칸 모두 화면 안 · 터치 44px 이상 · HUD 와 스킬바 겹침 없음 · 몬스터 1~5 마리 화면 안
  const COUNT={1:'1,1,APP_1_1,1',2:'1,1,APP_1_1,2',3:'1,1,APP_1_1,3',4:'1,1,APP_1_1,4',5:'1,1,APP_1_1,5'};
  for(const vp of VIEWS)for(const n of [1,2,3,4]){const {p,ctx,errs}=await open(br,vp,'labtest&tabs&gui',bundle(COUNT[n]),'archer');await toBattle(p);const tag=`${vp[0]}×${vp[1]} ${n}마리`;
   const doc=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,bw:document.body.scrollHeight,w:innerWidth,h:innerHeight}));
   check(doc.sw<=doc.w&&doc.sh<=doc.h,`${tag}: 페이지 스크롤 없음 (${doc.sw}×${doc.sh} / ${doc.w}×${doc.h})`);
   const btn=await box(p,'.g-skillbar button');check(btn.length>=5,`${tag}: 스킬 칸 ${btn.length}개 (기본 4 + 초필살)`);
   check(btn.every(b=>b.x>=0&&b.r<=doc.w+.5&&b.y>=0&&b.b<=doc.h+.5),`${tag}: 스킬 칸이 화면 안`);check(btn.every(b=>b.w>=44&&b.h>=44),`${tag}: 스킬 칸 터치 크기 44px 이상`);
   const mons=await box(p,'.stage .st-mon img.art.big,.stage .st-mon .emo.big');const top=(await box(p,'#g-top .g-me'))[0],bar=(await box(p,'.g-skillbar'))[0];
   check(mons.length===n,`${tag}: 몬스터 ${mons.length}마리 보임`);check(mons.every(m=>m.x>=0&&m.r<=doc.w+1&&m.b<=bar.y+2),`${tag}: 몬스터가 화면 안·스킬바 위`);
   const names=await box(p,'.stage .st-mon .st-name');check(names.every(m=>m.y>=0),`${tag}: 몬스터 이름표가 화면 위로 안 잘림`);
   check(top.b<=bar.y,`${tag}: 상단 HUD 와 스킬바 안 겹침`);
   if(SHOT&&n>=2)await p.screenshot({path:path.join(SHOT,`gui-battle-${vp[0]}x${vp[1]}-${n}.png`)});
   check(!errs.length,`${tag}: 화면 오류 없음 ${errs.slice(0,2).join(' | ')}`);await ctx.close()}
  // 3) 대상 터치: 마지막 몬스터를 누르고 공격 → 전투 기록의 대상·실제 피해 대상이 그 몬스터 (엔진의 기존 대상 인자)
  {const {p,ctx}=await open(br,[844,390],'labtest&tabs&gui',bundle(COUNT[3]),'mage');await toBattle(p);const ms=await p.$$('.stage .st-mon');const uid=await ms[2].getAttribute('data-uid');await ms[2].tap();
   check(await p.evaluate(u=>document.querySelector(`.st-mon[data-uid="${u}"]`).classList.contains('g-tgt'),uid),'터치한 몬스터에 조준 표시');
   await p.evaluate(()=>{window.__labMgPool=['mg2:stroop']});await p.tap('.g-skillbar [data-use]:not([disabled])');await p.waitForSelector('.m2 .m2-start');await p.click('.m2-start');
   await p.evaluate(()=>__m2.S.phase!=='done'&&__m2.S.giveUp());await p.waitForFunction(()=>!document.querySelector('.m2'));
   for(let i=0;i<3;i++){const d=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));if(!d)break;await p.evaluate(()=>{const S=window.__r2def;S.press(250/S.g.cps)})}
   await p.waitForFunction(()=>!window.__lab.busy);const r=await p.evaluate(()=>{const {L,LAB}=window.__lab;const rec=LAB.read(L).labBattle;const a=rec.acts.find(x=>x.kind==='atk');const at=LAB.battleView(L).B.log.find(l=>l.t==='atk');return {t:a&&a.target,hit:at&&at.hits.map(h=>h.uid)}});
   check(r.t===uid,`공격 기록 대상 = 터치한 몬스터 (${r.t} / ${uid})`);check(r.hit&&r.hit.every(u=>u===uid)||r.hit&&r.hit.includes(uid),`피해 대상에 터치한 몬스터 포함 (${r.hit})`);await ctx.close()}
  // 4) 지도·왕국·캐릭터: 한 화면 프레임 안, 페이지 스크롤 없음, 챕터 창·건물 창 열림
  for(const vp of [[844,390],[390,844],[1366,768]]){const {p,ctx,errs}=await open(br,vp,'labtest&tabs&gui',B0,'sword');const tag=`${vp[0]}×${vp[1]}`;
   for(const s of ['kingdom','adv','me','bag','shop','job']){await p.click(`#g-dock [data-g="${s}"]`);await p.waitForTimeout(150);const d=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,w:innerWidth,h:innerHeight,scr:document.body.dataset.scr}));
    check(d.scr===s&&d.sw<=d.w&&d.sh<=d.h,`${tag} ${s}: 화면 전환·페이지 스크롤 없음 (${d.scr} ${d.sw}×${d.sh})`);if(SHOT)await p.screenshot({path:path.join(SHOT,`gui-${s}-${vp[0]}x${vp[1]}.png`)})}
   await p.click('#g-dock [data-g="adv"]');check((await p.$$('.g-node')).length===24,`${tag}: 지도에 챕터 24개`);await p.click('.g-node[data-gch="1"]');check(!!(await p.$('#g-chgo:not([disabled])')),`${tag}: 챕터 1 창 · 출전 가능`);await p.keyboard.press('Escape');
   await p.click('#g-dock [data-g="kingdom"]');check((await p.$$('.g-bld')).length>=5,`${tag}: 왕국 건물 5개 이상`);await p.click('.g-bld.hall');check(!!(await p.$('.g-win')),`${tag}: 건물 상세 창`);await p.keyboard.press('Escape');
   check(!errs.length,`${tag}: 화면 오류 없음 ${errs.slice(0,2).join(' | ')}`);await ctx.close()}
  // 5) 회전: 전투 중 가로 → 세로 → 가로 로 바꿔도 전투 상태(판정 번호·몬스터 체력) 그대로
  {const {p,ctx}=await open(br,[844,390],'labtest&tabs&gui',bundle(COUNT[2]),'tao');await toBattle(p);const s0=await p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);return JSON.stringify([v.n,v.rec.bid,v.B.mons.map(m=>m.hp)])});
   await p.setViewportSize({width:390,height:844});await p.waitForTimeout(200);await p.setViewportSize({width:844,height:390});await p.waitForTimeout(200);
   const s1=await p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);return JSON.stringify([v.n,v.rec.bid,v.B.mons.map(m=>m.hp)])});check(s0===s1,'화면 회전 뒤 전투 상태 그대로');
   check((await box(p,'.g-skillbar button')).length>=5,'회전 뒤 스킬바 그대로');await ctx.close()}
 }finally{await br.close();srv.kill()}
 done('rpg2-gui')})().catch(e=>{console.error(e);process.exit(1)});
