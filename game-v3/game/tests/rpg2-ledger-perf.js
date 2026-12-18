// Phase 28.7-3A-1 정산 저장 기반 — 저장 용량·성능 실측 (CI 단계 아님, 설계 자료). Chromium.
// 실제 채택한 형식으로 잰다: 128비트 uid('e:k:'+32자 16진), 무손실 사본 'S1;…'/'O1;…', 메타·연쇄 값·sum·색인(seq·st) 포함 IndexedDB 레코드.
// 가상 장비만 사용 (값은 의미 없는 고정 숫자). ID 는 일련번호 기반이라 충돌이 없다 (레코드 수 = 요청 수 확인).
// 출력: OUT (기본 /tmp/a1/perf.json) + 요약 줄
const {chromium}=require('playwright');const U=require('./_util');const fs=require('fs');const LG=require('../rpg2/ledger.js');const ST=require('../rpg2/store.js');const RU=require('../rpg2/rules.js');
const PORT=+process.env.PORT||8961,OUT=process.env.OUT||'/tmp/a1/perf.json',J=JSON.stringify;RU.setMode('test',{allSkills:true});
const SOLD=[1000,5000,10000,50000],BAG=[0,100,500],BOX=[0,100,1000];
const hex=i=>i.toString(16).padStart(8,'0')+'0'.repeat(24);       // 32자 (실제는 128비트 무작위, 길이만 같게)
const uidS=i=>'e:k:'+hex(i),bidB=i=>'b'+hex(i).slice(0,24),uidB=i=>'e:box:'+bidB(i);
const item=uid=>({uid,mv:1,slot:'top',cls:'mage',lv:12,grade:'legend',main:{stat:'def',v:123},opts:[{k:'sub',stat:'hp',v:45},{k:'sub',stat:'mp',v:12},{k:'extra',stat:'atk',v:7}],from:{src:'kill',mon:'goblinKing',key:'bmxini37y6kvk6e1:3',bid:null,at:1796973253407},sum:'0123abcd'});
function mainOf(n,g,x){const d=ST.defaults();ST.chooseClass(d,'mage',RU.cfg());d.led={v:1,sid:'f'.repeat(32),seq:n+x,last:'x',h:'0123456789abcdef',sold:LG.encodeIds(Array.from({length:n},(_,i)=>uidS(i)),'S'),opened:LG.encodeIds(Array.from({length:x},(_,i)=>bidB(i)),'O')};
 d.bag=Array.from({length:g},(_,i)=>item(uidS(1e7+i)));return d}
