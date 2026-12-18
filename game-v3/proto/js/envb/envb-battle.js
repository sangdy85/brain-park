/* B-04 전투 배경 아래 경계선 없애기 — 그림 아래쪽을 단색(cp-ground.js fill)으로 채우던 곳을 '그림의 바닥 띠를 위아래로 뒤집어 이어 붙인 땅'으로 채운다.
   - 배경 그림·배치 계산(CP.stageComp)·캐릭터/몬스터 위치·대상 선택은 그대로. 그림이 끝나는 아래 영역만 바뀐다.
   - PixiJS 전투(ACX 켜짐, 기본): 같은 텍스처를 뒤집은 스프라이트를 배경 스프라이트 밑에 둔다(카메라 흔들림·확대에도 함께 움직임).
   - DOM 전투(?acx=0): .b-bg 아래에 캔버스로 같은 그림을 뒤집어 그린다.
   - 지역 전투 배경: 지도 자료의 battleBg(예: CH02 마을 입구 'bg.envb.gate')를 v3-explore.js fight() 가 넘긴다.
   한계: 그림 자체에 가로줄·평평한 띠가 그려진 v3.1 배경(bg.ep.r1~r5 등)은 코드로 못 고침 → 그림 부분 수정 필요(보고서 참고). */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on)return;
const DIM=.9;   /* 이어 붙인 땅을 아주 조금 어둡게: 앞쪽 그늘처럼 보이게 */
/* ---- PixiJS ---- */
function pixiExt(){const A=g.ACX;if(!A||!A.bgSprite||!A.L)return;const s=A.bgSprite;let m=A._envbExt;
 if(!m||m.destroyed||m.texture!==s.texture){if(m&&!m.destroyed)m.destroy();m=new g.PIXI.Sprite(s.texture);m.label='envb-ground-ext';m.tint=Math.round(255*DIM)*0x10101;A.L.bg.addChildAt(m,0);A._envbExt=m}
 const k=s.scale.x;m.scale.set(k,-k);m.x=s.x;m.y=s.y+s.texture.height*k*2}
function hookAcx(){const A=g.ACX;if(!A||A._envbHooked)return;A._envbHooked=1;
 (A.onMount=A.onMount||[]).push(()=>{try{pixiExt()}catch(e){}});
 const r0=A.resize;A.resize=function(){const r=r0.apply(this,arguments);try{pixiExt()}catch(e){}return r}}
/* ---- DOM ---- */
const IM={};const img=src=>{if(!IM[src]){const i=new Image();i.src=src;IM[src]=i}return IM[src]};
function domExt(){const bg=document.querySelector('.scr-battle .b-bg, .b-world .b-bg');const C=g.CP&&g.CP.comp;if(!bg||!C)return;const world=bg.parentElement;
 let cv=world.querySelector('.envb-gext');const H=world.clientHeight||C.H||0;const top=C.oy+C.ih;const eh=Math.max(0,Math.ceil(H-top+4));
 const sig=[bg.src,C.ox,C.oy,C.iw,C.ih,H].map(v=>typeof v==='number'?Math.round(v):v).join('|');
 if(eh<=0){if(cv)cv.style.display='none';return}
 if(!cv){cv=document.createElement('canvas');cv.className='envb-gext';cv.setAttribute('aria-hidden','true');Object.assign(cv.style,{position:'absolute',pointerEvents:'none',zIndex:0});world.insertBefore(cv,bg)}
 if(cv.dataset.sig===sig&&cv.style.display!=='none')return;const im=img(bg.src);if(!(im.complete&&im.naturalWidth)){im.onload=()=>domExt();return}
 cv.dataset.sig=sig;cv.style.display='block';const dpr=Math.min(2,g.devicePixelRatio||1);
 Object.assign(cv.style,{left:C.ox+'px',top:(top-1)+'px',width:C.iw+'px',height:(eh+1)+'px'});cv.width=Math.round(C.iw*dpr);cv.height=Math.round((eh+1)*dpr);
 const x=cv.getContext('2d');x.setTransform(dpr,0,0,-dpr,0,C.ih*dpr);/* 위아래 뒤집기: 그림 맨 아래 줄이 이음매(캔버스 맨 위)에 닿음 */
 x.drawImage(im,0,0,C.iw,C.ih);x.setTransform(dpr,0,0,dpr,0,0);x.fillStyle=`rgba(0,0,0,${1-DIM})`;x.fillRect(0,0,C.iw,eh+1)}
let t=0;function tick(){t=0;if(document.querySelector('.scr-battle')){try{domExt()}catch(e){}hookAcx();try{if(g.ACX&&g.ACX.active)pixiExt()}catch(e){}}}
setInterval(()=>{if(!t)t=requestAnimationFrame(tick)},300);
ENVB.battle={domExt,pixiExt};
/* B-R09 발밑 접지 (사용자 2026-12-17): A 트랙 acx-actors.js 는 그대로 두고, 그 그림자 위에 발 바로 아래 짙은 접촉 그림자를 한 장 더 겹침.
   기존 넓은 그림자는 조금 진하게(약 1.35배, 최대 0.62). 공중에 뜨면 기존 그림자와 같이 작아지고 옅어짐. ?r9=0 이면 끔 */
(function(){if(/[?&]r9=0/.test(location.search))return;let tries=0;const iv=setInterval(()=>{const A=g.ACX;if(A&&A.post&&!A._envbSh){A._envbSh=1;const p0=A.post;
  A.post=function(dt){try{if(A.views&&A.glowTex&&A.L&&A.L.ground)A.views.forEach(v=>{if(v._envbC||!v.shadow)return;const c=new g.PIXI.Sprite(A.glowTex());c.anchor.set(.5);c.tint=0;c.label='envb-contact';A.L.ground.addChild(c);v._envbC=c;
     const u0=v.update;v.update=function(){const r=u0.apply(this,arguments);try{const s=v.shadow;if(s.destroyed||c.destroyed)return r;s.alpha=Math.min(.62,s.alpha*1.35);c.position.set(s.position.x,s.position.y-4);c.scale.set(s.scale.x*.85,s.scale.y*.62);c.alpha=Math.min(.8,s.alpha*1.5);c.visible=s.visible}catch(e){}return r};
     const d0=v.destroy;v.destroy=function(){try{c.destroy()}catch(e){}return d0.apply(this,arguments)}})}catch(e){}return p0.apply(this,arguments)}}
 if(A&&A._envbSh||++tries>150)clearInterval(iv)},200)})();
})(window);
