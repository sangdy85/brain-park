// Phase 28.7-3A0 공통 저장 안전성: 같은 브라우저 컨텍스트·같은 출처의 두 페이지(탭)에서 실제 화면 저장 경로가 서로의 변경을 지우지 않는지.
// 다른 탭의 전투 보상은 실제 판정 반영 함수(REC.commit: pend → 캐릭터 → done)를 전투 화면과 같은 방식(공통 저장 잠금 SAVE.run)으로 부른다.
// 탐험 주기 저장의 순서는 테스트 시계(__r2huntNow)로, 잠금 충돌 순서는 테스트 훅(__r2saveHook)으로 고정한다.
// REPS(기본 2): C1~C5·C7 반복 횟수 (반복 검증 때 100 이상). SECT: 일부 묶음만 (개발용). OLD_ROOT: 구버전 코드 폴더(C13, 없으면 미수행)
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),os=require('os');
const {serve,check,done,ROOT}=require('./_util');
const PORT=+process.env.PORT||8961,REPS=+process.env.REPS||2,K='brainpark-rpg2-v1',BK='brainpark-rpg2-backup-v1',J=JSON.stringify;
const SECT=process.env.SECT?new RegExp(process.env.SECT):null,on=k=>!SECT||SECT.test(k);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sav=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),K);
const MEAS={};
/* 다른 프로세스 탭의 localStorage 쓰기가 이 탭에 보일 때까지 (Chromium 은 탭 사이 전달이 수 ms 늦을 수 있음). 1초 안에 안 보이면 그대로 진행 (아래 검사가 실패로 잡음) */
const seen=(p,g)=>p.waitForFunction(([k,g])=>{try{return JSON.parse(localStorage.getItem(k)).gold===g}catch(e){return false}},[K,g],{timeout:1000}).catch(()=>{});
/* 다른 탭의 전투 보상: 전투 화면 commitOnce 와 같은 경로 (공통 잠금 안에서 REC.commit) */
const reward=(p,tag,rw)=>p.evaluate(([tag,rw])=>{const ls=localStorage,ST=BP2.STORE,REC=BP2.REC,cfg=BP2.RULES.cfg();let G2=null;
 const L=ST.loadSafe(ls,{noWrite:true}).d;const bs={v:REC.SCHEMA,battleId:'t-'+tag,key:'t-'+tag,ids:[],hunt:null,cls:L.cls,startedAt:Date.now(),seq:0,owner:'tabB',B:{},cur:null,next:null,def:null,pend:null,done:[]};
 const entry={id:'t-'+tag+':a1',kind:'atk',ch:{pays:[['t-'+tag+':m1',rw]]}};
 const f=()=>{const r=REC.commit(ls,bs,entry,{tab:'tabB',cfg,load:()=>{const r=ST.loadSafe(ls);if(r.status==='broken')return null;G2=r.d;return G2},save:()=>ST.saveSafe(ls,G2)});ls.removeItem(REC.BATTLE_KEY);return r};
 return (BP2.SAVE?BP2.SAVE.run('battle-apply',f):Promise.resolve(f())).then(r=>!!(r&&r.ok))},[tag,rw]);
const PAGES=[];
const DIAG=()=>{let sv=null;try{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));sv={gold:d.gold,hunt:d.hunt&&d.hunt.id,cls:d.cls}}catch(e){}
 const r=document.querySelector('.r2');return {url:location.href.slice(-30),view:r?r.className+' '+r.textContent.slice(0,80):'(없음)',stats:window.BP2&&BP2.SAVE&&BP2.SAVE.stats,lastHunt:window.__r2lastHunt,skip:window.__r2huntSkip,stale:window.__r2exploreStale,sv}};
async function app(ctx,url){const p=await ctx.newPage();PAGES.push(p);const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errs.push(m.text())});
 await p.goto(url);await p.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX);p.errs=errs;return p}
