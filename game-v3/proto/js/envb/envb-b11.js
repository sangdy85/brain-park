/* B-R11 전투 화면 배치·몬스터 이름표·선택 표시 (사용자 2026-12-17 14:09 지시, B 트랙)
   1) 크기: 영웅·몬스터 그리는 크기 1.2배 (envb-bsize 중간값 위에 곱함, 영웅·일반·대형·보스 비율 그대로). 발밑 그림자는 몸 너비를 따라 같이 커짐.
   2) 이름표: 검은 상자 없앰 → "이름 Lv.n HP x/y" 한 줄 + 얇은 HP 줄. 얇은 외곽선·약한 그림자만.
      몬스터 그림마다 머리(보이는 영역 위 22%)의 가로 가운데를 그림 픽셀에서 찾아 그 위에 둠(--hx). 높이는 머리 위 같은 간격.
   3) 선택 표시: PixiJS 바닥 층(그림자와 같은 층, 캐릭터 층 아래)에 타원으로 그림 → 몬스터 몸이 겹치는 곳은 가려짐. DOM 고리·떠 있는 화살표는 숨김.
   4) 전투 공터: 배경별로 캐릭터가 설 수 있는 사각형(그림 비율 x0~x1, 위 g ~ 아래 b)을 두고 발이 그 안에만 오게(CP.stageComp 를 감쌈).
      배경 확대 상한을 낮춰(기본 cover×1.35 → ×1.20) 배경 사물이 사람보다 커 보이지 않게.
   A 트랙 파일(cp-*, acx-*, c5-*)은 고치지 않음. battle.js 는 이름표 HP 글자 2곳만(work/b10/battle.before-b10.js).
   끄기: ?b11=0 전부, ?b11sz=0 크기만, ?b11tag=0 이름표만, ?b11ring=0 선택 표시만, ?b11cl=0 공터·확대만. */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on)return;
const Q=new URLSearchParams(location.search);const off=k=>Q.get(k)==='0';
if(off('b11'))return;
const CP=g.CP;if(!CP)return;
const B11=ENVB.b11={version:'B-R11',SCALE:1.2};
/* ---- 1) 크기 ---- */
if(!off('b11sz')&&CP.SIZE){const S=CP.SIZE,K=B11.SCALE;const h0=S.hero,hm0=S.heroMobile,m0=S.mon;
 S.hero=h0*K;S.heroMobile=hm0*K;
 S.mon=new Proxy(m0,{get:(t,id)=>{const v=t[id];return typeof id==='string'&&typeof v==='number'?v*K:v},has:()=>true});
 B11.size={hero:S.hero,heroMobile:S.heroMobile}}
/* ---- 4) 전투 공터 + 확대 상한 ----
   CL[배경] = {g:공터 윗선, b:공터 아랫선(앞쪽 장식 시작 전), x:[왼, 오]} (원본 1536×704 비율). 조사: work/b10/clear-*.png */
/* p = 공터 아랫선 [x, y] 목록(x 순, 그 사이 직선): 가장자리 장식(바위·판자·뿌리·풀)이 있는 곳은 높게, 가운데 빈 바닥은 아래까지 */
const CL=B11.CL={
 'bg.ep.r0':{g:.60,x:[.06,.94],p:[[0,.78],[.12,.95],[.85,.95],[1,.82]]},              /* 새벽골 마을 길 (사용자 첨부 그대로) */
 'bg.envb.gate':{g:.62,x:[.06,.94],p:[[0,.95],[.88,.95],[1,.80]]},                     /* 마을 입구 목책 마당 (첨부 그대로) */
 'bg.ep.r0b':{g:.65,x:[.10,.90],p:[[0,.78],[.26,.84],[.32,.95],[.66,.95],[.72,.86],[1,.80]]}, /* 불타는 마을: 앞 부서진 판자 */
 'bg.ep.r1':{g:.67,x:[.08,.92],p:[[0,.84],[.12,.92],[.84,.92],[1,.80]]},               /* 숲 공터: 앞 바위·수풀 */
 'bg.ep.r1b':{g:.60,x:[.08,.90],p:[[0,.80],[.22,.86],[.32,.96],[.55,.96],[.65,.86],[1,.80]]}, /* 숲 야영지: 앞 뿌리 */
 'bg.ep.r2':{g:.63,x:[.05,.92],p:[[0,.95],[.78,.95],[.86,.80],[1,.70]]},               /* 붉은 협곡 (첨부 그대로): 오른쪽 아래 바위 */
 'bg.ep.r2b':{g:.63,x:[.06,.94],p:[[0,.88],[.08,.95],[.90,.95],[1,.85]]},
 'bg.ep.r3':{g:.69,x:[.05,.95],p:[[0,.95],[1,.95]]},                                   /* 용암 광산: 용암 경계 아래 평지 */
 'bg.ep.r3b':{g:.74,x:[.06,.94],p:[[0,.87],[1,.87]]},                                  /* 용암 광산 깊은 곳: 앞 경계석 위 */
 'bg.ep.r4':{g:.61,x:[.10,.88],p:[[0,.79],[1,.79]]},                                   /* 성채 앞: 앞 돌 테두리 위 */
 'bg.ep.r4b':{g:.61,x:[.06,.94],p:[[0,.95],[.88,.95],[1,.80]]},                        /* 성채 안 돌바닥 (첨부 그대로) */
 'bg.ep.r5':{g:.69,x:[.08,.92],p:[[0,.84],[.22,.90],[.74,.90],[.82,.76],[1,.66]]},     /* 화염산 (첨부 그대로): 좌우 아래 바위 */
 'bg.ep.r5b':{g:.70,x:[.08,.92],p:[[0,.88],[.14,.93],[.84,.93],[1,.85]]}};
