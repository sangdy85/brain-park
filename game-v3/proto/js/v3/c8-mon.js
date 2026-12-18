/* 3-0-08 대표 몬스터 체형별 모션 (시험판 · 사용자 검수 전). ?c8=0 이면 끔.
   - 공격 수치·판정·턴 순서는 엔진(BP2.BATTLE.monsterTurn·DEF) 그대로. 이 파일은 화면 연출만.
   - 순서: 예비 동작 → 공격/발사 → 닿음(=heroHit: 판정 단계에 맞는 영웅 반응) → 효과음·효과 → 회복/복귀.
   - 회피 성공(tier=evade)이면 영웅 몸에 맞은 효과를 그리지 않고 공격이 빗나간다.
   - 원거리·마법형은 제자리에서 발사(플레이어에게 걸어가지 않음). 모든 이동은 보간(순간 이동 없음).
   - 거리·크기는 대상 크기(CP.geo) 비율 → B 트랙 전투 배율과 무관. */
(function(g){if(/[?&]c8=0/.test(location.search))return;
const C8=g.C8=g.C8||{};
function boot(){const CP=g.CP;if(!CP||!CP.MON_SCRIPTS||!CP.FX){return setTimeout(boot,50)}
const {FX,P}=CP;const W=CP.wait;const G=a=>CP.geo(a);const rad=d=>d*Math.PI/180;
const ev=T=>T.ctx&&T.ctx.tier==='evade';
const hit=(T,o)=>{const r=T.ctx.heroHit(o||{});return r};
/* 앞으로 다가가기(걷기·달리기) — 몸 크기 비율로 접근 거리 */
async function approach(T,m,ms,o){o=o||{};const hg=G(T.hero),mg=G(m);const destX=hg.box.x1-hg.w*(o.overlap!=null?o.overlap:.1)+mg.w*.5;const dx=destX-mg.foot.x,dy=hg.foot.y-mg.foot.y+1;
 m.el.style.zIndex=95;const s={k:0},x0=m.x,y0=m.y,hop=o.hop||0,bob=o.bob||0,steps=o.steps||0;
 await CP.tween(s,{k:1},ms,o.ease||'io',{onK:k=>{m.x=x0+dx*k;m.y=y0+dy*k-Math.sin(Math.PI*k)*mg.h*hop-(steps?Math.abs(Math.sin(Math.PI*k*steps))*mg.h*bob:0)}})}
/* 제자리로 돌아가기: 뒤돌아 걸어감(보간) → 다시 영웅 쪽을 봄 */
async function goBack(T,m,ms,o){o=o||{};m.facing='right';T.phase('return');const mg=G(m),s={k:0},x0=m.x,y0=m.y,steps=o.steps||0;
 if(o.pose)m.pose(o.pose);await CP.tween(s,{k:1},ms||300,'io',{onK:k=>{m.x=x0*(1-k);m.y=y0*(1-k)-(steps?Math.abs(Math.sin(Math.PI*k*steps))*mg.h*(o.bob||.02):0)}});
 m.x=0;m.y=0;m.facing='left';m.el.style.zIndex=m._z;m.pose('idle')}
const M={};
/* 인간형 근접(고블린): 몽둥이를 뒤로 → 달려감 → 내려침 → 회복 자세 → 복귀 */
M.c8human=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.whoosh.s');await CP.tween(m,{rot:-5,x:m.x+G(m).w*.06},240,'out');
 T.phase('approach');m.pose('attack');await approach(T,m,300,{steps:2,bob:.03,ease:'in'});m.rot=0;
 T.phase('release');m.pose('swing');T.sfx('cp.mon.club');const hg=G(T.hero);await CP.tween(m,{rot:5},70,'out');
 T.phase('impact');if(!ev(T))FX.arc(T.L,{x:hg.c.x+hg.w*.3,y:hg.c.y-hg.h*.1,r:hg.h*.5,sy:.7,a0:rad(-60),a1:rad(-190),w:10,color:'#ffe2b0',ms:200});
 hit(T,{strength:'normal'});if(!ev(T))T.hitstop(40);await W(200);m.rot=0;m.pose('ready');await W(120);await goBack(T,m,320,{pose:'attack',steps:2,bob:.025})};
/* 인간형 대형(오크): 도끼를 머리 위로 → 뛰어들며 내려찍기(강한 공격) */
M.c8heavy=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.whoosh.m');await CP.tween(m,{rot:-6,y:-G(m).h*.02},320,'out');
 T.phase('approach');m.pose('attack');await approach(T,m,320,{hop:.3,ease:'lin'});m.rot=0;
 T.phase('release');m.pose('chop');T.sfx('cp.mon.axe');const hg=G(T.hero);
 T.phase('impact');if(!ev(T)){FX.arc(T.L,{x:hg.c.x+hg.w*.25,y:hg.c.y-hg.h*.2,r:hg.h*.6,sy:.9,a0:rad(-100),a1:rad(-220),w:14,color:'#e6f0ff',ms:200});T.shake(6,240)}
 hit(T,{strength:'heavy'});if(!ev(T))T.hitstop(60);await W(260);m.pose('ready');await W(140);await goBack(T,m,360,{pose:'attack',steps:2,bob:.02})};
/* 슬라임: 몸을 눌렀다가(예비) → 높이 튀어 올라 포물선 → 몸통 박치기(착지 찌그러짐) → 튀어서 복귀 */
M.c8slime=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('squash');T.sfx('cp.mon.squish');await CP.tween(m,{sy:.78,sx:1.16},220,'out');
 T.phase('approach');m.pose('jump');m.sx=.9;m.sy=1.12;T.sfx('cp.mon.boing');await approach(T,m,380,{hop:.9,overlap:-.3,ease:'lin'});
 T.phase('impact');m.pose('body');m.sx=1.2;m.sy=.82;const hg=G(T.hero);if(!ev(T)){T.sfx('cp.mon.splat');FX.sprite(T.L,{key:'cp.fx.mon.goo',x:hg.hit.x,y:hg.hit.y,size:hg.h*.7,ms:340})}
 hit(T,{strength:'normal'});if(!ev(T))T.hitstop(40);await CP.tween(m,{sx:1,sy:1},200,'back');
 m.pose('jump');T.phase('return');m.facing='right';const s={k:0},x0=m.x,y0=m.y,mg=G(m);await CP.tween(s,{k:1},360,'lin',{onK:k=>{m.x=x0*(1-k);m.y=y0*(1-k)-Math.sin(Math.PI*k)*mg.h*.5}});
 m.x=m.y=0;m.facing='left';m.pose('squash');m.sy=.85;m.sx=1.1;await CP.tween(m,{sx:1,sy:1},180,'back');m.el.style.zIndex=m._z;m.pose('idle')};
