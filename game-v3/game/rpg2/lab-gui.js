/* 두뇌 RPG2 · 게임 화면 재설계 (UI-01~UI-10) — BP2.GUI
   - lab-ui.js 가 그린 화면(같은 버튼·같은 동작·같은 저장)을 한 화면 게임 프레임으로 다시 배치한다.
     상단 HUD(초상화·HP/MP/경험치·챕터·남은 몬스터·턴·골드·설정·일시정지) · 장면 · 하단 메뉴 또는 전투 스킬바.
   - 전투 계산·보상·저장은 건드리지 않는다. 버튼은 원래 버튼(같은 onclick)을 옮기거나 눌러 줄 뿐이다.
     공격 대상 터치는 전투 엔진에 원래 있던 대상 인자(battle.playerAttack 의 targetUid)를 쓴다.
   - 켜짐: 플레이 화면(#tabs)과 출시 모의(app). 끔: #gui=0, 진단(#diag), 자동 검사(#labtest, 단 #labtest&gui 면 켬).
   - 그림: lab-ui 와 같은 목록(운영 > 시험 등록 > 시험 후보)에서 고른다. 없는 그림은 이름표·빈 자리로 두고 누락 목록(BP2.GUI.missing)에 적는다. */
(function(root){
'use strict';
const BP=root.BP2=root.BP2||{};
const $=id=>document.getElementById(id);
let C=null,ON=false;const MISSING=new Map();
const G=BP.GUI={get on(){return ON},bind,after,dialog,toast,popup,closePopup,banner,missing:()=>[...MISSING.entries()].map(([k,v])=>({key:k,what:v})),hooks:{mapExtras:null,storyOf:null,kingdomView:null}};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* ---------- UI 아이콘 (화면 장식용 SVG — 캐릭터·몬스터 그림이 아님) ---------- */
const P='<svg class="g-ico" viewBox="0 0 24 24" aria-hidden="true">';
const ICO={
 coin:P+'<circle cx="12" cy="12" r="9" fill="#ffd43b" stroke="#a36a00" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#e8a400" stroke-width="1.6"/></svg>',
 gear:P+'<path fill="#ffe9a8" d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm9 4.6v-2.2l-2.3-.5a7 7 0 0 0-.7-1.7l1.3-2-1.6-1.6-2 1.3a7 7 0 0 0-1.7-.7L13.1 3h-2.2l-.5 2.3a7 7 0 0 0-1.7.7l-2-1.3-1.6 1.6 1.3 2a7 7 0 0 0-.7 1.7L3 10.9v2.2l2.3.5c.2.6.4 1.2.7 1.7l-1.3 2 1.6 1.6 2-1.3c.5.3 1.1.5 1.7.7l.5 2.3h2.2l.5-2.3c.6-.2 1.2-.4 1.7-.7l2 1.3 1.6-1.6-1.3-2c.3-.5.5-1.1.7-1.7Z"/></svg>',
 pause:P+'<rect x="6" y="5" width="4" height="14" rx="1.5" fill="#ffe9a8"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="#ffe9a8"/></svg>',
 full:P+'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="#ffe9a8" stroke-width="2.6" stroke-linecap="round"/></svg>',
 castle:P+'<path fill="#ffe9a8" stroke="#6b4a00" stroke-width="1" d="M3 21V9h3v2h2V9h3v3h2V9h3v2h2V9h3v12h-7v-4a2 2 0 0 0-4 0v4Z"/><path fill="#e2433b" d="M12 2l3 2-3 2Z"/><path stroke="#6b4a00" d="M12 2v7"/></svg>',
 map:P+'<path fill="#c3fae8" stroke="#0b7285" stroke-width="1.4" d="M3 6l5-2 8 2 5-2v14l-5 2-8-2-5 2Z"/><path stroke="#0b7285" stroke-width="1.4" d="M8 4v14M16 6v14"/><circle cx="12" cy="11" r="2" fill="#e2433b"/></svg>',
 sword:P+'<path fill="#e9ecef" stroke="#495057" stroke-width="1.2" d="M19 3l2 2-9.5 9.5-2-2Z"/><path fill="#a36a00" d="M7.5 13.5l3 3-1.5 1.5-1-1-2.5 2.5-1.5-1.5 2.5-2.5-1-1Z"/></svg>',
 person:P+'<circle cx="12" cy="7" r="4" fill="#ffd8a8" stroke="#6b4a00"/><path fill="#5c7cfa" stroke="#364fc7" d="M4 21c0-5 3.5-8 8-8s8 3 8 8Z"/></svg>',
 bag:P+'<path fill="#d9480f" stroke="#7a2700" stroke-width="1.2" d="M5 9h14l-1 12H6Z"/><path fill="none" stroke="#7a2700" stroke-width="1.6" d="M9 9V7a3 3 0 0 1 6 0v2"/><rect x="9" y="13" width="6" height="3" rx="1" fill="#ffd43b"/></svg>',
 shop:P+'<path fill="#ffe3e3" stroke="#a3271d" stroke-width="1.2" d="M4 10h16v10H4Z"/><path fill="#e2433b" d="M3 6h18l-1 4H4Z"/><rect x="10" y="14" width="4" height="6" fill="#8a5a00"/></svg>',
 scroll:P+'<path fill="#fff3bf" stroke="#8a5a00" stroke-width="1.3" d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path stroke="#8a5a00" stroke-width="1.3" d="M9 9h7M9 12h7M9 15h5"/></svg>',
 shield:P+'<path fill="#d0ebff" stroke="#1864ab" stroke-width="1.6" d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5Z"/><path fill="#74c0fc" d="M12 5v14c3-1.6 5-4.6 5-8V7Z"/></svg>',
 lock:P+'<rect x="5" y="10" width="14" height="11" rx="2" fill="#868e96" stroke="#343a40"/><path fill="none" stroke="#343a40" stroke-width="2" d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
 crown:'<svg class="g-crown" viewBox="0 0 26 22" aria-hidden="true"><path fill="#ffd43b" stroke="#8a5a00" stroke-width="1.5" d="M2 18 4 5l6 6 3-9 3 9 6-6 2 13Z"/><rect x="2" y="18" width="22" height="3" fill="#e8a400"/></svg>',
 star:P+'<path fill="#ffd43b" stroke="#8a5a00" d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8Z"/></svg>',
 hunt:P+'<path fill="#2b8a3e" d="M4 20l6-10 4 6 2-3 4 7Z"/><circle cx="17" cy="6" r="3" fill="#ffd43b"/></svg>'};
/* 스킬 분류 문장(그림이 없을 때 슬롯 안 표시) */
const CAT_GLYPH={sub:'<svg viewBox="0 0 48 48"><path d="M8 40 38 10" stroke="#b2f2bb" stroke-width="6" stroke-linecap="round"/><path d="M30 8l10 0 0 10" fill="none" stroke="#b2f2bb" stroke-width="5" stroke-linecap="round"/></svg>',
 main:'<svg viewBox="0 0 48 48"><path d="M8 38 38 8M8 8l30 30" stroke="#a5d8ff" stroke-width="6" stroke-linecap="round"/></svg>',
 power:'<svg viewBox="0 0 48 48"><path d="M24 4c6 10 14 14 14 26a14 14 0 0 1-28 0c0-6 3-10 6-13 0 6 3 8 5 8-2-8 0-15 3-21Z" fill="#ffa94d" stroke="#d9480f" stroke-width="2"/></svg>',
 ult:'<svg viewBox="0 0 48 48"><path d="M24 3l5 14h15l-12 9 5 15-13-9-13 9 5-15L4 17h15Z" fill="#fcc2d7" stroke="#c2255c" stroke-width="2"/></svg>',
 super:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" fill="#ffd43b" stroke="#e8590c" stroke-width="3"/><path d="M26 8 14 27h9l-2 13 13-20h-9Z" fill="#fff" stroke="#e8590c" stroke-width="2"/></svg>',
 fx:'<svg viewBox="0 0 48 48"><path d="M24 6v36M6 24h36M11 11l26 26M37 11 11 37" stroke="#eebefa" stroke-width="4" stroke-linecap="round"/></svg>'};
const CAT_N={sub:'보조',main:'주',power:'강화',ult:'필살기'};
/* ---------- 그림 고르기 (lab-ui 와 같은 목록) ---------- */
/* 시험 그래픽(#gfx)이 켜져 있으면 런타임 전용 그림(전직 외형 job.* 등)도 목록에서 직접 찾음 */
function gfxUrl(k){const M=root.BP_GFX_MANIFEST;if(!root.BP_GFX_ON||!M||!M.assets||!M.assets[k])return null;const s=document.querySelector('script[src*="gfx-manifest.js"]');const base=s?s.src.replace(/[^/]*$/,''):'';return base+'art/'+M.assets[k].f+'?v='+String(M.assets[k].sha||'').slice(0,8)}
function pick(keys,what){let p=C.SC.pick(C.ART,keys);if(!p)for(const k of keys||[]){const u=gfxUrl(k);if(u){p={key:k,url:u};break}}if(!p&&what&&keys&&keys.length)MISSING.set(keys[0],what);return p}
/* 전직한 캐릭터는 전직 외형(job.<직업>.<단계>)을 먼저 (없으면 기본 직업 그림) */
function heroArt(d){const t=d&&d.job&&d.job.src==='v12'&&Array.isArray(d.job.path)?d.job.path.length:0;return t>0?['job.'+d.cls+'.'+Math.min(5,t)].concat(C.SC.heroKeys(d.cls)):C.SC.heroKeys(d.cls)}
function img(keys,what,cls,alt){const p=pick(keys,what);return p?`<img class="${cls||''}" src="${esc(p.url)}" alt="${esc(alt||'')}" draggable="false">`:''}
document.addEventListener('error',e=>{const t=e.target;if(t&&t.tagName==='IMG'&&t.closest&&t.closest('body.game')&&!t.classList.contains('art')){t.remove()}},true);
/* ---------- 켜기 ---------- */
function bind(ctx){C=ctx;const h=String(location.hash||'');const off=/(^|[#&])gui=0(?=$|&)/.test(h),lt=/(^|[#&])labtest\b/.test(h),want=/(^|[#&])gui(=1)?(?=$|&)/.test(h);
 ON=!ctx.DIAG&&!!ctx.TABS_ON&&!off&&(!lt||want);if(!ON)return false;
 document.body.classList.add('game');build();artHint(lt);return true}
/* 시험판: 캐릭터·몬스터 그림(lab/gfx, 승인 전이라 zip 밖)이 연결되지 않았으면 한 번 알려 줌. 출시 모의·자동 검사에서는 안 띄움 */
function artHint(lt){try{if(lt||(window.BP_REL&&window.BP_REL.release&&!window.BP_TRIAL_ART))return;const msg=!window.BP_GFX_ON?'캐릭터 그림이 꺼져 있어요. 주소 끝에 &gfx 를 붙이거나 start-rc.bat 으로 열어 주세요':!window.BP_GFX_MANIFEST?'캐릭터 그림 파일이 없어요. 압축 푼 폴더의 get-art.bat 을 실행한 뒤 다시 열어 주세요':'';if(msg)setTimeout(()=>toast(msg,9000),1200)}catch(e){}}
function build(){
 const top=document.createElement('div');top.id='g-top';top.innerHTML='<div class="g-me" id="g-me"></div><div class="g-mid" id="g-mid"></div><div class="g-res" id="g-res"></div>';document.body.appendChild(top);
 const dock=document.createElement('nav');dock.id='g-dock';dock.setAttribute('aria-label','게임 메뉴');document.body.appendChild(dock);
 const t=document.createElement('div');t.id='g-toast';t.setAttribute('role','status');document.body.appendChild(t);
 /* 회전·크기 바뀜: 상태는 그대로, 배치만 다시 (render 다시 부르지 않음) */
 let rz=0;root.addEventListener('resize',()=>{cancelAnimationFrame(rz);rz=requestAnimationFrame(layoutBattle)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){const v=document.querySelector('.g-veil');if(v){closePopup();e.preventDefault()}}});
 document.addEventListener('fullscreenchange',()=>after(C.read()))}
const DOCK=[['kingdom','castle','왕국'],['adv','map','모험'],['battle','hunt','사냥터'],['me','person','캐릭터'],['bag','bag','가방'],['shop','shop','상점'],['job','scroll','스킬·전직']];
const v2on=d=>!!(d&&d.cls&&C.B.LAB_V2_MODE&&d.labV2===true&&C.SC.TABS_V2);
/* v2 왕국은 1초마다 스스로 다시 그릴 수 있음: 지도 그림이 사라졌으면 다시 얹기 */
setInterval(()=>{try{if(!ON||!C||C.UI.busy||document.body.dataset.scr!=='kingdom')return;const el=$('kingdom');if(el&&el.firstChild&&!el.querySelector('.g-town'))kingdom(C.read())}catch(e){}},500);
const docks=d=>v2on(d)?DOCK.slice(0,2).concat([['quest','star','이야기']],DOCK.slice(2)):DOCK;
/* ---------- 매 화면 그린 뒤 ---------- */
function after(d){if(!ON||!C)return;try{
 const scr=C.SC.screenFor(d,C.UI.scr);const shown=C.UI.busy&&scr!=='start'?'battle':scr;document.body.dataset.scr=shown;const lv0=d&&d.labBattle&&!d.labBattle.end;document.body.classList.toggle('g-live',!!lv0||(C.UI.busy&&shown==='battle'));
 document.body.classList.toggle('g-busy',!!C.UI.busy);hud(d,shown);dock(d,shown);questFx(d);minimap(d,shown);
 if(shown==='start')start(d);else{const sc=$('s-char');if(sc)sc.classList.remove('g-startsec')}
 if(shown==='battle')battle(d);else if(shown==='adv')map(d);else if(shown==='kingdom')kingdom(d);else if(shown==='me')me(d);else if(shown==='bag')bag(d);else if(shown==='job')job(d);else if(shown==='shop')shop(d);
 }catch(e){(G.errors=G.errors||[]).push(String(e&&e.stack||e));if(root.console)console.error('[GUI]',e)}}
/* ---------- UI-02 상단 HUD ---------- */
function hud(d,scr){const me=$('g-me'),mid=$('g-mid'),res=$('g-res');if(!d||!d.cls){me.innerHTML='';mid.innerHTML='';/* 캐릭터가 없을 때도 설정(백업에서 복원·기록 지우기)은 열 수 있어야 함 */res.innerHTML=`<button class="g-ib" id="g-set" aria-label="설정">${ICO.gear}</button>`;$('g-set').onclick=settings;return}
 const B=C.B,ST=B.STORE,GR=B.GROWTH,cfg=C.LAB.cfg();const v=C.LAB.battleView(C.L);const live=v&&v.B&&!v.rec.end;
 const lv=GR.levelOf(d),xp=GR.expProgress?GR.expProgress(d.exp,d.lv):{pct:0};
 const hp=live?v.B.player.hp:d.hp|0,mh=live?v.B.player.maxHp:ST.maxHp(d),mm=live?v.B.player.maxMp:ST.maxMp(d,cfg),mp=live?v.B.player.mp:d.mp;
 const face=img(heroArt(d),'초상화 '+d.cls,'','');const job=d.job&&d.job.src==='v12'&&C.L.jobs?((C.L.jobs.tree.find(n=>n.id===(d.job.path||[]).slice(-1)[0])||{}).name):null;
 const bar=(k,c,m,t)=>{const p=m>0?Math.max(0,Math.min(100,Math.round(c/m*100))):0;return `<div class="g-bar ${k}" role="meter" aria-label="${t}" aria-valuenow="${c|0}" aria-valuemax="${m|0}"><i style="width:${p}%"></i><span>${t} ${c|0}/${m|0}</span></div>`};
 me.innerHTML=`<div class="g-face">${face||`<span class="g-noart">${esc(B.DATA.CLASSES[d.cls].n)}</span>`}<span class="g-lv">Lv${lv}</span></div><div class="g-stat"><span class="g-nm">${esc(job||B.DATA.CLASSES[d.cls].n)}</span>${bar('hp',hp,mh,'HP')}${mm!=null?bar('mp',mp==null?mm:mp,mm,'MP'):''}<div class="g-bar xp" aria-label="경험치"><i style="width:${Math.round((xp.pct||0)*100)}%"></i></div></div>`;
 /* 중앙: 전투면 챕터·회차·남은 몬스터·턴, 아니면 화면 이름 */
 if(scr==='battle'&&v&&v.B){const h=d.labHunt||{},Bt=v.B,alive=Bt.mons.filter(m=>!m.dead).length;const where=h.mode==='chapter'?`챕터 ${h.ch}`:regName(d)||'사냥';
  const ph=v.rec.end?(v.rec.end==='win'?['승리!','']:['패배','mon']):C.UI.busy?['미니게임·방어 중','wait']:Bt.phase==='player'?['내 차례','']:Bt.phase==='monster'?['몬스터 차례 — 방어!','mon']:[Bt.phase,'wait'];
  const tot=(h.encounters||[]).length;mid.innerHTML=`<b>${esc(where)}${tot?` · 전투 ${Math.min(tot,Math.max(1,(v.rec.stage|0)+1))}/${tot}`:''}</b><small>남은 몬스터 ${alive}/${Bt.mons.length} · ${Bt.turn|0}턴 <span class="g-turn ${ph[1]}">${esc(ph[0])}</span></small>`}
 else mid.innerHTML=`<b>${esc((docks(d).find(x=>x[0]===scr)||[0,0,''])[2]||'')}</b>`;
 res.innerHTML=`<span class="g-gold" aria-label="골드">${ICO.coin}${(d.gold|0).toLocaleString()}</span>${document.fullscreenEnabled?`<button class="g-ib" id="g-fs" aria-label="전체 화면">${ICO.full}</button>`:''}${scr==='battle'&&live?`<button class="g-ib" id="g-pause" aria-label="일시정지">${ICO.pause}</button>`:''}<button class="g-ib" id="g-set" aria-label="설정">${ICO.gear}</button>`;
 const fs=$('g-fs');if(fs)fs.onclick=fullscreen;$('g-set').onclick=settings;const pz=$('g-pause');if(pz)pz.onclick=pause}
function regName(d){const M=C.L.master;if(!M)return '';const v=C.LAB.battleView(C.L);let rid=null;if(v&&v.B&&v.B.mons[0]){const m=C.B.DATA.MONSTERS[v.B.mons[0].id];rid=m&&m.region}if(!rid&&d.labPick)rid=d.labPick.region;const r=(M.regions||[]).find(x=>x.id===rid);return r?r.name:''}
function dock(d,scr){const el=$('g-dock');if(!d||!d.cls){el.innerHTML='';return}const lock=!!(d.labBattle&&!d.labBattle.end);
 el.innerHTML=docks(d).map(([id,ic,n])=>`<button data-g="${id}" class="${id===scr?'on':''}" ${lock&&id!=='battle'?'disabled':''}>${ICO[ic]}<span>${esc(n)}</span></button>`).join('');
 el.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{closePopup();C.go(b.dataset.g)})}
/* ---------- 설정·일시정지·전체 화면 ---------- */
function fullscreen(){const de=document.documentElement;if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return}
 const p=de.requestFullscreen?de.requestFullscreen({navigationUI:'hide'}):null;if(p&&p.then)p.then(()=>{try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(e){}}).catch(()=>toast('이 기기에서는 전체 화면을 쓸 수 없어요'))}
function settings(){const v=C.viewOpts();const hdr=document.querySelector('body>header');
 const w=popup('설정',`<div class="g-menu-list">
  <button data-view="rm" aria-pressed="${v.rm}">동작 줄이기: ${v.rm?'켬':'끔'}</button>
  <button data-view="low" aria-pressed="${v.low}">저사양 화면: ${v.low?'켬':'끔'}</button>
  ${document.fullscreenEnabled?`<button id="g-fs2">${ICO.full} 전체 화면 ${document.fullscreenElement?'끝내기':'켜기'}</button>`:''}
  ${C.TUT_ON?'<button data-tipreset="1">도움말 다시 보기</button>':''}
  ${$('gfx-snd-tg')?'<button id="g-snd">소리 설정 (효과음·배경음)</button>':''}
  <button id="g-log">게임 기록 보기</button>
  <div id="g-hdr" class="g-acts" style="justify-content:flex-start"></div></div>`,{onClose:()=>{/* 옮겨 온 머리줄 버튼은 창을 닫을 때 제자리로 돌려놓음 (창과 함께 지워지지 않게) */if(hdr)w.querySelectorAll('#g-hdr button').forEach(b=>hdr.appendChild(b))}});
 /* 헤더의 백업·기록 지우기 버튼은 원래 버튼(같은 동작)을 이 창으로 옮겨 보여 줌 */
 if(hdr){const box=w.querySelector('#g-hdr');hdr.querySelectorAll('button').forEach(b=>box.appendChild(b))}
 w.querySelectorAll('[data-view],[data-tipreset]').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>{closePopup();settings()},0)));
 const f2=w.querySelector('#g-fs2');if(f2)f2.onclick=()=>{closePopup();fullscreen()};
 const sd=w.querySelector('#g-snd');if(sd)sd.onclick=()=>{closePopup();const b=$('gfx-snd-tg');if(b)b.click()};
 w.querySelector('#g-log').onclick=()=>{const lg=$('log');popup('게임 기록',`<div style="font-size:13px;max-height:50dvh;overflow:auto">${lg?lg.innerHTML||'기록이 없어요.':''}</div>`)}}
