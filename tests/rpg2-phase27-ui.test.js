// Phase 27 화면 검사: 탐험형 배회·대상 선택·전투 중 타이머 정리·60초 재생성 경계·재처치 보상·새로고침 복원·이전 저장 호환·휴대폰·서비스워커
// 시간은 테스트 전용 시계(window.__r2huntNow, #bptest에서만)로 정해서 검사한다. 화면 캡처: SHOTS 환경 변수 폴더
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const {serve,newApp,check,done,ROOT}=require('./_util');
const PORT=8797,SHOTS=process.env.SHOTS||'';
const shot=async(p,n)=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,n+'.png')})}};
/* 미니게임 자동 풀이: 정답(ok=true) 또는 오답. 화면이 아니라 실행기(run)에 직접 답한다 (전투 흐름 검사용) */
async function answerRun(p,ok){await p.waitForFunction(()=>window.__r2run&&['show','answer'].includes(window.__r2run.phase),null,{timeout:15000});
 return p.evaluate(ok=>{const run=window.__r2run,P=run.p;if(run.phase==='show')run.toAnswer();
  const R={memory:()=>ok?P.a:(P.a+1)%P.q.cards.length,numseq:()=>ok?P.a.slice():P.a.map((d,i)=>i?d:(d+1)%10),arith:()=>ok?P.a:P.a+1,pattern:()=>ok?P.a:P.a+1,
   rulefind:()=>P.q.opts.findIndex(o=>ok?BP2.MG.fKey(o)===P.a:BP2.MG.fKey(o)!==P.a)};
  if(R[P.game]){run.submit(R[P.game]());return P.game}
  if(!ok){run.finish('timeout');return P.game}
  if(P.game==='balance'){const ix=BP2.MG.balanceSolution(P.q.target,P.q.weights);if(!ix)throw Error('balance has no solution');run.progress(ix)}
  else run.progress(P.a);return P.game},ok)}
// 장시간 사냥 흐름 테스트용으로만 MP 부족 시 채운다. MP 제한 자체는 phase26 테스트에서 검사한다.
async function useSkill(p,id,ok){await p.evaluate(id=>{const x=window.__r2battle;if(x&&x.B.canUse(id).why==='mana'){x.B.player.mp=x.B.player.maxMp;x.refresh()}},id);await p.waitForSelector(`.r2-use[data-s="${id}"]:not([disabled])`,{timeout:20000});await p.evaluate(()=>{window.__r2run=null});
 await p.click(`.r2-use[data-s="${id}"]`);const g=await answerRun(p,ok);await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(document.querySelector('.r2-def')&&window.__r2def&&!window.__r2def.result)},null,{timeout:30000});await p.evaluate(()=>{const S=window.__r2def;if(window.__r2battle.B.phase==='monster'&&S&&!S.result){S.press(S.t0);S.onTest()}});return g}
/* 전투 하나를 끝까지: 성공만 하면서 몬스터가 다 쓰러질 때까지 */
// 흐름 검사용: 매 턴 체력을 채워서 지지 않게 한다 (패배는 아래에서 따로 검사)
async function winBattle(p,skill){for(let t=0;t<40;t++){const st=await p.evaluate(()=>{const B=window.__r2battle&&window.__r2battle.B;if(B&&B.phase==='player')B.player.hp=B.player.maxHp;return B&&B.phase});if(st==='win'||!(await p.$('.r2-battle')))return true;
  await useSkill(p,skill,true);await p.waitForFunction(()=>{const B=window.__r2battle&&window.__r2battle.B;return !document.querySelector('.r2-battle')||(B&&(B.phase==='win'||B.phase==='lose'))||document.querySelector('.r2-use:not([disabled])')},null,{timeout:30000})}
 return false}