/* 네발 짐승(늑대): 낮게 웅크림 → 달려가 도약 → 물기 → 뒤로 물러남 */
M.c8beast=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.mon.growl');await CP.tween(m,{sy:.95,x:m.x+G(m).w*.05},260,'out');
 T.phase('approach');m.pose('attack');m.sy=1;await approach(T,m,280,{hop:.22,overlap:.05,ease:'in'});
 T.phase('impact');const hg=G(T.hero);if(!ev(T)){T.sfx('cp.mon.bite');FX.arc(T.L,{x:hg.c.x+hg.w*.2,y:hg.c.y-hg.h*.05,r:hg.h*.28,sy:1,a0:rad(-140),a1:rad(-40),w:8,color:'#fff4e0',ms:160});
  FX.arc(T.L,{x:hg.c.x+hg.w*.2,y:hg.c.y+hg.h*.05,r:hg.h*.28,sy:1,a0:rad(140),a1:rad(40),w:8,color:'#fff4e0',ms:160})}
 hit(T,{strength:'normal'});if(!ev(T))T.hitstop(40);await W(160);m.pose('ready');await goBack(T,m,340,{pose:'attack',steps:3,bob:.03})};
/* 골렘(대형): 두 주먹을 들어 올림(느린 예비) → 무겁게 걸어감 → 내려찍기 + 지면 충격 */
M.c8golem=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.mon.stomp');await CP.tween(m,{sy:1.04,rot:-3},480,'out');
 T.phase('approach');m.pose('ready');m.sy=1;m.rot=0;await approach(T,m,480,{overlap:.02,steps:2,bob:.015});
 m.pose('windup');await W(120);T.phase('release');m.pose('slam');T.sfx('cp.whoosh.l');await W(80);
 T.phase('impact');const hg=G(T.hero);T.sfx('cp.mon.stomp');FX.ring(T.L,{x:hg.foot.x+hg.w*.4,y:hg.foot.y,r:hg.h*.9,sy:.25,color:'#e8c79a',w:8,ms:420});
 P.burst(T.L,{x:hg.foot.x+hg.w*.5,y:hg.foot.y,n:8,color:'#8b7259',shape:'rock',add:false,dir:-Math.PI/2,spread:1,sp0:120,sp1:280,grav:900,s0:4,s1:8,l1:600});T.shake(8,300);
 if(!ev(T))FX.sprite(T.L,{key:'cp.fx.mon.smash',x:hg.foot.x+hg.w*.3,y:hg.foot.y,size:hg.h*1.0,ms:420,ay:.8});
 hit(T,{strength:'heavy'});if(!ev(T))T.hitstop(70);await W(300);m.pose('ready');await W(160);await goBack(T,m,480,{steps:2,bob:.012})};
