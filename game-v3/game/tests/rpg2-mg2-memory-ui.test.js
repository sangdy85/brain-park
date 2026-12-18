// Phase 27.5-3 기억력 3종 실제 플레이 검사 (PC 마우스·키보드, 휴대폰 320/360/390/430 실제 터치)
// 실제 전투에서 스킬을 써서 출제된 문제를 실제 입력으로 푼다. 문제 난수는 고정(SEED_BASE), 대기는 시간보다 상태 기준.
// 기억(공개·점등) 시간: 타이밍 검사는 운영 값 그대로(배율 1)로 하고, 나머지 흐름 검사만 테스트 전용 배율(__r2mgScale)로 줄인다.
//   배율은 실제 기다리는 시간만 바꾸고 난이도 값(S.memMsConfig)은 그대로다 → 검사에서 둘을 따로 확인한다.
// 실패하면 DIAG 폴더에 진단(게임·나이·등급·씨앗·서명·세션·입력·화면 기록·콘솔·스크린샷·trace)을 남긴다.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const DG=require('./_diag');const U=require('./_util'),{serve,newApp,done}=U;let LAST='',NFAIL=0,A0=null,AM=null;const PEND=[];
const check=(ok,m)=>{if(m)LAST=m;U.check(ok,m||'-');if(!ok&&DG.DIAG)PEND.push(DG.dump('memory-check-'+(++NFAIL),AM||A0,{check:m,seedBase:SEED_BASE}))};
const PORT=+process.env.PORT||8802,SHOTS=process.env.SHOTS||'';
const SEED_BASE=+process.env.SEED_BASE||1;let launchN=0;
const SCALE=.25;   // 흐름 검사용 테스트 배율 (운영 값은 1)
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
async function launch(p,id,tier,age,o={}){const seed=SEED_BASE*1000+(++launchN);
 await p.evaluate(([id,a,seed,sc])=>{window.__r2mg2pool=[id];window.__r2mg2seed=seed;window.__r2mgScale=sc;BPX.S.age=a;const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));if(d.hist&&d.hist.__mg2)d.hist.__mg2.last=null;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))},[id,age,seed,o.scale||SCALE]);
 await toBattle(p);await p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;B.player.mp=B.player.maxMp;__r2battle.refresh()});
 const sel=`button.r2-use[data-s="${SK[tier]}"]`;o.tap?await p.tap(sel):await p.click(sel);await p.waitForSelector('.m2 .m2-start');
 o.tap?await p.tap('.m2-start'):await p.click('.m2-start');await p.waitForFunction(()=>window.__m2&&__m2.S.phase!=='intro'&&document.querySelector('.m2-area .pz'));
 return p.evaluate(()=>({id:__m2.S.id,age:__m2.S.cfg.age,tier:__m2.S.cfg.tier,time:__m2.S.cfg.timeSec,P:__m2.problem.cfg.params,q:__m2.problem.q}))}
const closed=p=>p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:15000});
const phase=(p,ph,t)=>p.waitForFunction(ph=>__m2.S.phase===ph,ph,{timeout:t||15000});
const lastAtk=async p=>{const A=await atks(p);return A[A.length-1]};
const center=(p,sel)=>p.evaluate(sel=>{const b=document.querySelector(sel);b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},sel);
// 입력: 마우스 클릭 또는 실제 터치 (CDP). 게임 칸은 기억·비교 중 aria-disabled 라서 Playwright click(활성 대기) 대신 좌표로 실제 클릭한다
const input=(p,cdp)=>({async tap(sel){const [x,y]=await center(p,sel);if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}else await p.mouse.click(x,y)}});
const S_=p=>p.evaluate(()=>({ph:__m2.S.phase,stage:__m2.S.stage,round:__m2.S.round,lives:__m2.S.lives,att:__m2.S.attempts,score:__m2.S.score,res:__m2.S.result,retry:__m2.S.retry}));

