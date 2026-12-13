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
/* ---------- 신화 특수 (brainpark_mythic_special_policy_v1.json, 설계 초안 → 시험 정책만) ----------
   칸마다 후보 3개 {id, trigger, stat, value_range, proc_chance_range}. 획득 때 한 번 굴려 저장(다시 굴림 없음). 실제 드롭 확률은 원본 null → 드롭은 만들지 않는다. */
const MY_MAP={
 'successful_primary_hit|actual_primary_damage_ratio':(v,p)=>({type:'mythicEcho',ratio:v,p}),
 'paid_success_then_victory|max_mp_ratio':(v,p)=>({type:'winRegen',res:'mp',rollPct:v*100,p,cond:'paidHit',budget:'passive'}),
 'passive|mp_cost_discount':v=>({type:'mythicDisc',v}),
 'victory|max_mp_ratio':v=>({type:'winRegen',res:'mp',rollPct:v*100,budget:'passive'}),
 'critical_received_then_victory|actual_incoming_damage_ratio':(v,p)=>({type:'critTakenHeal',p:p*100,pct:v*100,budget:'passive',event:'max1'}),
 'victory|max_hp_ratio':v=>({type:'winRegen',res:'hp',rollPct:v*100,budget:'passive'}),
 'passive|max_hp_increase':v=>({type:'maxHpMul',v}),
 'passive|max_mp_increase':v=>({type:'maxMpMul',v}),
 'normal_evade_failed|extra_evade':(v,p)=>({type:'extraEvade',p}),
 'incoming_hit|damage_reduction':(v,p)=>({type:'procReduce',v,p}),
 'passive|damage_reduction':v=>({type:'eqReduce',v}),
 'passive|accuracy_add':v=>({type:'accPp',v:v*100}),
 'passive|crit_chance_add':v=>({type:'critPp',v:v*100}),
 'passive|crit_damage_add':v=>({type:'critDmgPct',v:v*100}),
 'successful_primary_attack|defense_penetration':(v,p)=>({type:'procPen',v:v*100,p}),
 'passive|evasion_add':v=>({type:'evadePp',v:v*100}),
 'evade_success|next_hit_reduction':(v,p)=>({type:'shadowStep',v,p}),
 'passive|status_resist_add':v=>({type:'mythicResist',v:v*100}),
 'successful_paid_attack|mp_free':(v,p)=>({type:'freeChance',p})};
/* 정수 %p 포함 균등 굴림 (원본 'integer percentage points inclusive, uniform proposed') */
const ppRoll=(r,rng)=>{if(!r)return null;const a=Math.round(r[0]*100),b=Math.round(r[1]*100);return (a+Math.floor(rng()*(b-a+1)))/100};
/* 획득 때 한 번: 특수 부여 확률 → 후보 3개 중 균등 → 값·발동 확률 굴림. 시험 전용 (opt.test 필수) */
function mythicRoll(pol,slot,rng,opt){/* 결과에 정책 버전을 붙여 저장 (mythicCheck 로 대조) */if(!(opt&&opt.test))throw new Error('신화 특수 굴림은 시험 전용');const G=pol.generation||{};const list=(pol.slots||{})[slot];if(!list)return {ok:false,why:'slot'};
 if(!(rng()<G.special_probability))return {ok:true,special:null};const c=list[Math.floor(rng()*list.length)];return {ok:true,special:{slot,id:c.id,value:ppRoll(c.value_range,rng),p:ppRoll(c.proc_chance_range,rng),policyVer:pol.version,uid:opt.uid||null}}}
/* 저장된 신화 특수(굴림 결과) → 효과 묶음. 모르는 trigger|stat 은 unsupported */
function mythicGroup(pol,inst,uid){const c=((pol.slots||{})[inst.slot]||[]).find(x=>x.id===inst.id);const id='my:'+(uid||inst.slot)+':'+inst.id;
 if(!c)return {id,kind:'mythic',effects:[],unsupported:[{clause:inst.id,why:'정책에 없는 신화 특수'}],status:'unsupported'};
 const f=MY_MAP[c.trigger+'|'+c.stat];if(!f)return {id,kind:'mythic',effects:[],unsupported:[{clause:c.id,why:'규칙 없음 ('+c.trigger+'|'+c.stat+')'}],status:'unsupported'};
 const e=Object.assign({src:c.id,name:c.name_ko},f(inst.value,inst.p));return {id,kind:'mythic',slot:inst.slot,uid,policyVer:pol.version==null?null:pol.version,effects:[e],unsupported:[],status:'parsed',draft:true}}
