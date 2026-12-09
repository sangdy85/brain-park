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
 const scope=M.createScope();let resolved=false;
 const doc=document.documentElement,prevOverflow=doc.style.overflow;doc.style.overflow='hidden';scope.add(()=>{doc.style.overflow=prevOverflow});
 const wrap=document.createElement('div');wrap.className='m2';wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-label',g.n);
 const how=o.how||(o.impl&&o.impl.how)||'게임 방법을 준비하고 있어요.',help=o.help||(o.impl&&o.impl.help)||how;
 wrap.innerHTML=`<div class="m2-box">
  <div class="m2-top">${statusHtml(o.status&&o.status(),o.skill)}</div>
  <div class="m2-head"><b class="jua m2-name">${esc(g.n)}</b><span class="m2-how">${esc(how)}</span>
   <span class="m2-btns"><button class="m2-hbtn" data-a="help" aria-expanded="false">❔ 도움말</button><button class="m2-hbtn quit" data-a="quit">🏳️ 포기</button></span></div>
  <div class="m2-hud" aria-live="off"></div>
  <div class="m2-area"></div>
  ${R.submit==='button'?'<div class="m2-foot"><button class="go m2-submit" data-a="submit" disabled>제출</button></div>':''}
  <div class="m2-help" hidden><b class="jua">도움말</b><p>${esc(help)}</p><button class="go alt" data-a="help">닫기</button></div></div>`;
 host.appendChild(wrap);scope.add(()=>wrap.remove());
 const $=s=>wrap.querySelector(s),area=$('.m2-area'),hudEl=$('.m2-hud');
 let submitFn=null;
 const S=M.createSession(o.id,cf,{now:o.now,rules:R,onResult:res=>end(res)});
 if(root.__R2TEST)root.__m2={S,scope,wrap,ui:{refresh:()=>hud()}};
 /* HUD: 게임이 쓰는 것만 */
 function hud(){const parts=[];
  if(S.phase==='memorize')parts.push(`<span class="m2-time mem" data-k="mem"><i style="width:${pct(S.left(),R.memorizeMs)}%"></i><small>외우기 ${Math.ceil(S.left()/1000)}초</small></span>`);
  else if(S.phase==='play'&&S.deadline!=null){const lim=S.limitMs();parts.push(`<span class="m2-time${S.left()<=3000?' low':''}" data-k="time"><i style="width:${pct(S.left(),lim)}%"></i><small>${Math.ceil(S.left()/1000)}초</small></span>`)}
  if(S.lives!=null)parts.push(`<span class="m2-chip" data-k="lives" aria-label="남은 생명 ${S.lives}">${'❤️'.repeat(S.lives)}${'🤍'.repeat(Math.max(0,(R.lives||0)-S.lives))}</span>`);
  if(S.attempts!=null)parts.push(`<span class="m2-chip" data-k="attempts">기회 ${S.attempts}</span>`);
  if(S.goal!=null)parts.push(`<span class="m2-chip" data-k="score">점수 ${S.score} / ${S.goal}</span>`);else if(R.showScore)parts.push(`<span class="m2-chip" data-k="score">점수 ${S.score}</span>`);
  if(S.rounds>1)parts.push(`<span class="m2-chip" data-k="round">라운드 ${S.round} / ${S.rounds}</span>`);
  hudEl.innerHTML=parts.join('');hudEl.hidden=!parts.length}
 const ctx={area,S,scope,cfg:cf,problem:o.problem||null,hud,fast:!!o.fast,
  setSubmit:on=>{const b=$('.m2-submit');if(b)b.disabled=!on},onSubmit:fn=>{submitFn=fn}};
 /* 안내: 시작 전에는 풀이 시간이 흐르지 않는다 */
 function intro(){const lim=cf.timeSec==null?'풀이 시간 제한 없음':`풀이 시간 ${cf.timeSec}초${cf.bonusSec?` · 맞히면 +${cf.bonusSec}초`:''}`;
  area.innerHTML=`<div class="m2-intro"><p class="m2-lead">${esc(how)}</p><p class="m2-lim">${R.memorizeMs?`외우기 ${R.memorizeMs/1000}초 · `:''}${esc(lim)}</p><button class="go m2-start" data-a="start">시작!</button></div>`;hud()}
 function begin(){if(!S.start())return;hud();area.innerHTML='';try{(o.view||(o.impl&&o.impl.view)||noView)(ctx)}catch(e){if(typeof console!=='undefined')console.warn(e);S.fail('view')}
  scope.interval(()=>{const before=S.phase;S.tick();if(S.phase!=='done')hud();if(before!==S.phase&&ctx.onPhase)ctx.onPhase(S.phase)},100)}
 function noView(c){c.area.innerHTML='<p class="m2-lead">이 게임 화면은 아직 준비 중이에요.</p>'}
 let quitArm=0;
 scope.on(wrap,'click',e=>{const b=e.target.closest('[data-a]');if(!b||resolved)return;const a=b.dataset.a;
  if(a==='start')begin();
  else if(a==='help'){const h=$('.m2-help'),open=h.hidden;h.hidden=!open;$('[data-a="help"]').setAttribute('aria-expanded',String(open))}
  else if(a==='quit'){// 실수 방지: 두 번 눌러야 포기
   if(quitArm&&Date.now()-quitArm<3000){S.giveUp();return}quitArm=Date.now();b.textContent='한 번 더 누르면 포기';scope.timeout(()=>{if(!resolved){quitArm=0;b.textContent='🏳️ 포기'}},3000)}
  else if(a==='submit'&&submitFn&&S.phase==='play'){b.disabled=true;submitFn()}});
 // 미니게임 중에는 뒤쪽 화면으로 키 입력이 새지 않게 (방향키 스크롤 등)
 scope.on(wrap,'keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)&&!/^(INPUT|TEXTAREA)$/.test(e.target.tagName))e.preventDefault()});
 function end(res){if(resolved)return;resolved=true;const t={success:['성공!','#16a463'],fail:['아쉬워요','#e5484d'],timeout:['시간이 다 됐어요','#e5484d'],giveup:['도전을 포기했어요','#7a6f8f']}[res];
  const d=document.createElement('div');d.className='m2-res';d.style.setProperty('--c',t[1]);d.innerHTML=`<b class="jua">${t[0]}</b>`;$('.m2-box').appendChild(d);
  // 게임 화면의 입력·타이머를 먼저 멈추고, 결과를 보여 준 뒤 닫는다
  const sum=S.summary();if(ctx.onEnd)try{ctx.onEnd(res)}catch(e){}
  wrap.classList.add('ended');
  setTimeout(()=>{scope.dispose();resolve({result:res,battle:M.toBattle(res),summary:sum})},o.fast?60:1000)}
 intro();
 if(o.autoStart)begin();
})}
BP2.MG2UI={play,statusHtml};
})(window);
