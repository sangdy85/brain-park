/* Brain Park RPG2 v3.0 — 월드맵(에레시아) · 지역 상세 지도 (PHASE 03·04)
   - 월드맵 그림: 기존 '에레시아 세계 지도'(app/game/lab/art/eresia-world.webp). 끌어서 이동·휠/두 손가락 확대·+/- 단추.
   - 표시: 내 왕국 · 아르테온 왕국 · EP1 지역 6곳(챕터 진행 실제 저장 값) · 이벤트(여행 수첩).
   - 지역 상세 지도: 그 지역 챕터들을 길 위에 놓고, 챕터 정보(이야기·전투 수·보스·상태)와 '탐험하기'. 진행·잠금은 LAB 챕터 상태 그대로. */
(function(g){
'use strict';
const {S,$,$$,h,esc,art,snd,bgm,SCREENS,go,toast,modal}=g.DR;const UI=g.DR_UI;const V3=g.V3;const E=g.BP2.EP1V2,D=g.BP2.DATA;
const MAP={w:1448,h:1086,src:'../game/lab/art/eresia-world.webp'};
/* 지도 위 위치 (그림 픽셀). 지역 = EP1 v2 REGIONS 순서 */
const SPOT={kingdom:[688,528],arteon:[575,392],r:[[712,463],[772,522],[762,398],[848,470],[902,560],[985,420]]};
const REG_ART=['region.forest','region.graveyard','region.canyon','region.volcano','region.demon','region.dragon'];
const REG_DESC=['불에 탄 마을의 생존자들이 모인 곳. 모험이 시작되는 골짜기예요.','잿빛 나무가 우거진 숲. 오크와 고블린이 숨어 있어요.','붉은 바위 사이로 길이 이어진 협곡. 바위 군단이 지켜요.','뜨거운 용암이 흐르는 광산. 광부들이 위험에 빠졌어요.','마족 군대가 지키는 검은 성채. 연합군과 함께 들어가요.','화염룡이 잠든 산. 에레시아의 운명이 걸린 마지막 길.'];
V3.REG_ART=REG_ART;V3.REG_DESC=REG_DESC;
const chsOf=r=>E.CHAPTERS.filter(c=>c.region===r);
function regState(r){const cs=chsOf(r);const st=cs.map(c=>V3.chState(c.ch));if(st.every(s=>s==='done'))return 'done';if(st.some(s=>s==='cur'||s==='open'))return 'cur';return 'lock'}
const ST_N={done:'완료',cur:'진행 중',open:'열림',lock:'잠김'};
/* 공통: 상단 바(실제 캐릭터) + 아래 메뉴 */
V3.chrome=function(root,on,title){V3.syncS();return UI.topbar({title})+'<div class="v3-body-slot"></div>'+UI.dock(on)};
(function dockFix(){const Dk=UI.DOCK;Dk.splice(0,Dk.length,['world','월드맵','ui.map'],['kingdom','왕국','bld.hall.lv3'],['equip','영웅','item.armor.3'],['codex','기술','ui.star'],['bag','가방','ui.bag'],['shop','상점','ui.shop'],['quest','퀘스트','ui.quest'])})();

/* ================= 월드맵 ================= */
SCREENS.world={leave(){if(this._off)this._off()},async enter(root,arg){bgm('field');if(!V3.hasChar()){go('title',null,{force:true});return}
 const d=V3.syncS();const p=V3.progress();
 const act=d.labBattle&&!d.labBattle.end;
 root.innerHTML=V3.chrome(root,'world','에레시아 대륙')+`
 <div class="v3-world"><div class="v3-wmap" tabindex="0" aria-label="에레시아 세계 지도. 끌어서 움직이고 표시를 눌러 정보를 보세요"><div class="v3-wlayer"><img class="v3-wimg" src="${MAP.src}" alt="에레시아 세계 지도" draggable="false"><div class="v3-marks"></div></div></div>
  <div class="v3-zoom"><button class="gm-ibtn" data-z="+" aria-label="확대">＋</button><button class="gm-ibtn" data-z="-" aria-label="축소">－</button><button class="gm-ibtn" data-z="0" aria-label="내 위치로">◎</button></div>
  <aside class="v3-side gm-frame" aria-live="polite"></aside>
  <nav class="v3-wmenu" aria-label="월드맵 메뉴"><button class="gm-btn alt" data-w="kingdom"><img src="${art('bld.hall.lv3')}" alt="">내 왕국</button><button class="gm-btn alt" data-w="arteon"><img src="../game/lab/art/v3/icon.arteon.webp" onerror="this.remove()" alt="">아르테온</button><button class="gm-btn alt" data-w="cur"><img src="${art('ui.map')}" alt="">챕터 지역</button><button class="gm-btn alt" data-w="note"><img src="${art('ui.quest')}" alt="">이벤트</button></nav>
  ${act?`<div class="v3-resume gm-frame thin"><b>진행 중인 전투가 있어요</b><button class="gm-btn sm" data-w="battle">전투로 돌아가기</button></div>`:''}
 </div>`;
 UI.wire(root);
 const wrap=$('.v3-wmap',root),layer=$('.v3-wlayer',root),marks=$('.v3-marks',root),side=$('.v3-side',root);
 /* 표시 */
 const M=[];const add=(id,xy,cls,label,img,state)=>M.push({id,x:xy[0],y:xy[1],cls,label,img,state});
 add('kingdom',SPOT.kingdom,'k','내 왕국','bld.hall.lv3','open');
 add('arteon',SPOT.arteon,'a','아르테온 왕국',null,V3.chState(5)==='lock'&&!p.done[4]?'lock':'open');
 E.REGIONS.forEach((n,r)=>add('r'+r,SPOT.r[r],'r',n,REG_ART[r],regState(r)));
 marks.innerHTML=M.map(m=>`<button class="v3-mk ${m.cls} st-${m.state}" data-mk="${m.id}" style="left:${m.x/MAP.w*100}%;top:${m.y/MAP.h*100}%" aria-label="${esc(m.label)} (${ST_N[m.state]||''})"><span class="pin">${m.img?`<img src="${art(m.img)}" alt="">`:'<i class="crest">♛</i>'}</span><b>${esc(m.label)}</b>${m.state==='cur'?'<i class="here">진행 중</i>':''}${m.state==='lock'?`<img class="lk" src="${art('ui.lock')}" alt="">`:''}</button>`).join('');
 /* 이동·확대 */
 const cam={x:0,y:0,s:1};let vw=1,vh=1;const minS=()=>Math.max(vw/MAP.w,vh/MAP.h),maxS=()=>minS()*4;
 const clamp=()=>{cam.s=Math.max(minS(),Math.min(maxS(),cam.s));cam.x=Math.min(0,Math.max(vw-MAP.w*cam.s,cam.x));cam.y=Math.min(0,Math.max(vh-MAP.h*cam.s,cam.y))};
 const apply=()=>{clamp();layer.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.s})`;layer.style.setProperty('--inv',1/cam.s)};
 const focus=(x,y,s)=>{cam.s=s||cam.s;cam.x=vw/2-x*cam.s;cam.y=vh/2-y*cam.s;apply()};
 const zoomAt=(f,px,py)=>{const s0=cam.s;cam.s=Math.max(minS(),Math.min(maxS(),cam.s*f));const k=cam.s/s0;cam.x=px-(px-cam.x)*k;cam.y=py-(py-cam.y)*k;apply()};
 const fit=()=>{const r=wrap.getBoundingClientRect();vw=r.width||1;vh=r.height||1;apply()};
 fit();const curR=Math.max(0,(E.CHAPTERS.find(c=>c.ch===(p.next||1))||E.CHAPTERS[0]).region);focus(SPOT.r[curR][0],SPOT.r[curR][1],minS()*2.2);
 const ro=new ResizeObserver(()=>fit());ro.observe(wrap);
 const P=new Map();let drag=null,moved=0,pinch=null;
 wrap.addEventListener('pointerdown',e=>{if(e.target.closest('.v3-mk'))return;wrap.setPointerCapture(e.pointerId);P.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;
  if(P.size===1)drag={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y};else if(P.size===2){const [a,b]=[...P.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),s:cam.s};drag=null}});
 wrap.addEventListener('pointermove',e=>{if(!P.has(e.pointerId))return;P.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&P.size===2){const [a,b]=[...P.values()];const r=wrap.getBoundingClientRect();const dd=Math.hypot(a.x-b.x,a.y-b.y);const f=pinch.s*dd/pinch.d/cam.s;zoomAt(f,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top);return}
  if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;moved=Math.max(moved,Math.abs(dx)+Math.abs(dy));cam.x=drag.cx+dx;cam.y=drag.cy+dy;apply()}});
 const up=e=>{P.delete(e.pointerId);if(P.size<2)pinch=null;if(!P.size)drag=null};wrap.addEventListener('pointerup',up);wrap.addEventListener('pointercancel',up);
 wrap.addEventListener('wheel',e=>{e.preventDefault();const r=wrap.getBoundingClientRect();zoomAt(e.deltaY<0?1.15:1/1.15,e.clientX-r.left,e.clientY-r.top)},{passive:false});
 wrap.addEventListener('keydown',e=>{const k={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]}[e.key];if(k){cam.x+=k[0];cam.y+=k[1];apply();e.preventDefault()}if(e.key==='+'||e.key==='=')zoomAt(1.2,vw/2,vh/2);if(e.key==='-')zoomAt(1/1.2,vw/2,vh/2)});
 $('.v3-zoom',root).onclick=e=>{const b=e.target.closest('[data-z]');if(!b)return;snd('ui.click');if(b.dataset.z==='+')zoomAt(1.25,vw/2,vh/2);else if(b.dataset.z==='-')zoomAt(.8,vw/2,vh/2);else focus(SPOT.r[curR][0],SPOT.r[curR][1],minS()*2.2)};
 /* 옆 정보 */
 const info=id=>{const m=M.find(x=>x.id===id);if(!m)return;$$('.v3-mk',root).forEach(b=>b.classList.toggle('sel',b.dataset.mk===id));let body='';
  if(id==='kingdom')body=`<h3>내 왕국</h3><p>새로운 터전에 세운 나의 왕국이에요. 건물을 짓고 키우면 자원과 혜택이 늘어나요. 돌아가면 HP·MP가 모두 회복돼요.</p><button class="gm-btn" data-go2="kingdom">왕국으로 가기</button>`;
  else if(id==='arteon')body=`<h3>아르테온 왕국</h3><p>에레시아 서쪽의 큰 왕국. 성문·국경 초소·왕성·회의장·시장·훈련장·연합군 진영이 있어요.</p><p class="gm-sub">관련 챕터: ${V3.chTag(5)} 서신 · ${V3.chTag(7)} · ${V3.chTag(9)} 아르테온의 전사 · ${V3.chTag(17)} 연합군 · ${V3.chTag(21)} 동맹의 징표 · ${V3.chTag(22)} 왕들의 회의</p>${m.state==='lock'?'<p class="v3-lockmsg">'+V3.chTag(4)+' 완료 후 갈 수 있어요</p>':'<button class="gm-btn" data-go2="arteon">아르테온으로 가기</button>'}`;
  else{const r=+id.slice(1);const cs=chsOf(r);body=`<img class="v3-sideimg" src="${art(REG_ART[r])}" alt=""><h3>${esc(E.REGIONS[r])}</h3><p>${esc(REG_DESC[r])}</p>
   <ul class="v3-chl">${cs.map(c=>{const s=V3.chState(c.ch);return `<li class="st-${s}"><b>${V3.chTag(c.ch)}</b> ${esc(c.title)} <i>${ST_N[s]}</i></li>`}).join('')}</ul>
   <p class="gm-sub">권장 레벨 Lv.${cs[0].lv[0]}~${cs[cs.length-1].lv[1]}</p>${m.state==='lock'?'<p class="v3-lockmsg">앞 지역을 먼저 끝내야 해요</p>':`<button class="gm-btn" data-go2="region" data-r="${r}">지역 지도 보기</button>`}`}
  side.innerHTML=`<button class="v3-x" data-close aria-label="닫기">✕</button>${body}`;side.classList.add('on')};
 marks.addEventListener('click',e=>{const b=e.target.closest('[data-mk]');if(!b)return;snd('ui.click');info(b.dataset.mk)});
 side.addEventListener('click',e=>{if(e.target.closest('[data-close]')){side.classList.remove('on');$$('.v3-mk',root).forEach(b=>b.classList.remove('sel'));return}
  const b=e.target.closest('[data-go2]');if(!b)return;snd('ui.ok');const t=b.dataset.go2;if(t==='region')go('region',{region:+b.dataset.r});else if(t==='arteon')go('explore',{map:'arteon'});else go(t)});
 root.addEventListener('click',async e=>{const b=e.target.closest('[data-w]');if(!b)return;snd('ui.click');const w=b.dataset.w;
  if(w==='kingdom'){info('kingdom');focus(SPOT.kingdom[0],SPOT.kingdom[1])}else if(w==='arteon'){info('arteon');focus(SPOT.arteon[0],SPOT.arteon[1])}
  else if(w==='cur'){info('r'+curR);focus(SPOT.r[curR][0],SPOT.r[curR][1])}else if(w==='note')V3.notebook();else if(w==='battle')go('battle',{lab:true,where:V3.whereTxt()})});
 V3.evCheck();
 this._off=()=>{ro.disconnect()}}};

/* 여행 수첩 (EP1 이벤트 기록: 신호·숲·콜로세움·두 갈래·다시 보기) — 기존 lab-ev-ui 그대로 */
V3.notebook=async function(){V3.evAttach();const EU=g.BP2.LAB_EV_UI;const d=V3.read();if(!EU){toast('이벤트 기록을 불러오지 못했어요');return}
 await modal(`<div class="v3-note">${EU.notebookHtml(d)||'<p>아직 기록이 없어요.</p>'}<div class="acts"><button class="gm-btn" data-v="x">닫기</button></div></div>`,{cap:'여행 수첩 · 이벤트',onOpen:m=>EU.bindNotebook(m)})};
V3.whereTxt=function(){const d=V3.read();const h=d&&d.labHunt;if(!h)return '';const c=V3.chOf(h.ch);return c?`${E.REGIONS[c.region]} · ${V3.chTag(c.ch)} ${c.title} · ${(h.at|0)+1}/${h.encounters.length}전`:''};

/* ================= 지역 상세 지도 ================= */
/* v3.1: 챕터마다 실제 장소 그림(랜드마크, 로컬 생성 후보) — 숫자 원 대신 */
const CH_LM={1:'lm.ruins',2:'lm.village',3:'lm.grove',4:'lm.camp',5:'lm.castle',6:'lm.ashwood',7:'lm.sawmill',8:'lm.ashwood',9:'lm.castle',10:'lm.mine',11:'lm.pass',12:'lm.pass',13:'lm.mine',14:'lm.tower',15:'lm.lava',16:'lm.lava',17:'lm.camp',18:'lm.gate',19:'lm.gate',20:'lm.tower',21:'lm.castle',22:'lm.castle',23:'lm.volcano',24:'lm.nest',25:'lm.volcano'};
SCREENS.region={async enter(root,arg){bgm('field');if(!V3.hasChar()){go('title',null,{force:true});return}arg=arg||{};const r=Math.max(0,Math.min(5,arg.region|0));const cs=chsOf(r);V3.syncS();
 root.innerHTML=V3.chrome(root,'world',esc(E.REGIONS[r]))+`
 <div class="v3-region${g.V31_ART?' v31-lm':''}"><div class="v3-rmap"><img class="v3-rbg" src="${art(REG_ART[r])}" alt=""><svg class="v3-rpath" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true"></svg><div class="v3-rnodes"></div><div class="v3-rnav"><button class="gm-btn alt" data-r="world">◀ 월드맵</button>${r>0?`<button class="gm-btn alt" data-r="prev">이전 지역</button>`:''}${r<5?`<button class="gm-btn alt" data-r="next">다음 지역</button>`:''}</div></div>
  <aside class="v3-cinfo gm-frame"></aside>
  </div>`;
 UI.wire(root);
 const n=cs.length;const pos=cs.map((c,i)=>{const t=n>1?i/(n-1):.5;return [120+t*760,430-Math.sin(t*Math.PI)*230+(i%2?40:-10)]});
 $('.v3-rpath',root).innerHTML=`<path d="M${pos.map(p=>p.join(',')).join(' L')}" fill="none" stroke="rgba(255,236,170,.85)" stroke-width="10" stroke-dasharray="4 18" stroke-linecap="round"/>`;
 $('.v3-rnodes',root).innerHTML=cs.map((c,i)=>{const s=V3.chState(c.ch);const boss=(c.battles||[]).some(b=>b.some(E.isBossCode));return `<button class="v3-node st-${s} ${boss?'boss':''}" data-ch="${c.ch}" style="left:${pos[i][0]/10}%;top:${pos[i][1]/6}%" aria-label="${V3.chTag(c.ch)} ${esc(c.title)} ${ST_N[s]}">${g.V31_ART&&g.V31_ART[CH_LM[c.ch]]?`<img class="lm" src="${g.V31_ART[CH_LM[c.ch]].f}" alt="">`:''}<b>${c.ch}</b>${s==='done'?'<i class="ok">✓</i>':''}${s==='lock'?`<img class="lk" src="${art('ui.lock')}" alt="">`:''}<span>${esc(c.title)}</span></button>`}).join('');
 const info=$('.v3-cinfo',root);
 const show=ch=>{const c=V3.chOf(ch);const s=V3.chState(ch);const p=V3.progress();const hunt=p.hunt&&p.hunt.ch===ch?p.hunt:null;const nb=(c.battles||[]).length;
  const mons=[...new Set((c.battles||[]).flat())];const boss=mons.filter(E.isBossCode);
  $$('.v3-node',root).forEach(b=>b.classList.toggle('sel',+b.dataset.ch===ch));
  info.innerHTML=`<div class="ch-h"><span class="gm-chip">${V3.chTag(ch)}</span><h3>${esc(c.title)}</h3><i class="st st-${s}">${ST_N[s]}</i></div>
   ${c.story.map(t=>`<p>${esc(t)}</p>`).join('')}
   <dl><dt>전투</dt><dd>${nb?nb+'번':'전투 없음 (이야기)'}${hunt?` · 지금 ${(hunt.at|0)+1}번째`:''}</dd><dt>권장 레벨</dt><dd>Lv.${c.lv[0]}~${c.lv[1]}</dd>
   ${boss.length?`<dt>보스</dt><dd>${boss.map(b=>`<span class="v3-mon"><img src="${art('mon.'+(V3.MON_LOOK[b]||'goblinKing'))}" alt="">${esc(V3.monName(b))}</span>`).join('')}</dd>`:''}
   <dt>나오는 몬스터</dt><dd class="mons">${mons.filter(m=>!E.isBossCode(m)).map(m=>`<span class="v3-mon"><img src="${art('mon.'+(V3.MON_LOOK[m]||'slime'))}" alt="">${esc(V3.monName(m))}</span>`).join('')||'-'}</dd>
   <dt>완료 보상</dt><dd>${esc(c.reward.txt)}</dd></dl>
   <div class="acts">${s==='lock'?'<p class="v3-lockmsg">앞 챕터를 먼저 끝내야 해요</p>':`<button class="gm-btn lg" data-go-ch="${ch}">${hunt?'이어서 탐험하기':s==='done'?'다시 탐험하기':nb?'탐험 시작':'이야기 보기'}</button>`}</div>`};
 root.addEventListener('click',async e=>{const nb=e.target.closest('.v3-node');if(nb){snd('ui.click');show(+nb.dataset.ch);return}
  const gc=e.target.closest('[data-go-ch]');if(gc){snd('ui.ok');const ch=+gc.dataset.goCh;const c=V3.chOf(ch);
   if(!(c.battles||[]).length){const r2=await V3.startChapter(ch);await V3.sayStory(ch);if(r2&&r2.ok){toast('챕터 완료!');V3.syncS()}else toast('시작하지 못했어요: '+V3.why(r2&&r2.why));go('region',{region:r},{force:true,instant:true});return}
   go('explore',{map:'ch',ch});return}
  const b=e.target.closest('[data-r]');if(!b)return;snd('ui.click');if(b.dataset.r==='world')go('world');else go('region',{region:r+(b.dataset.r==='next'?1:-1)})});
 const p=V3.progress();const pick=arg.cleared||cs.find(c=>V3.chState(c.ch)==='cur')?.ch||cs[0].ch;show(pick);
 if(arg.cleared){toast(`${V3.chTag(arg.cleared)} 완료!`);V3.evCheck()}}};
})(window);
