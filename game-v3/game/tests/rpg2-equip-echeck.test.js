// Phase 28.7-3E: 장비 연결 전 필수 검사 E2 (트랜잭션 종료 대기 상한 초과) — Node, 가짜 잠금·가짜 트랜잭션
// E1·E3 은 실제 IndexedDB 가 필요해 tests/rpg2-equip-flow-ui.test.js 에 있다.
// 검사 대상은 rpg2/save.js 의 settle drain (상한 env.drainMs, 기본 10초). 시간을 줄이려 drainMs 를 작게 둔다 (동작 규칙은 같다).
'use strict';
const {check,done}=require('./_util');
const ST=require('../rpg2/store.js'),SK=require('../rpg2/save.js'),RU=require('../rpg2/rules.js');
RU.setMode('test',{allSkills:true});const cfg=RU.cfg();
function mkLs(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={held:()=>held,
 request(name,opt,cb){return new Promise((ok,no)=>{const item={cb,ok,no};if(opt&&opt.signal)opt.signal.addEventListener('abort',()=>{const i=q.indexOf(item);if(i>=0){q.splice(i,1);no(Object.assign(new Error('abort'),{name:'AbortError'}))}});q.push(item);pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}
 return L}
// 끝나지 않는 트랜잭션: abort() 를 불러도 complete·abort 이벤트가 오지 않는다 (브라우저 결함·멈춘 IDB 를 흉내)
function stuckTx(){const ev={};return {aborted:0,abort(){this.aborted++},addEventListener(k,f){ev[k]=f},fire(k){ev[k]&&ev[k]()}}}
const base=()=>{const d=ST.defaults();ST.chooseClass(d,'mage',cfg);return d};
(async()=>{
 // E2-1 시간 초과 거래 + 멈춘 트랜잭션: abort 요청, 상한 뒤 잠금 해제, drainStuck 기록, 늦은 쓰기 거부
 {const ls=mkLs();ST.saveSafe(ls,base());const L=mkLocks();const S=SK.create({ls,locks:L,drainMs:300});
  const t=stuckTx();let ctxRef=null;const t0=Date.now();
  const r=await S.settle('e2',async ctx=>{ctxRef=ctx;ctx.track(t);await new Promise(()=>{})},{timeoutMs:100});
  const dt=Date.now()-t0;
  check(r.ok===false&&r.why==='timeout','E2: 끝나지 않는 거래는 시간 초과로 실패');
  check(t.aborted===1,'E2: 시간 초과 때 남은 트랜잭션에 취소 요청');
  check(dt>=380&&dt<3000,'E2: 상한(drainMs)까지 잠금을 쥔 뒤 해제 ('+dt+'ms)');
  check(S.stats.drainStuck===1,'E2: drainStuck 기록 (진단 값)');
  check(!L.held(),'E2: 상한 뒤 잠금이 풀려 교착 없음');
  let stale=null;try{ctxRef.saveMain(d=>{d.gold=999999;return true})}catch(e){stale=e.why||e.message}
  check(stale==='stale'&&ST.loadSafe(ls).d.gold!==999999,'E2: 해제 뒤 늦은 콜백의 본 저장 쓰기는 거부');
  const r2=await S.settle('after',async ctx=>{const d=ctx.readMain();return {ok:!!d}});
  check(r2.ok,'E2: 해제 뒤 일반 저장 거래는 정상');
  const LG=require('../rpg2/ledger.js');const env={SAVE:S,idb:{ok:true,closed:false,name:'x'},price:()=>1};
  const s1=await LG.sell(env,'e:k:00000001');const b1=await LG.openBox(env,'b1',()=>null);
  check(s1.why==='drain-stuck'&&b1.why==='drain-stuck','E2 (3차): drainStuck 뒤 같은 세션의 판매·개봉(위험 거래)은 거부 '+JSON.stringify([s1.why,b1.why]))}
 // E2-2 오류 거래 + 늦게 끝나는 트랜잭션: 상한 안에 끝나면 끝날 때까지 기다린 뒤 해제 (drainStuck 없음)
 {const ls=mkLs();ST.saveSafe(ls,base());const L=mkLocks();const S=SK.create({ls,locks:L,drainMs:2000});
  const t=stuckTx();setTimeout(()=>t.fire('abort'),150);
  const r=await S.settle('e2b',async ctx=>{ctx.track(t);throw new Error('boom')});
  check(r.ok===false&&r.why==='error'&&t.aborted===1,'E2: 오류 거래도 남은 트랜잭션 취소 요청');
  check(!S.stats.drainStuck&&S.stats.drained===1,'E2: 상한 안 종료는 끝남 확인 뒤 해제 (drainStuck 0)')}
 // E2-3 기본 상한 10초 (코드 값 고정: 바뀌면 E2 재검토)
 {const src=require('fs').readFileSync(require('path').join(__dirname,'..','rpg2','save.js'),'utf8');
  check(/env\.drainMs\|\|10000/.test(src),'E2: 기본 상한 10초 유지')}
 done('장비 연결 전 검사 E2');
})().catch(e=>{console.error(e);process.exit(1)});
