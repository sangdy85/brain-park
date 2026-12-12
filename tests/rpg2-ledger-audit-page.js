/* Phase 28.7-3A-1 추가 안전성 검증 — 브라우저 쪽 사례 (tests/rpg2-ledger-audit.js 가 주입. CI 단계 아님, 제품 코드 무수정)
   각 사례는 '안전한 동작'을 기대값으로 두고 {v:'SAFE'|'DEFECT'|'RISK', d:세부} 를 돌려준다.
   DEFECT = 기대값을 어김이 재현됨. RISK = 지금 결과는 안전하지만 다른 층(예: IDB 중복 ID 거부)에만 기대고 있거나, 전체 검증에서만 잡힘. */
(function(){
'use strict';
const K='brainpark-rpg2-v1',L=()=>BP2.LEDGER;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T={
 SAVE(ms){return BP2.SAVEK.create({ls:localStorage,locks:navigator.locks,settleMs:ms})},
 async env(db,o){const h=await L().open(indexedDB,db);return Object.assign({SAVE:BP2.SAVE,idb:h,state:null,price:it=>it.p||100,hook:s=>window.__lhook?window.__lhook(s):null},o||{})},
 item(i){return {uid:'e:k:'+i,mv:1,slot:'top',main:{stat:'def',v:1},opts:[],p:100+i}},
 main(){return JSON.parse(localStorage.getItem(K))},
 setMain(d){localStorage.setItem(K,JSON.stringify(d))},
 prep(n){const ST=BP2.STORE,c=BP2.RULES.cfg();localStorage.clear();const d=ST.defaults();ST.chooseClass(d,'mage',c);d.gold=0;d.bag=[];for(let i=0;i<n;i++)d.bag.push(T.item(i));ST.saveSafe(localStorage,d)},
 del(db){return new Promise(r=>{const q=indexedDB.deleteDatabase(db);q.onsuccess=q.onerror=q.onblocked=()=>r()})},
 async raw(db){const h=await L().open(indexedDB,db);const r={meta:await L().readMeta(h),recs:(await L().allRecs(h)).sort((a,b)=>a.seq-b.seq),quar:await L().quarList(h)};L().close(h);return r},
 async mutate(db,stores,fn){const h=await L().open(indexedDB,db);await new Promise((ok,no)=>{const t=h.db.transaction(stores,'readwrite');fn(t);t.oncomplete=ok;t.onerror=()=>no(t.error)});L().close(h)},
 async setup(db,n,o){T.prep(n);await T.del(db);const env=await T.env(db,o);const b=await L().bind(env);if(!b.ok)throw new Error('bind '+b.why);return env},
 async full(db){const h=await L().open(indexedDB,db);const f=await L().fullVerify(h,T.main());L().close(h);return f.ok?'ok':f.bad.map(x=>x.why).join('+')},
 /* 잠금 해제 뒤 쓰기 감시: 해제 표시(rel) 뒤에 '새로 만들어진' readwrite 트랜잭션과, 해제 전에 시작해 해제 뒤에 '끝난' 트랜잭션을 나눠 기록 */
 watch(){if(window.__W)return;window.__W={rel:false,createdAfter:[],completedAfter:[]};const o=IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction=function(s,m,x){const t=o.call(this,s,m,x);if(m==='readwrite'){const nm=[].concat(s).join('+'),relAt=__W.rel;if(relAt)__W.createdAfter.push(nm);
   t.addEventListener('complete',()=>{if(__W.rel&&!relAt)__W.completedAfter.push(nm)})}return t}},
 arm(){__W.rel=false;__W.createdAfter=[];__W.completedAfter=[]},
 rel(){__W.rel=true},
 rep(){return {createdAfter:__W.createdAfter.slice(),completedAfter:__W.completedAfter.slice()}},
 /* get 요청 지연: 조건에 맞는 which 번째 요청의 결과 전달을 ms 늦춘다. 기다리는 동안 같은 저장소에 get 을 계속 보내 트랜잭션을 살려 둔다
    (IDB 의 실제 동작·순서는 그대로, 콜백 도착만 늦음). 돌려주는 함수로 원래대로 */
 slow(pred,ms,which){which=which||0;const og=IDBObjectStore.prototype.get;let n=0;
  IDBObjectStore.prototype.get=function(k){const req=og.call(this,k);const store=this,tr=this.transaction;
   if(pred({store:this.name,mode:tr.mode,stores:Array.from({length:tr.objectStoreNames.length},(_,i)=>tr.objectStoreNames.item(i)).join('+'),key:k})&&n++===which){
    Object.defineProperty(req,'onsuccess',{configurable:true,set(f){req.addEventListener('success',e=>{const t0=performance.now();
     const spin=()=>{if(performance.now()-t0>=ms){f.call(req,e);return}let q;try{q=og.call(store,k)}catch(err){f.call(req,e);return}q.onsuccess=spin;q.onerror=spin};spin()})}})}
   return req};return ()=>{IDBObjectStore.prototype.get=og}},
 /* seq 색인 getAll 지연 (읽기 전용, setTimeout: 그 트랜잭션에는 더 요청이 없음). all=true 면 인자 없는 getAll(전체 검증), false 면 범위 getAll(뒤처짐 대조) */
 slowIdx(all,ms){const og=IDBIndex.prototype.getAll;IDBIndex.prototype.getAll=function(...a){const req=og.apply(this,a);
   if(this.name==='seq'&&(all?a.length===0:a.length>0))Object.defineProperty(req,'onsuccess',{configurable:true,set(f){req.addEventListener('success',e=>setTimeout(()=>f.call(req,e),ms))}});return req};
  return ()=>{IDBIndex.prototype.getAll=og}}
};
window.__T=T;
const RW=(stores,store)=>x=>x.mode==='readwrite'&&x.stores===stores&&x.store===store;
const RO=(store,stores)=>x=>x.mode==='readonly'&&x.store===store&&x.stores===(stores||store);
// 새 코드(3A-1 보완)는 대조 시작을 한 읽기 트랜잭션(meta+quar+rec)으로, 메타 생성을 meta+quar+rec 쓰기로, 전체 검증을 meta+rec 읽기로 한다. 예전 코드는 meta 단독. 둘 다 잡는다
const ROm=x=>x.mode==='readonly'&&x.store==='meta'&&(x.stores==='meta'||x.stores==='meta+quar+rec');
const RWinit=x=>x.mode==='readwrite'&&x.store==='meta'&&(x.stores==='meta'||x.stores==='meta+quar+rec');
const fin=async(env,db)=>{L().close(env.idb);return T.raw(db)};
const C={};
/* ================= 2. 시간 초과 ================= */
// T1 appendPend 실행 중 시간 초과 (pend 트랜잭션이 이미 시작됨)
C.T1=async db=>{const env=await T.setup(db,2);T.arm();const un=T.slow(RW('meta+rec','meta'),400);
 const r=await L().sell(env,'e:k:0',{timeoutMs:150});T.rel();await sleep(700);un();const w=T.rep();const g0=T.main().gold,raw0=await T.raw(db);
 const rc=await L().reconcile(env);const g1=T.main().gold;const rc2=await L().reconcile(env);const g2=T.main().gold;const raw=await fin(env,db);
 // 안전: 해제 뒤 새 쓰기 없음, 그리고 결과가 정확히 한 번 (기록 없음·골드 0 이거나, 기록 1건 done·골드 100)
 const once=(raw.recs.length===0&&g2===0)||(raw.recs.length===1&&raw.recs[0].st==='done'&&g2===100);
 const safe=r.why==='timeout'&&!w.createdAfter.length&&g0===0&&rc.ok&&g1===g2&&once;
 return {v:safe?'SAFE':'DEFECT',d:{res:r.why,...w,goldAfterTimeout:g0,pendAfterTimeout:raw0.recs.map(x=>x.st),recon:rc.state+'/rolled '+rc.rolled,gold:[g1,g2],full:await T.full(db)}}};
// T2 pend 저장 직후 시간 초과
C.T2=async db=>{const env=await T.setup(db,2);T.arm();window.__lhook=s=>s==='pend-after'?sleep(400):null;
 const r=await L().sell(env,'e:k:0',{timeoutMs:150});T.rel();await sleep(600);window.__lhook=null;const w=T.rep();const g0=T.main().gold;
 const rc=await L().reconcile(env);const g1=T.main().gold;const raw=await fin(env,db);
 const safe=r.why==='timeout'&&!w.createdAfter.length&&g0===0&&rc.ok&&rc.rolled===1&&g1===100&&raw.recs.length===1&&raw.recs[0].st==='done';
 return {v:safe?'SAFE':'DEFECT',d:{res:r.why,...w,goldAfterTimeout:g0,recon:rc.state+'/rolled '+rc.rolled,gold:g1,full:await T.full(db)}}};
// T3 본 저장 반영 직후(= markDone 직전) 시간 초과: done 표시가 잠금 해제 뒤 새 트랜잭션으로 쓰이는가
C.T3=async db=>{const env=await T.setup(db,2);T.arm();window.__lhook=s=>s==='main-after'?sleep(400):null;
 const r=await L().sell(env,'e:k:0',{timeoutMs:150});T.rel();await sleep(600);window.__lhook=null;const w=T.rep();const raw=await fin(env,db);
 return {v:!w.createdAfter.length?'SAFE':'DEFECT',d:{res:r.why,...w,gold:T.main().gold,st:raw.recs.map(x=>x.st)}}};
// T3c T3 + 시간 초과 직후 다음 판매 시작 (이전 거래 미완료): 중복 지급·순서 바뀜이 있는가
C.T3c=async db=>{const env=await T.setup(db,3);window.__lhook=s=>s==='main-after'?sleep(400):null;
 const r=await L().sell(env,'e:k:0',{timeoutMs:150});window.__lhook=null;const r2=await L().sell(env,'e:k:1');await sleep(500);const raw=await fin(env,db);const d=T.main();
 const safe=r.why==='timeout'&&r2.ok&&d.gold===201&&raw.recs.length===2&&raw.recs[0].uid==='e:k:0'&&raw.recs[1].uid==='e:k:1'&&raw.recs.every(x=>x.st==='done')&&d.led.seq===2;
 return {v:safe?'SAFE':'DEFECT',d:{a:r.why,b:r2.ok?'ok':r2.why,gold:d.gold,order:raw.recs.map(x=>x.seq+':'+x.uid.slice(4)+':'+x.st),full:await T.full(db)}}};
// T4 markDone 실행 중 시간 초과 (done 트랜잭션이 이미 시작됨)
C.T4=async db=>{const env=await T.setup(db,2);T.arm();const un=T.slow(RW('rec','rec'),400);
 const r=await L().sell(env,'e:k:0',{timeoutMs:150});T.rel();await sleep(600);un();const w=T.rep();const st0=(await T.raw(db)).recs.map(x=>x.st);
 const rc=await L().reconcile(env);const raw=await fin(env,db);
 const safe=!w.createdAfter.length&&T.main().gold===100&&rc.ok&&raw.recs.length===1&&raw.recs[0].st==='done';
 return {v:safe?'SAFE':'DEFECT',d:{res:r.ok?'ok':r.why,...w,stAfterTimeout:st0,recon:rc.state,gold:T.main().gold,st:raw.recs.map(x=>x.st)}}};
// T5 전체 검증 중 시간 초과 → 격리 기록(quarantine)이 잠금 해제 뒤 새 트랜잭션으로 쓰이는가 (레코드 1건 삭제로 검증 실패 상태)
C.T5=async db=>{let env=await T.setup(db,12);for(let i=0;i<12;i++)await L().sell(env,'e:k:'+i);L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[4],{gold:99999})));
 env=await T.env(db);T.arm();const un=T.slowIdx(true,300);const r=await L().reconcile(env,{full:true,settle:{timeoutMs:100}});T.rel();await sleep(700);un();const w=T.rep();const raw=await fin(env,db);
 return {v:!w.createdAfter.length&&r.why==='timeout'?'SAFE':'DEFECT',d:{res:r.why,...w,quar:raw.quar.length}}};
