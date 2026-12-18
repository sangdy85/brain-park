/* 두뇌 RPG 리뉴얼 (Phase 25) · 미니게임 8종 화면 (전투 화면 위에 겹쳐서 실행, 다른 화면으로 이동하지 않음)
   - 규칙·문제·정답·시간은 rpg2/minigames.js(MG)가 정한다. 여기서는 보여 주고 입력만 받는다.
   - 순서: 안내(시간 안 흐름) → [시작] → (외우기) → 답하기(제한 시간) → 결과 1번 → 닫기
   BP2.MGUI.play(host, problem, opt) → Promise<'success'|'fail'|'timeout'> */
(function(root){
'use strict';
const BP2=root.BP2,MG=BP2.MG,D=BP2.DATA;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HOW={
 memory:'그림 위치를 10초 동안 외워요. 카드가 뒤집히면 나온 그림이 있던 카드를 골라요. 기회는 1번!',
 numseq:'숫자를 10초 동안 외워요. 숫자가 숨으면 10초 안에 순서대로 눌러요.',
 arith:'계산해서 답을 눌러요. 10초!',
 pattern:'규칙을 찾아 빈칸에 들어갈 수를 눌러요.',
 balance:'목표 무게와 같아지도록 무게추를 저울에 올려요. 무게추는 한 번씩만 쓸 수 있고, 합계는 보이지 않아요. 저울 기울기를 보세요!',
 shapefit:'조각을 골라 빈칸에 놓아요. ⟳로 돌릴 수 있어요. 빈틈없이 채우면 성공!',
 tangram:'칠교 조각을 골라 그림자에 놓아요. ⟳ 돌리기, ⇋ 뒤집기. 빈틈없이 채우면 성공!',
 rulefind:'규칙에 맞는 그림을 골라요. 기회는 1번!'};

/* ---------- 규칙 찾기 그림 (직접 만든 단순 도형) ---------- */
const COL={red:'#e5484d',blue:'#1d8fef',green:'#16a463',yellow:'#ffcf4a',purple:'#7b5cff',orange:'#ff7a2f'};
const PATH={circle:'M50 14a36 36 0 1 0 .1 0z',square:'M18 18h64v64H18z',triangle:'M50 12L88 84H12z',star:'M50 8l11 27 29 2-22 19 7 29-25-16-25 16 7-29L10 37l29-2z',
 heart:'M50 86C12 60 10 34 28 24c12-7 20 0 22 8 2-8 10-15 22-8 18 10 16 36-22 62z',diamond:'M50 8l36 42-36 42-36-42z',moon:'M64 10a40 40 0 1 0 22 62A32 32 0 1 1 64 10z',drop:'M50 8C66 34 80 50 80 64a30 30 0 0 1-60 0c0-14 14-30 30-56z'};
let pid=0;
function figSvg(f,big){if(f.icon)return `<span class="r2-ic">${f.icon}</span>`;const id='p'+(pid++),c=COL[f.c]||'#888';
 const fill=f.p==='stripe'?`url(#${id})`:f.p==='dot'?`url(#${id})`:c;
 const pat=f.p==='stripe'?`<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#fff"/><rect width="5" height="10" fill="${c}"/></pattern>`:
  f.p==='dot'?`<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#fff"/><circle cx="6" cy="6" r="3.6" fill="${c}"/></pattern>`:'';
 const sc=[.45,.62,.8,1][(f.z||2)-1]||.62,n=f.n||1;
 const one=(tx,ty,s)=>`<g transform="translate(${tx} ${ty}) scale(${s}) rotate(${f.r||0} 50 50)"><path d="${PATH[f.s]||PATH.circle}" fill="${fill}" stroke="#2b2140" stroke-width="${6/Math.max(.4,s)}" stroke-linejoin="round"/></g>`;
 let body='';if(n===1)body=one(50-50*sc,50-50*sc,sc);else{const cols=n<=2?2:n<=4?2:3,rows=Math.ceil(n/cols),s=Math.min(.9/cols,.9/rows);for(let i=0;i<n;i++){const cx=(i%cols+.5)*100/cols,cy=(Math.floor(i/cols)+.5)*100/rows;body+=one(cx-50*s,cy-50*s,s)}}
 return `<svg viewBox="0 0 100 100" class="r2-fig${big?' big':''}" aria-label="${esc((MG.RF_COL_N[f.c]||'')+' '+(MG.RF_SHAPE_N[f.s]||''))}"><defs>${pat}</defs>${body}</svg>`}

/* ---------- 숫자 패드 ---------- */
function pad(withOk){return `<div class="r2-pad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button data-k="${n}">${n}</button>`).join('')}<button data-k="del" class="del">지우기</button><button data-k="0">0</button>${withOk?'<button data-k="ok" class="ok">확인</button>':'<span></span>'}</div>`}

/* ---------- 도형·칠교 공통: 조각 고르기 → 돌리기 → 칸 누르면 놓기 ---------- */
const nrm=c=>{const mx=Math.min(...c.map(p=>p[0])),my=Math.min(...c.map(p=>p[1]));return c.map(p=>[p[0]-mx,p[1]-my].concat(p.slice(2)))};
function centerOn(cells,cx,cy){const n=nrm(cells),w=Math.max(...n.map(p=>p[0]))+1,h=Math.max(...n.map(p=>p[1]))+1,ox=cx-Math.floor((w-1)/2),oy=cy-Math.floor((h-1)/2);return n.map(p=>[p[0]+ox,p[1]+oy].concat(p.slice(2)))}
// 칠교 칸 하나의 삼각형 4개 (위·오른·아래·왼) 꼭짓점
const TRI=(x,y,q,s)=>{const X=x*s,Y=y*s,C=[X+s/2,Y+s/2],P=[[X,Y],[X+s,Y],[X+s,Y+s],[X,Y+s]];const a=P[q],b=P[(q+1)%4];return `${a[0]},${a[1]} ${b[0]},${b[1]} ${C[0]},${C[1]}`};

function play(host,p,opt){opt=opt||{};return new Promise(resolve=>{
 const box=document.createElement('div');box.className='r2-mg';box.setAttribute('role','dialog');box.setAttribute('aria-label',D.GAMES[p.game].n);
 const skill=opt.skill;
 box.innerHTML=`<div class="r2-mgbox"><div class="r2-mghead"><b class="jua">${esc(D.GAMES[p.game].n)}</b>${skill?`<span class="r2-tag">${esc(D.CATS[skill.cat].n)} · ${esc(skill.n)}</span>`:''}</div>
  <div class="r2-timer" aria-hidden="true"><i></i></div><div class="r2-mgbody"></div></div>`;
 host.appendChild(box);
 const body=box.querySelector('.r2-mgbody'),bar=box.querySelector('.r2-timer i');
 let iv=0,closed=false;
 const run=MG.createRun(p,{onResult:res=>{clearInterval(iv);showResult(res)}});
 if(root.__R2TEST)root.__r2run=run;
 function close(res){if(closed)return;closed=true;clearInterval(iv);box.remove();resolve(res)}
 // Phase 27.5-6: 미니게임 도중 화면을 떠나면 타이머를 멈추고 결과를 돌려주지 않는다 (stale callback 방지)
 if(root.BP&&root.BP.onLeave)root.BP.onLeave(()=>{if(closed)return;closed=true;clearInterval(iv);box.remove();resolve('cancel')});   // 'cancel': 전투가 실패로 처리하지 않는다
 function showResult(res){const t={success:['성공!','#16a463'],fail:['아쉬워요','#e5484d'],timeout:['시간이 다 됐어요','#e5484d']}[res];
  const pen=box.querySelector('.r2-res');if(pen)pen.remove();const d=document.createElement('div');d.className='r2-res';d.style.setProperty('--c',t[1]);d.innerHTML=`<b class="jua">${t[0]}</b>`;box.querySelector('.r2-mgbox').appendChild(d);
  reveal(res);setTimeout(()=>close(res),opt.fast?60:1100)}
 /* 안내 화면: 시작을 누르기 전에는 시간이 흐르지 않는다 */
 body.innerHTML=`<p class="r2-how">${esc(HOW[p.game])}</p><p class="r2-lim">${p.limit.show?`외우기 ${p.limit.show/1000}초 · `:''}제한 시간 ${p.limit.answer/1000}초${p.limit.provisional?' (임시)':''}</p><button class="go" id="r2go">시작!</button>`;
 body.querySelector('#r2go').onclick=()=>{run.start();render();iv=setInterval(tick,100);tick()};
 let lastPhase='';
 function tick(){const ph=run.tick();if(ph==='done')return;const lim=ph==='show'?p.limit.show:p.limit.answer;bar.style.width=(run.left()/lim*100)+'%';bar.parentNode.classList.toggle('show',ph==='show');
  if(ph!==lastPhase){lastPhase=ph;render()}}
 let reveal=()=>{};
 /* ---------- 게임별 화면 ---------- */
 const R={
  memory(){const q=p.q,show=run.phase==='show';
   body.innerHTML=`<p class="r2-ask">${show?'그림을 외워요!':`<span class="r2-target">${q.target}</span> 이 그림은 어디 있었을까?`}</p>
    <div class="r2-cards n${q.cards.length}">${q.cards.map((c,i)=>`<button class="r2-card${show?' up':''}" data-i="${i}" ${show?'disabled':''}>${show?c:'?'}</button>`).join('')}</div>`;
   body.onclick=e=>{const b=e.target.closest('.r2-card');if(!b||run.phase!=='answer')return;const i=+b.dataset.i;b.classList.add('up');b.textContent=q.cards[i];b.classList.add(run.submit(i)?'good':'bad');body.onclick=null};
   reveal=()=>{body.querySelectorAll('.r2-card').forEach((b,i)=>{if(i===p.a){b.classList.add('up','ans');b.textContent=q.cards[i]}})}},
  numseq(){const q=p.q,show=run.phase==='show';
   if(show){body.innerHTML=`<p class="r2-ask">숫자를 순서대로 외워요!</p><div class="r2-digits">${q.digits.map(d=>`<b>${d}</b>`).join('')}</div>`;return}
   const inp=[];const draw=()=>{body.querySelector('.r2-slots').innerHTML=Array.from({length:q.len},(_,i)=>`<b class="${i<inp.length?'on':''}">${i<inp.length?inp[i]:''}</b>`).join('')};
   body.innerHTML=`<p class="r2-ask">순서대로 눌러요 (${q.len}개)</p><div class="r2-slots r2-digits"></div>${pad(false)}`;draw();
   body.onclick=e=>{const b=e.target.closest('[data-k]');if(!b||run.phase!=='answer')return;const k=b.dataset.k;if(k==='del')inp.pop();else if(inp.length<q.len)inp.push(+k);draw();if(inp.length===q.len){run.submit(inp.slice())}};
   reveal=()=>{const d=document.createElement('p');d.className='r2-ans';d.textContent='정답: '+p.a.join(' ');body.appendChild(d)}},
  arith(){numberAnswer(`<div class="r2-expr jua">${esc(p.q.text)} = ?</div>`)},
  pattern(){numberAnswer(`<div class="r2-seq jua">${p.q.seq.map(v=>v==null?'<b class="blank">?</b>':`<b>${v}</b>`).join('<i>,</i>')}</div>`)},
  /* 저울 맞추기 (Phase 26): 목표·무게추 숫자만 보이고, 고른 무게추 합계와 차이는 숫자로 보이지 않는다 (기울기로만) */
  balance(){const q=p.q,sel=[];
   const draw=()=>{const sum=sel.reduce((a,i)=>a+q.weights[i],0),d=q.target-sum,tilt=d===0?0:Math.sign(d)*Math.min(14,4+Math.abs(d)/Math.max(1,q.target)*24);
    body.querySelector('.r2-beam').style.transform=`rotate(${-tilt}deg)`;
    body.querySelector('.r2-onpan').innerHTML=sel.length?sel.map(i=>`<button class="r2-pw" data-i="${i}" aria-label="${q.weights[i]} 빼기">${q.weights[i]}</button>`).join(''):'<small>무게추를 올려요</small>';
    body.querySelectorAll('.r2-w').forEach(b=>{const on=sel.includes(+b.dataset.i);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})};
   body.innerHTML=`<div class="r2-scale"><div class="r2-beam"><span class="pan l"><b class="jua">${q.target}</b><small>목표 무게</small></span><span class="pan r"><span class="r2-onpan"></span></span></div><div class="r2-post"></div></div>
    <p class="r2-bhint">저울이 똑바로 서면 성공! 올린 무게추를 다시 누르면 내려요.</p>
    <div class="r2-ws">${q.weights.map((w,i)=>`<button class="r2-w" data-i="${i}" aria-pressed="false">${w}</button>`).join('')}</div>`;draw();
   body.onclick=e=>{const b=e.target.closest('.r2-w,.r2-pw');if(!b||run.phase!=='answer')return;const i=+b.dataset.i,k=sel.indexOf(i);
    if(k>=0)sel.splice(k,1);else if(!b.classList.contains('r2-pw'))sel.push(i);draw();run.progress(sel.slice())}},
  shapefit(){puzzle('fit')},tangram(){puzzle('tan')},
  rulefind(){const q=p.q;
   const top=q.cards?`<div class="r2-two">${q.cards.map(c=>`<div class="r2-rcard">${c.map(i=>`<span class="r2-ic">${i}</span>`).join('')}</div>`).join('')}</div>`:
    q.seq?`<div class="r2-rseq">${q.seq.map(f=>figSvg(f)).join('')}${q.type==='same'?'':'<span class="r2-q jua">?</span>'}</div>`:'';
   body.innerHTML=`<p class="r2-ask">${esc(q.prompt)}</p>${top}<div class="r2-opts n${q.opts.length}">${q.opts.map((o,i)=>`<button class="r2-opt" data-i="${i}">${figSvg(o)}</button>`).join('')}</div>`;
   body.onclick=e=>{const b=e.target.closest('.r2-opt');if(!b||run.phase!=='answer')return;b.classList.add(run.submit(+b.dataset.i)?'good':'bad');body.onclick=null};
   reveal=()=>{body.querySelectorAll('.r2-opt').forEach((b,i)=>{if(MG.fKey(q.opts[i])===p.a)b.classList.add('ans')})}}};
 function numberAnswer(head){let v='';const draw=()=>{body.querySelector('.r2-inp').textContent=v||' '};
  body.innerHTML=`${head}<div class="r2-inp jua"></div>${pad(true)}`;draw();
  body.onclick=e=>{const b=e.target.closest('[data-k]');if(!b||run.phase!=='answer')return;const k=b.dataset.k;
   if(k==='del')v=v.slice(0,-1);else if(k==='ok'){if(v!=='')run.submit(+v)}else if(v.length<4)v+=k;draw()};
  reveal=()=>{const d=document.createElement('p');d.className='r2-ans';d.textContent='정답: '+p.a;body.appendChild(d)}}
 /* 도형 맞추기·칠교 */
 function puzzle(kind){const q=p.q,tan=kind==='tan',S=tan?(q.W>5||q.H>5?40:52):(Math.max(q.W,q.H)>4?54:62);
  const cur=q.pieces.map(pc=>pc.cells.map(c=>c.slice()));   // 조각마다 지금 방향
  const placed={};let selI=null;
  const rot=i=>{cur[i]=tan?MG.tRot(cur[i]):nrm(cur[i].map(([x,y])=>[-y,x]))};
  const flip=i=>{if(tan&&q.pieces[i].flip)cur[i]=MG.tFlip(cur[i])};
  const list=()=>Object.entries(placed).map(([i,cells])=>({i:+i,cells}));
  const ok=(i,cells)=>{const others=list().filter(pl=>pl.i!==i);return tan?MG.tanPlacementOk(p,others.concat([{i,cells}])):MG.fitPlacementOk(p,others.concat([{i,cells}]))};
  function pieceSvg(i,cells,s){if(tan){const n=MG.tNorm(cells),w=Math.max(...n.map(c=>c[0]))+1,h=Math.max(...n.map(c=>c[1]))+1;
    return `<svg viewBox="-2 -2 ${w*s+4} ${h*s+4}" width="${w*s+4}" height="${h*s+4}">${n.map(([x,y,qq])=>`<polygon points="${TRI(x,y,qq,s)}" fill="${q.pieces[i].col}" stroke="${q.pieces[i].col}" stroke-width="1"/>`).join('')}</svg>`}
   const n=nrm(cells),w=Math.max(...n.map(c=>c[0]))+1,h=Math.max(...n.map(c=>c[1]))+1;
   return `<svg viewBox="-2 -2 ${w*s+4} ${h*s+4}" width="${w*s+4}" height="${h*s+4}">${n.map(([x,y])=>`<rect x="${x*s+1}" y="${y*s+1}" width="${s-2}" height="${s-2}" rx="5" fill="${q.pieces[i].col}" stroke="#2b2140" stroke-width="2.5"/>`).join('')}</svg>`}
  function draw(){const W=q.W*S,H=q.H*S;let g='';
   // 조각을 들고 있을 때는 놓인 조각이 누름을 가로채지 않게 (칸에 놓기 우선)
   const pe=selI==null?'':' pointer-events="none"';
   if(tan){const tset=new Set(q.target.map(c=>c.join(',')));
    for(let y=0;y<q.H;y++)for(let x=0;x<q.W;x++){g+=`<rect class="r2-hit" data-x="${x}" data-y="${y}" x="${x*S}" y="${y*S}" width="${S}" height="${S}" fill="transparent"/>`;
     for(let qq=0;qq<4;qq++)if(tset.has(x+','+y+','+qq))g+=`<polygon points="${TRI(x,y,qq,S)}" fill="#3d3456" stroke="#3d3456" stroke-width="1" pointer-events="none"/>`}
    // 경계선 안내 (6세 전부, 7세 일부)
    q.guide.forEach(gi=>{const sol=p.a.find(s=>s.i===gi);if(sol)sol.cells.forEach(([x,y,qq])=>{g+=`<polygon points="${TRI(x,y,qq,S)}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1" pointer-events="none"/>`});
     if(sol)g+=outline(sol.cells,S,'rgba(255,255,255,.85)')});
    g+=outline(q.target,S,'#ffcf4a');
    list().forEach(pl=>{pl.cells.forEach(([x,y,qq])=>{g+=`<polygon class="r2-pl" data-i="${pl.i}" points="${TRI(x,y,qq,S)}" fill="${q.pieces[pl.i].col}" stroke="${q.pieces[pl.i].col}" stroke-width="1"${pe}/>`});g+=outline(pl.cells,S,'#2b2140')})}
   else{for(let y=0;y<q.H;y++)for(let x=0;x<q.W;x++)g+=`<rect class="r2-hit" data-x="${x}" data-y="${y}" x="${x*S+2}" y="${y*S+2}" width="${S-4}" height="${S-4}" rx="6" fill="#3d3456" stroke="#ffcf4a" stroke-width="2" stroke-dasharray="5 4"/>`;
    list().forEach(pl=>pl.cells.forEach(([x,y])=>{g+=`<rect class="r2-pl" data-i="${pl.i}" x="${x*S+2}" y="${y*S+2}" width="${S-4}" height="${S-4}" rx="6" fill="${q.pieces[pl.i].col}" stroke="#2b2140" stroke-width="3"${pe}/>`}))}
   body.innerHTML=`<p class="r2-ask">${selI==null?'조각을 골라요':'놓을 곳을 눌러요'}</p><div class="r2-board"><svg viewBox="-4 -4 ${W+8} ${H+8}" width="${W+8}" height="${H+8}" class="r2-psvg">${g}</svg></div>
    <div class="r2-tray">${q.pieces.map((pc,i)=>placed[i]?'':`<button class="r2-piece${selI===i?' sel':''}" data-p="${i}" data-k="${esc(tan?MG.tKey(cur[i]):root.SHAPES_CORE.key(root.SHAPES_CORE.nrm(cur[i])))}" aria-label="${esc(pc.n||pc.id)}">${pieceSvg(i,cur[i],tan?22:24)}</button>`).join('')}</div>
    <div class="r2-tools"><button class="go alt" data-t="rot" ${selI==null?'disabled':''}>⟳ 돌리기</button>${tan?`<button class="go alt" data-t="flip" ${selI==null||!q.pieces[selI].flip?'disabled':''}>⇋ 뒤집기</button>`:''}</div>`}
  body.onclick=e=>{if(run.phase!=='answer')return;
   const pc=e.target.closest('.r2-piece');if(pc){const i=+pc.dataset.p;selI=selI===i?null:i;draw();return}
   const t=e.target.closest('[data-t]');if(t&&selI!=null){if(t.dataset.t==='rot')rot(selI);else flip(selI);draw();return}
   const pl=e.target.closest('.r2-pl');if(pl){delete placed[+pl.dataset.i];selI=+pl.dataset.i;draw();return}
   const h=e.target.closest('.r2-hit');if(h&&selI!=null){const cells=centerOn(cur[selI],+h.dataset.x,+h.dataset.y);
    // 칸 안에 딱 맞지 않으면 주변으로 조금 옮겨 본다 (아이가 정확히 가운데를 누르지 않아도 되게)
    let fit=null;for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const c2=cells.map(c=>[c[0]+dx,c[1]+dy].concat(c.slice(2)));if(ok(selI,c2)){fit=c2;break}}
    if(!fit){h.closest('.r2-board').classList.remove('nope');void h.getBoundingClientRect();h.closest('.r2-board').classList.add('nope');return}
    placed[selI]=fit;selI=null;draw();run.progress(list())}};
  draw();
  reveal=res=>{if(res==='success')return;p.a.forEach(s=>{placed[s.i]=s.cells});selI=null;draw();body.querySelector('.r2-ask').textContent='이렇게 놓으면 돼요'}}
 function outline(cells,s,col,extra){// 겉 테두리: 이웃 삼각형과 맞닿지 않은 변만 그린다
  if(!tanCells(cells))return '';const set=new Set(cells.map(c=>c.join(',')));let d='';
  cells.forEach(([x,y,q])=>{const X=x*s,Y=y*s,P=[[X,Y],[X+s,Y],[X+s,Y+s],[X,Y+s]],C=[X+s/2,Y+s/2];const a=P[q],b=P[(q+1)%4];
   const nb=[[x,y-1,2],[x+1,y,3],[x,y+1,0],[x-1,y,1]][q];if(!set.has(nb.join(',')))d+=`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
   if(!set.has([x,y,(q+3)%4].join(',')))d+=`M${a[0]} ${a[1]}L${C[0]} ${C[1]}`;if(!set.has([x,y,(q+1)%4].join(',')))d+=`M${b[0]} ${b[1]}L${C[0]} ${C[1]}`});
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" pointer-events="none"/>`}
 const tanCells=c=>c.length&&c[0].length===3;
 function render(){if(run.phase==='done')return;R[p.game]()}
 if(opt.autoStart)body.querySelector('#r2go').click();
})}
const API={play,figSvg};
BP2.MGUI=API;
})(window);
