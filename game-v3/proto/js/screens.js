/* 화면들 (D-04 메인 · D-05 캐릭터 선택 · D-09 장비 · D-10 모험 지도 · D-11 왕국 · D-12 상점·제작·강화·펫·퀘스트)
   수치는 실제 RPG2 데이터(BP2.DATA·EP1V2·KD2_DATA·KD2)에서 읽는다. 데이터가 없는 값은 '시안' 으로 표시하고 지어내지 않는다. */
(function(g){
'use strict';
const {S,Q,$,$$,h,esc,sleep,art,has,box,snd,bgm,SCREENS,go,toast,modal}=g.DR;const UI=g.DR_UI;
const BP2=g.BP2,D=BP2.DATA,EP=BP2.EP1V2,K=BP2.KD2_DATA,KD2=BP2.KD2;
const CLS_ORDER=['sword','mage','tao','archer'];
const CLS_INFO={sword:{w:'item.weapon.sword.1',style:'근접 · 돌진 베기',feat:['HP가 가장 높아요','상대 앞으로 달려가 베어요','필살기: 섬광검 (치명 30)']},
 mage:{w:'item.weapon.mage.1',style:'원거리 · 마법 투사체',feat:['여러 몬스터를 한꺼번에','불꽃 마법이 강해요','필살기: 메테오 (광역)']},
 tao:{w:'item.weapon.tao.1',style:'근접 · 기공 장풍',feat:['HP가 높고 단단해요','장풍과 부적 공격','필살기: 태극권']},
 archer:{w:'item.weapon.archer.1',style:'원거리 · 연속 사격',feat:['여러 발을 연달아 쏴요','화살 비로 광역 공격','필살기: 프로즌 미사일 (결빙)']}};
const REG_BG=['bg.forest','bg.graveyard','bg.canyon','bg.volcano','bg.demon','bg.dragon'];
const REG_BOSS=['mon.goblinKing','mon.orc','mon.rockGolem','mon.magmaGolem','mon.demonKnight','mon.wyvern'];
const REG_ART=['region.forest','region.graveyard','region.canyon','region.volcano','region.demon','region.dragon'];

/* ================= D-04 메인(타이틀) ================= */
SCREENS.title={async enter(root){bgm('field');
 root.innerHTML=`<div class="t-sky"><img class="t-bg" src="${art('region.sky')}" alt=""><div class="t-cloud c1"></div><div class="t-cloud c2"></div><div class="t-glow"></div></div>
 <img class="t-castle" src="${art('bld.hall.lv3')}" alt="왕국 성">
 <div class="t-heroes">${CLS_ORDER.map((c,i)=>`<img class="t-h h${i} ${c===S.cls?'me':''}" src="${art(`pose.hero.${c}.ready`)}" alt="">`).join('')}</div>
 <div class="t-sparks">${Array.from({length:18},(_,i)=>`<i style="--x:${(i*53)%100}%;--d:${(i%6)*.7}s;--s:${.6+(i%4)*.25}"></i>`).join('')}</div>
 <div class="t-logo">${UI.logo()}</div>
 <div class="t-menu"><button class="gm-btn lg" data-a="start">게임 시작</button><button class="gm-btn alt" data-a="cont">이어하기 <small>· ${esc(D.CLASSES[S.cls].n)} Lv.${S.lv}</small></button>
  <button class="gm-btn alt" data-a="select">캐릭터 선택</button><button class="gm-btn alt" data-a="settings">설정</button></div>
 <div class="t-foot">전투 연출 시험판 (${S.theme.toUpperCase()}안 디자인) · 개발자 메뉴는 별도 관리 화면으로 분리</div>
 ${window.CP_DEV?'<a class="t-dev" href="studio.html">🛠 스킬 스튜디오 (시험판 전용)</a>':''}`;
 root.querySelector('.t-menu').onclick=async e=>{const a=e.target.closest('[data-a]');if(!a)return;snd('ui.ok');
  if(a.dataset.a==='start'){await UI.loading('region.forest');go('select')}else if(a.dataset.a==='cont'){await UI.loading('bg.forest');go('map')}else if(a.dataset.a==='select')go('select');else UI.settings()}}};

/* ================= D-05 캐릭터 선택 ================= */
SCREENS.select={async enter(root){let sel=S.cls;
 root.innerHTML=`<div class="sel-bg"></div><h1 class="gm-title sel-h">영웅을 선택하세요</h1>
 <div class="sel-stage"><div class="sel-ped"></div><div class="sel-hero"><img class="spr" alt=""><img class="fxp" alt=""></div></div>
 <div class="sel-list">${CLS_ORDER.map(c=>`<button class="sel-c" data-c="${c}"><img src="${art(`hero.${c}`)}" alt=""><b>${esc(D.CLASSES[c].n)}</b></button>`).join('')}</div>
 <div class="sel-info gm-frame"><span class="gm-cap">직업 정보</span><div class="si"></div></div>
 <div class="sel-acts"><button class="gm-btn alt" data-a="back">뒤로</button><button class="gm-btn lg" data-a="ok">이 영웅으로 시작</button></div>`;
 const hero=$('.sel-hero .spr',root),fxp=$('.sel-hero .fxp',root);let demoT=0;
 const draw=async()=>{const c=sel,C=D.CLASSES[c],I=CLS_INFO[c],sk=D.SKILLS.filter(s=>s.cls===c);
  $$('.sel-c',root).forEach(b=>b.classList.toggle('on',b.dataset.c===c));hero.src=art(`pose.hero.${c}.ready`);hero.style.animation='none';hero.offsetWidth;hero.style.animation='';
  $('.si',root).innerHTML=`<div class="si-h"><h2 class="gm-title">${esc(C.n)}</h2><span class="gm-chip ${C.range==='melee'?'melee':'ranged'}">${D.RANGE_N[C.range]}</span></div>
   <div class="si-row"><span class="gm-slot" data-r="common" style="--sz:58px"><img src="${art(I.w)}" alt=""></span><div><small class="gm-sub">기본 무기</small><b>${esc(D.BASE_WEAPON[c].n)}</b><small class="gm-sub"> · 공격력 +${D.BASE_WEAPON_ATK}</small></div></div>
   <div class="si-row"><img class="ic" src="${art('ui.attack')}" alt=""><div><small class="gm-sub">공격 방식</small><b>${I.style}</b></div><div class="hp"><small class="gm-sub">체력</small><b>${C.hp}</b></div></div>
   <ul class="si-feat">${I.feat.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>
   <div class="si-sk">${sk.map(s=>`<button class="gm-skill" data-cat="${s.cat}" data-demo="${s.id}" style="--sk:64px"><span class="cat">${{sub:'기본',main:'주',power:'강화',ult:'필살'}[s.cat]}</span><img src="${art(`fx.${c}.${s.fx.d}`)}" alt=""><span class="nm">${esc(s.n)}</span></button>`).join('')}</div>
   <p class="gm-sub si-pol">직업은 레벨 15·30·45에 전직할 수 있어요 (기존 직업 선택·변경 정책 그대로).</p>`;
  $$('[data-demo]',root).forEach(b=>b.onclick=()=>demo(b.dataset.demo));demo(sk[0].id,true)};
 /* 스킬 미리보기: 실제 공격 포즈 + 스킬 연출 그림 */
 const demo=async(id,quiet)=>{const s=D.SKILL[id],c=sel,t=++demoT;if(!quiet)snd(({sword:'atk.sword',mage:'atk.fire',tao:'atk.ki',archer:'atk.arrow'})[c]);
  const atkK=[`hero.${c}.atk`,`hero.${c}.cast`,`pose.hero.${c}.special`].find(has);hero.src=art(atkK);fxp.src=art(`fx.${c}.${s.fx.d}`);fxp.classList.remove('go');fxp.offsetWidth;fxp.classList.add('go');
  await sleep(1100);if(t===demoT)hero.src=art(`pose.hero.${c}.ready`)};
 root.addEventListener('click',e=>{const b=e.target.closest('.sel-c');if(b){sel=b.dataset.c;snd('ui.tab');draw()}const a=e.target.closest('[data-a]');if(!a)return;if(a.dataset.a==='back')go('title');else{S.cls=sel;snd('levelup');UI.loading('region.forest').then(()=>go('map'))}});
 draw()}};

/* ================= D-10 모험 지도 ================= */
SCREENS.map={async enter(root){bgm('field');
 const W=2600,H=1000,regions=EP.REGIONS,chs=EP.CHAPTERS;
 /* 지역 섬 위치 (왼쪽 → 오른쪽 이동 경로) */
 const ISL=[[300,560,250],[720,400,240],[1130,600,250],[1540,420,250],[1950,600,250],[2330,400,240]];
 const nodes=[];chs.forEach(c=>{const [cx,cy,r]=ISL[c.region];const inR=chs.filter(x=>x.region===c.region);const i=inR.indexOf(c),n=inR.length;
  const a=Math.PI*(1.15-.9*(n>1?i/(n-1):.5));nodes.push({c,x:cx+Math.cos(a)*r*.62,y:cy-Math.sin(a)*r*.42+r*.06})});
 const P=S.progress;const st=c=>c.ch<P.cur?'done':c.ch===P.cur?'cur':'lock';const regLock=i=>chs.filter(c=>c.region===i).every(c=>c.ch>P.cur);
 const isBoss=c=>chs.filter(x=>x.region===c.region).slice(-1)[0]===c;
 const path=nodes.map((n,i)=>(i?'L':'M')+n.x.toFixed(0)+' '+n.y.toFixed(0)).join(' ');const curI=nodes.findIndex(n=>n.c.ch===P.cur);
 const donePath=nodes.slice(0,curI+1).map((n,i)=>(i?'L':'M')+n.x.toFixed(0)+' '+n.y.toFixed(0)).join(' ');
 root.innerHTML=`${UI.topbar({title:'모험 지도'})}
 <div class="m-view"><div class="m-canvas" style="width:${W}px;height:${H}px">
  <svg class="m-sea" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs>${ISL.map(([x,y,r],i)=>`<clipPath id="isl${i}"><path d="${blob(x,y,r,i)}"/></clipPath>`).join('')}
   <pattern id="wave" width="60" height="30" patternUnits="userSpaceOnUse"><path d="M0 15q15-10 30 0t30 0" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="2"/></pattern></defs>
   <rect width="${W}" height="${H}" class="sea"/><rect width="${W}" height="${H}" fill="url(#wave)"/>
   ${ISL.map(([x,y,r],i)=>`<g class="isl ${regLock(i)?'lock':''}"><path d="${blob(x,y+18,r,i)}" class="isl-sh"/><g clip-path="url(#isl${i})"><image href="${art(REG_BG[i])}" x="${x-r*1.6}" y="${y-r*1.05}" width="${r*3.2}" height="${r*2.1}" preserveAspectRatio="xMidYMid slice"/></g><path d="${blob(x,y,r,i)}" class="isl-edge"/></g>`).join('')}
   <path d="${path}" class="road"/><path d="${donePath}" class="road done"/></svg>
  ${ISL.map(([x,y,r],i)=>`<div class="m-reg ${regLock(i)?'lock':''}" style="left:${x}px;top:${y-r*.95}px"><span class="gm-cap">${i+1}. ${esc(regions[i])}</span></div>${regLock(i)?`<div class="m-fog" style="left:${x}px;top:${y}px;width:${r*2.2}px;height:${r*1.5}px"><img src="${art('ui.lock')}" alt="잠김"></div>`:''}`).join('')}
  ${nodes.map(n=>{const s=st(n.c),b=isBoss(n.c);return `<button class="m-node ${s} ${b?'boss':''}" data-ch="${n.c.ch}" style="left:${n.x}px;top:${n.y}px" aria-label="챕터 ${n.c.ch} ${esc(n.c.title)}">
    ${b?`<img class="bp" src="${art(REG_BOSS[n.c.region])}" alt="">`:''}<span class="no">${n.c.ch}</span>${s==='done'?'<i class="ok">✓</i>':''}${s==='lock'&&!b?'':''}</button>`}).join('')}
  ${(EP.SIDE||[]).map(q=>{const n=nodes.find(x=>x.c.ch===q.after);if(!n)return '';const open=q.after<P.cur;return `<button class="m-quest ${open?'':'lock'}" data-q="${q.id}" style="left:${n.x+(isBoss(n.c)?76:58)}px;top:${n.y-(isBoss(n.c)?78:66)}px" aria-label="퀘스트 ${esc(q.title)}"><img src="${art('ui.quest')}" alt=""></button>`}).join('')}
  <div class="m-me" style="left:${nodes[curI].x}px;top:${nodes[curI].y}px"><span class="pin"><img src="${art(`hero.${S.cls}`)}" alt="현재 위치"></span></div>
 </div></div>
 <div class="m-side"><button class="gm-btn alt sm" data-a="world"><img class="ic" src="${art('ui.map')}" alt="">세계 지도</button><div class="m-leg"><span><i class="lg done"></i>완료</span><span><i class="lg cur"></i>현재</span><span><i class="lg lock"></i>잠김</span><span><i class="lg boss"></i>보스</span><span><img src="${art('ui.quest')}" alt="">퀘스트</span></div></div>
 ${UI.dock('map')}`;
 UI.wire(root);const view=$('.m-view',root),cv=$('.m-canvas',root);
 /* 지도 크기: 화면 높이에 맞추고 가로로 끌어서 이동 */
 const fit=()=>{const vh=view.clientHeight,vw=view.clientWidth;const z=Math.max(vh/H,Math.min(1,vw/W*1.6));cv.style.transform=`scale(${z})`;cv.style.width=W+'px';cv.parentNode.style.setProperty('--z',z);
  const sp=$('.m-spacer',view)||view.appendChild(h('<div class="m-spacer"></div>'));sp.style.width=W*z+'px';sp.style.height=H*z+'px';view.scrollLeft=Math.max(0,nodes[curI].x*z-vw*.45);view.scrollTop=Math.max(0,nodes[curI].y*z-vh*.5)};
 new ResizeObserver(fit).observe(view);fit();
 let drag=null;view.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;drag={x:e.clientX,y:e.clientY,l:view.scrollLeft,t:view.scrollTop};view.setPointerCapture(e.pointerId)});
 view.addEventListener('pointermove',e=>{if(!drag)return;view.scrollLeft=drag.l-(e.clientX-drag.x);view.scrollTop=drag.t-(e.clientY-drag.y)});view.addEventListener('pointerup',()=>drag=null);
 root.addEventListener('click',async e=>{const n=e.target.closest('.m-node');if(n){const c=chs.find(x=>x.ch===+n.dataset.ch);return chapter(c,st(c),isBoss(c))}
  const q=e.target.closest('.m-quest');if(q){go('quest');return}
  const a=e.target.closest('[data-a="world"]');if(a){snd('ui.open');modal(`<div class="world"><img src="${art('eresia')}" alt="에레시아 세계 지도"><span class="here" style="left:49.5%;top:42.5%"></span></div><p class="gm-sub" style="text-align:center">에레시아 대륙 서쪽 · 아르테온 왕국 변경 (사용자 제공 세계 지도)</p><div class="acts"><button class="gm-btn" data-v="ok">닫기</button></div>`,{cap:'세계 지도',cls:'wide'})}});
 async function chapter(c,s,boss){snd('ui.open');if(s==='lock'){toast('앞 챕터를 먼저 깨야 해요');return}
  const v=await modal(`<div class="chp"><div class="chp-art" style="background-image:url('${art(REG_BG[c.region])}')">${boss?`<img src="${art(REG_BOSS[c.region])}" alt="">`:''}<span class="gm-chip">${esc(regions[c.region])}</span></div>
   <h2 class="gm-h">CH.${c.ch} ${esc(c.title)}${boss?' <span class="gm-chip melee">보스</span>':''}</h2><p>${(c.story||[]).map(esc).join('<br>')}</p>
   <div class="chp-row"><div><small class="gm-sub">전투</small><b>${c.battles.length}회</b></div><div><small class="gm-sub">권장 레벨</small><b>Lv.${c.lv.join('~')}</b></div>
   <div><small class="gm-sub">보상</small><b>${c.reward&&c.reward.gold?`<img src="${art('ui.gold')}" alt="">${c.reward.gold}`:''} ${c.reward&&c.reward.res?Object.entries(c.reward.res).map(([k,v])=>`${esc((K.RES_UI[k]||{}).n||k)} ${v}`).join(' · '):''}</b></div></div>
   <div class="acts"><button class="gm-btn alt" data-v="story">이야기 보기</button><button class="gm-btn lg" data-v="go">${s==='done'?'다시 출전':'출전!'}</button></div></div>`,{cap:'챕터'});
  if(v==='story'){await UI.talk(c.story&&c.story.length?c.story:['이야기가 준비 중이에요.'],'모험 이야기',`hero.${S.cls}`);return chapter(c,s,boss)}
  if(v==='go'){await UI.loading(REG_BG[c.region]);go('battle',{bg:REG_BG[c.region]})}}}};
