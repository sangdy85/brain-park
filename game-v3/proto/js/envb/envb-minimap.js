/* B-03 탐험 미니맵 — 실제 탐험 자료(window.__v3x: map·hero·cam)를 그대로 읽어 그린다. 좌표 = 탐험 좌표 × (미니맵 너비 / map.W).
   - 표시: 플레이어 위치·방향, 화면에 보이는 범위, 지역 경계, 길(이동 경로), 건물·큰 장애물, NPC, 조사 지점, 몬스터(다음 차례/대기/보스), 출입구.
   - 공개 규칙: 지나간 곳 둘레만 밝힘(안개). 안개 속 NPC·몬스터·소품은 그리지 않음. 다만 '다음 전투' 위치는 HUD 에 이미 나오는 진행 목표라 항상 표시.
     밝힌 범위는 화면 메모리에만 두고 저장하지 않는다(저장 정책 그대로).
   - 미니맵을 누르면 같은 자료로 확대 지도(범례·이름 포함)를 띄운다. 확대 지도가 열려 있으면 탐험은 멈춘다(기존 모달과 같은 방식).
   - 크기·위치: 오른쪽 위, 위쪽 HUD 아래. 조이스틱(왼쪽 아래)·행동 단추(오른쪽 아래)를 가리지 않게 화면 높이의 1/3 이하. */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on||!g.DR)return;
const {SCREENS,snd}=g.DR;const ex=SCREENS.explore;if(!ex)return;
const css=`
.envb-mm{position:absolute;z-index:6;top:calc(var(--sa-t,0px) + 66px);right:calc(var(--sa-r,0px) + 10px);padding:0;border:0;background:none;cursor:pointer;
 width:clamp(132px,24vw,236px);border-radius:10px;box-shadow:0 0 0 2px #c9a55a,0 0 0 4px rgba(20,16,40,.85),0 6px 14px rgba(0,0,0,.45);overflow:hidden;line-height:0}
.envb-mm canvas{display:block;width:100%;height:auto}
.envb-mm b{position:absolute;left:0;right:0;bottom:0;font:700 11px/16px system-ui,sans-serif;color:#ffe9a8;background:linear-gradient(transparent,rgba(14,12,32,.85));text-align:center;letter-spacing:.02em;pointer-events:none}
@media (max-height:430px){.envb-mm{top:calc(var(--sa-t,0px) + 58px);width:clamp(120px,22vw,200px)}}
.envb-big{position:fixed;inset:0;z-index:60;background:rgba(8,8,22,.78);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;padding:calc(var(--sa-t,0px) + 8px) calc(var(--sa-r,0px) + 8px) calc(var(--sa-b,0px) + 8px) calc(var(--sa-l,0px) + 8px)}
.envb-big .bx{position:relative;border-radius:12px;box-shadow:0 0 0 3px #c9a55a,0 0 0 6px rgba(20,16,40,.9);overflow:hidden;line-height:0}
.envb-big h3{margin:0;font:800 16px system-ui,sans-serif;color:#ffe9a8}
.envb-big .lg{display:flex;flex-wrap:wrap;gap:4px 12px;justify-content:center;font:600 12px system-ui,sans-serif;color:#eee;max-width:96vw}
.envb-big .lg i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:4px;vertical-align:-1px}
.envb-big .x{position:absolute;top:calc(var(--sa-t,0px) + 10px);right:calc(var(--sa-r,0px) + 12px);min-width:44px;min-height:44px}
`;
function style(){if(document.getElementById('envb-mm-css'))return;const s=document.createElement('style');s.id='envb-mm-css';s.textContent=css;document.head.appendChild(s)}
const IM={};const img=src=>{if(!IM[src]){const i=new Image();i.src=src;IM[src]=i}return IM[src]};const ok=i=>i&&i.complete&&i.naturalWidth>0;
const SEEN=ENVB.seen=ENVB.seen||{};const CELL=80;const FOG={};
/* 소품 분류: 건물·큰 장애물은 갈색 덩어리, 나무는 짙은 초록 점, 작은 소품은 생략 */
const kindOf=p=>{const k=p.key||'';if(p.invis||p.deco)return null;if(/fence/.test(k))return 'fence';if(/crates|hay|cart|post|flowers|barrel|sack/.test(k))return null;if(/house|ruin|tent|well|gate|camp|b\.|bld/.test(k))return 'bld';if(/oak|pine|burnt|tree/.test(k))return 'tree';if(/rock|cliff/.test(k))return 'rock';if(/fence/.test(k))return 'fence';return 'bld'};
/* B-R13 (사용자 18:24 "미니맵 지나간 곳 저장"): 지나간 칸을 화면 상태 저장(V3.ui(), localStorage bp-v3-ui:v1:<계정>)의 envbMm 에 지도별 비트마스크로.
   형식 envbMm[mapId] = "열x행:base64" (칸 80px, 지도 밖 칸은 저장 안 함). 필드가 없으면 빈 상태로 시작, 다른 필드는 건드리지 않음.
   새 캐릭터(V3.newChar → 화면 상태 새로 만듦)·초기화(resetChar)면 같이 지워짐. ?mmsave=0 이면 저장 안 함(이전 동작). */
