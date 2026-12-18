/* Brain Park RPG2 · 결투장 01 — 화면 (왕국 → 결투장 → AI 무한대전)
   계산은 하지 않는다: 판정 BP2.ARENA, AI BP2.ARENA_AI, 진행·저장 BP2.ARENA_RUN 의 결과(event)를 보여 주기만 한다.
   연출은 기존 전투 연출 엔진(CP: cp-engine·cp-skills·cp-fx)을 두 캐릭터 기준으로 재사용한다. 애니메이션 콜백에서 피해를 다시 계산하지 않는다.
   일반 전투 화면(js/battle.js)·미니게임·방어 게이지·보상·장비·챕터는 부르지 않는다. */
(function(g){
'use strict';
const {S,Q,$,$$,h,esc,sleep,art,has,box,snd,bgm,SCREENS,go,toast,modal}=g.DR;
const BP2=g.BP2,D=BP2.DATA,AR=BP2.ARENA,AI=BP2.ARENA_AI,RUN=BP2.ARENA_RUN;const CP=g.CP;
const CAT_N={sub:'보조',main:'주',power:'강화',ult:'필살기'};
const TYPE_N=AI.TYPES;
/* ---- 진행 객체 (결투장 전용 시험 저장 한 곳) ---- */
const acct=()=>(Q.get('acct')||'trial').replace(/[^\w-]/g,'').slice(0,40)||'trial';
let run=null;
function equippedOf(cls){/* 시험판(proto)은 직업 스킬 4종을 모두 장착한 상태로 전투한다 → 그대로 복사. ?equip=id,id,,id 로 빈 등급(대여) 시험 */
 const q=Q.get('equip');if(q!=null){const ids=q.split(',');const o={};AR.CATS.forEach((c,i)=>{if(ids[i])o[c]=ids[i]});return o}
 const o={};D.SKILLS.filter(s=>s.cls===cls).forEach(s=>{o[s.cat]=s.id});return o}
function getRun(){if(!run||run.key!==keyFor()){run=RUN.Run({storage:localStorage,key:keyFor(),DATA:D,player:{name:'나',cls:S.cls,equipped:equippedOf(S.cls)},
  seed:Q.get('aseed')!=null?(+Q.get('aseed'))>>>0:undefined,first:Q.get('first')||undefined,chooser:testChooser(),oppCls:Q.get('arenaTest')==='1'&&Q.get('oppcls')||undefined}).load()}else run.reload();
 /* 직업을 바꿨으면 진행 중이 아닌 다음 경기부터 새 직업으로 */
 return run}
/* 개발 검사 전용(?arenaTest=1&aiscript=50,power,30,ult): 상대 수를 정해 둔 순서로. 일반 실행에서는 쓰지 않음 (정직한 AI 그대로) */
function testChooser(){if(Q.get('arenaTest')!=='1'||!Q.get('aiscript'))return undefined;const L=Q.get('aiscript').split(',').map(x=>/^\d+$/.test(x)?+x:x);
 return (v)=>{const i=v.log.length;const c=L[i%L.length];const legal=v.role==='att'?v.me.atk:v.me.def;return legal.includes(c)?c:legal[0]}}
const keyFor=()=>'bp-arena-trial:v1:'+acct();
g.__arena={get run(){return run},getRun};
/* ---- 공통 그림 ---- */
const skIcon=s=>has(`cp.icon.${s.id}`)?`cp.icon.${s.id}`:(has(`fx.${s.cls}.${s.fx.d}`)?`fx.${s.cls}.${s.fx.d}`:'ui.attack');
const HERO_FALL={idle:['pose.hero.C.ready','hero.C'],dash:['hero.C.dash','pose.hero.C.evade'],evade:['pose.hero.C.evade'],hurt:['pose.hero.C.hurt'],hit:['pose.hero.C.hurt'],hitBig:['pose.hero.C.hurt'],guard:['pose.hero.C.guard'],win:['pose.hero.C.win'],faint:['pose.hero.C.faint'],
 cast:['hero.C.cast','pose.hero.C.charge'],charge:['pose.hero.C.charge','hero.C.cast'],special:['pose.hero.C.special']};
const CASTY=/raise|flick|palm|charge|call|circle|gather|lotus|talisman|taiji|sky|iai|aim|nock|draw/i;
function heroPose(cls,p){if(p==='hit'||p==='hitBig')p='hurt';const c=`cp.hero.${cls}.${p}`;if(has(c))return c;
 const L=(HERO_FALL[p]||(CASTY.test(p)?HERO_FALL.cast:['hero.C.atk','pose.hero.C.attack2','hero.C.cast'])).map(k=>k.replace('C',cls));const f=L.find(has);if(f)return f;
 return has(`cp.hero.${cls}.idle`)?`cp.hero.${cls}.idle`:`hero.${cls}`}
function place(el,k,stageH,hFrac){const b=box(k),img=el.querySelector('.spr');const H=stageH*hFrac;/* 3차-0: rh(직업 기준 키) 있으면 자세마다 같은 배율 */const ih=H/(b.rh||b.h),iw=ih;
 if(el.dataset.k!==k||img.style.height!==ih+'px'){img.src=art(k);img.style.height=ih+'px';img.style.width=iw+'px';img.style.left=(-b.cx*iw)+'px';img.style.top=(-b.y1*ih)+'px'}
 el.style.setProperty('--vh',H+'px');el.style.setProperty('--vw',(b.w*iw)+'px');el.dataset.k=k;el._m={b,iw,ih}}
const pctIcon=p=>`<span class="a-shield-ic p${p}" aria-hidden="true"><svg viewBox="0 0 40 46"><path d="M20 2 L37 8 V22 C37 33 29 41 20 44 C11 41 3 33 3 22 V8 Z"/></svg><b>${p}</b></span>`;
const reasonText=(r,st,me)=>{const A=st.order[0];const who=x=>x==='p'?'내가':'상대가';
 if(r.reason==='DOUBLE_KO')return '마지막 공격으로 둘 다 쓰러졌어요. 동시 탈락 무승부!';
 if(r.reason==='HP_TIE')return `4라운드가 끝났고 남은 HP가 ${st.sides.p.hp}로 같아요. 무승부!`;
 if(r.reason==='HP')return `4라운드가 끝났어요. 남은 HP ${st.sides.p.hp} 대 ${st.sides.o.hp}, ${who(r.winner)} 더 많이 남았어요.`;
 if(r.reason==='FORFEIT')return '기권해서 경기가 끝났어요.';
 if(r.reason==='KO'){if(r.lastAttack)return `${r.winner===A?'후공이 마지막 공격으로도 쓰러뜨리지 못했어요.':''} ${who(r.winner)} 이겼어요!`.trim();
  return r.winner===A?`${who(r.winner)} 쓰러뜨렸어요!`:`후공의 공격으로 선공이 먼저 쓰러졌어요. ${who(r.winner)} 즉시 승리!`}return ''};

/* =============== 결투장 입구 (로비) =============== */
SCREENS.arena={async enter(root){bgm('field');const R=getRun();const sv=R.save,run_=sv.run,M=sv.match;const going=M&&(M.state.status==='play'||!M.acked&&M.state.status==='done');const resultWaiting=M&&M.state.status==='done'&&!M.acked;const C=D.CLASSES[S.cls];
 const last=sv.lastRun;
 root.innerHTML=`${g.DR_UI.topbar({title:'결투장'})}
 <div class="a-lobby">
  <div class="a-mode gm-frame"><span class="gm-cap">AI 무한대전</span>
   <div class="a-mode-h"><img src="${art(`hero.${S.cls}`)}" alt=""><div><h2 class="gm-h">다른 모험가와 1대1 결투</h2>
    <p class="gm-sub">공격 카드와 방어막을 몰래 고르고 동시에 공개해요. 한 경기 최대 4라운드, 이기면 새 상대가 계속 나와요.</p></div></div>
   <ul class="a-rules"><li><b>결투장에서는 모두 체력 100, 같은 등급은 같은 공격력</b>이에요. (보조 20 · 주 40 · 강화 60 · 필살기 100)</li>
    <li>공격 4장(보조·주·강화·필살기)과 방어막 4장(30%·50%·80%·100%)을 <b>한 번씩만</b> 써요.</li>
    <li>선공이 쓰러뜨려도 <b>후공에게 마지막 공격 기회</b>가 있어요.</li>
    <li>미니게임과 방어 게이지는 없어요. 레벨·장비·물약도 승부에 영향이 없어요.</li></ul>
   <div class="a-rec"><div><small>지금 연승</small><b data-t="streak">${run_.streak}</b></div><div><small>최고 기록</small><b data-t="best">${Math.max(sv.best||0,run_.best)}</b></div>
    <div><small>내 직업</small><b>${esc(C.n)}</b></div></div>
   ${last&&!going&&run_.matches===0?`<p class="gm-sub a-lastrun">지난 도전: ${last.streak}연승에서 끝났어요.</p>`:''}
   <div class="acts"><button class="gm-btn lg" data-a="${going?'resume':'start'}">${resultWaiting?'결과 보기':going?'이어하기':'도전 시작'}</button><button class="gm-btn alt" data-go="kingdom">왕국으로</button></div>
   ${going?`<p class="gm-sub">진행 중인 경기: ${esc(M.opp.name)} · ${M.state.round}라운드</p>`:''}
  </div></div>${g.DR_UI.dock('kingdom')}`;g.DR_UI.wire(root);
 root.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;snd('ui.ok');go('arenaMatch',{mode:b.dataset.a})})}};

