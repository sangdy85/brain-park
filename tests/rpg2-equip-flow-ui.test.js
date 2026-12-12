// Phase 28.7-3E 장비 통합 흐름 (Chromium, 실제 IndexedDB·Web Locks·localStorage) — 검사 전용 경로
// 실제 생성 엔진(시험 정책)으로 만든 장비를 3A-1 정산 기반(ledger)에 태운다. 게임 화면·장비 기능에는 연결하지 않는다.
// 시나리오: 상자 개봉 → 재접속 → 같은 상자 다시 열기 / 개봉 중 강제 종료(2시점) / 두 창 같은 상자 동시 개봉 / 생성 장비 판매·중복 판매 /
//   두 창 같은 장비 동시 판매 / 판매 뒤 과거 백업 복원 / 개봉 뒤 과거 백업 복원 + 다른 생성 결과(마스터·정책 변경 가정) / 손상 장비 판매 차단
// 가격은 검사용 고정표 (U10 판매 가격 미정, 제품 값 아님). N(기본 1) 반복.
const {chromium}=require('playwright');
const U=require('./_util'),{serve,check,done}=U;
const PORT=+process.env.PORT||8816,N=+process.env.N||1,J=x=>JSON.stringify(x);
const url=`http://127.0.0.1:${PORT}/index.html#bptest`;
const HELP=`window.J=JSON.stringify;window.__F={
 PRICE:{common:3,uncommon:5,rare:9,epic:20,legendary:40,mythic:80},
 // 시험 장비(test:true)는 시험 저장소(__lab)에만 쓸 수 있다 (3차: 운영 저장 유입 차단). 이 검사는 같은 키를 쓰되 시험 저장소로 표시한 저장 인스턴스를 쓴다
 ls:{__lab:true,getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k),key:i=>localStorage.key(i),get length(){return localStorage.length}},
 save(){return window.__FS||(window.__FS=BP2.SAVEK.create({ls:__F.ls,locks:navigator.locks,hook:(n,ph,r)=>typeof window.__r2saveHook==="function"?window.__r2saveHook(n,ph,r):null}))},
 async env(db){const h=await BP2.LEDGER.open(indexedDB,db);return {SAVE:__F.save(),ls:__F.ls,idb:h,state:null,allowTest:true,price:it=>__F.PRICE[it.grade],itemCheck:it=>BP2.EQUIP_GEN.checkItem(it),hook:s=>window.__lhook?window.__lhook(s):null}},
 gen(pol){return bid=>{const r=BP2.EQUIP_BAG.boxItem({lv:12,kind:'armor',from:'orc',at:1},bid,'mage',1,pol||BP2.EQUIP_GEN.TEST_POLICY);return r.ok?r.item:null}},
 main(){return JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))},
 prep(){const ST=BP2.STORE,c=BP2.RULES.cfg();localStorage.clear();const d=ST.defaults();ST.chooseClass(d,'mage',c);d.lv=12;d.gold=0;d.bag=[];ST.saveSafe(__F.ls,d)},
 del(db){return new Promise(r=>{const q=indexedDB.deleteDatabase(db);q.onsuccess=q.onerror=q.onblocked=()=>r()})},
 async fresh(db){__F.prep();await __F.del(db);const env=await __F.env(db);await BP2.LEDGER.bind(env);BP2.LEDGER.close(env.idb)}
};`;
async function page(ctx){const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));await p.goto(url);await p.waitForFunction(()=>window.BP2&&BP2.SAVE&&BP2.STORE&&BP2.RNG);
 for(const f of ['ledger','equip-data','equip-gen','equip','equip-bag'])await p.addScriptTag({url:'/rpg2/'+f+'.js'});await p.addScriptTag({content:HELP});p.errs=errs;return p}

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();const R={};const tally=(k,ok,info)=>{const t=R[k]=R[k]||{n:0,bad:0,ex:[]};t.n++;if(!ok){t.bad++;if(t.ex.length<2)t.ex.push(info);if(process.env.DBG)console.log(k,J(info))}};
try{const ctx=await b.newContext({serviceWorkers:'block'});const p=await page(ctx);
 for(let i=0;i<N;i++){
  // 1. 개봉 → 재접속 → 다시 열기 → 판매 → 중복 판매 → 손상 장비 판매 차단
  {const DB='f-basic';await p.evaluate(DB=>__F.fresh(DB),DB);
   const a=await p.evaluate(async DB=>{const env=await __F.env(DB);const o=await BP2.LEDGER.openBox(env,'b:1',__F.gen());BP2.LEDGER.close(env.idb);const d=__F.main();return {o:o.ok,bag:d.bag,want:__F.gen()('b:1')}},DB);
   const q=await page(ctx);const r=await q.evaluate(async DB=>{const env=await __F.env(DB);const rc=await BP2.LEDGER.reconcile(env,{full:true});const again=await BP2.LEDGER.openBox(env,'b:1',()=>{throw new Error('regen')});
     const uid=__F.main().bag[0].uid;const g=BP2.EQUIP_GEN.checkItem(__F.main().bag[0]);const s1=await BP2.LEDGER.sell(env,uid);const s2=await BP2.LEDGER.sell(env,uid);BP2.LEDGER.close(env.idb);const d=__F.main();
     return {rc:rc.ok,again,g,s1:s1.ok,s2:s2.why,gold:d.gold,bag:d.bag.length}},DB);await q.close();
   const item=a.bag[0];tally('box-open-reload-sell',a.o&&a.bag.length===1&&J(item)===J(a.want)&&item.uid==='e:box:b:1'&&r.rc&&r.again.ok&&r.again.already&&r.g===null&&r.s1&&['dup-sold','not-in-bag'].includes(r.s2)&&r.gold===({common:3,uncommon:5,rare:9,epic:20,legendary:40,mythic:80})[item.grade]&&r.bag===0,{a:{o:a.o,n:a.bag.length},r});
   const t=await p.evaluate(async DB=>{await __F.fresh(DB);const env=await __F.env(DB);await BP2.LEDGER.openBox(env,'b:2',__F.gen());const d=__F.main();d.bag[0].opts[0].v+=7;BP2.STORE.saveSafe(__F.ls,d);
     const s=await BP2.LEDGER.sell(env,d.bag[0].uid);BP2.LEDGER.close(env.idb);return {s:s.why,gold:__F.main().gold,bag:__F.main().bag.length}},DB);
   tally('broken-item-sell-blocked',t.s==='item-sum'&&t.gold===0&&t.bag===1,t)}
  // 2. 개봉 중 강제 종료 (기록 뒤·본 저장 뒤) → 정리 → 장비 정확히 1개
  for(const step of ['pend-after','main-after']){const DB='f-crash';await p.evaluate(DB=>__F.fresh(DB),DB);
   const q=await page(ctx);await q.evaluate(async([DB,step])=>{window.__lhook=s=>{if(s===step){window.__hit=1;return new Promise(()=>{})}};const env=await __F.env(DB);window.__pr=BP2.LEDGER.openBox(env,'b:9',__F.gen())},[DB,step]);
   await q.waitForFunction(()=>window.__hit===1,null,{timeout:10000});await q.close({runBeforeUnload:false});
   const r=await p.evaluate(async DB=>{const env=await __F.env(DB);const rc=await BP2.LEDGER.reconcile(env,{full:true});const o=await BP2.LEDGER.openBox(env,'b:9',()=>{throw new Error('regen')});BP2.LEDGER.close(env.idb);const d=__F.main();
     return {rc:rc.ok,o:o.ok&&o.already,bag:d.bag.map(x=>x.uid),same:J(d.bag[0])===J(__F.gen()('b:9'))}},DB);
   tally('box-crash:'+step,r.rc&&r.o&&J(r.bag)==='["e:box:b:9"]'&&r.same,r)}
  // 3. 두 창 같은 상자 동시 개봉 / 같은 장비 동시 판매
  {const DB='f-multi';await p.evaluate(DB=>__F.fresh(DB),DB);const q=await page(ctx);
   const open=pg=>pg.evaluate(async DB=>{const env=await __F.env(DB);const o=await BP2.LEDGER.openBox(env,'b:5',__F.gen());BP2.LEDGER.close(env.idb);return o.ok?(o.already?'already':'ok'):o.why},DB);
   const [x,y]=await Promise.all([open(p),open(q)]);const n1=await p.evaluate(()=>__F.main().bag.length);
   const sell=pg=>pg.evaluate(async DB=>{const env=await __F.env(DB);const s=await BP2.LEDGER.sell(env,'e:box:b:5');BP2.LEDGER.close(env.idb);return s.ok?'ok':s.why},DB);
   const [s1,s2]=await Promise.all([sell(p),sell(q)]);const d=await p.evaluate(()=>{const d=__F.main();return {bag:d.bag.length,gold:d.gold}});await q.close();
   const opens=[x,y].sort().join(','),sells=[s1,s2].filter(v=>v==='ok').length;
   tally('two-tabs-box-and-sell',(opens==='already,ok'||opens==='ok,unapplied'||opens==='already,ok')&&n1===1&&sells===1&&d.bag===0&&d.gold>0,{x,y,n1,s1,s2,d})}
  // 4. 판매 뒤 과거 백업 복원 → 장비 부활·골드 중복 없음
  {const DB='f-restore';const r=await p.evaluate(async DB=>{await __F.fresh(DB);const env=await __F.env(DB);await BP2.LEDGER.openBox(env,'b:7',__F.gen());const old=localStorage.getItem('brainpark-rpg2-v1');
     const s=await BP2.LEDGER.sell(env,'e:box:b:7');const g1=__F.main().gold;localStorage.setItem('brainpark-rpg2-v1',old);const rc=await BP2.LEDGER.reconcile(env,{full:true});const d=__F.main();
     const s2=await BP2.LEDGER.sell(env,'e:box:b:7');BP2.LEDGER.close(env.idb);return {s:s.ok,g1,rc:rc.ok,gold:d.gold,bag:d.bag.length,s2:s2.why}},DB);
   tally('restore-after-sell',r.s&&r.rc&&r.gold===r.g1&&r.bag===0&&r.s2&&r.s2!=='ok',r)}
  // 5. 개봉 뒤 과거 백업 복원 + 생성 결과가 달라진 경우(마스터·정책 변경 가정) → 기록된 장비 그대로
  {const DB='f-mv';const r=await p.evaluate(async DB=>{await __F.fresh(DB);const env=await __F.env(DB);const pre=localStorage.getItem('brainpark-rpg2-v1');
     await BP2.LEDGER.openBox(env,'b:8',__F.gen());const first=__F.main().bag[0];localStorage.setItem('brainpark-rpg2-v1',pre);
     const other=Object.assign({},BP2.EQUIP_GEN.TEST_POLICY,{id:'test-2',round:'floorMin1',necklace:'pickOne'});let regen=0;
     const o=await BP2.LEDGER.openBox(env,'b:8',bid=>{regen++;return __F.gen(other)(bid)});const rc=await BP2.LEDGER.reconcile(env,{full:true});BP2.LEDGER.close(env.idb);const d=__F.main();
     return {o:o.ok,regen,bag:d.bag.length,same:J(d.bag[0])===J(first),diff:J(__F.gen(other)('b:8'))!==J(first)}},DB);
   tally('restore-after-open-master-change',r.o&&r.regen===0&&r.bag===1&&r.same&&r.diff,r)}
  // 6. E1: 사전 검증(preverify) 뒤 같은 순번에서 본 저장 사본만 바뀜 (판매 기록 표시를 판매 전 값으로 되돌리고 장비를 가방에 되살림)
  //    잠금 안 관문은 'same' 으로 통과하지만, 정산 원본의 판매 기록 id 가 남아 있어 두 번째 판매는 막혀야 한다 (골드 중복 없음)
  {const DB='f-e1';const r=await p.evaluate(async DB=>{await __F.fresh(DB);const env=await __F.env(DB);await BP2.LEDGER.openBox(env,'b:e1',__F.gen());
     const before=__F.main();const sold0=before.led.sold;const item=before.bag[0];
     const s1=await BP2.LEDGER.sell(env,item.uid);const g1=__F.main().gold;const pv=await BP2.LEDGER.preverify(env);
     const d=__F.main();const seq=d.led.seq,hh=d.led.h;d.led.sold=sold0;d.bag.push(item);const w=BP2.STORE.saveSafe(__F.ls,d);
     const s2=await BP2.LEDGER.sell(env,item.uid);const d2=__F.main();
     const env2=await __F.env(DB);const rc=await BP2.LEDGER.reconcile(env2,{full:true});BP2.LEDGER.close(env2.idb);BP2.LEDGER.close(env.idb);
     return {s1:s1.ok,pv:pv.ok,kept:d2.led.seq===seq&&d2.led.h===hh,w:!!(w&&w.ok!==false),s2:s2.ok?'ok':s2.why,gold:d2.gold,g1,rc:rc.ok?'ok':rc.why}},DB);
   tally('E1-same-seq-copy-change',r.s1&&r.pv&&r.s2!=='ok'&&r.gold===r.g1&&r.rc!=='ok',r);if(i===0)console.log('E1 '+J(r))}
  //    E1b: 사본이 먼저 바뀐 뒤 사전 검증 → 전체 검증이 차이를 찾아 후보를 만들지 않음
  {const DB='f-e1b';const r=await p.evaluate(async DB=>{await __F.fresh(DB);const env=await __F.env(DB);await BP2.LEDGER.openBox(env,'b:e1b',__F.gen());
     const before=__F.main();const sold0=before.led.sold;const item=before.bag[0];await BP2.LEDGER.sell(env,item.uid);
     const d=__F.main();d.led.sold=sold0;d.bag.push(item);BP2.STORE.saveSafe(__F.ls,d);const pv=await BP2.LEDGER.preverify(env);
     const s2=await BP2.LEDGER.sell(env,item.uid);BP2.LEDGER.close(env.idb);return {pv:pv.ok?'ok':pv.why,s2:s2.ok?'ok':s2.why,gold:__F.main().gold}},DB);
   tally('E1b-copy-change-before-preverify',r.pv!=='ok'&&r.s2!=='ok',r);if(i===0)console.log('E1b '+J(r))}
  // 7. E3: 같은 세션에서 이미 검증한 정산 레코드가 손상됨 (IDB 레코드 값 직접 변경, sum 그대로)
  //    같은 세션의 다음 거래는 관문 'same' 으로 지나갈 수 있다(알려진 한계). 다음 세션의 전체 검증은 반드시 찾아 차단·격리해야 한다
  {const DB='f-e3';const r=await p.evaluate(async DB=>{await __F.fresh(DB);const env=await __F.env(DB);await BP2.LEDGER.openBox(env,'b:e3',__F.gen());await BP2.LEDGER.openBox(env,'b:e4',__F.gen());
     const rc0=await BP2.LEDGER.reconcile(env,{full:true});
     await new Promise((ok,no)=>{const t=env.idb.db.transaction(['rec'],'readwrite');const s=t.objectStore('rec');const g=s.get('box:b:e3');g.onsuccess=()=>{const x=g.result;x.item=Object.assign({},x.item,{grade:'mythic'});s.put(x)};t.oncomplete=ok;t.onerror=no});
     const s=await BP2.LEDGER.sell(env,'e:box:b:e4');const sameSession=s.ok?'ok':s.why;BP2.LEDGER.close(env.idb);
     const env2=await __F.env(DB);const rc=await BP2.LEDGER.reconcile(env2,{full:true});const s2=await BP2.LEDGER.sell(env2,'e:box:b:e3');const q=await BP2.LEDGER.quarList(env2.idb);BP2.LEDGER.close(env2.idb);
     return {rc0:rc0.ok,sameSession,rc:rc.ok?'ok':rc.why,s2:s2.ok?'ok':s2.why,quar:q.length,gold:__F.main().gold}},DB);
   tally('E3-same-session-record-damage',r.rc0&&r.rc!=='ok'&&r.s2!=='ok'&&r.quar>0,r);if(i===0)console.log('E3 '+J(r))}
  //    E3b (3차 보완): fullEvery=1 이면 같은 세션 다음 거래에서 전체 검증 → 손상 검출·격리, 거래 거부
  {const DB='f-e3b';const r=await p.evaluate(async DB=>{await __F.fresh(DB);const env=await __F.env(DB);env.fullEvery=1;await BP2.LEDGER.openBox(env,'b:x1',__F.gen());await BP2.LEDGER.openBox(env,'b:x2',__F.gen());
     await new Promise((ok,no)=>{const t=env.idb.db.transaction(['rec'],'readwrite');const s=t.objectStore('rec');const g=s.get('box:b:x1');g.onsuccess=()=>{const x=g.result;x.item=Object.assign({},x.item,{grade:'mythic'});s.put(x)};t.oncomplete=ok;t.onerror=no});
     const s=await BP2.LEDGER.sell(env,'e:box:b:x2');const q=await BP2.LEDGER.quarList(env.idb);BP2.LEDGER.close(env.idb);return {s:s.ok?'ok':s.why,quar:q.length,gold:__F.main().gold}},DB);
   tally('E3b-in-session-detect',r.s!=='ok'&&r.quar>0&&r.gold===0,r);if(i===0)console.log('E3b '+J(r))}
  // 시험 장비 차단: 시험 환경 표시(allowTest)가 없는 정산 경로는 시험 장비 개봉·판매를 거부
  {const DB='f-testitem';const r=await p.evaluate(async DB=>{await __F.fresh(DB);const env=await __F.env(DB);env.allowTest=false;const o=await BP2.LEDGER.openBox(env,'b:t1',__F.gen());
     env.allowTest=true;await BP2.LEDGER.openBox(env,'b:t2',__F.gen());env.allowTest=false;const s=await BP2.LEDGER.sell(env,'e:box:b:t2');BP2.LEDGER.close(env.idb);const d=__F.main();
     return {o:o.ok?'ok':o.why,s:s.ok?'ok':s.why,bag:d.bag.length,gold:d.gold}},DB);
   tally('test-item-blocked',r.o==='test-item'&&r.s==='test-item'&&r.bag===1&&r.gold===0,r)}
 }
 const errs=p.errs.filter(e=>!/favicon/.test(e));check(errs.length===0,'페이지 오류 없음: '+errs.slice(0,3).join(' | '))
}catch(e){console.log(e);check(false,'예외 '+e.message)}finally{await b.close();srv.kill()}
for(const [k,t] of Object.entries(R)){check(t.bad===0,`${k}: ${t.n-t.bad}/${t.n}`+(t.bad?' '+J(t.ex).slice(0,400):''))}
console.log('SUMMARY '+J(Object.fromEntries(Object.entries(R).map(([k,t])=>[k,`${t.n-t.bad}/${t.n}`]))));
done('장비 통합 흐름');})();
