/* 마법사 피격·방어·회피·패배 정리 (사용자 결정 전달 12-18 02:04Z · 시트 GUARD 4칸/BLINK 6칸 · 검수중 · 시험판 전용). 도구: work/c9/install_c9.py
   - 피격: c8 피격 그림(사용자 확정)이 무기 등급 기능(c6-gear)의 원래 경로(_c6o)에 덮여 대기 그림으로 바뀌던 것 → 마법사만 c8 그림이 나오게. 흰 번쩍임 0.8 → 0.3.
   - 방어: 01 대기 → 02 지팡이 가로로 들어 올림 → 03 가로로 막기 + 앞쪽 푸른 방어막 섬광 → 04 대기.
   - 회피: 뒤로 뛰기 대신 순간이동 — 보라 빛줄기와 함께 사라짐 → 뒤쪽에 나타남 → 원래 자리 섬광 → 복귀(그림은 대기 그림). 빛줄기 2번(사용자 12-18 03:06Z 도착 섬광 뺌).
   - 방어 03 3판(사용자 12-18 03:43Z "지팡이가 일자가 아니라 상부쪽이 꺾여있음"): 공식 지팡이 부품으로 통째 교체해 곧은 한 줄(straight.py). 2판은 bak-v2.
   - 방어 03: 지팡이를 이마 높이로(사용자 12-18 03:06Z "03막기 지팡이를 좀 더 올려줘"), 방어막 섬광도 그 높이.
   - 승리·패배 결과 창: 자세가 보인 뒤 0.9초 기다렸다가 0.6초 동안 서서히 나타남(사용자 12-18 03:06Z "천천히 띄워줘", 모든 직업 공통, 내용·규칙 그대로).
   - 패배: 쓰러짐 그림 손 3개 → 2개(땅 짚은 오른손만 지움).
   - 강한 피격·승리(c0 rest)·대기는 지금 그대로(사용자 확정). 판정·피해·방어 단계·승패 규칙은 그대로, 화면 연출만. ?c9=0 이면 이전(c8) 연출. */
(function(g){if(/[?&]c9=0/.test(location.search))return;
const A={"cp.hero.mage.c9g1": {"f": "../game/lab/art/c9/c9.mage.guard1.webp", "w": 696, "h": 696, "b": [0.3103, 0.4109, 0.8362, 0.9483], "rh": 0.5718, "c9": "g2"}, "cp.hero.mage.guard": {"f": "../game/lab/art/c9/c9.mage.guard2.webp", "w": 696, "h": 696, "b": [0.2328, 0.4095, 0.829, 0.9497], "rh": 0.5718, "c9": "g3"}, "cp.hero.mage.faint": {"f": "../game/lab/art/c9/c9.mage.down.webp", "w": 696, "h": 696, "b": [0.2701, 0.4239, 0.7701, 0.9497], "rh": 0.5718, "c9": "down"}, "cp.hero.mage.hurt": {"f": "../game/lab/art/c8/c8.mage.hurt.webp", "w": 696, "h": 696, "b": [0.2744, 0.4109, 0.773, 0.9497], "rh": 0.5718, "c9": "hurt(c8)"}, "cp.hero.mage.win": {"f": "../game/lab/art/c0/c0.mage.rest.webp", "w": 696, "h": 696, "b": [0.329, 0.3994, 0.7155, 0.9497], "rh": 0.5718, "c9": "win(c0 rest)"}};const F={"cp.hero.mage.c9g1": [0.5, 0.9497], "cp.hero.mage.guard": [0.5, 0.9497], "cp.hero.mage.faint": [0.5, 0.9497], "cp.hero.mage.hurt": [0.5007, 0.9497], "cp.hero.mage.win": [0.5, 0.9497]};const FX={"cp.fx.c9.shield": {"f": "../../art/c9/c9.fx.shield.webp", "wh": [964, 834]}, "cp.fx.c9.blink": {"f": "../../art/c9/c9.fx.blink.webp", "wh": [291, 900]}};
g.V31_ART=Object.assign(g.V31_ART||{},A);g.CP_ART=g.CP_ART||{};
for(const k in A){g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},{f:A[k].f,b:A[k].b,rh:A[k].rh,face:'right',_c6o:A[k].f,c9:A[k].c9})}
for(const k in FX)g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},{f:FX[k].f});
g.CP_FOOT=Object.assign(g.CP_FOOT||{},F);if(g.CP&&g.CP.FOOT)Object.assign(g.CP.FOOT,F);
const FACE={};for(const k in A)FACE[k]='right';if(g.CP_FACE)Object.assign(g.CP_FACE,FACE);if(g.CP&&g.CP.FACE)Object.assign(g.CP.FACE,FACE);
for(const k in A){if(g.ART_META&&g.ART_META[k])delete g.ART_META[k];if(g.V33B_BLADE)delete g.V33B_BLADE[k]}
const C8=g.C8;if(!C8||!C8.heroHit||!g.CP)return;
/* 승리·패배 결과 창 천천히: '전투 결과'·'패배' 창만 0.9초 뒤 0.6초 동안 서서히(그동안 누름 막음). 다른 창(메뉴 등)은 그대로 */
(function(){const css=document.createElement('style');css.textContent='.gm-modal.c9-slow{animation:c9fade .6s ease-out .9s both;pointer-events:none}.gm-modal.c9-slow.c9-on{pointer-events:auto}@keyframes c9fade{from{opacity:0}to{opacity:1}}';document.head.appendChild(css);
 const mo=new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1)continue;const el=n.classList&&n.classList.contains('gm-modal')?n:(n.querySelector&&n.querySelector('.gm-modal'));if(!el)continue;
  const cap=el.querySelector('.gm-cap');const t=cap&&cap.textContent.trim();if((t==='전투 결과'||t==='패배')&&document.querySelector('.b-pause')){el.classList.add('c9-slow');setTimeout(()=>el.classList.add('c9-on'),1500);(C9.log||[]).push({t:'slowResult',cap:t})}}});
 const go=()=>mo.observe(document.body,{childList:true,subtree:true});if(document.body)go();else addEventListener('DOMContentLoaded',go)})();
