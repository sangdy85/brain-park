/* 두뇌 RPG (Phase 27.5-5) · 언어·인지·관찰 4종 화면 (공통 화면 rpg2/mg2-ui.js 의 게임 영역 안에 그린다)
   - 규칙·판정·문제는 rpg2/mg2-lang.js, 시간·생명·목표·결과는 공통 엔진 세션이 정한다. 네 게임 모두 자동 판정 (제출 버튼 없음).
   - 입력·타이머는 ctx.scope 에 등록 → 결과가 정해지는 순간 모두 정리된다. 결과는 세션이 한 번만 돌려준다.
   - 연출 시간(정답 공개·흔들림)은 기술 구현값이고, 그동안 풀이 시간은 그대로 흐른다 (멈추지 않음).
   - Phase 27.7 복구: ctx.track 으로 진행(문제 번호·고른 글자·찾은 낱말 …)을 내주고 ctx.restore 로 이어서 시작한다.
     점수·생명·추가 시간(+3초)은 세션 값이라 복구 때 다시 주지 않는다. 정답 공개 뒤 다음 문제로 넘어가기 같은 예약은 남은 시간째 다시 건다. */
(function(root){
'use strict';
const BP2=root.BP2,M=BP2.MG2,L=BP2.MG2L;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const testLog=(ctx,t,x)=>{if(root.__R2TEST&&root.__m2){(root.__m2.vlog=root.__m2.vlog||[]).push(Object.assign({t,at:Date.now(),phase:ctx.S.phase},x||{}))}};
const nowMs=()=>(root.performance&&performance.now)?performance.now():Date.now();
const COMBO=[3,5,10];   // 콤보 연출 (시각 기록만, 점수·공격 보너스 없음)
const comboText=n=>COMBO.includes(n)||(n>10&&n%10===0)?`${n} 콤보!`:'';
/* 떠오르는 글자. Phase 27.5-6: 지우는 타이머도 게임 자원 묶음(scope)에 등록한다 (결과·화면 이탈 때 함께 정리. 남은 글자는 창과 함께 지워진다) */
function pop(sc,el,txt,cls){if(!el)return;const s=document.createElement('span');s.className='lg-pop '+(cls||'');s.textContent=txt;el.appendChild(s);if(sc&&sc.timeout)sc.timeout(()=>s.remove(),900)}

/* =================== 08. 스트룹 테스트 =================== */
function viewStroop(ctx){const p=ctx.problem,q=p.q,S=ctx.S,P=p.cfg.params,K=q.colors,C=L.SP_COLORS.slice(0,K);
 let idx=0,lockUntil=0,combo=0,maxCombo=0,ended=false;const answered=new Set();
 const rs=ctx.restore;if(rs&&Number.isInteger(rs.idx)&&rs.idx>=0){idx=rs.idx;combo=rs.combo|0;maxCombo=rs.maxCombo|0}
 ctx.track(()=>({idx,combo,maxCombo}));
 ctx.area.innerHTML=`<div class="pz pz-sp"><div class="sp-card" aria-live="off"><b class="sp-word jua"></b><span class="sp-combo jua" aria-live="polite"></span></div>
  <p class="pz-ask jua">글자의 <u>색깔</u>을 골라요</p>
  <div class="sp-opts sp-${K}">${C.map((c,i)=>`<button class="sp-opt" data-c="${i}" aria-label="${c.n} (${i+1})"><b class="jua">${c.n}</b><small>${i+1}</small></button>`).join('')}</div>
  <p class="pz-msg" aria-live="polite"></p></div>`;
 const $=s=>ctx.area.querySelector(s),word=$('.sp-word'),card=$('.sp-card'),cmb=$('.sp-combo'),msg=$('.pz-msg');
 function draw(){const t=L.stroopTrialAt(q,idx);word.textContent=C[t.word].n;word.style.color=C[t.ink].hex;word.setAttribute('aria-label',`${C[t.ink].n} 색으로 쓴 "${C[t.word].n}"`);
  word.classList.remove('in');void word.offsetWidth;word.classList.add('in')}
 function answer(c){if(ended||S.phase!=='play')return;const t0=nowMs();if(t0<lockUntil){testLog(ctx,'lock',{c,idx});return}
  if(answered.has(idx))return;answered.add(idx);const t=L.stroopTrialAt(q,idx),ok=t.ink===c,before=S.score;
  if(ok){combo++;maxCombo=Math.max(maxCombo,combo);S.answerCorrect(P.right)}
  else{combo=0;S.answerWrong();if(S.phase==='play'){S.score=L.stroopScore(before,false)}}
  testLog(ctx,'ans',{idx,c,ink:t.ink,word:t.word,ok,score:S.score});ctx.sfx(ok?'ok':'bad');
  pop(ctx.scope,card,ok?`+${P.right}`:`${P.wrong}`,ok?'good':'bad');card.classList.remove('good','bad');void card.offsetWidth;card.classList.add(ok?'good':'bad');
  const ct=ok?comboText(combo):'';if(ct){cmb.textContent=ct;cmb.classList.remove('on');void cmb.offsetWidth;cmb.classList.add('on')}
  ctx.hud();if(S.phase!=='play')return;
  idx++;lockUntil=nowMs()+P.lockMs;draw();msg.textContent=`맞힌 문제 ${S.correct} · 틀린 문제 ${S.wrong}`}   // 맞히든 틀리든 바로 다음 문제
 ctx.scope.on(ctx.area,'click',e=>{const b=e.target.closest('.sp-opt');if(b)answer(+b.dataset.c)});
 ctx.scope.on(document,'keydown',e=>{if(e.repeat)return;if(/^[1-6]$/.test(e.key)&&+e.key<=K){e.preventDefault();answer(+e.key-1)}});
 ctx.onEnd=res=>{ended=true;testLog(ctx,'end',{res,score:S.score,maxCombo})};
 draw();msg.textContent=rs?`맞힌 문제 ${S.correct} · 틀린 문제 ${S.wrong}`:'맞히면 +10점, 틀리면 -5점';
 ctx.test={get idx(){return idx},get trial(){return L.stroopTrialAt(q,idx)},get combo(){return combo},get maxCombo(){return maxCombo},get lockUntil(){return lockUntil},answer,unlock(){lockUntil=0}}}

/* =================== 11. 애너그램 =================== */
function viewAnagram(ctx){const p=ctx.problem,q=p.q,S=ctx.S,P=p.cfg.params;let k=0,sel=[],locked=false,combo=0,ended=false,pendK=null;
 const rs=ctx.restore;if(rs&&Number.isInteger(rs.k)&&rs.k>=0&&rs.k<q.words.length){k=rs.k;combo=rs.combo|0;const w=q.words[k];sel=(rs.sel||[]).filter(id=>w.tiles.some(t=>t.id===id)).slice(0,w.len);pendK=rs.pend||null;locked=!!pendK}
 ctx.track(()=>({k,sel:sel.slice(),combo,pend:pendK}));
 const goNext=()=>{if(ended)return;pendK=null;k++;sel=[];locked=false;slots.classList.remove('win');mean.textContent='';drawHint();draw()};
 const goRetry=()=>{if(ended)return;pendK=null;slots.classList.remove('nope');sel=[];locked=false;msg.textContent='';draw();msg.textContent=`다시 해 봐요! 낱말 ${k+1} / ${q.words.length}`};
 ctx.area.innerHTML=`<div class="pz pz-ag"><div class="ag-hint"></div><div class="ag-slots" role="group" aria-label="고른 글자"></div><div class="ag-tiles" role="group" aria-label="섞인 글자"></div>
  <div class="pz-tools"><button class="go ag-ok" data-a2="ok" disabled>✔ 확인</button></div>
  <p class="ag-mean" aria-live="polite"></p><p class="pz-msg" aria-live="polite"></p></div>`;
 const $=s=>ctx.area.querySelector(s),hintEl=$('.ag-hint'),slots=$('.ag-slots'),tiles=$('.ag-tiles'),mean=$('.ag-mean'),msg=$('.pz-msg'),okBtn=$('.ag-ok');
 const W=()=>q.words[k];
 /* 힌트 (등급별): 그림 / 그림+뜻 / 뜻 / 뜻+주제. 소리 힌트 없음 */
 function drawHint(){const w=W(),h=q.hint;const emo=`<span class="ag-emo" role="img" aria-label="그림 힌트">${w.emoji||''}</span>`,mn=`<p><b class="jua">뜻</b> ${esc(w.hint)}</p>`;
  hintEl.innerHTML=h==='picture'?emo:h==='picMean'?emo+mn:h==='meanTopic'?mn+`<p><b class="jua">주제</b> ${esc(w.topic||'')}</p>`:mn}
 function draw(){const w=W(),m=new Map(w.tiles.map(t=>[t.id,t]));
  slots.style.setProperty('--n',w.len);tiles.style.setProperty('--n',w.tiles.length);
  slots.innerHTML=Array.from({length:w.len},(_,i)=>{const t=sel[i]!=null?m.get(sel[i]):null;return `<button class="ag-slot${t?' on':''}" data-slot="${i}" aria-label="${i+1}번째 칸${t?': '+esc(t.s)+' (누르면 빼기)':' 비어 있음'}"${t?'':' tabindex="-1"'}>${t?`<b class="jua">${esc(t.s)}</b>`:''}</button>`}).join('');
  tiles.innerHTML=w.tiles.map((t,i)=>{const used=sel.includes(t.id);return `<button class="ag-tile${used?' used':''}" data-id="${t.id}" aria-label="${esc(t.s)}${used?' (고름)':''}" aria-disabled="${used}"><b class="jua">${used?'':esc(t.s)}</b><small>${i+1}</small></button>`}).join('');
  msg.textContent=`낱말 ${k+1} / ${q.words.length} · ${w.len}글자${S.itemLeft!=null?` · 이 낱말 기회 ${S.itemLeft}`:''}`;ctx.area.classList.toggle('locked',locked);okBtn.disabled=locked||ended||S.phase!=='play'||sel.length!==w.len}
 // 고른 글자가 정답 칸으로 날아가는 연출 (FLIP)
 // 슬롯 자체를 움직이지 않고 복제 글자만 날린다 (애니메이션 중에도 슬롯을 바로 누를 수 있게)
 function fly(fr,slotIdx,txt){try{const to=slots.querySelector(`[data-slot="${slotIdx}"]`);if(!fr||!to)return;const b=to.getBoundingClientRect(),host=ctx.area.querySelector('.pz-ag'),h=host.getBoundingClientRect();
  const g=document.createElement('b');g.className='ag-ghost jua';g.textContent=txt;g.style.cssText=`left:${b.left-h.left}px;top:${b.top-h.top}px;width:${b.width}px;height:${b.height}px`;host.appendChild(g);
  const an=g.animate?g.animate([{transform:`translate(${fr.left-b.left}px,${fr.top-b.top}px)`},{transform:'none'}],{duration:180,easing:'ease-out'}):null;const rm=()=>g.remove();if(an)an.onfinish=rm;else rm();ctx.scope.add(rm)}catch(e){}}
 function tap(id){if(ended||locked||S.phase!=='play')return;const w=W();const t=w.tiles.find(x=>x.id===id);if(!t||sel.includes(id)||sel.length>=w.len)return;   // 사용한 글자 다시 고르기 무효
  const from=tiles.querySelector(`[data-id="${id}"]`),fr=from&&from.getBoundingClientRect();sel.push(id);ctx.sfx('flip');testLog(ctx,'tap',{id,s:t.s,sel:sel.slice()});draw();
  if(fr)fly(fr,sel.length-1,t.s);
  }                                    // 2026-12-15: 자동 제출 없음 — 칸을 다 채우고 '확인'을 눌러야 판정
 function unslot(i){if(ended||locked||S.phase!=='play'||sel[i]==null)return;const id=sel.splice(i,1)[0];testLog(ctx,'unslot',{i,id});ctx.sfx('flip');draw()}
 function judge(){const w=W(),ids=sel.slice(),ok=M.implOf('mg2:anagram').check(p,k,ids);testLog(ctx,'judge',{k,ids,ok,word:ids.map(id=>w.tiles.find(t=>t.id===id).s).join('')});
  if(ok){locked=true;combo++;const add0=S.added;const r=S.answerCorrect();ctx.hud();ctx.sfx('ok');
   slots.classList.add('win');mean.innerHTML=`<b class="jua">${esc(w.w)}</b> · ${esc(w.hint)}`;
   const plus=S.added-add0;if(plus>0)pop(ctx.scope,slots,`+${plus/1000}초`,'time');testLog(ctx,'correct',{k,plus,added:S.added,r,combo});
   if(combo>=2)pop(ctx.scope,slots,`${combo}연속!`,'good');
   if(r!=='ok')return;                                                     // 마지막 낱말 → 성공 (세션이 결과 전달)
   pendK='next';ctx.after('next',P.revealMs,goNext);draw();return}
  combo=0;locked=true;const r=S.answerWrong();ctx.hud();ctx.sfx('bad');slots.classList.add('nope');testLog(ctx,'wrong',{k,r,lives:S.lives});
  if(S.phase==='wait'){ctx.onRetry=()=>{ctx.onRetry=null;goRetry()};return}   // v2.0 수동 재도전: 다시 도전하기를 누르면 같은 낱말 다시
  if(S.phase!=='play')return;                                              // 두 번째 오답 → 실패 (onEnd 가 정답을 보여 준다)
  pendK='retry';ctx.after('retry',400,goRetry)}   // 같은 낱말 다시 (완료 낱말·남은 시간 그대로)
 const submit=()=>{if(ended||locked||S.phase!=='play'||sel.length!==W().len)return false;judge();return true};
 ctx.scope.on(ctx.area,'click',e=>{const t=e.target.closest('.ag-tile');if(t){tap(t.dataset.id);return}const s=e.target.closest('.ag-slot');if(s){unslot(+s.dataset.slot);return}if(e.target.closest('.ag-ok'))submit()});
 ctx.scope.on(document,'keydown',e=>{if(e.repeat)return;const w=W();if(/^[1-9]$/.test(e.key)&&+e.key<=w.tiles.length){e.preventDefault();tap(w.tiles[+e.key-1].id)}else if(e.key==='Backspace'){e.preventDefault();unslot(sel.length-1)}else if(e.key==='Enter'&&!(e.target&&e.target.closest&&e.target.closest('button'))){e.preventDefault();submit()}});
 ctx.onEnd=res=>{ended=true;if(res!=='success'){const w=W();mean.innerHTML=`정답: <b class="jua">${esc(w.w)}</b>`}testLog(ctx,'end',{res})};
 drawHint();draw();
 // 복구: 정답 공개(+3초는 이미 반영됨)·오답 흔들림 중이었으면 남은 시간 뒤 같은 동작만 (판정·시간 추가를 다시 하지 않음)
 if(pendK==='next'){const w=W();slots.classList.add('win');mean.innerHTML=`<b class="jua">${esc(w.w)}</b> · ${esc(w.hint)}`;const l=ctx.restoreLeft('next');ctx.after('next',l!=null?l:P.revealMs,goNext)}
 else if(pendK==='retry'){slots.classList.add('nope');const l=ctx.restoreLeft('retry');ctx.after('retry',l!=null?l:400,goRetry)}
 ctx.test={get k(){return k},get sel(){return sel.slice()},get locked(){return locked},get word(){return W()},tap,unslot,
  solution(kk){const w=q.words[kk==null?k:kk],used=new Set();return Array.from(w.w).map(s=>{const t=w.tiles.find(x=>!x.decoy&&x.s===s&&!used.has(x.id));used.add(t.id);return t.id})}}}

/* =================== 12. 단어찾기 =================== */
const WS_COL=['#ff8a3d','#3aa0ff','#22b573','#b36bff','#ff5c8a','#e0b400'];
function viewWordsearch(ctx){const p=ctx.problem,q=p.q,S=ctx.S,g=q.grid;const found=new Map();let drag=null,cur=Math.floor(g*g/2),anchor=null,ended=false,flash=null;
 const rs=ctx.restore;if(rs){(rs.found||[]).forEach(i=>{if(Number.isInteger(i)&&q.words[i])found.set(i,true)});if(Number.isInteger(rs.cur)&&rs.cur>=0&&rs.cur<g*g)cur=rs.cur}
 ctx.track(()=>({found:[...found.keys()],cur}));
 ctx.area.innerHTML=`<div class="pz pz-wd"><div class="ws-list" role="list">${q.words.map((x,i)=>`<span class="ws-w" role="listitem" data-w="${i}" style="--c:${WS_COL[i%6]}">${esc(x.w)}</span>`).join('')}</div>
  <div class="ws-wrap" style="--g:${g}"><div class="ws-grid" role="grid" aria-label="글자판 ${g}×${g}" tabindex="0">${q.cells.map((c,i)=>`<span class="ws-c" role="gridcell" data-i="${i}">${esc(c)}</span>`).join('')}</div>
  <svg class="ws-lines" viewBox="0 0 ${g} ${g}" aria-hidden="true"></svg></div><p class="pz-msg" aria-live="polite"></p></div>`;
 const $=s=>ctx.area.querySelector(s),grid=$('.ws-grid'),svg=$('.ws-lines'),msg=$('.pz-msg'),cells=[...grid.querySelectorAll('.ws-c')];
 const rc=i=>[Math.floor(i/g),i%g];
 const capsule=(path,col,cls)=>{const [r0,c0]=rc(path[0]),[r1,c1]=rc(path[path.length-1]);return `<line class="${cls}" x1="${c0+.5}" y1="${r0+.5}" x2="${c1+.5}" y2="${r1+.5}" stroke="${col}" stroke-width=".78" stroke-linecap="round"/>`};
 function draw(){let h='';for(const [i,x] of found)h+=capsule(q.words[i].cells,WS_COL[i%6],'ws-found');
  const pv=preview();if(pv&&pv.length)h+=capsule(pv,'#2b2140','ws-pv');if(flash)h+=capsule(flash.cells,'#e5484d','ws-bad');svg.innerHTML=h;
  // 6세 보조: 아직 못 찾은 낱말의 첫 글자 칸을 밝힌다 (방향은 알려 주지 않음, 거꾸로 끌어도 인정)
  const h1=new Set(q.firstHint?q.words.map((x,i)=>found.has(i)?null:x.cells[0]).filter(v=>v!=null):[]);
  cells.forEach((el,i)=>{el.classList.toggle('cur',i===cur&&kbd);el.classList.toggle('anc',anchor===i);el.classList.toggle('hint1',h1.has(i))});
  ctx.area.querySelectorAll('.ws-w').forEach(el=>el.classList.toggle('done',found.has(+el.dataset.w)));
  msg.textContent=`찾은 낱말 ${found.size} / ${q.words.length}`}
 let kbd=false;
 // 끌기 경로: 시작 칸에서 8방향 중 가장 가까운 방향으로 직선 (판 밖으로는 나가지 않음)
 function lineTo(a,r,c){const [r0,c0]=rc(a);let dr=r-r0,dc=c-c0;if(!dr&&!dc)return [a];const ang=Math.atan2(dr,dc),oct=Math.round(ang/(Math.PI/4));const sr=Math.round(Math.sin(oct*Math.PI/4)),sc=Math.round(Math.cos(oct*Math.PI/4));
  let n=Math.max(Math.abs(dr),Math.abs(dc));const out=[a];for(let i=1;i<=n;i++){const rr=r0+sr*i,cc=c0+sc*i;if(rr<0||cc<0||rr>=g||cc>=g)break;out.push(rr*g+cc)}return out}
 function preview(){if(drag)return drag.path;if(anchor!=null){const l=L.wsLine(g,anchor,cur);return l||[anchor]}return null}
 function cellAt(e){const b=grid.getBoundingClientRect(),cw=b.width/g,ch=b.height/g;return [Math.max(0,Math.min(g-1,Math.floor((e.clientY-b.top)/ch))),Math.max(0,Math.min(g-1,Math.floor((e.clientX-b.left)/cw)))]}
 function submit(path,how){if(ended||S.phase!=='play'||!path||path.length<2){draw();return}
  const i=M.implOf('mg2:wordsearch').check(p,path);testLog(ctx,'sel',{path,how,i});
  if(i>=0&&!found.has(i)){found.set(i,true);S.answerCorrect();ctx.hud();ctx.sfx('ok');testLog(ctx,'found',{i,w:q.words[i].w});
   q.words[i].cells.forEach(k=>{const el=cells[k];el.classList.remove('spark');void el.offsetWidth;el.classList.add('spark')});draw();return}
  if(i>=0){testLog(ctx,'again',{i});draw();return}                         // 이미 찾은 낱말: 진행 그대로
  ctx.sfx('bad');flash={cells:path};draw();const f=flash;ctx.scope.timeout(()=>{if(flash===f){flash=null;draw()}},350)}   // 틀린 경로는 사라짐 (벌점 없음)
 ctx.scope.on(grid,'pointerdown',e=>{if(ended||S.phase!=='play')return;e.preventDefault();kbd=false;anchor=null;const [r,c]=cellAt(e);drag={start:r*g+c,path:[r*g+c],id:e.pointerId};
  try{grid.setPointerCapture(e.pointerId)}catch(_){}testLog(ctx,'down',{r,c,pt:e.pointerType});draw()});
 ctx.scope.on(grid,'pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const [r,c]=cellAt(e);const pth=lineTo(drag.start,r,c);if(pth.join()!==drag.path.join()){drag.path=pth;draw()}});
 const up=e=>{if(!drag||(e&&e.pointerId!==drag.id))return;const pth=drag.path;drag=null;testLog(ctx,'up',{n:pth.length});submit(pth,'drag')};
 ctx.scope.on(grid,'pointerup',up);ctx.scope.on(grid,'pointercancel',()=>{drag=null;draw()});
 // 앱 전환·포커스 잃음: 끌던 경로와 키보드 시작점을 버린다 (돌아와서 남아 있지 않게)
 const drop=()=>{if(drag||anchor!=null){testLog(ctx,'drop',{});drag=null;anchor=null;draw()}};
 ctx.scope.on(root,'blur',drop);ctx.scope.on(document,'visibilitychange',()=>{if(document.hidden)drop()});
 ctx.scope.on(document,'keydown',e=>{if(ended||S.phase!=='play')return;const mv={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
  if(mv){e.preventDefault();kbd=true;const [r,c]=rc(cur);cur=Math.max(0,Math.min(g-1,r+mv[0]))*g+Math.max(0,Math.min(g-1,c+mv[1]));draw();return}
  if(e.key==='Enter'&&!(e.target&&e.target.closest&&e.target.closest('button'))){e.preventDefault();kbd=true;if(e.repeat)return;
   if(anchor==null){anchor=cur;testLog(ctx,'anchor',{cur});draw();return}
   const a=anchor;anchor=null;const l=L.wsLine(g,a,cur);if(!l){testLog(ctx,'notline',{a,cur});flash={cells:[a,cur]};draw();const f=flash;ctx.scope.timeout(()=>{if(flash===f){flash=null;draw()}},350);return}
   submit(l,'key');return}
  if(e.key==='Escape'&&anchor!=null){anchor=null;draw()}});
 ctx.onEnd=res=>{ended=true;drag=null;anchor=null;if(res!=='success'){let h=svg.innerHTML;q.words.forEach((x,i)=>{if(!found.has(i))h+=capsule(x.cells,'rgba(43,33,64,.35)','ws-ans')});svg.innerHTML=h}testLog(ctx,'end',{res})};
 draw();
 ctx.test={get found(){return [...found.keys()]},get drag(){return drag?drag.path.slice():null},get anchor(){return anchor},get cur(){return cur},submit,
  show(){grid.scrollIntoView({block:'nearest'})},cellCenter(i){const b=cells[i].getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}}}

/* =================== 13. 다른 그림 찾기 =================== */
const OD_COL={red:'#e5484d',blue:'#2f7fe8',green:'#1fae6a',yellow:'#f2c200',purple:'#8b5cf6',orange:'#ff7a1a'};
const OD_PATH={circle:'M50 22A30 30 0 1 1 49.9 22Z',square:'M22 24H78V80H22Z',triangle:'M50 18L84 80H16Z',star:'M50 16L59 40L84 41L64 56L71 81L50 67L29 81L36 56L16 41L41 40Z',
 heart:'M50 82C20 62 14 42 23 31C32 20 45 23 50 35C55 23 68 20 77 31C86 42 80 62 50 82Z',diamond:'M50 16L82 50L50 84L18 50Z'};
const OD_CEN={circle:[50,52],square:[50,52],triangle:[50,60],star:[50,52],heart:[50,47],diamond:[50,50]};
let odUid=0;
// 줄무늬: 기울어진 선을 0~100 상자 안에서 잘라 둔다 (그림 밖으로 나가는 도형 없음)
const STRIPES=[-40,-24,-8,8,24,40,56,72,88].map(a=>{const t0=Math.max(0,-a/60),t1=Math.min(1,(100-a)/60);return `M${(a+60*t0).toFixed(1)} ${(100-100*t0).toFixed(1)}L${(a+60*t1).toFixed(1)} ${(100-100*t1).toFixed(1)}`});
function itemSvg(it,subj,px){const u='od'+(++odUid),col=OD_COL[it.color],sc=L.OD_SIZE[it.size],[cx,cy]=OD_CEN[it.shape],d=OD_PATH[it.shape],ink='#2b2140';
 const extra={animal:`<path d="M31 32L35 10L47 26Z" fill="${col}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M69 32L65 10L53 26Z" fill="${col}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`,
  fruit:`<path d="M50 24Q50 14 55 8" stroke="#6b4a2b" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="63" cy="13" rx="9" ry="4.5" transform="rotate(-25 63 13)" fill="#3cb55a" stroke="${ink}" stroke-width="2"/>`,
  monster:`<path d="M36 30L30 8L45 24Z" fill="#fff3d6" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M64 30L70 8L55 24Z" fill="#fff3d6" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`,
  gem:'',potion:`<rect x="43" y="6" width="14" height="18" rx="3" fill="#d9ecff" stroke="${ink}" stroke-width="3"/><rect x="41" y="2" width="18" height="7" rx="2" fill="#a0703f" stroke="${ink}" stroke-width="2"/>`,shield:''}[subj.k]||'';
 const over={gem:`<path d="M30 42L50 30L70 42M50 30V76" stroke="#fff" stroke-opacity=".7" stroke-width="3" fill="none"/>`,shield:`<path d="${d}" transform="translate(${cx} ${cy}) scale(.72) translate(${-cx} ${-cy})" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="4"/>`}[subj.k]||'';
 const pat=it.pattern==='stripe'?`<g clip-path="url(#${u})" data-part="pattern">${STRIPES.map(d=>`<path d="${d}" stroke="${ink}" stroke-opacity=".38" stroke-width="5"/>`).join('')}</g>`:
  it.pattern==='spot'?`<g clip-path="url(#${u})" data-part="pattern" fill="${ink}" fill-opacity=".38">${[[30,34],[56,30],[40,52],[66,50],[28,70],[54,72],[74,70]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5.5"/>`).join('')}</g>`:'<g data-part="pattern"></g>';
 // 표정: 눈은 같고 입 모양만 다르다 (웃음 ∪ / 슬픔 ∩ / 놀람 ○). 작은 화면에서도 보이게 굵고 크게
 const face=subj.face?`<g data-part="face" fill="${ink}" stroke="${ink}"><circle cx="${cx-10}" cy="${cy-7}" r="4.2" stroke="none"/><circle cx="${cx+10}" cy="${cy-7}" r="4.2" stroke="none"/>${
  it.face==='smile'?`<path d="M${cx-12} ${cy+2}Q${cx} ${cy+18} ${cx+12} ${cy+2}" fill="#fff" stroke-width="4.5" stroke-linejoin="round"/>`:it.face==='sad'?`<path d="M${cx-12} ${cy+15}Q${cx} ${cy+1} ${cx+12} ${cy+15}" fill="none" stroke-width="5" stroke-linecap="round"/>`:`<ellipse cx="${cx}" cy="${cy+8}" rx="6" ry="7.5" fill="#fff" stroke-width="4.5"/>`}</g>`:'';
 const body=`<g data-part="body" transform="translate(50 52) scale(${sc}) translate(-50 -52)">${extra}<clipPath id="${u}"><path d="${d}"/></clipPath><path d="${d}" fill="${col}" stroke="${ink}" stroke-width="${3.4/sc}" stroke-linejoin="round"/>${pat}${over}${face}</g>`;
 const dots=`<g data-part="count" fill="${ink}">${Array.from({length:it.count},(_,i)=>`<circle cx="${50+(i-(it.count-1)/2)*13}" cy="93" r="5"/>`).join('')}</g>`;
 const arrow=`<g data-part="dir" transform="rotate(${it.dir*90} 13 13)"><path d="M13 3L22 16H16V23H10V16H4Z" fill="${ink}"/></g>`;
 const deco={none:'',crown:`<path d="M76 20L78 8L83 15L87 6L91 15L96 8L98 20Z" fill="#ffc400" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`,
  bow:`<path d="M87 13L77 7V19ZM87 13L97 7V19Z" fill="#ff6fa5" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/><circle cx="87" cy="13" r="3" fill="#ff6fa5" stroke="${ink}" stroke-width="2"/>`,
  star:`<path d="M87 3L90 10L97 10.5L91.5 15L93.5 22L87 18L80.5 22L82.5 15L77 10.5L84 10Z" fill="#ffd84a" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`}[it.deco];
 return `<svg viewBox="0 0 100 100" width="${px||64}" height="${px||64}" aria-hidden="true">${body}${dots}${arrow}<g data-part="deco">${deco}</g></svg>`}
const COL_N={red:'빨강',blue:'파랑',green:'초록',yellow:'노랑',purple:'보라',orange:'주황'};
const SHAPE_N={circle:'동그라미',square:'네모',triangle:'세모',star:'별',heart:'하트',diamond:'마름모'};
function viewOddone(ctx){const p=ctx.problem,q=p.q,S=ctx.S,P=p.cfg.params;let k=0,locked=false,ended=false,combo=0,pendK=null;
 const rs=ctx.restore;if(rs&&Number.isInteger(rs.k)&&rs.k>=0&&rs.k<q.rounds.length){k=rs.k;combo=rs.combo|0;pendK=rs.pend||null;locked=!!pendK}
 ctx.track(()=>({k,combo,pend:pendK}));
 ctx.area.innerHTML=`<div class="pz pz-od"><p class="pz-ask jua"></p><div class="od-grid" style="--s:${q.side}"></div><p class="pz-msg" aria-live="polite"></p></div>`;
 const $=s=>ctx.area.querySelector(s),grid=$('.od-grid'),ask=$('.pz-ask'),msg=$('.pz-msg');
 const R=()=>q.rounds[k],subjOf=rd=>L.OD_SUBJ.find(s=>s.k===rd.subj);
 function draw(){const rd=R(),sj=subjOf(rd);ask.textContent=`${sj.n} ${q.n}개 중 하나만 달라요!`;
  grid.innerHTML=rd.items.map((it,i)=>`<button class="od-it" data-i="${i}" aria-label="${i+1}번 ${sj.n}: ${COL_N[it.color]} ${SHAPE_N[it.shape]}">${itemSvg(it,sj)}</button>`).join('');
  msg.textContent=`문제 ${k+1} / ${q.rounds.length}${S.itemLeft!=null?` · 이 문제 기회 ${S.itemLeft}`:''}`;ctx.area.classList.toggle('locked',locked)}
 function choose(i){if(ended||locked||S.phase!=='play')return;const rd=R(),btn=grid.querySelector(`[data-i="${i}"]`);if(!btn)return;const ok=M.implOf('mg2:oddone').check(p,k,i);testLog(ctx,'pick',{k,i,ok,odd:rd.odd});
  if(ok){locked=true;combo++;btn.classList.add('win');msg.innerHTML=`정답! 다른 점: <b class="jua">${esc(L.odExplain(rd))}</b>${combo>=2?` · ${combo}연속!`:''}`;ctx.sfx('ok');
   const r=S.answerCorrect();ctx.hud();if(r!=='ok')return;                // 마지막 문제 → 성공
   const t0=Date.now();pendK='next';ctx.after('next',P.revealMs,()=>{if(ended)return;pendK=null;k++;locked=false;testLog(ctx,'next',{k,ms:Date.now()-t0});draw()});return}   // 정답 공개 뒤 다음 문제 (위치는 문제마다 무작위)
  combo=0;const r=S.answerWrong();ctx.hud();ctx.sfx('bad');btn.classList.remove('nope');void btn.offsetWidth;btn.classList.add('nope');testLog(ctx,'wrong',{k,i,r,lives:S.lives});
  if(S.phase==='wait'){locked=true;ctx.onRetry=()=>{ctx.onRetry=null;unlock()};return}   // v2.0 수동 재도전
  if(S.phase!=='play')return;locked=true;pendK='unlock';msg.textContent='아니에요! 같은 문제를 다시 봐요';ctx.after('unlock',P.wrongLockMs,unlock);ctx.area.classList.add('locked')}   // 같은 문제 유지
 function unlock(){if(ended)return;pendK=null;locked=false;ctx.area.classList.remove('locked')}
 ctx.scope.on(ctx.area,'click',e=>{const b=e.target.closest('.od-it');if(b)choose(+b.dataset.i)});
 // 방향키로 그림 사이 이동 (Enter·Space 는 버튼 기본 동작)
 ctx.scope.on(document,'keydown',e=>{const mv={ArrowUp:-q.side,ArrowDown:q.side,ArrowLeft:-1,ArrowRight:1}[e.key];if(!mv)return;e.preventDefault();
  const a=document.activeElement,i=a&&a.classList&&a.classList.contains('od-it')?+a.dataset.i:-1,n=i<0?0:Math.max(0,Math.min(q.n-1,i+mv));const b=grid.querySelector(`[data-i="${n}"]`);if(b)b.focus()});
 ctx.onEnd=res=>{ended=true;if(res!=='success'){const b=grid.querySelector(`[data-i="${R().odd}"]`);if(b)b.classList.add('ans');msg.innerHTML=`정답은 이 그림! 다른 점: <b class="jua">${esc(L.odExplain(R()))}</b>`}testLog(ctx,'end',{res})};
 draw();
 if(pendK==='next'){const b=grid.querySelector(`[data-i="${R().odd}"]`);if(b)b.classList.add('win');msg.innerHTML=`정답! 다른 점: <b class="jua">${esc(L.odExplain(R()))}</b>`;const l=ctx.restoreLeft('next');
  ctx.after('next',l!=null?l:P.revealMs,()=>{if(ended)return;pendK=null;k++;locked=false;draw()})}
 else if(pendK==='unlock'){const l=ctx.restoreLeft('unlock');ctx.after('unlock',l!=null?l:P.wrongLockMs,unlock)}
 ctx.test={get k(){return k},get locked(){return locked},get round(){return R()},choose}}

const VW={'mg2:stroop':viewStroop,'mg2:anagram':viewAnagram,'mg2:wordsearch':viewWordsearch,'mg2:oddone':viewOddone};
Object.entries(VW).forEach(([id,v])=>{const m=M.implOf(id);if(m)m.view=c=>{v(c);if(root.__R2TEST&&root.__m2)root.__m2.view=c.test||null}});
BP2.MG2LV={itemSvg};
})(window);
