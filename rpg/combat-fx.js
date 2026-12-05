/* 두뇌 놀이터 · 전투 연출 엔진 (Phase 17)
   - 전투 로직(체력·피해·보상)은 index.html의 battle()이 정한다. 여기서는 "보이는 것"만 다룬다.
   - 연출이 실패하거나 멈춰도 전투가 멈추지 않도록, 모든 그리기는 try/catch로 감싸고 BPFX.safe()로 시간 제한을 둔다.
   - 그림 파일이 없어도 캔버스 벡터·파티클로 그린다. assets에 fx.* 그림이 들어오면 그 그림을 먼저 쓴다(BPFX.img).
   순서: rpg/combat-fx.js → rpg/combat-audio.js → rpg/skill-fx.js → rpg/monster-fx.js → rpg/boss-fx.js → index.html 본문 */
(function(g){
 const FX=g.BPFX=g.BPFX||{};
 const TAU=Math.PI*2,rand=(a,b)=>a+Math.random()*(b-a);
 FX.rand=rand;FX.TAU=TAU;
 /* ---------- 설정 (index.html이 bind로 연결) ---------- */
 const cfg={opt:()=>({gfx:'high',shake:true,reduce:false,fast:false}),sound:()=>true,vol:()=>({sfx:.8,bgm:.3}),speed:1,img:()=>null};
 FX.bind=o=>Object.assign(cfg,o);FX.cfg=cfg;
 /* 그래픽 품질 3단계: 파티클 비율, 동시에 살아 있는 파티클 최대 수, 잔상 수, 빛 번짐 */
 FX.QUALITY={high:{q:1,maxP:700,ghosts:3,glow:true},mid:{q:.6,maxP:320,ghosts:2,glow:true},low:{q:.3,maxP:120,ghosts:0,glow:false}};
 FX.quality=()=>FX.QUALITY[(cfg.opt()||{}).gfx]||FX.QUALITY.high;
 const reduceSys=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
 FX.reduce=()=>!!((cfg.opt()||{}).reduce||reduceSys());
 /* 시간 배율: '전투 연출 빠르게'는 모든 연출을 0.6배 시간으로 */
 FX.timeMul=()=>(cfg.opt()||{}).fast?.6:1;
 /* 그림 에셋 (선택): fx.* 키가 있으면 이미지, 없으면 null → 캔버스 그림 */
 FX.img=k=>{try{return cfg.img(k)}catch(e){return null}};
 /* 연출 안전망: 오류가 나도, 너무 오래 걸려도 전투는 다음 단계로 간다 */
 FX.stats={errors:0,timeouts:0,scenes:0,lastErr:''};
 FX.safe=(p,ms)=>new Promise(res=>{let done=false;const fin=()=>{if(!done){done=true;clearTimeout(t);res()}};
  const t=setTimeout(()=>{if(!done){FX.stats.timeouts++;fin()}},Math.max(800,ms*(cfg.speed||1)*FX.timeMul()));
  try{Promise.resolve(typeof p==='function'?p():p).then(fin,e=>{FX.err(e);fin()})}catch(e){FX.err(e);fin()}});
 FX.err=e=>{FX.stats.errors++;FX.stats.lastErr=String(e&&e.message||e);try{console.warn('[BPFX]',e)}catch(_){}};

 /* ---------- 장면 확장: makeScene이 만든 sc에 붙인다 ---------- */
 FX.attach=sc=>{
  const Q=FX.quality();sc.Q=Q;sc.pool=[];sc.cam={z:1,x:sc.W/2,y:sc.H/2};sc.skipping=false;sc.lastFlash=0;
  FX.stats.scenes++;
  /* 파티클 풀: 다 쓴 파티클 객체를 버리지 않고 다시 쓴다 (GC 줄이기) */
  sc.P=o=>{const Q=sc.Q;if(Q.q<1&&Math.random()>Q.q)return null;if(sc.parts.length>=Q.maxP)return null;
   const p=sc.pool.pop()||{};p.vx=0;p.vy=0;p.g=0;p.r=4;p.life=0;p.max=.6;p.col='#fff';p.kind='dot';p.grow=0;p.rot=0;p.vr=0;p.fade=true;p.drag=0;p.add=false;p.orb=null;
   Object.assign(p,o);sc.parts.push(p);return p};
  /* 느린 기기 자동 조절: 2초쯤 지켜보고 느린 프레임(30fps 아래)이 많으면 이 전투에서만 한 단계 낮춘다 (저장된 설정은 그대로) */
  sc.adapt=()=>{if(sc.frames-(sc.adaptAt||0)<90)return;const f=sc.frames-(sc.adaptAt||0),sl=sc.slow-(sc.adaptSlow||0);sc.adaptAt=sc.frames;sc.adaptSlow=sc.slow;
   if(sl/f>.3&&sc.Q!==FX.QUALITY.low){sc.Q=sc.Q===FX.QUALITY.high?FX.QUALITY.mid:FX.QUALITY.low;sc.autoQ=(sc.autoQ||0)+1;FX.stats.autoQ=(FX.stats.autoQ||0)+1}};
  sc.skip=()=>{sc.skipping=true;sc.tw.forEach(w=>{w.d=Math.min(w.d,w.e+.02)});sc.fx.forEach(f=>{if(f.max>.3&&!f.keep)f.life=Math.max(f.life,f.max-.2)})};
  sc.unskip=()=>{sc.skipping=false};
  sc.zoom=(z,x,y,ms)=>{if(FX.reduce()||!(cfg.opt()||{}).shake&&z>1.06)z=Math.min(z,1.04);const c0={...sc.cam};return sc.tween(ms||250,k=>{const e=1-Math.pow(1-k,3);sc.cam.z=c0.z+(z-c0.z)*e;sc.cam.x=c0.x+(x-c0.x)*e;sc.cam.y=c0.y+(y-c0.y)*e})};
  sc.camReset=ms=>sc.zoom(1,sc.W/2,sc.H/2,ms||300);
  /* 번쩍임은 약하게, 자주 반복하지 않게 (광과민 배려). '움직임 줄이기'면 끔 */
  sc.flashSafe=(v,col)=>{if(FX.reduce())return;const now=performance.now();if(now-sc.lastFlash<350)v*=.4;sc.lastFlash=now;sc.flash=Math.max(sc.flash,Math.min(.4,v));sc.flashCol=col||'#fff'};
  const sh0=sc.doShake;sc.doShake=v=>{if(FX.reduce())return;sh0(v)};
  return sc};

 /* 장면 프레임: 파티클 갱신·그리기 (풀로 회수) */
 FX.drawParts=(c,sc,dt)=>{const ps=sc.parts;let j=0;
  for(let i=0;i<ps.length;i++){const p=ps[i];p.life+=dt;if(p.life>=p.max){sc.pool.length<800&&sc.pool.push(p);continue}ps[j++]=p}
  ps.length=j;
  for(let i=0;i<ps.length;i++){const p=ps[i];
   if(p.orb){p.orb.a+=p.orb.w*dt;p.orb.r+=(p.orb.dr||0)*dt;p.x=p.orb.x+Math.cos(p.orb.a)*p.orb.r;p.y=p.orb.y+Math.sin(p.orb.a)*p.orb.r*(p.orb.fl||1)}
   else{if(p.drag){const d=Math.pow(1-p.drag,dt*60);p.vx*=d;p.vy*=d}p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt}
   p.rot+=p.vr*dt;const k=p.life/p.max,r=Math.max(.5,p.r+p.grow*k);c.globalAlpha=p.fade===false?1:Math.max(0,1-k);
   try{(KIND[p.kind]||KIND.dot)(c,p,r,k)}catch(e){}}
  c.globalAlpha=1;c.globalCompositeOperation='source-over'};
 const star=(c,x,y,r,col)=>{c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();c.fillStyle=col;c.fill()};
 FX.star=star;
 const KIND=FX.KIND={
  dot(c,p,r){c.fillStyle=p.col;c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.fill()},
  star(c,p,r){star(c,p.x,p.y,r,p.col)},
  spark(c,p){c.strokeStyle=p.col;c.lineWidth=p.w||3;c.lineCap='round';c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*.04,p.y-p.vy*.04);c.stroke()},
  leaf(c,p,r){c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.fillStyle=p.col;c.beginPath();c.ellipse(0,0,r*1.6,r*.8,0,0,TAU);c.fill();c.restore()},
  coin(c,p,r){c.save();c.translate(p.x,p.y);c.scale(Math.abs(Math.cos(p.rot))+.05,1);c.fillStyle='#ffcf4a';c.strokeStyle='#2b2140';c.lineWidth=2;c.beginPath();c.ellipse(0,0,r,r,0,0,TAU);c.fill();c.stroke();c.restore()},
  /* 연기: 부드럽게 커지며 사라짐 */
  smoke(c,p,r,k){c.globalAlpha*=.55;c.fillStyle=p.col;c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.fill()},
  /* 조각(바위·얼음): 회전하는 다각형 */
  shard(c,p,r){c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.fillStyle=p.col;c.strokeStyle='rgba(43,33,64,.7)';c.lineWidth=1.5;c.beginPath();c.moveTo(0,-r);c.lineTo(r*.7,0);c.lineTo(0,r*1.2);c.lineTo(-r*.6,r*.2);c.closePath();c.fill();c.stroke();c.restore()},
  ice(c,p,r){c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.fillStyle=p.col;c.strokeStyle='#fff';c.lineWidth=1.5;c.beginPath();c.moveTo(0,-r*1.4);c.lineTo(r*.45,0);c.lineTo(0,r*1.4);c.lineTo(-r*.45,0);c.closePath();c.fill();c.stroke();c.restore()},
  petal(c,p,r){c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.fillStyle=p.col;c.beginPath();c.moveTo(0,-r);c.quadraticCurveTo(r,0,0,r);c.quadraticCurveTo(-r,0,0,-r);c.fill();c.restore()},
  bubble(c,p,r){c.strokeStyle=p.col;c.lineWidth=2;c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.stroke();c.fillStyle='rgba(255,255,255,.7)';c.beginPath();c.arc(p.x-r*.35,p.y-r*.35,r*.25,0,TAU);c.fill()},
  snow(c,p,r){c.strokeStyle=p.col;c.lineWidth=1.6;c.save();c.translate(p.x,p.y);c.rotate(p.rot);for(let i=0;i<3;i++){c.rotate(Math.PI/3);c.beginPath();c.moveTo(-r,0);c.lineTo(r,0);c.stroke()}c.restore()},
  ember(c,p,r){const gr=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r*2);gr.addColorStop(0,'#fff6c0');gr.addColorStop(.4,p.col);gr.addColorStop(1,'rgba(255,120,40,0)');c.fillStyle=gr;c.beginPath();c.arc(p.x,p.y,r*2,0,TAU);c.fill()},
  feather(c,p,r){c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.fillStyle=p.col;c.beginPath();c.ellipse(0,0,r*1.8,r*.6,0,0,TAU);c.fill();c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1;c.beginPath();c.moveTo(-r*1.8,0);c.lineTo(r*1.8,0);c.stroke();c.restore()},
  plus(c,p,r){c.fillStyle=p.col;c.fillRect(p.x-r,p.y-r*.32,r*2,r*.64);c.fillRect(p.x-r*.32,p.y-r,r*.64,r*2)},
  note(c,p,r){c.fillStyle=p.col;c.beginPath();c.ellipse(p.x,p.y,r*.7,r*.5,-.4,0,TAU);c.fill();c.fillRect(p.x+r*.5,p.y-r*2,2,r*2)}
 };

 /* ---------- 공통 연출 도구 (모두 sc.fx에 넣는 짧은 그림) ---------- */
 FX.tools=sc=>{
  const c=sc.c,q=()=>sc.Q.q,glow=()=>sc.Q.glow;
  const push=(max,draw,keep)=>{const f={life:0,max:Math.max(.05,max*(cfg.speed||1)*FX.timeMul()),draw,keep};sc.fx.push(f);return f};
  const T={push,
   /* 초승달 검기: 중심 (x,y), 반지름 r, 각도 a0→a1, 기울기 rot, 납작함 fl */
   slash(x,y,o){o=o||{};const r=o.r||80,a0=o.a0??-1.1,a1=o.a1??1.1,w=o.w||14,col=o.col||'#fff',fl=o.fl||1;
    return push(o.dur||.32,k=>{const e=Math.min(1,k*2.6),fade=k<.4?1:1-(k-.4)/.6;c.save();c.translate(x,y);c.rotate(o.rot||0);c.scale(1,fl);c.globalAlpha=fade;
     if(glow()){c.shadowColor=col;c.shadowBlur=18}c.strokeStyle=col;c.lineCap='round';c.lineWidth=w*(1-k*.6)+2;c.beginPath();c.arc(0,0,r+k*16,a0,a0+(a1-a0)*e);c.stroke();
     c.shadowBlur=0;c.strokeStyle='#fff';c.lineWidth=Math.max(1,w*.35*(1-k));c.beginPath();c.arc(0,0,r-3+k*16,a0+(a1-a0)*.1,a0+(a1-a0)*e);c.stroke();c.restore()})},
   /* 직선 검광 (찌르기·섬광검) */
   streak(x1,y1,x2,y2,o){o=o||{};const col=o.col||'#fff',w=o.w||10;return push(o.dur||.28,k=>{const e=Math.min(1,k*3);c.save();c.globalAlpha=1-k;if(glow()){c.shadowColor=col;c.shadowBlur=16}
     c.strokeStyle=col;c.lineCap='round';c.lineWidth=w*(1-k)+2;c.beginPath();c.moveTo(x1,y1);c.lineTo(x1+(x2-x1)*e,y1+(y2-y1)*e);c.stroke();c.strokeStyle='#fff';c.lineWidth=Math.max(1,w*.3*(1-k));c.stroke();c.restore()})},
   /* 충격파 고리 */
   wave(x,y,o){o=o||{};const r=o.r||120,col=o.col||'#fff',fl=o.fl||1;return push(o.dur||.45,k=>{const e=1-Math.pow(1-k,2.4);c.save();c.globalAlpha=(1-k)*(o.a||1);c.strokeStyle=col;c.lineWidth=(o.w||10)*(1-k)+1.5;c.beginPath();c.ellipse(x,y,r*e+6,(r*e+6)*fl,0,0,TAU);c.stroke();
     if(o.fill){c.globalAlpha=(1-k)*.22;c.fillStyle=col;c.fill()}c.restore()})},
   /* 마법진: 원 두 개 + 룬 + 별 모양, 천천히 회전 */
   circle(x,y,o){o=o||{};const r=o.r||70,col=o.col||'#a06bff',fl=o.fl??.32,n=o.n||6;return push(o.dur||.9,(k,f)=>{const a=k<.2?k/.2:k>.75?(1-k)/.25:1,rot=sc.t*(o.spin||1.6);
     c.save();c.translate(x,y);c.scale(1,fl);c.globalAlpha=Math.max(0,a)*(o.a||.95);c.strokeStyle=col;if(glow()){c.shadowColor=col;c.shadowBlur=14}c.lineWidth=3;
     c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();c.lineWidth=2;c.beginPath();c.arc(0,0,r*.78,0,TAU);c.stroke();
     c.rotate(rot);c.beginPath();for(let i=0;i<=n;i++){const t=i*2%n/n*TAU;c.lineTo(Math.cos(t)*r*.78,Math.sin(t)*r*.78)}c.stroke();
     c.fillStyle=col;for(let i=0;i<n*2;i++){const t=i/(n*2)*TAU;c.fillRect(Math.cos(t)*r*.89-2,Math.sin(t)*r*.89-2,4,4)}c.restore()},o.keep)},
   /* 빛 (방사형 그라디언트) */
   light(x,y,o){o=o||{};const r=o.r||90,col=o.col||'#fff6c0';return push(o.dur||.4,k=>{const a=(1-k)*(o.a||.9);if(a<=0)return;c.save();c.globalAlpha=a;c.globalCompositeOperation='lighter';
     const gr=c.createRadialGradient(x,y,0,x,y,r*(.6+k*.6));gr.addColorStop(0,'#ffffff');gr.addColorStop(.3,col);gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.beginPath();c.arc(x,y,r*(.6+k*.6),0,TAU);c.fill();c.restore()})},
   /* 번개: 위에서 아래로 갈라지는 선 (흔들리지 않게 모양을 미리 정함) */
   bolt(x1,y1,x2,y2,o){o=o||{};const col=o.col||'#fff6a0',pts=[],n=10;for(let i=0;i<=n;i++){const k=i/n;pts.push([x1+(x2-x1)*k+(i&&i<n?rand(-1,1)*(o.jag||26):0),y1+(y2-y1)*k])}
    const br=(o.branch??2);const brs=[];for(let b=0;b<br;b++){const i=2+Math.floor(Math.random()*(n-4)),p=pts[i];brs.push([p,[p[0]+rand(-60,60),p[1]+rand(30,70)]])}
    return push(o.dur||.3,k=>{c.save();c.globalAlpha=k<.15?1:1-(k-.15)/.85;if(glow()){c.shadowColor=col;c.shadowBlur=20}c.strokeStyle=col;c.lineJoin='round';c.lineWidth=(o.w||6);
     c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();c.lineWidth=2.5;c.strokeStyle='#fff';c.stroke();
     c.strokeStyle=col;c.lineWidth=3;brs.forEach(([a,b])=>{c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()});c.restore()})},
   /* 땅 균열: 지면을 따라 갈라지는 지그재그 + 빛 */
   crack(x,y,o){o=o||{};const len=o.len||160,dir=o.dir||1,col=o.col||'#ffcf4a',pts=[[x,y]];let px=x,py=y;const n=8;
    for(let i=0;i<n;i++){px+=dir*len/n;py=y+rand(-6,6);pts.push([px,py])}
    return push(o.dur||.9,k=>{const e=Math.min(1,k*3),m=Math.max(1,Math.round(pts.length*e));c.save();c.globalAlpha=k>.6?(1-k)/.4:1;c.lineJoin='round';
     c.strokeStyle='#3a2a1a';c.lineWidth=7;c.beginPath();for(let i=0;i<m;i++)i?c.lineTo(pts[i][0],pts[i][1]):c.moveTo(pts[i][0],pts[i][1]);c.stroke();
     if(glow()){c.shadowColor=col;c.shadowBlur=12}c.strokeStyle=col;c.lineWidth=3;c.stroke();c.restore()})},
   /* 기둥 빛 (하늘에서 내려오는 빛) */
   pillar(x,o){o=o||{};const w=o.w||110,col=o.col||'rgba(255,246,190,.95)',y2=o.y2||sc.H;return push(o.dur||.6,k=>{const a=k<.2?k/.2:1-(k-.2)/.8;c.save();c.globalAlpha=Math.max(0,a);
     const lg=c.createLinearGradient(x-w/2,0,x+w/2,0);lg.addColorStop(0,'rgba(255,255,255,0)');lg.addColorStop(.5,col);lg.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=lg;c.fillRect(x-w/2*(1-k*.4),0,w*(1-k*.4),y2);c.restore()})},
   /* 바람 선 (속도선·돌풍) */
   wind(x,y,o){o=o||{};const n=o.n||5,col=o.col||'rgba(255,255,255,.9)',len=o.len||90,dir=o.dir||1,lines=[];for(let i=0;i<n;i++)lines.push([rand(-30,30),rand(-o.h||-40,o.h||40),rand(.6,1.2)]);
    return push(o.dur||.4,k=>{c.save();c.globalAlpha=1-k;c.strokeStyle=col;c.lineCap='round';c.lineWidth=3;lines.forEach(([dx,dy,s])=>{const sx=x+dx+dir*k*len*s;c.beginPath();c.moveTo(sx,y+dy);c.quadraticCurveTo(sx-dir*len*.3,y+dy-8,sx-dir*len*.6*s,y+dy);c.stroke()});c.restore()})},
   /* 소용돌이 (눈보라·회오리·모래 폭풍) */
   vortex(x,y,o){o=o||{};const r=o.r||70,col=o.col||'rgba(255,255,255,.85)';return push(o.dur||.8,k=>{const a=k<.15?k/.15:k>.8?(1-k)/.2:1;c.save();c.translate(x,y);c.globalAlpha=Math.max(0,a)*.9;c.strokeStyle=col;c.lineCap='round';
     for(let i=0;i<4;i++){c.lineWidth=4-i*.6;c.beginPath();const ph=sc.t*(o.spin||9)+i*1.6;for(let t=0;t<=1;t+=.08){const rr=r*(.25+t*.8),aa=ph+t*4;c.lineTo(Math.cos(aa)*rr,Math.sin(aa)*rr*.5-t*r*.9+r*.3)}c.stroke()}c.restore()})},
   /* 파편 (바위·흙): 위로 튀었다 떨어짐 */
   debris(x,y,o){o=o||{};const n=Math.round((o.n||10)),col=o.col||['#a88a5a','#7a5a3a','#c8a878'];for(let i=0;i<n;i++)sc.P({kind:'shard',x:x+rand(-20,20),y,vx:rand(-1,1)*(o.sp||220),vy:-rand(150,340),g:900,r:rand(4,8),col:Array.isArray(col)?col[i%col.length]:col,max:rand(.6,.9),vr:rand(-12,12),fade:true})},
   smoke(x,y,o){o=o||{};const n=o.n||6;for(let i=0;i<n;i++)sc.P({kind:'smoke',x:x+rand(-20,20),y:y+rand(-10,10),vx:rand(-50,50),vy:-rand(20,60),r:rand(10,16),grow:rand(18,30),col:o.col||'rgba(220,210,200,.8)',max:rand(.6,1)})},
   burst(x,y,o){o=o||{};const n=o.n||12,sp=o.sp||260;for(let i=0;i<n;i++){const a=Math.random()*TAU,v=rand(.3,1)*sp;sc.P({kind:o.kind||'dot',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(o.up||40),g:o.g??260,r:rand(3,o.r||7),col:Array.isArray(o.col)?o.col[i%o.col.length]:o.col||'#fff',max:rand(.4,.8),vr:rand(-8,8),drag:o.drag||0})}},
   sparks(x,y,o){o=o||{};for(let i=0;i<(o.n||8);i++){const a=Math.random()*TAU,v=rand(160,420);sc.P({kind:'spark',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:3,col:o.col||'#fff',max:.32,w:o.w||3})}},
   starburst(x,y,o){o=o||{};const n=o.n||10;for(let i=0;i<n;i++){const a=i/n*TAU,v=o.sp||300;sc.P({kind:'star',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:o.r||7,col:o.col||'#fff6a0',max:.6,drag:.05})}},
   /* 투사체: from → to(함수, 움직이는 목표), 곡선 arc, 그리기 shape(c,k), 꼬리 trail(x,y) */
   proj(from,to,o){return new Promise(res=>{const ms=o.ms||260;let px=null,py=null;const f=push(ms/1000,(k,ff)=>{const t=to(),e=o.ease?o.ease(k):k;
     const bx=from.x+(t.x-from.x)*e+(o.wave?Math.sin(k*Math.PI*o.wave)*(o.wamp||20):0),by=from.y+(t.y-from.y)*e-(o.arc||0)*4*e*(1-e);
     const ang=px==null?Math.atan2(t.y-from.y,t.x-from.x):Math.atan2(by-py,bx-px);px=bx;py=by;ff.x=bx;ff.y=by;
     if(o.trail)try{o.trail(bx,by,k)}catch(e){}c.save();c.translate(bx,by);c.rotate(o.noRot?0:ang);const s=o.scale||1;c.scale(s,s);try{o.shape(c,k)}catch(e){}c.restore()});
     sc.wait(ms).then(res)})},
   /* 잔상: He를 기록해 battleScene이 반투명하게 그린다 */
   ghost(He,a){if(!sc.Q.ghosts||FX.reduce())return;(He.ghosts=He.ghosts||[]).push({dx:He.dx,dy:He.dy,act:He.act,k:He.k,rot:He.rot,a:a||.5,tint:He.tint});while(He.ghosts.length>sc.Q.ghosts*2)He.ghosts.shift()},
   /* 이미지 효과 (있으면): 키 fx.xxx, 위치·크기, 회전 */
   image(k,x,y,o){const im=FX.img(k);if(!im)return false;o=o||{};push(o.dur||.4,kk=>{c.save();c.globalAlpha=1-kk;c.translate(x,y);c.rotate(o.rot||0);const s=(o.size||160)*(1+kk*.2),fr=o.frames||Math.max(1,Math.round(im.width/im.height)),fi=Math.min(fr-1,Math.floor(kk*fr)),fw=im.width/fr;
     c.drawImage(im,fi*fw,0,fw,im.height,-s/2,-s/2,s,s*im.height/fw);c.restore()});return true}
  };
  return T};
})(self);
