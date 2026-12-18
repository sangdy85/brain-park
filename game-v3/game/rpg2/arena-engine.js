/* Brain Park RPG2 · 결투장 01 — 순수 결투 판정 엔진 (화면·저장·AI 와 분리)
   - 입력: 경기 상태(state) + 한 공방의 두 선택(공격 카드 1장, 방어막 1장). 출력: 새 상태 + 판정 기록(event).
   - 상태는 바꾸지 않고 새로 만든다(JSON 으로 저장·복원 가능). 같은 공방의 확정을 두 번 보내도 결과는 한 번만 반영된다.
   - 사람·AI 구분이 없다. 선택이 어디서 왔는지(화면, AI, 나중의 온라인 상대)는 바깥(controller)이 정한다.
   - 일반 전투(BP2.BATTLE)·스킬 데이터·캐릭터 저장을 읽거나 바꾸지 않는다.
   A = 선공, B = 후공. 한 라운드 = [A 공격 · B 방어] → [B 공격 · A 방어] → 판정. */
(function(root){
'use strict';
const VERSION=1;
const CATS=['sub','main','power','ult'];
const CAT_N={sub:'보조',main:'주',power:'강화',ult:'필살기'};
/* ── 시험 설정 (사용자 확정 규칙이 아닌 '제안값'은 여기 한 곳에서 바꾼다) ──
   확정 규칙(엔진 코드에 고정): 등급별 공격 1회, 방어막 4장 1회씩, 4라운드, 마지막 공격권, 판정 순서, 4라운드 HP 비교.
   제안값(설정): HP, 등급별 피해, 방어막 비율, 선후공 배정 방식. */
const TRIAL_1=Object.freeze({id:'trial-1',hp:100,dmg:Object.freeze({sub:20,main:40,power:60,ult:100}),shields:Object.freeze([30,50,80,100]),rounds:4,first:'random'});
const CONFIGS={'trial-1':TRIAL_1};
function cfgOf(c){if(!c)return TRIAL_1;if(typeof c==='string'){if(!CONFIGS[c])throw new Error('unknown arena config '+c);return CONFIGS[c]}return c}
/* 피해: floor((기본 × (100 − 방어율) + 50) / 100). 완전 방어(100)에는 최소 피해 없음 */
function damage(base,pct){return Math.floor((base*(100-pct)+50)/100)}
const clone=o=>JSON.parse(JSON.stringify(o));
/* 경기 시작.  o = {id, seed, config, first:'A 가 될 쪽 id' (없으면 seed 로 동등 확률), sides:{id:{name,cls,loadout,...}}} */
function newMatch(o){const cfg=cfgOf(o.config);const ids=Object.keys(o.sides);if(ids.length!==2)throw new Error('two sides');
 let first=o.first;if(first==null){const r=splitmix(o.seed>>>0);first=ids[r()<.5?0:1]}if(!ids.includes(first))throw new Error('bad first');
 const second=ids.find(x=>x!==first);
 const sides={};for(const id of ids){const s=o.sides[id];sides[id]=Object.assign({},clone(s),{hp:cfg.hp,maxHp:cfg.hp,atk:CATS.slice(),def:cfg.shields.slice()})}
 return {v:VERSION,id:String(o.id),seed:o.seed>>>0,cfg:clone(cfg),order:[first,second],round:1,ex:1,sides,log:[],status:'play',result:null,lastChance:false}}
/* 지금 공방의 역할: 1공방 = A 공격·B 방어, 2공방 = B 공격·A 방어 */
function roles(st){const [A,B]=st.order;return st.ex===1?{att:A,def:B}:{att:B,def:A}}
const keyOf=(st)=>`${st.id}:${st.round}:${st.ex}`;
/* 이 쪽이 지금 낼 수 있는 카드 (역할에 따라 공격 등급 또는 방어막 %) */
function legal(st,side){if(st.status!=='play')return [];const r=roles(st);const s=st.sides[side];if(!s)return [];return side===r.att?s.atk.slice():side===r.def?s.def.slice():[]}
function roleOf(st,side){const r=roles(st);return side===r.att?'att':side===r.def?'def':null}
/* 확정 검증: 경기 ID·라운드·공방·역할·보유 카드. 성공이면 null, 아니면 거절 사유 */
function check(st,c){if(!c)return 'no-choice';if(st.status!=='play')return 'match-over';
 if(c.match!==st.id)return 'wrong-match';if(c.round!==st.round||c.ex!==st.ex)return 'stale-exchange';
 const want=roleOf(st,c.side);if(!want)return 'wrong-side';if(c.role!==want)return 'wrong-role';
 const hand=want==='att'?st.sides[c.side].atk:st.sides[c.side].def;if(!hand.includes(c.card))return 'card-not-held';return null}
/* 한 공방 판정.  att/def = {match, round, ex, side, role, card}
   같은 공방(같은 key)이 이미 기록돼 있으면 새로 적용하지 않고 기존 결과를 돌려준다(dup:true). */
function resolve(st,att,def){
 const done=st.log.find(e=>e.key===`${att&&att.match}:${att&&att.round}:${att&&att.ex}`);
 if(done&&att.match===st.id){if(done.att.card===att.card&&done.def.card===def.card)return {ok:true,dup:true,state:st,event:done};return {ok:false,why:'already-resolved',state:st,event:done}}
 const r=roles(st);const e1=check(st,att)||(att.role!=='att'?'wrong-role':null),e2=check(st,def)||(def.role!=='def'?'wrong-role':null);
 if(e1||e2)return {ok:false,why:e1||e2,state:st};
 if(att.side!==r.att||def.side!==r.def)return {ok:false,why:'wrong-side',state:st};
 const n=clone(st);const A=n.order[0],B=n.order[1];const S=n.sides;
 const cat=att.card,pct=def.card,base=n.cfg.dmg[cat];const dmg=damage(base,pct);
 const tgt=S[r.def];const before=tgt.hp;const after=Math.max(0,before-dmg);tgt.hp=after;
 S[r.att].atk=S[r.att].atk.filter(x=>x!==cat);S[r.def].def=S[r.def].def.filter(x=>x!==pct);
 const lastChance=n.ex===1&&S[B].hp===0;   // A 의 공격으로 B 가 0 이 되어도 B 의 공격권은 남는다 (HP 1 로 살리지 않음)
 const ev={key:keyOf(n),round:n.round,ex:n.ex,att:{side:r.att,card:cat,skill:(S[r.att].loadout||{})[cat]?S[r.att].loadout[cat].id:null},def:{side:r.def,card:pct},
  base,pct,dmg,blocked:base-dmg,full:pct===100,before,after,hp:{[A]:S[A].hp,[B]:S[B].hp},lastChance,wasLastAttack:n.ex===2&&n.lastChance,end:null};
 if(n.ex===1){n.ex=2;n.lastChance=lastChance}
 else{const ha=S[A].hp,hb=S[B].hp;let res=null;
  if(ha===0&&hb===0)res={winner:null,reason:'DOUBLE_KO'};
  else if(ha===0)res={winner:B,reason:'KO',by:'B'};
  else if(hb===0)res={winner:A,reason:'KO',by:'A'};
  else if(n.round<n.cfg.rounds){n.round++;n.ex=1;n.lastChance=false}
  else res=ha===hb?{winner:null,reason:'HP_TIE'}:{winner:ha>hb?A:B,reason:'HP'};
  if(res){res.round=n.round;res.hp={[A]:ha,[B]:hb};res.lastAttack=ev.wasLastAttack;n.status='done';n.result=res;n.lastChance=false;ev.end=res}}
 n.log.push(ev);return {ok:true,state:n,event:ev}}
/* 기권(확인 후): 기권한 쪽 패배 */
function forfeit(st,side){if(st.status!=='play')return {ok:false,why:'match-over',state:st};const n=clone(st);const w=n.order.find(x=>x!==side);
 n.status='done';n.result={winner:w,reason:'FORFEIT',round:n.round,hp:{[n.order[0]]:n.sides[n.order[0]].hp,[n.order[1]]:n.sides[n.order[1]].hp},by:side};return {ok:true,state:n}}
/* 공개 정보만 (AI 입력·나중의 온라인 상대에게 보내는 내용). 상대가 고르는 중인 값·확정 전 값은 들어 있지 않다 */
function publicView(st,side){const foe=st.order.find(x=>x!==side);const me=st.sides[side],fo=st.sides[foe];
 return {match:st.id,round:st.round,ex:st.ex,rounds:st.cfg.rounds,role:roleOf(st,side),first:st.order[0]===side,lastChance:st.lastChance,
  dmg:Object.assign({},st.cfg.dmg),
  me:{hp:me.hp,maxHp:me.maxHp,atk:me.atk.slice(),def:me.def.slice()},foe:{hp:fo.hp,maxHp:fo.maxHp,atk:fo.atk.slice(),def:fo.def.slice()},
  log:st.log.map(e=>({round:e.round,ex:e.ex,mine:e.att.side===side,atk:e.att.card,def:e.def.card,dmg:e.dmg}))}}
/* 피해 예측표 (화면 안내용, 판정과 같은 식) */
function preview(st,side){const v=publicView(st,side);const d=st.cfg.dmg;
 if(v.role==='att')return v.me.atk.map(c=>({card:c,base:d[c],vs:v.foe.def.map(p=>({pct:p,dmg:damage(d[c],p)}))}));
 if(v.role==='def')return v.foe.atk.map(c=>({card:c,base:d[c],vs:v.me.def.map(p=>({pct:p,dmg:damage(d[c],p)}))}));return []}
/* 결투 전용 난수 (씨앗 → 같은 수열). 공방마다 key 로 따로 뽑아 순서에 영향받지 않게 */
function splitmix(seed){let a=seed>>>0;return function(){a=(a+0x9E3779B9)>>>0;let z=a;z=Math.imul(z^(z>>>16),0x85EBCA6B);z=Math.imul(z^(z>>>13),0xC2B2AE35);z^=z>>>16;return (z>>>0)/4294967296}}
function hash(str){let h=2166136261>>>0;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h>>>0}
function rngFor(st,side,salt){return splitmix((st.seed^hash(`${st.id}|${st.round}|${st.ex}|${side}|${salt||''}`))>>>0)}
const API={VERSION,CATS,CAT_N,TRIAL_1,CONFIGS,cfgOf,damage,newMatch,roles,roleOf,legal,check,resolve,forfeit,publicView,preview,keyOf,splitmix,hash,rngFor};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else (root.BP2=root.BP2||{}).ARENA=API;
})(typeof window!=='undefined'?window:globalThis);
