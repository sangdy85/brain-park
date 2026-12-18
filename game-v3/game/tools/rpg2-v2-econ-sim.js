#!/usr/bin/env node
/* 통합 개선 v2.0 · 왕국 경제 모의 실험 (PHASE 13.5) — 왕국 엔진(rpg2/kd2.js)을 실제로 돌려 접속 패턴별 공급량과 10가지 검증 항목을 잰다.
   node tools/rpg2-v2-econ-sim.js [출력폴더]  → econ-sim.md, econ-sim.json (기본: 화면 출력만)
   합성 시나리오(실제 플레이 기록 아님): 건물 레벨을 직접 정한 '중반(왕궁 5)'·'후반(왕궁 10)' 왕국, 14일. */
'use strict';
process.env.TZ=process.env.TZ||'Asia/Seoul';
const fs=require('fs'),path=require('path');
const K=require('../rpg2/kd2-data.js'),KD=require('../rpg2/kd2.js'),E=require('../rpg2/ep1-v2.js');
const M=60000,H=3600000,DAY=24*H;const T0=new Date(2026,11,14,0,0,0).getTime();
const OUT=process.argv[2]||null;

function kingdom(lv,plv){const k=KD.create(T0,12345);for(const B of K.BUILDINGS){if(B.id==='barracks'){k.b.barracks=Array.from({length:Math.min(lv,K.BARRACKS_MAX(lv))},()=>({lv,busy:null}));continue}k.b[B.id]=[{lv,busy:null}]}
 k.res.wood=0;k.res.stone=0;k.res.ore=0;k.res.food=0;return {k,d:{gold:0,bag:[],eq:{},cls:'sword'},ctx:{plv,cls:'sword'}}}
let uidN=0;const gen=s=>({uid:'sim'+(++uidN),slot:s.slot,grade:s.grade,lv:s.lv});
/* 접속 패턴: 하루 안 접속 시각(시) 목록, 또는 매시간 */
const PATTERNS=[['하루 1회 (20시)',[20]],['하루 2회 (8·20시)',[8,20]],['하루 3회 (8·14·20시)',[8,14,20]],['매시간 (8~21시)',Array.from({length:14},(_,i)=>8+i)],
 ['24시간 미접속 뒤 1회',null,1],['72시간 미접속 뒤 1회',null,3],['7일 미접속 뒤 1회',null,7]];
function visits(p,days){if(p[1])return Array.from({length:days},(_,d)=>p[1].map(h=>T0+d*DAY+h*H)).flat();return [T0+p[2]*DAY]}
function run(lv,plv,pat,days,o){o=o||{};const {k,d,ctx}=kingdom(lv,plv);let rid=0;const R={eq:{smith:0,armory:0},maxReady:{smith:0,armory:0},gold:0,res:{wood:0,stone:0,ore:0,rare:0,food:0},overCap:0,dayMax:{},spent:0,stall:0};
 KD.tick(k,T0,ctx);const vs=visits(pat,days);
 for(const t of vs){KD.tick(k,t,ctx);
  for(const r of K.RES){const tot=KD.totalOf(k,r);if(tot>KD.capOf(k,r))R.overCap++}
  for(const id of ['smith','armory']){const e=k.eq[id];R.maxReady[id]=Math.max(R.maxReady[id],e.ready?1:0)}
  const g0=d.gold;const before={};for(const r of K.RES)before[r]=k.res[r]|0;
  KD.collectAll(k,d,t,'c'+(++rid),ctx);R.gold+=d.gold-g0;for(const r of K.RES)R.res[r]+=(k.res[r]|0)-before[r];
  for(const id of ['smith','armory']){if(o.bagFull)continue;const c=KD.claimEq(k,d,id,t,'e'+(++rid),{bagFree:999,ctx,gen});if(c.ok&&c.item){R.eq[id]++;const dk=KD.dayKey(c.item&&t);R.dayMax[id+dk]=(R.dayMax[id+dk]||0)+1}}
  if(o.spend){for(const r of ['wood','stone','ore','food']){const v=k.res[r]|0;k.res[r]=0;R.spent+=v}}}
 const dayCaps={smith:K.AUTO.smith.cap[lv-1],armory:K.AUTO.armory.cap[lv-1]};
 R.dayOver=Object.entries(R.dayMax).filter(([key,n])=>n>dayCaps[key.startsWith('smith')?'smith':'armory']).length;
 R.perDay={smith:+(R.eq.smith/days).toFixed(2),armory:+(R.eq.armory/days).toFixed(2),gold:Math.round(R.gold/days)};
 const prodDays=pat[1]?days:pat[2];R.perDayRes={};for(const r of K.RES)R.perDayRes[r]=Math.round(R.res[r]/prodDays);R.cap=Object.fromEntries(K.RES.map(r=>[r,KD.capOf(k,r)]));
 R.stats={eqMade:k.stat.eqMade};return R}

