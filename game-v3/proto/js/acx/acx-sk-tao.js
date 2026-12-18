/* D-49 도사 · D-52 도사 스킬 타임라인 — 마법사와 구분: 수인(손 모양)·호흡·기운의 소용돌이·부적·진법(땅 위 회전 문양)·공명음 */
(function(g){
'use strict';
const CP=g.CP,ACX=g.ACX,K=ACX.K,P=ACX.P,PIXI=g.PIXI;
const KI=0x7ff6ff,LOTUS=0xff9ad5,AZURE=0x58c8ff,GOLD=0xffd36b,WHITE=0xffffff,INK=0x1a2238;
/* 기운 덩어리(장풍): 원형 파동 + 소용돌이 텍스처 */
const qiHead=(s,col,key)=>c=>{const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=col;gl.scale.set(s*1.8/64,s*1.3/64);c.addChild(gl);
 const t=K.tex(key||'tex.spirit.qi.0')||ACX.artTex('cp.fx.ki.blast');if(t){const sp=new PIXI.Sprite(t);sp.anchor.set(.5);sp.blendMode='add';sp.tint=col;sp.scale.set(s*1.3/Math.max(t.width,t.height));c.addChild(sp);c._sp=sp}};
/* 소용돌이 기운: 손 주변을 원 궤도로 도는 입자 */
function swirl(get,o){const n=o.n||14;const st=[];for(let i=0;i<n;i++)st.push({a:i/n*6.28,r:o.r*(.6+.4*ACX.rnd()),s:ACX.rr(.7,1.3)});const gph=new PIXI.Container();ACX.L.frontP.addChild(gph);
 const sps=st.map(()=>{const s=new PIXI.Sprite(ACX.glowTex());s.anchor.set(.5);s.blendMode='add';s.tint=o.color||KI;s.scale.set((o.size||10)/64);gph.addChild(s);return s});
 return ACX.addFx({obj:gph,ms:o.ms||600,upd:(k,dt)=>{const p=get();if(!p)return;st.forEach((q,i)=>{q.a+=dt*.012*q.s*(o.dir||1);const r=q.r*(1-k*(o.shrink==null?.7:o.shrink));sps[i].position.set(p.x+Math.cos(q.a)*r,p.y+Math.sin(q.a)*r*(o.sy||.55));sps[i].alpha=k<.15?k/.15:1-Math.max(0,(k-.8)/.2)})}})}
/* 수인 맺기: 손이 모이는 순간 짝 + 작은 빛 */
function seal(T,H){T.sfx('acx.tao.seal');const p=K.handF(H);ACX.light({x:p.x,y:p.y,r:46,color:GOLD,ms:220,s0:.3,s1:1.3});ACX.ring({x:p.x,y:p.y,r:36,r0:6,color:GOLD,w:3,ms:240})}
/* ================= 보조: 기공파 ================= 숨 들이쉼(어깨) → 손바닥 밀기 → 파동이 퍼지며 나아감 */
ACX.def('tao_ki',{tier:'sub',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);let tq;
 tl.at(0,'pose','기 모으기 자세',()=>{H.acting=true;T.phase('anticipation');H.rig('gather',180,'out');T.sfx('cp.ki.gather');swirl(()=>K.handF(H),{r:40,ms:300,color:KI,n:10,size:9})});
 tl.at(260,'proj','손바닥 밀기·장풍',async()=>{T.phase('release');H.rigSpring('palm',{k:600,z:.4});T.sfx('cp.ki.push');tq=K.G(t);const p=K.handF(H);ACX.ring({x:p.x,y:p.y,r:40,r0:8,color:KI,w:4,ms:200,sy:1.2});
  await K.proj({from:p,to:{x:tq.c.x,y:tq.foot.y-tq.h*.5},ms:260,ease:'out',head:qiHead(K.G(H).h*(wk?.18:.24),KI),color:KI,w:18,trailMs:160,onTick:(x,y)=>{if(ACX.rnd()<.3)ACX.ring({x,y,r:26,r0:10,color:KI,w:2,ms:180,sy:1.3,layer:'proj'})}})},{dur:260});
 tl.hit(520,T.res.hits,{strength:'light',fx:(q)=>{const y=q.foot.y-q.h*.5;K.impact(q.c.x,y,{size:q.h*.4,color:KI,texs:['dot','spark']});ACX.ring({x:q.c.x,y,r:q.h*.55,r0:10,color:KI,w:5,ms:300,sy:1.2})}},'명중');
 tl.at(640,'pose','복귀',()=>{T.phase('recovery');H.rigSpring('idle',{k:200,z:.6})});tl.tail(880)}});
