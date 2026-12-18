/* 두뇌 RPG (Phase 26) · 플레이어 공격 피해 계산 (화면과 분리된 순수 로직)
   공격 피해 = 스킬 기본 피해 + 무기 공격력 × 스킬 배율   (명세 12)
   - 중간 계산은 소수점 그대로, 마지막에만 정수로 (명세 13)
   - 단일·크리: 최종 반올림 / 다단: 타격마다 반올림 / 비율 광역: 대상마다 반올림 / 분할 광역: 총합 보존
   - 다단 공격은 맞은 타격마다 크리를 따로 판정한다. 빗나간 화살은 크리 판정 없음 (명세 10)
   - 약한 공격: 정상 피해의 20%, 반올림, 최소 1, 크리·결빙 없음 (명세 9)
   미정 값(다단·광역 약한 공격 배분 8, 광역 난수 9, 화살 배분 10, 섬광검 범위 11)은 rules.js FALLBACK 을 쓰고 pending 에 번호를 남긴다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const RU=isNode?require('./rules.js'):root.BP2.RULES;
const GR=isNode?require('./growth.js'):root.BP2.GROWTH;   // Phase 28.7-2 스킬 공격력 성장 S(L)
const {int,chance,shuffle}=RNG;
const roll=(r,[a,b])=>int(r,a,b);

/* 스킬의 무기 공격력 배율: 스킬 개별 배율(연속 활 40%, 화살 비 25%)이 분류 배율보다 먼저 */
function weaponMult(skill,c){c=c||RU.cfg();return skill.wmult!=null?skill.wmult:c.weaponMult[skill.cat]}
/* 기본 피해 + 무기 공격력 × 배율 (소수점 유지). 장비 공격력은 weaponAtk 하나로 들어온다.
   Phase 28.7-2 (사용자 확정): raw = 스킬 기본 피해(일반·크리 난수) × S(L) + 무기 공격력 × 스킬별 무기 배율. 무기 공격력에는 S(L) 를 곱하지 않는다.
   mult = S(L) (없으면 1 = 기존). 중간 반올림 없음 */
function withWeapon(base,skill,weaponAtk,c,mult){return base*(mult==null?1:mult)+(weaponAtk||0)*weaponMult(skill,c)}
/* 공격 옵션의 성장 배율: o.lv (캐릭터 레벨, 1~50), o.rv===1 (업데이트 전 전투) 이면 1 */
const multOf=o=>o&&o.rv===1?1:GR.skillMult(o&&o.lv!=null?o.lv:1);
/* 분할형 광역: 총 피해(정수)를 균등하게 나누고, 나머지는 무작위 대상에게 1씩. 총합 = 원래 총 피해 */
function splitTotal(total,n,r){const each=Math.floor(total/n),rest=total-each*n,out=Array(n).fill(each);
 shuffle(r,[...Array(n).keys()]).slice(0,rest).forEach(i=>out[i]++);return out}
const critOf=(skill,r,c)=>!!skill.crit&&chance(r,c.crit);

/* 정상 공격(미니게임 성공) 피해
   targets: 살아 있는 몬스터(앞에서부터), primary: 고른 대상 (광역이 아닌 스킬)
   o: {r, weaponAtk, cfg, noCrit, crit}  noCrit = 약한 공격 계산용 (크리 판정 안 함)
      crit = 테스트용 고정 (true: 크리 있는 스킬은 모든 타격 크리, false: 크리 없음, 없으면 타격마다 10% 판정)
   반환 {hits:[{uid,dmg,raw,crit,miss,shot}], pending:Set} */