async function newCtx(b,o={}){const ctx=await b.newContext({viewport:{width:900,height:1000},serviceWorkers:'block'});if(o.noLocks)await ctx.addInitScript(()=>{try{Object.defineProperty(Navigator.prototype,'locks',{get:()=>undefined,configurable:true})}catch(e){}});return ctx}
/* 첫 페이지에서 이름·나이·마법사 캐릭터를 만든 뒤 그 저장을 기준(BASE)으로 쓴다 */
async function makeBase(ctx,base){const p=await ctx.newPage();await p.goto(`${base}/index.html#bptest`);await p.evaluate(()=>{localStorage.clear();localStorage.setItem('bptest-freehunt','1')});await p.reload();
 await p.fill('#nm','테스트');await p.click('.age[data-a="7"]');await p.click('#start');await p.click('#lrpg2');await p.waitForSelector('.r2-ccard');await p.click('.r2-ccard[data-c="mage"]');
 await p.waitForSelector('#r2ok');await p.click('#r2ok');await p.waitForSelector('.r2-king');const s=await p.evaluate(()=>({...localStorage}));await p.close();return s}
const reset=(p,s)=>p.evaluate(s=>{localStorage.clear();for(const k in s)localStorage.setItem(k,s[k]);window.__r2saveHook=null},s);
const goK=async p=>{await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.waitForSelector('.r2-king')};

