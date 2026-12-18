// Phase 27.5-2 퍼즐 5종 실제 플레이 검사 (PC 마우스·키보드, 휴대폰 320/360/390/430 터치 드래그·밀기)
// 실제 전투에서 스킬을 써서 출제된 실제 문제를, 실제 마우스·키보드·터치 입력으로 푼다 (#bptest + __r2mg2pool 로 게임만 고정).
// 정답 좌표는 __m2.problem(출제된 문제)에서 읽고, 입력은 page.mouse / keyboard / CDP 터치로 넣는다.
// 화면 캡처: SHOTS 환경 변수 폴더
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const DG=require('./_diag');const U=require('./_util'),{serve,newApp,done}=U;let LAST='',NFAIL=0;const PEND=[];
// 검사 실패 때도 그 순간의 진단을 남긴다 (DIAG 폴더가 있을 때). 실패를 숨기지 않고 그대로 실패로 센다
const check=(ok,m)=>{if(m)LAST=m;U.check(ok,m||'-');if(!ok&&DG.DIAG){const a=AM||A0;PEND.push(DG.dump('puzzles-check-'+(++NFAIL),a,{check:m,seedBase:SEED_BASE}))}};
const PORT=+process.env.PORT||8799,SHOTS=process.env.SHOTS||'';
// 문제 난수 고정 (재현용): 게임을 열 때마다 SEED_BASE×1000 + 순번. 실패 진단에 씨앗·서명이 남는다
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
// 전투가 끝났으면 새 전투. 매번 HP·MP 가득, 몬스터 HP 도 가득 (여러 판 이어서 검사)
async function ready(p){if(await p.evaluate(()=>!window.__r2battle||['win','lose'].includes(__r2battle.B.phase)||!document.querySelector('.r2-battle')))await toBattle(p);
 await p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;B.player.mp=B.player.maxMp;B.mons.forEach(m=>{if(m.hp>0)m.hp=m.maxHp});__r2battle.refresh()})}
// 스킬을 눌러 실제 게임 시작 (age: 나이, tier: 등급)
async function launch(p,id,tier,age,tap){const seed=SEED_BASE*1000+(++launchN);await p.evaluate(([id,a,seed])=>{window.__r2mg2pool=[id];window.__r2mg2seed=seed;BPX.S.age=a;const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));if(d.hist&&d.hist.__mg2)d.hist.__mg2.last=null;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))},[id,age,seed]);
 // 직전 게임 제외 규칙 때문에 같은 게임을 이어서 검사할 때는 기록을 지우고 새 전투로 (전투 시작 때 저장을 다시 읽음)
 await toBattle(p);await ready(p);const sel=`button.r2-use[data-s="${SK[tier]}"]`;tap?await p.tap(sel):await p.click(sel);await p.waitForSelector('.m2 .m2-start');
 const info=await p.evaluate(()=>({id:__m2.S.id,tier:__m2.S.cfg.tier,age:__m2.S.cfg.age,time:__m2.S.cfg.timeSec}));
 tap?await p.tap('.m2-start'):await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'&&document.querySelector('.m2-area .pz'));return info}
const closed=p=>p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:8000});
const lastAtk=async p=>{const A=await atks(p);return A[A.length-1]};
const prob=p=>p.evaluate(()=>__m2.problem);
/* 입력 도우미 (마우스 / 터치 공통) */
function pointer(p,cdp){return {
 async tap(x,y){if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}else await p.mouse.click(x,y)},
 async drag(pts,opt={}){const [s,...rest]=pts;if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:s[0],y:s[1]}]});
   for(const [x,y] of rest){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]})}
   await cdp.send('Input.dispatchTouchEvent',{type:opt.cancel?'touchCancel':'touchEnd',touchPoints:[]})}
  else{await p.mouse.move(s[0],s[1]);await p.mouse.down();for(const [x,y] of rest)await p.mouse.move(x,y,{steps:4});await p.mouse.up()}}}}
// 두 점 사이를 촘촘하게
const lerp=(a,b,n)=>Array.from({length:n},(_,i)=>[a[0]+(b[0]-a[0])*(i+1)/n,a[1]+(b[1]-a[1])*(i+1)/n]);

/* ---------- 게임별 실제 풀이 ---------- */
async function playPattern(p,io,{wrongFirst}={}){const P=await prob(p);const q=P.q;
 const pickOpt=async k=>{const i=await p.evaluate(k=>__m2.problem.q.opts.findIndex(o=>BP2.MG2P.tk(o)===k),k);const r=await p.evaluate(i=>{const b=document.querySelector(`.pz-opt[data-o="${i}"]`).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]},i);await io.tap(...r)};
 const pickBlank=async j=>{const r=await p.evaluate(j=>{const b=document.querySelector(`[data-b="${j}"]`).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]},j);await io.tap(...r)};
 const submit=async()=>{const r=await p.evaluate(()=>{const b=document.querySelector('.m2-submit').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]});await io.tap(...r)};
 if(wrongFirst){for(let j=0;j<q.blanks.length;j++){await pickBlank(j);const w=await p.evaluate(j=>BP2.MG2P.tk(__m2.problem.q.opts.find(o=>BP2.MG2P.tk(o)!==__m2.problem.a[j])),j);await pickOpt(w)}await submit()}
 for(let j=0;j<q.blanks.length;j++){await pickBlank(j);await pickOpt(P.a[j])}await submit()}
