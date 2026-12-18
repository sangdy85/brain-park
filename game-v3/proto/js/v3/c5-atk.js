/* 3-0-05 직업별 대표 기본 공격 모션 (2026-12-16, 사용자 검수 전 · 시험판 전용). ?c5=0 이면 이전 연출(v33b-fx·acx-sk-*)
   판정·피해·크리·타격 횟수·턴 규칙은 건드리지 않음: 결과는 엔진(T.res.hits)이 정하고, 여기서는 그 결과를 언제·어떻게 보여 줄지만 정한다.
   그림 = c5-art.js(공식 원화 + 3-0-04 걷기 프레임 + 채택한 중간 그림). 자세는 프레임을 차례로 바꿔 끼우고, 위치 이동은 보간(순간이동 없음).
   ?c5fx=0 : 이펙트(칼 궤적·스미어·충격 입자·빛) 끄고 몸·무기 움직임만 확인. 투사체(화살·장풍·마법탄)와 피해 숫자는 그대로.
   검사는 대표 공격(내려 베기) 1종만 새 모션 → 사용자 승인 뒤 올려 베기·찌르기로 확장(그 전엔 이 1종으로 고정). */
(function(g){'use strict';
if(/[?&]c5=0/.test(location.search))return;
const ACX=g.ACX,CP=g.CP;if(!ACX||!ACX.def||!g.C5_ART)return;const K=ACX.K,P=ACX.P,PIXI=g.PIXI;
/* 2026-12-16 B 트랙 전투 크기 조정 대응: 이펙트 크기를 영웅 키 비율로(기준 키 253px = 1280×720 기본 배치) */
const ZZ=a=>{try{return Math.max(.35,Math.min(1.6,K.G(a).h/253))}catch(e){return 1}};
const FX=!/[?&]c5fx=0/.test(location.search);
const C5=g.C5=g.C5||{};C5.fx=FX;C5.log=[];
const has=(cls,n)=>!!(g.CP_ART&&g.CP_ART[`cp.hero.${cls}.c5${n}`]);
/* 프레임 바꾸기: 리그가 꺼져 있으면 H.pose 가 그림 키를 바꾼다(heroPose: cp.hero.<직업>.c5<이름>) */
const F=(H,n)=>{if(has(H.cls,n)){H.pose('c5'+n);C5.log.push([Math.round(CP.clock.t),H.cls,n])}};
const W=ms=>CP.wait(ms);
/* 그림 안 좌표(캔버스 비율) → 화면 좌표: CP.geo 와 같은 계산 */
function artPt(H,u,v){const el=H.el,act=el.offsetParent;const fx=(act?act.offsetLeft:0)+el.offsetLeft+H.x,fy=(act?act.offsetTop:0)+el.offsetTop+H.y;const m=el._m;if(!m)return K.G(H).hand;
 const fx0=m.fx!=null?m.fx:m.b.cx,fy0=m.fy!=null?m.fy:m.b.y1;let lx=(u-fx0)*m.iw*H.sx,ly=(v-fy0)*m.ih*H.sy;if(CP.flipFor(H.key,H.facing))lx=-lx;return {x:fx+lx,y:fy+ly}}
const pt=(H,name,q)=>{const p=g.C5_ART.PT[`cp.hero.${H.cls}.c5${name}`];return p&&p[q]?artPt(H,p[q][0],p[q][1]):null};
/* 미리 불러오기: 첫 공격에서 그림이 늦게 떠 깜박이지 않게 */
C5.preload=()=>{const A=g.C5_ART.A;for(const k in A){const u=(CP.ART_BASE||'')+(g.CP_ART[k]&&g.CP_ART[k].f||A[k].f);try{if(PIXI&&PIXI.Assets&&ACX.texCache&&!ACX.texCache.has(u))ACX.texCache.set(u,PIXI.Assets.load(u).catch(()=>null))}catch(e){}const im=new Image();im.src=A[k].f.replace('../','../');}};
try{C5.preload()}catch(e){}
/* 접근·복귀 = 3-0-04 걷기 프레임(8장)을 이동 거리에 맞춰 넘김. 보폭은 걷기의 STRIDE 배(달리기처럼 넓게) */
const STRIDE=1.7,SPEED=2.6;   // SPEED: 초당 키(h)의 몇 배를 이동
async function travel(T,H,to,tag,o){o=o||{};const hg=K.G(H);const dist=Math.hypot(to.dx,to.dy);const cyc=(g.C4_WALK&&g.C4_WALK[H.cls+'.walkR'])||{cyc:190,figH:417};
 const cycPx=cyc.cyc/cyc.figH*hg.h*STRIDE;const ms=o.ms||Math.max(240,Math.min(900,dist/(SPEED*hg.h)*1000));const x0=H.x,y0=H.y;const st={k:0};let last=-1,lastStep=-1,dustT=0;
 H.acting=true;await CP.tween(st,{k:1},ms,o.ease||'lin',{onK:k=>{H.x=x0+to.dx*k;H.y=y0+to.dy*k;const d=dist*k;const fi=Math.floor(d/cycPx*8)%8;if(fi!==last){last=fi;F(H,tag+(fi+1))}
   const step=Math.floor(d/cycPx*2);if(step!==lastStep){lastStep=step;if(step>0)T.sfx('acx.move.step')}
   if(FX&&CP.clock.t-dustT>110){dustT=CP.clock.t;const q=K.G(H);K.dust(q.foot.x,q.foot.y,{n:1,dir:to.dx>0?-2.7:-.4,spread:.6})}}});return ms}
/* ================= 검사: 대기 → 달려가기 → 준비 → 가속 → 타격 → 후속 → 회수 → 걸어서 복귀 ================= */
const trail=(H,ms,o)=>{if(!FX)return;const tr=ACX.weaponTrail(()=>K.tip(H),Object.assign({color:0xcfeaff,w:26,life:110},o||{}));W(ms).then(()=>tr.stop())};
function smear(H,o){if(!FX)return;const g0=K.G(H);const cx=g0.c.x+g0.w*(o.fwd==null?.3:o.fwd),cy=g0.foot.y-g0.h*(o.up==null?.58:o.up);return ACX.slashArc({x:cx,y:cy,r:g0.h*(o.r||.6),a0:o.a0,a1:o.a1,sy:o.sy||.75,rot:o.rot||0,ms:o.ms||220,w:o.w||22,color:o.color||0xbfe4ff})}
ACX.def('sword_slash',{tier:'sub',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);T.v33bSwing='down';
 const to=K.meleeTo(T,t);const hg=K.G(H);const dist=Math.hypot(to.dx,to.dy);const mv=Math.max(240,Math.min(900,dist/(SPEED*hg.h)*1000));
 /* 3-0-07 재제작(사용자 16:21 반려): 대기 → 달리기 시작 → 달리기 → 감속 → 들어 올림 → 공격 준비 → 베기 → 후속 → 회수 → 복귀. 달리는 동안 칼은 낮게(머리 위로 들지 않음) */
 const ST=has('sword','start')?110:0,DC=has('sword','decel')?100:0,LF=has('sword','lift')?80:0;let A=ST+mv+DC+LF+10;
 if(ST)tl.at(0,'pose','달리기 시작(체중 앞으로)',()=>{T.phase('approach');H.acting=true;F(H,'start');const s0=H.x;CP.tween(H,{x:s0+to.dx*.04},ST,'in')});
 tl.at(ST,'move','접근(달리기 프레임)',async()=>{T.phase('approach');F(H,'run1');await travel(T,H,{dx:to.dx*(ST?.96:1)-(DC?to.dx*.05:0),dy:to.dy},'run',{ms:mv})},{dur:mv});
 if(DC)tl.at(ST+mv,'pose','감속(앞발 제동·망토 관성)',()=>{F(H,'decel');CP.tween(H,{x:H.x+to.dx*.05},DC,'out')});
 if(LF)tl.at(ST+mv+DC,'pose','칼 들어 올림(공격 준비로)',()=>{F(H,'lift')});
 tl.at(A,'pose','공격 준비(칼 들어 올림)',()=>{T.phase('anticipation');F(H,'windup');T.sfx('acx.sword.grip')});
 tl.at(A+(wk?120:150),'weapon','가속(내려 휘두름)',()=>{T.phase('release');F(H,'accel');T.sfx('cp.whoosh.m');trail(H,160);smear(H,{a0:-2.0,a1:.2,r:.62,ms:150,w:wk?14:22})});
 tl.at(A+(wk?170:205),'weapon','타격 프레임',()=>{F(H,'strike');T.sfx('acx.sword.slice');if(FX){smear(H,{a0:-.6,a1:.75,r:.62,ms:160,w:wk?14:24});const q=K.G(t);ACX.fb('slash.03',{x:q.c.x-q.w*.1,y:q.foot.y-q.h*.55,size:q.h*(wk?1.2:1.6),rot:.5,ms:220,layer:'impact'})}});
 tl.hit(A+(wk?185:225),T.res.hits,{strength:wk?'light':'normal',hs:wk?30:50,fx:FX?(q)=>K.impact(q.c.x-q.w*.05,q.foot.y-q.h*.5,{size:q.h*.45,color:0xd6f0ff,dir:.6,spread:1.6}):null},'내려 베기 명중');
 tl.at(A+(wk?300:360),'pose','후속 동작(칼끝 아래)',()=>{T.phase('hit_reaction');F(H,'follow')});
 tl.at(A+(wk?470:540),'pose','회수(자세 되돌림)',()=>{T.phase('recovery');F(H,'ready')});
 const B=A+(wk?600:680);
 tl.at(B,'move','복귀(걷기 프레임)',async()=>{T.phase('return');const back={dx:-H.x,dy:-H.y};F(H,'back1');await travel(T,H,back,'back',{ms:mv});H.x=H.y=0;F(H,'ready')},{dur:mv});
 tl.at(B+mv+30,'pose','원위치 대기',()=>{H.pose('idle')});
 tl.tail(B+mv+120)}});
