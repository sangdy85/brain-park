// 2026-12-16 초반 밸런스·규칙 변경 (사용자 요청) 검사 — Node 로 실행
// ① 핑퐁 폐지(출제 후보에서만 제외) ② 안 나온 게임 먼저(셔플 가방) ③ CH1~3 새 편성·보상 ④ 초필살기: 3차 전직(Lv45) 뒤 배우기 전에는 게이지·발동 없음
// (기본 공격 미니게임 전투당 1회는 화면 규칙이라 work/early-balance/play.js 실제 화면 검사에서 확인)
'use strict';
const path=require('path');
const {check,done}=require('./_util');
const MG2=require(path.join(__dirname,'../rpg2/mg2-core.js'));
const RNG=require(path.join(__dirname,'../rpg2/rng.js'));
const E=require(path.join(__dirname,'../rpg2/ep1-v2.js'));
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),PL=require('../rpg2/lab-plan.js'),D=require('../rpg2/data.js'),GR=require('../rpg2/growth.js');
global.self=global.self||{};require(path.join(__dirname,'../../proto/js/v3/v3-syn-ep1.js'));const SYN=global.self.BP_V3_SYN;

/* ---------- ① 핑퐁 폐지 ---------- */
// 15종 모두 구현된 것처럼 (출제 논리만 검사)
for(const id of MG2.ids())MG2.register(id,{gen:()=>({}),valid:()=>true,check:()=>true,rules:{}});
check(MG2.ids().length===15&&MG2.get('mg2:pong'),'등록부 15종 그대로 (핑퐁 코드·정의 삭제 안 함)');
check(MG2.RETIRED.includes('mg2:pong'),'폐지 목록에 핑퐁');
const C=MG2.candidates();check(C.length===14&&!C.includes('mg2:pong'),'출제 후보 14종, 핑퐁 없음 ('+C.length+')');
check(MG2.candidates({includeRetired:true}).includes('mg2:pong'),'검사용 includeRetired 에서만 핑퐁 포함');
{const r=RNG.seeded(7);const h={};let pong=0;for(let i=0;i<2000;i++){if(MG2.pick({hist:h,rng:r})==='mg2:pong')pong++}check(pong===0,'2000번 출제 중 핑퐁 0번');}

/* ---------- ② 안 나온 게임 먼저 ---------- */
for(let seed=1;seed<=30;seed++){const r=RNG.seeded(seed);const h={};const seq=[];for(let i=0;i<14*3;i++)seq.push(MG2.pick({hist:h,rng:r}));
 let ok=true;for(let k=0;k<3;k++){const cyc=seq.slice(k*14,k*14+14);if(new Set(cyc).size!==14)ok=false}
 let rep=false;for(let i=1;i<seq.length;i++)if(seq[i]===seq[i-1])rep=true;
 if(!ok||rep){check(false,`seed ${seed}: 14번마다 14종이 한 번씩 (회차 ${ok}), 연속 반복 없음 (${!rep})`);break}
 if(seed===30)check(true,'30개 시드 × 3회차: 14종이 모두 한 번씩 나온 뒤에만 반복, 같은 게임 연속 없음')}
{/* 실제 전투 흐름: pick({commit:false}) → prepare 성공 뒤 markPicked */const h={};const r=RNG.seeded(3);const seen=new Set();
 for(let i=0;i<14;i++){const id=MG2.pick({hist:h,rng:r,commit:false});seen.add(id);MG2.markPicked(h,id)}check(seen.size===14,'commit:false + markPicked 흐름도 14번에 14종');
 const j=JSON.parse(JSON.stringify(h));const id=MG2.pick({hist:j,rng:r,commit:false});check(!!id&&Array.isArray(j.__mg2.seen),'출제 기록은 JSON 저장·복원 가능 (hist.__mg2.seen)')}
{/* 예전 저장 (seen 없음) 도 그대로 */const h={__mg2:{last:'mg2:stroop'}};const id=MG2.pick({hist:h,rng:RNG.seeded(9)});check(id&&id!=='mg2:stroop'&&h.__mg2.seen.length===1,'예전 출제 기록(seen 없음)에서도 직전 게임 제외 유지')}
{/* 후보를 줄인 경우 (opt.pool) */const h={};const r=RNG.seeded(5);const pool=['mg2:pattern','mg2:stroop','mg2:oddone'];const s=[];for(let i=0;i<6;i++)s.push(MG2.pick({hist:h,rng:r,pool}));
 check(new Set(s.slice(0,3)).size===3&&new Set(s.slice(3,6)).size===3,'후보를 줄여도(pool) 회차마다 한 번씩: '+s.map(x=>x.slice(4)).join(','))}

