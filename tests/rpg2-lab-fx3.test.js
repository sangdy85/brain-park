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

// 신화 (합성 정책, 원본과 같은 모양·다른 값)
const MP={version:'syn',generation:{special_probability:.6,count_if_granted:1,drop_probability:null},slots:{
 weapon:[{id:'w1',trigger:'successful_primary_hit',stat:'actual_primary_damage_ratio',value_range:[.3,.3],proc_chance_range:[.1,.2]},{id:'w2',trigger:'successful_primary_hit',stat:'actual_primary_damage_ratio',value_range:[.6,.6],proc_chance_range:[.1,.1]},{id:'w3',trigger:'odd',stat:'thing',value_range:[1,1],proc_chance_range:null}],
 hat:[{id:'h1',trigger:'passive',stat:'mp_cost_discount',value_range:[.06,.12],proc_chance_range:null}],ring:[{id:'r1',trigger:'passive',stat:'mp_cost_discount',value_range:[.08,.08],proc_chance_range:null},{id:'r2',trigger:'successful_paid_attack',stat:'mp_free',value_range:[1,1],proc_chance_range:[.1,.3]}],
 bottom:[{id:'b1',trigger:'passive',stat:'damage_reduction',value_range:[.2,.2],proc_chance_range:null},{id:'b2',trigger:'incoming_hit',stat:'damage_reduction',value_range:[.25,.25],proc_chance_range:[1,1]},{id:'b3',trigger:'normal_evade_failed',stat:'extra_evade',value_range:[1,1],proc_chance_range:[.1,.1]}],
 shoes:[{id:'s1',trigger:'evade_success',stat:'next_hit_reduction',value_range:[.2,.2],proc_chance_range:[1,1]},{id:'s2',trigger:'passive',stat:'status_resist_add',value_range:[.15,.15],proc_chance_range:null}],
 gloves:[{id:'g1',trigger:'successful_primary_attack',stat:'defense_penetration',value_range:[.3,.3],proc_chance_range:[1,1]},{id:'g2',trigger:'passive',stat:'crit_chance_add',value_range:[.04,.04],proc_chance_range:null}]},
 new_proposed_rules:{mythic_cost_discount_soft_cap:.15,system_cost_discount_hard_cap:.4,cost_rounding:'ceil(...); minimum 1 if paid and not free',damage_reduction:'combine multiplicatively, equipment contribution capped at 35% per incoming hit',penetration:'additive, proposed total cap 45%; only primary target',status_resist:'mythic contribution cap +25 percentage points',free_mp:'total chance<=0.35'}};
