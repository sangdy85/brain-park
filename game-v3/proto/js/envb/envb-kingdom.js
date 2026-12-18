/* B-06 내 마을 → 내 왕궁 성장 환경 (그래픽 단계만) — 사용자 확정 2026-12-16 반영
   - 건물 기능·해금 레벨·비용·생산량·저장 자료(d.kd2·d.kb)·내부 ID('palace')는 그대로. 보이는 그림만 단계별로 바꾼다.
   - 같은 자리(가운데 건물·큰길·정문)에서 같은 마을이 자라는 것으로 보이게 한다.
   - 단계 (사용자 확정):
       재건 전  폐허          : 파손된 마을회관 — 이야기 CH04 '새로운 터전' 완료 전 (자료상 Lv.1)
       Lv.1     작은 마을     : 마을회관(b.guild.1) + 작은 집 3 + 낮은 울타리 일부 + 흙길 + 우물·공터 + 텃밭
       Lv.2     자립하는 마을 : 확장된 마을회관(b.guild.2) + 집 4 + 울타리(틈 있음)
       Lv.3     발전한 마을   : 중앙 회관(b.guild.3) + 집 6 + 울타리 한 바퀴(망루 없음)
       Lv.4     작은 영지     : 영주관(b.palace.1) + 기존 담장·망루
       Lv.5     작은 왕국     : 왕궁(b.palace.2) — 이때 처음 성. Lv.6~ b.palace.3~5
   - 시험용 ?kbvis=N (0~10) 은 그림 단계만 강제(자료는 그대로). */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on)return;
const Q=new URLSearchParams(location.search);const FORCE=Q.has('kbvis')?Math.max(0,Math.min(10,+Q.get('kbvis')|0)):null;
const HALL=[null,'b.guild.1','b.guild.2','b.guild.3','b.palace.1','b.palace.2','b.palace.3','b.palace.3','b.palace.4','b.palace.4','b.palace.5'];
const CENTER=['파손된 마을회관','마을회관','확장된 마을회관','중앙 회관','영주관','왕궁'];
const STAGEN=['폐허','작은 마을','자립하는 마을','발전한 마을','작은 영지','작은 왕국'];
const N={center:v=>CENTER[Math.min(5,v)],stage:v=>v>=6?'왕국':STAGEN[Math.min(5,v)],small:v=>v<5,place:v=>v<5?'마을':'왕국',menu:v=>v<5?'내 마을':'내 왕궁'};
const STAGE=HALL.map((h,v)=>({n:N.stage(v),hall:h,center:N.center(v)}));
/* 그림 단계: 시험 강제 > 이야기(CH04 완료 전이면 폐허) > 왕궁 레벨 */
function visLv(lv){if(FORCE!=null)return FORCE;lv=Math.max(1,lv|0);
 try{const V3=g.V3;if(V3&&V3.hasChar&&V3.hasChar()&&V3.chState&&V3.chState(4)!=='done'&&lv<=1)return 0}catch(e){}return Math.min(10,lv)}
/* 저장된 왕궁 레벨 (화면 밖에서도: 월드맵·문구) */
function dataLv(){try{const KC=g.BP2&&g.BP2.KB_CORE,KD2=g.BP2&&g.BP2.KD2;if(!KC||!KD2)return 1;const s=JSON.parse(localStorage.getItem(KC.SAVE_KEY)||'null');return s&&s.kd2?KD2.palaceLv(s.kd2):1}catch(e){return 1}}
const curV=()=>visLv(dataLv());
ENVB.kingdom={visLv,STAGE,N,dataLv,curV,iconOf:v=>v===0?'c.rubble':HALL[v]};
/* 새 그림: 작은 집 3종 (KB 그림과 같은 방식으로 생성·배경 제거, 미검수) */
const KA=g.KB_ART||(g.KB_ART={});
Object.assign(KA,{"envb.house.a":{f:'../../game/lab/art/envb/kd/house.a.webp',size:[512,503],mode:'alpha',b:[0.4854,1],l:0,r:1,sy:0.7177},
 "envb.house.b":{f:'../../game/lab/art/envb/kd/house.b.webp',size:[462,474],mode:'alpha',b:[0.4957,1],l:0,r:1,sy:0.7131},
 "envb.house.c":{f:'../../game/lab/art/envb/kd/house.c.webp',size:[476,512],mode:'alpha',b:[0.4895,1],l:0,r:1,sy:0.7285}});