/* 한 쌍의 탭으로 C1~C5·C7 한 번씩. 돌려줌: 시나리오별 {ok, detail} */
async function round(A,B,base,i){const R={};
 // C1 보상 반영 ↔ 스킬 장착 (A 가 스킬 화면을 연 뒤 B 보상, A 확인)
 if(on('C1')){await reset(A,base);await goK(A);await goK(B);await A.evaluate(()=>BPX.go(BP2.UI.skillPick));await A.waitForSelector('#r2ok');
  await reward(B,'c1'+i,{gold:100,exp:5});await seen(A,100);const g1=(await sav(A)).gold;await A.click('#r2ok');await A.waitForSelector('.r2-king,.r2-main');await sleep(50);const g2=(await sav(A)).gold;
  R.C1={ok:g1===100&&g2===100,d:[g1,g2]}}
 // C2 보상 반영 ↔ 탐험 주기 저장
 if(on('C2')){await reset(A,base);await A.evaluate(()=>{window.__r2huntNow=1e6;BPX.go(BP2.UI.forest)});await A.waitForSelector('[data-m="explore"]');await A.click('[data-m="explore"]');await A.waitForSelector('.r2-emap');
  await reward(B,'c2'+i,{gold:100,exp:5});await A.evaluate(()=>{window.__r2huntNow=1e6+60000});await sleep(700);const d=await sav(A);
  R.C2={ok:d.gold===100&&!!d.hunt,d:[d.gold,!!d.hunt]};await A.evaluate(()=>BPX.go(BP2.UI.kingdom))}
 // C3 사냥 종료 ↔ 과거 탐험 화면 주기 저장 (B 가 같은 탐험을 열고 왕국 복귀)
 if(on('C3')){await reset(A,base);await A.evaluate(()=>{window.__r2huntNow=1e6;BPX.go(BP2.UI.forest)});await A.waitForSelector('[data-m="explore"]');await A.click('[data-m="explore"]');await A.waitForSelector('.r2-emap');
  await B.evaluate(()=>{window.__r2huntNow=1e6;BPX.go(BP2.UI.exploreHunt)});await B.waitForSelector('#r2home');await B.click('#r2home');await B.waitForSelector('.r2-king');await sleep(50);
  const h1=(await sav(A)).hunt;await A.evaluate(()=>{window.__r2huntNow=1e6+120000});await sleep(700);const h2=(await sav(A)).hunt;const ka=await A.evaluate(()=>!document.querySelector('.r2-emap'));
  R.C3={ok:h1===null&&h2===null,d:[h1&&h1.id,h2&&h2.id,ka]};await A.evaluate(()=>BPX.go(BP2.UI.kingdom))}
 // C4 두 탭 사냥 시작 (둘 다 사냥 없는 숲 화면 → 거의 같은 순간 '기본형')
 if(on('C4')){await reset(A,base);for(const P of [A,B]){await P.evaluate(()=>BPX.go(BP2.UI.forest));await P.waitForSelector('[data-m="basic"]')}
  await Promise.all([A.click('[data-m="basic"]'),B.click('[data-m="basic"]')]);await sleep(400);
  const fin=(await sav(A)).hunt;const ids=await Promise.all([A,B].map(P=>P.evaluate(()=>{const s=document.querySelector('.r2-steps');return s?'steps':document.querySelector('.r2-king')?'king':document.querySelector('[data-m]')?'forest':'other'})));
  const ha=await A.evaluate(()=>window.__r2lastHunt||null),hb=await B.evaluate(()=>window.__r2lastHunt||null);
  R.C4={ok:!!fin&&ha===fin.id&&hb===fin.id,d:{fin:fin&&fin.id,ha,hb,screens:ids}};for(const P of [A,B])await P.evaluate(()=>BPX.go(BP2.UI.kingdom))}
 // C5 직업 최초 선택 동시 요청 (두 탭 모두 직업 없는 화면)
 if(on('C5')){const nb=Object.assign({},base);const d0=JSON.parse(base[K]);Object.assign(d0,{cls:null,skills:[],owned:[],hp:null,mp:null});d0.eq.weapon=null;nb[K]=JSON.stringify(d0);delete nb[BK];
  await reset(A,nb);for(const P of [A,B]){await P.evaluate(()=>BPX.go(BP2.UI.classPick));await P.waitForSelector('button.r2-ccard')}
  await Promise.all([A.click('button.r2-ccard[data-c="tao"]'),B.click('button.r2-ccard[data-c="archer"]')]);await sleep(400);const d=await sav(A);
  R.C5={ok:['tao','archer'].includes(d.cls)&&d.owned.length===1&&BP2check(d),d:[d.cls,d.owned]}}
 // C7 레벨업 반영 ↔ 다른 탭 연습 화면 저장
 if(on('C7')){await reset(A,base);await A.evaluate(()=>BPX.go(BP2.UI.practice));await A.waitForSelector('[data-g]');await reward(B,'c7'+i,{gold:0,exp:400});await A.waitForFunction(k=>{try{return JSON.parse(localStorage.getItem(k)).lv>1}catch(e){return false}},K,{timeout:1000}).catch(()=>{});const s1=await sav(A);
  await A.click('[data-g]');await sleep(400);const s2=await sav(A);await A.evaluate(()=>{try{BPX.go(BP2.UI.kingdom)}catch(e){}});
  R.C7={ok:s1.lv>1&&s2.lv===s1.lv&&s2.exp===s1.exp,d:{lv:[s1.lv,s2.lv],exp:[s1.exp,s2.exp]}}}
 return R}
const BP2check=d=>d.skills.length===1&&d.owned[0]===d.skills[0];
function tally(all){const by={};for(const R of all)for(const k in R){by[k]=by[k]||{n:0,fail:0,ex:null};by[k].n++;if(!R[k].ok){by[k].fail++;by[k].ex=by[k].ex||R[k].d}}return by}

