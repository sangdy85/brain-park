#!/usr/bin/env node
/* Phase 28.7-3A-2 · 장비 마스터 변환 도구 (원본 JSON → rpg2/equip-data.js)
   사용:  node tools/equip-master.js            결과물 생성 (검사 하나라도 실패하면 쓰지 않고 종료 코드 1)
          node tools/equip-master.js --check    결과물을 쓰지 않고, 저장소의 rpg2/equip-data.js 가 다시 만든 것과 바이트까지 같은지만 확인
   옵션:  --map <tools/equip-map.json>  --out <rpg2/equip-data.js>  --root <저장소 폴더>
   원칙 (docs/rpg2-phase28-7-3a2-source-review.md 6절):
   - 수치는 원본 JSON 에서만 읽는다. 보간·수정·누락·반올림 없음. 고정값은 min=max 로 그대로.
   - 원본 SHA-256 이 대응표(equip-map.json)와 다르면 중단. 원본 JSON 안 중복 키도 중단 (JSON.parse 는 중복 키를 조용히 덮어써서 직접 검사).
   - 레벨이 오를 때 값이 줄어드는 곳은 대응표 accepted_anomalies(사용자 승인)에 경고 id·값까지 같게 적힌 것만 통과. 감소 경고를 한꺼번에 무시하지 않는다.
   - 검사가 하나라도 실패하면 결과물을 쓰지 않는다 (기존 정상 결과물을 덮어쓰지 않음). --check 는 아무 파일도 쓰지 않는다.
   - 대응표의 mv 목록에 있는 마스터를 모두 다시 만든다. 이미 결과물에 있던 mv 가 대응표에서 빠지면 실패 (이전 마스터 삭제 금지).
   - 출력은 키 정렬·고정 줄바꿈·시간 정보 없음 → 같은 입력이면 같은 바이트. */
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');

let MAP_VERSION=1;const LEVELS=50,TIERS=['primary','secondary','additional'];
const SLOT_ORDER=['weapon','top','bottom','hat','gloves','shoes','ring','necklace'];   // rpg2/data.js EQUIP_SLOTS 순서
const SLOT_KEYS=new Set(['name_ko','option_stats','levels','special_examples','extension_note','pool_by_level','pool_stats','rules']);
const GRADE_KEYS=new Set(['name_ko','source_item_level_range','sources','primary','secondary','additional','special','special_probability','generation_enabled','status']);
const TOP_KEYS=new Set(['schema_version','status','source','game','range_encoding','generation_rules','grades','slots','unresolved','item_catalog','item_catalog_note']);

/* ---------- 엄격한 JSON 중복 키 검사 (값은 JSON.parse 로 읽고, 여기서는 구조만 훑는다) ---------- */
function duplicateKeys(text){
 const dups=[];let i=0;const n=text.length;
 const ws=()=>{while(i<n&&' \t\r\n'.includes(text[i]))i++};
 const str=()=>{const s=i;i++;while(i<n&&text[i]!=='"'){if(text[i]==='\\')i++;i++}i++;return JSON.parse(text.slice(s,i))};
 function val(p){ws();const c=text[i];
  if(c==='{'){i++;const seen=new Set();ws();if(text[i]==='}'){i++;return}
   for(;;){ws();const k=str();if(seen.has(k))dups.push(p+'/'+k);seen.add(k);ws();i++;val(p+'/'+k);ws();if(text[i]===','){i++;continue}i++;return}}
  if(c==='['){i++;ws();if(text[i]===']'){i++;return}let k=0;for(;;){val(p+'['+(k++)+']');ws();if(text[i]===','){i++;continue}i++;return}}
  if(c==='"'){str();return}
  while(i<n&&!',]} \t\r\n'.includes(text[i]))i++}
 val('');return dups}

/* ---------- 결정적 직렬화: 객체 키 정렬, 배열 순서 유지 ---------- */
function canon(v,ind){ind=ind||'';const nx=ind+' ';
 if(v===null||typeof v!=='object')return JSON.stringify(v);
 if(Array.isArray(v)){if(!v.length)return '[]';
  if(v.every(x=>x===null||typeof x!=='object'))return '['+v.map(x=>JSON.stringify(x)).join(',')+']';
  return '[\n'+v.map(x=>nx+canon(x,nx)).join(',\n')+'\n'+ind+']'}
 const ks=Object.keys(v).sort();if(!ks.length)return '{}';
 if(ks.every(k=>v[k]===null||typeof v[k]!=='object'))return '{'+ks.map(k=>JSON.stringify(k)+':'+JSON.stringify(v[k])).join(',')+'}';
 return '{\n'+ks.map(k=>nx+JSON.stringify(k)+':'+canon(v[k],nx)).join(',\n')+'\n'+ind+'}'}

