// 4차 실제 플레이 경로 (lab/rpg2-lab.html, 기본 모드) 브라우저 검사 — Chromium. 미니게임은 기존 15종 UI 검사의 '실제 입력 풀이' 함수로 푼다 (tests/_mg2play.js).
// 캐릭터 생성 → 사냥 → 실제 미니게임 → 공격·방어 게이지 → 처치 → 레벨업 → 장비 획득 → 상자 → 착용 → 다음 전투 → 초필살기 → 왕국 복귀 → 판매 → 건설
// + 스킬 등급·연령 난이도, MP 소비, 미니게임·방어 중 이탈과 재접속, 결과 직접 입력 차단, 15종 모두 실제 입력 (LAB_PLAY_ALL=1)
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');
const PORT=+process.env.PORT||8891,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest`;const SHOT=process.env.LAB_SHOT_DIR||null;const J=JSON.stringify;
const FAST=['mg2:stroop','mg2:oddone','mg2:anagram'];
async function open(ctx,errs){const p=await ctx.newPage();p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.evaluate(f=>{window.__labMgPool=f},FAST);return p}
const st=p=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);if(!d)return null;const B=d.labBattle;return {cls:d.cls,lv:window.BP2.GROWTH.levelOf(d),gold:d.gold,hp:d.hp,mp:d.mp,sg:d.sg&&d.sg.g,
 bag:(d.bag||[]).filter(x=>x&&x.uid).map(x=>x.uid),eq:d.eq,battle:B&&{bid:B.bid,n:B.acts.length,end:B.end,pend:!!B.pend},boxes:(d.drops||[]).filter(x=>x&&x.bid).map(x=>({bid:x.bid,open:LAB.boxOpened(d,x.bid)})),
 kd:d.kingdom,real:d.labReal,age:d.labAge}});
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:120000});
function solvers(p){const io={pz:PLAY.PZ.pointer(p,null),mm:PLAY.MM.input(p,null),ph:PLAY.PH.input(p,null),lg:PLAY.LG.input(p,null)};
 return {'mg2:pattern':()=>PLAY.PZ.playPattern(p,io.pz),'mg2:balance':()=>PLAY.PZ.playBalance(p,io.pz),'mg2:longcat':()=>PLAY.PZ.playLongcat(p,io.pz,'key'),'mg2:connect':()=>PLAY.PZ.playConnect(p,io.pz),'mg2:ubongo':()=>PLAY.PZ.playUbongo(p,io.pz),
  'mg2:cardmatch':()=>PLAY.MM.solveCards(p,io.mm),'mg2:instantmemory':()=>PLAY.MM.solveInstant(p,io.mm),'mg2:colorsequence':()=>PLAY.MM.solveColor(p,io.mm),
  'mg2:angle':()=>PLAY.PH.solveAngle(p,io.ph,'btn'),'mg2:stacktower':()=>PLAY.solveStack(p),'mg2:pong':()=>PLAY.solvePong(p),
  'mg2:stroop':()=>PLAY.LG.solveStroop(p,io.lg,false),'mg2:anagram':()=>PLAY.LG.solveAnagram(p,io.lg,false),'mg2:wordsearch':()=>PLAY.LG.solveWords(p,io.lg),'mg2:oddone':()=>PLAY.LG.solveOdd(p,io.lg)}}
// 미니게임 하나: 시작 → (solve 면 실제 입력으로 풀이, 아니면 포기=실패) → 결과
async function playMg(p,SOLVE,solve){await p.waitForSelector('.m2 .m2-start',{timeout:20000});const info=await p.evaluate(()=>({id:__m2.S.id,tier:__m2.S.cfg.tier,age:__m2.S.cfg.age}));
 await p.click('.m2-start');await p.waitForFunction(()=>['memorize','play','done'].includes(__m2.S.phase),null,{timeout:15000});
 if(solve){if(!(await p.evaluate(()=>__m2.S.phase==='play'))&&!/cardmatch|instantmemory|colorsequence/.test(info.id))await p.waitForFunction(()=>__m2.S.phase==='play');try{await SOLVE[info.id]()}catch(e){info.err=e.message}}
 else{await p.evaluate(()=>__m2.S.giveUp())}
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:240000}).catch(()=>{});info.result=await p.evaluate(()=>__m2.S.result);
 if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});return info}
// 방어 게이지가 열리면 가운데(최선)에 가깝게 한 번 누름
async function defend(p,pos){const open=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||(!window.__lab.busy),null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
 if(!open)return null;await p.evaluate(x=>{const S=window.__r2def;S.press(S.t0+S.windowMs*x);S.onTest&&S.onTest()},pos==null?0.5:pos);return true}
// 한 턴: 스킬 버튼 → 미니게임 → (몬스터 차례면) 방어
async function turn(p,SOLVE,o){o=o||{};const sel=o.super?'#sup:not([disabled])':o.skill?`[data-use="${o.skill}"]:not([disabled])`:'[data-use]:not([disabled])';
 await p.waitForSelector(sel,{timeout:30000});const before=await st(p);await p.click(sel);const mg=await playMg(p,SOLVE,o.solve!==false);
 for(let i=0;i<3;i++){const d=await defend(p,o.defPos);if(!d)break}await idle(p);return {mg,before,after:await st(p)}}
async function finishBattle(p,SOLVE){for(let i=0;i<40;i++){const s=await st(p);if(!s.battle||s.battle.end)return s.battle&&s.battle.end;await turn(p,SOLVE)}return 'timeout'}
async function nextBattle(p){const s=await st(p);if(s.battle&&s.battle.end){await p.click('#bstart')}else if(!s.battle)await p.click('#bstart');await p.waitForFunction(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labBattle&&!d.labBattle.end},null,{timeout:10000});await idle(p)}

(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];const R={};
try{
 const ctx=await br.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});const p=await open(ctx,errs);const SOLVE=solvers(p);
 await p.selectOption('#age','8');await p.click('[data-c="mage"]');await p.waitForSelector('#bstart');
 let s=await st(p);check(s.real===true&&s.age===8,'실제 플레이 캐릭터 (labReal, 8살 난이도)');
 // 시험 준비: 주 스킬 1개 보유·장착 (MP 소비 확인용. 스킬 획득 자체는 기존 사냥 드롭 규칙)
 const mainSk=await p.evaluate(()=>{const B=window.BP2;const {L}=window.__lab;const id=B.DATA.SKILLS.find(s=>s.cls==='mage'&&s.cat==='main').id;
  return L.SAVE.tx('test-skill',d=>{B.STORE.grantSkill(d,id);B.STORE.setSkills(d,[d.skills[0],id],window.__lab.LAB.cfg());return true}).then(()=>id)});
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.evaluate(f=>{window.__labMgPool=f},FAST);
 await nextBattle(p);
 // 진단용 결과 직접 입력은 실제 플레이 저장에서 거부
 const direct=await p.evaluate(()=>{const {L,LAB}=window.__lab;const v=LAB.battleView(L);return LAB.act(L,{kind:'atk',skill:v.rec.skills[0],mg:'success'},v.n,v.rec.bid).then(r=>r.why)});
 check(direct==='real-only','결과 버튼 경로(직접 결과) 차단: '+direct);
 check(!(await p.$('[data-s][data-m]'))&&!(await p.$('[data-t]')),'실제 플레이 화면에 성공·실패·방어 결과 버튼 없음');
 // 1턴: 스킬 등급·연령 난이도·MP·게이지
 const t1=await turn(p,SOLVE);const sk=await p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);const a=v.rec.acts[0];return {skill:a.skill,cat:window.BP2.DATA.SKILL[a.skill].cat,mg:a.mg}});
 check(t1.mg.tier===sk.cat&&t1.mg.age===8,'미니게임 난이도 = 스킬 등급('+sk.cat+') × 나이(8): '+J([t1.mg.tier,t1.mg.age]));
 check(t1.mg.result==='success'&&sk.mg==='success','실제 입력 풀이 성공 → 공격 성공 판정 ('+t1.mg.id+')');
 check(t1.after.sg>=10,'초필살기 게이지 증가 (공격 성공 +10 이상): '+t1.after.sg);
 if(!(await st(p)).battle.end){const tm=await turn(p,SOLVE,{skill:mainSk});const used=await p.evaluate(()=>{const {L,LAB}=window.__lab;const v=LAB.battleView(L)||{};const d=LAB.read(L);const B=LAB.rebuild(d.labBattle);const x=d.labBattle.acts.filter(y=>y.kind==='atk');const lg=B.log.filter(l=>l.t==='atk');return Object.assign({},x[x.length-1],{mpRes:lg[lg.length-1].mp})});
  R.mp={skill:mainSk,tier:tm.mg.tier,before:tm.before.mp,after:tm.after.mp};check(tm.mg.tier==='main'&&used.skill===mainSk&&used.mpRes&&used.mpRes.spent>0&&used.mpRes.after===used.mpRes.before-used.mpRes.spent,'주 스킬: 주 등급 미니게임, MP 소비 '+JSON.stringify(used.mpRes)+' (저장 '+tm.before.mp+'→'+tm.after.mp+', 승리 회복 포함)')}
 // 실패: 포기 → 공격 실패 판정, 게이지 증가 없음 (방어 획득 제외)
 if(!(await st(p)).battle.end){const g0=(await st(p)).sg;const t2=await turn(p,SOLVE,{solve:false,defPos:0.02});const a=await p.evaluate(()=>{const v=window.__lab.LAB.battleView(window.__lab.L);const x=v.rec.acts.filter(y=>y.kind==='atk');return x[x.length-1].mg});
  check(t2.mg.result!=='success'&&a!=='success','미니게임 실패 → 공격 실패 판정 ('+t2.mg.result+'→'+a+')')}
 if(SHOT)await p.screenshot({path:SHOT+'/play-pc-battle.png',fullPage:true});
 // 미니게임 중 이탈 → 재접속: 같은 게임·문제로 이어 하기 (gate), 결과 판정 1번
 if((await st(p)).battle.end)await nextBattle(p);
 await p.waitForSelector('[data-use]:not([disabled])');const nA=(await st(p)).battle.n;await p.click('[data-use]:not([disabled])');await p.waitForSelector('.m2 .m2-start');await p.click('.m2-start');
 await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:15000});await p.waitForTimeout(700);
 const pre=await p.evaluate(()=>{const P=window.__lab.LAB.pendOf(window.__lab.L);return {game:P.cur&&P.nexts[P.cur.key].game,sig:P.cur&&P.nexts[P.cur.key].problem.sig,state:!!(P.cur&&P.cur.state),id:__m2.S.id}});
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);
 await p.waitForSelector('.m2',{timeout:15000});const gate=await p.evaluate(()=>({id:__m2.S.id,sig:__m2.problem&&__m2.problem.sig,gate:__m2.gate&&__m2.gate.on}));
 check(pre.state&&gate.id===pre.id&&gate.gate===true&&(pre.sig==null||gate.sig===pre.sig),'미니게임 중 새로고침: 같은 게임·문제로 열리고 "이어서 하기" 전까지 멈춤 '+J({pre,gate}));
 await p.click('.m2-resume');await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.result,null,{timeout:10000});
 try{await SOLVE[gate.id]()}catch(e){}await p.waitForFunction(()=>__m2.S.result,null,{timeout:240000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});for(let i=0;i<3;i++){if(!(await defend(p)))break}await idle(p);
 const nB=(await st(p)).battle.n;check(nB>=nA+1&&nB<=nA+2,'이어 한 미니게임 판정 1번 (+방어 1번까지): '+nA+'→'+nB);
 // 결과가 정해진 뒤 판정 전 이탈 → 재접속: 다시 풀지 않고 그 결과로 판정
 if((await st(p)).battle.end)await nextBattle(p);
 const pr=await p.evaluate(async()=>{const {L,LAB}=window.__lab;const v=LAB.battleView(L);if(v.B.phase!=='player')return null;const sk=v.rec.skills.find(s=>s!==LAB.superId('mage')&&v.B.canUse(s).ok);
  const r=await LAB.prepPend(L,{kind:'atk',skill:sk,n:v.n,bid:v.rec.bid},window.BP2.LAB_PLAY.makeProblem);await LAB.savePend(L,{n:v.n,bid:v.rec.bid},{result:'success'});return {n:v.n,ok:r.ok}});
 if(pr){await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.waitForTimeout(300);const opened=await p.$('.m2');
  for(let i=0;i<3;i++){if(!(await defend(p)))break}await idle(p);const a=await p.evaluate(n=>{const v=window.__lab.LAB.battleView(window.__lab.L)||{rec:window.__lab.LAB.read(window.__lab.L).labBattle};return v.rec.acts[n-1]},pr.n);
  check(!opened&&a&&a.mg==='success','결과 저장 뒤 이탈 → 재접속: 미니게임 다시 없이 저장된 결과로 판정 1번')}
 // 방어 중 이탈 → 재접속: 같은 방어를 이어서 (몬스터 턴 1번)
 for(let k=0;k<6;k++){let s1=await st(p);if(s1.battle.end){await nextBattle(p);s1=await st(p)}
  await p.waitForSelector('[data-use]:not([disabled])');await p.click('[data-use]:not([disabled])');await playMg(p,SOLVE,true);
  const isDef=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
  if(!isDef){await idle(p);continue}
  const n0=(await st(p)).battle.n;await p.waitForTimeout(400);await p.reload();await p.waitForFunction(()=>window.__labReady===true);
  const reopened=await p.waitForSelector('.r2-def',{timeout:10000}).then(()=>true,()=>false);
  await p.evaluate(()=>{if(window.__r2defui&&window.__r2defui.gate)window.__r2defui.go()});await defend(p);await idle(p);
  const n1=(await st(p)).battle.n;check(reopened&&n1===n0+1,'방어 게이지 중 새로고침: 같은 방어를 다시 열고 몬스터 턴 판정 1번 ('+n0+'→'+n1+')');R.defLeave=true;break}
 if(!R.defLeave)check(false,'방어 중 이탈 시험 기회 없음 (몬스터를 먼저 다 쓰러뜨림)');
 // 사냥을 이어 가며 처치·레벨업·장비 상자·초필살기
 let battles=0,superDone=false,boxAt=null;const lv0=(await st(p)).lv;
 for(let i=0;i<60&&(!superDone||boxAt==null);i++){let s1=await st(p);
  if(s1.battle&&s1.battle.end||!s1.battle){if((await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labHunt&&d.labHunt.done||d.hp<=0})))await p.click('#kret').then(()=>idle(p));await nextBattle(p);battles++;s1=await st(p)}
  if(boxAt==null&&s1.boxes.some(b=>!b.open))boxAt=battles;
  const canSup=await p.$('#sup:not([disabled])');
  if(canSup&&!superDone){const g0=s1.sg;const t=await turn(p,SOLVE,{super:true});const a=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);const x=d.labBattle.acts.filter(y=>y.kind==='super');return x[x.length-1]});
   check(t.mg.tier==='ult'&&a&&a.mg==='success'&&t.after.sg<=g0-100+30,'초필살기: 필살기 등급 미니게임('+t.mg.tier+') 성공 → 게이지 -100 ('+g0+'→'+t.after.sg+', 방어 획득 포함)');superDone=true;
   if(SHOT)await p.screenshot({path:SHOT+'/play-pc-after-super.png',fullPage:true});continue}
  await turn(p,SOLVE)}
 s=await st(p);check(s.lv>lv0||s.lv>=2,'처치·레벨업 (Lv'+lv0+'→'+s.lv+')');check(superDone,'초필살기 사용');
 // 장비 상자: 실제 드롭이 없으면 시험 준비로 상자 1개 (드롭 확률 검증은 시뮬레이션)
 R.realDrop=s.boxes.length>0;if(!R.realDrop){await idle(p);await p.evaluate(()=>{const {L}=window.__lab;return L.SAVE.tx('test-drop',d=>{d.drops.push({at:Date.now(),lv:2,kind:'weapon',from:'orc',slots:['weapon'],pending:17,bid:'ktestdrop'+Date.now().toString(36),lab:true});return true})})}
 s=await st(p);const bx=s.boxes.find(b=>!b.open);
 if((await st(p)).battle&&!(await st(p)).battle.end)await finishBattle(p,SOLVE);
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await idle(p);
 await p.click(`[data-b="${bx.bid}"]`);await p.waitForFunction(u=>window.__lab.LAB.read(window.__lab.L).bag.some(x=>x&&x.uid===u),'e:box:'+bx.bid,{timeout:15000});
 check(true,'상자 개봉 → 가방에 장비 ('+(R.realDrop?'실제 드롭':'시험 준비 상자')+')');
 const uid='e:box:'+bx.bid;await p.click(`[data-u="${uid}"]`);await p.waitForSelector('#d-eq');
 const canEq=!(await p.isDisabled('#d-eq'));if(canEq){await p.click('#d-eq');await p.waitForFunction(u=>Object.values(window.__lab.LAB.read(window.__lab.L).eq).includes(u),uid);check(true,'착용')}
 else check(true,'다른 직업 장비라 착용 불가 표시 (판매로 진행)');
 // 다음 전투: 착용 스냅숏
 if(canEq){await nextBattle(p);const sn=await p.evaluate(u=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labBattle.snap.eq},uid);check(Object.values(sn).includes(uid),'다음 전투 시작 스냅숏에 착용 장비');await finishBattle(p,SOLVE)}
 // 왕국 복귀 → 판매 → 건설
 await idle(p);const s2=await st(p);if(s2.battle&&s2.battle.end)await p.click('#bclose').catch(()=>{});await idle(p);
 await p.click('#kret');await p.waitForFunction(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.sg.g===0&&d.hp===window.BP2.STORE.maxHp(d)});check(true,'왕국 복귀 (HP 100%·게이지 0)');
 const sellU=await p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const w=new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));const it=d.bag.find(x=>x&&x.uid&&!w.has(x.uid));return it&&it.uid});
 if(sellU){const g0=(await st(p)).gold;await p.click(`[data-u="${sellU}"]`);await p.click('#d-sell');await p.click('#cyes');await p.waitForFunction(u=>!window.__lab.LAB.read(window.__lab.L).bag.some(x=>x&&x.uid===u),sellU);
  const g1=(await st(p)).gold;const lg=await p.evaluate(u=>window.__lab.LAB.read(window.__lab.L).kingdom.log.some(e=>e.id==='sell:'+u),sellU);check(g1>g0&&lg,'판매: 골드 '+g0+'→'+g1+'·왕국 수입 기록')}
 else{const w=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return Object.entries(d.eq).find(([k,v])=>typeof v==='string')});if(w){await p.click(`[data-x="${w[0]}"]`);await idle(p);await p.click(`[data-u="${w[1]}"]`);await p.click('#d-sell');await p.click('#cyes');await p.waitForFunction(u=>!window.__lab.LAB.read(window.__lab.L).bag.some(x=>x&&x.uid===u),w[1]);check(true,'해제 뒤 판매')}}
 const b0=await st(p);
 await p.click('[data-k="hall"]');await p.waitForFunction(()=>(window.__lab.LAB.read(window.__lab.L).kingdom.b.hall|0)===1);const b1=await st(p);check(b1.kd.b.hall===1&&b1.gold===b0.gold,'건설: 왕궁 Lv1 (후보 비용 0)');
 const lib=await p.$('[data-k="library"]:not([disabled])');
 if(lib){await p.click('[data-k="library"]');await p.waitForFunction(()=>(window.__lab.LAB.read(window.__lab.L).kingdom.b.library|0)===1);const b2=await st(p);check(b2.gold===b1.gold-80,'건설: 도서관 Lv1, 골드 80 차감 ('+b1.gold+'→'+b2.gold+')')}
 else check(b1.gold<80,'골드 부족이면 도서관 버튼 꺼짐 ('+b1.gold+')');
 if(SHOT)await p.screenshot({path:SHOT+'/play-pc-kingdom.png',fullPage:true});
 // 15종 모두 실제 입력으로 (선택: 시간이 오래 걸림)
 if(process.env.LAB_PLAY_ALL){const all=Object.keys(SOLVE),got={};await nextBattle(p);
  for(const id of all){await p.evaluate(x=>{window.__labMgPool=[x]},id);let s1=await st(p);if(s1.battle.end){if(await p.$('#kret'))await p.click('#kret');await idle(p);await nextBattle(p)}
   await p.evaluate(()=>{const {L}=window.__lab;return L.SAVE.tx('test-full',d=>{d.hp=window.BP2.STORE.maxHp(d);return true})});
   const t=await turn(p,SOLVE);got[id]=t.mg.result}
  const ok=Object.values(got).filter(x=>x==='success').length;check(ok===15,'15종 모두 실제 입력 풀이 → 공격 성공 ('+ok+'/15) '+J(got))}
 await ctx.close();
 // ---------- 모바일 390 ----------
 const m=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});const q=await open(m,errs);const S2=solvers(q);
 await q.click('[data-c="sword"]');await nextBattle(q);const tm=await turn(q,S2);check(tm.mg.result==='success','모바일: 실제 미니게임 풀이·공격 ('+tm.mg.id+')');
 const ov=await q.evaluate(()=>{const w=document.documentElement.clientWidth;return [...document.querySelectorAll('section,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>w+1||r.left<-1)}).length});check(ov===0,'모바일: 가로 넘침 없음');
 if(SHOT){await q.click('[data-use]:not([disabled])').catch(()=>{});await q.waitForSelector('.m2',{timeout:5000}).catch(()=>{});await q.screenshot({path:SHOT+'/play-mobile-minigame.png'})}
 await m.close();
 check(errs.length===0,'페이지 오류 없음 '+errs.slice(0,3).join(' | '));
 console.log('  · MP',J(R.mp),'실제 드롭',R.realDrop);
}catch(e){check(false,'예외 '+e.stack+' '+errs.slice(0,3).join(' | '))}finally{await br.close();srv.kill();done('시험 환경 실제 플레이')}})();
