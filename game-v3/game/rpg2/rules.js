/* 두뇌 RPG (Phase 26) · 전투 규칙 설정
   - CONFIRMED : 사용자가 확정한 규칙 (Phase 26 지시서 4~20). 운영(실제 플레이)에 그대로 쓴다.
   - UNDECIDED : 지시서 23의 원래 19개 미정 항목. LIVE_VALUES에서 활성화한 값 외에는 null 이다.
                 확정된 번호: 7·16 (28.7-2), 12~15 (2026-12-10, 성장 규칙은 growth.js 단일 기준). 번호는 기존 보고서와 맞추려고 그대로 둔다.
                 null 인 값이 필요한 기능은 아래 FALLBACK 동작만 하고, 결과에 미정 번호(pending)를 남긴다.
   - TEST_VALUES : 테스트 전용 값 (지시서 8.3의 제안값 + 테스트용 게이지 값). 운영 기본값이 아니다.
                 테스트 코드나 #rpg2test 주소로 들어온 테스트 화면에서만 켠다.
   운영 조정값은 LIVE_VALUES에서 관리한다. */
(function(root){
'use strict';

/* ---------- 확정 규칙 ---------- */
const CONFIRMED=Object.freeze({
 // 6 스킬 분류별 최대 장착 1개, 합계 4개
 equipLimit:{sub:1,main:1,power:1,ult:1},maxEquip:4,
 // 6 신규 캐릭터는 자기 직업 보조 스킬 하나만 보유
 starter:{mage:'mage_missile',archer:'archer_shot',sword:'sword_slash',tao:'tao_ki'},
 // 17 분류별 미니게임 (분류 안에서 같은 확률로 무작위)
 games:{sub:['memory','numseq'],main:['arith','pattern','balance'],power:['shapefit','tangram'],ult:['rulefind']},
 // 9 성공 시 크리티컬 10% (크리 있는 스킬만), 실패 시 약한 공격 25% / 불발 75%
 crit:.1,failWeak:.25,
 // 9 약한 공격: 정상 피해의 20%, 반올림, 최소 1, 크리·특수 효과 없음
 weak:{pct:.2,min:1},
 // 8.2 결과별 마나 소모 비율
 manaPct:{success:1,weak:.5,fail:.5},
 // 12 무기 공격력 적용 배율 (스킬 데이터의 wmult 가 있으면 그 값을 먼저 쓴다)
 weaponMult:{sub:1,main:1.2,power:1.5,ult:2},
 // 11 화살 비: 살아 있는 몬스터 수별 화살 수·발당 적중률
 rain:{arrows:{1:[5,7],2:[6,8],3:[7,9]},hit:{1:.7,2:.6,3:.5}},
 // 7.2 프로즌 미사일 결빙: 정상 공격 성공 시 50%, 다음 몬스터 공격 턴 1번 쉼
 freeze:{p:.5,turns:1},
 // 16.1 방어 6단계 (받는 피해 비율)
 defense:[['fail','방어 실패',1],['slight','약간 방어',.8],['normal','일반 방어',.6],['good','적당한 방어',.4],['great','방어 성공',.2],['evade','완전 회피',0]],
 // 16.4 직업별 방어·완전 회피 연출
 defenseFx:{mage:['마법 보호막','순간이동'],archer:['활로 막기','뒤로 회피'],sword:['검으로 막기','옆으로 회피'],tao:['기공 보호막','잔상 회피']},
 // 19 회복 (반올림, 최대치 초과 없음)
 recover:{win:{hp:.1,mp:.1},kingdom:{hp:1,mp:1}},
 // 18.8 규칙에 맞는 그림 찾기 제한 시간
 rulefindMs:{6:20000,7:18000,8:15000,9:12000,10:10000}});

/* ---------- 미정 19개 (지시서 23 순서) ---------- */
const PENDING=[
 [1,'직업별 기본 MP','classMp'],[2,'스킬별 MP 소모량','skillMp'],[3,'홀수 MP의 50% 차감 처리','halfRound'],
 [4,'방어 게이지 이동 속도','gaugeSpeed'],[5,'방어 단계별 판정 영역 크기','gaugeZones'],[6,'다수 몬스터 공격 시 방어력 차감 방식','multiDefense'],
 [7,'회피 외 방어의 최소 피해 1 적용','minHit1'],[8,'다단·광역 약한 공격의 피해 배분','weakMulti'],[9,'광역 스킬의 난수·대상별 계산','aoeRoll'],
 [10,'화살 비의 대상별 화살 배분','rainSplit'],[11,'섬광검의 다수 대상 처리 범위','flashScope'],[12,'캐릭터 최대 레벨','maxLevel'],
 [13,'레벨별 필요 경험치 증가폭','expCurve'],[14,'직업별 레벨업 능력치','levelStats'],[15,'레벨업 시 전체 회복 여부','levelHeal'],
 [16,'스킬 드롭 확률·중복 획득 처리','skillDrop'],[17,'장비별 명칭·능력치','equipDefs'],[18,'왕국 건설 비용·자원 종류','kingdomCost'],
 [19,'전투 패배 시 보상·사망 처리','defeat']];
const UNDECIDED=Object.freeze(Object.fromEntries(PENDING.map(([,,k])=>[k,null])));
/* 12~15번 확정 항목이 가리키는 growth.js 기준 (값이 아니라 출처. 숫자·식은 growth.js 에서만 읽는다) */
const GROWTH_REF=Object.freeze({
 maxLevel:Object.freeze({src:'growth.js',key:'MAX_LEVEL',confirmed:'2026-12-10'}),
 expCurve:Object.freeze({src:'growth.js',key:'expToNext',confirmed:'2026-12-10'}),
 levelStats:Object.freeze({src:'growth.js',key:'baseHp/baseMp',confirmed:'2026-12-10'}),
 levelHeal:Object.freeze({src:'growth.js',key:'syncLevel',confirmed:'2026-12-10'})});
// Phase 26.1 초기 플레이 밸런스. MP는 제안값, 게이지는 난이도 상향 조정값.
// 나머지 미확정 규칙은 null 유지. 번호는 기존 보고서와 호환되도록 보존.
const LIVE_VALUES=Object.freeze({
 classMp:{mage:50,archer:30,sword:25,tao:40},
 skillMp:{sub:0,main:5,power:10,ult:20},halfRound:'ceil',
 gaugeSpeed:{cps:.7,windowMs:4000,perLevel:.10},
 gaugeZones:{half:{evade:.025,great:.055,good:.11,normal:.21,slight:.33},perLevel:.06,minHalf:.018,minPx:12},
 // Phase 28.7-2 사용자 확정 (2026-12-10): 몬스터 최소 피해는 기존 방어력 계산 유지 — 최소 피해 1·10% 규칙 없음 (7번 확정)
 minHit1:false,
 // Phase 28.7-2 사용자 확정: 스킬 드롭 확률·중복 처리 (16번 확정, 표는 data.js SKILL_DROP)
 skillDrop:'confirmed-28.7-2',
 // 2026-12-10 사용자 확정 12~15번: 실제 값과 계산식은 growth.js 가 단일 기준 (여기서 같은 식을 다시 구현하지 않는다)
 //  12 최대 레벨 50 · 13 EXP(L)=50+10(L-1)+(L-1)^2 · 14 g(L)=((L-1)/49)^0.8, 능력치=round(초기+(Lv50-초기)×g(L)) · 15 레벨업 시 최대 HP·MP 100% 회복
 maxLevel:GROWTH_REF.maxLevel,expCurve:GROWTH_REF.expCurve,levelStats:GROWTH_REF.levelStats,levelHeal:GROWTH_REF.levelHeal});

/* 미정 값이 필요할 때 엔진이 쓰는 동작 (확정 아님, 결과에 pending 번호가 붙는다)
   - Phase 25 에 있던 임시 동작을 확정 규칙과 부딪히지 않는 범위에서만 남겼다 */
const FALLBACK=Object.freeze({
 weakMulti:'perHit',      // 8  다단·광역 약한 공격: 맞은 타격마다 20%(최소 1)
 aoeRoll:'once',          // 9  광역: 피해를 한 번 굴리고 크리도 한 번, 대상마다 비율
 rainSplit:'roundRobin',  // 10 화살 비: 대상에게 차례로 (Phase 25 방식 임시 유지)
 flashScope:'single',     // 11 섬광검: 고른 대상 1명 (Phase 25 방식)
 multiDefense:'sumThenDef',// 6 앞서 제안된 방식: 공격력 합산 후 방어력 1번 차감 (장비 방어력이 0이면 두 방식 결과가 같다)
 minHit1:false,           // 7  계산식 그대로 (최소 1 강제 안 함)
 halfRound:'ceil'});      // 3  마나가 켜진 경우에만 쓰임

/* 테스트 전용 값: 8.3 제안값 + 테스트용 게이지 (운영 값 아님) */
const TEST_VALUES=Object.freeze({
 classMp:{mage:50,archer:30,sword:25,tao:40},
 skillMp:{sub:0,main:5,power:10,ult:20},
 halfRound:'ceil',
 // 게이지: 1초에 왕복 0.6번, 방어 기회 4초, 몬스터 레벨 1 오를 때마다 속도 +8%
 gaugeSpeed:{cps:.6,windowMs:4000,perLevel:.08},
 // 가운데(0.5)에서의 반폭. 레벨 1 오를 때마다 6%씩 좁아지고, 모바일에서도 누를 수 있게 최소 반폭 0.025
 gaugeZones:{half:{evade:.04,great:.09,good:.15,normal:.23,slight:.33},perLevel:.06,minHalf:.025},
 minHit1:false,skillDrop:'confirmed-28.7-2',   // Phase 28.7-2 확정 (운영 값과 같음)
 maxLevel:GROWTH_REF.maxLevel,expCurve:GROWTH_REF.expCurve,levelStats:GROWTH_REF.levelStats,levelHeal:GROWTH_REF.levelHeal});   // 12~15 확정 (운영 값과 같음)

let mode='live',allSkills=false;
/* 'test' 는 테스트 코드와 #rpg2test 테스트 화면에서만. opt.allSkills: 직업 스킬 전부를 보유한 것으로 (저장 안 함) */
function setMode(m,opt){mode=m==='test'?'test':'live';allSkills=mode==='test'&&!!(opt&&opt.allSkills);return mode}
/* 지금 쓰는 설정: 확정 + (운영: 미정 null | 테스트: 테스트 값). over 로 미정 값 일부를 바꿔 볼 수 있다 (테스트용) */
function cfg(over){const u=Object.assign({},UNDECIDED,LIVE_VALUES,mode==='test'?TEST_VALUES:{},over||{});return Object.assign({},CONFIRMED,{u,mode,testAllSkills:allSkills})}
/* 미정 값 읽기: 값이 있으면 그 값, 없으면 FALLBACK 과 pending 번호 */
const NO=Object.fromEntries(PENDING.map(([n,,k])=>[k,n]));
function undecided(c,key,pend){const v=c.u[key];if(v!=null)return v;if(pend)pend.add(NO[key]);return FALLBACK[key]}
const tierOf=id=>CONFIRMED.defense.find(t=>t[0]===id);

/* Phase 27.5-7: 신규 미니게임 15종 운영 출제 '활성화 의도'. 준비 상태(MG2.readiness)와 따로 둔다.
   MG2 모듈이 없어도 화면(ui.js)이 의도를 읽을 수 있게 규칙 모듈에 둔다 (MG2.LIVE 는 이 객체를 그대로 가리킨다). 승인 전까지 false */
const LIVE_MG2=Object.freeze({enabled:false});
const API={LIVE_MG2,GROWTH_REF,CONFIRMED,UNDECIDED,LIVE_VALUES,FALLBACK,TEST_VALUES,PENDING,NO,cfg,setMode,mode:()=>mode,undecided,tierOf};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else (root.BP2=root.BP2||{}).RULES=API;
})(typeof window!=='undefined'?window:globalThis);
