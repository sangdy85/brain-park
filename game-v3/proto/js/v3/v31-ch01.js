/* Brain Park RPG2 v3.1 — CH01 '잿더미 속의 만남' 손으로 배치한 기준 지역 (Q-14)
   무너진 새벽골 마을 · 구조할 주민 4명 · 마을 입구 · 숲길 · 전투 2곳(이야기 그대로 [G],[S]) · 다음 지역 출구.
   그림은 v3.1 로컬 생성 후보(game/lab/art/v31, 사용자 승인 전 · 시험판 전용). 보상·아이템 없음(대화와 구조 표시만). */
(function(g){
'use strict';
const V3=g.V3;
V3.ch01Map=function(c){const W=2600,H=1400;
 const pts=[[140,770],[480,760],[820,800],[1200,730],[1560,700],[1900,780],[2260,700],[2520,720]];
 const P=(key,x,y,h,o)=>Object.assign({kind:'prop',v31:1,key,x,y,h,foot:[h*.36,h*.1]},o||{});
 const deco=(key,x,y,h,o)=>Object.assign({kind:'prop',v31:1,key,x,y,h,deco:1},o||{});
 const props=[
  /* 마을 (불탄 집·남은 집) */
  P('mp3.ruin',380,560,250),P('mp3.house2',730,520,280),P('mp3.house',560,1010,240),P('mp3.ruin',900,1050,230,{flip:1}),P('mp3.ruin',1060,520,220,{flip:1}),
  P('mp3.well',720,930,88,{foot:[44,16]}),P('mp3.camp',330,970,70,{foot:[34,12]}),P('mp3.tent',170,1090,150),
  P('mp3.hay',420,1210,90,{foot:[40,14]}),P('mp3.cart',790,1230,110),P('mp3.crates',1000,640,100,{foot:[40,14]}),
  P('mp3.burnt',1010,960,170,{foot:[18,10]}),P('mp3.burnt',200,440,170,{foot:[18,10]}),P('mp3.burnt',1160,430,160,{foot:[18,10],flip:1}),
  /* 울타리 (마을 북쪽·남쪽) */
  ...[260,380,500,620,860,980].map(x=>P('mp.fence',x,420,70,{foot:[46,10]})),
  ...[250,370,980,1100].map(x=>P('mp.fence',x,1320,70,{foot:[46,10]})),
  /* 마을 입구 문: 기둥 두 개만 막음 */
  deco('mp3.gate',1230,742,220),{kind:'prop',v31:1,x:1160,y:742,foot:[16,10],invis:1},{kind:'prop',v31:1,x:1300,y:742,foot:[16,10],invis:1},
  /* 꽃·바위 */
  deco('mp.flowers',600,1150,60),deco('mp.flowers',1130,1150,60),deco('mp.flowers',260,640,55)];
 /* 숲길: 나무·바위·꽃 (길에서 떨어진 곳에 무작위, 고정 씨앗) */
 let s=4242;const R=()=>{s=(s*16807)%2147483647;return s/2147483647};
 const segD=(x,y)=>{let m=1e9;for(let i=0;i<pts.length-1;i++){const [ax,ay]=pts[i],[bx,by]=pts[i+1];const dx=bx-ax,dy=by-ay;const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));m=Math.min(m,Math.hypot(x-ax-t*dx,y-ay-t*dy))}return m};
 for(let k=0;k<400&&props.length<110;k++){const x=1340+R()*1220,y=80+R()*1280;if(segD(x,y)<150)continue;if(props.some(p=>Math.hypot(p.x-x,p.y-y)<120))continue;
  const r=R();if(r<.42)props.push(P(R()<.5?'mp3.oak':'mp3.pine',x,y,190+R()*60,{foot:[22,12],flip:R()<.5}));else if(r<.62)props.push(P('mp3.rocks',x,y,70+R()*30,{foot:[34,12]}));else if(r<.8)props.push(deco('mp.flowers',x,y,50+R()*15));else props.push(P('mp3.burnt',x,y,150+R()*40,{foot:[16,10],flip:R()<.5}))}
 const npc=[
  {kind:'npc',v31:'npc.elder',n:'촌장',x:265,y:930,r:24,say:['용사님, 와 주셨군요! 몬스터가 새벽골 마을을 불태웠어요.','무너진 집 옆에 아직 주민들이 있어요. 도와주세요!']},
  {kind:'npc',v31:'npc.kid',n:'아이',x:480,y:650,r:22,rescue:'kid',say:['무너진 지붕 밑에 갇혀 있었어요… 꺼내 줘서 고마워요!','촌장님은 모닥불 옆에 계세요.']},
  {kind:'npc',v31:'npc.woman',n:'마을 아주머니',x:840,y:610,r:22,rescue:'woman',say:['고마워요, 용사님! 고블린이 마을 광장에서 날뛰고 있어요.','조심하세요!']},
  {kind:'npc',v31:'npc.guard',n:'마을 경비병',x:1300,y:620,r:22,say:['마을 입구는 제가 지킬게요.','숲길 쪽에서 슬라임이 나타났대요.']},
  {kind:'sign',v31:'mp.board',x:300,y:700,r:20}];
 const enc=(c.battles||[]).map((b,i)=>{const p=i===0?[960,790]:[2050,752];return {kind:'enc',i,codes:b,x:p[0],y:p[1],boss:b.some(g.BP2.EP1V2.isBossCode),r:52}});
 const ash=[[380,600,190,90],[730,560,200,90],[900,1080,170,80],[1060,560,150,70],[1010,990,90,40]];
 return {id:'ch:1',ch:1,region:c.region,W,H,bg:'../game/lab/art/v33/ch01/ground.webp',fx:[{t:'smoke',x:380,y:470},{t:'smoke',x:1060,y:440},{t:'glow',x:330,y:965}],ground:'ground.v31.grass',road:'ground.v31.dirt',ashKey:'ground.v31.ash',ash,start:{x:220,y:770},exit:{x:80,y:770},
  exits:[{x:80,y:770,lab:'지역 지도로'},{x:2540,y:720,lab:'다음 지역으로'}],pts,enc,props,npc,v31:1,title:`${V3.chTag(1)} ${c.title}`}};
})(window);