const R=X.mythicRules(MP);check(R.discSoft===.15&&R.discHard===.4&&R.minPaid&&R.eqReduceCap===.35&&R.penCap===.45&&R.resistCap===25&&R.grant===.6&&R.drop===null,'신화 규칙은 정책 파일에서 읽음 '+JSON.stringify(R));
const rep=X.mythicReport(MP);check(rep.total===13&&rep.parsed===12&&rep.rows.find(r=>r.id==='w3').status==='unsupported','후보 분류, 모르는 trigger|stat → unsupported');
let thr=false;try{X.mythicRoll(MP,'weapon',()=>0)}catch(e){thr=true}check(thr,'신화 굴림은 시험 표시 없으면 거부 (실제 드롭 없음)');
const seqr=a=>{let i=0;return ()=>a[i++%a.length]};
check(X.mythicRoll(MP,'weapon',seqr([.7]),{test:true}).special===null,'부여 확률 60% 밖 → 특수 없음');
const ins=X.mythicRoll(MP,'weapon',seqr([.1,.0,.99,.99]),{test:true}).special;check(ins.id==='w1'&&ins.value===.3&&ins.p===.2,'후보 균등 → 정수 %p 포함 굴림 (발동 10~20 → 20) '+JSON.stringify(ins));
const myW=X.mythicGroup(MP,ins,'u9');check(myW.effects[0].type==='mythicEcho'&&myW.effects[0].p===.2,'굴림 결과 → 효과 묶음');
// 추가 피해: 턴당 1회, 생존 대상, 남은 HP 까지, 연쇄 없음
const est={};check(X.mythicEcho([myW],est,{turn:1,success:true,actual:50,targetHpLeft:8},()=>0)===8,'추가 피해 = min(floor(50×0.3)=15, 남은 HP 8)');
check(X.mythicEcho([myW],est,{turn:1,success:true,actual:50,targetHpLeft:99},()=>0)===8,'같은 턴 다시 → 첫 결과 (턴당 1회·새로고침 중복 없음)');
check(X.mythicEcho([myW],est,{turn:2,success:true,actual:50,targetHpLeft:0},()=>0)===0&&X.mythicEcho([myW],est,{turn:3,success:false,actual:50,targetHpLeft:9},()=>0)===0&&X.mythicEcho([myW],est,{turn:4,success:true,actual:50,targetHpLeft:99,fromProc:true},()=>0)===0,'죽은 대상·실패·추가 피해에서 다시 → 0');
// MP: 신화 소프트 상한·하드 상한·최소 1
const gD=[X.mythicGroup(MP,{slot:'hat',id:'h1',value:.12}),X.mythicGroup(MP,{slot:'ring',id:'r1',value:.08})];
let mc=X.mpCostMy(10,[-30],gD,R,false);check(mc.myRaw===.2&&mc.myCapped===.15&&mc.disc===.4&&mc.cost===6,'신화 할인 20% → 15%, 전체 45% → 하드 40% → 6 '+JSON.stringify(mc));
check(X.mpCostMy(1,[-90],gD,R,false).cost===1&&X.mpCostMy(10,[],gD,R,true).cost===0,'유료는 최소 1, 무료 발동만 0');
// 피해 감소: 곱, 장비 상한
const gR=[X.mythicGroup(MP,{slot:'bottom',id:'b1',value:.2}),X.mythicGroup(MP,{slot:'bottom',id:'b2',value:.25,p:1})];const red=X.eqReduce(gR,R,()=>0,{});check(Math.abs(red-.35)<1e-9,'0.8×0.75 → 40% 감소 → 장비 상한 35%');
// 그림자 걸음: 대기 1개
const gS=[X.mythicGroup(MP,{slot:'shoes',id:'s1',value:.2,p:1})];const sst={};check(X.shadowOnEvade(gS,sst,()=>0)&&!X.shadowOnEvade(gS,sst,()=>0)&&sst.shadow===.2,'그림자 걸음 대기 1개, 대기 중 갱신 없음');
X.eqReduce(gS,{eqReduceCap:null},()=>0,sst);check(!sst.shadow&&sst.shadowUsed===1,'다음 피해에 소비');
// 위기 회피·관통·저항
const gE=[X.mythicGroup(MP,{slot:'bottom',id:'b3',value:1,p:.1})];check(X.extraEvade(gE,{normalFailed:true,avoidable:true},()=>0.05)&&!X.extraEvade(gE,{normalFailed:false,avoidable:true},()=>0)&&!X.extraEvade(gE,{normalFailed:true,avoidable:false},()=>0),'위기 회피: 일반 회피 실패 + 피할 수 있는 공격만');
check(X.penTotal(30,[X.mythicGroup(MP,{slot:'gloves',id:'g1',value:.3,p:1})],R,()=>0,{success:true,primary:true})===45,'관통 30 + 30 → 상한 45');
check(X.resistMy([X.mythicGroup(MP,{slot:'shoes',id:'s2',value:.15}),X.mythicGroup(MP,{slot:'shoes',id:'s2',value:.15})],R)===25,'신화 저항 기여 상한 25%p');
check(X.freeChances([X.mythicGroup(MP,{slot:'ring',id:'r2',value:1,p:.3})])[0]===30,'신화 무료 발동 확률 → mpFree 합 상한으로');
check(X.mods([X.mythicGroup(MP,{slot:'gloves',id:'g2',value:.04})],{}).critPp===4,'신화 상시 크리 보정');
// 장비 잠금
const encL={};check(X.lockLoadout(encL,['a','b']).ok&&X.lockLoadout(encL,['b','a']).ok&&X.lockLoadout(encL,['a','c']).why==='loadout-locked','전투 안 장착 목록 고정');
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

