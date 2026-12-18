// 결투장 01 화면 검사: 실제 클릭(PC)·터치(모바일) 입력으로 왕국 → 결투장 → AI 무한대전을 끝까지 진행
// 실행: NODE_PATH=D:/AI/BrainPark/tools/pw/node_modules node tests/arena-ui.test.js [--video]
'use strict';
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),APP=path.join(ROOT,'app'),OUT=path.join(ROOT,'reports/ui');fs.mkdirSync(OUT,{recursive:true});
const PORT=8796,BASE=`http://127.0.0.1:${PORT}/proto/index.html`;const VIDEO=process.argv.includes('--video');
const CS=JSON.parse(fs.readFileSync(path.join(__dirname,fs.existsSync(path.join(__dirname,'arena_trial_1_cases.json'))?'arena_trial_1_cases.json':'arena_trial_1_cases.derived.json'),'utf8')).cases;
const byId=Object.fromEntries(CS.map(c=>[c.id,c]));
const groups={};let cur='';const grp=n=>{cur=n;groups[n]=groups[n]||{pass:0,fail:0,fails:[]}};
const check=(ok,msg)=>{const g=groups[cur];if(ok)g.pass++;else{g.fail++;g.fails.push(msg);console.log('  ✗ ['+cur+'] '+msg)}};
const VPS={pc:{viewport:{width:1366,height:768}},port:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2},land:{viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2}};
/* 사례 → 사람(p)의 수와 AI 대본. p 가 A(선공)면 사람 = A_attack/A_shield */
function plan(c,pIsA){const me=[],ai=[];for(const r of c.rounds){if(pIsA){me.push(r.A_attack,r.A_shield);ai.push(r.B_shield,r.B_attack)}else{ai.push(r.A_attack,r.A_shield);me.push(r.B_shield,r.B_attack)}}return {me,ai}}
const server=spawn(process.execPath,[path.join(APP,'tools/static-server.js'),String(PORT)],{cwd:APP,stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function open(br,vp,q,o){o=o||{};const ctx=o.ctx||await br.newContext(Object.assign({},VPS[vp],VIDEO&&vp==='pc'&&!o.ctx?{recordVideo:{dir:path.join(OUT,'video'),size:{width:1366,height:768}}}:{}));
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errs.push('CONSOLE '+m.text())});
 await p.goto(`${BASE}?${q}`);return {ctx,p,errs,vp}}
async function tapOrClick(P,sel){const el=await P.p.waitForSelector(sel,{state:'visible',timeout:20000});if(P.vp==='pc')await el.click();else await el.tap()}
/* 왕국에서 결투장 입장 → 도전 시작 → 상대 소개 닫기 (실제 입력) */
async function enterFromKingdom(P){await tapOrClick(P,'.k-arena');await tapOrClick(P,'.a-mode [data-a]');await tapOrClick(P,'.a-intro [data-v="go"]')}
async function ready(P){await P.p.waitForFunction(()=>window.__arenaUI&&!__arenaUI.busy&&document.querySelector('.a-card:not(.used)')||document.querySelector('.a-result'),null,{timeout:30000})}
async function move(P,card,o){o=o||{};await ready(P);if(await P.p.$('.a-result'))return 'over';
 await tapOrClick(P,`.a-card[data-card="${card}"]`);if(o.before)await o.before();
 if(o.double){const b=await P.p.$('.a-go');if(P.vp==='pc')await b.dblclick();else{await b.tap();await b.tap().catch(()=>{})}}else await tapOrClick(P,'.a-go');
 if(o.after)await o.after();return 'ok'}
