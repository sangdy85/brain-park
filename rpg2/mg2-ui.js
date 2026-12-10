/* 두뇌 RPG (Phase 27.5-1) · 신규 미니게임 공통 화면 (C안)
   - PC: 전투 화면 위에 큰 미니게임 창. 위쪽 줄에 캐릭터 HP·MP·몬스터 상태·사용 스킬을 계속 보여 준다.
   - 휴대폰(좁은 화면): 화면 전체를 쓰고, 맨 위에 간결한 전투 상태 한 줄, 나머지는 게임 영역.
     게임 영역만 스크롤/드래그를 받고 뒤쪽 페이지는 스크롤되지 않는다 (이중 스크롤 방지).
   - 항상: 게임 이름·간단한 방법·도움말·도전 포기. 필요할 때만: 남은 시간·생명·기회·점수/목표·라운드·제출 버튼.
     제한 없는 게임은 카운트다운을 그리지 않고, 자동 제출 게임은 제출 버튼이 없다.
   - 규칙·시간·결과는 rpg2/mg2-core.js 세션이 정한다. 결과는 한 번만 돌려준다.
   BP2.MG2UI.play(host, {id, cfg, rules, problem, skill, status, view, fast, autoStart}) → Promise<{result, battle, summary}>
     view(ctx): 게임별 화면. ctx = {area, S, scope, cfg, problem, hud, setSubmit(enabled), onSubmit(fn), fast} */
