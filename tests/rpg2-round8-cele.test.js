// 8·9차: 레벨 업·장비 획득(상자 열기)·건설 완료 연출.
//   A) 연출 검사 — 결정적: 격리된 시험 저장에 합성 상자 기록 1개·경험치를 시험 설정으로 넣고(운영 보상 아님, 드롭률 변경 없음), 화면 버튼으로 열기·건설.
//      연출이 정확히 1번 나오는지(다시 그리기·탭 전환·새로고침·같은 상자 다시 열기에서 중복 없음), 동작 줄이기면 움직임 없음.
//   B) 자연 드롭 처리 — 실제 입력 전투 1번: 이기기만으로는 장비 연출이 나오지 않고, 상자가 없으면 빈 목록을 오류 없이 보여 줌.
//      자연 드롭→개봉→착용→판매 흐름과 드롭률은 tests/rpg2-lab-natural-drop.test.js 가 따로 검사 (무작위라 이 검사에서 상자 수를 요구하지 않음).
// 자료는 합성(tests/fixtures/ep1-synthetic.json, 합성 편성 CSV).
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const path=require('path');
const PORT=+process.env.PORT||8899,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
const st=p=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {on:!!(d.labBattle&&!d.labBattle.end),end:d.labBattle&&d.labBattle.end,lv:window.BP2.GROWTH.levelOf(d),drops:(d.drops||[]).length,bag:(d.bag||[]).length}});
const seen=p=>p.evaluate(()=>window.__celeSeen.slice());
const watch=p=>p.evaluate(()=>{window.__celeSeen=[];new MutationObserver(()=>document.querySelectorAll('.cele').forEach(e=>{if(!e.dataset.s){e.dataset.s=1;window.__celeSeen.push({cls:e.className,text:e.textContent,anim:getComputedStyle(e).animationName})}})).observe(document.body,{childList:true})});
async function turn(p,io){await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});await p.waitForSelector('[data-use]:not([disabled])',{timeout:20000});await p.click('[data-use]:not([disabled])');
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');
 const gid=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});await (gid==='mg2:oddone'?PLAY.LG.solveOdd(p,io):PLAY.LG.solveStroop(p,io,false)).catch(()=>{});
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
 for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p)}
const shot=(p,n)=>process.env.SHOT_DIR?p.screenshot({path:path.join(process.env.SHOT_DIR,n)}):null;
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));const io=PLAY.LG.input(p,null);
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');await p.click('[data-c="archer"]');await p.waitForSelector('#tabs button[data-t]');
 await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');await watch(p);
 // B) 실제 입력 전투 1번 (자연 드롭 처리)
 await p.click('#adv [data-ch="1"]');await idle(p);for(let k=0;k<25;k++){if(!(await st(p)).on)break;await turn(p,io)}
 const b1=await st(p);check(!!b1.end,'실제 입력 전투 끝 ('+b1.end+')');
 check(!(await seen(p)).some(x=>/\beq\b/.test(x.cls)),'이기기만으로는 장비 획득 연출 없음 (연출은 상자를 열 때만)');
 await p.click('#tabs button[data-t="bag"]');const boxTxt=await p.evaluate(()=>(document.getElementById('boxes')||document.body).textContent);
 check(b1.drops>0?!!(await p.$('[data-b]')):!(await p.$('[data-b]'))&&boxTxt.length>0,`자연 드롭 ${b1.drops}개: ${b1.drops?'상자 열기 버튼':'상자 없음 — 오류 없이 빈 목록'}`);
 // A) 결정적 연출 검사: 시험 설정으로 합성 상자 1개·경험치
 await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-cele-box',d=>{const L=window.__lab.LAB;const bid=L.boxIdOf('qa-cele-box-1',d);d.drops.push({lv:1,kind:'weapon',from:'SYN_A1',slots:window.BP2.DATA.DROP_KIND_SLOTS.weapon,pending:17,at:Date.now(),bid,lab:true,qa:'합성 상자 (연출 검사)'});return {ok:true}}));
 await p.click('#tabs button[data-t="adv"]');await p.click('#tabs button[data-t="bag"]');
 const qaBid=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.drops.find(x=>x.qa).bid});await p.click(`[data-b="${qaBid}"]`);await idle(p);await shot(p,'r8-cele-equip.png');
 let e=(await seen(p)).filter(x=>/\beq\b/.test(x.cls));check(e.length===1&&/획득!/.test(e[0].text)&&e[0].anim==='popup','합성 상자 열기 → 장비 획득 연출 1번 ('+(e[0]&&e[0].text)+')');
 const bagN=(await st(p)).bag;const again=await p.evaluate(async b=>{const r=await window.__lab.LAB.openBox(window.__lab.L,b);return r&&(r.ok===false?r.why:(r.dup?'dup':'ok'))},qaBid);
 await p.click('#tabs button[data-t="me"]');await p.click('#tabs button[data-t="bag"]');
 check((await st(p)).bag===bagN&&(await seen(p)).filter(x=>/\beq\b/.test(x.cls)).length===1&&!(await p.$(`[data-b="${qaBid}"]`)),'같은 상자 다시 열기('+again+')·탭 전환: 장비·연출 중복 없음, 버튼은 열림 표시');
 // 레벨 업 (경험치 시험 설정) → 화면 다시 그릴 때 1번
 const lv0=(await st(p)).lv;await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-exp',d=>{d.exp=(d.exp|0)+60;return {ok:true}}));await p.click('#tabs button[data-t="me"]');
 const lv1=(await st(p)).lv;let l=(await seen(p)).filter(x=>/\blv\b/.test(x.cls));check(lv1>lv0&&l.length===1&&l[0].text.includes('레벨 '+lv1),'레벨 업 연출 1번 ('+lv0+'→'+lv1+')');
 await p.click('#tabs button[data-t="bag"]');await p.click('#tabs button[data-t="me"]');check((await seen(p)).filter(x=>/\blv\b/.test(x.cls)).length===1,'탭 전환으로 레벨 업 연출이 다시 나오지 않음');
 // 건설 (왕궁 1단계 비용 0) + 동작 줄이기
 await p.emulateMedia({reducedMotion:'reduce'});await p.click('#tabs button[data-t="kingdom"]');const kb=await p.$('[data-k="hall"]:not([disabled])');check(!!kb,'왕궁 건설 버튼');
 if(kb){await kb.click();await idle(p);await shot(p,'r8-cele-build.png');const b=(await seen(p)).filter(x=>/\bbuild\b/.test(x.cls));check(b.length===1&&/왕궁 1단계 완성!/.test(b[0].text)&&b[0].anim==='none','건설 완료 연출 1번, 동작 줄이기면 움직임 없음 ('+(b[0]&&b[0].anim)+')')}
 await p.waitForTimeout(2000);check(await p.evaluate(()=>!document.querySelector('.cele')),'연출은 잠깐 뒤 사라짐 (화면을 막지 않음)');
 // 새로고침: 연출 다시 안 나옴
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await watch(p);await p.click('#tabs button[data-t="me"]');await p.waitForTimeout(500);check((await seen(p)).length===0,'새로고침 뒤 지난 연출이 다시 나오지 않음');
 check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
}finally{await br.close();srv.kill&&srv.kill()}
done('8차 레벨 업·장비 획득·건설 연출')})();
