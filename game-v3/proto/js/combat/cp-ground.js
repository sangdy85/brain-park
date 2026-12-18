/* 2026-12-15 Android 교정: 전투 배경별 바닥 영역과 화면 구도 (DOM .b-bg · PixiJS 배경 공통)
   - 값은 원본 배경(1536×704) 비율. g = 화면 가운데(x .3~.7)에서 지상 캐릭터가 설 수 있는 바닥이 시작하는 높이(지평선 바로 아래),
     x = 바닥으로 쓸 가로 범위(양옆 나무·바위·묘비 등 바닥 위 장애물 제외), fill = 그림 맨 아래 색(그림이 끝난 아래 채움).
   - 조사 시트: work/bg1.png · bg2.png · bg3s.png (0.05 간격 눈금). 비탈·계단 배경은 아직 없음 → 필요하면 poly 로 x별 높이를 준다.
   - 비행형만 공중 배치 허용 (AIR 목록, 지금 6종 중 없음).
   - CP.stageComp: 세로 화면에서 하늘만 보이고 바닥이 조작부 뒤로 숨던 구도를 바꿈 → 사용 가능한 무대(위 HUD 아래~상태줄 위) 안에
     바닥이 충분히 보이도록 배경 확대(최대 cover×1.35)·세로 위치를 정한다. 같은 결과를 DOM 배경과 PixiJS 배경이 함께 쓴다. */
(function(g){
'use strict';
const CP=g.CP=g.CP||{};
const G=CP.GROUND={
 'bg.forest':{g:.72,x:[.10,.88],fill:'#c39d70'},'bg.canyon':{g:.72,x:[.12,.84],fill:'#b74f34'},'bg.demon':{g:.85,x:[.04,.96],fill:'#482f5c'},
 'bg.desert':{g:.74,x:[.14,.92],fill:'#fac05d'},'bg.dragon':{g:.81,x:[.06,.94],fill:'#925a52'},'bg.graveyard':{g:.77,x:[.22,.84],fill:'#366958'},
 'bg.ice':{g:.68,x:[.10,.90],fill:'#7db0e9'},'bg.sea':{g:.70,x:[.14,.86],fill:'#e5c38f'},'bg.sky':{g:.81,x:[.03,.97],fill:'#7ba64b'},
 'bg.volcano':{g:.80,x:[.06,.94],fill:'#62373c'},
 'bg.boss':{g:.77,x:[.10,.88],fill:'#573c38'},'bg.canyonBoss':{g:.78,x:[.12,.86],fill:'#99472d'},'bg.demonBoss':{g:.86,x:[.04,.96],fill:'#372446'},
 'bg.desertBoss':{g:.80,x:[.14,.90],fill:'#875830'},'bg.dragonBoss':{g:.86,x:[.22,.86],fill:'#2b2f34'},'bg.graveyardBoss':{g:.80,x:[.16,.86],fill:'#525242'},
 'bg.iceBoss':{g:.80,x:[.10,.90],fill:'#9dd2f0'},'bg.seaBoss':{g:.82,x:[.14,.86],fill:'#b48660'},'bg.skyBoss':{g:.88,x:[.03,.97],fill:'#52763b'},
 'bg.volcanoBoss':{g:.82,x:[.06,.94],fill:'#3d2428'},
 /* v3.1 EP1 지역 전투 배경 (일반·보스) */
 'bg.ep.r0':{g:.64,x:[.05,.95],fill:'#d9a873'},'bg.ep.r0b':{g:.67,x:[.05,.95],fill:'#895544'},'bg.ep.r1':{g:.67,x:[.05,.95],fill:'#947a61'},'bg.ep.r1b':{g:.67,x:[.05,.95],fill:'#7e634d'},'bg.ep.r2':{g:.67,x:[.05,.95],fill:'#fe975c'},'bg.ep.r2b':{g:.67,x:[.05,.95],fill:'#f87142'},'bg.ep.r3':{g:.67,x:[.05,.95],fill:'#a06548'},'bg.ep.r3b':{g:.67,x:[.05,.95],fill:'#774c3d'},'bg.ep.r4':{g:.67,x:[.05,.95],fill:'#d0a776'},'bg.ep.r4b':{g:.67,x:[.05,.95],fill:'#555d74'},'bg.ep.r5':{g:.67,x:[.05,.95],fill:'#99765c'},'bg.ep.r5b':{g:.67,x:[.05,.95],fill:'#a1705e'}};
const DEF={g:.75,x:[.1,.9],fill:'#555'};
CP.AIR={};   /* 비행형 몬스터 id → true (공중 배치 허용). 현재 실제 6종은 모두 지상형 */
CP.groundOf=k=>G[k]||DEF;
const IW=1536,IH=704;
/* W·H = 무대(b-world) 크기, act = 사용 가능한 사각형 {top,bottom,left,right} (무대 좌표), portrait = 세로 배치 여부 */
CP.stageComp=(W,H,act,bgKey,portrait)=>{const gd=CP.groundOf(bgKey);const actH=Math.max(40,act.bottom-act.top);
 const k0=Math.max(W*1.04/IW,H*1.04/IH);                  /* 기존 cover(4% 여유)와 같은 최소 배율 */
 const yh=act.top+actH*(portrait?.34:.30);                   /* 바라는 지평선 위치 */
 const k1=(act.bottom-yh)/((1-gd.g)*IH);                     /* 바닥이 상태줄 위까지 닿는 배율 */
 const k=Math.min(Math.max(k0,k1),k0*1.35);const iw=IW*k,ih=IH*k;
 let oy=yh-gd.g*ih;if(oy+ih<act.bottom+2)oy=act.bottom+2-ih;if(oy>0)oy=0;
 const ox=(W-iw)/2;const gTop=oy+gd.g*ih,gBot=Math.min(oy+ih,act.bottom);
 return {k,ox,oy,iw,ih,gTop,gBot,xL:Math.max(act.left,ox+gd.x[0]*iw),xR:Math.min(act.right,ox+gd.x[1]*iw),fill:gd.fill,bg:bgKey,zoom:k/k0}};
/* 그림별 실제 접지점 (tools/ground/foot-anchors.py → cp-foot.js). 없으면 보이는 영역 아래 가운데 */
CP.FOOT=g.CP_FOOT||{};
CP.footOf=(k,b)=>{const f=CP.FOOT[k];if(f)return {x:f[0],y:f[1]};return {x:b?b.cx:.5,y:b?b.y1:1}};
})(window);
