// 2026-12-15 미니게임 최종 난이도: 실제 입력 검사 — PC(마우스·키보드) 300 + 모바일(CDP 터치, 390×844) 300 = 600판
// 300 프로필(15게임 × 5나이 × 4등급) 각각을 실제 출제(MG2.prepare) + 실제 화면(MG2UI.play, 수동 재도전)으로 열고
// 화면 좌표에 실제 마우스 클릭·끌기·키 입력 / 실제 터치 이벤트로 푼다. 판정·결과·시간을 API로 강제하지 않는다 (S.succeed/answer 직접 호출 없음).
// 정답(어디를 누를지)은 출제된 문제에서 읽는다 = '정답을 아는 숙련 플레이어' 모의. 그래서 성공률·시간은 사람 난이도가 아니라 '풀 수 있는지·화면이 동작하는지' 근거다.
// 일부 판(씨앗 3의 배수)은 일부러 한 번 틀리고(실제 입력) '다시 도전하기'를 실제로 눌러 재도전 흐름을 확인한다.
// node tests/rpg2-mg2-real600.js [pc|mobile|both] [game,...] [--out reports/real600.json]
'use strict';
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const {serve}=require('./_util');const PLAY=require('./_mg2play');
const R2=p=>require(path.join(__dirname,'../rpg2/'+p));const M=R2('mg2-core.js');const PROF=R2('mg2-profiles.js');
const args=process.argv.slice(2);const MODE=(args.find(a=>/^(pc|mobile|both)$/.test(a))||'both');const ONLY=(args.find(a=>/^[a-z,]+$/.test(a)&&!/^(pc|mobile|both)$/.test(a))||'').split(',').filter(Boolean);
const oi=args.indexOf('--out'),OUT=oi>=0?args[oi+1]:path.join(__dirname,'../../../reports/real600.json');const PORT=+process.env.PORT||8812;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ph=p=>p.evaluate(()=>window.__m2&&__m2.S?__m2.S.phase:null);
/* ---------- 입력 (마우스 / 실제 터치) ---------- */
function mkIO(p,cdp){const touch=async(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y}))});
 const io={touch:!!cdp,_cdp:cdp,_t:touch,
  async tapXY(x,y){if(cdp){await touch('touchStart',[[x,y]]);await touch('touchEnd',[])}else await p.mouse.click(x,y)},
  async tap(sel){const r=await p.evaluate(sel=>{const b=document.querySelector(sel);if(!b)return null;b.scrollIntoView({block:'nearest'});const x=b.getBoundingClientRect();return [x.left+x.width/2,x.top+x.height/2]},sel);if(!r)throw new Error('no '+sel);await io.tapXY(r[0],r[1])},
  async drag(a,b,steps){steps=steps||6;if(cdp){await touch('touchStart',[a]);for(let i=1;i<=steps;i++)await touch('touchMove',[[a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps]]);await touch('touchEnd',[])}
   else{await p.mouse.move(a[0],a[1]);await p.mouse.down();await p.mouse.move(b[0],b[1],{steps});await p.mouse.up()}}};return io}
// 기존 검사 파일의 풀이 함수가 쓰는 입력 모양으로 감싼다
const pzIO=(p,cdp)=>Object.assign(PLAY.PZ.pointer(p,cdp),{touch:!!cdp});
const mkAll=(p,cdp)=>{const io=mkIO(p,cdp);io.pz=pzIO(p,cdp);return io};
/* ---------- 게임별 실제 풀이 ---------- */
async function solveAnagram(p,io,mistake){for(let i=0;i<8;i++){if(await ph(p)!=='play')return;const k=await p.evaluate(()=>__m2.view.k);
  let ids=await p.evaluate(()=>__m2.view.solution());if(mistake&&i===0){ids=ids.slice().reverse();if(ids.join()===(await p.evaluate(()=>__m2.view.solution())).join())ids=[ids[1],ids[0],...ids.slice(2)]}
  for(const id of ids)await io.tap(`.ag-tile[data-id="${id}"]`);await io.tap('.ag-ok');
  await p.waitForFunction(k=>__m2.S.phase!=='play'||__m2.view.k===k+1||(__m2.view.sel.length===0&&!__m2.view.locked),k,{timeout:8000}).catch(()=>{});if(mistake&&i===0)return}}