/* 원거리 마법형(해골 마법사): 제자리 — 지팡이를 들어 마력 모음 → 앞으로 겨눠 발사 → 탄이 날아가 닿음 → 회복 */
M.c8caster=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.charge');const mg=G(m);
 FX.glow(T.L,{x:mg.c.x-mg.w*.05,y:mg.box.y0+mg.h*.05,r:mg.h*.35,color:'#b07cff',ms:560,s0:.3,s1:1});await W(520);
 T.phase('release');m.pose('attack');T.sfx('cp.magic.cast');await CP.tween(m,{x:m.x-mg.w*.04},90,'out');
 const hg=G(T.hero);const sx=mg.box.x0+mg.w*.05,sy=mg.c.y-mg.h*.1,tx=hg.c.x+(ev(T)?-hg.w*.9:0),ty=hg.c.y-hg.h*.05;const fly=330;
 FX.sprite(T.L,{key:'cp.fx.magic.missile',x:k=>sx+(tx-sx)*k,y:k=>sy+(ty-sy)*k-Math.sin(Math.PI*k)*hg.h*.15,size:hg.h*.45,ms:fly,s0:.8,s1:1,alpha:1,flip:true});
 await W(fly-20);
 T.phase('impact');if(!ev(T)){T.sfx('cp.magic.hit');FX.glow(T.L,{x:hg.c.x,y:hg.c.y,r:hg.h*.4,color:'#b07cff',ms:300})}
 hit(T,{strength:'normal'});if(!ev(T))T.hitstop(40);await W(220);m.pose('ready');await CP.tween(m,{x:0},240,'io');m.pose('idle')};
/* 인간형 보스(고블린 킹): 기존 보스 공격 유지 + 회피·복귀만 c8 규칙 */
M.c8kingBoss=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('roar');T.sfx('cp.mon.roar');const g0=G(m);FX.sprite(T.L,{key:'cp.fx.aura.gold',x:g0.c.x,y:g0.foot.y-g0.h*.5,size:g0.h*1.3,ms:600,s0:.7,s1:1.05});
 await CP.tween(m,{sy:1.04,y:-g0.h*.02},480,'out');m.sy=1;
 T.phase('approach');m.pose('rush');await approach(T,m,380,{overlap:0,steps:3,bob:.02,ease:'in'});
 T.phase('release');m.pose('attack');T.sfx('cp.whoosh.l');await W(90);
 T.phase('impact');const hg=G(T.hero);T.sfx('cp.meteor.impact');FX.ring(T.L,{x:hg.foot.x+hg.w*.5,y:hg.foot.y,r:hg.h*1.3,sy:.25,color:'#ffd36b',w:12,ms:460});T.shake(10,380);
 if(!ev(T))FX.sprite(T.L,{key:'cp.fx.mon.smash',x:hg.foot.x+hg.w*.4,y:hg.foot.y,size:hg.h*1.4,ms:520,ay:.8});
 P.burst(T.L,{x:hg.foot.x+hg.w*.5,y:hg.foot.y,n:12,color:'#7a5c3c',shape:'rock',add:false,dir:-Math.PI/2,spread:1.1,sp0:160,sp1:380,grav:1000,s0:5,s1:10,l1:700});
 hit(T,{strength:'heavy'});if(!ev(T))T.hitstop(90);await W(320);m.pose('ready');await W(160);await goBack(T,m,440,{pose:'rush',steps:3,bob:.015})};
