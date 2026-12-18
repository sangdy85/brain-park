/* D-41~D-43 VFX 렌더러: 파티클(자체 제작 텍스처 아틀라스) · 리본(검 궤적·투사체 꼬리·베기 잔광) · 플립북(스프라이트 아틀라스, 지연 로딩)
   · 번개 · 충격파 셰이더 · 발광. 모든 효과는 층(ACX.L.*)과 혼합 방식(add/screen/normal)을 지정해 그린다. */
(function(g){
'use strict';
const CP=g.CP,PIXI=g.PIXI,ACX=g.ACX;const R=()=>ACX.rnd();const rr=(a,b)=>a+(b-a)*R();
const skipping=()=>CP.clock.skipping;
/* ============ 1. 파티클 텍스처: 실행 중 캔버스로 직접 그림 (외부 그림 없음) ============ */
const PT={};const CELL=64;
function makeParticleAtlas(){const names=['dot','spark','streak','shard','ember','smoke','rock','star','petal','snow','leaf','ring','rune','feather','drop','glow','chip','bolt','ash','heart','bubble','cross','flake2','wisp'];
 const cols=8,rows=Math.ceil(names.length/cols);const c=document.createElement('canvas');c.width=cols*CELL;c.height=rows*CELL;const x=c.getContext('2d');
 const rad=(cx,cy,r,stops)=>{const gr=x.createRadialGradient(cx,cy,0,cx,cy,r);stops.forEach(s=>gr.addColorStop(s[0],s[1]));return gr};
 names.forEach((n,i)=>{const ox=(i%cols)*CELL,oy=Math.floor(i/cols)*CELL,cx=ox+CELL/2,cy=oy+CELL/2;x.save();x.beginPath();x.rect(ox,oy,CELL,CELL);x.clip();
  const W='rgba(255,255,255,';
  switch(n){
  case 'dot':x.fillStyle=rad(cx,cy,30,[[0,W+'1)'],[.35,W+'.8)'],[1,W+'0)']]);x.fillRect(ox,oy,CELL,CELL);break;
  case 'spark':x.fillStyle=rad(cx,cy,30,[[0,W+'1)'],[.12,W+'1)'],[.3,W+'.35)'],[1,W+'0)']]);x.fillRect(ox,oy,CELL,CELL);break;
  case 'glow':x.fillStyle=rad(cx,cy,32,[[0,W+'.9)'],[.5,W+'.3)'],[1,W+'0)']]);x.fillRect(ox,oy,CELL,CELL);break;
  case 'streak':{const gr=x.createLinearGradient(ox+2,0,ox+CELL-2,0);gr.addColorStop(0,W+'0)');gr.addColorStop(.7,W+'.9)');gr.addColorStop(1,W+'1)');x.fillStyle=gr;x.beginPath();x.moveTo(ox+2,cy);x.quadraticCurveTo(ox+40,cy-5,ox+62,cy);x.quadraticCurveTo(ox+40,cy+5,ox+2,cy);x.fill();break}
  case 'shard':x.fillStyle=W+'1)';x.beginPath();x.moveTo(cx+26,cy);x.lineTo(cx-10,cy-9);x.lineTo(cx-22,cy+2);x.lineTo(cx-6,cy+8);x.closePath();x.fill();x.fillStyle='rgba(180,210,255,.6)';x.beginPath();x.moveTo(cx+26,cy);x.lineTo(cx-6,cy+8);x.lineTo(cx-22,cy+2);x.fill();break;
  case 'ember':x.fillStyle=rad(cx,cy,16,[[0,W+'1)'],[.5,W+'.6)'],[1,W+'0)']]);x.beginPath();x.arc(cx,cy,16,0,7);x.fill();break;
  case 'smoke':for(let k=0;k<7;k++){const a=k*0.9,r=10+((k*7)%9);x.fillStyle=rad(cx+Math.cos(a)*9,cy+Math.sin(a)*8,r+10,[[0,W+'.55)'],[1,W+'0)']]);x.fillRect(ox,oy,CELL,CELL)}break;
  case 'rock':x.fillStyle='#ffffff';x.strokeStyle='#3a2a1a';x.lineWidth=3;x.beginPath();[[-14,-8],[-4,-16],[12,-12],[18,2],[8,14],[-10,13],[-18,3]].forEach((p,k)=>k?x.lineTo(cx+p[0],cy+p[1]):x.moveTo(cx+p[0],cy+p[1]));x.closePath();x.fill();x.stroke();x.fillStyle='rgba(0,0,0,.25)';x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+18,cy+2);x.lineTo(cx+8,cy+14);x.lineTo(cx-10,cy+13);x.fill();break;
  case 'star':x.fillStyle=W+'1)';x.beginPath();for(let k=0;k<8;k++){const r=k%2?7:28,a=k*Math.PI/4;x.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r)}x.closePath();x.fill();x.fillStyle=rad(cx,cy,14,[[0,W+'1)'],[1,W+'0)']]);x.fillRect(ox,oy,CELL,CELL);break;
  case 'petal':x.fillStyle=W+'1)';x.beginPath();x.moveTo(cx-22,cy);x.bezierCurveTo(cx-8,cy-18,cx+14,cy-14,cx+24,cy);x.bezierCurveTo(cx+14,cy+14,cx-8,cy+18,cx-22,cy);x.fill();x.strokeStyle='rgba(255,170,210,.8)';x.lineWidth=2;x.beginPath();x.moveTo(cx-18,cy);x.lineTo(cx+18,cy);x.stroke();break;
  case 'snow':x.strokeStyle=W+'1)';x.lineWidth=3;x.lineCap='round';for(let k=0;k<6;k++){const a=k*Math.PI/3;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.cos(a)*24,cy+Math.sin(a)*24);x.stroke();x.beginPath();x.moveTo(cx+Math.cos(a)*14,cy+Math.sin(a)*14);x.lineTo(cx+Math.cos(a+.5)*20,cy+Math.sin(a+.5)*20);x.stroke()}break;
  case 'flake2':x.fillStyle=W+'1)';x.beginPath();for(let k=0;k<6;k++){const a=k*Math.PI/3;x.lineTo(cx+Math.cos(a)*22,cy+Math.sin(a)*22)}x.closePath();x.fill();x.fillStyle='rgba(160,220,255,.7)';x.beginPath();x.arc(cx,cy,9,0,7);x.fill();break;
  case 'leaf':x.fillStyle=W+'1)';x.beginPath();x.moveTo(cx-24,cy+4);x.quadraticCurveTo(cx-4,cy-20,cx+24,cy-4);x.quadraticCurveTo(cx+2,cy+16,cx-24,cy+4);x.fill();break;
  case 'ring':x.strokeStyle=W+'1)';x.lineWidth=5;x.beginPath();x.arc(cx,cy,24,0,7);x.stroke();break;
  case 'rune':x.strokeStyle=W+'1)';x.lineWidth=4;x.beginPath();x.rect(cx-16,cy-16,32,32);x.moveTo(cx-16,cy);x.lineTo(cx,cy-16);x.lineTo(cx+16,cy);x.lineTo(cx,cy+16);x.closePath();x.stroke();break;
  case 'feather':x.fillStyle=W+'1)';x.beginPath();x.moveTo(cx-26,cy);x.quadraticCurveTo(cx,cy-14,cx+26,cy-2);x.quadraticCurveTo(cx,cy+12,cx-26,cy);x.fill();x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=1.5;x.beginPath();x.moveTo(cx-24,cy);x.lineTo(cx+24,cy-2);x.stroke();break;
  case 'drop':x.fillStyle=W+'1)';x.beginPath();x.moveTo(cx+22,cy);x.quadraticCurveTo(cx-4,cy-12,cx-16,cy);x.quadraticCurveTo(cx-4,cy+12,cx+22,cy);x.fill();break;
  case 'chip':x.fillStyle=W+'1)';x.fillRect(cx-9,cy-6,18,12);break;
  case 'bolt':x.strokeStyle=W+'1)';x.lineWidth=4;x.beginPath();x.moveTo(cx-26,cy-4);x.lineTo(cx-8,cy+6);x.lineTo(cx+2,cy-8);x.lineTo(cx+26,cy+4);x.stroke();break;
  case 'ash':x.fillStyle=W+'.9)';x.beginPath();x.ellipse(cx,cy,9,5,.4,0,7);x.fill();break;
  case 'heart':x.fillStyle=W+'1)';x.beginPath();x.moveTo(cx,cy+18);x.bezierCurveTo(cx-30,cy-2,cx-12,cy-26,cx,cy-8);x.bezierCurveTo(cx+12,cy-26,cx+30,cy-2,cx,cy+18);x.fill();break;
  case 'bubble':x.strokeStyle=W+'1)';x.lineWidth=3;x.beginPath();x.arc(cx,cy,20,0,7);x.stroke();x.fillStyle=W+'.8)';x.beginPath();x.arc(cx-7,cy-8,5,0,7);x.fill();break;
  case 'cross':x.fillStyle=W+'1)';x.fillRect(cx-4,cy-20,8,40);x.fillRect(cx-20,cy-4,40,8);break;
  case 'wisp':x.fillStyle=rad(cx+8,cy,22,[[0,W+'1)'],[1,W+'0)']]);x.beginPath();x.moveTo(cx+28,cy);x.bezierCurveTo(cx+10,cy-20,cx-20,cy-10,cx-30,cy+4);x.bezierCurveTo(cx-10,cy+2,cx+10,cy+14,cx+28,cy);x.fill();break}
  x.restore();PT[n]=[ox,oy]});
 const tex=PIXI.Texture.from(c);const out={};for(const n in PT)out[n]=new PIXI.Texture({source:tex.source,frame:new PIXI.Rectangle(PT[n][0],PT[n][1],CELL,CELL)});return out}
