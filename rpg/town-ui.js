/* Phase 19 마을 화면: 대장간 · 펫의 집 · 모험가 길드 · 모험 박물관 · 지역 상점 · 인벤토리 · 전설의 문
   - 그리기(이 파일)와 규칙·거래(rpg/*.js 모듈)를 나눴다. 이 파일은 index.html이 내보내는 BPX만 쓴다.
   - 모든 지급·차감은 모듈의 txn(거래 번호)으로 한 번만 처리한다. 버튼마다 새 거래 번호(data-tx)를 붙인다.
   - 그림 파일이 없어도 SVG·캔버스·CSS로 보인다(임시 그림). */
(function(){
const X=()=>window.BPX,I=()=>window.BP_ITEMS,E=()=>window.BP_ECON;
const nn=()=>window.BP_ECON.nonce();
const R=()=>X().RP();
let CSS=false;
function css(){if(CSS)return;CSS=true;const st=document.createElement('style');st.textContent=`
.town19{grid-template-columns:repeat(auto-fill,minmax(104px,1fr))!important}
.bldb{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px!important;position:relative}
.bldb .bsvg{width:64px;height:52px}.bldb.big .bsvg{width:76px;height:60px}.bldb .bn{font-size:15px}
.mchip{display:inline-flex;align-items:center;gap:3px;padding:2px 8px;margin:2px;border-radius:999px;background:color-mix(in srgb,var(--mc) 28%,#fff);border:2px solid color-mix(in srgb,var(--mc) 70%,#2b2140);font-size:13px;cursor:pointer;white-space:nowrap}
.mchip.miss{border-color:#e5484d;background:#ffe3e3}.mchip i{font-style:normal}
.p19 .tabs{flex-wrap:wrap}.p19 .tabs button{min-height:40px}
.p19 .flt{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}.p19 .flt select{font:inherit;font-size:14px;padding:4px 6px;border-radius:10px;border:2px solid #2b2140;background:#fff;min-height:38px}
.p19 .enhb{display:inline-block;background:#2b2140;color:#ffe14a;border-radius:8px;padding:0 6px;font-size:12px;margin-left:4px}
.p19 .cmp{font-size:12px}.p19 .cmp .up{color:#1a9a4a}.p19 .cmp .dn{color:#d33}
.p19 .c19{background:#fff;border:3px solid #2b2140;border-radius:16px;padding:10px;display:flex;flex-direction:column;gap:6px}
.p19 .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.p19 .grid.sm{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
.p19 .c19.lock{opacity:.6;background:#f3f0f7}.p19 .c19.on{box-shadow:0 0 0 4px #ffcf4a}
.p19 .c19 h4{margin:0;font-size:16px}.p19 .small2{font-size:13px;color:#5a4f6a}
.p19 .bar2{height:12px;border-radius:8px;background:#eee;border:2px solid #2b2140;overflow:hidden}.p19 .bar2 i{display:block;height:100%;background:linear-gradient(90deg,#7cd36a,#ffcf4a)}
.p19 .pick{width:26px;height:26px;accent-color:#7b5cff}
.p19 .lockb{min-width:40px}
.p19 .cv19{width:96px;height:96px;align-self:center}
.p19 .twocol{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.p19 .ench{font-size:22px;text-align:center}
@media (max-width:600px){.p19 .grid{grid-template-columns:1fr}.p19 .twocol{grid-template-columns:1fr}.town19{grid-template-columns:repeat(3,1fr)!important}.bldb .bsvg{width:52px;height:42px}}
`;document.head.appendChild(st)}

/* ---------- 공통 ---------- */
const BCOL={adv:'#e5484d',mini:'#7b5cff',shop:'#3cb371',smith:'#8a5a33',pets:'#ff9a3c',guild:'#2f8cff',museum:'#a64dff',inn:'#ff6b8b',inv:'#c08a4a',char:'#1fb5a3',end:'#2b2140'};
const sprUrl=k=>{try{const im=window.BP_LOAD&&BP_LOAD.get(k);return im&&im.src||''}catch(e){return ''}};
function bldSvg(k,ic){css();const c=BCOL[k]||'#888',u=sprUrl('bld.'+k);if(u)return `<img class="bsvg" src="${u}" alt="">`;
 return `<svg class="bsvg" viewBox="0 0 64 52" aria-hidden="true"><path d="M5 25 L32 5 L59 25Z" fill="${c}" stroke="#2b2140" stroke-width="3" stroke-linejoin="round"/><rect x="11" y="24" width="42" height="25" rx="4" fill="#fff6e0" stroke="#2b2140" stroke-width="3"/><rect x="27" y="32" width="10" height="17" rx="4" fill="#a0703c" stroke="#2b2140" stroke-width="2"/><rect x="15" y="29" width="8" height="7" rx="2" fill="#bfe8ff" stroke="#2b2140" stroke-width="2"/><rect x="41" y="29" width="8" height="7" rx="2" fill="#bfe8ff" stroke="#2b2140" stroke-width="2"/><text x="32" y="22" font-size="12" text-anchor="middle">${ic}</text></svg>`}
function drawDeco(c,W,H,GY,t,r){const D=r.deco||{};const ks=Object.keys(D).filter(k=>D[k]);if(!ks.length)return;c.save();c.font=`${Math.round(H*.1)}px sans-serif`;c.textAlign='center';
 ks.forEach(k=>{const i=+k.slice(1),s=E().SHOP_COS[i];if(!s)return;const x=W*(i<5?.06+i*.075:.62+(i-5)*.075),y=GY+H*.06+Math.sin(t*1.5+i)*1.5;c.fillText(s.deco[0],x,y)});c.restore()}
const micon=k=>{const u=sprUrl('mat.'+k);return u?`<img src="${u}" alt="" style="width:18px;height:18px">`:I().MATS[k].ic};
const chips=(req,have)=>Object.entries(req).map(([k,n])=>{const h=have?(have[k]||0):null,m=I().MATS[k];return `<span class="mchip${h!=null&&h<n?' miss':''}" style="--mc:${m.col}" data-mat="${k}"><i>${micon(k)}</i>${m.n} ${h!=null?`${h}/${n}`:`×${n}`}</span>`}).join('');
function fullSt(d){const o=Object.assign({},d.st),b=window.BP_ENH.bonus(d.slot,d.g,d.e|0);for(const k in b)o[k]=(o[k]||0)+b[k];return o}
const SN={def:'방어력',hp:'최대 체력',eva:'회피율',pot:'물약 회복',bonus:'코인·경험치'},SU={eva:'%',pot:'%',bonus:'%'};
const stTxt=o=>Object.entries(o).filter(([k,v])=>v&&SN[k]).map(([k,v])=>`${SN[k]} +${v}${SU[k]||''}`).join(' · ');
function cmpTxt(d,eqd){const a=fullSt(d),b=eqd?fullSt(eqd):{},o=[];new Set([...Object.keys(a),...Object.keys(b)]).forEach(k=>{if(!SN[k])return;const v=(a[k]||0)-(b[k]||0);if(v)o.push(`<span class="${v>0?'up':'dn'}">${v>0?'▲':'▼'} ${SN[k]} ${v>0?'+':''}${v}${SU[k]||''}</span>`)});return o.join(' ')||'<span>같아요</span>'}
const iname=d=>`${d.n}${d.e?` +${d.e}`:''}`;
function modal(html,on){const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="box">${html}</div>`;document.body.appendChild(m);X().paintStatic(m);m.onclick=e=>{const b=e.target.closest('[data-x]');if(!b)return;const a=b.dataset.x;if(a!=='keep')m.remove();if(on)on(a,b)};return m}
function matInfo(k){const m=I().MATS[k];if(!m)return;const src=window.BP_CRAFT.sources(k);
 modal(`<h3>${m.ic} ${m.n}</h3><p style="margin:0">가진 개수: <b>${R().mats[k]||0}</b></p><div class="panel" style="text-align:left"><b>얻는 곳</b><ul style="margin:4px 0;padding-left:20px">${src.map(s=>`<li>${X().esc(s)}</li>`).join('')}</ul></div><div class="row"><button class="go" data-x="ok">알겠어요</button></div>`)}
function head(title,back){css();const x=X();return `<section class="rpg p19">${x.rpgHud()}${x.rtitle(title,back||'town')}`}
function after(onclick){const x=X();x.paintStatic();x.view.onclick=e=>{if(x.navClick(e))return;const mc=e.target.closest('[data-mat]');if(mc&&!e.target.closest('button')){matInfo(mc.dataset.mat);return}onclick(e)}}
function result(r,okMsg){const x=X();if(r.ok){x.save();x.sfx('ok');if(okMsg)x.toast(okMsg);return true}
 x.sfx('bad');if(r.dup)return false;x.toast(r.why||'할 수 없어요');if(r.miss&&r.miss.length)matInfo(r.miss[0].k);return false}
const tabs=(cur,list,attr)=>`<div class="tabs">${list.map(([k,n])=>`<button data-${attr||'tab'}="${k}" class="${cur===k?'on':''}">${n}</button>`).join('')}</div>`;

/* ---------- 인벤토리 ---------- */
const F={g:'all',slot:'all',cls:'all',sort:'grade'};let SEL=new Set();
function itemCard(it,o){const x=X(),r=R(),d=x.itemDef(it.k);if(!d)return '';d.e=it.e|0;const on=Object.values(r.eq).includes(it.u),wrong=d.slot==='weapon'&&d.cls!==r.cls;
 const eqd=x.eqDefs()[d.slot],set=window.BP_SETS.setOfItem(d,r.cls);
 return `<div class="item${on?' eq':''}" style="--gc:${x.GRADE_COL[d.g]}">${o.pick&&!on&&!it.lk?`<input type="checkbox" class="pick" data-pick="${it.u}"${SEL.has(it.u)?' checked':''} aria-label="${x.esc(d.n)} 고르기">`:''}<canvas data-ic="${d.key}"></canvas><span><span class="gr">${x.GRADES[d.g]} ${x.SLOT_N[d.slot]}${on?' · 장착 중':''}${it.lk?' · 🔒':''}</span><br><b>${x.esc(d.n)}</b>${d.e?`<span class="enhb">+${d.e}</span>`:''}</span>
 <span class="st">${x.statText(d)}${d.e?` · 강화 ${stTxt(window.BP_ENH.bonus(d.slot,d.g,d.e))}`:''}${wrong?` · ${x.CLASSES[d.cls].n} 전용`:''}${set&&(d.slot!=='weapon'||!wrong)?` · 🛡️ ${x.esc(set.n)} 세트`:''}</span>
 ${!on&&!wrong?`<span class="cmp">장착 중과 비교: ${cmpTxt(d,eqd)}</span>`:''}
 <div class="act">${on?`<button class="ibtn" data-off="${it.u}">해제</button>`:`<button class="ibtn g" data-on="${it.u}"${wrong?' disabled':''}>장착</button>`}<button class="ibtn lockb" data-lock="${it.u}" aria-pressed="${!!it.lk}" title="잠그면 팔거나 분해할 수 없어요">${it.lk?'🔒':'🔓'}</button><button class="ibtn" data-goenh="${it.u}">강화</button><button class="ibtn r" data-sell="${it.u}"${it.lk||on?' disabled':''}>🪙 ${Math.floor(d.price/2)} 팔기</button></div></div>`}
function filtered(){const x=X(),r=R(),eqU=new Set(Object.values(r.eq));let L=r.inv.filter(it=>{const d=x.itemDef(it.k);if(!d)return false;if(F.g!=='all'&&d.g!==+F.g)return false;if(F.slot!=='all'&&d.slot!==F.slot)return false;
  if(F.cls==='mine'&&d.slot==='weapon'&&d.cls!==r.cls)return false;if(F.cls==='other'&&!(d.slot==='weapon'&&d.cls!==r.cls))return false;return true});
 const G=it=>x.itemDef(it.k).g;L.sort((a,b)=>(eqU.has(b.u)-eqU.has(a.u))||(F.sort==='enh'?(b.e|0)-(a.e|0)||G(b)-G(a):F.sort==='recent'?b.u-a.u:G(b)-G(a)||(b.e|0)-(a.e|0)));return L}
function inv(tab){const x=X();x.rpgInit();const r=R();tab=tab||'all';const E0=x.eqDefs();
 const TABS=[['all','전체'],['equip','장비'],['pot','물약'],['mat','재료'],['stone','강화석'],['pet','펫'],['look','학습 보상'],['etc','기타']];
 const eqPanel=`<div class="panel"><h3>장착 중</h3><div class="eqgrid">${x.SLOTS.map(([s,n])=>E0[s]?`<div class="eqs" style="border-color:${x.GRADE_COL[E0[s].g]}"><canvas data-ic="${E0[s].key}"></canvas><span>${n}</span><b style="font-size:12px">${x.esc(iname(E0[s]))}</b></div>`:`<div class="eqs empty"><span>${n}</span><span>비어 있음</span></div>`).join('')}</div>${setPanel()}</div>`;
 const potPanel=`<div class="panel"><h3>물약</h3><div class="row" style="justify-content:flex-start">${x.POT_KEYS.map(k=>`<button class="ibtn" data-use="${k}"${r.pot[k]>0?'':' disabled'}><canvas data-ic="pot:${k}" style="width:26px;height:26px"></canvas>${x.POTIONS[k].n} ×${r.pot[k]||0}</button>`).join('')}</div><p class="note2">눌러서 지금 바로 마실 수 있어요.</p></div>`;
 const flt=`<div class="flt"><select data-f="g" aria-label="등급"><option value="all">모든 등급</option>${x.GRADES.map((g,i)=>`<option value="${i}"${F.g===String(i)?' selected':''}>${g}</option>`).join('')}</select>
  <select data-f="slot" aria-label="부위"><option value="all">모든 부위</option>${x.SLOTS.map(([s,n])=>`<option value="${s}"${F.slot===s?' selected':''}>${n}</option>`).join('')}</select>
  <select data-f="cls" aria-label="직업"><option value="all">모든 직업</option><option value="mine"${F.cls==='mine'?' selected':''}>내 직업</option><option value="other"${F.cls==='other'?' selected':''}>다른 직업 무기</option></select>
  <select data-f="sort" aria-label="정렬"><option value="grade"${F.sort==='grade'?' selected':''}>등급순</option><option value="enh"${F.sort==='enh'?' selected':''}>강화순</option><option value="recent"${F.sort==='recent'?' selected':''}>최근 얻은 순</option></select></div>`;
 const list=L=>`<div class="items">${L.length?L.map(it=>itemCard(it,{pick:tab==='equip'})).join(''):'<p class="note2">아직 장비가 없어요. 상점에서 사 보세요!</p>'}</div>`;
 const matList=f=>{const ks=I().MAT_KEYS.filter(k=>f(I().MATS[k])&&(r.mats[k]||0)>0);return `<div class="panel"><div>${ks.length?ks.map(k=>`<span class="mchip" style="--mc:${I().MATS[k].col}" data-mat="${k}"><i>${I().MATS[k].ic}</i>${I().MATS[k].n} ×${r.mats[k]}</span>`).join(''):'<p class="note2">아직 없어요. 몬스터를 물리치거나 지역 상점에서 얻어요.</p>'}</div><p class="note2">재료를 누르면 얻는 곳을 알려 줘요.</p></div>`};
 let body='';
 if(tab==='all')body=eqPanel+potPanel+x.lookPanel()+list(filtered().slice(0,200));
 else if(tab==='equip')body=flt+`<div class="row" style="justify-content:flex-start"><button class="go alt" id="dissel"${SEL.size?'':' disabled'}>고른 장비 ${SEL.size}개 분해</button><button class="small" id="selclr">선택 지우기</button></div>`+list(filtered());
 else if(tab==='pot')body=potPanel;
 else if(tab==='mat')body=matList(m=>m.reg!=null||m.end||(!m.stone&&m.n));
 else if(tab==='stone')body=matList(m=>!!m.stone);
 else if(tab==='pet')body=`<div class="panel">${Object.keys(r.pets).length?Object.entries(r.pets).map(([id,p])=>{const d=window.BP_PETS.def(id);return `<p style="margin:4px 0">${d.ic} <b>${d.n}</b> · ${window.BP_PETS.stage(p.lv).n}${p.lv?` Lv ${p.lv}`:''}${r.look.pet===id?' · 같이 다니는 중':''}</p>`}).join(''):'<p class="note2">아직 펫이 없어요.</p>'}<div class="row"><button class="go" data-nav="pets">펫의 집으로</button></div></div>`;
 else if(tab==='look')body=x.lookPanel();
 else body=`<div class="panel"><h3>기념품</h3><p>${Object.keys(r.sou).map(k=>{const s=E().SHOP_COS[+k.slice(1)];return s?`<span class="mchip" style="--mc:#ffcf4a"><i>${s.sou[0]}</i>${s.sou[1]}</span>`:''}).join('')||'<span class="note2">지역 상점에서 살 수 있어요.</span>'}</p><h3>마을 장식</h3><p>${Object.keys(r.deco).map(k=>{const s=E().SHOP_COS[+k.slice(1)];return s?`<span class="mchip" style="--mc:#7cd36a"><i>${s.deco[0]}</i>${s.deco[1]}</span>`:''}).join('')||'<span class="note2">아직 없어요.</span>'}</p></div>`;
 x.view.innerHTML=head('인벤토리')+tabs(tab,TABS,'itab')+body+'</section>';
 after(e=>{let b;const go=()=>x.go(()=>inv(tab));
  if((b=e.target.closest('[data-itab]'))){SEL=new Set();x.go(()=>inv(b.dataset.itab));return}
  if((b=e.target.closest('[data-pick]'))){const u=+b.dataset.pick;if(b.checked)SEL.add(u);else SEL.delete(u);const d=x.view.querySelector('#dissel');if(d){d.disabled=!SEL.size;d.textContent=`고른 장비 ${SEL.size}개 분해`}return}
  if(e.target.closest('#selclr')){SEL=new Set();go();return}
  if(e.target.closest('#dissel')){disFlow([...SEL],()=>{SEL=new Set();go()});return}
  if((b=e.target.closest('[data-look]'))){const [sl,id]=b.dataset.look.split(':'),rw=x.rewardsGot().find(q=>q.id===id);if(!rw||LEARN.REWARD_SLOT[rw.k]!==sl)return;const L=r.look;
   if(L[sl]===id){delete L[sl];x.toast(`${rw.n} 해제`)}else{L[sl]=id;x.toast(`${rw.ic} ${rw.n} 사용!`)}x.save();x.sfx('ok');go();return}
  if((b=e.target.closest('[data-on]'))){const u=+b.dataset.on,it=r.inv.find(i=>i.u===u);if(!it)return;const d=x.itemDef(it.k);if(!d||d.slot==='weapon'&&d.cls!==r.cls)return;const hp0=r.hp;r.eq[d.slot]=u;r.hp=Math.min(hp0,x.pstats().maxHp);x.noteSets();x.save();x.sfx('ok');go();x.toast(`${d.n} 장착!`);return}
  if((b=e.target.closest('[data-off]'))){const u=+b.dataset.off;for(const s in r.eq)if(r.eq[s]===u)delete r.eq[s];r.hp=Math.min(r.hp,x.pstats().maxHp);x.save();x.sfx('flip');go();return}
  if((b=e.target.closest('[data-lock]'))){const it=r.inv.find(i=>i.u===+b.dataset.lock);if(!it)return;if(it.lk)delete it.lk;else it.lk=1;x.save();x.sfx('flip');go();return}
  if((b=e.target.closest('[data-goenh]'))){x.go(()=>smith('enh',+b.dataset.goenh));return}
  if((b=e.target.closest('[data-sell]'))){if(b.disabled)return;const u=+b.dataset.sell,idx=r.inv.findIndex(i=>i.u===u);if(idx<0)return;const it=r.inv[idx];if(it.lk||Object.values(r.eq).includes(u))return;b.disabled=true;const d=x.itemDef(it.k);
   r.inv.splice(idx,1);x.addCoins(Math.floor(d.price/2));r.hp=Math.min(r.hp,x.pstats().maxHp);x.save();x.sfx('ok');go();x.toast(`${d.n}을(를) ${Math.floor(d.price/2)}코인에 팔았어요.`);return}
  if((b=e.target.closest('[data-use]'))){const k=b.dataset.use,P=x.POTIONS[k],ps=x.pstats();if(!(r.pot[k]>0))return;if(!P.def&&r.hp>=ps.maxHp){x.toast('체력이 이미 가득해요!');return}
   r.pot[k]--;r.potUsed++;if(P.def)r.defBuff=Math.min(9,(r.defBuff||0)+P.turns);else x.healHp(P.full?ps.maxHp:Math.round(P.heal*(1+ps.pot/100)));x.save();x.sfx('ok');go();x.toast(P.def?'방어 물약! 다음 반격 3번 방어력 +5':'체력을 회복했어요!');return}
 });
 x.view.querySelectorAll('[data-f]').forEach(sel=>sel.onchange=()=>{F[sel.dataset.f]=sel.value;x.go(()=>inv(tab))});
}
function setPanel(){const x=X(),r=R();if(!r.cls)return '';const S=window.BP_SETS,ev=S.evaluate(r,x.uDef),by=S.count(r,x.uDef);
 return `<details class="setv"><summary>🛡️ 직업 세트 보기 ${ev.act.length?`(${ev.act.map(a=>`${a.n} ${a.cnt}/8`).join(', ')})`:''}</summary>${S.SETS.filter(s=>s.cls===r.cls).map(s=>{const n=(by[s.g]||[]).length;
  return `<div style="text-align:left;margin:6px 0"><b>${x.esc(s.n)}</b> <small>(${s.tn} · ${x.GRADES[s.g]} 등급 8부위)</small> <b>${n}/8</b>${r.dex.set[s.id]?' · 완성 기록 ✓':''}<br><small>${S.desc(s).map(([k,t])=>`<span style="${n>=k?'color:#1a9a4a;font-weight:700':'color:#888'}">${k}부위: ${t}</span>`).join(' · ')}</small></div>`}).join('')}<p class="note2">다른 직업 무기·장착하지 않은 장비는 세지 않아요. 세트도 공격 숫자는 바꾸지 않아요.</p></details>`}
/* 분해: 미리보기 → (높은 등급은 한 번 더 확인) → 한 번만 */
function disFlow(uids,done){const x=X(),C=window.BP_CRAFT,ctx={S:x.S,itemDef:x.itemDef};const pv=C.preview(ctx,uids);if(!uids.length)return;
 if(pv.bad.length){x.toast('장착 중이거나 잠근 장비는 분해할 수 없어요');return}
 const tx=nn();modal(`<h3>장비 ${uids.length}개 분해</h3><p style="margin:0">분해하면 장비가 사라지고 아래 재료를 받아요. 코인은 받지 않아요.</p><div>${chips(pv.out)}</div>${pv.confirm?'<p style="margin:0;color:#d33"><b>높은 등급(신화 이상)이나 +7 이상 강화 장비가 있어요. 정말 분해할까요?</b></p>':''}
  <div class="row"><button class="go red" data-x="do">분해하기</button><button class="go alt" data-x="no">그만두기</button></div>`,a=>{if(a!=='do')return;const r=C.dismantle(ctx,uids,tx,true);
   if(result(r)){modal(`<h3>분해 완료!</h3><p style="margin:0">${r.n}개를 분해했어요.</p><div>${chips(r.out)}</div><div class="row"><button class="go" data-x="ok">좋아요</button></div>`);done()}})}

/* ---------- 대장간 ---------- */
let SM={g:null,cat:'gear',sel:null};
function smith(tab,sel){const x=X();x.rpgInit();const r=R();tab=tab||'craft';if(sel!=null)SM.sel=sel;const C=window.BP_CRAFT,EN=window.BP_ENH;let body='';
 if(tab==='craft'){const cats=[['gear','장비'],['mat','재료·강화석'],['pet','펫 알']];const all=C.recipes().filter(q=>q.kind===SM.cat);
  let L=all;if(SM.cat==='gear'){const gs=[2,3,4,5,6,7,8,9];if(SM.g==null){SM.g=gs.filter(g=>r.cleared>=x.GRADE_NEED[g]).pop()||2}
   L=all.filter(q=>q.g===SM.g&&(q.slot!=='weapon'||q.out.item.split(':')[1]===r.cls));
   body+=`<div class="tabs">${gs.map(g=>`<button data-sg="${g}" class="${SM.g===g?'on':''}" style="border-color:${x.GRADE_COL[g]}">${x.GRADES[g]}${r.cleared>=x.GRADE_NEED[g]?'':' 🔒'}</button>`).join('')}</div>`}
  body=tabs(SM.cat,cats,'scat')+body+`<div class="grid">${L.map(q=>{const un=C.unlocked(r,q),d=q.out.item?x.itemDef(q.out.item):null,m=q.out.mat?I().MATS[q.out.mat]:null,pt=q.out.pet?window.BP_PETS.def(q.out.pet):null,ok=un&&x.S.coins>=q.coins&&E().has(r,q.mats);
   return `<div class="c19${un?'':' lock'}">${d?`<canvas data-ic="${d.key}" style="width:54px;height:54px"></canvas>`:''}<h4>${d?`${x.GRADES[d.g]} ${x.esc(d.n)}`:m?`${m.ic} ${m.n} ×${q.out.n}`:`${pt.ic} ${pt.n}의 알`}</h4>${d?`<span class="small2">${x.statText(d)}</span>`:''}
    <div>${chips(q.mats,r.mats)}</div><span class="small2">🪙 ${q.coins}${un?'':` · 🔒 ${q.src} 열려요`}</span><button class="ibtn y" data-craft="${q.id}" data-tx="${nn()}"${ok?'':' disabled'}>만들기</button></div>`}).join('')}</div>
   <p class="note2">만들기는 언제나 성공해요. 빨간 재료를 누르면 어디서 얻는지 알려 줘요.</p>`}
 else if(tab==='enh'){const eqU=new Set(Object.values(r.eq)),L=r.inv.filter(it=>x.itemDef(it.k)).sort((a,b)=>(eqU.has(b.u)-eqU.has(a.u))||(x.itemDef(b.k).g-x.itemDef(a.k).g));
  if(SM.sel==null||!r.inv.some(i=>i.u===SM.sel))SM.sel=(L[0]||{}).u;const it=r.inv.find(i=>i.u===SM.sel);
  if(it){const d=x.itemDef(it.k),L0=it.e|0;d.e=L0;const nd=Object.assign({},d,{e:Math.min(15,L0+1)}),c=EN.cost(L0,d.g),ti=EN.tier(L0+1)>EN.tier(L0)?EN.TIER_N[EN.tier(L0+1)]:'';
   body+=`<div class="panel"><div class="twocol"><div><canvas data-ic="${d.key}" style="width:70px;height:70px"></canvas><h3 style="margin:0">${x.esc(d.n)} <span class="enhb">+${L0}</span></h3><p class="small2">${stTxt(fullSt(d))||'-'}</p></div>
    <div>${L0>=15?'<p class="ench">최대 강화 +15 ✨</p>':`<p class="ench">+${L0} → <b>+${L0+1}</b></p><p class="small2">강화 후: ${stTxt(fullSt(nd))}${d.slot==='weapon'?' · 공격 숫자는 그대로':''}</p>${ti?`<p style="margin:0"><b>✨ 새 모습: ${ti}</b></p>`:''}
     <div>${chips(c.mats,r.mats)}</div><p style="margin:2px 0">🪙 ${c.coins} <small>(가진 코인 ${x.S.coins})</small></p><button class="go" data-enh="${it.u}" data-tx="${nn()}"${x.S.coins>=c.coins&&E().has(r,c.mats)?'':' disabled'}>강화하기 (100% 성공)</button>`}</div></div>
    <p class="note2">강화는 실패하거나 부서지지 않아요. +7 무기 빛, +10 오라, +13 전설의 모습, +15 최대 효과. 강화해도 지금 체력은 그대로예요.</p></div>`}
  body+=`<div class="items">${L.slice(0,120).map(q=>{const d=x.itemDef(q.k);return `<button class="item${q.u===SM.sel?' eq':''}" style="--gc:${x.GRADE_COL[d.g]};text-align:left" data-sel="${q.u}"><canvas data-ic="${d.key}"></canvas><span><span class="gr">${x.GRADES[d.g]} ${x.SLOT_N[d.slot]}${eqU.has(q.u)?' · 장착 중':''}</span><br><b>${x.esc(d.n)}</b>${q.e?`<span class="enhb">+${q.e}</span>`:''}</span></button>`}).join('')}</div>`}
 else{SM.dsel=SM.dsel||new Set();const eqU=new Set(Object.values(r.eq)),L=r.inv.filter(it=>x.itemDef(it.k)&&!eqU.has(it.u));
  body=`<p class="note2">장착 중이거나 🔒 잠근 장비는 분해할 수 없어요. 분해는 코인을 주지 않고 강화석·제작 결정을 줘요. 강화한 장비는 강화 재료의 절반을 돌려받아요.</p><div class="row" style="justify-content:flex-start"><button class="go alt" id="dis2"${SM.dsel.size?'':' disabled'}>고른 장비 ${SM.dsel.size}개 분해</button></div>
  <div class="items">${L.map(it=>{const d=x.itemDef(it.k),out=C.disOut(d,it.e|0);return `<div class="item" style="--gc:${x.GRADE_COL[d.g]}">${it.lk?'<span>🔒</span>':`<input type="checkbox" class="pick" data-dpick="${it.u}"${SM.dsel.has(it.u)?' checked':''} aria-label="고르기">`}<canvas data-ic="${d.key}"></canvas><span><span class="gr">${x.GRADES[d.g]} ${x.SLOT_N[d.slot]}</span><br><b>${x.esc(d.n)}</b>${it.e?`<span class="enhb">+${it.e}</span>`:''}</span><span class="st">${chips(out)}</span></div>`}).join('')||'<p class="note2">분해할 장비가 없어요.</p>'}</div>`}
 x.view.innerHTML=head('대장간')+`<div class="say">${x.owl()}<div class="bubble" id="ask">${tab==='craft'?'재료를 모으면 무엇이든 만들어 줄게! 확률 같은 건 없어.':tab==='enh'?'강화는 언제나 성공이야. 무기 숫자는 그대로, 반짝임은 더 멋지게!':'안 쓰는 장비를 녹여서 재료로 바꿔 줄게.'}</div></div>`+tabs(tab,[['craft','제작'],['enh','강화'],['dis','분해']])+body+'</section>';
 const ctx={S:x.S,itemDef:x.itemDef,spendCoins:x.spendCoins,unlockPet:id=>window.BP_PETS.unlock(R(),id)};
 after(e=>{let b;const re=()=>x.go(()=>smith(tab));
  if((b=e.target.closest('[data-tab]'))){x.go(()=>smith(b.dataset.tab));return}
  if((b=e.target.closest('[data-scat]'))){SM.cat=b.dataset.scat;re();return}
  if((b=e.target.closest('[data-sg]'))){SM.g=+b.dataset.sg;re();return}
  if((b=e.target.closest('[data-sel]'))){SM.sel=+b.dataset.sel;re();return}
  if((b=e.target.closest('[data-craft]'))){if(b.disabled)return;b.disabled=true;const res=window.BP_CRAFT.craft(ctx,b.dataset.craft,b.dataset.tx);if(res.ok)window.BP_QUESTS.bump(R(),'craft',1,'w');
   if(result(res,res.ok?`${res.r.out.item?x.itemDef(res.r.out.item).n:res.r.out.mat?I().MATS[res.r.out.mat].n:'청룡의 알'}을(를) 만들었어요!`:'')){x.confetti();re()}else b.disabled=false;return}
  if((b=e.target.closest('[data-enh]'))){if(b.disabled)return;b.disabled=true;const res=window.BP_ENH.enhance(Object.assign({},ctx,{onDone:()=>window.BP_QUESTS.bump(R(),'enh',1,'d')}),+b.dataset.enh,b.dataset.tx);
   if(result(res,res.ok?`강화 성공! +${res.to}${res.tierUp?` · ${res.tierUp}!`:''}`:'')){if(res.tierUp)x.confetti();re()}else b.disabled=false;return}
  if((b=e.target.closest('[data-dpick]'))){const u=+b.dataset.dpick;if(b.checked)SM.dsel.add(u);else SM.dsel.delete(u);const d=x.view.querySelector('#dis2');if(d){d.disabled=!SM.dsel.size;d.textContent=`고른 장비 ${SM.dsel.size}개 분해`}return}
  if(e.target.closest('#dis2')){disFlow([...SM.dsel],()=>{SM.dsel=new Set();re()});return}
 });
}

/* ---------- 펫의 집 ---------- */
function pets(){const x=X();x.rpgInit();const r=R();const P=window.BP_PETS;const act=r.look.pet;
 x.view.innerHTML=head('펫의 집')+`<div class="say">${x.owl()}<div class="bubble" id="ask">펫은 미니게임을 할 때마다 자라요. 같이 다니는 펫이 경험치를 받아요! 펫은 싸우지 않고 정답도 알려 주지 않아요.</div></div>
 <div class="grid sm">${P.PETS.map(p=>{const o=r.pets[p.id];if(!o)return `<div class="c19 lock"><canvas class="cv19" data-pet="${p.id}" data-sil="1"></canvas><h4>??? ${p.ic}</h4><span class="small2">🔒 ${x.esc(p.how)}</span></div>`;
  const s=P.stage(o.lv),nd=o.lv>=P.MAXLV?1:P.need(o.lv);return `<div class="c19${act===p.id?' on':''}"><canvas class="cv19" data-pet="${p.id}" data-stg="${s.k}"></canvas><h4>${p.ic} ${p.n}</h4><span class="small2">${s.n}${o.lv?` · Lv ${o.lv}`:''} · ${x.esc(p.pers)}</span>
   <div class="bar2" title="경험치"><i style="width:${o.lv>=P.MAXLV?100:Math.round(o.exp/nd*100)}%"></i></div><span class="small2">${o.lv>=P.MAXLV?'다 자랐어요! ✨':`다음까지 ${nd-o.exp}`}</span>
   ${act===p.id?`<button class="ibtn" data-poff="${p.id}">쉬게 하기</button>`:`<button class="ibtn g" data-pon="${p.id}">같이 다니기</button>`}</div>`}).join('')}</div>
 <p class="note2">알 → 아기(Lv1~10) → 성장기(Lv11~20) → 어른(Lv21~30). 펫은 아프거나 사라지지 않아요. 미니게임 한 판: 별 1개마다 8 + 4 (별이 없어도 2).</p></section>`;
 paintPets();
 after(e=>{let b;
  if((b=e.target.closest('[data-pon]'))){const id=b.dataset.pon;if(!r.pets[id])return;r.look.pet=id;x.save();x.sfx('ok');x.go(pets);x.toast(`${window.BP_PETS.def(id).n}와(과) 같이 다녀요!`);return}
  if((b=e.target.closest('[data-poff]'))){delete r.look.pet;x.save();x.sfx('flip');x.go(pets)}});
}
function paintPets(root){(root||X().view).querySelectorAll('canvas[data-pet]').forEach(cv=>{const d=window.devicePixelRatio||1,w=cv.clientWidth||96,h=cv.clientHeight||96;cv.width=w*d;cv.height=h*d;const c=cv.getContext('2d');c.scale(d,d);
 const k=w/96*1.5;c.save();c.translate(w/2+46*k,h/2+118*k);c.scale(k,k);
 if(cv.dataset.sil){c.globalAlpha=.25}X().drawPet(c,cv.dataset.pet,1,'idle',cv.dataset.stg||'baby');c.restore()})}

/* ---------- 모험가 길드 ---------- */
function guild(){const x=X();x.rpgInit();const r=R();const Q=window.BP_QUESTS;
 const row=(q,w)=>{const s=Q.state(r,q,w);return `<div class="ach${s.got?' done':''}"><span><b>${q.n}</b><small>보상 ${Q.rwText(q.rw)}</small></span>${s.got?'<span class="prog">받음 ✓</span>':s.ok?`<button class="ibtn y" data-gq="${q.id}" data-tx="${nn()}">받기</button>`:`<span class="prog">${s.v} / ${q.goal}</span>`}</div>`};
 x.view.innerHTML=head('모험가 길드')+`<div class="say">${x.owl()}<div class="bubble" id="ask">퀘스트는 하고 싶을 때만 해도 괜찮아. 빠져도 벌칙은 없어!</div></div>
 <div class="panel"><h3>오늘의 퀘스트</h3><div class="achs">${x.QUESTS.map(q=>{const v=Math.min(q.goal,r.daily[q.key]||0),got=r.daily.got[q.id],ok=v>=q.goal;return `<div class="ach${got?' done':''}"><span><b>${q.n}</b><small>보상 🪙 ${q.r}</small></span>${got?'<span class="prog">받음 ✓</span>':ok?`<button class="ibtn y" data-oq="${q.id}">받기</button>`:`<span class="prog">${v} / ${q.goal}</span>`}</div>`}).join('')}${Q.DAILY.map(q=>row(q,false)).join('')}</div></div>
 <div class="panel"><h3>이번 주 퀘스트 <small class="note2">(월요일에 새로 시작)</small></h3><div class="achs">${Q.WEEKLY.map(q=>row(q,true)).join('')}</div></div>
 <div class="panel"><h3>길드 칭호 <small class="note2">주간 퀘스트 보상 받은 횟수 ${r.guild.wdone}</small></h3><p>${Q.TITLES.map(t=>`<span class="mchip" style="--mc:${r.cos.title[t.id]?'#ffcf4a':'#ccc'}">${t.ic} ${t.n} ${r.cos.title[t.id]?'✓':`(${t.need}번)`}</span>`).join('')}</p>
 ${titlePick()}</div><div class="row"><button class="go alt" data-nav="ach">업적 보기</button></div></section>`;
 const ctx={S:x.S,addCoins:x.addCoins,petExp:n=>x.petExp(n)};
 after(e=>{let b;
  if((b=e.target.closest('[data-gq]'))){if(b.disabled)return;b.disabled=true;const res=Q.claim(ctx,b.dataset.gq,b.dataset.tx);if(result(res,res.ok?`퀘스트 보상! ${Q.rwText(res.q.rw)}`:'')){if(res.title)x.confetti();x.go(guild)}return}
  if((b=e.target.closest('[data-oq]'))){const q=x.QUESTS.find(z=>z.id===b.dataset.oq);if(!q||r.daily.got[q.id]||(r.daily[q.key]||0)<q.goal)return;r.daily.got[q.id]=1;x.addCoins(q.r);x.save();x.sfx('win');x.go(guild);x.toast(`퀘스트 완료! ${q.r}코인을 받았어요.`);return}
  if((b=e.target.closest('[data-ttl]'))){const id=b.dataset.ttl;if(id&&!r.cos.title[id])return;if(id)r.look.title=id;else delete r.look.title;x.save();x.sfx('ok');x.go(guild)}});
}
function titlePick(){const x=X(),r=R(),ts=x.extraTitles().filter(t=>r.cos.title[t.id]);if(!ts.length)return '';
 return `<div class="lookrow"><b>칭호 달기</b><div class="lookopts">${ts.map(t=>`<button class="ibtn${r.look.title===t.id?' g':''}" data-ttl="${t.id}">${t.ic} ${x.esc(t.n)}</button>`).join('')}</div></div>`}

/* ---------- 모험 박물관 ---------- */
const ATK_N={lunge:'달려들기',hop:'통통 뛰어 몸통 박치기',sting:'날아와 쏘기',slam:'내려치기',charge:'돌진',spore:'가루 뿌리기',roots:'뿌리 찌르기',breath:'브레스'};
let MU={cat:'monster',reg:0};
function museum(cat){const x=X();x.rpgInit();const r=R();if(cat)MU.cat=cat;const D=window.BP_DEX,ctx={S:x.S,MONSTERS:x.MONSTERS,itemDef:x.itemDef,addCoins:x.addCoins};
 const [a,b,seen]=D.progress(r,MU.cat,ctx),pc=D.pct(a,b);let body='';
 const mon=m=>{const k=r.kills[m.st]|0,s=r.seen[m.st];return `<div class="c19${s?'':' lock'}"><canvas data-mon="${m.st}"${s?'':' data-sil="1"'} style="width:84px;height:84px;align-self:center"></canvas><h4>${s?x.esc(m.n):'???'}${m.boss?' 👑':''}</h4>
  <span class="small2">${x.regionOf(m.st).n} · ${m.st}단계 · ${k?`처치 ${k}번`:s?'만남 (아직 못 물리침)':'아직 못 만났어요'}</span>${s?`<span class="small2">체력 ${m.hp[0]}~${m.hp[1]} · 공격 ${m.atk} · ${ATK_N[m.atkType]||'공격'}</span><span class="small2">드롭: ${window.BP_LOOT.text(m.st,!!m.boss).join(' · ')}</span>`:''}</div>`};
 if(MU.cat==='monster'){const G=x.REGIONS;body=`<div class="regions">${G.map((g,i)=>`<button class="reg on${i===MU.reg?' sel':''}" data-mreg="${i}">${g.n}</button>`).join('')}</div><div class="grid">${x.MONSTERS.slice(G[MU.reg].from,G[MU.reg].to+1).map(mon).join('')}</div>`}
 else if(MU.cat==='boss')body=`<div class="grid">${x.MONSTERS.filter(m=>m&&m.boss).map(mon).join('')}</div><p class="note2">보스 첫 처치 보상: ${window.BP_LOOT.text?'지역 재료 ×5 · 희귀 재료 ×3 · 강화석 ×4 · 제작 결정 ×2 (한 번만)':''}</p>`;
 else if(MU.cat==='equip'){const all=D.allEquip();body=`<div class="items">${all.map(k=>{const d=x.itemDef(k),g=r.dex.eq[k];return `<div class="item${g?'':' lock'}" style="--gc:${x.GRADE_COL[d.g]}"><canvas data-ic="${k}"${g?'':' style="opacity:.25"'}></canvas><span><span class="gr">${x.GRADES[d.g]} ${x.SLOT_N[d.slot]}${d.cls?' · '+x.CLASSES[d.cls].n:''}</span><br><b>${g?x.esc(d.n):'???'}</b></span></div>`}).join('')}</div>`}
 else if(MU.cat==='material')body=`<div class="panel">${I().MAT_KEYS.map(k=>{const m=I().MATS[k];return r.dex.mat[k]?`<span class="mchip" style="--mc:${m.col}" data-mat="${k}"><i>${m.ic}</i>${m.n}</span>`:`<span class="mchip" style="--mc:#ccc" data-mat="${k}"><i>❔</i>???</span>`}).join('')}<p class="note2">누르면 얻는 곳을 알려 줘요.</p></div>`;
 else if(MU.cat==='pet')body=`<div class="grid sm">${window.BP_PETS.PETS.map(p=>{const o=r.pets[p.id];return `<div class="c19${o?'':' lock'}"><canvas class="cv19" data-pet="${p.id}"${o?` data-stg="${window.BP_PETS.stage(o.lv).k}"`:' data-sil="1"'}></canvas><h4>${o?p.ic+' '+p.n:'???'}</h4><span class="small2">${x.esc(p.how)}</span></div>`}).join('')}</div>`;
 else if(MU.cat==='set')body=`<div class="grid">${window.BP_SETS.SETS.map(s=>`<div class="c19${r.dex.set[s.id]?'':' lock'}"><h4>${r.dex.set[s.id]?'✓ ':''}${x.esc(s.n)}</h4><span class="small2">${s.tn} · ${x.GRADES[s.g]} 등급 8부위</span><span class="small2">${window.BP_SETS.desc(s).map(([k,t])=>`${k}부위: ${t}`).join('<br>')}</span></div>`).join('')}</div>`;
 else body=`<div class="grid">${x.REGIONS.map((g,i)=>{const cl=r.cleared>=g.to,s=E().SHOP_COS[i];return `<div class="c19${cl?'':' lock'}"><h4>${cl?'★ ':''}${g.n}</h4><span class="small2">${g.from}~${g.to}단계 · 재료: ${I().REGION_MATS[i].map(k=>I().MATS[k].n).join(', ')}</span><span class="small2">기념품: ${r.sou['s'+i]?`${s.sou[0]} ${s.sou[1]}`:'아직 없음'}</span></div>`}).join('')}</div>`;
 const steps=D.STEPS.map(s=>{const got=r.dex.rw[MU.cat+':'+s],ok=pc>=s,rw=D.reward(MU.cat,s);return got?`<span class="mchip" style="--mc:#7cd36a">${s}% 받음 ✓</span>`:ok?`<button class="ibtn y" data-drw="${s}" data-tx="${nn()}">${s}% 보상 받기</button>`:`<span class="mchip" style="--mc:#ccc">${s}% · 🪙 ${rw.coins}${rw.title?' + 칭호':''}</span>`}).join('');
 x.view.innerHTML=head('모험 박물관')+tabs(MU.cat,D.CATS.map(([k,n,ic])=>[k,`${ic} ${n}`]),'mcat')+`<div class="panel"><h3>${D.CATS.find(c=>c[0]===MU.cat)[1]} 수집 ${a} / ${b} (${pc}%)${seen!=null?` · 만난 수 ${seen}`:''}</h3><div class="bar2"><i style="width:${pc}%"></i></div><div class="row" style="justify-content:flex-start;flex-wrap:wrap">${steps}</div></div>`+body+'</section>';
 paintPets();
 after(e=>{let q;if((q=e.target.closest('[data-mcat]'))){x.go(()=>museum(q.dataset.mcat));return}if((q=e.target.closest('[data-mreg]'))){MU.reg=+q.dataset.mreg;x.go(()=>museum());return}
  if((q=e.target.closest('[data-drw]'))){if(q.disabled)return;q.disabled=true;const res=D.claim(ctx,MU.cat,+q.dataset.drw,q.dataset.tx);if(result(res,res.ok?`수집 보상! 🪙 ${res.rw.coins}${res.rw.title?` · 칭호 ${res.rw.title.n}`:''}`:'')){x.confetti();x.go(()=>museum())}}});
}

/* ---------- 지역 상점 ---------- */
let RS=null;
function rshop(ri){const x=X();x.rpgInit();const r=R();const G=x.REGIONS;if(ri!=null)RS=ri;if(RS==null||!E().shopOpen(r,RS)){RS=null;for(let i=G.length-1;i>=0;i--)if(E().shopOpen(r,i)){RS=i;break}}
 let body=`<div class="regions">${G.map((g,i)=>{const o=E().shopOpen(r,i);return `<button class="reg ${o?'on':'lock'}${i===RS?' sel':''}" data-rs="${i}">${o?'':'🔒 '}${g.n}</button>`}).join('')}</div>`;
 if(RS==null)body+=`<div class="panel"><p>지역 상점은 그 지역 보스를 처음 물리치면 열려요. 10단계 고블린 킹을 물리치면 초보자의 숲 상점이 열려요!</p></div>`;
 else{const L=E().regionShop(RS);body+=`<div class="panel"><h3>${G[RS].n} 상점 <small class="note2">가진 코인 🪙 ${x.S.coins}</small></h3><p class="note2">재료·강화석은 언제나 무제한으로 같은 값이에요. 진행에 꼭 필요한 물건은 운이나 한정 판매에 맡기지 않아요.</p></div><div class="grid">`+L.map((it,i)=>{
   if(it.kind==='mat'){const m=I().MATS[it.id];return `<div class="c19"><h4>${m.ic} ${m.n}</h4><span class="small2">가진 개수 ${r.mats[it.id]||0}</span><div class="row">${[1,5].map(n=>`<button class="ibtn y" data-rb="${i}" data-n="${n}" data-tx="${nn()}"${x.S.coins<it.price*n?' disabled':''}>${n}개 🪙 ${it.price*n}</button>`).join('')}</div></div>`}
   if(it.kind==='gear'){const keys=[`weapon:${r.cls}:${it.g}`,'armor','shield','helm','gloves','boots','neck','ring'].map(k=>k.includes(':')?k:`${k}:${it.g}`);
    return keys.map(k=>{const d=x.itemDef(k),lock=r.cleared<x.GRADE_NEED[d.g];return `<div class="c19" style="border-color:${x.GRADE_COL[d.g]}"><canvas data-ic="${k}" style="width:54px;height:54px"></canvas><h4>${x.GRADES[d.g]} ${x.esc(d.n)}</h4><span class="small2">${x.statText(d)}</span>${lock?`<span class="small2">🔒 ${x.GRADE_NEED[d.g]}단계를 깨면</span>`:`<button class="ibtn y" data-gb="${k}" data-tx="${nn()}"${x.S.coins<d.price?' disabled':''}>🪙 ${d.price} 사기</button>`}</div>`}).join('')}
   const own=it.kind==='deco'?r.deco[it.id]:it.kind==='sou'?r.sou[it.id]:r.cos[it.kind][it.id],use=it.kind==='wlook'||it.kind==='plook',on=use&&r.look[it.kind]===it.id;
   const kn={deco:'마을 장식',sou:'기념품',wlook:'무기 모습',plook:'펫 꾸미기'}[it.kind];
   return `<div class="c19"><h4>${it.ic||`<span style="display:inline-block;width:18px;height:18px;border-radius:50%;border:2px solid #2b2140;background:${it.col==='rainbow'?'linear-gradient(90deg,red,orange,yellow,green,blue,violet)':it.col}"></span>`} ${x.esc(it.n)}</h4><span class="small2">${kn} · 모습만 바뀌어요</span>${own?(use?`<button class="ibtn${on?' g':''}" data-cuse="${it.kind}:${it.id}">${on?'사용 중 ✓ (끄기)':'사용하기'}</button>`:'<span class="small2">가지고 있어요 ✓</span>'):`<button class="ibtn y" data-rb="${i}" data-n="1" data-tx="${nn()}"${x.S.coins<it.price?' disabled':''}>🪙 ${it.price} 사기</button>`}</div>`}).join('')+'</div>'}
 x.view.innerHTML=head('지역 상점','shop')+body+'</section>';
 after(e=>{let b;if((b=e.target.closest('[data-rs]'))){const i=+b.dataset.rs;if(!E().shopOpen(r,i)){x.shake(b);x.say(`${G[i].to}단계 보스를 물리치면 열려요.`);return}x.go(()=>rshop(i));return}
  if((b=e.target.closest('[data-rb]'))){if(b.disabled)return;b.disabled=true;const it=E().regionShop(RS)[+b.dataset.rb],n=+b.dataset.n||1;
   const res=E().txn(x.S,b.dataset.tx,()=>{const rr=R();if(!it||!E().shopOpen(rr,RS))return {ok:false,why:'아직 열리지 않았어요'};
    if(it.kind!=='mat'){const box=it.kind==='deco'?rr.deco:it.kind==='sou'?rr.sou:rr.cos[it.kind];if(box[it.id])return {ok:false,why:'이미 가지고 있어요'};if(!x.spendCoins(it.price))return {ok:false,why:'코인이 모자라요'};box[it.id]=1;if(it.kind==='wlook'||it.kind==='plook')rr.look[it.kind]=it.id;return {ok:true}}
    if(!x.spendCoins(it.price*n))return {ok:false,why:'코인이 모자라요'};E().give(rr,{[it.id]:n});return {ok:true}});
   if(result(res,res.ok?'샀어요!':''))x.go(()=>rshop());else b.disabled=false;return}
  if((b=e.target.closest('[data-gb]'))){if(b.disabled)return;b.disabled=true;const k=b.dataset.gb,d=x.itemDef(k);
   const res=E().txn(x.S,b.dataset.tx,()=>{const rr=R();if(!d||rr.cleared<x.GRADE_NEED[d.g]||!E().shopOpen(rr,RS))return {ok:false,why:'아직 잠겨 있어요'};if(!x.spendCoins(d.price))return {ok:false,why:'코인이 모자라요'};rr.inv.push({u:rr.uid++,k});rr.dex.eq[k]=1;return {ok:true}});
   if(result(res,res.ok?`${d.n}을(를) 샀어요! 인벤토리에서 장착해요.`:''))x.go(()=>rshop());else b.disabled=false;return}
  if((b=e.target.closest('[data-cuse]'))){const [k,id]=b.dataset.cuse.split(':');if(!r.cos[k][id])return;if(r.look[k]===id)delete r.look[k];else r.look[k]=id;x.save();x.sfx('ok');x.go(()=>rshop())}});
}

/* ---------- 전설의 문 (100단계 이후) ---------- */
function endgame(){const x=X();x.rpgInit();const r=R();const N=window.BP_END,Xe=r.end;
 if(!N.open(r)){x.view.innerHTML=head('전설의 문','adv')+`<div class="panel"><p>100단계 드래곤 왕을 물리치면 보스 러시 · 시련의 탑 · 전설의 몬스터가 열려요!</p></div></section>`;after(()=>{});return}
 const M=x.MONSTERS,nb=Xe.tower.best+1;
 x.view.innerHTML=head('전설의 문','town')+`<div class="say">${x.owl()}<div class="bubble" id="ask">여기는 100단계를 깬 전설의 용사만 올 수 있어! 싸울 때마다 모험 별 ⭐ 5개가 들어 (지금 ⭐ ${r.hstar}개).</div></div>
 <div class="panel"><h3>⚔️ 보스 러시</h3><p style="margin:0">지역 보스 10마리를 차례로 물리쳐요. 진행은 저장돼서 언제든 이어서 할 수 있어요. 완주 ${Xe.rush.clears}번.</p><div class="bar2"><i style="width:${Xe.rush.i*10}%"></i></div><p class="small2">다음: ${Xe.rush.i+1}번째 · ${x.esc(M[N.BOSSES[Xe.rush.i]].n)}</p><button class="go" data-rush="${Xe.rush.i}">도전 (⭐5)</button></div>
 <div class="panel"><h3>🗼 시련의 탑 (${Xe.tower.best} / ${N.FLOORS}층)</h3><p style="margin:0">기존 몬스터가 더 세게 반격해요. 체력 범위와 공격 숫자 규칙은 그대로예요. 10·25·50층 칭호!</p>
  ${nb<=N.FLOORS?`<button class="go" data-tower="${nb}">${nb}층 도전 (⭐5)</button>`:'<p><b>꼭대기까지 올랐어요! ✨</b></p>'}${Xe.tower.best?`<details><summary>지난 층 다시 하기 (증표 1개)</summary><div class="row" style="flex-wrap:wrap">${Array.from({length:Xe.tower.best},(_,i)=>`<button class="small" data-tower="${i+1}">${i+1}층</button>`).join('')}</div></details>`:''}</div>
 <div class="panel"><h3>🐉 전설의 몬스터</h3><div class="grid sm">${N.BOSSES.map((st,i)=>{const m=N.monster({kind:'legend',i},M),k=Xe.legend[i]|0;return `<div class="c19"><canvas data-mon="${st}" style="width:70px;height:70px;align-self:center;filter:drop-shadow(0 0 6px gold)"></canvas><h4>${x.esc(m.n)}</h4><span class="small2">체력 ${m.hp[0]}~${m.hp[1]} · 공격 ${m.atk}${k?` · 처치 ${k}번`:''}</span><button class="ibtn y" data-leg="${i}">도전 (⭐5)</button></div>`}).join('')}</div><p class="note2">처음 물리치면 전설의 정수 ×3, 다시 물리쳐도 ×1 확정. 창조 장비를 만들 때 써요.</p></div>
 <div class="panel"><h3>🗼 시련의 증표 교환 <small class="note2">가진 증표 ${r.mats.tower||0}</small></h3><div class="row" style="flex-wrap:wrap">${N.TOKEN_SHOP.map(t=>`<button class="ibtn y" data-tok="${t.id}" data-tx="${nn()}"${(r.mats.tower||0)<t.cost?' disabled':''}>${t.n} (증표 ${t.cost})</button>`).join('')}</div></div></section>`;
 after(e=>{let b;const B=(st,mode)=>x.go(()=>x.battle(st,false,mode));
  if((b=e.target.closest('[data-rush]'))){const i=r.end.rush.i;B(N.BOSSES[i],{kind:'rush',i});return}
  if((b=e.target.closest('[data-tower]'))){const f=+b.dataset.tower;if(f>r.end.tower.best+1)return;B(f*2,{kind:'tower',f});return}
  if((b=e.target.closest('[data-leg]'))){const i=+b.dataset.leg;B(N.BOSSES[i],{kind:'legend',i});return}
  if((b=e.target.closest('[data-tok]'))){if(b.disabled)return;b.disabled=true;const res=N.trade({S:x.S},b.dataset.tok,b.dataset.tx);if(result(res,res.ok?`${res.t.n} 교환!`:''))x.go(endgame)}});
}
window.BP_UI={bldSvg,drawDeco,inv,smith,pets,guild,museum,rshop,endgame,paintPets,matInfo,disFlow};
})();