/* ---------- ③ CH1~3 ---------- */
{const v=E.verify();check(v.ok,'EP1 편성 자동 검사 통과 '+(v.err||[]).join(';'));
 const want=[[1,[1,1],'잿더미 속의 만남',2,2,0,null,'main',null],[2,[1,2],'고블린의 습격',3,4,1,'GRIK',null,'top'],[3,[2,4],'숲에서 들려오는 울음소리',4,6,1,'MORG','power',null]];
 for(const [ch,lv,title,nb,nn,nbs,boss,skill,slot] of want){const c=E.CHAPTERS[ch-1];const x=E.countBattles(c.battles);
  check(c.title===title&&c.lv.join()===lv.join()&&x.battles===nb&&x.normal===nn&&x.boss===nbs&&x.total===nn+nbs,`CH${ch} ${title}: 전투 ${x.battles}·일반 ${x.normal}·보스 ${x.boss}·총 ${x.total}`);
  check(boss?c.battles.flat().includes(boss):!c.battles.flat().some(E.isBossCode),`CH${ch} 보스 ${boss||'없음'}`);
  check((skill?c.reward.skill===skill:!c.reward.skill)&&(slot?c.reward.item&&c.reward.item.slot===slot:!c.reward.item),`CH${ch} 보상 ${c.reward.txt}`)}
 check(E.SKILL_UNLOCK.main===1&&E.SKILL_UNLOCK.power===3,'스킬 해금 표: 주스킬 CH1·강화 CH3');
 const by={};E.extendSource(SYN).monsters.forEach(m=>by[m.id]=m);
 for(const c of E.CHAPTERS.slice(0,3)){const lvs=c.battles.flat().map(k=>by[E.CODE[k]]);const nrm=lvs.filter(m=>!/보스/.test(m.rank)),bs=lvs.filter(m=>/보스/.test(m.rank));
  check(nrm.every(m=>m.level>=c.lv[0]&&m.level<=c.lv[1]),`CH${c.ch} 일반 몬스터 Lv ${nrm.map(m=>m.level).join(',')} ⊂ 챕터 Lv${c.lv.join('~')}`);
  check(bs.every(m=>m.level===c.lv[1]+1),`CH${c.ch} 보스 Lv = 챕터 끝+1 (${bs.map(m=>m.level).join(',')||'없음'})`);
  check(lvs.every(m=>m.hp===10+3*m.level&&m.attack===m.level+2&&m.xp===3*m.level),`CH${c.ch} 수치는 합성 공식(HP 10+3Lv·공격 Lv+2·경험치 3Lv) 그대로`)}
 // CH4 이후는 바뀌지 않음
 const ch4=E.CHAPTERS[3];check(JSON.stringify(ch4.battles)==='[["W","GW"],["WW","W"]]'&&!ch4.reward.skill&&ch4.reward.flag==='ch4'&&ch4.reward.res&&ch4.reward.res.wood===60,'CH4 편성 그대로 · 강화 스킬 보상만 삭제 (왕궁 조건·건설 재료 유지)')}

