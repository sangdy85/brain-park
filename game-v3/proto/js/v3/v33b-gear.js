/* v3.3-B G-05·G-06 장비 화면 (시험판): 가방에 장비 칸 추가 — 상자 열기 연출·등급별 빛·장착 전후 비교.
   규칙은 기존 그대로 쓴다: 상자 열기 = LAB.openBox(원장 기록, 다시 열기 방지), 장착 = LAB.equip(직업·레벨·전투 중 금지 검사).
   장비 ID·능력치·획득 조건·강화 규칙은 바꾸지 않는다. 검 아이콘만 등급별 새 그림 (그 밖의 칸은 기존 그림). */
(function(g){
'use strict';
const V=g.V33B=g.V33B||{};const D=()=>g.BP2.DATA;const EQ=()=>g.BP2.EQUIP;
const GN={common:'일반',uncommon:'고급',rare:'희귀',epic:'영웅',legendary:'전설',mythic:'신화'};
const STAT={attack:'공격력',atk:'공격력',hp:'HP',mp:'MP',defense:'방어력',def:'방어력',critical_damage_pct:'치명 피해 %',accuracy_pct:'명중 %',evasion_pct:'회피 %'};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slotN=s=>{const r=(D().EQUIP_SLOTS||[]).find(x=>x[0]===s);return r?r[1]:s};
V.GN=GN;
V.icon=it=>{const art=g.DR.art,has=g.DR.has;if(!it)return art('item.weapon.sword.0');
 if(it.slot==='weapon'&&(it.cls==='sword'||!it.cls)&&has('v33b.item.sword.'+it.grade))return art('v33b.item.sword.'+it.grade);
 if(it.slot==='weapon')return art(`item.weapon.${it.cls||'sword'}.1`);return has(`item.${it.slot}.${it.cls}`)?art(`item.${it.slot}.${it.cls}`):art('item.armor.1')};
V.stats=it=>{if(!it||!Array.isArray(it.opts))return it&&it.atk?`공격력 +${it.atk}`:'';const m={};it.opts.forEach(o=>{m[o.stat]=(m[o.stat]||0)+(+o.v||0)});return Object.entries(m).map(([k,v])=>`${STAT[k]||k} +${Math.round(v*10)/10}`).join(' · ')};
V.itemName=it=>it&&it.base?it.n:it?`${GN[it.grade]||''} ${slotN(it.slot)}${it.lv?` Lv${it.lv}`:''}`:'';
/* 상자 열기 연출: 흔들림 → 열림 → 등급 빛줄기 → 장비 떠오름. 끝나면 고른 단추 값 */
V.lootFx=(it,o)=>new Promise(res=>{o=o||{};const art=g.DR.art;const el=document.createElement('div');el.className='v33b-loot';el.dataset.g=it.grade||'common';
 const sp=Array.from({length:18},(_,i)=>{const a=i/18*6.283,r=120+Math.random()*120;return `<i class="spark" style="--dx:${Math.cos(a)*r}px;--dy:${Math.sin(a)*r}px;animation-delay:${.15+Math.random()*.3}s"></i>`}).join('');
 el.innerHTML=`<div><div class="st"><div class="rays"></div><img class="chest c1" src="${art('v33b.chest.closed')}" alt=""><img class="chest c2" src="${art('v33b.chest.open')}" alt="">${sp}<img class="item" src="${V.icon(it)}" alt=""></div>
  <div class="info"><span class="gr">${GN[it.grade]||it.grade}</span><h3>${esc(V.itemName(it))}</h3><p>${esc(V.stats(it))}</p>${o.cmp||''}<div class="acts">${o.canEquip?'<button class="gm-btn" data-v="eq">바로 장착</button>':''}<button class="gm-btn ghost" data-v="x">${o.canEquip?'나중에':'확인'}</button></div></div></div>`;
 document.body.appendChild(el);try{g.DR.snd('ui.ok')}catch(e){}
 const hi=['epic','legendary','mythic'].includes(it.grade);setTimeout(()=>{el.classList.add('open');try{g.DR.snd(hi?'win':'ui.ok')}catch(e){}},g.document.body.classList.contains('rm')?120:hi?1100:700);
 el.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;el.remove();res(b.dataset.v)})});
