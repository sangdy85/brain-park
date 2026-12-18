// 14차: 출시 모의 빌드(dist/app 검사용 = --test-hooks)에서 EP1 4직업 실제 입력 연속 플레이. 웹(Chromium)·Windows(Electron)·Android(WebView, CDP) 가 같은 함수를 쓴다.
// 13차 로컬 실제 입력 판(tests/.r10-ep1-real.js)과 같은 풀이·왕국 순서. 내장 콘텐츠는 합성 자료라 결과 수치는 실제 EP1 밸런스가 아니에요 (플랫폼 사이 비교용).
// 강제 지급·레벨 조작·결과 강제 없음. 미니게임은 화면 입력(스트룹·다른 하나 찾기), 방어 게이지는 실제 누름. 난수: 페이지 Math.random 을 씨앗으로 고정(seedInit) + 입력 쪽 난수도 씨앗.
'use strict';
const PLAY=require('./_mg2play');
const seedInit=s=>`(()=>{let x=${(s>>>0)||1};Math.random=()=>{x=(x*1664525+1013904223)>>>0;return x/4294967296}})()`;
function makePlayer(o){o=o||{};const MGP=o.mgp!=null?+o.mgp:.8,DEFMODE=o.defmode||'human100',MIN=+(o.minutes||40),SEED=(o.seed>>>0)||1;let MGN=0,MGGIVE=0;
 let rs=(SEED*13+5)>>>0;const rnd=()=>{rs=(rs*1664525+1013904223)>>>0;return rs/4294967296};
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:180000});
const st=p=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const cv=LAB.chapterView(L);return {gold:d.gold,lv:window.BP2.GROWTH.levelOf(d),hp:d.hp,maxHp:d.maxHp,battle:!!(d.labBattle&&!d.labBattle.end),end:d.labBattle&&d.labBattle.end,
 hunt:d.labHunt&&{mode:d.labHunt.mode,ch:d.labHunt.ch,at:d.labHunt.at,n:d.labHunt.encounters.length,done:d.labHunt.done},done:cv?cv.list.filter(c=>c.state==='done').map(c=>c.ch):[],cur:cv&&cv.cur,pots:d.labPotions||{},kingdom:(d.kingdom&&d.kingdom.b)||{}}});
async function playTurn(p,io){await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});await p.waitForSelector('[data-use]:not([disabled]),#sup:not([disabled])',{timeout:30000});
 const fx=await p.$('#battle [data-fx3]:not([disabled])');if(fx){await fx.click();await idle(p);FX.n++}
 const sup=await p.$('#sup:not([disabled])');const btns=await p.$$('[data-use]:not([disabled])');const ids=await Promise.all(btns.map(b=>b.getAttribute('data-use')));let pick=null;
 if(!sup&&btns.length){const v=ids.map((id,i)=>[i,/^v12:/.test(id)]);const nv=v.filter(x=>x[1]);pick=btns[(nv.length&&(FX.t++%2===0)?nv[FX.t%nv.length]:v[btns.length-1])[0]];USED[ids[btns.indexOf(pick)]]=(USED[ids[btns.indexOf(pick)]]|0)+1}
 if(sup)USED.super=(USED.super|0)+1;await (sup||pick).click();
 await p.waitForSelector('.m2 .m2-start',{timeout:30000});await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');
 const gid=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});
 /* 12차: MGP=미니게임을 풀어내는 확률(초보·일반 모의). 못 푸는 판은 '포기' 버튼(화면 입력) */ MGN=(typeof MGN==='number'?MGN:0)+1;if(rnd()>MGP){MGGIVE=(MGGIVE|0)+1;await p.evaluate(()=>__m2.S.phase!=='done'&&__m2.S.giveUp()).catch(()=>{})}else{if(gid==='mg2:oddone')await PLAY.LG.solveOdd(p,io).catch(()=>{});else if(gid==='mg2:stroop')await PLAY.LG.solveStroop(p,io,false).catch(()=>{});}
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:90000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:30000});
 for(let i=0;i<3;i++){const o=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:60000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!o)break;await p.evaluate(([mode,u])=>{const S=window.__r2def,g=S.g;/* 10차 수정: 8·9차는 S.windowMs(없음) → NaN 누름 → 항상 방어 실패였다 */
   const gs=()=>{let a=0;while(!a)a=Math.random();return Math.sqrt(-2*Math.log(a))*Math.cos(2*Math.PI*u)};const ms=mode==='center'?250/g.cps:mode==='rand'?u*g.windowMs*.95:mode.startsWith('human')?Math.max(0,250/g.cps+gs()*(+mode.slice(5)||100)):NaN;S.press(S.t0+ms);S.onTest&&S.onTest()},[DEFMODE,defRnd()])}await idle(p);return gid}
