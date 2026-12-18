/* 두뇌 RPG · 통합 개선 v2.0 — 시험 화면 (BP2.LAB_V2_UI). lab-ui.js 가 attach(api) 로 도구를 넘기고, render 때 부른다.
   화면: 왕국 v2 (건물 16종·자원·장비 생산/제작·병영·수리·길드·펫·우편), 이야기·시험 (번외 6종·스토리 시험·전직 시험·도서관 복습),
         모험 화면의 챕터 이야기, 가방의 잠금·분해. 게임 디자인 화면(지도형 왕국 등)은 UI 개편 작업이 이 데이터(KD2.view)를 다시 그린다. */
(function(root){
'use strict';
const B=root.BP2;const V=()=>B.LAB_V2,K=()=>B.KD2_DATA,KD2=()=>B.KD2,E=()=>B.EP1V2,EX=()=>B.EXAM,XB=()=>B.EXAM_BANK;
let A=null;const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const WHY2={'palace-lock':'왕궁 레벨이 더 필요해요','story-lock':'이야기를 더 진행해야 해요',slots:'동시에 지을 수 있는 수를 다 썼어요',busy:'짓는 중',broken:'부서져 있어요 (수리 필요)',gate:'이야기 조건이 필요해요','ticket-only':'왕궁 승급권으로 올려요',
 'order-farm':'창고는 농장 레벨까지','order-store':'병영은 농장·창고 레벨까지',palace:'왕궁 레벨까지만',res:'재료가 부족해요',gold:'골드가 부족해요',count:'더 지을 수 없어요',max:'최대 레벨','bag-full':'가방이 가득 찼어요','not-ready':'아직 안 끝났어요',
 'building-lv':'건물 레벨이 더 필요해요','player-lv':'캐릭터 레벨이 더 필요해요',crafting:'제작 중','claim-first':'완성된 장비를 먼저 받아요','storage-full':'창고가 가득 찼어요',locked:'잠겨 있어요',equipped:'착용 중',accessory:'장신구는 분해할 수 없어요',
 'mythic-policy':'신화 장비 분해 규칙은 아직 정하지 않았어요','need-smith':'대장간이 필요해요','need-armory':'방어구 제작소가 필요해요',trap:'결계 때문에 새 건설을 할 수 없어요 (시험에 빠진 왕국)','need-library':'도서관이 필요해요',event:'이야기 선택을 먼저 해요','need-signal':'마을 신호를 먼저 정해요','signal-fixed':'신호는 이미 정했어요','ally-used':'동료 신호는 이미 썼어요','ally-none':'지금은 동료 신호를 쓸 수 없어요','def-started':'방어를 이미 시작했어요','pilot-super':'카엘을 조작하는 동안에는 초필살기를 쓰지 않아요','path-fixed':'이미 길을 나눠 출발했어요','not-now':'지금은 고를 수 없어요','job-exam':'전직 시험에 먼저 합격해요',
 'other-job':'내 직업 시험만 볼 수 있어요',lv15:'Lv15 부터',locked2:'아직 열리지 않았어요','battle-first':'전투를 먼저 이겨요','prev-stage':'앞 단계를 먼저 해요','exam-active':'다른 시험을 보는 중이에요',nothing:'받을 것이 없어요','skill-locked':'이야기를 진행하면 열려요',
 'mine-lv':'광산 Lv5 부터',processing:'가공 중','need-guild':'모험가 길드가 필요해요','guild-lv':'길드 레벨이 더 필요해요','need-petcare':'펫 육성소가 필요해요','has-pet':'이미 펫이 있어요',food:'먹이가 부족해요','no-ticket':'승급권이 없어요',order:'앞 단계부터'};
const why=w=>WHY2[w]||(A?A.why(w):w);
const fmtT=ms=>{const s=Math.max(0,Math.ceil(ms/1000));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?`${h}시간 ${m}분`:m?`${m}분 ${x}초`:`${x}초`};
const RES_ORDER=['wood','stone','ore','rare','food','hero','boss'];
const resChip=(r,v)=>{const u=K().RES_UI[r];return `<span class="v2chip" title="${esc(u.n)}">${u.ic} ${esc(u.n)} <b>${v.have}</b>${v.cap!==Infinity?`<small>/${v.cap}</small>`:''}${v.pend?` <small class="v2pend">+${v.pend} 받을 것</small>`:''}${v.over?` <small class="v2over">대기 ${v.over}</small>`:''}</span>`};
const costTxt=c=>{if(!c)return '';const u=K().RES_UI;return ['gold','wood','stone','ore','rare','hero','boss'].filter(k=>c[k]).map(k=>`${u[k].ic}${c[k]}`).join(' ')};
const rid=()=>A.rid();
function attach(api){A=api;css();if(B.LAB_EV_UI)B.LAB_EV_UI.attach(api);if(B.LAB_V2_MODE){B.MG2_MANUAL_RETRY=true;B.MG2_NAMES_V2=true}   /* PHASE 11: 시험 화면(v2)에서 미니게임 새 이름·수동 재도전 */
 guiHooks();
 setInterval(()=>{try{if(!A||A.UI.busy)return;const on=document.querySelector('#s-kingdom.on,#s-quest.on');if(on&&document.visibilityState!=='hidden'&&!document.querySelector('#v2exam.on')){const d=A.LAB.read(A.L);if(d&&d.cls){kingdom(d,true)}}}catch(e){}},1000)}
function css(){if($('v2css'))return;const s=document.createElement('style');s.id='v2css';s.textContent=`
.v2chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.v2chip{border:1px solid var(--line);border-radius:999px;padding:3px 10px;background:#fff;font-size:14px}.v2pend{color:#2f6fe0}.v2over{color:#b35f0a}
.v2grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}.v2b{border:1px solid var(--line);border-radius:12px;padding:8px;background:#fff;display:flex;flex-direction:column;gap:4px}
.v2b.busy{background:#fff8e1}.v2b.broken{background:#fff0f0;border-color:#e5484d}.v2b.lock{opacity:.6}.v2b h4{margin:0;font-size:15px}.v2b .ic{font-size:26px}.v2b small{color:var(--muted)}
.v2box{border:2px solid var(--line);border-radius:12px;padding:10px;margin:10px 0;background:#fcfbff}.v2box h3{margin:0 0 6px}
.v2story{background:#fff9ec;border:2px solid #f1d79a;border-radius:12px;padding:10px;margin:8px 0}.v2story p{margin:4px 0}
#v2exam{position:fixed;inset:0;background:rgba(30,20,60,.55);display:none;z-index:50;align-items:center;justify-content:center}#v2exam.on{display:flex}
#v2exam>div{background:#fff;border-radius:16px;max-width:760px;width:96%;max-height:94vh;overflow:auto;padding:16px}
.v2q{font-size:19px;line-height:1.5;margin:10px 0}.v2map{font-family:monospace;font-size:26px;line-height:1.15;white-space:pre;margin:6px 0}.v2ch{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.v2ch button{min-height:56px;font-size:18px}.v2ch button.sel{background:#6b4fd8;color:#fff}.v2dots{display:flex;gap:6px;flex-wrap:wrap}.v2dots button{min-width:44px;min-height:44px}.v2dots .ans{background:#d9f7de}.v2dots .cur{outline:3px solid #6b4fd8}
#confirm{z-index:60}.v2ok{color:#17803f}.v2no{color:#c8303a}.v2res li{margin:8px 0}
.st-mons.n3,.st-mons.n4,.st-mons.n5{display:grid!important;grid-template-columns:1fr 1fr;align-items:center;gap:4px}.st-mons.n3>.st-mon:first-child{grid-row:span 2}
.st-mons.n5>.st-mon:nth-child(-n+2){grid-column:1}
@media (orientation:landscape) and (max-height:520px){.stage{min-height:52vh}.st-mons.n4,.st-mons.n5{grid-template-columns:1fr 1fr 1fr}}
`;document.head.appendChild(s)}

/* 게임형 UI(BP2.GUI, 별도 작업) 연결: 이야기 대사·지도 번외 표시·왕국 16건물. GUI 가 없거나 v2 캐릭터가 아니면 아무것도 하지 않는다 */
function guiHooks(){const G=B.GUI;if(!G||!G.hooks||!B.LAB_V2_MODE)return;const on=d=>V()&&V().on(d);
 G.hooks.storyOf=(ch,d)=>{if(!on(d))return null;const c=E().CHAPTERS[ch-1];return c?c.story.map(t=>({who:'이야기',text:t})).concat(B.LAB_EV_UI?B.LAB_EV_UI.chapterExtra(ch):[]).concat([{who:'보상',text:c.reward.txt}]):null};
 G.hooks.mapExtras=d=>{if(!on(d))return [];const st=V().state(A.L);return E().SIDE.filter(Q=>V().sideOpenD(st.d,Q.id)).map(Q=>({id:Q.id,name:Q.title+((st.ep2.q[Q.id]||{}).done?' (완료)':''),icon:(st.ep2.q[Q.id]||{}).done?'⭐':'📜',near:Q.after||Math.max(1,(Q.before||1)-1),open:()=>A.go('quest')}))};
 G.hooks.kingdomView=d=>{if(!on(d))return null;const st=V().state(A.L);return {buildings:st.kd.list.map(b=>({id:b.id,name:b.n+(b.id==='barracks'?' '+(b.i+1):''),lv:b.lv,max:10,art:['bld.'+b.id],state:b.busy?'busy':b.broken?'broken':b.can&&b.can.ok?'up':(b.lv===0&&b.can&&/lock|gate/.test(b.can.why||''))?'lock':null,progress:b.busy?Math.max(0,Math.min(1,1-b.left/Math.max(1,b.busy.to-b.busy.s))):null,info:b.fn}))}}}
/* ================= 왕국 v2 ================= */
function kingdom(d,tickOnly){const el=$('kingdom');if(!el||!V()||!d||!d.cls||!V().on(d))return false;const st=V().state(A.L);if(!st)return false;const k=st.kd,t=st.t,dd=st.d;
 if(tickOnly&&el.dataset.v2sig===sig(st)){el.querySelectorAll('.v2t').forEach(x=>x.textContent=fmtT(+x.dataset.end-Date.now()));return true}el.dataset.v2sig=sig(st);
 let h=`<div class="row"><button class="pri" id="kret">🏰 왕국 복귀 (HP·MP 100%)</button><button id="kall">📥 모두 받기</button></div>`;
 h+=`<p>💰 골드 <b>${dd.gold|0}</b> · 🎒 가방 <b>${k.bag.used}</b>/${k.bag.cap} · 🏰 왕궁 Lv${k.palace} · 동시 건설 ${k.busy}/${k.slots} · 🛡️ 방어력 ${k.defense} (병력 ${k.troops}/${k.troopCap}, ${esc(k.wall.look)} ${k.wall.def}·피해 -${k.wall.cut}%)</p>`;
 h+=`<div class="v2chips">${RES_ORDER.map(r=>resChip(r,k.res[r])).join('')}</div>`;
 if(dd.ep2&&dd.ep2.trap)h+=`<p class="v2no">🔒 벨카르딘의 결계! 새 건설을 시작할 수 없어요. '이야기·시험'에서 결계를 풀어요.</p>`;
 if(k.clockBack)h+=`<p class="muted">기기 시계가 뒤로 간 것을 ${k.clockBack}번 보았어요. 그동안의 생산은 더 주지 않아요.</p>`;
 // 승급권·우편
 const tix=Object.entries(k.tix).filter(([,v])=>v==='have');if(tix.length)h+=`<div class="v2box"><h3>🎫 왕궁 승급권</h3>${tix.map(([lv])=>{const c=KD2().canTicket(dd.kd2,+lv);return `<button class="pri" data-tix="${lv}" ${c.ok?'':'disabled'}>왕궁 Lv${lv} 로 올리기 (무료)</button>${c.ok?'':` <small>${esc(why(c.why))}</small>`}`}).join(' ')}</div>`;
 if(dd.kd2.mail.length)h+=`<div class="v2box"><h3>📬 우편함 (이야기 보상)</h3>${dd.kd2.mail.map(m=>`<div class="row">${esc(m.txt)}: ${costTxt(m.bag)} <button data-mail="${esc(m.id)}">받기</button></div>`).join('')}</div>`;
 if(dd.ep2&&(dd.ep2.pendItems||[]).length)h+=`<div class="v2box">🎁 가방이 가득해서 못 받은 보상 장비 ${dd.ep2.pendItems.length}개 <button id="v2pend">받기</button></div>`;
 // 건물
 h+=`<h3>🏗️ 건물</h3><div class="v2grid">`+k.list.map(b=>{const c=b.can;const cls=b.busy?'busy':b.broken?'broken':(b.lv===0&&!c.ok&&/lock|gate/.test(c.why||''))?'lock':'';
  const lvTxt=b.id==='wall'?`Lv${b.lv} (자동)`:`Lv${b.lv}/10`;let act='';
  if(b.busy)act=`<small>🔨 Lv${b.busy.lv} 짓는 중 · ${cd(b.busy.to)} 남음</small>`;
  else if(b.broken)act=b.broken.until?`<small>🔧 수리 중 · ${cd(b.broken.until)}</small>`:`<small class="v2no">부서짐 (기능 멈춤, 레벨 그대로)</small><div class="row"><button data-rep="${esc(KD2().brkKey(b.id,b.i))}">🔧 ${b.broken.cost}골드 수리 (${b.broken.min}분)</button><button data-repf="${esc(KD2().brkKey(b.id,b.i))}">무료 천천히 (30분)</button></div>`;
  else if(b.id!=='wall'){const cc=K().costOf(b.id,b.lv+1);act=c.ok?`<button data-bld="${b.id}" data-i="${b.i}">${b.lv?'올리기':'짓기'} · ${costTxt(c.cost)} · ${c.min}분</button>`:(b.lv>=10?'<small>최대 레벨</small>':`<button disabled>${b.lv?'올리기':'짓기'}${cc?' · '+costTxt(cc):''}</button><small>${esc(why(c.why))}${c.need&&c.why==='palace-lock'?' (왕궁 Lv'+c.need+')':''}${c.txt?' · '+esc(c.txt):''}</small>`)}
  const pend=b.pend?Object.entries(b.pend).filter(([,v])=>v>0):[];
  return `<div class="v2b ${cls}"><div class="row"><span class="ic">${b.ic}</span><h4>${esc(b.n)}${b.id==='barracks'&&k.list.filter(x=>x.id==='barracks').length>1?' '+(b.i+1):''} <small>${lvTxt}</small></h4></div><small>${esc(b.fn)}</small>${pend.length?`<div class="row"><small>받을 것: ${pend.map(([r,v])=>K().RES_UI[r].ic+v).join(' ')}</small><button data-col="${b.id}">받기</button></div>`:''}${b.id==='barracks'&&b.lv?`<small>💂 ${(dd.kd2.troops[b.i]|0)}/${K().TROOPS_PER(b.lv)}명</small>`:''}${act}</div>`}).join('')+'</div>';
 // 대장간·방어구 제작소
 h+=['smith','armory'].map(id=>workshop(dd,st.eq[id],id,t)).join('');
 // 광산 가공
 if(KD2().lvOf(dd.kd2,'mine')>=5)h+=`<div class="v2box"><h3>⛏️ 광물 가공 (일반 광물 20 + 50골드 → 희귀 광물 1, 1분)</h3>${dd.kd2.proc?`<p>가공 중 ${dd.kd2.proc.n}개 · ${cd(dd.kd2.proc.e)} 남음</p>`:`<div class="row"><input type="number" id="procn" min="1" max="20" value="1" style="width:70px"> 개 <button id="procgo">가공 시작</button></div>`}</div>`;
 // 병영
 if(k.list.some(b=>b.id==='barracks'&&b.lv))h+=`<div class="v2box"><h3>⛺ 병력 충원</h3><p>30분마다 병영 레벨만큼, 1명에 식량 2. 지금 ${k.troops}/${k.troopCap}명. 식량이 없거나 가득 차면 멈춰요 (굶거나 사라지지 않아요).</p><label><input type="checkbox" id="autorec" ${dd.kd2.auto?'checked':''}> 자동 충원</label></div>`;
 // 길드
 if(KD2().lvOf(dd.kd2,'guild')>=1){const lv=KD2().lvOf(dd.kd2,'guild');h+=`<div class="v2box"><h3>🧭 모험가 파견 (${dd.kd2.guild.length}/${K().GUILD.slots(lv)})</h3>${dd.kd2.guild.map((g,i)=>`<div class="row">${esc((K().GUILD.areas.find(a=>a.id===g.area)||{}).n)} · ${g.e>t?cd(g.e)+' 남음':`<button data-gc="${i}">보상 받기 (${costTxt(g.rw)})</button>`}</div>`).join('')}
  <div class="row">${K().GUILD.areas.map(a=>`<button data-gd="${a.id}" ${lv>=a.lv?'':'disabled'}>${esc(a.n)} · ${a.min}분${lv>=a.lv?'':' (Lv'+a.lv+')'}</button>`).join('')}</div></div>`}
 // 펫
 if(KD2().lvOf(dd.kd2,'petcare')>=1)h+=`<div class="v2box"><h3>🐣 펫 육성소</h3>${dd.kd2.pet?`<p>🐲 아기 펫 Lv${dd.kd2.pet.lv} · 경험 ${dd.kd2.pet.xp}/${dd.kd2.pet.lv*5} · 먹이 ${dd.kd2.pet.food|0}</p><button id="petfeed">먹이 주기 (3)</button><p class="muted">펫 전투 보정은 아직 연결하지 않았어요 (RPG2 에 기존 펫 시스템 없음).</p>`:'<button id="pethatch">알 부화하기</button>'}</div>`;
 h+=`<details><summary>규칙 보기</summary><ul class="muted"><li>건물 최대 레벨은 왕궁 레벨까지. 농장 ≤ 왕궁, 창고 ≤ 농장, 병영 ≤ 농장·창고.</li><li>자원은 60분마다 생산, 시설마다 12시간분까지. 창고 + 시설 + 대기 보상을 합쳐 창고 한도를 넘지 않아요 (받기만 해서는 다시 생산되지 않고, 써야 다시 생산).</li><li>장비 자동 생산은 재료 없이 1개씩, 받아야 다음 생산. 하루 상한이 있어요.</li><li>왕궁 Lv3·4·5 는 CH07·CH09·CH17 의 승급권으로 무료로 올려요.</li></ul></details>`;
 el.innerHTML=h;bindKingdom(dd);return true}
function sig(st){const t=st.t,k=st.d.kd2;return JSON.stringify([st.kd.res,st.kd.list.map(b=>[b.lv,!!b.busy,b.broken&&(b.broken.until?1:2),b.pend,b.can&&b.can.ok]),['smith','armory'].map(i=>{const e=st.eq[i];return [e.lv,!!e.ready,!!e.job,e.today,e.wait]}),
 k.mail.length,Object.values(k.craft||{}).map(c=>c&&[c.grade,c.e<=t]),(k.guild||[]).map(g=>g.e<=t),k.proc&&k.proc.e<=t,k.pet,st.kd.tix,(st.d.ep2.pendItems||[]).length,st.d.gold|0,st.d.bag.length,st.d.ep2.trap])}
const cd=(end)=>`<span class="v2t" data-end="${end}">${fmtT(end-Date.now())}</span>`;
function workshop(d,ev,id,t){if(!ev.lv)return '';const nm=id==='smith'?'⚒️ 대장간':'🛡️ 방어구 제작소';const u=B.EQUIP_BAG.GRADE_UI;
 let h=`<div class="v2box"><h3>${nm} Lv${ev.lv}</h3><p>자동 생산: `;
 if(ev.ready)h+=`✅ ${esc(u[ev.ready.grade].n)} ${esc(slotN(ev.ready.slot))} Lv${ev.ready.lv} 완성! <button class="pri" data-eqc="${id}">가방으로 받기</button>`;
 else if(ev.job)h+=`🔨 만드는 중 · ${cd(ev.job.e)} 남음`;else if(ev.wait==='cap')h+=`오늘 ${ev.today}/${ev.cap}개를 모두 만들었어요. 내일 다시 만들어요.`;else h+='대기';
 h+=` <small>(오늘 ${ev.today}/${ev.cap})</small></p>`;
 const c=d.kd2.craft[id];const plv=B.GROWTH.levelOf(d);
 if(c)h+=`<p>직접 제작: ${esc(u[c.grade].n)} ${esc(slotN(c.slot))} Lv${c.lv} · ${c.e>t?cd(c.e)+' 남음':`<button class="pri" data-crc="${id}">받기</button>`}</p>`;
 else{const grades=['common','rare','epic','legendary'];const slots=id==='smith'?['weapon']:(ev.lv>=5?['top','bottom','hat','shoes','gloves']:ev.slots);
  h+=`<div class="row">직접 제작 <select id="cg-${id}">${grades.map(g=>{const C=K().CRAFT[g];return `<option value="${g}">${esc(u[g].n)} (건물 Lv${C.bld}, 캐릭터 Lv${C.plv})</option>`}).join('')}</select><select id="cs-${id}">${slots.map(s=>`<option value="${s}">${esc(slotN(s))}</option>`).join('')}</select><button data-cr="${id}">제작 시작</button></div><small id="cp-${id}"></small>`}
 return h+'</div>'}
const slotN=s=>({weapon:'무기',top:'상의',bottom:'하의',hat:'모자',gloves:'장갑',shoes:'신발',ring:'반지',necklace:'목걸이'})[s]||s;
function bindKingdom(d){const L=A.L,run=A.run;const q=s=>document.querySelectorAll('#kingdom '+s);
 $('kret').onclick=()=>run(()=>A.LAB.kingdom(L),'왕국 복귀');$('kall').onclick=()=>run(()=>V().kd.collectAll(L,rid()),'모두 받기');
 q('[data-bld]').forEach(b=>b.onclick=()=>run(async()=>{const r=await V().kd.build(L,b.dataset.bld,+b.dataset.i,rid());if(r&&r.ok&&!r.dup)A.celebrate('build','🏗️',(K().byId(b.dataset.bld)||{}).n+' Lv'+r.lv+' 짓기 시작!');return r},'건설'));
 q('[data-col]').forEach(b=>b.onclick=()=>run(()=>V().kd.collect(L,b.dataset.col,rid()),'받기'));
 q('[data-tix]').forEach(b=>b.onclick=()=>run(async()=>{const r=await V().kd.ticket(L,+b.dataset.tix,rid());if(r&&r.ok)A.celebrate('build','🏰','왕궁 Lv'+r.lv+'!');return r},'승급권'));
 q('[data-mail]').forEach(b=>b.onclick=()=>run(()=>V().kd.mail(L,b.dataset.mail,rid()),'우편'));
 q('[data-rep]').forEach(b=>b.onclick=()=>run(()=>V().kd.repair(L,b.dataset.rep,rid(),false),'수리'));q('[data-repf]').forEach(b=>b.onclick=()=>run(()=>V().kd.repair(L,b.dataset.repf,rid(),true),'무료 수리'));
 q('[data-eqc]').forEach(b=>b.onclick=()=>run(async()=>{const r=await V().kd.claimEq(L,b.dataset.eqc,rid());if(r&&r.ok&&r.item)A.celebrate('item','🎁','새 장비!');return r},'장비 받기'));
 q('[data-crc]').forEach(b=>b.onclick=()=>run(()=>V().kd.claimCraft(L,b.dataset.crc,rid()),'제작 장비 받기'));
 q('[data-cr]').forEach(b=>{const id=b.dataset.cr;const upd=()=>{const g=$('cg-'+id).value,s=$('cs-'+id).value;const c=KD2().canCraft(d.kd2,d,id,g,s,B.GROWTH.levelOf(d));const cost=c.cost||KD2().craftCost(id==='smith'?'weapon':'armor',g,Math.min(50,B.GROWTH.levelOf(d)));$('cp-'+id).textContent='비용: '+costTxt(cost).replace(/<[^>]+>/g,'')+(c.ok?' · '+c.min+'분':' · '+why(c.why));b.disabled=!c.ok};
  $('cg-'+id).onchange=upd;$('cs-'+id).onchange=upd;upd();b.onclick=()=>run(()=>V().kd.craft(L,id,$('cg-'+id).value,$('cs-'+id).value,rid()),'제작')});
 if($('procgo'))$('procgo').onclick=()=>run(()=>V().kd.process(L,Math.floor(+$('procn').value),rid()),'가공');
 if($('autorec'))$('autorec').onchange=()=>run(()=>V().kd.auto(L,$('autorec').checked),'자동 충원');
 q('[data-gd]').forEach(b=>b.onclick=()=>run(()=>V().kd.dispatch(L,b.dataset.gd,rid()),'파견'));q('[data-gc]').forEach(b=>b.onclick=()=>run(()=>V().kd.claimGuild(L,+b.dataset.gc,rid()),'파견 보상'));
 if($('pethatch'))$('pethatch').onclick=()=>run(()=>V().kd.hatch(L,rid()),'부화');if($('petfeed'))$('petfeed').onclick=()=>run(()=>V().kd.feed(L,rid()),'먹이');
 if($('v2pend'))$('v2pend').onclick=()=>run(()=>V().claimPendItems(L),'보상 장비')}

/* ================= 이야기·시험 ================= */
function quest(d){const el=$('quest');if(!el||!V()||!d||!d.cls||!V().on(d))return;const st=V().state(A.L);const s=st.d.ep2;const done=ch=>!!(d.labCh&&d.labCh.done&&d.labCh.done[ch]);
 let h=`<p>🤝 아르테온 왕국과의 관계: <b>${esc({none:'아직 모름',dispute:'영토 분쟁 중',independent:'독립 인정',rival:'경쟁자',ally:'연합군 동료'}[s.rel]||s.rel)}</b> · 영토 확장 ${s.land|0}</p>`;
 h+=`<h3>📜 번외 이야기</h3>`+E().SIDE.map(Q=>{const open=V().sideOpenD(st.d,Q.id);const q=s.q[Q.id]||{stages:{}};const fin=!!q.done;
  let body=`<p class="muted">${Q.after?'CH'+String(Q.after).padStart(2,'0')+' 완료 뒤':'CH'+String(Q.before).padStart(2,'0')+' 전'} · ${esc(Q.reward.txt)}</p>`;
  if(open){body+=Q.story.map(x=>`<p>${esc(x)}</p>`).join('');
   if(Q.stages)body+=`<div class="row">${Q.stages.map((S,i)=>{const w=q.stages[i];const tag=Q.id==='Q02'?(w&&w.exam?'⭐ 합격':w?'전투 승리 → 시험':''):(w?'⭐ 승리':'');
     const examBtn=Q.id==='Q02'&&w&&!w.exam?`<button class="pri" data-ex="${['T02','T03','T04'][i]}">${i+1}차 시험 (${[3,4,5][i]}문제)</button>`:'';
     return `<button data-qs="${Q.id}:${i}" ${Q.id==='Q03'&&fin?'disabled':''}>${Q.id==='Q04'?esc(S.diff)+' · ':''}${i+1}단계 전투 (${S.battle.length}명)</button>${tag?`<small>${tag}</small>`:''}${examBtn}`}).join(' ')}</div>`;
   if(Q.exam){const ex=EX().byId(Q.exam);body+=`<button class="pri" data-ex="${Q.exam}">${esc(ex.n)} 시험 (${EX().GRADES[ex.grade].q}문제 중 ${EX().GRADES[ex.grade].pass}개)</button>${s.passed[Q.exam]?' <small>⭐ 합격</small>':''}`}}
  else body+='<p class="muted">🔒 아직 열리지 않았어요</p>';
  return `<div class="v2box"><h3>${esc(Q.id)} ${esc(Q.title)} ${fin?'⭐':''}</h3>${body}</div>`}).join('');
 // CH22 왕들의 회의 (2026-12-15 25챕터 개정: 옛 CH21)
 if(done(22))h+=`<div class="v2box"><h3>👑 왕들의 회의 시험 (CH22)</h3><button class="pri" data-ex="T11">시험 보기 (6문제 중 5개)</button>${s.passed.T11?' <small>⭐ 합격 · 목걸이</small>':''}</div>`;
 // 전직 시험
 const jx=V().JOB_EXAM[d.cls];const ex=EX().byId(jx);const lv=B.GROWTH.levelOf(d);
 h+=`<div class="v2box"><h3>🎓 1차 전직 시험 · ${esc(ex.n)}</h3><p>Lv15 가 되면 전직 교관에게 시험을 봐요. 5문제 중 4문제를 맞히면 전직할 수 있어요. 떨어져도 레벨·스킬·골드·장비는 그대로이고, 다시 볼 수 있어요.</p>${s.passed[jx]?'<p>⭐ 합격! 📜 직업·스킬 화면에서 전직해요.</p>':`<button class="pri" data-ex="${jx}" ${lv>=15?'':'disabled'}>시험 보기${lv>=15?'':' (Lv15 부터, 지금 Lv'+lv+')'}</button>`}</div>`;
 // 도서관
 const lib=KD2().lvOf(st.d.kd2,'library');h+=`<div class="v2box"><h3>📚 도서관 복습</h3>${lib?`<p class="muted">복습은 보상이 없어요. 시험마다 새 문제가 나와요.</p><div class="row">${EX().EXAMS.map(e=>`<button data-rv="${e.id}">${esc(e.n)}</button>`).join('')}</div>`:'<p class="muted">🔒 도서관을 지으면 (왕궁 Lv4) 시험을 복습할 수 있어요.</p>'}
  ${statTable(s)}<p class="muted">게임 안 문제 풀이 기록이에요. IQ 나 실제 발달 검사 결과가 아니에요.</p></div>`;
 if(B.LAB_EV_UI)h=B.LAB_EV_UI.notebookHtml(d)+h;   /* 2026-12-15 여행 수첩 */
 el.innerHTML=h;if(B.LAB_EV_UI)B.LAB_EV_UI.bindNotebook(el);
 el.querySelectorAll('[data-qs]').forEach(b=>b.onclick=async()=>{const [q,i]=b.dataset.qs.split(':');story(E().SIDE.find(x=>x.id===q).title,E().SIDE.find(x=>x.id===q).story);const r=await A.run(()=>V().startQuest(A.L,q,+i),'번외 전투');if(r&&r.ok){const r2=await A.run(()=>A.LAB.startBattle(A.L),'전투 시작');if(r2&&r2.ok!==false)A.go('battle')}});
 el.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>openExam(b.dataset.ex,'real'));el.querySelectorAll('[data-rv]').forEach(b=>b.onclick=()=>openExam(b.dataset.rv,'review'))}
function statTable(s){const S=s.examStats||{};const ks=Object.keys(S);if(!ks.length)return '<p class="muted">아직 기록이 없어요.</p>';
 return `<table><tr><th>영역</th><th>푼 문제</th><th>정답률</th><th>처음 본 문제 정답률</th><th>많이 틀린 유형</th></tr>${ks.map(k=>{const x=S[k];const w=Object.entries(x.wrongTpl||{}).sort((a,b)=>b[1]-a[1])[0];return `<tr><td>${esc(XB().DOMAIN_UI[k]||k)}</td><td>${x.n}</td><td>${x.n?Math.round(x.ok/x.n*100):0}%</td><td>${x.first?Math.round(x.firstOk/x.first*100):0}%</td><td>${w?esc(w[0])+' '+w[1]+'번':'-'}</td></tr>`}).join('')}</table>`}

/* ---------- 시험 창 ---------- */
let QQ=Promise.resolve();const serial=f=>(QQ=QQ.then(f,f));   /* 시험 조작은 한 줄로: 빠른 연속 누름에서도 저장 쓰기가 겹치지 않게 */
function box(){let b=$('v2exam');if(!b){b=document.createElement('div');b.id='v2exam';b.setAttribute('role','dialog');b.innerHTML='<div></div>';document.body.appendChild(b)}return b}
async function openExam(id,mode){const r=await A.run(()=>V().examStart(A.L,id,{mode}),'시험');if(!r||r.ok===false)return;drawExam()}
function drawExam(){const st=V().state(A.L);const v=st&&st.exam;const b=box();if(!v){b.classList.remove('on');return}b.classList.add('on');const w=b.firstChild;
 if(v.over){const R=v.result;w.innerHTML=`<h2>${esc(v.n)} — ${R.abandon?'그만두기 (불합격)':R.passed?'🎉 합격!':'😢 아쉬워요'}</h2><p><b>${R.n}/${R.total}</b> 맞혔어요 (합격 ${v.pass}개 이상)${R.first?' · 첫 합격 보상을 받았어요!':''}${v.mode==='review'?' · 복습':''}</p>
   <ol class="v2res">${v.qs.map((Q,i)=>`<li><div>${esc(Q.text)}</div>${Q.map?`<div class="v2map">${esc(Q.map)}</div>`:''}<div class="${R.right[i]?'v2ok':'v2no'}">${R.right[i]?'⭕ 정답':'❌ 오답'} · 내 답: ${esc(v.ans[i]==null?'(없음)':v.ans[i])} · 정답: <b>${esc(Q.answer)}</b></div><div class="muted">풀이: ${esc(Q.explain)}</div></li>`).join('')}</ol>
   <div class="row"><button class="pri" id="v2close">닫기</button>${!R.passed&&v.mode==='real'?'<button id="v2again">새 문제로 다시 보기</button>':''}</div>`;
  $('v2close').onclick=async()=>{await A.run(()=>V().examClose(A.L));b.classList.remove('on');A.render()};if($('v2again'))$('v2again').onclick=async()=>{await V().examClose(A.L);openExam(v.id,v.mode)};return}
 const i=v.cur,Q=v.qs[i];const a=v.ans[i];
 w.innerHTML=`<div class="row" style="justify-content:space-between"><b>${esc(v.n)}</b><small>${esc(v.grade)} · ${v.total}문제 중 ${v.pass}개 · 시간 제한 없음</small></div>
  <div class="v2dots">${v.qs.map((_,j)=>`<button data-go="${j}" class="${v.answered[j]?'ans':''} ${j===i?'cur':''}" aria-label="${j+1}번 ${v.answered[j]?'답함':'안 답함'}">${j+1}</button>`).join('')}</div>
  <p class="muted">${i+1}번 · ${esc(XB().DOMAIN_UI[Q.dom]||'')} · ${esc(XB().DIFF_NAME[Q.diff]||'')}</p><div class="v2q">${esc(Q.text)}</div>${Q.map?`<div class="v2map">${esc(Q.map)}</div>`:''}
  ${Q.input==='choice'?`<div class="v2ch">${Q.choices.map(c=>`<button data-a="${esc(c)}" class="${a===c?'sel':''}">${esc(c)}</button>`).join('')}</div>`:`<input id="v2num" inputmode="numeric" value="${esc(a||'')}" style="font-size:22px;width:140px"> <button id="v2numok">답 정하기</button>`}
  <div class="row" style="margin-top:12px"><button id="v2prev" ${i?'':'disabled'}>◀ 이전</button><button id="v2next" ${i<v.total-1?'':'disabled'}>다음 ▶</button><button class="pri" id="v2sub">제출하기</button><button class="dng" id="v2quit">그만두기</button></div>
  <p class="muted">답은 제출하기 전까지 몇 번이든 바꿀 수 있어요. 정답과 풀이는 제출한 뒤에 보여 줘요.</p>`;
 w.querySelectorAll('[data-go]').forEach(x=>x.onclick=()=>serial(async()=>{await V().examGo(A.L,+x.dataset.go);drawExam()}));
 w.querySelectorAll('[data-a]').forEach(x=>x.onclick=()=>serial(async()=>{await V().examAnswer(A.L,i,x.dataset.a);drawExam()}));
 if($('v2numok'))$('v2numok').onclick=()=>{const v=$('v2num').value;serial(async()=>{await V().examAnswer(A.L,i,v);drawExam()})};
 $('v2prev').onclick=()=>serial(async()=>{await V().examGo(A.L,i-1);drawExam()});$('v2next').onclick=()=>serial(async()=>{await V().examGo(A.L,i+1);drawExam()});
 $('v2sub').onclick=async()=>{const miss=v.answered.filter(x=>!x).length;if(miss&&!await A.ask(`아직 답하지 않은 문제가 ${miss}개 있어요. 제출할까요?`))return;const r=await serial(()=>V().examSubmit(A.L,false));if(r&&r.ok&&r.result.passed)A.celebrate('build','🎓','합격!');drawExam()};
 $('v2quit').onclick=async()=>{if(!await A.ask('그만두면 이번 시험은 불합격이에요. 다음에 새 문제로 다시 볼 수 있어요. 그만둘까요?'))return;await serial(()=>V().examSubmit(A.L,true));drawExam()}}

/* ---------- 이야기 창 (챕터 시작) ---------- */
function story(title,lines){const b=box();b.classList.add('on');b.firstChild.innerHTML=`<div class="v2story"><h2>📖 ${esc(title)}</h2>${lines.map(x=>`<p>${esc(x)}</p>`).join('')}</div><button class="pri" id="v2sok">시작!</button>`;$('v2sok').onclick=()=>b.classList.remove('on')}
function chapterStory(ch){const c=E().CHAPTERS[ch-1];const ex=B.LAB_EV_UI?B.LAB_EV_UI.chapterExtra(ch).map(x=>x.who+': '+x.text):[];if(c)story(`CH${String(ch).padStart(2,'0')} ${c.title}`,c.story.concat(ex,['🎁 완료 보상: '+c.reward.txt]))}
function adv(d){const el=$('v2adv');if(!el)return;if(!d||!d.cls||!V()||!V().on(d)){el.innerHTML='';return}const cv=A.LAB.chapterView(A.L);if(!cv){el.innerHTML='';return}
 const nx=cv.next;const c=nx&&E().CHAPTERS[nx-1];const s=V().state(A.L);const sk=Object.keys(E().SKILL_UNLOCK).filter(k=>!s.ep2.skills[k]).map(k=>`${E().SKILL_TXT[k]} (CH${String(E().SKILL_UNLOCK[k]).padStart(2,'0')})`);
 el.innerHTML=(c?`<div class="v2story"><b>CH${String(nx).padStart(2,'0')} ${esc(c.title)}</b> · ${esc(E().REGIONS[c.region])} · 추천 Lv${c.lv[0]}~${c.lv[1]}<p>${esc(c.story[0])}</p><small>🎁 ${esc(c.reward.txt)}</small></div>`:'<div class="v2story">🎉 EP1 의 모든 챕터를 마쳤어요! EP2 를 기다려요.</div>')+(sk.length?`<p class="muted">🔒 잠긴 스킬: ${esc(sk.join(', '))}</p>`:'')}
/* 가방 잠금·분해 */
function bag(d){const el=$('v2bag');if(!el)return;if(!d||!d.cls||!V()||!V().on(d)){el.innerHTML='';return}const s=V().state(A.L);const k=s.d.kd2;const u=B.EQUIP_BAG.GRADE_UI;
 el.innerHTML=`<details><summary>🔒 잠금 · ♻️ 분해 (${s.kd.bag.used}/${s.kd.bag.cap}칸)</summary><p class="muted">분해는 대장간(무기)·방어구 제작소(방어구)에서 해요. 착용 중·잠금 장비, 장신구, 신화 장비는 분해할 수 없어요.</p>`+
  s.d.bag.slice(-60).reverse().map(it=>{const c=KD2().canDismantle(k,s.d,it);const lk=KD2().isLocked(k,it.uid);return `<div class="row"><span style="min-width:180px">${esc((u[it.grade]||{}).n||it.grade)} ${esc(slotN(it.slot))} Lv${it.lv}</span><button data-lk="${esc(it.uid)}" data-v="${lk?0:1}">${lk?'🔓 잠금 풀기':'🔒 잠그기'}</button><button data-ds="${esc(it.uid)}" data-g="${esc(it.grade)}" ${c.ok?'':'disabled'}>♻️ 분해</button>${c.ok?'':`<small>${esc(why(c.why))}</small>`}</div>`}).join('')+'</details>';
 el.querySelectorAll('[data-lk]').forEach(b=>b.onclick=()=>A.run(()=>V().kd.lock(A.L,b.dataset.lk,b.dataset.v==='1'),'잠금'));
 el.querySelectorAll('[data-ds]').forEach(b=>b.onclick=async()=>{if(['epic','legendary'].includes(b.dataset.g)&&!await A.ask('영웅 이상 장비예요. 정말 분해할까요? 되돌릴 수 없어요.',true))return;A.run(()=>V().dismantle(A.L,b.dataset.ds),'분해')})}
function render(d){try{quest(d);adv(d);bag(d);if(B.LAB_EV_UI)B.LAB_EV_UI.check(d);const st=V()&&d&&d.cls&&V().on(d)?V().state(A.L):null;if(st&&st.exam&&!$('v2exam')?.classList.contains('on'))drawExam()}catch(e){console.error(e)}}
const API={attach,kingdom,render,chapterStory,story,openExam,drawExam,why,guiHooks};
(root.BP2=root.BP2||{}).LAB_V2_UI=API;
})(typeof window!=='undefined'?window:globalThis);
