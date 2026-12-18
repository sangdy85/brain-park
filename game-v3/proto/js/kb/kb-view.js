/* KB-02/03/06/07/13 왕국 아이소메트릭 렌더러 (Canvas 2D). 화면 연출만: 저장·경제 값을 바꾸지 않는다.
   좌표: 논리 타일 (x,y) → 세계 픽셀 X=(x-y)·TW/2, Y=(x+y)·TH/2 (2:1). 카메라 (camX,camY,z) → 화면.
   그리는 순서: 하늘 → 땅(경로 묶음 채우기) → 격자·배치 표시 → 그림자 → 물체(깊이 정렬) → 효과 → 상태 아이콘 → 배치 유령 */
(function(g){
'use strict';
const KC=()=>g.BP2.KB_CORE,K=()=>g.BP2.KD2_DATA,KD2=()=>g.BP2.KD2;
const TW=64,TH=32,ART_DIR='kb-art/';
const PH={'p.oak':74,'p.oak2':70,'p.pine':84,'p.pine2':58,'p.bush':34,'p.rock':30,'p.rock2':30,'p.flag':72,'p.lamp':54,'p.well':52,'p.crates':42,'p.flowers':26,'p.cart':30,'p.minecart':30,'p.hay':22,'p.windmill':84,'p.tent':52,'p.statue':54,'p.bench':26,'p.signpost':42,'p.cliff':60,'c.lumber':30,'c.stone':28};
const FIT={'b.palace.1':.86,'b.palace.2':.9,'b.palace.3':.9};
const iso=(x,y)=>[(x-y)*TW/2,(x+y)*TH/2];
const unIso=(X,Y)=>[(X/(TW/2)+Y/(TH/2))/2,(Y/(TH/2)-X/(TW/2))/2];
/* 결정적 난수 (장식 배치) */
const hash=(a,b,s)=>{let h=(a*374761393+b*668265263+(s|0)*2147483647)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};

/* ---------- 그림 불러오기 (필요한 것만, 한 번) ---------- */
const IMG=new Map();let loadedN=0;
function img(key){const m=(g.KB_ART||{})[key];if(!m)return null;let e=IMG.get(key);if(!e){e={im:new Image(),ok:false};e.im.decoding='async';e.im.onload=()=>{e.ok=true;loadedN++};e.im.src=ART_DIR+m.f;IMG.set(key,e)}return e.ok?e.im:null}
const meta=k=>(g.KB_ART||{})[k]||null;
const has=k=>!!meta(k);
/* 건물 외형 키: 단계가 없으면 가까운 아래 단계 */
function bldKey(id,tier){for(let t=tier;t>=1;t--)if(has(`b.${id}.${t}`))return `b.${id}.${t}`;for(let t=tier+1;t<=5;t++)if(has(`b.${id}.${t}`))return `b.${id}.${t}`;return null}

/* ---------- 효과 입자 ---------- */
class Fx{constructor(){this.p=[];this.max=260}
 add(o){if(this.p.length>=this.max)return;this.p.push(Object.assign({t:0,life:1,vx:0,vy:0,g:0,sz:6,a:1,kind:'spark'},o))}
 step(dt){const p=this.p;for(let i=p.length-1;i>=0;i--){const q=p[i];q.t+=dt;if(q.t>=q.life){p.splice(i,1);continue}q.vy+=q.g*dt;q.X+=q.vx*dt;q.Y+=q.vy*dt}}}

class KView{
 constructor(cv,o){this.cv=cv;this.ctx=cv.getContext('2d');this.o=o||{};this.camX=0;this.camY=0;this.z=1;this.W=1;this.H=1;this.dpr=1;
  this.model=null;this.mode='view';this.sel=null;this.ghost=null;this.fx=new Fx();this.walkers=[];this.t=0;this.lowfx=false;this.dirty=true;this.paths=null;this.static=[];
  this.stats={fps:0,frames:0,ms:0,draws:0,objs:0,walkers:0,last:0,worst:0,samples:[]};this.icons=[];this.anim=true;this.ptr=new Map();this.onTap=null;this.onGhost=null;this.onCam=null;
  this.resize();this.bindInput();}
 /* ---------- 카메라 ---------- */
 resize(){const r=this.cv.getBoundingClientRect();this.dpr=Math.min(2,g.devicePixelRatio||1);this.W=Math.max(1,r.width);this.H=Math.max(1,r.height);this.cv.width=Math.round(this.W*this.dpr);this.cv.height=Math.round(this.H*this.dpr)}
 toScreen(X,Y){return [(X-this.camX)*this.z+this.W/2,(Y-this.camY)*this.z+this.H/2]}
 toWorld(sx,sy){return [(sx-this.W/2)/this.z+this.camX,(sy-this.H/2)/this.z+this.camY]}
 tileAt(sx,sy){const [X,Y]=this.toWorld(sx,sy);return unIso(X,Y)}
 zoomRange(){const C=KC();const w=(C.N+C.MARGIN*2)*TW;return [Math.max(.28,Math.min(.6,this.W/w*1.25)),2.2]}
 setZoom(z,ax,ay){const [lo,hi]=this.zoomRange();z=Math.max(lo,Math.min(hi,z));if(ax==null){ax=this.W/2;ay=this.H/2}const [wx,wy]=this.toWorld(ax,ay);this.z=z;const [nx,ny]=this.toWorld(ax,ay);this.camX+=wx-nx;this.camY+=wy-ny;this.clamp();this.onCam&&this.onCam()}
 clamp(){const C=KC();const t=C.terr(this.palaceLv());const pad=6;const pts=[iso(t.x0-pad,t.y0-pad),iso(t.x1+pad,t.y0-pad),iso(t.x0-pad,t.y1+pad),iso(t.x1+pad,t.y1+pad)];
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);this.camX=Math.max(Math.min(...xs),Math.min(Math.max(...xs),this.camX));this.camY=Math.max(Math.min(...ys)-60,Math.min(Math.max(...ys),this.camY))}
 fit(){const C=KC();const t=C.terr(this.palaceLv());const w=t.s*TW,h=t.s*TH+120;this.z=1;const [lo,hi]=this.zoomRange();this.z=Math.max(lo,Math.min(.95,Math.min(this.W/w,this.H/h)*.95));const c=iso(C.C,C.C);this.camX=c[0];this.camY=c[1]-30;this.clamp()}
 centerOn(x,y){const c=iso(x,y);this.camX=c[0];this.camY=c[1];this.clamp()}
 palaceLv(){const s=this.model&&this.model.s;return s?KD2().palaceLv(s.kd2):1}
 /* ---------- 입력: 터치(이동·두 손가락 확대) · 마우스(끌기·휠) ---------- */
 bindInput(){const cv=this.cv;cv.style.touchAction='none';let down=null,pinch=null,moved=0;
  const pos=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);const p=pos(e);this.ptr.set(e.pointerId,p);
   if(this.ptr.size===1){down={p,cam:[this.camX,this.camY],t:performance.now(),drag:this.hitGhost(p)};moved=0}
   else if(this.ptr.size===2){const [a,b]=[...this.ptr.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z:this.z,m:[(a[0]+b[0])/2,(a[1]+b[1])/2]};down=null}});
  cv.addEventListener('pointermove',e=>{if(!this.ptr.has(e.pointerId))return;const p=pos(e);this.ptr.set(e.pointerId,p);
   if(pinch&&this.ptr.size>=2){const [a,b]=[...this.ptr.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);this.setZoom(pinch.z*d/Math.max(1,pinch.d),pinch.m[0],pinch.m[1]);return}
   if(!down)return;const dx=p[0]-down.p[0],dy=p[1]-down.p[1];moved=Math.max(moved,Math.hypot(dx,dy));
   if(down.drag&&this.ghost){if(moved>4){const [tx,ty]=this.tileAt(p[0],p[1]);const f=this.ghost.f;this.ghost.x=Math.round(tx-f/2);this.ghost.y=Math.round(ty-f/2);this.onGhost&&this.onGhost(this.ghost)}return}
   if(moved>6){this.camX=down.cam[0]-dx/this.z;this.camY=down.cam[1]-dy/this.z;this.clamp();this.onCam&&this.onCam()}});
  const up=e=>{const p=this.ptr.get(e.pointerId);this.ptr.delete(e.pointerId);if(this.ptr.size<2)pinch=null;
   if(down&&p&&moved<=6&&performance.now()-down.t<700)this.tap(p);if(this.ptr.size===0)down=null};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{this.ptr.delete(e.pointerId);down=null;pinch=null});
  cv.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e);this.setZoom(this.z*Math.exp(-e.deltaY*.0015),p[0],p[1])},{passive:false})}
 hitGhost(p){if(!this.ghost)return false;const [tx,ty]=this.tileAt(p[0],p[1]);const G=this.ghost;return tx>=G.x-1&&ty>=G.y-1&&tx<G.x+G.f+1&&ty<G.y+G.f+1}
 tap(p){/* 상태 아이콘이 먼저 (건물 위 수령 아이콘) */
  for(let i=this.icons.length-1;i>=0;i--){const c=this.icons[i];if(Math.hypot(p[0]-c.x,p[1]-c.y)<=c.r+6){this.onTap&&this.onTap({icon:c});return}}
  const [tx,ty]=this.tileAt(p[0],p[1]);const key=this.buildingAt(tx,ty,p);this.onTap&&this.onTap({key,tile:[Math.floor(tx),Math.floor(ty)]})}
 buildingAt(tx,ty,p){const s=this.model&&this.model.s;if(!s)return null;const C=KC();const occ=C.occMap(s.kb,s.kd2);const k=occ.get(Math.floor(tx)+','+Math.floor(ty));if(k)return k;
  /* 높은 건물 윗부분: 그려진 순서 역순으로 그림 상자 확인 */
  for(let i=this.static.length-1;i>=0;i--){const o=this.static[i];if(o.kind!=='b'||!o.box)continue;const b=o.box;if(p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]-b[4])return o.key}return null}

 /* ---------- 정적 장면 (배치·영토가 바뀔 때만 다시 계산) ---------- */
 rebuild(){const s=this.model.s,C=KC(),k=s.kd2;const pl=KD2().palaceLv(k);const t=C.terr(pl),I=C.inner(t);this.terrNow=t;
  const road=C.roads(s.kb,k);this.road=road;const roadArr=[...road.entries()].map(([s2,v])=>{const [x,y]=s2.split(',').map(Number);return {x,y,v}});
  const P=n=>new Path2D();const paths={wild:new Path2D(),terr:new Path2D(),main:new Path2D(),mainE:new Path2D(),path:new Path2D(),pathE:new Path2D(),rock:new Path2D(),field:new Path2D(),next:new Path2D()};
  const M=C.MARGIN;paths.wild.rect(-M,-M,C.N+2*M,C.N+2*M);paths.wild.rect(t.x0,t.y0,t.s,t.s);paths.terr.rect(t.x0,t.y0,t.s,t.s);
  if(pl<10){const n=C.terr(pl+1);paths.next.rect(n.x0,n.y0,n.s,n.s);paths.next.rect(t.x0,t.y0,t.s,t.s)}
  for(const r of roadArr){const main=r.v!=='path';(main?paths.mainE:paths.pathE).rect(r.x-.07,r.y-.07,1.14,1.14);(main?paths.main:paths.path).rect(r.x,r.y,1,1)}
  for(const it of C.instances(k)){const p=s.kb.pos[it.key];if(!p)continue;const f=C.footOf(it.id);if(it.id==='mine'||it.id==='quarry')paths.rock.rect(p[0]-.6,p[1]-.6,f+1.2,f+1.2)}
  this.paths=paths;
  /* 물체 목록 */
  const objs=[];const occ=C.occMap(s.kb,k);
  for(const it of C.instances(k)){const p=it.id==='palace'?C.PALACE_AT:s.kb.pos[it.key];if(!p)continue;const f=C.footOf(it.id);objs.push({kind:'b',key:it.key,id:it.id,i:it.i,x:p[0],y:p[1],f,h:f*1.6})}
  /* 담장: 영토 가장자리. 큰길이 지나는 두 칸은 정문 */
  const wt=Math.max(1,Math.min(5,Math.ceil(pl/2)));const wallTier=wt;
  for(let x=t.x0;x<t.x1;x++)for(const y of [t.y0,t.y1-1]){if(x===t.x0||x===t.x1-1)continue;objs.push({kind:'w',x,y,f:1,h:1.2,dir:'x',t:wallTier,tw:(x+y)%9===0})}
  for(let y=t.y0;y<t.y1;y++)for(const x of [t.x0,t.x1-1]){if(y===t.y0||y===t.y1-1)continue;if(x===t.x1-1&&(y===C.C-1||y===C.C))continue;objs.push({kind:'w',x,y,f:1,h:1.2,dir:'y',t:wallTier,tw:(x+y)%9===0})}
  for(const [x,y] of [[t.x0,t.y0],[t.x1-1,t.y0],[t.x0,t.y1-1],[t.x1-1,t.y1-1]])objs.push({kind:'w',x,y,f:1,h:2,tower:true,t:wallTier});
  objs.push({kind:'gate',x:t.x1-1,y:C.C-1,fx:1,fy:2,f:1,h:2,t:wallTier});
  /* 영토 밖 숲·바위 (결정적), 영토 안 빈 땅 장식 조금 */
  const TREES=['p.oak','p.oak2','p.pine','p.pine2','p.bush'];
  for(let x=-M;x<C.N+M;x++)for(let y=-M;y<C.N+M;y++){const inT=x>=t.x0&&y>=t.y0&&x<t.x1&&y<t.y1;const r=hash(x,y,7);
   if(!inT){const near=Math.min(Math.abs(x-t.x0+.5),Math.abs(x-t.x1+.5),Math.abs(y-t.y0+.5),Math.abs(y-t.y1+.5));const outside=x<t.x0-1||y<t.y0-1||x>t.x1||y>t.y1;if(!outside)continue;
    const dens=.30;if(r<dens){const kk=r<.03?'p.rock':r<.05?'p.rock2':TREES[Math.floor(hash(x,y,3)*TREES.length)];objs.push({kind:'d',x,y,f:1,h:1.6,art:kk,jx:hash(x,y,5)-.5,jy:hash(x,y,6)-.5,sc:.8+hash(x,y,9)*.5})}}
   else if(x>I.x0&&y>I.y0&&x<I.x1-1&&y<I.y1-1&&!occ.has(x+','+y)&&!road.has(x+','+y)&&!C.isRoadReserved(x,y)&&!(x>=C.C-2&&x<C.C+2&&y>=C.C-2&&y<C.C+2)){
    /* 건물 바로 옆 한 칸은 비움. 왕궁에서 멀수록 작은 숲(덩어리 잡음)과 마을 소품을 조금 더 */
    let nb=false;for(let i=-1;i<=1&&!nb;i++)for(let j=-1;j<=1;j++)if(occ.has((x+i)+','+(y+j))){nb=true;break}
    if(!nb){const dc=Math.max(Math.abs(x-C.C),Math.abs(y-C.C));const grove=hash(x>>2,y>>2,11);const dens=.03+(dc>7?(grove>.62?.32:.04):0);
     if(r<dens){const q=hash(x,y,13);const art=grove>.62&&dc>7?(q<.08?'p.rock2':TREES[Math.floor(q*TREES.length)]):(q<.18?'p.flowers':q<.34?'p.bush':q<.44?'p.hay':q<.52?'p.crates':q<.58?'p.well':q<.63?'p.bench':'p.oak');
      objs.push({kind:'d',x,y,f:1,h:1.2,art,jx:(hash(x,y,5)-.5)*.5,jy:(hash(x,y,6)-.5)*.5,sc:.65+q*.25,inner:true})}}}}
  /* 영토 안 고정 소품: 왕궁 앞 깃발 두 개, 가로등, 우물 */
  const deco=[[C.C+3,C.C-2,'p.flag'],[C.C+3,C.C+1,'p.flag'],[C.C+5,C.C-2,'p.lamp'],[C.C+5,C.C+1,'p.lamp']];
  for(const [x,y,a] of deco){if(occ.has(x+','+y)||x>=I.x1||y>=I.y1)continue;objs.push({kind:'d',x,y,f:1,h:1.6,art:a,jx:0,jy:0,sc:a==='p.flag'?1:.8,fixed:true,wave:a==='p.flag'})}
  objs.forEach(o=>{const fx=o.fx||o.f,fy=o.fy||o.f;o.x1=o.x+fx;o.y1=o.y+fy;o.cs=o.x+fx/2+o.y+fy/2});
  this.static=this.topo(objs);this.dirty=false;this.walkersFor&&this.walkersFor()}
 /* 깊이 정렬: 화면에서 겹치는 두 물체만 비교 (분리축: 한쪽 x 끝 ≤ 다른 쪽 x 시작 → 뒤). 나머지는 중심 합 */
 behind(a,b){if(a.x1<=b.x&&!(b.y1<=a.y))return true;if(b.x1<=a.x&&!(a.y1<=b.y))return false;if(a.y1<=b.y&&!(b.x1<=a.x))return true;if(b.y1<=a.y&&!(a.x1<=b.x))return false;return a.cs<b.cs}
 sbox(o){const l=iso(o.x,o.y1),r=iso(o.x1,o.y),b=iso(o.x1,o.y1),t=iso(o.x,o.y);return [l[0],t[1]-o.h*TW,r[0],b[1]]}
 topo(objs){objs.sort((a,b)=>a.cs-b.cs);const n=objs.length;const bx=objs.map(o=>this.sbox(o));const indeg=new Int32Array(n);const adj=Array.from({length:n},()=>[]);
  /* 겹침 후보는 화면 x 구간으로 거름 */
  const ord=[...objs.keys()].sort((i,j)=>bx[i][0]-bx[j][0]);
  for(let a=0;a<n;a++){const i=ord[a];for(let c=a+1;c<n;c++){const j=ord[c];if(bx[j][0]>=bx[i][2])break;if(bx[j][1]>=bx[i][3]||bx[i][1]>=bx[j][3])continue;
    if(objs[i].kind==='d'&&objs[j].kind==='d')continue;const ib=this.behind(objs[i],objs[j]);if(ib){adj[i].push(j);indeg[j]++}else{adj[j].push(i);indeg[i]++}}}
  /* Kahn (중심 합이 작은 것부터) */
  const out=[];const ready=[];for(let i=0;i<n;i++)if(!indeg[i])ready.push(i);ready.sort((a,b)=>objs[b].cs-objs[a].cs);
  while(ready.length){const i=ready.pop();out.push(objs[i]);for(const j of adj[i]){if(--indeg[j]===0){let k=ready.length;while(k>0&&objs[ready[k-1]].cs<objs[j].cs)k--;ready.splice(k,0,j)}}}
  if(out.length<n){const seen=new Set(out);for(const o of objs)if(!seen.has(o))out.push(o)}return out}

 /* ---------- 그리기 ---------- */
 frame(now,dt){const t0=performance.now();if(!this.model)return;if(this.dirty||!this.paths)this.rebuild();this.t+=dt;
  const ctx=this.ctx,dpr=this.dpr,z=this.z;ctx.setTransform(1,0,0,1,0,0);this.stats.draws=0;
  /* 하늘 */
  const sky=ctx.createLinearGradient(0,0,0,this.cv.height);sky.addColorStop(0,'#26365e');sky.addColorStop(1,'#13203a');ctx.fillStyle=sky;ctx.fillRect(0,0,this.cv.width,this.cv.height);
  /* 땅: 타일 공간 행렬 한 번 → 경로 채우기 */
  const ox=(this.W/2-this.camX*z)*dpr,oy=(this.H/2-this.camY*z)*dpr;
  ctx.setTransform(z*TW/2*dpr,z*TH/2*dpr,-z*TW/2*dpr,z*TH/2*dpr,ox,oy);
  const pat=(k,rep)=>{const im=img(k);if(!im)return null;this._pat=this._pat||{};let p=this._pat[k];if(!p){p=ctx.createPattern(im,'repeat');p.setTransform(new DOMMatrix().scale(rep/im.width));this._pat[k]=p}return p};
  const P=this.paths;
  ctx.fillStyle=pat('g.wild',4)||'#2f5a2a';ctx.fill(P.wild,'evenodd');ctx.fillStyle='rgba(10,20,25,.38)';ctx.fill(P.wild,'evenodd');
  ctx.fillStyle=pat('g.grass',3)||'#5aa040';ctx.fill(P.terr);
  if(this.mode!=='view'||this.showNext){ctx.fillStyle='rgba(255,230,140,.10)';ctx.fill(P.next,'evenodd')}
  ctx.fillStyle=pat('g.rockground',2.5)||'#8b8478';ctx.fill(P.rock);
  ctx.fillStyle='#6b5232';ctx.fill(P.pathE);ctx.fillStyle=pat('g.dirt',2.5)||'#b08a58';ctx.fill(P.path);
  ctx.fillStyle='#4f4a44';ctx.fill(P.mainE);ctx.fillStyle=pat('g.cobble',2)||'#9a958c';ctx.fill(P.main);
  /* 격자·배치 표시 */
  if(this.mode!=='view')this.drawGrid(ctx);
  /* 건물 그림자·접지 (빛: 왼쪽 위 → 그림자는 오른쪽 아래) */
  for(const o of this.static){if(o.kind!=='b')continue;ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();ctx.moveTo(o.x+.15,o.y+.35);ctx.lineTo(o.x1+.45,o.y+.35);ctx.lineTo(o.x1+.45,o.y1+.25);ctx.lineTo(o.x+.15,o.y1+.25);ctx.closePath();ctx.fill()}
  ctx.setTransform(dpr,0,0,dpr,0,0);
  /* 물체 */
  const vis=[this.W*-.1,-this.H*.15,this.W*1.1,this.H*1.25];this.icons=[];let nobj=0;
  const list=this.mergeWalkers();
  for(const o of list){const bb=this.sbox(o);const a=this.toScreen(bb[0],bb[1]),b=this.toScreen(bb[2],bb[3]);if(b[0]<vis[0]||a[0]>vis[2]||b[1]<vis[1]||a[1]>vis[3])continue;nobj++;this.drawObj(ctx,o,now)}
  /* 효과 */
  this.fx.step(dt);this.drawFx(ctx);
  /* 상태 아이콘 */
  for(const o of this.static)if(o.kind==='b')this.drawStatus(ctx,o,now);
  if(this.ghost)this.drawGhost(ctx);
  const ms=performance.now()-t0;const S=this.stats;S.objs=nobj;S.walkers=this.walkers.length;S.ms=S.ms*.9+ms*.1;S.frames++;S.samples.push(dt*1000);if(S.samples.length>240)S.samples.shift()}
 drawGrid(ctx){const s=this.model.s,C=KC();const t=this.terrNow,I=C.inner(t);ctx.save();const z=this.z,dpr=this.dpr;const ox=(this.W/2-this.camX*z)*dpr,oy=(this.H/2-this.camY*z)*dpr;
  ctx.setTransform(z*TW/2*dpr,z*TH/2*dpr,-z*TW/2*dpr,z*TH/2*dpr,ox,oy);
  /* 건설 가능 칸 (빈 칸) 옅은 초록, 길·광장 칸 옅은 회색 */
  if(this.freeTiles){ctx.fillStyle='rgba(120,255,140,.16)';ctx.fill(this.freeTiles)}
  ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=.03;ctx.beginPath();for(let x=I.x0;x<=I.x1;x++){ctx.moveTo(x,I.y0);ctx.lineTo(x,I.y1)}for(let y=I.y0;y<=I.y1;y++){ctx.moveTo(I.x0,y);ctx.lineTo(I.x1,y)}ctx.stroke();
  ctx.strokeStyle='rgba(255,220,120,.7)';ctx.lineWidth=.06;ctx.strokeRect(I.x0,I.y0,I.x1-I.x0,I.y1-I.y0);ctx.restore()}
 setFree(set){const p=new Path2D();for(const s of set){const [x,y]=s.split(',').map(Number);p.rect(x+.04,y+.04,.92,.92)}this.freeTiles=p}
 /* 화면 상자 → 그림 그리기 (바닥 기준점 정렬): 그림의 바닥 다이아몬드 폭 = 점유 폭, 맨 아래 꼭짓점 = 점유 아래 꼭짓점 */
 drawSprite(ctx,key,x,y,f,o){o=o||{};const m=meta(key);const im=img(key);if(!m||!im)return null;const [iw,ih]=m.size;
  const bw=(m.r-m.l)*iw;const sc=o.hpx?o.hpx/ih*(o.scale||1)*this.z:(o.w||f*TW)/bw*(o.scale||1)*(FIT[key]||1)*this.z;const bot=iso(x+f,y+f);const [sx,sy]=this.toScreen(bot[0]+(o.dx||0),bot[1]+(o.dy||0));
  const w=iw*sc,h=ih*sc;let L=sx-m.b[0]*iw*sc,T=sy-m.b[1]*ih*sc;
  ctx.save();if(o.alpha!=null)ctx.globalAlpha=o.alpha;if(o.filter)ctx.filter=o.filter;
  if(o.flip){ctx.translate(sx,0);ctx.scale(-1,1);ctx.translate(-sx,0)}
  if(o.clip!=null){/* 아래에서부터 일부만 (공사 중 벽 올라가는 모습) */const ch=h*o.clip;ctx.beginPath();ctx.rect(L-2,T+h-ch,w+4,ch+2);ctx.clip()}
  if(o.sway){ctx.translate(sx,sy);ctx.transform(1,0,o.sway,1,0,0);ctx.translate(-sx,-sy)}
  ctx.drawImage(im,L,T,w,h);ctx.restore();this.stats.draws++;return [L,T,L+w,T+h,f*TH*this.z]}
 drawObj(ctx,o,now){const st=this.model.st||{};
  if(o.kind==='b'){const S=st[o.key]||{};this.drawBuilding(ctx,o,S,now);return}
  if(o.kind==='w'){const k=o.tower?`w.tower.${o.t}`:`w.seg.${o.t}`;const kk=has(k)?k:(o.tower?'w.tower.1':'w.seg.1');if(o.tower){this.drawSprite(ctx,kk,o.x,o.y,1,{scale:1.25});return}this.drawSeg(ctx,kk,o);return}
  if(o.kind==='gate'){const k=has(`w.gate.${o.t}`)?`w.gate.${o.t}`:'w.gate.1';this.drawSprite(ctx,k,o.x,o.y,2,{w:TW*1.05,dx:-TW/4,dy:-TH/4,scale:1.25});return}
  if(o.kind==='d'){const sway=o.wave?Math.sin(this.t*2.2+o.x)*.06:(o.art.startsWith('p.oak')||o.art.startsWith('p.pine'))&&this.anim?Math.sin(this.t*1.1+o.x*.7+o.y)*.015:0;
   this.drawSprite(ctx,o.art,o.x+o.jx*.4-.5,o.y+o.jy*.4-.5,1,{scale:o.sc,hpx:PH[o.art]||50,sway});return}
  if(o.kind==='walker'){this.drawWalker(ctx,o)}}
 drawBuilding(ctx,o,S,now){const tier=KC().tierOf(S.lv||1);const key=bldKey(o.id,tier);const prog=S.st==='build'?S.prog:S.st==='upgrade'?S.upg&&S.upg.prog:null;
  if(S.st==='build'){/* 새 건물 공사: 단계별 외형 */const stg=KC().stageOf(prog||0);
   if(stg===0){this.drawSprite(ctx,'c.found',o.x,o.y,o.f,{scale:1})}
   else if(stg===1){this.drawSprite(ctx,'c.found',o.x,o.y,o.f,{});this.drawSprite(ctx,'c.frame',o.x,o.y,o.f,{scale:.95})}
   else if(stg===2){const k1=bldKey(o.id,1);this.drawSprite(ctx,'c.found',o.x,o.y,o.f,{});o.box=this.drawSprite(ctx,k1,o.x,o.y,o.f,{clip:.35+(prog-.5)*2.4});this.drawSprite(ctx,'c.scaf',o.x,o.y,o.f,{scale:1.02,alpha:.95})}
   else{const k1=bldKey(o.id,1);o.box=this.drawSprite(ctx,k1,o.x,o.y,o.f,{});this.drawSprite(ctx,'c.scaf',o.x,o.y,o.f,{scale:1.02,alpha:Math.max(.25,1-(prog-.75)*3)})}
   this.drawPiles(ctx,o);return}
  const broken=S.st==='broken'||S.st==='repair';
  o.box=this.drawSprite(ctx,key,o.x,o.y,o.f,{filter:broken?'saturate(.45) brightness(.72)':null});
  /* 같은 단계 안 레벨 차이: 짝수 레벨은 깃발·장식 추가 */
  if(!broken&&S.lv%2===0&&o.id!=='palace'){const fl=iso(o.x+.25,o.y1-.25);this.drawSprite(ctx,'p.flag',o.x-.1,o.y1-1.3,1,{scale:S.lv>=10?.72:.62,hpx:72,sway:Math.sin(this.t*2.4+o.x)*.05})}
  if(broken){this.drawSprite(ctx,'c.rubble',o.x+o.f*.15,o.y+o.f*.5,Math.max(1,o.f*.6),{});if(o.f>=3)this.drawSprite(ctx,'c.rubble2',o.x+o.f*.5,o.y+o.f*.1,Math.max(1,o.f*.5),{})}
  if(S.st==='upgrade'){/* 업그레이드: 기존 건물은 그대로 보이고 아래쪽 절반에만 비계 */this.drawSprite(ctx,'c.scaf',o.x,o.y,o.f,{scale:1.04,alpha:.9,clip:.5});this.drawPiles(ctx,o)}
  if(o.id==='farm'&&!broken){/* 풍차 (날개 회전은 생산 중일 때만) */const wx=o.x1-.1,wy=o.y-.2;this.drawSprite(ctx,'p.windmill',wx,wy,1,{scale:.95,w:TW});const m=meta('p.windmill');const bl=img('p.blades');
   if(m&&bl){const bot=iso(wx+1,wy+1);const [sx,sy]=this.toScreen(bot[0],bot[1]);const sc=TW/((m.r-m.l)*m.size[0])*.95*this.z;const hx=sx+(.5-m.b[0])*m.size[0]*sc,hy=sy-(m.b[1]-.30)*m.size[1]*sc;
    const on=!S.prodStop&&this.anim;o.rot=(o.rot||0)+(on?.03:0);const bs=m.size[0]*sc*1.15;ctx.save();ctx.translate(hx,hy);ctx.rotate(o.rot);ctx.drawImage(bl,-bs/2,-bs/2,bs,bs);ctx.restore()}}}
 /* 담장 한 칸: 그림 바닥선 가운데를 타일 가운데 선에 맞춤 (x 방향은 그대로, y 방향은 좌우 뒤집기) */
 drawSeg(ctx,key,o){const m=meta(key),im=img(key);if(!m||!im)return;const [iw,ih]=m.size;const sc=TW/2*1.12/iw*this.z;const w=iw*sc,h=ih*sc;const c=iso(o.x+.5,o.y+.5);const [sx,sy]=this.toScreen(c[0],c[1]);
  const ay=m.b[1]*h-.25*w;ctx.save();ctx.translate(sx,sy);if(o.dir==='y')ctx.scale(-1,1);ctx.drawImage(im,-w/2,-ay,w,h);ctx.restore();this.stats.draws++}
 drawPiles(ctx,o){this.drawSprite(ctx,'c.lumber',o.x1-.5,o.y1-1.3,1,{hpx:30});this.drawSprite(ctx,'c.stone',o.x1-1.3,o.y1-.5,1,{hpx:28})}
 drawWalker(ctx,o){const m=meta(o.art);const im=img(o.art);if(!m||!im)return;const [X,Y]=iso(o.wx,o.wy);const [sx,sy]=this.toScreen(X,Y);const hgt=(o.hgt||30)*this.z;const sc=hgt/(m.size[1]);
  const bob=o.moving?Math.abs(Math.sin(o.ph*9))*3*this.z:Math.sin(o.ph*2)*.8*this.z;const w=m.size[0]*sc;
  ctx.save();ctx.globalAlpha=.25;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(sx,sy,w*.32,w*.12,0,0,7);ctx.fill();ctx.restore();
  ctx.save();ctx.translate(sx,sy-bob);if(o.flip)ctx.scale(-1,1);if(o.act){ctx.rotate(Math.sin(o.ph*10)*.12)}ctx.drawImage(im,-m.b[0]*m.size[0]*sc,-m.b[1]*m.size[1]*sc,w,m.size[1]*sc);
  if(o.carry){const c=img(o.carry);const cm=meta(o.carry);if(c&&cm){const cs=hgt*.55/cm.size[1];ctx.drawImage(c,-cm.size[0]*cs/2,-hgt*1.05,cm.size[0]*cs,cm.size[1]*cs)}}
  ctx.restore();this.stats.draws++}
 drawFx(ctx){ctx.save();for(const q of this.fx.p){const [sx,sy]=this.toScreen(q.X,q.Y);const k=q.t/q.life;const a=q.a*(1-k);
   if(q.kind==='spark'){ctx.globalCompositeOperation='lighter';ctx.fillStyle=`rgba(${q.c||'255,190,80'},${a})`;ctx.beginPath();ctx.arc(sx,sy,q.sz*this.z*(1-k*.5),0,7);ctx.fill()}
   else if(q.kind==='smoke'){ctx.globalCompositeOperation='source-over';const im=img('e.smoke');const s=q.sz*this.z*(1+k*1.6);if(im){ctx.globalAlpha=a*.55;ctx.drawImage(im,sx-s/2,sy-s/2,s,s);ctx.globalAlpha=1}}
   else if(q.kind==='sparkle'){ctx.globalCompositeOperation='lighter';const im=img('e.sparkle');const s=q.sz*this.z*(1+k);if(im){ctx.globalAlpha=a;ctx.drawImage(im,sx-s/2,sy-s/2,s,s);ctx.globalAlpha=1}}
   else if(q.kind==='magic'){ctx.globalCompositeOperation='lighter';const im=img('e.magic');if(im){const s=q.sz*this.z;ctx.save();ctx.translate(sx,sy);ctx.scale(1,.5);ctx.rotate(this.t*.8);ctx.globalAlpha=a;ctx.drawImage(im,-s/2,-s/2,s,s);ctx.restore()}}
   else if(q.kind==='arrow'){ctx.globalCompositeOperation='source-over';const im=img('p.arrow');if(im){const s=q.sz*this.z;ctx.save();ctx.translate(sx,sy);ctx.rotate(Math.atan2(q.vy,q.vx));ctx.globalAlpha=Math.min(1,a*2);ctx.drawImage(im,-s/2,-s/6,s,s/3);ctx.restore()}}
   else if(q.kind==='ring'){ctx.globalCompositeOperation='lighter';ctx.strokeStyle=`rgba(255,240,170,${a})`;ctx.lineWidth=4*this.z;ctx.beginPath();ctx.ellipse(sx,sy,q.sz*this.z*(.3+k),q.sz*this.z*(.15+k*.5),0,0,7);ctx.stroke()}}
  ctx.restore()}
 /* 상태 아이콘 (건물 위). 수령 가능이면 눌러서 바로 받기 */
 drawStatus(ctx,o,now){const S=(this.model.st||{})[o.key];if(!S||!o.box)return;const b=o.box;const cx=(b[0]+b[2])/2,top=b[1]+(b[3]-b[1])*.06;const r=Math.max(13,17*Math.min(1.2,this.z));
  let ic=null,ring=null,bar=null;const ready=S.flags&&S.flags.includes('ready');
  if(S.st==='build'||S.st==='upgrade'){ic='i.hammer';bar=S.st==='build'?S.prog:S.upg.prog}
  else if(S.st==='broken'){ic='i.warn';ring='#ff6060'}else if(S.st==='repair'){ic='i.wrench';ring='#ffd060';bar=S.brk&&S.brk.until?Math.max(0,Math.min(1,1-(S.brk.until-now)/(S.brk.min*60000))):null}
  else if(ready){ic=this.readyIcon(o,S);ring='#ffe27a'}else if(S.st==='cap'||S.st==='full'){ic='i.full';ring='#ff9d4a'}else if(S.st==='lack'){ic='i.sleep';ring='#8ab8ff'}
  if(!ic)return;const bounce=ready?Math.sin(this.t*4+o.x)*3:0;const y=top-r-4+bounce;
  ctx.save();ctx.fillStyle='rgba(18,22,44,.86)';ctx.strokeStyle=ring||'rgba(255,255,255,.7)';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(cx,y,r,0,7);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(cx-5,y+r-1);ctx.lineTo(cx,y+r+7);ctx.lineTo(cx+5,y+r-1);ctx.fill();
  const im=img(ic);if(im){const s=r*1.5;ctx.drawImage(im,cx-s/2,y-s/2,s,s)}else if(ic.startsWith('ui.')||ic.startsWith('mat.')){}
  if(bar!=null){const w=r*3.2;ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(cx-w/2,y+r+9,w,7);ctx.fillStyle='#7be37b';ctx.fillRect(cx-w/2+1,y+r+10,(w-2)*Math.max(0,Math.min(1,bar)),5)}
  ctx.restore();if(ready||S.st==='broken')this.icons.push({x:cx,y,r,key:o.key,st:S.st,ready})}
 readyIcon(o,S){const R={mine:'r.ore',sawmill:'r.wood',quarry:'r.stone',farm:'r.food',market:'r.gold',smith:'r.weapon',armory:'r.armor',guild:'r.gold'};const k=R[o.id]||'i.check';return has(k)?k:'i.check'}
 drawGhost(ctx){const G=this.ghost;const C=KC();const ok=G.ok;ctx.save();const z=this.z,dpr=this.dpr;const ox=(this.W/2-this.camX*z)*dpr,oy=(this.H/2-this.camY*z)*dpr;
  ctx.setTransform(z*TW/2*dpr,z*TH/2*dpr,-z*TW/2*dpr,z*TH/2*dpr,ox,oy);ctx.fillStyle=ok?'rgba(80,255,120,.35)':'rgba(255,70,70,.4)';ctx.fillRect(G.x,G.y,G.f,G.f);
  ctx.strokeStyle=ok?'#7dff9a':'#ff6b6b';ctx.lineWidth=.08;ctx.strokeRect(G.x,G.y,G.f,G.f);if(G.bad){ctx.fillStyle='rgba(255,40,40,.55)';for(const [x,y] of G.bad)ctx.fillRect(x+.08,y+.08,.84,.84)}
  if(G.door){ctx.fillStyle='rgba(255,230,120,.6)';ctx.fillRect(G.door[0]+.2,G.door[1]+.2,.6,.6)}
  ctx.setTransform(dpr,0,0,dpr,0,0);const key=bldKey(G.id,G.tier||1);this.drawSprite(ctx,key,G.x,G.y,G.f,{alpha:.72});ctx.restore()}
 /* ---------- 주민·작업자 (길을 따라 이동, 화면 연출만) ---------- */
 mergeWalkers(){if(!this.walkers.length)return this.static;const st=this.static;const out=st.slice();
  const ws=this.walkers.map(w=>{const o=w;o.x=w.wx-.15;o.y=w.wy-.15;o.x1=w.wx+.15;o.y1=w.wy+.15;o.cs=w.wx+w.wy;o.f=.3;o.h=.6;return o}).sort((a,b)=>a.cs-b.cs);
  /* 각 주민: 화면에서 겹치며 뒤에 있어야 하는 정적 물체들 뒤에 넣음 */
  const ins=[];for(const w of ws){let idx=-1;const wb=this.sbox(w);for(let i=0;i<st.length;i++){const o=st[i];if(o.kind==='d'&&!o.inner&&!o.fixed)continue;const b=this.sbox(o);if(b[0]>=wb[2]||wb[0]>=b[2]||b[1]>=wb[3]||wb[1]>=b[3])continue;if(this.behind(o,w))idx=i}ins.push([idx,w])}
  ins.sort((a,b)=>b[0]-a[0]||b[1].cs-a[1].cs);for(const [idx,w] of ins)out.splice(idx+1,0,w);return out}
}
g.KB_VIEW={KView,iso,unIso,TW,TH,img,meta,has,bldKey,hash,loaded:()=>loadedN};
})(window);
