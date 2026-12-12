// Phase 28.7-3A-1 장비 정산 저장 기반 — 브라우저 장애 검사 (Chromium, 실제 IndexedDB·Web Locks·localStorage)
// 검사 전용 경로: 페이지에 rpg2/ledger.js 를 직접 불러 쓴다 (게임 화면·장비 기능에는 연결하지 않음). 가상 장비·검사용 고정 금액만 쓴다.
// 시나리오: 정상 판매·개봉·전체 검증 / 강제 종료 4시점(pend 전·후, 본 저장 뒤, done 뒤) / 같은 장비 중복 판매(같은 창·두 창) / 두 창 동시 정산 /
//   전투 보상 저장과 정산 동시 / 과거 백업 복원 / 상자 마스터 버전 변경 뒤 복원 / 기록 부분 삭제·변조(메타 같음) / sid 불일치·누락 /
//   정산 ID 충돌 / 저장 공간 부족(사전 추정·QuotaExceededError) / IndexedDB 연결 실패·종료 / Web Locks 없음 / 구버전 저장 접근 / 시간 초과 뒤 늦은 콜백
// N(기본 1): 반복 횟수 (핵심 동시 저장·장애 시나리오). ONLY=이름 쉼표 목록
const {chromium}=require('playwright');
const U=require('./_util'),{serve,check,done}=U;
const PORT=+process.env.PORT||8814,N=+process.env.N||1,ONLY=(process.env.ONLY||'').split(',').filter(Boolean),J=x=>JSON.stringify(x),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const url=`http://127.0.0.1:${PORT}/index.html#bptest`;
const HELP=`window.__T={
 async env(db,o){o=o||{};const h=await BP2.LEDGER.open(indexedDB,db);return Object.assign({SAVE:BP2.SAVE,idb:h,state:null,price:it=>it.p||100,hook:s=>window.__lhook?window.__lhook(s):null},o)},
 item(i,src){return {uid:(src==='box'?'e:box:'+i:'e:k:'+i),mv:1,slot:'top',cls:'mage',lv:12,grade:'g1',main:{stat:'def',v:1},opts:[{k:'sub',stat:'hp',v:1}],p:100+(typeof i==='number'?i:0)}},
 main(){return JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))},
 async prep(nItems){const ST=BP2.STORE,c=BP2.RULES.cfg();localStorage.clear();const d=ST.defaults();ST.chooseClass(d,'mage',c);d.gold=0;d.bag=[];for(let i=0;i<nItems;i++)d.bag.push(__T.item(i));ST.saveSafe(localStorage,d)},
 del(db){return new Promise(r=>{const q=indexedDB.deleteDatabase(db);q.onsuccess=q.onerror=q.onblocked=()=>r()})},
 async raw(db){const h=await BP2.LEDGER.open(indexedDB,db);const m=await BP2.LEDGER.readMeta(h);const all=await BP2.LEDGER.allRecs(h);const q=await BP2.LEDGER.quarList(h);BP2.LEDGER.close(h);return {meta:m,recs:all,quar:q}},
 async mutate(db,fn){const h=await BP2.LEDGER.open(indexedDB,db);await new Promise((ok,no)=>{const t=h.db.transaction(['meta','rec'],'readwrite');fn(t);t.oncomplete=ok;t.onerror=()=>no(t.error)});BP2.LEDGER.close(h)}
};`;
async function page(ctx){const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));await p.goto(url);await p.waitForFunction(()=>window.BP2&&BP2.SAVE&&BP2.STORE);
 await p.addScriptTag({url:'/rpg2/ledger.js'});await p.addScriptTag({content:HELP});p.errs=errs;return p}
