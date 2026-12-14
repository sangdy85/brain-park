/* 두뇌 RPG · 4차 후속 시험: 일반 장비 상점·물약 상점·비전투 물약 (BP2.LAB_SHOP) — 시험 화면 전용, 운영 아님
   - 사용자 설계 방향: 물약은 전투 중이 아니라 전투가 끝난 뒤(비전투 상태)에서만 쓴다.
   - 물약 횟수·회복량·가격, 상점 가격·진열, 시장 건물 조건은 모두 '미확정 후보'(status:'candidate'). 운영에 쓰지 않는다.
   - 장비 원본: 일반 등급의 출처는 '상점' → 일반 장비 상점이 그 자리. 상점 장비는 기존 장비 생성기(equip-gen)로 만든다.
   - 구매는 요청 ID 로 한 번만 (두 번 누름·다른 창·새로고침), 골드 차감과 지급이 같은 저장. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const M=(n,g)=>isNode?require('./'+n):root.BP2[g];
const ST=M('store.js','STORE'),EG=M('equip-gen.js','EQUIP_GEN'),GR=M('growth.js','GROWTH'),KD=M('lab-kingdom.js','LAB_KINGDOM'),D=M('data.js','DATA');
const REQ_KEEP=200,REQ_RE=/^[A-Za-z0-9:_.-]{1,64}$/;
/* 물약 후보 (미확정) */
const POTIONS=Object.freeze([
 Object.freeze({id:'hp-s',name:'작은 체력 물약 (후보)',hp:.3,mp:0,price:20,status:'candidate'}),
 Object.freeze({id:'hp-m',name:'체력 물약 (후보)',hp:.6,mp:0,price:50,status:'candidate'}),
 Object.freeze({id:'mp-s',name:'마나 물약 (후보)',hp:0,mp:.5,price:30,status:'candidate'})]);
const POTION_RULE=Object.freeze({usePerHunt:3,carryMax:10,status:'candidate'});   // 사냥 한 번(왕국 복귀 사이)에 3번, 소지 10개 — 후보
/* 일반 장비 상점 후보: 구매가 = 판매가(Lv×2) × 4, 진열은 자기 레벨 이하 일반 장비, 시장 Lv1 이상 */
const SHOP=Object.freeze({buyMult:4,needMarket:1,status:'candidate'});
const potionOf=id=>POTIONS.find(p=>p.id===id)||null;
const inBattle=d=>!!(d.labBattle&&!d.labBattle.end);
function req(d,id){if(typeof id!=='string'||!REQ_RE.test(id))return {ok:false,why:'req'};if(!Array.isArray(d.labShopReq))d.labShopReq=[];if(d.labShopReq.includes(id))return {ok:true,dup:true};return null}
/* 5차 안전: 화면이 본 상점 상태 번호(d.labShopN). 구매·사용이 성공할 때마다 1 오른다. 요청은 그 화면의 번호를 함께 보내야 하고, 다르면 거부(stale).
   → 요청 기록(200개)에서 밀려난 오래된 요청을 다시 보내도, 진열이 바뀐 뒤 이전 화면에서 눌러도 반영되지 않는다. 같은 요청 ID 의 두 번 누름은 먼저 dup 으로 처리 */
/* 캐릭터 식별자(d.labCid): 요청에 cid 가 있으면 같아야 함 (다른 캐릭터·옛 저장 화면의 요청 거부) */
function fresh(d,ex){if(!ex||!Number.isInteger(ex.n))return {ok:false,why:'need-n'};if(ex.cid!=null&&ex.cid!==(d.labCid||null))return {ok:false,why:'other-char'};if(ex.n!==(d.labShopN|0))return {ok:false,why:'stale',n:d.labShopN|0};return null}
function done(d,id){d.labShopN=(d.labShopN|0)+1;d.labShopReq.push(id);if(d.labShopReq.length>REQ_KEEP)d.labShopReq.splice(0,d.labShopReq.length-REQ_KEEP)}
/* 물약 사기 (d 를 바꿈, SAVE.tx 안에서) */
function buyPotion(d,pid,reqId,ex){const r=req(d,reqId);if(r)return r;const f=fresh(d,ex);if(f)return f;const p=potionOf(pid);if(!p)return {ok:false,why:'potion'};
 if(!d.labPotions||typeof d.labPotions!=='object')d.labPotions={};const have=d.labPotions[pid]|0;if(have>=POTION_RULE.carryMax)return {ok:false,why:'carry'};
 if((d.gold|0)<p.price)return {ok:false,why:'gold'};d.gold-=p.price;d.labPotions[pid]=have+1;done(d,reqId);KD.log(d,{id:'shop:'+reqId,kind:'shop',amount:-p.price,ref:pid});return {ok:true,left:d.labPotions[pid]}}
