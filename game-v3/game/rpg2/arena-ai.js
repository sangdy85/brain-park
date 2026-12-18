/* Brain Park RPG2 · 결투장 01 — AI 상대 선택 (판정 엔진과 분리)
   입력은 공개 정보(BP2.ARENA.publicView)와 따로 받은 난수 함수뿐이다.
   사람의 이번 선택·고르는 중인 카드·호버·터치 위치·미래 기록은 받지 않는다 (함수 인자에 자리가 없다).
   능력치를 몰래 올리거나 연승을 끊으려고 규칙을 바꾸지 않는다. */
(function(root){
'use strict';
/* 유형: 무작위형 · 강공 선호형(공격 가중치 보조1·주2·강화3·필살4) · 큰 방어막 아끼는 유형(방어 가중치 30%:4·50%:3·80%:2·100%:1). 반대 역할은 균등 */
const TYPES={
 random:{id:'random',n:'자유로운 모험가',hint:'무엇을 낼지 예측하기 어려운 편',atk:null,def:null},
 aggro:{id:'aggro',n:'용감한 모험가',hint:'강한 기술부터 쓰는 편',atk:{sub:1,main:2,power:3,ult:4},def:null},
 saver:{id:'saver',n:'신중한 모험가',hint:'큰 방어막을 아껴 두는 편',atk:null,def:{30:4,50:3,80:2,100:1}}};
const ORDER=['random','aggro','saver'];
/* n 번째 상대(0부터)의 유형: 첫 상대는 무작위형, 이후 순서대로 바뀜 */
const typeFor=n=>ORDER[((n%ORDER.length)+ORDER.length)%ORDER.length];
function weighted(cards,w,rng){if(cards.length===1)return cards[0];const ws=cards.map(c=>w?(w[c]||0):1);const sum=ws.reduce((a,b)=>a+b,0);
 let x=rng()*sum;for(let i=0;i<cards.length;i++){x-=ws[i];if(x<0)return cards[i]}return cards[cards.length-1]}
/* 한 수 고르기. view = publicView(state, aiSide), rng = 이 공방 전용 난수 */
function choose(type,view,rng){const T=TYPES[type]||TYPES.random;
 if(view.role==='att')return weighted(view.me.atk,T.atk,rng);
 if(view.role==='def')return weighted(view.me.def,T.def,rng);return null}
const API={TYPES,ORDER,typeFor,choose,weighted};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else (root.BP2=root.BP2||{}).ARENA_AI=API;
})(typeof window!=='undefined'?window:globalThis);