/* ---------- 게임별 풀이 (정답은 출제된 문제에서) ---------- */
async function solveCards(p,io,opt={}){const q=await p.evaluate(()=>__m2.problem.q);await phase(p,'play');const by={};q.deck.forEach((k,i)=>(by[k]=by[k]||[]).push(i));const pairs=Object.values(by);
 const wrongs=[];if(opt.wrong){for(let i=0;i<opt.wrong;i++){const a=pairs[i%pairs.length][0],b=pairs[(i+1)%pairs.length][0];wrongs.push([a,b])}}
 for(const [a,b] of wrongs){await io.tap(`.cm-card[data-i="${a}"]`);await io.tap(`.cm-card[data-i="${b}"]`);if(await p.evaluate(()=>__m2.S.phase!=='play'))return;await p.waitForFunction(()=>!__m2.view.busy&&__m2.view.open.length===0,null,{timeout:8000})}
 for(const [a,b] of pairs){if(await p.evaluate(()=>__m2.S.phase!=='play'))return;await io.tap(`.cm-card[data-i="${a}"]`);await io.tap(`.cm-card[data-i="${b}"]`)}}
async function solveInstantRound(p,io,early){const st=await p.evaluate(()=>__m2.S.stage);const lay=await p.evaluate(()=>__m2.view.layout);
 if(!early)await p.waitForFunction(st=>__m2.S.phase==='play'&&__m2.S.stage===st,st,{timeout:20000});
 for(const c of lay)await io.tap(`.im-cell.num[data-c="${c}"]`)}
async function solveInstant(p,io,opt={}){const R=await p.evaluate(()=>__m2.S.rounds);for(let r=0;r<R;r++){if(await p.evaluate(()=>__m2.S.phase==='done'))return;
  await p.waitForFunction(r=>__m2.S.round===r+1&&__m2.S.phase==='memorize',r,{timeout:20000}).catch(()=>{});await solveInstantRound(p,io,opt.early)}}
async function solveColorRound(p,io,keys){const st=await p.evaluate(()=>__m2.S.stage);await p.waitForFunction(st=>__m2.S.phase==='play'&&__m2.S.stage===st,st,{timeout:20000});
 const seq=await p.evaluate(()=>__m2.view.seq);for(const k of seq){if(keys)await p.keyboard.press(String(k+1));else await io.tap(`.cs-btn[data-k="${k}"]`)}}
async function solveColor(p,io,keys){const R=await p.evaluate(()=>__m2.S.rounds);for(let r=0;r<R;r++){if(await p.evaluate(()=>__m2.S.phase==='done'))return;
  await p.waitForFunction(r=>__m2.S.round===r+1&&__m2.S.phase==='memorize',r,{timeout:20000});await solveColorRound(p,io,keys)}}
