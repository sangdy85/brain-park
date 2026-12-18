/* 두뇌 RPG · 초필살기 게이지 소모 (사용자 확정 2026-12-12, 순수 계산, 전투·화면·저장 미연결)
   확정:
   - 게이지 최대 100.
   - 초필살기 미니게임 성공이면 100, 실패면 50 을 쓴다. 실패에는 실패 뒤 결과인 약한 공격(weak)·불발(fail)이 모두 들어간다 (rules.js 9: 실패 → 약한 공격 25% / 불발 75%).
   - 게이지는 음수가 되지 않는다 (0 아래로 내려가면 0).
   - 판정 하나의 소모는 정확히 한 번: 판정 ID(전투 ID + 턴, recovery.js atkId 와 같은 모양)를 기록하고, 같은 ID 는 다시 빼지 않는다.
     상태 객체는 JSON 으로 저장·복원해도 같은 결과 (화면 이탈·새로고침·전투 복구 때 다시 반영해도 한 번).
   3차(19:22) 확정: 시작 조건 100, 전투 사이 유지, 왕국 초기화. 미확정: 운영 획득량(시험 정책 GAIN_TEST 만), 초필살기별 효과. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const MAX=100,COST=Object.freeze({success:100,fail:50}),KEEP=60;
const RESULT=Object.freeze({success:'success',weak:'fail',fail:'fail'});   // 판정 결과 → 소모 구분
const isObj=x=>x!=null&&typeof x==='object'&&!Array.isArray(x);
const ID_RE=/^[A-Za-z0-9:_.-]{1,96}$/;
/* 상태: {v:1, g: 0~100 정수, done: [최근 반영한 판정 ID]} */
function create(g){return {v:1,g:norm(g==null?0:g),done:[]}}
function norm(g){return Number.isFinite(g)?Math.max(0,Math.min(MAX,Math.floor(g))):0}
/* 저장에서 읽은 값 점검: 모양이 틀리면 null (지어내지 않음, 호출 쪽이 손상으로 처리) */
function check(s){if(!isObj(s)||s.v!==1||!Number.isInteger(s.g)||s.g<0||s.g>MAX||!Array.isArray(s.done)||s.done.some(x=>typeof x!=='string'||!ID_RE.test(x)))return null;return s}
/* 소모: 새 상태를 돌려준다 (입력은 바꾸지 않음). 같은 판정 ID 면 그대로 (dup) */
function consume(s,judgeId,result){if(!check(s))return {ok:false,why:'state'};
 if(typeof judgeId!=='string'||!ID_RE.test(judgeId))return {ok:false,why:'id'};
 const kind=RESULT[result];if(!kind)return {ok:false,why:'result'};
 if(s.done.includes(judgeId))return {ok:true,dup:true,state:s,used:0};
 const before=s.g,g=Math.max(0,before-COST[kind]);const done=s.done.concat(judgeId);if(done.length>KEEP)done.splice(0,done.length-KEEP);
 return {ok:true,dup:false,state:{v:1,g,done},used:before-g,kind}}
/* 시작 조건: 3차 확정 — 게이지 100 에서 사용 */
function canStart(s){if(!check(s)&&!check2(s))return {ok:false,why:'state'};return s.g>=MAX?{ok:true}:{ok:false,why:'gauge'}}

/* ===== 3차 확장 (사용자 확정 2026-12-12 19:22): 사용 조건·전투 사이 유지·왕국 초기화 + 시험 획득 정책 + 오래된 판정 차단 =====
   확정: 게이지 100 에서 사용, MP 소모 없음, 기존 필살기 난이도 미니게임(ult 분류), 성공 100·실패 50(약한 공격 포함), 사냥 중 전투 사이 유지, 왕국 복귀 시 0.
   시험 정책 GAIN_TEST (운영 아님): 공격 미니게임 성공 +10, 크리 +5(공격 턴당 1번), 방어 성공 +8, 완전 회피 +12(방어 성공과 중복 없음), 실패 0, 초필살기 자체 0.
   판정 중복 방지 (v2 상태):
   - done: 최근 KEEP(60)개 판정 ID.
   - battles: 최근 BATTLE_KEEP 개 전투의 {bid, n(마지막 반영 판정 번호), t(전투 ID 시각, 기록용), seq(저장 안 전투 순번)}. 같은 전투는 n+1 만 받는다 (n 이하 중복, 건너뜀 거부).
   - 목록에 없는 전투는 전투 ID 시각이 목록 가장 오래된 전투보다 이르면 '오래된 판정'으로 거부 (60개 창 밖의 재실행 차단).
   상태는 JSON 저장·복원해도 같은 결과. 입력 상태는 바꾸지 않는다. */
const GAIN_TEST=Object.freeze({id:'sg-test-1',testOnly:true,atkSuccess:10,crit:5,defGreat:8,evade:12,fail:0,super:0});
const BATTLE_KEEP=20;
const BID_RE=/^bt([0-9a-z]{8})[0-9a-z]*$/;   // recovery.newId: bt + Date.now() 36진수 8자리 + 난수
const bidTime=bid=>{const m=BID_RE.exec(bid);return m?parseInt(m[1],36):null};
function create2(){return {v:2,g:0,done:[],battles:[]}}
function check2(s){if(!isObj(s)||s.v!==2||!Number.isInteger(s.g)||s.g<0||s.g>MAX||!Array.isArray(s.done)||!Array.isArray(s.battles))return null;
 if(s.done.some(x=>typeof x!=='string'||!ID_RE.test(x)))return null;
 if(s.battles.some(b=>!isObj(b)||typeof b.bid!=='string'||!Number.isInteger(b.n)||b.n<0||!Number.isInteger(b.t)))return null;return s}
