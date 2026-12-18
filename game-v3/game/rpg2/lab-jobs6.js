/* 두뇌 RPG · 6차 시험: 원본 v12 직업 60노드로 전직·스킬 습득 (BP2.LAB_JOBS6)
   - 노드: 기본 4 + 전직 56 (원본 v12 공격 칸의 직업 이름·단계). 전직 레벨 Lv15·30·45, 기본 직업은 바꾸지 않음 (lab-jobs.canAdvance 그대로 사용).
   - 부모 관계: 원본에 없음 → '추천 트리 후보'(원본 나열 순서로 2개씩: 1차 i → 2차 2i·2i+1, 2차 j → 3차 2j·2j+1). parentBasis 로 후보임을 표시하고 확정 트리로 쓰지 않는다.
     o.tree='open' 이면 부모 검사 없이 같은 계열 바로 윗 단계 아무 노드에서나 (부모 미확정 상태 그대로 시험).
   - 스킬: 그 경로에서 쓸 수 있는 공격 칸을 시험 엔진 스킬('v12:' 접두, lab-fx4.toEngineSkill)로 등록. 엔진 모양이 없는 칸은 습득 목록에 '사용 불가(엔진 미지원)'로만.
   - 원본 자료는 실행 때 받는다 (저장소에 없음). 저장에는 경로(node id)와 습득 스킬 id 만. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const M=(n,g)=>isNode?require('./'+n):root.BP2[g];
const JB=M('lab-jobs.js','LAB_JOBS'),F4=M('lab-fx4.js','LAB_FX4'),GR=M('growth.js','GROWTH');
const STAGE_LV=[1,15,30,45];
const nid=(cls,s,job)=>s===0?cls:`${cls}:${s}:${job}`;
function treeFromV12(C,o){o=o||{};const nodes=[];for(const [cls,J] of Object.entries(C.jobs||{})){nodes.push({id:cls,base:cls,tier:0,parent:null,name:J.stages[0][0]||cls,status:'confirmed',level:1,quest:null,bonus:{},skills:[]});
  for(let s=1;s<=3;s++)J.stages[s].forEach((job,i)=>{const par=s===1?cls:o.tree==='open'?null:nid(cls,s-1,J.stages[s-1][Math.floor(i/2)]);
   nodes.push({id:nid(cls,s,job),base:cls,tier:s,parent:par,name:job,status:'draft',level:STAGE_LV[s],quest:{id:'q:'+nid(cls,s,job),status:'undecided'},bonus:{},skills:[],
    parentBasis:s===1?'기본 직업 바로 아래 (원본 단계)':o.tree==='open'?'미확정 (같은 계열 윗 단계 아무 노드)':'추천 트리 후보 (원본 나열 순서 2개씩, 원본 부모 관계 없음)'})})}
 return nodes}
// 'open' 트리: 부모 미확정 → 바로 윗 단계 아무 노드에서 (lab-jobs 의 not-child 검사를 쓰지 않음)
function canAdvance(d,toId,tree,o){o=o||{};if(o.tree!=='open')return JB.canAdvance(d,toId,tree,o);
 const to=tree.find(n=>n.id===toId);if(!to)return {ok:false,why:'node'};if(to.tier===0)return {ok:false,why:'base-change'};if(to.base!==d.cls)return {ok:false,why:'lineage'};
 const p=d.job&&Array.isArray(d.job.path)?d.job.path:[];if(to.tier!==p.length+1)return {ok:false,why:'not-child'};const lv=GR.levelOf(d);if(lv<to.level)return {ok:false,why:'level',need:to.level,lv};
 if(to.quest&&!(o.questDone&&o.questDone.has&&o.questDone.has(to.quest.id)))return {ok:false,why:'quest',quest:to.quest.id};return {ok:true,to}}
// 경로에서 쓸 수 있는 공격 칸 (기본 1·2세트 + 경로 직업, 레벨 조건)
function attacksFor(C,cls,pathNodes,lv){const J=C.jobs[cls];const jobs=[J.stages[0][0]].concat(pathNodes.map(n=>n.name));return C.attacks.filter(a=>a.cls===cls&&jobs.includes(a.job)&&(a.level||1)<=lv&&(a.stage===0||pathNodes.some(n=>n.tier===a.stage&&n.name===a.job)))}
// 시험 엔진 스킬 등록 (같은 id 는 한 번). 반환: {ok:[id], no:[{entry,why}]}
function register(C,D,attacks){const ok=[],no=[];for(const a of attacks){const t=F4.toEngineSkill(a);if(!t.ok){no.push({entry:a.entry,name:a.name,why:t.why});continue}if(!D.SKILL[t.skill.id]){D.SKILL[t.skill.id]=Object.freeze(t.skill)}ok.push(t.skill.id)}return {ok:[...new Set(ok)],no}}
// 전직 전후 비교
function skillDiff(C,D,d,tree,toId){const path=(d.job&&d.job.path||[]).map(id=>tree.find(n=>n.id===id)).filter(Boolean);const to=tree.find(n=>n.id===toId);const lv=GR.levelOf(d);
 const before=attacksFor(C,d.cls,path,lv),after=to?attacksFor(C,d.cls,path.concat([to]),lv):before;const bIds=new Set(before.map(a=>a.entry));
 const add=after.filter(a=>!bIds.has(a.entry));const reg=register(C,D,add);
 const sp=x=>C.specials.concat(C.passives).filter(s=>s.cls===d.cls&&s.job===x).map(s=>({id:s.id,kind:s.kind,name:s.name,text:s.text}));
 return {before:before.map(a=>a.entry),add:add.map(a=>({entry:a.entry,name:a.name,cat:a.cat,engine:reg.ok.includes('v12:'+a.entry)?'v12:'+a.entry:null})),unusable:reg.no,fx:to?sp(to.name):[]}}
/* 7차: 실제 전직 경로 → 효과 묶음 자동 구성 (시험). 경로 직업의 원본 특수·패시브(lab-fx2 분류)와 초필살기(lab-fx3) 만 — 원본에 없는 효과는 만들지 않는다.
   레벨이 그 단계 레벨 미만인 직업은 넣지 않음. 수명(지속·대기)은 원본 값, 없으면 시험 기본(3·3, 겹침 1) — 시험 기본임을 group.lifeSrc 로 표시 */
