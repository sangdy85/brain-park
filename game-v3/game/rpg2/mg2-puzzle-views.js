/* 두뇌 RPG (Phase 27.5-2) · 퍼즐 5종 화면 (공통 화면 rpg2/mg2-ui.js 의 게임 영역 안에 그린다)
   - 규칙·판정은 rpg2/mg2-puzzles.js. 여기서는 보여 주고 입력만 받는다.
   - 입력·타이머는 모두 ctx.scope(게임 자원)에 등록 → 결과가 정해지는 순간 함께 정리된다.
   - 그림은 직접 만든 SVG·CSS (외부 그림 없음).
   - Phase 27.7: 각 화면은 ctx.track 으로 진행 상태(고른 답·놓은 블록·그린 선 …)를 내주고, ctx.restore 가 있으면 그 상태로 시작한다. */
(function(root){
'use strict';
const BP2=root.BP2,M=BP2.MG2,PZ=BP2.MG2P;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL={red:'#e5484d',blue:'#1d8fef',green:'#16a463',yellow:'#f5b900',purple:'#7b5cff',orange:'#ff7a2f',teal:'#12a5a0'};
const PATH={circle:'M50 14a36 36 0 1 0 .1 0z',square:'M18 18h64v64H18z',triangle:'M50 12L88 84H12z',star:'M50 8l11 27 29 2-22 19 7 29-25-16-25 16 7-29L10 37l29-2z',
 heart:'M50 86C12 60 10 34 28 24c12-7 20 0 22 8 2-8 10-15 22-8 18 10 16 36-22 62z',diamond:'M50 8l36 42-36 42-36-42z',arrow:'M50 8L86 50H64v42H36V50H14z',hexagon:'M30 14h40l20 36-20 36H30L10 50z'};
const SHAPE_N={circle:'동그라미',square:'네모',triangle:'세모',star:'별',heart:'하트',diamond:'마름모',arrow:'화살표',hexagon:'육각형'};
const COL_N={red:'빨강',blue:'파랑',green:'초록',yellow:'노랑',purple:'보라',orange:'주황',teal:'청록'};
function shapeSvg(s,c,z,r,px){const sc=[.55,.75,.95][(z||2)-1]||.75,o=50-50*sc;
 return `<svg viewBox="0 0 100 100" width="${px||48}" height="${px||48}" aria-hidden="true"><g transform="translate(${o} ${o}) scale(${sc}) rotate(${(r||0)*90} 50 50)"><path d="${PATH[s]||PATH.circle}" fill="${COL[c]||c||'#888'}" stroke="#2b2140" stroke-width="${6/sc}" stroke-linejoin="round"/></g></svg>`}
const tokHtml=(t,px)=>t.n!=null?`<b class="pz-num jua">${t.n}</b>`:shapeSvg(t.s,t.c,t.z,t.r,px);
const tokLabel=t=>t.n!=null?String(t.n):`${COL_N[t.c]||''} ${SHAPE_N[t.s]||''}${t.z!==2?(t.z===1?' 작은':' 큰'):''}${t.s==='arrow'?' '+['위','오른쪽','아래','왼쪽'][t.r||0]:''}`;
const fit=(ctx,cols,max,min)=>{const w=Math.max(220,ctx.area.clientWidth-24),h=Math.max(220,ctx.area.clientHeight-150);return Math.max(min||30,Math.min(max||64,Math.floor(Math.min(w/cols,h/cols))))};

/* =================== 패턴 맞추기 =================== */
function viewPattern(ctx){const p=ctx.problem,q=p.q,S=ctx.S,sel=new Array(q.blanks.length).fill(null);let cur=0,msg='';
 const rs=ctx.restore;if(rs&&Array.isArray(rs.sel)&&rs.sel.length===sel.length){rs.sel.forEach((v,i)=>{sel[i]=Number.isInteger(v)&&v>=0&&v<q.opts.length?v:null});cur=Math.max(0,Math.min(sel.length-1,rs.cur|0))}
 ctx.track(()=>({sel:sel.slice(),cur}));
 function draw(){const px=Math.min(56,Math.max(34,Math.floor((ctx.area.clientWidth-30)/Math.min(q.len,6))-8));
  ctx.area.innerHTML=`<div class="pz pz-pat"><p class="pz-ask jua">빈칸에 들어갈 것을 골라요${q.blanks.length>1?` (빈칸 ${q.blanks.length}개)`:''}</p>
   <div class="pz-seq" role="list">${q.seq.map((t,i)=>{const j=q.blanks.indexOf(i);if(j<0)return `<span class="pz-cell" role="listitem">${tokHtml(t,px)}</span>`;
    const v=sel[j]==null?null:q.opts[sel[j]];return `<button class="pz-cell blank${j===cur?' cur':''}${v?' on':''}" data-b="${j}" aria-label="빈칸 ${j+1}${v?': '+esc(tokLabel(v)):''}">${v?tokHtml(v,px):'<b class="jua">?</b>'}</button>`}).join('')}</div>
   <div class="pz-opts">${q.opts.map((o,i)=>`<button class="pz-opt" data-o="${i}" aria-label="${esc(tokLabel(o))}">${tokHtml(o,px)}</button>`).join('')}</div>
   <p class="pz-msg" aria-live="polite">${esc(msg)}</p></div>`;
  ctx.setSubmit(sel.every(x=>x!=null))}
 ctx.scope.on(ctx.area,'click',e=>{if(S.phase!=='play')return;const b=e.target.closest('[data-b]');if(b){cur=+b.dataset.b;draw();return}
  const o=e.target.closest('[data-o]');if(!o)return;sel[cur]=+o.dataset.o;ctx.sfx('flip');
  const next=sel.findIndex((x,j)=>x==null&&j!==cur);if(next>=0)cur=next;msg='';draw()});
 ctx.onSubmit(()=>{const resp=sel.map(i=>PZ.tk(q.opts[i]));const ok=M.implOf(p.game).check(p,resp);const r=S.submit(ok);ctx.hud();
  if(r==='ok'){msg=`아쉬워요! 한 번 더 할 수 있어요 (기회 ${S.attempts})`;ctx.sfx('bad');draw()}else if(ok)ctx.sfx('ok')});
 ctx.onEnd=res=>{if(res==='success')return;q.blanks.forEach((b,j)=>{const el=ctx.area.querySelector(`[data-b="${j}"]`);if(el){const t=q.opts.find(o=>PZ.tk(o)===p.a[j]);el.innerHTML=t?tokHtml(t,40):'';el.classList.add('ans')}})};
 draw()}

/* =================== 저울 맞추기 =================== */
function viewBalance(ctx){const p=ctx.problem,q=p.q,S=ctx.S,sel=[];
 const rs=ctx.restore;if(rs&&Array.isArray(rs.sel))rs.sel.forEach(i=>{if(Number.isInteger(i)&&i>=0&&i<q.weights.length&&!sel.includes(i))sel.push(i)});
 ctx.track(()=>({sel:sel.slice()}));
 ctx.area.innerHTML=`<div class="pz pz-bal"><div class="r2-scale"><div class="r2-beam"><span class="pan l"><b class="jua">${q.target}</b><small>목표 무게</small></span><span class="pan r"><span class="r2-onpan"></span></span></div><div class="r2-post"></div></div>
  <p class="pz-hint">저울이 똑바로 서면 성공! 올린 무게추를 다시 누르면 내려요.</p>
  <div class="r2-ws pz-ws">${q.weights.map((w,i)=>`<button class="r2-w" data-i="${i}" aria-pressed="false">${w}</button>`).join('')}</div></div>`;
 const beam=ctx.area.querySelector('.r2-beam'),onpan=ctx.area.querySelector('.r2-onpan');
 function draw(){const sum=sel.reduce((a,i)=>a+q.weights[i],0),d=q.target-sum,tilt=d===0?0:Math.sign(d)*Math.min(14,4+Math.abs(d)/Math.max(1,q.target)*24);
  beam.style.transform=`rotate(${-tilt}deg)`;beam.dataset.tilt=String(Math.sign(-tilt));
  onpan.innerHTML=sel.length?sel.map(i=>`<button class="r2-pw" data-i="${i}" aria-label="${q.weights[i]} 내리기">${q.weights[i]}</button>`).join(''):'<small>무게추를 올려요</small>';
  ctx.area.querySelectorAll('.r2-w').forEach(b=>{const on=sel.includes(+b.dataset.i);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))})}
 ctx.scope.on(ctx.area,'click',e=>{if(S.phase!=='play')return;const b=e.target.closest('.r2-w,.r2-pw');if(!b)return;const i=+b.dataset.i,k=sel.indexOf(i);
  if(k>=0)sel.splice(k,1);else if(!b.classList.contains('r2-pw'))sel.push(i);ctx.sfx('flip');draw();
  if(M.implOf(p.game).check(p,sel.slice())){ctx.sfx('ok');S.succeed('balanced')}});
 draw()}

