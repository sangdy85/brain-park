/* 두뇌 RPG · 4차 시험: 스킬 상세 v12 → 엔진 시험 자료 변환·검증 (BP2.LAB_V12)
   원본(brainpark_skill_detail_v12.json)은 저장소에 넣지 않는다. 실행 때 사용자가 고른 파일을 읽어 변환만 한다.
   변환 결과는 모두 status:'draft' 시험 자료다. 운영 스킬·직업에 연결하지 않는다 (직업 분기·부모 관계·효과 수치 미확정).
   - 공격 스킬 256칸 (고유 id 253): 기본 2세트×4칸 + 1차 2직업×4 + 2차 4직업×4 + 3차 8직업×4, 직업 4종
   - 특수 24 (1차 2·2차 4 / 직업), 패시브 32 (3차 8 / 직업), 초필살기 32 (3차 8 / 직업, 게이지 100·MP 0)
   - 효과 문장 → 기존 시험 효과 엔진(lab-jobs.js modsOf: atkPct·defPct·dmgPct) 이 아는 것만 수치로, 나머지는 'unsupported' 로 남긴다 */
(function(root){
'use strict';
const CLASS_MAP=Object.freeze({'기사':'sword','마법사':'mage','궁수':'archer','도사':'tao'});   // v12 '기사' = 엔진 '검사(sword)' (이름 차이는 결정 목록)
const SLOT_CAT=Object.freeze({'보조':'sub','주':'main','강화':'power','필살기':'ult'});
const STAGE_LV=Object.freeze([1,15,30,45]);
const EXPECT=Object.freeze({attack:256,attackUnique:253,special:24,passive:32,super:32,attackPerClassStage:[8,8,16,32],jobsPerStage:[1,2,4,8]});
/* 효과 문장 해석 (엔진이 아는 키만). 여러 효과가 쉼표로 이어지면 각각 본다 */
const FX_RULES=[[/^(?:상시\s*)?공격력\s*\+(\d+)%$/,m=>({atkPct:+m[1]})],[/^(?:상시\s*)?(?:성공 공격\s*)?총 피해\s*\+(\d+)%$/,m=>({dmgPct:+m[1]})],
 [/^(?:상시\s*)?방어력\s*\+(\d+)%$/,m=>({defPct:+m[1]})]];
function parseFx(text){const out={effect:{},unsupported:[]};for(const part of String(text||'').split(/[,;]\s*/).map(s=>s.trim()).filter(Boolean)){
  const r=FX_RULES.find(([re])=>re.test(part));if(r){const v=r[1](part.match(r[0]));for(const k of Object.keys(v))out.effect[k]=(out.effect[k]|0)+v[k]}else out.unsupported.push(part)}
 out.engine=Object.keys(out.effect).length>0&&!out.unsupported.length?'full':Object.keys(out.effect).length?'partial':'none';return out}
/* 엔진에 아직 없는 효과의 종류 (어떤 엔진 기능을 더 만들어야 하는지 집계용) */
const TAGS=[['크리',/크리/],['받는 피해',/받는 피해|피격 피해/],['관통',/관통/],['확률 추가 피해',/확률.*(추가|피해)/],['보호막',/보호막/],['전투 뒤 회복',/승리 후|회복/],['MP 비용',/MP 비용/],
 ['명중·회피',/명중|회피/],['조건부 피해',/보스|대상 2명|단일 공격|마법|속성|원소|기공|기계|드론|정령|영력|복합|마력 무기/],['상태 이상',/지연|약화|화상|저항|정화|적 공격력/],['중첩',/중첩/],['무기 변경',/→/],['선택형',/선택/]];
const tagsOf=t=>TAGS.filter(([,re])=>re.test(String(t||''))).map(([k])=>k);
const num=x=>typeof x==='number'&&isFinite(x);
function convert(J){const errors=[],warns=[];if(!J||typeof J!=='object')return {errors:['JSON 아님']};
 const A=Array.isArray(J.attack_skills)?J.attack_skills:(errors.push('attack_skills 없음'),[]);const SP=Array.isArray(J.special_and_passives)?J.special_and_passives:(errors.push('special_and_passives 없음'),[]);
 const SU=Array.isArray(J.super_skills)?J.super_skills:(errors.push('super_skills 없음'),[]);
 const cls=x=>CLASS_MAP[x.class_name]||null;
 const attacks=A.map(x=>({id:x.id,entry:x.entry_id||x.id,cls:cls(x),job:x.job,stage:x.stage,level:x.level,cat:SLOT_CAT[x.slot]||null,mp:x.mp,name:x.name,normal:x.normal,critical:x.critical,hits:x.hit_count,target:x.target_mode,rule:x.target_rule||null,hitChance:x.hit_chance==null?null:x.hit_chance,K:x.power_coefficient==null?null:x.power_coefficient,effect:x.effect||'',status:'draft'}));
 const specials=[],passives=[];for(const x of SP){const p=parseFx(x.effect);const o={id:x.id,cls:cls(x),job:x.job,stage:x.stage,level:x.level,name:x.name,text:x.effect,tags:tagsOf(x.effect),effect:p.effect,unsupported:p.unsupported,engine:p.engine,status:'draft'};
  if(/^특수/.test(x.kind)){o.kind='special';o.tier=+String(x.kind).replace(/\D/g,'')||null;o.dur=x.duration;o.cd=x.cooldown;specials.push(o)}else if(x.kind==='패시브'){o.kind='passive';passives.push(o)}else warns.push(`알 수 없는 종류 ${x.kind} (${x.id})`)}
 const supers=SU.map(x=>({id:x.id,cls:cls(x),job:x.job,stage:x.stage,level:x.level,name:x.name,mp:x.mp,normal:x.normal,critical:x.critical,hits:x.hit_count,target:x.target_mode,effect:x.effect||'',gauge:/게이지\s*100/.test(String(x.status||''))?100:null,status:'draft'}));
 // 직업 구조: 단계별 직업 이름 (부모 관계는 원본에 없음 → parents:null)
 const jobs={};for(const a of attacks){if(!a.cls)continue;const j=jobs[a.cls]||(jobs[a.cls]={stages:[[],[],[],[]],parents:null});if(a.stage>=0&&a.stage<4&&!j.stages[a.stage].includes(a.job))j.stages[a.stage].push(a.job)}
 return {version:J.version||null,attacks,specials,passives,supers,jobs,errors,warns}}
function validate(C){const E=[],W=[];if(!C||C.errors&&C.errors.length)return {ok:false,errors:(C&&C.errors)||['변환 없음'],warns:[]};
 const eq=(a,b,m)=>{if(a!==b)E.push(`${m}: ${a} (기대 ${b})`)};
 eq(C.attacks.length,EXPECT.attack,'공격 스킬 칸');eq(new Set(C.attacks.map(a=>a.id)).size,EXPECT.attackUnique,'공격 스킬 고유 id');eq(new Set(C.attacks.map(a=>a.entry)).size,EXPECT.attack,'공격 칸 id(entry) 중복 없음');
 eq(C.specials.length,EXPECT.special,'특수');eq(C.passives.length,EXPECT.passive,'패시브');eq(C.supers.length,EXPECT.super,'초필살기');
 for(const c of Object.values(CLASS_MAP)){const J=C.jobs[c];if(!J){E.push(`직업 ${c} 없음`);continue}
  EXPECT.jobsPerStage.forEach((n,s)=>eq(J.stages[s].length,n,`${c} ${s}차 직업 수`));
  EXPECT.attackPerClassStage.forEach((n,s)=>eq(C.attacks.filter(a=>a.cls===c&&a.stage===s).length,n,`${c} ${s}차 공격 칸`));
  for(let s=1;s<4;s++)for(const job of J.stages[s]){const cats=C.attacks.filter(a=>a.cls===c&&a.job===job).map(a=>a.cat).sort().join();if(cats!=='main,power,sub,ult')E.push(`${c} ${job}: 공격 4칸(보조·주·강화·필살기) 아님 (${cats})`)}
  eq(C.specials.filter(x=>x.cls===c&&x.stage===1).length,2,`${c} 1차 특수`);eq(C.specials.filter(x=>x.cls===c&&x.stage===2).length,4,`${c} 2차 특수`);
  eq(C.passives.filter(x=>x.cls===c).length,8,`${c} 패시브`);eq(C.supers.filter(x=>x.cls===c).length,8,`${c} 초필살기`);
  for(const job of J.stages[3]){if(!C.passives.some(x=>x.cls===c&&x.job===job))E.push(`${c} ${job}: 패시브 없음`);if(!C.supers.some(x=>x.cls===c&&x.job===job))E.push(`${c} ${job}: 초필살기 없음`)}}
 for(const a of C.attacks){if(!a.cls)E.push(`직업 이름 변환 불가 ${a.id}`);if(!a.cat)E.push(`칸 이름 변환 불가 ${a.id}`);if(STAGE_LV[a.stage]!==a.level)E.push(`${a.id}: ${a.stage}차인데 Lv${a.level} (기대 Lv${STAGE_LV[a.stage]})`);
  if(!num(a.mp)||a.mp<0)E.push(`${a.id}: MP 값 ${a.mp}`);if(a.cat==='sub'&&a.mp!==0)W.push(`${a.id}: 보조인데 MP ${a.mp}`);
  if(!Array.isArray(a.normal)||a.normal.length!==2||!a.normal.every(num)||a.normal[0]>a.normal[1])E.push(`${a.id}: 피해 범위 ${JSON.stringify(a.normal)}`)}
 for(const x of C.specials){if(!num(x.dur)||x.dur<=0)E.push(`${x.id}: 지속 ${x.dur}`);if(!num(x.cd)||x.cd<0)E.push(`${x.id}: 대기 ${x.cd}`);if(x.tier!==x.stage)E.push(`${x.id}: 특수${x.tier} 인데 ${x.stage}차`);if(STAGE_LV[x.stage]!==x.level)E.push(`${x.id}: Lv${x.level}`)}
 for(const x of C.passives){if(x.stage!==3)E.push(`${x.id}: 패시브가 ${x.stage}차`)}
 for(const x of C.supers){if(x.stage!==3||x.level!==45)E.push(`${x.id}: 초필살기 ${x.stage}차 Lv${x.level}`);if(x.mp!==0)E.push(`${x.id}: 초필살기 MP ${x.mp}`);if(x.gauge!==100)W.push(`${x.id}: 게이지 100 표기 없음`)}
 if(C.jobs&&Object.values(C.jobs).every(j=>j.parents==null))W.push('전직 부모 관계(어느 1차에서 어느 2차로) 원본에 없음 → 분기는 미확정');
 const eng={full:0,partial:0,none:0},need={};for(const x of C.specials.concat(C.passives)){eng[x.engine]++;if(x.engine!=='full')for(const t of (x.tags&&x.tags.length?x.tags:['기타']))need[t]=(need[t]||0)+1}
 return {ok:!E.length,errors:E,warns:W,engine:eng,engineNeeds:need,counts:{attack:C.attacks.length,attackUnique:new Set(C.attacks.map(a=>a.id)).size,special:C.specials.length,passive:C.passives.length,super:C.supers.length}}}
/* 기존 시험 효과 엔진(lab-jobs.js) 형식으로: 엔진이 완전히 아는 효과만 넘기고 나머지는 빼고 이유를 남긴다 (시험 자료) */
function engineDefs(C,cls,jobNames){const defs=[],skipped=[];const want=new Set(jobNames||[]);
 for(const x of C.specials.concat(C.passives)){if(x.cls!==cls||!want.has(x.job))continue;
  if(x.engine!=='full'){skipped.push({id:x.id,why:'unsupported',text:x.text});continue}
  defs.push(Object.freeze(Object.assign({id:'v12:'+x.id,kind:x.kind,name:x.name+' (v12 초안·시험)',effect:Object.freeze(Object.assign({},x.effect))},x.kind==='special'?{dur:x.dur,cd:x.cd}:{})))}
 return {defs,passives:defs.filter(d=>d.kind==='passive').map(d=>d.id),skipped}}
/* 5차: 전직 노드 (기본 4 + 전직 56 = 60) */
function jobNodes(C){const out=[];for(const [c,J] of Object.entries(C.jobs||{}))J.stages.forEach((jobs,s)=>jobs.forEach(job=>out.push({cls:c,stage:s,job,level:STAGE_LV[s],base:s===0,parents:null})));return out}
/* 5차: 전직 경로로 실제 쓸 수 있는 스킬·효과 조회 (시험). path = [1차 직업, 2차 직업, 3차 직업] 이름 (앞에서부터, 레벨이 되는 만큼)
   부모 관계가 원본에 없어 '어느 1차에서 어느 2차' 는 검사하지 않고 parentCheck:'미확정' 으로 표시. 초필살기 시점 후보: 'v12'(3차 전직 Lv45) | 'lab'(시험: Lv1 부터 필살기 ×2) */
function skillsFor(C,cls,path,lv,o){o=o||{};const E=[];const J=C.jobs&&C.jobs[cls];if(!J)return {ok:false,errors:['직업 없음 '+cls]};path=(path||[]).filter(Boolean);
 path.forEach((job,i)=>{const s=i+1;if(!J.stages[s]||!J.stages[s].includes(job))E.push(`${s}차 직업 아님: ${job}`);if((lv|0)<STAGE_LV[s])E.push(`${job}: Lv${STAGE_LV[s]} 필요 (지금 Lv${lv})`)});
 if(path.length>3)E.push('전직은 3차까지');if(E.length)return {ok:false,errors:E};
 const jobs=[J.stages[0][0]].concat(path);const atk=C.attacks.filter(a=>a.cls===cls&&jobs.includes(a.job)&&a.stage<=path.length);
 const base=atk.filter(a=>a.stage===0).map((a,i)=>Object.assign({set:i<4?1:2},a));
 const sp=C.specials.filter(x=>x.cls===cls&&path.includes(x.job)),pa=C.passives.filter(x=>x.cls===cls&&path.includes(x.job));
 const sup=C.supers.filter(x=>x.cls===cls&&path.includes(x.job));const superAt=o.superAt||'v12';
 const superOut=superAt==='v12'?{rule:'v12: 3차 전직 직업 전용 (Lv45)',skills:sup.map(x=>x.id),available:sup.length>0}:{rule:'시험: Lv1 부터, 필살기 위력 ×2 (게이지 100)',skills:['lab-super'],available:true};
 return {ok:true,cls,lv,path,parentCheck:path.length>=2?'미확정 (원본에 부모 관계 없음)':'해당 없음',attacks:{base,job:atk.filter(a=>a.stage>0)},uniqueAttackIds:new Set(atk.map(a=>a.id)).size,
  specials:sp.map(x=>x.id),passives:pa.map(x=>x.id),super:superOut,draft:true}}
/* 5차: 공격 칸 256 vs 고유 id 253 차이 (같은 스킬이 기본 1·2세트에 모두 있는 경우) */
function duplicates(C){const m={};for(const a of C.attacks)(m[a.id]=m[a.id]||[]).push(a.entry);return Object.entries(m).filter(([,v])=>v.length>1).map(([id,entries])=>{const a=C.attacks.find(x=>x.id===id);return {id,entries,cls:a.cls,stage:a.stage,cat:a.cat}})}
const API={jobNodes,skillsFor,duplicates,tagsOf,CLASS_MAP,SLOT_CAT,STAGE_LV,EXPECT,parseFx,convert,validate,engineDefs};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else{root.BP2=root.BP2||{};root.BP2.LAB_V12=API}
})(typeof self!=='undefined'?self:this);
