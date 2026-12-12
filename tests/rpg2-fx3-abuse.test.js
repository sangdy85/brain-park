// 5차 추가: 장비 + 직업 효과 동시 적용 남용 검사 (lab-fx3 + lab-fx2). 모든 전직 경로 조합(부모 미확정 → 단계별 모든 조합 = 최악) × 장비 8칸 회복 효과.
// 검사: 무한 추가 공격 · 과도한 HP/MP 회복 · MP 0 반복 · 무한 보호막/회피 · 보스 중첩 · 새로고침/복구 중복 · 장비 교체 자원 증가.
// CI 는 합성 자료. 원본: V12_SRC + V3_SRC, 결과 ABUSE_OUT (프로젝트 파일). 자동 확률 시뮬레이션 — 실제 전투 엔진 검증 아님.
'use strict';
const {check,done}=require('./_util');const fs=require('fs');
const F=require('../rpg2/lab-fx2.js'),X=require('../rpg2/lab-fx3.js'),V=require('../rpg2/lab-v12.js');
function rngOf(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
let C,V3,real=false;
if(process.env.V12_SRC&&process.env.V3_SRC&&fs.existsSync(process.env.V12_SRC)&&fs.existsSync(process.env.V3_SRC)){C=V.convert(JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8')));V3=JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8'));real=true}
else{// 합성: 계열 1개, 1차 2 · 2차 2 · 3차 2
 const sp=[],pa=[],su=[];const T=['공격력 +12%','성공 공격에 총 피해의 10% 보조 피해(활성 1회당 스킬당 1회)','최대HP 9% 보호막 3턴','MP 비용 -30%(올림)'];
 [['a1',1],['a2',1],['b1',2],['b2',2]].forEach(([j,s],i)=>sp.push({id:'sp'+j,cls:'sword',job:j,stage:s,kind:'special',text:T[i],dur:3,cd:3}));
 ['c1','c2'].forEach((j,i)=>{pa.push({id:'pa'+j,cls:'sword',job:j,stage:3,kind:'passive',text:['성공 공격 25% 확률 총 피해 25% 추가, 회피 +12%p','MP 비용 -30%(올림); 상시 받는 피해 -10%'][i]});
  su.push({id:'su'+j,cls:'sword',job:j,stage:3,effect:['다음 피격 회피 +20%p 1회','HP 30% 이하 피해 +30%, 실제 피해 25% 회복'][i]})});
 C={specials:sp,passives:pa,supers:su};
 V3={version:'syn',policy:{basis:'entry_max_snapshot',passive:{hp:{battle:.1,chapter:.2},mp:{battle:.1,chapter:.2}},total:{hp:{battle:.4,chapter:.7},mp:{battle:.2,chapter:.35}},mp_free:{per_skill_roll:1,battle_count:1,chapter_count:2,stacked_chance_cap:.3},mp_discount_cap:.6,no_recovery_on_loss:true,event_based_passive:'maximum_single',equipment_roll_pct_range:[2,6]}}}
