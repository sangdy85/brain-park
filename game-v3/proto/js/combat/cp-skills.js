/* D-22~D-26 · D-31 스킬별 전용 연출 (실제 RPG2 스킬 16종) + 초필살기(lab 시험 규칙, 엔진 미연결 → Skill Studio 전용 미리 보기)
   각 함수는 엔진이 이미 정한 결과 res(hits·status·outcome)를 받아 보여 주기만 한다.
   T.hero / T.mon(uid) / T.primary : 행동 주체, T.res : 실제 결과, T.ctx.ledger : 피해 숫자 한 번만 표시 */
(function(g){
'use strict';
const CP=g.CP;const {FX,P,EASE}=CP;const W=CP.wait;
const rad=d=>d*Math.PI/180;
const C={sword:'#d6f0ff',gold:'#ffd36b',fire:'#ff8a2b',ember:'#ffcf5a',ice:'#a8e6ff',ki:'#7ff6ff',lotus:'#ff9ad5',violet:'#c7a4ff',green:'#b8ff8c',earth:'#ffb347',azure:'#58c8ff',white:'#ffffff'};
/* ---------- 공통 도우미 ---------- */
const G=a=>CP.geo(a);
const uniq=hs=>[...new Set(hs.map(h=>h.uid))];
function tgts(T){const u=uniq(T.res.hits);return u.length?u.map(T.mon).filter(Boolean):[T.primary]}
/* 근접: 대상 몬스터의 실제 충돌 영역 앞까지 (중심이 겹치지 않게) */
async function approach(T,ms,pose,o){o=o||{};const H=T.hero,t=T.primary;const hg=G(H),tg=G(t);const overlap=o.overlap==null?.14:o.overlap;
 const destX=tg.box.x0+tg.w*overlap-hg.w*.5-(o.gap||0),dx=destX-hg.foot.x,dy=tg.foot.y-hg.foot.y+2;
 H.el.style.zIndex=(parseInt(t.el.style.zIndex)||80)+1;H.acting=true;H.pose(pose||'dash');T.phase('approach');
 if(o.lean!==false)CP.tween(H,{rot:4},ms*.5,'out');await CP.tween(H,{x:H.x+dx,y:H.y+dy},ms,o.ease||'io');H.rot=0}
async function goBack(T,ms,pose){const H=T.hero;T.phase('return');H.pose(pose||'dash');H.facing='left';await CP.tween(H,{x:0,y:0},ms||260,'io');H.facing='right';H.el.style.zIndex=H.el._z0||86;/* 2026-12-15: 배치 때 정한 발 깊이로 복귀 */H.pose('idle')}
/* 한 묶음 명중: 숫자·피격 반응·충돌 효과를 같은 순간에 */
function strike(T,hs,o){o=o||{};const L=T.L;let crit=false;
 for(const h of hs){const a=T.mon(h.uid);if(!a)continue;const g=G(a);crit=crit||h.crit;
  T.ctx.ledger.show(h,{strength:o.strength});CP.react(T,a,h,{strength:o.strength});
  if(!h.miss&&o.fx)o.fx(g,h)}
 T.sfx(crit?'cp.hit.crit':o.sfx||'cp.hit.normal');if(crit){T.sfx('crit')}
 return crit}
/* 투사체: 시작점 → 대상 (호, 회전, 꼬리) */
function proj(T,o){const L=T.L;return new Promise(res=>{const s={k:0};const dx=o.to.x-o.from.x,dy=o.to.y-o.from.y;let px=o.from.x,py=o.from.y;
 const item=L.add({ms:o.ms,draw(c,k){const e=(o.ease||EASE.lin)(k);let x=o.from.x+dx*e,y=o.from.y+dy*e-(o.arc||0)*Math.sin(Math.PI*e);if(o.wave)y+=Math.sin(e*Math.PI*o.wave.n)*o.wave.a*(1-e);
  const A0=(o.key&&CP.ART&&CP.ART[o.key]&&CP.ART[o.key].ang)||0;const ang=o.rotate===false?0:Math.atan2(y-py,x-px)-A0;if(o.trail&&CP.clock.dt>0)P.trail(L,Object.assign({x,y},o.trail));
  if(o.draw)o.draw(c,x,y,ang,k);else{const im=o.key&&CP.img?CP.img(o.key):null;c.globalCompositeOperation=o.normal?'source-over':'lighter';c.translate(x,y);c.rotate(ang+(o.rot||0)+(o.spin||0)*k);
   if(im){const w=o.size,h=w*im.naturalHeight/im.naturalWidth;c.drawImage(im,-w*.6,-h/2,w,h)}else{const gr=c.createRadialGradient(0,0,0,0,0,o.size/2);gr.addColorStop(0,'#fff');gr.addColorStop(.4,o.color||'#fff');gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.beginPath();c.arc(0,0,o.size/2,0,6.3);c.fill()}}
  px=x;py=y}});CP.wait(o.ms).then(res)})}
CP.proj=proj;
function glowAt(T,x,y,color,r,ms,o){return FX.glow(T.L,Object.assign({x,y,color,r,ms},o||{}))}
/* 실패(불발): 기운이 모였다가 흩어짐. 대상 반응 없음 */
async function fizzle(T,pose,color){const H=T.hero;H.acting=true;H.pose(pose);T.phase('anticipation');const g=G(H);
 P.converge(T.L,{x:g.hand.x,y:g.hand.y,color,n:14,r:60,ms:320});T.sfx('cp.ki.gather');await W(340);
 T.phase('release');P.burst(T.L,{x:g.hand.x,y:g.hand.y,color:'rgba(160,160,170,.6)',shape:'smoke',add:false,n:10,sp0:20,sp1:70,s0:10,s1:20,l1:700,grav:-40});T.sfx('cp.fizzle');
 CP.label(T,H,'불발…','miss');await CP.tween(H,{y:-4,rot:-3},120,'out');await CP.tween(H,{y:0,rot:0},220,'out');T.phase('recovery');await W(160);H.pose('idle')}
/* 약한 공격(미니게임 실패 25%): 스킬 원래 동작의 짧은 형태, 이펙트 60%, 컷인·충전 없음 */
CP.isWeak=T=>T.res.outcome==='weak';

/* ===================== 검사 ===================== */
const SW={};
/* 보조: 기본 검 베기 — 짧은 돌진 + 가로 베기 1회 */
SW.sword_slash=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);T.phase('anticipation');H.acting=true;H.pose('windup');T.sfx('cp.sword.draw');await W(110);
 await approach(T,170,'dash');T.phase('release');H.pose('slashH');T.sfx('cp.whoosh.s');
 const hg=G(H);FX.arc(T.L,{x:hg.c.x+hg.w*.15,y:hg.c.y,r:hg.h*.62,sy:.42,a0:rad(-200),a1:rad(25),w:wk?9:15,color:C.sword,ms:230});
 await W(70);T.phase('impact');strike(T,T.res.hits,{strength:wk?'light':'light',sfx:'cp.hit.light',fx:g=>{FX.sprite(T.L,{key:'cp.fx.impact.star',x:g.hit.x,y:g.hit.y,size:g.h*.6,ms:220})}});T.hitstop(30);
 T.phase('hit_reaction');await W(160);T.phase('recovery');H.pose('idle');await goBack(T,200)};
