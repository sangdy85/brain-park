// Phase 28.7-3A0 D1 저장 방식 비교 측정 (CI 단계 아님, 설계 자료). Chromium.
// 가상 장비만 사용 (검사 전용 고정 값, 운영 마스터·확률·가격과 무관). 제품 코드는 쓰지 않는다 (페이지 안에서 측정용 코드만 실행).
//   A  : localStorage 유지 + 정산 기록 형식 최적화 (본 저장 sold 사본 유지(N9) — 짧은 ID 문자열, 정산 저널은 배열 묶음)
//   B  : 캐릭터·전투는 localStorage 그대로(본 저장 sold 사본 유지), 대량 정산 기록(tx·box)은 IndexedDB 분리
//   C  : 캐릭터·백업·정산 기록 모두 IndexedDB (한 트랜잭션)
//   A0 : 지금 설계(장비 설계서 9.5) 그대로 localStorage — 비교 기준 (A0 문서 9절과 같은 모양)
// 출력: /tmp/a0/d1.json (+ 표 요약)
const {chromium}=require('playwright');const U=require('./_util');const fs=require('fs');
const PORT=+process.env.PORT||8951,J=JSON.stringify,OUT=process.env.OUT||'/tmp/a0/d1.json';
const SOLD=[1000,5000,10000,50000],BAG=[0,100,500],BOX=[0,100,1000];
/* ---------- 가상 데이터 ---------- */
// 가상 ID: 앞 8자리는 일련번호(16진) 라 충돌 없음 (첫 측정은 32비트 해시만 써서 50,000건 중 195건이 겹쳤다 — 측정 한계로 기록)
const hx=(i,n)=>(i.toString(16).padStart(8,'0')+(i*2654435761>>>0).toString(16).padStart(8,'0')).slice(0,n);
const item=(i,src)=>({uid:'e:'+(src||'k')+':'+hx(i,14),mv:1,slot:'top',cls:'mage',lv:12,grade:'legend',main:{stat:'def',v:123},
 opts:[{k:'sub',stat:'hp',v:45},{k:'sub',stat:'mp',v:12},{k:'extra',stat:'atk',v:7}],from:{src:'kill',mon:'goblinKing',key:'bmxini37y6kvk6e1:3',bid:null,at:1796973253407},sum:hx(i,8)});
const ST=require('../rpg2/store.js'),RU=require('../rpg2/rules.js');
function base(){const d=ST.defaults();ST.chooseClass(d,'mage',RU.cfg());d.sf=2;return d}
/* A0(지금 설계): 본 저장 sold{uid:txid}·sx{txid:1}·opened{bid:uid}·ox{bid:1}, 정산 저널 {tx, sold, box(장비 객체 포함)} */
function buildA0(n,g,x){const d=base();d.sold={};d.sx={};d.opened={};d.ox={};d.bag=[];const L={v:1,tx:{},sold:{},box:{}};
 for(let i=0;i<n;i++){const it=item(i),tx='sell:'+it.uid;L.tx[tx]={uid:it.uid,gold:1234,st:'done',at:1796973253407+i,cid:'mage',mv:1,grade:'legend',lv:12,slot:'top'};L.sold[it.uid]=tx;d.sold[it.uid]=tx;d.sx[tx]=1}
 for(let i=0;i<g;i++)d.bag.push(item(1e6+i));
 for(let i=0;i<x;i++){const bid='b:'+hx(2e6+i,12),it=item(2e6+i,'box');L.box[bid]={st:'done',uid:it.uid,mv:1,item:it,src:{lv:2,kind:'armor',from:'orc',at:1796973253407},at:1796973253407,cid:'mage'};d.opened[bid]=it.uid;d.ox[bid]=1}
 return {d,L}}
