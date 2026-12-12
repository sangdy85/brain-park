/* 두뇌 RPG · 5차 시험: 스킬 공통 효과 엔진 (BP2.LAB_FX2)
   - v12 특수·패시브 효과 문장을 '절(clause)' 단위로 효과 유형에 나눈다. 원본에 있는 표현만 규칙으로 읽고, 뜻이 불명확한 절은 unsupported 로 그대로 보존한다.
   - 엔진은 순수 함수: 상시 보정(statMods)·성공 공격 때(onSuccess)·받는 피해(absorb)·전투 승리 뒤(afterWin)·MP 비용(mpCost)·턴 중첩(stack).
   - 모든 수치는 원본 초안 값이며 시험 환경 전용 (status:'draft'). 운영 전투·확정 피해/방어/성장 공식에는 연결하지 않는다.
   - 활성(지속·대기·중복 사용 방지)은 기존 lab-jobs.js 의 useFx/tickFx 를 그대로 쓴다. */
(function(root){
'use strict';
/* 효과 유형 (지시서 분류) */
const TYPES=Object.freeze({atkPct:'조건부 공격력 증가',dmgPct:'피해 증가',rankDmgPct:'보스 대상 효과',multiTargetDmgPct:'대상 수에 따른 효과',chanceExtra:'확률 추가 피해',extraHitPct:'보조 피해',
 critPp:'크리티컬 확률',critDmgPct:'크리티컬 피해',takenPct:'피해 감소',defPenPct:'방어 관통',shield:'보호막',shieldPct:'보호막 강화',manaShield:'피해 MP 대체',maxHpPct:'최대 HP',
 postWinHeal:'전투 종료 후 HP·MP 회복',postWinHealFromDmg:'전투 종료 후 HP 회복(피해 비례)',healPct:'회복량 증가',mpCostPct:'MP 소비량 감소',accPp:'명중',evadePp:'회피',
 delayChance:'상태이상(행동 지연)',enemyAtkDebuff:'상태이상(적 공격력 감소)',debuffPp:'상태이상 강화',resistPp:'상태이상 저항',stackPerTurn:'효과 지속·중첩',
 nextAfterEvade:'조건부 피해(회피 뒤)',nextAfterDefChance:'조건부 피해(방어 성공 뒤)'});
const n=x=>+x;
/* 문장 전체 규칙 (쉼표가 한 효과 안에 들어 있는 것) */
const WHOLE=[
 [/^턴마다 피해 \+(\d+)%, 받는 피해 -(\d+)%, 최대 (\d+)중첩$/,m=>[{type:'stackPerTurn',dmgPct:n(m[1]),takenPct:-n(m[2]),max:n(m[3])}]],
 [/^피격 피해 (\d+)%를 MP로 대체\(1MP=1피해\), 부족분 HP$/,m=>[{type:'manaShield',pct:n(m[1]),rate:1}]],
 [/^피격 피해 (\d+)% MP 대체\(1MP=1피해, 부족분 HP\)$/,m=>[{type:'manaShield',pct:n(m[1]),rate:1}]]];
/* 절 규칙 */
const CL=[
 [/^(?:상시\s*)?공격력\s*\+(\d+)%$/,m=>({type:'atkPct',v:n(m[1])})],
 [/^(?:상시\s*)?(?:성공 공격\s*)?총 피해\s*\+(\d+)%$/,m=>({type:'dmgPct',v:n(m[1])})],
 [/^크리\s*\+(\d+)%p$/,m=>({type:'critPp',v:n(m[1])})],
 [/^크리 피해\s*\+(\d+)%$/,m=>({type:'critDmgPct',v:n(m[1])})],
 [/^(?:상시\s*)?받는 피해\s*-(\d+)%$/,m=>({type:'takenPct',v:-n(m[1])})],
 [/^(?:상시\s*)?(?:방어\s*)?관통\s*(\d+)%$/,m=>({type:'defPenPct',v:n(m[1])})],
 [/^단일 공격 방어 관통 (\d+)%$/,m=>({type:'defPenPct',v:n(m[1]),cond:'single'})],
 [/^최대HP \+(\d+)%\(현재HP 동일 비율 유지\)$/,m=>({type:'maxHpPct',v:n(m[1]),keepRatio:true})],
 [/^최대HP (\d+)% 보호막 (\d+)턴$/,m=>({type:'shield',pct:n(m[1]),dur:n(m[2])})],
 [/^보호막 \+(\d+)%$/,m=>({type:'shieldPct',v:n(m[1])})],
 [/^회복 및 보호막 효과 \+(\d+)%$/,m=>[{type:'healPct',v:n(m[1])},{type:'shieldPct',v:n(m[1])}]],
 [/^회복량 \+(\d+)%$/,m=>({type:'healPct',v:n(m[1])})],
 [/^발동 후 승리 시 최대HP (\d+)% 회복\(전투 1회\)$/,m=>({type:'postWinHeal',hp:n(m[1]),cond:'activated'})],
 [/^활성 중 성공 적중 1회 이상이면 전투 승리 후 최대HP (\d+)% 회복\(전투 1회\)$/,m=>({type:'postWinHeal',hp:n(m[1]),cond:'hitWhileActive',min:1})],
 [/^성공 적중 1회 이상이면 전투 승리 후 최대MP (\d+)% 회복\(전투 1회\)$/,m=>({type:'postWinHeal',mp:n(m[1]),cond:'hit',min:1})],
 [/^활성 중 자신의 행동 1회 이상 완료 시 전투 승리 후 최대HP (\d+)% 회복\(전투 1회\)$/,m=>({type:'postWinHeal',hp:n(m[1]),cond:'actionWhileActive',min:1})],
 [/^자신의 행동 (\d+)회 이상 완료 시 전투 승리 후 최대HP·MP 각각 (\d+)% 회복\(전투 1회\)$/,m=>({type:'postWinHeal',hp:n(m[2]),mp:n(m[2]),cond:'action',min:n(m[1])})],
 [/^성공 공격의 실제 피해 중 가장 큰 1회 피해의 (\d+)%를 전투 승리 후 HP 회복$/,m=>({type:'postWinHealFromDmg',pct:n(m[1])})],
 [/^활성 중 성공 공격 실제 피해 중 최대 1회 피해의 (\d+)%를 전투 승리 후 HP 회복$/,m=>({type:'postWinHealFromDmg',pct:n(m[1]),cond:'active'})],
 [/^MP 비용 -(\d+)%\(올림\)$/,m=>({type:'mpCostPct',v:-n(m[1]),round:'ceil'})],
 [/^성공 (?:공격 |시 )(\d+)% 확률(?:로)? 총 피해 (\d+)% 추가$/,m=>({type:'chanceExtra',p:n(m[1]),pct:n(m[2])})],
 [/^성공 시 (\d+)% 확률로 총 피해 (\d+)% 추가\(실제 검 착용 (\d+)%\)$/,m=>({type:'chanceExtra',p:n(m[1]),pct:n(m[2]),pIf:{weapon:'검',p:n(m[3])},needs:'weaponType'})],
 [/^성공 공격(?:에)? 총 피해의 (\d+)% 보조 피해(\(활성 1회당 스킬당 1회\))?$/,m=>({type:'extraHitPct',pct:n(m[1]),oncePerSkill:!!m[2]})],
 [/^명중 \+(\d+)%p$/,m=>({type:'accPp',v:n(m[1])})],
 [/^회피 \+(\d+)%p$/,m=>({type:'evadePp',v:n(m[1])})],
 [/^회피 성공 후 다음 성공 공격 \+(\d+)% 피해, 1회$/,m=>({type:'nextAfterEvade',v:n(m[1]),once:true})],
 [/^방어 성공 (\d+)% 확률 다음 공격 \+(\d+)%$/,m=>({type:'nextAfterDefChance',p:n(m[1]),v:n(m[2])})],
 [/^중간보스·군단장·최종보스 피해 \+(\d+)%$/,m=>({type:'rankDmgPct',v:n(m[1]),ranks:['중간 보스','군단장','최종 보스']})],
 [/^공격 대상 (\d+)명 이상이면 전체 피해 \+(\d+)%$/,m=>({type:'multiTargetDmgPct',min:n(m[1]),v:n(m[2])})],
 [/^성공 공격 (\d+)% 확률 주 대상 행동 지연 1회$/,m=>({type:'delayChance',p:n(m[1]),turns:1})],
 [/^적 공격력 -(\d+)%\(적중 대상 (\d+)턴\)$/,m=>({type:'enemyAtkDebuff',v:-n(m[1]),dur:n(m[2]),target:'hit'})],
 [/^공격·방어 약화 효과 \+(\d+)%p$/,m=>({type:'debuffPp',v:n(m[1])})],
 [/^상태 이상 저항 \+(\d+)%p$/,m=>({type:'resistPp',v:n(m[1])})]];
/* 불명확(이유 기록): 공격 속성 태그가 원본 공격 스킬 자료에 없음, 새 체계(소환·드론·원소 반응·생기·정화·무기 변경·선택) */
const UNCLEAR=[[/^(마법|속성|기공|마력 무기|복합|정령)(?: 공격)?(?: 총)? 피해 \+(\d+)%$|^(?:마법|속성) 공격 총 피해 \+(\d+)%$|^복합 공격 \+(\d+)%$|^정령 공격 추가 피해 \+(\d+)%$/,'공격 속성 구분(마법·속성·기공 등)이 원본 공격 스킬 자료에 없음'],
 [/영력 피해/,'영력 피해 체계 없음'],[/원소/,'원소 반응·원소 추가 체계 없음'],[/드론|기계 보조/,'기계·드론 보조 체계 없음'],[/생기/,'생기 저장 체계 없음'],[/정화/,'정화 체계 없음'],
 [/→|장비 능력치 유지/,'무기 변경 체계 없음'],[/선택/,'발동 때 선택하는 화면·규칙 없음'],[/백호|청룡|주작|현무/,'사신 소환 체계 없음']];
/* 최상위 쉼표·세미콜론으로 나누기 (괄호 안 쉼표는 유지). '1회' 같은 꼬리 절은 앞 절에 붙인다 */
function split(t){const out=[];let d=0,cur='';for(const ch of String(t||'')){if(ch==='('){d++}else if(ch===')'){d--}if((ch===','||ch===';')&&d===0){out.push(cur.trim());cur=''}else cur+=ch}if(cur.trim())out.push(cur.trim());
 const m=[];for(const c of out){if(/^\d+회$/.test(c)&&m.length)m[m.length-1]+=', '+c;else m.push(c)}return m}
function classify(text){const t=String(text||'').trim();for(const [re,f] of WHOLE){const m=t.match(re);if(m)return {text:t,effects:f(m),unsupported:[],status:'parsed'}}
 const effects=[],unsupported=[];for(const c of split(t)){const r=CL.find(([re])=>re.test(c));if(r){const v=r[1](c.match(r[0]));(Array.isArray(v)?v:[v]).forEach(e=>effects.push(Object.assign({clause:c},e)));continue}
  const u=UNCLEAR.find(([re])=>re.test(c));unsupported.push({clause:c,why:u?u[1]:'규칙 없음'})}
 return {text:t,effects,unsupported,status:!unsupported.length?(effects.some(e=>e.needs)?'partial':'parsed'):effects.length?'partial':'unsupported'}}
/* ---------- 엔진 ---------- */
const Z=()=>({atkPct:0,dmgPct:0,critPp:0,critDmgPct:0,takenPct:0,defPenPct:0,accPp:0,evadePp:0,mpCostPct:0,maxHpPct:0,resistPp:0,healPct:0,shieldPct:0,debuffPp:0});
/* 상시·활성 보정 합. ctx: {turn, targets, single, rank, active:Set(효과 묶음 id)} — 묶음 = {id, kind, effects} */
function statMods(groups,ctx){ctx=ctx||{};const m=Z();for(const g of groups||[]){if(g.kind==='special'&&!(ctx.active&&ctx.active.has(g.id)))continue;
  for(const e of g.effects){switch(e.type){
   case 'atkPct':case 'dmgPct':case 'critPp':case 'critDmgPct':case 'takenPct':case 'accPp':case 'evadePp':case 'mpCostPct':case 'maxHpPct':case 'resistPp':case 'healPct':case 'shieldPct':case 'debuffPp':m[e.type]+=e.v;break;
   case 'defPenPct':if(e.cond!=='single'||ctx.single)m.defPenPct+=e.v;break;
   case 'rankDmgPct':if(ctx.rank&&e.ranks.includes(ctx.rank))m.dmgPct+=e.v;break;
   case 'multiTargetDmgPct':if((ctx.targets|0)>=e.min)m.dmgPct+=e.v;break;
   case 'stackPerTurn':{const k=Math.min(e.max,Math.max(0,ctx.turn|0));m.dmgPct+=k*e.dmgPct;m.takenPct+=k*e.takenPct;break}}}}
 return m}
/* MP 비용: 감소율 적용 뒤 올림 (원본 '(올림)') */
function mpCost(base,mods){if(!(base>0))return base;const p=(mods&&mods.mpCostPct)||0;return Math.max(0,Math.ceil(base*(1+p/100)-1e-9))}
/* 성공 공격 한 번: 확률 추가 피해·보조 피해·행동 지연. st 는 전투 상태 (once 기록) */
function onSuccess(groups,ctx,rng,st){ctx=ctx||{};st=st||{};st.once=st.once||{};const out={extraPct:0,extraHitPct:0,delay:false,rolls:[]};
 for(const g of groups||[]){if(g.kind==='special'&&!(ctx.active&&ctx.active.has(g.id)))continue;for(const e of g.effects){
  if(e.type==='chanceExtra'){const p=(e.pIf&&ctx.weapon===e.pIf.weapon)?e.pIf.p:e.p;const r=rng();out.rolls.push(r);if(r<p/100)out.extraPct+=e.pct}
  else if(e.type==='extraHitPct'){const k=g.id+'|'+(ctx.skill||'');if(e.oncePerSkill){const a=st.once[k]||0;if(a>=(ctx.activation||1))continue;st.once[k]=ctx.activation||1}out.extraHitPct+=e.pct}
  else if(e.type==='delayChance'){const r=rng();out.rolls.push(r);if(r<e.p/100)out.delay=true}
  else if(e.type==='enemyAtkDebuff')out.debuff={atkPct:e.v,dur:e.dur}}}
 if(st.nextPct){out.extraPct+=st.nextPct;st.nextPct=0}   // 회피·방어 성공 뒤 다음 성공 공격 1회
 return out}
/* 몬스터 차례 결과: 'evade'(회피 성공)·'defOk'(방어 성공) → 다음 성공 공격 보너스 (1회, 겹치면 큰 값) */
function onDefend(groups,ev,rng,st){st=st||{};for(const g of groups||[])for(const e of g.effects){
  if(ev==='evade'&&e.type==='nextAfterEvade')st.nextPct=Math.max(st.nextPct||0,e.v);
  else if((ev==='defOk'||ev==='evade')&&e.type==='nextAfterDefChance'){if(rng()<e.p/100)st.nextPct=Math.max(st.nextPct||0,e.v)}}return st}
/* 받는 피해: 감소율 → 보호막 → MP 대체 → HP. 반올림은 내림 (피해가 원래보다 커지지 않게), 0 피해 허용 (확정 minHit1:false 와 같음) */
function absorb(groups,ctx,dmg,st){ctx=ctx||{};st=st||{};const m=statMods(groups,ctx);let d=Math.max(0,Math.floor(dmg*(1+m.takenPct/100)));let sh=0;
 if(st.shield>0){sh=Math.min(st.shield,d);st.shield-=sh;d-=sh}let mp=0;
 for(const g of groups||[]){if(g.kind==='special'&&!(ctx.active&&ctx.active.has(g.id)))continue;for(const e of g.effects)if(e.type==='manaShield'){const want=Math.floor(d*e.pct/100);const use=Math.min(want,Math.max(0,(ctx.mp|0)-mp));mp+=use;d-=use}}
 return {hp:d,shield:sh,mp}}
/* 보호막 켜기 (특수 발동 때): 최대 HP × pct × (1 + 보호막 강화) */
function shieldOn(groups,g,maxHp,mods){const e=g.effects.find(x=>x.type==='shield');if(!e)return 0;return Math.floor(maxHp*e.pct/100*(1+((mods&&mods.shieldPct)||0)/100))}
/* 전투 승리 뒤 회복 (전투 1회): sum = {maxHp,maxMp,hits,actions,activated:Set, hitsWhileActive:{id:n}, actionsWhileActive:{id:n}, maxHit, maxHitWhileActive:{id:n}} */
function afterWin(groups,sum){let hp=0,mp=0;const heal=1+(statMods(groups.filter(g=>g.kind!=='special'),{}).healPct||0)/100;
 for(const g of groups||[]){const act=sum.activated&&sum.activated.has(g.id);for(const e of g.effects){
  if(e.type==='postWinHeal'){let ok=false;if(e.cond==='activated')ok=act;else if(e.cond==='hitWhileActive')ok=act&&((sum.hitsWhileActive||{})[g.id]|0)>=e.min;else if(e.cond==='hit')ok=(sum.hits|0)>=e.min;
    else if(e.cond==='actionWhileActive')ok=act&&((sum.actionsWhileActive||{})[g.id]|0)>=e.min;else if(e.cond==='action')ok=(sum.actions|0)>=e.min;
    if(ok){if(e.hp)hp+=Math.floor(sum.maxHp*e.hp/100*heal);if(e.mp)mp+=Math.floor(sum.maxMp*e.mp/100)}}
  else if(e.type==='postWinHealFromDmg'){const base=e.cond==='active'?(act?((sum.maxHitWhileActive||{})[g.id]|0):0):(sum.maxHit|0);hp+=Math.floor(base*e.pct/100*heal)}}}
 return {hp,mp}}
/* v12 변환 결과(lab-v12.js convert)의 특수·패시브 → 효과 묶음. 특수는 기존 lab-jobs 활성 엔진용 dur·cd 포함 */
function groupsOf(conv,cls,jobs){const want=new Set(jobs||[]);return conv.specials.concat(conv.passives).filter(x=>x.cls===cls&&want.has(x.job)).map(x=>{const c=classify(x.text);
 return {id:'v12:'+x.id,src:x.id,kind:x.kind,name:x.name,job:x.job,stage:x.stage,dur:x.dur,cd:x.cd,effects:c.effects,unsupported:c.unsupported,status:c.status,draft:true}})}
function report(conv){const rows=conv.specials.concat(conv.passives).map(x=>{const c=classify(x.text);return {id:x.id,cls:x.cls,job:x.job,kind:x.kind,text:x.text,status:c.status,types:[...new Set(c.effects.map(e=>e.type))],unsupported:c.unsupported}});
 const byType={},byStatus={parsed:0,partial:0,unsupported:0};for(const r of rows){byStatus[r.status]++;for(const t of r.types)byType[t]=(byType[t]||0)+1;if(r.unsupported.length)byType['(unsupported 절)']=(byType['(unsupported 절)']||0)+r.unsupported.length}
 return {total:rows.length,byStatus,byType,rows}}
const API={TYPES,split,classify,statMods,mpCost,onSuccess,onDefend,absorb,shieldOn,afterWin,groupsOf,report};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else{root.BP2=root.BP2||{};root.BP2.LAB_FX2=API}
})(typeof self!=='undefined'?self:this);
