/* 두뇌 RPG · 3차 시험 화면 (lab/rpg2-lab.html 전용). 운영 화면(index.html)에서 싣지 않는다. */
(function(){
'use strict';
const B=window.BP2,LAB=B.LAB,EQ=B.EQUIP,EB=B.EQUIP_BAG,D=B.DATA,ST=B.STORE,GR=B.GROWTH,SG=B.SUPER_GAUGE,KD=B.LAB_KINGDOM,JB=B.LAB_JOBS,EG=B.EQUIP_GEN;
const $=id=>document.getElementById(id),esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// 4차: 기본은 실제 플레이 (미니게임·방어 게이지로 판정). #diag 는 개발 진단 (결과 버튼) — 저장 이름 공간·IndexedDB 도 따로라 실제 플레이 저장에 진단 결과가 섞이지 않는다
const DIAG=/(^|[#&])diag\b/.test(location.hash);if(/(^|[#&])labtest\b/.test(location.hash))window.__R2TEST=true;
const L=LAB.open(DIAG?{prefix:'bp2lab-diag:',idbName:'brainpark-rpg2-lab-diag-ledger'}:{real:true});window.__lab={L,LAB,DIAG,get busy(){return UI.busy}};const LP=B.LAB_PLAY;
const UI={sel:null,busy:false,log:[],quest:new Set()};
const WHY={level:'레벨 부족',quest:'퀘스트 미완료',draft:'미확정',battle:'전투 중',gauge:'게이지 부족',stale:'다른 창에서 먼저 반영',equipped:'착용 중',broken:'손상','test-item':'시험 장비','not-in-bag':'가방에 없음','space-ls':'저장 공간 부족','space-idb':'저장 공간 부족',gold:'골드 부족',hall:'왕궁 레벨 필요',max:'최대 레벨',cls:'다른 직업 장비','drain-stuck':'저장 대기 중 문제 (다시 열기)','no-grade':'나올 수 있는 등급 없음'};
const why=w=>WHY[w]||w;
const say=m=>{UI.log.unshift(new Date().toLocaleTimeString()+' '+m);UI.log=UI.log.slice(0,40);$('log').innerHTML=UI.log.map(esc).join('<br>')};
async function run(f,label){if(UI.busy)return;UI.busy=true;try{const r=await f();if(r&&r.ok===false)say((label||'')+' 거부: '+why(r.why||'?'));else if(label)say(label+' 완료');return r}catch(e){say('오류: '+e.message)}finally{UI.busy=false;render()}}
/* 실제 플레이: 미니게임 → 판정 → 몬스터 차례면 이어서 방어 게이지. 한 번에 하나만 */
async function playRun(f,label){if(UI.busy)return;UI.busy=true;render();let r;try{r=await f();if(r&&r.ok===false){if(r.why!=='cancelled')say((label||'')+' 거부: '+why(r.why))}else if(r&&r.res)say(label+': '+(r.res.outcome==='success'?'성공':r.res.outcome==='weak'?'약한 공격':r.res.tier?B.DEF.tierName(r.res.tier):'실패'));
  for(let i=0;i<3&&r&&r.ok&&r.phase==='monster';i++){r=await LP.defend(L,$('mghost'));if(r&&r.ok)say('방어: '+(r.res&&r.res.tier?B.DEF.tierName(r.res.tier):'-'))}}
 catch(e){say('오류: '+e.message)}finally{UI.busy=false;render()}return r}
function ask(msg,strong){return new Promise(res=>{$('cmsg').innerHTML=msg;$('cyes').className=strong?'dng':'pri';$('confirm').style.display='flex';$('cyes').onclick=()=>{$('confirm').style.display='none';res(true)};$('cno').onclick=()=>{$('confirm').style.display='none';res(false)}})}
const gradeChip=g=>{const u=EB.GRADE_UI[g]||{n:g,col:'#888'};return `<span class="tag" style="color:${u.col}">${esc(u.n)}</span>`};
const slotName=s=>(D.EQUIP_SLOTS.find(x=>x[0]===s)||[s,s])[1];
const statLine=it=>(it.opts||[]).map(o=>`${esc(EB.STAT_UI[o.stat]||o.stat)} ${o.v}${/_pct$/.test(o.stat)?'%':''}`).join(', ');

function render(){const d=LAB.read(L);renderChar(d);renderBattle(d);renderBoxes(d);renderBag(d);renderEq(d);renderKingdom(d);renderJob(d)}
function renderChar(d){const el=$('char');
 if(!d||!d.cls){el.innerHTML='<p>기본 직업을 고르세요 (처음 한 번만, 바꿀 수 없음).</p><div class="row"><label>나이 (미니게임 난이도) <select id="age">'+[6,7,8,9,10].map(a=>`<option value="${a}" ${a===7?'selected':''}>${a}살</option>`).join('')+'</select></label></div><div class="row">'+D.CLASS_ORDER.map(c=>`<button data-c="${c}">${esc(D.CLASSES[c].n)}</button>`).join('')+'</div>';
  el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>run(()=>LAB.newChar(L,b.dataset.c,{age:+$('age').value}),'직업 선택'));return}
 const c=LAB.cfg(),mh=ST.maxHp(d),mm=ST.maxMp(d,c),f=EQ.finalStats(d,c),g=d.sg?d.sg.g:0;
 el.innerHTML=`<div class="row"><b>${esc(D.CLASSES[d.cls].n)}</b><span>Lv ${GR.levelOf(d)}</span><span class="muted">${d.labAge||7}살 난이도 · ${d.labReal?'실제 플레이':'진단'}</span><span>💰 ${d.gold} 골드</span></div>
 <div class="row">HP ${d.hp}/${mh}<div class="bar"><i style="width:${Math.round(100*(d.hp||0)/Math.max(1,mh))}%"></i></div></div>
 <div class="row">MP ${mm==null?'미정':(d.mp+'/'+mm)}</div>
 <div class="row">초필살기 ${g}/100<div class="bar"><i id="sgbar" style="width:${g}%;background:#f08a24"></i></div></div>
 <div class="muted">공격(무기 칸 합) ${f.weaponAtk} · 방어 ${f.def} · 장갑 공격력(배율 없이, 후보) ${f.totals.pending.glovesAtk} · 크리 피해 ${f.totals.unconnected.critical_damage_pct||0}%</div>`}
function renderBattle(d){const el=$('battle');if(!d||!d.cls){el.innerHTML='<p class="muted">캐릭터가 없어요.</p>';return}
 const v=LAB.battleView(L);
 if(!v||v.rec.end){el.innerHTML=(v&&v.rec.end?`<p>전투 결과: <b>${v.rec.end==='win'?'승리':'패배'}</b></p>`:'')+`<div class="row"><button class="pri" id="bstart">${d.labHunt&&!d.labHunt.done?'다음 전투':'사냥 시작 (기본형 5전투)'}</button>${v&&v.rec.end?'<button id="bclose">결과 닫기</button>':''}</div><p class="muted">사냥 ${d.labHunt?(d.labHunt.at+'/'+d.labHunt.encounters.length):'-'}</p>`;
  $('bstart').onclick=()=>run(async()=>{if(v&&v.rec.end)await LAB.endBattle(L);return LAB.startBattle(L)},'전투 시작');if($('bclose'))$('bclose').onclick=()=>run(()=>LAB.endBattle(L),'결과 닫기');return}
 const Bt=v.B,ph=Bt.phase,n=v.n;
 const mons=Bt.mons.map(m=>`<div class="row"><span>${esc(m.n)} Lv${m.lv}</span><div class="bar"><i style="width:${Math.round(100*m.hp/m.maxHp)}%;background:#e5484d"></i></div><span>${m.hp}/${m.maxHp}</span></div>`).join('');
 let ctl='';
 if(!DIAG){const can=SG.canUse2(d.sg);
  if(ph==='player')ctl=v.rec.skills.filter(s=>s!==LAB.superId(d.cls)).map(s=>{const k=D.SKILL[s];const u=Bt.canUse(s);const mp=LAB.cfg().skillMp&&LAB.cfg().skillMp[k.cat];return `<button class="use" data-use="${s}" ${u.ok&&!UI.busy?'':'disabled'}>${esc(k.n)} <span class="muted">${esc(k.cat)}${mp!=null&&Bt.manaOn?' · MP '+mp:''}</span></button>`}).join('')+
   `<button class="pri" id="sup" ${can&&!UI.busy?'':'disabled'}>초필살기 (${can?'사용 가능':'게이지 100 필요'})</button><p class="muted">스킬을 누르면 미니게임이 열려요. 결과로 공격이 정해져요.</p>`;
  else if(ph==='monster')ctl='<p class="muted">몬스터 차례 — 방어 게이지가 열려요.</p><button id="defgo">방어하기</button>'}
 else{
 if(ph==='player'){ctl=v.rec.skills.filter(s=>s!==LAB.superId(d.cls)).map(s=>{const k=D.SKILL[s];const u=Bt.canUse(s);return `<div class="row"><span style="min-width:110px">${esc(k.n)}</span><button data-s="${s}" data-m="success" ${u.ok?'':'disabled'}>성공</button><button data-s="${s}" data-m="fail" ${u.ok?'':'disabled'}>실패</button></div>`}).join('');
  const can=SG.canUse2(d.sg);ctl+=`<div class="row"><b>초필살기</b><span class="muted">(${can?'사용 가능':'게이지 100 필요'}, MP 0, 필살기 미니게임)</span><button id="sup-s" ${can?'':'disabled'} class="pri">성공</button><button id="sup-f" ${can?'':'disabled'}>실패</button></div>`}
 else if(ph==='monster')ctl='<div class="row"><span>방어 결과:</span>'+['fail','slight','normal','good','great','evade'].map(t=>`<button data-t="${t}">${esc(B.DEF?B.DEF.tierName(t):t)}</button>`).join('')+'</div>';
 }
 el.innerHTML=`<p class="muted">전투 ${esc(v.rec.bid)} · 판정 ${n} · 내 HP ${Bt.player.hp}/${Bt.player.maxHp}${Bt.manaOn?' · MP '+Bt.player.mp+'/'+Bt.player.maxMp:''}</p>${mons}${ctl}`;
 el.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>playRun(()=>LP.attack(L,$('mghost'),{kind:'atk',skill:b.dataset.use}),'공격'));
 if($('sup'))$('sup').onclick=()=>playRun(()=>LP.attack(L,$('mghost'),{kind:'super'}),'초필살기');if($('defgo'))$('defgo').onclick=()=>playRun(()=>LP.defend(L,$('mghost')),'방어');
 el.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>run(()=>LAB.act(L,{kind:'atk',skill:b.dataset.s,mg:b.dataset.m},n,v.rec.bid),'공격'));
 el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>run(()=>LAB.act(L,{kind:'def',tier:b.dataset.t},n,v.rec.bid),'방어'));
 if($('sup-s'))$('sup-s').onclick=()=>run(()=>LAB.act(L,{kind:'super',mg:'success'},n,v.rec.bid),'초필살기');if($('sup-f'))$('sup-f').onclick=()=>run(()=>LAB.act(L,{kind:'super',mg:'fail'},n,v.rec.bid),'초필살기')}
