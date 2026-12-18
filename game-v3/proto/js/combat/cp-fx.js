/* D-30 전투 이펙트 라이브러리 — 캔버스 2장(무대 뒤·앞) + 생성 이펙트 그림(검정 배경 → 가산 합성) + 입자·궤적·충격파.
   시간은 전투 연출 시계(CP.clock)를 따른다 → 히트스톱 동안 함께 멈추고, 미니게임 시간·게임 전체 시간에는 영향 없음.
   품질: high / mid / low (입자 수·잔상·흐림), Reduced Motion: 번쩍임·흔들림 없음. */
(function(g){
'use strict';
const CP=g.CP=g.CP||{};
const IMG={};const ART=CP.ART_BASE||'../game/lab/gfx/art-cp/';
function img(key){if(!key)return null;let i=IMG[key];if(!i){i=new Image();i.decoding='async';i.src=(CP.ART&&CP.ART[key]?ART+CP.ART[key].f:ART+key+'.webp');IMG[key]=i}return i.complete&&i.naturalWidth?i:null}
CP.img=img;CP.preload=keys=>keys.forEach(k=>img(k));
const Q={high:{p:1,trail:1,blur:1},mid:{p:.6,trail:1,blur:0},low:{p:.3,trail:0,blur:0}};
const rnd=(a,b)=>a+Math.random()*(b-a);
const lerp=(a,b,t)=>a+(b-a)*t;
const EASE={lin:t=>t,out:t=>1-Math.pow(1-t,3),in:t=>t*t*t,io:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,back:t=>{const c=1.7;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)},pop:t=>t<.35?EASE.out(t/.35)*1.15:1.15-.15*EASE.out((t-.35)/.65)};
CP.EASE=EASE;

/* ---- 이펙트 층 ---- */
function Layer(stage){const front=document.createElement('canvas'),back=document.createElement('canvas');front.className='cp-cv front';back.className='cp-cv back';
 stage.appendChild(back);stage.appendChild(front);const L={front,back,fc:front.getContext('2d'),bc:back.getContext('2d'),items:[],parts:[],W:0,H:0,dpr:1,q:'high',rm:false,stats:{maxParts:0,frames:0,drawMs:0}};
 L.resize=()=>{const r=stage.getBoundingClientRect(),cam=CP.camScale||1;const w=stage.clientWidth||r.width,h=stage.clientHeight||r.height;const dpr=Math.min(L.q==='low'?1:L.q==='mid'?1.5:2,g.devicePixelRatio||1);
  if(w===L.W&&h===L.H&&dpr===L.dpr)return;L.W=w;L.H=h;L.dpr=dpr;for(const c of [front,back]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);c.style.width=w+'px';c.style.height=h+'px'}};
 L.add=it=>{it.t0=CP.clock.t;L.items.push(it);return it};
 L.particle=p=>{const max=L.q==='low'?120:L.q==='mid'?260:480;if(L.parts.length>=max)return;p.t0=CP.clock.t;L.parts.push(p);if(L.parts.length>L.stats.maxParts)L.stats.maxParts=L.parts.length};
 L.clear=()=>{L.items.length=0;L.parts.length=0;L.fc.setTransform(1,0,0,1,0,0);L.fc.clearRect(0,0,front.width,front.height);L.bc.setTransform(1,0,0,1,0,0);L.bc.clearRect(0,0,back.width,back.height)};
 L.draw=()=>{const t0=performance.now();const t=CP.clock.t;const {fc,bc,dpr}=L;
  for(const c of [fc,bc]){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,front.width,front.height);c.setTransform(dpr,0,0,dpr,0,0)}
  L.items=L.items.filter(it=>{const k=(t-it.t0)/it.ms;if(k>=1&&!it.hold)return false;const c=it.back?bc:fc;c.save();try{it.draw(c,Math.max(0,Math.min(1,k)),t-it.t0)}catch(e){}c.restore();return !(it.hold&&it.kill)});
  const dtS=CP.clock.dt/1000;
  L.parts=L.parts.filter(p=>{const age=t-p.t0;if(age>p.life)return false;const k=age/p.life;
   if(dtS>0){p.vx*=p.drag||1;p.vy=p.vy*(p.drag||1)+(p.grav||0)*dtS;p.x+=p.vx*dtS;p.y+=p.vy*dtS;if(p.spin)p.a=(p.a||0)+p.spin*dtS}
   const c=p.back?bc:fc;const al=(p.fade===false?1:1-k)*(p.alpha||1);if(al<=0.01)return true;c.globalAlpha=al;c.globalCompositeOperation=p.add===false?'source-over':'lighter';
   const s=p.size*(p.grow?lerp(1,p.grow,k):1);
   if(p.img){const im=img(p.img);if(im){c.save();c.translate(p.x,p.y);c.rotate(p.a||0);c.drawImage(im,-s/2,-s/2,s,s);c.restore()}}
   else if(p.shape==='streak'){const sp=Math.hypot(p.vx,p.vy)||1;c.strokeStyle=p.color;c.lineWidth=Math.max(1,s*.35);c.lineCap='round';c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx/sp*s*2.2,p.y-p.vy/sp*s*2.2);c.stroke()}
   else if(p.shape==='petal'){c.save();c.translate(p.x,p.y);c.rotate(p.a||0);c.fillStyle=p.color;c.beginPath();c.ellipse(0,0,s,s*.45,0,0,Math.PI*2);c.fill();c.restore()}
   else if(p.shape==='shard'){c.save();c.translate(p.x,p.y);c.rotate(p.a||0);c.fillStyle=p.color;c.beginPath();c.moveTo(0,-s);c.lineTo(s*.35,0);c.lineTo(0,s*.6);c.lineTo(-s*.35,0);c.closePath();c.fill();c.restore()}
   else if(p.shape==='rock'){c.globalCompositeOperation='source-over';c.save();c.translate(p.x,p.y);c.rotate(p.a||0);c.fillStyle=p.color;c.strokeStyle='#3b2a1a';c.lineWidth=1.5;c.beginPath();c.moveTo(-s*.5,-s*.2);c.lineTo(-s*.1,-s*.5);c.lineTo(s*.45,-s*.3);c.lineTo(s*.5,s*.25);c.lineTo(0,s*.5);c.lineTo(-s*.45,s*.3);c.closePath();c.fill();c.stroke();c.restore()}
   else if(p.shape==='smoke'){c.globalCompositeOperation='source-over';const gr=c.createRadialGradient(p.x,p.y,0,p.x,p.y,s);gr.addColorStop(0,p.color);gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.beginPath();c.arc(p.x,p.y,s,0,Math.PI*2);c.fill()}
   else {const gr=c.createRadialGradient(p.x,p.y,0,p.x,p.y,s);gr.addColorStop(0,p.core||'#fff');gr.addColorStop(.35,p.color);gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.beginPath();c.arc(p.x,p.y,s,0,Math.PI*2);c.fill()}
   return true});
  fc.globalAlpha=1;bc.globalAlpha=1;fc.globalCompositeOperation='source-over';bc.globalCompositeOperation='source-over';
  L.stats.frames++;L.stats.drawMs+=performance.now()-t0};
 return L}