/* 주력: 연속 베기(X자) — 대각 베기 두 번이 X 를 그림, 피해는 한 번(실제 판정) */
SW.sword_x=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);T.phase('anticipation');H.acting=true;H.pose('raise');T.sfx('cp.sword.draw');await W(140);
 await approach(T,200,'dash');let hg=G(H),tg=G(t);
 T.phase('release');H.pose('diag');T.sfx('cp.whoosh.m');FX.line(T.L,{x0:tg.hit.x-tg.w*.55,y0:tg.hit.y-tg.h*.45,x1:tg.hit.x+tg.w*.55,y1:tg.hit.y+tg.h*.35,w:wk?7:12,color:C.sword,ms:420,growK:.3,holdK:.55});
 CP.react(T,t,null,{strength:'light'});T.hitstop(40);await W(150);
 H.pose('slashUp');T.sfx('cp.sword.cross');FX.line(T.L,{x0:tg.hit.x-tg.w*.55,y0:tg.hit.y+tg.h*.35,x1:tg.hit.x+tg.w*.55,y1:tg.hit.y-tg.h*.45,w:wk?7:12,color:C.sword,ms:420,growK:.3,holdK:.55});
 await W(70);T.phase('impact');FX.sprite(T.L,{key:'cp.fx.slash.x',x:tg.hit.x,y:tg.hit.y,size:tg.h*1.15,ms:520,s0:.8,s1:1.15});
 strike(T,T.res.hits,{strength:wk?'light':'normal',fx:g=>{P.burst(T.L,{x:g.hit.x,y:g.hit.y,n:14,color:C.sword,shape:'streak',sp0:160,sp1:380,l1:320})}});T.hitstop(wk?30:60);
 T.phase('hit_reaction');await W(260);T.phase('recovery');H.pose('idle');await goBack(T,230)};
/* 강화: 대지 가르기 — 제자리 도약 → 검을 땅에 꽂음 → 균열이 적에게 달려가 바위 분출 (분할형 광역) */
SW.sword_earth=async T=>{const H=T.hero;const wk=CP.isWeak(T);const all=tgts(T);H.acting=true;
 if(!wk){T.phase('charge');H.pose('charge');const hg=G(H);FX.sprite(T.L,{key:'cp.fx.aura.gold',x:hg.c.x,y:hg.foot.y-hg.h*.5,size:hg.h*1.5,ms:560,s0:.7,s1:1.05,ay:.5});P.converge(T.L,{x:hg.c.x,y:hg.c.y,color:C.earth,n:26,r:hg.h*.9,ms:480});T.sfx('cp.charge');await W(480)}
 T.phase('anticipation');H.pose('raise');T.sfx('cp.whoosh.m');await CP.tween(H,{y:-G(H).h*.35},170,'out');
 T.phase('release');H.pose('smash');await CP.tween(H,{y:0},110,'in');let hg=G(H);T.sfx('cp.sword.smash');T.shake(wk?4:9,300);T.hitstop(wk?40:70);
 FX.ring(T.L,{x:hg.foot.x+hg.w*.35,y:hg.foot.y,r:hg.h*.9,sy:.25,color:C.earth,w:10,ms:420});P.burst(T.L,{x:hg.foot.x+hg.w*.35,y:hg.foot.y,n:16,color:'#a7835a',shape:'rock',add:false,dir:-Math.PI/2,spread:1.1,sp0:160,sp1:360,grav:900,s0:5,s1:10,l1:700});
 T.phase('travel');T.sfx('cp.sword.crack');const x0=hg.foot.x+hg.w*.4;
 await Promise.all(all.map(async(a,i)=>{const tg=G(a);FX.zig(T.L,{x0,y0:hg.foot.y,x1:tg.foot.x,y1:tg.foot.y,n:10,jy:6,jx:6,color:C.earth,w:wk?5:9,ms:620,growK:.45,back:true});await W(280+i*40);
  FX.sprite(T.L,{key:'cp.fx.earth.rocks',x:tg.foot.x,y:tg.foot.y,size:tg.h*1.2,ms:460,ay:.85,s0:.5,s1:1.05,normal:false});
  P.burst(T.L,{x:tg.foot.x,y:tg.foot.y,n:12,color:'#9a7a52',shape:'rock',add:false,dir:-Math.PI/2,spread:.7,sp0:200,sp1:420,grav:1000,s0:5,s1:12,l1:800})}));
 T.phase('impact');strike(T,T.res.hits,{strength:wk?'light':'heavy',sfx:'cp.hit.heavy',fx:g=>{FX.glow(T.L,{x:g.foot.x,y:g.foot.y-g.h*.2,r:g.h*.6,color:C.earth,ms:380})}});T.hitstop(wk?30:90);
 T.phase('aftermath');P.burst(T.L,{x:x0+(G(all[all.length-1]).foot.x-x0)/2,y:hg.foot.y,n:20,color:'rgba(150,120,90,.45)',shape:'smoke',add:false,jx:120,sp0:10,sp1:60,s0:14,s1:30,l0:500,l1:1100,grav:-30});
 await W(380);T.phase('recovery');H.pose('idle')};
/* 필살기: 섬광검 — 컷인 → 낮은 발도 자세 → 기 집결 → 사라졌다가 대상 뒤에 나타남 → 정적 → 일섬 폭발 → 복귀 */
SW.sword_flash=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);H.acting=true;
 if(wk)return SW.sword_slash(T);
 T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:'cp.cut.sword.ult',name:T.skill.n,cls:'sword'});
 T.phase('anticipation');H.pose('iai');T.sfx('cp.sword.draw');let hg=G(H);const dim=FX.screen(T.L,{color:'#0a1630',alpha:.45,ms:1e9,hold:true});
 T.phase('charge');P.converge(T.L,{x:hg.hand.x,y:hg.hand.y,color:C.sword,n:34,r:hg.h*1.1,ms:520});FX.glow(T.L,{x:hg.hand.x,y:hg.hand.y,color:'#9fd8ff',r:hg.h*.5,ms:640,s0:.2,s1:1});T.sfx('cp.charge');await W(560);
 FX.sprite(T.L,{key:'cp.fx.slash.flash',x:hg.hand.x,y:hg.hand.y,size:hg.h*.6,ms:200,s0:.3,s1:1});await W(90);
 T.phase('approach');const tg=G(t);T.sfx('cp.sword.vanish');
 const fromX=hg.c.x,fromY=hg.c.y;const behindX=tg.box.x1+hg.w*.55-hg.foot.x,dy=tg.foot.y-hg.foot.y;
 for(let i=0;i<4;i++)FX.sprite(T.L,{key:H.key&&CP.ART&&CP.ART[H.key]?H.key:null,x:fromX+(behindX*i/4),y:fromY+dy*i/4,size:hg.h*1.05,ms:380,s0:1,s1:1,op:.35-i*.06,normal:true});
 H.alpha=0;await W(60);H.x+=behindX;H.y+=dy;H.el.style.zIndex=(parseInt(t.el.style.zIndex)||80)+1;
 FX.line(T.L,{x0:fromX-hg.w*.2,y0:tg.hit.y,x1:tg.box.x1+hg.w*.9,y1:tg.hit.y,w:16,color:'#fff3c4',ms:520,growK:.18,holdK:.55,blur:12});T.sfx('cp.sword.flash');
 H.pose('flashEnd');H.facing='right';H.alpha=1;T.phase('release');await W(380);   // 정적: 아직 아무 일도 없는 듯
 T.phase('impact');dim.kill=1;FX.screen(T.L,{color:'#fff',alpha:.75,ms:160});FX.sprite(T.L,{key:'cp.fx.slash.flash',x:tg.hit.x,y:tg.hit.y,size:tg.h*2.4,ms:520,s0:.6,s1:1.2});
 FX.sprite(T.L,{key:'cp.fx.crit.burst',x:tg.hit.x,y:tg.hit.y,size:tg.h*1.4,ms:520});T.sfx('cp.hit.ult');
 strike(T,T.res.hits,{strength:'ult',sfx:'cp.hit.heavy',fx:g=>{P.burst(T.L,{x:g.hit.x,y:g.hit.y,n:30,color:'#fff2b8',shape:'streak',dir:0,spread:.5,sp0:300,sp1:700,l1:420})}});
 T.hitstop(130);T.shake(12,380);CP.camTo({z:1.06,x:-(tg.hit.x-T.L.W/2)*.06},180);
 T.phase('hit_reaction');await W(420);T.phase('aftermath');P.burst(T.L,{x:tg.hit.x,y:tg.hit.y,n:16,color:'#ffe9a8',s0:2,s1:5,sp0:30,sp1:90,l0:500,l1:900,grav:-40});
 T.phase('recovery');T.sfx('cp.sword.shing');await W(260);CP.camTo({z:1},220);
 H.facing='left';await goBack(T,300);T.sfx('cp.ult.finish')};

