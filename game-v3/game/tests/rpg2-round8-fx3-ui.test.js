// 8차: 전직 경로에서 자동 연결된 특수 스킬(fx3)을 플레이 전투 화면에서 실제로 쓰기 — 버튼 표시·설명(원본 문구)·켜짐/다시 쓰기 대기·실제 적용(공격력 +%) 일치,
//   전직 뒤 새 스킬 장착과 실제 발동, 전직 전 스킬도 계속 발동. 화면 조작은 시험 데이터 묶음(#rcfile) → 직업·스킬 탭(전직·장착) → 모험(챕터) → 전투.
// 자료는 합성(tests/fixtures/ep1-synthetic.json, 합성 편성 CSV, tests/_synth-v12.js). 시험 설정(기록): 전직 레벨을 위해 경험치를 저장에 직접 넣음 (강제 레벨, 성장 시험 아님).
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const RC=require('../tools/rpg2-rc-bundle');
const fs=require('fs'),os=require('os'),path=require('path');const {synthV12,V3}=require('./_synth-v12');
const PORT=+process.env.PORT||8897,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
const view=p=>p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);if(!v)return null;const B=v.B;return {end:v.rec.end,phase:B.phase,dmg:B.player.dmgPct,mods:B.fx3mods||null,on:Object.keys((B.fx3life||{}).on||{}),cd:(B.fx3life||{}).cd||{},
 acts:v.rec.acts.map(a=>({kind:a.kind,skill:a.skill||a.id||null})),use:v.rec.fx3use||[],groups:(v.rec.fx3&&v.rec.fx3.groups||[]).map(g=>({id:g.id,kind:g.kind,name:g.name}))}});
