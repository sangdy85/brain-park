/* 두뇌 RPG 리뉴얼 (Phase 25) · 난수
   - 게임은 Math.random을 쓰고, 테스트는 씨앗(seed)이 같은 난수로 같은 결과를 재현한다.
   - 모든 확률 판정은 이 모듈의 rng() 하나를 통해서만 한다 (테스트에서 고정 난수로 바꿔 검증). */
(function(root){
'use strict';
/* mulberry32: 씨앗이 같으면 같은 수열 */
function seeded(seed){let a=(seed>>>0)||1;return function(){a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
/* 정해진 값을 차례로 돌려주는 난수 (확률 경계 검사용). 다 쓰면 처음부터 */
function fixed(list){let i=0;return ()=>{const v=list[i%list.length];i++;return v}}
const sys=()=>Math.random();
/* 도우미: r은 [0,1) 난수 함수 */
const int=(r,a,b)=>a+Math.floor(r()*(b-a+1));            // a~b 정수 (양 끝 포함)
const pick=(r,arr)=>arr[Math.floor(r()*arr.length)];
const chance=(r,p)=>r()<p;                                // p 확률로 true
function shuffle(r,arr){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const API={seeded,fixed,sys,int,pick,chance,shuffle};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else (root.BP2=root.BP2||{}).RNG=API;
})(typeof window!=='undefined'?window:globalThis);
