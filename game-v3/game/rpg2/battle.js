/* 두뇌 RPG (Phase 25·26) · 턴제 전투 상태 관리 (화면과 분리된 순수 로직)
   한 턴 = 플레이어 공격 1번 → 몬스터 동시 공격(플레이어 타이밍 방어) 1번.  (Phase 26 명세 4.1)
   상태(phase): 'player' → begin(스킬) → 'minigame' → playerAttack(결과) → 'monster' | 'win'
                'monster' → monsterTurn(방어 결과) → 'player' | 'lose'
   - 각 단계 함수는 자기 상태에서만 한 번 동작한다 → 연속 클릭·중복 결과로 공격·마나 차감이 두 번 일어나지 않는다.
   - 피해 계산 rpg2/damage.js, 마나 rpg2/mana.js, 방어 rpg2/defense.js, 설정 rpg2/rules.js.
   - 미정 값을 쓴 경우 결과의 pending 에 번호(rules.js PENDING)를 남긴다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const req=n=>isNode?require('./'+n+'.js'):null;
const RNG=isNode?req('rng'):root.BP2.RNG,D=isNode?req('data'):root.BP2.DATA,RU=isNode?req('rules'):root.BP2.RULES;
const DMG=isNode?req('damage'):root.BP2.DMG,MANA=isNode?req('mana'):root.BP2.MANA,DEF=isNode?req('defense'):root.BP2.DEF;
const {int,chance}=RNG;

/* 미니게임 결과 → 공격 결과. 'timeout'은 실패와 같다. 실패: 약한 공격 25% · 불발 75% */
function rollOutcome(mg,r,c){c=c||RU.cfg();if(mg==='success')return 'success';return chance(r,c.failWeak)?'weak':'fail'}
/* 크리티컬: 크리가 있는 스킬만 10% */
function rollCrit(skill,r,c){c=c||RU.cfg();if(!skill.crit)return false;return chance(r,c.crit)}
/* 스킬 분류에서 미니게임 하나를 같은 확률로 고른다 (플레이어가 고를 수 없음) */
function pickGame(cat,r,c){c=c||RU.cfg();const gs=c.games[cat];return gs[Math.floor(r()*gs.length)]}
/* Phase 25 시험 호환: 피해 계산 한 번 (성공) */
function computeHits(skill,targets,primary,opt){const pend=new Set();const h=DMG.normalHits(skill,targets,primary,Object.assign({},opt,{pending:pend}));return {hits:h.hits,pending:[...pend]}}

/* 전투 만들기
   o.player {cls,hp,maxHp,mp,maxMp,weaponAtk,def,name,lv}
   o.skills 장착 스킬 id, o.owned 보유 스킬 id (없으면 장착 = 보유)
   o.monsters [{uid,id,hp,maxHp}], o.cfg 설정 (없으면 rules.cfg())
   o.rv 전투 규칙 버전 (Phase 28.7-2, 없으면 지금 규칙 D.RULE_VERSION). 이어 하기는 restore 가 스냅숏의 rv 로 바꾼다 (rv 없는 옛 전투 = 1) */
