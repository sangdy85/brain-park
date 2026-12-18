/* D-50 궁수 · D-52 궁수 스킬 타임라인
   화살은 실제 활(리그 활 손잡이·시위 가운데)에서 나간다. 당기기(시위가 뒷손으로) → 겨누기 → 놓기(시위 튕김) → 가속 비행(꼬리) → 꽂힘 */
(function(g){
'use strict';
const CP=g.CP,ACX=g.ACX,K=ACX.K,P=ACX.P,PIXI=g.PIXI;
const GRN=0xb8ff8c,ICE=0xa8e6ff,WHITE=0xffffff;
const R_=H=>H.view&&H.view.rig;
/* 시위 당김 정도 트윈 */
const pull=(H,to,ms)=>{const R=R_(H);if(!R)return Promise.resolve();return CP.tween(R,{pull:to},ms,'out')};
/* 시위에 걸린 화살(조준 중): 시위 가운데 → 활 손 방향 */
function nock(H,o){o=o||{};if(!ACX.active||CP.clock.skipping)return {remove(){}};const t=ACX.artTex(o.key||'cp.prop.arrow');const c=new PIXI.Container();ACX.L.weapon.addChild(c);
 if(t){const s=new PIXI.Sprite(t);s.anchor.set(.08,.5);const L=K.G(H).h*(o.len||.62);s.scale.set(L/t.width);c.addChild(s)}
 if(o.glow){const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=o.glow;gl.position.set(K.G(H).h*(o.len||.62)*.9/((t?K.G(H).h*(o.len||.62)/t.width:1)),0);c._gl=gl}
 const fx=ACX.addFx({obj:c,ms:1e9,upd:()=>{const v=H.view;const m=v&&v.strMid;const hf=K.handF(H);if(!m||!hf){c.visible=false;return}c.visible=true;c.position.set(m.x,m.y);c.rotation=Math.atan2(hf.y-m.y,hf.x-m.x)+(o.rot||0)}});
 return {c,fx,remove(){fx.kill=1},pos(){const m=H.view&&H.view.strMid;return m?{x:m.x,y:m.y,r:c.rotation}:null}}}
/* 날아가는 화살 머리 */
const arrowHead=(H,key,len,glow)=>c=>{const t=ACX.artTex(key||'cp.prop.arrow');if(glow){const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=glow;gl.scale.set(K.G(H).h*len*.5/64);gl.x=K.G(H).h*len*.35;c.addChild(gl)}
 if(t){const s=new PIXI.Sprite(t);s.anchor.set(.55,.5);s.scale.set(K.G(H).h*len/t.width);c.addChild(s)}};
/* 놓기: 시위 튕김 + 활 진동 */
function release(H,T){const R=R_(H);if(R){R.pull=0}T.sfx('acx.bow.release');const m=H.view&&H.view.strMid;if(m)P.burst({x:m.x,y:m.y,n:6,tex:'streak',color:WHITE,alpha:.7,sp:[200,400],life:[80,140],size:[10,18],ang:true,stretch:1.5,dir:0,spread:.6})}
/* 꽂힘 */
function thunk(q,o){o=o||{};const x=q.c.x-q.w*.1,y=q.foot.y-q.h*(o.hy||.5);K.impact(x,y,{size:q.h*(o.s||.35),color:o.color||GRN,dir:Math.PI,spread:1.4,n:10});P.burst({x,y,n:5,tex:'chip',blend:'normal',color:0x8a6a44,sp:[100,260],dir:Math.PI,spread:1.2,life:[300,500],size:[5,8],grav:900,spin:12})}
/* 한 발 쏘기 (당기기 → 놓기 → 비행) 를 타임라인에 넣음 */
function shot(T,tl,at,hits,o){const H=T.hero;const tgtA=o.target;let nk;
 tl.at(at,'pose','화살 메기기·당기기',()=>{H.acting=true;H.rig(o.drawPose||'draw',o.drawMs*.8,'out');nk=nock(H);pull(H,1,o.drawMs);T.sfx(o.fast?'cp.bow.creak':'acx.bow.stretch')});
 tl.at(at+o.drawMs,'proj','발사',async()=>{T.phase('release');const p=nk&&nk.pos();nk&&nk.remove();release(H,T);H.rigSpring(o.relPose||'release',{k:600,z:.4});T.sfx('acx.arrow.zip');
  const q=K.G(tgtA);const from=p||K.handF(H);const to={x:q.c.x-q.w*.1+(o.miss?q.w*ACX.rr(.5,.9):0),y:q.foot.y-q.h*(o.miss?ACX.rr(-.05,.05):.5)};
  await K.proj({from,to,ms:o.fly,ease:'in',head:arrowHead(H,'cp.prop.arrow',.6,o.glow),color:o.trail||GRN,w:10,trailMs:120})},{dur:o.fly});
 if(hits.length)tl.hit(at+o.drawMs+o.fly,hits,Object.assign({strength:o.strength||'light',fx:(q)=>thunk(q,{color:o.trail})},o.hitO||{}),o.label||'화살 명중')}
/* ================= 보조: 기본 활 쏘기 ================= */
ACX.def('archer_shot',{tier:'sub',build(T,tl){const H=T.hero;const wk=K.weak(T);
 tl.at(0,'pose','겨누기',()=>{T.phase('anticipation');H.rig('nock',120,'out')});
 shot(T,tl,120,T.res.hits,{target:T.primary,drawMs:wk?220:300,fly:200,strength:wk?'light':'light',hs:36});
 tl.at(840,'pose','복귀',()=>{T.phase('recovery');H.rigSpring('idle',{k:200,z:.6})});tl.tail(1020)}});
/* ================= 주력: 연속 3번 쏘기 (발마다 실제 대상·순서 = 엔진 shot) ================= */
ACX.def('archer_triple',{tier:'main',build(T,tl){const H=T.hero;const hs=T.res.hits.slice().sort((a,b)=>(a.shot||0)-(b.shot||0));const n=Math.max(1,hs.length);
 tl.at(0,'pose','자세 잡기',()=>{T.phase('anticipation');H.rig('nock',100,'out');T.sfx('cp.bow.creak')});
 let at=100;hs.forEach((h,i)=>{const a=T.mon(h.uid)||T.primary;shot(T,tl,at,[h],{target:a,drawMs:i?150:240,fly:170,fast:i>0,strength:i===n-1?'normal':'light',hitO:{hs:i===n-1?52:32},label:`${i+1}번째 화살`});at+=(i?150:240)+120});
 tl.at(at+220,'pose','복귀',()=>{T.phase('recovery');H.rigSpring('idle',{k:200,z:.6})});tl.tail(at+420)}});
/* ================= 강화: 화살 비 =================
   하늘로 빛나는 화살 → 높은 곳에서 터짐 → 화살마다 실제 대상에 쏟아짐 (빗나간 화살은 대상 옆 땅에 꽂힘) */
ACX.def('archer_rain',{tier:'power',build(T,tl){const H=T.hero;const hs=T.res.hits.slice().sort((a,b)=>(a.shot||0)-(b.shot||0));let nk,burst;
 tl.at(0,'pose','하늘 겨누기',()=>{H.acting=true;T.phase('anticipation');H.rig('skyAim',220,'out');nk=nock(H,{glow:GRN});pull(H,1,360);T.sfx('acx.bow.stretch')});
 tl.at(120,'charge','화살촉 마력',()=>{K.gather(()=>{const p=nk&&nk.pos();return p?{x:p.x+Math.cos(p.r)*K.G(H).h*.5,y:p.y+Math.sin(p.r)*K.G(H).h*.5}:K.handF(H)},{color:GRN,n:18,r:90,ms:320,glow:40})});
 tl.at(460,'proj','하늘로 발사',async()=>{T.phase('release');const p=nk&&nk.pos();nk&&nk.remove();release(H,T);H.rigSpring('ready',{k:400,z:.5});T.sfx('cp.arrow.fly');const tq=K.G(T.primary);burst={x:(K.G(H).c.x+tq.c.x)/2+tq.w,y:Math.max(30,tq.foot.y-tq.h*2.4)};
  await K.proj({from:p||K.handF(H),to:burst,ms:300,ease:'out',head:arrowHead(H,'cp.prop.arrow',.6,GRN),color:GRN,w:12,trailMs:160})},{dur:300});
 tl.at(760,'fx','공중 폭발',()=>{T.sfx('cp.arrow.skyburst');ACX.light({x:burst.x,y:burst.y,r:120,color:GRN,ms:360,s0:.2,s1:1.3});ACX.ring({x:burst.x,y:burst.y,r:110,r0:10,color:GRN,w:5,ms:360});P.burst({x:burst.x,y:burst.y,n:24,tex:'spark',color:GRN,sp:[200,500],life:[200,500],size:[6,12]});T.sfx('cp.arrow.rain')});
 const start=840,gap=Math.max(45,Math.min(110,700/Math.max(1,hs.length)));
 hs.forEach((h,i)=>{const a=T.mon(h.uid);if(!a)return;const at=start+i*gap,fly=230;
  tl.at(at,'proj','화살 낙하',()=>{const q=K.G(a);const tx=q.c.x+(h.miss?(ACX.rnd()<.5?-1:1)*q.w*ACX.rr(.55,.9):ACX.rr(-q.w*.25,q.w*.25)),ty=h.miss?q.foot.y+ACX.rr(-6,8):q.foot.y-q.h*ACX.rr(.3,.7);
   K.proj({from:{x:tx-90,y:burst.y-40},to:{x:tx,y:ty},ms:fly,ease:'in',head:arrowHead(H,'cp.prop.arrow',.45,GRN),color:GRN,w:6,trailMs:100}).then(()=>{if(h.miss){P.burst({x:tx,y:ty,n:5,tex:'smoke',blend:'normal',color:0xbca98a,alpha:.5,sp:[20,80],dir:-Math.PI/2,spread:1.5,life:[300,500],size:[10,18]});T.sfx('cp.arrow.thunk')}})});
  tl.hit(at+fly,[h],{strength:'light',noStop:i%3!==0,hs:28,shake:.1,fx:(q)=>thunk(q,{s:.25})},h.miss?'빗나간 화살':'화살 명중')});
 const end=start+hs.length*gap+300;tl.at(end,'pose','복귀',()=>{T.phase('recovery');H.rigSpring('idle',{k:200,z:.6})});tl.tail(end+200)}});
/* ================= 필살기: 프로즌 미사일 =================
   무릎 꿇고 끝까지 당김 → 활 앞에 얼음 마법진(세로)·냉기 응축·화살이 얼음 창으로 자람 → 놓기(반동, 시위 튕김) → 초고속 얼음 창(냉기 꼬리·서리 파편)
   → 관통 충돌(임팩트 프레임) → 대상이 얼음 결정에 갇힘 → 산산조각 */
ACX.def('archer_frozen',{tier:'ult',build(T,tl){const H=T.hero,t=T.primary;if(K.weak(T))return ACX.SKILLS.archer_shot.build(T,tl);let nk,lance,tq;
 tl.at(0,'cutin','컷인',async()=>{H.acting=true;K.ultDim(T,true,260);T.sfx('acx.ult.prep');T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:'cp.cut.archer.ult',name:T.skill.n,cls:'archer'})},{dur:620});
 tl.at(640,'pose','무릎 꿇고 당기기',()=>{T.phase('anticipation');H.rig('kneel',260,'io');nk=nock(H,{glow:ICE});pull(H,1,700);T.sfx('acx.bow.stretch');const hg=K.G(H);ACX.focus(hg.c.x+hg.w,hg.c.y,1.15,500,'io');ACX.ambient(0x8fd8ff,.35,400)});
 tl.at(900,'charge','얼음 마법진·냉기 응축',()=>{T.phase('charge');T.sfx('acx.ice.charge');const p=nk.pos()||K.handF(H);const hg=K.G(H);const fx=p.x+hg.h*.75,fy=p.y;
  K.img('tex.circle.ice.0',{x:fx,y:fy,size:hg.h*.9,ms:900,s0:.2,s1:1,spin:2,fadeAt:.8,flipX:false,sy:1,alpha:.9,layer:'weapon'});
  /* 세로 마법진처럼 보이게 납작하게 */const f=K.img('tex.circle.ice.1',{x:fx,y:fy,size:hg.h*1.1,ms:900,s0:.2,s1:1,spin:-1.5,fadeAt:.8,alpha:.7,layer:'weapon'});if(f&&f.holder)f.holder.scale.x=.42;
  ACX.fb('circle.02',{x:fx,y:fy,size:hg.h*.7,ms:900,layer:'weapon',alpha:.55});ACX.fb('ult.archer.04',{x:fx,y:fy,size:hg.h*.8,ms:900,layer:'weapon',alpha:.8});K.gather(()=>({x:fx,y:fy}),{color:ICE,colors:[ICE,WHITE],n:36,r:hg.h*1.1,ms:640,glow:hg.h*.3,texs:['snow','flake2','spark']});
  lance=new PIXI.Container();ACX.L.weapon.addChild(lance);const t2=K.tex('tex.ice.lance.0')||ACX.artTex('cp.prop.iceArrowBig');if(t2){const s=new PIXI.Sprite(t2);s.anchor.set(.35,.5);s.blendMode='add';s.rotation=K.tex('tex.ice.lance.0')?.6:0;s.scale.set(hg.h*1.1/t2.width);lance.addChild(s);lance._s=s}lance.alpha=0;
  const lf=ACX.addFx({obj:lance,ms:1e9,upd:k=>{const q=nk.pos();if(!q)return;lance.position.set(q.x,q.y);lance.rotation=q.r;lance.alpha=Math.min(1,lf.t/500);lance.scale.set(.4+.6*Math.min(1,lf.t/600))}});lance._fx=lf},{dur:640});
 tl.at(1250,'sound','얼음 갈라짐',()=>T.sfx('acx.ice.crack'));
 tl.at(1560,'proj','발사',async()=>{T.phase('release');nk.remove();const p={x:lance.x,y:lance.y};lance._fx.kill=1;release(H,T);H.rigSpring('kneelRelease',{k:500,z:.4});CP.tween(H,{x:-K.G(H).w*.18},120,'out');
  T.sfx('cp.ice.form');T.sfx('acx.arrow.zip');ACX.punch(-.8,0,0);tq=K.G(t);ACX.focus((p.x+tq.c.x)/2,tq.c.y,1.08,200,'out');
  const to={x:tq.c.x,y:tq.foot.y-tq.h*.5};K.speedLines((p.x+to.x)/2,to.y,0,{n:16,color:ICE,jx:(to.x-p.x)*.4,jy:tq.h*.3});
  await K.proj({from:p,to,ms:170,ease:'in',color:ICE,w:tq.h*.35,trailMs:220,head:c=>{const t2=K.tex('tex.ice.lance.0')||ACX.artTex('cp.prop.iceArrowBig');const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=ICE;gl.scale.set(tq.h*1.1/64,tq.h*.5/64);c.addChild(gl);if(t2){const s=new PIXI.Sprite(t2);s.anchor.set(.6,.5);s.blendMode='add';s.rotation=K.tex('tex.ice.lance.0')?.6:0;s.scale.set(K.G(H).h*1.3/t2.width);c.addChild(s)}},
   onTick:(x,y)=>P.burst({x,y,n:3,texs:['snow','flake2'],color:ICE,sp:[30,120],life:[300,600],size:[6,12],layer:'back',spin:6})})},{dur:170});
 const HIT=1730;
 tl.hit(HIT,T.res.hits,{strength:'ult',react:'heavy',sfx:'cp.hit.ult',dark:.65,fx:(q)=>{const y=q.foot.y-q.h*.5;ACX.light({x:q.c.x,y,r:q.h*1.3,color:ICE,ms:420});K.img('cp.fx.ice.burst',{x:q.c.x,y,size:q.h*1.8,ms:520,s0:.4,s1:1.2});
  ACX.shock({x:q.c.x,y,r:q.h*1.4,amp:14,ms:480});ACX.fb('ult.archer.02',{x:q.c.x,y,size:q.h*2.4,ms:600,layer:'impact'});ACX.fb('ult.archer.x1',{x:q.c.x+q.w*.4,y,size:q.h*1.4,ms:300,layer:'impact'});P.burst({x:q.c.x,y,n:30,texs:['shard','flake2'],color:ICE,sp:[300,800],dir:0,spread:1.4,life:[300,600],size:[8,18],grav:400,spin:10});
  P.burst({x:q.c.x+q.w*.6,y,n:14,tex:'streak',color:WHITE,dir:0,spread:.3,sp:[700,1200],life:[150,260],size:[24,40],ang:true,stretch:2})}},'관통 명중');
 tl.at(HIT,'sound','충돌 저음',()=>{T.sfx('acx.low.quake');ACX.ambient(0,0,500)});
 tl.at(HIT+120,'fx','얼음 결정에 갇힘',()=>{T.phase('hit_reaction');T.sfx('cp.ice.freeze');for(const a of K.tgts(T)){const q=K.G(a);ACX.fb('ult.archer.00',{x:q.c.x,y:q.foot.y-q.h*.45,size:q.h*1.6,ms:900,layer:'frontP'});K.img('cp.fx.ice.crystal',{x:q.c.x,y:q.foot.y,ay:.92,size:q.h*1.35,ms:900,s0:.6,s1:1,fadeAt:.8,blend:'normal',alpha:.85,layer:'frontP'});K.img('tex.ice.shards.0',{x:q.c.x,y:q.foot.y-q.h*.4,size:q.h*1.2,ms:900,s0:.7,s1:1,fadeAt:.75})}},{dur:900});
 tl.at(HIT+900,'fx','산산조각',()=>{T.phase('aftermath');T.sfx('acx.ice.shatter');K.ultDim(T,false,300);for(const a of K.tgts(T)){const q=K.G(a);P.burst({x:q.c.x,y:q.foot.y-q.h*.45,n:30,texs:['shard','flake2','snow'],color:ICE,sp:[150,450],life:[400,800],size:[6,16],grav:900,spin:12,jx:q.w*.3,jy:q.h*.3});ACX.light({x:q.c.x,y:q.foot.y-q.h*.45,r:q.h,color:ICE,ms:300})}ACX.shake(.25,{freq:30})});
 tl.at(HIT+1000,'pose','일어나 복귀',async()=>{T.phase('recovery');ACX.camReset(380);await CP.tween(H,{x:0},260,'io');H.rigSpring('idle',{k:180,z:.6})},{dur:300});
 tl.tail(HIT+1350)}});
})(window);
