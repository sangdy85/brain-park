/* 두뇌 RPG (Phase 28.7-3B) · 장비 생성 엔진 (화면·저장과 분리된 순수 계산, Node·브라우저 공용)
   - 입력이 같으면 결과가 같다 (씨앗 문자열 → 결정적 난수). 같은 정산·복구 = 같은 장비.
   - 생성 때 모든 값을 정해 장비 객체에 넣는다 (마스터가 바뀌어도 그 장비 값은 그대로, mv 기록).
   - 확정 정책만 고정 코드로 둔다:
       P5 직업 80:20 (15칸 정수 선택), P6 방어구 5부위·장신구 2부위 균등, 동일 능력치 최대 2개,
       등급 구성(원본 계수 1 / 0.5 / 0), 등급 등장 레벨(원본 필터), 반지·목걸이 직업 없음.
   - 미확정 정책(U1~U20)은 모두 '정책 객체'로 받는다. 제품 정책 PRODUCT_POLICY 는 미확정 항목이 비어 있어서
     generate 가 {ok:false, why:'pending'} 를 돌려준다 → 제품에서는 장비가 생성되지 않는다.
     TEST_POLICY 는 검사·시뮬레이션 전용 (testOnly:true, 만든 장비에 test:true 표시). 제품 정책으로 쓰지 않는다.
   - 이 파일은 index.html·sw.js 에 싣지 않는다 (장비 기능 연결 전). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const EQM=isNode?require('./equip-data.js'):root.BP2.EQUIP_MASTER;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const LG=isNode?require('./ledger.js'):root.BP2.LEDGER;
const CLASS_ORDER=Object.freeze(['mage','archer','sword','tao']);                       // rpg2/data.js 와 같음
const KIND_SLOTS=Object.freeze({weapon:Object.freeze(['weapon']),armor:Object.freeze(['top','bottom','hat','gloves','shoes']),accessory:Object.freeze(['ring','necklace'])});
const SHARED=Object.freeze({ring:true,necklace:true});                                   // 직업 없음 (모든 직업 공용)
const TIERS=Object.freeze(['primary','secondary','additional']);
const SAME_STAT_MAX=2;                                                                   // 확정: 동일 옵션 최대 2개
const IV=1;                                                                              // 장비 객체 형식 버전

/* ---------- 정책 (미확정 항목) ---------- */
// 값이 null 이면 그 항목이 미확정이다. 하나라도 null 이면 생성하지 않는다.
const POLICY_FIELDS=Object.freeze({
 uncommon:'U1',      // 고급 등급 생성 (true/false)
 round:'U2',         // 계수·배분 뒤 처리: 'keep'(소수 그대로) | 'floor' | 'ceil' | 'round' | 'floorMin1' | 'roundMin1'
 dist:'U3',          // 범위 안 분포: 'uniform' (양끝 포함 정수 균등)
 fixed:'U5',         // 단일값 [v,v]: 'fixed' (그 값 그대로)
 ringSplit:'U6',     // 반지 한 칸 배분: {counts:[1칸 능력치 수 후보...], weights:[...] }
 special:'U7',       // 신화 특수: {p: 확률, list:[{id,text}]} 또는 {p:0}
 gradeWeights:'U9',  // 등급 가중치 {common:n, rare:n, ...} (정수)
 reqLevel:'U4',      // 착용 레벨: 'itemLevel' (아이템 레벨 = 착용 레벨)
 necklace:'U20',     // 목걸이 주요·추가 hp+mp: 'both' | 'pickOne'
 anomalies:'U19'     // 승인 보존 이상값 7건: 'source' (원본 범위 그대로 사용)
});
const PRODUCT_POLICY=Object.freeze(Object.assign({id:'product',testOnly:false},Object.fromEntries(Object.keys(POLICY_FIELDS).map(k=>[k,null]))));
/* 검사·시뮬레이션 전용 (제품 정책 아님). 수치는 원본에 없으므로 '시험용'으로만 정한 것 */
const TEST_POLICY=Object.freeze({id:'test-1',testOnly:true,uncommon:false,round:'keep',dist:'uniform',fixed:'fixed',
 ringSplit:Object.freeze({counts:Object.freeze([1,2,3]),weights:Object.freeze([1,1,1])}),special:Object.freeze({p:0,list:Object.freeze([])}),
 gradeWeights:Object.freeze({common:1,uncommon:1,rare:1,epic:1,legendary:1,mythic:1}),reqLevel:'itemLevel',necklace:'both',anomalies:'source'});
