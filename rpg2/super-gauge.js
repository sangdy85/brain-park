/* 두뇌 RPG · 초필살기 게이지 소모 (사용자 확정 2026-12-12, 순수 계산, 전투·화면·저장 미연결)
   확정:
   - 게이지 최대 100.
   - 초필살기 미니게임 성공이면 100, 실패면 50 을 쓴다. 실패에는 실패 뒤 결과인 약한 공격(weak)·불발(fail)이 모두 들어간다 (rules.js 9: 실패 → 약한 공격 25% / 불발 75%).
   - 게이지는 음수가 되지 않는다 (0 아래로 내려가면 0).
   - 판정 하나의 소모는 정확히 한 번: 판정 ID(전투 ID + 턴, recovery.js atkId 와 같은 모양)를 기록하고, 같은 ID 는 다시 빼지 않는다.
     상태 객체는 JSON 으로 저장·복원해도 같은 결과 (화면 이탈·새로고침·전투 복구 때 다시 반영해도 한 번).
   미확정 (결정 목록 SG1~SG4): 게이지 획득량, 발동에 필요한 게이지(시작 조건), 초필살기별 효과, 전투 사이 게이지 유지 여부.
   → gain 은 만들지 않았고, canStart 는 시작 조건이 정해지지 않아 pending 을 돌려준다. */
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
/* 시작 조건: 미확정 */
function canStart(s){return {ok:false,why:'pending',pending:['SG2:start_requirement']}}
const API={MAX,COST,RESULT,KEEP,create,check,consume,canStart};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).SUPER_GAUGE=API;
})(typeof window!=='undefined'?window:globalThis);
