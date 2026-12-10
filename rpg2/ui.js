/* 두뇌 RPG 리뉴얼 (Phase 25) · 화면 흐름
   나의 왕국 → 직업 및 스킬 선택 → 월드맵 → 모험가의 숲(기본형·탐험형) → 몬스터 발견 → 턴제 전투 → 보상 → 왕국 복귀
   - 기존 앱의 화면 전환(go)·그리기(makeScene·drawHero·drawMon)는 BPX로만 쓴다.
   - 저장은 rpg2/store.js (brainpark-rpg2-v1). 기존 brainpark-v2는 나이·이름만 읽는다. */
(function(root){
'use strict';
const BP2=root.BP2,D=BP2.DATA,MG=BP2.MG,MG2=BP2.MG2,BT=BP2.BATTLE,HU=BP2.HUNT,ST=BP2.STORE,RNG=BP2.RNG,RU=BP2.RULES,MANA=BP2.MANA,DEF=BP2.DEF;
const X=()=>root.BPX;
const TEST=/bptest/.test(location.hash);if(TEST)root.__R2TEST=true;
/* Phase 26 테스트 화면: 주소에 #rpg2test 가 있을 때만 테스트 전용 값(MP 제안값·게이지 테스트값)과 직업 스킬 전부 보유를 켠다.
   운영 값이 아니며 저장에 보유 스킬을 쓰지 않는다. 화면 위에 항상 표시한다 */
if(/rpg2test/.test(location.hash))RU.setMode('test',{allSkills:!/noskills/.test(location.hash)});
const C=()=>RU.cfg();
/* Phase 27.5-6 신규 메인 화면(왕국 건설·몬스터 사냥 두 메뉴). 운영 기본 화면 전환은 별도 승인 전까지 꺼 둔다 (MAIN.enabled=false).
   테스트 화면에서만 주소에 #bptest…r2main 이 있으면 신규 메인으로 들어간다 (학습 왕국·기존 RPG·미니게임 연습 메뉴 숨김) */
const MAIN=Object.freeze({enabled:false});
const mainOn=()=>MAIN.enabled===true||(TEST&&/r2main/.test(location.hash));
if(mainOn()&&root.document&&document.body)document.body.classList.add('r2main');
/* Phase 27.5-6 신규 15종 출제 경로.
   'live' : 운영 활성화(MG2.LIVE.enabled + 준비 완료) 뒤. 'full': 테스트 전용 통합 경로(#bptest 에서 __r2mg2full=true 또는 주소 r2full) — 강제 게임 없이 15종 전체 무작위.
   'pool' : 테스트 게임 목록(__r2mg2pool) 강제. null: 기존 8종 (운영 현재 상태).
   'live'·'full' 에서는 생성에 실패해도 기존 8종으로 돌아가지 않는다 (MP·이력 그대로 스킬 선택으로). */
/* Phase 27.5-7: 운영 '활성화 의도'(RU.LIVE_MG2)와 실제 '준비 상태'(MG2.readiness)를 나눈다.
   의도 false → 기존 8종. 의도 true → 항상 'live' (준비가 안 됐거나 MG2 모듈이 없으면 출제 실패로 처리: 기존 8종 대체 금지).
   테스트 화면에서만 __r2liveIntent=true 로 의도를 켠 경우를 흉내 낼 수 있다 (운영 값은 바뀌지 않음) */
const liveIntent=()=>(RU.LIVE_MG2&&RU.LIVE_MG2.enabled===true)||(TEST&&root.__r2liveIntent===true);
function mg2Mode(){
 if(liveIntent())return 'live';
 if(!MG2)return null;
 if(TEST&&Array.isArray(root.__r2mg2pool))return 'pool';
 if(TEST&&(root.__r2mg2full===true||/r2full/.test(location.hash)))return 'full';
 return null}
const newGames=()=>{const m=mg2Mode();return !!MG2&&(m==='live'||m==='full')};
const testBanner=()=>RU.mode()==='test'?`<p class="r2-testbar jua">🧪 테스트 설정값 사용 중 — MP 제안값·방어 게이지 테스트값${C().testAllSkills?'·모든 스킬 보유':''} (운영 값 아님)</p>`:'';
const mpCostText=s=>{const k=MANA.cost(s,C());return s.cat==='sub'?'MP 0':k==null?'MP 미정':`MP ${k}`};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls=root.localStorage;
let G=null;                          // 지금 저장 데이터
const load=()=>G=ST.load(ls);
const save=()=>{if(!ST.save(ls,G))console.warn('[rpg2] 저장 확인 실패')};
const age=()=>{const a=(X().S&&X().S.age)||ST.readOld(ls).age||7;return MG.ageKey(a)};
const view=()=>X().view;
const go=fn=>X().go(fn);
const sfx=k=>{try{X().sfx(k)}catch(e){}};
const say=t=>{try{X().say(t)}catch(e){}};
const skillDmgText=s=>{const r=a=>a[0]===a[1]?`${a[0]}`:`${a[0]}~${a[1]}`;let t=`피해 ${r(s.dmg)}`+(s.crit?` · 크리 ${r(s.crit)}`:' · 크리 없음');
 t+=` · 무기 공격력 ×${Math.round(BP2.DMG.weaponMult(s)*100)}%`;
 if(s.aoe&&s.aoe.type==='pct')t+=` · 광역(2명 ${s.aoe.pct[2]*100}%·3명 ${s.aoe.pct[3]*100}%)`;if(s.aoe&&s.aoe.type==='split')t+=' · 광역(피해를 나눔)';
 if(s.volley)t+=' · 1명 3발·2명 각 2발·3명 각 1발';if(s.rain)t+=' · 몬스터 1·2·3마리: 5~7·6~8·7~9발, 적중 70·60·50%';if(s.status&&s.status.freeze)t+=' · 50% 결빙';return t};
/* 스킬의 미니게임 안내. 신규 15종 출제(live·full)에서는 모든 스킬이 같은 15종 중 무작위이고, 단계는 복잡도·나이는 내용을 바꾼다.
   운영(현재, 기존 8종)에서는 그 분류의 기존 게임 이름을 그대로 보여 준다 (실제 출제와 다른 안내를 하지 않기 위해) */
const gamesOf=s=>newGames()?`${MG2.LIST.length}종 미니게임 중 무작위 · ${D.CATS[s.cat].n} 단계 복잡도 · 나이에 맞는 내용`:D.CATS[s.cat].games.map(g=>D.GAMES[g].n).join(' / ');
const skillLead=()=>newGames()?`스킬을 쓰면 ${MG2.LIST.length}종 미니게임 중 하나가 무작위로 나와요 (바로 전 게임은 빼고). 스킬 단계(보조·주·강화·필살기)가 높을수록 게임이 복잡해지고, 나이에 맞춰 문제 내용이 바뀌어요.`:'스킬을 쓰면 그 분류의 미니게임이 무작위로 나와요!';
/* 작은 그림: 캐릭터·몬스터를 캔버스로 그려 이미지로 */
const cache={};
function heroPic(cls,size){const k='h'+cls+size;if(cache[k])return cache[k];try{const cv=document.createElement('canvas');cv.width=cv.height=size*2;const c=cv.getContext('2d');c.scale(2,2);c.translate(size*.5,size*.94);const s=size/160;c.scale(s,s);X().drawHero(c,{cls,eq:{},job:0,t:.3,act:'idle',k:0,look:{}});return cache[k]=cv.toDataURL()}catch(e){return ''}}
function monPic(id,size){const k='m'+id+size;if(cache[k])return cache[k];try{const a=D.MONSTERS[id].art,cv=document.createElement('canvas');cv.width=cv.height=size*2;const c=cv.getContext('2d');c.scale(2,2);c.translate(size*.5,size*.94);const s=size/(a.box*1.25);c.scale(s,s);X().drawMon(c,Object.assign({sz:1},a),{t:.4,mode:'idle',k:0});return cache[k]=cv.toDataURL()}catch(e){return ''}}
// 뒤로 가기: 신규 메인(mainOn)에서는 '학습 왕국' 대신 메인 화면으로. back==='none' 이면 버튼 없음 (처음 시작하는 사용자)
const top=(title,back)=>{if(back==='hub'&&mainOn())back='main';return testBanner()+`<div class="r2-top">${back==='none'?'<span></span>':`<button class="go alt r2-back" data-nav="${back||'kingdom'}">← ${back==='hub'?'학습 왕국':back==='main'?'메인':back==='map'?'월드맵':back==='forest'?'모험가의 숲':'왕국'}</button>`}<b class="jua">${esc(title)}</b><span class="r2-gold jua">💰 ${G.gold} 골드</span></div>`};
function nav(e){const b=e.target.closest('[data-nav]');if(!b)return false;const n=b.dataset.nav;sfx('tap');
 if(n==='hub'&&!mainOn()){go(()=>{try{root.LEARN.hub()}catch(err){X().view.innerHTML=''}});return true}
 if(n==='skills')skillBack='kingdom';
 go(({main,hub:main,hunt:huntMenu,kingdom,map:worldMap,forest,cls:classPick,skills:skillPick,practice})[n]||kingdom);return true}
let skillBack='kingdom';

/* ---------- 나의 왕국 (시작점·복귀 장소) ---------- */
function kingdom(){load();if(!G.cls){go(classPick);return}
 const h=G.hunt;
 view().innerHTML=`<section class="r2 r2-king">${top('나의 왕국','hub')}
  <div class="r2-stage"><canvas id="r2cv" aria-label="나의 왕국"></canvas></div>
  <div class="r2-kinfo"><span class="chip">${esc(D.CLASSES[G.cls].n)} · Lv ${G.lv}</span><span class="chip">HP ${G.hp==null?ST.maxHp(G):G.hp} / ${ST.maxHp(G)}</span><span class="chip">MP ${ST.maxMp(G,C())==null?'미정':ST.curMp(G,C())+' / '+ST.maxMp(G,C())}</span><span class="chip">경험치 ${G.exp}</span><span class="chip">처치 ${Object.values(G.kills).reduce((a,b)=>a+b,0)}마리</span>${G.drops.length?`<span class="chip">🎁 장비 상자 ${G.drops.length}개 (장비 정해지면 열려요)</span>`:''}</div>
  <div class="r2-menu">
   ${mainOn()?'<button class="go" data-nav="hunt">⚔️ 몬스터 사냥으로</button>':'<button class="go" data-nav="map">🗺️ 월드맵으로 출발</button>'}
   ${h&&!h.over?`<button class="go alt" id="r2resume">⚔️ 이어서 사냥 (${h.mode==='basic'?'기본형':'탐험형'})</button>`:''}
   <button class="go alt" data-nav="skills">✨ 스킬 장착 (${G.skills.length}/${D.MAX_EQUIP})</button>
   <button class="go alt" data-nav="cls">🧙 직업 바꾸기</button>
   ${mainOn()?'':'<button class="go alt" data-nav="practice">🧩 미니게임 연습</button>'}
  </div>
  <div class="r2-build"><b class="jua">🏗️ 왕국 건설</b><p>사냥으로 모은 골드로 왕국을 지을 거예요. 건물과 건설 규칙은 아직 준비 중이에요.</p></div></section>`;
 kingdomScene();
 view().onclick=e=>{if(nav(e))return;if(e.target.closest('#r2resume'))resumeHunt()}}
function kingdomScene(){const cv=document.getElementById('r2cv');if(!cv)return;const nar=X().nar(),W=nar?640:960,H=nar?300:300,GY=H*.86;
 X().makeScene(cv,W,H,(c,dt,sc)=>{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#7cc8ff');g.addColorStop(1,'#e3f6ff');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.fillStyle='#fff3a6';c.beginPath();c.arc(W*.85,H*.2,28,0,7);c.fill();
  c.fillStyle='#9fd39a';c.beginPath();c.ellipse(W*.3,GY+10,W*.45,90,0,Math.PI,0);c.fill();c.fillStyle='#8ad16a';c.fillRect(0,GY,W,H-GY);
  // 성 (임시 캔버스 그림)
  const cx=W*.62,ink='#2b2140';c.lineWidth=4;c.strokeStyle=ink;c.lineJoin='round';
  const tower=(x,w,h,col)=>{c.fillStyle=col;c.fillRect(x-w/2,GY-h,w,h);c.strokeRect(x-w/2,GY-h,w,h);for(let i=0;i<3;i++){c.fillRect(x-w/2+i*w/3+2,GY-h-12,w/3-6,12);c.strokeRect(x-w/2+i*w/3+2,GY-h-12,w/3-6,12)}
   c.fillStyle='#e5484d';c.beginPath();c.moveTo(x,GY-h-60);c.lineTo(x+4,GY-h-60);c.lineTo(x+4,GY-h-12);c.lineTo(x,GY-h-12);c.fill();c.beginPath();c.moveTo(x+4,GY-h-60);c.lineTo(x+30+Math.sin(sc.t*4)*4,GY-h-50);c.lineTo(x+4,GY-h-40);c.closePath();c.fill();c.stroke()};
  tower(cx-110,60,150,'#d9d2c4');tower(cx+110,60,150,'#d9d2c4');c.fillStyle='#ece6da';c.fillRect(cx-80,GY-110,160,110);c.strokeRect(cx-80,GY-110,160,110);tower(cx,80,190,'#e6dfd2');
  c.fillStyle='#7a4a2a';c.beginPath();c.moveTo(cx-22,GY);c.lineTo(cx-22,GY-40);c.arc(cx,GY-40,22,Math.PI,0);c.lineTo(cx+22,GY);c.closePath();c.fill();c.stroke();
  // 건설 예정지 (점선 칸, 규칙 미정)
  c.setLineDash([8,6]);c.strokeStyle='rgba(43,33,64,.5)';for(let i=0;i<3;i++)c.strokeRect(W*.05+i*70,GY-50,56,46);c.setLineDash([]);
  c.save();c.translate(W*.3,GY);c.scale(1.05,1.05);X().drawHero(c,{cls:G.cls,eq:{},job:0,t:sc.t,act:'idle',k:0,look:{}});c.restore()})}

/* ---------- 직업 고르기 ---------- */
function classPick(){load();
 view().innerHTML=`<section class="r2">${top('직업 고르기',G.cls?'kingdom':mainOn()?'none':'hub')}
  <p class="r2-lead">함께 모험할 직업을 골라요. 처음에는 보조 스킬 1개만 가지고 시작하고, 나머지 스킬은 사냥으로 얻어요.</p>
  <div class="r2-cls">${D.CLASS_ORDER.map(id=>{const C=D.CLASSES[id];return `<button class="r2-ccard${G.cls===id?' on':''}" data-c="${id}" style="--c:${C.col}">
   <img src="${heroPic(id,120)}" alt="" width="120" height="120"><b class="jua">${C.n}${C.en?` <small>${C.en}</small>`:''}</b><span>${D.RANGE_N[C.range]} · 기본 HP ${C.hp} · MP ${MANA.maxMp(id,RU.cfg())==null?'미정':MANA.maxMp(id,RU.cfg())}</span><span>${esc(D.BASE_WEAPON[id].n)} · 공격력 +${D.BASE_WEAPON_ATK}</span>
   <small>${D.SKILLS.filter(s=>s.cls===id).map(s=>esc(s.n)).join(' · ')}</small></button>`}).join('')}</div></section>`;
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('.r2-ccard');if(!b)return;sfx('tap');
  const id=b.dataset.c;const first=!G.cls;if(G.cls!==id){ST.chooseClass(G,id,C());G.hunt=null;save()}skillBack=first&&mainOn()?'main':'kingdom';go(skillPick)}}

/* ---------- 스킬 장착 (Phase 26): 분류별 1개씩 최대 4개, 가진 스킬만 ---------- */
function skillPick(){load();if(!G.cls){go(classPick);return}
 const mine=D.SKILLS.filter(s=>s.cls===G.cls),own=ST.owned(G,C());
 const slot={};G.skills.forEach(id=>{if(own.includes(id))slot[D.SKILL[id].cat]=id});
 function draw(){const n=Object.keys(slot).length;view().innerHTML=`<section class="r2">${top('스킬 장착',skillBack==='main'?'main':'kingdom')}
  <p class="r2-lead">분류마다 스킬을 1개씩, 모두 ${D.MAX_EQUIP}개까지 장착해요. ${esc(skillLead())} <b class="jua">${n} / ${D.MAX_EQUIP}</b></p>
  <div class="r2-slots4">${D.CAT_ORDER.map(cat=>{const id=slot[cat],has=mine.some(s=>s.cat===cat&&own.includes(s.id));return `<div class="r2-slot c-${cat}${id?' on':''}"><span class="r2-cat c-${cat}">${esc(D.CATS[cat].n)}</span><b class="jua">${id?esc(D.SKILL[id].n):has?'비어 있음':'🔒 잠김'}</b><small>${id?esc(mpCostText(D.SKILL[id])):has?'아래에서 골라요':'사냥으로 얻어요'}</small></div>`}).join('')}</div>
  <div class="r2-skills">${mine.map(s=>{const ok=own.includes(s.id),on=slot[s.cat]===s.id;return `<button class="r2-sk${on?' on':''}${ok?'':' locked'}" data-s="${s.id}" aria-pressed="${on}" ${ok?'':'aria-disabled="true"'}>
   <span class="r2-cat c-${s.cat}">${esc(D.CATS[s.cat].n)}</span><b class="jua">${ok?'':'🔒 '}${esc(s.n)}</b><span>${esc(s.desc)}</span><small>${esc(skillDmgText(s))}</small><small class="mgn">🧩 ${esc(gamesOf(s))} · ${esc(mpCostText(s))}</small>${ok?'':'<small class="r2-lockmsg">아직 얻지 못한 스킬이에요. 사냥으로 얻을 수 있어요.</small>'}</button>`}).join('')}</div>
  <div class="r2-menu"><button class="go" id="r2ok" ${n?'':'disabled'}>${skillBack==='main'?'장착하고 시작하기':'장착하고 왕국으로'}</button></div>
  ${D.LATER_SKILLS[G.cls]?`<p class="r2-note">나중에 열릴 스킬: ${D.LATER_SKILLS[G.cls].map(esc).join(', ')} (수치가 정해지면 추가)</p>`:''}</section>`}
 draw();
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('.r2-sk');
  if(b){const id=b.dataset.s,s=D.SKILL[id];if(!own.includes(id)){say('아직 얻지 못한 스킬이에요');b.classList.add('shake');return}
   if(slot[s.cat]===id)delete slot[s.cat];else slot[s.cat]=id;sfx('tap');draw();return}
  if(e.target.closest('#r2ok')){const ids=D.CAT_ORDER.map(c=>slot[c]).filter(Boolean);const r=ST.setSkills(G,ids,C());if(r.ok){save();go(skillBack==='main'?main:kingdom)}else say('장착할 수 없는 스킬이 있어요')}}}

