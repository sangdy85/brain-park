/* 두뇌 RPG (Phase 27.7) · 전투 복구 저장 (화면과 분리된 순수 로직, Node·브라우저 공용)
   - 진행 중인 전투는 캐릭터 저장(brainpark-rpg2-v1)과 따로 'brainpark-rpg2-battle-v1' 키에 둔다.
     (캐릭터 저장은 전투가 없을 때도 매번 읽고 쓰므로, 자주 바뀌는 전투·미니게임 상태를 섞지 않는다)
   - 판정 저널(write-ahead): 결과가 정해진 판정(공격 1번·몬스터 턴 1번)마다 고유 ID 를 붙인다.
       ① 전투 키에 '반영할 판정'(pend)과 판정 뒤 전투 상태를 먼저 쓴다
       ② 캐릭터 저장에 반영 (MP·HP·처치 보상·승리 회복·사냥 진행 / 패배 처리) — 한 번의 저장. G.jd 에 판정 ID 기록
       ③ 전투 키에서 pend 를 지우고 done(최근 반영 기록)에 남긴다
     어느 사이에서 꺼져도: pend 가 남아 있으면 다시 반영(같은 ID 는 G.jd 로 건너뜀), done 에 있는데 캐릭터에 없으면(백업 복원 등) 다시 반영.
     보상 지급 키(ST.pay)·승리 회복 키(ST.recoverWin)는 그대로 쓰지만, 판정 ID 로 한 번 더 막는다.
   - 판정 난수는 전투 ID + 턴으로 정해진다 (seedOf). 저장 전에 꺼져 같은 판정을 다시 계산해도 결과가 같다 → 새로고침으로 다시 굴릴 수 없다.
   - 다중 탭: 전투 키에 owner(탭 ID)를 두고, 쓰기 전마다 저장된 owner 를 확인한다 (다른 탭이 가져갔으면 쓰지 않음 = stale).
     브라우저 잠금(navigator.locks)은 화면 쪽에서 추가로 건다. 순번(seq)만으로는 판단하지 않는다.
   - 자동 삭제 없음: 끝난 전투의 키만 지운다 (같은 전투 ID 일 때만). 읽을 수 없는 전투 키는 지우지 않고 그대로 둔다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const ST=isNode?require('./store.js'):root.BP2.STORE;
const HU=isNode?require('./hunt.js'):root.BP2.HUNT;
const BATTLE_KEY='brainpark-rpg2-battle-v1',SCHEMA=1,DONE_KEEP=8,JD_KEEP=60;
const isObj=x=>x!=null&&typeof x==='object'&&!Array.isArray(x);
/* 판정 ID: 전투 ID + 공격(a)/몬스터(m) + 턴 */
const atkId=(bid,turn)=>`${bid}:a${turn}`,monId=(bid,turn)=>`${bid}:m${turn}`,endId=(bid,res)=>`${bid}:${res}`;
/* 문자열 → 난수 씨앗 (FNV-1a 32bit) */
function seedOf(str){return parseInt(ST.hash(String(str)),16)>>>0||1}
function newId(r){r=r||Math.random;return 'bt'+Date.now().toString(36)+Math.floor(r()*1e9).toString(36)}

/* ---------- 전투 키 읽기·쓰기 ---------- */
/* 검사: 모양·버전·해시. 실패 이유를 돌려준다 (지우지 않음) */
function check(bs){if(!isObj(bs))return 'type';if(bs.v!==SCHEMA)return 'version';if(typeof bs.battleId!=='string'||!bs.battleId)return 'battleId';
 if(typeof bs.key!=='string')return 'key';if(!isObj(bs.B)||!Array.isArray(bs.B.mons))return 'state';if(!Array.isArray(bs.ids)||!bs.ids.length)return 'ids';
 if(bs.pend!=null&&!isObj(bs.pend))return 'pend';if(!Array.isArray(bs.done))return 'done';return ''}
