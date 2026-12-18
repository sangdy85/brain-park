/* 두뇌 RPG (Phase 28.7-1) · 캐릭터 성장 엔진 (화면과 분리된 순수 계산, Node·브라우저 공용)
   사용자 확정 정책 (Phase 28-1):
   - 최대 레벨 50. 능력치는 직업별 자동 성장, 초반 빠른 성장 곡선 g(L) = ((L-1)/49)^0.8
   - 최대 HP = round(Lv1 HP + (Lv50 HP - Lv1 HP) × g(L)), MP 도 같은 식 (중간 반올림 없음, Math.round 한 번)
   - 다음 레벨 필요 경험치 EXP(L) = 50 + 10(L-1) + (L-1)^2  (Lv1 → 2: 50)
   - 레벨업하면 바뀐 최대 HP·MP 기준으로 100% 회복. 한 번에 여러 레벨 가능, 초과 경험치는 이월, Lv50 을 넘지 않음
   - 1·2·3차 전직 가능 레벨 15·30·45 (상수만. 전직 기능은 이번 단계에서 만들지 않는다)
   - 저장의 exp 는 누적 경험치 그대로. '현재 레벨 경험치'는 파생값
   - 기본 능력치(base*)와 최종 능력치(final*: 장비·전직 효과 자리)를 나눈다. 지금은 보너스 0 */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const MANA=isNode?require('./mana.js'):root.BP2.MANA;
const MAX_LEVEL=50,JOB_LEVELS=Object.freeze([15,30,45]),FIRST_EXP=50,CURVE=0.8;
/* 직업별 기본 능력치 (장비·전직 제외): [Lv1, Lv50] */
const STATS=Object.freeze({
 mage:  Object.freeze({hp:[45,850], mp:[50,500]}),
 archer:Object.freeze({hp:[45,900], mp:[30,425]}),
 sword: Object.freeze({hp:[50,1000],mp:[25,400]}),
 tao:   Object.freeze({hp:[50,950], mp:[40,475]})});
/* 레벨 입력 정리: 숫자가 아니면 1, 소수는 내림, 1~50 */
function clampLevel(L){L=Number(L);if(!isFinite(L))return 1;L=Math.floor(L);return Math.max(1,Math.min(MAX_LEVEL,L))}
/* 경험치 입력 정리: 숫자가 아니거나 음수면 0, 소수는 내림 */
function cleanExp(e){e=Number(e);if(!isFinite(e)||e<0)return 0;return Math.floor(e)}
/* 레벨 L 에서 다음 레벨까지 필요 경험치. Lv50 이면 null (MAX) */
function expToNext(L){L=clampLevel(L);if(L>=MAX_LEVEL)return null;const k=L-1;return FIRST_EXP+10*k+k*k}
/* 레벨 L 에 도달하는 누적 경험치 (Lv1 = 0) */
const TOTAL=(()=>{const t=[0,0];for(let L=1;L<MAX_LEVEL;L++)t[L+1]=t[L]+expToNext(L);return Object.freeze(t)})();
function totalExpForLevel(L){return TOTAL[clampLevel(L)]}
/* 누적 경험치로 도달한 레벨 (최대 50) */
function levelFromTotalExp(exp){exp=cleanExp(exp);let L=1;while(L<MAX_LEVEL&&exp>=TOTAL[L+1])L++;return L}
/* 지금 레벨: 저장된 레벨을 낮추지 않는다 (경험치로 계산한 레벨과 저장 레벨 중 높은 쪽, 최대 50) */
function levelOf(d){return Math.max(clampLevel(d&&d.lv),levelFromTotalExp(d&&d.exp))}
/* 경험치 진행: {lv, cur(현재 레벨에서 쌓은 경험치), need(다음 레벨 필요, MAX 면 null), pct(0~1), max, total} */
function expProgress(totalExp,lv){const total=cleanExp(totalExp);const L=lv!=null?Math.max(clampLevel(lv),levelFromTotalExp(total)):levelFromTotalExp(total);
 const need=expToNext(L),cur=Math.max(0,total-TOTAL[L]);if(need==null)return {lv:L,cur,need:null,pct:1,max:true,total};
 return {lv:L,cur:Math.min(cur,need),need,pct:Math.max(0,Math.min(1,cur/need)),max:false,total}}