const SOLVE={'mg2:cardmatch':solveCards,'mg2:instantmemory':solveInstant,'mg2:colorsequence':solveColor};
const IDS=Object.keys(SOLVE);

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();try{
 const pcCtx=await b.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});const {p,errs}=await newApp(b,PORT,{ctx:pcCtx});A0=await DG.attach(pcCtx,p,errs);await setupMage(p);const io=input(p);
 const save0=await p.evaluate(()=>localStorage.getItem('brainpark-rpg2-v1'));
 // Phase 27.5-5: 언어·관찰 4종이 더해져 15/15 (기억력 3종 포함 모두 화면까지 준비, 운영 활성화는 계속 꺼짐)
 check(await p.evaluate(()=>BP2.MG2.liveEnabled()===false&&BP2.MG2.readiness().implemented===15&&BP2.MG2.readiness().invalid.length===0),'15/15 구현·화면까지 준비 (운영 활성화는 꺼짐)');
 /* PWA: 캐시 목록에 새 스크립트, 모두 불러와짐 */
 const sw=await p.evaluate(async()=>{const t=await (await fetch('sw.js')).text();const files=['rpg2/mg2-memory.js','rpg2/mg2-memory-views.js'];const st=await Promise.all(files.map(async f=>(await fetch(f)).status));return {inList:files.every(f=>t.includes(`'${f}'`)),st,ver:/phase27-5-(memory|physics|language|integration|final-qa)|phase27-6-operation-policy|phase27-7-battle-recovery|phase28-7-1-character-growth|phase28-7-2-monster-skill-growth|phase28-7-3a0-save-safety/.test(t),mods:!!(BP2.MG2M&&BP2.MG2.implOf('mg2:cardmatch').view)}});
 check(sw.inList&&sw.st.every(x=>x===200)&&sw.ver&&sw.mods,'PWA 캐시 목록·버전에 새 스크립트, 실제로 불러와짐');
 /* 기존 8종 운영 경로 그대로 */
 await p.evaluate(()=>{window.__r2mg2pool=null});await toBattle(p);await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.r2-mg');check(!(await p.$('.m2')),'운영 경로는 기존 미니게임 그대로');await p.evaluate(()=>__r2run.finish('fail'));await settle(p);

 /* ===== 카드 짝맞추기 ===== */
 // 1) 운영 시간 그대로(배율 1): 6세 보조 공개 8초
 let I=await launch(p,'mg2:cardmatch','sub',6,{scale:1});check(I.P.revealSec===8&&I.q.deck.length===4&&I.time===null,'[카드] 6세 보조: 카드 4장·공개 8초·풀이 시간 없음');
 check(await p.evaluate(()=>document.querySelectorAll('.cm-card.up').length===4&&!document.querySelector('[data-k="time"]')&&!!document.querySelector('[data-k="mem"]')&&/기회 4/.test(document.querySelector('.m2-hud').textContent)),'[카드] 공개 단계: 모든 카드 보임·카운트다운 없음·기회 4 표시');
 await shot(p,'pc-card-reveal');
 await io.tap('.cm-card[data-i="0"]');check(await p.evaluate(()=>__m2.view.open.length===0&&__m2.S.attempts===4),'[카드] 공개 중 누르기: 무시');
 await phase(p,'play',12000);const ev=await p.evaluate(()=>{const e=__m2.S.events;const m=e.find(x=>x.t==='memorize'),pl=e.find(x=>x.t==='play');return pl.at-m.at});
 check(ev>=8000&&ev<8400,`[카드] 실제 공개 시간 ${ev}ms (8초)`);await p.waitForFunction(()=>document.querySelectorAll('.cm-card.up').length===0);
 // 같은 카드 두 번 → 하나만 열림. 다른 그림 → 비교 기회 차감·1초 동안 다른 카드 못 누름·1초 뒤 뒤집힘
 const q=I.q,by={};q.deck.forEach((k,i)=>(by[k]=by[k]||[]).push(i));const pr=Object.values(by);
 await io.tap(`.cm-card[data-i="${pr[0][0]}"]`);await io.tap(`.cm-card[data-i="${pr[0][0]}"]`);check(await p.evaluate(()=>__m2.view.open.length===1&&__m2.S.attempts===4),'[카드] 같은 카드 다시 누르기: 무시 (비교 안 함)');
 await io.tap(`.cm-card[data-i="${pr[1][0]}"]`);const t1=Date.now();
 check(await p.evaluate(()=>__m2.S.attempts===3&&__m2.view.busy&&document.querySelectorAll('.cm-card.up').length===2),'[카드] 다른 그림: 기회 1 차감·두 장 공개 유지');
 await io.tap(`.cm-card[data-i="${pr[1][1]}"]`);check(await p.evaluate(()=>__m2.view.open.length===2&&__m2.S.attempts===3),'[카드] 비교 처리 중 다른 카드 누르기: 무시');
 await shot(p,'pc-card-wrong');
 await p.waitForFunction(()=>!__m2.view.busy&&document.querySelectorAll('.cm-card.up').length===0,null,{timeout:4000});const fb=Date.now()-t1;check(fb>=900&&fb<1700,`[카드] 다시 뒤집기까지 ${fb}ms (1초)`);
 await io.tap(`.cm-card[data-i="${pr[0][0]}"]`);await io.tap(`.cm-card[data-i="${pr[0][1]}"]`);check(await p.evaluate(()=>__m2.S.attempts===2&&__m2.S.score===1&&document.querySelectorAll('.cm-card.done').length===2),'[카드] 같은 그림: 기회 1 차감·공개 유지');
 await io.tap(`.cm-card[data-i="${pr[0][0]}"]`);check(await p.evaluate(()=>__m2.view.open.length===0),'[카드] 맞춘 카드 다시 선택 불가');
 // 연속 클릭: 마지막 짝을 여러 번 빠르게
 await p.evaluate(([a,b])=>{for(let i=0;i<4;i++){document.querySelector(`.cm-card[data-i="${a}"]`).click();document.querySelector(`.cm-card[data-i="${b}"]`).click()}},pr[1]);
 await closed(p);await settle(p);let A=await atks(p);check(A.length===1&&A[0].mg==='success','[카드] 모든 짝 → 자동 성공, 연속 클릭에도 전투 결과 1번');
 // 2) 마지막 비교 기회에서 성공 우선 (7세 보조: 기회 4, 짝 2 → 오답 2 + 정답 2)
 I=await launch(p,'mg2:cardmatch','sub',7);await solveCards(p,io,{wrong:2});await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[카드] 마지막 기회로 마지막 짝 → 성공 우선');
 // 3) 기회 소진 실패 (8세 보조: 오답 4번)
 // 결과 화면을 운영처럼 1초 보여 주게 (__r2slow): 실패 때 정답 공개를 확인하려고
 await p.evaluate(()=>{window.__r2slow=true});I=await launch(p,'mg2:cardmatch','sub',8);await solveCards(p,io,{wrong:4});await p.waitForFunction(()=>__m2.S.result==='fail');
 check(await p.evaluate(()=>document.querySelectorAll('.cm-card.up').length===4),'[카드] 실패하면 모든 카드 공개');await closed(p);await settle(p);check((await lastAtk(p)).mg==='fail','[카드] 기회를 다 쓰면 실패');await p.evaluate(()=>{window.__r2slow=false});
 // 4) 가장 복잡한 화면 (10세 필살기 16장)
 I=await launch(p,'mg2:cardmatch','ult',10);check(I.q.deck.length===16&&I.P.revealSec===7&&I.P.attempts===22,'[카드] 10세 필살기: 16장·공개 7초·기회 22');await shot(p,'pc-card-ult');
 check(await p.evaluate(()=>__m2.S.memMsConfig===7000&&Math.abs(__m2.S.memMs-7000*.25)<2),'[카드] 테스트 배율은 대기만 줄임 (난이도 7초 그대로)');
 await solveCards(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[카드] 16장 모두 맞춰 성공');

 /* ===== 순간기억력 ===== */
 // 1) 운영 시간 그대로: 6세 보조 4초, 기억 중 다른 숫자 무효, 만료 뒤 1부터
 I=await launch(p,'mg2:instantmemory','sub',6,{scale:1});check(I.P.memSec===4&&I.q.counts.join()==='2'&&I.q.grid===4,'[순간] 6세 보조: 4×4·숫자 2개·기억 5-1=4초');
 check(await p.evaluate(()=>document.querySelectorAll('.im-cell.num b').length===2&&document.querySelectorAll('.im-cell.empty').length===14),'[순간] 기억 단계: 숫자 2개 보임, 나머지는 빈 칸');await shot(p,'pc-instant-memorize');
 let lay=await p.evaluate(()=>__m2.view.layout);await io.tap(`.im-cell.num[data-c="${lay[1]}"]`);check(await p.evaluate(()=>__m2.S.phase==='memorize'&&__m2.view.next===0),'[순간] 기억 중 숫자 2 누르기: 무시');
 await phase(p,'play',8000);const em=await p.evaluate(()=>{const e=__m2.S.events;return e.find(x=>x.t==='play').at-e.find(x=>x.t==='memorize').at});check(em>=4000&&em<4400,`[순간] 실제 기억 시간 ${em}ms (4초)`);
 check(await p.evaluate(()=>document.querySelectorAll('.im-cell.num b').length===0&&document.querySelectorAll('.im-cell.num').length===2),'[순간] 숫자가 사라지고 있던 칸만 빈 카드로 남음');await shot(p,'pc-instant-input');
 await io.tap('.im-cell.empty');check(await p.evaluate(()=>__m2.view.next===0&&__m2.S.lives===2),'[순간] 숫자 없던 칸: 무효');
 await io.tap(`.im-cell.num[data-c="${lay[0]}"]`);await io.tap(`.im-cell.num[data-c="${lay[0]}"]`);check(await p.evaluate(()=>__m2.view.next===1&&__m2.S.lives===2),'[순간] 이미 누른 칸 다시: 무효');
 await io.tap(`.im-cell.num[data-c="${lay[1]}"]`);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[순간] 1부터 순서대로 → 성공');
 // 2) 숫자 1로 조기 종료 + 라운드 + 첫 오답 재도전 (9세 주: 5→6, 5×5)
 I=await launch(p,'mg2:instantmemory','main',9);check(I.q.counts.join()==='5,6'&&I.q.grid===5&&I.P.memSec===3.5,'[순간] 9세 주: 5×5·숫자 5→6·기억 3.5초');
 lay=await p.evaluate(()=>__m2.view.layout);const st1=await p.evaluate(()=>__m2.S.stage);await io.tap(`.im-cell.num[data-c="${lay[0]}"]`);
 check(await p.evaluate(()=>__m2.S.phase==='play'&&__m2.view.next===1&&document.querySelectorAll('.im-cell.num b').length===1),'[순간] 기억 중 숫자 1: 기억 단계 바로 끝·1번 정답 처리·나머지 숨김');
 for(const c of lay.slice(1))await io.tap(`.im-cell.num[data-c="${c}"]`);
 await p.waitForFunction(st=>__m2.S.round===2&&__m2.S.phase==='memorize'&&__m2.S.stage===st+1,st1);const lay2=await p.evaluate(()=>__m2.view.layout);
 check(lay2.length===6&&lay2.join()!==lay.join(),'[순간] 2라운드: 새 배치·숫자 6개');await phase(p,'play');
 await io.tap(`.im-cell.num[data-c="${lay2[0]}"]`);await io.tap(`.im-cell.num[data-c="${lay2[2]}"]`);   // 2번 대신 3번 → 오답
 await p.waitForFunction(()=>__m2.S.phase==='memorize'&&__m2.S.retry===1);const lay3=await p.evaluate(()=>__m2.view.layout);
 check(await p.evaluate(()=>__m2.S.lives===1&&__m2.S.round===2&&!!document.querySelector('[data-k="lives"]'))&&lay3.length===6&&lay3.join()!==lay2.join(),'[순간] 첫 오답: 생명 1·같은 라운드·같은 개수·새 위치로 기억부터');
 await shot(p,'pc-instant-retry');
 await solveInstantRound(p,io,false);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[순간] 재도전 성공 → 완료 라운드 유지·성공');
 // 3) 두 번째 오답 → 즉시 실패 (8세 강화)
 await p.evaluate(()=>{window.__r2slow=true});I=await launch(p,'mg2:instantmemory','power',8);await phase(p,'play');lay=await p.evaluate(()=>__m2.view.layout);await io.tap(`.im-cell.num[data-c="${lay[1]}"]`);
 await p.waitForFunction(()=>__m2.S.retry===1);await phase(p,'play');lay=await p.evaluate(()=>__m2.view.layout);await io.tap(`.im-cell.num[data-c="${lay[2]}"]`);
 await p.waitForFunction(()=>__m2.S.result==='fail');check(await p.evaluate(()=>document.querySelectorAll('.im-cell .ans').length>0),'[순간] 실패하면 정답 숫자 공개');await closed(p);await settle(p);check((await lastAtk(p)).mg==='fail','[순간] 두 번째 오답 → 실패');await p.evaluate(()=>{window.__r2slow=false});
 // 4) 가장 복잡한 화면 (10세 필살기 6×6, 9→10→11)
 I=await launch(p,'mg2:instantmemory','ult',10);check(I.q.grid===6&&I.q.counts.join()==='9,10,11','[순간] 10세 필살기: 6×6·9→10→11');await shot(p,'pc-instant-ult');
 await solveInstant(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[순간] 3라운드 모두 성공');

 /* ===== 색깔 누르기 ===== */
 // 1) 운영 시간 그대로: 10세 보조 (색 5·점등 0.5초·소등 0.2초·5개) — 점등 기록으로 시간 확인, 점등 중 입력 무효
 I=await launch(p,'mg2:colorsequence','sub',10,{scale:1});check(I.P.colors===5&&I.P.onMs===500&&I.P.gapMs===200&&I.q.lens.join()==='5','[색깔] 10세 보조: 색 6-1=5·점등 0.5초·소등 0.2초·5개');
 check(await p.evaluate(()=>document.querySelectorAll('.cs-btn').length===5&&new Set([...document.querySelectorAll('.cs-btn path')].map(x=>x.getAttribute('d'))).size===5),'[색깔] 색마다 다른 도형');
 await p.waitForFunction(()=>__m2.view.lit>=0);await shot(p,'pc-color-lit');await io.tap(`.cs-btn[data-k="${await p.evaluate(()=>__m2.view.lit)}"]`);check(await p.evaluate(()=>__m2.view.pos===0&&__m2.S.lives===2),'[색깔] 점등 중 누르기: 무효');
 await phase(p,'play',10000);const lg=await p.evaluate(()=>__m2.vlog.filter(x=>x.t==='on'||x.t==='off'));const ons=lg.filter(x=>x.t==='on'),offs=lg.filter(x=>x.t==='off');
 const dur=ons.map((o,i)=>offs[i].at-o.at),gaps=ons.slice(1).map((o,i)=>o.at-offs[i].at);
 check(ons.length===5&&ons.map(x=>x.k).join()===(await p.evaluate(()=>__m2.view.seq)).join(),'[색깔] 순서대로 5번 점등');
 check(dur.every(d=>d>=440&&d<=620)&&gaps.every(g=>g>=150&&g<=320),`[색깔] 점등 ${dur.join('/')}ms·소등 ${gaps.join('/')}ms`);
 await solveColorRound(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[색깔] 같은 순서로 누르기 → 성공');
 // 같은 색 연속 점등 사이에도 꺼짐 (씨앗을 찾아 확인)
 {let found=false;for(let k=0;k<12&&!found;k++){I=await launch(p,'mg2:colorsequence','power',6);const seq=await p.evaluate(()=>__m2.view.seq);const j=seq.findIndex((c,i)=>i>0&&c===seq[i-1]);
   if(j>0){found=true;await phase(p,'play',20000);const L=await p.evaluate(()=>__m2.vlog.filter(x=>x.t==='on'||x.t==='off').map(x=>x.t+(x.i)));check(L.indexOf('off'+(j-1))>L.indexOf('on'+(j-1))&&L.indexOf('on'+j)>L.indexOf('off'+(j-1)),'[색깔] 같은 색 연속: 꺼졌다가 다시 켜짐')}
   await p.evaluate(()=>__m2.S.giveUp());await closed(p);await settle(p)}
  check(found,'[색깔] 같은 색 연속 순서 출제 확인')}
 // 2) 라운드 확장 + 첫 오답 재도전 + 키보드 (7세 주: 4→5)
 I=await launch(p,'mg2:colorsequence','main',7);check(I.P.colors===4&&I.q.lens.join()==='4,5','[색깔] 7세 주: 색 4·4→5');
 const s1=await p.evaluate(()=>__m2.view.seq);await solveColorRound(p,io,true);await p.waitForFunction(()=>__m2.S.round===2&&__m2.S.phase==='memorize');
 const s2=await p.evaluate(()=>__m2.view.seq);check(s2.length===5&&s2.slice(0,4).join()===s1.join(),'[색깔] 라운드 성공 → 기존 순서 끝에 1개 추가 (숫자키 입력)');
 await phase(p,'play');const wk=(s2[0]+1)%4;await p.keyboard.press(String(wk+1));await p.waitForFunction(()=>__m2.S.retry===1&&__m2.S.phase==='memorize');
 const s3=await p.evaluate(()=>__m2.view.seq);check(s3.length===5&&s3.join()!==s2.join()&&await p.evaluate(()=>__m2.S.lives===1&&__m2.S.round===2),'[색깔] 첫 오답: 생명 1·같은 길이·새 순서로 다시 점등');
 await solveColorRound(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[색깔] 재도전 성공 → 성공');
 // 3) 재도전 뒤 다음 라운드는 새 순서에 1개 추가 (8세 강화 6→7→8: 1라운드 재도전)
 I=await launch(p,'mg2:colorsequence','power',8);await phase(p,'play');const r1=await p.evaluate(()=>__m2.view.seq);await io.tap(`.cs-btn[data-k="${(r1[0]+1)%I.P.colors}"]`);
 await p.waitForFunction(()=>__m2.S.retry===1&&__m2.S.phase==='memorize');const r1b=await p.evaluate(()=>__m2.view.seq);await solveColorRound(p,io);
 await p.waitForFunction(()=>__m2.S.round===2&&__m2.S.phase==='memorize');const r2=await p.evaluate(()=>__m2.view.seq);check(r2.length===7&&r2.slice(0,6).join()===r1b.join(),'[색깔] 재도전 성공 뒤: 새 순서에 1개 추가');
 // 이전 라운드 타이머가 다음 라운드에 영향 없음: 모든 점등 기록의 단계 번호 = 그때 단계
 const vl=await p.evaluate(()=>__m2.vlog.filter(x=>x.t==='on'));check(vl.every(x=>x.phase==='memorize'),'[색깔] 점등은 그 단계의 기억 중에만 (이전 단계 타이머 없음)');
 await phase(p,'play');const w2=await p.evaluate(()=>__m2.view.seq);await io.tap(`.cs-btn[data-k="${(w2[0]+1)%I.P.colors}"]`);await p.waitForFunction(()=>__m2.S.result==='fail');
 const n0=await p.evaluate(()=>__m2.vlog.length);await closed(p);await p.keyboard.press('1');await p.waitForFunction(()=>true);
 check(await p.evaluate(n=>__m2.vlog.length===n&&__m2.game.disposed&&__m2.scope.disposed,n0),'[색깔] 결과 뒤: 점등·입력 이벤트·타이머 모두 정리');await settle(p);check((await lastAtk(p)).mg==='fail','[색깔] 두 번째 오답 → 실패');
 // 4) 가장 복잡한 화면 (10세 필살기 색 6·9→10→11)
 I=await launch(p,'mg2:colorsequence','ult',10);check(I.P.colors===6&&I.q.lens.join()==='9,10,11','[색깔] 10세 필살기: 색 6·9→10→11');await shot(p,'pc-color-ult');
 await solveColor(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[색깔] 3라운드 모두 성공');

 /* ===== 공통: 기억 중 포기, 포커스 복원, 저장 유지 ===== */
 I=await launch(p,'mg2:instantmemory','main',7);await p.click('.m2 [data-a="quit"]');await p.click('.m2 [data-a="quit"]');await closed(p);await settle(p);check((await lastAtk(p)).mg==='fail','기억 단계 중 포기 → 실패 전달');
 const fc=await p.evaluate(async()=>{const host=document.createElement('div');document.body.appendChild(host);const wrap=document.createElement('div');wrap.innerHTML='<button id="fbk">뒤 버튼</button>';document.body.appendChild(wrap);
  const btn=wrap.querySelector('#fbk');btn.focus();const pr=BP2.MG2UI.play(host,{id:'mg2:cardmatch',cfg:BP2.MG2.config('mg2:cardmatch',6,'sub'),problem:BP2.MG2.makeProblem('mg2:cardmatch',BP2.MG2.config('mg2:cardmatch',6,'sub'),{}),rules:{memorizeMs:8000,attempts:4,goal:2},inert:[wrap],fast:true});
  const during=wrap.hasAttribute('inert');__m2.S.giveUp();await pr;const r={during,after:wrap.hasAttribute('inert'),focus:document.activeElement===btn};wrap.remove();host.remove();return r});
 check(fc.during&&!fc.after&&fc.focus,'닫힐 때 inert 해제 뒤 원래 버튼으로 포커스 복원');
 const save1=await p.evaluate(()=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))),s0=JSON.parse(save0);
 check(save1.cls===s0.cls&&JSON.stringify(save1.owned)===JSON.stringify(s0.owned)&&Object.keys(s0).every(k=>k in save1)&&['mg2:cardmatch','mg2:instantmemory','mg2:colorsequence'].every(id=>Array.isArray(save1.hist[id])),'저장 데이터 유지 (기존 키 그대로·출제 이력만 추가)');
 check(!errs.length,'PC 오류 없음 '+errs.slice(0,3).join(' | '));
 await DG.close(A0);A0=null;

 /* ===== 휴대폰 320·360·390·430: 가장 복잡한 화면 + 실제 터치 ===== */
 for(const w of [320,360,390,430]){const ctx=await b.newContext({viewport:{width:w,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const m=await newApp(b,PORT,{ctx});const q2=m.p;AM=await DG.attach(ctx,q2,m.errs);await setupMage(q2);const cdp=await ctx.newCDPSession(q2);const tio=input(q2,cdp);
  for(const id of IDS){await launch(q2,id,'ult',10,{tap:true});
   const L=await q2.evaluate(()=>{const W=innerWidth,area=document.querySelector('.m2-area');const els=[...document.querySelectorAll('.m2 .pz *')].filter(e=>e.getBoundingClientRect().width>0);
    return {doc:document.documentElement.scrollWidth<=W,over:els.filter(e=>{const r=e.getBoundingClientRect();return r.right>W+1||r.left<-1}).length,areaOver:area.scrollWidth<=area.clientWidth+1,
     btn:[...document.querySelectorAll('.m2 .pz button')].every(b=>{const r=b.getBoundingClientRect();return r.height>=40&&r.width>=36})}});
   check(L.doc&&L.over===0&&L.areaOver,`${w}px ${id.slice(4)} 필살기: 가로 넘침 없음`);check(L.btn,`${w}px ${id.slice(4)}: 누를 칸·버튼 40px 이상`);
   await shot(q2,`mobile-${w}-${id.slice(4)}`);
   if(id==='mg2:cardmatch'){await phase(q2,'play');// 연속 터치: 같은 카드 세 번 → 한 장만
    await tio.tap('.cm-card[data-i="0"]');await tio.tap('.cm-card[data-i="0"]');await tio.tap('.cm-card[data-i="0"]');check(await q2.evaluate(()=>__m2.view.open.length===1&&__m2.S.attempts===22),`${w}px 카드: 같은 카드 연속 터치 → 한 장만`);
    const other=await q2.evaluate(()=>{const d=__m2.problem.q.deck;return d.findIndex((k,i)=>i>0&&k!==d[0])});await tio.tap(`.cm-card[data-i="${other}"]`);await q2.waitForFunction(()=>!__m2.view.busy&&__m2.view.open.length===0,null,{timeout:4000})}
   await SOLVE[id](q2,tio);await closed(q2);await settle(q2);const r=await lastAtk(q2);check(r&&r.mg==='success',`${w}px ${id.slice(4)}: 실제 터치로 성공 (결과 1번)`)}
  check(!m.errs.length,`${w}px 오류 없음 `+m.errs.slice(0,3).join(' | '));await DG.close(AM);AM=null;await ctx.close()}
}catch(e){const d=await DG.dump('memory-fail-'+Date.now(),AM||A0,{lastPassed:LAST,error:e.message,stack:e.stack,seedBase:SEED_BASE});
 check(false,'예외 (마지막 통과: '+LAST+'): '+e.message+' '+(e.stack||'').split('\n')[1]+(d?' · 진단: '+d:''))}
finally{await Promise.all(PEND).catch(()=>{});await b.close();srv.kill();done('rpg2-mg2-memory-ui')}})();