// T5b 정상 원장에서: 전체 검증이 시간 초과로 늦어지는 사이 다음 판매가 끝나면, 늦은 검증이 낡은 메타와 새 레코드를 섞어 보고 격리 → 영구 차단이 되는가
C.T5b=async db=>{let env=await T.setup(db,6);for(let i=0;i<4;i++)await L().sell(env,'e:k:'+i);L().close(env.idb);
 env=await T.env(db);T.arm();const old=!BP2.LEDGER.snap;const un=old?T.slow(RO('meta'),600,1):T.slow(RO('meta','meta+rec'),600,0);   // 예전: 0번째 = 대조 시작 readMeta, 1번째 = 전체 검증의 readMeta. 새: 전체 검증의 한 트랜잭션(meta+rec) 읽기
 const r=await L().reconcile(env,{full:true,settle:{timeoutMs:100}});T.rel();const env2=await T.env(db);const s=await L().sell(env2,'e:k:4');await sleep(900);un();const w=T.rep();
 const after=await L().reconcile(env2);const fv=await T.full(db);L().close(env2.idb);const raw=await fin(env,db);
 const safe=!(after.why==='quarantined'&&fv==='ok');
 return {v:safe?'SAFE':'DEFECT',d:{res:r.why,sellB:s.ok?'ok':s.why,...w,quar:raw.quar.map(q=>q.why+':'+JSON.stringify(q.bad||'')).slice(0,2),next:after.state+':'+(after.why||''),fullVerifyNow:fv}}};
