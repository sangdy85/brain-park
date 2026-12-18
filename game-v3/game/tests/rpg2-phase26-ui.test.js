// Phase 26 화면 검사: 스킬 잠금·MP·대상 선택·몬스터 동시 공격·타이밍 방어·직업별 방어 연출·저울 맞추기·회복 (PC·휴대폰)
// - 운영 설정(기본)과 테스트 설정(#rpg2test: MP 제안값·게이지 테스트값·스킬 전부 보유)을 나눠 검사한다
// - 화면 캡처: SHOTS 환경 변수 폴더에 저장 (없으면 저장 안 함). 테스트 설정 화면에는 '테스트 설정값' 띠가 함께 찍힌다
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const {serve,newApp,check,done}=require('./_util');
const PORT=8796,SHOTS=process.env.SHOTS||'';
const shot=async(p,n)=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,n+'.png')})}};
// A0: 저장은 공통 저장 잠금(비동기)으로 하므로, 진행 중인 저장이 끝난 뒤 읽는다 (판정 기준은 그대로)
const G=p=>p.evaluate(()=>(window.BP2&&BP2.SAVE&&BP2.SAVE.idle?BP2.SAVE.idle():Promise.resolve()).then(()=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))));

/* 미니게임 자동 풀이 (실행기에 직접 답함) */
async function answer(p,ok,before){await p.waitForFunction(()=>window.__r2run&&['show','answer'].includes(window.__r2run.phase),null,{timeout:15000});
 if(before)await before();
 return p.evaluate(ok=>{const run=window.__r2run,P=run.p;if(run.phase==='show')run.toAnswer();
  const R={memory:()=>ok?P.a:(P.a+1)%P.q.cards.length,numseq:()=>ok?P.a.slice():P.a.map((d,i)=>i?d:(d+1)%10),arith:()=>ok?P.a:P.a+1,pattern:()=>ok?P.a:P.a+1,
   rulefind:()=>P.q.opts.findIndex(o=>ok?BP2.MG.fKey(o)===P.a:BP2.MG.fKey(o)!==P.a)};
  if(R[P.game]){run.submit(R[P.game]());return P.game}if(!ok){run.finish('timeout');return P.game}
  if(P.game==='balance')run.progress(BP2.MG.balanceSolution(P.q.target,P.q.weights));else run.progress(P.a);return P.game},ok)}
// 전투 판정 난수만 정해 둔다 (테스트 전용 window.__r2rng, 연출 난수는 그대로)
const setRand=(p,seq)=>p.evaluate(seq=>{let i=0;window.__r2rng=()=>seq[i++%seq.length]},seq);
const resetRand=p=>p.evaluate(()=>{window.__r2rng=null});
async function ready(p){await p.waitForFunction(()=>{const B=window.__r2battle&&window.__r2battle.B;return !document.querySelector('.r2-battle')||(B&&['win','lose'].includes(B.phase))||document.querySelector('button.r2-use:not([disabled])')},null,{timeout:40000})}
async function fight(p,ids){await p.evaluate(()=>{window.__r2battle=null;window.__r2end=null});
 await p.evaluate(ids=>BP2.UI.battle(ids,'t'+Date.now(),res=>{window.__r2end=res;BPX.go(BP2.UI.kingdom)}),ids);
 await p.waitForFunction(()=>window.__r2battle&&document.querySelector('button.r2-use:not([disabled])'),null,{timeout:30000})}
const atkCount=p=>p.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='atk').length);
/* 난수를 정해 놓고 공격 → 공격 결과가 정해지면 바로 원래 난수로 (연출은 보통 난수) */
async function useCtl(p,id,ok,rand){const n=await atkCount(p);const g=await use(p,id,ok,{rand});await p.waitForFunction(n=>__r2battle.B.log.filter(l=>l.t==='atk').length>n,n,{timeout:20000});await resetRand(p);return g}
async function use(p,id,ok,o){o=o||{};await p.waitForSelector(`button.r2-use[data-s="${id}"]:not([disabled])`,{timeout:30000});await p.evaluate(()=>{window.__r2run=null;window.__r2hit=0;window.__r2impact=0});
 await p.click(`button.r2-use[data-s="${id}"]`);return answer(p,ok,o.rand?()=>setRand(p,o.rand):null)}