const CP=g.CP;const W=ms=>CP.wait(ms);
const C9=g.C9={log:[]};const note=(t,o)=>C9.log.push(Object.assign({t,at:Math.round(CP.clock?CP.clock.t:0)},o||{}));
const fxs=(key,o)=>{try{CP.FX.sprite(CP.layer,Object.assign({key},o))}catch(e){}};
const h0=C8.heroHit;
C8.heroHit=(a,tier,o,fx)=>{if(!a||a.cls!=='mage')return h0(a,tier,o,fx);o=o||{};const G0=CP.geo(a),w=G0.w,h=G0.h;const x0=a.x||0,y0=a.y||0;
 if(tier==='evade'){a.acting=true;a.pose('idle');
  /* 순간이동: 사라짐 → 뒤쪽 도착 섬광 → 나타남 → 원래 자리 섬광 → 복귀 */
  const bx=G0.c.x,by=G0.foot?G0.foot.y-h*.42:G0.c.y,back=Math.max(0,Math.min(w*.5,G0.c.x-w*.55));const fl=(x,ms)=>fxs('cp.fx.c9.blink',{x,y:by,size:h*.42,ms,s0:.7,s1:1.05,op:1});
  fl(bx,260);
  C8.pending=CP.tween(a,{alpha:0,sx:.6,sy:1.15},110,'in').then(()=>{a.x=x0-back;return W(120)})
   .then(()=>CP.tween(a,{alpha:1,sx:1,sy:1},100,'out')).then(()=>W(180)).then(()=>{fl(bx,280);return CP.tween(a,{alpha:0,sx:.6,sy:1.15},90,'in')})
   .then(()=>{a.x=x0;return W(80)}).then(()=>CP.tween(a,{alpha:1,sx:1,sy:1},100,'out')).then(()=>{if(!a.dead)a.pose('idle')});
  a.bright=0;note('blink',{tier});
  /* 기존 회피 소리만 (효과는 위 섬광) */ try{fx.evade({c:{x:-9999,y:-9999},h:0})}catch(e){}
  return 'evade'}
 if(tier!=='fail'){a.acting=true;const heavy=o.strength==='heavy';const k={great:.03,good:.045,normal:.06,slight:.08}[tier]||.06;
  a.pose('c9g1');
  C8.pending=W(70).then(()=>{a.pose('guard');fxs('cp.fx.c9.shield',{x:G0.c.x+w*.42,y:G0.c.y-h*.28,size:h*.62,ms:340,s0:.75,s1:1.08,op:1});
    try{fx.guard({hand:{x:-9999},c:{y:-9999},h:0})}catch(e){}
    return CP.tween(a,{x:x0-w*k*(heavy?1.5:1),sy:.97,sx:1.02},80,'out')}).then(()=>W(170)).then(()=>CP.tween(a,{x:x0,sy:1,sx:1},240,'out')).then(()=>{if(!a.dead)a.pose('idle')});
  a.bright=.15;CP.tween(a,{bright:0},200,'lin');note('guard',{tier});return 'guard'}
 /* 피격: 기존 연출(c8) 그대로 + 흰 번쩍임만 0.8 → 0.3 (기존 번쩍임 트윈은 건너뜀) */
 const tw=CP.tween;CP.tween=(t,p,...x)=>(t===a&&p&&Object.keys(p).length===1&&'bright' in p)?Promise.resolve():tw(t,p,...x);let r;try{r=h0(a,tier,o,fx)}finally{CP.tween=tw}
 a.bright=.3;CP.tween(a,{bright:0},200,'lin');note('hurt',{kind:r});return r};
g.C9_ART={A,FX};})(self);
