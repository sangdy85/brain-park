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
 /* Phase 27.7: opt.elapsed(강제 종료 복구: 그 위치·남은 시간부터), opt.gate(복구 때 '이어서 하기'를 누르기 전에는 움직이지 않음),
    opt.onCheckpoint(st) 게이지 상태 저장 (시작·숨김·주기·결과) */
 const S=DEF.createSession(G,now(),{elapsed:opt.elapsed});if(root.__R2TEST)root.__r2def=S;
 let raf=0,iv=0,cp=0,closed=false,gate=!!opt.gate;
 const veil=document.createElement('div');veil.className='r2-defpause';veil.hidden=true;veil.setAttribute('role','status');
 veil.innerHTML=`<b class="jua">잠깐 멈췄어요</b><p>막대가 있던 자리에서 남은 시간 그대로 이어서 해요.</p><button class="go r2-defgo" type="button" hidden>🛡️ 이어서 방어하기</button>`;
 box.querySelector('.r2-defbox').appendChild(veil);const goBtn=veil.querySelector('.r2-defgo');
 const state=()=>({elapsed:Math.round(S.elapsed(now())),windowMs:G.windowMs,cps:G.cps,half:G.half,pos:+S.posAt(now()).toFixed(4),result:S.result,timeout:!!S.timeout,paused:S.paused,at:Date.now()});
 const checkpoint=why=>{if(opt.onCheckpoint&&!closed)try{opt.onCheckpoint(Object.assign(state(),{why}))}catch(e){console.warn(e)}};
 function draw(){const t=now(),e=S.elapsed(t);ptr.style.left=(DEF.pointerPos(e,G.cps)*100)+'%';tbar.style.width=Math.max(0,100-e/G.windowMs*100)+'%'}
 function frame(){if(S.result)return;if(!S.paused)draw();raf=root.requestAnimationFrame(frame)}
 raf=root.requestAnimationFrame(frame);
 iv=setInterval(()=>{if(S.tick(now()))finish()},50);
 cp=setInterval(()=>{if(!S.paused&&!S.result)checkpoint('tick')},opt.checkpointMs||250);
 /* 일시정지: 화면 숨김(visibilitychange)만 앱 전환으로 본다 (포커스 이동 blur 는 아님). 멈추면 게이지를 가리고 입력을 막는다 */
 function pauseG(why){if(closed||S.result||!S.pause(now()))return false;box.classList.add('paused');veil.hidden=false;goBtn.hidden=!gate;draw();checkpoint(why||'hidden');return true}
 function resumeG(){if(closed||gate||document.hidden||!S.paused)return false;S.resume(now());box.classList.remove('paused');veil.hidden=true;goBtn.hidden=true;draw();checkpoint('resume');return true}
 const vis=()=>{if(document.hidden)pauseG('hidden');else resumeG()};document.addEventListener('visibilitychange',vis);
 goBtn.addEventListener('click',e=>{e.stopPropagation();gate=false;resumeG()});
 if(gate)pauseG('restore');else if(document.hidden)pauseG('hidden');
 checkpoint('start');
 // 입력: 이벤트 시각 기준 (e.timeStamp 는 performance.now 와 같은 기준). 멈춘 동안 입력 무시
 const press=e=>{if(S.result||S.paused)return;const t=e&&e.timeStamp>0&&Math.abs(e.timeStamp-now())<1000?e.timeStamp:now();S.press(t);finish()};
 const key=e=>{if(e.key===' '||e.key==='Enter'){if(S.paused&&e.target!==goBtn){e.preventDefault();return}if(e.target===goBtn)return;e.preventDefault();press(e)}};
 btn.addEventListener('pointerdown',e=>{e.preventDefault();press(e)});btn.addEventListener('click',e=>{if(!S.result)press(e)});
 gauge.addEventListener('pointerdown',press);document.addEventListener('keydown',key);
 S.onTest=()=>finish();
 if(root.__R2TEST)root.__r2defui={pause:pauseG,resume:resumeG,state,get gate(){return gate},go:()=>goBtn.click()};
 const stop=()=>{closed=true;root.cancelAnimationFrame(raf);clearInterval(iv);clearInterval(cp);document.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',vis)};
 // Phase 27.5-6: 게이지 도중 화면을 떠나면 애니메이션·타이머·키 입력을 정리하고 결과를 돌려주지 않는다 (stale callback 방지)
 let left=false;if(root.BP&&root.BP.onLeave)root.BP.onLeave(()=>{if(left)return;if(!closed)checkpoint('leave');left=true;stop();box.remove();resolve({tier:null,cancelled:true})});   // 테스트에서 S.press(t)로 직접 입력한 뒤 화면을 닫을 때
 function finish(){if(closed||!S.result)return;checkpoint('result');stop();btn.disabled=true;veil.hidden=true;
  if(S.pos!=null)ptr.style.left=(S.pos*100)+'%';
  const r=document.createElement('div');r.className='r2-defres t-'+S.result;r.innerHTML=`<b class="jua">${S.timeout?'시간 초과! ':''}${DEF.tierName(S.result)}</b><small>받는 피해 ${Math.round(DEF.ratio(S.result)*100)}%</small>`;
  box.querySelector('.r2-defbox').appendChild(r);
  // 결과는 화면 연출을 기다리지 않고 바로 알린다 (opt.onResult: 전투가 결과를 즉시 저장) — 그 뒤 연출이 끝나면 resolve
  if(opt.onResult)try{opt.onResult({tier:S.result,timeout:!!S.timeout,pos:S.pos})}catch(e){console.warn(e)}
  setTimeout(()=>{if(left)return;box.remove();resolve({tier:S.result,timeout:!!S.timeout,pos:S.pos,presses:S.presses})},opt.fast?80:650)}
})}
BP2.DEFUI={play};
})(window);
