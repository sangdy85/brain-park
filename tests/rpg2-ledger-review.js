// Phase 28.7-3A-1 보완 검토 — 결정론적 결함 진단 (CI 단계 아님). Chromium, 현재 rpg2/ledger.js·save.js 그대로 (제품 코드 무수정).
// 각 항목은 "안전한 동작" 을 기대값으로 두고, 지금 코드가 그 기대를 지키는지(SAFE) 어기는지(DEFECT) 를 출력한다.
//   R1 시간 초과 뒤 IndexedDB 쓰기: commit 의 done 표시 / reconcile 의 격리 기록 / bind 의 메타 생성이 잠금 해제 뒤에 일어나는지
//   R2 압축 사본: 접두어·개수 변조를 빠른 확인(checkIds)·hasId·appendId·decodeIds 가 검출하는지
//   R3 복구 순서: pend 레코드 변조·앞 레코드 삭제 상태에서 대조가 손상 확인 전에 done 표시·앞으로 완료를 하는지
//   R4 메타만 유실(레코드 남음): 묶기(bind)·대조가 메타를 새로 만들어 초기화하는지
// 출력: 항목별 한 줄 JSON {id, verdict, detail}
const {chromium}=require('playwright');const U=require('./_util');const LG=require('../rpg2/ledger.js');
const PORT=+process.env.PORT||8971,N=+process.env.N||1,J=JSON.stringify;const out=[];const agg={};
// N 회 반복: 사례별 판정 분포를 모은다. 출력은 첫 회 세부 + 마지막에 분포
const rep=(id,safe,detail)=>{const v=safe?'SAFE':'DEFECT';let a=agg[id];if(!a){a=agg[id]={id,n:0,dist:{},detail};out.push(a);if(N===1)console.log(J({id,verdict:v,detail}))}a.n++;a.dist[v]=(a.dist[v]||0)+1;a.verdict=a.verdict&&a.verdict!==v?'MIXED':v};
const HELP=`window.__T={
 async env(db,o){const h=await BP2.LEDGER.open(indexedDB,db);return Object.assign({SAVE:BP2.SAVE,idb:h,state:null,price:it=>it.p||100,hook:s=>window.__lhook?window.__lhook(s):null},o||{})},
 item(i){return {uid:'e:k:'+i,mv:1,slot:'top',main:{stat:'def',v:1},opts:[],p:100+i}},
 main(){return JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))},
 async prep(n){const ST=BP2.STORE,c=BP2.RULES.cfg();localStorage.clear();const d=ST.defaults();ST.chooseClass(d,'mage',c);d.gold=0;d.bag=[];for(let i=0;i<n;i++)d.bag.push(__T.item(i));ST.saveSafe(localStorage,d)},
 del(db){return new Promise(r=>{const q=indexedDB.deleteDatabase(db);q.onsuccess=q.onerror=q.onblocked=()=>r()})},
 async raw(db){const L=BP2.LEDGER,h=await L.open(indexedDB,db);const r={meta:await L.readMeta(h),recs:await L.allRecs(h),quar:await L.quarList(h)};L.close(h);return r},
 async mutate(db,stores,fn){const h=await BP2.LEDGER.open(indexedDB,db);await new Promise((ok,no)=>{const t=h.db.transaction(stores,'readwrite');fn(t);t.oncomplete=ok;t.onerror=()=>no(t.error)});BP2.LEDGER.close(h)},
 // 잠금 해제 뒤 쓰기 감시: readwrite 트랜잭션이 만들어질 때 window.__released 가 켜져 있으면 기록
 watch(){if(window.__w)return;window.__w=1;window.__late=[];const o=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(s,m,x){if(m==='readwrite'&&window.__released)window.__late.push([].concat(s).join('+'));return o.call(this,s,m,x)}}
};`;
(async()=>{
 for(let it=0;it<N;it++){
 // ---- R2 (Node, 순수) ----
 {const ids=['e:k:'+'a'.repeat(32),'e:k:'+'b'.repeat(32),'e:box:b1'];const s=LG.encodeIds(ids,'S');
  const preT=s.replace('|e:k:','|e:x:');const c1=LG.checkIds(preT,'S');const d1=LG.decodeIds(preT,'S');
  rep('R2a 접두어 변조 (e:k: → e:x:)',!c1.ok&&!d1.ok,{checkIds:c1.ok?'통과':c1.why,decodeIds:d1.ok?('통과, 다른 ID 로 복원: '+d1.ids[0].slice(0,8)):d1.why,hasOrig:LG.hasId(preT,ids[0],'S')});
  const cntT=s.replace(/^S(\d+);3;/,'S$1;7;');const c2=LG.checkIds(cntT,'S');const a2=LG.appendId(cntT,'e:k:'+'c'.repeat(32),'S');
  rep('R2b 개수 변조 (3 → 7)',!c2.ok,{checkIds:c2.ok?('통과 count='+c2.count):c2.why,appendId:a2.ok?('추가됨, 새 개수 '+LG.checkIds(a2.str,'S').count):a2.why,decodeIds:LG.decodeIds(cntT,'S').why||'통과'});
  const tagT='O'+s.slice(1);rep('R2c 종류 변조 (S → O)',LG.checkIds(tagT,'S').why==='tag',{checkIds:LG.checkIds(tagT,'S').why});
  const bodyT=s.slice(0,-1)+'2';rep('R2d 본문 변조',!LG.checkIds(bodyT,'S').ok,{checkIds:LG.checkIds(bodyT,'S').why})}
 }
 const srv=await U.serve(PORT);const b=await chromium.launch();
 try{for(let it=0;it<N;it++){const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${PORT}/index.html#bptest`);await p.waitForFunction(()=>window.BP2&&BP2.SAVE);
  await p.addScriptTag({url:'/rpg2/ledger.js'});await p.addScriptTag({content:HELP});await p.evaluate(()=>__T.watch());
  // ---- R1a 판매: 본 저장 뒤 시간 초과 → done 표시가 잠금 해제 뒤에 일어나는가 ----
  {const r=await p.evaluate(async()=>{await __T.prep(2);await __T.del('rv1');const L=BP2.LEDGER;const env=await __T.env('rv1');await L.bind(env);
    window.__released=false;window.__late=[];window.__lhook=s=>s==='main-after'?new Promise(r=>setTimeout(r,400)):null;
    const res=await L.sell(env,'e:k:0',{timeoutMs:150});window.__released=true;await new Promise(r=>setTimeout(r,600));window.__lhook=null;window.__released=false;
    const raw=await __T.raw('rv1');L.close(env.idb);return {res:res.why,late:window.__late.slice(),st:raw.recs.map(x=>x.st)}});
   rep('R1a 판매 시간 초과 뒤 done 표시',r.late.length===0,r)}
  // ---- R1b 대조: 전체 검증 중 시간 초과 → 격리 기록이 잠금 해제 뒤에 쓰이는가 ----
  {const r=await p.evaluate(async()=>{await __T.prep(30);await __T.del('rv2');const L=BP2.LEDGER;const env=await __T.env('rv2');await L.bind(env);for(let i=0;i<30;i++)await L.sell(env,'e:k:'+i);L.close(env.idb);
    const raw=await __T.raw('rv2');const r5=raw.recs.find(x=>x.seq===5);await __T.mutate('rv2',['rec'],t=>t.objectStore('rec').put(Object.assign({},r5,{gold:99999})));   // 개수는 그대로 두고 금액만 변조 → 전체 검증 경로
    const env2=await __T.env('rv2');window.__late=[];window.__released=false;
    // 전체 검증의 IDB 읽기를 늦춰 시간 초과를 결정적으로 만든다 (allRecs 를 감싸 300ms 지연)
    // 전체 검증이 쓰는 seq 색인 getAll 의 결과 전달만 300ms 늦춘다 (IDB 자체는 그대로)
    const og=IDBIndex.prototype.getAll;IDBIndex.prototype.getAll=function(...a){const req=og.apply(this,a);if(this.name==='seq'&&a.length===0)Object.defineProperty(req,'onsuccess',{configurable:true,set(f){req.addEventListener('success',e=>setTimeout(()=>f(e),300))}});return req};
    const res=await L.reconcile(env2,{full:true,settle:{timeoutMs:100}});window.__released=true;await new Promise(r=>setTimeout(r,800));IDBIndex.prototype.getAll=og;window.__released=false;
    const raw2=await __T.raw('rv2');L.close(env2.idb);return {res:res.why,late:window.__late.slice(),quar:raw2.quar.length}});
   rep('R1b 대조 시간 초과 뒤 격리 기록',r.late.length===0,r)}
  // ---- R1c 묶기: 메타 생성이 시간 초과 뒤에 일어나는가 ----
  {const r=await p.evaluate(async()=>{await __T.prep(1);await __T.del('rv3');const L=BP2.LEDGER;const env=await __T.env('rv3');
    // readMeta 를 늦춰 bind 안의 initMeta 가 시간 초과 뒤에 오도록
    const h=env.idb;const ot=h.db.transaction.bind(h.db);let first=true;h.db.transaction=function(s,m,x){const t=ot(s,m,x);if(first&&m!=='readwrite'){first=false;const g=t.objectStore('meta').get;}return t};
    window.__late=[];window.__released=false;
    const slow=new Promise(r=>setTimeout(r,300));const S=BP2.SAVE;
    const res=await S.settle('probe-bind',async ctx=>{await slow;return 'never'},{timeoutMs:100});   // 대조군: settle 자체는 시간 초과
    window.__released=true;await new Promise(r=>setTimeout(r,400));window.__released=false;L.close(h);return {res:res.why,late:window.__late.slice()}});
   rep('R1c (대조군) settle 시간 초과 자체는 잠금 해제',r.res==='timeout'&&r.late.length===0,r)}
  // ---- R3a pend 레코드 금액 변조 (본 저장은 같은 순번) → 대조가 확인 없이 done 표시하는가 ----
  {const r=await p.evaluate(async()=>{await __T.prep(2);await __T.del('rv4');const L=BP2.LEDGER;const env=await __T.env('rv4');await L.bind(env);
    // 본 저장 반영 뒤 done 전 상태 만들기: main-after 에서 멈추고 시간 초과 (R1a 결과와 무관하게 done 을 되돌림)
    window.__lhook=s=>s==='main-after'?new Promise(()=>{}):null;await L.sell(env,'e:k:0',{timeoutMs:150});window.__lhook=null;L.close(env.idb);
    const raw=await __T.raw('rv4');const r1=raw.recs[0];await __T.mutate('rv4',['rec'],t=>t.objectStore('rec').put(Object.assign({},r1,{st:'pend',gold:99999})));
    const env2=await __T.env('rv4');const fast=await L.reconcile(env2);const raw2=await __T.raw('rv4');const full=await L.fullVerify(env2.idb,__T.main());L.close(env2.idb);
    return {fast:fast.state,why:fast.why,st:raw2.recs.map(x=>x.st),quar:raw2.quar.length,fullOk:full.ok,fullBad:full.bad&&full.bad[0]}});
   rep('R3a 변조된 pend 레코드를 확인 없이 done 처리',!(r.fast==='ok'&&r.st[0]==='done'),r)}
  // ---- R3b 과거 본 저장 복원 + 앞 레코드 삭제 → 전체 확인 없이 앞으로 완료하는가 ----
  {const r=await p.evaluate(async()=>{await __T.prep(4);await __T.del('rv5');const L=BP2.LEDGER;const env=await __T.env('rv5');await L.bind(env);
    await L.sell(env,'e:k:0');const mid=localStorage.getItem('brainpark-rpg2-v1');await L.sell(env,'e:k:1');await L.sell(env,'e:k:2');L.close(env.idb);
    const raw=await __T.raw('rv5');await __T.mutate('rv5',['rec'],t=>t.objectStore('rec').delete(raw.recs.find(x=>x.seq===1).id));
    localStorage.setItem('brainpark-rpg2-v1',mid);const g0=__T.main().gold;
    const env2=await __T.env('rv5');const fast=await L.reconcile(env2);const g1=__T.main().gold;const full=await L.fullVerify(env2.idb,__T.main());L.close(env2.idb);
    return {fast:fast.state,rolled:fast.rolled,g0,g1,fullOk:full.ok,fullBad:full.bad&&full.bad[0]}});
   rep('R3b 앞 레코드가 지워진 기록으로 앞으로 완료(금액 반영)',!(r.fast==='ok'&&r.g1>r.g0),r)}
  // ---- R4a 메타만 유실, 레코드 남음, 본 저장 led 없음(같은 기기 새 캐릭터·sid 없는 백업) → bind 가 메타를 새로 만드는가 ----
  {const r=await p.evaluate(async()=>{await __T.prep(2);await __T.del('rv6');const L=BP2.LEDGER;const env=await __T.env('rv6');await L.bind(env);await L.sell(env,'e:k:0');L.close(env.idb);
    await __T.mutate('rv6',['meta'],t=>t.objectStore('meta').delete('meta'));const d=__T.main();delete d.led;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));
    const env2=await __T.env('rv6');const rc=await L.reconcile(env2);const bd=await L.bind(env2);const raw=await __T.raw('rv6');const s=await L.sell(env2,'e:k:1');const raw2=await __T.raw('rv6');L.close(env2.idb);
    return {rc:rc.state+':'+(rc.why||''),bind:bd.ok?'묶임 sid 새로':bd.why,metaAfter:!!raw.meta,metaSeq:raw.meta&&raw.meta.seq,recs:raw.recs.length,sell:s.ok?'판매됨':s.why,recs2:raw2.recs.length}});
   rep('R4a 메타 유실(레코드 1건 남음) 뒤 bind 가 메타 초기화',!(r.metaAfter&&r.metaSeq===0),r)}
  // ---- R4b 메타만 유실, 본 저장 led.seq>0 → 차단되는가 ----
  {const r=await p.evaluate(async()=>{await __T.prep(2);await __T.del('rv7');const L=BP2.LEDGER;const env=await __T.env('rv7');await L.bind(env);await L.sell(env,'e:k:0');L.close(env.idb);
    await __T.mutate('rv7',['meta'],t=>t.objectStore('meta').delete('meta'));
    const env2=await __T.env('rv7');const rc=await L.reconcile(env2);const bd=await L.bind(env2);const raw=await __T.raw('rv7');L.close(env2.idb);return {rc:rc.why,bind:bd.ok?'묶임':bd.why,meta:!!raw.meta}});
   rep('R4b 메타 유실 + 본 저장 순번>0',(r.rc==='ledger-missing'||r.rc==='meta-missing')&&r.bind!=='묶임'&&!r.meta,r)}
  // ---- R4c 메타 유실 + 본 저장 led.seq=0 (묶은 뒤 거래 없음) 인데 다른 경로로 레코드가 남은 경우 ----
  {const r=await p.evaluate(async()=>{await __T.prep(2);await __T.del('rv8');const L=BP2.LEDGER;const env=await __T.env('rv8');await L.bind(env);const sid=__T.main().led.sid;
    await L.appendPend(env.idb,{id:'sell:e:k:Z',sid,kind:'sell',uid:'e:k:Z',gold:5});L.close(env.idb);   // 레코드 1건 (본 저장 반영 전)
    await __T.mutate('rv8',['meta'],t=>t.objectStore('meta').delete('meta'));
    const env2=await __T.env('rv8');const bd=await L.bind(env2);const raw=await __T.raw('rv8');L.close(env2.idb);return {bind:bd.ok?('ok '+(bd.created?'created':'')):bd.why,metaAfter:!!raw.meta,metaSeq:raw.meta&&raw.meta.seq,recs:raw.recs.length}});
   rep('R4c 메타 유실 + 본 저장 순번 0 + 레코드 남음 → bind 가 메타 초기화',!(r.metaAfter&&r.metaSeq===0&&r.recs>0),r)}
  await ctx.close();if(N>1&&(it+1)%10===0)console.log('.. '+(it+1)+'/'+N)}}finally{await b.close();srv.kill()}
 if(N>1)out.forEach(a=>console.log(J({id:a.id,n:a.n,dist:a.dist})));
 console.log('SUMMARY '+J(out.map(x=>x.id.split(' ')[0]+':'+x.verdict)))})();
