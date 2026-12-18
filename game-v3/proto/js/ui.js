/* 공통 게임 UI 조각 (D-03): 상단 바·메뉴 독·로고·보상 상자·게시판·설정·로딩·대화 */
(function(g){
'use strict';
const {S,$,$$,h,esc,sleep,art,snd,go,modal,setTheme}=g.DR;
const D=g.BP2.DATA;
/* 로고: 글자는 SVG text 로 실시간 렌더 (그림 안에 글자 없음) */
function logo(){return `<svg class="logo" viewBox="0 0 640 260" role="img" aria-label="Brain Park">
 <defs><linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset=".45" stop-color="var(--gold)"/><stop offset="1" stop-color="var(--gold-2)"/></linearGradient>
 <linearGradient id="lg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent-2)"/><stop offset="1" stop-color="var(--bg-1)"/></linearGradient>
 <filter id="lgs" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#000" flood-opacity=".55"/></filter></defs>
 <g filter="url(#lgs)">
  <path d="M320 18c40 0 70 6 92 14v66c0 48-40 84-92 104-52-20-92-56-92-104V32c22-8 52-14 92-14z" fill="url(#lg2)" stroke="url(#lg1)" stroke-width="7"/>
  <path d="M320 54c-24 0-40 16-40 34 0 10 4 18 10 24-4 8-2 18 6 24 6 4 14 4 20 0 2 6 4 10 4 14 0-4 2-8 4-14 6 4 14 4 20 0 8-6 10-16 6-24 6-6 10-14 10-24 0-18-16-34-40-34z" fill="#fff" fill-opacity=".92" stroke="url(#lg1)" stroke-width="4"/>
  <path d="M320 58v98M300 84c8 4 12 10 12 18M340 84c-8 4-12 10-12 18M296 118c8 0 14 4 16 10M344 118c-8 0-14 4-16 10" stroke="var(--bg-1)" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M276 14l14 18 14-22 16 24 16-24 14 22 14-18-6 30H282z" fill="url(#lg1)" stroke="#5a3a0a" stroke-width="2"/>
  <text x="320" y="214" text-anchor="middle" font-family="var(--font-title)" font-weight="900" font-size="88" fill="url(#lg1)" stroke="var(--title-stroke)" stroke-width="5" paint-order="stroke" letter-spacing="2">BRAIN PARK</text>
  <text x="320" y="250" text-anchor="middle" font-family="var(--font-ui)" font-weight="900" font-size="26" fill="var(--ink-strong)" stroke="var(--title-stroke)" stroke-width="5" paint-order="stroke" letter-spacing="10">두뇌 왕국 대모험</text></g></svg>`}
/* 보상 상자 (자체 제작 SVG) */
function chestSvg(){return `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="cw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8743a"/><stop offset="1" stop-color="#7a4520"/></linearGradient><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset="1" stop-color="#d09a2a"/></linearGradient><radialGradient id="cl"><stop offset="0" stop-color="#fffbe0"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient></defs>
 <ellipse cx="100" cy="92" rx="70" ry="48" fill="url(#cl)"/><path d="M38 100h124v62a10 10 0 0 1-10 10H48a10 10 0 0 1-10-10z" fill="url(#cw)" stroke="#3b210c" stroke-width="5"/>
 <path d="M34 66c0-24 30-38 66-38s66 14 66 38v8H34z" fill="url(#cw)" stroke="#3b210c" stroke-width="5" transform="rotate(-14 34 74) translate(-6 -18)"/>
 <rect x="38" y="100" width="124" height="14" fill="url(#cg)" stroke="#3b210c" stroke-width="4"/><rect x="88" y="110" width="24" height="30" rx="4" fill="url(#cg)" stroke="#3b210c" stroke-width="4"/>
 <path d="M60 104v66M140 104v66" stroke="url(#cg)" stroke-width="9"/><g fill="#fff7c8"><circle cx="70" cy="70" r="5"/><circle cx="128" cy="58" r="4"/><circle cx="104" cy="44" r="6"/><path d="M150 40l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/></g></svg>`}
/* 퀘스트 게시판 (자체 제작 SVG 배경, 글자는 HTML) */
function boardSvg(){return `<svg class="board-bg" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="bw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6234"/><stop offset="1" stop-color="#6b3e1c"/></linearGradient><pattern id="bg2" width="400" height="38" patternUnits="userSpaceOnUse"><rect width="400" height="38" fill="url(#bw)"/><path d="M0 37h400" stroke="#4a2810" stroke-width="2"/><path d="M30 12c40 4 80-2 120 3M220 24c50 3 90-3 150 2" stroke="#5a3214" stroke-width="1.2" fill="none" opacity=".6"/></pattern></defs>
 <rect x="4" y="4" width="392" height="292" rx="10" fill="url(#bg2)" stroke="#3b210c" stroke-width="8"/><rect x="0" y="0" width="400" height="22" rx="8" fill="#5a3214"/><g fill="#d9b45a" stroke="#3b210c" stroke-width="1.5"><circle cx="18" cy="12" r="5"/><circle cx="382" cy="12" r="5"/><circle cx="18" cy="288" r="5"/><circle cx="382" cy="288" r="5"/></g></svg>`}
/* 상단 바: 프로필·골드·보석·설정 */
function topbar(o){o=o||{};const C=D.CLASSES[S.cls];return `<div class="gm-topbar">
 <button class="gm-prof" data-go="equip"><span class="pic"><img src="${art(`hero.${S.cls}`)}" alt=""></span><span><span class="lv">Lv.${S.lv}</span> <span class="nm">${esc(C.n)}</span><div class="gm-bar exp" style="--bh:7px;--v:${S.exp}%;width:90px;margin-top:3px"><i></i></div></span></button>
 ${o.title?`<div class="gm-place"><span class="gm-cap">${o.title}</span></div>`:''}<span class="sp"></span>
 <span class="gm-res"><img src="${art('ui.gold')}" alt="">${S.gold.toLocaleString()}</span><span class="gm-res"><img src="${art('ui.star')}" alt="">${S.gems}</span>
 <button class="gm-ibtn" data-act="settings" aria-label="설정"><img src="${art('ui.settings')}" alt=""></button></div>`}
const DOCK=[['map','모험','ui.map'],['kingdom','왕국','bld.hall.lv3'],['equip','영웅','item.armor.3'],['quest','퀘스트','ui.quest'],['shop','상점','ui.shop'],['craft','제작','bld.smith'],['enhance','강화','ui.sword-buff'],['pet','펫','pet.fox.baby']];
function dock(on){return `<nav class="gm-dock" aria-label="게임 메뉴">${DOCK.map(([k,n,a])=>`<button data-go="${k}" class="${k===on?'on':''}"><img src="${art(a)}" alt="">${n}${k==='quest'?'<span class="gm-new">2</span>':''}</button>`).join('')}</nav>`}
function wire(root){root.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){snd('ui.tab');go(b.dataset.go)}const a=e.target.closest('[data-act="settings"]');if(a)settings()})}
async function settings(){const s=g.__gfxSound?g.__gfxSound.settings():{master:.7,sfx:.8,bgm:.35,bgmOn:false};
 await modal(`<div class="set"><label>전체 소리<input type="range" min="0" max="1" step=".05" data-k="master" value="${s.master}"></label><label>효과음<input type="range" min="0" max="1" step=".05" data-k="sfx" value="${s.sfx}"></label>
 <label>배경음<input type="range" min="0" max="1" step=".05" data-k="bgm" value="${s.bgm}"></label><label class="ck"><input type="checkbox" data-k="bgmOn" ${s.bgmOn?'checked':''}>배경음 켜기</label>
 <label class="ck"><input type="checkbox" data-rm ${document.body.classList.contains('rm')?'checked':''}>동작 줄이기</label>
 <div class="themes"><span class="gm-sub">디자인 시안 (비교용)</span><div>${['a','b','c'].map(t=>`<button class="gm-btn sm ${S.theme===t?'':'alt'}" data-th="${t}">${t.toUpperCase()}안</button>`).join('')}</div></div>
 <div class="acts"><button class="gm-btn" data-v="ok">닫기</button></div></div>`,{cap:'설정',onOpen:m=>{
  m.querySelectorAll('[data-k]').forEach(i=>i.oninput=i.onchange=()=>{const v=i.type==='checkbox'?i.checked:+i.value;if(g.__gfxSound){g.__gfxSound.set(i.dataset.k,v);if(i.dataset.k==='bgmOn'){g.__gfxSound.unlock();v?g.__gfxSound.bgm.start(g.__gfxSound.bgm.want||'field'):g.__gfxSound.bgm.stop()}}});
  m.querySelector('[data-rm]').onchange=e=>document.body.classList.toggle('rm',e.target.checked);
  m.querySelectorAll('[data-th]').forEach(b=>b.onclick=()=>{m.remove();setTheme(b.dataset.th)})}})}