const P=X.policyFromV3(V3);const ROLL=(P.rollRange||[1,5])[1];
const jobs={};for(const x of C.specials.concat(C.passives,C.supers)){(jobs[x.cls]=jobs[x.cls]||{1:new Set(),2:new Set(),3:new Set()})[x.stage].add(x.job)}
const out={note:'자동 확률 시뮬레이션 (실제 전투 엔진 아님). 부모 관계 미확정 → 단계별 모든 조합. 장비 8칸 모두 HP·MP 자동회복 최대 롤 + 피격 크리 회복(시험 후보 p20·50%).',real,policy:P,paths:0,worst:{}};
const W=(k,v,info)=>{if(!out.worst[k]||v>out.worst[k].v)out.worst[k]={v,info}};let viol=[];
const BATTLES=+process.env.ABUSE_BATTLES||(real?60:120),TURNS=8,MAXHP=300,MAXMP=150,BASE=10;
for(const cls of Object.keys(jobs)){const J=jobs[cls];for(const j1 of J[1])for(const j2 of J[2])for(const j3 of J[3]){out.paths++;const path=[j1,j2,j3];const info=cls+':'+path.join('>');
 const groups=F.groupsOf(C,cls,path).map(g=>Object.assign(g,{life:g.kind==='special'?{dur:g.dur||3,cd:g.cd||3,maxStack:1}:null}));const sups=X.superGroups(C,cls,[j3]);
 const eqs=[];for(let i=0;i<8;i++){eqs.push(X.equipGroup('s'+i,{effect:'HP 자동회복',roll:ROLL}),X.equipGroup('m'+i,{effect:'MP 자동회복',roll:ROLL}),X.equipGroup('c'+i,{effect:'피격 크리 회복',p:20,pct:50}))}
 const all=groups.concat(sups,eqs);const au=X.audit(all,P);for(const f of au.findings)if(f.risk)W('risk:'+f.k,1,info+' '+f.detail);W('bossDmgAtkPct',au.mods.dmgPct+au.mods.atkPct,info);W('evadePp',au.mods.evadePp,info);W('takenPctNeg',-au.mods.takenPct,info);
 const disc=all.flatMap(g=>g.effects.filter(e=>e.type==='mpCostPct').map(e=>e.v));const rng=rngOf(out.paths*7919);const Lg=X.ledgerNew('ch0');let chN=0;
 for(let b=0;b<BATTLES;b++){if(b%10===0)X.ledgerChapter(Lg,'ch'+(++chN));const enc='e'+b;X.ledgerEnter(Lg,enc,{maxHp:MAXHP,maxMp:MAXMP});
  X.ledgerEnter(Lg,enc,{maxHp:MAXHP*3,maxMp:MAXMP*3});/* 전투 중 장비 교체·재입장 */if(Lg.enc[enc].snap.maxHp!==MAXHP)viol.push('snapshot '+info);
  const L=X.lifeNew(),st={},B={chFree:Lg.ch.free};let hp=MAXHP,mp=MAXMP,hits=0,actions=0,maxHit=0,crit=[],shield=0;const sum={activated:new Set(),hitsWhileActive:{},maxHitWhileActive:{}};
  for(let t=1;t<=TURNS;t++){const n=t*2-1;for(const g of groups)if(g.kind==='special'){const r=X.lifeUse(L,g,n);const r2=X.lifeUse(L,g,n);if(r.ok!==r2.ok)viol.push('life replay '+info);if(r.ok){sum.activated.add(g.id);const sh=F.shieldOn(groups,g,MAXHP,F.statMods(groups,{}));if(sh){shield=Math.min(shield+sh,1e9);W('shieldOn',sh,info)}}}
   if(t===4)for(const s of sups){X.lifeUse(L,s,n);sum.activated.add(s.id)}
   const act=X.lifeActive(L);const c=X.mpCost(BASE,disc,P);if(c.cost<=0)viol.push('mp0 '+info);W('discount',c.disc,info);
   const ok=rng()<0.8;actions++;const fr=X.mpFree(B,[real?0:20],P,{n,paid:true,success:ok},rng);const fr2=X.mpFree(B,[100],P,{n,paid:true,success:ok},()=>0);if(fr.free!==fr2.free)viol.push('free replay '+info);
   if(!fr.free)mp=Math.max(0,mp-c.cost);
   if(ok){hits++;const o=F.onSuccess(groups,{active:act,skill:'s',activation:t},rng,st);const extras=o.extraPct>0?1:0;W('extraPctPerAttack',o.extraPct+o.extraHitPct,info);W('extraProcsPerAttack',extras+(o.extraHitPct>0?1:0),info);
    const dmg=50;maxHit=Math.max(maxHit,dmg);for(const g of groups)if(act.has(g.id)){sum.hitsWhileActive[g.id]=(sum.hitsWhileActive[g.id]|0)+1;sum.maxHitWhileActive[g.id]=Math.max(sum.maxHitWhileActive[g.id]|0,dmg)}
    for(const s of sups)if(act.has(s.id))for(const e of s.effects)if(e.type==='directHealFromDmg'){const g=X.ledgerDirect(Lg,enc,'hp',dmg*e.pct/100,hp,P);hp+=g}}
   const d=40;const ab=F.absorb(groups,{active:act,mp},d,{shield});shield-=ab.shield;mp-=ab.mp;hp=Math.max(0,hp-ab.hp);if(rng()<0.2)crit.push(ab.hp);
   X.lifeTick(L,n);X.lifeTick(L,n);if(hp<=0)break}
  const won=hp>0;const items=X.winItems(groups.concat(sups,eqs),Object.assign(sum,{maxHp:MAXHP,maxMp:MAXMP,hits,actions,maxHit,critTaken:crit}),rng);
  const s1=X.ledgerSettle(Lg,enc,{won,cur:{hp,mp},items},P),s2=X.ledgerSettle(Lg,enc,{won,cur:{hp:0,mp:0},items:items.concat(items)},P);if(!s2.replay||s2.hp!==s1.hp)viol.push('settle replay '+info);
  const e=Lg.enc[enc];if(e.b.hp>Math.floor(P.total.hp.battle*MAXHP)||e.b.mp>Math.floor(P.total.mp.battle*MAXMP))viol.push('battle cap '+info);
  if(Lg.ch.hp>Math.floor(P.total.hp.chapter*MAXHP)||Lg.ch.mp>Math.floor(P.total.mp.chapter*MAXMP))viol.push('chapter cap '+info);
  if(Lg.ch.php>Math.floor(P.passive.hp.chapter*MAXHP)||Lg.ch.pmp>Math.floor(P.passive.mp.chapter*MAXMP))viol.push('passive cap '+info);
  if(B.free>P.mpFree.battle)viol.push('free battle '+info);Lg.ch.free=B.chFree|0;if(Lg.ch.free>P.mpFree.chapter)viol.push('free chapter '+info);
  W('healHpPerBattlePct',Math.round(e.b.hp/MAXHP*100),info);W('healMpPerBattlePct',Math.round(e.b.mp/MAXMP*100),info);W('healHpPerChapterPct',Math.round(Lg.ch.hp/MAXHP*100),info);W('wantHpPerBattlePct',Math.round(items.filter(i=>i.res==='hp').reduce((a,i)=>a+i.amount,0)/MAXHP*100),info)}}}
check(out.paths>0,'전직 경로 조합 '+out.paths);
check(!viol.length,'불변식 위반 없음 (스냅숏·멱등·MP 0·무료 횟수·회복 한도) '+viol.slice(0,3).join(' / '));
check(out.worst.extraProcsPerAttack.v<=2,'추가 공격은 성공 공격 1회당 최대 2종 (확률 추가 + 보조), 연쇄 없음: '+out.worst.extraProcsPerAttack.v);
check(out.worst.healHpPerBattlePct.v<=P.total.hp.battle*100&&out.worst.healHpPerChapterPct.v<=P.total.hp.chapter*100,'HP 회복 전투·챕터 한도 안 (요청 최대 '+out.worst.wantHpPerBattlePct.v+'% → 실제 '+out.worst.healHpPerBattlePct.v+'%)');
check(out.worst.discount.v<=P.mpDiscountCap,'MP 할인 상한 '+out.worst.discount.v);
if(process.env.ABUSE_OUT)fs.writeFileSync(process.env.ABUSE_OUT,JSON.stringify(Object.assign(out,{violations:viol}),null,1));
done('장비+직업 효과 남용 검사 (lab-fx3)')
