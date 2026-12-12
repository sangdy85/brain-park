/* 두뇌 RPG (Phase 26) · 마나 (명세 8)
   - 보조 스킬은 마나 없이 계속 쓴다. 주·강화·필살기는 마나를 쓴다.
   - 쓰기 전에 그 스킬의 "전체" 필요 MP 가 있는지 확인한다 (실패해도 50%만 쓰지만 시작 조건은 100%).
   - 결과별 소모: 성공 100% · 약한 공격 50% · 불발 50% · 보조 0%. 스킬 사용 1번에 1번만 뺀다.
   - 전투 중 자동 회복 없음, 마나 물약 없음, 재사용 대기 턴 없음.
   미정: 직업별 기본 MP(1)·스킬별 소모량(2)·홀수 50% 처리(3).
   운영에서 1·2가 정해지지 않으면 마나 계산을 끈다(enabled=false): 막지도 빼지도 않고 화면에 "MP 미정"으로 보인다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RU=isNode?require('./rules.js'):root.BP2.RULES;
/* Phase 28.7-2: 스킬 MP 소모 성장 M(L) (growth.js 와 같은 식, growth.js 가 mana.js 를 불러 쓰므로 여기서는 상수만 맞춰 계산). lv 를 안 주면 Lv1 (기존 값) */
const MP_GROWTH=0.08,lvOf=L=>{L=Number(L);if(!isFinite(L))return 1;return Math.max(1,Math.min(50,Math.floor(L)))};
const mpMult=L=>1+MP_GROWTH*(lvOf(L)-1);

const enabled=c=>{c=c||RU.cfg();return c.u.classMp!=null&&c.u.skillMp!=null};
function maxMp(cls,c){c=c||RU.cfg();return c.u.classMp&&c.u.classMp[cls]!=null?c.u.classMp[cls]:null}
/* 스킬 필요 MP: 보조는 언제나 0, 나머지는 미정이면 null. Phase 28.7-2: Math.round(기본 MP × M(lv)) */
function baseCost(skill,c){c=c||RU.cfg();if(skill.cat==='sub')return 0;return c.u.skillMp&&c.u.skillMp[skill.cat]!=null?c.u.skillMp[skill.cat]:null}
function cost(skill,c,lv){const b=baseCost(skill,c);if(!b)return b;return Math.round(b*mpMult(lv))}
/* 쓸 수 있나: 마나가 꺼져 있으면 언제나 가능 (pending 1·2) */
function canUse(mp,skill,c,lv){c=c||RU.cfg();const k=cost(skill,c,lv);if(skill.cat==='sub')return {ok:true,cost:0};
 if(!enabled(c))return {ok:true,cost:null,off:true,pending:[1,2]};if(mp==null||mp<k)return {ok:false,why:'mana',cost:k,mp};return {ok:true,cost:k}}
/* 결과별 소모량. outcome: 'success'|'weak'|'fail' */
function spend(skill,outcome,c,pend,lv,k0){c=c||RU.cfg();const k=k0!=null?k0:cost(skill,c,lv);if(!k)return 0;   // k0: 6차 시험 연동 (할인된 비용, 없으면 기존과 같음)
 const pct=c.manaPct[outcome];if(pct==null)throw new Error('outcome '+outcome);if(pct===1)return k;
 const v=k*pct;if(Number.isInteger(v))return v;
 const how=RU.undecided(c,'halfRound',pend);return how==='floor'?Math.floor(v):how==='round'?Math.round(v):Math.ceil(v)}
/* 실제로 빼기: 음수가 되지 않게 */
const apply=(mp,amt)=>Math.max(0,mp-amt);

const API={enabled,maxMp,baseCost,cost,canUse,spend,apply,mpMult,MP_GROWTH};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MANA=API;
})(typeof window!=='undefined'?window:globalThis);
