/* B-env-03 4단계 지도: 월드맵 → 에피소드 지도 → 챕터 묶음 상세 지도 → 챕터 탐험
   - 월드맵: 지역(챕터) 표시·길·지역 안개를 숨기고 에피소드 구역만 보여 줌. EP1 만 선택 가능, EP2~6 잠김(가안 구역).
   - 에피소드 지도(새 화면 'episode'): 별도 고해상도 그림 위에 권역 경계·진행률·챕터 위치·진행 경로를 자료 레이어로 그림.
   - 챕터 묶음 상세 지도: 기존 지역 화면(새벽골은 v3.3 조감도) 그대로, 돌아가기만 에피소드 지도로.
   - 확대 연출: 같은 구도를 카메라로 확대한 뒤 다음 지도로 바꿔 끼움(그림 해상도는 다음 지도 것). 복귀 시 선택·확대 상태 복원.
   진행 판정·잠금·전투·저장은 기존(V3.chState 등) 그대로 읽기만 함. */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on||!g.DR||!g.V3)return;
const M=ENVB.MAPS;if(!M)return;
const {$,$$,esc,art,snd,bgm,SCREENS,go,toast}=g.DR;const V3=g.V3;const E=g.BP2.EP1V2;
const ART='../game/lab/art/';
const NAV_KEY='envb-nav';
const nav=()=>{try{return JSON.parse(sessionStorage.getItem(NAV_KEY)||'{}')}catch(e){return {}}};
const setNav=o=>{try{sessionStorage.setItem(NAV_KEY,JSON.stringify(Object.assign(nav(),o)))}catch(e){}};
const ST_N={done:'완료',cur:'진행 중',open:'열림',lock:'잠김'};
const EP1=M.episodes[0];
function bState(b){const st=b.chapters.map(c=>V3.chState(c));if(st.every(s=>s==='done'))return 'done';if(st.some(s=>s==='cur'||s==='open'))return 'cur';return 'lock'}
const bDone=b=>b.chapters.filter(c=>V3.chState(c)==='done').length;
const epDone=()=>E.CHAPTERS.filter(c=>V3.chState(c.ch)==='done'&&ENVB.MAPS.dn(c.ch)).length;/* 보이는 개수는 번호 있는 챕터(21개)만, 이벤트 제외 */
const curCh=()=>{const p=V3.progress();return p.next||1};
const curBundle=()=>M.bundleOf(curCh())||M.bundles[0];
const rm=()=>document.body.classList.contains('rm')||matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function css(){if(document.getElementById('envb-maps-css'))return;const s=document.createElement('style');s.id='envb-maps-css';s.textContent=`
/* 공통: 상단 경로 */
.gm-place .envb-crumb{display:flex;align-items:center;gap:2px;flex-wrap:nowrap;white-space:nowrap;overflow:hidden;max-width:min(52vw,560px)}
.gm-place .envb-crumb button{all:unset;cursor:pointer;padding:2px 4px;border-radius:6px;color:#f3dfa8;font-weight:700}
.gm-place .envb-crumb button:hover{background:rgba(255,255,255,.12)}
.gm-place .envb-crumb b{padding:2px 4px;color:#fff;overflow:hidden;text-overflow:ellipsis}
.gm-place .envb-crumb .pt{display:inline-flex;align-items:center}
.gm-place .envb-crumb i{font-style:normal;opacity:.6;margin:0 1px}
@media (max-width:900px){.gm-place .envb-crumb{max-width:44vw;font-size:12px}.gm-place .envb-crumb .lg{display:none}.gm-place .envb-crumb .lg+.pt:not(.lg)>i{display:none}}
/* 월드맵: 챕터·지역 표시 숨김, 에피소드 구역 */
.w33.envb-l4 .rd33,.w33.envb-l4 .fx33 .fog,.w33.envb-l4 .mk3[data-mk^="r"]{display:none!important}
.w33.envb-l4 .envb-ep path{display:none}
.w33 .envb-zones{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.w33 .envb-zones path{pointer-events:none;stroke-linejoin:round;stroke-linecap:round}
/* 진행 가능한 에피소드: 바깥을 살짝 어둡게, 경계를 따라 부드러운 빛 + 가는 금선 (사각형 선택 틀 없음) */
.w33 .envb-zones .z-dim{fill:rgba(10,5,22,.26);fill-rule:evenodd}
.w33 .envb-zones .z-glow{fill:none;stroke:rgba(255,210,110,.22);stroke-width:30}
.w33 .envb-zones .z-glow2{fill:none;stroke:rgba(255,220,130,.35);stroke-width:13}
.w33 .envb-zones .z-open{fill:rgba(255,226,150,.04);stroke:rgba(255,236,170,.95);stroke-width:4}
.w33 .envb-zones .z-open.sel{fill:rgba(255,226,150,.09)}
/* 잠긴 에피소드: 바깥 쪽 경계만 옅은 점선 (안 내용·이름 외 정보 없음) */
.w33 .envb-zones .z-lock{fill:none;stroke:rgba(235,225,255,.42);stroke-width:4;stroke-dasharray:2 15}
.w33.zn .envb-zones .z-dim{fill:rgba(10,5,22,.16)}
.w33 .envb-zones text{font:900 54px system-ui,sans-serif;text-anchor:middle;paint-order:stroke;stroke:rgba(20,14,40,.9);stroke-width:13;pointer-events:none}
.w33 .envb-zones .t-open{fill:#ffe9a8}.w33 .envb-zones .t-lock{fill:rgba(225,218,245,.8);font-size:40px}
.w33 .envb-zones .t-sub{font-size:34px;fill:#fff}
/* 에피소드 지도 */
.envb-epw .v3-wmap{background:#2a0c18}
.envb-epw .eplayer{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
.envb-epw .eplayer>img{position:absolute;inset:0;width:100%;height:100%;display:block;user-select:none;-webkit-user-drag:none}
.envb-epw .eplayer>img.hi{opacity:0;transition:opacity .25s}.envb-epw .eplayer>img.hi.on{opacity:1}
.envb-epw svg.epsv{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
/* B-R02: 원형 권역 테두리·숫자 원 없음. 권역 판정은 보이지 않는 면, 선택은 테두리 없는 부드러운 빛 */
.envb-epw .ar{fill:rgba(0,0,0,0);stroke:none;cursor:pointer;pointer-events:all}
.envb-epw .sl{pointer-events:none;opacity:0;transition:opacity .3s}.envb-epw .sl.on{opacity:1}
.envb-epw .pth{fill:none;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.envb-epw .pth.all{stroke:rgba(255,250,232,.85);stroke-width:8;stroke-dasharray:.1 20;filter:drop-shadow(0 0 2px rgba(60,30,0,.9))}
.envb-epw .pth.done{stroke:#ffd451;stroke-width:12;stroke-dasharray:.1 20;filter:drop-shadow(0 0 3px rgba(120,70,0,.9))}
/* 이름판: 그림 위 작은 판 + 챕터 범위(작은 글자) + 상태 보조 표시 */
.envb-epw .bl{position:absolute;transform:translate(-50%,-100%) scale(var(--inv,1));transform-origin:50% 100%;white-space:nowrap;text-align:center;cursor:pointer;pointer-events:auto;background:none;border:0;padding:0;font:inherit}
.envb-epw .bl b{position:relative;display:block;padding:5px 14px 4px;border-radius:9px;background:linear-gradient(#fff1cf,#e9cf98);color:#4a2c10;font:900 16px/1.15 system-ui;box-shadow:0 0 0 2px #7a4f1e,0 3px 0 #5a3812,0 5px 8px rgba(0,0,0,.45)}
.envb-epw .bl small{display:block;margin-top:4px;font:800 11.5px/1 system-ui;color:#fff;text-shadow:0 1px 2px #000,0 0 3px #000,0 0 6px #000}
.envb-epw .bl .st{position:absolute;right:-9px;top:-9px;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font:900 11px/1 system-ui;font-style:normal;box-shadow:0 0 0 2px #fff,0 2px 3px rgba(0,0,0,.5)}
.envb-epw .bl.st-done .st{background:#3bb75a;color:#fff}
.envb-epw .bl.st-cur .st{background:#ff9d1c;color:#fff}
.envb-epw .bl.st-cur b{box-shadow:0 0 0 2px #7a4f1e,0 0 0 4px #ffd451,0 3px 0 #5a3812,0 0 14px rgba(255,200,60,.9)}
.envb-epw .bl.st-lock b{background:linear-gradient(#e2dccd,#bdb3a0);color:#4d4538}
.envb-epw .bl.st-lock .st{background:#5b5468;color:#fff;font-size:10px}
.envb-epw .bl.sel b{transform:translateY(-2px)}
.envb-epw .hero{position:absolute;transform:translate(-50%,-92%) scale(var(--inv,1));transform-origin:50% 92%;width:64px;pointer-events:none;filter:drop-shadow(0 3px 2px rgba(0,0,0,.6))}
.envb-epw .hero img{width:100%;display:block;position:relative}.envb-epw .hero::before{content:'';position:absolute;left:50%;bottom:6%;width:60px;height:20px;transform:translate(-50%,50%);border-radius:50%;border:3px solid rgba(255,212,80,.95);box-shadow:0 0 10px rgba(255,200,60,.9)}
.envb-epw .kd{position:absolute;transform:translate(-50%,-80%) scale(var(--inv,1));transform-origin:50% 80%;all-unset:none;background:none;border:0;cursor:pointer;text-align:center;padding:0}
.envb-epw .kd img{width:62px;display:block;margin:auto;filter:drop-shadow(0 3px 3px rgba(0,0,0,.6))}
.envb-epw .kd b{display:inline-block;padding:2px 8px;border-radius:8px;background:rgba(24,16,44,.9);color:#fff3cf;font:800 12px system-ui;box-shadow:inset 0 0 0 2px #e8c77a}
.envb-epw .envb-epmenu{position:absolute;left:calc(var(--sa-l,0px) + 10px);top:auto;bottom:calc(var(--sa-b,0px) + 92px);right:auto;z-index:6;display:flex;gap:6px}
@media (max-height:500px){.envb-epw .envb-epmenu{left:calc(var(--sa-l,0px) + 72px);bottom:10px}}
.envb-epw .eptools{position:absolute;left:calc(var(--sa-l,0px) + 10px);bottom:calc(var(--sa-b,0px) + 86px);display:flex;flex-direction:column;gap:6px;z-index:5}
.v3-world .v3-side.envb-card{bottom:auto;width:min(320px,36vw);max-height:calc(100% - 160px)}
.v3-world .v3-side.envb-card .v3-chl li{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-height:500px){.v3-world .v3-side.envb-card{width:min(280px,38vw);padding:10px 12px;font-size:13px;max-height:calc(100% - var(--sa-t,0px) - 74px)}.v3-world .v3-side.envb-card .gm-btn{margin:4px 0}.v3-world .v3-side.envb-card h3{font-size:16px;margin:0 0 2px}}
.envb-epw .v3-side .v3-chl{margin:6px 0;padding:0;list-style:none}.envb-epw .v3-side .v3-chl li{padding:3px 0;border-bottom:1px solid rgba(255,255,255,.08)}
.envb-epw .v3-side .v3-chl li i{float:right;font-style:normal;opacity:.8;font-size:12px}
.envb-epw .v3-side .v3-chl li.st-lock{opacity:.6}
.envb-epw .v3-side .pgb{height:8px;border-radius:4px;background:rgba(0,0,0,.4);overflow:hidden;margin:4px 0 8px}.envb-epw .v3-side .pgb i{display:block;height:100%;background:#ffd76a}
/* B-R03 챕터 묶음 상세 지도: 장소 옆 간결한 이름(CH 번호+제목)·상태 보조 표시, 잠금은 옅은 안개+회색 판 */
.v33r.envb-rg .v3-node.n33 span{display:inline-flex;align-items:center;gap:6px;font:800 13px/1.15 system-ui;color:#3e2610;background:linear-gradient(#fff1cf,#e6c98e);border:0;border-radius:10px;padding:4px 11px 4px 8px;box-shadow:0 0 0 2px #7a4f1e,0 3px 0 #5a3812,0 5px 8px rgba(0,0,0,.45);transform:translateY(55%)}
.v33r.envb-rg .v3-node.n33 span em{font-style:normal;font:900 12px/1 system-ui;color:#fff;background:#7a4f1e;border-radius:6px;padding:3px 5px}
.v33r.envb-rg .v3-node.n33 span i.sb{font-style:normal;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font:900 10px/1 system-ui;color:#fff;box-shadow:0 0 0 2px #fff}
.v33r.envb-rg .v3-node.n33.st-done span i.sb{background:#3bb75a}.v33r.envb-rg .v3-node.n33.st-cur span i.sb,.v33r.envb-rg .v3-node.n33.st-open span i.sb{background:#ff9d1c}
.v33r.envb-rg .v3-node.n33.st-lock span{background:linear-gradient(#e4ded0,#bfb5a2);color:#4d4538}.v33r.envb-rg .v3-node.n33.st-lock span em{background:#5b5468}.v33r.envb-rg .v3-node.n33.st-lock span i.sb{background:#5b5468}
.v33r.envb-rg .v3-node.n33.st-cur span{box-shadow:0 0 0 2px #7a4f1e,0 0 0 4px #ffd451,0 3px 0 #5a3812,0 0 14px rgba(255,200,60,.9)}
.v33r.envb-rg .v3-node.n33.sel span{background:linear-gradient(#ffe48a,#f0b93a);color:#2a1606}
.v33r.envb-rg .v3-node.n33 .lk{display:none}
.v33r.envb-rg .v3-node.n33.st-cur{animation:none}
.v33r.envb-rg .v3-node.n33.st-cur::before{content:'';position:absolute;inset:8%;border-radius:50%;background:radial-gradient(closest-side,rgba(255,226,120,.34),rgba(255,226,120,0));pointer-events:none}
.v33r.envb-rg .fog33 i{width:15%;background:radial-gradient(closest-side,rgba(232,234,244,.55),rgba(220,224,236,.28) 55%,rgba(220,224,236,0))}
.v33r.envb-rg .v3-cinfo{align-self:start;max-height:calc(100% - 16px);width:min(310px,36vw);font-size:13px;position:relative}
.v33r.envb-rg .v3-cinfo.hid{display:none}
.v33r.envb-rg .v3-cinfo>p+p{display:none}
.v33r.envb-rg .v3-cinfo .envb-x{position:absolute;right:8px;top:8px;width:32px;height:32px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.35);color:#fff;font:700 15px system-ui;cursor:pointer;z-index:2}
.v33r.envb-rg .v3-cinfo .ch-h{padding-right:36px}
.v33r.envb-rg .kd33{position:absolute;transform:translate(-50%,-85%);background:none;border:0;padding:0;cursor:pointer;text-align:center;z-index:2}
.v33r.envb-rg .kd33 img{width:58px;display:block;margin:auto;filter:drop-shadow(0 3px 3px rgba(0,0,0,.6))}
.v33r.envb-rg .kd33 b{display:inline-block;padding:2px 8px;border-radius:8px;background:rgba(24,16,44,.9);color:#fff3cf;font:800 12px system-ui;box-shadow:inset 0 0 0 2px #e8c77a}
/* 화면 바뀜: 어둡게 덮었다 걷기 */
.envb-fade{position:fixed;inset:0;z-index:9000;background:#0a0716;opacity:0;pointer-events:none;transition:opacity .22s}
.envb-fade.on{opacity:1}
.v33r.envb-rg.envb-fixed .rst33{width:var(--fw)!important;height:var(--fh)!important;transform:translate(var(--fx),var(--fy))!important}
.v33r.envb-rg.envb-fixed .v3-rmap{cursor:default}
.scr-world .v3-zoom{display:none!important}
.envb-zin{animation:envbzin .5s cubic-bezier(.2,.7,.2,1) both}
@keyframes envbzin{from{transform:scale(1.35);opacity:.15}to{transform:none;opacity:1}}
.envb-zout{animation:envbzout .45s cubic-bezier(.2,.7,.2,1) both}
@keyframes envbzout{from{transform:scale(.8);opacity:.2}to{transform:none;opacity:1}}
body.rm .envb-zin,body.rm .envb-zout{animation:none}`;document.head.appendChild(s)}
/* 지도 고정 구도: 바퀴·끌기·두 손가락 확대를 막고(같은 요소의 기존 처리보다 먼저), 화면 크기가 바뀌면 다시 맞춤 */
function fixLock(wrap,refit){const stop=e=>{e.stopImmediatePropagation();if(e.type==='wheel')e.preventDefault()};wrap.addEventListener('wheel',stop,{capture:true,passive:false});wrap.addEventListener('pointermove',stop,true);
 new ResizeObserver(()=>refit()).observe(wrap)}