CP.Layer=Layer;

/* ---- 그리기 부품 (모두 L.add 로 시계에 묶임) ---- */
const FX={};CP.FX=FX;
/* 생성 이펙트 그림: 가산 합성(additive) 또는 일반 */
FX.sprite=(L,o)=>L.add({ms:o.ms||400,back:o.back,hold:o.hold,draw(c,k){const im=img(o.key);if(!im)return;const e=(o.ease||EASE.out)(k);
 const s=(o.size||100)*lerp(o.s0==null?.6:o.s0,o.s1==null?1.1:o.s1,e);const al=o.alpha!=null?o.alpha:(k<.25?k/.25:k>.6?Math.max(0,1-(k-.6)/.4):1);
 const x=typeof o.x==='function'?o.x(k):o.x,y=typeof o.y==='function'?o.y(k):o.y;c.globalAlpha=al*(o.op||1);c.globalCompositeOperation=o.normal?'source-over':'lighter';
 c.translate(x,y);c.rotate((o.rot||0)+(o.spin||0)*k);c.scale(o.flip?-1:1,o.sy||1);const ar=im.naturalHeight/im.naturalWidth;const w=s,h=s*ar*(o.squash||1);c.drawImage(im,-w*(o.ax==null?.5:o.ax),-h*(o.ay==null?.5:o.ay),w,h)}});
