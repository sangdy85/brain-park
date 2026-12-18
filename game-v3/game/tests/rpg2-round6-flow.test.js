// 6차 통합 실제 플레이 QA (플레이 화면 #labtest&tabs, Chromium): 시작(직업 선택) → 모험(챕터 1, 실제 입력 미니게임·방어 게이지) → 챕터 완료
//   → 상점 물약(전투 뒤)·장비 구매·착용 → 왕국 복귀·건설 → 챕터 3(군단장 보스 포함) → 보스 기록·완료 보상 1번 → 다시 하기.
// 시험 설정(기록): 합성 EP1 마스터·합성 편성 CSV, 몬스터 HP 낮춤(전투를 짧게), 챕터 3용 레벨 12와 건설·구매용 골드는 저장에 직접 넣음 (강제 지급, 실제 획득 아님).
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const path=require('path'),fs=require('fs');
const PORT=+process.env.PORT||8899,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const SHOTS=process.env.QA_SHOTS||null;
const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
const st=p=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);const cv=window.__lab.LAB.chapterView(window.__lab.L);return {gold:d.gold,lv:window.BP2.GROWTH.levelOf(d),hp:d.hp,eq:d.eq,pots:d.labPotions||{},use:d.labPotionUse|0,kingdom:d.kingdom||{},
 battle:!!(d.labBattle&&!d.labBattle.end),end:d.labBattle&&d.labBattle.end,hunt:d.labHunt&&{mode:d.labHunt.mode,ch:d.labHunt.ch,at:d.labHunt.at,done:d.labHunt.done},ch:cv&&{done:cv.list.filter(c=>c.state==='done').map(c=>c.ch),boss:Object.fromEntries(cv.list.map(c=>[c.ch,c.boss.length])),rewards:cv.rewards,cur:cv.cur},
 screen:[...document.querySelectorAll('main>section.on')].map(x=>x.id).join(',')}});
let shotN=0;const shot=async(p,n)=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,'r6-flow-'+String(++shotN).padStart(2,'0')+'-'+n+'.png')})}};
async function lowHp(p){await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-hp',d=>{if(d.labBattle&&!d.labBattle.end)d.labBattle.spawn.forEach(m=>{m.hp=Math.min(m.hp,5);m.maxHp=Math.min(m.maxHp,5)});return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);await idle(p)}
async function playTurn(p,io){await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});await p.waitForSelector('[data-use]:not([disabled])',{timeout:20000});await p.click('[data-use]:not([disabled])');
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');
 const gid=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});await (gid==='mg2:oddone'?PLAY.LG.solveOdd(p,io):PLAY.LG.solveStroop(p,io,false)).catch(()=>{});
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});const res=await p.evaluate(()=>__m2.S.result);if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
 for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p);return res}