const ROUNDS=['keep','floor','ceil','round','floorMin1','roundMin1'];
function policyErrors(p){const out=[];if(!p||typeof p!=='object')return ['policy'];
 for(const [k,u] of Object.entries(POLICY_FIELDS))if(p[k]==null)out.push(u+':'+k);
 if(p.round!=null&&!ROUNDS.includes(p.round))out.push('U2:round');
 if(p.dist!=null&&p.dist!=='uniform')out.push('U3:dist');
 if(p.fixed!=null&&p.fixed!=='fixed')out.push('U5:fixed');
 if(p.reqLevel!=null&&p.reqLevel!=='itemLevel')out.push('U4:reqLevel');
 if(p.necklace!=null&&!['both','pickOne'].includes(p.necklace))out.push('U20:necklace');
 if(p.anomalies!=null&&p.anomalies!=='source')out.push('U19:anomalies');
 if(p.ringSplit!=null){const s=p.ringSplit;if(!Array.isArray(s.counts)||!s.counts.length||s.counts.some(c=>!Number.isInteger(c)||c<1||c>3)||!Array.isArray(s.weights)||s.weights.length!==s.counts.length||s.weights.some(w=>!Number.isInteger(w)||w<0)||!s.weights.some(w=>w>0))out.push('U6:ringSplit')}
 if(p.special!=null){const s=p.special;if(!(typeof s.p==='number'&&s.p>=0&&s.p<=1)||!Array.isArray(s.list)||(s.p>0&&!s.list.length))out.push('U7:special')}
 if(p.gradeWeights!=null){const w=p.gradeWeights;if(typeof w!=='object'||Object.values(w).some(x=>!Number.isInteger(x)||x<0))out.push('U9:gradeWeights')}
 return out}

/* ---------- 난수 ---------- */
// 씨앗 문자열 → 32비트 정수 → mulberry32. 같은 문자열 = 같은 수열
const seedNum=s=>parseInt(LG.hash64(String(s)).slice(0,8),16)>>>0;
const rngOf=s=>RNG.seeded(seedNum(s)||1);
// 정수 가중치 선택 (소수 확률을 더하지 않음): 전체 합 T 에서 정수 하나 → 구간
function weighted(r,items,weights){const T=weights.reduce((a,b)=>a+b,0);if(!(T>0))return null;let u=Math.floor(r()*T);
 for(let i=0;i<items.length;i++){if(u<weights[i])return items[i];u-=weights[i]}return items[items.length-1]}

/* ---------- 확정 정책 ---------- */
/* P6: 드롭 종류 → 부위 균등 (정수 선택, DROP_KIND_SLOTS 순서 고정) */
function slotOfKind(r,kind){const s=KIND_SLOTS[kind];return s?RNG.pick(r,s):null}
/* P5: 15칸 정수 선택. 0~11 지금 직업(80%), 12·13·14 나머지 세 직업(CLASS_ORDER 에서 지금 직업을 뺀 순서) */
function classOf(r,slot,playerCls){if(SHARED[slot])return null;if(!CLASS_ORDER.includes(playerCls))return undefined;
 const u=Math.floor(r()*15);if(u<12)return playerCls;return CLASS_ORDER.filter(c=>c!==playerCls)[u-12]}
/* 원본 등급 필터 + 고급(U1) */
function gradesFor(mv,lv,pol){const base=EQM.gradesAt(mv,lv);if(!base)return null;const M=EQM.get(mv);
 return M.gradeOrder.filter(g=>base.includes(g)||(g==='uncommon'&&pol.uncommon===true&&M.grades.uncommon.source_item_level_range[0]<=lv&&lv<=M.grades.uncommon.source_item_level_range[1]))}