function pause(){document.body.classList.add('g-paused');const w=popup('',`<div class="g-pause"><b>일시정지</b><p style="color:var(--g-ink)">전투는 그대로 멈춰 있어요. 계속하기를 누르면 이어서 해요.</p><div class="g-acts" style="justify-content:center"><button class="pri" id="g-resume">계속하기</button><button id="g-pset">설정</button></div></div>`,{onClose:()=>document.body.classList.remove('g-paused')});
 w.querySelector('#g-resume').onclick=closePopup;w.querySelector('#g-pset').onclick=()=>{closePopup();settings()}}
/* ---------- 팝업 · 알림 · 띠 (UI-10 공통) ---------- */
let POP=null;
function popup(title,html,o){closePopup();o=o||{};const veil=document.createElement('div');veil.className='g-veil';veil.innerHTML=`<div class="g-win" role="dialog" aria-modal="true" aria-label="${esc(title||'창')}">${title?`<h3>${esc(title)}</h3>`:''}<button class="g-x" aria-label="닫기">✕</button>${html}</div>`;
 document.body.appendChild(veil);POP={veil,onClose:o.onClose};veil.addEventListener('click',e=>{if(e.target===veil)closePopup()});veil.querySelector('.g-x').onclick=closePopup;return veil.querySelector('.g-win')}