/* 섬 모양 (고정 난수로 울퉁불퉁한 경계) */
function blob(x,y,r,s){const n=14,pts=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,k=1+.13*Math.sin(i*2.3+s*1.7)+.07*Math.cos(i*3.1+s);pts.push([x+Math.cos(a)*r*1.25*k,y+Math.sin(a)*r*.72*k])}
 let d=`M${((pts[0][0]+pts[n-1][0])/2).toFixed(0)} ${((pts[0][1]+pts[n-1][1])/2).toFixed(0)}`;for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n];d+=` Q${p[0].toFixed(0)} ${p[1].toFixed(0)} ${((p[0]+q[0])/2).toFixed(0)} ${((p[1]+q[1])/2).toFixed(0)}`}return d+'Z'}

/* ================= D-09 캐릭터·장비 ================= */
/* 시안용 예시 장비: 그림은 실제 생성 그림, 이름·수치는 '예시' 로 표시 (실제 장비 데이터 연결은 연동판에서) */
const GR=['common','common','uncommon','rare','rare','rare','epic','epic','legendary','legendary'];const GRN={common:'일반',uncommon:'고급',rare:'희귀',epic:'영웅',legendary:'전설'};
const SLOT_ART={weapon:c=>`item.weapon.${c}`,hat:()=>'item.helm',top:()=>'item.armor',bottom:c=>`item.bottom.${c}`,gloves:()=>'item.gloves',shoes:()=>'item.boots',ring:()=>'item.ring',necklace:()=>'item.neck'};
const SLOT_N={weapon:'무기',hat:'모자',top:'상의',bottom:'하의',gloves:'장갑',shoes:'신발',ring:'반지',necklace:'목걸이'};
const SLOT_STAT={weapon:['공격력',2],hat:['최대 MP',3],top:['최대 HP',5],bottom:['방어력',1],gloves:['공격력',1],shoes:['회피',1],ring:['치명 피해',2],necklace:['최대 HP',4]};
function demoBag(cls){const out=[];let u=0;for(const sl of Object.keys(SLOT_N)){const base=SLOT_ART[sl](cls);for(const i of (sl==='weapon'?[1,3,5,6,8]:sl==='bottom'?[null]:[2,4,7])){const k=i==null?base:`${base}.${i}`;if(!has(k))continue;const gi=i==null?3:i;
  out.push({uid:'i'+(u++),slot:sl,k,g:GR[gi],lv:1+gi*2,st:[[SLOT_STAT[sl][0],SLOT_STAT[sl][1]*(1+gi)]],n:`${GRN[GR[gi]]} ${SLOT_N[sl]}`})}}
 ['item.pot.s','item.pot.m','item.pot.mp'].forEach((k,i)=>out.push({uid:'p'+i,slot:'use',k,g:'common',q:[3,1,2][i],n:['작은 체력 물약','체력 물약','마나 물약'][i]}));
 ['mat.ore','mat.twig','mat.stone1','mat.slimeg','mat.rune'].forEach((k,i)=>out.push({uid:'m'+i,slot:'mat',k,g:i===4?'rare':'common',q:[24,40,18,7,2][i],n:['일반 광물','나뭇가지','강화석','슬라임 젤','룬 조각'][i]}));return out}
