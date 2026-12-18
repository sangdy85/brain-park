// 5차 통합 실제 플레이 QA (시험 화면, Chromium): 캐릭터 → 미니게임 사냥(실제 입력) → 왕국 건설 → 상점 장비 구매·착용 → 물약(전투 뒤) → 전직 → 특수 효과 → 핑퐁 후보 규칙 표시
// 시험 설정(기록): 합성 EP1 마스터(EP1_JSON 이 있으면 원본), 건설·구매용 골드와 전직용 경험치는 저장에 직접 넣음 (강제 지급, 실제 획득 아님). 화면: QA_SHOTS=폴더
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const path=require('path'),fs=require('fs');
const PORT=+process.env.PORT||8897,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest`;
const SRC=process.env.EP1_JSON&&fs.existsSync(process.env.EP1_JSON)?process.env.EP1_JSON:path.join(__dirname,'fixtures/ep1-synthetic.json');const SHOTS=process.env.QA_SHOTS||null;
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
const st=p=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {gold:d.gold,lv:d.lv,hp:d.hp,bag:(d.bag||[]).length,eq:d.eq,kills:Object.keys(d.kills||{}).length,pots:d.labPotions||{},use:d.labPotionUse|0,job:d.job,battle:!!(d.labBattle&&!d.labBattle.end),end:d.labBattle&&d.labBattle.end,kingdom:d.kingdom&&d.kingdom.b,shopN:d.labShopN|0}});
const STEP=process.env.QA_TRACE?(m=>console.log('  · '+m)):(()=>{});let shotN=0;const shot=async(p,name)=>{STEP(name);if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,String(++shotN).padStart(2,'0')+'-'+name+'.png')})}};
async function playTurn(p,io){STEP('turn');// 플레이어 차례: 보조 스킬 → 스트룹 실제 입력 → 몬스터 차례 방어 게이지
 await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});/* 같은 게임 연속 출제는 기존 규칙상 막힘 → 언어 2종 교대 */await p.waitForSelector('[data-use]:not([disabled])',{timeout:20000}).catch(async e=>{console.log('  · dbg',JSON.stringify(await st(p)),await p.evaluate(()=>[...document.querySelectorAll('[data-use]')].map(b=>b.outerHTML.slice(0,160)).join(' | ')+' :: '+(document.querySelector('#blog,.log')||{}).textContent));throw e});await p.click('[data-use]:not([disabled])');
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');const gid=await p.evaluate(()=>(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game})());await (gid==='mg2:oddone'?PLAY.LG.solveOdd(p,io):PLAY.LG.solveStroop(p,io,false)).catch(()=>{});
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});const res=await p.evaluate(()=>__m2.S.result);if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
 for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p);return res}
async function fight(p,io,max){const out=[];for(let k=0;k<(max||12);k++){const s=await st(p);if(!s.battle)break;out.push(await playTurn(p,io))}return out}
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({viewport:process.env.QA_MOBILE?{width:390,height:844}:{width:1280,height:900},isMobile:!!process.env.QA_MOBILE,hasTouch:!!process.env.QA_MOBILE,serviceWorkers:'block'});const p=await ctx.newPage();const _w=p.waitForSelector.bind(p);p.waitForSelector=(sel,o)=>_w(sel,o).catch(async e=>{console.log('  · dbg-wait',sel,JSON.stringify(await st(p).catch(()=>null)),await p.evaluate(()=>document.body.innerText.slice(0,600).replace(/\s+/g,' ')).catch(()=>''));throw e});p.on('pageerror',e=>errs.push(e.message));const io=PLAY.LG.input(p,null);
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#mfile',SRC);await p.waitForSelector('#usem');await p.click('[data-c="mage"]');await p.waitForSelector('#hset');
 let s=await st(p);check(s.lv===1&&!s.battle,'캐릭터 생성 (마법사, EP1 마스터)');await shot(p,'char');
 // 1. 사냥: 실제 입력 미니게임 → 공격, 방어 게이지
 await p.click('#hset');await idle(p);await p.click('#bstart');await p.waitForSelector('[data-use]');
 await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-hp',d=>{d.labBattle.spawn.forEach(m=>{m.hp=Math.min(m.hp,6);m.maxHp=Math.min(m.maxHp,6)});return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);   // 시험 설정: 몬스터 HP 낮춤 (전투를 짧게)
 const r1=await fight(p,io,15);s=await st(p);await shot(p,'after-hunt');check(r1.length>0&&r1.includes('success')&&s.end==='win'&&s.kills>0,'실제 입력 사냥 → 승리·처치 기록 '+JSON.stringify(r1)+' '+s.end);
 // 2. 왕국 복귀 → 건설 (시험 설정 골드)
 await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-gold',d=>{d.gold=(d.gold|0)+2000;d.hp=Math.max(1,Math.floor(d.hp/3));return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 // 3. 물약: 전투 뒤(비전투) 사용 — 먼저 사기
 const sn0=(await st(p)).shopN;await p.click('[data-offer$="~1"]');await p.waitForSelector('#confirm.ps-ask');await p.click('#cyes');await idle(p);s=await st(p);check((s.pots['hp-t1']|0)===1&&s.shopN===sn0+1,'물약 사기 — 하급 체력 물약 낱개 (화면 상태 번호 +1)');
 const hp0=s.hp;await p.click('[data-pu="hp-t1"]');await idle(p);s=await st(p);check(s.hp>hp0&&s.use===1,'전투 뒤 물약 사용 HP '+hp0+'→'+s.hp);await shot(p,'potion');
 await p.click('#kret');await idle(p);s=await st(p);check(s.use===0,'왕국 복귀 → 물약 사용 횟수 초기화');
 for(const k of ['hall','market']){await p.click(`[data-k="${k}"]`);await idle(p)}s=await st(p);check(s.kingdom.hall===1&&s.kingdom.market===1,'왕국 건설: 왕궁·시장 Lv1');await shot(p,'kingdom');
 // 4. 상점 장비 구매 → 착용
 const g0=s.gold;await p.click('[data-si="weapon"]');await idle(p);s=await st(p);const bought=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.bag.filter(x=>x.slot==='weapon').map(x=>x.uid)});
 check(s.gold<g0&&bought.length===1&&/^e:shop:/.test(bought[0]),'상점 장비 구매 (골드 차감, 무작위 uid)');
 await p.click(`[data-u="${bought[0]}"]`);await p.waitForSelector('#d-eq:not([disabled])');await p.click('#d-eq');await idle(p);s=await st(p);check(s.eq.weapon===bought[0],'구매 장비 착용');await shot(p,'shop-equip');
 // 이전 화면 구매 거부: 상태 번호를 옛 값으로 (다른 창에서 먼저 산 것과 같음)
 const old=await p.evaluate(()=>window.__lab.LAB.buyBundle(window.__lab.L,'hp-t1~0~1','qa-old',{n:0}));check(old.why==='stale','이전 화면의 구매 요청 거부');
 // 5. 전직 (시험 설정 경험치 Lv15) → 특수 효과
 await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-lv',d=>{const GR=window.BP2.GROWTH;d.exp=GR.totalExpForLevel(15);GR.syncLevel(d,window.__lab.LAB.cfg());return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 await p.click('[data-q]');const jb=await p.waitForSelector('[data-j]:not([disabled])');await jb.click();await idle(p);s=await st(p);check(s.job&&s.job.path&&s.job.path.length===1,'1차 전직 (시험 자리표시 트리)');await shot(p,'job');
 await p.click('#hset').catch(()=>{});await idle(p);await p.click('#bstart');await p.waitForSelector('[data-fx]');await p.click('[data-fx]');await idle(p);
 const fx=await p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);return {pct:v.B.player.dmgPct,on:v.B.fx.on.length,n:v.n}});check(fx.on===1,'특수 효과 켜짐 (판정 번호 '+fx.n+' 그대로) '+JSON.stringify(fx));
 check(await p.evaluate(()=>!!document.querySelector('[data-fx][disabled]')),'켜진 동안 특수 버튼 비활성 (중복 사용 없음)');await shot(p,'special');
 // 전투 중 물약 거부
 check((await p.evaluate(()=>window.__lab.LAB.usePotion(window.__lab.L,'hp-s','qa-b',{n:window.__lab.LAB.read(window.__lab.L).labShopN|0}))).why==='battle','전투 중 물약 거부');
 // 6. 핑퐁 후보 규칙이 시험 화면 문제에 들어감
 await p.evaluate(()=>{window.__labMgPool=['mg2:pong']});await p.click('[data-use]:not([disabled])');await p.waitForSelector('.m2');const pr=await p.evaluate(()=>({req:!!(__m2.problem&&__m2.problem.q&&__m2.problem.q.pongRule==='moveHit'),id:(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game})()}));
 check(pr.id==='mg2:pong'&&pr.req,'핑퐁: 시험 후보 규칙(움직여 받기) 적용');await p.click('.m2-start');await p.waitForTimeout(400);check(/움직여 공을 받아야 점수/.test(await p.evaluate(()=>document.querySelector('.m2').innerText)),'핑퐁 시작 안내에 후보 규칙 표시');await shot(p,'pong-rule');
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' / '));
}catch(e){check(false,'예외: '+e.message)}finally{await br.close();srv.kill()}
done('5차 통합 실제 플레이 QA')})();