/* ---------- 값 ---------- */
const rollRange=(r,rg)=>rg.min===rg.max?rg.min:RNG.int(r,rg.min,rg.max);              // U3 uniform, U5 fixed
function finish(x,mode){switch(mode){case 'keep':return Math.round(x*1e6)/1e6;case 'floor':return Math.floor(x);case 'ceil':return Math.ceil(x);
 case 'round':return Math.round(x);case 'floorMin1':return Math.max(1,Math.floor(x));case 'roundMin1':return Math.max(1,Math.round(x))}return NaN}

/* ---------- 생성 ----------
   spec: {mv, slot, lv, grade?, cls?(장비 직업, 공용 부위는 무시), playerCls?(cls 없을 때 80:20), seed(문자열), from?}
   pol : 정책 객체 (PRODUCT_POLICY 는 미확정이라 거부)
   돌려줌: {ok:true, item} | {ok:false, why, pending?} */
function generate(spec,pol){
 pol=pol||PRODUCT_POLICY;const pe=policyErrors(pol);if(pe.length)return {ok:false,why:'pending',pending:pe};
 spec=spec||{};const mv=spec.mv,M=EQM.get(mv);if(!M)return {ok:false,why:'mv'};
 const slot=spec.slot,lv=spec.lv;if(!M.slotOrder.includes(slot))return {ok:false,why:'slot'};if(!Number.isInteger(lv)||lv<1||lv>50)return {ok:false,why:'lv'};
 if(typeof spec.seed!=='string'||!spec.seed)return {ok:false,why:'seed'};
 const rG=rngOf(spec.seed+':grade'),rC=rngOf(spec.seed+':cls'),rV=rngOf(spec.seed+':val'),rS=rngOf(spec.seed+':special');
 const avail=gradesFor(mv,lv,pol);let grade=spec.grade;
 if(grade==null){const w=avail.map(g=>pol.gradeWeights[g]|0);grade=weighted(rG,avail,w);if(!grade)return {ok:false,why:'grade-weights'}}
 if(!avail.includes(grade))return {ok:false,why:'grade',grade,avail};
 const G=EQM.gradeOf(mv,grade);
 let cls=null;if(!SHARED[slot]){cls=spec.cls!=null?spec.cls:classOf(rC,slot,spec.playerCls);if(!CLASS_ORDER.includes(cls))return {ok:false,why:'cls'}}
 const opts=[];const count={};const add=(k,stat,roll,coef,share)=>{const v=finish(roll*coef*share,pol.round);opts.push({k,stat,roll,coef,share,v});count[stat]=(count[stat]||0)+1};
 if(slot==='ring'){const pool=EQM.rowOf(mv,'ring',lv).pool,stats=Object.keys(pool);
  for(const t of TIERS){const coef=G[t];if(!coef)continue;
   const free=stats.filter(s=>(count[s]||0)<SAME_STAT_MAX);
   const ok=pol.ringSplit.counts.map((c,i)=>c<=free.length?pol.ringSplit.weights[i]:0);
   const n=weighted(rV,pol.ringSplit.counts,ok);if(n==null)return {ok:false,why:'ring-split'};
   const chosen=RNG.shuffle(rV,free).slice(0,n).sort((a,b)=>stats.indexOf(a)-stats.indexOf(b));
   for(const s of chosen)add(t,s,rollRange(rV,pool[s]),coef,1/n)}}
 else{const row=EQM.rowOf(mv,slot,lv);
  for(const t of TIERS){const coef=G[t];if(!coef)continue;let stats=Object.keys(row[t]);
   if(slot==='necklace'&&t!=='secondary'&&pol.necklace==='pickOne')stats=[RNG.pick(rV,stats)];
   for(const s of stats)add(t,s,rollRange(rV,row[t][s]),coef,1)}}
 if(Object.values(count).some(n=>n>SAME_STAT_MAX))return {ok:false,why:'same-stat'};
 let special=null;if(G.special==='probabilistic'&&pol.special.p>0&&RNG.chance(rS,pol.special.p)){const s=RNG.pick(rS,pol.special.list);special={id:s.id,text:s.text}}
 const item={iv:IV,uid:spec.uid||uidOf(spec.seed),mv,slot,cls,lv,req:lv,grade,opts,special,pol:pol.id,
  from:spec.from==null?null:spec.from};
 if(pol.testOnly)item.test=true;
 item.sum=sumOf(item);return {ok:true,item}}

