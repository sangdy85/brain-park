/* 디자인 시스템 견본 화면 (?s=ds): 토큰·공통 부품을 현재 테마로 실제 렌더링. 위 테마 버튼으로 A/B/C 전환. */
(function(g){
'use strict';
const {S,$,$$,h,esc,art,SCREENS,go,toast,modal,setTheme}=g.DR;const UI=g.DR_UI;
const VARS=['--bg','--panel','--panel-in','--ink','--ink-dim','--gold','--btn','--btn-edge','--line','--line-2','--hp','--mp','--exp','--sp','--r-common','--r-rare','--r-epic','--r-legendary','--r-myth'];
const R=[['common','일반'],['rare','희귀'],['epic','영웅'],['legendary','전설'],['myth','신화']];
SCREENS.ds={enter(root){
 const css=getComputedStyle(document.documentElement);
 root.innerHTML=`<div class="ds-page">
 <header class="ds-hd"><h1 class="gm-title">디자인 시스템 · ${({a:'A 클래식',b:'B 카툰',c:'C 프리미엄'})[S.theme]}</h1>
  <div class="gm-tabs">${['a','b','c'].map(t=>`<button class="gm-tab ${S.theme===t?'on':''}" data-th="${t}">${t.toUpperCase()}</button>`).join('')}</div>
  <button class="gm-btn alt sm" data-go="title">시안 처음 화면</button></header>
 <section><h2 class="gm-h">색 (토큰)</h2><div class="ds-sw">${VARS.map(v=>`<div><i style="background:var(${v})"></i><b>${v}</b><small>${esc(css.getPropertyValue(v).trim().slice(0,22))}</small></div>`).join('')}</div></section>
 <section><h2 class="gm-h">글자 크기</h2><div class="ds-ty">${['hero','xxl','xl','lg','md','sm','xs'].map(k=>`<div style="font-size:var(--fs-${k})"><small>--fs-${k}</small> 두뇌 왕국 대모험</div>`).join('')}<div class="gm-title" style="font-size:var(--fs-xxl)">제목 글씨 (그림 아님, 글자)</div></div></section>
 <section><h2 class="gm-h">버튼</h2><div class="ds-row"><button class="gm-btn lg">게임 시작</button><button class="gm-btn">확인</button><button class="gm-btn alt">취소</button><button class="gm-btn sm">작은 버튼</button><button class="gm-btn" disabled>잠김</button><button class="gm-btn"><img class="ic" src="${art('ui.shop')}" alt="">아이콘 버튼</button><button class="gm-ibtn" aria-label="설정"><img src="${art('ui.settings')}" alt=""></button></div></section>
 <section><h2 class="gm-h">창 틀 (9조각 테두리, 글자는 화면에서)</h2><div class="ds-row"><div class="gm-frame ds-fr"><span class="gm-cap">메뉴 창</span><p>기본 틀. 크기가 바뀌어도 모서리 장식은 그대로예요.</p></div><div class="gm-frame thin ds-fr"><p>얇은 틀 (말풍선·작은 정보)</p></div>
  <div class="gm-dialog ds-dlg"><img class="por" src="${art('pet.fox.adult')}" alt=""><div class="gm-frame"><div class="who">여우 상인</div><div class="tx">NPC 대화창이에요. 누르면 다음 말로 넘어가요.</div><span class="nx">▼</span></div></div></div></section>
 <section><h2 class="gm-h">게이지</h2><div class="ds-bars">${[['hp','HP',38,50],['mp','MP',12,25],['exp','EXP',62,100],['sp','초필살',40,100],['mon','몬스터',7,11]].map(([c,n,v,m])=>`<div class="gm-stat"><span>${n}</span><div class="gm-bar ${c}" style="--bh:16px;--v:${v/m*100}%;--lag:${Math.min(100,v/m*100+12)}%"><b></b><i></i><span class="t">${v}/${m}</span></div></div>`).join('')}</div></section>
 <section><h2 class="gm-h">장비 칸 · 등급 테두리</h2><div class="ds-row">${R.map(([r,n],i)=>`<div class="ds-c"><span class="gm-slot" data-r="${r}" style="--sz:76px"><img src="${art(['item.weapon.sword.1','item.helm.3','item.armor.5','item.ring.7','item.weapon.sword.9'][i])}" alt=""><span class="q">Lv${i*4+1}</span></span><small>${n}</small></div>`).join('')}<div class="ds-c"><span class="gm-slot" style="--sz:76px"><span class="ph">빈 칸</span></span><small>빈 칸</small></div></div></section>
 <section><h2 class="gm-h">스킬 칸 (분류 색 · MP)</h2><div class="ds-row">${[['sub','기본','sword_slash',1,''],['main','주','sword_x',3,5],['power','강화','sword_earth',8,10],['ult','필살','sword_flash',9,20]].map(([c,n,id,f,mp])=>`<button class="gm-skill" data-cat="${c}" style="--sk:92px"><span class="cat">${n}</span><img src="${art('fx.sword.'+f)}" alt=""><span class="mp">${mp}</span><span class="nm">${esc((g.BP2.DATA.SKILL[id]||{}).n||id)}</span></button>`).join('')}<button class="gm-skill lack" data-cat="ult" style="--sk:92px" disabled><span class="cat">MP 부족</span><img src="${art('fx.sword.9')}" alt=""><span class="mp">20</span><span class="nm">섬광검</span></button></div></section>
 <section><h2 class="gm-h">자원 · 상태 · 공격 종류 · 퀘스트 표시</h2><div class="ds-row"><span class="gm-res"><img src="${art('ui.gold')}" alt="">1,240</span><span class="gm-res"><img src="${art('ui.star')}" alt="">35</span>
  ${[['ui.freeze','결빙',2],['ui.burn','화상',1],['ui.poison','독',3],['ui.stun','기절',1],['ui.shield-buff','보호',2],['ui.sword-buff','공격↑',2]].map(([k,n,t])=>`<span class="gm-st" title="${n}"><img src="${art(k)}" alt="${n}"><b>${t}</b></span>`).join('')}
  <span class="gm-chip melee">근접</span><span class="gm-chip">원거리</span><span class="ds-q"><img src="${art('ui.quest')}" alt="">메인</span><span class="ds-q side"><img src="${art('ui.quest')}" alt="">번외</span><span class="gm-new">NEW</span></div></section>
 <section><h2 class="gm-h">탭</h2><div class="gm-tabs"><button class="gm-tab on">전체</button><button class="gm-tab">무기</button><button class="gm-tab">방어구</button><button class="gm-tab">소모품</button></div></section>
 <section><h2 class="gm-h">팝업 · 보상 · 알림 · 로딩 · 화면 전환 (눌러 보기)</h2><div class="ds-row">
  <button class="gm-btn" data-x="modal">확인 팝업</button><button class="gm-btn" data-x="reward">보상 창</button><button class="gm-btn" data-x="toast">알림</button><button class="gm-btn" data-x="talk">NPC 대화</button><button class="gm-btn" data-x="loading">로딩 화면</button><button class="gm-btn alt" data-x="wipe">화면 전환</button></div></section>
 </div>`;
 $$('[data-th]',root).forEach(b=>b.onclick=()=>setTheme(b.dataset.th));
 $('[data-go]',root).onclick=()=>go('title');
 $$('[data-x]',root).forEach(b=>b.onclick=async()=>{const x=b.dataset.x;
  if(x==='modal')await modal(`<p style="text-align:center">이 장비를 착용할까요?</p><div class="acts"><button class="gm-btn alt" data-v="no">취소</button><button class="gm-btn" data-v="yes">착용</button></div>`,{cap:'확인'});
  if(x==='reward')await modal(`<div class="gm-reward"><div class="burst">${UI.chestSvg()}</div><h2 class="gm-title" style="font-size:var(--fs-xxl)">승리 보상</h2><div class="items"><div><span class="gm-slot" data-r="rare" style="--sz:64px"><img src="${art('item.helm.3')}" alt=""></span><small>희귀 모자</small></div><div><span class="gm-res"><img src="${art('ui.gold')}" alt="">+12</span></div><div><span class="gm-res"><img src="${art('ui.exp')}" alt="">+44</span></div></div><div class="acts"><button class="gm-btn" data-v="ok">받기</button></div></div>`,{cap:'보상 (견본 값)'});
  if(x==='toast')toast('물약을 샀어요!');
  if(x==='talk')await UI.talk(['안녕하세요, 모험가님!','글자는 그림이 아니라 화면에서 그려요.'],'여우 상인','pet.fox.adult');
  if(x==='loading'){await UI.loading('region.forest','로딩 화면 견본')}
  if(x==='wipe'){go('title');setTimeout(()=>go('ds'),1400)}})}};
})(window);
