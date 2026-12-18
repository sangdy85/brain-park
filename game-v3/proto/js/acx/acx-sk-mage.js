/* D-48 마법사 · D-52 마법사 스킬 타임라인
   속성은 색이 아니라 모양·움직임으로 구분: 비전(유도 곡선·별 파편) / 화염(부푸는 구·연기·불씨 상승) / 운석(하늘 마법진·대각 낙하·바위 파편·화염 기둥) */
(function(g){
'use strict';
const CP=g.CP,ACX=g.ACX,K=ACX.K,P=ACX.P,PIXI=g.PIXI;
const VIO=0xc7a4ff,FIRE=0xff8a2b,EMB=0xffcf5a,DEEP=0xff4a1a;
/* 화염구 머리: 빛 + 회전하는 불 텍스처 + 불꽃 방출 */
function fireHead(size){return c=>{const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=0xff9a3a;gl.scale.set(size*1.6/64);c.addChild(gl);
 const t=K.tex('tex.fire.cloud.0')||ACX.artTex('cp.fx.fire.ball');if(t){const s=new PIXI.Sprite(t);s.anchor.set(.5);s.blendMode='add';s.scale.set(size*1.1/Math.max(t.width,t.height));c.addChild(s);c._spin=s}
 const core=new PIXI.Sprite(ACX.glowTex());core.anchor.set(.5);core.blendMode='add';core.tint=0xfff2c0;core.scale.set(size*.5/64);c.addChild(core)}}
function arcHead(size){return c=>{const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=VIO;gl.scale.set(size*1.5/64);c.addChild(gl);
 const t=ACX.artTex('cp.fx.magic.missile');if(t){const s=new PIXI.Sprite(t);s.anchor.set(.6,.5);s.blendMode='add';s.scale.set(size*1.2/Math.max(t.width,t.height));c.addChild(s)}
 const core=new PIXI.Sprite(ACX.glowTex());core.anchor.set(.5);core.blendMode='add';core.tint=0xffffff;core.scale.set(size*.45/64);c.addChild(core)}}
/* 폭발: 섬광 → 불덩이 팽창 → 연기 → 불씨 */
function explode(x,y,s,o){o=o||{};ACX.fb(o.fb||'fire.burst.02',{x,y,size:s*2.1,ms:o.fbMs||560,layer:'impact'});ACX.light({x,y,r:s*1.6,color:0xffb050,ms:420,s0:.3,s1:1.4});K.img('cp.fx.fire.burst',{x,y,size:s*1.7,ms:520,s0:.35,s1:1.15,rot:ACX.rr(-.3,.3)});
 K.img('tex.fire.cloud.1',{x,y:y-s*.1,size:s*1.4,ms:700,s0:.5,s1:1.3,fadeAt:.4,spin:.6});ACX.ring({x,y:y+s*.45,r:s*1.3,r0:s*.2,sy:.3,color:FIRE,w:7,ms:420,layer:'ground'});
 P.burst({x,y,n:o.n||24,texs:['ember','spark'],colors:[EMB,FIRE,0xffffff],sp:[200,620],life:[300,700],size:[6,14],grav:300,drag:2.5});
 P.burst({x,y,n:10,tex:'smoke',blend:'normal',color:0x9a8a80,alpha:.32,sp:[60,170],life:[600,950],size:[18,36],jx:20,jy:14,end:2,grav:-60,drag:2,layer:'front',delay:120});
 K.embers(x,y,{n:10,jx:s*.4})}
/* ================= 보조: 매직 미사일 ================= 손가락 튕김 → 지팡이 끝 반짝 → 흔들리며 휘어 날아감(별가루 꼬리) → 별 파편 */
ACX.def('mage_missile',{tier:'sub',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);let tg;
 tl.at(0,'pose','지팡이 겨눔',()=>{H.acting=true;T.phase('anticipation');H.rig('flick',140,'out');T.sfx('cp.mage.spark')});
 tl.at(80,'charge','끝 반짝',()=>{const p=K.tip(H);ACX.light({x:p.x,y:p.y,r:40,color:VIO,ms:240,s0:.2,s1:1.2});P.converge({x:p.x,y:p.y,n:10,tex:'star',color:VIO,r0:20,r:60,ms:180,size:[6,10]})});
 tl.at(220,'proj','유도탄 발사',async()=>{T.phase('release');H.rigSpring('point',{k:520,z:.45});T.sfx('cp.mage.missile');tg=K.G(t);const p=K.tip(H);T.phase('travel');
  await K.proj({from:p,to:{x:tg.c.x,y:tg.foot.y-tg.h*.55},ms:300,arc:-tg.h*.5,wave:{n:2,a:tg.h*.1},ease:'in',head:arcHead(wk?22:30),color:VIO,w:14,trailMs:180,onTick:(x,y)=>{if(ACX.rnd()<.6)P.burst({x,y,n:1,tex:'star',color:0xe6d6ff,sp:[10,40],life:[200,400],size:[4,8]})}})},{dur:300});
 tl.hit(520,T.res.hits,{strength:'light',fx:(q)=>{const y=q.foot.y-q.h*.55;K.impact(q.c.x,y,{size:q.h*.4,color:VIO,texs:['star','spark']});ACX.ring({x:q.c.x,y,r:q.h*.4,color:0xe6d6ff,w:4,ms:260})}},'명중');
 tl.at(620,'pose','복귀',()=>{T.phase('recovery');H.rigSpring('idle',{k:200,z:.6})});
 tl.tail(860)}});