const isRange=r=>Array.isArray(r)&&r.length===2&&r.every(x=>Number.isInteger(x))&&r[0]>=1&&r[0]<=r[1];
const levelKeys=o=>o&&typeof o==='object'&&!Array.isArray(o)?Object.keys(o):null;
const sameKeys=(a,b)=>a.length===b.length&&[...a].sort().join('|')===[...b].sort().join('|');

/* ---------- 마스터 1개 변환 ---------- */
function buildMaster(ent,raw){
 const E=[],W=[];const err=m=>E.push(m);
 const sha=crypto.createHash('sha256').update(raw).digest('hex');
 if(sha!==ent.sha256){err(`hash: 원본 SHA-256 ${sha} ≠ 대응표 ${ent.sha256}`);return {errors:E}}
 const text=raw.toString('utf8');
 const dups=duplicateKeys(text);if(dups.length){err('json: 중복 키 '+dups.join(', '));return {errors:E}}
 let S;try{S=JSON.parse(text)}catch(e){err('json: '+e.message);return {errors:E}}
 if(S.schema_version!==ent.schema_version)err(`version: schema_version ${S.schema_version} ≠ ${ent.schema_version}`);
 for(const k of Object.keys(S))if(!TOP_KEYS.has(k))err('top: 모르는 키 '+k);
 for(const k of ['schema_version','grades','slots','generation_rules','range_encoding','unresolved'])if(!(k in S))err('top: 없음 '+k);
 if(E.length)return {errors:E};
 const statMap=ent.stats;const statOf=k=>{if(!(k in statMap)){err('stat: 대응표에 없는 능력치 '+k);return k}return statMap[k]||k};
 const used=new Set();

 // 부위
 const srcSlots=Object.keys(S.slots),mapSlots=Object.keys(ent.slots);
 if(!sameKeys(srcSlots,mapSlots))err(`slots: 원본 [${srcSlots}] ≠ 대응표 [${mapSlots}]`);
 if(!sameKeys(mapSlots,SLOT_ORDER)||mapSlots.some(k=>ent.slots[k]!==k))err('slots: 대응표가 엔진 8부위와 1:1 이 아님');
 // 등급
 const srcGrades=Object.keys(S.grades);
 if(srcGrades.join('|')!==ent.grades.join('|'))err(`grades: 원본 순서 [${srcGrades}] ≠ 대응표 [${ent.grades}]`);
 const grades={};
 for(const g of srcGrades){const G=S.grades[g];
  for(const k of Object.keys(G))if(!GRADE_KEYS.has(k))err(`grade ${g}: 모르는 키 ${k}`);
  const lr=G.source_item_level_range;if(!isRange(lr)||lr[1]>LEVELS)err(`grade ${g}: 레벨 범위 ${JSON.stringify(lr)}`);
  for(const t of TIERS)if(typeof G[t]!=='number'||!(G[t]>=0&&G[t]<=1))err(`grade ${g}: ${t} 계수 ${G[t]}`);
  if(typeof G.generation_enabled!=='boolean')err(`grade ${g}: generation_enabled`);
  grades[g]=Object.assign({},G)}                                    // 원본 필드 그대로 (계수 0.5 그대로)
 const active=S.generation_rules&&S.generation_rules.active_grade_ids;
 const enabled=srcGrades.filter(g=>S.grades[g].generation_enabled);
 if(!Array.isArray(active)||active.join('|')!==enabled.join('|'))err(`grades: active_grade_ids [${active}] ≠ generation_enabled [${enabled}]`);

 // 행
 const rows={},slots={},flat=[];   // flat: [부위, 칸, 원본 능력치, lv, [min,max]] (값 감소 검사용)
 for(const slot of SLOT_ORDER){const s=S.slots[slot];if(!s){continue}
  for(const k of Object.keys(s))if(!SLOT_KEYS.has(k))err(`slot ${slot}: 모르는 키 ${k}`);
  const os=s.option_stats||{};const mixed=TIERS.every(t=>os[t]==='mixed_pool');
  const info={name_ko:s.name_ko,mode:mixed?'mixed_pool':'fixed',special_examples:s.special_examples||[]};
  if(s.extension_note)info.extension_note=s.extension_note;
  const lvObj=mixed?s.pool_by_level:s.levels;const lk=levelKeys(lvObj);
  const want=Array.from({length:LEVELS},(_,i)=>String(i+1));
  if(!lk||lk.length!==LEVELS||!want.every(k=>lk.includes(k)))err(`slot ${slot}: 레벨 키가 1~${LEVELS} 와 다름 (${lk?lk.length:0}개)`);
  const arr=[null];
  if(mixed){
   if(s.levels)err(`slot ${slot}: mixed_pool 인데 levels 도 있음`);
   const ps=s.pool_stats;if(!Array.isArray(ps)||!ps.length||new Set(ps).size!==ps.length)err(`slot ${slot}: pool_stats`);
   const R=s.rules||{};if(R.same_stat_in_all_three_options!==false)err(`slot ${slot}: 같은 능력치 세 칸 허용 (동일 옵션 최대 2개 위반)`);
   info.pool_stats=(ps||[]).map(k=>{used.add(k);return statOf(k)});info.rules=R;
   info.options={primary:'mixed_pool',secondary:'mixed_pool',additional:'mixed_pool'};
   for(let L=1;L<=LEVELS;L++){const row=lvObj&&lvObj[String(L)];const o={};
    if(!row||!sameKeys(Object.keys(row),ps||[])){err(`slot ${slot} Lv${L}: 후보 능력치가 pool_stats 와 다름`);arr.push(null);continue}
    for(const k of ps){const r=row[k];if(!isRange(r))err(`slot ${slot} Lv${L} ${k}: 범위 ${JSON.stringify(r)}`);
     o[statOf(k)]={min:r[0],max:r[1]};flat.push([slot,'pool',k,L,r])}
    arr.push({pool:o})}
  }else{
   if(s.pool_by_level||s.pool_stats||s.rules)err(`slot ${slot}: fixed 인데 반지 전용 키 있음`);
   info.options={};
   for(const t of TIERS){const v=os[t];const ks=typeof v==='string'?[v]:Array.isArray(v)?v:null;
    if(!ks||!ks.length||new Set(ks).size!==ks.length)err(`slot ${slot}: option_stats.${t}`);
    info.options[t]=(ks||[]).map(k=>{used.add(k);return statOf(k)})}
   for(let L=1;L<=LEVELS;L++){const row=lvObj&&lvObj[String(L)];const o={};
    if(!row||!sameKeys(Object.keys(row),TIERS)){err(`slot ${slot} Lv${L}: 칸이 primary·secondary·additional 이 아님`);arr.push(null);continue}
    for(const t of TIERS){const v=os[t],cell=row[t];o[t]={};
     if(typeof v==='string'){if(!isRange(cell))err(`slot ${slot} Lv${L} ${t}: 범위 ${JSON.stringify(cell)}`);
      o[t][statOf(v)]={min:cell&&cell[0],max:cell&&cell[1]};flat.push([slot,t,v,L,cell])}
     else{if(!cell||typeof cell!=='object'||Array.isArray(cell)||!sameKeys(Object.keys(cell),v||[])){err(`slot ${slot} Lv${L} ${t}: 복합 능력치 키가 option_stats 와 다름`);continue}
      for(const k of v){const r=cell[k];if(!isRange(r))err(`slot ${slot} Lv${L} ${t}.${k}: 범위 ${JSON.stringify(r)}`);
       o[t][statOf(k)]={min:r&&r[0],max:r&&r[1]};flat.push([slot,t,k,L,r])}}}
    arr.push(o)}}
  rows[slot]=arr;slots[slot]=info}
 // 9종 모두 쓰였고, 대응표에 남는 능력치 없음
 const mapStats=Object.keys(statMap);for(const k of mapStats)if(!used.has(k))err('stat: 대응표에만 있고 원본에 없는 능력치 '+k);
 // 대응 결과 이름이 겹치지 않음
 const outNames=mapStats.map(k=>statMap[k]||k);if(new Set(outNames).size!==outNames.length)err('stat: 대응 결과 이름 중복');

 // 값 감소 (V5)
 const pres=new Map((ent.accepted_anomalies||[]).map(a=>[a.id,a]));const seen=new Set();
 const key=(a)=>a[0]+':'+a[1]+':'+a[2];const prev=new Map();
 for(const c of flat){const k=key(c),p=prev.get(k);
  if(p&&p[3]===c[3]-1&&isRange(p[4])&&isRange(c[4])&&(c[4][0]<p[4][0]||c[4][1]<p[4][1])){
   const id=`v5:${k}:${p[3]}-${c[3]}`;const a=pres.get(id);
   if(!a||JSON.stringify(a.prev)!==JSON.stringify(p[4])||JSON.stringify(a.cur)!==JSON.stringify(c[4]))err(`v5: 승인되지 않은 값 감소 ${id} ${JSON.stringify(p[4])}→${JSON.stringify(c[4])}`);
   else{seen.add(id);W.push({id,prev:p[4],cur:c[4],pending:a.pending})}}
  prev.set(k,c)}
 for(const id of pres.keys())if(!seen.has(id))err(`v5: 대응표의 승인된 이상값 ${id} 가 원본에 없음 (대응표가 낡음)`);

 if(E.length)return {errors:E};
 const unconnected=mapStats.filter(k=>statMap[k]==null).sort();
 const ringPool=rows.ring;delete rows.ring;const ringRules=slots.ring.rules;delete slots.ring.rules;
 const M={mv:ent.mv,source:ent.name,sourceVersion:S.schema_version,sourceHash:sha,mapVersion:MAP_VERSION,
  slotOrder:SLOT_ORDER.slice(),gradeOrder:srcGrades,
  stats:Object.fromEntries(mapStats.map(k=>[k,statMap[k]||k])),unconnected,
  slots,grades,rows,ringPool,
  rules:{generation:S.generation_rules,rangeEncoding:S.range_encoding,ring:ringRules},
  notes:{file:ent.file,sourceStatus:S.status,sourceText:S.source,game:S.game,
   catalog:{items:S.item_catalog==null?null:S.item_catalog,note:S.item_catalog_note==null?null:S.item_catalog_note},
   sourceUnresolved:S.unresolved,
   acceptedAnomalies:W.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)},
  pending:ent.pending};
 return {errors:[],master:M}}

