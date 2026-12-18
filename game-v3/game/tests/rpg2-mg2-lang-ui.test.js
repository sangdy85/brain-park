// Phase 27.5-5 언어·인지·관찰 4종 실제 플레이 검사 (PC 마우스·키보드, 휴대폰 320/360/390/430 실제 터치)
// 실제 전투에서 스킬을 써서 출제된 문제를 실제 입력으로 푼다. 문제 난수는 고정(SEED_BASE), 대기는 시간보다 상태 기준. 시간 제한은 운영 값 그대로.
// 다른 그림 찾기는 화면에 그린 그림을 픽셀로 비교해 '모델 특징만 다르고 화면은 같은' 문제가 없는지 확인한다.
// 실패하면 DIAG 폴더에 진단(게임·나이·등급·씨앗·서명·세션·입력·화면 기록·콘솔·스크린샷·trace)을 남긴다.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const DG=require('./_diag');const U=require('./_util'),{serve,newApp,done}=U;let LAST='',NFAIL=0,A0=null,AM=null;const PEND=[];
const check=(ok,m)=>{if(m)LAST=m;U.check(ok,m||'-');if(!ok&&DG.DIAG)PEND.push(DG.dump('lang-check-'+(++NFAIL),AM||A0,{check:m,seedBase:SEED_BASE}))};
const PORT=+process.env.PORT||8804,SHOTS=process.env.SHOTS||'';
const SEED_BASE=+process.env.SEED_BASE||1;let launchN=0;
const shot=async(p,n)=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,n+'.png')})}};
const grantAll=p=>p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.owned=BP2.DATA.SKILLS.filter(s=>s.cls===d.cls).map(s=>s.id);localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));BPX.go(BP2.UI.skillPick)});
async function setupMage(p){await p.evaluate(()=>{window.__r2auto=false});await p.click('#lrpg2');await p.waitForSelector('.r2-ccard');await p.click('.r2-ccard[data-c="mage"]');await p.waitForSelector('.r2-sk');
 await grantAll(p);await p.waitForSelector('.r2-sk:not(.locked)[data-s="mage_meteor"]');for(const s of ['mage_fireball','mage_bigfire','mage_meteor'])await p.click(`.r2-sk[data-s="${s}"]`);
 await p.click('#r2ok');await p.waitForSelector('.r2-king')}
const SK={sub:'mage_missile',main:'mage_fireball',power:'mage_bigfire',ult:'mage_meteor'};
const atks=p=>p.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='atk'));
async function toBattle(p){await p.evaluate(()=>BP2.UI.battle(['goblinKing','golem'],'t'+Date.now(),res=>{window.__r2end=res;BPX.go(BP2.UI.kingdom)}));await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000})}
async function settle(p){await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(document.querySelector('.r2-def')&&window.__r2def&&!window.__r2def.result)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000});
 await p.evaluate(()=>{const S=window.__r2def;if(window.__r2battle.B.phase==='monster'&&S&&!S.result){S.press(S.t0);S.onTest()}});await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000})}
async function launch(p,id,tier,age,o={}){const seed=o.seed||SEED_BASE*1000+(++launchN);
 await p.evaluate(([id,a,seed])=>{window.__r2mg2pool=[id];window.__r2mg2seed=seed;window.__r2physManual=false;BPX.S.age=a;const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));if(d.hist&&d.hist.__mg2)d.hist.__mg2.last=null;if(d.hist)d.hist[id]=[];localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))},[id,age,seed]);
 await toBattle(p);await p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;B.player.mp=B.player.maxMp;__r2battle.refresh()});
 const sel=`button.r2-use[data-s="${SK[tier]}"]`;o.tap?await p.tap(sel):await p.click(sel);await p.waitForSelector('.m2 .m2-start');
 o.tap?await p.tap('.m2-start'):await p.click('.m2-start');await p.waitForFunction(()=>window.__m2&&__m2.S.phase==='play'&&__m2.view);
 return p.evaluate(()=>({id:__m2.S.id,age:__m2.S.cfg.age,tier:__m2.S.cfg.tier,time:__m2.S.cfg.timeSec,bonus:__m2.S.cfg.bonusSec,P:__m2.problem.cfg.params,q:__m2.problem.q,sig:__m2.problem.sig}))}
const closed=p=>p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
const lastAtk=async p=>{const A=await atks(p);return A[A.length-1]};
const center=(p,sel)=>p.evaluate(sel=>{const b=document.querySelector(sel);b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},sel);
// 입력: 마우스 또는 실제 터치 (CDP). 칸은 잠금 중 aria-disabled 라서 Playwright click(활성 대기) 대신 좌표로 누른다
const input=(p,cdp)=>({cdp,async tap(sel){const [x,y]=await center(p,sel);if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}else await p.mouse.click(x,y)},
 async drag(a,b,steps){steps=steps||6;if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a[0],y:a[1]}]});for(let i=1;i<=steps;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a[0]+(b[0]-a[0])*i/steps,y:a[1]+(b[1]-a[1])*i/steps}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  else{await p.mouse.move(a[0],a[1]);await p.mouse.down();await p.mouse.move(b[0],b[1],{steps});await p.mouse.up()}}});
const S_=p=>p.evaluate(()=>({ph:__m2.S.phase,lives:__m2.S.lives,score:__m2.S.score,goal:__m2.S.goal,res:__m2.S.result,added:__m2.S.added,left:__m2.S.left(),dl:__m2.S.deadline,correct:__m2.S.correct,wrong:__m2.S.wrong}));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const J=x=>JSON.stringify(x);

