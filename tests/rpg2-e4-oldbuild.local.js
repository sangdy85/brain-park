// 3차 E4: 실제 예전 빌드(운영 main 3286b29)의 저장 코드와 새 빌드(원장·시험 환경)가 같은 저장을 동시에 쓰는 경우 — Chromium, 같은 출처
// 예전 빌드 파일은 git 기록에서 꺼내 임시 폴더(old/)에 둔다. git 기록이 필요해 CI(얕은 checkout)에서는 돌리지 않고 로컬 검사로 둔다.
// 예전 코드는 시험 이름 공간(bp2lab:)으로 옮긴 localStorage 를 받아 같은 키를 쓴다 (ST.load/ST.save 는 ls 를 인자로 받는 실제 예전 함수).
const {chromium}=require('playwright');const {serve,check,done,ROOT}=require('./_util');
const fs=require('fs'),path=require('path'),os=require('os'),{execSync}=require('child_process');
const OLD=process.env.E4_OLD||'3286b29';const PORT=8851;
function mkRoot(){const r=fs.mkdtempSync(path.join(os.tmpdir(),'e4-'));
 for(const f of ['index.html','lab','rpg2','assets'])if(fs.existsSync(path.join(ROOT,f)))fs.symlinkSync(path.join(ROOT,f),path.join(r,f));
 fs.mkdirSync(path.join(r,'old/rpg2'),{recursive:true});
 for(const f of ['rng','rules','data','mana','store'])fs.writeFileSync(path.join(r,'old/rpg2',f+'.js'),execSync(`git show ${OLD}:rpg2/${f}.js`,{cwd:ROOT}));
 fs.writeFileSync(path.join(r,'old/e4.html'),`<!DOCTYPE html><meta charset="utf-8"><title>old</title>
<script src="rpg2/rng.js"></script><script src="rpg2/rules.js"></script><script src="rpg2/data.js"></script><script src="rpg2/mana.js"></script><script src="rpg2/store.js"></script>
<script>const ls=localStorage,P='bp2lab-diag:';window.NS={getItem:k=>ls.getItem(P+k),setItem:(k,v)=>ls.setItem(P+k,v),removeItem:k=>ls.removeItem(P+k)};
// 예전 ui.js 와 같은 방식: 메모리의 G 를 불러 두었다가 나중에 통째로 저장
window.G=null;window.oldLoad=()=>{window.G=BP2.STORE.load(NS);return {gold:G.gold,bag:(G.bag||[]).length,led:!!G.led}};window.oldSave=()=>BP2.STORE.save(NS,window.G);
window.oldPay=(k,g)=>{const r=BP2.STORE.pay?BP2.STORE.pay(G,k,{gold:g}):null;return r};window.ready=true</script>`);
 return r}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const root=mkRoot();const srv=await serve(PORT,root);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({serviceWorkers:'block'});
 const B=await ctx.newPage();B.on('pageerror',e=>errs.push('B '+e.message));
 await B.goto(`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#diag`);await B.waitForFunction(()=>window.__labReady===true);
 await B.click('[data-c="sword"]');
 // 판매 가능한 장비가 생기고 전투가 끝날 때까지
 const got=await B.evaluate(async()=>{const {L,LAB}=window.__lab;const X=window.BP2;const inB=d=>!!(d.labBattle&&!d.labBattle.end);
  const worn=d=>new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));
  for(let i=0;i<8000;i++){let d=LAB.read(L);for(const x of d.drops||[])if(x&&x.bid&&!LAB.boxOpened(d,x.bid)){await LAB.openBox(L,x.bid);d=LAB.read(L)}
   const it=!inB(d)&&d.bag.find(x=>x&&x.uid&&!worn(d).has(x.uid)&&X.EQUIP_BAG.canSell(d,x.uid).ok);if(it){if(d.labBattle)await LAB.endBattle(L);return it.uid}
   if(!inB(d)){if(d.labBattle)await LAB.endBattle(L);d=LAB.read(L);if(d.labHunt&&d.labHunt.done||d.hp<=Math.ceil(X.STORE.maxHp(d)*0.3))await LAB.kingdom(L);await LAB.startBattle(L);continue}
   const v=LAB.battleView(L);if(v.B.phase==='player'){const sk=v.rec.skills.find(s=>s!==LAB.superId(d.cls)&&v.B.canUse(s).ok)||v.rec.skills[0];await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},v.n,v.rec.bid)}else await LAB.act(L,{kind:'def',tier:'good'},v.n,v.rec.bid)}
  return null});
 check(!!got,'새 빌드: 판매할 장비 확보');
 const A=await ctx.newPage();A.on('pageerror',e=>errs.push('A '+e.message));await A.goto(`http://127.0.0.1:${PORT}/old/e4.html`);await A.waitForFunction(()=>window.ready);
 const st=()=>B.evaluate(u=>{const {L,LAB}=window.__lab;const r=window.BP2.STORE.loadSafe(L.ls,{noWrite:true});const d=r.d;return {status:r.status,gold:d&&d.gold,has:!!(d&&d.bag.some(x=>x&&x.uid===u)),seq:d&&d.led&&d.led.seq}},got);
 const s0=await st();
 // 1) 예전 탭이 판매 전 상태를 메모리에 들고 있음 → 새 탭 판매 → 예전 탭이 묵은 상태 저장 (잃어버린 갱신)
 const a0=await A.evaluate(()=>window.oldLoad());check(a0.led&&a0.bag>=1,'예전 빌드 load: 새 필드(led) 를 지우지 않고 읽음 '+JSON.stringify(a0));
 const sell=await B.evaluate(u=>window.__lab.LAB.sell(window.__lab.L,u).then(r=>({ok:r.ok,why:r.why,gold:r.rec&&r.rec.gold})),got);
 const s1=await st();check(sell.ok&&!s1.has&&s1.gold===s0.gold+sell.gold,'새 빌드 판매 반영 ('+s0.gold+'→'+s1.gold+')');
 const ok=await A.evaluate(()=>window.oldSave());const s2=await st();console.log('  · 예전 저장 직후 새 빌드 읽기 상태:',s2.status,'led.seq',s1.seq,'→',s2.seq);
 check(ok&&s2.has&&s2.gold===s0.gold,'예전 빌드 묵은 저장: 판매 전 상태로 덮어씀 (잠금을 모르는 예전 코드의 실제 동작) status='+s2.status);
 // 새 빌드가 대조하면 판매를 다시 반영 (장비 부활·골드 중복 없음)
 const rc=await B.evaluate(async()=>{const {L}=window.__lab;const env=await L.ledger();const r=await window.BP2.LEDGER.reconcile(env,{full:true});return {ok:r.ok,state:r.state,why:r.why}});
 const s3=await st();check(rc.ok&&!s3.has&&s3.gold===s1.gold,'대조 뒤 판매 다시 반영: 장비 없음, 골드 '+s3.gold+'='+s1.gold+' '+JSON.stringify(rc));
 const again=await B.evaluate(u=>window.__lab.LAB.sell(window.__lab.L,u).then(r=>({ok:r.ok,why:r.why})),got);const s4=await st();
 check(!(again.ok&&s4.gold!==s3.gold),'같은 장비 다시 판매해도 골드 중복 없음 '+JSON.stringify(again)+' '+s4.gold);
 // 2) 예전 탭이 판매 뒤 상태를 새로 불러 골드를 더해 저장 → 원장 필드 유지, 대조 정상
 const a1=await A.evaluate(()=>{const r=window.oldLoad();window.G.gold+=5;return Object.assign(r,{saved:window.oldSave()})});
 const rc2=await B.evaluate(async()=>{const {L}=window.__lab;const env=await L.ledger();const r=await window.BP2.LEDGER.reconcile(env,{full:true});return {ok:r.ok,state:r.state,why:r.why}});
 const s5=await st();check(a1.saved&&rc2.ok&&s5.gold===s3.gold+5&&!s5.has,'예전 빌드가 최신 상태에 골드 +5 저장: 원장 유지, 대조 정상, 골드 '+s5.gold+' '+JSON.stringify(rc2));
 // 3) 예전 코드가 시험용 초필살기 스킬을 모르는 경우: 보유 목록에서 빠지는지 (시험 환경에만 있는 스킬)
 const own=await B.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return {owned:d.owned,skills:d.skills,sg:d.sg&&d.sg.v,job:!!d.job,lab:d.lab}});
 console.log('  · 예전 저장 뒤 보유 스킬:',JSON.stringify(own.owned),'장착:',JSON.stringify(own.skills));check(own.lab===true&&own.sg===2&&own.job,'예전 빌드 저장 뒤에도 시험 표시·게이지 v2·직업 기록 유지 '+JSON.stringify(own));
 // 4) 판매 직후 같은 순간 예전 탭 저장 경합 (잠금 밖 덮어쓰기) 20회: 대조 뒤 장비 부활·골드 중복 0
 let bad=0,runs=0;
 for(let i=0;i<20;i++){const u=await B.evaluate(async()=>{const {L,LAB}=window.__lab;const X=window.BP2;
   for(let k=0;k<4000;k++){let d=LAB.read(L);for(const x of d.drops||[])if(x&&x.bid&&!LAB.boxOpened(d,x.bid)){await LAB.openBox(L,x.bid);d=LAB.read(L)}
    const w=new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));const inB=!!(d.labBattle&&!d.labBattle.end);const it=!inB&&d.bag.find(x=>x&&x.uid&&!w.has(x.uid)&&X.EQUIP_BAG.canSell(d,x.uid).ok);if(it)return it.uid;
    if(!inB){if(d.labBattle)await LAB.endBattle(L);d=LAB.read(L);if(d.labHunt&&d.labHunt.done||d.hp<=Math.ceil(X.STORE.maxHp(d)*0.3))await LAB.kingdom(L);await LAB.startBattle(L);continue}
    const v=LAB.battleView(L);if(v.B.phase==='player'){const sk=v.rec.skills.find(s=>s!==LAB.superId(d.cls)&&v.B.canUse(s).ok)||v.rec.skills[0];await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},v.n,v.rec.bid)}else await LAB.act(L,{kind:'def',tier:'good'},v.n,v.rec.bid)}return null});
  if(!u)break;runs++;
  await A.evaluate(()=>window.oldLoad());const g0=(await st()).gold;
  const [r1]=await Promise.all([B.evaluate(x=>window.__lab.LAB.sell(window.__lab.L,x).then(r=>({ok:r.ok,gold:r.rec&&r.rec.gold})),u),A.evaluate(ms=>new Promise(res=>setTimeout(()=>res(window.oldSave()),ms)),i%5)]);
  await B.evaluate(async()=>{const {L}=window.__lab;const env=await L.ledger();await window.BP2.LEDGER.reconcile(env,{full:true})});
  const s=await B.evaluate(x=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return {has:d.bag.some(y=>y&&y.uid===x),gold:d.gold}},u);
  if(r1.ok&&(s.has||s.gold!==g0+r1.gold))bad++;if(!r1.ok&&s.gold!==g0)bad++}
 check(runs>=10&&bad===0,'경합 '+runs+'회: 대조 뒤 장비 부활·골드 어긋남 '+bad+'회');
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' | '));
}catch(e){check(false,'예외 '+e.stack)}
finally{await br.close();srv.kill();fs.rmSync(root,{recursive:true,force:true});done('E4 예전 빌드 동시 저장')}})();
