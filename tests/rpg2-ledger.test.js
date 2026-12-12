// Phase 28.7-3A-1 장비 정산 저장 기반 — 순수 로직·비동기 잠금 검사 (Node)
// [사본] 무손실 판매·개봉 사본: 압축·복원 완전 일치, 중복 ID, 손상, 모르는 형식 버전, 잘못된 문자
// [무결성] 레코드 sum·연쇄 값 h, verifyChain (빈 번호·변조·연쇄·sid), applyRec (판매 금액 1번·판 장비 재지급 없음·상자 기록 장비 그대로)
// [대조] plan: sid·순번·마지막 ID·연쇄 값·미완료로 판정 (개수만 같고 내용이 다르면 차단), sid 누락·기록 유실 차단
// [ID] 128비트 sid·uid 고유
// [잠금] SAVE.settle: 정산 끝까지 공통 잠금 유지, 같은 창 tx 는 기다림(거부 아님), 시간 초과·예외 뒤 잠금 해제와 늦은 콜백 차단(stale), Web Locks 없음 거부, 동기 본문 안 재진입 거부
// 가상 장비만 쓴다 (값은 의미 없는 고정 숫자, 운영 장비 마스터·가격·확률과 무관)
const {check,done}=require('./_util');
const ST=require('../rpg2/store.js'),SK=require('../rpg2/save.js'),RU=require('../rpg2/rules.js'),LG=require('../rpg2/ledger.js');
const J=JSON.stringify;RU.setMode('test',{allSkills:true});const cfg=RU.cfg();const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const cr=require('crypto').webcrypto;
function mkLs(init){const m=new Map(Object.entries(init||{}));const L={sets:0,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{L.sets++;if(L.fail&&L.fail(k))throw Object.assign(new Error('full'),{name:'QuotaExceededError'});m.set(k,String(v))},
 removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size},map:m};return L}
