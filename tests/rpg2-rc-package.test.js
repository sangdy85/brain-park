// 8차: 출시 후보 시험판 패키지 — zip 하나(시험 화면 정적 파일 + 로컬 서버 + 안내 + 버전 기록), 운영 화면·비공개 원본 없음,
//   압축을 풀어 rc-server.js 로 열고 합성 묶음을 골라 개발자 도구 없이 시작, 운영 저장 키는 읽지도 쓰지도 않음.
'use strict';
const {chromium}=require('playwright');const {check,done}=require('./_util');const PKG=require('../tools/rpg2-rc-package.js');const RC=require('../tools/rpg2-rc-bundle.js');
const fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');const {synthV12,V3}=require('./_synth-v12');
const PORT=+process.env.PORT||8901;
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'r8pkg-'));const f=n=>path.join(tmp,n);
 const r=PKG.build({label:'검사'});fs.writeFileSync(f('rc.zip'),r.zip);const m=r.manifest;
 check(m.files.some(x=>x.path==='lab/rpg2-lab.html')&&m.files.some(x=>x.path==='rpg2/lab-ui.js')&&m.files.some(x=>x.path==='assets/present.js'),'시험 화면·스크립트·그림 목록 포함 ('+m.files.length+'개)');
 check(!m.files.some(x=>/^index\.html$|^sw\.js$|\.csv$|rc-bundle|monster_balance/i.test(x.path)),'운영 화면·서비스 워커·비공개 원본 없음');
 check(m.policy.lab&&m.policy.bundle&&m.commit&&m.files.every(x=>x.sha&&x.bytes>0),'버전 기록: 코드 '+m.commit+' · 정책 '+m.policy.lab+' · '+m.policy.bundle);
 const out=path.join(tmp,'x');cp.execFileSync('python3',['-c','import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;z.extractall(sys.argv[2])',f('rc.zip'),out]);
 check(fs.existsSync(path.join(out,'README-RC.txt'))&&fs.existsSync(path.join(out,'rc-server.js'))&&fs.existsSync(path.join(out,'rc-manifest.json')),'zip 이 정상이고 안내·서버·기록 포함');
 const rd=fs.readFileSync(path.join(out,'README-RC.txt'),'utf8');check(['[PC]','[모바일]','초기화','[오류 확인]'].every(k=>rd.includes(k)),'안내에 PC·모바일 실행·초기화·오류 확인');
 check(PKG.refsOf('<script src="../rpg2/a.js"></script>','lab/x.html')[0]==='rpg2/a.js','상대 경로 계산');
 let ext=false;try{PKG.refsOf('<script src="https://cdn.example/x.js"></script>','lab/x.html')}catch(_){ext=true}check(ext,'외부 주소 스크립트는 거부');
 // 묶음 (합성)
 fs.writeFileSync(f('plan.csv'),'chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n');fs.writeFileSync(f('v12.json'),JSON.stringify(synthV12()));fs.writeFileSync(f('rv3.json'),JSON.stringify(V3));
 fs.writeFileSync(f('b.json'),JSON.stringify(RC.make({master:path.join(__dirname,'fixtures/ep1-synthetic.json'),plan:f('plan.csv'),v12:f('v12.json'),rv3:f('rv3.json')})));
 const srv=cp.spawn(process.execPath,[path.join(out,'rc-server.js'),String(PORT)],{stdio:['ignore','pipe','inherit']});await new Promise(res=>srv.stdout.once('data',res));
 const br=await chromium.launch();const errs=[];
 try{const ctx=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto(`http://127.0.0.1:${PORT}/`);await p.evaluate(()=>{localStorage.setItem('brainpark-rpg2-save','{"op":1}');localStorage.setItem('brainpark-progress','keep')});
  await p.goto(`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#tabs&gui=0`);   // 묶음 정보 확인은 기존 탭 화면으로 (게임형 화면은 rpg2-gui 검사)
  await p.waitForFunction(()=>window.__labReady===true);
  await p.setInputFiles('#rcfile',f('b.json'));await p.waitForSelector('#usem');await p.click('[data-c="tao"]');await p.waitForSelector('#tabs button[data-t]');
  await p.click('#tabs button[data-t="me"]');const info=await p.evaluate(()=>(document.querySelector('.rcinfo')||{}).textContent||'');
  check(/synthetic-v12/.test(info)&&/lab-1/.test(info),'내 정보 화면에 묶음·정책 버전 표시 ('+info.slice(0,80)+')');
  await p.reload();await p.waitForFunction(()=>window.__labReady===true);check(await p.evaluate(()=>!!window.__lab.L.master&&!!window.__lab.L.jobs),'새로고침해도 묶음 자동 복구');
  const ks=await p.evaluate(()=>Object.keys(localStorage));check(ks.filter(k=>/^brainpark-/.test(k)).sort().join()==='brainpark-progress,brainpark-rpg2-save'&&await p.evaluate(()=>localStorage.getItem('brainpark-rpg2-save')==='{"op":1}'),'운영 저장 키는 그대로 (읽기·쓰기 없음)');
  check(ks.filter(k=>!/^brainpark-/.test(k)).every(k=>/^bp2lab:/.test(k)),'시험판 저장은 bp2lab: 키만');
  const nf=await p.goto(`http://127.0.0.1:${PORT}/index.html`);check(nf.status()===404,'패키지에는 운영 화면이 없음 (404)');
  check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
 }finally{await br.close();srv.kill();await new Promise(r=>{if(!srv||srv.exitCode!==null||srv.signalCode)return r();srv.once('exit',r);setTimeout(r,5000)});/* Windows: 꺼진 서버가 폴더를 놓은 뒤 지움 */fs.rmSync(tmp,{recursive:true,force:true})}
 done('8차 시험판 패키지')})();