SCREENS.equip={async enter(root){const cls=S.cls,C=D.CLASSES[cls];if(!S.bag.length||S.bag._c!==cls){S.bag=demoBag(cls);S.bag._c=cls;S.eq={};S.bag.filter(i=>i.slot!=='use'&&i.slot!=='mat').forEach(i=>{if(!S.eq[i.slot]||GR.indexOf(i.g)<GR.indexOf(S.eq[i.slot].g))S.eq[i.slot]=i})}
 let tab='all',sort='grade',selU=null;
 root.innerHTML=`${UI.topbar({title:'영웅'})}<div class="eq-wrap">
  <div class="eq-char gm-frame"><span class="gm-cap">${esc(C.n)} · Lv.${S.lv}</span>
   <div class="eq-slots l"></div><div class="eq-hero"><div class="ped"></div><img class="spr" src="${art(`hero.${cls}`)}" alt=""><img class="wpn" alt="" hidden></div><div class="eq-slots r"></div>
   <div class="eq-stats"></div><p class="eq-note gm-sub">캐릭터 그림: 무기만 손에 겹쳐 그림 · 방어구는 아이콘만 바뀜 (착용형 그래픽 미구현)</p></div>
  <div class="eq-inv gm-frame"><span class="gm-cap">가방</span><div class="gm-tabs inv-tabs">${[['all','전체'],['weapon','무기'],['armor','방어구'],['acc','장신구'],['use','소모품'],['mat','재료']].map(([k,n])=>`<button class="gm-tab" data-t="${k}">${n}</button>`).join('')}</div>
   <div class="inv-sort"><span class="gm-sub">정렬</span>${[['grade','등급'],['lv','레벨'],['name','이름']].map(([k,n])=>`<button class="gm-chip" data-s="${k}">${n}</button>`).join('')}<span class="cnt gm-sub"></span></div>
   <div class="inv-grid"></div><div class="inv-detail"></div></div></div>${UI.dock('equip')}`;UI.wire(root);
 const isA=i=>['ring','necklace'].includes(i.slot),isArmor=i=>['hat','top','bottom','gloves','shoes'].includes(i.slot);
 function stats(){const t={공격력:D.BASE_WEAPON_ATK,'최대 HP':C.hp+S.lv*3,'최대 MP':20+S.lv*2,방어력:0,회피:0,'치명 피해':0};Object.values(S.eq).forEach(i=>i&&i.st.forEach(([k,v])=>t[k]=(t[k]||0)+v));return t}
 function draw(){const L=['weapon','hat','top','bottom'],R=['gloves','shoes','ring','necklace'];
  const slot=s=>{const i=S.eq[s];return `<button class="gm-slot ${i?'':'empty'}" data-r="${i?i.g:'common'}" data-slot="${s}" style="--sz:clamp(54px,8.4vmin,84px)">${i?`<img src="${art(i.k)}" alt="">`:`<img class="ph" src="${art(SLOT_ART[s](cls)+'.1')}" alt="">`}<span class="lbl">${SLOT_N[s]}</span></button>`};
  $('.eq-slots.l',root).innerHTML=L.map(slot).join('');$('.eq-slots.r',root).innerHTML=R.map(slot).join('');
  const t=stats();$('.eq-stats',root).innerHTML=Object.entries(t).map(([k,v])=>`<div><span>${k}</span><b>${v}${k==='회피'||k==='치명 피해'?'%':''}</b></div>`).join('');
  const w=$('.eq-hero .wpn',root);const wi=S.eq.weapon;if(cls==='sword'&&wi){w.hidden=false;w.src=art(wi.k)}else w.hidden=true;
  $$('.inv-tabs .gm-tab',root).forEach(b=>b.classList.toggle('on',b.dataset.t===tab));$$('.inv-sort [data-s]',root).forEach(b=>b.classList.toggle('on',b.dataset.s===sort));
  let it=S.bag.filter(i=>tab==='all'||(tab==='weapon'&&i.slot==='weapon')||(tab==='armor'&&isArmor(i))||(tab==='acc'&&isA(i))||tab===i.slot);
  it.sort((a,b)=>sort==='grade'?GR.indexOf(b.g)-GR.indexOf(a.g)||((b.lv||0)-(a.lv||0)):sort==='lv'?(b.lv||0)-(a.lv||0):a.n.localeCompare(b.n,'ko'));
  $('.inv-sort .cnt',root).textContent=`${it.length}개`;
  $('.inv-grid',root).innerHTML=it.map(i=>`<button class="gm-slot ${selU===i.uid?'sel':''} ${S.eq[i.slot]===i?'eq':''}" data-r="${i.g}" data-u="${i.uid}" style="--sz:clamp(52px,7.6vmin,74px)"><img src="${art(i.k)}" alt="${esc(i.n)}">${i.q?`<span class="q">${i.q}</span>`:i.lv?`<span class="q">Lv${i.lv}</span>`:''}</button>`).join('');
  detail()}
 function detail(){const el=$('.inv-detail',root);const i=S.bag.find(x=>x.uid===selU);if(!i){el.innerHTML=`<p class="gm-sub">아이템을 누르면 자세한 정보와 지금 장비와의 비교가 나와요.</p>`;return}
  const cur=S.eq[i.slot];const cmp=i.st&&cur&&cur!==i?i.st.map(([k,v])=>{const o=(cur.st.find(x=>x[0]===k)||[0,0])[1];const d=v-o;return `<span class="${d>0?'up':d<0?'dn':''}">${k} ${d>0?'▲':d<0?'▼':''}${Math.abs(d)}</span>`}).join(''):'';
  el.innerHTML=`<div class="dt"><span class="gm-slot" data-r="${i.g}" style="--sz:76px"><img src="${art(i.k)}" alt=""></span><div><b>${esc(i.n)}</b> <span class="gm-rtag" data-r="${i.g}">${GRN[i.g]}</span>${i.lv?` <small class="gm-sub">Lv.${i.lv}</small>`:''}
   <div class="st">${i.st?i.st.map(([k,v])=>`${k} +${v}`).join(' · '):i.q?`보유 ${i.q}개`:''}</div>${cmp?`<div class="cmp">지금 장비보다 ${cmp}</div>`:cur===i?'<div class="cmp">착용 중</div>':''}<small class="gm-sub">예시 장비 (시안용 값)</small></div></div>
   <div class="acts">${i.st?(cur===i?`<button class="gm-btn alt sm" data-x="off">해제</button>`:`<button class="gm-btn sm" data-x="on">장착</button>`):i.slot==='use'?`<button class="gm-btn sm" data-x="use">사용</button>`:''}</div>`}
 root.addEventListener('click',e=>{const t=e.target.closest('[data-t]');if(t){tab=t.dataset.t;snd('ui.tab');draw()}const s=e.target.closest('[data-s]');if(s){sort=s.dataset.s;draw()}
  const u=e.target.closest('[data-u]');if(u){selU=u.dataset.u;snd('ui.click');draw()}const sl=e.target.closest('[data-slot]');if(sl&&S.eq[sl.dataset.slot]){selU=S.eq[sl.dataset.slot].uid;draw()}
  const x=e.target.closest('[data-x]');if(x){const i=S.bag.find(y=>y.uid===selU);if(x.dataset.x==='on'){S.eq[i.slot]=i;snd('item');toast(`${i.n} 장착!`)}else if(x.dataset.x==='off'){delete S.eq[i.slot]}else toast('전투 중에 사용할 수 있어요');draw()}});
 draw()}};

