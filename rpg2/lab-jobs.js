/* 두뇌 RPG · 3차 시험: 직업 트리·전직 조건 검증·특수/패시브/초필살기 공통 효과 엔진 (BP2.LAB_JOBS)
   확정 (사용자): 기본 직업 4종(마법사·궁수·검사·도사), 처음 선택 뒤 변경 불가, Lv15·30·45 전직, 같은 기본 직업 계열 안에서만.
   미확정: 전직 이름·분기(부모 관계)·퀘스트·능력치 보너스·전용 스킬 → 아래 TEST_TREE 는 '자리표시' 시험 자료다.
     이름은 '검사 1차 후보 A' 처럼 실제 이름이 아님을 드러내고, 모든 전직 노드는 status:'draft'. 실제 정책으로 쓰지 않는다.
   기존 직업 정보 보존: d.cls(기본 직업)는 바꾸지 않고, 전직 경로는 d.job.path 에만 쌓는다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const GR=isNode?require('./growth.js'):root.BP2.GROWTH;
const D=isNode?require('./data.js'):root.BP2.DATA;
const BASES=Object.freeze(['mage','archer','sword','tao']);
const isObj=x=>x!=null&&typeof x==='object'&&!Array.isArray(x);

/* ---------- 직업 트리 자료 구조 ----------
   node: {id, base, tier(0~3), parent(id|null), name, status:'confirmed'|'draft', level(전직 레벨), quest(null|{id,status}), bonus:{hp,mp,atk,def}, skills:[스킬·효과 id]} */
function buildTestTree(){const nodes=[];const ABC=['A','B','C','D','E','F','G','H'];
 for(const b of BASES){const bn=D.CLASSES[b].n;nodes.push({id:b,base:b,tier:0,parent:null,name:bn,status:'confirmed',level:1,quest:null,bonus:{},skills:[]});
  let prev=[b];for(let t=1;t<=3;t++){const cur=[];prev.forEach((p,pi)=>{for(let k=0;k<2;k++){const idx=pi*2+k;const id=`${b}-t${t}-${ABC[idx]}`;
     nodes.push({id,base:b,tier:t,parent:p,name:`${bn} ${t}차 후보 ${ABC[idx]}`,status:'draft',level:GR.JOB_LEVELS[t-1],quest:{id:'q-'+id,status:'undecided'},bonus:{},skills:[]});cur.push(id)}});prev=cur}}
 return Object.freeze(nodes.map(n=>Object.freeze(n)))}
const TEST_TREE=buildTestTree();

/* 트리 검사: id 유일, 부모 존재·같은 기본 직업·바로 윗 단계, 단계 레벨 = 15·30·45, 순환 없음, 기본 직업 4종 */
function validateTree(nodes){const err=[];if(!Array.isArray(nodes))return ['type'];const by=new Map();
 for(const n of nodes){if(!isObj(n)||typeof n.id!=='string'){err.push('node');continue}if(by.has(n.id))err.push('dup:'+n.id);by.set(n.id,n)}
 for(const b of BASES){const n=by.get(b);if(!n||n.tier!==0||n.parent!==null)err.push('base:'+b)}
 for(const n of nodes){if(!isObj(n))continue;if(!BASES.includes(n.base))err.push('base-of:'+n.id);
  if(n.tier===0){if(!BASES.includes(n.id))err.push('tier0:'+n.id);continue}
  if(!Number.isInteger(n.tier)||n.tier<1||n.tier>3)err.push('tier:'+n.id);
  const p=by.get(n.parent);if(!p)err.push('parent:'+n.id);else{if(p.base!==n.base)err.push('lineage:'+n.id);if(p.tier!==n.tier-1)err.push('step:'+n.id)}
  if(n.level!==GR.JOB_LEVELS[n.tier-1])err.push('level:'+n.id);
  if(!['confirmed','draft'].includes(n.status))err.push('status:'+n.id);
  let x=n,seen=new Set();while(x&&x.parent){if(seen.has(x.id)){err.push('cycle:'+n.id);break}seen.add(x.id);x=by.get(x.parent)}}
 return err}
const nodeOf=(tree,id)=>tree.find(n=>n.id===id)||null;
/* 직업 조회: 지금 직업 노드 (전직 경로 마지막, 없으면 기본 직업) */
function current(d,tree){tree=tree||TEST_TREE;if(!d||!d.cls)return null;const p=d.job&&Array.isArray(d.job.path)?d.job.path:[];return nodeOf(tree,p.length?p[p.length-1]:d.cls)}
function choices(d,tree){tree=tree||TEST_TREE;const c=current(d,tree);if(!c)return [];return tree.filter(n=>n.parent===c.id)}
/* 전직 조건 검증. o.allowDraft: 시험 화면에서 자리표시 노드 허용, o.questDone: 시험용 퀘스트 완료 표시 집합 */
function canAdvance(d,toId,tree,o){tree=tree||TEST_TREE;o=o||{};if(!d||!d.cls)return {ok:false,why:'no-char'};
 const to=nodeOf(tree,toId);if(!to)return {ok:false,why:'node'};if(to.tier===0)return {ok:false,why:'base-change'};   // 기본 직업 변경 불가
 if(to.base!==d.cls)return {ok:false,why:'lineage'};
 const cur=current(d,tree);if(!cur||to.parent!==cur.id)return {ok:false,why:'not-child'};
 const L=GR.levelOf(d);if(L<to.level)return {ok:false,why:'level',need:to.level,lv:L};
 if(to.status!=='confirmed'&&o.allowDraft!==true)return {ok:false,why:'draft'};
 if(to.quest&&!(o.questDone&&o.questDone.has&&o.questDone.has(to.quest.id)))return {ok:false,why:'quest',quest:to.quest.id};
 return {ok:true,to}}