// T5c 뒤처짐 대조(연쇄 불일치)에서 범위 읽기가 시간 초과 뒤 도착 → 격리 기록을 쓰지 않는가 (ctx.check 로 막힘을 확인하는 대조군)
C.T5c=async db=>{let env=await T.setup(db,4);await L().sell(env,'e:k:0');const mid=localStorage.getItem(K);await L().sell(env,'e:k:1');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[1],{gold:9999})));localStorage.setItem(K,mid);
 env=await T.env(db);T.arm();const un=T.slowIdx(false,300);const r=await L().reconcile(env,{settle:{timeoutMs:100}});T.rel();await sleep(500);un();const w=T.rep();const raw=await fin(env,db);
 return {v:!w.createdAfter.length&&!w.completedAfter.length?'SAFE':'DEFECT',d:{res:r.why,...w,quar:raw.quar.length,gold:T.main().gold}}};
// T6 initMeta 실행 중 시간 초과 (bind)
C.T6=async db=>{T.prep(2);await T.del(db);const env=await T.env(db,{SAVE:T.SAVE(150)});T.arm();const un=T.slow(RWinit,400);
 const r=await L().bind(env);T.rel();await sleep(600);un();const w=T.rep();const raw0=await T.raw(db);const led0=!!T.main().led;
 const env2=await T.env(db);const b2=await L().bind(env2);const raw1=await T.raw(db);const sidOk=T.main().led&&raw1.meta&&T.main().led.sid===raw1.meta.sid&&raw1.recs.length===0;L().close(env2.idb);L().close(env.idb);
 const safe=r.why==='timeout'&&!w.createdAfter.length&&!led0&&b2.ok&&sidOk;
 return {v:safe?'SAFE':'DEFECT',d:{res:r.why,...w,metaAfterTimeout:!!raw0.meta,ledAfterTimeout:led0,rebind:b2.ok?'ok':b2.why,sidMatch:!!sidOk}}};
// T7 대조 시작 readMeta 가 시간 초과 뒤 도착 (늦은 IDB 콜백) → 이후 쓰기 없음
C.T7=async db=>{const env=await T.setup(db,2);T.arm();const un=T.slow(ROm,400);
 const r=await L().sell(env,'e:k:0',{timeoutMs:150});T.rel();await sleep(600);un();const w=T.rep();const raw=await fin(env,db);
 const safe=r.why==='timeout'&&!w.createdAfter.length&&!w.completedAfter.length&&raw.recs.length===0&&T.main().gold===0;
 return {v:safe?'SAFE':'DEFECT',d:{res:r.why,...w,recs:raw.recs.length,gold:T.main().gold}}};
// T7b bind 의 readMeta 가 시간 초과 뒤 도착 → 메타를 만들지 않음
C.T7b=async db=>{T.prep(1);await T.del(db);const env=await T.env(db,{SAVE:T.SAVE(150)});T.arm();const un=T.slow(ROm,400);
 const r=await L().bind(env);T.rel();await sleep(600);un();const w=T.rep();const raw=await fin(env,db);
 return {v:r.why==='timeout'&&!w.createdAfter.length&&!raw.meta?'SAFE':'DEFECT',d:{res:r.why,...w,meta:!!raw.meta}}};