const FX={n:0,t:0},USED={};
let defSeed=(SEED*7+1)>>>0;const defRnd=()=>{defSeed=(defSeed*1664525+1013904223)>>>0;return defSeed/4294967296};
const TRACE=[];
async function fight(p,io){const pre=await p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return {ch:d.labHunt&&d.labHunt.mode==='chapter'?d.labHunt.ch:null,lv:window.BP2.GROWTH.levelOf(d),hp:d.hp,mp:d.mp}});
 let t=0;for(;t<60;t++){const s=await st(p);if(!s.battle)break;await playTurn(p,io)}
 if(pre.ch>=20)TRACE.push(Object.assign(pre,await p.evaluate(()=>{const {L,LAB}=window.__lab;const v=LAB.battleView(L);const d=LAB.read(L);const B=v.B;const o={res:v.rec.end,turns:B.turn,maxHp:B.player.maxHp,hpEnd:B.player.hp,maxMp:B.player.maxMp,mpEnd:B.player.mp,
  monLeft:+(B.mons.reduce((a,q)=>a+Math.max(0,q.hp),0)/B.mons.reduce((a,q)=>a+(q.maxHp||q.hp),0)).toFixed(3),mons:B.mons.map(q=>q.n+':'+q.maxHp+(q.atkPct?'@'+q.atkPct:'')).join(','),atk:{},def:{},dmgTaken:0,monZero:0,monHits:0,dealt:0,skills:{}};
  for(const l of B.log){if(l.t==='atk'){o.atk[l.outcome]=(o.atk[l.outcome]|0)+1;o.skills[l.skill]=(o.skills[l.skill]|0)+1;for(const h of l.hits||[])o.dealt+=h.applied==null?(h.dmg|0):h.applied}if(l.t==='mon'){o.def[l.tierName||l.tier]=(o.def[l.tierName||l.tier]|0)+1;o.dmgTaken+=l.dmg|0;o.monHits++;if((l.dmg|0)===0)o.monZero++}}
  const g={};for(const u of Object.values(d.eq||{}))if(typeof u==='string'){const it=(d.bag||[]).find(x=>x&&x.uid===u);if(it)g[it.grade]=(g[it.grade]|0)+1}o.eq=g;return o})));return t}
// 왕국: 같은 저장 경로(LAB API)로 상자 열기·착용·물약·건설 — 값 조작 없음
const camp=p=>p.evaluate(async()=>{const {L,LAB}=window.__lab;const B=window.BP2,EQ=B.EQUIP,SH=B.LAB_SHOP,KD=B.LAB_KINGDOM;const log=[];const rid=()=>'q'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
 let d=LAB.read(L);if(d.labBattle&&d.labBattle.end)await LAB.endBattle(L);const k=await LAB.kingdom(L);log.push('kingdom:'+k.ok);
 d=LAB.read(L);for(const x of (d.drops||[]).filter(x=>x&&x.bid&&!LAB.boxOpened(d,x.bid)))await LAB.openBox(L,x.bid);
 d=LAB.read(L);for(const it of d.bag.filter(x=>x&&x.uid)){const c=EQ.compare(d,it.uid,LAB.cfg());if(!c)continue;const gain=(c.weaponAtk||0)*3+(c.def||0)*2+(c.maxHp||0)*.5+(c.glovesAtkPending||0);if(gain>0&&EQ.canEquip(d,it.uid,{allowTest:true}).ok){const r=await LAB.equip(L,it.uid);if(r.ok)log.push('eq:'+it.slot);d=LAB.read(L)}}
 // 전직 (레벨 도달 시, 직업·스킬 화면과 같은 API) + 새로 배운 스킬을 분류별 최신으로 장착
 if(L.jobs){d=LAB.read(L);const T=L.jobs.tree,path=(d.job&&d.job.src==='v12'&&d.job.path)||[];const last=path.length?T.find(n=>n.id===path[path.length-1]):null;
  const nx=T.filter(n=>n.base===d.cls&&n.tier===path.length+1&&(n.tier===1||!n.parent||n.parent===(last&&last.id))&&B.GROWTH.levelOf(d)>=n.level);
  if(nx.length){const pk=nx[0];const a=await LAB.advanceJob6(L,pk.id,[pk.quest&&pk.quest.id].filter(Boolean));log.push(a&&a.ok?'job:'+pk.name+'@Lv'+B.GROWTH.levelOf(LAB.read(L)):'jobfail:'+(a&&a.why))}
  d=LAB.read(L);const best={};for(const id of d.owned||[]){const k=B.DATA.SKILL[id];if(!k||k.cls!==d.cls||id===LAB.superId(d.cls))continue;best[k.cat]=id}
  for(const id of Object.values(best))if(!d.skills.includes(id)){const e=await LAB.equipSkill(L,id);log.push(e&&e.ok?'skill:'+id.slice(0,24):'skillfail:'+(e&&e.why))}}
 // 판매: 가방의 착용 안 할 장비 (영웅 이상은 남김) — 화면 판매와 같은 sellLogged
 d=LAB.read(L);let sold=0,sg=0;for(const it of d.bag.filter(x=>x&&x.uid&&!['hero','legend','mythic'].includes(x.grade))){const g0=LAB.read(L).gold;const r=await LAB.sellLogged(L,it.uid);if(r&&r.ok){sold++;sg+=LAB.read(L).gold-g0}}if(sold)log.push('sell:'+sold+'/'+sg+'g');
 d=LAB.read(L);const pot=SH.offersFor(d,'hp-t1')[0];/* 2026-12-15 등급별 물약 상점: 하급 낱개 */let bought=0;while(d.gold>=pot.gold+50&&((d.labPotions||{})[pot.potion]|0)<3&&bought<1){const r=await LAB.buyBundle(L,pot.id,rid(),{n:d.labShopN|0,cid:d.labCid||null});if(!r.ok)break;bought++;d=LAB.read(L)}if(bought)log.push('pot+'+bought);
 d=LAB.read(L);const order=['hall','inn','library','market','smith'];for(const id of order){const c=KD.canUpgrade(d,id);if(c.ok&&d.gold-c.cost>=40){const r=await LAB.build(L,id,rid());if(r.ok){log.push('build:'+id);d=LAB.read(L)}}}
 return log});
