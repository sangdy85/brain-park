/* 8. 숨은그림 탐험대 — 관찰력·집중력 (15단계 × 미션 10개, 데이터: learn/data/hidden.js)
   좌표: 판 가로 100 × 세로 75. 누른 곳과 목표 중심의 거리가 판정 반지름(r) 안이면 발견. */
(function(){
const LEARN=window.LEARN,{esc}=LEARN.u;
const D=()=>(window.LEARN_DATA||{}).hidden||{missions:[],names:[],themes:{}};
const byL=L=>D().missions.filter(m=>m.L===L);
// 별: 모두 찾고 오답 0~1·힌트 없음 ★3, 오답 2~4·힌트 없음 ★2, 오답 5 이상 또는 힌트 ★1, 미완료 ★0
function grade(done,wrong,hints){if(!done)return 0;if(hints>0||wrong>=5)return 1;if(wrong>=2)return 2;return 3}
LEARN.hidGrade=grade;
const HH=75;
function itemHtml(o,k,chg){const x=Object.assign({},o,chg||{});if(chg&&chg.ty==='gone')return '';
 const tf=`translate(-50%,-50%) rotate(${x.rot||0}deg) scaleX(${x.fl?-1:1})`;
 const st=`left:${x.x}%;top:${(x.y/HH*100).toFixed(2)}%;--s:${x.s};transform:${tf};${x.h?`filter:hue-rotate(${x.h}deg) saturate(1.4);`:''}${x.o?`opacity:${x.o};`:''}`;
 if(x.num)return `<span class="lhi lhn" data-k="${k}" style="${st};--c:${x.c}">${esc(x.e)}</span>`;
 return `<span class="lhi" data-k="${k}" style="${st}">${LEARN.img(`hid.obj.${x.e}`,x.e)}</span>`}
function boardHtml(m,opts={}){const bg=LEARN.assetUrl(`hid.bg.${m.theme}`);
 return `<div class="lhb th-${m.theme}${m.dense?' dense':''}" data-p="${opts.p||0}"${bg?` style="background-image:url('${esc(bg)}')"`:''}><div class="lhdeco"></div>${m.items.map((o,k)=>{
  if(opts.skip!=null&&k===opts.skip)return '';
  const c=opts.right&&m.changes?m.changes.find(c=>c.i===k):null;
  return itemHtml(o,k,c?(c.ty==='swap'?{e:c.e}:c.ty==='color'?{h:c.h}:c.ty==='flip'?{fl:o.fl?0:1}:c.ty==='size'?{s:c.s}:{ty:'gone'}):null)}).join('')}<div class="lhmarks"></div></div>`}
LEARN.register({id:'hid',name:'숨은그림 탐험대',area:'관찰',color:'#2e9d58',levels:15,units:10,pass:3,
 unitCount:L=>byL(L).length,unitName:(L,i)=>{const m=byL(L)[i];return m?(D().themes[m.theme]||{}).name:''},
 levelName:L=>D().names[L]||'',
 about:'장난감 방, 바닷속, 우주선… 여러 곳을 탐험하며 숨은 물건과 다른 곳을 찾아요.',
 rule:'단계마다 미션 10개. 3개를 해내면 다음 단계가 열려요. 시간 제한은 없어요.',
 howto:'<p>그림을 꼼꼼히 보고 찾은 곳을 눌러요. 위쪽 목록에서 찾을 물건을 확인해요.</p><p>틀린 그림은 위·아래(또는 왼쪽·오른쪽) 두 그림 중 아무 쪽이나 눌러도 돼요.</p><p>별: 모두 찾고 잘못 누름 0~1번 ★3 · 2~4번 ★2 · 5번 이상이나 힌트 사용 ★1</p>',
 start(ctx){
  const m=byL(ctx.L)[ctx.unit];if(!m){ctx.board.innerHTML='<p>미션을 찾을 수 없어요.</p>';return}
  const tg=m.items.map((o,k)=>o.t?k:-1).filter(k=>k>=0);
  const s0=ctx.sess||{};const found=new Set(s0.found||[]);let wrong=s0.wrong||0,hints=s0.hints||0,phase=s0.phase||(m.kind==='miss'?'mem':'play'),over=false;
  const persist=()=>ctx.saveSess({found:[...found],wrong,hints,phase});
  const order=m.ordered?tg.slice().sort((a,b)=>+m.items[a].e-+m.items[b].e):null;
  const total=tg.length;
  const hud=()=>ctx.hud(`<span class="chip">찾음 ${found.size}/${total}</span><span class="chip">잘못 누름 ${wrong}</span>`);
  const listHtml=()=>{
   if(m.kind==='diff')return `<div class="lhlist">${tg.map((k,j)=>`<span class="lht txt${found.has(k)?' got':''}">${found.has(k)?'✔':'?'} 다른 곳 ${j+1}</span>`).join('')}</div>`;
   if(m.ordered)return `<div class="lhlist">${order.map(k=>`<span class="lht num${found.has(k)?' got':''}">${found.has(k)?'✔':''}${esc(m.items[k].e)}</span>`).join('')}</div>`;
   if(m.hideList||m.countOnly)return `<div class="lhlist">${tg.map(k=>`<span class="lht${found.has(k)?' got':''}">${found.has(k)?LEARN.img(`hid.obj.${m.items[k].e}`,m.items[k].e):'?'}</span>`).join('')}</div>`;
   return `<div class="lhlist">${tg.map(k=>`<span class="lht${found.has(k)?' got':''}" title="찾을 물건">${LEARN.img(`hid.obj.${m.items[k].e}`,m.items[k].e)}${found.has(k)?'<b>✔</b>':''}</span>`).join('')}</div>`};
  const showHtml=()=>{if(!m.show)return '';const st=m.showSty||{};return `<div class="lhshow"><span>보기</span><i style="transform:rotate(${st.rot||0}deg) scaleX(${st.fl?-1:1})">${LEARN.img(`hid.obj.${m.show}`,m.show)}</i></div>`};
  function render(){hud();
   if(phase==='mem'){ctx.board.innerHTML=`<div class="lhwrap"><p class="lqp">${esc(m.prompt)}</p>${boardHtml(m)}<div class="row"><button class="go" id="hmem">기억했어요!</button></div><p class="note2">시간 제한은 없어요. 천천히 보고 눌러요.</p></div>`;
    ctx.ask('물건들을 잘 보고 기억해요. 다 기억했으면 버튼을 눌러요.');
    ctx.board.querySelector('#hmem').onclick=()=>{phase='play';persist();ctx.sfx('tap');render()};return}
   const prompt=m.kind==='miss'?'사라진 물건이 있던 자리를 눌러요':m.prompt;
   const boards=m.kind==='diff'?`<div class="lhpair">${boardHtml(m,{p:0})}${boardHtml(m,{p:1,right:1})}</div>`:boardHtml(m,{skip:m.kind==='miss'?tg[0]:null});
   ctx.board.innerHTML=`<div class="lhwrap"><div class="lhtop">${showHtml()}<p class="lqp">${esc(prompt)}</p></div>${listHtml()}${boards}
    <div class="row"><button class="small" id="hgive">포기하고 정답 보기</button></div></div>`;
   ctx.ask(prompt);
   ctx.board.querySelectorAll('.lhb').forEach(b=>b.addEventListener('pointerdown',tap));
   found.forEach(k=>mark(k,true));
   ctx.board.querySelector('#hgive').onclick=giveup;}
  function mark(k,quiet){ctx.board.querySelectorAll('.lhb').forEach(b=>{const o=m.items[k];const r=document.createElement('i');r.className='lhring'+(quiet?'':' new');
   r.style.cssText=`left:${o.x}%;top:${(o.y/HH*100).toFixed(2)}%;--r:${o.r}`;b.querySelector('.lhmarks').appendChild(r)})}
  let last=0;
  function tap(e){if(over||phase!=='play')return;const now=Date.now();if(now-last<250)return;last=now;
   const b=e.currentTarget,rc=b.getBoundingClientRect();
   // 물건 위치(left/top %)는 테두리 안쪽 기준이라, 누른 곳도 테두리를 빼고 같은 기준으로 바꾼다 (그림을 넣어도 위치가 그대로)
   const x=(e.clientX-rc.left-b.clientLeft)/b.clientWidth*100,y=(e.clientY-rc.top-b.clientTop)/b.clientHeight*HH;
   // 가장 가까운 목표
   let best=-1,bd=1e9;tg.forEach(k=>{const o=m.items[k];const d=Math.hypot(o.x-x,o.y-y);if(d<=o.r&&d<bd){bd=d;best=k}});
   if(best>=0&&found.has(best))return; // 이미 찾은 곳은 다시 눌러도 괜찮아요
   if(best>=0&&m.ordered&&order[found.size]!==best){best=-1}
   if(best>=0){found.add(best);persist();ctx.sfx('ok');mark(best);hud();LEARN.goldBurst(e.clientX,e.clientY,10);
    const nx=ctx.board.querySelector('.lhlist');if(nx)nx.outerHTML=listHtml();
    if(found.size===total){over=true;ctx.later(()=>done(true),700)}
    else ctx.ask(m.ordered?`좋아요! 다음은 ${m.items[order[found.size]].e}!`:'찾았다! 계속 찾아봐요.');return}
   wrong++;persist();hud();ctx.sfx('bad');const xm=document.createElement('i');xm.className='lhx';xm.textContent='✗';xm.style.left=(x)+'%';xm.style.top=(y/HH*100)+'%';b.querySelector('.lhmarks').appendChild(xm);ctx.later(()=>xm.remove(),700);
   if(m.ordered)ctx.ask(`순서대로 찾아요. 지금은 숫자 ${m.items[order[found.size]].e} 차례예요.`)}
  ctx.hint(()=>{if(phase!=='play'||over)return;const k=m.ordered?order[found.size]:tg.find(k=>!found.has(k));if(k==null)return;hints++;persist();
   ctx.board.querySelectorAll('.lhb').forEach(b=>{const o=m.items[k];const r=document.createElement('i');r.className='lhhint';r.style.cssText=`left:${o.x}%;top:${(o.y/HH*100).toFixed(2)}%;--r:${o.r*2.2}`;b.querySelector('.lhmarks').appendChild(r);ctx.later(()=>r.remove(),2600)});
   ctx.ask('반짝이는 동그라미 근처를 잘 살펴봐요!')});
  function giveup(){if(over)return;over=true;tg.forEach(k=>{if(!found.has(k))ctx.board.querySelectorAll('.lhb').forEach(b=>{const o=m.items[k];const r=document.createElement('i');r.className='lhring ans';r.style.cssText=`left:${o.x}%;top:${(o.y/HH*100).toFixed(2)}%;--r:${o.r}`;b.querySelector('.lhmarks').appendChild(r)})});
   ctx.ask('정답 자리를 보여 줄게요. 다음에는 꼭 찾을 수 있어요!');ctx.later(()=>done(false),2200)}
  function done(ok){const st=grade(ok,wrong,hints);
   ctx.finish({stars:st,q:total,fc:ok?Math.max(0,total-wrong):found.size,fin:found.size,hints,tries:wrong,wrongTypes:ok&&wrong<2?[]:[m.kind],rightTypes:ok&&wrong<2?[m.kind]:[],
    detail:`${esc(m.title)} — ${ok?'모두 찾았어요!':`${found.size}/${total}개 찾았어요.`} 잘못 누름 ${wrong}번 · 힌트 ${hints}번<br>★3 잘못 누름 0~1번 · ★2 2~4번 · ★1 5번 이상이나 힌트`})}
  render();
  if(/bptest/.test(location.hash))window.__LHID={m,tg,order,tapAt:(k,p)=>{const o=m.items[k];const b=ctx.board.querySelectorAll('.lhb')[p||0];const rc=b.getBoundingClientRect();return {x:rc.left+b.clientLeft+o.x/100*b.clientWidth,y:rc.top+b.clientTop+o.y/HH*b.clientHeight}}};
 }
});
})();