const MMSAVE=new URLSearchParams(location.search).get('mmsave')!=='0';let UREF=null,dirty={},saveT=0;
function uiOf(){try{return g.V3&&g.V3.ui?g.V3.ui():null}catch(e){return null}}
function dims(m){return [Math.max(1,Math.ceil((m.W||1)/CELL)),Math.max(1,Math.ceil((m.H||1)/CELL))]}
function enc(S,m){const [c,r]=dims(m);const by=new Uint8Array(Math.ceil(c*r/8));S.forEach(k=>{const q=k.split(',');const i=+q[0],j=+q[1];if(i<0||j<0||i>=c||j>=r)return;const b=j*c+i;by[b>>3]|=1<<(b&7)});let t='';for(const v of by)t+=String.fromCharCode(v);return c+'x'+r+':'+btoa(t)}
function dec(str,S){try{const mm=/^(\d+)x(\d+):(.*)$/.exec(str||'');if(!mm)return;const c=+mm[1],r=+mm[2];const t=atob(mm[3]);for(let b=0;b<c*r;b++)if(t.charCodeAt(b>>3)&(1<<(b&7)))S.add((b%c)+','+Math.floor(b/c))}catch(e){}}
function setOf(m){const U=uiOf();if(U!==UREF){UREF=U;for(const k of Object.keys(SEEN))delete SEEN[k];dirty={}}/* 다른 캐릭터·새 게임이면 기억 비움 */
 let S=SEEN[m.id];if(!S){S=SEEN[m.id]=new Set();if(MMSAVE&&U&&U.envbMm&&U.envbMm[m.id])dec(U.envbMm[m.id],S)}return S}
function flush(){const U=uiOf();if(!MMSAVE||!U||U!==UREF)return;let any=false;for(const id of Object.keys(dirty)){const d=dirty[id];U.envbMm=U.envbMm||{};U.envbMm[id]=enc(SEEN[id]||new Set(),d);any=true}dirty={};if(any)try{g.V3.saveUi()}catch(e){}}
addEventListener('pagehide',flush);setInterval(()=>{if(Object.keys(dirty).length)flush()},2000);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
function reveal(x,mapId,R){const m=x.map&&x.map.id===mapId?x.map:{id:mapId,W:0,H:0};const S=setOf(m);const n0=S.size;const cx=Math.floor(x.hero.x/CELL),cy=Math.floor(x.hero.y/CELL),n=Math.ceil(R/CELL);
 const [mc,mr]=m.W?dims(m):[1e9,1e9];/* 지도 밖 칸은 기억·저장 안 함 */
 for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){if((i*i+j*j)*CELL*CELL>R*R)continue;const a=cx+i,b=cy+j;if(a<0||b<0||a>=mc||b>=mr)continue;S.add(a+','+b)}
 if(S.size!==n0&&m.W){dirty[mapId]=m;const t=Date.now();if(t-saveT>1500){saveT=t;flush()}}return S}
