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
function done(d,id){d.labShopReq.push(id);if(d.labShopReq.length>REQ_KEEP)d.labShopReq.splice(0,d.labShopReq.length-REQ_KEEP)}
/* 물약 사기 (d 를 바꿈, SAVE.tx 안에서) */
function buyPotion(d,pid,reqId){const r=req(d,reqId);if(r)return r;const p=potionOf(pid);if(!p)return {ok:false,why:'potion'};
 if(!d.labPotions||typeof d.labPotions!=='object')d.labPotions={};const have=d.labPotions[pid]|0;if(have>=POTION_RULE.carryMax)return {ok:false,why:'carry'};
 if((d.gold|0)<p.price)return {ok:false,why:'gold'};d.gold-=p.price;d.labPotions[pid]=have+1;done(d,reqId);KD.log(d,{id:'shop:'+reqId,kind:'shop',amount:-p.price,ref:pid});return {ok:true,left:d.labPotions[pid]}}
/* 물약 쓰기: 전투 중 금지 (비전투 상태만), 사냥 한 번에 횟수 제한, 왕국 복귀 때 횟수 초기화는 lab.kingdom 에서 */
function usePotion(d,pid,reqId,c){const r=req(d,reqId);if(r)return r;const p=potionOf(pid);if(!p)return {ok:false,why:'potion'};
 if(inBattle(d))return {ok:false,why:'battle'};if(!(d.labPotions&&(d.labPotions[pid]|0)>0))return {ok:false,why:'none'};
 const used=d.labPotionUse|0;if(used>=POTION_RULE.usePerHunt)return {ok:false,why:'limit'};
 const mh=ST.maxHp(d),mm=ST.maxMp(d,c);if((d.hp==null?mh:d.hp)>=mh&&p.mp===0)return {ok:false,why:'full'};
 const hp0=d.hp,mp0=d.mp;ST.heal(d,p.hp,p.mp,c);d.labPotions[pid]--;d.labPotionUse=used+1;done(d,reqId);return {ok:true,hp:[hp0,d.hp],mp:[mp0,d.mp],used:d.labPotionUse}}
/* 상점 진열 (결정적: 캐릭터 상점 순번 d.labShopSeq) — 부위마다 자기 레벨 일반 장비 하나. 구매하면 순번이 올라 진열이 바뀌고 uid 가 겹치지 않는다 */
function stockItem(d,slot,pol){const lv=GR.levelOf(d),seq=d.labShopSeq|0;const g=EG.generate({mv:1,slot,lv,grade:'common',cls:/ring|necklace/.test(slot)?undefined:d.cls,playerCls:d.cls,seed:'shop:'+seq+':'+slot,from:{src:'shop',lv}},pol);
 return g.ok?Object.assign(g.item,{shopPrice:g.item.lv*2*SHOP.buyMult}):null}
function stock(d,pol){return D.EQUIP_SLOTS.map(([slot])=>stockItem(d,slot,pol)).filter(Boolean)}
function buyItem(d,slot,reqId,pol){const r=req(d,reqId);if(r)return r;const item=stockItem(d,slot,pol);if(!item)return {ok:false,why:'item'};
 if(KD.levelOf(d.kingdom,'market')<SHOP.needMarket)return {ok:false,why:'market'};
 const price=item.shopPrice;if((d.gold|0)<price)return {ok:false,why:'gold'};delete item.shopPrice;
 d.gold-=price;d.bag.push(item);d.labShopSeq=(d.labShopSeq|0)+1;done(d,reqId);KD.log(d,{id:'shop:'+reqId,kind:'shop',amount:-price,ref:item.uid});return {ok:true,price,uid:item.uid}}
const API={POTIONS,POTION_RULE,SHOP,potionOf,buyPotion,usePotion,stock,buyItem};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB_SHOP=API;
})(typeof window!=='undefined'?window:globalThis);