// T8 시간 초과 판매 직후 다른 판매 (appendPend 실행 중인 이전 거래와 겹침): 순서·중복
C.T8=async db=>{const env=await T.setup(db,3);const un=T.slow(RW('meta+rec','meta'),400);
 const r=await L().sell(env,'e:k:0',{timeoutMs:150});un();const r2=await L().sell(env,'e:k:1');await sleep(300);const raw=await fin(env,db);const d=T.main();
 // 안전: 이전 거래(A)는 전부 반영(골드 100, 가방에서 빠짐, 기록 1)이거나 전혀 반영 안 됨(기록 없음, 가방에 그대로). 다음 거래(B)는 정확히 한 번. 순서는 A 뒤 B
 const aIn=raw.recs.some(x=>x.uid==='e:k:0'),aBag=d.bag.some(x=>x.uid==='e:k:0');
 const safe=r.why==='timeout'&&r2.ok&&d.gold===(aIn?100:0)+101&&aIn!==aBag&&raw.recs.length===(aIn?2:1)&&raw.recs[raw.recs.length-1].uid==='e:k:1'&&raw.recs.every(x=>x.st==='done')&&!d.bag.some(x=>x.uid==='e:k:1');
 return {v:safe?'SAFE':'DEFECT',d:{a:r.why,b:r2.ok?'ok':r2.why,gold:d.gold,order:raw.recs.map(x=>x.seq+':'+x.uid.slice(4)+':'+x.st),full:await T.full(db)}}};

/* ================= 3. 압축 사본 → 실제 판단에 쓰이는가 ================= */
const tamperSold=(fn)=>{const d=T.main();d.led.sold=fn(d.led.sold);T.setMain(d)};
// I1 판매 사본 접두어 변조(본문 해시 그대로) → 빠른 대조 통과? 이미 판 장비를 다시 팔 때 어느 층이 막는가
C.I1=async db=>{let env=await T.setup(db,3);await L().sell(env,'e:k:0');L().close(env.idb);
 tamperSold(s=>s.replace('|e:k:','|e:x:'));const d=T.main();d.bag.push(T.item(0));T.setMain(d);   // 판 장비가 가방에 다시 들어온 상황 (과거 가방 병합 등)
 env=await T.env(db);const rc=await L().reconcile(env);const again=await L().sell(env,'e:k:0');const other=await L().sell(env,'e:k:1');const fv=await T.full(db);await fin(env,db);
 const v=rc.ok&&other.ok?'DEFECT':(again.why==='dup-id'?'RISK':'SAFE');
 return {v,d:{reconcile:rc.state+':'+(rc.why||''),resellSameItem:again.ok?'판매됨':again.why,sellOther:other.ok?'판매됨 (손상 사본 위에 거래 계속)':other.why,gold:T.main().gold,full:fv}}};
// I2 판매 사본 개수 변조(3→7) → 빠른 대조 통과 뒤 다음 판매가 틀린 개수를 이어 쓰는가
C.I2=async db=>{let env=await T.setup(db,4);for(let i=0;i<3;i++)await L().sell(env,'e:k:'+i);L().close(env.idb);
 tamperSold(s=>s.replace(/^S(\d+);3;/,'S$1;7;'));env=await T.env(db);const rc=await L().reconcile(env);const s=await L().sell(env,'e:k:3');const cnt=L().checkIds(T.main().led.sold,'S').count;const fv=await T.full(db);await fin(env,db);
 return {v:rc.ok&&s.ok?'DEFECT':'SAFE',d:{reconcile:rc.state+':'+(rc.why||''),sell:s.ok?'판매됨':s.why,countAfter:cnt,real:4,notice:L().notices(T.main()).soldN,full:fv}}};
// I3 판매 사본이 실제 레코드보다 1건 적음(올바른 형식·해시로 다시 쓴 사본: 구버전·버그 쓰기) → 빠른 대조·판매 판단
C.I3=async db=>{let env=await T.setup(db,3);await L().sell(env,'e:k:0');await L().sell(env,'e:k:1');L().close(env.idb);
 tamperSold(()=>L().encodeIds(['e:k:1'],'S'));const d=T.main();d.bag.push(T.item(0));T.setMain(d);
 env=await T.env(db);const rc=await L().reconcile(env);const again=await L().sell(env,'e:k:0');const fv=await T.full(db);await fin(env,db);
 return {v:rc.ok?(again.ok?'DEFECT':'RISK'):'SAFE',d:{reconcile:rc.state+':'+(rc.why||''),resell:again.ok?'판매됨':again.why,full:fv}}};

/* ================= 4. 복구 순서 ================= */
// O1 정상 메타 + 이미 done 인 과거 레코드 금액 변조 → 빠른 대조·새 판매가 진행되는가
C.O1=async db=>{let env=await T.setup(db,3);await L().sell(env,'e:k:0');await L().sell(env,'e:k:1');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[0],{gold:99999})));
 env=await T.env(db);const rc=await L().reconcile(env);const g0=T.main().gold;const s=await L().sell(env,'e:k:2');const g1=T.main().gold;const fv=await T.full(db);await fin(env,db);
 return {v:rc.ok&&s.ok&&fv!=='ok'?'DEFECT':'SAFE',d:{reconcile:rc.state,sell:s.ok?'판매됨':s.why,gold:[g0,g1],full:fv}}};
// O2 과거 본 저장 복원 + 앞으로 완료 범위 안 레코드 금액 변조 → 골드 반영 전 차단
C.O2=async db=>{let env=await T.setup(db,3);await L().sell(env,'e:k:0');const mid=localStorage.getItem(K);await L().sell(env,'e:k:1');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[1],{gold:99999})));localStorage.setItem(K,mid);const g0=T.main().gold;
 env=await T.env(db);const rc=await L().reconcile(env);const g1=T.main().gold;const raw=await fin(env,db);
 return {v:!rc.ok&&g1===g0?'SAFE':'DEFECT',d:{reconcile:rc.state+':'+(rc.why||''),gold:[g0,g1],quar:raw.quar.length}}};
// O3 pend 레코드 금액 변조, 본 저장은 그 순번까지 반영됨 → 확인 없이 done 처리하는가
C.O3=async db=>{let env=await T.setup(db,2);window.__lhook=s=>s==='main-after'?new Promise(()=>{}):null;await L().sell(env,'e:k:0',{timeoutMs:150});window.__lhook=null;L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[0],{st:'pend',gold:99999})));
 env=await T.env(db);const rc=await L().reconcile(env);const raw=await fin(env,db);const fv=await T.full(db);
 return {v:rc.ok&&raw.recs[0].st==='done'?'DEFECT':'SAFE',d:{reconcile:rc.state,st:raw.recs[0].st,quar:raw.quar.length,gold:T.main().gold,full:fv}}};