function closePopup(){if(!POP)return;const p=POP;POP=null;p.veil.remove();if(p.onClose)p.onClose()}
function toast(t,ms){const box=$('g-toast');if(!box)return;const x=document.createElement('div');x.textContent=t;box.appendChild(x);setTimeout(()=>x.remove(),ms||2700)}
function banner(t,kind){const b=document.createElement('div');b.className='g-banner '+(kind||'');b.innerHTML=`<b>${esc(t)}</b>`;document.body.appendChild(b);setTimeout(()=>b.remove(),2000)}
/* ---------- UI-08 대화 장면 (공통): {bg:[그림 키], lines:[{who, face:[그림 키], side:'l'|'r', text}], choices:[{t, v}]} → 고른 값 ---------- */
function dialog(o){return new Promise(res=>{const el=document.createElement('div');el.className='g-dlg';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
 const bg=o.bg&&pick(o.bg,'대화 배경');el.style.backgroundImage=bg?`url("${bg.url}")`:'linear-gradient(#3a2c63,#1e1633)';
 const lines=o.lines||[];let i=0;
 const show=()=>{const L=lines[i]||{};const face=L.face?pick(L.face,'NPC '+(L.who||'')):null;
  el.innerHTML=`<button class="g-skip" aria-label="대화 넘기기">넘기기</button>${face?`<img class="g-who-art ${L.side==='r'?'r':'l'}" src="${esc(face.url)}" alt="">`:''}<div class="g-box">${L.who?`<span class="g-name">${esc(L.who)}</span>`:''}<div class="g-say">${esc(L.text||'')}</div><div class="g-ch"></div></div>`;
  const ch=el.querySelector('.g-ch');const last=i>=lines.length-1;
  if(last&&o.choices&&o.choices.length)o.choices.forEach((c,k)=>{const b=document.createElement('button');b.className=k===0?'pri':'';b.textContent=c.t;b.onclick=()=>done(c.v);ch.appendChild(b)});
  else{const b=document.createElement('button');b.className='pri g-next';b.textContent=last?(o.end||'시작하기'):'다음';b.onclick=()=>{if(last)done(true);else{i++;show()}};ch.appendChild(b);setTimeout(()=>b.focus(),30)}
  el.querySelector('.g-skip').onclick=()=>done(o.choices&&o.choices.length?o.choices[0].v:true)};
 const done=v=>{el.remove();res(v)};document.body.appendChild(el);show()})}
/* ---------- 시작: 캐릭터 선택 ---------- */
function start(d){const sc=$('s-char');if(!sc)return;sc.classList.add('g-startsec');const el=$('char');
 if(!el.querySelector('.g-title'))el.insertAdjacentHTML('afterbegin','<div class="g-title"><b>Brain Park RPG</b><small>함께 모험할 영웅을 골라요</small></div>');
 el.querySelectorAll('button.clscard').forEach(b=>{const c=b.dataset.c,ce=b.querySelector('.ce');const im=img(C.SC.heroKeys(c),'직업 '+c,'','');if(ce&&im)ce.innerHTML=im})}
