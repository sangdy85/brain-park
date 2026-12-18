/* 두뇌 RPG · 6차 시험: 공격 스킬 256칸 대조 + 기존 엔진이 지원하지 않는 효과의 '후보 판정기' (BP2.LAB_FX4)
   - 운영 규칙과 분리된 별도 시험 경로다. 확정 전투 공식(피해·방어 뺄셈·크리 10%·minHit1:false)은 건드리지 않고, 시험 화면에도 자동 연결하지 않는다.
   - 판정 수치는 코드에 넣지 않는다: paramsFromV12(v12 JSON) 가 원본 rules 문장에서 실행 때 읽는다. 문장에서 찾지 못한 값은 null → 그 규칙은 꺼짐('정책 결정 필요').
     원본이 '제안'·'해석안'·'검토안'으로 적은 값은 proposal 표시를 함께 돌려준다. CI 는 합성 값으로만 검사한다.
   - 대상: 크리 확률, 명중·회피, 방어 관통·방어 약화, 적 공격력 감소, 상태 이상(화상·독·빙결·기절·행동 지연)·저항·면역, 보호막 처리 순서, 직업 자원(최대 N·공유), 표식.
   - 소환·원소 반응·정령·기계/드론·무기 변경·영력 등은 원본 규칙이 없어 판정기를 만들지 않는다 (policy).
   - 공격 스킬 256칸: v12 칸 → 엔진 스킬 모양 변환(시험), 효과 절 분류, 5단계 상태(완전·일부·미검증·미지원·정책 결정 필요). */