/* ================= D-11 왕국 ================= */
const BLD_ART={palace:'bld.hall',smith:'bld.smith',market:'bld.shop',library:'bld.library',guild:'bld.guild',petcare:'bld.pets',warehouse:'bld.inv',enchant:'bld.museum'};
const BLD_LV={palace:3,smith:2,farm:2,sawmill:2,quarry:1,market:2,warehouse:1,mine:1,library:1,petcare:1,guild:0,enchant:0,armory:0,barracks:0,training:0,wall:0};
const PLOTS={palace:[50,26],smith:[24,46],market:[76,46],farm:[14,74],sawmill:[34,72],quarry:[62,74],mine:[86,72],warehouse:[50,58],library:[38,40],petcare:[64,38],guild:[50,86],enchant:[86,30]};
const RES_IC={gold:'ui.gold',wood:'mat.twig',stone:'mat.stone1',ore:'mat.ore',rare:'mat.cryst',food:'ui.pet-food'};
function bldArt(id,lv){const b=BLD_ART[id];if(!b)return null;const k=lv>=3&&has(b+'.lv3')?b+'.lv3':lv>=2&&has(b+'.lv2')?b+'.lv2':b;return has(k)?k:null}
SCREENS.kingdom={async enter(root){bgm('kingdom');let sel='palace';const building='farm';
 root.innerHTML=`${UI.topbar({title:'나의 왕국'})}<div class="k-res">${['wood','stone','ore','food'].map(r=>`<span class="gm-res"><img src="${art(RES_IC[r])}" alt="">${S.res[r]}</span>`).join('')}</div>
 <div class="k-scene"><div class="k-ground"><svg viewBox="0 0 100 100" preserveAspectRatio="none" class="k-paths"><path d="M50 26 L50 90 M24 46 Q50 52 76 46 M14 74 Q50 66 86 72 M38 40 L50 30 L64 38" /></svg>
  ${Object.entries(PLOTS).map(([id,[x,y]])=>{const lv=BLD_LV[id]||0,b=K.byId(id),a=bldArt(id,lv);return `<button class="k-b ${lv?'':'empty'} ${id===building?'building':''}" data-b="${id}" style="left:${x}%;top:${y}%;z-index:${y}">
   ${a?`<img src="${art(a)}" alt="">`:`<span class="k-site">${lv?`<img src="${art(RES_IC[(K.PRODUCERS[id]||['wood'])[0]]||'mat.twig')}" alt="">`:''}</span>`}<span class="k-name">${esc(b.n)} ${lv?`<b>Lv.${lv}</b>`:''}</span>${id===building?'<span class="k-prog"><i style="width:62%"></i></span>':''}
   ${K.PRODUCERS[id]&&lv?`<span class="k-coll"><img src="${art(RES_IC[K.PRODUCERS[id][0]])}" alt="거두기"></span>`:''}</button>`}).join('')}</div></div>
 <div class="k-panel gm-frame"><span class="gm-cap">건물</span><div class="kp"></div></div><button class="gm-btn k-arena" data-go="arena" aria-label="결투장 입장"><span>⚔</span> 결투장</button>${UI.dock('kingdom')}`;UI.wire(root);
 const RES_ORDER=['ore','rare','wood','stone','food','gold'];
 function draw(){const b=K.byId(sel),lv=BLD_LV[sel]||0;$$('.k-b',root).forEach(e=>e.classList.toggle('sel',e.dataset.b===sel));
  let cost=null;try{cost=K.costOf(sel,lv+1)}catch(e){}const prodK=K.PRODUCERS[sel];
  const prod=prodK&&lv?prodK.map(r=>`<span class="gm-res"><img src="${art(RES_IC[r])}" alt="">${(K.RES_UI[r]||{}).n||r} +${(K.PROD[lv-1]||[])[RES_ORDER.indexOf(r)]}/시간</span>`).join(''):'';
  $('.kp',root).innerHTML=`<div class="kp-h">${bldArt(sel,lv)?`<img src="${art(bldArt(sel,lv))}" alt="">`:''}<div><h2 class="gm-h">${esc(b.n)} <small>${lv?`Lv.${lv}`:'미건설'}</small></h2><p class="gm-sub">${esc(b.fn)}</p></div></div>
   ${sel===building?`<div class="kp-prog"><small>업그레이드 중 · 남은 시간 (시안 표시)</small><div class="gm-bar exp" style="--bh:14px;--v:62%"><i></i><span class="t">62%</span></div></div>`:''}
   ${prod?`<div class="kp-row"><small class="gm-sub">생산량 (실제 규칙 KD2 PROD)</small><div>${prod}</div></div>`:''}
   ${cost?`<div class="kp-row"><small class="gm-sub">${lv?'다음 레벨':'건설'} 비용 (실제 규칙 KD2 costOf)</small><div>${['gold','wood','stone','ore'].filter(k=>cost[k]).map(k=>`<span class="gm-res ${S.res[k]!=null&&S.res[k]<cost[k]||k==='gold'&&S.gold<cost[k]?'lack':''}"><img src="${art(RES_IC[k])}" alt="">${cost[k]}</span>`).join('')}<span class="gm-res">⏱ ${cost.min}분</span></div></div>`:'<p class="gm-sub">최고 레벨</p>'}
   <div class="acts"><button class="gm-btn" data-k="up" ${sel===building?'disabled':''}>${lv?'업그레이드':'건설하기'}</button>${prod?'<button class="gm-btn alt" data-k="coll">자원 거두기</button>':''}</div>`}
 root.addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(b){sel=b.dataset.b;snd('ui.click');draw()}const k=e.target.closest('[data-k]');if(k){snd(k.dataset.k==='coll'?'coin':'build.start');toast(k.dataset.k==='coll'?'자원을 거뒀어요 (시안: 실제 수량 변경 없음)':'시안: 실제 건설은 연동판에서')}});
 draw()}};

