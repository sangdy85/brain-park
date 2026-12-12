// 5차 스킬 공통 효과 엔진 (lab-fx2.js) + 전직별 스킬 조회 (lab-v12.js) — 합성 문장·합성 자료 (원본은 V12_SRC 로만)
'use strict';
const {check,done}=require('./_util');const fs=require('fs');
const F=require('../rpg2/lab-fx2.js'),V=require('../rpg2/lab-v12.js'),JB=require('../rpg2/lab-jobs.js');
const C1=F.classify('총 피해 +12%, 최대HP +7%(현재HP 동일 비율 유지)');check(C1.status==='parsed'&&C1.effects.map(e=>e.type).join()==='dmgPct,maxHpPct','쉼표 나누기 (괄호 안 유지)');
check(F.split('회피 +5%p, 회피 성공 후 다음 성공 공격 +9% 피해, 1회').length===2,"꼬리 절 '1회' 는 앞 절에 붙임");
check(F.classify('턴마다 피해 +2%, 받는 피해 -1%, 최대 4중첩').effects[0].type==='stackPerTurn','문장 전체 규칙 (중첩)');
const U=F.classify('마법 공격 총 피해 +11%');check(U.status==='unsupported'&&/공격 속성/.test(U.unsupported[0].why),'불명확 → unsupported + 이유 보존');
check(F.classify('정체를 알 수 없는 효과').status==='unsupported'&&F.classify('정체를 알 수 없는 효과').unsupported[0].why==='규칙 없음','규칙 없는 문장 → unsupported');
const P=F.classify('MP 비용 -20%(올림); 정화 1회 이상 발생 시 전투 승리 후 최대HP 3% 회복');check(P.status==='partial'&&P.effects[0].type==='mpCostPct'&&P.unsupported.length===1,'일부만 → partial');
const G=(id,kind,text,extra)=>Object.assign({id,kind,effects:F.classify(text).effects},extra||{});
// 상시 보정 · 활성 · 조건
const gs=[G('sp','special','공격력 +10%'),G('pa','passive','상시 받는 피해 -10%'),G('boss','passive','중간보스·군단장·최종보스 피해 +20%'),G('mt','passive','공격 대상 2명 이상이면 전체 피해 +10%'),G('pen','passive','단일 공격 방어 관통 15%'),G('stk','passive','턴마다 피해 +3%, 받는 피해 -2%, 최대 5중첩')];
let m=F.statMods(gs,{});check(m.atkPct===0&&m.takenPct===-10,'특수는 켜졌을 때만, 패시브는 상시');
m=F.statMods(gs,{active:new Set(['sp']),rank:'군단장',targets:3,single:false,turn:7});check(m.atkPct===10&&m.dmgPct===20+10+15&&m.defPenPct===0&&m.takenPct===-10-10,'보스·대상 수·중첩(최대 5) 조건 '+JSON.stringify(m));
m=F.statMods(gs,{rank:'일반',targets:1,single:true,turn:2});check(m.dmgPct===6&&m.defPenPct===15,'일반 몬스터·단일 대상 '+JSON.stringify(m));
// MP 비용 올림
check(F.mpCost(10,{mpCostPct:-30})===7&&F.mpCost(9,{mpCostPct:-30})===7&&F.mpCost(0,{mpCostPct:-30})===0,'MP 비용 감소 올림 (9×0.7=6.3→7)');
// 확률 추가 피해 · 보조 피해 1회 · 행동 지연 · 회피 뒤 보너스
const seq=a=>{let i=0;return ()=>a[i++%a.length]};
const g2=[G('ce','passive','성공 공격 25% 확률 총 피해 25% 추가'),G('xh','special','성공 공격에 총 피해의 15% 보조 피해(활성 1회당 스킬당 1회)'),G('dl','passive','성공 공격 10% 확률 주 대상 행동 지연 1회'),G('ev','passive','회피 +10%p, 회피 성공 후 다음 성공 공격 +15% 피해, 1회')];
const st={};let o=F.onSuccess(g2,{active:new Set(['xh']),skill:'s1',activation:1},seq([0.2,0.05]),st);check(o.extraPct===25&&o.extraHitPct===15&&o.delay===true,'확률 통과 → 추가 25%, 보조 15%, 지연 '+JSON.stringify(o));
o=F.onSuccess(g2,{active:new Set(['xh']),skill:'s1',activation:1},seq([0.9,0.9]),st);check(o.extraPct===0&&o.extraHitPct===0&&!o.delay,'확률 실패 + 같은 활성에서 같은 스킬 보조 피해는 1번만');
o=F.onSuccess(g2,{active:new Set(['xh']),skill:'s1',activation:2},seq([0.9,0.9]),st);check(o.extraHitPct===15,'다음 활성에서는 다시');
F.onDefend(g2,'evade',seq([0]),st);o=F.onSuccess(g2,{},seq([0.9,0.9]),st);const o2=F.onSuccess(g2,{},seq([0.9,0.9]),st);check(o.extraPct===15&&o2.extraPct===0,'회피 성공 뒤 다음 성공 공격 +15% 1회');
// 받는 피해: 감소 → 보호막 → MP 대체, 0 피해 허용
const g3=[G('sh','special','최대HP 10% 보호막 3턴'),G('ms','passive','피격 피해 20% MP 대체(1MP=1피해, 부족분 HP)'),G('red','passive','상시 받는 피해 -10%'),G('hs','passive','회복 및 보호막 효과 +20%')];
const shield=F.shieldOn(g3,g3[0],100,F.statMods(g3,{}));check(shield===12,'보호막 = 최대 HP 10% × 1.2 = 12');
const s3={shield};let a=F.absorb(g3,{mp:3},30,s3);check(a.shield===12&&a.hp===12&&a.mp===3&&s3.shield===0,'30 → 감소 27 → 보호막 12 → MP 3(부족분 HP) → HP 12 '+JSON.stringify(a));
a=F.absorb(g3,{mp:50},0,{});check(a.hp===0,'0 피해 그대로 0 (minHit1:false)');
// 전투 뒤 회복 (전투 1회, 조건)
const g4=[G('t1','special','총 피해 +15%; 활성 중 성공 적중 1회 이상이면 전투 승리 후 최대HP 3% 회복(전투 1회)'),G('t13','passive','자신의 행동 3회 이상 완료 시 전투 승리 후 최대HP·MP 각각 4% 회복(전투 1회)'),G('dk','passive','성공 공격의 실제 피해 중 가장 큰 1회 피해의 15%를 전투 승리 후 HP 회복')];
let h=F.afterWin(g4,{maxHp:200,maxMp:50,actions:2,activated:new Set(),hitsWhileActive:{},maxHit:40});check(h.hp===6&&h.mp===0,'조건 못 채움 → 피해 비례만 '+JSON.stringify(h));
h=F.afterWin(g4,{maxHp:200,maxMp:50,actions:3,activated:new Set(['t1']),hitsWhileActive:{t1:1},maxHit:40});check(h.hp===6+8+6&&h.mp===2,'조건 채움 '+JSON.stringify(h));
// 기존 lab-jobs 활성 엔진과 결합 (지속·대기·중복 방지)
const def={id:'sp',kind:'special',effect:{},dur:3,cd:3};let fs1=JB.fxState();fs1=JB.useFx(fs1,def).state;check(JB.useFx(fs1,def).why==='active','활성 중 재사용 불가 (기존 엔진)');
// 전직 조회: 합성 v12
const CN=['기사','마법사','궁수','도사'],SL=['보조','주','강화','필살기'],LV=[1,15,30,45];const A=[],SP=[],SU=[];
CN.forEach((c,ci)=>{for(let s=0;s<4;s++){const jobs=s===0?[c]:Array.from({length:[0,2,4,8][s]},(_,i)=>`${c}${s}-${i+1}`);for(const job of jobs){for(let k=0;k<(s?1:2);k++)SL.forEach((sl,i)=>{const id=(s===0&&k===1&&i<2&&ci===2)?`c${ci}_${s}_${job}_0_${i}`:`c${ci}_${s}_${job}_${k}_${i}`;A.push({id,entry_id:`e${ci}_${s}_${job}_${k}_${i}`,class_name:c,job,stage:s,level:LV[s],slot:sl,mp:i*4,normal:[1,2],critical:[2,3],hit_count:[1,1],target_mode:'S'})});
 if(s===1||s===2)SP.push({id:`sp${ci}${job}`,class_name:c,job,stage:s,level:LV[s],name:'s',kind:'특수'+s,effect:'공격력 +10%',duration:3,cooldown:3});if(s===3){SP.push({id:`pa${ci}${job}`,class_name:c,job,stage:3,level:45,name:'p',kind:'패시브',effect:'상시 받는 피해 -5%'});SU.push({id:`su${ci}${job}`,class_name:c,job,stage:3,level:45,mp:0,status:'게이지 100',normal:[9,9],critical:[9,9],hit_count:[1,1]})}}}});
