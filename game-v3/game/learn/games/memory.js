/* 1. 짝꿍 카드 뒤집기 — 기억력 (15단계, 카드 6~34장) */
(function(){
const LEARN=window.LEARN,{esc,shuffle}=LEARN.u;
const SH=(d,c)=>`<svg viewBox="0 0 100 100" class="lshape"><path d="${d}" fill="${c}" stroke="#2b2140" stroke-width="5" stroke-linejoin="round"/></svg>`;
const SHAPES=[
 ['동그라미',SH('M50 12a38 38 0 1 0 .1 0z','#ff7a2f')],['네모',SH('M16 16h68v68H16z','#1d8fef')],['세모',SH('M50 12L90 86H10z','#16a463')],
 ['별',SH('M50 8l11 27 29 2-22 19 7 29-25-16-25 16 7-29L10 37l29-2z','#ffcf4a')],['하트',SH('M50 86C12 60 10 34 28 24c12-7 20 0 22 8 2-8 10-15 22-8 18 10 16 36-22 62z','#ff4f8b')],
 ['마름모',SH('M50 8l38 42-38 42-38-42z','#7b5cff')],['육각형',SH('M30 14h40l20 36-20 36H30L10 50z','#00b5ad')],['오각형',SH('M50 10l40 29-15 47H25L10 39z','#e5484d')],
 ['타원',SH('M50 26c26 0 40 11 40 24S76 74 50 74 10 63 10 50s14-24 40-24z','#a86b3c')],['십자',SH('M38 10h24v28h28v24H62v28H38V62H10V38h28z','#5b6bd6')],
 ['달',SH('M64 10a40 40 0 1 0 22 62A32 32 0 1 1 64 10z','#ffb800')],['화살표',SH('M10 38h46V18l34 32-34 32V62H10z','#ff7ad9')],
 ['사다리꼴',SH('M30 20h40l20 60H10z','#48c6fb')],['평행사변형',SH('M30 22h60L70 78H10z','#8e5cff')],['반원',SH('M10 70a40 40 0 0 1 80 0z','#1dd1a1')],
 ['고리',SH('M50 10a40 40 0 1 0 .1 0zM50 30a20 20 0 1 1-.1 0z','#ff9f43')],['팔각형',SH('M34 10h32l24 24v32L66 90H34L10 66V34z','#c0392b')]];
const THEMES=[
 {id:'animal',n:'동물',items:'🐶 🐱 🐰 🦊 🐻 🐼 🐸 🐵 🦁 🐯 🐧 🐷 🐮 🐔 🐘 🦒 🐙 🦋 🐢 🐳'.split(' ')},
 {id:'fruit',n:'과일',items:'🍎 🍌 🍇 🍓 🍒 🍑 🍍 🥝 🍉 🍋 🍊 🍐 🥭 🫐 🍈 🥥 🍏'.split(' ')},
 {id:'veg',n:'채소',items:'🥕 🥦 🌽 🥔 🍆 🥒 🫑 🌶️ 🧅 🧄 🥬 🍄 🫛 🍠 🎃 🍅 🥜'.split(' ')},
 {id:'dino',n:'공룡 시대',items:'🦕 🦖 🐊 🦎 🐉 🐲 🥚 🦴 🌋 🌴 🪨 🐢 🦤 🦣 🐍 🦂 🪶'.split(' ')},
 {id:'car',n:'교통수단',items:'🚗 🚕 🚌 🚑 🚒 🚓 🚜 🏍️ 🚲 🛴 🚂 🚀 ✈️ 🚁 ⛵ 🚢 🚤 🛸 🚛'.split(' ')},
 {id:'shape',n:'도형',items:SHAPES.map(s=>s[1]),names:SHAPES.map(s=>s[0])},
 {id:'space',n:'우주',items:'🌍 🌙 ☀️ ⭐ 🪐 ☄️ 🚀 🛰️ 👽 🌌 🔭 🌠 🛸 🌕 🌑 👾 💫'.split(' ')},
 {id:'music',n:'악기',items:'🎹 🥁 🎸 🎺 🎷 🎻 🪕 🪗 🪘 🎤 🔔 🎼 🎵 📯'.split(' ')},
 {id:'num',n:'숫자',items:Array.from({length:20},(_,i)=>`<span class="lnum" style="--h:${i*37%360}">${i+1}</span>`)},
 {id:'abc',n:'영어',items:'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c,i)=>`<span class="lnum abc" style="--h:${i*53%360}">${c}${c.toLowerCase()}</span>`)},
 {id:'mon',n:'몬스터',items:null}
];
// 몬스터 카드: RPG 몬스터 그림을 그대로 쓴다 (+ 이모지 몬스터)
let monFaces=null;
function monItems(){
 if(monFaces)return monFaces;
 const out=[];const M=(window.BP&&BP.MONSTERS)||[];
 for(let i=1;i<Math.min(M.length,11);i++){try{const cv=document.createElement('canvas'),s=120;cv.width=cv.height=s;const c=cv.getContext('2d'),m=M[i];c.translate(s*.52,s*.92);const k=s/(m.box*1.15);c.scale(k,k);BP.drawMon(c,m,{t:.5,mode:'idle',k:0});out.push(`<img class="lmon" src="${cv.toDataURL()}" alt="" draggable="false">`)}catch(e){}}
 '👻 👾 👹 🤖 🎃 🧌 🦑'.split(' ').forEach(e=>out.push(e));
 return monFaces=out.slice(0,17);
}
const items=t=>t.id==='mon'?monItems():t.items;
LEARN.memThemes=THEMES;

/* 평가 기준 (명세 그대로) */
function memGrade(L,tries){const N=4+2*L;
 if(L<=5){if(tries<=N/2)return 3;if(tries<=N)return 2;return 0}
 const f=L<=10?1.25:1.5;if(tries<N)return 3;if(tries<=Math.floor(N*f))return 2;return 0}
function memCrit(L){const N=4+2*L;if(L<=5)return{N,g:`${N/2}번 (한 번도 안 틀리기)`,o:`${N/2+1}~${N}번`,f:`${N}번 초과`,max:N};const f=L<=10?1.25:1.5,M=Math.floor(N*f);return{N,g:`${N-1}번 이하`,o:`${N}~${M}번`,f:`${M}번 초과`,max:M}}
LEARN.memGrade=memGrade;LEARN.memCrit=memCrit;

LEARN.register({id:'mem',name:'짝꿍 카드 뒤집기',area:'기억력',color:'#7b5cff',levels:15,units:1,pass:2,
 levelName:L=>`카드 ${4+2*L}장`,
 about:'카드를 5초 동안 잘 보고 기억해! 그다음 같은 그림 두 장을 찾아 짝을 맞춰요.',
 rule:'카드 두 장을 뒤집으면 시도 1번. 적은 시도로 다 맞히면 별 3개!',
 howto:'<p>1. 시작하면 모든 카드가 <b>5초</b> 동안 보여요.</p><p>2. 카드가 뒤집히면 두 장씩 눌러서 같은 그림을 찾아요.</p><p>3. 같으면 그대로 열려 있고, 다르면 잠시 뒤 다시 뒤집혀요.</p><p>4. 서로 다른 카드 두 장을 고르면 <b>시도 1번</b>이에요. 시도가 적을수록 별을 많이 받아요.</p><p>다시 하면 카드 자리가 바뀌어요.</p>',
 start(ctx){
  const L=ctx.L,c=memCrit(L),N=c.N,pairs=N/2;
  const ok=THEMES.filter(t=>items(t).length>=pairs);
  let th=ok[(L-1)%ok.length];
  ctx.hint(null);
  function chooser(){
   ctx.hud(`<span class="chip">카드 ${N}장</span><span class="chip g">★3 시도 ${c.g}</span><span class="chip o">★2 ${c.o}</span>`);
   ctx.board.innerHTML=`<div class="panel lmemth"><h3>카드 그림 고르기</h3><div class="tabs">${ok.map(t=>`<button data-t="${t.id}" class="${t===th?'on':''}">${t.n}</button>`).join('')}</div>
   <ul class="rules" style="margin-top:10px"><li class="g"><span class="stars">★★★</span><span><b>아주 잘함</b> · 시도 ${c.g}</span></li><li class="o"><span class="stars">★★<s>★</s></span><span><b>성공</b> · 시도 ${c.o}</span></li><li class="f"><span class="stars"><s>★★★</s></span><span><b>다시 도전</b> · 시도 ${c.f}</span></li></ul>
   <div class="row" style="margin-top:10px"><button class="go" id="mgo">시작! (5초 동안 보여줘요)</button></div></div>`;
   ctx.ask(`카드 ${N}장! 카드 그림을 고르고 시작을 눌러요.`);
   ctx.board.onclick=e=>{const b=e.target.closest('[data-t]');if(b){th=THEMES.find(t=>t.id===b.dataset.t);ctx.sfx('tap');chooser();return}if(e.target.closest('#mgo'))game()};
  }
  function game(){
   const pool=shuffle(items(th).map((x,i)=>i)).slice(0,pairs);
   const deck=shuffle(pool.flatMap(i=>[i,i]));
   const it=items(th);
   const w=ctx.board.clientWidth||600,narrow=w<560;
   const cols=N<=6?3:N<=8?4:N<=12?4:N<=20?5:N<=24?6:narrow?6:7;
   const fs=cols>=6?'clamp(22px,5.5vw,42px)':'clamp(28px,7vw,54px)';
   ctx.board.innerHTML=`<div class="lmemwrap"><div class="lmembar" id="mbar"><i></i></div><div class="cards lcards" style="--cols:${cols};--mw:${cols*104}px;--fs:${fs}">${deck.map((k,i)=>`<button class="card up" data-i="${i}" aria-label="카드 ${i+1}"><span class="back">${LEARN.img('mem.back','<svg viewBox="0 0 100 100" class="lbackowl"><use href="#owl"/></svg>')}</span><span class="face">${LEARN.img(`mem.${th.id}.${k}`,it[k])}</span></button>`).join('')}</div></div>`;
   let tries=0,found=0,open=[],lock=true,over=false;
   const hud=()=>{const g=memGrade(L,tries),cls=g===3?'g':g===2?'o':'f';ctx.hud(`<span class="chip">시도 ${tries}번</span><span class="chip ${cls}">${g===3?'★★★ 구간':g===2?'★★ 구간':'다시 도전 구간'}</span><span class="chip">짝 ${found}/${pairs}</span>`)};
   hud();
   const t0=performance.now();
   ctx.ask('5초 동안 카드를 잘 기억해!');
   const bar=ctx.board.querySelector('#mbar i');
   const tick=ctx.every(()=>{const left=Math.max(0,5000-(performance.now()-t0));bar.style.width=(left/50)+'%';},100);
   let lastSec=5;const cd=ctx.every(()=>{const s=Math.ceil((5000-(performance.now()-t0))/1000);if(s<lastSec&&s>0){lastSec=s;ctx.ask(`${s}초…`,true);ctx.sfx('flip')}},100);
   ctx.later(()=>{clearInterval(tick);clearInterval(cd);bar.parentNode.classList.add('done');ctx.board.querySelectorAll('.card').forEach(x=>x.classList.remove('up'));lock=false;
    if(window.__LMEM)window.__LMEM.hiddenAfter=performance.now()-t0;ctx.ask('이제 같은 그림 두 장을 찾아봐!')},5000);
   if(/bptest/.test(location.hash))window.__LMEM={deck,get tries(){return tries},get lock(){return lock},t0};
   ctx.board.onclick=e=>{
    const cd2=e.target.closest('.card');
    if(!cd2||lock||over)return;
    if(cd2.classList.contains('up')||cd2.classList.contains('done')||open.includes(cd2))return;  // 같은 카드, 맞춘 카드, 이미 열린 카드
    cd2.classList.add('up');ctx.sfx('flip');open.push(cd2);
    if(open.length<2)return;
    lock=true;tries++;hud();const [a,b]=open;
    if(deck[a.dataset.i]===deck[b.dataset.i]){
     ctx.later(()=>{a.classList.add('done');b.classList.add('done');ctx.sfx('ok');LEARN.fxAt(b);open=[];found++;hud();lock=false;
      if(found===pairs){over=true;lock=true;const st=memGrade(L,tries);ctx.later(()=>ctx.finish({stars:st,tries,q:pairs,fc:pairs,fin:pairs,detail:`시도 <b>${tries}번</b>으로 짝 ${pairs}개를 모두 찾았어요!<br>★3 ${c.g} · ★2 ${c.o}`}),800)}},320);
    }else{
     ctx.later(()=>{a.classList.add('miss');b.classList.add('miss')},300);
     ctx.later(()=>{a.classList.remove('up','miss');b.classList.remove('up','miss');open=[];lock=false},950);
    }
   };
  }
  chooser();
 }
});
})();
