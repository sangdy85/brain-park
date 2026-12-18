/* 두뇌 RPG · Phase 28.7-3A0 공통 저장 잠금 (save safety)
   - 캐릭터 저장(본 저장·백업·보존 키)과 판정 반영을 바꾸는 모든 경로는 SAVE.tx / SAVE.run 안에서만 쓴다.
   - 잠금: Web Locks 배타 잠금 'brainpark-rpg2-save'. 잠금 안의 일은 동기 코드 한 덩어리 (await·입력·애니메이션 없음, 수 ms).
   - tx(name, change): 잠금 → 최신 본 저장 다시 읽기(loadSafe: 필요하면 백업 복원·Lv51+ 보정을 여기서 씀) → change(d) 로 그 기능의 필드만 바꿈
       → saveSafe(본 저장 → 다시 읽어 확인 → 백업) → 잠금 해제. 화면이 예전에 읽어 둔 G 를 쓰지 않는다.
     change(d, r) 가 false 또는 {ok:false, why} 를 돌려주면 저장하지 않는다. {ok:true, noSave:true} 는 읽기만.
   - run(name, fn): 잠금 안에서 fn() 만 (판정 저널 REC.commit 처럼 스스로 다시 읽고 쓰는 동기 함수용).
   - 재진입: 잠금 안 동기 코드에서 다시 tx/run 을 부르면 기다리지 않고 {ok:false, why:'reentrant'} (같은 창이 같은 잠금을 다시 기다리면 영원히 멈추므로).
   - 잠금 순서: 전투 잠금(brainpark-rpg2-battle) → 저장 잠금. 저장 잠금 안에서 전투 잠금을 요청하지 않는다.
   - Web Locks 가 없으면(safe=false) 잠금 없이 같은 절차(다시 읽기 → 필드만 변경 → 저장)를 한 동기 작업으로 실행한다.
     몇 ms~몇 초 간격의 잃어버린 갱신은 막지만, 두 창이 같은 순간(같은 ms 안) 읽고 쓰는 경우의 배타성은 보장하지 않는다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const ST=isNode?require('./store.js'):root.BP2.STORE;
const NAME='brainpark-rpg2-save';
const APP='a0-2026-12-11';   // 앱 빌드 표시 (버전 확인 채널용, 저장 형식은 STORE.SF)
const now=()=>(root.performance&&root.performance.now)?root.performance.now():Date.now();
/* env = {ls, locks (navigator.locks 또는 같은 모양), timeoutMs (기본 8000), hook (테스트: async (name, phase) — 잠금을 얻은 뒤·풀기 전)} */
function create(env){env=env||{};
 const locks=env.locks&&typeof env.locks.request==='function'?env.locks:null;
 const S={NAME,safe:!!locks,stats:{by:{},tx:0,ok:0,fail:0,busy:0,reentrant:0,waitMs:0,waitMax:0,holdMax:0,pending:0,pendingMax:0,last:null}};
 let inBody=false,active=0;const waiters=[];
 const settle=()=>{if(active===0)while(waiters.length)waiters.shift()()};
 const st=S.stats;
 function body(kind,name,fn){inBody=true;const t0=now();try{return fn()}finally{inBody=false;const h=now()-t0;if(h>st.holdMax)st.holdMax=h}}
 /* tx 의 잠금 안 동기 본문 */
 function txBody(name,change){const r=ST.loadSafe(env.ls);
  if(r.status==='broken')return {ok:false,why:r.why==='version'?'future':'broken',r,d:null};
  const d=r.d;let res=true;try{res=change?change(d,r):true}catch(e){return {ok:false,why:'error',error:String(e&&e.message||e),r,d}}
  if(res===false||(res&&res.ok===false))return Object.assign({ok:false,why:'rejected'},res&&typeof res==='object'?res:{},{r,d});
  if(res&&res.noSave)return Object.assign({},res,{ok:true,saved:false,r,d});
  const sv=ST.saveSafe(env.ls,d);return Object.assign({},res&&typeof res==='object'?res:{},sv,{saved:!!sv.ok,r,d})}
 function exec(name,inner){if(inBody){st.reentrant++;return Promise.resolve({ok:false,why:'reentrant',name})}
  st.tx++;const t0=now();(st.by[name]=st.by[name]||{n:0,ok:0}).n++;active++;
  const done=r=>{if(r&&r.ok){st.ok++;st.by[name].ok++}else st.fail++;st.last={name,ok:!!(r&&r.ok),why:r&&r.why||null};active--;settle();return r};
  if(!locks)return Promise.resolve(done(body('tx',name,inner)))
  st.pending++;st.pendingMax=Math.max(st.pendingMax,st.pending);
  const ac=typeof AbortController!=='undefined'?new AbortController():null;let timer=null;
  if(ac)timer=setTimeout(()=>ac.abort(),env.timeoutMs||8000);
  let granted=false;
  return locks.request(NAME,ac?{mode:'exclusive',signal:ac.signal}:{mode:'exclusive'},async()=>{if(timer)clearTimeout(timer);granted=true;st.pending--;
   const w=now()-t0;st.waitMs+=w;if(w>st.waitMax)st.waitMax=w;
   if(env.hook)await env.hook(name,'acquired');
   const r=body('tx',name,inner);
   if(env.hook)await env.hook(name,'release',r);
   return r}).then(done,e=>{if(timer)clearTimeout(timer);if(!granted)st.pending--;st.busy++;return done({ok:false,why:ac&&ac.signal.aborted?'busy':'lock',error:String(e&&e.name||e)})})}
 S.tx=(name,change)=>exec(name,()=>txBody(name,change));
 S.run=(name,fn)=>exec(name,()=>{try{return fn()}catch(e){return {ok:false,why:'error',error:String(e&&e.message||e)}}});
 S.inBody=()=>inBody;
 /* Phase 28.7-3A-1: 비동기 정산 경로 settle(name, fn, opt) — 장비 정산(IndexedDB)처럼 await 가 필요한 거래용.
    - 같은 공통 잠금 'brainpark-rpg2-save' 를 fn 이 끝날 때까지(Promise 완료까지) 쥔다. 다른 창은 물론 같은 창의 tx/run/settle 도 잠금을 기다린다
      (inBody 는 아래 ctx.saveMain 의 동기 구간에서만 켜지므로, await 중에 들어온 같은 창 요청이 'reentrant' 로 잘못 거부되지 않는다).
    - fn(ctx): ctx.readMain() 잠금 안 최신 본 저장 (repair 포함, 망가졌으면 null), ctx.saveMain(change) 동기 loadSafe → change → saveSafe,
      ctx.check() 이 거래가 아직 살아 있는지. 잠금이 풀린 뒤(시간 초과·예외·완료)에는 ctx 의 모든 동작이 'stale' 예외 → 늦게 도착한 콜백은 저장을 바꾸지 못한다.
    - 시간 초과 opt.timeoutMs(기본 env.settleMs 또는 5000) → {ok:false, why:'timeout'}. 잠금 대기 초과(8초)는 'busy'.
    - 3A-1 F1: ctx.track(t) 로 등록한 IndexedDB 쓰기 트랜잭션은 거래가 끝날 때(시간 초과·오류면 abort 요청 뒤) 완료·취소가 확인될 때까지 잠금을 쥔다
      (상한 env.drainMs 기본 10초, 넘으면 stats.drainStuck 기록 뒤 해제해 교착을 막는다). ctx.readRaw()·ctx.preserve(raw, why) 는 잠금 안 원문 읽기·손상 원본 보존.
    - Web Locks 가 없으면 하지 않는다 ({ok:false, why:'nolock'}, N7: 안전한 동시 저장을 보장할 수 없는 브라우저에서 장비 변경 전체 제한).
    - 동기 tx/run 본문 안에서 부르면 'reentrant'. settle 안에서 다시 settle·tx 를 부르면 자기 잠금을 기다리다 'busy' 로 끝나므로 쓰지 않는다 (ctx 만 쓴다).
    - 잠금 순서: 전투 잠금 → 저장 잠금 그대로. settle 안에서는 전투 잠금을 요청하지 않는다. */
 let inSettle=0,gen=0;
 S.settle=(name,fn,opt)=>{opt=opt||{};
  if(!locks){(st.by[name]=st.by[name]||{n:0,ok:0}).n++;st.fail++;return Promise.resolve({ok:false,why:'nolock',name})}
  if(inBody){st.reentrant++;return Promise.resolve({ok:false,why:'reentrant',name})}
  st.tx++;const t0=now();(st.by[name]=st.by[name]||{n:0,ok:0}).n++;active++;
  const fin=r=>{if(r&&r.ok){st.ok++;st.by[name].ok++}else st.fail++;st.last={name,ok:!!(r&&r.ok),why:r&&r.why||null};active--;settle();return r};
  st.pending++;st.pendingMax=Math.max(st.pendingMax,st.pending);
  const ac=typeof AbortController!=='undefined'?new AbortController():null;let timer=null;if(ac)timer=setTimeout(()=>ac.abort(),env.timeoutMs||8000);
  let granted=false;
  return locks.request(NAME,ac?{mode:'exclusive',signal:ac.signal}:{mode:'exclusive'},async()=>{if(timer)clearTimeout(timer);granted=true;st.pending--;
   const w=now()-t0;st.waitMs+=w;if(w>st.waitMax)st.waitMax=w;inSettle++;const g=++gen;const h0=now();
   const ctx={gen:g,alive:true,name};
   const chk=()=>{if(!ctx.alive)throw Object.assign(new Error('stale settle '+name+'#'+g),{why:'stale'})};
   ctx.check=chk;
   ctx.readMain=()=>{chk();const r=body('settle',name,()=>ST.loadSafe(env.ls));return r.status==='broken'?null:r.d};
   ctx.readRaw=()=>{chk();return env.ls.getItem(ST.KEY)};
   ctx.saveMain=change=>{chk();return body('settle',name,()=>txBody(name,change))};
   ctx.preserve=(raw,why)=>{chk();return body('settle',name,()=>ST.preserveCorrupt(env.ls,raw,why))};
   /* 3A-1 F1: 이 거래가 연 IndexedDB 쓰기 트랜잭션 추적. 거래가 끝나거나 시간 초과가 나면 새 쓰기를 막고(alive=false),
      아직 끝나지 않은 트랜잭션은 시간 초과·오류일 때 취소(abort)를 요청한 뒤 완료·취소가 확인될 때까지 잠금을 쥔다 (drain). */
   const live=new Set();
   ctx.track=t=>{chk();const p=new Promise(res=>{const end=how=>{live.delete(rec);res(how)};t.addEventListener('complete',()=>end('complete'));t.addEventListener('abort',()=>end('abort'))});
    const rec={t,p};live.add(rec);return t};
   const drain=async abort=>{if(!live.size)return {n:0};const list=[...live];let aborted=0;
    if(abort)for(const x of list){try{x.t.abort();aborted++}catch(e){}}
    const cap=env.drainMs||10000;let tm=null;
    const res=await Promise.race([Promise.all(list.map(x=>x.p)).then(v=>({n:list.length,aborted,ends:v})),new Promise(r=>{tm=setTimeout(()=>r({n:list.length,aborted,stuck:true}),cap)})]);
    if(tm)clearTimeout(tm);if(res.stuck)st.drainStuck=(st.drainStuck||0)+1;return res};
   let to=null,timedOut=false,errored=false;
   try{if(env.hook)await env.hook(name,'acquired');
    const lim=opt.timeoutMs||env.settleMs||5000;
    const r=await Promise.race([Promise.resolve().then(()=>fn(ctx)),new Promise(res=>{to=setTimeout(()=>{timedOut=true;res({ok:false,why:'timeout',name})},lim)})]);
    return r&&typeof r==='object'?r:{ok:!!r}}
   catch(e){errored=true;return {ok:false,why:e&&e.why==='stale'?'stale':'error',error:String(e&&e.message||e)}}
   finally{if(to)clearTimeout(to);ctx.alive=false;
    // 늦은 콜백이 더는 쓰지 못하게 막은 뒤, 남은 트랜잭션이 끝날 때까지 기다리고 나서 잠금을 푼다
    const dr=await drain(timedOut||errored);if(dr.n){st.drained=(st.drained||0)+dr.n;st.drainAborted=(st.drainAborted||0)+dr.aborted;st.lastDrain=dr}
    inSettle--;const hd=now()-h0;if(hd>st.holdMax)st.holdMax=hd}
  }).then(fin,e=>{if(timer)clearTimeout(timer);if(!granted)st.pending--;st.busy++;return fin({ok:false,why:ac&&ac.signal.aborted?'busy':'lock',error:String(e&&e.name||e)})})};
 S.inSettle=()=>inSettle>0;
 /* 진행 중인 저장 요청이 모두 끝나면 풀리는 Promise (테스트·진단용: 화면 동작 뒤 저장 결과를 읽기 전에) */
 S.idle=()=>active===0?Promise.resolve():new Promise(r=>waiters.push(r));
 return S}