function normalHits(skill,targets,primary,o){const r=o.r,c=o.cfg||RU.cfg(),w=o.weaponAtk||0,pend=o.pending||new Set(),hits=[];
 const n=Math.min(3,targets.length),crit=()=>o.noCrit?false:o.crit!=null?(!!o.crit&&!!skill.crit):critOf(skill,r,c);
 const S=multOf(o),F=o.flatAtk||0,CP=o.critDmgPct||0,DP=o.dmgPct||0;   // 4차 시험 연동: DP 특수·패시브 피해 % (없으면 0, 기존과 같음)   // 3차 시험 연동: F 장갑 공격력(배율 없이 더함, 후보), CP 장비 크리 피해 % (크리 타격만). 둘 다 없으면 기존과 같음
 const W=(base,cr)=>{let x=withWeapon(base,skill,w,c,S)+F;if(cr&&CP)x*=1+CP/100;return DP?x*(1+DP/100):x};
 if(skill.volley){// 연속 활: 몬스터 수에 따라 발 수가 정해져 있다. 타격마다 크리 판정
  const plan=skill.volley.shots[n],dR=n===3?skill.volley.dmg3:skill.dmg,cR=n===3?skill.volley.crit3:skill.crit;let shot=0;
  plan.forEach((cnt,ti)=>{for(let k=0;k<cnt;k++){const cr=crit(),raw=W(roll(r,cr?cR:dR),cr);hits.push({uid:targets[ti].uid,raw,dmg:Math.round(raw),crit:cr,miss:false,shot:shot++})}})}
 else if(skill.rain){// 화살 비: 몬스터 수별 화살 수·적중률. 화살마다 적중 → 맞은 화살마다 크리
  const total=roll(r,c.rain.arrows[n]),hitP=c.rain.hit[n];
  const split=n>1?RU.undecided(c,'rainSplit',pend):'roundRobin';
  for(let k=0;k<total;k++){const t=split==='random'?targets[int(r,0,n-1)]:targets[k%n];
   if(!chance(r,hitP)){hits.push({uid:t.uid,raw:0,dmg:0,crit:false,miss:true,shot:k});continue}
   const cr=crit(),raw=W(roll(r,cr?skill.crit:skill.dmg),cr);hits.push({uid:t.uid,raw,dmg:Math.round(raw),crit:cr,miss:false,shot:k})}}
 else if(skill.aoe&&n>1){// 광역: 선택 대상과 관계없이 살아 있는 몬스터 모두
  const how=RU.undecided(c,'aoeRoll',pend);
  if(skill.aoe.type==='split'){// 분할: 총 피해를 정수로 만든 뒤 나눔 (총합 보존)
   const cr=crit(),raw=W(roll(r,cr?skill.crit:skill.dmg),cr),total=Math.round(raw);
   splitTotal(total,n,r).forEach((v,i)=>hits.push({uid:targets[i].uid,raw:raw/n,dmg:v,crit:cr,miss:false,shot:i,total}))}
  else{// 비율: 무기 공격력을 더한 피해에 대상별 비율, 대상마다 반올림
   let cr=crit(),base=W(roll(r,cr?skill.crit:skill.dmg),cr);
   for(let i=0;i<n;i++){if(how==='perTarget'&&i>0){cr=crit();base=W(roll(r,cr?skill.crit:skill.dmg),cr)}
    const raw=base*skill.aoe.pct[n];hits.push({uid:targets[i].uid,raw,dmg:Math.round(raw),crit:cr,miss:false,shot:i})}}}
 else{// 단일: 고른 대상 (없거나 죽었으면 맨 앞)
  if(skill.id==='sword_flash'&&targets.length>1)RU.undecided(c,'flashScope',pend);
  const t=(primary&&targets.find(m=>m.uid===primary.uid))||targets[0],cr=crit(),raw=W(roll(r,cr?skill.crit:skill.dmg),cr);
  hits.push({uid:t.uid,raw,dmg:Math.round(raw),crit:cr,miss:false,shot:0})}
 return {hits,pending:pend}}

/* 약한 공격: 정상 피해(크리 없음)의 20%, 반올림, 최소 1.
   단일 스킬은 확정. 다단·광역은 배분 기준 미정(8) → FALLBACK 'perHit': 맞은 타격마다 20%(최소 1)
   'primary' 로 정하면 정상 피해 합계의 20%를 고른 대상 1명에게. 분할형은 약한 총 피해를 다시 나눠 총합 보존 */
