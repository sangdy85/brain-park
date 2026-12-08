/* 두뇌 RPG 리뉴얼 (Phase 25) · 턴제 전투 엔진 (화면과 분리된 순수 로직)
   한 턴 = 플레이어 공격 1번 → 몬스터 공격(플레이어 방어) 1번.
   단계를 따로 나눈다:
     1) rollOutcome   미니게임 성공·실패 → 'success' | 'weak' | 'fail'   (성공: 크리 판정은 피해 계산에서)
     2) rollCrit      크리티컬 판정 (크리 없는 스킬은 언제나 일반)
     3) computeHits   스킬별 피해 계산 (광역·다단·화살 개별 적중)
     4) rollStatus    상태 효과 (결빙)
     5) applyHits     몬스터 체력 감소 (실제 피해만큼)
   전투 연출은 rpg2/battle-ui.js, 보상은 rpg2/hunt.js가 맡는다.
   미확정 규칙(D.RULES 값이 null)은 임시 동작을 쓰고 결과의 pending 목록에 번호를 남긴다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const D=isNode?require('./data.js'):root.BP2.DATA;
const {int,chance}=RNG;
const rulesOf=o=>Object.assign({},D.RULES,o||{});

/* 1) 미니게임 결과 → 공격 결과. 'timeout'은 실패와 같다 */
function rollOutcome(mg,r){if(mg==='success')return 'success';return chance(r,D.ODDS.failWeak)?'weak':'fail'}
/* 2) 크리티컬: 성공한 공격 중 10% (크리 없는 스킬은 언제나 일반) */
function rollCrit(skill,r){if(!skill.crit)return false;return chance(r,D.ODDS.successCrit)}
const roll=(r,[a,b])=>int(r,a,b);
function rounder(rules){const m=rules.rounding||'round';return m==='floor'?Math.floor:m==='ceil'?Math.ceil:Math.round}

/* 3) 피해 계산
   targets: 살아 있는 몬스터 목록(앞에서부터), primary: 광역이 아닌 스킬의 대상
   opt.crit: 공격 1번 단위 크리 결과 (다단 공격에서 'hit' 단위면 화살마다 다시 판정)
   반환 {hits:[{uid,dmg,crit,miss,shot}], pending:[번호...]} */
function computeHits(skill,targets,primary,opt){const r=opt.r,rules=rulesOf(opt.rules),wAtk=opt.weaponAtk||0,pending=new Set(),hits=[];
 const n=Math.min(3,targets.length),R=rounder(rules);
 if(rules.weaponUnit==null&&wAtk)pending.add(9);
 const wUnit=rules.weaponUnit||'cast';let wUsed=false;
 const weapon=()=>{if(!wAtk)return 0;if(wUnit==='hit'||wUnit==='target')return wAtk;if(wUsed)return 0;wUsed=true;return wAtk};
 const multi=!!(skill.volley||skill.rain);
 if(multi&&rules.multiCrit==null&&skill.crit)pending.add(8);
 const critMode=rules.multiCrit||'cast';
 const critFor=()=>critMode==='hit'?rollCrit(skill,r):opt.crit;
 if(skill.volley){// 다단 화살: 대상 수에 따라 발 수가 정해져 있다
  const plan=skill.volley.shots[n],dR=n===3?skill.volley.dmg3:skill.dmg,cR=n===3?skill.volley.crit3:skill.crit;let shot=0;
  plan.forEach((cnt,ti)=>{for(let k=0;k<cnt;k++){const c=critFor();hits.push({uid:targets[ti].uid,dmg:roll(r,c?cR:dR)+weapon(),crit:c,miss:false,shot:shot++})}})}
 else if(skill.rain){// 화살 비: 기본 5~7발 + 적 1명 추가마다 1발, 화살마다 적중 판정
  const extra=(n-1)*skill.rain.perExtra,total=roll(r,skill.rain.arrows)+extra;
  let hitP=skill.rain.hit;if(n>1){if(rules.rainAoeHit==null)pending.add(7);else hitP=rules.rainAoeHit}
  for(let k=0;k<total;k++){const t=targets[k%n];// 화살은 대상에게 차례로 나눠 떨어진다 (임시 배분: 돌아가며)
   if(!chance(r,hitP)){hits.push({uid:t.uid,dmg:0,crit:false,miss:true,shot:k});continue}
   const c=critFor();hits.push({uid:t.uid,dmg:roll(r,c?skill.crit:skill.dmg)+weapon(),crit:c,miss:false,shot:k})}}
 else if(skill.aoe&&n>1){// 광역: 피해를 한 번 굴리고 대상마다 비율(또는 나누기)
  const c=opt.crit,base=roll(r,c?skill.crit:skill.dmg)+(wUnit==='cast'?weapon():0);
  if(rules.rounding==null)pending.add(10);
  for(let i=0;i<n;i++){let v=skill.aoe.type==='pct'?base*skill.aoe.pct[n]:base/n;v=R(v);if(wUnit!=='cast')v+=weapon();hits.push({uid:targets[i].uid,dmg:v,crit:c,miss:false,shot:i})}}
 else{// 한 명: 고른 대상 (정해지지 않은 선택 방식 → 임시: 누른 몬스터, 없으면 맨 앞)
  if(!skill.aoe&&targets.length>1&&rules.singleTarget==null)pending.add(11);
  const t=primary||targets[0],c=opt.crit;hits.push({uid:t.uid,dmg:roll(r,c?skill.crit:skill.dmg)+weapon(),crit:c,miss:false,shot:0})}
 return {hits,pending:[...pending]}}

