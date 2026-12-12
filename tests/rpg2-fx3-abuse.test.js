// 5차 추가: 장비 + 직업 효과 동시 적용 남용 검사 (lab-fx3 + lab-fx2). 모든 전직 경로 조합(부모 미확정 → 단계별 모든 조합 = 최악) × 장비 8칸 회복 효과.
// 검사: 무한 추가 공격 · 과도한 HP/MP 회복 · MP 0 반복 · 무한 보호막/회피 · 보스 중첩 · 새로고침/복구 중복 · 장비 교체 자원 증가.
// CI 는 합성 자료. 원본: V12_SRC + V3_SRC, 결과 ABUSE_OUT (프로젝트 파일). 자동 확률 시뮬레이션 — 실제 전투 엔진 검증 아님.
'use strict';
const {check,done}=require('./_util');const fs=require('fs');
const F=require('../rpg2/lab-fx2.js'),X=require('../rpg2/lab-fx3.js'),V=require('../rpg2/lab-v12.js');
function rngOf(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
let C,V3,MYP,real=false;
if(process.env.V12_SRC&&process.env.V3_SRC&&fs.existsSync(process.env.V12_SRC)&&fs.existsSync(process.env.V3_SRC)){C=V.convert(JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8')));V3=JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8'));real=true;if(process.env.MYTHIC_SRC&&fs.existsSync(process.env.MYTHIC_SRC))MYP=JSON.parse(fs.readFileSync(process.env.MYTHIC_SRC,'utf8'))}
else{// 합성: 계열 1개, 1차 2 · 2차 2 · 3차 2
 const sp=[],pa=[],su=[];const T=['공격력 +12%','성공 공격에 총 피해의 10% 보조 피해(활성 1회당 스킬당 1회)','최대HP 9% 보호막 3턴','MP 비용 -30%(올림)'];
 [['a1',1],['a2',1],['b1',2],['b2',2]].forEach(([j,s],i)=>sp.push({id:'sp'+j,cls:'sword',job:j,stage:s,kind:'special',text:T[i],dur:3,cd:3}));
 ['c1','c2'].forEach((j,i)=>{pa.push({id:'pa'+j,cls:'sword',job:j,stage:3,kind:'passive',text:['성공 공격 25% 확률 총 피해 25% 추가, 회피 +12%p','MP 비용 -30%(올림); 상시 받는 피해 -10%'][i]});
  su.push({id:'su'+j,cls:'sword',job:j,stage:3,effect:['다음 피격 회피 +20%p 1회','HP 30% 이하 피해 +30%, 실제 피해 25% 회복'][i]})});
 C={specials:sp,passives:pa,supers:su};
 V3={version:'syn',policy:{basis:'entry_max_snapshot',passive:{hp:{battle:.1,chapter:.2},mp:{battle:.1,chapter:.2}},total:{hp:{battle:.4,chapter:.7},mp:{battle:.2,chapter:.35}},mp_free:{per_skill_roll:1,battle_count:1,chapter_count:2,stacked_chance_cap:.3},mp_discount_cap:.6,no_recovery_on_loss:true,event_based_passive:'maximum_single',equipment_roll_pct_range:[2,6]}}}

if(!MYP)MYP={version:'syn',generation:{special_probability:.5,drop_probability:null},slots:{
 weapon:[{id:'w1',trigger:'successful_primary_hit',stat:'actual_primary_damage_ratio',value_range:[.3,.3],proc_chance_range:[.2,.3]},{id:'w2',trigger:'passive',stat:'crit_chance_add',value_range:[.02,.04],proc_chance_range:null}],
 hat:[{id:'h1',trigger:'passive',stat:'mp_cost_discount',value_range:[.05,.12],proc_chance_range:null},{id:'h2',trigger:'victory',stat:'max_mp_ratio',value_range:[.02,.06],proc_chance_range:null}],
 top:[{id:'t1',trigger:'victory',stat:'max_hp_ratio',value_range:[.02,.06],proc_chance_range:null},{id:'t2',trigger:'critical_received_then_victory',stat:'actual_incoming_damage_ratio',value_range:[.4,.4],proc_chance_range:[.2,.3]}],
 bottom:[{id:'b1',trigger:'incoming_hit',stat:'damage_reduction',value_range:[.25,.25],proc_chance_range:[.2,.3]},{id:'b2',trigger:'normal_evade_failed',stat:'extra_evade',value_range:[1,1],proc_chance_range:[.1,.2]}],
 shoes:[{id:'s1',trigger:'passive',stat:'evasion_add',value_range:[.03,.05],proc_chance_range:null},{id:'s2',trigger:'evade_success',stat:'next_hit_reduction',value_range:[.25,.25],proc_chance_range:[.2,.3]}],
 ring:[{id:'r1',trigger:'successful_paid_attack',stat:'mp_free',value_range:[1,1],proc_chance_range:[.2,.3]},{id:'r2',trigger:'passive',stat:'mp_cost_discount',value_range:[.05,.12],proc_chance_range:null}]},
 new_proposed_rules:{mythic_cost_discount_soft_cap:.12,system_cost_discount_hard_cap:.6,cost_rounding:'minimum 1 if paid and not free',damage_reduction:'capped at 35% per incoming hit',penetration:'cap 60%',status_resist:'+25 percentage points',free_mp:'<=0.3'}};