/* ============ 2. 파티클 시스템 ============ */
const P=ACX.P={tex:null,pcs:{},list:[],count:0};
P.init=()=>{if(!P.tex)P.tex=makeParticleAtlas();P.list=[];P.pcs={};
 for(const lay of ['backP','frontP'])for(const bl of ['add','normal']){const pc=new PIXI.ParticleContainer({dynamicProperties:{position:true,rotation:true,vertex:true,uvs:true,color:true}});pc.blendMode=bl;ACX.L[lay].addChild(pc);P.pcs[lay+bl]=pc}};
P.clear=()=>{for(const q of P.list){q.pc.removeParticle(q.p)}P.list=[]};
const col=(c)=>typeof c==='string'?new PIXI.Color(c).toNumber():c;
/* o: {x,y,n,tex|texs,layer:'front'|'back',blend:'add'|'normal',sp:[a,b],dir,spread,life:[a,b],size:[a,b],end(배율),grav,drag,color|colors,alpha,spin,stretch,jx,jy,delay,fadeIn,ang(회전=속도방향)} */
P.burst=o=>{if(!ACX.active||skipping()||!ACX.opts.particles)return;const cap=ACX.qq().particles;let n=Math.round((o.n||10)*(ACX.opts.q==='low'?.45:ACX.opts.q==='mid'?.7:1));
 const pc=P.pcs[(o.layer==='back'?'backP':'frontP')+(o.blend==='normal'?'normal':'add')];if(!pc)return;
 for(let i=0;i<n&&P.list.length<cap;i++){const tn=o.texs?o.texs[Math.floor(R()*o.texs.length)]:(o.tex||'spark');const t=P.tex[tn]||P.tex.spark;
  const dir=(o.dir==null?R()*Math.PI*2:o.dir+(R()-.5)*(o.spread==null?Math.PI*2:o.spread));const sp=rr(...(o.sp||[60,220]));
  const sz=rr(...(o.size||[6,14]))/CELL*2;const cc=o.colors?col(o.colors[Math.floor(R()*o.colors.length)]):col(o.color||0xffffff);
  const p=new PIXI.Particle({texture:t,x:o.x+(o.jx?rr(-o.jx,o.jx):0),y:o.y+(o.jy?rr(-o.jy,o.jy):0),anchorX:.5,anchorY:.5,scaleX:sz,scaleY:sz,rotation:o.ang?dir:rr(0,6.28),tint:cc,alpha:0});
  if(o.to){/* 수렴: 바깥에서 중심으로 */const r=rr(o.r0||40,o.r||120);p.x=o.x+Math.cos(dir)*r;p.y=o.y+Math.sin(dir)*r}
  pc.addParticle(p);
  const life=rr(...(o.life||[300,700]));const q={p,pc,vx:Math.cos(dir)*sp,vy:Math.sin(dir)*sp,age:-(o.delay?rr(0,o.delay):0),life,s:sz,end:o.end==null?.2:o.end,grav:o.grav||0,drag:o.drag==null?1.8:o.drag,a:o.alpha==null?1:o.alpha,vr:o.spin?rr(-o.spin,o.spin):0,stretch:o.stretch||0,fadeIn:o.fadeIn||40,ang:!!o.ang,
   to:o.to?{x:o.x,y:o.y}:null,wob:o.wob||0,ph:R()*6.28,flick:o.flick||0};
  if(q.to){q.sx=p.x;q.sy=p.y}
  P.list.push(q)}};