async function playBalance(p,io){const idx=await p.evaluate(()=>BP2.MG2P.balanceSolutionIdx(__m2.problem.q.target,__m2.problem.q.weights));
 for(const i of idx){if(await p.evaluate(()=>!document.querySelector('.m2-area .pz')||__m2.S.phase!=='play'))break;const r=await p.evaluate(i=>{const b=document.querySelector(`.r2-w[data-i="${i}"]`);b.scrollIntoView({block:'nearest'});const x=b.getBoundingClientRect();return [x.left+x.width/2,x.top+x.height/2]},i);await io.tap(...r)}}
async function lcCenter(p){return p.evaluate(()=>{const r=document.querySelector('.pz-board.lc').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})}
/* 2026-12-15 롱캣 한 칸 이동: 칸 중심 좌표 */
async function lcCell(p,[x,y]){return p.evaluate(([x,y])=>{const e=document.querySelector(`.lc-cell[data-x="${x}"][data-y="${y}"]`);const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},[x,y])}
async function playLongcat(p,io,how){await p.evaluate(()=>document.querySelector('.pz-board.lc').scrollIntoView({block:'nearest'}));
 /* 2026-12-15 롱캣 한 칸 이동: 지금 자리에서 이어지는 완주 경로(좌표) → 방향 목록. 끌기(swipe)는 머리에서 손을 떼지 않고 경로 전체를 한 번에 따라간다 */
 const path=await p.evaluate(()=>{const q=__m2.problem.q,P=BP2.MG2P,o=__m2.view.order;if(o.length===1)return P.lcToPath(q,__m2.problem.a);const s=P.lcSolve(q.n,q.obs.concat(o.slice(0,-1)),o[o.length-1],200000);return s.first});
 if(how==='swipe'){const pts=[];for(const c of path)pts.push(await lcCell(p,c));const dense=[pts[0]];for(let i=1;i<pts.length;i++)dense.push(...lerp(pts[i-1],pts[i],4));await io.drag(dense);return}
 const moves=[];for(let i=1;i<path.length;i++)moves.push(BP2_dir(path[i-1],path[i]));
 const KEY={up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'},V={up:[0,-70],down:[0,70],left:[-70,0],right:[70,0]};
 for(const d of moves){if(await p.evaluate(()=>__m2.S.phase!=='play'))break;
  if(how==='key')await p.keyboard.press(KEY[d]);
  else if(how==='pad'){const r=await p.evaluate(d=>{const b=document.querySelector(`.pz-dpad [data-d="${d}"]`).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]},d);await io.tap(...r)}
  else{const c=await lcCenter(p);await io.drag([c,...lerp(c,[c[0]+V[d][0],c[1]+V[d][1]],5)])}}}
const BP2_dir=(a,b)=>b[0]>a[0]?'right':b[0]<a[0]?'left':b[1]>a[1]?'down':'up';
async function cnCell(p,[x,y]){return p.evaluate(([x,y])=>{const s=document.querySelector('.cn-svg'),r=s.getBoundingClientRect(),n=__m2.problem.q.n;return [r.left+(x+.5)*r.width/n,r.top+(y+.5)*r.height/n]},[x,y])}
async function playConnect(p,io){await p.evaluate(()=>document.querySelector('.cn-svg').scrollIntoView({block:'nearest'}));const P=await prob(p);for(const path of P.a){const pts=[];for(const c of path)pts.push(await cnCell(p,c));
  const dense=[pts[0]];for(let i=1;i<pts.length;i++)dense.push(...lerp(pts[i-1],pts[i],2));await io.drag(dense)}}
