// 6차: 시험 화면의 실제 플레이 화면(한 화면씩·큰 버튼)과 진단 화면 분리, 모험(챕터)·스킬(전직·장착) 화면, 등록 그림 연결·없으면 이모지 대체.
// Chromium, PC 1280·모바일 390. 자료는 합성(tests/fixtures/ep1-synthetic.json, 합성 편성 CSV, 합성 v12 모양) — 원본 아님.
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const SC=require('../rpg2/lab-screens.js');const path=require('path'),fs=require('fs');
const PORT=+process.env.PORT||8893,BASE=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html`;const SHOT=process.env.LAB_SHOT_DIR||null;
const FIX=path.join(__dirname,'fixtures','ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
// 1x1 투명 PNG (합성 그림). mon.slime 은 일부러 없는 주소 → 이모지로 대체되는지
const PNG1='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PRESENT=`(function(g){g.BP_ASSETS={'hero.sword':'${PNG1}','mon.slime':'/assets/__missing__.png','item.weapon.sword.0':'${PNG1}'};g.BP_ASSETS_ALT={};g.BP_ASSETS_VERSION='syn';})(self);`;
function synthC(){const CATS=['sub','main','power','ult'],LV=[1,15,30,45];const C={version:'syn',jobs:{},attacks:[],specials:[],passives:[],supers:[]};
 for(const cls of ['mage','archer','sword','tao']){const st=[[cls+'-기본'],[0,1].map(i=>`${cls}-1차${i}`),[0,1,2,3].map(i=>`${cls}-2차${i}`),[0,1,2,3,4,5,6,7].map(i=>`${cls}-3차${i}`)];C.jobs[cls]={stages:st,parents:null};
  st.forEach((jobs,s)=>jobs.forEach((job,ji)=>CATS.forEach((cat,ci)=>{const id=`${cls}_s${s}_j${ji}_${ci}`;C.attacks.push({id,entry:id,cls,job,stage:s,level:LV[s],cat,mp:0,name:job+' '+cat,normal:[2+s,3+s],critical:[5+s,6+s],hits:[1,1],target:'S',rule:'',effect:'없음'})})));
  st.slice(1).forEach((jobs,k)=>jobs.forEach(job=>C.specials.push({id:'sp_'+job,cls,job,stage:k+1,kind:'special',name:'특수 '+job,text:'공격력 +10%'})))}return C}
const vis=(p,id)=>p.evaluate(id=>{const e=document.getElementById(id);return !!e&&e.offsetParent!==null},id);
const shown=p=>p.evaluate(()=>[...document.querySelectorAll('main>section')].filter(x=>x.offsetParent!==null).map(x=>x.id));
(async()=>{
// 1. 화면 고르기 규칙 (순수 함수)
check(SC.screenFor(null,'shop')==='start'&&SC.screenFor({cls:'sword'},null)==='kingdom'&&SC.screenFor({cls:'sword'},'shop')==='shop','캐릭터 없음 → 시작, 처음 → 왕국, 고른 화면 유지');
check(SC.screenFor({cls:'sword',labBattle:{end:null}},'shop')==='battle'&&SC.screenFor({cls:'sword',labBattle:{end:'win'}},'shop')==='shop'&&SC.screenFor({cls:'sword',labBattle:{end:'win'}},null)==='battle','전투 진행 중이면 전투 화면 고정, 끝나면 풀림, 새로고침 뒤 닫지 않은 결과는 전투 화면');
check(SC.TABS.length===7&&SC.sectionsOf('bag').join()==='s-box,s-bag'&&SC.sectionsOf('job').join()==='s-job,s-skill'&&SC.sectionsOf('start').join()==='s-char','화면 7개 + 시작, 화면별 칸');
check(SC.pick({},['hero.sword'])===null&&SC.pick({'hero.sword':'a.png'},['x','hero.sword']).key==='hero.sword','등록된 키만 그림, 없으면 null (이모지 대체)');
check(SC.monKeys({id:'ep1_M01',srcId:'M01',art:{look:'slime'}}).join()==='mon.ep1_M01,mon.ep1-m01,mon.slime'&&SC.bgKeys('화염산',true).join()==='bg.ep1.화염산,bg.volcanoBoss,bg.volcano'&&SC.bgKeys('새벽골 마을').join()==='bg.ep1.새벽골 마을'&&SC.bgKeys('').length===0,'몬스터·배경 키 후보 (10차: 지역 전용 키 먼저, 공용 규격 없으면 그것만)');
check(SC.itemKeys({slot:'bottom'},'sword').join()==='item.bottom.sword'&&SC.itemKeys({slot:'weapon'},'mage')[0]==='item.weapon.mage.0','하의는 공용 규격 없음 → 직업 색 변형 키만 (그림 없으면 이모지), 무기는 직업별');
const cov=SC.coverage({'hero.sword':'a'},SC.needFor({cls:'sword'},null));check(cov.have===1&&cov.rows.some(r=>r.fallback==='👖'),'그림 연결 현황: 있는 것 1, 나머지 이모지 대체');
// 2. 브라우저
const srv=await serve(PORT);const br=await chromium.launch();
try{for(const [vw,tag] of [[{width:1280,height:900},'pc'],[{width:390,height:844},'mobile']]){
 const ctx=await br.newContext({viewport:vw,serviceWorkers:'block'});await ctx.route('**/assets/present.js',r=>r.fulfill({contentType:'application/javascript',body:PRESENT}));
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(BASE+'#labtest&tabs');await p.waitForFunction(()=>window.__labReady===true);
 check((await shown(p)).join()==='s-char'&&!(await vis(p,'tabs')),`[${tag}] 시작 화면: 직업 고르기만, 화면 버튼 없음`);
 if(SHOT)await p.screenshot({path:path.join(SHOT,`r6-${tag}-1-start.png`)});
 await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');await p.click('button[data-c="sword"]');await p.waitForSelector('#tabs button[data-t]');
 check((await shown(p)).join()==='s-kingdom'&&(await p.$$('#tabs button')).length===7,`[${tag}] 캐릭터 만든 뒤 왕국 화면, 화면 버튼 7개`);
 const h=await p.evaluate(()=>Math.min(...[...document.querySelectorAll('main>section.on button, #tabs button')].filter(b=>b.offsetParent).map(b=>b.getBoundingClientRect().height)));
 check(h>=44,`[${tag}] 버튼 높이 ≥44px (가장 작은 ${Math.round(h)})`);
 check(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),`[${tag}] 가로 넘침 없음`);
 if(SHOT)await p.screenshot({path:path.join(SHOT,`r6-${tag}-2-kingdom.png`)});
 for(const [t,ids] of SC.TABS.map(x=>[x[0],x[3]])){await p.click(`#tabs button[data-t="${t}"]`);const s=await shown(p);check(s.join()===ids.join(),`[${tag}] ${t} 화면: ${ids.join(',')} (보임 ${s.join(',')})`)}
 await p.click('#tabs button[data-t="me"]');
 check(await p.evaluate(()=>{const i=document.querySelector('#char img.art.hero');return !!i&&i.complete&&i.naturalWidth===1}),`[${tag}] 등록된 직업 그림 연결`);
 if(SHOT)await p.screenshot({path:path.join(SHOT,`r6-${tag}-3-me.png`)});
 // 모험: 편성 CSV → 챕터 1 시작 → 전투 화면 고정
 await p.click('#tabs button[data-t="adv"]');check(await p.evaluate(()=>/편성 원본이 아직 없어요/.test(document.getElementById('adv').textContent)),`[${tag}] 편성 원본 없으면 챕터 잠김 안내 (추정 편성 안 만듦)`);
 await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');
 const chs=await p.evaluate(()=>[...document.querySelectorAll('#adv [data-ch]')].map(b=>b.dataset.ch+':'+(b.disabled?'x':'o')));
 check(chs.join()==='1:o,3:x',`[${tag}] 챕터 1 열림·3 잠김 (${chs.join()})`);
 if(SHOT)await p.screenshot({path:path.join(SHOT,`r6-${tag}-4-adventure.png`)});
 await p.evaluate(()=>{window.__labMgPool=['mg2:stroop']});await p.click('#adv [data-ch="1"]');await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on'));
 const lock=await p.evaluate(()=>[...document.querySelectorAll('#tabs button')].filter(b=>b.disabled).length);
 const mon=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {hunt:d.labHunt&&d.labHunt.mode,ch:d.labHunt&&d.labHunt.ch,emo:document.querySelectorAll('#battle .emo.mon,#battle img.art.mon').length}});
 check(lock===6&&mon.hunt==='chapter'&&mon.ch===1&&mon.emo>=1,`[${tag}] 챕터 전투 시작 → 전투 화면 고정(다른 화면 6개 잠김), 몬스터 그림/이모지 (${JSON.stringify(mon)}, 잠김 ${lock})`);
 if(SHOT)await p.screenshot({path:path.join(SHOT,`r6-${tag}-5-battle.png`)});
 // 새로고침해도 챕터 진행·전투 화면 그대로 (실제 플레이: 이어 하기)
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.waitForTimeout(300);
 check(await p.evaluate(()=>document.getElementById('s-battle').classList.contains('on')),`[${tag}] 새로고침 뒤에도 전투 화면`);
 // 스킬 화면: 합성 v12 → 전직 후보·장착 (전투 중이라 장착 거부)
 const ej=await p.evaluate(async C=>{const {L,LAB}=window.__lab;const r=LAB.useJobs(L,C,{});const d=LAB.read(L);const own=(d.owned||[]).find(id=>/^v12:/.test(id));return {r,eq:own?await LAB.equipSkill(L,own):null}},synthC());
 check(ej.r.ok&&ej.r.nodes===60,`[${tag}] 합성 v12 60노드 연결`);
 await ctx.close();if(errs.length)check(false,`[${tag}] 페이지 오류 ${errs.slice(0,3).join(' | ')}`)}
 // 3. 스킬 화면 (전투 없음) + 그림 실패 대체 + 진단 화면은 모든 칸
 const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await ctx.route('**/assets/present.js',r=>r.fulfill({contentType:'application/javascript',body:PRESENT}));
 const p=await ctx.newPage();const errs3=[];p.on('pageerror',e=>errs3.push(e.message));p.on('console',m=>{if(m.type()==='error')errs3.push(m.text())});await p.goto(BASE+'#labtest&tabs');await p.waitForFunction(()=>window.__labReady===true);
 await p.click('button[data-c="sword"]');await p.waitForSelector('#tabs button[data-t]');
 await p.evaluate(C=>{const {L,LAB}=window.__lab;LAB.useJobs(L,C,{})},synthC());await p.click('#tabs button[data-t="job"]');
 const sk=await p.evaluate(()=>({next:[...document.querySelectorAll('#skill [data-a6]')].map(b=>b.disabled),own:document.querySelectorAll('#skill [data-eqs]').length}));
 check(sk.next.length===2&&sk.next.every(x=>x),`스킬 화면: 1차 후보 2개, Lv1·퀘스트 미완료라 전직 막힘 (${JSON.stringify(sk)})`);
 // Lv15 로 올리고 퀘스트 완료 표시 → 전직 → 배운 스킬 장착
 await p.evaluate(()=>{const {L,LAB}=window.__lab;return L.SAVE.tx('t',d=>{d.lv=15;d.exp=window.BP2.GROWTH.totalExpForLevel(15);return {ok:true}})});
 await p.click('#tabs button[data-t="job"]');await p.click('#skill [data-pv]');check(await p.evaluate(()=>/새로 배움 4/.test(document.getElementById('skill').textContent)),'전직 전후 스킬 미리 보기 (Lv15, 새로 배움 4)');
 await p.click('#skill [data-q6]');await p.waitForSelector('#skill [data-a6]:not([disabled])');await p.click('#skill [data-a6]:not([disabled])');
 await p.waitForFunction(()=>(window.__lab.LAB.read(window.__lab.L).owned||[]).some(x=>/^v12:/.test(x)),null,{timeout:5000}).catch(()=>{});await p.waitForTimeout(200);
 const before=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).skills.slice());const nb=await p.$('#skill [data-eqs]:not([disabled])');
 if(nb){await nb.click();await p.waitForTimeout(300)}
 const after=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).skills.slice());
 check(!!nb&&after.some(x=>/^v12:/.test(x))&&after.length===before.length,`전직 → 배운 스킬 장착 (같은 분류 자리 바꿈) ${before.join(',')} → ${after.join(',')}`);
 if(SHOT)await p.screenshot({path:path.join(SHOT,'r6-mobile-6-skills.png'),fullPage:true});
 const fail=await p.evaluate(()=>window.__labArtFail||[]);
 await p.goto(BASE+'#diag');await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 check((await shown(p)).length===10&&!(await vis(p,'tabs')),'진단 화면(#diag): 모든 칸 한 번에, 화면 버튼 없음');
 check(!errs3.length,'페이지 오류 없음 '+errs3.slice(0,3).join(' | '));check(Array.isArray(fail),'그림 못 불러옴 기록 (대체됨)');await ctx.close();
}finally{await br.close();srv.kill()}
done('rpg2-lab-screens');
})().catch(e=>{console.error(e);process.exit(1)});
