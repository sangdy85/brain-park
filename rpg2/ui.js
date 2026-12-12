/* 두뇌 RPG 리뉴얼 (Phase 25) · 화면 흐름
   나의 왕국 → 직업 및 스킬 선택 → 월드맵 → 모험가의 숲(기본형·탐험형) → 몬스터 발견 → 턴제 전투 → 보상 → 왕국 복귀
   - 기존 앱의 화면 전환(go)·그리기(makeScene·drawHero·drawMon)는 BPX로만 쓴다.
   - 저장은 rpg2/store.js (brainpark-rpg2-v1). 기존 brainpark-v2는 나이·이름만 읽는다. */
(function(root){
'use strict';
const BP2=root.BP2,D=BP2.DATA,MG=BP2.MG,MG2=BP2.MG2,BT=BP2.BATTLE,HU=BP2.HUNT,ST=BP2.STORE,RNG=BP2.RNG,RU=BP2.RULES,MANA=BP2.MANA,DEF=BP2.DEF,REC=BP2.REC,GR=BP2.GROWTH;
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
/* Phase 28.7-2: 필요 MP 는 레벨별 (MANA.cost 와 같은 계산). lv 를 안 주면 Lv1 */
const mpCostText=(s,lv)=>{const k=MANA.cost(s,C(),lv);return s.cat==='sub'?'MP 0':k==null?'MP 미정':`MP ${k}`};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls=root.localStorage;
let G=null;                          // 지금 저장 데이터
/* Phase 27.7 저장 보호: 불러올 때 검증 → 본 저장이 깨졌으면 정상 백업으로 되살림(원본은 보존 키에 남김).
   둘 다 깨졌으면 BROKEN — 자동 초기화하지 않고 어떤 화면도 저장하지 않는다 (손상 안내 화면만).
   저장은 검증 → 쓰기 → 다시 읽어 확인 → 정상 백업. 실패는 {ok:false} 로 돌려준다 (성공으로 치지 않음) */
let BROKEN=null,RESTORED=null;
/* Phase 28.7-3A0: 화면은 읽기만 한다 (noWrite). 백업 복원·Lv51+ 보정처럼 쓰기가 필요한 읽기는 gate() 가 공통 저장 잠금 안에서 한 번 한 뒤 화면을 다시 연다.
   저장은 SAVE.tx(이름, d=>그 기능의 필드만 변경) — 잠금 안에서 최신 저장을 다시 읽어 바꾼다. 화면이 예전에 읽어 둔 G 전체를 덮어쓰지 않는다 */
const SAVE=BP2.SAVE;
const rawMain=()=>{try{return ls.getItem(ST.KEY)}catch(e){return null}};
let REPAIR=null;   // 마지막으로 잠금 안 복구를 시도한 본 저장 원문과 그 결과 (같은 원문은 다시 시도하지 않음 → 무한 반복 없음)
const load=()=>{let r=ST.loadSafe(ls,{noWrite:true});
 if(r.pending&&REPAIR&&REPAIR.r&&REPAIR.r.status==='broken'&&REPAIR.raw===rawMain())r=REPAIR.r;   // 잠금 안 복구가 실패(보존 실패 등)한 원문: 예전처럼 손상 안내
 G=r.d;BROKEN=r.status==='broken'?r:null;return G};
const noteSave=r=>{if(!r)return r;if(!r.ok){if(r.why!=='rejected'&&r.why!=='reentrant')console.warn('[rpg2] 저장 실패',r.why)}
 else if(r.saved!==false&&r.backup===false){BACKUPFAIL++;console.warn('[rpg2] 정상 백업 저장 실패 (본 저장은 됨)');if(TEST)root.__r2backupFail=BACKUPFAIL}else if(r.saved!==false)BACKUPFAIL=0;return r};
/* 공통 잠금 저장: 잠금 → 최신 저장 다시 읽기(복구 포함) → change(d) → 저장·확인·백업 → 해제. 성공하면 G 를 저장된 최신 값으로 */
const tx=(name,change)=>SAVE.tx(name,change).then(t=>{noteSave(t);if(t.ok&&t.d)G=t.d;if(t.r&&t.r.status==='restored'&&t.r.wrote){RESTORED=t.r;if(TEST)root.__r2restored=t.r}if(TEST&&t.r&&t.r.cap)root.__r2cap=t.r.cap;
 if(t.why==='broken'||t.why==='future'){BROKEN=t.r&&t.r.status==='broken'?t.r:{status:'broken',why:'version',backupWhy:'skip'};REPAIR={raw:rawMain(),r:t.r}}return t});
/* 화면 입구: 본 저장에 쓰기가 필요한 복구(백업 복원·레벨 보정)가 남아 있으면 잠금 안에서 먼저 하고 그 화면을 다시 연다 */
function gate(fn){const raw=rawMain();const r=ST.loadSafe(ls,{noWrite:true});if(!r.pending||(REPAIR&&REPAIR.raw===raw))return false;
 REPAIR={raw,r:null};view().innerHTML='<section class="r2"><p class="r2-lead jua r2-repair" role="status">저장 데이터를 확인하고 있어요…</p></section>';view().onclick=null;
 tx('repair',()=>({ok:true,noSave:true})).then(t=>{REPAIR.r=t.r||null;if(view().querySelector('.r2-repair'))go(fn)});return true}
let BACKUPFAIL=0;   // 본 저장은 됐지만 정상 백업을 쓰지 못한 횟수 (저장 공간). 안내만 하고 진행은 막지 않는다
const age=()=>{const a=(X().S&&X().S.age)||ST.readOld(ls).age||7;return MG.ageKey(a)};
const view=()=>X().view;
const go=fn=>X().go(fn);
const sfx=k=>{try{X().sfx(k)}catch(e){}};
const say=t=>{try{X().say(t)}catch(e){}};
/* Phase 28.7-2: 지금 레벨·무기 공격력 기준 실제 피해 범위 (엔진과 같은 DMG.preview). o = {lv, weaponAtk, rv} */
const skillDmgText=(s,o)=>{o=o||{};const r=a=>!a?'없음':a[0]===a[1]?`${a[0]}`:`${a[0]}~${a[1]}`,P=BP2.DMG.preview(s,{lv:o.lv,weaponAtk:o.weaponAtk,rv:o.rv,cfg:C()});
 const one=x=>`${r(x.dmg)}${x.crit?` (크리 ${r(x.crit)})`:''}`;let t;
 if(s.volley)t=`피해 1마리 ${P.perShot[1].shots[0]}발 각 ${one(P.perShot[1])} · 2마리 각 2발 ${one(P.perShot[2])} · 3마리 각 1발 ${one(P.perShot[3])}`;
 else if(s.rain)t=`피해 화살 1발 ${one(P.perShot[1])} · 몬스터 1·2·3마리: ${c3(P.perShot,'arrows')}발, 적중 ${[1,2,3].map(n=>Math.round(P.perShot[n].hit*100)).join('·')}%`;
 else if(P.aoe)t=`피해 1마리 ${one(P.single)} · 2마리 각 ${one(P.aoe[2])} · 3마리 각 ${one(P.aoe[3])}`;
 else if(P.split)t=`피해 1마리 ${one(P.single)} · 여러 마리: 총 ${one(P.split.total)} 를 나눔`;
 else t=`피해 ${one(P.single)}${s.crit?'':' · 크리 없음'}`;
 t+=` · Lv ${GR.clampLevel(o.lv)}${o.rv===1?'(이전 규칙)':''} 기준 · 무기 공격력 ×${Math.round(BP2.DMG.weaponMult(s)*100)}%`;if(s.status&&s.status.freeze)t+=' · 50% 결빙';return t};
const c3=(ps,k)=>[1,2,3].map(n=>{const a=ps[n][k];return Array.isArray(a)?(a[0]===a[1]?a[0]:a[0]+'~'+a[1]):a}).join('·');
/* 스킬의 미니게임 안내. 신규 15종 출제(live·full)에서는 모든 스킬이 같은 15종 중 무작위이고, 단계는 복잡도·나이는 내용을 바꾼다.
   운영(현재, 기존 8종)에서는 그 분류의 기존 게임 이름을 그대로 보여 준다 (실제 출제와 다른 안내를 하지 않기 위해) */
const gamesOf=s=>newGames()?`${MG2.LIST.length}종 미니게임 중 무작위 · ${D.CATS[s.cat].n} 단계 복잡도 · 나이에 맞는 내용`:D.CATS[s.cat].games.map(g=>D.GAMES[g].n).join(' / ');
const skillLead=()=>newGames()?`스킬을 쓰면 ${MG2.LIST.length}종 미니게임 중 하나가 무작위로 나와요 (바로 전 게임은 빼고). 스킬 단계(보조·주·강화·필살기)가 높을수록 게임이 복잡해지고, 나이에 맞춰 문제 내용이 바뀌어요.`:'스킬을 쓰면 그 분류의 미니게임이 무작위로 나와요!';
/* 작은 그림: 캐릭터·몬스터를 캔버스로 그려 이미지로 */
const cache={};
function heroPic(cls,size){const k='h'+cls+size;if(cache[k])return cache[k];try{const cv=document.createElement('canvas');cv.width=cv.height=size*2;const c=cv.getContext('2d');c.scale(2,2);c.translate(size*.5,size*.94);const s=size/160;c.scale(s,s);X().drawHero(c,{cls,eq:{},job:0,t:.3,act:'idle',k:0,look:{}});return cache[k]=cv.toDataURL()}catch(e){return ''}}
function monPic(id,size){const k='m'+id+size;if(cache[k])return cache[k];try{const a=D.MONSTERS[id].art,cv=document.createElement('canvas');cv.width=cv.height=size*2;const c=cv.getContext('2d');c.scale(2,2);c.translate(size*.5,size*.94);const s=size/(a.box*1.25);c.scale(s,s);X().drawMon(c,Object.assign({sz:1},a),{t:.4,mode:'idle',k:0});return cache[k]=cv.toDataURL()}catch(e){return ''}}
// 뒤로 가기: 신규 메인(mainOn)에서는 '학습 왕국' 대신 메인 화면으로. back==='none' 이면 버튼 없음 (처음 시작하는 사용자)
/* Phase 27.7: 진행 중인 전투가 있으면 모든 화면 위에 '전투 이어하기', 백업으로 되살렸으면 한 번 알림 */
const notes=()=>{let h='';if(BACKUPFAIL)h+=`<p class="r2-note r2-backfail" role="status">⚠️ 저장 공간이 부족해 백업을 만들지 못했어요. 캐릭터 저장은 됐어요.</p>`;if(RESTORED){h+=`<p class="r2-note r2-restored jua" role="status">💾 저장 데이터가 손상돼 마지막 정상 저장으로 되살렸어요. 손상된 원본은 따로 보관했어요.</p>`;RESTORED=null}
 if(battleInfo())h+=`<div class="r2-bresbar"><b class="jua">⚔️ 진행 중인 전투가 있어요</b><button class="go" id="r2bres">전투 이어하기</button></div>`;return h};
const top=(title,back)=>{if(back==='hub'&&mainOn())back='main';return testBanner()+notes()+`<div class="r2-top">${back==='none'?'<span></span>':`<button class="go alt r2-back" data-nav="${back||'kingdom'}">← ${back==='hub'?'학습 왕국':back==='main'?'메인':back==='map'?'월드맵':back==='forest'?'모험가의 숲':'왕국'}</button>`}<b class="jua">${esc(title)}</b><span class="r2-gold jua">💰 ${G.gold} 골드</span></div>`};
function nav(e){if(e.target.closest('#r2bres')){sfx('tap');go(battleResume);return true}const b=e.target.closest('[data-nav]');if(!b)return false;const n=b.dataset.nav;sfx('tap');
 if(n==='hub'&&!mainOn()){go(()=>{try{root.LEARN.hub()}catch(err){X().view.innerHTML=''}});return true}
 if(n==='skills')skillBack='kingdom';
 go(({main,hub:main,hunt:huntMenu,kingdom,map:worldMap,forest,cls:classPick,skills:skillPick,practice})[n]||kingdom);return true}
let skillBack='kingdom';

/* ---------- 나의 왕국 (시작점·복귀 장소) ---------- */
/* Phase 28.7-1 성장 카드 (왕국 캐릭터 관리): 레벨·최대/현재 HP·MP·현재 레벨 경험치·다음 레벨 필요·진행률·만렙 */
function growthCard(){const pr=GR.expProgress(G.exp,GR.levelOf(G)),mh=ST.maxHp(G),mm=ST.maxMp(G,C()),ch=G.hp==null?mh:G.hp,cm=mm==null?null:ST.curMp(G,C());
 return `<div class="r2-grow" aria-label="캐릭터 성장"><b class="jua r2-glv">Lv ${pr.lv}${pr.max?' <span class="r2-gmax">MAX</span>':''}</b>
  <span class="r2-gst">최대 HP ${mh} · 최대 MP ${mm==null?'미정':mm}</span><span class="r2-gst">지금 HP ${ch} / ${mh} · MP ${cm==null?'미정':cm+' / '+mm}</span>
  <div class="r2-gexp" role="progressbar" aria-label="경험치" aria-valuemin="0" aria-valuemax="${pr.max?1:pr.need}" aria-valuenow="${pr.max?1:pr.cur}"><i style="width:${Math.round(pr.pct*1000)/10}%"></i></div>
  <span class="r2-gst">${pr.max?'최고 레벨이에요 (MAX)':`경험치 ${pr.cur} / ${pr.need} · 다음 레벨까지 ${pr.need-pr.cur}`}</span></div>`}
function kingdom(){if(gate(kingdom))return;load();if(BROKEN){brokenScreen();return}if(!G.cls){go(classPick);return}
 const h=G.hunt;
 view().innerHTML=`<section class="r2 r2-king">${top('나의 왕국','hub')}
  <div class="r2-stage"><canvas id="r2cv" aria-label="나의 왕국"></canvas></div>
  <div class="r2-kinfo"><span class="chip">${esc(D.CLASSES[G.cls].n)} · Lv ${GR.levelOf(G)}</span><span class="chip">HP ${G.hp==null?ST.maxHp(G):G.hp} / ${ST.maxHp(G)}</span><span class="chip">MP ${ST.maxMp(G,C())==null?'미정':ST.curMp(G,C())+' / '+ST.maxMp(G,C())}</span><span class="chip">누적 경험치 ${G.exp}</span><span class="chip">처치 ${Object.values(G.kills).reduce((a,b)=>a+b,0)}마리</span>${G.drops.length?`<span class="chip">🎁 장비 상자 ${G.drops.length}개 (장비 정해지면 열려요)</span>`:''}</div>
  ${growthCard()}
  <div class="r2-menu">
   ${mainOn()?'<button class="go" data-nav="hunt">⚔️ 몬스터 사냥으로</button>':'<button class="go" data-nav="map">🗺️ 월드맵으로 출발</button>'}
   ${h&&!h.over?`<button class="go alt" id="r2resume">⚔️ 이어서 사냥 (${h.mode==='basic'?'기본형':'탐험형'})</button>`:''}
   <button class="go alt" data-nav="skills">✨ 스킬 장착 (${G.skills.length}/${D.MAX_EQUIP})</button>
   <button class="go alt" data-nav="cls">🧙 나의 직업 보기</button>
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
/* Phase 28.7-1 보완 (사용자 확정 2026-12-10): 기본 직업은 처음 한 번만 고른다. 직업이 있으면 지금 직업 정보만 보여 준다 (바꾸기 없음, 앞으로는 전직만).
   실제 변경 차단은 store.chooseClass 에서도 한다 (화면을 거치지 않는 호출·다른 창에서 먼저 고른 경우) */
function classPick(){if(gate(classPick))return;load();if(BROKEN){brokenScreen();return}let picking=false;
 const card=(id,btn)=>{const C=D.CLASSES[id];return `<${btn?'button':'div'} class="r2-ccard${G.cls===id?' on':''}" data-c="${id}" style="--c:${C.col}">
   <img src="${heroPic(id,120)}" alt="" width="120" height="120"><b class="jua">${C.n}${C.en?` <small>${C.en}</small>`:''}</b><span>${D.RANGE_N[C.range]} · 기본 HP ${C.hp} · MP ${MANA.maxMp(id,RU.cfg())==null?'미정':MANA.maxMp(id,RU.cfg())}</span><span>${esc(D.BASE_WEAPON[id].n)} · 공격력 +${D.BASE_WEAPON_ATK}</span>
   <small>${D.SKILLS.filter(s=>s.cls===id).map(s=>esc(s.n)).join(' · ')}</small></${btn?'button':'div'}>`};
 if(G.cls){view().innerHTML=`<section class="r2">${top('나의 직업','kingdom')}
  <p class="r2-lead">기본 직업은 처음에 한 번만 고를 수 있어요. 다른 기본 직업으로 바꿀 수 없고, 앞으로는 전직으로 성장해요.</p>
  <div class="r2-cls r2-clsme">${card(G.cls,false)}</div></section>`;view().onclick=nav;return}
 view().innerHTML=`<section class="r2">${top('직업 고르기',mainOn()?'none':'hub')}
  <p class="r2-lead">함께 모험할 직업을 골라요. 처음 고른 기본 직업은 바꿀 수 없어요. 처음에는 보조 스킬 1개만 가지고 시작하고, 나머지 스킬은 사냥으로 얻어요.</p>
  <div class="r2-cls">${D.CLASS_ORDER.map(id=>card(id,true)).join('')}</div></section>`;
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('.r2-ccard');if(!b)return;sfx('tap');
  const id=b.dataset.c;if(picking)return;picking=true;
  // 잠금 안에서 최신 저장을 다시 읽고 직업이 없을 때만 고른다 (최초 선택만 확정: 다른 창에서 먼저 골랐으면 그 직업 그대로)
  tx('class',d=>d.cls?{ok:false,why:'has'}:ST.chooseClass(d,id,C())?true:{ok:false,why:'choose'}).then(t=>{picking=false;
   if(t.why==='broken'||t.why==='future'){go(brokenScreen);return}
   if(t.why==='has'){say('이미 직업을 골랐어요');go(classPick);return}
   if(!t.ok){say('저장하지 못했어요');return}
   skillBack=mainOn()?'main':'kingdom';go(skillPick)})}}

/* ---------- 스킬 장착 (Phase 26): 분류별 1개씩 최대 4개, 가진 스킬만 ---------- */
function skillPick(){if(gate(skillPick))return;load();if(BROKEN){brokenScreen();return}if(!G.cls){go(classPick);return}
 const mine=D.SKILLS.filter(s=>s.cls===G.cls),own=ST.owned(G,C());
 const slot={};G.skills.forEach(id=>{if(own.includes(id))slot[D.SKILL[id].cat]=id});
 function draw(){const n=Object.keys(slot).length;view().innerHTML=`<section class="r2">${top('스킬 장착',skillBack==='main'?'main':'kingdom')}
  <p class="r2-lead">분류마다 스킬을 1개씩, 모두 ${D.MAX_EQUIP}개까지 장착해요. ${esc(skillLead())} <b class="jua">${n} / ${D.MAX_EQUIP}</b></p>
  <div class="r2-slots4">${D.CAT_ORDER.map(cat=>{const id=slot[cat],has=mine.some(s=>s.cat===cat&&own.includes(s.id));return `<div class="r2-slot c-${cat}${id?' on':''}"><span class="r2-cat c-${cat}">${esc(D.CATS[cat].n)}</span><b class="jua">${id?esc(D.SKILL[id].n):has?'비어 있음':'🔒 잠김'}</b><small>${id?esc(mpCostText(D.SKILL[id],GR.levelOf(G))):has?'아래에서 골라요':'사냥으로 얻어요'}</small></div>`}).join('')}</div>
  <div class="r2-skills">${mine.map(s=>{const ok=own.includes(s.id),on=slot[s.cat]===s.id;return `<button class="r2-sk${on?' on':''}${ok?'':' locked'}" data-s="${s.id}" aria-pressed="${on}" ${ok?'':'aria-disabled="true"'}>
   <span class="r2-cat c-${s.cat}">${esc(D.CATS[s.cat].n)}</span><b class="jua">${ok?'':'🔒 '}${esc(s.n)}</b><span>${esc(s.desc)}</span><small class="r2-dmg">${esc(skillDmgText(s,{lv:GR.levelOf(G),weaponAtk:ST.weaponAtk(G)}))}</small><small class="mgn">🧩 ${esc(gamesOf(s))} · ${esc(mpCostText(s,GR.levelOf(G)))}</small>${ok?'':'<small class="r2-lockmsg">아직 얻지 못한 스킬이에요. 사냥으로 얻을 수 있어요.</small>'}</button>`}).join('')}</div>
  <div class="r2-menu"><button class="go" id="r2ok" ${n?'':'disabled'}>${skillBack==='main'?'장착하고 시작하기':'장착하고 왕국으로'}</button></div>
  ${D.LATER_SKILLS[G.cls]?`<p class="r2-note">나중에 열릴 스킬: ${D.LATER_SKILLS[G.cls].map(esc).join(', ')} (수치가 정해지면 추가)</p>`:''}</section>`}
 draw();let saving=false;
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('.r2-sk');
  if(b){const id=b.dataset.s,s=D.SKILL[id];if(!own.includes(id)){say('아직 얻지 못한 스킬이에요');b.classList.add('shake');return}
   if(slot[s.cat]===id)delete slot[s.cat];else slot[s.cat]=id;sfx('tap');draw();return}
  if(e.target.closest('#r2ok')){if(saving)return;const ids=D.CAT_ORDER.map(c=>slot[c]).filter(Boolean),cls=G.cls;saving=true;
   // 잠금 안 최신 저장의 직업·가진 스킬(owned)로 다시 검사한 뒤 장착 목록만 바꾼다 (경험치·골드·HP/MP·상자·사냥은 그대로)
   tx('skills',d=>d.cls!==cls?{ok:false,why:'cls'}:ST.setSkills(d,ids,C()).ok?true:{ok:false,why:'skills'}).then(t=>{saving=false;
    if(t.why==='broken'||t.why==='future'){go(brokenScreen);return}
    if(t.ok){go(skillBack==='main'?main:kingdom);return}
    if(t.why==='cls'||t.why==='skills'){say('장착할 수 없는 스킬이 있어요');go(skillPick);return}
    say('저장하지 못했어요')})}}}

/* ---------- 월드맵: 왕국은 맨 아래, 위쪽으로 장소 ---------- */
function worldMap(){if(gate(worldMap))return;load();if(BROKEN){brokenScreen();return}if(!G.cls){go(classPick);return}
 const P=D.WORLD.places;
 view().innerHTML=`<section class="r2">${top('월드맵',mainOn()?'main':'kingdom')}
  <div class="r2-world" style="--rows:${Math.max(...P.map(p=>p.y))+1}">
   ${P.map(p=>`<button class="r2-place" data-p="${p.id}" style="--x:${p.x};--y:${p.y}"><span class="r2-pic">🌲🌳🌲</span><b class="jua">${esc(p.n)}</b><small>몬스터 Lv ${p.lv[0]}~${p.lv[1]}</small>${p.id==='forest'&&G.hunt&&!G.hunt.over?`<small class="r2-live">⚔️ 사냥 진행 중</small>`:''}</button>`).join('')}
   <span class="r2-road" aria-hidden="true"></span>
   <button class="r2-place home" data-nav="kingdom" style="--x:${D.WORLD.kingdom.x};--y:0"><span class="r2-pic">🏰</span><b class="jua">${esc(D.WORLD.kingdom.n)}</b><small>여기서 출발해요</small></button>
  </div></section>`;
 view().onclick=e=>{if(nav(e))return;const b=e.target.closest('[data-p]');if(b&&b.dataset.p==='forest'){sfx('tap');go(forest)}}}

/* ---------- 모험가의 숲: 기본형·탐험형 ---------- */
function forest(){if(gate(forest))return;load();if(BROKEN){brokenScreen();return}if(!G.cls){go(classPick);return}if(!G.skills.length){go(skillPick);return}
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
  startHunt(b.dataset.m,h?h.id:null)}}

/* ---------- Phase 27.5-6 신규 메인 화면: 왕국 건설 · 몬스터 사냥 (보조 메뉴: 프로필·설정) ----------
   운영 기본 화면은 아직 학습 왕국(MAIN.enabled=false). 테스트 화면 #bptest…r2main 에서만 index.html home() 이 이 화면을 연다.
   이 화면으로 오가는 것만으로는 회복·사냥 초기화·보상이 일어나지 않는다 (load 만 하고 저장하지 않음) */
function main(){if(gate(main))return;load();if(BROKEN){brokenScreen();return}if(!G.cls){classPick();return}if(!G.skills.length){skillBack='main';skillPick();return}
 const P=X().S||{},h=G.hunt,live=h&&!h.over;
 view().innerHTML=`<section class="r2 r2-main">${testBanner()}
  <div class="r2-top"><span></span><b class="jua">두뇌 RPG</b><button class="go alt r2-more" id="r2more" aria-expanded="false" aria-controls="r2sub">☰ 더보기</button></div>
  <div class="r2-sub" id="r2sub" hidden><button class="go alt" id="r2prof">👤 이름·나이 바꾸기</button><button class="go alt" id="r2opt">⚙️ 소리·화면 설정</button></div>
  <p class="r2-hello jua">안녕, ${esc(P.name||'모험가')}! <span class="chip">${esc(D.CLASSES[G.cls].n)} · Lv ${GR.levelOf(G)}</span> <span class="chip">💰 ${G.gold} 골드</span></p>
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
function startHunt(mode,tok){if(gate(forest))return;load();if(BROKEN){brokenScreen();return}
 /* Phase 27.7: 새 사냥은 진행 중인 사냥을 끝낸다 (기존 규칙). 남아 있던 전투는 캐릭터에 반영 안 된 판정을 먼저 반영하고 정리한다.
    다른 창이 지금 그 전투를 하고 있으면(전투 잠금을 얻지 못하면) 시작하지 않는다.
    새로고침·강제 종료로 사라진 이전 화면이 주인이면 잠금이 비어 있으므로 시작할 수 있다 */
 // 남은 전투가 있으면 전투 잠금을 얻은 채로 반영·저장·정리까지 한다 (잠금 없이 다른 창의 진행 중 전투를 바꾸지 않게)
 // Phase 28.7-3A0: 전투 키가 없어도 항상 전투 잠금을 먼저 얻는다 — 다른 창이 막 전투를 시작해 판정을 처리하는 중이면 새 사냥을 만들지 않는다 (전투 잠금 → 저장 잠금)
 withBattleLock(()=>{load();if(BROKEN){brokenScreen();return}return startHuntGo(mode,tok)})}
function startHuntGo(mode,tok){const r=RNG.sys;let ob=null;
 /* Phase 28.7-1 (사용자 확정: 기존 전투 이어하기 우선): 이어 할 수 있는 전투(이 캐릭터·이 사냥, 결과 전)가 있으면 새 사냥을 만들지 않고
    그 전투로 보낸다 — 전투 기록·몬스터 HP·미니게임·방어 진행 그대로, 새 사냥 ID 없음, HP·MP 회복 없음.
    결과(승리·패배)가 확정된 전투와 다른 직업·다른 사냥의 오래된 전투는 반영(이 캐릭터의 것만)·정리한 뒤 새 사냥
    Phase 28.7-3A0: 모두 공통 저장 잠금 안에서 최신 저장으로. tok = 숲 화면을 그릴 때의 사냥 ID(없으면 null).
    그 사이 다른 창이 사냥을 시작·종료했으면(tok 불일치) 새 사냥을 만들지 않고 지금 사냥으로 (활성 사냥 1개, 중복 회복 없음) */
 return tx('hunt-start',d=>{ob=REC.read(ls);let changed=false;
  if(ob.bs){const rc=REC.reconcile(d,ob.bs,C());changed=!!rc.changed;const ended=ob.bs.B.phase==='win'||ob.bs.B.phase==='lose';
   if(!REC.belongs(d,ob.bs)&&!ended)return changed?{ok:true,go:'battle'}:{ok:true,noSave:true,go:'battle'}}
  const cur=d.hunt&&!d.hunt.over?d.hunt.id:null;
  if(tok!==undefined&&cur!==(tok==null?null:tok)&&cur!=null)return changed?{ok:true,go:'resume'}:{ok:true,noSave:true,go:'resume'};
  d.hunt=mode==='basic'?HU.createBasic(r):HU.createExplore(r,huntNow());
  // Phase 26 19: 왕국에 있으면 HP·MP 가득 (왕국에서 출발), 한 사냥 안에서는 이어지고 승리마다 10% 회복
  ST.restoreAll(d,C());return {ok:true,go:'new'}}).then(t=>{
  if(t.why==='broken'||t.why==='future'){go(brokenScreen);return}
  if(!t.ok){say('저장하지 못했어요');return}
  if(t.go==='battle'){if(TEST)root.__r2huntRedirect=(root.__r2huntRedirect||0)+1;say('진행 중인 전투가 있어요');go(battleResume);return}
  if(ob&&ob.bs)REC.clear(ls,ob.bs.battleId);
  if(t.go==='resume'){if(TEST)root.__r2huntSkip=(root.__r2huntSkip||0)+1;say('다른 창에서 시작한 사냥을 이어 가요');resumeHunt();return}
  // Web Locks 가 없으면 두 창이 같은 순간 시작해 서로 다른 사냥을 쓸 수 있다: 잠시 뒤 다시 읽어 마지막으로 저장된 사냥으로 맞춘다 (활성 사냥 1개로 수렴)
  if(!SAVE.safe){setTimeout(()=>{load();if(!BROKEN&&G.hunt)resumeHunt()},80);return}
  go(G.hunt.mode==='basic'?basicHunt:exploreHunt)})}
function resumeHunt(){if(battleInfo()){go(battleResume);return}go(G.hunt.mode==='basic'?basicHunt:exploreHunt)}

/* 기본형 진행 */
function basicHunt(){if(gate(basicHunt))return;load();if(BROKEN){brokenScreen();return}if(battleInfo()){go(battleResume);return}const h=G.hunt;if(!h||h.mode!=='basic'){go(kingdom);return}if(TEST)root.__r2lastHunt=h.id;
 const names=Object.assign({middle:'중간 구간'},Object.fromEntries(D.BASIC_PLAN.map(s=>[s.id,s.n])));
 view().innerHTML=`<section class="r2">${top('모험가의 숲 · 기본형','kingdom')}
  ${h.version!==2?'<p class="r2-note">이전 사냥 기록을 이어서 진행해요. 왕국에 돌아가 새로 출발하면 5회 전투가 적용돼요.</p>':''}
  <p class="r2-lead">전투 진행 ${h.at} / ${h.encounters.length}</p>
  <div class="r2-hp">HP ${G.hp} / ${ST.maxHp(G)} · MP ${ST.maxMp(G,C())==null?'미정':ST.curMp(G,C())+' / '+ST.maxMp(G,C())}</div>
  <ol class="r2-steps">${h.encounters.map((e,i)=>`<li class="${i<h.at?'done':i===h.at&&!h.done?'now':''}"><b class="jua">${i+1}. ${esc(names[e.stage]||'전투')}</b><span class="r2-mons">${e.ids.map(id=>`<img src="${monPic(id,56)}" alt="${esc(D.MONSTERS[id].n)}" title="Lv${D.MONSTERS[id].lv} ${esc(D.MONSTERS[id].n)}" width="56" height="56">`).join('')}</span>
   <small>${e.ids.map(id=>`Lv${D.MONSTERS[id].lv} ${esc(D.MONSTERS[id].n)} · HP ${D.MONSTERS[id].hp[0]}~${D.MONSTERS[id].hp[1]} · EXP ${D.MONSTERS[id].exp}`).join(' / ')}</small>${i<h.at?'<span class="r2-ok">처치!</span>':''}</li>`).join('')}</ol>
  <div class="r2-menu">${h.done?`<p class="r2-clear jua">🎉 모험가의 숲 클리어!</p><button class="go" id="r2home">🏰 왕국으로 복귀</button>`:
   `<button class="go" id="r2fight">⚔️ 몬스터 발견! 전투 시작</button><button class="go alt" id="r2home">🏰 왕국으로 돌아가기</button>`}</div></section>`;
 view().onclick=e=>{if(e.target.closest('[data-nav="kingdom"]')){endHunt(h.id).then(afterEnd(basicHunt));return}if(nav(e))return;
  if(e.target.closest('#r2fight')){const at=h.at,enc=HU.basicNext(h);if(!enc)return;
   // Phase 27.5-7: 결과 기록(onRecord)과 화면 이동(onEnd)을 나눈다 — 연출 중 화면을 떠나도 사냥 진행·패배 처리는 한 번 저장된다
   // Phase 27.7: 사냥 진행·패배 처리는 판정 저널이 캐릭터 저장과 한 번에 반영한다 (hunt 기록)
   battle(enc.ids,`${h.id}:${at}`,res=>{go(res==='win'?basicHunt:()=>defeatScreen())},null,null,{mode:'basic',hid:h.id,at})}
  if(e.target.closest('#r2home')){endHunt(h.id).then(afterEnd(basicHunt))}}}
/* 사냥 끝 = 왕국 복귀: HP·MP 100% (명세 19) */
/* Phase 28.7-3A0: 잠금 안 최신 저장의 사냥이 hid 와 같을 때만 끝낸다 (다른 창이 이미 끝냈거나 새 사냥이면 아무것도 안 함 → 중복 회복 없음).
   다른 창이 이 사냥의 전투를 하는 중이면(전투 잠금을 얻지 못함) 또는 이 사냥의 끝나지 않은 전투 기록이 남아 있으면 끝내지 않는다 (판정 처리 중 사냥 종료 방지 → 전투 이어하기 안내) */
function endHunt(hid){return withBattleLock(()=>tx('hunt-end',d=>{if(!d.hunt||(hid!==undefined&&d.hunt.id!==hid))return {ok:false,why:'hunt'};
  const ob=REC.read(ls);if(ob.bs&&ob.bs.hunt&&ob.bs.hunt.hid===d.hunt.id&&ob.bs.B&&ob.bs.B.phase!=='win'&&ob.bs.B.phase!=='lose')return {ok:false,why:'battle'};
  d.hunt=null;ST.restoreAll(d,C());return true}))}
// 끝낸 뒤 화면: 다른 창 전투 중(전투 잠금 못 얻음)이면 사냥 화면에 그대로, 남은 전투 기록이면 전투 이어하기, 아니면 왕국
const afterEnd=fn=>t=>go(t&&t.why==='battle-lock'?fn:t&&t.why==='battle'?battleResume:kingdom);
function defeatScreen(){if(gate(defeatScreen))return;load();view().innerHTML=`<section class="r2">${top('쓰러졌어요')}<div class="r2-defeat"><p class="jua">괜찮아요! 왕국에서 쉬고 다시 도전해요.</p><p>얻은 골드·경험치는 그대로예요. 왕국에 오면 HP·MP가 가득 차요.</p><p class="r2-note">패배 보상·사망 처리는 아직 정해지지 않았어요 (#19).</p><button class="go" data-nav="kingdom">🏰 왕국으로 복귀</button></div></section>`;view().onclick=nav}

/* 탐험형: 전체 맵 스크롤·플레이어 따라가기, 방향키/터치, 배회 및 재생성 */
function exploreHunt(){if(gate(exploreHunt))return;load();if(BROKEN){brokenScreen();return}if(battleInfo()){go(battleResume);return}const m=G.hunt;if(!m||m.mode!=='explore'){go(kingdom);return}if(TEST)root.__r2lastHunt=m.id;
 /* Phase 28.7-3A0 탐험 저장: 사냥(hunt) 필드만 저장. 잠금 안 최신 저장의 사냥이 이 화면이 마지막으로 읽거나 쓴 것과 같을 때만 (비교 저장).
    끝난 사냥·다른 사냥이면 저장하지 않고 화면을 다시 연다(→ 왕국). 같은 탐험의 더 새 상태가 있으면 덮지 않고 다시 읽는다.
    한 번에 하나만 보내고, 그 사이 변경은 모아서 마지막 상태 한 번 (요청이 쌓이지 않음) */
 let base=JSON.stringify(m),inflight=false,again=false,dead=false,left=false;root.BP.onLeave(()=>{left=true});
 const save=()=>{if(dead)return;if(inflight){again=true;return}inflight=true;const snap=JSON.stringify(m);
  tx('explore',d=>!d.hunt||d.hunt.id!==m.id?{ok:false,why:'gone'}:JSON.stringify(d.hunt)!==base?{ok:false,why:'stale'}:(d.hunt=JSON.parse(snap),true)).then(t=>{inflight=false;
   if(t.ok){base=snap;G.hunt=m}
   else if(t.why==='gone'||t.why==='stale'||t.why==='broken'||t.why==='future'){dead=true;if(TEST)root.__r2exploreStale=(root.__r2exploreStale||0)+1;if(!left)go(exploreHunt);return}
   if(again){again=false;save()}})};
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
 view().onclick=e=>{if(e.target.closest('[data-nav="kingdom"],#r2home')){dead=true;endHunt(m.id).then(afterEnd(exploreHunt));return}if(nav(e))return;const d=e.target.closest('[data-d]');if(d){move(d.dataset.d);return}
  const b=e.target.closest('[data-u]');if(b){const mon=HU.exSelect(m,b.dataset.u);if(!mon){say('조금 더 가까이 가요!');return}
   const uid=mon.uid;
   battle([mon.id],`${m.id}:${uid}`,res=>{go(res==='win'?exploreHunt:()=>defeatScreen())},[mon],null,{mode:'explore',hid:m.id,uid});return}}}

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
/* battle(몬스터, 전투 키, onEnd(결과): 연출 뒤 화면 이동, preset, onRecord(결과): 기록 뒤 호출(예전 호출용), hunt: 사냥 진행 기록 {mode, hid, at|uid})
   Phase 27.7: 사냥 진행·패배 처리는 판정 저널(hunt)로 캐릭터 저장과 한 번에 반영한다 (onRecord 안에서 따로 load·save 하지 않음) */
function battle(ids,key,onEnd,preset,onRecord,hunt){go(()=>battleScreen(ids,key,onEnd,preset,onRecord,hunt,null))}
const bar=(cls,v,m)=>`<div class="r2-bar ${cls}"><i style="width:${m?Math.max(0,Math.min(100,v/m*100)):0}%"></i></div>`;
/* ---------- Phase 27.7 전투 복구 ----------
   탭 ID: 페이지를 열 때마다 새로 (복제한 탭도 다른 ID). 다른 탭이 같은 전투를 가져가면 이 탭은 멈춘다 (stale) */
const STALEW=/^(stale|gone|owner)$/;   // 이 창이 더 이상 이 전투의 주인이 아님 (다른 창이 가져감·정리함·직업/사냥을 바꿈)
const TAB='t'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const battleInfo=()=>{const r=REC.read(ls);return r.why==='missing'?null:r};
/* 전투 잠금: 브라우저 잠금(navigator.locks)이 있으면 그것으로, 없으면 전투 키의 owner·beat(최근 저장 시각)로 판단 */
function lockOnce(){return new Promise(res=>{let done=false;
  navigator.locks.request('brainpark-rpg2-battle',{ifAvailable:true},lk=>{if(!lk){done=true;res(null);return}return new Promise(rel=>{done=true;res({release:rel,kind:'locks'})})}).catch(()=>{if(!done)res({release:()=>{},kind:'none'})})})}
/* 같은 탭에서 앞 전투의 잠금이 풀리는 중일 수 있어 잠깐(최대 약 1.5초) 다시 시도한다 */
async function battleLock(){if(SAVE.inBody()){console.warn('[rpg2] 잠금 순서 위반: 저장 잠금 안에서 전투 잠금 요청 (거절)');if(TEST)root.__r2lockOrder=(root.__r2lockOrder||0)+1;return null}   // 전투 잠금 → 저장 잠금 순서만 허용
 if(root.navigator&&navigator.locks&&navigator.locks.request){for(let i=0;i<8;i++){const l=await lockOnce();if(l)return l;await new Promise(ok=>setTimeout(ok,200))}return null}
 const r=REC.read(ls);if(r.bs&&r.bs.owner&&r.bs.owner!==TAB&&Date.now()-(r.bs.beat||r.bs.savedAt||0)<6000)return Promise.resolve(null);return Promise.resolve({release:()=>{},kind:'beat'})}
/* 잠금을 얻은 채로 fn 실행 (반영·저장·정리가 끝날 때까지). 못 얻으면 안내만 */
function withBattleLock(fn){return battleLock().then(async l=>{if(!l){say('다른 창에서 전투 중이에요');if(TEST)root.__r2lockDenied=(root.__r2lockDenied||0)+1;return {ok:false,why:'battle-lock'}}try{return await fn()}finally{try{l.release()}catch(e){}}})}
const huntDone=(h,res)=>h?(res==='win'?(h.mode==='explore'?exploreHunt:basicHunt):()=>defeatScreen()):kingdom;
/* 진행 중인 전투 안내: 저장된 판정 중 캐릭터에 반영 안 된 것을 먼저 반영하고, 이어 할 수 있으면 '전투 이어하기' */
function battleResume(){if(gate(battleResume))return;load();if(BROKEN){brokenScreen();return}const r=REC.read(ls);
 if(r.why==='missing'){go(kingdom);return}
 const box=(t,p,btn)=>{view().innerHTML=`<section class="r2">${top('진행 중인 전투')}<div class="r2-defeat r2-bres"><p class="jua">${t}</p>${p.map(x=>`<p>${x}</p>`).join('')}${btn||''}<button class="go alt" data-nav="kingdom">🏰 왕국으로</button></div></section>`;
  view().onclick=e=>{if(e.target.closest('#r2bgo')){sfx('tap');go(()=>battleScreen(null,null,null,null,null,null,r.bs));return}nav(e)}};
 if(!r.bs){if(TEST)root.__r2resume={why:r.why};
  box(r.why==='version'?'새 버전에서 진행 중이던 전투가 있어요':'전투 기록을 읽을 수 없어요',
   [r.why==='version'?'이 화면은 예전 버전이라 그 전투를 이어 할 수 없어요. 앱을 새로 고쳐 최신 버전에서 이어 해요.':'저장된 전투 기록이 손상돼 이어 할 수 없어요. 원래 기록은 지우지 않고 그대로 두었어요.',
    '캐릭터 저장(레벨·골드·경험치·스킬)은 그대로예요.']);return}
 /* 반영·정리는 전투 잠금을 얻은 채로 한다: 다른 창이 그 전투를 하고 있으면 그 창의 진행을 바꾸지 않고 안내만.
    잠금은 안내 화면을 띄우면 놓고, '전투 이어하기'를 누르면 전투 화면이 다시 얻는다 (그 사이 다른 창이 가져가면 그 화면이 잠금 실패로 멈춤) */
 battleLock().then(l=>{if(!l){if(TEST)root.__r2resume={why:'locked'};box('다른 창에서 전투 중이에요',['같은 캐릭터의 전투는 한 창에서만 해요. 다른 창의 전투를 마치거나 닫은 뒤 다시 열어 주세요.']);return}
  Promise.resolve().then(resumeLocked).finally(()=>{try{l.release()}catch(e){}})});
 async function resumeLocked(){load();if(BROKEN){brokenScreen();return}const r2=REC.read(ls);if(!r2.bs){go(r2.why==='missing'?kingdom:battleResume);return}
 const bs=r2.bs;r.bs=bs;
 /* 순서: ① 지금 캐릭터의 전투인지(직업·사냥) 확인한 뒤에만 반영 (REC.reconcile 안에서 belongs 검사) ② 반영 뒤 결과·불일치 판단.
    - 이 전투의 승리·패배 판정이 반영돼 사냥이 바뀐 경우(패배로 사냥 끝 등)는 마지막 판정이 반영 기록에 있으므로 정상 종료로 본다
    - 다른 경로로 직업·사냥이 바뀐 오래된 전투는 아무것도 반영하지 않고 정리한다 (새 캐릭터·새 사냥의 HP·MP·보상을 덮지 않음) */
 // Phase 28.7-3A0: 반영은 공통 저장 잠금 안에서 최신 저장에 (전투 잠금 → 저장 잠금 순서)
 let rc={changed:false,n:0};const t=await tx('reconcile',d=>{rc=REC.reconcile(d,bs,C());return rc.changed?true:{ok:true,noSave:true}});
 if(t.why==='broken'||t.why==='future'){brokenScreen();return}
 if(!t.ok){box('저장하지 못했어요',['전투 결과를 캐릭터에 저장하지 못했어요. 저장 공간을 확인하고 다시 열어 주세요.']);return}
 const why=REC.belongs(G,bs),mine=!why||REC.endedHere(G,bs);
 if(TEST)root.__r2resume={why:'',reconciled:rc.n,skip:rc.skip||null,belongs:why,phase:bs.B.phase,battleId:bs.battleId};
 if((bs.B.phase==='win'||bs.B.phase==='lose')&&mine){REC.clear(ls,bs.battleId);go(huntDone(bs.hunt,bs.B.phase));return}   // 결과까지 반영된 전투: 결과 화면으로 (패배면 사냥이 이미 끝남)
 if(why||bs.B.phase==='win'||bs.B.phase==='lose'){REC.clear(ls,bs.battleId);go(kingdom);return}   // 오래된 전투 (다른 직업·다른 사냥): 반영 없이 정리
 if(!bs.ids.every(id=>D.MONSTERS[id])||!bs.B.mons.every(m=>D.MONSTERS[m.id])){box('전투를 이어 할 수 없어요',['저장된 전투에 이 버전에 없는 몬스터가 있어요. 전투 기록은 지우지 않고 그대로 두었어요.']);return}
 const P=bs.B.player,mons=bs.B.mons;
 box('⚔️ 진행 중인 전투가 있어요',[`HP ${P.hp} / ${ST.maxHp(G)}${P.mp!=null?` · MP ${P.mp} / ${ST.maxMp(G,C())}`:''} · 몬스터 ${mons.filter(m=>!m.dead).map(m=>`${esc(D.MONSTERS[m.id].n)} ${m.hp}/${m.maxHp}`).join(', ')}`,
  bs.cur&&bs.cur.state?'풀던 미니게임을 같은 문제·남은 시간 그대로 이어서 해요.':bs.def?'몬스터 공격 막기를 막대 위치·남은 시간 그대로 이어서 해요.':'전투를 그대로 이어서 해요.'],'<button class="go" id="r2bgo">⚔️ 전투 이어하기</button>')}}

function battleScreen(ids,key,onEnd,preset,onRecord,hunt,resume){if(gate(()=>battleScreen(ids,key,onEnd,preset,onRecord,hunt,resume)))return;load();if(BROKEN){brokenScreen();return}const cfg=C();const rewards={};
 if(resume){ids=resume.ids;key=resume.key;hunt=resume.hunt||null;preset=resume.B.mons.map(m=>({uid:m.uid,id:m.id,hp:m.hp,maxHp:m.maxHp}))}
 if(typeof onEnd!=='function')onEnd=res=>go(huntDone(hunt,res));
 // Phase 27.7 판정 난수: 전투 ID + 판정 ID 로 정한다 (꺼졌다 다시 계산해도 같은 결과 → 새로고침으로 다시 굴릴 수 없음). 테스트(#bptest)에서만 window.__r2rng 로 정할 수 있다
 const bid=resume?resume.battleId:REC.newId(RNG.sys),judge={cur:RNG.seeded(REC.seedOf(bid))};
 const reseed=id=>{judge.cur=RNG.seeded(REC.seedOf(id))};
 const r=TEST?()=>(root.__r2rng?root.__r2rng():judge.cur()):()=>judge.cur();
 const mons=preset?preset.map(p=>({uid:p.uid,id:p.id,hp:p.hp,maxHp:p.maxHp})):ids.map((id,i)=>HU.spawn(id,r,'m'+i));
 const own=ST.owned(G,cfg),name=(X().S&&X().S.name)||ST.readOld(ls).name||'';
 const B=BT.createBattle({rng:r,cfg,player:{cls:G.cls,name,lv:GR.levelOf(G),hp:G.hp,maxHp:ST.maxHp(G),mp:ST.curMp(G,cfg),maxMp:ST.maxMp(G,cfg),weaponAtk:ST.weaponAtk(G),def:ST.armorDef(G)},skills:G.skills,owned:own,monsters:mons});
 if(resume&&!B.restore(resume.B)){view().innerHTML=`<section class="r2">${top('진행 중인 전투')}<div class="r2-defeat"><p class="jua">전투를 이어 할 수 없어요</p><p>저장된 전투 상태가 이 캐릭터와 맞지 않아요. 기록은 지우지 않고 그대로 두었어요.</p><button class="go alt" data-nav="kingdom">🏰 왕국으로</button></div></section>`;view().onclick=nav;return}
 /* Phase 28.7-1 보완: 이 전투의 확정 판정이 모두 캐릭터에 반영됐으면 HP·MP 는 캐릭터 저장 기준 (레벨업 완전 회복이 구버전 스냅숏 값으로 덮이지 않게).
    반영 안 된 판정이 남아 있으면(저장 실패 등) 스냅숏 그대로 */
 if(resume)REC.syncPlayer(G,resume,B,cfg);
 // 전투 저장 상태 (brainpark-rpg2-battle-v1). 자세한 필드는 docs/rpg2-battle-recovery-schema.md
 const bs=resume?resume:{v:REC.SCHEMA,battleId:bid,key,ids:ids.slice(),hunt:hunt||null,cls:G.cls,startedAt:Date.now(),seq:0,owner:TAB,B:null,cur:null,next:null,def:null,pend:null,done:[],age:age()};
 bs.owner=TAB;
 const boss=ids.includes('goblinKing'),eq={};B.skills.forEach(s=>eq[s.cat]=s);
 view().innerHTML=`<section class="r2 r2-battle">${testBanner()}
  <div class="r2-pstat" id="r2pstat"></div>
  <div class="r2-stage"><canvas id="r2cv" aria-label="전투 화면"></canvas><div class="r2-mghost"></div><div class="r2-lvup" role="status" aria-live="polite" hidden></div></div>
  <p class="r2-msg jua" id="r2msg" aria-live="polite">${resume?'전투를 이어서 해요!':'몬스터가 나타났어요!'}</p>
  <div class="r2-skbar">${D.CAT_ORDER.map(cat=>{const s=eq[cat];if(s)return `<button class="r2-use c-${cat}" data-s="${s.id}" disabled><span class="r2-cat c-${cat}">${esc(D.CATS[cat].n)}</span><b class="jua">${esc(s.n)}</b><small class="r2-mp">${esc(mpCostText(s,B.costLv()))}</small><small class="r2-why"></small></button>`;
   const has=D.SKILLS.some(x=>x.cls===G.cls&&x.cat===cat&&own.includes(x.id));
   return `<div class="r2-use r2-empty c-${cat}${has?'':' locked'}" aria-disabled="true"><span class="r2-cat c-${cat}">${esc(D.CATS[cat].n)}</span><b class="jua">${has?'장착 안 함':'🔒 미획득'}</b><small>${has?'왕국에서 장착':'사냥으로 얻어요'}</small></div>`}).join('')}</div>
  <p class="r2-note" id="r2pend"></p>
  <div class="r2-savefail" hidden role="alertdialog" aria-label="저장 실패"><b class="jua">저장하지 못했어요</b><p class="r2-sfwhy"></p><button class="go" id="r2retry">다시 시도</button></div></section>`;
 const cv=document.getElementById('r2cv'),msg=t=>{const el=document.getElementById('r2msg');if(el)el.textContent=t};
 const heroO={cls:G.cls,hp:B.player.hp,maxHp:B.player.maxHp};const ui=BP2.BUI.create(cv,{hero:heroO,mons:B.mons,boss,sel:B.target});
 const stats={writes:0,fails:0,maxSize:0,ms:0,maxMs:0,last:null};
 if(TEST)root.__r2battle={B,ui,bs,stats,refresh:()=>refresh(),stage:'enter',get recorded(){return recorded},get stale(){return stale}};
 const mark=k=>{if(TEST&&root.__r2battle&&root.__r2battle.B===B)root.__r2battle.stage=k};   // 테스트: 화면 이탈 시점 맞추기
 let busy=true,ended=false,gone=false,stale=false,state='등장',lockH=null;const pend=new Set();
 // 화면을 떠나면(휴식 안내·다른 화면) 이 전투의 남은 콜백이 새 화면을 건드리지 않게 한다 (stale callback 방지). 전투 저장은 남는다 → 다시 오면 이어하기
 root.BP.onLeave(()=>{gone=true;ended=true;if(lockH)try{lockH.release()}catch(e){}root.removeEventListener('storage',onStorage)});
 /* 전투 키 쓰기. 실패(저장 공간·확인 실패·다른 탭)는 성공으로 치지 않는다 */
 function wb(why){if(stale)return {ok:false,why:'stale'};bs.B=B.snapshot();bs.beat=Date.now();const t0=performance.now();const w=REC.write(ls,bs,TAB);const d=performance.now()-t0;
  stats.writes++;stats.ms+=d;stats.maxMs=Math.max(stats.maxMs,d);if(w.ok)stats.maxSize=Math.max(stats.maxSize,w.size);else stats.fails++;stats.last={why,ok:w.ok,fail:w.ok?null:w.why};
  if(!w.ok&&STALEW.test(w.why))goStale();return w}
 /* 이 탭이 더 이상 전투 주인이 아님 (다른 탭·창에서 같은 전투를 이어감): 이 탭은 멈추고 아무것도 저장하지 않는다 */
 function goStale(){if(stale)return;stale=true;ended=true;busy=true;refresh();const el=view().querySelector('.r2-savefail');if(el){el.hidden=false;el.querySelector('b').textContent='다른 창에서 이 전투를 하고 있어요';
  el.querySelector('.r2-sfwhy').textContent='같은 캐릭터의 전투는 한 창에서만 진행해요. 이 창은 멈췄어요. 다른 창을 닫았다면 왕국으로 가서 다시 이어 해요.';const b=el.querySelector('#r2retry');b.textContent='🏰 왕국으로';b.onclick=()=>go(kingdom)}}
 function onStorage(e){if(e.key!==REC.BATTLE_KEY||stale||gone||ended)return;const r2=REC.read(ls);if((r2.bs&&r2.bs.battleId===bid&&r2.bs.owner&&r2.bs.owner!==TAB)||(r2.why==='missing'&&(bs.seq|0)>0))goStale()}
 root.addEventListener('storage',onStorage);
 /* 꼭 저장해야 하는 순간: 실패하면 '다시 시도'를 누를 때까지 다음으로 넘어가지 않는다 (기존 저장은 그대로 — 덮지 않음) */
 function ensure(fn,label){return new Promise(ok=>{const el=view().querySelector('.r2-savefail');
  const tryit=()=>{if(gone||stale)return;Promise.resolve(fn()).then(w=>{if(gone||stale)return;if(w&&w.ok){if(el)el.hidden=true;ok(w);return}
   if(TEST)root.__r2savefail={label,why:w&&w.why,at:Date.now()};if(!el)return;el.hidden=false;el.querySelector('b').textContent='저장하지 못했어요';
   el.querySelector('.r2-sfwhy').textContent=(w&&w.why==='quota'?'기기의 저장 공간이 부족해요. ':'')+'전투 진행을 저장하지 못해서 여기서 멈췄어요. 다시 시도를 누르면 이어서 저장해요. (지금까지의 저장은 그대로예요)';
   const b=el.querySelector('#r2retry');b.textContent='다시 시도';b.onclick=()=>{sfx('tap');tryit()}})};tryit()})}
 /* 판정 반영 (저널): ① 전투 키에 pend ② 캐릭터 저장 1번 (같은 판정 ID 면 건너뜀) ③ pend → done. 실패한 단계부터 다시 시도 */
 let lastApply=null;
 /* Phase 28.7-3A0: 판정 반영 전체(pend → 최신 캐릭터 다시 읽기·반영·저장 → done)를 공통 저장 잠금 안 동기 작업 한 번으로 (다른 창 저장과 섞이지 않음) */
 function commitOnce(entry){if(stale)return {ok:false,why:'stale'};const t0=performance.now();let C2=null;
  return SAVE.run('commit',()=>REC.commit(ls,bs,entry,{tab:TAB,cfg,load:()=>{const r=ST.loadSafe(ls);if(r.status==='broken')return null;C2=r.d;return C2},save:()=>noteSave(ST.saveSafe(ls,C2)),before:()=>{bs.B=B.snapshot();bs.beat=Date.now()}})).then(w=>{if(w&&w.ok&&C2)G=C2;
  const d=performance.now()-t0;stats.commits=(stats.commits||0)+1;stats.commitMs=Math.max(stats.commitMs||0,d);stats.last={why:'commit:'+entry.id,ok:w.ok,fail:w.ok?null:w.why,step:w.step||null};
  if(w.ok){lastApply=w;if(w.size)stats.maxSize=Math.max(stats.maxSize,w.size)}else{stats.fails++;if(STALEW.test(w.why))goStale()}return w})}
 const commit=(entry,label)=>ensure(()=>commitOnce(entry),label||entry.id);
 /* 체크포인트 (미니게임·방어 진행 중): 실패해도 게임은 막지 않고 표시만 (결과·판정은 commit 이 다시 저장) */
 let cpFail=0;function cpw(why){if(gone||stale)return;const w=wb(why);if(!w.ok){cpFail++;msg('⚠️ 진행 상황을 저장하지 못하고 있어요 (저장 공간 확인)')}else if(cpFail){cpFail=0}}
 function panel(){const el=document.getElementById('r2pstat');if(!el)return;const P=B.player;
  el.innerHTML=`<img src="${heroPic(G.cls,56)}" alt="" width="56" height="56"><div class="r2-pid"><b class="jua">${esc(D.CLASSES[G.cls].n)}${name?' · '+esc(name):''} · Lv ${P.lv}</b><span class="r2-state">${esc(state)}</span>${expLine()}</div>
   <div class="r2-bars"><span class="r2-bl">HP</span>${bar('hp',P.hp,P.maxHp)}<span class="r2-bv" id="r2hp">${P.hp} / ${P.maxHp}</span>
   <span class="r2-bl">MP</span>${B.manaOn?bar('mp',P.mp,P.maxMp):'<div class="r2-bar mp off"><i></i></div>'}<span class="r2-bv" id="r2mpv">${B.manaOn?`${P.mp} / ${P.maxMp}`:'미정'}</span></div>`}
 /* 전투 화면 경험치 (간결하게: 패널 안 한 줄) */
 function expLine(){const pr=GR.expProgress(G.exp,B.player.lv);return `<span class="r2-pexp" id="r2exp">${pr.max?'EXP MAX':`EXP ${pr.cur} / ${pr.need}`}</span>`}
 const setState=t=>{state=t;panel()};
 const btns=()=>view().querySelectorAll('button.r2-use');
 function refresh(){btns().forEach(b=>{const u=B.canUse(b.dataset.s);const sk=B.skills.find(x=>x.id===b.dataset.s),mpEl=b.querySelector('.r2-mp');if(sk&&mpEl)mpEl.textContent=mpCostText(sk,B.costLv());   /* 28.7-2: 레벨업 뒤 새 MP */
  b.disabled=busy||ended||!u.ok;b.classList.toggle('nomana',u.why==='mana');b.querySelector('.r2-why').textContent=u.why==='mana'?'MP 부족':''});panel()}
 const lock=v=>{busy=v;refresh()};
 // 대상 바꾸기: 몬스터를 누르면 (미니게임·연출 중에는 안 됨). 바꾼 대상은 바로 저장
 cv.addEventListener('click',e=>{if(busy||ended)return;const rc=cv.getBoundingClientRect(),u=ui.pickAt((e.clientX-rc.left)/rc.width);if(u&&B.alive().length>1&&B.setTarget(u)){ui.setSel(u);sfx('tap');msg(`${D.MONSTERS[B.mons.find(m=>m.uid===u).id].n}을(를) 조준했어요`);cpw('target')}});
 function notePending(list){list.forEach(n=>pend.add(n));const el=document.getElementById('r2pend');if(!el)return;const ns=[...pend].sort((a,b)=>a-b);
  el.textContent=ns.length?'아직 정해지지 않은 규칙 (확인 필요 '+ns.map(n=>'#'+n).join(' ')+'): '+ns.map(n=>RU.PENDING[n-1][1]).join(', ')+(RU.mode()==='test'?' — 테스트 값·임시 동작 사용 중 (운영 값 아님)':' — 정해지기 전까지 임시 동작'):''}
 // 운영에서 마나·게이지 값이 없으면 처음부터 표시 (MP 미정 → 마나 계산 꺼짐, 게이지 미정 → 방어 없이 100%)
 if(!B.manaOn)notePending([1,2]);if(!DEF.gaugeReady(cfg))notePending([4,5]);if(B.pending.size)notePending([...B.pending]);
 const ready=()=>{msg(B.alive().length>1?'스킬을 고르세요. 몬스터를 누르면 공격 대상을 바꿀 수 있어요.':'스킬을 고르세요!');setState('내 차례');lock(false)};
 const failPrep=(err)=>{B.cancelBegin();msg('문제를 만들지 못했어요. 다시 골라 주세요.');lock(false);setState('내 차례');if(TEST)root.__r2mg2err=err};
 const nkey=s=>(mg2Mode()?'mg2:':'mg1:')+s.cat;
 /* 문제 준비 (다시 굴리기 방지): 준비해 두고 아직 시작하지 않은 문제(bs.next)가 있으면 그대로 쓴다.
    같은 스킬 단계면 같은 게임·같은 문제, 다른 단계면 같은 게임에서 그 단계의 문제 (새로고침으로 게임·문제를 바꿀 수 없음) */
 function prepare(s,st){const mode=mg2Mode(),nx=bs.next;
  /* 등급(분류)별로 준비한 문제를 이번 턴 동안 모두 기억한다 (bs.nexts). 안내에서 취소하고 다른 등급 스킬로 바꿨다가 돌아와도
     처음 받은 그 등급의 문제가 그대로 나온다 → 스킬 등급을 오가며 다시 굴리기 불가. 다른 등급의 문제는 난이도가 달라 새로 만든다 (기존 규칙) */
  const kept=bs.nexts&&bs.nexts[nkey(s)];
  if(kept&&((kept.kind==='mg2'&&mode&&MG2.get(kept.game))||(kept.kind==='mg1'&&!mode&&D.GAMES[kept.game])))return {ok:true,p:kept,reused:true};
  if(nx&&nx.kind==='mg2'&&mode&&MG2.get(nx.game)){if(nx.tier===s.cat)return {ok:true,p:nx,reused:true};
   try{const o2=MG2.prepare(nx.game,age(),s.cat,{hist:G.hist});return {ok:true,p:{kind:'mg2',game:nx.game,tier:s.cat,age:age(),problem:o2.problem}}}catch(err){return {ok:false,err:{stage:err.stage||null,message:err.message}}}}
  if(nx&&nx.kind==='mg1'&&!mode){if(nx.cat===s.cat&&D.GAMES[nx.game])return {ok:true,p:nx,reused:true}}
  let id2=null;try{id2=mg2Pick(mode)}catch(err){id2=null}
  // Phase 27.5-6: 15종 출제(live·full)에서 게임을 못 고르면 기존 8종으로 돌아가지 않고 스킬 사용을 되돌린다 (MP·이력 그대로)
  if((mode==='live'||mode==='full')&&!id2)return {ok:false,err:{stage:'pick',message:'no game'}};
  if(id2){// 난이도·문제·실행 규칙을 한 번에 준비. 모두 성공한 뒤에만 출제 이력 기록. 테스트 화면(#bptest)에서만 root.__r2mg2seed 로 문제 난수를 고정할 수 있다
   try{const seed=TEST&&root.__r2mg2seed!=null?root.__r2mg2seed:null;const o2=MG2.prepare(id2,age(),s.cat,{hist:G.hist,rng:seed!=null?RNG.seeded(seed):undefined});return {ok:true,p:{kind:'mg2',game:id2,tier:s.cat,age:age(),problem:o2.problem}}}
   catch(err){return {ok:false,err:{stage:err.stage||null,message:err.message}}}}
  try{const p=MG.makeProblem(st.game,age(),{hist:G.hist});return {ok:true,p:{kind:'mg1',game:st.game,cat:s.cat,problem:p}}}catch(err){return {ok:false,err:null}}}
 /* 미니게임 실행 (새로 / 복구). 결과(성공·실패·시간 초과·포기)는 정해지는 순간 저장한다 */
 async function runMg(c,restoreSnap){const s=D.SKILL[c.skill],P=c.prep;
  if(P.kind==='mg2'){let cf2,rules2;
   try{cf2=MG2.config(P.game,P.age,P.tier);rules2=MG2.rulesOf(P.game,cf2,P.problem);const m=MG2.implOf(P.game);if(m&&typeof m.valid==='function'&&!m.valid(P.problem))throw new Error('problem invalid');
    if(restoreSnap&&(restoreSnap.id!==P.game||(restoreSnap.sig!=null&&restoreSnap.sig!==P.problem.sig)))throw new Error('signature mismatch')}
   catch(err){return {fail:'restore',err}}
   msg(`${s.n}! ${MG2.get(P.game).n}을(를) 풀어요`);mark('minigame');
   const out=await BP2.MG2UI.play(view().querySelector('.r2-mghost'),{id:P.game,cfg:cf2,problem:P.problem,rules:rules2,skill:s,sfx,status:()=>battleStatus(B),restore:restoreSnap||null,
    onCheckpoint:snap=>{if(!bs.cur||bs.cur.result)return;bs.cur.state=snap;cpw('mg:'+snap.why)},
    onResult:res=>{if(!bs.cur)return;bs.cur.result=MG2.toBattle(res);bs.cur.raw=res;bs.cur.state=null;cpw('mg-result')},
    inert:[view().querySelector('.r2-skbar'),view().querySelector('#r2pstat'),cv],autoStart:!restoreSnap&&TEST&&root.__r2auto,fast:TEST&&!root.__r2slow,timeScale:TEST&&root.__r2mgScale>0?root.__r2mgScale:1});
   if(out&&out.cancelled)return {cancelled:true};return {mg:out.battle}}
  msg(`${s.n}! ${D.GAMES[P.game].n}을(를) 풀어요`);
  const mg=await BP2.MGUI.play(view().querySelector('.r2-mghost'),P.problem,{skill:s,autoStart:TEST&&root.__r2auto,fast:TEST&&!root.__r2slow});if(mg==='cancel')return {cancelled:true};
  if(bs.cur&&!bs.cur.result){bs.cur.result=mg;cpw('mg-result')}return {mg}}
 async function useSkill(id){if(busy||ended||B.phase!=='player')return;const s=D.SKILL[id];
  const st=B.begin(id);if(!st||!st.ok){if(st&&st.why==='mana'){msg(`MP가 부족해요 (${s.n}: MP ${st.cost} 필요)`);say('MP가 부족해요')}return}
  lock(true);sfx('tap');setState('미니게임 중');
  // 준비한 문제를 시작 전에 저장 (기록한 출제 이력 + 전투 키의 next) — 안내 화면에서 꺼져도 다시 같은 문제
  // Phase 28.7-3A0: 출제·출제 이력 기록은 공통 저장 잠금 안에서 최신 저장의 hist 로 (다른 창의 보상·레벨을 덮지 않음)
  let pr=null;const sv=await tx('hist',d=>{G=d;pr=prepare(s,st);return !pr.ok?{ok:false,why:'prep'}:pr.reused?{ok:true,noSave:true}:true});if(gone)return;
  if(pr&&!pr.ok){failPrep(pr.err);return}
  if(!sv.ok){B.cancelBegin();lock(false);setState('내 차례');msg('저장하지 못했어요. 다시 골라 주세요.');return}
  bs.next=pr.p;(bs.nexts=bs.nexts||{})[nkey(s)]=pr.p;bs.cur={skill:id,prep:pr.p,target:B.target,state:null,result:null};
  const w=await ensure(()=>wb('ready'),'ready');if(gone)return;
  await afterReady(id)}
 async function afterReady(id,restoreSnap){const c=bs.cur;
  if(c.result==null){const o=await runMg(c,restoreSnap);if(o.cancelled||ended||gone)return;
   if(o.fail==='restore'){stopRestore('미니게임 문제를 되살리지 못했어요');return}
   if(bs.cur&&bs.cur.result==null)bs.cur.result=o.mg}
  if(ended||gone)return;await attack(id,bs.cur.result)}
 /* 복구 실패: 다시 출제(무료 재도전)도 강제 패배도 하지 않고 멈춘다. 전투 기록은 그대로 */
 function stopRestore(t){ended=true;busy=true;refresh();const el=view().querySelector('.r2-savefail');if(TEST)root.__r2restoreFail=t;if(!el)return;el.hidden=false;el.querySelector('b').textContent=t;
  el.querySelector('.r2-sfwhy').textContent='다시 출제하거나 실패로 처리하지 않고 여기서 멈췄어요. 저장된 전투 기록은 지우지 않았어요.';const b=el.querySelector('#r2retry');b.textContent='🏰 왕국으로';b.onclick=()=>go(kingdom)}
 const huntRec=()=>hunt?Object.assign({},hunt,hunt.mode==='explore'?{now:huntNow()}:{}):null;
 /* 공격 판정 (한 번): 판정 난수 = 전투 ID·턴. 결과·MP·처치 보상·승리 기록을 판정 하나로 묶어 저장한 뒤 연출 */
 /* Phase 28.7-1: 판정 반영 뒤 캐릭터 저장(레벨·누적 경험치·HP·MP)에 전투 엔진을 맞춘다. 레벨이 올랐으면 {from,to,dHp,dMp} */
 function syncFromChar(){load();const from=B.player.lv,hp0=B.player.maxHp,mp0=B.player.maxMp;
  const L=GR.levelOf(G);B.player.lv=L;B.player.maxHp=ST.maxHp(G);if(B.manaOn)B.player.maxMp=ST.maxMp(G,cfg);
  if(Number.isFinite(G.hp))B.player.hp=Math.min(B.player.maxHp,G.hp);if(B.manaOn&&Number.isFinite(G.mp))B.player.mp=Math.min(B.player.maxMp,G.mp);
  heroO.maxHp=B.player.maxHp;ui.setHeroHp(B.player.hp);
  if(L===from)return null;cpw('levelup');panel();refresh();
  return {from,to:L,dHp:B.player.maxHp-hp0,dMp:B.manaOn&&mp0!=null?B.player.maxMp-mp0:null}}
 /* 레벨업 연출 (확정·저장된 뒤에 보여 주기만 한다. 떠나도 성장·회복은 이미 저장됨) */
 function showLevelUp(L){const box=view().querySelector('.r2-lvup');if(!box)return Promise.resolve();sfx('ok');
  box.innerHTML=`<b class="jua r2-lvt">LEVEL UP!</b><span class="jua r2-lvn">Lv ${L.from} → Lv ${L.to}</span><span>최대 HP +${L.dHp}${L.dMp!=null?` · 최대 MP +${L.dMp}`:''}</span><span>HP${B.manaOn?'·MP':''} 모두 회복!</span>`;
  box.hidden=false;if(TEST)root.__r2lvup=Object.assign({at:Date.now()},L);msg(`레벨 업! Lv ${L.to}`);
  return new Promise(ok=>setTimeout(()=>{if(!gone)box.hidden=true;ok()},TEST&&!root.__r2slow?250:1600))}
 /* Phase 28.7-2 새 스킬 획득 연출 (저장된 뒤 보여 주기만. 장착은 왕국에서, 이 전투의 스킬 구성은 그대로) */
 function showSkillGet(list){const box=view().querySelector('.r2-lvup');if(!box)return Promise.resolve();sfx('ok');
  box.innerHTML=`<b class="jua r2-lvt">새 스킬!</b>${list.map(x=>`<span class="jua r2-lvn">${esc(D.CATS[D.SKILL[x.id].cat].n)} · ${esc(D.SKILL[x.id].n)}</span>`).join('')}<span>${list.some(x=>x.first)?'스켈레톤을 물리쳐서 얻었어요! ':''}왕국의 스킬 장착에서 쓸 수 있어요</span>`;
  box.hidden=false;if(TEST)root.__r2skillGet=list.map(x=>Object.assign({at:Date.now()},x));msg(`새 스킬 획득: ${list.map(x=>D.SKILL[x.id].n).join(', ')}`);
  return new Promise(ok=>setTimeout(()=>{if(!gone)box.hidden=true;ok()},TEST&&!root.__r2slow?250:1800))}
 async function attack(id,mgRes){const s=D.SKILL[id],turn=B.turn,jid=REC.atkId(bid,turn);reseed(jid);
  const res=B.playerAttack(id,mgRes);if(!res){B.cancelBegin();bs.cur=null;lock(false);return}notePending(res.pending);setState('공격 중');panel();
  /* Phase 28.7-2: 처치 보상(골드·경험치·장비 드롭·스킬 드롭)을 처치 순서대로 정해 판정 기록에 넣는다 (스킬은 별도 씨앗, 앞 처치의 획득·처치 수 반영) */
  load();const pays=HU.rollKills(res.killed.map(uid=>({uid,id:B.mons.find(x=>x.uid===uid).id})),G,{key,seedOf:REC.seedOf,rv:B.rv});
  pays.forEach(([k,rw])=>{rewards[k.slice(key.length+1)]=rw});const gotSkills=pays.map(([,rw])=>rw.skill).filter(x=>x&&!x.dup);
  const win=B.phase==='win';
  const entry={id:jid,kind:'atk',ch:{hp:B.player.hp,mp:B.player.mp,pays,record:win?{res:'win',winKey:'win:'+key,hunt:huntRec()}:null}};
  bs.cur=null;bs.next=null;bs.nexts=null;bs.last={t:'atk',turn,outcome:res.outcome};
  await commit(entry);if(gone||stale)return;
  const lvInfo=syncFromChar();   // 처치 보상 → 경험치 → 레벨업(완전 회복)은 판정과 함께 캐릭터에 저장됨. 전투 엔진·스냅숏·화면을 캐릭터 값에 맞춘다
  let healed=false;if(win){recorded=true;load();healed=!!(G.rec&&G.rec['win:'+key]);if(healed){B.player.hp=G.hp;if(B.manaOn)B.player.mp=G.mp;cpw('healed')}if(typeof onRecord==='function'){try{onRecord('win')}catch(err){console.warn('[rpg2] 전투 기록 실패',err)}}}
  const paid=res.killed.map(String);
  const nCrit=res.hits.filter(h=>h.crit).length;
  msg(res.outcome==='fail'?'공격 불발…':res.outcome==='weak'?'약한 공격!':nCrit>1?`크리티컬 ${nCrit}번!`:nCrit?'크리티컬!':'공격 성공!');
  mark('attack');await ui.attack(s,res);if(gone)return;
  for(const uid of res.killed){mark('die');await ui.die(uid);if(gone)return;if(paid.includes(uid+'')){mark('reward');await ui.reward(uid,rewards[uid]);if(gone)return}}
  if(lvInfo){mark('levelup');await showLevelUp(lvInfo);if(gone)return}
  if(gotSkills.length){mark('skill');await showSkillGet(gotSkills);if(gone)return}
  if(B.phase==='win'){ended=true;msg(healed?`승리! HP${B.manaOn?'·MP':''} 10% 회복`:'승리!');setState('승리');refresh();panel();mark('win');await ui.win();if(gone)return;finish('win');return}
  ui.setSel(B.target);await monsterPhase(null)}
 /* 몬스터 동시 공격 → 타이밍 방어 1번 → 판정 (한 번). 방어 결과는 정해지는 순간 저장, 게이지 진행은 주기·숨김 때 저장 */
 async function monsterPhase(restoreDef){const attackers=B.alive().filter(m=>!m.frozen).length;
  msg(attackers>1?`몬스터 ${attackers}마리가 한꺼번에 공격해요!`:attackers?'몬스터의 공격!':'몬스터가 얼어서 못 움직여요!');setState('방어');busy=true;refresh();
  let tier=null;
  if(attackers&&DEF.gaugeReady(cfg)){
   if(restoreDef&&restoreDef.tier!==undefined&&restoreDef.done)tier=restoreDef.tier;   // 이미 정해진 방어 결과: 다시 막게 하지 않는다
   else{mark('defense');const g=DEF.gaugeFor(B.attackLevel(),cfg);if(!bs.def)bs.def={turn:B.turn,lv:B.attackLevel(),state:null,tier:null,done:false};
    const el0=restoreDef&&restoreDef.state?restoreDef.state.elapsed:0;
    const d=await BP2.DEFUI.play(view().querySelector('.r2-mghost'),g,{count:attackers,fast:TEST&&!root.__r2slow,note:RU.mode()==='test'?'🧪 게이지 속도·구간은 테스트 값':'',
     elapsed:el0,gate:!!restoreDef,onCheckpoint:st=>{if(!bs.def||bs.def.done)return;bs.def.state=st;cpw('def:'+st.why)},onResult:x=>{if(!bs.def)return;bs.def.tier=x.tier;bs.def.timeout=x.timeout;bs.def.done=true;cpw('def-result')}});
    if(d&&d.cancelled)return;tier=d.tier}}
  if(gone||stale)return;
  // 몬스터 턴 판정도 정해지는 순간 저장 (패배면 패배 기록까지)
  const turn=B.turn,jid=REC.monId(bid,turn);reseed(jid);
  const mt=B.monsterTurn(tier);notePending(mt.pending);const lose=B.phase==='lose';
  const entry={id:jid,kind:'mon',ch:{hp:B.player.hp,record:lose?{res:'lose',hunt:huntRec()}:null}};if(lose&&B.manaOn)entry.ch.mp=B.player.mp;
  bs.def=null;bs.last={t:'mon',turn,tier:mt.tier,dmg:mt.dmg};
  await commit(entry);if(gone||stale)return;
  if(lose){ended=true;recorded=true;if(typeof onRecord==='function'){try{onRecord('lose')}catch(err){console.warn('[rpg2] 전투 기록 실패',err)}}}
  mark('monster');await ui.monAttackAll(mt,()=>{ui.setHeroHp(B.player.hp);panel()});if(gone)return;
  if(attackers)msg(mt.tier==='evade'?'완전 회피!':`${mt.tierName}: 피해 ${mt.dmg}`);
  if(B.phase==='lose'){msg('쓰러졌어요…');setState('쓰러짐');mark('lose');await ui.down();if(gone)return;finish('lose');return}
  await new Promise(ok=>setTimeout(ok,TEST?30:400));if(!gone)ready()}
 let recorded=false;
 /* 전투 끝: 결과는 판정 저널로 이미 저장됐다. 끝난 전투의 전투 키만 지우고 화면을 옮긴다 (떠난 화면이면 아무것도 안 함) */
 function finish(res){mark('finish');if(!stale)REC.clear(ls,bid);if(lockH)try{lockH.release()}catch(e){}setTimeout(()=>{if(!gone)onEnd(res)},TEST?50:900)}
 view().onclick=e=>{const b=e.target.closest('button.r2-use');if(b)useSkill(b.dataset.s)};
 /* 시작: 잠금 → 처음 저장(새 전투) 또는 복구 단계로 */
 async function start(){lockH=await battleLock();if(gone)return;
  if(!lockH){goStale();const el=view().querySelector('.r2-savefail');if(el){el.querySelector('b').textContent='다른 창에서 전투 중이에요';el.querySelector('.r2-sfwhy').textContent='같은 캐릭터의 전투는 한 창에서만 해요. 다른 창의 전투를 마치거나 닫은 뒤 다시 열어 주세요.'}if(TEST)root.__r2lockFail=true;return}
  /* 새 전투인데 다른 전투가 남아 있으면: 운영 화면에서는 사냥 화면이 먼저 '전투 이어하기'로 보내므로 여기까지 오지 않는다 (직접 호출·테스트).
     남은 전투의 반영 안 된 판정을 먼저 반영한 뒤 새 전투로 바꾼다 (잠금을 얻은 뒤라 다른 탭이 그 전투를 하고 있지 않음) */
  if(!resume){const cur=REC.read(ls);if(cur.bs&&cur.bs.battleId!==bid){const t=await tx('reconcile',d=>{REC.reconcile(d,cur.bs,cfg);return true});if(gone)return;if(!t.ok){stopRestore('저장하지 못했어요');return}}
   if(cur.why==='version'){stopRestore('새 버전에서 진행 중이던 전투가 있어요');return}
   bs._replace=true;await ensure(()=>wb('start'),'start');if(gone)return;delete bs._replace}
  else{// 캐릭터에 이미 반영된 판정(pend)은 done 으로 정리 (battleResume 에서 반영함)
   if(bs.pend&&REC.applied(G,bid,bs.pend.id))REC.settle(bs,bs.pend);
   if(bs.pend){stopRestore('전투 결과를 캐릭터에 반영하지 못했어요');return}
   bs._takeover=true;await ensure(()=>wb('resume'),'resume');if(gone)return;delete bs._takeover}
  panel();await ui.enter();if(gone)return;
  if(!resume){ready();return}
  // 복구 단계
  ui.setHeroHp(B.player.hp);ui.setSel(B.target);
  const c=bs.cur;
  if(B.phase==='minigame'&&c){
   if(c.result!=null){busy=true;refresh();await attack(c.skill,c.result);return}                     // 결과까지 정해진 미니게임: 결과로 공격 한 번 (다시 풀지 않음)
   if(c.state&&c.prep&&c.prep.kind==='mg2'){busy=true;setState('미니게임 중');refresh();await afterReady(c.skill,c.state);return}   // 기억·풀이 중 → 같은 상태로
   // 안내 화면(시작 전)·기존 8종: 스킬 사용 전으로 되돌린다 (MP 차감 없음). 준비한 문제(bs.next)는 남아서 다시 골라도 같은 문제
   B.cancelBegin();bs.cur=null;cpw('intro-cancel');ready();msg('스킬을 다시 골라요. 준비한 미니게임 문제는 그대로예요.');return}
  if(B.phase==='monster'){ui.setSel(B.target);await monsterPhase(bs.def&&bs.def.turn===B.turn?bs.def:{state:null,done:false,gateOnly:true});return}
  ready()}
 panel();start()}
/* ---------- 미니게임 연습 (저울 맞추기 같은 독립 미니게임 포함) ---------- */
function practice(){if(gate(practice))return;load();if(BROKEN){brokenScreen();return}const A=age();
 view().innerHTML=`<section class="r2">${top('미니게임 연습')}
  <p class="r2-lead">${A>=10?'10세 이상':A+'세'} 난이도로 연습해요. 연습은 보상이 없어요.</p>
  <div class="r2-prac">${D.GAME_ORDER.map(g=>`<button class="r2-mode" data-g="${g}"><b class="jua">${esc(D.GAMES[g].n)}</b><small>${esc(D.CATS[D.GAMES[g].cat].n)} 발동 게임</small></button>`).join('')}</div>
  <div class="r2-mghost"></div><p class="r2-msg jua" id="r2msg"></p></section>`;
 let making=false;
 view().onclick=async e=>{if(nav(e))return;const b=e.target.closest('[data-g]');if(!b||making||view().querySelector('.r2-mg'))return;let p=null;
  // Phase 28.7-3A0: 출제 이력(hist)만 공통 저장 잠금 안에서 최신 저장에 기록. 미니게임은 잠금을 놓은 뒤 (잠금을 쥔 채 기다리지 않음)
  making=true;const t=await tx('practice',d=>{try{p=MG.makeProblem(b.dataset.g,A,{hist:d.hist})}catch(err){return {ok:false,why:'make'}}return true});making=false;
  if(t.why==='make'||!p){const el=document.getElementById('r2msg');if(el)el.textContent='문제를 만들지 못했어요';return}
  if(!view().querySelector('.r2-mghost'))return;
  const res=await BP2.MGUI.play(view().querySelector('.r2-mghost'),p,{autoStart:TEST&&root.__r2auto,fast:TEST&&!root.__r2slow});const el=document.getElementById('r2msg');if(el)el.textContent=`${D.GAMES[b.dataset.g].n}: ${res==='success'?'성공!':res==='timeout'?'시간 초과':'실패'}`}}

function enter(){if(gate(enter))return;load();if(BROKEN){go(brokenScreen);return}go(G.cls?kingdom:classPick)}   // 진행 중인 전투는 화면 위 '전투 이어하기'로 안내 (사냥 화면은 바로 이어하기로)
/* Phase 27.7 손상 안내: 본 저장과 백업이 모두 깨졌을 때. 자동으로 지우거나 새로 만들지 않는다 (원본 그대로 보존) */
function brokenScreen(){view().innerHTML=`<section class="r2">${testBanner()}<div class="r2-top"><button class="go alt r2-back" data-nav="hub">← ${mainOn()?'메인':'학습 왕국'}</button><b class="jua">저장 데이터 확인</b><span></span></div>
  <div class="r2-defeat r2-broken" role="alert"><p class="jua">두뇌 RPG 저장 데이터를 읽을 수 없어요</p>
  <p>${BROKEN&&BROKEN.why==='version'?'새 버전 앱에서 만든 저장이에요. 이 화면은 예전 버전이라 읽지 않았어요. 앱을 새로 고쳐 최신 버전으로 열어 주세요.':BROKEN&&BROKEN.backupWhy==='preserve'?'캐릭터 저장이 손상됐고, 저장 공간이 부족해 손상된 원본을 따로 보관하지 못했어요. 원본을 덮지 않으려고 백업으로 되살리지 않았어요. 저장 공간을 비운 뒤 다시 읽기를 눌러 주세요.':'캐릭터 저장과 백업이 모두 손상됐어요.'} 데이터를 지우거나 새로 만들지 않고 그대로 두었어요.</p>
  <p class="r2-note">이유: ${esc(BROKEN&&BROKEN.why||'?')} / 백업: ${esc(BROKEN&&BROKEN.backupWhy||'?')}</p>
  <button class="go" id="r2reload">🔄 다시 읽기</button></div></section>`;
 if(TEST)root.__r2broken=BROKEN;
 view().onclick=e=>{if(e.target.closest('#r2reload')){load();if(!BROKEN)go(enter);else say('아직 읽을 수 없어요');return}
  const b=e.target.closest('[data-nav="hub"]');if(b){if(mainOn()){say('저장 데이터를 확인해야 해요');return}go(()=>{try{root.LEARN.hub()}catch(err){X().view.innerHTML=''}})}}}
if(TEST)root.__r2battleLock=battleLock;
BP2.UI={battleResume,brokenScreen,enter,main,mainOn,MAIN,mg2Mode,huntMenu,kingdom,classPick,skillPick,worldMap,forest,startHunt,basicHunt,exploreHunt,practice,battle,data:()=>load()};
})(window);