/* ================= 궁수: 대기 → 활 들기 → 화살 메기기 → 당김(만작) → 조준 유지 → 발사(화살 분리) → 비행·적중 → 후속 → 대기 ================= */
const GRN=0x9fe870;
const arrowHead=(H,len)=>c=>{const t=ACX.artTex('cp.prop.arrow');if(t){const s=new PIXI.Sprite(t);s.anchor.set(.55,.5);s.scale.set(K.G(H).h*len/t.width);c.addChild(s)}};
ACX.def('archer_shot',{tier:'sub',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);const draw=wk?220:290;const D0=260;let from;
 tl.at(0,'pose','활 들기',()=>{H.acting=true;T.phase('anticipation');F(H,'raise');T.sfx('cp.bow.creak')});
 tl.at(120,'pose','화살 메기기',()=>{F(H,'nock')});
 tl.at(260,'pose','당김(만작)',()=>{F(H,'full');T.sfx('acx.bow.stretch')});
 tl.at(D0+draw,'proj','발사',async()=>{T.phase('release');from=pt(H,'full','nock')||K.handF(H);const tip=pt(H,'full','tip');F(H,'release');T.sfx('acx.bow.release');T.sfx('acx.arrow.zip');
  const q=K.G(t);const to={x:q.c.x-q.w*.1,y:q.foot.y-q.h*.5};const st=tip?{x:tip.x-(tip.x-from.x)*.45,y:tip.y-(tip.y-from.y)*.45}:from;   // 화살 몸통 가운데에서 출발(그림 속 화살과 같은 자리)
  await K.proj({from:st,to,ms:wk?220:200,ease:'in',head:arrowHead(H,.42),color:GRN,w:FX?10:0,trailMs:FX?120:0})},{dur:200});
 tl.hit(D0+draw+(wk?220:200),T.res.hits,{strength:'light',hs:36,fx:FX?(q)=>{const x=q.c.x-q.w*.1,y=q.foot.y-q.h*.5;K.impact(x,y,{size:q.h*.35,color:GRN,dir:Math.PI,spread:1.4,n:10})}:null},'화살 명중');
 tl.at(D0+draw+260,'pose','후속(시위 복원)',()=>{T.phase('recovery');F(H,'follow')});
 tl.at(D0+draw+460,'pose','대기',()=>{H.pose('idle')});tl.tail(D0+draw+560)}});