/* 장비 ID: 결정적 출처 → 같은 출처 = 같은 uid (설계서 2절 'e:' + 출처 해시). 판매 저널 ID 규칙(ID_RE)을 지킨다 */
const uidOf=seed=>'e:'+LG.hash64('equip|'+seed);
const sumOf=it=>LG.hash64(LG.canonJSON([it.iv,it.uid,it.mv,it.slot,it.cls,it.lv,it.req,it.grade,it.opts,it.special,it.pol,it.test===true]));

/* 드롭 한 번: 종류(기존 판정 결과) → 부위(P6) → 직업(P5) → 등급·옵션.
   씨앗은 `${전투키}:${처치uid}:equip` (설계서 3절, 골드·스킬과 분리). 같은 씨앗 = 같은 장비 */
function fromDrop(o,pol){o=o||{};const seed=o.seed;if(typeof seed!=='string'||!seed)return {ok:false,why:'seed'};
 const slot=slotOfKind(rngOf(seed+':slot'),o.kind);if(!slot)return {ok:false,why:'kind'};
 return generate({mv:o.mv,slot,lv:o.lv,playerCls:o.playerCls,seed,from:o.from==null?null:o.from},pol)}

/* 장비 검사 (불러올 때 개별 손상 판정, P7): 모양 + sum + 마스터 범위 안 */
function checkItem(it){if(!it||typeof it!=='object')return 'shape';
 if(it.iv!==IV)return 'iv';if(typeof it.uid!=='string'||!LG.ID_RE.test(it.uid))return 'uid';
 const M=EQM.get(it.mv);if(!M)return 'mv-unknown';
 if(!M.slotOrder.includes(it.slot)||!Number.isInteger(it.lv)||it.lv<1||it.lv>50||!M.gradeOrder.includes(it.grade))return 'shape';
 if(SHARED[it.slot]?it.cls!==null:!CLASS_ORDER.includes(it.cls))return 'cls';
 if(!Array.isArray(it.opts))return 'shape';if(it.sum!==sumOf(it))return 'sum';
 const G=M.grades[it.grade],row=EQM.rowOf(it.mv,it.slot,it.lv);const cnt={};
 for(const o of it.opts){if(!TIERS.includes(o.k)||G[o.k]!==o.coef||!o.coef)return 'opt';
  const rg=it.slot==='ring'?row.pool[o.stat]:row[o.k]&&row[o.k][o.stat];if(!rg)return 'opt';
  if(!Number.isInteger(o.roll)||o.roll<rg.min||o.roll>rg.max)return 'range';cnt[o.stat]=(cnt[o.stat]||0)+1}
 if(Object.values(cnt).some(n=>n>SAME_STAT_MAX))return 'same-stat';
 if(!it.opts.some(o=>o.k==='primary'))return 'opt';return null}

/* 능력치 합 (장비 하나): 엔진 능력치(atk·def·hp·mp)와 미연결 능력치를 나눠서 */
function statsOf(it){const M=EQM.get(it.mv),out={};for(const o of it.opts)out[o.stat]=(out[o.stat]||0)+o.v;
 const engine={},unconnected={};for(const [k,v] of Object.entries(out))(M.unconnected.includes(k)?unconnected:engine)[k]=v;return {engine,unconnected}}

const API={IV,CLASS_ORDER,KIND_SLOTS,SAME_STAT_MAX,POLICY_FIELDS,PRODUCT_POLICY,TEST_POLICY,ROUNDS,policyErrors,seedNum,rngOf,weighted,
 slotOfKind,classOf,gradesFor,finish,generate,fromDrop,uidOf,sumOf,checkItem,statsOf};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).EQUIP_GEN=API;
})(typeof window!=='undefined'?window:globalThis);