(function(root){
'use strict';
const BP2=root.BP2,M=BP2.MG2;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(v,m)=>m?Math.max(0,Math.min(100,v/m*100)):0;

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
 const wrap=document.createElement('div');wrap.className='m2';wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-label',g.n);
 const how=o.how||(o.impl&&o.impl.how)||'게임 방법을 준비하고 있어요.',help=o.help||(o.impl&&o.impl.help)||how;
 wrap.innerHTML=`<div class="m2-box">
  <div class="m2-top">${statusHtml(o.status&&o.status(),o.skill)}</div>
  <div class="m2-head"><b class="jua m2-name">${esc(g.n)}</b><span class="m2-how">${esc(how)}</span>
   <span class="m2-btns"><button class="m2-hbtn" data-a="help" aria-expanded="false">❔ 도움말</button><button class="m2-hbtn quit" data-a="quit">🏳️ 포기</button></span></div>
  <div class="m2-hud" aria-live="off"></div>
  <div class="m2-area"></div>
  ${R.submit==='button'?'<div class="m2-foot"><button class="go m2-submit" data-a="submit" disabled>제출</button></div>':''}
  <div class="m2-help" hidden><b class="jua">도움말</b><p>${esc(help)}</p><button class="go alt" data-a="help">닫기</button></div>
  <div class="m2-pause" hidden role="status"><b class="jua">잠깐 멈췄어요</b><p>다시 돌아오면 같은 문제를 남은 시간 그대로 이어서 해요.</p></div></div>`;
 host.appendChild(wrap);scope.add(()=>wrap.remove());
 const $=s=>wrap.querySelector(s),area=$('.m2-area'),hudEl=$('.m2-hud');
 let submitFn=null;
 const S=M.createSession(o.id,cf,{now:o.now,rules:R,onResult:res=>end(res),timeScale:o.timeScale,onPhase:ph=>{if(ph==='done')return;hud();helpSync();if(ctx.onPhase)try{ctx.onPhase(ph,S.stage)}catch(e){if(typeof console!=='undefined')console.warn(e)}}});
 if(root.__R2TEST)root.__m2={S,scope,game,wrap,problem:o.problem||null,ui:{refresh:()=>hud()}};
 /* HUD: 게임이 쓰는 것만 */
 function hud(){const parts=[];
  if(S.phase==='memorize')parts.push(`<span class="m2-time mem" data-k="mem"><i style="width:${pct(S.left(),S.memMs)}%"></i><small>${esc(R.memLabel||'외우기')} ${Math.ceil(S.left()/1000)}초</small></span>`);
  else if(S.phase==='play'&&S.deadline!=null){const lim=S.limitMs();parts.push(`<span class="m2-time${S.left()<=3000?' low':''}" data-k="time"><i style="width:${pct(S.left(),lim)}%"></i><small>${Math.ceil(S.left()/1000)}초</small></span>`)}
  if(S.lives!=null)parts.push(`<span class="m2-chip" data-k="lives" aria-label="남은 생명 ${S.lives}">${'❤️'.repeat(S.lives)}${'🤍'.repeat(Math.max(0,(R.lives||0)-S.lives))}</span>`);
  if(S.attempts!=null)parts.push(`<span class="m2-chip" data-k="attempts">기회 ${S.attempts}</span>`);
  if(S.goal!=null)parts.push(`<span class="m2-chip" data-k="score">${esc(R.scoreLabel||'점수')} ${S.score} / ${S.goal}</span>`);else if(R.showScore)parts.push(`<span class="m2-chip" data-k="score">점수 ${S.score}</span>`);
  if(S.rounds>1)parts.push(`<span class="m2-chip" data-k="round">라운드 ${S.round} / ${S.rounds}</span>`);
  hudEl.innerHTML=parts.join('');hudEl.hidden=!parts.length}
 const ctx={area,S,scope:game,cfg:cf,problem:o.problem||null,hud,fast:!!o.fast,sfx:k=>{try{o.sfx&&o.sfx(k)}catch(e){}},rules:R,
  setSubmit:on=>{const b=$('.m2-submit');if(b)b.disabled=!on},onSubmit:fn=>{submitFn=fn},
  pauseHooks:[]};   // Phase 27.6: 게임 화면이 일시정지·재개를 따로 받을 때 (물리 실행기 등) fn(paused)
 /* Phase 27.6 도움말 (사용자 확정 B안): 시작 전·풀이 중 열람 가능, 기억 단계에서는 버튼을 끄고 열려 있던 도움말도 닫는다.
    풀이 중 도움말을 열어도 시간은 계속 흐른다 (도움말은 시간·문제·생명·점수를 건드리지 않음) */
 function setHelp(open){const h=$('.m2-help');h.hidden=!open;$('.m2-hbtn[data-a="help"]').setAttribute('aria-expanded',String(open))}
 function helpSync(){const b=$('.m2-hbtn[data-a="help"]');if(!b)return;const lock=S.phase==='memorize';b.disabled=lock;b.setAttribute('aria-disabled',String(lock));b.title=lock?'외우는 동안에는 도움말을 볼 수 없어요':'';if(lock&&!$('.m2-help').hidden)setHelp(false)}
 /* Phase 27.6 앱 전환 일시정지 (사용자 확정 B안): 화면이 숨겨지면(visibilitychange) 기억·풀이를 멈추고 문제를 가린다.
    다시 보이는 순간 가림을 걷고 같은 순간에 시간을 다시 흐르게 한다. 입력창 포커스 이동(blur)은 앱 전환으로 보지 않는다 */
 function pauseAll(){if(resolved||!S.pause('hidden'))return false;game.pause();wrap.classList.add('paused');$('.m2-pause').hidden=false;ctx.pauseHooks.forEach(f=>{try{f(true)}catch(e){}});hud();return true}
 function resumeAll(){if(resolved||!S.paused)return false;$('.m2-pause').hidden=true;wrap.classList.remove('paused');game.resume();S.resume('hidden');ctx.pauseHooks.forEach(f=>{try{f(false)}catch(e){}});hud();return true}
 scope.on(document,'visibilitychange',()=>{if(document.hidden)pauseAll();else resumeAll()});
 // 멈춘 동안 게임 입력 차단 (키·포인터·터치를 맨 앞 단계에서 막는다 — 게임 화면이 상태를 바꾸지 못하게)
 const block=e=>{if(S.paused&&!resolved){e.stopImmediatePropagation();if(e.cancelable)e.preventDefault()}};
 ['keydown','keyup','pointerdown','pointermove','pointerup','mousedown','click','touchstart','touchmove','wheel'].forEach(ev=>scope.on(root,ev,block,{capture:true,passive:false}));
 if(root.__R2TEST)root.__m2.pause={pauseAll,resumeAll};
 /* 안내: 시작 전에는 풀이 시간이 흐르지 않는다 */
 function intro(){const lim=cf.timeSec==null?'풀이 시간 제한 없음':`풀이 시간 ${cf.timeSec}초${cf.bonusSec?` · 맞히면 +${cf.bonusSec}초`:''}`;
  const mem=R.memIntro||(typeof R.memorizeMs==='number'&&R.memorizeMs?`외우기 ${R.memorizeMs/1000}초`:'');
  area.innerHTML=`<div class="m2-intro"><p class="m2-lead">${esc(how)}</p><p class="m2-lim">${mem?esc(mem)+' · ':''}${esc(lim)}</p><button class="go m2-start" data-a="start">시작!</button></div>`;hud()}
 function begin(){if(!S.start())return;hud();area.innerHTML='';try{(o.view||(o.impl&&o.impl.view)||noView)(ctx)}catch(e){if(typeof console!=='undefined')console.warn(e);S.fail('view')}
  game.interval(()=>{S.tick();if(S.phase!=='done')hud()},100);helpSync();if(document.hidden)pauseAll()}
 function noView(c){c.area.innerHTML='<p class="m2-lead">이 게임 화면은 아직 준비 중이에요.</p>'}
 let quitArm=0;
 scope.on(wrap,'click',e=>{const b=e.target.closest('[data-a]');if(!b||resolved)return;const a=b.dataset.a;
  if(a==='start')begin();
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
  const sum=S.summary();if(ctx.onEnd)try{ctx.onEnd(res)}catch(e){}
  wrap.classList.add('ended');
  setTimeout(()=>{if(left)return;scope.dispose();settle({result:res,battle:M.toBattle(res),summary:sum})},o.fast?60:1000)}
 // Phase 27.5-6: 미니게임 도중 화면을 떠나면(휴식 안내 등 go) 게임·화면 자원을 모두 정리하고 결과를 돌려주지 않는다.
 // (페이지 스크롤 잠금 해제·inert 해제 포함. 결과를 돌려주면 떠난 전투가 새 화면을 건드리므로 돌려주지 않는다)
 // Phase 27.5-7: 약속(Promise)이 끝나지 않은 채 남지 않도록 '취소' 결과로 한 번 끝낸다 (cancelled:true, battle:null). 전투는 이 결과를 실패·MP·보상으로 처리하지 않는다.
 // 정상 종료(end)와 취소 중 먼저 일어난 하나만 결과를 돌려준다 (settled)
 if(root.BP&&root.BP.onLeave)root.BP.onLeave(()=>{if(left)return;left=true;resolved=true;try{game.dispose()}catch(e){}try{scope.dispose()}catch(e){}if(root.__R2TEST&&root.__m2&&root.__m2.S===S)root.__m2.left=true;
  settle({result:'cancel',battle:null,summary:null,cancelled:true})});
 intro();
 if(o.autoStart)begin();else{const b=$('.m2-start');try{b&&b.focus({preventScroll:true})}catch(e){}}
})}
BP2.MG2UI={play,statusHtml};
})(window);
