/* 두뇌 RPG 리뉴얼 (Phase 25) · 저장
   - 새 게임은 기존 'brainpark-v2'와 따로 'brainpark-rpg2-v1' 키에 저장한다.
   - 기존 저장(brainpark-v2)은 읽기만 한다(이름·나이). 절대 쓰거나 지우거나 변환하지 않는다.
   - 보상 지급은 pay(key)로 한 번만: 같은 지급 키는 두 번 지급하지 않는다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const D=isNode?require('./data.js'):root.BP2.DATA;
const KEY='brainpark-rpg2-v1',OLD_KEY='brainpark-v2';
function defaults(){return {v:1,cls:null,skills:[],gold:0,exp:0,lv:1,hp:null,
 eq:Object.fromEntries(D.EQUIP_SLOTS.map(([s])=>[s,null])),
 bag:[],          // 장비 가방 (장비 정의가 정해지면 사용)
 drops:[],        // 드롭 판정 결과 (미정 장비 상자: {lv,kind,from,at})
 paid:{},         // 지급 키 → 시각 (보상 중복 지급 방지)
 hist:{},         // 미니게임 출제 이력 (게임별 최근 서명)
 kills:{},        // 몬스터별 처치 수
 hunt:null,       // 진행 중인 사냥
 kingdom:{v:0,buildings:[]}}}   // 왕국 건설 (규칙 미정, 구조만)
function fill(d){const def=defaults();if(!d||typeof d!=='object')return def;for(const k in def)if(d[k]===undefined)d[k]=def[k];for(const [s] of D.EQUIP_SLOTS)if(d.eq[s]===undefined)d.eq[s]=null;return d}
function load(ls){let d=null;try{d=JSON.parse(ls.getItem(KEY)||'null')}catch(e){d=null}return fill(d)}
function save(ls,d){ls.setItem(KEY,JSON.stringify(d));// 저장 확인: 다시 읽어서 같은지
 try{return ls.getItem(KEY)===JSON.stringify(d)}catch(e){return false}}
/* 기존 앱 저장에서 나이·이름만 읽는다 (쓰기 없음) */
function readOld(ls){try{const o=JSON.parse(ls.getItem(OLD_KEY)||'null');return o?{name:o.name||'',age:o.age||null}:{name:'',age:null}}catch(e){return {name:'',age:null}}}

/* 직업 고르기: 기본 체력, 직업별 기본 무기(공격력 +1) */
function chooseClass(d,cls){const C=D.CLASSES[cls];if(!C)return false;d.cls=cls;d.hp=C.hp;d.skills=[];
 d.eq.weapon={id:D.BASE_WEAPON[cls].id,n:D.BASE_WEAPON[cls].n,atk:D.BASE_WEAPON_ATK,base:true};return true}
const maxHp=d=>d.cls?D.CLASSES[d.cls].hp:0;
const weaponAtk=d=>d.eq.weapon&&d.eq.weapon.atk||0;
/* 스킬 장착: 최대 4개, 내 직업 스킬만, 중복 없이. 분류별 제한은 미정(3) → 제한 없음 */
function setSkills(d,ids){if(!Array.isArray(ids))return {ok:false,why:'list'};const u=[...new Set(ids)];
 if(u.length!==ids.length)return {ok:false,why:'dup'};if(u.length>D.MAX_EQUIP)return {ok:false,why:'max'};
 if(!u.every(id=>D.SKILL[id]&&D.SKILL[id].cls===d.cls))return {ok:false,why:'cls'};
 if(D.RULES.catLimit){for(const c of D.CAT_ORDER){const lim=D.RULES.catLimit[c];if(lim!=null&&u.filter(id=>D.SKILL[id].cat===c).length>lim)return {ok:false,why:'cat'}}}
 d.skills=u;return {ok:true}}
/* 보상 지급 (한 번만) */
function pay(d,key,rw){if(!key||d.paid[key])return false;d.paid[key]=Date.now();
 d.gold+=rw.gold|0;d.exp+=rw.exp|0;if(rw.drop)d.drops.push(Object.assign({at:Date.now()},rw.drop));if(rw.mon)d.kills[rw.mon]=(d.kills[rw.mon]||0)+1;return true}

const API={KEY,OLD_KEY,defaults,fill,load,save,readOld,chooseClass,maxHp,weaponAtk,setSkills,pay};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).STORE=API;
})(typeof window!=='undefined'?window:globalThis);
