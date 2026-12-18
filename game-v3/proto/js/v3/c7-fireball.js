/* 마법사 주 스킬 파이어볼 자세 = 공식 원화 6칸 (사용자 선택 2026-12-17 "파이어볼은 이게 제일 좋은듯": 비교 시트 2번째 줄, 공식 대기 c5.ready ×3 → 공식 공격 c5.strike ×3).
   이전 2차 그림(c7.mage.fb1~6)과 이 파일의 이전 판은 work/fireball/bak-v2 에 백업.
   몸 그림만 바꿈 + 불씨 모으는 자리·화염탄 출발점을 손 위 → 지팡이 수정(K.tip)으로. 타임라인(acx-sk-mage.js fireballBuild)의 효과음·타격 시점·피해 판정은 그대로.
   ?c7=0 또는 ?fb=0 이면 이전 연출. 강화 파이어볼·메테오는 c7-bigfire.js */
(function(g){if(/[?&](c7|fb)=0/.test(location.search))return;
const C7=g.C7;if(!C7||!C7.MAP||!C7.HOOK||!g.CP)return;const CP=g.CP;
const set=(H,n)=>{if(H&&H.pose&&g.CP_ART['cp.hero.mage.'+n]){H.pose(n);(C7.log||[]).push([Math.round(CP.clock.t),'mage',n])}};
/* 파이어볼 도중에만: 손 위치(K.handR) 대신 지팡이 수정 위치를 돌려줌 → 불씨·화염구가 수정에서 모이고 거기서 발사 */
let on=null;
function hookHand(){const X=g.ACX;if(!X||!X.K||X.K.__fbTip)return;const K=X.K,h0=K.handR;K.handR=H=>{if(on&&H===on){const p=K.tip(H);return {x:p.x,y:p.y+24}}return h0(H)};K.__fbTip=1}
/* 2026-12-18 05:11Z 사용자 "스킬 쓸 때는 기본 무기" → 파이어볼은 기본 공격과 같은 c5 그림을 쓰므로 스킬 전용 키(c7fbready·c7fbstrike, 같은 그림·같은 발 위치)로 나눠 무기 등급이 붙지 않게 함. 이전 판 work/c11/c7-fireball.before-c11.js */
(()=>{const A=g.CP_ART,Ft=g.CP_FOOT||{},C6=g.C6_GEAR;for(const [n,src] of [['c7fbready','c5ready'],['c7fbstrike','c5strike']]){const k='cp.hero.mage.'+n,s='cp.hero.mage.'+src,a=A[s];if(!a)continue;
 const b=(C6&&C6.base)?C6.base(s):a.f;const c=Object.assign({},a,{f:b});delete c._c6b;delete c._c6v;delete c._c6o;A[k]=c;if(g.V31_ART){const v=g.V31_ART[s];g.V31_ART[k]=Object.assign({},v||c,{f:b});delete g.V31_ART[k]._c6b;delete g.V31_ART[k]._c6v;delete g.V31_ART[k]._c6o}
 if(Ft[s])Ft[k]=Ft[s];if(g.CP&&g.CP.FOOT&&g.CP.FOOT[s])g.CP.FOOT[k]=g.CP.FOOT[s];if(g.CP_FACE&&g.CP_FACE[s])g.CP_FACE[k]=g.CP_FACE[s];if(g.CP&&g.CP.FACE&&g.CP.FACE[s])g.CP.FACE[k]=g.CP.FACE[s]}})();
C7.MAP.mage_fireball={palmUp:'c7fbready',throw:'c7fbstrike',idle:'c7fbready'};
C7.HOOK.mage_fireball={
 '손바닥 올림':(T,f)=>{hookHand();const H=on=T.hero;CP.wait(2500).then(()=>{if(on===H)on=null});f();set(H,'c7fbready')},
 '던지기 예비(뒤로 젖힘)':(T,f)=>{f();set(T.hero,'c7fbready')},
 '던지기':(T,f)=>{const r=f();set(T.hero,'c7fbstrike');return r},
 '마무리':(T,f)=>{f();on=null;set(T.hero,'c7fbready')}};
g.C7_FB={official:true};})(self);
