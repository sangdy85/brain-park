// 14차: adb 명령(쉘·설치·화면)은 adb CLI 로, 앱 안 WebView 연결은 adb forward + 직접 CDP(tests/_cdp.js) 로 (WebView 는 Debug 빌드만 디버깅 소켓을 연다).
'use strict';
const cp=require('child_process'),fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function adb1(args,o){return cp.execFileSync('adb',args,Object.assign({maxBuffer:64*1024*1024,timeout:180000},o||{}))}
// 에뮬레이터가 잠깐 offline 되면(14차 CI) 한 번 다시 붙고 같은 명령을 다시 시도. 다시 붙은 사실은 기록으로 남긴다.
const RECON=[];function adb(args,o){try{return adb1(args,o)}catch(e){const m=String(e.stderr||'')+String(e.message||'');if(!/device offline|not found|closed/.test(m))throw e;
 RECON.push({at:new Date().toISOString(),cmd:args.join(' ').slice(0,60)});try{adb1(['reconnect','offline'],{timeout:15000})}catch(_){}try{adb1(['wait-for-device'],{timeout:90000})}catch(_){}return adb1(args,o)}}
function device(){const serial=adb(['get-serialno']).toString().trim();let cur=null;
 const dev={serial:()=>serial,model:()=>adb(['shell','getprop','ro.product.model']).toString().trim(),
  shell:async c=>{try{return adb(['shell',c],{timeout:120000})}catch(e){return Buffer.from(String(e.stdout||'')+String(e.stderr||''))}},
  screenshot:async o=>{fs.writeFileSync(o.path,adb(['exec-out','screencap','-p']))},
  installApk:async(buf,o)=>{const f=require('path').join(require('os').tmpdir(),'bp2-install.apk');fs.writeFileSync(f,buf);return adb(['install'].concat((o&&o.args)||['-r']).concat([f])).toString()},
  webView:async(sel,o)=>{ // 디버깅 소켓(webview_devtools_remote_<pid>)을 adb forward 해서 tests/_cdp.js 로 붙는다 (Debug 빌드만 소켓이 있음)
   const to=(o&&o.timeout)||30000,t0=Date.now();let pid='';
   while(Date.now()-t0<to){try{pid=adb(['shell','pidof',sel.pkg],{stdio:['ignore','pipe','ignore']}).toString().trim().split(/\s+/)[0]}catch(e){pid=''};if(pid)break;await sleep(300)}
   if(!pid)throw new Error('앱 프로세스 없음 '+sel.pkg);
   const port=9300+(+pid%500);try{adb(['forward','--remove-all'])}catch(e){}
   let ok=false;for(let i=0;i<Math.ceil(to/300)&&!ok;i++){const u=adb(['shell','cat','/proc/net/unix']).toString();ok=new RegExp('@webview_devtools_remote_'+pid+'\\s*$','m').test(u);if(!ok)await sleep(300)}
   if(!ok)throw new Error('WebView 디버깅 소켓 없음 (pid '+pid+')');
   adb(['forward','tcp:'+port,'localabstract:webview_devtools_remote_'+pid]);
   const page=await require('./_cdp').connect(port,{timeout:to});cur=page;return {page:async()=>page}},
  close:async()=>{if(cur)await cur.close();try{adb(['forward','--remove-all'])}catch(e){}}};
 return dev}
module.exports={device,adb,RECON};