function renderBoxes(d){const el=$('boxes');if(!d||!d.cls){el.innerHTML='';return}
 const list=(d.drops||[]).filter(x=>x&&x.bid);if(!list.length){el.innerHTML='<p class="muted">상자가 없어요. 몬스터를 잡으면 나와요 (기존 드롭률).</p>';return}
 el.innerHTML=list.map(x=>{const op=LAB.boxOpened(d,x.bid);return `<div class="row"><span>🎁 ${esc(x.kind)} Lv${x.lv} · ${esc(D.MONSTERS[x.from]?D.MONSTERS[x.from].n:x.from)}</span>${op?'<span class="muted">열림</span>':`<button data-b="${x.bid}">열기</button>`}</div>`}).join('');
 el.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>run(()=>LAB.openBox(L,b.dataset.b),'상자 열기'))}
function renderBag(d){const el=$('bag'),dt=$('detail');if(!d||!d.cls){el.innerHTML='';dt.innerHTML='';return}
 const f=$('filter');if(f.options.length<2)D.EQUIP_SLOTS.forEach(([s,n])=>f.add(new Option(n,s)));
 let bag=EB.sortBag(d.bag.filter(x=>x&&x.uid),$('sort').value,d);bag=EB.filterBag(bag,{slot:f.value||null,wearable:$('wearOnly').checked},d);
 const worn=new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));
 el.innerHTML=bag.length?bag.map(it=>`<div class="item ${UI.sel===it.uid?'sel':''}" data-u="${it.uid}" style="border-left-color:${(EB.GRADE_UI[it.grade]||{}).col}">${gradeChip(it.grade)}<span>${esc(slotName(it.slot))} Lv${it.lv}${it.cls?' · '+esc(D.CLASSES[it.cls].n):''}</span>${worn.has(it.uid)?'<span class="tag">착용</span>':''}</div>`).join(''):'<p class="muted">장비가 없어요.</p>';
 el.querySelectorAll('[data-u]').forEach(x=>x.onclick=()=>{UI.sel=x.dataset.u;render()});
 const it=UI.sel&&EQ.findItem(d,UI.sel);if(!it){dt.innerHTML='';return}
 const de=EB.detail(it,d),cmp=EQ.compare(d,it.uid,LAB.cfg()),ce=EQ.canEquip(d,it.uid,{allowTest:true,battleKey:d.labBattle&&!d.labBattle.end?'b':null}),cs=EB.canSell(d,it.uid),pr=LAB.price(it);
 const dd=k=>{const x=cmp?cmp[k]:null;return x==null?'-':(x>=0?'+':'')+x};
 dt.innerHTML=`<div style="border:1px solid var(--line);border-radius:8px;padding:8px;margin-top:6px"><div class="row">${gradeChip(it.grade)}<b>${esc(slotName(it.slot))}</b><span>Lv${it.lv} (착용 Lv${it.req})</span>${de.test?'<span class="tag">시험</span>':''}${de.otherClass?'<span class="tag">다른 직업</span>':''}</div>
 <div>${esc(statLine(it))}</div>${cmp?`<div class="muted">착용하면: 공격 ${dd('weaponAtk')} · 방어 ${dd('def')} · 최대 HP ${dd('maxHp')} · 장갑 공격 ${dd('glovesAtkPending')}</div>`:''}
 <div class="row"><button id="d-eq" ${ce.ok?'':'disabled'}>착용</button><button id="d-sell" ${cs.ok&&pr!=null?'':'disabled'}>판매 ${pr==null?'':pr+' 골드'}</button><span class="muted">${ce.ok?'':'착용 불가: '+esc(why(ce.why))} ${cs.ok?'':'판매 불가: '+esc(why(cs.why))}</span></div></div>`;
 $('d-eq').onclick=()=>run(()=>LAB.equip(L,it.uid),'착용');
 $('d-sell').onclick=async()=>{const c=EB.sellConfirm(Object.assign({},it,{test:false}),null);const strong=EB.GRADE_ORDER.indexOf(it.grade)>=EB.GRADE_ORDER.indexOf('epic');
  if(await ask(`${strong?'<b>영웅 이상 장비예요.</b><br>':''}${esc(EB.GRADE_UI[it.grade].n)} ${esc(slotName(it.slot))} Lv${it.lv} 을(를) ${pr} 골드에 팔까요?`,strong))run(()=>LAB.sellLogged(L,it.uid),'판매')}}
