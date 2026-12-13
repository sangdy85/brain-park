// 6차: 공격 스킬 칸 대조 + 미지원 효과 후보 판정기 (lab-fx4.js). 합성 규칙 문장·합성 칸만 (원본 수치 없음)
'use strict';
const {check,done}=require('./_util');const F=require('../rpg2/lab-fx4.js');
const seq=a=>{let i=0;return ()=>a[i++%a.length]};
// 합성 rules 문장 (원본과 같은 모양, 다른 값)
const J={version:'syn',rules:[{topic:'명중/크리',rule:'별도 적중률 없으면 기본 90%에서 적 회피 차감, 명중 보너스 가산 후 0~100% 제한. 기본 크리 5%+보너스, 상한 40% 제안.'},
 {topic:'공격 강화',rule:'공격 강화+추가 피해 보너스 합산 상한 +100% 제안. 방어 관통 합산 상한 50%.'},
 {topic:'상태 이상',rule:'화상 수치 미기재 시 3턴 5%/턴. 빙결·기절·행동 지연은 다음 적 행동 1회 제한; 보스 확률 배율 중간0.6/군단장0.4/최종0.1. 해제 직후 해당 적 다음 1회 행동까지 행동불가 재적용 면역. 공격·방어 약화 합산 각각 20% 상한.'},
 {topic:'연계 자원',rule:'기운 등 최대2(명시 예외 제외), 전투 시작0.'},{topic:'표식',rule:'별도 명시 없으면 대상당 해당 표식 1개, 기본 2회 대상 행동 유지, 재부여 갱신.'}]};
const P=F.paramsFromV12(J);
check(P.critBase===5&&P.critCap===40&&P.proposal.critCap&&P.hitBase===90&&P.penCap===50&&P.weakCap===20&&P.bonusCap===100&&P.bossMid===.6&&P.bossLegion===.4&&P.bossFinal===.1&&P.immuneActs===1&&P.burnTurns===3&&P.burnPct===5&&P.resMax===2&&P.markActs===2&&!F.missing(P).length,'판정 값은 원본 문장에서 실행 때 읽음 (제안 표시 유지)');
const P0=F.paramsFromV12({rules:[]});check(F.missing(P0).length===Object.keys(P0).length-2&&F.critChance(P0,10)===null&&F.hitChance(P0,0,0)===null&&F.effDef(P0,10,0,0)===null,'문장 없음 → 값 null, 규칙 꺼짐 (기본값을 만들지 않음)');
// 크리·명중
check(F.critChance(P,0)===.05&&F.critChance(P,20)===.25&&F.critChance(P,90)===.4,'크리 확률: 기본+보너스, 상한');
check(F.hitChance(P,0,0)===.9&&F.hitChance(P,20,0)===1&&F.hitChance(P,0,95)===0&&Math.abs(F.hitChance(P,5,25)-.7)<1e-9,'명중: 기본-회피+보너스, 0~100%');
// 방어·관통·약화
check(F.effDef(P,100,10,20)===100*.9*.8&&F.effDef(P,100,90,90)===100*.8*.5,'유효 방어: 약화·관통 각각 상한');
check(F.defDamage(100,0)===100&&F.defDamage(100,100)===50,'방어 계산 후보: 피해×100/(100+방어)');
check(F.atkDebuff(P,[{v:15},{v:10}])===20&&F.atkDebuff(P,[{v:5}])===5,'적 공격 약화 합 상한');
// 상태 이상
{let S=F.blank();let r=F.applyStatus(P,S,{kind:'stun',p:50},'최종 보스',seq([.06]));check(!r.ok&&r.why==='miss'&&Math.abs(r.p-.05)<1e-9,'보스 확률 배율 (최종 50%×0.1=5%)');
 r=F.applyStatus(P,S,{kind:'stun',p:50},'일반',seq([.1]));check(r.ok&&S.ctrl.kind==='stun','일반 몬스터 기절');
 r=F.applyStatus(P,S,{kind:'freeze',p:100},'일반',seq([0]));check(!r.ok&&r.why==='already','행동불가 중복 부여 안 됨');
 let t=F.enemyTurn(P,S);check(t.skip&&!S.ctrl&&S.immune===1,'행동 1회 건너뜀 → 면역 시작');
 r=F.applyStatus(P,S,{kind:'delay',p:100},'일반',seq([0]));check(!r.ok&&r.why==='immune','면역 중 재부여 거부');
 t=F.enemyTurn(P,S);check(!t.skip&&S.immune===0,'면역 1회 행동 뒤 풀림');
 r=F.applyStatus(P,S,{kind:'delay',p:100},'일반',seq([0]));check(r.ok,'면역 끝나면 다시 부여')}
{let S=F.blank();F.applyStatus(P,S,{kind:'burn',base:40},'일반',seq([0]));check(S.dot&&S.dot.v===5&&S.dot.left===3,'화상 수치 미기재 → 원본 기본(합성 3턴 5%)');
 F.applyStatus(P,S,{kind:'burn',pct:20,turns:2,base:40},'일반',seq([0]));check(S.dot.v===20&&S.dot.left===2,'더 센 화상 → 교체');
 F.applyStatus(P,S,{kind:'burn',pct:10,turns:3,base:40},'일반',seq([0]));check(S.dot.v===20&&S.dot.left===3,'약한 화상 → 중첩 없이 기간만 갱신');
 const t=F.enemyTurn(P,S);check(t.dot===8&&S.dot.left===2,'지속 피해는 적 행동 시작에 (최초 피해 기준 %)');
 F.applyStatus(P,S,{kind:'poison',flat:3,turns:1},'일반',seq([0]));const t2=F.enemyTurn(P,S);check(t2.dot===3&&!S.dot,'고정 피해 독, 끝나면 사라짐')}