/* ---------- ④ 초필살기 잠금 ---------- */
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
(async()=>{
 const sw={cls:'sword',owned:[],job:{path:[]},lv:1,exp:0};
 check(!LAB.superLearned(sw),'Lv1 기본 직업: 초필살기 미습득');
 const lv=n=>({lv:n,exp:GR.totalExpForLevel(n)});
 check(!LAB.superLearned(Object.assign({},sw,lv(45),{job:{path:['a','b']}})),'Lv45 2차 전직까지: 미습득');
 check(!LAB.superLearned(Object.assign({},sw,lv(44),{job:{path:['a','b','c']}})),'3차 경로여도 Lv44: 미습득');
 check(LAB.superLearned(Object.assign({},sw,lv(45),{job:{path:['a','b','c']}})),'Lv45 3차 전직: 습득');
 check(LAB.superLearned(Object.assign({},sw,{owned:['lab_super_sword']})),'초필살기를 보유(owned)하면 습득');
 const b=LM.build(E.extendSource(SYN));const pb=PL.build(b.master,E.planRows(),{ep1:true});const M=PL.attach(b.master,pb).master;
 async function run(gate){const L=LAB.open({ls:mkLs(),locks:mkLocks(),freeSkills:true,superGate:gate});LAB.useMaster(L,M);await LAB.newChar(L,'sword',{master:M.id,baseSet:true,age:8,v2:true});
  const s=await LAB.startChapter(L,1);const t=await LAB.startBattle(L);let v=LAB.battleView(L);
  const sid=v.rec.skills.find(id=>D.SKILL[id].cat==='sub');const a=await LAB.act(L,{kind:'atk',skill:sid,mg:'success'},v.n,v.rec.bid);const g=LAB.read(L).sg.g;
  v=LAB.battleView(L);if(v&&v.B&&v.B.phase==='monster'){await LAB.act(L,{kind:'def',tier:'evade'},v.n,v.rec.bid);v=LAB.battleView(L)}
  await L.SAVE.tx('t-full',d=>{d.sg.g=100;return {ok:true}});v=LAB.battleView(L);
  const sup=v&&!v.rec.end?await LAB.act(L,{kind:'super',mg:'success'},v.n,v.rec.bid):{ok:false,why:'ended'};
  return {start:s&&s.ok,battle:t&&t.ok,sup,atk:a,g}}
 const on=await run(true);check(on.start&&on.battle,'v3 규칙(superGate): CH1 전투 시작');
 check(on.sup&&on.sup.ok===false&&on.sup.why==='super-locked','v3 규칙: 배우기 전 초필살기 발동 거부 (게이지 100 이어도) → '+JSON.stringify(on.sup&&on.sup.why));
 check(on.atk&&on.atk.ok!==false&&on.g===0,'v3 규칙: 배우기 전 공격 성공해도 게이지 0 그대로 ('+on.g+')');
 const off=await run(false);check(off.sup&&off.sup.ok!==false&&off.g>0,'기존 화면(superGate 없음)은 예전 규칙 그대로: 발동·게이지 증가 ('+off.g+')');
 /* ⑤ 챕터 완료 경험치: 새 캐릭터가 챕터 끝에 표의 레벨 (CH1 Lv1 · CH2 끝 Lv2 · CH3 끝 Lv4) */
 {const L=LAB.open({ls:mkLs(),locks:mkLocks(),freeSkills:true,superGate:true});LAB.useMaster(L,M);await LAB.newChar(L,'sword',{master:M.id,baseSet:true,age:8,v2:true});
  const ends=[],starts=[];
  for(let ch=1;ch<=4;ch++){await LAB.startChapter(L,ch);starts.push(GR.levelOf(LAB.read(L)));
   for(let i=0;i<8;i++){const d=LAB.read(L);if(d.labCh.done[ch])break;await LAB.startBattle(L);
    await L.SAVE.tx('t-weak',d=>{d.labBattle.spawn.forEach(m=>{m.hp=1});return {ok:true}});let x=LAB.battleView(L);
    for(let k=0;k<12&&!x.rec.end;k++){if(x.B.phase==='player'){const sk=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:sk,mg:'success'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'evade'},x.n,x.rec.bid);x=LAB.battleView(L)}
    await LAB.endBattle(L)}
   const d=LAB.read(L);ends.push(GR.levelOf(d)+'('+d.exp+')')}
  console.log('  챕터 시작 Lv',starts.join(','),'/ 끝 Lv(누적 경험치)',ends.join(','));
  check(ends.map(x=>parseInt(x)).join()==='1,2,4,5','챕터 끝 레벨 CH1~4 = 1,2,4,5 (2026-12-16 CH4 완료 경험치 31) ('+ends.join(',')+')');
  check(starts.join()==='1,1,2,4','챕터 시작 레벨 = 표의 시작 레벨 1,1,2,4 ('+starts.join(',')+')');
  const d=LAB.read(L);check(d.ep2.items.ch4&&!d.ep2.skills.power===false,'CH4 완료: 보상 기록 (강화 스킬은 CH3 에서 이미 받음)')}
 /* ⑥ 2026-12-18: 8세 이하 방어 게이지 속도 × 0.85 (9세 이상·구간·나이 없는 화면은 그대로) */
 {const DEF=require('../rpg2/defense.js');const c=LAB.cfg();
  for(const lv of [1,5,12,30]){const base=DEF.gaugeFor(lv,c),y=[6,7,8].map(a=>DEF.gaugeFor(lv,c,{age:a})),o=[9,10].map(a=>DEF.gaugeFor(lv,c,{age:a}));
   check(y.every(g=>Math.abs(g.cps-base.cps*.85)<1e-9)&&o.every(g=>g.cps===base.cps),'몬스터 Lv'+lv+': 6~8세 '+y[0].cps.toFixed(3)+' (= '+base.cps.toFixed(3)+' × 0.85), 9세 이상 그대로');
   check([...y,...o].every(g=>JSON.stringify(g.half)===JSON.stringify(base.half)&&g.windowMs===base.windowMs),'몬스터 Lv'+lv+': 판정 구간·제한 시간은 나이와 무관')}}
 done('2026-12-16 초반 밸런스·규칙 변경');
})().catch(e=>{console.error(e);process.exitCode=1});