/* 거인 보스(대지 거인): 제자리에서 두 주먹을 높이 → 땅을 내리쳐 지면 충격파가 영웅까지 달려감(걸어가지 않음) */
M.c8giantBoss=async(T,m)=>{T.phase('anticipation');m.acting=true;m.pose('windup');T.sfx('cp.mon.roar');const mg=G(m);await CP.tween(m,{sy:1.05,y:-mg.h*.03},560,'out');
 T.phase('release');m.pose('attack');m.sy=1;T.sfx('cp.whoosh.l');await CP.tween(m,{y:0,x:m.x-mg.w*.05},120,'in');
 T.sfx('cp.mon.stomp');T.shake(9,360);FX.ring(T.L,{x:mg.foot.x-mg.w*.3,y:mg.foot.y,r:mg.h*.6,sy:.25,color:'#e8c79a',w:10,ms:380});
 const hg=G(T.hero);const x0=mg.foot.x-mg.w*.35,x1=hg.foot.x,fy=hg.foot.y,go=420;
 FX.sprite(T.L,{key:'cp.fx.earth.crack',x:k=>x0+(x1-x0)*k,y:fy,size:hg.h*.9,ms:go,ay:.85,s0:.7,s1:1,normal:true,alpha:1});
 P.burst(T.L,{x:(x0+x1)/2,y:fy,n:10,color:'#8b7259',shape:'rock',add:false,dir:-Math.PI/2,spread:1.2,sp0:100,sp1:260,grav:900,s0:4,s1:8,l1:600});await W(go);
 T.phase('impact');if(!ev(T)){FX.sprite(T.L,{key:'cp.fx.mon.smash',x:hg.foot.x,y:hg.foot.y,size:hg.h*1.3,ms:480,ay:.8});T.hitstop(80)}
 hit(T,{strength:'heavy'});await W(320);m.pose('ready');await CP.tween(m,{x:0},300,'io');m.pose('idle')};
Object.assign(CP.MON_SCRIPTS,M);
/* 외형 → 스크립트 (대표 몬스터만. 나머지는 승인 뒤 확대) */
Object.assign(C8.FAMILY,{goblin:'c8human',orc:'c8heavy',slime:'c8slime',wolf:'c8beast',rockGolem:'c8golem',skeletonMage:'c8caster',goblinKing:'c8kingBoss',earthGiant:'c8giantBoss'});
C8.TYPE={goblin:'human',orc:'human',slime:'slime',wolf:'beast',rockGolem:'large',skeletonMage:'caster',goblinKing:'boss',earthGiant:'boss'};
/* 몬스터 쓰러짐(체형별). 보상·처치 판정은 엔진 그대로, 그림만: 크게 맞음 → 쓰러진 자세로 잠시 머묾 → 천천히 사라짐 */
C8.monDeath=async(a,m,o)=>{const look=g.V3&&g.V3.monLook?g.V3.monLook(m.id):m.id;const t=C8.TYPE[look]||'human';const boss=t==='boss';const mg=G(a);
 (o.snd||(()=>{}))('cp.mon.down');a.facing='left';
 if(t==='slime'){a.pose('hitBig');await CP.tween(a,{sx:1.15,sy:.85},120,'out');a.pose('down');await CP.tween(a,{sx:1.3,sy:.6},360,'io')}
 else{a.pose('hitBig');await CP.tween(a,{x:a.x+mg.w*.1,rot:4},150,'out');await W(boss?260:120);a.pose('down');await CP.tween(a,{rot:0,y:a.y+mg.h*.01},boss?420:260,'io')}
 if(boss){CP.shake&&CP.shake(6,300)}
 await W(boss?900:450);await CP.tween(a,{alpha:0,y:a.y+mg.h*.03},boss?900:600,'in');note('monDeath',{id:m.id,look,type:t})};
const note=(t,o)=>{C8.log&&C8.log.push(Object.assign({t,at:Math.round(performance.now())},o||{}))};
/* 대기 숨쉬기: 행동 중이 아닐 때만 아주 작게 (몸 크기 비율 1~2.5%) */
const AMP={slime:.025,large:.008,boss:.01,beast:.012,caster:.012,human:.012};
CP.clock.hooks.add(()=>{const t=CP.clock.t/1000;(CP.actors||[]).forEach((a,i)=>{if(a.acting||a.dead||a.alpha<1)return;
 const look=a.kind==='mon'&&g.V3&&g.V3.monLook?g.V3.monLook(a.mon):null;if(a.kind==='mon'&&!C8.TYPE[look])return;
 const amp=a.kind==='hero'?.01:AMP[C8.TYPE[look]]||.012;const sp=C8.TYPE[look]==='large'||C8.TYPE[look]==='boss'?1.4:2.2;a.sy=1+amp*Math.sin(t*sp*Math.PI+i*1.3);a.sx=1-amp*.4*Math.sin(t*sp*Math.PI+i*1.3)})});
C8.ready=true}
boot()})(self);