const seenAt=(S,x,y)=>S.has(Math.floor(x/CELL)+','+Math.floor(y/CELL));
/* 공용 그리기: 미니맵과 확대 지도가 같은 함수를 쓴다 (big=true 이면 이름·크게) */
function paint(ctx,w,h,x,S,t,big){const m=x.map;const k=w/m.W;const HI=x.HI?x.HI():{at:0};const st=e=>e.i<HI.at?'gone':e.i===HI.at?'next':'wait';
 ctx.clearRect(0,0,w,h);
 /* 바닥: 한 장 그림이면 축소본, 아니면 지역 색 + 길 */
 const bg=m.bg?img(m.bg):null;
 if(ok(bg))ctx.drawImage(bg,0,0,w,h);else{ctx.fillStyle=['#7fb36a','#8a8f86','#c27b55','#5a4c48','#3c3550','#5b3a2c'][m.region|0]||'#7fb36a';ctx.fillRect(0,0,w,h)}
 /* 이동 경로 */
 if(m.pts&&!ok(bg)){ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();m.pts.forEach((p,i)=>i?ctx.lineTo(p[0]*k,p[1]*k):ctx.moveTo(p[0]*k,p[1]*k));ctx.strokeStyle='rgba(255,244,214,.55)';ctx.lineWidth=Math.max(2,70*k);ctx.stroke();
  ctx.setLineDash([Math.max(3,26*k),Math.max(3,22*k)]);ctx.strokeStyle='rgba(120,80,40,.55)';ctx.lineWidth=Math.max(1,10*k);ctx.stroke();ctx.setLineDash([])}
 /* 건물·장애물 */
 for(const p of m.props){const c=kindOf(p);if(!c)continue;if(!seenAt(S,p.x,p.y))continue;
  if(c==='tree'){const r=Math.max(1.8,30*k),X=p.x*k,Y=(p.y-14)*k;ctx.fillStyle='rgba(10,30,14,.35)';ctx.beginPath();ctx.arc(X+r*.25,Y+r*.3,r,0,7);ctx.fill();ctx.fillStyle='rgba(38,96,44,.92)';ctx.beginPath();ctx.arc(X,Y,r,0,7);ctx.fill();ctx.fillStyle='rgba(120,180,90,.55)';ctx.beginPath();ctx.arc(X-r*.3,Y-r*.3,r*.45,0,7);ctx.fill()}
  else if(c==='rock'){ctx.fillStyle='rgba(110,110,118,.9)';ctx.beginPath();ctx.arc(p.x*k,p.y*k,Math.max(1.4,16*k),0,7);ctx.fill()}
  else if(c==='fence'){const hh=(p.h||100)/.736,s=p.flip?-1:1;ctx.strokeStyle='rgba(70,42,20,.95)';ctx.lineCap='round';ctx.lineWidth=Math.max(1.6,9*k);ctx.beginPath();ctx.moveTo((p.x-.441*hh*s)*k,p.y*k);ctx.lineTo((p.x+.438*hh*s)*k,(p.y-.447*hh)*k);ctx.stroke()}
  else{/* 건물: 집 모양 (몸통 + 지붕), 크기 = 실제 발 너비 */const fw=Math.max(5,(p.foot?p.foot[0]:30)*1.6*k),fh=fw*.55,X=p.x*k,Y=p.y*k,well=/well/.test(p.key||''),tent=/tent/.test(p.key||'');
   ctx.lineWidth=1;ctx.strokeStyle='rgba(40,22,10,.9)';
   if(well){ctx.fillStyle='rgba(150,150,160,.95)';ctx.beginPath();ctx.arc(X,Y-fh*.4,fw*.32,0,7);ctx.fill();ctx.stroke()}
   else if(tent){ctx.fillStyle='rgba(236,230,214,.95)';ctx.beginPath();ctx.moveTo(X-fw*.45,Y);ctx.lineTo(X,Y-fh*1.3);ctx.lineTo(X+fw*.45,Y);ctx.closePath();ctx.fill();ctx.stroke()}
   else{ctx.fillStyle=/ruin/.test(p.key||'')?'rgba(90,70,60,.95)':'rgba(176,120,70,.96)';ctx.fillRect(X-fw/2,Y-fh,fw,fh);ctx.strokeRect(X-fw/2,Y-fh,fw,fh);ctx.fillStyle='rgba(120,60,40,.98)';ctx.beginPath();ctx.moveTo(X-fw*.62,Y-fh);ctx.lineTo(X,Y-fh*1.9);ctx.lineTo(X+fw*.62,Y-fh);ctx.closePath();ctx.fill();ctx.stroke()}}}
 for(const b of (m.solid||[])){if(!seenAt(S,b.x,b.y))continue;const r=Math.max(3,b.r*k);ctx.fillStyle='rgba(92,52,30,.92)';ctx.fillRect(b.x*k-r,b.y*k-r*.8,r*2,r*1.2)}
 /* 안개 */
 const fog=FOG.c||(FOG.c=document.createElement('canvas'));if(fog.width!==Math.ceil(w)||fog.height!==Math.ceil(h)){fog.width=Math.ceil(w);fog.height=Math.ceil(h)}
 const fx=fog.getContext('2d');fx.globalCompositeOperation='source-over';fx.clearRect(0,0,fog.width,fog.height);fx.fillStyle='rgba(22,26,48,.62)';fx.fillRect(0,0,fog.width,fog.height);
 fx.globalCompositeOperation='destination-out';const rr=CELL*k*1.35;for(const c of S){const [cx,cy]=c.split(',').map(Number);const X=(cx+.5)*CELL*k,Y=(cy+.5)*CELL*k;const gr=fx.createRadialGradient(X,Y,rr*.35,X,Y,rr);gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(1,'rgba(0,0,0,0)');fx.fillStyle=gr;fx.fillRect(X-rr,Y-rr,rr*2,rr*2)}
 fx.globalCompositeOperation='source-over';ctx.drawImage(fog,0,0,w,h);
 /* 지역 경계 */
 ctx.strokeStyle='rgba(255,233,168,.9)';ctx.lineWidth=big?3:1.5;ctx.strokeRect(1,1,w-2,h-2);
 /* 출입구 */
 const EX=m.exits||(m.exit?[m.exit]:[]);ctx.font=`700 ${big?13:10}px system-ui,sans-serif`;ctx.textAlign='center';
 for(const e of EX){if(!seenAt(S,e.x,e.y))continue;const X=e.x*k,Y=e.y*k,r=big?9:5;ctx.fillStyle='#6fd3ff';ctx.strokeStyle='#08304a';ctx.lineWidth=1.5;ctx.beginPath();
  const dir=e.x<m.W/2?-1:1;ctx.moveTo(X+dir*r,Y);ctx.lineTo(X-dir*r*.6,Y-r);ctx.lineTo(X-dir*r*.6,Y+r);ctx.closePath();ctx.fill();ctx.stroke();
  if(big&&e.lab){ctx.fillStyle='#bfe6ff';ctx.fillText(e.lab,Math.min(w-60,Math.max(60,X)),Y-14)}}
 /* NPC·조사 지점 */
 for(const n of m.npc){if(!seenAt(S,n.x,n.y))continue;const X=n.x*k,Y=n.y*k;
  if(n.kind==='sign'){const r=big?6:3.5;ctx.fillStyle='#7ec8ff';ctx.strokeStyle='#123';ctx.lineWidth=1;ctx.fillRect(X-r,Y-r,r*2,r*2);ctx.strokeRect(X-r,Y-r,r*2,r*2);if(big){ctx.fillStyle='#d8eeff';ctx.fillText('조사',X,Y-10)}continue}
  const need=n.rescue&&!(g.V3.ui().seen['rescue:'+n.rescue]);const r=big?7:4;ctx.fillStyle=need?'#ff7a4a':'#ffd34d';ctx.strokeStyle='#2a1a00';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(X,Y,r,0,7);ctx.fill();ctx.stroke();
  if(big&&n.n){ctx.fillStyle='#fff1c4';ctx.fillText(n.n,X,Y-12)}}
 /* 몬스터 */
 for(const e of m.enc){const s=st(e);if(s==='gone')continue;if(s!=='next'&&!seenAt(S,e.x,e.y))continue;const X=e.x*k,Y=e.y*k;const r=(e.boss?1.4:1)*(big?8:4.5);
  if(s==='next'){const pr=r+(big?6:3)+Math.sin(t*5)*(big?2:1);ctx.strokeStyle='rgba(255,90,70,.9)';ctx.lineWidth=big?2.5:1.5;ctx.beginPath();ctx.arc(X,Y,pr,0,7);ctx.stroke()}
  ctx.fillStyle=s==='next'?(e.boss?'#ff3b30':'#ff5a46'):'rgba(200,70,60,.6)';ctx.strokeStyle='#300';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(X,Y,r,0,7);ctx.fill();ctx.stroke();
  if(e.boss){ctx.fillStyle='#ffd34d';ctx.font=`900 ${big?11:8}px system-ui,sans-serif`;ctx.fillText('B',X,Y+(big?4:3))}
  if(big){ctx.font='700 12px system-ui,sans-serif';ctx.fillStyle='#ffd0c8';ctx.fillText(s==='next'?(e.boss?'보스 (다음 전투)':'다음 전투'):'전투',X,Y-r-8)}}
 /* 화면에 보이는 범위 */
 const cam=x.cam;if(cam&&x.view){ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=1;ctx.strokeRect(Math.max(0,cam.x*k),Math.max(0,cam.y*k),Math.min(w,x.view.w*k),Math.min(h,x.view.h*k))}
 /* 플레이어 (방향 화살표) */
 const H=x.hero,X=H.x*k,Y=H.y*k,r=big?10:6;const ang=H.dir==='up'?-Math.PI/2:H.dir==='down'?Math.PI/2:H.flip?Math.PI:0;
 ctx.save();ctx.translate(X,Y);ctx.rotate(ang);ctx.fillStyle='#fff';ctx.strokeStyle='#1b2a6b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(r,0);ctx.lineTo(-r*.7,-r*.75);ctx.lineTo(-r*.35,0);ctx.lineTo(-r*.7,r*.75);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()}
function mount(root){const x=g.__v3x;if(!x||!x.map||!x.map.W)return null;style();const m=x.map;
 const btn=document.createElement('button');btn.className='envb-mm';btn.type='button';btn.setAttribute('aria-label',`${m.title} 지도 크게 보기`);
 const cv=document.createElement('canvas');btn.appendChild(cv);const cap=document.createElement('b');cap.textContent='지도';btn.appendChild(cap);root.appendChild(btn);
 const ctx=cv.getContext('2d');let alive=true,last=0,raf=0;
 const view=()=>{const r=root.getBoundingClientRect();const Z=m.v31?(r.height<480?.8:r.width<520?.86:1):1;return {w:r.width/Z,h:r.height/Z}};
 const size=()=>{const bw=btn.clientWidth||180;const dpr=Math.min(2,g.devicePixelRatio||1);const bh=Math.round(bw*m.H/m.W);cv.width=Math.round(bw*dpr);cv.height=Math.round(bh*dpr);cv.style.height=bh+'px';ctx.setTransform(dpr,0,0,dpr,0,0);return {bw,bh}};
 let sz=size();const ro=new ResizeObserver(()=>{sz=size()});ro.observe(root);
 const loop=t=>{if(!alive)return;raf=requestAnimationFrame(loop);if(!btn.isConnected){stop();return}if(t-last<100)return;last=t;const xx=g.__v3x;if(!xx||xx.map!==m)return;
  xx.view=view();const S=reveal(xx,m.id,Math.max(xx.view.w,xx.view.h)*.62);paint(ctx,sz.bw,sz.bh,xx,S,t/1000,false)};
 raf=requestAnimationFrame(loop);
 btn.addEventListener('pointerdown',e=>e.stopPropagation());
 btn.addEventListener('click',e=>{e.stopPropagation();snd&&snd('ui.click');openBig(m)});
 function stop(){alive=false;cancelAnimationFrame(raf);ro.disconnect();btn.remove()}
 return stop}
function openBig(m){const x=g.__v3x;if(!x||document.querySelector('.envb-big'))return;
 const wrap=document.createElement('div');wrap.className='envb-big gm-modal';wrap.setAttribute('role','dialog');wrap.setAttribute('aria-label',`${m.title} 확대 지도`);
 wrap.innerHTML=`<h3>${g.DR.esc(m.title)}</h3><div class="bx"><canvas></canvas></div>
 <div class="lg"><span><i style="background:#fff;border:2px solid #1b2a6b"></i>나</span><span><i style="background:#ff5a46"></i>다음 전투</span><span><i style="background:#ff3b30"></i>보스</span><span><i style="background:rgba(200,70,60,.6)"></i>몬스터</span><span><i style="background:#ffd34d"></i>주민</span><span><i style="background:#ff7a4a"></i>도움 필요</span><span><i style="background:#7ec8ff;border-radius:2px"></i>조사</span><span><i style="background:#6fd3ff"></i>출입구</span><span><i style="background:#b0784a;border-radius:2px"></i>건물</span><span><i style="background:#26602c"></i>나무</span><span><i style="background:#46280f;border-radius:1px;height:4px"></i>울타리</span><span><i style="background:rgba(16,18,34,.9);border:1px solid #888"></i>아직 안 가 본 곳</span></div>
 <button class="gm-btn sm x" aria-label="확대 지도 닫기">닫기</button>`;
 document.body.appendChild(wrap);const cv=wrap.querySelector('canvas');const ctx=cv.getContext('2d');
 const fit=()=>{const aw=innerWidth*.92,ah=innerHeight*.72;let w=aw,h=w*m.H/m.W;if(h>ah){h=ah;w=h*m.W/m.H}const dpr=Math.min(2,g.devicePixelRatio||1);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);cv.style.width=w+'px';cv.style.height=h+'px';ctx.setTransform(dpr,0,0,dpr,0,0);return {w,h}};
 let s=fit();let alive=true;const loop=t=>{if(!alive)return;const xx=g.__v3x;if(xx&&xx.map===m)paint(ctx,s.w,s.h,xx,setOf(m),t/1000,true);requestAnimationFrame(loop)};requestAnimationFrame(loop);
 const close=()=>{alive=false;removeEventListener('resize',rs);document.removeEventListener('keydown',kd,true);wrap.remove()};const rs=()=>{s=fit()};addEventListener('resize',rs);
 const kd=e=>{if(e.key==='Escape'||e.key==='m'||e.key==='M'){e.preventDefault();e.stopPropagation();close()}};document.addEventListener('keydown',kd,true);
 wrap.addEventListener('click',e=>{if(e.target===wrap||e.target.closest('.x')){snd&&snd('ui.click');close()}})}
/* 탐험 화면에 붙이기 (원래 enter/leave 를 감싸기만 함) */
const enter0=ex.enter,leave0=ex.leave;
ex.enter=async function(root,arg){const r=await enter0.call(this,root,arg);try{if(this._envbMM)this._envbMM();this._envbMM=mount(root)}catch(e){console.error('[envB] minimap',e)}return r};
ex.leave=function(){try{flush();if(this._envbMM){this._envbMM();this._envbMM=null}const b=document.querySelector('.envb-big');if(b)b.remove()}catch(e){}return leave0&&leave0.apply(this,arguments)};
/* 키보드 M = 확대 지도 */
document.addEventListener('keydown',e=>{if((e.key==='m'||e.key==='M')&&!document.querySelector('.gm-modal')){const b=document.querySelector('.envb-mm');if(b){e.preventDefault();b.click()}}});
ENVB.minimap={paint,reveal,kindOf,flush,enc,dec};
})(window);