P.converge=o=>P.burst(Object.assign({to:true,life:[o.ms*.7||300,o.ms||420],sp:[0,0],end:.3,ang:false},o));
P.update=dt=>{if(!P.list.length||!(dt>0))return;const s=dt/1000;const L=P.list;
 for(let i=L.length-1;i>=0;i--){const q=L[i],p=q.p;q.age+=dt;if(q.age<0){p.alpha=0;continue}const k=q.age/q.life;
  if(k>=1){q.pc.removeParticle(p);L[i]=L[L.length-1];L.pop();continue}
  if(q.to){const e=k*k*(3-2*k);p.x=q.sx+(q.to.x-q.sx)*e;p.y=q.sy+(q.to.y-q.sy)*e}
  else{const dr=Math.exp(-q.drag*s);q.vx*=dr;q.vy=q.vy*dr+q.grav*s;p.x+=q.vx*s+(q.wob?Math.sin(q.ph+q.age*.008)*q.wob*s:0);p.y+=q.vy*s;
   if(q.ang)p.rotation=Math.atan2(q.vy,q.vx);else p.rotation+=q.vr*s}
  const sc=q.s*(1+(q.end-1)*k);if(q.stretch){const v=Math.hypot(q.vx,q.vy);p.scaleX=sc*(1+Math.min(4,v*q.stretch/300));p.scaleY=sc*.7}else{p.scaleX=p.scaleY=sc}
  const fi=Math.min(1,q.age/q.fadeIn);p.alpha=q.a*fi*(1-k*k)*(q.flick?(.6+.4*Math.sin(q.age*.05+q.ph)):1)}};
