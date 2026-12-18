// 2026-12-15 롱캣 이동·조작 수정 인수 검사 (실제 입력: PC 마우스·키보드 / 모바일 CDP 터치, 4가지 화면 크기)
// node tests/rpg2-lc-move.js [--shots dir] [--out file]
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const path=require('path'),fs=require('fs');
const PORT=+process.env.PORT||8821;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const arg=k=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:null};const SHOTS=arg('--shots');if(SHOTS)fs.mkdirSync(SHOTS,{recursive:true});
const LOG=[];const note=(k,v)=>{LOG.push({k,v});console.log('  ·',k,JSON.stringify(v))};
// 지시서 예시 판: 5×5, 시작 (0,0), 장애물 (0,1)(1,1)(4,4) → 빈칸 22 (8세 강화 = 판 5, 장애물 3~5, 되돌리기 1)
const EX={n:5,start:[0,0],obs:[[0,1],[1,1],[4,4]]};
const VIEWS=[['pc',1366,768],['pc',320,568],['mobile',390,844],['mobile',844,390],['mobile',320,568],['pc',1280,800]];
(async()=>{const srv=await serve(PORT);const b=await chromium.launch();
 try{for(const [kind,W,H] of VIEWS.filter(v=>!process.env.ONLY||v.join(' ').includes(process.env.ONLY))){const tag=`${kind} ${W}×${H}`;console.log('== '+tag);
  const ctx=await b.newContext({viewport:{width:W,height:H},hasTouch:kind==='mobile',isMobile:kind==='mobile'});const p=await ctx.newPage();const cdp=kind==='mobile'?await ctx.newCDPSession(p):null;
  const errs=[];p.on('pageerror',e=>errs.push(String(e.message)));
  const down=async(x,y,id=0)=>{if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id}]});else{await p.mouse.move(x,y);await p.mouse.down()}};
  const move=async(x,y,steps=1,id=0)=>{if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id}]})}else await p.mouse.move(x,y,{steps})};
  const up=async()=>{if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up()};
  const glide=async(a,bb,n=6)=>{for(let i=1;i<=n;i++)await move(a[0]+(bb[0]-a[0])*i/n,a[1]+(bb[1]-a[1])*i/n)};
  const cell=async(x,y)=>p.evaluate(([x,y])=>{const e=document.querySelector(`.lc-cell[data-x="${x}"][data-y="${y}"]`);const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]},[x,y]);
  const st=()=>p.evaluate(()=>({head:__m2.view.head,len:__m2.view.order.length,order:__m2.view.order,undo:__m2.S.undoLeft,lives:__m2.S.lives,ph:__m2.S.phase,res:__m2.S.result,drag:__m2.view.dragging,endBtn:!!document.querySelector('.lc-end')&&!document.querySelector('.lc-end').hidden}));
  const open=async(q,o={})=>{const qs=`id=mg2:longcat&age=${o.age||8}&tier=${o.tier||'power'}&seed=${o.seed||1}`+(q?`&lcq=${encodeURIComponent(JSON.stringify(q))}`:'')+(o.rs?'&rs=1':'');
   await p.goto(`http://127.0.0.1:${PORT}/lab/mg2-real.html?${qs}`);await p.waitForFunction(()=>window.__realReady&&window.__m2&&__m2.S);
   if(o.rs){await p.waitForFunction(()=>__m2.gate&&__m2.gate.on,null,{timeout:5000}).catch(()=>{});await p.evaluate(()=>__m2.gate.go())}
   else{const s=await p.$('.m2-start');if(cdp){const r=await s.boundingBox();await down(r.x+r.width/2,r.y+r.height/2);await up()}else await s.click()}
   await p.waitForFunction(()=>__m2.S.phase==='play'&&__m2.view&&__m2.view.order,null,{timeout:8000}).catch(async e=>{console.log('OPEN-FAIL',await p.evaluate(()=>({ph:__m2.S.phase,v:!!__m2.view,fr:!!document.querySelector('.m2-first,.m2-fr'),btn:[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>b.className+':'+b.textContent.trim()).slice(0,8)})));throw e});await sleep(150)};
  const shot=async n=>{if(SHOTS)await p.screenshot({path:path.join(SHOTS,`${kind}-${W}x${H}-${n}.png`)})};
  const fits=async()=>p.evaluate(()=>{const vis=s=>{const e=document.querySelector(s);if(!e||e.hidden)return true;const r=e.getBoundingClientRect();return r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1};return {board:vis('.pz-board.lc'),prog:vis('.lc-prog'),undo:vis('.lc-undo'),pad:vis('.pz-dpad'),cell:document.querySelector('.lc-cell').getBoundingClientRect().width|0}});

  /* 1. 예시 판: 흔들기 → 오른쪽 두 칸 멈춤 → 손 떼지 않고 아래로 꺾기 → 되돌리기 1회 → 재접속 */
  await open(EX);let f=await fits();note(tag+' 한 화면에 판·진행률·되돌리기·방향 버튼',f);check(f.board&&f.prog&&f.undo&&f.pad,`${tag}: 판·진행률·되돌리기·방향 버튼이 화면 안`);
  await shot('0-start');let [hx,hy,cw]=await cell(0,0);
  await down(hx,hy);for(const d of [[4,2],[-5,3],[6,-4],[-3,-6],[cw*.2,0],[0,cw*.2]])await move(hx+d[0],hy+d[1]);await sleep(600);await up();let s=await st();
  check(s.len===1&&s.head.join()==='0,0',`${tag}: 머리에서 살짝 흔들고 오래 눌렀다 놓기 → 시작 칸만 (${s.len}칸)`);
  const c1=await cell(1,0),c2=await cell(2,0),c3=await cell(2,1);
  await down(hx,hy);await glide([hx,hy],c1);await glide(c1,c2);await sleep(150);s=await st();await shot('1-two-right');
  check(s.head.join()==='2,0'&&s.len===3&&s.drag,`${tag}: 오른쪽 두 칸 이동 후 멈춤 → 머리 (2,0), 3칸, 아직 누르는 중`);
  const empty=await p.evaluate(()=>[3,4].every(x=>!document.querySelector(`.lc-cell[data-x="${x}"][data-y="0"]`).classList.contains('body')));check(empty,`${tag}: 맨 오른쪽 두 칸 비어 있음`);
  await glide(c2,c3);s=await st();await shot('2-turn-down');check(s.head.join()==='2,1'&&s.len===4,`${tag}: 손 떼지 않고 아래로 꺾기 → 머리 (2,1), 4칸 (놓기 전 화면 반영)`);
  await up();s=await st();check(s.len===4&&s.head.join()==='2,1',`${tag}: 손을 떼도 추가 직진 없음`);
  const ub=await p.$('.lc-undo');if(cdp){const r=await ub.boundingBox();await down(r.x+r.width/2,r.y+r.height/2);await up()}else await ub.click();await sleep(150);s=await st();await shot('3-undo');
  check(s.head.join()==='2,0'&&s.len===3&&s.undo===0,`${tag}: 강화 되돌리기 1회 → (2,0), 3칸, 되돌리기 0회 (${JSON.stringify([s.head,s.len,s.undo])})`);
  await p.evaluate(()=>__saveRs());await open(EX,{rs:true});s=await st();check(s.head.join()==='2,0'&&s.len===3&&s.undo===0&&s.lives===2,`${tag}: 재접속 뒤에도 (2,0), 3칸, 되돌리기 0회, 도전 2`);
  const ubDis=await p.evaluate(()=>document.querySelector('.lc-undo').disabled);check(ubDis,`${tag}: 되돌리기 소진 → 버튼 꺼짐`);
  if(kind==='pc'&&W===1366){// 구형 저장: (a) 예전 화면 기록 {order, moves(직진 구간 길이)} (b) 예전 방향 명령 {dirs} → 검증 뒤 이어서, 진행·도전 수 유지
   for(const [nm,v,want] of [['구형 좌표 기록',{order:[[0,0],[1,0],[2,0],[3,0],[4,0]],moves:[4],wait:false},'4,0|5'],['구형 방향 명령',{dirs:['right']},'4,0|5'],['손상된 기록',{order:[[0,0],[2,0]]},'0,0|1']]){
    await p.evaluate(v=>{const z=JSON.parse(localStorage.getItem('mg2-real-rs'));z.view=v;localStorage.setItem('mg2-real-rs',JSON.stringify(z))},v);await open(EX,{rs:true});s=await st();
    check(s.head.join()+'|'+s.len===want&&s.lives===2,`${tag}: ${nm} 복원 → ${want} (${s.head}|${s.len}), 도전 수 유지`);await p.evaluate(()=>__saveRs());
    if(nm==='구형 좌표 기록'){const dn=await cell(4,1);const hh=await cell(4,0);await down(hh[0],hh[1]);await glide(hh,dn);await up();s=await st();check(s.head.join()==='4,1'&&s.len===6,`${tag}: 구형 기록 복원 뒤 새 방식(한 칸 끌기)으로 이어 감`);await p.evaluate(()=>{const z=__saveRs()});
     await p.evaluate(()=>{const z=JSON.parse(localStorage.getItem('mg2-real-rs'));z.view={order:[[0,0],[1,0],[2,0],[3,0],[4,0]],moves:[4],wait:false};localStorage.setItem('mg2-real-rs',JSON.stringify(z))})}}}

  /* 2. 빠른 끌기(이벤트 건너뜀)·장애물·멀리 갔다 돌아오기·두 손가락·회전 */
  await open(EX);[hx,hy]=await cell(0,0);const k2=await cell(2,0);await down(hx,hy);await move(k2[0],k2[1],1);s=await st();
  check(s.len===3&&s.head.join()==='2,0',`${tag}: 1열→3열 한 번에 건너뛴 이벤트 → 2·3열까지만 (${s.len}칸), 4·5열 자동 채움 없음`);
  const k21=await cell(2,1),k11=await cell(1,1),far=await cell(0,4);await glide(k2,k21);await glide(k21,k11);s=await st();check(s.head.join()==='2,1'&&s.len===4,`${tag}: 장애물 (1,1) 앞에서 멈춤`);
  await glide(k11,far,8);s=await st();check(s.head.join()==='2,1'&&s.len===4,`${tag}: 손가락이 멀리 있는 동안 우회·순간 이동 없음`);
  const k22=await cell(2,2);await glide(far,k21,8);await glide(k21,k22);s=await st();check(s.head.join()==='2,2'&&s.len===5,`${tag}: 머리 부근으로 돌아와 유효한 방향 → 계속 (${s.head})`);
  await up();
  if(cdp){const a=await cell(2,2),bq=await cell(3,2),o2=await cell(4,0);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a[0],y:a[1],id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a[0],y:a[1],id:1},{x:o2[0],y:o2[1],id:2}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:bq[0],y:bq[1],id:1},{x:o2[0],y:o2[1]+40,id:2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});s=await st();
   check(s.len===6&&s.head.join()==='3,2',`${tag}: 두 손가락 → 첫 손가락만 (${s.len}칸, 머리 ${s.head})`)}
  else{await p.keyboard.down('ArrowRight');for(let i=0;i<5;i++)await p.keyboard.down('ArrowRight');await p.keyboard.up('ArrowRight');s=await st();check(s.len===6&&s.head.join()==='3,2',`${tag}: 방향키 누르고 있기(자동 반복) → 한 칸만 (${s.len}칸)`)}
  {const before=await st();const h=await cell(...before.head);await down(h[0],h[1]);await p.setViewportSize({width:H,height:W});await sleep(300);const nb=await cell(before.head[0],before.head[1]+1);await move(nb[0],nb[1]);await up();
   await p.setViewportSize({width:W,height:H});await sleep(300);s=await st();check(s.len===before.len&&s.lives===2,`${tag}: 끄는 중 화면 회전 → 끌기 종료, 마지막 칸 유지, 강제 초기화 없음 (${before.len}→${s.len})`);
   f=await fits();check(f.board&&f.undo&&f.pad,`${tag}: 회전 뒤 다시 돌아와도 판·버튼 화면 안`)}
  // 머리 옆 칸 탭 = 한 칸 (합성 클릭 중복 없음), 대각선·먼 칸 탭 = 무시
  {const b0=await st();const nb=await cell(b0.head[0],b0.head[1]+1);const diag=await cell(Math.min(4,b0.head[0]+1),Math.min(4,b0.head[1]+1));
   if(cdp){await down(diag[0],diag[1]);await up()}else await p.mouse.click(diag[0],diag[1]);let s1=await st();
   if(cdp){await down(nb[0],nb[1]);await up()}else await p.mouse.click(nb[0],nb[1]);await sleep(120);const s2=await st();
   check(s1.len===b0.len&&s2.len===b0.len+1,`${tag}: 대각선 탭 무시, 머리 옆 칸 탭 = 한 칸 (${b0.len}→${s1.len}→${s2.len})`)}
  if(errs.length)check(false,tag+' 페이지 오류 '+errs.join('|'));

  /* 3. 완주(22칸) 1회 성공 — 손을 떼지 않고 경로 전체를 한 번에 끌기 */
  await open(EX);{const path=await p.evaluate(q=>BP2.MG2P.lcSolve(q.n,q.obs,q.start,200000).first,EX);const pts=[];for(const c of path)pts.push(await cell(...c));
   let n0=0;await p.exposeFunction('__resN'+W+H+kind,()=>{}).catch(()=>{});
   await down(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)await glide(pts[i-1],pts[i],4);await up();await p.waitForFunction(()=>__real.res,null,{timeout:8000}).catch(()=>{});
   const r=await p.evaluate(()=>({res:__real.res&&__real.res.result,ph:__m2.S.phase,n:(__m2.S.log||[]).filter(x=>x.k==='finish'||x.t==='finish').length}));s=await st();
   check(r.res==='success'&&s.len===22,`${tag}: 22칸 완주 한 번에 끌기 → 성공 (${r.res}, ${s.len}칸)`)}

  /* 4. 막힘: 강화(되돌리기 1) → 되돌리기·이번 도전 끝내기 제시 / 필살기(되돌리기 0) → 그 도전 종료, 다시 도전하기, 두 번째 막힘 = 최종 실패 1번 */
  // (0,0)→(4,0)→(4,1)→(3,1)→(3,2)→... 막힘 경로: 오른쪽 끝까지 → 아래 → 왼쪽 2 → (2,1) 에서 위·왼(장애물) 막힘? 정확한 막힘은 계산
  const STUCK=await p.evaluate(q=>{const P=BP2.MG2P,blk=new Set(q.obs.map(c=>c.join(',')));// 짧은 막힘 경로 찾기
    const free=q.n*q.n-blk.size;let best=null;(function dfs(o){if(best&&o.length>=best.length)return;const h=o[o.length-1],body=new Set(o.map(c=>c.join(',')));const nx=['up','down','left','right'].map(d=>P.lcStep(q.n,blk,body,h,d)).filter(Boolean);
     if(!nx.length){if(o.length<free)best=o.map(c=>c.slice());return}if(o.length>9)return;nx.forEach(c=>dfs(o.concat([c])))})([q.start]);return best},EX);
  note(tag+' 막힘 경로',STUCK);
  const drawPath=async pa=>{const pts=[];for(const c of pa)pts.push(await cell(...c));await down(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)await glide(pts[i-1],pts[i],4);await up();await sleep(150)};
  await open(EX);await drawPath(STUCK);s=await st();check(s.ph==='play'&&s.lives===2&&s.endBtn&&s.undo===1,`${tag}: 강화 막힘 → 실패 확정 안 함, 되돌리기·이번 도전 끝내기 제시`);
  await p.click('.lc-end').catch(async()=>{});s=await st();check(s.ph==='wait'&&s.lives===1,`${tag}: 이번 도전 끝내기 → 도전 1회 차감 한 번, 다시 도전하기 대기 (${s.ph}, ${s.lives})`);
  await p.click('.m2-retry');await sleep(200);s=await st();check(s.ph==='play'&&s.len===1&&s.undo===1,`${tag}: 다시 도전하기 → 같은 판 새 도전 (되돌리기 다시 1)`);
  await open(EX,{tier:'ult'});await drawPath(STUCK);s=await st();check(s.ph==='wait'&&s.lives===1&&!s.endBtn,`${tag}: 필살기(되돌리기 0) 막힘 → 그 도전 종료 (${s.ph})`);
  await sleep(1200);s=await st();check(s.ph==='wait'&&s.len===STUCK.length,`${tag}: 자동 초기화(900ms) 없음 — 다시 도전하기를 기다림`);
  await p.click('.m2-retry');await sleep(200);await drawPath(STUCK);await p.waitForFunction(()=>__real.res,null,{timeout:5000}).catch(()=>{});
  {const r=await p.evaluate(()=>({res:__m2.S.result,fin:(__m2.S.log||[]).filter(x=>(x.k||x.t||x.e)==='finish').length}));s=await st();check(r.res==='fail'&&s.lives===0,`${tag}: 두 번째 막힘 → 최종 실패 (${r.res}, 도전 ${s.lives})`)}

  /* 5. 3×3(6세 보조)·8×8(10세 필살기) 실제 조작 완주 + 6세 이웃 칸 미리보기 */
  for(const [age,tier] of [[6,'sub'],[10,'ult']]){await open(null,{age,tier,seed:3});f=await fits();
   const pv=await p.evaluate(()=>{const h=__m2.view.head;return [...document.querySelectorAll('.lc-cell.pv')].every(e=>Math.abs(+e.dataset.x-h[0])+Math.abs(+e.dataset.y-h[1])===1)&&document.querySelectorAll('.lc-cell.pv').length>0});
   if(age===6)check(pv,`${tag}: 6세 미리보기 = 머리 바로 옆 갈 수 있는 칸만`);
   const pa=await p.evaluate(()=>BP2.MG2P.lcToPath(__m2.problem.q,__m2.problem.a));await drawPath(pa);await p.waitForFunction(()=>__real.res,null,{timeout:8000}).catch(()=>{});
   const r=await p.evaluate(()=>__real.res&&__real.res.result);check(r==='success'&&f.board&&f.pad,`${tag}: ${age}세 ${tier} ${pa.length}칸 판 끌어서 완주 (칸 ${f.cell}px, 판·버튼 화면 안) → ${r}`)}
  await ctx.close()}
 }catch(e){check(false,'예외 '+String(e.stack).split('\n').slice(0,3).join(' | '))}
 finally{await b.close();srv.kill()}
 const o=arg('--out');if(o)fs.writeFileSync(o,JSON.stringify(LOG,null,1));done('rpg2-lc-move')})();