/* ---------- UI-02·03 전투 ---------- */
/* 다수 몬스터 배치: 앞줄(주인공 쪽)·뒷줄, 줄마다 위아래로 나눔. [앞줄 수, 뒷줄 수] — 5마리까지 */
const ROWS={1:[1,0],2:[1,1],3:[1,2],4:[2,2],5:[2,3]};
let lastBid=null,bossShown=null;
function battle(d){const sec=$('s-battle'),el=$('battle');if(!el||!d||!d.cls)return;const v=C.LAB.battleView(C.L);const live=!!(v&&v.B&&!v.rec.end);
 let st=el.querySelector('.stage');if(!st){st=document.createElement('div');st.className='stage g-empty';st.innerHTML=`<div class="st-hero">${C.art(v&&v.rec&&v.rec.pilot?['npc.kael.'+v.rec.pilot.cls].concat(C.SC.heroKeys(v.rec.pilot.cls)):C.SC.heroKeys(d.cls),'','hero big')}</div><div class="st-mons"></div>`;el.prepend(st)}
 el.classList.toggle('g-idle',!v||!v.B||!st.querySelector('.st-mon'));
 /* 배경: 지역 그림 (없으면 그린 하늘·들판) */
 const rn=regName(d);const boss=!!st.querySelector('.st-mon.boss');const bg=pick(C.SC.bgKeys(rn,boss),'배경 '+(rn||'기본'))||pick(['bg.forest'],null);
 if(bg&&!st.style.backgroundImage.includes(bg.url))st.style.backgroundImage=`url("${bg.url}")`;st.classList.toggle('g-noart-bg',!bg);
 layoutBattle();
 /* 대상: 화면에서 고른 몬스터(살아 있을 때) → 없으면 엔진 기본 대상 */
 if(live){const alive=new Set(v.B.mons.filter(m=>!m.dead).map(m=>m.uid));if(!alive.has(C.UI.tgt))C.UI.tgt=null;const tgt=C.UI.tgt||v.B.target;
  st.querySelectorAll('.st-mon').forEach(m=>{const uid=m.dataset.uid,mm=v.B.mons.find(x=>x.uid===uid);if(mm&&!m.querySelector('.g-hpn'))m.querySelector('.st-hp').insertAdjacentHTML('afterend',`<span class="g-hpn">${Math.max(0,mm.hp)}/${mm.maxHp}</span>`);
   if(!m.querySelector('.g-tgt-mark'))m.insertAdjacentHTML('afterbegin','<span class="g-tgt-mark" aria-hidden="true"></span>');m.classList.toggle('g-tgt',uid===tgt&&alive.has(uid)&&v.B.phase==='player');
   m.setAttribute('role','button');m.setAttribute('aria-label',(mm?mm.n:'몬스터')+' 공격 대상으로 고르기');m.tabIndex=alive.has(uid)?0:-1;
   m.onclick=e=>{e.stopPropagation();if(!alive.has(uid)||C.UI.busy||v.B.phase!=='player')return;C.UI.tgt=uid;st.querySelectorAll('.st-mon').forEach(x=>x.classList.toggle('g-tgt',x===m));toast((mm?mm.n:'몬스터')+' 조준!')}})}
 /* 보스 등장 연출 (시험 그래픽 연출이 켜져 있으면 그쪽이 함) */
 if(live&&v.rec.bid!==lastBid){lastBid=v.rec.bid;C.UI.tgt=v.rec.preTarget||null;   /* CH6 정찰대 선구출: 스니가르가 처음부터 선택 대상 */const bm=v.B.mons.find(m=>{const dm=C.B.DATA.MONSTERS[m.id]||{};return dm.boss||/보스|군단장/.test(dm.rank||'')});
  if(bm&&bossShown!==v.rec.bid&&!(root.__gfx&&root.__gfx.state==='running')){bossShown=v.rec.bid;banner('보스 등장! '+bm.n);st.classList.add('g-bossin');setTimeout(()=>st.classList.remove('g-bossin'),1600)}}
 /* 안내 말풍선 */
 const tips=[...el.querySelectorAll(':scope>.tip')];if(tips.length){const hb=document.createElement('div');hb.className='g-hints';tips.slice(0,1).forEach(t=>hb.appendChild(t));tips.slice(1).forEach(t=>t.remove());el.appendChild(hb)}
 rewardSnap(d,v);if(live)skillbar(d,v,el);else card(d,v,el)}
function layoutBattle(){const st=document.querySelector('body.game #battle .stage');if(!st)return;const zone=st.querySelector('.st-mons');const ms=[...st.querySelectorAll('.st-mon')];if(!zone||!ms.length)return;
 const n=Math.min(5,ms.length),R=ROWS[n]||ROWS[5],Hz=zone.clientHeight,Wz=zone.clientWidth;const port=innerHeight>innerWidth;
 const U=Math.min((Hz+60)*(port?.5:.62),innerWidth*(port?.3:.17));const LBL=36;   // 이름표·체력 막대 높이
 /* 같은 줄에 여럿이면 지그재그(좌우로 엇갈림)로 세워 위아래가 조금 겹쳐도 서로 가리지 않게. 크기는 모두 같게(등급 배율만 다름) */
 const OV={1:1,2:1.3,3:1.6};const cellOf=k=>Hz/Math.max(1,k)*(OV[k]||1)-LBL;const base=n===1?Math.min(Hz-LBL,U*1.6):Math.min(U,...R.filter(Boolean).map(cellOf),Wz*(R[1]?.42:.9));
 ms.forEach((m,i)=>{const front=i<R[0],k=front?R[0]:R[1],j=front?i:i-R[0];const z=Math.max(1,+(m.style.getPropertyValue('--z')||1));
  const sz=n===1?Math.min(base,U*Math.min(z,1.6),Wz*.9):Math.min(base*Math.min(z,1.2),cellOf(k)*1.05);
  const col=n===1?.5:front?(R[1]?.26:.5):.74;const zig=k>1?(j%2?.11:-.05)*(front?.7:1):0;const h=Math.min(1,(sz+LBL)/Math.max(1,Hz));const gy=k===1?(front&&R[1]?.92:Math.max(h,.86)):h+j*(1-h)/(k-1);   // 맨 위 몬스터의 이름표가 장면 위로 나가지 않게
  const half=Math.min(.5,(sz/2+4)/Math.max(1,Wz));m.style.setProperty('--gx',Math.max(half,Math.min(1-half,col+zig)).toFixed(3));/* 좌우 끝에서 잘리지 않게 */m.style.setProperty('--gy',Math.min(1,gy).toFixed(3));m.style.setProperty('--gz',String((front?10:0)+j));m.style.setProperty('--szp',Math.max(44,Math.round(sz))+'px')})}
function slotHtml(icon,name,cat,mp,why,extra){return `<span class="g-sic">${icon}</span><span class="g-snm">${esc(name)}</span>${cat?`<span class="g-scat">${esc(cat)}</span>`:''}${mp!=null?`<span class="g-smp">MP ${mp}</span>`:''}${why?`<span class="g-swhy">${esc(why)}</span>`:''}${extra||''}`}
const USE_WHY={mp:'MP 부족','no-mp':'MP 부족',cooldown:'대기 중',sealed:'봉인',locked:'잠김',phase:'',hp:'HP 부족'};
function skillbar(d,v,el){const B=C.B,D=B.DATA,Bt=v.B;const bar=document.createElement('div');bar.className='g-skillbar';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','스킬');
 const cfg=C.LAB.cfg();const def=$('defgo');
 if(def){def.classList.add('g-def','g-btn');def.innerHTML=`${ICO.shield} 방어하기`;bar.appendChild(def);const al=$('allygo');if(al){al.classList.add('g-btn');bar.appendChild(al)}}   /* 2026-12-15 CH24 동료 신호 */
 else if(Bt.phase==='player'||C.UI.busy){
  el.querySelectorAll('button[data-use]').forEach(b=>{const id=b.dataset.use,k=D.SKILL[id]||{};const u=Bt.canUse(id)||{};const mp=cfg.skillMp&&cfg.skillMp[k.cat];
   const ic=img(C.SC.fxKeys(d.cls,k.cat),'스킬 아이콘 '+d.cls+'.'+k.cat,'','')||CAT_GLYPH[k.cat]||CAT_GLYPH.sub;
   const why=!u.ok&&!C.UI.busy?(USE_WHY[u.why]!=null?USE_WHY[u.why]:'쓸 수 없음'):'';
   b.className='g-slot c-'+(k.cat||'sub');b.innerHTML=slotHtml(ic,k.n||id,CAT_N[k.cat]||'',mp!=null&&Bt.manaOn?mp:null,why);b.setAttribute('aria-label',`${k.n||id} ${CAT_N[k.cat]||''}${mp!=null&&Bt.manaOn?' MP '+mp:''}${why?' '+why:''}`);bar.appendChild(b)});
  el.querySelectorAll('button.fx3b,button[data-fx]').forEach(b=>{const t=(b.textContent||'').replace(/\s+/g,' ').trim();b.className='g-slot g-fx';b.innerHTML=slotHtml(CAT_GLYPH.fx,t.split(' ').slice(1,3).join(' ')||t,'특수',null,b.disabled?(/대기|다시 쓰려면/.test(t)?'대기 중':/켜짐|지속/.test(t)?'켜짐':''):'');bar.appendChild(b)});
  const sup=$('sup');if(sup){const g=d.sg&&typeof d.sg.g==='number'?d.sg.g:0;const ready=!sup.disabled;const sid=C.LAB.superId(d.cls);const sk=D.SKILL[sid]||{};
   sup.className='g-slot g-super'+(g>=100?' ready':'');sup.style.setProperty('--p',Math.min(100,g)+'%');sup.innerHTML=slotHtml(img(C.SC.fxKeys(d.cls,'ult'),null,'','')||CAT_GLYPH.super,sk.n&&!/^v12:/.test(sk.n)?sk.n:'초필살기','초필살',null,ready||C.UI.busy?'':`게이지 ${g}/100`,'<span class="g-ring"></span>');sup.setAttribute('aria-label',`초필살기 게이지 ${g}/100`);bar.appendChild(sup)}}
 if(!bar.children.length)bar.innerHTML=`<span class="g-wait">${C.UI.busy?'미니게임 진행 중…':'잠시만요…'}</span>`;
 el.appendChild(bar)}
/* 챕터 완료 연출 (저장된 챕터 진행만 읽음) */
let doneSeen=null;function questFx(d){const cv=d&&d.cls&&C.L.master?C.LAB.chapterView(C.L):null;if(!cv)return;const now=new Set(cv.list.filter(c=>c.state==='done').map(c=>c.ch));
 if(doneSeen){const nw=[...now].filter(ch=>!doneSeen.has(ch));if(nw.length===1){banner(`챕터 ${nw[0]} 완료!`,'gold');const nx=cv.list.find(c=>c.ch===cv.next);if(nx)setTimeout(()=>toast(`챕터 ${nx.ch} 이(가) 열렸어요!`),900)}}doneSeen=now}
