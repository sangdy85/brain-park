/* 두뇌 RPG (Phase 26) · 몬스터 동시 공격 + 타이밍 방어 계산 (화면과 분리된 순수 로직)
   - 살아 있는 몬스터가 한 번에 공격하고, 플레이어는 타이밍 방어를 한 번 한다 (명세 15)
   - 결빙된 몬스터·처치된 몬스터는 빠진다
   - 방어 6단계: 실패 100% · 약간 80% · 일반 60% · 적당 40% · 성공 20% · 완전 회피 0% (명세 16.1)
   - 방어 적용 전 피해 = max(0, 몬스터 공격력 - 방어력), 최종 = round(그 값 × 받는 비율), 완전 회피는 언제나 0 (명세 16.3)
   - 판정은 입력한 "시각"으로 포인터 위치를 계산해서 정한다 → 화면 프레임 속도와 상관없다 (명세 16.2)
   미정: 게이지 속도(4)·판정 구간 크기(5)·다수 몬스터 방어력 차감 방식(6)·최소 피해 1(7) */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RU=isNode?require('./rules.js'):root.BP2.RULES;
const TIER_IDS=RU.CONFIRMED.defense.map(t=>t[0]);
const ratio=id=>RU.tierOf(id)[2];
const tierName=id=>RU.tierOf(id)[1];

/* 게이지 설정이 다 있어야 방어 게이지를 쓴다 (운영에서 미정이면 꺼짐 → 방어 실패와 같은 100%) */
const gaugeReady=c=>{c=c||RU.cfg();return c.u.gaugeSpeed!=null&&c.u.gaugeZones!=null};
/* 포인터 위치 (0~1): 왼쪽 끝에서 출발해 왕복. ms = 게이지가 시작된 뒤 지난 시간 */
function pointerPos(ms,cps){const ph=(Math.max(0,ms)/1000*cps*2)%2;return ph<=1?ph:2-ph}
/* 몬스터 레벨에 따른 속도·구간 (레벨 1 기준, 높을수록 빠르고 좁게. 모바일을 위해 최소 반폭 유지) */
/* 2026-12-18 사용자 요청: 8세 이하는 방어 게이지를 조금 더 느리게 (속도 × 0.85). 9세 이상·구간 크기·피해는 그대로. 나이를 주는 화면(v3 전투)만 적용 */
const YOUNG_AGE=8,YOUNG_SPEED=.85;
const ageSpeed=age=>Number.isFinite(+age)&&age!=null&&+age<=YOUNG_AGE?YOUNG_SPEED:1;
function gaugeFor(lv,c,o){c=c||RU.cfg();if(!gaugeReady(c))return null;const sp=c.u.gaugeSpeed,z=c.u.gaugeZones,L=Math.max(0,(lv||1)-1);
 const shrink=Math.max(.3,1-(z.perLevel||0)*L),half={};
 for(const id of TIER_IDS)if(id!=='fail')half[id]=Math.max(z.minHalf||0,z.half[id]*shrink);
 // 바깥 구간이 안쪽 구간보다 좁아지지 않게
 let prev=0;for(const id of ['evade','great','good','normal','slight']){half[id]=Math.max(half[id],prev+.005);prev=half[id]}
 return {cps:sp.cps*(1+(sp.perLevel||0)*L)*ageSpeed(o&&o.age),windowMs:sp.windowMs,half,minPx:z.minPx||28}}
/* 화면 폭에 맞춰 너무 좁은 구간 넓히기 (모바일에서 손가락으로 누를 수 있게: 가장 좁은 구간도 minPx 이상) */
function widenForPx(g,widthPx,minPx){if(!g||!widthPx)return g;const m=(minPx||28)/2/widthPx,half={};let prev=0;
 for(const id of ['evade','great','good','normal','slight']){half[id]=Math.max(g.half[id],m,prev+.005);prev=half[id]}return Object.assign({},g,{half})}
