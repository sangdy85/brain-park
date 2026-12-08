/* 두뇌 RPG 리뉴얼 (Phase 25) · 저장
   - 새 게임은 기존 'brainpark-v2'와 따로 'brainpark-rpg2-v1' 키에 저장한다.
   - 기존 저장(brainpark-v2)은 읽기만 한다(이름·나이). 절대 쓰거나 지우거나 변환하지 않는다.
   - 보상 지급은 pay(key)로 한 번만: 같은 지급 키는 두 번 지급하지 않는다.
   Phase 26: 보유 스킬(owned)·MP(mp)·회복 기록(rec) 필드 추가. 예전 저장은 불러올 때 채운다(fill). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const D=isNode?require('./data.js'):root.BP2.DATA;
const RU=isNode?require('./rules.js'):root.BP2.RULES;
const MANA=isNode?require('./mana.js'):root.BP2.MANA;
const KEY='brainpark-rpg2-v1',OLD_KEY='brainpark-v2';
function defaults(){return {v:1,cls:null,skills:[],gold:0,exp:0,lv:1,hp:null,
 owned:[],        // Phase 26 보유 스킬 (신규: 직업 보조 스킬 1개, 나머지는 Phase 28 사냥 획득)
 mp:null,         // Phase 26 현재 MP (기본 MP 미정이면 null)
 rec:{},          // Phase 26 전투 승리 회복 지급 키 (중복 회복 방지)
 eq:Object.fromEntries(D.EQUIP_SLOTS.map(([s])=>[s,null])),
 bag:[],          // 장비 가방 (장비 정의가 정해지면 사용)
 drops:[],        // 드롭 판정 결과 (미정 장비 상자: {lv,kind,from,at})
 paid:{},         // 지급 키 → 시각 (보상 중복 지급 방지)
 hist:{},         // 미니게임 출제 이력 (게임별 최근 서명)
 kills:{},        // 몬스터별 처치 수
 hunt:null,       // 진행 중인 사냥
 kingdom:{v:0,buildings:[]}}}   // 왕국 건설 (규칙 미정, 구조만)
function fill(d){const def=defaults();if(!d||typeof d!=='object')return def;for(const k in def)if(d[k]===undefined)d[k]=def[k];for(const [s] of D.EQUIP_SLOTS)if(d.eq[s]===undefined)d.eq[s]=null;
 // Phase 25 저장 → Phase 26: 보유 스킬이 없으면 직업 보조 스킬 1개만 보유. 장착은 보유 스킬·분류별 1개로 정리
 if(d.cls&&D.CLASSES[d.cls]){const st=RU.CONFIRMED.starter[d.cls];if(!Array.isArray(d.owned))d.owned=[];if(!d.owned.includes(st))d.owned.unshift(st);
  d.owned=d.owned.filter(id=>D.SKILL[id]&&D.SKILL[id].cls===d.cls);
  // 테스트 화면(#rpg2test)의 '전체 보유'는 그 화면에서만 인정. 일반 플레이로 돌아오면 저장된 보유 스킬만 남는다
  const own=owned(d),seen=new Set(),eq=[];for(const id of d.skills||[]){const sk=D.SKILL[id];if(!sk||sk.cls!==d.cls||!own.includes(id)||seen.has(sk.cat))continue;seen.add(sk.cat);eq.push(id)}
  if(!eq.length)eq.push(st);d.skills=eq}
 return d}
function load(ls){let d=null;try{d=JSON.parse(ls.getItem(KEY)||'null')}catch(e){d=null}return fill(d)}
function save(ls,d){ls.setItem(KEY,JSON.stringify(d));// 저장 확인: 다시 읽어서 같은지
 try{return ls.getItem(KEY)===JSON.stringify(d)}catch(e){return false}}
/* 기존 앱 저장에서 나이·이름만 읽는다 (쓰기 없음) */
function readOld(ls){try{const o=JSON.parse(ls.getItem(OLD_KEY)||'null');return o?{name:o.name||'',age:o.age||null}:{name:'',age:null}}catch(e){return {name:'',age:null}}}

/* 직업 고르기: 기본 체력, 직업별 기본 무기(공격력 +1), 직업 보조 스킬 1개만 보유·장착 */
function chooseClass(d,cls,c){const C=D.CLASSES[cls];if(!C)return false;d.cls=cls;d.hp=C.hp;
 const st=RU.CONFIRMED.starter[cls];d.owned=[st];d.skills=[st];d.mp=MANA.maxMp(cls,c);
 d.eq.weapon={id:D.BASE_WEAPON[cls].id,n:D.BASE_WEAPON[cls].n,atk:D.BASE_WEAPON_ATK,base:true};return true}
