// 브라우저 미니게임 검사 실패 진단 (Phase 27.5-3, 27.5-4: 물리 상태·프레임 시간 추가): 실패하면 다음을 DIAG 폴더에 남긴다.
//  게임 ID·나이·등급, 문제 난수 씨앗·서명, 세션 진행 상태(단계·남은 시간·이벤트), 실제 입력 이벤트와 시각, 화면 기록(vlog),
//  브라우저 콘솔 오류, 스크린샷, Playwright trace. 재시도로 실패를 숨기지 않는다 (진단만 남기고 실패는 그대로).
const fs=require('fs'),path=require('path');
const DIAG=process.env.DIAG||'';
// 입력 기록: 문서 캡처 단계에서 포인터·터치·키 이벤트를 시각과 함께 남긴다 (페이지마다 한 번)
const INPUT_LOG=()=>{if(window.__inlog)return;window.__inlog=[];const t0=performance.now();
 ['pointerdown','pointerup','pointercancel','touchstart','touchend','touchcancel','keydown','click'].forEach(k=>document.addEventListener(k,e=>{const l=window.__inlog;
  l.push({k,t:Math.round(performance.now()-t0),x:e.clientX!=null?Math.round(e.clientX):undefined,y:e.clientY!=null?Math.round(e.clientY):undefined,key:e.key,
   tg:e.target&&(e.target.className&&e.target.className.baseVal!==undefined?e.target.tagName:(e.target.className||e.target.tagName))});if(l.length>400)l.shift()},true))};
async function attach(ctx,page,errs){if(DIAG)try{await ctx.tracing.start({screenshots:true,snapshots:true})}catch(e){}
 await page.addInitScript(INPUT_LOG);try{await page.evaluate(INPUT_LOG)}catch(e){}return {ctx,page,errs}}
async function state(page){return page.evaluate(()=>{const m=window.__m2,S=m&&m.S;return {
 game:S&&S.id,age:S&&S.cfg&&S.cfg.age,tier:S&&S.cfg&&S.cfg.tier,seed:window.__r2mg2seed,sig:m&&m.problem&&m.problem.sig,
 phase:S&&S.phase,stage:S&&S.stage,round:S&&S.round,lives:S&&S.lives,attempts:S&&S.attempts,left:S&&S.left(),result:S&&S.result,
 events:S&&S.events.slice(-40),vlog:m&&m.vlog&&m.vlog.slice(-60),inputs:(window.__inlog||[]).slice(-80),battle:window.__r2battle&&window.__r2battle.B.phase,mgErr:window.__r2mg2err||null,
 // 물리 게임 (Phase 27.5-4): 물리 상태·프레임 시간(최근 120)·충돌 기록(vlog 의 land/fire)
 phys:m&&m.view&&typeof m.view.state==='function'?m.view.state():null,frames:m&&m.view&&m.view.frames?m.view.frames.slice(-120):null}}).catch(e=>({evalError:e.message}))}
// 실패 기록 남기기 (name: 파일 이름 앞부분)
async function dump(name,a,extra){if(!DIAG||!a)return null;fs.mkdirSync(DIAG,{recursive:true});const base=path.join(DIAG,name.replace(/[^\w.-]+/g,'_'));
 const st=await state(a.page);const out=Object.assign({when:new Date().toISOString(),console:(a.errs||[]).slice(-20)},extra||{},{state:st});
 fs.writeFileSync(base+'.json',JSON.stringify(out,null,1));try{await a.page.screenshot({path:base+'.png'})}catch(e){}
 try{await a.ctx.tracing.stop({path:base+'-trace.zip'});a.traced=true}catch(e){}return base}
async function close(a){if(a&&!a.traced)try{await a.ctx.tracing.stop()}catch(e){}}
module.exports={DIAG,attach,dump,close,state};
