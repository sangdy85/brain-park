// 6차 QA: 핑퐁(시험 후보 규칙 moveHit)을 모바일 터치로 실제 플레이 — Chromium 모바일 에뮬레이션(hasTouch), CDP 터치 이벤트로 손가락 끌기.
// 확인: 터치 끌기로 패들이 움직임 / 움직여 받은 뒤에만 득점 / 손가락 뗀 뒤 패들이 혼자 따라가지 않음 / 경기 중 새로고침 → 같은 경기 이어 하기 / 앱 전환(blur) 때 끌기 해제.
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');
const PORT=+process.env.PORT||8895,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));const cdp=await ctx.newCDPSession(p);
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.click('button[data-c="sword"]');
 await p.waitForSelector('#bstart');await p.click('#bstart');await p.waitForSelector('[data-use]:not([disabled])');
 await p.evaluate(()=>{window.__labMgPool=['mg2:pong']});await p.click('[data-use]:not([disabled])');await p.waitForSelector('.m2 .m2-start');
 check(await p.evaluate(()=>__m2.problem&&__m2.problem.q&&__m2.problem.q.pongRule==='moveHit'),'시험 화면 핑퐁 = 움직여 받기 규칙');
 await p.tap('.m2-start');await p.waitForFunction(()=>__m2.view&&__m2.view.state().phase==='play',null,{timeout:10000});
 // 게임판 x → 화면 좌표
 const scr=gx=>p.evaluate(gx=>{const svg=document.querySelector('.m2 svg');const ctm=svg.getScreenCTM();const pt=svg.createSVGPoint();pt.x=gx;pt.y=0;const a=pt.matrixTransform(ctm);const r=svg.getBoundingClientRect();return {x:a.x,y:r.top+r.height*0.85}},gx);
 const touch=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:pt.x,y:pt.y,id:1}]});
 // 1. 손가락으로 끌기 → 패들 이동
 const s0=await p.evaluate(()=>__m2.view.state());let pt=await scr(s0.pad);await touch('touchStart',pt);
 const tgt=await scr(Math.max(20,s0.pad-60));await touch('touchMove',tgt);await sleep(250);const s1=await p.evaluate(()=>__m2.view.state());
 check(Math.abs(s1.target-s1.pad)<40&&s1.target<s0.pad-30,`터치 끌기로 패들 목표·위치 이동 (${s0.pad} → 목표 ${s1.target}, 패들 ${s1.pad})`);
 // 2. 손가락 뗀 뒤: 목표 고정 (혼자 따라가지 않음)
 await touch('touchEnd',tgt);{const a=await p.evaluate(()=>__m2.view.state().target);await sleep(400);const b=await p.evaluate(()=>__m2.view.state().target);check(a===b,`손가락 뗀 뒤 패들 목표 그대로 (${a} → ${b})`)}
 // 3. 누른 채 앱 전환(blur) → 끌기 해제
 {const q=await scr(300);await touch('touchStart',q);check((await p.evaluate(()=>__m2.view.held.drag))===true,'누르는 동안 끌기 상태');
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));check((await p.evaluate(()=>__m2.view.held.drag))===false,'앱 전환(blur) 때 끌기 해제');await touch('touchEnd',q)}
 // 4. 경기 중 새로고침 → 같은 경기 이어 하기
 const g0=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.waitForSelector('.m2',{timeout:15000});
 const g1=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});
 check(g0==='mg2:pong'&&g1==='mg2:pong','새로고침 뒤 같은 핑퐁 경기로 이어 하기');
 check(await p.evaluate(()=>!!document.querySelector('.m2 .m2-resume:not([hidden])')&&__m2.view.state().paused),'복구된 경기는 멈춘 채 [이어서 하기] 버튼 대기');await p.tap('.m2 .m2-resume');await sleep(200);check((await p.evaluate(()=>__m2.view.state().paused))===false,'터치로 이어서 하기 → 경기 재개');await p.waitForFunction(()=>__m2.view&&['play','ready'].includes(__m2.view.state().phase),null,{timeout:10000});
 // 5. 공이 내 쪽(아래, vy<0)으로 올 때 떨어질 곳을 계산해 손가락으로 끌어 받기 (최대 25초, 경기가 끝나면 멈춤)
 const PY=60+9+10,W=600,R=10;const land=s=>{const B=s.ball;if(B.vy>=0)return null;const ty=(B.y-PY)/(-B.vy);let x=B.x+B.vx*ty;const span=W-2*R;let d=((x-R)%(2*span)+2*span)%(2*span);return R+(d<=span?d:2*span-d)};
 let s=await p.evaluate(()=>__m2.view.state());pt=await scr(s.pad);await touch('touchStart',pt);const t0=Date.now();let last=s,moved=0;
 while(Date.now()-t0<25000){s=await p.evaluate(()=>window.__m2&&__m2.view?__m2.view.state():null);if(!s)break;last=s;const x=land(s);const q=await scr(x==null?W/2:x);await touch('touchMove',q);moved++;if(s.over||s.hits>=2)break;await sleep(30)}
 await touch('touchEnd',pt);await sleep(1200);
 const act=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;const m=JSON.stringify(r||{}).match(/"actHit":(\d+)/g);return m?Math.max(...m.map(x=>+x.split(':')[1])):null});
 check(last.hits>0&&(act>0||last.me>0),`손가락으로 패들을 움직여 공을 받음 → 득점 자격(움직여 받기 기록, 또는 실제 득점 — 규칙상 움직여 받기 없으면 무효) (받기 ${last.hits}, 움직여 받기 ${act}, 점수 ${last.me}:${last.ai}, 이동 ${moved}번)`);
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' | '));
}catch(e){check(false,'예외: '+e.message)}finally{await br.close();srv.kill()}
done('핑퐁 터치 실제 플레이')})();