const body=bs=>{const c=Object.assign({},bs);delete c.sum;return JSON.stringify(c)};
function read(ls){let raw=null;try{raw=ls.getItem(BATTLE_KEY)}catch(e){return {bs:null,why:'read'}}if(raw==null)return {bs:null,why:'missing'};
 let bs;try{bs=JSON.parse(raw)}catch(e){return {bs:null,why:'json',raw}}
 if(isObj(bs)&&bs.v!=null&&bs.v!==SCHEMA)return {bs:null,why:'version',raw,v:bs.v};
 const why=check(bs);if(why)return {bs:null,why,raw};if(bs.sum!==ST.hash(body(bs)))return {bs:null,why:'sum',raw};return {bs,why:''}}
/* 쓰기: owner 확인 → seq·시각·해시 → 쓰기 → 다시 읽어 확인. 실패는 {ok:false, why} (이전 값은 그대로) */
const CORRUPT_KEY='brainpark-rpg2-battle-corrupt-v1';
function write(ls,bs,tab){const cur=read(ls);
 if(cur.why==='version')return {ok:false,why:'version'};   // 새 버전 앱이 쓴 전투: 덮어쓰지 않는다
 // 읽을 수 없는 전투 키를 새 전투로 덮기 전에 원본을 보존 키에 남긴다 (보존 키가 이미 있으면 처음 것을 둔다)
 if(cur.why&&cur.why!=='missing'&&cur.raw!=null){try{if(ls.getItem(CORRUPT_KEY)==null)ls.setItem(CORRUPT_KEY,JSON.stringify({at:Date.now(),why:cur.why,raw:cur.raw}))}catch(e){return {ok:false,why:'quota'}}}
 // 주인 확인: 저장된 주인이 다른 탭이면 거부. 다시 열어 이어 할 때(잠금을 얻은 뒤 첫 쓰기)만 _takeover 로 주인을 넘겨받는다
 if(cur.bs&&cur.bs.battleId===bs.battleId&&cur.bs.owner&&tab&&cur.bs.owner!==tab&&!bs._takeover)return {ok:false,why:'stale',owner:cur.bs.owner};
 if(cur.bs&&cur.bs.battleId!==bs.battleId&&!bs._replace)return {ok:false,why:'other',other:cur.bs.battleId};
 // 이미 한 번 쓴 전투(seq>0)인데 키가 없어졌다 = 다른 창이 정리함 (새 사냥·직업 변경·끝난 전투). 다시 만들지 않는다 (새 전투·이어 하기 첫 쓰기는 예외)
 if(cur.why==='missing'&&(bs.seq|0)>0&&!bs._replace&&!bs._takeover)return {ok:false,why:'gone'};
 const prevSeq=cur.bs&&cur.bs.battleId===bs.battleId?cur.bs.seq|0:0;
 const nx=Object.assign({},bs,{seq:Math.max(prevSeq,bs.seq|0)+1,savedAt:Date.now(),owner:tab||bs.owner||null});delete nx._replace;delete nx._takeover;delete nx.sum;
 let str;try{nx.sum=ST.hash(body(nx));str=JSON.stringify(nx)}catch(e){return {ok:false,why:'json'}}
 try{ls.setItem(BATTLE_KEY,str)}catch(e){return {ok:false,why:'quota',error:String(e&&e.name||e),msg:String(e&&e.message)}}
 let back=null;try{back=ls.getItem(BATTLE_KEY)}catch(e){}if(back!==str)return {ok:false,why:'verify'};
 bs.seq=nx.seq;bs.savedAt=nx.savedAt;bs.owner=nx.owner;bs.sum=nx.sum;return {ok:true,size:str.length}}
/* 끝난 전투 지우기: 같은 전투 ID 일 때만 */
function clear(ls,battleId){const cur=read(ls);if(!cur.bs||cur.bs.battleId!==battleId)return false;try{ls.removeItem(BATTLE_KEY);return true}catch(e){return false}}

