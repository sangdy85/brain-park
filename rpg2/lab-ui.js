/* 두뇌 RPG · 3차 시험 화면 (lab/rpg2-lab.html 전용). 운영 화면(index.html)에서 싣지 않는다. */
(function(){
'use strict';
const B=window.BP2,LAB=B.LAB,EQ=B.EQUIP,EB=B.EQUIP_BAG,D=B.DATA,ST=B.STORE,GR=B.GROWTH,SG=B.SUPER_GAUGE,KD=B.LAB_KINGDOM,JB=B.LAB_JOBS,EG=B.EQUIP_GEN;
const $=id=>document.getElementById(id),esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// 4차: 기본은 실제 플레이 (미니게임·방어 게이지로 판정). #diag 는 개발 진단 (결과 버튼) — 저장 이름 공간·IndexedDB 도 따로라 실제 플레이 저장에 진단 결과가 섞이지 않는다
const DIAG=/(^|[#&])diag\b/.test(location.hash);if(/(^|[#&])labtest\b/.test(location.hash))window.__R2TEST=true;
const L=LAB.open(DIAG?{prefix:'bp2lab-diag:',idbName:'brainpark-rpg2-lab-diag-ledger'}:{real:true});window.__lab={L,LAB,DIAG,get busy(){return UI.busy}};const LP=B.LAB_PLAY;
const UI={sel:null,busy:false,log:[],quest:new Set()};
/* 4차: EP1 시험 마스터 — 사용자가 고른 원본 JSON 을 이 브라우저의 시험 저장 공간에만 둔다 (저장소·운영 저장과 무관) */
const LM=B.LAB_MASTER,MKEY='master:ep1';
function loadMaster(txt,keep){let x;try{x=JSON.parse(txt)}catch(e){return {ok:false,why:'json'}}const b=LM.build(x);if(!b.ok)return {ok:false,why:'형식 오류 '+b.err.slice(0,3).join(',')};
 const sw=LAB.canSwapMaster(L,b.master);if(!sw.ok)return {ok:false,why:'진행 중 전투가 다른 원본(해시)으로 시작됐어요 — 같은 원본을 불러오거나 시험 자료를 지운 뒤 바꾸세요'};if(!LAB.useMaster(L,b.master))return {ok:false,why:'battle-master'};if(keep)try{L.ls.setItem(MKEY,txt)}catch(e){return {ok:true,warn:'저장 공간 부족 (새로고침하면 다시 불러야 해요)'}}return {ok:true}}
try{const t=L.ls.getItem(MKEY);if(t)loadMaster(t,false)}catch(e){}
function masterPicker(label){return `<label class="tag">${esc(label)} <input type="file" id="mfile" accept=".json,application/json"></label>`}
function bindPicker(){const f=$('mfile');if(f)f.onchange=()=>{const fl=f.files&&f.files[0];if(!fl)return;fl.text().then(t=>{const r=loadMaster(t,true);say(r.ok?'EP1 시험 마스터 불러옴'+(r.warn?' · '+r.warn:''):'시험 마스터 거부: '+r.why);render()})}}
WHY_EXTRA={'stale':'화면이 바뀌었어요. 다시 확인하고 눌러 주세요','need-n':'화면을 새로고침해 주세요','stock-changed':'진열이 바뀌었어요. 다시 확인해 주세요','mp-off':'지금은 MP 를 쓰지 않아요','master-missing':'EP1 시험 마스터를 다시 불러오세요','pick-region':'사냥 지역을 먼저 고르세요','hunt-active':'진행 중 사냥이 있어요 (왕국에 다녀오면 바꿀 수 있어요)','no-hunt':'이 지역에 해당 사냥이 없어요','no-master-char':'시험 마스터 캐릭터가 아니에요',locked:'아직 잠긴 지역 (앞 지역 보스 처치 필요)',active:'이미 켜져 있음',cooldown:'대기 중',fx:'없는 특수','pend-open':'미니게임 진행 중',carry:'더 들 수 없음',limit:'이번 사냥 사용 횟수 끝',none:'물약 없음',full:'이미 가득',market:'시장 건물 필요',potion:'없는 물약'};
const WHY={level:'레벨 부족',quest:'퀘스트 미완료',draft:'미확정',battle:'전투 중',gauge:'게이지 부족','other-char':'다른 캐릭터 화면의 요청이에요',stale:'다른 창에서 먼저 반영',equipped:'착용 중',broken:'손상','test-item':'시험 장비','not-in-bag':'가방에 없음','space-ls':'저장 공간 부족','space-idb':'저장 공간 부족',gold:'골드 부족',hall:'왕궁 레벨 필요',max:'최대 레벨',cls:'다른 직업 장비','drain-stuck':'저장 대기 중 문제 (다시 열기)','no-grade':'나올 수 있는 등급 없음'};
var WHY_EXTRA;const why=w=>WHY[w]||WHY_EXTRA[w]||w;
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

function render(){const d=LAB.read(L);renderChar(d);renderBattle(d);renderBoxes(d);renderBag(d);renderEq(d);renderKingdom(d);renderShop(d);renderJob(d)}
function renderChar(d){const el=$('char');
 if(!d||!d.cls){el.innerHTML='<p>기본 직업을 고르세요 (처음 한 번만, 바꿀 수 없음).</p><div class="row"><label>나이 (미니게임 난이도) <select id="age">'+[6,7,8,9,10].map(a=>`<option value="${a}" ${a===7?'selected':''}>${a}살</option>`).join('')+'</select></label></div>'+
  `<div class="row">${L.master?`<label><input type="checkbox" id="usem" checked> EP1 시험 마스터로 시작 (몬스터 ${L.master.count.monsters} · 지역 ${L.master.count.regions}, 시험값)</label><label><input type="checkbox" id="bset" checked> 기본 스킬 4종으로 시작 (v2 모델 가정, 시험)</label>`:masterPicker('EP1 시험 마스터 (선택, 원본 JSON)')}</div>`+
  '<div class="row">'+D.CLASS_ORDER.map(c=>`<button data-c="${c}">${esc(D.CLASSES[c].n)}</button>`).join('')+'</div>';bindPicker();
  el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>run(()=>LAB.newChar(L,b.dataset.c,{age:+$('age').value,master:$('usem')&&$('usem').checked?L.master.id:null,baseSet:!!($('bset')&&$('bset').checked)}),'직업 선택'));return}
 const c=LAB.cfg(),mh=ST.maxHp(d),mm=ST.maxMp(d,c),f=EQ.finalStats(d,c),g=d.sg?d.sg.g:0;
 el.innerHTML=`<div class="row"><b>${esc(D.CLASSES[d.cls].n)}</b><span>Lv ${GR.levelOf(d)}</span><span class="muted">${d.labAge||7}살 난이도 · ${d.labReal?'실제 플레이':'진단'}${d.labMaster?' · EP1 시험 마스터':''}</span><span>💰 ${d.gold} 골드</span></div>
 <div class="row">HP ${d.hp}/${mh}<div class="bar"><i style="width:${Math.round(100*(d.hp||0)/Math.max(1,mh))}%"></i></div></div>
 <div class="row">MP ${mm==null?'미정':(d.mp+'/'+mm)}</div>
 <div class="row">초필살기 ${g}/100<div class="bar"><i id="sgbar" style="width:${g}%;background:#f08a24"></i></div></div>
 <div class="muted">공격(무기 칸 합) ${f.weaponAtk} · 방어 ${f.def} · 장갑 공격력(배율 없이, 후보) ${f.totals.pending.glovesAtk} · 크리 피해 ${f.totals.unconnected.critical_damage_pct||0}%</div>`}
function renderBattle(d){const el=$('battle');if(!d||!d.cls){el.innerHTML='<p class="muted">캐릭터가 없어요.</p>';return}
 const v=LAB.battleView(L);
 if(d.labMaster&&!(L.master&&L.master.id===d.labMaster)){el.innerHTML=`<p>이 캐릭터는 EP1 시험 마스터를 써요. 원본 JSON 을 다시 불러오세요 (전투 기록은 그대로 둡니다).</p><div class="row">${masterPicker('원본 JSON')}</div>`;bindPicker();return}
 if(v&&v.missing){el.innerHTML='<p>저장된 전투의 몬스터가 지금 마스터에 없어요. 전투 기록은 지우지 않았어요.</p>';return}
 const regSel=d.labMaster&&(!v||v.rec.end)&&!(d.labHunt&&!d.labHunt.done&&d.labHunt.at>0)?`<div class="row"><label>사냥 지역 <select id="region">${(()=>{const op=LM.unlocked(L.master,d.kills);return L.master.regions.map(r=>`<option value="${r.id}" ${op.includes(r.id)?'':'disabled'} ${d.labPick&&d.labPick.region===r.id?'selected':''}>${op.includes(r.id)?'':'🔒 '}${esc(r.name)} (몬스터 Lv${r.lv[0]}~${r.lv[1]})</option>`).join('')})()}</select></label><select id="hkind"><option value="region">지역 사냥 5전투 (후보)</option><option value="boss" ${d.labPick&&d.labPick.kind==='boss'?'selected':''}>보스 도전 1전투 (후보)</option></select><button id="hset">정하기</button></div><p class="muted">${d.labPick?'지금: '+esc((L.master.regions.find(r=>r.id===d.labPick.region)||{}).name||'?')+' · '+(d.labPick.kind==='boss'?'보스 도전':'지역 사냥'):'사냥 지역을 먼저 정하세요'} · 지역 해금(시험 정책): 앞 지역 군단장(없으면 중간 보스 모두) 처치 시 다음 지역</p>${chapterTable(d)}`:'';
 if(!v||v.rec.end){el.innerHTML=(v&&v.rec.end?`<p>전투 결과: <b>${v.rec.end==='win'?'승리':'패배'}</b></p>`:'')+`<div class="row"><button class="pri" id="bstart">${d.labHunt&&!d.labHunt.done?'다음 전투':d.labMaster?'사냥 시작':'사냥 시작 (기본형 5전투)'}</button>${v&&v.rec.end?'<button id="bclose">결과 닫기</button>':''}</div><p class="muted">사냥 ${d.labHunt?(d.labHunt.at+'/'+d.labHunt.encounters.length):'-'}</p>`+regSel;
  if($('hset'))$('hset').onclick=()=>run(()=>LAB.setHunt(L,{region:$('region').value,kind:$('hkind').value}),'사냥 지역');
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
 el.innerHTML=`<p class="muted">전투 ${esc(v.rec.bid)} · 판정 ${n} · 내 HP ${Bt.player.hp}/${Bt.player.maxHp}${Bt.manaOn?' · MP '+Bt.player.mp+'/'+Bt.player.maxMp:''}${Bt.player.dmgPct?' · 피해 +'+Bt.player.dmgPct+'%':''}</p>${mons}${fxBar(v)}${ctl}`;
 el.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>run(()=>LAB.act(L,{kind:'fx',id:b.dataset.fx},n,v.rec.bid),'특수'));
 el.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>playRun(()=>LP.attack(L,$('mghost'),{kind:'atk',skill:b.dataset.use}),'공격'));
 if($('sup'))$('sup').onclick=()=>playRun(()=>LP.attack(L,$('mghost'),{kind:'super'}),'초필살기');if($('defgo'))$('defgo').onclick=()=>playRun(()=>LP.defend(L,$('mghost')),'방어');
 el.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>run(()=>LAB.act(L,{kind:'atk',skill:b.dataset.s,mg:b.dataset.m},n,v.rec.bid),'공격'));
 el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>run(()=>LAB.act(L,{kind:'def',tier:b.dataset.t},n,v.rec.bid),'방어'));
 if($('sup-s'))$('sup-s').onclick=()=>run(()=>LAB.act(L,{kind:'super',mg:'success'},n,v.rec.bid),'초필살기');if($('sup-f'))$('sup-f').onclick=()=>run(()=>LAB.act(L,{kind:'super',mg:'fail'},n,v.rec.bid),'초필살기')}
