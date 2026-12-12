// Phase 28.7-3A-1 수정 전후 성능 비교 (CI 단계 아님). 같은 스크립트를 수정 전 코드(작업 트리 e49e459)와 수정 뒤 코드에서 각각 돌린다.
// 판매 기록 1,000·5,000·10,000·50,000건 (가방 500, 개봉 0), Chromium 보통 CPU·4배 감속(CDP).
// 재는 것: 압축 사본 크기, 대조(세션 첫 번째·이후), 전체 검증, 판매·개봉, 공통 잠금 보유 시간, 같은 때 들어온 일반 저장 요청 대기, 시간 초과·트랜잭션 취소 처리.
// 가상 장비만 사용 (값은 의미 없는 고정 숫자).
const {chromium}=require('playwright');const U=require('./_util');const fs=require('fs');const LG=require('../rpg2/ledger.js');const ST=require('../rpg2/store.js');const RU=require('../rpg2/rules.js');
const PORT=+process.env.PORT||8966,OUT=process.env.OUT||'/tmp/perf2/out.json',LABEL=process.env.LABEL||'after',J=JSON.stringify;RU.setMode('test',{allSkills:true});
const SOLD=(process.env.SOLD||'1000,5000,10000,50000').split(',').map(Number),BAGN=500;
const hex=i=>i.toString(16).padStart(8,'0')+'0'.repeat(24);const uidS=i=>'e:k:'+hex(i);
const item=uid=>({uid,mv:1,slot:'top',cls:'mage',lv:12,grade:'legend',main:{stat:'def',v:123},opts:[{k:'sub',stat:'hp',v:45},{k:'sub',stat:'mp',v:12},{k:'extra',stat:'atk',v:7}],from:{src:'kill',mon:'goblinKing',key:'bmxini37y6kvk6e1:3',bid:null,at:1796973253407},sum:'0123abcd'});
function mainOf(n){const d=ST.defaults();ST.chooseClass(d,'mage',RU.cfg());d.led={v:1,sid:'f'.repeat(32),seq:n,last:null,h:'0',sold:LG.encodeIds(Array.from({length:n},(_,i)=>uidS(i)),'S'),opened:LG.encodeIds([],'O')};
 d.bag=Array.from({length:BAGN},(_,i)=>Object.assign(item(uidS(1e7+i)),{p:1234}));return d}
