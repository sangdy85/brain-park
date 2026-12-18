// 4차 2절: 코드 검토에서 나온 위험 후보 재현·수정 검사 (Node). IndexedDB 가 필요한 상자·판매 항목은 tests/rpg2-round4-risks-ui.test.js
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),ST=require('../rpg2/store.js'),SG=require('../rpg2/super-gauge.js'),D=require('../rpg2/data.js'),RU=require('../rpg2/rules.js'),
 BT=require('../rpg2/battle.js'),DMG=require('../rpg2/damage.js'),RNG=require('../rpg2/rng.js'),fs=require('fs'),path=require('path');
const J=JSON.stringify;
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
async function finish(L){for(let i=0;i<300;i++){const v=LAB.battleView(L);if(!v||v.rec.end)return v&&v.rec.end;const d=LAB.read(L);
 if(v.B.phase==='player'){const sk=v.rec.skills.find(s=>s!==LAB.superId(d.cls)&&v.B.canUse(s).ok);await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},v.n,v.rec.bid)}else await LAB.act(L,{kind:'def',tier:'good'},v.n,v.rec.bid)}}

(async()=>{
// ---- R1 이전 전투의 늦은 요청 ----
{const L=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L,'mage');await LAB.startBattle(L);
 const v1=LAB.battleView(L);const bid1=v1.rec.bid;const sk=v1.rec.skills.find(s=>s!==LAB.superId('mage'));
 await finish(L);await LAB.endBattle(L);await LAB.startBattle(L);const v2=LAB.battleView(L);
 // 다른 창이 1번 전투 1번 판정을 늦게 보냄 (같은 판정 번호 1)
 const late=await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},1,bid1);
 check(!late.ok&&late.why==='stale-battle'&&LAB.read(L).labBattle.acts.length===0,'R1 이전 전투(ID 다름)의 늦은 요청 거부: '+J(late));
 const nobid=await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},1);check(!nobid.ok&&nobid.why==='need-bid','R1 판정 번호만 보낸 요청은 거부 (전투 ID 필수)');
 const ok=await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},1,v2.rec.bid);check(ok.ok,'R1 전투 ID·판정 번호가 맞으면 반영')}

// ---- R5 초필살기: 같은 시각 전투, 시계 역행, 오래된 판정 재전송 ----
{const T=Date.now();const bid=(t,r)=>'bt'+t.toString(36).padStart(8,'0').slice(-8)+r;
 let s=SG.create2();let seq=0;const ev=(b,n,q,extra)=>Object.assign({bid:b,n,kind:'atk',result:'success',seq:q},extra||{});
 // 같은 시각의 두 전투
 const a=bid(T,'aa'),b=bid(T,'bb');let r=SG.event(s,ev(a,1,++seq));s=r.state;r=SG.event(s,ev(b,1,++seq));check(r.ok&&!r.dup&&r.delta===10,'R5 같은 시각 두 전투: 둘 다 반영');s=r.state;
 // 전투 20개 더 (시각 증가)
 const olds=[];for(let i=1;i<=20;i++){const x=bid(T+i*1000,'c'+i);olds.push(x);r=SG.event(s,ev(x,1,++seq));s=r.state}
 // 시계 역행: 새 전투 ID 시각이 기록보다 과거
 s=SG.kingdom(s).state;const back=bid(T-3600e3,'zz');r=SG.event(s,ev(back,1,++seq));check(r.ok&&!r.dup&&r.delta>0,'R5 시계 역행: 새 전투(저장 순번은 증가) 획득이 막히지 않음 '+J({dup:r.dup,why:r.why}));s=r.state;
 // 오래된 판정 재전송 (기록 창 밖, 순번 작음)
 r=SG.event(s,ev(a,1,1));check(r.ok&&r.dup&&r.delta===0,'R5 기록 창 밖 오래된 전투 재전송: 중복 거부 ('+r.why+')');
 r=SG.event(s,ev(a,2,1));check(r.ok&&r.dup&&r.delta===0,'R5 오래된 전투의 새 판정 번호도 거부 ('+r.why+')');
 // 순번 없는 예전 형식 사건은 거부 (시험 환경은 항상 순번을 보냄)
 r=SG.event(s,{bid:bid(T+99e3,'q'),n:1,kind:'atk',result:'success'});check(!r.ok&&r.why==='seq-missing','R5 전투 순번 없는 사건 거부')}

