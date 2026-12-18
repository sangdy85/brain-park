/* 두뇌 RPG (Phase 27.5-3) · 기억력 3종 화면 (공통 화면 rpg2/mg2-ui.js 의 게임 영역 안에 그린다)
   - 규칙·판정·외울 대상은 rpg2/mg2-memory.js, 단계(기억 → 입력 → 다음 기억 …)는 공통 엔진 세션이 정한다.
   - 기억 단계마다 stage 번호가 바뀐다. 단계별 타이머(점등·뒤집기)는 단계 묶음(stageScope)에 넣고 새 단계가 시작되면 모두 지운다
     → 이전 라운드의 예약 타이머가 다음 라운드에 영향을 주지 않는다. 결과가 정해지면 게임 자원(ctx.scope)과 함께 모두 정리된다.
   - 기억(공개·점등) 중에는 입력을 받지 않는다 (세션도 play 단계에서만 답을 받는다). 2026-12-15: 순간기억력 숫자 1 조기 종료는 없앴다.
     카드 짝맞추기만 '다 외웠어요' 버튼으로 공개를 먼저 끝낼 수 있다.
   - Phase 27.7 복구: ctx.track 으로 진행 상태를 내준다. 기억 단계 복구는 남은 기억 시간만 (이미 지난 점등을 다시 보여 주지 않음),
     풀이 단계 복구는 숨긴 숫자·카드를 다시 보여 주지 않는다 (세션 단계가 정한다). */