/* 계속 뿜는 방출기 (투사체 꼬리 등): 반환 함수 호출로 위치 갱신 */
P.emitter=(o)=>{let acc=0;const fx=ACX.addFx({ms:o.ms||1e9,upd:(k,dt)=>{acc+=dt*(o.rate||60)/1000;const x=o.get?o.get():null;if(!x)return;while(acc>=1){acc--;P.burst(Object.assign({},o,{x:x.x,y:x.y,n:1}))}}});return fx};
/* ============ 3. 리본 (꼬리·궤적·베기 잔광) ============ */
let ribbonTex=null;
function makeRibbonTex(){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');
 const gx=x.createLinearGradient(0,0,256,0);gx.addColorStop(0,'rgba(255,255,255,0)');gx.addColorStop(.25,'rgba(255,255,255,.5)');gx.addColorStop(1,'rgba(255,255,255,1)');
 for(let y=0;y<64;y++){const v=Math.abs(y-31.5)/31.5;const a=Math.pow(1-v,1.6);x.globalAlpha=a;x.fillStyle=gx;x.fillRect(0,y,256,1)}
 /* 가운데 밝은 심 */x.globalAlpha=1;x.globalCompositeOperation='lighter';const gc=x.createLinearGradient(0,0,0,64);gc.addColorStop(.38,'rgba(255,255,255,0)');gc.addColorStop(.5,'rgba(255,255,255,.9)');gc.addColorStop(.62,'rgba(255,255,255,0)');
 const gm=x.createLinearGradient(0,0,256,0);gm.addColorStop(0,'rgba(0,0,0,1)');gm.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gc;x.fillRect(0,0,256,64);x.globalCompositeOperation='destination-out';x.fillStyle=gm;x.globalAlpha=.6;x.fillRect(0,0,128,64);
 return PIXI.Texture.from(c)}