/* 로딩 화면 (지역 그림 + 도움말) */
const TIPS=['공격이나 스킬을 고르면 두뇌 미니게임이 시작돼요. 성공하면 강한 공격!','몬스터가 공격할 때 막대가 가운데 올 때 방어하면 피해가 줄어요.','왕국 건물을 키우면 자원이 더 많이 생겨요.','펫에게 먹이를 주면 무럭무럭 자라요.'];
async function loading(bg,tip){if(g.DR.fast)return;const L=h(`<div class="gm-loading" style="background-image:url('${art(bg||'region.forest')}')"><div><div class="tip">💡 ${esc(tip||TIPS[Math.floor(Math.random()*TIPS.length)])}</div><div class="gm-bar exp" style="--bh:14px;--v:0%"><i></i></div></div></div>`);
 document.body.appendChild(L);const b=L.querySelector('.gm-bar');for(let i=0;i<=10;i++){b.style.setProperty('--v',i*10+'%');await sleep(55)}await sleep(120);L.style.transition='opacity .3s';L.style.opacity=0;setTimeout(()=>L.remove(),320)}
/* NPC 대화창 */
function talk(lines,who,por){return new Promise(res=>{let i=0;const el=h(`<div class="gm-dialog"><img class="por" src="${art(por)}" alt=""><div class="gm-frame"><div class="who">${esc(who)}</div><div class="tx"></div><span class="nx">▼</span></div></div>`);
 const wrap=h('<div class="gm-modal dlg-wrap"></div>');wrap.appendChild(el);document.body.appendChild(wrap);
 const show=()=>{const tx=el.querySelector('.tx');tx.textContent='';const s=lines[i];let k=0;const t=setInterval(()=>{tx.textContent=s.slice(0,++k);if(k>=s.length)clearInterval(t)},g.DR.fast?0:22)};show();
 wrap.addEventListener('click',()=>{snd('ui.click');i++;if(i>=lines.length){wrap.remove();res()}else show()})})}
g.DR_UI={logo,chestSvg,boardSvg,topbar,dock,wire,settings,loading,talk,DOCK};
})(window);
