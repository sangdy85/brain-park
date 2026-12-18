/* 전투 화면 — 디자인 리뉴얼 시안(D-06~D-08) + D-16~D-35 전투 연출 고도화.
   실제 RPG2 전투 엔진(BP2.BATTLE)·미니게임(BP2.MG2/MG2UI)·방어 판정(BP2.DEF)·보상(BP2.HUNT) 그대로.
   화면은 엔진 결과(피해·처치·방어 단계)를 연출만 한다. 공격 순서·피해량·보상·미니게임 판정을 바꾸지 않는다.
   연출: Skill Presentation Engine (js/combat/cp-engine.js) — 스킬별 전용 스크립트(cp-skills.js), 이펙트(cp-fx.js), 효과음(cp-sound.js). */
(function(g){
'use strict';
const {S,Q,$,$$,h,esc,sleep,art,has,box,snd,bgm,SCREENS,go,toast,modal}=g.DR;
const BP2=g.BP2,D=BP2.DATA,RNG=BP2.RNG,BATTLE=BP2.BATTLE,DEF=BP2.DEF,MG2=BP2.MG2,HUNT=BP2.HUNT;
const CP=g.CP;

/* ---- 그림 이름 ---- */
const MON_ART={slime:'slime',goblin:'goblin',skeleton:'skeletonSoldier',golem:'rockGolem',orc:'orc',goblinKing:'goblinKing'};
/* v3.0: EP1 시험 몬스터(ep1t_*)는 V3.monLook 대응표(기존 mon.* 그림)로 */
const monBase=id=>MON_ART[id]||(g.V3&&g.V3.monLook?g.V3.monLook(id):id);
const monSz=id=>CP.SIZE.mon[id]||(g.V3&&g.V3.monSize?g.V3.monSize(id):.36);
if(CP&&CP.FACE){CP.FACE['mon.wingWolf']=CP.FACE['mon.wingWolf']||'right';CP.FACE['mon.wyvern']=CP.FACE['mon.wyvern']||'right'}/* v3 육안 조사: 오른쪽을 보는 그림 */
const ATK_N={hop:['몸통 박치기','근접'],lunge:['돌진 공격','근접'],slam:['내려찍기','근접']};
const BOSS_ATK={goblinKing:['왕의 대지 강타','근접']};
/* 플레이어 자세: 새 전용 포즈(cp.hero.<직업>.<자세>) 우선, 없으면 기존 그림 */
const HERO_FALL={idle:['pose.hero.C.ready','hero.C'],dash:['hero.C.dash','pose.hero.C.evade'],evade:['pose.hero.C.evade'],hurt:['pose.hero.C.hurt'],guard:['pose.hero.C.guard'],win:['pose.hero.C.win'],faint:['pose.hero.C.faint'],
 cast:['hero.C.cast','pose.hero.C.charge'],charge:['pose.hero.C.charge','hero.C.cast'],special:['pose.hero.C.special']};
const CASTY=/raise|flick|palm|charge|call|circle|gather|lotus|talisman|taiji|sky|iai|aim|nock|draw/i;
function heroPose(cls,p){const c=`cp.hero.${cls}.${p}`;if(has(c))return c;if(has(`acx.hero.${cls}.${p}`))return `acx.hero.${cls}.${p}`;if(p==='dash'&&has(`cp.hero.${cls}.idle`)&&!HERO_FALL.dash.some(k=>has(k.replace('C',cls))))return `cp.hero.${cls}.idle`;
 const L=(HERO_FALL[p]||(CASTY.test(p)?HERO_FALL.cast:['hero.C.atk','pose.hero.C.attack2','hero.C.cast'])).map(k=>k.replace('C',cls));const f=L.find(has);if(f)return f;
 return has(`cp.hero.${cls}.idle`)?`cp.hero.${cls}.idle`:`hero.${cls}`}
const MON_FALL={idle:[],ready:['ready'],windup:['ready','special'],squash:['ready'],roar:['intro','special'],charge:['special','ready'],
 swing:['attack'],chop:['attack'],slam:['attack'],smash:['attack'],body:['attack'],jump:['attack'],punch:['attack'],rush:['attack'],attack:['attack'],hit:['hit'],hitBig:['hit'],down:['hit'],dizzy:['hit']};
function monPose0(id,p){const a=monBase(id);const c=`cp.mon.${a}.${p}`;if(has(c))return c;if(p==='idle')return `mon.${a}`;for(const q of (MON_FALL[p]||[p])){const k=`pose.mon.${a}.${q}`;if(has(k))return k}return `mon.${a}`}
/* 2026-12-15: 실제 채택된 그림·원래 방향·출처를 기록 (방향표 덤프: window.__bpFaceDump) */
const FACE_DUMP=g.__bpFaceDump={};
function monPose(id,p){const k=monPose0(id,p);const d=FACE_DUMP[id+'.'+p];if(!d||d.key!==k)FACE_DUMP[id+'.'+p]={key:k,native:CP.faceOf(k),src:CP.faceSrc?CP.faceSrc(k):'',expect:'left',flip:CP.flipFor?CP.flipFor(k,'left'):null};return k}
/* 영웅: cp.hero.<직업>.<자세> 다음 acx.hero.<직업>.<자세> (리그 임시 대체용 완성형 그림) */
const CAT_N={sub:'기본',main:'주',power:'강화',ult:'필살'};
const TIER_TXT={evade:'완벽 회피!',great:'멋진 방어!',good:'좋은 방어!',normal:'방어!',slight:'살짝 막음',fail:'방어 실패'};

/* ---- 전투 준비 (같은 씨앗 → 같은 몬스터 HP·같은 판정) ---- */
function setup(o){const seed=o.seed>>>0,cls=o.cls,ids=o.mons;const rh=RNG.seeded(seed^0x5bd1e995);
 const skills=D.SKILLS.filter(s=>s.cls===cls).map(s=>s.id);
 const monsters=ids.map((id,i)=>{const m=D.MONSTERS[id];const hp=RNG.int(rh,m.hp[0],m.hp[1]);return {uid:'m'+(i+1),id,hp,maxHp:hp}});
 const C=D.CLASSES[cls];
 const B=BATTLE.createBattle({rng:RNG.seeded(seed),player:{cls,hp:C.hp,maxHp:C.hp,weaponAtk:D.BASE_WEAPON_ATK,def:0,lv:1,name:C.n},skills,owned:skills,monsters,pickGame:()=>'mg2'});   // 기존 8종 미출제: 게임은 minigame() 에서 MG2.pick (신규 15종)
 return {B,seed,cls,skills,ids,hist:{},log:[]}}
g.DR_BATTLE_SETUP=setup;

/* ---- 배치 (D-19): 발 기준점 = 보이는 영역 아래, 크기 = 실제 보이는 높이. 몬스터 크기 순으로 깊이 배치 ---- */
/* 2026-12-15: 기준점 = 그림의 실제 접지점(CP.footOf, tools/ground/foot-anchors.py). 크기 규칙(보이는 높이 = H)은 기존 그대로.
   상자(터치 영역) = 보이는 영역, 상자 가운데 ↔ 접지점 차이 ax 는 CP.syncBox 가 --ax 로 (반전 방향 반영) */
function place(el,k,stageH,hFrac){const b=box(k),img=el.querySelector('.spr');const H=stageH*hFrac;/* 3차-0: rh(직업 기준 키) 있으면 자세마다 같은 배율 */const ih=H/(b.rh||b.h),iw=ih;const ft=CP.footOf(k,b);
 if(el.dataset.k!==k||img.style.height!==ih+'px'){img.src=art(k);img.style.height=ih+'px';img.style.width=iw+'px';img.style.left=(-ft.x*iw)+'px';img.style.top=(-ft.y*ih)+'px'}
 const vh=(ft.y-b.y0)*ih;el.style.setProperty('--vh',vh+'px');el.style.setProperty('--vw',(b.w*iw)+'px');el.dataset.k=k;el._m={b,iw,ih,fx:ft.x,fy:ft.y,ax:(b.cx-ft.x)*iw,vh};if(el._actor){el._actor.key=k;el._actor.apply()}}

/* 연출 설정 (저장: 이 시험판 전용 키, 게임 저장 자료와 무관) */
const FXS={get mode(){return localStorage.getItem('bp-cp-fx')||'full'},set mode(v){localStorage.setItem('bp-cp-fx',v)},
 get q(){return localStorage.getItem('bp-cp-q')||(Q.get('q')||((navigator.hardwareConcurrency||8)<=4?'mid':'high'))},set q(v){localStorage.setItem('bp-cp-q',v)}};
g.CP_FXS=FXS;
function applyFxOpts(){const m=Q.get('fxmode')||FXS.mode;CP.opts.q=Q.get('q')||FXS.q;CP.opts.rm=document.body.classList.contains('rm')||matchMedia('(prefers-reduced-motion: reduce)').matches||Q.get('rm')==='1';
 CP.opts.cutin=m==='full';CP.clock.rate=(m==='quick'?1.5:1)/S.speed;if(CP.layer){CP.layer.q=CP.opts.q;CP.layer.rm=CP.opts.rm;CP.layer.resize()}}

SCREENS.battle={leave(){if(g.__bpOffSA){g.__bpOffSA();g.__bpOffSA=null}CP.skip();CP.stop();if(g.ACX){try{g.ACX.unmount();g.ACX.FB&&g.ACX.FB.unloadAll()}catch(e){}}CP.actors=[];CP.layer=null;CP.cam.el=null},async enter(root,arg){arg=arg||{};g.__drResult=null;
 /* v3.0: arg.lab 이면 실제 시험 게임층(LAB) 전투 — 저장된 전투 기록을 다시 만들어 보여 주고, 행동은 LAB.act 로 (보상·게이지·중복 방지 그대로) */
 const V3=g.V3,LABM=!!(arg.lab&&V3);let view=LABM?V3.battleView():null;
 if(LABM&&(!view||!view.B)){root.innerHTML=`<div class="gm-frame" style="margin:20vh auto;max-width:520px;padding:1.4em;text-align:center"><b>진행 중인 전투가 없어요</b><p class="gm-sub">${view&&view.missing?'전투 자료(몬스터 원본)를 찾지 못했어요.':''}</p><button class="gm-btn" data-x>돌아가기</button></div>`;root.querySelector('[data-x]').onclick=()=>go('map');return}
 const st=LABM?{B:view.B,rec:view.rec,seed:0,cls:view.rec.p0.cls,skills:view.rec.skills.filter(id=>D.SKILL[id]&&D.SKILL[id].cat!=='super'),ids:view.rec.spawn.map(m=>m.id),hist:V3.mgHist(),log:[],pays:[],lvUp:null}
  :setup({seed:arg.seed!=null?arg.seed:S.seed,cls:arg.cls||S.cls,mons:arg.mons||['goblin','slime','skeleton']});let B=st.B;g.__dr={st,get B(){return B}};
 if(LABM&&view.rec.preTarget)B.setTarget(view.rec.preTarget);
 let tgtWant=B.target;/* 화면에서 고른 대상: LAB 은 행동마다 전투를 다시 만들므로 여기 기억해 두고 다시 맞춤 */
 function refresh(){if(!LABM)return;view=V3.battleView();if(!view||!view.B)return;B=view.B;st.rec=view.rec;if(tgtWant&&B.alive().some(m=>m.uid===tgtWant))B.setTarget(tgtWant);tgtWant=B.target}
 async function labAct(a){const v=V3.battleView();if(!v||!v.B)return null;const r=await V3.act(a,v.n,v.rec.bid);if(!r||r.ok===false){console.warn('[V3] act',a,r);toast('행동을 저장하지 못했어요 ('+(r&&r.why||'?')+')');refresh();return null}
  if(r.pays)st.pays.push(...r.pays);if(r.levelUp)st.lvUp=r.levelUp;st.last=r;refresh();return r}
 const bossB=B.mons.some(m=>D.MONSTERS[m.id]&&D.MONSTERS[m.id].boss);const bgk=arg.bg||(LABM&&V3.battleBg?(()=>{try{const h=V3.progress().hunt;const c=h&&V3.chOf(h.ch);return V3.battleBg(c?c.region:0,bossB)}catch(e){return 'bg.forest'}})():'bg.forest');const C=D.CLASSES[st.cls];
 const heroName=LABM&&view.rec.pilot?view.rec.pilot.name:C.n;
 root.innerHTML=`
 <div class="b-top v31-top">
  <div class="b-hero gm-frame thin"><div class="por"><img src="${LABM&&view.rec.pilot?`../game/lab/art/kael/kael-${st.cls}.webp`:art(`hero.${st.cls}`)}" alt=""></div>
   <div class="inf"><div class="nm"><b>${esc(heroName)}</b> <span class="lv">Lv.${B.player.lv}</span></div>
    <div class="gm-stat"><span>HP</span><div class="gm-bar hp" style="--bh:15px"><b></b><i></i><span class="t"></span></div><span>MP</span><div class="gm-bar mp" style="--bh:12px"><b></b><i></i><span class="t"></span></div></div>
    <div class="v3-hx"><span class="v3-exp" title="경험치"><i></i><b>EXP</b></span></div></div></div>
  <div class="b-foe gm-frame thin" hidden><div class="inf"><div class="nm"></div><div class="gm-bar mon" style="--bh:13px"><b></b><i></i><span class="t"></span></div><div class="sts"></div></div><div class="por"><img alt=""></div></div>
  <div class="v31-mid" aria-live="polite"><div class="v3-where">${esc(arg.where||'')}</div><div class="b-turn" data-side="me"><b class="tt"></b><span class="ts"></span></div></div>
  <div class="v31-right">${LABM&&V3.superOn&&V3.superOn()?`<span class="v3-sg" title="초필살기 게이지"><img src="${art('ui.star')}" alt=""><span class="sgw"><i></i></span><b>초필살 0/100</b></span>`:''/* 2026-12-16: 초필살기를 배우기 전(Lv45 3차 전직 전)에는 게이지를 보이지 않음 */}<button class="gm-ibtn b-pause" aria-label="전투 메뉴"><img src="${art('ui.settings')}" alt=""></button></div>
 </div>
 <div class="b-stage"><div class="b-world"><img class="b-bg" src="${art(bgk)}" alt=""><div class="b-grade"></div><div class="b-actors"></div><div class="b-fx"></div><div class="b-vig"></div></div>
  <div class="b-banner" aria-live="polite"></div><div class="v3-panel" hidden></div><button class="cp-skip" hidden aria-label="연출 건너뛰기">건너뛰기 ▶▶</button><div class="b-mg" hidden></div></div>
 <div class="b-cmd">
  <div class="b-status" aria-live="polite"><div class="b-tgt"><span class="k">대상:</span> <b class="nm"></b></div><i class="sep" aria-hidden="true">|</i><div class="b-hint"></div><div class="b-tlist" hidden></div></div>
  <div class="v3-cmd3" role="group" aria-label="전투 명령">
   <button class="v3-cmd" data-cmd="attack"><img src="${art('ui.attack')}" alt=""><span>공격</span></button>
   <button class="v3-cmd" data-cmd="skill"><img src="${art(has(`cp.icon.${st.skills[1]}`)?`cp.icon.${st.skills[1]}`:'ui.star')}" alt=""><span>스킬</span></button>
   <button class="v3-cmd" data-cmd="item"><img src="${art('ui.bag')}" alt=""><span>아이템</span></button></div>
  <div class="b-def" hidden><div class="dl"></div><div class="dg"><div class="zones"></div><i class="ptr"></i></div><button class="gm-btn lg b-press"><img class="ic" src="${art('ui.defense')}" alt="">방어!</button></div>
 </div>`;
 const stage=$('.b-stage',root),actors=$('.b-actors',root),fx=$('.b-fx',root),world=$('.b-world',root);
 /* 연출 층: 무대 안 캔버스 2장 (뒤·앞) + 카메라 = 무대 층 */
 CP.layer=CP.Layer(world);CP.cam.el=world;applyFxOpts();CP.start();
 const heroEl=h(`<div class="actor hero" data-uid="hero"><div class="shadow"></div><div class="body"><img class="spr" alt="${esc(C.n)}"><img class="wpn" alt="" hidden></div></div>`);actors.appendChild(heroEl);
 const monEls={};B.mons.forEach((m,i)=>{const boss=!!D.MONSTERS[m.id].boss;const el=h(`<button class="actor mon${boss?' boss':''}" data-uid="${m.uid}" aria-label="${esc(m.n)} 공격 대상으로 고르기"><div class="shadow"></div><div class="tgt"><i class="ring"></i><i class="arw"></i></div><div class="body"><img class="spr" alt=""></div>
  <div class="tag"><i class="sel"></i><span class="n">${boss?'<i class="boss-crown">BOSS</i> ':''}${esc(m.n)} <small>Lv.${m.lv}</small> <small class="hpt">HP ${m.hp}/${m.maxHp}</small></span><div class="gm-bar mon" style="--bh:9px"><b></b><i></i></div><span class="ice" hidden><img src="${art('ui.freeze')}" alt="결빙"></span></div></button>`);
  actors.appendChild(el);monEls[m.uid]=el;el.addEventListener('click',()=>{if(lock||B.phase!=='player')return;if(B.setTarget(m.uid)){tgtWant=m.uid;snd('ui.click');sync()}})});
 const portrait=a=>`<img src="${art(a)}" alt="">`;
 let lock=false,mobile=false,SH=300,pendingLayout=false,tlFlips=0;
 const stageH=()=>SH;
 const heroFrac=()=>mobile?CP.SIZE.heroMobile:CP.SIZE.hero*.82;   /* v3.1: 가로 전장에서 영웅 키 ≈ 전장의 50% 이하 */
 const monFrac=(m,el)=>monSz(m.id)*(el._d||1)*(el._s||1)*(D.MONSTERS[m.id].boss?1.05:1);
 /* 2026-12-15 Android 교정: 지면 기준 배치
    1) 사용 가능한 사각형 = 위 HUD 아래 ~ 상태줄 위 (좌우 안전 여백 안). HUD·조작부 높이를 먼저 주고 남는 곳이 무대.
    2) 배경 구도(CP.stageComp): 바닥이 그 사각형 안에 보이게. DOM 배경·PixiJS 배경이 같은 값(CP.comp).
    3) 편성 [x(몬스터 구역 안 비율), d(바닥 깊이: 0 뒤 ~ 1 앞)]: 1 = 오른쪽 가운데, 2 = 대각선, 3 = 삼각형(앞 1·뒤 2), 4 = 두 줄,
       5 이상 = 뒤 ceil(n/2)·앞 나머지 엇갈림 (3자리 위치를 다시 쓰지 않음).
    4) 충돌 검사: 몸(보이는 영역 = 터치 상자)·이름표(작은 화살표·HP 포함)·영웅 몸·사용 사각형 밖.
       간격 → 깊이 → 크기 순으로 바꿔 보고, 그래도 겹치거나 많이 줄면 작은 대상 목록(.b-tlist)을 띄운다.
    5) 깊이 순서(z) = 발 y. 공격·연출 중에는 다시 배치하지 않고 차례 경계에서 (requestLayout → sync). */
 const LAY=g.BP_BATTLE_LAYOUT||{};/* B 트랙 B-R06: 배치 연결점 (없으면 기존 값 그대로) */
 const FORM=LAY.form||{1:[[.55,.55]],2:[[.22,.92],[.84,.18]],3:[[.50,.96],[.10,.10],[.90,.10]],4:[[.10,.06],[.64,.06],[.36,.96],[.92,.96]]};
 function formFor(n){if(FORM[n])return FORM[n];const back=Math.ceil(n/2),front=n-back,L=[];
  for(let i=0;i<back;i++)L.push([i/(back-1),.04]);for(let i=0;i<front;i++)L.push([(i+.5)/back+(front<back?.5/back:0),.98]);return L}
 const cssPx=n=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue(n))||0;
 function hudRect(){const t=$('.b-top',root);const r=t.getBoundingClientRect();let b=r.bottom;for(const e of t.children){if(e.hidden)continue;const q=e.getBoundingClientRect();if(q.height>0)b=Math.max(b,q.bottom)}return {bottom:b,top:r.top}}
 function usable(){const sr=stage.getBoundingClientRect();const tr=hudRect();const s2=$('.b-status',root).getBoundingClientRect();
  const W=world.clientWidth||sr.width,H=world.clientHeight||sr.height;const ks=sr.height/(stage.offsetHeight||sr.height)||1;/* 화면 전환 중 확대·축소(transform)가 있어도 레이아웃 좌표로 */
  const tb=$('.b-turnbar',root);/* v3.1: 턴 표시는 위 HUD 안 (따로 아래로 내려오지 않음) */const tbB=tb?(tb.getBoundingClientRect().bottom-sr.top)/ks:0;/* 턴 표시(위 가운데) 아래부터 무대 */
  return {W,H,top:Math.max(0,(tr.bottom-sr.top)/ks,tbB)+4,bottom:Math.min(H,(s2.top-sr.top)/ks)-2,left:cssPx('--sa-l')+6,right:W-cssPx('--sa-r')-6}}
 const ovl=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
 const area=a=>Math.max(0,a.r-a.l)*Math.max(0,a.b-a.t);
 const outA=(a,U)=>area(a)-ovl(a,{l:U.left,r:U.right,t:U.top,b:U.bottom});
 /* 그림 k 를 발(x,y)·높이배율 frac 으로 놓았을 때의 보이는 상자 (place·CP.syncBox 와 같은 식) */
 function geomOf(k,x,y,frac,facing){const b=box(k);const ih=SH*frac/(b.rh||b.h);const ft=CP.footOf(k,b);const vw=b.w*ih,vh=(ft.y-b.y0)*ih;
  const ax=(b.cx-ft.x)*ih*(CP.flipFor&&CP.flipFor(k,facing)?-1:1);const cx=x+ax;return {l:cx-vw/2,r:cx+vw/2,t:y-vh,b:y,cx}}
 function tagRect(body,tag){const w=tag.offsetWidth||80,h=tag.offsetHeight||30;return {l:body.cx-w/2,r:body.cx+w/2,t:body.t-4-h,b:body.t-4}}
 function layout(){pendingLayout=false;g.__bpLayoutN=(g.__bpLayoutN||0)+1;const U=usable();if(U.bottom-U.top<60||U.right-U.left<60)return;
  const uw=U.right-U.left,uh=U.bottom-U.top;mobile=uw/uh<1.05;
  SH=mobile?Math.min(uh,uw*1.25):Math.min(uh*1.5,uw*.62);/* 가로: 바닥 띠가 낮아 그림 기준 높이를 넉넉히 주고 충돌 검사가 줄임 */
  /* 배경 구도 */
  const comp=CP.stageComp(U.W,U.H,U,bgk,mobile);comp.W=U.W;comp.H=U.H;CP.comp=comp;
  const bgEl=$('.b-bg',root);bgEl.classList.add('comp');Object.assign(bgEl.style,{left:comp.ox+'px',top:comp.oy+'px',width:comp.iw+'px',height:comp.ih+'px'});
  stage.style.setProperty('--ground-fill',comp.fill);stage.style.setProperty('--hud-b',U.top+'px');stage.style.setProperty('--stage-mid',Math.round(U.top+(U.bottom-U.top)*.42)+'px');
  const gT=Math.max(comp.gTop,U.top+uh*.18),gB=Math.max(gT+20,Math.min(comp.gBot,U.bottom)-4);
  const footY=d=>gT+(gB-gT)*(.06+.88*d);
  /* 영웅: 왼쪽 앞 */
  let hx=Math.max(comp.xL,U.left)+uw*(LAY.heroX!=null?LAY.heroX:(mobile?.17:.16)),hy=footY(.86);if(LAY.fit){const q=LAY.fit(hx,hy,comp);hx=q.x;hy=q.y}/* B-R11 연결점 */
  heroEl.style.left=hx+'px';heroEl.style.top=hy+'px';
  const hk=heroEl.dataset.k||heroPose(st.cls,'idle');place(heroEl,hk,SH,heroFrac());wpn();
  const heroR=geomOf(hk,hx,hy,heroFrac(),'right');
  /* 몬스터 구역 (발 가운데 기준) */
  const zL=Math.max(heroR.r+uw*.04,U.left+uw*(LAY.zoneL!=null?LAY.zoneL:(mobile?.40:.38))),zR=Math.max(zL+10,Math.min(comp.xR,U.right)-uw*(LAY.zoneR!=null?LAY.zoneR:(mobile?.13:.10)));
  const n=B.mons.length,F=formFor(n);
  const big=m=>monSz(m.id)+(D.MONSTERS[m.id].boss?1:0);
  const bySize=B.mons.map((m,i)=>i).sort((a,b)=>big(B.mons[b])-big(B.mons[a]));
  const frontFirst=F.map((p,i)=>i).sort((a,b)=>F[b][1]-F[a][1]);
  const asgs=[frontFirst,frontFirst.slice().reverse()];
  const tags=B.mons.map(m=>monEls[m.uid].querySelector('.tag'));
  function trial(spread,dk,s,asg){const out=[];let pen=0;const zw=(zR-zL)*spread,zl=Math.max(heroR.r+4,zR-zw),zr=zR;
   bySize.forEach((mi,j)=>{const m=B.mons[mi],el=monEls[m.uid],p=F[asg[j]]||[.5,.5];const d=Math.max(0,Math.min(1,.5+(p[1]-.5)*dk));
    let x=zl+(zr-zl)*p[0];let y=footY(d);if(LAY.fit){const q=LAY.fit(x,y,comp);x=q.x;y=q.y}/* B-R11 연결점: 배경별 공터 안으로 */const depth=.86+.14*d;const k=el.dataset.k||monPose(m.id,'idle');
    const frac=monSz(m.id)*depth*s*(D.MONSTERS[m.id].boss?1.05:1);let body=geomOf(k,x,y,frac,'left');let tg=tagRect(body,tags[mi]);
    /* 깊이 조정: 이름표가 위 HUD 에 닿으면 발을 바닥 앞쪽으로 내림 (바닥 안에서만) */
    if(tg.t<U.top){y=Math.min(gB,y+(U.top-tg.t));body=geomOf(k,x,y,frac,'left');tg=tagRect(body,tags[mi])}
    /* 가로 조정: 이름표가 화면 옆으로 나가면 안쪽으로 */
    {const dx=tg.r>U.right?U.right-tg.r:tg.l<U.left?U.left-tg.l:0;if(dx){x+=dx;body=geomOf(k,x,y,frac,'left');tg=tagRect(body,tags[mi])}}
    out.push({mi,x,y,depth,s,body,tg})});
   const all=out.concat([{hero:1,body:heroR,tg:null}]);
   for(const a of out){pen+=outA(a.tg,U)*4+outA({l:a.body.l,r:a.body.r,t:Math.max(a.body.t,U.top),b:a.body.b},U)*2}
   for(let i=0;i<all.length;i++)for(let j=0;j<all.length;j++){if(i===j)continue;const A=all[i],Bq=all[j];
    if(A.tg){pen+=ovl(A.tg,Bq.body)*3;if(Bq.tg&&j>i)pen+=ovl(A.tg,Bq.tg)*6}
    if(j>i){const o=ovl(A.body,Bq.body);if(A.hero||Bq.hero)pen+=o*2;else{const lim=.15*Math.min(area(A.body),area(Bq.body));if(o>lim)pen+=o-lim}}}
   return {out,pen}}
  let best=null;
  search:for(const s of [1,.92,.85,.78,.72,.66])for(const spread of [1,1.15,1.3])for(const dk of [1,.85])for(const asg of asgs){const r=trial(spread,dk,s,asg);r.key=[s,spread,dk,asg===asgs[0]?'bigFront':'bigBack'];
   if(!best||r.pen<best.pen-.5)best=r;if(r.pen<=0.5){best=r;break search}}
  for(const o of best.out){const m=B.mons[o.mi],el=monEls[m.uid];el._d=o.depth;el._s=o.s;el.style.left=o.x+'px';el.style.top=o.y+'px';
   el.style.zIndex=el._z=Math.round(o.y/U.H*100);if(el._actor)el._actor._z=el._z;place(el,el.dataset.k||monPose(m.id,'idle'),SH,monFrac(m,el))}
  heroEl.style.zIndex=heroEl._z0=Math.max(1,Math.round(hy/U.H*100));if(heroEl._actor)heroEl._actor._z=heroEl._z0;
  const tl=$('.b-tlist',root);const want=best.pen>0.5||n>=5;
  if(tl.hidden===want&&tlFlips<3){tlFlips++;tl.hidden=!want;renderTlist();requestAnimationFrame(()=>layout())}
  g.__bpLayout={U,comp,SH,mobile,pen:best.pen,key:best.key,tlist:!tl.hidden,hero:{x:hx,y:hy,z:heroEl._z0,body:heroR},
   mons:best.out.map(o=>{const m=B.mons[o.mi];return {uid:m.uid,id:m.id,x:o.x,y:o.y,z:monEls[m.uid]._z,s:o.s,d:o.depth,body:o.body,tag:o.tg}})};
  CP.layer&&CP.layer.resize();if(g.ACX&&g.ACX.active)try{g.ACX.resize()}catch(e){}}
 /* 공격·연출·몬스터 차례 중에는 미뤘다가 차례 경계(sync)에서 다시 배치 */
 let rlT=0;function requestLayout(){if(!root.isConnected)return;if(lock||(CP.busy&&CP.busy())||B.phase==='monster'||B.phase==='minigame'){pendingLayout=true;clearTimeout(rlT);rlT=setTimeout(requestLayout,250);return}tlFlips=0;layout()}
 function renderTlist(){const tl=$('.b-tlist',root);if(tl.hidden){tl.innerHTML='';return}
  tl.innerHTML=B.mons.map(m=>`<button data-uid="${m.uid}" aria-label="${esc(m.n)} 공격 대상으로 고르기">${esc(m.n)}</button>`).join('');
  $$('button',tl).forEach(b=>b.addEventListener('click',()=>{if(lock||B.phase!=='player')return;if(B.setTarget(b.dataset.uid)){tgtWant=b.dataset.uid;snd('ui.click');sync()}}));syncTlist()}
 /* 턴 표시 (2026-12-15 시안 일치): 위 가운데 · 내 차례 파랑 / 몬스터 차례 빨강 · 진행 상태(공격 준비·미니게임·스킬 발동·몬스터 공격 준비·방어·몬스터 공격) · 차례가 바뀔 때 뒤집히며 바뀜 */
 let stg=null;
 function setStg(t,side){stg=t?{t,side,turn:stg&&stg.side===side?stg.turn:B.turn}:null;turnView();statusView()}/* 몬스터 공격 연출이 끝날 때까지 턴 숫자 유지 */
 function turnView(){const el=$('.b-turn',root);if(!el)return;const P_=B.phase;
  const side=stg?stg.side:(P_==='monster'?'foe':P_==='win'?'win':P_==='lose'?'lose':'me');
  const txt=stg?stg.t:P_==='player'?'내 차례':P_==='monster'?'몬스터 차례':P_==='minigame'?'미니게임':P_==='win'?'승리!':'패배';
  $('.tt',el).textContent=`${stg?stg.turn:B.turn}턴`;const ts=$('.ts',el);if(ts.textContent!==txt){ts.textContent=txt;el.classList.remove('tick');void el.offsetWidth;el.classList.add('tick')}
  if(el.dataset.side!==side){const was=el.dataset.side;el.dataset.side=side;if(was){el.classList.remove('swap');void el.offsetWidth;el.classList.add('swap')}}
  el.dataset.ph=side==='me'?'me':'foe'}
 function syncTlist(){$$('.b-tlist button',root).forEach(b=>{const m=B.mons.find(x=>x.uid===b.dataset.uid);b.classList.toggle('on',m.uid===B.target&&B.phase==='player'&&!lock);b.disabled=!!m.dead})}
 /* 기존 무기 겹침 그림: 새 전용 포즈(무기를 든 그림)가 있으면 쓰지 않음 */
 function wpn(){const w=heroEl.querySelector('.wpn');const k=heroEl.dataset.k||'';if(k.startsWith('cp.')||st.cls!=='sword'||!has('item.weapon.sword.1')){w.hidden=true;return}const H=parseFloat(heroEl.style.getPropertyValue('--vh'))||100;
  const pose=/atk|attack|dash/.test(k)?'atk':'idle';w.hidden=false;w.src=art('item.weapon.sword.1');const s=H*.62;w.style.width=s+'px';w.style.height=s+'px';
  w.style.left=(pose==='atk'?H*.05:H*.10)+'px';w.style.top=(pose==='atk'?-H*.86:-H*.80)+'px';w.style.transform=pose==='atk'?'rotate(55deg)':'rotate(8deg)'}
 const setPose=(el,k)=>{const sh=stageH();const uid=el.dataset.uid;
  if(uid==='hero'){place(el,k,sh,heroFrac());wpn()}else{const m=B.mons.find(x=>x.uid===uid);place(el,k,sh,monFrac(m,el))}};
 {const ro=root._bpRO=new ResizeObserver(()=>requestLayout());const bb={box:'border-box'};ro.observe(stage,bb);ro.observe($('.b-top',root),bb);ro.observe($('.b-cmd',root),bb)}/* 위 HUD·아래 조작부 높이가 바뀌어도 다시 배치 */addEventListener('bp:safearea',requestLayout);
 g.__bpOffSA=()=>removeEventListener('bp:safearea',requestLayout);layout();
 /* 연출 주체 */
 const heroA=CP.Actor(heroEl,{kind:'hero',cls:st.cls,facing:'right',poseKey:p=>heroPose(st.cls,p),setPose});heroEl._actor=heroA;
 const monA={};B.mons.forEach(m=>{const el=monEls[m.uid];monA[m.uid]=CP.Actor(el,{kind:'mon',mon:m.id,facing:'left',poseKey:p=>monPose(m.id,p),setPose});el._actor=monA[m.uid];monA[m.uid]._z=el._z;monA[m.uid].m=m});
 CP.actors=[heroA,...Object.values(monA)];CP.actors.forEach(a=>a.apply());
 CP.preload(Object.keys(CP.ART).filter(k=>k.startsWith('cp.fx.')||k.startsWith('cp.prop.')||k.startsWith(`cp.cut.${st.cls}.`)));
 /* D-36~55 고급 연출 렌더러 (PixiJS WebGL). 안 되면(WebGL 없음·꺼짐) 기존 연출 그대로 */
 if(g.ACX&&g.ACX.opts.on){try{const ok=await g.ACX.mount(world,stage,art(bgk));if(ok){CP.cam.el=null;world.style.transform='';await g.ACX.preloadBattle(st.cls,B.mons.map(m=>m.id),CP.actors);g.ACX.bind(CP.actors)}}catch(e){console.error('[ACX] mount',e);try{g.ACX.unmount()}catch(_){}CP.cam.el=world}}
 /* ===== v3.0 전투 명령: 공격 | 스킬 | 아이템 (PHASE 08·11) =====
    공격 = 기존 보조(sub) 기술 목록(내부 미니게임 난이도 support 유지) · 스킬 = 주·강화·필살기·특수1·특수2 탭 + 초필살기 게이지(따로)
    패널은 무대 아래쪽에 겹쳐 열리고 안에서만 스크롤. 열기·닫기·취소는 턴·MP 에 영향 없음. 기술 확정 → 대상 재확인 → 미니게임 */
 const skills=st.skills.map(id=>D.SKILL[id]);
 const skIcon=s=>has(`cp.icon.${s.id}`)?`cp.icon.${s.id}`:(s.fx&&has(`fx.${s.cls}.${s.fx.d}`)?`fx.${s.cls}.${s.fx.d}`:(has(`fx.${s.cls}.10`)&&s.cat==='super'?`fx.${s.cls}.10`:'ui.attack'));
 const PN=$('.v3-panel',root);let panel=null;
 const TABS=[['main','주'],['enhance','강화'],['finisher','필살기'],['special1','특수1'],['special2','특수2']];
 const TIERN={support:'기본 공격군(기존 보조) 난이도',main:'주 스킬 난이도',enhance:'강화 난이도',finisher:'필살기 난이도'};
 function views(){if(LABM){const d=V3.read();return V3.skillViews(d,B,st.rec)}
  /* 디자인 시안 전투(?s=battle): 이 직업 기본 4기술 */
  return skills.map((s,i)=>{const u=B.canUse(s.id);return {skillId:s.id,commandGroup:({sub:'attack',main:'main',power:'enhance',ult:'finisher'})[s.cat],originalSkillType:s.cat,minigameTier:({sub:'support',main:'main',power:'enhance',ult:'finisher'})[s.cat],acquired:true,usable:u.ok,unavailableReason:u.ok?null:(u.why==='mana'?'MP 부족':'사용할 수 없음'),name:s.n,desc:s.desc||'',dmg:s.dmg,crit:s.crit,target:s.aoe||s.rain?'광역':s.volley?'연속 (대상 수에 따라 나눔)':'단일',status:s.status||null,mp:u.cost!=null?u.cost:null,order:i,recent:0}})}
 const sgVal=()=>{if(!LABM)return 0;const d=V3.read();return d&&d.sg?d.sg.g|0:0};
 function aoeTxt(s){if(!s)return '';if(s.aoe&&s.aoe.type==='pct')return Object.entries(s.aoe.pct).map(([n,p])=>`${n}마리일 때 ${Math.round(p*100)}%`).join(' · ');if(s.aoe&&s.aoe.type==='split')return '대상 수만큼 나눠 맞힘';if(s.rain)return '모든 몬스터';if(s.volley)return Object.entries(s.volley.shots).map(([n,a])=>`${n}마리: ${a.join('+')}발`).join(' · ');return ''}
 function card(v){const s=D.SKILL[v.skillId];const mp=v.mp!=null&&v.mp>0?`MP ${v.mp}`:(v.originalSkillType==='sub'?'MP 0':v.originalSkillType==='super'?'게이지':'MP 0');
  return `<button class="v3-sk ${v.usable?'':'off'} ${panel&&panel.sel===v.skillId?'sel':''}" data-sk="${v.skillId}" aria-label="${esc(v.name)}${v.usable?'':' (사용 불가: '+esc(v.unavailableReason||'')+')'}">
   <span class="ic"><img src="${art(skIcon(s))}" alt="">${v.acquired?'':`<img class="lk" src="${art('ui.lock')}" alt="잠김">`}</span><b class="n">${esc(v.name)}</b>
   <span class="meta"><i class="mp ${v.mp>0?'blue':''}">${mp}</i><i class="tg">${esc(v.target)}</i></span>${v.usable?'':`<span class="why">${esc(v.unavailableReason||'사용할 수 없음')}</span>`}</button>`}
 function detail(v){if(!v)return `<div class="v3-det empty">기술을 누르면 자세한 정보가 나와요. 한 번 더 누르거나 <b>사용하기</b>를 누르면 사용해요.</div>`;const s=D.SKILL[v.skillId];const tg=B.mons.find(m=>m.uid===B.target&&!m.dead);
  const dmg=s.dmg?`${s.dmg[0]}${s.dmg[1]!==s.dmg[0]?'~'+s.dmg[1]:''}`:'-';const cr=s.crit?`${s.crit[0]}${s.crit[1]!==s.crit[0]?'~'+s.crit[1]:''}`:'없음';
  const stTxt=s.status&&s.status.freeze?`결빙 ${Math.round(s.status.freeze*100)}% (엔진 규칙)`:'없음';const ao=aoeTxt(s);
  return `<div class="v3-det"><div class="dh"><img src="${art(skIcon(s))}" alt=""><div><b>${esc(v.name)}</b><small>${esc(V3?V3.GROUP_N[v.commandGroup]:v.commandGroup)}${v.originalSkillType==='sub'?' · 기존 보조 기술':''}</small></div>
   <button class="gm-btn v3-use" ${v.usable&&!lock&&B.phase==='player'?'':'disabled'}>사용하기</button></div>
   <p class="ds">${esc(v.desc||'')}</p>
   <dl><dt>기본 피해</dt><dd>${dmg}${s.cat==='super'?' (시험 자료: 필살기 × 2)':''}</dd><dt>치명타 피해</dt><dd>${cr}</dd><dt>MP</dt><dd>${v.mp>0?v.mp:(s.cat==='sub'?'0 (기존 보조 정책)':s.cat==='super'?'0 · 게이지 100 필요':'0')}</dd>
   <dt>대상</dt><dd>${esc(v.target)}${ao?` · ${esc(ao)}`:''}${tg?` · 지금 대상: <b>${esc(tg.n)}</b>`:''}</dd><dt>상태이상</dt><dd>${stTxt}</dd>
   <dt>발동 조건</dt><dd>두뇌 미니게임 (${esc(TIERN[v.minigameTier]||'')})${s.cat==='sub'?' · 기본 공격군':''}</dd></dl>${v.usable?'':`<p class="why">사용할 수 없어요: ${esc(v.unavailableReason||'')}</p>`}</div>`}
 function renderPanel(){if(!panel){PN.hidden=true;PN.innerHTML='';return}PN.hidden=false;{const cmd=$('.b-cmd',root),top=$('.b-top',root),sr=stage.getBoundingClientRect();const cr=cmd.getBoundingClientRect(),tr=hudRect();PN.style.bottom=Math.max(8,sr.bottom-cr.top+6)+'px';PN.style.maxHeight=Math.max(120,(cr.top-tr.bottom-6)*(innerHeight>innerWidth?.9:1))+'px'}PN.dataset.kind=panel.kind;$$('.v3-cmd',root).forEach(b=>b.classList.toggle('on',b.dataset.cmd===panel.kind));
  const close=`<button class="v3-x" data-pn="close" aria-label="닫기">✕ 취소</button>`;
  if(panel.kind==='item'){const d=LABM?V3.read():null;const pots=d&&d.labPotions?Object.entries(d.labPotions).filter(([k,n])=>n>0):[];const SHP=g.BP2.LAB_SHOP;
   PN.innerHTML=`<div class="v3-ph"><b>아이템</b>${close}</div><div class="v3-item-msg"><img src="${art('ui.bag')}" alt=""><div><b>전투 중 사용할 수 있는 아이템이 없습니다.</b><p>물약은 전투 종료 후 다음 전투 전에 사용할 수 있습니다.</p></div></div>
    <div class="v3-list">${pots.length?pots.map(([k,n])=>{const p=SHP&&SHP.potionOf(k);return `<span class="v3-sk off"><span class="ic"><img src="${art(/mp/.test(k)?'item.pot.mp':'item.pot.s')}" alt=""></span><b class="n">${esc(p?p.n:k)}</b><span class="meta"><i>${n}개</i></span><span class="why">전투 중 사용 불가</span></span>`}).join(''):'<p class="gm-sub" style="margin:.4em">가진 물약이 없어요.</p>'}</div>`;return}
  const all=views();let list;
  if(panel.kind==='attack')list=V3?V3.sortViews(all.filter(v=>v.commandGroup==='attack')):all.filter(v=>v.commandGroup==='attack');
  else list=(V3?V3.sortViews(all.filter(v=>v.commandGroup===panel.tab)):all.filter(v=>v.commandGroup===panel.tab));
  const sel=all.find(v=>v.skillId===panel.sel)||null;const sup=all.find(v=>v.commandGroup==='super');const sp=V3&&LABM?V3.specials(V3.read()):{special1:null,special2:null};
  const tabs=panel.kind==='skill'?`<div class="v3-tabs" role="tablist">${TABS.map(([k,n])=>{const c=all.filter(v=>v.commandGroup===k).length;return `<button role="tab" data-tab="${k}" class="${panel.tab===k?'on':''}" aria-selected="${panel.tab===k}">${n}<small>${c}</small></button>`}).join('')}</div>`:'';
  const supRow=panel.kind==='skill'&&sup&&sup.acquired?`<div class="v3-super ${sup.usable?'ready':''}">${g.DR.has('icon.super_'+st.cls)?`<img class="sic" src="${art('icon.super_'+st.cls)}" alt="">`:''}<span class="lb">초필살기</span><span class="gg"><i style="width:${Math.min(100,sgVal())}%"></i><b>${sgVal()}/100</b></span><button class="gm-btn sm" data-sk-use="${sup.skillId}" ${sup.usable&&!lock?'':'disabled'}>${sup.usable?'발동':'게이지 부족'}</button></div>`:'';
  const empty=panel.kind==='skill'&&(panel.tab==='special1'||panel.tab==='special2')&&!list.length?`<div class="v3-empty"><img src="${art('ui.lock')}" alt=""><div><b>${panel.tab==='special1'?'특수스킬 1':'특수스킬 2'} · 미획득</b><p>기존 스킬 원본에 이 분류로 연결된 기술이 아직 없어요. (새 기술을 만들지 않음 · 보고서 '분류 필요 기술' 참고)</p></div></div>`:(!list.length?'<p class="gm-sub" style="margin:.6em">이 분류에 획득한 기술이 없어요.</p>':'');
  PN.innerHTML=`<div class="v3-ph"><b>${panel.kind==='attack'?'공격 기술':'스킬'}</b>${tabs}${close}</div>${supRow}<div class="v3-body"><div class="v3-list">${list.map(card).join('')}${empty}</div>${detail(sel)}</div>`;
  const ls=$('.v3-list',PN);if(ls)ls.scrollTop=panel.scroll||0}
 function openPanel(kind){if(panel&&panel.kind===kind){closePanel();snd('ui.cancel');return}snd('ui.open');panel={kind,tab:(panel&&panel.tab)||'main',sel:null};renderPanel()}
 function closePanel(){panel=null;renderPanel();$$('.v3-cmd',root).forEach(b=>b.classList.remove('on'))}
 PN.addEventListener('click',e=>{const x=e.target.closest('[data-pn="close"]');if(x){snd('ui.cancel');closePanel();return}
  const t=e.target.closest('[data-tab]');if(t){panel.tab=t.dataset.tab;panel.sel=null;snd('ui.tab');renderPanel();return}
  const su=e.target.closest('[data-sk-use]');if(su){useSkill(su.dataset.skUse);return}
  const u=e.target.closest('.v3-use');if(u&&panel&&panel.sel){useSkill(panel.sel);return}
  const c=e.target.closest('[data-sk]');if(c){const id=c.dataset.sk;const ls=$('.v3-list',PN);panel.scroll=ls?ls.scrollTop:0;if(panel.sel===id){const v=views().find(x=>x.skillId===id);if(v&&v.usable){useSkill(id);return}}panel.sel=id;snd('ui.click');renderPanel()}});
 $$('.v3-cmd',root).forEach(b=>b.addEventListener('click',()=>{if(lock&&b.dataset.cmd!=='item')return;if(B.phase!=='player'&&b.dataset.cmd!=='item')return;openPanel(b.dataset.cmd)}));
 function syncCmd(){const myT=!lock&&B.phase==='player';$$('.v3-cmd',root).forEach(b=>{b.disabled=b.dataset.cmd==='item'?false:!myT});
  const sv=sgVal();const sg=$('.v3-sg',root);if(sg){sg.querySelector('i').style.width=Math.min(100,sv)+'%';sg.querySelector('b').textContent=`초필살 ${sv}/100`;sg.classList.toggle('full',sv>=100)}
  const ex=$('.v3-exp',root);if(ex&&LABM){const d=V3.read();const p=V3.expPct(d);ex.querySelector('i').style.width=p+'%';ex.querySelector('b').textContent=`EXP ${p}%`}
  if(panel&&!lock)renderPanel();if(lock&&panel)closePanel()}
 /* 상태 갱신 */
 function bar(el,v,m){const p=m?Math.max(0,Math.min(100,v/m*100)):0;el.style.setProperty('--v',p+'%');setTimeout(()=>el.style.setProperty('--lag',p+'%'),20);const t=el.querySelector('.t');if(t)t.textContent=`${v}/${m}`;/* B-R11 몬스터 이름표 HP 글자 */const hp=el.parentElement&&el.parentElement.querySelector('.hpt');if(hp)hp.textContent=`HP ${v}/${m}`}
 function sync(){const P=B.player;bar($('.b-hero .gm-bar.hp',root),P.hp,P.maxHp);if(P.maxMp!=null)bar($('.b-hero .gm-bar.mp',root),P.mp,P.maxMp);
  const t=B.mons.find(m=>m.uid===B.target)||B.mons.find(m=>!m.dead);
  if(t){$('.b-foe .nm',root).innerHTML=`<b>${esc(t.n)}</b> <span class="lv">Lv.${t.lv}</span>`;bar($('.b-foe .gm-bar',root),t.hp,t.maxHp);$('.b-foe .por',root).innerHTML=portrait(`mon.${monBase(t.id)}`);
   $('.b-foe .sts',root).innerHTML=(t.frozen?`<span class="gm-st"><img src="${art('ui.freeze')}" alt="결빙"><b>${t.frozen}</b></span>`:'')+`<span class="gm-chip melee">${(ATK_N[(D.MONSTERS[t.id].art||{}).atkType]||['','근접'])[1]}</span>`}
  B.mons.forEach(m=>{const el=monEls[m.uid];el.classList.toggle('on',m.uid===B.target&&B.phase==='player'&&!lock);el.classList.toggle('dead',!!m.dead);bar(el.querySelector('.gm-bar'),m.hp,m.maxHp);el.querySelector('.ice').hidden=!m.frozen;el.disabled=!!m.dead});
  turnView();
  syncCmd();
  /* 상태 안내: 대상: <이름> | 할 일 (대상이 바뀌면 sync 에서 바로 바뀜) */
  statusView();syncTlist();if(pendingLayout&&!lock&&!(CP.busy&&CP.busy())&&B.phase==='player'){tlFlips=0;layout()}}
 function statusView(){{const tg=B.mons.find(m=>m.uid===B.target&&!m.dead);const myT=B.phase==='player'&&!lock;$('.b-tgt .nm',root).textContent=tg?tg.n:'-';
   $('.b-status',root).dataset.mode=myT?'pick':(B.phase==='win'||B.phase==='lose')?'end':'busy';
   $('.b-hint',root).textContent=myT?'공격 또는 스킬을 선택하세요':stg?stg.t:''}}
 sync();bgm('battle');
 /* 배너·피해 숫자 */
 const banner=async(html,cls,ms)=>{const b=$('.b-banner',root);b.className='b-banner show '+(cls||'');b.innerHTML=html;await sleep(ms||900);b.className='b-banner'};
 const pop=(el,text,cls)=>{const a=el._actor;const g0=CP.geo(a);const d=h(`<div class="dmg ${cls||''}">${text}</div>`);let px=g0.c.x,py=g0.box.y0+g0.h*.28;
  if(g.ACX&&g.ACX.active){const v=a.view;const kx=v?v.st.kx:0;const s=g.ACX.toScreen(px+kx,py);px=s.x;py=s.y}/* 카메라·넉백 위치에 맞춤 (숫자는 카메라 밖 UI 층) */
  d.style.left=px+'px';d.style.top=py+'px';fx.appendChild(d);setTimeout(()=>d.remove(),1500*Math.max(S.speed,.3))};
 const shown={dmg:[]};g.__cpShown=shown;
 /* 연출 엔진과의 약속: 엔진이 이미 반영한 숫자를 그대로 보여 줌 (hit.before/after) */
 const ctxBase={stage,snd:(id,o)=>snd(id,o),pop,
  onHit:(x,o)=>{const el=monEls[x.uid];if(!el)return;const m=B.mons.find(q=>q.uid===x.uid);shown.dmg.push([x.uid,x.dmg,!!x.crit,!!x.miss]);
   pop(el,x.miss?'빗나감':x.weak?`${x.dmg} <small>약한 공격</small>`:x.crit?`<small>치명타!</small>${x.dmg}`:x.dmg,x.miss?'miss':x.crit?'crit':x.weak?'weak':'');
   if(!x.miss&&x.after!=null)bar(el.querySelector('.gm-bar'),x.after,m.maxHp);if(x.uid===B.target||!B.mons.find(q=>q.uid===B.target))bar($('.b-foe .gm-bar',root),x.after!=null?x.after:m.hp,m.maxHp)},
  status:s=>{const el=monEls[s.uid];if(el&&!s._shown){s._shown=1;pop(el,'결빙!','ice')}}};
 /* 처치 연출 (실제 dead 상태인 몬스터만, 한 번) */
 async function deaths(){const ps=[];for(const m of B.mons){const el=monEls[m.uid],a=monA[m.uid];if(!m.dead||el._dead)continue;el._dead=1;a.dead=true;
   ps.push((async()=>{if(g.C8&&g.C8.monDeath){a.acting=true;pop(el,'처치!','kill');await g.C8.monDeath(a,m,{snd});el.classList.add('gone');return}/* 3-0-08 연결점 */a.acting=true;a.pose('down');snd('cp.mon.down');pop(el,'처치!','kill');await CP.wait(260);await CP.tween(a,{alpha:0,y:10,sy:.9},520,'in');el.classList.add('gone')})())}
  await Promise.all(ps)}
 /* 플레이어 공격 연출 */
 async function heroAttack(skill,res){const ledger=CP.Ledger(res,ctxBase);const ctx=Object.assign({},ctxBase,{ledger});
  const prim=monA[res.target]||monA[(res.hits[0]||{}).uid]||Object.values(monA).find(a=>!a.dead);
  skipBtn(true);
  const T=await CP.run('skill',ctx,async T=>{Object.assign(T,{hero:heroA,mon:u=>monA[u],primary:prim,res,skill,cls:st.cls});
   if(res.outcome==='fail'){const f=CP.FIZZLE[st.cls];return CP.fizzle(T,f[0],f[1])}
   if(g.ACX&&g.ACX.active&&g.ACX.SKILLS[skill.id])return g.ACX.playSkill(T,skill.id);
   const fn=CP.SKILL_SCRIPTS[skill.id]||CP.SKILL_SCRIPTS[String(skill.id).replace('lab_super_','super_')];if(!fn)throw new Error('no profile '+skill.id);await fn(T)},{skill:skill.id});
  (res.status||[]).forEach(s=>{if(s.applied)ctxBase.status(s)});
  skipBtn(false);sync();await deaths();g.__cpLast=T;return T}
 /* 몬스터 차례: 공격명 안내 → 방어 게이지 → 몬스터마다 종족별 공격 → 최종 피해(한 번) */
 const atkName=m=>(D.MONSTERS[m.id].boss&&BOSS_ATK[m.id])||ATK_N[(D.MONSTERS[m.id].art||{}).atkType]||['공격','근접'];
 async function monsterPhase(){const att=B.alive().filter(m=>!m.frozen);
  const names=att.map(m=>{const a=atkName(m);return `<span class="who"><img src="${art(`mon.${monBase(m.id)}`)}" alt="">${esc(m.n)} · ${a[0]} <i class="gm-chip melee">${a[1]}</i></span>`});
  setStg('몬스터 공격 준비','foe');att.forEach(m=>{monA[m.uid].pose('ready');monEls[m.uid].classList.add('wind')});
  await banner(att.length?`<b>몬스터 공격 준비!</b><div class="atk">${names.join('')}</div>`:'<b>몬스터가 얼어서 움직이지 못해요</b>','foe',att.length?1200:900);
  let tier=null,allyPick=false;if(LABM&&att.length&&V3.allyCan()){const v=await modal(`<div style="text-align:center;display:grid;gap:.7em"><b>동료에게 신호를 보낼까요?</b><p class="gm-sub">반대쪽 동료가 방어막을 펼쳐 이번 공격 피해의 ${V3.allyPct()}%를 막아요. 두 전투에서 한 번뿐이에요.</p><div class="acts"><button class="gm-btn" data-v="ally">동료에게 신호</button><button class="gm-btn alt" data-v="def">직접 방어하기</button></div></div>`,{cap:'동료 신호',dismiss:false});allyPick=v==='ally'}
  if(!allyPick&&att.length&&DEF.gaugeReady(B.cfg)){setStg('방어!','foe');tier=await defend(att)}setStg('몬스터 공격','foe');
  let mres;if(LABM){const r=await labAct(allyPick?{kind:'def',ally:true}:{kind:'def',tier});if(!r){lock=false;return null}mres=r.res}else mres=B.monsterTurn(tier);st.log.push({t:'mon',tier:mres.tier,dmg:mres.dmg,ally:!!allyPick});
  skipBtn(true);
  for(const a of mres.acts){const m=B.mons.find(x=>x.uid===a.uid),el=monEls[a.uid];if(!el)continue;el.classList.remove('wind');if(a.frozen){pop(el,'얼어붙음','ice');continue}
   await monAttack(m,mres)}
  B.mons.forEach(m=>{const el=monEls[m.uid];el.classList.remove('wind');if(!m.dead)monA[m.uid].pose('idle')});
  if(mres.attackers){pop(heroEl,mres.tier==='evade'?'회피!':`-${mres.dmg}`,mres.tier==='evade'?'miss':'hurt');if(mres.dmg>0){snd('hit.hero')}else snd(mres.tier==='evade'?'evade':'guard')}
  if(g.C8&&g.C8.afterMon)await g.C8.afterMon(heroA,mres);/* 2026-12-18 연결점: 모든 몬스터 공격이 끝난 뒤 영웅 연출(도사 허수아비 대역술). 판정·피해 그대로 */
  skipBtn(false);sync();await sleep(500);if(B.phase!=='lose')heroA.pose('idle');return mres}
 /* 플레이어 피격 반응: 방어 단계(엔진 판정)별 */
 function heroHit(tier,o){const a=heroA;if(g.C8&&g.C8.heroHit){/* 3-0-08 연결점: 자세·몸 반응은 c8-motion.js, 효과·소리는 아래 기존 것 */
  g.C8.heroHit(a,tier,o||{},{evade:g0=>{snd('evade');CP.FX.sprite(CP.layer,{key:'cp.fx.aura.blue',x:g0.c.x,y:g0.c.y,size:g0.h,ms:260,op:.5})},
   guard:g0=>{snd('guard');CP.FX.ring(CP.layer,{x:g0.hand.x,y:g0.c.y,r:g0.h*.35,color:'#9fd8ff',w:6,ms:300});CP.FX.sprite(CP.layer,{key:'cp.fx.impact.star',x:g0.hand.x,y:g0.c.y,size:g0.h*.4,ms:200})},
   hurt:(g0,big)=>{snd('cp.hit.normal');CP.FX.sprite(CP.layer,{key:'cp.fx.impact.star',x:g0.c.x,y:g0.c.y,size:g0.h*(big?.8:.6),ms:big?300:240})}});return}
  const k={evade:['evade',-34,0],great:['guard',-8,.2],good:['guard',-10,.3],normal:['guard',-14,.5],slight:['guard',-18,.6],fail:['hurt',-24,1]}[tier]||['hurt',-20,1];
  a.acting=true;a.pose(k[0]);const g0=CP.geo(a);if(tier==='evade'){snd('evade');CP.FX.sprite(CP.layer,{key:'cp.fx.aura.blue',x:g0.c.x,y:g0.c.y,size:g0.h,ms:260,op:.5})}
  else if(tier!=='fail'){snd('guard');CP.FX.ring(CP.layer,{x:g0.hand.x,y:g0.c.y,r:g0.h*.35,color:'#9fd8ff',w:6,ms:300});CP.FX.sprite(CP.layer,{key:'cp.fx.impact.star',x:g0.hand.x,y:g0.c.y,size:g0.h*.4,ms:200})}
  else{snd('cp.hit.normal');CP.FX.sprite(CP.layer,{key:'cp.fx.impact.star',x:g0.c.x,y:g0.c.y,size:g0.h*.6,ms:240})}
  a.bright=k[2]*.8;CP.tween(a,{bright:0},200,'lin');CP.tween(a,{x:k[1]*(o.strength==='heavy'?1.4:1),rot:tier==='fail'?-6:-2},90,'out').then(()=>CP.tween(a,{x:0,rot:0},260,'out'))}
 async function monAttack(m,mres){const a=monA[m.uid];const fam=CP.FAMILY[m.id]==='boss'?m.id:m.id;const fn=(g.C8&&g.C8.monScript&&g.C8.monScript(m.id,g.V3&&g.V3.monLook?g.V3.monLook(m.id):null))||CP.MON_SCRIPTS[fam]||CP.MON_SCRIPTS.goblin;/* 3-0-08 연결점: 대표 몬스터 체형별 스크립트 */
  const ctx=Object.assign({},ctxBase,{heroHit:o=>heroHit(mres.tier,o),tier:mres.tier});/* 3-0-08: 회피 성공이면 몬스터 쪽 맞은 효과를 그리지 않도록 단계 전달 */
  await CP.run('monster',ctx,async T=>{Object.assign(T,{hero:heroA,mon:u=>monA[u],res:{hits:[]},m});a.face(heroA);if(g.C8)g.C8.pending=null;await fn(T,a);if(g.C8&&g.C8.pending)await g.C8.pending/* 3-0-08: 영웅 회복이 끝난 뒤 장면 정리(순간 복귀 방지) */},{mon:m.id,tier:mres.tier})}
 /* 방어 게이지: 엔진 판정(DEF.createSession·judge)을 그대로 씀, 입력 시각으로 판정 */
 function defend(att){return new Promise(res=>{const lv=B.attackLevel();let G=DEF.gaugeFor(lv,B.cfg,{age:LABM?((V3.read()||{}).labAge):S.age});/* 2026-12-18: 8세 이하 게이지 × 0.85 */const box_=$('.b-def',root),dg=$('.dg',box_);box_.hidden=false;root.classList.add('defending');
  const w=dg.getBoundingClientRect().width;G=DEF.widenForPx(G,w,G.minPx);
  $('.dl',box_).innerHTML=`<b>${att.length}마리가 공격해요!</b> 막대가 가운데 <em>금색 칸</em>에 올 때 <kbd>방어!</kbd>`;
  const zs=$('.zones',dg);zs.innerHTML=['slight','normal','good','great','evade'].map(id=>`<i class="z ${id}" style="left:${(.5-G.half[id])*100}%;width:${G.half[id]*200}%"></i>`).join('');
  const ptr=$('.ptr',dg);const auto=Q.get('def');const t0=performance.now();const sess=DEF.createSession(G,t0);let raf=0,done=false;
  const fin=r=>{if(done)return;done=true;cancelAnimationFrame(raf);snd(r==='fail'?'miss':r==='evade'?'evade':'guard');box_.classList.add('judged');$('.dl',box_).innerHTML=`<b class="tier ${r}">${TIER_TXT[r]}</b> 받는 피해 ${Math.round(DEF.ratio(r)*100)}%`;
   setTimeout(()=>{box_.hidden=true;box_.classList.remove('judged');root.classList.remove('defending');res(r)},650*S.speed)};
  const press=t=>{const r=sess.press(t);if(r)fin(r)};
  const loop=()=>{const t=performance.now();ptr.style.left=(sess.posAt(t)*100)+'%';const r=sess.tick(t);if(r)return fin(r);raf=requestAnimationFrame(loop)};loop();
  const btn=$('.b-press',box_);btn.onclick=e=>press(performance.now());
  const key=e=>{if(e.code==='Space'||e.key===' '){e.preventDefault();press(performance.now())}};document.addEventListener('keydown',key);const off=()=>document.removeEventListener('keydown',key);
  const orig=res;res=v=>{off();orig(v)};
  g.__drDef={sess,press:()=>press(performance.now())};
  if(auto){const want=auto.split(',')[st.log.filter(x=>x.t==='mon').length%auto.split(',').length];
   const tgt={evade:0,great:G.half.evade+.004,good:G.half.great+.004,normal:G.half.good+.004,slight:G.half.normal+.004,fail:.49}[want]||0;const pos=.5-tgt;const ms=pos/(G.cps*2)*1000;setTimeout(()=>press(sess.t0+ms),Math.max(0,ms)*1)}})}
 /* 미니게임: 실제 MG2 출제·판정 그대로, 전투 배경 위 오버레이 */
 /* 첫 실행 설명 기록: 시험판 전용 키 (계정 = ?acct=, 없으면 trial). 운영 저장 데이터와 섞이지 않는다 */
 function firstRunFor(id){const acct=(Q.get('acct')||'trial').replace(/[^\w-]/g,'').slice(0,40)||'trial',KEY='bp-trial-mgintro:v1:'+acct;let m={};try{m=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){m={}}
  return {seen:m[id]===1,ver:1,mark:()=>{let x={};try{x=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}x[id]=1;try{localStorage.setItem(KEY,JSON.stringify(x))}catch(e){}}}}
 async function minigame(skill){setStg('미니게임','me');const auto=Q.get('mg');if(auto){const a=auto.split(',');const v=a[st.log.filter(x=>x.t==='atk').length%a.length];await banner(`<b>미니게임</b> (자동 검사: ${v})`,'mg',500);g.V33B&&g.V33B.noteMg&&g.V33B.noteMg(v,null,null);return v}
  const host=$('.b-mg',root);host.hidden=false;root.classList.add('mg-on');
  const id=MG2.pick({hist:st.hist,commit:false});const o=MG2.prepare(id,S.age,skill.cat,{hist:st.hist});const cf=MG2.config(id,S.age,skill.cat),rules=MG2.rulesOf(id,cf,o.problem);
  const status=()=>({player:{hp:B.player.hp,maxHp:B.player.maxHp,mp:B.player.mp,maxMp:B.player.maxMp},mons:B.mons.map(m=>({n:m.n,lv:m.lv,hp:m.hp,maxHp:m.maxHp,dead:m.dead,target:m.uid===B.target}))});
  host.dataset.skill=skill.cat;host.style.setProperty("--sk-img",`url("${new URL(art(skIcon(skill)),location.href).href}")`);
  /* 2026-12-15 통합 시험판: 기회가 남으면 자동 재시작 없이 '다시 도전하기'(수동 재도전), 계정·게임별 첫 실행 자세한 설명(이후는 도움말), 기본 효과음 */
  const out=await BP2.MG2UI.play(host,{id,cfg:cf,problem:o.problem,rules,skill,status,inert:[$('.b-cmd',root),$('.b-top',root)],manualRetry:true,firstRun:firstRunFor(id)});
  host.hidden=true;root.classList.remove('mg-on');const r=out&&out.battle?out.battle:MG2.toBattle(out&&out.result);g.V33B&&g.V33B.noteMg&&g.V33B.noteMg(r,out&&out.summary,cf);return r}
 /* 미니게임 결과 알림: 필살기 성공은 별도 강조 (실패면 필살 연출 없음) */
 async function mgBanner(skill,mg){if(mg==='success'){snd('mg.success');await banner(skill.cat==='ult'?`<b class="ok">필살기 발동!</b><small>${esc(skill.n)}</small>`:'<b class="ok">성공!</b>',skill.cat==='ult'?'ok ult':'ok',skill.cat==='ult'?620:560)}
  else await banner(mg==='timeout'?'<b class="bad">시간 초과</b>':'<b class="bad">실패</b>','bad',600)}
 /* 건너뛰기 단추: 연출 중에만. 실제 결과는 이미 반영돼 있어 건너뛰어도 한 번만 적용 */
 const sk=$('.cp-skip',root);sk.onclick=e=>{e.stopPropagation();CP.skip()};function skipBtn(on){sk.hidden=!on}
 /* 한 턴 */
 async function useSkill(id){if(lock||B.phase!=='player')return;const skill=D.SKILL[id];if(!skill)return;const sup=skill.cat==='super';
  if(sup){if(!LABM||!(V3.superOn&&V3.superOn())){toast('초필살기는 Lv45 3차 전직 뒤에 배울 수 있어요');snd('ui.cancel');return}if(sgVal()<100){toast('초필살기 게이지가 아직 모자라요');snd('ui.cancel');return}}
  else{const u=B.canUse(id);if(!u.ok){if(u.why==='mana'){toast('MP가 부족해요');snd('ui.cancel')}return}}
  if(LABM){const v=views().find(x=>x.skillId===id);if(v&&!v.usable){toast(v.unavailableReason||'사용할 수 없어요');snd('ui.cancel');return}}
  lock=true;closePanel();snd('ui.ok');if(!LABM){const t=B.begin(id);if(!t||!t.ok){lock=false;return}}setStg('공격 준비','me');sync();
  const mgSkill=sup?Object.assign({},skill,{cat:'ult'}):skill;/* 초필살기 = 필살기 난이도 미니게임 (기존 시험 규칙) */
  /* 2026-12-16 초반 밸런스(사용자 요청): 기본 공격(보조 sub)의 미니게임은 전투마다 첫 번째만. 그 뒤 이 전투 동안은 미니게임 없이 기존 성공(보통 피해) 경로 — 스킬은 그대로 */
  const skipMg=!sup&&skill.cat==='sub'&&!!(V3&&V3.basicMgDone)&&V3.basicMgDone(LABM?((V3.battleView()||{}).rec||st.rec):null,st.log);
  const mg=skipMg?'success':await minigame(mgSkill);
  if(!skipMg)await mgBanner(mgSkill,mg);
  setStg('스킬 발동','me');let res;if(LABM){const r=await labAct(sup?{kind:'super',mg,target:B.target}:{kind:'atk',skill:id,mg,target:B.target});if(!r){lock=false;sync();return}res=r.res;V3.markUsed(id)}else res=B.playerAttack(id,mg,B.target);st.log.push({t:'atk',skill:id,mg,outcome:res&&res.outcome,hits:res&&res.hits.map(x=>[x.uid,x.dmg,!!x.crit,!!x.miss])});
  if(res){if(res.outcome==='weak')await banner('<b>약한 공격</b>','weak',450);await heroAttack(skill,res)}
  sync();
  if(B.phase==='monster'){const mr=await monsterPhase();if(LABM&&mr===null){setStg(null);sync();return}}setStg(null);
  if(B.phase==='win'){lock=true;sync();return victory()}
  if(B.phase==='lose'){lock=true;sync();return defeat()}
  lock=false;sync()}
 async function victoryLab(){if(g.C8&&g.C8.victory)g.C8.victory(heroA,B.mons.some(m=>D.MONSTERS[m.id]&&D.MONSTERS[m.id].boss));else heroA.pose('win');snd('win');bgm('field');await banner('<b class="win">승리!</b>','win',1100);
  const out=st.last||{},ch=out.chapter||{};const gold=st.pays.reduce((a,p)=>a+(p.gold|0),0),exp=st.pays.reduce((a,p)=>a+(p.exp|0),0),drops=st.pays.filter(p=>p.drop);
  g.__drResult={win:true,lab:true,turns:B.turn,hp:B.player.hp,mp:B.player.mp,mons:B.mons.map(m=>m.hp),log:st.log,gold,exp,drops:drops.length,chapter:ch,levelUp:st.lvUp,shown:shown.dmg.length};
  const e=await V3.endBattle();V3.syncS();if(Q.get('noreward'))return;
  const d=V3.read(),hunt=d&&d.labHunt,more=!!(hunt&&!hunt.done&&!ch.cleared);const tot=hunt?hunt.encounters.length:0;
  const v=await modal(`<div class="gm-reward"><div class="burst">${g.DR_UI.chestSvg()}</div><h2 class="gm-title" style="font-size:var(--fs-xxl)">${ch.cleared?'챕터 완료!':'승리 보상'}</h2>
   <div class="items"><div><span class="gm-slot" data-r="rare" style="--sz:64px"><img src="${art('ui.exp')}" alt=""></span>EXP +${exp}</div><div><span class="gm-slot" data-r="legendary" style="--sz:64px"><img src="${art('ui.gold')}" alt=""></span>${gold} 골드</div>
   ${drops.map(p=>`<div><span class="gm-slot" data-r="rare" style="--sz:64px"><img src="${art(has('v33b.chest.closed')?'v33b.chest.closed':p.drop==='weapon'?`item.weapon.${st.cls}.1`:'item.armor.1')}" alt=""></span>장비 상자</div>`).join('')}</div>${drops.length&&g.V33B&&g.V33B.openLatest?'<p><button type="button" class="gm-btn alt sm" data-v33b-open>상자 바로 열기</button> <small class="gm-sub">가방에서도 열 수 있어요</small></p>':''}
   ${st.lvUp?`<p class="v3-lvup">레벨 업! <b>Lv.${st.lvUp}</b></p>`:''}${ch.cleared&&ch.reward&&ch.reward.gold?`<p class="gm-sub">챕터 완료 보상 ${ch.reward.gold} 골드</p>`:''}
   ${more?`<p class="gm-sub">${(hunt.at|0)}/${tot} 전투 끝 · 다음 전투 전에 물약을 쓸 수 있어요</p>`:''}
   <p class="gm-sub">보상: 실제 RPG2 처치 보상(전투 ID·판정 번호로 한 번만 지급)</p><div class="acts">${more?'<button class="gm-btn" data-v="gap">다음 전투 준비</button>':'<button class="gm-btn" data-v="back">지역으로 돌아가기</button>'}</div></div>`,{cap:'전투 결과',dismiss:false});
  if(v==='gap')go('v3gap',{where:arg.where},{force:true});else V3.backFromBattle(ch.cleared?'clear':'win')}
 async function defeatLab(){if(g.C8&&g.C8.defeat)await g.C8.defeat(heroA);else heroA.pose('faint');snd('lose');g.__drResult={win:false,lab:true,turns:B.turn,hp:B.player.hp,mp:B.player.mp,mons:B.mons.map(m=>m.hp),log:st.log,shown:shown.dmg.length};
  await V3.endBattle();V3.syncS();if(Q.get('noreward'))return;
  await modal(`<div style="text-align:center"><h2 class="gm-title" style="font-size:var(--fs-xxl)">쓰러졌어요</h2><p>왕국으로 돌아가 쉬면 HP·MP가 모두 회복돼요.<br>챕터는 처음 전투부터 다시 도전해요.</p><div class="acts"><button class="gm-btn" data-v="k">왕국으로 돌아가기</button></div></div>`,{cap:'패배',dismiss:false});
  await V3.kingdom();V3.syncS();go(V3.KINGDOM_SCREEN||'kingdom')}
 async function victory(){if(LABM)return victoryLab();if(g.C8&&g.C8.victory)g.C8.victory(heroA,B.mons.some(m=>D.MONSTERS[m.id]&&D.MONSTERS[m.id].boss));else heroA.pose('win');snd('win');bgm('field');await banner('<b class="win">승리!</b>','win',1100);
  const rw=B.mons.map(m=>HUNT.rollReward(m.id,RNG.seeded((st.seed^m.uid.charCodeAt(1)*2654435761)>>>0),{rv:B.rv,cls:st.cls,owned:st.skills,skillRng:RNG.seeded((st.seed+7)>>>0)}));
  const gold=rw.reduce((a,r)=>a+r.gold,0),exp=rw.reduce((a,r)=>a+r.exp,0),drops=rw.filter(r=>r.drop);
  g.__drResult={win:true,turns:B.turn,hp:B.player.hp,mp:B.player.mp,mons:B.mons.map(m=>m.hp),log:st.log,gold,exp,shown:shown.dmg.length};
  if(Q.get('noreward'))return;
  const v=await modal(`<div class="gm-reward"><div class="burst">${g.DR_UI.chestSvg()}</div><h2 class="gm-title" style="font-size:var(--fs-xxl)">승리 보상</h2>
   <div class="items"><div><span class="gm-slot" data-r="rare" style="--sz:64px"><img src="${art('ui.exp')}" alt=""></span>EXP +${exp}</div><div><span class="gm-slot" data-r="legendary" style="--sz:64px"><img src="${art('ui.gold')}" alt=""></span>${gold} 골드</div>
   ${drops.map(d=>`<div><span class="gm-slot" data-r="rare" style="--sz:64px"><img src="${art(d.drop.kind==='weapon'?`item.weapon.${st.cls}.1`:'item.armor.1')}" alt=""></span>장비 상자</div>`).join('')}</div>
   <p class="gm-sub">보상 계산: 실제 RPG2 보상 규칙(BP2.HUNT.rollReward)</p><div class="acts"><button class="gm-btn alt" data-v="again">다시 전투</button><button class="gm-btn" data-v="map">모험 지도로</button></div></div>`,{cap:'전투 결과',dismiss:false});
  if(v==='again')go('battle',arg,{force:true});else go('map')}
 async function defeat(){if(LABM)return defeatLab();if(g.C8&&g.C8.defeat)await g.C8.defeat(heroA);else heroA.pose('faint');snd('lose');g.__drResult={win:false,turns:B.turn,hp:B.player.hp,mp:B.player.mp,mons:B.mons.map(m=>m.hp),log:st.log,shown:shown.dmg.length};
  if(Q.get('noreward'))return;const v=await modal(`<div style="text-align:center"><h2 class="gm-title" style="font-size:var(--fs-xxl)">쓰러졌어요</h2><p>왕국에서 쉬면 HP·MP가 회복돼요.</p><div class="acts"><button class="gm-btn alt" data-v="again">다시 도전</button><button class="gm-btn" data-v="map">모험 지도로</button></div></div>`,{cap:'패배',dismiss:false});
  if(v==='again')go('battle',arg,{force:true});else go('map')}
 /* 메뉴 (연출 설정 포함) */
 $('.b-pause',root).onclick=async()=>{if(lock)return;const MN={full:'전체 (컷인 포함)',quick:'간단 (컷인 생략·1.5배속)'},QN={high:'고품질',mid:'표준',low:'절전'};
  const v=await modal(`<div style="display:grid;gap:.7em;min-width:min(80vw,320px)"><button class="gm-btn" data-v="resume">계속하기</button><button class="gm-btn alt" data-v="fxmode">전투 연출: ${MN[FXS.mode]||MN.full}</button><button class="gm-btn alt" data-v="q">그래픽 품질: ${QN[FXS.q]}</button>${LABM?`<button class="gm-btn alt" data-v="shake">화면 흔들림: ${V3.shakeOn()?'켜짐':'꺼짐'}</button>`:''}<button class="gm-btn alt" data-v="rm">효과 줄이기: ${document.body.classList.contains('rm')?'켜짐':'꺼짐'}</button><button class="gm-btn alt" data-v="settings">설정</button><button class="gm-btn alt" data-v="map">${LABM?'잠시 나가기 (전투는 저장돼요)':'전투 나가기 (시안)'}</button></div>`,{cap:'전투 메뉴'});
  if(v==='rm'){document.body.classList.toggle('rm');try{const o=V3&&V3.ui();if(o){o.opt.rm=document.body.classList.contains('rm');V3.saveUi()}}catch(e){}applyFxOpts();toast('효과 줄이기: '+(document.body.classList.contains('rm')?'켜짐':'꺼짐'));return}
  if(v==='shake'){V3.setShake(!V3.shakeOn());toast('화면 흔들림: '+(V3.shakeOn()?'켜짐':'꺼짐'));return}
  if(v==='map'&&LABM){V3.backFromBattle('pause');return}
  if(v==='settings')g.DR_UI.settings();else if(v==='map')go('map');else if(v==='fxmode'){FXS.mode=FXS.mode==='full'?'quick':'full';applyFxOpts();toast('전투 연출: '+MN[FXS.mode])}
  else if(v==='q'){FXS.q={high:'mid',mid:'low',low:'high'}[FXS.q];applyFxOpts();toast('그래픽 품질: '+QN[FXS.q])}};
 g.__drUse=useSkill;
 /* Skill Studio 전용 초필살기 미리보기: 시험층(lab)에만 있는 기술이라 게임 엔진을 부르지 않음 — 피해·HP·저장에 아무것도 반영하지 않음 */
 async function previewSuper(id){if(!Q.get('studio')||lock)return null;lock=true;try{const prim=monA[B.target]||Object.values(monA).find(a=>!a.dead);
  const res={outcome:'success',target:prim.id,hits:[{uid:prim.id,dmg:0,raw:0,crit:false,miss:false,before:prim.m.hp,after:prim.m.hp,preview:true}],status:[]};
  const ledger=CP.Ledger(res,Object.assign({},ctxBase,{onHit:(h)=>{const el=monEls[h.uid];if(el)pop(el,'미리보기','skill')}}));
  const ctx=Object.assign({},ctxBase,{ledger});return await CP.run('skill',ctx,async T=>{Object.assign(T,{hero:heroA,mon:u=>monA[u],primary:prim,res,skill:{id,n:'초필살기',cat:'super'},cls:st.cls});if(g.ACX&&g.ACX.active&&g.ACX.SKILLS[id])return g.ACX.playSkill(T,id);await CP.SKILL_SCRIPTS[id](T)},{skill:id})}finally{lock=false}}
 g.__cpBattle={heroA,monA,monEls,sync,layout,requestLayout,deaths,heroAttack,previewSuper,isLocked:()=>lock};
 /* 시작 연출: 등장 · 보스 위협 */
 await banner(`<b>${B.mons.length}마리의 몬스터가 나타났다!</b>`,'start',900);
 for(const m of B.mons)if(D.MONSTERS[m.id].boss&&CP.MON_SCRIPTS['intro_'+m.id]){await banner(`<b class="boss">BOSS · ${esc(m.n)}</b>`,'foe boss',700);await CP.run('intro',ctxBase,async T=>{Object.assign(T,{hero:heroA,mon:u=>monA[u],res:{hits:[]}});await CP.MON_SCRIPTS['intro_'+m.id](T,monA[m.uid])},{mon:m.id})}
 sync();
 if(Q.get('autoplay')){let k=0;while(B.phase==='player'&&k<40){const alive=B.alive();B.setTarget(alive[k%alive.length].uid);sync();await sleep(500);const ids=st.skills.filter(i=>B.canUse(i).ok);await useSkill(ids[k%ids.length]||st.skills[0]);k++}}
 }};
})(window);