/* 마을 집 자리 (가운데 기준 dx,dy · 2×2 · 나타나는 단계). 플레이어 건물이 그 자리(+옆 한 칸)에 있으면 그리지 않음 */
const HOUSES=[[-5,2,'envb.house.c',1],[2,-5,'envb.house.b',1],[3,3,'envb.house.a',1],[-7,-1,'envb.house.a',2],[-1,-8,'envb.house.c',3],[5,5,'envb.house.b',3]];
/* B-R08 마을 지형 (그림만, 배치·규칙·저장 그대로): 네모 잔디판 → 둥근 들판 가장자리, 숲과의 경계에 덤불·꽃, 정문 밖으로 이어지는 흙길, 흙길은 둥근 이음 */
const SQ=t=>{const cx=(t.x0+t.x1)/2,cy=(t.y0+t.y1)/2,h=t.s/2+1.1;
 return {cx,cy,r:th=>{const c=Math.abs(Math.cos(th)),n=Math.abs(Math.sin(th));const b=h/Math.pow(Math.pow(c,6)+Math.pow(n,6),1/6);return b+.75*(.55*Math.sin(3*th+1.3)+.35*Math.sin(7*th+.4)+.22*Math.sin(13*th+2.1))}}};
const edgeD=(q,x,y)=>{const dx=x-q.cx,dy=y-q.cy;return Math.hypot(dx,dy)-q.r(Math.atan2(dy,dx))};
const hh=(a,b,c)=>{const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return v-Math.floor(v)};
function patch(){const KV=g.KB_VIEW&&g.KB_VIEW.KView;if(!KV||KV.prototype._envb)return !!KV;const P=KV.prototype;P._envb=1;
 const R08=!/[?&]r08=0/.test(location.search);/* ?r08=0 이면 B-R08 전 지형(비교용) */
 /* B-R09 (사용자 2026-12-17): 마을 바닥은 흙, 주변은 잔디, 나무는 R08 대비 40% 줄임. ?r09=0 이면 R08 상태 */
 const R09=R08&&!/[?&]r09=0/.test(location.search);const TREE=new Set(['p.oak','p.oak2','p.pine','p.pine2']);
 const rb0=P.rebuild;P.rebuild=function(){rb0.call(this);if(!R08)return;try{const q=this._envbQ,p=this.paths;if(!q||!p)return;
  const terr=new Path2D();for(let i=0;i<=160;i++){const th=i/160*2*Math.PI,r=q.r(th),x=q.cx+Math.cos(th)*r,y=q.cy+Math.sin(th)*r;i?terr.lineTo(x,y):terr.moveTo(x,y)}terr.closePath();p.terr=terr;
  const v=visLv(this.palaceLv());const exit=this._envbExit||[];
  if(v<=3){const tiles=[...(this.road||new Map()).keys()].map(k=>k.split(',').map(Number)).concat(this._envbHP||[],exit);const a=new Path2D(),e=new Path2D();
   for(const [x,y] of tiles){a.moveTo(x+.5+.68,y+.5);a.arc(x+.5,y+.5,.68,0,Math.PI*2);e.moveTo(x+.5+.8,y+.5);e.arc(x+.5,y+.5,.8,0,Math.PI*2)}p.path=a;p.pathE=e;p.main=new Path2D();p.mainE=new Path2D()}
  else for(const [x,y] of exit){p.mainE.rect(x-.07,y-.07,1.14,1.14);p.main.rect(x,y,1,1)}
  if(R09){const KC=g.BP2.KB_CORE,M=KC.MARGIN;const all=new Path2D();all.rect(-M,-M,KC.N+2*M,KC.N+2*M);p.wild=new Path2D();p.terr=all;   /* 둘레 전체 잔디 */
   const fld=new Path2D();fld.addPath(terr);if(v<=3){const e=new Path2D();for(const [x,y] of exit){e.moveTo(x+.5+.8,y+.5);e.arc(x+.5,y+.5,.8,0,Math.PI*2)}p.pathE=e}
   fld.addPath(p.path);p.path=fld}                                                                                                 /* 마을 안 흙바닥 (길 테두리는 마을 밖 길만) */
 }catch(e){console.error('[envB] kingdom ground',e)}};
 const db=P.drawBuilding,dobj=P.drawObj;
 P.drawBuilding=function(ctx,o,S,now){if(o.id!=='palace'||S.st==='build'||S.st==='upgrade')return db.call(this,ctx,o,S,now);
  const v=visLv(S.lv||this.palaceLv());const broken=S.st==='broken'||S.st==='repair';
  if(v===0){/* 파손된 마을회관: 다진 터 + 그을린 뼈대 + 잔해 */
   this.drawSprite(ctx,'c.found',o.x,o.y,o.f,{filter:'saturate(.55) brightness(.8)'});
   o.box=this.drawSprite(ctx,'c.frame',o.x+.2,o.y+.2,o.f-.6,{filter:'sepia(.35) saturate(.5) brightness(.55)'});
   this.drawSprite(ctx,'c.rubble',o.x+o.f*.05,o.y+o.f*.55,Math.max(1,o.f*.5),{});this.drawSprite(ctx,'c.rubble2',o.x+o.f*.55,o.y+o.f*.05,Math.max(1,o.f*.45),{});return}
  o.box=this.drawSprite(ctx,HALL[v],o.x,o.y,o.f,{scale:v===1?.78:v<=3?.84:v===4?.92:1,filter:broken?'saturate(.45) brightness(.72)':null});
  if(broken){this.drawSprite(ctx,'c.rubble',o.x+o.f*.15,o.y+o.f*.5,Math.max(1,o.f*.6),{})}};
 P.drawObj=function(ctx,o,now){const v=visLv(this.palaceLv());
  if(o.envbHouse){o.box=this.drawSprite(ctx,o.art,o.x,o.y,2,{scale:.86});return}
  if(o.kind==='w'||o.kind==='gate'){if(v===0)return;                      /* 재건 전: 담장 없음 */
   if(v<=3){if(o.tower)return;                                             /* 마을 단계: 망루 없음 */
    if(o.kind==='w'&&!fenceKeep(this,o,v))return}}
  return dobj.call(this,ctx,o,now)};
 const topo0=P.topo;P.topo=function(objs){try{const v=visLv(this.palaceLv());const C=g.BP2.KB_CORE.C;
   if(R08){/* B-R08: 들판 가장자리·정문 밖 길 자리의 숲 나무 치우고, 경계에 덤불·꽃·작은 바위 */const t=g.BP2.KB_CORE.terr(this.palaceLv());const q=SQ(t);this._envbQ=q;this._envbHP=[];
    const ex=[];for(let x=t.x1;x<t.x1+11;x++)for(const y of [C-1,C])ex.push([x,y]);this._envbExit=ex;
    const inEx=(x,y)=>x>=t.x1-1&&x<t.x1+12&&y>=C-2.6&&y<=C+1.6;
    objs=objs.filter(o=>{if(o.kind!=='d'||o.inner||o.fixed)return true;const cx=o.x+.5,cy=o.y+.5;return !(edgeD(q,cx,cy)<.5||inEx(cx,cy))});
    if(R09){let n0=0,n1=0;objs=objs.filter(o=>{if(o.kind!=='d'||o.fixed||!TREE.has(o.art))return true;n0++;const keep=hh(o.x,o.y,31)>=.4;if(keep)n1++;return keep});this._envbTrees=[n0,n1];ENVB.kingdom.trees=[n0,n1]}
    const ED=['p.bush','p.flowers','p.bush','p.rock2','p.flowers','p.pine2'];
    for(let i=0;i<220;i++){const th=i/220*2*Math.PI;const rr=q.r(th)+.7+hh(i,1,2)*1.3;const x=q.cx+Math.cos(th)*rr,y=q.cy+Math.sin(th)*rr;if(inEx(x,y)||hh(i,3,4)>.55)continue;
     const art=ED[Math.floor(hh(i,5,6)*ED.length)];if(R09&&art==='p.pine2'&&hh(i,9,10)<.4)continue;const xi=Math.floor(x),yi=Math.floor(y);const o={kind:'d',x:xi,y:yi,f:1,h:1.2,art,jx:x-xi-.5,jy:y-yi-.5,sc:art==='p.pine2'?.7:.55+hh(i,7,8)*.3,edge:1};o.x1=xi+1;o.y1=yi+1;o.cs=xi+.5+yi+.5;objs.push(o)}}
   if(v<=3){/* 큰길(돌길)을 흙길로: 같은 자리, 그림만 */
    const p=this.paths;if(p&&p.main){p.path.addPath(p.main);p.pathE.addPath(p.mainE);p.main=new Path2D();p.mainE=new Path2D()}
    /* 가운데 건물 앞 깃발·가로등 → 우물·이정표·의자·꽃 (작은 마을 공터) */
    const rep={'p.flag':['p.well','p.signpost'],'p.lamp':['p.bench','p.flowers']};const seen={};
    objs.forEach(o=>{if(o.kind==='d'&&o.fixed&&rep[o.art]){const i=(seen[o.art]|0);seen[o.art]=i+1;o.art=rep[o.art][i%2];o.wave=false;o.sc=o.art==='p.well'?1:.85}})}
   if(v===0){objs=objs.filter(o=>!(o.kind==='d'&&o.fixed));
    const R=[[-4,-3,'c.rubble',2],[2,3,'c.rubble2',1.8],[-3,2,'c.lumber',1.8],[3,-4,'c.stone',1.8],[-5,0,'c.rubble2',1.5],[1,-5,'c.rubble',1.5],[-2,4,'p.cart',1],[-4,3,'p.tent',.9],[4,4,'c.lumber',1],[-1,-4,'p.crates',.8]];
    for(const [dx,dy,art,sc] of R){const x=C+dx,y=C+dy;if(objs.some(o=>o.kind==='b'&&x>=o.x&&x<o.x1&&y>=o.y&&y<o.y1))continue;const o={kind:'d',x,y,f:1,h:1.2,art,jx:0,jy:0,sc,inner:true,ruin:1};o.x1=x+1;o.y1=y+1;o.cs=x+.5+y+.5;objs.push(o)}}
   else{/* 마을 집: 단계에 따라 3 → 4 → 6채 (영지·왕국이 되어도 같은 집이 남음) */
    const KC=g.BP2.KB_CORE;const t=KC.terr(this.palaceLv());const I={x0:t.x0+1,y0:t.y0+1,x1:t.x1-1,y1:t.y1-1};const bs=objs.filter(o=>o.kind==='b');
    const hit=(x,y)=>bs.some(b=>x>=b.x-1&&x<b.x1+1&&y>=b.y-1&&y<b.y1+1);const p=this.paths;
    for(const [dx,dy,art,need] of HOUSES){if(v<need)continue;const x=C+dx,y=C+dy;if(x<I.x0||y<I.y0||x+2>I.x1||y+2>I.y1)continue;if(hit(x,y)||hit(x+1,y+1)||KC.isRoadReserved(x,y)||KC.isRoadReserved(x+1,y+1))continue;
     objs=objs.filter(o=>!(o.kind==='d'&&!o.fixed&&o.x>=x-1&&o.x<x+3&&o.y>=y-1&&o.y<y+3));
     const o={kind:'d',envbHouse:1,x,y,f:2,h:3.2,art,inner:true};o.x1=x+2;o.y1=y+2;o.cs=x+1+y+1;objs.push(o);
     /* 집 앞 흙길: 집 문 앞에서 가운데 건물 줄까지 */
     if(p){const sx=x+1;const ys=dy<0?[y+2,C-3]:[C+2,y-1];for(let ty=ys[0];ty<=ys[1];ty++){if(ty<I.y0||ty>=I.y1||hit(sx,ty))break;p.path.rect(sx,ty,1,1);p.pathE.rect(sx-.07,ty-.07,1.14,1.14);this._envbHP.push([sx,ty])}}}}
  }catch(e){console.error('[envB] kingdom topo',e)}
  return topo0.call(this,objs)};
 return true}