/* 2026-12-18 17:02 사용자 "주스킬 화살 3번쏘기는 기본 공격을 좀 더 빠르게 3번 — 기본 공격 모션을 1.3배속으로 3번" (사용자 검수 전)
   주 스킬 '연속 활 3번 쏘기' = 위 기본 공격 5컷(활 들기→화살 메기기→당김→놓기→쏜 뒤 자세)을 시간 ÷1.3 으로 3번 반복. 화살은 매번 '놓기' 순간 1발.
   판정·피해·타격 수·MP는 엔진(T.res.hits) 그대로, 여기서는 보여 주는 시점만. 이전 연출(c7 빠르게 당기기)은 ?tri=0 */
if(!/[?&]tri=0/.test(location.search))ACX.def('archer_triple',{tier:'main',build(T,tl){const H=T.hero;const hs=T.res.hits.slice().sort((a,b)=>(a.shot||0)-(b.shot||0));const n=Math.max(1,hs.length);
 /* 12-18 20:22 사용자 "세번 쏘는건 속도 1.5배 빠르게": 1.3배속 × 1.5 = 1.95배속. 되돌리려면 TRI_SPD=1.3. 2.5배속 시험(20:40) 뒤 1.95로 되돌림: 20:28 "지금속도에서 더빠르게"는 1.5배 기준(지금 속도)에 대한 답 */const TRI_SPD=1.95;const r=v=>Math.round(v/TRI_SPD);const NK=r(120),FU=r(260),RE=r(260+290),FLY=r(200),FO=r(260+290+260),CYC=r(260+290+460);
 for(let i=0;i<n;i++){const a=i*CYC,h=hs[i],last=i===n-1;const tg=h&&T.mon(h.uid)||T.primary;
  tl.at(a,'pose',`${i+1}번째 활 들기`,()=>{H.acting=true;T.phase('anticipation');F(H,'raise');T.sfx('cp.bow.creak')});
  tl.at(a+NK,'pose',`${i+1}번째 화살 메기기`,()=>{F(H,'nock')});
  tl.at(a+FU,'pose',`${i+1}번째 당김(만작)`,()=>{F(H,'full');T.sfx('acx.bow.stretch')});
  tl.at(a+RE,'proj',`${i+1}번째 발사`,async()=>{T.phase('release');const from=pt(H,'full','nock')||K.handF(H);const tip=pt(H,'full','tip');F(H,'release');T.sfx('acx.bow.release');T.sfx('acx.arrow.zip');
   const q=K.G(tg);const to={x:q.c.x-q.w*.1,y:q.foot.y-q.h*.5};const st=tip?{x:tip.x-(tip.x-from.x)*.45,y:tip.y-(tip.y-from.y)*.45}:from;
   await K.proj({from:st,to,ms:FLY,ease:'in',head:arrowHead(H,.42),color:GRN,w:FX?10:0,trailMs:FX?120:0})},{dur:FLY});
  if(h)tl.hit(a+RE+FLY,[h],{strength:last?'normal':'light',hs:last?52:32,fx:FX?(q)=>{const x=q.c.x-q.w*.1,y=q.foot.y-q.h*.5;K.impact(x,y,{size:q.h*(last?.45:.35),color:GRN,dir:Math.PI,spread:1.4,n:last?14:10})}:null},`${i+1}번째 화살`);
  tl.at(a+FO,'pose',`${i+1}번째 쏜 뒤 자세`,()=>{if(last)T.phase('recovery');F(H,'follow')});}
 tl.at(n*CYC,'pose','대기',()=>{H.pose('idle')});tl.tail(n*CYC+r(100))}});
