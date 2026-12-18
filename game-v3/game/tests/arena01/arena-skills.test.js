// 결투장 01: 4직업 × 4등급 = 16개 스킬을 '내가 공격'(무대 그대로)·'상대가 공격'(무대 뒤집음) 양쪽으로 실제 화면에서 재생
// 실행: NODE_PATH=D:/AI/BrainPark/tools/pw/node_modules node tests/arena-skills.test.js
'use strict';
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),APP=path.join(ROOT,'app');const PORT=8797,BASE=`http://127.0.0.1:${PORT}/proto/index.html`;
const server=spawn(process.execPath,[path.join(APP,'tools/static-server.js'),String(PORT)],{cwd:APP,stdio:'ignore'});
const CL=['sword','mage','archer','tao'];let pass=0,fail=0;const fails=[],rows=[];const check=(ok,m)=>{if(ok)pass++;else{fail++;fails.push(m);console.log('  ✗ '+m)}};
/* 사람 = 선공. 공격 순서 보조→주→강화→필살기, 방어는 상대 공격이 다 보이게 30%부터. 상대도 같은 순서 (C06 대칭 → 54:54 무승부) */
const ME=['sub',30,'main',50,'power',80,'ult',100],AIS=[30,'sub',50,'main',80,'power',100,'ult'];
(async()=>{await new Promise(r=>setTimeout(r,500));const br=await chromium.launch();
 for(let i=0;i<4;i++){const me=CL[i],op=CL[(i+1)%4];const ctx=await br.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto(`${BASE}?s=arenaMatch&cls=${me}&first=p&fast=1&arenaTest=1&acct=sk${me}&oppcls=${op}&aiscript=${AIS.join(',')}`);
  await p.click('.a-intro [data-v="go"]');
  await p.evaluate(()=>{window.__cpRuns=[];const orig=CP.run;CP.run=async(k,ctx,fn,meta)=>{const T=await orig(k,ctx,fn,meta);__cpRuns.push({k,skill:meta&&meta.skill,err:T.error||null,ms:T.ms,skipped:!!T.skipped,mirrored:document.querySelector('.a-mirror').classList.contains('on'),phases:T.log.map(x=>x.phase)});return T}});
  for(const c of ME){await p.waitForFunction(()=>window.__arenaUI&&!__arenaUI.busy&&document.querySelector('.a-card:not(.used)')||document.querySelector('.a-result'),null,{timeout:30000});
   if(await p.$('.a-result'))break;await p.click(`.a-card[data-card="${c}"]`);await p.click('.a-go')}
  await p.waitForSelector('.a-result',{timeout:30000});
  const runs=await p.evaluate(()=>__cpRuns);const st=await p.evaluate(()=>__arena.run.match.state.result);
  check(runs.length===8,`${me}vs${op}: 연출 8회 (${runs.length})`);
  for(const r of runs){check(!r.err,`${me}vs${op} ${r.skill} 연출 오류 ${r.err&&r.err.slice(0,120)}`);check(r.phases.includes('impact')||r.phases.includes('release'),`${me}vs${op} ${r.skill} 타격 단계`);rows.push(Object.assign({by:r.mirrored?op+'(상대)':me+'(나)'},r,{phases:undefined}))}
  const mySkills=runs.filter(r=>!r.mirrored).map(r=>r.skill),opSkills=runs.filter(r=>r.mirrored).map(r=>r.skill);
  check(mySkills.length===4&&mySkills.every(s=>s.startsWith(me)),`${me} 내 스킬 4종 무대 그대로`);check(opSkills.length===4&&opSkills.every(s=>s.startsWith(op)),`${op} 상대 스킬 4종 무대 뒤집어 재생`);
  check(st.reason==='HP_TIE',`${me}vs${op} 대칭 진행 54:54 무승부`);
  await p.screenshot({path:path.join(ROOT,`reports/ui/skills-${me}-vs-${op}.png`)});
  check(!errs.length,`${me}vs${op} 페이지 오류 ${errs.slice(0,2)}`);await ctx.close()}
 await br.close();server.kill();
 fs.writeFileSync(path.join(ROOT,'reports/skills-test.json'),JSON.stringify({pass,fail,fails,rows},null,1));console.table(rows.map(r=>({by:r.by,skill:r.skill,ms:r.ms,err:!!r.err})));
 console.log(`결투장 스킬 연출 검사: 통과 ${pass}, 실패 ${fail}`);process.exitCode=fail?1:0})();