/* =============== 경기 화면 =============== */
let leaveFns=[];
SCREENS.arenaMatch={leave(){leaveFns.forEach(f=>{try{f()}catch(e){}});leaveFns=[];try{CP.skip();CP.stop()}catch(e){}CP.actors=[];CP.layer=null;CP.cam.el=null;g.__arenaUI=null},
async enter(root,arg){arg=arg||{};const R=getRun();
 {const M0=R.match;/* 진행 중이면 이어하기, 끝났지만 정산 전이면 결과(정산은 한 번만), 끝났으면 새 경기 (패배 뒤면 0승부터) */
  if(!M0)R.startMatch();else if(M0.state.status==='done'&&M0.final&&M0.acked){if(M0.final.out==='lose')R.newRun();R.startMatch()}}
 let M=R.match;let st=M.state;
 const sideName=s=>s==='p'?'나':esc(M.opp.name);
 root.innerHTML=`
 <div class="a-top">
  <div class="a-pl me gm-frame thin"><div class="por"><img src="${art(`hero.${st.sides.p.cls}`)}" alt=""></div><div class="inf"><div class="nm"><b>나</b> <small>${esc(D.CLASSES[st.sides.p.cls].n)}</small> <i class="a-ord"></i></div>
   <div class="a-hp"><div class="gm-bar hp" style="--bh:16px"><b></b><i></i></div><span class="num"></span></div></div></div>
  <div class="a-mid"><div class="rd"></div><div class="sk"></div></div>
  <div class="a-pl foe gm-frame thin"><div class="inf"><div class="nm"><i class="a-ord"></i> <small>${esc(D.CLASSES[st.sides.o.cls].n)}</small> <b>${esc(M.opp.name)}</b></div>
   <div class="a-hp"><span class="num"></span><div class="gm-bar mon" style="--bh:16px"><b></b><i></i></div></div></div><div class="por"><img src="${art(`hero.${st.sides.o.cls}`)}" alt=""></div></div>
  <button class="gm-ibtn a-pause" aria-label="결투 메뉴"><img src="${art('ui.settings')}" alt=""></button>
 </div>
 <div class="b-stage a-stage"><img class="b-bg" src="${art('bg.forest')}" alt=""><div class="a-mirror"><div class="b-world a-world"><div class="b-actors"></div><div class="b-fx"></div></div></div>
  <div class="b-banner" aria-live="polite"></div><div class="a-reveal" hidden></div><button class="cp-skip" hidden aria-label="연출 건너뛰기">건너뛰기 ▶▶</button></div>
 <div class="a-cmd gm-frame thin">
  <div class="a-role"><b class="t"></b><span class="s"></span></div>
  <div class="a-cards" role="radiogroup"></div>
  <div class="a-foot"><div class="a-foe-left"></div><button class="gm-btn lg a-go" disabled>확정!</button></div>
 </div>`;
 root.classList.add('a-screen');
 const stage=$('.a-stage',root),world=$('.a-world',root),mirror=$('.a-mirror',root),actors=$('.b-actors',root),fx=$('.b-fx',root);
 CP.layer=CP.Layer(world);CP.cam.el=world;CP.opts.q=localStorage.getItem('bp-cp-q')||'high';CP.opts.rm=document.body.classList.contains('rm')||matchMedia('(prefers-reduced-motion: reduce)').matches;
 CP.opts.cutin=(localStorage.getItem('bp-cp-fx')||'full')==='full';CP.clock.rate=1/S.speed;CP.start();
 /* 두 캐릭터: 같은 요소에 '공격 쪽(오른쪽을 봄)' 행동 주체와 '방어 쪽(왼쪽을 봄)' 행동 주체를 하나씩 둔다.
    상대가 공격할 때는 무대(a-mirror)를 좌우로 뒤집어, 기존 스킬 연출(왼쪽 → 오른쪽)을 그대로 쓰면서 화면에서는 상대가 오른쪽에서 공격하게 한다. */
 const els={},act={};let mobile=false,mirrored=false;
 for(const s of ['p','o']){const cls=st.sides[s].cls;const el=h(`<div class="actor hero a-${s}" data-uid="${s}"><div class="shadow"></div><div class="body"><img class="spr" alt="${s==='p'?'나':esc(M.opp.name)}"></div><div class="a-aura"></div></div>`);
  actors.appendChild(el);els[s]=el;const setPose=(e,k)=>{place(e,k,stageH(),heroFrac());if(e._actor)e._actor.key=k};
  act[s]={R:CP.Actor(el,{kind:'hero',cls,facing:'right',poseKey:p=>heroPose(cls,p),setPose}),L:CP.Actor(el,{kind:'hero',cls,facing:'left',poseKey:p=>heroPose(cls,p),setPose})}}
 const stageH=()=>{const r=actors.getBoundingClientRect();return Math.min(r.height,r.width*(mobile?1.1:.62))};
 const heroFrac=()=>mobile?.36:.5;
 /* 서 있는 자리: 논리 왼쪽(공격 쪽) · 오른쪽(방어 쪽) */
 function slots(){return mobile?{L:[.26,.9],R:[.74,.9]}:{L:[.3,.9],R:[.7,.9]}}
 function arrange(attSide){const r=actors.getBoundingClientRect();mobile=r.width/r.height<1.05;const SL=slots();
  /* 화면에서 나는 항상 왼쪽, 상대는 오른쪽. 상대가 공격하면 뒤집힌 무대의 왼쪽(=화면 오른쪽)에 상대를 둔다 */
  mirrored=attSide==='o';mirror.classList.toggle('on',mirrored);
  const pos={p:mirrored?SL.R:SL.L,o:mirrored?SL.L:SL.R};
  for(const s of ['p','o']){const el=els[s];el.style.left=pos[s][0]*100+'%';el.style.top=pos[s][1]*100+'%';
   const a=(s===attSide)?act[s].R:act[s].L;el._actor=a;a.key=el.dataset.k||heroPose(st.sides[s].cls,'idle');place(el,a.key,stageH(),heroFrac());a.reset();a.apply()}
  CP.actors=[act.p[attSide==='p'?'R':'L'],act.o[attSide==='o'?'R':'L']];CP.layer&&CP.layer.resize()}
 const ro=new ResizeObserver(()=>arrange(curAtt()));ro.observe(stage);leaveFns.push(()=>ro.disconnect());
 const curAtt=()=>{const s=R.match.state;return s.status==='play'?AR.roles(s).att:(s.log.length?s.log[s.log.length-1].att.side:'p')};
 /* ---- 표시 ---- */
 function bar(el,v,m){const p=m?Math.max(0,Math.min(100,v/m*100)):0;el.style.setProperty('--v',p+'%');setTimeout(()=>el.style.setProperty('--lag',p+'%'),20)}
 const shownHp={p:st.sides.p.hp,o:st.sides.o.hp};
 function hpSet(s,v){shownHp[s]=v;const pl=$(`.a-pl.${s==='p'?'me':'foe'}`,root);bar($('.gm-bar',pl),v,st.sides[s].maxHp);$('.num',pl).innerHTML=`<b>${v}</b><small>/${st.sides[s].maxHp}</small>`;pl.classList.toggle('zero',v===0)}
 function syncTop(){st=R.match.state;const A=st.order[0];
  $('.a-pl.me .a-ord',root).textContent=A==='p'?'선공':'후공';$('.a-pl.foe .a-ord',root).textContent=A==='o'?'선공':'후공';
  $('.a-mid .rd',root).innerHTML=`<b>${Math.min(st.round,st.cfg.rounds)}</b><small>/ ${st.cfg.rounds} 라운드</small>`;
  $('.a-mid .sk',root).innerHTML=`🏆 ${R.run.streak}연승 <small>최고 ${Math.max(R.save.best||0,R.run.best)}</small>`}
 hpSet('p',st.sides.p.hp);hpSet('o',st.sides.o.hp);syncTop();
 const banner=async(html,cls,ms)=>{(g.__arenaBanners=g.__arenaBanners||[]).push(cls||'');const b=$('.b-banner',root);b.className='b-banner show '+(cls||'');b.innerHTML=html;await sleep(ms||900);b.className='b-banner'};
 const pop=(el,text,cls)=>{const a=el._actor;const g0=CP.geo(a);const d=h(`<div class="dmg ${cls||''}">${text}</div>`);d.style.left=g0.c.x+'px';d.style.top=(g0.box.y0+g0.h*.28)+'px';if(mirrored)d.classList.add('a-unflip');fx.appendChild(d);setTimeout(()=>d.remove(),1500*Math.max(S.speed,.3))};
 /* ---- 카드 영역 ---- */
 let sel=null,busy=false;
 function renderCmd(){st=R.match.state;const role=AR.roleOf(st,'p');const me=st.sides.p,fo=st.sides.o;sel=null;
  const cmd=$('.a-cmd',root);cmd.dataset.role=role;
  const lc=st.lastChance;
  $('.a-role .t',root).textContent=role==='att'?(lc?'마지막 공격 기회! 공격 카드를 고르세요':'내 공격 차례 · 공격 카드 1장'):(lc?'상대의 마지막 공격! 방어막을 고르세요':'상대 공격 차례 · 방어막 1장');
  $('.a-role .s',root).textContent=role==='att'?'카드를 눌러 고르고, 바꾸고 싶으면 다른 카드를 눌러요. 확정하면 상대 방어막과 동시에 공개돼요.':'상대도 공격 카드를 이미 골랐어요. 방어막을 골라 확정하면 동시에 공개돼요.';
  const cards=$('.a-cards',root);
  if(role==='att'){cards.innerHTML=AR.CATS.map(c=>{const L=me.loadout[c],s=D.SKILL[L.id];const used=!me.atk.includes(c);const base=st.cfg.dmg[c];
    return `<button class="a-card atk${used?' used':''}" data-card="${c}" role="radio" aria-checked="false" ${used?'disabled':''} aria-label="${CAT_N[c]} ${esc(L.n)} 공격력 ${base}${used?' 사용함':''}">
     <span class="cat">${CAT_N[c]}</span>${L.borrowed?'<span class="brw" title="빈 등급이라 기본 스킬을 빌려 써요">대여</span>':''}<img src="${art(skIcon(s))}" alt=""><span class="nm">${esc(L.n)}</span><span class="pw">공격력 <b>${base}</b></span>
     ${used?'<span class="usedmark">✓ 사용함</span>':`<span class="pv" aria-label="상대 방어막별 예상 피해">${fo.def.map(p=>`<i><em>${p}%</em>${AR.damage(base,p)}</i>`).join('')}</span>`}</button>`}).join('')}
  else{cards.innerHTML=st.cfg.shields.map(p=>{const used=!me.def.includes(p);
    return `<button class="a-card def${used?' used':''}" data-card="${p}" role="radio" aria-checked="false" ${used?'disabled':''} aria-label="방어막 ${p}%${used?' 사용함':''}">
     <span class="cat">방어막</span>${pctIcon(p)}<span class="nm">${p===100?'완전 방어':p+'% 막기'}</span>
     ${used?'<span class="usedmark">✓ 사용함</span>':`<span class="pv" aria-label="상대 남은 공격별 예상 피해">${fo.atk.map(c=>`<i><em>${CAT_N[c]}</em>${AR.damage(st.cfg.dmg[c],p)}</i>`).join('')}</span>`}</button>`}).join('')}
  /* 상대가 아직 쓸 수 있는 카드 (소진한 칸도 자리 유지) */
  const foeList=role==='att'?st.cfg.shields.map(p=>`<span class="${fo.def.includes(p)?'':'used'}">${p}%</span>`).join(''):AR.CATS.map(c=>`<span class="${fo.atk.includes(c)?'':'used'}">${CAT_N[c]} ${st.cfg.dmg[c]}</span>`).join('');
  $('.a-foe-left',root).innerHTML=`<small>${role==='att'?'상대 남은 방어막':'상대 남은 공격'}</small><div>${foeList}</div><small class="ai-st">상대: 선택 완료 · 비공개</small>`;
  const goBtn=$('.a-go',root);goBtn.disabled=true;goBtn.textContent=role==='att'?'공격 확정!':'방어 확정!';
  setBusy(false);
  /* 한 장만 남아도 자동으로 내지 않고 확정 기회를 준다 (미리 골라 둠) */
  const left=$$('.a-card:not(.used)',root);if(left.length===1)pick(left[0].dataset.card)}
 function pick(card){if(busy)return;sel=card;$$('.a-card',root).forEach(b=>{const on=b.dataset.card===String(card);b.classList.toggle('sel',on);b.setAttribute('aria-checked',on)});$('.a-go',root).disabled=sel==null}
 function setBusy(v){busy=v;$('.a-cmd',root).classList.toggle('busy',v);$('.a-cmd',root).inert=v;if(v)$('.a-go',root).disabled=true}
 $('.a-cards',root).addEventListener('click',e=>{const b=e.target.closest('.a-card');if(!b||b.disabled||busy)return;snd('ui.click');pick(b.dataset.card)});
 $('.a-go',root).addEventListener('click',()=>{if(sel==null||busy)return;confirmPick()});
 g.__arenaUI={pick,confirm:()=>confirmPick(),get busy(){return busy},get sel(){return sel},root};
 /* ---- 확정 → 판정 저장 → 공개·연출 ---- */
 async function confirmPick(){if(busy)return;const st0=R.match.state;const role=AR.roleOf(st0,'p');const card=role==='att'?sel:+sel;const token={match:st0.id,round:st0.round,ex:st0.ex};
  setBusy(true);snd('ui.ok');
  const r=R.commit(card,token);
  if(!r.ok){if(r.why==='stale-tab'){toast('다른 화면에서 진행된 결투가 있어요. 최신 상태로 다시 불러와요');await sleep(600);return go('arenaMatch',{mode:'resume'},{force:true})}
   toast('확정할 수 없어요 ('+r.why+')');renderCmd();return}
  if(r.dup){renderCmd();return}
  await play(r.event);afterEvent(r.event)}
 async function afterEvent(ev){st=R.match.state;syncTop();
  if(ev.end){return finish()}
  if(ev.lastChance){/* 후공 HP 0: 쓰러짐·결과창 없이 마지막 공격 기회 */
   const B=st.order[1];els[B].classList.add('lastchance');await banner(`<b class="lc">마지막 공격 기회!</b><small>${B==='p'?'내가':esc(M.opp.name)+'이(가)'} 남은 공격 하나를 쓸 수 있어요</small>`,'lc',1300)}
  else if(ev.ex===2){await banner(`<b>${st.round}라운드</b>`,'start',650)}
  arrange(AR.roles(st).att);idleAll();renderCmd()}
 function idleAll(){st=R.match.state;for(const s of ['p','o']){const a=els[s]._actor;if(!a)continue;a.acting=false;a.pose(st.lastChance&&s===st.order[1]?'hurt':'idle')}}
 /* 공개: '메테오 100 × 방어막 80% → 피해 20' */
 async function reveal(ev){const at=ev.att.side,df=ev.def.side;const L=st.sides[at].loadout[ev.att.card];const sk=D.SKILL[L.id];
  const rv=$('.a-reveal',root);rv.hidden=false;
  rv.innerHTML=`<div class="rv-row"><div class="rv-card atk ${at}"><small>${at==='p'?'나':esc(M.opp.name)} · ${CAT_N[ev.att.card]}</small><img src="${art(skIcon(sk))}" alt=""><b>${esc(L.n)}</b><em>${ev.base}</em></div>
   <div class="rv-x">×</div><div class="rv-card def ${df}"><small>${df==='p'?'나':esc(M.opp.name)} · 방어막</small>${pctIcon(ev.pct)}<b>${ev.pct}%</b></div></div>
   <div class="rv-eq">${esc(L.n)} ${ev.base} × 방어막 ${ev.pct}% → ${ev.full?'<b class="full">완전 방어!</b>':`피해 <b>${ev.dmg}</b>`}</div>`;
  snd('ui.ok');await sleep(1350);rv.classList.add('out');await sleep(260);rv.hidden=true;rv.classList.remove('out')}
 /* 방어막 전개 (방어 쪽 캐릭터에 붙음) */
 function shieldOn(s,pct){const el=els[s];let sh=el.querySelector('.a-shield');if(sh)sh.remove();sh=h(`<div class="a-shield p${pct}"><i></i><span>${pct}%</span></div>`);if(mirrored)sh.classList.add('a-unflip-txt');el.appendChild(sh);requestAnimationFrame(()=>sh.classList.add('on'));snd('guard');return sh}
 /* 피격 반응: 방어막 비율만큼 약하게 (완전 방어면 밀리지 않음). 연출만, 숫자는 엔진 결과 */
 let curEv=null;const origReact=CP.react;
 const arenaReact=async(T,a,hh,o)=>{const ev=curEv;if(!ev)return origReact(T,a,hh,o);const k=1-ev.pct/100;
  if(ev.full){a.pose('guard');await CP.tween(a,{x:6,rot:1},70,'out');await CP.tween(a,{x:0,rot:0},200,'out');return}
  a.acting=true;a.pose(k>.4?'hurt':'guard');a.bright=.4+.6*k;CP.tween(a,{bright:0},200,'lin');const dir=a.facing==='left'?1:-1;
  await CP.tween(a,{x:dir*(6+20*k),rot:dir*(1+4*k)},70,'out');await CP.tween(a,{x:0,rot:0},230,'out')};
 /* 화면에 보여 줄 타격 수: 다단 스킬은 전체 피해(방어막 1번 적용)를 나눠 표시 */
 const SPLIT={archer_triple:3,archer_rain:4};
 function hitsFor(ev,skillId){const n=SPLIT[skillId]||1;const out=[];let left=ev.dmg,hp=ev.before;
  for(let i=0;i<n;i++){const part=i===n-1?left:Math.floor(ev.dmg/n);left-=part;const before=hp;hp=Math.max(0,hp-part);out.push({uid:ev.def.side,dmg:part,raw:part,crit:false,miss:false,before,after:hp,_part:i,_n:n})}return out}
 async function play(ev){curEv=ev;const at=ev.att.side,df=ev.def.side;arrange(at);
  await reveal(ev);
  const L=st.sides[at].loadout[ev.att.card];const skill=D.SKILL[L.id];const atkA=act[at].R,defA=act[df].L;
  /* 1) 공격 준비 */ atkA.acting=true;atkA.pose('charge');await sleep(260);
  /* 2) 방어막 전개 */ defA.pose('guard');const sh=shieldOn(df,ev.pct);await sleep(420);
  /* 3) 타격 (기존 스킬 연출) → 4) 막은 양·실제 피해·HP 갱신 (엔진 결과 그대로) → 5) 복귀 */
  const hits=hitsFor(ev,skill.id);const res={outcome:'success',target:df,hits,status:[],skill:skill.id};
  let shownN=0;const ctx={stage,snd:(id,o)=>snd(id,o),pop,onHit:(x)=>{shownN++;sh.classList.add('hit');setTimeout(()=>sh.classList.remove('hit'),180);
    if(ev.full){if(shownN===1)pop(els[df],'완전 방어!','miss')}else{pop(els[df],x._n>1?`-${x.dmg}`:`-${x.dmg}`,'hurt');if(x.after!=null)hpSet(df,x.after)}
    if(shownN===x._n&&!ev.full&&ev.blocked>0)setTimeout(()=>pop(els[df],`<small>막음 ${ev.blocked}</small>`,'miss'),220)},status:()=>{}};
  ctx.ledger=CP.Ledger(res,ctx);
  CP.react=arenaReact;skip(true);
  try{await CP.run('skill',ctx,async T=>{Object.assign(T,{hero:atkA,mon:u=>u===df?defA:null,primary:defA,res,skill,cls:st.sides[at].cls});
    const fn=CP.SKILL_SCRIPTS[skill.id];if(!fn)throw new Error('no profile '+skill.id);await fn(T)},{skill:skill.id})}
  finally{CP.react=origReact;skip(false);curEv=null}
  hpSet(df,ev.after);/* 건너뛰기·새로고침에도 최종값은 엔진 결과 한 번 */
  sh.classList.add('off');setTimeout(()=>sh.remove(),400);
  if(ev.full){snd('guard')}else snd('hit.hero');
  if(ev.end){const r=ev.end;const W=r.winner;for(const s of ['p','o']){els[s].classList.remove('lastchance');const a=s===at?atkA:defA;a.acting=true;
    if(W==null)a.pose(st.sides[s].hp===0?'faint':'idle');else a.pose(s===W?'win':(st.sides[s].hp===0?'faint':'hurt'))}}
  else if(ev.ex===1&&ev.lastChance){defA.pose('hurt');els[df].classList.add('lastchance')}
  await sleep(500)}
 const sk=$('.cp-skip',root);sk.onclick=e=>{e.stopPropagation();CP.skip()};function skip(on){sk.hidden=!on}
 /* ---- 경기 끝: 정산(한 번만) → 결과 ---- */
 async function finish(){const F=R.finalize();st=R.match.state;syncTop();const r=st.result;const out=F.out;
  await banner(out==='win'?'<b class="win">승리!</b>':out==='lose'?'<b class="bad">패배</b>':'<b>무승부</b>',out==='win'?'win':out==='lose'?'bad':'',1000);
  snd(out==='win'?'win':out==='lose'?'lose':'ui.ok');
  const A=st.order[0],B=st.order[1];
  const rows=[];for(const e of st.log){const L=st.sides[e.att.side].loadout[e.att.card];rows.push(`<tr class="${e.att.side}"><td>${e.round}-${e.ex}</td><td>${e.att.side==='p'?'나':esc(M.opp.name)}</td><td>${CAT_N[e.att.card]} ${esc(L.n)} ${e.base}</td><td>${e.pct}%</td><td>${e.full?'완전 방어':e.dmg}</td><td>${e.hp.p} : ${e.hp.o}</td></tr>`)}
  const msg=out==='win'?`${F.streak}연승! 다음 상대가 기다려요.`:out==='draw'?`무승부라 연승(${F.streak})이 그대로 유지돼요. 같은 상대와 다시 겨룰 수 있어요.`:`이번 도전 기록: <b>${F.streak}연승</b>. 새 도전은 0승부터 시작해요.`;
  const v=await modal(`<div class="a-result ${out}"><h2 class="gm-title">${out==='win'?'승리!':out==='lose'?'패배':'무승부'}</h2>
   <p class="why">${esc(reasonText(r,st))}</p>
   <div class="hp"><span>나 <b>${st.sides.p.hp}</b></span><span>HP</span><span><b>${st.sides.o.hp}</b> ${esc(M.opp.name)}</span></div>
   <table class="a-log"><thead><tr><th>공방</th><th>공격</th><th>공격 카드</th><th>방어막</th><th>피해</th><th>HP 나:상대</th></tr></thead><tbody>${rows.join('')}</tbody></table>
   <p class="msg">${msg}</p><p class="gm-sub">최고 기록 ${F.best}연승 · 선공 ${A==='p'?'나':esc(M.opp.name)}</p>
   <div class="acts">${out==='win'?'<button class="gm-btn" data-v="next">다음 상대</button>':out==='draw'?'<button class="gm-btn" data-v="rematch">재대결</button>':'<button class="gm-btn" data-v="restart">새 도전 (0승부터)</button>'}<button class="gm-btn alt" data-v="home">왕국으로</button></div></div>`,{cap:'결투 결과',dismiss:false,cls:'a-result-frame'});
  R.ack();
  if(v==='next'){R.startMatch();go('arenaMatch',{mode:'resume'},{force:true})}
  else if(v==='rematch'){R.startMatch({rematch:true});go('arenaMatch',{mode:'resume'},{force:true})}
  else if(v==='restart'){R.newRun();R.startMatch();go('arenaMatch',{mode:'resume'},{force:true})}
  else{if(out==='lose')R.newRun();go('kingdom')}}
 /* ---- 메뉴: 계속 · 왕국으로(이어하기) · 기권(확인 후 패배) ---- */
 $('.a-pause',root).onclick=async()=>{if(busy&&R.match.state.status==='play'&&CP.busy())return;
  const v=await modal(`<div style="display:grid;gap:.7em;min-width:min(80vw,320px)"><button class="gm-btn" data-v="resume">계속하기</button><button class="gm-btn alt" data-v="home">왕국으로 (나중에 이어하기)</button><button class="gm-btn alt danger" data-v="ff">기권하기</button></div>`,{cap:'결투 메뉴'});
  if(v==='home')go('kingdom');
  else if(v==='ff'){const ok=await modal(`<div style="text-align:center;max-width:340px"><p>기권하면 이번 경기는 <b>패배</b>로 기록돼요. 정말 기권할까요?</p><div class="acts"><button class="gm-btn alt" data-v="no">아니요</button><button class="gm-btn danger" data-v="yes">기권</button></div></div>`,{cap:'기권 확인'});
   if(ok==='yes'){setBusy(true);R.forfeit();finish()}}};
 /* ---- 시작: 상대 소개 · 선후공 ---- */
 arrange(curAtt());
 if(R.match.state.status==='done'){return finish()}
 bgm('battle');
 if(st.log.length===0){const o=M.opp,T=TYPE_N[o.type];const first=st.order[0]==='p';
  await modal(`<div class="a-intro"><div class="vs"><div><img src="${art(`hero.${st.sides.p.cls}`)}" alt=""><b>나</b><small>${esc(D.CLASSES[st.sides.p.cls].n)}</small></div><span>VS</span>
   <div><img src="${art(`hero.${o.cls}`)}" alt=""><b>${esc(o.name)}</b><small>${esc(D.CLASSES[o.cls].n)} · ${esc(T.n)}</small></div></div>
   <p class="hint">💡 ${esc(T.hint)}</p><p class="ord">${first?'<b>내가 선공</b>이에요. 먼저 공격해요!':'<b>상대가 선공</b>이에요. 먼저 방어해요!'} <small>(선후공은 경기 내내 같아요)</small></p>
   <p class="gm-sub">결투장에서는 모두 체력 100, 같은 등급은 같은 공격력이에요.</p>${M.rematch?'<p class="gm-sub">재대결: HP와 카드가 모두 새로 채워졌어요.</p>':''}
   <div class="acts"><button class="gm-btn lg" data-v="go">결투 시작!</button></div></div>`,{cap:`${R.run.streak+1}번째 상대`,dismiss:false});
  await banner('<b>1라운드</b>','start',700)}
 else if(st.lastChance){const B=st.order[1];els[B].classList.add('lastchance');act[B].L.pose('hurt');await banner('<b class="lc">마지막 공격 기회!</b><small>이어서 진행해요</small>','lc',1100)}
 renderCmd()}};
})(window);
