#!/usr/bin/env node
/* Phase 28.7-3B · 장비 생성 시험 시뮬레이션 (미확정 정책 비교용, 제품 정책 아님)
   node tools/equip-sim.js [표본 수=4000]  →  JSON (docs/rpg2-phase28-7-3b-equip-gen.md 표의 근거)
   - 원본 마스터(mv:1)와 시험 정책(TEST_POLICY + 대안)만 쓴다. 결과 수치는 제품에 적용하지 않는다. */
'use strict';
const EG=require('../rpg2/equip-gen.js'),EQM=require('../rpg2/equip-data.js');
const N=+process.argv[2]||4000,T=EG.TEST_POLICY,M=EQM.get(1);
const pol=o=>Object.assign({},T,o);
const out={samples:N};

// U2: 0.5 계수 칸(고급 보조·영웅 추가)에서 반올림 방식별 결과
{const modes=EG.ROUNDS,rows=[];
 for(const m of modes){let half=0,zero=0,n=0,diff=0;
  for(let i=0;i<N;i++){const slot=M.slotOrder[i%8];if(slot==='ring')continue;const lv=11+(i%40);
   const it=EG.generate({mv:1,slot,lv,grade:'epic',playerCls:'mage',seed:'u2:'+i},pol({round:m})).item;
   for(const o of it.opts)if(o.coef===0.5){n++;if(o.v%1!==0)half++;if(o.v===0)zero++;diff+=o.v-o.roll*0.5}}
  rows.push({mode:m,n,fractional:half/n,zero:zero/n,meanShift:diff/n})}
 out.U2=rows}

// U6: 반지 배분 대안 — 한 칸 능력치 수 후보
{const alts={'one-stat':{counts:[1],weights:[1]},'split-1-3-even':{counts:[1,2,3],weights:[1,1,1]},'split-1-2':{counts:[1,2],weights:[1,1]}},res={};
 for(const [name,rs] of Object.entries(alts)){const lv={};for(const L of [1,25,50]){const acc={};let n=0;
   for(let i=0;i<N;i++){const it=EG.generate({mv:1,slot:'ring',lv:L,grade:L>=21?'mythic':'common',seed:`u6:${name}:${L}:${i}`},pol({ringSplit:rs})).item;n++;
    for(const o of it.opts)acc[o.stat]=(acc[o.stat]||0)+o.v}
   lv[L]=Object.fromEntries(Object.entries(acc).map(([k,v])=>[k,+(v/n).toFixed(2)]))}
  res[name]=lv}
 out.U6=res}

// 등급별 기대 합 (6부위 + 목걸이 both, 반지 제외, 시험 정책 keep) — 밸런스 영향
{const res={};for(const L of [1,2,5,10,20,30,50]){res[L]={};for(const g of EG.gradesFor(1,L,T)){const acc={};
   for(let i=0;i<Math.max(200,N/10);i++)for(const slot of M.slotOrder){if(slot==='ring')continue;
    const it=EG.generate({mv:1,slot,lv:L,grade:g,playerCls:'sword',seed:`tot:${L}:${g}:${slot}:${i}`},T).item;for(const o of it.opts)acc[o.stat]=(acc[o.stat]||0)+o.v}
   const n=Math.max(200,N/10);res[L][g]=Object.fromEntries(Object.entries(acc).map(([k,v])=>[k,+(v/n).toFixed(1)]))}}
 out.expectedTotals=res}

// U12: 숲 몬스터(rv2 공격력) 대비 평균 방어력의 피해 — 차감식(지금)·차감+최소1·비율식(v12) 비교
{const mons={slime:[2,2],goblin:[2,3],skeleton:[3,3],golem:[4,4],orc:[5,7],goblinKing:[5,6]};const res={};
 for(const [L,g] of [[1,'common'],[2,'common'],[5,'common']]){const def=out.expectedTotals[L]&&out.expectedTotals[L][g]?out.expectedTotals[L][g].def||0:0;res['Lv'+L+' '+g]={def};
  for(const [m,[a,b]] of Object.entries(mons)){const avg=(a+b)/2;res['Lv'+L+' '+g][m]={sub:+Math.max(0,avg-def).toFixed(2),subMin1:+Math.max(1,avg-def).toFixed(2),ratio:+(avg*100/(100+def)).toFixed(2)}}}
 out.U12=res}

// U9: 등급 가중치는 원본에 없음 → 균등 가중치일 때 레벨별 등급 비율만 (시험)
{const res={};for(const L of [1,6,11,16,21,50]){const c={};for(let i=0;i<N;i++){const g=EG.generate({mv:1,slot:'top',lv:L,playerCls:'mage',seed:`u9:${L}:${i}`},T).item.grade;c[g]=(c[g]||0)+1}
  res[L]=Object.fromEntries(Object.entries(c).map(([k,v])=>[k,+(v/N).toFixed(3)]))}
 out.U9_uniformWeights=res}
console.log(JSON.stringify(out,null,1));