const maxHp=d=>d.cls?D.CLASSES[d.cls].hp:0;
const maxMp=(d,c)=>d.cls?MANA.maxMp(d.cls,c):null;
/* 지금 MP: 마나가 꺼져 있으면 null, 켜져 있는데 저장값이 없으면 가득 */
function curMp(d,c){const m=maxMp(d,c);if(m==null)return null;return d.mp==null?m:Math.min(m,Math.max(0,d.mp))}
const weaponAtk=d=>d.eq.weapon&&d.eq.weapon.atk||0;
/* 장비 방어력 합 (장비 능력치 미정 #17 → 지금은 방어력 있는 장비가 없어 0) */
const armorDef=d=>Object.values(d.eq).reduce((a,it)=>a+(it&&it.def||0),0);
/* 보유 스킬. 테스트 화면(#rpg2test)에서만 직업 스킬 전부를 보유한 것으로 본다 (저장하지 않음) */
function owned(d,c){c=c||RU.cfg();if(!d.cls)return [];if(c.mode==='test'&&c.testAllSkills)return D.SKILLS.filter(s=>s.cls===d.cls).map(s=>s.id);return d.owned.slice()}
/* 스킬 장착: 분류별 1개(보조·주·강화·필살기), 합계 4개, 내 직업·보유 스킬만, 중복 없이 */
function setSkills(d,ids,c){if(!Array.isArray(ids))return {ok:false,why:'list'};const u=[...new Set(ids)];
 if(u.length!==ids.length)return {ok:false,why:'dup'};if(u.length>D.MAX_EQUIP)return {ok:false,why:'max'};
 if(!u.every(id=>D.SKILL[id]&&D.SKILL[id].cls===d.cls))return {ok:false,why:'cls'};
 const own=owned(d,c);if(!u.every(id=>own.includes(id)))return {ok:false,why:'locked'};
 const lim=RU.CONFIRMED.equipLimit;for(const cat of D.CAT_ORDER){if(u.filter(id=>D.SKILL[id].cat===cat).length>lim[cat])return {ok:false,why:'cat'}}
 d.skills=u;return {ok:true}}
/* 스킬 얻기 (Phase 28 사냥 획득과 연결할 자리). 일반 플레이에서는 아직 부르지 않는다 */
function grantSkill(d,id){const s=D.SKILL[id];if(!s||s.cls!==d.cls)return false;if(d.owned.includes(id))return false;d.owned.push(id);return true}
/* 회복 (반올림, 최대치를 넘지 않음) */
function heal(d,pctHp,pctMp,c){const mh=maxHp(d),mm=maxMp(d,c);d.hp=Math.min(mh,(d.hp==null?mh:d.hp)+Math.round(mh*pctHp));
 if(mm!=null)d.mp=Math.min(mm,curMp(d,c)+Math.round(mm*pctMp));else d.mp=null}
/* 전투 승리 후 HP·MP 10% (지급 키로 한 번만) */
function recoverWin(d,key,c){c=c||RU.cfg();if(!key||d.rec[key])return false;d.rec[key]=Date.now();const ks=Object.keys(d.rec);if(ks.length>300)ks.slice(0,ks.length-300).forEach(k=>delete d.rec[k]);const R=c.recover.win;heal(d,R.hp,R.mp,c);return true}
/* 왕국 복귀: HP·MP 100% */
function restoreAll(d,c){c=c||RU.cfg();const R=c.recover.kingdom;heal(d,R.hp,R.mp,c);return true}
/* 보상 지급 (한 번만) */
function pay(d,key,rw){if(!key||d.paid[key])return false;d.paid[key]=Date.now();
 d.gold+=rw.gold|0;d.exp+=rw.exp|0;if(rw.drop)d.drops.push(Object.assign({at:Date.now()},rw.drop));if(rw.mon)d.kills[rw.mon]=(d.kills[rw.mon]||0)+1;return true}

const API={KEY,OLD_KEY,defaults,fill,load,save,readOld,chooseClass,maxHp,maxMp,curMp,weaponAtk,armorDef,owned,setSkills,grantSkill,heal,recoverWin,restoreAll,pay};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).STORE=API;
})(typeof window!=='undefined'?window:globalThis);