/* ---------- 결과물 텍스트 ---------- */
function render(masters){
 const body=canon(Object.fromEntries(masters.map(m=>[String(m.mv),m])));
 return `/* 두뇌 RPG · 장비 마스터 (읽기 전용 자료)
   자동 생성: node tools/equip-master.js — 직접 고치지 않는다. 원본 JSON 과 tools/equip-map.json 에서만 만든다.
   검사: node tools/equip-master.js --check (원본에서 다시 만든 것과 바이트 비교), tests/rpg2-equip-master.test.js
   이 파일은 자료만 담는다: 장비 생성·드롭·판매·착용 연결 없음. index.html·sw.js 에 싣지 않는다.
   mv(마스터 버전)별로 쌓고 지우지 않는다. 조회 함수는 범위 밖이면 null (값을 지어내지 않음). */
(function(root){
'use strict';
const MASTERS=${body};
function deepFreeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const k of Object.keys(o))deepFreeze(o[k])}return o}
deepFreeze(MASTERS);
const MVS=Object.freeze(Object.keys(MASTERS).map(Number).sort((a,b)=>a-b));
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const lvOk=L=>Number.isInteger(L)&&L>=1&&L<=50;
function get(mv){return Number.isInteger(mv)&&own(MASTERS,String(mv))?MASTERS[String(mv)]:null}
/* 부위·레벨 한 행. 반지는 고정 칸이 없어 그 레벨의 혼합 후보 {pool:{능력치:{min,max}}} 를 돌려준다 (ringPool) */
function rowOf(mv,slot,L){const m=get(mv);if(!m||typeof slot!=='string'||!lvOk(L))return null;if(slot==='ring')return m.ringPool[L];if(!own(m.rows,slot))return null;return m.rows[slot][L]}
function slotOf(mv,slot){const m=get(mv);if(!m||typeof slot!=='string'||!own(m.slots,slot))return null;return m.slots[slot]}
function gradeOf(mv,g){const m=get(mv);if(!m||typeof g!=='string'||!own(m.grades,g))return null;return m.grades[g]}
/* 아이템 레벨 L 에서 생성이 켜진 등급 (원본 generation_rules.grade_level_filter) */
function gradesAt(mv,L){const m=get(mv);if(!m||!lvOk(L))return null;
 return Object.freeze(m.gradeOrder.filter(g=>{const G=m.grades[g];return G.generation_enabled&&G.source_item_level_range[0]<=L&&L<=G.source_item_level_range[1]}))}
/* BP2.EQUIP_MASTER[mv] = 그 버전 마스터 (읽기 전용), 나머지는 조회 함수 */
const API=Object.freeze(Object.assign({},MASTERS,{MVS,LATEST:MVS[MVS.length-1],get,rowOf,slotOf,gradeOf,gradesAt}));
if(typeof module!=='undefined'&&module.exports)module.exports=API;else (root.BP2=root.BP2||{}).EQUIP_MASTER=API;
})(typeof window!=='undefined'?window:globalThis);
`}