async function solveOdd(p,io,mistake){for(let r=0;r<8;r++){if(await ph(p)!=='play')return;const k=await p.evaluate(()=>__m2.view.k);const R=await p.evaluate(()=>({odd:__m2.view.round.odd,n:__m2.view.round.items.length}));
  const pick=mistake&&r===0?(R.odd+1)%R.n:R.odd;await io.tap(`.od-it[data-i="${pick}"]`);
  await p.waitForFunction(k=>__m2.S.phase!=='play'||(__m2.view.k===k+1&&!__m2.view.locked),k,{timeout:8000}).catch(()=>{});if(mistake&&r===0)return}}
async function solveWords(p,io){const q=await p.evaluate(()=>__m2.problem.q);for(let i=0;i<q.words.length;i++){if(await ph(p)!=='play')return;if(await p.evaluate(i=>__m2.view.found.includes(i),i))continue;
  const c=q.words[i].cells,rev=i%2===1;const a=await p.evaluate(i=>__m2.view.cellCenter(i),rev?c[c.length-1]:c[0]),b=await p.evaluate(i=>__m2.view.cellCenter(i),rev?c[0]:c[c.length-1]);await io.drag(a,b,8)}}
async function solveStroop(p,io){for(let i=0;i<400;i++){if(await ph(p)!=='play')return;const t=await p.evaluate(()=>__m2.view.trial);await p.waitForFunction(()=>performance.now()>=__m2.view.lockUntil).catch(()=>{});
  if(io.touch)await io.tap(`.sp-opt[data-c="${t.ink}"]`);else await p.keyboard.press(String(t.ink+1))}}
// 각도: PC=방향키로 맞추고 Space, 모바일=▲▼ 버튼 탭 후 발사 버튼 탭. 실수 판은 첫 발을 엉뚱한 각도로
async function solveAngle(p,io,mistake){for(let k=0;k<12;k++){if(await ph(p)!=='play')return;let a=await p.evaluate(()=>__m2.view.next());const n=await p.evaluate(()=>__m2.view.shots.length);
  if(mistake&&k===0)a=a>45?a-30:a+30;
  for(let g=0;g<80;g++){const d=await p.evaluate(()=>__m2.view.deg);if(Math.abs(d-a)<1e-6)break;const dir=a>d?1:-1;
   if(io.touch)await io.tap(`.ph-btn[data-d="${dir}"]`);else await p.keyboard.press(dir>0?'ArrowUp':'ArrowDown')}
  if(io.touch)await io.tap('.ph-fire[data-fire]');else await p.keyboard.press('Space');
  await p.waitForFunction(n=>__m2.S.phase!=='play'||(!__m2.view.flying&&__m2.view.shots.length>=n),n+1,{timeout:20000}).catch(()=>{})}}
// 스택: 움직이는 블록이 아래 블록과 거의 맞을 때 실제로 누름 (PC Space / 모바일 내려놓기 버튼). 실수 판은 첫 블록을 일부러 크게 어긋나게
async function solveStack(p,io,mistake){for(let k=0;k<80;k++){if(await ph(p)!=='play')return;
  // 실수 판: 블록이 끝까지 갔을 때 누르기를 반복 → 겹침이 줄다가 결국 완전히 빗나감(처음 너비 45% 이상·가운데 바닥이라 첫 블록은 빗나갈 수 없음)
  const cond=mistake?'(s.cur.x<=3||s.cur.x>=1000-s.cur.w-3)':'Math.abs(s.cur.x-s.top.x)<Math.max(3,s.top.w*0.025)';
  await p.waitForFunction(new Function(`if(__m2.S.phase!=='play')return true;const s=__m2.view.state();return !!(s.cur&&s.top&&${cond})`),null,{timeout:25000,polling:'raf'}).catch(()=>{});
  if(await ph(p)!=='play')return;if(io.touch)await io.tap('.ph-fire[data-drop]');else await p.keyboard.press('Space');await sleep(60)}}
