/* 두뇌 RPG (Phase 27.5-4) · 물리·반응 게임 화면 (공통 화면 rpg2/mg2-ui.js 의 게임 영역 안에 그린다)
   - 물리 상태·판정은 rpg2/mg2-physics.js (순수). 여기서는 그리기와 입력만.
   - 화면 갱신: requestAnimationFrame. 물리는 고정 간격 실행기(createStepper)가 흐른 시간을 STEP 단위로 소비한다.
     한 프레임 최대 0.05초 반영, 화면이 숨겨지면 멈추고 돌아오면 다시 잰다 (백그라운드 복귀 시 순간 이동·건너뛴 충돌·중복 결과 없음).
   - 게임 좌표는 SVG viewBox 고정 좌표. 기기 픽셀·화면 크기가 바뀌어도 상태는 그대로이고 그림만 늘어나고 줄어든다.
   - 결과가 정해지면 게임 묶음(ctx.scope)이 루프·입력·타이머를 모두 정리한다.
   - 테스트(#bptest)에서만: window.__r2physManual = true 이면 rAF 대신 테스트가 프레임을 직접 넣는다 (ctx.test.run(ms, fps), gap(ms)).
   - Phase 27.7 복구: 물리 상태(공 위치·속도·점수, 블록 탑·움직이는 블록 시각, 날아가는 포탄 시각)를 ctx.track 으로 저장하고,
     ctx.restore 로 같은 게임 시각부터 이어 간다 (이미 쏜 발사를 다시 차감하지 않음, 다음 블록 너비·공 속도 초기화 없음). */
