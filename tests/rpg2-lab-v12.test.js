// 스킬 상세 v12 변환·검증 구조 검사 (합성 자료로. 원본은 저장소에 없음 — V12_SRC=원본 경로 를 주면 원본도 검사)
'use strict';
const {check,done}=require('./_util');const fs=require('fs');
const V=require('../rpg2/lab-v12.js'),JB=require('../rpg2/lab-jobs.js');
const CN=['기사','마법사','궁수','도사'],SL=['보조','주','강화','필살기'],LV=[1,15,30,45];
function synth(){const A=[],SP=[],SU=[];let dup=0;
 CN.forEach((c,ci)=>{for(let s=0;s<4;s++){const jobs=s===0?[c]:Array.from({length:[0,2,4,8][s]},(_,i)=>`${c}-${s}차-${i+1}`);
  for(const job of jobs){const sets=s===0?2:1;for(let k=0;k<sets;k++)SL.forEach((sl,i)=>{let id=`c${ci}_s${s}_${job}_${k}_${i}`;if(s===3&&i===0&&ci<3&&(job.endsWith('-1')||job.endsWith('-2'))){id=`c${ci}_shared`;dup++}
    A.push({id,entry_id:`e_${ci}_${s}_${job}_${k}_${i}`,class_name:c,job,stage:s,level:LV[s],slot:sl,mp:sl==='보조'?0:5*(i+1),normal:[3,5],critical:[4,6],hit_count:[1,1],target_mode:'S',effect:''})});
   if(s===1||s===2)SP.push({id:`sp_${ci}_${job}`,class_name:c,job,stage:s,level:LV[s],name:'특수 '+job,kind:'특수'+s,effect:s===1?'공격력 +20%':'크리 +15%p',duration:3,cooldown:3});
   if(s===3){SP.push({id:`pa_${ci}_${job}`,class_name:c,job,stage:3,level:45,name:'패시브 '+job,kind:'패시브',effect:'상시 공격력 +10%',duration:null,cooldown:null});
    SU.push({id:`su_${ci}_${job}`,class_name:c,job,stage:3,level:45,slot:'초필살기',mp:0,status:'수치 초안 / 게이지 100',normal:[100,120],critical:[150,180],hit_count:[8,8],target_mode:'D',effect:''})}}}});
 return {version:'synthetic-v12',attack_skills:A,special_and_passives:SP,super_skills:SU}}
const J=synth();const C=V.convert(J);const r=V.validate(C);
check(r.ok&&r.counts.attack===256&&r.counts.attackUnique===253&&r.counts.special===24&&r.counts.passive===32&&r.counts.super===32,'합성 v12 → 공격 256(고유 253)·특수 24·패시브 32·초필살기 32 '+JSON.stringify(r.errors.slice(0,3)));
check(C.jobs.sword&&C.jobs.sword.stages.map(x=>x.length).join()==='1,2,4,8'&&C.jobs.sword.parents===null,'직업 구조 1·2·4·8 (기사 → sword), 부모 관계는 미확정(null)');
check(r.warns.some(w=>/부모 관계/.test(w)),'부모 관계 없음 경고');
check(C.attacks.every(a=>a.status==='draft')&&C.specials.every(x=>x.status==='draft'),'변환 결과는 모두 draft (시험 자료)');
check(C.attacks.filter(a=>a.cat==='ult').length===64&&C.attacks.every(a=>['sub','main','power','ult'].includes(a.cat)),'칸 이름 → 엔진 분류 (보조 sub·주 main·강화 power·필살기 ult)');
// 결함 주입 → 검증이 잡아야 함
const bad=(f,re,m)=>{const j=JSON.parse(JSON.stringify(J));f(j);const v=V.validate(V.convert(j));check(!v.ok&&v.errors.some(e=>re.test(e)),m+' '+v.errors.slice(0,2).join(' / '))};
bad(j=>j.attack_skills.pop(),/공격 스킬 칸/,'공격 칸 하나 빠짐');
bad(j=>{j.attack_skills[10].mp=-1},/MP 값/,'MP 음수');
bad(j=>{j.attack_skills[20].level=16},/Lv16/,'단계와 레벨 불일치');
bad(j=>{j.attack_skills[30].slot='궁극'},/칸 이름 변환 불가/,'모르는 칸 이름');
bad(j=>{j.special_and_passives[0].duration=null},/지속/,'특수 지속 없음');
bad(j=>{j.super_skills[0].mp=5},/초필살기 MP/,'초필살기 MP 0 아님');
bad(j=>{j.super_skills.pop()},/초필살기/,'초필살기 빠짐');
bad(j=>{j.attack_skills[0].class_name='전사'},/직업 이름 변환 불가/,'모르는 직업 이름');
check(!V.validate(V.convert({})).ok,'빈 자료 거부');
// 효과 문장 해석: 엔진이 아는 것만 수치로
const p1=V.parseFx('공격력 +20%'),p2=V.parseFx('총 피해 +15%, 최대HP +10%(현재HP 동일 비율 유지)'),p3=V.parseFx('크리 +15%p');
check(p1.engine==='full'&&p1.effect.atkPct===20,'공격력 +20% → atkPct 20');check(p2.engine==='partial'&&p2.effect.dmgPct===15&&p2.unsupported.length===1,'일부만 지원 → partial, 모르는 부분 남김');
check(p3.engine==='none'&&V.tagsOf('크리 +15%p').includes('크리'),'모르는 효과 → none + 종류 표시');
// 기존 시험 효과 엔진 재사용: 변환한 특수·패시브가 lab-jobs 의 useFx·modsOf 로 그대로 돈다
const e=V.engineDefs(C,'sword',['기사-1차-1','기사-2차-1','기사-3차-1']);const sp=e.defs.find(d=>d.kind==='special');
let st=JB.fxState();const u=JB.useFx(st,sp);st=u.state;const m=JB.modsOf(st,e.defs,e.passives);
check(u.ok&&m.atkPct===30&&e.skipped.length===1&&e.skipped[0].why==='unsupported','v12 특수(+20%) + 패시브(+10%) → 기존 엔진 보정 30%, 모르는 효과는 빼고 이유 기록');
check(JB.useFx(st,sp).why==='active','기존 엔진의 중복 사용 방지 그대로');
check(e.defs.every(d=>/^v12:/.test(d.id)&&/초안·시험/.test(d.name)),'시험 자료 표시 (id v12:, 이름 초안·시험)');
// 원본 (있을 때만, CI 에는 없음)
if(process.env.V12_SRC&&fs.existsSync(process.env.V12_SRC)){const R=V.validate(V.convert(JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8'))));
 check(R.ok&&R.counts.attack===256&&R.counts.attackUnique===253,'원본 v12 검증 '+JSON.stringify(R.counts)+' 엔진 지원 '+JSON.stringify(R.engine))}
done('스킬 상세 v12 변환·검증');