/* 타이밍 방어: pos(0~1) 자리에서 누른 것으로 (입력 시각을 계산해서 넘김) */
async function defend(p,pos,o){o=o||{};await p.waitForSelector('.r2-def',{timeout:30000});if(o.shotGauge)await o.shotGauge();
 return p.evaluate(pos=>{const S=window.__r2def;const t=S.t0+pos/(S.g.cps*2)*1000;const r=S.press(t);S.onTest();return {r,half:S.g.half}},pos)}
const center=0.5;
async function liveSettle(p,pos){await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(document.querySelector('.r2-def')&&window.__r2def&&!window.__r2def.result)},null,{timeout:30000});if(await p.evaluate(()=>window.__r2battle.B.phase==='monster'))await defend(p,pos);await ready(p)}
const W=p=>p.evaluate(()=>BPX.nar()?640:960);
async function clickMon(p,i){const w=await W(p);const box=await p.evaluate(i=>{const M=__r2battle.ui.MO[i];const r=document.getElementById('r2cv').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height,mx:M.MX}},i);
 await p.mouse.click(box.x+box.mx/w*box.w,box.y+box.h*.6)}
async function testMode(p){await p.evaluate(()=>{location.hash='#bptest-rpg2test'});await p.reload();await p.waitForSelector('#lrpg2',{timeout:15000});await p.evaluate(()=>{window.__r2auto=true})}
async function pickClass(p,cls){await p.evaluate(()=>{if(window.LEARN)LEARN.hub()});await p.waitForSelector('#lrpg2');await p.click('#lrpg2');
 await p.waitForSelector('.r2-ccard,.r2-king');
 // Phase 28.7-1 보완: 사용자 경로로는 기본 직업을 바꿀 수 없으므로, 다른 직업 검사를 위해 테스트 준비로만 저장의 직업을 비운 뒤 고르기 화면으로
 if(await p.$('.r2-king')){await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.cls=null;d.hunt=null;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));localStorage.removeItem('brainpark-rpg2-battle-v1');BPX.go(BP2.UI.classPick)});await p.waitForSelector('button.r2-ccard')}await p.click(`.r2-ccard[data-c="${cls}"]`);await p.waitForSelector('.r2-sk')}
