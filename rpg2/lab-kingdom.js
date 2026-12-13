/* 두뇌 RPG · 3차 시험: 왕국 건설 기반 (BP2.LAB_KINGDOM)
   - 골드 획득·사용 기록 구조, 건물 레벨·업그레이드·비용·효과 자료 구조, 같은 요청 두 번 반영 방지.
   - 건물 목록·가격·효과·건설 시간은 모두 '후보'(status:'candidate'). 전투 보너스·새 경제는 운영에 연결하지 않는다 (효과는 표시만).
   - 기존 왕국 회복(복귀 100%)은 그대로 (rpg2/lab.js kingdom → store.restoreAll). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const isObj=x=>x!=null&&typeof x==='object'&&!Array.isArray(x);
const LOG_KEEP=200;
/* 후보표 (시험값): cost[i] = 레벨 i → i+1 비용, time[i] = 건설 시간(초, 시험 화면은 즉시), effect = 표시용 설명 (연결 없음) */
const CANDIDATES=Object.freeze([
 Object.freeze({id:'hall',name:'왕궁',max:3,cost:Object.freeze([0,200,600]),time:Object.freeze([0,60,300]),effect:'왕국 레벨 표시 (다른 건물 최대 레벨 = 왕궁 레벨)',status:'candidate'}),
 Object.freeze({id:'inn',name:'여관',max:3,cost:Object.freeze([100,300,900]),time:Object.freeze([30,120,600]),effect:'후보: 왕국 복귀 회복 연출 (회복량은 기존 100% 그대로)',status:'candidate'}),
 Object.freeze({id:'smith',name:'대장간',max:3,cost:Object.freeze([150,450,1350]),time:Object.freeze([60,300,900]),effect:'후보: 장비 보관함 정리 기능 (능력치 보너스 없음)',status:'candidate'}),
 Object.freeze({id:'market',name:'시장',max:3,cost:Object.freeze([120,360,1080]),time:Object.freeze([60,300,900]),effect:'후보: 판매 기록 보기 (판매가 변화 없음)',status:'candidate'}),
 Object.freeze({id:'library',name:'도서관',max:3,cost:Object.freeze([80,240,720]),time:Object.freeze([30,120,600]),effect:'후보: 학습 기록 전시',status:'candidate'})]);
/* 10차 시험 정책: 비용 후보 (원본 표 × 레벨별 배수). A 현재, B 10배, C 단계별 ×1·×5·×15, D 성장 단계별 ×1·×3·×5, D2 (D 완화) ×1·×2·×4. 시험 환경 d.labOpts.kdCost 로만 고름 (운영 미반영) */
const COST_PLANS=Object.freeze({A:Object.freeze([1,1,1]),B:Object.freeze([10,10,10]),C:Object.freeze([1,5,15]),D:Object.freeze([1,3,5]),D2:Object.freeze([1,2,4])});
const planOf=d=>{const p=d&&d.labOpts&&d.labOpts.kdCost;return typeof p==='string'&&COST_PLANS[p]?p:'A'};
const priceOf=(c,lv,plan)=>c.cost[lv]*(COST_PLANS[plan]||COST_PLANS.A)[lv];
function totalOf(plan){return CANDIDATES.reduce((s,c)=>s+c.cost.reduce((a,_,i)=>a+priceOf(c,i,plan),0),0)}
function create(){return {v:1,b:{},log:[],req:[]}}
function check(k){if(!isObj(k)||k.v!==1||!isObj(k.b)||!Array.isArray(k.log)||!Array.isArray(k.req))return null;
 for(const [id,lv] of Object.entries(k.b))if(!CANDIDATES.some(c=>c.id===id)||!Number.isInteger(lv)||lv<0)return null;return k}
const levelOf=(k,id)=>k&&k.b&&Number.isInteger(k.b[id])?k.b[id]:0;
function costOf(k,id,plan){const c=CANDIDATES.find(x=>x.id===id);if(!c)return null;const lv=levelOf(k,id);return lv>=c.max?null:priceOf(c,lv,plan||'A')}
/* 업그레이드 조건: 최대 레벨, 왕궁 레벨 제한(왕궁 자신 제외), 골드 */
function canUpgrade(d,id){const k=check(d&&d.kingdom);if(!k)return {ok:false,why:'state'};const c=CANDIDATES.find(x=>x.id===id);if(!c)return {ok:false,why:'building'};
 const lv=levelOf(k,id);if(lv>=c.max)return {ok:false,why:'max'};if(id!=='hall'&&lv>=Math.max(1,levelOf(k,'hall')))return {ok:false,why:'hall',need:lv+1};
 const cost=priceOf(c,lv,planOf(d));if(!Number.isInteger(d.gold)||d.gold<cost)return {ok:false,why:'gold',cost,gold:d.gold};return {ok:true,cost,lv}}
/* 업그레이드 (d 를 직접 바꿈: SAVE.tx 안에서 부른다). reqId 가 이미 처리됐으면 아무것도 하지 않음 (두 번 누름·다중 탭·새로고침) */
function upgrade(d,id,reqId){if(typeof reqId!=='string'||!/^[A-Za-z0-9:_.-]{1,64}$/.test(reqId))return {ok:false,why:'req'};
 if(!check(d.kingdom))d.kingdom=create();const k=d.kingdom;if(k.req.includes(reqId))return {ok:true,dup:true};
 const c=canUpgrade(d,id);if(!c.ok)return c;d.gold-=c.cost;k.b[id]=c.lv+1;k.req.push(reqId);if(k.req.length>LOG_KEEP)k.req.splice(0,k.req.length-LOG_KEEP);
 log(d,{id:reqId,kind:'build',amount:-c.cost,ref:id+':'+(c.lv+1)});return {ok:true,lv:c.lv+1,cost:c.cost}}
/* 골드 기록 (획득·사용). 같은 id 는 한 번만 */
function log(d,e){if(!check(d.kingdom))d.kingdom=create();const L=d.kingdom.log;if(L.some(x=>x.id===e.id))return false;L.push(Object.assign({at:Date.now()},e));if(L.length>LOG_KEEP)L.splice(0,L.length-LOG_KEEP);return true}
function summary(d){const k=check(d&&d.kingdom)||create();const sum={earn:0,spend:0};for(const e of k.log){if(e.amount>0)sum.earn+=e.amount;else sum.spend-=e.amount}return sum}
const API={CANDIDATES,COST_PLANS,planOf,totalOf,LOG_KEEP,create,check,levelOf,costOf,canUpgrade,upgrade,log,summary};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB_KINGDOM=API;
})(typeof window!=='undefined'?window:globalThis);