// 표식
{const field={};F.mark(P,field,'a','hunt',{fieldOne:true});F.mark(P,field,'b','hunt',{fieldOne:true});check(!field.a.marks.hunt&&field.b.marks.hunt.left===2,'전장당 1대상 표식은 옮겨감');
 F.mark(P,field,'b','fire');F.enemyTurn(P,field.b);check(field.b.marks.fire.left===1,'표식은 대상 행동마다 줄어듦');F.enemyTurn(P,field.b);check(!field.b.marks.fire&&!field.b.marks.hunt,'기본 2회 행동 뒤 사라짐');
 F.mark(P,field,'b','ice');check(F.consumeMark(field,'b','ice')&&!F.consumeMark(field,'b','ice'),'표식 소비는 한 번')}
// 자원
{const R={};check(!F.resGain(P,R,'ki',{success:true,hit:false}).ok&&!F.resGain(P,R,'ki',{success:false,hit:true}).ok,'자원: 성공·적중 때만 획득');
 F.resGain(P,R,'ki',{success:true,hit:true});F.resGain(P,R,'ki',{success:true,hit:true});F.resGain(P,R,'ki',{success:true,hit:true});check(R.ki===2,'최대치 (합성 2)');
 check(F.resSpend(R,'ki',{success:true,hit:true,all:true}).used===2&&R.ki===0,'전부 소비');check(!F.resSpend(R,'ki',{success:true,hit:true}).ok,'부족하면 소비 없음 (보너스 없음)');
 F.resGain(P,R,'ki',{success:true,hit:true});check(R.ki===1&&R.flow===undefined,'같은 이름은 공유, 다른 자원은 분리')}
// 받는 피해 순서: 감소 → 보호막 → HP
{const a=F.incoming(100,{takenPct:20,shield:50});check(a.afterReduce===80&&a.shieldUsed===50&&a.hp===30&&a.shieldLeft===0,'피해 감소 뒤 보호막, 남은 피해만 HP');
 const b=F.incoming(100,{takenPct:20,atkDebuffPct:10,shield:500});check(b.afterReduce===72&&b.hp===0&&b.shieldLeft===428,'적 공격 약화·감소 곱, 큰 보호막은 남음');
 const c=F.incoming(0,{shield:10});check(c.hp===0&&c.shieldUsed===0,'피해 0 은 보호막 안 씀');
 const s=F.shieldSpend(40,50,30,50);check(s.spent===20&&s.add===15&&s.left===20,'보호막 소비 추가 피해: 상한(기본 총 피해 %)')}
// 공격 처리 순서
{const r=F.resolveAttack(P,{base:10,bonusPct:[80,80],critPp:0,forceCrit:false,ratio:1,accPp:10,def:0},seq([.5]));check(r.dmg===20&&r.steps[1][1]===100,'보너스 합 상한 (+100%)');
 const m=F.resolveAttack(P,{base:10,forceCrit:false,evadePp:100},seq([.5]));check(!m.hit&&m.dmg===0,'빗나가면 피해 0 (빗나간 몫 소멸)');
 const d=F.resolveAttack(P,{base:100,forceCrit:false,accPp:10,def:100,penPct:100,shield:5},seq([.5]));check(d.dmg===62&&d.shieldUsed=== 5,'방어(관통 상한 50%) → 보호막 순서')}
// 공격 칸 분류 (합성)
const A=(o)=>Object.assign({id:'x',entry:'x',cls:'sword',job:'j',stage:1,cat:'main',name:'n',normal:[2,3],critical:[4,5],hits:[1,1],target:'S',rule:'',effect:'없음'},o);
check(F.toEngineSkill(A({})).ok&&F.toEngineSkill(A({})).skill.id==='v12:x','단일 칸 → 시험 엔진 스킬');
check(F.toEngineSkill(A({target:'A50',rule:'1명 100%; 2명 각50%; 3명 각30%'})).skill.aoe.pct[3]===.3,'광역 배율은 칸 문장에서');
check(F.toEngineSkill(A({target:'D',hits:[3,3]})).skill.aoe.type==='split'&&!F.toEngineSkill(A({target:'D',effect:'2대 2/1타'})).ok,'D: 균등 분할, 대상별 타격 계획은 엔진에 없음');
check(!F.toEngineSkill(A({target:'P20'})).ok&&!F.toEngineSkill(A({target:'C'})).ok,'주 대상·전이 배율은 엔진에 없음');
check(F.toEngineSkill(A({effect:'빙결 30%, 1회 행동'})).skill.status.freeze===.3,'빙결은 확정 엔진 상태로');
check(F.classifyAttack(A({}),{verified:true}).status==='full'&&F.classifyAttack(A({})).status==='unverified','효과 없음: 실제 확인 → 완전 지원, 아니면 미검증');
check(F.classifyAttack(A({effect:'방어 관통 20%'}),{verified:true}).status==='partial','관통 → 후보 판정기만 (일부)');
check(F.classifyAttack(A({effect:'기계 표식 3턴'})).status==='policy'&&F.classifyAttack(A({effect:'광역 배율 제안'})).status==='policy','원본 규칙 없는 체계·제안 → 정책 결정 필요');
check(F.classifyAttack(A({effect:'알 수 없는 효과'})).status==='unsupported','규칙 없는 절 → 미지원');
check(F.classifyAttack(A({target:'P20'}),{verified:true}).status==='partial','대상 배율 미지원 → 일부');
done('6차 후보 판정기·공격 칸 대조');
