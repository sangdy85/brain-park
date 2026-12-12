/* 두뇌 RPG · 5차 추가 시험: 효과 통합 계층 (BP2.LAB_FX3)
   - 특수 24·패시브 32 (lab-fx2 분류 그대로) + 초필살기 32 + 장비 특수(회복 v3 덮어쓰기 목록) + 신화 특수(자료 받으면 같은 구조) 를 하나의 '효과 묶음' 구조로 모은다.
     묶음 = {id, kind:'special'|'passive'|'super'|'equip'|'mythic', effects:[...], unsupported:[...], status, life:{dur,cd,maxStack,once}}
   - 수명 관리(Life): 지속·재사용 대기·중첩 상한·판정 번호 단위 멱등 (새로고침·복구로 같은 판정을 다시 넣어도 한 번만).
   - 회복 장부(Ledger): 회복 v3 초안 구조 — 입장 순간 최대치 스냅숏, 전투·챕터 총한도와 자동(패시브) 하위 한도, 실제 회복량만, 승리 1회 정산(전투 id 멱등), 패배 회복 없음.
   - MP: 할인 합 상한, 무료 발동(유료 성공 공격에만, 스킬당 1회 굴림, 전투·챕터 횟수, 확률 합 상한).
   - 한도 수치는 코드에 넣지 않는다: policyFromV3(회복 v3 JSON) 로 원본을 실행 때 읽고, 검사는 합성 정책으로 한다. 모든 값은 시험 후보(status:'test').
   - 원본에 상한이 없는 것(회피·피해 감소·보호막 합)은 상한을 만들지 않고 audit() 가 위험 표시만 한다.
   - 기존 확정 전투 공식(피해·방어·크리·minHit1:false)은 건드리지 않는다. 결과는 보정값·회복 요청량만 돌려준다. */