/* ---------- 월드맵: 왕국은 맨 아래, 위쪽으로 장소 ---------- */
function worldMap(){load();if(!G.cls){go(classPick);return}
 const P=D.WORLD.places;
 view().innerHTML=`<section class="r2">${top('월드맵',mainOn()?'main':'kingdom')}
  <div class="r2-world" style="--rows:${Math.max(...P.map(p=>p.y))+1}">
   ${P.map(p=>`<button class="r2-place" data-p="${p.id}" style="--x:${p.x};--y:${p.y}"><span class="r2-pic">🌲🌳🌲</span><b class="jua">${esc(p.n)}</b><small>몬스터 Lv ${p.lv[0]}~${p.lv[1]}</small>${p.id==='forest'&&G.hunt&&!G.hunt.over?`<small class="r2-live">⚔️ 사냥 진행 중</small>`:''}</button>`).join('')}
   <span class="r2-road" aria-hidden="true"></span>
   <button class="r2-place home" data-nav="kingdom" style="--x:${D.WORLD.kingdom.x};--y:0"><span class="r2-pic">🏰</span><b class="jua">${esc(D.WORLD.kingdom.n)}</b><small>여기서 출발해요</small></button>
  </div></section>`;
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('[data-p]');if(b&&b.dataset.p==='forest'){sfx('tap');go(forest)}}}