/* ================= 주력: 파이어볼 ================= 손바닥 위로 불씨 모임 → 구가 부풀어 오름 → 던지기(몸 앞으로) → 포물선 → 폭발, 폭풍이 옆 대상으로 번짐 */
function fireballBuild(big){return function(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);const by=K.byUid(T.res.hits);const pu=t.id;const S=big?1.55:1;
 const others=[...by.keys()].filter(u=>u!==pu);let ball=null,tg;
 tl.at(0,'pose',big?'지팡이 들고 마법진':'손바닥 올림',()=>{H.acting=true;T.phase('anticipation');H.rig(big?'raise':'palmUp',200,'out');T.sfx('cp.fire.ignite')});
 if(big)tl.at(60,'fx','화염 마법진(등 뒤)',()=>{const hg=K.G(H);K.img('tex.circle.fire.0',{x:hg.c.x,y:hg.foot.y-hg.h*.55,size:hg.h*1.25,ms:1100,s0:.3,s1:1,spin:1.2,fadeAt:.75,layer:'backP',alpha:.85});T.sfx('acx.mage.circle')},{dur:1000});
 tl.at(120,'charge','불씨 모으기·구 성장',()=>{T.phase('charge');T.sfx('acx.mage.hum');const get=()=>big?K.tip(H):{x:K.handR(H).x,y:K.handR(H).y-24};const hg=K.G(H);
  K.gather(get,{color:FIRE,colors:[FIRE,EMB],n:big?36:22,r:hg.h*(big?1:.7),ms:big?620:420,glow:hg.h*.25*S,texs:['ember','spark']});
  ball=new PIXI.Container();ACX.L.proj.addChild(ball);fireHead(hg.h*.2*S)(ball);ball.scale.set(.1);
  const f=ACX.addFx({obj:ball,ms:1e9,upd:(k,dt)=>{if(f.free)return;const p=get();ball.position.set(p.x,p.y);const s=Math.min(1,f.t/(big?620:420));ball.scale.set(.1+.9*s*(1+Math.sin(f.t*.03)*.06));if(ball._spin)ball._spin.rotation+=dt*.004;
   if(ACX.rnd()<.5)P.burst({x:p.x,y:p.y,n:1,tex:'ember',color:EMB,sp:[20,60],dir:-Math.PI/2,spread:1,life:[300,500],size:[4,8],grav:-80})}});ball._fx=f},{dur:big?620:420});
 const REL=big?820:600,FLY=big?420:340;
 tl.at(REL-90,'pose','던지기 예비(뒤로 젖힘)',()=>{H.rig(big?'raise':'palmUp',80,'in');T.sfx('cp.whoosh.m')});
 tl.at(REL,'proj','던지기',async()=>{T.phase('release');H.rigSpring(big?'thrust':'throw',{k:560,z:.42});T.sfx('cp.fire.throw');tg=K.G(t);const from={x:ball.x,y:ball.y};ball._fx.kill=1;T.phase('travel');
  await K.proj({from,to:{x:tg.c.x,y:tg.foot.y-tg.h*.5},ms:FLY,arc:big?tg.h*.15:tg.h*.35,ease:'in',head:fireHead(K.G(H).h*.2*S),color:FIRE,w:big?34:24,trailMs:200,spin:6,onTick:(x,y)=>{P.burst({x,y,n:2,texs:['ember','smoke'],colors:[EMB,FIRE],sp:[10,50],life:[200,420],size:[8,18],grav:-60,layer:'back'})}})},{dur:FLY});
 const HIT=REL+FLY;
 tl.at(HIT,'fx','폭발',()=>{T.phase('impact');T.sfx('cp.fire.boom');explode(tg.c.x,tg.foot.y-tg.h*.5,tg.h*.7*S,{n:big?36:24,fb:big?'fire.burst.07':'fire.burst.02'});if(big){ACX.fb('fire.pillar.02',{x:tg.c.x,y:tg.foot.y-tg.h*.6,size:tg.h*1.8,ms:620,layer:'impact'});K.img('cp.fx.fire.pillar',{x:tg.c.x,y:tg.foot.y,ay:.95,size:tg.h*1.8,ms:700,s0:.5,s1:1.1,fadeAt:.5});ACX.shock({x:tg.c.x,y:tg.foot.y-tg.h*.5,r:tg.h*1.3,amp:12,ms:420})}});
 tl.hit(HIT,by.get(pu)||[],{strength:big?(wk?'normal':'strong'):(wk?'light':'normal'),sfx:big?'cp.hit.heavy':'cp.hit.normal'},'폭발 명중');
 others.forEach((u,i)=>{const a=T.mon(u);if(!a)return;const q=K.G(a);const d=Math.abs(q.c.x-K.G(t).c.x)+Math.abs(q.foot.y-K.G(t).foot.y);const at=HIT+60+Math.round(d/2.2);
  tl.at(at-40,'fx','폭풍 번짐',()=>{P.burst({x:q.c.x,y:q.foot.y-q.h*.4,n:12,texs:['ember','smoke'],colors:[FIRE,EMB],sp:[60,200],life:[300,600],size:[10,24],grav:-80});ACX.light({x:q.c.x,y:q.foot.y-q.h*.4,r:q.h*.7,color:FIRE,ms:300})});
  tl.hit(at,by.get(u),{strength:'light',noStop:true,fx:(q2)=>K.embers(q2.c.x,q2.foot.y-q2.h*.4,{n:6})},'폭풍 피해')});
 tl.at(HIT+300,'pose','마무리',()=>{T.phase('recovery');H.rigSpring('idle',{k:180,z:.6})});
 tl.tail(HIT+560+others.length*60)}}