function renderEq(d){const el=$('eq');if(!d||!d.cls){el.innerHTML='';return}
 el.innerHTML='<table>'+D.EQUIP_SLOTS.map(([s,n])=>{const it=EQ.itemAt(d,s);const v=d.eq[s];const lab=it&&it.uid?`${gradeChip(it.grade)} Lv${it.lv} ${esc(statLine(it))}`:(v&&v.base?esc(v.n)+' (견습)':'<span class="muted">비어 있음</span>');
  return `<tr><td>${esc(n)}</td><td>${lab}</td><td>${it&&it.uid?`<button data-x="${s}">해제</button>`:''}</td></tr>`}).join('')+'</table>';
 el.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>run(()=>LAB.unequip(L,b.dataset.x),'해제'))}
function renderKingdom(d){const el=$('kingdom');if(!d||!d.cls){el.innerHTML='';return}const k=KD.check(d.kingdom)||KD.create();const s=KD.summary(d);
 el.innerHTML=`<div class="row"><button class="pri" id="kret">왕국 복귀 (HP·MP 100%, 게이지 0)</button></div><p class="muted">골드 기록: 획득 ${s.earn} · 사용 ${s.spend} (후보표, 효과 미연결)</p><table>`+
  KD.CANDIDATES.map(c=>{const lv=KD.levelOf(k,c.id),cost=KD.costOf(k,c.id),u=KD.canUpgrade(d,c.id);return `<tr><td>${esc(c.name)} Lv${lv}/${c.max}</td><td class="muted">${esc(c.effect)}</td><td>${cost==null?'최대':`<button data-k="${c.id}" ${u.ok?'':'disabled'}>${cost} 골드</button>`}</td></tr>`}).join('')+'</table>';
 $('kret').onclick=()=>run(()=>LAB.kingdom(L),'왕국 복귀');el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>run(()=>LAB.build(L,b.dataset.k,'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)),'건설'))}
function renderJob(d){const el=$('job');if(!d||!d.cls){el.innerHTML='';return}const cur=JB.current(d),ch=JB.choices(d);
 el.innerHTML=`<p>지금: <b>${esc(cur.name)}</b> <span class="muted">(기본 직업 ${esc(D.CLASSES[d.cls].n)} 유지)</span></p>`+(ch.length?ch.map(n=>{const r=JB.canAdvance(d,n.id,null,{allowDraft:true,questDone:UI.quest});
  return `<div class="row"><span>${esc(n.name)} (Lv${n.level})</span><label class="muted"><input type="checkbox" data-q="${n.quest.id}" ${UI.quest.has(n.quest.id)?'checked':''}>시험 퀘스트 완료</label><button data-j="${n.id}" ${r.ok?'':'disabled'}>전직</button><span class="muted">${r.ok?'':esc(why(r.why))}</span></div>`}).join(''):'<p class="muted">더 이상 전직 없음</p>')+'<p class="muted">전직 이름·분기·퀘스트는 미확정이라 자리표시입니다.</p>';
 el.querySelectorAll('[data-q]').forEach(x=>x.onchange=()=>{x.checked?UI.quest.add(x.dataset.q):UI.quest.delete(x.dataset.q);render()});
 el.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>run(()=>LAB.advanceJob(L,b.dataset.j,[...UI.quest]),'전직'))}
['sort','filter','wearOnly'].forEach(id=>$(id).onchange=render);
$('reset').onclick=async()=>{if(!await ask('시험 자료(bp2lab: 키와 시험 IndexedDB)만 지웁니다. 운영 저장은 건드리지 않아요.',true))return;L.close();
 for(const k of L.ls.keys())L.ls.removeItem(k);await new Promise(r=>{const q=indexedDB.deleteDatabase(L.idbName);q.onsuccess=q.onerror=q.onblocked=()=>r()});location.reload()};
window.addEventListener('storage',e=>{if(e.key&&e.key.indexOf(L.ls.prefix)===0&&!UI.busy)render()});   // 다른 창에서 바뀌면 다시 그림
render();window.__labReady=true;
if(!DIAG){const d0=LAB.read(L);if(d0&&d0.labBattle&&!d0.labBattle.end)window.__labResume=playRun(()=>LP.resume(L,$('mghost')),'이어 하기')}
})();
