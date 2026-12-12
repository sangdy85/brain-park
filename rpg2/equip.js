/* 두뇌 RPG (Phase 28.7-3C) · 장비 착용·능력치 합산·전투 스냅숏 (순수 계산, 저장·화면 미연결)
   확정 정책만 쓴다:
   - P1 착용·해제 뒤 현재 HP·MP = min(현재, 새 최대). 최대가 올라도 현재 값은 올리지 않음 (무료 회복 없음). 마나 꺼짐(null)이면 null 그대로
   - P3 무기 해제 = 직업별 견습 무기(공격력 +1) 복귀. 무기 칸이 비는 상태 없음
   - 설계서 7절: 전투 중(전투 키가 있는 동안) 착용·해제 거부, 레벨 ≥ 요구 레벨, 직업 일치(장신구 제외), 손상·모르는 버전 거부, 자동 착용 없음
   - 설계서 2절: 착용 칸 eq[slot] = 장비 uid (가방 안 장비를 가리킴, 복사 없음). 견습 무기는 예전 객체 그대로
   - 설계서 10~12절: 최종 HP·MP = 기본 + 장비 hp·mp, 무기 공격력 = 무기 장비의 atk, 방어력 = 장착 장비 def 합 (다수 몬스터 perMonster·최소 피해 없음은 defense.js 그대로)
   미확정이라 합산에 넣지 않고 따로 돌려주는 것 (pending): 장갑 공격력(U14), % 능력치 5종(U13: 치명 피해·명중·회피·상태이상 저항·반지 크리)
   전투 시작 때 snapshot() 값을 전투 기록에 넣어 전투가 끝날 때까지 쓴다 (전투 중 장비가 바뀌어도 그 전투 값은 그대로).
   이 파일은 index.html·sw.js·store.js·battle.js 에 연결하지 않는다 (운영 연결은 별도 승인). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const EG=isNode?require('./equip-gen.js'):root.BP2.EQUIP_GEN;
const EQM=isNode?require('./equip-data.js'):root.BP2.EQUIP_MASTER;
const GR=isNode?require('./growth.js'):root.BP2.GROWTH;
const MANA=isNode?require('./mana.js'):root.BP2.MANA;
const D=isNode?require('./data.js'):root.BP2.DATA;
const SLOTS=Object.freeze(D.EQUIP_SLOTS.map(([s])=>s));
const SHARED=Object.freeze({ring:true,necklace:true});

const clone=x=>JSON.parse(JSON.stringify(x));
const isUid=v=>typeof v==='string'&&/^e:/.test(v);
const bagOf=d=>Array.isArray(d&&d.bag)?d.bag:[];
function findItem(d,uid){return bagOf(d).find(it=>it&&it.uid===uid)||null}
/* 칸의 장비: 새 형식(uid) → 가방 장비, 예전 객체(견습 무기) → 그 객체, 없음 → null */
function itemAt(d,slot){const v=d&&d.eq?d.eq[slot]:null;if(v==null)return null;if(isUid(v))return findItem(d,v);return typeof v==='object'?v:null}
const baseWeapon=cls=>D.BASE_WEAPON[cls]?{id:D.BASE_WEAPON[cls].id,n:D.BASE_WEAPON[cls].n,atk:D.BASE_WEAPON_ATK,base:true}:null;

/* ---------- 능력치 합 ---------- */
function totals(d){const out={atk:0,def:0,hp:0,mp:0,unconnected:{},pending:{glovesAtk:0},broken:[]};
 for(const slot of SLOTS){const v=d&&d.eq?d.eq[slot]:null;if(v==null)continue;const it=itemAt(d,slot);
  if(!it){out.broken.push({slot,why:'missing'});continue}
  if(it.base){if(slot==='weapon')out.atk+=it.atk||0;continue}           // 견습 무기 (예전 객체)
  const bad=EG.checkItem(it);if(bad){out.broken.push({slot,why:bad});continue}   // 손상·모르는 버전은 능력치에서 제외 (설계서 2.1)
  const s=EG.statsOf(it);
  for(const [k,x] of Object.entries(s.engine)){
   if(k==='atk'){if(slot==='weapon')out.atk+=x;else if(slot==='gloves')out.pending.glovesAtk+=x;else out.pending[slot+'Atk']=(out.pending[slot+'Atk']||0)+x}
   else out[k]+=x}
  for(const [k,x] of Object.entries(s.unconnected))out.unconnected[k]=(out.unconnected[k]||0)+x}
 return out}
/* 최종 최대 HP·MP (growth.js 기본 + 장비). 마나 꺼짐이면 MP null */
function finalStats(d,c){if(!d||!d.cls)return null;const t=totals(d),L=GR.levelOf(d);
 const mp=MANA.maxMp(d.cls,c)==null?null:GR.baseMp(d.cls,L)+t.mp;
 return {maxHp:GR.baseHp(d.cls,L)+t.hp,maxMp:mp,weaponAtk:t.atk,def:t.def,totals:t}}

