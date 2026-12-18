// 10차 6~10세 UX: 모험 화면 '다음 목표'(챕터·전투 수·추천 레벨), 진 뒤 이유(몬스터 남은 체력·추천 레벨), 왕국 가진 골드·건설 못 하는 이유,
//   상점 물약 문구가 고른 한도(potCap)대로 나오는지. 자료는 합성(tests/fixtures/ep1-synthetic.json + 합성 편성 CSV).
// 시험 설정(기록): 진 화면을 보려고 CH1 완료 기록과 HP 1 을 저장에 직접 넣는다 (강제 지급 아님, 표시 검사용). 방어는 누르지 않아 시간 초과 = 실패.
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const path=require('path');
const PORT=+process.env.PORT||8897,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2'),null,{timeout:60000});
const tx=(p,fn)=>p.evaluate(src=>window.__lab.L.SAVE.tx('t-setup',new Function('d',src)),fn);
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);
 await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');await p.click('[data-c="mage"]');await p.waitForSelector('#tabs button[data-t]');
 await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');
 const g1=await p.$eval('#adv .goal',e=>e.textContent).catch(()=>'');
 check(/다음 목표/.test(g1)&&/CH1/.test(g1)&&/전투 2번/.test(g1)&&/추천 Lv\d+~\d+/.test(g1)&&/지금 Lv1/.test(g1),'모험: 다음 목표 = CH1 · 전투 2번 · 추천 레벨 · 지금 레벨 → '+g1.trim());
 // CH1 완료 기록 → 다음 목표 CH3
 await tx(p,"d.labCh={cur:null,done:{1:{at:1}},fails:{},boss:{},log:[],rewards:{}};return {ok:true}");await p.click('#tabs button[data-t="kingdom"]');await p.click('#tabs button[data-t="adv"]');
 const g3=await p.$eval('#adv .goal',e=>e.textContent).catch(()=>'');check(/CH3/.test(g3)&&/전투 3번/.test(g3),'완료 뒤 다음 목표가 CH3 로 바뀜 → '+g3.trim());
 // 낮은 레벨로 CH3 도전 → 짐 → 이유 표시
 await tx(p,"d.hp=1;return {ok:true}");await p.click('#tabs button[data-t="kingdom"]');await p.click('#tabs button[data-t="adv"]');
 await p.click('#adv [data-ch="3"]');await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on'));await idle(p);
 await p.evaluate(()=>{window.__labMgPool=['mg2:stroop']});await p.waitForSelector('[data-use]:not([disabled])',{timeout:20000});await p.click('[data-use]:not([disabled])');
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>window.__m2&&(__m2.S.phase==='play'||__m2.S.phase==='done'));await p.evaluate(()=>__m2.S.phase!=='done'&&__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
 for(let i=0;i<4;i++){const has=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!has)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.g.windowMs+1);S.onTest&&S.onTest()})}
 await idle(p);await p.waitForSelector('#battle .result',{timeout:20000});
 const res=await p.evaluate(()=>({end:window.__lab.LAB.read(window.__lab.L).labBattle.end,why:[...document.querySelectorAll('#battle ul.why li')].map(x=>x.textContent)}));
 check(res.end==='lose'&&res.why.some(x=>/몬스터 체력이 \d+% 남았어요/.test(x))&&res.why.some(x=>/추천 레벨보다 낮아요 \(지금 Lv1, 추천 Lv\d+~\d+\)/.test(x)),'진 뒤 이유: 몬스터 남은 체력·추천 레벨 '+JSON.stringify(res));
 // 왕국: 가진 골드·못 짓는 이유
 await tx(p,"d.gold=50;d.kingdom=d.kingdom||{v:1,b:{},log:[],req:[]};d.kingdom.b={hall:1,inn:1};return {ok:true}");await p.click('#bclose').catch(()=>{});await idle(p);await p.click('#tabs button[data-t="kingdom"]');
 const kd=await p.evaluate(()=>({gold:(document.querySelector('#kingdom p b')||{}).textContent,why:[...document.querySelectorAll('#kingdom td .muted')].map(x=>x.textContent).filter(Boolean)}));
 check(kd.gold==='50'&&kd.why.some(x=>/골드 \d+ 더 필요/.test(x))&&kd.why.some(x=>/왕궁 레벨을 먼저/.test(x)),'왕국: 가진 골드 50, 못 짓는 이유(골드·왕궁) '+JSON.stringify(kd));
 // 시험 후보 설정: 추천 적용 → labOpts, 기본으로 → 지움 (전투 중이 아닐 때만)
 await p.click('.labopts summary');await p.click('#lo-rec');await idle(p);
 const o1=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).labOpts);const t1=await p.$eval('.labopts p',e=>e.textContent);
 check(o1&&o1.ch24==='C'&&o1.potCap===2&&o1.kdCost==='D2'&&/CH24 C안/.test(t1)&&/비용 D2안/.test(t1),'시험 후보 설정: 추천 적용 '+JSON.stringify(o1));
 const kdc=await p.evaluate(()=>[...document.querySelectorAll('#kingdom [data-k]')].map(b=>b.textContent));check(kdc.some(x=>/600 골드/.test(x)),'D2 비용이 왕국 화면에 반영 (여관 Lv2 300×2=600) '+JSON.stringify(kdc));
 await p.click('.labopts summary').catch(()=>{});if(!(await p.$('#lo-reset:visible')))await p.click('.labopts summary');await p.click('#lo-reset');await idle(p);
 const o2=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).labOpts);check(o2&&o2.ch24==null&&o2.potCap==null&&o2.kdCost==null,'기본으로: 후보 설정 지움 '+JSON.stringify(o2));
 // 상점 물약 문구: 한도 2 를 고르면 2 로 표시 (예전엔 늘 3)
 await tx(p,"d.labOpts=Object.assign({},d.labOpts||{},{potCap:2});return {ok:true}");await p.click('#tabs button[data-t="shop"]');
 const sh=await p.$eval('#shop',e=>e.textContent);check(/이긴 뒤, 다음 전투 전에만/.test(sh),'상점: 물약 시점 표시 (2026-12-15 물약 정책: 사냥당 횟수 대신 쉬는 시간마다 1개)');
 // 같은 화면 문구가 모바일 폭(390)에서 가로로 넘치지 않음
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);check(ov,'모바일 390 폭: 가로 넘침 없음');
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' | '));
}finally{await br.close();srv.kill&&srv.kill()}
done('10차 6~10세 UX');
})().catch(e=>{console.error(e);process.exit(1)});
