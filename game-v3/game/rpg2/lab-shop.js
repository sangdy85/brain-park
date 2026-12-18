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
/* 등급표 (물약 최종 밸런스 지시서 2절, 시험안): 회복률(최대치 대비)·낱개 기준 가격·종류별 보유 한도·열리는 레벨.
   '시장 해금 기본/Lv4/Lv7/Lv10' — 시험 왕국의 시장 건물은 최대 Lv3 라 캐릭터 레벨로 읽음 (POT_SHOP.openBy 로 바꿀 수 있음) */
function POT_TIERS_SRC(){return [
 {t:1,name:'하급',hp:.02,mp:.01,hpGold:5,mpGold:8,hold:20,openLv:1},
 {t:2,name:'중급',hp:.03,mp:.015,hpGold:12,mpGold:18,hold:15,openLv:4},
 {t:3,name:'상급',hp:.04,mp:.02,hpGold:25,mpGold:35,hold:10,openLv:7},
 {t:4,name:'최상급',hp:.05,mp:.03,hpGold:45,mpGold:65,hold:5,openLv:10}].map(Object.freeze)}
const POT_TIERS=Object.freeze(POT_TIERS_SRC());
const POTIONS=Object.freeze([
 Object.freeze({id:'hp-s',name:'작은 체력 물약 (후보)',label:'체력 물약',kind:'hp',hp:.3,mp:0,status:'candidate'}),
 Object.freeze({id:'hp-m',name:'체력 물약 (후보)',label:'큰 체력 물약',kind:'hp',hp:.6,mp:0,status:'candidate'}),   /* 물약 상점 묶음 판매에서 빠짐 — 이미 가진 것은 그대로 보관·사용 */
 Object.freeze({id:'mp-s',name:'마나 물약 (후보)',label:'마나 물약',kind:'mp',hp:0,mp:.5,status:'candidate'}),
 /* 물약 최종 밸런스 지시서 (2026-12-15) 등급표 → 판매 물약 8종 (아래 POT_TIERS 에서 만든다) */
 ...POT_TIERS_SRC().flatMap(T=>[
  Object.freeze({id:'hp-t'+T.t,name:T.name+' 체력 물약',label:T.name+' 체력 물약',kind:'hp',tier:T.t,hp:T.hp,mp:0,price:T.hpGold,hold:T.hold,openLv:T.openLv,status:'candidate'}),
  Object.freeze({id:'mp-t'+T.t,name:T.name+' 마나 물약',label:T.name+' 마나 물약',kind:'mp',tier:T.t,hp:0,mp:T.mp,price:T.mpGold,hold:T.hold,openLv:T.openLv,status:'candidate'})])]);
/* 물약 사용 정책 (물약 최종 밸런스 지시서 3·4·7절, 시험 구현):
   - 챕터(사냥) 시도마다 진입 때 최대 HP·MP 를 고정하고, 물약 누적 회복은 그 값의 HP 5%·MP 3% (소수점 버림)까지. 등급·횟수와 관계없이 같은 상한
   - 실제 회복 = min(물약 기본 회복 = max(1, floor(지금 최대치 × 회복률)), 지금 손실량, 남은 한도). 0 이면 사용·차감 안 함
   - 쓸 수 있는 때: 전투에서 이긴 뒤 다음 전투 시작 전만 (첫 전투 전·전투 중·미니게임·방어 중·마지막 전투 뒤·진 뒤·단일 전투 사냥 안 됨)
   - 전투 사이마다 HP 물약 1개·MP 물약 1개 (등급이 달라도 같은 종류면 1개), 남은 횟수 이월 없음, 자동 사용 없음
   - 기록 d.labPotAtt = {id 시도 ID(사냥 id), maxHp·maxMp 진입 최대치, hpCap·mpCap, hpUsed·mpUsed 누적, gap 전투 사이 번호(=이긴 전투 수), hpGap·mpGap 그 사이 사용 여부}
     같은 저장 안에 있어 새로고침·회전·재접속·다른 탭·장비 변경·레벨업으로 초기화되지 않음. 왕국 귀환 = 그 시도 끝 (사냥 진행도 끝, 기존 정책) */