const potIfLow=p=>p.evaluate(async()=>{const {L,LAB}=window.__lab;const SH=window.BP2.LAB_SHOP;const d=LAB.read(L);if(d.hp>=d.maxHp*.5)return null;const pot=SH.POTIONS.find(x=>((d.labPotions||{})[x.id]|0)>0);if(!pot||(d.labPotionUse|0)>=SH.POTION_RULE.usePerHunt)return null;
 const r=await LAB.usePotion(L,pot.id,'u'+Date.now().toString(36),{n:d.labShopN|0,cid:d.labCid||null});return r.ok?pot.id:r.why});

 async function run(p,cls){const t0=Date.now();const R={cls,input:'실제 화면 입력 (스트룹·다른 하나 찾기 자동 입력, 방어 게이지 '+DEFMODE+' 누름)',forced:'없음',mgp:MGP,seed:SEED,chapters:{},battles:0,turns:0,wins:0,losses:0,grind:0,potions:0,camps:[],errs:[],timeout:false};
  const save=()=>{R.trace=TRACE;R.mg={p:MGP,n:MGN,give:MGGIVE};R.min=+((Date.now()-t0)/60000).toFixed(1);if(o.onSave)o.onSave(R)};const io=PLAY.LG.input(p,null);
  try{await p.waitForFunction(()=>window.__labReady===true,null,{timeout:60000});await p.waitForSelector(`[data-c="${cls}"]`,{timeout:30000});await p.click(`[data-c="${cls}"]`);await p.waitForSelector('#tabs button[data-t]');
  await p.click('#tabs button[data-t="adv"]');await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');
 for(let ch=1;ch<=24;ch++){const C=R.chapters[ch]={tries:0,fails:0,lvStart:(await st(p)).lv};
  while(!(await st(p)).done.includes(ch)){if(Date.now()-t0>MIN*60000){R.timeout=true;break}
   if(C.fails>=3&&C.fails%3===0&&!C['g'+C.fails]){C['g'+C.fails]=1;// 지역 사냥 5전투
    const reg=await p.evaluate(ch=>{const {L,LAB}=window.__lab;const M=L.master;const CH=window.BP2.LAB_CHAPTER;const op=window.BP2.LAB_MASTER.unlocked(M,LAB.read(L).kills);return op[op.length-1]},ch);
    const h=await p.evaluate(r=>window.__lab.LAB.setHunt(window.__lab.L,{region:r,kind:'region'}),reg);
    if(h&&h.ok){for(let b=0;b<5;b++){await potIfLow(p);const sb=await p.evaluate(async()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);if(d.labBattle&&d.labBattle.end)await LAB.endBattle(L);return LAB.startBattle(L)});if(!sb.ok)break;await p.reload();await p.waitForFunction(()=>window.__labReady===true);await idle(p);
     R.turns+=await fight(p,io);R.battles++;R.grind++;const s=await st(p);if(s.end==='win')R.wins++;else{R.losses++;break}}}
    R.camps.push({ch,why:'grind',log:await camp(p)});save();continue}
   C.tries++;await p.click('#tabs button[data-t="adv"]');const en=await p.$(`#adv [data-ch="${ch}"]:not([disabled])`);if(!en){C.blocked=true;break}await en.click();await idle(p);
   if((await st(p)).done.includes(ch))break;   // 비전투 (CH21)
   let lost=false;for(let b=0;b<12;b++){const s0=await st(p);if(!s0.battle){if(s0.done.includes(ch)||!s0.hunt||s0.hunt.done||s0.hunt.mode!=='chapter')break;const r=await potIfLow(p);if(r&&!/^[a-z-]+$/.test(r))R.potions++;else if(r)R.potions++;
     await p.waitForSelector('#bstart',{timeout:20000});await p.click('#bstart');await idle(p);if(!(await st(p)).battle)break}
    R.turns+=await fight(p,io);R.battles++;const s=await st(p);if(s.end==='win')R.wins++;else{R.losses++;lost=true;break}}
   if(lost||!(await st(p)).done.includes(ch)){C.fails++;R.camps.push({ch,why:'lose',log:await camp(p)})}save()}
  C.lvEnd=(await st(p)).lv;C.cleared=(await st(p)).done.includes(ch);save();if(!C.cleared)break}
 const s=await st(p);R.end={lv:s.lv,gold:s.gold,done:s.done.length,kingdom:s.kingdom};R.fx3Used=FX.n;R.skillUse=USED;R.job=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {path:d.job&&d.job.path,skills:d.skills,ledger:(d.kingdom&&d.kingdom.log||[]).length}});R.finalBoss=s.done.includes(24);try{await p.click('#tabs button[data-t="adv"]');await idle(p);R.afterEp1=await p.evaluate(()=>{const {L,LAB}=window.__lab;const cv=LAB.chapterView(L);return {next:cv&&cv.next,maxCh:cv?Math.max(...cv.list.map(c=>c.ch)):null,openBeyond:[...document.querySelectorAll('#adv [data-ch]:not([disabled])')].map(b=>+b.dataset.ch).filter(n=>n>24),allCh:[...document.querySelectorAll('#adv [data-ch]')].map(b=>+b.dataset.ch).filter(n=>n>24)}});await p.reload();await p.waitForFunction(()=>window.__labReady===true);R.afterEp1.reloadDone=(await st(p)).done.length;R.afterEp1.reloadLv=(await st(p)).lv}catch(e){R.afterEp1={err:String(e).slice(0,200)}}}
