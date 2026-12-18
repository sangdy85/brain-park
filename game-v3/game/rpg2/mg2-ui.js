/* 두뇌 RPG (Phase 27.5-1) · 신규 미니게임 공통 화면 (C안)
   - PC: 전투 화면 위에 큰 미니게임 창. 위쪽 줄에 캐릭터 HP·MP·몬스터 상태·사용 스킬을 계속 보여 준다.
   - 휴대폰(좁은 화면): 화면 전체를 쓰고, 맨 위에 간결한 전투 상태 한 줄, 나머지는 게임 영역.
     게임 영역만 스크롤/드래그를 받고 뒤쪽 페이지는 스크롤되지 않는다 (이중 스크롤 방지).
   - 항상: 게임 이름·간단한 방법·도움말·도전 포기. 필요할 때만: 남은 시간·생명·기회·점수/목표·라운드·제출 버튼.
     제한 없는 게임은 카운트다운을 그리지 않고, 자동 제출 게임은 제출 버튼이 없다.
   - 규칙·시간·결과는 rpg2/mg2-core.js 세션이 정한다. 결과는 한 번만 돌려준다.
   BP2.MG2UI.play(host, {id, cfg, rules, problem, skill, status, view, fast, autoStart}) → Promise<{result, battle, summary}>
     view(ctx): 게임별 화면. ctx = {area, S, scope, cfg, problem, hud, setSubmit(enabled), onSubmit(fn), fast}
   Phase 27.7 전투 복구:
     o.onCheckpoint(snap): 진행 상태 저장 (시작·단계·입력 직후·주기(o.checkpointMs, 기본 500ms)·숨김·pagehide). snap = {v, id, age, tier, sig, session, view, timers, why, at}
     o.onResult(res, summary): 결과가 정해지는 순간 바로 (연출 전에) 한 번 — 호출한 쪽이 결과를 먼저 저장한다
     o.restore: 저장한 snap. 안내 화면 없이 같은 문제·진행·남은 시간으로 다시 열고, '이어서 하기'를 누르기 전까지 멈춰 있다 (시간·물리·입력 정지)
     게임 화면은 ctx.track(fn) 으로 자기 진행 상태를, ctx.restore 로 저장된 상태를 받는다. 예약 동작은 ctx.after(kind, ms, fn) — 남은 시간째 저장·복구 */
(function(root){
'use strict';
const BP2=root.BP2,M=BP2.MG2;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(v,m)=>m?Math.max(0,Math.min(100,v/m*100)):0;
/* 2026-12-15 기본 효과음: 호출한 쪽이 sfx 를 주지 않으면 짧은 합성음(WebAudio). 색상 순서 점등음 noteK 는 지시서 음높이 262·330·392·523·659·784Hz.
   소리를 낼 수 없는 환경(자동 검사 등)에서는 조용히 넘어간다 */
let AC=null;const ac=()=>{try{if(!AC){const C=root.AudioContext||root.webkitAudioContext;if(!C)return null;AC=new C()}if(AC.state==='suspended')AC.resume();return AC}catch(e){return null}};
const NOTE_HZ=[262,330,392,523,659,784];
function tone(hz,ms,type,vol,glide){const a=ac();if(!a)return;const t=a.currentTime,o=a.createOscillator(),g=a.createGain();o.type=type||'sine';o.frequency.setValueAtTime(hz,t);if(glide)o.frequency.exponentialRampToValueAtTime(glide,t+ms/1000);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol||0.18,t+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t+ms/1000);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+ms/1000+0.02)}
function defaultSfx(k){if(root.__R2TEST&&!root.__r2sound)return;if(typeof k!=='string')return;
 if(/^note\d$/.test(k)){const cs=root.BP2&&root.BP2.MG2M&&root.BP2.MG2M.CS_COLORS;const i=+k.slice(4);const hz=(cs&&cs[i]&&cs[i].hz)||NOTE_HZ[i]||440;tone(hz,420,'triangle',0.22);return}
 ({ok:()=>{tone(660,110,'triangle');setTimeout(()=>tone(990,160,'triangle'),90)},bad:()=>tone(220,220,'square',0.08,150),tap:()=>tone(520,50,'sine',0.08),flip:()=>tone(760,45,'sine',0.07),
  boom:()=>tone(140,260,'sawtooth',0.12,60),combo:()=>{tone(660,90,'triangle');setTimeout(()=>tone(880,90,'triangle'),70);setTimeout(()=>tone(1180,160,'triangle'),140)}}[k]||(()=>{}))()}

