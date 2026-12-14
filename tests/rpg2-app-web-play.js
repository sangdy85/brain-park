#!/usr/bin/env node
// 14차: 웹(Chromium·Firefox·WebKit) 에서 출시 모의 검사용 빌드로 EP1 실제 입력 플레이. 사용: node tests/rpg2-app-web-play.js <cls|all> [--out dir] [--seed 7] [--minutes 30]
//   PW_BROWSER=firefox|webkit 로 엔진 바꿈. 결과 JSON: <out>/app-play-web-<엔진>-<직업>.json
'use strict';
const {chromium,ctxOpts}=require('./_pw');const {serve}=require('./_util');const {makePlayer,seedInit,fpsInit,fpsRead}=require('./rpg2-app-play');const {GOLDEN}=require('./_engine-golden');const {fingerprint}=require('./rpg2-app-play');const BUILD=require('../tools/rpg2-app-build');
const fs=require('fs'),os=require('os'),path=require('path');
const A=process.argv.slice(2);const opt=(k,d)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1]};const which=A[0]||'all';
const OUT=opt('out','/tmp/app-play'),SEED=+opt('seed',7),MIN=+opt('minutes',30),PORT=+opt('port',8990),ENG=process.env.PW_BROWSER||'chromium';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bp2app-'));BUILD.build({out:dir,'test-hooks':true});const srv=await serve(PORT,dir);process.on('exit',()=>{try{srv.kill()}catch(e){}});await new Promise(r=>setTimeout(r,800));
 const br=await chromium.launch();const sum=[];
 for(const cls of which==='all'?['sword','mage','tao','archer']:[which]){const ctx=await br.newContext(ctxOpts({viewport:{width:390,height:844},serviceWorkers:'block'}));await ctx.addInitScript(fpsInit);await ctx.addInitScript(seedInit(SEED));const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(`http://127.0.0.1:${PORT}/index.html`);await p.waitForFunction(()=>window.__labReady===true);const golden=await p.evaluate(GOLDEN);const f=path.join(OUT,`app-play-web-${ENG}-${cls}.json`);
  const R=await makePlayer({seed:SEED,minutes:MIN,onSave:r=>fs.writeFileSync(f,JSON.stringify(Object.assign({platform:'web-'+ENG},r),null,1))}).run(p,cls);
  R.pageErrors=errs;R.platform='web-'+ENG;R.fps=await fpsRead(p).catch(()=>null);fs.writeFileSync(f,JSON.stringify(R,null,1));R.golden=golden;sum.push({cls,fps:R.fps,golden:golden.hash,goldenParts:golden,fp:fingerprint(R),finalBoss:R.finalBoss,battles:R.battles,wins:R.wins,losses:R.losses,lv:R.end&&R.end.lv,gold:R.end&&R.end.gold,errs:R.errs.length+errs.length,min:R.min});await ctx.close()}
 await br.close();srv.kill();console.log(JSON.stringify(sum));process.exit(sum.every(s=>s.finalBoss&&!s.errs)?0:1)})();