catch(e){R.errs.push(String(e&&e.stack||e).slice(0,600))}save();return R}
 return {run}}
/* 프레임 기록: requestAnimationFrame 간격(ms)을 모아 평균 FPS·1% 낮은 FPS 계산 (최근 60000프레임까지) */
const fpsInit=`(()=>{const a=[];let t=0;window.__fps=a;const f=n=>{if(t)a.push(n-t);t=n;if(a.length>60000)a.shift();requestAnimationFrame(f)};requestAnimationFrame(f)})()`;
const fpsRead=p=>p.evaluate(()=>{const a=(window.__fps||[]).filter(x=>x>0&&x<1000).slice().sort((x,y)=>x-y);if(!a.length)return null;const avg=a.reduce((x,y)=>x+y,0)/a.length;
 const worst=a.slice(Math.floor(a.length*.99));const w=worst.reduce((x,y)=>x+y,0)/worst.length;return {frames:a.length,avgFps:+(1000/avg).toFixed(1),low1Fps:+(1000/w).toFixed(1),p50ms:+a[Math.floor(a.length/2)].toFixed(1)}});
/* 플랫폼 비교용 결과 지문: 전투 수·승패·레벨·골드·왕국·직업 + 전투 기록 해시(전체 / 결과만: 승패·몬스터·장비 드롭) */
function fingerprint(R){const h=x=>require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,16);const t=R.trace||[];
 return {battles:R.battles,wins:R.wins,losses:R.losses,turns:R.turns,lv:R.end&&R.end.lv,gold:R.end&&R.end.gold,done:R.end&&R.end.done,kingdom:R.end&&R.end.kingdom,job:R.job&&R.job.path,ledger:R.job&&R.job.ledger,
  traceHash:h(t),outcomeHash:h(t.map(b=>[b.ch,b.res,b.mons,b.eq,b.turns])),drops:t.reduce((a,b)=>{for(const [k,v] of Object.entries(b.eq||{}))a[k]=(a[k]|0)+v;return a},{})}}
module.exports={makePlayer,seedInit,fpsInit,fpsRead,fingerprint};