/* 보상 획득창: 전투 시작 때와 끝난 뒤 저장 값의 차이(골드·경험치·상자)만 보여 줌 (계산·지급은 기존 그대로) */
let RW=null;function rewardSnap(d,v){if(v&&v.B&&!v.rec.end&&(!RW||RW.bid!==v.rec.bid))RW={bid:v.rec.bid,gold:d.gold|0,exp:d.exp|0,lv:C.B.GROWTH.levelOf(d),drops:(d.drops||[]).length}}
function rewardHtml(d,v){if(!RW||!v||!v.rec||RW.bid!==v.rec.bid||!v.rec.end)return '';const g=(d.gold|0)-RW.gold,x=(d.exp|0)-RW.exp,b=(d.drops||[]).length-RW.drops,lv=C.B.GROWTH.levelOf(d)-RW.lv;
 const it=[g>0?`<span>${ICO.coin} 골드 +${g}</span>`:'',x>0?`<span>${ICO.star} 경험치 +${x}</span>`:'',b>0?`<span>${ICO.bag} 장비 상자 ${b}개</span>`:'',lv>0?`<span>레벨 업! Lv${C.B.GROWTH.levelOf(d)}</span>`:''].filter(Boolean);
 return it.length?`<div class="g-reward" role="status"><b>획득한 보상</b><div>${it.join('')}</div></div>`:''}
/* 결과·출전 준비: 장면 위 카드로 (원래 버튼·선택 그대로 옮김) */
function card(d,v,el){const st=el.querySelector('.stage');const box=document.createElement('div');box.className='g-card';
 [...el.children].forEach(ch=>{if(ch!==st&&!ch.classList.contains('g-hints'))box.appendChild(ch)});
 if(!v||!v.rec||!v.rec.end)box.insertAdjacentHTML('afterbegin',`<h3 style="margin:0 0 6px">출전 준비</h3>`);else{const res=box.querySelector('.result');const rw=rewardHtml(d,v);if(rw)(res||box.firstChild).insertAdjacentHTML(res?'afterend':'beforebegin',rw)}
 el.appendChild(box)}
/* ---------- 미니맵 (에레시아 세계 지도를 줄인 것 + 지금 있는 곳) ---------- */
function curRegion(d){const M=C.L.master;if(!M)return -1;const regs=(M.regions||[]).slice(0,6);const v=C.LAB.battleView(C.L);let rid=null;
 if(v&&v.B&&!v.rec.end&&v.B.mons[0]){const m=C.B.DATA.MONSTERS[v.B.mons[0].id];rid=m&&m.region}
 if(!rid){const cv=C.LAB.chapterView(C.L);const ch=cv&&((cv.cur&&cv.cur.ch)||cv.next);if(ch)rid=chapterRegion(ch)}if(!rid&&d.labPick)rid=d.labPick.region;
 const k=regs.findIndex(r=>r.id===rid);return k}
function minimap(d,scr){let mm=$('g-mini');const show=ATLAS.ok&&d&&d.cls&&(scr==='battle'||scr==='kingdom')&&C.L.master;document.body.classList.toggle('g-hasmini',!!show);if(!show){if(mm)mm.remove();return}
 if(!mm){mm=document.createElement('button');mm.id='g-mini';mm.setAttribute('aria-label','미니맵: 모험 지도 열기');document.body.appendChild(mm);mm.onclick=()=>{if(C.UI.busy)return;closePopup();C.go('adv')}}
 const k=curRegion(d);const p=k>=0&&ATLAS_POS[k]?ATLAS_POS[k]:ATLAS_HOME;const regs=(C.L.master.regions||[]).slice(0,6);const nm=k>=0&&regs[k]?regs[k].name:'아르테온 왕국';
 const Z=2.6;mm.style.backgroundImage=`url('${ATLAS.mini}')`;mm.style.backgroundSize=`${Z*100}% ${Z*100}%`;
 const bx=Math.max(0,Math.min(100,(p[0]*Z-.5)/(Z-1)*100)),by=Math.max(0,Math.min(100,(p[1]*Z-.5)/(Z-1)*100));mm.style.backgroundPosition=`${bx}% ${by}%`;
 const mx=50+(p[0]*Z-(bx/100*(Z-1)+.5))*100,my=50+(p[1]*Z-(by/100*(Z-1)+.5))*100;
 const home=ATLAS_HOME,hx=50+(home[0]*Z-(bx/100*(Z-1)+.5))*100,hy=50+(home[1]*Z-(by/100*(Z-1)+.5))*100;
 mm.innerHTML=`${hx>=0&&hx<=100&&hy>=0&&hy<=100?`<i class="g-mhome" style="left:${hx}%;top:${hy}%"></i>`:''}<i class="g-mdot" style="left:${mx}%;top:${my}%"></i><span>${esc(nm)}</span>`;
 mm.classList.toggle('battle',scr==='battle')}
/* ---------- UI-05 모험 지도 ---------- */
let MAPW=2000,MAPH=1100;
const REG_POS=[[330,760],[720,470],[1060,770],[1330,330],[1600,720],[1800,300]];
/* 에레시아 세계 지도 (사용자 제공 그림, lab/art/eresia-world.webp — 저장소에는 넣지 않음). 있으면 이 지도 위에 EP1 지역·챕터를 얹음.
   지역 자리(그림 너비·높이 비율): 시작 마을(노벨 지역) → 엘도리아 쪽 → 카엘리스 → 벤디아 → 모르그레이브 → 드라칸. 임시 배치라 ATLAS_POS 만 고치면 옮겨짐 */
const ATLAS={url:null,mini:null,ok:false,w:2000,h:1500};
const ATLAS_POS=[[.505,.445],[.522,.515],[.622,.505],[.708,.585],[.655,.372],[.862,.520]],ATLAS_HOME=[.398,.352];
(function(){try{const s=document.currentScript&&document.currentScript.src;if(!s)return;const base=s.replace(/rpg2\/[^/]*$/,'lab/art/');
 /* 출시 묶음(BP_REL.release, 이 파일 뒤에 정해짐)에는 lab/art 가 없음: 문서를 다 읽은 뒤 확인하고, 그때는 그림 없이 기본 지도 */
 const go=()=>{try{if(window.BP_REL&&window.BP_REL.release&&!window.BP_TRIAL_ART)return;const im=new Image();im.onload=()=>{ATLAS.ok=true;ATLAS.url=base+'eresia-world.webp';ATLAS.mini=base+'eresia-world-mini.webp';try{if(ON&&C)after(C.read())}catch(e){}};im.src=base+'eresia-world.webp'}catch(e){}};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go,{once:true});else go()}catch(e){}})();