(async()=>{const srv=await serve(PORT);let srvOld=null,tmp=null;const b=await chromium.launch();try{
 const base0=`http://127.0.0.1:${PORT}`;
 {const ctx=await newCtx(b);const base=await makeBase(ctx,base0);const A=await app(ctx,`${base0}/index.html#bptest`),B=await app(ctx,`${base0}/index.html#bptest`);
  const safe=await A.evaluate(()=>!!(BP2.SAVE&&BP2.SAVE.safe));check(safe,'Web Locks 환경: 공통 저장 잠금 사용 (SAVE.safe)');
  const all=[];for(let i=0;i<REPS;i++)all.push(await round(A,B,base,i));const t=tally(all);MEAS.locks=t;
  const name={C1:'보상 반영 ↔ 스킬 장착: 보상 유실 없음',C2:'보상 반영 ↔ 탐험 주기 저장: 보상 유실 없음',C3:'사냥 종료 ↔ 과거 탐험 저장: 종료된 탐험 부활 없음',C4:'두 탭 사냥 동시 시작: 활성 사냥 1개, 두 탭이 같은 사냥',C5:'직업 최초 선택 동시: 직업 1번만',C7:'레벨업 반영 ↔ 다른 탭 연습 화면 저장: 레벨·경험치 유실 없음'};
  for(const k in t)check(t[k].fail===0,`${k} ${name[k]} (${t[k].n-t[k].fail}/${t[k].n}) ${t[k].ex?J(t[k].ex):''}`);
  // C6 판정 반영 ↔ 백업 복원: 본 저장 손상 뒤 A 가 화면을 열어 복원하는 순간 B 가 보상 반영
  if(on('C6')){await reset(A,base);await goK(A);const good=await A.evaluate(k=>localStorage.getItem(k),K);await A.evaluate(k=>localStorage.setItem(k,'{"v":1,"cls":'),K);
   await Promise.all([A.evaluate(()=>BPX.go(BP2.UI.kingdom)),reward(B,'c6',{gold:70,exp:0})]);await A.waitForSelector('.r2-king');await sleep(200);
   const d=await sav(A),c=await A.evaluate(()=>localStorage.getItem('brainpark-rpg2-corrupt-v1'));
   check(d&&d.gold===JSON.parse(good).gold+70&&c&&JSON.parse(c).raw==='{"v":1,"cls":','C6 판정 반영 ↔ 백업 복원: 복원 + 보상 1번, 손상 원본 보존 '+J([d&&d.gold,!!c]))}
  // C8 잠금 보유 탭 강제 종료: B 가 스킬 저장 잠금을 쥔 채(훅에서 멈춤) 닫힘 → A 가 잠금을 얻어 저장
  if(on('C8')){await reset(A,base);await goK(A);const B2=await app(ctx,`${base0}/index.html#bptest`);await B2.evaluate(()=>{window.__r2saveHook=(n,ph)=>ph==='acquired'?new Promise(()=>{}):null;BPX.go(BP2.UI.skillPick)});
   await B2.waitForSelector('#r2ok');await B2.click('#r2ok');await sleep(150);const held=await A.evaluate(()=>navigator.locks.query().then(q=>q.held.some(x=>x.name==='brainpark-rpg2-save')));
   await B2.close({runBeforeUnload:false});await sleep(100);const t0=Date.now();const ok=await reward(A,'c8',{gold:5,exp:0});const ms=Date.now()-t0;const d=await sav(A);
   check(held&&ok&&d.gold===5,'C8 잠금 보유 탭 강제 종료 → 잠금 풀림, 다른 탭 저장 정상 '+J({held,ok,gold:d.gold,ms}))}
  // C9 잠금 대기 중 탭 종료: A 가 잠금을 쥔 동안 B 가 대기 → B 닫힘 → A 풀기 → 다음 저장 정상 (교착 없음)
  if(on('C9')){await reset(A,base);await goK(A);const B2=await app(ctx,`${base0}/index.html#bptest`);
   await A.evaluate(()=>{window.__rel=null;window.__r2saveHook=(n,ph)=>ph==='acquired'&&n==='hold'?new Promise(r=>{window.__rel=r}):null;window.__hp=BP2.SAVE.tx('hold',d=>{d.gold+=1;return true})});await sleep(100);
   await B2.evaluate(()=>{window.__bp=BP2.SAVE.tx('wait',d=>{d.gold+=1000;return true})});await sleep(100);const q=await A.evaluate(()=>navigator.locks.query().then(q=>({held:q.held.length,pending:q.pending.length})));
   await B2.close({runBeforeUnload:false});await A.evaluate(()=>{window.__r2saveHook=null;window.__rel()});const r=await A.evaluate(()=>window.__hp);const r2=await reward(A,'c9',{gold:10,exp:0});const d=await sav(A);
   const q2=await A.evaluate(()=>navigator.locks.query().then(q=>({held:q.held.length,pending:q.pending.length})));
   check(q.pending>=1&&r.ok&&r2&&d.gold===11&&q2.held===0&&q2.pending===0,'C9 잠금 대기 중 탭 종료 → 대기 요청 사라짐, 교착 없음, 닫힌 탭의 변경 없음 '+J({q,q2,gold:d.gold}))}
  // C10 저장 공간 부족 (본 저장 쓰기 예외): 이전 값 그대로, 잠금 해제
  if(on('C10')){await reset(A,base);await goK(A);const before=await A.evaluate(k=>localStorage.getItem(k),K);
   const r=await A.evaluate(k=>{const o=Storage.prototype.setItem;let n=0;Storage.prototype.setItem=function(key,v){if(key===k&&n++===0){const e=new DOMException('full','QuotaExceededError');throw e}return o.call(this,key,v)};
    return BP2.SAVE.tx('q',d=>{d.gold+=9;return true}).then(x=>{Storage.prototype.setItem=o;return {ok:x.ok,why:x.why}})},K);
   const after=await A.evaluate(k=>localStorage.getItem(k),K);const r2=await reward(A,'c10',{gold:3,exp:0});const d=await sav(A);
   check(!r.ok&&r.why==='quota'&&after===before&&r2&&d.gold===3,'C10 저장 공간 부족: 실패로 알림, 이전 저장 그대로, 다음 저장 정상 (잠금 해제) '+J({r,gold:d.gold}))}
  // C11 백업 쓰기만 실패: 본 저장 반영, backup:false, 다음 저장에서 백업 갱신
  if(on('C11')){await reset(A,base);await goK(A);const r=await A.evaluate(bk=>{const o=Storage.prototype.setItem;let n=0;Storage.prototype.setItem=function(key,v){if(key===bk&&n++===0)throw new DOMException('full','QuotaExceededError');return o.call(this,key,v)};
    return BP2.SAVE.tx('b',d=>{d.gold+=4;return true}).then(x=>{Storage.prototype.setItem=o;return {ok:x.ok,backup:x.backup}})},BK);
   const m1=await A.evaluate(([k,bk])=>({m:JSON.parse(localStorage.getItem(k)).gold,b:JSON.parse(JSON.parse(localStorage.getItem(bk)).data).gold}),[K,BK]);
   await reward(A,'c11',{gold:1,exp:0});const m2=await A.evaluate(([k,bk])=>({m:JSON.parse(localStorage.getItem(k)).gold,b:JSON.parse(JSON.parse(localStorage.getItem(bk)).data).gold}),[K,BK]);
   check(r.ok&&r.backup===false&&m1.m===4&&m1.b===0&&m2.m===5&&m2.b===5,'C11 백업 쓰기만 실패: 본 저장 반영·backup:false 알림, 다음 저장에서 백업 갱신 '+J({r,m1,m2}))}
  // C14 미래 저장 형식 (sf 2): 읽기 전용, 덮어쓰기 0, 백업으로 되돌리지 않음
  if(on('C14')){await reset(A,base);const fut=JSON.parse(base[K]);fut.sf=99;fut.gold=777;const raw=JSON.stringify(fut);await A.evaluate(([k,r])=>localStorage.setItem(k,r),[K,raw]);
   await A.evaluate(()=>BPX.go(BP2.UI.kingdom));await A.waitForSelector('.r2-broken');const r=await A.evaluate(()=>BP2.SAVE.tx('x',d=>{d.gold=1;return true}));await reward(B,'c14',{gold:5,exp:0});
   for(const f of ['kingdom','skillPick','forest','practice']){await A.evaluate(f=>BPX.go(BP2.UI[f]),f);await sleep(100)}
   const after=await A.evaluate(k=>localStorage.getItem(k),K);const txt=await A.evaluate(()=>document.querySelector('.r2-broken')?document.querySelector('.r2-broken').textContent:'');
   check(!r.ok&&r.why==='future'&&after===raw&&/새 버전/.test(txt),'C14 미래 저장 형식: 읽기 전용(새 버전 안내), 어떤 저장도 덮어쓰지 않음 '+J({why:r.why,same:after===raw,txt:txt.slice(0,40)}))}
  // C16 재진입: 잠금 안에서 다시 저장 요청 → 기다리지 않고 거절 (멈춤 없음)
  if(on('C16')){await reset(A,base);await goK(A);const r=await A.evaluate(()=>{let inner=null;return BP2.SAVE.tx('outer',d=>{inner=BP2.SAVE.tx('inner',x=>true);d.gold+=2;return true}).then(o=>inner.then(i=>({o:o.ok,i:i.why})))});
   const d=await sav(A);check(r.o&&r.i==='reentrant'&&d.gold===2,'C16 잠금 안 재진입: 즉시 거절, 바깥 저장 정상, 멈춤 없음 '+J(r))}
  // C14b 백업만 미래 형식 (새 버전이 쓴 진행이 백업에 남음): 읽기 전용, 본 저장·백업 덮어쓰기 0
  if(on('C14b')){await reset(A,base);const fut=JSON.parse(base[K]);fut.sf=2;fut.gold=555;const data=JSON.stringify(fut);
   await A.evaluate(([bk,data])=>localStorage.setItem(bk,JSON.stringify({v:1,at:1,data,sum:BP2.STORE.hash(data)})),[BK,data]);const before=await A.evaluate(([k,bk])=>[localStorage.getItem(k),localStorage.getItem(bk)],[K,BK]);
   await A.evaluate(()=>BPX.go(BP2.UI.kingdom));await A.waitForSelector('.r2-broken');await reward(B,'c14b',{gold:5,exp:0});for(const f of ['skillPick','forest','practice']){await A.evaluate(f=>BPX.go(BP2.UI[f]),f);await sleep(100)}
   const after=await A.evaluate(([k,bk])=>[localStorage.getItem(k),localStorage.getItem(bk)],[K,BK]);check(after[0]===before[0]&&after[1]===before[1],'C14b 백업만 미래 형식: 읽기 전용(손상 안내), 본 저장·백업 덮어쓰기 없음')}
  // C16b 잠금 순서: 저장 잠금 안에서 전투 잠금 요청 → 즉시 거절 (멈춤 없음)
  if(on('C16b')){await reset(A,base);await goK(A);const r=await A.evaluate(async()=>{let p=null;const t0=performance.now();const o=await BP2.SAVE.tx('order',d=>{p=window.__r2battleLock();return true});const l=await p;
    return {o:o.ok,l,ms:performance.now()-t0,n:window.__r2lockOrder||0,held:(await navigator.locks.query()).held.length}});
   check(r.o&&r.l===null&&r.n>=1&&r.ms<1000&&r.held===0,'C16b 저장 잠금 안 전투 잠금 요청: 즉시 거절, 바깥 저장 정상, 남은 잠금 없음 '+J(r))}
  // C17 다른 탭이 전투(판정 처리) 중: 사냥 종료·새 사냥 시작을 하지 않음
  if(on('C17')){await reset(A,base);await A.evaluate(()=>BPX.go(BP2.UI.forest));await A.waitForSelector('[data-m="basic"]');await A.click('[data-m="basic"]');await A.waitForSelector('.r2-steps');const h0=(await sav(A)).hunt.id;
   await B.evaluate(()=>{window.__relB=null;navigator.locks.request('brainpark-rpg2-battle',()=>new Promise(r=>{window.__relB=r}))});await sleep(100);
   await A.click('#r2home');await sleep(2500);const h1=(await sav(A)).hunt;const s1=await A.evaluate(()=>!!document.querySelector('.r2-king'));
   await A.evaluate(()=>BPX.go(BP2.UI.forest));await A.waitForSelector('[data-m="basic"]');await A.click('[data-m="basic"]');await A.click('[data-m="basic"]').catch(()=>{});await sleep(2500);const h2=(await sav(A)).hunt;
   await B.evaluate(()=>window.__relB&&window.__relB());await sleep(100);await A.evaluate(()=>BPX.go(BP2.UI.basicHunt));await A.waitForSelector('#r2home');await A.click('#r2home');await A.waitForSelector('.r2-king');const h3=(await sav(A)).hunt;
   check(h1&&h1.id===h0&&!s1&&h2&&h2.id===h0&&h3===null,'C17 다른 탭 전투 중: 사냥 종료·새 사냥 안 됨(전투 잠금), 전투가 끝나면 종료 정상 '+J({h0,h1:h1&&h1.id,h2:h2&&h2.id,h3}))}
  // U2 버전 확인 채널: A0 창끼리 서로 보임, 더 높은 저장 형식 창이 알리면 안내만 (진행 유지)
  if(on('U2')){const r=await A.evaluate(()=>({ch:BP2.SAVE.channel,peers:Object.keys(BP2.SAVE.peers).length}));
   await B.evaluate(()=>{const c=new BroadcastChannel('brainpark-rpg2');c.postMessage({t:'hello',id:'fakeNew',sf:2,app:'equip-test'});c.close()});await sleep(300);
   const r2=await A.evaluate(()=>({newer:BP2.SAVE.newer,bar:document.getElementById('bpupd')?document.getElementById('bpupdt').textContent:null,king:!!document.querySelector('.r2-king,.r2-main,.r2')}));
   check(r.ch===true&&r.peers>=1&&r2.newer&&r2.newer.sf===2&&r2.king&&(r2.bar===null||/새 버전/.test(r2.bar)),'U2 버전 확인 채널: A0 창끼리 확인, 새 형식 창 알림 → 기록·안내만 '+J({r,r2}));
   await A.evaluate(()=>{const e=document.getElementById('bpupd');if(e)e.remove()})}
  MEAS.saveStats=await A.evaluate(()=>BP2.SAVE&&BP2.SAVE.stats);   // U1 은 새로 고침하므로 그 전에
  // U1 새 버전 안내(controllerchange): 미니게임 중에는 새로 고치지 않음(진행 유지), 끝난 화면에서만 새로 고침
  if(on('U1')){await reset(A,base);await A.evaluate(()=>{window.__r2auto=false;BPX.go(BP2.UI.practice)});await A.waitForSelector('[data-g]');await A.click('[data-g]');await A.waitForSelector('.r2-mgbox');
   const has=await A.evaluate(()=>{window.__keep=1;if(typeof window.__bpShowUpdate!=='function')return false;window.__bpShowUpdate();return true});
   if(!has)console.log('  · U1 새 버전 안내: 미수행 (이 브라우저에 serviceWorker 없음)');else{await A.click('#bpupdgo');await sleep(300);
    const r1=await A.evaluate(()=>({keep:window.__keep===1,mg:!!document.querySelector('.r2-mgbox'),t:document.getElementById('bpupdt').textContent}));
    await A.evaluate(()=>BPX.go(BP2.UI.kingdom));await A.waitForSelector('.r2-king');await Promise.all([A.waitForNavigation(),A.click('#bpupdgo')]);await A.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX);
    const r2=await A.evaluate(()=>window.__keep===undefined);
    check(r1.keep&&r1.mg&&/마친 뒤/.test(r1.t)&&r2,'U1 새 버전 안내: 미니게임 중에는 새로 고치지 않음(진행 유지), 끝난 화면에서만 새로 고침 '+J({r1,r2}))}}
  const errs=[...A.errs,...B.errs];check(!errs.length,'페이지 오류 없음 '+errs.slice(0,3).join(' | '));
  await ctx.close()}
 // C12 Web Locks 미지원: 같은 절차(다시 읽기·필드만 변경)로 순서 충돌은 막힘, safe=false
 if(on('C12')){const ctx=await newCtx(b,{noLocks:true});const base=await makeBase(ctx,base0);const A=await app(ctx,`${base0}/index.html#bptest`),B=await app(ctx,`${base0}/index.html#bptest`);
  const safe=await A.evaluate(()=>({locks:!!navigator.locks,safe:BP2.SAVE&&BP2.SAVE.safe}));check(!safe.locks&&safe.safe===false,'C12 Web Locks 없음: SAVE.safe=false (안전 표시 안 함) '+J(safe));
  const all=[];for(let i=0;i<REPS;i++)all.push(await round(A,B,base,'n'+i));const t=tally(all);MEAS.noLocks=t;
  for(const k in t)check(t[k].fail===0,`C12 Web Locks 없음 ${k}: 순서 충돌 막힘 (${t[k].n-t[k].fail}/${t[k].n}) ${t[k].ex?J(t[k].ex):''}`);await ctx.close()}
 // C13 구버전 페이지(공통 잠금·sf 를 모름)와 신규 페이지 동시 실행 — 같은 출처. 신규 쪽 보호·구버전 쪽 한계를 측정
 if(on('C13')){const OLD=process.env.OLD_ROOT;if(!OLD||!fs.existsSync(path.join(OLD,'index.html'))){console.log('  · C13 구버전 동시 실행: 미수행 (OLD_ROOT 없음)')}else{
  tmp=fs.mkdtempSync(path.join(os.tmpdir(),'a0mix-'));for(const f of fs.readdirSync(ROOT))if(f!=='.git')fs.symlinkSync(path.join(ROOT,f),path.join(tmp,f));fs.symlinkSync(OLD,path.join(tmp,'old'));
  const P2=PORT+1;srvOld=await serve(P2,tmp);const ctx=await newCtx(b);const bse=`http://127.0.0.1:${P2}`;const base=await makeBase(ctx,bse);
  const N=await app(ctx,`${bse}/index.html#bptest`),O=await app(ctx,`${bse}/old/index.html#bptest`);
  // 신규가 스킬 화면, 구버전이 보상 → 신규 확인: 신규는 보상을 지우지 않아야 함
  await reset(N,base);await goK(N);await N.evaluate(()=>BPX.go(BP2.UI.skillPick));await N.waitForSelector('#r2ok');await reward(O,'o1',{gold:100,exp:0});await N.click('#r2ok');await sleep(300);const a=(await sav(N)).gold;
  // 구버전이 스킬 화면, 신규가 보상 → 구버전 확인: 구버전은 공통 잠금을 몰라 덮어쓸 수 있음 (한계 측정)
  await reset(N,base);await goK(O);await O.evaluate(()=>BPX.go(BP2.UI.skillPick));await O.waitForSelector('#r2ok');await reward(N,'o2',{gold:100,exp:0});await O.click('#r2ok');await sleep(300);const c=await sav(N);
  MEAS.oldNew={newSafe:a===100,oldOverwrote:c.gold!==100,sfAfterOld:c.sf===undefined?null:c.sf};
  check(a===100,'C13 구버전 페이지의 보상 뒤 신규 페이지 스킬 저장: 보상 유지 (신규 쪽 보호)');
  console.log('  · C13 측정(한계): 신규 페이지 보상 뒤 구버전 페이지 스킬 저장 → '+(c.gold!==100?'구버전이 보상을 덮어씀 (구버전 창은 막을 수 없음, 문서 8절 한계)':'보상 유지')+', 구버전 저장 뒤 sf='+J(c.sf));
  await ctx.close()}}
 console.log('  · 측정: '+J(MEAS));
}catch(e){check(false,'예외: '+e.message.split('\n')[0]);
 // 진단: 열린 페이지마다 화면·저장 잠금 상태 (멈춘 원인 확인용)
 for(const p of PAGES){if(p.isClosed())continue;try{console.log('  · 진단 '+J(await p.evaluate(DIAG)))}catch(err){console.log('  · 진단 실패 '+err.message.split('\n')[0])}}}finally{await b.close();srv.kill();if(srvOld)srvOld.kill();done('rpg2-save-safety-ui')}})();