/* 장착 전후 비교(무기): 지금 무기 → 새 무기, 전투 칼날 빛 색 */
function cmpHtml(cur,it){if(!it||it.slot!=='weapon')return '';return `<div class="v33b-cmp"><figure><img src="${V.icon(cur)}" alt="" style="height:min(14vh,90px)"><figcaption>지금 ${esc(cur?GN[cur.grade]||'견습':'견습 검')}</figcaption></figure><b style="color:#ffe7a6;align-self:center">→</b><figure><img src="${V.icon(it)}" alt="" style="height:min(14vh,90px)"><figcaption>새 ${esc(GN[it.grade])}</figcaption></figure></div><p style="font-size:12px;color:#c9cde4">장착하면 전투에서 칼날에 ${esc(GN[it.grade])} 등급 빛이 나요.</p>`}
async function openOne(bid){const V3=g.V3;const before=new Set(((V3.read().bag)||[]).filter(Boolean).map(x=>x.uid));
 const r=await V3.LAB.openBox(V3.L,bid);if(!r||r.ok===false){g.DR.toast('상자를 열 수 없어요: '+((r&&r.why)||''));return}
 const d=V3.read();const it=(d.bag||[]).filter(Boolean).find(x=>!before.has(x.uid))||r.item;if(!it)return;
 const cur=EQ().itemAt(d,it.slot);let can=false,why='';try{const c=EQ().canEquip(d,it.uid,{allowTest:true});can=!!(c&&c.ok);why=c&&c.why||''}catch(e){why='?'}
 const WHY={level:'레벨이 '+(it.req||it.lv)+' 이상이면 장착할 수 있어요',battle:'전투 중에는 바꿀 수 없어요',class:'다른 직업의 장비예요',cls:'다른 직업의 장비예요'};const v=await V.lootFx(it,{canEquip:can,cmp:cmpHtml(cur,it)+(can?'':'<p style="font-size:13px;color:#ffd6a0">'+(WHY[why]||'지금은 장착할 수 없어요')+'</p>')});if(v==='eq'){const e=await V3.LAB.equip(V3.L,it.uid);V.lastEquip={ok:e&&e.ok,why:e&&e.why,uid:it.uid,grade:it.grade};
  g.DR.toast(e&&e.ok?'장착했어요':'장착할 수 없어요: '+((e&&e.why)||''))}V3.syncS&&V3.syncS()}
V.openOne=openOne;
V.openLatest=async()=>{const V3=g.V3;const d=V3.read();const bx=(d.drops||[]).filter(x=>x&&x.bid&&!V3.LAB.boxOpened(d,x.bid));if(!bx.length){g.DR.toast('열 상자가 없어요');return false}await openOne(bx[bx.length-1].bid);return true};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-v33b-open]');if(!b)return;e.preventDefault();e.stopPropagation();b.disabled=true;await V.openLatest();
 const d=g.V3.read();const left=(d.drops||[]).filter(x=>x&&x.bid&&!g.V3.LAB.boxOpened(d,x.bid)).length;if(left)b.disabled=false;else b.textContent='상자를 열었어요'},true);
function gearHtml(){const V3=g.V3;const d=V3.read();if(!d)return '';const eq=EQ();
 const boxes=(d.drops||[]).filter(x=>x&&x.bid&&!V3.LAB.boxOpened(d,x.bid));const worn=(D().EQUIP_SLOTS||[]).map(([s])=>[s,eq.itemAt(d,s)]).filter(x=>x[1]);
 const wornU=new Set(worn.map(x=>x[1].uid));const bag=(d.bag||[]).filter(x=>x&&!wornU.has(x.uid)).slice(-6).reverse();
 const row=(it,btn)=>`<div class="row" data-g="${esc(it.grade||'common')}"><img src="${V.icon(it)}" alt=""><div><b>${esc(V.itemName(it)||'견습 무기')}</b><small>${esc(V.stats(it))}</small></div>${btn||''}</div>`;
 return `<div class="v33b-gear"><h4>장비</h4>${worn.map(([s,it])=>row(it,`<small>장착 중</small>`)).join('')}
  ${boxes.map(b=>`<div class="row"><img src="${g.DR.art('v33b.chest.closed')}" alt=""><div><b>장비 상자</b><small>${esc(b.kind||'')} Lv${b.lv|0}</small></div><button class="gm-btn sm" data-box="${esc(b.bid)}">열기</button></div>`).join('')}
  ${bag.map(it=>row(it,`<button class="gm-btn sm" data-eq="${esc(it.uid)}">장착</button>`)).join('')}${!boxes.length&&!bag.length?'<p class="gm-sub">몬스터를 물리치면 가끔 장비 상자가 나와요 (기존 드롭률).</p>':''}</div>`}
/* 가방 창이 그려질 때마다 장비 칸 붙이기 */
const mo=new MutationObserver(()=>{document.querySelectorAll('.v3-bag').forEach(b=>{if(b.querySelector('.v33b-gear'))return;const acts=b.querySelector('.acts');const w=document.createElement('div');w.innerHTML=gearHtml();const n=w.firstElementChild;if(!n)return;b.insertBefore(n,acts);
 n.addEventListener('click',async e=>{const bx=e.target.closest('[data-box]'),q=e.target.closest('[data-eq]');if(!bx&&!q)return;e.stopPropagation();(bx||q).disabled=true;
  if(bx)await openOne(bx.dataset.box);else{const r=await g.V3.LAB.equip(g.V3.L,q.dataset.eq);g.DR.toast(r&&r.ok?'장착했어요':'장착할 수 없어요: '+((r&&r.why)||''))}
  const fresh=document.createElement('div');fresh.innerHTML=gearHtml();n.replaceWith(fresh.firstElementChild)},true)})});
if(document.body)mo.observe(document.body,{childList:true,subtree:true});else addEventListener('DOMContentLoaded',()=>mo.observe(document.body,{childList:true,subtree:true}));
})(window);
