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
const GR=isNode?require('./growth.js'):root.BP2.GROWTH;   // Phase 28.7-1 성장 엔진 (레벨·경험치·직업별 HP/MP)
const KEY='brainpark-rpg2-v1',OLD_KEY='brainpark-v2';
const PREMIG_KEY='brainpark-rpg2-premig-v1';
/* Phase 28.7-3A0 저장 형식 버전 sf (save format). 기존 v:1 검사·의미는 그대로 두고 따로 둔다 (v 를 올리면 지금 배포된 코드가 저장 전체를 '모르는 버전'으로 본다).
   sf 없음 = 0 (예전 형식, 정상). 이 코드는 저장할 때 sf:1 을 쓴다. sf 가 이 코드의 SF 보다 크면(미래 형식) 읽기 전용: 되살리지도 쓰지도 않는다 */
const SF=1;   // Phase 28.7-1 보완: 저장 보정(Lv.51 이상 → 50) 전 원본 보존 (정상 백업과 따로, 덮지 않음)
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
 jd:null,         // Phase 27.7 전투 판정 반영 기록 {b: 전투 ID, ids: [판정 ID]} (같은 판정을 두 번 반영하지 않음)
 kingdom:{v:0,buildings:[]}}}   // 왕국 건설 (규칙 미정, 구조만)
function fill(d){const def=defaults();if(!d||typeof d!=='object')return def;for(const k in def)if(d[k]===undefined)d[k]=def[k];for(const [s] of D.EQUIP_SLOTS)if(d.eq[s]===undefined)d.eq[s]=null;
 // Phase 28.7-1: 누적 경험치로 도달한 레벨이 저장 레벨보다 높으면 그 레벨로 (기존 캐릭터 호환). 저장 레벨은 낮추지 않고, 이 변환으로는 회복하지 않는다
 if(d.cls&&D.CLASSES[d.cls]&&Number.isInteger(d.lv)&&d.lv>=1&&typeof d.exp==='number'&&isFinite(d.exp)&&d.exp>=0){const L=GR.levelOf(d);if(L>d.lv)d.lv=L}
 // Phase 25 저장 → Phase 26: 보유 스킬이 없으면 직업 보조 스킬 1개만 보유. 장착은 보유 스킬·분류별 1개로 정리
 if(d.cls&&D.CLASSES[d.cls]){const st=RU.CONFIRMED.starter[d.cls];if(!Array.isArray(d.owned))d.owned=[];if(!d.owned.includes(st))d.owned.unshift(st);
  d.owned=d.owned.filter(id=>D.SKILL[id]?D.SKILL[id].cls===d.cls:(d.lab===true&&/^v12:/.test(id)));   // 7차: 시험 저장의 v12 원본 습득 스킬은 원본이 없거나 버전이 바뀌어도 보존 (장착은 아래에서 있는 스킬만). 운영 저장에는 해당 없음
  // 테스트 화면(#rpg2test)의 '전체 보유'는 그 화면에서만 인정. 일반 플레이로 돌아오면 저장된 보유 스킬만 남는다
  const own=owned(d),seen=new Set(),eq=[];for(const id of d.skills||[]){const sk=D.SKILL[id];if(!sk||sk.cls!==d.cls||!own.includes(id)||seen.has(sk.cat))continue;seen.add(sk.cat);eq.push(id)}
  if(!eq.length)eq.push(st);d.skills=eq}
 return d}
function load(ls){let d=null;try{d=JSON.parse(ls.getItem(KEY)||'null')}catch(e){d=null}return fill(d)}
function save(ls,d){ls.setItem(KEY,JSON.stringify(d));// 저장 확인: 다시 읽어서 같은지
 try{return ls.getItem(KEY)===JSON.stringify(d)}catch(e){return false}}
/* ---------- Phase 27.7 정상 저장 백업·손상 보호 (사용자 확정: 정상 저장 백업 추가) ----------
   - 백업 키 brainpark-rpg2-backup-v1 = {v, at, sum, data}. data 는 본 저장 문자열 그대로, sum 은 그 해시.
   - 검증(validate)을 통과하고 본 저장에 실제로 써진 것(다시 읽어 같음)만 백업한다 → 깨진 데이터가 정상 백업을 덮지 않는다.
   - 불러오기(loadSafe): 본 저장이 정상 → 그대로. 깨졌으면 백업 검증 → 정상이면 깨진 원본을 보존 키에 남기고 백업으로 되살림.
     둘 다 깨졌으면 'broken' (자동 초기화 금지: 호출하는 쪽은 저장하지 않고 안내만). 본 저장이 없고 백업도 없으면 새 사용자.
   - 기존 save()·load() 동작은 그대로 둔다 (다른 화면·테스트 호환) */