async function fight(p,io){const out=[];for(let k=0;k<15;k++){const s=await st(p);if(!s.battle)break;out.push(await playTurn(p,io))}return out}
// 챕터 전투를 끝까지: 전투마다 HP 낮춤 → 실제 입력으로 싸움 → 결과 닫고 다음 전투
async function chapterRun(p,io,ch,n){const log=[];await p.click('#tabs button[data-t="adv"]');await p.click(`#adv [data-ch="${ch}"]`);await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on'));
 for(let b=0;b<n;b++){if(b>0){await p.waitForSelector('#bstart');await p.click('#bstart');await idle(p)}await lowHp(p);const r=await fight(p,io);const s=await st(p);log.push({b:b+1,r,end:s.end});if(s.end!=='win')break}return log}
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));if(process.env.QA_TRACE){const _c=p.click.bind(p);p.click=(sel,o)=>{console.log('  · click',sel);return _c(sel,o)}}const io=PLAY.LG.input(p,null);
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');await shot(p,'start');
 await p.click('[data-c="mage"]');await p.waitForSelector('#tabs button[data-t]');let s=await st(p);check(s.lv===1&&s.screen==='s-kingdom','시작: 마법사 생성 → 왕국 화면');
 await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');await shot(p,'adventure');
 // 1. 챕터 1 (2전투)
 const c1=await chapterRun(p,io,1,2);s=await st(p);await shot(p,'ch1-done');
 check(c1.length===2&&c1.every(x=>x.end==='win'&&x.r.length>0)&&s.ch.done.includes(1),'챕터 1: 실제 입력 2전투 승리 → 완료 '+JSON.stringify(c1.map(x=>[x.b,x.r.length,x.end])));
 check(s.hunt&&s.hunt.done&&s.ch.cur&&s.ch.cur.over===true,'챕터 완료 뒤 진행 기록은 끝남(over) 표시 '+JSON.stringify(s.ch.cur&&{won:s.ch.cur.won,over:s.ch.cur.over}));
 // 2. 결과 닫기 → 상점: 물약(전투 뒤) 사기·쓰기, 장비 사서 착용
 await p.click('#tabs button[data-t="battle"]');if(await p.$('#bclose'))await p.click('#bclose');await idle(p);
 await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-gold',d=>{d.gold=(d.gold|0)+3000;d.hp=Math.max(1,Math.floor(d.hp/3));return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 await p.click('#tabs button[data-t="shop"]');await p.click('[data-offer$="~1"]');await p.waitForSelector('#confirm.ps-ask');await p.click('#cyes');await idle(p);const hp0=(await st(p)).hp;const dis=await p.$eval('[data-pu="hp-t1"]',b=>b.disabled);s=await st(p);
 check(s.pots['hp-t1']===1&&dis&&s.use===0,`물약 구매 (하급 낱개 1개), 챕터가 끝난 뒤라 쓰기 막힘 (2026-12-15 물약 정책: 마지막 전투 뒤 사용 단계 없음) HP ${hp0}`);
 // 3. 왕국 복귀 → 건설
 await p.click('#tabs button[data-t="kingdom"]');await p.click('#kret');await idle(p);for(const k of ['hall','market']){await p.click(`[data-k="${k}"]`);await idle(p)}s=await st(p);
 check(s.use===0&&s.kingdom.b&&s.kingdom.b.hall===1&&s.kingdom.b.market===1,'왕국 복귀(물약 횟수 초기화) → 왕궁·시장 건설');await shot(p,'kingdom');
 await p.click('#tabs button[data-t="shop"]');
 await p.click('[data-si="weapon"]');await idle(p);const uid=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return (d.bag.filter(x=>x.slot==='weapon').pop()||{}).uid});
 await p.click('#tabs button[data-t="bag"]');await p.click(`[data-u="${uid}"]`);await p.waitForSelector('#d-eq:not([disabled])');await p.click('#d-eq');await idle(p);s=await st(p);check(s.eq.weapon===uid,'상점 장비 구매 → 가방에서 착용');await shot(p,'equip');
 // 4. 챕터 3 (군단장 보스 포함 3전투) — 시험 설정 Lv12
 await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-lv',d=>{d.lv=12;d.exp=window.BP2.GROWTH.totalExpForLevel(12);d.hp=window.BP2.STORE.maxHp(d);return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 const g0=(await st(p)).gold;const c3=await chapterRun(p,io,3,3);s=await st(p);await shot(p,'ch3-boss');
 check(c3.length===3&&c3.every(x=>x.end==='win')&&s.ch.done.includes(3),'챕터 3: 3전투 승리 → 완료 '+JSON.stringify(c3.map(x=>[x.b,x.r.length,x.end])));
 check(s.ch.boss[3]>=1&&!s.ch.boss[1],'보스(군단장) 처치 기록 '+JSON.stringify(s.ch.boss));
 const rw=JSON.stringify(s.ch.rewards);
 // 5. 다시 하기: 완료 챕터 1 재시작 가능, 완료 보상은 1번만 (보상 값은 원본에 없어 기록만)
 await p.click('#tabs button[data-t="battle"]');if(await p.$('#bclose'))await p.click('#bclose');await idle(p);await p.click('#tabs button[data-t="adv"]');
 check(await p.evaluate(()=>!document.querySelector('#adv [data-ch="1"]').disabled&&/⭐/.test(document.querySelector('#adv [data-ch="1"]').textContent)),'완료 챕터는 ⭐ 표시·다시 하기 가능');
 const c1b=await chapterRun(p,io,1,2);s=await st(p);check(c1b.every(x=>x.end==='win')&&JSON.stringify(s.ch.rewards)===rw,'다시 한 챕터 완료 보상 중복 없음 '+rw);await shot(p,'replay');
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' / '));
}catch(e){check(false,'예외: '+e.message)}finally{await br.close();srv.kill()}
done('6차 통합 실제 플레이 흐름')})();
