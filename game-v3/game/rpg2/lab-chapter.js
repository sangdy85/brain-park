/* 두뇌 RPG · 6차 시험: EP1 챕터 플레이 (BP2.LAB_CHAPTER) — 순수 함수, 저장(d.labCh)만 다룬다
   흐름: 챕터 시작 → 편성 순서대로 전투 → (전투 사이 비전투 상태: 물약 등) → 마지막 전투 승리 = 챕터 완료 → 완료 보상(챕터당 한 번) → 다음 챕터 해금.
   - 편성: lab-plan 으로 검증·연결된 마스터(chapters[].monsters = [[{id,n}], ...])만 쓴다. 편성 없는 챕터는 시작하지 않는다 (추정 편성 만들지 않음).
     planStatus 가 'from-source' 가 아니면(합성 시험 자료 등) 상태에 그대로 표시한다 — 실제 EP1 확정 콘텐츠로 표시하지 않음.
   - 편성 해시: 시작할 때 고정. 진행 중에 편성이 바뀌면 이어 하지 않고(plan-changed) 다시 시작해야 한다.
   - 비전투 챕터(25챕터 개정 뒤 CH22 왕들의 회의): 전투 없이 완료 처리.
   - 실패: 그 시도는 끝. 재도전은 첫 전투부터 (시험 후보 — 원본에 재도전 규칙 없음, 결정 목록).
   - 해금: 챕터 번호 순서. 완료한 챕터는 다시 할 수 있지만 보상은 한 번.
   - 보상 내용은 원본에 없다 → 호출자가 주는 시험 값(기본: 기록만, 골드 0). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const LM=isNode?require('./lab-master.js'):root.BP2.LAB_MASTER;
function planOf(M){if(!M||!Array.isArray(M.chapters))return null;/* 7차 수정: 마스터가 비전투 챕터를 chapters 에도 넣으면(원본 노트 'CH21 전투 없음') 한 번만 — 전투 챕터로 두 번 들어가 CH21 이 '편성 없음'으로 막히던 결함 */
 const nb=[...new Set((M.nonBattle||[]).concat(M.chapters.filter(c=>c.nonBattle).map(c=>c.ch)))].sort((a,b)=>a-b);
 const chs=M.chapters.filter(c=>!c.nonBattle&&!nb.includes(c.ch)).map(c=>({ch:c.ch,lv:c.lv,nonBattle:false,battles:Array.isArray(c.monsters)?c.monsters.map(b=>b.flatMap(x=>Array(x.n|0||1).fill(x.id))):null,status:c.planStatus||(c.monsters?'unknown':'missing')}))
  .concat(nb.map(ch=>({ch,lv:null,nonBattle:true,battles:[],status:'story'}))).sort((a,b)=>a.ch-b.ch);
 const hash=LM.hashOf({master:M.id||null,chs:chs.map(c=>[c.ch,c.nonBattle,c.battles])});return {hash,ver:M.planVer||M.src||M.id||null,complete:!!M.planComplete,chapters:chs}}
const newState=()=>({v:1,cur:null,done:{},rewards:{},boss:{},fails:{},log:[]});
const order=P=>P.chapters.map(c=>c.ch);
/* 2026-12-15: S.skip = 옛 24챕터 저장에서 이미 뒤 챕터를 끝낸 사람의 신설 챕터(CH21). 다음 목표를 막지 않고, 언제든 열려 있음 (완료로 위조하지 않음) */
const skipped=(S,ch)=>Array.isArray(S.skip)&&S.skip.includes(ch);
function nextOf(S,P){return order(P).find(ch=>!S.done[ch]&&!skipped(S,ch))||null}
function status(S,P){const nx=nextOf(S,P);return P.chapters.map(c=>({ch:c.ch,lv:c.lv,nonBattle:c.nonBattle,battles:c.battles?c.battles.length:null,plan:c.status,
 state:S.done[c.ch]?'done':(c.ch===nx||skipped(S,c.ch))?(c.battles||c.nonBattle?'open':'no-plan'):'locked',bypass:skipped(S,c.ch)&&!S.done[c.ch],current:!!(S.cur&&S.cur.ch===c.ch),fails:S.fails[c.ch]|0,boss:S.boss[c.ch]||[]}))}