ACX.ribbonTex=()=>ribbonTex||(ribbonTex=makeRibbonTex());
/* 점 배열을 따라가는 리본 메시. pts: [{x,y,w}] (꼬리→머리) */
ACX.Ribbon=(layer,o)=>{const N=o.n||24;const verts=new Float32Array(N*4),uvs=new Float32Array(N*4),idx=[];
 for(let i=0;i<N;i++){const u=i/(N-1);uvs.set([u,0,u,1],i*4);if(i<N-1){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}}
 const m=new PIXI.MeshSimple({texture:o.texture||ACX.ribbonTex(),vertices:verts,uvs,indices:new Uint32Array(idx)});m.blendMode=o.blend||'add';m.tint=col(o.color||0xffffff);(ACX.L[layer]||ACX.L.trail).addChild(m);
 m.setPts=(pts)=>{const v=m.vertices;const n=pts.length;for(let i=0;i<N;i++){const f=i/(N-1)*(n-1);const j=Math.min(n-2,Math.floor(f)),t=f-j;const a=pts[Math.max(0,j)],b=pts[Math.min(n-1,j+1)]||a;
   const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,w=((a.w==null?10:a.w)+((b.w==null?10:b.w)-(a.w==null?10:a.w))*t)*.5;let dx=b.x-a.x,dy=b.y-a.y;const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;
   v[i*4]=x-dy*w;v[i*4+1]=y+dx*w;v[i*4+2]=x+dy*w;v[i*4+3]=y-dx*w}};
 return m};
/* 베기 잔광(스미어): 타원 호를 따라 머리가 빠르게 지나가고 꼬리가 따라 사라짐. 굵기는 가운데가 두껍고 양끝이 가늘다 */
ACX.slashArc=(o)=>{if(!ACX.active||skipping())return null;const lay=o.layer||'trail';const core=ACX.Ribbon(lay,{color:o.core||0xffffff,n:28}),glow=ACX.Ribbon(lay,{color:o.color||0x9fd8ff,n:28});
 const ms=o.ms||260,len=o.len==null?.7:o.len,W=o.w||24;const pt=(a)=>{const c=Math.cos(a),s=Math.sin(a);const x=c*o.r,y=s*o.r*(o.sy||1);const rt=o.rot||0;return {x:o.x+x*Math.cos(rt)-y*Math.sin(rt),y:o.y+x*Math.sin(rt)+y*Math.cos(rt)}};
 const fx=ACX.addFx({obj:glow,ms,upd:(k)=>{const e=1-Math.pow(1-Math.min(1,k/.45),3);const head=e,tail=Math.max(0,Math.min(1,(k-.12)/.88))*1.05;const t0=Math.max(0,head-len,tail);const pts=[];const M=16;
   for(let i=0;i<=M;i++){const u=t0+(head-t0)*i/M;const a=o.a0+(o.a1-o.a0)*u;const p=pt(a);const prof=Math.sin(Math.PI*Math.min(1,i/M*1.0))*.85+.15;p.w=W*prof*(1-k*.5)*(i/M);pts.push(p)}
   glow.setPts(pts.map(p=>({x:p.x,y:p.y,w:p.w*1.9})));core.setPts(pts.map(p=>({x:p.x,y:p.y,w:p.w*.55})));glow.alpha=core.alpha=k<.75?1:(1-(k-.75)/.25)},done:()=>core.destroy()});
 return fx};
/* 무기 끝 궤적: 실제 무기 끝 위치(리그)를 매 프레임 따라감 */
ACX.weaponTrail=(get,o)=>{if(!ACX.active)return {stop(){}};o=o||{};const hist=[];const rb=ACX.Ribbon('weapon',{color:o.color||0xcfeaff,n:20});const rc=ACX.Ribbon('weapon',{color:0xffffff,n:20});let on=true;const life=o.life||110;
 const fx=ACX.addFx({obj:rb,ms:o.ms||1e9,upd:(k,dt)=>{const now=CP.clock.t;if(on){const p=get();if(p)hist.push({x:p.x,y:p.y,t:now})}while(hist.length&&now-hist[0].t>life)hist.shift();
   if(hist.length<2){rb.visible=rc.visible=false;if(!on)fx.kill=1;return}rb.visible=rc.visible=true;const n=hist.length;const pts=hist.map((h,i)=>({x:h.x,y:h.y,w:(o.w||26)*(i/(n-1))}));rb.setPts(pts);rc.setPts(pts.map(p=>({x:p.x,y:p.y,w:p.w*.35})))},done:()=>rc.destroy()});
 return {stop(){on=false},fx}};
