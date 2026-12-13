// 7차: 시험 화면 실제 플레이 전투 무대 — 등록 그림 표시(합성 그림)·없으면 이모지, 등급별 크기, HP·MP·초필살 게이지, 피해 숫자·처치 표시,
//   개발자 문구(전투 번호·판정 번호·영문 스킬 분류)는 진단 화면에만, 아이용 안내문, 전투 사이 물약 바로 쓰기, 동작 줄이기 설정.
// 자료는 합성(tests/fixtures/ep1-synthetic.json, 합성 편성 CSV, 코드로 만든 합성 PNG). 전투는 실제 입력(미니게임·방어 게이지), 몬스터 HP 낮춤 없음.
// 시험 설정(기록): 물약 바로 쓰기 화면 검사를 위해 물약 1개를 저장에 직접 넣음 (강제 지급, 실제 구매 아님).
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const PNG=require('../tools/ai-assets/png.js');const path=require('path');
const PORT=+process.env.PORT||8896,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
function synPng(){const w=48,h=48,data=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,r=Math.hypot(x-24,y-26);if(r<18){data[i]=60;data[i+1]=200;data[i+2]=90;data[i+3]=255}}return 'data:image/png;base64,'+Buffer.from(PNG.encode({width:w,height:h,data})).toString('base64')}
const PRESENT=`(function(g){g.BP_ASSETS={'mon.ep1-syn_a1':'${synPng()}','hero.mage':'/assets/__missing__.png'};g.BP_ASSETS_ALT={};g.BP_ASSETS_VERSION='syn7';})(self);`;
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
const battle=p=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {on:!!(d.labBattle&&!d.labBattle.end),end:d.labBattle&&d.labBattle.end,bid:d.labBattle&&d.labBattle.bid}});
async function playTurn(p,io){await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});await p.waitForSelector('[data-use]:not([disabled])',{timeout:20000});await p.click('[data-use]:not([disabled])');
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');
 const gid=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});await (gid==='mg2:oddone'?PLAY.LG.solveOdd(p,io):PLAY.LG.solveStroop(p,io,false)).catch(()=>{});
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
 for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p)}
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const ctx=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});await ctx.route('**/assets/present.js',r=>r.fulfill({contentType:'application/javascript',body:PRESENT}));
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));const io=PLAY.LG.input(p,null);
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);
 const ban=await p.evaluate(()=>({kid:document.querySelector('.warn .kid').offsetParent!==null,dev:document.querySelector('.warn .dev').offsetParent!==null,hdr:document.querySelector('header>span').offsetParent!==null}));
 check(ban.kid&&!ban.dev&&!ban.hdr,'플레이 화면: 아이용 짧은 안내만, 개발자 설명·저장 이름 공간은 숨김 '+JSON.stringify(ban));
 await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');await p.click('[data-c="mage"]');await p.waitForSelector('#tabs button[data-t]');
 await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');
 await p.click('#adv [data-ch="1"]');await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on'));await idle(p);
 const b0=await battle(p);
 const v=await p.evaluate(()=>{const el=document.getElementById('battle'),img=el.querySelector('.st-mon img.art');return {stage:!!el.querySelector('.stage'),img:!!img&&img.complete&&img.naturalWidth===48,hero:!!el.querySelector('.st-hero .emo.big'),
  g:[...el.querySelectorAll('.gauge')].map(x=>x.className.split(' ')[1]).join(),text:el.textContent,cats:[...el.querySelectorAll('[data-use] .muted')].map(x=>x.textContent)}});
 check(v.stage&&v.img,'등록된 몬스터 그림(합성 PNG)이 전투 무대에 실제로 표시');
 check(v.hero,'직업 그림 주소가 깨지면 이모지로 대체 (빈 칸 없음)');
 check(v.g==='hp,mp,sp','HP·MP·초필살 게이지 ('+v.g+')');
 check(!v.text.includes(b0.bid)&&!/판정 \d/.test(v.text),'전투 번호·판정 번호는 플레이 화면에 없음 (진단 화면 전용)');
 check(v.cats.length>0&&v.cats.every(t=>!/\b(sub|main|power|ult)\b/.test(t)),'스킬 분류는 한국어 ('+v.cats.join('/')+')');
 // 피해 숫자·처치: 화면에 생긴 표시를 모두 기록
 await p.evaluate(()=>{window.__pops=[];new MutationObserver(()=>document.querySelectorAll('#battle .pop').forEach(e=>{if(!e.dataset.seen){e.dataset.seen=1;window.__pops.push(e.className.replace('pop ','')+':'+e.textContent)}})).observe(document.getElementById('battle'),{childList:true,subtree:true})});
 for(let k=0;k<20;k++){const s=await battle(p);if(!s.on)break;await playTurn(p,io)}
 const b1=await battle(p),pops=await p.evaluate(()=>window.__pops);
 check(b1.end==='win'||b1.end==='lose','실제 입력으로 전투 끝까지 ('+b1.end+')');
 check(pops.some(x=>/^(dmg|crit):/.test(x)||/^miss:/.test(x)),'공격 결과 표시 (피해 숫자·치명타·빗나감·불발) '+pops.slice(0,6).join(' | '));
 if(b1.end==='win')check(pops.some(x=>/^kill:/.test(x)),'처치 표시');
 // 전투 사이 물약 바로 쓰기 (같은 저장 경로·같은 규칙)
 await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-potion',d=>{d.labPotions=d.labPotions||{};const id=window.BP2.LAB_SHOP.POTIONS[0].id;d.labPotions[id]=(d.labPotions[id]|0)+1;if(d.hp>=2)d.hp=Math.max(1,Math.floor(d.hp/2));return {ok:true}}));
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await idle(p);
 const qp=await p.$('#battle [data-qp]:not([disabled])');check(!!qp,'전투가 끝난 뒤 전투 화면에서 물약 바로 쓰기 버튼');
 if(qp){const before=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {hp:d.hp,use:d.labPotionUse|0}});await qp.click();await idle(p);
  const after=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {hp:d.hp,use:d.labPotionUse|0}});check(after.use===before.use+1&&after.hp>before.hp,'물약 사용: 회복·사용 횟수 1 증가 '+JSON.stringify([before,after]))}
 // 동작 줄이기: 대기 동작 끔
 await p.emulateMedia({reducedMotion:'reduce'});await p.click('#adv [data-ch]').catch(()=>{});
 const anim=await p.evaluate(()=>{const e=document.createElement('span');e.className='emo big';document.body.appendChild(e);const a=getComputedStyle(e).animationName;e.remove();return a});
 check(anim==='none','동작 줄이기 설정이면 대기 동작 없음 ('+anim+')');
 check(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'모바일 가로 넘침 없음');
 check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
}finally{await br.close();srv.kill&&srv.kill()}
done('7차 전투 무대·플레이 화면')})();
