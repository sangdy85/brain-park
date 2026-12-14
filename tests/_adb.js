// 14차: adb 로 Android 앱 안 WebView 에 붙는 작은 도구 (Playwright _android 대신 — CI 에뮬레이터에서 _android 드라이버가 기기 연결을 끊는 문제).
//   WebView 디버깅 소켓(webview_devtools_remote_<pid>, Debug 빌드만 열림)을 adb forward 로 열고 chromium.connectOverCDP 로 붙는다.
'use strict';
const cp=require('child_process'),fs=require('fs');const {chromium}=require('playwright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function adb(args,o){return cp.execFileSync('adb',args,Object.assign({maxBuffer:64*1024*1024},o||{}))}
function device(){const serial=adb(['get-serialno']).toString().trim();let br=null,port=9500;
 const dev={serial:()=>serial,model:()=>adb(['shell','getprop','ro.product.model']).toString().trim(),
  shell:async c=>{try{return adb(['shell',c])}catch(e){return Buffer.from(String(e.stdout||'')+String(e.stderr||''))}},
  screenshot:async o=>{fs.writeFileSync(o.path,adb(['exec-out','screencap','-p']))},
  installApk:async(buf,o)=>{const f=require('path').join(require('os').tmpdir(),'bp2-install.apk');fs.writeFileSync(f,buf);return adb(['install'].concat((o&&o.args)||['-r']).concat([f])).toString()},
  webView:async(sel,o)=>{const until=Date.now()+((o&&o.timeout)||30000);if(br){try{await br.close()}catch(e){}br=null}
   while(Date.now()<until){const pid=adb(['shell','pidof',sel.pkg]).toString().trim().split(/\s+/)[0];
    if(pid&&adb(['shell','cat','/proc/net/unix']).toString().includes('webview_devtools_remote_'+pid)){port++;adb(['forward','tcp:'+port,'localabstract:webview_devtools_remote_'+pid]);
     try{br=await chromium.connectOverCDP('ws://localhost:'+port+'/devtools/browser',{timeout:15000});   // WebView 의 /json/version 주소에는 포트가 없어 직접 지정
      for(let i=0;i<40;i++){const pg=br.contexts().flatMap(c=>c.pages()).find(p=>/^https:\/\/localhost\//.test(p.url()));if(pg)return {page:async()=>pg};await sleep(500)}}catch(e){dev.lastError=String(e&&e.message||e).slice(0,300)}}
    await sleep(1000)}
   throw new Error('WebView 연결 시간 초과 ('+sel.pkg+') '+(dev.lastError||''))},
  close:async()=>{if(br)try{await br.close()}catch(e){}try{adb(['forward','--remove-all'])}catch(e){}}};
 return dev}
module.exports={device,adb};