/* ===================== 마법사 ===================== */
const MG={};
/* 보조: 매직 미사일 — 손가락 튕김, 유도탄 곡선 */
MG.mage_missile=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);H.acting=true;T.phase('anticipation');H.pose('flick');let hg=G(H);
 FX.glow(T.L,{x:hg.hand.x,y:hg.hand.y,color:C.violet,r:hg.h*.22,ms:260});T.sfx('cp.mage.spark');await W(150);
 T.phase('release');T.sfx('cp.mage.missile');const tg=G(t);T.phase('travel');
 await proj(T,{from:hg.hand,to:tg.hit,ms:300,arc:-hg.h*.35,wave:{n:2,a:hg.h*.08},key:'cp.fx.magic.missile',size:hg.h*(wk?.35:.5),trail:{color:C.violet,core:'#fff',s0:2,s1:5,life:300}});
 T.phase('impact');strike(T,T.res.hits,{strength:'light',sfx:'cp.hit.light',fx:g=>{FX.sprite(T.L,{key:'cp.fx.impact.star',x:g.hit.x,y:g.hit.y,size:g.h*.55,ms:240});P.burst(T.L,{x:g.hit.x,y:g.hit.y,n:10,color:C.violet,sp0:60,sp1:200,l1:300})}});T.hitstop(25);
 T.phase('recovery');await W(200);H.pose('idle')};
/* 주력: 파이어볼 — 손바닥 위 화염구가 커짐 → 던짐 → 폭발 (광역이면 폭풍이 다른 대상에 퍼짐) */
MG.mage_fireball=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);const all=tgts(T);H.acting=true;T.phase('anticipation');H.pose('palmFire');let hg=G(H);
 const orb={x:hg.hand.x,y:hg.hand.y-hg.h*.1};T.sfx('cp.fire.ignite');
 const grow=FX.sprite(T.L,{key:'cp.fx.fire.ball',x:orb.x,y:orb.y,size:hg.h*.42,ms:420,s0:.1,s1:1,alpha:1});P.converge(T.L,{x:orb.x,y:orb.y,color:C.fire,n:16,r:hg.h*.5,ms:380});await W(400);
 T.phase('release');H.pose('throw');T.sfx('cp.fire.throw');const main=all.indexOf(t)>=0?t:all[0];const tg=G(main);T.phase('travel');
 await proj(T,{from:{x:orb.x,y:orb.y},to:tg.hit,ms:360,arc:hg.h*.25,key:'cp.fx.fire.ball',size:hg.h*(wk?.35:.48),rotate:true,rot:Math.PI,trail:{color:C.fire,core:'#fff3a0',s0:4,s1:10,life:340}});
 T.phase('impact');T.sfx('cp.fire.boom');FX.sprite(T.L,{key:'cp.fx.fire.burst',x:tg.hit.x,y:tg.hit.y,size:tg.h*(wk?.9:1.35),ms:480});P.burst(T.L,{x:tg.hit.x,y:tg.hit.y,n:22,color:C.fire,core:'#fff1a0',sp0:120,sp1:340,l1:520});
 const mh=T.res.hits.filter(h=>h.uid===main.id),oh=T.res.hits.filter(h=>h.uid!==main.id);strike(T,mh,{strength:wk?'light':'normal',sfx:'cp.hit.normal'});T.hitstop(wk?25:55);T.shake(wk?2:5,220);
 if(oh.length){FX.ring(T.L,{x:tg.hit.x,y:tg.foot.y,r:T.L.W*.25,sy:.3,color:C.fire,w:9,ms:420});await W(130);T.phase('hit_reaction');
  for(const h of oh){const g=G(T.mon(h.uid));FX.sprite(T.L,{key:'cp.fx.fire.burst',x:g.hit.x,y:g.hit.y,size:g.h*.7,ms:380})}strike(T,oh,{strength:'light',sfx:'cp.hit.light'})}
 T.phase('aftermath');all.forEach(a=>{const g=G(a);P.rise(T.L,{x:g.c.x,y:g.foot.y-g.h*.2,w:g.w*.6,color:C.ember,n:6,s0:2,s1:4,life:700})});T.sfx('cp.fire.crackle');
 await W(300);T.phase('recovery');H.pose('idle')};