/* ================= 주력: 연꽃 손바닥 ================= 미끄러지듯 다가감 → 두 손 모아 수인 → 손바닥 일격 → 대상 앞 연꽃이 피었다 꽃잎 폭발 */
ACX.def('tao_lotus',{tier:'main',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);let q;
 tl.at(0,'move','미끄러지듯 접근',async()=>{H.acting=true;T.phase('approach');T.sfx('acx.move.dash');const to=K.meleeTo(T,t,K.G(H).w*.25);H.rig('ready',120);await CP.tween(H,{x:H.x+to.dx,y:H.y+to.dy},300,'io');q=K.G(t);P.burst({x:K.G(H).foot.x,y:K.G(H).foot.y,n:6,tex:'petal',color:LOTUS,sp:[30,90],life:[400,700],size:[8,14],grav:-20,spin:4})},{dur:300});
 tl.at(310,'pose','수인',()=>{T.phase('anticipation');H.rig('seal',140,'out');seal(T,H)});
 tl.at(420,'charge','연꽃 기운',()=>{T.phase('charge');swirl(()=>K.handF(H),{r:50,ms:260,color:LOTUS,n:12,size:10});P.converge({x:K.handF(H).x,y:K.handF(H).y,n:14,tex:'petal',color:LOTUS,r0:30,r:90,ms:240,size:[8,14]})},{dur:240});
 tl.at(660,'weapon','손바닥 일격',()=>{T.phase('release');H.rigSpring('push',{k:700,z:.38});T.sfx('cp.ki.push');T.sfx('cp.whoosh.m');const p=K.handF(H);ACX.ring({x:p.x+20,y:p.y,r:50,r0:10,color:LOTUS,w:5,ms:220,sy:1.3})});
 tl.at(700,'fx','연꽃 개화',()=>{T.sfx('cp.lotus.bloom');const y=q.foot.y-q.h*.5;K.img('cp.fx.lotus.bloom',{x:q.c.x,y,size:q.h*(wk?.9:1.25),ms:620,s0:.2,s1:1.1,spin:.5,fadeAt:.55});ACX.light({x:q.c.x,y,r:q.h,color:LOTUS,ms:420})});
 tl.hit(740,T.res.hits,{strength:wk?'light':'normal',hs:60,fx:(g0)=>{const y=g0.foot.y-g0.h*.5;P.burst({x:g0.c.x,y,n:26,tex:'petal',color:LOTUS,colors:[LOTUS,0xffd0e8,WHITE],sp:[150,420],life:[500,900],size:[8,16],grav:120,spin:8,drag:2.5});K.impact(g0.c.x,y,{size:g0.h*.4,color:LOTUS,n:8})}},'꽃잎 폭발');
 tl.at(980,'pose','물러남',async()=>{await K.back(T,300,{h:30})},{dur:320});tl.tail(1320)}});