/* ---------- 모험가의 숲: 기본형·탐험형 ---------- */
function forest(){load();if(!G.cls){go(classPick);return}if(!G.skills.length){go(skillPick);return}
 const M=mainOn(),h=G.hunt,live=M&&h&&!h.over;let armed=null;
 view().innerHTML=`<section class="r2">${top(M?'몬스터 사냥 · 모험가의 숲':'모험가의 숲','map')}
  ${live?`<div class="r2-menu"><button class="go" id="r2resume">⚔️ 이어서 사냥 (${h.mode==='basic'?'기본형':'탐험형'})</button></div><p class="r2-note">새로 시작하면 진행 중인 사냥은 끝나고, HP·MP가 가득 찬 상태로 다시 출발해요.</p>`:''}
  <p class="r2-lead">어떻게 사냥할까요? 장착한 스킬: ${G.skills.map(id=>esc(D.SKILL[id].n)).join(', ')}</p>
  <div class="r2-modes">
   <button class="r2-mode" data-m="basic"><b class="jua">⚔️ 기본형</b><span>정해진 순서로 몬스터를 만나요</span><small>5회 전투 · Lv1 → Lv2 → Lv3 → Lv2 두 마리 → 고블린 킹과 Lv1~2 한 마리</small></button>
   <button class="r2-mode" data-m="explore"><b class="jua">🧭 탐험형</b><span>숲을 직접 돌아다니며 싸울 몬스터를 골라요</span><small>20×20칸 · Lv1~4 몬스터 15마리 · 처치 후 60초에 다시 등장</small></button>
  </div></section>`;
 view().onclick=e=>{if(nav(e))return;if(e.target.closest('#r2resume')){sfx('tap');resumeHunt();return}const b=e.target.closest('[data-m]');if(!b)return;sfx('tap');
  // 신규 메인: 진행 중인 사냥이 있으면 두 번 눌러야 새로 시작 (실수로 사냥 초기화·회복되지 않게)
  if(live&&armed!==b.dataset.m){armed=b.dataset.m;view().querySelectorAll('[data-m]').forEach(x=>x.classList.toggle('armed',x===b));const t=b.querySelector('span');if(t)t.textContent='한 번 더 누르면 새로 시작해요 (진행 중인 사냥은 끝나요)';return}
  startHunt(b.dataset.m)}}