/* 저장값 검증: 장비 uid·부위·정책 버전·후보 id·값·발동 확률이 정책 범위(정수 %p) 안인지. 어긋나면 효과를 쓰지 않는다 */
function mythicCheck(pol,inst,item){const inR=(v,r)=>r==null?v==null:(typeof v==='number'&&Number.isFinite(v)&&Math.abs(v*100-Math.round(v*100))<1e-9&&v>=r[0]-1e-9&&v<=r[1]+1e-9);
 if(!inst||!inst.slot||!inst.id)return {ok:false,why:'shape'};if(inst.policyVer!==pol.version)return {ok:false,why:'policy-version'};
 const c=((pol.slots||{})[inst.slot]||[]).find(x=>x.id===inst.id);if(!c)return {ok:false,why:'candidate'};
 if(item){if(!item.uid||item.uid!==inst.uid)return {ok:false,why:'uid'};if(item.slot!==inst.slot)return {ok:false,why:'slot'};if(item.grade!=='mythic')return {ok:false,why:'grade'}}
 if(!inR(inst.value,c.value_range))return {ok:false,why:'value'};if(!inR(inst.p,c.proc_chance_range))return {ok:false,why:'proc'};return {ok:true}}
/* 정책 전체 분류 (후보 24개) */
function mythicReport(pol){const rows=[];for(const [slot,list] of Object.entries(pol.slots||{}))for(const c of list){const f=MY_MAP[c.trigger+'|'+c.stat];rows.push({slot,id:c.id,name:c.name_ko,trigger:c.trigger,stat:c.stat,status:f?'parsed':'unsupported',type:f?f(1,1).type:null})}
 return {total:rows.length,parsed:rows.filter(r=>r.status==='parsed').length,rows}}
/* 신화 시험 규칙: 원본 new_proposed_rules 의 수치를 읽는다 (키 값·문장 안 숫자). 못 읽으면 null → 해당 상한 없음으로 두고 보고 */
function mythicRules(pol){const R=pol.new_proposed_rules||{};const num=(t,re)=>{const m=String(t||'').match(re);return m?+m[1]:null};
 return {status:'test',ver:pol.version==null?null:pol.version,from:'mythic_special_policy '+(pol.version||''),grant:pol.generation&&pol.generation.special_probability,drop:pol.generation&&pol.generation.drop_probability,
  discSoft:R.mythic_cost_discount_soft_cap!=null?+R.mythic_cost_discount_soft_cap:null,discHard:R.system_cost_discount_hard_cap!=null?+R.system_cost_discount_hard_cap:null,minPaid:/minimum 1 if paid/.test(R.cost_rounding||''),
  eqReduceCap:num(R.damage_reduction,/capped at (\d+)%/)!=null?num(R.damage_reduction,/capped at (\d+)%/)/100:null,penCap:num(R.penetration,/cap (\d+)%/)!=null?num(R.penetration,/cap (\d+)%/)/100:null,
  resistCap:num(R.status_resist,/\+(\d+) percentage/),freeCap:num(R.free_mp,/<=\s*([\d.]+)/)}}
function mythicGroups(policy){if(!policy)return {groups:[],missing:'brainpark_mythic_special_policy_v1.json 없음'};return {groups:[],missing:null,report:mythicReport(policy)}}
/* --- 신화 규칙 처리 (시험) --- */
/* 추가 피해(연속 공격·화염·천둥): 플레이어 턴당 1회, 성공한 실제 주 피해만, 대상 생존 시, floor(실제 피해×비율), 남은 HP 까지. 새 방어·크리 굴림·재지정·연쇄 없음 */
function mythicEcho(groups,st,o,rng){const key='echo@'+o.turn;st.echo=st.echo||{};if(st.echo[key]!=null)return st.echo[key];let out=0;
 if(o.success&&o.actual>0&&o.targetHpLeft>0&&!o.fromProc){for(const g of groups)for(const e of g.effects)if(e.type==='mythicEcho'&&!out){if(rng()<e.p)out=Math.min(Math.floor(o.actual*e.ratio),o.targetHpLeft)}}
 st.echo[key]=out;return out}
