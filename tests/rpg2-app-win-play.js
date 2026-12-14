#!/usr/bin/env node
// 14차: Windows 시험판(Electron, 검사용 --test-hooks 묶음)을 실제 실행 파일로 띄워 EP1 실제 입력 플레이. Chromium 원격 디버깅(CDP)으로 붙어 웹과 같은 플레이 도구 사용.
//   추가 확인: 시작 시간, 저장 위치, 정상 종료→재실행 뒤 저장 유지, F11 전체 화면, 외부 요청, 프로세스 메모리, 프레임.
//   사용: node tests/rpg2-app-win-play.js <exe> <cls|all> [--out dir] [--seed 7] [--minutes 30]
'use strict';
const {chromium}=require('playwright');const {makePlayer,seedInit,fpsInit,fpsRead}=require('./rpg2-app-play');const {GOLDEN}=require('./_engine-golden');const {fingerprint}=require('./rpg2-app-play');const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const A=process.argv.slice(2);const opt=(k,d)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1]};const EXE=path.resolve(A[0]);const which=A[1]||'all';
const OUT=path.resolve(opt('out','app-play-win')),SEED=+opt('seed',7),MIN=+opt('minutes',30);fs.mkdirSync(OUT,{recursive:true});const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const UD=path.join(os.tmpdir(),'bp2-win-ud');let port=9340;
function launch(ud){port++;const t0=Date.now();const pr=cp.spawn(EXE,[`--remote-debugging-port=${port}`].concat(ud?[`--user-data-dir=${ud}`]:[]),{stdio:'ignore',detached:false});return {pr,t0,port}}
async function attach(L,seed){let br;for(let i=0;i<120;i++){try{br=await chromium.connectOverCDP(`http://127.0.0.1:${L.port}`);break}catch(e){await sleep(500)}}if(!br)throw new Error('CDP 연결 실패');
 const ctx=br.contexts()[0];let p=ctx.pages()[0];for(let i=0;!p&&i<60;i++){await sleep(500);p=ctx.pages()[0]}
 await p.waitForFunction(()=>window.__labReady===true,null,{timeout:60000});const readyMs=Date.now()-L.t0;
 if(seed!=null){await ctx.addInitScript(seedInit(seed));await ctx.addInitScript(fpsInit);await p.reload();await p.waitForFunction(()=>window.__labReady===true,null,{timeout:60000})}
 return {br,ctx,p,readyMs}}
function memMB(pid){try{const o=cp.execSync(`powershell -NoProfile -Command "(Get-CimInstance Win32_Process | Where-Object { $_.Name -like 'Brain Park RPG2*' } | Measure-Object -Property WorkingSetSize -Sum).Sum"`).toString().trim();return +(o/1048576).toFixed(1)}catch(e){return null}}
async function quit(L,br,p){if(p){try{await p.evaluate(()=>setTimeout(()=>window.close(),50))}catch(e){}for(let i=0;i<40&&L.pr.exitCode==null;i++)await sleep(250);L.graceful=L.pr.exitCode!=null}try{await br.close()}catch(e){}try{cp.execSync(`taskkill /PID ${L.pr.pid} /T`)}catch(e){}for(let i=0;i<40&&L.pr.exitCode==null;i++)await sleep(250);if(L.pr.exitCode==null)try{cp.execSync(`taskkill /PID ${L.pr.pid} /T /F`)}catch(e){}await sleep(1000)}
(async()=>{const sum=[];const checks={exe:EXE,exeBytes:fs.statSync(EXE).size,os:os.release(),arch:os.arch()};
 { // 기본 저장 위치 (스위치 없이 한 번 실행)
  const L=launch(null);const a=await attach(L,null);checks.firstReadyMs=a.readyMs;await a.p.click('[data-c="sword"]').catch(()=>{});await sleep(800);await quit(L,a.br);
  const exeDir=path.dirname(EXE);const portable=fs.existsSync(path.join(exeDir,'portable.txt'));const d=portable?path.join(exeDir,'userdata'):path.join(process.env.APPDATA||'','Brain Park RPG2');
  checks.defaultUserData={portable,dir:d,exists:fs.existsSync(d),entries:fs.existsSync(d)?fs.readdirSync(d).filter(x=>/Local Storage|IndexedDB/.test(x)):[]}}
 for(const cls of which==='all'?['sword','mage','tao','archer']:[which]){const ud=UD+'-'+cls;fs.rmSync(ud,{recursive:true,force:true});
  const L=launch(ud);const {br,p,readyMs}=await attach(L,SEED);const errs=[];p.on('pageerror',e=>errs.push(e.message));
  const golden=await p.evaluate(GOLDEN);const vp=await p.evaluate(()=>({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,platform:document.documentElement.dataset.platform,ua:navigator.userAgent,origin:location.origin}));
  const f=path.join(OUT,`app-play-windows-${cls}.json`);
  const R=await makePlayer({seed:SEED,minutes:MIN,onSave:r=>fs.writeFileSync(f,JSON.stringify(Object.assign({platform:'windows'},r),null,1))}).run(p,cls);
  R.platform='windows';R.readyMs=readyMs;R.viewport=vp;R.pageErrors=errs;R.fps=await fpsRead(p);R.memMB=memMB();
  R.externalUrls=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name).filter(u=>!u.startsWith(location.origin)&&!/^(data|blob):/.test(u)));
  await p.screenshot({path:path.join(OUT,`windows-${cls}-end.png`)});
  if(cls===(which==='all'?'archer':which)){const st=()=>p.evaluate(()=>JSON.stringify(window.__lab.LAB.read(window.__lab.L)));const s0=await st();
   await p.keyboard.press('F11');await sleep(1500);checks.fullscreen=await p.evaluate(()=>({w:innerWidth,h:innerHeight,sw:screen.width,sh:screen.height}));await p.screenshot({path:path.join(OUT,'windows-fullscreen.png')});
   await p.keyboard.press('Escape');await sleep(1200);checks.windowed=await p.evaluate(()=>({w:innerWidth,h:innerHeight}));
   checks.storageDir=fs.readdirSync(ud).filter(x=>/Local Storage|IndexedDB/.test(x));
   await quit(L,br,p);checks.gracefulExit=!!L.graceful;const L2=launch(ud);const a2=await attach(L2,null);checks.restartReadyMs=a2.readyMs;checks.restartSame=(await a2.p.evaluate(()=>JSON.stringify(window.__lab.LAB.read(window.__lab.L))))===s0;await quit(L2,a2.br,a2.p)}
  else await quit(L,br,p);
  fs.writeFileSync(f,JSON.stringify(R,null,1));
  R.golden=golden;sum.push({cls,golden:golden.hash,goldenParts:golden,fp:fingerprint(R),finalBoss:R.finalBoss,battles:R.battles,wins:R.wins,losses:R.losses,lv:R.end&&R.end.lv,gold:R.end&&R.end.gold,errs:R.errs.length+errs.length,min:R.min,readyMs,fps:R.fps,memMB:R.memMB,ext:R.externalUrls.length})}
 const out={sum,checks};fs.writeFileSync(path.join(OUT,'windows-summary.json'),JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1));process.exit(sum.every(s=>s.finalBoss&&!s.errs&&!s.ext)?0:1)})().catch(e=>{console.error(e);process.exit(2)});
