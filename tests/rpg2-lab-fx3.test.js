// 5차 추가: 효과 통합 계층 (lab-fx3.js) — 초필살기·장비 특수·회복 장부·MP 무료/할인·수명 관리·남용 점검. 합성 정책·합성 문장 (원본은 V12_SRC·V3_SRC 로만, 결과는 FX3_OUT)
'use strict';
const {check,done}=require('./_util');const fs=require('fs');
const F=require('../rpg2/lab-fx2.js'),X=require('../rpg2/lab-fx3.js');
// 합성 정책 (회복 v3 와 같은 모양, 다른 값)
const V3={version:'syn',policy:{basis:'entry_max_snapshot',passive:{hp:{battle:.1,chapter:.2},mp:{battle:.1,chapter:.2}},total:{hp:{battle:.4,chapter:.7},mp:{battle:.2,chapter:.35}},
 mp_free:{eligible:'successful_paid_attack',per_skill_roll:1,battle_count:1,chapter_count:2,stacked_chance_cap:.3},mp_discount_cap:.6,no_recovery_on_loss:true,victory_once_per_encounter:true,persist_on_resume:true,
 event_based_passive:'maximum_single_qualifying_event_per_source_per_battle_not_sum',equipment_roll_pct_range:[2,6]}};
const P=X.policyFromV3(V3);check(P.total.hp.battle===.4&&P.mpFree.chanceCap===.3&&P.mpDiscountCap===.6&&P.status==='test','정책은 파일에서 읽음 (시험)');
let thrown=false;try{X.policyFromV3({})}catch(e){thrown=true}check(thrown,'정책 없음 → 오류 (기본값 만들지 않음)');
// 초필살기 문장
const S1=X.classifySuper('최대HP 11% 보호막 2턴, 받는 피해 -13% 2턴');check(S1.status==='parsed'&&S1.effects.map(e=>e.type).join()==='shield,takenPct'&&S1.effects[1].dur===2,'초필살기: 보호막 + 지속 피해 감소');
const S2=X.classifySuper('룬 전부 소비 1당 +9% 피해');check(S2.status==='unsupported'&&/자원/.test(S2.unsupported[0].why),'직업 자원 소비 → unsupported 보존');
const S3=X.classifySuper('HP 25% 이하 피해 +20%, 실제 피해 15% 회복');check(S3.status==='parsed'&&S3.effects[0].cond.hpBelow===25&&S3.effects[1].type==='directHealFromDmg','조건부 피해 + 피해 비례 회복');
const S4=X.classifySuper('MP 40% 이상 +18% 피해; 성공 적중 시 전투 승리 후 최대MP 4% 회복(전투 1회)');check(S4.status==='parsed'&&S4.effects[1].type==='postWinHeal','세미콜론 절');
check(X.classifySuper('화상 40%, 2턴 실제 피해 8%/턴, 주 대상').status==='unsupported','화상 체계 없음 → unsupported');
// 조건부 (초필살기 활성 + HP 조건)
const sup={id:'sup:a',kind:'super',effects:S3.effects,life:{dur:2,cd:0,maxStack:1}};
check(X.mods([sup],{active:new Set(['sup:a']),hpPct:20}).dmgPct===20&&X.mods([sup],{active:new Set(['sup:a']),hpPct:60}).dmgPct===0&&X.mods([sup],{hpPct:10}).dmgPct===0,'HP 조건·활성일 때만');
// 장비 특수
const eq=X.equipGroup('u1',{effect:'HP 자동회복',roll:4});check(eq.status==='parsed'&&eq.effects[0].type==='winRegen','장비 HP 자동회복 (승리 뒤, 아이템 롤 %)');
const eqA=X.equipGroup('u2',{effect:'자동 HP/MP 흡수'});check(eqA.status==='partial'&&eqA.unsupported[0].why.includes('비율'),'흡수 비율 없음 → partial (값 만들지 않음)');
check(X.equipGroup('u3',{effect:'번개 소환'}).status==='unsupported','목록에 없는 장비 효과 → unsupported');
const my=X.mythicGroups(null);check(my.groups.length===0&&/없음/.test(my.missing),'신화 정책 파일 없음 → 빈 목록 + 사유');
const my2=X.mythicGroups({specials:[{id:'m1',text:'크리 +5%p'},{id:'m2',text:'알 수 없는 신화 힘'}]});check(my2.groups[0].status==='parsed'&&my2.groups[1].status==='unsupported','신화 특수: 같은 분류기 재사용, 모르는 효과는 unsupported');
check(X.mods(my2.groups,{}).critPp===5,'신화 특수는 상시 보정으로 합산 (시험)');
// 수명: 재사용 대기·중첩·같은 판정 멱등
const L=X.lifeNew(),g={id:'sp1',life:{dur:2,cd:3,maxStack:1}};
check(X.lifeUse(L,g,5).ok&&X.lifeUse(L,g,5).replay&&X.lifeUse(L,g,6).why==='cooldown','같은 판정 다시 → 같은 결과(replay), 다음 판정은 대기');
X.lifeTick(L,6);check(!X.lifeTick(L,6),'같은 판정 턴 끝 두 번 → 한 번만');X.lifeTick(L,7);check(!X.lifeActive(L).has('sp1'),'지속 2턴 뒤 꺼짐');X.lifeTick(L,8);check(X.lifeUse(L,g,9).ok,'대기 3턴 뒤 다시');
const gs={id:'st',life:{dur:9,cd:0,maxStack:3}};const L2=X.lifeNew();[1,2,3,4].forEach(k=>X.lifeUse(L2,gs,k));check(L2.on.st.stack===3,'중첩 상한 3');
// MP 할인 상한·0 MP 방지 (상한<1)
let c=X.mpCost(10,[-30,-25,-20],P);check(c.cost===4&&c.capped&&c.disc===.6,'할인 합 75% → 상한 60% → 4 '+JSON.stringify(c));
check(X.mpCost(1,[-90],P).cost===1,'1 MP 스킬 할인 → 올림 1 (0 MP 반복 없음)');check(X.mpCost(0,[-50],P).cost===0,'무료 스킬은 그대로 0');
// 무료 발동: 유료 성공만, 전투 1·챕터 2, 확률 합 상한, 판정 멱등
const B={};const r0=()=>0;
check(X.mpFree(B,[50],P,{n:1,paid:false,success:true},r0).why==='not-eligible'&&X.mpFree(B,[50],P,{n:2,paid:true,success:false},r0).why==='not-eligible','무료 발동: 유료 성공 공격만');
const f3=X.mpFree(B,[20,20,20],P,{n:3,paid:true,success:true},()=>0.29);check(f3.free&&f3.p===.3,'확률 합 60% → 상한 30%');
check(X.mpFree(B,[90],P,{n:3,paid:true,success:true},()=>0.99).free===true,'같은 판정 다시 굴려도 첫 결과 (새로고침 중복 없음)');
check(X.mpFree(B,[90],P,{n:4,paid:true,success:true},r0).why==='battle-limit','전투당 1회');
const B2={chFree:B.chFree};check(X.mpFree(B2,[90],P,{n:1,paid:true,success:true},r0).free&&X.mpFree({chFree:2},[90],P,{n:1,paid:true,success:true},r0).why==='chapter-limit','다음 전투 1회 더, 챕터 2회 한도');
// 회복 장부
const Lg=X.ledgerNew('ch1');X.ledgerEnter(Lg,'e1',{maxHp:100,maxMp:50});
let s=X.ledgerSettle(Lg,'e1',{won:true,cur:{hp:10,mp:0},items:[{src:'eq',res:'hp',amount:30,budget:'passive',event:true},{src:'eq',res:'hp',amount:50,budget:'passive',event:true},{src:'job',res:'hp',amount:50,budget:'total'}]},P);
check(s.hp===10+30,'자동 하위 한도 10 + 총한도 남은 30 (이벤트형 출처는 가장 큰 1건만) '+JSON.stringify(s));
check(X.ledgerSettle(Lg,'e1',{won:true,cur:{hp:10,mp:0},items:[{src:'x',res:'hp',amount:99,budget:'total'}]},P).replay===true&&Lg.ch.hp===40,'같은 전투 두 번 정산 → 첫 결과 그대로, 챕터 누계 변화 없음');
X.ledgerEnter(Lg,'e2',{maxHp:100,maxMp:50});s=X.ledgerSettle(Lg,'e2',{won:true,cur:{hp:0,mp:0},items:[{src:'a',res:'hp',amount:100,budget:'total'}]},P);check(s.hp===30&&Lg.ch.hp===70,'챕터 총한도 70 → 두 번째 전투 30');
X.ledgerEnter(Lg,'e3',{maxHp:100,maxMp:50});check(X.ledgerSettle(Lg,'e3',{won:false,cur:{hp:0,mp:0},items:[{src:'a',res:'hp',amount:100,budget:'total'}]},P).hp===0,'패배 → 회복 없음');
X.ledgerChapter(Lg,'ch2');X.ledgerEnter(Lg,'e4',{maxHp:100,maxMp:50});check(X.ledgerSettle(Lg,'e4',{won:true,cur:{hp:95,mp:0},items:[{src:'a',res:'hp',amount:100,budget:'total'}]},P).hp===5,'실제 회복량만 (최대치까지 5)');
// 장비 교체: 입장 스냅숏 유지
X.ledgerEnter(Lg,'e5',{maxHp:100,maxMp:50});X.ledgerEnter(Lg,'e5',{maxHp:500,maxMp:500});check(Lg.enc.e5.snap.maxHp===100,'전투 중 장비 교체·복구 재입장 → 입장 최대치 그대로');
check(X.ledgerSettle(Lg,'e5',{won:true,cur:{hp:0,mp:0},items:[{src:'a',res:'hp',amount:400,budget:'total'}]},P).hp===40,'한도는 입장 최대치 기준 (교체로 회복 늘지 않음)');
// 전투 중 직접 회복 (피해 비례)
X.ledgerChapter(Lg,'ch3');X.ledgerEnter(Lg,'e6',{maxHp:100,maxMp:50});const d1=X.ledgerDirect(Lg,'e6','hp',25,10,P),d2=X.ledgerDirect(Lg,'e6','hp',25,35,P);check(d1===25&&d2===15,'직접 회복도 전투 총한도 40 공유 (25 + 15) '+d1+'/'+d2);
// 승리 요청 만들기
const items=X.winItems([eq,{id:'cr',kind:'equip',effects:[{type:'critTakenHeal',p:100,pct:50}]}],{maxHp:200,maxMp:50,critTaken:[10,30]},()=>0);
check(items.length===2&&items[0].amount===8&&items[1].amount===15,'장비 자동회복 4% = 8, 피격 크리 회복은 가장 큰 1건 30×50% = 15');
// 남용 점검
const groups=[{id:'a',kind:'passive',effects:F.classify('MP 비용 -40%(올림)').effects},{id:'b',kind:'passive',effects:F.classify('MP 비용 -40%(올림)').effects},{id:'c',kind:'passive',effects:F.classify('회피 +30%p').effects},{id:'d',kind:'super',effects:X.classifySuper('다음 피격 회피 +25%p 1회').effects}];
const au=X.audit(groups,P);const k=x=>au.findings.find(f=>f.k===x);check(!k('mp-zero').risk&&k('evade').risk&&/55/.test(k('evade').detail),'할인 80%는 상한으로 막힘, 회피 합 55%p 위험 표시 '+JSON.stringify(au.findings.map(f=>f.k+':'+f.risk)));
// 추가 피해 깊이 1: onSuccess 는 성공 공격 1회 입력으로만 불리고 추가 피해 결과를 다시 넣는 경로가 없음
const g2=[{id:'x',kind:'passive',effects:F.classify('성공 공격 100% 확률 총 피해 10% 추가').effects}];const o=F.onSuccess(g2,{},()=>0,{});check(o.extraPct===10&&o.rolls.length===1,'확률 추가 피해 100% 여도 공격 1회당 1번 (연쇄 없음)');
// 원본 (선택)
if(process.env.V12_SRC&&process.env.V3_SRC&&fs.existsSync(process.env.V12_SRC)&&fs.existsSync(process.env.V3_SRC)){const V=require('../rpg2/lab-v12.js');const C=V.convert(JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8')));
 const rep=X.superReport(C);const RP=X.policyFromV3(JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8')));check(rep.total===32,'원본 초필살기 32개 '+JSON.stringify(rep.byStatus));
 if(process.env.FX3_OUT)fs.writeFileSync(process.env.FX3_OUT,JSON.stringify({note:'원본 v12 초필살기 효과 분류 + 회복 v3 시험 정책 (실행 때 읽음)',supers:rep,policy:RP},null,1))}
done('효과 통합 계층 (lab-fx3)')
