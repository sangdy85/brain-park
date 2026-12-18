// 4차 후속 실제 플레이 안전성 (Node): 두 창 동시 미니게임, 늦은 체크포인트·결과, 미니게임 인스턴스·게임 대조, 초필살기 취소·재접속·중복, 마스터 해시·교체·삭제
'use strict';
const {check,done}=require('./_util');const fs=require('fs'),path=require('path');
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),D=require('../rpg2/data.js'),SG=require('../rpg2/super-gauge.js');
const FX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/ep1-synthetic.json'),'utf8'));const J=JSON.stringify;
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
let gn=0;const make=()=>({kind:'mg2',game:'g'+(++gn),tier:'sub',age:7,problem:{x:gn}});
async function setup(o){o=o||{};const ls=mkLs(),locks=mkLocks();const M=o.M||LM.build(FX).master;const L=LAB.open({ls,locks});LAB.useMaster(L,M);
 await LAB.newChar(L,'sword',{master:M.id,baseSet:true});await LAB.setHunt(L,{region:'r1'});await LAB.startBattle(L);
 await L.SAVE.tx('t-hp',d=>{d.labBattle.spawn.forEach(m=>{m.hp=m.maxHp=999});if(o.gauge)d.sg.g=100;return {ok:true}});return {ls,locks,L,M,W2:LAB.open({ls,locks})}}
const key=L=>{const v=LAB.battleView(L);return {n:v.n,bid:v.rec.bid}};
const sk=(L,cat)=>LAB.battleView(L).rec.skills.find(s=>D.SKILL[s]&&D.SKILL[s].cat===cat);