const BACKUP_KEY='brainpark-rpg2-backup-v1',CORRUPT_KEY='brainpark-rpg2-corrupt-v1';
function hash(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return ('0000000'+h.toString(16)).slice(-8)}
const isObj=x=>x!=null&&typeof x==='object'&&!Array.isArray(x),nn=x=>typeof x==='number'&&isFinite(x)&&x>=0;
/* 저장 데이터 검증: 캐릭터로 쓸 수 있는 모양인지 (빈 문자열 = 정상) */
/* 판정 반영 기록 jd 모양: null 또는 {b: 전투 ID 문자열, ids: [판정 ID 문자열]} */
const jdOk=j=>j==null||(isObj(j)&&typeof j.b==='string'&&Array.isArray(j.ids)&&j.ids.every(x=>typeof x==='string'));
/* 자료형 검사 (fill 전에 원본에 대해): 있는 필드가 잘못된 자료형이면 손상. 없는 필드(구버전 저장)는 fill 이 채운다.
   fill 이 잘못된 자료형을 고치려다 예외를 내거나(eq:null 등), 조용히 덮어써 손상을 숨기는 것(skills:"문자열" 등)을 막는다 */
/* 3차 시험 환경 (C25): 시험 저장(d.lab===true)에서만 착용 칸에 가방 장비 uid('e:…') 를 둘 수 있다. 운영 저장 형식은 그대로 (sf 1) */
const labUid=(d,v)=>d.lab===true&&typeof v==='string'&&/^e:[A-Za-z0-9:_.-]{1,96}$/.test(v)&&Array.isArray(d.bag)&&d.bag.some(it=>it&&it.uid===v);
function shape(d){const A=['skills','owned','bag','drops'],O=['paid','hist','kills','rec','eq','kingdom'];
 for(const k of A)if(d[k]!==undefined&&!Array.isArray(d[k]))return k;
 for(const k of O)if(d[k]!==undefined&&!isObj(d[k]))return k;
 if(isObj(d.eq))for(const k in d.eq)if(d.eq[k]!=null&&!isObj(d.eq[k])&&!labUid(d,d.eq[k]))return 'eq';
 if(d.skills!==undefined&&!d.skills.every(x=>typeof x==='string'))return 'skills';if(d.owned!==undefined&&!d.owned.every(x=>typeof x==='string'))return 'owned';
 if(d.sf!==undefined&&!(Number.isInteger(d.sf)&&d.sf>=0))return 'sf';if(d.hunt!=null&&!isObj(d.hunt))return 'hunt';if(d.jd!==undefined&&!jdOk(d.jd))return 'jd';return ''}
function validate(d){if(!isObj(d))return 'type';if(d.v!==1)return 'version';if(d.cls!=null&&!D.CLASSES[d.cls])return 'cls';
 if(!(Number.isInteger(d.lv)&&d.lv>=1))return 'lv';if(!nn(d.exp))return 'exp';if(!(nn(d.gold)&&Number.isSafeInteger(d.gold)))return 'gold';   // 13차: 골드는 0 이상 안전 정수만 (소수·2^53 넘는 값은 손상으로)
 if(d.hp!=null&&!nn(d.hp))return 'hp';if(d.mp!=null&&!nn(d.mp))return 'mp';
 for(const k of ['skills','owned','bag','drops'])if(!Array.isArray(d[k]))return k;
 for(const k of ['paid','hist','kills','rec','eq'])if(!isObj(d[k]))return k;
 const sh=shape(d);if(sh)return sh;return ''}
/* 본 저장 해석: JSON → 객체 → 버전 → 자료형 → 채우기(fill, 예외도 손상으로) → 검증. 모르는 버전은 따로 알린다 (백업으로 되돌리지 않음) */
function parseMain(raw){if(raw==null)return {d:null,why:'missing'};let d;try{d=JSON.parse(raw)}catch(e){return {d:null,why:'json'}}if(!isObj(d))return {d:null,why:'type'};
 if(d.v!==1)return {d:null,why:'version',v:d.v};
 if(Number.isInteger(d.sf)&&d.sf>SF)return {d:null,why:'version',v:d.v,sf:d.sf};   // 미래 저장 형식 (A0)
 const sh=shape(d);if(sh)return {d:null,why:sh};
 let f;try{f=fill(d)}catch(e){return {d:null,why:'fill'}}
 const why=validate(f);return why?{d:null,why}:{d:f,why:''}}