/* 전직 (순수): 새 job 만 돌려준다. d.cls 는 그대로 */
function advance(d,toId,tree,o){const r=canAdvance(d,toId,tree,o);if(!r.ok)return r;const prev=d.job&&Array.isArray(d.job.path)?d.job.path:[];
 const path=prev.concat(toId);const bonus={};for(const id of path){const n=nodeOf(tree||TEST_TREE,id);for(const [k,v] of Object.entries(n.bonus||{}))bonus[k]=(bonus[k]|0)+(v|0)}
 return {ok:true,job:{base:d.cls,path,bonus,at:Date.now()}}}

/* ---------- 특수·패시브·초필살기 공통 효과 엔진 ----------
   def: {id, kind:'special'|'passive'|'super', effect:{atkPct?, defPct?, dmgPct?}, dur(턴), cd(턴), cost?:{gauge:100}}
   상태: {on:[{id,left}], cd:{id:남은 턴}} — 순수 함수, 새 상태를 돌려준다 */
const TEST_FX=Object.freeze([
 Object.freeze({id:'fx-focus',kind:'special',name:'검의 집중 (시험 자료)',effect:Object.freeze({atkPct:20}),dur:3,cd:3,src:'스킬 자료 v12 초안 예시'}),
 Object.freeze({id:'fx-guard',kind:'passive',name:'단단한 몸 (시험 자료)',effect:Object.freeze({defPct:10})}),
 Object.freeze({id:'fx-super',kind:'super',name:'초필살기 (시험 자료)',effect:Object.freeze({dmgPct:100}),dur:0,cd:0,cost:Object.freeze({gauge:100})})]);
function fxState(){return {on:[],cd:{}}}
function canFx(st,def){if(!def||def.kind==='passive')return {ok:false,why:'kind'};if(st.on.some(x=>x.id===def.id))return {ok:false,why:'active'};if((st.cd[def.id]|0)>0)return {ok:false,why:'cooldown',left:st.cd[def.id]};return {ok:true}}
function useFx(st,def){const c=canFx(st,def);if(!c.ok)return c;const n={on:st.on.slice(),cd:Object.assign({},st.cd)};if(def.dur>0)n.on.push({id:def.id,left:def.dur});if(def.cd>0)n.cd[def.id]=def.cd+(def.dur>0?def.dur:0);return {ok:true,state:n}}
/* 한 턴 지남: 지속 −1, 대기 −1 */
function tickFx(st){const on=st.on.map(x=>({id:x.id,left:x.left-1})).filter(x=>x.left>0);const cd={};for(const [k,v] of Object.entries(st.cd))if(v>1)cd[k]=v-1;return {on,cd}}
/* 지금 적용되는 보정 합: 켜진 특수 + 패시브 */
function modsOf(st,defs,passives){const m={atkPct:0,defPct:0,dmgPct:0};const by=new Map(defs.map(x=>[x.id,x]));
 for(const x of st.on){const d=by.get(x.id);if(d)for(const k of Object.keys(m))m[k]+=d.effect[k]|0}
 for(const id of passives||[]){const d=by.get(id);if(d&&d.kind==='passive')for(const k of Object.keys(m))m[k]+=d.effect[k]|0}return m}

/* 4차: 전직 단계별 특수·패시브 (시험 자리표시 — v12 초안의 모양만: 1·2차 특수 = MP·행동·미니게임 없음, 지속/대기 턴, 3차 = 상시 패시브).
   실제 전직별 효과·수치는 미확정. 전투 시작 때 전직 경로로 정해 전투 기록에 고정한다 */
const JOB_FX=Object.freeze({1:Object.freeze({id:'fx-sp1',kind:'special',name:'1차 특수 (시험 자리표시)',effect:Object.freeze({atkPct:20}),dur:3,cd:3}),
 2:Object.freeze({id:'fx-sp2',kind:'special',name:'2차 특수 (시험 자리표시)',effect:Object.freeze({dmgPct:15}),dur:3,cd:4}),
 3:Object.freeze({id:'fx-pas3',kind:'passive',name:'3차 패시브 (시험 자리표시)',effect:Object.freeze({dmgPct:10})})});
function fxOf(job,tree){const defs=[],passives=[];for(const id of (job&&Array.isArray(job.path)?job.path:[])){const n=nodeOf(tree||TEST_TREE,id);const f=n&&JOB_FX[n.tier];if(!f||defs.some(x=>x.id===f.id))continue;defs.push(f);if(f.kind==='passive')passives.push(f.id)}return {defs,passives}}
const API={JOB_FX,fxOf,BASES,TEST_TREE,buildTestTree,validateTree,nodeOf,current,choices,canAdvance,advance,TEST_FX,fxState,canFx,useFx,tickFx,modsOf};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB_JOBS=API;
})(typeof window!=='undefined'?window:globalThis);
