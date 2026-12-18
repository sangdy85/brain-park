/* 2026-12-18 미니게임 가로 화면: 게임판(.b-mg .m2-area) 안의 내용이 판보다 크면 비율대로 줄여 잘리지 않게 하고, 넓은 화면(PC)에서 판에 비해 작으면 최대 1.5배까지 키운다.
   화면 배치만 바꾼다 (CSS zoom: 터치 좌표·getBoundingClientRect 가 함께 맞춰짐). 규칙·난이도·판정은 그대로.
   세로 화면에서는 아무것도 하지 않는다 (기존 배치). */
(function(g){'use strict';
 const land=()=>g.matchMedia&&g.matchMedia('(orientation:landscape)').matches;
 const MIN=0.45,MAX=1.5;
 const watched=new WeakSet();
 function inflow(el){const cs=getComputedStyle(el);return cs.position!=='absolute'&&cs.position!=='fixed'&&cs.display!=='none'}
 function apply(kids,z){kids.forEach(k=>{k.style.zoom=Math.abs(z-1)<.005?'':String(Math.floor(z*1000)/1000)})}
 const over=(a)=>a.scrollWidth>a.clientWidth+1||a.scrollHeight>a.clientHeight+1;
 function fit(area){const kids=[...area.children].filter(inflow);
  apply(kids,1);
  if(!land()||!kids.length){delete area.dataset.fit;return}
  const cw=area.clientWidth,ch=area.clientHeight;if(!cw||!ch)return;
  let z=1;
  if(over(area)){/* 큰 내용: 줄이기 */z=Math.max(MIN,Math.min(1,cw/area.scrollWidth,ch/area.scrollHeight)*0.99)}
  else{/* 작은 내용(PC 큰 판): 판을 넘지 않는 범위에서 키우기 (판을 꽉 채우는 물리 게임은 그대로) */
   const kh=kids.reduce((a,k)=>a+k.offsetHeight,0);if(kh>0&&kh<ch*0.8)z=Math.min(MAX,ch/kh*0.92)}
  apply(kids,z);
  for(let i=0;i<6&&over(area)&&z>MIN;i++){z=Math.max(MIN,z*Math.min(0.95,area.clientWidth/area.scrollWidth,area.clientHeight/area.scrollHeight));apply(kids,z)}
  if(Math.abs(z-1)<.005)delete area.dataset.fit;else area.dataset.fit=z.toFixed(3)}
 function watch(area){if(watched.has(area))return;watched.add(area);let q=0;
  const later=()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;if(area.isConnected)fit(area)})};
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(later):null;
  const obsKids=()=>{if(ro){ro.disconnect();ro.observe(area);[...area.children].forEach(k=>ro.observe(k))}};
  new MutationObserver(()=>{obsKids();later()}).observe(area,{childList:true});
  obsKids();later();g.addEventListener('resize',later);g.addEventListener('orientationchange',later)}
 new MutationObserver(()=>{document.querySelectorAll('.b-mg .m2-area').forEach(watch)}).observe(document.documentElement,{childList:true,subtree:true});
 g.MGLAND={fit:a=>fit(a||document.querySelector('.b-mg .m2-area'))};
})(window);