const botAt=(c,xi)=>{const p=c.p;if(xi<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(xi<=p[i][0]){const a=p[i-1],b=p[i];return a[1]+(b[1]-a[1])*(xi-a[0])/((b[0]-a[0])||1)}return p[p.length-1][1]};
B11.botAt=botAt;
const ZMAX=B11.ZMAX=1.20;
/* 그림 수정(B-R11, 미검수): 성채 앞 큰 돌 테두리 → 아래 모서리의 작은 판석만(가운데 마당이 화면 아래까지). 용암 광산 깊은 곳 앞 경계석 턱 → 평평한 돌바닥이 아래까지, 모서리에 작은 바위만. 숲 야영지 가운데 큰 모닥불 → 절반 크기(뒤 울타리·숲은 다시 그림). ?b11bg=0 이전 그림 */
const NB=B11.NEWBG={'bg.ep.r4':'bg.ep.r4-b11.webp','bg.ep.r3b':'bg.ep.r3b-b11.webp','bg.ep.r1b':'bg.ep.r1b-b11.webp'};
if(!off('b11bg')&&g.V31_ART)for(const [k,f] of Object.entries(NB))if(g.V31_ART[k])g.V31_ART[k]=Object.assign({},g.V31_ART[k],{f:'../game/lab/art/envb/battle/'+f,src:'B-R11 '+f+' (미검수)'});
if(!off('b11bg')){CL['bg.ep.r3b']={g:.74,x:[.06,.94],p:[[0,.88],[.12,.95],[.86,.95],[1,.88]]};CL['bg.ep.r4']={g:.61,x:[.06,.86],p:[[0,.90],[.24,.95],[.74,.95],[1,.90]]}}
if(!off('b11cl')&&CP.stageComp){const IW=1536,IH=704;const sc0=CP.stageComp;
 CP.stageComp=(W,H,act,bgKey,portrait)=>{const c=CL[bgKey];if(!c)return sc0(W,H,act,bgKey,portrait);
  const gd=Object.assign({},CP.groundOf(bgKey),{g:c.g,x:c.x});const actH=Math.max(40,act.bottom-act.top);
  const k0=Math.max(W*1.04/IW,H*1.04/IH);const yh=act.top+actH*(portrait?.34:.30);   /* 지평선 위치는 기존 구도와 같게 */
  const k1=(act.bottom-yh)/((1-gd.g)*IH);
  const zm=H<500?1.35:ZMAX;/* 가로 휴대폰(높이 500 미만)은 바닥 띠가 얇아 기존 상한 그대로 */const k=H<500?k0*zm:Math.min(Math.max(k0,k1),k0*zm);const iw=IW*k,ih=IH*k;
  let oy=yh-gd.g*ih;if(oy+ih<act.bottom+2)oy=act.bottom+2-ih;if(oy>0)oy=0;
  const ox=(W-iw)/2;const cb=Math.max(...c.p.map(q=>q[1]));const gTop=oy+gd.g*ih,gBot=Math.min(oy+cb*ih,act.bottom);
  return {k,ox,oy,iw,ih,gTop,gBot,xL:Math.max(act.left,ox+gd.x[0]*iw),xR:Math.min(act.right,ox+gd.x[1]*iw),fill:gd.fill,bg:bgKey,zoom:k/k0,clear:c}}}
/* 배치: 영웅 공터 왼쪽 20%, 몬스터 구역 공터 55~88% (공터 기준). battle.js 는 xL·xR 을 기준으로 씀 */
if(g.BP_BATTLE_LAYOUT&&!off('b11cl'))Object.assign(g.BP_BATTLE_LAYOUT,{heroX:.17,zoneL:off("b11f")?.58:.45,zoneR:off("b11f")?.06:.10,
 /* 발(x,y)을 배경별 공터 안으로: 가로는 x 범위, 세로는 그 x 의 아랫선 위·윗선 아래 (battle.js 배치 연결점) */
 fit(x,y,comp){const c=comp&&comp.clear;if(!c)return {x,y};const xi0=(x-comp.ox)/comp.iw;const xi=Math.max(c.x[0],Math.min(c.x[1],xi0));const nx=comp.ox+xi*comp.iw;
  const yb=comp.oy+botAt(c,xi)*comp.ih-3,yt=comp.oy+c.g*comp.ih+2;return {x:nx,y:Math.max(yt,Math.min(yb,y))}}});
/* B-R12 (사용자 16:45): 몬스터 무리를 가운데 쪽으로(구역 .45~-.10), 맨 뒤(오른쪽) 몬스터는 왼쪽·아래로 내려 배경 구조물 앞 구석에 서지 않게.
   겹침 회피로 작아지지 않음(실험: 1~4마리·보스+부하 대부분 s=1). ?b11f=0 이면 B-R11 대형 */
if(g.BP_BATTLE_LAYOUT&&!off('b11cl')&&!off('b11f'))g.BP_BATTLE_LAYOUT.form={1:[[.5,.55]],2:[[.25,.92],[.80,.45]],3:[[.42,.96],[.06,.28],[.80,.58]],4:[[.10,.22],[.60,.25],[.34,.96],[.88,.78]]};
/* ---- 2) 이름표 ---- */
if(!off('b11tag')){
 const st=document.createElement('style');st.id='envb-b11-tag';st.textContent=[
  'body .scr-battle .actor.mon .tag{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;gap:1px!important;translate:var(--hx,0px) 0;bottom:calc(100% + 5px)!important}',
  'body .scr-battle .actor.mon .tag .sel{display:none!important}',
  'body .scr-battle .actor.mon .tag .n{background:rgba(10,12,28,.28)!important;border:0!important;padding:0 .4em!important;border-radius:5px;font-size:12px;font-weight:800;color:#fff;letter-spacing:0;text-shadow:-1px 0 0 #1a1208,1px 0 0 #1a1208,0 -1px 0 #1a1208,0 1px 0 #1a1208,0 2px 3px rgba(0,0,0,.55)!important;line-height:1.35}',
  'body .scr-battle .actor.mon .tag .n small{color:#ffd76a;font-weight:800;font-size:.92em}',
  'body .scr-battle .actor.mon .tag .n small.hpt{color:#ffd3c9;font-weight:700}',
  'body .scr-battle .actor.mon.on .tag .n{color:#ffe28a}',
  'body .scr-battle .actor.mon .tag .gm-bar{--bh:4px!important;min-width:0!important;width:clamp(48px,7vmin,72px)!important;box-shadow:0 0 0 1px rgba(0,0,0,.55);border-radius:3px;opacity:.95}',
  '@media (max-height:500px){body .scr-battle .actor.mon .tag .n{font-size:10.5px}body .scr-battle .actor.mon .tag .gm-bar{--bh:3px!important;width:46px!important}}'].join('');
 document.head.appendChild(st);
 /* 머리 가운데 찾기: 그림 픽셀(알파)에서 보이는 영역 위 22% 의 가로 가운데 → 보이는 영역 가운데(b.cx)와의 차이(그림 px) */
 const HEAD={};const pend={};
 function headOf(src,b){const key=src+'|'+[b.x0,b.y0,b.x1,b.y1].join(',');if(key in HEAD)return HEAD[key];if(pend[key])return null;pend[key]=1;
  const im=new Image();im.onload=()=>{try{const w=im.naturalWidth,h=im.naturalHeight;const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);
    const d=x.getImageData(0,0,w,h).data;let top=-1;for(let y=0;y<h&&top<0;y++)for(let i=0;i<w;i++)if(d[(y*w+i)*4+3]>40){top=y;break}
    let bot=top;for(let y=h-1;y>top;y--){let f=0;for(let i=0;i<w;i++)if(d[(y*w+i)*4+3]>40){f=1;break}if(f){bot=y;break}}
    const y1=top+Math.max(4,Math.round((bot-top)*.22));let sx=0,n=0;for(let y=top;y<=y1;y++)for(let i=0;i<w;i++)if(d[(y*w+i)*4+3]>40){sx+=i;n++}
    /* 그림 px → box 단위: box 값이 0~1 비율이면 너비로 나눔 */
    const hxPx=n?sx/n:w/2;HEAD[key]=b.x1<=1.001?hxPx/w:hxPx}catch(e){HEAD[key]=b.cx}delete pend[key];fix()};im.src=src;return null}
 function fix(){document.querySelectorAll('.scr-battle .actor.mon').forEach(el=>{const m=el._m,img=el.querySelector('.spr'),tag=el.querySelector('.tag');if(!m||!img||!tag||!img.src)return;
   const h=headOf(img.src,m.b);if(h==null)return;const flip=CP.flipFor?CP.flipFor(el.dataset.k,'left'):false;let dx=(h-m.b.cx)*m.iw*(flip?-1:1);
   dx=Math.max(-tag.offsetWidth*.6,Math.min(tag.offsetWidth*.6,dx));const v=Math.round(dx)+'px';if(tag.style.getPropertyValue('--hx')!==v)tag.style.setProperty('--hx',v)})}
 B11.headOf=headOf;B11.fixTags=fix;setInterval(()=>{if(document.querySelector('.scr-battle'))fix()},400)}