const MR=X.mythicRules(MYP);
// 합법 장착(칸마다 후보 1개) 전부 — 최대 굴림
const SL=Object.keys(MYP.slots);const maxIns=(slot,c)=>({slot,id:c.id,value:c.value_range[1],p:c.proc_chance_range?c.proc_chance_range[1]:null});
function* loadouts(i,acc){if(i===SL.length){yield acc;return}for(const c of MYP.slots[SL[i]])yield* loadouts(i+1,acc.concat([maxIns(SL[i],c)]))}
const LOAD=[];for(const l of loadouts(0,[]))LOAD.push(l);
const myStatic=LOAD.map(l=>{const g=l.map((x,i)=>X.mythicGroup(MYP,x,'m'+i));const disc=g.flatMap(q=>q.effects.filter(e=>e.type==='mythicDisc').map(e=>e.v)).reduce((a,b)=>a+b,0);
 return {ids:l.map(x=>x.id).join('+'),g,disc,free:X.freeChances(g).reduce((a,b)=>a+b,0),red:X.eqReduce(g,MR,()=>0,null),redRaw:X.eqReduce(g,{eqReduceCap:null},()=>0,null),evade:X.mods(g,{}).evadePp,echo:Math.max(0,...g.flatMap(q=>q.effects.filter(e=>e.type==='mythicEcho').map(e=>e.ratio)))}});