/* ============ 4. 선·번개·고리 ============ */
ACX.bolt=(o)=>{if(!ACX.active||skipping())return;const gph=new PIXI.Graphics();gph.blendMode='add';(ACX.L[o.layer||'impact']).addChild(gph);let fr=0;
 const draw=(k)=>{gph.clear();const segs=o.segs||10;const pts=[[o.x0,o.y0]];const dx=o.x1-o.x0,dy=o.y1-o.y0,l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l;
  for(let i=1;i<segs;i++){const t=i/segs;const j=(R()-.5)*(o.jag||l*.12)*Math.sin(Math.PI*t);pts.push([o.x0+dx*t+nx*j,o.y0+dy*t+ny*j])}pts.push([o.x1,o.y1]);
  const a=1-k;for(const [w,c,al] of [[o.w*3.2,o.color||0x9ad7ff,.25*a],[o.w*1.6,o.color||0x9ad7ff,.55*a],[o.w*.6,0xffffff,a]]){gph.moveTo(pts[0][0],pts[0][1]);for(const p of pts.slice(1))gph.lineTo(p[0],p[1]);gph.stroke({width:w,color:c,alpha:al,cap:'round',join:'round'})}
  if(o.branch&&ACX.qq().particles>300){for(let b=0;b<o.branch;b++){const s=pts[1+Math.floor(R()*(pts.length-2))];let x=s[0],y=s[1];gph.moveTo(x,y);for(let q=0;q<3;q++){x+=(R()-.3)*l*.12;y+=(R()-.5)*l*.12;gph.lineTo(x,y)}gph.stroke({width:o.w*.5,color:0xffffff,alpha:a*.7})}}};
 ACX.addFx({obj:gph,ms:o.ms||220,upd:k=>{if((fr++)%2===0)draw(k)}})};
ACX.ring=(o)=>{if(!ACX.active||skipping())return;const gph=new PIXI.Graphics();gph.blendMode=o.blend||'add';(ACX.L[o.layer||'impact']).addChild(gph);
 ACX.addFx({obj:gph,ms:o.ms||360,upd:k=>{const e=1-Math.pow(1-k,3);const r=(o.r0||0)+(o.r-(o.r0||0))*e;gph.clear();gph.ellipse(o.x,o.y,r,r*(o.sy||1)).stroke({width:Math.max(1,(o.w||8)*(1-k*.8)),color:col(o.color||0xffffff),alpha:(1-k)});
  if(o.fill)gph.ellipse(o.x,o.y,r,r*(o.sy||1)).fill({color:col(o.color||0xffffff),alpha:(1-k)*o.fill})}})};