/* =================== Longcat =================== */
function viewLongcat(ctx){const p=ctx.problem,q=p.q,S=ctx.S,n=q.n,block=new Set(q.obs.map(c=>PZ.K(...c)));let body,order,head,wait=false,msg='',locked=false;
 /* 2026-12-15 롱캣 이동 수정: 한 칸씩 이동. 머리에서 시작한 끌기는 pointermove 중 바로 반영(이웃 칸 안쪽에 확실히 들어갔을 때만),
    머리 옆 칸 누르기·방향 버튼·방향키 = 한 칸. 되돌리기 = 같은 방향 연속 구간 하나. 막혀도 되돌리기가 남으면 실패 확정 안 함 */
 const free=n*n-block.size;
 const reset=()=>{body=new Set([PZ.K(...q.start)]);order=[q.start.slice()];head=q.start.slice();locked=false};reset();
 // 복구: 새 기록(좌표 순서, rv 2) 또는 구형 기록(직진 규칙 좌표 순서 / 방향 명령) → 공통 검증기로 확인한 뒤 이어서. 검증 실패면 시작 칸부터
 const rs=ctx.restore;
 if(rs){let path=null;if(Array.isArray(rs.order)&&rs.order.length)path=rs.order;else if(Array.isArray(rs.dirs)&&rs.dirs.length)path=PZ.lcLegacyPath(q,rs.dirs);
  if(path){const v=PZ.lcReplay(q,path);if(v.ok){order=v.order;body=v.body;head=v.head.slice()}}}
 ctx.track(()=>({rv:PZ.LC.rv,order:order.map(c=>c.slice()),wait}));
 const doReset=()=>{wait=false;reset();msg='';drag=null;draw()};
 const stuck=()=>PZ.lcStuck(n,block,body,head);
 const testLog2=(k,v)=>{if(root.__R2TEST&&root.__m2&&Array.isArray(root.__m2.log))root.__m2.log.push(Object.assign({k},v))};
 const segs=()=>PZ.lcSegments(order);
 function undo(){if(S.phase!=='play'||wait||locked||order.length<2)return false;if(!S.useUndo()){msg='되돌리기를 모두 썼어요.';draw();return false}
  endDrag();const k=segs().pop();for(let i=0;i<k;i++){const c=order.pop();body.delete(PZ.K(...c))}head=order[order.length-1].slice();ctx.sfx('flip');msg='';ctx.hud();draw();return true}
 /* 이번 도전 끝내기: 막혔을 때만 (되돌리기가 남은 경우). 결과는 한 번만 반영 */
 function endTry(){if(S.phase!=='play'||wait||locked||!stuck())return false;endDrag();return loseTry()}
 function loseTry(){locked=true;const r=S.answerWrong();ctx.hud();testLog2('stuck',{r,lives:S.lives});
  if(r==='wait'){msg='막혔어요. 다시 도전하기를 눌러 같은 판을 처음부터 해요.';draw()}
  else if(r==='ok'&&S.phase==='play'){wait=true;msg=`막혔어요! 처음 자리에서 한 번 더 (남은 도전 ${S.lives})`;draw();ctx.after('reset',ctx.fast?30:900,()=>{S.resetUndo();doReset()})}
  else draw();return true}
 ctx.onRetry=()=>{S.resetUndo();doReset();ctx.hud()};
 ctx.area.dataset.drag='1';
 ctx.area.innerHTML=`<div class="pz pz-lc"><p class="pz-ask jua">모든 빈칸을 채워요</p><div class="lc-main"><div class="pz-board lc" style="--n:${n}" aria-label="롱캣 판: 고양이 머리를 끌거나 방향키로 한 칸씩"></div>
  <div class="lc-side"><p class="pz-msg" aria-live="polite"></p><p class="lc-stat"><span class="lc-prog"></span> · <span>↶ 남은 되돌리기 <b class="lc-un"></b></span> · <span>남은 도전 <b class="lc-lv"></b></span></p>
  <div class="lc-ctl"><div class="r2-dpad pz-dpad lc-pad"><button data-d="up" aria-label="위">▲</button><button data-d="left" aria-label="왼쪽">◀</button><button data-d="down" aria-label="아래">▼</button><button data-d="right" aria-label="오른쪽">▶</button></div>
  <div class="lc-tools"><button class="go alt lc-undo" data-a2="undo">↶ 되돌리기</button><button class="go alt lc-end" data-a2="end" hidden>이번 도전 끝내기</button></div></div></div></div></div>`;
 const board=ctx.area.querySelector('.pz-board');let cs=48;
 /* 칸 크기: 게임 영역 너비·높이에서 실제 HUD·조작부·여백·칸 간격을 빼고 남은 공간에 정사각형 판을 최대로. 작은 가로 화면은 조작부를 옆으로(CSS) */
 function size(){const A=ctx.area,main=A.querySelector('.lc-main'),side=A.querySelector('.lc-side'),ask=A.querySelector('.pz-ask');const land=root.innerWidth>root.innerHeight&&root.innerHeight<560;main.classList.toggle('side',land);
  const pad=12+8,gap=3*(n-1);const W=A.clientWidth-(land?side.offsetWidth+16:0)-pad-gap-8,H=A.clientHeight-(ask?ask.offsetHeight+6:0)-(land?0:side.offsetHeight+10)-pad-gap-8;
  cs=Math.max(22,Math.min(72,Math.floor(Math.min(W,H)/n)));board.style.setProperty('--c',cs+'px')}
 function draw(){const idx=new Set(order.map(c=>PZ.K(...c)));let pv=new Set();
  if(q.preview&&!wait&&!locked&&S.phase==='play')['up','down','left','right'].forEach(d=>{const c=PZ.lcStep(n,block,body,head,d);if(c)pv.add(PZ.K(...c))});   // 6세: 머리 바로 옆 갈 수 있는 칸만
  /* 칸 요소는 한 번만 만들고 클래스만 바꾼다 — 끄는 중 손가락 아래 요소가 사라지면 터치 끝·다음 탭이 사라지는 브라우저가 있다 */
  if(board.children.length!==n*n){let h='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)h+=`<span class="lc-cell" data-x="${x}" data-y="${y}"></span>`;board.innerHTML=h}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=PZ.K(x,y);const isHead=head[0]===x&&head[1]===y,el=board.children[y*n+x];
   const cls=`lc-cell${block.has(k)?' tree':''}${idx.has(k)?' body':''}${isHead?' head':''}${x===q.start[0]&&y===q.start[1]?' start':''}${pv.has(k)?' pv':''}`;if(el.className!==cls)el.className=cls;const tx=block.has(k)?'🌳':isHead?'🐱':'';if(el.textContent!==tx)el.textContent=tx}const A=ctx.area;A.querySelector('.pz-msg').textContent=msg||'고양이 머리를 끌어서 길을 만들어요';A.querySelector('.lc-prog').textContent=`채운 칸 ${body.size} / ${free}`;
  A.querySelector('.lc-un').textContent=S.undoLeft!=null?S.undoLeft:0;A.querySelector('.lc-lv').textContent=S.lives!=null?S.lives:'';
  const ub=A.querySelector('.lc-undo'),eb=A.querySelector('.lc-end');const live=S.phase==='play'&&!wait&&!locked;
  ub.disabled=!live||order.length<2||!(S.undoLeft>0);const st=live&&stuck()&&body.size<free;eb.hidden=!(st&&S.undoLeft>0&&order.length>1);eb.disabled=!st;
  A.querySelectorAll('[data-d]').forEach(b=>b.disabled=!live)}
 /* 한 칸 이동 (모든 입력 공통). 거부된 입력은 기회·되돌리기를 줄이지 않는다 */
 function step(d){if(S.phase!=='play'||wait||locked)return false;const c=PZ.lcStep(n,block,body,head,d);if(!c){board.classList.remove('nope');void board.offsetWidth;board.classList.add('nope');return false}
  body.add(PZ.K(...c));order.push(c);head=c;ctx.sfx('flip');msg='';
  if(body.size===free){locked=true;endDrag();draw();ctx.sfx('ok');S.succeed('filled');return true}   // 다 채우면 막힌 칸이어도 성공 우선, 한 번만
  if(stuck()){ctx.sfx('bad');endDrag();
   if(S.undoLeft>0){msg=`막혔어요! ↶ 되돌리기(남은 ${S.undoLeft}) 또는 이번 도전 끝내기`;draw();return true}
   draw();loseTry();return true}
  draw();return true}
 const dirTo=c=>PZ.lcDirOf(head,c);
 /* ---- 끌기: 포인터 하나만 추적. 캡처는 다시 그려도 남는 판(board) 요소에 ---- */
 let drag=null,tap=null;
 const geo=()=>{const r=board.getBoundingClientRect(),f=board.querySelector('.lc-cell');const fr=f?f.getBoundingClientRect():null;return {r,x0:fr?fr.left:r.left+6,y0:fr?fr.top:r.top+6,pitch:cs+3}};
 // 확실히 들어간 칸: 칸 가장자리 22%(떨림 구간)를 뺀 안쪽에 있을 때만 그 칸. 아니면 null
 const clearCell=(g,x,y)=>{const fx=(x-g.x0)/g.pitch,fy=(y-g.y0)/g.pitch,cx=Math.floor(fx),cy=Math.floor(fy);if(cx<0||cy<0||cx>=n||cy>=n)return null;
  const ux=(fx-cx)*g.pitch/cs,uy=(fy-cy)*g.pitch/cs;if(ux<.22||ux>.78||uy<.22||uy>.78)return null;return [cx,cy]};
 const rawCell=(g,x,y)=>{const cx=Math.floor((x-g.x0)/g.pitch),cy=Math.floor((y-g.y0)/g.pitch);return cx>=0&&cy>=0&&cx<n&&cy<n?[cx,cy]:null};
 function endDrag(){if(drag){try{board.releasePointerCapture(drag.id)}catch(_){}}drag=null;tap=null}
 // 직전 좌표 → 지금 좌표 사이를 칸 1/5 간격으로 따라가며 실제로 지나간 칸만 순서대로 반영. 머리의 이웃 빈칸이 아니면 거기서 멈추고 다음 입력을 기다린다
 function follow(x,y){const g=geo(),dx=x-drag.x,dy=y-drag.y,N=Math.max(1,Math.ceil(Math.hypot(dx,dy)/(cs/5)));
  for(let i=1;i<=N;i++){const c=clearCell(g,drag.x+dx*i/N,drag.y+dy*i/N);if(!c)continue;const k=PZ.K(...c);if(k===PZ.K(...head))continue;
   const d=dirTo(c);if(!d)break;              // 대각선·멀리 = 불분명 → 기다림 (임의 ㄱ자 경로 만들지 않음)
   if(!step(d)||!drag)break}                  // 장애물·몸·외곽에서 멈춤 (우회·순간 이동 없음), 성공·막힘이면 끌기 끝
  if(drag){drag.x=x;drag.y=y}}
 ctx.scope.on(board,'pointerdown',e=>{if(S.phase!=='play'||wait||locked)return;if(drag||tap){return}   // 두 번째 손가락 무시
  const g=geo(),c=rawCell(g,e.clientX,e.clientY);if(!c)return;e.preventDefault();
  if(c[0]===head[0]&&c[1]===head[1]){drag={id:e.pointerId,x:e.clientX,y:e.clientY};try{board.setPointerCapture(e.pointerId)}catch(_){}}
  else if(dirTo(c))tap={id:e.pointerId,c}});   // 머리 옆 칸 누르기 = 놓을 때 한 칸
 ctx.scope.on(board,'pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;e.preventDefault();follow(e.clientX,e.clientY)});
 ctx.scope.on(board,'pointerup',e=>{if(tap&&e.pointerId===tap.id){const t=tap;tap=null;const g=geo(),c=rawCell(g,e.clientX,e.clientY);if(c&&c[0]===t.c[0]&&c[1]===t.c[1]){const d=dirTo(c);if(d)step(d)}return}
  if(drag&&e.pointerId===drag.id)endDrag()});   // 손을 떼면 끝 — 추가 직진 없음
 ['pointercancel','lostpointercapture'].forEach(ev=>ctx.scope.on(board,ev,e=>{if((drag&&e.pointerId===drag.id)||(tap&&e.pointerId===tap.id))endDrag()}));
 ctx.scope.on(board,'click',e=>{e.preventDefault();e.stopPropagation()});   // 포인터 뒤 합성 클릭으로 중복 이동하지 않게
 ctx.scope.on(root,'blur',endDrag);ctx.scope.on(document,'visibilitychange',()=>{if(document.hidden)endDrag()});
 ctx.scope.on(root,'resize',()=>{endDrag();size();draw()});ctx.scope.on(root,'orientationchange',()=>{endDrag();size();draw()});
 if(ctx.pauseHooks)ctx.pauseHooks.push(pz=>{if(pz)endDrag()});   // 도움말·일시정지
 /* 버튼: 누른 손을 뗄 때(pointerup) 바로 한 번. 뒤따르는 합성 click 은 무시 (끌기 직후 빠른 탭에서 click 이 오지 않는 브라우저 대비, 중복 이동 방지). 키보드 Enter·Space 는 click 으로 */
 let pd=null,lastAct=0;const act=t=>{const b=t.closest('[data-d]');if(b){step(b.dataset.d);return}const a=t.closest('[data-a2]');if(!a)return;if(a.dataset.a2==='undo')undo();else if(a.dataset.a2==='end')endTry()};
 const btnOf=e=>e.target&&e.target.closest&&e.target.closest('.pz-lc [data-d],.pz-lc [data-a2]');
 ctx.scope.on(ctx.area,'pointerdown',e=>{const b=btnOf(e);pd=b&&!b.disabled?{b,id:e.pointerId}:null});
 ctx.scope.on(ctx.area,'pointerup',e=>{const b=btnOf(e);if(pd&&b===pd.b&&e.pointerId===pd.id&&!b.disabled){lastAct=performance.now();act(b)}pd=null});
 ctx.scope.on(ctx.area,'pointercancel',()=>{pd=null});
 ctx.scope.on(ctx.area,'click',e=>{const b=btnOf(e);if(!b)return;if(e.detail>0&&performance.now()-lastAct<800)return;act(b)});
 ctx.scope.on(document,'keydown',e=>{const d={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[e.key];
  if(d){e.preventDefault();if(e.repeat)return;step(d)}else if((e.key==='z'||e.key==='Z'||e.key==='Backspace')&&!e.repeat&&!(e.target&&e.target.closest&&e.target.closest('input,textarea'))){e.preventDefault();undo()}});
 ctx.onEnd=()=>{wait=true;endDrag();draw()};
 ctx.test={step,undo,endTry,get order(){return order.map(c=>c.slice())},get head(){return head.slice()},get segs(){return segs()},stuck,cellPx:()=>cs,board,get dragging(){return !!drag}};
 size();draw();requestAnimationFrame(()=>{size();draw()});
 if(rs&&rs.wait&&S.phase==='play'){const l=ctx.restoreLeft('reset');wait=true;msg=`막혔어요! 처음 자리에서 한 번 더 (남은 도전 ${S.lives})`;draw();ctx.after('reset',l!=null?l:0,()=>{S.resetUndo();doReset()})}}

/* =================== 선 잇기 =================== */
function viewConnect(ctx){const p=ctx.problem,q=p.q,S=ctx.S,n=q.n;let paths=q.pairs.map(()=>[]),drag=null,snap=null;
 const rs=ctx.restore;if(rs&&Array.isArray(rs.paths)&&rs.paths.length===paths.length)paths=rs.paths.map(pa=>Array.isArray(pa)?pa.map(c=>[c[0],c[1]]):[]);
 ctx.track(()=>({paths:(drag||(kb&&kb.draw!=null))&&snap?snap.map(pa=>pa.map(c=>c.slice())):paths.map(pa=>pa.map(c=>c.slice()))}));   // 끄는 중이면 끌기 전 선 (손을 뗀 상태로 복구)
 // 키보드 (Phase 27.5-3): 판에 포커스 → 방향키로 칸 이동, Enter/Space 로 점에서 그리기 시작·끝내기, 그리는 중 방향키로 선 늘이기, Esc 취소, 선 위에서 Enter/Delete = 그 선 지우기
 let kb=null;
 const endAt=new Map();q.pairs.forEach((pr,i)=>{endAt.set(PZ.K(...pr.a),i);endAt.set(PZ.K(...pr.b),i)});
 ctx.area.dataset.drag='1';
 ctx.area.innerHTML=`<div class="pz pz-cn"><p class="pz-ask jua">같은 색·모양끼리 이어요${q.fill?' · 빈칸도 모두 채워요':''}</p><div class="pz-board cn"></div>
  <div class="pz-tools"><button class="go alt pz-reset" data-a2="reset">↺ 처음부터 <small>(도전 1회)</small></button></div><p class="pz-msg" aria-live="polite"></p></div>`;
 const board=ctx.area.querySelector('.pz-board');let cs=48;ctx.onRetry=()=>{paths=q.pairs.map(()=>[]);kb&&(kb.draw=null);draw();ctx.hud()};board.tabIndex=0;board.setAttribute('aria-label','선 잇기 판: 방향키로 움직이고 Enter로 그리기');
 const ownerOf=k=>{for(let i=0;i<paths.length;i++)if(paths[i].some(c=>PZ.K(...c)===k))return i;return -1};
 let sized=false;ctx.scope.on(root,'resize',()=>{sized=false;if(!drag)draw()});
 function draw(){if(!sized){cs=fit(ctx,n,64,40);sized=true}const W=n*cs;let g='';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)g+=`<rect x="${x*cs+1.5}" y="${y*cs+1.5}" width="${cs-3}" height="${cs-3}" rx="8" fill="#fffaf0" stroke="#d9cfb8" stroke-width="2"/>`;
  paths.forEach((pa,i)=>{if(pa.length<2)return;const c=COL[q.pairs[i].c];g+=`<polyline points="${pa.map(([x,y])=>`${x*cs+cs/2},${y*cs+cs/2}`).join(' ')}" fill="none" stroke="${c}" stroke-width="${cs*.36}" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`});
  // 끝점 힌트(등급 설정): 그리는 중인 선의 짝 끝점을 고리로 표시
  const hi=q.hint?(drag?drag.i:kb&&kb.draw!=null?kb.draw:null):null;
  q.pairs.forEach((pr,i)=>[pr.a,pr.b].forEach(([x,y])=>{const s=cs*.8;if(hi===i)g+=`<circle class="cn-hint" cx="${x*cs+cs/2}" cy="${y*cs+cs/2}" r="${cs*.46}" fill="none" stroke="${COL[pr.c]}" stroke-width="4"/>`;g+=`<g transform="translate(${x*cs+(cs-s)/2} ${y*cs+(cs-s)/2})">${shapeSvg(pr.m,pr.c,3,0,s)}</g>`}));
  if(kb)g+=`<rect class="cn-kb${kb.draw!=null?' on':''}" x="${kb.x*cs+3}" y="${kb.y*cs+3}" width="${cs-6}" height="${cs-6}" rx="9" fill="none" stroke="#1d8fef" stroke-width="4" stroke-dasharray="${kb.draw!=null?'0':'6 4'}"/>`;
  board.innerHTML=`<svg viewBox="0 0 ${W} ${W}" width="${W}" height="${W}" class="cn-svg" role="img" aria-label="선 잇기 판">${g}</svg>`;
  const st=PZ.connectState(q,paths);ctx.area.querySelector('.pz-msg').textContent=`연결 ${st.done} / ${q.pairs.length}${q.fill?` · 채운 칸 ${st.filled} / ${n*n}`:''}`;
  const rb=ctx.area.querySelector('.pz-reset');if(rb)rb.disabled=S.phase!=='play'||!(S.lives>1)||paths.every(pa=>pa.length===0)}
 const cellAt=e=>{const r=board.querySelector('svg').getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/(r.width/n)),y=Math.floor((e.clientY-r.top)/(r.height/n));return x>=0&&y>=0&&x<n&&y<n?[x,y]:null};
 // 한 칸 진행: 뒤로 가면 지우고, 빈칸이면 늘리고, 다른 선·다른 점이면 막힘
 function step(i,c){const pa=paths[i],k=PZ.K(...c),tail=pa[pa.length-1];if(!tail)return false;
  if(Math.abs(c[0]-tail[0])+Math.abs(c[1]-tail[1])!==1)return false;
  const at=pa.findIndex(x=>PZ.K(...x)===k);if(at>=0){pa.length=at+1;return true}
  const end=PZ.K(...pa[0])===PZ.K(...q.pairs[i].a)?q.pairs[i].b:q.pairs[i].a;
  if(pa.length>1&&(PZ.K(...tail)===PZ.K(...end)))return false;                // 이미 끝점에 닿음
  if(endAt.has(k)&&endAt.get(k)!==i)return false;if(ownerOf(k)>=0)return false;if(endAt.has(k)&&k!==PZ.K(...end))return false;
  pa.push(c);return true}
 function toward(i,c){let g=0;while(g++<2*n){const pa=paths[i],t=pa[pa.length-1];if(t[0]===c[0]&&t[1]===c[1])return;
   const back=pa.length>1&&pa.findIndex(x=>x[0]===c[0]&&x[1]===c[1]);if(back>=0&&back!==false){pa.length=back+1;return}
   const dx=Math.sign(c[0]-t[0]),dy=Math.sign(c[1]-t[1]);const tries=Math.abs(c[0]-t[0])>=Math.abs(c[1]-t[1])?[[dx,0],[0,dy]]:[[0,dy],[dx,0]];
   let moved=false;for(const [ax,ay] of tries){if(!ax&&!ay)continue;if(step(i,[t[0]+ax,t[1]+ay])){moved=true;break}}if(!moved)return}}
 ctx.scope.on(board,'pointerdown',e=>{if(S.phase!=='play')return;const c=cellAt(e);if(!c)return;const k=PZ.K(...c);e.preventDefault();
  snap=paths.map(pa=>pa.map(x=>x.slice()));let i;
  if(endAt.has(k)){i=endAt.get(k);paths[i]=[c]}                                  // 점에서 시작: 그 쌍 새로 그리기
  else{i=ownerOf(k);if(i<0){snap=null;return}const at=paths[i].findIndex(x=>PZ.K(...x)===k);paths[i].length=at+1}   // 선 중간에서 이어 그리기
  drag={i,id:e.pointerId,moved:false,start:k};try{board.setPointerCapture(e.pointerId)}catch(_){}draw()});
 ctx.scope.on(board,'pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const c=cellAt(e);if(!c)return;if(PZ.K(...c)!==drag.start)drag.moved=true;toward(drag.i,c);draw()});
 const finish=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;const c=cellAt(e);if(c&&PZ.K(...c)!==d.start){d.moved=true;toward(d.i,c)}   // 놓는 순간 위치까지 반영
  // 선 위를 누르기만 하면(끝점 아님) 그 선 지우기
  if(!d.moved&&!endAt.has(d.start)){paths[d.i]=[]}
  if(paths[d.i].length===1&&!d.moved&&endAt.has(d.start))paths[d.i]=[];
  snap=null;draw();ctx.sfx('flip');if(M.implOf(p.game).check(p,paths.map(x=>x.slice()))){ctx.sfx('ok');S.succeed('connected')}};
 ctx.scope.on(board,'pointerup',finish);
 ctx.scope.on(board,'pointercancel',e=>{if(!drag||e.pointerId!==drag.id)return;drag=null;if(snap)paths=snap;snap=null;draw()});   // 취소: 끌기 전으로
 // Phase 27.5-6: 앱 전환·창 이탈 때도 끌기 취소 (끌기 전으로)
 const dropAll=()=>{if(!drag)return;drag=null;if(snap)paths=snap;snap=null;draw()};ctx.scope.on(root,'blur',dropAll);ctx.scope.on(document,'visibilitychange',()=>{if(document.hidden)dropAll()});
 ctx.scope.on(ctx.area,'click',e=>{if(e.target.closest('[data-a2="reset"]')&&S.phase==='play'){if(!S.spendLife('reset'))return;ctx.sfx('bad');paths=q.pairs.map(()=>[]);kb&&(kb.draw=null);ctx.hud();draw()}});
 const done=()=>{if(M.implOf(p.game).check(p,paths.map(x=>x.slice()))){ctx.sfx('ok');S.succeed('connected')}};
 ctx.scope.on(board,'focus',()=>{if(!kb){kb={x:q.pairs[0].a[0],y:q.pairs[0].a[1],draw:null,snap:null};draw()}});
 ctx.scope.on(board,'keydown',e=>{if(S.phase!=='play'||!kb)return;const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(d){e.preventDefault();const c=[kb.x+d[0],kb.y+d[1]];if(c[0]<0||c[1]<0||c[0]>=n||c[1]>=n)return;
   if(kb.draw!=null){if(step(kb.draw,c)){const t=paths[kb.draw][paths[kb.draw].length-1];kb.x=t[0];kb.y=t[1];ctx.sfx('flip')}}else{kb.x=c[0];kb.y=c[1]}draw();return}
  const k=PZ.K(kb.x,kb.y);
  if(e.key==='Enter'||e.key===' '){e.preventDefault();
   if(kb.draw!=null){kb.draw=null;kb.snap=null;draw();done();return}
   if(endAt.has(k)){const i=endAt.get(k);kb.snap=paths.map(pa=>pa.map(x=>x.slice()));paths[i]=[[kb.x,kb.y]];kb.draw=i;kb.from=[kb.x,kb.y];draw();return}
   const i=ownerOf(k);if(i>=0){paths[i]=[];draw()}return}
  if(e.key==='Escape'&&kb.draw!=null){e.preventDefault();if(kb.snap)paths=kb.snap;if(kb.from){kb.x=kb.from[0];kb.y=kb.from[1]}kb.draw=null;kb.snap=null;draw();return}   // 취소: 선과 커서 모두 시작 점으로
  if((e.key==='Delete'||e.key==='Backspace')&&kb.draw==null){const i=ownerOf(k);if(i>=0){e.preventDefault();paths[i]=[];draw()}}});
 ctx.test={get kb(){return kb},get paths(){return paths},set paths(v){paths=v;draw()},cellPx:()=>cs,board};draw()}

