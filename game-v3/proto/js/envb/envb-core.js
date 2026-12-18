/* Brain Park B 트랙(환경 그래픽) 공통 — 2026-12-16
   - ?envB=0 이면 B 트랙 변경 전부 꺼짐(기존 화면 그대로). ?envfx=0 이면 환경 효과만 끔.
   - 캐릭터·무기·모션 그림과 그 코드는 건드리지 않는다. 캐릭터 크기는 여기서 정하지 않는다(탐험 화면 값 그대로 사용).
   - 게임 규칙·전투·보상·저장 정책은 바꾸지 않는다. 그림 등록과 화면 배치만 한다. */
(function(g){
'use strict';
const ON=!/[?&]envB=0/.test(location.search);
const ENVB=g.ENVB={on:ON,fx:ON&&!/[?&]envfx=0/.test(location.search),maps:{},A:'../game/lab/art/envb/'};
if(!ON)return;
const A=ENVB.A;
/* 새 그림 (generated-envb, 사용자 검수 전 · 시험판 전용) + 재활용 미사용 후보(M3.fence.1) */
g.V31_ART=Object.assign(g.V31_ART||{},{
 'envb.fence':{f:A+'props/fence.webp',src:'v3/generated33/cand/M3.fence.1 (재활용)',w:512,h:512,b:[.059,.131,.938,.867]},
 'envb.fence4':{f:A+'props/fence-r4.webp',src:'envb.fence 의 난간 사이 흰 칠을 투명하게(B-R04)',w:512,h:512,b:[.059,.131,.938,.867]},
 'envb.post':{f:A+'props/post-r4.webp',src:'v33 mp3.gate 왼쪽 기둥만 잘라냄(B-R04)',w:128,h:512,b:[.1875,.127,.8125,.922]},
 'bg.envb.gate':{f:A+'battle/bg.gate.webp',src:'E2.bat.e0',w:1536,h:704}});
/* 전투 바닥 영역 (cp-ground.js 와 같은 형식) — 마을 입구 목책 문 */
/* B-R07 대표 1장: 잿빛 숲 전투 배경의 평평한 바닥 띠만 부분 수정한 그림으로 바꿈 (윗부분 원본 그대로, ?r7=0 이면 원래 그림) */
if(g.V31_ART&&g.V31_ART['bg.ep.r1']&&!/[?&]r7=0/.test(location.search))g.V31_ART['bg.ep.r1']=Object.assign({},g.V31_ART['bg.ep.r1'],{f:A+'battle/bg.ep.r1-r7.webp',src:'BG.r1.r7b (B-R07 바닥 띠 부분 수정, 원본 v31/bg.ep.r1.webp 보존)'});
/* B-R07 확대(2026-12-17, 대표 확인 후): 바닥 띠가 끊겨 보이던 나머지 배경 5장도 같은 방식(띠만 다시 그림, 윗부분 원본). 원본 v31 그림은 보존 */
if(g.V31_ART&&!/[?&]r7=0/.test(location.search))for(const k of ['r1b','r3','r3b','r5','r5b']){const K='bg.ep.'+k;if(g.V31_ART[K])g.V31_ART[K]=Object.assign({},g.V31_ART[K],{f:A+'battle/'+K+'-r7.webp',src:'BG.'+k+'.r7(b) (B-R07 바닥 띠 부분 수정)'})}
if(g.CP&&g.CP.GROUND)g.CP.GROUND['bg.envb.gate']={g:.55,x:[.05,.95],fill:'#5c4b3d'};
/* B-R09 전투 공터 (사용자 2026-12-17): CH01(새벽골 bg.ep.r0)·CH02(마을 입구)·CH07(잿빛 숲 bg.ep.r1) 배경 아래쪽을 '장소에 맞는 넓은 공터 + 좌우 끝 수풀·바위·뿌리' 로 다시 그림.
   윗부분 원본 그대로. ?r9=0 이면 바로 전 그림(R07·이전 그림). 공터 윗선에 맞춰 바닥 영역(g)도 조정 */
if(!/[?&]r9=0/.test(location.search)){const V=g.V31_ART||{};
 if(V['bg.ep.r1'])V['bg.ep.r1']=Object.assign({},V['bg.ep.r1'],{f:A+'battle/bg.ep.r1-r9.webp',src:'BG.r1.r9b (B-R09 공터, 원본 v31/bg.ep.r1.webp 보존)'});
 if(V['bg.ep.r0'])V['bg.ep.r0']=Object.assign({},V['bg.ep.r0'],{f:A+'battle/bg.ep.r0-r9.webp',src:'BG.r0.r9b (B-R09 공터, 원본 v33/battle/bg.r0.webp 보존)'});
 if(V['bg.envb.gate'])V['bg.envb.gate']=Object.assign({},V['bg.envb.gate'],{f:A+'battle/bg.gate-r9.webp',src:'BG.gate.r9b (B-R09 공터, 원본 envb/battle/bg.gate.webp 보존)'});
 if(g.CP&&g.CP.GROUND)g.CP.GROUND['bg.envb.gate']={g:.64,x:[.06,.94],fill:'#c9a070'}
 /* B-R09 확대(사용자 2026-12-17 10:49 "나머지 다 완성시켜"): 나머지 배경 10장도 공터 방식. 가운데 얼룩 무늬 없는 밑그림(bg_clear2.py)으로 다시 그림.
    새벽골(r0)·마을 입구(gate)는 둥근 얼룩이 남던 r9b 대신 r9c/r9d. 원본 v31 그림 보존 */
 for(const k of ['r0b','r1b','r2','r2b','r3','r3b','r4','r4b','r5','r5b']){const K='bg.ep.'+k;if(V[K])V[K]=Object.assign({},V[K],{f:A+'battle/'+K+'-r9.webp',src:'BG.'+k+'.r9c/d (B-R09 공터)'})}
 if(V['bg.ep.r0'])V['bg.ep.r0'].f=A+'battle/bg.ep.r0-r9d.webp';
 if(V['bg.envb.gate'])V['bg.envb.gate'].f=A+'battle/bg.gate-r9c.webp'}
/* 탐험 지도 갈아 끼우기: v3-explore.js chapterMap() 첫 줄에서 부름 (없으면 기존 지도) */
if(g.V3)g.V3.envMap=(ch,c)=>{const f=ENVB.maps[ch];if(!f)return null;try{return f(c)}catch(e){console.error('[envB] map',ch,e);return null}};
})(window);
