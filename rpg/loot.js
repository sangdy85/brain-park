/* Phase 19 드롭 표 (100마리 모두). 확률은 도감·박물관에 그대로 보여 준다. 유료 뽑기·현금 없음.
   - 처치할 때마다 그 지역 일반 재료는 확정, 희귀 재료·강화석·제작 결정은 추가(확률) 드롭.
   - 확률 드롭 재료도 모두 대장간에서 정해진 재료로 만들 수 있다(운이 없어도 막히지 않음).
   - 보스: 첫 처치 보상(한 번만)과 다시 잡을 때 보상을 따로 둔다. */
(function(){
const I=()=>window.BP_ITEMS;
const regIdx=st=>Math.max(0,Math.min(9,Math.floor((st-1)/10)));
function table(st,boss){
 const r=regIdx(st),RM=I().REGION_MATS[r],stone=I().STONE_OF_REGION(r);
 const guar=[[RM[0],boss?3:1]],bonus=[];
 RM.slice(1).forEach(k=>bonus.push([k,boss?1:(RM.length>2?.2:.25),boss?2:1]));
 bonus.push([stone,boss?1:.3,boss?2:1]);
 bonus.push(['cryst',boss?(r>=2?1:.5):(r>=3?.05:.02),1]);
 return {guar,bonus};
}
function firstBoss(st){const r=regIdx(st),RM=I().REGION_MATS[r];const o={[RM[0]]:5,[RM[RM.length-1]]:3,[I().STONE_OF_REGION(r)]:4,cryst:2};return o}
function roll(st,boss,rng){rng=rng||Math.random;const t=table(st,boss),o={};
 t.guar.forEach(([k,n])=>o[k]=(o[k]||0)+n);t.bonus.forEach(([k,p,n])=>{if(p>=1||rng()<p)o[k]=(o[k]||0)+n});return o}
/* 지급: 보스 첫 처치 보상은 R.bossLoot에 기록해서 한 번만 */
function grant(R,st,boss,rng){
 const E=window.BP_ECON,got=roll(st,boss,rng);
 if(boss&&!R.bossLoot[st]){R.bossLoot[st]=1;E.addTo(got,firstBoss(st))}
 E.give(R,got);return got;
}
const pct=p=>p>=1?'확정':Math.round(p*100)+'%';
function text(st,boss){const t=table(st,boss),M=I().MATS;return t.guar.map(([k,n])=>`${M[k].ic} ${M[k].n} ×${n} 확정`).concat(t.bonus.map(([k,p,n])=>`${M[k].ic} ${M[k].n} ×${n} ${pct(p)}`))}
window.BP_LOOT={regIdx,table,firstBoss,roll,grant,text,pct};
})();
