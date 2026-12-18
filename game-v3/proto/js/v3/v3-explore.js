/* Brain Park RPG2 v3.0 — 자유 탐험 (PHASE 05) · 아르테온 도시 (PHASE 07)
   - 캔버스 2D. 조작: 왼쪽 아래 조이스틱(터치·마우스) · WASD/방향키 · 땅을 눌러 그곳으로 걷기 · 대상을 누르면 다가가서 상호작용.
   - 장애물(소품·건물·아직 차례가 아닌 몬스터)은 원/사각 충돌 + 미끄러짐. 카메라가 영웅을 부드럽게 따라감. 깊이 = 발 y 순서.
   - 영웅 걷기 그림: 앞·뒤·옆(좌우 뒤집기) × 걸음 2장 (로컬 생성, 미승인 시험 그림). 정면 초상화를 걷기 그림으로 쓰지 않음.
   - 챕터 지도: 전투 수만큼 몬스터 무리를 길 위에 놓음. 다음 차례 무리만 싸울 수 있고, 닿으면 실제 LAB 전투 시작 → 끝나면 같은 자리로 돌아옴. */
(function(g){
'use strict';
const {S,$,$$,h,esc,art,snd,bgm,SCREENS,go,toast,modal}=g.DR;const UI=g.DR_UI;const V3=g.V3;const E=g.BP2.EP1V2,D=g.BP2.DATA;
const VA='../game/lab/art/v3/',KBA='kb-art/';
const KB=()=>g.KB_ART||{};
const IMG={};function img(src){if(!IMG[src]){const i=new Image();i.decoding='async';i.src=src;IMG[src]=i}return IMG[src]}
const ok=i=>i&&i.complete&&i.naturalWidth>0;
const V3A=()=>g.V3_ART||{};
const vsrc=k=>V3A()[k]?VA+V3A()[k].f:null;
const v31src=k=>g.V31_ART&&g.V31_ART[k]?g.V31_ART[k].f:null;
const kbsrc=k=>KB()[k]?KBA+KB()[k].f:null;
function rng(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
V3.monName=code=>{const id=E.MASTER_PFX+E.CODE[code];return (D.MONSTERS[id]&&D.MONSTERS[id].n)||code};
V3.sayStory=async function(ch,extra){V3.evAttach();const EU=g.BP2.LAB_EV_UI;const c=V3.chOf(ch);if(!c)return;const ls=c.story.map(t=>({who:'이야기',text:t})).concat(EU?EU.chapterExtra(ch):[]).concat(extra||[]);
 if(EU&&EU.sayBox)return EU.sayBox(`${V3.chTag(ch)} ${c.title}`,ls,'계속');return modal(`<div class="v3-story">${ls.map(l=>`<p><b>${esc(l.who)}</b> ${esc(l.text)}</p>`).join('')}<div class="acts"><button class="gm-btn" data-v="x">계속</button></div></div>`,{cap:'이야기'})};

/* ---------- 지도 만들기 ---------- */
const REG_PROPS=[['p.oak','p.oak2','p.bush','p.flowers','p.rock','v:prop.r0'],['v:prop.r1','p.pine','p.pine2','p.rock2','p.bush'],['v:prop.r2','p.rock','p.rock2','p.cliff'],['v:prop.r3','p.rock2','p.minecart','p.crates','p.rock'],['v:prop.r4','p.rock2','p.flag','p.rock'],['v:prop.r5','p.rock','p.rock2','v:prop.r3']];
function propSrc(k){return k.startsWith('v:')?vsrc(k.slice(2)):kbsrc(k)}
function chapterMap(ch){const c=V3.chOf(ch);/* envB: 환경 트랙 지도(있으면) */if(V3.envMap){const em=V3.envMap(ch,c);if(em)return em}if(ch===1&&V3.ch01Map&&g.V31_ART&&g.V31_ART['mp.house'])return V3.ch01Map(c);const r=c.region;const R=rng(ch*7919+13);const W=2400,H=1500;
 const nb=Math.max(1,(c.battles||[]).length);const pts=[];/* 길: 왼쪽 시작 → 오른쪽 끝, 위아래로 굽이침 */
 for(let i=0;i<=nb;i++){const t=i/nb;pts.push([260+t*(W-560),H/2+Math.sin(t*Math.PI*1.6+R()*1.2)*H*.26])}
 const enc=(c.battles||[]).map((b,i)=>{const p=pts[i+1];const boss=b.some(E.isBossCode);return {kind:'enc',i,codes:b,x:p[0],y:p[1],boss,r:boss?70:52}});
 const segD=(x,y)=>{let m=1e9;for(let i=0;i<pts.length-1;i++){const [ax,ay]=pts[i],[bx,by]=pts[i+1];const dx=bx-ax,dy=by-ay;const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));m=Math.min(m,Math.hypot(x-ax-t*dx,y-ay-t*dy))}return m};
 const props=[];const pool=REG_PROPS[r]||REG_PROPS[0];
 for(let k=0;k<160&&props.length<70;k++){const x=60+R()*(W-120),y=60+R()*(H-120);if(segD(x,y)<150)continue;if(props.some(p=>Math.hypot(p.x-x,p.y-y)<110))continue;const key=pool[Math.floor(R()*pool.length)];const big=/oak|pine|prop\.r[1245]|cliff/.test(key);props.push({kind:'prop',key,x,y,s:big?(.9+R()*.35):(.55+R()*.3),r:big?34:22})}
 const npc=[];if([3,9,17,21,24,25].includes(ch))npc.push({kind:'npc',id:ch===3?'lumi':'kael',x:pts[0][0]+150,y:pts[0][1]-90,r:26});
 npc.push({kind:'sign',x:pts[0][0]+40,y:pts[0][1]+110,r:20});
 return {id:'ch:'+ch,ch,region:r,W,H,ground:'ground.r'+r,start:{x:pts[0][0]-80,y:pts[0][1]},exit:{x:pts[0][0]-170,y:pts[0][1]},pts,enc,props,npc,title:`${V3.chTag(ch)} ${c.title}`}}
/* 아르테온: 기존 왕국 그림(KB)을 도시로 배치. 각 건물은 관련 챕터·기능으로 연결 */
const ARTEON=[{id:'gate',key:'w.gate.5',n:'아르테온 성문',x:330,y:820,w:200,link:'exit',chs:[]},{id:'post',key:'w.tower.4',n:'국경 초소',x:560,y:520,w:150,chs:[5],txt:'서쪽 국경을 지키는 초소. 아르테온 왕국의 서신(CH05)이 여기서 전해졌어요.'},
 {id:'castle',key:'b.palace.5',n:'아르테온 왕성',x:1260,y:430,w:360,chs:[5,9],get txt(){return '아르테온 왕이 사는 성. 왕국의 전사 카엘('+V3.chTag(9)+')을 처음 만난 곳이에요.'}},
 {id:'council',key:'b.guild.5',n:'회의장',x:1640,y:620,w:250,chs:[22],get txt(){return '여러 왕국의 왕들이 모여 화염룡에 맞설 방법을 정하는 곳 ('+V3.chTag(22)+' 왕들의 회의).'}},
 {id:'market',key:'b.market.5',n:'시장',x:820,y:1000,w:250,shop:true,chs:[],txt:'물약을 파는 상점이 있어요. 낱개와 묶음 세 가지로 팔아요.'},
 {id:'train',key:'b.training.5',n:'훈련장',x:1230,y:1010,w:270,arena:true,chs:[7,9],txt:'기사들이 훈련하는 곳. 결투장에서 실력을 겨뤄 볼 수 있어요.'},
 {id:'camp',key:'p.tent',n:'연합군 진영',x:1790,y:1040,w:150,chs:[17,21],get txt(){return '여러 왕국의 군대가 모인 진영 ('+V3.chTag(17)+' 연합군의 결성 · '+V3.chTag(21)+' 동맹의 징표).'},tents:[[1700,960],[1880,960],[1800,1130]]}];
function arteonMap(){const W=2200,H=1400;const R=rng(5551);const props=[];
 const solid=ARTEON.map(b=>({kind:'bld',b,x:b.x,y:b.y,r:b.w*.36}));
 for(const b of ARTEON)if(b.tents)for(const [x,y] of b.tents)props.push({kind:'prop',key:'p.tent',x,y,s:.9,r:40});
 for(let k=0;k<90&&props.length<40;k++){const x=60+R()*(W-120),y=60+R()*(H-120);if(solid.some(s=>Math.hypot(s.x-x,s.y-y)<s.r+140)||props.some(p=>Math.hypot(p.x-x,p.y-y)<120))continue;if(Math.abs(y-800)<120&&x<1900)continue;
  const key=['p.oak','p.pine','p.lamp','p.flowers','p.bush','p.statue','p.well','p.crates'][Math.floor(R()*8)];props.push({kind:'prop',key,x,y,s:/oak|pine|statue/.test(key)?.95:.7,r:/oak|pine|statue|well/.test(key)?32:20})}
 const npc=[{kind:'npc',id:'guard',key:'h.soldier',x:450,y:760,r:22,say:'아르테온에 온 걸 환영해요! 시장은 아래쪽, 왕성은 위쪽이에요.'},{kind:'npc',id:'merchant',key:'h.merchant',x:900,y:900,r:22,say:'물약이 필요하면 시장으로 와요!'},{kind:'npc',id:'knight',key:'h.adventurer',x:1150,y:900,r:22,say:'훈련장에서는 결투장 대전을 할 수 있어.'},{kind:'npc',id:'scholar',key:'h.scholar',x:1550,y:760,r:22,say:'회의장에서는 왕들의 회의가 열려요.'}];
 return {id:'arteon',W,H,ground:'ground.r0',start:{x:420,y:800},exit:{x:300,y:880},solid,props,npc,enc:[],title:'아르테온 왕국'}}

/* ---------- 탐험 화면 ---------- */
SCREENS.explore={leave(){if(this._stop)this._stop()},async enter(root,arg){arg=arg||{};if(!V3.hasChar()){go('title',null,{force:true});return}bgm('field');
 const d0=V3.syncS();const cls=d0.cls;
 const map=arg.map==='arteon'?arteonMap():chapterMap(arg.ch||1);const isCh=!!map.ch;
 root.innerHTML=`<canvas class="v3-cv" aria-label="${esc(map.title)} 탐험 화면"></canvas>
 <div class="v3-xhud">${UI.topbar({title:esc(map.title)})}<div class="v3-xbar gm-frame thin"><div class="v3-xst"></div><div class="v3-xbtns"><button class="gm-btn sm alt" data-x="bag"><img src="${art('ui.bag')}" alt="">가방</button><button class="gm-btn sm alt" data-x="map"><img src="${art('ui.map')}" alt="">${isCh?'지역 지도':'월드맵'}</button></div></div></div>
 <div class="v3-joy" aria-label="이동 조이스틱"><i class="knob"></i></div>
 <div class="v3-hint" aria-live="polite"></div><button class="gm-btn v3-act" hidden></button>`;
 UI.wire(root);
 const cv=$('.v3-cv',root),ctx=cv.getContext('2d');let DPR=1,VW=1,VH=1;
 const size=()=>{const r=root.getBoundingClientRect();DPR=Math.min(2,g.devicePixelRatio||1);VW=r.width;VH=r.height;cv.width=Math.round(VW*DPR);cv.height=Math.round(VH*DPR);cv.style.width=VW+'px';cv.style.height=VH+'px'};size();
 const ro=new ResizeObserver(size);ro.observe(root);
 /* 그림 준비 */
 const DIRS=['down','up','side'];const walk={};for(const dd of DIRS)for(const s of ['a','b','c']){const k=`walk.${cls}.${dd}.${s}`;const src=vsrc(k);if(src)walk[dd+s]=img(src)}
 const hasWalk=Object.keys(walk).length>=6;
 /* 3-0-04: 방향별 보행 프레임(C4_WALK). 걸음은 이동 거리로 넘겨 발이 미끄러지지 않게 하고, 주인공 키를 마을 사람과 맞춘다(?c4=0 이면 예전 방식) */
 const C4on=!!g.C4_WALK&&!/[?&]c4=0/.test(location.search);const C4FIG=84,C4CAD=2.5;const c4={};
 if(C4on)for(const [nm,m] of Object.entries(g.C4_WALK)){const [c,d]=nm.split('.walk');if(c!==cls)continue;c4[d]={m,f:Array.from({length:m.n},(_,i)=>img(`../game/lab/art/c4/${m.set||nm}.${i+1}.webp`)),k:C4FIG/m.figH}}
 const c4R=c4.R;const C4SP=c4R?87:0;   /* 걷기 시험값 87(사용자 2026-12-16), 달리기 260 은 달리기 모션 완성 후 */const heroFallback=img(art(`cp.hero.${cls}.idle`));
 const gsrc=v31src(map.ground)||vsrc(map.ground);const ground=gsrc?img(gsrc):null;let gpat=null;
 const roadIm=map.road&&v31src(map.road)?img(v31src(map.road)):null,ashIm=map.ashKey&&v31src(map.ashKey)?img(v31src(map.ashKey)):null;let rpat=null,apat=null,bgIm=null;
 const EXITS=map.exits||(map.exit?[map.exit]:[]);let Z=1;
 /* 상태 */
 const ret=V3.takeReturn();const back=arg.back&&ret&&ret.arg&&ret.arg.map===arg.map&&(ret.arg.ch|0)===(arg.ch|0)&&ret.pos;
 const hero={x:back?ret.pos.x:map.start.x,y:back?ret.pos.y:map.start.y,dir:back?ret.pos.dir||'side':'side',flip:back?!!ret.pos.flip:false,moving:false,t:0,r:18,sp:260,dist:0,stopT:9};if(C4SP)hero.sp=C4SP;
 const cam={x:hero.x-VW/2,y:hero.y-VH/2};
 let target=null,pendingAct=null,busy=false,stuck=0,last=performance.now(),raf=0,alive=true;
 const keys=new Set();const joy={on:false,dx:0,dy:0,id:null};
 const huntInfo=()=>{if(!isCh)return {at:-1,active:false};const p=V3.progress();const h=p.hunt;if(h&&h.ch===map.ch)return {at:h.at|0,active:true,n:h.encounters.length};const done=V3.chState(map.ch)==='done';return {at:0,active:false,done}};
 let HI=huntInfo();
 const encState=e=>{if(e.i<HI.at)return 'gone';if(e.i===HI.at)return 'next';return 'wait'};
 /* 충돌 */
 const solids=()=>{const s=[];for(const p of map.props)if(!p.deco)s.push(p);for(const b of (map.solid||[]))s.push(b);for(const n of map.npc)s.push(n);for(const e of map.enc)if(encState(e)==='wait')s.push(e);return s};
 const blocked=(x,y)=>{if(x<30||y<40||x>map.W-30||y>map.H-20)return true;for(const o of solids()){if(o.foot){if(Math.abs(o.x-x)<o.foot[0]+hero.r*.6&&Math.abs(o.y-o.foot[1]*.5-y)<o.foot[1]+hero.r*.45)return true}else if(Math.hypot(o.x-x,(o.y-y)*1.3)<o.r+hero.r)return true}return false};
 /* 상호작용 대상 */
 function nearest(){let best=null,bd=1e9;const cand=[];for(const e of map.enc)if(encState(e)==='next')cand.push(e);for(const n of map.npc)cand.push(n);for(const b of (map.solid||[]))cand.push(b);
  for(const x of EXITS)cand.push({kind:'exit',x:x.x,y:x.y,r:30,lab:x.lab});
  for(const o of cand){const dd=Math.hypot(o.x-hero.x,o.y-hero.y)-(o.r||0);if(dd<bd){bd=dd;best=o}}return bd<70?best:null}
 const actBtn=$('.v3-act',root),hint=$('.v3-hint',root);
 const label=o=>!o?'':o.kind==='enc'?(o.boss?'보스와 싸우기':'전투 시작'):o.kind==='npc'?(o.rescue&&!V3.ui().seen['rescue:'+o.rescue]?'구해 주기':'말 걸기'):o.kind==='sign'?'이야기 다시 보기':o.kind==='exit'?o.lab||(isCh?'지역 지도로':'월드맵으로'):o.kind==='bld'?(o.b.link==='exit'?'월드맵으로':o.b.n+' 들어가기'):'';
 async function interact(o){if(!o||busy)return;busy=true;target=null;pendingAct=null;try{snd('ui.ok');
  if(o.kind==='enc')await fight(o);
  else if(o.kind==='npc'&&o.v31){const ls=o.say||[];if(o.rescue){V3.ui().seen['rescue:'+o.rescue]=1}V3.ui().seen['talk:'+o.v31]=1;V3.saveUi();await modal(`<div class="v3-say v31-say"><img src="${v31src(o.v31)||''}" alt=""><div><b>${esc(o.n)}</b>${ls.map(t=>`<p>${esc(t)}</p>`).join('')}</div><div class="acts"><button class="gm-btn" data-v="x">닫기</button></div></div>`,{cap:o.rescue?'주민 구조':'대화'});if(o.rescue){const n=map.npc.filter(q=>q.rescue&&V3.ui().seen['rescue:'+q.rescue]).length,t=map.npc.filter(q=>q.rescue).length;toast(`주민을 구했어요 (${n}/${t})`)}}
  else if(o.kind==='npc'){if(o.say){await modal(`<div class="v3-say"><img src="${kbsrc(o.key)||''}" alt=""><p>${esc(o.say)}</p><div class="acts"><button class="gm-btn" data-v="x">닫기</button></div></div>`,{cap:'대화'})}else await V3.sayStory(map.ch)}
  else if(o.kind==='sign')await V3.sayStory(map.ch);
  else if(o.kind==='exit'){if(isCh)go('region',{region:map.region});else go('world')}
  else if(o.kind==='bld')await building(o.b)}finally{busy=false}}
 async function building(b){if(b.link==='exit'){go('world');return}
  const rows=b.chs.map(ch=>{const c=V3.chOf(ch);const s=V3.chState(ch);return `<li class="st-${s}"><b>${V3.chTag(ch)}</b> ${esc(c.title)} <i>${({done:'완료',cur:'진행 중',open:'열림',lock:'잠김'})[s]}</i></li>`}).join('');
  const v=await modal(`<div class="v3-bld"><img src="${kbsrc(b.key)||''}" alt=""><div><h3>${esc(b.n)}</h3><p>${esc(b.txt||'')}</p>${rows?`<ul class="v3-chl">${rows}</ul>`:''}</div>
   <div class="acts">${b.shop?'<button class="gm-btn" data-v="shop">물약 상점</button>':''}${b.arena?'<button class="gm-btn" data-v="arena">결투장</button>':''}${b.chs.filter(ch=>V3.chState(ch)==='done').map(ch=>`<button class="gm-btn alt" data-v="st:${ch}">${V3.chTag(ch)} 이야기</button>`).join('')}<button class="gm-btn alt" data-v="x">닫기</button></div></div>`,{cap:b.n});
  if(v==='shop')V3.shopPanel();else if(v==='arena')go('arena');else if(v&&v.startsWith('st:'))await V3.sayStory(+v.slice(3))}
 async function fight(e){const p=V3.progress();
  if(!(p.hunt&&p.hunt.ch===map.ch)){const r=await V3.startChapter(map.ch);if(!r||!r.ok){toast('챕터를 시작하지 못했어요: '+V3.why(r&&r.why));return}
   if(!V3.ui().seen['story:'+map.ch]){V3.ui().seen['story:'+map.ch]=1;V3.saveUi();await V3.sayStory(map.ch)}}
  HI=huntInfo();if(e.i!==HI.at){toast('앞의 몬스터부터 물리쳐요');return}
  let r=await V3.startBattle();
  if(r&&r.ok===false&&r.why==='event'){const okEv=await V3.evGate(r.ev);if(okEv)r=await V3.startBattle();else{toast('이야기를 먼저 정해야 다음 전투를 할 수 있어요');return}}
  if(!r||r.ok===false){toast('전투를 시작하지 못했어요: '+V3.why(r&&r.why));return}
  V3.setReturn({screen:'explore',arg:{map:arg.map||'ch',ch:map.ch},pos:{x:hero.x-60,y:hero.y,dir:hero.dir,flip:hero.flip},ch:map.ch,enc:e.i});
  snd('ui.open');go('battle',{lab:true,where:V3.whereTxt(),bg:(map.battleBg&&g.DR.has(map.battleBg))?map.battleBg:V3.battleBg(map.region,e.boss)})}
 /* 입력 */
 const toWorld=(cx,cy)=>({x:cx/Z+cam.x,y:cy/Z+cam.y});
 const hit=(wx,wy)=>{const all=[...map.enc.filter(e=>encState(e)==='next'),...map.npc,...(map.solid||[])];for(const x of EXITS)all.push({kind:'exit',x:x.x,y:x.y,r:40,lab:x.lab});let b=null,bd=1e9;for(const o of all){const dd=Math.hypot(o.x-wx,(o.y-20-wy));if(dd<(o.r||30)+40&&dd<bd){b=o;bd=dd}}return b};
 cv.addEventListener('pointerdown',e=>{if(busy)return;const r=cv.getBoundingClientRect();const w=toWorld(e.clientX-r.left,e.clientY-r.top);const o=hit(w.x,w.y);
  if(o){const dd=Math.hypot(o.x-hero.x,o.y-hero.y)-(o.r||0);if(dd<80){interact(o);return}pendingAct=o;target={x:o.x-(o.x>hero.x?1:-1)*((o.r||30)+hero.r+6),y:o.y+8}}else{pendingAct=null;target={x:w.x,y:w.y}}stuck=0});
 const J=$('.v3-joy',root),knob=$('.knob',J);
 const jmove=e=>{const r=J.getBoundingClientRect();const cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const m=Math.hypot(dx,dy),R=r.width/2;if(m>R){dx*=R/m;dy*=R/m}joy.dx=dx/R;joy.dy=dy/R;knob.style.transform=`translate(${dx}px,${dy}px)`};
 J.addEventListener('pointerdown',e=>{J.setPointerCapture(e.pointerId);joy.on=true;joy.id=e.pointerId;target=null;pendingAct=null;jmove(e)});J.addEventListener('pointermove',e=>{if(joy.on&&e.pointerId===joy.id)jmove(e)});
 const jend=()=>{joy.on=false;joy.dx=joy.dy=0;knob.style.transform=''};J.addEventListener('pointerup',jend);J.addEventListener('pointercancel',jend);
 const kd=e=>{if(document.querySelector('.gm-modal'))return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){keys.add(k);target=null;pendingAct=null;e.preventDefault()}if((k===' '||k==='enter'||k==='e')&&!busy){const o=nearest();if(o){e.preventDefault();interact(o)}}};
 const ku=e=>keys.delete(e.key.toLowerCase());document.addEventListener('keydown',kd);document.addEventListener('keyup',ku);
 actBtn.onclick=()=>{const o=nearest();if(o)interact(o)};
 root.addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(!b)return;snd('ui.click');if(b.dataset.x==='bag')V3.bagPanel();else if(isCh)go('region',{region:map.region});else go('world')});
 /* 갱신 */
 function stats(){const d=V3.read();const hm=V3.hpmp(d);HI=huntInfo();const n=map.enc.length;
  $('.v3-xst',root).innerHTML=`<span class="hp">HP <b>${hm.hp}</b>/${hm.maxHp}</span>${hm.maxMp!=null?`<span class="mp">MP <b>${hm.mp}</b>/${hm.maxMp}</span>`:''}${isCh?`<span class="pg">전투 ${Math.min(HI.at,n)}/${n}${HI.done&&!HI.active?' · 완료한 챕터':''}</span>`:''}`}
 stats();
 function update(dt){if(busy||document.querySelector('.gm-modal,#evbox.on')){hero.moving=false;actBtn.hidden=true;return}
  let vx=0,vy=0;if(joy.on){vx=joy.dx;vy=joy.dy}else{if(keys.has('a')||keys.has('arrowleft'))vx-=1;if(keys.has('d')||keys.has('arrowright'))vx+=1;if(keys.has('w')||keys.has('arrowup'))vy-=1;if(keys.has('s')||keys.has('arrowdown'))vy+=1}
  if(!vx&&!vy&&target){const dx=target.x-hero.x,dy=target.y-hero.y,m=Math.hypot(dx,dy);if(m<8){target=null;if(pendingAct){const o=pendingAct;pendingAct=null;interact(o)}}else{vx=dx/m;vy=dy/m}}
  const m=Math.hypot(vx,vy);if(m>1){vx/=m;vy/=m}hero.moving=m>.12;
  if(!hero.moving&&hero.dist){hero.dist=0;hero.stopT=0}hero.stopT+=dt;
  if(hero.moving){const sp=hero.sp*Math.min(1,m)*dt;const ox=hero.x,oy=hero.y;const nx=hero.x+vx*sp,ny=hero.y+vy*sp*.85;let moved=false;
   if(!blocked(nx,ny)){hero.x=nx;hero.y=ny;moved=true}else if(!blocked(nx,hero.y)){hero.x=nx;moved=true}else if(!blocked(hero.x,ny)){hero.y=ny;moved=true}
   if(!moved&&target){stuck+=dt;if(stuck>.4){/* 옆으로 돌아가 보기 */const s=Math.sign(Math.random()-.5);const px=hero.x-vy*s*40,py=hero.y+vx*s*40;if(!blocked(px,py)){hero.x=px;hero.y=py}if(stuck>1.2){target=null;pendingAct=null;stuck=0}}}else stuck=0;
   hero.dist+=Math.hypot(hero.x-ox,hero.y-oy);if(Math.abs(vx)>Math.abs(vy)*1.1){hero.dir='side';hero.flip=vx<0}else hero.dir=vy<0?'up':'down';hero.t+=dt}
  /* 카메라 (낮은 가로 화면은 조금 멀리) */Z=map.v31?(VH<480?.8:VW<520?.86:1):1;const ZW=VW/Z,ZH=VH/Z;const tx=Math.max(0,Math.min(map.W-ZW,hero.x-ZW/2)),ty=Math.max(0,Math.min(map.H-ZH,hero.y-ZH*.55));cam.x+=(tx-cam.x)*Math.min(1,dt*6);cam.y+=(ty-cam.y)*Math.min(1,dt*6);
  if(map.W<ZW)cam.x=(map.W-ZW)/2;if(map.H<ZH)cam.y=(map.H-ZH)/2;
  const o=nearest();if(o){actBtn.hidden=false;actBtn.textContent=label(o);hint.textContent=o.kind==='enc'?`${o.codes.map(V3.monName).join(' · ')}`:''}else{actBtn.hidden=true;hint.textContent=''}}
 /* 그리기 */
 const T0=performance.now();
 function drawSprite(src,x,y,hgt,o){o=o||{};const im=typeof src==='string'?img(src):src;if(!ok(im))return false;const k=hgt/im.naturalHeight;const w=im.naturalWidth*k;ctx.save();ctx.translate(x,y);if(o.flip)ctx.scale(-1,1);if(o.alpha!=null)ctx.globalAlpha=o.alpha;ctx.drawImage(im,-w*(o.ax!=null?o.ax:.5),-hgt*(o.ay!=null?o.ay:1),w,hgt);ctx.restore();return true}
 function shadow(x,y,rw){ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();ctx.ellipse(x,y,rw,rw*.35,0,0,Math.PI*2);ctx.fill()}
 function draw(now){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,VW,VH);ctx.scale(Z,Z);ctx.translate(-Math.round(cam.x),-Math.round(cam.y));const VWw=VW/Z,VHw=VH/Z;
  /* v3.3: 한 장으로 그린 바닥(반복 무늬·사각 경계 없음) */const BGI=map.bg?(bgIm||(bgIm=img(map.bg))):null;
  if(BGI&&ok(BGI)){const sx=Math.max(0,cam.x),sy=Math.max(0,cam.y),sw=Math.min(map.W-sx,VWw+2),sh=Math.min(map.H-sy,VHw+2);ctx.fillStyle='#4f7a3a';ctx.fillRect(cam.x,cam.y,VWw+2,VHw+2);ctx.drawImage(BGI,sx*BGI.naturalWidth/map.W,sy*BGI.naturalHeight/map.H,sw*BGI.naturalWidth/map.W,sh*BGI.naturalHeight/map.H,sx,sy,sw,sh)}else{
  if(ground&&ok(ground)){if(!gpat){gpat=ctx.createPattern(ground,'repeat')}ctx.save();const sc=.5;ctx.scale(sc,sc);ctx.fillStyle=gpat;ctx.fillRect(cam.x/sc,cam.y/sc,VWw/sc+2,VHw/sc+2);ctx.restore()}
  if(ashIm&&ok(ashIm)&&map.ash){if(!apat)apat=ctx.createPattern(ashIm,'repeat');ctx.save();ctx.fillStyle=apat;for(const [x,y,rx,ry] of map.ash)for(const f of [1.15,1,.85,.7]){ctx.globalAlpha=.3;ctx.beginPath();ctx.ellipse(x,y,rx*f,ry*f,0,0,Math.PI*2);ctx.fill()}ctx.restore()}else{ctx.fillStyle=['#7fb36a','#8a8f86','#c27b55','#5a4c48','#3c3550','#5b3a2c'][map.region|0]||'#7fb36a';ctx.fillRect(cam.x,cam.y,VW,VH)}
  }
  /* 길 */if(!(BGI&&ok(BGI))&&map.pts&&roadIm&&ok(roadIm)){if(!rpat)rpat=ctx.createPattern(roadIm,'repeat');ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();map.pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.strokeStyle='rgba(70,50,25,.35)';ctx.lineWidth=128;ctx.stroke();ctx.strokeStyle=rpat;ctx.lineWidth=116;ctx.stroke()}
  else if(map.pts&&!(BGI&&ok(BGI))){ctx.strokeStyle='rgba(240,220,170,.55)';ctx.lineWidth=70;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();map.pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();ctx.strokeStyle='rgba(255,245,210,.35)';ctx.lineWidth=40;ctx.stroke()}
  if(!map.pts&&map.id==='arteon'){ctx.fillStyle='rgba(200,190,170,.65)';ctx.fillRect(250,760,1700,90);ctx.fillRect(1180,500,90,560)}
  /* 출구 */for(const ex of EXITS){const t=(now-T0)/1000;ctx.save();ctx.translate(ex.x,ex.y);ctx.fillStyle='rgba(120,200,255,.3)';ctx.beginPath();ctx.ellipse(0,0,46+Math.sin(t*3)*4,18,0,0,Math.PI*2);ctx.fill();if(ex.lab){ctx.font='bold 14px system-ui,sans-serif';ctx.textAlign='center';const tw=ctx.measureText(ex.lab).width+16;ctx.fillStyle='rgba(14,20,50,.8)';ctx.fillRect(-tw/2,-58,tw,22);ctx.fillStyle='#bfe6ff';ctx.fillText(ex.lab,0,-42)}ctx.restore()}
  const L=[];for(const p of map.props)L.push(p);for(const b of (map.solid||[]))L.push(b);for(const n of map.npc)L.push(n);for(const e of map.enc)if(encState(e)!=='gone')L.push(e);L.push({kind:'hero',x:hero.x,y:hero.y});
  L.sort((a,b)=>a.y-b.y);const t=(now-T0)/1000;
  for(const o of L){if(o.x<cam.x-300||o.x>cam.x+VWw+300||o.y<cam.y-60||o.y>cam.y+VHw+500)continue;
   if(o.kind==='prop'&&o.v31){if(o.invis)continue;const src=v31src(o.key);if(src){const a=g.V31_ART[o.key];const fb=a&&a.b?a.b[3]:1;const hh=o.h/(a&&a.b?(a.b[3]-a.b[1]):1);if(!o.deco&&o.h>120)shadow(o.x,o.y-2,o.h*.32);drawSprite(src,o.x,o.y+hh*(1-fb),hh,{flip:o.flip})}continue}
   if(o.kind==='npc'&&o.v31){shadow(o.x,o.y,16);const a=g.V31_ART[o.v31];const hh=88/(a&&a.b?(a.b[3]-a.b[1]):1);drawSprite(v31src(o.v31),o.x,o.y+hh*(1-(a&&a.b?a.b[3]:1)),hh,{flip:o.x>hero.x});ctx.font='bold 13px system-ui,sans-serif';ctx.textAlign='center';const tw=ctx.measureText(o.n).width+12;ctx.fillStyle='rgba(14,20,50,.78)';ctx.fillRect(o.x-tw/2,o.y-112,tw,19);ctx.fillStyle='#fff1c4';ctx.fillText(o.n,o.x,o.y-98);
    const need=o.rescue?!V3.ui().seen['rescue:'+o.rescue]:!V3.ui().seen['talk:'+o.v31];if(need){const t=(now-T0)/1000;const yy=o.y-128+Math.sin(t*4)*4;ctx.fillStyle=o.rescue?'#ff6b4a':'#ffd34d';ctx.beginPath();ctx.arc(o.x,yy,12,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1a1030';ctx.font='900 16px system-ui,sans-serif';ctx.fillText(o.rescue?'!':'?',o.x,yy+6)}continue}
   if(o.kind==='sign'&&o.v31){const a=g.V31_ART[o.v31];const hh=80/(a&&a.b?(a.b[3]-a.b[1]):1);drawSprite(v31src(o.v31),o.x,o.y+hh*(1-(a&&a.b?a.b[3]:1)),hh);continue}
   if(o.kind==='prop'){const src=propSrc(o.key);if(src){const im=img(src);const base=o.key.startsWith('v:')?150:(KB()[o.key]&&KB()[o.key].size?KB()[o.key].size[1]*.42:120);drawSprite(src,o.x,o.y+8,base*o.s)}}
   else if(o.kind==='bld'){const src=kbsrc(o.b.key);if(src){const im=img(src);if(ok(im)){const w=o.b.w*1.25,hh=w*im.naturalHeight/im.naturalWidth;drawSprite(src,o.x,o.y+o.r*.5,hh)}}
    ctx.font='bold 15px system-ui,sans-serif';ctx.textAlign='center';const tw=ctx.measureText(o.b.n).width+16;ctx.fillStyle='rgba(20,24,48,.82)';ctx.fillRect(o.x-tw/2,o.y+o.r*.5+6,tw,22);ctx.fillStyle='#ffe9a8';ctx.fillText(o.b.n,o.x,o.y+o.r*.5+22)}
   else if(o.kind==='npc'){shadow(o.x,o.y,18);let src=o.key?kbsrc(o.key):null;if(o.id==='kael'){const rv=V3.read();const kc=(rv&&rv.ep2&&rv.ep2.ev&&rv.ep2.ev.rival&&rv.ep2.ev.rival.cls)||'sword';src='../game/lab/art/kael/kael-'+kc+'.webp'}if(o.id==='lumi')src=kbsrc('h.kid');
    if(src)drawSprite(src,o.x,o.y+4,o.key?70:96,{});ctx.fillStyle='#fff7c8';ctx.font='bold 13px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText(o.id==='kael'?'카엘':o.id==='lumi'?'루미':'',o.x,o.y-(o.key?78:102))}
   else if(o.kind==='sign'){drawSprite(kbsrc('p.signpost')||'',o.x,o.y+6,70)}
   else if(o.kind==='enc'){const st=encState(o);const look=V3.MON_LOOK[o.codes.find(E.isBossCode)||o.codes[0]]||'slime';const H=(o.boss?150:100)*(.9+V3.monSize(E.MASTER_PFX+E.CODE[o.codes[0]])*.4);const bob=Math.sin(t*2.4+o.i)*3;
    shadow(o.x,o.y,o.boss?52:36);if(st==='next'){ctx.strokeStyle=`rgba(255,${o.boss?120:220},90,${.5+Math.sin(t*4)*.3})`;ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(o.x,o.y,o.r+8,(o.r+8)*.4,0,0,Math.PI*2);ctx.stroke()}
    drawSprite(art('mon.'+look),o.x,o.y+4+bob,H,{alpha:st==='wait'?.55:1});
    if(o.codes.length>1){ctx.fillStyle='rgba(20,24,48,.85)';ctx.beginPath();ctx.arc(o.x+H*.35,o.y-H*.8,15,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 14px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText('×'+o.codes.length,o.x+H*.35,o.y-H*.8+5)}
    if(o.boss){ctx.fillStyle='#ffd34d';ctx.font='bold 16px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText('BOSS',o.x,o.y-H-8)}}
   else if(o.kind==='hero'&&C4on&&c4R&&hero.dir==='side'){shadow(hero.x,hero.y,22);const useL=hero.flip&&c4.L,R=useL?c4.L:c4R;   /* 왼쪽: 뒤집지 않고 칼집이 가까운 쪽에 보이는 왼쪽 전용 프레임 */
    /* 걷는 중: 이동 거리 → 프레임. 멈춘 직후 0.1초는 두 발 모은 프레임, 그다음 옆모습 원화 */
    let im=null,hh,ax=R.m.ax,ay=R.m.ground/R.m.h;
    if(hero.moving){let d=(hero.dist/R.k)%R.m.cyc,fi=0;while(fi<R.m.n-1&&d>=R.m.adv[fi]){d-=R.m.adv[fi];fi++}im=R.f[fi];hh=R.m.h*R.k}
    else if(hero.stopT<.1){im=R.f[2];hh=R.m.h*R.k}
    if(im&&ok(im))drawSprite(im,hero.x,hero.y+2,hh,{flip:hero.flip&&!useL,ax,ay});
    else{const a=V3A()['walk.'+cls+'.side.a'];const b=a&&a.b||[0,.38,1,.95];const brs=document.body.classList.contains('rm')?1:1+.012*Math.sin(performance.now()/420);const H2=C4FIG/(b[3]-b[1])*brs;drawSprite(walk.sidea||heroFallback,hero.x,hero.y+2+H2*(1-b[3]),H2,{flip:hero.flip})}}
   else if(o.kind==='hero'&&C4on&&c4[hero.dir]){shadow(hero.x,hero.y,22);const R=c4[hero.dir];   /* 3-0-04 위·아래 걷기(앞·뒷모습 부품 리그): 이동 거리 → 프레임, 멈춰 있으면 두 발 모은 1번 프레임 */
    let fi=0;if(hero.moving){let d=(hero.dist/R.k)%R.m.cyc;while(fi<R.m.n-1&&d>=R.m.adv[fi]){d-=R.m.adv[fi];fi++}}const im=R.f[fi];
    if(im&&ok(im))drawSprite(im,hero.x,hero.y+2,R.m.h*R.k,{ax:R.m.ax,ay:R.m.ground/R.m.h});else drawSprite(heroFallback,hero.x,hero.y+4,104,{})}
   else if(o.kind==='hero'&&C4on&&c4R){shadow(hero.x,hero.y,22);const kk='walk.'+cls+'.'+hero.dir+'.a';const a=V3A()[kk];const b=a&&a.b||[0,.38,1,.95];const hasC=!!walk[hero.dir+'c'];const ph=Math.floor(hero.t*(hasC?9:6));const step=hero.moving?(hasC?['a','c','b','c'][ph%4]:(ph%2?'b':'a')):'a';const im=walk[hero.dir+step]||heroFallback;const H2=C4FIG/(b[3]-b[1]);drawSprite(im,hero.x,hero.y+2+H2*(1-b[3]),H2,{})}
   else if(o.kind==='hero'){shadow(hero.x,hero.y,22);/* v3.3-B: 지나가는 프레임(c)이 있으면 4박자 a·c·b·c, 멈춰 있으면 숨쉬기 */const hasC=!!walk[hero.dir+'c'];const ph=Math.floor(hero.t*(hasC?9:6));const step=hero.moving?(hasC?['a','c','b','c'][ph%4]:(ph%2?'b':'a')):'a';const im=walk[hero.dir+step];const bob=hero.moving?(hasC?(step==='c'?-3:0):Math.abs(Math.sin(hero.t*12))*-3):0;const brs=hero.moving||document.body.classList.contains('rm')?1:1+.012*Math.sin(performance.now()/420);
    if(hasWalk&&im){drawSprite(im,hero.x,hero.y+4+bob,104*brs,{flip:hero.dir==='side'&&hero.flip})}else drawSprite(heroFallback,hero.x,hero.y+4+bob,104,{flip:hero.flip})}}
  /* v3.3 환경 움직임 (M-16): 무너진 집 연기·모닥불 빛·햇빛 먼지 — 가벼운 그리기만, 움직임 줄이기 설정이면 멈춤 */
  if(map.fx&&!document.body.classList.contains('rm')){for(const f of map.fx){if(f.x<cam.x-200||f.x>cam.x+VWw+200)continue;
    if(f.t==='smoke'){for(let i=0;i<6;i++){const k=((t*.18+i/6+f.x*.001)%1);const sx=f.x+Math.sin(k*5+i)*14+k*40,sy=f.y-k*230,sr=18+k*44;const gr=ctx.createRadialGradient(sx,sy,0,sx,sy,sr);gr.addColorStop(0,`rgba(120,118,125,${.22*(1-k)})`);gr.addColorStop(1,'rgba(120,118,125,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(sx,sy,sr,0,Math.PI*2);ctx.fill()}}
    else if(f.t==='glow'){const a=.22+Math.sin(t*9)*.05+Math.sin(t*23)*.03;const gr=ctx.createRadialGradient(f.x,f.y,4,f.x,f.y,120);gr.addColorStop(0,`rgba(255,170,60,${a})`);gr.addColorStop(1,'rgba(255,170,60,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.ellipse(f.x,f.y,120,70,0,0,Math.PI*2);ctx.fill()}}
   for(let i=0;i<14;i++){const px=cam.x+((i*173+t*12*(1+i%3))%(VWw+40))-20,py=cam.y+((i*97+Math.sin(t*.5+i)*30+t*6)%(VHw+40))-20;ctx.fillStyle=`rgba(255,240,190,${.25+.2*Math.sin(t*2+i)})`;ctx.beginPath();ctx.arc(px,py,1.6+(i%3)*.6,0,Math.PI*2);ctx.fill()}}
  if(target&&!pendingAct){ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(target.x,target.y,16,6,0,0,Math.PI*2);ctx.stroke()}}
 let fpsN=0,fpsT=performance.now();g.__v3x={hero,map,cam,get fps(){return g.__v3x._fps||0},interact,nearest,stats,HI:()=>HI};
 function loop(now){if(!alive)return;const dt=Math.min(.05,(now-last)/1000);last=now;update(dt);draw(now);fpsN++;if(now-fpsT>1000){g.__v3x._fps=fpsN*1000/(now-fpsT);fpsN=0;fpsT=now}raf=requestAnimationFrame(loop)}
 raf=requestAnimationFrame(loop);
 this._stop=()=>{alive=false;cancelAnimationFrame(raf);ro.disconnect();document.removeEventListener('keydown',kd);document.removeEventListener('keyup',ku)};
 /* 돌아왔을 때: 전투 사이 물약 */
 if(arg.back==='win'||arg.back==='gap'){const pi=V3.potInfo();if(pi&&pi.gap&&pi.list.length){setTimeout(()=>V3.bagPanel({gap:true}),300)}}
 if(isCh&&!back&&!V3.ui().seen['story:'+map.ch]&&V3.chState(map.ch)!=='done'){V3.ui().seen['story:'+map.ch]=1;V3.saveUi();setTimeout(()=>V3.sayStory(map.ch),250)}
 V3.evCheck()}};
V3.battleBg=(r,boss)=>{const k='bg.ep.r'+(r|0)+(boss?'b':'');if(g.DR.has(k))return k;const b=['bg.forest','bg.forest','bg.canyon','bg.volcano','bg.demon','bg.dragon'][r|0]||'bg.forest';const bb=b+'Boss';return boss&&g.DR.has(bb)?bb:b};   /* v3.1: EP1 지역 전용 배경 우선 */
SCREENS.v3gap={async enter(){V3.backFromBattle('gap')}};
})(window);
