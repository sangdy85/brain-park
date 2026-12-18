/* Brain Park RPG2 · 결투장 01 — AI 무한대전 진행·저장 (판정 엔진·AI 와 분리, 화면 없음)
   - 저장: 결투장 전용 시험 저장 영역 한 곳(기본 localStorage 'bp-arena-trial:v1:<계정>'). 일반 캐릭터 HP·MP·재화·장착 스킬·미니게임 이력은 읽거나 쓰지 않는다.
   - 오래된 탭 보호: 저장할 때마다 rev 를 올리고, 읽은 rev 와 저장된 rev 가 다르면 확정을 거부한다(stale).
   - 같은 공방 확정·경기 종료 정산을 여러 번 불러도 결과는 한 번만 반영된다.
   - 상대 입력 자리(chooser)는 바꿔 끼울 수 있다: 지금은 AI, 나중에 사람(온라인)으로 교체. */
(function(root){
'use strict';
const ARENA=root.BP2&&root.BP2.ARENA||(typeof require!=='undefined'?require('./arena-engine.js'):null);
const AI=root.BP2&&root.BP2.ARENA_AI||(typeof require!=='undefined'?require('./arena-ai.js'):null);
const SAVE_V=1;
const NAMES=['하늘','바다','솔','별','다온','라온','이든','아린','도윤','서아','하람','온유'];
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
/* 결투 캐릭터: 장착 공격 스킬을 등급별로 1개씩 복사. 빈 등급만 같은 직업 기본 스킬을 대여(borrowed). 원래 장착 상태는 바꾸지 않는다 */
function buildLoadout(cls,equipped,DATA){const out={};for(const cat of ARENA.CATS){const id=equipped&&equipped[cat];const s=id&&DATA.SKILL[id];
  if(s&&s.cls===cls&&s.cat===cat)out[cat]={id:s.id,n:s.n,borrowed:false};
  else{const d=DATA.SKILLS.find(x=>x.cls===cls&&x.cat===cat);out[cat]={id:d.id,n:d.n,borrowed:true}}}return out}
function memStore(){const m={};return {getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]}}}
/* o = {storage, key, DATA, player:{name,cls,equipped}, seed, first(개발 검사용 'p'|'o'), chooser(선택 공급자, 기본 AI)} */
function Run(o){const storage=o.storage||memStore();const key=o.key||'bp-arena-trial:v1:trial';const DATA=o.DATA;
 let save=null,rev=-1;
 const read=()=>{try{const t=storage.getItem(key);return t?JSON.parse(t):null}catch(e){return null}};
 function fresh(seed){return {v:SAVE_V,rev:0,run:{seed:seed>>>0,no:1,streak:0,best:0,matches:0,oppNo:0,history:[]},best:0,match:null,finalized:[],lastRun:null}}
 function load(){save=read();if(!save||save.v!==SAVE_V){save=fresh(o.seed!=null?o.seed:(Date.now()>>>0));save.rev=0;write(true)}rev=save.rev;return api}
 function write(force){const cur=read();if(!force&&cur&&cur.rev!==rev){const err=new Error('stale');err.code='stale';throw err}
  save.rev=(cur&&cur.rev||0)+1;rev=save.rev;storage.setItem(key,JSON.stringify(save))}
 /* 다른 탭이 저장했는지 */
 const isStale=()=>{const cur=read();return !!cur&&cur.rev!==rev};
 function reload(){save=read()||save;rev=save.rev;return api}
 /* 상대 만들기: n 번째 상대 유형(첫 상대 무작위형), 직업은 씨앗으로, 직전 상대와 다르게 */
 function makeOpp(n){const r=ARENA.splitmix((save.run.seed^ARENA.hash('opp|'+save.run.no+'|'+n))>>>0);const type=AI.typeFor(n);
  /* 직업: 내 직업·직전 상대와 다르게 (같은 그림끼리 마주 서면 헷갈림). 개발 검사는 o.oppCls 로 지정 */
  const prev=save.match&&save.match.opp&&save.match.opp.cls;const classes=DATA.CLASS_ORDER.filter(c=>c!==o.player.cls);let cls=classes[Math.floor(r()*classes.length)];if(cls===prev&&classes.length>1)cls=classes[(classes.indexOf(cls)+1)%classes.length];if(o.oppCls)cls=o.oppCls;
  const name=NAMES[Math.floor(r()*NAMES.length)];return {type,cls,name,n}}
 /* 새 경기 (HP·카드 모두 복구). rematch 면 같은 상대와 다시 */
 function startMatch(opt){opt=opt||{};const run=save.run;if(save.match&&save.match.state.status==='play'&&!opt.force)return save.match;
  let opp=opt.rematch&&save.match?save.match.opp:makeOpp(run.oppNo);
  const p=o.player;const id=`R${run.no}-M${run.matches+1}`;const seed=(run.seed^ARENA.hash(id))>>>0;
  const first=o.first==='p'?'p':o.first==='o'?'o':undefined;
  const state=ARENA.newMatch({id,seed,config:o.config,first,sides:{
   p:{name:p.name,cls:p.cls,loadout:buildLoadout(p.cls,p.equipped,DATA),human:true},
   o:{name:opp.name,cls:opp.cls,loadout:buildLoadout(opp.cls,null,DATA),ai:opp.type}}});
  /* AI 상대도 같은 조건: 장착 정보가 없으면 기본 스킬 대여. AI 는 장착 데이터가 없으므로 직업 기본 4종을 '자기 스킬'로 표시 */
  Object.values(state.sides.o.loadout).forEach(x=>x.borrowed=false);
  run.matches++;save.match={state,opp,ai:null,rematch:!!opt.rematch,streakAtStart:run.streak};write();openExchange();return save.match}
 /* 공방 열기: AI 가 공개 정보로 먼저 한 수를 정해 비공개로 저장. 이미 정했으면 그대로 (재접속해도 바뀌지 않음) */
 function openExchange(){const M=save.match;if(!M||M.state.status!=='play')return null;const st=M.state;const k=ARENA.keyOf(st);
  if(M.ai&&M.ai.key===k)return M.ai;
  const chooser=o.chooser||((view,rng,opp)=>AI.choose(opp.type,view,rng));
  const view=ARENA.publicView(st,'o');view.streak=save.run.streak;
  const card=chooser(view,ARENA.rngFor(st,'o','ai'),M.opp);M.ai={key:k,role:view.role,card};write();return M.ai}
 /* 사람의 확정. token = 화면이 본 {match, round, ex}. 중복·오래된 요청은 다시 적용하지 않는다 */
 function commit(card,token){if(isStale()){const e={ok:false,why:'stale-tab'};return e}
  const M=save.match;if(!M)return {ok:false,why:'no-match'};const st=M.state;
  if(!token&&st.status!=='play')return {ok:false,why:'match-over'};
  token=token||{match:st.id,round:st.round,ex:st.ex};
  const prev=st.log.find(e=>e.key===`${token.match}:${token.round}:${token.ex}`);
  if(prev)return {ok:true,dup:true,event:prev,state:st};
  if(token.match!==st.id||token.round!==st.round||token.ex!==st.ex)return {ok:false,why:'stale-exchange'};
  if(st.status!=='play')return {ok:false,why:'match-over'};
  const ai=openExchange();const role=ARENA.roleOf(st,'p');
  const mine={match:st.id,round:st.round,ex:st.ex,side:'p',role,card},theirs={match:st.id,round:st.round,ex:st.ex,side:'o',role:ai.role,card:ai.card};
  const r=role==='att'?ARENA.resolve(st,mine,theirs):ARENA.resolve(st,theirs,mine);if(!r.ok)return r;
  M.state=r.state;M.ai=null;try{write()}catch(e){reload();return {ok:false,why:'stale-tab'}}
  if(M.state.status==='play')openExchange();return {ok:true,event:r.event,state:M.state}}
 /* 경기 종료 정산 (한 번만): 승리 → 연승+1·최고 기록, 무승부 → 연승 유지, 패배 → 이번 기록 보관, 새 도전은 0승부터 */
 function finalize(){const M=save.match;if(!M||M.state.status!=='done')return null;const st=M.state;
  if(save.finalized.includes(st.id))return M.final;
  const run=save.run,r=st.result;const out=r.winner==='p'?'win':r.winner==='o'?'lose':'draw';
  const rec={id:st.id,opp:{name:M.opp.name,cls:M.opp.cls,type:M.opp.type},out,reason:r.reason,round:r.round,hp:{p:st.sides.p.hp,o:st.sides.o.hp},first:st.order[0]};
  run.history.push(rec);
  if(out==='win'){run.streak++;run.oppNo++;run.best=Math.max(run.best,run.streak);save.best=Math.max(save.best||0,run.best)}
  M.final={out,streakBefore:M.streakAtStart,streak:run.streak,best:Math.max(save.best||0,run.best),rec};
  if(out==='lose'){save.lastRun={no:run.no,streak:run.streak,best:run.best,history:run.history.slice()};M.final.ended=true}
  save.finalized.push(st.id);if(save.finalized.length>200)save.finalized=save.finalized.slice(-200);write();return M.final}
 /* 패배 뒤 새 도전 (0승부터) */
 function newRun(){const old=save.run;save.run={seed:(old.seed^ARENA.hash('run'+(old.no+1)))>>>0,no:old.no+1,streak:0,best:0,matches:0,oppNo:0,history:[]};save.match=null;write();return save.run}
 /* 결과 화면에서 다음 행동을 고름(다음 상대·재대결·새 도전·왕국으로). 고르기 전에 다시 들어오면 같은 결과를 다시 보여 준다 */
 function ack(){const M=save.match;if(!M||M.state.status!=='done'||M.acked)return;M.acked=true;write()}
 function forfeit(){const M=save.match;if(!M||M.state.status!=='play')return null;const r=ARENA.forfeit(M.state,'p');M.state=r.state;M.ai=null;write();return finalize()}
 const api={load,reload,isStale,startMatch,openExchange,commit,finalize,newRun,forfeit,ack,
  get save(){return save},get match(){return save&&save.match},get run(){return save&&save.run},key,
  /* 화면용: AI 의 비공개 수는 공개 전에는 돌려주지 않는다 */
  view(){const M=save.match;if(!M)return null;return {state:M.state,opp:M.opp,final:M.final||null}}};
 return api}
const API={Run,buildLoadout,memStore,NAMES,SAVE_V};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else (root.BP2=root.BP2||{}).ARENA_RUN=API;
})(typeof window!=='undefined'?window:globalThis);