(function(root){
'use strict';
const BP2=root.BP2,M=BP2.MG2,MM=BP2.MG2M,V=BP2.MG2V;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL={red:'#e5484d',blue:'#1d8fef',green:'#16a463',yellow:'#f5b900',purple:'#7b5cff',orange:'#ff7a2f'};
const COL_N={red:'빨강',blue:'파랑',green:'초록',yellow:'노랑',purple:'보라',orange:'주황'};
const SHAPE_N={circle:'동그라미',square:'네모',triangle:'세모',star:'별',heart:'하트',diamond:'마름모',arrow:'화살표'};
// 단계 묶음: 새 단계가 되면 이전 단계의 타이머를 모두 지운다
function stager(ctx){let cur=null;const next=()=>{if(cur)cur.dispose();cur=ctx.scope.child?ctx.scope.child():M.createScope();return cur}   /* Phase 27.6: 게임 범위의 자식 → 일시정지 때 점등·소등·뒤집기 예약도 남은 시간 그대로 멈춤 */;ctx.scope.add(()=>{if(cur)cur.dispose()});return {next,get now(){return cur}}}
// 테스트 시간 배율 (운영 1). 세션이 기억 단계에 쓴 실제 시간 ÷ 난이도 시간
const scaleOf=S=>S.memMsConfig>0?S.memMs/S.memMsConfig:(S.rules&&S.rules.__scale)||1;
const testLog=(ctx,t,x)=>{if(root.__R2TEST&&root.__m2){(root.__m2.vlog=root.__m2.vlog||[]).push(Object.assign({t,at:Date.now(),stage:ctx.S.stage,phase:ctx.S.phase},x||{}))}};

/* =================== 카드 짝맞추기 =================== */
function viewCardmatch(ctx){const p=ctx.problem,q=p.q,S=ctx.S,P=p.cfg.params,st=stager(ctx);
 const matched=new Set();let open=[],busy=false,scale=1,flipMs=q.flipBackMs||P.flipBackMs;const off=new Set(q.off||[]);
 const rs=ctx.restore;if(rs&&S.phase==='play'){(rs.matched||[]).forEach(i=>{if(Number.isInteger(i)&&i>=0&&i<q.deck.length)matched.add(i)});open=(rs.open||[]).filter(i=>Number.isInteger(i)&&i>=0&&i<q.deck.length&&!matched.has(i)).slice(0,2);busy=!!rs.busy&&open.length===2}
 ctx.track(()=>({matched:[...matched],open:open.slice(),busy}));
 const face=k=>k.e!=null?`<span class="cm-emo" aria-hidden="true">${k.e}</span>`:V.shapeSvg(k.s,k.c,3,k.r||0,48);
 const label=k=>k.e!=null?'그림 '+k.e:`${COL_N[k.c]||''} ${SHAPE_N[k.s]||''}${k.r!=null?' '+['위','오른쪽','아래','왼쪽'][k.r]:''}`;
 // 슬롯 배치: 14장은 4×4 중 2칸 비활성 (빈 자리, 누를 수 없음)
 let slots='',di=0;for(let s=0;s<q.cols*q.rows;s++){if(off.has(s)){slots+=`<span class="cm-off" aria-hidden="true"></span>`;continue}const i=di++,ki=q.deck[i];slots+=`<button class="cm-card" data-i="${i}" aria-label="카드 ${i+1}"><span class="cm-in"><span class="cm-back" aria-hidden="true">?</span><span class="cm-face">${face(q.kinds[ki])}</span></span></button>`}
 ctx.area.innerHTML=`<div class="pz pz-cm"><p class="pz-ask jua"></p><div class="cm-grid c${q.deck.length}" style="--cols:${q.cols};--rows:${q.rows}">${slots}</div><div class="pz-tools cm-tools"><button class="go cm-early" type="button">다 외웠어요</button></div><p class="pz-msg" aria-live="polite"></p></div>`;
 const cards=[...ctx.area.querySelectorAll('.cm-card')],ask=ctx.area.querySelector('.pz-ask'),msg=ctx.area.querySelector('.pz-msg'),early=ctx.area.querySelector('.cm-early');
 function draw(){const mem=S.phase==='memorize';ask.textContent=mem?'카드를 잘 외워요!':'같은 그림 두 장을 찾아요';
  cards.forEach((b,i)=>{const up=mem||matched.has(i)||open.includes(i);b.classList.toggle('up',up);b.classList.toggle('done',matched.has(i));
   b.setAttribute('aria-disabled',String(mem||matched.has(i)||busy));b.setAttribute('aria-label',`카드 ${i+1}${up?': '+label(q.kinds[q.deck[i]]):''}`)});
  ctx.area.classList.toggle('locked',mem||busy);early.hidden=!mem;msg.textContent=mem?'':`찾은 짝 ${matched.size/2} / ${q.kinds.length} · 남은 오답 기회 ${S.wrongLeft}`}
 // 공개 중 '다 외웠어요': 공개를 먼저 끝낸다 (풀이 중 다시 보기·재배치 없음)
 ctx.scope.on(early,'click',e=>{e.stopPropagation();if(S.phase!=='memorize')return;if(S.toPlay(S.stage))testLog(ctx,'early',{})});
 ctx.onPhase=ph=>{st.next();scale=scaleOf(S);if(ph==='play'){open=[];busy=false}draw();testLog(ctx,'phase',{ph})};
 function pickCard(i){if(S.phase!=='play'||busy||matched.has(i)||open.includes(i))return;   // 기억 중·비교 중·맞춘 카드·같은 카드 다시 누르기: 무시
  open.push(i);ctx.sfx('flip');testLog(ctx,'pick',{i});draw();if(open.length<2)return;
  const [x,y]=open,same=MM.cardSame(q,x,y);if(same){matched.add(x);matched.add(y)}
  if(!same&&S.wrongLeft===1)busy=true;   // 마지막 오답 기회의 오답: 결과(모든 카드 공개)를 덮어 그리지 않게 미리 잠금
  const r=same?S.answerCorrect():S.answerWrong();ctx.hud();testLog(ctx,'compare',{x,y,same,r,wrongLeft:S.wrongLeft});   // 정답은 기회 차감 없음
  if(same){open=[];ctx.sfx('ok');draw();return}
  if(S.phase!=='play')return;                     // 기회를 다 써서 실패: onEnd 가 모든 카드를 보여 준다 (다시 그리지 않음)
  busy=true;ctx.sfx('bad');draw();cards[x].classList.add('nope');cards[y].classList.add('nope');
  ctx.after('flip',Math.round(flipMs*scale),()=>{busy=false;open=[];cards[x].classList.remove('nope');cards[y].classList.remove('nope');draw()},st.now)}   // 1초 뒤 다시 뒤집기
 ctx.scope.on(ctx.area,'click',e=>{const b=e.target.closest('.cm-card');if(b)pickCard(+b.dataset.i)});
 ctx.onEnd=res=>{if(res!=='success')cards.forEach(b=>b.classList.add('up'))};
 st.next();scale=scaleOf(S);draw();
 // 복구: 틀린 두 장이 뒤집혀 있던 중이면 남은 시간 뒤에 다시 덮는다
 if(rs&&busy){const [x,y]=open,l=ctx.restoreLeft('flip');cards[x].classList.add('nope');cards[y].classList.add('nope');ctx.after('flip',l!=null?l:Math.round(flipMs*scale),()=>{busy=false;open=[];cards[x].classList.remove('nope');cards[y].classList.remove('nope');draw()},st.now)}
 ctx.test={get open(){return open.slice()},get matched(){return [...matched]},get busy(){return busy},pick:pickCard}}

/* =================== 순간기억력 =================== */
function viewInstant(ctx){const p=ctx.problem,q=p.q,S=ctx.S,g=q.grid,st=stager(ctx);let layout=[],next=0,done=new Set(),retried=false,flash=null;
 ctx.area.innerHTML=`<div class="pz pz-im"><p class="pz-ask jua"></p><div class="im-grid" style="--g:${g}"></div><p class="pz-msg" aria-live="polite"></p></div>`;
 const grid=ctx.area.querySelector('.im-grid'),ask=ctx.area.querySelector('.pz-ask'),msg=ctx.area.querySelector('.pz-msg');
 function load(){retried=S.retry>0;layout=MM.imLayoutFor(q,S.round-1,retried);next=0;done=new Set()}
 function draw(){const mem=S.phase==='memorize',pos=new Map(layout.map((c,k)=>[c,k+1]));let h='';
  for(let c=0;c<g*g;c++){const n=pos.get(c);
   // 2026-12-15: 모든 칸을 누를 수 있다 (숨긴 뒤에는 숫자 칸과 빈칸이 똑같이 보임). 숫자 없던 칸을 누르면 오답
   const isDone=n!=null&&done.has(c);h+=`<button class="im-cell num${n==null&&mem?' blank':''}${isDone?' done':''}${flash&&flash.c===c?' '+flash.k:''}" data-c="${c}" aria-label="${mem?(n!=null?'숫자 '+n:'빈칸'):isDone?n+' 완료':'칸 '+(c+1)}">${(mem||isDone)&&n!=null?`<b class="jua">${n}</b>`:''}</button>`}
  grid.innerHTML=h;ask.textContent=mem?'숫자 자리를 외워요!':'1부터 순서대로 눌러요';
  msg.textContent=`라운드 ${S.round} / ${S.rounds}${retried?' · 다시 도전':''} · ${next} / ${layout.length}`;ctx.area.classList.toggle('locked',mem)}
 ctx.onPhase=ph=>{st.next();if(ph==='memorize')load();flash=null;draw();testLog(ctx,'phase',{ph,round:S.round,retry:S.retry,layout:layout.slice()})};
 function tap(c){const n=layout.indexOf(c);
  if(S.phase!=='play')return;                                   // 기억 중 입력 차단 (조기 종료 없음)
  if(n>=0&&done.has(c))return;                                  // 이미 맞힌 칸: 무시. 숫자 없던 칸은 아래에서 오답
  if(n===next){done.add(c);next++;S.answerCorrect();ctx.sfx('flip');testLog(ctx,'ok',{c,n:n+1});
   if(next===layout.length){ctx.sfx('ok');const r=S.roundClear();ctx.hud();testLog(ctx,'round',{r});if(r==='next')return;}
   draw();return}
  if(n<0&&done.has(c))return;
  testLog(ctx,'wrong',{c,want:layout[next],blank:n<0});ctx.sfx('bad');flash={c,k:'nope'};draw();S.answerWrong();ctx.hud()}   // 재도전이면 onPhase 가 새 판을, 실패면 onEnd 가 정답을 그린다
 ctx.scope.on(ctx.area,'click',e=>{const b=e.target.closest('.im-cell.num');if(b)tap(+b.dataset.c)});
 ctx.onEnd=res=>{if(res==='success')return;const pos=new Map(layout.map((c,k)=>[c,k+1]));grid.querySelectorAll('.im-cell.num').forEach(b=>{const n=pos.get(+b.dataset.c);if(n&&!b.querySelector('b'))b.innerHTML=`<b class="jua ans">${n}</b>`})};
 st.next();load();
 const rs=ctx.restore;if(rs&&S.phase==='play'&&Number.isInteger(rs.next)){next=Math.max(0,Math.min(layout.length,rs.next));done=new Set(layout.slice(0,next))}   // 맞힌 숫자까지 (숨긴 숫자는 다시 보여 주지 않음)
 ctx.track(()=>({next,round:S.round,retry:S.retry}));
 draw();
 ctx.test={get layout(){return layout.slice()},get next(){return next},tap}}

/* =================== 색깔 누르기 =================== */
function viewColorseq(ctx){const p=ctx.problem,q=p.q,S=ctx.S,st=stager(ctx),K=q.colors;let seq=[],pos=0,retryRound=-1,lit=-1;
 const C=MM.CS_COLORS.slice(0,K);
 ctx.area.innerHTML=`<div class="pz pz-cs"><p class="pz-ask jua"></p><div class="cs-pad cs-${K}">${C.map((c,i)=>`<button class="cs-btn" data-k="${i}" style="--c:${COL[c.c]}" aria-label="${c.n} ${SHAPE_N[c.s]} (${i+1})"><span class="cs-shape">${V.shapeSvg(c.s,'#fff',3,0,44)}</span><small>${i+1}</small></button>`).join('')}</div><p class="pz-msg" aria-live="polite"></p></div>`;
 const btns=[...ctx.area.querySelectorAll('.cs-btn')],ask=ctx.area.querySelector('.pz-ask'),msg=ctx.area.querySelector('.pz-msg');
 function draw(){const mem=S.phase==='memorize';ask.textContent=mem?'불이 켜지는 순서를 잘 봐요':'같은 순서로 눌러요';
  btns.forEach((b,i)=>{b.classList.toggle('lit',lit===i);b.setAttribute('aria-disabled',String(mem))});ctx.area.classList.toggle('locked',mem);
  msg.textContent=`라운드 ${S.round} / ${S.rounds} · ${mem?seq.length+'개':pos+' / '+seq.length}`}
 // 점등: 단계 묶음 타이머. 같은 색이 연달아 나와도 소등 간격 동안 꺼져 있다
 function play(stg,from){const sc=scaleOf(S),sch=MM.csSchedule(q,seq.length);from=from>0?from:0;   // from: 이미 지난 시간(ms, 복구) — 지난 점등은 다시 보여 주지 않는다
  sch.forEach((x,i)=>{const on=Math.round(x.at*sc),off=Math.round((x.at+x.on)*sc);if(off<=from)return;
   if(on>=from)st.now.timeout(()=>{if(S.stage!==stg||S.phase!=='memorize')return;lit=seq[i];draw();ctx.sfx('note'+seq[i]);testLog(ctx,'on',{i,k:seq[i]});if(ctx.checkpoint)ctx.checkpoint('light')},on-from);   // 켜는 순간 저장 → 복구 때 이미 켠 단계를 다시 보여 주지 않음
   else{lit=seq[i];draw();testLog(ctx,'on',{i,k:seq[i],resumed:true})}
   st.now.timeout(()=>{if(S.stage!==stg)return;lit=-1;draw();testLog(ctx,'off',{i})},off-from)})}
 ctx.onPhase=ph=>{st.next();lit=-1;if(ph==='memorize'){if(S.retry>0)retryRound=S.round-1;seq=MM.csSeqFor(q,S.round-1,retryRound);pos=0;draw();testLog(ctx,'phase',{ph,round:S.round,retry:S.retry,seq:seq.slice()});play(S.stage)}else{draw();testLog(ctx,'phase',{ph})}};
 let flashT=null;
 function press(k){if(S.phase!=='play')return;                 // 점등 중 입력 무효
  const b=btns[k];if(!b)return;b.classList.remove('hit');void b.offsetWidth;b.classList.add('hit');ctx.sfx('note'+k);
  if(k===seq[pos]){pos++;S.answerCorrect();testLog(ctx,'ok',{k,pos});if(pos===seq.length){ctx.sfx('ok');const r=S.roundClear();ctx.hud();testLog(ctx,'round',{r});if(r==='next')return}draw();return}
  testLog(ctx,'wrong',{k,want:seq[pos]});ctx.sfx('bad');draw();S.answerWrong();ctx.hud()}
 ctx.scope.on(ctx.area,'click',e=>{const b=e.target.closest('.cs-btn');if(b)press(+b.dataset.k)});
 ctx.scope.on(document,'keydown',e=>{if(/^[1-6]$/.test(e.key)&&+e.key<=K){e.preventDefault();press(+e.key-1)}});
 ctx.onEnd=()=>{lit=-1;btns.forEach(b=>b.classList.remove('lit'))};
 st.next();
 const rs=ctx.restore;
 if(rs){retryRound=Number.isInteger(rs.retryRound)?rs.retryRound:-1;seq=MM.csSeqFor(q,S.round-1,retryRound);
  if(S.phase==='memorize'){pos=0;draw();play(S.stage,Math.max(0,S.memMs-(S.left()||0)))}else{pos=Math.max(0,Math.min(seq.length,rs.pos|0));draw()}}
 else if(S.phase==='memorize'){seq=MM.csSeqFor(q,0,-1);draw();play(S.stage)}else{seq=MM.csSeqFor(q,S.round-1,retryRound);draw()}
 ctx.track(()=>({pos,retryRound,round:S.round,seqLen:seq.length}));
 ctx.test={get seq(){return seq.slice()},get pos(){return pos},get lit(){return lit},press}}

const VW={'mg2:cardmatch':viewCardmatch,'mg2:instantmemory':viewInstant,'mg2:colorsequence':viewColorseq};
Object.entries(VW).forEach(([id,v])=>{const m=M.implOf(id);if(m)m.view=c=>{v(c);if(root.__R2TEST&&root.__m2)root.__m2.view=c.test||null}});
})(window);
