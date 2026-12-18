/* D-38 Advanced Combat Timeline Engine
   스킬마다 독립 타임라인: 사건(event)마다 시각(ms)·트랙·이름을 갖고, 연출 시계(CP.clock) 기준으로 실행된다.
   트랙: pose(준비 자세·복귀) · charge(에너지 집결) · cutin · move(이동) · weapon(무기 움직임) · proj(투사체) · fx(이펙트) · hit(충돌·피격·히트스톱·피해 표시)
         · sound · camera · linger(잔류 효과)
   약속:
   - 피해·대상·횟수는 엔진 결과(res.hits)만 쓴다. hit 사건은 이미 정해진 타격을 "언제 보여 줄지"만 정한다.
   - 피해 표시는 CP.Ledger 를 거쳐 타격마다 정확히 한 번. 건너뛰기·오류·화면 이탈 시 CP.run 이 남은 타격을 한 번씩 반영.
   - 스튜디오는 같은 타임라인을 읽어 트랙·타격 시점을 그리고, 같은 렌더러로 재생한다(미리보기 전용 경로 없음). */
(function(g){
'use strict';
const CP=g.CP,ACX=g.ACX;
ACX.SKILLS={};ACX.MON={};
ACX.TRACKS=['pose','charge','cutin','move','weapon','proj','fx','hit','sound','camera','linger'];
ACX.def=(id,o)=>{ACX.SKILLS[id]=o};
function Timeline(T){const tl={T,ev:[],marks:[],end:0,
  at(ms,track,label,fn,o){tl.ev.push(Object.assign({at:Math.max(0,ms),track,label,fn},o||{}));tl.end=Math.max(tl.end,ms+((o&&o.dur)||0));return tl},
  /* 타격 사건: hits = res.hits 의 부분 배열 (빈 배열이면 표시만 없음) */
  hit(ms,hits,o,label){o=o||{};tl.marks.push({at:ms,n:hits.length,strength:o.strength||'normal',label:label||'타격'});return tl.at(ms,'hit',label||'타격',()=>ACX.strike(T,hits,o))},
  sfx(ms,id,label,o){return tl.at(ms,'sound',label||id,()=>T.sfx(id,o))},
  tail(ms){tl.end=Math.max(tl.end,ms);return tl}};
 return tl}
ACX.Timeline=Timeline;
/* 타임라인 실행 */
ACX.runTimeline=async(T,tl)=>{const t0=CP.clock.t;const ev=tl.ev.slice().sort((a,b)=>a.at-b.at);T.tl=tl;T.tlLog=[];const pend=[];
 for(const e of ev){const now=CP.clock.t-t0;if(e.at>now)await CP.wait(e.at-now);T.tlLog.push({at:Math.round(CP.clock.t-t0),plan:e.at,track:e.track,label:e.label});
  if(e.track==='hit'||e.phase)T.phase&&T.phase(e.phase||'impact');
  try{const r=e.fn&&e.fn();if(r&&r.then)pend.push(r.catch(err=>{console.error('[ACX tl]',e.label,err);T.tlErr=(T.tlErr||0)+1}))}catch(err){console.error('[ACX tl]',e.label,err);T.tlErr=(T.tlErr||0)+1}}
 const now=CP.clock.t-t0;if(tl.end>now)await CP.wait(tl.end-now);await Promise.all(pend)};
/* 스킬 실행 진입점: CP.run 안에서 부른다 */
ACX.playSkill=async(T,id)=>{const d=ACX.SKILLS[id];ACX.seed((T.res&&T.res.hits||[]).reduce((s,h)=>s*31+(h.dmg||0)+(h.uid||'').length,id.length*7919));
 const tl=Timeline(T);d.build(T,tl,ACX.K);await ACX.runTimeline(T,tl)};
/* 정적 미리보기용 (스튜디오): 가짜 결과로 타임라인만 만들어 트랙을 그림 — 실행하지 않음 */
ACX.describe=(id,T)=>{const d=ACX.SKILLS[id];if(!d)return null;const tl=Timeline(T);try{d.build(T,tl,ACX.K)}catch(e){}return {ev:tl.ev.map(e=>({at:e.at,track:e.track,label:e.label})),marks:tl.marks,end:tl.end}};
})(window);
