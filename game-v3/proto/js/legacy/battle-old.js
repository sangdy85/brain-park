/* 전투 화면 (D-06·D-07·D-08) — 실제 RPG2 전투 엔진(BP2.BATTLE)·미니게임(BP2.MG2/MG2UI)·방어 판정(BP2.DEF)·보상(BP2.HUNT) 그대로.
   화면은 엔진 결과(피해·처치·방어 단계)를 연출만 한다. 공격 순서·피해량·보상·미니게임 판정을 바꾸지 않는다. */
(function(g){
'use strict';
const {S,Q,$,$$,h,esc,sleep,art,has,box,snd,bgm,SCREENS,go,toast,modal}=g.DR;
const BP2=g.BP2,D=BP2.DATA,RNG=BP2.RNG,BATTLE=BP2.BATTLE,DEF=BP2.DEF,MG2=BP2.MG2,HUNT=BP2.HUNT;

/* ---- 그림 이름 ---- */
const MON_ART={slime:'slime',goblin:'goblin',skeleton:'skeletonSoldier',golem:'rockGolem',orc:'orc',goblinKing:'goblinKing'};
const MON_SIZE={slime:.27,goblin:.34,skeleton:.38,golem:.46,orc:.46,goblinKing:.55};
const MON_FLIP={goblin:1,orc:1,goblinKing:0,slime:0,skeleton:0,golem:0};
const ATK_N={hop:['몸통 박치기','근접'],lunge:['돌진 공격','근접'],slam:['내려찍기','근접']};
const heroPose=(cls,p)=>{const L={
 idle:[`pose.hero.${cls}.ready`,`hero.${cls}`],atk:[`hero.${cls}.atk`,`pose.hero.${cls}.attack2`,`hero.${cls}.cast`,`pose.hero.${cls}.draw`],cast:[`hero.${cls}.cast`,`pose.hero.${cls}.charge`,`hero.${cls}.atk`],
 dash:[`hero.${cls}.dash`,`pose.hero.${cls}.evade`,`hero.${cls}`],hurt:[`pose.hero.${cls}.hurt`],guard:[`pose.hero.${cls}.guard`],win:[`pose.hero.${cls}.win`],faint:[`pose.hero.${cls}.faint`],special:[`pose.hero.${cls}.special`,`hero.${cls}.cast`]}[p]||[];
 return L.find(has)||`hero.${cls}`};
const monPose=(id,p)=>{const a=MON_ART[id]||id;const k=p==='idle'?`mon.${a}`:`pose.mon.${a}.${p}`;return has(k)?k:`mon.${a}`};
/* 스킬 연출: 근접(검사·도사) = 대상 앞으로 이동 → 공격 → 복귀 / 원거리(마법사·궁수) = 투사체 */
const SKFX={
 sword_slash:{hit:'fx.sword.1',el:'sword',sfx:'atk.sword'},sword_x:{hit:'fx.sword.3',el:'sword',sfx:'atk.swordHeavy',multi:2},sword_earth:{hit:'fx.sword.8',el:'sword',sfx:'atk.swordWave',wave:'fxs.sword.travel'},sword_flash:{hit:'fx.sword.9',el:'sword',sfx:'atk.ult',ult:1},
 tao_ki:{hit:'fxs.ki.impact',el:'ki',sfx:'atk.ki'},tao_lotus:{hit:'fx.tao.4',el:'ki',sfx:'atk.ki'},tao_dragon:{hit:'fx.tao.dragon',el:'ki',sfx:'atk.talisman',big:1},tao_taiji:{hit:'fx.tao.7',el:'holy',sfx:'atk.ult',ult:1},
 mage_missile:{proj:'fxs.holy.travel',hit:'fxs.holy.impact',start:'fxs.holy.start',sfx:'atk.missile'},mage_fireball:{proj:'fxs.fire.travel',hit:'fxs.fire.impact',start:'fxs.fire.start',sfx:'atk.fire'},
 mage_bigfire:{proj:'fxs.fire.travel',hit:'fx.mage.5',start:'fxs.fire.start',sfx:'atk.fire',big:1},mage_meteor:{sky:'fx.mage.10',hit:'fxs.fire.impact',sfx:'atk.ult',ult:1},
 archer_shot:{proj:'fxs.arrow.travel',hit:'fxs.arrow.impact',sfx:'atk.arrow'},archer_triple:{proj:'fxs.arrow.travel',hit:'fxs.arrow.impact',sfx:'atk.arrowMulti'},
 archer_rain:{sky:'fxs.arrow.travel',hit:'fxs.arrow.impact',sfx:'atk.arrowPower',rain:1},archer_frozen:{proj:'fxs.ice.travel',hit:'fxs.ice.impact',start:'fxs.ice.start',sfx:'atk.ice',big:1,ult:1}};
const CAT_N={sub:'기본',main:'주',power:'강화',ult:'필살'};
const TIER_TXT={evade:'완벽 회피!',great:'멋진 방어!',good:'좋은 방어!',normal:'방어!',slight:'살짝 막음',fail:'방어 실패'};

/* ---- 전투 준비 (같은 씨앗 → 같은 몬스터 HP·같은 판정) ---- */
function setup(o){const seed=o.seed>>>0,cls=o.cls,ids=o.mons;const rh=RNG.seeded(seed^0x5bd1e995);
 const skills=D.SKILLS.filter(s=>s.cls===cls).map(s=>s.id);
 const monsters=ids.map((id,i)=>{const m=D.MONSTERS[id];const hp=RNG.int(rh,m.hp[0],m.hp[1]);return {uid:'m'+(i+1),id,hp,maxHp:hp}});
 const C=D.CLASSES[cls];
 const B=BATTLE.createBattle({rng:RNG.seeded(seed),player:{cls,hp:C.hp,maxHp:C.hp,weaponAtk:D.BASE_WEAPON_ATK,def:0,lv:1,name:C.n},skills,owned:skills,monsters});
 return {B,seed,cls,skills,ids,hist:{},log:[]}}
g.DR_BATTLE_SETUP=setup;

/* ---- 배치: 발 위치(지면)와 크기를 그림의 실제 보이는 영역으로 맞춤 ---- */
const LAYOUT={1:[[.70,.86]],2:[[.62,.88],[.80,.74]],3:[[.58,.90],[.74,.72],[.86,.92]],4:[[.56,.90],[.70,.72],[.84,.92],[.88,.70]]};
const LAYOUT_P={1:[[.68,.62]],2:[[.60,.66],[.82,.46]],3:[[.56,.64],[.82,.44],[.84,.84]],4:[[.52,.62],[.78,.42],[.86,.84],[.62,.86]]};
function place(el,k,stageH,hFrac,flip){const b=box(k),img=el.querySelector('.spr');const H=stageH*hFrac;const ih=H/b.h,iw=ih;
 img.src=art(k);img.style.height=ih+'px';img.style.width=iw+'px';img.style.left=(-b.cx*iw)+'px';img.style.top=(-b.y1*ih)+'px';
 el.querySelector('.body').style.transform=flip?'scaleX(-1)':'';el.style.setProperty('--vh',H+'px');el.style.setProperty('--vw',(b.w*iw)+'px');el.dataset.k=k}

SCREENS.battle={async enter(root,arg){arg=arg||{};
 const st=setup({seed:arg.seed!=null?arg.seed:S.seed,cls:arg.cls||S.cls,mons:arg.mons||['goblin','slime','skeleton']});const B=st.B;g.__dr={st,B};
 const bgk=arg.bg||'bg.forest';const C=D.CLASSES[st.cls];
 root.innerHTML=`
 <div class="b-top">
  <div class="b-hero gm-frame thin"><div class="por"><img src="${art(`hero.${st.cls}`)}" alt=""></div>
   <div class="inf"><div class="nm"><b>${esc(C.n)}</b> <span class="lv">Lv.${B.player.lv}</span></div>
    <div class="gm-stat"><span>HP</span><div class="gm-bar hp" style="--bh:15px"><b></b><i></i><span class="t"></span></div><span>MP</span><div class="gm-bar mp" style="--bh:12px"><b></b><i></i><span class="t"></span></div></div></div></div>
  <div class="b-turn"><div class="tt"></div><div class="ts"></div></div>
  <div class="b-foe gm-frame thin"><div class="inf"><div class="nm"></div><div class="gm-bar mon" style="--bh:13px"><b></b><i></i><span class="t"></span></div><div class="sts"></div></div><div class="por"><img alt=""></div></div>
  <button class="gm-ibtn b-pause" aria-label="전투 메뉴"><img src="${art('ui.settings')}" alt=""></button>
 </div>
 <div class="b-stage"><div class="b-world"><img class="b-bg" src="${art(bgk)}" alt=""><div class="b-grade"></div><div class="b-actors"></div><div class="b-fx"></div><div class="b-vig"></div></div>
  <div class="b-banner" aria-live="polite"></div><div class="b-hint"></div><div class="b-mg" hidden></div></div>
 <div class="b-cmd">
  <div class="b-party gm-frame thin"><div><b>${esc(C.n)}</b> <small>Lv.${B.player.lv}</small></div><div class="pn hp"></div><div class="pn mp"></div></div>
  <div class="b-skills"></div>
  <div class="b-side"><button class="gm-btn alt b-guard" disabled><img class="ic" src="${art('ui.defense')}" alt=""><span>방어</span></button><button class="gm-btn alt b-menu"><img class="ic" src="${art('ui.bag')}" alt=""><span>전투 메뉴</span></button></div>
  <div class="b-def" hidden><div class="dl"></div><div class="dg"><div class="zones"></div><i class="ptr"></i></div><button class="gm-btn lg b-press"><img class="ic" src="${art('ui.defense')}" alt="">방어!</button></div>
 </div>`;
 const stage=$('.b-stage',root),actors=$('.b-actors',root),fx=$('.b-fx',root),world=$('.b-world',root);
 /* 행동하는 캐릭터 만들기 */
 const heroEl=h(`<div class="actor hero" data-uid="hero"><div class="shadow"></div><div class="body"><img class="spr" alt="${esc(C.n)}"><img class="wpn" alt="" hidden></div></div>`);actors.appendChild(heroEl);
 const monEls={};B.mons.forEach((m,i)=>{const el=h(`<button class="actor mon" data-uid="${m.uid}" aria-label="${esc(m.n)} 공격 대상으로 고르기"><div class="shadow"></div><div class="tgt"><i class="ring"></i><i class="arw"></i></div><div class="body"><img class="spr" alt=""></div>
  <div class="tag"><span class="n">${esc(m.n)} <small>Lv.${m.lv}</small></span><div class="gm-bar mon" style="--bh:9px"><b></b><i></i></div><span class="ice" hidden><img src="${art('ui.freeze')}" alt="결빙"></span></div></button>`);
  actors.appendChild(el);monEls[m.uid]=el;el.addEventListener('click',()=>{if(lock||B.phase!=='player')return;if(B.setTarget(m.uid)){snd('ui.click');sync()}})});
 const portrait=a=>`<img src="${art(a)}" alt="">`;
 let lock=false,mobile=false;
 function layout(){const r=actors.getBoundingClientRect();mobile=r.width/r.height<1.05;const L=(mobile?LAYOUT_P:LAYOUT)[B.mons.length]||LAYOUT[3];const sh=Math.min(r.height,r.width*(mobile?1.25:.62));
  heroEl.style.left=(mobile?.22:.21)*100+'%';heroEl.style.top=(mobile?.93:.86)*100+'%';heroEl._s=1;
  place(heroEl,heroEl.dataset.k||heroPose(st.cls,'idle'),sh,mobile?.30:.36,false);wpn();
  B.mons.forEach((m,i)=>{const el=monEls[m.uid],[x,y]=L[i]||[.7,.8];const depth=(mobile?.72:.82)+(y-(mobile?.44:.70))*(mobile?.5:.9);
   el.style.left=x*100+'%';el.style.top=y*100+'%';el.style.zIndex=Math.round(y*100);el._d=depth;
   place(el,el.dataset.k||monPose(m.id,'idle'),sh,(MON_SIZE[m.id]||.36)*depth,MON_FLIP[m.id])});
  heroEl.style.zIndex=Math.round(.86*100)}
 /* 검사 무기: 손 위치에 무기 그림을 겹쳐 그림 (착용형 그래픽 아님 — 보고서에 구분 표기) */
 function wpn(){const w=heroEl.querySelector('.wpn');if(st.cls!=='sword'||!has('item.weapon.sword.1')){w.hidden=true;return}const k=heroEl.dataset.k||'';const H=parseFloat(heroEl.style.getPropertyValue('--vh'))||100;
  const pose=/atk|attack|dash/.test(k)?'atk':'idle';w.hidden=false;w.src=art('item.weapon.sword.1');const s=H*.62;w.style.width=s+'px';w.style.height=s+'px';
  w.style.left=(pose==='atk'?H*.05:H*.10)+'px';w.style.top=(pose==='atk'?-H*.86:-H*.80)+'px';w.style.transform=pose==='atk'?'rotate(55deg)':'rotate(8deg)'}
 const setPose=(el,k)=>{const r=actors.getBoundingClientRect();const sh=Math.min(r.height,r.width*(mobile?1.25:.62));const uid=el.dataset.uid;
  if(uid==='hero'){place(el,k,sh,mobile?.30:.36,false);wpn()}else{const m=B.mons.find(x=>x.uid===uid);place(el,k,sh,(MON_SIZE[m.id]||.36)*(el._d||1),MON_FLIP[m.id])}};
 new ResizeObserver(()=>layout()).observe(stage);layout();
 /* 스킬 칸 */
 const skills=st.skills.map(id=>D.SKILL[id]);const sb=$('.b-skills',root);
 skills.forEach((s,i)=>{const fxk=`fx.${s.cls}.${s.fx.d}`;const b=h(`<button class="gm-skill ${i===0?'basic':''}" data-cat="${s.cat}" data-use="${s.id}" aria-label="${esc(s.n)}">
   <span class="cat">${i===0?'일반 공격':CAT_N[s.cat]}</span><img src="${art(has(fxk)?fxk:'ui.attack')}" alt=""><span class="mp"></span><span class="nm">${esc(s.n)}</span></button>`);sb.appendChild(b);b.addEventListener('click',()=>useSkill(s.id))});
 /* 초필살기 칸: 실제 게임은 게이지 규칙(lab 층). 시안 엔진(core BATTLE)에는 없어 배치·모양만 보여 줌 (누를 수 없음) */
 {const sk=`fx.${st.cls}.10`;sb.appendChild(h(`<button class="gm-skill super" data-cat="super" disabled aria-label="초필살기 (게이지)" title="초필살기: 게이지가 다 차면 사용 (시안에서는 모양만)"><span class="cat">초필살</span><img src="${art(has(sk)?sk:'ui.attack')}" alt=""><span class="gauge"><i style="width:0%"></i><b>0/100</b></span><span class="nm">초필살기</span></button>`))}
 /* 상태 갱신 */
 function bar(el,v,m){const p=m?Math.max(0,Math.min(100,v/m*100)):0;el.style.setProperty('--v',p+'%');setTimeout(()=>el.style.setProperty('--lag',p+'%'),20);const t=el.querySelector('.t');if(t)t.textContent=`${v}/${m}`}
 function sync(){const P=B.player;bar($('.b-hero .gm-bar.hp',root),P.hp,P.maxHp);if(P.maxMp!=null)bar($('.b-hero .gm-bar.mp',root),P.mp,P.maxMp);
  $('.b-party .hp',root).innerHTML=`<span>HP</span><b>${P.hp}</b><small>/${P.maxHp}</small>`;$('.b-party .mp',root).innerHTML=P.maxMp!=null?`<span>MP</span><b>${P.mp}</b><small>/${P.maxMp}</small>`:'';
  const t=B.mons.find(m=>m.uid===B.target)||B.mons.find(m=>!m.dead);
  if(t){$('.b-foe .nm',root).innerHTML=`<b>${esc(t.n)}</b> <span class="lv">Lv.${t.lv}</span>`;bar($('.b-foe .gm-bar',root),t.hp,t.maxHp);$('.b-foe .por',root).innerHTML=portrait(`mon.${MON_ART[t.id]||t.id}`);
   $('.b-foe .sts',root).innerHTML=(t.frozen?`<span class="gm-st"><img src="${art('ui.freeze')}" alt="결빙"><b>${t.frozen}</b></span>`:'')+`<span class="gm-chip melee">${(ATK_N[(D.MONSTERS[t.id].art||{}).atkType]||['','근접'])[1]}</span>`}
  B.mons.forEach(m=>{const el=monEls[m.uid];el.classList.toggle('on',m.uid===B.target&&B.phase==='player'&&!lock);el.classList.toggle('dead',!!m.dead);bar(el.querySelector('.gm-bar'),m.hp,m.maxHp);el.querySelector('.ice').hidden=!m.frozen;el.disabled=!!m.dead});
  $('.b-turn .tt',root).textContent=`${B.turn}턴`;$('.b-turn .ts',root).textContent=B.phase==='player'?(lock?'공격 중':'내 차례'):B.phase==='monster'?'몬스터 차례':B.phase==='minigame'?'미니게임':B.phase==='win'?'승리':'패배';
  $('.b-turn',root).dataset.ph=B.phase==='player'&&!lock?'me':'foe';
  $$('.b-skills [data-use]',root).forEach(b=>{const u=B.canUse(b.dataset.use);const s=D.SKILL[b.dataset.use];const cost=u.cost!=null?u.cost:(u.list||0);
   b.querySelector('.mp').textContent=s.cat==='sub'||!cost?'':cost;b.classList.toggle('lack',!u.ok&&u.why==='mana');b.disabled=lock||B.phase!=='player'||!u.ok});
  $('.b-hint',root).textContent=B.phase==='player'&&!lock?(B.alive().length>1?'몬스터를 눌러 대상을 고르고, 스킬을 눌러 공격해요':'스킬을 눌러 공격해요'):''}
 sync();bgm('battle');
 /* 배너·피해 숫자·효과 */
 const banner=async(html,cls,ms)=>{const b=$('.b-banner',root);b.className='b-banner show '+(cls||'');b.innerHTML=html;await sleep(ms||900);b.className='b-banner'};
 const center=el=>{const r=el.querySelector('.spr').getBoundingClientRect(),w=fx.getBoundingClientRect();const b=box(el.dataset.k);
  const x=r.left-w.left+b.cx*r.width,y=r.top-w.top+((b.y0+b.y1)/2)*r.height,top=r.top-w.top+b.y0*r.height;return {x,y,top,h:(b.y1-b.y0)*r.height}};
 const pop=(el,text,cls)=>{const c=center(el);const d=h(`<div class="dmg ${cls||''}">${text}</div>`);d.style.left=c.x+'px';d.style.top=c.top+'px';fx.appendChild(d);setTimeout(()=>d.remove(),1500*Math.max(S.speed,.3))};
 const sprite=(k,x,y,sz,o)=>{o=o||{};const e=h(`<img class="fxs" src="${art(k)}" alt="">`);e.style.cssText=`left:${x}px;top:${y}px;width:${sz}px;height:${sz}px;${o.flip?'--fl:-1;':''}`;fx.appendChild(e);return e};
 const anim=(el,kf,ms,o)=>{if(!el)return Promise.resolve();const a=el.animate(kf,Object.assign({duration:Math.max(1,ms*S.speed),easing:'cubic-bezier(.2,.8,.25,1)',fill:'forwards'},o||{}));return a.finished.catch(()=>{})};
 const shake=(n)=>anim(world,[{transform:'translate(0,0)'},{transform:`translate(${-n}px,${n/2}px)`},{transform:`translate(${n}px,${-n/2}px)`},{transform:`translate(${-n/2}px,0)`},{transform:'translate(0,0)'}],260,{fill:'none'});
 const flash=(el)=>{const s=el.querySelector('.spr');return anim(s,[{filter:'brightness(3) saturate(0)'},{filter:'none'}],240,{fill:'none'})};
 const cam=(z,x)=>anim(world,[{transform:`scale(${z}) translateX(${x||0}%)`}],380);
 /* 플레이어 공격 연출 */
 async function heroAttack(skill,res){const fxd=SKFX[skill.id]||{};const melee=C.range==='melee';const tEl=monEls[res.target]||monEls[(res.hits[0]||{}).uid]||Object.values(monEls)[0];
  const tgtEls=[...new Set(res.hits.map(x=>x.uid))].map(u=>monEls[u]).filter(Boolean);const allT=tgtEls.length?tgtEls:[tEl];
  if(res.outcome==='fail'){setPose(heroEl,heroPose(st.cls,'cast'));snd('miss');pop(heroEl,'불발…','miss');await anim(heroEl.querySelector('.body'),[{transform:heroEl.querySelector('.body').style.transform+' translateY(0)'},{transform:'translateY(-6px)'},{transform:'translateY(0)'}],420,{fill:'none'});setPose(heroEl,heroPose(st.cls,'idle'));return}
  const hc=center(heroEl),tc=center(tEl);
  if(fxd.ult){await banner(`<b>${esc(skill.n)}</b>`,'ult',650)}
  if(melee){/* 대상 앞으로 이동 → 공격 → 복귀 */
   setPose(heroEl,heroPose(st.cls,'dash'));snd('evade');cam(1.05,-2);
   const dx=tc.x-hc.x-(tc.h*.42+hc.h*.25),dy=(parseFloat(tEl.style.top)-parseFloat(heroEl.style.top))/100*actors.getBoundingClientRect().height;
   await anim(heroEl,[{transform:'translate(0,0)'},{transform:`translate(${dx}px,${dy}px)`}],300,{easing:'cubic-bezier(.5,0,.75,0)'});
   heroEl.style.zIndex=parseInt(tEl.style.zIndex)+1;setPose(heroEl,heroPose(st.cls,'atk'));snd(fxd.sfx||'atk.sword');
   const n=fxd.multi||1;for(let i=0;i<n;i++){allT.forEach(t=>{const c=center(t);const e=sprite(fxd.hit,c.x-c.h*.55,c.y-c.h*.55,c.h*1.1*(fxd.big?1.4:1),{});anim(e,[{opacity:0,transform:`scale(.5) rotate(${i*70-20}deg)`},{opacity:1,transform:`scale(1.1) rotate(${i*70}deg)`},{opacity:0,transform:`scale(1.3) rotate(${i*70+10}deg)`}],380).then(()=>e.remove())});await sleep(160)}
   if(fxd.wave){allT.forEach(t=>{const c=center(t);const e=sprite(fxd.wave,c.x-c.h*.5,c.y-c.h*.4,c.h*.9);anim(e,[{opacity:0,transform:'translateX(-60%) scaleX(.6)'},{opacity:1},{opacity:0,transform:'translateX(20%) scaleX(1.2)'}],380).then(()=>e.remove())})}
   await impact(res,fxd);
   setPose(heroEl,heroPose(st.cls,'dash'));await anim(heroEl,[{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}],320);heroEl.style.zIndex=86;setPose(heroEl,heroPose(st.cls,'idle'));cam(1,0)}
  else{/* 원거리: 시전 → 투사체 → 명중 */
   setPose(heroEl,heroPose(st.cls,'atk'));cam(1.03,0);
   if(fxd.start){const e=sprite(fxd.start,hc.x+hc.h*.05,hc.y-hc.h*.35,hc.h*.7);anim(e,[{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(1.2)'}],420).then(()=>e.remove());await sleep(220)}
   snd(fxd.sfx||'atk.magic');
   if(fxd.sky){/* 하늘에서 떨어짐 (메테오·화살 비) */const drops=fxd.rain?Math.min(10,Math.max(4,res.hits.length)):1;
    await Promise.all(Array.from({length:drops},(_,i)=>{const t=allT[i%allT.length];const c=center(t);const sz=fxd.rain?c.h*.6:c.h*1.6;const e=sprite(fxd.sky,c.x-sz/2+(fxd.rain?(i%3-1)*sz*.4:0),c.y-sz/2,sz,{});
     return sleep(i*70).then(()=>anim(e,[{opacity:0,transform:`translate(${fxd.rain?20:60}%,-${fxd.rain?260:180}%) rotate(${fxd.rain?100:0}deg)`},{opacity:1,offset:.3},{opacity:1,transform:`translate(0,0) rotate(${fxd.rain?100:0}deg)`}],fxd.rain?360:620,{easing:'cubic-bezier(.55,0,1,.45)'})).then(()=>e.remove())}))}
   else{const shots=skill.volley?res.hits.length:1;const projs=[];
    for(let i=0;i<shots;i++){const t=skill.volley?(monEls[res.hits[i].uid]||tEl):tEl;const c=center(t);const sz=hc.h*(fxd.big?.95:.6);
     const e=sprite(fxd.proj,hc.x,hc.y-hc.h*.15-sz/2,sz,{});const dx=c.x-hc.x-sz/2,dy=c.y-(hc.y-hc.h*.15);const arc=skill.cls==='archer'?-hc.h*.25:-hc.h*.08;
     projs.push(anim(e,[{opacity:0,transform:'translate(0,0) scale(.6)'},{opacity:1,offset:.1},{transform:`translate(${dx*.5}px,${dy*.5+arc}px) scale(1)`,offset:.5},{opacity:1,transform:`translate(${dx}px,${dy}px) scale(1)`}],340,{easing:'linear'}).then(()=>e.remove()));await sleep(110)}
    await Promise.all(projs)}
   await impact(res,fxd);setPose(heroEl,heroPose(st.cls,'idle'));cam(1,0)}}
 /* 명중: 대상 번쩍임·흔들림·피해 숫자 (엔진이 정한 숫자 그대로) */
 async function impact(res,fxd){const byU={};res.hits.forEach(x=>{(byU[x.uid]=byU[x.uid]||[]).push(x)});const crit=res.hits.some(x=>x.crit);
  if(crit){snd('crit');shake(10)}else shake(5);
  for(const [uid,hs] of Object.entries(byU)){const el=monEls[uid];if(!el)continue;const c=center(el);
   if(fxd.hit&&!(C.range==='melee')){const e=sprite(fxd.hit,c.x-c.h*.5,c.y-c.h*.5,c.h*(fxd.big?1.3:1));anim(e,[{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1.05)'},{opacity:0,transform:'scale(1.25)'}],420).then(()=>e.remove())}
   const m=B.mons.find(x=>x.uid===uid);setPose(el,monPose(m.id,'hit'));flash(el);snd('hit');
   anim(el.querySelector('.body'),[{translate:'0 0'},{translate:'8px 0'},{translate:'-4px 0'},{translate:'0 0'}],300,{fill:'none'});
   hs.forEach((x,i)=>setTimeout(()=>pop(el,x.miss?'빗나감':x.weak?`${x.dmg} <small>약한 공격</small>`:x.crit?`<small>치명타!</small>${x.dmg}`:x.dmg,x.miss?'miss':x.crit?'crit':x.weak?'weak':''),i*140*S.speed))}
  sync();await sleep(520+Math.min(6,res.hits.length)*90);
  for(const uid of Object.keys(byU)){const m=B.mons.find(x=>x.uid===uid),el=monEls[uid];if(!m||!el)continue;
   if(m.dead&&!el._dead){el._dead=1;snd('mon.die');anim(el.querySelector('.body'),[{opacity:1,filter:'none'},{opacity:0,filter:'brightness(2.5) blur(2px)',transform:(MON_FLIP[m.id]?'scaleX(-1) ':'')+'translateY(10px) scale(.92)'}],620);pop(el,'처치!','kill')}
   else setPose(el,monPose(m.id,'idle'))}
  (res.status||[]).forEach(s=>{if(s.applied){const el=monEls[s.uid];pop(el,'결빙!','ice');snd('ice')}});await sleep(300)}
 /* 몬스터 차례: 안내 → 방어 게이지(무대는 그대로 보임) → 몬스터마다 공격 연출 → 최종 피해 */
 async function monsterPhase(){const att=B.alive().filter(m=>!m.frozen);
  const names=att.map(m=>{const a=ATK_N[(D.MONSTERS[m.id].art||{}).atkType]||['공격','근접'];return `<span class="who"><img src="${art(`mon.${MON_ART[m.id]}`)}" alt="">${esc(m.n)} · ${a[0]} <i class="gm-chip melee">${a[1]}</i></span>`});
  att.forEach(m=>{setPose(monEls[m.uid],monPose(m.id,'ready'));monEls[m.uid].classList.add('wind')});
  await banner(att.length?`<b>몬스터 공격 준비!</b><div class="atk">${names.join('')}</div>`:'<b>몬스터가 얼어서 움직이지 못해요</b>','foe',att.length?1200:900);
  let tier=null;if(att.length&&DEF.gaugeReady(B.cfg)){tier=await defend(att)}
  const mres=B.monsterTurn(tier);st.log.push({t:'mon',tier:mres.tier,dmg:mres.dmg});
  for(const a of mres.acts){const m=B.mons.find(x=>x.uid===a.uid),el=monEls[a.uid];if(!el)continue;el.classList.remove('wind');if(a.frozen){pop(el,'얼어붙음','ice');continue}
   await monAttack(m,el,mres)}
  B.mons.forEach(m=>{const el=monEls[m.uid];el.classList.remove('wind');if(!m.dead)setPose(el,monPose(m.id,'idle'))});
  if(mres.attackers){setPose(heroEl,heroPose(st.cls,mres.tier==='evade'?'dash':mres.tier==='fail'?'hurt':'guard'));
   pop(heroEl,mres.tier==='evade'?'회피!':`-${mres.dmg}`,mres.tier==='evade'?'miss':'hurt');if(mres.dmg>0){snd('hit.hero');shake(8);flash(heroEl)}else snd(mres.tier==='evade'?'evade':'guard')}
  sync();await sleep(700);if(B.phase!=='lose')setPose(heroEl,heroPose(st.cls,'idle'));return mres}
 async function monAttack(m,el,mres){const t=(D.MONSTERS[m.id].art||{}).atkType||'lunge';const hc=center(heroEl),mc=center(el);
  setPose(el,monPose(m.id,'attack'));snd('mon.attack');
  const dx=hc.x-mc.x+(hc.h*.35+mc.h*.35),dy=(parseFloat(heroEl.style.top)-parseFloat(el.style.top))/100*actors.getBoundingClientRect().height;
  const path=t==='hop'?[{transform:'translate(0,0)'},{transform:`translate(${dx*.5}px,${dy*.5-mc.h*.5}px)`,offset:.5},{transform:`translate(${dx}px,${dy}px)`}]:
   t==='slam'?[{transform:'translate(0,0)'},{transform:`translate(${dx*.8}px,${dy*.8-mc.h*.3}px)`,offset:.7},{transform:`translate(${dx}px,${dy}px)`}]:[{transform:'translate(0,0)'},{transform:`translate(${dx}px,${dy}px)`}];
  const z=el.style.zIndex;el.style.zIndex=95;await anim(el,path,t==='lunge'?260:380,{easing:'cubic-bezier(.5,0,.75,0)'});
  const s=sprite('fxs.sword.impact',hc.x-hc.h*.4,hc.y-hc.h*.45,hc.h*.8);anim(s,[{opacity:0,transform:'scale(.5)'},{opacity:1},{opacity:0,transform:'scale(1.2)'}],300).then(()=>s.remove());
  if(t==='slam')shake(9);flash(heroEl);setPose(heroEl,heroPose(st.cls,mres.tier==='evade'?'dash':mres.tier==='fail'?'hurt':'guard'));
  await sleep(160);await anim(el,[{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}],300);el.style.zIndex=z;setPose(el,monPose(m.id,'idle'))}
 /* 방어 게이지: 엔진 판정(DEF.createSession·judge)을 그대로 씀, 입력 시각으로 판정 */
 function defend(att){return new Promise(res=>{const lv=B.attackLevel();let G=DEF.gaugeFor(lv,B.cfg);const box_=$('.b-def',root),dg=$('.dg',box_);box_.hidden=false;root.classList.add('defending');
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
  if(auto){/* 자동 검사: 지정 단계가 나오는 시각에 누름 (판정은 엔진) */const want=auto.split(',')[st.log.filter(x=>x.t==='mon').length%auto.split(',').length];
   const tgt={evade:0,great:G.half.evade+.004,good:G.half.great+.004,normal:G.half.good+.004,slight:G.half.normal+.004,fail:.49}[want]||0;const pos=.5-tgt;const ms=pos/(G.cps*2)*1000;setTimeout(()=>press(sess.t0+ms),Math.max(0,ms)*1)}})}
 /* 미니게임: 실제 MG2 출제·판정 그대로, 전투 배경 위 오버레이 */
 async function minigame(skill){const auto=Q.get('mg');if(auto){const a=auto.split(',');const v=a[st.log.filter(x=>x.t==='atk').length%a.length];await banner(`<b>미니게임</b> (자동 검사: ${v})`,'mg',500);return v}
  const host=$('.b-mg',root);host.hidden=false;root.classList.add('mg-on');
  const id=MG2.pick({hist:st.hist,commit:false});const o=MG2.prepare(id,S.age,skill.cat,{hist:st.hist});const cf=MG2.config(id,S.age,skill.cat),rules=MG2.rulesOf(id,cf,o.problem);
  const status=()=>({player:{hp:B.player.hp,maxHp:B.player.maxHp,mp:B.player.mp,maxMp:B.player.maxMp},mons:B.mons.map(m=>({n:m.n,lv:m.lv,hp:m.hp,maxHp:m.maxHp,dead:m.dead,target:m.uid===B.target}))});
  host.dataset.skill=skill.cat;host.style.setProperty("--sk-img",`url("${new URL(art(`fx.${skill.cls}.${skill.fx.d}`),location.href).href}")`);
  const out=await BP2.MG2UI.play(host,{id,cfg:cf,problem:o.problem,rules,skill,status,inert:[$('.b-cmd',root),$('.b-top',root)]});
  host.hidden=true;root.classList.remove('mg-on');const r=out&&out.battle?out.battle:MG2.toBattle(out&&out.result);return r}
 /* 한 턴 */
 async function useSkill(id){if(lock||B.phase!=='player')return;const u=B.canUse(id);if(!u.ok){if(u.why==='mana')toast('MP가 부족해요');return}
  lock=true;snd('ui.ok');const skill=D.SKILL[id];const t=B.begin(id);if(!t||!t.ok){lock=false;return}sync();
  const mg=await minigame(skill);
  await banner(mg==='success'?'<b class="ok">성공!</b>':mg==='timeout'?'<b class="bad">시간 초과</b>':'<b class="bad">실패</b>',mg==='success'?'ok':'bad',700);
  const res=B.playerAttack(id,mg,B.target);st.log.push({t:'atk',skill:id,mg,outcome:res&&res.outcome,hits:res&&res.hits.map(x=>[x.uid,x.dmg,!!x.crit,!!x.miss])});
  if(res){if(res.outcome==='weak')await banner('<b>약한 공격</b>','weak',500);await heroAttack(skill,res)}
  sync();
  if(B.phase==='monster'){await monsterPhase()}
  if(B.phase==='win'){lock=true;sync();return victory()}
  if(B.phase==='lose'){lock=true;sync();return defeat()}
  lock=false;sync()}
 async function victory(){setPose(heroEl,heroPose(st.cls,'win'));snd('win');bgm('field');await banner('<b class="win">승리!</b>','win',1100);
  const rw=B.mons.map(m=>HUNT.rollReward(m.id,RNG.seeded((st.seed^m.uid.charCodeAt(1)*2654435761)>>>0),{rv:B.rv,cls:st.cls,owned:st.skills,skillRng:RNG.seeded((st.seed+7)>>>0)}));
  const gold=rw.reduce((a,r)=>a+r.gold,0),exp=rw.reduce((a,r)=>a+r.exp,0),drops=rw.filter(r=>r.drop);
  g.__drResult={win:true,turns:B.turn,hp:B.player.hp,mp:B.player.mp,mons:B.mons.map(m=>m.hp),log:st.log,gold,exp};
  if(Q.get('noreward'))return;
  const v=await modal(`<div class="gm-reward"><div class="burst">${g.DR_UI.chestSvg()}</div><h2 class="gm-title" style="font-size:var(--fs-xxl)">승리 보상</h2>
   <div class="items"><div><span class="gm-slot" data-r="rare" style="--sz:64px"><img src="${art('ui.exp')}" alt=""></span>EXP +${exp}</div><div><span class="gm-slot" data-r="legendary" style="--sz:64px"><img src="${art('ui.gold')}" alt=""></span>${gold} 골드</div>
   ${drops.map(d=>`<div><span class="gm-slot" data-r="rare" style="--sz:64px"><img src="${art(d.drop.kind==='weapon'?`item.weapon.${st.cls}.1`:'item.armor.1')}" alt=""></span>장비 상자</div>`).join('')}</div>
   <p class="gm-sub">보상 계산: 실제 RPG2 보상 규칙(BP2.HUNT.rollReward)</p><div class="acts"><button class="gm-btn alt" data-v="again">다시 전투</button><button class="gm-btn" data-v="map">모험 지도로</button></div></div>`,{cap:'전투 결과',dismiss:false});
  if(v==='again')go('battle',arg,{force:true});else go('map')}
 async function defeat(){setPose(heroEl,heroPose(st.cls,'faint'));snd('lose');g.__drResult={win:false,turns:B.turn,hp:B.player.hp,mp:B.player.mp,mons:B.mons.map(m=>m.hp),log:st.log};
  if(Q.get('noreward'))return;const v=await modal(`<div style="text-align:center"><h2 class="gm-title" style="font-size:var(--fs-xxl)">쓰러졌어요</h2><p>왕국에서 쉬면 HP·MP가 회복돼요.</p><div class="acts"><button class="gm-btn alt" data-v="again">다시 도전</button><button class="gm-btn" data-v="map">모험 지도로</button></div></div>`,{cap:'패배',dismiss:false});
  if(v==='again')go('battle',arg,{force:true});else go('map')}
 /* 메뉴 */
 $('.b-pause',root).onclick=$('.b-menu',root).onclick=async()=>{if(lock)return;const v=await modal(`<div style="display:grid;gap:.7em;min-width:min(80vw,320px)"><button class="gm-btn" data-v="resume">계속하기</button><button class="gm-btn alt" data-v="settings">설정</button><button class="gm-btn alt" data-v="map">전투 나가기 (시안)</button></div>`,{cap:'전투 메뉴'});
  if(v==='settings')g.DR_UI.settings();else if(v==='map')go('map')};
 $('.b-guard',root).title='몬스터가 공격할 때 방어 게이지가 나타나요';
 g.__drUse=useSkill;
 /* 시작 연출 */
 await banner(`<b>${B.mons.length}마리의 몬스터가 나타났다!</b>`,'start',900);sync();
 if(Q.get('autoplay')){/* 자동 진행 (검사·영상용): 대상을 바꿔 가며 스킬 순서대로 */let k=0;while(B.phase==='player'&&k<40){const alive=B.alive();B.setTarget(alive[k%alive.length].uid);sync();await sleep(500);const ids=st.skills.filter(i=>B.canUse(i).ok);await useSkill(ids[k%ids.length]||st.skills[0]);k++}}
 }};
})(window);