/* ================= D-12 상점 ================= */
const POTS=[{k:'item.pot.s',n:'작은 체력 물약',d:'HP 30% 회복',p:20},{k:'item.pot.m',n:'체력 물약',d:'HP 60% 회복',p:50},{k:'item.pot.mp',n:'마나 물약',d:'MP 50% 회복',p:30}];
const EQS=[{k:'item.weapon.sword.0',n:'일반 무기 Lv1',d:'공격력 2',p:8},{k:'item.armor.0',n:'일반 상의 Lv1',d:'최대 HP 9',p:8},{k:'item.bottom.sword',n:'일반 하의 Lv1',d:'방어력 1',p:8},{k:'item.helm.0',n:'일반 모자 Lv1',d:'최대 MP 6',p:8}];
SCREENS.shop={async enter(root){let tab='pot';
 root.innerHTML=`${UI.topbar({title:'상점'})}<div class="sh-room"><div class="sh-shelf">${[['item.pot.s','item.pot.m','item.pot.mp','item.pot.l','item.pot.full'],['item.helm.2','item.weapon.sword.3','item.boots.2','item.ring.3','item.shield.2']].map(r=>`<div class="row">${r.filter(has).map(k=>`<img src="${art(k)}" alt="">`).join('')}</div>`).join('')}</div><div class="sh-counter"></div><img class="sh-npc" src="${art('pet.fox.adult')}" alt="여우 상인"><div class="sh-talk gm-frame thin">어서 와요, 모험가님!<br>오늘은 물약이 싱싱해요.</div>
 <div class="sh-panel gm-frame"><span class="gm-cap">상점 진열대</span><div class="gm-tabs"><button class="gm-tab" data-t="pot">물약</button><button class="gm-tab" data-t="eq">장비</button><button class="gm-tab" data-t="sell">판매</button></div><div class="sh-grid"></div>
 <p class="gm-sub">가격: 기존 RPG2 시험 상점 값 그대로 (물약 값은 '후보' 상태)</p></div></div>${UI.dock('shop')}`;UI.wire(root);
 const draw=()=>{$$('.gm-tab',root).forEach(b=>b.classList.toggle('on',b.dataset.t===tab));const L=tab==='pot'?POTS:tab==='eq'?EQS:S.bag.filter(i=>i.slot!=='use').slice(0,8).map(i=>({k:i.k,n:i.n,d:i.q?`보유 ${i.q}`:'',p:'?',sell:1,g:i.g}));
  $('.sh-grid',root).innerHTML=L.map((x,i)=>`<button class="sh-it" data-i="${i}"><span class="gm-slot" data-r="${x.g||'common'}" style="--sz:clamp(56px,8vmin,80px)"><img src="${art(x.k)}" alt=""></span><b>${esc(x.n)}</b><small>${esc(x.d)}</small><span class="gm-res price"><img src="${art('ui.gold')}" alt="">${x.sell?'판매가':x.p}</span></button>`).join('');
  $('.sh-grid',root).onclick=async e=>{const b=e.target.closest('[data-i]');if(!b)return;const x=L[+b.dataset.i];snd('ui.open');
   const v=await modal(`<div class="buy"><span class="gm-slot" data-r="${x.g||'common'}" style="--sz:96px"><img src="${art(x.k)}" alt=""></span><h3 class="gm-h">${esc(x.n)}</h3><p>${x.sell?'판매 가격은 기존 판매 규칙(equip-bag sellPrice)으로 정해져요.':`<img class="ic" src="${art('ui.gold')}" alt="" style="width:1.4em;vertical-align:middle"> <b>${x.p}</b> 골드에 살까요?`}</p>
    <div class="acts"><button class="gm-btn alt" data-v="no">취소</button><button class="gm-btn" data-v="yes">${x.sell?'판매':'구매'}</button></div></div>`,{cap:x.sell?'판매 확인':'구매 확인'});
   if(v==='yes'){snd('coin');toast(x.sell?'판매 완료 (시안)':'구매 완료! (시안: 골드 변경 없음)')}}};
 root.addEventListener('click',e=>{const t=e.target.closest('[data-t]');if(t){tab=t.dataset.t;snd('ui.tab');draw()}});draw()}};