/* ---------- Phase 27.5-6 신규 메인 화면: 왕국 건설 · 몬스터 사냥 (보조 메뉴: 프로필·설정) ----------
   운영 기본 화면은 아직 학습 왕국(MAIN.enabled=false). 테스트 화면 #bptest…r2main 에서만 index.html home() 이 이 화면을 연다.
   이 화면으로 오가는 것만으로는 회복·사냥 초기화·보상이 일어나지 않는다 (load 만 하고 저장하지 않음) */
function main(){load();if(!G.cls){classPick();return}if(!G.skills.length){skillBack='main';skillPick();return}
 const P=X().S||{},h=G.hunt,live=h&&!h.over;
 view().innerHTML=`<section class="r2 r2-main">${testBanner()}
  <div class="r2-top"><span></span><b class="jua">두뇌 RPG</b><button class="go alt r2-more" id="r2more" aria-expanded="false" aria-controls="r2sub">☰ 더보기</button></div>
  <div class="r2-sub" id="r2sub" hidden><button class="go alt" id="r2prof">👤 이름·나이 바꾸기</button><button class="go alt" id="r2opt">⚙️ 소리·화면 설정</button></div>
  <p class="r2-hello jua">안녕, ${esc(P.name||'모험가')}! <span class="chip">${esc(D.CLASSES[G.cls].n)} · Lv ${G.lv}</span> <span class="chip">💰 ${G.gold} 골드</span></p>
  <div class="r2-main2">
   <button class="r2-big king" data-nav="kingdom"><span class="r2-bigic" aria-hidden="true">🏰</span><b class="jua">왕국 건설</b><small>내 상태 · 직업 · 스킬 장착 · 골드·경험치 · 장비 상자</small></button>
   <button class="r2-big hunt" data-nav="hunt"><span class="r2-bigic" aria-hidden="true">⚔️</span><b class="jua">몬스터 사냥</b><small>${live?`진행 중인 사냥 이어하기 (${h.mode==='basic'?'기본형':'탐험형'})`:'기본형 5회 전투 · 탐험형 20×20 숲'}</small></button>
  </div></section>`;
 view().onclick=e=>{if(nav(e))return;
  const m=e.target.closest('#r2more');if(m){const sub=document.getElementById('r2sub'),open=sub.hidden;sub.hidden=!open;m.setAttribute('aria-expanded',String(open));sfx('tap');return}
  if(e.target.closest('#r2prof')){sfx('tap');go(root.BP.setup);return}
  if(e.target.closest('#r2opt')){sfx('tap');try{root.LEARN.optModal()}catch(err){}return}}}
/* Phase 27.6 월드맵 유지 (사용자 확정 A안): 메인 → 몬스터 사냥 → 월드맵 → 사냥터(모험가의 숲) → 기본형·탐험형. 지도 이동만으로는 저장하지 않는다 */
function huntMenu(){worldMap()}
// #bptest에서만 시간 고정/전진 가능 (실제 플레이에는 벽시계 사용).
const huntNow=()=>TEST&&Number.isFinite(root.__r2huntNow)?root.__r2huntNow:Date.now();
function startHunt(mode){load();const r=RNG.sys;
 G.hunt=mode==='basic'?HU.createBasic(r):HU.createExplore(r,huntNow());
 // Phase 26 19: 왕국에 있으면 HP·MP 가득 (왕국에서 출발), 한 사냥 안에서는 이어지고 승리마다 10% 회복
 ST.restoreAll(G,C());save();go(mode==='basic'?basicHunt:exploreHunt)}
function resumeHunt(){go(G.hunt.mode==='basic'?basicHunt:exploreHunt)}