function readBackup(ls){let raw=null;try{raw=ls.getItem(BACKUP_KEY)}catch(e){}if(raw==null)return {d:null,why:'missing'};let b;try{b=JSON.parse(raw)}catch(e){return {d:null,why:'json'}}
 if(!isObj(b)||b.v!==1||typeof b.data!=='string')return {d:null,why:'format'};if(hash(b.data)!==b.sum)return {d:null,why:'sum'};
 const r=parseMain(b.data);return r.d?{d:r.d,why:'',raw:b.data,at:b.at}:{d:null,why:r.why}}
/* 손상 원본 보존: 처음 것은 맨 위({at,why,raw}), 그 뒤 것은 more 에 (최근 4개). 같은 원본은 한 번만. 실패하면 false */
function preserveCorrupt(ls,raw,why){try{let c=null;try{c=JSON.parse(ls.getItem(CORRUPT_KEY)||'null')}catch(e){c=null}
  const item={at:Date.now(),why,raw};
  if(!isObj(c)||typeof c.raw!=='string'){if(ls.getItem(CORRUPT_KEY)!=null)return false;c=item}   // 보존 키가 읽을 수 없으면 덮지 않는다
  else{if(c.raw===raw||(Array.isArray(c.more)&&c.more.some(x=>x&&x.raw===raw)))return true;c.more=(Array.isArray(c.more)?c.more:[]).concat([item]).slice(-4)}
  const str=JSON.stringify(c);ls.setItem(CORRUPT_KEY,str);return ls.getItem(CORRUPT_KEY)===str}catch(e){return false}}
/* Phase 28.7-1 보완 (사용자 확정): 정상으로 읽힌 지원 버전 저장의 정수 레벨이 51 이상이면 원본을 PREMIG_KEY 에 보존한 뒤 Lv.50 으로 보정.
   누적 경험치·골드·스킬·장비·처치·보상·사냥·왕국은 그대로. 회복 없음 (HP·MP 가 최대를 넘을 때만 최대로). 보존에 실패하면 보정하지 않는다.
   같은 원본은 한 번만 보존 (다시 불러와도 같은 결과). 돌려줌: null(대상 아님) | {from,to,ok,why} */
function preserveOriginal(ls,raw,why,from){try{let c=null;const cur=ls.getItem(PREMIG_KEY);if(cur!=null){try{c=JSON.parse(cur)}catch(e){return false}}
  if(c!=null&&(!isObj(c)||!Array.isArray(c.items)))return false;   // 읽을 수 없는 보존 키는 덮지 않는다
  c=c||{v:1,items:[]};if(c.items.some(x=>x&&x.raw===raw))return true;
  c.items.push({at:Date.now(),why,from,raw});if(c.items.length>8)c.items.splice(0,c.items.length-8);
  const str=JSON.stringify(c);ls.setItem(PREMIG_KEY,str);return ls.getItem(PREMIG_KEY)===str}catch(e){return false}}
function capLevel(ls,d,raw){if(!d||!Number.isInteger(d.lv)||d.lv<=GR.MAX_LEVEL)return null;const from=d.lv;
 if(raw==null||!preserveOriginal(ls,raw,'lv-cap',from))return {from,to:from,ok:false,why:'preserve'};
 d.lv=GR.MAX_LEVEL;const mh=maxHp(d),mm=maxMp(d,RU.cfg());if(typeof d.hp==='number'&&d.hp>mh)d.hp=mh;if(mm!=null&&typeof d.mp==='number'&&d.mp>mm)d.mp=mm;
 const str=JSON.stringify(d);let wrote=false;try{ls.setItem(KEY,str);wrote=ls.getItem(KEY)===str}catch(e){}   // 보정 결과 저장 (실패해도 원본은 보존돼 있고, 다음에 같은 보정을 다시 한다)
 return {from,to:d.lv,ok:true,wrote}}
