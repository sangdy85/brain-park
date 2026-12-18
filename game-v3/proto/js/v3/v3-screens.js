/* Brain Park RPG2 v3.0 — 시작·캐릭터 연결, 가방(전투 사이 물약), 물약 상점, 기술 도감, 도서관(미니게임 연습), 왕국 휴식
   - 시작 → 캐릭터 → 월드맵 → 지역 → 탐험 → 전투 흐름. 독립 미니게임 메뉴 없음 (연습은 왕국 도서관에서만, 전투 효과·보상 없음).
   - 물약: 기존 최종 정책(lab-shop) 그대로 — 첫 전투 전·전투 중 사용 불가, 전투 사이 HP 1개 + MP 1개, 챕터 한도 HP 5%·MP 3%. */
(function(g){
'use strict';
const {S,$,$$,h,esc,art,has,snd,bgm,SCREENS,go,toast,modal}=g.DR;const UI=g.DR_UI;const V3=g.V3;const BP2=g.BP2,D=BP2.DATA,SH=BP2.LAB_SHOP,MG2=BP2.MG2;
const CLS_ORDER=['sword','mage','tao','archer'];
Object.assign(V3,{});
/* 안내 문구: 공격·스킬 구조 */
try{const T=UI.TIPS;}catch(e){}

/* ---------- 시작 화면 ---------- */
const T0=SCREENS.title.enter;
SCREENS.title.enter=async function(root,arg){await T0.call(this,root,arg);const d=V3.read();const hc=V3.hasChar();if(hc)V3.syncS();
 const menu=$('.t-menu',root);menu.innerHTML=`${hc?`<button class="gm-btn lg" data-a="cont">이어하기 <small>· ${esc(D.CLASSES[d.cls].n)} Lv.${V3.lvOf(d)}</small></button>`:''}<button class="gm-btn ${hc?'alt':'lg'}" data-a="new">${hc?'새로 시작':'게임 시작'}</button><button class="gm-btn alt" data-a="settings">설정</button>`;
 const foot=$('.t-foot',root);if(foot)foot.textContent=`v3.1 그래픽·UI 시험판 · 로컬 전용 저장 (계정: ${V3.ACCT}) · 운영 저장과 분리${V3.MERR?' · 몬스터 자료 오류':''}`;
 menu.onclick=async e=>{const a=e.target.closest('[data-a]');if(!a)return;snd('ui.ok');const k=a.dataset.a;
  if(k==='cont'){await UI.loading('bg.forest');const d2=V3.read();if(d2.labBattle&&!d2.labBattle.end)go('battle',{lab:true,where:V3.whereTxt()});else go('world')}
  else if(k==='new'){if(hc){const v=await modal(`<div style="text-align:center;display:grid;gap:.6em"><b>새로 시작할까요?</b><p class="gm-sub">이 시험판 기록(계정 ${esc(V3.ACCT)})만 지워져요. 운영 저장과 다른 시험판 기록은 그대로예요.</p><div class="acts"><button class="gm-btn alt" data-v="no">취소</button><button class="gm-btn" data-v="yes">새로 시작</button></div></div>`,{cap:'새로 시작'});if(v!=='yes')return;await V3.resetChar();location.reload();return}go('select')}
  else UI.settings()}};

/* ---------- 캐릭터 선택 → 실제 캐릭터 만들기 ---------- */
const S0=SCREENS.select.enter;
SCREENS.select.enter=async function(root,arg){await S0.call(this,root,arg);
 root.addEventListener('click',async e=>{const a=e.target.closest('[data-a="ok"]');if(!a)return;e.stopImmediatePropagation();e.preventDefault();
  const on=$('.sel-c.on',root);const cls=on?on.dataset.c:S.cls;if(V3.hasChar()){toast('이미 캐릭터가 있어요');go('world');return}
  a.disabled=true;const r=await V3.newChar(cls,S.age||8);if(!r||r.ok===false){a.disabled=false;toast('캐릭터를 만들지 못했어요: '+V3.why(r&&r.why));return}
  S.cls=cls;V3.syncS();snd('levelup');await UI.loading('region.forest');go('world')},true);
 const back=$('[data-a="back"]',root);if(back)back.onclick=e=>{e.stopPropagation();go('title')}};

/* ---------- 가방: 물약 (전투 사이) ---------- */
const POTIMG=p=>p&&p.kind==='mp'?'item.pot.mp':'item.pot.s';
V3.bagPanel=async function(o){o=o||{};const draw=()=>{const d=V3.read();const pi=V3.potInfo();const hm=V3.hpmp(d);const pots=d.labPotions||{};
  const kinds=pi?pi.kinds:{};const gapTxt=pi&&pi.gap?'지금은 전투와 전투 사이예요. HP 물약 1개와 MP 물약 1개를 쓸 수 있어요.':pi&&pi.why==='before-first'?'첫 전투 전에는 물약을 쓸 수 없어요.':pi&&pi.why==='battle'?'전투 중에는 물약을 쓸 수 없어요.':'물약은 챕터 안에서 전투와 전투 사이에만 쓸 수 있어요.';
  const all=SH.POTIONS.filter(p=>(pots[p.id]|0)>0);
  return `<div class="v3-bag"><div class="bag-h"><span>HP <b>${hm.hp}</b>/${hm.maxHp}</span>${hm.maxMp!=null?`<span>MP <b>${hm.mp}</b>/${hm.maxMp}</span>`:''}</div>
   <p class="gm-sub">${gapTxt}</p>${kinds.hp&&kinds.hp.cap!=null?`<p class="gm-sub">이번 챕터 회복 한도: HP ${kinds.hp.left}/${kinds.hp.cap} 남음${kinds.mp&&kinds.mp.cap!=null?` · MP ${kinds.mp.left}/${kinds.mp.cap} 남음`:''}</p>`:''}
   <div class="v3-list">${all.length?all.map(p=>{const L=pi&&pi.list.find(x=>x.id===p.id);const okUse=L&&L.ok;const why=L?L.why:(pi&&pi.why);return `<div class="v3-pot ${okUse?'':'off'}"><span class="ic"><img src="${art(POTIMG(p))}" alt=""></span><div><b>${esc(p.label||p.name||p.n||p.id)}</b><small>${pots[p.id]}개${L&&L.amount>0?` · 지금 쓰면 +${L.amount}`:''}</small>${okUse?'':`<small class="why">${esc(V3.why(why))}</small>`}</div><button class="gm-btn sm" data-use="${p.id}" ${okUse?'':'disabled'}>사용</button></div>`}).join(''):'<p class="gm-sub">가진 물약이 없어요. 아르테온 시장이나 왕국 상점에서 살 수 있어요.</p>'}</div>
   <div class="acts">${o.gap?'<button class="gm-btn" data-v="x">다음 전투로</button>':'<button class="gm-btn" data-v="x">닫기</button>'}</div></div>`};
 await modal(draw(),{cap:o.gap?'전투 사이 · 물약':'가방',onOpen:(m,close)=>{m.addEventListener('click',async e=>{const b=e.target.closest('[data-use]');if(!b)return;e.stopPropagation();b.disabled=true;const r=await V3.usePotion(b.dataset.use);
   if(r&&r.ok){snd('heal');toast('물약을 썼어요')}else toast('쓸 수 없어요: '+V3.why(r&&r.why));V3.syncS();m.querySelector('.gm-frame').innerHTML=`<span class="gm-cap">${o.gap?'전투 사이 · 물약':'가방'}</span>`+draw();try{g.__v3x&&g.__v3x.stats()}catch(_){}},true)}})};
SCREENS.bag={async enter(root){if(!V3.hasChar()){go('title',null,{force:true});return}root.innerHTML=V3.chrome(root,'bag','가방');UI.wire(root);await V3.bagPanel();go('world')}};

/* ---------- 물약 상점: 등급×종류마다 낱개(기본 가격) + 묶음 3개(같은·비싼·싼 단가, 힌트 없음) ---------- */
V3.shopPanel=async function(){const draw=()=>{const d=V3.read();const P=SH.salePotions();const lv=V3.lvOf(d);
  return `<div class="v3-shop"><div class="bag-h"><span><img src="${art('ui.gold')}" alt="" style="width:20px;vertical-align:middle"> <b>${(d.gold|0).toLocaleString()}</b> 골드</span></div>
   ${P.map(p=>{const open=SH.tierOpen(d,p);const offs=SH.offersOf(d,p.id);const have=(d.labPotions||{})[p.id]|0;
    return `<div class="v3-shoprow ${open?'':'off'}"><div class="pn"><img src="${art(POTIMG(p))}" alt=""><div><b>${esc(p.label||p.name||p.id)}</b><small>가진 수 ${have}${open?'':` · Lv.${p.openLv} 이상`}</small></div></div>
     <div class="offs">${offs.map(o=>{const c=open?SH.canBuyBundle(d,o.id):{ok:false,why:'lock'};return `<button class="v3-off" data-buy="${o.id}" ${c.ok?'':'disabled'} title="${c.ok?'':esc(V3.why(c.why))}"><b>${o.qty}개</b><span>${o.gold.toLocaleString()} 골드</span></button>`}).join('')}</div></div>`}).join('')}
   <div class="acts"><button class="gm-btn" data-v="x">닫기</button></div></div>`};
 await modal(draw(),{cap:'물약 상점',onOpen:(m)=>{m.addEventListener('click',async e=>{const b=e.target.closest('[data-buy]');if(!b)return;e.stopPropagation();b.disabled=true;const r=await V3.buyBundle(b.dataset.buy);
   if(r&&r.ok){snd('coin');toast('샀어요!')}else toast('살 수 없어요: '+V3.why(r&&r.why));V3.syncS();m.querySelector('.gm-frame').innerHTML='<span class="gm-cap">물약 상점</span>'+draw()},true)}})};
SCREENS.shop={async enter(root){if(!V3.hasChar()){go('title',null,{force:true});return}root.innerHTML=V3.chrome(root,'shop','상점');UI.wire(root);await V3.shopPanel();go('world')}};

/* ---------- 기술 도감 (공격·스킬 분류, 획득·잠김 이유, 실제 수치) ---------- */
SCREENS.codex={async enter(root){if(!V3.hasChar()){go('title',null,{force:true});return}const d=V3.syncS();const vs=V3.skillViews(d,null,null);
 const G=['attack','main','enhance','finisher','special1','special2','super'];const sp=V3.specials(d);
 root.innerHTML=V3.chrome(root,'codex','기술 도감')+`<div class="v3-codex">${G.map(k=>{const L=vs.filter(v=>v.commandGroup===k);
  return `<section><h3>${esc(V3.GROUP_N[k])}${k==='attack'?' <small>(공격 버튼)</small>':k==='super'?' <small>(게이지 100)</small>':' <small>(스킬 버튼)</small>'}</h3>${L.length?L.map(v=>{const s=D.SKILL[v.skillId];return `<div class="v3-cx ${v.acquired?'':'off'}"><img src="${art(has('cp.icon.'+v.skillId)?'cp.icon.'+v.skillId:'ui.star')}" alt=""><div><b>${esc(v.name)}</b><small>${esc(V3.ORIG_N[v.originalSkillType]||'')} · 미니게임 ${esc(({support:'보조',main:'주',enhance:'강화',finisher:'필살기'})[v.minigameTier]||'')} 난이도 · 대상 ${esc(v.target)} · 피해 ${s.dmg?s.dmg.join('~'):'-'}${v.mpRule?' · '+esc(v.mpRule):''}</small><p>${esc(v.desc)}</p>${v.acquired?'':`<small class="why">${esc(v.unavailableReason||'')}</small>`}</div></div>`}).join(''):`<p class="gm-sub">${k.startsWith('special')?'기존 기술 원본에 이 분류로 연결된 기술이 없어 잠겨 있어요 (새 기술을 만들지 않음).':'없음'}</p>`}</section>`}).join('')}</div>`;UI.wire(root)}};

/* ---------- 도서관: 미니게임 15종 연습 (전투 효과·보상 없음, 기록만) ---------- */
SCREENS.library={async enter(root){if(!V3.hasChar()){go('title',null,{force:true});return}V3.syncS();BP2.MG2_NAMES_V2=true;BP2.MG2_MANUAL_RETRY=true;
 const ids=MG2.LIST.map(([no,key])=>'mg2:'+key).filter(id=>!(MG2.RETIRED||[]).includes(id));/* 2026-12-16 핑퐁 폐지: 연습 목록에서도 뺌 */const U=V3.ui();U.practice=U.practice||{};
 const TN=[['sub','기본'],['main','주'],['power','강화'],['ult','필살기']];let tier='sub';
 const draw=()=>{root.innerHTML=V3.chrome(root,'kingdom','왕국 도서관 · 두뇌 연습')+`<div class="v3-lib"><p class="gm-sub">연습은 전투에 영향이 없고 보상도 없어요. 결과만 기록해요.</p>
  <div class="v3-tabs" role="tablist">${TN.map(([k,n])=>`<button role="tab" data-tier="${k}" class="${tier===k?'on':''}">${n} 난이도</button>`).join('')}</div>
  <div class="v3-libgrid">${ids.map(id=>{const r=U.practice[id]||{n:0,ok:0};const impl=MG2.isImplemented?MG2.isImplemented(id):true;return `<button class="v3-libg" data-mg="${id}" ${impl?'':'disabled'}><b>${esc(MG2.nameOf(id))}</b><small>연습 ${r.n}번 · 성공 ${r.ok}번</small></button>`}).join('')}</div>
  <div class="acts"><button class="gm-btn alt" data-k="back">왕국으로</button></div></div><div class="b-mg v3-libmg" hidden></div>`;UI.wire(root)};draw();
 root.addEventListener('click',async e=>{const t=e.target.closest('[data-tier]');if(t){tier=t.dataset.tier;snd('ui.tab');draw();return}
  if(e.target.closest('[data-k="back"]')){go('kingdom');return}
  const b=e.target.closest('[data-mg]');if(!b)return;snd('ui.ok');const id=b.dataset.mg;const host=$('.v3-libmg',root);host.hidden=false;
  try{const o=MG2.prepare(id,S.age||8,tier,{hist:{}});const cf=MG2.config(id,S.age||8,tier),rules=MG2.rulesOf(id,cf,o.problem);
   const out=await BP2.MG2UI.play(host,{id,cfg:cf,problem:o.problem,rules,skill:{cat:tier,n:'연습'},status:()=>null,inert:[],manualRetry:true,firstRun:{seen:!!U.seen['mg:'+id],ver:1,mark:()=>{U.seen['mg:'+id]=1;V3.saveUi()}}});
   const res=out&&out.battle?out.battle:MG2.toBattle(out&&out.result);const r=U.practice[id]||(U.practice[id]={n:0,ok:0});r.n++;if(res==='success')r.ok++;V3.saveUi();toast(res==='success'?'성공!':'다음엔 할 수 있어요!')}
  catch(err){console.error(err);toast('이 게임을 열지 못했어요')}
  host.hidden=true;host.innerHTML='';draw()})}};

/* ---------- 왕국: (왕국 건설 결과 병합 전) 휴식·도서관 띠 ---------- */
const K0=SCREENS.kingdom.enter;
SCREENS.kingdom.enter=async function(root,arg){if(!V3.hasChar()){go('title',null,{force:true});return}V3.syncS();await K0.call(this,root,arg);
 const bar=h(`<div class="v3-kbar gm-frame thin"><button class="gm-btn sm" data-kk="rest">쉬기 (HP·MP 회복)</button><button class="gm-btn sm alt" data-kk="lib">도서관 · 두뇌 연습</button><button class="gm-btn sm alt" data-kk="shop">물약 상점</button><button class="gm-btn sm alt" data-kk="world">월드맵</button></div>`);root.appendChild(bar);
 bar.onclick=async e=>{const b=e.target.closest('[data-kk]');if(!b)return;snd('ui.ok');const k=b.dataset.kk;
  if(k==='rest'){const d=V3.read();if(d.labHunt&&!d.labHunt.done&&d.labHunt.mode==='chapter'){const v=await modal('<div style="text-align:center;display:grid;gap:.6em"><b>왕국에서 쉴까요?</b><p class="gm-sub">진행 중인 챕터는 끝나고, 다음에 처음 전투부터 다시 해요.</p><div class="acts"><button class="gm-btn alt" data-v="no">취소</button><button class="gm-btn" data-v="yes">쉬기</button></div></div>',{cap:'휴식'});if(v!=='yes')return}
   const r=await V3.kingdom();if(r&&r.ok){snd('heal');toast('HP·MP가 모두 회복됐어요');V3.syncS();go('kingdom',null,{force:true,instant:true})}else toast('쉴 수 없어요: '+V3.why(r&&r.why))}
  else if(k==='lib')go('library');else if(k==='shop')V3.shopPanel();else go('world')}};

/* 퀘스트·영웅 화면: 기존 시안 화면 위에 실제 값 맞춤 */
for(const k of ['equip','quest','craft','enhance','pet']){const E0=SCREENS[k]&&SCREENS[k].enter;if(!E0)continue;SCREENS[k].enter=async function(root,arg){if(V3.hasChar())V3.syncS();return E0.call(this,root,arg)}}
/* 옛 '모험 지도'는 월드맵으로 */
SCREENS.map.enter=async function(root,arg){go('world',arg,{force:true,instant:true})};
})(window);