let mapZoom=null,mapSeen=null;
function chapterRegion(ch){const M=C.L.master,D=C.B.DATA;const c=M&&(M.chapters||[]).find(x=>x.ch===ch);const id=c&&c.monsters&&c.monsters.flat().map(x=>x.id)[0];const m=id&&D.MONSTERS[id];return m?m.region:null}
function map(d){const el=$('adv');if(!el||!d||!d.cls)return;const M=C.L.master;const cv=C.LAB.chapterView(C.L);
 const src=document.createElement('div');src.className='g-src';[...el.childNodes].forEach(n=>src.appendChild(n));el.appendChild(src);
 if(!M||!cv){el.insertAdjacentHTML('beforeend',`<div class="g-mapgoal"><b>모험 지도</b><br>지도 자료(EP1)가 아직 없어요. 사냥터에서 사냥할 수 있어요.<br><button class="pri" data-gclick="#adv-hunt">사냥터로</button></div>`);bindClicks(el,src);return}
 const AT=ATLAS.ok;MAPW=AT?ATLAS.w:2000;MAPH=AT?ATLAS.h:1100;const RP=k=>AT?(ATLAS_POS[k]?[ATLAS_POS[k][0]*MAPW,ATLAS_POS[k][1]*MAPH]:[MAPW*.5,MAPH*.5]):(REG_POS[k]||[300+k*280,550]);const HOME=AT?[ATLAS_HOME[0]*MAPW,ATLAS_HOME[1]*MAPH]:[150,560];
 const regs=(M.regions||[]).slice(0,6),unl=C.B.LAB_MASTER&&C.B.LAB_MASTER.unlocked?new Set(C.B.LAB_MASTER.unlocked(M,d.kills)):null;
 const byReg=new Map(regs.map(r=>[r.id,[]]));const list=cv.list;let ri=0;
 list.forEach((c,i)=>{let r=chapterRegion(c.ch);if(!byReg.has(r))r=regs[Math.min(regs.length-1,Math.floor(i*regs.length/list.length))]?.id;else ri=regs.findIndex(x=>x.id===r);(byReg.get(r)||[]).push(c)});
 /* 노드 위치: 지역 중심 둘레에 길처럼 */
 const pos=new Map();const RX=AT?95:190,RY=AT?72:150;regs.forEach((r,k)=>{const [cx,cy]=RP(k);const cs=byReg.get(r.id)||[];cs.forEach((c,j)=>{const t=cs.length>1?j/(cs.length-1):.5;const ang=Math.PI*(1.15-1.3*t);pos.set(c.ch,[cx+Math.cos(ang)*RX,cy-Math.sin(ang)*RY])})});
 list.forEach((c,i)=>{if(!pos.has(c.ch))pos.set(c.ch,[200+i*70,900])});
 const pts=[HOME].concat(list.map(c=>pos.get(c.ch)));const road=`<svg class="g-road" viewBox="0 0 ${MAPW} ${MAPH}" width="${MAPW}" height="${MAPH}"><polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#f1dca7" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/><polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#9c6b1c" stroke-width="3" stroke-dasharray="10 12" stroke-linecap="round"/></svg>`;
 const opened=new Set(list.filter(c=>c.state!=='locked').map(c=>c.ch));const newly=mapSeen?[...opened].filter(ch=>!mapSeen.has(ch)):[];mapSeen=opened;
 const regHtml=regs.map((r,k)=>{const [cx,cy]=RP(k);if(AT){const cs=byReg.get(r.id)||[];const lock=cs.length?cs.every(c=>c.state==='locked'):unl?!unl.has(r.id):false;const isNew=newly.some(ch=>cs.some(c=>c.ch===ch))&&cs.filter(c=>c.state!=='locked').length===1;
   return `<div class="g-reg g-areg${lock?' lock':''}${isNew?' newly':''}" style="left:${cx}px;top:${cy}px"><span class="g-rn">${esc(r.name)}<small>Lv${r.lv?r.lv[0]+'~'+r.lv[1]:''}</small></span></div>`}const p=pick(C.SC.bgKeys(r.name,false),'지도 지역 '+r.name);const cs=byReg.get(r.id)||[];const lock=cs.length?cs.every(c=>c.state==='locked'):unl?!unl.has(r.id):false;
  const isNew=newly.some(ch=>cs.some(c=>c.ch===ch))&&cs.filter(c=>c.state!=='locked').length===1;
  return `<div class="g-reg${lock?' lock':''}${isNew?' newly':''}" style="left:${cx}px;top:${cy}px;width:440px;height:330px;${p?`background-image:url('${esc(p.url)}')`:'background:linear-gradient(#8fc96a,#4f8f3a)'}"><span class="g-rn">${esc(r.name)}<small>Lv${r.lv?r.lv[0]+'~'+r.lv[1]:''}</small></span></div>`}).join('');
 const castle=pick(['bld.hall.lv3','bld.hall'],'지도 왕국 표시');
 const nodes=list.map(c=>{const [x,y]=pos.get(c.ch);const boss=c.boss&&c.boss.length||isBossCh(c.ch);const cur=cv.cur&&cv.cur.ch===c.ch;
  return `<button class="g-node ${c.state}${cur?' cur':''}${boss?' boss':''}${c.nonBattle?' story':''}" style="left:${x}px;top:${y}px" data-gch="${c.ch}" aria-label="챕터 ${c.ch} ${c.state==='done'?'완료':c.state==='locked'?'잠김':'열림'}">${boss?ICO.crown:''}${c.ch}</button>`}).join('');
 const extra=typeof G.hooks.mapExtras==='function'?(G.hooks.mapExtras(d)||[]):[];
 const ex=extra.map((x,i)=>{const p=pos.get(x.near)||[300+i*120,1000];return `<button class="g-side" style="left:${p[0]+40}px;top:${p[1]-60}px" data-gex="${i}" aria-label="${esc(x.name)}">${esc(x.icon||'?')}</button>`}).join('');
 const nx=list.find(c=>c.ch===cv.next);
 el.insertAdjacentHTML('beforeend',`<div class="g-map" id="g-map"><div class="g-world${AT?' g-atlas':''}" id="g-world" style="width:${MAPW}px;height:${MAPH}px;${AT?`background-image:url('${esc(ATLAS.url)}')`:''}">${road}${regHtml}<button class="g-kmark${AT?' at':''}" style="left:${HOME[0]}px;top:${HOME[1]}px" data-gk="1">${castle?`<img class="g-castle" src="${esc(castle.url)}" alt="">`:''}<span>아르테온 왕국</span></button>${nodes}${ex}</div></div>
  <div class="g-mapgoal">${nx?`<b>다음 목표</b> 챕터 ${nx.ch} · ${nx.nonBattle?'이야기':nx.battles!=null?`전투 ${nx.battles}번`:'편성 준비 중'}${Array.isArray(nx.lv)?` · 추천 Lv${nx.lv[0]}~${nx.lv[1]}`:''}<br><button class="pri" data-gch="${nx.ch}">챕터 ${nx.ch} 보기</button>`:'<b>모든 챕터 완료!</b><br>'} <button data-gclick="#adv-hunt">사냥터</button>${src.querySelector('#pfile')?' <button data-gclick="#pfile">편성표 불러오기</button>':''}</div>
  <div class="g-maptools"><button data-gz="1.2" aria-label="확대">+</button><button data-gz="0.83" aria-label="축소">−</button><button data-gk="1" aria-label="왕국으로 귀환">${ICO.castle}</button></div>`);
 if(newly.length&&mapSeen&&newly.length<list.length)toast('새 챕터가 열렸어요!');
 const vp=$('g-map'),wd=$('g-world');const fit=()=>Math.max(vp.clientHeight/MAPH,vp.clientWidth/MAPW,.35);if(mapZoom==null)mapZoom=Math.max(fit(),.72,Math.min(1,vp.clientHeight/700));
 const zoom=z=>{const old=mapZoom;mapZoom=Math.max(fit(),Math.min(1.6,z));const cx=(vp.scrollLeft+vp.clientWidth/2)/old,cy=(vp.scrollTop+vp.clientHeight/2)/old;apply();vp.scrollLeft=cx*mapZoom-vp.clientWidth/2;vp.scrollTop=cy*mapZoom-vp.clientHeight/2};
 const apply=()=>{wd.style.transform=`scale(${mapZoom})`;wd.style.marginRight=`${MAPW*(mapZoom-1)}px`;wd.style.marginBottom=`${MAPH*(mapZoom-1)}px`};apply();
 const focus=pos.get((cv.cur&&cv.cur.ch)||cv.next)||HOME;vp.scrollLeft=focus[0]*mapZoom-vp.clientWidth/2;vp.scrollTop=focus[1]*mapZoom-vp.clientHeight/2;
 /* 지도 끌어서 움직이기 (마우스) — 터치는 기본 스크롤 */
 let dr=null;vp.onpointerdown=e=>{if(e.pointerType!=='mouse'||e.target.closest('button'))return;dr={x:e.clientX,y:e.clientY,l:vp.scrollLeft,t:vp.scrollTop};vp.classList.add('drag')};
 vp.onpointermove=e=>{if(!dr)return;vp.scrollLeft=dr.l-(e.clientX-dr.x);vp.scrollTop=dr.t-(e.clientY-dr.y)};vp.onpointerup=vp.onpointerleave=()=>{dr=null;vp.classList.remove('drag')};
 vp.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();zoom(mapZoom*(e.deltaY<0?1.1:.9))},{passive:false});
 el.querySelectorAll('[data-gz]').forEach(b=>b.onclick=()=>zoom(mapZoom*+b.dataset.gz));
 el.querySelectorAll('[data-gk]').forEach(b=>b.onclick=()=>C.go('kingdom'));
 el.querySelectorAll('[data-gch]').forEach(b=>b.onclick=()=>chapterPop(d,+b.dataset.gch,src,regs,cv));
 el.querySelectorAll('[data-gex]').forEach(b=>b.onclick=()=>{const x=extra[+b.dataset.gex];if(x&&x.open)x.open()});
 bindClicks(el,src)}
function isBossCh(ch){const M=C.L.master,D=C.B.DATA;const c=M&&(M.chapters||[]).find(x=>x.ch===ch);return !!(c&&c.monsters&&c.monsters.flat().some(x=>{const m=D.MONSTERS[x.id];return m&&(m.boss||/보스|군단장/.test(m.rank||''))}))}
function bindClicks(el,src){el.querySelectorAll('[data-gclick]').forEach(b=>b.onclick=()=>{const t=src.querySelector(b.dataset.gclick)||document.querySelector(b.dataset.gclick);if(t)t.click()})}
function chapterPop(d,ch,src,regs,cv){const c=cv.list.find(x=>x.ch===ch);if(!c)return;const M=C.L.master,D=C.B.DATA;const rid=chapterRegion(ch);const r=(regs||[]).find(x=>x.id===rid);
 const mc=(M.chapters||[]).find(x=>x.ch===ch);const ids=[...new Set(mc&&mc.monsters?mc.monsters.flat().map(x=>x.id):[])];
 const mons=ids.slice(0,8).map(id=>{const m=D.MONSTERS[id]||{};const p=img(C.SC.monKeys(m),'몬스터 '+(m.n||id),'','');return `<figure>${p||'<span class="g-noimg">그림 없음</span>'}<figcaption>${esc(m.n||id)}${m.boss||/보스|군단장/.test(m.rank||'')?' 👑':''}</figcaption></figure>`}).join('');
 const btn=src.querySelector(`[data-ch="${ch}"]`);const can=btn&&!btn.disabled;const st={done:'완료',open:'도전 가능',locked:'잠김','no-plan':'편성 없음'}[c.state]||c.state;
 const w=popup(`챕터 ${ch}${r?' · '+r.name:''}`,`<dl class="g-kv"><dt>상태</dt><dd>${esc(st)}${c.fails?` · 실패 ${c.fails}번`:''}</dd>${Array.isArray(c.lv)?`<dt>추천 레벨</dt><dd>Lv${c.lv[0]}~${c.lv[1]} (지금 Lv${C.B.GROWTH.levelOf(d)})</dd>`:''}<dt>내용</dt><dd>${c.nonBattle?'이야기 챕터':c.battles!=null?`전투 ${c.battles}번`:'편성 준비 중'}</dd></dl>${mons?`<div class="g-chm">${mons}</div>`:''}
  <div class="g-acts"><button id="g-chgo" class="pri" ${can?'':'disabled'}>${c.nonBattle?'이야기 보기':c.state==='done'?'다시 도전':'출전!'}</button></div>`);
 w.querySelector('#g-chgo').onclick=async()=>{closePopup();const lines=storyLines(d,ch,c,r);if(lines.length)await dialog({bg:r?C.SC.bgKeys(r.name,isBossCh(ch)):null,lines,end:c.nonBattle?'계속':'출전!'});if(btn)btn.click()}}
