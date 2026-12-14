#!/usr/bin/env node
// 14차: 출시 앱 백업·복원 (platform/common/app-backup.js). 합성 자료만. 브라우저(Chromium 기본, PW_BROWSER 로 바꿈).
//  1) 실제 입력으로 조금 플레이 → 백업 파일(화면 버튼 → 내려받기) → 기록 지우기 → 파일로 복원 → 상태·장부 같음
//  2) 손상·편집(SHA 불일치)·다른 키·다른 종류·전투 중 복원 거부, 3) 앱 밖 키(운영 저장 모양)는 읽지도 바꾸지도 않음
'use strict';
const {chromium,ctxOpts}=require('./_pw');const {serve}=require('./_util');const {makePlayer,seedInit}=require('./rpg2-app-play');const BUILD=require('../tools/rpg2-app-build');
const fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert');
const PORT=8994;let pass=0;const ok=(c,m)=>{assert.ok(c,m);pass++;console.log('  ✓ '+m)};
const snap=p=>p.evaluate(async()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const keys=Object.keys(localStorage).filter(k=>k.startsWith('bp2lab-app:')).sort();
 const has=(await indexedDB.databases()).some(x=>x.name==='brainpark-rpg2-lab-app-ledger');const n=!has?'':await new Promise(r=>{const q=indexedDB.open('brainpark-rpg2-lab-app-ledger');q.onsuccess=()=>{const db=q.result;const ss=['meta','rec','quar'].filter(x=>db.objectStoreNames.contains(x));if(!ss.length){db.close();r('');return}const t=db.transaction(ss,'readonly');const o={};let k=0;ss.forEach(x=>{const c=t.objectStore(x).getAll();c.onsuccess=()=>{o[x]=c.result;if(++k===ss.length){db.close();r(JSON.stringify(o))}}})};q.onerror=()=>r('err')});
 const raw={};keys.forEach(k=>raw[k]=localStorage.getItem(k));return {d:JSON.stringify(d),keys,raw,rec:n,cls:d&&d.cls}});
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bp2bk-'));BUILD.build({out:dir,'test-hooks':true});const srv=await serve(PORT,dir);process.on('exit',()=>{try{srv.kill()}catch(e){}});await new Promise(r=>setTimeout(r,800));
 const br=await chromium.launch();const ctx=await br.newContext(ctxOpts({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true}));await ctx.addInitScript(seedInit(11));
 const p=require('./_gui-nav').wrap(await ctx.newPage());const errs=[];/* 출시 모의는 게임형 화면(lab-gui.js)이 켜져 있음: 탭·챕터 누르기를 새 화면 조작으로 옮김 */p.on('console',m=>{if(/warn|error/.test(m.type()))console.log('   [console] '+m.text())});p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto(`http://127.0.0.1:${PORT}/index.html`);await p.evaluate(()=>localStorage.setItem('brainpark-rpg2-save','OPERATIONAL-SHAPE-DO-NOT-TOUCH'));
 const R=await makePlayer({seed:11,minutes:1.2}).run(p,'mage');await p.waitForFunction(()=>!window.__lab.busy,null,{timeout:60000});
 let S1=await snap(p);for(let i=0;i<20;i++){await p.waitForTimeout(500);const t=await snap(p);if(t.d===S1.d&&t.rec===S1.rec&&JSON.stringify(t.raw)===JSON.stringify(S1.raw))break;S1=t}
 ok(S1.cls==='mage'&&R.battles>0&&S1.keys.length>0,`플레이 기록 생김 (전투 ${R.battles}회, 저장 키 ${S1.keys.length}개, 장부 ${S1.rec.length}자)`);
 // 화면 버튼으로 백업 파일 저장
 await p.click('#backup');await p.waitForSelector('#bp-backup[open]');const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#bp-bk-save')]);
 const file=path.join(dir,'bk.json');await dl.saveAs(file);const txt=fs.readFileSync(file,'utf8');const J=JSON.parse(txt);
 ok(/^brainpark-rpg2-backup-\d{8}\.json$/.test(dl.suggestedFilename()),'백업 파일 이름 '+dl.suggestedFilename());
 ok(J.kind==='bp2-app-backup'&&/^[0-9a-f]{64}$/.test(J.sha256)&&Object.keys(J.ls).every(k=>k.startsWith('bp2lab-app:')),'백업 파일: 종류·SHA-256·앱 키만');
 ok(!txt.includes('OPERATIONAL-SHAPE'),'앱 밖 키(운영 저장 모양)는 백업에 안 들어감');
 await p.click('#bp-bk-close');
 // 기록 지우기 → 빈 상태
 await p.click('#reset');await Promise.all([p.waitForEvent('load',{timeout:20000}),p.click('#cyes')]);await p.waitForFunction(()=>window.__labReady===true);
 const S0=await snap(p);ok(!S0.cls&&S0.d!==S1.d,'기록 지우기 뒤 빈 상태');
 // 화면에서 파일로 복원
 await p.click('#backup');await p.waitForSelector('#bp-backup[open]');const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#bp-bk-load')]);
 await Promise.all([p.waitForEvent('load',{timeout:20000}),fc.setFiles(file)]).catch(async e=>{throw new Error('복원 화면: '+await p.textContent('#bp-bk-msg')+' / '+e.message)});await p.waitForFunction(()=>window.__labReady===true);
 const S2=await snap(p);if(S2.d!==S1.d){const a=JSON.parse(S1.d),b=JSON.parse(S2.d);const diff=Object.keys(Object.assign({},a,b)).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).map(k=>k+': '+JSON.stringify(a[k]).slice(0,200)+' → '+JSON.stringify(b[k]).slice(0,200));console.log('  다른 칸:',diff.join('\n    '))}ok(S2.d===S1.d,'복원 뒤 게임 상태 같음');{const dk=Object.keys(Object.assign({},S2.raw,J.ls)).filter(k=>S2.raw[k]!==J.ls[k]);if(dk.length)console.log('  백업과 다른 키:',dk.map(k=>k+' '+String(J.ls[k]).slice(0,120)+' → '+String(S2.raw[k]).slice(0,120)).join('\n    '));ok(!dk.length,'복원 뒤 저장 값이 백업 파일과 글자까지 같음')}ok(S2.rec===S1.rec,`복원 뒤 장부(IndexedDB) 같음`);ok(JSON.stringify(S2.keys)===JSON.stringify(S1.keys),'복원 뒤 저장 키 같음');
 ok(await p.evaluate(()=>localStorage.getItem('brainpark-rpg2-save'))==='OPERATIONAL-SHAPE-DO-NOT-TOUCH','앱 밖 키 그대로');
 // 거부
 const why=t=>p.evaluate(t=>window.BPBackup.check(t).then(r=>r.ok?'ok':r.why),t);
 ok(await why(txt)==='ok','원본 파일 검사 통과');
 const ed=JSON.parse(txt);const k0=Object.keys(ed.ls)[0];ed.ls[k0]=ed.ls[k0]+' ';ok(await why(JSON.stringify(ed))==='sha','내용 편집 → SHA 불일치 거부');
 const bad=JSON.parse(txt);bad.ls['brainpark-rpg2-save']='x';ok(await why(JSON.stringify(bad))==='key','앱 밖 키를 쓰려는 파일 거부');
 ok(await why(JSON.stringify({kind:'other'}))==='kind','다른 종류 거부');ok(await why('{oops')==='json','깨진 JSON 거부');ok(await why(txt.slice(0,txt.length/2))==='json','잘린 파일 거부');
 ok(await p.evaluate(t=>window.BPBackup.check(t).then(c=>{Object.defineProperty(window.__lab,'busy',{get:()=>true,configurable:true});return window.BPBackup.restore(c.data)}).then(r=>r.why),txt)==='busy','전투 중(busy) 복원 거부');
 ok(errs.length===0,'페이지 오류 0건'+(errs.length?': '+errs.join(' | '):''));
 await br.close();srv.kill();console.log(`rpg2-app-backup: ${pass} 통과`);process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