/* MP 비용 (신화 포함): 신화 할인 합은 소프트 상한, 전체는 하드 상한, 올림, 유료면 최소 1 (무료 발동 아니면) */
function mpCostMy(base,otherDiscPcts,groups,R,free){if(!(base>0))return {cost:base,disc:0};if(free)return {cost:0,disc:1,free:true};
 const my=groups.flatMap(g=>g.effects.filter(e=>e.type==='mythicDisc').map(e=>e.v)).reduce((a,b)=>a+b,0);const myC=R.discSoft!=null?Math.min(my,R.discSoft):my;
 const other=(otherDiscPcts||[]).reduce((a,b)=>a+Math.abs(b),0)/100;const tot=R.discHard!=null?Math.min(other+myC,R.discHard):other+myC;
 let cost=Math.ceil(base*(1-tot)-1e-9);if(R.minPaid)cost=Math.max(1,cost);return {cost,disc:tot,myRaw:my,myCapped:myC}}
/* 받는 피해: 장비(신화) 감소는 곱으로 합치고 한 번에 상한, 그 뒤 기존 스킬 감소 규칙은 그대로(absorb) */
function eqReduce(groups,R,rng,st){let keep=1;for(const g of groups)for(const e of g.effects){if(e.type==='eqReduce')keep*=1-e.v;else if(e.type==='procReduce'&&rng()<e.p)keep*=1-e.v}
 if(st&&st.shadow){keep*=1-st.shadow;st.shadow=0;st.shadowUsed=(st.shadowUsed|0)+1}
 const red=1-keep;return R.eqReduceCap!=null?Math.min(red,R.eqReduceCap):red}
/* 회피 실패 뒤 위기 회피: 한 번 굴림 (피할 수 있는 공격만) */
function extraEvade(groups,o,rng){if(!o.normalFailed||!o.avoidable)return false;for(const g of groups)for(const e of g.effects)if(e.type==='extraEvade')return rng()<e.p;return false}
/* 그림자 걸음: 대기 1개까지, 회피 성공 때 굴림, 대기 중에는 새로 걸리지 않음, 다음 피해 때 소비, 전투 끝 소멸 */
function shadowOnEvade(groups,st,rng){if(st.shadow)return false;for(const g of groups)for(const e of g.effects)if(e.type==='shadowStep'&&rng()<e.p){st.shadow=e.v;return true}return false}
/* 관통: 기존 스킬 관통 + 신화(발동 시) 합, 상한 */
function penTotal(skillPen,groups,R,rng,o){let my=0;if(o&&o.success&&o.primary)for(const g of groups)for(const e of g.effects)if(e.type==='procPen'&&rng()<e.p)my+=e.v;const t=skillPen+my;return R.penCap!=null?Math.min(t,R.penCap*100):t}
/* 상태 이상 저항: 신화 기여 상한 */
function resistMy(groups,R){const v=groups.flatMap(g=>g.effects.filter(e=>e.type==='mythicResist').map(e=>e.v)).reduce((a,b)=>a+b,0);return R.resistCap!=null?Math.min(v,R.resistCap):v}
/* 무료 발동 확률: 신화 반지 + 다른 출처 → 회복 v3 확률 합 상한은 mpFree 에서 */
const freeChances=groups=>groups.flatMap(g=>g.effects.filter(e=>e.type==='freeChance').map(e=>e.p*100));
/* 장비 잠금: 전투 안에서는 장착 목록 고정 (원본 'lock loadout within encounter') */
function lockLoadout(enc,uids){const k=[...uids].sort().join(',');if(enc.loadout==null){enc.loadout=k;return {ok:true}}return enc.loadout===k?{ok:true}:{ok:false,why:'loadout-locked'}}
/* ---------- 정책 (회복 v3 원본을 실행 때 읽음) ---------- */
function policyFromV3(j){const P=j&&j.policy;if(!P)throw new Error('회복 v3 policy 없음');const f=x=>({battle:+x.battle,chapter:+x.chapter});
 return {status:'test',from:'recovery_policy_v3 '+(j.version||''),basis:P.basis,total:{hp:f(P.total.hp),mp:f(P.total.mp)},passive:{hp:f(P.passive.hp),mp:f(P.passive.mp)},
  mpDiscountCap:+P.mp_discount_cap,mpFree:{battle:+P.mp_free.battle_count,chapter:+P.mp_free.chapter_count,chanceCap:+P.mp_free.stacked_chance_cap,perSkillRoll:+P.mp_free.per_skill_roll},
  noLossHeal:!!P.no_recovery_on_loss,onceVictory:!!P.victory_once_per_encounter,persistOnResume:!!P.persist_on_resume,eventMax1:/maximum_single/.test(P.event_based_passive||''),rollRange:P.equipment_roll_pct_range||null}}
