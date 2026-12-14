// 14차: adb 명령(쉘·설치·화면)은 adb CLI 로, 앱 안 WebView 연결은 Playwright _android 로 (WebView 는 Debug 빌드만 디버깅 소켓을 연다).
'use strict';
const cp=require('child_process'),fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function adb(args,o){return cp.execFileSync('adb',args,Object.assign({maxBuffer:64*1024*1024},o||{}))}
function device(){const serial=adb(['get-serialno']).toString().trim();let br=null,pw=null;
 const dev={serial:()=>serial,model:()=>adb(['shell','getprop','ro.product.model']).toString().trim(),
  shell:async c=>{try{return adb(['shell',c])}catch(e){return Buffer.from(String(e.stdout||'')+String(e.stderr||''))}},
  screenshot:async o=>{fs.writeFileSync(o.path,adb(['exec-out','screencap','-p']))},
  installApk:async(buf,o)=>{const f=require('path').join(require('os').tmpdir(),'bp2-install.apk');fs.writeFileSync(f,buf);return adb(['install'].concat((o&&o.args)||['-r']).concat([f])).toString()},
  webView:async(sel,o)=>{ // WebView 는 일반 CDP 연결(connectOverCDP)을 받지 않아(Browser context management not supported) Playwright _android 의 WebView 연결만 씀
   if(!pw){const {_android}=require('playwright');const ds=await _android.devices();pw=ds.find(d=>d.serial()===serial)||ds[0];if(!pw)throw new Error('Playwright _android 기기 없음')}
   const wv=await pw.webView({pkg:sel.pkg},{timeout:(o&&o.timeout)||30000});return {page:async()=>wv.page()}},
  close:async()=>{if(pw)try{await pw.close()}catch(e){}}};
 return dev}
module.exports={device,adb};