ACX.def('mage_fireball',{tier:'main',build:fireballBuild(false)});
ACX.def('mage_bigfire',{tier:'power',build:fireballBuild(true)});
/* ================= 필살기: 메테오 =================
   소환 자세(지팡이 하늘로) → 하늘이 붉게 물들고 대상 위 거대한 마법진이 새겨짐 → 구름 사이로 굉음 → 불타는 운석이 대각선으로 낙하(꼬리·불씨)
   → 충돌: 섬광·충격파·임팩트 프레임 → 화염 기둥·바위 파편이 각 대상에 번짐 → 잔불 → 지팡이 내리꽂는 마무리 */
ACX.def('mage_meteor',{tier:'ult',build(T,tl){const H=T.hero,t=T.primary;if(K.weak(T))return ACX.SKILLS.mage_bigfire.build(T,tl);
 const all=K.tgts(T);const by=K.byUid(T.res.hits);const tq=K.G(t);const cx=all.reduce((s,a)=>s+K.G(a).c.x,0)/all.length,gy=all.reduce((s,a)=>s+K.G(a).foot.y,0)/all.length;const sky={x:Math.min(ACX.W-tq.h*1.25,cx+tq.h*.1),y:Math.max(tq.h*.7,gy-tq.h*1.7)};
 tl.at(0,'cutin','컷인',async()=>{H.acting=true;K.ultDim(T,true,260);T.sfx('acx.ult.prep');T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:'cp.cut.mage.ult',name:T.skill.n,cls:'mage'})},{dur:620});
 tl.at(640,'pose','소환 자세',()=>{T.phase('anticipation');H.rig('summon',320,'io');T.sfx('acx.mage.hum');const hg=K.G(H);ACX.focus((hg.c.x+cx)/2,gy-tq.h*.8,1.04,500,'io');ACX.ambient(0xff6a3a,.4,500);
  K.gather(()=>K.tip(H),{color:FIRE,colors:[FIRE,EMB,0xffffff],n:30,r:hg.h,ms:600,glow:hg.h*.3,texs:['ember','spark','rune']})},{dur:600});
 tl.at(900,'fx','하늘 마법진',()=>{T.phase('charge');T.sfx('acx.mage.circle');const r=tq.h*1.05;K.img('tex.circle.fire.1',{x:sky.x,y:sky.y,size:r*2,sy:.42,ms:1500,s0:.2,s1:1,spin:1.6,fadeAt:.82,layer:'bg',alpha:.95});
  K.img('tex.circle.arcane.0',{x:sky.x,y:sky.y,size:r*1.3,sy:.42,ms:1500,s0:.1,s1:1,spin:-2.4,fadeAt:.82,layer:'bg',alpha:.8});ACX.fb('ult.mage.06',{x:sky.x,y:sky.y,size:r*1.35,sy:.42,ms:1500,layer:'bg',alpha:.85});K.arcRing({x:sky.x,y:sky.y,r,sy:.42,color:EMB,ms:1500,w:3,layer:'bg'});
  ACX.light({x:sky.x,y:sky.y,r:r*1.4,color:0xff7a3a,ms:1500,s0:.6,s1:1,layer:'bg',alpha:.7,fadeIn:.4});
  for(const a of all){const q=K.G(a);K.arcRing({x:q.c.x,y:q.foot.y,r:q.w*.7,sy:.3,color:DEEP,ms:1300,w:3,layer:'ground'})}},{dur:1500});
 tl.at(1150,'sound','하늘 굉음',()=>{T.sfx('acx.meteor.rumble');ACX.shake(.2,{freq:12,max:6})});
 const FALL0=1500,FALL=520;
 tl.at(FALL0,'proj','운석 낙하',async()=>{T.phase('travel');T.sfx('acx.meteor.whistle');T.sfx('cp.meteor.fall');const from={x:sky.x-tq.h*1.6,y:sky.y-tq.h*1.2},to={x:cx,y:gy-tq.h*.35};
  await K.proj({from,to,ms:FALL,ease:'in',rotate:true,layer:'proj',color:FIRE,w:tq.h*.55,trailMs:260,head:c=>{const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=0xff8a3a;gl.scale.set(tq.h*1.3/64);c.addChild(gl);
    const t2=K.tex('tex.meteor.rock.0')||ACX.artTex('cp.fx.fire.meteor');if(t2){const s=new PIXI.Sprite(t2);s.anchor.set(.5);s.blendMode=K.tex('tex.meteor.rock.0')?'normal':'add';s.rotation=K.tex('tex.meteor.rock.0')?-2.36:0;s.scale.set(tq.h*1.1/Math.max(t2.width,t2.height));c.addChild(s)}},
   onTick:(x,y)=>{P.burst({x,y,n:4,texs:['ember','smoke','spark'],colors:[FIRE,EMB,DEEP],sp:[40,160],life:[300,700],size:[12,30],grav:-40,layer:'back',jx:12,jy:12})}})},{dur:FALL});
 const HIT=FALL0+FALL;
 tl.at(HIT,'fx','충돌 대폭발',()=>{T.phase('impact');T.sfx('cp.meteor.impact');T.sfx('acx.low.quake');T.sfx('acx.meteor.debris');ACX.flash(0xffe0b0,.6,200);ACX.ambient(0,0,600);K.ultDim(T,false,400);
  const x=cx,y=gy-tq.h*.35;explode(x,y,tq.h*1.3,{n:50,fb:'ult.mage.00',fbMs:800});ACX.fb('ult.mage.08',{x,y:gy-tq.h*.5,size:tq.h*2.4,ms:800,layer:'frontP'});ACX.shock({x,y,r:tq.h*2.4,amp:20,ms:620,sy:.7});ACX.ring({x,y:gy,r:tq.h*2.6,r0:tq.h*.3,sy:.28,color:0xffb060,w:10,ms:620,layer:'ground'});
  P.burst({x,y:gy-10,n:26,tex:'rock',blend:'normal',color:0x7a5a40,sp:[300,800],dir:-Math.PI/2,spread:1.8,life:[500,900],size:[10,22],grav:1600,spin:10,layer:'front'});
  ACX.shake(.7,{freq:16,rot:1,max:20});ACX.focus(x,y,1.1,120,'out')});
 const order=all.map(a=>({a,q:K.G(a)})).sort((p,q)=>Math.abs(p.q.c.x-cx)-Math.abs(q.q.c.x-cx));
 order.forEach((o,i)=>{const at=HIT+i*70;tl.at(at,'fx','화염 기둥',()=>{K.img('cp.fx.fire.pillar',{x:o.q.c.x,y:o.q.foot.y,ay:.95,size:o.q.h*2.1,ms:760,s0:.4,s1:1.1,fadeAt:.55});ACX.light({x:o.q.c.x,y:o.q.foot.y-o.q.h*.5,r:o.q.h,color:FIRE,ms:500})});
  tl.hit(at,by.get(o.a.id)||[],{strength:i?'strong':'ult',react:'knock',noStop:i>0,impact:i?false:70,dark:.6},i?'번진 피해':'운석 직격')});
 tl.at(HIT+500,'linger','잔불·연기',()=>{T.phase('aftermath');ACX.fb('fire.vortex.03',{x:cx,y:gy-tq.h*.2,size:tq.h*1.8,sy:.5,ms:700,layer:'impact',alpha:.7});for(const o of order){K.embers(o.q.c.x,o.q.foot.y-20,{n:14,jx:o.q.w*.5});P.burst({x:o.q.c.x,y:o.q.foot.y-10,n:6,tex:'smoke',blend:'normal',color:0x8a7a72,alpha:.3,sp:[30,80],jx:24,dir:-Math.PI/2,spread:.8,life:[900,1400],size:[30,60],end:2.2,grav:-50,layer:'front'})}T.sfx('acx.tail.wind')},{dur:600});
 tl.at(HIT+520,'pose','마무리 자세(지팡이 내리꽂기)',()=>{T.phase('recovery');H.rigSpring('plant',{k:360,z:.5});ACX.camReset(400)});
 tl.at(HIT+1000,'pose','대기',()=>{H.rigSpring('idle',{k:160,z:.6})});
 tl.tail(HIT+1200)}});
})(window);