/* ================= 강화: 청룡부 ================= 부적을 꺼내 들고 주문 → 부적을 던짐(빙글) → 부적이 불타며 청룡이 솟아 휘감아 돌진 */
ACX.def('tao_dragon',{tier:'power',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);let tal,tq,pt;
 tl.at(0,'pose','부적 꺼내기',()=>{H.acting=true;T.phase('anticipation');H.rig('talisman',200,'out');T.sfx('cp.talisman.flap');
  tal=new PIXI.Container();ACX.L.weapon.addChild(tal);const tt=ACX.artTex('cp.prop.talisman');if(tt){const s=new PIXI.Sprite(tt);s.anchor.set(.5,.8);s.scale.set(K.G(H).h*.32/tt.height);tal.addChild(s)}
  const f=ACX.addFx({obj:tal,ms:1e9,upd:()=>{if(f.free)return;const p=K.handF(H);tal.position.set(p.x,p.y);tal.rotation=Math.sin(f.t*.02)*.08}});tal._fx=f});
 tl.at(200,'charge','주문(글자 빛남)',()=>{T.phase('charge');T.sfx('cp.talisman.ignite');const p=K.handF(H);K.img('tex.talisman.glyph.0',{x:p.x,y:p.y-30,size:K.G(H).h*.5,ms:420,s0:.4,s1:1,fadeAt:.6,blend:'add',tint:AZURE});swirl(()=>K.handF(H),{r:60,ms:420,color:AZURE,n:14,size:10})},{dur:420});
 tl.at(640,'proj','부적 던지기',async()=>{T.phase('release');H.rigSpring('flingTal',{k:620,z:.4});T.sfx('cp.whoosh.m');tq=K.G(t);tal._fx.free=1;const from={x:tal.x,y:tal.y};pt={x:(from.x+tq.c.x)/2,y:tq.foot.y-tq.h*1.3};
  await new Promise(res=>{const f=ACX.addFx({ms:260,upd:k=>{const e=1-Math.pow(1-k,2);tal.position.set(from.x+(pt.x-from.x)*e,from.y+(pt.y-from.y)*e-Math.sin(Math.PI*k)*40);tal.rotation+=.4},done:res})})},{dur:260});
 tl.at(900,'fx','부적 점화·청룡 출현',()=>{T.sfx('cp.dragon.roar');T.sfx('acx.tao.qi');tal.visible=false;tal._fx.kill=1;ACX.light({x:pt.x,y:pt.y,r:120,color:AZURE,ms:400,s0:.2,s1:1.3});P.burst({x:pt.x,y:pt.y,n:14,texs:['ember','ash'],colors:[AZURE,WHITE],sp:[80,240],life:[300,600],size:[6,12]});
  ACX.ambient(0x58c8ff,.25,200)});
 /* 청룡: 곡선 경로를 따라 머리(텍스처) + 몸통 리본이 휘감고 돌진 */
 tl.at(940,'proj','청룡 돌진',async()=>{const H2=K.G(H);const to={x:tq.c.x,y:tq.foot.y-tq.h*.55};const S=K.G(H).h;const body=ACX.Ribbon('proj',{color:AZURE,n:30}),core=ACX.Ribbon('proj',{color:0xdff6ff,n:30});
  const head=new PIXI.Container();ACX.L.proj.addChild(head);const ht=K.tex('tex.dragon.head.0')||ACX.artTex('cp.fx.dragon.spirit');if(ht){const s=new PIXI.Sprite(ht);s.anchor.set(.5);s.blendMode=K.tex('tex.dragon.head.0')?'add':'add';s.scale.set(S*(wk?.6:.85)/Math.max(ht.width,ht.height));head.addChild(s)}
  const path=k=>{const x=pt.x+(to.x-pt.x)*k,y=pt.y+(to.y-pt.y)*k;const sw=Math.sin(k*Math.PI*2.2)*S*.35*(1-k);return {x:x+sw*.4,y:y+sw}};const hist=[];
  await new Promise(res=>{const f=ACX.addFx({obj:head,ms:520,upd:(k)=>{const e=k*k*(3-2*k);const p=path(Math.min(1,e*1.08));const p2=path(Math.max(0,Math.min(1,e*1.08-.02)));head.position.set(p.x,p.y);head.rotation=Math.atan2(p.y-p2.y,p.x-p2.x);hist.push(p);if(hist.length>26)hist.shift();
    if(hist.length>1){const n=hist.length;body.setPts(hist.map((h,i)=>({x:h.x,y:h.y,w:S*.28*(i/(n-1))})));core.setPts(hist.map((h,i)=>({x:h.x,y:h.y,w:S*.1*(i/(n-1))})))}
    if(ACX.rnd()<.7)P.burst({x:p.x,y:p.y,n:2,texs:['spark','wisp'],color:AZURE,sp:[20,90],life:[300,600],size:[8,16],layer:'back'})},done:()=>{body.destroy();core.destroy();res()}})});
  },{dur:520});
 tl.hit(1460,T.res.hits,{strength:wk?'normal':'strong',react:'push',sfx:'cp.hit.heavy',fx:(q)=>{const y=q.foot.y-q.h*.55;ACX.fb('qi.vortex.00',{x:q.c.x,y,size:q.h*1.6,ms:640,layer:'impact'});K.impact(q.c.x,y,{size:q.h*.7,color:AZURE});ACX.ring({x:q.c.x,y,r:q.h*.9,r0:10,color:AZURE,w:6,ms:360});swirl(()=>({x:q.c.x,y}),{r:q.h*.6,ms:600,color:AZURE,n:16,size:12,shrink:-.4})}},'청룡 충돌');
 tl.at(1500,'linger','잔류 기운',()=>{T.phase('aftermath');ACX.ambient(0,0,300)});
 tl.at(1700,'pose','복귀',()=>{T.phase('recovery');H.rigSpring('idle',{k:200,z:.6})});tl.tail(1950)}});