function fxGroupsFor(C,d,tree){const F2=M('lab-fx2.js','LAB_FX2'),F3=M('lab-fx3.js','LAB_FX3');const path=(d.job&&Array.isArray(d.job.path)?d.job.path:[]).map(id=>tree.find(n=>n.id===id)).filter(Boolean);const lv=GR.levelOf(d);
 const jobs=path.filter(n=>lv>=n.level).map(n=>n.name);const out=[],skipped=[];
 for(const x of C.specials.concat(C.passives)){if(x.cls!==d.cls||!jobs.includes(x.job))continue;const c=F2.classify(x.text);
  const life=x.kind==='special'?{dur:Number.isInteger(x.dur)?x.dur:3,cd:Number.isInteger(x.cd)?x.cd:3,maxStack:1}:null;
  out.push({id:'v12:'+x.id,kind:x.kind,name:x.name,job:x.job,effects:c.effects,unsupported:c.unsupported,status:c.status,life,lifeSrc:x.kind==='special'?(Number.isInteger(x.dur)?'v12':'test-default'):null})}
 for(const g of F3.superGroups(C,d.cls,jobs))out.push(g);
 for(const x of C.specials.concat(C.passives))if(x.cls===d.cls&&path.some(n=>n.name===x.job)&&!jobs.includes(x.job))skipped.push({id:x.id,why:'level'});
 return {groups:out,jobs,skipped}}
const API={STAGE_LV,nid,treeFromV12,canAdvance,attacksFor,register,skillDiff,fxGroupsFor};
if(isNode)module.exports=API;else{root.BP2=root.BP2||{};root.BP2.LAB_JOBS6=API}
})(typeof window!=='undefined'?window:globalThis);
