/* 두뇌 RPG · 5차 보완: 효과 엔진(lab-fx2·lab-fx3) ↔ 격리 시험 전투(lab.js) 연결 (BP2.LAB_FXLINK)
   - 시험 저장에 '효과 묶음 팩'(d.labFx)이 있을 때만 켜진다. 팩은 원본(v12·회복 v3·신화 정책)에서 화면/검사가 만들어 넣는다 — 이 모듈은 수치를 만들지 않는다.
   - 확정 전투 공식은 바꾸지 않는다. 연결은 두 갈래:
     ① 기존 엔진 입력(hook): player.dmgPct(공격·피해 가산), player.critDmgPct(크리 피해 가산) — 기존 3차 시험 연동과 같은 자리.
     ② 판정 뒤 덧씌움(overlay): 추가 피해·MP 할인/무료 환급·직접 회복·받는 피해 감소/보호막/회피·승리 회복(회복 v3 장부).
        덧씌움 값은 판정할 때 한 번 계산해 판정 기록(x.fx3)에 남기고, 다시 만들 때(rebuild)는 기록 값만 적용 → 새로고침·복구·다중 탭에서 다시 굴리지 않는다.
   - 엔진 입력이 없는 효과(크리 확률·명중·회피 확률·관통·상태 이상)는 연결하지 않고 report 에 'not-linked' 로 남긴다 (공식 변경이 필요해서). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const M=(n,g)=>isNode?require('./'+n):root.BP2[g];
const F2=M('lab-fx2.js','LAB_FX2'),F3=M('lab-fx3.js','LAB_FX3'),D=M('data.js','DATA');
const LINKED=['atkPct','dmgPct','rankDmgPct','multiTargetDmgPct','stackPerTurn','critDmgPct','chanceExtra','extraHitPct','nextAfterEvade','nextAfterDefChance','mythicEcho','mpCostPct','mythicDisc','freeChance',
 'takenPct','shield','shieldPct','manaShield','eqReduce','procReduce','extraEvade','shadowStep','evadePp','postWinHeal','postWinHealFromDmg','winRegen','directHealFromDmg','healPct'];
/* critTakenHeal(피격 크리 회복): 확정 몬스터 공격에 크리 판정이 없어 연결하지 않음 */
/* evadePp: 초필살기 '다음 피격 회피 +N%p 1회' 처럼 횟수 있는 것만 연결 (확정 방어 게이지에 회피 확률 입력이 없어 '+N%p' 를 그 피격 회피 확률로 굴림) */
/* 팩 검사: {name, groups:[{id,kind,effects,life?}], policy(policyFromV3 결과), rules(mythicRules 결과|null)} */
/* 6차: 효과 묶음 검사 강화 — 종류·효과 값 타입·범위·수명·정책 상태·신화 정책 버전·같은 부위 신화 1개 (장착 자격) */
const KINDS=['special','passive','super','equip','mythic'];
const FRAC=new Set(['mythicEcho','mythicDisc','maxHpMul','maxMpMul','extraEvade','procReduce','eqReduce','shadowStep','freeChance']);
const INT_F=new Set(['dur','turns','uses','max','min']);
function rangeOf(type,k){if(INT_F.has(k))return [0,99,true];if(k==='ratio')return [0,1];if(k==='p')return FRAC.has(type)||type==='winRegen'||type==='procPen'?[0,1]:[0,100];
 if(k==='v')return FRAC.has(type)?[0,1]:[-100,300];if(['pct','rollPct','hp','mp','rate'].includes(k))return [0,100];return [-100,300]}
function checkEffect(e){if(!e||typeof e!=='object'||typeof e.type!=='string')return 'effect';for(const [k,v] of Object.entries(e)){if(['type','src','name','clause','note','round','target','cond','on','res','budget','needs','event','k','kind','stat','mode','why','status'].includes(k))continue;
  if(v==null||typeof v==='object'||typeof v==='boolean')continue;if(typeof v!=='number'||!Number.isFinite(v))return 'effect';const [a,b,int]=rangeOf(e.type,k);if(v<a||v>b||(int&&!Number.isInteger(v)))return 'range'}return null}