/* ---------- 착용 조건 ---------- */
function canEquip(d,uid,ctx){ctx=ctx||{};if(!d||!d.cls)return {ok:false,why:'no-char'};
 if(ctx.battleKey)return {ok:false,why:'battle'};
 const it=findItem(d,uid);if(!it)return {ok:false,why:'not-in-bag'};
 if(ctx.sold&&ctx.sold(uid))return {ok:false,why:'sold'};
 const bad=EG.checkItem(it);if(bad)return {ok:false,why:bad==='mv-unknown'?'mv-unknown':'broken',detail:bad};
 if(it.test===true&&!ctx.allowTest)return {ok:false,why:'test-item'};                   // 시험 정책 장비는 제품 저장에서 착용 불가
 if(!SHARED[it.slot]&&it.cls!==d.cls)return {ok:false,why:'cls'};
 if(GR.levelOf(d)<it.req)return {ok:false,why:'level',need:it.req};
 return {ok:true,slot:it.slot,item:it}}

/* P1: 새 최대로만 자름 */
function clampNow(d,c){const f=finalStats(d,c);if(typeof d.hp==='number')d.hp=Math.min(d.hp,f.maxHp);
 if(f.maxMp==null){d.mp=null}else if(typeof d.mp==='number')d.mp=Math.min(d.mp,f.maxMp);return f}

/* 착용: 새 저장 객체를 돌려준다 (입력은 바꾸지 않음). 실제 저장은 호출자가 공통 저장 잠금 안에서 */
function equip(d,uid,ctx,c){const r=canEquip(d,uid,ctx);if(!r.ok)return r;const n=clone(d);const prev=n.eq[r.slot];n.eq[r.slot]=uid;
 const f=clampNow(n,c);return {ok:true,d:n,slot:r.slot,prev:prev==null?null:(isUid(prev)?prev:'base'),stats:f}}
/* 해제: 무기는 견습 무기 복귀 (P3) */
function unequip(d,slot,ctx,c){ctx=ctx||{};if(!d||!d.cls)return {ok:false,why:'no-char'};if(ctx.battleKey)return {ok:false,why:'battle'};
 if(!SLOTS.includes(slot))return {ok:false,why:'slot'};const cur=d.eq[slot];
 if(slot==='weapon'&&cur&&!isUid(cur)&&cur.base)return {ok:false,why:'base-weapon'};
 if(cur==null)return {ok:false,why:'empty'};
 const n=clone(d);n.eq[slot]=slot==='weapon'?baseWeapon(n.cls):null;const f=clampNow(n,c);return {ok:true,d:n,slot,stats:f}}

/* 비교: 지금 그 칸 장비와 바꿨을 때 바뀌는 값 (설계서 8절, 같은 totals 함수) */
function compare(d,uid,c){const it=findItem(d,uid);if(!it)return null;const a=finalStats(d,c);const n=clone(d);n.eq[it.slot]=uid;const b=finalStats(n,c);
 const diff=(x,y)=>x==null||y==null?null:y-x;const un={};
 for(const k of new Set([...Object.keys(a.totals.unconnected),...Object.keys(b.totals.unconnected)]))un[k]=(b.totals.unconnected[k]||0)-(a.totals.unconnected[k]||0);
 return {slot:it.slot,weaponAtk:diff(a.weaponAtk,b.weaponAtk),def:diff(a.def,b.def),maxHp:diff(a.maxHp,b.maxHp),maxMp:diff(a.maxMp,b.maxMp),
  glovesAtkPending:b.totals.pending.glovesAtk-a.totals.pending.glovesAtk,unconnected:un}}

/* 전투 시작 스냅숏: 전투 기록에 넣고 전투 끝까지 이 값만 쓴다 */
function snapshot(d,c,rv){const f=finalStats(d,c);
 return Object.freeze({v:1,rv:rv==null?null:rv,weaponAtk:f.weaponAtk,def:f.def,maxHp:f.maxHp,maxMp:f.maxMp,
  eq:Object.freeze(Object.fromEntries(SLOTS.map(s=>{const v=d.eq[s];return [s,v==null?null:isUid(v)?v:(v.base?'base':'obj')]}))),
  pending:Object.freeze({glovesAtk:f.totals.pending.glovesAtk,unconnected:Object.freeze(Object.assign({},f.totals.unconnected))}),
  broken:Object.freeze(f.totals.broken.map(b=>Object.freeze(Object.assign({},b))))})}

/* 손상·모르는 버전 장비가 착용 칸에 있을 때 (설계서 2.1 4단계): 칸 해제(무기는 견습), P1 */
function dropBroken(d,c){const n=clone(d);const out=[];for(const slot of SLOTS){const v=n.eq[slot];if(!isUid(v))continue;const it=findItem(n,v);
  const bad=it?EG.checkItem(it):'missing';if(bad&&bad!=='mv-unknown'){n.eq[slot]=slot==='weapon'?baseWeapon(n.cls):null;out.push({slot,why:bad})}}
 if(out.length)clampNow(n,c);return {d:n,cleared:out}}

const API={SLOTS,itemAt,findItem,baseWeapon,totals,finalStats,canEquip,equip,unequip,compare,snapshot,dropBroken};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).EQUIP=API;
})(typeof window!=='undefined'?window:globalThis);
