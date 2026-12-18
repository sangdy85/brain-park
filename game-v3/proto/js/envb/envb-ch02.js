/* B-02 CH02 '고블린의 습격' 탐험 지역 — 새벽골 마을 입구(목책 문)와 바깥 들판·고블린 야영지
   지역 지도(v33-region RM[0])에서 CH02 위치 = 마을 입구 목책 문. 이야기: 고블린 무리가 다시 마을로 몰려옴 → 마을 입구를 지키고 그릭톨을 물리침.
   바닥 = 한 장 그림(generated-envb E2.ground.e1 → 타일 다듬기, 2600×1400). 좌표는 그림 속 실제 길·마당·개울·야영지에 맞춤
   (스케치 tools/gen/ch02_guide.py 와 같은 좌표). 전투 수·상대·보상은 기존 챕터 자료(c.battles) 그대로. */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on)return;
ENVB.maps[2]=function(c){const W=2600,H=1400;const E=g.BP2.EP1V2;
 /* 길 중심선 (그림 속 흙길) — 미니맵·몬스터 위치·소품 피하기에 씀 */
 const pts=[[60,768],[520,748],[880,780],[1190,748],[1560,762],[1900,705],[2250,628],[2560,600]];
 const P=(key,x,y,h,o)=>Object.assign({kind:'prop',v31:1,key,x,y,h,foot:[h*.36,h*.1]},o||{});
 const deco=(key,x,y,h,o)=>Object.assign({kind:'prop',v31:1,key,x,y,h,deco:1},o||{});
 const wall=(x,y,w,h)=>({kind:'prop',v31:1,x,y,foot:[w,h],invis:1,wall:1});
 const props=[
  /* 마을 쪽(서): 고쳐 가는 집·우물·짐수레 — CH01 과 같은 소품 그림 */
  P('mp3.house2',330,430,250),P('mp3.house',700,565,220,{flip:1}),P('mp3.house',250,1200,220),P('mp3.ruin',640,1230,200,{flip:1}),
  P('mp3.well',600,975,86,{foot:[42,15]}),P('mp3.hay',815,885,86,{foot:[38,13]}),P('mp3.cart',430,1060,104),P('mp3.crates',1125,668,90,{foot:[36,12]}),
  P('mp3.tent',120,990,140),
  /* 목책 (B-R04): 문(길)에서 '>' 모양으로 마을 쪽으로 벌어지는 두 날개, 각 3칸이 끝과 끝이 이어지게.
     난간 그림(fence4)의 왼끝·오른끝 = 발 기준 (-63,0)·(+62,-64) (h105 기준) → 한 칸씩 (∓125,∓64) 이동.
     문 기둥 2개는 길 가장자리 바로 밖(1043,678)·(1043,826). 날개를 따라 보이지 않는 벽(통과 막기). */
  ...[0,1,2].map(k=>P('envb.fence4',980-125*k,678-64*k,105,{foot:[40,12],flip:1})),
  ...[0,1,2].map(k=>P('envb.fence4',980-125*k,890+64*k,105,{foot:[40,12]})),
  P('envb.post',1043,682,150,{foot:[18,10]}),P('envb.post',1043,830,150,{foot:[18,10]}),
  /* 고블린 야영지(동): 천막·상자 — 그림 속 짓밟힌 흙 둘레 */
  P('mp3.tent',1945,545,135,{flip:1}),P('mp3.tent',2420,520,130),P('mp3.crates',2330,760,82,{foot:[32,11]}),P('mp3.cart',1930,800,92,{flip:1}),
  /* 개울가 바위 */
  P('mp3.rocks',1420,1205,70,{foot:[32,11]}),P('mp3.rocks',2140,1175,64,{foot:[30,10]}),P('mp3.rocks',2520,1130,70,{foot:[32,11]}),
  deco('mp.flowers',1010,1150,52),deco('mp.flowers',1600,1030,52),deco('mp.flowers',540,300,50),deco('mp.flowers',1700,540,48)];
 for(const sg of [-1,1])for(let k=0;k<=12;k++){const t=k/12;props.push(wall(1043-375*t,(sg<0?678:826)+sg*192*t,30,16))}
 /* 개울 (건널 수 없음): 그림 속 물길을 따라 보이지 않는 벽 */
 const stream=[[1130,1400],[1300,1335],[1520,1300],[1780,1300],[2050,1262],[2330,1262],[2600,1222]];
 for(let i=0;i<stream.length-1;i++){const [ax,ay]=stream[i],[bx,by]=stream[i+1];const n=Math.ceil(Math.hypot(bx-ax,by-ay)/70);for(let k=0;k<n;k++){const t=k/n;props.push(wall(ax+(bx-ax)*t,ay+(by-ay)*t+12,44,36))}}
 /* 숲 가장자리(북동): 길에서 떨어진 곳에만 나무 (고정 씨앗) */
 let s=2202;const R=()=>{s=(s*16807)%2147483647;return s/2147483647};
 const segD=(x,y)=>{let m=1e9;for(let i=0;i<pts.length-1;i++){const [ax,ay]=pts[i],[bx,by]=pts[i+1];const dx=bx-ax,dy=by-ay;const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));m=Math.min(m,Math.hypot(x-ax-t*dx,y-ay-t*dy))}return m};
 const camp=(x,y)=>Math.hypot((x-2200)/320,(y-540)/200)<1;
 for(let k=0;k<500&&props.length<96;k++){const x=1320+R()*1260,y=40+R()*420;if(segD(x,y)<170||camp(x,y))continue;if(props.some(p=>Math.hypot(p.x-x,p.y-y)<130))continue;
  const r=R();if(r<.72)props.push(P(R()<.55?'mp3.oak':'mp3.pine',x,y,185+R()*55,{foot:[22,12],flip:R()<.5}));else props.push(P('mp3.rocks',x,y,62+R()*24,{foot:[30,11]}))}
 /* 남서쪽 들판 가장자리 몇 그루 */
 for(const [x,y,k] of [[60,330,'mp3.pine'],[90,560,'mp3.oak'],[980,1290,'mp3.oak'],[40,1330,'mp3.pine'],[1560,560,'mp3.oak']])props.push(P(k,x,y,200,{foot:[22,12]}));
 const npc=[
  {kind:'npc',v31:'npc.guard',n:'마을 경비병',x:1150,y:858,r:22,say:['고블린들이 목책을 부수고 다시 몰려오고 있어요!','문 밖 숲 가장자리에 고블린 야영지가 있어요. 대장 그릭톨이 거기 있대요.']},
  {kind:'npc',v31:'npc.elder',n:'촌장',x:560,y:640,r:24,say:['마을 입구만 지켜 주시면 주민들은 안전해요.','개울은 깊으니 길을 따라가세요.']},
  {kind:'sign',v31:'mp.board',x:950,y:706,r:20}];
 const EP=[[1470,772],[1815,718],[2235,628]];
 const enc=(c.battles||[]).map((b,i)=>{const p=EP[Math.min(i,EP.length-1)];const boss=b.some(E.isBossCode);return {kind:'enc',i,codes:b,x:p[0],y:p[1],boss,r:boss?70:52}});
 return {id:'ch:2',ch:2,region:c.region,W,H,bg:ENVB.A+'ch02/ground-r4.webp',battleBg:'bg.envb.gate',
  fx:[{t:'smoke',x:2085,y:452},{t:'glow',x:2085,y:470}],
  start:{x:200,y:772},exit:{x:60,y:768},exits:[{x:60,y:768,lab:'지역 지도로'},{x:2555,y:600,lab:'숲길 (지역 지도로)'}],
  pts,stream,enc,props,npc,v31:1,envb:1,title:`CH02 ${c.title}`}};
})(window);