/* ---------- 게임별 풀이 (정답은 출제된 문제에서) ---------- */
async function stroopAnswer(p,io,ok,key){const t=await p.evaluate(()=>__m2.view.trial);const K=await p.evaluate(()=>__m2.problem.q.colors);const c=ok?t.ink:(t.ink+1)%K;
 await p.waitForFunction(()=>performance.now()>=__m2.view.lockUntil);if(key)await p.keyboard.press(String(c+1));else await io.tap(`.sp-opt[data-c="${c}"]`)}
async function solveStroop(p,io,key){for(let i=0;i<40;i++){if(await p.evaluate(()=>__m2.S.phase!=='play'))return;await stroopAnswer(p,io,true,key)}}
async function agWord(p,io,key){const k=await p.evaluate(()=>__m2.view.k);const ids=await p.evaluate(()=>__m2.view.solution());const tiles=await p.evaluate(()=>__m2.view.word.tiles.map(t=>t.id));
 for(const id of ids){if(key)await p.keyboard.press(String(tiles.indexOf(id)+1));else await io.tap(`.ag-tile[data-id="${id}"]`)}
 await p.waitForFunction(k=>__m2.S.phase!=='play'||__m2.view.k===k+1,k,{timeout:8000})}
async function solveAnagram(p,io,key){for(let i=0;i<6;i++){if(await p.evaluate(()=>__m2.S.phase!=='play'))return;await agWord(p,io,key)}}
async function wsDrag(p,io,cells,rev){await p.evaluate(()=>__m2.view.show());const a=await p.evaluate(i=>__m2.view.cellCenter(i),rev?cells[cells.length-1]:cells[0]),b=await p.evaluate(i=>__m2.view.cellCenter(i),rev?cells[0]:cells[cells.length-1]);await io.drag(a,b)}
async function solveWords(p,io){const q=await p.evaluate(()=>__m2.problem.q);for(let i=0;i<q.words.length;i++){if(await p.evaluate(()=>__m2.S.phase!=='play'))return;if(await p.evaluate(i=>__m2.view.found.includes(i),i))continue;await wsDrag(p,io,q.words[i].cells,i%2===1)}}
async function odPick(p,io,i){await io.tap(`.od-it[data-i="${i}"]`)}
async function solveOdd(p,io){for(let r=0;r<6;r++){if(await p.evaluate(()=>__m2.S.phase!=='play'))return;const k=await p.evaluate(()=>__m2.view.k);const odd=await p.evaluate(()=>__m2.view.round.odd);await odPick(p,io,odd);
  await p.waitForFunction(k=>__m2.S.phase!=='play'||(__m2.view.k===k+1&&!__m2.view.locked),k,{timeout:8000})}}
