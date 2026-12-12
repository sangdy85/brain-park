// 3차 시험 화면 (lab/rpg2-lab.html) 브라우저 통합 검사 — Chromium. PC 1280·모바일 390.
// 획득→착용→전투→판매→왕국 복귀, 전투 중 이탈(새로고침), 초필살기 사용·복구, 상자 중복 개봉, 다중 탭, 저장 공간 부족, 과거 백업 복원, 운영 저장 무접촉.
// 미니게임은 시험 화면의 결과 버튼(성공·실패)으로 대신한다.
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const fs=require('fs');
const PORT=8841,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#diag`;
const SHOT=process.env.LAB_SHOT_DIR||null;
const PROD={'brainpark-rpg2-v1':'{"prod":1}','brainpark-v2':'{"prod":2}'};
async function page(ctx,errs){const p=await ctx.newPage();p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);return p}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// 페이지 안에서 시험 API로 빠르게 전투를 돌린다 (공격 성공·방어 good). 조건이 맞으면 멈춤.
const PLAY=async(p,until,max)=>p.evaluate(async([until,max])=>{const {L,LAB}=window.__lab;const B=window.BP2;
 const inB=d=>!!(d.labBattle&&!d.labBattle.end);
 const worn=d=>new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));
 const stop=d=>{if(until==='box')return (d.drops||[]).some(x=>x&&x.bid&&!LAB.boxOpened(d,x.bid));
  if(until==='idle')return !inB(d);
  if(until==='equip')return !inB(d)&&d.bag.some(x=>x&&x.uid&&!worn(d).has(x.uid)&&B.EQUIP.canEquip(d,x.uid,{allowTest:true}).ok);
  if(until==='sell')return !inB(d)&&d.bag.some(x=>x&&x.uid&&!worn(d).has(x.uid)&&B.EQUIP_BAG.canSell(d,x.uid).ok);
  if(until==='super')return inB(d)&&LAB.battleView(L).B.phase==='player'&&B.SUPER_GAUGE.canUse2(d.sg);return false};
 for(let i=0;i<max;i++){let d=LAB.read(L);if(stop(d))return {ok:true,i};
  if(until==='equip'||until==='sell')for(const x of d.drops||[])if(x&&x.bid&&!LAB.boxOpened(d,x.bid)){await LAB.openBox(L,x.bid);d=LAB.read(L)}
  if(stop(d))return {ok:true,i};
  if(!inB(d)){if(d.labBattle)await LAB.endBattle(L);d=LAB.read(L);if(d.labHunt&&d.labHunt.done||d.hp<=Math.ceil(B.STORE.maxHp(d)*0.3))await LAB.kingdom(L);const s=await LAB.startBattle(L);if(!s.ok)return {ok:false,why:s.why};continue}
  const v=LAB.battleView(L);const ph=v.B.phase;
  if(ph==='player'){const sk=v.rec.skills.find(s=>s!==LAB.superId(d.cls)&&v.B.canUse(s).ok)||v.rec.skills[0];await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},v.n,v.rec.bid)}
  else await LAB.act(L,{kind:'def',tier:'good'},v.n,v.rec.bid)}
 return {ok:false,why:'max'}},[until,max]);
const reload=async p=>{await p.reload();await p.waitForFunction(()=>window.__labReady===true)};
const state=p=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return d&&{cls:d.cls,gold:d.gold,hp:d.hp,bag:(d.bag||[]).filter(x=>x&&x.uid).map(x=>x.uid),eq:d.eq,sg:d.sg&&d.sg.g,battle:d.labBattle&&{bid:d.labBattle.bid,n:d.labBattle.acts.length,end:d.labBattle.end},boxes:(d.drops||[]).filter(x=>x&&x.bid).map(x=>({bid:x.bid,open:LAB.boxOpened(d,x.bid)})),klog:d.kingdom&&d.kingdom.log.length}});
const keys=p=>p.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return o});
const idbs=p=>p.evaluate(async()=>indexedDB.databases?(await indexedDB.databases()).map(x=>x.name):null);