/* =================== 우봉고 퍼즐 =================== */
function viewUbongo(ctx){const p=ctx.problem,q=p.q,S=ctx.S;const R=new Set(q.region.map(c=>PZ.K(...c)));
 const W=Math.max(...q.region.map(c=>c[0]))+1,H=Math.max(...q.region.map(c=>c[1]))+1;
 const shape=q.pieces.map(x=>x.cells.map(c=>c.slice()));   // 조각마다 지금 방향
 let placed={},sel=null,drag=null,cs=48;                     // placed[i] = 판 위 칸 목록
 // Phase 27.7 복구: 조각 방향(회전만 — 뒤집기 없음 규칙 유지)과 판 위 자리
 const isRot=(i,cells)=>{if(!Array.isArray(cells)||cells.length!==q.pieces[i].cells.length)return false;const key=c=>PZ.nrm(c).map(String).join(';'),want=key(cells);let t=q.pieces[i].cells;for(let k=0;k<4;k++){if(key(t)===want)return true;t=PZ.rot(t)}return false};
 const rs=ctx.restore;if(rs&&Array.isArray(rs.shape)&&rs.shape.length===shape.length){rs.shape.forEach((cells,i)=>{if(isRot(i,cells))shape[i]=cells.map(c=>[c[0],c[1]])});
  if(rs.placed&&typeof rs.placed==='object')Object.entries(rs.placed).forEach(([i,cells])=>{if(q.pieces[i]&&isRot(+i,cells)&&cells.every(c=>R.has(PZ.K(c[0],c[1]))))placed[i]=cells.map(c=>[c[0],c[1]])});if(Number.isInteger(rs.sel)&&q.pieces[rs.sel])sel=rs.sel}
 ctx.track(()=>{const pl={};Object.entries(placed).forEach(([i,c])=>pl[i]=c.map(x=>x.slice()));if(drag&&drag.moved&&drag.from)pl[drag.i]=drag.from.map(x=>x.slice());return {shape:shape.map(c=>c.map(x=>x.slice())),placed:pl,sel}});
 // 키보드 (Phase 27.5-3): 블록에서 Enter → 판으로 포커스, 방향키로 놓을 자리 미리보기, R 돌리기, Enter/Space 놓기, Esc 취소, 판 위 블록을 고른 뒤 Delete = 빼기
 let kbAt=null;
 ctx.area.dataset.drag='1';
 ctx.area.innerHTML=`<div class="pz pz-ub"><p class="pz-ask jua">모든 블록으로 빈틈없이 채워요 (회전만)</p><div class="pz-board ub"></div>
  <div class="pz-tray" aria-label="블록"></div>
  <div class="pz-tools"><button class="go alt" data-a2="rot" disabled>⟳ 돌리기</button><button class="go alt" data-a2="reset">↺ 처음부터</button></div><p class="pz-msg" aria-live="polite"></p><div class="ub-ghost" hidden></div></div>`;
 const board=ctx.area.querySelector('.pz-board'),tray=ctx.area.querySelector('.pz-tray'),ghost=ctx.area.querySelector('.ub-ghost');
 const occ=ex=>{const m=new Map();Object.entries(placed).forEach(([i,cells])=>{if(+i!==ex)cells.forEach(c=>m.set(PZ.K(...c),+i))});return m};
 const okAt=(i,cells)=>{const o=occ(i);return cells.every(c=>R.has(PZ.K(...c))&&!o.has(PZ.K(...c)))};
 const pieceSvg=(cells,col,s)=>{const nn=PZ.nrm(cells),w=Math.max(...nn.map(c=>c[0]))+1,h=Math.max(...nn.map(c=>c[1]))+1;
  return `<svg viewBox="-2 -2 ${w*s+4} ${h*s+4}" width="${w*s+4}" height="${h*s+4}" aria-hidden="true">${nn.map(([x,y])=>`<rect x="${x*s+1}" y="${y*s+1}" width="${s-2}" height="${s-2}" rx="5" fill="${col}" stroke="#2b2140" stroke-width="2.5"/>`).join('')}</svg>`};
 // 칸 크기는 처음 그릴 때와 창 크기가 바뀔 때만 계산 (끄는 도중 판이 커지거나 작아지면 손가락 아래 칸이 바뀐다)
 let sized=false;ctx.scope.on(root,'resize',()=>{sized=false;if(!drag)draw()});
 function draw(preview){if(!sized){cs=fit(ctx,Math.max(W,H)+1,58,30);sized=true}let g='';
  q.region.forEach(([x,y])=>{g+=`<rect x="${x*cs+1}" y="${y*cs+1}" width="${cs-2}" height="${cs-2}" rx="6" fill="#3d3456" stroke="#ffcf4a" stroke-width="2" stroke-dasharray="5 4"/>`});
  q.guide.forEach(gi=>{const sol=p.a[gi];if(sol)sol.forEach(([x,y])=>{const s=new Set(sol.map(c=>PZ.K(...c)));[[0,-1,x*cs,y*cs,x*cs+cs,y*cs],[1,0,x*cs+cs,y*cs,x*cs+cs,y*cs+cs],[0,1,x*cs,y*cs+cs,x*cs+cs,y*cs+cs],[-1,0,x*cs,y*cs,x*cs,y*cs+cs]].forEach(([dx,dy,x1,y1,x2,y2])=>{if(!s.has(PZ.K(x+dx,y+dy)))g+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(255,255,255,.8)" stroke-width="3" stroke-linecap="round" class="ub-guide"/>`})})});
  Object.entries(placed).forEach(([i,cells])=>cells.forEach(([x,y])=>{g+=`<rect class="ub-pl${sel===+i?' sel':''}" data-p="${i}" x="${x*cs+2}" y="${y*cs+2}" width="${cs-4}" height="${cs-4}" rx="6" fill="${q.pieces[i].col}" stroke="#2b2140" stroke-width="3"/>`}));
  if(preview)preview.cells.forEach(([x,y])=>{g+=`<rect class="ub-pv ${preview.ok?'ok':'no'}" x="${x*cs+3}" y="${y*cs+3}" width="${cs-6}" height="${cs-6}" rx="6" fill="${preview.ok?'rgba(22,164,99,.55)':'rgba(229,72,77,.55)'}" stroke="${preview.ok?'#16a463':'#e5484d'}" stroke-width="3" pointer-events="none"/>`});
  if(!preview&&kbAt&&sel!=null&&!placed[sel]){const cells=kbCells();const ok=okAt(sel,cells);cells.forEach(([x,y])=>{g+=`<rect class="ub-pv ub-kb ${ok?'ok':'no'}" x="${x*cs+3}" y="${y*cs+3}" width="${cs-6}" height="${cs-6}" rx="6" fill="${ok?'rgba(22,164,99,.55)':'rgba(229,72,77,.55)'}" stroke="${ok?'#16a463':'#e5484d'}" stroke-width="3" pointer-events="none"/>`})}
  board.innerHTML=`<svg viewBox="-3 -3 ${W*cs+6} ${H*cs+6}" width="${W*cs+6}" height="${H*cs+6}" class="ub-svg">${g}</svg>`;
  tray.innerHTML=q.pieces.map((pc,i)=>placed[i]?'':`<button class="pz-piece${sel===i?' sel':''}" data-p="${i}" aria-label="블록 ${i+1} (${pc.cells.length}칸)" aria-pressed="${sel===i}">${pieceSvg(shape[i],pc.col,Math.max(16,Math.round(cs*.45)))}</button>`).join('');
  ctx.area.querySelector('[data-a2="rot"]').disabled=sel==null;
  ctx.area.querySelector('.pz-msg').textContent=`놓은 블록 ${Object.keys(placed).length} / ${q.pieces.length}`}
 const boardCell=(cx,cy)=>{const r=board.querySelector('svg').getBoundingClientRect(),s=r.width/(W*cs+6);return [Math.floor((cx-r.left-3*s)/(cs*s)),Math.floor((cy-r.top-3*s)/(cs*s))]};
 function rotateSel(){if(sel==null||S.phase!=='play')return;const i=sel,nw=PZ.rot(shape[i]);
  if(placed[i]){// 판 위에서 돌리기: 첫 칸 기준으로 돌려 보고, 안 맞으면 블록 칸으로
   const a=placed[i][0],moved=nw.map(([x,y])=>[x-nw[0][0]+a[0],y-nw[0][1]+a[1]]);shape[i]=nw;if(okAt(i,moved))placed[i]=moved;else delete placed[i]}
  else shape[i]=nw;ctx.sfx('flip');draw();done()}
 function done(){const list=Object.entries(placed).map(([i,cells])=>({i:+i,cells}));if(M.implOf(p.game).check(p,list)){ctx.sfx('ok');S.succeed('filled')}}
 // 끌어 놓기: 잡은 칸을 기준으로 판 칸에 맞춘다. 놓을 수 없으면 원래 자리로
 ctx.scope.on(ctx.area,'pointerdown',e=>{if(S.phase!=='play'||drag)return;const t=e.target.closest('.pz-piece,.ub-pl');if(!t)return;e.preventDefault();const i=+t.dataset.p;
  let grab;if(placed[i]){const c=boardCell(e.clientX,e.clientY);grab=placed[i].findIndex(x=>x[0]===c[0]&&x[1]===c[1]);if(grab<0)grab=0}
  else{const r=t.querySelector('svg').getBoundingClientRect(),nn=PZ.nrm(shape[i]),s=(r.width-4)/(Math.max(...nn.map(c=>c[0]))+1),gx=Math.floor((e.clientX-r.left-2)/s),gy=Math.floor((e.clientY-r.top-2)/s);
   grab=nn.findIndex(c=>c[0]===gx&&c[1]===gy);if(grab<0)grab=0;shape[i]=nn}
  drag={i,id:e.pointerId,grab,from:placed[i]?placed[i].map(c=>c.slice()):null,x0:e.clientX,y0:e.clientY,moved:false};try{ctx.area.setPointerCapture(e.pointerId)}catch(_){}});
 ctx.scope.on(ctx.area,'pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<6)return;
  if(!drag.moved){drag.moved=true;if(placed[drag.i]){shape[drag.i]=PZ.nrm(placed[drag.i]);const g0=drag.from[drag.grab];drag.grab=shape[drag.i].findIndex(c=>c[0]===g0[0]-Math.min(...drag.from.map(q=>q[0]))&&c[1]===g0[1]-Math.min(...drag.from.map(q=>q[1])));if(drag.grab<0)drag.grab=0;delete placed[drag.i]}}
  const nn=shape[drag.i],g=nn[drag.grab],cells=aim(drag,e);
  const ar=ctx.area.getBoundingClientRect();ghost.hidden=false;ghost.innerHTML=pieceSvg(nn,q.pieces[drag.i].col,Math.round(cs*.9));ghost.style.left=(e.clientX-ar.left-(g[0]+.5)*cs*.9)+'px';ghost.style.top=(e.clientY-ar.top-(g[1]+.5)*cs*.9)+'px';
  draw({cells,ok:drag.ok})});
 // 끌어 놓을 자리: 손가락·마우스 위치 기준 (pointermove 는 프레임마다 합쳐질 수 있어 놓는 순간 위치로 다시 계산)
 function aim(d,e){const nn=shape[d.i],g=nn[d.grab],c=boardCell(e.clientX,e.clientY),cells=nn.map(([x,y])=>[x-g[0]+c[0],y-g[1]+c[1]]);d.cells=cells;d.ok=okAt(d.i,cells);return cells}
 const drop=(e,cancel)=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;ghost.hidden=true;if(d.moved&&!cancel)aim(d,e);
  if(!d.moved){// 누르기만: 블록 칸 → 고르기, 판 위 → 블록 칸으로 빼기
   if(placed[d.i]&&sel===d.i){delete placed[d.i];sel=null}else sel=d.i;ctx.sfx('flip');draw();return}
  if(!cancel&&d.ok){placed[d.i]=d.cells;sel=d.i;ctx.sfx('flip')}else if(d.from){placed[d.i]=d.from;shape[d.i]=PZ.nrm(d.from)}   // 잘못 놓으면 원래 자리
  draw();done()};
 ctx.scope.on(ctx.area,'pointerup',e=>drop(e,false));ctx.scope.on(ctx.area,'pointercancel',e=>drop(e,true));
 // Phase 27.5-6: 앱 전환·창 이탈 때 끌던 블록을 원래 자리로 (pointercancel 이 오지 않는 브라우저 대비)
 const dropAll=()=>{if(drag)drop({pointerId:drag.id,clientX:0,clientY:0},true)};ctx.scope.on(root,'blur',dropAll);ctx.scope.on(document,'visibilitychange',()=>{if(document.hidden)dropAll()});
 ctx.scope.on(ctx.area,'click',e=>{const b=e.target.closest('[data-a2]');if(!b||S.phase!=='play')return;if(b.dataset.a2==='rot')rotateSel();else{placed={};sel=null;draw()}});
 const kbCells=()=>PZ.nrm(shape[sel]).map(([x,y])=>[x+kbAt[0],y+kbAt[1]]);
 board.tabIndex=0;board.setAttribute('aria-label','퍼즐 판: 방향키로 자리 고르기, Enter로 놓기, R로 돌리기');
 ctx.scope.on(ctx.area,'keydown',e=>{const t=e.target.closest&&e.target.closest('.pz-piece');if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();sel=+t.dataset.p;kbAt=[0,0];draw();board.focus();return}
  if(e.target!==board||S.phase!=='play')return;
  const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(d){e.preventDefault();if(sel==null)return;if(placed[sel]){shape[sel]=PZ.nrm(placed[sel]);kbAt=[Math.min(...placed[sel].map(c=>c[0])),Math.min(...placed[sel].map(c=>c[1]))];delete placed[sel]}
   kbAt=kbAt||[0,0];const nx=kbAt[0]+d[0],ny=kbAt[1]+d[1];if(nx>=-1&&ny>=-1&&nx<=W&&ny<=H)kbAt=[nx,ny];draw();return}
  if((e.key==='Enter'||e.key===' ')&&sel!=null&&kbAt&&!placed[sel]){e.preventDefault();const cells=kbCells();if(okAt(sel,cells)){placed[sel]=cells;kbAt=null;ctx.sfx('flip');draw();done();const nb=ctx.area.querySelector('.pz-piece');if(nb&&S.phase==='play')nb.focus()}else{ctx.sfx('bad');board.classList.remove('nope');void board.offsetWidth;board.classList.add('nope')}return}
  if(e.key==='Escape'){e.preventDefault();kbAt=null;sel=null;draw();return}
  if((e.key==='Delete'||e.key==='Backspace')&&sel!=null&&placed[sel]){e.preventDefault();delete placed[sel];kbAt=null;draw()}});
 ctx.scope.on(document,'keydown',e=>{if(e.key==='r'||e.key==='R'){rotateSel()}});
 ctx.test={get kbAt(){return kbAt},get sel(){return sel},get placed(){return placed},place:(i,cells)=>{if(okAt(i,cells)){placed[i]=cells;draw();done();return true}return false},cellPx:()=>cs,shape};draw()}

const V={'mg2:pattern':viewPattern,'mg2:balance':viewBalance,'mg2:longcat':viewLongcat,'mg2:connect':viewConnect,'mg2:ubongo':viewUbongo};
Object.entries(V).forEach(([id,v])=>{const m=M.implOf(id);if(m)m.view=c=>{v(c);if(root.__R2TEST&&root.__m2)root.__m2.view=c.test||null}});
BP2.MG2V={shapeSvg,tokHtml};
})(window);
