/* 두뇌 RPG 리뉴얼 (Phase 25) · 화면 흐름
   나의 왕국 → 직업 및 스킬 선택 → 월드맵 → 모험가의 숲(기본형·탐험형) → 몬스터 발견 → 턴제 전투 → 보상 → 왕국 복귀
   - 기존 앱의 화면 전환(go)·그리기(makeScene·drawHero·drawMon)는 BPX로만 쓴다.
   - 저장은 rpg2/store.js (brainpark-rpg2-v1). 기존 brainpark-v2는 나이·이름만 읽는다. */
(function(root){
'use strict';
const BP2=root.BP2,D=BP2.DATA,MG=BP2.MG,BT=BP2.BATTLE,HU=BP2.HUNT,ST=BP2.STORE,RNG=BP2.RNG;
const X=()=>root.BPX;
const TEST=/bptest/.test(location.hash);if(TEST)root.__R2TEST=true;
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
 if(s.aoe&&s.aoe.type==='pct')t+=` · 광역(2명 ${s.aoe.pct[2]*100}%·3명 ${s.aoe.pct[3]*100}%)`;if(s.aoe&&s.aoe.type==='split')t+=' · 광역(피해를 나눔)';
 if(s.volley)t+=' · 1명 3발·2명 각 2발·3명 각 1발';if(s.rain)t+=' · 5~7발, 화살마다 70% 적중';if(s.status&&s.status.freeze)t+=' · 50% 결빙';return t};
const gamesOf=s=>D.CATS[s.cat].games.map(g=>D.GAMES[g].n).join(' / ');
/* 작은 그림: 캐릭터·몬스터를 캔버스로 그려 이미지로 */
const cache={};
function heroPic(cls,size){const k='h'+cls+size;if(cache[k])return cache[k];try{const cv=document.createElement('canvas');cv.width=cv.height=size*2;const c=cv.getContext('2d');c.scale(2,2);c.translate(size*.5,size*.94);const s=size/160;c.scale(s,s);X().drawHero(c,{cls,eq:{},job:0,t:.3,act:'idle',k:0,look:{}});return cache[k]=cv.toDataURL()}catch(e){return ''}}
function monPic(id,size){const k='m'+id+size;if(cache[k])return cache[k];try{const a=D.MONSTERS[id].art,cv=document.createElement('canvas');cv.width=cv.height=size*2;const c=cv.getContext('2d');c.scale(2,2);c.translate(size*.5,size*.94);const s=size/(a.box*1.25);c.scale(s,s);X().drawMon(c,Object.assign({sz:1},a),{t:.4,mode:'idle',k:0});return cache[k]=cv.toDataURL()}catch(e){return ''}}
const top=(title,back)=>`<div class="r2-top"><button class="go alt r2-back" data-nav="${back||'kingdom'}">← ${back==='hub'?'학습 왕국':back==='map'?'월드맵':back==='forest'?'모험가의 숲':'왕국'}</button><b class="jua">${esc(title)}</b><span class="r2-gold jua">💰 ${G.gold} 골드</span></div>`;
function nav(e){const b=e.target.closest('[data-nav]');if(!b)return false;const n=b.dataset.nav;sfx('tap');
 if(n==='hub'){go(()=>{try{root.LEARN.hub()}catch(err){X().view.innerHTML=''}});return true}
 go(({kingdom,map:worldMap,forest,cls:classPick,skills:skillPick,practice})[n]||kingdom);return true}

/* ---------- 나의 왕국 (시작점·복귀 장소) ---------- */
function kingdom(){load();if(!G.cls){go(classPick);return}
 const h=G.hunt;
 view().innerHTML=`<section class="r2 r2-king">${top('나의 왕국','hub')}
  <div class="r2-stage"><canvas id="r2cv" aria-label="나의 왕국"></canvas></div>
  <div class="r2-kinfo"><span class="chip">${esc(D.CLASSES[G.cls].n)} · 체력 ${D.CLASSES[G.cls].hp}</span><span class="chip">경험치 ${G.exp}</span><span class="chip">처치 ${Object.values(G.kills).reduce((a,b)=>a+b,0)}마리</span>${G.drops.length?`<span class="chip">🎁 장비 상자 ${G.drops.length}개 (장비 정해지면 열려요)</span>`:''}</div>
  <div class="r2-menu">
   <button class="go" data-nav="map">🗺️ 월드맵으로 출발</button>
   ${h&&!h.over?`<button class="go alt" id="r2resume">⚔️ 이어서 사냥 (${h.mode==='basic'?'기본형':'탐험형'})</button>`:''}
   <button class="go alt" data-nav="skills">✨ 스킬 장착 (${G.skills.length}/${D.MAX_EQUIP})</button>
   <button class="go alt" data-nav="cls">🧙 직업 바꾸기</button>
   <button class="go alt" data-nav="practice">🧩 미니게임 연습</button>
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
 view().innerHTML=`<section class="r2">${top('직업 고르기',G.cls?'kingdom':'hub')}
  <p class="r2-lead">함께 모험할 직업을 골라요. 직업마다 스킬 4개가 있어요.</p>
  <div class="r2-cls">${D.CLASS_ORDER.map(id=>{const C=D.CLASSES[id];return `<button class="r2-ccard${G.cls===id?' on':''}" data-c="${id}" style="--c:${C.col}">
   <img src="${heroPic(id,120)}" alt="" width="120" height="120"><b class="jua">${C.n}${C.en?` <small>${C.en}</small>`:''}</b><span>기본 체력 ${C.hp}</span><span>${esc(D.BASE_WEAPON[id].n)} · 공격력 +${D.BASE_WEAPON_ATK}</span>
   <small>${D.SKILLS.filter(s=>s.cls===id).map(s=>esc(s.n)).join(' · ')}</small></button>`}).join('')}</div></section>`;
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('.r2-ccard');if(!b)return;sfx('tap');
  const id=b.dataset.c;if(G.cls!==id){ST.chooseClass(G,id);G.hunt=null;save()}go(skillPick)}}

/* ---------- 스킬 장착 (사냥 출발 전, 최대 4개) ---------- */
function skillPick(){load();if(!G.cls){go(classPick);return}
 const mine=D.SKILLS.filter(s=>s.cls===G.cls);let sel=G.skills.slice();
 function draw(){view().innerHTML=`<section class="r2">${top('스킬 장착')}
  <p class="r2-lead">사냥에 가져갈 스킬을 최대 ${D.MAX_EQUIP}개 골라요. 스킬을 쓰면 그 스킬의 미니게임을 풀어요! <b class="jua">${sel.length} / ${D.MAX_EQUIP}</b></p>
  <div class="r2-skills">${mine.map(s=>`<button class="r2-sk${sel.includes(s.id)?' on':''}" data-s="${s.id}" aria-pressed="${sel.includes(s.id)}">
   <span class="r2-cat c-${s.cat}">${esc(D.CATS[s.cat].n)}</span><b class="jua">${esc(s.n)}</b><span>${esc(s.desc)}</span><small>${esc(skillDmgText(s))}</small><small class="mgn">🧩 ${esc(gamesOf(s))}</small></button>`).join('')}</div>
  <div class="r2-menu"><button class="go" id="r2ok" ${sel.length?'':'disabled'}>장착하고 왕국으로</button></div>
  ${D.LATER_SKILLS[G.cls]?`<p class="r2-note">나중에 열릴 스킬: ${D.LATER_SKILLS[G.cls].map(esc).join(', ')} (수치가 정해지면 추가)</p>`:''}</section>`}
 draw();
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('.r2-sk');
  if(b){const id=b.dataset.s;if(sel.includes(id))sel=sel.filter(x=>x!==id);else if(sel.length<D.MAX_EQUIP)sel.push(id);else{say(`스킬은 ${D.MAX_EQUIP}개까지 장착할 수 있어요`);b.classList.add('shake');return}sfx('tap');draw();return}
  if(e.target.closest('#r2ok')){const r=ST.setSkills(G,sel);if(r.ok){save();go(kingdom)}}}}

/* ---------- 월드맵: 왕국은 맨 아래, 위쪽으로 장소 ---------- */
function worldMap(){load();if(!G.cls){go(classPick);return}
 const P=D.WORLD.places;
 view().innerHTML=`<section class="r2">${top('월드맵')}
  <div class="r2-world" style="--rows:${Math.max(...P.map(p=>p.y))+1}">
   ${P.map(p=>`<button class="r2-place" data-p="${p.id}" style="--x:${p.x};--y:${p.y}"><span class="r2-pic">🌲🌳🌲</span><b class="jua">${esc(p.n)}</b><small>몬스터 Lv ${p.lv[0]}~${p.lv[1]}</small></button>`).join('')}
   <span class="r2-road" aria-hidden="true"></span>
   <button class="r2-place home" data-nav="kingdom" style="--x:${D.WORLD.kingdom.x};--y:0"><span class="r2-pic">🏰</span><b class="jua">${esc(D.WORLD.kingdom.n)}</b><small>여기서 출발해요</small></button>
  </div></section>`;
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('[data-p]');if(b&&b.dataset.p==='forest'){sfx('tap');go(forest)}}}

/* ---------- 모험가의 숲: 기본형·탐험형 ---------- */
function forest(){load();if(!G.skills.length){go(skillPick);return}
 view().innerHTML=`<section class="r2">${top('모험가의 숲','map')}
  <p class="r2-lead">어떻게 사냥할까요? 장착한 스킬: ${G.skills.map(id=>esc(D.SKILL[id].n)).join(', ')}</p>
  <div class="r2-modes">
   <button class="r2-mode" data-m="basic"><b class="jua">⚔️ 기본형</b><span>정해진 순서로 몬스터를 만나요</span><small>첫 전투 Lv1 1마리 → 중간 Lv1~4 3마리 → 마지막 고블린 킹(Lv5)과 Lv1~2 1마리</small></button>
   <button class="r2-mode" data-m="explore"><b class="jua">🧭 탐험형</b><span>숲을 직접 돌아다니며 싸울 몬스터를 골라요</span><small>맵 크기·몬스터 수는 임시예요</small></button>
  </div></section>`;
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('[data-m]');if(!b)return;sfx('tap');startHunt(b.dataset.m)}}
function startHunt(mode){load();const r=RNG.sys;
 G.hunt=mode==='basic'?HU.createBasic(r):HU.createExplore(r);
 // 전투 사이 체력·복귀 회복 미정(15) → 임시: 왕국에서 출발할 때 가득, 한 사냥 안에서는 이어짐
 G.hp=ST.maxHp(G);save();go(mode==='basic'?basicHunt:exploreHunt)}
function resumeHunt(){go(G.hunt.mode==='basic'?basicHunt:exploreHunt)}

/* 기본형 진행 */
function basicHunt(){load();const h=G.hunt;if(!h||h.mode!=='basic'){go(kingdom);return}
 const names={first:'첫 전투',middle:'중간 구간',final:'마지막 전투'};
 view().innerHTML=`<section class="r2">${top('모험가의 숲 · 기본형','forest')}
  <div class="r2-hp">체력 ${G.hp} / ${ST.maxHp(G)}</div>
  <ol class="r2-steps">${h.encounters.map((e,i)=>`<li class="${i<h.at?'done':i===h.at&&!h.done?'now':''}"><b class="jua">${names[e.stage]}</b><span class="r2-mons">${e.ids.map(id=>`<img src="${monPic(id,56)}" alt="${esc(D.MONSTERS[id].n)}" title="Lv${D.MONSTERS[id].lv} ${esc(D.MONSTERS[id].n)}" width="56" height="56">`).join('')}</span>
   <small>${e.ids.map(id=>`Lv${D.MONSTERS[id].lv} ${esc(D.MONSTERS[id].n)}`).join(' · ')}</small>${i<h.at?'<span class="r2-ok">처치!</span>':''}</li>`).join('')}</ol>
  <div class="r2-menu">${h.done?`<p class="r2-clear jua">🎉 모험가의 숲 클리어!</p><button class="go" id="r2home">🏰 왕국으로 복귀</button>`:
   `<button class="go" id="r2fight">⚔️ 몬스터 발견! 전투 시작</button><button class="go alt" id="r2home">🏰 왕국으로 돌아가기</button>`}</div></section>`;
 view().onclick=e=>{if(nav(e))return;
  if(e.target.closest('#r2fight')){const at=h.at,enc=h.encounters[at];
   battle(enc.ids,`${h.id}:${at}`,res=>{load();if(res==='win'){HU.basicWin(G.hunt,at);save();go(basicHunt)}else{endHunt();go(()=>defeatScreen())}})}
  if(e.target.closest('#r2home')){endHunt();go(kingdom)}}}
function endHunt(){load();G.hunt=null;save()}
function defeatScreen(){load();view().innerHTML=`<section class="r2">${top('쓰러졌어요')}<div class="r2-defeat"><p class="jua">괜찮아요! 왕국에서 쉬고 다시 도전해요.</p><p>얻은 골드·경험치는 그대로예요.</p><button class="go" data-nav="kingdom">🏰 왕국으로 복귀</button></div></section>`;view().onclick=nav}

/* 탐험형: 맵 이동 → 붙어 있는 몬스터 고르기 → 전투 */
function exploreHunt(){load();const m=G.hunt;if(!m||m.mode!=='explore'){go(kingdom);return}
 function draw(){const near=new Set(HU.exNear(m).map(x=>x.uid));let cells='';
  for(let y=0;y<m.H;y++)for(let x=0;x<m.W;x++){const mon=m.mons.find(q=>q.alive&&q.x===x&&q.y===y),me=m.player.x===x&&m.player.y===y;
   cells+=`<div class="r2-cell${(x*7+y*3)%5===0?' tree':''}">${mon?`<button class="r2-emon${near.has(mon.uid)?' near':''}" data-u="${mon.uid}" aria-label="Lv${D.MONSTERS[mon.id].lv} ${esc(D.MONSTERS[mon.id].n)}"><img src="${monPic(mon.id,48)}" alt="" width="48" height="48"><small>Lv${D.MONSTERS[mon.id].lv}</small></button>`:''}${me?`<img class="r2-me" src="${heroPic(G.cls,52)}" alt="나" width="52" height="52">`:''}</div>`}
  const left=m.mons.filter(q=>q.alive).length;
  view().innerHTML=`<section class="r2">${top('모험가의 숲 · 탐험형','forest')}
   <div class="r2-hp">체력 ${G.hp} / ${ST.maxHp(G)} · 남은 몬스터 ${left}마리 <small>(맵 크기·몬스터 수·다시 나타나기는 임시)</small></div>
   <p class="r2-lead">${m.done?'🎉 숲의 몬스터를 모두 물리쳤어요!':near.size?'옆에 있는 몬스터를 눌러 전투를 시작해요!':'화살표로 움직여 몬스터 옆으로 가요.'}</p>
   <div class="r2-emap" style="--w:${m.W};--h:${m.H}">${cells}</div>
   <div class="r2-dpad"><button data-d="up" aria-label="위">▲</button><button data-d="left" aria-label="왼쪽">◀</button><button data-d="down" aria-label="아래">▼</button><button data-d="right" aria-label="오른쪽">▶</button></div>
   <div class="r2-menu"><button class="go alt" id="r2home">🏰 왕국으로 돌아가기</button></div></section>`}
 draw();
 const move=d=>{if(HU.exMove(m,d)){save();draw()}};
 const key=e=>{const d={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[e.key];if(d){e.preventDefault();move(d)}};
 document.addEventListener('keydown',key);try{root.BP.onLeave(()=>document.removeEventListener('keydown',key))}catch(e){}
 view().onclick=e=>{if(nav(e))return;const d=e.target.closest('[data-d]');if(d){move(d.dataset.d);return}
  const b=e.target.closest('[data-u]');if(b){const mon=HU.exSelect(m,b.dataset.u);if(!mon){say('조금 더 가까이 가요!');return}
   battle([mon.id],`${m.id}:${mon.uid}`,res=>{load();if(res==='win'){HU.exWin(G.hunt,mon.uid);save();go(exploreHunt)}else{endHunt();go(()=>defeatScreen())}},[mon]);return}
  if(e.target.closest('#r2home')){endHunt();go(kingdom)}}}

/* ---------- 전투 ---------- */
function battle(ids,key,onEnd,preset){go(()=>battleScreen(ids,key,onEnd,preset))}
function battleScreen(ids,key,onEnd,preset){load();const r=RNG.sys;
 const mons=preset?preset.map(p=>({uid:p.uid,id:p.id,hp:p.hp,maxHp:p.maxHp})):ids.map((id,i)=>HU.spawn(id,r,'m'+i));
 const B=BT.createBattle({rng:r,player:{cls:G.cls,hp:G.hp,maxHp:ST.maxHp(G),weaponAtk:ST.weaponAtk(G)},skills:G.skills,monsters:mons});
 const boss=ids.includes('goblinKing');
 view().innerHTML=`<section class="r2 r2-battle"><div class="r2-stage"><canvas id="r2cv" aria-label="전투 화면"></canvas><div class="r2-mghost"></div></div>
  <p class="r2-msg jua" id="r2msg" aria-live="polite">몬스터가 나타났어요!</p>
  <div class="r2-skbar">${B.skills.map(s=>`<button class="r2-use c-${s.cat}" data-s="${s.id}" disabled><span class="r2-cat c-${s.cat}">${esc(D.CATS[s.cat].n)}</span><b class="jua">${esc(s.n)}</b><small>🧩 ${esc(gamesOf(s))}</small></button>`).join('')}</div>
  <p class="r2-note" id="r2pend"></p></section>`;
 const cv=document.getElementById('r2cv'),msg=t=>{const el=document.getElementById('r2msg');if(el)el.textContent=t};
 const ui=BP2.BUI.create(cv,{hero:{cls:G.cls,hp:G.hp,maxHp:ST.maxHp(G)},mons:B.mons,boss,sel:B.mons[0].uid});
 if(TEST)root.__r2battle={B,ui};
 let target=B.mons[0].uid,busy=true,ended=false;const pend=new Set();
 const btns=()=>view().querySelectorAll('.r2-use');
 const lock=v=>{busy=v;btns().forEach(b=>b.disabled=v)};
 cv.addEventListener('click',e=>{const rc=cv.getBoundingClientRect(),u=ui.pickAt((e.clientX-rc.left)/rc.width);if(u&&B.alive().length>1){target=u;ui.setSel(u);sfx('tap')}});
 function notePending(list){list.forEach(n=>pend.add(n));const el=document.getElementById('r2pend');if(el&&pend.size)el.textContent='임시 규칙 사용 중 (확인 필요 '+[...pend].sort((a,b)=>a-b).map(n=>'#'+n).join(' ')+'): '+[...pend].sort((a,b)=>a-b).map(n=>D.PENDING[n-1][1]).join(', ')}
 /* 스킬의 발동 미니게임: 같은 분류 안에서 고르는 방식 미정(4) → 임시: 둘 중 무작위 */
 function gameFor(s){const gs=D.CATS[s.cat].games;if(gs.length>1&&D.RULES.gamePick==null)notePending([4]);return gs[Math.floor(Math.random()*gs.length)]}
 async function useSkill(id){if(busy||ended||B.phase!=='player')return;const s=D.SKILL[id];lock(true);sfx('tap');
  const g=gameFor(s);let p;try{p=MG.makeProblem(g,age(),{hist:G.hist})}catch(err){msg('문제를 만들지 못했어요. 다른 스킬을 골라 주세요.');lock(false);return}save();
  msg(`${s.n}! ${D.GAMES[g].n}을(를) 풀어요`);
  const mg=await BP2.MGUI.play(view().querySelector('.r2-mghost'),p,{skill:s,autoStart:TEST&&root.__r2auto,fast:TEST});
  if(ended)return;
  const res=B.playerAttack(id,mg,target);if(!res){lock(false);return}notePending(res.pending);
  msg(res.outcome==='fail'?'공격이 빗나갔어요…':res.outcome==='weak'?'아주 약한 공격!':res.crit?'크리티컬!':'공격 성공!');
  await ui.attack(s,res);
  // 처치 → 보상 (지급 키로 한 번만)
  for(const uid of res.killed){await ui.die(uid);const m=B.mons.find(x=>x.uid===uid);const rw=HU.rollReward(m.id,RNG.sys);rw.mon=m.id;
   load();const paid=ST.pay(G,`${key}:${uid}`,rw);G.hp=B.player.hp;save();if(paid)await ui.reward(uid,rw)}
  if(B.phase==='win'){if(!B.alive().length){ended=true;msg('승리!');await ui.win();finish('win')}return}
  if(!B.alive().some(m=>m.uid===target)){target=B.alive()[0].uid;ui.setSel(target)}
  // 몬스터 공격 턴 (방어 미니게임 미정 1 · 여러 마리 공격 미정 2 → 임시: 피해 그대로, 한 마리씩 1번)
  msg('몬스터의 공격!');const mt=B.monsterTurn();notePending(mt.pending);let hp=B.player.hp+mt.acts.reduce((a,x)=>a+x.dmg,0);
  for(const a of mt.acts){await ui.monAttack(a,()=>{hp=Math.max(0,hp-a.dmg);ui.setHeroHp(hp)})}
  load();G.hp=B.player.hp;save();
  if(B.phase==='lose'){ended=true;msg('쓰러졌어요…');await ui.down();finish('lose');return}
  msg(B.alive().length>1?'스킬을 고르세요. 몬스터를 누르면 대상을 바꿀 수 있어요.':'스킬을 고르세요!');lock(false)}
 function finish(res){load();G.hp=B.player.hp;save();setTimeout(()=>onEnd(res),TEST?50:600)}
 view().onclick=e=>{const b=e.target.closest('.r2-use');if(b)useSkill(b.dataset.s)};
 ui.enter().then(()=>{msg(B.alive().length>1?'스킬을 고르세요. 몬스터를 누르면 대상을 바꿀 수 있어요.':'스킬을 고르세요!');lock(false)})}

/* ---------- 미니게임 연습 (저울 맞추기 같은 독립 미니게임 포함) ---------- */
function practice(){load();const A=age();
 view().innerHTML=`<section class="r2">${top('미니게임 연습')}
  <p class="r2-lead">${A>=10?'10세 이상':A+'세'} 난이도로 연습해요. 연습은 보상이 없어요.</p>
  <div class="r2-prac">${D.GAME_ORDER.map(g=>`<button class="r2-mode" data-g="${g}"><b class="jua">${esc(D.GAMES[g].n)}</b><small>${g==='balance'?'독립 미니게임 (연결할 스킬 미정)':esc(D.CATS[D.GAMES[g].cat].n)+' 발동 게임'}</small></button>`).join('')}</div>
  <div class="r2-mghost"></div><p class="r2-msg jua" id="r2msg"></p></section>`;
 view().onclick=async e=>{if(nav(e))return;const b=e.target.closest('[data-g]');if(!b||view().querySelector('.r2-mg'))return;let p;
  try{p=MG.makeProblem(b.dataset.g,A,{hist:G.hist})}catch(err){document.getElementById('r2msg').textContent=err.pending?`${D.GAMES[b.dataset.g].n}: 10세 이상 난이도는 정해지면 추가돼요.`:'문제를 만들지 못했어요';return}
  save();const res=await BP2.MGUI.play(view().querySelector('.r2-mghost'),p,{autoStart:TEST&&root.__r2auto,fast:TEST});const el=document.getElementById('r2msg');if(el)el.textContent=`${D.GAMES[b.dataset.g].n}: ${res==='success'?'성공!':res==='timeout'?'시간 초과':'실패'}`}}

function enter(){load();go(G.cls?kingdom:classPick)}
BP2.UI={enter,kingdom,classPick,skillPick,worldMap,forest,startHunt,basicHunt,exploreHunt,practice,battle,data:()=>load()};
})(window);