const want=k=>!ONLY.length||ONLY.includes(k);

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();const R={};const tally=(k,ok,info)=>{const t=R[k]=R[k]||{n:0,bad:0,ex:[]};t.n++;if(!ok){t.bad++;if(t.ex.length<2)t.ex.push(info)}};
try{const ctx=await b.newContext({serviceWorkers:'block'});let p=await page(ctx);
 // ---------- 정상: 묶기·판매·개봉·전체 검증·안내·persist 기반 ----------
 if(want('basic')){const r=await p.evaluate(async()=>{await __T.prep(5);const DB='t-basic';await __T.del(DB);const L=BP2.LEDGER;const env=await __T.env(DB);
   const b1=await L.bind(env);const b2=await L.bind(env);const s1=await L.sell(env,'e:k:1');const s1b=await L.sell(env,'e:k:1');
   const o1=await L.openBox(env,'b1',bid=>__T.item(bid,'box'));const o1b=await L.openBox(env,'b1',()=>{throw new Error('regen')});
   const rc=await L.reconcile(env,{full:true});const fv=await L.fullVerify(env.idb,__T.main());const d=__T.main();
   const ps=await L.persistOnce(Object.assign({},env,{storage:{persist:async()=>{window.__pc=(window.__pc||0)+1;return false}}}));const ps2=await L.persistOnce(Object.assign({},env,{storage:{persist:async()=>{window.__pc++;return true}}}));
   const bk=JSON.parse(JSON.parse(localStorage.getItem('brainpark-rpg2-backup-v1')).data);
   return {b1,b2,s1:{ok:s1.ok,seq:s1.rec&&s1.rec.seq},s1b,o1:{ok:o1.ok},o1b:{ok:o1b.ok,already:o1b.already},rc,fv,gold:d.gold,bag:d.bag.map(x=>x.uid),led:{sid:d.led.sid.length,seq:d.led.seq,sold:L.decodeIds(d.led.sold,'S').ids,opened:L.decodeIds(d.led.opened,'O').ids},sf:d.sf,pc:window.__pc,ps,ps2,bkSid:bk.led&&bk.led.sid===d.led.sid,bkSeq:bk.led&&bk.led.seq}});
  check(r.b1.ok&&r.b1.created&&r.b2.ok&&r.b2.existed&&r.led.sid===32,'묶기: 128비트 sid 를 본 저장·IDB 메타에 같이, 두 번째는 그대로 '+J({b1:r.b1,b2:r.b2}));
  check(r.s1.ok&&r.s1.seq===1&&!r.s1b.ok&&/not-in-bag|dup/.test(r.s1b.why)&&r.gold===101,'판매: 기록된 금액 1번, 같은 장비 재판매 거부 '+J({s1b:r.s1b,gold:r.gold}));
  check(r.o1.ok&&r.o1b.ok&&r.o1b.already&&r.bag.includes('e:box:b1')&&r.led.opened.join()==='b1','상자: 개봉 1번, 다시 열기는 기록 그대로 (다시 생성 안 함)');
  check(r.rc.ok&&r.rc.state==='ok'&&r.fv.ok&&r.fv.n===2&&r.led.seq===2&&r.led.sold.join()==='e:k:1','빠른 대조·전체 검증 통과 (2건, 사본 일치) '+J(r.fv));
  check(r.sf===1,'운영 저장 형식 sf 그대로 (sf:2 활성화 없음) sf='+r.sf);
  check(r.ps.asked&&r.ps.granted===false&&r.ps2.ok&&r.ps2.asked===false&&r.pc===1,'persist 요청 1번만 (거절돼도 다시 묻지 않음) '+J({ps:r.ps,ps2:r.ps2,pc:r.pc}));
  check(r.bkSid&&r.bkSeq===2,'백업에도 같은 sid·순번');}
 // ---------- 강제 종료 4시점 ----------
 for(let i=0;i<N;i++)for(const step of ['pend-before','pend-after','main-after','done-after']){if(!want('crash'))break;const DB='t-crash';
  await p.evaluate(async DB=>{await __T.prep(3);await __T.del(DB);const env=await __T.env(DB);await BP2.LEDGER.bind(env);BP2.LEDGER.close(env.idb)},DB);
  const q=await page(ctx);await q.evaluate(async([DB,step])=>{window.__lhook=s=>{if(s===step){window.__hit=1;return new Promise(()=>{})}};const env=await __T.env(DB);window.__pr=BP2.LEDGER.sell(env,'e:k:2')},[DB,step]);
  await q.waitForFunction(()=>window.__hit===1,null,{timeout:10000});await q.close({runBeforeUnload:false});
  const r=await p.evaluate(async DB=>{const env=await __T.env(DB);const rc=await BP2.LEDGER.reconcile(env,{full:true});const rc2=await BP2.LEDGER.reconcile(env);const d=__T.main();const raw=await __T.raw(DB);BP2.LEDGER.close(env.idb);
   return {rc,rc2,gold:d.gold,bag:d.bag.map(x=>x.uid),seq:d.led.seq,recs:raw.recs.map(x=>x.st),quar:raw.quar.length}},DB);
  const sold=step!=='pend-before';const ok=r.rc.ok&&r.rc2.ok&&r.quar===0&&(sold?(r.gold===102&&!r.bag.includes('e:k:2')&&r.seq===1&&J(r.recs)==='["done"]'):(r.gold===0&&r.bag.includes('e:k:2')&&r.seq===0&&r.recs.length===0));
  tally('crash:'+step,ok,r)}
 // ---------- 같은 장비 동시 판매 (두 창) / 두 창 동시 정산 ----------
 for(let i=0;i<N;i++){if(!want('multi'))break;const DB='t-multi';
  await p.evaluate(async DB=>{await __T.prep(40);await __T.del(DB);const env=await __T.env(DB);await BP2.LEDGER.bind(env);BP2.LEDGER.close(env.idb)},DB);
  const q=await page(ctx);
  const job=(pg,ids)=>pg.evaluate(async([DB,ids])=>{const env=await __T.env(DB);const out=await Promise.all(ids.map(u=>BP2.LEDGER.sell(env,u)));BP2.LEDGER.close(env.idb);return out.map(x=>x.ok?'ok':x.why)},[DB,ids]);
  const A=Array.from({length:20},(_,k)=>'e:k:'+k),B=Array.from({length:20},(_,k)=>'e:k:'+(k+20));
  const [ra,rb,rc]=await Promise.all([job(p,A.concat(['e:k:5'])),job(q,B.concat(['e:k:5'])),job(q,['e:k:5'])]);
  const r=await p.evaluate(async DB=>{const env=await __T.env(DB);const fv=await BP2.LEDGER.fullVerify(env.idb,__T.main());BP2.LEDGER.close(env.idb);const d=__T.main();return {fv,gold:d.gold,bag:d.bag.length,seq:d.led.seq}},DB);
  const want5=[...ra,...rb,...rc].length;const okN=[...ra,...rb,...rc].filter(x=>x==='ok').length;const gold=Array.from({length:40},(_,k)=>100+k).reduce((a,x)=>a+x,0);
  tally('multi',okN===40&&r.gold===gold&&r.bag===0&&r.seq===40&&r.fv.ok,{okN,want5,r,ra,rb,rc});await q.close()}
 // ---------- 전투 보상 저장과 정산 동시 ----------
 for(let i=0;i<N;i++){if(!want('reward'))break;const DB='t-rw';
  await p.evaluate(async DB=>{await __T.prep(2);await __T.del(DB);const env=await __T.env(DB);await BP2.LEDGER.bind(env);BP2.LEDGER.close(env.idb)},DB);
  const q=await page(ctx);
  const r=await p.evaluate(async DB=>{let go;const g=new Promise(r=>go=r);window.__lhook=s=>s==='pend-after'?g:null;const env=await __T.env(DB);const ps=BP2.LEDGER.sell(env,'e:k:1');
   await new Promise(r=>setTimeout(r,30));const rw=BP2.SAVE.tx('reward',d=>{d.gold+=1000;d.paid['k:test']=1;return true});await new Promise(r=>setTimeout(r,30));window.__mid=__T.main().gold;go();const [a,c]=await Promise.all([ps,rw]);window.__lhook=null;
   return {a:a.ok,c:c.ok,mid:window.__mid}},DB);
  const r2=await q.evaluate(async()=>{const c=await BP2.SAVE.tx('reward2',d=>{d.gold+=10000;return true});return c.ok});
  const f=await p.evaluate(async DB=>{const env=await __T.env(DB);const rc=await BP2.LEDGER.reconcile(env,{full:true});BP2.LEDGER.close(env.idb);const d=__T.main();return {rc:rc.ok,gold:d.gold,paid:!!d.paid['k:test']}},DB);
  tally('reward',r.a&&r.c&&r2&&r.mid===0&&f.rc&&f.gold===101+1000+10000&&f.paid,{r,r2,f});await q.close()}
 // ---------- 과거 백업 복원 (판매 뒤 판매 전 저장이 돌아옴) ----------
 for(let i=0;i<N;i++){if(!want('restore'))break;const DB='t-rs';
  const r=await p.evaluate(async DB=>{await __T.prep(4);await __T.del(DB);const env=await __T.env(DB);await BP2.LEDGER.bind(env);const old=localStorage.getItem('brainpark-rpg2-v1');
   for(const u of ['e:k:0','e:k:1','e:k:2'])await BP2.LEDGER.sell(env,u);
   localStorage.setItem('brainpark-rpg2-v1',old);   // 판매 전 저장이 본 저장으로 돌아옴 (과거 백업 복원·이전 코드 창 덮어쓰기와 같은 상태)
   const rc=await BP2.LEDGER.reconcile(env);const d1=__T.main();const rc2=await BP2.LEDGER.reconcile(env,{full:true});const d2=__T.main();BP2.LEDGER.close(env.idb);
   return {rc,rc2:rc2.ok,g1:d1.gold,g2:d2.gold,bag:d2.bag.map(x=>x.uid),seq:d2.led.seq}},DB);
  tally('restore',r.rc.ok&&r.rc.rolled===3&&r.g1===303&&r.g2===303&&J(r.bag)==='["e:k:3"]'&&r.seq===3&&r.rc2,r)}
 // ---------- 상자: 마스터 버전 변경 뒤 복원 ----------
 for(let i=0;i<N;i++){if(!want('box'))break;const DB='t-box';
  const r=await p.evaluate(async DB=>{await __T.prep(0);await __T.del(DB);const env=await __T.env(DB);await BP2.LEDGER.bind(env);const old=localStorage.getItem('brainpark-rpg2-v1');
   const v1=bid=>Object.assign(__T.item(bid,'box'),{mv:1,main:{stat:'def',v:11}});const v2=bid=>{window.__regen=1;return Object.assign(__T.item(bid,'box'),{mv:2,main:{stat:'atk',v:99}})};
   const o=await BP2.LEDGER.openBox(env,'bx',v1);localStorage.setItem('brainpark-rpg2-v1',old);window.__regen=0;
   const o2=await BP2.LEDGER.openBox(env,'bx',v2);const d=__T.main();BP2.LEDGER.close(env.idb);return {o:o.ok,o2,bag:d.bag,regen:window.__regen}},DB);
  tally('box',r.o&&r.o2.ok&&r.o2.already&&r.regen===0&&r.bag.length===1&&r.bag[0].mv===1&&r.bag[0].main.v===11,r)}
 // ---------- 부분 삭제·변조 (메타는 그대로) ----------
 if(want('tamper')){for(const kind of ['delete','gold','gold+sum','swap']){const DB='t-tp';
  const r=await p.evaluate(async([DB,kind])=>{await __T.prep(4);await __T.del(DB);const env=await __T.env(DB);await BP2.LEDGER.bind(env);for(const u of ['e:k:0','e:k:1','e:k:2'])await BP2.LEDGER.sell(env,u);BP2.LEDGER.close(env.idb);
   const raw=await __T.raw(DB);const r2=raw.recs.find(x=>x.seq===2);
   await __T.mutate(DB,t=>{const s=t.objectStore('rec');if(kind==='delete')s.delete(r2.id);
    if(kind==='gold')s.put(Object.assign({},r2,{gold:99999}));
    if(kind==='gold+sum'){const x=Object.assign({},r2,{gold:99999});x.sum=BP2.LEDGER.sumOf(x);s.put(x)}
    if(kind==='swap'){const r3=raw.recs.find(x=>x.seq===3);s.put(Object.assign({},r2,{uid:r3.uid}))}});
   const env2=await __T.env(DB);const fast=await BP2.LEDGER.reconcile(env2);const full=await BP2.LEDGER.reconcile(env2,{full:true});const after=await BP2.LEDGER.reconcile(env2);const s=await BP2.LEDGER.sell(env2,'e:k:3');
   const raw2=await __T.raw(DB);BP2.LEDGER.close(env2.idb);return {fast:fast.state,full:full.state,fullWhy:full.why,after:after.why,sell:s.why,gold:__T.main().gold,recs:raw2.recs.length,quar:raw2.quar.length}},[DB,kind]);
  check(r.fast==='block'&&r.full==='block'&&r.after==='quarantined'&&r.sell==='state-quarantined'&&r.gold===303&&r.quar>0&&r.recs===(kind==='delete'?2:3),`기록 ${kind} (메타 같음): (3A-1 F3) 세션 첫 대조의 무결성 관문(전체 검증)이 바로 검출해 차단·격리, 이후 판매 차단, 원본·금액 그대로 `+J(r))}
  // 메타까지 맞춰 고친 변조 (연쇄 전체 재계산 + 메타 갱신): 본 저장의 연쇄 값과 달라 빠른 대조가 검출
  const r=await p.evaluate(async DB=>{await __T.prep(4);await __T.del(DB);const env=await __T.env(DB);await BP2.LEDGER.bind(env);for(const u of ['e:k:0','e:k:1'])await BP2.LEDGER.sell(env,u);BP2.LEDGER.close(env.idb);
   const raw=await __T.raw(DB);const L=BP2.LEDGER;let h=L.GENESIS;const nr=raw.recs.sort((a,b)=>a.seq-b.seq).map(x=>{const y=Object.assign({},x,{gold:x.seq===1?5000:x.gold});y.sum=L.sumOf(y);y.h=L.chainOf(h,y.sum);h=y.h;return y});
   await __T.mutate(DB,t=>{nr.forEach(x=>t.objectStore('rec').put(x));t.objectStore('meta').put(Object.assign({},raw.meta,{h}))});
   const env2=await __T.env(DB);const fast=await L.reconcile(env2);BP2.LEDGER.close(env2.idb);return fast},'t-tp2');
  check(!r.ok&&r.why==='diverged','기록·메타를 함께 고친 변조: 순번·개수는 같아도 본 저장 연쇄 값과 달라 빠른 대조가 차단 '+J(r))}
 // ---------- sid 불일치·누락, 구버전 저장 ----------
 if(want('sid')){const r=await p.evaluate(async()=>{const L=BP2.LEDGER;await __T.prep(2);await __T.del('t-sa');await __T.del('t-sb');
   const ea=await __T.env('t-sa');await L.bind(ea);await L.sell(ea,'e:k:0');const mainA=localStorage.getItem('brainpark-rpg2-v1');
   const eb=await __T.env('t-sb');await L.initMeta(eb.idb,L.newSid());const x1=await L.reconcile(eb);const x1b=await L.bind(eb);   // 다른 캐릭터의 기록 저장소
   const d=JSON.parse(mainA);delete d.led;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));   // 기록이 있는데 본 저장 sid 누락 (sid 를 모르는 구버전 창이 예전 값으로 덮은 상태)
   const ea2=await __T.env('t-sa');const x2=await L.reconcile(ea2);const x3=await L.bind(ea2);const s=await L.sell(ea2,'e:k:1');const d2=__T.main();
   [ea,eb,ea2].forEach(e=>L.close(e.idb));return {x1,x1b,x2,x3,s:s.why,led:!!d2.led,gold:d2.gold}});
  check(!r.x1.ok&&r.x1.why==='sid'&&!r.x1b.ok&&r.x1b.why==='sid','다른 캐릭터(sid) 기록 저장소: 차단, 묶기 거부 '+J({x1:r.x1,x1b:r.x1b}));
  check(!r.x2.ok&&r.x2.why==='sid-missing'&&!r.x3.ok&&r.x3.why==='sid-missing'&&/state-/.test(r.s)&&!r.led&&r.gold===100,'기록이 있는데 본 저장 sid 누락(구버전 창 덮어쓰기): 새 캐릭터·빈 기록으로 보지 않고 차단, 묶기 거부, 금액 그대로 '+J(r))}
 // ---------- 정산 ID 충돌 ----------
 if(want('dupid')){const r=await p.evaluate(async()=>{const L=BP2.LEDGER;await __T.prep(1);await __T.del('t-id');const env=await __T.env('t-id');await L.bind(env);const sid=__T.main().led.sid;
   const a=await L.appendPend(env.idb,{id:'sell:e:k:X',sid,kind:'sell',uid:'e:k:X',gold:1});const m1=await L.readMeta(env.idb);
   const b=await L.appendPend(env.idb,{id:'sell:e:k:X',sid,kind:'sell',uid:'e:k:Y',gold:999});const m2=await L.readMeta(env.idb);const rec=await L.getRec(env.idb,'sell:e:k:X');L.close(env.idb);
   return {a:a.ok,b,m1:m1.seq,m2:m2.seq,uid:rec.uid,gold:rec.gold}});
  check(r.a&&!r.b.ok&&r.b.why==='dup-id'&&r.m1===1&&r.m2===1&&r.uid==='e:k:X'&&r.gold===1,'같은 정산 ID 두 번째 기록: add 거부로 트랜잭션 취소, 원래 레코드·메타 그대로 (덮어쓰기 없음) '+J(r))}
 // ---------- 저장 공간 ----------
 if(want('space')){const r=await p.evaluate(async()=>{const L=BP2.LEDGER;await __T.prep(3);await __T.del('t-sp');const env=await __T.env('t-sp');await L.bind(env);
   const a=await L.sell(Object.assign(env,{lsLimit:1000}),'e:k:0');env.lsLimit=undefined;
   const b=await L.sell(Object.assign(env,{storage:{estimate:async()=>({quota:1000,usage:999})}}),'e:k:0');env.storage=undefined;
   const raw0=await __T.raw('t-sp');
   // 본 저장 쓰기에서 QuotaExceededError → pend 남음 → 공간이 생기면 다음 대조에서 1번 완료
   const orig=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='brainpark-rpg2-v1')throw new DOMException('full','QuotaExceededError');return orig.call(this,k,v)};
   let c;try{c=await L.sell(env,'e:k:1')}finally{Storage.prototype.setItem=orig}
   const raw1=await __T.raw('t-sp');const g1=__T.main().gold;const rc=await L.reconcile(env,{full:true});const g2=__T.main().gold;const raw2=await __T.raw('t-sp');L.close(env.idb);
   return {a:a.why,b:b.why,n0:raw0.recs.length,c:c.why,pend1:raw1.recs.map(x=>x.st),g1,rc:rc.ok,g2,st2:raw2.recs.map(x=>x.st),bag:__T.main().bag.map(x=>x.uid)}});
  check(r.a==='space-ls'&&r.b==='space-idb'&&r.n0===0,'공간 부족 추정(localStorage·IDB): 새 거래 시작 전 차단, 아무것도 쓰지 않음 '+J({a:r.a,b:r.b}));
  check(/^main-/.test(r.c)&&J(r.pend1)==='["pend"]'&&r.g1===0&&r.rc&&r.g2===101&&J(r.st2)==='["done"]'&&!r.bag.includes('e:k:1'),'본 저장 QuotaExceededError: 기록 삭제 없이 pend 로 남고, 공간이 생긴 뒤 대조에서 1번 완료 '+J(r))}
 // ---------- IDB 연결 실패·종료, Web Locks 없음 ----------
 if(want('conn')){const r=await p.evaluate(async()=>{const L=BP2.LEDGER;await __T.prep(2);await __T.del('t-cn');
   const no=await L.open(null,'x').catch(e=>({ok:false,why:'throw'}));const envN=Object.assign(await __T.env('t-cn'),{idb:{ok:false,why:'noidb'}});const a=await L.sell(envN,'e:k:0');
   const env=await __T.env('t-cn');await L.bind(env);window.__lhook=s=>{if(s==='pend-before')L.close(env.idb)};const b=await L.sell(env,'e:k:0');window.__lhook=null;
   const S2=BP2.SAVEK.create({ls:localStorage});const env3=Object.assign(await __T.env('t-cn'),{SAVE:S2});const c=await L.sell(env3,'e:k:0');L.close(env3.idb);
   const raw=await __T.raw('t-cn');return {no:no.why,a:a.why,b:b.why,c:c.why,recs:raw.recs.length,gold:__T.main().gold}});
  check(r.a==='state-idb-noidb'&&/closed|stale|error|state-idb/.test(r.b)&&r.c==='nolock'&&r.recs===0&&r.gold===0,'IDB 없음·연결 종료·Web Locks 없음: 거래 거부, 기록·금액 변화 없음 '+J(r))}
 // ---------- 시간 초과 뒤 늦게 도착한 콜백 ----------
 for(let i=0;i<N;i++){if(!want('late'))break;const r=await p.evaluate(async()=>{const L=BP2.LEDGER;await __T.prep(2);await __T.del('t-lt');const env=await __T.env('t-lt');await L.bind(env);
   let go;const g=new Promise(r=>go=r);window.__lhook=s=>s==='pend-after'?g:null;
   const a=await L.sell(env,'e:k:0',{timeoutMs:200});const g0=__T.main().gold;const t=await BP2.SAVE.tx('other',d=>{d.gold+=5;return true});go();window.__lhook=null;await new Promise(r=>setTimeout(r,100));
   const g1=__T.main().gold;const raw=await __T.raw('t-lt');const rc=await L.reconcile(env);const g2=__T.main().gold;const rc2=await L.reconcile(env,{full:true});const g3=__T.main().gold;L.close(env.idb);
   return {a:a.why,g0,t:t.ok,g1,st:raw.recs.map(x=>x.st),rc:rc.ok,g2,rc2:rc2.ok,g3}});
  tally('late',r.a==='timeout'&&r.g0===0&&r.t&&r.g1===5&&J(r.st)==='["pend"]'&&r.rc&&r.g2===105&&r.rc2&&r.g3===105,r)}
 // ---------- 결과 ----------
 const L={'crash:pend-before':'강제 종료: pend 기록 전 → 아무 변화 없음','crash:pend-after':'강제 종료: pend 기록 뒤·본 저장 전 → 대조에서 1번 앞으로 완료','crash:main-after':'강제 종료: 본 저장 뒤·done 전 → done 만',
  'crash:done-after':'강제 종료: done 뒤·잠금 해제 전 → 정상','multi':'두 창 동시 정산 40건 + 같은 장비 두 창 동시 판매: 판매 40, 같은 장비 1번, 금액 합 정확, 전체 검증 통과',
  'reward':'전투 보상 저장(같은 창·다른 창)과 정산 동시: 보상 저장은 정산 끝까지 기다렸다 반영, 둘 다 유실 없음','restore':'판매 3건 뒤 판매 전 저장 복원: 금액 정확히 1번 복원, 판 장비 부활 없음, 다시 대조해도 그대로',
  'box':'상자 개봉 뒤 개봉 전 저장 복원 + 마스터 버전 변경: 다시 만들지 않고 기록된 장비 객체(mv1) 그대로','late':'시간 초과로 잠금 해제 뒤 늦은 콜백: 본 저장 못 바꿈, 다른 저장은 진행, pend 는 다음 대조에서 1번 완료'};
 for(const [k,t] of Object.entries(R))check(t.bad===0,`${L[k]||k} (${t.n-t.bad}/${t.n})`+(t.bad?' '+J(t.ex):''));
 if(N>1)console.log('STATS '+J(Object.fromEntries(Object.entries(R).map(([k,t])=>[k,t.n-t.bad+'/'+t.n]))));
 check(!p.errs.length,'페이지 오류 없음 '+p.errs.slice(0,3).join(' | '));
 await ctx.close()}
catch(e){check(false,'실행 오류 '+e.message.split('\n')[0])}
finally{await b.close();srv.kill();done('rpg2-ledger-ui')}})();