/* 강화: 강화 파이어볼 — 발밑 화염 마법진 + 지팡이 위 큰 화염구(1.5배) + 불꽃 고리 → 느리고 무거운 비행 → 큰 폭발 + 불기둥 + 잔불 */
MG.mage_bigfire=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);const all=tgts(T);H.acting=true;let hg=G(H);
 if(wk)return MG.mage_fireball(T);
 T.phase('charge');H.pose('bigCharge');FX.circle(T.L,{key:'cp.fx.magic.circleFire',x:hg.foot.x,y:hg.foot.y,size:hg.h*1.5,ms:1300,back:true,s0:.2,s1:1,spin:2});T.sfx('cp.mage.circle');
 const orb={x:hg.c.x+hg.w*.05,y:hg.foot.y-hg.h*1.18};FX.sprite(T.L,{key:'cp.fx.fire.ball',x:orb.x,y:orb.y,size:hg.h*.72,ms:640,s0:.1,s1:1,alpha:1});
 P.converge(T.L,{x:orb.x,y:orb.y,color:C.fire,n:30,r:hg.h*.9,ms:560});FX.ring(T.L,{x:orb.x,y:orb.y,r:hg.h*.25,r0:hg.h*.5,color:C.ember,w:5,ms:600});T.sfx('cp.charge');await W(520);
 T.phase('release');H.pose('point');T.sfx('cp.fire.throw');T.sfx('cp.whoosh.l');const main=all.indexOf(t)>=0?t:all[0];const tg=G(main);T.phase('travel');
 await proj(T,{from:orb,to:tg.hit,ms:520,ease:EASE.in,arc:hg.h*.15,key:'cp.fx.fire.ball',size:hg.h*.72,rotate:true,rot:Math.PI,trail:{color:C.fire,core:'#fff3a0',s0:6,s1:14,life:420,rate:1.6},
  draw:null});
 T.phase('impact');T.sfx('cp.fire.boom');FX.sprite(T.L,{key:'cp.fx.fire.burst',x:tg.hit.x,y:tg.hit.y,size:tg.h*1.9,ms:620});FX.sprite(T.L,{key:'cp.fx.fire.pillar',x:tg.foot.x,y:tg.foot.y,size:tg.h*1.7,ms:700,ay:.92,s0:.4,s1:1.05});
 FX.screen(T.L,{color:'#ff7a1a',alpha:.25,ms:260,mode:'lighter'});P.burst(T.L,{x:tg.hit.x,y:tg.hit.y,n:36,color:C.fire,core:'#fff1a0',sp0:160,sp1:460,l1:640});
 const mh=T.res.hits.filter(h=>h.uid===main.id),oh=T.res.hits.filter(h=>h.uid!==main.id);strike(T,mh,{strength:'heavy',sfx:'cp.hit.heavy'});T.hitstop(85);T.shake(8,320);
 if(oh.length){FX.ring(T.L,{x:tg.hit.x,y:tg.foot.y,r:T.L.W*.32,sy:.3,color:C.fire,w:12,ms:480});await W(140);T.phase('hit_reaction');
  for(const h of oh){const g=G(T.mon(h.uid));FX.sprite(T.L,{key:'cp.fx.fire.burst',x:g.hit.x,y:g.hit.y,size:g.h*1.0,ms:420})}strike(T,oh,{strength:'normal',sfx:'cp.hit.normal'})}
 T.phase('aftermath');all.forEach(a=>{const g=G(a);P.rise(T.L,{x:g.c.x,y:g.foot.y-g.h*.1,w:g.w*.8,color:C.ember,n:14,s0:2,s1:5,life:1000})});T.sfx('cp.fire.crackle');
 await W(520);T.phase('recovery');H.pose('plant');await W(200);H.pose('idle')};
/* 필살기: 메테오 — 컷인 → 하늘 부름 → 적 위 하늘에 큰 마법진 → 하늘이 붉어짐 → 운석 낙하(대상마다) → 대폭발·충격파 → 지팡이 세우는 마무리 */
MG.mage_meteor=async T=>{const H=T.hero;const wk=CP.isWeak(T);const all=tgts(T);H.acting=true;
 if(wk)return MG.mage_fireball(T);
 T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:'cp.cut.mage.ult',name:T.skill.n,cls:'mage'});
 T.phase('cast');H.pose('skyCall');let hg=G(H);T.sfx('cp.charge');P.converge(T.L,{x:hg.c.x,y:hg.foot.y-hg.h,color:C.fire,n:30,r:hg.h,ms:520});
 const ax=all.reduce((s,a)=>s+G(a).c.x,0)/all.length,top=Math.min(...all.map(a=>G(a).box.y0));
 const sky=FX.screen(T.L,{color:'#5a0d00',alpha:.38,ms:1e9,hold:true,mode:'multiply'});
 FX.circle(T.L,{key:'cp.fx.magic.circleFire',x:ax,y:top-T.L.H*.08,size:T.L.W*.42,ms:2100,s0:.1,s1:1,sy:.32,spin:1.5});T.sfx('cp.mage.circle');await W(620);
 T.phase('release');T.sfx('cp.meteor.fall');T.phase('travel');
 const drops=all.map((a,i)=>({a,g:G(a),d:i*130}));
 await Promise.all(drops.map(async o=>{await W(o.d);await proj(T,{from:{x:o.g.hit.x-T.L.W*.22,y:-T.L.H*.25},to:{x:o.g.hit.x,y:o.g.hit.y},ms:560,ease:EASE.in,key:'cp.fx.fire.meteor',size:o.g.h*(o.a===T.primary?1.6:1.15),trail:{color:C.fire,core:'#fff3a0',s0:8,s1:18,life:520,rate:2}});
  FX.sprite(T.L,{key:'cp.fx.fire.burst',x:o.g.hit.x,y:o.g.hit.y,size:o.g.h*2.1,ms:700});FX.ring(T.L,{x:o.g.foot.x,y:o.g.foot.y,r:o.g.h*1.4,sy:.28,color:'#ffcf7a',w:14,ms:520});T.sfx('cp.meteor.impact');
  P.burst(T.L,{x:o.g.foot.x,y:o.g.foot.y,n:14,color:'#6b4a30',shape:'rock',add:false,dir:-Math.PI/2,spread:1,sp0:200,sp1:460,grav:1000,s0:5,s1:11,l1:900});
  strike(T,T.res.hits.filter(h=>h.uid===o.a.id),{strength:'ult',sfx:'cp.hit.ult'})}));
 T.phase('impact');FX.screen(T.L,{color:'#fff0c0',alpha:.6,ms:200});T.hitstop(120);T.shake(14,520);
 T.phase('aftermath');sky.kill=1;all.forEach(a=>{const g=G(a);P.rise(T.L,{x:g.c.x,y:g.foot.y,w:g.w,color:C.ember,n:16,s0:2,s1:6,life:1100});P.burst(T.L,{x:g.foot.x,y:g.foot.y,n:6,color:'rgba(90,70,60,.5)',shape:'smoke',add:false,sp0:10,sp1:40,s0:18,s1:34,l0:700,l1:1300,grav:-25})});
 await W(520);T.phase('recovery');H.pose('plant');T.sfx('cp.ult.finish');await W(420);H.pose('idle')};

/* ===================== 궁수 ===================== */
const AR={};
const bowOrigin=H=>{const g=G(H);return g.hand};
async function draw_(T,ms){const H=T.hero;H.pose('nock');await W(ms*.4);H.pose('draw');T.sfx('cp.bow.creak');await CP.tween(H,{x:-6,rot:-2},ms*.6,'out')}
function arrow(T,from,to,o){o=o||{};return proj(T,Object.assign({from,to,ms:o.ms||220,arc:o.arc||0,key:'cp.prop.arrow',normal:true,size:CP.geo(T.hero).h*.55,rotate:true,trail:{color:o.color||C.green,s0:1.5,s1:3,life:200,shape:'streak'}},o))}
/* 보조: 기본 활 쏘기 — 시위 당김 → 발사 → 직선 화살 */
AR.archer_shot=async T=>{const H=T.hero,t=T.primary;H.acting=true;T.phase('anticipation');await draw_(T,220);T.phase('release');H.pose('quick');T.sfx('cp.bow.twang');CP.tween(H,{x:0,rot:0},140,'out');
 const tg=G(t);T.phase('travel');T.sfx('cp.arrow.fly');await arrow(T,bowOrigin(H),tg.hit,{ms:200});
 T.phase('impact');strike(T,T.res.hits,{strength:'light',sfx:'cp.arrow.thunk',fx:g=>{FX.sprite(T.L,{key:'cp.fx.impact.star',x:g.hit.x,y:g.hit.y,size:g.h*.45,ms:200})}});T.hitstop(25);
 T.phase('recovery');await W(200);H.pose('idle')};
