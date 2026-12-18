/* D-21 Skill Presentation Engine — 전투 엔진과 분리된 연출 전용 층.
   - 입력: 전투 엔진(BP2.BATTLE)이 이미 결정·반영한 결과(res: hits·status·outcome, mres: tier·dmg). 연출은 숫자를 만들거나 바꾸지 않는다.
   - 시계(CP.clock): 전투 무대 연출만의 시간. 히트스톱은 이 시계만 멈춘다 (미니게임 제한 시간·게임 시간·방어 게이지와 무관).
   - 스킵: 남은 대기를 즉시 끝내고 표시 이벤트(피해 숫자·처치)는 정확히 한 번씩만 보낸다. 백그라운드 전환 때도 자동 스킵.
   - 단계: anticipation · cut_in · charge · approach · cast · release · travel · impact · hit_reaction · damage_display · aftermath · recovery · return · complete */
(function(g){
'use strict';
const CP=g.CP=g.CP||{};const {EASE,FX,P}=CP;
const lerp=(a,b,t)=>a+(b-a)*t;
CP.PHASES=['anticipation','cut_in','charge','approach','cast','release','travel','impact','hit_reaction','damage_display','aftermath','recovery','return','complete'];
/* ---------- 시계 ---------- */
const clock=CP.clock={t:0,dt:0,rate:1,paused:false,step:0,skipping:false,stopUntil:0,waits:[],tweens:[],hooks:new Set(),raf:0,last:0,
 fps:{n:0,acc:0,samples:[],worst:0}};
function tick(now){clock.raf=requestAnimationFrame(tick);let rdt=Math.min(100,now-(clock.last||now));clock.last=now;
 let dt=0;if(clock.paused){if(clock.step>0){clock.step--;if(clock.stopFrames>0){clock.stopFrames--;clock.frozen=1}else{dt=1000/60;clock.frozen=0}}}else if(now<clock.stopUntil)dt=0;else dt=rdt*clock.rate;
 if(clock.skipping)dt=Math.max(dt,1000);clock.dt=dt;clock.t+=dt;
 if(rdt>0){clock.fps.n++;clock.fps.acc+=rdt;if(rdt>clock.fps.worst)clock.fps.worst=rdt;if(clock.fps.acc>=1000){clock.fps.samples.push(Math.round(clock.fps.n*1000/clock.fps.acc));if(clock.fps.samples.length>120)clock.fps.samples.shift();clock.fps.n=0;clock.fps.acc=0}}
 runTweens();resolveWaits();for(const h of clock.hooks){try{h(dt)}catch(e){}}if(CP.layer)CP.layer.draw();applyCam();if(CP.actors)CP.actors.forEach(a=>a.apply());if(CP.post)try{CP.post(dt)}catch(e){console.error('[ACX post]',e)}}
function resolveWaits(){if(!clock.waits.length)return;const now=clock.t;const keep=[];for(const w of clock.waits){if(clock.skipping||now>=w.at)w.res();else keep.push(w)}clock.waits=keep}
function runTweens(){if(!clock.tweens.length)return;const keep=[];for(const tw of clock.tweens){const k=clock.skipping?1:Math.min(1,(clock.t-tw.t0)/tw.ms);const e=tw.ease(k);
  for(const p in tw.to)tw.obj[p]=lerp(tw.from[p],tw.to[p],tw.yoyo?Math.sin(e*Math.PI):e);if(tw.onK)tw.onK(k);if(k>=1){if(tw.yoyo)for(const p in tw.to)tw.obj[p]=tw.from[p];tw.res()}else keep.push(tw)}clock.tweens=keep}
CP.wait=ms=>clock.skipping||!(ms>0)?Promise.resolve():new Promise(res=>clock.waits.push({at:clock.t+ms,res}));
CP.tween=(obj,to,ms,ease,o)=>new Promise(res=>{const from={};for(const p in to)from[p]=obj[p]==null?0:obj[p];if(clock.skipping||!(ms>0)){if(!(o&&o.yoyo))Object.assign(obj,to);return res()}
 clock.tweens.push({obj,from,to,ms,ease:typeof ease==='function'?ease:(EASE[ease]||EASE.out),t0:clock.t,res,yoyo:o&&o.yoyo,onK:o&&o.onK})});
CP.start=()=>{if(!clock.raf){clock.last=performance.now();clock.raf=requestAnimationFrame(tick)}};
CP.stop=()=>{cancelAnimationFrame(clock.raf);clock.raf=0;clock.waits.forEach(w=>w.res());clock.waits=[];clock.tweens.forEach(t=>t.res());clock.tweens=[];clock.hooks.clear()};
CP.hitstop=ms=>{if(g.ACX&&g.ACX.opts)ms*=g.ACX.opts.hitstopMul;if(clock.skipping||CP.opts.rm||!(ms>0))return;if(g.ACX&&g.ACX.onHitstop)g.ACX.onHitstop(ms);if(clock.paused){clock.stopFrames=Math.max(clock.stopFrames||0,Math.round(ms/(1000/60)))}else clock.stopUntil=Math.max(clock.stopUntil,performance.now()+ms*(1/Math.max(.25,clock.rate)));CP.stats.hitstops.push(ms)};
CP.stats={hitstops:[],presentations:0,errors:0,skips:0,maxMs:0};
CP.opts={q:'high',rm:false,sfx:true,cutin:true,showChar:true,showFx:true};
/* ---------- 카메라 (무대 층만) ---------- */
const cam=CP.cam={z:1,x:0,y:0,sx:0,sy:0,el:null};
function applyCam(){if(!cam.el)return;const z=CP.opts.rm?1:cam.z,x=CP.opts.rm?0:cam.x,y=CP.opts.rm?0:cam.y;cam.el.style.transform=`translate(${(x+cam.sx).toFixed(1)}px,${(y+cam.sy).toFixed(1)}px) scale(${z.toFixed(4)})`;CP.camScale=z}
CP.shake=(px,ms)=>{if(CP.opts.rm||clock.skipping)return Promise.resolve();const t0=clock.t,dur=ms||260;const h=()=>{const k=(clock.t-t0)/dur;if(k>=1){cam.sx=cam.sy=0;clock.hooks.delete(h);return}const a=px*(1-k);cam.sx=(Math.random()*2-1)*a;cam.sy=(Math.random()*2-1)*a*.6};clock.hooks.add(h);return CP.wait(dur)};
CP.camTo=(o,ms)=>CP.tween(cam,{z:o.z==null?1:o.z,x:o.x||0,y:o.y||0},ms||300,'io');
/* ---------- 행동 주체 (캐릭터·몬스터 그림 층만 움직임, 이름·HP·상태 표시는 그대로) ---------- */
function Actor(el,o){const a={el,id:el.dataset.uid,kind:o.kind,cls:o.cls,mon:o.mon,x:0,y:0,rot:0,sx:1,sy:1,alpha:1,bright:0,facing:o.facing||'right',key:el.dataset.k,acting:false,dead:false};
 a.body=el.querySelector('.body');a.spr=el.querySelector('.spr');
 a.apply=()=>{const flip=CP.flipFor(a.key,a.facing);CP.syncBox(a,flip);
  el.style.transform=a.x||a.y?`translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`:'';
  a.body.style.transform=`rotate(${a.rot.toFixed(2)}deg) scale(${((flip?-1:1)*a.sx).toFixed(3)},${a.sy.toFixed(3)})`;a.body.style.opacity=a.alpha<1?a.alpha.toFixed(3):'';
  a.spr.style.filter=a.bright>0.01?`brightness(${(1+a.bright*2.2).toFixed(2)}) saturate(${(1-a.bright*.6).toFixed(2)})`:'';el.classList.toggle('acting',a.acting)};
 a.pose=name=>{const k=o.poseKey(name);if(k&&k!==a.key){o.setPose(el,k);a.key=k}return a};
 a.face=t=>{if(t)a.facing=(CP.geo(t).foot.x>=CP.geo(a).foot.x)?'right':'left';return a};
 a.reset=()=>{a.x=a.y=a.rot=0;a.sx=a.sy=a.alpha=1;a.bright=0;a.acting=false;a.facing=o.facing||'right'};
 return a}
CP.Actor=Actor;
/* 2026-12-15: 터치 영역(버튼 상자)을 보이는 그림 위에 둔다. 상자 가운데 = 접지점 + ax (그림이 반전되면 반대쪽).
   몸·그림자·선택 타원은 상자 안에서 --ax 만큼 되돌려 접지점에 둔다 (screens·android-fix.css). DOM·PixiJS 두 경로 공통 */
CP.syncBox=(a,flip)=>{const m=a.el._m;if(!m)return;const ax=(flip?-1:1)*(m.ax||0);if(a._ax!==ax){a._ax=ax;a.el.style.setProperty('--ax',ax.toFixed(1)+'px')}};
/* 무대 좌표: 발 위치 + 그림의 실제 보이는 영역 기준 (카메라 배율 영향 없음: offset 기준) */
CP.geo=a=>{const el=a.el,act=el.offsetParent;const fx=(act?act.offsetLeft:0)+el.offsetLeft+a.x,fy=(act?act.offsetTop:0)+el.offsetTop+a.y;
 const m=el._m||{b:{x0:0,y0:0,x1:1,y1:1,cx:.5},iw:100,ih:100};const b=m.b;const nf=CP.faceOf(a.key);const flip=CP.flipFor(a.key,a.facing);
 /* 2026-12-15: 기준점 = 그림의 실제 접지점(m.fx·m.fy), 없으면 보이는 영역 아래 가운데 */const fx0=m.fx!=null?m.fx:b.cx,fy0=m.fy!=null?m.fy:b.y1;
 const pt=(u,v)=>{let lx=(u-fx0)*m.iw*a.sx,ly=(v-fy0)*m.ih*a.sy;if(flip)lx=-lx;return {x:fx+lx,y:fy+ly}};
 const w=(b.x1-b.x0)*m.iw*a.sx,h=(fy0-b.y0)*m.ih*a.sy;const c=pt(b.cx,(b.y0+b.y1)/2);
 const dir=a.facing==='right'?1:-1;const og=CP.originOf(a.key)||[.9,.42];const front=pt(nf==='left'?b.x1-og[0]*(b.x1-b.x0):b.x0+og[0]*(b.x1-b.x0),b.y0+og[1]*(b.y1-b.y0));
 return {foot:{x:fx,y:fy},c,top:{x:c.x,y:fy-h},w,h,dir,hand:front,hit:{x:c.x,y:fy-h*.55},box:{x0:c.x-w/2,x1:c.x+w/2,y0:fy-h,y1:fy}}};
/* ---------- 표시 사건: 피해 숫자·HP 바·처치 — 실제 결과를 정확히 한 번 ---------- */
function Ledger(res,ctx){const shown=new Set();const L={res,ctx,
 show(h,o){const i=res.hits.indexOf(h);if(i<0||shown.has(i))return false;shown.add(i);ctx.onHit(h,o||{});return true},
 rest(){res.hits.forEach(h=>L.show(h,{late:true}))},count:()=>shown.size};return L}
CP.Ledger=Ledger;
/* ---------- 피격 반응 (강도별) ---------- */
CP.react=async(T,a,h,o)=>{o=o||{};const st=h&&h.miss?'miss':h&&h.crit?'crit':o.strength||'normal';const dir=o.dir||(a.facing==='left'?1:-1);
 if(st==='miss'){a.pose('ready');await CP.tween(a,{x:dir*18,y:-6},90,'out');await CP.tween(a,{x:0,y:0},200,'out');return}
 const K={light:[6,.5,'hit',80],normal:[12,.8,'hit',110],heavy:[22,1,'hitBig',150],crit:[30,1,'hitBig',170],ult:[34,1,'hitBig',190]}[st]||[12,.8,'hit',110];
 a.acting=true;a.pose(K[2]);a.bright=K[1];CP.tween(a,{bright:0},K[3]+60,'lin');
 await CP.tween(a,{x:dir*K[0],rot:dir*(st==='light'?2:5),sy:st==='light'?.97:.92,sx:1.04},70,'out');
 if(st==='crit'||st==='ult'){P.burst(T.L,{x:CP.geo(a).hit.x,y:CP.geo(a).hit.y,n:10,color:'#ffe27a',shape:'shard',sp0:120,sp1:260,l1:380})}
 await CP.tween(a,{x:0,rot:0,sy:1,sx:1},K[3]+120,'out')};
/* ---------- 컷인 (필살기) ---------- */
CP.cutin=async(T,o)=>{if(!CP.opts.cutin||clock.skipping)return;const st=T.stage;const d=document.createElement('div');d.className='cp-cutin '+(o.cls||'');
 const key=o.img;const src=key&&CP.ART&&CP.ART[key]?(CP.ART_BASE+CP.ART[key].f):'';
 d.innerHTML=`<div class="band"><i class="lines"></i>${src?`<img class="por" src="${src}" alt="">`:''}<div class="nm"><small>${o.tag||'필살기'}</small><b>${o.name}</b></div></div>`;st.appendChild(d);
 const s={k:0};const ms=CP.opts.rm?420:(o.ms||620);const h=()=>{const k=s.k;const inK=Math.min(1,k/.22),outK=k>.78?(k-.78)/.22:0;
  d.style.setProperty('--in',inK.toFixed(3));d.style.setProperty('--out',outK.toFixed(3))};clock.hooks.add(h);h();
 await CP.tween(s,{k:1},ms,'lin');clock.hooks.delete(h);d.remove()};
CP.label=(T,a,text,cls)=>T.ctx.pop(a.el,text,cls||'skill');
/* ---------- 한 번의 연출 실행 ---------- */
let current=null;CP.busy=()=>!!current;
CP.skip=()=>{if(!current)return;clock.skipping=true;CP.stats.skips++;resolveWaits();runTweens()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&current)CP.skip()});
CP.run=async(kind,ctx,fn,meta)=>{const T={kind,ctx,L:CP.layer,stage:ctx.stage,log:[],t0:clock.t,r0:performance.now(),meta:meta||{}};
 /* 화면을 떠난 뒤(무대 없음)·탭이 숨겨진 상태: 연출 없이 결과만 한 번씩 반영 */
 if(!CP.layer||!(ctx.stage&&ctx.stage.isConnected)||document.hidden){if(ctx.ledger)ctx.ledger.rest();Object.assign(T,{ms:0,realMs:0,skipped:true,noStage:!CP.layer});T.log.push({phase:'complete',t:0});CP.stats.skips++;CP.last=T;return T}
 T.phase=n=>{T.log.push({phase:n,t:Math.round(clock.t-T.t0)});if(ctx.onPhase)ctx.onPhase(n)};
 T.sfx=(id,o)=>{if(CP.opts.sfx&&!clock.skipping){(T.sounds=T.sounds||[]).push({id,t:Math.round(clock.t-T.t0)});ctx.snd(id,o)}};
 T.wait=CP.wait;T.hitstop=CP.hitstop;T.shake=CP.shake;
 current=T;CP.cur=T;CP.stats.presentations++;const guard=setTimeout(()=>{if(current===T)CP.skip()},12000);
 try{await fn(T)}catch(e){CP.stats.errors++;console.error('[CP]',e);T.error=String(e&&e.stack||e)}
 finally{clearTimeout(guard);if(ctx.ledger)ctx.ledger.rest();T.phase('complete');T.ms=Math.round(clock.t-T.t0);T.realMs=Math.round(performance.now()-T.r0);T.skipped=clock.skipping;
  clock.skipping=false;cam.z=1;cam.x=cam.y=0;cam.sx=cam.sy=0;(CP.actors||[]).forEach(a=>{if(!a.dead){a.reset();a.apply()}});
  if(T.skipped&&CP.layer)CP.layer.clear();if(g.ACX&&g.ACX.endPresentation)g.ACX.endPresentation(T.skipped);current=null;CP.stats.maxMs=Math.max(CP.stats.maxMs,T.ms);CP.last=T}
 return T};
})(window);