const pick=k=>myStatic.reduce((a,b)=>b[k]>a[k]?b:a);
// 동적 검사에 쓸 장착: 할인·무료·감소·회피·추가 피해 각각 최대인 것
const DYN=[...new Map(['disc','free','redRaw','evade','echo'].map(k=>{const p=pick(k);return [p.ids,p]})).values()];
const P=X.policyFromV3(V3);const ROLL=(P.rollRange||[1,5])[1];
const jobs={};for(const x of C.specials.concat(C.passives,C.supers)){(jobs[x.cls]=jobs[x.cls]||{1:new Set(),2:new Set(),3:new Set()})[x.stage].add(x.job)}
const out={mythic:{rules:MR,loadouts:LOAD.length,maxDiscRaw:pick('disc').disc,maxFree:pick('free').free,maxRedRaw:pick('redRaw').redRaw,maxRedCapped:pick('redRaw').red,maxEvadeAdd:pick('evade').evade,dyn:DYN.map(d=>d.ids)},note:'자동 확률 시뮬레이션 (실제 전투 엔진 아님). 부모 관계 미확정 → 단계별 모든 조합. 장비 8칸 모두 HP·MP 자동회복 최대 롤 + 피격 크리 회복(시험 후보 p20·50%).',real,policy:P,paths:0,worst:{}};
const W=(k,v,info)=>{if(!out.worst[k]||v>out.worst[k].v)out.worst[k]={v,info}};let viol=[];
const BATTLES=+process.env.ABUSE_BATTLES||(real?60:120),TURNS=8,MAXHP=300,MAXMP=150,BASE=10;
for(const cls of Object.keys(jobs)){const J=jobs[cls];for(const j1 of J[1])for(const j2 of J[2])for(const j3 of J[3]){out.paths++;const path=[j1,j2,j3];const info=cls+':'+path.join('>');
 const groups=F.groupsOf(C,cls,path).map(g=>Object.assign(g,{life:g.kind==='special'?{dur:g.dur||3,cd:g.cd||3,maxStack:1}:null}));const sups=X.superGroups(C,cls,[j3]);
 const eqs=[];for(let i=0;i<8;i++){eqs.push(X.equipGroup('s'+i,{effect:'HP 자동회복',roll:ROLL}),X.equipGroup('m'+i,{effect:'MP 자동회복',roll:ROLL}),X.equipGroup('c'+i,{effect:'피격 크리 회복',p:20,pct:50}))}
 for(const ML of [null].concat(DYN)){const my=ML?ML.g:[];const tag=info+(ML?' +신화 '+ML.ids:'');
 const all=groups.concat(sups,eqs,my);const au=X.audit(all,P);for(const f of au.findings)if(f.risk)W('risk:'+f.k,1,tag+' '+f.detail);W('bossDmgAtkPct',au.mods.dmgPct+au.mods.atkPct,tag);W('evadePp',au.mods.evadePp,tag);W('takenPctNeg',-au.mods.takenPct,tag);
 const disc=all.flatMap(g=>g.effects.filter(e=>e.type==='mpCostPct').map(e=>e.v));const rng=rngOf(out.paths*7919+(ML?ML.ids.length:0));const Lg=X.ledgerNew('ch0');let chN=0;
 for(let b=0;b<BATTLES;b++){if(b%10===0)X.ledgerChapter(Lg,'ch'+(++chN));const enc='e'+b;X.ledgerEnter(Lg,enc,{maxHp:MAXHP,maxMp:MAXMP});
  X.ledgerEnter(Lg,enc,{maxHp:MAXHP*3,maxMp:MAXMP*3});const encR=Lg.enc[enc];X.lockLoadout(encR,['a']);if(X.lockLoadout(encR,['b']).ok)viol.push('loadout '+tag);/* 전투 중 장비 교체·재입장 */if(Lg.enc[enc].snap.maxHp!==MAXHP)viol.push('snapshot '+tag);
  const L=X.lifeNew(),st={},mst={},B={chFree:Lg.ch.free};let paidHits=0,echoN=0,monHp=200;let hp=MAXHP,mp=MAXMP,hits=0,actions=0,maxHit=0,crit=[],shield=0;const sum={activated:new Set(),hitsWhileActive:{},maxHitWhileActive:{}};
  for(let t=1;t<=TURNS;t++){const n=t*2-1;for(const g of groups)if(g.kind==='special'){const r=X.lifeUse(L,g,n);const r2=X.lifeUse(L,g,n);if(r.ok!==r2.ok)viol.push('life replay '+tag);if(r.ok){sum.activated.add(g.id);const sh=F.shieldOn(groups,g,MAXHP,F.statMods(groups,{}));if(sh){shield=Math.min(shield+sh,1e9);W('shieldOn',sh,tag)}}}
   if(t===4)for(const s of sups){X.lifeUse(L,s,n);sum.activated.add(s.id)}
   const act=X.lifeActive(L);const c=ML?X.mpCostMy(BASE,disc,my,MR,false):X.mpCost(BASE,disc,P);if(c.cost<=0)viol.push('mp0 '+tag);W('discount',c.disc,tag);if(ML&&MR.discHard!=null&&c.disc>MR.discHard+1e-9)viol.push('hard cap '+tag);
   const ok=rng()<0.8;actions++;const fr=X.mpFree(B,(real?[]:[20]).concat(X.freeChances(my)),P,{n,paid:true,success:ok},rng);W('freeP',fr.p||0,tag);const fr2=X.mpFree(B,[100],P,{n,paid:true,success:ok},()=>0);if(fr.free!==fr2.free)viol.push('free replay '+tag);
   if(!fr.free)mp=Math.max(0,mp-c.cost);
   if(ok){hits++;paidHits++;if(ML){const ec=X.mythicEcho(my,mst,{turn:t,success:true,actual:50,targetHpLeft:monHp},rng),ec2=X.mythicEcho(my,mst,{turn:t,success:true,actual:50,targetHpLeft:monHp},()=>0);if(ec!==ec2)viol.push('echo replay '+tag);if(ec>0)echoN++;if(ec>Math.floor(50*0.5))viol.push('echo cap '+tag)}const o=F.onSuccess(groups,{active:act,skill:'s',activation:t},rng,st);const extras=o.extraPct>0?1:0;W('extraPctPerAttack',o.extraPct+o.extraHitPct,tag);W('extraProcsPerAttack',extras+(o.extraHitPct>0?1:0),tag);
    const dmg=50;maxHit=Math.max(maxHit,dmg);for(const g of groups)if(act.has(g.id)){sum.hitsWhileActive[g.id]=(sum.hitsWhileActive[g.id]|0)+1;sum.maxHitWhileActive[g.id]=Math.max(sum.maxHitWhileActive[g.id]|0,dmg)}
    for(const s of sups)if(act.has(s.id))for(const e of s.effects)if(e.type==='directHealFromDmg'){const g=X.ledgerDirect(Lg,enc,'hp',dmg*e.pct/100,hp,P);hp+=g}}
   let d=40;if(ML){if(rng()<0.3&&X.shadowOnEvade(my,mst,rng)){}const er=X.eqReduce(my,MR,rng,mst);if(MR.eqReduceCap!=null&&er>MR.eqReduceCap+1e-9)viol.push('reduce cap '+tag);W('eqReduce',er,tag);d=Math.floor(d*(1-er));if(X.extraEvade(my,{normalFailed:true,avoidable:true},rng))d=0}const ab=F.absorb(groups,{active:act,mp},d,{shield});shield-=ab.shield;mp-=ab.mp;hp=Math.max(0,hp-ab.hp);if(rng()<0.2)crit.push(ab.hp);
   X.lifeTick(L,n);X.lifeTick(L,n);if(hp<=0)break}if(echoN>TURNS)viol.push('echo per turn '+tag);
  const won=hp>0;const items=X.winItems(groups.concat(sups,eqs,my),Object.assign(sum,{maxHp:MAXHP,maxMp:MAXMP,hits,actions,maxHit,critTaken:crit,paidHits}),rng);
  const s1=X.ledgerSettle(Lg,enc,{won,cur:{hp,mp},items},P),s2=X.ledgerSettle(Lg,enc,{won,cur:{hp:0,mp:0},items:items.concat(items)},P);if(!s2.replay||s2.hp!==s1.hp)viol.push('settle replay '+tag);
  const e=Lg.enc[enc];if(e.b.hp>Math.floor(P.total.hp.battle*MAXHP)||e.b.mp>Math.floor(P.total.mp.battle*MAXMP))viol.push('battle cap '+tag);
  if(Lg.ch.hp>Math.floor(P.total.hp.chapter*MAXHP)||Lg.ch.mp>Math.floor(P.total.mp.chapter*MAXMP))viol.push('chapter cap '+tag);
  if(Lg.ch.php>Math.floor(P.passive.hp.chapter*MAXHP)||Lg.ch.pmp>Math.floor(P.passive.mp.chapter*MAXMP))viol.push('passive cap '+tag);
  if(B.free>P.mpFree.battle)viol.push('free battle '+tag);Lg.ch.free=B.chFree|0;if(Lg.ch.free>P.mpFree.chapter)viol.push('free chapter '+tag);
  W('healHpPerBattlePct',Math.round(e.b.hp/MAXHP*100),tag);W('healMpPerBattlePct',Math.round(e.b.mp/MAXMP*100),tag);W('healHpPerChapterPct',Math.round(Lg.ch.hp/MAXHP*100),tag);W('wantHpPerBattlePct',Math.round(items.filter(i=>i.res==='hp').reduce((a,i)=>a+i.amount,0)/MAXHP*100),tag)}}}}
