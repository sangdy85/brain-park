/* 3. 명탐정의 사건수첩 — 사고력·추리력 (15단계, 사건 350개: 단계별 기본 10개 + 10가지 유형의 추가 사건, 데이터: learn/data/detective.js)
   흐름: 사건 의뢰 → 사건 소개 → 등장인물 조사 → 현장 조사 → 단서 수집 → 사건수첩 정리 → 추리 → 해결과 해설 → 별 */
(function(){
const LEARN=window.LEARN,{esc,shuffle}=LEARN.u;
const C=()=>(window.LEARN_DATA||{}).detective||[];
const byL=L=>C().filter(c=>c.L===L);
const SCN={town:['🏠','🌳','🏪','🌷'],school:['🏫','📚','✏️','🔔'],park:['🌳','🛝','🌼','⛲'],home:['🛋️','🪴','🖼️','🕰️'],forest:['🌲','🍄','🌿','🪵'],library:['📚','🪑','💡','📖'],castle:['🏰','🌹','⛲','🚩']};
const NAMES=['','사라진 물건 찾기','행동과 흔적 연결','장소 추리','원인과 결과','상황 판단','등장인물 증언 비교','이야기 속 모순 발견','사건 순서','위치 및 방향','시간과 알리바이','중요한 단서 구별','복합 조건 비교','소거법','여러 사건의 연관성','종합 추리'];
// 별: 힌트 없이 첫 추리 정답 ★3, 힌트 1회 후 첫 추리 정답 ★2, 오답 후 재도전 정답 또는 힌트 2회 이상 ★1, 최종 실패 ★0
function grade(firstOk,hints,solved){if(!solved)return 0;if(firstOk&&hints===0)return 3;if(firstOk&&hints===1)return 2;return 1}
LEARN.detGrade=grade;
LEARN.register({id:'det',name:'명탐정의 사건수첩',area:'추리',color:'#c0703a',levels:15,units:10,pass:3,
 unitCount:L=>byL(L).length,unitName:(L,i)=>(byL(L)[i]||{}).title||'',
 levelName:L=>NAMES[L],
 about:'꼬마 탐정님, 사건 의뢰가 왔어요! 부엉이 조수와 함께 증언과 증거를 모아 사건을 해결해요.',
 rule:'단계마다 사건 19~29개. 3개를 해결하면 다음 단계가 열려요. 시간 제한은 없어요.',
 howto:'<p>1. <b>의뢰</b>를 듣고 사건을 맡아요.</p><p>2. <b>등장인물</b>을 눌러 이야기를 듣고, <b>현장</b>의 물건을 눌러 증거를 모아요.</p><p>3. 꼭 필요한 단서를 다 모으면 <b>사건수첩</b>이 정리되고 추리를 할 수 있어요.</p><p>4. 의심만으로 정하지 말고, 증거로 확인된 것만 믿어요!</p><p>별: 힌트 없이 첫 추리에 정답 ★3 · 힌트 1번 쓰고 정답 ★2 · 다시 도전해서 정답 또는 힌트 2번 ★1</p>',
 start(ctx){
  const cs=byL(ctx.L),c=cs[ctx.unit];if(!c){ctx.board.innerHTML='<p>사건을 찾을 수 없어요.</p>';return}
  const s0=ctx.sess||{};let got=new Set(s0.got||[]),hints=s0.hints||0,tries=s0.tries||0,step=s0.step||'req';
  const persist=()=>ctx.saveSess({got:[...got],hints,tries,step});
  const need=c.need||[];const haveAll=()=>need.every(n=>got.has(n));
  const hud=()=>ctx.hud(`<span class="chip">단서 ${need.filter(n=>got.has(n)).length}/${need.length}</span><span class="chip">힌트 ${hints}/2</span>`);
  ctx.hint(()=>{if(hints>=2){ctx.ask('힌트는 두 번까지예요. 사건수첩을 다시 읽어 봐!');return}const h=c.hints[hints];hints++;persist();hud();ctx.ask(`💡 힌트 ${hints}: ${h}`);if(hints>=2)ctx.hint(()=>ctx.ask(`💡 ${c.hints.join(' / ')}`),'💡 힌트 보기')});
  const avatar=p=>`<span class="ldav">${LEARN.img(`det.char.${p.n}`,p.e)}</span>`;
  const scene=()=>{const d=SCN[c.scene]||SCN.town;return `<div class="ldscene sc-${c.scene}">${d.map((e,i)=>`<span class="ldd" style="left:${8+i*24}%">${e}</span>`).join('')}</div>`};
  function req(){step='req';persist();hud();
   ctx.board.innerHTML=`<div class="ldcase"><div class="ldfile"><span class="ldstamp">사건 의뢰</span><h3>${esc(c.title)}</h3><p class="note2">${esc(c.age)} · ${esc(c.family||c.type)} · 학습 목표: ${esc(c.goal)}</p>
    <div class="ldreq">${avatar(c.client)}<div class="bubble">${esc(c.request)}</div></div></div>
    <div class="row"><button class="go" id="dtake">🔍 사건 맡기</button></div></div>`;
   ctx.ask(`${c.client.n}의 의뢰예요. ${c.request}`);
   ctx.board.onclick=e=>{if(e.target.closest('#dtake')){ctx.sfx('tap');intro()}}}
  function intro(){step='intro';persist();
   ctx.board.innerHTML=`<div class="ldcase">${scene()}<div class="ldfile"><span class="ldstamp blue">사건 소개</span><h3>${esc(c.title)}</h3><p class="ldintro">${esc(c.intro)}</p></div>
    <div class="row"><button class="go" id="dgo">조사 시작!</button></div></div>`;
   ctx.ask(c.intro);ctx.board.onclick=e=>{if(e.target.closest('#dgo')){ctx.sfx('tap');inv()}}}
  function inv(){step='inv';persist();hud();
   const pc=c.people.map((p,i)=>{const id='p'+i,has=got.has(id);return `<button class="ldp${has?' got':''}${need.includes(id)?' key':''}" data-id="${id}">${avatar(p)}<b>${esc(p.n)}</b><span class="ldsay">${has?esc(p.say):'눌러서 이야기 듣기'}</span></button>`}).join('');
   const ev=c.evidence.map((e,i)=>{const id='e'+i,has=got.has(id);return `<button class="lde${has?' got':''}" data-id="${id}" style="--x:${10+(i%4)*24}%;--y:${i<4?18:58}%" aria-label="${esc(e.n)} 조사하기"><span class="lde-ic">${LEARN.img(`det.ev.${c.id}.${i}`,e.e)}</span>${has?'<span class="lde-ok">✔</span>':'<span class="lde-q">?</span>'}</button>`}).join('');
   ctx.board.innerHTML=`<div class="ldinv"><section><h3>👥 등장인물 조사</h3><div class="ldppl">${pc}</div></section>
    <section><h3>🔎 현장 조사</h3><div class="ldfield">${scene()}${ev}</div><div id="dpop" class="ldpop" hidden></div></section>
    <div class="row"><button class="go alt" id="dnote">📒 사건수첩 (${got.size})</button><button class="go" id="dthink"${haveAll()?'':' disabled'}>🧠 추리하기</button></div>
    ${haveAll()?'':`<p class="note2">꼭 필요한 단서를 모두 모으면 추리할 수 있어요. (${need.filter(n=>got.has(n)).length}/${need.length})</p>`}</div>`;
   ctx.ask(haveAll()?'단서를 다 모았어! 사건수첩을 보고 추리해 볼까?':'인물을 눌러 이야기를 듣고, 현장의 물건을 눌러 증거를 모아요.');
   ctx.board.onclick=e=>{
    const p=e.target.closest('.ldp');if(p){const i=+p.dataset.id.slice(1),x=c.people[i];const nw=!got.has(p.dataset.id);got.add(p.dataset.id);persist();ctx.sfx(nw?'ok':'tap');ctx.ask(`${x.n}: “${x.say}”`);if(nw)LEARN.fxAt(p);inv();return}
    const d=e.target.closest('.lde');if(d){const i=+d.dataset.id.slice(1),x=c.evidence[i];const nw=!got.has(d.dataset.id);got.add(d.dataset.id);persist();ctx.sfx(nw?'ok':'tap');
     inv();const pop=$('#dpop');pop.hidden=false;pop.innerHTML=`<b>${x.e} ${esc(x.n)}</b><p>${esc(x.desc)}</p>${x.map?mapHtml(x.map):''}<button class="ibtn" id="dpopx">닫기</button>`;ctx.ask(`${x.n}. ${x.desc}`);if(nw)LEARN.goldBurst(innerWidth/2,innerHeight/2,10);return}
    if(e.target.closest('#dpopx')){$('#dpop').hidden=true;return}
    if(e.target.closest('#dnote')){note();return}
    if(e.target.closest('#dthink')&&haveAll()){ctx.sfx('tap');note(true)}
   }}
  const $=s=>ctx.board.querySelector(s);
  function mapHtml(m){return `<div class="lpath ldmap" style="--n:${m.n}">${Array.from({length:m.n*m.n},(_,k)=>{const x=k%m.n,y=Math.floor(k/m.n),q=m.cells.find(z=>z[0]===x&&z[1]===y);return `<i>${q?`${q[2]}<small>${esc(q[3])}</small>`:''}</i>`}).join('')}</div>`}
  function note(go){step='note';persist();
   const items=[...got].sort().map(id=>{const i=+id.slice(1);if(id[0]==='p'){const p=c.people[i];return `<li>${p.e} <b>${esc(p.n)}</b>: “${esc(p.say)}”</li>`}const x=c.evidence[i];return `<li>${x.e} <b>${esc(x.n)}</b>: ${esc(x.desc)}${x.map?mapHtml(x.map):''}</li>`}).join('');
   ctx.board.innerHTML=`<div class="ldnote"><h3>📒 사건수첩 · ${esc(c.title)}</h3><ul>${items||'<li>아직 모은 단서가 없어요.</li>'}</ul>
    <p class="note2">${haveAll()?'필요한 단서를 모두 모았어요. 의심은 빼고, 확인된 증거만 보고 추리해요.':'아직 모으지 못한 중요한 단서가 있어요.'}</p>
    <div class="row"><button class="go alt" id="dback">← 조사로</button><button class="go" id="dthink"${haveAll()?'':' disabled'}>🧠 추리하기</button></div></div>`;
   ctx.ask(go?'사건수첩을 정리했어. 단서를 다시 읽고 추리해 봐!':'사건수첩이에요.');
   ctx.board.onclick=e=>{if(e.target.closest('#dback'))inv();if(e.target.closest('#dthink')&&haveAll())think()}}
  let order=null;
  function think(){step='think';persist();hud();
   const isOrder=c.kind==='order';if(isOrder&&!order)order=shuffle(c.items.slice());let picked=[];
   ctx.board.innerHTML=`<div class="ldthink"><h3>🧠 추리 ${tries?'(두 번째 도전)':''}</h3><p class="lqp">${esc(c.q)}</p>
    ${isOrder?`<div class="lord" id="dord"></div><div class="lchips">${order.map((t,k)=>`<button class="lchip" data-k="${k}">${esc(t)}</button>`).join('')}</div><div class="row"><button class="go alt" id="dundo">하나 빼기</button><button class="go" id="dok" disabled>확인</button></div>`
    :`<div class="lch">${c.choices.map((t,k)=>`<button class="lc" data-k="${k}">${esc(t)}</button>`).join('')}</div>`}
    <div class="row"><button class="small" id="dnote2">📒 사건수첩 다시 보기</button></div><div id="dfb"></div></div>`;
   ctx.ask(c.q);
   ctx.board.onclick=e=>{
    if(e.target.closest('#dnote2')){note();return}
    if(isOrder){const ch=e.target.closest('.lchip');if(ch&&!ch.disabled){picked.push(+ch.dataset.k);ch.disabled=true;ctx.sfx('tap');upd();return}
     if(e.target.closest('#dundo')){const k=picked.pop();if(k!=null)ctx.board.querySelector(`.lchip[data-k="${k}"]`).disabled=false;upd();return}
     if(e.target.closest('#dok')){const got2=picked.map(k=>order[k]);judge(got2.join('|')===c.items.join('|'),null)}return}
    const b=e.target.closest('.lc');if(b)judge(+b.dataset.k===c.answer,+b.dataset.k,b)};
   function upd(){$('#dord').innerHTML=picked.map(k=>`<span>${esc(order[k])}</span>`).join(' → ');$('#dok').disabled=picked.length!==order.length}
  }
  function judge(ok,k,btn){
   tries++;persist();
   if(ok){ctx.sfx('win');if(btn){btn.classList.add('right');LEARN.fxAt(btn)}solved(true);return}
   ctx.sfx('bad');if(btn){btn.classList.add('wrong');btn.insertAdjacentHTML('beforeend','<span class="lx">땡!</span>')}
   const why=k!=null&&c.wrong?c.wrong[k]:'순서가 달라요. 시간 단서를 다시 봐요.';
   if(tries<2){ctx.board.querySelector('#dfb').innerHTML=`<div class="lno"><b>✗ 아쉬워요!</b> ${esc(why)}<br>한 번 더 추리할 수 있어요.</div><div class="row"><button class="go" id="dagain">다시 추리하기</button></div>`;
    ctx.ask(`아쉬워요. ${why} 한 번 더 생각해 봐!`);ctx.board.querySelector('#dagain').onclick=()=>{order=null;think()};
    ctx.board.querySelectorAll('.lc,.lchip,#dok,#dundo').forEach(b=>b.disabled=true);return}
   solved(false,why)}
  function solved(ok,why){
   const st=grade(ok&&tries===1,hints,ok);
   const ans=c.kind==='order'?c.items.join(' → '):c.choices[c.answer];
   ctx.board.innerHTML=`<div class="ldsolve ${ok?'ok':'no'}"><span class="ldstamp ${ok?'green':'red'}">${ok?'사건 해결!':'정답 공개'}</span><h3>${ok?'🎉 ':''}정답: ${esc(ans)}</h3>
    ${ok?'':`<p class="lno">${esc(why||'')}</p>`}<div class="ldwhy"><b>해설</b><p>${esc(c.why)}</p></div><p class="note2">학습 목표: ${esc(c.goal)}</p>
    <div class="row"><button class="go" id="dfin">별 받기</button></div></div>`;
   ctx.ask((ok?'사건 해결! ':'괜찮아, 정답을 알아봐요. ')+c.why);
   ctx.board.querySelector('#dfin').onclick=()=>ctx.finish({stars:st,q:1,fc:ok&&tries===1?1:0,fin:ok?1:0,hints,tries,wrongTypes:ok&&tries===1?[]:[c.type],rightTypes:ok&&tries===1?[c.type]:[],
    detail:`${esc(c.title)} — ${ok?(tries===1?'첫 추리에 해결!':'다시 도전해서 해결!'):'다음엔 꼭 해결할 수 있어!'} · 힌트 ${hints}번<br>★3 힌트 없이 첫 추리 · ★2 힌트 1번 · ★1 재도전 또는 힌트 2번`});
  }
  ({req,intro,inv,note:()=>note(),think}[step]||req)();
  if(/bptest/.test(location.hash))window.__LDET={c,collectAll:()=>{need.forEach(n=>got.add(n));persist();inv()},think};
 }
});
})();
