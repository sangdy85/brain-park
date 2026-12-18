/* 2. 도형 탐험대 — 도형 및 공간지각력 (15단계 × 퍼즐 10개 = 150개, 데이터: learn/data/shapes.js) */
(function(){
const LEARN=window.LEARN,{esc}=LEARN.u;
const D=()=>(window.LEARN_DATA||{}).shapes||[];
const SC=()=>window.SHAPES_CORE;
const parse=s=>s.split(' ').map(p=>p.split(',').map(Number));
function grade(succ,hints){if(succ>=9&&!hints)return 3;if(succ>=7)return 2;if(succ>=5)return 1;return 0}
LEARN.shpGrade=grade;
const svgPiece=(o,cs,col)=>{const w=Math.max(...o.map(p=>p[0]))+1,h=Math.max(...o.map(p=>p[1]))+1;return `<svg width="${w*cs}" height="${h*cs}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${o.map(([x,y])=>`<rect x="${x+.05}" y="${y+.05}" width=".9" height=".9" rx=".16" fill="${col}" stroke="#2b2140" stroke-width=".08"/><rect x="${x+.18}" y="${y+.14}" width=".5" height=".14" rx=".07" fill="rgba(255,255,255,.45)"/>`).join('')}</svg>`};

LEARN.register({id:'shp',name:'도형 탐험대',area:'도형·공간',color:'#ff7a2f',levels:15,units:1,pass:1,
 unitCount:L=>D()[L-1]?1:0,
 levelName:L=>{const l=D()[L-1];return l?l.name:''},
 about:'도형 조각을 끌어다 빈 공간을 꽉 채워요! 조각을 돌리고 뒤집으면 딱 맞는 자리가 보여요.',
 rule:'한 단계에 퍼즐 10개. 9개 이상 풀고 힌트를 안 쓰면 별 3개! 시간 제한은 없어요.',
 howto:'<p>• 아래 조각을 <b>끌어서</b> 빈칸 위에 놓아요. (조각을 누른 다음 빈칸을 눌러도 돼요)</p><p>• <b>↻ 돌리기</b>로 90도 돌리고, <b>⇋ 뒤집기</b>로 좌우를 바꿔요. (뒤집기는 7단계부터)</p><p>• 놓은 조각을 누르면 다시 빼요. <b>되돌리기</b>는 방금 한 일을 취소해요.</p><p>• 바위(🪨) 칸과 공간 밖에는 놓을 수 없어요. 조각끼리 겹칠 수도 없어요.</p><p>• 빈칸을 모두 채우면 성공! 정답이 여러 개면 어떤 방법이든 맞아요.</p><p>• 별: 10개 중 9~10개 성공+힌트 안 씀 ★3, 7~8개(또는 9~10개+힌트) ★2, 5~6개 ★1</p>',
 start(ctx){
  const lv=D()[ctx.L-1];if(!lv){ctx.board.innerHTML='<p>퍼즐 데이터를 불러오지 못했어요.</p>';return}
  const s0=ctx.sess||{i:0,res:[],hints:0};
  let idx=s0.i,res=s0.res.slice(),hintsTotal=s0.hints||0;
  const persist=()=>ctx.saveSess({i:idx,res,hints:hintsTotal});
  persist();
  function hud(){ctx.hud(`<span class="chip">퍼즐 ${Math.min(idx+1,10)} / 10</span><span class="chip g">성공 ${res.filter(Boolean).length}</span><span class="chip">힌트 ${hintsTotal}</span>`)}
  function next(){if(idx>=lv.puzzles.length)return end();puzzle(lv.puzzles[idx])}
  function end(){const succ=res.filter(Boolean).length,st=grade(succ,hintsTotal);
   ctx.finish({stars:st,q:10,fc:succ,fin:succ,hints:hintsTotal,tries:10,wrongTypes:res.map((r,i)=>r?null:'퍼즐').filter(Boolean).slice(0,1),
    detail:`퍼즐 10개 중 <b>${succ}개</b> 성공 · 힌트 ${hintsTotal}번<br>★3 9~10개(힌트 없이) · ★2 7~8개 · ★1 5~6개`})}
  function puzzle(P){
   hud();
   const W=P.rows[0].length,H=P.rows.length;
   const T=SC().targetSet(P);
   const pcs=P.pieces.map((id,i)=>({i,id,o:parse(P.show[i]),at:null,col:SC().PI[id].c}));
   const undo=[];let sel=null,hintCells=null,hintBad=null,over=false,usedHint=false;
   let cs=48;
   ctx.board.innerHTML=`<div class="lshp"><div class="lgridwrap"><div class="lgrid" id="sgrid"></div></div>
    <div class="row lsact"><button class="ibtn" id="sundo">↶ 되돌리기</button><button class="ibtn" id="sclear">모두 빼기</button><button class="ibtn r" id="sskip">건너뛰기</button></div>
    <div class="ltray" id="stray"></div></div>`;
   const grid=ctx.board.querySelector('#sgrid'),tray=ctx.board.querySelector('#stray');
   const fit=()=>{const avail=Math.min((ctx.board.clientWidth||600)-60,620);cs=Math.max(30,Math.min(64,Math.floor(avail/W)))};fit();
   const owner=()=>{const m={};pcs.forEach(p=>{if(p.at)p.o.forEach(([x,y])=>{m[(x+p.at[0])+','+(y+p.at[1])]=p.i})});return m};
   function check(p,x,y){const m=owner();for(const [cx,cy] of p.o){const k=(cx+x)+','+(cy+y),ch=(P.rows[cy+y]||'')[cx+x];
     if(ch==='x')return '바위 위에는 놓을 수 없어요.';if(!T.has(k))return '공간 밖으로 나가요. 다른 자리를 찾아봐!';if(m[k]!==undefined&&m[k]!==p.i)return '다른 조각과 겹쳐요!'}return ''}
   function draw(){
    const m=owner();grid.style.setProperty('--w',W);grid.style.setProperty('--cs',cs+'px');
    let h='';for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=x+','+y,ch=P.rows[y][x];
     if(m[k]!==undefined){const p=pcs[m[k]];h+=`<i class="fill${hintBad===p.i?' bad':''}" data-p="${p.i}" style="background:${p.col}"></i>`}
     else if(ch==='x')h+=`<i class="rock">${LEARN.img('shp.rock','🪨')}</i>`;
     else if(ch==='#')h+=`<i class="hole${hintCells&&hintCells.has(k)?' hint':''}" data-c="${x},${y}"${hintCells&&hintCells.has(k)?` style="--hc:${hintCells.col}"`:''}></i>`;
     else h+='<i class="out"></i>'}
    grid.innerHTML=h;
    const tc=Math.max(16,Math.min(26,Math.round(cs*.5)));
    tray.innerHTML=pcs.map(p=>`<div class="ltp${p.at?' used':''}${sel===p.i?' sel':''}${hintCells&&hintCells.pi===p.i?' hint':''}"><button class="lpc" data-i="${p.i}" aria-label="${esc(SC().PI[p.id].n)} 조각">${svgPiece(p.o,tc,p.col)}</button><span class="lpn">${esc(SC().PI[p.id].n)}</span>
     <span class="lpb"><button class="ibtn" data-r="${p.i}" aria-label="돌리기"${p.at?' disabled':''}>↻</button>${lv.flip?`<button class="ibtn" data-f="${p.i}" aria-label="뒤집기"${p.at?' disabled':''}>⇋</button>`:''}</span></div>`).join('');
   }
   draw();
   ctx.ask(idx===0?`퍼즐 ${idx+1}번! 조각 ${pcs.length}개로 빈칸을 꽉 채워봐.`:`퍼즐 ${idx+1}번! 할 수 있어!`);
   ctx.hint(()=>{if(over)return;
    hintsTotal++;usedHint=true;persist();hud();
    const placed=pcs.filter(p=>p.at).map(p=>({i:p.i,cells:p.o.map(([x,y])=>[x+p.at[0],y+p.at[1]])}));
    let r=SC().solve(P,P.pieces,{flip:lv.flip,placed,limit:1,maxNodes:3e5});
    if(!r.sols.length){ // 놓은 조각 중 길을 막는 조각 찾기
     for(const p of placed){const r2=SC().solve(P,P.pieces,{flip:lv.flip,placed:placed.filter(q=>q!==p),limit:1,maxNodes:2e5});if(r2.sols.length){hintBad=p.i;draw();ctx.ask('빨갛게 깜박이는 조각이 길을 막고 있어. 그 조각을 빼 볼까?');ctx.later(()=>{hintBad=null;draw()},3000);return}}
     ctx.ask('놓은 조각을 모두 빼고 다시 해 볼까?');return}
    const s=r.sols[0].find(x=>!placed.some(q=>q.i===x.i));if(!s)return;
    hintCells=new Set(s.cells.map(p=>p.join(',')));hintCells.col=pcs[s.i].col;hintCells.pi=s.i;
    pcs[s.i].o=SC().nrm(s.cells);draw();
    ctx.ask(`반짝이는 칸에 ${SC().PI[pcs[s.i].id].n} 조각이 들어가! 조각 방향도 맞춰 놨어.`);ctx.later(()=>{hintCells=null;draw()},3500)});
   function place(p,x,y){const err=check(p,x,y);if(err){ctx.sfx('bad');ctx.ask(err,true);LEARN.speak(err);return false}
    p.at=[x,y];undo.push({t:'place',i:p.i});sel=null;ctx.sfx('ok');draw();solved();return true}
   function solved(){const m=owner();if(Object.keys(m).length!==T.size||over)return;over=true;
    res.push(1);idx++;persist();ctx.sfx('win');LEARN.goldBurst(innerWidth/2,grid.getBoundingClientRect().top+grid.offsetHeight/2,26);
    grid.classList.add('done');ctx.ask(['완성! 빈칸을 꽉 채웠어!','딱 맞았어! 멋져!','최고의 탐험가야!'][idx%3]);ctx.later(next,1400)}
   ctx.board.onclick=e=>{
    if(over)return;
    const r=e.target.closest('[data-r]');if(r){const p=pcs[+r.dataset.r];if(!p.at){p.o=SC().rot(p.o);ctx.sfx('flip');draw()}return}
    const f=e.target.closest('[data-f]');if(f){const p=pcs[+f.dataset.f];if(!p.at){p.o=SC().flp(p.o);ctx.sfx('flip');draw()}return}
    const fl=e.target.closest('.fill');if(fl){const p=pcs[+fl.dataset.p];undo.push({t:'remove',i:p.i,at:p.at,o:p.o});p.at=null;ctx.sfx('flip');draw();return}
    const hole=e.target.closest('.hole');if(hole&&sel!=null){const [x,y]=hole.dataset.c.split(',').map(Number),p=pcs[sel];const [ax,ay]=p.o[0];place(p,x-ax,y-ay);return}
    if(e.target.closest('#sundo')){const u=undo.pop();if(!u)return;const p=pcs[u.i];if(u.t==='place')p.at=null;else{p.o=u.o;if(!check(Object.assign({},p,{o:u.o}),u.at[0],u.at[1]))p.at=u.at}ctx.sfx('flip');draw();return}
    if(e.target.closest('#sclear')){pcs.forEach(p=>{if(p.at){undo.push({t:'remove',i:p.i,at:p.at,o:p.o});p.at=null}});draw();return}
    if(e.target.closest('#sskip')){if(!confirmSkip())return;over=true;res.push(0);idx++;persist();
     pcs.forEach(p=>p.at=null);P.sol.forEach(s=>{const [i,cells]=s.split(':');const c=parse(cells),p=pcs[+i];p.o=SC().nrm(c);p.at=[Math.min(...c.map(q=>q[0])),Math.min(...c.map(q=>q[1]))]});
     draw();ctx.ask('이렇게 채우는 방법도 있어. 다음 퍼즐로 가자!');ctx.later(next,2600);return}
   };
   let skipArm=0;function confirmSkip(){if(Date.now()-skipArm<4000)return true;skipArm=Date.now();ctx.ask('정말 건너뛸까? 한 번 더 누르면 건너뛰어요. 힌트를 써 봐도 좋아!');return false}
   // 끌어서 놓기 (마우스·터치)
   const down=e=>{
    const b=e.target.closest('.lpc');if(!b||over)return;const p=pcs[+b.dataset.i];if(p.at)return;
    e.preventDefault();const sx=e.clientX,sy=e.clientY;let gh=null;
    const mv=ev=>{if(!gh&&Math.hypot(ev.clientX-sx,ev.clientY-sy)>8){gh=document.createElement('div');gh.className='ghost';gh.innerHTML=svgPiece(p.o,cs,p.col);document.body.appendChild(gh)}
     if(gh){const w=Math.max(...p.o.map(q=>q[0]))+1,h=Math.max(...p.o.map(q=>q[1]))+1;gh.style.left=(ev.clientX-w*cs/2)+'px';gh.style.top=(ev.clientY-h*cs/2-cs*.7)+'px'}};
    const up=()=>{stop();
     if(!gh){sel=sel===p.i?null:p.i;ctx.sfx('tap');draw();if(sel!=null)ctx.ask('이제 놓을 빈칸을 눌러요. 조각 맨 윗줄 왼쪽 칸이 그 자리에 놓여요.',true);return}
     const r=gh.getBoundingClientRect(),g=grid.getBoundingClientRect();gh.remove();gh=null;
     const x=Math.round((r.left-g.left)/cs),y=Math.round((r.top-g.top)/cs);
     if(r.right<g.left||r.left>g.right||r.bottom<g.top||r.top>g.bottom){ctx.sfx('flip');return}
     place(p,x,y)};
    const stop=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up)};
    addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
    ctx.onLeave(()=>{stop();if(gh)gh.remove()});
   };
   ctx.board.onpointerdown=down;
   const rs=()=>{fit();draw()};addEventListener('resize',rs);ctx.onLeave(()=>removeEventListener('resize',rs));
   if(/bptest/.test(location.hash))window.__LSHP={P,pcs,place,draw,solveNow:()=>{const r=SC().solve(P,P.pieces,{flip:lv.flip,limit:1});r.sols[0].forEach(s=>{const p=pcs[s.i];p.o=SC().nrm(s.cells);place(p,Math.min(...s.cells.map(q=>q[0])),Math.min(...s.cells.map(q=>q[1])))})}};
  }
  next();
 }
});
})();