function checkPack(p){if(!p||!Array.isArray(p.groups)||!p.policy||!p.policy.total)return {ok:false,why:'pack'};if(p.policy.status!=='test')return {ok:false,why:'policy'};
 const ids=new Set(),slots=new Set();for(const g of p.groups){if(!g||!g.id||ids.has(g.id)||!Array.isArray(g.effects))return {ok:false,why:'group'};ids.add(g.id);
  if(!KINDS.includes(g.kind))return {ok:false,why:'kind'};if(g.life!=null){const L=g.life;if(typeof L!=='object')return {ok:false,why:'life'};for(const k of ['dur','cd'])if(L[k]!=null&&!(Number.isInteger(L[k])&&L[k]>=0))return {ok:false,why:'life'};if(L.maxStack!=null&&!(Number.isInteger(L.maxStack)&&L.maxStack>=1))return {ok:false,why:'life'}}
  for(const e of g.effects){const w=checkEffect(e);if(w)return {ok:false,why:w,group:g.id}}
  if(g.kind==='mythic'){if(!g.uid||!g.slot)return {ok:false,why:'mythic-item'};if(slots.has(g.slot))return {ok:false,why:'slot'};slots.add(g.slot);
   const want=p.rules&&p.rules.ver;if(g.policyVer!=null&&want!=null&&g.policyVer!==want)return {ok:false,why:'policy-version'};if(g.policyVer!=null&&want==null&&p.rules)return {ok:false,why:'policy-version'}}}
 const notLinked=[];for(const g of p.groups)for(const e of g.effects)if(!LINKED.includes(e.type))notLinked.push(g.id+':'+e.type);return {ok:true,notLinked}}
const kindsOf=(rec,k)=>rec.fx3.groups.filter(g=>g.kind===k);
/* 수명 상태 다시 만들기: 사용 기록(rec.fx3use: {at, id}) + 몬스터 차례마다 턴 끝, 판정 기록의 소비(x.fx3.consume) */
function lifeAt(rec,uptoActs){const S=F3.lifeNew();const G=new Map(rec.fx3.groups.map(g=>[g.id,g]));const acts=rec.acts.slice(0,uptoActs==null?rec.acts.length:uptoActs);
 const fire=i=>{for(const u of rec.fx3use||[])if(u.at===i){const g=G.get(u.id);if(g)F3.lifeUse(S,g,'u'+i+':'+u.id)}};
 acts.forEach((a,i)=>{fire(i);const o=a.fx3;if(o&&o.consume)for(const c of o.consume)F3.lifeConsume(S,c.g,c.i,a.n);if(a.kind==='def')F3.lifeTick(S,a.n)});fire(acts.length);return S}
function ctxOf(B,rec,S){const sp=(rec.spawn||[]).find(m=>m.uid===B.target),bm=B.mons.find(m=>m.uid===B.target),tgt={rank:(sp&&sp.rank)||(bm&&(D.MONSTERS[bm.id]||{}).rank)||null};const p=B.player;/* 몬스터 등급(rank): EP1 마스터의 전투 기록 spawn 값 (엔진 몬스터에는 없음) */
 return {active:F3.lifeActive(S),life:S,turn:B.turn,targets:B.alive().length,single:B.alive().length===1,rank:tgt&&tgt.rank||null,hpPct:p.maxHp?p.hp/p.maxHp*100:100,mpPct:p.maxMp?p.mp/p.maxMp*100:100}}
