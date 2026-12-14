// 통합 개선 v2.0 화면 검사 (lab/rpg2-lab.html 플레이 화면, Chromium). 기본은 합성 자료(tests/fixtures/ep1-synthetic.json).
//   원본으로: EP1_JSON=원본경로 V2_SHOT_DIR=폴더 node tests/rpg2-v2-ui.test.js  (원본·화면 캡처는 저장소에 넣지 않음)
// 왕국 v2 화면(건물 16종·자원·짓기) → 이야기·시험 탭 → 리더의 길 시험(T01) 창: 답 고르기·바꾸기·이동·제출·결과 풀이 → 보상 1회
// → 새로고침 뒤 시험 이어 보기 → 가방 잠금/분해 칸 → 모바일 세로 390px·가로 844px 화면 넘침 없음 → 화면 오류 0
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const path=require('path'),fs=require('fs');
const PORT=+process.env.PORT||8897,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs&v2`;const SHOT=process.env.V2_SHOT_DIR||null;
const SRC=process.env.EP1_JSON&&fs.existsSync(process.env.EP1_JSON)?process.env.EP1_JSON:path.join(__dirname,'fixtures/ep1-synthetic.json');
const shot=(p,n)=>SHOT?p.screenshot({path:path.join(SHOT,n)}):null;
const idle=p=>p.waitForFunction(()=>!window.__lab.busy,null,{timeout:30000});
const rd=(p,f,a)=>p.evaluate(f,a);
async function open(ctx,errs){const p=await ctx.newPage();p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);return p}
const tab=async(p,t)=>{await p.click(`#tabs [data-t="${t}"]`);await idle(p)};
const overflow=p=>p.evaluate(()=>{const w=document.documentElement.clientWidth;return [...document.querySelectorAll('main>section.on *, #v2exam.on *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>w+2}).map(e=>e.tagName+'.'+e.className).slice(0,5)});

(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{
 const ctx=await br.newContext({viewport:{width:1280,height:860},serviceWorkers:'block',deviceScaleFactor:SHOT?2:1});const p=await open(ctx,errs);
 await p.setInputFiles('#mfile',SRC);await p.waitForSelector('#usem');
 await p.selectOption('#age','8');await p.click('[data-c="mage"]');await idle(p);
 const tabs=await p.$$eval('#tabs [data-t]',b=>b.map(x=>x.dataset.t));check(tabs.includes('quest'),'이야기 탭 '+tabs.join(','));
 await tab(p,'kingdom');
 let k=await rd(p,()=>({n:document.querySelectorAll('#kingdom .v2b').length,t:document.querySelector('#kingdom').textContent}));
 check(k.n>=16&&/왕궁/.test(k.t)&&/대장간/.test(k.t)&&/펫 육성소/.test(k.t)&&!/연금술/.test(k.t)&&!/여관/.test(k.t),'왕국 v2: 건물 칸 '+k.n+'개, 연금술·여관 없음');
 check(/목재/.test(k.t)&&/석재/.test(k.t)&&/식량/.test(k.t)&&/가방/.test(k.t),'자원·가방 칸 표시');
 await shot(p,'v2-kingdom-pc.png');
 // 농장 짓기 (왕궁 Lv1 → 농장 Lv1)
 check(/골드가 부족해요/.test(k.t),'골드 0: 대장간 짓기 막힘 이유 표시');await rd(p,()=>window.__lab.L.SAVE.tx('t',d=>{d.gold=500;return {ok:true}}));await tab(p,'adv');await tab(p,'kingdom');
 const farmBtn=await p.$('#kingdom [data-bld="farm"]');check(!!farmBtn,'농장 짓기 버튼');if(farmBtn){await farmBtn.click();await idle(p)}
 let s=await rd(p,()=>{const d=window.__lab.LAB.read(window.__lab.L);const f=d.kd2.b.farm;return {busy:!!(f&&f[0]&&f[0].busy),wood:d.kd2.res.wood}});check(s.busy,'농장 짓는 중으로 저장 (목재 '+s.wood+')');
 check(await p.$('#kingdom .v2t')!=null,'남은 시간 표시');
 // 같은 화면에서 1초 뒤 시간이 줄어도 버튼이 그대로 (화면 통째로 다시 그리지 않음)
 const before=await p.$eval('#kingdom',e=>e.dataset.v2sig);await p.waitForTimeout(1300);const after=await p.$eval('#kingdom',e=>e.dataset.v2sig);check(before===after,'1초 갱신은 남은 시간만 바꿈');
 // 이야기·시험: CH04 완료 상태로 만들고 리더의 길 시험
 await tab(p,'quest');check(/리더의 길/.test(await p.textContent('#quest'))&&/열리지 않았어요/.test(await p.textContent('#quest')),'번외 Q01 잠김 (CH04 전)');
 await rd(p,()=>window.__lab.L.SAVE.tx('t',d=>{d.labCh=d.labCh||{v:1,cur:null,done:{},rewards:{},boss:{},fails:{},log:[]};for(let i=1;i<=4;i++)d.labCh.done[i]={at:1};return {ok:true}}));
 await tab(p,'kingdom');await tab(p,'quest');
 const ex=await p.$('#quest [data-ex="T01"]');check(!!ex,'CH04 뒤 리더의 길 시험 버튼');await ex.click();await p.waitForSelector('#v2exam.on .v2q');
 const ans=await rd(p,()=>window.__lab.LAB.read(window.__lab.L).ep2.exam.qs.map(q=>({a:String(q.answer),c:q.input==='choice'})));
 const domAns=await p.evaluate(()=>document.querySelector('#v2exam').textContent);check(ans.every(x=>!/정답:/.test(domAns)),'시험 중에는 정답·풀이를 보여 주지 않음');
 check(ans.length===3,'초급 3문제');await shot(p,'v2-exam-pc.png');
 // 1번: 일부러 틀린 답 → 다시 바꾸기
 const pickAns=async(i,a,c)=>{await p.click(`#v2exam [data-go="${i}"]`);if(c)await p.click(`#v2exam [data-a="${a.replace(/"/g,'\\"')}"]`);else{await p.fill('#v2num',a);await p.click('#v2numok')}
  await p.waitForFunction(([i,a])=>{const e=window.__lab.LAB.read(window.__lab.L).ep2.exam;return e&&e.ans[i]===a&&document.querySelector(`#v2exam [data-go="${i}"].cur`)},[i,a],{timeout:5000}).catch(()=>{})};
 if(ans[0].c){const other=await p.$$eval('#v2exam [data-a]',(b,a)=>b.map(x=>x.dataset.a).find(x=>x!==a),ans[0].a);await pickAns(0,other,true)}else await pickAns(0,'99999',false);
 await pickAns(0,ans[0].a,ans[0].c);
 s=await rd(p,()=>window.__lab.LAB.read(window.__lab.L).ep2.exam.ans[0]);check(s===ans[0].a,'답 바꾸기 저장 '+JSON.stringify([s,ans]));
 await pickAns(1,ans[1].a,ans[1].c);
 // 새로고침 → 이어 보기 (2번까지 답 유지)
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await idle(p);await p.waitForSelector('#v2exam.on .v2q',{timeout:5000}).catch(()=>{});
 s=await rd(p,()=>({on:!!document.querySelector('#v2exam.on'),ans:window.__lab.LAB.read(window.__lab.L).ep2.exam.ans}));check(s.on&&s.ans[0]===ans[0].a&&s.ans[1]===ans[1].a,'새로고침 뒤 시험 창·답 이어 보기');
 await pickAns(2,ans[2].a,ans[2].c);await p.click('#v2sub');await p.waitForSelector('#v2exam.on #v2close');
 const res=await p.textContent('#v2exam');check(/합격/.test(res)&&/3\/3/.test(res)&&/풀이/.test(res),'제출 → 합격·정답·풀이 표시');
 s=await rd(p,()=>{const d=window.__lab.LAB.read(window.__lab.L);return {hat:d.bag.filter(x=>x.slot==='hat').length,got:!!d.ep2.items.Q01,passed:!!d.ep2.passed.T01}});check(s.got&&s.passed&&s.hat===1,'첫 합격 보상: 모자 1개');
 await p.click('#v2close');await idle(p);check(!(await p.$('#v2exam.on')),'결과 닫기');await tab(p,'quest');
 // 같은 시험 다시 합격해도 보상 없음
 await p.click('#quest [data-ex="T01"]');await p.waitForSelector('#v2exam.on .v2q');const a2=await rd(p,()=>window.__lab.LAB.read(window.__lab.L).ep2.exam.qs.map(q=>({a:String(q.answer),c:q.input==='choice'})));
 const set1=JSON.stringify(ans.map(x=>x.a)),set2=JSON.stringify(a2.map(x=>x.a));
 for(let i=0;i<a2.length;i++)await pickAns(i,a2[i].a,a2[i].c);await p.click('#v2sub');await p.waitForSelector('#v2exam.on #v2close');
 s=await rd(p,()=>window.__lab.LAB.read(window.__lab.L).bag.filter(x=>x.slot==='hat').length);check(s===1,'다시 합격 → 보상 다시 안 줌');
 const sets=await rd(p,()=>window.__lab.LAB.read(window.__lab.L).ep2.examLog.map(x=>x.set));check(sets.length===2&&sets[0]!==sets[1],'다시 볼 때 다른 세트 ('+sets.join(',')+')');await p.click('#v2close');await idle(p);
 // 그만두기 = 불합격, 기록만
 await p.click('#quest [data-ex="T01"]');await p.waitForSelector('#v2exam.on .v2q');await p.click('#v2quit');await p.click('#cyes');await p.waitForSelector('#v2exam.on #v2close');
 check(/그만두기/.test(await p.textContent('#v2exam')),'그만두기 → 불합격 표시');await p.click('#v2close');await idle(p);
 // 가방: 잠금·분해 칸
 await tab(p,'bag');check(/잠금/.test(await p.textContent('#v2bag')),'가방 잠금·분해 칸');
 const uid=await rd(p,()=>window.__lab.LAB.read(window.__lab.L).bag[0].uid);await p.click('#v2bag summary');await p.click(`#v2bag [data-lk="${uid}"]`);await idle(p);
 s=await rd(p,u=>(window.__lab.LAB.read(window.__lab.L).kd2.lock||[]).includes(u),uid);check(!!s,'장비 잠금 저장 '+await p.evaluate(()=>(document.querySelector('#log')||{}).textContent.slice(-200)));
 // 모바일 세로·가로
 for(const [w,h,n] of [[390,844,'portrait'],[844,390,'landscape']]){const c2=await br.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:SHOT?2:1});
  await c2.addInitScript(st=>{for(const [k,v] of st)localStorage.setItem(k,v)},await p.evaluate(()=>Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
  const q=await open(c2,errs);await tab(q,'kingdom');const ov=await overflow(q);check(ov.length===0,n+' 왕국 화면 가로 넘침 없음 '+JSON.stringify(ov));await shot(q,`v2-kingdom-${n}.png`);
  await tab(q,'quest');const ov2=await overflow(q);check(ov2.length===0,n+' 이야기·시험 화면 넘침 없음 '+JSON.stringify(ov2));await shot(q,`v2-quest-${n}.png`);
  await q.click('#quest [data-ex="T01"]');await q.waitForSelector('#v2exam.on .v2q');const ov3=await overflow(q);check(ov3.length===0,n+' 시험 창 넘침 없음 '+JSON.stringify(ov3));await shot(q,`v2-exam-${n}.png`);await c2.close()}
 check(errs.length===0,'화면 오류 없음 '+errs.slice(0,3).join(' | '));
}catch(e){console.log(e);check(false,'예외 '+e.message)}
finally{await br.close();srv.kill();done('rpg2-v2-ui')}})();