const SOLVE={'mg2:stroop':solveStroop,'mg2:anagram':solveAnagram,'mg2:wordsearch':solveWords,'mg2:oddone':solveOdd};
const IDS=Object.keys(SOLVE);
// 결과 화면이 닫힌 뒤: 키를 눌러도 화면 기록이 늘지 않고, 게임·화면 자원이 모두 정리됨
const disposedAfter=async(p,key)=>{await closed(p);const n0=await p.evaluate(()=>(__m2.vlog||[]).length);await p.keyboard.press(key||'1');await sleep(80);return p.evaluate(n=>(__m2.vlog||[]).length===n&&__m2.game.disposed&&__m2.scope.disposed,n0)};

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();try{
 const pcCtx=await b.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});const {p,errs}=await newApp(b,PORT,{ctx:pcCtx});A0=await DG.attach(pcCtx,p,errs);await setupMage(p);const io=input(p);
 const save0=await p.evaluate(()=>localStorage.getItem('brainpark-rpg2-v1'));
 /* 15종 전체 준비 상태 (브라우저: 화면까지) — 운영 활성화는 꺼짐 */
 const rd=await p.evaluate(()=>{const r=BP2.MG2.readiness(),cf=BP2.MG2.allConfigs();return {ready:r.ready,impl:r.implemented,inv:r.invalid.length,miss:r.missing.length,live:BP2.MG2.liveEnabled(),flag:BP2.MG2.LIVE.enabled,real:cf.filter(c=>c.params).length,nul:cf.filter(c=>!c.params).length,
  views:BP2.MG2.ids().every(id=>typeof BP2.MG2.implOf(id).view==='function')}});
 check(rd.ready&&rd.impl===15&&!rd.inv&&!rd.miss&&rd.views,`readiness().ready=true (브라우저, 15/15 구현·화면) ${J(rd)}`);
 check(rd.live===false&&rd.flag===false,'LIVE.enabled=false·liveEnabled()=false (모두 구현돼도 운영 출제 꺼짐)');check(rd.real===300&&rd.nul===0,'실제 설정 300/300·params:null 0');
 /* PWA: 캐시 목록·버전에 새 스크립트, 모두 불러와짐 */
 const sw=await p.evaluate(async()=>{const t=await (await fetch('sw.js')).text();const files=['rpg2/mg2-words.js','rpg2/mg2-lang.js','rpg2/mg2-lang-views.js'];const st=await Promise.all(files.map(async f=>(await fetch(f)).status));
  return {inList:files.every(f=>t.includes(`'${f}'`)),st,ver:/phase27-5-(language|integration|final-qa)|phase27-6-operation-policy|phase27-7-battle-recovery|phase28-7-1-character-growth|phase28-7-2-monster-skill-growth|phase28-7-3a0-save-safety/.test(t),mods:!!(BP2.MG2W&&BP2.MG2L&&BP2.MG2LV)}});
 check(sw.inList&&sw.st.every(x=>x===200)&&sw.ver&&sw.mods,'PWA 캐시 목록·버전에 새 스크립트 3개, 실제로 불러와짐');
 /* 운영 경로 (테스트 목록 없음): 기존 미니게임 그대로 */
 await p.evaluate(()=>{window.__r2mg2pool=null});await toBattle(p);await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.r2-mg');check(!(await p.$('.m2')),'운영 경로는 기존 미니게임 그대로 (15종 구현 후에도)');await p.evaluate(()=>__r2run.finish('fail'));await settle(p);

 /* ===== 스트룹 ===== */
 // 1) 7세 보조: 10초·목표 20·색 3. 제출 버튼 없음, 선택지 글자는 중립색
 let I=await launch(p,'mg2:stroop','sub',7);check(I.time===10&&I.P.goal===20&&I.q.colors===3,'[스트룹] 7세 보조: 10초·목표 20·색 3');
 check(await p.evaluate(()=>{const c=[...document.querySelectorAll('.sp-opt b')].map(b=>getComputedStyle(b).color);return c.length===3&&new Set(c).size===1&&!document.querySelector('.m2-submit')&&!!document.querySelector('[data-k="time"]')&&/점수 0 \/ 20/.test(document.querySelector('.m2-hud').textContent)}),'[스트룹] 선택지 글자 모두 같은 중립색·제출 버튼 없음·남은 시간·점수/목표 표시');
 const w0=await p.evaluate(()=>{const t=__m2.view.trial,el=document.querySelector('.sp-word');return {t,color:getComputedStyle(el).color,text:el.textContent,fs:parseFloat(getComputedStyle(el).fontSize)}});
 const hex=await p.evaluate(i=>BP2.MG2L.SP_COLORS[i].hex,w0.t.ink);const rgb=h=>`rgb(${parseInt(h.slice(1,3),16)}, ${parseInt(h.slice(3,5),16)}, ${parseInt(h.slice(5,7),16)})`;
 check(w0.color===rgb(hex)&&w0.fs>=40,`[스트룹] 큰 글자(${w0.fs}px)·실제 글자 색 = 문제의 색`);await shot(p,'pc-stroop');
 await stroopAnswer(p,io,true);let s=await S_(p);check(s.score===10&&await p.evaluate(()=>__m2.view.idx===1&&!!document.querySelector('.lg-pop.good')),'[스트룹] 정답 → +10·+10 표시·바로 다음 문제');
 await stroopAnswer(p,io,false);s=await S_(p);check(s.score===5&&s.ph==='play'&&await p.evaluate(()=>__m2.view.idx===2&&!!document.querySelector('.lg-pop.bad')),'[스트룹] 오답 → -5·-5 표시·바로 다음 문제 (실패 아님)');
 // 연속 입력: 같은 버튼을 아주 빠르게 두 번 → 한 번만 채점
 {const t=await p.evaluate(()=>__m2.view.trial);await p.waitForFunction(()=>performance.now()>=__m2.view.lockUntil);await p.evaluate(c=>{const b=document.querySelector(`.sp-opt[data-c="${c}"]`);b.click();b.click()},t.ink);
  s=await S_(p);check(s.score===15&&s.correct+s.wrong===3&&await p.evaluate(()=>__m2.view.idx===3&&__m2.vlog.some(x=>x.t==='lock')),'[스트룹] 같은 선택 두 번 연속 → 한 번만 채점 (다음 문제에 중복 채점 안 됨)')}
 const t1=Date.now();await stroopAnswer(p,io,true);await closed(p);await settle(p);let A=await atks(p);
 check(A.length===1&&A[0].mg==='success'&&Date.now()-t1<3000,'[스트룹] 목표 20 도달 즉시 성공 (시간 끝까지 기다리지 않음), 결과 1번');
 // 2) 시간 초과: 6세 보조 10초에 10점만 → 시간 초과, 이후 입력 무효·정리
 I=await launch(p,'mg2:stroop','sub',6);await stroopAnswer(p,io,true);await p.waitForFunction(()=>__m2.S.result==='timeout',null,{timeout:13000});
 const el=await p.evaluate(()=>{const e=__m2.S.events;return e.find(x=>x.t==='done').at-e.find(x=>x.t==='play').at});check(el>=10000&&el<10400,`[스트룹] 10초에 시간 초과 (${el}ms)`);
 check(await disposedAfter(p,'1')&&(await S_(p)).score===10,'[스트룹] 시간 초과 뒤 입력 무효·입력 이벤트·타이머 정리');await settle(p);check((await lastAtk(p)).mg==='timeout','[스트룹] 목표 미달 → 시간 초과 실패');
 // 3) 키보드 + 콤보 (8세 주: 20초·목표 50·색 4)
 I=await launch(p,'mg2:stroop','main',8);check(I.q.colors===4&&I.P.goal===50&&I.time===20,'[스트룹] 8세 주: 색 4·목표 50·20초');
 for(let i=0;i<3;i++)await stroopAnswer(p,io,true,true);check(await p.evaluate(()=>__m2.view.combo===3&&/3 콤보/.test(document.querySelector('.sp-combo').textContent)&&__m2.S.score===30),'[스트룹] 숫자키 입력·3연속 정답 → 3 콤보 연출 (점수는 그대로 +10씩)');
 await solveStroop(p,io,true);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[스트룹] 키보드로 목표 50 성공');
 // 4) 10세 필살기: 색 6·45초·목표 120 (콤보 5·10)
 I=await launch(p,'mg2:stroop','ult',10);check(I.q.colors===6&&I.P.goal===120&&I.time===45,'[스트룹] 10세 필살기: 색 6·목표 120·45초');await shot(p,'pc-stroop-ult');
 await solveStroop(p,io);await p.waitForFunction(()=>__m2.S.result);check(await p.evaluate(()=>__m2.S.score===120&&__m2.vlog.filter(x=>x.t==='ans').length===12),'[스트룹] 12문제 연속 정답 = 120점 (콤보 보너스 점수 없음)');await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[스트룹] 필살기 성공');

 /* ===== 애너그램 ===== */
 // 1) 6세 보조: 그림 힌트, 2음절, 자동 제출
 I=await launch(p,'mg2:anagram','sub',6);check(I.q.words.length===1&&I.q.words[0].len===2&&I.time===10&&I.bonus===3,'[애너그램] 6세 보조: 낱말 1·2음절·10초·정답 +3초');
 check(await p.evaluate(()=>!!document.querySelector('.ag-emo')&&!document.querySelector('.m2-submit')&&!document.querySelector('.ag-hint').textContent.includes(__m2.problem.q.words[0].w)&&/❤️❤️/.test(document.querySelector('.m2-hud').textContent)),'[애너그램] 그림·설명 힌트 (정답 단어 없음)·제출 버튼 없음·생명 2');
 await shot(p,'pc-anagram-6');await agWord(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[애너그램] 글자 수만큼 고르면 자동 제출 → 성공');
 // 2) 8세 주: 낱말 2·25초. +3초 한 번, 고른 글자 빼기·다시 고르기, 오답 → 같은 낱말·완료 유지
 I=await launch(p,'mg2:anagram','main',8);check(I.time===25&&I.q.words.length===2&&I.q.hint==='meaning','[애너그램] 8세 주: 25초·낱말 2·뜻 힌트');
 const dl0=(await S_(p)).dl;await agWord(p,io);s=await S_(p);check(s.added===3000&&s.dl===dl0+3000&&s.score===1&&await p.evaluate(()=>__m2.vlog.filter(x=>x.t==='addTime'||x.t==='correct').length===1&&__m2.S.events.filter(e=>e.t==='addTime').length===1),'[애너그램] 정답 → 제한 시간 +3초 정확히 한 번 (공통 엔진만, 중복 없음)');
 {const w=await p.evaluate(()=>__m2.view.word),sol=await p.evaluate(()=>__m2.view.solution());
  await io.tap(`.ag-tile[data-id="${sol[0]}"]`);await io.tap(`.ag-tile[data-id="${sol[0]}"]`);check(J(await p.evaluate(()=>__m2.view.sel))===J([sol[0]]),'[애너그램] 사용한 글자는 다시 고를 수 없음 (연속 터치에도 한 번)');
  await io.tap('.ag-slot[data-slot="0"]');check(J(await p.evaluate(()=>__m2.view.sel))===J([]),'[애너그램] 고른 글자를 누르면 빠짐');
  // 오답: 순서를 뒤집어 고르기
  const wrong=sol.slice().reverse();for(const id of wrong)await io.tap(`.ag-tile[data-id="${id}"]`);await p.waitForFunction(()=>__m2.S.lives===1);await shot(p,'pc-anagram-wrong');
  await p.waitForFunction(()=>!__m2.view.locked);s=await S_(p);check(s.lives===1&&s.score===1&&s.added===3000&&await p.evaluate(()=>__m2.view.k===1&&__m2.view.sel.length===0),'[애너그램] 첫 오답: 생명 1·같은 낱말 다시·완료 낱말·남은 시간 유지');
  await agWord(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[애너그램] 다시 도전해서 마지막 낱말 → 성공')}
 // 3) 9세 강화: 방해 글자 1·시간 제한 없음. 정답 길이만큼 고르면 (방해 글자가 남아도) 자동 제출. 두 번째 오답 실패
 await p.evaluate(()=>{window.__r2slow=true});I=await launch(p,'mg2:anagram','power',9);
 check(I.q.words.every(w=>w.tiles.length===w.len+1&&w.tiles.filter(t=>t.decoy).length===1)&&I.time===null,'[애너그램] 9세 강화: 방해 글자 1·시간 제한 없음');
 check(await p.evaluate(()=>!document.querySelector('[data-k="time"]')),'[애너그램] 제한 없는 등급: 카운트다운 없음');
 {const w=await p.evaluate(()=>__m2.view.word),dec=w.tiles.find(t=>t.decoy).id,sol=await p.evaluate(()=>__m2.view.solution());const pickIds=[dec,...sol.slice(0,w.len-1)];
  for(const id of pickIds)await io.tap(`.ag-tile[data-id="${id}"]`);await p.waitForFunction(()=>__m2.S.lives===1);
  check(await p.evaluate(()=>__m2.vlog.filter(x=>x.t==='judge').length===1&&__m2.vlog.find(x=>x.t==='judge').ids.length===__m2.view.word.len),'[애너그램] 방해 글자가 남아도 정답 길이만큼 고르면 자동 제출');
  await p.waitForFunction(()=>!__m2.view.locked);for(const id of pickIds)await io.tap(`.ag-tile[data-id="${id}"]`);await p.waitForFunction(()=>__m2.S.result==='fail');
  check(await p.evaluate(()=>/정답/.test(document.querySelector('.ag-mean').textContent)),'[애너그램] 실패하면 정답 공개');await closed(p);await settle(p);check((await lastAtk(p)).mg==='fail','[애너그램] 두 번째 오답 → 실패')}
 await p.evaluate(()=>{window.__r2slow=false});
 // 4) 10세 필살기: 낱말 4·긴 낱말(6음절)·방해 글자 2·분야 힌트, 키보드 숫자로 풀기
 I=await launch(p,'mg2:anagram','ult',10);check(I.q.words.length===4&&I.q.words.every(w=>w.len===6&&w.tiles.length===8)&&I.q.hint==='topic','[애너그램] 10세 필살기: 6음절 낱말 4개·방해 글자 2·분야 힌트');
 check(await p.evaluate(()=>/분야/.test(document.querySelector('.ag-hint').textContent)),'[애너그램] 분야 힌트 표시');await shot(p,'pc-anagram-ult');
 await solveAnagram(p,io,true);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[애너그램] 숫자키로 낱말 4개 → 성공');

 /* ===== 단어찾기 ===== */
 // 1) 6세 보조 3×3: 가로 정방향 하나를 마우스로 끌어 찾기
 I=await launch(p,'mg2:wordsearch','sub',6);check(I.q.grid===3&&I.q.words.length===1&&I.q.words[0].dir==='E'&&I.time===10,'[단어찾기] 6세 보조: 3×3·1단어·가로 정방향·10초');
 check(await p.evaluate(()=>!document.querySelector('.m2-submit')&&document.querySelectorAll('.ws-c').length===9),'[단어찾기] 제출 버튼 없음·9칸');
 await solveWords(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[단어찾기] 마우스 드래그로 찾기 → 자동 성공');
 // 2) 8세 주 5×5 (단어 3): 틀린 경로(벌점 없음·사라짐), 반대로 끌기, 이미 찾은 단어 다시, 키보드 선택
 I=await launch(p,'mg2:wordsearch','main',8);check(I.q.grid===5&&I.q.words.length===3&&I.time===30,'[단어찾기] 8세 주: 5×5·3단어·30초');
 {const q=I.q,all=new Set(q.words.flatMap(x=>x.cells));let bad=null;for(let r=0;r<5&&!bad;r++){const row=[r*5,r*5+1,r*5+2];if(!q.words.some(x=>x.cells.join()===row.join()||x.cells.join()===row.slice().reverse().join()))bad=row}
  await wsDrag(p,io,bad);s=await S_(p);check(s.score===0&&s.ph==='play'&&s.lives===null&&await p.evaluate(()=>!!document.querySelector('.ws-bad')),'[단어찾기] 틀린 경로: 벌점·생명 없음, 빨간 표시');
  await p.waitForFunction(()=>!document.querySelector('.ws-bad'),null,{timeout:2000});check(true,'[단어찾기] 틀린 경로는 잠시 뒤 사라짐');
  await wsDrag(p,io,q.words[0].cells,true);s=await S_(p);check(s.score===1&&await p.evaluate(()=>__m2.view.found.join()==='0'&&document.querySelectorAll('.ws-found').length===1&&document.querySelector('.ws-w[data-w="0"]').classList.contains('done')),'[단어찾기] 반대 방향으로 끌어도 같은 칸이면 인정·경로 색 표시·목록 완료 표시');
  await shot(p,'pc-wordsearch-found');
  await wsDrag(p,io,q.words[0].cells);s=await S_(p);check(s.score===1&&await p.evaluate(()=>__m2.vlog.some(x=>x.t==='again')),'[단어찾기] 이미 찾은 단어 다시 선택: 진행률 그대로');
  await wsDrag(p,io,q.words[1].cells);
  // 키보드: 방향키로 커서 이동, Enter 로 시작·끝
  const w=q.words[2],rc=i=>[Math.floor(i/5),i%5];const go=async to=>{const cur=await p.evaluate(()=>__m2.view.cur);const [r0,c0]=rc(cur),[r1,c1]=rc(to);for(let i=0;i<Math.abs(r1-r0);i++)await p.keyboard.press(r1>r0?'ArrowDown':'ArrowUp');for(let i=0;i<Math.abs(c1-c0);i++)await p.keyboard.press(c1>c0?'ArrowRight':'ArrowLeft')};
  await go(w.cells[0]);await p.keyboard.press('Enter');check(await p.evaluate(c=>__m2.view.anchor===c&&document.querySelector(`.ws-c[data-i="${c}"]`).classList.contains('anc'),w.cells[0]),'[단어찾기] 키보드: Enter 로 시작점');
  await go(w.cells[w.cells.length-1]);check(await p.evaluate(()=>!!document.querySelector('.ws-pv')),'[단어찾기] 선택 경로 미리보기');await p.keyboard.press('Enter');
  await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[단어찾기] 방향키+Enter 로 마지막 단어 → 성공')}
 // 3) 시간 초과 (7세 보조 10초)
 await p.evaluate(()=>{window.__r2slow=true});I=await launch(p,'mg2:wordsearch','sub',7);await p.waitForFunction(()=>__m2.S.result==='timeout',null,{timeout:13000});
 check(await p.evaluate(()=>document.querySelectorAll('.ws-ans').length===1),'[단어찾기] 시간 초과 → 못 찾은 단어 위치 공개');check(await disposedAfter(p,'Enter'),'[단어찾기] 종료 뒤 입력·타이머 정리');await settle(p);check((await lastAtk(p)).mg==='timeout','[단어찾기] 보조 시간 초과 실패');
 await p.evaluate(()=>{window.__r2slow=false});
 // 4) 끄는 중 포커스를 잃으면 경로를 버린다 (돌아와서 남아 있지 않음)
 I=await launch(p,'mg2:wordsearch','power',9);check(I.time===null&&I.q.grid===7&&I.q.words.length===4,'[단어찾기] 9세 강화: 7×7·4단어·시간 제한 없음');
 {const c=I.q.words[0].cells;await p.evaluate(()=>__m2.view.show());const a=await p.evaluate(i=>__m2.view.cellCenter(i),c[0]),z=await p.evaluate(i=>__m2.view.cellCenter(i),c[c.length-1]);
  await p.mouse.move(a[0],a[1]);await p.mouse.down();await p.mouse.move(z[0],z[1],{steps:4});check((await p.evaluate(()=>__m2.view.drag||[])).length===c.length,'[단어찾기] 끄는 중 경로 = 단어 길이');
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));check(await p.evaluate(()=>__m2.view.drag===null),'[단어찾기] 포커스 잃음 → 끌던 경로 버림');await p.mouse.up();
  check((await S_(p)).score===0&&!(await p.evaluate(()=>__m2.vlog.some(x=>x.t==='sel'))),'[단어찾기] 돌아와서 손을 떼도 선택되지 않음');
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});await p.mouse.move(a[0],a[1]);await p.mouse.down();await p.mouse.move(z[0],z[1],{steps:3});
  await p.evaluate(()=>{document.dispatchEvent(new Event('visibilitychange'))});const dropped=await p.evaluate(()=>__m2.view.drag===null);await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});await p.mouse.up();
  check(dropped&&(await S_(p)).score===0,'[단어찾기] 앱 전환(화면 숨김) → 끌던 경로 버림');
  await solveWords(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[단어찾기] 강화 성공')}
 // 5) 9세 필살기 9×9 (8방향, 6단어)
 I=await launch(p,'mg2:wordsearch','ult',9);check(I.q.grid===9&&I.q.words.length===6,'[단어찾기] 9세 필살기: 9×9·6단어');await shot(p,'pc-wordsearch-ult');
 await solveWords(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[단어찾기] 9×9 모두 찾아 성공');

 /* ===== 다른 그림 찾기 ===== */
 // 1) 6세 보조 2×2·5초
 I=await launch(p,'mg2:oddone','sub',6);check(I.q.n===4&&I.time===5&&I.q.rounds.length===1,'[다른 그림] 6세 보조: 그림 4·5초·문제 1');check(await p.evaluate(()=>!document.querySelector('.m2-submit')&&document.querySelectorAll('.od-it').length===4),'[다른 그림] 제출 버튼 없음·2×2');
 await shot(p,'pc-oddone-6');await solveOdd(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[다른 그림] 정답 그림 → 성공');
 // 2) 7세 주 3×3·15초·문제 2: 오답 두 번 연속 눌림 → 생명 1개만, 같은 문제 유지. 정답 → 공개 뒤 다음 문제, 시간 이어짐
 I=await launch(p,'mg2:oddone','main',7);check(I.q.n===9&&I.time===15&&I.q.rounds.length===2,'[다른 그림] 7세 주: 3×3·15초·문제 2');
 {const odd=I.q.rounds[0].odd,wi=(odd+1)%9,dl=(await S_(p)).dl;await p.evaluate(i=>{const b=document.querySelector(`.od-it[data-i="${i}"]`);b.click();b.click()},wi);
  s=await S_(p);check(s.lives===1&&s.ph==='play'&&await p.evaluate(()=>__m2.view.k===0&&document.querySelector('.od-it.nope')!=null),'[다른 그림] 오답 두 번 연속 눌림 → 생명 1개만·같은 문제·흔들림');
  await p.waitForFunction(()=>!__m2.view.locked);await odPick(p,io,odd);check(await p.evaluate(()=>!!document.querySelector('.od-it.win')&&/다른 점/.test(document.querySelector('.pz-od .pz-msg').textContent)),'[다른 그림] 정답: 확대·반짝임·다른 점 강조');await shot(p,'pc-oddone-win');
  await p.waitForFunction(()=>__m2.view.k===1);const nx=await p.evaluate(()=>__m2.vlog.find(x=>x.t==='next').ms);s=await S_(p);
  console.log(`  [다른 그림] 정답 공개 → 다음 문제 ${nx}ms`);  check(nx>=450&&nx<900&&s.dl===dl&&s.lives===1,`[다른 그림] 정답 공개 ${nx}ms 뒤 다음 문제 (남은 시간·생명 초기화 안 함)`);
  await solveOdd(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[다른 그림] 문제 2개 → 성공')}
 // 3) 시간 초과 (6세 보조 5초) / 두 번째 오답 실패 (8세 강화 4×4)
 await p.evaluate(()=>{window.__r2slow=true});I=await launch(p,'mg2:oddone','sub',6);await p.waitForFunction(()=>__m2.S.result==='timeout',null,{timeout:8000});check(await p.evaluate(()=>!!document.querySelector('.od-it.ans')),'[다른 그림] 시간 초과 → 정답 그림 표시');await closed(p);await settle(p);check((await lastAtk(p)).mg==='timeout','[다른 그림] 5초 시간 초과 실패');
 I=await launch(p,'mg2:oddone','power',8);check(I.q.n===16&&I.time===null&&I.q.rounds.every(r=>r.dists.length===1),'[다른 그림] 8세 강화: 4×4·시간 제한 없음·방해 특징 1종');
 {const odd=I.q.rounds[0].odd;await odPick(p,io,(odd+1)%16);await p.waitForFunction(()=>!__m2.view.locked&&__m2.S.lives===1);await odPick(p,io,(odd+2)%16);await p.waitForFunction(()=>__m2.S.result==='fail');
  check(await disposedAfter(p,'ArrowRight'),'[다른 그림] 종료 뒤 입력·타이머 정리');await settle(p);check((await lastAtk(p)).mg==='fail','[다른 그림] 두 번째 오답 → 실패')}
 await p.evaluate(()=>{window.__r2slow=false});
 // 4) 10세 필살기 5×5·문제 4 (키보드: 방향키 이동 + Enter)
 I=await launch(p,'mg2:oddone','ult',10);check(I.q.n===25&&I.q.rounds.length===4,'[다른 그림] 10세 필살기: 5×5·문제 4');await shot(p,'pc-oddone-ult');
 {const odd=await p.evaluate(()=>__m2.view.round.odd);await p.focus('.od-it[data-i="0"]');for(let i=0;i<Math.floor(odd/5);i++)await p.keyboard.press('ArrowDown');for(let i=0;i<odd%5;i++)await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Enter');await p.waitForFunction(()=>__m2.view.k===1&&!__m2.view.locked);check((await S_(p)).score===1,'[다른 그림] 방향키로 이동·Enter 로 고르기')}
 await solveOdd(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[다른 그림] 문제 4개 → 성공');
 // 5) 화면에서 실제로 구별되는지: 그린 그림을 픽셀로 비교 (모든 나이·등급 × 씨앗 4개, 휴대폰 크기 48px)
 {const rep=await p.evaluate(async seeds=>{const M=BP2.MG2,LV=BP2.MG2LV,L=BP2.MG2L,PX=48;const cv=document.createElement('canvas');cv.width=cv.height=PX;const g=cv.getContext('2d',{willReadFrequently:true});
   const raster=async svg=>{const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));await img.decode();g.clearRect(0,0,PX,PX);g.fillStyle='#fff';g.fillRect(0,0,PX,PX);g.drawImage(img,0,0,PX,PX);return g.getImageData(0,0,PX,PX).data};
   const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>60)n++;return n};
   let min=1e9,minAt='',rounds=0,same=0,bad=[];const byF={};
   for(const a of M.AGES)for(const t of M.TIERS)for(const s of seeds){const p=M.makeProblem('mg2:oddone',M.config('mg2:oddone',a,t),{rng:BP2.RNG.seeded(s*977+a*13+t.length)});
    for(const rd of p.q.rounds){rounds++;const sj=L.OD_SUBJ.find(x=>x.k===rd.subj);const ras=[];for(const it of rd.items)ras.push(await raster(LV.itemSvg(it,sj,PX)));
     const o=ras[rd.odd];let m=1e9;ras.forEach((r,i)=>{if(i!==rd.odd)m=Math.min(m,diff(o,r))});const f=rd.target;byF[f]=Math.min(byF[f]==null?1e9:byF[f],m);if(m<min){min=m;minAt=`${a}/${t}/${f}`}
     if(m<10)bad.push(`${a}/${t}/${f}:${m}`);
     // 모델 특징이 같은 그림은 화면도 같다 (렌더링이 특징에만 따름)
     const key=it=>J(it);const J=JSON.stringify;for(let i=0;i<ras.length;i++)for(let j=i+1;j<Math.min(ras.length,i+4);j++)if(J(rd.items[i])===J(rd.items[j])&&diff(ras[i],ras[j])>0)same++}}
   return {min,minAt,rounds,same,bad:bad.slice(0,5),byF}},[1,2,3,4].map(x=>x+(SEED_BASE-1)*10));
  check(!rep.bad.length&&rep.min>=10,`[다른 그림] 화면 비교 ${rep.rounds}문제: 정답 그림과 가장 비슷한 그림도 48px 에서 ${rep.min}픽셀 이상 다름 (최소 ${rep.minAt}) ${J(rep.byF)} ${rep.bad.join(' ')}`);
  check(rep.same===0,'[다른 그림] 특징이 같은 그림은 화면에서도 똑같이 그려짐 (모델에만 있는 차이 없음)');console.log(`  [다른 그림 화면 비교] ${rep.rounds}문제, 특징별 최소 픽셀 차이(48px) ${J(rep.byF)}`)}

 /* ===== 물리 게임 안전장치: 앱 전환·포커스 잃음 → 누른 방향키·끌기 상태 해제 (Phase 27.5-4 보완) ===== */
 I=await launch(p,'mg2:pong','sub',8);await p.keyboard.down('ArrowRight');check((await p.evaluate(()=>__m2.view.held)).hold===1,'[핑퐁] 방향키 누르는 중');
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')));let h=await p.evaluate(()=>__m2.view.held);check(h.hold===0&&!h.keys.length,'[핑퐁] 포커스 잃음 → 누르던 방향키 해제 (keyup 없이)');await p.keyboard.up('ArrowRight');
 await p.keyboard.down('ArrowLeft');await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});h=await p.evaluate(()=>__m2.view.held);
 await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});check(h.hold===0&&!h.keys.length&&!h.drag,'[핑퐁] 앱 전환(화면 숨김) → 방향키·끌기 해제, 돌아와도 패들이 혼자 움직이지 않음');await p.keyboard.up('ArrowLeft');
 await p.evaluate(()=>__m2.S.giveUp());await closed(p);await settle(p);
 I=await launch(p,'mg2:angle','sub',6);{const r=await p.evaluate(()=>{const b=document.querySelector('.ph-svg').getBoundingClientRect();return [b.left+b.width*.5,b.top+b.height*.3]});await p.mouse.move(r[0],r[1]);await p.mouse.down();
  check(await p.evaluate(()=>__m2.view.aiming),'[각도] 끌어서 조준 중');await p.evaluate(()=>window.dispatchEvent(new Event('blur')));check(!(await p.evaluate(()=>__m2.view.aiming)),'[각도] 포커스 잃음 → 조준 끌기 해제');await p.mouse.up()}
 await p.evaluate(()=>__m2.S.giveUp());await closed(p);await settle(p);

 /* ===== 공통: 저장 유지·오류 없음 ===== */
 const save1=await p.evaluate(()=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))),s0=JSON.parse(save0);
 check(save1.cls===s0.cls&&J(save1.owned)===J(s0.owned)&&Object.keys(s0).every(k=>k in save1)&&IDS.every(id=>Array.isArray(save1.hist[id])),'저장 데이터 유지 (기존 키 그대로·출제 이력만 추가)');
 check(!errs.length,'PC 오류 없음 '+errs.slice(0,3).join(' | '));
 await DG.close(A0);A0=null;

 /* ===== 휴대폰 320·360·390·430: 가장 큰 화면(10세 필살기) + 실제 터치 ===== */
 for(const w of [320,360,390,430]){const ctx=await b.newContext({viewport:{width:w,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const m=await newApp(b,PORT,{ctx});const q2=m.p;AM=await DG.attach(ctx,q2,m.errs);await setupMage(q2);const cdp=await ctx.newCDPSession(q2);const tio=input(q2,cdp);
  for(const id of IDS){I=await launch(q2,id,'ult',id==='mg2:wordsearch'?9:10,{tap:true});
   const Lr=await q2.evaluate(()=>{const W=innerWidth,area=document.querySelector('.m2-area');const els=[...document.querySelectorAll('.m2 .pz *')].filter(e=>e.getBoundingClientRect().width>0);
    const sz=sel=>[...document.querySelectorAll(sel)].map(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});
    return {doc:document.documentElement.scrollWidth<=W,over:els.filter(e=>{const r=e.getBoundingClientRect();return r.right>W+1||r.left<-1}).length,areaOver:area.scrollWidth<=area.clientWidth+1,
     btn:Math.min(...sz('.sp-opt,.ag-tile,.ag-slot,.od-it').concat([999])),cell:Math.min(...sz('.ws-c').concat([999])),font:Math.min(...[...document.querySelectorAll('.ws-c')].map(e=>parseFloat(getComputedStyle(e).fontSize)).concat([999]))}});
   check(Lr.doc&&Lr.over===0&&Lr.areaOver,`${w}px ${id.slice(4)} 필살기: 가로 넘침 없음`);
   if(id==='mg2:wordsearch')check(Lr.cell>=30&&Lr.font>=15,`${w}px 단어찾기 9×9: 칸 ${Lr.cell.toFixed(0)}px·글자 ${Lr.font.toFixed(0)}px`);else check(Lr.btn>=40,`${w}px ${id.slice(4)}: 누를 칸 ${Lr.btn.toFixed(0)}px (40px 이상)`);
   console.log(`  [${w}px ${id.slice(4)}] 최소 칸 ${Math.round(id==='mg2:wordsearch'?Lr.cell:Lr.btn)}px${id==='mg2:wordsearch'?' · 글자 '+Lr.font.toFixed(1)+'px':''}`);
   await shot(q2,`mobile-${w}-${id.slice(4)}`);
   if(id==='mg2:oddone'){// 연속 터치: 오답 그림 두 번 빠르게 → 생명 1개만
    const odd=await q2.evaluate(()=>__m2.view.round.odd);const wi=(odd+3)%25;await tio.tap(`.od-it[data-i="${wi}"]`);await tio.tap(`.od-it[data-i="${wi}"]`);check((await S_(q2)).lives===1,`${w}px 다른 그림: 오답 연속 터치 → 생명 1개만`);await q2.waitForFunction(()=>!__m2.view.locked)}
   if(id==='mg2:anagram'){const sol=await q2.evaluate(()=>__m2.view.solution());await tio.tap(`.ag-tile[data-id="${sol[0]}"]`);await tio.tap(`.ag-tile[data-id="${sol[0]}"]`);check((await q2.evaluate(()=>__m2.view.sel)).length===1,`${w}px 애너그램: 같은 글자 연속 터치 → 한 번만`);await tio.tap('.ag-slot[data-slot="0"]')}
   await SOLVE[id](q2,tio);await closed(q2);await settle(q2);const r=await lastAtk(q2);check(r&&r.mg==='success',`${w}px ${id.slice(4)}: 실제 터치로 성공 (결과 1번)`)}
  check(!m.errs.length,`${w}px 오류 없음 `+m.errs.slice(0,3).join(' | '));await DG.close(AM);AM=null;await ctx.close()}
}catch(e){const d=await DG.dump('lang-fail-'+Date.now(),AM||A0,{lastPassed:LAST,error:e.message,stack:e.stack,seedBase:SEED_BASE});
 check(false,'예외 (마지막 통과: '+LAST+'): '+e.message+' '+(e.stack||'').split('\n')[1]+(d?' · 진단: '+d:''))}
finally{await Promise.all(PEND).catch(()=>{});await b.close();srv.kill();done('rpg2-mg2-lang-ui')}})();