/* ① 엔진 입력 (판정 앞) */
function discOf(rec,S){const act=F3.lifeActive(S);return rec.fx3.groups.flatMap(g=>(g.kind==='special'&&!act.has(g.id))?[]:g.effects.filter(e=>e.type==='mpCostPct').map(e=>e.v))}
/* 6차: MP 할인을 판정 앞 비용으로 (rec.fx3.mpv===2). 사용 가능 판정·실제 소모 모두 할인가. 5차 기록(mpv 없음)은 판정 뒤 환급 그대로 */
function mpCostFn(rec,S){if(rec.fx3.mpv!==2)return null;const disc=discOf(rec,S);const G=rec.fx3.groups;const R=rec.fx3.rules;if(!disc.length&&!(R&&G.some(g=>g.effects.some(e=>e.type==='mythicDisc'))))return null;
 return k=>{const c=R?F3.mpCostMy(k,disc,G,R,false):F3.mpCost(k,disc,rec.fx3.policy);return c.cost}}
function hooks(B,rec,S,base){const m=F3.mods(rec.fx3.groups,ctxOf(B,rec,S));return {dmgPct:(base.dmgPct|0)+(m.atkPct|0)+(m.dmgPct|0),critDmgPct:(base.critDmgPct|0)+(m.critDmgPct|0),mods:m,mpCost:mpCostFn(rec,S)}}
function rngOf(RNG,REC,bid,n){return RNG.seeded(REC.seedOf(bid+':fx3:'+n))}
/* ② 공격 판정 뒤 덧씌움 계산 (act 안에서 한 번) */
function afterAtk(B,rec,res,n,rng,st){const G=rec.fx3.groups,S=lifeAt(rec),act=F3.lifeActive(S),view=F3.lifeView(S,G);const o={n,kind:'atk',extra:0,mpBack:0,free:false,consume:[]};
 const prim=res.hits.find(h=>h.uid===res.target)||res.hits[0];const actual=prim?(prim.applied|0):0;const tgt=prim&&B.mons.find(m=>m.uid===prim.uid);
 if(res.outcome==='success'&&actual>0){const s=F2.onSuccess(view.filter(g=>g.kind!=='super'),{active:act,skill:res.skill,activation:1},rng,st);let ex=Math.floor(actual*((s.extraPct||0)+(s.extraHitPct||0))/100);
  const my=F3.mythicEcho(G,st,{turn:n,success:true,actual,targetHpLeft:tgt&&!tgt.dead?tgt.hp:0},rng);ex+=my;
  if(tgt&&!tgt.dead&&ex>0){o.extra=Math.min(ex,tgt.hp);o.uid=tgt.uid}o.extraSrc={job:s.extraPct+s.extraHitPct,mythic:my}}
 // MP: 유료 공격에 실제로 쓴 MP 에서 할인 환급, 무료 발동이면 전부 환급
 const spent=res.mp&&res.mp.spent|0;if(spent>0){const disc=G.flatMap(g=>(g.kind==='special'&&!act.has(g.id))?[]:g.effects.filter(e=>e.type==='mpCostPct').map(e=>e.v));
  const fr=F3.mpFree(st.free||(st.free={}),F3.freeChances(G),rec.fx3.policy,{n,paid:true,success:res.outcome==='success'},rng);
  if(fr.free){o.free=true;o.mpBack=spent}else if(rec.fx3.mpv===2){o.mpBack=0}else{const c=rec.fx3.rules?F3.mpCostMy(spent,disc,G,rec.fx3.rules,false):F3.mpCost(spent,disc,rec.fx3.policy);o.mpBack=Math.max(0,spent-c.cost)}}
 return o}