// 핑퐁: 공이 내 쪽으로 오면 벽 반사까지 계산한 도착 x 로 패들을 옮김 (PC 방향키 누르고 떼기 / 모바일 실제 터치 끌기)
async function solvePong(p,io){const t0=Date.now();let held=null,touching=false;const cdpTouch=io.touch?io._cdp:null;
 while(Date.now()-t0<300000){const st=await p.evaluate(()=>{if(__m2.S.phase!=='play')return null;const s=__m2.view.state(),P=BP2.MG2PH.PG;let x=s.ball.x,vx=s.ball.vx,vy=s.ball.vy;let want=P.W/2;
   if(vy<0){const tt=(s.ball.y-(P.PY+P.BR))/(-vy);let X=x+vx*tt;const lo=P.BR,hi=P.W-P.BR,w=hi-lo;X=((X-lo)%(2*w)+2*w)%(2*w);want=lo+(X>w?2*w-X:X)}else want=x;
   const svg=document.querySelector('.pg-svg,.ph-svg svg,.ph-svg');let sx=null,sy=null;if(svg&&svg.getScreenCTM){const pt=svg.createSVGPoint();pt.x=want;pt.y=P.H-P.PY;const r=pt.matrixTransform(svg.getScreenCTM());sx=r.x;sy=r.y}
   return {want,pad:s.pad,sx,sy}}).catch(()=>null);if(!st)break;
  if(io.touch){if(st.sx!=null){if(!touching){await io._t('touchStart',[[st.sx,st.sy]]);touching=true}else await io._t('touchMove',[[st.sx,st.sy]])}}
  else{const w=st.want<st.pad-8?'ArrowLeft':st.want>st.pad+8?'ArrowRight':null;if(w!==held){if(held)await p.keyboard.up(held);if(w)await p.keyboard.down(w);held=w}}
  await sleep(16)}
 if(held)await p.keyboard.up(held);if(touching)await io._t('touchEnd',[])}
async function solveCards(p,io,mistake){const q=await p.evaluate(()=>__m2.problem.q);await p.waitForFunction(()=>__m2.S.phase!=='memorize',null,{timeout:30000});
 const by={};q.deck.forEach((k,i)=>{if(k!=null&&k!==-1)(by[JSON.stringify(k)]=by[JSON.stringify(k)]||[]).push(i)});const pairs=Object.values(by).filter(x=>x.length===2);
 if(mistake&&pairs.length>1){await io.tap(`.cm-card[data-i="${pairs[0][0]}"]`);await io.tap(`.cm-card[data-i="${pairs[1][0]}"]`);await p.waitForFunction(()=>__m2.S.phase!=='play'||(!__m2.view.busy&&__m2.view.open.length===0),null,{timeout:8000}).catch(()=>{})}
 for(const [a,b] of pairs){if(await ph(p)!=='play')return;if(await p.evaluate(a=>__m2.view.matched.includes(a),a))continue;await io.tap(`.cm-card[data-i="${a}"]`);await io.tap(`.cm-card[data-i="${b}"]`);
  await p.waitForFunction(()=>__m2.S.phase!=='play'||!__m2.view.busy,null,{timeout:8000}).catch(()=>{})}}
async function solveInstant(p,io){for(let r=0;r<6;r++){if(await ph(p)==='done')return;await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done',null,{timeout:30000});if(await ph(p)!=='play')return;
  const st=await p.evaluate(()=>__m2.S.stage);const lay=await p.evaluate(()=>__m2.view.layout);for(const c of lay){if(await ph(p)!=='play')break;await io.tap(`.im-cell[data-c="${c}"]`)}
  await p.waitForFunction(st=>__m2.S.phase!=='play'||__m2.S.stage!==st,st,{timeout:10000}).catch(()=>{})}}