// O3b pend 레코드 금액 변조, 본 저장 미반영(뒤처짐) → 앞으로 완료 전에 검출
C.O3b=async db=>{let env=await T.setup(db,2);window.__lhook=s=>s==='pend-after'?new Promise(()=>{}):null;await L().sell(env,'e:k:0',{timeoutMs:150});window.__lhook=null;L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[0],{gold:99999})));
 env=await T.env(db);const rc=await L().reconcile(env);const raw=await fin(env,db);
 return {v:!rc.ok&&T.main().gold===0?'SAFE':'DEFECT',d:{reconcile:rc.state+':'+(rc.why||''),gold:T.main().gold,quar:raw.quar.length}}};
// O4 확정된 상자 장비 객체 손상 (앞으로 완료 범위 안) → 장비 지급 전 차단
C.O4=async db=>{T.prep(0);await T.del(db);let env=await T.env(db);await L().bind(env);const mid=localStorage.getItem(K);
 const gen=b=>({uid:'e:box:'+b,mv:1,slot:'top',main:{stat:'def',v:1},opts:[]});await L().openBox(env,'b1',gen);L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[0],{item:Object.assign({},raw0.recs[0].item,{main:{stat:'def',v:999}})})));localStorage.setItem(K,mid);
 env=await T.env(db);const rc=await L().reconcile(env);const bag=T.main().bag.length;await fin(env,db);
 return {v:!rc.ok&&bag===0?'SAFE':'DEFECT',d:{reconcile:rc.state+':'+(rc.why||''),bag}}};
// O4b 확정 상자 장비 객체 손상 (pend, 본 저장은 반영됨) → 확인 없이 done
C.O4b=async db=>{T.prep(0);await T.del(db);let env=await T.env(db);await L().bind(env);window.__lhook=s=>s==='main-after'?new Promise(()=>{}):null;
 await L().openBox(env,'b1',b=>({uid:'e:box:'+b,mv:1,slot:'top',main:{stat:'def',v:1},opts:[]}),{timeoutMs:150});window.__lhook=null;L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[0],{item:{uid:raw0.recs[0].uid,broken:true}})));
 env=await T.env(db);const rc=await L().reconcile(env);const raw=await fin(env,db);
 return {v:rc.ok&&raw.recs[0].st==='done'?'DEFECT':'SAFE',d:{reconcile:rc.state,st:raw.recs[0].st,full:await T.full(db)}}};
// O5 순번 빈칸이 과거 기록(본 저장 순번 이하)에 있음 + 과거 본 저장 복원 → 앞으로 완료로 골드 반영
C.O5=async db=>{let env=await T.setup(db,4);await L().sell(env,'e:k:0');const mid=localStorage.getItem(K);await L().sell(env,'e:k:1');await L().sell(env,'e:k:2');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').delete(raw0.recs[0].id));localStorage.setItem(K,mid);const g0=T.main().gold;
 env=await T.env(db);const rc=await L().reconcile(env);const g1=T.main().gold;const fv=await T.full(db);await fin(env,db);
 return {v:rc.ok&&g1>g0&&fv!=='ok'?'DEFECT':'SAFE',d:{reconcile:rc.state+'/rolled '+rc.rolled,gold:[g0,g1],full:fv}}};
// O5b 순번 빈칸이 앞으로 완료 범위 안 → 차단
C.O5b=async db=>{let env=await T.setup(db,4);await L().sell(env,'e:k:0');const mid=localStorage.getItem(K);await L().sell(env,'e:k:1');await L().sell(env,'e:k:2');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').delete(raw0.recs[1].id));localStorage.setItem(K,mid);const g0=T.main().gold;
 env=await T.env(db);const rc=await L().reconcile(env);const g1=T.main().gold;await fin(env,db);
 return {v:!rc.ok&&g1===g0?'SAFE':'DEFECT',d:{reconcile:rc.state+':'+(rc.why||''),gold:[g0,g1]}}};
// O6 상태 필드 손상: done 레코드 st 를 알 수 없는 값으로 → 빠른 대조·전체 검증이 알아차리는가
C.O6=async db=>{let env=await T.setup(db,3);await L().sell(env,'e:k:0');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[0],{st:'zz'})));
 env=await T.env(db);const rc=await L().reconcile(env);const s=await L().sell(env,'e:k:1');const fv=await T.full(db);await fin(env,db);
 return {v:rc.ok&&fv==='ok'?'RISK':'SAFE',d:{reconcile:rc.state,sell:s.ok?'판매됨':s.why,full:fv,note:'st 는 sum 밖'}}};
// O6b 상태 필드 손상: pend 인데 done 으로 (본 저장 미반영) → 뒤처짐으로 앞으로 완료되는가 (금액 1번)
C.O6b=async db=>{let env=await T.setup(db,2);window.__lhook=s=>s==='pend-after'?new Promise(()=>{}):null;await L().sell(env,'e:k:0',{timeoutMs:150});window.__lhook=null;L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[0],{st:'done'})));
 env=await T.env(db);const rc=await L().reconcile(env);const rc2=await L().reconcile(env);await fin(env,db);
 return {v:rc.ok&&T.main().gold===100?'SAFE':'DEFECT',d:{reconcile:rc.state+'/rolled '+rc.rolled,again:rc2.state+'/rolled '+(rc2.rolled||0),gold:T.main().gold}}};
// O7 레코드 sid 변조 (앞으로 완료 범위 안) → 차단
C.O7=async db=>{let env=await T.setup(db,3);await L().sell(env,'e:k:0');const mid=localStorage.getItem(K);await L().sell(env,'e:k:1');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[1],{sid:'f'.repeat(32)})));localStorage.setItem(K,mid);const g0=T.main().gold;
 env=await T.env(db);const rc=await L().reconcile(env);await fin(env,db);return {v:!rc.ok&&T.main().gold===g0?'SAFE':'DEFECT',d:{reconcile:rc.state+':'+(rc.why||'')}}};

