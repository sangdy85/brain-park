/* 2026-12-18 17:12 사용자 "필살기 프로즌 미사일 모션 원화 그대로 살려서 똑같이 그려주고, 빙결 효과가 있어서 피격 효과에서 데미지만 입었을 때랑
   빙결 효과 같이 입었을 때 구분해서 효과를 보여준다 / 강화스킬 화살비 저대로 그려줘" (사용자 검수 전 · 시험판 전용). ?c12=0 이면 이전 연출.
   그림 = 사용자 스토리보드 칸에서 인물만 오려 게임 궁수 캔버스(689, 발 0.9507, 키 371·무릎 319)에 맞춤 (work/archer-ult/cut.py·place.py).
   이펙트(얼음 기운·얼음 화살·초록 기운·마법진·화살비)는 인물과 다른 층. 스킬은 기본 무기 색(등급 그림 없음).
   판정·피해·타격 수·빙결 확률·지속(T.res.hits / T.res.status)은 엔진 그대로, 타격 시점(프로즌 1730ms, 화살비 840ms~)도 이전과 같음. */
/* 12-18 20:30 프로즌·화살비 9장: 전투 대기 READY와 같은 머리·몸 비율로 다시 그림. 하늘 조준·하늘로 발사 2장은 활만 위 끝을 뒤로 25도 기울임(12-18 18:19 사용자 지시 유지)(Klein, 자세는 스토리보드). 이전 그림 work/archer-ult/redraw/bak-install-20261218-2030 */
(function(g){'use strict';
if(/[?&]c12=0/.test(location.search))return;
const ACX=g.ACX,CP=g.CP;if(!ACX||!ACX.def)return;const K=ACX.K,P=ACX.P,PIXI=g.PIXI;
const C12=g.C12=g.C12||{};C12.log=[];
const DIR='../game/lab/art/c12/';
const POSES={fzReady:'frozen.ready',fzDraw:'frozen.draw',fzAim:'frozen.aim',fzShot:'frozen.shot',rnAim:'rain.aim',rnSky:'rain.sky',rnLoose:'rain.loose',rnHold:'rain.hold',rnEnd:'rain.end'};
const B={"frozen.ready":[0.2975,0.3788,0.7097,0.9507],"frozen.draw":[0.2917,0.3353,0.7649,0.9507],"frozen.aim":[0.2961,0.3454,0.881,0.9507],"frozen.shot":[0.2946,0.3411,0.762,0.9507],"rain.aim":[0.2975,0.3295,0.8433,0.9507],"rain.sky":[0.2903,0.3251,0.9187,0.9507],"rain.loose":[0.2903,0.3657,0.8491,0.9507],"rain.hold":[0.2932,0.3396,0.7634,0.9507],"rain.end":[0.2975,0.3774,0.7097,0.9507]};
/* 그림 속 점(캔버스 비율): 화살촉·활 손 */
const PT={"fzAim":{"tip":[0.8777,0.6124],"nock":[0.4932,0.6139],"bow":[0.7292,0.6399]},"fzShot":{"bow":[0.7426,0.6333]},"rnAim":{"tip":[0.799,0.5906]},"rnSky":{"tip":[0.8673,0.3291],"nock":[0.4569,0.5948]},"rnLoose":{"bow":[0.6906,0.4835],"hand":[0.6906,0.4835]},"rnHold":{"bow":[0.701,0.6318]}};
const A={},F={},FACE={};
for(const n in POSES){const k='cp.hero.archer.c12'+n;A[k]={f:DIR+'c12.archer.'+POSES[n]+'.webp',b:B[POSES[n]],rh:0.5718,face:'right',c12:n,o:(PT[n]&&(PT[n].bow||PT[n].tip))||[0.62,0.62]};F[k]=[0.5,0.9507];FACE[k]='right'}
const V={};for(const k in A)V[k]={f:A[k].f,w:689,h:689,b:A[k].b,rh:A[k].rh,c12:A[k].c12};g.V31_ART=Object.assign(g.V31_ART||{},V);   // 그림 경로는 V31_ART 로 등록해야 그대로 읽힘(c5-art.js 와 같음)
g.CP_ART=g.CP_ART||{};for(const k in A){g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},A[k])}
g.CP_FOOT=Object.assign(g.CP_FOOT||{},F);if(CP&&CP.FOOT)Object.assign(CP.FOOT,F);if(g.CP_FACE)Object.assign(g.CP_FACE,FACE);if(CP&&CP.FACE)Object.assign(CP.FACE,FACE);
for(const k in A){if(g.ART_META&&g.ART_META[k])delete g.ART_META[k];if(g.V33B_BLADE)delete g.V33B_BLADE[k]}
g.C12_ART={A,PT};
/* 필살기 컷인 새 그림(12-18): 기존 cp.cut.archer.ult.webp 는 그대로 두고 연결만 바꿈 */
{const ck='cp.cut.archer.ult',nf={f:'cp.cut.archer.ult.c12.webp',src:'c12 Klein edit(스토리보드 fz03 기준)',wh:[1110,1084]};for(const T of [g.CP_ART,g.CP&&g.CP.ART])if(T&&T[ck]&&!T[ck]._c12){T[ck]=Object.assign({},T[ck],nf,{_c12:1})}}
/* 미리 읽기: 스킬 도중 처음 바꾸는 그림이 늦게 떠서 이전 자세가 남지 않게 */
const PRE=C12.pre=[];for(const k in A){const im=new Image();im.decoding='async';im.src=A[k].f;PRE.push(im);if(im.decode)im.decode().catch(()=>{})}
/* 전투 그림은 PIXI 텍스처로 그려짐(acx-actors setTex: 아직 안 읽힌 그림이면 이전 그림을 그대로 둠) → PIXI 캐시에도 미리 읽음 */
const pixiPre=()=>{if(!g.PIXI||!PIXI.Assets)return false;for(const k in A){const u=(g.DR&&DR.art)?DR.art(k)||A[k].f:A[k].f;if(!PIXI.Assets.get(u))PIXI.Assets.load(u).catch(()=>{})}return true};
/* PIXI 준비(전투 진입) 뒤에도 다 읽힐 때까지 0.5초마다 확인 */
const preT=setInterval(()=>{if(!g.PIXI||!PIXI.Assets||!g.ACX||!ACX.app)return;pixiPre();let all=true;for(const k in A){const u=(g.DR&&DR.art)?DR.art(k)||A[k].f:A[k].f;if(!PIXI.Assets.get(u))all=false}C12.preloaded=all},500);
const has=n=>!!(g.CP_ART&&g.CP_ART['cp.hero.archer.c12'+n]);
const S=(H,n)=>{if(has(n)){H.pose('c12'+n);C12.log.push([Math.round(CP.clock.t),'pose',n])}};
function artPt(H,u,v){const el=H.el,act=el&&el.offsetParent;if(!el||!el._m)return K.handF(H);const fx=(act?act.offsetLeft:0)+el.offsetLeft+H.x,fy=(act?act.offsetTop:0)+el.offsetTop+H.y;const m=el._m;
 const fx0=m.fx!=null?m.fx:m.b.cx,fy0=m.fy!=null?m.fy:m.b.y1;let lx=(u-fx0)*m.iw*H.sx,ly=(v-fy0)*m.ih*H.sy;if(CP.flipFor(H.key,H.facing))lx=-lx;return {x:fx+lx,y:fy+ly}}