/* ================= D-12 제작 ================= */
SCREENS.craft={async enter(root){let kind='weapon',grade='common';const lv=10,smithLv=BLD_LV.smith;
 root.innerHTML=`${UI.topbar({title:'대장간 · 제작'})}<div class="cr-wrap"><div class="cr-list gm-frame"><span class="gm-cap">제작 목록</span><div class="gm-tabs"><button class="gm-tab" data-k="weapon">무기</button><button class="gm-tab" data-k="armor">방어구</button></div><div class="cr-rows"></div></div>
 <div class="cr-bench gm-frame"><span class="gm-cap">제작대</span><div class="cr-anvil"><img class="smith" src="${art(bldArt('smith',smithLv))}" alt=""><div class="cr-out"></div></div><div class="cr-need"></div><div class="acts"><button class="gm-btn lg" data-a="make">제작하기</button></div></div></div>${UI.dock('craft')}`;UI.wire(root);
 const have={gold:S.gold,ore:S.res.ore,rare:S.res.rare,hero:0,boss:0},IC={gold:'ui.gold',ore:'mat.ore',rare:'mat.cryst',hero:'mat.soul',boss:'mat.dcore'},NM={gold:'골드',ore:'일반 광물',rare:'희귀 광물',hero:'영웅 재료',boss:'전설 보스 재료'};
 const draw=()=>{$$('[data-k]',root).forEach(b=>b.classList.toggle('on',b.dataset.k===kind));
  $('.cr-rows',root).innerHTML=K.GRADES.map(gd=>{const req=K.CRAFT[gd];const ok=smithLv>=req.bld&&S.lv>=req.plv;return `<button class="cr-row ${gd===grade?'on':''} ${ok?'':'lock'}" data-g="${gd}"><span class="gm-slot" data-r="${gd}" style="--sz:54px"><img src="${art(kind==='weapon'?`item.weapon.${S.cls}.${[1,4,6,9][K.GRADES.indexOf(gd)]}`:`item.armor.${[1,4,6,9][K.GRADES.indexOf(gd)]}`)}" alt=""></span><div><b>${GRN[gd]||gd} ${kind==='weapon'?'무기':'방어구'}</b><small class="gm-sub">대장간 Lv.${req.bld} · 영웅 Lv.${req.plv} 필요</small></div>${ok?'':`<img class="lk" src="${art('ui.lock')}" alt="잠김">`}</button>`}).join('');
  const c=KD2.craftCost(kind,grade,lv)||{};const req=K.CRAFT[grade];const ok=smithLv>=req.bld&&S.lv>=req.plv;
  $('.cr-out',root).innerHTML=`<span class="gm-slot" data-r="${grade}" style="--sz:clamp(80px,14vmin,130px)"><img src="${art(kind==='weapon'?`item.weapon.${S.cls}.${[1,4,6,9][K.GRADES.indexOf(grade)]}`:`item.armor.${[1,4,6,9][K.GRADES.indexOf(grade)]}`)}" alt=""></span><b>${GRN[grade]} ${kind==='weapon'?'무기':'방어구'} Lv.${lv}</b>`;
  $('.cr-need',root).innerHTML=`<small class="gm-sub">필요 재료 (실제 규칙 KD2.craftCost, 장비 Lv.${lv})</small><div class="cr-mats">${Object.entries(c).filter(([k,v])=>v).map(([k,v])=>`<div class="${have[k]>=v?'ok':'no'}"><span class="gm-slot" style="--sz:52px"><img src="${art(IC[k])}" alt=""></span><small>${NM[k]}</small><b>${have[k]}/${v}</b></div>`).join('')}</div>
   <p class="cr-st ${ok&&Object.entries(c).every(([k,v])=>have[k]>=v)?'ok':'no'}">${ok?(Object.entries(c).every(([k,v])=>have[k]>=v)?'제작할 수 있어요':'재료가 부족해요'):'건물·영웅 레벨이 부족해요'}</p>`};
 root.addEventListener('click',async e=>{const k=e.target.closest('[data-k]');if(k){kind=k.dataset.k;draw()}const gd=e.target.closest('[data-g]');if(gd){grade=gd.dataset.g;snd('ui.click');draw()}
  if(e.target.closest('[data-a="make"]')){const an=$('.cr-anvil',root);an.classList.remove('hit');an.offsetWidth;an.classList.add('hit');snd('enhance.ok');await sleep(700);toast('시안: 실제 제작은 연동판에서')}});draw()}};