/* 부드러운 빛 (배경 조명층 또는 충돌층) */
let glowTex=null;function gTex(){if(glowTex)return glowTex;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');const gr=x.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.55)');gr.addColorStop(.6,'rgba(255,255,255,.15)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);return glowTex=PIXI.Texture.from(c)}
ACX.glowTex=gTex;
ACX.light=(o)=>{if(!ACX.active||skipping())return null;const s=new PIXI.Sprite(gTex());s.anchor.set(.5);s.blendMode='add';s.tint=col(o.color||0xffffff);s.x=o.x;s.y=o.y;
 (o.layer==='bg'?ACX.bgLight:ACX.L[o.layer||'impact']).addChild(s);const r=o.r||100;s.scale.set(r/64,(r/64)*(o.sy||1));const a=o.alpha==null?1:o.alpha;s.alpha=0;
 const f=ACX.addFx({obj:s,ms:o.ms||400,upd:(k)=>{const fi=o.fadeIn||.15;s.alpha=a*(k<fi?k/fi:(o.hold?1:1-(k-fi)/(1-fi)));const sc=(o.s0==null?1:o.s0)+((o.s1==null?1:o.s1)-(o.s0==null?1:o.s0))*k;s.scale.set(r/64*sc,r/64*sc*(o.sy||1));if(o.follow){const p=o.follow();if(p){s.x=p.x;s.y=p.y}}}});f.sprite=s;return f};
/* ============ 5. 충격파 셰이더 (화면 굴절) ============ */
const SHOCK_FRAG=`in vec2 vTextureCoord;out vec4 finalColor;uniform sampler2D uTexture;uniform highp vec4 uInputSize;uniform highp vec4 uOutputFrame;
uniform highp vec2 uCenter;uniform highp float uRadius;uniform highp float uWidth;uniform highp float uAmp;uniform highp float uSy;
void main(){highp vec2 px=vTextureCoord*uInputSize.xy+uOutputFrame.xy;vec2 d=px-uCenter;d.y/=uSy;float dist=length(d);float k=(dist-uRadius)/uWidth;float w=exp(-k*k*3.0)*uAmp*sign(k+0.0001)*-1.0;
vec2 off=(d/max(dist,0.001))*w;off.y*=uSy;vec2 uv=vTextureCoord-off*uInputSize.zw;vec4 c=texture(uTexture,uv);float hl=exp(-k*k*6.0)*abs(uAmp)*0.012;finalColor=c+vec4(hl,hl,hl,0.0)*c.a;}`;
ACX.shock=(o)=>{if(!ACX.active||skipping()||!ACX.opts.shader||!ACX.qq().shader||ACX.rmOn())return;let f;
 try{f=new PIXI.Filter({glProgram:PIXI.GlProgram.from({vertex:PIXI.defaultFilterVert,fragment:SHOCK_FRAG,name:'acx-shock'}),resources:{su:{uCenter:{value:new Float32Array([0,0]),type:'vec2<f32>'},uRadius:{value:0,type:'f32'},uWidth:{value:30,type:'f32'},uAmp:{value:12,type:'f32'},uSy:{value:o.sy||1,type:'f32'}}}})}catch(e){console.warn('[ACX] shock',e);return}
 const w=ACX.wld;w.filterArea=new PIXI.Rectangle(0,0,ACX.W,ACX.H);w.filters=[...(w.filters||[]),f];const U=f.resources.su.uniforms;
 ACX.addFx({ms:o.ms||420,upd:k=>{const p=ACX.wld.toGlobal({x:o.x,y:o.y});const res=ACX.app.renderer.resolution;U.uCenter[0]=p.x*res;U.uCenter[1]=p.y*res;const e=1-Math.pow(1-k,2);U.uRadius=(o.r0||0)*res+(o.r||200)*res*e;U.uWidth=(o.w||26)*res;U.uAmp=(o.amp||14)*res*(1-k)},
  done:()=>{w.filters=(w.filters||[]).filter(x=>x!==f);if(!w.filters.length){w.filters=null;w.filterArea=null}try{f.destroy()}catch(e){}}})};
/* ============ 6. 플립북 (D-42): 프레임 아틀라스 + 프레임별 시간, 필요할 때만 읽기 ============ */
const FB=ACX.FB={man:g.ACX_FB||{},cache:new Map(),loading:new Map(),base:'acx-art/vfx/'};
FB.init=()=>{FB.man=g.ACX_FB||FB.man};
FB.has=id=>!!FB.man[id];
FB.load=async ids=>{const want=[...new Set(ids.filter(id=>FB.man[id]))];await Promise.all(want.map(id=>{const m=FB.man[id];const url=FB.base+m.f;if(FB.cache.has(url))return null;if(FB.loading.has(url))return FB.loading.get(url);
  const pr=PIXI.Assets.load(url).then(t=>{FB.cache.set(url,{tex:t,frames:null})}).catch(e=>console.warn('[ACX FB]',id,e)).finally(()=>FB.loading.delete(url));FB.loading.set(url,pr);return pr}))};
FB.frames=id=>{const m=FB.man[id];if(!m)return null;const url=FB.base+m.f;const c=FB.cache.get(url);if(!c)return null;if(!c.frames)c.frames={};if(c.frames[id])return c.frames[id];
 const arr=[];for(let i=0;i<m.n;i++){const cx=i%m.cols,cy=Math.floor(i/m.cols);arr.push(new PIXI.Texture({source:c.tex.source,frame:new PIXI.Rectangle(m.x0+cx*m.fw,m.y0+cy*m.fh,m.fw,m.fh)}))}return c.frames[id]=arr};
FB.unloadAll=()=>{for(const [url,c] of FB.cache){if(c.frames)for(const k in c.frames)c.frames[k].forEach(t=>t.destroy(false));try{PIXI.Assets.unload(url)}catch(e){}}FB.cache.clear()};
FB.memory=()=>{let px=0;for(const [,c] of FB.cache)px+=c.tex.source.width*c.tex.source.height;return {sheets:FB.cache.size,mpx:+(px/1e6).toFixed(2),mb:+(px*4/1048576).toFixed(1)}};
/* 재생: o {x,y,size(긴 변 px),layer,rot,alpha,tint,flipX,ms(전체 시간; 없으면 manifest fps),hold,anchor,follow,sy,blend} */
ACX.fb=(id,o)=>{if(!ACX.active||skipping())return null;const fr=FB.frames(id);if(!fr){if(FB.man[id])FB.load([id]);return null}const m=FB.man[id];
 const s=new PIXI.Sprite(fr[0]);const an=o.anchor||m.anchor||[.5,.5];s.anchor.set(an[0],an[1]);s.blendMode=o.blend||m.blend||'add';s.tint=col(o.tint||0xffffff);s.alpha=o.alpha==null?1:o.alpha;
 const sc=(o.size||m.size||160)/Math.max(m.fw,m.fh);s.scale.set(sc*(o.flipX?-1:1),sc*(o.sy||1));s.rotation=o.rot||0;s.x=o.x;s.y=o.y;(ACX.L[o.layer||m.layer||'impact']).addChild(s);
 const dur=o.ms||(m.n*1000/(m.fps||30));const a0=s.alpha;
 const f=ACX.addFx({obj:s,ms:dur+(o.hold||0),upd:(k)=>{const t=f.t;const i=Math.min(m.n-1,Math.floor(t/dur*m.n));s.texture=fr[i];if(o.follow){const p=o.follow();if(p){s.x=p.x;s.y=p.y}}
   if(o.grow)s.scale.set(sc*(1+o.grow*k)*(o.flipX?-1:1),sc*(1+o.grow*k)*(o.sy||1));if(o.fadeOut&&k>1-o.fadeOut)s.alpha=a0*(1-k)/o.fadeOut}});f.sprite=s;return f};
/* 정지 그림 스프라이트 (기존 cp.fx.* 키·검은 바탕 → add) */
ACX.texCache=new Map();
ACX.artTex=key=>{const A=CP.ART&&CP.ART[key];if(!A)return null;const url=CP.ART_BASE+A.f;const t=PIXI.Assets.get(url);if(t)return t;if(!ACX.texCache.has(url)){ACX.texCache.set(url,PIXI.Assets.load(url).catch(()=>null))}return null};
ACX.preloadArt=async keys=>{await Promise.all(keys.map(k=>{const A=CP.ART&&CP.ART[k];if(!A)return null;return PIXI.Assets.load(CP.ART_BASE+A.f).catch(()=>null)}))};
ACX.sprite=(key,o)=>{if(!ACX.active||skipping())return null;const t=ACX.artTex(key);if(!t)return null;const s=new PIXI.Sprite(t);s.anchor.set(o.ax==null?.5:o.ax,o.ay==null?.5:o.ay);s.blendMode=o.blend||'add';s.tint=col(o.tint||0xffffff);
 const sc=(o.size||160)/Math.max(t.width,t.height);s.x=o.x;s.y=o.y;s.rotation=o.rot||0;(ACX.L[o.layer||'impact']).addChild(s);const a=o.alpha==null?1:o.alpha;
 const f=ACX.addFx({obj:s,ms:o.ms||400,upd:k=>{const e=o.ease?o.ease(k):1-Math.pow(1-k,3);const ss=sc*((o.s0==null?.8:o.s0)+((o.s1==null?1.1:o.s1)-(o.s0==null?.8:o.s0))*e);s.scale.set(ss*(o.flipX?-1:1),ss*(o.sy||1));
  const fi=o.fadeIn||.08;s.alpha=a*(k<fi?k/fi:k>(o.fadeAt||.55)?1-(k-(o.fadeAt||.55))/(1-(o.fadeAt||.55)):1);if(o.spin)s.rotation=(o.rot||0)+o.spin*k;if(o.follow){const p=o.follow();if(p){s.x=p.x;s.y=p.y}}}});f.sprite=s;return f};
})(window);
