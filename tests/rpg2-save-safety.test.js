// Phase 28.7-3A0 공통 저장 안전성 — 순수 로직 검사 (Node)
// [잠금] SAVE.tx: 잠금 안에서 최신 저장을 다시 읽고 그 기능의 필드만 바꿔 저장, 거절·읽기 전용, 재진입 즉시 거절, 대기 시간 초과, 잠금 없는 환경
// [형식] sf: 없는 저장 = 구형(0), 이 코드는 sf 1 로 씀, 미래 형식(sf>1)은 읽기 전용·어떤 경로로도 덮어쓰지 않음
// [복구] 화면 읽기(noWrite)는 쓰지 않음 → 백업 복원·Lv51+ 보정은 잠금 안 tx 에서만
const {check,done}=require('./_util');
const ST=require('../rpg2/store.js'),SK=require('../rpg2/save.js'),RU=require('../rpg2/rules.js'),REC=require('../rpg2/recovery.js');
const J=JSON.stringify;RU.setMode('test',{allSkills:true});const cfg=RU.cfg();
function mkLs(init){const m=new Map(Object.entries(init||{}));const L={sets:0,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{L.sets++;if(L.fail&&L.fail(k))throw Object.assign(new Error('full'),{name:'QuotaExceededError'});m.set(k,String(v))},
 removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size},map:m};return L}
