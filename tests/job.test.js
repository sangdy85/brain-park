// 전직 1~5차 검사
// - 직업별 전직 이름(표와 같음), 조건(레벨 + 깬 단계) 전에는 전직 불가
// - 전직 화면 버튼 → 연출 → 단계·능력치·보상 반영, 저장 후 새로고침해도 유지
// - 보상은 단계마다 한 번만 (예전 저장의 1차 전직 보상은 전직 화면에서 한 번 받기)
// - 전직해도 공격 숫자(스킬 버튼)와 장착 장비는 그대로, 직업을 바꿔도 전직 단계 유지
const {chromium}=require('playwright');const {serve,newApp,check,done}=require('./_util');
const JOBS={sword:['초보 검사','기사','성기사','드래곤 나이트','제국의 수호자','전설의 검성'],mage:['견습 마법사','원소술사','대마법사','아크메이지','천체 마법사','마법의 지배자'],
 tao:['수련 도사','영술사','현자','신선','천신 도사','신의 사도'],archer:['초보 궁수','레인저','명궁','윈드워커','천궁','신궁']};
// 예전 저장: 1차 전직까지 했지만 jobRw(보상 기록)가 없음
const SAVE=JSON.stringify({name:'하늘',age:8,sound:false,day:null,run:null,carry:{},coins:100,learn:{v:1},
 rpg:{cls:'sword',job:1,lv:24,exp:0,hp:300,cleared:19,uid:4,inv:[{u:1,k:'weapon:sword:2'},{u:2,k:'armor:2'},{u:3,k:'shield:1'}],eq:{weapon:1,armor:2,shield:3},opt:{gfx:'high',shake:false,calc:false}}});
(async()=>{const port=8795,srv=await serve(port);const b=await chromium.launch();
try{const {p,errs}=await newApp(b,port,{save:SAVE});
 const names=await p.evaluate(()=>Object.fromEntries(Object.entries(__bpT.CLASSES).map(([k,c])=>[k,c.jobs])));check(JSON.stringify(names)===JSON.stringify(JOBS),'전직 이름 '+JSON.stringify(names));
 const req=await p.evaluate(()=>__bpT.JOB_REQ.slice(1).map(q=>q.lv));check(JSON.stringify(req)==='[10,25,50,75,100]','전직 레벨 '+req);
 // 1차 보상 한 번만
 await p.evaluate(()=>__bpT.go(__bpT.jobScreen));await p.waitForTimeout(300);
 check(await p.$$eval('[data-claim]',x=>x.length)===1,'예전 1차 전직 보상 받기 버튼');
 const c0=await p.evaluate(()=>BP.S.coins);await p.click('[data-claim="1"]');await p.waitForTimeout(200);
 const c1=await p.evaluate(()=>BP.S.coins);check(c1-c0===100,'1차 보상 코인 '+(c1-c0));
 const again=await p.evaluate(()=>{const g=__bpT.giveJobReward(1);return g.length});check(again===0&&await p.evaluate(()=>BP.S.coins)===c1,'보상 중복');
 // 조건 전: 레벨 24, 19단계 → 2차 불가
 check(await p.evaluate(()=>!__bpT.jobState().ok&&!document.querySelector('#dojob')),'조건 전 전직 불가');
 check(await p.evaluate(()=>__bpT.doJob()===false&&BP.S.rpg.job===1),'조건 전 doJob 거부');
 // 레벨만 채움 → 아직 불가 (20단계 필요)
 await p.evaluate(()=>{__bpT.giveExp(5000)});check(await p.evaluate(()=>BP.S.rpg.lv>=25&&!__bpT.jobState().ok&&!__bpT.jobState().stOk),'단계 조건');
 await p.evaluate(()=>{BP.S.rpg.cleared=20;__bpT.go(__bpT.jobScreen)});await p.waitForTimeout(300);
 const before=await p.evaluate(()=>{const {go,battle,pstats}=__bpT;const ps=pstats();go(()=>battle(25));const v=[...document.querySelectorAll('.sk')].map(x=>x.dataset.v+(x.classList.contains('lock')?'L':'')).join(',');go(__bpT.jobScreen);return {ps,v,eq:JSON.stringify(BP.S.rpg.eq)}});
 check(await p.$('#dojob'),'전직 버튼');await p.click('#dojob');await p.waitForTimeout(2600);
 await p.screenshot({path:'/tmp/job_ceremony.png'});
 check(await p.evaluate(()=>!!document.querySelector('.modal .jobfx')&&/기사 → 성기사/.test(document.querySelector('.modal').innerText)),'전직 연출');
 await p.click('.modal [data-m="ok"]');await p.waitForTimeout(300);
 const after=await p.evaluate(()=>{const {go,battle,pstats}=__bpT;const ps=pstats();go(()=>battle(25));const v=[...document.querySelectorAll('.sk')].map(x=>x.dataset.v+(x.classList.contains('lock')?'L':'')).join(',');go(__bpT.jobScreen);return {ps,v,job:BP.S.rpg.job,eq:JSON.stringify(BP.S.rpg.eq),rw:BP.S.rpg.jobRw,inv:BP.S.rpg.inv.map(i=>i.k)}});
 check(after.job===2,'2차 전직 '+after.job);
 check(after.ps.maxHp-before.ps.maxHp===35&&after.ps.def-before.ps.def===2&&after.ps.eva-before.ps.eva===2,'능력치 증가 '+JSON.stringify([before.ps,after.ps]));
 check(after.v===before.v,'공격 숫자 그대로 '+after.v);check(after.eq===before.eq,'장착 장비 그대로');
 check(after.inv.includes('weapon:sword:3')&&after.rw[2],'2차 보상 '+after.inv);
 await p.screenshot({path:'/tmp/job_screen.png',fullPage:true});
 // 새로고침 후 유지
 await p.reload();check(await p.evaluate(()=>BP.S.rpg.job===2&&!!BP.S.rpg.jobRw[2]&&__bpT.giveJobReward(2).length===0),'새로고침 후 유지·중복 없음');
 // 직업 바꿔도 전직 단계 유지 (이름은 그 직업의 2차)
 await p.evaluate(()=>{BP.S.rpg.cls='archer';__bpT.go(__bpT.charScreen)});check(await p.evaluate(()=>BP.S.rpg.job===2&&/명궁/.test(document.querySelector('.panel h3').innerText+document.body.innerText)),'직업 바꿔도 단계 유지');
 // 5차까지: 레벨·단계를 채워 차례로
 await p.evaluate(()=>{BP.S.rpg.cleared=100;__bpT.giveExp(200000)});
 const tiers=await p.evaluate(()=>{const o=[];let r;while(r=__bpT.doJob())o.push(r.to);return {o,job:BP.S.rpg.job,st:__bpT.jobState()}});
 check(JSON.stringify(tiers.o)==='[3,4,5]'&&tiers.job===5&&tiers.st.max,'5차까지 '+JSON.stringify(tiers));
 await p.evaluate(()=>__bpT.go(__bpT.jobScreen));await p.waitForTimeout(400);
 check(await p.evaluate(()=>document.querySelectorAll('.jcard.done').length===6),'전직 카드 6개 완료');
 // 모바일 화면
 await p.setViewportSize({width:390,height:844});await p.evaluate(()=>__bpT.go(__bpT.jobScreen));await p.waitForTimeout(400);
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);check(ov,'모바일 가로 넘침');
 await p.screenshot({path:'/tmp/job_mobile.png',fullPage:true});
 check(errs.length===0,'콘솔 오류: '+errs.slice(0,3).join(' | '));
}finally{await b.close();srv.kill()}done('job')})();
