/* 두뇌 RPG (Phase 26) · 타이밍 방어 게이지 화면
   - 포인터가 게이지 위를 왕복한다. 가운데에 가까울 때 누를수록 좋은 방어 (완전 회피 > 방어 성공 > 적당 > 일반 > 약간 > 실패)
   - PC: 스페이스·엔터 키 또는 마우스, 휴대폰: 방어 버튼 터치. 입력은 한 번만, 시간이 다 되면 방어 실패
   - 판정은 입력 이벤트의 시각으로 계산한다 (rpg2/defense.js createSession). 그림 업데이트(프레임)와 상관없다.
   BP2.DEFUI.play(host, g, {count}) → Promise<{tier, timeout, pos}> */
(function(root){
'use strict';
const BP2=root.BP2,DEF=BP2.DEF;
const ZONE_COL={slight:'#ffd59a',normal:'#ffe066',good:'#b9ec7a',great:'#5fd67a',evade:'#36c5ff'};
const now=()=>root.performance.now();
function play(host,g,opt){opt=opt||{};return new Promise(resolve=>{
 const box=document.createElement('div');box.className='r2-def';box.setAttribute('role','dialog');box.setAttribute('aria-label','타이밍 방어');
 box.innerHTML=`<div class="r2-defbox"><b class="jua r2-deftitle">${opt.count>1?`몬스터 ${opt.count}마리가 한꺼번에 공격해요!`:'몬스터가 공격해요!'}</b>
  <p class="r2-defhow">움직이는 막대가 <b>가운데 파란 칸</b>에 올 때 방어!</p>
  <div class="r2-gauge" aria-hidden="true"><div class="r2-zones"></div><i class="r2-ptr"></i></div>
  <div class="r2-deftime" aria-hidden="true"><i></i></div>
  <button class="go r2-defbtn" type="button">🛡️ 방어!</button><small class="r2-defkey">PC: 스페이스·엔터 키 / 게이지를 눌러도 돼요</small>${opt.note?`<small class="r2-defnote">${opt.note}</small>`:''}</div>`;
 host.appendChild(box);
 const gauge=box.querySelector('.r2-gauge'),ptr=box.querySelector('.r2-ptr'),zones=box.querySelector('.r2-zones'),tbar=box.querySelector('.r2-deftime i'),btn=box.querySelector('.r2-defbtn');
 // 판정 영역 최소 폭은 설정에서 관리한다. 방어 버튼 자체의 터치 영역은 변경하지 않는다.
 const G=DEF.widenForPx(g,gauge.getBoundingClientRect().width||300,g.minPx||28);
 zones.innerHTML=['slight','normal','good','great','evade'].map(id=>`<span class="z-${id}" style="left:${(.5-G.half[id])*100}%;width:${G.half[id]*200}%;background:${ZONE_COL[id]}"></span>`).join('');
 const S=DEF.createSession(G,now());if(root.__R2TEST)root.__r2def=S;
 let raf=0,iv=0,closed=false;
 function frame(){if(S.result)return;const t=now();ptr.style.left=(DEF.pointerPos(t-S.t0,G.cps)*100)+'%';tbar.style.width=Math.max(0,100-(t-S.t0)/G.windowMs*100)+'%';raf=root.requestAnimationFrame(frame)}
 raf=root.requestAnimationFrame(frame);
 iv=setInterval(()=>{if(S.tick(now()))finish()},50);
 // 입력: 이벤트 시각 기준 (e.timeStamp 는 performance.now 와 같은 기준)
 const press=e=>{if(S.result)return;const t=e&&e.timeStamp>0&&Math.abs(e.timeStamp-now())<1000?e.timeStamp:now();S.press(t);finish()};
 const key=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press(e)}};
 btn.addEventListener('pointerdown',e=>{e.preventDefault();press(e)});btn.addEventListener('click',e=>{if(!S.result)press(e)});
 gauge.addEventListener('pointerdown',press);document.addEventListener('keydown',key);
 S.onTest=()=>finish();
 // Phase 27.5-6: 게이지 도중 화면을 떠나면 애니메이션·타이머·키 입력을 정리하고 결과를 돌려주지 않는다 (stale callback 방지)
 let left=false;if(root.BP&&root.BP.onLeave)root.BP.onLeave(()=>{if(left)return;left=true;closed=true;root.cancelAnimationFrame(raf);clearInterval(iv);document.removeEventListener('keydown',key);box.remove();resolve({tier:null,cancelled:true})});   // 테스트에서 S.press(t)로 직접 입력한 뒤 화면을 닫을 때
 function finish(){if(closed||!S.result)return;closed=true;root.cancelAnimationFrame(raf);clearInterval(iv);document.removeEventListener('keydown',key);btn.disabled=true;
  if(S.pos!=null)ptr.style.left=(S.pos*100)+'%';
  const r=document.createElement('div');r.className='r2-defres t-'+S.result;r.innerHTML=`<b class="jua">${S.timeout?'시간 초과! ':''}${DEF.tierName(S.result)}</b><small>받는 피해 ${Math.round(DEF.ratio(S.result)*100)}%</small>`;
  box.querySelector('.r2-defbox').appendChild(r);
  setTimeout(()=>{if(left)return;box.remove();resolve({tier:S.result,timeout:!!S.timeout,pos:S.pos,presses:S.presses})},opt.fast?80:650)}
})}
BP2.DEFUI={play};
})(window);