/* 챕터 이야기: 이야기 자료(hooks.storyOf)가 있으면 그것, 없으면 확인된 정보(챕터·지역·추천 레벨·보스)만 안내 (새 이야기를 지어내지 않음) */
function storyLines(d,ch,c,r){if(typeof G.hooks.storyOf==='function'){const s=G.hooks.storyOf(ch,d);if(s&&s.length)return s}
 const out=[{who:'모험 안내',text:`챕터 ${ch}${r?` — ${r.name}`:''}. ${c.nonBattle?'이야기를 들어 봐요.':c.battles!=null?`전투 ${c.battles}번을 이기면 챕터 완료예요.`:'아직 전투 편성이 없어요.'}`}];
 if(isBossCh(ch))out.push({who:'모험 안내',text:'이 챕터에는 강한 보스가 기다리고 있어요. HP 와 MP 를 채우고 가요!'});return out}
/* ---------- UI-04 왕국 ---------- */
const KPOS={hall:[50,44],inn:[20,64],smith:[80,64],market:[34,90],library:[66,90]};
const KART={hall:'bld.hall',inn:'bld.inn',smith:'bld.smith',market:'bld.shop',library:'bld.library'};
const KPOS16=[[50,46],[24,40],[76,40],[14,62],[86,62],[32,66],[68,66],[22,88],[78,88],[42,90],[58,90],[8,86],[92,86],[36,30],[64,30],[50,74]];
function kingdom(d){const el=$('kingdom');if(!el||!d||!d.cls)return;const B=C.B,KD=B.LAB_KINGDOM;
 const src=document.createElement('div');src.className='g-src';[...el.childNodes].forEach(n=>src.appendChild(n));el.appendChild(src);
 const ext=typeof G.hooks.kingdomView==='function'?G.hooks.kingdomView(d):null;
 let list;if(ext&&Array.isArray(ext.buildings))list=ext.buildings.map((b,i)=>({id:b.id,name:b.name,lv:b.lv|0,max:b.max,art:b.art||['bld.'+b.id],pos:b.pos||KPOS16[i]||[10+i*5,80],state:b.state,progress:b.progress,open:b.open,info:b.info}));
 else{const k=KD.check(d.kingdom)||KD.create();list=KD.CANDIDATES.map(c=>{const lv=KD.levelOf(k,c.id);const base=KART[c.id]||'bld.'+c.id;const u=KD.canUpgrade(d,c.id);const btn=src.querySelector(`[data-k="${c.id}"]`);
  return {id:c.id,name:c.name,lv,max:c.max,art:[lv>=3?base+'.lv3':null,lv>=2?base+'.lv2':null,base].filter(Boolean),pos:KPOS[c.id],state:lv<c.max&&u.ok?'up':null,cost:KD.costOf(k,c.id,KD.planOf?KD.planOf(d):'A'),effect:c.effect,why:u.ok?'':u.why,btn}})}
 const lb=pick(['bg.kingdom'],'왕국 전체 배경');
 const blds=list.map(b=>{const p=b.lv>0||b.id==='hall'?pick(b.art,'건물 '+b.name):null;const stars=(b.max||3)>5?'':'★'.repeat(Math.max(0,b.lv))+'☆'.repeat(Math.max(0,(b.max||3)-b.lv));
  const badge=b.state==='up'?'<span class="g-badge up" aria-label="지을 수 있음">↑</span>':b.state==='ready'?'<span class="g-badge ready" aria-label="생산 완료">!</span>':b.state==='full'?'<span class="g-badge full" aria-label="창고 가득">满</span>':b.state==='broken'?'<span class="g-badge broken" aria-label="파손">!</span>':b.state==='lock'?`<span class="g-badge lock" aria-label="잠김">${ICO.lock}</span>`:'';
  return `<button class="g-bld ${b.id}" style="left:${b.pos[0]}%;top:${b.pos[1]}%" data-gb="${esc(b.id)}" aria-label="${esc(b.name)} 레벨 ${b.lv}">${badge}${p?`<img src="${esc(p.url)}" alt="">`:`<span class="g-plot">${b.lv>0?esc(b.name):'빈 터'}</span>`}${typeof b.progress==='number'?`<span class="g-prog"><i style="width:${Math.round(b.progress*100)}%"></i></span>`:''}<span class="g-bn">${esc(b.name)}<small>Lv${b.lv}</small></span>${stars?`<span class="g-stars">${stars}</span>`:''}</button>`}).join('');
 const sc0=G._kscroll;el.insertAdjacentHTML('beforeend',`<div class="g-town${list.length>8?' many':''}"><div class="g-land${lb?' art':''}" ${lb?`style="background-image:url('${esc(lb.url)}')"`:''}>${blds}</div></div>
  <div class="g-kbar"><span class="g-chip">${ICO.coin}${(d.gold|0).toLocaleString()} 골드</span>${ext&&ext.res?ext.res.map(r=>`<span class="g-chip">${esc(r.n)} ${esc(r.v)}</span>`).join(''):''}</div>
  <div class="g-krest"><button class="pri g-btn" data-gclick="#kret">${ICO.castle} 왕국에서 쉬기 (HP·MP 회복)</button></div>`);
 bindClicks(el,src);
 {const t=el.querySelector('.g-town');if(t){if(sc0){t.scrollLeft=sc0[0];t.scrollTop=sc0[1]}else{t.scrollLeft=(t.scrollWidth-t.clientWidth)/2;t.scrollTop=(t.scrollHeight-t.clientHeight)/2}t.addEventListener('scroll',()=>{G._kscroll=[t.scrollLeft,t.scrollTop]},{passive:true})}}
 el.querySelectorAll('[data-gb]').forEach(b=>b.onclick=()=>{const x=list.find(y=>y.id===b.dataset.gb);if(!x)return;if(x.open){x.open();return}
  const p=pick(x.art,null);const why={gold:'골드가 부족해요',hall:'왕궁 레벨을 먼저 올려요',max:'최대 레벨이에요'}[x.why]||'';
  const w=popup(x.name,`<div style="display:flex;gap:12px;align-items:center">${p?`<img src="${esc(p.url)}" alt="" style="width:120px;height:120px;object-fit:contain">`:''}<dl class="g-kv"><dt>레벨</dt><dd>${x.lv} / ${x.max}</dd>${x.effect?`<dt>효과</dt><dd>${esc(x.effect)}</dd>`:''}${x.info?`<dt>상태</dt><dd>${esc(x.info)}</dd>`:''}${x.cost!=null?`<dt>${x.lv?'업그레이드':'건설'} 비용</dt><dd>${x.cost} 골드${why?` · ${esc(why)}`:''}</dd>`:''}</dl></div>
   <div class="g-acts">${x.btn?`<button class="pri" id="g-bup" ${x.btn.disabled?'disabled':''}>${x.lv?'업그레이드':'건설'} (${x.cost} 골드)</button>`:''}</div>`);
  const up=w.querySelector('#g-bup');if(up)up.onclick=()=>{closePopup();x.btn.click()};
  if(ext){const card=v2card(src,x);if(card){const box=document.createElement('div');box.className='g-v2card';box.appendChild(card);w.querySelector('.g-acts').before(box)}}});
 if(ext){const kb=el.querySelector('.g-kbar');const all=src.querySelector('#kall');if(all)kb.insertAdjacentHTML('beforeend',`<button class="g-btn" data-gclick="#kall">${ICO.star} 모두 받기</button>`);
  kb.insertAdjacentHTML('beforeend',`<button class="pri g-btn" id="g-kman">${ICO.scroll} 왕국 관리</button>`);bindClicks(kb,src);
  $('g-kman').onclick=()=>{const w=popup('왕국 관리','<div class="g-v2man"></div>');const m=w.querySelector('.g-v2man');
   [...src.children].forEach(n=>{if(n.matches('.row')&&n.querySelector('#kret'))return;if(n.matches('.v2grid')||(n.tagName==='H3'&&/건물/.test(n.textContent)))return;m.appendChild(n)})}}}