async function fade(on){let f=document.querySelector('.envb-fade');if(!f){f=document.createElement('div');f.className='envb-fade';document.body.appendChild(f)}
 if(rm())return;f.getBoundingClientRect();f.classList.toggle('on',on);await sleep(230)}

/* ---------- 상단 경로 ---------- */
const CRUMB={world:[],episode:['world'],region:['world','episode'],explore:['world','episode','region']};
function crumb(root,parts){const p=root.querySelector('.gm-topbar .gm-place .gm-cap');if(!p)return;
 p.innerHTML=`<span class="envb-crumb" aria-label="지금 위치">${parts.map((x,i)=>`<span class="pt${x.lg?' lg':''}">${i?'<i aria-hidden="true">›</i>':''}${x.go&&i<parts.length-1?`<button data-crumb="${x.go}" data-r="${x.r==null?'':x.r}">${esc(x.t)}</button>`:`<b>${esc(x.t)}</b>`}</span>`).join('')}</span>`;
 p.onclick=e=>{const b=e.target.closest('[data-crumb]');if(!b)return;e.stopPropagation();snd('ui.click');const t=b.dataset.crumb;
  if(t==='world')goWorldFrom();else if(t==='episode')go('episode',{from:+b.dataset.r||0});else if(t==='region')go('region',{region:+b.dataset.r})}}