/* Phase 28.7-3A0: o.noWrite = 읽기만 (화면 표시용). 백업 복원·Lv51+ 보정이 필요하면 쓰지 않고 pending('restore'|'cap') 으로 알린다 →
   쓰기는 공통 저장 잠금 안(SAVE.tx)에서 noWrite 없이 다시 부른다 */
function loadSafe(ls,o){const nw=!!(o&&o.noWrite);let raw=null;try{raw=ls.getItem(KEY)}catch(e){}
 let m=parseMain(raw);
 // A0: 백업이 미래 형식이면(새 버전이 쓴 진행이 백업에만 남은 경우) 본 저장이 정상이어도 읽기 전용 (덮어쓰기·되돌리기 없음)
 if(m.d){let bk=null;try{bk=ls.getItem(BACKUP_KEY)}catch(e){}if(futureBackup(bk))m={d:null,why:'version',v:1,sf:'backup'}}
 if(m.d&&nw)return Number.isInteger(m.d.lv)&&m.d.lv>GR.MAX_LEVEL?{d:m.d,status:'ok',pending:'cap'}:{d:m.d,status:'ok'};
 if(m.d){const cap=capLevel(ls,m.d,raw);return cap?{d:m.d,status:'ok',cap}:{d:m.d,status:'ok'}}
 // 모르는 버전(새 앱이 쓴 저장): 백업(예전 형식)으로 되돌리면 새 진행이 사라지므로 되살리지도 쓰지도 않는다
 if(m.why==='version')return {d:defaults(),status:'broken',why:'version',v:m.v,sf:m.sf,backupWhy:'skip'};
 const b=readBackup(ls);
 if(m.why==='missing'&&b.why==='missing')return {d:defaults(),status:'new'};
 if(b.d&&nw)return {d:b.d,status:'restored',why:m.why,backupAt:b.at,wrote:false,pending:'restore'};
 if(b.d){// 깨진 본 저장은 지우지 않고 보존 키에 남긴 뒤 백업으로 되살린다. 보존에 실패하면 원본을 덮지 않도록 되살리지 않는다 (broken: 저장하지 않음)
  if(raw!=null&&!preserveCorrupt(ls,raw,m.why))return {d:defaults(),status:'broken',why:m.why,backupWhy:'preserve'};
  let wrote=false;try{ls.setItem(KEY,b.raw);wrote=ls.getItem(KEY)===b.raw}catch(e){}
  const cap=wrote?capLevel(ls,b.d,b.raw):null;   // 백업에서 되살린 저장도 같은 보정 (되살린 원본을 먼저 본 저장에 쓴 뒤)
  return Object.assign({d:b.d,status:'restored',why:m.why,backupAt:b.at,wrote},cap?{cap}:{})}
 return {d:defaults(),status:'broken',why:m.why,backupWhy:b.why}}
/* 저장 + 확인 + 정상 백업. 실패는 숨기지 않고 돌려준다 {ok, why, backup} (기존 저장을 지우거나 덮지 않음: 쓰기 예외면 이전 값이 그대로) */
/* A0: 지금 본 저장이 미래 형식(sf > SF)이면 어떤 경로든 덮어쓰지 않는다 (예전 코드가 기본값·옛 객체로 덮는 것 방지). 최상위 "sf": 숫자만 빠르게 확인 */
function futureRaw(raw){if(typeof raw!=='string')return false;const re=/"sf":(\d+)/g;let m,hit=false;while((m=re.exec(raw)))if(+m[1]>SF){hit=true;break}if(!hit)return false;
 try{const o=JSON.parse(raw);return !!(o&&Number.isInteger(o.sf)&&o.sf>SF)}catch(e){return false}}
