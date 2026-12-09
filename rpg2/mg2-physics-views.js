/* 두뇌 RPG (Phase 27.5-4) · 물리·반응 게임 화면 (공통 화면 rpg2/mg2-ui.js 의 게임 영역 안에 그린다)
   - 물리 상태·판정은 rpg2/mg2-physics.js (순수). 여기서는 그리기와 입력만.
   - 화면 갱신: requestAnimationFrame. 물리는 고정 간격 실행기(createStepper)가 흐른 시간을 STEP 단위로 소비한다.
     한 프레임 최대 0.05초 반영, 화면이 숨겨지면 멈추고 돌아오면 다시 잰다 (백그라운드 복귀 시 순간 이동·건너뛴 충돌·중복 결과 없음).
   - 게임 좌표는 SVG viewBox 고정 좌표. 기기 픽셀·화면 크기가 바뀌어도 상태는 그대로이고 그림만 늘어나고 줄어든다.
   - 결과가 정해지면 게임 묶음(ctx.scope)이 루프·입력·타이머를 모두 정리한다.
   - 테스트(#bptest)에서만: window.__r2physManual = true 이면 rAF 대신 테스트가 프레임을 직접 넣는다 (ctx.test.run(ms, fps), gap(ms)). */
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
 if(!manual)ctx.scope.raf(ts=>{stepper.frame(ts);render();return true});else{stepper.frame(0);render()}
 return {manual,
  run(ms,fps){if(!manual)return 0;const f=1000/(fps||60);let n=0;for(let t=0;t<ms-1e-9;t+=f){clock+=f;n+=stepper.frame(clock);render()}return n},
  gap(ms){if(!manual)return 0;clock+=ms;const n=stepper.frame(clock);render();return n}}}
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
 const tg=q.targets.map((c,i)=>{const g=el('g',{class:'ph-tgt','data-i':i,transform:`translate(${c.x} ${c.y})`},W);
  [[1,'#e5484d'],[.66,'#fff'],[.33,'#e5484d']].forEach(([f,col])=>el('circle',{r:c.r*f,fill:col,stroke:'#2b2140','stroke-width':f===1?4:0},g));return g});
 const cannon=el('g',{class:'ph-cannon',transform:`translate(${AN.PX} ${AN.PY})`},W);
 const barrel=el('g',{class:'ph-barrel'},cannon);el('rect',{x:-4,y:-12,width:AN.BARREL+8,height:24,rx:8,fill:'#4b3f6b',stroke:'#2b2140','stroke-width':4},barrel);
 el('circle',{r:26,fill:'#7a5a3a',stroke:'#2b2140','stroke-width':4},cannon);el('circle',{r:7,fill:'#2b2140'},cannon);
 const ball=el('circle',{class:'ph-ball',r:AN.PR,fill:'#2b2140',visibility:'hidden'},W),fx=el('g',{class:'ph-fx'},W);
 function draw(){out.textContent=`${deg}°`;barrel.setAttribute('transform',`rotate(${deg})`);
  const gd=flight?null:PH.aimGuide(q,deg,done);guide.setAttribute('points',gd?ptsAttr(gd):'');guide.classList.toggle('dir',q.assist==='dir');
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
  testLog(ctx,'fire',{deg,hit:shot.hit,t:shot.t,shots:shots.length});draw();return true}
 function land(){const f=flight,h=f.shot.hit,at=f.shot.at;flight=null;ball.setAttribute('visibility','hidden');
  const all=gTrail.querySelectorAll('polyline');all.forEach(x=>x.classList.add('old'));el('polyline',{class:'ph-trail',points:ptsAttr(f.shot.pts)},gTrail);
  const hitT=h.type==='target';if(hitT){done.push(h.i);burst(q.targets[h.i].x,q.targets[h.i].y,'ph-pop',700);ctx.sfx('ok')}
  else if(h.type==='obstacle'){burst(at.x,at.y,'ph-spark',500);const o=W.querySelector(`.ph-obs[data-i="${h.i}"]`);if(o){o.classList.remove('hit');o.getBoundingClientRect();o.classList.add('hit')}ctx.sfx('bad')}
  else{burst(at.x,Math.max(at.y,AN.PR),'ph-dust',500);ctx.sfx('bad')}
  // 결과는 투사체가 멈춘 뒤에만 (마지막 발사의 결과가 정해지기 전에 실패 처리하지 않음). 마지막 발사로 모두 맞히면 성공 우선
  const r=S.submit(hitT);ctx.hud();testLog(ctx,'land',{hit:h,r,done:done.slice(),attempts:S.attempts});
  if(S.phase==='play')msg.textContent=hitT?`명중! 남은 목표물 ${q.targets.length-done.length}개`:h.type==='obstacle'?'장애물에 막혔어요. 지난 궤적을 보고 각도를 바꿔요.':'빗나갔어요. 지난 궤적을 보고 각도를 바꿔요.';
  draw()}
 const stepper=PH.createStepper({update:dt=>{if(!flight||ended)return;flight.t+=dt;if(flight.t>=flight.shot.t-1e-9)land()}});
 function render(){if(flight){const p=PH.posAt(flight.m,Math.min(flight.t,flight.shot.t));ball.setAttribute('cx',p.x.toFixed(1));ball.setAttribute('cy',p.y.toFixed(1))}}
 const loop=bindLoop(ctx,stepper,render);
 /* 마우스·터치 조준: 누른 채 움직이면 대포가 따라온다 (실제 조절 단위로 맞춤). 끌기만으로는 발사하지 않음 */
 let aiming=false;
 const aimAt=e=>{const ctm=svg.getScreenCTM();if(!ctm)return;const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const w=pt.matrixTransform(ctm.inverse());
  const a=Math.atan2((AN.H-w.y)-AN.PY,w.x-AN.PX)*180/Math.PI;let best=grid[0];for(const g of grid)if(Math.abs(g-a)<Math.abs(best-a))best=g;setAngle(best)};
 ctx.area.setAttribute('data-drag','');
 ctx.scope.on(svg,'pointerdown',e=>{if(flight||S.phase!=='play')return;aiming=true;try{svg.setPointerCapture(e.pointerId)}catch(_){}aimAt(e);e.preventDefault()});
 ctx.scope.on(svg,'pointermove',e=>{if(aiming)aimAt(e)});
 const stopAim=()=>{aiming=false};ctx.scope.on(svg,'pointerup',stopAim);ctx.scope.on(svg,'pointercancel',stopAim);
 ctx.scope.on(ctx.area,'click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.d)stepAngle(+b.dataset.d);else if(b.dataset.fire)fire()});
 ctx.scope.on(document,'keydown',e=>{if(e.repeat&&(e.key===' '||e.key==='Enter'))return;   // 길게 눌러 연속 발사 방지
  if(e.key==='ArrowLeft'||e.key==='ArrowDown'){e.preventDefault();stepAngle(-1)}else if(e.key==='ArrowRight'||e.key==='ArrowUp'){e.preventDefault();stepAngle(1)}
  else if((e.key===' '||e.key==='Enter')&&!(e.target&&e.target.closest&&e.target.closest('button'))){e.preventDefault();fire()}});
 ctx.onEnd=res=>{ended=true;flight=null;ball.setAttribute('visibility','hidden');draw();fireBtn.disabled=true;testLog(ctx,'end',{res})};
 draw();msg.textContent=q.assist==='full'?'점선이 날아갈 길이에요.':q.assist==='part'?'점선이 처음 날아갈 방향이에요.':q.assist==='dir'?'화살표가 발사 방향이에요.':'각도를 정하고 발사해요.';
 const solver=()=>PH.solveAngle(q);
 ctx.test={get deg(){return deg},get flying(){return !!flight},get done(){return done.slice()},get shots(){return shots.slice()},get grid(){return grid.slice()},
  get frames(){return stepper.frames},get simT(){return stepper.simT},get manual(){return loop.manual},
  setAngle,stepAngle,fire,run:loop.run,gap:loop.gap,next:()=>{let m=0;done.forEach(i=>m|=1<<i);return solver().next(m)},miss:minT=>grid.find(a=>{const s=PH.simulate(q,a,done);return s.hit.type!=='target'&&s.t>=(minT||0)}),
  state:()=>({deg,flying:!!flight,flightT:flight?+flight.t.toFixed(4):null,shotT:flight?+flight.shot.t.toFixed(4):null,done:done.slice(),shots:shots.slice(),simT:+stepper.simT.toFixed(4),paused:stepper.paused})}}

const VW={'mg2:angle':viewAngle};
Object.entries(VW).forEach(([id,v])=>{const m=M.implOf(id);if(m)m.view=c=>{v(c);if(root.__R2TEST&&root.__m2)root.__m2.view=c.test||null}});
BP2.MG2PV={bindLoop};
})(window);