const API={NAME,create};
if(isNode)module.exports=API;else{const B=(root.BP2=root.BP2||{});B.SAVEK=API;
 const nav=root.navigator;B.SAVE=create({ls:root.localStorage,locks:nav&&nav.locks,
  hook:/bptest/.test(root.location&&root.location.hash||'')?(n,ph,r)=>typeof root.__r2saveHook==='function'?root.__r2saveHook(n,ph,r):null:null})
 /* 버전 확인 (BroadcastChannel 'brainpark-rpg2'): 창이 열리면 자기 저장 형식(SF)을 알리고(hello), 다른 창은 답한다(here).
    더 높은 SF 의 창이 열린 것을 들으면 SAVE.newer 를 기록하고 'bp2-newer' 이벤트로 안내만 한다.
    진행 중인 전투·미니게임은 멈추지 않는다 — 데이터 보호는 저장할 때의 sf 검사(미래 형식 덮어쓰기 차단)가 맡는다.
    더 낮은 SF 의 창(예전 버전)이 열린 것도 SAVE.older 로 기록한다. A0 이전 코드는 이 채널을 모르므로 보이지 않는다 (한계) */
 const S0=B.SAVE;S0.peers={};S0.newer=null;S0.older=null;S0.APP=APP;
 try{if(root.__BP2_LAB===true){S0.channel=false}else if(typeof root.BroadcastChannel==='function'){   // 3차: 시험 화면은 운영 창과 버전 채널을 나누지 않는다 (시험 저장은 따로)
const id=Math.random().toString(36).slice(2,10),bc=new root.BroadcastChannel('brainpark-rpg2');S0.channel=true;S0.tabId=id;
  const me=t=>({t,id,sf:ST.SF,app:APP});
  bc.onmessage=e=>{const m=e&&e.data;if(!m||typeof m!=='object'||m.id===id||!Number.isInteger(m.sf))return;S0.peers[m.id]={sf:m.sf,app:String(m.app||''),at:Date.now()};
   if(m.t==='hello')try{bc.postMessage(me('here'))}catch(err){}
   if(m.sf>ST.SF&&!S0.newer){S0.newer={sf:m.sf,app:String(m.app||'')};try{root.dispatchEvent(new root.CustomEvent('bp2-newer',{detail:S0.newer}))}catch(err){}}
   if(m.sf<ST.SF)S0.older={sf:m.sf,app:String(m.app||'')}};
  bc.postMessage(me('hello'));S0.announce=()=>bc.postMessage(me('hello'))}else S0.channel=false}catch(e){S0.channel=false}}
})(typeof window!=='undefined'?window:globalThis);