/* ================= 필살기: 태극권 =================
   수인 연속(짝·짝) → 두 손으로 큰 원을 그림(음·양) → 땅에 태극 진법·팔괘 고리가 펼쳐져 회전, 종소리 공명 → 기운이 소용돌이치며 대상 아래로 모임
   → 진법이 대상 발밑으로 옮겨가 닫힘 → 두 손 밀기와 함께 태극 폭발(흑백 두 기운이 맞물려 터짐) → 고요한 잔향 */
ACX.def('tao_taiji',{tier:'ult',build(T,tl){const H=T.hero,t=T.primary;if(K.weak(T))return ACX.SKILLS.tao_lotus.build(T,tl);const all=K.tgts(T);let hg,tq;
 tl.at(0,'cutin','컷인',async()=>{H.acting=true;K.ultDim(T,true,260);T.sfx('acx.ult.prep');T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:'cp.cut.tao.ult',name:T.skill.n,cls:'tao'})},{dur:620});
 tl.at(640,'pose','수인 1',()=>{T.phase('anticipation');H.rig('seal',120,'out');seal(T,H);hg=K.G(H);tq=K.G(t);ACX.focus(hg.c.x+hg.w*.5,hg.c.y,1.12,400,'io')});
 tl.at(800,'pose','수인 2',()=>{H.rig('gather',120,'out');seal(T,H)});
 tl.at(960,'pose','원 그리기(음)',()=>{T.phase('charge');H.rig('circle1',300,'io');T.sfx('acx.tao.bell');K.arcRing({x:hg.c.x,y:hg.c.y-hg.h*.1,r:hg.h*.45,sy:1,color:WHITE,ms:900,w:4,layer:'weapon',drawK:.6});swirl(()=>K.handF(H),{r:30,ms:600,color:WHITE,n:10,size:8})});
 tl.at(1260,'pose','원 그리기(양)',()=>{H.rig('circle2',300,'io');swirl(()=>K.handR(H),{r:30,ms:500,color:INK,n:10,size:8,dir:-1});ACX.ambient(0x9ab6ff,.3,400)});
 tl.at(1100,'fx','땅 위 태극 진법',()=>{T.sfx('acx.tao.array');const x=hg.foot.x+hg.w*.2,y=hg.foot.y;ACX.fb('ult.tao.06',{x,y,size:hg.h*2.3,sy:.32,ms:1100,layer:'ground'});K.img('tex.array.taiji.0',{x,y,size:hg.h*1.5,sy:.32,ms:1100,s0:.2,s1:1,spin:3,fadeAt:.85,layer:'ground',alpha:.9});
  if(!ACX.fb('circle.04',{x,y,size:hg.h*2.6,sy:.32,ms:1100,layer:'ground',tint:0xffe8a0}))K.arcRing({x,y,r:hg.h*1.05,sy:.32,color:GOLD,ms:1100,w:3,layer:'ground'});ACX.light({x,y,r:hg.h*1.2,sy:.35,color:0xbcd4ff,ms:1100,layer:'ground',alpha:.6})},{dur:1100});
 tl.at(1300,'charge','기운 소용돌이(대상 아래로)',()=>{T.sfx('acx.tao.qi');for(const a of all){const q=K.G(a);swirl(()=>({x:q.c.x,y:q.foot.y-q.h*.3}),{r:q.w*.9,ms:700,color:KI,n:18,size:12,sy:.4});P.burst({x:q.c.x,y:q.foot.y,n:10,tex:'wisp',color:WHITE,sp:[40,120],dir:-Math.PI/2,spread:.6,life:[500,800],size:[12,22],grav:-80})}},{dur:700});
 tl.at(1560,'fx','진법이 대상 발밑으로',()=>{ACX.focus((hg.c.x+tq.c.x)/2,tq.c.y,1.08,300,'io');for(const a of all){const q=K.G(a);K.img('tex.array.taiji.1',{x:q.c.x,y:q.foot.y,size:q.w*1.8,sy:.32,ms:640,s0:1.4,s1:.7,spin:6,fadeAt:.9,layer:'ground'});K.arcRing({x:q.c.x,y:q.foot.y,r:q.w*.9,sy:.32,color:GOLD,ms:640,w:4,layer:'ground'})}T.sfx('acx.tao.bell')},{dur:640});
 tl.at(2000,'pose','두 손 밀기',()=>{T.phase('release');H.rigSpring('push',{k:640,z:.4});T.sfx('cp.ki.push');const p=K.handF(H);ACX.ring({x:p.x+30,y:p.y,r:80,r0:10,color:WHITE,w:6,ms:260,sy:1.2});ACX.punch(.8,0,0)});
 tl.at(2100,'fx','태극 폭발',()=>{T.phase('impact');T.sfx('acx.tao.burst');T.sfx('acx.low.quake');K.ultDim(T,false,300);ACX.ambient(0,0,500);ACX.flash(WHITE,.5,180);
  for(const a of all){const q=K.G(a);const y=q.foot.y-q.h*.5;ACX.fb('ult.tao.09',{x:q.c.x,y,size:q.h*1.8,ms:760,layer:'impact',blend:'normal'});ACX.fb('ult.tao.08',{x:q.c.x,y,size:q.h*2,ms:700,layer:'frontP'});if(0)K.img('cp.fx.taiji.mark',{x:q.c.x,y,size:q.h*1.6,ms:700,s0:.3,s1:1.25,spin:4,fadeAt:.5,blend:'normal',alpha:.95});
   ACX.shock({x:q.c.x,y,r:q.h*1.5,amp:16,ms:520});ACX.ring({x:q.c.x,y,r:q.h*1.2,r0:q.h*.2,color:WHITE,w:8,ms:420});ACX.ring({x:q.c.x,y,r:q.h*1.0,r0:q.h*.1,color:INK,w:6,ms:460,blend:'normal'});
   P.burst({x:q.c.x,y,n:16,tex:'wisp',color:WHITE,sp:[200,500],life:[400,700],size:[14,28],spin:4});P.burst({x:q.c.x,y,n:16,tex:'wisp',blend:'normal',color:INK,alpha:.7,sp:[200,500],life:[400,700],size:[14,28],spin:-4});
   ACX.light({x:q.c.x,y,r:q.h*1.4,color:0xe8f0ff,ms:500})}});
 tl.hit(2100,T.res.hits,{strength:'ult',react:'knock',sfx:'cp.hit.ult',dark:.7},'태극 명중');
 tl.at(2500,'linger','고요한 잔향(꽃잎처럼 흩날리는 기운)',()=>{T.phase('aftermath');T.sfx('acx.tao.bell');for(const a of all){const q=K.G(a);P.burst({x:q.c.x,y:q.foot.y-q.h*.5,n:14,texs:['dot','wisp'],colors:[WHITE,KI],sp:[10,60],life:[900,1500],size:[5,10],jx:q.w*.6,jy:q.h*.4,grav:-25,wob:40,flick:1})}},{dur:800});
 tl.at(2600,'pose','기 거두기',()=>{T.phase('recovery');ACX.camReset(400);H.rig('seal',260,'io')});
 tl.at(3000,'pose','대기',()=>{H.rigSpring('idle',{k:160,z:.6})});tl.tail(3200)}});
})(window);