/* ---------- 수명 관리: 지속·재사용 대기·중첩 상한·판정 번호 멱등 ----------
   효과마다 따로(초필살기: 보호막 3턴·피해 감소 2턴·회피 1회 등): on[묶음 id] = {stack, eff:[{left, uses}]}. 무한 지속은 left:-1 (JSON 저장·복구 안전, Infinity 쓰지 않음) */
const INF=-1;
function lifeNew(){return {on:{},cd:{},seen:{}}}
function effLife(g,L){return (g.effects||[]).map(e=>({left:e.dur!=null?e.dur:(L.dur==null?INF:L.dur),uses:e.uses!=null?e.uses:INF}))}
/* use: 판정 번호 n 에 묶음 g 를 켠다. 같은 n 다시 → 같은 결과 (새로고침·복구 중복 없음) */
function lifeUse(S,g,n){const key=g.id+'@'+n;if(S.seen[key])return Object.assign({},S.seen[key],{replay:true});const L=g.life||{};let r;
 if((S.cd[g.id]|0)>0)r={ok:false,why:'cooldown',left:S.cd[g.id]};
 else{const cur=S.on[g.id];const max=L.maxStack||1;if(cur&&cur.stack>=max&&!L.refresh)r={ok:false,why:'active'};
  else{S.on[g.id]={stack:Math.min(max,(cur?cur.stack:0)+1),eff:effLife(g,L)};if(L.cd)S.cd[g.id]=L.cd;r={ok:true,stack:S.on[g.id].stack}}}
 S.seen[key]=r;return r}
const effOn=x=>x&&(x.left===INF||x.left>0)&&(x.uses===INF||x.uses>0);
/* tick: 판정 번호 n 의 턴 끝. 같은 n 두 번 → 한 번만. 효과마다 따로 줄이고, 모든 효과가 끝나면 묶음이 꺼진다 */
function lifeTick(S,n){const key='tick@'+n;if(S.seen[key])return false;S.seen[key]=true;
 for(const k of Object.keys(S.on)){const o=S.on[k];o.eff.forEach(x=>{if(x.left>0)x.left--});if(!o.eff.some(effOn))delete S.on[k]}
 for(const k of Object.keys(S.cd)){S.cd[k]--;if(S.cd[k]<=0)delete S.cd[k]}return true}