function mkLocks(){const q=[];let held=false;const L={held:()=>held,queue:()=>q.length,
 request(name,opt,cb){return new Promise((ok,no)=>{const item={cb,ok,no};if(opt&&opt.signal){if(opt.signal.aborted){no(Object.assign(new Error('abort'),{name:'AbortError'}));return}
   opt.signal.addEventListener('abort',()=>{const i=q.indexOf(item);if(i>=0){q.splice(i,1);no(Object.assign(new Error('abort'),{name:'AbortError'}))}})}q.push(item);pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}
 return L}
const base=()=>{const d=ST.defaults();ST.chooseClass(d,'mage',cfg);return d};
const read=ls=>JSON.parse(ls.getItem(ST.KEY));
const vitem=(i,src)=>({uid:(src==='box'?'e:box:b'+i:'e:k:'+('0000000'+i.toString(16)).slice(-8)),mv:1,slot:'top',grade:'g1',main:{stat:'def',v:1},opts:[]});
// 레코드를 순서대로 만들기 (IDB 없이, appendPend 와 같은 계산)
function mk(prev,o){const r={id:o.id,seq:prev.seq+1,kind:o.kind,sid:o.sid,st:'pend',uid:o.uid,gold:o.gold==null?null:o.gold,mv:o.mv==null?null:o.mv,item:o.item==null?null:o.item,at:o.at||1000};r.sum=LG.sumOf(r);r.h=LG.chainOf(prev.h,r.sum);return r}

(async()=>{
 // ---- 사본 ----
 {const ids=Array.from({length:1000},(_,i)=>'e:k:'+i.toString(16).padStart(8,'0'));const s=LG.encodeIds(ids,'S');const r=LG.decodeIds(s,'S');
  check(r.ok&&J(r.ids)===J(ids),'판매 사본: 1,000건 압축 → 복원 완전 일치 (순서 포함)');
  check(LG.decodeIds('', 'S').ok&&LG.decodeIds('', 'S').ids.length===0&&LG.decodeIds(LG.encodeIds([],'S'),'S').ids.length===0,'빈 사본 = 빈 목록');
  let e=null;try{LG.encodeIds(['a','b','a'],'S')}catch(x){e=x}check(e&&e.why==='dup','압축: 중복 ID 거부');
  e=null;try{LG.encodeIds(['a,b'],'S')}catch(x){e=x}check(e&&e.why==='id','압축: 구분자가 든 ID 거부 (덮어쓰기·분해 방지)');
  const t=s.slice(0,-1)+(s.slice(-1)==='0'?'1':'0');check(LG.decodeIds(t,'S').why==='corrupt','손상: 한 글자 바뀌면 검출');
  check(LG.decodeIds(s.replace(/;\d+;/,';999;'),'S').why==='corrupt','손상: 개수 바뀌면 검출');
  check(LG.decodeIds('S9'+s.slice(2),'S').why==='version','모르는 형식 버전(S9) 검출');
  check(LG.decodeIds(s,'O').why==='tag','다른 종류 사본(O 자리에 S) 검출');
  const body='0=a,0=b,0=a';const dup='S2;3;'+LG.hash64('S2;3;|x:;'+body)+';|x:;'+body;check(LG.decodeIds(dup,'S').why==='dup','복원: 중복 ID 검출 (무결성 값이 맞아도)');
  check(LG.decodeIds('garbage','S').why==='corrupt'&&LG.decodeIds(5,'S').why==='type','형식 아님 검출');
  const obj=J(Object.fromEntries(ids.map(u=>[u,'sell:'+u])));check(s.length<obj.length/2,`압축 효과: 사본 ${s.length}자 < 객체형 ${obj.length}자의 절반`);}
 {const ids=Array.from({length:3000},()=>LG.newUid('k',cr)).concat(['e:box:b1','e:k:ABCDEF0123456789ABCDEF0123456789','plain','x:y:z']);const s=LG.encodeIds(ids,'S');const r=LG.decodeIds(s,'S');
  check(r.ok&&J(r.ids)===J(ids),'128비트 uid 3,000건 + 다른 모양 ID: 압축 → 복원 완전 일치');
  const raw=ids.join(',').length;check(s.length<raw*0.72,`128비트 uid 묶음 효과: ${s.length}자 < 원문 ${raw}자의 72%`);
  check(LG.checkIds(s,'S').ok&&LG.checkIds(s,'S').count===ids.length,'빠른 확인(풀지 않음): 머리·본문 해시 통과, 개수');
  const t=s.slice(0,-3)+(s.slice(-3,-2)==='A'?'B':'A')+s.slice(-2);check(LG.checkIds(t,'S').why==='corrupt','빠른 확인: 본문 한 글자 손상 검출');
  check(LG.hasId(s,ids[1234],'S')===true&&LG.hasId(s,LG.newUid('k',cr),'S')===false&&LG.hasId(s,'plain','S')===true&&LG.hasId(s,'plai','S')===false,'hasId: 있는 ID·없는 ID·앞부분만 같은 ID 구분');
  const nu=LG.newUid('k',cr);const a=LG.appendId(s,nu,'S');check(a.ok&&J(LG.decodeIds(a.str,'S').ids)===J(ids.concat([nu])),'appendId: 하나 추가, 순서 보존');
  check(LG.appendId(s,ids[7],'S').why==='dup'&&LG.appendId(a.str,nu,'S').why==='dup','appendId: 이미 있는 ID 거부 (중복 판매 방지)');
  check(LG.appendId(t,nu,'S').why==='corrupt','appendId: 손상된 사본에는 추가하지 않음');}
 // ---- ID ----
 {const a=new Set();for(let i=0;i<20000;i++)a.add(LG.newSid(cr));check(a.size===20000&&[...a].every(x=>/^[0-9a-f]{32}$/.test(x)),'sid: 128비트(32자 16진), 2만 개 충돌 0');
  const u=LG.newUid('k',cr);check(/^e:k:[0-9a-f]{32}$/.test(u)&&LG.ID_RE.test(u)&&LG.ID_RE.test(LG.sellId(u)),'uid: 128비트 무작위, 정산 ID 문자 규칙 통과');
  let e=null;try{LG.rand128({})}catch(x){e=x}check(e&&e.why==='crypto','암호 난수가 없으면 ID 를 만들지 않음 (약한 난수로 대체 안 함)');}
 // ---- 무결성 ----
 const sid=LG.newSid(cr);
 {let p={seq:0,h:LG.GENESIS};const recs=[];for(let i=0;i<5;i++){const it=vitem(i);const r=mk(p,{id:LG.sellId(it.uid),kind:'sell',sid,uid:it.uid,gold:10+i,mv:1});recs.push(r);p={seq:r.seq,h:r.h}}
  check(LG.verifyChain({seq:0,h:LG.GENESIS},recs,sid).ok,'연쇄: 정상 5건 통과');
  const t1=recs.map(r=>Object.assign({},r));t1[2].gold=999;check(LG.verifyChain({seq:0,h:LG.GENESIS},t1,sid).why==='sum','변조(금액) 검출: sum');
  const t2=recs.map(r=>Object.assign({},r));t2[2].gold=999;t2[2].sum=LG.sumOf(t2[2]);check(LG.verifyChain({seq:0,h:LG.GENESIS},t2,sid).why==='chain','변조 + sum 재계산 → 연쇄 값으로 검출');
  check(LG.verifyChain({seq:0,h:LG.GENESIS},recs.filter((_,i)=>i!==2),sid).why==='gap','중간 레코드 삭제 → 빈 번호 검출');
  check(LG.verifyChain({seq:0,h:LG.GENESIS},recs,LG.newSid(cr)).why==='sid','다른 캐릭터(sid) 레코드 검출');
  const t3=recs.map(r=>Object.assign({},r,{st:'done'}));check(LG.verifyChain({seq:0,h:LG.GENESIS},t3,sid).ok,'st(pend→done) 변경은 무결성 값에 영향 없음');
  // 같은 개수·다른 내용: 다른 정산 5건으로 만든 연쇄의 끝 값은 다르다
  let q={seq:0,h:LG.GENESIS};for(let i=0;i<5;i++){const it=vitem(100+i);const r=mk(q,{id:LG.sellId(it.uid),kind:'sell',sid,uid:it.uid,gold:10+i,mv:1});q={seq:r.seq,h:r.h}}
  check(q.seq===p.seq&&q.h!==p.h,'개수가 같아도 내용이 다르면 연쇄 끝 값이 다름');
  // applyRec
  const d=base();LG.bindNew(d,sid);d.bag=[vitem(0),vitem(1),vitem(2),vitem(3),vitem(4),vitem(9)];d.gold=0;
  for(const r of recs)check(LG.applyRec(d,r).ok,'판매 반영 '+r.seq)||0;
  check(d.gold===10+11+12+13+14&&d.bag.length===1&&d.bag[0].uid===vitem(9).uid&&d.led.seq===5&&d.led.h===p.h&&LG.decodeIds(d.led.sold,'S').ids.length===5,'판매 5건 반영: 금액 1번씩, 가방에서 제거, 사본 5, 순번·연쇄 값 갱신');
  const g0=d.gold;check(!LG.applyRec(d,recs[4]).ok&&d.gold===g0,'같은 레코드 다시 반영 거부 (금액 중복 없음)');
  // 상자: 판 장비와 같은 uid 를 상자가 다시 주지 않음 / 기록된 장비 객체 그대로
  const bi=vitem(7,'box');const br=mk(p,{id:LG.boxId('b7'),kind:'box',sid,uid:bi.uid,mv:1,item:bi});const d2=JSON.parse(J(d));check(LG.applyRec(d2,br).ok&&J(d2.bag[d2.bag.length-1])===J(bi)&&LG.decodeIds(d2.led.opened,'O').ids[0]==='b7','상자 개봉 반영: 기록된 장비 객체 그대로 가방에');
  const d3=JSON.parse(J(d));d3.led.sold=LG.encodeIds(LG.decodeIds(d3.led.sold,'S').ids.concat([bi.uid]),'S');const n=d3.bag.length;check(LG.applyRec(d3,br).ok&&d3.bag.length===n,'이미 판 장비(uid)는 상자 기록 반영 때도 다시 지급하지 않음');
  const d4=JSON.parse(J(d));check(LG.applyRec(d4,Object.assign({},recs[0],{seq:6})).why==='chain','순번·연쇄가 안 맞는 레코드는 반영 거부');}
 // ---- 대조 판정 ----
 {const d=base();check(LG.plan(null,d,0).state==='empty','기록 없음 + 표시 없음 = empty (장비 미사용 캐릭터)');
  check(LG.plan({sid,seq:3,last:'x',h:'h'},d,0).why==='sid-missing','기록이 있는데 본 저장에 sid 없음 → 차단 (새 캐릭터로 보지 않음)');
  check(LG.plan({sid,seq:0,last:null,h:'0'},d,0).state==='unbound','기록 0건 메타만 있음 = 아직 묶이지 않음');
  LG.bindNew(d,sid);d.led.seq=3;d.led.last='x';d.led.h='h';
  check(LG.plan(null,d,0).why==='ledger-missing','본 저장 순번 3, 기록 저장소 없음 → 차단 (재구성 안 함)');
  check(LG.plan({sid:LG.newSid(cr),seq:3,last:'x',h:'h'},d,0).why==='sid','sid 다름 → 차단');
  check(LG.plan({sid,seq:3,last:'x',h:'h'},d,0).state==='ok','sid·순번·마지막 ID·연쇄 값 같음, 미완료 없음 → ok');
  check(LG.plan({sid,seq:3,last:'x',h:'h'},d,2).state==='pend','같음 + 미완료 2 → pend (done 만)');
  check(LG.plan({sid,seq:3,last:'x',h:'h2'},d,0).why==='diverged','순번·개수 같음, 연쇄 값 다름 → 차단');
  check(LG.plan({sid,seq:3,last:'y',h:'h'},d,0).why==='diverged','마지막 ID 다름 → 차단');
  const b=LG.plan({sid,seq:7,last:'z',h:'h7'},d,0);check(b.state==='behind'&&b.from===3&&b.to===7,'본 저장이 뒤처짐(과거 백업 복원) → behind 3→7');
  check(LG.plan({sid,seq:2,last:'w',h:'h2'},d,0).why==='ledger-behind','기록이 본 저장보다 뒤 → 차단');
  d.led.sold='S1;1;0000000000000000;a';check(LG.plan({sid,seq:3,last:'x',h:'h'},d,0).why==='copy-corrupt','본 저장 사본 손상 → 차단');
  d.led.sold='S9;0;'+LG.hash64('')+';';check(LG.plan({sid,seq:3,last:'x',h:'h'},d,0).why==='copy-version','본 저장 사본 모르는 형식 → 차단');}
 {const d=base();LG.bindNew(d,sid);d.led.sold=LG.encodeIds(Array.from({length:5000},(_,i)=>'u'+i),'S');d.bag=Array(500).fill(0).map((_,i)=>({uid:'x'+i}));
  const n=LG.notices(d);check(n.sold&&n.bag&&n.soldN===5000,'안내 기준 유지: 판매 5,000건·가방 500개 (N1·N6)');d.bag.pop();check(!LG.notices(d).bag,'가방 499개는 안내 없음');}
 // ---- SAVE.settle ----
 {const ls=mkLs();ST.saveSafe(ls,base());const L=mkLocks();const S=SK.create({ls,locks:L});
  let gate;const g=new Promise(r=>gate=r);const order=[];
  const p1=S.settle('s1',async ctx=>{order.push('s1:start');const d=ctx.readMain();await g;order.push('s1:resume');return ctx.saveMain(dd=>{dd.gold+=100;return true})});
  await sleep(5);const p2=S.tx('t2',d=>{order.push('t2');d.gold+=1;return true});await sleep(20);
  check(L.held()&&order.join()==='s1:start'&&!S.inBody(),'settle 이 await 중에도 잠금 유지, 같은 창 tx 는 거부되지 않고 기다림 (inBody 꺼짐)');
  gate();const [r1,r2]=await Promise.all([p1,p2]);check(r1.ok&&r2.ok&&order.join()==='s1:start,s1:resume,t2'&&read(ls).gold===101,'settle 끝난 뒤 tx 실행, 두 변경 모두 반영 (101)');}
 {const ls=mkLs();ST.saveSafe(ls,base());const S=SK.create({ls,locks:mkLocks()});let late=null,stale=null;
  const r=await S.settle('slow',async ctx=>{await sleep(80);try{late=ctx.saveMain(d=>{d.gold=555;return true})}catch(e){stale=e.why}return {ok:true}},{timeoutMs:30});
  check(!r.ok&&r.why==='timeout','시간 초과 → timeout 으로 잠금 해제');const t=await S.tx('after',d=>{d.gold+=7;return true});check(t.ok,'시간 초과 뒤 다른 저장 즉시 가능');
  await sleep(100);check(late===null&&stale==='stale'&&read(ls).gold===7,'시간 초과 뒤 늦게 도착한 콜백의 저장은 stale 로 막힘 (본 저장 그대로 7)');}
 {const ls=mkLs();ST.saveSafe(ls,base());const S=SK.create({ls,locks:mkLocks()});
  const r=await S.settle('boom',async ctx=>{await sleep(1);throw new Error('x')});check(!r.ok&&r.why==='error','예외 → error');const t=await S.tx('after',d=>{d.gold=3;return true});check(t.ok&&read(ls).gold===3,'예외 뒤 잠금 해제');}
 {const ls=mkLs();ST.saveSafe(ls,base());const S=SK.create({ls});const r=await S.settle('x',async()=>({ok:true}));check(!r.ok&&r.why==='nolock','Web Locks 없음 → settle 거부 (N7)');}
 {const ls=mkLs();ST.saveSafe(ls,base());const S=SK.create({ls,locks:mkLocks()});let inner=null;
  await S.run('sync',()=>{inner=S.settle('in',async()=>({ok:true}));return {ok:true}});const ir=await inner;check(!ir.ok&&ir.why==='reentrant','동기 본문 안에서 settle → reentrant');}
 {const ls=mkLs();ST.saveSafe(ls,base());const S=SK.create({ls,locks:mkLocks()});let saw=null;
  const r=await S.settle('a',async ctx=>{saw=S.inSettle();ctx.saveMain(d=>{d.gold=9;return true});return {ok:true}});check(r.ok&&saw===true&&!S.inSettle()&&read(ls).gold===9,'inSettle 표시: 정산 중 true, 끝나면 false');}
 {const ls=mkLs();ST.saveSafe(ls,base());const S=SK.create({ls,locks:mkLocks()});let gate;const g=new Promise(r=>gate=r);
  const a=S.settle('a',async ctx=>{await g;return ctx.saveMain(d=>{d.gold+=1;return true})});const b=S.settle('b',async ctx=>ctx.saveMain(d=>{d.gold+=10;return true}));
  await sleep(10);gate();const [ra,rb]=await Promise.all([a,b]);check(ra.ok&&rb.ok&&read(ls).gold===11,'같은 창 settle 두 개도 순서대로 (11)');}
 done('rpg2-ledger')})();
