/* 궁수 준비·승리·패배·강한 피격·회피·방어 (사용자 원화 12-18 18:33 · 미검수(신규)). 도구: work/archer-react (cut.py·place2.py·despark/Klein 섬광 지움)
   - 원화에서 인물을 그대로 오려 시트마다 같은 배율·같은 바닥선으로 배치(웅크림·점프 높이·젖힘이 원화 그대로).
   - 승리 → cp.hero.archer.win, 패배 → faint, 강한 피격 → hurtBig 그림만 바꿈(기존 c8 움직임 그대로).
   - 회피: 웅크림 → 도약(발밑 먼지) → 공중 최고점 → 착지(양옆 먼지) → 제자리. 방어: 준비 → 뒤로 젖혀 피함(발밑 먼지) → 스치듯 맞음(섬광) → 회복.
   - 준비(READY) → 전투 대기(cp.hero.archer.idle)로 교체(사용자 결정 2026-12-18 18:57 결정 카드 "전투 대기 그림을 교체"). 이전 확정 c0.archer.ready 파일은 보관(선택 화면 밖 다른 화면 pose.hero.archer.ready 는 그대로).
     등급 활을 들어도 대기는 기본 활 그림(등급 그림 새로 만들지 않음). 일반 피격 c8.archer.hurt(사용자 확정) 그대로.
   - 판정·피해·방어 단계·회피 확률·턴은 그대로, 화면 연출만. ?c13=0 이면 이전(c8) 연출. */