/* 위치 → 방어 단계: 가운데(0.5)에 가까울수록 좋다 */
function judge(pos,g){const d=Math.abs(pos-.5);for(const id of ['evade','great','good','normal','slight'])if(d<=g.half[id])return id;return 'fail'}

/* 방어 한 번 (입력 1번만, 시간 초과 = 실패). now 는 입력 이벤트의 시각을 그대로 넘긴다 */
/* Phase 27.7 (사용자 확정: 방어 게이지 일시정지 적용): pause(t)·resume(t) — 멈춘 동안 시간·입력·판정 정지, 재개하면 멈춘 시간만큼 시작 시각(t0)을 뒤로 민다.
   막대 위치 = pointerPos(t - t0) 라서 같은 자리에서 이어지고, 남은 제한 시간도 그대로 (총 방어 가능 시간이 늘지 않음). 중복 pause·resume 무시, 끝난 뒤 재개 없음.
   elapsed(t): 지금까지 흐른 게이지 시간 (멈춘 시간 제외). opt.elapsed 로 만들면 그 위치·남은 시간에서 시작 (강제 종료 복구) */
function createSession(g,t0,opt){opt=opt||{};let hold=null;const s={g,t0:t0-(opt.elapsed>0?Math.min(opt.elapsed,g.windowMs):0),result:null,pos:null,at:null,presses:0,paused:false,pausedMs:0,pauses:0,
 press(t){if(s.paused)return null;s.presses++;if(s.result)return null;if(t-s.t0>=g.windowMs){s.result='fail';s.timeout=true;return s.result}
  s.at=t;s.pos=pointerPos(t-s.t0,g.cps);s.result=judge(s.pos,g);return s.result},
 tick(t){if(s.paused)return s.result;if(!s.result&&t-s.t0>=g.windowMs){s.result='fail';s.timeout=true}return s.result},
 pause(t){if(s.paused||s.result)return false;hold=t;s.paused=true;s.pauses++;return true},
 resume(t){if(!s.paused)return false;const d=Math.max(0,t-hold);s.paused=false;hold=null;if(s.result)return false;s.t0+=d;s.pausedMs+=d;return true},
 elapsed(t){return Math.max(0,Math.min(g.windowMs,(s.paused?hold:t)-s.t0))},
 posAt(t){return pointerPos(s.elapsed(t),g.cps)}};return s}

/* 몬스터 공격 피해 계산
   attacks: 이번 턴에 공격하는 몬스터의 공격력 목록, def: 장비 방어력, tier: 방어 결과
   방어력 차감 방식(6)이 미정이면 앞서 제안된 '합산 후 1번 차감'을 쓴다. 방어력이 0이면 두 방식이 같아서 미정 표시를 하지 않는다 */
function monsterDamage(attacks,def,tier,c,pend){c=c||RU.cfg();pend=pend||new Set();def=def||0;
 if(!TIER_IDS.includes(tier))tier='fail';
 const sum=attacks.reduce((a,b)=>a+b,0);let pre;
 const how=def>0&&attacks.length>1?RU.undecided(c,'multiDefense',pend):(c.u.multiDefense||'sumThenDef');
 pre=how==='perMonster'?attacks.reduce((a,x)=>a+Math.max(0,x-def),0):Math.max(0,sum-def);
 const rt=ratio(tier);let dmg=tier==='evade'?0:Math.round(pre*rt);
 if(tier!=='evade'&&tier!=='fail'&&pre>0){const min1=RU.undecided(c,'minHit1',pend);if(min1)dmg=Math.max(1,dmg)}
 return {sum,def,pre,tier,ratio:rt,dmg,pending:pend}}

const API={TIER_IDS,ratio,tierName,gaugeReady,pointerPos,gaugeFor,ageSpeed,YOUNG_AGE,YOUNG_SPEED,widenForPx,judge,createSession,monsterDamage};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).DEF=API;
})(typeof window!=='undefined'?window:globalThis);