(async()=>{const out={sizes:[],quota:null,idb:[],time:[],browsers:{chromium:'수행',firefox:'미수행 (이 환경에 없음)',webkit:'미수행 (이 환경에 없음)'}};
 for(const n of SOLD)for(const g of BAG)for(const x of BOX){const d=mainOf(n,g,x);const m=J(d);out.sizes.push({sold:n,bag:g,box:x,main:m.length,backup:J({v:1,at:1,sum:'abcdef01',data:m}).length,soldCopy:d.led.sold.length,openedCopy:d.led.opened.length})}
 const srv=await U.serve(PORT);const b=await chromium.launch();try{const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${PORT}/index.html#bptest`);
  await p.waitForFunction(()=>window.BP2&&BP2.SAVE);await p.addScriptTag({url:'/rpg2/ledger.js'});const cdp=await ctx.newCDPSession(p);
  out.quota=await p.evaluate(async()=>{const e=await navigator.storage.estimate();return {quota:e.quota,usage:e.usage}});
  for(const n of SOLD)for(const x of BOX){
   // 정산 저장소 만들기 (검사 전용 일괄 적재: appendPend 와 같은 sum·연쇄 계산, 트랜잭션 2,000건씩)
   const r=await p.evaluate(async([n,x,mainJ])=>{const L=BP2.LEDGER;const DB='perf';await new Promise(r=>{const q=indexedDB.deleteDatabase(DB);q.onsuccess=q.onerror=q.onblocked=()=>r()});
    await new Promise(r=>setTimeout(r,200));const u0=(await navigator.storage.estimate()).usage;const h=await L.open(indexedDB,DB);const sid='f'.repeat(32);
    const hex=i=>i.toString(16).padStart(8,'0')+'0'.repeat(24);const item=uid=>({uid,mv:1,slot:'top',cls:'mage',lv:12,grade:'legend',main:{stat:'def',v:123},opts:[{k:'sub',stat:'hp',v:45},{k:'sub',stat:'mp',v:12},{k:'extra',stat:'atk',v:7}],from:{src:'kill',mon:'goblinKing',key:'bmxini37y6kvk6e1:3',bid:null,at:1796973253407},sum:'0123abcd'});
    let prev=L.GENESIS,seq=0;const recs=[];
    for(let i=0;i<n;i++){const uid='e:k:'+hex(i);const r={id:'sell:'+uid,seq:++seq,kind:'sell',sid,st:'done',uid,gold:1234,mv:1,item:null,at:1796973253407+i};r.sum=L.sumOf(r);r.h=L.chainOf(prev,r.sum);prev=r.h;recs.push(r)}
    for(let i=0;i<x;i++){const bid='b'+hex(i).slice(0,24),uid='e:box:'+bid;const r={id:'box:'+bid,seq:++seq,kind:'box',sid,st:'done',uid,gold:null,mv:1,item:item(uid),at:1796973253407};r.sum=L.sumOf(r);r.h=L.chainOf(prev,r.sum);prev=r.h;recs.push(r)}
    for(let i=0;i<recs.length;i+=2000)await new Promise((ok,no)=>{const t=h.db.transaction(['rec'],'readwrite');const s=t.objectStore('rec');for(const r of recs.slice(i,i+2000))s.add(r);t.oncomplete=ok;t.onerror=()=>no(t.error)});
    await new Promise((ok,no)=>{const t=h.db.transaction(['meta'],'readwrite');t.objectStore('meta').put({k:'meta',v:1,sid,seq,last:recs.length?recs[recs.length-1].id:null,h:prev});t.oncomplete=ok;t.onerror=()=>no(t.error)});
    const d=JSON.parse(mainJ);d.led.seq=seq;d.led.last=recs.length?recs[recs.length-1].id:null;d.led.h=prev;localStorage.clear();BP2.STORE.saveSafe(localStorage,d);
    await new Promise(r=>setTimeout(r,300));const u1=(await navigator.storage.estimate()).usage;const c=await L.count(h);L.close(h);return {count:c,usage:u1-u0,recChars:JSON.stringify(recs).length}},[n,x,J(mainOf(n,500,x))]);
   out.idb.push({sold:n,box:x,...r});
   for(const rate of [1,4]){await cdp.send('Emulation.setCPUThrottlingRate',{rate});
    const t=await p.evaluate(async()=>{const L=BP2.LEDGER;const med=a=>{a=a.slice().sort((x,y)=>x-y);return +a[a.length>>1].toFixed(1)},mx=a=>+Math.max(...a).toFixed(1);const T=()=>performance.now();
     const env={SAVE:BP2.SAVE,idb:await L.open(indexedDB,'perf'),state:null,price:()=>1234};const fast=[],full=[],sale=[],open=[],load=[];
     for(let i=0;i<5;i++){const t0=T();const r=await L.reconcile(env);fast.push(T()-t0);if(!r.ok)return {err:'fast '+r.why}}
     for(let i=0;i<3;i++){const t0=T();const r=await L.fullVerify(env.idb,BP2.STORE.load(localStorage));full.push(T()-t0);if(!r.ok)return {err:'full '+JSON.stringify(r.bad.slice(0,2))}}
     const bag=BP2.STORE.load(localStorage).bag.slice(0,5).map(x=>x.uid);
     for(const u of bag){const t0=T();const r=await L.sell(env,u);sale.push(T()-t0);if(!r.ok)return {err:'sell '+r.why}}
     for(let i=0;i<3;i++){const bid='perf'+Date.now().toString(36)+i;const t0=T();const r=await L.openBox(env,bid,b=>({uid:'e:box:'+b,mv:1,slot:'top',main:{stat:'def',v:1},opts:[]}));open.push(T()-t0);if(!r.ok)return {err:'box '+r.why}}
     for(let i=0;i<5;i++){const t0=T();BP2.STORE.loadSafe(localStorage,{noWrite:true});load.push(T()-t0)}
     L.close(env.idb);return {fast:{p50:med(fast),max:mx(fast)},full:{p50:med(full),max:mx(full)},sale:{p50:med(sale),max:mx(sale)},open:{p50:med(open),max:mx(open)},mainLoad:{p50:med(load),max:mx(load)}}});
    out.time.push({cpu:rate+'x',sold:n,bag:500,box:x,...t})}
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:1})}
 }finally{await b.close();srv.kill()}
 fs.mkdirSync(require('path').dirname(OUT),{recursive:true});fs.writeFileSync(OUT,J(out,null,1));
 for(const z of out.sizes.filter(z=>z.bag===500||z.bag===0&&z.box===0))console.log('SIZE '+J(z));out.idb.forEach(z=>console.log('IDB '+J(z)));out.time.forEach(z=>console.log('TIME '+J(z)));console.log('QUOTA '+J(out.quota))})();
