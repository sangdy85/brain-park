// 9차: 시험판 zip 을 실제로 풀어 그 안의 rc-server.js 로 켜고, 사용자가 하는 순서대로 한 바퀴 플레이한다 (합성 자료 묶음).
//   ① zip 무결성: SHA256SUMS.txt·rc-manifest.json(파일별 전체 SHA256) 이 풀린 파일과 같음, Windows 시작·종료(.bat, CRLF) 포함
//   ② 직업 선택 ③ 데이터(묶음) 불러오기(잘못된 묶음은 통째로 거부) ④ 실제 미니게임 전투(화면 입력) ⑤ 챕터 진행(CH1 완료) ⑥ 장비 착용(화면 버튼)
//   ⑦ 물약 사기·쓰기(화면 버튼) ⑧ 왕국 건설(화면 버튼) ⑨ 종료·재실행(서버 --stop → 다시 켜기, 브라우저도 닫았다 다시 열기 → 진행 그대로)
//   ⑩ 저장 복구(본 저장 손상 → 정상 백업으로 되살림, 손상본 보존) ⑪ 시험 자료 초기화(시험 키만 지움, 운영 키 그대로)
// 시험 설정(운영 보상 아님, 격리된 시험 저장에서만): 자연 드롭이 없으면 합성 상자 1개(qa 표시), 건설·물약 골드가 모자라면 그만큼만 골드 — 결과 JSON 에 기록.
'use strict';
const {chromium,ctxOpts}=require('./_pw');const {check,done}=require('./_util');const PKG=require('../tools/rpg2-rc-package.js');const RC=require('../tools/rpg2-rc-bundle.js');const PLAY=require('./_mg2play');
const fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process'),crypto=require('crypto');const {synthV12,V3}=require('./_synth-v12');
const PORT=+process.env.PORT||8902,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
const st=p=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const cv=LAB.chapterView(L);return {cls:d&&d.cls,on:!!(d&&d.labBattle&&!d.labBattle.end),end:d&&d.labBattle&&d.labBattle.end,gold:d&&d.gold,hp:d&&d.hp,maxHp:d&&d.maxHp,
 done:cv?cv.list.filter(c=>c.state==='done').map(c=>c.ch):[],hunt:d&&d.labHunt&&{mode:d.labHunt.mode,done:d.labHunt.done},drops:((d&&d.drops)||[]).length,eq:d&&d.eq&&Object.assign({},d.eq),pots:Object.assign({},(d&&d.labPotions)||{}),kd:Object.assign({},(d&&d.kingdom&&d.kingdom.b)||{})}});
let MG=0;
async function turn(p,io){await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});await p.waitForSelector('[data-use]:not([disabled]),#sup:not([disabled])',{timeout:20000});
 await p.click((await p.$('#sup:not([disabled])'))?'#sup':'[data-use]:not([disabled])');
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');MG++;
 const gid=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});await (gid==='mg2:oddone'?PLAY.LG.solveOdd(p,io):PLAY.LG.solveStroop(p,io,false)).catch(()=>{});
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
 for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p)}