/* 무기 궤적 (호): 실제 무기 끝이 지나가는 원호. 앞부분 밝고 꼬리 투명 */
FX.arc=(L,o)=>L.add({ms:o.ms||260,draw(c,k){const e=EASE.out(Math.min(1,k/.55)),fade=k<.55?1:1-(k-.55)/.45;const a1=lerp(o.a0,o.a1,e),span=(o.a1-o.a0);const seg=24;
 c.globalCompositeOperation='lighter';c.lineCap='round';c.translate(o.x,o.y);c.scale(1,o.sy||1);
 for(let i=0;i<seg;i++){const t0=i/seg,t1=(i+1)/seg;const aa=lerp(a1-span*.85,a1,t0),ab=lerp(a1-span*.85,a1,t1);if((span>0&&aa<o.a0)||(span<0&&aa>o.a0))continue;
  c.globalAlpha=fade*t1*(o.alpha||1);c.strokeStyle=o.color||'#cfe9ff';c.lineWidth=(o.w||16)*lerp(.15,1,t1);c.beginPath();c.arc(0,0,o.r,aa,ab,span<0);c.stroke();
  c.globalAlpha=fade*t1;c.strokeStyle='#fff';c.lineWidth=(o.w||16)*lerp(.05,.35,t1);c.beginPath();c.arc(0,0,o.r,aa,ab,span<0);c.stroke()}}});
/* 직선 궤적 (섬광검·화살 꼬리·번개) */
FX.line=(L,o)=>L.add({ms:o.ms||300,back:o.back,draw(c,k){const grow=Math.min(1,k/(o.growK||.25)),fade=k<(o.holdK||.4)?1:1-(k-(o.holdK||.4))/(1-(o.holdK||.4));const x1=lerp(o.x0,o.x1,EASE.out(grow)),y1=lerp(o.y0,o.y1,EASE.out(grow));
 c.globalCompositeOperation='lighter';c.lineCap='round';c.globalAlpha=fade;c.strokeStyle=o.color||'#ffe9a8';c.lineWidth=o.w||10;c.shadowColor=o.color||'#ffe9a8';c.shadowBlur=o.blur||0;c.beginPath();c.moveTo(o.x0,o.y0);c.lineTo(x1,y1);c.stroke();
 c.strokeStyle='#fff';c.lineWidth=(o.w||10)*.35;c.beginPath();c.moveTo(o.x0,o.y0);c.lineTo(x1,y1);c.stroke()}});
/* 번개/균열: 지그재그 선 */
FX.zig=(L,o)=>{const pts=[];const n=o.n||9;for(let i=0;i<=n;i++){const t=i/n;pts.push([lerp(o.x0,o.x1,t)+(i&&i<n?rnd(-1,1)*(o.jx||0):0),lerp(o.y0,o.y1,t)+(i&&i<n?rnd(-1,1)*(o.jy||12):0)])}
 return L.add({ms:o.ms||420,back:o.back,draw(c,k){const grow=Math.min(1,k/(o.growK||.35)),fade=k<.5?1:1-(k-.5)/.5;const m=Math.max(1,Math.ceil(grow*n));c.globalCompositeOperation='lighter';c.lineJoin='round';c.lineCap='round';
  for(const [w,col,al] of [[o.w||8,o.color||'#ffb347',.85],[(o.w||8)*.35,'#fff',1]]){c.globalAlpha=fade*al;c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<=m;i++)c.lineTo(pts[i][0],pts[i][1]);c.stroke()}}})};
/* 충격파 고리 (지면이면 납작) */
FX.ring=(L,o)=>L.add({ms:o.ms||420,back:o.back,draw(c,k){const e=EASE.out(k);c.globalCompositeOperation='lighter';c.globalAlpha=(1-k)*(o.alpha||1);c.strokeStyle=o.color||'#fff';c.lineWidth=(o.w||8)*(1-k*.7);
 c.beginPath();c.ellipse(o.x,o.y,(o.r0||8)+(o.r||80)*e,((o.r0||8)+(o.r||80)*e)*(o.sy||1),0,0,Math.PI*2);c.stroke()}});
/* 원형 섬광 */
FX.glow=(L,o)=>L.add({ms:o.ms||300,back:o.back,hold:o.hold,draw(c,k){const e=o.inK?Math.min(1,k/o.inK):1;const al=(o.hold?1:k<.3?k/.3:1-(k-.3)/.7)*(o.alpha||1)*e;const r=(o.r||60)*lerp(o.s0||.5,o.s1||1.2,EASE.out(k));
 const x=typeof o.x==='function'?o.x(k):o.x,y=typeof o.y==='function'?o.y(k):o.y;c.globalCompositeOperation='lighter';c.globalAlpha=al;const gr=c.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,o.core||'#fff');gr.addColorStop(.3,o.color||'#ffd36b');gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}});