(function(root){
'use strict';
const BP2=root.BP2,M=BP2.MG2,PH=BP2.MG2PH;
const SVGNS='http://www.w3.org/2000/svg';
const testLog=(ctx,t,x)=>{if(root.__R2TEST&&root.__m2){const l=(root.__m2.vlog=root.__m2.vlog||[]);l.push(Object.assign({t,at:Date.now(),phase:ctx.S.phase},x||{}));if(l.length>400)l.shift()}};

/* 공통: 실행기를 화면 프레임에 연결. 수동(테스트) 모드면 프레임을 테스트가 넣는다 */
function bindLoop(ctx,stepper,render){let clock=0;const manual=!!(root.__R2TEST&&root.__r2physManual);
 ctx.scope.add(()=>stepper.stop());
 // 화면이 숨겨지면 멈춤, 돌아오면 그 순간부터 다시 잰다 (큰 시간 차이가 한꺼번에 들어오지 않게. 그래도 들어오면 한 프레임 최대 0.05초)
 ctx.scope.on(document,'visibilitychange',()=>{if(document.hidden)stepper.pause();else stepper.resume();testLog(ctx,'vis',{hidden:document.hidden})});
 // Phase 27.6: 공통 일시정지와 연결 (재개하면 그 순간부터 다시 재므로 공·블록·투사체가 순간 이동하지 않는다)
 if(ctx.pauseHooks)ctx.pauseHooks.push(p=>{if(p)stepper.pause();else stepper.resume()});
 if(!manual)ctx.scope.raf(ts=>{stepper.frame(ts);render();return true});else{stepper.frame(0);render()}
 return {manual,
  run(ms,fps){if(!manual)return 0;const f=1000/(fps||60);let n=0;for(let t=0;t<ms-1e-9;t+=f){clock+=f;n+=stepper.frame(clock);render()}return n},
  gap(ms){if(!manual)return 0;clock+=ms;const n=stepper.frame(clock);render();return n},
  // 게임 시각을 정확히 t(초)까지 (프레임 16ms 이하로 나눠서)
  to(t){if(!manual)return 0;let g=0;while(stepper.now<t-1e-12&&g++<100000){const d=Math.min(16,(t-stepper.now)*1000);clock+=d;stepper.frame(clock);render()}return stepper.now}}}
const el=(tag,attrs,parent)=>{const e=document.createElementNS(SVGNS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e};
const ptsAttr=pts=>pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');

/* =================== 각도 조절 목표물 맞추기 =================== */
function viewAngle(ctx){const p=ctx.problem,q=p.q,S=ctx.S,AN=PH.AN,grid=PH.angleGrid(q.step);
 let deg=AN.START,flight=null,done=[],shots=[],ended=false;
 ctx.area.innerHTML=`<div class="pz ph ph-angle"><div class="ph-stage"><svg class="ph-svg" viewBox="0 0 ${AN.W} ${AN.H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="대포와 목표물">
  <defs><linearGradient id="phSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#eaf7ff"/></linearGradient></defs>
  <rect width="${AN.W}" height="${AN.H}" fill="url(#phSky)"/><path d="M0 560 Q160 500 320 548 T660 540 T1000 530 V600 H0Z" fill="#cdeccf"/>
  <g class="ph-world" transform="translate(0 ${AN.H}) scale(1 -1)"></g></svg></div>
  <div class="ph-ctl"><button class="ph-btn" data-d="-1" aria-label="각도 내리기">◀</button><output class="ph-deg jua" aria-live="polite">${deg}°</output><button class="ph-btn" data-d="1" aria-label="각도 올리기">▶</button>
  <button class="go ph-fire" data-fire="1">발사!</button></div><p class="pz-msg" aria-live="polite"></p></div>`;
 const svg=ctx.area.querySelector('.ph-svg'),W=svg.querySelector('.ph-world'),msg=ctx.area.querySelector('.pz-msg'),out=ctx.area.querySelector('.ph-deg'),fireBtn=ctx.area.querySelector('.ph-fire');
 el('rect',{x:-10,y:-40,width:AN.W+20,height:40,fill:'#8cc26b'},W);
 const gTrail=el('g',{class:'ph-trails'},W),guide=el('polyline',{class:'ph-guide',points:''},W);
 q.obstacles.forEach((o,i)=>el('rect',{class:'ph-obs '+o.kind,'data-i':i,x:o.x,y:o.y,width:o.w,height:o.h,rx:4},W));
 (q.peds||[]).forEach((o,i)=>el('rect',{class:'ph-ped','data-i':i,x:o.x,y:o.y,width:o.w,height:o.h,rx:3},W));   // 받침대 (목표물 아래, 포탄이 부딪힘)
 const tg=q.targets.map((c,i)=>{const g=el('g',{class:'ph-tgt','data-i':i,transform:`translate(${c.x} ${c.y})`},W);
  [[1,'#e5484d'],[.66,'#fff'],[.33,'#e5484d']].forEach(([f,col])=>el('circle',{r:c.r*f,fill:col,stroke:'#2b2140','stroke-width':f===1?4:0},g));return g});
 const cannon=el('g',{class:'ph-cannon',transform:`translate(${AN.PX} ${AN.PY})`},W);
 const barrel=el('g',{class:'ph-barrel'},cannon);el('rect',{x:-4,y:-12,width:AN.BARREL+8,height:24,rx:8,fill:'#4b3f6b',stroke:'#2b2140','stroke-width':4},barrel);
 el('circle',{r:26,fill:'#7a5a3a',stroke:'#2b2140','stroke-width':4},cannon);el('circle',{r:7,fill:'#2b2140'},cannon);
 const ball=el('circle',{class:'ph-ball',r:AN.PR,fill:'#2b2140',visibility:'hidden'},W),fx=el('g',{class:'ph-fx'},W);
 function draw(){out.textContent=`${deg}°`;barrel.setAttribute('transform',`rotate(${deg})`);
  const gd=flight?null:PH.aimGuide(q,deg,done);guide.setAttribute('points',gd?ptsAttr(gd):'');guide.classList.toggle('dir',q.assist==='dir');guide.classList.toggle('part',q.assist==='p70'||q.assist==='p40');
  tg.forEach((g,i)=>g.classList.toggle('done',done.includes(i)));
  fireBtn.disabled=!!flight||S.phase!=='play';ctx.area.classList.toggle('locked',!!flight)}
 function setAngle(a){if(flight||ended||S.phase!=='play')return false;const i=grid.indexOf(a);if(i<0)return false;if(a!==deg){deg=a;ctx.sfx('tap');draw()}return true}
 const stepAngle=d=>{const i=grid.indexOf(deg);return setAngle(grid[Math.max(0,Math.min(grid.length-1,i+d))])};
 const burst=(x,y,cls,ms)=>{const b=el('circle',{class:cls,cx:x,cy:y,r:10},fx);ctx.scope.timeout(()=>b.remove(),ms||600)};
 /* 발사: 이동 중·결과 뒤·중복 입력은 무시. 발사 순간 같은 물리(simulate)로 비행을 정하고, 화면은 고정 간격으로 그 시간을 따라간다 */
 function fire(){if(flight||ended||S.phase!=='play'||(S.attempts!=null&&S.attempts<=0))return false;
  const shot=PH.simulate(q,deg,done),m=PH.muzzle(deg);flight={shot,m,t:0,n:shots.length};shots.push({deg,hit:shot.hit,t:+shot.t.toFixed(3)});
  ctx.sfx('boom');barrel.classList.remove('recoil');barrel.getBoundingClientRect();barrel.classList.add('recoil');ctx.scope.timeout(()=>barrel.classList.remove('recoil'),260);
  for(let k=0;k<3;k++)burst(m.x+k*6,m.y+k*4,'ph-smoke',700);ball.setAttribute('visibility','visible');msg.textContent='';
  testLog(ctx,'fire',{deg,hit:shot.hit,flightT:shot.t,shots:shots.length});draw();return true}
 function land(){const f=flight,h=f.shot.hit,at=f.shot.at;flight=null;ball.setAttribute('visibility','hidden');
  while(gTrail.firstChild)gTrail.firstChild.remove();el('polyline',{class:'ph-trail',points:ptsAttr(f.shot.pts)},gTrail);
  const hitT=h.type==='target';if(hitT){done.push(h.i);burst(q.targets[h.i].x,q.targets[h.i].y,'ph-pop',700);ctx.sfx('ok')}
  else if(h.type==='obstacle'){burst(at.x,at.y,'ph-spark',500);const o=W.querySelector(`.ph-obs[data-i="${h.i}"]`);if(o){o.classList.remove('hit');o.getBoundingClientRect();o.classList.add('hit')}ctx.sfx('bad')}
  else{burst(at.x,Math.max(at.y,AN.PR),'ph-dust',500);ctx.sfx('bad')}
  // 결과는 투사체가 멈춘 뒤에만 (마지막 발사의 결과가 정해지기 전에 실패 처리하지 않음). 마지막 발사로 모두 맞히면 성공 우선
  const r=S.submit(hitT);ctx.hud();testLog(ctx,'land',{hit:h,r,done:done.slice(),attempts:S.attempts});
  if(S.phase==='play')msg.textContent=hitT?`명중! 남은 목표물 ${q.targets.length-done.length}개`:h.type==='obstacle'?'장애물에 막혔어요. 지난 궤적을 보고 각도를 바꿔요.':'빗나갔어요. 지난 궤적을 보고 각도를 바꿔요.';
  draw()}
 const stepper=PH.createStepper({update:dt=>{if(!flight||ended)return;flight.t+=dt;if(flight.t>=flight.shot.t-1e-9)land()}});
 function render(){if(flight){const p=PH.posAt(flight.m,Math.min(flight.t,flight.shot.t));ball.setAttribute('cx',p.x.toFixed(1));ball.setAttribute('cy',p.y.toFixed(1))}}
 /* 복구: 지난 발사를 같은 물리로 다시 계산해 궤적·맞힌 목표물을 되살린다 (기회는 세션 값 그대로). 날던 포탄은 같은 비행 시각부터 */
 const rs=ctx.restore;
 if(rs&&Array.isArray(rs.shots)){const g0=grid;if(g0.includes(rs.deg))deg=rs.deg;const acc=[];const fly=rs.flight&&rs.flight.n===rs.shots.length-1?rs.flight:null;
  rs.shots.forEach((sh,n)=>{const s2=PH.simulate(q,sh.deg,acc);shots.push({deg:sh.deg,hit:s2.hit,t:+s2.t.toFixed(3)});
   if(fly&&n===rs.shots.length-1){flight={shot:s2,m:PH.muzzle(sh.deg),t:Math.max(0,Math.min(s2.t,+fly.t||0)),n};ball.setAttribute('visibility','visible');return}
   while(gTrail.firstChild)gTrail.firstChild.remove();el('polyline',{class:'ph-trail',points:ptsAttr(s2.pts)},gTrail);if(s2.hit.type==='target')acc.push(s2.hit.i)});
  done=acc;if(Number.isFinite(rs.simT))stepper.setTime(rs.simT);render()}
 ctx.track(()=>({deg,done:done.slice(),shots:shots.map(x=>({deg:x.deg})),flight:flight?{n:flight.n,t:+flight.t.toFixed(4)}:null,simT:+stepper.simT.toFixed(4)}));
 const loop=bindLoop(ctx,stepper,render);
 /* 마우스·터치 조준: 누른 채 움직이면 대포가 따라온다 (실제 조절 단위로 맞춤). 끌기만으로는 발사하지 않음 */
 let aiming=false;
 const aimAt=e=>{const ctm=svg.getScreenCTM();if(!ctm)return;const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const w=pt.matrixTransform(ctm.inverse());
  const a=Math.atan2((AN.H-w.y)-AN.PY,w.x-AN.PX)*180/Math.PI;let best=grid[0];for(const g of grid)if(Math.abs(g-a)<Math.abs(best-a))best=g;setAngle(best)};
 ctx.area.setAttribute('data-drag','');
 ctx.scope.on(svg,'pointerdown',e=>{if(flight||S.phase!=='play')return;aiming=true;try{svg.setPointerCapture(e.pointerId)}catch(_){}aimAt(e);e.preventDefault()});
 ctx.scope.on(svg,'pointermove',e=>{if(aiming)aimAt(e)});
 const stopAim=()=>{aiming=false};ctx.scope.on(svg,'pointerup',stopAim);ctx.scope.on(svg,'pointercancel',stopAim);
 // 앱 전환·포커스 잃음: 조준 끌기 상태를 버린다 (돌아왔을 때 손을 뗀 상태로)
 ctx.scope.on(root,'blur',stopAim);ctx.scope.on(document,'visibilitychange',()=>{if(document.hidden)stopAim()});
 ctx.scope.on(ctx.area,'click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.d)stepAngle(+b.dataset.d);else if(b.dataset.fire)fire()});
 ctx.scope.on(document,'keydown',e=>{if(e.repeat&&(e.key===' '||e.key==='Enter'))return;   // 길게 눌러 연속 발사 방지
  if(e.key==='ArrowLeft'||e.key==='ArrowDown'){e.preventDefault();stepAngle(-1)}else if(e.key==='ArrowRight'||e.key==='ArrowUp'){e.preventDefault();stepAngle(1)}
  else if((e.key===' '||e.key==='Enter')&&!(e.target&&e.target.closest&&e.target.closest('button'))){e.preventDefault();fire()}});
 ctx.onEnd=res=>{ended=true;flight=null;ball.setAttribute('visibility','hidden');draw();fireBtn.disabled=true;testLog(ctx,'end',{res})};
 draw();if(rs)msg.textContent='';else msg.textContent=(q.assist==='full'?'점선이 날아갈 길이에요.':q.assist==='p70'||q.assist==='p40'||q.assist==='part'?'점선이 처음 날아갈 길이에요.':q.assist==='dir'?'화살표가 발사 방향이에요.':'각도를 정하고 발사해요.')+` 발사 ${q.shots}번.`;
 const solver=()=>PH.solveAngle(q);
 ctx.test={get deg(){return deg},get aiming(){return aiming},get flying(){return !!flight},get done(){return done.slice()},get shots(){return shots.slice()},get grid(){return grid.slice()},
  get frames(){return stepper.frames},get simT(){return stepper.simT},get manual(){return loop.manual},
  setAngle,stepAngle,fire,run:loop.run,gap:loop.gap,next:()=>{let m=0;done.forEach(i=>m|=1<<i);return solver().next(m)},miss:minT=>grid.find(a=>{const s=PH.simulate(q,a,done);return s.hit.type!=='target'&&s.t>=(minT||0)}),
  state:()=>({deg,flying:!!flight,flightT:flight?+flight.t.toFixed(4):null,shotT:flight?+flight.shot.t.toFixed(4):null,done:done.slice(),shots:shots.slice(),simT:+stepper.simT.toFixed(4),paused:stepper.paused})}}

/* =================== 스택타워 =================== */
function viewStack(ctx){const p=ctx.problem,q=p.q,S=ctx.S,ST=PH.ST,VW=ST.W,VH=700,GY=40;
 /* 2026-12-15: 생명(전체 도전) 2회. 블록을 놓치면 기회를 잃고, 남은 기회가 있으면 '다시 도전하기'를 눌러 처음 층부터 다시 (두 번째 시도는 starts2 방향) */
 let att=0;const qOf=n=>n?Object.assign({},q,{starts:q.starts2||q.starts}):q;
 let T=PH.stackState(q);let ended=false,cam=0,falls=[],flash=null,lastIn=-1,banner=null;
 const hue=k=>`hsl(${(k*37+200)%360} 70% 62%)`;
 ctx.area.innerHTML=`<div class="pz ph ph-stack"><div class="ph-stage"><svg class="ph-svg" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="블록 탑">
  <defs><linearGradient id="stSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2a63"/><stop offset="1" stop-color="#8bb8ff"/></linearGradient></defs>
  <rect x="-2000" y="-3000" width="${VW+4000}" height="${VH+3000}" fill="#2b2a63"/><rect x="-2000" y="${VH}" width="${VW+4000}" height="3000" fill="#5a4a3a"/><rect width="${VW}" height="${VH}" fill="url(#stSky)"/><g class="ph-world" transform="translate(0 ${VH}) scale(1 -1)"><g class="st-cam"></g></g>
  <text class="st-combo jua" x="${VW/2}" y="90" text-anchor="middle"></text><text class="st-dir jua" x="${VW/2}" y="150" text-anchor="middle" aria-hidden="true"></text></svg>
  <div class="st-prog" aria-hidden="true"><i></i></div></div>
  <div class="ph-ctl"><button class="go ph-fire" data-drop="1">떨어뜨리기!</button></div><p class="pz-msg" aria-live="polite"></p></div>`;
 const svg=ctx.area.querySelector('.ph-svg'),C=svg.querySelector('.st-cam'),msg=ctx.area.querySelector('.pz-msg'),combo=svg.querySelector('.st-combo'),dirT=svg.querySelector('.st-dir'),prog=ctx.area.querySelector('.st-prog>i'),btn=ctx.area.querySelector('.ph-fire');
 el('rect',{x:0,y:-400,width:VW,height:400+GY,fill:'#5a4a3a'},C);
 const gTower=el('g',{},C),gFall=el('g',{},C),mov=el('rect',{class:'st-mov',height:ST.BH,rx:4},C);
 const yOf=i=>GY+i*ST.BH;   // i 층 블록 아래 (바닥 블록 i = 0)
 function addFloor(i){const b=T.tower[i];const r=el('rect',{class:'st-blk','data-i':i,x:b.x,y:yOf(i),width:b.w,height:ST.BH,rx:4,fill:hue(i)},gTower);return r}
 /* 복구: 쌓은 탑·지금 블록 번호·나온 시각·콤보 그대로 (다음 블록 너비 = 맨 위 블록 너비) */
 const rs=ctx.restore;
 if(rs&&rs.att){att=rs.att|0;T=PH.stackState(qOf(att))}
 if(rs&&Array.isArray(rs.tower)&&rs.tower.length>=1){T.tower=rs.tower.map(b=>({x:+b.x,w:+b.w}));T.k=rs.k|0;T.spawnAt=+rs.spawnAt||0;T.over=rs.over||null;T.combo=rs.combo|0;T.maxCombo=rs.maxCombo|0;T.perfects=rs.perfects|0;if(Array.isArray(rs.log))T.log=rs.log.slice(-40)}
 T.tower.forEach((_,i)=>addFloor(i));
 function draw(){const n=T.tower.length-1;prog.style.width=Math.min(100,n/q.floors*100)+'%';btn.disabled=ended||!!T.over||S.phase!=='play';
  combo.textContent=banner||'';msg.textContent=ended?'':`${n} / ${q.floors}층 · 블록 너비 ${Math.round(T.top().w/VW*100)}%${S.lives!=null?` · 남은 도전 ${S.lives}`:''}`}
 /* 완벽 연속 연출 (시청각만 — 너비 회복·점수 보상 없음): 1 PERFECT, 2 PERFECT ×2, 3 GOOD COMBO, 4 GREAT COMBO, 5+ AMAZING COMBO */
 const comboText=c=>c<=0?'':c===1?'PERFECT':c===2?'PERFECT ×2':c===3?'GOOD COMBO':c===4?'GREAT COMBO':'AMAZING COMBO';
 /* 떨어뜨리기: 입력 시점의 게임 시각(실행기 now)의 블록 위치로 판정. 실제 입력이면 먼저 실행기를 입력 시각까지 진행한다 (그려진 위치가 아님) */
 function drop(ts){if(ended||T.over||S.phase!=='play')return null;const fr=stepper.frames,f0=fr[fr.length-1],s0=stepper.now;let t=s0;
  if(ts!=null&&!loop.manual){
   // 입력이 마지막 프레임 뒤면: 실행기를 입력 시각까지 진행. 입력이 마지막 프레임보다 앞이면(이벤트가 프레임 뒤에 전달됨): 블록 위치는 시간의 함수라 입력 시각으로 되돌려 판정 (최대 0.1초)
   if(!f0||ts>=f0.ts){stepper.frame(ts);t=stepper.now}else t=s0-Math.min(0.1,(f0.ts-ts)/1000)}
  if(!T.ready(t))return null;   // 놓은 직후 0.15초: 다음 블록 준비 중 (연속 입력 하나로 두 블록 처리 안 함)
  const k=T.tower.length,b=T.blockAt(t),r=T.drop(t);lastIn=t;testLog(ctx,'drop',{ets:ts,f0:f0?f0.ts:null,s0:+s0.toFixed(5),st:+t.toFixed(5),bx:+b.x.toFixed(3),w:+b.w.toFixed(3),top:+T.tower[k-1].x.toFixed(3),type:r.type,keep:+r.w.toFixed(3)});
  if(r.cut)falls.push({x:r.cut.x,w:r.cut.w,y:yOf(k),t0:t,k,el:el('rect',{class:'st-cut',x:r.cut.x,y:yOf(k),width:r.cut.w,height:ST.BH,rx:4,fill:hue(k)},gFall)});
  if(r.type==='miss'){mov.setAttribute('visibility','hidden');ctx.sfx('bad');banner='';const res=S.answerWrong();testLog(ctx,'miss',{res,lives:S.lives});
   if(res==='ok'&&S.phase==='play')restart();   // 수동 재도전이 꺼진 옛 화면: 바로 다시
   else if(res==='wait'){msg.textContent='블록이 떨어졌어요.'}draw();return r}
  const blk=addFloor(k);blk.classList.add('land');if(r.type==='perfect'){blk.classList.add('perfect');ctx.sfx(T.combo>=3?'combo':'ok');flash=t;banner=comboText(T.combo);combo.classList.remove('pop');combo.getBoundingClientRect();combo.classList.add('pop')}else{ctx.sfx('tap');banner=''}
  S.answerCorrect();ctx.hud();draw();return r}
 /* 새 시도: 첫 층부터, 시작 방향은 두 번째 목록. 점수(쌓은 층)는 0 부터 */
 function restart(){att++;T=PH.stackState(qOf(att));T.spawnAt=stepper.now;while(gTower.firstChild)gTower.firstChild.remove();T.tower.forEach((_,i)=>addFloor(i));cam=0;banner='';mov.setAttribute('visibility','visible');S.setScore(0,'retry');testLog(ctx,'restart',{att});draw()}
 ctx.onRetry=()=>{restart();ctx.hud()};
 const stepper=PH.createStepper({update:()=>{}});
 if(rs&&Number.isFinite(rs.now))stepper.setTime(rs.now);cam=rs&&Number.isFinite(rs.cam)?rs.cam:cam;
 ctx.track(()=>({att,tower:T.tower.map(b=>({x:+b.x.toFixed(4),w:+b.w.toFixed(4)})),k:T.k,spawnAt:T.spawnAt,over:T.over,combo:T.combo,maxCombo:T.maxCombo,perfects:T.perfects,log:T.log.slice(-40),now:+stepper.now.toFixed(5),cam:+cam.toFixed(1)}));
 function render(){const t=stepper.now;const n=T.tower.length;
  if(!T.over&&!ended){const b=T.blockAt(t);mov.setAttribute('x',b.x.toFixed(2));mov.setAttribute('y',yOf(n));mov.setAttribute('width',b.w.toFixed(2));mov.setAttribute('fill',hue(n));mov.classList.toggle('wait',!T.ready(t))
   // 6세: 블록이 지금 가는 방향 표시
   if(q.dirHint&&S.phase==='play'){const b2=T.blockAt(t+0.05);const d=b2.x-b.x;dirT.textContent=Math.abs(d)<1e-6?'':d>0?'→ → →':'← ← ←'}else dirT.textContent=''}
  // 잘린 조각: 떨어지며 사라짐 (그림만)
  falls=falls.filter(f=>{const dt=t-f.t0;if(dt>1.2){f.el.remove();return false}f.el.setAttribute('y',(f.y-0.5*1800*dt*dt).toFixed(1));f.el.setAttribute('opacity',Math.max(0,1-dt/1.2).toFixed(2));return true});
  // 카메라: 탑이 높아지면 올라감 (게임 좌표는 그대로, 보이는 범위만)
  const want=Math.max(0,yOf(n)+ST.BH*3-VH*0.72);cam+=(want-cam)*Math.min(1,0.12);C.setAttribute('transform',`translate(0 ${(-cam).toFixed(1)})`)}
 const loop=bindLoop(ctx,stepper,render);
 ctx.scope.on(svg,'pointerdown',e=>{e.preventDefault();drop(e.timeStamp)});
 ctx.scope.on(ctx.area,'click',e=>{const b=e.target.closest('[data-drop]');if(b)drop(e.timeStamp)});
 ctx.scope.on(document,'keydown',e=>{if(e.key!==' '&&e.key!=='Enter')return;if(e.target&&e.target.closest&&e.target.closest('button'))return;e.preventDefault();if(e.repeat)return;drop(e.timeStamp)});
 ctx.onEnd=res=>{ended=true;mov.setAttribute('visibility','hidden');draw();testLog(ctx,'end',{res})};
 draw();if(!rs)msg.textContent=`블록을 ${q.floors}층 쌓아요. 누르거나 Space!`;
 ctx.test={get tower(){return T.tower.map(b=>({x:b.x,w:b.w}))},get combo(){return T.combo},get maxCombo(){return T.maxCombo},get cam(){return cam},get frames(){return stepper.frames},get manual(){return loop.manual},get now(){return stepper.now},
  blockAt:t=>T.blockAt(t==null?stepper.now:t),timeAt:(x,after)=>T.timeAt(x,after==null?stepper.now:after),ready:()=>T.ready(stepper.now),drop:()=>drop(null),run:loop.run,gap:loop.gap,to:loop.to,log:()=>T.log.slice(),
  state:()=>({now:+stepper.now.toFixed(4),floors:T.tower.length-1,top:T.top(),cur:T.over?null:T.blockAt(stepper.now),combo:T.combo,over:T.over,cam:+cam.toFixed(1),paused:stepper.paused})}}

/* =================== 핑퐁 =================== */
function viewPong(ctx){const p=ctx.problem,q=p.q,S=ctx.S,PG=PH.PG;
 /* 2026-12-15: 2점 먼저 내면 경기 승리, 경기 기회 2번 (지면 기회를 잃고 '다시 도전하기'로 재경기, 재경기 첫 서브 방향 무작위). 매 서브 전 3초 준비 */
 let G=PH.pongState(q);let ended=false,seen={me:0,ai:0},bot=null,lastHit=0,trail=[],lastEv=0,match=0;
 /* 복구: 공 위치·속도(가속 포함)·점수·랠리·서브 순서·AI 상태 그대로. 점수는 이미 세션에 반영됐으므로 seen 도 같은 값 (다시 득점 처리 안 함) */
 const PK=['t','me','ai','rally','hits','phase','readyUntil','serveN','serveTo','target','errN','aiAim','over','maxSpeedSeen','mv','lastIn','actHit','padPrev','movedSinceContact'];   // 뒤 5개: 5차 비교 후보 기록 (옛 체크포인트엔 없음 → 기본값)
 const rs=ctx.restore;
 if(rs&&rs.G&&rs.G.match){match=rs.G.match|0;G=PH.pongState(q,match)}
 if(rs&&rs.G){const z=rs.G;PK.forEach(k=>{if(z[k]!==undefined)G[k]=z[k]});['ball','pad','aiPad'].forEach(k=>{if(z[k])Object.assign(G[k],z[k])});G.hist=Array.isArray(z.hist)?z.hist.map(h=>Object.assign({},h)):[];G.hold=0;seen={me:G.me,ai:G.ai}}
 ctx.track(()=>{const z={};PK.forEach(k=>z[k]=G[k]);z.ball=Object.assign({},G.ball);z.pad=Object.assign({},G.pad);z.aiPad=Object.assign({},G.aiPad);z.hist=G.hist.map(h=>Object.assign({},h));z.simT=+stepper.simT.toFixed(4);z.match=match;return {G:z}});
 ctx.area.innerHTML=`<div class="pz ph ph-pong"><div class="pg-score jua" aria-live="polite"></div><div class="ph-stage pg-stage"><svg class="ph-svg" viewBox="0 0 ${PG.W} ${PG.H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="핑퐁 경기장">
  <rect width="${PG.W}" height="${PG.H}" fill="#1e6b5a"/><rect x="6" y="6" width="${PG.W-12}" height="${PG.H-12}" fill="none" stroke="#e8fff6" stroke-width="4" opacity=".6"/>
  <line x1="0" y1="${PG.H/2}" x2="${PG.W}" y2="${PG.H/2}" stroke="#e8fff6" stroke-width="4" stroke-dasharray="18 14" opacity=".5"/>
  <g class="ph-world" transform="translate(0 ${PG.H}) scale(1 -1)"><g class="pg-trail"></g>
   <rect class="pg-ai" height="${PG.PH}" rx="9" width="${q.aiW}"/><rect class="pg-me" height="${PG.PH}" rx="9" width="${q.padW}"/>
   <line class="pg-guide" x1="0" y1="${PG.PY}" x2="0" y2="${PG.PY+PG.PH*3}" visibility="hidden"/><circle class="pg-guide-dot" r="${PG.BR*1.4}" cy="${PG.PY+PG.PH}" visibility="hidden"/>
   <circle class="pg-ball" r="${PG.BR}"/><g class="ph-fx"></g></g>
  <text class="pg-big jua" x="${PG.W/2}" y="${PG.H/2-30}" text-anchor="middle"></text></svg></div><p class="pz-msg" aria-live="polite"></p></div>`;
 const svg=ctx.area.querySelector('.ph-svg'),W=svg.querySelector('.ph-world'),me=svg.querySelector('.pg-me'),ai=svg.querySelector('.pg-ai'),ball=svg.querySelector('.pg-ball'),gTr=svg.querySelector('.pg-trail'),fx=svg.querySelector('.ph-fx'),
  big=svg.querySelector('.pg-big'),sc=ctx.area.querySelector('.pg-score'),msg=ctx.area.querySelector('.pz-msg');
 const trs=Array.from({length:8},(_,i)=>el('circle',{r:PG.BR*(1-i/10),opacity:(0.35-i*0.04).toFixed(2)},gTr));
 const gl=svg.querySelector('.pg-guide'),gd=svg.querySelector('.pg-guide-dot');
 function score(){sc.innerHTML=`<span>나 <b>${G.me}</b></span><span class="pg-vs">:</span><span><b>${G.ai}</b> 상대</span><small>${q.goal}점 먼저 · 경기 ${match+1} · 랠리 ${G.rally}</small>`}
 const burst=(x,y,cls)=>{const b=el('circle',{class:cls,cx:x,cy:y,r:12},fx);ctx.scope.timeout(()=>b.remove(),500)};
 function onEvents(){for(;lastEv<G.events.length;lastEv++){const e=G.events[lastEv];
   if(e.t==='hit'){burst(G.ball.x,G.ball.y,'pg-hit');ctx.sfx('flip');(e.who==='me'?me:ai).classList.remove('bump');(e.who==='me'?me:ai).getBoundingClientRect();(e.who==='me'?me:ai).classList.add('bump')}
   else if(e.t==='wall')ctx.sfx('tap');
   else if(e.t==='serve'){big.textContent='';msg.textContent=''}
   else if(e.t==='void'){big.textContent=e.reason==='no-hit'?'공을 받아야 점수!':'패들을 움직여 받아야 점수!';msg.textContent=e.reason==='no-hit'?'상대가 놓쳤지만, 내가 공을 한 번 받아야 점수가 나요.':e.reason==='no-move-hit'?'상대가 놓쳤지만, 패들을 직접 움직여 공을 받아야 점수가 나요.':e.reason==='min-move'?'패들을 더 움직여야 점수가 나요.':'한동안 움직이지 않으면 점수가 나지 않아요.';testLog(ctx,'void',{gt:G.t,reason:e.reason})}}
  // 점수: 바뀐 만큼 한 번씩만 반영 (한 번 실점에 두 번 오르지 않음)
  if(G.me>seen.me){seen.me=G.me;big.textContent='득점!';ctx.sfx('ok');testLog(ctx,'point',{who:'me',me:G.me,ai:G.ai,gt:G.t});S.answerCorrect();ctx.hud()}
  if(G.me>=q.goal&&S.phase==='play'){testLog(ctx,'match',{win:true,match});S.succeed('goal')}
  if(G.ai>seen.ai){seen.ai=G.ai;big.textContent='실점…';ctx.sfx('bad');testLog(ctx,'point',{who:'ai',me:G.me,ai:G.ai,gt:G.t});
   if(G.ai>=q.goal&&S.phase==='play'){testLog(ctx,'match',{win:false,match});const res=S.answerWrong();if(res==='wait'){big.textContent='경기 패배';msg.textContent='이번 경기는 졌어요.'}else if(res==='ok'&&S.phase==='play')rematch()}}
  if(G.events.length>200){G.events.splice(0,G.events.length-100);lastEv=G.events.length}}   // 처리한 기록은 정리 (모두 처리한 뒤라 위치를 끝으로)
 /* 재경기: 새 경기 상태 (점수 0:0, 첫 서브 방향은 경기별 무작위 목록) */
 function rematch(){match++;G=PH.pongState(q,match);seen={me:0,ai:0};lastEv=0;trail=[];if(bot)bot=PH.pongBot(G,q,botOpt===true?{}:botOpt);S.setScore(0,'rematch');big.textContent='';msg.textContent='재경기! 공이 곧 출발해요.';testLog(ctx,'rematch',{match});score()}
 ctx.onRetry=()=>{rematch();ctx.hud()};let botOpt=null;
 const stepper=PH.createStepper({update:dt=>{if(ended||S.phase!=='play')return;if(bot)bot();G.step(dt);onEvents()}});
 if(rs&&rs.G&&Number.isFinite(rs.G.simT))stepper.setTime(rs.G.simT);
 function render(){const B=G.ball;me.setAttribute('x',(G.pad.x-q.padW/2).toFixed(1));me.setAttribute('y',PG.PY-PG.PH/2);ai.setAttribute('x',(G.aiPad.x-q.aiW/2).toFixed(1));ai.setAttribute('y',PG.AY-PG.PH/2);
  trail.unshift([B.x,B.y]);trail.length=Math.min(trail.length,9);trs.forEach((c,i)=>{const t=trail[i+1]||trail[trail.length-1];c.setAttribute('cx',t[0].toFixed(1));c.setAttribute('cy',t[1].toFixed(1))});
  ball.setAttribute('cx',B.x.toFixed(1));ball.setAttribute('cy',B.y.toFixed(1));const sp=B.v/q.v0;ball.classList.toggle('fast',sp>=1.5);ball.setAttribute('visibility',G.phase==='play'?'visible':'hidden');gTr.setAttribute('visibility',G.phase==='play'?'visible':'hidden');
  ball.style.setProperty('--hot',Math.min(1,(sp-1)).toFixed(2));
  // 서브 전 3초 준비: 3·2·1 (풀이 제한시간 아님)
  if(G.phase==='ready'&&!ended&&S.phase==='play'){const left=Math.ceil(G.readyUntil-G.t);if(left>=1&&left<=3&&!/득점|실점|점수|패배/.test(big.textContent))big.textContent=String(left)}
  else if(/^[123]$/.test(big.textContent))big.textContent='';
  // 6세: 공이 내 쪽으로 올 때 닿을 곳 예상 표시 (벽 반사 접기)
  if(q.guide&&G.phase==='play'&&B.vy<0){const ty=(B.y-(PG.PY+PG.PH/2+PG.BR))/(-B.vy);let x=B.x+B.vx*ty;const L=PG.BR,Rr=PG.W-PG.BR,span=Rr-L;const d=((x-L)%(2*span)+2*span)%(2*span);x=L+(d<=span?d:2*span-d);
   gl.setAttribute('x1',x.toFixed(1));gl.setAttribute('x2',x.toFixed(1));gd.setAttribute('cx',x.toFixed(1));gl.setAttribute('visibility','visible');gd.setAttribute('visibility','visible')}
  else{gl.setAttribute('visibility','hidden');gd.setAttribute('visibility','hidden')}
  score()}
 const loop=bindLoop(ctx,stepper,render);
 /* 입력: 화면 좌표 → 게임판 좌표. 마우스는 움직이면 따라오고, 손가락은 누른 채 끄는 동안만 (뗄 때는 움직이지 않음) */
 const toX=e=>{const ctm=svg.getScreenCTM();if(!ctm)return null;const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;return pt.matrixTransform(ctm.inverse()).x};
 let drag=false;
 ctx.scope.on(svg,'pointerdown',e=>{drag=true;try{svg.setPointerCapture(e.pointerId)}catch(_){}G.setTarget(toX(e));e.preventDefault()});
 // 마우스는 게임 영역 어디서든 좌우만 따라온다 (판 밖이면 끝에 멈춤). 손가락은 누른 채 끄는 동안만
 ctx.scope.on(ctx.area,'pointermove',e=>{if(e.pointerType==='mouse'||drag)G.setTarget(toX(e))});
 const up=()=>{drag=false};ctx.scope.on(svg,'pointerup',up);ctx.scope.on(svg,'pointercancel',up);
 const keys=new Set();const hold=()=>G.setHold(keys.has('ArrowRight')-keys.has('ArrowLeft'));
 ctx.scope.on(document,'keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();keys.add(e.key);hold()}});
 ctx.scope.on(document,'keyup',e=>{if(keys.delete(e.key))hold()});
 // 앱 전환·포커스 잃음: 누르고 있던 방향키·끌기 상태를 버린다 (keyup 이 오지 않아도 돌아왔을 때 패들이 혼자 움직이지 않게)
 const release=()=>{keys.clear();drag=false;hold();testLog(ctx,'release',{})};ctx.scope.on(root,'blur',release);ctx.scope.on(document,'visibilitychange',()=>{if(document.hidden)release()});
 ctx.onEnd=res=>{ended=true;big.textContent=res==='success'?'승리!':res==='fail'?'아쉬워요':'';testLog(ctx,'end',{res,me:G.me,ai:G.ai})};
 score();msg.textContent=q.pongRule==='moveHit'?'공이 곧 출발해요. 패들을 움직여 공을 받아야 점수가 나요!':q.requireHit?'공이 곧 출발해요. 패들로 공을 받아야 점수가 나요!':'공이 곧 출발해요. 패들을 좌우로 움직여요!';
 ctx.test={get frames(){return stepper.frames},get manual(){return loop.manual},get held(){return {keys:[...keys],drag,hold:G.hold}},run:loop.run,gap:loop.gap,to:loop.to,
  setTarget:x=>G.setTarget(x),autoplay:o=>{botOpt=o||null;bot=o?PH.pongBot(G,q,o===true?{}:o):null},events:()=>G.events.slice(-60),get match(){return match},
  state:()=>({t:+G.t.toFixed(4),phase:G.phase,me:G.me,ai:G.ai,rally:G.rally,hits:G.hits,ball:{x:+G.ball.x.toFixed(2),y:+G.ball.y.toFixed(2),vx:+G.ball.vx.toFixed(2),vy:+G.ball.vy.toFixed(2),v:+G.ball.v.toFixed(2)},
   pad:+G.pad.x.toFixed(2),target:+G.target.toFixed(2),aiPad:+G.aiPad.x.toFixed(2),over:G.over,maxSpeed:+G.maxSpeedSeen.toFixed(2),simT:+stepper.simT.toFixed(4),paused:stepper.paused})}}

const VW={'mg2:angle':viewAngle,'mg2:stacktower':viewStack,'mg2:pong':viewPong};
Object.entries(VW).forEach(([id,v])=>{const m=M.implOf(id);if(m)m.view=c=>{v(c);if(root.__R2TEST&&root.__m2)root.__m2.view=c.test||null}});
BP2.MG2PV={bindLoop};
})(window);
