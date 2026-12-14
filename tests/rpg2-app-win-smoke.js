#!/usr/bin/env node
// 14차: Windows 출시 모의 패키지(서명 없음) 실행 확인 — zip 압축 해제본, 단일 실행 파일(portable), 사용자 단위 설치(관리자 권한 요청 없음).
//   각 패키지: 실행 → 게임 준비까지 시간, 개발 기능 없음, 외부 요청 0, 실행 권한 수준(asInvoker). 설치본은 제거 뒤 기록 유지 여부도 기록.
//   사용: node tests/rpg2-app-win-smoke.js <out/windows> [--out dir]
'use strict';
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const A=process.argv.slice(2);const DIR=path.resolve(A[0]);const OUT=path.resolve((A.indexOf('--out')>=0&&A[A.indexOf('--out')+1])||'win-smoke');fs.mkdirSync(OUT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let port=9400;const ps=c=>cp.execSync(`powershell -NoProfile -Command "${c}"`).toString();
function find(dir,re,depth=4){if(!fs.existsSync(dir)||depth<0)return null;for(const n of fs.readdirSync(dir)){const f=path.join(dir,n);const st=fs.statSync(f);if(st.isFile()&&re.test(n))return f;if(st.isDirectory()){const r=find(f,re,depth-1);if(r)return r}}return null}
function manifestLevel(exe){const b=fs.readFileSync(exe).toString('latin1');const m=/requestedExecutionLevel\s+level="(\w+)"/.exec(b);return m?m[1]:null}
async function run(name,exe,args=[]){port++;const t0=Date.now();const pr=cp.spawn(exe,[`--remote-debugging-port=${port}`].concat(args),{stdio:'ignore'});const R={name,exe,bytes:fs.statSync(exe).size,level:manifestLevel(exe)};
 let br;for(let i=0;i<180&&!br;i++){try{br=await chromium.connectOverCDP(`http://127.0.0.1:${port}`)}catch(e){await sleep(500)}}
 if(!br){R.ok=false;R.why='CDP 연결 실패';try{cp.execSync(`taskkill /PID ${pr.pid} /T /F`)}catch(e){}return R}
 try{const ctx=br.contexts()[0];let p=ctx.pages()[0];for(let i=0;!p&&i<60;i++){await sleep(500);p=ctx.pages()[0]}
  const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.waitForFunction(()=>window.__labReady===true,null,{timeout:90000});R.readyMs=Date.now()-t0;
  Object.assign(R,await p.evaluate(()=>({title:document.title,origin:location.origin,lab:Object.keys(window.__lab||{}).sort().join(','),r2:!!window.__R2TEST,files:[...document.querySelectorAll('input[type=file]')].map(x=>x.id),
   forced:document.querySelectorAll('[data-m],#sup-s,#sup-f,.labopts,.rcbox').length,ext:performance.getEntriesByType('resource').map(e=>e.name).filter(u=>!u.startsWith(location.origin)),
   nav:(()=>{try{location.href='https://example.com/';return 'attempted'}catch(e){return 'threw'}})()})));
  await sleep(1500);R.afterNavOrigin=await p.evaluate(()=>location.origin).catch(()=>'(page gone)');R.winOpen=await p.evaluate(()=>window.open('https://example.com/')===null);
  await p.screenshot({path:path.join(OUT,name+'.png')});R.pageErrors=errs;
  R.ok=R.lab==='REL,busy'&&!R.r2&&R.forced===0&&R.files.every(x=>x==='bp-bk-file')&&R.ext.length===0&&R.afterNavOrigin==='app://rpg2'&&R.winOpen&&R.level!=='requireAdministrator'&&!errs.length}
 catch(e){R.ok=false;R.why=String(e.message||e).slice(0,300)}
 try{await br.close()}catch(e){}try{cp.execSync(`taskkill /PID ${pr.pid} /T /F`)}catch(e){}await sleep(1500);return R}
(async()=>{const res=[];const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bp2ws-'));
 const zip=find(DIR,/-win-x64\.zip$/,0);if(zip){const x=path.join(tmp,'zip');ps(`Expand-Archive -LiteralPath '${zip}' -DestinationPath '${x}'`);res.push(await run('zip',find(x,/^Brain Park RPG2\.exe$/)))}
 const zipExe=res[0]&&res[0].exe;if(zipExe){fs.writeFileSync(path.join(path.dirname(zipExe),'portable.txt'),'portable');const r=await run('zip-portable-mode',zipExe);r.userdata=fs.existsSync(path.join(path.dirname(zipExe),'userdata'));r.ok=r.ok&&r.userdata;res.push(r)}
 const port1=find(DIR,/-portable-x64\.exe$/,0);if(port1)res.push(await run('portable-exe',port1));
 const setup=find(DIR,/-setup-x64\.exe$/,0);if(setup){const R={name:'installer',setup,bytes:fs.statSync(setup).size,level:manifestLevel(setup)};const t0=Date.now();
  try{cp.execFileSync(setup,['/S'],{timeout:180000});R.installMs=Date.now()-t0}catch(e){R.installErr=String(e.message).slice(0,200)}
  const base=path.join(process.env.LOCALAPPDATA||'','Programs');const exe=find(base,/^Brain Park RPG2\.exe$/,2);R.installedExe=exe;R.perUser=!!exe&&exe.startsWith(base);
  if(exe){const r=await run('installed',exe);Object.assign(R,{run:r});const un=find(path.dirname(exe),/^Uninstall .*\.exe$/,0);R.uninstaller=un;
   if(un){try{cp.execFileSync(un,['/S'],{timeout:180000})}catch(e){}await sleep(5000);R.removed=!fs.existsSync(exe);const ud=path.join(process.env.APPDATA||'','Brain Park RPG2');R.userDataAfterUninstall=fs.existsSync(ud)}}
  R.ok=!!(R.perUser&&R.run&&R.run.ok&&R.removed);res.push(R)}
 fs.writeFileSync(path.join(OUT,'windows-smoke.json'),JSON.stringify(res,null,1));console.log(JSON.stringify(res,null,1));process.exit(res.length>=3&&res.every(r=>r.ok)?0:1)})().catch(e=>{console.error(e);process.exit(2)});