async function solveColor(p,io){for(let r=0;r<8;r++){if(await ph(p)==='done')return;await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done',null,{timeout:40000});if(await ph(p)!=='play')return;
  const st=await p.evaluate(()=>__m2.S.stage);const seq=await p.evaluate(()=>__m2.view.seq);for(const k of seq){if(io.touch)await io.tap(`.cs-btn[data-k="${k}"]`);else await p.keyboard.press(String(k+1))}
  await p.waitForFunction(st=>__m2.S.phase!=='play'||__m2.S.stage!==st,st,{timeout:10000}).catch(()=>{})}}
const SOLVE={
 'mg2:pattern':(p,io,m)=>PLAY.PZ.playPattern(p,io.pz,{wrongFirst:m}),'mg2:balance':(p,io)=>PLAY.PZ.playBalance(p,io.pz),
 'mg2:longcat':(p,io)=>PLAY.PZ.playLongcat(p,io.pz,io.touch?'swipe':'key'),'mg2:connect':(p,io)=>PLAY.PZ.playConnect(p,io.pz),'mg2:ubongo':(p,io)=>PLAY.PZ.playUbongo(p,io.pz),
 'mg2:angle':solveAngle,'mg2:cardmatch':solveCards,'mg2:stacktower':solveStack,'mg2:stroop':solveStroop,'mg2:instantmemory':solveInstant,'mg2:pong':solvePong,
 'mg2:anagram':solveAnagram,'mg2:wordsearch':solveWords,'mg2:oddone':solveOdd,'mg2:colorsequence':solveColor};
// 실수 판을 둘 수 있는 게임(기회가 2번 이상일 때만): 패턴·카드·스택·각도·단어 조합·다른 그림
const CAN_MISTAKE={'mg2:pattern':R=>(R.attempts|0)>1,'mg2:cardmatch':R=>(R.wrongBudget|0)>1,'mg2:stacktower':R=>(R.lives|0)>1,'mg2:angle':R=>(R.attempts|0)>(R.goal|0),'mg2:anagram':R=>(R.itemAttempts|0)>1,'mg2:oddone':R=>(R.itemAttempts|0)>1};
/* ---------- 한 판 ---------- */
async function one(p,cdp,prof,seed,opt){const io=mkAll(p,cdp);
 const url=`http://127.0.0.1:${PORT}/lab/mg2-real.html?id=${prof.id}&age=${prof.age}&tier=${prof.tier}&seed=${seed}${opt.fr?'&fr=1':''}`;
 const row={game:prof.id.slice(4),age:prof.age,tier:prof.tier,seed,dev:cdp?'mobile':'pc',result:null,reason:null,ms:null,retries:0,mistake:false,fallback:0,firstRun:!!opt.fr,errs:[]};
 const errs=[];const onErr=e=>errs.push(String(e.message||e).slice(0,200));p.on('pageerror',onErr);
 try{await p.goto(url);await p.waitForFunction(()=>window.__realReady&&window.__m2&&__m2.S,null,{timeout:20000});
  const info=await p.evaluate(()=>({stats:__real.stats,first:!!document.querySelector('.m2-first'),R:{lives:__m2.S.lives,attempts:__m2.S.attempts,wrongBudget:__m2.S.wrongLeft,itemAttempts:__m2.S.itemLeft,goal:__m2.S.goal},timeSec:__m2.S.cfg.timeSec}));
  row.fallback=info.stats&&info.stats.fallback?1:0;row.timeSec=info.timeSec;if(opt.fr)row.firstRunShown=info.first;
  await io.tap('.m2-start');await p.waitForFunction(()=>__m2.S.phase!=='intro',null,{timeout:10000});const t0=Date.now();
  const mistake=!!(opt.mistake&&CAN_MISTAKE[prof.id]&&CAN_MISTAKE[prof.id](info.R));row.mistake=mistake;let first=true;
  const lim=(prof.id==='mg2:pong'?360:180)*1000;
  while(Date.now()-t0<lim){const s=await p.evaluate(()=>({ph:__m2.S.phase,res:__m2.S.result})).catch(()=>({ph:'gone'}));if(s.res||s.ph==='done'||s.ph==='gone')break;
   if(s.ph==='wait'){await sleep(250);await io.tap('.m2-retry');row.retries++;await p.waitForFunction(()=>__m2.S.phase!=='wait',null,{timeout:8000}).catch(()=>{});continue}
   if(s.ph==='memorize'||s.ph==='intro'){await sleep(100);if(['mg2:instantmemory','mg2:colorsequence','mg2:cardmatch'].includes(prof.id)){await SOLVE[prof.id](p,io,mistake&&first);first=false}continue}
   await SOLVE[prof.id](p,io,mistake&&first);first=false;await sleep(150)}
  await p.waitForFunction(()=>!!__m2.S.result,null,{timeout:prof.id==='mg2:stroop'||prof.id==='mg2:ubongo'?130000:15000}).catch(()=>{});
  const end=await p.evaluate(()=>({res:__m2.S.result,why:__m2.S.reason,lives:__m2.S.lives,score:__m2.S.score}));row.result=end.res||'stuck';row.reason=end.why||null;row.ms=Date.now()-t0}
 catch(e){row.result=row.result||'error';row.errs.push(String(e.message||e).split('\n')[0].slice(0,200))}
 p.off('pageerror',onErr);row.errs.push(...errs);return row}