(async()=>{
// 1. 두 창이 같은 전투·같은 판정 번호에서 서로 다른 스킬 미니게임을 시작
{const {L,W2}=await setup();LAB.useMaster(W2,LM.build(FX).master);const k=key(L);
 const a=await LAB.prepPend(L,Object.assign({kind:'atk',skill:sk(L,'sub')},k),make);const b=await LAB.prepPend(W2,Object.assign({kind:'atk',skill:sk(L,'main')},k),make);
 check(a.ok&&b.ok&&a.cur.iid!==b.cur.iid&&LAB.pendOf(L).cur.skill===sk(L,'main'),'창 A(보조) 시작 전 창 B(주)가 시작: 진행 중 미니게임은 B 의 것');
 const old=await LAB.savePend(L,k,{result:'success'});check(old.ok&&LAB.pendOf(L).cur.result==='success','재현(예전 경로, 인스턴스 없이 저장): A 의 결과가 B 의 스킬에 들어감');
 await L.SAVE.tx('t-undo',d=>{d.labBattle.pend.cur.result=null;return {ok:true}});
 const nw=await LAB.savePend(L,Object.assign({iid:a.cur.iid,game:a.prep.game},k),{result:'success'});check(nw.why==='stale-mg'&&LAB.pendOf(L).cur.result==null,'수정: 인스턴스가 다르면 A 의 결과 거부 (stale-mg)');
 const ok=await LAB.savePend(W2,Object.assign({iid:b.cur.iid,game:b.prep.game},k),{result:'fail'});check(ok.ok&&LAB.pendOf(L).cur.result==='fail','B 자기 결과는 반영');
 check((await LAB.prepPend(L,Object.assign({kind:'atk',skill:sk(L,'sub')},k),make)).why==='busy','결과가 정해진 뒤 다른 스킬로 바꾸기 거부 (busy)')}
// 2. 늦은 체크포인트·결과
{const {L}=await setup();let k=key(L);const a=await LAB.prepPend(L,Object.assign({kind:'atk',skill:sk(L,'sub')},k),make);const id={iid:a.cur.iid,game:a.prep.game};
 await LAB.savePend(L,Object.assign({},id,k),{result:'success'});const r=await LAB.act(L,{fromPend:true},k.n,k.bid);check(r.ok,'판정 반영');
 const late=await LAB.savePend(L,Object.assign({},id,k),{state:{t:1}});check(late.why==='stale','이전 판정 번호의 늦은 체크포인트 거부');
 // 몬스터 차례 넘김
 let v=LAB.battleView(L);if(v.B.phase==='monster'){const kd=key(L);const p=await LAB.prepPend(L,Object.assign({kind:'def'},kd),null);await LAB.savePend(L,Object.assign({iid:p.cur.iid},kd),{tier:'evade'});await LAB.act(L,{fromPend:true},kd.n,kd.bid)}
 k=key(L);const x=await LAB.prepPend(L,Object.assign({kind:'atk',skill:sk(L,'sub')},k),make);
 const lateSameN=await LAB.savePend(L,Object.assign({iid:'old-instance',game:'g0'},k),{result:'success'});check(lateSameN.why==='stale-mg'&&LAB.pendOf(L).cur.result==null,'같은 판정 번호라도 다른 미니게임 인스턴스의 늦은 결과 거부');
 const wrongGame=await LAB.savePend(L,Object.assign({iid:x.cur.iid,game:'other'},k),{state:{t:2}});check(wrongGame.why==='stale-mg','인스턴스가 같아도 게임 id 가 다르면 거부');
 const dlate=await LAB.savePend(L,Object.assign({iid:'old-def'},k),{tier:'great'});check(dlate.why==='stale-mg','방어 게이지 늦은 결과도 인스턴스 대조')}
// 3. 초필살기: 취소·재접속·중복
{const {L,ls,locks}=await setup({gauge:true});const k=key(L);const g0=LAB.read(L).sg.g;
 const a=await LAB.prepPend(L,Object.assign({kind:'super'},k),make);check(a.ok&&a.cur.key==='super'&&LAB.read(L).sg.g===g0,'초필살기 미니게임 준비: 게이지 그대로 (판정 때만 소비)');
 // 안내 화면에서 취소 = 아무 판정 없음
 const R=LAB.open({ls,locks});LAB.useMaster(R,LM.build(FX).master);const b=await LAB.prepPend(R,Object.assign({kind:'super'},k),make);
 check(b.reused&&b.prep.game===a.prep.game&&b.cur.iid===a.cur.iid&&LAB.read(R).sg.g===g0,'취소·재접속 뒤 같은 문제·같은 인스턴스 (다시 굴리기 없음), 게이지 그대로');
 await LAB.savePend(R,Object.assign({iid:b.cur.iid,game:b.prep.game},k),{result:'success'});
 const [x,y]=await Promise.all([LAB.act(L,{fromPend:true},k.n,k.bid),LAB.act(R,{fromPend:true},k.n,k.bid)]);
 check([x,y].filter(r=>r.ok).length===1&&[x,y].some(r=>r.why==='stale'),'두 창 중복 판정: 한 번만 ('+[x,y].map(r=>r.ok?'ok':r.why).join(',')+')');
 const d=LAB.read(L);check(d.sg.g===0&&d.labBattle.acts.filter(a=>a.kind==='super').length===1,'게이지 −100 한 번 ('+d.sg.g+')')}
// 4. 마스터 해시·버전
{const A=LM.build(FX).master;const re=JSON.parse(J(FX));re.monsters=re.monsters.map(m=>Object.fromEntries(Object.entries(m).reverse()));const A2=LM.build(re).master;
 const ch=JSON.parse(J(FX));ch.monsters[0].hp+=1;const B=LM.build(ch).master;
 check(/^[0-9a-f]{16}$/.test(A.hash)&&A.hash===A2.hash&&A.hash!==B.hash&&A.src==='synthetic-ci-1','해시: 키 순서 무관·수치 하나만 달라도 다름, 버전 기록 ('+A.hash+')');
 const {L,ls,locks}=await setup({M:A});const rec=LAB.read(L).labBattle;check(rec.masterHash===A.hash&&rec.masterSrc==='synthetic-ci-1','전투 기록에 시작 때 마스터 해시·버전');
 let k=key(L);await LAB.act(L,{kind:'atk',skill:sk(L,'sub'),mg:'success'},k.n,k.bid);const v0=LAB.battleView(L);const snap=J(v0.B.mons.map(m=>m.hp))+J(v0.B.player);
 // 같은 원본 다시 불러오기 → 같은 재생
 LM.uninstall(A,D);const L2=LAB.open({ls,locks});LAB.useMaster(L2,LM.build(JSON.parse(J(FX))).master);const v1=LAB.battleView(L2);check(J(v1.B.mons.map(m=>m.hp))+J(v1.B.player)===snap,'같은 원본을 다시 불러온 뒤 전투 재생 결과 같음');
 // 진행 중 전투에서 다른 원본으로 교체 시도
 check(LAB.canSwapMaster(L2,B).why==='battle-master'&&LAB.useMaster(L2,B)===false&&L2.master.hash===A.hash,'진행 중 전투: 다른 해시 마스터로 교체 차단');
 // 다른 페이지가 다른 원본만 가진 경우 (삭제 뒤 다른 파일): 진행·판정 거부, 기록 그대로
 LM.uninstall(A,D);const L3=LAB.open({ls,locks});L3.master=null;LAB.useMaster(L3,B);const raw=J([...ls.m.entries()]);
 k=key(L3);check((await LAB.act(L3,{kind:'atk',skill:sk(L3,'sub'),mg:'success'},k.n,k.bid)).why==='master-missing'&&(await LAB.startBattle(L3)).why==='master-missing'&&J([...ls.m.entries()])===raw,'다른 원본으로 열면 판정·시작 거부, 저장 그대로');
 // 원본 삭제(마스터 없음): 기록 보존
 LM.uninstall(B,D);const L4=LAB.open({ls,locks});const v4=LAB.battleView(L4);check(v4.missing===true&&J([...ls.m.entries()])===raw,'원본 삭제 뒤: 전투 기록 보존, 진행만 막음');
 // 전투가 끝나면 교체 허용
 LAB.useMaster(L4,A);await L4.SAVE.tx('t-end',d=>{d.labBattle.end='win';return {ok:true}});check(LAB.canSwapMaster(L4,B).ok&&LAB.useMaster(L4,B)&&L4.master.hash===B.hash,'전투가 끝난 뒤에는 교체 가능');
 LM.uninstall(B,D)}
done('4차 실제 플레이 안전성')})();