/* 주력: 연속 활 3번 쏘기 — 실제 발 수(1명 3발 / 2명 2+2 / 3명 1+1+1)대로, 한 발마다 시위·발사·꽂힘 */
AR.archer_triple=async T=>{const H=T.hero;const wk=CP.isWeak(T);H.acting=true;T.phase('anticipation');await draw_(T,200);
 const hits=T.res.hits.slice();T.phase('release');
 for(let i=0;i<hits.length;i++){const h=hits[i];const a=T.mon(h.uid);if(!a)continue;H.pose(i%2?'rapid':'release');T.sfx('cp.bow.twang');
  const tg=G(a);const fly=arrow(T,bowOrigin(H),{x:tg.hit.x,y:tg.hit.y+(i%3-1)*tg.h*.08},{ms:180});await W(40);H.pose('draw');
  fly.then(()=>{strike(T,[h],{strength:'light',sfx:'cp.arrow.thunk',fx:g=>{FX.sprite(T.L,{key:'cp.fx.impact.star',x:g.hit.x,y:g.hit.y,size:g.h*.4,ms:180})}});T.hitstop(20)});await W(150)}
 T.phase('impact');await W(240);T.phase('recovery');H.pose('release');await CP.tween(H,{x:0,rot:0},120,'out');H.pose('idle')};
/* 강화: 화살 비 — 하늘로 빛 화살 → 하늘에서 갈라짐 → 실제 화살 수만큼 낙하(빗나간 화살은 땅에 꽂힘) */
AR.archer_rain=async T=>{const H=T.hero;const wk=CP.isWeak(T);const all=tgts(T);H.acting=true;
 T.phase('charge');H.pose('skyAim');let hg=G(H);P.converge(T.L,{x:hg.hand.x,y:hg.hand.y,color:C.green,n:18,r:hg.h*.6,ms:380});T.sfx('cp.bow.creak');await W(380);
 T.phase('release');H.pose('jumpShot');CP.tween(H,{y:-16},110,'out').then(()=>CP.tween(H,{y:0},200,'in'));T.sfx('cp.bow.twang');const sky={x:hg.c.x+T.L.W*.18,y:-T.L.H*.05};
 FX.sprite(T.L,{key:'cp.fx.arrow.sky',x:hg.hand.x+hg.w*.3,y:hg.hand.y-hg.h*.6,size:hg.h*1.1,ms:420,s0:.6,s1:1.1,rot:Math.PI});await proj(T,{from:hg.hand,to:sky,ms:240,key:'cp.prop.arrow',normal:true,size:hg.h*.55,trail:{color:C.green,s0:2,s1:4,shape:'streak'}});
 T.sfx('cp.arrow.skyburst');FX.glow(T.L,{x:sky.x,y:Math.max(20,sky.y+40),r:80,color:C.green,ms:400});H.pose('idle');T.phase('travel');
 const ax=all.reduce((s,a)=>s+G(a).c.x,0)/all.length;FX.sprite(T.L,{key:'cp.fx.arrow.rain',x:ax,y:T.L.H*.35,size:T.L.W*.45,ms:900,s0:.9,s1:1,op:.75,rot:Math.PI});T.sfx('cp.arrow.rain');
 const hits=T.res.hits;await Promise.all(hits.map(async(h,i)=>{await W(i*Math.min(90,700/hits.length));const a=T.mon(h.uid);if(!a)return;const g=G(a);
  const tx=h.miss?g.foot.x+(i%2?1:-1)*g.w*.7:g.hit.x+(Math.random()-.5)*g.w*.3,ty=h.miss?g.foot.y-4:g.hit.y+(Math.random()-.5)*g.h*.2;
  await proj(T,{from:{x:tx-60,y:-40},to:{x:tx,y:ty},ms:260,ease:EASE.in,key:'cp.prop.arrow',normal:true,size:g.h*.45,trail:{color:C.green,s0:1,s1:2.5,shape:'streak',life:160}});
  if(h.miss){T.ctx.ledger.show(h,{});P.burst(T.L,{x:tx,y:ty,n:4,color:'rgba(140,120,90,.5)',shape:'smoke',add:false,sp0:10,sp1:40,s0:6,s1:10,l1:400})}else{strike(T,[h],{strength:'light',sfx:'cp.arrow.thunk'})}}));
 T.phase('impact');T.hitstop(60);T.phase('aftermath');await W(320);T.phase('recovery');H.pose('idle')};
/* 필살기: 프로즌 미사일 — 컷인 → 무릎 꿇고 조준 → 활에 얼음 결정이 자람 → 거대 얼음 화살 → 냉기 꼬리 → 얼음 폭발(결빙 성공 시 얼음 결정) → 반동 */
AR.archer_frozen=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);H.acting=true;
 if(wk)return AR.archer_shot(T);
 T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:'cp.cut.archer.ult',name:T.skill.n,cls:'archer'});
 T.phase('charge');H.pose('iceCharge');let hg=G(H);const cold=FX.screen(T.L,{color:'#7fc8ff',alpha:.22,ms:1e9,hold:true,mode:'multiply'});
 P.converge(T.L,{x:hg.hand.x,y:hg.hand.y,color:C.ice,n:34,r:hg.h*1.1,ms:620,shape:'shard'});FX.sprite(T.L,{key:'cp.fx.ice.crystal',x:hg.hand.x,y:hg.hand.y,size:hg.h*.7,ms:720,s0:.2,s1:1});T.sfx('cp.ice.form');T.sfx('cp.charge');
 await CP.tween(H,{x:-10},640,'out');
 T.phase('release');H.pose('recoil');T.sfx('cp.bow.twang');T.sfx('cp.whoosh.l');CP.tween(H,{x:-24},160,'out');const tg=G(t);T.phase('travel');
 FX.speed(T.L,{x:tg.hit.x,y:tg.hit.y,ms:520,color:'#cdefff',alpha:.45});
 await proj(T,{from:hg.hand,to:tg.hit,ms:420,ease:EASE.in,key:'cp.prop.iceArrowBig',normal:true,size:hg.h*1.3,trail:{color:C.ice,core:'#fff',s0:4,s1:10,life:520,shape:'shard',rate:1.8,spin:6}});
 T.phase('impact');cold.kill=1;T.sfx('cp.ice.shatter');FX.screen(T.L,{color:'#e8f8ff',alpha:.6,ms:180});FX.sprite(T.L,{key:'cp.fx.ice.burst',x:tg.hit.x,y:tg.hit.y,size:tg.h*2.0,ms:620});
 P.burst(T.L,{x:tg.hit.x,y:tg.hit.y,n:34,color:C.ice,shape:'shard',sp0:180,sp1:520,grav:300,l1:700,spin:8});
 strike(T,T.res.hits,{strength:'ult',sfx:'cp.hit.ult'});T.hitstop(115);T.shake(11,380);
 T.phase('aftermath');const frozen=(T.res.status||[]).filter(s=>s.applied);for(const s of frozen){const a=T.mon(s.uid);if(!a)continue;const g=G(a);
  FX.sprite(T.L,{key:'cp.fx.ice.crystal',x:g.foot.x,y:g.foot.y,size:g.h*1.25,ms:900,ay:.9,s0:.3,s1:1});T.sfx('cp.ice.freeze');T.ctx.status(s)}
 await W(560);T.phase('recovery');await CP.tween(H,{x:0},260,'out');T.sfx('cp.ult.finish');H.pose('idle')};

