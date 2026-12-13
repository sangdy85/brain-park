// 8차: 레벨 업·장비 획득(상자 열기)·건설 완료 연출 — 실제 입력 전투로 얻은 상자·경험치, 화면 버튼으로 열기·건설. 동작 줄이기면 움직임 없음.
// 자료는 합성(tests/fixtures/ep1-synthetic.json, 합성 편성 CSV). 강제 지급 없음 (건설은 왕궁 1단계 비용 0).
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const path=require('path');
const PORT=+process.env.PORT||8899,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
const st=p=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {on:!!(d.labBattle&&!d.labBattle.end),end:d.labBattle&&d.labBattle.end,lv:window.BP2.GROWTH.levelOf(d),drops:(d.drops||[]).length}});
async function turn(p,io){await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});await p.waitForSelector('[data-use]:not([disabled])',{timeout:20000});await p.click('[data-use]:not([disabled])');
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');
 const gid=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});await (gid==='mg2:oddone'?PLAY.LG.solveOdd(p,io):PLAY.LG.solveStroop(p,io,false)).catch(()=>{});
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
 for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p)}
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));const io=PLAY.LG.input(p,null);
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');await p.click('[data-c="archer"]');await p.waitForSelector('#tabs button[data-t]');
 await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');
 await p.evaluate(()=>{window.__celeSeen=[];new MutationObserver(()=>document.querySelectorAll('.cele').forEach(e=>{if(!e.dataset.s){e.dataset.s=1;window.__celeSeen.push({cls:e.className,text:e.textContent,anim:getComputedStyle(e).animationName})}})).observe(document.body,{childList:true})});
 const lv0=(await st(p)).lv;
 // CH1 (화면 챕터 버튼) → 그 뒤 지역 사냥 (전투 화면 '사냥 시작'/'다음 전투') 으로 레벨 업·상자 획득까지
 await p.click('#adv [data-ch="1"]');await idle(p);
 for(let b=0;b<60;b++){const s=await st(p);if(s.lv>lv0&&s.drops>0&&!s.on)break;   /* 상자는 무작위 드롭 → 레벨 업과 상자 1개 이상이 모두 생길 때까지 (CI 2회째에서 상자 0개로 끝난 경우 재현) */if(!s.on){await p.click('#tabs button[data-t="battle"]');const reg=await p.$('#region');const bt=await p.$eval('#bstart',e=>e.textContent).catch(()=>'');if(reg&&/사냥 시작/.test(bt)){const v=await p.$eval('#region',e=>[...e.options].filter(o=>!o.disabled).map(o=>o.value)[0]);await p.selectOption('#region',v);await p.click('#hset');await idle(p)}const bs=await p.$('#bstart');if(!bs)break;await p.click('#bstart');await idle(p);if(!(await st(p)).on)break}
  for(let k=0;k<25;k++){if(!(await st(p)).on)break;await turn(p,io)}}
 const s1=await st(p);const seen1=await p.evaluate(()=>window.__celeSeen.slice());
 check(s1.lv>lv0,'실제 입력 전투로 레벨 업 ('+lv0+'→'+s1.lv+')');
 check(seen1.some(x=>/\blv\b/.test(x.cls)&&x.text.includes('레벨 '+s1.lv)&&x.anim==='popup'),'레벨 업 연출 표시 '+JSON.stringify(seen1.filter(x=>/lv/.test(x.cls))));
 // 상자 열기 → 장비 획득 연출
 await p.click('#tabs button[data-t="bag"]');const box=await p.$('#boxes [data-b]')||await p.$('[data-b]');check(!!box,'승리로 얻은 상자 ('+s1.drops+'개)');
 if(box){await box.click();await idle(p);if(process.env.SHOT_DIR)await p.screenshot({path:path.join(process.env.SHOT_DIR,'r8-cele-equip.png')});const e=await p.evaluate(()=>window.__celeSeen.filter(x=>/\beq\b/.test(x.cls)));check(e.length===1&&/획득!/.test(e[0].text),'장비 획득 연출 (등급·부위 이름) '+(e[0]&&e[0].text))}
 // 건설 → 건설 완료 연출 (동작 줄이기 켬: 움직임 없이 표시)
 await p.emulateMedia({reducedMotion:'reduce'});await p.click('#tabs button[data-t="kingdom"]');const kb=await p.$('[data-k="hall"]:not([disabled])');check(!!kb,'왕궁 건설 버튼');
 if(kb){await kb.click();await idle(p);if(process.env.SHOT_DIR)await p.screenshot({path:path.join(process.env.SHOT_DIR,'r8-cele-build.png')});const e=await p.evaluate(()=>window.__celeSeen.filter(x=>/\bbuild\b/.test(x.cls)));check(e.length===1&&/왕궁 1단계 완성!/.test(e[0].text),'건설 완료 연출 '+(e[0]&&e[0].text));check(e[0]&&e[0].anim==='none','동작 줄이기면 연출 움직임 없음 ('+(e[0]&&e[0].anim)+')')}
 await p.waitForTimeout(2000);check(await p.evaluate(()=>!document.querySelector('.cele')),'연출은 잠깐 뒤 사라짐 (화면을 막지 않음)');
 check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
}finally{await br.close();srv.kill&&srv.kill()}
done('8차 레벨 업·장비 획득·건설 연출')})();
