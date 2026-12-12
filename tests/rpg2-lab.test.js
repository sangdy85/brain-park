// 3차 격리 시험 환경 (rpg2/lab.js) Node 검사: 저장 분리, 시험 정책, 착용 uid(C25), 전투 스냅숏·초필살기·복구·다중 탭, 왕국 복귀
// IndexedDB 가 필요한 상자 개봉·판매는 tests/rpg2-lab-ui.test.js (Chromium)
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),ST=require('../rpg2/store.js'),EG=require('../rpg2/equip-gen.js'),EQ=require('../rpg2/equip.js'),GR=require('../rpg2/growth.js'),SG=require('../rpg2/super-gauge.js'),D=require('../rpg2/data.js'),RU=require('../rpg2/rules.js');
const J=JSON.stringify;
function mkLs(init){const m=new Map(Object.entries(init||{}));return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const PROD={'brainpark-rpg2-v1':'{"v":1,"cls":"mage","prod":true}','brainpark-v2':'{"x":1}'};
const item=(cls,slot,lv,grade,seed)=>{const r=EG.generate({mv:1,slot,lv,grade,cls:/ring|necklace/.test(slot)?undefined:cls,playerCls:cls,seed},LAB.LAB_POLICY);if(!r.ok)throw new Error(J(r));return r.item};
async function fight(L,o){o=o||{};for(let i=0;i<120;i++){const v=LAB.battleView(L);if(!v||v.rec.end)return v&&v.rec.end;
 const r=v.B.phase==='monster'?await LAB.act(L,{kind:'def',tier:o.tier||'normal'}):await LAB.act(L,{kind:'atk',skill:v.rec.skills.find(s=>D.SKILL[s].cat==='sub'),mg:o.mg||'success'});if(!r.ok)return 'err:'+r.why}return 'timeout'}

(async()=>{
// ---- 저장 분리 ----
{const raw=mkLs(PROD);const L=LAB.open({ls:raw,locks:mkLocks()});await LAB.newChar(L,'mage');
 check(raw.m.get('brainpark-rpg2-v1')===PROD['brainpark-rpg2-v1']&&raw.m.get('brainpark-v2')===PROD['brainpark-v2'],'운영 저장 키는 읽지도 바꾸지도 않음');
 const labKeys=[...raw.m.keys()].filter(k=>!(k in PROD));check(labKeys.length>0&&labKeys.every(k=>k.indexOf('bp2lab:')===0),'시험 저장은 bp2lab: 키에만 ('+labKeys.join(',')+')');
 const d=LAB.read(L);check(d.lab===true&&d.cls==='mage'&&d.sg.v===2,'시험 캐릭터: lab 표시·게이지 v2');
 const prod=mkLs();const sv=ST.saveSafe(prod,d);check(!sv.ok&&sv.why==='lab-only'&&prod.length===0,'시험 저장을 운영 저장소에 쓰려 하면 거부');
 const p2=ST.defaults();ST.chooseClass(p2,'mage',RU.cfg());p2.bag.push(Object.assign(item('mage','top',5,'common','x'),{test:true}));check(ST.saveSafe(mkLs(),p2).why==='lab-only','시험 장비가 든 저장도 운영 저장소에 못 씀');
 let threw=false;try{LAB.nsStorage(raw,'brainpark-')}catch(e){threw=true}check(threw,'운영 접두어로는 시험 저장소를 만들 수 없음');
 const locks=[];const L2=LAB.open({ls:mkLs(),locks:{request(n,o,cb){locks.push(n);return Promise.resolve().then(typeof o==='function'?o:cb)}}});await LAB.newChar(L2,'archer');
 check(locks.length>0&&locks.every(n=>n.indexOf('bp2lab:')===0),'Web Locks 이름도 분리 ('+[...new Set(locks)].join(',')+')')}

// ---- 시험 정책 ----
{const P=LAB.LAB_POLICY;check(EG.policyErrors(P).length===0&&P.testOnly===true&&P.uncommon===false&&P.round==='floorMin1'&&P.ringSplit.counts.join()==='1'&&P.necklace==='both'&&P.anomalies==='source','시험 정책: 고급 끔·내림 최소 1·반지 1종·목걸이 둘 다·이상값 원본·시험 전용');
 check(J(P.gradeWeights)===J({common:75,uncommon:0,rare:20,epic:4,legendary:1,mythic:0})&&LAB.MYTHIC_HOLD,'등급 가중치 75/20/4/1, 신화 보류');
 const n={};for(let i=0;i<20000;i++){const a=LAB.allowedGrades(30,'slime',{anySource:true});const g=LAB.pickGrade('s'+i,a);n[g]=(n[g]||0)+1}
 check(!n.mythic&&!n.uncommon&&Math.abs(n.common/200-75)<1.5&&Math.abs(n.rare/200-20)<1.2&&Math.abs(n.epic/200-4)<0.6&&Math.abs(n.legendary/200-1)<0.3,'Lv30 (출처 무시) 분포 ≈ 75/20/4/1 '+J(n));
 check(J(LAB.allowedGrades(2,'slime'))===J(['common'])&&J(LAB.allowedGrades(2,'slime',{earlyCommon:false}))===J([]),'Lv2 일반 몬스터: 초기 일반 드롭 후보가 켜져야 일반, 끄면 없음');
 check(J(LAB.allowedGrades(8,'goblinKing'))===J(['common','rare'])&&J(LAB.allowedGrades(8,'slime'))===J(['common']),'출처 필터: 상급 몬스터만 희귀 (Lv6+)');
 check(LAB.allowedGrades(40,'goblinKing').indexOf('mythic')<0,'신화 보류');
 const it=item('mage','weapon',7,'rare','p');check(LAB.price(it)===28&&LAB.price(Object.assign({},it,{grade:'legendary',lv:20}))===320&&LAB.price(Object.assign({},it,{grade:'mythic'}))===null,'시험 판매가 Lv×2/4/8/16, 신화 없음');
 const g=LAB.genBox({lv:2,kind:'armor',from:'orc'},'kabc',`mage`);const g2=LAB.genBox({lv:2,kind:'armor',from:'orc'},'kabc','mage');
 check(g.ok&&g.item.uid==='e:box:kabc'&&J(g.item)===J(g2.item)&&EG.checkItem(g.item)===null&&g.item.test===true,'상자 장비: 결정적·uid=e:box:bid·검사 통과·시험 표시');
 let same=0,c80=0;for(let i=0;i<3000;i++){const x=LAB.genBox({lv:2,kind:'armor',from:'orc'},'k'+i,'mage');if(x.item.cls==='mage')c80++;same+=x.item.opts.filter(o=>o.k).length?0:0}
 check(Math.abs(c80/3000-0.8)<0.03,'지금 직업 80% ('+(c80/30).toFixed(1)+'%)')}

// ---- 착용 uid (C25) · 능력치 · 회복 없음 ----
{const raw=mkLs();const L=LAB.open({ls:raw,locks:mkLocks()});await LAB.newChar(L,'sword');
 const a=item('sword','top',1,'common','t1'),b=item('sword','weapon',1,'common','t2');
 await L.SAVE.tx('put',d=>{d.bag.push(a,b);d.hp=10;return true});
 const hp0=LAB.read(L).hp,mx0=ST.maxHp(LAB.read(L));const e=await LAB.equip(L,a.uid);const d=LAB.read(L);
 check(e.ok&&d.eq.top===a.uid,'착용 uid 저장 (시험 저장)');
 const hpStat=(a.opts.find(o=>o.stat==='hp')||{v:0}).v;check(ST.maxHp(d)===mx0+hpStat&&d.hp===hp0,'최대 HP 에 장비 HP 포함, 현재 HP 는 그대로 (회복 없음) '+J([mx0,hpStat,d.hp]));
 const r2=ST.loadSafe(raw.m?LAB.nsStorage(raw):null);check(r2.status==='ok'&&r2.d.eq.top===a.uid,'재접속: 착용 uid 그대로 읽힘');
 await LAB.equip(L,b.uid);const s=LAB.battleSnap(LAB.read(L),L.opts);check(s.weaponAtk>=1&&s.weaponAtk===EQ.finalStats(LAB.read(L),LAB.cfg()).weaponAtk,'스냅숏 공격력 = 3C 합산');
 const u=await LAB.unequip(L,'weapon');const d2=LAB.read(L);check(u.ok&&d2.eq.weapon&&d2.eq.weapon.base===true,'무기 해제 → 견습 무기 (P3)');
 // 착용 중 최대 HP 아래로: 해제하면 최대치까지만 (P1)
 await L.SAVE.tx('hp',d=>{d.hp=ST.maxHp(d);return true});const top=await LAB.unequip(L,'top');const d3=LAB.read(L);check(top.ok&&d3.hp===ST.maxHp(d3),'해제로 최대 HP 가 줄면 현재 HP 도 최대치까지만 (P1)')}

// ---- 전투: 스냅숏 고정·전투 중 교체 금지·장갑 공격력·크리 옵션 ----
{const L=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L,'mage');const gl=item('mage','gloves',1,'common','g1');
 await L.SAVE.tx('put',d=>{d.bag.push(gl);return true});await LAB.equip(L,gl.uid);
 const s=await LAB.startBattle(L);const v=LAB.battleView(L);const ga=(gl.opts.find(o=>o.stat==='atk')||{v:0}).v;
 check(s.ok&&v.rec.snap.flatAtk===ga&&v.B.player.flatAtk===ga,'장갑 공격력: 배율 없이 더하는 후보로 전투에 들어감 ('+ga+')');
 const e=await LAB.unequip(L,'gloves');check(!e.ok&&e.why==='battle','전투 중 장비 교체 거부 (스냅숏 고정)');
 const L2=LAB.open({ls:mkLs(),locks:mkLocks(),glovesFlat:false});await LAB.newChar(L2,'mage');await L2.SAVE.tx('put',d=>{d.bag.push(gl);return true});await LAB.equip(L2,gl.uid);await LAB.startBattle(L2);
 check(LAB.battleView(L2).rec.snap.flatAtk===0,'후보 끄기 (비교용)')}
// 엔진: flatAtk·critDmgPct 가 피해에 들어감, 기본 0 이면 기존과 같음
{const BT=require('../rpg2/battle.js'),RNG=require('../rpg2/rng.js');const c=RU.cfg();
 const hit=(p,seed)=>{const B=BT.createBattle({rng:RNG.seeded(seed),cfg:c,player:Object.assign({cls:'sword',lv:1,hp:50,maxHp:50,mp:25,maxMp:25,weaponAtk:0,def:0},p),skills:['sword_slash'],owned:['sword_slash'],monsters:[{uid:'m0',id:'golem',hp:999,maxHp:999}]});B.begin('sword_slash');return B.playerAttack('sword_slash','success').hits[0].dmg};
 check(hit({},5)===3&&hit({flatAtk:2},5)===5,'기본 검 베기 3, 장갑 공격력 +2 → 5 (배율 없음)');
 const crit=[];for(let s=1;s<400&&crit.length<1;s++){const B=BT.createBattle({rng:RNG.seeded(s),cfg:c,player:{cls:'mage',lv:1,hp:45,maxHp:45,mp:50,maxMp:50,weaponAtk:0,critDmgPct:20},skills:['mage_missile'],owned:['mage_missile'],monsters:[{uid:'m0',id:'golem',hp:999,maxHp:999}]});B.begin('mage_missile');const r=B.playerAttack('mage_missile','success');if(r.crit)crit.push(r.hits[0].dmg)}
 check(crit[0]===6,'장비 크리 피해 +20%: 매직 미사일 크리 5 → 6 (크리 타격만)')}

// ---- 초필살기: 100 에서만, MP 0, 필살기 미니게임, 성공 100·실패 50, 전투 사이 유지, 왕국 0 ----
{const L=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L,'tao');await LAB.startBattle(L);
 const no=await LAB.act(L,{kind:'super',mg:'success'});check(!no.ok&&no.why==='gauge','게이지 0: 초필살기 거부');
 await L.SAVE.tx('g',d=>{d.sg=Object.assign({},d.sg,{g:100});return true});
 const mp0=LAB.battleView(L).B.player.mp;const v0=LAB.battleView(L);const sid=LAB.superId('tao');
 check(LAB.cfg().games.super.join()===LAB.cfg().games.ult.join(),'초필살기 미니게임 = 필살기 분류 (rulefind)');
 const r=await LAB.act(L,{kind:'super',mg:'fail'});const d=LAB.read(L);const v=LAB.battleView(L);
 check(r.ok&&d.sg.g===50&&v.B.player.mp===mp0,'실패: 50 소모, MP 소모 없음 (mp '+mp0+')');
 const kd=await LAB.kingdom(L);check(!kd.ok&&kd.why==='battle','전투 중 왕국 복귀 거부');
 await fight(L);const before=LAB.read(L).sg.g;await LAB.endBattle(L);await LAB.startBattle(L);check(LAB.read(L).sg.g===before,'다음 전투로 게이지 유지 ('+before+')');
 await fight(L);await LAB.endBattle(L);const k=await LAB.kingdom(L);const d2=LAB.read(L);check(k.ok&&d2.sg.g===0&&d2.hp===ST.maxHp(d2),'왕국 복귀: 게이지 0, HP 100%')}

// ---- 새로고침·다중 탭·복구 ----
{const raw=mkLs(),locks=mkLocks();const A=LAB.open({ls:raw,locks});await LAB.newChar(A,'archer');await LAB.startBattle(A);
 const v=LAB.battleView(A);const sub=v.rec.skills.find(s=>D.SKILL[s].cat==='sub');
 const [x,y]=await Promise.all([LAB.act(A,{kind:'atk',skill:sub,mg:'success'},1,v.rec.bid),LAB.act(LAB.open({ls:raw,locks}),{kind:'atk',skill:sub,mg:'success'},1,v.rec.bid)]);
 const n=LAB.read(A).labBattle.acts.length;check([x.ok,y.ok].filter(Boolean).length===1&&(x.why==='stale'||y.why==='stale')&&n===1,'다중 탭: 같은 판정은 한 창만 반영 (다른 창 stale)');
 const g1=LAB.read(A).sg.g;const B=LAB.open({ls:raw,locks});const v2=LAB.battleView(B);
 check(v2.n===2&&J(v2.B.mons.map(m=>m.hp))===J(LAB.battleView(A).B.mons.map(m=>m.hp)),'새로고침(새 환경): 같은 전투 상태로 이어짐');
 const again=await LAB.startBattle(B);check(again.resumed&&LAB.read(B).sg.g===g1,'전투 다시 시작 = 이어 하기, 게이지 중복 증가 없음');
 // 과거 백업 복원: 전투 기록·게이지·보상이 한 저장에 같이 있으므로 같이 되돌아감 (중복 지급 없음)
 const bk=raw.m.get('bp2lab:brainpark-rpg2-v1');const r1=await LAB.act(B,{kind:LAB.battleView(B).B.phase==='monster'?'def':'atk',tier:'normal',skill:sub,mg:'success'});
 raw.m.set('bp2lab:brainpark-rpg2-v1',bk);const d=LAB.read(B);check(r1.ok&&d.labBattle.acts.length===1&&d.sg.g===g1,'백업 복원: 판정 기록·게이지가 함께 예전 값 (어긋남 없음)')}

// ---- 레벨업 100%, 승리 10% (기존 정책, 장비 포함 최대 HP 기준) ----
{const L=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L,'sword');await LAB.startBattle(L);const res=await fight(L,{tier:'evade'});const d=LAB.read(L);
 check(res==='win'&&Object.keys(d.rec).some(k=>k.indexOf('win:')===0),'승리 회복 키 기록 (기존 recoverWin 10%)')}
done('시험 환경');
})().catch(e=>{console.error(e);process.exit(1)});