async function equipAll(p){const ids=await p.$$eval('.r2-sk:not(.locked):not(.on)',a=>a.map(x=>x.dataset.s));for(const s of ids)await p.click(`.r2-sk[data-s="${s}"]`);await p.click('#r2ok');await p.waitForSelector('.r2-king')}
const after=(p,k,ms)=>p.waitForFunction(k=>window[k],k,{timeout:20000}).then(()=>p.waitForTimeout(ms||0));

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();try{
 /* ================= 운영 설정 (미정 값 없음) ================= */
 const PC=()=>b.newContext({viewport:{width:1100,height:1000},deviceScaleFactor:SHOTS?2:1,serviceWorkers:'block'});
 const {p,ctx,errs}=await newApp(b,PORT,{ctx:await PC()});await p.evaluate(()=>{window.__r2auto=true});
 const OLD=await p.evaluate(()=>localStorage.getItem('brainpark-v2'));
 await pickClass(p,'mage');
 check((await p.$$('.r2-sk.locked')).length===3&&(await p.$$eval('.r2-sk.on',a=>a.map(x=>x.dataset.s))).join()==='mage_missile','새 캐릭터: 매직 미사일만 보유·장착, 3개 잠김');
 check((await p.$$('.r2-slot')).length===4&&(await p.textContent('.r2-slots4')).includes('🔒 잠김'),'분류별 슬롯 4개 + 잠금 표시');
 await shot(p,'05-initial-sub-only');
 await p.click('.r2-sk[data-s="mage_meteor"]',{force:true});check(!(await p.$('.r2-sk.on[data-s="mage_meteor"]')),'잠긴 스킬은 눌러도 장착 안 됨');
 check(await p.evaluate(()=>{const d=BP2.STORE.load(localStorage);return BP2.STORE.setSkills(d,['mage_missile','mage_meteor']).why}) ==='locked','저장 단계에서도 미보유 스킬 장착 거부');
 await p.click('#r2ok');await p.waitForSelector('.r2-king');
 const kt=await p.textContent('.r2-kinfo');check(/HP 45 \/ 45/.test(kt)&&/MP 50 \/ 50/.test(kt),'왕국: HP 45/45 · MP 50/50');
 await fight(p,['slime','goblin']);await p.waitForTimeout(150);
 const bar=await p.$$eval('.r2-skbar > *',a=>a.map(x=>x.className+'|'+x.textContent));
 check(bar.length===4&&/r2-use c-sub/.test(bar[0])&&bar.slice(1).every(x=>/locked/.test(x)&&/미획득/.test(x)),'전투 스킬 칸: 보조 + 잠긴 3칸');
 check(/MP 0/.test(bar[0]),'보조 스킬 MP 0 표시');
 const ps=await p.textContent('#r2pstat');check(/마법사/.test(ps)&&/테스트/.test(ps)&&/Lv 1/.test(ps)&&/45 \/ 45/.test(ps)&&/50 \/ 50/.test(ps),'플레이어 영역: 직업·이름·레벨·HP·MP');
 const pend=await p.textContent('#r2pend');check(!/#(?:1|2|4|5)(?!\d)/.test(pend),'운영 MP·방어 설정 미정 표시 없음');
 await shot(p,'06-skill-locked-live');
 await use(p,'mage_missile',true);await p.waitForSelector('.r2-def');check(await p.$('.r2-defbtn'),'운영: 타이밍 방어 게이지 활성화');await defend(p,0);await ready(p);
 const ml=await p.evaluate(()=>__r2battle.B.log.find(l=>l.t==='mon'));check(ml&&ml.tier==='fail'&&ml.attackers===2&&ml.dmg===ml.sum&&!ml.pending.includes(4)&&!ml.pending.includes(5),'운영: 두 마리 동시 공격 1번, 피해 100%');
 // 승리까지 → HP 10% 회복
 let endHp=45;for(let t=0;t<30;t++){const st=await p.evaluate(()=>{const B=window.__r2battle&&window.__r2battle.B;if(B&&B.phase==='player')B.player.hp=Math.max(B.player.hp,20);return B&&{ph:B.phase,hp:B.player.hp}});if(!st||st.ph==='win'||st.ph==='lose')break;endHp=st.hp;await use(p,'mage_missile',true);await liveSettle(p,.5)}
 await p.waitForFunction(()=>window.__r2end==='win',null,{timeout:30000});let g=await G(p);
 check(g.hp===Math.min(45,endHp+5)&&Object.keys(g.rec).length===1,`승리 후 HP 10% 회복 (${endHp} → ${g.hp})`);
 check(await p.evaluate(()=>localStorage.getItem('brainpark-v2'))===OLD,'기존 brainpark-v2 그대로');
 check(!errs.length,'운영 화면 오류 없음 '+errs.slice(0,3).join(' | '));await ctx.close();

 /* ================= 테스트 설정 (#rpg2test) ================= */
 const T=await newApp(b,PORT,{ctx:await PC()});const q=T.p;await testMode(q);await q.evaluate(()=>{window.__r2slow=true});
 const OLD2=await q.evaluate(()=>localStorage.getItem('brainpark-v2'));
 for(const [cls,ids,skill] of [['mage',['slime','goblin','skeleton'],'mage_fireball'],['archer',['golem','orc'],'archer_rain'],['sword',['goblin','skeleton'],'sword_earth'],['tao',['orc','golem'],'tao_lotus']]){
  await pickClass(q,cls);check((await q.$$('.r2-sk.locked')).length===0&&/테스트 설정값/.test(await q.textContent('.r2-testbar')),`테스트 화면(${cls}): 스킬 전부 보유 + 테스트 띠`);await equipAll(q);
  g=await G(q);check(g.owned.length===1,'테스트 화면에서도 저장된 보유 스킬은 1개 그대로');
  await fight(q,ids);await q.waitForTimeout(300);
  const mpTxt=await q.textContent('#r2mpv');const want={mage:50,archer:30,sword:25,tao:40}[cls];check(mpTxt.trim()===`${want} / ${want}`,`${cls} MP ${want} (테스트 값)`);
  await shot(q,`0${['mage','archer','sword','tao'].indexOf(cls)+1}-battle-${cls}`);
  // 공격 한 번 → 마나 차감 → 방어 (적당한 방어 = 직업 방어 연출)
  await use(q,skill,true);
  await defend(q,center);
  await ready(q);const L=await q.evaluate(()=>__r2battle.B.log);const atk=L.find(l=>l.t==='atk'),mon=L.find(l=>l.t==='mon');
  check(atk.mp.spent===(['archer','sword'].includes(cls)?10:5)&&atk.mp.after===want-atk.mp.spent,`${cls}: 정상 공격 MP ${atk.mp.spent} 소모`);
  check(mon&&mon.tier==='evade'&&mon.dmg===0,`${cls}: 가운데에서 방어 → 완전 회피, 피해 0`);
  // 직업별 방어 연출: 적당한 방어 (good 구간 안쪽)
  // 두 번째 공격으로 몬스터가 모두 쓰러지면(화살 비 등 약 2~3% 확률) 몬스터 턴이 없어 방어 검사를 할 수 없다 → 테스트 준비로만 남은 몬스터 HP 를 넉넉히 (판정·피해 계산은 그대로)
  await q.evaluate(()=>{__r2battle.B.mons.forEach(m=>{if(!m.dead){m.maxHp=Math.max(m.maxHp,999);m.hp=Math.max(m.hp,999)}});__r2battle.refresh()});
  await use(q,skill,true);
  await q.waitForSelector('.r2-def');const half=await q.evaluate(()=>__r2def.g.half);
  await q.evaluate(pos=>{const S=window.__r2def;S.press(S.t0+pos/(S.g.cps*2)*1000);S.onTest()},.5+(half.great+half.good)/2);
  await after(q,'__r2impact',260);await shot(q,`${12+['mage','archer','sword','tao'].indexOf(cls)}-defense-fx-${cls}`);
  await ready(q);const mon2=await q.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='mon').slice(-1)[0]);check(mon2.tier==='good'&&mon2.dmg===Math.round(mon2.sum*.4),`${cls}: 적당한 방어 → 40%`);
  await q.evaluate(()=>{BPX.go(BP2.UI.kingdom)});await q.waitForSelector('.r2-king')}
 // 다수 몬스터 공격 대상 선택 · 조준 표시 · 마나 부족 · 방어 게이지 · 방어 성공 · 완전 회피
 await pickClass(q,'mage');await equipAll(q);await fight(q,['slime','goblin','skeleton']);
 check(await q.evaluate(()=>__r2battle.B.target==='m0'),'전투 시작: 맨 앞 몬스터 자동 조준');
 await clickMon(q,2);check(await q.evaluate(()=>__r2battle.B.target==='m2'),'몬스터를 눌러 공격 대상 변경');await q.waitForTimeout(250);await shot(q,'08-target-select');
 await use(q,'mage_missile',true);await q.waitForFunction(()=>__r2battle.B.log.length>=1);const ta=await q.evaluate(()=>__r2battle.B.log[0]);check(ta.hits[0].uid==='m2','매직 미사일은 고른 대상에게');
 await q.waitForSelector('.r2-def');const dt=await q.textContent('.r2-def');check(/3마리가 한꺼번에/.test(dt),'세 마리 동시 공격 안내');await q.waitForTimeout(400);await shot(q,'09-defense-gauge');
 // 연속 입력: 키보드 스페이스 여러 번 → 판정 1번
 await q.keyboard.press('Space');await q.keyboard.press('Space');await q.keyboard.press('Enter');const pr=await q.evaluate(()=>({p:__r2def.presses,r:__r2def.result}));check(pr.r&&pr.p===1,'PC 키보드 방어, 연속 입력은 첫 번째만 판정 ('+pr.r+')');
 await ready(q);check(await q.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='mon').length)===1,'몬스터 턴 1번만');
 // 방어 성공 화면
 await use(q,'mage_missile',true);await q.waitForSelector('.r2-def');const hf=await q.evaluate(()=>__r2def.g.half);
 await q.evaluate(pos=>{const S=window.__r2def;S.press(S.t0+pos/(S.g.cps*2)*1000);S.onTest()},.5+(hf.evade+hf.great)/2);await q.waitForSelector('.r2-defres');await q.waitForTimeout(300);await shot(q,'10-defense-great');
 await ready(q);let lm=await q.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='mon').slice(-1)[0]);check(lm.tier==='great'&&lm.dmg===Math.round(lm.sum*.2),'방어 성공 → 20%');
 // 완전 회피 화면 (마법사 순간이동)
 await use(q,'mage_missile',true);await defend(q,center);await q.waitForSelector('.r2-defres').catch(()=>{});await after(q,'__r2impact',120);await shot(q,'11-perfect-evade');
 await ready(q);lm=await q.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='mon').slice(-1)[0]);check(lm.tier==='evade'&&lm.dmg===0,'완전 회피 → 피해 0');
 // 시간 초과 → 방어 실패
 await use(q,'mage_missile',true);await q.waitForSelector('.r2-def');await q.evaluate(()=>{__r2def.t0-=5000});await q.waitForSelector('.r2-defres');check(/시간 초과/.test(await q.textContent('.r2-defres')),'입력하지 않으면 시간 초과 → 방어 실패');
 await ready(q);lm=await q.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='mon').slice(-1)[0]);check(lm.tier==='fail'&&lm.dmg===lm.sum,'방어 실패 → 100%');
 // 마나 부족
 await q.evaluate(()=>{__r2battle.B.player.mp=7;__r2battle.refresh()});await q.waitForTimeout(100);
 const st=await q.$$eval('button.r2-use',a=>a.map(x=>[x.dataset.s,x.disabled,x.querySelector('.r2-why').textContent]));
 check(st.find(x=>x[0]==='mage_meteor')[1]&&st.find(x=>x[0]==='mage_meteor')[2]==='MP 부족'&&st.find(x=>x[0]==='mage_bigfire')[1]&&!st.find(x=>x[0]==='mage_fireball')[1]&&!st.find(x=>x[0]==='mage_missile')[1],'MP 7: 강화(10)·필살기(20) 막힘, 주(5)·보조 가능');await shot(q,'07-mp-shortage');
 await q.evaluate(()=>{window.__r2run=null});await q.click('button.r2-use[data-s="mage_meteor"]',{force:true});await q.waitForTimeout(200);check(await q.evaluate(()=>__r2battle.B.phase==='player'&&!window.__r2run),'MP 부족 스킬은 눌러도 미니게임이 열리지 않음');
 // 공격 불발 · 약한 공격
 await q.evaluate(()=>{__r2battle.B.player.mp=50;__r2battle.refresh()});
 await useCtl(q,'mage_fireball',false,[.9]);await q.waitForFunction(()=>/공격 불발/.test(document.getElementById('r2msg').textContent),null,{timeout:10000});await q.waitForTimeout(450);await shot(q,'18-attack-misfire');
 let la=await q.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='atk').slice(-1)[0]);check(la.outcome==='fail'&&la.hits.length===0&&la.mp.spent===3,'공격 불발: 피해 0, MP 50% (5→3, 테스트 값 올림)');
 await defend(q,center);await ready(q);
 await useCtl(q,'mage_fireball',false,[.1,.5,.5,.5]);await after(q,'__r2hit',300);await shot(q,'19-weak-attack');
 la=await q.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='atk').slice(-1)[0]);check(la.outcome==='weak'&&la.hits.every(h=>h.weak&&!h.crit&&h.dmg>=1)&&la.mp.spent===3,'약한 공격: 크리 없음·최소 1·MP 50%');
 await defend(q,center);await ready(q);
 g=await G(q);check(g.mp===await q.evaluate(()=>__r2battle.B.player.mp),'MP 저장');
 // 필살기 미니게임 (규칙에 맞는 그림 찾기) 화면
 await q.evaluate(()=>{window.__r2auto=false;window.__r2run=null});await q.click('button.r2-use[data-s="mage_meteor"]');await q.waitForSelector('#r2go');await q.click('#r2go');await q.waitForTimeout(200);
 const rf=await q.evaluate(()=>({g:__r2run.p.game,lim:__r2run.p.limit.answer}));check(rf.g==='rulefind'&&rf.lim===18000,'필살기 → 그림 찾기, 7세 18초');await shot(q,'23-ultimate-minigame');
 await q.evaluate(()=>{const P=__r2run.p;__r2run.submit(P.q.opts.findIndex(o=>BP2.MG.fKey(o)===P.a))});await q.evaluate(()=>{window.__r2auto=true});await defend(q,center).catch(()=>{});await ready(q);
 await q.evaluate(()=>{BPX.go(BP2.UI.kingdom)});await q.waitForSelector('.r2-king');
 // 궁수: 화살 비 광역 · 개별 크리 (연속 활)
 await pickClass(q,'archer');await equipAll(q);await fight(q,['orc','golem','skeleton']);
 await use(q,'archer_rain',true);await after(q,'__r2hit',380);await q.waitForFunction(()=>__r2battle.B.log.length>=1);await shot(q,'16-arrow-rain-aoe');
 la=await q.evaluate(()=>__r2battle.B.log[0]);check(la.aoe&&new Set(la.hits.map(h=>h.uid)).size===3&&la.hits.length>=7&&la.hits.length<=9,`화살 비 3마리: ${la.hits.length}발 (7~9)`);
 await defend(q,center);await ready(q);
 await q.evaluate(()=>{BPX.go(BP2.UI.kingdom)});await q.waitForSelector('.r2-king');await fight(q,['goblinKing']);
 await useCtl(q,'archer_triple',true,[.05,0,.5,0,.05,.99]);await after(q,'__r2hit',420);await shot(q,'17-individual-crit');
 la=await q.evaluate(()=>__r2battle.B.log[0]);check(la.hits.length===3&&la.hits.map(h=>h.crit).join()==='true,false,true','연속 활: 화살마다 크리 따로 (크리·일반·크리)');
 await defend(q,center);await ready(q);
 // 회복: 승리 후 MP 10%, 왕국 복귀 전체 회복
 // 28.7-2: 고블린 킹 처치 경험치 45 (이전 7) → 앞 처치와 합쳐 Lv2 가 되면 레벨업 100% 회복이 승리 10% 회복을 덮는다. 이 검사는 승리 10% 규칙이므로 테스트 준비로 저장 경험치를 0 으로 둬 Lv1 에 머물게 한다 (레벨업 회복은 rpg2-growth(-ui) 검사)
 await q.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.exp=0;d.lv=1;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))});
 await q.evaluate(()=>{const B=__r2battle.B;B.player.mp=10;B.player.hp=20;B.mons.forEach(m=>{if(!m.dead)m.hp=1})});
 await use(q,'archer_shot',true);await q.waitForFunction(()=>window.__r2end==='win',null,{timeout:30000});g=await G(q);
 check(g.hp===25&&g.mp===10+3,`승리 후 HP 20→${g.hp} (+5), MP 10→${g.mp} (+3)`);
 await q.click('[data-nav="map"]');await q.click('[data-p="forest"]');await q.click('[data-m="basic"]');await q.waitForSelector('#r2home');g=await G(q);check(g.hp===45&&g.mp===30,'왕국에서 출발: HP·MP 가득');
 await q.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.hp=5;d.mp=1;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))});
 await q.click('#r2home');await q.waitForSelector('.r2-king');g=await G(q);check(g.hp===45&&g.mp===30&&g.hunt===null,'왕국 복귀: HP·MP 100%');
 // 저울 맞추기 (연습 화면, 7세)
 await q.evaluate(()=>{window.__r2auto=false});await q.click('[data-nav="practice"]');await q.waitForSelector('.r2-prac');
 check(/주 스킬/.test(await q.textContent('[data-g="balance"]')),'저울 맞추기 = 주 스킬 미니게임');
 // 선택·해제 검사는 목표에 미달하는 추를 포함한 고정 문제로 재현한다 (일반 출제 로직 변경 없음).
 await q.evaluate(()=>{window.__r2run=null;const MG=BP2.MG,make=MG.makeProblem;MG.makeProblem=function(game,age,opt){MG.makeProblem=make;if(game!=='balance')throw Error('expected balance');const p={game,age:MG.ageKey(age),q:{target:9,weights:[9,4,5,2,7]},a:null,limit:MG.limits(game,age),sig:'fixture-balance-9-4-5-2-7'};if(!MG.validate(p))throw Error('invalid fixture');return p}});await q.click('[data-g="balance"]');await q.click('#r2go');await q.waitForSelector('.r2-w');
 const P=await q.evaluate(()=>__r2run.p);const sol=await q.evaluate(()=>BP2.MG.balanceSolution(__r2run.p.q.target,__r2run.p.q.weights));
 check(P.q.target>=8&&P.q.target<=15&&P.q.weights.length>=5&&P.q.weights.length<=8,'7세 저울: 목표 8~15, 무게추 5~8개');await shot(q,'20-balance-start');
 const first=P.q.weights.findIndex(w=>w!==P.q.target);if(first<0)throw Error('fixture needs non-winning weight');
 await q.click(`.r2-w[data-i="${first}"]`);const scaleTxt=await q.textContent('.r2-mgbox');const sumNow=P.q.weights[first];
 check(!(await q.$('.r2-sum'))&&!/내 무게/.test(scaleTxt),'현재 합계·차이를 숫자로 보여 주지 않음');
 check((await q.$$('.r2-pw')).length===1&&await q.textContent('.r2-pw')===String(sumNow),'고른 무게추가 저울 위에 표시');
 const tilt=await q.$eval('.r2-beam',e=>e.style.transform);check(sumNow!==P.q.target&&/rotate\(-?[1-9]/.test(tilt),'차이는 저울 기울기로 표시 ('+tilt+')');
 await q.click(`.r2-w[data-i="${first}"]`);check(await q.evaluate(i=>__r2run.phase==='answer'&&!document.querySelector('.r2-pw'),first),'같은 무게추 다시 누르면 내려옴 (중복 사용 불가)');
 await q.click(`.r2-w[data-i="${first}"]`);await q.click(`.r2-pw[data-i="${first}"]`);check(!(await q.$('.r2-pw')),'저울 위 무게추를 눌러 제거');
 if(sol.length>1){await q.click(`.r2-w[data-i="${sol[0]}"]`);await shot(q,'21-balance-progress')}else{await q.click(`.r2-w[data-i="${first}"]`);await shot(q,'21-balance-progress');await q.click(`.r2-w[data-i="${first}"]`)}
 for(const i of sol)if(!(await q.$(`.r2-pw[data-i="${i}"]`)))await q.click(`.r2-w[data-i="${i}"]`);
 await q.waitForSelector('.r2-res');await shot(q,'22-balance-success');check(await q.evaluate(()=>__r2run.result==='success'),'목표 무게와 같으면 자동 성공');
 await q.waitForFunction(()=>!document.querySelector('.r2-mg'));
 check(await q.evaluate(()=>localStorage.getItem('brainpark-v2'))===OLD2,'테스트 화면 뒤에도 기존 brainpark-v2 그대로');
 check(!T.errs.length,'테스트 화면 오류 없음 '+T.errs.slice(0,3).join(' | '));await T.ctx.close();

 /* ================= 휴대폰 (테스트 설정) ================= */
 const M=await newApp(b,PORT,{ctx:await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,serviceWorkers:'block'})});const m=M.p;await testMode(m);await m.evaluate(()=>{window.__r2slow=true});
 await pickClass(m,'tao');await equipAll(m);await fight(m,['slime','goblin','skeleton']);await m.waitForTimeout(250);await shot(m,'24-mobile-battle');
 const ov=await m.evaluate(()=>{const over=document.documentElement.scrollWidth>innerWidth+1;const bs=[...document.querySelectorAll('.r2-skbar > *')].map(e=>e.getBoundingClientRect());
  let overlap=false;for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const a=bs[i],c=bs[j];if(a.left<c.right-1&&c.left<a.right-1&&a.top<c.bottom-1&&c.top<a.bottom-1)overlap=true}
  return {over,overlap,right:Math.max(...bs.map(x=>x.right))}});
 check(!ov.over&&!ov.overlap&&ov.right<=391,'휴대폰 세로: 가로 넘침·스킬 버튼 겹침 없음');
 await m.evaluate(()=>{window.__r2auto=false;window.__r2run=null});await m.click('button.r2-use[data-s="tao_lotus"]');await m.waitForSelector('#r2go');await m.click('#r2go');await m.waitForTimeout(200);await shot(m,'25-mobile-minigame');
 check(await m.evaluate(()=>{const r=document.querySelector('.r2-mgbox').getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1}),'휴대폰 미니게임 창이 화면 안');
 await m.evaluate(()=>{window.__r2auto=true;__r2run.finish('success')});
 await m.waitForSelector('.r2-def');const db=await m.evaluate(()=>{const r=document.querySelector('.r2-defbtn').getBoundingClientRect(),gz=document.querySelector('.r2-gauge').getBoundingClientRect(),ev=document.querySelector('.r2-zones .z-evade').getBoundingClientRect();return {bw:r.width,bh:r.height,inside:r.right<=innerWidth+1&&gz.right<=innerWidth+1,ev:ev.width}});
 check(db.bh>=44&&db.inside&&db.ev>=27,`휴대폰 방어: 버튼 ${Math.round(db.bw)}×${Math.round(db.bh)}, 완전 회피 구간 ${db.ev.toFixed(0)}px`);
 await m.tap('.r2-defbtn');await m.waitForSelector('.r2-defres');check(await m.evaluate(()=>__r2def.result&&__r2def.presses===1),'휴대폰 방어 버튼 터치 → 판정');
 await ready(m);await m.setViewportSize({width:844,height:390});await m.waitForTimeout(400);
 check(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'휴대폰 가로: 넘침 없음');
 check(!M.errs.length,'휴대폰 오류 없음 '+M.errs.slice(0,3).join(' | '));await M.ctx.close();
}catch(e){console.log('  ✗ 예외 '+(e&&e.stack||e).split('\n').filter(l=>!/\[2m/.test(l)).join('\n'));process.exitCode=1;
  try{for(const c of b.contexts())for(const pg of c.pages()){await pg.screenshot({path:'/tmp/p26/fail-'+Date.now()+'.png'});console.log(await pg.evaluate(()=>{const B=window.__r2battle&&window.__r2battle.B;return JSON.stringify({ph:B&&B.phase,mp:B&&B.player.mp,hp:B&&B.player.hp,msg:(document.getElementById('r2msg')||{}).textContent,cls:location.hash})}))}}catch(_){}}finally{await b.close();srv.kill()}
 if(process.exitCode!==1)done('rpg2-phase26-ui');else console.log('rpg2-phase26-ui: 실패')})();
