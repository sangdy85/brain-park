#!/usr/bin/env node
// 14차: 출시 모의 묶음(tools/rpg2-app-build.js) 검사 — 개발 기능 노출 없음·내장 합성 자료·CSP·외부 요청 0·저장 분리·파일 목록.
'use strict';
const {chromium,ctxOpts}=require('./_pw');const {serve}=require('./_util');const BUILD=require('../tools/rpg2-app-build');
const fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert');
const PORT=8996;let pass=0;const ok=(c,m)=>{assert.ok(c,m);pass++;console.log('  ✓ '+m)};
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bp2rel-'));BUILD.build({out:dir});
 const man=JSON.parse(fs.readFileSync(path.join(dir,'app-manifest.json'),'utf8'));const files=man.files.map(f=>f.path);
 ok(files.length>20&&files.includes('index.html')&&files.includes('app-backup.js'),`묶음 파일 ${files.length}개`);
 ok(!files.some(f=>/(^|\/)(sw\.js|.*\.safetensors|.*\.ckpt|.*\.csv|.*rc-bundle.*|.*heapsnapshot)$/i.test(f)||/^lab\/(gfx|art)\//.test(f)),'모델·원본·내부 자료 파일 없음');
 ok(!fs.readFileSync(path.join(dir,'app-content.js'),'utf8').includes('testHooks'),'출시 묶음에 검사 훅 표시 없음');
 const all=files.filter(f=>/\.(js|html|json|webmanifest|css)$/.test(f)).map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n');
 ok(!/AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}/.test(all),'비밀키·토큰 모양 문자열 없음');
 ok(!/googletagmanager|google-analytics|firebase|admob|facebook\.net|doubleclick|fonts\.googleapis/.test(all),'광고·분석·추적·외부 글꼴 주소 없음');
 const srv=await serve(PORT,dir);process.on('exit',()=>{try{srv.kill()}catch(e){}});await new Promise(r=>setTimeout(r,800));const br=await chromium.launch();const ctx=await br.newContext(ctxOpts({viewport:{width:390,height:844},serviceWorkers:'block'}));const p=await ctx.newPage();
 const errs=[],ext=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('request',r=>{if(!r.url().startsWith(`http://127.0.0.1:${PORT}/`)&&!/^(data|blob):/.test(r.url()))ext.push(r.url())});
 await p.addInitScript(()=>{window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI))});
 await p.addInitScript(()=>localStorage.setItem('brainpark-rpg2-save','OP'));
 await p.goto(`http://127.0.0.1:${PORT}/index.html#diag&labtest`);await p.waitForFunction(()=>window.__labReady===true,null,{timeout:30000});
 const dev=()=>p.evaluate(()=>({files:[...document.querySelectorAll('input[type=file]')].map(x=>x.id),forced:document.querySelectorAll('[data-m],#sup-s,#sup-f,.labopts,.rcbox,#lo-rec').length,
  lab:Object.keys(window.__lab||{}).sort().join(','),r2:!!window.__R2TEST,diag:document.body.classList.contains('diag'),txt:document.body.innerText}));
 let s=await dev();ok(s.files.every(id=>id==='bp-bk-file'),'파일 선택은 백업 복원뿐 (비공개 원본 선택 없음)');ok(s.forced===0,'강제 성공·실패·시험 옵션 단추 없음');
 ok(s.lab==='REL,busy'&&!s.r2&&!s.diag,'#diag·#labtest 주소로도 개발 진단·검사 훅이 켜지지 않음');
 await p.click('[data-c="mage"]');await p.waitForSelector('#tabs button[data-t]',{timeout:8000}).catch(async e=>{await p.screenshot({path:'/tmp/s14/relfail.png'});console.log(await p.evaluate(()=>({cls:document.body.className,tabs:document.getElementById('tabs').outerHTML.slice(0,300)})));throw e});
 for(const t of ['kingdom','adv','me','bag','shop','job']){await p.click(`#tabs button[data-t="${t}"]`);await p.waitForTimeout(250);s=await dev();ok(s.forced===0&&s.files.every(id=>id==='bp-bk-file'),`${t} 화면: 개발 기능 없음`)}
 ok(await p.evaluate(()=>document.querySelectorAll('#adv [data-ch]').length)===24,'내장 합성 자료로 24장 표시 (자료 불러오기 없음)');
 const keys=await p.evaluate(()=>Object.keys(localStorage));ok(keys.filter(k=>k!=='brainpark-rpg2-save').every(k=>k.startsWith('bp2lab-app:')),'앱 저장 키는 bp2lab-app: 만');
 ok(await p.evaluate(()=>localStorage.getItem('brainpark-rpg2-save'))==='OP','운영 저장 모양 키 그대로');
 ok(await p.evaluate(()=>typeof window.__bpBack==='function'&&window.__bpBack()===true&&document.querySelector('#tabs button[data-t="adv"].on')!=null),'뒤로 버튼: 다른 탭 → 모험');
 ok(await p.evaluate(()=>window.__bpBack()===false),'뒤로 버튼: 모험에서는 앱으로 넘김');
 ok((await p.evaluate(()=>window.__csp)).length===0,'CSP 위반 0건');ok(ext.length===0,'외부 요청 0건'+(ext.length?': '+ext.join(' '):''));ok(errs.length===0,'페이지·콘솔 오류 0건'+(errs.length?': '+errs.join(' | '):''));
 await br.close();srv.kill();console.log(`rpg2-app-release: ${pass} 통과`);process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