const pt=(H,n,q)=>{const p=PT[n]&&PT[n][q];return p?artPt(H,p[0],p[1]):K.handF(H)};
const ICE=0xa8e6ff,WHITE=0xffffff,GRN=0xb8ff8c,GOLD=0xffe27a;
const iceTex=()=>K.tex('tex.ice.lance.0')||ACX.artTex('cp.prop.iceArrowBig');
const arrowHead=(H,len,glow)=>c=>{const t=ACX.artTex('cp.prop.arrow');if(glow){const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=glow;gl.scale.set(K.G(H).h*len*.5/64);gl.x=K.G(H).h*len*.35;c.addChild(gl)}
 if(t){const s=new PIXI.Sprite(t);s.anchor.set(.55,.5);s.scale.set(K.G(H).h*len/t.width);c.addChild(s)}};
/* ================= 필살기: 프로즌 미사일 (스토리보드 01~06 + 피격 07A·08A / 07B·08B) ================= */
ACX.def('archer_frozen',{tier:'ult',build(T,tl){pixiPre();const H=T.hero,t=T.primary;if(K.weak(T))return ACX.SKILLS.archer_shot.build(T,tl);let lance,tq;
 /* 빙결 여부는 엔진 결과(T.res.status: {uid, freeze})를 그대로 따른다 */
 const FZ=new Set((T.res.status||[]).filter(s=>s&&s.freeze&&s.applied!==false).map(s=>s.uid));
 const TG=()=>{const u=K.uniq(T.res.hits);return (u.length?u:[null]).map(id=>({id,a:id!=null?T.mon(id):T.primary})).filter(o=>o.a)};
 tl.at(0,'cutin','컷인',async()=>{H.acting=true;K.ultDim(T,true,260);T.sfx('acx.ult.prep');T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:'cp.cut.archer.ult',name:T.skill.n,cls:'archer'})},{dur:620});
 tl.at(640,'pose','01 서서 대기',()=>{T.phase('anticipation');S(H,'fzReady')});
 tl.at(760,'pose','02 무릎 꿇고 화살 꺼냄',()=>{S(H,'fzDraw');T.sfx('cp.bow.creak')});
 tl.at(900,'pose','03 무릎 쏘기 자세로 당김',()=>{S(H,'fzAim');T.sfx('acx.bow.stretch');const hg=K.G(H);ACX.focus(hg.c.x+hg.w,hg.c.y,1.15,500,'io');ACX.ambient(0x8fd8ff,.35,400)});
 tl.at(1000,'charge','04 화살촉에 얼음 기운',()=>{T.phase('charge');T.sfx('acx.ice.charge');const hg=K.G(H);const p=pt(H,'fzAim','tip');
  const f=K.img('tex.circle.ice.1',{x:p.x+hg.h*.05,y:p.y,size:hg.h*.8,ms:560,s0:.2,s1:1,spin:-1.5,fadeAt:.8,alpha:.7,layer:'weapon'});if(f&&f.holder)f.holder.scale.x=.42;
  K.gather(()=>pt(H,'fzAim','tip'),{color:ICE,colors:[ICE,WHITE],n:30,r:hg.h*.9,ms:520,glow:hg.h*.25,texs:['snow','flake2','spark']});
  lance=new PIXI.Container();ACX.L.weapon.addChild(lance);const t2=iceTex();if(t2){const s=new PIXI.Sprite(t2);s.anchor.set(.75,.5);s.blendMode='add';s.rotation=K.tex('tex.ice.lance.0')?.6:0;s.scale.set(hg.h*.9/t2.width);lance.addChild(s)}lance.alpha=0;
  const lf=ACX.addFx({obj:lance,ms:1e9,upd:()=>{const q=pt(H,'fzAim','tip');lance.position.set(q.x,q.y);lance.alpha=Math.min(1,lf.t/400);lance.scale.set(.35+.65*Math.min(1,lf.t/520))}});lance._fx=lf},{dur:560});
 tl.at(1250,'sound','얼음 갈라짐',()=>T.sfx('acx.ice.crack'));
 tl.at(1560,'proj','05 얼음 화살 발사',async()=>{T.phase('release');const p={x:lance.x,y:lance.y};lance._fx.kill=1;lance.visible=false;S(H,'fzShot');T.sfx('acx.bow.release');
  T.sfx('cp.ice.form');T.sfx('acx.arrow.zip');ACX.punch(-.8,0,0);tq=K.G(t);ACX.focus((p.x+tq.c.x)/2,tq.c.y,1.08,200,'out');
  const to={x:tq.c.x,y:tq.foot.y-tq.h*.5};K.speedLines((p.x+to.x)/2,to.y,0,{n:16,color:ICE,jx:(to.x-p.x)*.4,jy:tq.h*.3});
  await K.proj({from:p,to,ms:170,ease:'in',color:ICE,w:tq.h*.35,trailMs:220,head:c=>{const t2=iceTex();const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=ICE;gl.scale.set(tq.h*1.1/64,tq.h*.5/64);c.addChild(gl);if(t2){const s=new PIXI.Sprite(t2);s.anchor.set(.6,.5);s.blendMode='add';s.rotation=K.tex('tex.ice.lance.0')?.6:0;s.scale.set(K.G(H).h*1.3/t2.width);c.addChild(s)}},
   onTick:(x,y)=>P.burst({x,y,n:3,texs:['snow','flake2'],color:ICE,sp:[30,120],life:[300,600],size:[6,12],layer:'back',spin:6})})},{dur:170});
 const HIT=1730;
 /* 07 명중: 공통 충돌(얼음 화살 파편) */
 tl.hit(HIT,T.res.hits,{strength:'ult',react:'heavy',sfx:'cp.hit.ult',dark:.65,fx:(q)=>{const y=q.foot.y-q.h*.5;ACX.light({x:q.c.x,y,r:q.h*1.2,color:ICE,ms:420});K.img('cp.fx.ice.burst',{x:q.c.x,y,size:q.h*1.7,ms:520,s0:.4,s1:1.2});
  ACX.shock({x:q.c.x,y,r:q.h*1.3,amp:12,ms:420});P.burst({x:q.c.x,y,n:26,texs:['shard','flake2'],color:ICE,sp:[300,800],dir:0,spread:1.6,life:[300,600],size:[8,18],grav:400,spin:10});
  P.burst({x:q.c.x+q.w*.6,y,n:12,tex:'streak',color:WHITE,dir:0,spread:.3,sp:[700,1200],life:[150,260],size:[24,40],ang:true,stretch:2})}},'07 얼음 화살 명중');
 tl.at(HIT,'sound','충돌 저음',()=>{T.sfx('acx.low.quake');ACX.ambient(0,0,500)});
 /* 07B 빙결: 명중과 함께 얼음 결정이 바닥에서 솟음 / 07A 일반: 파편만 */
 tl.at(HIT+60,'fx','07 피격 갈래(일반·빙결)',()=>{for(const {id,a} of TG()){const q=K.G(a);const fz=FZ.has(id);C12.log.push([Math.round(CP.clock.t),'hit',id,fz?'freeze':'normal',(T.res.status||[]).length]);
   if(fz){T.sfx('cp.ice.freeze');for(let i=0;i<5;i++){const dx=(i-2)*q.w*.22;K.img('tex.ice.shards.0',{x:q.c.x+dx,y:q.foot.y,ay:.95,size:q.h*(.5+.12*(2-Math.abs(i-2))),ms:420,s0:.2,s1:1,fadeAt:.9,layer:'frontP'})}
    P.burst({x:q.c.x,y:q.foot.y-6,n:16,texs:['snow','flake2'],color:WHITE,sp:[60,200],dir:-Math.PI/2,spread:1.6,life:[400,800],size:[5,10],layer:'frontP'})}
   else{P.burst({x:q.c.x,y:q.foot.y-4,n:10,tex:'shard',color:ICE,sp:[80,220],dir:-Math.PI/2,spread:2.2,life:[300,600],size:[5,10],grav:900,spin:10,layer:'frontP'})}}},{dur:420});
 /* 08B 빙결: 얼음 덩어리에 갇힘 + 눈송이 (엔진에서 빙결된 몬스터만) */
 tl.at(HIT+300,'fx','08 빙결: 얼음 덩어리에 갇힘',()=>{T.phase('hit_reaction');for(const {id,a} of TG()){if(!FZ.has(id))continue;const q=K.G(a);
   K.img('cp.fx.ice.crystal',{x:q.c.x,y:q.foot.y,ay:.92,size:q.h*1.35,ms:1100,s0:.85,s1:1,fadeAt:.85,blend:'normal',alpha:.85,layer:'frontP'});
   for(let i=0;i<3;i++)CP.wait(i*280).then(()=>P.burst({x:q.c.x,y:q.foot.y-q.h*.9,n:6,texs:['flake2','snow'],color:WHITE,sp:[20,70],dir:Math.PI/2,spread:1.8,life:[700,1100],size:[7,13],jx:q.w*.5,layer:'frontP',spin:3}))}},{dur:1100});
 /* 08A 일반: 몬스터가 아파함, 얼음 조각이 바닥에 흩어짐 */
 tl.at(HIT+300,'fx','08 일반: 얼음 조각 흩어짐',()=>{for(const {id,a} of TG()){if(FZ.has(id))continue;const q=K.G(a);P.burst({x:q.c.x,y:q.foot.y-q.h*.3,n:10,texs:['shard','flake2'],color:ICE,sp:[80,220],dir:Math.PI/2,spread:2,life:[500,800],size:[5,9],grav:700,spin:8})}});
 tl.at(HIT+900,'fx','06 발사 뒤 마무리',()=>{T.phase('aftermath');K.ultDim(T,false,300)});
 tl.at(HIT+1000,'pose','일어나 복귀',async()=>{T.phase('recovery');ACX.camReset(380);S(H,'fzReady');await CP.wait(260);H.pose('idle')},{dur:300});
 tl.tail(HIT+1350)}});
