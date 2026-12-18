/* D-37·D-43·D-46 Advanced Combat VFX — 렌더러 핵심 (PixiJS v8, WebGL)
   - 게임 엔진(BP2.BATTLE)과 분리된 "보이는 것만" 담당하는 층. 피해·횟수·판정을 계산하지 않는다.
   - 시간: 기존 연출 시계(CP.clock)를 그대로 따른다 → 히트스톱·일시정지·느린 재생·건너뛰기가 연출에만 적용 (미니게임·게임 시간과 무관).
   - 층(D-43): 1 배경·배경 조명 / 2 지면 / 3 뒤 파티클 / 4 캐릭터 / 5 무기·잔상 / 6 공격 궤적 / 7 투사체 / 8 충돌 / 9 앞 파티클 / 10 화면 효과(카메라 밖) / 11 피해 숫자·UI(DOM, 카메라 밖)
   - 카메라(D-46): 월드 층만 움직임. HP·이름표·피해 숫자·스킬 버튼은 DOM 이라 흔들리지 않음. 동작 줄이기·카메라 끄기 지원. */
(function(g){
'use strict';
const CP=g.CP,PIXI=g.PIXI;const ACX=g.ACX=g.ACX||{};
const Q=new URLSearchParams(location.search);
/* ---------- 설정 ---------- */
const SKEY='bp-acx-opts';
ACX.opts=Object.assign({on:true,q:'high',rm:false,cam:true,shader:true,particles:true,motion:true,sound:true,hitstopMul:1,impactFrame:true,
 layers:{bg:true,ground:true,backP:true,chars:true,weapon:true,trail:true,proj:true,impact:true,frontP:true,screen:true}},(()=>{try{return JSON.parse(localStorage.getItem(SKEY)||'{}')}catch(e){return {}}})());
if(Q.get('acx')==='0')ACX.opts.on=false;if(Q.get('acx')==='1')ACX.opts.on=true;
if(Q.get('q'))ACX.opts.q=Q.get('q')==='low'?'low':Q.get('q')==='mid'?'mid':'high';if(Q.get('rm')==='1')ACX.opts.rm=true;
ACX.saveOpts=()=>{try{const o=Object.assign({},ACX.opts);localStorage.setItem(SKEY,JSON.stringify(o))}catch(e){}};
ACX.supported=()=>{try{const c=document.createElement('canvas');return !!(PIXI&&(c.getContext('webgl2')||c.getContext('webgl')))}catch(e){return false}};
ACX.active=false;
/* 품질별 한도 */
ACX.Q={high:{res:2,particles:1100,ghosts:6,shader:true,bloomGlow:true},mid:{res:1.5,particles:600,ghosts:3,shader:true,bloomGlow:false},low:{res:1,particles:260,ghosts:0,shader:false,bloomGlow:false}};
ACX.qq=()=>ACX.Q[ACX.opts.q]||ACX.Q.high;
ACX.rmOn=()=>!!(ACX.opts.rm||(CP.opts&&CP.opts.rm));
/* ---------- 결정적 난수 (같은 재생 = 같은 모양, 스튜디오 프레임 비교용) ---------- */
let seed=1234567;ACX.seed=s=>{seed=(s>>>0)||1};
ACX.rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
ACX.rr=(a,b)=>a+(b-a)*ACX.rnd();
/* ---------- 마운트 ---------- */
ACX.mount=async(world,stage,bgSrc)=>{
 ACX.unmount();if(!ACX.opts.on||!ACX.supported())return false;
 const app=new PIXI.Application();
 try{await app.init({backgroundAlpha:0,antialias:false,autoDensity:true,resolution:Math.min(g.devicePixelRatio||1,ACX.qq().res),autoStart:false,sharedTicker:false,preference:'webgl',powerPreference:'high-performance',width:Math.max(2,world.clientWidth),height:Math.max(2,world.clientHeight)})}
 catch(e){console.warn('[ACX] init failed',e);return false}
 if(!world.isConnected){app.destroy(true);return false}
 const cv=app.canvas;cv.className='acx-cv';world.insertBefore(cv,world.querySelector('.b-actors'));
 world.classList.add('acx-on');stage.classList.add('acx-stage');
 const L={};const root=app.stage;const wld=new PIXI.Container();wld.label='world';root.addChild(wld);
 for(const n of ['bg','ground','backP','chars','weapon','trail','proj','impact','frontP']){const c=new PIXI.Container();c.label=n;wld.addChild(c);L[n]=c}
 L.chars.sortableChildren=true;
 L.screen=new PIXI.Container();L.screen.label='screen';root.addChild(L.screen);
 Object.assign(ACX,{app,world,stage,cv,wld,L,W:world.clientWidth,H:world.clientHeight,active:true,frames:0});
 /* 배경: DOM .b-bg 와 같은 맞춤(cover, 50% 62%, 4% 여유) */
 ACX.bgSprite=null;if(bgSrc){try{const t=await PIXI.Assets.load(bgSrc);const s=new PIXI.Sprite(t);L.bg.addChild(s);ACX.bgSprite=s;ACX.bgSrc=bgSrc;world.querySelector('.b-bg')&&(world.querySelector('.b-bg').style.visibility='hidden')}catch(e){}}
 /* 배경 어둡게(필살기 강조용) — 배경 위·캐릭터 아래 */
 ACX.backdrop=new PIXI.Graphics();L.bg.addChild(ACX.backdrop);ACX.backdrop.alpha=0;
 ACX.bgLight=new PIXI.Container();L.bg.addChild(ACX.bgLight);ACX.bgLight.blendMode='add';
 ACX.resize();cam.fx=ACX.W/2;cam.fy=ACX.H*.62;cam.z=1;cam.trauma=0;
 ACX.ro=new ResizeObserver(()=>ACX.resize());ACX.ro.observe(world);
 if(ACX.P)ACX.P.init();if(ACX.FB)ACX.FB.init();if(ACX.onMount)ACX.onMount.forEach(f=>{try{f()}catch(e){console.error(e)}});
 return true};
ACX.unmount=()=>{if(!ACX.app)return;try{ACX.ro&&ACX.ro.disconnect()}catch(e){}
 if(ACX.onUnmount)ACX.onUnmount.forEach(f=>{try{f()}catch(e){}});
 try{ACX.cv.remove();ACX.app.destroy(true,{children:true,texture:false})}catch(e){}
 if(ACX.world){ACX.world.classList.remove('acx-on');const bg=ACX.world.querySelector('.b-bg');if(bg)bg.style.visibility=''}
 ACX.app=null;ACX.active=false;ACX.views&&ACX.views.clear&&ACX.views.clear()};
ACX.resize=()=>{if(!ACX.app)return;const w=ACX.world.clientWidth,h=ACX.world.clientHeight;if(w<2||h<2)return;ACX.W=w;ACX.H=h;ACX.app.renderer.resize(w,h);
 const s=ACX.bgSprite;const c=g.CP&&g.CP.comp;/* 2026-12-15: battle.js 지면 구도(CP.stageComp)와 같은 값 */
 if(s&&c&&Math.abs(c.W-w)<2&&Math.abs(c.H-h)<2){s.scale.set(c.iw/s.texture.width);s.x=c.ox;s.y=c.oy}
 else if(s){const bw=w*1.04,bh=h*1.04,tw=s.texture.width,th=s.texture.height;const k=Math.max(bw/tw,bh/th);s.scale.set(k);s.x=-w*.02+(bw-tw*k)*.5;s.y=-h*.02+(bh-th*k)*.62}
 if(ACX.backdrop&&!ACX.backdrop.destroyed)ACX.backdrop.clear().rect(-w,-h,w*3,h*3).fill({color:0x05060c});
 if(ACX.relayout)ACX.relayout()};
/* ---------- 카메라 (D-46) ---------- */
const cam=ACX.cam={x:0,y:0,z:1,rot:0,fx:0,fy:0,trauma:0,tFreq:22,tRot:0,tDir:null,punchX:0,punchY:0,punchZ:0,pvx:0,pvy:0,pvz:0,t:0};
/* 흔들림: 트라우마 방식(점점 줄어듦). 스킬마다 세기·빈도·방향·회전이 다름 */
ACX.shake=(amt,o)=>{if(!ACX.active||ACX.rmOn()||!ACX.opts.cam||CP.clock.skipping)return;o=o||{};cam.trauma=Math.min(1,cam.trauma+amt);cam.tFreq=o.freq||cam.tFreq;cam.tRot=o.rot||0;cam.tDir=o.dir==null?null:o.dir;cam.tMax=o.max||14};
/* 카메라 펀치: 충돌 방향으로 짧게 밀렸다 스프링 복귀 */
ACX.punch=(dx,dy,dz)=>{if(!ACX.active||ACX.rmOn()||!ACX.opts.cam||CP.clock.skipping)return;cam.pvx+=dx*28;cam.pvy+=dy*28;cam.pvz+=(dz||0)*28};
/* 초점 이동·확대: 연출 시계 기반 트윈 */
ACX.focus=(x,y,z,ms,ease)=>{if(!ACX.active)return Promise.resolve();if(!cam.fx){cam.fx=ACX.W/2;cam.fy=ACX.H*.62}if(ACX.rmOn()||!ACX.opts.cam){return Promise.resolve()}
 return CP.tween(cam,{fx:x==null?ACX.W/2:x,fy:y==null?ACX.H*.62:y,z:z||1},ms||260,ease||'io')};
ACX.camReset=ms=>ACX.focus(ACX.W/2,ACX.H*.62,1,ms||260);
function noise1(t){return Math.sin(t*1.0)*.5+Math.sin(t*2.31+1.3)*.3+Math.sin(t*4.77+2.1)*.2}
function camUpdate(rdt){const s=rdt/1000;cam.t+=s;
 /* 펀치 스프링 (실시간: 히트스톱 중에도 움직여 타격감) */
 const k=420,d=26;for(const [p,v] of [['punchX','pvx'],['punchY','pvy'],['punchZ','pvz']]){cam[v]+=(-k*cam[p]-d*cam[v])*s;cam[p]+=cam[v]*s}
 cam.trauma=Math.max(0,cam.trauma-s*1.6);
 const rm=ACX.rmOn()||!ACX.opts.cam;const tr=rm?0:cam.trauma*cam.trauma;const m=cam.tMax||14;
 let sx=m*tr*noise1(cam.t*cam.tFreq),sy=m*tr*noise1(cam.t*cam.tFreq+17.3)*.7;if(cam.tDir!=null){const c=Math.cos(cam.tDir),sn=Math.sin(cam.tDir);const a=sx;sx=c*a;sy=sn*a}
 const rot=rm?0:cam.tRot*tr*noise1(cam.t*cam.tFreq*.7+5)*.035;
 /* 기존 연출(CP.cam)의 확대·흔들림도 같은 카메라로 받음 */
 const ocz=CP.cam.z||1,ocx=CP.cam.x||0,ocy=CP.cam.y||0,osx=CP.cam.sx||0,osy=CP.cam.sy||0;
 const z=rm?1:Math.max(1,cam.z*ocz*(1+cam.punchZ*.02));let fx=cam.fx||ACX.W/2,fy=cam.fy||ACX.H*.62;
 /* 확대해도 화면이 배경 밖(검은 부분)을 보이지 않게 초점 제한 */const W2=ACX.W/2/z,mx=ACX.W*.015;fx=Math.max(W2-mx,Math.min(ACX.W+mx-W2,fx));const up=ACX.H*.62/z,dn=ACX.H*.38/z,my=ACX.H*.015;fy=Math.max(up-my,Math.min(ACX.H+my-dn,fy));
 const w=ACX.wld;w.pivot.set(fx,fy);w.position.set(ACX.W/2+(rm?0:sx+cam.punchX+ocx+osx),ACX.H*.62+(rm?0:sy+cam.punchY+ocy+osy));w.scale.set(z);w.rotation=rot;
 /* 초점이 화면 중앙(W/2, H*.62)으로 오도록: pivot=초점 */
 if(rm){w.pivot.set(ACX.W/2,ACX.H*.62)}}
/* 세계 좌표 → 화면 좌표 (DOM 피해 숫자 위치 보정용) */
ACX.toScreen=(x,y)=>{if(!ACX.active)return {x,y};const p=ACX.wld.toGlobal({x,y});return {x:p.x,y:p.y}};
/* ---------- 화면 효과 (층 10) — 점멸 제한: 1초에 3회까지, 동작 줄이기 시 약하게 ---------- */
const flashLog=[];
function flashOk(){const now=performance.now();while(flashLog.length&&now-flashLog[0]>1000)flashLog.shift();if(flashLog.length>=3)return false;flashLog.push(now);return true}
ACX.flash=(color,alpha,ms)=>{if(!ACX.active||CP.clock.skipping||!ACX.opts.layers.screen)return;if(!flashOk())return;const a=ACX.rmOn()?Math.min(alpha,.25):alpha;
 const gph=new PIXI.Graphics().rect(0,0,ACX.W,ACX.H).fill({color});gph.alpha=a;ACX.L.screen.addChild(gph);ACX.addFx({obj:gph,ms:ms||140,upd:k=>{gph.alpha=a*(1-k)*(1-k)}})};
/* 배경 어둡게 + 캐릭터 강조 (필살기 준비) */
ACX.dim=(alpha,ms)=>{if(!ACX.active)return Promise.resolve();return CP.tween(ACX.backdrop,{alpha:alpha},ms||200,'out')};
/* 속성 주변광: 배경 조명층에 큰 부드러운 빛 + 배경 색조 */
ACX.ambient=(color,amt,ms)=>{if(!ACX.active||!ACX.bgSprite)return;const s=ACX.bgSprite;const from=s.tint;const tgt=amt>0?mix(0xffffff,color,amt):0xffffff;const st={k:0};
 return CP.tween(st,{k:1},ms||220,'io',{onK:k=>{s.tint=mix(from,tgt,k)}})};
function mix(a,b,k){const ar=a>>16&255,ag=a>>8&255,ab=a&255,br=b>>16&255,bg=b>>8&255,bb=b&255;return (Math.round(ar+(br-ar)*k)<<16)|(Math.round(ag+(bg-ag)*k)<<8)|Math.round(ab+(bb-ab)*k)}
ACX.mix=mix;
/* ---------- 일시 효과 관리 (연출 시계 dt) ---------- */
const live=[];ACX.live=live;
/* fx = {obj, ms, upd(k,dt), done(), real:bool(실시간)} */
ACX.addFx=fx=>{fx.t=0;live.push(fx);return fx};
ACX.clearFx=()=>{for(const f of live){try{f.obj&&f.obj.destroy({children:true})}catch(e){}if(f.done)try{f.done()}catch(e){}}live.length=0;if(ACX.P)ACX.P.clear();if(ACX.onClear)ACX.onClear.forEach(f=>f())};
function fxUpdate(dt,rdt){for(let i=live.length-1;i>=0;i--){const f=live[i];f.t+=f.real?rdt:dt;const k=f.ms>0?Math.min(1,f.t/f.ms):0;
  try{if(f.upd)f.upd(k,f.real?rdt:dt)}catch(e){console.error('[ACX fx]',e);f.t=f.ms}
  if((f.ms>0&&f.t>=f.ms)||f.kill){live.splice(i,1);if(f.done)try{f.done()}catch(e){}if(f.obj&&!f.keep)try{f.obj.destroy({children:true})}catch(e){}}}}
/* ---------- 프레임 ---------- */
let lastReal=0;ACX.stats={frames:0,ms:[],worst:0,drawMs:[]};
ACX.post=(dt)=>{if(!ACX.active||!ACX.app)return;const now=performance.now();let rdt=lastReal?Math.min(100,now-lastReal):16.7;lastReal=now;/* 프레임 단위 진행(스튜디오·캡처): 실시간 효과도 진행한 프레임만큼만 */if(CP.clock.paused)rdt=(dt>0||CP.clock.frozen)?1000/60:0;CP.clock.frozen=0;
 const t0=performance.now();
 if(ACX.views)ACX.views.forEach(v=>v.update(dt,rdt));
 fxUpdate(dt,rdt);if(ACX.P){ACX.P.update(dt);ACX.stats.peakParts=Math.max(ACX.stats.peakParts||0,ACX.P.list.length)}if(ACX.impactUpdate)ACX.impactUpdate(rdt);camUpdate(rdt);
 for(const n in ACX.opts.layers)if(ACX.L[n])ACX.L[n].visible=ACX.opts.layers[n];
 ACX.app.render();ACX.frames++;const ms=performance.now()-t0;const st=ACX.stats;st.drawMs.push(ms);if(st.drawMs.length>600)st.drawMs.splice(0,300)};
/* CP 시계에 연결 (cp-engine 이 CP.post 를 매 프레임 부름) */
CP.post=dt=>ACX.post(dt);
/* 스킵·연출 끝: 일시 효과 정리 */
ACX.endPresentation=skipped=>{if(!ACX.active)return;if(skipped)ACX.clearFx();cam.trauma=0;CP.tween(cam,{z:1,fx:ACX.W/2,fy:ACX.H*.62},skipped?0:200,'io');ACX.backdrop.alpha=0;if(ACX.bgSprite)ACX.bgSprite.tint=0xffffff;if(ACX.views)ACX.views.forEach(v=>v.endPresentation&&v.endPresentation())};
})(window);