const canUse2=s=>!!check2(s)&&s.g>=MAX;
/* ev: {bid, n(이 전투 안 판정 번호, 1부터 늘어남), kind:'atk'|'def'|'super', result('success'|'weak'|'fail' — atk·super), crit(bool, atk), tier(방어 단계, def)} */
function gainOf(ev,G){if(ev.kind==='atk'){if(ev.result!=='success')return G.fail;return G.atkSuccess+(ev.crit?G.crit:0)}
 if(ev.kind==='def'){if(ev.tier==='evade')return G.evade;if(ev.tier==='great')return G.defGreat;return G.fail}
 return G.super}
function event(s,ev,G){G=G||GAIN_TEST;if(!check2(s))return {ok:false,why:'state'};
 if(!isObj(ev)||typeof ev.bid!=='string'||bidTime(ev.bid)==null||!Number.isInteger(ev.n)||ev.n<1||!['atk','def','super'].includes(ev.kind))return {ok:false,why:'event'};
 // 4차: 전투 순서는 저장 안의 전투 순번(seq)으로 판단한다. 전투 ID 시각은 기록용 — 기기 시계가 뒤로 가도 새 전투 획득이 막히지 않는다
 if(!Number.isInteger(ev.seq)||ev.seq<1)return {ok:false,why:'seq-missing'};
 const id=ev.bid+':'+ev.n;if(!ID_RE.test(id))return {ok:false,why:'id'};
 const t=bidTime(ev.bid),bi=s.battles.findIndex(b=>b.bid===ev.bid);
 if(s.done.includes(id))return {ok:true,dup:true,state:s,delta:0};
 if(bi>=0&&s.battles[bi].n>=ev.n)return {ok:true,dup:true,why:'seq',state:s,delta:0};
 const seqs=s.battles.map(b=>Number.isInteger(b.seq)?b.seq:0);
 if(bi<0&&seqs.length&&ev.seq<=Math.max(...seqs))return {ok:true,dup:true,why:'old',state:s,delta:0};   // 기록에 없는 전투인데 순번이 이미 지난 것 → 창 밖 오래된 전투
 if(bi>=0&&s.battles[bi].seq!=null&&s.battles[bi].seq!==ev.seq)return {ok:false,why:'seq-mismatch'};
 // 4차: 판정 누락 금지 — 같은 전투는 바로 다음 번호만, 새 전투는 1번부터
 if((bi>=0&&ev.n!==s.battles[bi].n+1)||(bi<0&&ev.n!==1))return {ok:false,why:'gap'};
 let g=s.g,delta=0,used=0;
 if(ev.kind==='super'){const kind=RESULT[ev.result];if(!kind)return {ok:false,why:'result'};if(s.g<MAX)return {ok:false,why:'gauge'};used=Math.min(g,COST[kind]);g-=used;delta=-used}
 else{const add=gainOf(ev,G);const ng=Math.min(MAX,g+add);delta=ng-g;g=ng}
 const done=s.done.concat(id);if(done.length>KEEP)done.splice(0,done.length-KEEP);
 const battles=s.battles.filter(b=>b.bid!==ev.bid).concat({bid:ev.bid,n:ev.n,t,seq:ev.seq});battles.sort((a,b)=>(a.seq||0)-(b.seq||0));if(battles.length>BATTLE_KEEP)battles.splice(0,battles.length-BATTLE_KEEP);
 return {ok:true,dup:false,state:{v:2,g,done,battles},delta,used}}
/* 왕국 복귀: 게이지 0 (판정 기록은 유지 → 복귀 뒤 옛 판정 재실행도 막힘) */
function kingdom(s){if(!check2(s))return {ok:false,why:'state'};return {ok:true,state:{v:2,g:0,done:s.done.slice(),battles:s.battles.map(b=>Object.assign({},b))}}}
/* 시험 비교용: v1 식(60개 ID 창만)으로 같은 사건열을 적용 — 창 밖 재실행이 막히지 않음을 보이는 데만 쓴다 */
function eventWindowOnly(s,ev,G){G=G||GAIN_TEST;const id=ev.bid+':'+ev.n;if(s.done.includes(id))return {state:s,dup:true};const add=ev.kind==='super'?-Math.min(s.g,COST[RESULT[ev.result]]):gainOf(ev,G);
 const done=s.done.concat(id);if(done.length>KEEP)done.splice(0,done.length-KEEP);return {state:{v:2,g:Math.max(0,Math.min(MAX,s.g+add)),done,battles:[]},dup:false}}
const API={MAX,COST,RESULT,KEEP,create,check,consume,canStart,GAIN_TEST,BATTLE_KEEP,bidTime,create2,check2,canUse2,gainOf,event,kingdom,eventWindowOnly};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).SUPER_GAUGE=API;
})(typeof window!=='undefined'?window:globalThis);