(function(g){if(/[?&]c13=0/.test(location.search))return;
const A={"cp.hero.archer.c13ready": {"f": "../game/lab/art/c13/c13.archer.ready.webp", "w": 689, "h": 689, "b": [0.299, 0.3846, 0.7068, 0.9507], "rh": 0.5718, "c13": "ready"}, "cp.hero.archer.win": {"f": "../game/lab/art/c13/c13.archer.win.webp", "w": 689, "h": 689, "b": [0.2729, 0.3788, 0.7083, 0.9507], "rh": 0.5718, "c13": "win"}, "cp.hero.archer.faint": {"f": "../game/lab/art/c13/c13.archer.down.webp", "w": 689, "h": 689, "b": [0.3077, 0.479, 0.7388, 0.9521], "rh": 0.5718, "c13": "down"}, "cp.hero.archer.hurtBig": {"f": "../game/lab/art/c13/c13.archer.hurtBig.webp", "w": 689, "h": 689, "b": [0.2148, 0.373, 0.6807, 0.9507], "rh": 0.5718, "c13": "hurtBig"}, "cp.hero.archer.c13ev1": {"f": "../game/lab/art/c13/c13.archer.evade1.webp", "w": 689, "h": 689, "b": [0.2888, 0.4833, 0.73, 0.9507], "rh": 0.5718, "c13": "evade1"}, "cp.hero.archer.c13ev2": {"f": "../game/lab/art/c13/c13.archer.evade2.webp", "w": 689, "h": 689, "b": [0.2975, 0.3657, 0.717, 0.8723], "rh": 0.5718, "c13": "evade2"}, "cp.hero.archer.c13ev3": {"f": "../game/lab/art/c13/c13.archer.evade3.webp", "w": 689, "h": 689, "b": [0.283, 0.2685, 0.7199, 0.7344], "rh": 0.5718, "c13": "evade3"}, "cp.hero.archer.c13ev4": {"f": "../game/lab/art/c13/c13.archer.evade4.webp", "w": 689, "h": 689, "b": [0.2903, 0.4644, 0.7344, 0.9507], "rh": 0.5718, "c13": "evade4"}, "cp.hero.archer.c13gd1": {"f": "../game/lab/art/c13/c13.archer.guard1.webp", "w": 689, "h": 689, "b": [0.2845, 0.3861, 0.6967, 0.9507], "rh": 0.5718, "c13": "guard1"}, "cp.hero.archer.c13gd2": {"f": "../game/lab/art/c13/c13.archer.guard2.webp", "w": 689, "h": 689, "b": [0.2438, 0.3788, 0.6604, 0.9507], "rh": 0.5718, "c13": "guard2"}, "cp.hero.archer.c13gd3": {"f": "../game/lab/art/c13/c13.archer.guard3.webp", "w": 689, "h": 689, "b": [0.2525, 0.3745, 0.7242, 0.9507], "rh": 0.5718, "c13": "guard3"}, "cp.hero.archer.c13gd4": {"f": "../game/lab/art/c13/c13.archer.guard4.webp", "w": 689, "h": 689, "b": [0.2932, 0.3861, 0.7054, 0.9507], "rh": 0.5718, "c13": "guard4"}, "cp.hero.archer.idle": {"f": "../game/lab/art/c13/c13.archer.ready.webp", "w": 689, "h": 689, "b": [0.299, 0.3846, 0.7068, 0.9507], "rh": 0.5718, "c13": "ready(전투 대기)"}};
const FX={"cp.fx.c13.dust":{"f":"../../art/c13/c13.fx.dust.webp"},"cp.fx.c13.dustL":{"f":"../../art/c13/c13.fx.dustL.webp"},"cp.fx.c13.spark":{"f":"../../art/c13/c13.fx.spark.webp"}};
g.V31_ART=Object.assign(g.V31_ART||{},A);g.CP_ART=g.CP_ART||{};
for(const k in A){g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},{f:A[k].f,b:A[k].b,rh:A[k].rh,face:'right',_c6o:A[k].f,c13:A[k].c13})}
for(const k in FX)g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},{f:FX[k].f});
const F={};for(const k in A)F[k]=[0.5,0.9507];g.CP_FOOT=Object.assign(g.CP_FOOT||{},F);if(g.CP&&g.CP.FOOT)Object.assign(g.CP.FOOT,F);
const FACE={};for(const k in A)FACE[k]='right';if(g.CP_FACE)Object.assign(g.CP_FACE,FACE);if(g.CP&&g.CP.FACE)Object.assign(g.CP.FACE,FACE);
for(const k in A){if(g.ART_META&&g.ART_META[k])delete g.ART_META[k];if(g.V33B_BLADE)delete g.V33B_BLADE[k]}
/* 미리 읽기(PIXI 텍스처가 늦으면 이전 그림이 남음) */
const pre=()=>{if(!g.PIXI||!PIXI.Assets)return;for(const k in A){const u=(g.DR&&DR.art)?DR.art(k)||A[k].f:A[k].f;if(!PIXI.Assets.get(u))PIXI.Assets.load(u).catch(()=>{})}};
setInterval(()=>{if(g.ACX&&ACX.app)pre()},700);
const C8=g.C8;if(!C8||!C8.heroHit||!g.CP)return;const CP=g.CP;const W=ms=>CP.wait(ms);
const C13=g.C13={log:[]};const note=(t,o)=>C13.log.push(Object.assign({t,at:Math.round(performance.now())},o||{}));
const fxs=(key,o)=>{try{CP.FX.sprite(CP.layer,Object.assign({key},o))}catch(e){}};
const h0=C8.heroHit;
C8.heroHit=(a,tier,o,fx)=>{if(!a||a.cls!=='archer')return h0(a,tier,o,fx);o=o||{};const G0=CP.geo(a),w=G0.w,h=G0.h;const x0=a.x||0,y0=a.y||0;
 const fy=G0.foot?G0.foot.y:G0.c.y+h*.5,fxc=G0.foot?G0.foot.x:G0.c.x;
 if(tier==='evade'){a.acting=true;pre();
  /* 날렵하게: 웅크림 → 도약(먼지) → 최고점 → 착지(먼지) → 제자리. 점프 높이는 그림 자체에 있음 */
  a.pose('c13ev1');CP.tween(a,{sy:.96,sx:1.03},70,'out');
  C8.pending=W(80).then(()=>{a.pose('c13ev2');fxs('cp.fx.c13.dust',{x:fxc,y:fy-h*.03,size:h*.42,ms:380,s0:.7,s1:1.15,op:.9});note('evade-takeoff');
    return CP.tween(a,{x:x0-w*.18,sy:1,sx:1},110,'out')})
   .then(()=>{a.pose('c13ev3');return CP.tween(a,{x:x0-w*.30},150,'io')})
   .then(()=>{a.pose('c13ev4');const g1=CP.geo(a);const lx=g1.foot?g1.foot.x:g1.c.x;
     fxs('cp.fx.c13.dustL',{x:lx-w*.30,y:fy-h*.03,size:h*.17,ms:340,s0:.7,s1:1.1,op:.9});fxs('cp.fx.c13.dustL',{x:lx+w*.30,y:fy-h*.03,size:h*.17,ms:340,s0:.7,s1:1.1,op:.9});note('evade-land');
     return CP.tween(a,{sy:.97,sx:1.03},60,'out')}).then(()=>CP.tween(a,{sy:1,sx:1},80,'out')).then(()=>W(60))
   .then(()=>{a.pose('idle');return CP.tween(a,{x:x0},240,'io')}).then(()=>{if(!a.dead)a.pose('idle')});
  a.bright=0;try{fx.evade({c:{x:-9999,y:-9999},h:0})}catch(e){}   /* 소리만 */
  note('evade',{tier});return 'evade'}
 if(tier!=='fail'){a.acting=true;pre();const heavy=o.strength==='heavy';const k={great:.03,good:.045,normal:.06,slight:.08}[tier]||.06;
  /* 활을 들고 있어 막지 못함 → 뒤로 젖혀 피하다 다 못 피해 스치듯 맞음 → 회복 */
  a.pose('c13gd1');
  C8.pending=W(60).then(()=>{a.pose('c13gd2');fxs('cp.fx.c13.dustL',{x:fxc-w*.32,y:fy-h*.02,size:h*.12,ms:300,s0:.6,s1:1.05,op:.8});note('guard-lean');
    return CP.tween(a,{x:x0-w*(k+.05)*(heavy?1.4:1)},110,'out')})
   .then(()=>{a.pose('c13gd3');const g1=CP.geo(a);fxs('cp.fx.c13.spark',{x:g1.c.x+w*.16,y:g1.c.y-h*.17,size:h*.26,ms:260,s0:.6,s1:1.1,op:1});
     try{fx.guard({hand:{x:-9999},c:{y:-9999},h:0})}catch(e){}   /* 소리만 */
     a.bright=.2;CP.tween(a,{bright:0},200,'lin');note('guard-graze');return W(200)})
   .then(()=>{a.pose('c13gd4');return CP.tween(a,{x:x0},220,'out')}).then(()=>W(60)).then(()=>{if(!a.dead)a.pose('idle')});
  note('guard',{tier});return 'guard'}
 /* 피격·강한 피격: 기존 c8 움직임 그대로(강한 피격 그림만 새 그림) */
 const r=h0(a,tier,o,fx);note('hurt',{kind:r});return r};
g.C13_ART={A,FX};})(self);