const POT_POLICY=Object.freeze({hpCapPct:.05,mpCapPct:.03,perGap:Object.freeze({hp:1,mp:1}),status:'candidate'});
/* 물약 상점 (개발 제목 '상점의 함정', 2026-12-15 사용자 확정·같은 날 등급별로 개정):
   - 등급 × 종류(HP·MP)마다 낱개 1개(등급표 기준 가격)와 묶음 3세트. 등급·종류를 섞은 묶음은 없음. 2개 이상은 묶음으로만 산다
   - 묶음 3세트: 수량은 2~6개에서 서로 다르게 무작위. 한 세트는 기준 가격 × 수량과 같고, 한 세트는 개당으로 비싸고, 한 세트는 개당으로 싸다
   - 진열은 캐릭터 ID·진열 번호(d.labPotGen)로 정해진다 (같은 저장이면 어느 탭·새로고침에서도 같은 진열 = 서버가 다시 계산해 믿는 상품표).
     왕국에 돌아가면 진열 번호가 1 올라 새 진열. 그 밖의 자동 가격 변동 없음
   - 개당 가격·최저가·추천·이득 같은 값은 상품표에도 화면에도 두지 않는다 (상품에는 물약·수량·총액만). 세 묶음의 진열 순서도 무작위 */
const POT_SHOP=Object.freeze({openBy:'charLv',bundleQty:Object.freeze([2,6]),bundles:3,cheap:Object.freeze([.12,.25]),dear:Object.freeze([.12,.25]),status:'candidate'});
const BUNDLE_SHOP=POT_SHOP;   // 예전 이름 호환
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
/* 낱개 물약 구매: 물약 상점 묶음 판매로 바뀌어 막음 (옛 화면·옛 요청이 이 경로로 우회하지 못하게) */
function buyPotion(){return {ok:false,why:'single-off'}}
/* 결정적 난수 (캐릭터 ID·진열 번호·물약 ID) */
function hash32(str){let h=2166136261>>>0;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h}
function rng32(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
const shopGen=d=>(d&&d.labPotGen)|0;
const salePotions=kind=>POTIONS.filter(p=>p.tier&&(!kind||p.kind===kind));
/* 한 물약의 진열 4개: [낱개, 묶음 3개(무작위 순서)] */
function offersFor(d,pid){const p=potionOf(pid);if(!p||!p.tier)return [];const g=shopGen(d),R=rng32(hash32(((d&&d.labCid)||'')+'|'+g+'|'+pid));
 const lo=POT_SHOP.bundleQty[0],hi=Math.min(POT_SHOP.bundleQty[1],holdOf(p)),qs=[];   /* 보유 한도보다 큰 묶음은 만들지 않음 (최상급 한도 5) */for(let q=lo;q<=hi;q++)qs.push(q);for(let i=qs.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[qs[i],qs[j]]=[qs[j],qs[i]]}
 const roles=['same','dear','cheap'];const pick=([a,b])=>a+R()*(b-a);
 const bundles=roles.map((role,i)=>{const q=qs[i],base=q*p.price;let gold=base;
  if(role==='cheap')gold=Math.min(base-1,Math.max(1,Math.round(base*(1-pick(POT_SHOP.cheap)))));
  if(role==='dear')gold=Math.max(base+1,Math.round(base*(1+pick(POT_SHOP.dear))));return {q,gold}});
 for(let i=bundles.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[bundles[i],bundles[j]]=[bundles[j],bundles[i]]}
 return [{q:1,gold:p.price},...bundles].map(x=>Object.freeze({id:pid+'~'+g+'~'+x.q,potion:pid,qty:x.q,gold:x.gold}))}
const offersOf=(d,pid)=>offersFor(d,pid);
function offerOf(d,id){if(typeof id!=='string')return null;const m=/^([a-z]+-t\d)~(\d+)~(\d+)$/.exec(id);if(!m)return null;
 if(+m[2]!==shopGen(d))return {stale:true};return offersFor(d,m[1]).find(o=>o.id===id)||null}
const levelOf=d=>GR.levelOf(d);
const tierOpen=(d,p)=>levelOf(d)>=(p.openLv||1);
const holdOf=p=>p&&p.hold?p.hold:POTION_RULE.carryMax;
/* 지금 살 수 있는지 (실제 사유만): stock-changed 진열 바뀜 · lock 아직 레벨 부족 · carry 보유 한도 초과(묶음 통째로 거부) · gold 골드 부족 */
function canBuyBundle(d,offerId){const o=offerOf(d,offerId);if(!o)return {ok:false,why:'offer'};if(o.stale)return {ok:false,why:'stock-changed'};const p=potionOf(o.potion);if(!p)return {ok:false,why:'potion'};
 if(!tierOpen(d,p))return {ok:false,why:'lock',lv:p.openLv};
 const have=(d.labPotions&&d.labPotions[o.potion])|0;if(have+o.qty>holdOf(p))return {ok:false,why:'carry'};if((d.gold|0)<o.gold)return {ok:false,why:'gold'};return {ok:true,o,have}}
/* 왕국 귀환 때 새 진열 (lab.kingdom 이 부름) */
function restock(d){d.labPotGen=shopGen(d)+1;return d.labPotGen}
/* 묶음 사기 (d 를 바꿈, SAVE.tx 안에서): 요청 ID 중복 → 상점 번호·캐릭터 → 상품 → 보관 한도 → 골드. 통과하면 총액 차감·수량 추가·번호 증가·기록을 한 번에 (실패면 아무것도 안 바꿈) */
function buyBundle(d,offerId,reqId,ex){const r=req(d,reqId);if(r)return r;const f=fresh(d,ex);if(f)return f;const c=canBuyBundle(d,offerId);if(!c.ok)return c;const o=c.o;
 if(!d.labPotions||typeof d.labPotions!=='object')d.labPotions={};d.gold=(d.gold|0)-o.gold;d.labPotions[o.potion]=c.have+o.qty;done(d,reqId);
 KD.log(d,{id:'shop:'+reqId,kind:'shop',amount:-o.gold,ref:o.potion,offer:o.id,qty:o.qty});return {ok:true,offer:o.id,potion:o.potion,qty:o.qty,left:d.labPotions[o.potion]}}
/* 시도 기록 만들기: 사냥(챕터) 첫 전투 시작 때 (lab.startBattle). 진입 최대치는 그 전투 스냅숏 값 */
function startAttempt(d,id,maxHp,maxMp){d.labPotAtt={v:1,id,maxHp:maxHp|0,maxMp:maxMp==null?null:maxMp|0,hpCap:Math.floor((maxHp|0)*POT_POLICY.hpCapPct),mpCap:maxMp==null?0:Math.floor((maxMp|0)*POT_POLICY.mpCapPct),hpUsed:0,mpUsed:0,gap:0,hpGap:false,mpGap:false};return d.labPotAtt}
const attOf=d=>{const h=d.labHunt,a=d.labPotAtt;return h&&a&&a.v===1&&a.id===h.id?a:null};
/* 지금 전투 사이인지 (사유 하나). ok 면 gap = 이긴 전투 수 */
function gapOf(d){const h=d.labHunt;if(inBattle(d))return {ok:false,why:'battle'};if(!h||!Array.isArray(h.encounters))return {ok:false,why:'no-hunt'};
 if(h.done)return {ok:false,why:h.encounters.length<=1?'single':'hunt-over'};if(!(h.at>=1))return {ok:false,why:'before-first'};
 const b=d.labBattle;if(b&&b.end&&b.end!=='win')return {ok:false,why:'hunt-over'};if(!attOf(d))return {ok:false,why:'no-attempt'};return {ok:true,gap:h.at}}
/* 물약 하나의 실제 회복량 (사용 전 표시와 사용이 같은 계산) */
function amountOf(d,p,c){const a=attOf(d);const kind=p.kind||(p.mp>0&&p.hp===0?'mp':'hp');
 const max=kind==='hp'?ST.maxHp(d):ST.maxMp(d,c);if(kind==='mp'&&(max==null||!Number.isFinite(max)))return {kind,why:'mp-off',amount:0};
 const cur=kind==='hp'?(d.hp==null?max:d.hp):(d.mp==null?max:d.mp);const base=Math.max(1,Math.floor(max*(kind==='hp'?p.hp:p.mp)));const lost=Math.max(0,max-cur);
 const left=a?Math.max(0,(kind==='hp'?a.hpCap-a.hpUsed:a.mpCap-a.mpUsed)):0;const amount=Math.max(0,Math.min(base,lost,left));
 return {kind,base,lost,left,amount,cur,max,why:amount>0?null:lost<=0?'full':'cap'}}
/* 화면 표시용: 전투 사이 여부·남은 한도·물약별 실제 회복량 */
function potInfo(d,c){const g=gapOf(d),a=attOf(d),pots=d.labPotions||{};const used=k=>!!(a&&a.gap===(d.labHunt&&d.labHunt.at)&&a[k+'Gap']);
 const kinds={};for(const k of ['hp','mp']){const max=k==='hp'?ST.maxHp(d):ST.maxMp(d,c);const cur=k==='hp'?(d.hp==null?max:d.hp):(d.mp==null?max:d.mp);
  kinds[k]={cur:max==null?null:cur,max,cap:a?a[k+'Cap']:null,used:a?a[k+'Used']:null,left:a?Math.max(0,a[k+'Cap']-a[k+'Used']):null,usedGap:used(k),canGap:g.ok&&!used(k)}}
 const list=POTIONS.filter(p=>(pots[p.id]|0)>0).map(p=>{const m=amountOf(d,p,c);const k=kinds[m.kind];return {id:p.id,label:p.label||p.name,kind:m.kind,have:pots[p.id]|0,amount:m.amount,base:m.base,why:!g.ok?g.why:k.usedGap?'used':m.why,ok:g.ok&&!k.usedGap&&m.amount>0}});
 return {gap:g.ok,why:g.ok?null:g.why,kinds,list,attempt:a?a.id:null}}
/* 물약 쓰기 (d 를 바꿈, SAVE.tx 안에서) */
function usePotion(d,pid,reqId,c,ex){const r=req(d,reqId);if(r)return r;const f=fresh(d,ex);if(f)return f;const p=potionOf(pid);if(!p)return {ok:false,why:'potion'};
 const g=gapOf(d);if(!g.ok)return g;if(!(d.labPotions&&(d.labPotions[pid]|0)>0))return {ok:false,why:'none'};
 const a=attOf(d);if(a.gap!==g.gap){a.gap=g.gap;a.hpGap=false;a.mpGap=false}
 const m=amountOf(d,p,c);if(m.why==='mp-off')return {ok:false,why:'mp-off'};if(a[m.kind+'Gap'])return {ok:false,why:'used'};if(!(m.amount>0))return {ok:false,why:m.why};
 const hp0=d.hp,mp0=d.mp;if(m.kind==='hp')d.hp=m.cur+m.amount;else d.mp=m.cur+m.amount;a[m.kind+'Used']+=m.amount;a[m.kind+'Gap']=true;
 d.labPotions[pid]--;d.labPotionUse=(d.labPotionUse|0)+1;done(d,reqId);return {ok:true,kind:m.kind,amount:m.amount,hp:[hp0,d.hp],mp:[mp0,d.mp],left:Math.max(0,a[m.kind+'Cap']-a[m.kind+'Used'])}}
/* 예전 화면 호환 (사냥당 횟수 표시): 새 정책에서는 전투 사이마다 HP 1·MP 1 */
function capOf(){return 1}
function splitOf(){return {hp:1,mp:1}}
function leftOf(d){const i=potInfo(d,null);return {hp:i.kinds.hp.canGap?1:0,mp:i.kinds.mp.canGap?1:0,split:true}}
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
const API={POT_TIERS,POT_SHOP,salePotions,offersFor,restock,shopGen,tierOpen,holdOf,POTIONS,POTION_RULE,POT_POLICY,SHOP,BUNDLE_SHOP,startAttempt,gapOf,amountOf,potInfo,potionOf,offerOf,offersOf,canBuyBundle,buyBundle,buyPotion,usePotion,stock,buyItem,capOf,splitOf,leftOf};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB_SHOP=API;
})(typeof window!=='undefined'?window:globalThis);