const rows=[];const checks=[];const chk=(ok,txt,val)=>checks.push({ok:!!ok,txt,val});
for(const [lv,plv] of [[5,20],[10,40]]){for(const p of PATTERNS){const days=p[1]?14:p[2];const r=run(lv,plv,p,days,{spend:true});rows.push({kingdom:'왕궁·건물 Lv'+lv+' (캐릭터 Lv'+plv+')',pattern:p[0],days,...r})}}
/* 검증 1·2: 미수령 1개, 일일 상한 */
chk(rows.every(r=>r.maxReady.smith<=1&&r.maxReady.armory<=1),'1. 미수령 무기·방어구는 건물마다 1개 이하','최대 '+rows.reduce((a,r)=>Math.max(a,r.maxReady.smith,r.maxReady.armory),0)+'개');
chk(rows.every(r=>r.dayOver===0),'2. 자동 생산 일일 상한을 넘지 않음',rows.reduce((a,r)=>a+r.dayOver,0)+'건 초과');
/* 검증 3·4: 창고 + 시설 미수령 합계가 한도 이하 (소비 없음 패턴으로 가득 채움) */
{const p=['매시간',Array.from({length:24},(_,i)=>i)];const r=run(5,20,p,7,{spend:false});chk(r.overCap===0,'3·4. 창고 + 생산 시설 미수령 합계가 창고 한도 이하 (7일 매시간, 소비 없음)','초과 '+r.overCap+'번');
 const {k,d,ctx}=kingdom(5,20);k.b.warehouse=[{lv:1,busy:null}];KD.tick(k,T0,ctx);KD.tick(k,T0+DAY,ctx);KD.collectAll(k,d,T0+DAY,'x1',ctx);const full=KD.totalOf(k,'wood');KD.collectAll(k,d,T0+2*DAY,'x2',ctx);const still=KD.totalOf(k,'wood');
 k.res.wood-=100;KD.tick(k,T0+2*DAY+H,ctx);const one=KD.totalOf(k,'wood');KD.tick(k,T0+2*DAY+3*H,ctx);const again=KD.totalOf(k,'wood');chk(full===KD.capOf(k,'wood')&&still===full&&one===full-100+45&&again===full,'자원 소비 뒤에만 생산 재개 (받기만으로는 재개 안 됨, 창고 Lv1 목재 150)',`가득 ${full} → 하루 더 받아도 ${still} → 100 소비, 1시간 뒤 ${one}, 3시간 뒤 ${again} (한도에서 멈춤)`)}
/* 검증 5: 생산 중단 시간 이월 없음 — 12시간 한도 */
{const {k,d,ctx}=kingdom(5,20);KD.tick(k,T0,ctx);KD.tick(k,T0+7*DAY,ctx);const p=KD.totalOf(k,'stone');const cap12=K.PROD[4][K.PROD_COL.stone]*12;chk(p<=cap12,'5. 7일 미접속에도 시설 보관은 12시간분까지 (석재)',`${p} ≤ ${cap12}`)}
/* 검증 6: 제작 → 분해 반복 시 재료·골드 감소 */
{const loops=[];for(const g of ['common','rare','epic','legendary'])for(const kind of ['weapon','armor']){const c=KD.craftCost(kind,g,20);const y=(KD.dismantleYield({crafted:{x:c}},{slot:kind==='weapon'?'weapon':'top',grade:g,lv:20,uid:'x'},()=>0.999).y)||{};
  loops.push({g,kind,cost:c,yieldMax:y,netGold:-c.gold,netOre:(y.ore||0)-c.ore,netRare:(y.rare||0)-c.rare,netHero:(y.hero||0)-c.hero})}
 chk(loops.every(x=>x.netGold<0&&x.netOre<0&&x.netRare<=0&&x.netHero<=0&&(x.cost.rare===0||x.netRare<0||x.netHero<0)),'6. 제작 → 분해 반복은 골드·광물이 줄어듦 (최대 회수 기준)',loops.map(x=>`${x.g}/${x.kind}: 광물 ${x.netOre}, 골드 ${x.netGold}`).join(' · '));
 rows.loops=loops}