/* ===================== 도사 ===================== */
const TA={};
/* 보조: 기공파 — 허리에서 기를 모아 손바닥을 내밀면 장풍이 손에서 나감 */
TA.tao_ki=async T=>{const H=T.hero,t=T.primary;H.acting=true;T.phase('anticipation');H.pose('gather');let hg=G(H);const cup={x:hg.c.x+hg.w*.2,y:hg.c.y+hg.h*.12};
 FX.glow(T.L,{x:cup.x,y:cup.y,color:C.ki,r:hg.h*.2,ms:300,s0:.2,s1:1});T.sfx('cp.ki.gather');await W(200);
 T.phase('release');H.pose('palm');await CP.tween(H,{x:8},70,'out');hg=G(H);T.sfx('cp.ki.push');const tg=G(t);T.phase('travel');
 await proj(T,{from:hg.hand,to:tg.hit,ms:240,key:'cp.fx.ki.blast',size:hg.h*.55,rotate:true,trail:{color:C.ki,s0:3,s1:7,life:260}});
 T.phase('impact');strike(T,T.res.hits,{strength:'light',sfx:'cp.hit.light',fx:g=>{FX.ring(T.L,{x:g.hit.x,y:g.hit.y,r:g.h*.4,color:C.ki,w:5,ms:300})}});T.hitstop(25);
 T.phase('recovery');await CP.tween(H,{x:0},160,'out');H.pose('idle')};
/* 주력: 연꽃 손바닥 — 연꽃 수인 → 손에서 연꽃이 피어 회전하며 날아가 대상에서 꽃잎으로 터짐 */
TA.tao_lotus=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);H.acting=true;T.phase('anticipation');H.pose('lotus');let hg=G(H);
 const at={x:hg.c.x+hg.w*.15,y:hg.c.y};FX.sprite(T.L,{key:'cp.fx.lotus.bloom',x:at.x,y:at.y,size:hg.h*.6,ms:520,s0:.1,s1:1,spin:.6});T.sfx('cp.lotus.bloom');
 P.burst(T.L,{x:at.x,y:at.y,n:10,color:C.lotus,shape:'petal',sp0:20,sp1:70,s0:4,s1:7,l1:600,spin:4});await W(420);
 T.phase('release');H.pose('twinPalm');await CP.tween(H,{x:10},80,'out');hg=G(H);T.sfx('cp.ki.push');const tg=G(t);T.phase('travel');
 await proj(T,{from:hg.hand,to:tg.hit,ms:340,key:'cp.fx.lotus.bloom',size:hg.h*(wk?.45:.62),rotate:false,spin:5,trail:{color:C.lotus,shape:'petal',s0:3,s1:6,life:420,spin:5}});
 T.phase('impact');FX.sprite(T.L,{key:'cp.fx.lotus.bloom',x:tg.hit.x,y:tg.hit.y,size:tg.h*1.1,ms:560,s0:.4,s1:1.4});
 strike(T,T.res.hits,{strength:wk?'light':'normal',sfx:'cp.hit.normal',fx:g=>{P.burst(T.L,{x:g.hit.x,y:g.hit.y,n:22,color:C.lotus,shape:'petal',sp0:100,sp1:300,s0:4,s1:8,l1:700,spin:6,grav:120})}});T.hitstop(wk?25:50);
 T.phase('aftermath');await W(220);T.phase('recovery');await CP.tween(H,{x:0},180,'out');H.pose('idle')};
/* 강화: 청룡부 — 부적을 들고 주문 → 부적을 던지면 공중에서 불붙어 청룡으로 변해 물결치며 날아가 대상을 꿰뚫음 + 봉인 문양 */
TA.tao_dragon=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);H.acting=true;
 if(wk)return TA.tao_ki(T);
 T.phase('cast');H.pose('talisman');let hg=G(H);const tal={x:hg.c.x+hg.w*.1,y:hg.top.y+hg.h*.25};
 FX.glow(T.L,{x:tal.x,y:tal.y,color:'#ffe38a',r:hg.h*.3,ms:500,s0:.3,s1:1});P.converge(T.L,{x:tal.x,y:tal.y,color:C.azure,n:22,r:hg.h*.7,ms:460});T.sfx('cp.charge');await W(480);
 T.phase('release');H.pose('throwTal');T.sfx('cp.talisman.flap');const up={x:hg.hand.x+hg.w*.6,y:hg.top.y-hg.h*.1};
 await proj(T,{from:hg.hand,to:up,ms:200,key:'cp.prop.talisman',normal:true,size:hg.h*.28,rotate:false,spin:9});
 T.sfx('cp.talisman.ignite');FX.glow(T.L,{x:up.x,y:up.y,color:C.azure,r:hg.h*.5,ms:360});P.burst(T.L,{x:up.x,y:up.y,n:12,color:'#ffd66b',sp0:60,sp1:180,l1:360});
 T.phase('travel');T.sfx('cp.dragon.roar');const tg=G(t);
 await proj(T,{from:up,to:tg.hit,ms:560,wave:{n:3,a:hg.h*.3},key:'cp.fx.dragon.spirit',size:hg.h*1.3,rotate:true,trail:{color:C.azure,core:'#e8fbff',s0:5,s1:12,life:480,rate:1.6}});
 T.phase('impact');FX.sprite(T.L,{key:'cp.fx.talisman.seal',x:tg.hit.x,y:tg.hit.y,size:tg.h*1.3,ms:760,s0:.3,s1:1.05,spin:1});T.sfx('cp.seal');
 FX.sprite(T.L,{key:'cp.fx.impact.ring',x:tg.hit.x,y:tg.hit.y,size:tg.h*1.6,ms:420});P.burst(T.L,{x:tg.hit.x,y:tg.hit.y,n:26,color:C.azure,core:'#fff',sp0:140,sp1:420,l1:520});
 strike(T,T.res.hits,{strength:'heavy',sfx:'cp.hit.heavy'});T.hitstop(80);T.shake(6,260);
 T.phase('aftermath');await W(420);T.phase('recovery');H.pose('idle')};
