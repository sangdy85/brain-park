// UI 재설계(rpg2/lab-gui.js) 화면에서 기존 실제 입력 플레이 검사(tests/rpg2-app-play.js)를 그대로 돌리기 위한 이동 어댑터.
// 기존 검사는 옛 화면의 위쪽 탭(#tabs)과 챕터 버튼 목록(#adv [data-ch])을 누른다. 새 화면에서는 같은 일을
//   하단 메뉴(#g-dock [data-g]) → 모험 지도 챕터 칸(.g-node) → 챕터 창 '출전' → 대화 '다음' 으로 한다 (사람이 누르는 순서 그대로).
// 전투·미니게임·방어 입력(스킬 칸 [data-use]·#sup·.m2-start·방어 게이지)은 같은 요소라 바꾸지 않는다.
'use strict';
const TAB=/^#tabs button\[data-t(?:="([a-z]+)")?\]$/;const CH=/^#adv \[data-ch="(\d+)"\](:not\(\[disabled\]\))?$/;
function wrap(p){
 const click=p.click.bind(p),$=p.$.bind(p),wfs=p.waitForSelector.bind(p);
 const tab=id=>`#g-dock button[data-g${id?`="${id}"`:''}]`;
 async function enterChapter(n){await click(tab('adv'));await wfs(`.g-node[data-gch="${n}"]`);await p.evaluate(n=>document.querySelector(`.g-node[data-gch="${n}"]`).click(),n);
  await wfs('#g-chgo');await click('#g-chgo');for(let i=0;i<8;i++){const nx=await $('.g-dlg .g-next');if(!nx)break;await nx.click();await p.waitForTimeout(30)}}
 /* 머리줄의 백업·기록 지우기 버튼은 새 화면에서 설정 창(톱니) 안으로 옮겨짐: 사람처럼 설정을 연 뒤 누름 */
 const HDR=/^#(backup|reset)$/;
 p.click=async(sel,o)=>{let m;if(HDR.test(sel)&&await p.$('#g-set')&&!(await p.isVisible(sel))){await click('#g-set');await wfs(sel,{state:'visible'})}if((m=TAB.exec(sel)))return click(tab(m[1]),o);if((m=CH.exec(sel)))return enterChapter(+m[1]);return click(sel,o)};
 p.waitForSelector=async(sel,o)=>{let m;if((m=TAB.exec(sel)))return wfs(tab(m[1]),o);if((m=CH.exec(sel))){await click(tab('adv'));const h=await wfs(`.g-node[data-gch="${m[1]}"]`,o);
   if(m[2])await p.waitForFunction(n=>{const b=document.querySelector(`#adv .g-src [data-ch="${n}"]`);return b&&!b.disabled},m[1],o);return h}return wfs(sel,o)};
 p.$=async sel=>{let m;if((m=CH.exec(sel))){const ok=await p.evaluate(([n,need])=>{const b=document.querySelector(`#adv .g-src [data-ch="${n}"]`)||document.querySelector(`#adv [data-ch="${n}"]`);return !!b&&(!need||!b.disabled)},[m[1],!!m[2]]);
   return ok?{click:()=>enterChapter(+m[1])}:null}if((m=TAB.exec(sel)))return $(tab(m[1]));return $(sel)};
 return p}
module.exports={wrap};