/* 성장률 */
function growth(L){L=clampLevel(L);return Math.pow((L-1)/(MAX_LEVEL-1),CURVE)}
function baseStat(cls,L,k){const s=STATS[cls];if(!s)return 0;const [a,b]=s[k];return Math.round(a+(b-a)*growth(L))}
const baseHp=(cls,L)=>baseStat(cls,L,'hp');
const baseMp=(cls,L)=>baseStat(cls,L,'mp');
/* 최종 능력치 = 기본 + 보너스 (장비·전직 자리, 지금 0). 마나가 꺼진 설정이면 MP 는 null (기존 '미정' 동작) */
/* 3차 시험 환경: 시험 저장(d.lab===true)에만 장비·전직 보너스 제공자를 쓴다. 운영 저장은 언제나 0 (기존과 같음) */
let bonusProvider=null;
function setBonusProvider(f){bonusProvider=typeof f==='function'?f:null}
function bonus(d,k){if(!bonusProvider||!d||d.lab!==true)return 0;const v=bonusProvider(d,k);return Number.isFinite(v)?Math.trunc(v):0}
function finalHp(d){if(!d||!d.cls||!STATS[d.cls])return 0;return baseHp(d.cls,levelOf(d))+bonus(d,'hp')}
function finalMp(d,c){if(!d||!d.cls||!STATS[d.cls])return null;if(MANA.maxMp(d.cls,c)==null)return null;return baseMp(d.cls,levelOf(d))+bonus(d,'mp')}
/* 레벨 맞추기: 누적 경험치로 도달한 레벨이 저장 레벨보다 높으면 레벨업.
   o.heal(기본 true): 레벨업하면 바뀐 최대 HP·MP 로 100% 회복. 돌려줌: null(변화 없음) 또는 {from,to,hp:[전 최대,새 최대],mp:[..],healed} */
function syncLevel(d,c,o){o=o||{};if(!d||!d.cls||!STATS[d.cls])return null;const from=clampLevel(d.lv),to=levelOf(d);
 if(to<=from)return null
 const hp0=baseHp(d.cls,from)+bonus(d,'hp'),mp0=MANA.maxMp(d.cls,c)==null?null:baseMp(d.cls,from)+bonus(d,'mp');
 d.lv=to;const hp1=finalHp(d),mp1=finalMp(d,c);const heal=o.heal!==false;
 if(heal){d.hp=hp1;d.mp=mp1}
 return {from,to,hp:[hp0,hp1],mp:[mp0,mp1],healed:heal}}
/* 경험치 얻기: 누적에 더하고 레벨 맞추기 (레벨업이면 완전 회복). 만렙 뒤에도 누적은 보존 (새 보상·만렙 경험치 시스템 없음) */
function gainExp(d,amount,c){d.exp=cleanExp(d.exp)+cleanExp(amount);return syncLevel(d,c)}
const isJobLevel=L=>JOB_LEVELS.includes(clampLevel(L));
/* Phase 28.7-2 (사용자 확정): 스킬 공격력 성장 S(L) = 1 + 0.16(L−1), MP 소모 성장 M(L) = 1 + 0.08(L−1). L 은 1~50 */
const SKILL_GROWTH=0.16,MP_GROWTH=0.08;
const skillMult=L=>1+SKILL_GROWTH*(clampLevel(L)-1);
const mpMult=L=>1+MP_GROWTH*(clampLevel(L)-1);
const API={setBonusProvider,MAX_LEVEL,maxLevel:MAX_LEVEL,JOB_LEVELS,FIRST_EXP,CURVE,STATS,clampLevel,cleanExp,expToNext,totalExpForLevel,levelFromTotalExp,levelOf,expProgress,growth,
 baseHp,baseMp,finalHp,finalMp,syncLevel,gainExp,isJobLevel,SKILL_GROWTH,MP_GROWTH,skillMult,mpMult};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).GROWTH=API;
})(typeof window!=='undefined'?window:globalThis);