/* ② 몬스터 차례 뒤: 받는 피해 덧씌움 (회피·신화 감소·피해 감소·보호막·MP 대체). 엔진 피해보다 커지지 않음 */
function afterDef(B,rec,res,n,rng,st,mp){const G=rec.fx3.groups,S=lifeAt(rec),act=F3.lifeActive(S),view=F3.lifeView(S,G);const o={n,kind:'def',hpBack:0,mpUse:0,consume:[],evaded:false};
 const dmg=res.dmg|0;if(dmg<=0)return o;
 // 횟수 있는 회피(초필살기 '다음 피격 회피 1회'): 그 확률로 한 번 굴리고 소비
 for(const g of G){const on=S.on[g.id];if(!on)continue;g.effects.forEach((e,i)=>{if(e.type==='evadePp'&&e.uses!=null&&on.eff[i]&&on.eff[i].uses>0&&!o.evaded){o.consume.push({g:g.id,i});if(rng()<e.v/100)o.evaded=true}})}
 if(!o.evaded&&res.tier!=='evade'&&F3.extraEvade(G,{normalFailed:true,avoidable:true},rng))o.evaded=true;
 if(o.evaded){o.hpBack=dmg;o.why='evade';return o}
 const R=rec.fx3.rules||{eqReduceCap:null};const er=F3.eqReduce(G,R,rng,st);let d=Math.floor(dmg*(1-er));
 const ab=F2.absorb(view.filter(g=>g.kind!=='super'||act.has(g.id)).map(g=>g.kind==='super'?Object.assign({},g,{kind:'passive'}):g),{active:act,mp:mp|0},d,st);
 d=Math.min(dmg,ab.hp);o.hpBack=dmg-d;o.mpUse=ab.mp|0;o.shieldUsed=ab.shield|0;o.eqReduce=er;return o}
/* 다시 만들 때: 기록 값만 적용 (몬스터 HP·처치·단계). 플레이어 HP·MP 는 판정 기록 p 로 이미 맞춰짐 */
function replay(B,o){if(!o)return;if(o.kind==='atk'&&o.extra>0){const m=B.mons.find(x=>x.uid===o.uid);if(m&&!m.dead){m.hp=Math.max(0,m.hp-o.extra);if(m.hp<=0){m.dead=true;m.counted=true}}
  if(!B.alive().length)B.phase='win';else if(B.phase==='win')B.phase='monster';if(!B.alive().some(x=>x.uid===B.target))B.target=(B.alive()[0]||{}).uid||null}
 if(o.kind==='def'&&o.alive&&B.phase==='lose'){B.phase='player';B.turn++}}
/* 승리·패배 정산 (회복 v3 장부, 전투 id 멱등). sum 은 판정 기록에서 만든다 */
function summary(rec,maxHp,maxMp){const sum={maxHp,maxMp,hits:0,actions:0,paidHits:0,maxHit:0,activated:new Set((rec.fx3use||[]).map(u=>u.id)),hitsWhileActive:{},maxHitWhileActive:{},critTaken:[]};
 const S=F3.lifeNew();const G=new Map(rec.fx3.groups.map(g=>[g.id,g]));
 rec.acts.forEach((a,i)=>{for(const u of rec.fx3use||[])if(u.at===i){const g=G.get(u.id);if(g)F3.lifeUse(S,g,'u'+i+':'+u.id)}const on=F3.lifeActive(S);
  if(a.kind==='def'){if(a.fx3&&a.fx3.consume)for(const c of a.fx3.consume)F3.lifeConsume(S,c.g,c.i,a.n);F3.lifeTick(S,a.n);return}
  sum.actions++;for(const id of on)sum.actionsWhileActive=Object.assign(sum.actionsWhileActive||{},{[id]:((sum.actionsWhileActive||{})[id]|0)+1});
  if(a.mgOut==='success'){sum.hits++;if(a.mpSpent>0)sum.paidHits++;sum.maxHit=Math.max(sum.maxHit,a.dmg|0);for(const id of on){sum.hitsWhileActive[id]=(sum.hitsWhileActive[id]|0)+1;sum.maxHitWhileActive[id]=Math.max(sum.maxHitWhileActive[id]|0,a.dmg|0)}}});
 return sum}
const API={LINKED,checkPack,lifeAt,hooks,mpCostFn,rngOf,afterAtk,afterDef,replay,summary,kindsOf};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB_FXLINK=API;
})(typeof window!=='undefined'?window:globalThis);
