/* D-39·D-44·D-45 캐릭터·몬스터 표시: 영웅 = 파츠 리그 + 키포즈, 몬스터 = 변형 메시(기울기·압축·젤리 흔들림) + 반응 포즈
   - 위치·크기는 DOM 배치(battle.js place: 발 기준점, 보이는 높이)를 그대로 읽는다 → 이름표·HP·대상 선택 영역과 항상 일치.
   - 물리 반응(넉백·기울기·압축)은 화면에만: 엔진 상태(HP·상태 이상·판정)를 바꾸지 않는다.
   - DOM .spr 그림은 숨기고(투명) 클릭 영역·이름표·HP 바는 DOM 이 계속 담당(UI 층, 카메라와 분리). */
(function(g){
'use strict';
const CP=g.CP,PIXI=g.PIXI,ACX=g.ACX;const views=ACX.views=new Map();
const GX=5,GY=7;   // 변형 메시 격자
function flipOf(a,isRig){if(isRig)return a.facing==='left';return CP.flipFor(a.key,a.facing)}/* DOM(cp-engine Actor.apply)과 같은 결정 함수 — 각 렌더 경로에서 한 번만 적용 */
function DeformMesh(){const n=(GX+1)*(GY+1);const verts=new Float32Array(n*2),uvs=new Float32Array(n*2),idx=[];
 for(let j=0;j<=GY;j++)for(let i=0;i<=GX;i++){const k=j*(GX+1)+i;uvs[k*2]=i/GX;uvs[k*2+1]=j/GY;if(i<GX&&j<GY){idx.push(k,k+1,k+GX+1,k+1,k+GX+2,k+GX+1)}}
 const m=new PIXI.MeshSimple({texture:PIXI.Texture.EMPTY,vertices:verts,uvs,indices:new Uint32Array(idx)});return m}
/* 변형: 사각형 (L,T,w,h) 를 발(0,0) 기준으로 구부림 */
function deform(m,L,T,w,h,st,t){const v=m.vertices;const hb=-T;/* 발 위 높이 */
 for(let j=0;j<=GY;j++){const vv=j/GY;for(let i=0;i<=GX;i++){const u=i/GX;let x=L+u*w,y=T+vv*h;
  const up=Math.max(0,-y)/Math.max(1,hb);/* 0=발 1=머리 */
  /* 압축/늘림 (부피 보존 느낌: 가운데가 더 불룩) */const bul=Math.sin(Math.PI*Math.min(1,up))*.6+.4;x=x*(1+(st.sx-1)*bul);y=y*st.sy;
  /* 기울기 (위로 갈수록 크게) */x+=st.lean*hb*Math.pow(up,1.5);
  /* 피격 오목 (맞은 쪽 가운데가 들어감) */if(st.dent)x+=st.dent*hb*Math.exp(-Math.pow((up-.55)/.25,2))*(1-Math.abs(u*2-1)*.3);
  /* 젤리 흔들림 (슬라임) */if(st.jelly)x+=Math.sin(t*st.jf+up*3.2)*st.jelly*hb*up;
  /* v3.3-B G-08 대기 생동감: 호흡(가슴 부근 부풀기·몸 위아래) + 머리카락·망토 끝 흔들림 (위로 갈수록, 연출 중엔 0) */if(st.idle>0.01){const ph=st.ph||0;y*=1+st.idle*.014*Math.sin(t*2.3+ph)*Math.sin(Math.PI*Math.min(1,up));x*=1+st.idle*.01*Math.sin(t*2.3+ph+.6)*Math.sin(Math.PI*Math.min(1,up));x+=st.idle*Math.sin(t*1.6+ph+up*1.4)*.011*hb*Math.pow(up,3)}
  v[(j*(GX+1)+i)*2]=x;v[(j*(GX+1)+i)*2+1]=y}}}
ACX.DeformMesh=DeformMesh;
function View(a,o){const v={a,kind:a.kind,cls:a.cls,mon:a.mon,root:new PIXI.Container(),body:new PIXI.Container(),mesh:DeformMesh(),rig:null,useRig:false,key:null,texKey:null,
  st:{kx:0,ky:0,vkx:0,vky:0,lean:0,vlean:0,sx:1,sy:1,vsx:0,vsy:0,dent:0,vdent:0,jelly:o.jelly||0,jf:o.jf||7,fall:0},shadow:new PIXI.Sprite(ACX.glowTex()),flashF:null,sil:0,ghosts:[],lastFx:0};
 v.root.addChild(v.body);v.body.addChild(v.mesh);v.shadow.anchor.set(.5);v.shadow.tint=0x000000;v.shadow.alpha=.42;ACX.L.ground.addChild(v.shadow);ACX.L.chars.addChild(v.root);
 if(a.kind==='hero'&&ACX.RIG_META[a.cls]&&ACX.rigTex[a.cls]){v.rig=ACX.Rig(a.cls);if(v.rig){v.body.addChild(v.rig.root);v.useRig=true;v.rig.pull=0;
  if(v.rig.bones.weapon&&v.rig.bones.weapon.def.tips){v.str=new PIXI.Graphics();ACX.L.chars.addChild(v.str);v.str.zIndex=999}}}
 /* 위치: DOM 의 발 기준점 (a.x/a.y 제외) */
 v.home=()=>{const el=a.el,act=el.offsetParent;return {x:(act?act.offsetLeft:0)+el.offsetLeft,y:(act?act.offsetTop:0)+el.offsetTop}};
 v.relayout=()=>{v.h0=v.home();v.texKey=null;v.root.zIndex=(parseInt(a.el.style.zIndex)||80)};
 v.setTex=()=>{const k=a.key;const m=a.el._m;if(!m)return;const url=g.DR.art(k);const t=PIXI.Assets.get(url);if(!t){if(!v._ld||v._ld!==url){v._ld=url;PIXI.Assets.load(url).then(()=>{v.texKey=null}).catch(()=>{})}if(v.texKey)return;else return}
  v.mesh.texture=t;v.texKey=k;/* 2026-12-15: 실제 접지점(m.fx·m.fy) 기준 — DOM 배치·그림자·선택 타원과 같은 점 */v.geom={L:-(m.fx!=null?m.fx:m.b.cx)*m.iw,T:-(m.fy!=null?m.fy:m.b.y1)*m.ih,w:m.iw,h:m.ih,vis:m.b.h*m.ih,vw:m.b.w*m.iw};
  if(v.rig)v.rigScale=(m.b.h*m.ih)/v.rig.meta.h};/* 리그 크기 = 그림의 보이는 높이(DOM 배치 H) */
 /* 리그 사용 여부: 대기 자세 또는 스크립트가 리그 동작을 요청한 동안 */
 v.update=(dt,rdt)=>{if(!v.h0)v.relayout();const st=v.st,s=dt/1000;
  if(v.texKey!==a.key||!v.geom)v.setTex();
  /* 대기 생동감 세기: 행동 중·쓰러짐·동작 줄이기면 0 */{const want=(!a.acting&&!a.dead&&a.alpha>.5&&!(ACX.rmOn&&ACX.rmOn())&&ACX.opts.motion!==false)?1:0;st.idle=(st.idle||0)+(want-(st.idle||0))*Math.min(1,dt/180);if(st.ph==null)st.ph=Math.random()*6.28}
  /* 반응 스프링: 넉백·기울기·압축 (연출 시계: 히트스톱 동안 정지 = 멈춘 듯한 타격감) */
  /* v3.3-B: 프레임이 길게 끊기면(빠르게 넘기기·저사양 끊김) 스프링이 발산해 몬스터가 화면 밖으로 날아가던 문제 → 1/60초 단위로 나눠 계산 */
  for(let rem=s;rem>1e-6;){const s=Math.min(rem,1/60);rem-=s;const sp=(p,vp,k,z,tg)=>{st[vp]+=(k*((tg||0)-st[p])-2*Math.sqrt(k)*z*st[vp])*s;st[p]+=st[vp]*s};
   sp('kx','vkx',90,.75);sp('ky','vky',140,.7);sp('lean','vlean',160,.32);sp('dent','vdent',260,.4);
   st.vsx+=(220*(1-st.sx)-2*Math.sqrt(220)*.3*st.vsx)*s;st.sx+=st.vsx*s;st.vsy+=(220*(1-st.sy)-2*Math.sqrt(220)*.3*st.vsy)*s;st.sy+=st.vsy*s}
  const h=v.h0;const x=h.x+a.x+st.kx,y=h.y+a.y+st.ky;
  if(v.rig&&v.rig.lastX!=null&&dt>0)v.rig.vx=v.rig.vx*.8+((x-v.rig.lastX)/(dt/1000))*.2;if(v.rig)v.rig.lastX=x;
  v.root.position.set(x,y);v.root.rotation=(a.rot||0)*Math.PI/180;v.root.alpha=a.alpha;v.root.visible=a.alpha>0.005&&!(a.el.classList.contains('gone'));
  const rigOn=v.rig&&v.useRig;const flip=flipOf(a,rigOn);v.body.scale.set((flip?-1:1)*(a.sx||1),(a.sy||1));
  if(rigOn){v.rig.root.visible=true;v.mesh.visible=false;v.rig.root.scale.set((v.rigScale||.5)*st.sx,(v.rigScale||.5)*st.sy);v.rig.root.skew.x=-st.lean*.6;v.rig.step(dt)}
  else{if(v.rig)v.rig.root.visible=false;v.mesh.visible=!!v.geom;if(v.geom)deform(v.mesh,v.geom.L,v.geom.T,v.geom.w,v.geom.h,st,CP.clock.t/1000)}
  /* v3.3-B 장착 무기 등급 빛 (칼날 마스크를 같은 변형으로) */if(a.kind==='hero'&&g.V33B&&g.V33B.bladeUpdate)g.V33B.bladeUpdate(v,a,dt,rigOn);
  /* 그림자: 발 위치, 높이 뜨면 작아짐 */const gw=v.geom?v.geom.vw:60;const air=Math.max(0,-(a.y+st.ky));v.shadow.position.set(h.x+a.x+st.kx,h.y+Math.max(0,a.y+st.ky)+2);const sh=Math.max(.35,1-air/220);v.shadow.scale.set(gw*1.05/128*sh,gw*.22/128*sh);v.shadow.alpha=.4*a.alpha*sh;v.shadow.visible=v.root.visible;
  /* 밝기(피격 번쩍)·실루엣(임팩트 프레임) */const br=Math.max(a.bright||0,v.sil?1:0);
  if(br>0.02){if(!v.flashF){v.flashF=new PIXI.ColorMatrixFilter();v.body.filters=[v.flashF]}const f=v.flashF;
   /* 더하는 값을 알파에 곱해(알파 열) 투명한 바깥이 하얀 사각형으로 채워지지 않게 */if(v.sil){const c=v.sil===2?0:1;f.matrix=[0,0,0,c,0, 0,0,0,c,0, 0,0,0,c,0, 0,0,0,1,0]}else{const b=br*.85;f.matrix=[1,0,0,b,0, 0,1,0,b,0, 0,0,1,b*.95,0, 0,0,0,1,0]}}
  else if(v.flashF){v.body.filters=null;v.flashF=null}
  v.body.tint=v.light||0xffffff;
  /* 활시위: 리그 활 끝 두 점 사이에 매 프레임 그림. pull(0~1)=당긴 정도 → 시위 가운데가 뒷손으로 */
  if(v.str){const R=v.rig;const ok=rigOn&&v.root.visible;v.str.visible=ok;if(ok){const t0=R.tip('tips0'),t1=R.tip('tips1');if(t0&&t1){const mid={x:(t0.x+t1.x)/2,y:(t0.y+t1.y)/2};const hr=R.pull>0?R.hand('R'):null;const k=Math.min(1,R.pull||0);
   const m=hr?{x:mid.x+(hr.x-mid.x)*k,y:mid.y+(hr.y-mid.y)*k}:mid;const w=Math.max(1.2,(v.rigScale||.5)*3.2);v.str.clear().moveTo(t0.x,t0.y).lineTo(m.x,m.y).lineTo(t1.x,t1.y).stroke({width:w,color:0xf2ead8,alpha:.95});v.strMid=m}}}};
 v.endPresentation=()=>{v.light=0xffffff;if(v.rig&&!a.dead){if(v.rigOff){v.useRig=false;a.pose('idle');return}v.useRig=true;v.rig.run=0;v.rig.breath=true;v.rig.to('idle',160)}};
 v.destroy=()=>{try{v.root.destroy({children:true});v.shadow.destroy();v.str&&v.str.destroy()}catch(e){}};
 return v}
/* battle.js 가 액터를 만든 뒤 호출 */
/* 2026-12-15 Android 교정 — 파츠 리그 임시 대체 (보고서 '임시 대체 목록')
   원인: 리그 파츠가 T자 기준 그림에서 잘려 손이 펼친 손바닥이고, 대기(idle)의 뒤팔(armR_up −118°)이 몸통(z4) 뒤로 완전히 들어가
   어깨에 T자 소매 끝만 남는다 → '어깨에서 끊긴 팔'. 무기도 손에 쥐지 않고 떠 있음. 4직업 41자세 모두 같은 구조라 리그 자세값만으로는 못 고침.
   정책: 리그가 요청한 자세를 같은 뜻의 검수된 완성형 그림(cp.hero.*·acx.hero.*)으로 바꿔 보여 주고, 리그 이동 시간(대기)은 그대로 기다린다
   → 연출 길이·이펙트·판정 시각 동일. 초기 표시·피격 복귀·연출 끝·건너뛰기 뒤 모두 이 경로(useRig=false)를 탄다. ?rig=1 이면 기존 리그(개발 비교용). */
const RIG_IMG={
 sword:{idle:'idle',ready:'idle',run:'dash',windup:'windup',slash:'slashH',follow:'follow',upswing:'slashUp',raise:'raise',smash:'smash',iai:'iai',lunge:'lunge',flashEnd:'flashEnd',sheathe:'finish',guard:'guard',hurt:'hurt',charge:'charge',win:'win'},
 mage:{idle:'idle',ready:'idle',run:'idle',flick:'flick',point:'point',palmUp:'palmFire',throw:'throw',raise:'raise',summon:'summon',thrust:'thrust',plant:'plant',circle:'circle',guard:'guard',hurt:'hurt',charge:'bigCharge',win:'win'},
 archer:{idle:'idle',ready:'idle',run:'idle',nock:'nock',draw:'draw',fulldraw:'fulldraw',release:'release',skyAim:'skyAim',kneel:'iceCharge',kneelRelease:'iceCharge',leap:'leap',guard:'guard',hurt:'hurt',charge:'draw',win:'win'},
 tao:{idle:'idle',ready:'idle',run:'idle',seal:'seal',palm:'palm',push:'push',gather:'gather',circle1:'circle',circle2:'twinPalm',raise:'taiji',talisman:'talisman',flingTal:'throwTal',guard:'guard',hurt:'hurt',charge:'gather',win:'win'}};
ACX.RIG_IMG=RIG_IMG;
ACX.rigOn=()=>new URLSearchParams(location.search).get('rig')==='1';
ACX.rigFallbackLog=[];
ACX.bind=(actors)=>{views.forEach(v=>v.destroy());views.clear();if(!ACX.active)return;
 for(const a of actors){const o={};if(a.mon==='slime')Object.assign(o,{jelly:.02,jf:5});const v=View(a,o);views.set(a,v);a.view=v;
  /* 기존 자세 함수 감싸기: 대기='리그', 그 밖 = 키포즈 그림 (리그 동작은 a.rig(...)로) */
  const pose0=a.pose;const rigOn=ACX.rigOn();
  if(v.rig&&!rigOn){v.useRig=false;v.rigOff=true}
  const img=p=>{const m=RIG_IMG[a.cls]||{};const n=m[p]||p;ACX.rigFallbackLog.push(a.cls+'.'+p+'→'+n);if(ACX.rigFallbackLog.length>400)ACX.rigFallbackLog.splice(0,200);pose0(n);return a};
  a.pose=name=>{const r=pose0(name);if(v.rig&&rigOn){v.useRig=(name==='idle');if(name==='idle')v.rig.to('idle',140)}return a};
  a.rig=(pose,ms,ease)=>{if(!v.rig)return CP.wait(ms||0);if(!rigOn){img(pose);return CP.wait(ms||0)}v.useRig=true;return v.rig.to(pose,ms,ease)};
  a.rigSpring=(pose,o)=>{if(!v.rig)return CP.wait((o&&o.ms)||0);if(!rigOn){img(pose);return CP.wait((o&&o.ms)||0)}v.useRig=true;return v.rig.springTo(pose,o)};
  a.apply=()=>{CP.syncBox(a,flipOf(a,v.rig&&v.useRig));a.el.classList.toggle('acting',a.acting)}}
 /* 기존 CP.geo 의 손 위치를 리그 실제 손으로 */
 ACX.relayout=()=>views.forEach(v=>v.relayout())};
ACX.onClear=[()=>{}];ACX.onUnmount=[()=>{views.forEach(v=>v.destroy());views.clear()}];
/* ---------- 손·무기 끝 실제 위치 (발사 위치를 무기·손에 맞춤) ---------- */
ACX.handOf=(a,which)=>{const v=views.get(a);if(v&&v.rig&&v.useRig){if(which==='tip'){const t=v.rig.tip();if(t)return t}return v.rig.hand(which==='R'?'R':'F')}return CP.geo(a).hand};
ACX.boneOf=(a,n,x,y)=>{const v=views.get(a);return v&&v.rig&&v.useRig?v.rig.boneAt(n,x,y):null};
/* ---------- 피격 반응 (D-45): 공격 방향 기준 ---------- */
/* kind: light(가벼운 경직)·squash(몸체 압축)·push(뒤로 밀림)·knock(넘어지는 자세)·heavy(강한 충격)·guard(방어)·evade(회피)·down(패배) */
ACX.react=(a,o)=>{const v=views.get(a);if(!v)return Promise.resolve();o=o||{};const st=v.st;const dir=o.dir==null?(a.kind==='hero'?-1:1):Math.sign(o.dir)||1;const kind=o.kind||'light';const rm=ACX.rmOn()||!ACX.opts.motion;const m=rm?.25:1;
 const K={light:{kx:80,lean:.9,sq:.25,dent:.06,pose:'hit',br:.55,ms:170},squash:{kx:120,lean:.6,sq:.75,dent:.1,pose:'hit',br:.6,ms:220},push:{kx:420,lean:1.6,sq:.35,dent:.08,pose:'hit',br:.7,ms:300},
  heavy:{kx:620,lean:2.4,sq:.6,dent:.14,pose:'hitBig',br:.9,ms:380},knock:{kx:780,lean:3.2,sq:.5,dent:.12,pose:'hitBig',br:.95,ms:520,ky:-360},guard:{kx:160,lean:-.5,sq:.15,dent:0,pose:'ready',br:.2,ms:200},
  evade:{kx:-1,lean:-1,sq:0,dent:0,pose:'ready',br:0,ms:260},down:{kx:200,lean:1.5,sq:.3,dent:0,pose:'down',br:.5,ms:500}}[kind]||{};
 if(kind==='evade'){const t0={x:a.x,y:a.y};return CP.tween(a,{x:a.x+dir*30*m,y:a.y-16*m},110,'out').then(()=>CP.tween(a,{x:t0.x,y:t0.y},230,'io'))}
 st.vkx+=dir*K.kx*m*(o.mul||1);st.vlean+=dir*K.lean*m*(o.mul||1);st.vsy-=K.sq*3*m;st.vsx+=K.sq*2.2*m;st.vdent+=-dir*K.dent*8*m;if(K.ky)st.vky+=K.ky*m;
 if(K.pose&&a.kind!=='hero')a.pose(K.pose);a.bright=Math.max(a.bright||0,K.br);CP.tween(a,{bright:0},K.ms*.7,'lin');
 if(a.kind==='hero'&&v.rig){if(v.rigOff){a.pose(kind==='guard'?'guard':'hurt');CP.wait(K.ms).then(()=>{if(!a.dead&&!a.acting)a.pose('idle')})}else{v.useRig=true;v.rig.springTo(kind==='guard'?'guard':'hurt',{k:300,z:.4});CP.wait(K.ms).then(()=>{if(!a.dead)v.rig.springTo('idle',{k:160,z:.6})})}}
 return CP.wait(K.ms)};
/* 임팩트 프레임: 히트스톱 동안 1~2 프레임(실시간) 대상 흰 실루엣 + 배경 어둡게 — 점멸 제한·동작 줄이기 시 끔 */
let imp=null;
ACX.impactFrame=(targets,ms,o)=>{if(!ACX.active||CP.clock.skipping||!ACX.opts.impactFrame||ACX.rmOn())return;o=o||{};imp={t:0,ms:ms||48,targets:targets.map(t=>views.get(t)).filter(Boolean),inv:!!o.inv};
 imp.targets.forEach(v=>v.sil=1);if(o.attacker){const av=views.get(o.attacker);if(av){av.sil=2;imp.targets.push(av)}}ACX.backdrop.alpha=Math.max(ACX.backdrop.alpha,o.dark==null?.78:o.dark);imp.restore=o.restoreDim||0};
ACX.impactUpdate=rdt=>{if(!imp)return;imp.t+=rdt;if(imp.t>=imp.ms){imp.targets.forEach(v=>v.sil=0);ACX.backdrop.alpha=imp.restore;imp=null}};
/* 잔상 (모션 트레일): 현재 몸 모습을 텍스처로 떠서 서서히 사라지게 */
ACX.ghost=(a,o)=>{const v=views.get(a);if(!v||!ACX.active||CP.clock.skipping||!ACX.qq().ghosts)return;o=o||{};try{
 const b=v.body.getBounds();if(b.width<2)return;const rt=ACX.app.renderer.generateTexture({target:v.body,resolution:.75});const s=new PIXI.Sprite(rt);
 const lb=ACX.wld.toLocal({x:b.x,y:b.y});const sc=1/ACX.wld.scale.x;s.position.set(lb.x,lb.y);s.scale.set(sc);s.tint=o.color||0x9fd8ff;s.blendMode='add';s.alpha=o.alpha||.5;ACX.L.weapon.addChild(s);
 ACX.addFx({obj:s,ms:o.ms||260,upd:k=>{s.alpha=(o.alpha||.5)*(1-k)},done:()=>rt.destroy(true)})}catch(e){}};
/* 근접 공격 위치: 앞에 다른 몬스터가 겹치면 대상 앞 비스듬히(위/아래) 서기 */
ACX.meleeSpot=(H,t,gap)=>{const tg=CP.geo(t),hg=CP.geo(H);let x=tg.box.x0-hg.w*.32-(gap||0),y=tg.foot.y;return {dx:x-hg.foot.x,dy:y-hg.foot.y}};
})(window);