/* 기본형 진행 */
function basicHunt(){load();const h=G.hunt;if(!h||h.mode!=='basic'){go(kingdom);return}
 const names=Object.assign({middle:'중간 구간'},Object.fromEntries(D.BASIC_PLAN.map(s=>[s.id,s.n])));
 view().innerHTML=`<section class="r2">${top('모험가의 숲 · 기본형','kingdom')}
  ${h.version!==2?'<p class="r2-note">이전 사냥 기록을 이어서 진행해요. 왕국에 돌아가 새로 출발하면 5회 전투가 적용돼요.</p>':''}
  <p class="r2-lead">전투 진행 ${h.at} / ${h.encounters.length}</p>
  <div class="r2-hp">HP ${G.hp} / ${ST.maxHp(G)} · MP ${ST.maxMp(G,C())==null?'미정':ST.curMp(G,C())+' / '+ST.maxMp(G,C())}</div>
  <ol class="r2-steps">${h.encounters.map((e,i)=>`<li class="${i<h.at?'done':i===h.at&&!h.done?'now':''}"><b class="jua">${i+1}. ${esc(names[e.stage]||'전투')}</b><span class="r2-mons">${e.ids.map(id=>`<img src="${monPic(id,56)}" alt="${esc(D.MONSTERS[id].n)}" title="Lv${D.MONSTERS[id].lv} ${esc(D.MONSTERS[id].n)}" width="56" height="56">`).join('')}</span>
   <small>${e.ids.map(id=>`Lv${D.MONSTERS[id].lv} ${esc(D.MONSTERS[id].n)}`).join(' · ')}</small>${i<h.at?'<span class="r2-ok">처치!</span>':''}</li>`).join('')}</ol>
  <div class="r2-menu">${h.done?`<p class="r2-clear jua">🎉 모험가의 숲 클리어!</p><button class="go" id="r2home">🏰 왕국으로 복귀</button>`:
   `<button class="go" id="r2fight">⚔️ 몬스터 발견! 전투 시작</button><button class="go alt" id="r2home">🏰 왕국으로 돌아가기</button>`}</div></section>`;
 view().onclick=e=>{if(e.target.closest('[data-nav="kingdom"]')){endHunt();go(kingdom);return}if(nav(e))return;
  if(e.target.closest('#r2fight')){const at=h.at,enc=HU.basicNext(h);if(!enc)return;
   // Phase 27.5-7: 결과 기록(onRecord)과 화면 이동(onEnd)을 나눈다 — 연출 중 화면을 떠나도 사냥 진행·패배 처리는 한 번 저장된다
   const hid=h.id;battle(enc.ids,`${h.id}:${at}`,res=>{go(res==='win'?basicHunt:()=>defeatScreen())},null,res=>{load();if(!G.hunt||G.hunt.id!==hid)return;if(res==='win'){HU.basicWin(G.hunt,at);save()}else endHunt()})}
  if(e.target.closest('#r2home')){endHunt();go(kingdom)}}}
/* 사냥 끝 = 왕국 복귀: HP·MP 100% (명세 19) */
function endHunt(){load();G.hunt=null;ST.restoreAll(G,C());save()}
function defeatScreen(){load();view().innerHTML=`<section class="r2">${top('쓰러졌어요')}<div class="r2-defeat"><p class="jua">괜찮아요! 왕국에서 쉬고 다시 도전해요.</p><p>얻은 골드·경험치는 그대로예요. 왕국에 오면 HP·MP가 가득 차요.</p><p class="r2-note">패배 보상·사망 처리는 아직 정해지지 않았어요 (#19).</p><button class="go" data-nav="kingdom">🏰 왕국으로 복귀</button></div></section>`;view().onclick=nav}