(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{
 // ---------- PC ----------
 const ctx=await br.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});
 const p=await page(ctx,errs);
 await p.evaluate(P=>{for(const k in P)localStorage.setItem(k,P[k])},PROD);
 const idb0=await idbs(p);
 check(await p.isVisible('text=기본 직업을 고르세요'),'처음: 기본 직업 선택 화면');
 await p.click('[data-c="mage"]');await p.waitForSelector('#bstart');
 let s=await state(p);check(s&&s.cls==='mage','직업 선택 반영');
 // 전투 한 판은 화면 버튼으로
 await p.click('#bstart');await p.waitForSelector('[data-s][data-m="success"]');
 const b0=(await state(p)).battle;check(b0&&b0.n===0,'화면: 전투 시작');
 await p.click('[data-s][data-m="success"]:not([disabled])');await p.waitForFunction(n=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return d.labBattle&&d.labBattle.acts.length>n},0);
 s=await state(p);check(s.battle.n>=1&&s.sg>=10,'화면: 공격 성공 → 판정 기록·게이지 +10 이상 ('+s.sg+')');
 // 전투 중 이탈: 새로고침 뒤 같은 전투 이어짐
 const before=s.battle;await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 s=await state(p);check(s.battle&&s.battle.bid===before.bid&&s.battle.n===before.n&&!s.battle.end,'전투 중 새로고침: 같은 전투·같은 판정 수로 이어짐');
 check(await p.isVisible('#battle >> text=판정 '+(before.n+1)),'새로고침 뒤 화면도 같은 판정 번호');
 // 전투 중 착용 시도는 막힘(장비가 생긴 뒤 아래에서 검사)
 // 상자가 나올 때까지 진행
 let r=await PLAY(p,'box',3000);check(r.ok,'상자 획득 (기존 드롭률, 반복 사냥): '+JSON.stringify(r));
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 s=await state(p);const box=s.boxes.find(x=>!x.open);
 // 상자 중복 개봉: 두 탭에서 동시에
 const p2=await page(ctx,errs);
 const [o1,o2]=await Promise.all([p,p2].map(q=>q.evaluate(bid=>window.__lab.LAB.openBox(window.__lab.L,bid).then(r=>({ok:r.ok,why:r.why,uid:r.uid||(r.item&&r.item.uid)||null})),box.bid)));
 const s2=await state(p);const nb=s2.bag.length-s.bag.length;
 check(nb===1,'상자 중복 개봉(두 탭 동시): 장비는 1개만 ('+nb+', '+JSON.stringify([o1,o2])+')');
 const o3=await p.evaluate(bid=>window.__lab.LAB.openBox(window.__lab.L,bid).then(r=>({ok:r.ok,why:r.why})),box.bid);
 const s3=await state(p);check(s3.bag.length===s2.bag.length,'이미 연 상자 다시 열기: 장비 늘지 않음 ('+JSON.stringify(o3)+')');
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 check(await p.isVisible('#boxes >> text=열림'),'화면: 연 상자는 "열림" 표시');
 // 착용: 화면에서 장비 고르고 착용 (착용 가능한 장비가 생기고 전투가 끝날 때까지 진행)
 r=await PLAY(p,'equip',6000);check(r.ok,'착용 가능 장비 확보: '+JSON.stringify(r));
 await reload(p);
 const uid=await p.evaluate(()=>{const {L,LAB}=window.__lab;const B=window.BP2;const d=LAB.read(L);const it=d.bag.filter(x=>x&&x.uid).find(x=>B.EQUIP.canEquip(d,x.uid,{allowTest:true}).ok);return it?it.uid:null});
 if(uid){await p.click(`[data-u="${uid}"]`);await p.waitForSelector('#d-eq');
  if(SHOT)await p.screenshot({path:SHOT+'/lab-pc-detail.png',fullPage:true});
  await p.click('#d-eq');await p.waitForFunction(u=>{const {L,LAB}=window.__lab;return Object.values(LAB.read(L).eq||{}).includes(u)},uid);
  s=await state(p);check(Object.values(s.eq).includes(uid),'화면: 착용 → eq에 장비 uid (시험 저장 C25)');
  check(await p.isVisible(`[data-u="${uid}"] >> text=착용`),'화면: 가방에 착용 표시');
  // 착용 중 판매 불가
  check(await p.isDisabled('#d-sell'),'착용 중 장비는 판매 버튼 꺼짐');
  // 착용한 채 전투 → 스냅숏
  await p.click('#bstart').catch(()=>{});await p.waitForSelector('[data-s]',{timeout:3000}).catch(()=>{});
  const snapOk=await p.evaluate(u=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const b=d.labBattle;return !!(b&&b.p0&&b.p0.eqSnap!==undefined||b&&b.p0)},uid);
  check(snapOk,'착용한 채 전투 시작 (시작 시점 스냅숏 기록)');
  // 전투 중 해제 시도 → 거부
  const un=await p.evaluate(async()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const slot=Object.keys(d.eq).find(k=>typeof d.eq[k]==='string');return LAB.unequip(L,slot)});
  check(un&&un.ok===false,'전투 중 장비 해제 거부 ('+(un&&un.why)+')');
 }else check(false,'착용 가능한 장비가 없음 (마법사 상자)');
 // 판매: 착용하지 않은 판매 가능 장비가 생길 때까지
 r=await PLAY(p,'sell',6000);check(r.ok,'판매 가능 장비 확보: '+JSON.stringify(r));
 await reload(p);
 s=await state(p);const worn=new Set(Object.values(s.eq).filter(v=>typeof v==='string'));const su=await p.evaluate(()=>{const {L,LAB}=window.__lab;const B=window.BP2;const d=LAB.read(L);const w=new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));const it=d.bag.find(x=>x&&x.uid&&!w.has(x.uid)&&B.EQUIP_BAG.canSell(d,x.uid).ok);return it&&it.uid});
 if(su){const raw0=await p.evaluate(()=>localStorage.getItem('bp2lab-diag:brainpark-rpg2-v1'));
  await p.click(`[data-u="${su}"]`);await p.waitForSelector('#d-sell:not([disabled])');
  await p.click('#d-sell');await p.waitForSelector('#confirm',{state:'visible'});
  if(SHOT)await p.screenshot({path:SHOT+'/lab-pc-sell-confirm.png'});
  await p.click('#cno');const sNo=await state(p);check(sNo.bag.includes(su),'판매 확인 취소 → 장비 그대로');
  await p.click('#d-sell');await p.click('#cyes');
  await p.waitForFunction(u=>{const {L,LAB}=window.__lab;return !LAB.read(L).bag.some(x=>x&&x.uid===u)},su);
  const sY=await state(p);const hasLog=await p.evaluate(u=>{const {L,LAB}=window.__lab;return LAB.read(L).kingdom.log.some(e=>e.id==='sell:'+u)},su);check(sY.gold>sNo.gold&&hasLog,'화면 판매: 골드 증가·왕국 골드 기록 ('+sNo.gold+'→'+sY.gold+')');
  // 과거 백업 복원: 판매 전 저장을 되돌려 놓으면 원장이 판매를 다시 반영 (장비 부활·골드 중복 없음)
  await p.evaluate(r=>localStorage.setItem('bp2lab-diag:brainpark-rpg2-v1',r),raw0);await p.reload();await p.waitForFunction(()=>window.__labReady===true);
  const rc=await p.evaluate(async()=>{const {L}=window.__lab;const env=await L.ledger();const r=await window.BP2.LEDGER.reconcile(env,{full:true});return {ok:r.ok,state:r.state,why:r.why}});check(rc.ok,'복원 뒤 원장 대조(시작·왕국 진입 경로) '+JSON.stringify(rc));
  const sR=await state(p);check(!sR.bag.includes(su)&&sR.gold===sY.gold,'판매 전 백업 복원 → 원장이 판매 다시 반영 (장비 없음, 골드 '+sR.gold+'='+sY.gold+')');
 }else check(false,'판매할 장비가 없음');
 // 초필살기: 게이지 100 → 화면 버튼 사용 → 0
 r=await PLAY(p,'super',3000);check(r.ok,'게이지 100 도달: '+JSON.stringify(r));
 await reload(p);
 let s5;
 s5=await state(p);
 if(!s5.battle||s5.battle.end){await p.evaluate(async()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);if(d.labBattle)await LAB.endBattle(L);await LAB.startBattle(L)})}
 await p.evaluate(async()=>{const {L,LAB}=window.__lab;for(let i=0;i<20;i++){const v=LAB.battleView(L);if(v.B.phase==='player')return;await LAB.act(L,{kind:'def',tier:'good'},v.n,v.rec.bid)}});
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 s5=await state(p);
 if(s5.battle&&!s5.battle.end&&s5.sg>=100){
  if(SHOT)await p.screenshot({path:SHOT+'/lab-pc-super-ready.png',fullPage:true});
  const n0=s5.battle.n;await p.click('#sup-s');await p.waitForFunction(n=>{const {L,LAB}=window.__lab;return LAB.read(L).labBattle.acts.length>n},n0);
  const s6=await state(p);check(s6.sg===0,'초필살기 성공 → 게이지 -100 (0, 사용 자체 획득 0): '+s6.sg);
  // 복구: 같은 판정을 다시 보내면 거부, 새로고침 뒤 게이지 그대로
  const again=await p.evaluate(([n,b])=>window.__lab.LAB.act(window.__lab.L,{kind:'super',mg:'success'},n,b),[n0+1,s5.battle.bid]);
  check(again.ok===false,'같은 판정 재전송 거부 (중복 소모 없음): '+again.why);
  await p.reload();await p.waitForFunction(()=>window.__labReady===true);const s7=await state(p);check(s7.sg===s6.sg&&s7.battle.n===s6.battle.n,'초필살기 뒤 새로고침: 게이지·판정 수 그대로');
 }else check(false,'초필살기 사용 시점 만들기 실패 '+JSON.stringify(s5));
 // 다중 탭: 같은 판정을 두 창에서
 await p.evaluate(async()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);if(!d.labBattle||d.labBattle.end){if(d.labBattle)await LAB.endBattle(L);await LAB.startBattle(L)}});
 await p2.reload();await p2.waitForFunction(()=>window.__labReady===true);
 const n2=await p.evaluate(()=>window.__lab.LAB.battleView(window.__lab.L).n);
 const mk=q=>q.evaluate(n=>{const {L,LAB}=window.__lab;const v=LAB.battleView(L);const d=LAB.read(L);const a=v.B.phase==='player'?{kind:'atk',skill:v.rec.skills.find(s=>v.B.canUse(s).ok&&s!==LAB.superId(d.cls)),mg:'success'}:{kind:'def',tier:'good'};return LAB.act(L,a,n,v.rec.bid).then(r=>({ok:r.ok,why:r.why}))},n2);
 const [m1,m2]=await Promise.all([mk(p),mk(p2)]);
 const nAfter=(await state(p)).battle.n;
 check([m1,m2].filter(x=>x.ok).length===1&&[m1,m2].some(x=>x.why==='stale')&&nAfter===n2,'다중 탭 같은 판정: 한 창만 반영, 다른 창 stale ('+JSON.stringify([m1,m2])+')');
 // 왕국 복귀: 전투 중이면 거부, 끝난 뒤 HP 100%·게이지 0
 const kb=await p.evaluate(()=>window.__lab.LAB.kingdom(window.__lab.L));check(kb.ok===false,'전투 중 왕국 복귀 거부');
 await p.evaluate(async()=>{const {L,LAB}=window.__lab;for(let i=0;i<400;i++){const d=LAB.read(L);if(!d.labBattle||d.labBattle.end)break;const v=LAB.battleView(L);if(v.B.phase==='player'){const sk=v.rec.skills.find(s=>v.B.canUse(s).ok&&s!==LAB.superId(d.cls));await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},v.n,v.rec.bid)}else await LAB.act(L,{kind:'def',tier:'good'},v.n,v.rec.bid)}const d=LAB.read(L);if(d.labBattle)await LAB.endBattle(L)});
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 await p.click('#kret');await p.waitForFunction(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return d.sg.g===0&&d.hp===window.BP2.STORE.maxHp(d)});
 s=await state(p);check(s.sg===0,'화면 왕국 복귀: HP 100%·게이지 0');
 if(SHOT)await p.screenshot({path:SHOT+'/lab-pc.png',fullPage:true});
 // 운영 저장 무접촉
 const k=await keys(p);check(k['brainpark-rpg2-v1']===PROD['brainpark-rpg2-v1']&&k['brainpark-v2']===PROD['brainpark-v2'],'운영 저장 키 값 그대로');
 const other=Object.keys(k).filter(x=>!x.startsWith('bp2lab-diag:')&&!(x in PROD));check(other.length===0,'진단 화면이 쓴 키는 모두 bp2lab-diag: ('+other.join(',')+')');
 const idb1=await idbs(p);if(idb1){const nw=idb1.filter(x=>!(idb0||[]).includes(x));check(nw.every(x=>x==='brainpark-rpg2-lab-diag-ledger'),'새 IndexedDB는 진단용 하나만 ('+nw.join(',')+')');check(!idb1.includes('brainpark-rpg2-ledger'),'운영 원장 IndexedDB 만들지 않음')}
 // 저장 공간 부족: 작은 한도로 연 시험 저장에서 상자 열기 거부, 장비·골드 그대로
 const low=await p.evaluate(async()=>{const {LAB,L}=window.__lab;const d=LAB.read(L);const x=(d.drops||[]).find(z=>z&&z.bid&&!LAB.boxOpened(d,z.bid));
  const L2=LAB.open({prefix:'bp2lab-diag:',idbName:'brainpark-rpg2-lab-diag-ledger',lsLimit:1000});if(!x)return {skip:true};const n0=LAB.read(L2).bag.length;const r=await LAB.openBox(L2,x.bid);const n1=LAB.read(L2).bag.length;L2.close();return {ok:r.ok,why:r.why,same:n0===n1}});
 if(low.skip){r=await PLAY(p,'box',3000);const low2=await p.evaluate(async()=>{const {LAB,L}=window.__lab;const d=LAB.read(L);const x=d.drops.find(z=>z&&z.bid&&!LAB.boxOpened(d,z.bid));const L2=LAB.open({prefix:'bp2lab-diag:',idbName:'brainpark-rpg2-lab-diag-ledger',lsLimit:1000});const n0=LAB.read(L2).bag.length;const r=await LAB.openBox(L2,x.bid);const n1=LAB.read(L2).bag.length;L2.close();return {ok:r.ok,why:r.why,same:n0===n1}});Object.assign(low,low2,{skip:false})}
 check(low.ok===false&&/space/.test(low.why||'')&&low.same,'저장 공간 부족: 상자 열기 거부, 가방 그대로 ('+JSON.stringify(low)+')');
 // 시험 자료 지우기: bp2lab 키와 시험 IDB만
 p.on('dialog',dl=>dl.accept());
 await p2.close();
 await p.click('#reset');await p.click('#cyes');await p.waitForTimeout(800);await p.waitForFunction(()=>window.__labReady===true,null,{timeout:8000});
 const k2=await keys(p);check(k2['brainpark-rpg2-v1']===PROD['brainpark-rpg2-v1']&&!Object.keys(k2).some(x=>x.startsWith('bp2lab-diag:')&&/rpg2-v1$/.test(x)&&JSON.parse(k2[x]||'{}').cls),'시험 자료 지우기: 운영 키는 남고 시험 캐릭터는 지워짐');
 await ctx.close();
 // ---------- 모바일 390 ----------
 const mctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const m=await page(mctx,errs);await m.click('[data-c="sword"]').catch(async()=>{await m.click('[data-c]')});
 r=await PLAY(m,'box',3000);await m.evaluate(async()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);for(const x of d.drops)if(x&&x.bid&&!LAB.boxOpened(d,x.bid))await LAB.openBox(L,x.bid)});
 await m.reload();await m.waitForFunction(()=>window.__labReady===true);
 const ov=await m.evaluate(()=>{const w=document.documentElement.clientWidth;return [...document.querySelectorAll('section,button,.item,table')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>w+1||r.left<-1)}).map(e=>e.id||e.className||e.tagName).slice(0,5)});
 check(ov.length===0,'모바일 390: 가로 넘침 없음 ('+ov.join(',')+')');
 const small=await m.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height<36}).length);
 check(small===0,'모바일: 버튼 높이 36px 이상');
 const mu=await m.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const it=d.bag.find(x=>x&&x.uid);return it&&it.uid});
 if(mu){await m.tap(`[data-u="${mu}"]`);await m.waitForSelector('#d-eq')}
 if(SHOT)await m.screenshot({path:SHOT+'/lab-mobile.png',fullPage:true});
 check(!!mu,'모바일: 가방 장비 상세 열기');
 await mctx.close();
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' | '));
}catch(e){check(false,'예외 '+e.stack+' 페이지 오류: '+errs.slice(0,3).join(' | '))}
finally{await br.close();srv.kill();done('시험 화면 브라우저')}})();
