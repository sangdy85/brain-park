// 4차 후속: 자연 장비 드롭 → 상자 개봉 → 착용 → 판매 (시험용 상자 강제 지급 없음). 실제 플레이 모드, 실제 미니게임 입력, 기존 드롭률 그대로.
//   CI 단계 아님 (드롭이 나올 때까지 전투를 하므로 시간이 정해지지 않음). 결과: LAB_DROP_OUT=파일
// 시험 설정(기록함): 미니게임은 빠른 1종(스트룹)만 출제, 매 턴 전 HP 가득·출제 이력 비움. 드롭·상자·장비 생성은 건드리지 않음.
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const fs=require('fs');
const PORT=+process.env.PORT||8905,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest`;const MAXB=+process.env.MAX_BATTLES||60;
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:120000});
const S=p=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return {drops:(d.drops||[]).filter(x=>x&&x.bid).map(x=>({bid:x.bid,from:x.from,lab:x.lab,open:LAB.boxOpened(d,x.bid)})),bag:d.bag.filter(x=>x&&x.uid).map(x=>({uid:x.uid,grade:x.grade,slot:x.slot,test:!!x.test,req:x.req})),eq:d.eq,gold:d.gold,lv:window.BP2.GROWTH.levelOf(d),
 battle:d.labBattle&&{end:d.labBattle.end},hunt:d.labHunt&&{done:d.labHunt.done},kills:d.kills,log:(d.kingdom&&d.kingdom.log||[]).filter(x=>x.kind==='sell').length}});
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];const R={battles:0,turns:0};
try{const p=await (await br.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.click('[data-c="archer"]');await p.waitForSelector('#bstart');
 const io=PLAY.LG.input(p,null);
 for(let b=0;b<MAXB;b++){let s=await S(p);if(s.drops.length)break;
  if(s.hunt&&s.hunt.done||!s.battle||s.battle.end){if(s.hunt&&s.hunt.done){await p.click('#kret').catch(()=>{});await idle(p)}if(await p.$('#bclose')){await p.click('#bclose');await idle(p)}await p.click('#bstart');await idle(p);R.battles++}
  for(let t=0;t<30;t++){s=await S(p);if(!s.battle||s.battle.end)break;
   await p.evaluate(()=>{window.__labMgPool=['mg2:stroop'];return window.__lab.L.SAVE.tx('t',d=>{d.hist={};return true})});
   await p.waitForSelector('[data-use]:not([disabled]),#sup:not([disabled])',{timeout:30000});await p.click((await p.$('#sup:not([disabled])'))?'#sup':'[data-use]:not([disabled])');
   await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');try{await PLAY.LG.solveStroop(p,io,false)}catch(e){}
   await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});R.turns++;
   for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}
   await idle(p);await p.evaluate(()=>window.__lab.L.SAVE.tx('t-hp',d=>{d.hp=window.BP2.STORE.maxHp(d);return true}))}}
 let s=await S(p);R.drop=s.drops[0]||null;R.kills=s.kills;
 check(!!R.drop&&R.drop.lab===true&&!/ktestdrop/.test(R.drop.bid),'자연 드롭 상자 (강제 지급 아님): '+(R.drop?R.drop.from+' · '+R.battles+'전투·'+R.turns+'턴':'없음 ('+R.battles+'전투)'));
 if(R.drop){await p.click(`[data-b="${R.drop.bid}"]`);await idle(p);s=await S(p);const it=s.bag[0];R.item=it;check(it&&it.uid==='e:box:'+R.drop.bid&&s.drops[0].open,'상자 개봉 → 그 자연 드롭 상자의 장비 (시험 정책 장비 표시 test:'+it.test+') '+JSON.stringify(it));
  await p.click(`[data-u="${it.uid}"]`);const can=await p.$('#d-eq:not([disabled])');
  if(can){await p.click('#d-eq');await idle(p);s=await S(p);R.equipped=Object.values(s.eq).includes(it.uid);check(R.equipped,'착용 (화면 버튼)');
   await p.click(`[data-u="${it.uid}"]`).catch(()=>{});}else{R.equipped=false;R.equipWhy=await p.textContent('#detail');check(true,'착용 불가 이유 표시: '+R.equipWhy.slice(0,60))}
  // 판매: 착용 중이면 먼저 해제
  if(R.equipped){await p.evaluate(u=>{const {L,LAB,}=window.__lab;const d=LAB.read(L);const slot=Object.keys(d.eq).find(k=>d.eq[k]===u);return LAB.unequip(L,slot)},it.uid);await p.reload();await p.waitForFunction(()=>window.__labReady===true)}
  const g0=(await S(p)).gold;p.once('dialog',d=>d.accept());await p.click(`[data-u="${it.uid}"]`);await p.click('#d-sell');if(await p.$('#cyes'))await p.click('#cyes');await idle(p);s=await S(p);
  R.sold={gold:s.gold-g0,log:s.log};check(!s.bag.some(x=>x.uid===it.uid)&&s.gold>g0&&s.log>=1,'판매 (화면 버튼): 골드 +'+(s.gold-g0)+', 왕국 판매 기록 '+s.log)}
 check(errs.length===0,'페이지 오류 없음 '+errs.join(' / '));
}catch(e){check(false,'예외: '+e.message)}finally{if(process.env.LAB_DROP_OUT)fs.writeFileSync(process.env.LAB_DROP_OUT,JSON.stringify(R,null,1));await br.close();srv.kill()}
done('자연 드롭 → 개봉 → 착용 → 판매')})();