const state=P=>P.p.evaluate(()=>{const R=__arena.run;const M=R.match;return {round:M.state.round,ex:M.state.ex,status:M.state.status,hp:{p:M.state.sides.p.hp,o:M.state.sides.o.hp},log:M.state.log.length,lastChance:M.state.lastChance,result:M.state.result,streak:R.run.streak,best:R.save.best,opp:M.opp,order:M.state.order,final:M.final||null,history:R.run.history.length}});
async function waitResult(P){await P.p.waitForSelector('.a-result',{timeout:40000});return P.p.evaluate(()=>({text:document.querySelector('.a-result').innerText,cls:document.querySelector('.a-result').className}))}
async function shot(P,name){await P.p.screenshot({path:path.join(OUT,`${P.vp}-${name}.png`)})}
/* 화면 배치: 카드 4장·확정 버튼이 화면 안에 다 보이고 겹치지 않음 */
async function layoutOk(P,tag){const r=await P.p.evaluate(()=>{const W=innerWidth,H=innerHeight;const els=[...document.querySelectorAll('.a-card'),document.querySelector('.a-go')];
  const bx=els.map(e=>e.getBoundingClientRect());const inside=bx.every(b=>b.left>=-1&&b.top>=-1&&b.right<=W+1&&b.bottom<=H+1&&b.width>30&&b.height>30);
  let ov=0;for(let i=0;i<bx.length;i++)for(let j=i+1;j<bx.length;j++){const a=bx[i],b=bx[j];if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)ov++}
  const st=document.querySelector('.a-stage').getBoundingClientRect();const act=[...document.querySelectorAll('.actor.hero')].map(e=>e.getBoundingClientRect());
  const actorsIn=act.every(b=>b.width>10&&b.left>=st.left-2&&b.right<=st.right+2);
  const minCard=Math.min(...bx.slice(0,4).map(b=>Math.min(b.width,b.height)));
  return {inside,ov,actorsIn,minCard:Math.round(minCard),stageH:Math.round(st.height)}});
 check(r.inside,`${P.vp} ${tag} 카드·확정 버튼이 화면 안`);check(r.ov===0,`${P.vp} ${tag} 겹침 ${r.ov}`);check(r.actorsIn,`${P.vp} ${tag} 두 캐릭터가 무대 안`);check(r.minCard>=44,`${P.vp} ${tag} 카드 최소 크기 ${r.minCard}px`);return r}
/* 한 경기를 사례대로 진행 */
async function playCase(P,c,pIsA,o){o=o||{};const {me}=plan(c,pIsA);let i=0;const seen={lastChanceBanner:false};
 for(const card of me){const s=await state(P);if(s.status!=='play')break;
  await move(P,card,{double:o.double&&i===0,before:o.beforeMove&&(()=>o.beforeMove(i,s))});
  /* 마지막 공격 기회 표시 확인: 1공방 결과 B 가 0 */
  if(i%2===0){await P.p.waitForFunction(()=>__arena.run.match.state.ex===2||__arena.run.match.state.status==='done',null,{timeout:20000}).catch(()=>{});const s2=await state(P);
   if(s2.lastChance){await P.p.waitForFunction(()=>(window.__arenaBanners||[]).includes('lc'),null,{timeout:15000}).then(()=>{seen.lastChanceBanner=true}).catch(()=>{});
    const noResult=!(await P.p.$('.a-result'));check(noResult,`${P.vp} ${c.id} 마지막 공격 기회 중 결과창 없음`);
    const lcActor=await P.p.$('.actor.lastchance');check(!!lcActor,`${P.vp} ${c.id} 후공 캐릭터 마지막 기회 표시(쓰러짐 아님)`);
    if(o.onLastChance)await o.onLastChance()}}
  i++}
 return seen}