/* ================= 5. 메타데이터 유실 ================= */
// M1 메타만 유실, 레코드 남음, 본 저장 led 없음 → bind 가 새 메타로 초기화하는가
C.M1=async db=>{let env=await T.setup(db,2);await L().sell(env,'e:k:0');L().close(env.idb);
 await T.mutate(db,['meta'],t=>t.objectStore('meta').delete('meta'));const d=T.main();delete d.led;T.setMain(d);
 env=await T.env(db);const rc=await L().reconcile(env);const bd=await L().bind(env);const raw=await T.raw(db);const s=await L().sell(env,'e:k:1');await fin(env,db);
 return {v:raw.meta&&raw.meta.seq===0&&raw.recs.length?'DEFECT':'SAFE',d:{reconcile:rc.state+':'+(rc.why||''),bind:bd.ok?'새 sid 로 묶임':bd.why,newMetaSeq:raw.meta&&raw.meta.seq,recs:raw.recs.length,sell:s.ok?'판매됨':s.why}}};
// M1b 메타만 유실, 본 저장 led.seq>0 → 차단
C.M1b=async db=>{let env=await T.setup(db,2);await L().sell(env,'e:k:0');L().close(env.idb);await T.mutate(db,['meta'],t=>t.objectStore('meta').delete('meta'));
 env=await T.env(db);const rc=await L().reconcile(env);const bd=await L().bind(env);const raw=await fin(env,db);
 return {v:(rc.why==='ledger-missing'||rc.why==='meta-missing')&&!raw.meta&&!bd.ok?'SAFE':'DEFECT',d:{reconcile:rc.why,bind:bd.ok?'묶임':bd.why,meta:!!raw.meta}}};
// M1c 메타만 유실, 본 저장 led.seq=0, 레코드 남음 → bind 가 메타 초기화하는가
C.M1c=async db=>{let env=await T.setup(db,2);const sid=T.main().led.sid;await L().appendPend(env.idb,{id:'sell:e:k:Z',sid,kind:'sell',uid:'e:k:Z',gold:5});L().close(env.idb);
 await T.mutate(db,['meta'],t=>t.objectStore('meta').delete('meta'));env=await T.env(db);const rc=await L().reconcile(env);const bd=await L().bind(env);const raw=await fin(env,db);
 return {v:raw.meta&&raw.meta.seq===0&&raw.recs.length?'DEFECT':'SAFE',d:{reconcile:rc.state,bind:bd.ok?'ok':bd.why,newMetaSeq:raw.meta&&raw.meta.seq,recs:raw.recs.length}}};
// M2 레코드 일부 유실: 마지막 레코드 유실, 본 저장·메타는 같은 순번 → 빠른 대조가 거래를 재개하는가
C.M2=async db=>{let env=await T.setup(db,4);await L().sell(env,'e:k:0');await L().sell(env,'e:k:1');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').delete(raw0.recs[1].id));
 env=await T.env(db);const rc=await L().reconcile(env);const g0=T.main().gold;const s=await L().sell(env,'e:k:2');const g1=T.main().gold;const fv=await T.full(db);await fin(env,db);
 return {v:rc.ok&&s.ok&&fv!=='ok'?'DEFECT':'SAFE',d:{reconcile:rc.state,sell:s.ok?'판매됨':s.why,gold:[g0,g1],full:fv}}};
// M3 메타·레코드 모두 유실(IDB 삭제), 본 저장 led.seq>0 → 차단 / led.seq=0 → 빈 원장 재생성(정상)
C.M3=async db=>{let env=await T.setup(db,2);await L().sell(env,'e:k:0');L().close(env.idb);await T.del(db);
 env=await T.env(db);const rc=await L().reconcile(env);const bd=await L().bind(env);await fin(env,db);
 return {v:rc.why==='ledger-missing'&&!bd.ok?'SAFE':'DEFECT',d:{reconcile:rc.why,bind:bd.ok?'묶임':bd.why}}};
C.M3b=async db=>{let env=await T.setup(db,2);L().close(env.idb);await T.del(db);
 env=await T.env(db);const rc=await L().reconcile(env);const bd=await L().bind(env);const rc2=await L().reconcile(env);const raw=await fin(env,db);
 return {v:rc.state==='nometa'&&bd.ok&&rc2.ok&&raw.meta.sid===T.main().led.sid?'SAFE':'DEFECT',d:{reconcile:rc.state,bind:bd.ok?'메타 재생성':bd.why,after:rc2.state}}};
// M4 본 저장의 sid(led)만 유실, 원장 seq>0 → 차단
C.M4=async db=>{let env=await T.setup(db,2);await L().sell(env,'e:k:0');L().close(env.idb);const d=T.main();delete d.led;T.setMain(d);
 env=await T.env(db);const rc=await L().reconcile(env);const bd=await L().bind(env);await fin(env,db);
 return {v:rc.why==='sid-missing'&&!bd.ok?'SAFE':'DEFECT',d:{reconcile:rc.why,bind:bd.ok?'묶임':bd.why}}};
// M5 sid 없는 과거 백업(묶기 전 본 저장) 복원, 원장 seq>0 → 차단
C.M5=async db=>{T.prep(2);await T.del(db);const old=localStorage.getItem(K);let env=await T.env(db);await L().bind(env);await L().sell(env,'e:k:0');L().close(env.idb);localStorage.setItem(K,old);
 env=await T.env(db);const rc=await L().reconcile(env);const bd=await L().bind(env);await fin(env,db);
 return {v:rc.why==='sid-missing'&&!bd.ok?'SAFE':'DEFECT',d:{reconcile:rc.why,bind:bd.ok?'묶임':bd.why,gold:T.main().gold}}};