// A0: 저장은 공통 저장 잠금(비동기)으로 하므로, 진행 중인 저장이 끝난 뒤 읽는다 (판정 기준은 그대로)
const G=p=>p.evaluate(()=>(window.BP2&&BP2.SAVE&&BP2.SAVE.idle?BP2.SAVE.idle():Promise.resolve()).then(()=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))));
/* [P26] 새 캐릭터는 보조 스킬만 가진다. 흐름 검사는 테스트 데이터로 직업 스킬 4개를 지급한 뒤 진행한다 (일반 플레이 지급 아님) */
const grantAll=p=>p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.owned=BP2.DATA.SKILLS.filter(s=>s.cls===d.cls).map(s=>s.id);localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));BPX.go(BP2.UI.skillPick)});
// A0: 저장은 공통 저장 잠금(비동기)으로 하므로, 진행 중인 저장이 끝난 뒤 읽는다 (판정 기준은 그대로)
const S=p=>p.evaluate(()=>(window.BP2&&BP2.SAVE&&BP2.SAVE.idle?BP2.SAVE.idle():Promise.resolve()).then(()=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))));
const put=(p,f,arg)=>p.evaluate(([src,arg])=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));(new Function('d','arg',src))(d,arg);localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))},[f,arg]);
const setNow=(p,t)=>p.evaluate(t=>{window.__r2huntNow=t},t);
const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
/* 화면의 지도와 저장 데이터 비교: 몬스터 UID·칸, 플레이어 칸 */
const uiState=p=>p.evaluate(()=>{const cells=[...document.querySelectorAll('.r2-cell')],W=+getComputedStyle(document.querySelector('.r2-emap')).getPropertyValue('--w');
 const mons={};cells.forEach((c,i)=>{const b=c.querySelector('.r2-emon');if(b)mons[b.dataset.u]={x:i%W,y:Math.floor(i/W)}});
 const me=cells.findIndex(c=>c.querySelector('.r2-me'));return {n:cells.length,mons,me:{x:me%W,y:Math.floor(me/W)}}});
function sameAsSave(ui,h){const alive=h.mons.filter(m=>m.alive);return ui.n===h.W*h.H&&Object.keys(ui.mons).length===alive.length&&alive.every(m=>ui.mons[m.uid]&&ui.mons[m.uid].x===m.x&&ui.mons[m.uid].y===m.y)&&ui.me.x===h.player.x&&ui.me.y===h.player.y}
const noOverlap=h=>{const k=h.mons.filter(m=>m.alive).map(m=>m.x+','+m.y);return new Set(k).size===k.length&&!k.includes(h.player.x+','+h.player.y)};
/* 저장을 고친 뒤 탐험 화면을 다시 그린다 (테스트 데이터 배치용) */
const redraw=p=>p.evaluate(()=>BPX.go(BP2.UI.exploreHunt));
async function setupMage(p){await p.evaluate(()=>{window.__r2auto=true});await p.click('#lrpg2');await p.waitForSelector('.r2-ccard');await p.click('.r2-ccard[data-c="mage"]');await p.waitForSelector('.r2-sk');
 await grantAll(p);await p.waitForSelector('.r2-sk:not(.locked)[data-s="mage_meteor"]');for(const s of ['mage_fireball','mage_bigfire','mage_meteor'])await p.click(`.r2-sk[data-s="${s}"]`);
 await p.click('#r2ok');await p.waitForSelector('.r2-king')}
