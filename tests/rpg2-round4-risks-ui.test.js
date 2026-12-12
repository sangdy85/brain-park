// 4차 2절 위험 후보 (Chromium, 실제 IndexedDB·Web Locks): 상자 개봉 잠금 전 읽기, 판매 골드·왕국 수입 기록 사이 강제 종료, 화면 요청의 전투 ID 확인
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');
const PORT=8871,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#diag`;
async function page(ctx,errs){const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);return p}
// 상자(또는 판매 가능 장비)가 생길 때까지 시험 API 로 전투
const PLAY=(p,until)=>p.evaluate(async until=>{const {L,LAB}=window.__lab;const B=window.BP2;const inB=d=>!!(d.labBattle&&!d.labBattle.end);
 for(let i=0;i<6000;i++){let d=LAB.read(L);
  if(until==='box'&&!inB(d)&&(d.drops||[]).some(x=>x&&x.bid&&!LAB.boxOpened(d,x.bid)))return true;
  if(until==='sell'){for(const x of d.drops||[])if(x&&x.bid&&!LAB.boxOpened(d,x.bid)){await LAB.openBox(L,x.bid);d=LAB.read(L)}
   if(!inB(d)&&d.bag.some(x=>x&&x.uid&&B.EQUIP_BAG.canSell(d,x.uid).ok))return true}
  if(!inB(d)){if(d.labBattle)await LAB.endBattle(L);d=LAB.read(L);if(d.labHunt&&d.labHunt.done||d.hp<=Math.ceil(B.STORE.maxHp(d)*0.3))await LAB.kingdom(L);await LAB.startBattle(L);continue}
  const v=LAB.battleView(L);if(v.B.phase==='player'){const sk=v.rec.skills.find(s=>s!==LAB.superId(d.cls)&&v.B.canUse(s).ok);await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},v.n,v.rec.bid)}else await LAB.act(L,{kind:'def',tier:'good'},v.n,v.rec.bid)}
 return false},until);
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({serviceWorkers:'block'});const p=await page(ctx,errs);await p.click('[data-c="archer"]');
 // ---- R2 상자 개봉: 잠금 대기 중 본 저장이 바뀜 (다른 창이 상자를 없앤 저장으로 되돌림) ----
 const R2=mode=>p.evaluate(async mode=>{const {L,LAB}=window.__lab;const LG=window.BP2.LEDGER;await L.ledger();const d=LAB.read(L);const x=d.drops.find(z=>z&&z.bid&&!LAB.boxOpened(d,z.bid));const n0=d.bag.length;
  // 3차 개봉 경로(재현용 사본): 잠금 전에 읽은 상자·직업으로 장비를 만든다
  const oldOpen=async bid=>{const env=await L.ledger();const d0=LAB.read(L);const dr=d0.drops.find(z=>z&&z.bid===bid);return LG.openBox(env,bid,b=>{const g=LAB.genBox(dr,b,d0.cls,L.opts);return g.ok?g.item:null})};
  let release;const held=new Promise(r=>release=r);let got;const lockP=navigator.locks.request('bp2lab-diag:brainpark-rpg2-save',()=>{got=true;return held});
  while(!got)await new Promise(r=>setTimeout(r,5));
  const op=mode==='old'?oldOpen(x.bid):LAB.openBox(L,x.bid);await new Promise(r=>setTimeout(r,150));   // 개봉은 잠금 전에 상자를 읽고 잠금을 기다림
  // 잠금을 쥔 다른 창: 상자가 없는 저장으로 바꿈
  const raw=JSON.parse(localStorage.getItem('bp2lab-diag:brainpark-rpg2-v1'));raw.drops=raw.drops.filter(z=>z.bid!==x.bid);
  window.BP2.STORE.saveSafe(L.ls,raw);release();await lockP;
  const r=await op;const d2=LAB.read(L);return {ok:r.ok,why:r.why,n0,n1:d2.bag.length,has:d2.bag.some(i=>i&&i.uid==='e:box:'+x.bid)}},mode);
 check(await PLAY(p,'box'),'상자 확보');const old=await R2('old');
 check(old.ok&&old.has,'R2 재현 (3차 경로): 잠금 대기 중 사라진 상자로도 장비 지급됨 '+JSON.stringify(old));
 check(await PLAY(p,'box'),'상자 다시 확보');const r2=await R2('new');
 check(!r2.ok&&!r2.has&&r2.n1===r2.n0,'R2 잠금 전 읽은 상자가 그 사이 사라지면 장비를 만들지 않음 '+JSON.stringify(r2));
 // ---- R3 판매: 원장 기록 뒤 본 저장 전 강제 종료 → 다시 열어 대조하면 골드와 왕국 수입 기록이 함께 ----
 check(await PLAY(p,'sell'),'판매할 장비 확보');
 const prep=await p.evaluate(()=>{const {L,LAB}=window.__lab;const B=window.BP2;const d=LAB.read(L);const w=new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));
  const it=d.bag.find(x=>x&&x.uid&&!w.has(x.uid)&&B.EQUIP_BAG.canSell(d,x.uid).ok);return {uid:it.uid,gold:d.gold,price:LAB.price(it)}});
 for(const step of ['pend-after','main-after']){
  const q=await page(ctx,errs);
  await q.evaluate(async([uid,step])=>{const {LAB}=window.__lab;const L2=LAB.open({prefix:'bp2lab-diag:',idbName:'brainpark-rpg2-lab-diag-ledger',hook:s=>{if(s===step){window.__hit=1;return new Promise(()=>{})}}});window.__pr=LAB.sell(L2,uid)},[prep.uid,step]);
  await q.waitForFunction(()=>window.__hit===1,null,{timeout:10000});await q.close({runBeforeUnload:false});
  await p.reload();await p.waitForFunction(()=>window.__labReady===true);
  const r3=await p.evaluate(async uid=>{const {L,LAB}=window.__lab;const env=await L.ledger();const rc=await window.BP2.LEDGER.reconcile(env,{full:true});const d=LAB.read(L);
   return {rc:rc.ok,gold:d.gold,gone:!d.bag.some(x=>x&&x.uid===uid),log:d.kingdom.log.filter(e=>e.id==='sell:'+uid).length}},prep.uid);
  check(r3.rc&&r3.gone&&r3.gold===prep.gold+prep.price&&r3.log===1,'R3 판매 중 강제 종료('+step+') → 골드 +'+prep.price+'·왕국 수입 기록 1건이 함께 '+JSON.stringify(r3));
  if(step==='pend-after'){/* 다음 단계 시험을 위해 같은 장비로 다시 할 수 없으므로 판매 가능 장비를 다시 준비 */
   check(await PLAY(p,'sell'),'판매할 장비 다시 확보');Object.assign(prep,await p.evaluate(()=>{const {L,LAB}=window.__lab;const B=window.BP2;const d=LAB.read(L);const w=new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));
    const it=d.bag.find(x=>x&&x.uid&&!w.has(x.uid)&&B.EQUIP_BAG.canSell(d,x.uid).ok);return {uid:it.uid,gold:d.gold,price:LAB.price(it)}}))}}
 // ---- R1 화면: 두 창, 한 창이 전투를 끝내고 다음 전투를 시작한 뒤 다른 창의 늦은 클릭 ----
 const A=p,Bp=await page(ctx,errs);
 await A.evaluate(async()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);if(d.labBattle){for(let i=0;i<300;i++){const v=LAB.battleView(L);if(!v||v.rec.end)break;if(v.B.phase==='player'){const sk=v.rec.skills.find(s=>s!==LAB.superId(d.cls)&&v.B.canUse(s).ok);await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},v.n,v.rec.bid)}else await LAB.act(L,{kind:'def',tier:'good'},v.n,v.rec.bid)}await LAB.endBattle(L)}await LAB.startBattle(L)});
 await Bp.reload();await Bp.waitForFunction(()=>window.__labReady===true);await Bp.waitForSelector('[data-s][data-m="success"]');   // B 창 화면: 1번 전투 1번 판정 버튼
 const bidB=await Bp.evaluate(()=>window.__lab.LAB.battleView(window.__lab.L).rec.bid);
 await A.evaluate(async()=>{const {L,LAB}=window.__lab;for(let i=0;i<300;i++){const v=LAB.battleView(L);if(!v||v.rec.end)break;const d=LAB.read(L);if(v.B.phase==='player'){const sk=v.rec.skills.find(s=>s!==LAB.superId(d.cls)&&v.B.canUse(s).ok);await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},v.n,v.rec.bid)}else await LAB.act(L,{kind:'def',tier:'good'},v.n,v.rec.bid)}const d=LAB.read(L);if(d.labHunt&&d.labHunt.done)await LAB.kingdom(L);await LAB.endBattle(L);await LAB.startBattle(L)});
 await Bp.evaluate(()=>{window.removeEventListener('storage',()=>{})});   // B 창은 다시 그리지 않은 채 옛 버튼을 누른다 (storage 이벤트가 늦게 오는 경우)
 const before=await A.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {bid:d.labBattle.bid,n:d.labBattle.acts.length}});
 const late=await Bp.evaluate(async b=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const sk=d.labBattle.skills.find(s=>s!==LAB.superId(d.cls));return LAB.act(L,{kind:'atk',skill:sk,mg:'success'},1,b).then(r=>({ok:r.ok,why:r.why}))},bidB);
 const after=await A.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {bid:d.labBattle.bid,n:d.labBattle.acts.length}});
 check(before.bid!==bidB&&!late.ok&&late.why==='stale-battle'&&after.n===before.n,'R1 화면: 이전 전투 화면의 늦은 클릭은 새 전투에 반영 안 됨 '+JSON.stringify({late,before,after}));
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' | '));
}catch(e){check(false,'예외 '+e.stack)}finally{await br.close();srv.kill();done('4차 위험 후보 (브라우저)')}})();