/* 화면 전체 색 (번쩍임·어두워짐) — RM 이면 약하게 */
FX.screen=(L,o)=>L.add({ms:o.ms||200,hold:o.hold,draw(c,k){const al=(o.hold?Math.min(1,k*4):k<.2?k/.2:1-(k-.2)/.8)*(o.alpha||.5)*(L.rm?.25:1);c.globalCompositeOperation=o.mode||'source-over';c.globalAlpha=al;c.fillStyle=o.color||'#fff';c.fillRect(0,0,L.W,L.H)}});
/* 집중선 */
FX.speed=(L,o)=>{const rays=Array.from({length:L.q==='low'?18:40},()=>({a:rnd(0,Math.PI*2),w:rnd(1,4),r0:rnd(.25,.45)}));return L.add({ms:o.ms||600,draw(c,k){const al=(k<.2?k/.2:1-(k-.2)/.8)*(o.alpha||.6);c.globalCompositeOperation='lighter';c.strokeStyle=o.color||'#fff';
 const R=Math.hypot(L.W,L.H);for(const r of rays){c.globalAlpha=al*rnd(.5,1);c.lineWidth=r.w;c.beginPath();c.moveTo(o.x+Math.cos(r.a)*R*r.r0*(1-k*.3),o.y+Math.sin(r.a)*R*r.r0*(1-k*.3));c.lineTo(o.x+Math.cos(r.a)*R,o.y+Math.sin(r.a)*R);c.stroke()}}})};
/* 마법진: 생성 그림을 바닥(납작)이나 공중에 회전 */
FX.circle=(L,o)=>FX.sprite(L,Object.assign({s0:.2,s1:1,ease:EASE.back,spin:o.spin==null?1.2:o.spin,sy:o.sy||.38},o));

/* ---- 입자 묶음 ---- */
const P={};CP.P=P;
P.burst=(L,o)=>{const n=Math.round((o.n||20)*Q[L.q].p);for(let i=0;i<n;i++){const a=(o.dir!=null?o.dir+rnd(-(o.spread||Math.PI),(o.spread||Math.PI)):rnd(0,Math.PI*2)),sp=rnd(o.sp0||80,o.sp1||320);
 L.particle({x:o.x+rnd(-(o.jx||0),o.jx||0),y:o.y+rnd(-(o.jy||0),o.jy||0),vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,size:rnd(o.s0||3,o.s1||8),life:rnd(o.l0||250,o.l1||600),color:o.color||'#ffd36b',core:o.core,grav:o.grav||0,drag:o.drag||.95,shape:o.shape,img:o.img,spin:o.spin?rnd(-o.spin,o.spin):0,a:rnd(0,6.28),grow:o.grow,add:o.add,back:o.back,alpha:o.alpha})}};
/* 에너지 집결: 바깥에서 한 점으로 모임 */
P.converge=(L,o)=>{const n=Math.round((o.n||24)*Q[L.q].p);for(let i=0;i<n;i++){const a=rnd(0,Math.PI*2),r=rnd(o.r0||60,o.r||120),life=rnd(o.l0||280,o.ms||450);
 const x=o.x+Math.cos(a)*r,y=o.y+Math.sin(a)*r*(o.sy||1);L.particle({x,y,vx:(o.x-x)/(life/1000),vy:(o.y-y)/(life/1000),size:rnd(o.s0||2,o.s1||5),life,color:o.color||'#9fe8ff',shape:o.shape||'streak',drag:1,fade:false,alpha:.9})}};
/* 위로 오르는 기운 (회복·버프·오라) */
P.rise=(L,o)=>{const n=Math.round((o.n||16)*Q[L.q].p);for(let i=0;i<n;i++)L.particle({x:o.x+rnd(-o.w/2,o.w/2),y:o.y+rnd(-6,6),vx:rnd(-10,10),vy:-rnd(o.sp0||60,o.sp1||160),size:rnd(o.s0||3,o.s1||7),life:rnd(400,o.life||900),color:o.color||'#b7ffcf',shape:o.shape,drag:.99,back:o.back})};
/* 이동 꼬리: 투사체가 지나가며 남기는 입자 (매 프레임 호출) */
P.trail=(L,o)=>{if(Math.random()>Q[L.q].p*(o.rate||1))return;L.particle({x:o.x+rnd(-3,3),y:o.y+rnd(-3,3),vx:rnd(-20,20)+(o.vx||0),vy:rnd(-20,20)+(o.vy||0),size:rnd(o.s0||3,o.s1||8),life:rnd(150,o.life||380),color:o.color||'#ffb347',core:o.core,shape:o.shape,drag:.9,spin:o.spin,img:o.img})};
})(window);