(function(root){
'use strict';
const FX2=root.BP2&&root.BP2.LAB_FX2||(typeof require==='function'?require('./lab-fx2.js'):null);
const n=x=>+x;
/* ---------- 초필살기 효과 문장 (원본 v12 supers.effect) — lab-fx2 절 규칙에 없는 '지속 턴'·조건 표현만 추가 ---------- */
const SUPER_CL=[
 [/^받는 피해 -(\d+)% (\d+)턴$/,m=>({type:'takenPct',v:-n(m[1]),dur:n(m[2])})],
 [/^(\d+)턴 피해 \+(\d+)%$/,m=>({type:'dmgPct',v:n(m[2]),dur:n(m[1])})],
 [/^(\d+)턴 공격 \+(\d+)% 및 받는 피해 -(\d+)%$/,m=>[{type:'atkPct',v:n(m[2]),dur:n(m[1])},{type:'takenPct',v:-n(m[3]),dur:n(m[1])}]],
 [/^보스에 추가 \+(\d+)% 피해$/,m=>({type:'rankDmgPct',v:n(m[1]),ranks:['중간 보스','군단장','최종 보스'],note:'원본 "보스" — 세 등급 모두로 읽음(시험)'})],
 [/^다음 피격 회피 \+(\d+)%p,? 1회$/,m=>({type:'evadePp',v:n(m[1]),uses:1,on:'nextHitTaken'})],
 [/^HP (\d+)% 이하 피해 \+(\d+)%$/,m=>({type:'dmgPct',v:n(m[2]),cond:{hpBelow:n(m[1])}})],
 [/^MP (\d+)% 이상 \+(\d+)% 피해$/,m=>({type:'dmgPct',v:n(m[2]),cond:{mpAbove:n(m[1])}})],
 [/^실제 피해 (\d+)% (?:HP )?회복$/,m=>({type:'directHealFromDmg',pct:n(m[1])})],
 [/^주 대상 행동 지연 (\d+)%, 1회$/,m=>({type:'delayChance',p:n(m[1]),turns:1})],
 [/^적 공격 -(\d+)% (\d+)턴$/,m=>({type:'enemyAtkDebuff',v:-n(m[1]),dur:n(m[2]),target:'all'})],
 [/^성공 적중 시 전투 승리 후 최대MP (\d+)% 회복\(전투 1회\)$/,m=>({type:'postWinHeal',mp:n(m[1]),cond:'hit',min:1})],
 [/^성공 시 전투 승리 후 최대HP (\d+)% 회복 요청\(전체 한도 및 자동 하위 한도 적용\)$/,m=>({type:'postWinHeal',hp:n(m[1]),cond:'activated',budget:'passive'})],
 [/^최대HP (\d+)% 보호막$/,m=>({type:'shield',pct:n(m[1]),dur:null,note:'지속 턴 원본에 없음'})]];
const SUPER_UNCLEAR=[[/(연계|집중|룬|리듬|충전|내공|콤보|씨앗|정령 종류)(?:당| 전부| 소비| 모두)|전부 소비|모두 소비/,'직업 자원(연계·집중·룬 등) 소비 체계 없음'],[/표식/,'표식 체계 없음'],[/과충전/,'과충전 체계 없음'],
 [/결계/,'결계 체계 없음'],[/검 상태/,'검 상태 체계 없음'],[/음양/,'음양 연계 체계 없음'],[/화상/,'화상(지속 피해) 체계 없음'],[/해제/,'상태 이상 해제 체계 없음'],[/백호|청룡|주작|현무/,'사신 소환 체계 없음'],
 [/전투 의지/,'전투 의지 자원 없음'],[/기계 장치/,'기계 장치 체계 없음'],[/대체율/,'MP 대체율 가산 규칙 없음(대체 효과가 없는 직업)'],[/및 최대HP/,'회복+보호막 묶음 절 — 나눌 근거 없음'],[/^주 대상$/,'대상 지정 꼬리 절(앞 절이 미지원)']];
function classifySuper(text){const t=String(text||'').trim();const parts=FX2.split(t.replace(/;\s*/g,', '));const effects=[],unsupported=[];
 for(const c of parts){const r=SUPER_CL.find(([re])=>re.test(c));if(r){const v=r[1](c.match(r[0]));(Array.isArray(v)?v:[v]).forEach(e=>effects.push(Object.assign({clause:c},e)));continue}
  const f=FX2.classify(c);if(f.status==='parsed'&&f.effects.length){f.effects.forEach(e=>effects.push(Object.assign({clause:c},e)));continue}
  const u=SUPER_UNCLEAR.find(([re])=>re.test(c));unsupported.push({clause:c,why:u?u[1]:'규칙 없음'})}
 return {text:t,effects,unsupported,status:!unsupported.length?'parsed':effects.length?'partial':'unsupported'}}
/* ---------- 장비 특수 (회복 v3 equipment_effect_overrides·passive_sources) ---------- */
const EQUIP_RULES=[
 [/^HP 자동회복$/,o=>({type:'winRegen',res:'hp',rollPct:o.roll,budget:'passive',why:o.new})],
 [/^MP 자동회복$/,o=>({type:'winRegen',res:'mp',rollPct:o.roll,budget:'passive'})],
 [/^피격 크리 회복$/,o=>({type:'critTakenHeal',p:o.p,pct:o.pct,budget:'passive',event:'max1'})],
 [/^자동 HP\/MP 흡수$/,o=>({type:'absorbHeal',ratio:o.ratio,budget:'passive',event:'max1',needs:o.ratio==null?'ratio':null})]];
/* 장비 효과 하나: {effect, roll(아이템 롤 %), p, pct, ratio} → 묶음. 원본에 비율이 없으면 needs 로 남아 계산 0 */
function equipGroup(uid,eff){const r=EQUIP_RULES.find(([re])=>re.test(eff.effect));if(!r)return {id:'eq:'+uid+':'+eff.effect,kind:'equip',effects:[],unsupported:[{clause:eff.effect,why:'회복 v3 목록에 없는 장비 효과'}],status:'unsupported'};
 const e=r[1](eff);return {id:'eq:'+uid+':'+eff.effect,kind:'equip',uid,effects:[e],unsupported:e.needs?[{clause:eff.effect,why:'원본에 비율 없음 (needs '+e.needs+')'}]:[],status:e.needs?'partial':'parsed'}}
/* 신화 특수: 정책 파일(brainpark_mythic_special_policy_v1.json)이 오면 같은 구조로 읽는다. 지금은 자료 없음 → 빈 목록 + 사유 */
function mythicGroups(policy){if(!policy)return {groups:[],missing:'brainpark_mythic_special_policy_v1.json 없음'};const list=policy.specials||policy.effects||policy.special_effects||[];
 return {groups:list.map((x,i)=>{const t=x.text||x.effect||x.description||'';const c=FX2.classify(t);return {id:'my:'+(x.id||i),kind:'mythic',src:x.id||i,effects:c.effects,unsupported:c.unsupported,status:c.status,draft:true}}),missing:null}}
/* ---------- 정책 (회복 v3 원본을 실행 때 읽음) ---------- */
function policyFromV3(j){const P=j&&j.policy;if(!P)throw new Error('회복 v3 policy 없음');const f=x=>({battle:+x.battle,chapter:+x.chapter});
 return {status:'test',from:'recovery_policy_v3 '+(j.version||''),basis:P.basis,total:{hp:f(P.total.hp),mp:f(P.total.mp)},passive:{hp:f(P.passive.hp),mp:f(P.passive.mp)},
  mpDiscountCap:+P.mp_discount_cap,mpFree:{battle:+P.mp_free.battle_count,chapter:+P.mp_free.chapter_count,chanceCap:+P.mp_free.stacked_chance_cap,perSkillRoll:+P.mp_free.per_skill_roll},
  noLossHeal:!!P.no_recovery_on_loss,onceVictory:!!P.victory_once_per_encounter,persistOnResume:!!P.persist_on_resume,eventMax1:/maximum_single/.test(P.event_based_passive||''),rollRange:P.equipment_roll_pct_range||null}}
/* ---------- 수명 관리: 지속·재사용 대기·중첩 상한·판정 번호 멱등 ---------- */
function lifeNew(){return {on:{},cd:{},seen:{}}}
/* use: 판정 번호 n 에 묶음 g 를 켠다. 같은 n 다시 → 같은 결과 (새로고침·복구 중복 없음) */
function lifeUse(S,g,n){const key=g.id+'@'+n;if(S.seen[key])return Object.assign({},S.seen[key],{replay:true});const L=g.life||{};let r;
 if((S.cd[g.id]|0)>0)r={ok:false,why:'cooldown',left:S.cd[g.id]};
 else{const cur=S.on[g.id];const max=L.maxStack||1;if(cur&&cur.stack>=max&&!L.refresh)r={ok:false,why:'active'};
  else{S.on[g.id]={left:L.dur==null?Infinity:L.dur,stack:Math.min(max,(cur?cur.stack:0)+1)};if(L.cd)S.cd[g.id]=L.cd;r={ok:true,stack:S.on[g.id].stack}}}
 S.seen[key]=r;return r}
/* tick: 판정 번호 n 의 턴 끝. 같은 n 두 번 → 한 번만 */
function lifeTick(S,n){const key='tick@'+n;if(S.seen[key])return false;S.seen[key]=true;for(const k of Object.keys(S.on)){S.on[k].left--;if(S.on[k].left<=0)delete S.on[k]}for(const k of Object.keys(S.cd)){S.cd[k]--;if(S.cd[k]<=0)delete S.cd[k]}return true}
const lifeActive=S=>new Set(Object.keys(S.on));
/* ---------- 효과 모으기: 활성·조건 반영 보정 합 (fx2 statMods 재사용 + 초필살기 조건·지속 효과) ---------- */
function mods(groups,ctx){ctx=ctx||{};const base=FX2.statMods(groups.filter(g=>g.kind!=='super'&&g.kind!=='equip'&&g.kind!=='mythic').concat(groups.filter(g=>g.kind==='mythic').map(g=>Object.assign({},g,{kind:'passive'}))),ctx);
 for(const g of groups)if(g.kind==='super'&&ctx.active&&ctx.active.has(g.id))for(const e of g.effects){
  if(e.cond&&e.cond.hpBelow!=null&&!(ctx.hpPct<=e.cond.hpBelow))continue;if(e.cond&&e.cond.mpAbove!=null&&!(ctx.mpPct>=e.cond.mpAbove))continue;
  if(['atkPct','dmgPct','critPp','takenPct','defPenPct','evadePp'].includes(e.type))base[e.type]+=e.v;else if(e.type==='rankDmgPct'&&ctx.rank&&e.ranks.includes(ctx.rank))base.dmgPct+=e.v}
 return base}
/* ---------- MP ---------- */
/* 할인: 여러 출처 합을 정책 상한으로 자름, 올림. 상한이 100% 미만이면 기본 비용이 있는 스킬은 0 MP 가 되지 않는다 (새 하한은 만들지 않음) */
function mpCost(base,discPcts,P){if(!(base>0))return {cost:base,disc:0,capped:false};const sum=(discPcts||[]).reduce((a,b)=>a+Math.abs(b),0)/100;const d=Math.min(sum,P.mpDiscountCap);
 return {cost:Math.max(0,Math.ceil(base*(1-d)-1e-9)),disc:d,capped:sum>P.mpDiscountCap}}
/* 무료 발동: 유료 성공 공격에만, 스킬 사용 1회당 굴림 1번, 전투·챕터 횟수 한도, 확률 합 상한. 판정 번호 멱등 */
function mpFree(B,chances,P,o,rng){const key='free@'+o.n;if(B.seen&&B.seen[key])return B.seen[key];B.seen=B.seen||{};let r;
 if(!o.paid||!o.success)r={free:false,why:'not-eligible'};else if((B.free|0)>=P.mpFree.battle)r={free:false,why:'battle-limit'};else if((B.chFree|0)>=P.mpFree.chapter)r={free:false,why:'chapter-limit'};
 else{const p=Math.min((chances||[]).reduce((a,b)=>a+b,0)/100,P.mpFree.chanceCap);const x=rng();r={free:x<p,p,roll:x};if(r.free){B.free=(B.free|0)+1;B.chFree=(B.chFree|0)+1}}
 B.seen[key]=r;return r}
/* ---------- 회복 장부 ---------- */
function ledgerNew(chapterId){return {chapter:chapterId,ch:{hp:0,mp:0,php:0,pmp:0,free:0},enc:{},cur:null}}
function ledgerChapter(Lg,chapterId){if(Lg.chapter===chapterId)return false;Lg.chapter=chapterId;Lg.ch={hp:0,mp:0,php:0,pmp:0,free:0};Lg.cur=null;return true}
/* 전투 입장: 최대치 스냅숏 (장비를 바꿔도 이 전투 한도는 입장 값). 같은 전투 id 로 다시 들어오면(복구) 그대로 이어 감 */
function ledgerEnter(Lg,encId,snap){if(Lg.enc[encId])return Lg.enc[encId];const e={id:encId,snap:{maxHp:snap.maxHp|0,maxMp:snap.maxMp|0},b:{hp:0,mp:0,php:0,pmp:0},direct:{hp:0,mp:0},free:0,settled:null};Lg.enc[encId]=e;Lg.cur=encId;return e}
/* 전투 중 직접 회복(피해 비례 능동 회복): 총한도 안에서 바로. 실제 회복량만 */
function ledgerDirect(Lg,encId,res,want,cur,P){const e=Lg.enc[encId];if(!e||e.settled)return 0;const mx=res==='hp'?e.snap.maxHp:e.snap.maxMp;
 const room=Math.min(Math.floor(P.total[res].battle*mx)-e.b[res],Math.floor(P.total[res].chapter*mx)-Lg.ch[res],mx-cur);const g=Math.max(0,Math.min(Math.floor(want),room));e.b[res]+=g;Lg.ch[res]+=g;e.direct[res]+=g;return g}
/* 승리 정산: req = {won, cur:{hp,mp}, items:[{src, res, amount, budget:'passive'|'total', event:true}]}
   - 같은 전투 id 두 번째 정산 → 첫 결과 그대로 (재시도·복구 중복 없음). 패배 → 0.
   - 이벤트형 출처(event:true)는 출처별 가장 큰 1건만 (합산 아님).
   - 자동(passive) 하위 한도 → 총한도 → 실제 회복(최대치 - 현재) 순서로 자름. 내림. */
function ledgerSettle(Lg,encId,req,P){const e=Lg.enc[encId];if(!e)return {ok:false,why:'no-encounter'};if(e.settled)return Object.assign({},e.settled,{replay:true});
 const out={ok:true,hp:0,mp:0,detail:[]};if(!req.won&&P.noLossHeal){e.settled=out;return out}
 const best={};let ix=0;for(const it of req.items||[]){ix++;const k=it.src+'|'+it.res;if(it.event){if(!best[k]||best[k].amount<it.amount)best[k]=it}else{best[k+'|#'+ix]=it}}
 const cur={hp:req.cur.hp|0,mp:req.cur.mp|0};
 for(const it of Object.values(best)){const res=it.res,mx=res==='hp'?e.snap.maxHp:e.snap.maxMp;let g=Math.floor(it.amount);
  if(it.budget==='passive'){const pk=res==='hp'?'php':'pmp';g=Math.min(g,Math.floor(P.passive[res].battle*mx)-e.b[pk],Math.floor(P.passive[res].chapter*mx)-Lg.ch[pk])}
  g=Math.min(g,Math.floor(P.total[res].battle*mx)-e.b[res],Math.floor(P.total[res].chapter*mx)-Lg.ch[res],mx-(cur[res]+out[res]));g=Math.max(0,g);
  if(it.budget==='passive'){const pk=res==='hp'?'php':'pmp';e.b[pk]+=g;Lg.ch[pk]+=g}e.b[res]+=g;Lg.ch[res]+=g;out[res]+=g;out.detail.push({src:it.src,res,want:Math.floor(it.amount),got:g})}
 e.settled=out;return out}
/* 승리 정산 요청 만들기: 묶음 + 전투 요약 → items. fx2 afterWin 조건을 그대로 쓰고, 장비 자동회복·피격 크리 회복을 더함 */
function winItems(groups,sum,rng){const items=[];const snap={maxHp:sum.maxHp,maxMp:sum.maxMp};
 for(const g of groups){const act=sum.activated&&sum.activated.has(g.id);for(const e of g.effects){
  if(e.type==='postWinHeal'){const one=FX2.afterWin([Object.assign({},g,{effects:[e]})],sum);if(one.hp)items.push({src:g.id,res:'hp',amount:one.hp,budget:'passive',event:true});if(one.mp)items.push({src:g.id,res:'mp',amount:one.mp,budget:'passive',event:true})}
  else if(e.type==='postWinHealFromDmg'){const one=FX2.afterWin([Object.assign({},g,{effects:[e]})],sum);if(one.hp)items.push({src:g.id,res:'hp',amount:one.hp,budget:'passive',event:true})}
  else if(e.type==='winRegen'&&e.rollPct>0)items.push({src:g.id,res:e.res,amount:Math.floor((e.res==='hp'?snap.maxHp:snap.maxMp)*e.rollPct/100),budget:'passive',event:true});
  else if(e.type==='critTakenHeal'&&(sum.critTaken||[]).length){let mx=0;for(const d of sum.critTaken){if(rng()<e.p/100)mx=Math.max(mx,d)}if(mx)items.push({src:g.id,res:'hp',amount:Math.floor(mx*e.pct/100),budget:'passive',event:true})}}}
 return items}
/* ---------- 남용 점검 (원본에 상한이 없는 합은 위험 표시만) ---------- */
function audit(groups,P,ctx){ctx=ctx||{};const all=new Set(groups.map(g=>g.id));const m=mods(groups,Object.assign({active:all,turn:99,targets:9,single:true,rank:'최종 보스',hpPct:1,mpPct:100},ctx));const f=[];
 const disc=groups.flatMap(g=>g.effects.filter(e=>e.type==='mpCostPct').map(e=>e.v));const dsum=disc.reduce((a,b)=>a+Math.abs(b),0)/100;
 f.push({k:'mp-zero',risk:dsum>=1&&P.mpDiscountCap>=1,detail:'할인 합 '+Math.round(dsum*100)+'% → 상한 '+Math.round(P.mpDiscountCap*100)+'%'});
 f.push({k:'taken-100',risk:m.takenPct<=-100,detail:'받는 피해 합 '+m.takenPct+'% (원본 상한 없음)'});
 f.push({k:'evade',risk:m.evadePp>=50,detail:'회피 가산 합 +'+m.evadePp+'%p (원본 상한 없음, 50%p 이상 표시)'});
 const extra=groups.flatMap(g=>g.effects.filter(e=>e.type==='extraHitPct'||e.type==='chanceExtra'));f.push({k:'extra-chain',risk:false,detail:'추가 피해 '+extra.length+'개 — 추가 피해는 성공 공격 1회의 결과에만 붙고 다시 추가 피해를 부르지 않음 (깊이 1)'});
 const shields=groups.flatMap(g=>g.effects.filter(e=>e.type==='shield'));f.push({k:'shield',risk:shields.some(e=>e.dur==null),detail:'보호막 '+shields.length+'개 '+(shields.some(e=>e.dur==null)?'— 지속 턴 없는 보호막 있음':'— 모두 지속 턴 있음')+', 같은 묶음 재사용은 수명 관리(재사용 대기·중첩 상한)로'});
 f.push({k:'boss-stack',risk:m.dmgPct+m.atkPct>=200,detail:'최종 보스 상대 피해·공격 가산 합 +'+(m.dmgPct+m.atkPct)+'%'});
 return {mods:m,findings:f}}
const API={SUPER_CL,classifySuper,equipGroup,mythicGroups,policyFromV3,lifeNew,lifeUse,lifeTick,lifeActive,mods,mpCost,mpFree,ledgerNew,ledgerChapter,ledgerEnter,ledgerDirect,ledgerSettle,winItems,audit,
 superGroups(conv,cls,jobs){const want=jobs?new Set(jobs):null;return conv.supers.filter(x=>(!cls||x.cls===cls)&&(!want||want.has(x.job))).map(x=>{const c=classifySuper(x.effect);
  const dur=Math.max(1,...c.effects.map(e=>e.dur||1));return {id:'sup:'+x.id,src:x.id,kind:'super',job:x.job,cls:x.cls,effects:c.effects,unsupported:c.unsupported,status:c.status,life:{dur,cd:0,maxStack:1},draft:true}})},
 superReport(conv){const rows=conv.supers.map(x=>{const c=classifySuper(x.effect);return {id:x.id,cls:x.cls,job:x.job,text:x.effect,status:c.status,types:[...new Set(c.effects.map(e=>e.type))],unsupported:c.unsupported}});
  const byStatus={parsed:0,partial:0,unsupported:0};rows.forEach(r=>byStatus[r.status]++);return {total:rows.length,byStatus,rows}}};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else{root.BP2=root.BP2||{};root.BP2.LAB_FX3=API}
})(typeof self!=='undefined'?self:this);
