/* 두뇌 RPG · 5차 시험: EP1 챕터 전투 편성 원본 → 시험 마스터 연결 구조 (BP2.LAB_PLAN)
   원본(brainpark_ep1_combat_plan_v1.xlsx)은 아직 없다. 받으면 표를 CSV 로 내보내 이 구조로 읽는다 (xlsx 해석 라이브러리를 새로 넣지 않음).
   CSV 열 (머리글 이름으로 찾음, 순서 무관): chapter(챕터) · battle(전투) · monster(몬스터: 원본 id 또는 이름) · count(마리, 없으면 1) · [region(지역)]
   검증: 챕터가 마스터에 있음 / CH21 같은 비전투 챕터에 전투 없음 / 몬스터가 마스터에서 하나로 정해짐 / 전투 수 = 결과표 전투 수 / 몬스터 레벨이 챕터 레벨 범위 근처 / 빠진 전투 번호.
   추정 편성은 만들지 않는다. 연결 결과는 status:'from-source' 로 표시하고, 원본이 없으면 챕터 monsters 는 null 그대로. */
(function(root){
'use strict';
const HEAD={chapter:/^(chapter|ch|챕터)$/i,battle:/^(battle|전투|전투 ?번호)$/i,monster:/^(monster|몬스터|monster_id|몬스터 ?id)$/i,count:/^(count|수|마리|마리 ?수)$/i,region:/^(region|지역)$/i};
/* CSV 한 줄 나누기 (큰따옴표 안 쉼표 유지) */
function cells(line){const out=[];let cur='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(q){if(c==='"'&&line[i+1]==='"'){cur+='"';i++}else if(c==='"')q=false;else cur+=c}else if(c==='"')q=true;else if(c===','){out.push(cur.trim());cur=''}else cur+=c}out.push(cur.trim());return out}
function parseCsv(text){const lines=String(text||'').replace(/^﻿/,'').split(/\r?\n/).filter(l=>l.trim());if(!lines.length)return {ok:false,errors:['빈 파일']};
 const h=cells(lines[0]);const col={};for(const [k,re] of Object.entries(HEAD)){const i=h.findIndex(x=>re.test(x));if(i>=0)col[k]=i}
 const miss=['chapter','battle','monster'].filter(k=>col[k]==null);if(miss.length)return {ok:false,errors:['필요한 열 없음: '+miss.join(', ')]};
 /* 5차 보완: 챕터·전투 번호·마리 수는 엄격한 양의 정수만 ('3.5'·'3마리'·'03'·' ' 거부, parseInt 의 앞부분 읽기 쓰지 않음) */
 const INT=v=>{const t=String(v==null?'':v).trim();return /^[1-9]\d*$/.test(t)?+t:NaN};
 const rows=[],errors=[];lines.slice(1).forEach((l,i)=>{const c=cells(l);const ch=INT(c[col.chapter]),b=INT(c[col.battle]),cnt=col.count!=null&&String(c[col.count]||'').trim()!==''?INT(c[col.count]):1;
  if(!(ch>0)||!(b>0)||!c[col.monster]||!(cnt>0)){errors.push(`${i+2}번째 줄 값 오류 (챕터·전투·마리 수는 양의 정수)`);return}rows.push({chapter:ch,battle:b,monster:c[col.monster],count:cnt,region:col.region!=null?c[col.region]||null:null})});
 return {ok:!errors.length,rows,errors}}
/* 몬스터 찾기: 원본 id(srcId) → 이름(+지역) 순. 이름이 여러 지역에 있으면 지역 없이는 정하지 않는다 */
function resolve(M,ref,region){const all=Object.values(M.monsters);let hit=all.filter(m=>m.srcId===ref||m.id===ref);if(hit.length===1)return {ok:true,m:hit[0]};
 hit=all.filter(m=>m.n===ref);if(region){const rg=M.regions.find(r=>r.id===region||r.name===region);if(rg)hit=hit.filter(m=>m.region===rg.id)}
 if(hit.length===1)return {ok:true,m:hit[0]};return {ok:false,why:hit.length?'ambiguous':'unknown',n:hit.length}}
function build(M,rows,o){o=o||{};const errors=[],warns=[];const by={};const seen=new Set();
 /* 구조: 25챕터 = 전투 챕터 + 비전투(CH22 왕들의 회의) — 마스터가 이 구조가 아니면 오류 (옛 24챕터 검사는 o.ep1Layout:24) */

 if(o.ep1){/* 2026-12-15: 25챕터 (CH21 동맹의 징표 신설 → 비전투 '왕들의 회의'는 CH22) */const N=o.ep1Layout||25,NB=o.ep1NonBattle||(N===24?21:22);const allCh=new Set(M.chapters.map(c=>c.ch).concat(M.nonBattle||[]));if(allCh.size!==N||![...Array(N)].every((_,i)=>allCh.has(i+1)))errors.push('마스터 챕터 구조가 1~'+N+' 가 아님');if(!(M.nonBattle||[]).includes(NB))errors.push('CH'+NB+' 비전투 표시 없음')}

 for(const r of rows){if(![r.chapter,r.battle,r.count].every(v=>Number.isInteger(v)&&v>0)){errors.push(`CH${r.chapter} 전투${r.battle}: 정수 아님`);continue}
  const key=r.chapter+'|'+r.battle+'|'+r.monster+'|'+(r.region||'');if(seen.has(key)){errors.push(`CH${r.chapter} 전투${r.battle}: '${r.monster}' 중복 편성 (같은 줄 두 번 — 마리 수 열로 합쳐야 함)`);continue}seen.add(key);const ch=M.chapters.find(c=>c.ch===r.chapter);const nb=(M.nonBattle||[]).includes(r.chapter);
  if(nb){errors.push(`CH${r.chapter}: 비전투 챕터에 전투 편성이 있음`);continue}if(!ch){errors.push(`CH${r.chapter}: 마스터에 없는 챕터`);continue}
  const x=resolve(M,r.monster,r.region);if(!x.ok){errors.push(`CH${r.chapter} 전투${r.battle}: 몬스터 '${r.monster}' ${x.why==='ambiguous'?'이름이 여러 지역에 있음 (지역 열 필요)':'마스터에 없음'}`);continue}
  const c=by[r.chapter]||(by[r.chapter]={});(c[r.battle]=c[r.battle]||[]).push({id:x.m.id,n:r.count});
  const lv=x.m.lv;if(Array.isArray(ch.lv)&&(lv<ch.lv[0]-5||lv>ch.lv[1]+5))warns.push(`CH${r.chapter} 전투${r.battle}: ${x.m.n} Lv${lv} 가 챕터 Lv${ch.lv.join('~')} 와 많이 다름`)}
 /* 7차: 전투당 마리 수 상한 (시험 후보 5 — 원본 v2 는 전투 69회에 처치 113회, 역산 후보 최대 3). 비정상적으로 큰 수는 화면·메모리 위험이라 거부 */
 for(const [chs,bs] of Object.entries(by))for(const [bn,list] of Object.entries(bs)){const n=list.reduce((a,x)=>a+x.n,0);if(n>MAX_PER_BATTLE)errors.push(`CH${chs} 전투${bn}: 마리 수 합 ${n} (전투당 최대 ${MAX_PER_BATTLE}, 시험 상한)`)}
 const plan={};for(const [chs,bs] of Object.entries(by)){const ch=M.chapters.find(c=>c.ch===+chs);const nums=Object.keys(bs).map(Number).sort((a,b)=>a-b);
  if(nums.length!==ch.battles)errors.push(`CH${chs}: 전투 ${nums.length}개 (결과표 ${ch.battles}개)`);nums.forEach((v,i)=>{if(v!==i+1)errors.push(`CH${chs}: 전투 번호 ${i+1} 빠짐`)});
  plan[chs]=nums.map(nn=>bs[nn])}
 const NB=new Set((M.nonBattle||[]).concat(M.chapters.filter(c=>c.nonBattle).map(c=>c.ch)));const noPlan=M.chapters.filter(c=>!NB.has(c.ch)&&!plan[c.ch]).map(c=>c.ch);   // 비전투 챕터는 편성 없음이 정상if(noPlan.length)warns.push('편성 없는 전투 챕터: '+noPlan.join(', '));
 const complete=!noPlan.length&&!errors.length;
 return {ok:!errors.length,errors,warns,plan,chapters:Object.keys(plan).length,complete,missing:noPlan}}
/* 검증을 통과한 편성만 마스터 사본에 연결 (원본 마스터는 바꾸지 않음) */
function attach(M,res){if(!res||!res.ok)return {ok:false,why:'invalid'};const C=JSON.parse(JSON.stringify(M));
 for(const c of C.chapters)if(res.plan[c.ch]){c.monsters=res.plan[c.ch];c.planStatus='from-source'}else c.planStatus=c.planStatus||'missing';
 /* 부분 편성은 전체 완료로 표시하지 않음 */C.planComplete=!!res.complete;C.planMissing=res.missing||[];return {ok:true,master:C,complete:!!res.complete}}
const MAX_PER_BATTLE=5;
const API={parseCsv,resolve,build,attach,MAX_PER_BATTLE};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else{root.BP2=root.BP2||{};root.BP2.LAB_PLAN=API}
})(typeof self!=='undefined'?self:this);