/* 필살기: 태극권 — 컷인 → 태극 자세로 큰 원을 그림 → 등 뒤에 거대한 태극 문양이 돌며 생김 → 대상 발밑에 봉인 진법 → 태극이 대상에게 날아가 흑백 기운이 감아 돌며 폭발 → 포권 마무리 */
TA.tao_taiji=async T=>{const H=T.hero,t=T.primary;const wk=CP.isWeak(T);H.acting=true;
 if(wk)return TA.tao_lotus(T);
 T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:'cp.cut.tao.ult',name:T.skill.n,cls:'tao'});
 T.phase('charge');H.pose('taiji');let hg=G(H);const mark={x:hg.c.x-hg.w*.1,y:hg.c.y-hg.h*.05};T.sfx('cp.taiji.hum');
 const dim=FX.screen(T.L,{color:'#1a1426',alpha:.4,ms:1e9,hold:true});
 FX.sprite(T.L,{key:'cp.fx.taiji.mark',x:mark.x,y:mark.y,size:hg.h*1.5,ms:900,s0:.1,s1:1,spin:3,op:.95});
 P.converge(T.L,{x:mark.x,y:mark.y,color:'#ffffff',n:20,r:hg.h*1.1,ms:640});P.converge(T.L,{x:mark.x,y:mark.y,color:'#9a8cff',n:16,r:hg.h*1.1,ms:640});await W(560);
 const tg=G(t);FX.circle(T.L,{key:'cp.fx.talisman.seal',x:tg.foot.x,y:tg.foot.y,size:tg.h*1.5,ms:1300,back:true,sy:.32,spin:-1.4});T.sfx('cp.seal');
 T.phase('release');H.pose('dragon');await W(260);T.sfx('cp.ki.push');T.sfx('cp.whoosh.l');T.phase('travel');
 await proj(T,{from:mark,to:tg.hit,ms:460,ease:EASE.io,arc:hg.h*.4,key:'cp.fx.taiji.mark',size:hg.h*1.2,rotate:false,spin:14,trail:{color:'#ffffff',s0:4,s1:9,life:400}});
 T.phase('impact');dim.kill=1;T.sfx('cp.hit.ult');FX.screen(T.L,{color:'#fff',alpha:.55,ms:180});
 FX.sprite(T.L,{key:'cp.fx.taiji.mark',x:tg.hit.x,y:tg.hit.y,size:tg.h*2.2,ms:700,s0:.6,s1:1.6,spin:6,op:.8});FX.ring(T.L,{x:tg.hit.x,y:tg.hit.y,r:tg.h*1.3,color:'#fff',w:10,ms:520});FX.ring(T.L,{x:tg.hit.x,y:tg.hit.y,r:tg.h*1.1,color:'#8a7dff',w:8,ms:600});
 P.burst(T.L,{x:tg.hit.x,y:tg.hit.y,n:20,color:'#ffffff',sp0:150,sp1:420,l1:560});P.burst(T.L,{x:tg.hit.x,y:tg.hit.y,n:20,color:'#8a7dff',sp0:150,sp1:420,l1:560});
 strike(T,T.res.hits,{strength:'ult',sfx:'cp.hit.heavy'});T.hitstop(125);T.shake(12,420);
 T.phase('aftermath');await W(460);T.phase('recovery');H.pose('finish');T.sfx('cp.ult.finish');await W(420);H.pose('idle')};

/* ===================== 초필살기 (lab 시험 규칙 · 시안 엔진 미연결: Skill Studio 미리 보기 전용) ===================== */
const SUPER={};
for(const cls of ['sword','mage','archer','tao'])SUPER['super_'+cls]=async T=>{const H=T.hero,t=T.primary;H.acting=true;const col={sword:C.gold,mage:C.violet,archer:C.green,tao:C.ki}[cls];
 T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:`cp.cut.${cls}.super`,name:'초필살기',tag:'초필살 (시험)',cls,ms:760});
 T.phase('charge');H.pose({sword:'charge',mage:'bigCharge',archer:'iceCharge',tao:'gather'}[cls]);let hg=G(H);const dim=FX.screen(T.L,{color:'#05030c',alpha:.55,ms:1e9,hold:true});
 FX.sprite(T.L,{key:'cp.fx.aura.'+(cls==='sword'||cls==='tao'?'gold':'blue'),x:hg.c.x,y:hg.foot.y-hg.h*.5,size:hg.h*1.8,ms:900,s0:.6,s1:1.1});P.converge(T.L,{x:hg.c.x,y:hg.c.y,color:col,n:44,r:hg.h*1.3,ms:700});T.sfx('cp.charge');await W(760);
 T.phase('release');H.pose({sword:'thrust',mage:'point',archer:'release',tao:'twinPalm'}[cls]);const tg=G(t);T.sfx('cp.whoosh.l');FX.speed(T.L,{x:tg.hit.x,y:tg.hit.y,ms:600,color:col,alpha:.5});
 await proj(T,{from:hg.hand,to:tg.hit,ms:380,key:{sword:'cp.fx.slash.wave',mage:'cp.fx.magic.missile',archer:'cp.fx.arrow.sky',tao:'cp.fx.ki.blast'}[cls],size:hg.h*1.5,trail:{color:col,s0:6,s1:14,life:520,rate:2}});
 T.phase('impact');dim.kill=1;FX.screen(T.L,{color:'#fff',alpha:.7,ms:220});FX.sprite(T.L,{key:'cp.fx.crit.burst',x:tg.hit.x,y:tg.hit.y,size:tg.h*2.4,ms:700});FX.ring(T.L,{x:tg.hit.x,y:tg.hit.y,r:tg.h*1.6,color:col,w:14,ms:600});
 strike(T,T.res.hits,{strength:'ult',sfx:'cp.hit.ult'});T.hitstop(140);T.shake(14,520);T.phase('aftermath');await W(560);T.phase('recovery');H.pose('win');await W(380);H.pose('idle')};

/* ===================== 몬스터 공격 (종족별) =====================
   실제 정의: slime=hop, goblin·skeleton=lunge, golem·orc·goblinKing=slam (data.js art.atkType). 공격 수치·판정은 엔진(monsterTurn) 그대로. */
const MON={};
async function monTo(T,m,ms,ease,o){const hg=G(T.hero),mg=G(m);const destX=hg.box.x1-hg.w*(o&&o.overlap!=null?o.overlap:.1)+mg.w*.5;const dx=destX-mg.foot.x,dy=hg.foot.y-mg.foot.y+1;
 m.el.style.zIndex=95;await CP.tween(m,{x:m.x+dx,y:m.y+dy},ms,ease||'io')}
async function monBack(T,m,ms){m.facing='right';T.phase('return');await CP.tween(m,{x:0,y:0},ms||280,'io');m.facing='left';m.el.style.zIndex=m._z;m.pose('idle')}
function heroHit(T,o){return T.ctx.heroHit(o||{})}
MON.slime=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('squash');T.sfx('cp.mon.squish');await CP.tween(m,{sy:.72,sx:1.22},200,'out');
 T.phase('approach');m.pose('jump');T.sfx('cp.mon.boing');const hg=G(T.hero),mg=G(m);const destX=hg.box.x1+mg.w*.35-mg.foot.x,dy=hg.foot.y-mg.foot.y;m.el.style.zIndex=95;
 const s={k:0};const x0=m.x,y0=m.y;await CP.tween(s,{k:1},360,'lin',{onK:k=>{m.x=x0+destX*k;m.y=y0+dy*k-Math.sin(Math.PI*k)*mg.h*.9;m.sy=1.18-.2*k;m.sx=.88+.1*k}});
 T.phase('impact');m.pose('body');m.sx=1.25;m.sy=.8;T.sfx('cp.mon.splat');FX.sprite(T.L,{key:'cp.fx.mon.goo',x:hg.hit.x,y:hg.hit.y,size:hg.h*.8,ms:360});heroHit(T,{strength:'normal'});T.hitstop(45);
 await CP.tween(m,{sx:1,sy:1},180,'back');await monBack(T,m,300)};