// --- 최종 보완 ---
// 5. 챕터 입장 스냅숏 ↔ 전투 스냅숏 분리
const Lc=X.ledgerNew('c1',{maxHp:100,maxMp:50});X.ledgerEnter(Lc,'b1',{maxHp:200,maxMp:50});
const sc=X.ledgerSettle(Lc,'b1',{won:true,cur:{hp:0,mp:0},items:[{src:'a',res:'hp',amount:999,budget:'total'}]},P);
check(sc.hp===70&&Lc.chSnap.maxHp===100&&Lc.enc.b1.snap.maxHp===200,'전투 한도는 전투 입장 200×0.4=80, 챕터 한도는 챕터 입장 100×0.7=70 → 70 '+sc.hp);
X.ledgerEnter(Lc,'b2',{maxHp:500,maxMp:50});check(X.ledgerSettle(Lc,'b2',{won:true,cur:{hp:0,mp:0},items:[{src:'a',res:'hp',amount:999,budget:'total'}]},P).hp===0&&Lc.chSnap.maxHp===100,'챕터 중 최대 HP 가 늘어도 챕터 스냅숏 고정 (레벨업·장비)');
check(!X.ledgerChapter(Lc,'c1',{maxHp:999,maxMp:9})&&Lc.chSnap.maxHp===100,'같은 챕터 다시 입장 → 스냅숏 그대로');
// 6. 직접 회복 ↔ 승리 회복 중복 정산 방지
const Ld=X.ledgerNew('c2',{maxHp:100,maxMp:50});X.ledgerEnter(Ld,'d1',{maxHp:100,maxMp:50});
const k1=X.ledgerDirect(Ld,'d1','hp',12,20,P,7),k2=X.ledgerDirect(Ld,'d1','hp',12,20,P,7);check(k1===12&&k2===12&&Ld.enc.d1.b.hp===12,'같은 판정의 직접 회복 두 번 → 한 번만');
const sd=X.ledgerSettle(Ld,'d1',{won:true,cur:{hp:32,mp:0},items:[{src:'sup',res:'hp',amount:12,direct:true},{src:'eq',res:'hp',amount:3,budget:'passive',event:true}]},P);
check(sd.hp===3&&sd.detail[0].why==='direct-already-in-battle','승리 정산에 직접 회복을 다시 넣으면 0 (이미 전투 중 반영)');
check(X.ledgerDirect(Ld,'d1','hp',10,35,P,8)===0,'정산 뒤 직접 회복 없음');
// 7. 초필살기 효과별 지속·횟수
const SG=X.superGroups({supers:[{id:'k',cls:'s',job:'j',effect:'최대HP 10% 보호막 3턴, 받는 피해 -20% 2턴'},{id:'w',cls:'s',job:'j',effect:'다음 피격 회피 +20%p 1회'}]});
const Ls=X.lifeNew();X.lifeUse(Ls,SG[0],1);X.lifeTick(Ls,1);X.lifeTick(Ls,2);let v=X.lifeView(Ls,SG)[0].effects.map(e=>e.type).join();check(v==='shield','2턴 뒤 피해 감소 끝, 보호막 남음 ('+v+')');
X.lifeTick(Ls,3);check(!X.lifeActive(Ls).has(SG[0].id),'3턴 뒤 묶음 꺼짐');
X.lifeUse(Ls,SG[1],4);check(X.mods(SG,{active:X.lifeActive(Ls),life:Ls}).evadePp===20,'회피 1회 켜짐');check(X.lifeConsume(Ls,SG[1].id,0,5)&&!X.lifeConsume(Ls,SG[1].id,0,5),'피격 때 1회 소비 (같은 판정 중복 없음)');
check(X.mods(SG,{active:X.lifeActive(Ls),life:Ls}).evadePp===0,'소비 뒤 회피 0');
// 8. 무한 지속 JSON 저장·복구
const Li=X.lifeNew();X.lifeUse(Li,{id:'inf',life:{},effects:[{type:'atkPct',v:5}]},1);const txt=X.lifeSave(Li);const Lr=X.lifeLoad(txt);
check(!/Infinity|null/.test(txt)&&Lr.on.inf.eff[0].left===X.INF,'무한 지속은 -1 로 저장 (JSON 에 Infinity·null 없음)');X.lifeTick(Lr,2);X.lifeTick(Lr,3);check(X.lifeActive(Lr).has('inf'),'복구 뒤에도 무한 지속 유지');
const bad=X.lifeLoad(JSON.stringify({on:{a:{stack:1,eff:[{left:null,uses:null}]}},cd:{},seen:{}}));check(bad.on.a.eff[0].left===X.INF,'옛 저장(Infinity→null) 복구 → 무한으로');
const LJ=X.ledgerNew('c9',{maxHp:100,maxMp:50});X.ledgerEnter(LJ,'j1',{maxHp:100,maxMp:50});X.ledgerDirect(LJ,'j1','hp',5,0,P,1);const LJ2=JSON.parse(JSON.stringify(LJ));check(X.ledgerDirect(LJ2,'j1','hp',5,0,P,1)===5&&LJ2.enc.j1.b.hp===5,'회복 장부도 JSON 복구 뒤 멱등');
// 원본 (선택)
if(process.env.V12_SRC&&process.env.V3_SRC&&fs.existsSync(process.env.V12_SRC)&&fs.existsSync(process.env.V3_SRC)){const V=require('../rpg2/lab-v12.js');const C=V.convert(JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8')));
 const rep=X.superReport(C);const RP=X.policyFromV3(JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8')));check(rep.total===32,'원본 초필살기 32개 '+JSON.stringify(rep.byStatus));
 let MYP=null,MYR=null;if(process.env.MYTHIC_SRC&&fs.existsSync(process.env.MYTHIC_SRC)){MYP=JSON.parse(fs.readFileSync(process.env.MYTHIC_SRC,'utf8'));MYR=X.mythicReport(MYP);check(MYR.total===24&&MYR.parsed===24,'원본 신화 후보 24개 분류 '+MYR.parsed);
  check(JSON.stringify(MYP.existing_recovery_policy)===JSON.stringify(JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8')).policy),'신화 정책 안의 회복 정책 = 회복 v3')}
 if(process.env.FX3_OUT)fs.writeFileSync(process.env.FX3_OUT,JSON.stringify({note:'원본 v12 초필살기 효과 분류 + 회복 v3·신화 시험 정책 (실행 때 읽음)',supers:rep,policy:RP,mythic:MYR,mythicRules:MYP&&X.mythicRules(MYP)},null,1))}
done('효과 통합 계층 (lab-fx3)')