// 우봉고: 블록을 정답 방향까지 돌린 뒤 (돌리기 버튼), 블록 칸에서 판 위 정답 자리로 끌어 놓는다
async function ubPlace(p,io,i,opt={}){const info=await p.evaluate(i=>{const P=BP2.MG2P,q=__m2.problem.q,sol=__m2.problem.a[q.pieces[i].sol],key=c=>JSON.stringify(P.nrm(c));
  let rots=0,sh=__m2.view.shape[i];while(key(sh)!==key(sol)&&rots<4){sh=P.rot(sh);rots++}return {rots,ok:key(sh)===key(sol)}},i);
 const pc=async()=>p.evaluate(i=>{const b=document.querySelector(`.pz-piece[data-p="${i}"]`);b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},i);
 if(info.rots){await io.tap(...await pc());for(let k=0;k<info.rots;k++){const r=await p.evaluate(()=>{const b=document.querySelector('[data-a2="rot"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]});await io.tap(...r)}}
 const pts=await p.evaluate(([i,off])=>{const P=BP2.MG2P,A=__m2.problem.a[__m2.problem.q.pieces[i].sol],sol=P.nrm(A),sh=P.nrm(__m2.view.shape[i]);
  const b=document.querySelector(`.pz-piece[data-p="${i}"] svg`).getBoundingClientRect(),w=Math.max(...sh.map(c=>c[0]))+1,s=(b.width-4)/w;
  const g=sh[0],from=[b.left+2+(g[0]+.5)*s,b.top+2+(g[1]+.5)*s];
  const mx=Math.min(...A.map(c=>c[0])),my=Math.min(...A.map(c=>c[1]));const tc=[g[0]+mx+(off?off[0]:0),g[1]+my+(off?off[1]:0)];
  const sv=document.querySelector('.ub-svg'),r=sv.getBoundingClientRect(),cs=__m2.view.cellPx(),k=r.width/(+sv.getAttribute('width'));
  return {from,to:[r.left+3*k+(tc[0]+.5)*cs*k,r.top+3*k+(tc[1]+.5)*cs*k]}},[i,opt.off||null]);
 await io.drag([pts.from,...lerp(pts.from,pts.to,8)],opt);return info}
async function playUbongo(p,io){const n=await p.evaluate(()=>__m2.problem.q.pieces.length);for(let i=0;i<n;i++){if(await p.evaluate(()=>__m2.S.phase!=='play'))break;await ubPlace(p,io,i)}}
const PLAY={'mg2:pattern':playPattern,'mg2:balance':playBalance,'mg2:longcat':(p,io)=>playLongcat(p,io,io.touch?'swipe':'key'),'mg2:connect':playConnect,'mg2:ubongo':playUbongo};
const IDS=Object.keys(PLAY);

let A0=null,AM=null;
(async()=>{const srv=await serve(PORT);const b=await chromium.launch();try{
 const pcCtx=await b.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});const {p,errs}=await newApp(b,PORT,{ctx:pcCtx});A0=await DG.attach(pcCtx,p,errs);await setupMage(p);const io=pointer(p);
 // Phase 27.5-5: 퍼즐 5종 + 기억력 3종 + 물리 3종 + 언어·관찰 4종 = 15/15 구현. 운영 활성화는 승인 전 꺼짐
 check(await p.evaluate(()=>BP2.MG2.liveEnabled()===false&&BP2.MG2.readiness().implemented===15),'운영 신규 출제 꺼짐 (15/15 구현)');
 await toBattle(p);await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.r2-mg');check(!(await p.$('.m2')),'운영 경로는 기존 미니게임 그대로');await p.evaluate(()=>__r2run.finish('fail'));await settle(p);

 /* ===== 1. 패턴 맞추기 (PC 마우스): 첫 오답 → 재도전 → 정답 ===== */
 let I=await launch(p,'mg2:pattern','sub',7);check(I.tier==='sub'&&I.age===7&&I.time===10,'[패턴] 보조 스킬 → 보조 등급 10초');
 let P=await prob(p);check(P.q.len>=4&&P.q.len<=5&&P.q.opts.length===3&&P.q.blanks.length===1,'[패턴] 7세 보조: 길이 4~5·빈칸 1·선택지 3');
 check(await p.evaluate(()=>document.querySelector('.m2-submit').disabled),'[패턴] 빈칸을 다 채우기 전에는 제출 못 함');
 check(await p.evaluate(()=>['.r2-skbar','#r2pstat'].every(s=>document.querySelector(s).hasAttribute('inert'))),'게임 중 뒤 전투 화면 조작 막힘 (inert)');
 await shot(p,'pc-pattern');
 const leftA=await p.evaluate(()=>__m2.S.left());
 // 첫 시도: 오답 제출 (빈칸 클릭 → 다른 선택지)
 await p.click('[data-b="0"]');const wrongI=await p.evaluate(()=>__m2.problem.q.opts.findIndex(o=>BP2.MG2P.tk(o)!==__m2.problem.a[0]));await p.click(`.pz-opt[data-o="${wrongI}"]`);
 // 제출 전에는 바꿀 수 있음: 다시 다른 것으로 바꿨다가 오답으로 되돌림
 await p.click('[data-b="0"]');const okI=await p.evaluate(()=>__m2.problem.q.opts.findIndex(o=>BP2.MG2P.tk(o)===__m2.problem.a[0]));await p.click(`.pz-opt[data-o="${okI}"]`);
 check(await p.evaluate(i=>/on/.test(document.querySelector('[data-b="0"]').className),okI),'[패턴] 제출 전 답 수정 가능');
 await p.click('[data-b="0"]');await p.click(`.pz-opt[data-o="${wrongI}"]`);await p.click('.m2-submit');
 let st=await p.evaluate(()=>({a:__m2.S.attempts,ph:__m2.S.phase,left:__m2.S.left(),msg:document.querySelector('.pz-msg').textContent}));
 check(st.a===1&&st.ph==='play'&&/한 번 더/.test(st.msg)&&st.left<=leftA&&st.left>leftA-3000,'[패턴] 첫 오답: 기회 1 남음·안내·시간 이어짐');
 await shot(p,'pc-pattern-retry');
 // 키보드로 두 번째 시도: 선택지 버튼에 포커스 → Space, 제출 버튼 → Enter
 await p.focus('[data-b="0"]');await p.keyboard.press('Enter');await p.focus(`.pz-opt[data-o="${okI}"]`);await p.keyboard.press(' ');
 check(await p.evaluate(()=>!document.querySelector('.m2-submit').disabled),'[패턴] 키보드 Space 로 선택 → 제출 가능');
 await p.focus('.m2-submit');await p.keyboard.press('Enter');await closed(p);await settle(p);
 let A=await atks(p);check(A.length===1&&A[0].mg==='success','[패턴] 두 번째에 정답 → 성공 1번 전달');
 check(await p.evaluate(()=>__m2.game.disposed&&__m2.scope.disposed&&['.r2-skbar','#r2pstat'].every(s=>!document.querySelector(s).hasAttribute('inert'))),'[패턴] 닫힌 뒤 게임·화면 자원 정리, inert 해제');
 // 두 번 모두 오답 → 정답 공개 후 실패
 // 결과 화면을 운영처럼 1초 보여 준다 (__r2slow). 테스트 가속(60ms)에서는 정답 공개를 보기 전에 창이 닫혀 버리는 경쟁이 있었다 (간헐 실패 원인)
 await p.evaluate(()=>{window.__r2slow=true});I=await launch(p,'mg2:pattern','main',9);P=await prob(p);check(P.q.len>=6&&P.q.len<=7&&P.q.opts.length===4&&I.time===20,'[패턴] 9세 주: 길이 6~7·선택지 4·20초');
 for(let k=0;k<2;k++){for(let j=0;j<P.q.blanks.length;j++){await p.click(`[data-b="${j}"]`);const w=await p.evaluate(j=>__m2.problem.q.opts.findIndex(o=>BP2.MG2P.tk(o)!==__m2.problem.a[j]),j);await p.click(`.pz-opt[data-o="${w}"]`)}
  await p.click('.m2-submit')}
 await p.waitForSelector('.pz-cell.ans');await shot(p,'pc-pattern-fail');
 check(await p.evaluate(()=>__m2.S.result==='fail'&&__m2.game.disposed),'[패턴] 두 번째 오답 → 실패, 결과 순간 게임 입력 정지');
 await p.evaluate(()=>{const b=document.querySelector('.pz-opt');b&&b.click();const s=document.querySelector('.m2-submit');s&&(s.disabled=false,s.click())});
 await closed(p);await settle(p);A=await atks(p);check(A.length===1&&A[0].mg==='fail','[패턴] 실패 결과 1번 전달 (결과 뒤 입력 무시)');await p.evaluate(()=>{window.__r2slow=false});
 // 필살기 10세: 길이 10~12·빈칸 3·선택지 6·무제한
 I=await launch(p,'mg2:pattern','ult',10);P=await prob(p);check(P.q.len>=10&&P.q.blanks.length===3&&P.q.opts.length===6&&I.time===null&&!(await p.$('.m2-time')),'[패턴] 10세 필살기: 길이 10~12·빈칸 3·선택지 6·시간 표시 없음');
 await shot(p,'pc-pattern-ult');await playPattern(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[패턴] 필살기 빈칸 3개 마우스로 풀기 성공');

 /* ===== 2. 저울 (PC 마우스) ===== */
 I=await launch(p,'mg2:balance','main',8);P=await prob(p);check(I.time===30&&P.q.target>=20&&P.q.target<=30&&P.q.weights.length>=5&&P.q.weights.length<=8,'[저울] 8세 주: 목표 20~30·무게추 5~8·30초');
 check(!(await p.$('.m2-submit'))&&!/합|차이/.test(await p.textContent('.m2-area')),'[저울] 자동 판정 (제출 버튼 없음)·합계·차이 숫자 표시 없음');
 check(await p.evaluate(()=>document.querySelector('.r2-beam').dataset.tilt)==='-1','[저울] 빈 저울: 목표 쪽으로 기울어짐');
 // 무게추 올렸다 내리기 (수정 가능)
 await p.click('.r2-w[data-i="0"]');check(await p.$$eval('.r2-pw',x=>x.length)===1||await p.evaluate(()=>__m2.S.phase!=='play'),'[저울] 무게추 올리기');
 if(await p.evaluate(()=>__m2.S.phase==='play')){await p.click('.r2-pw[data-i="0"]');check(await p.$$eval('.r2-pw',x=>x.length)===0,'[저울] 올린 무게추 다시 눌러 내리기')}
 // 너무 무겁게: 모두 올리면 반대쪽으로 기울어짐 (성공 전까지)
 const heavy=await p.evaluate(()=>{const q=__m2.problem.q;return q.weights.reduce((a,b)=>a+b,0)>q.target});
 if(heavy&&await p.evaluate(()=>__m2.S.phase==='play')){const W=await p.evaluate(()=>__m2.problem.q.weights);let s=0;const big=W.map((w,i)=>[w,i]).sort((a,b)=>b[0]-a[0]);const tgt=P.q.target;const on=[];
  for(const [w,i] of big){if(s+w===tgt)continue;on.push(i);s+=w;if(s>tgt)break}if(s>tgt){for(const i of on)await p.click(`.r2-w[data-i="${i}"]`);check(await p.evaluate(()=>document.querySelector('.r2-beam').dataset.tilt)==='1','[저울] 무거우면 반대로 기울어짐');await shot(p,'pc-balance-tilt');for(const i of on)await p.click(`.r2-pw[data-i="${i}"]`)}}
 await playBalance(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[저울] 균형 → 자동 성공');
 // 보조 시간 초과
 I=await launch(p,'mg2:balance','sub',6);check(I.time===15,'[저울] 보조 15초');await shot(p,'pc-balance');await p.evaluate(()=>{__m2.S.deadline=Date.now()+120});await closed(p);await settle(p);check((await lastAtk(p)).mg==='timeout','[저울] 시간 초과 → timeout');
 // 필살기 10세: 무게추 13~16개 (가장 복잡한 화면)
 I=await launch(p,'mg2:balance','ult',10);P=await prob(p);check(P.q.weights.length>=13&&P.q.target>=50,'[저울] 10세 필살기: 무게추 13~16·목표 50~100');await shot(p,'pc-balance-ult');
 // 포기 (두 번 눌러 확인) → 실패
 await p.click('.m2 [data-a="quit"]');await p.click('.m2 [data-a="quit"]');await closed(p);await settle(p);check((await lastAtk(p)).mg==='fail','[저울] 포기 → 실패로 전달');

 /* ===== 3. Longcat (PC 키보드·버튼·마우스 밀기) ===== */
 I=await launch(p,'mg2:longcat','sub',7);P=await prob(p);check(P.q.n===3&&I.time===15&&P.q.obs.length<=1,'[Longcat] 보조: 3×3·장애물 0~1·15초');await shot(p,'pc-longcat');
 // 못 가는 방향: 기회 그대로
 const blockedDir=await p.evaluate(()=>{const q=__m2.problem.q,P=BP2.MG2P,bl=new Set(q.obs.map(c=>P.K(...c)));return ['up','down','left','right'].find(d=>!P.lcSlide(q.n,bl,new Set([P.K(...q.start)]),q.start,d).length)});
 if(blockedDir){await p.keyboard.press({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[blockedDir]);check(await p.evaluate(()=>__m2.S.attempts===2&&document.querySelectorAll('.lc-cell.body').length===1),'[Longcat] 막힌 방향 입력: 아무 변화·차감 없음')}
 // 일부러 막다른 길로 → 기회 1 차감, 시작 칸에서 다시 (시간 그대로)
 const dead=await p.evaluate(()=>{const q=__m2.problem.q,P=BP2.MG2P,bl=new Set(q.obs.map(c=>P.K(...c))),free=q.n*q.n-bl.size;let out=null;
  (function dfs(body,head,mv){if(out)return;let any=false;for(const d of ['up','down','left','right']){const c=P.lcSlide(q.n,bl,body,head,d);if(!c.length)continue;any=true;const nb=new Set(body);c.forEach(x=>nb.add(P.K(...x)));dfs(nb,c[c.length-1],mv.concat(d))}
   if(!any&&body.size<free)out=mv})(new Set([P.K(...q.start)]),q.start,[]);return out});
 if(dead){const dl0=await p.evaluate(()=>__m2.S.deadline);for(const d of dead)await p.keyboard.press({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[d]);
  st=await p.evaluate(()=>({a:__m2.S.attempts,dl:__m2.S.deadline,ph:__m2.S.phase,msg:document.querySelector('.pz-msg').textContent}));
  check(st.a===1&&st.ph==='play'&&/막혔/.test(st.msg),'[Longcat] 막히면 기회 1 차감·안내');await shot(p,'pc-longcat-stuck');
  await p.waitForFunction(()=>document.querySelectorAll('.lc-cell.body').length===1,null,{timeout:3000});check(st.dl===dl0&&await p.evaluate(dl=>__m2.S.deadline===dl,dl0),'[Longcat] 시작 칸에서 다시·제한 시간 초기화 안 함')}
 else check(true,'[Longcat] (이 문제는 막다른 길 없음)');
 await playLongcat(p,io,'key');await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[Longcat] 방향키로 모든 칸 채움 → 성공');
 // 화면 버튼 / 마우스 밀기
 await launch(p,'mg2:longcat','main',8);await playLongcat(p,io,'pad');await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[Longcat] 화면 방향 버튼으로 성공');
 I=await launch(p,'mg2:longcat','ult',10);P=await prob(p);check(P.q.n===6&&P.q.obs.length>=3&&P.q.obs.length<=8&&I.time===null,'[Longcat] 필살기: 6×6·장애물 3~8·무제한');await shot(p,'pc-longcat-ult');
 await playLongcat(p,io,'swipe');await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[Longcat] 마우스로 밀어서 6×6 성공');
 // 두 번 막히면 실패
 I=await launch(p,'mg2:longcat','power',9);const dead2=await p.evaluate(()=>{const q=__m2.problem.q,P=BP2.MG2P,bl=new Set(q.obs.map(c=>P.K(...c))),free=q.n*q.n-bl.size;let out=null;
  (function dfs(body,head,mv){if(out)return;let any=false;for(const d of ['up','down','left','right']){const c=P.lcSlide(q.n,bl,body,head,d);if(!c.length)continue;any=true;const nb=new Set(body);c.forEach(x=>nb.add(P.K(...x)));dfs(nb,c[c.length-1],mv.concat(d))}
   if(!any&&body.size<free)out=mv})(new Set([P.K(...q.start)]),q.start,[]);return out});
 if(dead2){for(let k=0;k<2;k++){if(k)await p.waitForFunction(()=>document.querySelectorAll('.lc-cell.body').length===1,null,{timeout:3000});for(const d of dead2)await p.keyboard.press({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[d])}
  await closed(p);await settle(p);check((await lastAtk(p)).mg==='fail','[Longcat] 두 번 막히면 실패')}
 else{await p.evaluate(()=>__m2.S.giveUp());await closed(p);await settle(p);check(true,'[Longcat] (막다른 길 없는 문제)')}

 /* ===== 4. 선 잇기 (PC 마우스 드래그) ===== */
 I=await launch(p,'mg2:connect','main',7);P=await prob(p);check(P.q.n===4&&P.q.pairs.length===3&&!P.q.fill&&I.time===30,'[선 잇기] 주: 4×4·3쌍·채우기 없음·30초');
 check(await p.evaluate(()=>{const m=__m2.problem.q.pairs;return new Set(m.map(x=>x.c)).size===m.length&&new Set(m.map(x=>x.m)).size===m.length}),'[선 잇기] 쌍마다 색·모양 다름 (색만으로 구분 안 함)');
 await shot(p,'pc-connect');
 // 한 쌍 그리고 → 선 위를 눌러 지우기 → 처음부터 버튼
 const pa0=P.a[0];const pts0=[];for(const c of pa0)pts0.push(await cnCell(p,c));const dense0=[pts0[0]];for(let i=1;i<pts0.length;i++)dense0.push(...lerp(pts0[i-1],pts0[i],2));
 await io.drag(dense0);check(await p.evaluate(n=>__m2.view.paths[0].length===n,pa0.length),'[선 잇기] 마우스 드래그로 한 쌍 연결');
 if(pa0.length>2){const mid=await cnCell(p,pa0[1]);await p.mouse.click(...mid);check(await p.evaluate(()=>__m2.view.paths[0].length===0),'[선 잇기] 선을 눌러 지우기')}
 await io.drag(dense0);await p.click('[data-a2="reset"]');check(await p.evaluate(()=>__m2.view.paths.every(x=>!x.length)),'[선 잇기] 처음부터 (무제한 수정)');
 // 다른 선 위로 지나가기 막힘
 await io.drag(dense0);const pa1=P.a[1];const cross=[await cnCell(p,pa1[0])];cross.push(...lerp(cross[0],await cnCell(p,pa0[Math.floor(pa0.length/2)]),6));await io.drag(cross);
 check(await p.evaluate(n=>__m2.view.paths[0].length===n&&!__m2.view.paths[1].some(c=>__m2.view.paths[0].some(d=>d[0]===c[0]&&d[1]===c[1])),pa0.length),'[선 잇기] 다른 선과 겹쳐 그릴 수 없음');
 await playConnect(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[선 잇기] 모두 연결 → 자동 성공');
 I=await launch(p,'mg2:connect','ult',10);P=await prob(p);check(P.q.n===6&&P.q.pairs.length===5&&P.q.fill&&I.time===null,'[선 잇기] 필살기: 6×6·5쌍·빈칸 채우기·무제한');await shot(p,'pc-connect-ult');
 await playConnect(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[선 잇기] 6×6 모든 칸 채워 성공');
 // 키보드만으로 풀기 (Phase 27.5-3): 판에 포커스 → 방향키 이동 → Enter 로 점에서 시작 → 방향키로 선 → Enter
 I=await launch(p,'mg2:connect','power',9);P=await prob(p);await p.focus('.pz-board.cn');
 check(await p.evaluate(()=>!!__m2.view.kb&&!!document.querySelector('.cn-kb')),'[선 잇기·키보드] 판 포커스 → 커서 표시');
 const mv=async(from,to)=>{let [x,y]=from;while(x!==to[0]){await p.keyboard.press(to[0]>x?'ArrowRight':'ArrowLeft');x+=Math.sign(to[0]-x)}while(y!==to[1]){await p.keyboard.press(to[1]>y?'ArrowDown':'ArrowUp');y+=Math.sign(to[1]-y)}};
 const KEYD=(a,b)=>b[0]>a[0]?'ArrowRight':b[0]<a[0]?'ArrowLeft':b[1]>a[1]?'ArrowDown':'ArrowUp';
 for(let i=0;i<P.a.length;i++){const pa=P.a[i];const cur=await p.evaluate(()=>[__m2.view.kb.x,__m2.view.kb.y]);await mv(cur,pa[0]);await p.keyboard.press('Enter');
  if(i===0){check(await p.evaluate(()=>__m2.view.kb.draw===0),'[선 잇기·키보드] Enter: 점에서 그리기 시작');
   await p.keyboard.press(KEYD(pa[0],pa[1]));await p.keyboard.press('Escape');check(await p.evaluate(([x,y])=>__m2.view.kb.draw==null&&__m2.view.paths[0].length===0&&__m2.view.kb.x===x&&__m2.view.kb.y===y,pa[0]),'[선 잇기·키보드] Esc: 그리기 취소·커서는 시작 점으로');await p.keyboard.press('Enter')}
  for(let j=1;j<pa.length;j++)await p.keyboard.press(KEYD(pa[j-1],pa[j]));if(await p.evaluate(()=>__m2.S.phase==='play'))await p.keyboard.press('Enter')}
 await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[선 잇기·키보드] 키보드만으로 모두 연결 → 성공');

 /* ===== 5. 우봉고 (PC 마우스 드래그·돌리기) ===== */
 I=await launch(p,'mg2:ubongo','sub',6);P=await prob(p);check(P.q.pieces.length===2&&I.time===15&&P.q.guide.length===2,'[우봉고] 6세 보조: 블록 2·보조선 전체·15초');
 check(await p.evaluate(()=>document.querySelectorAll('.ub-guide').length>0),'[우봉고] 6세 보조선 표시');await shot(p,'pc-ubongo');
 await playUbongo(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[우봉고] 끌어 놓아 모두 채움 → 자동 성공');
 I=await launch(p,'mg2:ubongo','power',8);P=await prob(p);check(P.q.pieces.length>=4&&P.q.pieces.length<=5&&P.q.guide.length===0&&I.time===null,'[우봉고] 8세 강화: 블록 4~5·보조선 없음·무제한');
 check(!(await p.$('.ub-guide')),'[우봉고] 8세 보조선 없음');
 // 미리보기·잘못 놓기: 영역 밖으로 끌면 빨간 미리보기 후 블록 칸으로 돌아감
 const bad=await p.evaluate(()=>{const b=document.querySelector('.pz-piece[data-p="0"] svg').getBoundingClientRect(),s=document.querySelector('.ub-svg').getBoundingClientRect();return {from:[b.left+12,b.top+12],to:[s.right-4,s.bottom-4]}});
 await p.mouse.move(...bad.from);await p.mouse.down();await p.mouse.move(bad.to[0]-40,bad.to[1]-40,{steps:5});await p.mouse.move(...bad.to,{steps:5});
 const pv=await p.evaluate(()=>({no:!!document.querySelector('.ub-pv.no'),ghost:!document.querySelector('.ub-ghost').hidden}));await shot(p,'pc-ubongo-preview');await p.mouse.up();
 check(pv.no&&pv.ghost,'[우봉고] 끄는 동안 놓을 수 없는 자리 빨간 미리보기');check(await p.evaluate(()=>!__m2.view.placed[0]&&!!document.querySelector('.pz-piece[data-p="0"]')),'[우봉고] 잘못 놓으면 블록 칸으로 복귀');
 // 정답 자리 위에서는 초록 미리보기, 놓으면 칸에 맞춤
 await ubPlace(p,io,0);check(await p.evaluate(()=>{const P=BP2.MG2P;return !!__m2.view.placed[0]&&JSON.stringify(P.nrm(__m2.view.placed[0]).map(String).sort())===JSON.stringify(P.nrm(__m2.problem.a[__m2.problem.q.pieces[0].sol]).map(String).sort())}),'[우봉고] 돌리기 + 끌어 놓기 → 칸에 맞춰 놓임');
 // 놓은 블록 옮기기·빼기·처음부터
 await p.click('[data-a2="reset"]');check(await p.evaluate(()=>!Object.keys(__m2.view.placed).length),'[우봉고] 처음부터');
 // 키보드 R 로 돌리기 (블록 선택 후)
 const asym=await p.evaluate(()=>{const P=BP2.MG2P;return __m2.view.shape.findIndex(s=>P.rotations(s).length>1)});
 await p.focus(`.pz-piece[data-p="${asym}"]`);await p.keyboard.press('Enter');const before=await p.evaluate(i=>JSON.stringify(BP2.MG2P.nrm(__m2.view.shape[i])),asym);await p.keyboard.press('r');
 check(asym>=0&&await p.evaluate(([i,b])=>JSON.stringify(BP2.MG2P.nrm(__m2.view.shape[i]))!==b,[asym,before]),'[우봉고] Enter 로 블록 고르고 R 키로 돌리기');
 await playUbongo(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[우봉고] 회전·드래그로 강화 문제 성공');
 I=await launch(p,'mg2:ubongo','ult',10);P=await prob(p);check(P.q.pieces.length>=6&&!BP2_isRect(P.q.region),'[우봉고] 10세 필살기: 블록 6~7·복잡한 영역');await shot(p,'pc-ubongo-ult');
 await playUbongo(p,io);await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[우봉고] 블록 6~7개 필살기 성공');
 // 키보드만으로 풀기 (Phase 27.5-3): 블록에서 Enter → 판으로 포커스, R 돌리기, 방향키로 자리, Enter 놓기
 I=await launch(p,'mg2:ubongo','main',8);P=await prob(p);
 for(let i=0;i<P.q.pieces.length;i++){await p.focus(`.pz-piece[data-p="${i}"]`);await p.keyboard.press('Enter');
  if(i===0)check(await p.evaluate(()=>document.activeElement===document.querySelector('.pz-board.ub')&&__m2.view.sel===0&&!!document.querySelector('.ub-kb')),'[우봉고·키보드] Enter: 블록 고르고 판에서 미리보기');
  const k=await p.evaluate(i=>{const P=BP2.MG2P,A=__m2.problem.a[__m2.problem.q.pieces[i].sol],key=c=>JSON.stringify(P.nrm(c));let sh=__m2.view.shape[i],r=0;while(key(sh)!==key(A)&&r<4){sh=P.rot(sh);r++}return {r,x:Math.min(...A.map(c=>c[0])),y:Math.min(...A.map(c=>c[1]))}},i);
  for(let j=0;j<k.r;j++)await p.keyboard.press('r');for(let j=0;j<k.x;j++)await p.keyboard.press('ArrowRight');for(let j=0;j<k.y;j++)await p.keyboard.press('ArrowDown');
  // 판 밖(왼쪽 끝 -1칸)으로 옮겨 Enter → 놓이지 않음, 다시 제자리로
  if(i===0){for(let j=0;j<=k.x;j++)await p.keyboard.press('ArrowLeft');const before=await p.evaluate(()=>Object.keys(__m2.view.placed).length);await p.keyboard.press('Enter');
   const bad=await p.evaluate(()=>({n:Object.keys(__m2.view.placed).length,no:!!document.querySelector('.ub-kb.no')}));check(bad.n===before,'[우봉고·키보드] 놓을 수 없는 자리에서 Enter: 놓이지 않음');
   for(let j=0;j<=k.x;j++)await p.keyboard.press('ArrowRight')}
  await p.keyboard.press('Enter')}
 await closed(p);await settle(p);check((await lastAtk(p)).mg==='success','[우봉고·키보드] 키보드만으로 채움 → 성공');

 /* ===== 6. 문제 생성 실패 → 스킬 취소 (MP·이력 그대로, 멈춤 없음) ===== */
 // 게임 모듈의 문제 생성(gen) 또는 실행 규칙(rules)을 일부러 실패시킨다 (Phase 27.5-3: 생성·규칙·이력은 prepare() 한 곳에서)
 for(const [what,stage] of [['gen','problem'],['rules','rules']]){await toBattle(p);await ready(p);
  await p.evaluate(w=>{window.__r2mg2pool=['mg2:balance'];window.__r2mg2err=null;const m=BP2.MG2.implOf('mg2:balance');window.__keep=m[w];m[w]=()=>{throw new Error('test '+w)}},what);
  const before6=await p.evaluate(()=>({mp:__r2battle.B.player.mp,hist:JSON.stringify(JSON.parse(localStorage.getItem('brainpark-rpg2-v1')).hist)}));
  await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForFunction(()=>!!window.__r2mg2err&&__r2battle.B.phase==='player'&&!!document.querySelector('button.r2-use:not([disabled])'),null,{timeout:5000});
  const after6=await p.evaluate(()=>({mp:__r2battle.B.player.mp,ph:__r2battle.B.phase,m2:!!document.querySelector('.m2'),err:window.__r2mg2err,hist:JSON.stringify(JSON.parse(localStorage.getItem('brainpark-rpg2-v1')).hist)}));
  await p.evaluate(w=>{BP2.MG2.implOf('mg2:balance')[w]=window.__keep},what);
  check(after6.mp===before6.mp&&after6.ph==='player'&&!after6.m2&&after6.err.stage===stage&&after6.hist===before6.hist,`${what==='gen'?'문제 생성':'규칙 조회'} 실패: 스킬 취소·MP 그대로·이력(문제 서명·직전 게임) 그대로·바로 다시 선택 가능`)}
 check(!errs.length,'PC 오류 없음 '+errs.slice(0,3).join(' | '));

 /* ===== 7. 휴대폰 320·360·390·430: 가장 복잡한 필살기 화면 + 터치 플레이 ===== */
 for(const w of [320,360,390,430]){const ctx=await b.newContext({viewport:{width:w,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const m=await newApp(b,PORT,{ctx});const q=m.p;AM=await DG.attach(ctx,q,m.errs);await setupMage(q);const cdp=await ctx.newCDPSession(q);const tio=pointer(q,cdp);tio.touch=true;
  for(const id of IDS){const tier=w===320?'ult':(['sub','main','power','ult'][(IDS.indexOf(id)+w)%4]);await launch(q,id,tier,10,true);
   const L=await q.evaluate(()=>{const W=innerWidth,area=document.querySelector('.m2-area');const els=[...document.querySelectorAll('.m2 .pz *')].filter(e=>e.getBoundingClientRect().width>0);
    return {doc:document.documentElement.scrollWidth<=W,over:els.filter(e=>{const r=e.getBoundingClientRect();return r.right>W+1||r.left<-1}).length,areaOver:area.scrollWidth<=area.clientWidth+1,
     btn:[...document.querySelectorAll('.m2 .pz button')].filter(b=>b.getBoundingClientRect().width>0).every(b=>{const r=b.getBoundingClientRect();return r.height>=40&&r.width>=36})}});
   check(L.doc&&L.over===0&&L.areaOver,`${w}px ${id.slice(4)} ${tier}: 가로 넘침 없음`);check(L.btn,`${w}px ${id.slice(4)}: 누를 버튼 40px 이상`);
   await shot(q,`mobile-${w}-${id.slice(4)}-${tier}`);
   const sy=await q.evaluate(()=>[scrollY,document.querySelector('.m2-area').scrollTop]);
   await PLAY[id](q,tio);await closed(q);await settle(q);const r=await lastAtk(q);
   check(r&&r.mg==='success',`${w}px ${id.slice(4)}: 터치${id==='mg2:longcat'?' 밀기':id==='mg2:connect'||id==='mg2:ubongo'?' 드래그':''}로 성공`);
   check(await q.evaluate(()=>scrollY)===sy[0],`${w}px ${id.slice(4)}: 드래그 중 페이지 스크롤 없음`)}
  // 터치 취소: 선 잇기 드래그 중 취소 → 그리기 전으로
  await launch(q,'mg2:connect','main',8,true);const P2=await q.evaluate(()=>__m2.problem);const pp=[];for(const c of P2.a[0])pp.push(await cnCell(q,c));
  await tio.drag([pp[0],...lerp(pp[0],pp[pp.length-1],6)],{cancel:true});check(await q.waitForFunction(()=>__m2.view.paths.every(x=>!x.length),null,{timeout:2000}).then(()=>true,()=>false),`${w}px: 터치 취소 → 그리기 전으로`);
  await q.evaluate(()=>__m2.S.giveUp());await closed(q);await settle(q);
  check(!m.errs.length,`${w}px 오류 없음 `+m.errs.slice(0,3).join(' | '));await DG.close(AM);AM=null;await ctx.close()}
 await DG.close(A0);A0=null;
}catch(e){const d=await DG.dump('puzzles-fail-'+Date.now(),AM||A0,{lastPassed:LAST,error:e.message,stack:e.stack,seedBase:SEED_BASE});
 check(false,'예외 (마지막 통과: '+LAST+'): '+e.message+' '+(e.stack||'').split('\n')[1]+(d?' · 진단: '+d:''))}finally{await Promise.all(PEND).catch(()=>{});await b.close();srv.kill();done('rpg2-mg2-puzzles-ui')}})();
function BP2_isRect(r){const xs=r.map(c=>c[0]),ys=r.map(c=>c[1]);return (Math.max(...xs)-Math.min(...xs)+1)*(Math.max(...ys)-Math.min(...ys)+1)===r.length}