const CV=V.convert({attack_skills:A,special_and_passives:SP,super_skills:SU});
check(V.jobNodes(CV).length===60&&V.jobNodes(CV).filter(x=>x.base).length===4,'전직 노드 = 기본 4 + 전직 56 = 60');
check(V.duplicates(CV).length===2&&V.duplicates(CV).every(d=>d.stage===0&&d.entries.length===2),'같은 id 칸 (기본 1·2세트 중복) 찾기');
let q=V.skillsFor(CV,'sword',['기사1-1','기사2-3','기사3-5'],45);check(q.ok&&q.attacks.base.length===8&&q.attacks.job.length===12&&q.specials.length===2&&q.passives.length===1&&q.super.available&&/미확정/.test(q.parentCheck),'3차까지: 기본 8칸 + 전직 12칸, 특수 2·패시브 1·초필살기, 부모 관계 미확정 표시');
check(!V.skillsFor(CV,'sword',['기사1-1','기사2-3'],20).ok,'레벨 부족 전직 거부');check(!V.skillsFor(CV,'sword',['마법사1-1'],15).ok,'다른 직업 계열 거부 (같은 계열 안에서만)');
check(!V.skillsFor(CV,'sword',['기사2-1'],30).ok,'단계 건너뛰기 거부 (1차 자리에 2차 직업)');
q=V.skillsFor(CV,'mage',[],10);check(q.ok&&q.super.available===false&&q.attacks.job.length===0,'초필살기 후보 v12: 3차 전 없음');q=V.skillsFor(CV,'mage',[],10,{superAt:'lab'});check(q.super.available===true,'초필살기 후보 시험: Lv1 부터');
const grp=F.groupsOf(CV,'sword',['기사1-1','기사3-5']);check(grp.length===2&&grp.every(g=>g.draft&&g.id.startsWith('v12:')),'전직 효과 묶음 (draft)');
if(process.env.V12_SRC&&fs.existsSync(process.env.V12_SRC)){const R=F.report(V.convert(JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8'))));check(R.total===56,'원본 56개 분류 '+JSON.stringify(R.byStatus))}
done('스킬 공통 효과 엔진·전직 조회');