module.exports={SOLVE,CAN_MISTAKE,mkAll};
/* ---------- 실행 ---------- */
if(require.main===module)(async()=>{const srv=await serve(PORT);const b=await chromium.launch();const rows=[];const t0=Date.now();
 const prev=fs.existsSync(OUT)?JSON.parse(fs.readFileSync(OUT,'utf8')):null;
 const save=()=>{fs.mkdirSync(path.dirname(OUT),{recursive:true});fs.writeFileSync(OUT,JSON.stringify({at:new Date().toISOString(),min:+((Date.now()-t0)/60000).toFixed(1),rows:(prev&&ONLY.length?prev.rows.filter(r=>!ONLY.includes(r.game)||!rows.some(x=>x.dev===r.dev)):[]).concat(rows)},null,1))};
 const devs=MODE==='both'?['pc','mobile']:[MODE];
 try{await Promise.all(devs.map(async dev=>{const ctx=await b.newContext(dev==='pc'?{viewport:{width:1280,height:800}}:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const p=await ctx.newPage();const cdp=dev==='mobile'?await ctx.newCDPSession(p):null;
  for(const id of M.ids()){if(ONLY.length&&!ONLY.includes(id.slice(4)))continue;let k=0;
   for(const age of PROF.AGES)for(const tier of PROF.TIERS){k++;const seed=(dev==='pc'?1000:2000)+age*10+PROF.TIERS.indexOf(tier);
    const r=await one(p,cdp,{id,age,tier},seed,{fr:k===1,mistake:seed%3===0});rows.push(r);
    console.log(`${dev} ${r.game} ${age} ${tier}: ${r.result}${r.reason?'/'+r.reason:''} ${r.ms}ms retry ${r.retries}${r.mistake?' (실수판)':''}${r.fallback?' fallback':''}${r.errs.length?' ERR '+r.errs.join(' | '):''}`);save()}}
  await ctx.close()}))}
 finally{save();await b.close();srv.kill()}
 const by=(f)=>{const m={};rows.forEach(r=>{const k=f(r);(m[k]=m[k]||[]).push(r)});return m};
 const ok=rows.filter(r=>r.result==='success').length;console.log(`total ${rows.length} success ${ok} other ${rows.length-ok} (${((Date.now()-t0)/60000).toFixed(1)}분)`);
 for(const [k,v] of Object.entries(by(r=>r.dev+' '+r.game)))console.log(k,v.filter(r=>r.result==='success').length+'/'+v.length)})();