let lastScr=null;
function goWorldFrom(){go('world',{envbBack:'ep1'})}

/* ---------- 1. 월드맵 ---------- */
const w=SCREENS.world;const wEnter=w.enter;
w.enter=async function(root,arg){arg=arg||{};const back=arg.envbBack;
 const r=await wEnter.call(this,root,Object.assign({},arg,{instant:true}));
 try{css();worldL4(root,back)}catch(e){console.error('[envB] maps world',e)}return r};
function worldL4(root,back){
 const layer=root.querySelector('.w33');const api=V3.W33&&V3.W33.api;if(!layer||!api)return;
 layer.classList.add('envb-l4');
 const ns='http://www.w3.org/2000/svg';const sv=document.createElementNS(ns,'svg');sv.setAttribute('class','envb-zones');sv.setAttribute('viewBox','0 0 4096 3072');
 const done=epDone(),tot=E.CHAPTERS.filter(c=>ENVB.MAPS.dn(c.ch)).length;
 const openZ=M.episodes.filter(z=>z.open);
 /* 잠긴 구역은 열린 구역과 맞닿은 부분을 빼고 그림(겹선 방지) */
 /* B-R15: 경계 자료가 촘촘하지 않아도 맞닿은 선을 찾도록 선분까지 거리로 판정 */const near=(p,poly)=>{for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1;let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L;t=t<0?0:t>1?1:t;const x=a[0]+t*dx-p[0],y=a[1]+t*dy-p[1];if(x*x+y*y<34*34)return true}return false};
 const lockD=z=>{const runs=[];let cur=[];for(const p of z.poly){if(openZ.some(o=>near(p,o.poly)||M.inPoly(o.poly,p[0],p[1]))){if(cur.length>1)runs.push(cur);cur=[]}else cur.push(p)}if(cur.length>1)runs.push(cur);
  if(runs.length>1&&z.poly.length&&runs[0][0]===z.poly[0]&&runs.at(-1).at(-1)===z.poly.at(-1)){runs[0]=runs.pop().concat(runs[0])}
  return runs.map(r=>'M'+r.map(p=>p.join(',')).join(' L')).join(' ')};
 sv.innerHTML=`<path class="z-dim" d="M0,0 H4096 V3072 H0 Z ${openZ.map(z=>z.d).join(' ')}"/>`+M.episodes.map(z=>{const op=z.open;
  return op?`<path class="z-glow" d="${z.d}"/><path class="z-glow2" d="${z.d}"/><path class="z-open" data-ep="${z.id}" d="${z.d}"/><text class="t-open" x="${z.label[0]}" y="${z.label[1]}">${esc(z.name)}</text><text class="t-sub" x="${z.label[0]}" y="${z.label[1]+48}">${done}/${tot} 챕터</text>`
   :`<path class="z-lock" data-ep="${z.id}" d="${lockD(z)}"/><text class="t-lock" x="${z.label[0]}" y="${z.label[1]}">🔒 ${esc(z.name)}</text>`}).join('');
 const old=layer.querySelector('.envb-ep');layer.insertBefore(sv,layer.querySelector('.nm33')||null);
 if(old)old.style.display='none';
 const wrap=root.querySelector('.v3-wmap'),side=root.querySelector('.v3-side');
 const fitEP=()=>{const [vw,vh]=api.size();const R=EP1.rect;return {x:R[0]+R[2]/2,y:R[1]+R[3]/2,s:Math.max(vw/R[2],vh/R[3])}};
 const epInfo=id=>{const z=M.episodes.find(x=>x.id===id);if(!z)return;sv.querySelectorAll('path').forEach(p=>p.classList.toggle('sel',p.dataset.ep===id));
  let body;if(z.open){const cb=curBundle();body=`<h3>${esc(z.name)}</h3><p>에레시아 대륙 · 챕터 ${tot}개 · 권역 ${M.bundles.length}곳</p>
   <div class="pgb" style="height:8px;border-radius:4px;background:rgba(0,0,0,.4);overflow:hidden;margin:6px 0"><i style="display:block;height:100%;width:${done/tot*100}%;background:#ffd76a"></i></div>
   <p class="gm-sub">완료 ${done}/${tot} · 지금 권역: ${esc(cb.name)} (${ENVB.MAPS.chTag(curCh())})</p>
   <button class="gm-btn" data-envb-ep="${z.id}">에피소드 지도 열기</button>`}
  else body=`<h3>${esc(z.name)}</h3><p class="v3-lockmsg">아직 열리지 않았어요</p><p class="gm-sub">${esc(z.unlock.txt||'앞 에피소드를 마치면 열려요')}</p>`;
  side.innerHTML=`<button class="v3-x" data-close aria-label="닫기">✕</button>${body}`;side.classList.add('on','envb-card')};
 /* 끌기와 구분해서 누르기만 받음 */
 let t0=null;wrap.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.mk3,.v3-zoom,.v3-side')){t0=null;return}const r=wrap.getBoundingClientRect(),c=api.cam,wx=(e.clientX-r.left-c.x)/c.s,wy=(e.clientY-r.top-c.y)/c.s;const z=M.epAt(wx,wy);t0=z?{id:z.id,x:e.clientX,y:e.clientY}:null},true);
 wrap.addEventListener('pointerup',e=>{if(!t0)return;const id=t0.id,d=Math.abs(e.clientX-t0.x)+Math.abs(e.clientY-t0.y);t0=null;if(d>10||e.target.closest&&e.target.closest('.mk3'))return;snd('ui.click');const z=M.episodes.find(x=>x.id===id);/* 2026-12-17 사용자 정정: 지도 '확대'가 아니라 지도 모드 전환 — 열린 에피소드는 바로 에피소드 지도 화면으로, 잠긴 곳은 정보 창만 */if(z&&z.open)enterEp(id);else epInfo(id)},true);
 side.addEventListener('click',async e=>{const b=e.target.closest('[data-envb-ep]');if(!b)return;e.stopPropagation();snd('ui.ok');await enterEp(b.dataset.envbEp)},true);
 /* '지금 위치' 단추: 지역 대신 에피소드 구역 */
 root.addEventListener('click',e=>{const b=e.target.closest('[data-w="cur"]');if(!b)return;e.stopPropagation();snd('ui.ok');enterEp('ep1')},true);
 async function enterEp(id){if(id!=='ep1')return;const c=api.cam,[vw,vh]=api.size();setNav({world:{x:(vw/2-c.x)/c.s,y:(vh/2-c.y)/c.s,s:c.s,vw,vh}});
  side.classList.remove('on');await fade(true);go('episode',{ep:id},{instant:true,force:true});setTimeout(()=>fade(false),60)}
 /* 첫 화면·복귀 */
 const f=fitEP();const sv0=nav().world;
 /* 월드맵 = 네 대륙 전체 고정 구도(끌기·확대 없음). 에피소드 지도에서 돌아오면 EP1 선택 상태(강조 + 정보 창)를 되살림 */
 const all=()=>{const [vw,vh]=api.size();const d=document.querySelector('.gm-dock');const r=d&&d.getBoundingClientRect();const bot=r&&r.width>r.height?r.height:0,lef=r&&r.height>=r.width?r.width:0;return Math.min((vw-lef)/4096,(vh-bot)/3072)};
 const fixW=()=>{const [vw,vh]=api.size();const d=document.querySelector('.gm-dock');const r=d&&d.getBoundingClientRect();const bot=r&&r.width>r.height?r.height:0,lef=r&&r.height>=r.width?r.width:0;const s=all();api.cam.s=s;api.cam.x=lef+(vw-lef-4096*s)/2;api.cam.y=(vh-bot-3072*s)/2;api.apply()};
 fixLock(wrap,fixW);fixW();if(back==='ep1')epInfo('ep1');void f;void sv0;
 lastScr='world';
}