/* 탐험형: 전체 맵 스크롤·플레이어 따라가기, 방향키/터치, 배회 및 재생성 */
function exploreHunt(){load();const m=G.hunt;if(!m||m.mode!=='explore'){go(kingdom);return}
 if(HU.exTick(m,huntNow(),RNG.sys))save();
 function draw(center){const prev=view().querySelector('.r2-mapview'),sx=prev?prev.scrollLeft:0,sy=prev?prev.scrollTop:0;
  const near=new Set(HU.exNear(m).map(x=>x.uid)),byPos=new Map(m.mons.filter(q=>q.alive).map(q=>[q.x+','+q.y,q]));let cells='';
  for(let y=0;y<m.H;y++)for(let x=0;x<m.W;x++){const mon=byPos.get(x+','+y),me=m.player.x===x&&m.player.y===y;
   cells+=`<div class="r2-cell${(x*7+y*3)%5===0?' tree':''}">${mon?`<button class="r2-emon${near.has(mon.uid)?' near':''}" data-u="${esc(mon.uid)}" aria-label="Lv${D.MONSTERS[mon.id].lv} ${esc(D.MONSTERS[mon.id].n)}"><img src="${monPic(mon.id,48)}" alt="" width="48" height="48"><small>Lv${D.MONSTERS[mon.id].lv}</small></button>`:''}${me?`<img class="r2-me" src="${heroPic(G.cls,52)}" alt="나" width="52" height="52">`:''}</div>`}
  const left=m.mons.filter(q=>q.alive).length,legacy=m.version!==2;
  view().innerHTML=`<section class="r2">${top('모험가의 숲 · 탐험형','kingdom')}
   <div class="r2-hp">HP ${G.hp} / ${ST.maxHp(G)} · MP ${ST.curMp(G,C())} / ${ST.maxMp(G,C())} · 몬스터 ${left}/${m.mons.length}마리</div>
   ${legacy?'<p class="r2-note">이전 탐험 기록이에요. 왕국에 돌아가 새로 출발하면 20×20 탐험이 적용돼요.</p>':''}
   <p class="r2-lead">${m.done?'🎉 숲의 몬스터를 모두 물리쳤어요!':near.size?'옆에 있는 몬스터를 눌러 전투를 시작해요!':'화살표로 움직여 몬스터 옆으로 가요.'}</p>
   <p class="r2-mapinfo">${m.W}×${m.H} · 위치 ${m.player.x+1}, ${m.player.y+1}${legacy?'':' · 처치한 몬스터는 60초 후 다시 등장'}</p>
   <div class="r2-mapview" aria-label="탐험 지도"><div class="r2-emap" style="--w:${m.W};--h:${m.H};--cell:${D.EXPLORE.cellPx}px">${cells}</div></div>
   <div class="r2-dpad"><button data-d="up" aria-label="위">▲</button><button data-d="left" aria-label="왼쪽">◀</button><button data-d="down" aria-label="아래">▼</button><button data-d="right" aria-label="오른쪽">▶</button></div>
   <div class="r2-menu"><button class="go alt" id="r2home">🏰 왕국으로 돌아가기</button></div></section>`;
  const box=view().querySelector('.r2-mapview'),me=box.querySelector('.r2-me');
  if(center&&me){const a=me.getBoundingClientRect(),b=box.getBoundingClientRect();box.scrollLeft+=a.left+a.width/2-b.left-box.clientWidth/2;box.scrollTop+=a.top+a.height/2-b.top-box.clientHeight/2}
  else{box.scrollLeft=sx;box.scrollTop=sy}}
 draw(true);
 const move=d=>{if(HU.exMove(m,d)){save();draw(true)}};
 const key=e=>{const d={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[e.key];if(d){e.preventDefault();move(d)}};
 document.addEventListener('keydown',key);root.BP.onLeave(()=>document.removeEventListener('keydown',key));
 // BP.every는 화면 전환 시 정리된다. 전투 중에는 배회하지 않고 복귀 시 경과 시간만 반영한다.
 root.BP.every(()=>{if(HU.exTick(m,huntNow(),RNG.sys)){save();draw(false)}},250);
 view().onclick=e=>{if(e.target.closest('[data-nav="kingdom"],#r2home')){endHunt();go(kingdom);return}if(nav(e))return;const d=e.target.closest('[data-d]');if(d){move(d.dataset.d);return}
  const b=e.target.closest('[data-u]');if(b){const mon=HU.exSelect(m,b.dataset.u);if(!mon){say('조금 더 가까이 가요!');return}
   const uid=mon.uid;
   const hid=m.id;battle([mon.id],`${m.id}:${uid}`,res=>{go(res==='win'?exploreHunt:()=>defeatScreen())},[mon],res=>{load();if(!G.hunt||G.hunt.id!==hid)return;if(res==='win'){HU.exWin(G.hunt,uid,huntNow());save()}else endHunt()});return}}}

/* ---------- 전투 (Phase 26) ----------
   대상 선택 → 스킬 → 분류 미니게임(무작위) → 성공·실패 → 마나 → 적중·크리 → 피해 → 연출 → 처치 → (승리 | 몬스터 동시 공격 → 타이밍 방어 → 피해) */
/* 신규 미니게임 출제 (Phase 27.5-1): 운영은 MG2.liveEnabled() 가 false 라서 항상 null → 기존 8종.
   테스트 화면(#bptest)에서만 root.__r2mg2pool(테스트 게임 목록)로 출제해 본다 */
function mg2Pick(mode){if(!mode||!MG2||!BP2.MG2UI||typeof BP2.MG2UI.play!=='function')return null;
 if(mode==='pool')return MG2.pick({hist:G.hist,pool:root.__r2mg2pool,commit:false});
 // live·full: 준비(15종·300조합·필수 함수·화면)가 끝나지 않았으면 출제하지 않는다 (기존 8종으로 돌아가지도 않음 → 호출한 쪽이 실패 처리)
 if(!MG2.readiness().ready)return null;
 return MG2.pick({hist:G.hist,commit:false})}
const battleStatus=B=>({player:{hp:B.player.hp,maxHp:B.player.maxHp,mp:B.player.mp,maxMp:B.player.maxMp},mons:B.mons.map(m=>({n:m.n,lv:m.lv,hp:m.hp,maxHp:m.maxHp,dead:m.dead,target:m.uid===B.target}))});
/* battle(몬스터, 전투 키, onEnd(결과): 연출 뒤 화면 이동, preset, onRecord(결과): 결과가 정해진 순간 저장할 것 — 사냥 진행·패배 처리) */
function battle(ids,key,onEnd,preset,onRecord){go(()=>battleScreen(ids,key,onEnd,preset,onRecord))}
const bar=(cls,v,m)=>`<div class="r2-bar ${cls}"><i style="width:${m?Math.max(0,Math.min(100,v/m*100)):0}%"></i></div>`;
function battleScreen(ids,key,onEnd,preset,onRecord){load();const cfg=C();const rewards={};
 // 전투 판정 난수. 테스트(#bptest)에서만 window.__r2rng 로 판정 난수를 정할 수 있다 (연출 난수와 분리)
 const r=TEST?()=>(root.__r2rng?root.__r2rng():Math.random()):RNG.sys;
 const mons=preset?preset.map(p=>({uid:p.uid,id:p.id,hp:p.hp,maxHp:p.maxHp})):ids.map((id,i)=>HU.spawn(id,r,'m'+i));
 const own=ST.owned(G,cfg),name=(X().S&&X().S.name)||ST.readOld(ls).name||'';
 const B=BT.createBattle({rng:r,cfg,player:{cls:G.cls,name,lv:G.lv,hp:G.hp,maxHp:ST.maxHp(G),mp:ST.curMp(G,cfg),maxMp:ST.maxMp(G,cfg),weaponAtk:ST.weaponAtk(G),def:ST.armorDef(G)},skills:G.skills,owned:own,monsters:mons});
 const boss=ids.includes('goblinKing'),eq={};B.skills.forEach(s=>eq[s.cat]=s);
 view().innerHTML=`<section class="r2 r2-battle">${testBanner()}
  <div class="r2-pstat" id="r2pstat"></div>
  <div class="r2-stage"><canvas id="r2cv" aria-label="전투 화면"></canvas><div class="r2-mghost"></div></div>
  <p class="r2-msg jua" id="r2msg" aria-live="polite">몬스터가 나타났어요!</p>
  <div class="r2-skbar">${D.CAT_ORDER.map(cat=>{const s=eq[cat];if(s)return `<button class="r2-use c-${cat}" data-s="${s.id}" disabled><span class="r2-cat c-${cat}">${esc(D.CATS[cat].n)}</span><b class="jua">${esc(s.n)}</b><small class="r2-mp">${esc(mpCostText(s))}</small><small class="r2-why"></small></button>`;
   const has=D.SKILLS.some(x=>x.cls===G.cls&&x.cat===cat&&own.includes(x.id));
   return `<div class="r2-use r2-empty c-${cat}${has?'':' locked'}" aria-disabled="true"><span class="r2-cat c-${cat}">${esc(D.CATS[cat].n)}</span><b class="jua">${has?'장착 안 함':'🔒 미획득'}</b><small>${has?'왕국에서 장착':'사냥으로 얻어요'}</small></div>`}).join('')}</div>
  <p class="r2-note" id="r2pend"></p></section>`;
 const cv=document.getElementById('r2cv'),msg=t=>{const el=document.getElementById('r2msg');if(el)el.textContent=t};
 const ui=BP2.BUI.create(cv,{hero:{cls:G.cls,hp:G.hp,maxHp:ST.maxHp(G)},mons:B.mons,boss,sel:B.target});
 if(TEST)root.__r2battle={B,ui,refresh:()=>refresh(),stage:'enter',get recorded(){return recorded}};
 const mark=k=>{if(TEST&&root.__r2battle&&root.__r2battle.B===B)root.__r2battle.stage=k};   // 테스트: 화면 이탈 시점 맞추기
 let busy=true,ended=false,gone=false,state='등장';const pend=new Set();
 // 화면을 떠나면(휴식 안내·다른 화면) 이 전투의 남은 콜백이 새 화면을 건드리지 않게 한다 (stale callback 방지)
 root.BP.onLeave(()=>{gone=true;ended=true});
 function panel(){const el=document.getElementById('r2pstat');if(!el)return;const P=B.player;
  el.innerHTML=`<img src="${heroPic(G.cls,56)}" alt="" width="56" height="56"><div class="r2-pid"><b class="jua">${esc(D.CLASSES[G.cls].n)}${name?' · '+esc(name):''} · Lv ${P.lv}</b><span class="r2-state">${esc(state)}</span></div>
   <div class="r2-bars"><span class="r2-bl">HP</span>${bar('hp',P.hp,P.maxHp)}<span class="r2-bv" id="r2hp">${P.hp} / ${P.maxHp}</span>
   <span class="r2-bl">MP</span>${B.manaOn?bar('mp',P.mp,P.maxMp):'<div class="r2-bar mp off"><i></i></div>'}<span class="r2-bv" id="r2mpv">${B.manaOn?`${P.mp} / ${P.maxMp}`:'미정'}</span></div>`}
 const setState=t=>{state=t;panel()};
 const btns=()=>view().querySelectorAll('button.r2-use');
 function refresh(){btns().forEach(b=>{const u=B.canUse(b.dataset.s);b.disabled=busy||ended||!u.ok;b.classList.toggle('nomana',u.why==='mana');b.querySelector('.r2-why').textContent=u.why==='mana'?'MP 부족':''});panel()}
 const lock=v=>{busy=v;refresh()};
 // 대상 바꾸기: 몬스터를 누르면 (미니게임·연출 중에는 안 됨)
 cv.addEventListener('click',e=>{if(busy||ended)return;const rc=cv.getBoundingClientRect(),u=ui.pickAt((e.clientX-rc.left)/rc.width);if(u&&B.alive().length>1&&B.setTarget(u)){ui.setSel(u);sfx('tap');msg(`${D.MONSTERS[B.mons.find(m=>m.uid===u).id].n}을(를) 조준했어요`)}});
 function notePending(list){list.forEach(n=>pend.add(n));const el=document.getElementById('r2pend');if(!el)return;const ns=[...pend].sort((a,b)=>a-b);
  el.textContent=ns.length?'아직 정해지지 않은 규칙 (확인 필요 '+ns.map(n=>'#'+n).join(' ')+'): '+ns.map(n=>RU.PENDING[n-1][1]).join(', ')+(RU.mode()==='test'?' — 테스트 값·임시 동작 사용 중 (운영 값 아님)':' — 정해지기 전까지 임시 동작'):''}
 // 운영에서 마나·게이지 값이 없으면 처음부터 표시 (MP 미정 → 마나 계산 꺼짐, 게이지 미정 → 방어 없이 100%)
 if(!B.manaOn)notePending([1,2]);if(!DEF.gaugeReady(cfg))notePending([4,5]);
 const ready=()=>{msg(B.alive().length>1?'스킬을 고르세요. 몬스터를 누르면 공격 대상을 바꿀 수 있어요.':'스킬을 고르세요!');setState('내 차례');lock(false)};
 async function useSkill(id){if(busy||ended||B.phase!=='player')return;const s=D.SKILL[id];
  const st=B.begin(id);if(!st||!st.ok){if(st&&st.why==='mana'){msg(`MP가 부족해요 (${s.n}: MP ${st.cost} 필요)`);say('MP가 부족해요')}return}
  lock(true);sfx('tap');setState('미니게임 중');
  // Phase 27.5-1: 신규 미니게임(mg2)은 운영에서 꺼져 있다 (15종 미구현). 테스트(#bptest)에서만 __r2mg2pool 로 공통 화면 연결을 검사한다
  // 게임 선택 → 난이도 → 문제 생성·검증 → 실행 규칙 → 게임 화면 → 결과 1번 전달. 생성 실패면 스킬 사용을 되돌린다 (MP·이력 그대로)
  const mode=mg2Mode();let id2=null,mg;
  try{id2=mg2Pick(mode)}catch(err){id2=null}
  // Phase 27.5-6: 15종 출제(live·full)에서 게임을 못 고르면 기존 8종으로 돌아가지 않고 스킬 사용을 되돌린다 (MP·이력 그대로).
  // 'pool'(테스트 게임 목록 강제, Phase 27.5-1 검사용)은 예전처럼 후보가 없으면 기존 8종으로 넘어간다
  if((mode==='live'||mode==='full')&&!id2){B.cancelBegin();msg('문제를 만들지 못했어요. 다시 골라 주세요.');lock(false);setState('내 차례');if(TEST)root.__r2mg2err={stage:'pick',message:'no game'};return}
  if(id2){let cf2,p2,rules2;
   // 난이도·문제·실행 규칙을 한 번에 준비. 모두 성공한 뒤에만 출제 이력 기록 (실패하면 스킬 사용을 되돌린다: MP·이력 그대로)
   // 테스트 화면(#bptest)에서만 root.__r2mg2seed 로 문제 난수를 고정할 수 있다 (재현용)
   try{const seed=TEST&&root.__r2mg2seed!=null?root.__r2mg2seed:null;const o2=MG2.prepare(id2,age(),s.cat,{hist:G.hist,rng:seed!=null?RNG.seeded(seed):undefined});cf2=o2.cfg;p2=o2.problem;rules2=o2.rules}
   catch(err){B.cancelBegin();msg('문제를 만들지 못했어요. 다시 골라 주세요.');lock(false);setState('내 차례');if(TEST)root.__r2mg2err={stage:err.stage||null,message:err.message};return}
   save();msg(`${s.n}! ${MG2.get(id2).n}을(를) 풀어요`);mark('minigame');
   const out=await BP2.MG2UI.play(view().querySelector('.r2-mghost'),{id:id2,cfg:cf2,problem:p2,rules:rules2,skill:s,sfx,status:()=>battleStatus(B),
    inert:[view().querySelector('.r2-skbar'),view().querySelector('#r2pstat'),cv],autoStart:TEST&&root.__r2auto,fast:TEST&&!root.__r2slow,timeScale:TEST&&root.__r2mgScale>0?root.__r2mgScale:1});
   if(out&&out.cancelled)return;   // 화면 이탈로 취소된 미니게임 (실패·MP·보상으로 처리하지 않음)
   mg=out.battle}
  else{let p;try{p=MG.makeProblem(st.game,age(),{hist:G.hist})}catch(err){B.cancelBegin();msg('문제를 만들지 못했어요. 다시 골라 주세요.');lock(false);setState('내 차례');return}save();
   msg(`${s.n}! ${D.GAMES[st.game].n}을(를) 풀어요`);
   mg=await BP2.MGUI.play(view().querySelector('.r2-mghost'),p,{skill:s,autoStart:TEST&&root.__r2auto,fast:TEST&&!root.__r2slow});if(mg==='cancel')return}
  if(ended||gone)return;
  /* Phase 27.5-7: 결과가 정해지는 순간(연출 전에) 한 번에 저장한다 — MP, 처치 보상 전부(지급 키로 한 번), 승리 기록(회복·사냥 진행).
     연출 도중 화면을 떠나거나 새로고침해도 저장은 이미 끝나 있고, 떠난 화면의 콜백은 아무것도 바꾸지 않는다 (gone) */
  const res=B.playerAttack(id,mg);if(!res){B.cancelBegin();lock(false);return}notePending(res.pending);setState('공격 중');panel();
  load();G.mp=B.player.mp;const paid=[];
  for(const uid of res.killed){const m=B.mons.find(x=>x.uid===uid);const rw=HU.rollReward(m.id,RNG.sys);rw.mon=m.id;if(ST.pay(G,`${key}:${uid}`,rw))paid.push(uid+'');rewards[uid]=rw}
  G.hp=B.player.hp;save();
  const healed=B.phase==='win'?record('win'):false;
  const nCrit=res.hits.filter(h=>h.crit).length;
  msg(res.outcome==='fail'?'공격 불발…':res.outcome==='weak'?'약한 공격!':nCrit>1?`크리티컬 ${nCrit}번!`:nCrit?'크리티컬!':'공격 성공!');
  mark('attack');await ui.attack(s,res);if(gone)return;
  for(const uid of res.killed){mark('die');await ui.die(uid);if(gone)return;if(paid.includes(uid+'')){mark('reward');await ui.reward(uid,rewards[uid]);if(gone)return}}
  if(B.phase==='win'){ended=true;msg(healed?`승리! HP${B.manaOn?'·MP':''} 10% 회복`:'승리!');setState('승리');refresh();mark('win');await ui.win();if(gone)return;finish('win');return}
  ui.setSel(B.target);
  // 몬스터 동시 공격 → 타이밍 방어 1번
  const attackers=B.alive().filter(m=>!m.frozen).length;msg(attackers>1?`몬스터 ${attackers}마리가 한꺼번에 공격해요!`:attackers?'몬스터의 공격!':'몬스터가 얼어서 못 움직여요!');setState('방어');
  let tier=null;
  if(attackers&&DEF.gaugeReady(cfg)){mark('defense');const g=DEF.gaugeFor(B.attackLevel(),cfg);const d=await BP2.DEFUI.play(view().querySelector('.r2-mghost'),g,{count:attackers,fast:TEST&&!root.__r2slow,note:RU.mode()==='test'?'🧪 게이지 속도·구간은 테스트 값':''});if(d&&d.cancelled)return;tier=d.tier}
  if(gone)return;
  // 몬스터 턴 결과도 정해지는 순간 저장 (패배면 패배 기록까지)
  const mt=B.monsterTurn(tier);notePending(mt.pending);
  load();G.hp=B.player.hp;save();if(B.phase==='lose'){ended=true;record('lose')}
  mark('monster');await ui.monAttackAll(mt,()=>{ui.setHeroHp(B.player.hp);panel()});if(gone)return;
  if(attackers)msg(mt.tier==='evade'?'완전 회피!':`${mt.tierName}: 피해 ${mt.dmg}`);
  if(B.phase==='lose'){msg('쓰러졌어요…');setState('쓰러짐');mark('lose');await ui.down();if(gone)return;finish('lose');return}
  await new Promise(ok=>setTimeout(ok,TEST?30:400));if(!gone)ready()}
 /* 전투 결과 기록 (한 번만): 승리면 HP·MP 10% 회복(전투 키로 한 번), 그 뒤 호출한 쪽의 기록(onRecord: 사냥 진행·패배 처리).
    화면 이동은 하지 않는다. 연출이 끝나면 finish 가 화면만 옮긴다 */
 let recorded=false;
 function record(res){if(recorded)return false;recorded=true;load();G.hp=B.player.hp;if(B.manaOn)G.mp=B.player.mp;let healed=false;
  if(res==='win'&&ST.recoverWin(G,'win:'+key,cfg)){B.player.hp=G.hp;if(B.manaOn)B.player.mp=G.mp;healed=true;panel()}
  save();if(typeof onRecord==='function'){try{onRecord(res)}catch(err){console.warn('[rpg2] 전투 기록 실패',err)}}return healed}
 /* 전투 끝: 화면만 옮긴다 (떠난 화면이면 아무것도 안 함). 기록은 record 가 이미 했다 */
 function finish(res){if(!recorded)record(res);mark('finish');setTimeout(()=>{if(!gone)onEnd(res)},TEST?50:900)}
 view().onclick=e=>{const b=e.target.closest('button.r2-use');if(b)useSkill(b.dataset.s)};
 panel();ui.enter().then(()=>{if(!gone)ready()})}

/* ---------- 미니게임 연습 (저울 맞추기 같은 독립 미니게임 포함) ---------- */
function practice(){load();const A=age();
 view().innerHTML=`<section class="r2">${top('미니게임 연습')}
  <p class="r2-lead">${A>=10?'10세 이상':A+'세'} 난이도로 연습해요. 연습은 보상이 없어요.</p>
  <div class="r2-prac">${D.GAME_ORDER.map(g=>`<button class="r2-mode" data-g="${g}"><b class="jua">${esc(D.GAMES[g].n)}</b><small>${esc(D.CATS[D.GAMES[g].cat].n)} 발동 게임</small></button>`).join('')}</div>
  <div class="r2-mghost"></div><p class="r2-msg jua" id="r2msg"></p></section>`;
 view().onclick=async e=>{if(nav(e))return;const b=e.target.closest('[data-g]');if(!b||view().querySelector('.r2-mg'))return;let p;
  try{p=MG.makeProblem(b.dataset.g,A,{hist:G.hist})}catch(err){document.getElementById('r2msg').textContent='문제를 만들지 못했어요';return}
  save();const res=await BP2.MGUI.play(view().querySelector('.r2-mghost'),p,{autoStart:TEST&&root.__r2auto,fast:TEST&&!root.__r2slow});const el=document.getElementById('r2msg');if(el)el.textContent=`${D.GAMES[b.dataset.g].n}: ${res==='success'?'성공!':res==='timeout'?'시간 초과':'실패'}`}}

function enter(){load();go(G.cls?kingdom:classPick)}
BP2.UI={enter,main,mainOn,MAIN,mg2Mode,huntMenu,kingdom,classPick,skillPick,worldMap,forest,startHunt,basicHunt,exploreHunt,practice,battle,data:()=>load()};
})(window);