const CH_STATE={story:'비전투 (원본: 전투 없음)',locked:'🔒 잠김','under-lv':'레벨 미달',open:'진입 가능','passed-lv':'레벨 통과'};
function chapterTable(d){if(!L.master)return '';const lv=GR.levelOf(d);const rows=LM.chapters(L.master,lv,d.kills);const miss=(L.master.missing.length?` · 원본에 없는 챕터: ${L.master.missing.join(', ')} (만들지 않음)`:'')+((L.master.nonBattle||[]).length?` · 비전투 챕터: ${L.master.nonBattle.join(', ')}`:'');
 return `<details id="chapters"><summary>챕터 진행 (후보, ${rows.filter(r=>r.state!=='locked').length}/${rows.length} 열림)${esc(miss)}</summary><table><tr><th>챕터</th><th>Lv</th><th>전투</th><th>후보 지역</th><th>상태</th></tr>${rows.map(r=>`<tr data-ch="${r.ch}" data-st="${r.state}"><td>${r.ch}</td><td>${r.lv[0]}~${r.lv[1]}</td><td>${r.nonBattle?'없음':r.battles==null?'-':r.battles}</td><td>${esc(r.cand.map(id=>(L.master.regions.find(x=>x.id===id)||{}).name).join(', '))}</td><td>${CH_STATE[r.state]}</td></tr>`).join('')}</table><p class="muted">챕터 몬스터 편성은 원본 편성 파일이 없어 미확정 — 완료 판정 없음</p></details>`}