/* Web Locks 와 같은 모양의 가짜 잠금: 같은 이름은 요청 순서대로 하나씩. signal 이 abort 되면 대기에서 빠짐 */
function mkLocks(){const q=[];let held=false;const L={held:()=>held,queue:()=>q.length,
 request(name,opt,cb){return new Promise((ok,no)=>{const item={cb,ok,no};if(opt&&opt.signal){if(opt.signal.aborted){no(Object.assign(new Error('abort'),{name:'AbortError'}));return}
   opt.signal.addEventListener('abort',()=>{const i=q.indexOf(item);if(i>=0){q.splice(i,1);no(Object.assign(new Error('abort'),{name:'AbortError'}))}})}q.push(item);pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}
 return L}
const base=()=>{const d=ST.defaults();ST.chooseClass(d,'mage',cfg);return d};
const seed=(ls,d)=>{const r=ST.saveSafe(ls,d||base());if(!r.ok)throw new Error('seed '+r.why)};
const read=ls=>JSON.parse(ls.getItem(ST.KEY));

(async()=>{
 // ---- 형식 ----
 {const ls=mkLs();const d=base();delete d.sf;ls.setItem(ST.KEY,J(d));const r=ST.loadSafe(ls);check(r.status==='ok'&&r.d.sf===undefined,'sf 없는 저장(구형) = 정상으로 읽음');
  const s=ST.saveSafe(ls,r.d);check(s.ok&&read(ls).sf===ST.SF&&ST.SF===1,'저장하면 sf 1 로 씀');}
 {const ls=mkLs();seed(ls);const f=read(ls);f.sf=2;f.gold=77;const raw=J(f);ls.setItem(ST.KEY,raw);const n0=ls.sets;
  const r=ST.loadSafe(ls);check(r.status==='broken'&&r.why==='version'&&r.sf===2&&r.backupWhy==='skip','미래 형식(sf 2): 읽기 전용(broken·version), 백업으로 되돌리지 않음');
  const s1=ST.saveSafe(ls,base());const s2=ST.saveSafe(ls,Object.assign(base(),{sf:5}));check(!s1.ok&&s1.why==='future'&&!s2.ok&&s2.why==='future'&&ls.getItem(ST.KEY)===raw&&ls.sets===n0,'미래 형식 위로는 어떤 저장도 쓰지 않음 (기본값·옛 객체로 덮기 방지)');
  const S=SK.create({ls,locks:mkLocks()});const t=await S.tx('x',d=>{d.gold=1;return true});check(!t.ok&&t.why==='future'&&ls.getItem(ST.KEY)===raw,'tx: 미래 형식이면 future 로 거절, 원본 그대로');}
 {const ls=mkLs();seed(ls);const d=read(ls);d.sf=-1;ls.setItem(ST.KEY,J(d));const r=ST.loadSafe(ls,{noWrite:true});check(r.status!=='ok','sf 가 잘못된 값이면 손상으로 봄 ('+r.status+')');}
 // ---- noWrite / 복구는 잠금 안에서만 ----
 {const ls=mkLs();seed(ls);const good=ls.getItem(ST.KEY);ls.setItem(ST.KEY,'{"v":1,"cls":');const n0=ls.sets;
  const r=ST.loadSafe(ls,{noWrite:true});check(r.status==='restored'&&r.pending==='restore'&&r.wrote===false&&ls.sets===n0&&ls.getItem(ST.KEY)==='{"v":1,"cls":','화면 읽기(noWrite): 백업 내용을 돌려주되 아무것도 쓰지 않음 (pending restore)');
  const S=SK.create({ls,locks:mkLocks()});const t=await S.tx('repair',()=>({ok:true,noSave:true}));
  check(t.ok&&t.r.status==='restored'&&t.r.wrote&&ls.getItem(ST.KEY)===good&&JSON.parse(ls.getItem(ST.CORRUPT_KEY||'brainpark-rpg2-corrupt-v1')).raw==='{"v":1,"cls":','잠금 안 tx: 손상 원본 보존 뒤 백업으로 복원');}
 {const ls=mkLs();const d=base();d.lv=60;d.exp=10;seed(ls,d);const raw=ls.getItem(ST.KEY);const n0=ls.sets;const r=ST.loadSafe(ls,{noWrite:true});
  check(r.pending==='cap'&&r.d.lv===60&&ls.sets===n0&&ls.getItem(ST.KEY)===raw,'화면 읽기(noWrite): Lv 60 보정 대기, 쓰지 않음');
  const S=SK.create({ls,locks:mkLocks()});const t=await S.tx('repair',()=>({ok:true,noSave:true}));check(t.ok&&read(ls).lv===50&&!!t.r.cap,'잠금 안 tx: 원본 보존 뒤 Lv 50 보정');}
 // ---- tx 기본 ----
 {const ls=mkLs();seed(ls);const S=SK.create({ls,locks:mkLocks()});check(S.safe===true,'잠금 있음: safe');
  const t=await S.tx('gold',d=>{d.gold+=5;return true});check(t.ok&&t.saved&&read(ls).gold===5&&t.backup!==false,'tx: 필드 변경 → 저장·확인·백업');
  const n0=ls.sets;const t2=await S.tx('no',d=>{d.gold=999;return false});const t3=await S.tx('no2',d=>{d.gold=999;return {ok:false,why:'x'}});
  check(!t2.ok&&t2.why==='rejected'&&!t3.ok&&t3.why==='x'&&ls.sets===n0&&read(ls).gold===5,'tx: 거절(false·{ok:false})이면 쓰지 않음');
  const t4=await S.tx('ro',d=>({ok:true,noSave:true}));check(t4.ok&&t4.saved===false&&ls.sets===n0,'tx: 읽기만(noSave)은 쓰지 않음');
  const t5=await S.tx('err',()=>{throw new Error('boom')});check(!t5.ok&&t5.why==='error'&&ls.sets===n0,'tx: 예외는 실패로, 쓰지 않음');}
 // ---- 최신 저장을 다시 읽는다 (예전 객체를 덮지 않음) ----
 {const ls=mkLs();seed(ls);const S=SK.create({ls,locks:mkLocks()});const stale=read(ls);
  const o=SK.create({ls,locks:null});await o.tx('reward',d=>{d.gold+=100;d.exp+=5;return true});
  await S.tx('skills',d=>{d.skills=stale.skills.slice();return true});const d=read(ls);check(d.gold===100&&d.exp===5,'다른 경로의 보상 뒤 스킬 저장: 보상 유지 '+J([d.gold,d.exp]));}
 // ---- 직렬화: 동시에 낸 요청이 하나씩, 잃어버린 갱신 없음 ----
 {const ls=mkLs();seed(ls);const locks=mkLocks();const S1=SK.create({ls,locks}),S2=SK.create({ls,locks});let inside=0,maxIn=0;
  const ps=[];for(let i=0;i<200;i++){const S=i%2?S1:S2;ps.push(S.tx('inc',d=>{inside++;maxIn=Math.max(maxIn,inside);d.gold+=1;inside--;return true}))}
  const rs=await Promise.all(ps);check(rs.every(r=>r.ok)&&read(ls).gold===200&&maxIn===1,'두 창 200회 동시 요청: 하나씩, 유실 0 (gold 200)');
  check(S1.stats.pendingMax>=1&&S1.stats.pending===0&&S2.stats.pending===0,'대기 수 집계: 끝나면 0 '+J([S1.stats.pendingMax,S2.stats.pendingMax]));}
 // ---- 재진입 ----
 {const ls=mkLs();seed(ls);const S=SK.create({ls,locks:mkLocks()});let inner=null;const o=await S.tx('outer',d=>{inner=S.tx('inner',x=>true);d.gold+=2;return true});const i=await inner;
  check(o.ok&&i.why==='reentrant'&&read(ls).gold===2&&S.stats.reentrant===1,'잠금 안 재진입: 기다리지 않고 거절, 바깥 저장 정상');
  const S0=SK.create({ls,locks:null});let in0=null;await S0.tx('o',d=>{in0=S0.tx('i',x=>true);return true});check((await in0).why==='reentrant','잠금 없는 환경도 재진입 거절');}
 // ---- 대기 시간 초과 (다른 창이 잠금을 오래 쥠) ----
 {const ls=mkLs();seed(ls);const locks=mkLocks();let rel;const H=SK.create({ls,locks,hook:(n,ph)=>ph==='acquired'&&n==='hold'?new Promise(r=>{rel=r}):null});
  const hp=H.tx('hold',d=>{d.gold+=1;return true});await new Promise(r=>setTimeout(r,10));const W=SK.create({ls,locks,timeoutMs:50});const t=await W.tx('wait',d=>{d.gold+=1000;return true});
  check(!t.ok&&t.why==='busy'&&W.stats.busy===1&&W.stats.pending===0&&locks.queue()===0,'잠금 대기 시간 초과: busy 로 실패, 대기열에서 빠짐, 쓰지 않음');
  rel();const h=await hp;check(h.ok&&read(ls).gold===1,'쥔 쪽은 정상 저장');}
 // ---- 저장 실패 ----
 {const ls=mkLs();seed(ls);const before=ls.getItem(ST.KEY);ls.fail=k=>k===ST.KEY;const S=SK.create({ls,locks:mkLocks()});const t=await S.tx('q',d=>{d.gold+=9;return true});ls.fail=null;
  check(!t.ok&&t.why==='quota'&&ls.getItem(ST.KEY)===before,'본 저장 쓰기 실패(저장 공간): 실패로, 이전 값 그대로');const t2=await S.tx('q2',d=>{d.gold+=1;return true});check(t2.ok&&read(ls).gold===1,'다음 저장 정상 (잠금 풀림)');}
 // ---- 잠금 없는 환경 ----
 {const ls=mkLs();seed(ls);const S=SK.create({ls});check(S.safe===false,'Web Locks 없음: safe=false (안전 표시 안 함)');const t=await S.tx('g',d=>{d.gold+=3;return true});check(t.ok&&read(ls).gold===3,'잠금 없이도 다시 읽기 → 필드만 변경 → 저장');}
 // ---- idle ----
 {const ls=mkLs();seed(ls);const S=SK.create({ls,locks:mkLocks()});const p=S.tx('a',d=>{d.gold+=1;return true});let fin=false;const w=S.idle().then(()=>{fin=true});await p;await w;check(fin&&read(ls).gold===1,'idle: 진행 중 저장이 끝난 뒤 풀림');}
 // ---- 버전 보호: 백업·전투 저장 ----
 {const ls=mkLs();seed(ls);const okMain=ls.getItem(ST.KEY);const f=read(ls);f.sf=2;f.gold=55;const data=J(f);ls.setItem(ST.BACKUP_KEY,J({v:1,at:1,data,sum:ST.hash(data)}));const bk=ls.getItem(ST.BACKUP_KEY);
  const r=ST.loadSafe(ls);const s1=ST.saveSafe(ls,base());const S=SK.create({ls,locks:mkLocks()});const t=await S.tx('x',d=>{d.gold=1;return true});
  check(r.status==='broken'&&r.why==='version'&&!s1.ok&&s1.why==='future'&&!t.ok&&t.why==='future'&&ls.getItem(ST.KEY)===okMain&&ls.getItem(ST.BACKUP_KEY)===bk,'백업이 미래 형식: 읽기 전용, 본 저장·백업 모두 덮지 않음');}
 {const ls=mkLs();seed(ls);const good=ls.getItem(ST.BACKUP_KEY);const f=read(ls);f.sf=2;const raw=J(f);ls.setItem(ST.KEY,raw);
  const r=ST.loadSafe(ls);check(r.status==='broken'&&r.backupWhy==='skip'&&ls.getItem(ST.KEY)===raw&&ls.getItem(ST.BACKUP_KEY)===good,'본 저장이 미래 형식: 손상으로 보고 예전 백업으로 되돌리지 않음 (원문 그대로)');}
 {const ls=mkLs();const fut=J({v:2,battleId:'bF',seq:3});ls.setItem(REC.BATTLE_KEY,fut);const r=REC.read(ls);
  const bs={v:REC.SCHEMA,battleId:'bN',key:'k',ids:[],hunt:null,cls:'mage',startedAt:1,seq:0,owner:'t',B:{},cur:null,next:null,def:null,pend:null,done:[]};
  const w=REC.write(ls,bs,'t');const c=REC.clear(ls,'bF');check(r.why==='version'&&!w.ok&&w.why==='version'&&!c&&ls.getItem(REC.BATTLE_KEY)===fut,'전투 저장이 미래 버전: 읽기 거부·덮어쓰기·삭제 없음');}
 // ---- C15 이전 형식 호환: sf 없는 본 저장(28.7-2) + 판정 반영(잠금 안 REC.commit) ----
 {const ls=mkLs();const d=base();delete d.sf;ls.setItem(ST.KEY,J(d));const S=SK.create({ls,locks:mkLocks()});let G2=null;
  const bs={v:REC.SCHEMA,battleId:'bO',key:'bO',ids:[],hunt:null,cls:'mage',startedAt:1,seq:0,owner:'t',B:{},cur:null,next:null,def:null,pend:null,done:[]};
  const entry={id:'bO:a1',kind:'atk',ch:{pays:[['bO:m1',{gold:9,exp:2}]]}};
  const w=await S.run('commit',()=>REC.commit(ls,bs,entry,{tab:'t',cfg,load:()=>{const r=ST.loadSafe(ls);if(r.status==='broken')return null;G2=r.d;return G2},save:()=>ST.saveSafe(ls,G2)}));
  const w2=await S.run('commit',()=>REC.commit(ls,bs,entry,{tab:'t',cfg,load:()=>{G2=ST.loadSafe(ls).d;return G2},save:()=>ST.saveSafe(ls,G2)}));
  const x=read(ls);check(w.ok&&x.gold===9&&x.exp===2&&x.sf===1&&(!w2.ok||read(ls).gold===9),'C15 이전 형식(sf 없음) 저장에 판정 반영: 1번만, sf 1 로 저장 '+J({ok:w.ok,gold:x.gold,w2:w2.why||w2.ok}));}
 done('rpg2-save-safety')})();