function createBattle(o){const r=o.rng||RNG.sys,c=o.cfg||RU.cfg();
 const owned=new Set(o.owned||o.skills||[]),ids=(o.skills||[]).slice();
 const B={phase:'player',turn:1,log:[],cfg:c,pending:new Set(),rv:o.rv!=null?D.rvOf(o.rv):D.RULE_VERSION,
  player:Object.assign({def:0,lv:1},o.player),
  skills:[],
  mons:o.monsters.map(m=>{const d=D.MONSTERS[m.id];return Object.assign({uid:m.uid,id:m.id,n:d.n,lv:d.lv,hp:m.hp,maxHp:m.maxHp||m.hp,atk:d.atk,frozen:0,dead:m.hp<=0},m.atkPct!=null?{atkPct:m.atkPct}:{})}),
  cur:null};
 /* 규칙 버전에 맞춘 스킬 피해·몬스터 공격력 (rv 1: 업데이트 전 수치) */
 const useRv=rv=>{B.rv=rv;B.skills=ids.map(id=>D.skillOf(id,rv)).filter(Boolean);B.mons.forEach(m=>{const a=D.monStat(m.id,rv).atk;m.atk=m.atkPct!=null&&Array.isArray(a)?a.map(x=>Math.max(0,Math.round(x*m.atkPct/100))):a})};useRv(B.rv);
 /* MP 소모·공격력 성장에 쓰는 레벨: rv 1 이면 1 (업데이트 전 규칙), 진행 중 스킬은 시작할 때 레벨 (레벨업 뒤 소급 없음) */
 const costLv=()=>B.rv===1?1:(B.player.lv||1);B.costLv=costLv;
 const manaOn=MANA.enabled(c);
 if(manaOn){if(B.player.maxMp==null)B.player.maxMp=MANA.maxMp(B.player.cls,c);if(B.player.mp==null)B.player.mp=B.player.maxMp}
 else{B.player.mp=null;B.player.maxMp=null}
 B.manaOn=manaOn;
 B.alive=()=>B.mons.filter(m=>!m.dead);
 /* 공격 대상: 처음에는 가장 앞의 살아 있는 몬스터 */
 B.target=(B.alive()[0]||{}).uid||null;
 const fixTarget=()=>{if(!B.alive().some(m=>m.uid===B.target))B.target=(B.alive()[0]||{}).uid||null};
 /* 대상 바꾸기: 플레이어 차례에만 (미니게임·연출 중에는 못 바꿈), 살아 있는 몬스터만 */
 B.setTarget=uid=>{if(B.phase!=='player')return false;if(!B.alive().some(m=>m.uid===uid))return false;B.target=uid;return true};
 /* 스킬 사용 가능 여부: 장착·보유·마나 */
 B.canUse=id=>{const s=B.skills.find(x=>x.id===id);if(!s)return {ok:false,why:'equip'};if(!owned.has(id))return {ok:false,why:'locked'};
  const m=MANA.canUse(B.player.mp,s,c,B.cur&&B.cur.skill===id&&B.cur.lv!=null?B.cur.lv:costLv());
  // 6차 시험 연동: player.mpCost(정가)→할인가. 없으면 기존과 같음. 할인가로 사용 가능 여부를 판정 (정가 기준으로 막지 않음)
  if(typeof B.player.mpCost==='function'&&m.cost>0&&!m.off){const k2=B.player.mpCost(m.cost);return B.player.mp!=null&&B.player.mp>=k2?{ok:true,cost:k2,list:m.cost}:{ok:false,why:'mana',cost:k2,list:m.cost,mp:B.player.mp}}
  return m};
 /* 1) 스킬 고르기 → 미니게임 출제 (상태: player → minigame). 같은 스킬을 두 번 눌러도 한 번만 */
 B.begin=id=>{if(B.phase!=='player')return null;const u=B.canUse(id);if(!u.ok)return u;const s=D.SKILL[id];
  /* 2026-12-15: o.pickGame 을 주면(통합 시험판) 기존 8종 표를 쓰지 않는다 — 신규 15종 출제는 호출한 쪽(MG2.pick). 주지 않으면 기존과 같음(운영 화면) */
  B.cur={skill:id,game:o.pickGame?(pickGame(s.cat,r,c),o.pickGame(s.cat)):pickGame(s.cat,r,c),   /* 기존 표 뽑기는 그대로 한 번 해서 난수 흐름(피해·명중 굴림)을 기준선과 똑같이 유지하고, 게임 이름만 바꿈 */target:B.target,lv:costLv()};B.phase='minigame';return Object.assign({ok:true},B.cur)};
 /* 미니게임을 만들지 못했을 때만: 미니게임 상태를 되돌림 (공격·마나 처리 없음) */
 B.cancelBegin=()=>{if(B.phase!=='minigame')return false;B.phase='player';B.cur=null;return true};
 /* 2) 미니게임 결과로 공격 (상태: minigame|player → monster|win)
    mg: 'success'|'fail'|'timeout'. targetUid 를 주면 그 대상(살아 있을 때) */
 B.playerAttack=(skillId,mg,targetUid)=>{if(B.phase!=='player'&&B.phase!=='minigame')return null;
  if(B.phase==='minigame'&&B.cur&&B.cur.skill!==skillId)return null;
  const skill=B.skills.find(s=>s.id===skillId);if(!skill)return null;if(!['success','fail','timeout'].includes(mg))return null;
  const u=B.canUse(skillId);if(!u.ok)return null;
  if(targetUid&&B.alive().some(m=>m.uid===targetUid))B.target=targetUid;fixTarget();
  const targets=B.alive(),primary=targets.find(m=>m.uid===B.target)||null,pend=new Set(u.pending||[]);
  const outcome=rollOutcome(mg,r,c);
  const res={skill:skillId,mg,outcome,hits:[],status:[],aoe:false,targets:targets.length,target:B.target,mp:{before:B.player.mp,cost:u.cost,spent:0}};
  const atkLv=B.cur&&B.cur.skill===skillId&&B.cur.lv!=null?B.cur.lv:costLv();   // Phase 28.7-2: 이 공격의 레벨 (피해 S(L)·MP M(L))
  const opt={r,cfg:c,weaponAtk:B.player.weaponAtk||0,flatAtk:B.player.flatAtk||0,critDmgPct:B.player.critDmgPct||0,dmgPct:B.player.dmgPct||0,pending:pend,lv:atkLv,rv:B.rv};   // flatAtk·critDmgPct: 3차 시험 연동 (없으면 0, 기존과 같음)
  if(outcome==='success'){const h=DMG.normalHits(skill,targets,primary,opt);res.hits=h.hits;res.crit=h.hits.some(x=>x.crit);res.status=DMG.rollStatus(skill,h.hits,r,c)}
  else if(outcome==='weak'){res.hits=DMG.weakHits(skill,targets,primary,opt).hits}
  res.aoe=!!((skill.aoe||skill.volley||skill.rain)&&targets.length>1)&&res.hits.length>0;
  // 마나: 스킬 사용 1번에 1번만 (성공 100%, 약한 공격·불발 50%, 보조 0)
  if(manaOn){const k0=typeof B.player.mpCost==='function'&&u.list?u.cost:null;const amt=MANA.spend(skill,outcome,c,pend,atkLv,k0);B.player.mp=MANA.apply(B.player.mp,amt);res.mp.spent=amt}
  res.mp.after=B.player.mp;
  applyHits(B,res);
  res.killed=B.mons.filter(m=>m.dead&&res.hits.some(h=>h.uid===m.uid)&&!m.counted).map(m=>{m.counted=true;return m.uid});
  fixTarget();res.next=B.target;
  res.pending=[...pend].sort((a,b)=>a-b);res.pending.forEach(n=>B.pending.add(n));
  B.log.push(Object.assign({t:'atk',turn:B.turn},res));B.cur=null;
  B.phase=B.alive().length?'monster':'win';return res};
 /* 3) 몬스터 동시 공격 (상태: monster → player|lose)
    tier: 방어 결과 ('fail'|'slight'|'normal'|'good'|'great'|'evade', 그 밖·시간 초과 = 'fail').
    게이지 값이 미정이면(운영) 화면이 방어 게이지를 띄우지 못하므로 tier 없이 부른다 → 방어 실패와 같은 100% + pending 4·5 */
 B.monsterTurn=tier=>{if(B.phase!=='monster')return null;const pend=new Set();
  if(tier==null){if(!DEF.gaugeReady(c)){pend.add(4);pend.add(5)}tier='fail'}
  if(!DEF.TIER_IDS.includes(tier))tier='fail';
  const acts=[],atks=[];
  for(const m of B.alive()){if(m.frozen>0){m.frozen--;acts.push({uid:m.uid,frozen:true});continue}
   const a=int(r,m.atk[0],m.atk[1]);atks.push(a);acts.push({uid:m.uid,atk:a})}
  const d=DEF.monsterDamage(atks,B.player.def||0,tier,c,pend);
  const before=B.player.hp;if(atks.length)B.player.hp=Math.max(0,B.player.hp-d.dmg);
  const res=Object.assign({acts,attackers:atks.length,before,after:B.player.hp},d,{dmg:atks.length?d.dmg:0,tierName:DEF.tierName(d.tier)});
  res.pending=[...pend].sort((a,b)=>a-b);res.pending.forEach(n=>B.pending.add(n));
  B.log.push(Object.assign({t:'mon',turn:B.turn},res));
  if(B.player.hp<=0)B.phase='lose';else{B.phase='player';B.turn++}return res};
 /* 몬스터 공격 턴의 가장 높은 레벨 (방어 난이도용) */
 B.attackLevel=()=>Math.max(1,...B.alive().filter(m=>!m.frozen).map(m=>m.lv));
 /* Phase 27.7 전투 저장: 판정에 필요한 상태만 (몬스터 HP·처치·결빙·보상 계산 여부, 플레이어 HP·MP, 단계·턴·대상·진행 중 스킬) */
 B.snapshot=()=>({rv:B.rv,phase:B.phase,turn:B.turn,target:B.target,cur:B.cur?Object.assign({},B.cur):null,pending:[...B.pending],
  player:{hp:B.player.hp,mp:B.player.mp,lv:B.player.lv,maxHp:B.player.maxHp,maxMp:B.player.maxMp},mons:B.mons.map(m=>({uid:m.uid,id:m.id,hp:m.hp,maxHp:m.maxHp,frozen:m.frozen,dead:!!m.dead,counted:!!m.counted}))});
 /* 저장한 상태로 되돌리기: 같은 몬스터(uid·종류)일 때만. 처치된 몬스터는 처치 상태 그대로 (되살아나지 않음) */
 B.restore=z=>{if(!z||!Array.isArray(z.mons)||z.mons.length!==B.mons.length)return false;
  for(let i=0;i<z.mons.length;i++){const a=z.mons[i],m=B.mons[i];if(!a||a.uid!==m.uid||a.id!==m.id)return false}
  if(!['player','minigame','monster','win','lose'].includes(z.phase)||!(Number.isInteger(z.turn)&&z.turn>=1))return false;
  z.mons.forEach((a,i)=>{const m=B.mons[i];m.hp=Math.max(0,Math.min(a.maxHp||m.maxHp,a.hp));m.maxHp=a.maxHp||m.maxHp;m.frozen=a.frozen|0;m.dead=!!a.dead||m.hp<=0;m.counted=!!a.counted});
  useRv(D.rvOf(z.rv));   // Phase 28.7-2: 기록된 규칙 버전 (없으면 업데이트 전 전투 = 1)
  B.phase=z.phase;B.turn=z.turn;B.cur=z.cur?Object.assign({},z.cur):null;(z.pending||[]).forEach(n=>B.pending.add(n));
  /* Phase 28.7-1: 캐릭터가 이 스냅숏보다 높은 레벨이면(스냅숏이 레벨업 반영 전에 저장됨) 플레이어 HP·MP 는 캐릭터 값(레벨업 완전 회복 포함)을 그대로 쓴다.
     같은 레벨이면 스냅숏 값 (미니게임 중 차감한 MP 등). 최대치는 언제나 지금 레벨 기준 (이전 레벨 최대값으로 돌아가지 않음) */
  const older=z.player&&Number.isInteger(z.player.lv)&&Number.isInteger(B.player.lv)&&z.player.lv<B.player.lv;
  if(!older&&Number.isFinite(z.player&&z.player.hp))B.player.hp=Math.max(0,Math.min(B.player.maxHp,z.player.hp));
  if(!older&&manaOn&&Number.isFinite(z.player&&z.player.mp))B.player.mp=Math.max(0,Math.min(B.player.maxMp,z.player.mp));
  B.target=z.target;fixTarget();return true};
 return B}
/* 몬스터 체력 감소 + 결빙. 이미 쓰러진 몬스터에게는 피해를 더 주지 않는다 */
function applyHits(B,res){res.hits.forEach(h=>{const m=B.mons.find(x=>x.uid===h.uid);if(!m)return;
  if(m.dead){h.overkill=true;h.applied=0;return}
  h.before=m.hp;m.hp=Math.max(0,m.hp-h.dmg);h.after=m.hp;h.applied=h.before-h.after;if(m.hp<=0)m.dead=true});
 res.status.forEach(s=>{const m=B.mons.find(x=>x.uid===s.uid);if(m&&!m.dead&&s.freeze){m.frozen=Math.max(m.frozen,s.freeze);s.applied=true}})}

const API={rollOutcome,rollCrit,pickGame,computeHits,rollStatus:DMG.rollStatus,createBattle,applyHits};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).BATTLE=API;
})(typeof window!=='undefined'?window:globalThis);