async function turn(p,io,sel){await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});await p.waitForSelector(sel,{timeout:20000});await p.click(sel);
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');
 const gid=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});await (gid==='mg2:oddone'?PLAY.LG.solveOdd(p,io):PLAY.LG.solveStroop(p,io,false)).catch(()=>{});
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
 for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p)}
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'r8fx3-'));const f=n=>path.join(tmp,n);
 fs.writeFileSync(f('plan.csv'),CSV);fs.writeFileSync(f('v12.json'),JSON.stringify(synthV12()));fs.writeFileSync(f('rv3.json'),JSON.stringify(V3));
 const bundle=RC.make({master:path.join(__dirname,'fixtures/ep1-synthetic.json'),plan:f('plan.csv'),v12:f('v12.json'),rv3:f('rv3.json'),'plan-kind':'합성'});fs.writeFileSync(f('b.json'),JSON.stringify(bundle));
 const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));const io=PLAY.LG.input(p,null);
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#rcfile',f('b.json'));await p.waitForSelector('#usem');
 await p.click('[data-c="sword"]');await p.waitForSelector('#tabs button[data-t]');
 check(await p.evaluate(()=>!!(window.__lab.L.jobs&&window.__lab.L.jobs.policy)),'묶음으로 스킬 원본·회복 정책(시험)이 함께 연결');
 // 전직 전: 기본 스킬로 한 전투 (특수 버튼 없음)
 await p.click('#tabs button[data-t="adv"]');await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');await p.click('#adv [data-ch="1"]');await idle(p);
 check(!(await p.$('#battle [data-fx3]')),'전직 전에는 특수 스킬 버튼 없음');
 for(let k=0;k<20;k++){const v=await view(p);if(!v||v.end)break;await turn(p,io,'[data-use]:not([disabled])')}
 const v0=await view(p);const oldSkills=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).skills.slice());
 check(!!v0.end,'전직 전 전투 끝 ('+v0.end+')');
 // 전직 (화면): 직업·스킬 탭 → 시험 퀘스트 → 전직 버튼
 await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-exp',d=>{d.exp=Math.max(d.exp|0,99999);return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);await idle(p);
 await p.click('#tabs button[data-t="job"]');await p.waitForSelector('#skill [data-q6]');await p.click('#skill [data-q6]');await p.waitForSelector('#skill [data-a6]:not([disabled])');await p.click('#skill [data-a6]:not([disabled])');await idle(p);
 const j=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {path:d.job&&d.job.path,owned:(d.owned||[]).filter(x=>/^v12:/.test(x)),skills:d.skills.slice()}});
 check(j.path&&j.path.length===1&&j.owned.length>0,'화면에서 1차 전직, 새 스킬 습득 '+j.owned.length+'개');
 const newId=j.owned.find(x=>!j.skills.includes(x));if(newId){await p.click(`#skill [data-eqs="${newId}"]`);await idle(p)}
 const eq=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).skills.slice());check(newId&&eq.includes(newId),'새 스킬 화면에서 장착 ('+newId+')');
 const keptOld=eq.filter(x=>oldSkills.includes(x));check(keptOld.length>0,'전직 전 스킬도 같은 장착 칸에 남음 ('+keptOld.length+'개)');
 // 전직 뒤 전투: 특수 버튼
 await p.click('#tabs button[data-t="adv"]');await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');await p.click('#adv [data-ch="1"]');await idle(p);
 const v1=await view(p);const sp=v1.groups.filter(g=>g.kind==='special');
 check(sp.length===1,'전직 경로 특수가 전투에 자동 연결 ('+sp.map(g=>g.name).join()+')');
 const btn=await p.$eval('#battle [data-fx3]',b=>({id:b.dataset.fx3,dis:b.disabled,title:b.title,text:b.textContent})).catch(()=>null);
 check(btn&&!btn.dis,'플레이 전투 화면에 특수 스킬 버튼 (누를 수 있음)');
 check(btn&&btn.title==='공격력 +20%'&&btn.text.includes('공격력 +20%'),'버튼 설명 = 원본 효과 문구 ('+(btn&&btn.title)+')');
 const shot=n=>process.env.SHOT_DIR?p.screenshot({path:require('path').join(process.env.SHOT_DIR,n)}):null;await shot('r8-fx3-before.png');const dmg0=v1.dmg;await p.click('#battle [data-fx3]');await idle(p);await shot('r8-fx3-on.png');const v2=await view(p);
 check(v2.on.includes(btn.id)&&v2.dmg===dmg0+20,'누르면 켜지고 실제 공격력 보정 +20 적용 (설명과 같음) '+dmg0+'→'+v2.dmg);
 const b2=await p.$eval('#battle [data-fx3]',b=>({dis:b.disabled,text:b.textContent}));check(b2.dis&&b2.text.includes('켜짐'),'켜진 동안 버튼 잠김·켜짐 표시');check(!b2.text.includes('일부만')&&!b2.text.includes('미지원'),'모두 읽힌 효과는 일부만·미지원 표시 없음 ('+b2.text+')');
 check(await p.evaluate(()=>!document.getElementById('battle').textContent.includes('v12:')),'화면에 내부 번호(v12:) 없음');
 // 새 스킬 실제 발동 (특수 켜진 상태로)
 const nAct=v2.acts.length;const newSel=`[data-use="${newId}"]:not([disabled])`;const can=await p.$(newSel);
 if(can){await turn(p,io,newSel);const v3=await view(p);const a=v3.acts[nAct];check(a&&a.skill===newId,'새 스킬로 실제 공격 판정 기록 '+JSON.stringify(a))}
 else check(false,'새 스킬 버튼을 누를 수 없음');
 for(let k=0;k<25;k++){const v=await view(p);if(!v||v.end)break;const s=await p.$(newSel)?newSel:'[data-use]:not([disabled])';await turn(p,io,s)}
 const v4=await view(p);check(!!v4.end,'전직 뒤 전투 끝까지 실제 입력 ('+v4.end+')');
 const life=await p.evaluate(()=>{const rec=window.__lab.LAB.read(window.__lab.L).labBattle;const FL=window.BP2.LAB_FXLINK;const out=[];for(let i=0;i<=rec.acts.length;i++){const S=FL.lifeAt(rec,i);out.push(Object.keys(S.on).length)}return out});
 check(life.some(x=>x>0),'특수 지속 기록 (판정별 켜짐 수) '+life.join(''));
 check(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'모바일 가로 넘침 없음');
 check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
}finally{await br.close();srv.kill&&srv.kill();await new Promise(r=>{if(!srv||srv.exitCode!==null||srv.signalCode)return r();srv.once('exit',r);setTimeout(r,5000)});/* Windows: 꺼진 서버가 폴더를 놓은 뒤 지움 */fs.rmSync(tmp,{recursive:true,force:true})}
done('8차 전투 화면 특수 스킬')})();
