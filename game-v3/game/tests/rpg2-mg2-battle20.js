// 2026-12-15 미니게임 최종 난이도: 전투 연결 검사 — 4직업 × (보조·주·강화·필살기·초필살기) = 20조합, 시험 화면(rpg2-lab.html) 실제 전투
// 실제 스킬 버튼 클릭 → 실제 출제(그 스킬 등급의 프로필) → 실제 입력 풀이(rpg2-mg2-real600.js 의 풀이) → 전투 판정 기록(rec.acts)까지 확인한다.
// 시험 준비(기록함, 결과 강제 아님): 합성 EP1 캐릭터, 몬스터 HP 999, 매 턴 전 HP·MP 가득, 출제 게임 고정(__labMgPool, 20조합이 15종을 모두 돌게),
//   초필살기 게이지가 아직 안 찼으면 게이지만 100으로 채움(testGauge 로 기록). 판정·피해는 엔진 그대로.
// node tests/rpg2-mg2-battle20.js [--out file] [mobile]
'use strict';
const {chromium}=require('playwright');const {serve}=require('./_util');const path=require('path'),fs=require('fs');
const {SOLVE,mkAll}=require('./rpg2-mg2-real600.js');const R2=p=>require(path.join(__dirname,'../rpg2/'+p));const M=R2('mg2-core.js');
const args=process.argv.slice(2);const oi=args.indexOf('--out'),OUT=oi>=0?args[oi+1]:path.join(__dirname,'../../../reports/battle20.json');const MOB=args.includes('mobile');
const PORT=+process.env.PORT||8813,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest`,FX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CLS=['sword','mage','archer','tao'],CATS=['sub','main','power','ult','super'],IDS=process.env.ONLY_ID?[process.env.ONLY_ID]:M.ids(),AGE=8;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
const prep=async p=>{await p.evaluate(a=>{const {L}=window.__lab;return L.SAVE.tx('test-prep',d=>{d.labAge=a;d.hist={};const B=window.BP2;d.hp=B.STORE.maxHp(d);d.mp=B.STORE.maxMp(d,window.__lab.LAB.cfg());
 if(d.labBattle&&!d.labBattle.end){const R=d.labBattle;R.spawn.forEach(m=>{m.hp=m.maxHp=999});const last=R.acts.length?R.acts[R.acts.length-1]:null;if(last&&last.p){if(last.p.maxMp!=null)last.p.mp=last.p.maxMp;last.p.hp=last.p.maxHp}else if(R.p0.maxMp!=null)R.p0.mp=R.p0.maxMp}return true})},AGE);
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await idle(p)};
async function defendAll(p){for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
 if(!o)break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p)}
async function ensureBattle(p){const ok=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return !!(d.labBattle&&!d.labBattle.end)});if(ok)return;
 if(await p.$('#bclose'))await p.click('#bclose');await idle(p);if(await p.$('#hset')){await p.click('#hset');await idle(p)}await p.click('#bstart');
 await p.waitForFunction(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labBattle&&!d.labBattle.end},null,{timeout:10000})}
const acts=p=>p.evaluate(()=>window.__lab.LAB.battleView(window.__lab.L).rec.acts.filter(x=>x.kind!=='def'));
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const rows=[];const t0=Date.now();
 try{for(let ci=0;ci<CLS.length;ci++){const cls=CLS[ci];const ctx=await br.newContext(MOB?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}:{viewport:{width:1280,height:900}});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,160)));const cdp=MOB?await ctx.newCDPSession(p):null;const io=mkAll(p,cdp);
  await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#mfile',FX);await p.waitForSelector('#usem');await p.click(`[data-c="${cls}"]`);await p.waitForSelector('#hset');await p.click('#hset');await idle(p);
  for(let ti=0;ti<CATS.length;ti++){const cat=CATS[ti],id=IDS[(ci*5+ti)%IDS.length];const row={cls,cat,game:id.slice(4),age:AGE,errs:[]};const t1=Date.now();
   try{await ensureBattle(p);await prep(p);await p.evaluate(x=>{window.__labMgPool=[x]},id);const n0=(await acts(p)).length;
    if(cat==='super'){if(!await p.$('#sup:not([disabled])')){row.testGauge=true;await p.evaluate(()=>window.__lab.L.SAVE.tx('test-gauge',d=>{d.sg=Object.assign({},d.sg,{g:100});return true}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);await idle(p);await p.evaluate(x=>{window.__labMgPool=[x]},id)}
     await p.waitForSelector('#sup:not([disabled])',{timeout:15000});await io.tap('#sup')}
    else{const sid=await p.evaluate(c=>{const v=window.__lab.LAB.battleView(window.__lab.L);return v.rec.skills.find(s=>window.BP2.DATA.SKILL[s]&&window.BP2.DATA.SKILL[s].cat===c)},cat);row.skill=sid;
     await p.waitForSelector(`[data-use="${sid}"]:not([disabled])`,{timeout:15000});await io.tap(`[data-use="${sid}"]`)}
    await p.waitForSelector('.m2 .m2-start',{timeout:20000});row.cfg=await p.evaluate(()=>({id:__m2.S.id,tier:__m2.S.cfg.tier,age:__m2.S.cfg.age,timeSec:__m2.S.cfg.timeSec}));
    await io.tap('.m2-start');await p.waitForFunction(()=>__m2.S.phase!=='intro',null,{timeout:10000});const tg=Date.now();row.retries=0;
    while(Date.now()-tg<360000){const s=await p.evaluate(()=>window.__m2&&__m2.S?{ph:__m2.S.phase,res:__m2.S.result}:{ph:'gone'}).catch(()=>({ph:'gone'}));if(s.res||s.ph==='done'||s.ph==='gone')break;
     if(s.ph==='wait'){await sleep(250);await io.tap('.m2-retry');row.retries++;continue}
     if(s.ph==='memorize'&&!['mg2:instantmemory','mg2:colorsequence','mg2:cardmatch'].includes(id)){await sleep(100);continue}
     await SOLVE[id](p,io,false);await sleep(150)}
    await p.waitForFunction(()=>__m2.S.result,null,{timeout:130000}).catch(()=>{});row.mg=await p.evaluate(()=>__m2.S.result);row.mgMs=Date.now()-tg;
    await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:30000}).catch(()=>{});if(await p.$('.m2 [data-a="final"]'))await io.tap('.m2 [data-a="final"]');
    await p.waitForFunction(n=>window.__lab.LAB.battleView(window.__lab.L).rec.acts.filter(x=>x.kind!=='def').length>n,n0,{timeout:20000}).catch(()=>{});
    const A=await acts(p);const a=A.length>n0?A[A.length-1]:null;const lg=await p.evaluate(()=>{const B=window.__lab.LAB.battleView(window.__lab.L).B;const l=B.log.filter(x=>x.t==='atk');const x=l[l.length-1];return x?{skill:x.skill,outcome:x.outcome,dmg:(x.hits||[]).reduce((s,h)=>s+(h.applied==null?(h.dmg|0):h.applied),0)}:null});
    row.act=a?{kind:a.kind,skill:a.skill,mg:a.mg,outcome:lg&&lg.outcome,dmg:lg&&lg.dmg}:null;
    row.ok=!!(a&&row.cfg.id===id&&row.cfg.tier===(cat==='super'?'ult':cat)&&row.cfg.age===AGE&&a.mg===row.mg&&(cat==='super'?a.kind==='super':a.skill===row.skill));
    await defendAll(p)}catch(e){row.errs.push(String(e.message||e).split('\n')[0].slice(0,200));row.ok=false}
   row.ms=Date.now()-t1;row.errs.push(...errs.splice(0));rows.push(row);
   console.log(`${cls} ${cat}: ${row.game} tier=${row.cfg&&row.cfg.tier} 미니게임=${row.mg} 판정=${row.act&&row.act.mg} 피해=${row.act&&row.act.dmg} ${row.ok?'OK':'NG'}${row.testGauge?' (게이지 시험 준비)':''}${row.errs.length?' ERR '+row.errs.join(' | '):''}`);
   fs.mkdirSync(path.dirname(OUT),{recursive:true});fs.writeFileSync(OUT,JSON.stringify({at:new Date().toISOString(),mobile:MOB,rows},null,1))}
  await ctx.close()}}
 finally{await br.close();srv.kill()}
 console.log(`battle ${rows.length} ok ${rows.filter(r=>r.ok).length} (${((Date.now()-t0)/60000).toFixed(1)}분)`);process.exitCode=rows.every(r=>r.ok)?0:1})();