/* A(최적화): 짧은 ID(14자 hex) 를 쓰고, 본 저장 sold 사본 = ID 를 이어 붙인 문자열 1개, opened = 'bid=uid' 이어 붙인 문자열.
   정산 저널 tx = [ID, 금액, 상태, 시각(36진), mv, 등급코드, lv, 부위코드] 배열. 상자 기록은 장비 객체 그대로 보존(N10). 같은 정보, 이름·구조만 줄임 */
function buildA(n,g,x){const d=base();d.bag=[];const ids=[],tx=[],box=[];let op='';
 for(let i=0;i<n;i++){const u=hx(i,14);ids.push(u);tx.push([u,1234,1,(1796973253407+i).toString(36),1,5,12,1])}
 for(let i=0;i<g;i++)d.bag.push(item(1e6+i));
 for(let i=0;i<x;i++){const bid=hx(2e6+i,12),it=item(2e6+i,'box');op+=bid+'='+hx(2e6+i,14)+',';box.push([bid,1,1,(1796973253407).toString(36),it])}
 d.sold=ids.join(',');d.opened=op;d.sxn=n;const L={v:2,tx,box};return {d,L}}
function sizes(kind,n,g,x){if(kind==='A0'){const {d,L}=buildA0(n,g,x);const m=J(d);return {main:m.length,backup:J({v:1,at:1,sum:'abcdef01',data:m}).length,ledger:J(L).length}}
 const {d,L}=buildA(n,g,x);const m=J(d);const bk=J({v:1,at:1,sum:'abcdef01',data:m}).length;
 if(kind==='A')return {main:m.length,backup:bk,ledger:J(L).length};
 if(kind==='B')return {main:m.length,backup:bk,ledgerIdb:J(L).length};   // B: 정산 기록은 IndexedDB (아래 실측 usage 로 따로)
 return {idbChar:m.length,idbBackup:m.length,idbLedger:J(L).length}}  // C 도 N9 에 따라 캐릭터에 sold 사본 포함
const IDBJS=`window.IDB={open:(name)=>new Promise((ok,no)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore('char');db.createObjectStore('tx');db.createObjectStore('box')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),
 put:(db,stores,fn)=>new Promise((ok,no)=>{const t=db.transaction(stores,'readwrite');fn(t);t.oncomplete=()=>ok(true);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||new Error('abort'))}),
 count:(db,s)=>new Promise(ok=>{const r=db.transaction(s).objectStore(s).count();r.onsuccess=()=>ok(r.result)}),
 getAll:(db,s)=>new Promise(ok=>{const r=db.transaction(s).objectStore(s).getAll();r.onsuccess=()=>ok(r.result)}),
 get:(db,s,k)=>new Promise(ok=>{const r=db.transaction(s).objectStore(s).get(k);r.onsuccess=()=>ok(r.result)}),
 del:(name)=>new Promise(ok=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=r.onerror=r.onblocked=()=>ok()})};`;
