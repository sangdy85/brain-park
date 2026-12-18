// 3차 시험 모듈: 직업 트리·전직 검증·공통 효과 엔진, 왕국 건설 기반, 지역·몬스터 자료 검증
'use strict';
const {check,done}=require('./_util');
const JB=require('../rpg2/lab-jobs.js'),KD=require('../rpg2/lab-kingdom.js'),W=require('../rpg2/lab-world.js'),ST=require('../rpg2/store.js'),RU=require('../rpg2/rules.js'),GR=require('../rpg2/growth.js');
const J=JSON.stringify;
const ch=(cls,lv)=>{const d=ST.defaults();ST.chooseClass(d,cls,RU.cfg());d.lv=lv;d.exp=GR.totalExpForLevel?GR.totalExpForLevel(lv):0;return d};
// ---- 직업 트리 ----
check(JB.validateTree(JB.TEST_TREE).length===0&&JB.TEST_TREE.length===60,'시험 트리 검사 통과 (기본 4 + 직업당 2·4·8)');
check(JB.TEST_TREE.filter(n=>n.tier>0).every(n=>n.status==='draft'&&/후보/.test(n.name)),'전직 노드는 모두 자리표시 (draft, 실제 이름 아님)');
check(JB.TEST_TREE.filter(n=>n.tier===0).map(n=>n.name).join()==='마법사,궁수,검사,도사','기본 직업 4종 이름 유지');
{const bad=JB.TEST_TREE.map(n=>Object.assign({},n));bad.find(n=>n.id==='mage-t1-A').parent='sword';check(JB.validateTree(bad).some(e=>/lineage/.test(e)),'다른 계열 부모 → 검출');
 const b2=JB.TEST_TREE.map(n=>Object.assign({},n));b2.find(n=>n.id==='mage-t2-A').level=20;check(JB.validateTree(b2).some(e=>/level/.test(e)),'전직 레벨이 15·30·45 아님 → 검출')}
{const d=ch('sword',14);d.job={base:'sword',path:[],bonus:{}};
 check(JB.canAdvance(d,'sword-t1-A',null,{allowDraft:true,questDone:new Set(['q-sword-t1-A'])}).why==='level','Lv14: 1차 전직 불가');
 d.lv=15;d.exp=0;const q=new Set(['q-sword-t1-A','q-sword-t2-A']);
 if(GR.levelOf(d)<15)d.lv=15;
 check(JB.canAdvance(d,'sword-t1-A').why==='draft','자리표시 노드는 시험 허용 없이는 불가 (실제 정책 아님)');
 check(JB.canAdvance(d,'sword-t1-A',null,{allowDraft:true}).why==='quest','퀘스트 미확정: 시험 완료 표시 없으면 불가');
 check(JB.canAdvance(d,'mage-t1-A',null,{allowDraft:true,questDone:q}).why==='lineage','다른 계열 전직 불가');
 check(JB.canAdvance(d,'sword',null,{allowDraft:true}).why==='base-change'&&JB.canAdvance(d,'mage',null,{allowDraft:true}).why==='base-change','기본 직업 변경 불가');
 check(JB.canAdvance(d,'sword-t2-A',null,{allowDraft:true,questDone:q}).why==='not-child','단계 건너뛰기 불가');
 const a=JB.advance(d,'sword-t1-A',null,{allowDraft:true,questDone:q});check(a.ok&&J(a.job.path)===J(['sword-t1-A'])&&d.cls==='sword','1차 전직: 경로에만 쌓이고 기본 직업(cls) 그대로');
 d.job=a.job;check(JB.current(d).id==='sword-t1-A'&&JB.choices(d).map(n=>n.id).join()==='sword-t2-A,sword-t2-B','직업 조회·다음 선택지');
 check(JB.canAdvance(d,'sword-t2-A',null,{allowDraft:true,questDone:q}).why==='level','Lv15: 2차 불가 (Lv30)')}
// ---- 공통 효과 엔진 ----
{const fx=JB.TEST_FX,focus=fx[0];let s=JB.fxState();const u=JB.useFx(s,focus);check(u.ok&&JB.modsOf(u.state,fx,['fx-guard']).atkPct===20&&JB.modsOf(u.state,fx,['fx-guard']).defPct===10,'특수 켜짐 +20%, 패시브 +10% 합산');
 check(JB.useFx(u.state,focus).why==='active','지속 중 다시 사용 불가');s=u.state;for(let i=0;i<3;i++)s=JB.tickFx(s);check(JB.modsOf(s,fx,[]).atkPct===0&&JB.useFx(s,focus).why==='cooldown','3턴 뒤 꺼짐, 대기 중');
 for(let i=0;i<3;i++)s=JB.tickFx(s);check(JB.useFx(s,focus).ok,'대기 3턴 뒤 다시 사용');check(!JB.useFx(s,fx[1]).ok,'패시브는 사용하는 효과가 아님')}
// ---- 왕국 ----
{const d=ch('mage',3);d.gold=1000;d.kingdom=KD.create();
 const h=KD.upgrade(d,'hall','r1');check(h.ok&&d.gold===1000&&KD.levelOf(d.kingdom,'hall')===1,'왕궁 Lv1 (비용 0)');
 const i1=KD.upgrade(d,'inn','r2');check(i1.ok&&d.gold===900&&KD.levelOf(d.kingdom,'inn')===1,'여관 Lv1: 100 골드');
 const dup=KD.upgrade(d,'inn','r2');check(dup.dup&&d.gold===900,'같은 요청 두 번: 한 번만 (다중 탭·두 번 누름)');
 check(KD.upgrade(d,'inn','r3').why==='hall','여관 Lv2 는 왕궁 Lv2 뒤');
 d.gold=50;KD.upgrade(d,'hall','r4');check(KD.levelOf(d.kingdom,'hall')===1&&KD.canUpgrade(d,'hall').why==='gold','골드 부족 거부, 골드 음수 없음');
 check(KD.summary(d).spend===100&&KD.log(d,{id:'sell:x',kind:'sell',amount:20})&&!KD.log(d,{id:'sell:x',kind:'sell',amount:20})&&KD.summary(d).earn===20,'골드 기록 (같은 id 한 번)');
 check(KD.CANDIDATES.every(c=>c.status==='candidate'),'건물 가격·효과는 후보표')}
// ---- 지역·몬스터 ----
{const e=W.ENGINE_WORLD();const v=W.validate(e);check(v.err.length===0&&v.warn.length===0&&e.monsters.length===6,'엔진 확정 몬스터 6종 자료 검사 통과');
 const bad=JSON.parse(J(e));bad.monsters.push(Object.assign({},bad.monsters[0]));bad.chapters[0].monsters.push('nobody');const vb=W.validate(bad);
 check(vb.err.some(x=>/mon-dup/.test(x))&&vb.err.some(x=>/chapter-mon/.test(x)),'중복 몬스터·없는 몬스터 참조 검출');
 const draft={id:'d',monsters:[{name:'슬라임',hp:15,atk:2,exp:1,lv:1,def:1}]};const vd=W.validate(e,draft);
 check(vd.diff.some(x=>x.key==='hp')&&vd.diff.some(x=>x.key==='def')&&!vd.diff.some(x=>x.key==='atk'),'초안과 수치 차이 보고 (공격 2=[2,2] 은 같음)')}
done('시험 모듈');