/* 울타리: Lv.1 앞쪽 두 면만 띄엄띄엄, Lv.2 네 면 띄엄띄엄, Lv.3 한 바퀴 */
function fenceKeep(view,o,v){if(v>=3)return true;const KC=g.BP2.KB_CORE;const t=KC.terr(view.palaceLv());
 const front=(o.dir==='x'&&o.y===t.y1-1)||(o.dir==='y'&&o.x===t.x1-1);const run=Math.floor((o.x+o.y)/3)%3!==2;
 if(v===1)return front&&run;return run}
/* 왼쪽 위 표시: 가운데 건물 이름·그림 (data-k="palace" 단추 기능은 그대로) */
const KBA='kb-art/';
function badge(){menuIcons();try{lift()}catch(e){}const b=document.querySelector('.kb-pal');if(!b)return;const lv=dataLv();const v=visLv(lv);
 const sm=b.querySelector('small');const nm=N.center(v);if(sm&&sm.textContent!==nm)sm.textContent=nm;const ti=nm+' · '+N.stage(v);if(b.title!==ti)b.title=ti;
 const bl=b.querySelector('.v-pl');const lt=v===0?'재건 전':'Lv.'+lv;if(bl&&bl.textContent!==lt)bl.textContent=lt;
 const im=b.querySelector('img');const key=v===0?'c.rubble':HALL[v];const src=KBA+key+'.webp';if(im&&!im.src.endsWith(src))im.src=src;
 /* 정보 창 그림도 단계 그림으로 */
 const pn=document.querySelector('.kb-panel:not([hidden])');if(pn&&pn.querySelector('.envb-stage')){const pi=pn.querySelector('img');if(pi&&!pi.src.endsWith(src))pi.src=src}
 /* 가운데 건물 정보 창: 성장 단계 한 줄 */
 const md=[...document.querySelectorAll('.kb-panel:not([hidden]),.gm-modal')].find(m=>[...m.querySelectorAll('.kb-row small')].some(s=>s.textContent==='영토'));
 if(md&&!md.querySelector('.envb-stage')){const row=[...md.querySelectorAll('.kb-row')].find(r=>[...r.querySelectorAll('small')].some(s=>s.textContent==='영토'));
  const nx=v===0?'CH04 새로운 터전을 마치면 마을회관으로 다시 세워져요':v<5?`다음 Lv.${v+1}: ${N.stage(v+1)} · ${N.center(v+1)}`:'';
  row&&row.insertAdjacentHTML('beforebegin',`<div class="kb-row envb-stage"><small>성장 단계</small><span class="kb-c">${N.stage(v)}</span>${nx?`<small class="kb-dim">${nx}</small>`:''}</div>`)}}