/* ================= D-12 강화 (규칙 미정 → 수치 없이 화면 구조만) ================= */
SCREENS.enhance={async enter(root){const it=(S.eq&&S.eq.weapon)||{k:`item.weapon.${S.cls}.5`,n:'희귀 무기',g:'rare'};let plus=3;
 root.innerHTML=`${UI.topbar({title:'마법 강화소 · 강화'})}<div class="en-wrap"><div class="en-circle"><div class="ring r1"></div><div class="ring r2"></div><span class="gm-slot" data-r="${it.g}" style="--sz:clamp(110px,22vmin,190px)"><img src="${art(it.k)}" alt=""></span><b class="en-plus">+${plus}</b></div>
 <div class="en-side gm-frame"><span class="gm-cap">강화 정보</span><h2 class="gm-h">${esc(it.n)} <span class="en-lv">+${plus} → +${plus+1}</span></h2>
  <div class="en-mats"><div><span class="gm-slot" style="--sz:56px"><img src="${art('mat.stone2')}" alt=""></span><small>강화석</small><b>—</b></div><div><span class="gm-slot" style="--sz:56px"><img src="${art('ui.gold')}" alt=""></span><small>골드</small><b>—</b></div></div>
  <div class="en-rate"><small class="gm-sub">성공 확률</small><b>—</b></div>
  <p class="gm-sub">⚠ RPG2 에는 아직 장비 강화 규칙(비용·확률·효과)이 없어요. 이 화면은 디자인 시안이며 숫자를 만들지 않았어요. 아래 버튼은 성공/실패 연출 미리보기만 합니다.</p>
  <div class="acts"><button class="gm-btn alt" data-r="fail">실패 연출</button><button class="gm-btn" data-r="ok">성공 연출</button></div></div></div>${UI.dock('enhance')}`;UI.wire(root);
 root.addEventListener('click',async e=>{const b=e.target.closest('[data-r]');if(!b)return;const c=$('.en-circle',root);c.className='en-circle charge';snd('atk.magicGather');await sleep(900);
  if(b.dataset.r==='ok'){plus++;c.className='en-circle ok';snd('enhance.ok');$('.en-plus',root).textContent='+'+plus;toast(`강화 성공! +${plus}`)}else{c.className='en-circle fail';snd('enhance.fail');toast('강화 실패… 장비는 그대로예요')}})}};

