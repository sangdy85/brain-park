// 2026-12-15 통합 시험판(proto, 디자인 C + 고급 전투 연출 ACX) 전투 화면에서 미니게임 실제 입력 — 4직업 × 4스킬 등급 = 16판
// 실제 스킬 버튼 클릭 → 전투 위 미니게임(새 15종, 최종 난이도 프로필) → 실제 입력 풀이 → 결과 알림 → 공격 연출 → 다음 차례까지.
// proto 의 초필살기 칸은 디자인 시안에서 '모양만'(게이지 표시)이라 여기서는 검사하지 않는다 → 초필살기는 rpg2-mg2-battle20.js(시험 화면)에서 검사.
// node tests/rpg2-mg2-proto16.js [mobile] [--out file]   (app 폴더 = 이 파일의 ../../)
'use strict';
const {chromium}=require('playwright');const {spawn}=require('child_process'),http=require('http');
const serve=(port,root)=>{const pr=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});return new Promise((ok,no)=>{let n=0;const t=setInterval(()=>{http.get('http://127.0.0.1:'+port+'/proto/index.html',r=>{r.resume();clearInterval(t);ok(pr)}).on('error',()=>{if(++n>80){clearInterval(t);pr.kill();no(new Error('server'))}})},100)})};const path=require('path'),fs=require('fs');
const {SOLVE,mkAll}=require('./rpg2-mg2-real600.js');
const args=process.argv.slice(2);const MOB=args.includes('mobile');const oi=args.indexOf('--out'),OUT=oi>=0?args[oi+1]:path.join(__dirname,'../../../reports/proto16'+(MOB?'-mobile':'')+'.json');
const PORT=+process.env.PORT||8815,APP=path.join(__dirname,'../..');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CLS=['sword','mage','archer','tao'],CATS=['sub','main','power','ult'];
(async()=>{const srv=await serve(PORT,APP);const br=await chromium.launch();const rows=[];
 try{for(const cls of CLS)for(let ti=0;ti<CATS.length;ti++){const cat=CATS[ti];const row={cls,cat,errs:[]};
  const ctx=await br.newContext(MOB?{viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1}:{viewport:{width:1280,height:720}});
  await ctx.addInitScript(()=>{window.__R2TEST=true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,160)));
  const cdp=MOB?await ctx.newCDPSession(p):null;const io=mkAll(p,cdp);
  try{await p.goto(`http://127.0.0.1:${PORT}/proto/index.html?s=battle&cls=${cls}&age=8&seed=${100+ti}&acct=t${cls}`);
   await p.waitForSelector(`.gm-skill[data-cat="${cat}"]:not([disabled])`,{timeout:40000});row.acx=await p.evaluate(()=>!!(window.ACX&&ACX.opts&&ACX.opts.on));
   await sleep(800);await io.tap(`.gm-skill[data-cat="${cat}"]`);
   await p.waitForSelector('.b-mg .m2-start',{timeout:30000});row.firstRun=await p.evaluate(()=>!!document.querySelector('.b-mg .m2-first'));
   row.cfg=await p.evaluate(()=>({id:__m2.S.id,tier:__m2.S.cfg.tier,age:__m2.S.cfg.age,timeSec:__m2.S.cfg.timeSec}));const id=row.cfg.id;
   await io.tap('.b-mg .m2-start');const t0=Date.now();row.retries=0;
   while(Date.now()-t0<360000){const s=await p.evaluate(()=>window.__m2&&__m2.S?{ph:__m2.S.phase,res:__m2.S.result}:{ph:'gone'}).catch(()=>({ph:'gone'}));if(s.res||s.ph==='done'||s.ph==='gone')break;
    if(s.ph==='wait'){await sleep(250);await io.tap('.m2-retry');row.retries++;continue}
    if(s.ph==='memorize'&&!['mg2:instantmemory','mg2:colorsequence','mg2:cardmatch'].includes(id)){await sleep(100);continue}
    await SOLVE[id](p,io,false);await sleep(150)}
   await p.waitForFunction(()=>__m2.S.result,null,{timeout:130000}).catch(()=>{});row.mg=await p.evaluate(()=>__m2.S.result);row.mgMs=Date.now()-t0;
   if(await p.$('.b-mg [data-a="final"]'))await io.tap('.b-mg [data-a="final"]').catch(()=>{});
   // 미니게임 창이 닫히고 공격 연출 뒤 다음 내 차례(또는 승리)까지
   await p.waitForFunction(()=>{const t=document.querySelector('.b-turn .ts');return document.querySelector('.b-mg')&&document.querySelector('.b-mg').hidden&&t&&/내 차례|승리|패배/.test(t.textContent)},null,{timeout:90000});
   row.after=await p.evaluate(()=>document.querySelector('.b-turn .tt').textContent+' '+document.querySelector('.b-turn .ts').textContent);
   row.ok=row.cfg.tier===cat&&row.cfg.age===8&&row.mg==='success'&&/2턴|승리/.test(row.after)}
  catch(e){row.errs.push(String(e.message||e).split('\n')[0].slice(0,200));row.ok=false}
  row.errs.push(...errs);rows.push(row);await ctx.close();
  console.log(`${cls} ${cat}: ${row.cfg&&row.cfg.id} tier=${row.cfg&&row.cfg.tier} 첫설명=${row.firstRun} 결과=${row.mg} 재도전 ${row.retries} → ${row.after} ACX=${row.acx} ${row.ok?'OK':'NG'}${row.errs.length?' ERR '+row.errs.join(' | '):''}`);
  fs.mkdirSync(path.dirname(OUT),{recursive:true});fs.writeFileSync(OUT,JSON.stringify({mobile:MOB,rows},null,1))}}
 finally{await br.close();srv.kill()}
 console.log(`proto ${rows.length} ok ${rows.filter(r=>r.ok).length}`);process.exitCode=rows.every(r=>r.ok)?0:1})();