/* 정보 창·건설 목록·배치 막대가 아래 행동 단추(쉬기·도서관·물약 상점·월드맵)에 가리지 않게: 행동 단추 높이를 재서 그 위로 올림 (KB·v3 CSS 파일은 그대로) */
const KCSS=`.scr-kingdom .kb-panel,.scr-kingdom .kb-menu{bottom:max(calc(var(--kb-b,0px) + 8px),var(--envb-kbh,0px))!important;max-height:calc(100% - var(--envb-kbh,0px) - var(--envb-top,60px) - 6px)!important}
.scr-kingdom .kb-bar{bottom:max(calc(var(--kb-b,0px) + 10px),var(--envb-kbh,0px))!important}`;
function lift(){const sc=document.querySelector('.scr-kingdom');if(!sc)return;if(!document.getElementById('envb-k-css')){const s=document.createElement('style');s.id='envb-k-css';s.textContent=KCSS;document.head.appendChild(s)}
 const kb=sc.querySelector('.v3-kbar');const H=sc.getBoundingClientRect();let v='0px',t='60px';
 if(kb&&kb.offsetParent){const r=kb.getBoundingClientRect();v=Math.ceil(H.bottom-r.top+6)+'px'}
 const top=sc.querySelector('.kb-top');if(top){const r=top.getBoundingClientRect();t=Math.ceil(r.bottom-H.top+4)+'px'}
 if(sc.style.getPropertyValue('--envb-kbh')!==v)sc.style.setProperty('--envb-kbh',v);if(sc.style.getPropertyValue('--envb-top')!==t)sc.style.setProperty('--envb-top',t)}
addEventListener('resize',()=>{try{lift()}catch(e){}});
/* 메뉴 단추(내 마을/내 왕궁) 그림: 큰 성 대신 단계 그림 */
function menuIcons(){const v=curV();const src=KBA+(v===0?'c.rubble':HALL[v])+'.webp';
 for(const el of document.querySelectorAll('button img, a img')){const t=(el.parentElement.textContent||'').trim();if(t!=='내 마을'&&t!=='내 왕궁')continue;if(!el.src.endsWith(src))el.src=src}}
ENVB.kingdom.ui=badge;
let tries=0;const iv=setInterval(()=>{if(patch()||++tries>200){if(tries>200)clearInterval(iv)}try{badge()}catch(e){}},400);
})(window);