/* ---------- 전체 ---------- */
function build(o){o=o||{};const root=o.root||path.join(__dirname,'..');
 const mapPath=o.map||path.join(root,'tools/equip-map.json');const readFile=o.readFile||(f=>fs.readFileSync(path.join(root,f)));
 const E=[];let map;try{map=JSON.parse(fs.readFileSync(mapPath,'utf8'))}catch(e){return {errors:['map: '+e.message]}}
 if(map.map_version!==1)E.push('map: map_version');MAP_VERSION=map.map_version;
 const ents=map.masters||[];const mvs=ents.map(e=>e.mv);
 if(!ents.length)E.push('map: masters 비어 있음');
 if(mvs.some(v=>!Number.isInteger(v)||v<1)||new Set(mvs).size!==mvs.length)E.push('map: mv 는 1 이상 정수, 중복 없음');
 if(mvs.some((v,i)=>i&&v<=mvs[i-1]))E.push('map: mv 오름차순');
 if(o.existing){for(const v of o.existing)if(!mvs.includes(v))E.push(`map: 이미 있던 마스터 mv:${v} 가 대응표에서 빠짐 (삭제 금지)`)}
 const masters=[];
 for(const ent of ents){let raw;try{raw=readFile(ent.file)}catch(e){E.push(`source mv:${ent.mv}: 원본 파일 없음 ${ent.file}`);continue}
  const r=buildMaster(ent,raw);r.errors.forEach(m=>E.push(`mv:${ent.mv} ${m}`));if(r.master)masters.push(r.master)}
 if(E.length)return {errors:E};
 return {errors:[],masters,text:render(masters)}}