/* ---- 3) 선택 표시: 바닥 층 ---- */
if(!off('b11ring')){
 const st=document.createElement('style');st.textContent='body.envb-pring .scr-battle .tgt .ring,body.envb-pring .scr-battle .tgt .arw{display:none!important}';document.head.appendChild(st);
 let tries=0;const iv=setInterval(()=>{const A=g.ACX;if(A&&A.post&&!A._b11Ring){A._b11Ring=1;const p0=A.post;
  A.post=function(dt){try{if(A.active&&A.views&&A.L&&A.L.ground){document.body.classList.add('envb-pring');const t=performance.now()/1000;
    A.views.forEach(v=>{if(v.kind==='hero'||!v.shadow)return;let r=v._b11R;
     if(!r||r.destroyed){r=v._b11R=new g.PIXI.Graphics();r.label='envb-sel-ring';A.L.ground.addChild(r);const d0=v.destroy;v.destroy=function(){try{r.destroy()}catch(e){}return d0.apply(this,arguments)}}
     const el=v.a&&v.a.el;const on=!!(el&&el.classList.contains('on')&&!el.classList.contains('dead'))&&v.shadow.visible&&!v.shadow.destroyed;r.visible=on;if(!on)return;
     const s=v.shadow;const rw=Math.max(18,s.scale.x*128*.5*1.02),rh=Math.max(6,rw*.30);const p=.5+.5*Math.sin(t*4.4);
     r.clear();r.ellipse(0,0,rw,rh).fill({color:0xffd76a,alpha:.10+.06*p});r.ellipse(0,0,rw,rh).stroke({width:Math.max(2,rw*.045),color:0xffd76a,alpha:.75+.2*p});
     r.ellipse(0,0,rw*1.12,rh*1.16).stroke({width:Math.max(1.5,rw*.03),color:0xffb43a,alpha:.25+.2*p});r.position.set(s.position.x,s.position.y-2)})}}catch(e){}return p0.apply(this,arguments)}}
  if(A&&A._b11Ring||++tries>150)clearInterval(iv)},200)}
/* ---- B-R14 (사용자 2026-12-17 20:13): CH13(내부 14) "왕국에 울리는 경보" = 우리 마을로 적이 쳐들어옴 → 전투 배경만 마을로
   일반 bg.ep.r0 (새벽골 마을 길), 보스 bg.ep.r0b (불타는 마을). 탐험 지도·권역 표시는 그대로. ?ch13bg=0 이면 이전(용암 광산) ---- */
if(!off('ch13bg')&&g.V3&&g.V3.battleBg){const V3=g.V3,bb0=V3.battleBg;const CHBG={14:['bg.ep.r0','bg.ep.r0b']};
 const curCh=()=>{try{const h=V3.progress&&V3.progress().hunt;if(h&&h.ch)return h.ch}catch(e){}try{const x=g.__v3x;if(x&&x.map&&x.map.ch&&document.querySelector('.v3-cv'))return x.map.ch}catch(e){}return null};
 V3.battleBg=function(r,boss){const c=CHBG[curCh()];if(c){const k=c[boss?1:0];if(g.DR&&g.DR.has(k))return k}return bb0.apply(this,arguments)};B11.chBg=CHBG}
})(window);