(async()=>{const out={label:LABEL,sizes:[],time:[],timeout:[]};
 for(const n of SOLD){const d=mainOf(n);out.sizes.push({sold:n,copy:d.led.sold.length,head:d.led.sold.slice(0,2),main:J(d).length})}
 const srv=await U.serve(PORT);const b=await chromium.launch();
 try{const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${PORT}/index.html#bptest`);
  await p.waitForFunction(()=>window.BP2&&BP2.SAVE);await p.addScriptTag({url:'/rpg2/ledger.js'});const cdp=await ctx.newCDPSession(p);
  for(const n of SOLD){
   await p.evaluate(async([n,mainJ])=>{const L=BP2.LEDGER;const DB='perf2';await new Promise(r=>{const q=indexedDB.deleteDatabase(DB);q.onsuccess=q.onerror=q.onblocked=()=>r()});
    const h=await L.open(indexedDB,DB);const sid='f'.repeat(32);const hex=i=>i.toString(16).padStart(8,'0')+'0'.repeat(24);let prev=L.GENESIS,seq=0;const recs=[];
    for(let i=0;i<n;i++){const uid='e:k:'+hex(i);const r={id:'sell:'+uid,seq:++seq,kind:'sell',sid,st:'done',uid,gold:1234,mv:1,item:null,at:1796973253407+i};r.sum=L.sumOf(r);r.h=L.chainOf(prev,r.sum);prev=r.h;recs.push(r)}
    for(let i=0;i<recs.length;i+=2000)await new Promise((ok,no)=>{const t=h.db.transaction(['rec'],'readwrite');const s=t.objectStore('rec');for(const r of recs.slice(i,i+2000))s.add(r);t.oncomplete=ok;t.onerror=()=>no(t.error)});
    await new Promise((ok,no)=>{const t=h.db.transaction(['meta'],'readwrite');t.objectStore('meta').put({k:'meta',v:1,sid,seq,last:recs.length?recs[recs.length-1].id:null,h:prev});t.oncomplete=ok;t.onerror=()=>no(t.error)});
    const d=JSON.parse(mainJ);d.led.seq=seq;d.led.last=recs.length?recs[recs.length-1].id:null;d.led.h=prev;localStorage.clear();BP2.STORE.saveSafe(localStorage,d);L.close(h)},[n,J(mainOf(n))]);
   for(const rate of [1,4]){await cdp.send('Emulation.setCPUThrottlingRate',{rate});
    const t=await p.evaluate(async()=>{const L=BP2.LEDGER,S=BP2.SAVE;const T=()=>performance.now();const med=a=>{a=a.slice().sort((x,y)=>x-y);return +a[a.length>>1].toFixed(1)},mx=a=>+Math.max(...a).toFixed(1);
     const hold=async f=>{S.stats.holdMax=0;const t0=T();const r=await f();return {ms:T()-t0,hold:S.stats.holdMax,r}};
     // 같은 때 들어온 일반 저장 요청(캐릭터 저장)의 대기: 정산 거래를 먼저 요청하고 바로 일반 저장을 요청
     const withProbe=async f=>{S.stats.holdMax=0;const t0=T();const a=f();await Promise.resolve();const t1=T();const pr=S.tx('perf-probe',dd=>{dd.perfProbe=(dd.perfProbe||0)+1;return true});const pv=await pr;const tw=T()-t1;const r=await a;return {ms:T()-t0,hold:S.stats.holdMax,wait:tw,probe:pv.ok,r}};
     const env={SAVE:S,idb:await L.open(indexedDB,'perf2'),state:null,price:it=>it.p||1234};
     const first=await withProbe(()=>L.reconcile(env));if(!first.r.ok)return {err:'first '+first.r.why};
     const fast=[],fastHold=[];for(let i=0;i<5;i++){const x=await hold(()=>L.reconcile(env));fast.push(x.ms);fastHold.push(x.hold);if(!x.r.ok)return {err:'fast '+x.r.why}}
     const full=[];for(let i=0;i<3;i++){const t0=T();const r=await L.fullVerify(env.idb,BP2.STORE.load(localStorage));full.push(T()-t0);if(!r.ok)return {err:'full '+JSON.stringify(r.bad.slice(0,2))}}
     const bag=BP2.STORE.load(localStorage).bag.slice(0,5).map(x=>x.uid);const sale=[],saleHold=[],saleWait=[];
     for(const u of bag){const x=await withProbe(()=>L.sell(env,u));sale.push(x.ms);saleHold.push(x.hold);saleWait.push(x.wait);if(!x.r.ok)return {err:'sell '+x.r.why}}
     const open=[],openHold=[];for(let i=0;i<3;i++){const bid='pf'+Date.now().toString(36)+i;const x=await hold(()=>L.openBox(env,bid,b=>({uid:'e:box:'+b,mv:1,slot:'top',main:{stat:'def',v:1},opts:[]})));open.push(x.ms);openHold.push(x.hold);if(!x.r.ok)return {err:'box '+x.r.why}}
     // 수정 뒤에만: 잠금 밖 사전 검증(preverify) 뒤 세션 첫 대조 (새 연결, 검증 기록 없음에서 시작)
     let pre=null;if(L.preverify){const e2={SAVE:S,idb:await L.open(indexedDB,'perf2'),state:null,price:it=>it.p||1234};const t0=T();const pv=await L.preverify(e2);const pvMs=T()-t0;
      const x=await withProbe(()=>L.reconcile(e2));pre={preverifyMs:+pvMs.toFixed(1),ok:pv.ok,reconcileMs:+x.ms.toFixed(1),hold:+x.hold.toFixed(1),probeWait:+x.wait.toFixed(1),how:x.r.verify};L.close(e2.idb)}
     L.close(env.idb);
     return {withPreverify:pre,firstReconcile:{ms:+first.ms.toFixed(1),hold:+first.hold.toFixed(1),probeWait:+(first.wait).toFixed(1)},fast:{p50:med(fast),max:mx(fast),holdMax:mx(fastHold)},full:{p50:med(full),max:mx(full)},
      sale:{p50:med(sale),max:mx(sale),holdMax:mx(saleHold),probeWaitP50:med(saleWait),probeWaitMax:mx(saleWait)},open:{p50:med(open),max:mx(open),holdMax:mx(openHold)}}});
    out.time.push({cpu:rate+'x',sold:n,...t});console.log(J({cpu:rate+'x',sold:n,...t}))}
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:1})}
  // 시간 초과·트랜잭션 취소 처리: 쓰기 트랜잭션을 연 채 400ms 머무는 거래를 150ms 에 시간 초과시킨다 (실제 IDB, 결과 전달만 지연)
  for(const rate of [1,4]){await cdp.send('Emulation.setCPUThrottlingRate',{rate});
   const r=await p.evaluate(async()=>{const S=BP2.SAVE;const T=()=>performance.now();const DB='perf2-to';await new Promise(r=>{const q=indexedDB.deleteDatabase(DB);q.onsuccess=q.onerror=q.onblocked=()=>r()});
    const h=await BP2.LEDGER.open(indexedDB,DB);let wrote=null,released=null;const t0=T();
    const res=await S.settle('perf-timeout',async ctx=>{const t=h.db.transaction(['rec'],'readwrite');t.addEventListener('complete',()=>{wrote={at:T()-t0,afterRelease:released!=null}});t.addEventListener('abort',()=>{wrote={aborted:true,at:T()-t0,afterRelease:released!=null}});if(ctx.track)ctx.track(t);const s=t.objectStore('rec');const t1=T();
      const spin=()=>{try{if(T()-t1>400){s.put({id:'x',seq:1,st:'done'});return}const q=s.get('none');q.onsuccess=spin;q.onerror=()=>{}}catch(e){}};spin();await new Promise(()=>{})},{timeoutMs:150});
    released=T()-t0;const probeT=T();const pv=await S.tx('perf-probe',dd=>true);const probe=T()-probeT;await new Promise(r=>setTimeout(r,700));
    const c=await new Promise(r=>{const q=h.db.transaction(['rec']).objectStore('rec').count();q.onsuccess=()=>r(q.result)});BP2.LEDGER.close(h);
    return {why:res.why,returnedMs:+released.toFixed(1),tx:wrote,recordsWritten:c,probeWaitAfter:+probe.toFixed(1),drained:S.stats.drained||0,aborted:S.stats.drainAborted||0}});
   out.timeout.push({cpu:rate+'x',...r});console.log('TIMEOUT '+J({cpu:rate+'x',...r}))}
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1})}finally{await b.close();srv.kill()}
 fs.mkdirSync(require('path').dirname(OUT),{recursive:true});fs.writeFileSync(OUT,J(out,null,1));out.sizes.forEach(z=>console.log('SIZE '+J(z)))})();