/* ================= 강화 스킬: 화살비 (스토리보드 01~08) =================
   01 수평 조준 → 02 하늘 45도 → 03 초록·금빛 기운 → 04 하늘로 발사 → 05 몬스터 위 금빛 마법진, 화살들이 아래를 향함 → 06 쏟아짐 → 07 명중·흙먼지 → 08 일어서 마무리 */
ACX.def('archer_rain',{tier:'power',build(T,tl){pixiPre();const H=T.hero;const hs=T.res.hits.slice().sort((a,b)=>(a.shot||0)-(b.shot||0));let sky,circ;
 const tq0=()=>{const xs=K.tgts(T).map(a=>K.G(a));if(!xs.length)return K.G(T.primary);const c={x:xs.reduce((s,q)=>s+q.c.x,0)/xs.length,top:Math.min(...xs.map(q=>q.foot.y-q.h)),h:Math.max(...xs.map(q=>q.h)),w:Math.max(...xs.map(q=>q.w))};return c};
 tl.at(0,'pose','01 수평 조준',()=>{H.acting=true;T.phase('anticipation');S(H,'rnAim');T.sfx('cp.bow.creak')});
 tl.at(140,'pose','02 하늘 45도 조준',()=>{S(H,'rnSky');T.sfx('acx.bow.stretch')});
 tl.at(220,'charge','03 초록·금빛 기운',()=>{const hg=K.G(H);K.gather(()=>pt(H,'rnSky','tip'),{color:GRN,colors:[GRN,GOLD],n:22,r:hg.h*.8,ms:300,glow:hg.h*.2});const p=pt(H,'rnSky','tip');ACX.light({x:p.x,y:p.y,r:hg.h*.35,color:GRN,ms:300,s0:.3,s1:1})},{dur:240});
 tl.at(460,'proj','04 하늘로 발사',async()=>{T.phase('release');const p=pt(H,'rnLoose','hand');S(H,'rnLoose');/* 12-18 18:19 사용자 지시: 하늘로 쏘는 화살을 약 42도(빨간 화살표)로, 활을 쥔 손에서 출발 */T.sfx('acx.bow.release');T.sfx('cp.arrow.fly');const c=tq0();
  const SH=(ACX.app&&ACX.app.screen&&ACX.app.screen.height)||720;sky={x:c.x,y:Math.max(SH*.24,c.top-c.h*.55)};/* 상단바에 가리지 않게 화면 위 24% 아래로 */
  await K.proj({from:p,to:{x:p.x+(p.y+40)*1.11,y:-40},ms:260,ease:'in',head:arrowHead(H,.6,GRN),color:GRN,w:12,trailMs:160})},{dur:260});
 const start=840,gap=Math.max(45,Math.min(110,700/Math.max(1,hs.length))),end=start+hs.length*gap+300;
 tl.at(700,'pose','05 화살비 보며 버팀',()=>{S(H,'rnHold')});
 tl.at(720,'fx','05 하늘에 금빛 마법진',()=>{T.sfx('cp.arrow.skyburst');const c=tq0();const r=Math.max(c.w*1.4,K.G(H).h*.9);
  circ=K.img('tex.circle.holy.0',{x:sky.x,y:sky.y,size:r*2,ms:end-720+100,s0:.3,s1:1,spin:.5,fadeAt:.85,alpha:1,layer:'weapon'})||null;if(circ&&circ.holder)circ.holder.scale.y=.32;
  ACX.ring({x:sky.x,y:sky.y,r:r,r0:10,color:GOLD,w:5,ms:420,sy:.32});ACX.light({x:sky.x,y:sky.y,r:r*.8,color:GOLD,ms:500,s0:.2,s1:1.2});
  P.burst({x:sky.x,y:sky.y,n:20,tex:'spark',color:GOLD,sp:[150,380],life:[200,500],size:[5,10],jx:r*.6});T.sfx('cp.arrow.rain')});
 /* 마법진이 밝은 하늘에서도 보이게: 화살이 쏟아지는 동안 초록·금빛 고리와 빛을 이어서 띄움(연출만, 판정 무관) */
 for(let t=860,j=0;t<end-120;t+=170,j++)tl.at(t,'fx','05 마법진 유지',()=>{if(!sky)return;const r=Math.max(tq0().w*1.4,K.G(H).h*.9);const col=j%2?GOLD:GRN;
  ACX.ring({x:sky.x,y:sky.y,r:r,r0:r*.55,color:col,w:6,ms:300,sy:.32});ACX.ring({x:sky.x,y:sky.y,r:r*.62,r0:r*.3,color:GOLD,w:4,ms:260,sy:.32});ACX.light({x:sky.x,y:sky.y,r:r*.7,color:col,ms:260,s0:.8,s1:1.1});
  P.burst({x:sky.x,y:sky.y,n:6,tex:'spark',color:col,sp:[60,160],life:[200,380],size:[4,8],jx:r*.7})});
 /* 06 화살이 마법진에서 아래로 쏟아짐 — 타격 시점(840ms~)·간격은 이전과 같음 */
 hs.forEach((h,i)=>{const a=T.mon(h.uid);if(!a)return;const at=start+i*gap,fly=230;
  tl.at(at,'proj','06 화살 낙하',()=>{const q=K.G(a);const tx=q.c.x+(h.miss?(ACX.rnd()<.5?-1:1)*q.w*ACX.rr(.55,.9):ACX.rr(-q.w*.25,q.w*.25)),ty=h.miss?q.foot.y+ACX.rr(-6,8):q.foot.y-q.h*ACX.rr(.3,.7);
   const fx=sky?sky.x+(tx-sky.x)*.35-30:tx-40,fy=sky?sky.y:ty-300;
   K.proj({from:{x:fx,y:fy},to:{x:tx,y:ty},ms:fly,ease:'in',head:arrowHead(H,.42,GOLD),color:GRN,w:6,trailMs:100}).then(()=>{P.burst({x:tx,y:h.miss?ty:q.foot.y-4,n:4,tex:'smoke',blend:'normal',color:0xbca98a,alpha:.55,sp:[30,110],dir:-Math.PI/2,spread:2.2,life:[350,600],size:[12,22]});if(h.miss)T.sfx('cp.arrow.thunk')})});
  tl.hit(at+fly,[h],{strength:'light',noStop:i%3!==0,hs:28,shake:.1,fx:(q)=>{const x=q.c.x,y=q.foot.y-q.h*.45;K.impact(x,y,{size:q.h*.3,color:GOLD,dir:-Math.PI/2,spread:1.6,n:8})}},h.miss?'빗나간 화살':'07 화살 명중')});
 tl.at(end,'pose','08 일어서 마무리',()=>{T.phase('recovery');S(H,'rnEnd')});
 tl.at(end+200,'pose','대기',()=>{H.pose('idle')});tl.tail(end+260)}});
})(self);