const tab=(p,t)=>p.click(`#tabs button[data-t="${t}"]`);
const confirmYes=async p=>{await p.waitForSelector('#confirm',{state:'visible',timeout:3000}).then(()=>p.click('#cyes')).catch(()=>{})};
const server=dir=>new Promise((res,rej)=>{const s=cp.spawn(process.execPath,[path.join(dir,'rc-server.js'),String(PORT)],{cwd:dir,stdio:['ignore','pipe','inherit']});s.stdout.once('data',()=>res(s));s.once('exit',c=>rej(new Error('서버 종료 '+c)))});
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'r9play-'));const f=n=>path.join(tmp,n);const out=f('x'),prof=f('profile');const R={setup:[]};let srv=null,ctx=null;const errs=[];
 try{const r=PKG.build({label:'9차 검사'});fs.writeFileSync(f('rc.zip'),r.zip);
  check(r.zipSha256===sha256(r.zip)&&/^[0-9a-f]{64}$/.test(r.zipSha256),'zip 전체 SHA256 ('+r.zipSha256.slice(0,16)+'…)');
  cp.execFileSync('python3',['-c','import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;z.extractall(sys.argv[2])',f('rc.zip'),out]);
  const sums=fs.readFileSync(path.join(out,'SHA256SUMS.txt'),'utf8').trim().split('\n').map(l=>l.split('  '));
  check(sums.length>50&&sums.every(([h,n])=>sha256(fs.readFileSync(path.join(out,n)))===h),'SHA256SUMS.txt: 풀린 파일 '+sums.length+'개 모두 일치');
  const m=JSON.parse(fs.readFileSync(path.join(out,'rc-manifest.json'),'utf8'));
  check([...m.files,...m.extra].every(x=>/^[0-9a-f]{64}$/.test(x.sha256)&&sha256(fs.readFileSync(path.join(out,x.path)))===x.sha256),'rc-manifest.json: 파일별 전체 SHA256 일치 ('+(m.files.length+m.extra.length)+'개)');
  const bat=fs.readFileSync(path.join(out,'start-rc.bat'),'utf8'),sbat=fs.readFileSync(path.join(out,'stop-rc.bat'),'utf8');
  check(/node rc-server\.js 8765 --open/.test(bat)&&/python -m http\.server 8765 --bind 127\.0\.0\.1/.test(bat)&&/node rc-server\.js --stop/.test(sbat)&&!/[^\r]\n/.test(bat+sbat)&&/^[\x00-\x7f]*$/.test(bat+sbat),'Windows 시작·종료 파일 (CRLF, 영문 메시지, Node 없으면 Python)');
  // 묶음 (합성)
  fs.writeFileSync(f('plan.csv'),'chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n');fs.writeFileSync(f('v12.json'),JSON.stringify(synthV12()));fs.writeFileSync(f('rv3.json'),JSON.stringify(V3));
  fs.writeFileSync(f('b.json'),JSON.stringify(RC.make({master:path.join(__dirname,'fixtures/ep1-synthetic.json'),plan:f('plan.csv'),v12:f('v12.json'),rv3:f('rv3.json')})));
  srv=await server(out);check(fs.existsSync(path.join(out,'rc-server.pid')),'서버 켜짐 (rc-server.pid 기록)');
  const launch=async()=>{ctx=await chromium.launchPersistentContext(prof,ctxOpts({viewport:{width:1280,height:800},serviceWorkers:'block'}));const p=ctx.pages()[0]||await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));return p};
  let p=await launch();let io=PLAY.LG.input(p,null);
  await p.goto(`http://127.0.0.1:${PORT}/`);await p.evaluate(()=>{localStorage.setItem('brainpark-rpg2-save','{"op":1}')});
  await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);
  // ③ 데이터 불러오기 ② 직업 선택
  // 잘못된 묶음(마스터에 없는 챕터)은 통째로 거부: 일부(마스터만) 들어가지 않음
  fs.writeFileSync(f('bad.csv'),'chapter,battle,monster,count\n1,1,SYN_A1,1\n2,1,SYN_A3,1\n');
  fs.writeFileSync(f('bad.json'),JSON.stringify(RC.make({master:path.join(__dirname,'fixtures/ep1-synthetic.json'),plan:f('bad.csv'),v12:f('v12.json'),rv3:f('rv3.json')})));
  await p.setInputFiles('#rcfile',f('bad.json'));await p.waitForFunction(()=>/묶음 거부/.test(document.body.textContent),null,{timeout:10000}).catch(()=>{});
  check(await p.evaluate(()=>/묶음 거부: 챕터 편성/.test(document.body.textContent)&&!window.__lab.L.master&&!window.__lab.L.jobs&&!Object.keys(localStorage).some(k=>/^bp2lab:(master|plan|v12)/.test(k))),'잘못된 묶음은 통째로 거부 (마스터·편성·스킬 아무것도 안 들어감)');
  await p.reload();await p.waitForFunction(()=>window.__labReady===true);
  await p.setInputFiles('#rcfile',f('b.json'));await p.waitForFunction(()=>!!window.__lab.L.master&&!!window.__lab.L.jobs,null,{timeout:15000}).catch(()=>{});if(process.env.DBG)console.log(await p.evaluate(()=>({log:(document.getElementById('log')||document.body).textContent.slice(-400),m:!!window.__lab.L.master,j:!!window.__lab.L.jobs})));await p.waitForSelector('#usem');check(await p.evaluate(()=>!!window.__lab.L.master&&!!window.__lab.L.jobs),'데이터 묶음 불러오기 (마스터·직업 v12)');
  await p.click('[data-c="sword"]');await p.waitForSelector('#tabs button[data-t]');check((await st(p)).cls==='sword','직업 선택 (검사)');
  // ④ 실제 미니게임 전투 ⑤ 챕터 진행
  await tab(p,'adv');await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');await p.click('#adv [data-ch="1"]');await idle(p);
  let wins=0,loss=0;for(let b=0;b<6;b++){let s=await st(p);if(s.done.includes(1))break;
   if(!s.on){if(!s.hunt||s.hunt.done||s.hunt.mode!=='chapter')break;await tab(p,'battle');await p.waitForSelector('#bstart',{timeout:20000});await p.click('#bstart');await idle(p)}
   for(let k=0;k<30;k++){if(!(await st(p)).on)break;await turn(p,io)}s=await st(p);if(s.end==='win')wins++;else{loss++;break}}
  const s1=await st(p);R.battle={wins,loss,minigames:MG};check(MG>0&&wins>=1,'실제 미니게임 전투 (화면 입력 미니게임 '+MG+'번, 승리 '+wins+')');
  check(s1.done.includes(1),'챕터 진행: CH1 완료 ('+s1.done.join(',')+')');
  // 왕국 복귀 (화면 버튼)
  await tab(p,'kingdom');await p.waitForSelector('#kret');await p.click('#kret');await idle(p);
  // ⑥ 장비 착용
  let s=await st(p);R.setup.push('자연 드롭 '+s.drops+'개');await tab(p,'bag');
  // 상자를 하나 열 때마다 목록이 다시 그려지므로, 매번 남은 첫 상자를 새로 찾아 누른다 (12차: 미리 잡아 둔 요소는 다시 그린 뒤 떨어져 나가 WebKit 에서 실패)
  for(let i=0;i<30&&await p.evaluate(()=>!!document.querySelector('[data-b]'));i++){await p.click('[data-b]');await idle(p)}
  const wearable=()=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const w=new Set(Object.values(d.eq||{}));const it=d.bag.find(x=>x&&x.uid&&!w.has(x.uid)&&window.BP2.EQUIP.canEquip(d,x.uid,{allowTest:true}).ok);return it?it.uid:null});
  let nu=await wearable();
  if(!nu){R.setup.push('착용 가능한 자연 드롭 없음 → 합성 Lv1 상자 1개 (qa)');await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-rc-box',d=>{const L=window.__lab.LAB;const bid=L.boxIdOf('qa-rc-box-1',d);d.drops.push({lv:1,kind:'weapon',from:'SYN_A1',slots:window.BP2.DATA.DROP_KIND_SLOTS.weapon,pending:17,at:Date.now(),bid,lab:true,qa:'합성 상자 (시험판 흐름 검사)'});return {ok:true}}));
   await tab(p,'me');await tab(p,'bag');await p.waitForSelector('[data-b]');await p.click('[data-b]');await idle(p);nu=await wearable()}
  let eqOk=false;if(nu){await p.click(`[data-u="${nu}"]`);const en=await p.$('#d-eq:not([disabled])');if(en){await en.click();await idle(p);eqOk=Object.values((await st(p)).eq).includes(nu)}else R.equipWhy=await p.evaluate(()=>document.getElementById('detail').textContent.slice(0,120))}
  check(eqOk,'장비 착용: 상자 열기 → 가방에서 고르기 → 착용 버튼 ('+(R.equipWhy||nu)+')');
  // ⑦ 물약 사기·쓰기
  s=await st(p);if(s.gold<20){R.setup.push('물약 골드 부족 → '+(20-s.gold)+' 골드 (시험 설정)');await p.evaluate(g=>window.__lab.L.SAVE.tx('qa-rc-gold',d=>{d.gold+=g;return {ok:true}}),20-s.gold)}
  /* 2026-12-15 등급별 물약 상점: 하급 체력 물약 낱개 1개 → 구매 확인창 */await tab(p,'shop');await p.waitForSelector('[data-offer$="~1"]');await p.click('[data-offer$="~1"]');await p.waitForSelector('#confirm.ps-ask');await p.click('#cyes');await idle(p);const pb=(await st(p)).pots['hp-t1']|0;
  /* 물약은 이긴 전투 뒤 다음 전투 전만 → 시험 설정: 2전투 사냥 1전 승리 상태를 넣고, 확인 뒤 지움 */await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-rc-hurt',d=>{const B=window.BP2;d.hp=1;d.labHunt={id:'qa-rc-gap',mode:'qa',encounters:[{ids:[]},{ids:[]}],at:1,done:false};B.LAB_SHOP.startAttempt(d,'qa-rc-gap',B.STORE.maxHp(d),null);return {ok:true}}));R.setup.push('물약 확인용 HP 1·전투 사이 상태 (시험 설정)');await p.click('#tabs button[data-t="me"]');await tab(p,'shop');
  await p.waitForSelector('[data-pu="hp-t1"]:not([disabled])');const hp0=(await st(p)).hp;await p.click('[data-pu="hp-t1"]');await idle(p);const s2=await st(p);await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-rc-clear',d=>{d.labHunt=null;d.labPotAtt=null;return {ok:true}}));R.potLog=await p.evaluate(()=>(document.getElementById('log')||document.body).textContent.slice(0,300));
  check(pb===1&&(s2.pots['hp-t1']|0)===0&&s2.hp>hp0,'물약 사기·쓰기 (HP '+hp0+'→'+s2.hp+', 산 뒤 '+pb+'개, 쓴 뒤 '+(s2.pots['hp-t1']|0)+'개) '+(s2.hp>hp0?'':R.potLog));
  // ⑧ 왕국 건설
  await tab(p,'kingdom');const cost=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return window.BP2.LAB_KINGDOM.costOf(d.kingdom,'hall')});s=await st(p);
  if(s.gold<cost){R.setup.push('건설 골드 부족 → '+(cost-s.gold)+' 골드 (시험 설정)');await p.evaluate(g=>window.__lab.L.SAVE.tx('qa-rc-gold2',d=>{d.gold+=g;return {ok:true}}),cost-s.gold);await tab(p,'me');await tab(p,'kingdom')}
  const hall0=(await st(p)).kd.hall|0;await p.waitForSelector('[data-k="hall"]:not([disabled])');await p.click('[data-k="hall"]');await idle(p);const s3=await st(p);
  check((s3.kd.hall|0)===hall0+1,'왕국 건설 (회관 Lv'+hall0+'→'+(s3.kd.hall|0)+')');
  // ⑨ 종료·재실행
  await ctx.close();ctx=null;const st0=JSON.stringify({done:s3.done,eq:s3.eq,pots:s3.pots,kd:s3.kd,gold:s3.gold});
  const ex=new Promise(r=>srv.once('exit',r));cp.execFileSync(process.execPath,[path.join(out,'rc-server.js'),'--stop'],{cwd:out});await ex;srv=null;
  check(!fs.existsSync(path.join(out,'rc-server.pid')),'서버 끄기 (node rc-server.js --stop = stop-rc.bat 과 같은 명령)');
  srv=await server(out);p=await launch();io=PLAY.LG.input(p,null);await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.waitForSelector('#tabs button[data-t]');
  const s4=await st(p);check(JSON.stringify({done:s4.done,eq:s4.eq,pots:s4.pots,kd:s4.kd,gold:s4.gold})===st0&&await p.evaluate(()=>!!window.__lab.L.master),'종료·재실행 뒤 진행 그대로 (묶음 자동 복구, 챕터·장비·물약·건설·골드)');
  // ⑩ 저장 복구
  const keys=await p.evaluate(()=>Object.keys(localStorage).filter(k=>/^bp2lab:/.test(k)));R.keys=keys;
  await p.evaluate(()=>localStorage.setItem('bp2lab:brainpark-rpg2-v1','{"broken":'));await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.waitForSelector('#tabs button[data-t]',{timeout:10000}).catch(()=>{});
  const s5=await st(p);const kept=await p.evaluate(()=>localStorage.getItem('bp2lab:brainpark-rpg2-corrupt-v1'));
  check(s5.cls==='sword'&&JSON.stringify(s5.kd)===JSON.stringify(s4.kd)&&s5.done.includes(1)&&!!kept,'저장 복구: 본 저장 손상 → 정상 백업으로 되살림 (손상본 보존)');
  // ⑪ 시험 자료 초기화
  await p.click('#reset');await Promise.all([p.waitForNavigation({waitUntil:'load',timeout:20000}),p.click('#cyes')]);await p.waitForFunction(()=>window.__labReady===true);
  const left=await p.evaluate(()=>Object.keys(localStorage));
  check(!left.some(k=>/^bp2lab:/.test(k)&&!/rc/i.test(k))&&left.includes('brainpark-rpg2-save')&&await p.evaluate(()=>localStorage.getItem('brainpark-rpg2-save')==='{"op":1}'),'시험 자료 초기화: 시험 키만 지움, 운영 키 그대로 (남은 키 '+left.join(',')+')');
  check(await p.evaluate(()=>!window.__lab.LAB.read(window.__lab.L)||!window.__lab.LAB.read(window.__lab.L).cls),'초기화 뒤 새 캐릭터 상태');
  check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
  if(process.env.RCPLAY_OUT)fs.writeFileSync(process.env.RCPLAY_OUT,JSON.stringify(R,null,1));console.log('시험 설정:',R.setup.join(' / '));
 }finally{if(ctx)await ctx.close().catch(()=>{});if(srv)srv.kill();await new Promise(r=>{if(!srv||srv.exitCode!==null||srv.signalCode)return r();srv.once('exit',r);setTimeout(r,5000)});/* Windows: 꺼진 서버가 폴더를 놓은 뒤 지움 */fs.rmSync(tmp,{recursive:true,force:true})}
 done('9차 시험판 플레이 흐름')})();