function statusHtml(st,skill){if(!st)return '';const P=st.player||{};
 const mp=P.maxMp!=null?`<span class="m2-sv"><b>MP</b><i class="m2-bar mp"><i style="width:${pct(P.mp,P.maxMp)}%"></i></i><small>${P.mp}/${P.maxMp}</small></span>`:'';
 return `<div class="m2-bstat" aria-label="전투 상태"><span class="m2-sv"><b>HP</b><i class="m2-bar hp"><i style="width:${pct(P.hp,P.maxHp)}%"></i></i><small>${P.hp}/${P.maxHp}</small></span>${mp}
  <span class="m2-mons">${(st.mons||[]).map(m=>`<span class="m2-mon${m.dead?' dead':''}${m.target?' tgt':''}" title="${esc(m.n)}"><small>Lv${m.lv} ${esc(m.n)}</small><i class="m2-bar mon"><i style="width:${pct(m.hp,m.maxHp)}%"></i></i></span>`).join('')}</span>
  ${skill?`<span class="m2-skill">${esc(skill.cat?(M.TIER_N[skill.cat]||'')+' · ':'')}${esc(skill.n||'')}</span>`:''}</div>`}

function play(host,o){return new Promise(resolve=>{
 const g=M.get(o.id),cf=o.cfg||M.config(o.id,o.age||6,o.tier||'sub'),R=o.rules||{};o=Object.assign({impl:M.implOf(o.id)||{}},o);
 // 자원 두 묶음: scope(화면 틀·결과 표시, 창을 닫을 때 정리) / game(게임 입력·타이머·애니메이션, 결과가 정해지는 순간 정리)
 const scope=M.createScope(),game=M.createScope();let resolved=false,left=false,settled=false;
 const settle=v=>{if(settled)return;settled=true;resolve(v)};
 const doc=document.documentElement,prevOverflow=doc.style.overflow,sx=root.scrollX||0,sy=root.scrollY||0;doc.style.overflow='hidden';
 scope.add(()=>{doc.style.overflow=prevOverflow;try{if((root.scrollX||0)!==sx||(root.scrollY||0)!==sy)root.scrollTo(sx,sy)}catch(e){}});
 // 포커스 복원은 inert 해제 뒤에 해야 한다 (inert 안의 요소에는 포커스가 가지 않음). scope 는 등록의 역순으로 정리하므로 포커스 복원을 먼저 등록한다
 const prevFocus=document.activeElement;scope.add(()=>{try{if(prevFocus&&prevFocus.focus&&document.contains(prevFocus)&&!prevFocus.closest('[inert]'))prevFocus.focus({preventScroll:true});if(root.__R2TEST&&root.__m2)root.__m2.focusBack={el:prevFocus&&(prevFocus.id||prevFocus.className||prevFocus.tagName),ok:document.activeElement===prevFocus}}catch(e){}});
 // 뒤쪽 전투 화면 조작 막기 (inert): 닫을 때 원래대로
 (o.inert||[]).filter(Boolean).forEach(el=>{const had=el.hasAttribute('inert');el.setAttribute('inert','');scope.add(()=>{if(!had)el.removeAttribute('inert')})});
 const GN=(M.nameOf&&M.nameOf(o.id))||g.n;   /* v2.0 표시 이름 (시험 화면) */
const wrap=document.createElement('div');wrap.className='m2';wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-label',GN);
 const how=o.how||(o.impl&&o.impl.how)||'게임 방법을 준비하고 있어요.',help=o.help||(o.impl&&o.impl.help)||how;
 wrap.innerHTML=`<div class="m2-box">
  <div class="m2-top">${statusHtml(o.status&&o.status(),o.skill)}</div>
  <div class="m2-head"><b class="jua m2-name">${esc(GN)}</b><span class="m2-how">${esc(how)}</span>
   <span class="m2-btns"><button class="m2-hbtn" data-a="help" aria-expanded="false">❔ 도움말</button><button class="m2-hbtn quit" data-a="quit">🏳️ 포기</button></span></div>
  <div class="m2-hud" aria-live="off"></div>
  <div class="m2-area"></div>
  ${R.submit==='button'?'<div class="m2-foot"><button class="go m2-submit" data-a="submit" disabled>제출</button></div>':''}
  <div class="m2-help" hidden><b class="jua">도움말</b><p>${esc(help)}</p><button class="go alt" data-a="help">닫기</button></div>
  <div class="m2-pause" hidden role="status"><b class="jua">잠깐 멈췄어요</b><p>다시 돌아오면 같은 문제를 남은 시간 그대로 이어서 해요.</p><button class="go m2-resume" data-a="resume" hidden>▶ 이어서 하기</button></div>
  <div class="m2-wait" hidden role="alertdialog"><b class="jua">아쉬워요!</b><p class="m2-wait-t"></p><button class="go m2-retry" data-a="retry">🔁 다시 도전하기</button></div>
  <div class="m2-final" hidden role="alertdialog"><b class="jua m2-final-h"></b><p class="m2-final-t"></p><button class="go m2-ok" data-a="final">확인</button></div></div>`;
 host.appendChild(wrap);scope.add(()=>wrap.remove());
 const $=s=>wrap.querySelector(s),area=$('.m2-area'),hudEl=$('.m2-hud');
 let submitFn=null;
 const RS=o.restore&&o.restore.session&&o.restore.session.phase!=='intro'?o.restore:null;   // Phase 27.7: 기억·풀이 단계 복구 (안내 단계면 처음 안내부터 — 같은 문제)
 const MR=o.manualRetry!=null?!!o.manualRetry:!!(root.BP2&&root.BP2.MG2_MANUAL_RETRY);   /* v2.0 수동 재도전 (시험 화면에서 켬) */
 const S=M.createSession(o.id,cf,{now:o.now,manualRetry:MR,rules:R,onResult:res=>end(res),timeScale:o.timeScale,restore:RS?RS.session:null,onPhase:ph=>{if(ph==='done')return;hud();helpSync();waitSync(ph);if(ctx.onPhase)try{ctx.onPhase(ph,S.stage)}catch(e){if(typeof console!=='undefined')console.warn(e)}if(begun)cp('phase')}});
 if(root.__R2TEST){root.__m2={S,scope,game,wrap,problem:o.problem||null,ui:{refresh:()=>hud()}};if(typeof root.__m2initHook==='function')try{root.__m2initHook(S)}catch(e){}}   // 테스트: 세션 생성 직후 (화면 준비 지연 재현)
 /* HUD: 게임이 쓰는 것만 */
 function hud(){const parts=[];
  if(S.phase==='memorize')parts.push(`<span class="m2-time mem" data-k="mem"><i style="width:${pct(S.left(),S.memMs)}%"></i><small>${esc(R.memLabel||'외우기')} ${Math.ceil(S.left()/1000)}초</small></span>`);
  else if(S.phase==='play'&&S.deadline!=null){const lim=S.limitMs();parts.push(`<span class="m2-time${S.left()<=3000?' low':''}" data-k="time"><i style="width:${pct(S.left(),lim)}%"></i><small>${Math.ceil(S.left()/1000)}초</small></span>`)}
  /* 기회 종류를 따로 보여 준다: 전체 도전(❤️)·제출/발사 기회·오답 기회·문제별 기회·되돌리기 */
  if(S.lives!=null)parts.push(`<span class="m2-chip" data-k="lives" aria-label="남은 ${esc(R.livesLabel||'도전')} ${S.lives}"><small>${esc(R.livesLabel||'도전')}</small> ${'❤️'.repeat(S.lives)}${'🤍'.repeat(Math.max(0,(R.lives||0)-S.lives))}</span>`);
  if(S.attempts!=null)parts.push(`<span class="m2-chip" data-k="attempts">${esc(R.attemptsLabel||'기회')} ${S.attempts}</span>`);
  if(S.wrongLeft!=null)parts.push(`<span class="m2-chip" data-k="wrong">오답 기회 ${S.wrongLeft}</span>`);
  if(S.itemLeft!=null)parts.push(`<span class="m2-chip" data-k="item">이 문제 기회 ${S.itemLeft}</span>`);
  if(S.undoLeft!=null)parts.push(`<span class="m2-chip" data-k="undo">되돌리기 ${S.undoLeft}</span>`);
  if(S.goal!=null)parts.push(`<span class="m2-chip" data-k="score">${esc(R.scoreLabel||'점수')} ${S.score} / ${S.goal}</span>`);else if(R.showScore)parts.push(`<span class="m2-chip" data-k="score">점수 ${S.score}</span>`);
  if(S.rounds>1)parts.push(`<span class="m2-chip" data-k="round">라운드 ${S.round} / ${S.rounds}</span>`);
  hudEl.innerHTML=parts.join('');hudEl.hidden=!parts.length}
 const ctx={area,S,scope:game,cfg:cf,problem:o.problem||null,hud,fast:!!o.fast,sfx:k=>{try{if(o.sfx)o.sfx(k);else if(o.sfx!==false)defaultSfx(k)}catch(e){}},rules:R,
  setSubmit:on=>{const b=$('.m2-submit');if(b)b.disabled=!on},onSubmit:fn=>{submitFn=fn},
  pauseHooks:[],   // Phase 27.6: 게임 화면이 일시정지·재개를 따로 받을 때 (물리 실행기 등) fn(paused)
  restore:RS?RS.view||null:null,track:fn=>{tracker=fn},checkpoint:why=>cp(why||'view'),   // 입력이 아닌 중요한 변화(점등 등)도 바로 저장
  /* 예약 동작: 종류(kind)별 하나. 저장할 때 남은 시간을 함께 남기고, 복구하면 restoreLeft(kind) 로 남은 시간을 받아 다시 건다 */
  after:(kind,ms,fn,sc)=>{const r=(sc||game).timeout(()=>{if(pend.get(kind)===r)pend.delete(kind);fn()},ms);if(r)pend.set(kind,r);return r},
  restoreLeft:kind=>{const t=RS&&RS.timers&&RS.timers.find(x=>x.kind===kind);return t?t.left:null}};
 let tracker=null,begun=false,gated=false;const pend=new Map();
 /* Phase 27.7 저장 스냅숏: 세션 값 + 게임 화면 진행 + 예약 동작 남은 시간. 문제 자체는 호출한 쪽이 처음 한 번 저장한다 (sig 로 같은 문제인지 확인) */
 function snapshot(why){let view=null;try{view=tracker?tracker():null}catch(e){view=null}
  const timers=[];pend.forEach((r,kind)=>{const l=r&&r.left?r.left():null;if(l!=null)timers.push({kind,left:Math.round(l)})});
  return {v:1,id:o.id,age:cf.age,tier:cf.tier,sig:o.problem&&o.problem.sig!=null?o.problem.sig:null,session:S.snapshot(),view,timers,why,at:Date.now()}}
 let cpCount=0,cpMs=0,cpMax=0;
 function cp(why){if(!o.onCheckpoint||resolved||!begun)return;const t0=root.performance?performance.now():Date.now();try{o.onCheckpoint(snapshot(why))}catch(e){if(typeof console!=='undefined')console.warn(e)}
  const d=(root.performance?performance.now():Date.now())-t0;cpCount++;cpMs+=d;cpMax=Math.max(cpMax,d);if(root.__R2TEST&&root.__m2){root.__m2.cp={count:cpCount,ms:+cpMs.toFixed(3),max:+cpMax.toFixed(3),why};if(typeof root.__m2cpHook==='function')try{root.__m2cpHook(root.__m2.cp)}catch(e){}}}   // 테스트: 체크포인트 저장 직후 (강제 종료 시점 맞추기)
 /* Phase 27.6 도움말 (사용자 확정 B안): 시작 전·풀이 중 열람 가능, 기억 단계에서는 버튼을 끄고 열려 있던 도움말도 닫는다.
    풀이 중 도움말을 열어도 시간은 계속 흐른다 (도움말은 시간·문제·생명·점수를 건드리지 않음) */
 let helpPaused=false;
 /* v2.0 (PHASE 11.3, 시험 화면 v2 에서만 — 운영 화면은 기존 B안 그대로): 풀이 중 도움말 = 일시정지 (시간·물리·입력 정지, 문제는 가림 — 도움말로 문제를 더 오래 보거나 반응 게임을 쉬게 만들 수 없음) */
 function setHelp(open){const h=$('.m2-help');h.hidden=!open;$('.m2-hbtn[data-a="help"]').setAttribute('aria-expanded',String(open));
  if(open&&MR&&S.phase==='play'&&!S.paused&&S.pause('help')){helpPaused=true;game.pause();wrap.classList.add('paused','helping');ctx.pauseHooks.forEach(f=>{try{f(true)}catch(e){}});hud();cp('help')}
  else if(!open&&helpPaused){helpPaused=false;wrap.classList.remove('paused','helping');game.resume();S.resume('help');ctx.pauseHooks.forEach(f=>{try{f(false)}catch(e){}});hud()}}
 /* v2.0 (PHASE 11.4): 기회를 잃으면 안내 → 플레이어가 '다시 도전하기' → (기억 게임은 다시 외우기 단계가 준비) → 재도전. 대기 중 시간·몬스터 공격 없음 */
 function waitSync(ph){const w=$('.m2-wait');if(!w)return;const on=ph==='wait'&&!gated;w.hidden=!on;wrap.classList.toggle('waiting',ph==='wait');
  if(on){const why=S.waitWhy,lbl=esc(R.livesLabel||'도전');$('.m2-wait-t').innerHTML=(why==='item'?`이 문제 남은 기회 <b>${S.itemLeft}</b>번.`:`남은 ${lbl} ${S.lives!=null?'❤️'.repeat(S.lives):''} <b>${S.lives!=null?S.lives:''}</b>번.`)+` 준비되면 눌러요.${S.waitNext==='mem'?' (다시 외우는 시간이 있어요)':''}`;$('.m2-retry').disabled=false;try{$('.m2-retry').focus({preventScroll:true})}catch(e){}cp('wait')}}
 function retryGo(){const b=$('.m2-retry');if(b)b.disabled=true;if(!S.retryGo())return;$('.m2-wait').hidden=true;wrap.classList.remove('waiting');if(ctx.onRetry)try{ctx.onRetry()}catch(e){}hud();cp('retry')}
 function helpSync(){const b=$('.m2-hbtn[data-a="help"]');if(!b)return;const lock=S.phase==='memorize';b.disabled=lock;b.setAttribute('aria-disabled',String(lock));b.title=lock?'외우는 동안에는 도움말을 볼 수 없어요':'';if(lock&&!$('.m2-help').hidden)setHelp(false)}
 /* Phase 27.6 앱 전환 일시정지 (사용자 확정 B안): 화면이 숨겨지면(visibilitychange) 기억·풀이를 멈추고 문제를 가린다.
    다시 보이는 순간 가림을 걷고 같은 순간에 시간을 다시 흐르게 한다. 입력창 포커스 이동(blur)은 앱 전환으로 보지 않는다 */
 function pauseAll(why){if(resolved||!S.pause(why||'hidden'))return false;game.pause();wrap.classList.add('paused');$('.m2-pause').hidden=false;ctx.pauseHooks.forEach(f=>{try{f(true)}catch(e){}});hud();cp(why||'hidden');return true}
 function resumeAll(){if(resolved||!S.paused||gated||helpPaused)return false;$('.m2-resume').hidden=true;$('.m2-pause').hidden=true;wrap.classList.remove('paused');game.resume();S.resume('hidden');ctx.pauseHooks.forEach(f=>{try{f(false)}catch(e){}});hud();return true}
 scope.on(document,'visibilitychange',()=>{if(document.hidden)pauseAll();else resumeAll()});
 // Phase 27.7: 페이지를 떠나는 순간(pagehide)에도 한 번 저장 (운영체제가 강제 종료 직전 저장을 보장하지는 않는다)
 scope.on(root,'pagehide',()=>{if(!S.paused)pauseAll('pagehide');else cp('pagehide')});
 // 입력 직후 저장: 게임 화면의 처리(같은 이벤트)가 끝난 뒤 한 번
 let cpQ=0;const cpSoon=()=>{if(cpQ||resolved)return;cpQ=setTimeout(()=>{cpQ=0;if(!S.paused)cp('input')},0)};scope.add(()=>{if(cpQ)clearTimeout(cpQ)});
 ['pointerup','click','keydown'].forEach(ev=>scope.on(wrap,ev,cpSoon));scope.on(document,'keydown',cpSoon);
 // 멈춘 동안 게임 입력 차단 (키·포인터·터치를 맨 앞 단계에서 막는다 — 게임 화면이 상태를 바꾸지 못하게)
 const block=e=>{if(S.paused&&!resolved){if(e.target&&e.target.closest&&e.target.closest('[data-a="resume"]')&&gated)return;if(helpPaused&&e.target&&e.target.closest&&e.target.closest('[data-a="help"],.m2-help'))return;e.stopImmediatePropagation();if(e.cancelable)e.preventDefault()}};
 ['keydown','keyup','pointerdown','pointermove','pointerup','mousedown','click','touchstart','touchmove','wheel'].forEach(ev=>scope.on(root,ev,block,{capture:true,passive:false}));
 if(root.__R2TEST){root.__m2.pause={pauseAll,resumeAll};root.__m2.snapshot=()=>snapshot('test');root.__m2.gate={get on(){return gated},go:()=>goOn()}}
 /* 복구 문: 저장된 진행으로 화면을 다 그린 뒤에도 '이어서 하기'를 누르기 전에는 시간·물리·입력이 멈춰 있다 */
 function goOn(){if(!gated||resolved)return false;gated=false;if(S.phase==='wait'){$('.m2-resume').hidden=true;$('.m2-pause').hidden=true;wrap.classList.remove('paused');game.resume();ctx.pauseHooks.forEach(f=>{try{f(false)}catch(e){}});waitSync('wait');return true}if(document.hidden)return false;return resumeAll()}
 /* 안내: 시작 전에는 풀이 시간이 흐르지 않는다 */
 /* v2.0 (PHASE 11.3): 프로필별 첫 실행 자세한 설명. 확인하고 '시작!'을 눌러야 시작 (설명 중 시간·몬스터 공격 없음). 두 번째부터는 짧은 안내만 */
 const FR=o.firstRun&&!o.firstRun.seen?o.firstRun:null;
 function detail(){const lim=cf.timeSec==null?'시간 제한 없어요':`${cf.timeSec}초 안에 풀어요${cf.bonusSec?` (맞히면 +${cf.bonusSec}초)`:''}`;
  const chance=[R.lives!=null?`${R.livesLabel||'전체 도전'} ${R.lives}번 (놓치면 하나씩 줄고, 남아 있으면 '다시 도전하기'로 처음부터)`:null,R.attempts!=null?`${R.attemptsLabel||'제출'} ${R.attempts}번`:null,
   R.wrongBudget!=null?`오답 기회 ${R.wrongBudget}번`:null,R.itemAttempts!=null?`문제마다 기회 ${R.itemAttempts}번`:null,R.undo?`되돌리기 ${R.undo}번`:null].filter(Boolean).join(' · ')||'틀려도 기회가 줄지 않아요';
  const goal=R.goal!=null?`${esc(R.scoreLabel||'목표')} ${R.goal}개를 맞히면 성공`:R.rounds>1?`${R.rounds}라운드를 모두 끝내면 성공`:'문제를 맞히면 성공';
  const fail=[R.lives!=null||R.attempts!=null||R.wrongBudget!=null||R.itemAttempts!=null?'기회를 다 쓰면':null,cf.timeSec!=null?'시간이 다 되면':null,'포기하면'].filter(Boolean).join(', ')+' 실패';
  const mem=R.memIntro||(typeof R.memorizeMs==='number'&&R.memorizeMs?`먼저 ${R.memorizeMs/1000}초 동안 외워요`:'');
  const TN={sub:'보조',main:'주',power:'강화',ult:'필살기'};
  return `<div class="m2-intro m2-first"><p class="m2-lead"><b>처음 하는 게임이에요!</b></p><ul class="m2-rules">
   <li>🎯 <b>목적</b>: ${esc(how)}</li><li>👆 <b>조작</b>: ${esc(help)}</li><li>✅ <b>성공</b>: ${goal}</li><li>❌ <b>실패</b>: ${esc(fail)}</li>
   <li>❤️ <b>기회</b>: ${esc(chance)}</li><li>⏱️ <b>시간</b>: ${esc(lim)}${mem?' · '+esc(mem):''}</li><li>📏 <b>지금 규칙</b>: ${cf.age>=10?'10세 이상':cf.age+'세'} · ${esc(TN[cf.tier]||cf.tier||'')} 스킬 난이도</li></ul>
   <p class="m2-lim">❔ 도움말 버튼으로 언제든 다시 볼 수 있어요 (보는 동안 게임이 멈춰요).</p><button class="go m2-start" data-a="start">알겠어요, 시작!</button></div>`}
 function intro(){if(FR){area.innerHTML=detail();hud();return}const lim=cf.timeSec==null?'풀이 시간 제한 없음':`풀이 시간 ${cf.timeSec}초${cf.bonusSec?` · 맞히면 +${cf.bonusSec}초`:''}`;
  const mem=R.memIntro||(typeof R.memorizeMs==='number'&&R.memorizeMs?`외우기 ${R.memorizeMs/1000}초`:'');
  area.innerHTML=`<div class="m2-intro"><p class="m2-lead">${esc(how)}</p><p class="m2-lim">${mem?esc(mem)+' · ':''}${esc(lim)}</p><button class="go m2-start" data-a="start">시작!</button></div>`;hud()}
 function begin(){if(!RS&&!S.start())return;if(FR&&FR.mark)try{FR.mark()}catch(e){}hud();area.innerHTML='';
  if(RS){// 복구: 그리기 전에 멈춘다 → 화면이 준비되기 전 시간·물리가 흐르지 않는다
   if(!S.paused)S.pause('restore');gated=true;/* 세션은 복구로 만들어질 때 이미 멈춰 있다 (28.7-2 보완) — 중복 호출 없이 문만 건다 */game.pause();wrap.classList.add('paused','restored');$('.m2-pause').hidden=false;$('.m2-pause b').textContent='진행 중이던 미니게임이에요';
   $('.m2-pause p').textContent='같은 문제를 진행·남은 시간·생명·기회 그대로 이어서 해요.';$('.m2-resume').hidden=false}
  try{(o.view||(o.impl&&o.impl.view)||noView)(ctx)}catch(e){if(typeof console!=='undefined')console.warn(e);S.fail('view')}
  if(RS)ctx.pauseHooks.forEach(f=>{try{f(true)}catch(e){}});
  game.interval(()=>{S.tick();if(S.phase!=='done')hud()},100);
  game.interval(()=>{if(!S.paused)cp('tick')},o.checkpointMs||500);
  begun=true;helpSync();hud();cp(RS?'restored':'start');if(RS){try{$('.m2-resume').focus({preventScroll:true})}catch(e){}}else if(document.hidden)pauseAll()}
 function noView(c){c.area.innerHTML='<p class="m2-lead">이 게임 화면은 아직 준비 중이에요.</p>'}
 let quitArm=0;
 scope.on(wrap,'click',e=>{const b=e.target.closest('[data-a]');if(b&&b.dataset.a==='final'){if(finalGo)finalGo();return}if(!b||resolved)return;const a=b.dataset.a;
  if(a==='start')begin();
  else if(a==='resume')goOn();
  else if(a==='retry')retryGo();
  else if(a==='help'){const open=$('.m2-help').hidden;if(open&&(S.phase==='memorize'||S.paused))return;setHelp(open)}
  else if(a==='quit'){// 실수 방지: 두 번 눌러야 포기
   if(quitArm&&Date.now()-quitArm<3000){S.giveUp();return}quitArm=Date.now();b.textContent='한 번 더 누르면 포기';scope.timeout(()=>{if(!resolved){quitArm=0;b.textContent='🏳️ 포기'}},3000)}
  else if(a==='submit'&&submitFn&&S.phase==='play'){b.disabled=true;submitFn()}});
 // 미니게임 중에는 방향키가 페이지를 스크롤하지 않게. Space·Enter 는 버튼에서 그대로 동작 (버튼이 아닌 곳의 Space 만 스크롤 막기)
 scope.on(document,'keydown',e=>{if(resolved)return;const tag=(e.target&&e.target.tagName)||'';if(/^(INPUT|TEXTAREA|SELECT)$/.test(tag))return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();else if(e.key===' '&&tag!=='BUTTON')e.preventDefault()});
 function end(res){if(resolved)return;resolved=true;game.dispose();/* 결과가 정해지는 순간 게임 입력·타이머·애니메이션 정지 */const t={success:['성공!','#16a463'],fail:['아쉬워요','#e5484d'],timeout:['시간이 다 됐어요','#e5484d'],giveup:['도전을 포기했어요','#7a6f8f']}[res];
  const d=document.createElement('div');d.className='m2-res';d.style.setProperty('--c',t[1]);d.innerHTML=`<b class="jua">${t[0]}</b>`;$('.m2-box').appendChild(d);
  // 게임 화면의 입력·타이머를 먼저 멈추고, 결과를 보여 준 뒤 닫는다
  const sum=S.summary();
  // Phase 27.7: 결과는 연출을 기다리지 않고 바로 알린다 (호출한 쪽이 즉시 저장 → 연출 중 강제 종료돼도 결과를 다시 계산하지 않음)
  if(o.onResult)try{o.onResult(res,sum)}catch(e){if(typeof console!=='undefined')console.warn(e)}
  if(ctx.onEnd)try{ctx.onEnd(res)}catch(e){}
  wrap.classList.add('ended');
  const close=()=>{if(left)return;scope.dispose();settle({result:res,battle:M.toBattle(res),summary:sum})};
  /* v2.0 (PHASE 11.4): 수동 재도전 모드의 마지막 실패는 안내를 보고 '확인'을 눌러 전투로 (시험 자동 검사·빠른 모드는 바로) */
  if(MR&&res!=='success'&&!o.fast){const f=$('.m2-final');$('.m2-wait').hidden=true;$('.m2-final-h').textContent=t[0];$('.m2-final-t').textContent=res==='giveup'?'전투로 돌아가요.':'기회를 모두 썼어요. 전투로 돌아가요.';
   setTimeout(()=>{if(left)return;d.remove();f.hidden=false;try{$('.m2-ok').focus({preventScroll:true})}catch(e){}},700);let once=false;finalGo=()=>{if(once)return;once=true;close()};return}
  setTimeout(close,o.fast?60:1000)}
 let finalGo=null;
 // Phase 27.5-6: 미니게임 도중 화면을 떠나면(휴식 안내 등 go) 게임·화면 자원을 모두 정리하고 결과를 돌려주지 않는다.
 // (페이지 스크롤 잠금 해제·inert 해제 포함. 결과를 돌려주면 떠난 전투가 새 화면을 건드리므로 돌려주지 않는다)
 // Phase 27.5-7: 약속(Promise)이 끝나지 않은 채 남지 않도록 '취소' 결과로 한 번 끝낸다 (cancelled:true, battle:null). 전투는 이 결과를 실패·MP·보상으로 처리하지 않는다.
 // 정상 종료(end)와 취소 중 먼저 일어난 하나만 결과를 돌려준다 (settled)
 if(root.BP&&root.BP.onLeave)root.BP.onLeave(()=>{if(left)return;left=true;resolved=true;try{game.dispose()}catch(e){}try{scope.dispose()}catch(e){}if(root.__R2TEST&&root.__m2&&root.__m2.S===S)root.__m2.left=true;
  settle({result:'cancel',battle:null,summary:null,cancelled:true})});
 if(RS)begin();else{intro();
 if(o.autoStart)begin();else{const b=$('.m2-start');try{b&&b.focus({preventScroll:true})}catch(e){}}}
})}
BP2.MG2UI={play,statusHtml};
})(window);