// M6 본 저장과 원장이 서로 다른 캐릭터 → 차단
C.M6=async db=>{let env=await T.setup(db,2);await L().sell(env,'e:k:0');L().close(env.idb);const other=db+'o';T.prep(2);await T.del(other);const e2=await T.env(other);await L().bind(e2);L().close(e2.idb);
 env=await T.env(db);const rc=await L().reconcile(env);const bd=await L().bind(env);await fin(env,db);await T.del(other);
 return {v:rc.why==='sid'&&!bd.ok?'SAFE':'DEFECT',d:{reconcile:rc.why,bind:bd.ok?'묶임':bd.why}}};
// M7 레코드가 있는데 메타가 순번 0(처음 상태)으로 표시, 본 저장 led.seq=0 → 빠른 대조가 정상으로 보는가
C.M7=async db=>{let env=await T.setup(db,2);const sid=T.main().led.sid;await L().appendPend(env.idb,{id:'sell:e:k:Z',sid,kind:'sell',uid:'e:k:Z',gold:5});L().close(env.idb);
 await T.mutate(db,['meta'],t=>t.objectStore('meta').put({k:'meta',v:1,sid,seq:0,last:null,h:'0'}));
 env=await T.env(db);const rc=await L().reconcile(env);const s=await L().sell(env,'e:k:0');const fv=await T.full(db);await fin(env,db);
 return {v:rc.ok?'DEFECT':'SAFE',d:{reconcile:rc.state,sell:s.ok?'판매됨':s.why,full:fv}}};
// M7b 메타 순번 0 표시 + 본 저장 led.seq>0 → 차단
C.M7b=async db=>{let env=await T.setup(db,2);await L().sell(env,'e:k:0');const sid=T.main().led.sid;L().close(env.idb);
 await T.mutate(db,['meta'],t=>t.objectStore('meta').put({k:'meta',v:1,sid,seq:0,last:null,h:'0'}));env=await T.env(db);const rc=await L().reconcile(env);await fin(env,db);
 return {v:!rc.ok?'SAFE':'DEFECT',d:{reconcile:rc.state+':'+(rc.why||'')}}};
// M8 initMeta 직접: 레코드가 남은 원장에서 메타를 만드는가 (bind 밖 경로)
C.M8=async db=>{let env=await T.setup(db,2);await L().sell(env,'e:k:0');const sid=T.main().led.sid;await T.mutate(db,['meta'],t=>t.objectStore('meta').delete('meta'));
 const im=await L().initMeta(env.idb,sid);const raw=await fin(env,db);return {v:im.ok&&im.created?'DEFECT':'SAFE',d:{initMeta:im.ok?(im.created?'created':'existed'):im.why,seq:raw.meta&&raw.meta.seq,recs:raw.recs.length}}};

/* ================= 확정 정책 (3A-1 보완 뒤에만 의미가 있는 사례: 예전 코드에는 기능이 없어 ERROR/DEFECT) ================= */
const toV1=(str,tag)=>{const p=str.split(';');const body=p.slice(4).join(';');return tag+'1;'+p[1]+';'+L().hash64(body)+';'+p[3]+';'+body};
// Q1a 손상된 판매 사본: 차단·격리 → 확인 없는 복구 거부 → 확인 뒤 복구 (원래 본 저장 보존, 골드·가방 그대로, 격리 해제 기록 추가) → 거래 재개
C.Q1a=async db=>{if(!L().repairCopy)return {v:'DEFECT',d:'repairCopy 없음'};let env=await T.setup(db,3);await L().sell(env,'e:k:0');await L().sell(env,'e:k:1');L().close(env.idb);
 tamperSold(x=>x.slice(0,-1)+(x.slice(-1)==='A'?'B':'A'));const g0=T.main().gold,bag0=T.main().bag.length;localStorage.removeItem('brainpark-rpg2-corrupt-v1');
 env=await T.env(db);const rc=await L().reconcile(env);const no=await L().repairCopy(env);const yes=await L().repairCopy(env,{confirm:true});const d=T.main();
 const kept=!!localStorage.getItem('brainpark-rpg2-corrupt-v1');const rc2=await L().reconcile(env);const s=await L().sell(env,'e:k:2');const raw=await fin(env,db);const fv=await T.full(db);
 const safe=!rc.ok&&no.why==='confirm'&&yes.ok&&yes.repaired&&d.gold===g0&&d.bag.length===bag0&&kept&&rc2.ok&&s.ok&&T.main().gold===g0+102&&fv==='ok'&&raw.quar.length===2&&raw.recs.length===3;
 return {v:safe?'SAFE':'DEFECT',d:{rc:rc.why,noConfirm:no.why,repair:yes.ok?'ok':yes.why,gold:[g0,d.gold],kept,after:rc2.state,sell:s.ok?'ok':s.why,quar:raw.quar.length,full:fv}}};
// Q1b 사본 손상 + 정산 원본(레코드)도 손상 → 사본 복구 거부, 계속 차단 (Q2), 원본 그대로
C.Q1b=async db=>{if(!L().repairCopy)return {v:'DEFECT',d:'repairCopy 없음'};let env=await T.setup(db,3);await L().sell(env,'e:k:0');await L().sell(env,'e:k:1');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[0],{gold:99999})));tamperSold(x=>x.slice(0,-1)+(x.slice(-1)==='A'?'B':'A'));const main0=localStorage.getItem(K);
 env=await T.env(db);const rc=await L().reconcile(env);const yes=await L().repairCopy(env,{confirm:true});const rc2=await L().reconcile(env);const s=await L().sell(env,'e:k:2');const raw=await fin(env,db);
 const safe=!rc.ok&&!yes.ok&&!rc2.ok&&!s.ok&&localStorage.getItem(K)===main0&&raw.recs.length===2&&raw.recs[0].gold===99999;
 return {v:safe?'SAFE':'DEFECT',d:{rc:rc.why,repair:yes.ok?'ok':yes.why,after:rc2.why,sell:s.why}}};