/* 물약 쓰기: 전투 중 금지 (비전투 상태만), 사냥 한 번에 횟수 제한, 왕국 복귀 때 횟수 초기화는 lab.kingdom 에서 */
function usePotion(d,pid,reqId,c,ex){const r=req(d,reqId);if(r)return r;const f=fresh(d,ex);if(f)return f;const p=potionOf(pid);if(!p)return {ok:false,why:'potion'};
 if(inBattle(d))return {ok:false,why:'battle'};if(!(d.labPotions&&(d.labPotions[pid]|0)>0))return {ok:false,why:'none'};
 const used=d.labPotionUse|0;const cap=capOf(d);const kind=p.mp>0&&p.hp===0?'mp':'hp';const sp=splitOf(d);const usedK=kind==='mp'?d.labPotionUseMp|0:d.labPotionUseHp|0;
 if(sp?usedK>=sp[kind]:used>=cap)return {ok:false,why:'limit'};
 const mh=ST.maxHp(d),mm=ST.maxMp(d,c);if((d.hp==null?mh:d.hp)>=mh&&p.mp===0)return {ok:false,why:'full'};
 // 5차: MP 물약 — MP 가 꺼져 있으면(최대 MP 없음) 거부, MP 가 가득이면 거부 (물약만 사라지지 않게)
 if(p.mp>0&&p.hp===0){if(mm==null||!Number.isFinite(mm))return {ok:false,why:'mp-off'};if((d.mp==null?mm:d.mp)>=mm)return {ok:false,why:'full'}}
 const hp0=d.hp,mp0=d.mp;ST.heal(d,p.hp,p.mp,c);d.labPotions[pid]--;d.labPotionUse=used+1;if(kind==='mp')d.labPotionUseMp=(d.labPotionUseMp|0)+1;else d.labPotionUseHp=(d.labPotionUseHp|0)+1;done(d,reqId);return {ok:true,hp:[hp0,d.hp],mp:[mp0,d.mp],used:d.labPotionUse}}
/* 사냥당 사용 한도 (시험 선택: d.labOpts.potCap 1·2·3, 없으면 POTION_RULE). 10차: d.labOpts.potSplit={hp,mp} 이면 HP·MP 물약을 따로 셈 (비교용) */
function capOf(d){return d&&d.labOpts&&[1,2,3].includes(d.labOpts.potCap)?d.labOpts.potCap:POTION_RULE.usePerHunt}
function splitOf(d){const s=d&&d.labOpts&&d.labOpts.potSplit;return s&&Number.isInteger(s.hp)&&Number.isInteger(s.mp)&&s.hp>=0&&s.mp>=0&&s.hp<=3&&s.mp<=3?{hp:s.hp,mp:s.mp}:null}
/* 이번 사냥에 남은 횟수 (화면 표시용) */
function leftOf(d){const sp=splitOf(d);if(sp)return {hp:Math.max(0,sp.hp-(d.labPotionUseHp|0)),mp:Math.max(0,sp.mp-(d.labPotionUseMp|0)),split:true};const l=Math.max(0,capOf(d)-(d.labPotionUse|0));return {hp:l,mp:l,all:l,split:false}}
/* 상점 진열 (결정적: 캐릭터 상점 순번 d.labShopSeq) — 부위마다 자기 레벨 일반 장비 하나. 구매하면 순번이 올라 진열이 바뀌고 uid 가 겹치지 않는다 */
function stockItem(d,slot,pol,uid){const lv=GR.levelOf(d),seq=d.labShopSeq|0;const g=EG.generate({mv:1,uid,slot,lv,grade:'common',cls:/ring|necklace/.test(slot)?undefined:d.cls,playerCls:d.cls,seed:'shop:'+seq+':'+lv+':'+slot,from:{src:'shop',lv}},pol);
 return g.ok?Object.assign(g.item,{shopPrice:g.item.lv*2*SHOP.buyMult}):null}
function stock(d,pol){return D.EQUIP_SLOTS.map(([slot])=>stockItem(d,slot,pol)).filter(Boolean)}
/* 구매: 화면이 본 진열(미리보기 uid)과 지금 진열이 같아야 함 (레벨업 등으로 바뀌면 stock-changed).
   실제 장비 uid 는 구매 때 무작위(ledger newUid) → 다른 캐릭터·예전 저장 복원 뒤 같은 진열을 다시 사도 판매 원장 ID('sell:'+uid)가 겹치지 않는다 */
function buyItem(d,slot,reqId,pol,ex,newUid){const r=req(d,reqId);if(r)return r;const f=fresh(d,ex);if(f)return f;let item=stockItem(d,slot,pol);if(!item)return {ok:false,why:'item'};
 if(ex.item!=null&&ex.item!==item.uid)return {ok:false,why:'stock-changed'};if(typeof newUid!=='function')return {ok:false,why:'uid'};
 const real=stockItem(d,slot,pol,newUid());if(!real||real.lv!==item.lv||JSON.stringify(real.opts)!==JSON.stringify(item.opts))return {ok:false,why:'item'};item=real;
 const K2=isNode?require('./kd2.js'):root.BP2&&root.BP2.KD2;const v2=!!(K2&&d.kd2&&K2.check(d.kd2));   /* v2.0: 시장 레벨은 왕국 v2, 가방 칸 제한 */
 if(Math.max(KD.levelOf(d.kingdom,'market'),v2?K2.lvOf(d.kd2,'market'):0)<SHOP.needMarket)return {ok:false,why:'market'};if(v2&&K2.bagFree(d.kd2,d)<=0)return {ok:false,why:'bag-full'};
 const price=item.shopPrice;if((d.gold|0)<price)return {ok:false,why:'gold'};delete item.shopPrice;
 d.gold-=price;d.bag.push(item);d.labShopSeq=(d.labShopSeq|0)+1;done(d,reqId);KD.log(d,{id:'shop:'+reqId,kind:'shop',amount:-price,ref:item.uid});return {ok:true,price,uid:item.uid}}
const API={POTIONS,POTION_RULE,SHOP,potionOf,buyPotion,usePotion,stock,buyItem,capOf,splitOf,leftOf};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB_SHOP=API;
})(typeof window!=='undefined'?window:globalThis);