/* ================= D-12 펫 ================= */
const PETS=['fox','wolf','tiger','griffin','phoenix','bluedragon','icefox','thunder'];const STG=['egg','baby','teen','adult'],STGN={egg:'알',baby:'아기',teen:'청소년',adult:'어른'};
SCREENS.pet={async enter(root){let pet=S.pet||'fox',lv=4,xp=3,food=9;const stage=()=>lv<=1?'baby':lv<=4?'teen':'adult';
 root.innerHTML=`${UI.topbar({title:'펫 육성소'})}<div class="pt-wrap"><div class="pt-stage"><div class="pt-light"></div><img class="pt-big" alt=""><div class="pt-hearts"></div></div>
 <div class="pt-side gm-frame"><span class="gm-cap">펫 정보</span><div class="pt-info"></div><div class="pt-evo"></div>
  <div class="acts"><button class="gm-btn" data-a="feed"><img class="ic" src="${art('ui.pet-food')}" alt="">먹이 주기 (식량 ${K.PET.feedCost})</button></div><div class="pt-list"></div></div></div>${UI.dock('pet')}`;UI.wire(root);
 const draw=()=>{const sg=stage();$('.pt-big',root).src=art(`pet.${pet}.${sg}`);const need=lv*5;
  $('.pt-info',root).innerHTML=`<h2 class="gm-h">${{fox:'여우',wolf:'늑대',tiger:'호랑이',griffin:'그리폰',phoenix:'불사조',bluedragon:'푸른 용',icefox:'얼음 여우',thunder:'번개 짐승'}[pet]} <small>Lv.${lv} · ${STGN[sg]}</small></h2>
   <div class="gm-stat"><span>성장</span><div class="gm-bar exp" style="--bh:14px;--v:${xp/need*100}%"><i></i><span class="t">${xp}/${need}</span></div><span>먹이</span><div class="gm-bar sp" style="--bh:14px;--v:${Math.min(100,food/30*100)}%"><i></i><span class="t">${food}</span></div></div>
   <p class="gm-sub">성장 규칙: 먹이 1번 = 경험 +1, 레벨마다 레벨×5 필요 (실제 KD2 규칙). 전투 보조 능력은 아직 규칙이 없어 표시하지 않아요. 외형 단계(아기·청소년·어른) 레벨 기준은 시안.</p>`;
  $('.pt-evo',root).innerHTML=STG.map(s=>`<div class="${s===sg?'on':''}"><img src="${art(`pet.${pet}.${s}`)}" alt=""><small>${STGN[s]}</small></div>`).join('<i>›</i>');
  $('.pt-list',root).innerHTML=PETS.map(p=>`<button class="gm-slot ${p===pet?'sel':''}" data-p="${p}" data-r="${['phoenix','bluedragon'].includes(p)?'legendary':['griffin','thunder'].includes(p)?'epic':'rare'}" style="--sz:56px"><img src="${art(`pet.${p}.baby`)}" alt=""></button>`).join('')};
 root.addEventListener('click',e=>{const p=e.target.closest('[data-p]');if(p){pet=p.dataset.p;snd('pet.happy');draw()}
  if(e.target.closest('[data-a="feed"]')){if(food<K.PET.feedCost){toast('식량이 부족해요');return}food-=K.PET.feedCost;xp++;if(xp>=lv*5){xp-=lv*5;lv++;snd('pet.grow');toast('펫이 자랐어요!')}else snd('pet.happy');
   const hs=$('.pt-hearts',root);const i=h(`<img src="${art('ui.heart')}" alt="">`);hs.appendChild(i);setTimeout(()=>i.remove(),1200);draw()}});draw()}};

/* ================= D-12 퀘스트 게시판 ================= */
SCREENS.quest={async enter(root){const P=S.progress;const chs=EP.CHAPTERS;const cur=chs.find(c=>c.ch===P.cur);
 const main=[{t:`CH.${cur.ch} ${cur.title}`,d:(cur.story||[])[0]||'',p:1,n:cur.battles.length,rw:cur.reward,main:1}];
 const side=(EP.SIDE||[]).map(q=>({t:q.title,d:(q.story||[])[0]||'',p:q.after<P.cur?0:0,n:(q.stages||[]).length||1,rw:q.reward,lock:q.after>=P.cur,id:q.id}));
 root.innerHTML=`${UI.topbar({title:'퀘스트'})}<div class="q-wrap"><div class="q-board">${UI.boardSvg()}<h2 class="gm-title q-h">퀘스트 게시판</h2><div class="q-notes">
  ${[...main,...side].map((q,i)=>`<button class="q-note ${q.main?'main':''} ${q.lock?'lock':''}" data-i="${i}" style="--r:${[-2,1.5,-1,2,-1.5,1][i%6]}deg"><i class="pin"></i><span class="q-tag">${q.main?'메인':'번외'}</span><b>${esc(q.t)}</b><small>${esc(q.d)}</small>
   <div class="gm-bar exp" style="--bh:10px;--v:${q.p/q.n*100}%"><i></i></div><span class="q-p">${q.lock?'잠김':`${q.p}/${q.n}`}</span>${q.lock?`<img class="lk" src="${art('ui.lock')}" alt="">`:''}</button>`).join('')}</div></div></div>${UI.dock('quest')}`;UI.wire(root);
 root.addEventListener('click',async e=>{const n=e.target.closest('.q-note');if(!n)return;const q=[...main,...side][+n.dataset.i];snd('ui.open');
  const v=await modal(`<div class="qd"><h3 class="gm-h">${esc(q.t)}</h3><p>${esc(q.d)}</p><div class="chp-row"><div><small class="gm-sub">진행</small><b>${q.p}/${q.n}</b></div><div><small class="gm-sub">보상</small><b>${q.rw?(q.rw.txt||'')+(q.rw.gold?` · <img src="${art('ui.gold')}" alt="">${q.rw.gold}`:''):'—'}</b></div></div>
   <div class="acts"><button class="gm-btn alt" data-v="no">닫기</button>${q.lock?'':`<button class="gm-btn" data-v="go">${q.main?'모험 지도로':'도전하기'}</button>`}</div></div>`,{cap:q.main?'메인 퀘스트':'번외 퀘스트'});if(v==='go')go('map')})}};
})(window);