/* v2 건물 카드 찾기: 카드 제목(h4 첫 글자열)과 이름이 같은 것 (병영은 번호까지) */
function v2card(src,x){const cards=[...src.querySelectorAll('.v2grid>.v2b')];const nm=String(x.name||'').trim();
 const t=c=>{const h=c.querySelector('h4');return h?[...h.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim():''};
 let c=cards.find(c=>t(c)===nm);if(!c){const base=nm.replace(/\s+\d+$/,'');const k=+(nm.match(/\s(\d+)$/)||[0,1])[1];c=cards.filter(c=>t(c).replace(/\s+\d+$/,'')===base)[k-1]||null}return c}
/* ---------- UI-06 캐릭터·장비 ---------- */
const SLOT_L=['weapon','hat','top','bottom'],SLOT_R=['gloves','shoes','ring','necklace'];
function me(d){const B=C.B,D=B.DATA,EQ=B.EQUIP,EB=B.EQUIP_BAG,ST=B.STORE,GR=B.GROWTH;const ch=$('char'),eq=$('eq');if(!ch||!eq||!d||!d.cls)return;
 const s1=document.createElement('div');s1.className='g-src';[...ch.childNodes].forEach(n=>s1.appendChild(n));ch.appendChild(s1);
 const s2=document.createElement('div');s2.className='g-src';[...eq.childNodes].forEach(n=>s2.appendChild(n));eq.appendChild(s2);
 const sn=s=>(D.EQUIP_SLOTS.find(x=>x[0]===s)||[s,s])[1];
 const slot=s=>{const it=EQ.itemAt(d,s);const has=it&&it.uid;const col=has?(EB.GRADE_UI[it.grade]||{}).col:null;const p=img(C.SC.itemKeys(has?it:{slot:s},d.cls),'장비 '+s,'','');
  return `<button class="g-eqs${has?'':' empty'}" style="${col?`--gc:${col}`:''}" data-gs="${s}" aria-label="${esc(sn(s))} ${has?(EB.GRADE_UI[it.grade]||{}).n+' Lv'+it.lv:'비어 있음'}">${has?`<span class="g-elv">Lv${it.lv}</span>`:''}${p||`<span class="g-noimg" style="width:80%;height:80%">${esc(sn(s))}</span>`}<span class="g-sl">${esc(sn(s))}</span></button>`};
 const body=img(heroArt(d),'캐릭터 전신 '+d.cls,'','');
 ch.insertAdjacentHTML('beforeend',`<div class="g-doll"><div class="g-col">${SLOT_L.map(slot).join('')}</div><div class="g-body">${body||`<span class="g-noimg" style="width:60%;height:60%">${esc(D.CLASSES[d.cls].n)}</span>`}</div><div class="g-col">${SLOT_R.map(slot).join('')}</div></div>`);
 const c=C.LAB.cfg(),mh=ST.maxHp(d),mm=ST.maxMp(d,c),f=EQ.finalStats(d,c),xp=GR.expProgress?GR.expProgress(d.exp,d.lv):null;
 eq.insertAdjacentHTML('beforeend',`<h3 style="margin:0 0 4px">${esc(D.CLASSES[d.cls].n)} · Lv ${GR.levelOf(d)}</h3><div class="g-stats"><div>HP<b>${d.hp|0} / ${mh}</b></div><div>MP<b>${mm==null?'—':(d.mp==null?mm:d.mp)+' / '+mm}</b></div><div>공격력<b>${f.weaponAtk}</b></div><div>방어력<b>${f.def}</b></div><div>치명타 피해<b>${f.totals&&f.totals.unconnected?(f.totals.unconnected.critical_damage_pct||0):0}%</b></div><div>경험치<b>${xp?(xp.max?'최대':xp.cur+' / '+xp.need):'—'}</b></div><div>초필살 게이지<b>${d.sg?d.sg.g|0:0} / 100</b></div><div>골드<b>${(d.gold|0).toLocaleString()}</b></div></div><p class="muted" style="margin-top:8px">장비 칸을 누르면 자세히 볼 수 있어요. 새 장비는 가방에서 입어요.</p>`);
 ch.querySelectorAll('[data-gs]').forEach(b=>b.onclick=()=>{const s=b.dataset.gs;const it=EQ.itemAt(d,s);const x=s2.querySelector(`[data-x="${s}"]`);const row=x?x.closest('tr'):null;
  const stat=row&&row.cells[1]?row.cells[1].innerHTML:'<span class="muted">비어 있음</span>';const p=img(C.SC.itemKeys(it&&it.uid?it:{slot:s},d.cls),null,'','');
  const w=popup(sn(s),`<div style="display:flex;gap:12px;align-items:center">${p?`<img src="${esc(p.url)}" alt="" style="width:96px;height:96px;object-fit:contain">`:''}<div>${stat}</div></div><div class="g-acts"><button data-g="bag">가방 열기</button>${x?'<button id="g-unq">해제</button>':''}</div>`);
  w.querySelector('[data-g=bag]').onclick=()=>{closePopup();C.go('bag')};const u=w.querySelector('#g-unq');if(u)u.onclick=()=>{closePopup();x.click()}})}
/* ---------- 가방 ---------- */
function bag(d){const B=C.B,EB=B.EQUIP_BAG;document.querySelectorAll('#bag .item').forEach(x=>{const u=x.dataset.u;const it=(d.bag||[]).find(y=>y&&y.uid===u);if(it)x.style.setProperty('--gc',(EB.GRADE_UI[it.grade]||{}).col||'#9c8f7a')});
 const dt=$('detail');if(dt&&dt.firstElementChild&&!dt.querySelector('.g-x')){const x=document.createElement('button');x.className='g-x';x.setAttribute('aria-label','닫기');x.textContent='✕';x.onclick=()=>{C.UI.sel=null;C.render()};dt.firstElementChild.prepend(x)}
 const sel=C.UI.sel,v2b=$('v2bag');if(dt&&sel&&v2b&&!dt.querySelector('.g-v2acts')){const lk=v2b.querySelector(`[data-lk="${CSS.escape(sel)}"]`),ds=v2b.querySelector(`[data-ds="${CSS.escape(sel)}"]`);
  if(lk||ds){const row=document.createElement('div');row.className='row g-v2acts';[lk,ds].filter(Boolean).forEach(b=>{const c=document.createElement('button');c.textContent=b.textContent;c.disabled=b.disabled;c.onclick=()=>b.click();row.appendChild(c)});
   const why=ds&&ds.nextElementSibling&&ds.nextElementSibling.tagName==='SMALL'?ds.nextElementSibling.textContent:'';if(why)row.insertAdjacentHTML('beforeend',`<small>${esc(why)}</small>`);(dt.firstElementChild||dt).appendChild(row)}}}
/* ---------- UI-07 스킬·전직 ---------- */
function job(d){const B=C.B,D=B.DATA;const el=$('skill');if(!el||!d||!d.cls)return;const L=C.L;
 if(L.jobs&&!el.querySelector('.g-jobpath')){const T=L.jobs.tree,path=(d.job&&d.job.src==='v12'&&d.job.path)||[];const JL=B.GROWTH.JOB_LEVELS||[15,30,45,60];
  const nodes=[{n:D.CLASSES[d.cls].n,t:0,st:'done'}].concat(path.map((id,i)=>({n:(T.find(x=>x.id===id)||{}).name||id,t:i+1,st:'done'})));nodes[nodes.length-1].st='now';
  for(let t=nodes.length;t<=Math.min(5,(JL.length||4)+0);t++)nodes.push({n:`Lv${JL[t-1]||'?'} 전직`,t,st:'next'});
  const html='<div class="g-jobpath" aria-label="전직 방향">'+nodes.map((x,i)=>{const p=img(x.t===0?C.SC.heroKeys(d.cls):['job.'+d.cls+'.'+x.t],x.t?'전직 외형 job.'+d.cls+'.'+x.t:null,'','');return (i?'<span class="g-jarrow">▶</span>':'')+`<div class="g-jn ${x.st}"><span class="g-jimg">${p||''}</span>${esc(x.n)}</div>`}).join('')+'</div>';
  el.insertAdjacentHTML('afterbegin',html)}
 const sk=el.querySelector('.sk');if(sk&&!el.querySelector('.g-skg')){const own=new Set();const groups={sub:[],main:[],power:[],ult:[]};
  sk.querySelectorAll('[data-eqs]').forEach(b=>{const id=b.dataset.eqs,k=D.SKILL[id]||{};own.add(id);const on=(d.skills||[]).includes(id);const p=img(C.SC.fxKeys(d.cls,k.cat),null,'','')||CAT_GLYPH[k.cat]||'';
   const nb=document.createElement('button');nb.className='g-sk';nb.innerHTML=`${on?'<span class="g-eqmark">장착</span>':''}<span style="width:46px;height:46px;display:grid;place-items:center">${p}</span><b>${esc(k.n||id)}</b>`;nb.disabled=b.disabled;nb.onclick=()=>b.click();(groups[k.cat]||groups.sub).push(nb)});
  (D.SKILLS||[]).filter(x=>x.cls===d.cls&&!own.has(x.id)&&x.id!==C.LAB.superId(d.cls)).slice(0,24).forEach(x=>{const nb=document.createElement('button');nb.className='g-sk lock';nb.disabled=true;nb.innerHTML=`${ICO.lock.replace('g-ico','g-ico g-lk')}<span style="width:46px;height:46px;display:grid;place-items:center;filter:grayscale(1);opacity:.6">${CAT_GLYPH[x.cat]||''}</span><b>${esc(x.n)}</b><small>전직·성장으로 배워요</small>`;(groups[x.cat]||groups.sub).push(nb)});
  const wrap=document.createElement('div');wrap.className='g-skg';Object.entries(groups).forEach(([c,a])=>{if(!a.length)return;const h=document.createElement('h4');h.innerHTML=`<span style="width:22px;height:22px;display:inline-block">${CAT_GLYPH[c]}</span>${CAT_N[c]} 스킬`;const g=document.createElement('div');g.className='g-skl';a.forEach(x=>g.appendChild(x));wrap.appendChild(h);wrap.appendChild(g)});
  sk.after(wrap)}}
/* ---------- 상점 ---------- */
function shop(d){}
G._layout=layoutBattle;G._pick=(k,w)=>pick(k,w);G._ctx=()=>C;
})(typeof self!=='undefined'?self:this);