// ---- R6 초필살기: 판정 누락·순서 변경·중복 ----
{let s=SG.create2();const b='bt'+Date.now().toString(36)+'x';const e=(n,q)=>({bid:b,n,kind:'atk',result:'success',seq:q||1});
 let r=SG.event(s,e(1));s=r.state;
 r=SG.event(s,e(3));check(!r.ok&&r.why==='gap'&&s.g===10,'R6 판정 누락(1 다음 3) 거부');
 r=SG.event(s,e(2));check(r.ok&&!r.dup,'R6 순서대로 2 반영');s=r.state;
 r=SG.event(s,e(2));check(r.dup&&r.delta===0,'R6 같은 판정 중복 반영 없음');
 r=SG.event(s,e(1));check(r.dup&&r.delta===0,'R6 순서 바뀐 이전 판정 반영 없음');
 r=SG.event(SG.create2(),{bid:'bt'+Date.now().toString(36)+'y',n:2,kind:'atk',result:'success',seq:2});check(!r.ok&&r.why==='gap','R6 새 전투는 1번 판정부터');
 // 시험 환경 전체 경로: 판정 기록 재생 결과와 게이지 일치
 const L=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L,'archer');await LAB.startBattle(L);await finish(L);
 const d=LAB.read(L);const bt=d.sg.battles.find(x=>x.bid===d.labBattle.bid);check(bt&&bt.n===d.labBattle.acts.length,'R6 시험 전투: 게이지 판정 수 = 전투 기록 판정 수 ('+(bt&&bt.n)+'/'+d.labBattle.acts.length+')')}

// ---- R4 64비트 출처 ID 충돌: 서로 다른 지급 키가 같은 상자 ID 가 되면 다른 ID 로 ----
{const d={drops:[{bid:'kaaaaaaaaaaaaaaaa'}],led:null};
 const b1=LAB.boxIdOf('hunt-key-1',d,()=>'aaaaaaaaaaaaaaaa');check(b1!=='kaaaaaaaaaaaaaaaa'&&/^k[0-9a-z]+$/.test(b1),'R4 충돌 시 다른 상자 ID 배정 ('+b1+')');
 const b2=LAB.boxIdOf('hunt-key-2',d,()=>'bbbbbbbbbbbbbbbb');check(b2==='kbbbbbbbbbbbbbbbb','R4 충돌 없으면 그대로');
 const d2={drops:[{bid:'kaaaaaaaaaaaaaaaa'},{bid:b1}]};const b3=LAB.boxIdOf('hunt-key-3',d2,()=>'aaaaaaaaaaaaaaaa');check(b3!==b1&&b3!=='kaaaaaaaaaaaaaaaa','R4 연속 충돌도 피함')}

// ---- R8 운영 규칙에 시험용 장갑 공격력·크리 피해 유입 없음 ----
{RU.setMode('live');const c=RU.cfg();
 const mk=pl=>BT.createBattle({rng:RNG.seeded(77),cfg:c,rv:D.RULE_VERSION,player:Object.assign({cls:'sword',lv:3,hp:50,maxHp:50,mp:null,maxMp:null,weaponAtk:1,def:0},pl),skills:['sword_slash'],owned:['sword_slash'],monsters:[{id:'orc',uid:'m0',hp:999,maxHp:999}]});
 const base=mk({}),withZero=mk({flatAtk:0,critDmgPct:0});
 const hits=B=>{const out=[];for(let i=0;i<30;i++){if(B.phase!=='player'){B.monsterTurn('good');continue}B.begin('sword_slash');const r=B.playerAttack('sword_slash','success');out.push(r&&r.hits.map(h=>h.dmg).join(','))}return out.join('|')};
 check(hits(base)===hits(withZero),'R8 운영 전투(값 없음) = 장갑 0·크리 피해 0: 피해 결과 같음');
 const prod=['index.html','sw.js','rpg2/ui.js','rpg2/battle-ui.js','rpg2/hunt.js','rpg2/store.js','rpg2/rules.js'].map(f=>fs.existsSync(path.join(__dirname,'..',f))?fs.readFileSync(path.join(__dirname,'..',f),'utf8'):'').join('\n');
 check(!/flatAtk|critDmgPct|glovesFlat|GAIN_TEST/.test(prod),'R8 운영 화면·규칙 코드에 장갑 공격력·크리 피해·시험 획득값 연결 없음');
 check(!/super/.test(J(c.games||{}))&&!(c.weaponMult&&c.weaponMult.super),'R8 운영 규칙에 초필살기 미니게임·배율 없음 (시험 cfg 만)')}

// ---- R7 저장 격리 ----
{const raw=mkLs();raw.setItem('brainpark-rpg2-v1','{"prod":1}');raw.setItem('brainpark-rpg2-backup-v1','{"prod":2}');
 const L=LAB.open({ls:raw,locks:mkLocks()});await LAB.newChar(L,'tao');await LAB.startBattle(L);await finish(L);await LAB.endBattle(L);await LAB.kingdom(L);
 check(raw.getItem('brainpark-rpg2-v1')==='{"prod":1}'&&raw.getItem('brainpark-rpg2-backup-v1')==='{"prod":2}','R7 시험 전투·왕국 뒤 운영 키 그대로');
 check([...raw.m.keys()].filter(k=>!k.startsWith('bp2lab:')&&!k.startsWith('brainpark-rpg2-')).length===0&&[...raw.m.keys()].filter(k=>k.startsWith('bp2lab:')).length>0,'R7 시험 키는 모두 bp2lab:');
 const pr=ST.loadSafe(raw,{noWrite:true});check(!pr.d||pr.d.lab!==true,'R7 운영 읽기 경로는 시험 저장을 읽지 않음');
 check(LAB.IDB!=='brainpark-rpg2-ledger'&&/lab/.test(LAB.IDB),'R7 원장 IndexedDB 이름 분리')}
done('4차 위험 후보')})();