function weakHits(skill,targets,primary,o){const c=o.cfg||RU.cfg(),pend=o.pending||new Set(),W=c.weak;
 const base=normalHits(skill,targets,primary,Object.assign({},o,{noCrit:true,pending:pend}));
 const weakOf=raw=>Math.max(W.min,Math.round(raw*W.pct));
 const multi=base.hits.length>1||new Set(base.hits.map(h=>h.uid)).size>1;
 if(!multi){const h=base.hits[0];return {hits:[Object.assign({},h,{dmg:h.miss?0:weakOf(h.raw),weak:true,crit:false})],pending:pend}}
 const how=RU.undecided(c,'weakMulti',pend);
 if(how==='primary'){const sum=base.hits.reduce((a,h)=>a+(h.miss?0:h.raw),0),t=(primary&&targets.find(m=>m.uid===primary.uid))||targets[0];
  return {hits:[{uid:t.uid,raw:sum,dmg:weakOf(sum),crit:false,miss:false,weak:true,shot:0}],pending:pend}}
 if(skill.aoe&&skill.aoe.type==='split'){const total=Math.max(W.min,Math.round(base.hits[0].total*W.pct)),n=base.hits.length;
  return {hits:splitTotal(total,n,o.r).map((v,i)=>({uid:base.hits[i].uid,raw:total/n,dmg:v,crit:false,miss:false,weak:true,shot:i,total})),pending:pend}}
 return {hits:base.hits.map(h=>Object.assign({},h,{dmg:h.miss?0:weakOf(h.raw),crit:false,weak:true})),pending:pend}}

/* 특수 효과(결빙): 정상 공격에서만, 맞은 대상에게 */
function rollStatus(skill,hits,r,c){c=c||RU.cfg();const out=[];if(skill.status&&skill.status.freeze){const t=hits.find(h=>!h.miss&&!h.weak);if(t&&chance(r,skill.status.freeze))out.push({uid:t.uid,freeze:c.freeze.turns})}return out}

/* Phase 28.7-2 화면 표시용 피해 범위 (엔진과 같은 withWeapon·multOf 를 쓴다. 정상 공격, 반올림은 엔진과 같은 위치)
   돌려줌: {mult, single:{dmg,crit}, perShot:{1:{dmg,crit,shots},2:..,3:..}(다단), aoe:{2:{dmg,crit},3:..}(비율 광역), split:{total:{dmg,crit}}(분할 광역)} */
function preview(skill,o){o=o||{};const c=o.cfg||RU.cfg(),w=o.weaponAtk||0,S=multOf(o),W=b=>withWeapon(b,skill,w,c,S);
 const rg=(R,k)=>R?[Math.round(W(R[0])*(k==null?1:k)),Math.round(W(R[1])*(k==null?1:k))]:null;
 const out={mult:S,single:{dmg:rg(skill.dmg),crit:rg(skill.crit)}};
 if(skill.volley){out.perShot={};for(const n of [1,2,3]){const v=skill.volley;out.perShot[n]={dmg:rg(n===3?v.dmg3:skill.dmg),crit:rg(n===3?v.crit3:skill.crit),shots:v.shots[n]}}}
 if(skill.rain){out.perShot={};for(const n of [1,2,3])out.perShot[n]={dmg:rg(skill.dmg),crit:rg(skill.crit),arrows:c.rain.arrows[n],hit:c.rain.hit[n]}}
 if(skill.aoe&&skill.aoe.type==='pct'){out.aoe={};for(const n of [2,3])out.aoe[n]={dmg:rg(skill.dmg,skill.aoe.pct[n]),crit:rg(skill.crit,skill.aoe.pct[n])}}
 if(skill.aoe&&skill.aoe.type==='split')out.split={total:{dmg:rg(skill.dmg),crit:rg(skill.crit)}};
 return out}

const API={weaponMult,withWeapon,multOf,preview,splitTotal,normalHits,weakHits,rollStatus};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).DMG=API;
})(typeof window!=='undefined'?window:globalThis);
