/* 두뇌 RPG · EP1 추가 이벤트 화면 (BP2.LAB_EV_UI) — 2026-12-15. lab-v2-ui 가 attach(A) 로 도구를 넘기고 render 때 check(d) 를 부른다.
   - 「새벽골의 세 불빛」: CH3 루미 대사 · CH4 신호 정하기 · CH6 숲의 세 불빛 · CH21 EP2 보스 2턴 조우 연출
   - 「이번엔 네가 먼저 가」: CH9·CH17 대사 · CH24 두 갈래 선택 (상대·전사 스킬 보기) · 문 열림 · CH25 결전 직전 대사
   - 여행 수첩: 신호·숲 기록·콜로세움 결과·두 갈래 기록·지난 장면 다시 보기
   - 문양(해·잎·달)은 그림 글자 + 이름 + 순서 번호로 보여 줌 (색·소리만으로 알리지 않음). 시간제한 없음. */
(function(root){
'use strict';
const B=root.BP2;const V=()=>B.LAB_V2,EV=()=>B.EP1_EV,E=()=>B.EP1V2,D=()=>B.DATA;
const RN_FULL=()=>EV().RIVAL.full,riIc=c=>(EV().RIVAL_STYLE[c]||{}).ic||"🧑",riCn=c=>(EV().RIVAL_STYLE[c]||{}).n||"";const RN=(B.EP1_EV&&B.EP1_EV.RIVAL.name)||"카엘";   /* 아르테온의 카엘 (주요 NPC) */
let A=null;const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function attach(api){A=api;css()}
function css(){if($('evcss'))return;const s=document.createElement('style');s.id='evcss';s.textContent=`
#evbox{position:fixed;inset:0;background:rgba(20,16,40,.62);display:none;z-index:55;align-items:center;justify-content:center}#evbox.on{display:flex}
#evbox>div{background:#fffdf6;border-radius:18px;max-width:780px;width:96%;max-height:94vh;overflow:auto;padding:16px 18px;box-shadow:0 10px 40px rgba(0,0,0,.35)}
#evbox h2{margin:4px 0 10px}.ev-line{margin:8px 0;font-size:18px;line-height:1.5}.ev-line b{display:inline-block;min-width:92px;color:#5a3fc0}
.ev-row{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0;align-items:center}.ev-row button{min-height:52px;font-size:17px;padding:6px 14px}
.ev-sym{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;min-width:78px;min-height:78px;border:3px solid #c9b98a;border-radius:16px;background:#fff;font-size:30px;line-height:1.1}
.ev-sym small{font-size:15px;color:#333}.ev-sym.sel{border-color:#6b4fd8;background:#efe9ff}.ev-sym[disabled]{opacity:.35}
.ev-lamps{display:flex;gap:12px;align-items:flex-end;margin:8px 0}.ev-lamp{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:70px}
.ev-lamp .n{font-size:14px;font-weight:700;color:#6b4fd8}.ev-lamp .g{width:62px;height:62px;border-radius:50% 50% 14px 14px;border:3px solid #8a7a52;background:#3b3550;display:grid;place-items:center;font-size:30px;filter:grayscale(1) brightness(.6)}
.ev-lamp.on .g{background:#fff3bf;filter:none;box-shadow:0 0 18px 6px rgba(255,212,59,.75);animation:evlit .5s both}.ev-lamp small{font-size:14px}
@keyframes evlit{from{transform:scale(.8);filter:grayscale(1) brightness(.6)}to{transform:none}}
body.reduced .ev-lamp.on .g{animation:none}
.ev-paths{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.ev-path{border:2px solid #d8cfae;border-radius:14px;padding:10px;background:#fff}
.ev-path.visited{background:#f3f0e6}.ev-path h4{margin:0 0 4px;font-size:17px}.ev-clue{background:#fff4e0;border-left:5px solid #e8a33d;padding:8px;border-radius:8px;margin:8px 0;font-size:17px}
.ev-ok{background:#e6f8ea;border-left:5px solid #2f9e44;padding:8px;border-radius:8px;margin:8px 0;font-size:17px}.ev-mine{background:#efe9ff;border-radius:10px;padding:6px 10px;display:inline-block}
.ev-face{width:44px;height:44px;object-fit:contain;vertical-align:middle;margin-right:6px;background:#eef3ff;border-radius:50%;border:2px solid #c9a227}.ev-kael{float:right;width:120px;height:140px;object-fit:contain;margin:0 0 6px 10px}.ev-card{border:2px solid #d8cfae;border-radius:14px;padding:10px;background:#fff;flex:1;min-width:230px}.ev-card h3{margin:0 0 6px}
.ev-ally{background:#e7f5ff!important;border:2px solid #1c7ed6!important}.ev-pilot{background:#fff3bf;border:2px solid #f08c00;border-radius:10px;padding:6px 10px;margin:6px 0;font-weight:700}
#ev-badge{position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:40;background:#fff3bf;border:2px solid #f08c00;border-radius:999px;padding:5px 14px;font-size:15px;box-shadow:0 2px 8px rgba(0,0,0,.25);white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis}
.ev-nb td,.ev-nb th{padding:4px 8px;border-bottom:1px solid #eee;text-align:left}
`;document.head.appendChild(s)}
function box(){let b=$('evbox');if(!b){b=document.createElement('div');b.id='evbox';b.setAttribute('role','dialog');b.setAttribute('aria-modal','true');b.innerHTML='<div></div>';document.body.appendChild(b)}return b}
const close=()=>{const b=$('evbox');if(b)b.classList.remove('on')};
const isOpen=()=>!!($('evbox')&&$('evbox').classList.contains('on'));
const symBtn=(k,attrs)=>{const u=EV().SYM_UI[k];return `<button class="ev-sym" ${attrs||''} aria-label="${esc(u.n)} 문양 (${esc(u.shape)})">${u.ic}<small>${esc(u.n)}</small></button>`};
const lamps=(seq,lit,lab)=>`<div class="ev-lamps" aria-label="${esc(lab||'등불')} ${esc(EV().seqTxt(seq))}">${[0,1,2].map(i=>{const k=seq[i];const u=k?EV().SYM_UI[k]:null;return `<div class="ev-lamp ${lit&&k?'on':''}" style="${lit?`animation-delay:${i*0.3}s`:''}"><span class="n">${i+1}번째</span><span class="g" style="${lit?`animation-delay:${i*0.45}s`:''}">${u?u.ic:'?'}</span><small>${u?esc(u.n):'비어 있음'}</small></div>`}).join('')}</div>`;
/* 카엘 그림 (lab/art/kael-lab.js, 없으면 그림 없이) */
const kaelUrl=cls=>{const A=root.BP_ASSETS_LAB||{};return cls?A['npc.kael.'+cls]||null:null};
const rivalCls=()=>{try{const w=view();return w&&w.ev&&w.ev.rival&&w.ev.rival.cls}catch(e){return null}};
const face=(cls,c)=>{const u=kaelUrl(cls);return u?`<img class="${c||'ev-face'}" src="${esc(u)}" alt="카엘">`:''};
const lines=ls=>{const rc=ls.some(x=>x.who===RN)?rivalCls():null;return ls.map(x=>`<p class="ev-line">${x.who===RN?face(rc):''}<b>${esc(x.who)}</b> ${esc(x.text)}</p>`).join('')};
/* 대사 창 (닫으면 resolve) */
function sayBox(title,ls,btn){return new Promise(ok=>{const b=box();b.classList.add('on');b.firstChild.innerHTML=`<h2>${esc(title)}</h2>${lines(ls)}<div class="ev-row"><button class="pri" id="ev-ok">${esc(btn||'계속')}</button></div>`;$('ev-ok').onclick=()=>{close();ok()};$('ev-ok').focus()})}
const view=()=>V().ev.view(A.L);
const seen=id=>A.L.SAVE.tx('ev-seen',d=>{if(!V().on(d))return {ok:false};V().ensure(d);d.ep2.ev.seen['show:'+id]=Date.now();return {ok:true}});

/* ---------- CH4 신호 정하기 ---------- */
function signalPicker(o){o=o||{};return new Promise(ok=>{let pick=[];const b=box();b.classList.add('on');
 const draw=()=>{const w=view();const fixed=w&&w.ev.signal;b.firstChild.innerHTML=`<h2>🏮 새벽골의 구조 신호${o.note?' (여행 수첩)':''}</h2>${lines(EV().scene(w.ev,'ch4').slice(0,2))}
  ${fixed?`<div class="ev-ok">이미 정했어요: <b>${esc(EV().seqTxt(fixed.order))}</b></div>${lamps(fixed.order,true,'마을 신호')}<div class="ev-row"><button class="pri" id="ev-ok">닫기</button></div>`:
  `<p>해·잎·달 문양을 원하는 순서로 하나씩 눌러요. 한 문양은 한 번만 써요. 여섯 가지 순서 모두 괜찮아요.</p>
  <div class="ev-row">${EV().SYM.map(k=>symBtn(k,`data-sym="${k}" ${pick.includes(k)?'disabled':''}`)).join('')}</div>${lamps(pick,pick.length===3,'고른 순서')}
  <div class="ev-row"><button id="ev-undo" ${pick.length?'':'disabled'}>↩️ 하나 지우기</button><button id="ev-reset" ${pick.length?'':'disabled'}>다시 고르기</button><button class="pri" id="ev-fix" ${pick.length===3?'':'disabled'}>이 순서로 정하기</button><button id="ev-later">나중에 (수첩에서)</button></div>
  <p class="muted">정하기 전에는 몇 번이든 바꿀 수 있어요. 정한 순서는 왕국 지붕과 여행 수첩에 남고, 다시 뽑지 않아요.</p>`}`;
  if(fixed){$('ev-ok').onclick=()=>{close();ok(true)};return}
  b.firstChild.querySelectorAll('[data-sym]').forEach(x=>x.onclick=()=>{if(pick.length<3&&!pick.includes(x.dataset.sym)){pick.push(x.dataset.sym);draw()}});
  $('ev-undo').onclick=()=>{pick.pop();draw()};$('ev-reset').onclick=()=>{pick=[];draw()};$('ev-later').onclick=()=>{close();ok(false)};
  $('ev-fix').onclick=async()=>{const r=await V().ev.signal(A.L,pick);if(r&&r.ok){draw()}else A.say('신호: '+A.why(r&&r.why))}};draw()})}

/* ---------- CH6 숲의 세 불빛 ---------- */
function forestUI(){return new Promise(async ok=>{const w0=view();if(!w0.ev.signal){const got=await signalPicker({note:true});if(!got){ok(false);return}}await V().ev.forest(A.L);const b=box();b.classList.add('on');let msg='';
 const draw=()=>{const w=view();const f=w.ev.forest;const sig=w.ev.signal.order;const P=EV().PLACES;
  let h=`<h2>🌲 숲의 세 불빛 (CH6)</h2>${lines(EV().scene(w.ev,'ch6').slice(0,2))}<p>우리 마을 신호: <span class="ev-mine">${esc(EV().seqTxt(sig))}</span> <button id="ev-nb">📒 수첩 보기</button></p>${msg}`;
  if(!f.mode){h+=`<div class="ev-paths">${f.paths.map((p,i)=>{const pl=P.find(x=>x.id===p.place);const vis=f.visited.includes(i);return `<div class="ev-path ${vis?'visited':''}"><h4>${i+1}. ${esc(pl.n)}</h4>${lamps(p.seq,true,pl.n+' 불빛')}${vis?'<p>🔍 조사함 · 단서를 남겼어요</p>':`<button data-path="${i}">이 불빛을 따라가기</button>`}</div>`}).join('')}</div>`;
   h+=`<div class="ev-row">${f.clues.length?'<button id="ev-boss">👣 발자국을 따라 스니가르 먼저 상대하기</button>':''}<button id="ev-later">나중에</button></div><p class="muted">시간제한은 없어요. 조사한 가짜 길은 다시 고르지 않아도 돼요.</p>`}
  else{h+=f.mode==='scout'?`<div class="ev-ok">${esc(EV().REAL_FIND)}</div>${lines(EV().scene(w.ev,'ch6').slice(2))}<p>세 번째 전투는 수하 뒤에 숨은 스니가르를 발견하는 장면으로 시작해요. 스니가르가 처음부터 선택 대상이에요 (바꿀 수 있어요).</p>`:
   `<div class="ev-clue">발자국을 따라 스니가르를 먼저 쫓아가요. 정찰대는 세 번째 전투가 끝나면 바로 구해요.</div>`;h+=`<div class="ev-row"><button class="pri" id="ev-go">⚔️ 세 번째 전투로</button></div>`}
  b.firstChild.innerHTML=h;$('ev-nb').onclick=()=>{alert('📒 여행 수첩\n새벽골 신호: '+EV().seqTxt(sig)+'\n(왼쪽부터 1번째·2번째·3번째로 켜져요)')};
  b.firstChild.querySelectorAll('[data-path]').forEach(x=>x.onclick=async()=>{const r=await V().ev.pick(A.L,+x.dataset.path);if(r&&r.ok)msg=r.real?'':`<div class="ev-clue">🔍 ${esc(r.txt)}</div>`;draw()});
  if($('ev-boss'))$('ev-boss').onclick=async()=>{await V().ev.bossFirst(A.L);msg='';draw()};if($('ev-later'))$('ev-later').onclick=()=>{close();ok(false)};if($('ev-go'))$('ev-go').onclick=()=>{close();ok(true)}};draw()})}

/* ---------- CH24 두 갈래 ---------- */
function pathUI(){return new Promise(ok=>{const w=view();const b=box();b.classList.add('on');const DM=D().MONSTERS;const pl=w.ch24Plan;
 const foes=i=>(pl[i]||[]).map(id=>{const m=DM[id];return m?`${esc(m.n)} Lv${m.lv}`:esc(id)}).join(', ');const wsk=w.pilotSkills.map(id=>esc((D().SKILL[id]||{}).n||id)).join(' · ');
 const card=k=>{const P=EV().PATHS[k];const me=EV().pilotAt(k,1)==='hero';return `<div class="ev-card"><h3>${k==='fire'?'🔥':'🌪️'} ${esc(P.n)}</h3><p>상대: ${foes(P.battle)}</p><p>2전: <b>${me?'나':esc(RN)}</b> · 3전: <b>${me?esc(RN):'나'}</b></p><button class="pri" data-p="${k}">${esc(P.n)} 먼저 맡기</button></div>`};
 b.firstChild.innerHTML=`<h2>🐉 용의 둥지 · 두 갈래 (CH24)</h2>${lines(EV().scene(w.ev,'ch24').slice(0,4))}<div class="ev-row">${card('fire')}${card('wind')}</div>
  ${face(w.rival.cls,'ev-kael')}<p>${esc(w.rival.ic)} ${esc(w.rival.title||'')} ${esc(w.rival.name)}의 스킬 (${esc(w.rival.cn||'')}): ${wsk} <small class="muted">(내가 고르지 않은 직업 · 레벨은 나와 같음 · 이 구간에서만 조작하는 동료)</small></p>${lines(EV().scene(w.ev,'ch24').slice(4))}
  <p class="muted">어느 쪽을 골라도 전투 순서와 적 수는 같아요. 2전·3전 방어 차례에 '동료에게 신호 보내기'를 두 전투 통틀어 한 번 쓸 수 있어요.</p><div class="ev-row"><button id="ev-later">나중에</button></div>`;
 b.firstChild.querySelectorAll('[data-p]').forEach(x=>x.onclick=async()=>{const r=await V().ev.path(A.L,x.dataset.p);if(r&&r.ok){close();ok(true)}else A.say('길 선택: '+A.why(r&&r.why))});$('ev-later').onclick=()=>{close();ok(false)}})}

/* ---------- CH21 EP2 보스 2턴 조우 ---------- */
function ch21UI(){return new Promise(ok=>{const b=box();b.classList.add('on');
 const draw=()=>{const w=view();const c=w.ev.ch21;const sig=w.ev.signal&&w.ev.signal.order;const S=EV().scene(w.ev,'ch21');let h=`<h2>⛵ 동맹의 징표 · 안개 속의 그림자</h2>`;
  if(!c||c.step===0)h+=lines(S.slice(0,2))+`<p>선상 전투를 마치고 HP 를 모두 회복했어요. 그림자는 쓰러뜨릴 수 없어요 (처치·보상 없음).</p><div class="ev-row"><button class="pri" data-a="turn1">🛡️ 첫 번째 턴 버티기</button></div>`;
  else if(c.step===1)h+=`<p class="ev-line">그림자의 공격을 버텼어요! 아직 끝나지 않았어요.</p>${sig?lamps(sig,false,'배의 등불'):''}<div class="ev-row"><button class="pri ev-ally" data-a="signal">🏮 새벽골 신호 보내기</button></div><p class="muted">CH4 에서 정한 순서가 그대로 켜져요. 다시 외워서 누를 필요 없어요.</p>`;
  else if(c.step===2)h+=lines([S[2]])+(sig?lamps(sig,true,'보낸 신호'):'')+`<div class="ev-row"><button class="pri" data-a="turn2">🛡️ 두 번째 턴 버티기</button></div>`;
  else h+=(sig?lamps(sig,true,'돌아온 불빛'):'')+lines(S.slice(3))+`<div class="ev-row"><button class="pri" id="ev-ok">계속</button></div>`;
  if(!c||!c.done)h+=`<div class="ev-row"><button id="ev-skip">연출 건너뛰기</button></div><p class="muted">건너뛰어도 결과와 보상은 같아요.</p>`;
  b.firstChild.innerHTML=h;b.firstChild.querySelectorAll('[data-a]').forEach(x=>x.onclick=async()=>{await V().ev.ch21(A.L,x.dataset.a);draw()});
  if($('ev-skip'))$('ev-skip').onclick=async()=>{await V().ev.ch21(A.L,'skip');draw()};if($('ev-ok'))$('ev-ok').onclick=()=>{close();ok(true);A.render()}};draw()})}

/* 전투 시작이 이야기 선택으로 막혔을 때 (lab-ui 가 부름). 다 정하면 true → 전투 다시 시작 */
async function gate(ev){if(ev==='signal'||ev==='forest')return forestUI();if(ev==='ch24-path')return pathUI();return false}
/* 화면 그릴 때: 끝난 챕터의 장면을 한 번 (전투 중·다른 창이 열려 있으면 미룸) */
let checking=false;
/* 전투 중 표시: 누구를 조작하는지 · 동료 신호 남은 횟수 (게임형 UI 는 무대를 다시 그리므로 화면 위 고정 표시) */
function badge(d){let el=$('ev-badge');const rec=d&&d.labBattle&&!d.labBattle.end?d.labBattle:null;if(!rec||!rec.ev24){if(el)el.remove();return}
 if(!el){el=document.createElement('div');el.id='ev-badge';el.setAttribute('role','status');document.body.appendChild(el)}const c=(d.ep2&&d.ep2.ev&&d.ep2.ev.ch24)||{};const used=c.assist&&c.assist.used;const P=EV().PATHS[rec.ev24.path];
 el.innerHTML=`${rec.pilot?esc(riIc(rec.pilot.cls))+' <b>'+esc(rec.pilot.name)+'</b> 조작 중':'🧒 <b>내 캐릭터</b>'} · ${esc(P.n)} ${rec.ev24.idx+1}전 · 🏮 동료 신호 ${used?'사용함':'1회 남음'}`}
async function check(d){try{badge(d)}catch(e){}if(checking||!A||!d||!d.cls||!V()||!V().on(d)||isOpen())return;if(d.labBattle&&!d.labBattle.end)return;if(document.querySelector('#v2exam.on,#confirm.on'))return;
 const w=view();if(!w)return;const ev=w.ev,s=ev.seen||{},done=ch=>!!(d.labCh&&d.labCh.done&&d.labCh.done[ch]);checking=true;
 try{if(done(3)&&!s['show:ch3']){await seen('ch3');await sayBox(((window.V3&&window.V3.chTag)?window.V3.chTag(3):'CH3')+' · 루미를 구했어요',EV().scene(ev,'ch3'))}
  else if(done(4)&&!ev.signal&&!s['show:ch4']){await seen('ch4');await signalPicker()}
  else if(done(9)&&!s['show:ch9']){await seen('ch9');await sayBox(((window.V3&&window.V3.chTag)?window.V3.chTag(9):'CH9')+' · '+RN_FULL(),EV().scene(ev,'ch9'))}
  else if(ev.ch21&&!ev.ch21.done&&done(21)){await ch21UI()}
  else if(done(24)&&!s['show:ch24-door']){await seen('ch24-door');await sayBox(((window.V3&&window.V3.chTag)?window.V3.chTag(24):'CH24')+' · 문이 열렸어요',EV().scene(ev,'ch24-door'))}}
 finally{checking=false}}
/* 챕터 시작 이야기에 덧붙일 대사 (CH17 재회 · CH25 결전 직전) */
function chapterExtra(ch){try{const w=view();return w?EV().chapterExtra(w.ev,ch):[]}catch(e){return []}}

/* ---------- 전투 화면 조각 (lab-ui 가 부름) ---------- */
function battleBits(d,v){const out={banner:'',ally:''};if(!v||!v.rec||!V()||!V().on(d))return out;const rec=v.rec;
 if(rec.pilot)out.banner=`<div class="ev-pilot">${esc(riIc(rec.pilot.cls))} 지금은 <b>${esc(rec.pilot.name)}</b>을 조작해요 · ${esc(riCn(rec.pilot.cls))} 스킬 · 끝나면 내 캐릭터로 돌아와요</div>`;
 else if(rec.ev24)out.banner=`<div class="ev-pilot">🧒 ${esc(EV().PATHS[rec.ev24.path].n)}: 지금은 <b>내 캐릭터</b>로 싸워요</div>`;
 if(rec.ev24&&v.B&&v.B.phase==='monster'){const c=(d.ep2&&d.ep2.ev&&d.ep2.ev.ch24)||{};const used=c.assist&&c.assist.used;const busy=rec.pend&&rec.pend.cur&&rec.pend.cur.kind==='def'&&(rec.pend.cur.state!=null||rec.pend.cur.done);
  out.ally=`<button class="ev-ally" id="allygo" ${used||busy?'disabled':''} aria-label="동료에게 신호 보내기, 한 번">🏮 동료에게 신호 보내기 · ${used?'사용함':'1회'}</button><small class="muted">${used?'두 전투에서 한 번뿐이에요 (이미 썼어요)':'반대쪽 동료가 방어막을 펼쳐 이번 공격 피해의 '+EV().ASSIST_PCT+'%를 막아요 (방어 게이지 대신)'}</small>`}
 return out}
async function allyGo(L,n,bid){return A.LAB.act(L,{kind:'def',ally:true},n,bid)}

/* ---------- 여행 수첩 (이야기·시험 화면) ---------- */
function notebookHtml(d){const w=view();if(!w)return '';const nb=w.nb;const C=EV().COLO_UI;
 let h=`<div class="v2box" id="ev-notebook"><h3>📒 여행 수첩</h3>`;
 h+=nb.signal?`<p>🏮 새벽골 신호: <span class="ev-mine">${esc(nb.signal.txt)}</span></p>${lamps(nb.signal.order,true,'마을 신호')}`:nb.needSignal?`<p>🏮 아직 마을 신호를 정하지 않았어요. <button class="pri" id="ev-setsig">신호 정하기</button></p>`:'<p class="muted">🏮 CH4 를 마치면 마을 신호를 정해요.</p>';
 if(nb.forest)h+=`<p>🌲 숲의 불빛: ${nb.forest.paths.map(p=>`${esc(p.place)} ${esc(p.txt)}${p.visited?(p.real?' ✅ 정찰대':' 🔍 단서'):''}`).join(' / ')} ${nb.forest.rescued?'· 정찰대 구조 ('+(nb.forest.rescued==='before'?'먼저 구출':'스니가르 처치 뒤')+')':''}</p>`;
 h+=`<p>🏟️ 콜로세움: <b>${esc(C[nb.colo]||nb.colo)}</b></p>`;
 if(nb.rival&&nb.scenes.some(s=>s.id==='ch9')){const r=nb.rival;h+=`<p id="ev-rival">${face(r.cls,'ev-kael')}${esc(r.ic)} <b>${esc(r.full)}</b> · ${esc(r.title||'')} (${esc(r.cn||'')}) · 레벨은 나와 같아요<br><small>${esc(r.role)}. ${esc(r.profile)} ${esc(r.styleLine||'')}</small></p>`}
 if(nb.ch24&&nb.ch24.first)h+=`<p>🐉 용의 둥지: ${esc(EV().PATHS[nb.ch24.first.path].n)}을(를) 먼저 연 쪽 = <b>${nb.ch24.first.who==='hero'?'나':esc(RN)}</b></p>`;
 if(nb.scenes.length)h+=`<p>📽️ 다시 보기: ${nb.scenes.map(s=>`<button data-replay="${s.id}">${esc(s.title)}</button>`).join(' ')}</p>`;
 if(!A.REL)h+=`<details><summary>시험: 콜로세움 결과 정하기 (대회는 별도 작업)</summary><div class="ev-row">${EV().COLO.map(k=>`<button data-colo="${k}">${esc(C[k])}</button>`).join('')}</div></details>`;
 return h+'</div>'}
function bindNotebook(el){if(!el)return;const sg=el.querySelector('#ev-setsig');if(sg)sg.onclick=async()=>{await signalPicker({note:true});A.render()};
 el.querySelectorAll('[data-replay]').forEach(x=>x.onclick=()=>{const w=view();const id=x.dataset.replay;if(id==='ch4')return signalPicker({note:true});const ls=EV().scene(w.ev,id==='ch24'?'ch24':id).concat(id==='ch24'?EV().scene(w.ev,'ch24-door'):[]);sayBox('다시 보기 · '+x.textContent,ls.length?ls:[{who:'이야기',text:'기록이 없어요.'}],'닫기')});
 el.querySelectorAll('[data-colo]').forEach(x=>x.onclick=()=>A.run(()=>V().ev.colo(A.L,x.dataset.colo,'lab-test'),'콜로세움 결과'))}
const API={get _checking(){return checking},_render:()=>A&&A.render(),attach,check,gate,signalPicker,forestUI,pathUI,ch21UI,sayBox,chapterExtra,battleBits,allyGo,notebookHtml,bindNotebook,isOpen};
(root.BP2=root.BP2||{}).LAB_EV_UI=API;
})(typeof window!=='undefined'?window:globalThis);