/* 사용 횟수가 있는 효과 소비 (예: 다음 피격 회피 1회). 같은 판정 번호 두 번 → 한 번만 */
function lifeConsume(S,gid,idx,n){const key='use@'+gid+':'+idx+'@'+n;if(S.seen[key])return false;S.seen[key]=true;const o=S.on[gid];if(!o||!effOn(o.eff[idx])||o.eff[idx].uses===INF)return false;o.eff[idx].uses--;if(!o.eff.some(effOn))delete S.on[gid];return true}
const lifeActive=S=>new Set(Object.keys(S.on));
/* 켜진 묶음에서 지금 살아 있는 효과만 남긴 묶음 목록 (효과별 지속·횟수 반영) */
function lifeView(S,groups){return groups.map(g=>{const o=S.on[g.id];if(!o||!o.eff)return g;return Object.assign({},g,{effects:g.effects.filter((e,i)=>effOn(o.eff[i]))})})}
/* JSON 저장·복구 (무한 지속 포함) */
const lifeSave=S=>JSON.stringify(S);const lifeLoad=t=>{const S=JSON.parse(t);for(const o of Object.values(S.on||{}))for(const x of o.eff||[]){if(x.left==null||!Number.isFinite(x.left))x.left=INF;if(x.uses==null||!Number.isFinite(x.uses))x.uses=INF}return S};
/* ---------- 효과 모으기: 활성·조건 반영 보정 합 (fx2 statMods 재사용 + 초필살기 조건·지속 효과) ---------- */
function mods(groups,ctx){ctx=ctx||{};if(ctx.life)groups=lifeView(ctx.life,groups);const base=FX2.statMods(groups.filter(g=>g.kind!=='super'&&g.kind!=='equip'&&g.kind!=='mythic').concat(groups.filter(g=>g.kind==='mythic').map(g=>Object.assign({},g,{kind:'passive'}))),ctx);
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
/* 챕터 입장 최대치 스냅숏(chSnap)은 챕터 한도에, 전투 입장 스냅숏(snap)은 전투 한도에 — 서로 따로 고정 */
function ledgerNew(chapterId,chSnap){return {chapter:chapterId,chSnap:chSnap?{maxHp:chSnap.maxHp|0,maxMp:chSnap.maxMp|0}:null,ch:{hp:0,mp:0,php:0,pmp:0,free:0},enc:{},cur:null}}
function ledgerChapter(Lg,chapterId,chSnap){if(Lg.chapter===chapterId)return false;Lg.chapter=chapterId;Lg.chSnap=chSnap?{maxHp:chSnap.maxHp|0,maxMp:chSnap.maxMp|0}:null;Lg.ch={hp:0,mp:0,php:0,pmp:0,free:0};Lg.cur=null;return true}
const chMax=(Lg,e,res)=>{const s=Lg.chSnap||e.snap;return res==='hp'?s.maxHp:s.maxMp};
/* 전투 입장: 최대치 스냅숏 (장비를 바꿔도 이 전투 한도는 입장 값). 같은 전투 id 로 다시 들어오면(복구) 그대로 이어 감 */
function ledgerEnter(Lg,encId,snap){if(Lg.enc[encId])return Lg.enc[encId];if(!Lg.chSnap)Lg.chSnap={maxHp:snap.maxHp|0,maxMp:snap.maxMp|0};const e={id:encId,snap:{maxHp:snap.maxHp|0,maxMp:snap.maxMp|0},b:{hp:0,mp:0,php:0,pmp:0},direct:{hp:0,mp:0},dseen:{},free:0,settled:null};Lg.enc[encId]=e;Lg.cur=encId;return e}
/* 전투 중 직접 회복(피해 비례 능동 회복): 총한도 안에서 바로. 실제 회복량만 */
/* key(판정 번호 등)가 같으면 다시 회복하지 않고 첫 결과 (새로고침·복구 중복 없음) */
function ledgerDirect(Lg,encId,res,want,cur,P,key){const e=Lg.enc[encId];if(!e||e.settled)return 0;const k=key!=null?res+'@'+key:null;if(k!=null&&e.dseen&&e.dseen[k]!=null)return e.dseen[k];
 const mx=res==='hp'?e.snap.maxHp:e.snap.maxMp,cm=chMax(Lg,e,res);
 const room=Math.min(Math.floor(P.total[res].battle*mx)-e.b[res],Math.floor(P.total[res].chapter*cm)-Lg.ch[res],mx-cur);const g=Math.max(0,Math.min(Math.floor(want),room));e.b[res]+=g;Lg.ch[res]+=g;e.direct[res]+=g;if(k!=null){e.dseen=e.dseen||{};e.dseen[k]=g}return g}
/* 승리 정산: req = {won, cur:{hp,mp}, items:[{src, res, amount, budget:'passive'|'total', event:true}]}
   - 같은 전투 id 두 번째 정산 → 첫 결과 그대로 (재시도·복구 중복 없음). 패배 → 0.
   - 이벤트형 출처(event:true)는 출처별 가장 큰 1건만 (합산 아님).
   - 자동(passive) 하위 한도 → 총한도 → 실제 회복(최대치 - 현재) 순서로 자름. 내림. */
function ledgerSettle(Lg,encId,req,P){const e=Lg.enc[encId];if(!e)return {ok:false,why:'no-encounter'};if(e.settled)return Object.assign({},e.settled,{replay:true});
 const out={ok:true,hp:0,mp:0,detail:[]};if(!req.won&&P.noLossHeal){e.settled=out;return out}
 const best={};let ix=0;for(const it of req.items||[]){ix++;const k=it.src+'|'+it.res;if(it.event){if(!best[k]||best[k].amount<it.amount)best[k]=it}else{best[k+'|#'+ix]=it}}
 const cur={hp:req.cur.hp|0,mp:req.cur.mp|0};
 for(const it of Object.values(best)){const res=it.res,mx=res==='hp'?e.snap.maxHp:e.snap.maxMp,cm=chMax(Lg,e,res);if(it.direct){out.detail.push({src:it.src,res,want:Math.floor(it.amount),got:0,why:'direct-already-in-battle'});continue}let g=Math.floor(it.amount);
  if(it.budget==='passive'){const pk=res==='hp'?'php':'pmp';g=Math.min(g,Math.floor(P.passive[res].battle*mx)-e.b[pk],Math.floor(P.passive[res].chapter*cm)-Lg.ch[pk])}
  g=Math.min(g,Math.floor(P.total[res].battle*mx)-e.b[res],Math.floor(P.total[res].chapter*cm)-Lg.ch[res],mx-(cur[res]+out[res]));g=Math.max(0,g);
  if(it.budget==='passive'){const pk=res==='hp'?'php':'pmp';e.b[pk]+=g;Lg.ch[pk]+=g}e.b[res]+=g;Lg.ch[res]+=g;out[res]+=g;out.detail.push({src:it.src,res,want:Math.floor(it.amount),got:g})}
 e.settled=out;return out}
/* 승리 정산 요청 만들기: 묶음 + 전투 요약 → items. fx2 afterWin 조건을 그대로 쓰고, 장비 자동회복·피격 크리 회복을 더함 */
function winItems(groups,sum,rng){const items=[];const snap={maxHp:sum.maxHp,maxMp:sum.maxMp};
 for(const g of groups){const act=sum.activated&&sum.activated.has(g.id);for(const e of g.effects){
  if(e.type==='postWinHeal'){const one=FX2.afterWin([Object.assign({},g,{effects:[e]})],sum);if(one.hp)items.push({src:g.id,res:'hp',amount:one.hp,budget:'passive',event:true});if(one.mp)items.push({src:g.id,res:'mp',amount:one.mp,budget:'passive',event:true})}
  else if(e.type==='postWinHealFromDmg'){const one=FX2.afterWin([Object.assign({},g,{effects:[e]})],sum);if(one.hp)items.push({src:g.id,res:'hp',amount:one.hp,budget:'passive',event:true})}
  else if(e.type==='winRegen'&&e.rollPct>0&&(e.cond!=='paidHit'||((sum.paidHits|0)>0&&rng()<e.p)))items.push({src:g.id,res:e.res,amount:Math.floor((e.res==='hp'?snap.maxHp:snap.maxMp)*e.rollPct/100),budget:'passive',event:true});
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
const API={INF,lifeConsume,lifeView,lifeSave,lifeLoad,SUPER_CL,classifySuper,equipGroup,mythicGroups,MY_MAP,mythicRoll,mythicCheck,mythicGroup,mythicReport,mythicRules,mythicEcho,mpCostMy,eqReduce,extraEvade,shadowOnEvade,penTotal,resistMy,freeChances,lockLoadout,policyFromV3,lifeNew,lifeUse,lifeTick,lifeActive,mods,mpCost,mpFree,ledgerNew,ledgerChapter,ledgerEnter,ledgerDirect,ledgerSettle,winItems,audit,
 superGroups(conv,cls,jobs){const want=jobs?new Set(jobs):null;return conv.supers.filter(x=>(!cls||x.cls===cls)&&(!want||want.has(x.job))).map(x=>{const c=classifySuper(x.effect);
  const dur=Math.max(1,...c.effects.map(e=>e.dur||1));/* 지속 턴이 원본에 없는 효과는 묶음 지속(그 초필살기의 가장 긴 지속)을 따른다 — 새 값을 만들지 않음 */return {id:'sup:'+x.id,src:x.id,kind:'super',job:x.job,cls:x.cls,effects:c.effects,unsupported:c.unsupported,status:c.status,life:{dur,cd:0,maxStack:1},draft:true}})},
 superReport(conv){const rows=conv.supers.map(x=>{const c=classifySuper(x.effect);return {id:x.id,cls:x.cls,job:x.job,text:x.effect,status:c.status,types:[...new Set(c.effects.map(e=>e.type))],unsupported:c.unsupported}});
  const byStatus={parsed:0,partial:0,unsupported:0};rows.forEach(r=>byStatus[r.status]++);return {total:rows.length,byStatus,rows}}};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else{root.BP2=root.BP2||{};root.BP2.LAB_FX3=API}
})(typeof self!=='undefined'?self:this);
