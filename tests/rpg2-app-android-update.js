#!/usr/bin/env node
// 14차: 앱 업데이트(같은 서명, versionCode 1 → 2) 뒤 저장 유지 확인. 합성 자료로 플레이해 둔 상태(검사용 Debug APK)에서 실행.
//   사용: node tests/rpg2-app-android-update.js <vc2.apk> [--out dir] [--pkg com.brainpark.kingdom.debug]
'use strict';
const {chromium}=require('playwright');const cp=require('child_process');const ADB=require('./_adb');const fs=require('fs'),path=require('path');
const A=process.argv.slice(2);const opt=(k,d)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1]};const APK=A[0],OUT=opt('out','/tmp/app-update'),PKG=opt('pkg','com.brainpark.kingdom.debug');fs.mkdirSync(OUT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const dev=ADB.device();const sh=async c=>(await dev.shell(c)).toString();const vc=async()=>(/versionCode=(\d+)/.exec(await sh(`dumpsys package ${PKG}`))||[])[1];
 const read=async()=>{await sh(`am start -W -n ${PKG}/com.brainpark.rpg2.MainActivity`);const wv=await dev.webView({pkg:PKG},{timeout:30000});const p=await wv.page();await p.waitForFunction(()=>window.__labReady===true,null,{timeout:60000});
  return p.evaluate(()=>({d:JSON.stringify(window.__lab.LAB.read(window.__lab.L)),keys:Object.keys(localStorage).filter(k=>k.startsWith('bp2lab-app:')).length}))};
 const R={before:{vc:await vc()}};const s1=await read();R.before.keys=s1.keys;R.before.hasCls=JSON.parse(s1.d||'null')!=null;
 await sh(`am force-stop ${PKG}`);await dev.installApk(fs.readFileSync(APK),{args:['-r']});await sleep(1500);
 R.after={vc:await vc()};const s2=await read();R.after.keys=s2.keys;R.same=s1.d===s2.d&&s1.keys===s2.keys;R.ok=R.same&&R.before.vc==='1'&&R.after.vc==='2'&&R.before.hasCls;
 fs.writeFileSync(path.join(OUT,'android-update.json'),JSON.stringify(R,null,1));console.log(JSON.stringify(R));await dev.close();process.exit(R.ok?0:1)})().catch(e=>{console.error(e);process.exit(2)});