/* ================= 도사(기공파): 대기 → 기 모으기(빈손을 허리로) → 손바닥 밀기·장풍 → 도달 → 회수 ================= 부채는 원화대로 오른손에 계속 쥠 */
const KI=0x7ff6ff;
const qiHead=s=>c=>{const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=KI;gl.scale.set(s*1.8/64,s*1.3/64);c.addChild(gl);const tx=K.tex&&K.tex('tex.spirit.qi.0')||ACX.artTex('cp.fx.ki.blast');if(tx){const sp=new PIXI.Sprite(tx);sp.anchor.set(.5);sp.blendMode='add';sp.tint=KI;sp.scale.set(s*1.3/Math.max(tx.width,tx.height));c.addChild(sp)}};
ACX.def('tao_ki',{tier:'sub',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);let tq;
 tl.at(0,'pose','기 모으기(빈손을 허리로)',()=>{H.acting=true;T.phase('anticipation');F(H,'gather');T.sfx('cp.ki.gather');if(FX){const p=K.handF(H);ACX.light({x:p.x,y:p.y,r:30*ZZ(H),color:KI,ms:260,s0:.2,s1:1})}});
 tl.at(wk?200:260,'proj','손바닥 밀기·장풍',async()=>{T.phase('release');F(H,'palm');T.sfx('cp.ki.push');tq=K.G(t);const p=K.handF(H);if(FX)ACX.ring({x:p.x,y:p.y,r:34*ZZ(H),r0:8*ZZ(H),color:KI,w:4,ms:200,sy:1.2});
  await K.proj({from:p,to:{x:tq.c.x,y:tq.foot.y-tq.h*.5},ms:260,ease:'out',head:qiHead(K.G(H).h*(wk?.16:.22)),color:KI,w:FX?16:0,trailMs:FX?140:0})},{dur:260});
 tl.hit((wk?200:260)+260,T.res.hits,{strength:'light',fx:FX?(q)=>{const y=q.foot.y-q.h*.5;K.impact(q.c.x,y,{size:q.h*.4,color:KI,texs:['dot','spark']})}:null},'장풍 명중');
 tl.at((wk?200:260)+400,'pose','회수',()=>{T.phase('recovery');F(H,'ready')});tl.at((wk?200:260)+560,'pose','대기',()=>{H.pose('idle')});tl.tail((wk?200:260)+640)}});