// L1 형식 1(S1) 사본이 정산 원본과 맞음 → 전체 대조 뒤 형식 2 로 변환, 거래 계속
C.L1=async db=>{let env=await T.setup(db,3);await L().sell(env,'e:k:0');L().close(env.idb);const d0=T.main();d0.led.sold=toV1(d0.led.sold,'S');T.setMain(d0);
 env=await T.env(db);const rc=await L().reconcile(env);const ver=T.main().led.sold.slice(0,2);const s=await L().sell(env,'e:k:1');await fin(env,db);const fv=await T.full(db);
 return {v:rc.ok&&ver==='S2'&&s.ok&&fv==='ok'?'SAFE':'DEFECT',d:{rc:rc.state+':'+(rc.why||''),ver,sell:s.ok?'ok':s.why,full:fv}}};
// L2 형식 1 사본이 정산 원본과 다름(1건 빠짐) → 변환·정상화 없이 차단, 사본 원문 그대로
C.L2=async db=>{let env=await T.setup(db,3);await L().sell(env,'e:k:0');await L().sell(env,'e:k:1');L().close(env.idb);const d0=T.main();d0.led.sold=toV1(L().encodeIds(['e:k:1'],'S'),'S');T.setMain(d0);const before=T.main().led.sold;
 env=await T.env(db);const rc=await L().reconcile(env);const after=T.main().led.sold;const raw=await fin(env,db);
 return {v:!rc.ok&&after===before&&raw.quar.length>0?'SAFE':'DEFECT',d:{rc:rc.state+':'+(rc.why||''),unchanged:after===before,quar:raw.quar.length}}};
// S1 저장 공간 단계 안내 70·85·95% (한도를 줄여 결정적으로), 판매 5,000건·가방 500개 안내 유지
C.S1=async db=>{if(!L().spaceInfo)return {v:'DEFECT',d:'spaceInfo 없음'};T.prep(1);const d=T.main();const m=JSON.stringify(d).length;const lv=[];
 for(const f of [0.5,0.72,0.86,0.96]){const lim=Math.ceil((3*m+ (()=>{let u=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);u+=k.length+(localStorage.getItem(k)||'').length}return u-(localStorage.getItem(K)||'').length-(localStorage.getItem('brainpark-rpg2-backup-v1')||'').length})())/f);lv.push(L().spaceInfo({lsLimit:lim},d).level)}
 const n=L().notices(Object.assign({},d,{bag:Array(500).fill({uid:'x'})}),{lsLimit:1e7});
 return {v:JSON.stringify(lv)==='[0,70,85,95]'&&n.bag===true&&typeof n.space==='number'?'SAFE':'DEFECT',d:{levels:lv,notice:n}}};
// S2 공간 부족(안전한 정산 여유 없음, 안내 단계 95% 미만이어도) → 판매 차단, 기록·골드 그대로, 그 밖의 저장은 유지
C.S2=async db=>{let env=await T.setup(db,3);await L().sell(env,'e:k:0');const g0=T.main().gold;const m=JSON.stringify(T.main()).length;
 env.storage={estimate:async()=>({quota:1e7,usage:1e7-1000})};const sp=L().spaceInfo(env,T.main());   /* localStorage 는 여유(안내 단계 낮음), IDB 정산 여유만 부족 */const s=await L().sell(env,'e:k:1');
 const sv=await BP2.SAVE.tx('probe',dd=>{dd.gold+=1;return true});const raw=await fin(env,db);
 return {v:!s.ok&&/space/.test(s.why)&&sp.level<95&&T.main().gold===g0+1&&sv.ok&&raw.recs.length===1?'SAFE':'DEFECT',d:{level:sp.level,u:sp.u,sell:s.why,otherSave:sv.ok,gold:T.main().gold}}};
// P1 잠금 밖 사전 검증: 손상된 원장이면 후보를 만들지 않고, 잠금 안 대조가 다시 검증해 차단
C.P1=async db=>{if(!L().preverify)return {v:'DEFECT',d:'preverify 없음'};let env=await T.setup(db,3);await L().sell(env,'e:k:0');await L().sell(env,'e:k:1');L().close(env.idb);
 const raw0=await T.raw(db);await T.mutate(db,['rec'],t=>t.objectStore('rec').put(Object.assign({},raw0.recs[0],{gold:99999})));
 env=await T.env(db);const pv=await L().preverify(env);const rc=await L().reconcile(env);const s=await L().sell(env,'e:k:2');await fin(env,db);
 return {v:!pv.ok&&!env.verified&&!rc.ok&&!s.ok?'SAFE':'DEFECT',d:{pre:pv.ok?'ok':pv.why,rc:rc.why,sell:s.why}}};
// P2 사전 검증 통과 → 잠금 안에서는 같은 지점 확인만('same'). 그 사이 다른 창의 판매로 메타가 움직이면 이어진 기록만 확인('inc')
C.P2=async db=>{if(!L().preverify)return {v:'DEFECT',d:'preverify 없음'};let env=await T.setup(db,4);await L().sell(env,'e:k:0');L().close(env.idb);
 env=await T.env(db);const pv=await L().preverify(env);const rc=await L().reconcile(env);const other=await T.env(db);await L().sell(other,'e:k:1');L().close(other.idb);
 const rc2=await L().reconcile(env);const s=await L().sell(env,'e:k:2');await fin(env,db);const fv=await T.full(db);
 return {v:pv.ok&&rc.ok&&rc.verify==='same'&&rc2.ok&&rc2.verify==='inc'&&s.ok&&T.main().gold===303&&fv==='ok'?'SAFE':'DEFECT',d:{pre:pv.ok,rc:rc.verify,rc2:rc2.verify,sell:s.ok,gold:T.main().gold,full:fv}}};
window.__C=C;
})();