function existingMvs(out){if(!fs.existsSync(out))return [];
 const t=fs.readFileSync(out,'utf8');const m=t.match(/^const MASTERS=(\{[\s\S]*?\n\});$/m);if(!m)return null;
 try{return Object.keys(JSON.parse(m[1])).map(Number)}catch(e){return null}}

if(require.main===module){
 const a=process.argv.slice(2);const opt=k=>{const i=a.indexOf(k);return i>=0?a[i+1]:null};
 const root=opt('--root')||path.join(__dirname,'..');const out=opt('--out')||path.join(root,'rpg2/equip-data.js');
 const ex=existingMvs(out);if(ex===null){console.error('equip-master: 기존 결과물을 읽을 수 없음 '+out);process.exit(1)}
 const r=build({root,map:opt('--map')||undefined,existing:ex});
 if(r.errors.length){console.error('equip-master: 실패 '+r.errors.length+'건');r.errors.forEach(m=>console.error('  - '+m));process.exit(1)}
 const summary=r.masters.map(m=>`mv:${m.mv} ${m.source} ${m.sourceVersion} sha256=${m.sourceHash} rows=${Object.values(m.rows).reduce((n,x)=>n+x.length-1,0)+m.ringPool.length-1} acceptedAnomalies=${m.notes.acceptedAnomalies.length} pending=${m.pending.length}`).join('\n');
 if(a.includes('--check')){const cur=fs.existsSync(out)?fs.readFileSync(out,'utf8'):null;
  if(cur!==r.text){console.error('equip-master --check: '+path.relative(root,out)+' 가 원본에서 다시 만든 것과 다름');process.exit(1)}
  console.log('equip-master --check: 일치\n'+summary)}
 else{fs.writeFileSync(out,r.text);console.log('equip-master: 생성 '+path.relative(root,out)+'\n'+summary)}}

module.exports={build,buildMaster,render,canon,duplicateKeys,existingMvs,SLOT_ORDER};
