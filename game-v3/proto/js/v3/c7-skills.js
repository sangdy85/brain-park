/* 3-0-07 직업별 스킬 고유 모션 (2026-12-16, 사용자 검수 전 · 시험판 전용). ?c7=0 이면 이전 연출 그대로.
   방식: 기존 스킬 타임라인(acx-sk-*.js: 이펙트·효과음·타격 시점·피해 판정 연결)은 그대로 두고, 스킬마다
   - 몸 그림(핵심 자세)을 스킬 전용 자세로 바꿈 (MAP: 타임라인의 자세 이름 → c5/c7 그림)
   - 접근·복귀 이동을 3-0-05 달리기 프레임으로 (순간이동 대신 실제 이동)
   - 타임라인 구간을 이름으로 찾아 보완(HOOK) — 예: 섬광검 '순간이동 일섬' → 빠른 돌진.
   판정(T.res.hits·피해·횟수·MP·미니게임)은 손대지 않음. 이펙트 크기·위치는 캐릭터 키 비율(K.G) 기준. */
(function(g){'use strict';
if(/[?&]c7=0/.test(location.search))return;
const ACX=g.ACX,CP=g.CP;if(!ACX||!ACX.SKILLS||!g.C7_ART)return;const K=ACX.K;
const C7=g.C7=g.C7||{};C7.log=[];
const hasK=(cls,n)=>!!(g.CP_ART&&g.CP_ART[`cp.hero.${cls}.${n}`]);
/* 스킬별 자세 대응표: 기존 타임라인이 부르는 자세 이름 → 그림 키 꼬리(cp.hero.<직업>.<꼬리>) */
const MAP=C7.MAP={
 sword_x:{windup:'c5windup',slash:'c5strike',upswing:'c7xlow',follow:'c7xup',ready:'c5ready',idle:'c5ready',run:'c5run'},
 sword_earth:{raise:'c7jump',smash:'c7slam',ready:'c5ready',idle:'c5ready'},
 sword_flash:{ready:'c5ready',iai:'c5windup',lunge:'c7dash',flashEnd:'c7dash',sheathe:'c7sheathe',idle:'c5ready',run:'c5run'},
 archer_triple:/[?&]tri=0/.test(location.search)?{nock:'c5nock',draw:'c7quick',release:'c5release',ready:'c5ready',idle:'c5ready'}:{ready:'c5ready',idle:'c5ready'},   // 2026-12-18 사용자: 연속 쏘기 = 기본 공격 1.3배속 ×3 (c5-atk.js). c7quick 연결 끊음(그림은 남김)
 archer_rain:{skyAim:'c5full',ready:'c5release',idle:'c5ready'},
 archer_frozen:{ready:'c5ready',kneel:'c7kneel',kneelRelease:'c7kneel',idle:'c5ready'},
 tao_lotus:{ready:'c5gather',seal:'c7seal',push:'c5palm',idle:'c5ready'},
 tao_dragon:{talisman:'c5ready',flingTal:'c7throw',idle:'c5ready'},
 tao_taiji:{seal:'c7seal',gather:'c5gather',circle1:'c7circle',circle2:'c7throw',push:'c5palm',idle:'c5ready'},
 mage_fireball:{palmUp:'c5windup',throw:'c5strike',idle:'c5ready'},
 mage_bigfire:{raise:'c7sky',thrust:'c5strike',idle:'c5ready'},
 mage_meteor:{summon:'c7sky',plant:'c5follow',idle:'c5ready'},
};
C7.extend=(m)=>Object.assign(MAP,m);
const HOOK=C7.HOOK={};   // HOOK[skill][구간 이름] = (T,원래 함수) => ...
/* ---------- 자세 바꾸기 ---------- */
function setPose(H,tail){if(!tail)return false;if(!hasK(H.cls,tail))return false;H.pose(tail);C7.log.push([Math.round(CP.clock.t),H.cls,tail]);return true}
function patchHero(H){if(!H||H._c7p)return;H._c7p=1;const r0=H.rig,s0=H.rigSpring;
 H.rig=(pose,ms,ease)=>{const m=H._c7m;if(m&&m[pose]&&!(m[pose]==='c5run')&&setPose(H,m[pose]))return CP.wait(ms||0);return r0?r0(pose,ms,ease):CP.wait(ms||0)};
 H.rigSpring=(pose,o)=>{const m=H._c7m;if(m&&m[pose]&&setPose(H,m[pose]))return CP.wait((o&&o.ms)||0);return s0?s0(pose,o):CP.wait((o&&o.ms)||0)}}
/* ---------- 달리기(접근·복귀): 3-0-05 걷기 프레임을 이동 거리에 맞춰 넘김 ---------- */
const STRIDE=1.7;
const run0=K.run,back0=K.back;
K.run=async(T,H,to,ms,o)=>{const m=H&&H._c7m;if(!m||!m.run||!hasK(H.cls,'c5run1'))return run0(T,H,to,ms,o);o=o||{};
 const tag=(to.dx<0)?'c5back':'c5run';const hg=K.G(H);const dist=Math.hypot(to.dx,to.dy);const cyc=(g.C4_WALK&&g.C4_WALK[H.cls+'.walkR'])||{cyc:190,figH:417};const cycPx=cyc.cyc/cyc.figH*hg.h*STRIDE;
 const x0=H.x,y0=H.y;const st={k:0};let last=-1,dustT=0;H.acting=true;
 await CP.tween(st,{k:1},ms,o.ease||'io',{onK:k=>{H.x=x0+to.dx*k;H.y=y0+to.dy*k;const fi=Math.floor(dist*k/cycPx*8)%8;if(fi!==last){last=fi;setPose(H,tag+(fi+1))}
  if(CP.clock.t-dustT>100){dustT=CP.clock.t;const q=K.G(H);K.dust(q.foot.x,q.foot.y,{n:1,dir:to.dx>0?-2.7:-.4,spread:.6})}if(o.ghost&&ACX.rnd()<.35)ACX.ghost(H,{color:o.ghostColor||0x9fd8ff,alpha:.3,ms:180})}})};
K.back=async(T,ms,o)=>{const H=T&&T.hero;const m=H&&H._c7m;if(!m||!m.run||!hasK(H.cls,'c5back1')||(!H.x&&!H.y))return back0(T,ms,o);
 /* 복귀: 뛰어서 돌아오는 대신 걸어서(3-0-05 와 같음) */T.phase('return');H.facing='right';await K.run(T,H,{dx:-H.x,dy:-H.y},Math.max(ms||300,420));H.x=H.y=0;H.facing='right';
 const z0=H.el._z0||86;H.el.style.zIndex=z0;if(H.view)H.view.root.zIndex=z0;setPose(H,m.idle||'c5ready')};
/* ---------- 스킬 빌드 감싸기 ---------- */
function wrap(id){const d=ACX.SKILLS[id];if(!d||d._c7)return;const b0=d.build;d._c7=1;
 d.build=function(T,tl){const H=T.hero;patchHero(H);H._c7m=MAP[id]||null;if(H.rot)H.rot=0;
  const hk=HOOK[id];let tl2=tl;
  if(hk){tl2=Object.create(tl);tl2.at=(t,kind,label,fn,o)=>{const h=hk[label];return tl.at(t,kind,label,h?((...a)=>h(T,()=>fn&&fn(...a))):fn,o)}}
  const r=b0.call(this,T,tl2);
  /* 마지막에 원래 대기 자세로 되돌리고 대응표 해제 */
  return r}}
/* 다른 스킬(기본 공격 등) 시작·몬스터 턴에 대응표 해제 */
const def0=ACX.def;
function clearAll(){for(const id in ACX.SKILLS){const d=ACX.SKILLS[id];if(!d||d._c7c)continue;d._c7c=1;if(MAP[id])continue;const b=d.build;d.build=function(T,tl){if(T&&T.hero){T.hero._c7m=null;if(T.hero.rot)T.hero.rot=0}return b.call(this,T,tl)}}}
/* ---------- 섬광검: 순간이동 대신 빠른 돌진 ---------- */
HOOK.sword_flash={
 '순간이동 일섬':(T,f)=>{const H=T.hero,t=T.primary;f();H.alpha=1;setPose(H,'c7dash');const tg=K.G(t),hg=K.G(H);const dx=tg.box.x1+hg.w*.42-hg.foot.x+H.x;const x0=H.x;const st={k:0};
  let gk=0;CP.tween(st,{k:1},56,'in',{onK:k=>{H.x=x0+(dx-x0)*k;if(ACX.ghost&&k-gk>.3){gk=k;ACX.ghost(H,{color:0xbfe4ff,alpha:.45,ms:240})}}})},
 '칼 집어넣기':(T,f)=>{f();setPose(T.hero,'c7sheathe')},
 '복귀':(T,f)=>{T.hero.facing='right';return f()}};
/* ---------- 화살 비: 몸을 뒤로 젖혀 하늘로 조준(발 기준 회전) ---------- */
const lean=(H,deg,ms)=>CP.tween(H,{rot:deg},ms,'io');
HOOK.archer_rain={
 '하늘 겨누기':(T,f)=>{f();T.hero.rot=T.hero.rot||0;lean(T.hero,-18,200)},
 '복귀':(T,f)=>{lean(T.hero,0,160);return f()}};
function apply(){for(const id in MAP)wrap(id);clearAll()}
apply();g.addEventListener('load',apply);
/* ?c7fx=0 : 검수용 — 이펙트 층(궤적·충격·입자·빛·바닥 효과)을 숨기고 캐릭터·몬스터·투사체만 (몸 동작만 확인) */
if(/[?&]c7fx=0/.test(location.search)){C7.fx=false;setInterval(()=>{const A=g.ACX;const L=A&&A.L;if(!L)return;if(A.opts){A.opts.layers=Object.assign(A.opts.layers||{},{ground:false,backP:false,weapon:false,trail:false,impact:false,frontP:false})}for(const n of ['ground','backP','weapon','trail','impact','frontP'])if(L[n]){L[n].visible=false;L[n].alpha=0;L[n].renderable=false}if(A.backdrop)A.backdrop.renderable=false;if(A.bgLight)A.bgLight.renderable=false;if(L.screen){L.screen.renderable=false}},50)}
C7.apply=apply;})(self);