/* ---------- 판정 반영 (캐릭터 저장 G 에, 저장은 호출한 쪽이 한 번) ----------
   entry = {id, kind:'atk'|'mon'|'end', ch:{hp, mp, pays:[[key, reward]], record:null|{res:'win'|'lose', winKey, hunt:{mode, hid, at|uid, now}}}}
   돌려줌: {applied, healed} — 이미 반영한 ID 면 applied:false (아무것도 바꾸지 않음) */
function applied(G,bid,id){return !!(G.jd&&G.jd.b===bid&&Array.isArray(G.jd.ids)&&G.jd.ids.includes(id))}
function apply(G,bid,entry,cfg){if(!entry||!entry.id)return {applied:false,why:'entry'};if(applied(G,bid,entry.id))return {applied:false,why:'dup'};
 const ch=entry.ch||{};let healed=false;
 if(Number.isFinite(ch.hp))G.hp=Math.max(0,ch.hp);if(ch.mp!==undefined)G.mp=ch.mp;
 // Phase 28.7-1: 처치 보상 → 경험치 → 레벨업(새 최대 HP·MP 로 100% 회복)이 이 판정 안에서 함께 정해진다. MP 는 위에서 공격 소모분이 먼저 반영된 값
 const lv0=G.lv,own0=new Set(G.owned||[]);(ch.pays||[]).forEach(([k,rw])=>ST.pay(G,k,rw,cfg));const lvUp=G.lv>lv0?{from:lv0,to:G.lv}:null;
 const skills=(G.owned||[]).filter(id=>!own0.has(id));   // Phase 28.7-2: 이 판정으로 얻은 스킬
 const rec=ch.record;
 if(rec&&rec.res==='win'){if(ST.recoverWin(G,rec.winKey,cfg))healed=true;
  const h=rec.hunt;if(h&&G.hunt&&G.hunt.id===h.hid){if(h.mode==='basic')HU.basicWin(G.hunt,h.at);else if(h.mode==='explore')HU.exWin(G.hunt,h.uid,h.now)}}
 else if(rec&&rec.res==='lose'){const h=rec.hunt;if(h&&G.hunt&&G.hunt.id===h.hid){G.hunt=null;ST.restoreAll(G,cfg)}}
 if(!G.jd||G.jd.b!==bid||!Array.isArray(G.jd.ids))G.jd={b:bid,ids:[]};G.jd.ids.push(entry.id);if(G.jd.ids.length>JD_KEEP)G.jd.ids.splice(0,G.jd.ids.length-JD_KEEP);
 return {applied:true,healed,lvUp,skills}}
/* 복구: 전투 키의 done(순서대로)·pend 중 캐릭터에 반영되지 않은 것을 다시 반영. 바뀌었으면 true (호출한 쪽이 저장) */
/* 이 전투가 지금 캐릭터의 것인가: 직업이 같고, 사냥 전투면 같은 사냥이 진행 중. 아니면 이유 ('cls'|'hunt').
   다른 직업·다른 사냥(새 사냥 시작, 직업 변경, 다른 경로로 끝난 사냥)의 오래된 판정이 지금 캐릭터의 HP·MP·보상·사냥을 덮지 않게 한다.
   이 전투의 패배 판정으로 사냥이 끝난 경우(판정이 이미 반영됨)는 반영할 것이 없으므로 같은 결과다 */
function belongs(G,bs){if(!G||!bs)return 'none';if(bs.cls&&G.cls!==bs.cls)return 'cls';
 if(bs.hunt&&bs.hunt.hid&&(!G.hunt||G.hunt.id!==bs.hunt.hid))return 'hunt';return ''}
/* 이 전투가 결과(승리·패배)까지 이 캐릭터에 반영됐는가: 마지막 판정이 반영 기록(jd)에 있음 */
/* Phase 28.7-1 보완: 이 전투의 확정 판정(done·pend)이 모두 캐릭터에 반영됐나. 판정이 없어도 true (전투는 캐릭터 HP·MP 에서 시작).
   반영됐으면 판정 뒤 HP·MP 의 기준은 캐릭터 저장이다 (레벨업 완전 회복·승리 회복이 들어간 값). 구버전 스냅숏(player.lv 없음)도 이 기준으로 맞춘다 */