check(out.paths>0,'전직 경로 조합 '+out.paths);
check(!viol.length,'불변식 위반 없음 (스냅숏·멱등·MP 0·무료 횟수·회복 한도) '+viol.slice(0,3).join(' / '));
check(out.worst.extraProcsPerAttack.v<=2,'추가 공격은 성공 공격 1회당 최대 2종 (확률 추가 + 보조), 연쇄 없음: '+out.worst.extraProcsPerAttack.v);
check(out.worst.healHpPerBattlePct.v<=P.total.hp.battle*100&&out.worst.healHpPerChapterPct.v<=P.total.hp.chapter*100,'HP 회복 전투·챕터 한도 안 (요청 최대 '+out.worst.wantHpPerBattlePct.v+'% → 실제 '+out.worst.healHpPerBattlePct.v+'%)');
check(out.worst.discount.v<=Math.max(P.mpDiscountCap,MR.discHard||0)+1e-9&&out.worst.freeP.v<=P.mpFree.chanceCap+1e-9,'MP 할인 상한·무료 확률 상한 '+out.worst.freeP.v+' / '+'MP 할인 상한 '+out.worst.discount.v);
if(process.env.ABUSE_OUT)fs.writeFileSync(process.env.ABUSE_OUT,JSON.stringify(Object.assign(out,{violations:viol}),null,1));
check(LOAD.length>0&&DYN.length>0,'신화 합법 장착 '+LOAD.length+'개 정적 점검, 동적 '+DYN.length+'개');
done('장비+직업 효과 남용 검사 (lab-fx3)')
