/* 두뇌 RPG · 3차 시험: 지역·챕터·몬스터·보스 자료 구조와 검증 엔진 (BP2.LAB_WORLD)
   - 확정 자료: 지금 엔진의 몬스터 6종 (rpg2/data.js, 모험가의 숲 Lv1~5). ENGINE_WORLD 로 만든다.
   - EP1 몬스터 v2 는 초안이라 저장소에 넣지 않는다. 검증 엔진은 그런 자료를 받아 충돌·누락을 보고만 한다 (수치를 고치거나 추가하지 않음). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const D=isNode?require('./data.js'):root.BP2.DATA;
const isObj=x=>x!=null&&typeof x==='object'&&!Array.isArray(x);
const RANKS=Object.freeze(['일반','상급','중간 보스','군단장','최종 보스','보스']);
/* world: {id, status:'confirmed'|'draft', regions:[{id,name,order,lv:[lo,hi]}], chapters:[{id,region,order,monsters:[id]}], monsters:[{id,name,region,rank,lv,hp,atk,def?,exp,boss?}]} */
function ENGINE_WORLD(){const ms=Object.entries(D.MONSTERS).map(([id,m])=>({id,name:m.n,region:'forest',rank:m.boss?'보스':'일반',lv:m.lv,hp:m.hp.slice(),atk:m.atk.slice(),def:null,exp:m.exp,boss:!!m.boss}));
 return {id:'engine',status:'confirmed',regions:[{id:'forest',name:'모험가의 숲',order:1,lv:[1,5]}],chapters:[{id:'basic',region:'forest',order:1,monsters:ms.map(m=>m.id)}],monsters:ms}}
const rng=v=>Array.isArray(v)?v:[v,v];
/* 검증: 구조 오류(err)와 경고(warn)를 따로. 수치 비교(other) 가 있으면 같은 이름 몬스터의 차이를 diff 로 */
function validate(w,other){const err=[],warn=[],diff=[];if(!isObj(w))return {err:['type'],warn,diff};
 const R=new Map(),C=new Map(),Mn=new Map();
 for(const r of w.regions||[]){if(R.has(r.id))err.push('region-dup:'+r.id);R.set(r.id,r);const l=r.lv;if(l&&!(Array.isArray(l)&&l[0]<=l[1]))err.push('region-lv:'+r.id)}
 for(const m of w.monsters||[]){if(Mn.has(m.id))err.push('mon-dup:'+m.id);Mn.set(m.id,m);if(!R.has(m.region))err.push('mon-region:'+m.id);
  if(!RANKS.includes(m.rank))warn.push('rank:'+m.id+':'+m.rank);if(!(Number.isInteger(m.lv)&&m.lv>=1&&m.lv<=50))err.push('mon-lv:'+m.id);
  for(const k of ['hp','atk']){const v=rng(m[k]);if(!(Number.isFinite(v[0])&&v[0]>0&&v[0]<=v[1]))err.push('mon-'+k+':'+m.id)}
  const r=R.get(m.region);if(r&&r.lv&&(m.lv<r.lv[0]-2||m.lv>r.lv[1]+2))warn.push('lv-outside-region:'+m.id)}
 for(const c of w.chapters||[]){if(C.has(c.id))err.push('chapter-dup:'+c.id);C.set(c.id,c);if(!R.has(c.region))err.push('chapter-region:'+c.id);
  for(const id of c.monsters||[])if(!Mn.has(id))err.push('chapter-mon:'+c.id+':'+id)}
 // 지역 순서대로 레벨이 내려가지 않음, 지역마다 보스 1개 이상(경고)
 const rs=[...R.values()].sort((a,b)=>a.order-b.order);for(let i=1;i<rs.length;i++)if(rs[i].lv&&rs[i-1].lv&&rs[i].lv[0]<rs[i-1].lv[0])warn.push('region-order:'+rs[i].id);
 for(const r of rs)if(![...Mn.values()].some(m=>m.region===r.id&&/보스|군단장/.test(m.rank)))warn.push('no-boss:'+r.id);
 if(other)for(const m of other.monsters||[]){const a=[...Mn.values()].find(x=>x.name===m.name);if(!a)continue;
  for(const k of ['hp','atk','exp','lv']){const nz=v=>k==='hp'||k==='atk'?J(rng(v)):J(v);const x=nz(a[k]),y=nz(m[k]);if(x!==y)diff.push({name:m.name,key:k,[w.id]:a[k],[other.id]:m[k]})}
  if(a.def==null&&m.def!=null)diff.push({name:m.name,key:'def',[w.id]:null,[other.id]:m.def})}
 return {err,warn,diff}}
const J=x=>JSON.stringify(x);
/* EP1 v2 같은 외부 초안 JSON → 같은 구조로 (읽기 전용 변환, 수치 그대로) */
function fromEp1Draft(x){if(!isObj(x)||!Array.isArray(x.monsters))return null;const regs=[];const ms=[];
 for(const m of x.monsters){let r=regs.find(r=>r.name===m.region);if(!r){r={id:'r'+(regs.length+1),name:m.region,order:regs.length+1,lv:[m.level,m.level]};regs.push(r)}r.lv=[Math.min(r.lv[0],m.level),Math.max(r.lv[1],m.level)];
  ms.push({id:m.id,name:m.name,region:r.id,rank:m.rank,lv:m.level,hp:m.hp,atk:m.attack,def:m.defense,exp:m.xp,boss:/보스|군단장/.test(m.rank)})}
 return {id:'ep1-draft',status:'draft',regions:regs,chapters:[],monsters:ms}}
const API={RANKS,ENGINE_WORLD,validate,fromEp1Draft};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB_WORLD=API;
})(typeof window!=='undefined'?window:globalThis);