(function(root){
'use strict';
const n=x=>+x;const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

/* ---------- 원본 rules 문장 → 후보 판정 값 ---------- */
const PARAM_RE={
 critBase:[/기본 크리 (\d+)%\+보너스/,1],critCap:[/기본 크리 \d+%\+보너스, 상한 (\d+)%( 제안)?/,1,2],
 hitBase:[/기본 (\d+)%에서 적 회피 차감/,1],
 penCap:[/방어 관통 합산 상한 (\d+)%/,1],
 weakCap:[/공격·방어 약화 합산 각각 (\d+)% 상한/,1],
 bonusCap:[/추가 피해 보너스 합산 상한 \+(\d+)%( 제안)?/,1,2],
 bossMid:[/보스 확률 배율 중간([\d.]+)/,1],bossLegion:[/군단장([\d.]+)\//,1],bossFinal:[/최종([\d.]+)\./,1],
 immuneActs:[/해제 직후 해당 적 다음 (\d+)회 행동까지 행동불가 재적용 면역/,1],
 burnTurns:[/화상 수치 미기재 시 (\d+)턴 \d+%\/턴/,1],burnPct:[/화상 수치 미기재 시 \d+턴 (\d+)%\/턴/,1],
 resMax:[/최대(\d+)\(명시 예외 제외\)/,1],
 markActs:[/기본 (\d+)회 대상 행동 유지/,1]};
function paramsFromV12(J){const txt=(J&&Array.isArray(J.rules)?J.rules:[]).map(r=>r&&r.rule||'').join('\n');const P={proposal:{}};
 for(const [k,[re,g,pg]] of Object.entries(PARAM_RE)){const m=txt.match(re);P[k]=m?n(m[g]):null;if(m&&pg&&m[pg])P.proposal[k]=true}
 P.source=J&&J.version||null;return P}
const missing=P=>Object.keys(PARAM_RE).filter(k=>P[k]==null);

/* ---------- 판정 함수 (모두 순수, rng 는 호출자가 줌) ---------- */
// 크리 확률: 기본 + 보너스(%p), 상한. 값 없으면 null (판정 안 함 → 확정 엔진의 고정 10% 그대로)
function critChance(P,bonusPp){if(P.critBase==null)return null;const cap=P.critCap==null?100:P.critCap;return clamp(P.critBase+(bonusPp||0),0,cap)/100}
// 명중: 기본 - 적 회피 + 명중 보너스, 0~100
function hitChance(P,accPp,enemyEvadePp){if(P.hitBase==null)return null;return clamp(P.hitBase-(enemyEvadePp||0)+(accPp||0),0,100)/100}
// 유효 방어 = 방어 × (1-약화) × (1-관통), 약화·관통은 각각 상한
function effDef(P,def,weakPct,penPct){if(P.penCap==null||P.weakCap==null)return null;const w=clamp(weakPct||0,0,P.weakCap)/100,p=clamp(penPct||0,0,P.penCap)/100;return (def||0)*(1-w)*(1-p)}
// 원본 방어 계산 후보: 피해×100/(100+유효 방어). 확정 엔진은 몬스터 방어 미적용(P4) — 후보 경로에서만
const defDamage=(dmg,ed)=>ed==null?null:dmg*100/(100+ed);
// 적 공격력 약화 합 (상한)
function atkDebuff(P,list){if(P.weakCap==null)return null;return clamp((list||[]).reduce((s,x)=>s+(x.v||0),0),0,P.weakCap)}
// 보스 등급 확률 배율
function rankMult(P,rank){if(rank==='중간 보스')return P.bossMid;if(rank==='군단장')return P.bossLegion;if(rank==='최종 보스')return P.bossFinal;return 1}

/* 상태: 대상별 {ctrl:{kind,left}|null, immune:n, dot:{kind,pct|flat,left}|null, marks:{kind:{left}}, debuff:{atk:[{v,left}],def:[{v,left}]}} */
const blank=()=>({ctrl:null,immune:0,dot:null,marks:{},debuff:{atk:[],def:[]}});
const CTRL=['freeze','stun','delay'],DOT=['burn','poison'];
// 상태 이상 부여: 행동불가류는 보스 배율·면역, 지속 피해는 중첩 금지(큰 값 유지·기간 갱신)
function applyStatus(P,S,e,rank,rng){const st=S||blank();
 if(CTRL.includes(e.kind)){if(P.immuneActs==null)return {st,ok:false,why:'policy'};const m=rankMult(P,rank);if(m==null)return {st,ok:false,why:'policy'};
  if(st.immune>0)return {st,ok:false,why:'immune'};if(st.ctrl)return {st,ok:false,why:'already'};const p=(e.p||0)/100*m;if(!(rng()<p))return {st,ok:false,why:'miss',p};
  st.ctrl={kind:e.kind,left:1};return {st,ok:true,p}}
 if(DOT.includes(e.kind)){const turns=e.turns!=null?e.turns:P.burnTurns,pct=e.pct!=null?e.pct:(e.flat==null?P.burnPct:null);if(turns==null||(pct==null&&e.flat==null))return {st,ok:false,why:'policy'};
  if(e.p!=null&&!(rng()<e.p/100))return {st,ok:false,why:'miss'};const v=e.flat!=null?e.flat:pct;const cur=st.dot;
  if(cur&&cur.kind===e.kind&&(cur.v>v))cur.left=turns;else st.dot={kind:e.kind,v,flat:e.flat!=null,base:e.base||0,left:turns};return {st,ok:true}}
 return {st,ok:false,why:'kind'}}
// 적 행동 시작: 지속 피해 → 행동불가면 건너뜀(면역 시작) → 행동 끝에 표식·약화 감소
function enemyTurn(P,S){const st=S||blank();let dot=0,skip=false;
 if(st.dot&&st.dot.left>0){dot=st.dot.flat?st.dot.v:Math.max(0,Math.floor(st.dot.base*st.dot.v/100));st.dot.left--;if(!st.dot.left)st.dot=null}
 if(st.ctrl){skip=true;st.ctrl=null;st.immune=P.immuneActs||0}else if(st.immune>0)st.immune--;
 for(const k of Object.keys(st.marks)){st.marks[k].left--;if(st.marks[k].left<=0)delete st.marks[k]}
 for(const t of ['atk','def'])st.debuff[t]=st.debuff[t].map(x=>Object.assign({},x,{left:x.left-1})).filter(x=>x.left>0);
 return {st,dot,skip}}
// 표식: 대상당 종류별 1개, 재부여 갱신. field 종류는 전장당 1대상
function mark(P,field,uid,kind,o){o=o||{};if(P.markActs==null&&o.acts==null)return {ok:false,why:'policy'};const acts=o.acts!=null?o.acts:P.markActs;
 if(o.fieldOne)for(const [u,st] of Object.entries(field))if(u!==uid&&st.marks[kind])delete st.marks[kind];
 const st=field[uid]||(field[uid]=blank());st.marks[kind]={left:acts};return {ok:true}}
const consumeMark=(field,uid,kind)=>{const st=field[uid];if(!st||!st.marks[kind])return false;delete st.marks[kind];return true};
// 직업 자원: 최대 N, 전투 시작 0, 성공·적중 시만 획득·소비, 같은 이름은 공유
function resGain(P,R,name,o){o=o||{};const max=o.max!=null?o.max:P.resMax;if(max==null)return {R,ok:false,why:'policy'};if(!o.success||!o.hit)return {R,ok:false,why:'no-hit'};
 R[name]=Math.min(max,(R[name]|0)+(o.k||1));return {R,ok:true,v:R[name]}}
function resSpend(R,name,o){o=o||{};if(!o.success||!o.hit)return {R,ok:false,why:'no-hit',used:0};const have=R[name]|0;const want=o.all?have:(o.k||1);if(have<want||!want)return {R,ok:false,why:'short',used:0};R[name]=have-want;return {R,ok:true,used:want}}
// 들어오는 피해: 받는 피해 감소(곱) → 적 공격 약화 → 보호막 → HP. 원본 처리 순서(방어/감소 → 보호막 → 실제 HP)
function incoming(dmg,o){o=o||{};let d=Math.max(0,dmg);const red=clamp(o.takenPct||0,0,100),deb=clamp(o.atkDebuffPct||0,0,100);d=d*(1-deb/100)*(1-red/100);d=Math.round(d);
 const sh=Math.max(0,o.shield||0),abs=Math.min(sh,d);return {hp:d-abs,shieldUsed:abs,shieldLeft:sh-abs,afterReduce:d}}
// 보호막 소비 → 추가 피해: 소비량(보호막×비율)을 추가 피해로, 기본 총 피해×상한 까지
function shieldSpend(shield,pct,base,capPct){const use=Math.floor((shield||0)*pct/100);const add=Math.min(use,Math.floor((base||0)*capPct/100));return {spent:use,add,left:(shield||0)-use}}
// 공격 후보 계산: 기본 피해 → 보너스 합(상한) → 크리 → 대상 배율 → 명중 → 방어 → 보호막(몬스터) → HP
function resolveAttack(P,a,rng){const steps=[];let raw=a.base;steps.push(['base',raw]);
 const bonus=(a.bonusPct||[]).reduce((s,x)=>s+x,0),cap=P.bonusCap==null?Infinity:P.bonusCap;const b=Math.min(bonus,cap);raw=raw*(1+b/100);steps.push(['bonus',b]);
 const cc=critChance(P,a.critPp);const cr=a.forceCrit!=null?a.forceCrit:(cc!=null?rng()<cc:null);if(cr&&a.critMult)raw=raw*a.critMult;if(cr&&a.critDmgPct)raw=raw*(1+a.critDmgPct/100);steps.push(['crit',cr]);
 raw=raw*(a.ratio==null?1:a.ratio);const hc=hitChance(P,a.accPp,a.evadePp);const hit=hc==null?true:rng()<hc;steps.push(['hit',hit,hc]);if(!hit)return {dmg:0,hit:false,crit:cr,steps};
 const ed=effDef(P,a.def||0,a.weakPct,a.penPct);const d=ed==null?raw:defDamage(raw,ed);steps.push(['def',ed]);const fin=Math.round(d);const sh=Math.min(a.shield||0,fin);steps.push(['shield',sh]);
 return {dmg:fin-sh,shieldUsed:sh,hit:true,crit:cr,steps}}

/* ---------- 공격 스킬 칸 효과 절 분류 ---------- */
const POLICY_SYS=/보스·단독전|공격 모드|공격 후 [음양]|음·양|원소|정령|기계|드론|장치|과충전|소환|사신|수호령|영력|영적|무기|마력검|검 상태|실제 검|지팡이|분신|용의 각성|마나 순환|마력 방벽|결계|음양|음이면|양이면|씨앗|생기|백호|청룡|주작|현무|3속성|순환|다수전|숙련/;
const ACL=[
 [/^(없음|크리 별도 피해 없음|전체 \d+ 분배|전체 피해(?: 균등)? 분배|여러 적 균등 배분|먼저 선택한 적에 잔여타|동일 피해|장비 합산 1회|\d대 ?\d+(?:\/\d+)*(?:타|발)?.*|1대\d+발|기본 1세트와 동일 ID.*|단일 화살 \d+% 적중|적 추가 1명당 1발 추가|표식 대상 우선 배분.*|표식 대상 우선|주 대상|최대3|대상당1개|소모|소모 없음|기록 소모|기록 소비|1회|1회 행동|2턴|3턴|주변 전이 \d+%|복수 대상 시 전체 피해.*구체별 분배)$/,'base'],
 [/^(광역 배율.*제안|복수 \d+% 적중\(해석안\)|\d+% 확률\(제안\)|기절 \d+% 1회 행동\(원문\))$/,'proposal'],
 [/^(?:전체 )?피해 \+\d+%$|^전체 피해 \+\d+%$/,'dmg'],
 [/실제 (?:HP )?피해(?:의)? \d+% (?:HP )?회복|실제 피해 \d+% 회복|\d+% HP 회복|MP 회수|전투 중 능동 회복|MP \d+% 실제 피해 회수|최대 실제 소비 MP|실제 비용 상한|최대MP \d+% 회복|과잉 피해 제외|회복 한도/,'heal'],
 [/^(?:방어 모드 )?최대HP \d+% 보호막/,'shield'],
 [/관통/,'pen'],[/적 방어 -|^방어 -\d+%|방어 약화된 적|표식 시 방어 -/,'defDebuff'],
 [/적 공격(?:력)? -|^공격 -\d+%|감전|주 대상 공격 -/,'atkDebuff'],
 [/화상|화염 \d+% \d+턴|독 \d+%|고정 피해\/턴|실제 피해 \d+%\/턴|최초 실제 피해/,'dot'],[/빙결|기절|행동 지연/,'ctrl'],[/상태 이상 1개 해제/,'cleanse'],
 [/크리/,'crit'],[/명중/,'acc'],[/회피/,'evade'],[/다음 피격(?: 피해)? -\d+%/,'taken'],
 [/흐름|연계|집중|의지|룬|충전|장전|리듬|조준|기운|내공|콤보|^1당 (?:피해 )?\+\d+%/,'resource'],[/소비량만큼 추가 피해|보호막 50% 소비/,'shieldSpend'],
 [/표식|인장/,'mark'],
 [/직전 (?:공격|방어|회피)|HP \d+% 이하|MP \d+% 이상|보호막 있으면|막은 피해|방벽 흡수|상한$/,'cond'],
 [/현재HP \d+% 소비/,'hpCost']];
// 각 분류의 처리 경로: engine(확정 엔진 그대로) / linked(5차 시험 전투 연결) / cand(6차 후보 판정기) / policy / none
const ROUTE={base:'engine',dmg:'linked',heal:'linked',shield:'linked',taken:'linked',cond:'linked',pen:'cand',defDebuff:'cand',atkDebuff:'cand',dot:'cand',ctrl:'cand',crit:'cand',acc:'cand',evade:'cand',resource:'cand',mark:'cand',cleanse:'cand',hpCost:'cand',shieldSpend:'cand',proposal:'policy',policy:'policy',unknown:'none'};
function clauseKind(c){if(POLICY_SYS.test(c))return 'policy';for(const [re,k] of ACL)if(re.test(c))return k;return 'unknown'}
const ENGINE_FREEZE=/^(?:적중 성공 시 )?빙결 (\d+)%(?:, ?1회 행동| 1회)?$/;
/* 대상 모양: 확정 엔진이 그대로 낼 수 있는 것 S·D(합=전체)·E(균등 분할)·A60/A70(대상 수별 같은 배율). P(주 대상 100%+주변)·C(전이)·O(구체 배분)는 대상별 배율 → 엔진에 없음 */
function shapeOf(a){const t=a.target;if(t==='S')return {ok:true,shape:'single'};
 /* D: 타격 합 = 전체, 대상별 타격 수 불명확하면 균등(원본 규칙) → 엔진 분할 광역. 문장에 대상 수별 타격 계획(2대 2/1타 등)이 있으면 그 계획은 엔진에 없음 */
 if(t==='D')return /\d대 ?\d+\/\d/.test(String(a.effect||''))?{ok:false,shape:'multi-hit-plan',why:'대상 수별 타격 배분 계획이 확정 엔진에 없음'}:{ok:true,shape:'split'};if(t==='E')return {ok:true,shape:'split'};
 if(/^A\d+$/.test(t))return {ok:true,shape:'aoe-pct'};if(t==='B'||t==='R')return {ok:'engine-only',shape:t==='B'?'volley':'rain'};return {ok:false,shape:t,why:'대상별 배율(주 대상·전이·구체 배분)이 확정 엔진에 없음'}}
// 칸 → 시험 엔진 스킬 (등록은 호출자가, 'v12:' 접두). aoe-pct 는 target_rule 의 2명·3명 배율을 읽음
function toEngineSkill(a){const sh=shapeOf(a);if(sh.ok!==true)return {ok:false,why:sh.why||'엔진 전용 모양(연속 활·화살 비)은 엔진 설정값을 씀',shape:sh.shape};
 const sk={id:'v12:'+a.entry,cls:a.cls,cat:a.cat,n:a.name,desc:'v12 원본 칸 (시험)',dmg:a.normal.slice(),crit:a.critical&&!(a.critical[0]===a.normal[0]&&a.critical[1]===a.normal[1])?a.critical.slice():null,lab:true,v12:a.entry};
 if(sh.shape==='split'){sk.aoe={type:'split'};if(a.target==='D')sk.note='다단 D: 타격 합 = 전체, 여러 대상이면 균등 분할 (원본 규칙)'}
 if(sh.shape==='aoe-pct'){const m2=String(a.rule||'').match(/2명 각(\d+)%/),m3=String(a.rule||'').match(/3명 각(\d+)%/);if(!m2||!m3)return {ok:false,why:'광역 배율 문장 없음',shape:sh.shape};sk.aoe={type:'pct',pct:{2:n(m2[1])/100,3:n(m3[1])/100}}}
 const fz=String(a.effect||'').split(/[,;]\s*/).map(s=>s.trim()).map(s=>s.match(ENGINE_FREEZE)).find(Boolean);if(fz)sk.status={freeze:n(fz[1])/100};
 return {ok:true,skill:sk,shape:sh.shape}}
/* 5단계 상태: full / partial / unverified / unsupported / policy
   verified: 시험 전투에서 실제 피해 범위·대상 수가 맞았는지 (호출자가 넣음; 없으면 미검증) */
function classifyAttack(a,o){o=o||{};const clauses=String(a.effect||'').split(/[,;]\s*|\.\s+/).map(s=>s.trim()).filter(Boolean);const kinds=clauses.map(c=>({clause:c,kind:clauseKind(c),route:null}));kinds.forEach(k=>{k.route=ROUTE[k.kind];if(k.kind==='ctrl'&&ENGINE_FREEZE.test(k.clause))k.route='engine'});
 const sh=shapeOf(a),conv=toEngineSkill(a);const why=[];const routes=new Set(kinds.map(k=>k.route));
 if(o.confirmedDiff&&o.confirmedDiff.length)why.push('확정 정책 값을 씀 (원본과 다름: '+o.confirmedDiff.join(', ')+')');if(o.engineId)why.push('확정 엔진 스킬 '+o.engineId);
 let status;
 if(routes.has('policy'))status='policy';
 else if(routes.has('none'))status='unsupported';
 else if(sh.ok===false&&!o.engineId)status='partial';
 else if(routes.has('cand')||routes.has('linked'))status='partial';
 else status=o.verified===true?'full':o.verified===false?'unverified':'unverified';
 if(sh.ok===false&&!o.engineId)why.push(sh.why);if(routes.has('cand'))why.push('후보 판정기 경로만 (확정 엔진 미연결)');if(routes.has('linked'))why.push('공격 스킬 효과는 시험 전투 묶음에 연결 안 됨 (특수·패시브만 연결)');
 if(routes.has('none'))why.push('규칙 없는 절: '+kinds.filter(k=>k.route==='none').map(k=>k.clause).join(' / '));
 if(routes.has('policy'))why.push('원본 제안·해석안이거나 원본 규칙이 없는 체계: '+kinds.filter(k=>k.route==='policy').map(k=>k.clause).join(' / '));
 return {id:a.id,entry:a.entry,cls:a.cls,job:a.job,stage:a.stage,cat:a.cat,name:a.name,target:a.target,shape:sh.shape,convertible:conv.ok,clauses:kinds,status,why}}
const STATUS_KO={full:'완전 지원',partial:'일부 지원',unverified:'구현됐으나 실제 발동 미검증',unsupported:'미지원',policy:'정책 결정 필요'};

const API={paramsFromV12,missing,critChance,hitChance,effDef,defDamage,atkDebuff,rankMult,blank,applyStatus,enemyTurn,mark,consumeMark,resGain,resSpend,incoming,shieldSpend,resolveAttack,clauseKind,shapeOf,toEngineSkill,classifyAttack,STATUS_KO,ROUTE};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else{root.BP2=root.BP2||{};root.BP2.LAB_FX4=API}
})(typeof window!=='undefined'?window:globalThis);