/* 4) 상태 효과: 프로즌 미사일 50% 결빙 (맞은 대상에게만) */
function rollStatus(skill,hits,r){const out=[];if(skill.status&&skill.status.freeze){const t=hits.find(h=>!h.miss);if(t&&chance(r,skill.status.freeze))out.push({uid:t.uid,freeze:1})}return out}

/* 전투 만들기
   o.player {cls,hp,maxHp,weaponAtk}, o.skills [스킬 id], o.monsters [{uid,id,hp,maxHp}] */
function createBattle(o){const r=o.rng||RNG.sys,rules=rulesOf(o.rules);
 const B={phase:'player',turn:1,log:[],rules,
  player:Object.assign({},o.player),
  skills:(o.skills||[]).map(id=>D.SKILL[id]).filter(Boolean),
  mons:o.monsters.map(m=>{const d=D.MONSTERS[m.id];return {uid:m.uid,id:m.id,n:d.n,lv:d.lv,hp:m.hp,maxHp:m.maxHp||m.hp,atk:d.atk,frozen:0,dead:m.hp<=0}})};
 B.alive=()=>B.mons.filter(m=>!m.dead);
 /* 플레이어 공격: 스킬 + 미니게임 결과('success'|'fail'|'timeout') + 고른 대상 */
 B.playerAttack=(skillId,mg,targetUid)=>{if(B.phase!=='player')return null;const skill=B.skills.find(s=>s.id===skillId);if(!skill)return null;
  if(!['success','fail','timeout'].includes(mg))return null;
  const targets=B.alive();const primary=targets.find(m=>m.uid===targetUid)||null;
  const outcome=rollOutcome(mg,r);let res={skill:skillId,mg,outcome,hits:[],status:[],pending:[],aoe:false,targets:targets.length};
  if(outcome==='success'){const crit=rollCrit(skill,r);const h=computeHits(skill,targets,primary,{r,rules,crit,weaponAtk:B.player.weaponAtk||0});
   res.crit=crit;res.hits=h.hits;res.pending=h.pending;res.aoe=!!((skill.aoe||skill.volley||skill.rain)&&targets.length>1);res.status=rollStatus(skill,h.hits,r)}
  else if(outcome==='weak'){// 아주 약한 공격: 피해량 미정 → 0 (임시)
   const t=primary||targets[0];const w=rules.weakDamage;res.hits=[{uid:t.uid,dmg:w==null?0:w,crit:false,miss:false,weak:true,shot:0}];if(w==null)res.pending.push(6)}
  applyHits(B,res);
  res.killed=B.mons.filter(m=>m.dead&&res.hits.some(h=>h.uid===m.uid)&&!m.counted).map(m=>{m.counted=true;return m.uid});
  B.log.push(Object.assign({t:'atk',turn:B.turn},res));
  B.phase=B.alive().length?'monster':'win';return res};
 /* 몬스터 공격 턴: 살아 있는 몬스터가 1번씩 (다수 처리 미정 → 임시), 결빙된 몬스터는 1번 쉼.
    방어 미니게임 미정 → defense(mon,dmg) 콜백이 있으면 그 값을, 없으면 피해 그대로 (임시) */
 B.monsterTurn=(defense)=>{if(B.phase!=='monster')return null;const res={acts:[],pending:[]};
  if(rules.defense==null)res.pending.push(1);if(B.alive().length>1&&rules.multiAttack==null)res.pending.push(2);
  for(const m of B.alive()){
   if(m.frozen>0){m.frozen--;res.acts.push({uid:m.uid,frozen:true,dmg:0});continue}
   let dmg=int(r,m.atk[0],m.atk[1]);if(typeof defense==='function'){const v=defense(m,dmg);if(Number.isFinite(v))dmg=Math.max(0,Math.floor(v))}
   B.player.hp=Math.max(0,B.player.hp-dmg);res.acts.push({uid:m.uid,dmg});if(B.player.hp<=0)break}
  B.log.push(Object.assign({t:'mon',turn:B.turn},res));
  if(B.player.hp<=0)B.phase='lose';else{B.phase='player';B.turn++}return res};
 return B}
/* 5) 몬스터 체력 감소 + 결빙 */
function applyHits(B,res){res.hits.forEach(h=>{const m=B.mons.find(x=>x.uid===h.uid);if(!m||m.dead)return;h.before=m.hp;m.hp=Math.max(0,m.hp-h.dmg);h.after=m.hp;if(m.hp<=0)m.dead=true});
 res.status.forEach(s=>{const m=B.mons.find(x=>x.uid===s.uid);if(m&&!m.dead&&s.freeze){m.frozen=Math.max(m.frozen,s.freeze);s.applied=true}})}

const API={rollOutcome,rollCrit,computeHits,rollStatus,createBattle};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).BATTLE=API;
})(typeof window!=='undefined'?window:globalThis);