/* ---------- 2. 에피소드 지도 ---------- */
SCREENS.episode={leave(){if(this._off)this._off()},async enter(root,arg){arg=arg||{};bgm('field');if(!V3.hasChar()){go('title',null,{force:true});return}css();V3.syncS();root.classList.add('scr-world');
 const EPI=EP1,[IW,IH]=EPI.img;const cb=curBundle();const cc=curCh();const d=V3.read()||{};
 root.innerHTML=V3.chrome(root,'world',EPI.name)+`<div class="v3-world v33 envb-epw"><div class="v3-wmap" tabindex="0" aria-label="에피소드 1 지도. 권역을 눌러 확대해요"><div class="eplayer" style="width:${IW}px;height:${IH}px">
  <img class="lo" src="${ART+EPI.bgSmall}" alt="에피소드 1 지도" draggable="false"><img class="hi" alt="" draggable="false">
  <svg class="epsv" viewBox="0 0 ${IW} ${IH}"><defs><radialGradient id="envb-sl"><stop offset="0" stop-color="#fff3c0" stop-opacity=".34"/><stop offset=".6" stop-color="#ffd970" stop-opacity=".14"/><stop offset="1" stop-color="#ffd970" stop-opacity="0"/></radialGradient></defs>${M.bundles.map(b=>`<ellipse class="sl" data-sl="${b.id}" cx="${b.lay.c[0]}" cy="${b.lay.c[1]}" rx="300" ry="230" fill="url(#envb-sl)"/>`).join('')}${pathSvg()}${M.bundles.map(b=>`<polygon class="ar st-${bState(b)}" data-b="${b.id}" points="${b.lay.area.map(p=>p.join(',')).join(' ')}"><title>${esc(b.name)}</title></polygon>`).join('')}</svg>
    ${M.bundles.map(b=>{const s=bState(b),n=b.chapters.filter(c=>ENVB.MAPS.dn(c)&&V3.chState(c)==='done').length,t=b.chapters.filter(c=>ENVB.MAPS.dn(c)).length;return `<button class="bl st-${s}" data-b="${b.id}" data-y0="${b.lay.lab[1]}" style="left:${b.lay.lab[0]}px;top:${b.lay.lab[1]}px" aria-label="${esc(b.name)} ${ST_N[s]}"><b>${esc(b.name)}<i class="st" aria-hidden="true">${s==='done'?'✓':s==='cur'?'▶':'🔒'}</i></b><small>${ENVB.MAPS.chRange(b.chapters)}${s==='lock'?'':` · ${n}/${t}`}</small></button>`}).join('')}
  ${heroHtml(cc,d.cls)}${kdHtml()}
 </div></div>
 <div class="v3-zoom z33"><button class="gm-ibtn" data-z="+" aria-label="확대"><span>＋</span></button><button class="gm-ibtn" data-z="-" aria-label="축소"><span>－</span></button><button class="gm-ibtn" data-z="0" aria-label="지금 권역으로"><span>◎</span></button></div>
 <div class="v3-wmenu envb-epmenu"><button class="gm-btn alt" data-ep-back>◀ 월드맵</button></div>
 <aside class="v3-side gm-frame" aria-live="polite"></aside></div>`;
 g.DR_UI.wire(root);crumb(root,[{t:'월드맵',go:'world'},{t:EPI.name}]);
 const wrap=$('.v3-wmap',root),layer=$('.eplayer',root),side=$('.v3-side',root),hi=$('img.hi',root);const bls=[...root.querySelectorAll('.bl')];
 hi.onload=()=>hi.classList.add('on');
 const cam={x:0,y:0,s:1};let vw=1,vh=1;const cover=()=>Math.max(vw/IW,vh/IH),maxS=()=>cover()*3;
 /* 2차 재수정 5·7항: 에피소드 지도는 6권역이 한 화면에 다 보이는 '전체 보기'가 가장 작은 배율 (아래·왼쪽 메뉴 띠 제외) */
 const dockPad=()=>{const d=document.querySelector('.gm-dock');const r=d&&d.getBoundingClientRect();return {b:r&&r.width>r.height?r.height:0,l:r&&r.height>=r.width?r.width:0}};
 const fitAll=()=>{const p=dockPad();return Math.min((vw-p.l)/IW,(vh-p.b)/IH)},minS=()=>fitAll();
 const clamp=()=>{cam.s=Math.max(minS(),Math.min(maxS(),cam.s));const mw=IW*cam.s,mh=IH*cam.s,p=dockPad();cam.x=mw<=vw-p.l?p.l+(vw-p.l-mw)/2:Math.min(p.l,Math.max(vw-mw,cam.x));cam.y=mh<=vh-p.b?(vh-p.b-mh)/2:Math.min(0,Math.max(vh-p.b-mh,cam.y))};
 const apply=()=>{clamp();layer.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.s})`;layer.style.setProperty('--inv',(1/cam.s).toFixed(4));
  if(!hi.src&&cam.s*(g.devicePixelRatio||1)*IW>1100)hi.src=ART+EPI.bg;
  const tb=root.querySelector('.gm-topbar');const tbB=tb?tb.getBoundingClientRect().bottom-wrap.getBoundingClientRect().top:60;const minY=(tbB+44-cam.y)/cam.s;bls.forEach(l=>{l.style.top=Math.max(+l.dataset.y0,minY)+'px'})};
 const focus=(x,y,s)=>{cam.s=s||cam.s;cam.x=vw/2-x*cam.s;cam.y=vh/2-y*cam.s;apply()};
 const fly=(x,y,s,ms=650)=>new Promise(res=>{const a={...cam};const tg={s:Math.max(minS(),Math.min(maxS(),s||cam.s))};tg.x=vw/2-x*tg.s;tg.y=vh/2-y*tg.s;
  if(rm()){focus(x,y,tg.s);return res()}const t0=performance.now();const st=t=>{const k=Math.min(1,(t-t0)/ms),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;cam.s=a.s+(tg.s-a.s)*e;cam.x=a.x+(tg.x-a.x)*e;cam.y=a.y+(tg.y-a.y)*e;apply();if(k<1)requestAnimationFrame(st);else res()};requestAnimationFrame(st)});
 const zoomAt=(f,px,py)=>{const s0=cam.s;cam.s=Math.max(minS(),Math.min(maxS(),cam.s*f));const k=cam.s/s0;cam.x=px-(px-cam.x)*k;cam.y=py-(py-cam.y)*k;apply()};
 const fit=()=>{vw=wrap.clientWidth||1;vh=wrap.clientHeight||1;cam.s=fitAll();cam.x=0;cam.y=0;apply()};/* 늘 6권역 전체 *//* 확대 연출 중 transform 영향 없게 */
 fit();const ro=new ResizeObserver(()=>fit());ro.observe(wrap);
 /* 끌기·확대 */
 const P=new Map();let drag=null,pinch=null,tap=null;
 wrap.addEventListener('pointerdown',e=>{tap={el:e.target,x:e.clientX,y:e.clientY};wrap.setPointerCapture(e.pointerId);P.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(P.size===1)drag={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y};else if(P.size===2){const [a,b]=[...P.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),s:cam.s};drag=null;tap=null}});
 wrap.addEventListener('pointermove',e=>{if(!P.has(e.pointerId))return;P.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&P.size===2)return;/* 고정 구도: 두 손가락 확대 없음 */
  /* 고정 구도: 끌기 이동 없음 */});
 const up=e=>{if(e.type==='pointerup'&&tap&&P.size===1&&Math.abs(e.clientX-tap.x)+Math.abs(e.clientY-tap.y)<10){const a=tap.el.closest&&(tap.el.closest('.kd')||tap.el.closest('[data-b]'));
   if(a&&a.dataset.b){const B=M.bundles.find(x=>x.id===a.dataset.b);/* 열린 권역 = 바로 상세 지도 화면, 잠긴 권역 = 정보 창 */if(B&&bState(B)!=='lock')enterB(B);else pick(a.dataset.b,false)}else if(a)go('kingdom')}
  tap=null;P.delete(e.pointerId);if(P.size<2)pinch=null;if(!P.size)drag=null};
 wrap.addEventListener('pointerup',up);wrap.addEventListener('pointercancel',up);
 wrap.addEventListener('wheel',e=>{e.preventDefault()},{passive:false});/* 고정 구도: 바퀴 확대 없음 */
 $('.v3-zoom',root).onclick=e=>{const b=e.target.closest('[data-z]');if(!b)return;snd('ui.click');const z=b.dataset.z;if(z==='+')zoomAt(1.3,vw/2,vh/2);else if(z==='-')zoomAt(1/1.3,vw/2,vh/2);else{pick(cb.id,true)}};
 /* 권역 정보 */
 let selB=null;
 function pick(id,flyTo){const b=M.bundles.find(x=>x.id===id);if(!b)return;selB=b;snd('ui.click');const s=bState(b),n=b.chapters.filter(c=>ENVB.MAPS.dn(c)&&V3.chState(c)==='done').length,t=b.chapters.filter(c=>ENVB.MAPS.dn(c)).length;
  root.querySelectorAll('.ar').forEach(a=>a.classList.toggle('sel',a.dataset.b===id));root.querySelectorAll('.sl').forEach(a=>a.classList.toggle('on',a.dataset.sl===id));bls.forEach(a=>a.classList.toggle('sel',a.dataset.b===id));
  const cs=b.chapters.map(ch=>V3.chOf(ch));
  side.innerHTML=`<button class="v3-x" data-close aria-label="닫기">✕</button><h3>${esc(b.name)}</h3><p class="gm-sub">${ENVB.MAPS.chRange(b.chapters)} · 권장 레벨 Lv.${cs[0].lv[0]}~${cs.at(-1).lv[1]}</p>
   ${s==='lock'?`<p class="v3-lockmsg">${esc(b.unlock.txt)}</p>`:`<button class="gm-btn" data-go-b="${b.id}">${b.detail.bg?'상세 지도로':'지역 지도로'}</button>`}
   <div class="pgb"><i style="width:${n/t*100}%"></i></div><p class="gm-sub">진행 ${n}/${t} · ${ST_N[s]}</p>
   <ul class="v3-chl">${cs.filter(c=>ENVB.MAPS.dn(c.ch)).map(c=>{const st=V3.chState(c.ch);return `<li class="st-${st}"><b>${ENVB.MAPS.chTag(c.ch)}</b> ${esc(c.title)} <i>${ST_N[st]}</i></li>`}).join('')}</ul>`;
  side.classList.add('on','envb-card');setNav({ep:{sel:id}})}
 side.addEventListener('click',async e=>{if(e.target.closest('[data-close]')){side.classList.remove('on');root.querySelectorAll('.ar').forEach(a=>a.classList.remove('sel'));root.querySelectorAll('.sl').forEach(a=>a.classList.remove('on'));return}
  const b=e.target.closest('[data-go-b]');if(!b)return;snd('ui.ok');const B=M.bundles.find(x=>x.id===b.dataset.goB);
  side.classList.remove('on');enterB(B)});
 async function enterB(B){snd('ui.ok');setNav({ep:{sel:B.id}});await fade(true);go('region',{region:B.region},{instant:true,force:true});setTimeout(()=>fade(false),60)}
 root.addEventListener('click',e=>{if(e.target.closest('[data-ep-back]')){snd('ui.click');backWorld()}});
 async function backWorld(){side.classList.remove('on');await fade(true);go('world',{envbBack:'ep1'},{instant:true,force:true});setTimeout(()=>fade(false),60)}
 /* 첫 화면: 월드맵에서 들어옴 = 같은 구도(전체)에서 시작 → 지금 권역 쪽으로 살짝 / 상세 지도에서 돌아옴 = 그 권역 확대 상태에서 저장된 위치로 */
 const sv=nav().ep||{};
 if(arg.from!=null&&M.bundles[arg.from]){/* 상세 지도에서 돌아옴: 같은 전체 구도 + 돌아온 권역 선택 상태 */const B=M.bundles[arg.from];focus(IW/2,IH/2,fitAll());void sv;
  root.querySelectorAll('.sl').forEach(a=>a.classList.toggle('on',a.dataset.sl===B.id));bls.forEach(a=>a.classList.toggle('sel',a.dataset.b===B.id));root.querySelectorAll('.ar').forEach(a=>a.classList.toggle('sel',a.dataset.b===B.id))}
 else{focus(IW/2,IH/2,fitAll());/* 처음엔 정보 창 없이 6권역 전체 + 지금 권역만 빛으로 표시. 누르면 정보 창·확대 */setTimeout(()=>{root.querySelectorAll('.sl').forEach(a=>a.classList.toggle('on',a.dataset.sl===cb.id));bls.forEach(a=>a.classList.toggle('sel',a.dataset.b===cb.id))},arg.zin?300:0)}
 this._off=()=>{ro.disconnect()};lastScr='episode'}};
const pad=n=>String(n).padStart(2,'0');
function pathSvg(){/* 그림 속 길을 따라 찍은 점선: 전체(옅게) + 지금 권역까지(금색) */
 const pts=[];M.bundles.forEach(b=>b.lay.road.forEach(p=>{const l=pts.at(-1);if(!l||l[0]!==p[0]||l[1]!==p[1])pts.push(p)}));
 const dd=a=>a.map((p,i)=>(i?'L':'M')+p[0]+','+p[1]).join(' ');
 const cb=curBundle();const upto=[];for(const b of M.bundles){if(b.region>=cb.region){upto.push(b.lay.hero);break}b.lay.road.forEach(p=>upto.push(p))}
 return `<path class="pth all" d="${dd(pts)}"/>${upto.length>1?`<path class="pth done" d="${dd(upto)}"/>`:''}`}
function heroHtml(cc,cls){const b=M.bundleOf(cc);if(!b)return '';const p=b.lay.hero;const a=g.V3_ART||{};const k=`walk.${cls||'sword'}.down.a`;
 const src=a[k]?ART+'v3/'+a[k].f:art('cp.hero.'+(cls||'sword')+'.idle');return `<span class="hero" style="left:${p[0]}px;top:${p[1]}px"><img src="${src}" alt="지금 위치"></span>`}
function kdHtml(){const K=ENVB.kingdom;const p=EP1.home||M.toEp(M.kingdom.world[0],M.kingdom.world[1]);let v=1;try{v=K?K.visLv(K.dataLv()):1}catch(e){}
 const img=K?'kb-art/'+K.iconOf(v)+'.webp':art('bld.hall.lv3');const nm=K?K.N.menu(v):'내 마을';
 return `<button class="kd" style="left:${p[0]}px;top:${p[1]}px" aria-label="${esc(nm)}"><img src="${img}" alt=""><b>${esc(nm)}</b></button>`}

/* 이벤트 자동 시작 (사용자 2026-12-17 12:30 "스토리처럼 자동으로 시작"): 차례가 된 이벤트(ch5·17·21·22)는
   앞 챕터를 마치고 지도로 돌아올 때 바로 시작, 그때 못 했으면 그 권역 지도에 들어갈 때 시작.
   시작은 기존 [탐험 시작] 단추와 똑같은 길(같은 화면 클릭 처리)을 씀 → 내용·보상·순서·저장·해금 그대로.
   같은 이벤트는 한 번 실행(세션)마다 한 번만 자동 시작(중간에 나오면 갇히지 않게 그 뒤엔 정보창 단추로). ?evauto=0 이면 끔 */
function evAuto(root,r,arg){if(/[?&]evauto=0/.test(location.search))return;
 const ev=E.CHAPTERS.find(c=>V3.chState(c.ch)==='cur');if(!ev||M.dn(ev.ch))return;
 const key='envb-evauto-'+ev.ch;try{if(sessionStorage.getItem(key))return}catch(e){}
 const fromClear=!!(arg&&arg.cleared);if(!fromClear&&ev.region!==r)return;
 let n=0;const tick=()=>{if(!root.isConnected||n++>240)return;
  if(document.querySelector('#evbox.on')||[...document.querySelectorAll('.gm-modal.on,.v3-modal,.say-box,[role=dialog]')].some(e=>e.offsetParent||getComputedStyle(e).position==='fixed'&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&e.getClientRects().length))return setTimeout(tick,500);
  if(ev.region!==r){try{sessionStorage.setItem('envb-evgo',String(ev.ch))}catch(e){}return DR.go('region',{region:ev.region},{force:true,instant:true})}
  const bt=root.querySelector('[data-go-ch="'+ev.ch+'"]');if(!bt){const nd=root.querySelector('.v3-node[data-ch="'+ev.ch+'"]');if(nd)nd.click();return setTimeout(tick,300)}
  try{sessionStorage.setItem(key,'1')}catch(e){}ENVB.evAutoLast=ev.ch;bt.click()};
 setTimeout(tick,fromClear?1400:700)}
ENVB.evAuto=evAuto;
/* ---------- 3. 챕터 묶음 상세 지도 (기존 지역 화면) ---------- */
const rg=SCREENS.region;const rEnter=rg.enter;
rg.enter=async function(root,arg){arg=arg||{};const r0=await rEnter.call(this,root,arg);try{css();
 const r=Math.max(0,Math.min(5,arg.region|0));const B=M.bundles[r];
 regionDetail(root,r,arg);
 {let go2=null;try{go2=sessionStorage.getItem('envb-evgo');sessionStorage.removeItem('envb-evgo')}catch(e){}evAuto(root,r,go2?Object.assign({},arg,{cleared:+go2}):arg)}
 /* 잠긴 권역 미리보기(진행 중·방금 마친 챕터 없음): 정보창은 첫 항목이 이벤트면 첫 번호 챕터로 (지도에 이벤트를 안 보이므로). ?pv=0 끔 */
 if(!/[?&]pv=0/.test(location.search)&&!arg.cleared){const cs=E.CHAPTERS.filter(c=>c.region===r);if(cs.length&&!cs.some(c=>V3.chState(c.ch)==='cur')&&!M.dn(cs[0].ch)){const f1=cs.find(c=>M.dn(c.ch));const nd=f1&&root.querySelector('.v3-node[data-ch="'+f1.ch+'"]');if(nd)setTimeout(()=>{if(nd.isConnected&&!root.querySelector('.v3-node.sel[data-ch="'+f1.ch+'"]'))nd.click()},60)}}
 crumb(root,[{t:'월드맵',go:'world',lg:1},{t:'EP1',go:'episode',r},{t:B.name}]);
 root.querySelectorAll('[data-r="world"]').forEach(b=>{b.textContent=b.classList.contains('ex33')?'◀ 에피소드 1 지도':'◀ EP1 지도'});
 root.addEventListener('click',e=>{const b=e.target.closest('[data-r="world"]');if(!b)return;e.stopPropagation();e.preventDefault();snd('ui.click');backEp(r)},true);
 
}catch(e){console.error('[envB] maps region',e)}lastScr='region';return r0};
/* B-R03: 새 상세 지도 그림이 있는 권역(새벽골·잿빛 숲)은 v3.3 지역 화면 자료(V3.RM33)만 바꿔 끼움 — 화면 동작·탐험 시작은 기존 그대로 */
const RDET={
 0:{src:ART+'envb/region/r0-s2.webp',w:1920,h:1088,ch:{1:[520,640],2:[1110,600],3:[1410,330],4:[1590,840]},hit:{1:150,2:115,3:125,4:145},
  roads:[{to:1,d:'M150,250 Q320,330 420,470 T520,640'},{to:2,d:'M520,640 Q800,650 1110,600'},{to:3,d:'M1110,600 Q1250,430 1410,330'},{to:4,d:'M1110,600 Q1400,610 1590,840'}],
  exits:[{x:230,y:210,t:'◀ EP1 지도',go:'world'},{x:1790,y:520,t:'잿빛 숲으로 ▶',go:'next'}],kd:[1770,700]},
 1:{src:ART+'envb/region/r1-s2.webp',w:1920,h:1088,ch:{5:[380,640],6:[830,420],7:[990,720],8:[1560,640]},hit:{5:125,6:135,7:145,8:165},
  roads:[{to:5,d:'M110,610 Q230,630 380,640'},{to:6,d:'M380,640 Q560,470 830,420'},{to:7,d:'M830,420 Q800,600 990,720'},{to:8,d:'M990,720 Q1300,700 1560,640'}],
  exits:[{x:240,y:160,t:'◀ EP1 지도',go:'world'},{x:220,y:560,t:'◀ 새벽골 마을',go:'prev'},{x:1730,y:560,t:'붉은 바위 협곡으로 ▶',go:'next'}]},
 /* 확대 단계(2026-12-17): 붉은 바위 협곡 CH09~12 — 왼쪽 아르테온 기사단 야영지 · 위 무너진 갱도 · 가운데 협곡 다리와 수송로 · 오른쪽 바위 군단 돌문 */
 2:{src:ART+'envb/region/r2-s3.webp',w:1920,h:1088,ch:{9:[290,500],10:[750,380],11:[1060,720],12:[1620,430]},hit:{9:150,10:130,11:150,12:170},
  roads:[{to:9,d:'M520,1060 Q420,760 290,500'},{to:10,d:'M290,500 Q520,520 750,380'},{to:11,d:'M750,380 Q900,560 1060,720'},{to:12,d:'M1060,720 Q1380,640 1620,430'}],
  exits:[{x:240,y:160,t:'◀ EP1 지도',go:'world'},{x:170,y:860,t:'◀ 잿빛 숲',go:'prev'},{x:1760,y:640,t:'용암 광산으로 ▶',go:'next'}]},
 /* 용암 광산 CH13~16 — 왼쪽 불타는 갱도 · 위 경보 망루 성문 · 아래 불붙은 광부 마을 · 오른쪽 용암 호수 */
 3:{src:ART+'envb/region/r3-s2.webp',w:1920,h:1088,ch:{13:[270,580],14:[930,410],15:[850,870],16:[1530,770]},hit:{13:160,14:140,15:140,16:180},
  roads:[{to:13,d:'M560,1080 Q420,800 270,580'},{to:14,d:'M270,580 Q640,560 930,410'},{to:15,d:'M930,410 Q820,640 850,870'},{to:16,d:'M850,870 Q1200,860 1530,770'}],
  exits:[{x:240,y:160,t:'◀ EP1 지도',go:'world'},{x:170,y:760,t:'◀ 붉은 바위 협곡',go:'prev'},{x:1760,y:330,t:'검은 성채로 ▶',go:'next'}]},
 /* 검은 성채 CH17~21 — 왼쪽 연합군 야영지 · 위 감옥 탑 · 가운데 성문 · 오른쪽 위 어둠의 뜰 · 오른쪽 아래 항구 */
 4:{src:ART+'envb/region/r4-u1.webp',w:1920,h:1088,ch:{17:[270,650],18:[480,430],19:[930,650],20:[1530,510],21:[1530,900]},hit:{17:150,18:120,19:160,20:140,21:150},
  roads:[{to:17,d:'M560,1080 Q380,860 270,650'},{to:18,d:'M270,650 Q360,520 480,430'},{to:19,d:'M480,430 Q720,540 930,650'},{to:20,d:'M930,650 Q1240,600 1530,510'},{to:21,d:'M930,650 Q1160,820 1530,900'}],
  exits:[{x:240,y:160,t:'◀ EP1 지도',go:'world'},{x:170,y:900,t:'◀ 용암 광산',go:'prev'},{x:1760,y:330,t:'화염산으로 ▶',go:'next'}]},
 /* 화염산 CH22~25 — 왼쪽 왕들의 회의 천막 · 용암 골짜기 다리 · 용의 둥지 · 오른쪽 위 분화구 결전장 */
 5:{src:ART+'envb/region/r5-u1.webp',w:1920,h:1088,ch:{22:[300,380],23:[700,500],24:[950,260],25:[1560,330]},hit:{22:150,23:130,24:160,25:190},
  roads:[{to:22,d:'M16,540 Q160,430 300,380'},{to:23,d:'M300,380 Q480,470 700,500'},{to:24,d:'M700,500 Q830,400 950,260'},{to:25,d:'M950,260 Q1250,380 1560,330'}],
  exits:[{x:240,y:160,t:'◀ EP1 지도',go:'world'},{x:170,y:760,t:'◀ 검은 성채',go:'prev'}]}};
if(V3.RM33){Object.assign(V3.RM33,RDET)}
function regionDetail(root,r,arg){const reg=root.querySelector('.v3-region');if(!reg||!RDET[r]||!reg.classList.contains('v33r'))return;reg.classList.add('envb-rg','envb-fixed');const D=RDET[r];
 /* 상세 지도 = 그 권역 전체가 보이는 고정 구도 (끌기·가운데 맞춤 이동 없음). 넓은 화면은 정보 창 자리를 빼고 맞춤 */
 {const map=reg.querySelector('.v3-rmap'),st=reg.querySelector('.rst33');if(map&&st){const fitR=()=>{const b=map.getBoundingClientRect();const inf=reg.querySelector('.v3-cinfo');const iw=innerWidth>=1100&&inf&&inf.offsetWidth&&!inf.classList.contains('hid')?inf.getBoundingClientRect().width+16:0;
   const dk=document.querySelector('.gm-dock');const dr=dk&&dk.getBoundingClientRect();const it=b.top+map.clientTop,cb=it+map.clientHeight;const lim=dr&&dr.width>dr.height&&dr.top<cb?dr.top:cb;const bh=Math.max(100,lim-it);/* 아래 메뉴 띠에 가리지 않게 */
   const aw=Math.max(100,map.clientWidth-iw),s=Math.min(aw/D.w,bh/D.h);st.style.setProperty('--fw',D.w*s+'px');st.style.setProperty('--fh',D.h*s+'px');st.style.setProperty('--fx',(aw-D.w*s)/2+'px');st.style.setProperty('--fy',(bh-D.h*s)/2+'px')};
  fitR();new ResizeObserver(fitR).observe(map);const inf=reg.querySelector('.v3-cinfo');if(inf)new MutationObserver(fitR).observe(inf,{attributes:true,attributeFilter:['class']})}}
 reg.querySelectorAll('.v3-node.n33').forEach(n=>{const c=+n.dataset.ch,sp=n.querySelector('span');if(!sp)return;const st=V3.chState(c);
  sp.innerHTML=`<em>${ENVB.MAPS.chTag(c)}</em>${esc((V3.chOf(c)||{}).title||'')}<i class="sb" aria-hidden="true">${st==='done'?'✓':st==='lock'?'🔒':'▶'}</i>`});
 const stage=reg.querySelector('.rst33');
 if(D.kd&&stage){const K=ENVB.kingdom;let v=1;try{v=K?K.visLv(K.dataLv()):1}catch(e){}const img=K?'kb-art/'+K.iconOf(v)+'.webp':art('bld.hall.lv3');const nm=K?K.N.menu(v):'내 마을';
  stage.insertAdjacentHTML('beforeend',`<button class="kd33" data-kd33 style="left:${D.kd[0]/D.w*100}%;top:${D.kd[1]/D.h*100}%" aria-label="${esc(nm)}"><img src="${img}" alt=""><b>${esc(nm)}</b></button>`);
  stage.querySelector('[data-kd33]').addEventListener('click',e=>{e.stopPropagation();snd('ui.click');go('kingdom')})}
 /* 정보 창 닫기(지도 전체 보기) — 장소를 누르면 다시 열림 */
 const info=reg.querySelector('.v3-cinfo');if(info){const addX=()=>{if(!info.querySelector('.envb-x'))info.insertAdjacentHTML('afterbegin','<button class="envb-x" aria-label="정보 닫기">✕</button>');info.classList.remove('hid')};
  addX();new MutationObserver(addX).observe(info,{childList:true});info.addEventListener('click',e=>{if(e.target.closest('.envb-x')){e.stopPropagation();snd('ui.click');info.classList.add('hid')}})}
 /* 탐험 시작 때 선택 챕터 저장 → 돌아오면 그 장소를 다시 선택·가운데로 */
 root.addEventListener('click',e=>{const b=e.target.closest('[data-go-ch]');if(b)setNav({rg:{r,ch:+b.dataset.goCh}})},true);
 const sv=nav().rg;const want=arg.cleared||(sv&&sv.r===r?sv.ch:0);
 if(want){const n=reg.querySelector(`.v3-node[data-ch="${want}"]`);if(n)setTimeout(()=>n.click(),0)}}
async function backEp(r){await fade(true);go('episode',{from:r},{instant:true,force:true});setTimeout(()=>fade(false),60)}

/* ---------- 4. 챕터 탐험: 상단 경로만 ---------- */
const ex=SCREENS.explore;if(ex){const xEnter=ex.enter;ex.enter=async function(root,arg){const r0=await xEnter.call(this,root,arg);try{css();
 if(arg&&arg.map==='ch'&&arg.ch){const B=M.bundleOf(arg.ch);if(B)crumb(root,[{t:'월드맵',go:'world',lg:1},{t:'EP1',go:'episode',r:B.region,lg:1},{t:B.name,go:'region',r:B.region},{t:ENVB.MAPS.chTag(arg.ch)}])}
}catch(e){console.error('[envB] maps explore',e)}return r0}}

/* 상세 지도 챕터 표시 (사용자 2026-12-17 예시): 남색 둥근 이름판 + 왼쪽 마크 + 두 줄(CH번호 / 챕터 이름) + 가는 금색 테두리.
   진행 상태는 작은 보조 표시로: 현재 = 금색 강조, 완료 = 마크 옆 초록 체크, 잠김 = 회색판 + 자물쇠 마크, 보스 = 붉은 왕관 마크.
   기존 단추(.v3-node, 누르기·선택·접근성 이름)는 그대로 두고 보이는 이름판만 바꿈 */
const CHL_CSS=`.v33r.envb-rg .v3-node.n33>span{display:none!important}.v33r.envb-rg .v3-node.n33 .lk{display:none!important}
.v33r.envb-rg .v3-node.n33 .envb-cl{position:absolute;left:50%;top:100%;transform:translate(-50%,-18%);display:flex;align-items:center;gap:.45em;padding:.32em .8em .32em .4em;border-radius:.7em;background:linear-gradient(#1f2b5e,#121a3e);border:1.5px solid #c9a24a;box-shadow:0 2px 6px rgba(0,0,0,.55);white-space:nowrap;pointer-events:none;font-size:clamp(10px,calc(var(--fw,1000px)*.0135),17px);z-index:2}
.v33r.envb-rg .v3-node.n33 .envb-cl .mk{position:relative;flex:none;width:2.1em;height:2.1em;display:grid;place-items:center}
.v33r.envb-rg .v3-node.n33 .envb-cl .mk svg{width:100%;height:100%}
.v33r.envb-rg .v3-node.n33 .envb-cl em{display:flex;flex-direction:column;font-style:normal;line-height:1.12;text-align:left}
.v33r.envb-rg .v3-node.n33 .envb-cl em b{font:900 1.3em/1.05 inherit;color:#fff;letter-spacing:.02em;display:block!important}
.v33r.envb-rg .v3-node.n33 .envb-cl em small{font:700 .92em/1.15 inherit;color:#eef0ff}
.v33r.envb-rg .v3-node.n33 .envb-cl .ck{position:absolute;right:-.25em;bottom:-.2em;width:1em;height:1em;border-radius:50%;background:#2fae5a;color:#fff;font:900 .7em/1em inherit;display:grid;place-items:center;border:1px solid #0d3d1d}
.v33r.envb-rg .v3-node.n33.st-cur .envb-cl{border-color:#ffd76a;box-shadow:0 0 0 2px rgba(255,215,106,.45),0 0 14px rgba(255,200,80,.55),0 2px 6px rgba(0,0,0,.55);background:linear-gradient(#2b356c,#18204a)}
.v33r.envb-rg .v3-node.n33.st-cur .envb-cl em b{color:#ffe28a}
.v33r.envb-rg .v3-node.n33.st-lock .envb-cl{background:linear-gradient(#2a2e44,#1b1e30);border-color:#6b6f86}
.v33r.envb-rg .v3-node.n33.st-lock .envb-cl em b,.v33r.envb-rg .v3-node.n33.st-lock .envb-cl em small{color:#b9bccb}
/* 사용자 11:23: 이벤트는 스토리처럼 자동으로 이어지니 지도에 표시하지 않음 (단추만 숨김, 진행·해금 그대로) */
.v33r.envb-rg .v3-node.n33.envb-ev{display:none!important}
.v33r.envb-rg .v3-node.n33.envb-ev .envb-cl{font-size:.82em;background:linear-gradient(#1d3550,#11223a);border-color:#5e8fb8}
.v33r.envb-rg .v3-node.n33.envb-ev .envb-cl em b{font-size:1em;color:#bfe3ff}
.v33r.envb-rg .v3-node.n33.sel .envb-cl{border-color:#fff2b8;background:linear-gradient(#3a4a8a,#1f2b5e)}`;
const SW='<svg viewBox="0 0 32 32" aria-hidden="true"><g stroke="#2a1d08" stroke-width="1.2" stroke-linejoin="round"><path d="M6 5l3-1 14 14-2 2L7 6z" fill="#e8ecf4"/><path d="M26 5l-3-1L9 18l2 2L25 6z" fill="#e8ecf4"/><path d="M19 19l4-4 2 2-4 4zM13 19l-4-4-2 2 4 4z" fill="#d4a63a"/><path d="M21 21l4 4M11 21l-4 4" stroke="#7a4b1c" stroke-width="2.6" stroke-linecap="round"/><circle cx="26" cy="26" r="1.8" fill="#d4a63a"/><circle cx="6" cy="26" r="1.8" fill="#d4a63a"/></g></svg>';
const CR='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 23l-1-13 7 6 5-9 5 9 7-6-1 13z" fill="#e0453e" stroke="#4a0d0d" stroke-width="1.4" stroke-linejoin="round"/><rect x="5" y="23" width="22" height="4" rx="1" fill="#d4a63a" stroke="#4a3008" stroke-width="1.2"/></svg>';
const EV='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3l3.6 8 8.4.8-6.4 5.7 1.9 8.5L16 21.6 8.5 26l1.9-8.5L4 11.8l8.4-.8z" fill="#7fc8ff" stroke="#123a5c" stroke-width="1.4" stroke-linejoin="round"/></svg>';
const LK='<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="7" y="14" width="18" height="13" rx="2.5" fill="#8b8fa3" stroke="#2b2d3a" stroke-width="1.4"/><path d="M11 14v-3a5 5 0 0110 0v3" fill="none" stroke="#8b8fa3" stroke-width="3"/><circle cx="16" cy="20" r="2" fill="#2b2d3a"/></svg>';
function chLabels(root){const reg=(root||document).querySelector('.v33r.envb-rg');if(!reg)return;if(!document.getElementById('envb-chl-css')){const st=document.createElement('style');st.id='envb-chl-css';st.textContent=CHL_CSS;document.head.appendChild(st)}
 reg.querySelectorAll('.v3-node.n33').forEach(n=>{const ch=+n.dataset.ch;const sp=n.querySelector(':scope>span');const t=((V3.chOf(ch)||{}).title||'').trim();const key=n.className+'|'+t;if(n._envbCl===key)return;n._envbCl=key;
  const old=n.querySelector('.envb-cl');if(old)old.remove();const ev=!ENVB.MAPS.dn(ch);n.classList.toggle('envb-ev',ev);const lock=n.classList.contains('st-lock'),done=n.classList.contains('st-done'),boss=n.classList.contains('boss');
  n.insertAdjacentHTML('beforeend',`<div class="envb-cl" aria-hidden="true"><i class="mk">${lock?LK:ev?EV:boss?CR:SW}${done?'<i class="ck">✓</i>':''}</i><em><b>${ENVB.MAPS.chTag(ch)}</b><small>${t.replace(/[<>&]/g,'')}</small></em></div>`)})}
ENVB.chLabels=chLabels;
function chChip(){const sel=document.querySelector('.v33r.envb-rg .v3-node.sel');const chip=document.querySelector('.v33r.envb-rg .v3-cinfo .gm-chip');if(sel&&chip){const t=ENVB.MAPS.chTag(+sel.dataset.ch);if(chip.textContent!==t)chip.textContent=t}}
new MutationObserver(()=>{if(document.querySelector('.v33r.envb-rg .v3-node.n33'))try{chLabels(document);chChip()}catch(e){console.error('[envB] chLabels',e)}}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
ENVB.nav4={bState,curBundle,version:"B-env-03"};
})(window);
