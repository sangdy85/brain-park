/* 두뇌 RPG (Phase 28.7-3D) · 장비 가방 정렬·필터·상세·판매 확인·상자 장비 (순수 계산, 화면·저장 미연결)
   확정 정책:
   - 설계서 6절: 보유 제한 없음, 정렬(최근 획득·부위·등급·요구 레벨·착용 가능 먼저)·필터(부위 8 탭 + 착용 가능만)는 화면 상태만 (저장 순서 안 바꿈)
   - N6: 가방 500개부터 안내 (보유 제한 없음)
   - 설계서 18절·N4: 등급 색(일반 회색·고급 초록·희귀 파랑·영웅 보라·전설 주황·신화 빨강) + 등급 글자, 모든 판매 확인, 영웅 이상 강조
   - 설계서 14절·P2: 상자 1개 = 장비 1개, 씨앗 box:${bid}, 상자를 여는 때의 기본 직업 기준 80:20, 장비 uid = 'e:box:'+bid (ledger.boxUid)
   미확정: 판매 가격(U10) → sellPrice 는 언제나 pending. 등급 드롭률 등 생성 정책 → 제품 정책이면 상자 장비 생성 거부 (3B). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const EG=isNode?require('./equip-gen.js'):root.BP2.EQUIP_GEN;
const EQ=isNode?require('./equip.js'):root.BP2.EQUIP;
const LG=isNode?require('./ledger.js'):root.BP2.LEDGER;
const EQM=isNode?require('./equip-data.js'):root.BP2.EQUIP_MASTER;
const SLOT_ORDER=Object.freeze(['weapon','top','bottom','hat','gloves','shoes','ring','necklace']);
const GRADE_ORDER=Object.freeze(['common','uncommon','rare','epic','legendary','mythic']);
const GRADE_UI=Object.freeze({common:{n:'일반',col:'#8a8f98'},uncommon:{n:'고급',col:'#22a35a'},rare:{n:'희귀',col:'#2f6fe0'},epic:{n:'영웅',col:'#8b4fd8'},legendary:{n:'전설',col:'#f08a24'},mythic:{n:'신화',col:'#e5484d'}});
const STAT_UI=Object.freeze({atk:'공격력',def:'방어력',hp:'최대 HP',mp:'최대 MP',critical_damage_pct:'치명 피해',accuracy_pct:'명중률',evasion_pct:'회피율',status_resist_pct:'상태이상 저항',critical_unspecified_pct:'크리티컬'});
const BAG_NOTICE=500;                                                  // N6

/* 정렬: 새 배열만 돌려준다 (저장 순서 그대로). 같은 값이면 원래 순서 (안정) */
function sortBag(bag,key,d){const idx=new Map(bag.map((it,i)=>[it,i]));const wear=it=>d&&EQ.canEquip(d,it.uid,{allowTest:true}).ok?0:1;
 const k={recent:it=>-idx.get(it),slot:it=>SLOT_ORDER.indexOf(it.slot),grade:it=>-GRADE_ORDER.indexOf(it.grade),level:it=>-(it.req||0),wearable:wear}[key];
 if(!k)return bag.slice();return bag.slice().sort((a,b)=>(k(a)-k(b))||(idx.get(a)-idx.get(b)))}
/* 필터: 부위 탭(null=전체), 착용 가능만 */
function filterBag(bag,o,d){o=o||{};return bag.filter(it=>(!o.slot||it.slot===o.slot)&&(!o.wearable||(d&&EQ.canEquip(d,it.uid,{allowTest:true}).ok)))}
/* 상세: 화면 문구 재료 (계산은 장비 객체 값 그대로) */
function detail(it,d){const bad=EG.checkItem(it);const g=GRADE_UI[it.grade]||{n:it.grade,col:'#888'};
 const lines=(it.opts||[]).map(o=>({k:o.k,stat:o.stat,label:STAT_UI[o.stat]||o.stat,v:o.v,pct:/_pct$/.test(o.stat),unconnected:!!(EQM.get(it.mv)&&EQM.get(it.mv).unconnected.includes(o.stat)),glovesPending:it.slot==='gloves'&&o.stat==='atk'}));
 const other=d&&it.cls&&it.cls!==d.cls;
 return {uid:it.uid,slot:it.slot,grade:it.grade,gradeName:g.n,color:g.col,lv:it.lv,req:it.req,cls:it.cls,otherClass:!!other,lines,special:it.special||null,
  broken:bad&&bad!=='mv-unknown'?bad:null,unknownVersion:bad==='mv-unknown',test:it.test===true}}
/* 판매 확인 (N4): 모든 판매 확인, 영웅 이상 강조. 가격 미정이면 판매 불가 */
function sellPrice(it,priceTable){if(!priceTable)return {ok:false,why:'pending',pending:['U10:sell_price']};
 const p=priceTable[it.grade]&&priceTable[it.grade][it.lv];return Number.isInteger(p)&&p>=0?{ok:true,gold:p}:{ok:false,why:'price-missing'}}
function sellConfirm(it,priceTable){const p=sellPrice(it,priceTable);const strong=GRADE_ORDER.indexOf(it.grade)>=GRADE_ORDER.indexOf('epic');
 if(it.test===true)return {ok:false,why:'test-item'};
 return {ok:p.ok,why:p.ok?null:p.why,pending:p.pending,gold:p.gold==null?null:p.gold,confirm:true,strong}}
/* 착용 중인 장비는 판매 불가 (설계서 9절) */
function canSell(d,uid){const it=EQ.findItem(d,uid);if(!it)return {ok:false,why:'not-in-bag'};if(Object.values(d.eq||{}).includes(uid))return {ok:false,why:'equipped'};
 const bad=EG.checkItem(it);if(bad&&bad!=='mv-unknown')return {ok:false,why:'broken'};if(bad==='mv-unknown')return {ok:false,why:'mv-unknown'};return {ok:true}}
/* 상자 장비: 상자 1개 = 장비 1개. ledger.openBox 의 gen(bid) 로 쓴다 (이미 기록된 상자는 ledger 가 기록 장비를 쓰고 다시 만들지 않음) */
function boxItem(box,bid,baseCls,mv,pol){if(!box||typeof bid!=='string')return {ok:false,why:'box'};
 const r=EG.fromDrop({mv,kind:box.kind,lv:box.lv,playerCls:baseCls,seed:'box:'+bid,from:{src:'box',lv:box.lv,kind:box.kind,from:box.from||null,at:box.at||null}},pol);
 if(!r.ok)return r;const it=r.item;it.uid=LG.boxUid(bid);it.sum=EG.sumOf(it);return {ok:true,item:it}}
const notices=bag=>({bag:bag.length>=BAG_NOTICE?{count:bag.length,at:BAG_NOTICE}:null});

const API={SLOT_ORDER,GRADE_ORDER,GRADE_UI,STAT_UI,BAG_NOTICE,sortBag,filterBag,detail,sellPrice,sellConfirm,canSell,boxItem,notices};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).EQUIP_BAG=API;
})(typeof window!=='undefined'?window:globalThis);
