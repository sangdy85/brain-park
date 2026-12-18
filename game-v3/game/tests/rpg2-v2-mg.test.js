// 통합 개선 v2.0 PHASE 11 미니게임 검사 (Chromium, lab/rpg2-lab.html#labtest&v2): 새 표시 이름 · 첫 실행 자세한 설명(시작 전 시간 정지) ·
// 기회를 잃으면 대기 → '다시 도전하기'를 눌러야 재도전(대기 중 시간 정지·자동 시작 없음·연속 누름 1번만) · 마지막 실패 '확인' 뒤 닫힘 ·
// 도움말 = 일시정지(문제 가림, 남은 시간 그대로) · 두 번째 실행은 짧은 안내 · 대기 상태 저장·복구 · 기존 화면(v2 아님)은 그대로
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');
const PORT=+process.env.PORT||8899;const URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs&v2`;
const launch=(p,id,age,tier,fr,extra)=>p.evaluate(([id,age,tier,fr,extra])=>{const M=BP2.MG2;const cf=M.config(id,age,tier);const problem=M.makeProblem(id,cf,{});const rules=M.rulesOf(id,cf,problem);
 window.__res=null;window.__marked=0;BP2.MG2UI.play(document.body,Object.assign({id,cfg:cf,problem,rules,firstRun:fr?{seen:false,mark:()=>{window.__marked++}}:{seen:true}},extra||{})).then(r=>{window.__res=r});return true},[id,age,tier,fr,extra||null]);
const S=(p,f)=>p.evaluate(f);
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{
 const ctx=await br.newContext({viewport:{width:1100,height:820},serviceWorkers:'block'});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);
 check(await S(p,()=>BP2.MG2_NAMES_V2===true&&BP2.MG2_MANUAL_RETRY===true),'v2 시험 화면: 새 이름·수동 재도전 켜짐');
 const names=await S(p,()=>BP2.MG2.ids().map(id=>BP2.MG2.nameOf(id)));
 check(names.length===15&&names[0]==='규칙 찾기'&&names[7]==='글자 색깔 맞히기'&&names[14]==='도형 퍼즐 맞추기','15종 새 표시 이름 '+names.join(','));
 check(await S(p,()=>BP2.MG2.get('mg2:stroop').n==='스트룹 테스트'&&BP2.MG2.get('mg2:stroop').id==='mg2:stroop'),'내부 ID·원래 이름 데이터는 그대로');
 // 1) 첫 실행 설명 (순간기억, 8세 강화: 기회 2)
 await launch(p,'mg2:instantmemory',8,'power',true);await p.waitForSelector('.m2 .m2-first');
 const t1=await p.textContent('.m2');check(/숫자 위치 기억하기/.test(t1)&&/목적/.test(t1)&&/조작/.test(t1)&&/성공/.test(t1)&&/실패/.test(t1)&&/기회/.test(t1)&&/시간/.test(t1)&&/8세/.test(t1)&&/강화/.test(t1),'첫 실행: 목적·조작·성공·실패·기회·시간·연령/난이도 설명');
 await p.waitForTimeout(1200);check(await S(p,()=>__m2.S.phase==='intro'&&__m2.S.t0==null&&window.__marked===0),'설명 중에는 시작 안 함 (시간 안 흐름)');
 await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:20000});check(await S(p,()=>window.__marked===1),'시작을 누르면 설명 확인 기록');
 let lay=await S(p,()=>__m2.view.layout);await p.click(`.im-cell.num[data-c="${lay[1]}"]`);
 await p.waitForFunction(()=>__m2.S.phase==='wait',null,{timeout:5000});
 check(await p.isVisible('.m2-wait')&&/남은 기회/.test(await p.textContent('.m2-wait')),'첫 실패 → 안내·남은 기회 표시');
 await p.waitForTimeout(2000);check(await S(p,()=>__m2.S.phase==='wait'&&__m2.S.retry===0&&__m2.S.lives===1),'2초가 지나도 다음 시도 자동 시작 없음');
 // 대기 상태 저장 → 복구 (세션 값)
 const rs=await S(p,()=>{const z=__m2.S.snapshot();const S2=BP2.MG2.createSession('mg2:instantmemory',__m2.S.cfg,{rules:__m2.S.rules,manualRetry:true,restore:z});return {ph:S2.phase,next:S2.waitNext,lives:S2.lives,go:S2.retryGo(),ph2:S2.phase,again:S2.retryGo()}});
 check(rs.ph==='wait'&&rs.next==='mem'&&rs.lives===1&&rs.go===true&&rs.ph2==='memorize'&&rs.again===false,'대기 상태 저장·복구 → 다시 도전 1번만 '+JSON.stringify(rs));
 await p.evaluate(()=>{const b=document.querySelector('.m2-retry');b.click();b.click();b.click()});
 await p.waitForFunction(()=>__m2.S.phase==='memorize'||__m2.S.phase==='play');check(await S(p,()=>__m2.S.retry===1&&__m2.S.lives===1),'다시 도전하기 연속 누름 → 재도전 1번 (기회 중복 차감 없음)');
 check(await S(p,()=>__m2.S.events.some(e=>e.t==='memorize'&&e.retry===1)),'재도전은 다시 외우기(준비) 단계부터');
 await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:20000});lay=await S(p,()=>__m2.view.layout);await p.click(`.im-cell.num[data-c="${lay[1]}"]`);
 await p.waitForFunction(()=>__m2.S.result==='fail');await p.waitForSelector('.m2-final:not([hidden])',{timeout:5000});
 await p.waitForTimeout(1500);check(await S(p,()=>window.__res===null&&!!document.querySelector('.m2')),'마지막 실패: 확인 전에는 전투로 안 돌아감');
 await p.click('.m2-ok');await p.waitForFunction(()=>window.__res!==null);check(await S(p,()=>window.__res.result==='fail'&&!document.querySelector('.m2')),'확인 → 결과(fail) 전달·닫힘');
 // 2) 두 번째 실행: 짧은 안내만
 await launch(p,'mg2:instantmemory',8,'power',false);await p.waitForSelector('.m2 .m2-start');check(!(await p.$('.m2 .m2-first')),'두 번째 실행부터 자세한 설명 자동 표시 없음');
 await p.evaluate(()=>__m2.S.giveUp());await p.waitForSelector('.m2-final:not([hidden])');await p.click('.m2-ok');await p.waitForFunction(()=>window.__res!==null);
 // 3) 도움말 = 일시정지 (애너그램 10세 보조: 제한 시간 있음)
 await launch(p,'mg2:anagram',10,'sub',false);await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'&&__m2.S.deadline!=null,null,{timeout:20000});
 await p.click('.m2-hbtn[data-a="help"]');const l1=await S(p,()=>__m2.S.left());await p.waitForTimeout(2000);const l2=await S(p,()=>__m2.S.left());
 check(await S(p,()=>__m2.S.paused&&document.querySelector('.m2').classList.contains('paused')&&getComputedStyle(document.querySelector('.m2-area')).visibility==='hidden'),'도움말 중: 일시정지·문제 가림');
 check(Math.abs(l1-l2)<50,'도움말 2초 동안 남은 시간 그대로 ('+l1+'→'+l2+')');
 await p.click('.m2-help [data-a="help"]');await p.waitForTimeout(600);const l3=await S(p,()=>__m2.S.left());check(await S(p,()=>!__m2.S.paused)&&l3<l2,'도움말 닫으면 다시 흐름');
 // 애너그램 오답 → 대기 → 다시 도전 → 같은 낱말 다시 (입력 가능)
 const ok=await S(p,()=>{const w=__m2.view&&__m2.view.word;return !!w});
 await p.evaluate(()=>{const S=__m2.S;S.answerWrong();});await p.waitForFunction(()=>__m2.S.phase==='wait');const lw=await S(p,()=>__m2.S.left());
 await p.waitForTimeout(1200);check(await S(p,()=>__m2.S.phase==='wait'&&__m2.S.deadline==null),'애너그램 기회 잃음 → 대기 중 시간 정지');
 await p.click('.m2-retry');await p.waitForFunction(()=>__m2.S.phase==='play');const lr=await S(p,()=>__m2.S.left());check(lr>2000,'다시 도전: 남은 시간 이어서 ('+lr+'ms)');
 await p.evaluate(()=>__m2.S.giveUp());await p.waitForSelector('.m2-final:not([hidden])');await p.click('.m2-ok');await p.waitForFunction(()=>window.__res!==null);
 // 4) v2 가 아닌 시험 화면(#labtest): 기존 동작 그대로
 const p2=await ctx.newPage();p2.on('pageerror',e=>errs.push(e.message));await p2.goto(`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`);await p2.waitForFunction(()=>window.__labReady===true);
 check(await S(p2,()=>!BP2.MG2_MANUAL_RETRY&&!BP2.MG2_NAMES_V2&&BP2.MG2.nameOf('mg2:stroop')==='스트룹 테스트'&&!document.getElementById('s-quest')),'기존 시험 화면: 기존 이름·즉시 재도전·이야기 칸 없음');
 check(errs.length===0,'화면 오류 없음 '+errs.slice(0,3).join(' | '));
}catch(e){console.log(e);check(false,'예외 '+e.message)}
finally{await br.close();srv.kill();done('rpg2-v2-mg')}})();