/* 백업 키 {v,data,sum} 의 data(본 저장 원문)가 미래 형식인지 (data 안에서는 따옴표가 \" 로 이스케이프돼 있다) */
function futureBackup(raw){if(typeof raw!=='string'||!/\\"sf\\":\d/.test(raw))return false;try{const b=JSON.parse(raw);return !!(b&&typeof b.data==='string'&&futureRaw(b.data))}catch(e){return false}}
function saveSafe(ls,d){if(d&&Number.isInteger(d.sf)&&d.sf>SF)return {ok:false,why:'future'};
 // 3차: 시험 저장·시험 장비는 시험 저장소(ls.__lab, 이름 공간이 분리된 저장소)에만 쓴다. 운영 저장소에는 쓰지 않는다
 if(d&&typeof d==='object'&&ls&&ls.__lab!==true&&(d.lab===true||(Array.isArray(d.bag)&&d.bag.some(it=>it&&it.test===true))))return {ok:false,why:'lab-only'};{let cur=null,bk=null;try{cur=ls.getItem(KEY);bk=ls.getItem(BACKUP_KEY)}catch(e){}
  // 본 저장 또는 백업이 미래 형식이면 어느 쪽도 쓰지 않는다 (새 버전이 남긴 진행을 예전 코드가 덮지 않게)
  if(futureRaw(cur)||futureBackup(bk))return {ok:false,why:'future'}}if(d&&typeof d==='object')d.sf=SF;const why=validate(d);if(why)return {ok:false,why:'invalid:'+why};let str;try{str=JSON.stringify(d)}catch(e){return {ok:false,why:'json'}}
 try{ls.setItem(KEY,str)}catch(e){return {ok:false,why:'quota',error:String(e&&e.name||e)}}
 let back=null;try{back=ls.getItem(KEY)}catch(e){}if(back!==str)return {ok:false,why:'verify'};
 let backup=false;try{ls.setItem(BACKUP_KEY,JSON.stringify({v:1,at:Date.now(),sum:hash(str),data:str}));backup=true}catch(e){}
 return {ok:true,backup}}
/* 기존 앱 저장에서 나이·이름만 읽는다 (쓰기 없음) */
function readOld(ls){try{const o=JSON.parse(ls.getItem(OLD_KEY)||'null');return o?{name:o.name||'',age:o.age||null}:{name:'',age:null}}catch(e){return {name:'',age:null}}}

/* 직업 고르기: 기본 체력, 직업별 기본 무기(공격력 +1), 직업 보조 스킬 1개만 보유·장착 */
/* Phase 28.7-1 보완 (사용자 확정 2026-12-10): 기본 직업은 처음 한 번만 고른다. 직업이 이미 있으면 같은 직업이든 다른 직업이든 아무것도 바꾸지 않는다
   (직업 변화는 앞으로 전직만. 같은 직업 다시 고르기로 HP·MP·스킬이 새로 채워지는 무료 회복도 막는다) */
function chooseClass(d,cls,c){const C=D.CLASSES[cls];if(!C||!d||d.cls)return false;d.cls=cls;d.hp=maxHp(d);
 const st=RU.CONFIRMED.starter[cls];d.owned=[st];d.skills=[st];d.mp=maxMp(d,c);
 d.eq.weapon={id:D.BASE_WEAPON[cls].id,n:D.BASE_WEAPON[cls].n,atk:D.BASE_WEAPON_ATK,base:true};return true}
/* Phase 28.7-1: 최대 HP·MP = 성장 엔진의 최종 능력치 (직업·레벨, 장비·전직 보너스 자리). Lv1 은 예전 고정값과 같다 */
function maxHp(d){return d.cls?GR.finalHp(d):0}
function maxMp(d,c){return d.cls?GR.finalMp(d,c):null}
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
function pay(d,key,rw,c){if(!key||d.paid[key])return false;d.paid[key]=Date.now();
 d.gold+=rw.gold|0;if(rw.drop)d.drops.push(Object.assign({at:Date.now()},rw.drop));if(rw.mon)d.kills[rw.mon]=(d.kills[rw.mon]||0)+1;
 if(rw.skill&&rw.skill.id&&!rw.skill.dup)grantSkill(d,rw.skill.id);   // Phase 28.7-2: 처치 때 정해 판정 기록에 저장한 스킬 획득 (보유 목록에만, 자동 장착 없음, 이미 있으면 그대로)
 GR.gainExp(d,rw.exp|0,c);   // Phase 28.7-1: 경험치 → 즉시 레벨업 판정 (레벨업이면 새 최대 HP·MP 로 100% 회복, 초과 경험치 이월, Lv50 까지)
 return true}

const API={SF,futureRaw,futureBackup,KEY,OLD_KEY,PREMIG_KEY,capLevel,BACKUP_KEY,CORRUPT_KEY,hash,validate,shape,parseMain,preserveCorrupt,loadSafe,saveSafe,readBackup,defaults,fill,load,save,readOld,chooseClass,maxHp,maxMp,curMp,weaponAtk,armorDef,owned,setSkills,grantSkill,heal,recoverWin,restoreAll,pay};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).STORE=API;
})(typeof window!=='undefined'?window:globalThis);