/* 검증 7: 자동 생산 장비 공급 — 하루 1회 접속 (중반) */
{const r=rows.find(x=>/Lv5/.test(x.kingdom)&&/하루 1회/.test(x.pattern));chk(r.perDay.smith<=1&&r.perDay.armory<=1,'7. 하루 1회 접속: 무기 1·방어구 1 안팎 (사냥이 주 획득 수단)',`무기 ${r.perDay.smith}/일, 방어구 ${r.perDay.armory}/일`)}
/* 검증 8: 광산 전 자원 교착 없음 — 시작 자원 + CH 보상으로 왕궁 Lv2 와 대장간 Lv1~2 */
{const start=K.START;let ore=start.ore,wood=start.wood,stone=start.stone;for(let ch=1;ch<10;ch++){const rw=E.chapterReward(ch);if(rw&&rw.res){ore+=rw.res.ore|0;wood+=rw.res.wood|0;stone+=rw.res.stone|0}}
 const need={ore:K.costOf('smith',1).ore+K.costOf('smith',2).ore+K.costOf('armory',1).ore,wood:K.costOf('palace',2).wood+K.costOf('farm',1).wood,stone:K.costOf('palace',2).stone+K.costOf('farm',1).stone};
 chk(ore>=need.ore&&wood>=need.wood&&stone>=need.stone,'8. 광산(CH10) 전: 시작 자원 + CH01~09 보상으로 왕궁 Lv2·농장·대장간 Lv2·방어구 Lv1 가능',`광물 ${ore} (필요 ${need.ore}), 목재 ${wood} (필요 ${need.wood}), 석재 ${stone} (필요 ${need.stone})`)}
/* 검증 10: 수리 — 골드 부족해도 무료 수리 경로 */
{const {k,d,ctx}=kingdom(5,20);d.gold=0;const br=KD.damage(k,T0,'raid:sim',ctx);const key=Object.keys(k.brk)[0];const r1=KD.repair(k,d,key,T0,'rp1',{ctx});const r2=KD.repair(k,d,key,T0,'rp2',{free:true,ctx});KD.tick(k,T0+31*M,ctx);
 chk(!r1.ok&&r2.ok&&!KD.isBroken(k,key.split('#')[0],+(key.split('#')[1]||0)),'10. 골드 0 이어도 무료 수리(30분)로 복구 — 영구 정지 없음',`파손 ${(br.broken||[]).length}개, 골드 수리 ${r1.why||'ok'}, 무료 수리 후 복구`)}
/* 9 번(번외 보상 반복)은 tests/rpg2-v2-flow.test.js 에서 검사 */
checks.push({ok:null,txt:'9. 번외 장비 보상 반복 획득 불가 → tests/rpg2-v2-flow.test.js (Q02·Q04 최초 1회)',val:'별도 검사'});

const md=['# RPG2 v2.0 왕국 경제 모의 실험 (합성 시나리오)','',`실행: ${new Date().toISOString()} · 엔진 ${KD.VERSION||K.VERSION} · 14일 (미접속 패턴은 해당 기간)`,'',
 '## 접속 패턴별 하루 공급량','','| 왕국 | 접속 | 무기/일 | 방어구/일 | 시장 골드/일 | 목재/일 | 석재/일 | 광물/일 | 희귀 광물/일 | 식량/일 |','|---|---|---:|---:|---:|---:|---:|---:|---:|---:|',
 ...rows.map(r=>`| ${r.kingdom} | ${r.pattern} | ${r.perDay.smith} | ${r.perDay.armory} | ${r.perDay.gold} | ${r.perDayRes.wood} | ${r.perDayRes.stone} | ${r.perDayRes.ore} | ${r.perDayRes.rare} | ${r.perDayRes.food} |`),'',
 '미접속 패턴의 /일 값은 미접속 기간 전체를 나눈 값이에요 (12시간 보관 한도 때문에 길게 쉴수록 하루 평균이 줄어요). 장비는 미접속 중에도 1개까지만 만들어져요.','',
 '## 검증 항목 (PHASE 13.5)','',...checks.map(c=>`- ${c.ok===null?'➖':c.ok?'✅ PASS':'❌ FAIL'} ${c.txt} — ${c.val}`),'',
 '## 제작 → 분해 순환 (Lv20, 분해 최대 회수 기준)','','| 등급 | 종류 | 제작 골드 | 제작 광물 | 분해 최대 광물 | 광물 순변화 | 희귀 순변화 | 영웅 재료 순변화 |','|---|---|---:|---:|---:|---:|---:|---:|',
 ...rows.loops.map(x=>`| ${x.g} | ${x.kind} | ${x.cost.gold} | ${x.cost.ore} | ${x.yieldMax.ore||0} | ${x.netOre} | ${x.netRare} | ${x.netHero} |`)];
const fails=checks.filter(c=>c.ok===false).length;
console.log(md.join('\n'));if(OUT){fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'econ-sim.md'),md.join('\n')+'\n');fs.writeFileSync(path.join(OUT,'econ-sim.json'),JSON.stringify({rows,checks},null,1))}
process.exitCode=fails?1:0;
