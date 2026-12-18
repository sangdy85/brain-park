#!/usr/bin/env node
// 14차: 스토어 자료용 실제 게임 화면 캡처 (출시 모의 묶음 화면, 합성 자료). 그래픽 승인 전이므로 모두 '초안'.
//   사용: node tests/rpg2-app-shots.js <out dir>
'use strict';
const {chromium}=require('playwright');const {serve}=require('./_util');const {makePlayer,seedInit}=require('./rpg2-app-play');const BUILD=require('../tools/rpg2-app-build');
const fs=require('fs'),os=require('os'),path=require('path');const OUT=path.resolve(process.argv[2]||'shots');fs.mkdirSync(OUT,{recursive:true});const PORT=8998;
const SIZES=[['phone',360,640,3],['tablet7',600,960,2],['tablet10',800,1280,2],['desktop',1280,720,1.5]];
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bp2shot-'));BUILD.build({out:dir,'test-hooks':true});const srv=await serve(PORT,dir);process.on('exit',()=>{try{srv.kill()}catch(e){}});await new Promise(r=>setTimeout(r,800));
 const br=await chromium.launch();const list=[];
 for(const [name,w,h,dpr] of SIZES){const ctx=await br.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:name!=='desktop',serviceWorkers:'block'});await ctx.addInitScript(seedInit(5));const p=await ctx.newPage();
  const shot=async k=>{const f=path.join(OUT,`${name}-${k}.png`);await p.waitForTimeout(400);await p.screenshot({path:f});list.push(path.basename(f))};
  await p.goto(`http://127.0.0.1:${PORT}/index.html`);await p.waitForFunction(()=>window.__labReady===true);await shot('01-class');
  await makePlayer({seed:5,minutes:name==='phone'?2.5:1.2}).run(p,'mage');await p.waitForFunction(()=>!window.__lab.busy,null,{timeout:120000});
  for(const [t,k] of [['adv','02-adventure'],['me','03-character'],['bag','04-bag'],['kingdom','05-kingdom'],['job','06-job-skill'],['shop','07-shop']]){await p.click(`#tabs button[data-t="${t}"]`);await p.evaluate(()=>scrollTo(0,0));await shot(k)}
  try{await p.click('#tabs button[data-t="adv"]');const en=await p.$$('#adv [data-ch]:not([disabled])');await en[en.length-1].click();await p.waitForTimeout(500);const bs=await p.$('#bstart');if(bs)await bs.click();
   await p.waitForSelector('[data-use]:not([disabled])',{timeout:20000});await shot('08-battle');await (await p.$$('[data-use]:not([disabled])'))[0].click();
   await p.waitForSelector('.m2 .m2-start',{timeout:20000});await shot('09-minigame-intro');await p.click('.m2-start');await p.waitForTimeout(900);await shot('10-minigame');await p.evaluate(()=>__m2.S.giveUp()).catch(()=>{})}catch(e){console.log(name,'battle shot skipped:',e.message.slice(0,120))}
  await ctx.close()}
 await br.close();fs.writeFileSync(path.join(OUT,'shots.json'),JSON.stringify({note:'실제 게임 화면(출시 모의 묶음·합성 자료). 그래픽 승인 전 초안 — 스토어 최종 이미지 아님.',sizes:SIZES,files:list},null,1));console.log(list.length+' shots');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