function caughtUp(G,bs){if(!G||!bs)return false;const list=(bs.done||[]).concat(bs.pend?[bs.pend]:[]);if(!list.length)return true;return applied(G,bs.battleId,list[list.length-1].id)}
/* 전투 이어하기에서 B.restore 다음에 부른다: 확정 판정이 모두 반영됐으면 전투 엔진 HP·MP = 캐릭터 저장 (최대 이내). 바꿨으면 true */
function syncPlayer(G,bs,B,c){if(!caughtUp(G,bs))return false;const P=B.player;P.hp=Math.max(0,Math.min(P.maxHp,G.hp==null?P.maxHp:G.hp));
 if(B.manaOn){const m=ST.curMp(G,c);if(m!=null)P.mp=Math.min(P.maxMp,m)}return true}
function endedHere(G,bs){const last=(bs.done||[]).slice(-1)[0];return !!(last&&applied(G,bs.battleId,last.id))}
function reconcile(G,bs,cfg){if(!bs)return {changed:false,n:0};const why=belongs(G,bs);if(why)return {changed:false,n:0,skip:why};let n=0;const list=(bs.done||[]).concat(bs.pend?[bs.pend]:[]);
 for(const e of list){const r=apply(G,bs.battleId,e,cfg);if(r.applied)n++}return {changed:n>0,n}}
/* 판정 기록을 전투 키에 넣기 (pend → done) */
function settle(bs,entry){bs.pend=null;bs.done=(bs.done||[]).filter(e=>e.id!==entry.id);bs.done.push(entry);if(bs.done.length>DONE_KEEP)bs.done.splice(0,bs.done.length-DONE_KEEP)}

/* 판정 하나 반영 (저널 3단계). 실패한 단계에서 멈추고 {ok:false, why, step} — 같은 entry 로 다시 부르면 남은 단계부터 (이미 반영된 판정 ID 는 건너뜀)
   o = {tab, cfg, load(): 캐릭터 G (손상이면 null), save(G): {ok}, before(): 전투 키를 쓰기 직전 (전투 상태 갱신)} */
function commit(ls,bs,entry,o){if(bs.pend&&bs.pend.id!==entry.id)return {ok:false,why:'pend',step:'pend'};
 if(!bs.pend||!bs.pend._w){bs.pend=entry;if(o.before)o.before();const w=write(ls,bs,o.tab);if(!w.ok)return Object.assign(w,{step:'pend'});bs.pend._w=true}
 const G=o.load();if(!G)return {ok:false,why:'broken',step:'char'};
 if(!applied(G,bs.battleId,entry.id)){const why=belongs(G,bs);if(why)return {ok:false,why:'owner',owner:why,step:'char'}}   // 다른 창이 직업·사냥을 바꿈: 이 판정을 새 캐릭터에 반영하지 않는다
 const ap=apply(G,bs.battleId,entry,o.cfg);if(ap.applied){const sv=o.save(G);if(!sv||!sv.ok)return Object.assign({ok:false},sv,{step:'char'})}
 settle(bs,entry);if(o.before)o.before();const w=write(ls,bs,o.tab);if(!w.ok)return Object.assign(w,{step:'done'});return {ok:true,applied:ap.applied,healed:ap.healed,lvUp:ap.lvUp||null,skills:ap.skills||[],size:w.size}}

const API={commit,belongs,endedHere,caughtUp,syncPlayer,BATTLE_KEY,CORRUPT_KEY,SCHEMA,DONE_KEEP,atkId,monId,endId,seedOf,newId,check,read,write,clear,applied,apply,reconcile,settle};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).REC=API;
})(typeof window!=='undefined'?window:globalThis);
