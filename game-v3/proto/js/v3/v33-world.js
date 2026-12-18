/* Brain Park RPG2 v3.3 — 에레시아 월드맵 재구축 (M-05~M-08)
   원본 '에레시아 세계 지도'에서 글자·이름표·범례를 지우고 4096×3072 로 다시 그린 바탕(로컬 Klein 4B, 미승인 후보)에
   EP1 6개 지역 장소를 지형 안에 그려 넣음. 레이어: 01~04 바탕 그림(2048 저해상도 + 확대 시 1024 타일 12장),
   05 길(SVG), 06 안개·구름, 07 현재 위치·진행 표시, 08 지명·누르는 영역, 09 UI. 게임 규칙·진행 판정은 v3.0 그대로(V3.chState). */
(function(g){
'use strict';
if(!g.V3||!g.DR)return;
const {$,$$,esc,art,snd,bgm,SCREENS,go}=g.DR;const V3=g.V3;const E=g.BP2.EP1V2;
const W=4096,H=3072,DIR='../game/lab/art/v33/world/';
/* 원본 지도 기준 장소(4096 좌표). EP1 지역 = 이번에 지형 안에 그린 랜드마크 위치 */
const R=[[2080,1300],[2300,1580],[2560,1320],[2800,1590],[3040,1320],[3300,1580]];
const ARTEON=[1730,1230],KINGDOM=[1880,1650];
/* 길: 지형 따라 곡선 (각 구간 = [시작, 조절점, 끝]) */
const ROADS=[{to:'arteon',d:`M${ARTEON} Q1900,1300 ${R[0]}`},{to:'kingdom',d:`M${R[0]} Q1990,1420 ${KINGDOM}`},
 {to:1,d:`M${R[0]} Q2150,1470 ${R[1]}`},{to:2,d:`M${R[1]} Q2470,1520 ${R[2]}`},{to:3,d:`M${R[2]} Q2640,1500 ${R[3]}`},{to:4,d:`M${R[3]} Q2960,1520 ${R[4]}`},{to:5,d:`M${R[4]} Q3150,1500 ${R[5]}`}];
/* 원본 지도에 적혀 있던 지명 (원본 그대로, 새로 만든 설정 없음). k: 1 대륙 2 바다 3 왕국 4 마족 점령 */
const NAMES=[['노르헤임 대륙',990,440,1],['벨가르 대륙',410,1075,1],['에레시아 대륙',3590,1925,1],['세라티스 대륙',465,2445,1],
 ['아주르 대해',1175,1090,2],['에레시안 해',1385,1740,2],['세라티스 해',1965,2760,2],
 ['발덴 왕국',1190,255,3],['프로스트헬름',1685,355,3],['엘드릭 북도릭 왕국',765,680,3],['노달 왕국',1485,635,3],['할렌 연합',1215,865,3],
 ['루나리스',425,1400,3],['칼테라 해양 왕국',805,1370,3],['이스트란 공화국',270,1585,3],['벨모라 연합',720,1700,3],
 ['실바렌 공국',2135,1955,3],['레스테나르 공국',2375,2180,3],['오르반 자치국',3110,2205,3],
 ['탈원 왕국',2320,640,4],['엘파온 왕국',2110,880,4],['모그레이브 왕국',2700,1130,4],['카엘리스 왕국',2690,1530,4],['엘도리아 왕국',2235,1630,4],['벤디아 왕국',2930,1840,4],
 ['애셴베일',3760,1360,4],['드레이컨 제국',3680,1670,4],['버려진 땅',3610,490,4],['차원문',3440,230,4],['바르코스',465,2220,4],['네라스 왕성',1360,2235,4],['제로스 마족 본거지',1190,2630,4]];
const chsOf=r=>E.CHAPTERS.filter(c=>c.region===r);
function regState(r){const st=chsOf(r).map(c=>V3.chState(c.ch));if(st.every(s=>s==='done'))return 'done';if(st.some(s=>s==='cur'||s==='open'))return 'cur';return 'lock'}
const ST_N={done:'완료',cur:'진행 중',open:'열림',lock:'잠김'};
const walkSrc=cls=>{const a=g.V3_ART||{};const k=`walk.${cls||'sword'}.down.a`;return a[k]?'../game/lab/art/v3/'+a[k].f:art('cp.hero.'+(cls||'sword')+'.idle')};
const old=SCREENS.world;
SCREENS.world={leave(){if(this._off)this._off()},async enter(root,arg){bgm('field');if(!V3.hasChar()){go('title',null,{force:true});return}
 const d=V3.syncS();const p=V3.progress();const act=d.labBattle&&!d.labBattle.end;
 const st=E.REGIONS.map((_,r)=>regState(r));const curR=Math.max(0,(E.CHAPTERS.find(c=>c.ch===(p.next||1))||E.CHAPTERS[0]).region);
 const arteonLock=V3.chState(5)==='lock'&&!p.done[4];
 const tiles=[];for(let y=0;y<3;y++)for(let x=0;x<4;x++)tiles.push(`<img class="t33" data-t="${x}_${y}" style="left:${x*25}%;top:${y*1024/H*100}%;width:25%;height:${1024/H*100}%" alt="" draggable="false">`);
 const roadSt=t=>t==='arteon'?(arteonLock?'lock':'open'):t==='kingdom'?(p.done[3]?'open':'lock'):st[t]==='lock'?'lock':'open';
 root.innerHTML=V3.chrome(root,'world','에레시아 세계')+`
 <div class="v3-world v33"><div class="v3-wmap" tabindex="0" aria-label="에레시아 세계 지도. 끌어서 움직이고, 두 손가락이나 휠로 확대해요"><div class="v3-wlayer w33">
  <img class="b33" src="${DIR}base-2048.webp" alt="에레시아 세계 지도" draggable="false"><div class="tl33">${tiles.join('')}</div>
  <svg class="rd33" viewBox="0 0 ${W} ${H}" aria-hidden="true">${ROADS.map(r=>`<path class="${roadSt(r.to)}" d="${r.d}"/>`).join('')}</svg>
  <div class="fx33">${R.map((xy,r)=>st[r]==='lock'?`<i class="fog" style="left:${xy[0]/W*100}%;top:${xy[1]/H*100}%"></i>`:'').join('')}<i class="cl c1"></i><i class="cl c2"></i><i class="cl c3"></i></div>
  <div class="nm33">${NAMES.map(n=>`<span class="k${n[3]}" style="left:${n[1]/W*100}%;top:${n[2]/H*100}%">${esc(n[0])}</span>`).join('')}</div>
  <div class="v3-marks mk33"></div></div></div>
  <div class="v3-zoom z33"><button class="gm-ibtn" data-z="+" aria-label="확대"><span>＋</span></button><button class="gm-ibtn" data-z="-" aria-label="축소"><span>－</span></button><button class="gm-ibtn" data-z="0" aria-label="지금 위치로"><span>◎</span></button><button class="gm-ibtn" data-z="all" aria-label="세계 전체 보기"><span>⤢</span></button><button class="gm-ibtn" data-w="note" aria-label="이벤트 기록"><img src="${art('ui.quest')}" alt=""></button></div>
  <aside class="v3-side gm-frame" aria-live="polite"></aside>
  ${act?`<div class="v3-resume gm-frame thin"><b>진행 중인 전투가 있어요</b><button class="gm-btn sm" data-w="battle">전투로 돌아가기</button></div>`:''}
 </div>`;
 g.DR_UI.wire(root);
 const wrap=$('.v3-wmap',root),layer=$('.w33',root),marks=$('.mk33',root),side=$('.v3-side',root);
 /* 07·08 표시: 그림 위 누르는 영역 + 작은 금색 이름표 (이름표를 숨겨도 장소 그림으로 구분) */
 const M=[{id:'arteon',x:ARTEON[0],y:ARTEON[1],r:210,label:'아르테온 왕국',state:arteonLock?'lock':'open'},{id:'kingdom',x:KINGDOM[0],y:KINGDOM[1],r:64,label:'내 왕국',state:'open',k:1}]
  .concat(R.map((xy,r)=>({id:'r'+r,x:xy[0],y:xy[1],r:175,label:E.REGIONS[r],state:st[r],boss:r>=4})));
 marks.innerHTML=M.map(m=>`<button class="mk3 st-${m.state}${m.k?' kd':''}${m.boss?' boss':''}" data-mk="${m.id}" style="left:${m.x/W*100}%;top:${m.y/H*100}%;--r:${m.r*2}px" aria-label="${esc(m.label)} (${ST_N[m.state]})"><i class="hit"></i>${m.state==='done'?'<i class="flag" aria-hidden="true"></i>':''}${m.k?`<img class="kimg" src="${art('bld.hall.lv3')}" alt="">`:''}<b>${esc(m.label)}${m.state==='lock'?' · 잠김':''}</b></button>`).join('')
  +`<span class="hero33" style="left:${(R[curR][0]-70)/W*100}%;top:${(R[curR][1]+60)/H*100}%"><img src="${walkSrc(d.cls)}" alt="지금 위치"><i></i></span>`;
 /* 카메라 */
 const cam={x:0,y:0,s:1};let vw=1,vh=1;const cover=()=>Math.max(vw/W,vh/H),minS=()=>Math.min(vw/W,vh/H)*.98,maxS=()=>1.15;
 const clamp=()=>{cam.s=Math.max(minS(),Math.min(maxS(),cam.s));const mw=W*cam.s,mh=H*cam.s;cam.x=mw<=vw?(vw-mw)/2:Math.min(0,Math.max(vw-mw,cam.x));cam.y=mh<=vh?(vh-mh)/2:Math.min(0,Math.max(vh-mh,cam.y))};
 let raf=0;const tl=$$('.t33',root);
 const apply=()=>{clamp();layer.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.s})`;layer.style.setProperty('--inv',1/cam.s);
  layer.classList.toggle('zf',cam.s<cover()*1.25);layer.classList.toggle('zn',cam.s>cover()*2.2);
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;const hi=cam.s*(g.devicePixelRatio||1)>.55;tl.forEach(t=>{const [x,y]=t.dataset.t.split('_').map(Number);
   const L=cam.x+x*1024*cam.s,T=cam.y+y*1024*cam.s,S=1024*cam.s;const vis=hi&&L<vw&&T<vh&&L+S>0&&T+S>0;if(vis&&!t.src)t.src=`${DIR}t${x}_${y}.webp`;t.classList.toggle('on',vis&&t.complete&&!!t.src)})})};
 tl.forEach(t=>t.addEventListener('load',()=>apply()));
 const focus=(x,y,s)=>{cam.s=s||cam.s;cam.x=vw/2-x*cam.s;cam.y=vh/2-y*cam.s;apply()};
 const zoomAt=(f,px,py)=>{const s0=cam.s;cam.s=Math.max(minS(),Math.min(maxS(),cam.s*f));const k=cam.s/s0;cam.x=px-(px-cam.x)*k;cam.y=py-(py-cam.y)*k;apply()};
 const fly=(x,y,s,ms=650)=>{const a={...cam};clamp();const tgt={s:s||cam.s};tgt.x=vw/2-x*tgt.s;tgt.y=vh/2-y*tgt.s;const t0=performance.now();
  if(document.body.classList.contains('rm'))return focus(x,y,tgt.s);const step=t=>{const k=Math.min(1,(t-t0)/ms),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;cam.s=a.s+(tgt.s-a.s)*e;cam.x=a.x+(tgt.x-a.x)*e;cam.y=a.y+(tgt.y-a.y)*e;apply();if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)};
 const fit=()=>{const r=wrap.getBoundingClientRect();vw=r.width||1;vh=r.height||1;apply()};
 const regionView=()=>Math.max(cover()*1.9,Math.min(.5,vw/1700));V3.W33.api={cam,focus,fly,apply,size:()=>[vw,vh],cover,minS};/* B 트랙 4단계 지도: 카메라 접근 */
 fit();focus(R[curR][0],R[curR][1],cover());if(!(arg&&arg.instant))setTimeout(()=>fly(R[curR][0],R[curR][1],regionView(),900),450);
 const ro=new ResizeObserver(()=>fit());ro.observe(wrap);
 const P=new Map();let drag=null,pinch=null;
 let tapMk=null,moved=0;wrap.addEventListener('pointerdown',e=>{tapMk=e.target.closest('.mk3');moved=0;wrap.setPointerCapture(e.pointerId);P.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(P.size===1)drag={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y};else if(P.size===2){const [a,b]=[...P.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),s:cam.s};drag=null}});
 wrap.addEventListener('pointermove',e=>{if(!P.has(e.pointerId))return;P.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&P.size===2){const [a,b]=[...P.values()];const r=wrap.getBoundingClientRect();const dd=Math.hypot(a.x-b.x,a.y-b.y);zoomAt(pinch.s*dd/pinch.d/cam.s,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top);return}
  if(drag){moved=Math.max(moved,Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y));cam.x=drag.cx+e.clientX-drag.x;cam.y=drag.cy+e.clientY-drag.y;apply()}});
 const up=e=>{if(e.type==='pointerup'&&tapMk&&moved<10&&P.size===1)openMk(tapMk);tapMk=null;P.delete(e.pointerId);if(P.size<2)pinch=null;if(!P.size)drag=null};wrap.addEventListener('pointerup',up);wrap.addEventListener('pointercancel',up);
 wrap.addEventListener('wheel',e=>{e.preventDefault();const r=wrap.getBoundingClientRect();zoomAt(e.deltaY<0?1.15:1/1.15,e.clientX-r.left,e.clientY-r.top)},{passive:false});
 wrap.addEventListener('keydown',e=>{const k={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key];if(k){cam.x+=k[0];cam.y+=k[1];apply();e.preventDefault()}if(e.key==='+'||e.key==='=')zoomAt(1.2,vw/2,vh/2);if(e.key==='-')zoomAt(1/1.2,vw/2,vh/2)});
 $('.v3-zoom',root).onclick=e=>{const b=e.target.closest('[data-z]');if(!b)return;snd('ui.click');const z=b.dataset.z;if(z==='+')zoomAt(1.3,vw/2,vh/2);else if(z==='-')zoomAt(1/1.3,vw/2,vh/2);else if(z==='all')fly(W/2,H/2,minS());else fly(R[curR][0],R[curR][1],regionView())};
 /* 옆 정보 */
 const info=id=>{const m=M.find(x=>x.id===id);if(!m)return;$$('.mk3',root).forEach(b=>b.classList.toggle('sel',b.dataset.mk===id));let body='';
  if(id==='kingdom')body=`<h3>내 왕국</h3><p>새로운 터전에 세운 나의 왕국이에요. 건물을 짓고 키우면 자원과 혜택이 늘어나요. 돌아가면 HP·MP가 모두 회복돼요.</p><button class="gm-btn" data-go2="kingdom">왕국으로 가기</button>`;
  else if(id==='arteon')body=`<h3>아르테온 왕국</h3><p>에레시아 서쪽 바닷가의 큰 왕국. 성문·국경 초소·왕성·회의장·시장·훈련장·연합군 진영이 있어요.</p><p class="gm-sub">관련 챕터: ${[5,7,9,17,21,22].map(V3.chTag).join(' · ')}</p>${m.state==='lock'?'<p class="v3-lockmsg">'+V3.chTag(4)+' 완료 후 갈 수 있어요</p>':'<button class="gm-btn" data-go2="arteon">아르테온으로 가기</button>'}`;
  else{const r=+id.slice(1);const cs=chsOf(r);body=`<h3>${esc(E.REGIONS[r])}</h3><p>${esc((V3.REG_DESC||[])[r]||'')}</p>
   <ul class="v3-chl">${cs.map(c=>{const s=V3.chState(c.ch);return `<li class="st-${s}"><b>${V3.chTag(c.ch)}</b> ${esc(c.title)} <i>${ST_N[s]}</i></li>`}).join('')}</ul>
   <p class="gm-sub">권장 레벨 Lv.${cs[0].lv[0]}~${cs[cs.length-1].lv[1]}</p>${m.state==='lock'?'<p class="v3-lockmsg">앞 지역을 먼저 끝내야 해요</p>':`<button class="gm-btn" data-go2="region" data-r="${r}">지역 지도 보기</button>`}`}
  side.innerHTML=`<button class="v3-x" data-close aria-label="닫기">✕</button>${body}`;side.classList.add('on')};
 function openMk(b){snd('ui.click');const m=M.find(x=>x.id===b.dataset.mk);info(m.id);fly(m.x,m.y,Math.max(cam.s,regionView()))}
 marks.addEventListener('click',e=>{if(e.detail>0)return;const b=e.target.closest('[data-mk]');if(b)openMk(b)});
 side.addEventListener('click',e=>{if(e.target.closest('[data-close]')){side.classList.remove('on');$$('.mk3',root).forEach(b=>b.classList.remove('sel'));return}
  const b=e.target.closest('[data-go2]');if(!b)return;snd('ui.ok');const t=b.dataset.go2;if(t==='region')go('region',{region:+b.dataset.r});else if(t==='arteon')go('explore',{map:'arteon'});else go(t)});
 root.addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(!b)return;snd('ui.click');const w=b.dataset.w;
  if(w==='kingdom'){info('kingdom');fly(KINGDOM[0],KINGDOM[1],regionView())}else if(w==='arteon'){info('arteon');fly(ARTEON[0],ARTEON[1],regionView())}
  else if(w==='cur'){info('r'+curR);fly(R[curR][0],R[curR][1],regionView())}else if(w==='note')V3.notebook();else if(w==='battle')go('battle',{lab:true,where:V3.whereTxt()})});
 V3.evCheck();
 this._off=()=>{ro.disconnect()}}};
SCREENS.world._v30=old;V3.W33={R,ARTEON,KINGDOM,W,H,DIR};
})(window);