// 시작 가능: 다음 챕터이거나 완료한 챕터(다시 하기)
function canStart(S,P,ch){const c=P.chapters.find(x=>x.ch===ch);if(!c)return {ok:false,why:'chapter'};const nx=nextOf(S,P);if(!S.done[ch]&&ch!==nx&&!skipped(S,ch))return {ok:false,why:'locked',next:nx};
 if(!c.nonBattle&&!c.battles)return {ok:false,why:'no-plan'};if(S.cur&&S.cur.ch!==ch&&!S.cur.over)return {ok:false,why:'other-chapter',cur:S.cur.ch};return {ok:true,c}}
function huntOf(P,ch,id){const c=P.chapters.find(x=>x.ch===ch);return {version:2,mode:'chapter',id,ch,planHash:P.hash,encounters:c.battles.map((ids,i)=>({stage:'b'+(i+1),ids:ids.slice()})),at:0,done:false,pending:[],lab:true}}
function start(S,P,ch,o){o=o||{};const k=canStart(S,P,ch);if(!k.ok)return k;
 if(S.cur&&S.cur.ch===ch&&!S.cur.over){if(S.cur.planHash!==P.hash)return {ok:false,why:'plan-changed'};return {ok:true,resumed:true,cur:S.cur}}
 S.starts=S.starts||{};const attempt=Math.max((S.starts[ch]|0),(S.fails[ch]|0)+(S.done[ch]?S.done[ch].clears:0))+1;S.starts[ch]=attempt;/* 7차: 시도 = 시작 횟수 (왕국 복귀 중단도 1번) */S.cur={ch,attempt,planHash:P.hash,planVer:P.ver,at:o.at||0,won:0,over:false,replay:!!S.done[ch]};
 S.log.push({ch,attempt,ev:'start',at:o.at||0});if(o.resumeAt>0){S.cur.won=o.resumeAt;S.cur.resumeAt=o.resumeAt;S.log.push({ch,attempt,ev:'resume',battle:o.resumeAt+1,at:o.at||0})}if(S.log.length>200)S.log.splice(0,S.log.length-200);return {ok:true,cur:S.cur,nonBattle:k.c.nonBattle}}
// 전투 끝 (판정 기록에서 한 번): win → 다음 전투 / 마지막이면 완료, lose → 시도 끝
function onBattle(S,P,res){const cur=S.cur;if(!cur||cur.over)return {ok:false,why:'no-run'};if(res.planHash!==cur.planHash)return {ok:false,why:'plan-changed'};
 const key=res.bid;cur.seen=cur.seen||[];if(cur.seen.includes(key))return {ok:true,dup:true};cur.seen.push(key);
 if(res.won){cur.won++;for(const m of res.bosses||[]){const b=S.boss[cur.ch]||(S.boss[cur.ch]=[]);if(!b.includes(m))b.push(m)}if(res.last)return complete(S,P,cur.ch,res);return {ok:true,next:cur.won}}
 cur.over=true;S.fails[cur.ch]=(S.fails[cur.ch]|0)+1;S.log.push({ch:cur.ch,attempt:cur.attempt,ev:'fail',battle:cur.won+1,at:res.at||0});return {ok:true,failed:true}}
// 완료 + 보상 (챕터당 한 번). reward = 시험 값 {gold?} — 원본에 보상 없음
function complete(S,P,ch,o){o=o||{};const cur=S.cur;if(!cur||cur.ch!==ch)return {ok:false,why:'no-run'};cur.over=true;
 const d0=S.done[ch];S.done[ch]={at:d0?d0.at:(o.at||0),clears:(d0?d0.clears:0)+1,planHash:cur.planHash};S.log.push({ch,attempt:cur.attempt,ev:'clear',at:o.at||0});
 let reward=null;if(!S.rewards[ch]){reward=Object.assign({test:true},o.reward||{});S.rewards[ch]=reward}return {ok:true,cleared:true,reward,first:!!reward,next:nextOf(S,P)}}
const API={planOf,newState,nextOf,status,canStart,huntOf,start,onBattle,complete};
if(isNode)module.exports=API;else{root.BP2=root.BP2||{};root.BP2.LAB_CHAPTER=API}
})(typeof window!=='undefined'?window:globalThis);