(async()=>{const out={sizes:[],quota:null,idb:[],timing:[],multitab:{},crash:{},notes:[]};
 for(const k of ['A0','A','B','C'])for(const n of SOLD)for(const g of BAG)for(const x of BOX)out.sizes.push({kind:k,sold:n,bag:g,box:x,...sizes(k,n,g,x)});
 const srv=await U.serve(PORT);const b=await chromium.launch();try{
  const ctx=await b.newContext();await ctx.addInitScript({content:IDBJS});const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${PORT}/index.html#bptest`);
  out.quota=await p.evaluate(async()=>{const e=await navigator.storage.estimate();return {quota:e.quota,usage:e.usage,persisted:navigator.storage.persisted?await navigator.storage.persisted():null}});
  const cdp=await ctx.newCDPSession(p);
  /* 1) IndexedDB 실제 사용량 (B·C 의 정산 기록을 레코드 1건 = 판매 1건·개봉 1건으로) */
  for(const [n,x] of [[1000,0],[5000,0],[10000,1000],[50000,1000]]){const {L}=buildA(n,0,x);
   const r=await p.evaluate(async([tx,box])=>{await IDB.del('d1u');const u0=(await navigator.storage.estimate()).usage;const db=await IDB.open('d1u');
     for(let i=0;i<tx.length;i+=2000)await IDB.put(db,['tx'],t=>{for(const r of tx.slice(i,i+2000))t.objectStore('tx').put(r,r[0])});
     for(let i=0;i<box.length;i+=500)await IDB.put(db,['box'],t=>{for(const r of box.slice(i,i+500))t.objectStore('box').put(r,r[0])});
     await new Promise(r=>setTimeout(r,300));const u1=(await navigator.storage.estimate()).usage;const c=await IDB.count(db,'tx');db.close();await IDB.del('d1u');return {usageDelta:u1-u0,count:c}},[L.tx,L.box]);
   out.idb.push({sold:n,box:x,jsonChars:J(L).length,...r})}
  /* 2) 판매 1건 저장 시간 (7회 중앙값/최대) · 시작 때 읽기 시간 — CPU 1배·4배 */
  for(const thr of [1,4])for(const [n,g,x] of [[1000,100,100],[5000,500,100],[10000,500,1000],[50000,500,1000]]){await cdp.send('Emulation.setCPUThrottlingRate',{rate:thr});
   const A=buildA(n,g,x),A0=buildA0(n,g,x);
   const r=await p.evaluate(async([a0d,a0L,ad,aL])=>{const med=a=>{a.sort((x,y)=>x-y);return +a[a.length>>1].toFixed(2)},mx=a=>+Math.max(...a).toFixed(2);const res={};
     const lsSale=(d,L,opt)=>{const t0=performance.now();const s=JSON.stringify(d);localStorage.setItem('m',s);const ok=localStorage.getItem('m')===s;localStorage.setItem('b',JSON.stringify({v:1,at:1,sum:'x',data:s}));if(L)localStorage.setItem('l',JSON.stringify(L));return performance.now()-t0};
     for(const [k,d,L] of [['A0',a0d,a0L],['A',ad,aL]]){const ms=[];localStorage.clear();try{for(let i=0;i<7;i++)ms.push(lsSale(d,L));res[k]={save:{p50:med(ms),max:mx(ms)}};const t0=performance.now();JSON.parse(localStorage.getItem('m'));JSON.parse(localStorage.getItem('l'));res[k].load=+(performance.now()-t0).toFixed(2)}catch(e){res[k]={err:e.name}}localStorage.clear()}
     // B: 본 저장·백업(localStorage, 최적화 형식) + 정산 레코드 1건(IndexedDB) — 순서: IDB pend → LS 본 저장 → IDB done
     {await IDB.del('d1b');const db=await IDB.open('d1b');for(let i=0;i<aL.tx.length;i+=2000)await IDB.put(db,['tx'],t=>{for(const r of aL.tx.slice(i,i+2000))t.objectStore('tx').put(r,r[0])});
      const ms=[];for(let i=0;i<7;i++){const t0=performance.now();const rec=['new'+i,1234,0,'x',1,5,12,1];await IDB.put(db,['tx'],t=>t.objectStore('tx').put(rec,rec[0]));
       try{lsSale(ad,null)}catch(e){res.B={err:e.name};break}rec[2]=1;await IDB.put(db,['tx'],t=>t.objectStore('tx').put(rec,rec[0]));ms.push(performance.now()-t0)}
      if(!res.B)res.B={save:{p50:med(ms),max:mx(ms)}};const t0=performance.now();JSON.parse(localStorage.getItem('m'));const c=await IDB.count(db,'tx');res.B.load=+(performance.now()-t0).toFixed(2);
      const t1=performance.now();await IDB.getAll(db,'tx');res.B.loadAllLedger=+(performance.now()-t1).toFixed(2);db.close();await IDB.del('d1b');localStorage.clear()}
     // C: 캐릭터(N9: sold 사본 포함) + 백업 + 정산 레코드 1건을 한 트랜잭션
     {await IDB.del('d1c');const db=await IDB.open('d1c');for(let i=0;i<aL.tx.length;i+=2000)await IDB.put(db,['tx'],t=>{for(const r of aL.tx.slice(i,i+2000))t.objectStore('tx').put(r,r[0])});
      const ch=ad;const ms=[];for(let i=0;i<7;i++){const t0=performance.now();const rec=['newc'+i,1234,1,'x',1,5,12,1];
       await IDB.put(db,['char','tx'],t=>{t.objectStore('char').put(ch,'main');t.objectStore('char').put(ch,'backup');t.objectStore('tx').put(rec,rec[0])});ms.push(performance.now()-t0)}
      res.C={save:{p50:med(ms),max:mx(ms)}};const t0=performance.now();await IDB.get(db,'char','main');await IDB.count(db,'tx');res.C.load=+(performance.now()-t0).toFixed(2);
      const t1=performance.now();await IDB.getAll(db,'tx');res.C.loadAllLedger=+(performance.now()-t1).toFixed(2);db.close();await IDB.del('d1c')}
     return res},[A0.d,A0.L,A.d,A.L]).catch(e=>({err:e.message.slice(0,120)}));
   out.timing.push({cpu:thr+'x',sold:n,bag:g,box:x,...r})}
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  /* 3) 다중 탭 동시 정산: 두 탭이 각자 200건 판매를 동시에. 정답 = 골드 +400×1234, 기록 400건
        A: 공통 잠금 안에서 localStorage 다시 읽기·쓰기 / A-nolock: 잠금 없이(비교) / B: 잠금 안에서 IDB pend → LS → IDB done / C: IDB 트랜잭션 하나(잠금 없음) */
  const p2=await ctx.newPage();await p2.goto(`http://127.0.0.1:${PORT}/index.html#bptest`);
  const sellers={
   A:`async(tag)=>{for(let i=0;i<200;i++){await navigator.locks.request('d1-save',()=>{const d=JSON.parse(localStorage.getItem('m'));d.gold+=1234;d.sold+=tag+i+',';localStorage.setItem('m',JSON.stringify(d))});}}`,
   Anolock:`async(tag)=>{for(let i=0;i<200;i++){const d=JSON.parse(localStorage.getItem('m'));await new Promise(r=>setTimeout(r,0));d.gold+=1234;d.sold+=tag+i+',';localStorage.setItem('m',JSON.stringify(d))}}`,
   B:`async(tag)=>{const db=await IDB.open('d1m');for(let i=0;i<200;i++){const id=tag+i;await navigator.locks.request('d1-save',async()=>{await IDB.put(db,['tx'],t=>t.objectStore('tx').put([id,1234,0],id));
      const d=JSON.parse(localStorage.getItem('m'));d.gold+=1234;d.sold+=id+',';localStorage.setItem('m',JSON.stringify(d));await IDB.put(db,['tx'],t=>t.objectStore('tx').put([id,1234,1],id))})}db.close()}`,
   C:`async(tag)=>{const db=await IDB.open('d1m');for(let i=0;i<200;i++){const id=tag+i;await new Promise((ok,no)=>{const t=db.transaction(['char','tx'],'readwrite');const cs=t.objectStore('char');const g=cs.get('main');
      g.onsuccess=()=>{const d=g.result||{gold:0,n:0};d.gold+=1234;d.n++;cs.put(d,'main');t.objectStore('tx').put([id,1234,1],id)};t.oncomplete=ok;t.onerror=()=>no(t.error)})}db.close()}`};
  for(const k of ['A','Anolock','B','C']){await p.evaluate(async()=>{await IDB.del('d1m');localStorage.setItem('m',JSON.stringify({gold:0,sold:''}))});
   const t0=Date.now();await Promise.all([p.evaluate(`(${sellers[k]})('a')`),p2.evaluate(`(${sellers[k]})('b')`)]);const ms=Date.now()-t0;
   const r=await p.evaluate(async k=>{const d=JSON.parse(localStorage.getItem('m'));let idb=null;if(k==='B'||k==='C'){const db=await IDB.open('d1m');const c=await IDB.count(db,'tx');const ch=k==='C'?await IDB.get(db,'char','main'):null;db.close();idb={tx:c,char:ch}}
     return {lsGold:d.gold,lsSold:d.sold.split(',').filter(Boolean).length,idb}},k);
   const gold=k==='C'?r.idb.char.gold:r.lsGold,cnt=k==='C'?r.idb.char.n:r.lsSold;out.multitab[k]={ms,gold,expectGold:400*1234,records:cnt,idbTx:r.idb&&r.idb.tx,ok:gold===400*1234&&cnt===400&&(!r.idb||r.idb.tx===400)}}
  /* 4) 강제 종료 (탭 닫기) 중 부분 쓰기:
        C: 한 트랜잭션에 캐릭터+기록 1000건을 넣는 도중 탭을 닫음 → 다시 열어 둘 다 있거나 둘 다 없는지
        B: IDB pend 기록 → (LS 본 저장 전) 탭 닫음 → 다시 열면 pend 만 있고 본 저장 변화 없음 (정리 규칙으로 복구 가능한 상태인지) */
  {const P=await ctx.newPage();await P.goto(`http://127.0.0.1:${PORT}/index.html#bptest`);
   await P.evaluate(async()=>{await IDB.del('d1k');const db=await IDB.open('d1k');const t=db.transaction(['char','tx'],'readwrite');t.objectStore('char').put({gold:999},'main');for(let i=0;i<20000;i++)t.objectStore('tx').put([i,1234,1,'x'.repeat(50)],i)});
   await P.close({runBeforeUnload:false});await new Promise(r=>setTimeout(r,800));
   out.crash.C=await p.evaluate(async()=>{const db=await IDB.open('d1k');const ch=await IDB.get(db,'char','main');const c=await IDB.count(db,'tx');db.close();return {char:ch||null,tx:c}});
   out.crash.C.atomic=(out.crash.C.char===null&&out.crash.C.tx===0)||(!!out.crash.C.char&&out.crash.C.tx===20000);
   const Q=await ctx.newPage();await Q.goto(`http://127.0.0.1:${PORT}/index.html#bptest`);
   await Q.evaluate(async()=>{localStorage.setItem('m',JSON.stringify({gold:0,sold:''}));await IDB.del('d1j');const db=await IDB.open('d1j');await IDB.put(db,['tx'],t=>t.objectStore('tx').put(['s1',1234,0],'s1'));db.close()});
   await Q.close({runBeforeUnload:false});
   out.crash.B=await p.evaluate(async()=>{const m=JSON.parse(localStorage.getItem('m'));const db=await IDB.open('d1j');const g=await IDB.get(db,'tx','s1');db.close();return {lsGold:m.gold,pend:g,state:'IDB pend 만 있고 본 저장 변화 없음'}});}
  out.notes.push('IndexedDB 사용량은 navigator.storage.estimate().usage 차이 (압축·색인·여유 공간 포함 추정치)');
 }finally{await b.close();srv.kill()}
 fs.writeFileSync(OUT,J(out,null,1));
 const pick=out.sizes.filter(z=>(z.bag===500&&z.box===1000)||(z.bag===0&&z.box===0));
 for(const z of pick)console.log('SIZE '+J(z));console.log('QUOTA '+J(out.quota));out.idb.forEach(z=>console.log('IDB '+J(z)));out.timing.forEach(t=>console.log('TIME '+J(t)));console.log('MULTI '+J(out.multitab));console.log('CRASH '+J(out.crash))})();