/* ================= 마법사(매직 미사일): 대기 → 지팡이 들어 마력 집중(수정 빛) → 앞으로 찔러 시전(수정에서 발사) → 도달 → 회수 ================= */
const VIO=0xb69cff;
const arcHead=s=>c=>{const gl=new PIXI.Sprite(ACX.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=VIO;gl.scale.set(s*2.2/64);c.addChild(gl);const core=new PIXI.Sprite(ACX.glowTex());core.anchor.set(.5);core.blendMode='add';core.tint=0xfff2c0;core.scale.set(s*.6/64);c.addChild(core)};
ACX.def('mage_missile',{tier:'sub',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);let tg;const ch=wk?220:300;
 tl.at(0,'pose','지팡이 들기·마력 집중',()=>{H.acting=true;T.phase('anticipation');F(H,'windup');T.sfx('cp.mage.spark');if(FX){const p=K.tip(H);ACX.light({x:p.x,y:p.y,r:44*ZZ(H),color:VIO,ms:ch,s0:.2,s1:1.2});P.converge({x:p.x,y:p.y,n:10,tex:'star',color:VIO,r0:20*ZZ(H),r:60*ZZ(H),ms:ch*.8,size:[6*ZZ(H),10*ZZ(H)]})}});
 tl.at(ch,'proj','찔러 시전·마법탄 발사',async()=>{T.phase('release');F(H,'strike');T.sfx('cp.mage.missile');tg=K.G(t);const p=K.tip(H);T.phase('travel');
  await K.proj({from:p,to:{x:tg.c.x,y:tg.foot.y-tg.h*.55},ms:300,arc:-tg.h*.4,ease:'in',head:arcHead((wk?20:28)*ZZ(H)),color:VIO,w:FX?14*ZZ(H):0,trailMs:FX?180:0})},{dur:300});
 tl.hit(ch+300,T.res.hits,{strength:'light',fx:FX?(q)=>{const y=q.foot.y-q.h*.55;K.impact(q.c.x,y,{size:q.h*.4,color:VIO,texs:['star','spark']})}:null},'마법탄 명중');
 tl.at(ch+380,'pose','후속',()=>{T.phase('recovery');F(H,'follow')});tl.at(ch+560,'pose','대기',()=>{H.pose('idle')});tl.tail(ch+640)}});
})(self);
