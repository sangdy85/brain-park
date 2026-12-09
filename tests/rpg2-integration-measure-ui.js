// Phase 27.5-6 측정 (CI 단계 아님, 보고서용): 실제 화면 연출 시간 (테스트 빠르게 모드 끔, __r2slow=true)
// 미니게임은 시작 즉시 결과를 정하고(풀이 시간 0), 스킬 누름 → 다음 스킬을 누를 수 있을 때까지의 연출 시간만 잰다. 방어 게이지는 열리자마자 누른다.
// 자동 측정이며 어린이 실제 시간이 아니다.
const {chromium}=require('playwright');const U=require('./_util');
const PORT=+process.env.PORT||8807;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const srv=await U.serve(PORT);const b=await chromium.launch();const out={};
try{const p=await (await b.newContext({viewport:{width:900,height:1000},serviceWorkers:'block'})).newPage();
 await p.goto(`http://127.0.0.1:${PORT}/index.html#bptest&rpg2test`);await p.evaluate(()=>localStorage.clear());await p.reload();
 await p.fill('#nm','측정');await p.click('.age[data-a="8"]');await p.click('#start');await p.waitForSelector('.lhub');
 await p.evaluate(()=>{window.__r2mg2full=true;window.__r2slow=true;window.__r2auto=true;const ST=BP2.STORE,D=BP2.DATA;const d=ST.load(localStorage);ST.chooseClass(d,'mage',BP2.RULES.cfg());ST.setSkills(d,D.CAT_ORDER.map(c=>D.SKILLS.find(s=>s.cls==='mage'&&s.cat===c).id),BP2.RULES.cfg());ST.save(localStorage,d)});
 const enter=[],turn=[],turnDef=[],end=[];
 for(let i=0;i<6;i++){const t0=Date.now();await p.evaluate(()=>BP2.UI.battle(['goblinKing','golem'],'m'+Date.now(),res=>{window.__r2end=res}));await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});enter.push(Date.now()-t0);
  for(let k=0;k<3;k++){await p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;B.player.mp=B.player.maxMp;__r2battle.refresh()});
   const t1=Date.now();await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2')&&['memorize','play'].includes(__m2.S.phase));
   await p.evaluate(()=>{const S=__m2.S;if(S.phase==='memorize')S.toPlay();S.succeed('m')});let def=false;
   while(true){const st=await p.evaluate(()=>{const D=window.__r2def;if(document.querySelector('.r2-def')&&D&&!D.result){D.press(D.t0+D.windowMs*0.5);D.onTest();return 'def'}return document.querySelector('button.r2-use:not([disabled])')&&__r2battle.B.phase==='player'?'ready':__r2battle.B.phase});
    if(st==='def')def=true;if(st==='ready'||st==='win'||st==='lose')break;await sleep(20)}
   (def?turnDef:turn).push(Date.now()-t1)}
  await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>m.hp=1);__r2battle.refresh()});const t2=Date.now();await p.click('button.r2-use[data-s="mage_meteor"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));
  await p.evaluate(()=>{const S=__m2.S;if(S.phase==='memorize')S.toPlay();S.succeed('m')});await p.waitForFunction(()=>window.__r2end==='win',null,{timeout:30000});end.push(Date.now()-t2);await p.evaluate(()=>{window.__r2end=undefined;BPX.go(BP2.UI.kingdom)})}
 const avg=a=>Math.round(a.reduce((s,x)=>s+x,0)/(a.length||1));
 Object.assign(out,{note:'연출 시간(ms). 미니게임 풀이 시간 제외. 자동 측정',battleEnter:avg(enter),turnWithDefense:avg(turnDef),turnNoDefense:avg(turn),killToEnd:avg(end),n:{enter:enter.length,turnDef:turnDef.length,turn:turn.length}});
}catch(e){out.error=e.message}finally{await b.close();srv.kill();console.log(JSON.stringify(out))}})();