function fxBar(v){const B=v.B;if(!B.fxDefs||!B.fxDefs.length)return '';return '<div class="row">'+B.fxDefs.map(f=>{if(f.kind==='passive')return `<span class="tag">상시 ${esc(f.name)}</span>`;
 const on=B.fx.on.find(x=>x.id===f.id),cd=B.fx.cd[f.id]|0;return `<button data-fx="${f.id}" ${!on&&!cd&&B.phase==='player'&&!UI.busy?'':'disabled'}>${esc(f.name)} ${on?'· 지속 '+on.left+'턴':cd?'· 대기 '+cd+'턴':'(행동 없음)'}</button>`}).join('')+'</div>'}
const rid=()=>'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function renderShop(d){const el=$('shop');if(!el)return;if(!d||!d.cls){el.innerHTML='';return}const SH=B.LAB_SHOP;const inb=!!(d.labBattle&&!d.labBattle.end);const pots=d.labPotions||{};
 const mk=KD.levelOf(d.kingdom,'market');
 el.innerHTML=`<p class="muted">모든 값은 미확정 후보입니다. 물약은 전투가 끝난 뒤(비전투)에만, 사냥 한 번에 ${SH.POTION_RULE.usePerHunt}번 (사용 ${d.labPotionUse|0}).</p>`+
  SH.POTIONS.map(p=>`<div class="row" data-pot="${p.id}"><span style="min-width:170px">${esc(p.name)} · ${pots[p.id]|0}개</span><button data-pb="${p.id}" ${d.gold>=p.price?'':'disabled'}>사기 ${p.price} 골드</button><button data-pu="${p.id}" ${!inb&&(pots[p.id]|0)>0?'':'disabled'}>쓰기${inb?' (전투 중 불가)':''}</button></div>`).join('')+
  `<h3 style="margin:8px 0 4px">일반 장비 상점 ${mk>=SH.SHOP.needMarket?'':'<span class="muted">(시장 Lv'+SH.SHOP.needMarket+' 필요)</span>'}</h3>`+
  LAB.shopStock(L).map(it=>`<div class="row" data-shop="${it.slot}">${gradeChip(it.grade)}<span>${esc(slotName(it.slot))} Lv${it.lv} · ${esc(statLine(it))}</span><button data-si="${it.slot}" data-pv="${esc(it.uid)}" ${mk>=SH.SHOP.needMarket&&d.gold>=it.shopPrice?'':'disabled'}>${it.shopPrice} 골드</button></div>`).join('');
 const sn=d.labShopN|0;   // 5차: 이 화면이 본 상점 상태 번호 (이전 화면 요청 거부)
 el.querySelectorAll('[data-pb]').forEach(b=>b.onclick=()=>run(()=>LAB.buyPotion(L,b.dataset.pb,rid(),{n:sn,cid:d.labCid||null}),'물약 사기'));
 el.querySelectorAll('[data-pu]').forEach(b=>b.onclick=()=>run(()=>LAB.usePotion(L,b.dataset.pu,rid(),{n:sn,cid:d.labCid||null}),'물약'));
 el.querySelectorAll('[data-si]').forEach(b=>b.onclick=()=>run(()=>LAB.buyItem(L,b.dataset.si,rid(),{n:sn,cid:d.labCid||null,item:b.dataset.pv}),'장비 사기'))}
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