async function startExplore(p){await p.click('[data-nav="map"]');await p.click('[data-p="forest"]');await p.click('[data-m="explore"]');await p.waitForSelector('.r2-emap')}

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();try{
 const {p,errs}=await newApp(b,PORT,{viewport:{width:1100,height:1000}});
 await setupMage(p);await setNow(p,100000);await startExplore(p);await shot(p,'p27-pc-explore');
 let h=(await S(p)).hunt;
 check(sameAsSave(await uiState(p),h)&&noOverlap(h),'처음 화면과 저장 일치·위치 겹침 없음');

 /* 1. 배회: 2초 간격, 최초 위치 기준 2칸 이내, 겹침 없음, 화면과 저장 일치 */
 {let ok=true,moved=false,wait=true;const start=h.mons.map(m=>m.x+','+m.y);
  await setNow(p,101999);await p.waitForTimeout(400);wait=JSON.stringify((await S(p)).hunt.mons.map(m=>[m.x,m.y]))===JSON.stringify(h.mons.map(m=>[m.x,m.y]));
  for(let i=1;i<=12;i++){await setNow(p,100000+i*2000);await p.waitForFunction(t=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1')).hunt.nextWanderAt>t,100000+i*2000);await p.waitForTimeout(50);
   const s=(await S(p)).hunt,ui=await uiState(p);moved=moved||s.mons.some((m,j)=>m.x+','+m.y!==start[j]);
   ok=ok&&noOverlap(s)&&sameAsSave(ui,s)&&s.mons.every(m=>dist(m,m.anchor)<=2&&m.x>=0&&m.y>=0&&m.x<20&&m.y<20)&&s.nextWanderAt===100000+i*2000+2000}
  check(wait,'2초가 되기 전에는 배회 안 함');check(moved,'몬스터 배회 이동');check(ok,'배회 12회: 2초 간격·최초 위치 2칸 이내·겹침 없음·화면과 저장 일치')}
 await shot(p,'p27-pc-wander');

 /* 2. 배회 중 대상 선택: 클릭 순간의 실제 위치로 판정 */
 const T0=200000;await setNow(p,T0);
 await put(p,`const m=d.hunt.mons[0];d.hunt.player={x:10,y:10};d.hunt.mons.forEach((q,i)=>{if(i){q.x=i;q.y=0;q.anchor={x:q.x,y:q.y}}});m.x=10;m.y=9;m.anchor={x:10,y:9};d.hunt.nextWanderAt=arg`,T0+2000);
 await redraw(p);h=(await S(p)).hunt;const tgt=h.mons[0];
 check(await p.$(`.r2-emon.near[data-u="${tgt.uid}"]`),'인접 몬스터는 선택 가능 표시');
 // 배회로 멀어질 때까지 시간을 넘긴다
 let away=null,t=T0;for(let i=0;i<20&&!away;i++){t+=2000;await setNow(p,t);await p.waitForFunction(t=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1')).hunt.nextWanderAt>t,t);const s=(await S(p)).hunt;const m=s.mons.find(q=>q.uid===tgt.uid);if(dist(m,s.player)>1)away=m}
 check(away,'배회로 대상이 멀어짐');
 if(away){await p.click(`[data-u="${tgt.uid}"]`);await p.waitForTimeout(300);check(!(await p.$('.r2-battle'))&&await p.$('.r2-emap'),'멀어진 몬스터는 눌러도 전투 안 함 (현재 위치로 판정)')}
 // 다시 붙여 놓고 시계를 멈춘 상태에서 선택 → 전투
 await put(p,`const m=d.hunt.mons.find(q=>q.uid===arg.u);m.x=d.hunt.player.x;m.y=d.hunt.player.y-1;m.anchor={x:m.x,y:m.y};d.hunt.nextWanderAt=arg.t+2000`,{u:tgt.uid,t});
 await redraw(p);await p.click(`.r2-emon.near[data-u="${tgt.uid}"]`);await p.waitForSelector('.r2-battle');
 check(await p.evaluate(u=>__r2battle.B.mons.length===1&&__r2battle.B.mons[0].uid===u,tgt.uid),'고른 몬스터(같은 UID)와 전투');

 /* 3. 전투 중 배회 타이머 정리: 시간이 지나도 지도 데이터가 바뀌지 않음 */
 {const before=JSON.stringify((await S(p)).hunt);await setNow(p,t+30000);await p.waitForTimeout(900);
  check(JSON.stringify((await S(p)).hunt)===before,'전투 중에는 배회·재생성 처리 없음 (지도 타이머 정리)');
  check(await p.evaluate(()=>!document.querySelector('.r2-emap')),'전투 중 지도 화면 없음')}
 await setNow(p,t);
 const g0=await S(p);check(await winBattle(p,'mage_bigfire'),'탐험 전투 승리');await p.waitForSelector('.r2-emap',{timeout:20000});
 let g1=await S(p);const dead=g1.hunt.mons.find(m=>m.uid===tgt.uid);
 check(!dead.alive&&dead.respawnAt===t+60000,'처치 후 60초 재생성 예약 ('+(dead.respawnAt-t)+'ms)');
 check(Object.keys(g1.paid).length===Object.keys(g0.paid).length+1&&g1.gold>g0.gold,'처치 보상 1회 지급');

 /* 4. 재생성 60초 경계 */
 await put(p,`d.hunt.nextWanderAt=1e15`);await redraw(p);
 await setNow(p,t+59999);await p.waitForTimeout(500);check(!(await S(p)).hunt.mons.find(m=>m.slot===dead.slot).alive,'59.999초: 재생성 없음');
 await setNow(p,t+60000);await p.waitForFunction(s=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1')).hunt.mons.find(m=>m.slot===s).alive,dead.slot,{timeout:5000});
 let s=(await S(p)).hunt;const re=s.mons.find(m=>m.slot===dead.slot);
 check(re.uid!==tgt.uid&&re.id===tgt.id&&re.generation===dead.generation+1&&re.hp===re.maxHp,'60초: 같은 종류·새 UID·체력 가득으로 재생성');
 check(noOverlap(s)&&sameAsSave(await uiState(p),s),'재생성 후 겹침 없음·화면 표시');await shot(p,'p27-pc-respawn');

 /* 5. 재생성 몬스터 재처치와 보상 */
 await put(p,`const m=d.hunt.mons.find(q=>q.uid===arg);m.x=d.hunt.player.x;m.y=d.hunt.player.y-1;m.anchor={x:m.x,y:m.y}`,re.uid);await redraw(p);
 await p.click(`.r2-emon.near[data-u="${re.uid}"]`);await p.waitForSelector('.r2-battle');
 const g2=await S(p);check(await winBattle(p,'mage_bigfire'),'재생성 몬스터 전투 승리');await p.waitForSelector('.r2-emap',{timeout:20000});
 const g3=await S(p);const keys=Object.keys(g3.paid).filter(k=>k.includes(re.uid)),oldKeys=Object.keys(g3.paid).filter(k=>k.includes(tgt.uid));
 check(keys.length===1&&oldKeys.length===1&&Object.keys(g3.paid).length===Object.keys(g2.paid).length+1&&g3.gold>g2.gold,'재생성 몬스터 보상 따로 1회 (이전 UID 보상과 별도)');
 {const z=g3.hunt.mons.find(m=>m.slot===dead.slot);check(!z.alive&&z.respawnAt===t+60000+60000,'재생성 몬스터도 처치 후 다시 60초 예약')}

 /* 6. 모든 몬스터 처치 후에도 탐험 유지 */
 await put(p,`d.hunt.mons.forEach(m=>{m.alive=false;m.respawnAt=arg})`,t+60000+60000+5000);await redraw(p);
 s=(await S(p)).hunt;check(!s.done&&(await p.$$('.r2-emon')).length===0&&await p.$('.r2-dpad'),'몬스터 0마리여도 탐험 유지');

 /* 7. 새로고침 후 탐험 데이터 복원 */
 await setNow(p,t+60000);await put(p,`d.hunt.mons.forEach(m=>{m.alive=true;m.respawnAt=null});d.hunt.nextWanderAt=1e15`);await redraw(p);
 const beforeReload=(await S(p)).hunt;await p.reload();await p.evaluate(t=>{window.__r2huntNow=t;window.__r2auto=true},t+60000);
 await p.click('#lrpg2');await p.waitForSelector('#r2resume');await p.click('#r2resume');await p.waitForSelector('.r2-emap');
 s=(await S(p)).hunt;check(s.id===beforeReload.id&&JSON.stringify(s.mons)===JSON.stringify(beforeReload.mons)&&JSON.stringify(s.player)===JSON.stringify(beforeReload.player),'새로고침 후 같은 탐험(위치·UID·체력) 복원');
 check(sameAsSave(await uiState(p),s),'복원 후 화면과 저장 일치');

 /* 8. 왕국 복귀: 탐험 종료·HP·MP 100% */
 await put(p,`d.hp=3;d.mp=1`);await redraw(p);await p.click('#r2home');await p.waitForSelector('.r2-king');
 {const g=await S(p),mx=await p.evaluate(()=>{const d=BP2.STORE.load(localStorage);return {hp:BP2.STORE.maxHp(d),mp:BP2.STORE.maxMp(d,BP2.RULES.cfg())}});check(g.hunt===null&&g.hp===mx.hp&&g.mp===mx.mp,`왕국 복귀: 탐험 종료·HP ${g.hp}/${mx.hp}·MP ${g.mp}/${mx.mp}`)}

 /* 9. 이전 버전 사냥 데이터 (Phase 25·26 구조) */
 await put(p,`d.hunt={mode:'explore',id:'legacyE',W:9,H:7,player:{x:4,y:6},mons:[{uid:'oldA',id:'slime',hp:5,maxHp:5,x:4,y:5,alive:true},{uid:'oldB',id:'goblin',hp:8,maxHp:8,x:0,y:0,alive:true}],done:false,pending:[],later:'explore'}`);
 await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.click('#r2resume');await p.waitForSelector('.r2-emap');
 {const ui=await uiState(p);const note=await p.textContent('.r2-note').catch(()=>'');check(ui.n===63&&Object.keys(ui.mons).length===2&&/이전 탐험/.test(note),'이전 탐험 저장(9×7) 그대로 열림·안내 표시');
  const before=(await S(p)).hunt;await setNow(p,t+500000);await p.waitForTimeout(600);check(JSON.stringify((await S(p)).hunt)===JSON.stringify(before),'이전 탐험 저장은 배회·재생성 적용 안 함');
  await p.keyboard.press('ArrowRight');check((await S(p)).hunt.player.x===5,'이전 탐험에서도 이동');await p.keyboard.press('ArrowLeft');
  await p.click('.r2-emon.near');await p.waitForSelector('.r2-battle');check(await winBattle(p,'mage_bigfire'),'이전 탐험 전투 승리');await p.waitForSelector('.r2-emap',{timeout:20000});
  const g=await S(p);check(g.hunt.mons.find(m=>m.uid==='oldA').alive===false&&!g.hunt.done&&Object.keys(g.paid).filter(k=>k==='legacyE:oldA:oldA').length===1,'이전 탐험 처치·보상 정상')}
 await shot(p,'p27-pc-legacy-explore');
 await p.click('#r2home');await p.waitForSelector('.r2-king');
 await put(p,`d.hunt={mode:'basic',id:'legacyB',encounters:[{stage:'first',ids:['slime']},{stage:'middle',ids:['slime','goblin','orc']},{stage:'final',ids:['goblinKing','slime']}],at:1,done:false,pending:[],later:'basicPlan'}`);
 await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.click('#r2resume');await p.waitForSelector('.r2-steps');
 {const steps=await p.$$eval('.r2-steps li',a=>a.map(x=>x.textContent));check(steps.length===3&&/중간 구간/.test(steps[1])&&/이전 사냥/.test(await p.textContent('.r2-note')),'이전 기본형 저장(3단계) 그대로 열림·안내 표시');
  await p.click('#r2fight');await p.waitForSelector('.r2-battle');check(await p.evaluate(()=>__r2battle.B.mons.length===3),'이전 기본형 중간 전투 3마리 이어서 진행')}
 await shot(p,'p27-pc-legacy-basic');
 check(!errs.length,'PC 오류 없음 '+errs.slice(0,3).join(' | '));

 /* 10. 휴대폰: 가로 넘침·방향 버튼 4개·지도 내부 스크롤·플레이어 따라가기 */
 {const ctx=await b.newContext({viewport:{width:360,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const m=await newApp(b,PORT,{ctx});const q=m.p;await setupMage(q);await setNow(q,100000);await startExplore(q);await shot(q,'p27-mobile-explore');
  const fit=await q.evaluate(()=>({doc:document.documentElement.scrollWidth<=innerWidth+1,box:document.querySelector('.r2-mapview').getBoundingClientRect().right<=innerWidth+1,inner:(b=>b.scrollWidth>b.clientWidth)(document.querySelector('.r2-mapview')),pad:[...document.querySelectorAll('.r2-dpad button')].every(x=>{const r=x.getBoundingClientRect();return r.right<=innerWidth+1&&r.width>=40&&r.height>=40})}));
  check(fit.doc&&fit.box,'휴대폰 360px: 가로 넘침 없음');check(fit.inner,'휴대폰: 20×20 지도는 지도 안에서 스크롤');check(fit.pad,'휴대폰: 방향 버튼 화면 안·누르기 쉬운 크기(40px 이상)');
  const seeMe=()=>q.evaluate(()=>{const b=document.querySelector('.r2-mapview').getBoundingClientRect(),r=document.querySelector('.r2-me').getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1});
  check(await seeMe(),'휴대폰: 시작할 때 내 캐릭터가 지도 안에 보임');
  await q.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.hunt.mons.forEach((m,i)=>{m.x=i;m.y=0;m.anchor={x:i,y:0}});d.hunt.nextWanderAt=1e15;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));BPX.go(BP2.UI.exploreHunt)});
  let ok=true;const seq=[['up',0,-1],['left',-1,0],['down',0,1],['right',1,0]];
  for(const [d,dx,dy] of seq){const a=(await S(q)).hunt.player;await q.tap(`[data-d="${d}"]`);const z=(await S(q)).hunt.player;ok=ok&&z.x===a.x+dx&&z.y===a.y+dy}
  check(ok,'휴대폰 방향 버튼 4방향 이동 (터치)');
  for(let i=0;i<8;i++)await q.tap('[data-d="left"]');for(let i=0;i<9;i++)await q.tap('[data-d="up"]');
  check(await seeMe(),'휴대폰: 멀리 이동해도 지도가 내 캐릭터를 따라감');check(sameAsSave(await uiState(q),(await S(q)).hunt),'휴대폰: 화면과 저장 일치');
  await shot(q,'p27-mobile-moved');
  check(!m.errs.length,'휴대폰 오류 없음 '+m.errs.slice(0,3).join(' | '));await ctx.close()}

 /* 11. 서비스워커: 새 버전 캐시에 Phase 27 파일 */
 {const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8'),html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  const ver=(sw.match(/VERSION='([^']+)'/)||[])[1]||'';check(/phase27|phase28-7-1|phase28-7-2|phase28-7-3a0/.test(ver),'서비스워커 버전 갱신 ('+ver+')');
  const srcs=[...html.matchAll(/(?:src|href)="((?:rpg2|rpg|learn|assets)\/[^"?#]+)"/g)].map(x=>x[1]);check(srcs.length>40&&srcs.every(x=>sw.includes(`'${x}'`)),'index.html이 쓰는 파일 모두 캐시 목록에 있음');
  const ctx=await b.newContext({serviceWorkers:'allow'});const w=await ctx.newPage();await w.goto(`http://127.0.0.1:${PORT}/index.html`);
  const r=await w.evaluate(async v=>{await navigator.serviceWorker.ready;for(let i=0;i<50&&!(await caches.has(v));i++)await new Promise(z=>setTimeout(z,100));const c=await caches.open(v);const res=await c.match('rpg2/hunt.js');return {has:await caches.has(v),hunt:res?(await res.text()).includes('exTick'):false,keys:await caches.keys()}},ver);
  check(r.has&&r.hunt,'서비스워커 설치 후 새 캐시에 Phase 27 사냥 코드 '+JSON.stringify(r.keys));await ctx.close()}
}catch(e){check(false,'예외: '+e.message)}finally{await b.close();srv.kill();done('rpg2-phase27-ui')}})();
