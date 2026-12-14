#!/usr/bin/env node
// 14차: Android 에뮬레이터(또는 adb 로 연결된 기기)에서 검사용 Debug APK(com.brainpark.kingdom.debug, --test-hooks 묶음)로 EP1 실제 입력 플레이.
//   adb forward + 직접 CDP (tests/_adb.js, tests/_cdp.js) 로 앱 안 WebView 를 잡아 웹과 같은 플레이 도구(tests/rpg2-app-play.js)를 그대로 쓴다. 같은 씨앗(Math.random) 고정.
//   추가 확인: 시작 시간(am start -W), 재시작 뒤 저장 유지, 홈→복귀, 뒤로 버튼, 회전, 권한 목록, 앱 오류(logcat FATAL).
//   사용: node tests/rpg2-app-android-play.js <cls|all> [--out dir] [--seed 7] [--minutes 30] [--pkg com.brainpark.kingdom.debug]
'use strict';
const {chromium}=require('playwright');const cp=require('child_process');const ADB=require('./_adb');const {makePlayer,seedInit,fpsInit,fpsRead}=require('./rpg2-app-play');const {GOLDEN}=require('./_engine-golden');const {fingerprint}=require('./rpg2-app-play');const fs=require('fs'),path=require('path');
const A=process.argv.slice(2);const opt=(k,d)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1]};const which=A[0]||'all';
const OUT=opt('out','/tmp/app-play-android'),SEED=+opt('seed',7),MIN=+opt('minutes',30),PKG=opt('pkg','com.brainpark.kingdom.debug');fs.mkdirSync(OUT,{recursive:true});
const ACT=PKG+'/com.brainpark.rpg2.MainActivity';const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const dev=ADB.device();if(!dev)throw new Error('adb 기기 없음');const sh=async c=>(await dev.shell(c)).toString();
 const info={model:dev.model(),serial:dev.serial(),sdk:(await sh('getprop ro.build.version.sdk')).trim(),release:(await sh('getprop ro.build.version.release')).trim(),
  webview:(await sh('dumpsys webviewupdate | grep -i "Current WebView package"')).trim(),pkg:PKG};
 const perms=(await sh(`dumpsys package ${PKG}`)).split('\n').filter(l=>/permission/i.test(l)&&/android\.permission|com\.google/.test(l)).map(s=>s.trim());info.permissions=perms;
 const start=async()=>{const t=await sh(`am start -W -n ${ACT}`);const m=/TotalTime:\s*(\d+)/.exec(t);return m?+m[1]:null};
 const view=async()=>{const wv=await dev.webView({pkg:PKG},{timeout:30000});const p=await wv.page();return p};
 const sum=[];const checks={};
 for(const cls of which==='all'?['sword','mage','tao','archer']:[which]){await sh(`pm clear ${PKG}`);await sh('logcat -c');
  const ms=await start();let p=await view();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.context().addInitScript(fpsInit);await p.context().addInitScript(seedInit(SEED));await p.reload();await p.waitForFunction(()=>window.__labReady===true,null,{timeout:60000});
  const golden=await p.evaluate(GOLDEN);const ready=await p.evaluate(()=>({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,platform:document.documentElement.dataset.platform,ua:navigator.userAgent}));
  const f=path.join(OUT,`app-play-android-${cls}.json`);
  const R=await makePlayer({seed:SEED,minutes:MIN,onSave:r=>fs.writeFileSync(f,JSON.stringify(Object.assign({platform:'android'},r),null,1))}).run(p,cls);
  R.platform='android';R.fps=await fpsRead(p).catch(()=>null);R.device=info;R.startMs=ms;R.viewport=ready;R.pageErrors=errs;
  R.fatal=(await sh(`logcat -d -b crash`)).split('\n').filter(l=>/FATAL|AndroidRuntime/.test(l)).slice(0,20);
  if(R.errs.length)console.log('['+cls+'] errs:',JSON.stringify(R.errs).slice(0,1500));fs.writeFileSync(f,JSON.stringify(R,null,1));await dev.screenshot({path:path.join(OUT,`android-${cls}-end.png`)});
  R.golden=golden;sum.push({cls,reconnects:ADB.RECON.length,fps:R.fps,golden:golden.hash,goldenParts:golden,fp:fingerprint(R),finalBoss:R.finalBoss,battles:R.battles,wins:R.wins,losses:R.losses,lv:R.end&&R.end.lv,gold:R.end&&R.end.gold,errs:R.errs.length+errs.length+R.fatal.length,min:R.min,startMs:ms});
  if(cls===(which==='all'?'archer':which)){ // 마지막 직업 상태로 수명 주기 확인
   const st=()=>p.evaluate(()=>JSON.stringify(window.__lab.LAB.read(window.__lab.L)));const s0=await st();
   await sh('input keyevent 3');await sleep(3000);await start();await sleep(1500);checks.homeResume=(await st())===s0;
   await sh(`am force-stop ${PKG}`);await sleep(1000);checks.restartMs=await start();p=await view();await p.waitForFunction(()=>window.__labReady===true,null,{timeout:60000});checks.restartSame=(await st())===s0;
   await p.click('#tabs button[data-t="bag"]');await sleep(500);await sh('input keyevent 4');await sleep(1200);
   checks.backToAdv=await p.evaluate(()=>!!document.querySelector('#tabs button[data-t="adv"].on'));
   await sh('input keyevent 4');await sleep(2000);const top=await sh('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | head -2');checks.backLeavesApp=!top.includes(PKG);checks.topAfterBack=top.trim();
   await start();await sleep(1500);p=await view();
   await sh('settings put system accelerometer_rotation 0');await sh('settings put system user_rotation 1');await sleep(2500);
   checks.landscape=await p.evaluate(()=>({w:innerWidth,h:innerHeight,ok:innerWidth>innerHeight,overflowX:document.documentElement.scrollWidth>innerWidth+1}));await dev.screenshot({path:path.join(OUT,'android-landscape.png')});
   await sh('settings put system user_rotation 0');await sleep(2000);checks.portraitBack=await p.evaluate(()=>innerWidth<innerHeight);
   checks.stateAfterRotate=(await st())===s0;await dev.screenshot({path:path.join(OUT,'android-portrait.png')});
   checks.externalUrls=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name).filter(u=>!u.startsWith(location.origin)));
  }}
 const out={info,sum,checks};fs.writeFileSync(path.join(OUT,'android-summary.json'),JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1));
 await dev.close();process.exit(sum.every(s=>(A.includes('--smoke')||s.finalBoss)&&!s.errs)?0:1)})().catch(e=>{console.error(e);process.exit(2)});