(async()=>{await sleep(500);const br=await chromium.launch();const summary={};
 try{
 for(const vp of ['pc','port','land']){
  /* ---------- A. 필수 예시 → 마지막 공격 동시 탈락 무승부 (+PC: 마지막 공격 중 새로고침) ---------- */
  grp(`${vp}:required-draw`);{const c=byId.C01;const P=await open(br,vp,`s=kingdom&cls=mage&first=p&fast=1&arenaTest=1&acct=${vp}A&aiscript=${plan(c,true).ai.join(',')}`);
   await enterFromKingdom(P);await ready(P);await layoutOk(P,'공격');await shot(P,'01-attack-cards');
   const seen=await playCase(P,c,true,{onLastChance:async()=>{await shot(P,'02-last-chance');
     if(vp==='pc'){await P.p.reload();await ready(P);const s=await state(P);check(s.lastChance&&s.ex===2&&s.hp.o===0&&s.log===3,'새로고침 뒤 마지막 공격 상태 유지·피해 중복 없음');
      await P.p.waitForSelector('.actor.lastchance')}}});
   check(seen.lastChanceBanner,`${vp} '마지막 공격 기회!' 표시`);
   const R=await waitResult(P);const s=await state(P);await shot(P,'03-result-double-ko');
   check(s.result.reason==='DOUBLE_KO'&&s.hp.p===0&&s.hp.o===0,`${vp} C01 0:0 동시 탈락 무승부`);check(/무승부/.test(R.text)&&/연승/.test(R.text),`${vp} 결과창: 무승부·연승 유지 안내`);
   check(/1-1/.test(R.text)&&/2-2/.test(R.text),`${vp} 결과창에 라운드별 공격·방어 기록`);
   check(!P.errs.length,`${vp} 페이지 오류 ${P.errs.slice(0,2)}`);
   /* 재대결 = 같은 상대, HP·카드 복구, 연승 유지 */
   const opp=s.opp.name;await tapOrClick(P,'.a-result [data-v="rematch"]');await tapOrClick(P,'.a-intro [data-v="go"]');await ready(P);const s2=await state(P);
   check(s2.opp.name===opp&&s2.hp.p===100&&s2.hp.o===100&&s2.log===0&&s2.streak===0,`${vp} 재대결 새 경기`);
   await P.ctx.close();if(VIDEO&&vp==='pc'){const v=await P.p.video();if(v)fs.renameSync(await v.path(),path.join(OUT,'video/A-last-attack-draw.webm'))}}
  /* ---------- B. 필수 예시 80% → A 승리 → 결과 재진입(새로고침) → 다음 상대 (연승 후 새 경기) ---------- */
  grp(`${vp}:required-win-streak`);{const c=byId.C02;const P=await open(br,vp,`s=kingdom&cls=sword&first=p&fast=1&arenaTest=1&acct=${vp}B&aiscript=${plan(c,true).ai.join(',')}`);
   await enterFromKingdom(P);await playCase(P,c,true);const R=await waitResult(P);let s=await state(P);await shot(P,'04-result-win');
   check(s.result.winner==='p'&&s.hp.p===50&&s.hp.o===0,`${vp} C02 50:0 A 승리`);check(s.streak===1,`${vp} 연승 1`);
   await P.p.reload();await waitResult(P);s=await state(P);check(s.streak===1&&s.history===1,`${vp} 결과 화면 재진입해도 연승 한 번만 (${s.streak})`);
   const t0=s.opp.type;await tapOrClick(P,'.a-result [data-v="next"]');await P.p.waitForSelector('.a-intro');await shot(P,'05-next-opponent-intro');
   const intro=await P.p.$eval('.a-intro',e=>e.innerText);check(/편/.test(intro),`${vp} 상대 소개에 성향 단서`);await tapOrClick(P,'.a-intro [data-v="go"]');await ready(P);s=await state(P);
   check(s.opp.type!==t0&&s.hp.p===100&&s.hp.o===100&&s.streak===1&&s.log===0,`${vp} 연승 후 새 경기: 새 유형(${t0}→${s.opp.type}), HP·카드 복구`);
   const top=await P.p.$eval('.a-mid .sk',e=>e.innerText);check(/1연승/.test(top),`${vp} 상단 연승 표시`);await shot(P,'06-streak-new-match');
   check(!P.errs.length,`${vp} 페이지 오류 ${P.errs.slice(0,2)}`);await P.ctx.close();if(VIDEO&&vp==='pc'){const v=await P.p.video();if(v)fs.renameSync(await v.path(),path.join(OUT,'video/B-win-streak-next.webm'))}}
  /* ---------- C. 후공 즉시 승리 (사람=선공이 쓰러짐) → 새 도전 0승 ---------- */
  grp(`${vp}:second-instant-win`);{const c=byId.C03;const P=await open(br,vp,`s=kingdom&cls=archer&first=p&fast=1&arenaTest=1&acct=${vp}C&aiscript=${plan(c,true).ai.join(',')}`);
   await enterFromKingdom(P);await playCase(P,c,true);const R=await waitResult(P);const s=await state(P);await shot(P,'07-result-second-instant-win');
   check(s.result.winner==='o'&&s.result.reason==='KO'&&s.result.round===2&&s.hp.p===0&&s.hp.o===92,`${vp} C03 후공 즉시 승리 0:92`);check(s.log===4,`${vp} 선공 재공격 없음`);
   check(/즉시 승리/.test(R.text)&&/0승부터/.test(R.text),`${vp} 패배 사유·새 도전 안내`);
   await tapOrClick(P,'.a-result [data-v="restart"]');await tapOrClick(P,'.a-intro [data-v="go"]');await ready(P);const s2=await state(P);check(s2.streak===0&&s2.history===0&&s2.hp.p===100,`${vp} 새 도전 0승부터`);
   check(!P.errs.length,`${vp} 페이지 오류 ${P.errs.slice(0,2)}`);await P.ctx.close();if(VIDEO&&vp==='pc'){const v=await P.p.video();if(v)fs.renameSync(await v.path(),path.join(OUT,'video/C-second-instant-win.webm'))}}
  /* ---------- D. 4라운드 HP 판정 (사람 = 후공, 역할 바꿔서) ---------- */
  grp(`${vp}:round4-hp`);{const c=byId.C05;const P=await open(br,vp,`s=kingdom&cls=tao&first=o&fast=1&arenaTest=1&acct=${vp}D&aiscript=${plan(c,false).ai.join(',')}`);
   await enterFromKingdom(P);await ready(P);await layoutOk(P,'방어');await shot(P,'08-defense-cards');
   await playCase(P,c,false);const R=await waitResult(P);const s=await state(P);await shot(P,'09-result-round4-hp');
   check(s.order[0]==='o'&&s.result.reason==='HP'&&s.result.round===4&&s.result.winner==='p'&&s.hp.p===54&&s.hp.o===28,`${vp} C05(사람=후공) 4라운드 HP 54:28 승리`);
   check(/4라운드/.test(R.text)&&/54/.test(R.text),`${vp} 결과창 HP 판정 사유`);
   check(!P.errs.length,`${vp} 페이지 오류 ${P.errs.slice(0,2)}`);await P.ctx.close();if(VIDEO&&vp==='pc'){const v=await P.p.video();if(v)fs.renameSync(await v.path(),path.join(OUT,'video/D-round4-hp.webm'))}}
 }
 /* ---------- E. 누설 검사: 같은 공개 상태, AI 수만 다름 → 확정 전 화면 같음 (PC) ---------- */
 grp('pc:no-leak');{const html=[];for(const ai of ['30','100']){const P=await open(br,'pc',`s=arenaMatch&cls=mage&first=p&fast=1&arenaTest=1&acct=leak${ai}&aseed=7&aiscript=${ai},sub`);
   await tapOrClick(P,'.a-intro [data-v="go"]');await ready(P);await tapOrClick(P,'.a-card[data-card="main"]');await sleep(300);
   html.push(await P.p.evaluate(()=>{const q=s=>document.querySelector(s).innerHTML;const stage=[...document.querySelectorAll('.a-stage .actor,.a-stage .a-reveal,.a-stage .b-banner')].map(e=>e.className+'|'+(e.hidden?'h':'v')+'|'+e.textContent).join('#');
    return q('.a-top')+'@@'+q('.a-cmd')+'@@'+stage+'@@'+document.title}));
   await P.ctx.close()}
  check(html[0]===html[1],'AI 방어막 30%/100% 두 경우 확정 전 화면(글자·표시·카드·무대 상태) 동일');}
 /* ---------- F. 중복 확정·오래된 탭·기권 (PC) ---------- */
 grp('pc:guards');{const P=await open(br,'pc',`s=arenaMatch&cls=sword&first=p&fast=1&arenaTest=1&acct=guard&aiscript=50,power,30,ult`);
  await tapOrClick(P,'.a-intro [data-v="go"]');await move(P,'power',{double:true});await ready(P);let s=await state(P);check(s.log===1&&s.ex===2,'확정 두 번 눌러도 한 번만 적용');
  /* 같은 저장을 여는 두 번째 탭 */
  const P2p=await P.ctx.newPage();await P2p.goto(`${BASE}?s=arenaMatch&cls=sword&first=p&fast=1&arenaTest=1&acct=guard&aiscript=50,power,30,ult`);const P2={ctx:P.ctx,p:P2p,errs:[],vp:'pc'};await ready(P2);
  await move(P2,'50');await ready(P2);s=await state(P2);check(s.log===2,'두 번째 탭에서 진행');
  /* 첫 탭(오래됨)에서 확정 시도 → 거부 후 최신 상태로 */
  await tapOrClick(P,'.a-card[data-card="50"]').catch(()=>{});await P.p.click('.a-go').catch(()=>{});await sleep(1500);await ready(P);s=await state(P);
  check(s.log===2,'오래된 탭의 확정 거부 (공방 수 그대로 '+s.log+')');
  const toast=await P.p.$$eval('.gm-toast',e=>e.map(x=>x.innerText).join('|')).catch(()=>'');
  /* 기권: 확인 후 패배 */
  await tapOrClick(P,'.a-pause');await tapOrClick(P,'[data-v="ff"]');await tapOrClick(P,'[data-v="yes"]');const R=await waitResult(P);s=await state(P);
  check(s.result.reason==='FORFEIT'&&s.result.winner==='o'&&/기권/.test(R.text),'기권 = 확인 후 패배');
  /* 결과에서 왕국으로 → 로비 기록 유지 */
  await tapOrClick(P,'.a-result [data-v="home"]');await P.p.waitForSelector('.k-arena');await tapOrClick(P,'.k-arena');const rec=await P.p.$eval('.a-rec',e=>e.innerText);check(/0/.test(rec),'로비 기록 표시');
  /* 이어하기: 진행 중 경기에서 왕국으로 나갔다가 다시 */
  await tapOrClick(P,'.a-mode [data-a]');await tapOrClick(P,'.a-intro [data-v="go"]');await move(P,'sub');await ready(P);
  await tapOrClick(P,'.a-pause');await tapOrClick(P,'[data-v="home"]');await P.p.waitForSelector('.k-arena');await tapOrClick(P,'.k-arena');
  const btn=await P.p.$eval('.a-mode [data-a]',e=>e.dataset.a+'|'+e.innerText);check(/resume\|이어하기/.test(btn),'왕국 복귀 뒤 이어하기 '+btn);
  await tapOrClick(P,'.a-mode [data-a]');await ready(P);s=await state(P);check(s.log===1&&s.ex===2,'이어하기: 같은 경기·같은 공방');
  check(!P.errs.length,'페이지 오류 '+P.errs.slice(0,2));await P.ctx.close()}
 /* ---------- G. 일반 전투 회귀: 미니게임·방어 게이지 그대로 (PC) ---------- */
 grp('pc:battle-regression');{const P=await open(br,'pc','s=battle&cls=mage&fast=1');await P.p.waitForSelector('.b-skills [data-use]');await sleep(1200);
  await P.p.click('.b-skills [data-use="mage_missile"]');const mg=await P.p.waitForSelector('.b-mg:not([hidden])',{timeout:15000}).then(()=>true).catch(()=>false);check(mg,'일반 전투: 스킬 → 미니게임 열림');await shot(P,'10-battle-minigame');
  await P.ctx.close();
  const P2=await open(br,'pc','s=battle&cls=mage&fast=1&mg=success');await P2.p.waitForSelector('.b-skills [data-use]');await sleep(1200);await P2.p.click('.b-skills [data-use="mage_missile"]');
  const def=await P2.p.waitForSelector('.b-def:not([hidden])',{timeout:25000}).then(()=>true).catch(()=>false);check(def,'일반 전투: 몬스터 차례 방어 게이지 열림');await shot(P2,'11-battle-defense-gauge');
  check(!(await P2.p.$('.a-card')),'일반 전투에 결투장 카드 없음');
  const keys=await P2.p.evaluate(()=>Object.keys(localStorage).filter(k=>/arena/.test(k)));check(!keys.length,'일반 전투가 결투장 저장을 만들지 않음');
  check(!P2.errs.length,'페이지 오류 '+P2.errs.slice(0,2));await P2.ctx.close()}
 }catch(e){console.error(e);grp('fatal');check(false,String(e&&e.stack||e).slice(0,400))}
 await br.close();server.kill();
 for(const k in groups)summary[k]={pass:groups[k].pass,fail:groups[k].fail,fails:groups[k].fails};
 fs.writeFileSync(path.join(ROOT,'reports/ui-test.json'),JSON.stringify({when:new Date().toISOString(),groups:summary},null,1));
 const tp=Object.values(summary).reduce((a,g)=>a+g.pass,0),tf=Object.values(summary).reduce((a,g)=>a+g.fail,0);
 for(const k in summary)console.log(k,summary[k].pass,'/',summary[k].pass+summary[k].fail);console.log(`결투장 화면 검사: 통과 ${tp}, 실패 ${tf}`);process.exitCode=tf?1:0})();