MON.goblin=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.whoosh.s');await CP.tween(m,{rot:-6,x:8},220,'out');
 T.phase('approach');m.pose('attack');await monTo(T,m,260,'in');T.phase('release');m.pose('swing');T.sfx('cp.mon.club');const hg=G(T.hero);
 FX.arc(T.L,{x:hg.c.x+hg.w*.3,y:hg.c.y-hg.h*.1,r:hg.h*.55,sy:.7,a0:rad(-60),a1:rad(-200),w:12,color:'#ffe2b0',ms:220});await CP.tween(m,{rot:4},80,'out');
 T.phase('impact');heroHit(T,{strength:'normal'});T.hitstop(40);await W(180);await monBack(T,m,280)};
MON.skeleton=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.mon.rattle');for(let i=0;i<3;i++){await CP.tween(m,{rot:i%2?3:-3},60,'lin')}m.rot=0;
 T.phase('approach');m.pose('attack');await monTo(T,m,240,'in');T.phase('release');m.pose('swing');T.sfx('cp.mon.club');const hg=G(T.hero);
 FX.arc(T.L,{x:hg.c.x+hg.w*.3,y:hg.c.y-hg.h*.15,r:hg.h*.5,sy:.8,a0:rad(-80),a1:rad(-210),w:10,color:'#f4eedc',ms:220});
 T.phase('impact');heroHit(T,{strength:'normal'});T.hitstop(40);T.sfx('cp.mon.rattle');await W(180);await monBack(T,m,260)};
MON.golem=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.mon.stomp');await CP.tween(m,{sy:1.06,rot:-4},460,'out');
 P.burst(T.L,{x:G(m).foot.x,y:G(m).foot.y,n:6,color:'rgba(150,130,110,.5)',shape:'smoke',add:false,sp0:10,sp1:40,s0:10,s1:18,l1:600});
 T.phase('approach');await monTo(T,m,420,'io',{overlap:.05});T.phase('release');m.pose('slam');m.sy=1;m.rot=0;T.sfx('cp.whoosh.l');await W(90);
 T.phase('impact');const hg=G(T.hero);T.sfx('cp.mon.stomp');FX.sprite(T.L,{key:'cp.fx.mon.smash',x:hg.foot.x+hg.w*.4,y:hg.foot.y,size:hg.h*1.2,ms:460,ay:.8});FX.ring(T.L,{x:hg.foot.x+hg.w*.4,y:hg.foot.y,r:hg.h*.9,sy:.25,color:'#e8c79a',w:8,ms:420});
 P.burst(T.L,{x:hg.foot.x+hg.w*.4,y:hg.foot.y,n:10,color:'#8b7259',shape:'rock',add:false,dir:-Math.PI/2,spread:1,sp0:150,sp1:330,grav:900,s0:4,s1:9,l1:700});heroHit(T,{strength:'heavy'});T.hitstop(70);T.shake(9,320);
 await W(260);await monBack(T,m,380)};
MON.orc=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.whoosh.m');await CP.tween(m,{rot:-7,y:-6},280,'out');
 T.phase('approach');m.pose('attack');const mg=G(m);const s={k:0};const x0=m.x,y0=m.y;const hg=G(T.hero);const dx=hg.box.x1-hg.w*.1+mg.w*.5-mg.foot.x,dy=hg.foot.y-mg.foot.y+1;m.el.style.zIndex=95;
 await CP.tween(s,{k:1},300,'lin',{onK:k=>{m.x=x0+dx*k;m.y=y0+dy*k-Math.sin(Math.PI*k)*mg.h*.35}});
 T.phase('release');m.pose('chop');m.rot=0;T.sfx('cp.mon.axe');FX.arc(T.L,{x:hg.c.x+hg.w*.25,y:hg.c.y-hg.h*.2,r:hg.h*.6,sy:.9,a0:rad(-100),a1:rad(-220),w:14,color:'#e6f0ff',ms:200});
 T.phase('impact');heroHit(T,{strength:'heavy'});T.hitstop(60);T.shake(7,260);await W(220);await monBack(T,m,320)};
/* 보스: 고블린 킹 — 등장 포효(전투 시작) · 대기 위협 · 실제 공격(slam) = 거대 몽둥이 지면 강타 + 충격파 2겹 */
MON.goblinKing=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.mon.roar');FX.sprite(T.L,{key:'cp.fx.aura.gold',x:G(m).c.x,y:G(m).foot.y-G(m).h*.5,size:G(m).h*1.4,ms:640,s0:.7,s1:1.05});
 await CP.tween(m,{sy:1.05,rot:-5,y:-8},520,'out');
 T.phase('approach');m.pose('rush');await monTo(T,m,360,'in',{overlap:0});T.phase('release');m.pose('smash');m.rot=0;m.sy=1;T.sfx('cp.whoosh.l');await W(80);
 T.phase('impact');const hg=G(T.hero);T.sfx('cp.meteor.impact');FX.sprite(T.L,{key:'cp.fx.mon.smash',x:hg.foot.x+hg.w*.5,y:hg.foot.y,size:hg.h*1.6,ms:560,ay:.8});
 FX.ring(T.L,{x:hg.foot.x+hg.w*.5,y:hg.foot.y,r:hg.h*1.3,sy:.25,color:'#ffd36b',w:12,ms:460});FX.ring(T.L,{x:hg.foot.x+hg.w*.5,y:hg.foot.y,r:hg.h*2,sy:.25,color:'#fff',w:6,ms:640});
 P.burst(T.L,{x:hg.foot.x+hg.w*.5,y:hg.foot.y,n:16,color:'#7a5c3c',shape:'rock',add:false,dir:-Math.PI/2,spread:1.1,sp0:180,sp1:420,grav:1000,s0:5,s1:11,l1:800});
 heroHit(T,{strength:'heavy'});T.hitstop(90);T.shake(12,420);await W(300);await monBack(T,m,420)};
MON.intro_goblinKing=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('roar');T.sfx('cp.mon.roar');T.sfx('boss.intro');const g=G(m);
 FX.sprite(T.L,{key:'cp.fx.aura.gold',x:g.c.x,y:g.foot.y-g.h*.5,size:g.h*1.5,ms:900});FX.ring(T.L,{x:g.c.x,y:g.c.y,r:g.h,color:'#ffd36b',w:8,ms:700});T.shake(6,500);
 await CP.tween(m,{sy:1.06},300,'out');await CP.tween(m,{sy:1},300,'out');await W(300);m.pose('idle')};

/* 등록 */
CP.SKILL_SCRIPTS=Object.assign({},SW,MG,AR,TA,SUPER);CP.MON_SCRIPTS=MON;
CP.FIZZLE={sword:['windup',C.sword],mage:['raise',C.violet],archer:['draw',C.green],tao:['gather',C.ki]};
CP.fizzle=fizzle;CP.tgts=tgts;
})(window);
