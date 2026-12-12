// Phase 27.5-4 물리·반응 게임 실제 플레이 검사 (PC 마우스·키보드, 휴대폰 320/360/390/430 실제 터치)
// 실제 전투에서 스킬을 써서 출제된 문제를 실제 입력으로 푼다. 문제 난수는 고정(SEED_BASE), 대기는 시간보다 상태 기준.
// 프레임 검사: 테스트 전용 수동 프레임(__r2physManual)으로 30/60/120fps·불규칙 프레임·긴 멈춤(백그라운드)을 같은 문제에 넣어 결과를 비교한다.
// 실패하면 DIAG 폴더에 진단(게임·나이·등급·씨앗·서명·세션·물리 상태·프레임 시간·충돌 기록·입력·화면·콘솔·스크린샷·trace)을 남긴다.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const DG=require('./_diag');const U=require('./_util'),{serve,newApp,done}=U;let LAST='',NFAIL=0,A0=null,AM=null;const PEND=[];
const check=(ok,m)=>{if(m)LAST=m;U.check(ok,m||'-');if(!ok&&DG.DIAG)PEND.push(DG.dump('physics-check-'+(++NFAIL),AM||A0,{check:m,seedBase:SEED_BASE}))};
const PORT=+process.env.PORT||8803,SHOTS=process.env.SHOTS||'';
const SEED_BASE=+process.env.SEED_BASE||1;let launchN=0;
const shot=async(p,n)=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,n+'.png')})}};
const grantAll=p=>p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.owned=BP2.DATA.SKILLS.filter(s=>s.cls===d.cls).map(s=>s.id);localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));BPX.go(BP2.UI.skillPick)});
async function setupMage(p){await p.evaluate(()=>{window.__r2auto=false});await p.click('#lrpg2');await p.waitForSelector('.r2-ccard');await p.click('.r2-ccard[data-c="mage"]');await p.waitForSelector('.r2-sk');
 await grantAll(p);await p.waitForSelector('.r2-sk:not(.locked)[data-s="mage_meteor"]');for(const s of ['mage_fireball','mage_bigfire','mage_meteor'])await p.click(`.r2-sk[data-s="${s}"]`);
 await p.click('#r2ok');await p.waitForSelector('.r2-king')}
const SK={sub:'mage_missile',main:'mage_fireball',power:'mage_bigfire',ult:'mage_meteor'};
const atks=p=>p.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='atk'));
async function toBattle(p){await p.evaluate(()=>BP2.UI.battle(['goblinKing','golem'],'t'+Date.now(),res=>{window.__r2end=res;BPX.go(BP2.UI.kingdom)}));await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000})}
async function settle(p){await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(document.querySelector('.r2-def')&&window.__r2def&&!window.__r2def.result)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000});
 await p.evaluate(()=>{const S=window.__r2def;if(window.__r2battle.B.phase==='monster'&&S&&!S.result){S.press(S.t0);S.onTest()}});await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000})}
async function launch(p,id,tier,age,o={}){const seed=o.seed||SEED_BASE*1000+(++launchN);
 await p.evaluate(([id,a,seed,man])=>{window.__r2mg2pool=[id];window.__r2mg2seed=seed;window.__r2physManual=man;BPX.S.age=a;const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));if(d.hist&&d.hist.__mg2)d.hist.__mg2.last=null;d.hist[id]=[];localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))},[id,age,seed,!!o.manual]);
 await toBattle(p);await p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;B.player.mp=B.player.maxMp;__r2battle.refresh()});
 const sel=`button.r2-use[data-s="${SK[tier]}"]`;o.tap?await p.tap(sel):await p.click(sel);await p.waitForSelector('.m2 .m2-start');
 o.tap?await p.tap('.m2-start'):await p.click('.m2-start');await p.waitForFunction(()=>window.__m2&&__m2.S.phase==='play'&&__m2.view);
 return p.evaluate(()=>({id:__m2.S.id,age:__m2.S.cfg.age,tier:__m2.S.cfg.tier,time:__m2.S.cfg.timeSec,P:__m2.problem.cfg.params,q:__m2.problem.q,sig:__m2.problem.sig}))}
const closed=p=>p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:15000});
const lastAtk=async p=>{const A=await atks(p);return A[A.length-1]};
const center=(p,sel)=>p.evaluate(sel=>{const b=document.querySelector(sel);b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},sel);
const input=(p,cdp)=>({cdp,async touch(x,y){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})},async tap(sel){const [x,y]=await center(p,sel);if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}else await p.mouse.click(x,y)},
 // 게임 좌표 (x, y: 위쪽이 +) → 화면 좌표
 async at(x,y){return p.evaluate(([x,y])=>{const s=document.querySelector('.ph-svg'),pt=s.createSVGPoint();pt.x=x;pt.y=BP2.MG2PH.AN.H-y;const r=pt.matrixTransform(s.getScreenCTM());return [r.x,r.y]},[x,y])},
 async drag(pts){const xy=[];for(const [x,y] of pts)xy.push(await this.at(x,y));
  if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:xy[0][0],y:xy[0][1]}]});for(const [x,y] of xy.slice(1))await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  else{await p.mouse.move(xy[0][0],xy[0][1]);await p.mouse.down();for(const [x,y] of xy.slice(1))await p.mouse.move(x,y,{steps:3});await p.mouse.up()}}});
const J=x=>JSON.stringify(x);
const V=p=>p.evaluate(()=>Object.assign(__m2.view.state(),{ph:__m2.S.phase,att:__m2.S.attempts,score:__m2.S.score,res:__m2.S.result}));
// 각도 조절: 게임 좌표의 조준점 (대포 축에서 deg 방향 300)
const aimPt=deg=>{const t=deg*Math.PI/180;return [70+300*Math.cos(t),50+300*Math.sin(t)]};
async function landed(p,n){await p.waitForFunction(n=>__m2.S.phase!=='play'||(!__m2.view.flying&&__m2.view.shots.length>=n),n,{timeout:15000})}
// 풀이: 남은 목표물을 맞히는 각도로 맞추고 발사 (키보드·버튼·끌기 중 하나)
async function solveAngle(p,io,how){for(let k=0;k<8;k++){if(await p.evaluate(()=>__m2.S.phase!=='play'))return;const a=await p.evaluate(()=>__m2.view.next());const n=await p.evaluate(()=>__m2.view.shots.length);
  if(how==='drag')await io.drag([aimPt(a+12),aimPt(a)]);else await p.evaluate(a=>__m2.view.setAngle(a),a);
  if(how==='key')await p.keyboard.press('Space');else await io.tap('.ph-fire');await landed(p,n+1)}}

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();try{
 const pcCtx=await b.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});const {p,errs}=await newApp(b,PORT,{ctx:pcCtx});A0=await DG.attach(pcCtx,p,errs);await setupMage(p);const io=input(p);
 const save0=await p.evaluate(()=>localStorage.getItem('brainpark-rpg2-v1'));
 check(await p.evaluate(()=>{const rd=BP2.MG2.readiness();return BP2.MG2.liveEnabled()===false&&BP2.MG2.LIVE.enabled===false&&rd.implemented===15&&rd.invalid.length===0&&rd.ready}),'15/15 구현·화면까지 준비 (Phase 27.5-5, 운영 활성화는 꺼짐)');
 const sw=await p.evaluate(async()=>{const t=await (await fetch('sw.js')).text();const files=['rpg2/mg2-physics.js','rpg2/mg2-physics-views.js'];const st=await Promise.all(files.map(async f=>(await fetch(f)).status));return {inList:files.every(f=>t.includes(`'${f}'`)),st,ver:/phase27-5-(physics|language|integration|final-qa)|phase27-6-operation-policy|phase27-7-battle-recovery|phase28-7-1-character-growth|phase28-7-2-monster-skill-growth|phase28-7-3a0-save-safety/.test(t),mods:!!(BP2.MG2PH&&BP2.MG2PV)}});
 check(sw.inList&&sw.st.every(x=>x===200)&&sw.ver&&sw.mods,'PWA 캐시 목록·버전에 새 스크립트, 실제로 불러와짐');
 await p.evaluate(()=>{window.__r2mg2pool=null});await toBattle(p);await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.r2-mg');check(!(await p.$('.m2')),'운영 경로는 기존 미니게임 그대로');await p.evaluate(()=>__r2run.finish('fail'));await settle(p);

 /* ===== 각도 조절 ===== */
 // 6세 보조: 큰 목표물·전체 예상 궤적·기회 3·5° 단위·시간 제한 없음
 let I=await launch(p,'mg2:angle','sub',6);
 check(I.P.shots===3&&I.P.step===5&&I.q.targets.length===1&&I.q.obstacles.length===0&&I.q.targets[0].r===46&&I.time===null,'[각도] 6세 보조: 목표물 1·장애물 0·기회 3·5°·큰 목표물·시간 없음');
 check(await p.evaluate(()=>!document.querySelector('[data-k="time"]')&&/기회 3/.test(document.querySelector('.m2-hud').textContent)&&/목표물 0 \/ 1/.test(document.querySelector('.m2-hud').textContent)&&document.querySelector('.ph-guide').getAttribute('points').split(' ').length>20&&document.querySelector('.ph-deg').textContent==='45°'),'[각도] 카운트다운 없음·기회·목표물 표시·전체 예상 궤적·현재 각도 45°');
 await shot(p,'pc-angle-aim');
 await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowUp');let s=await V(p);check(s.deg===55&&s.att===3&&!s.shots.length,'[각도] 방향키 → 5°씩, 각도 조절은 기회를 쓰지 않음');
 await p.keyboard.press('ArrowLeft');check((await V(p)).deg===50,'[각도] 방향키 ← 내리기');
 await io.drag([aimPt(40),aimPt(30),aimPt(22)]);s=await V(p);check(s.deg===20&&s.att===3,`[각도] 마우스 끌기 → 가장 가까운 5° 단위 (${s.deg}°), 기회 그대로`);
 await io.tap('.ph-btn[data-d="1"]');check((await V(p)).deg===25,'[각도] ▶ 버튼');
 // 빗나가는 각도로 발사 → 이동 중 추가 발사(버튼·Space·Enter) 무시 → 착지 후 기회 1 차감·궤적 남음
 const miss=await p.evaluate(()=>__m2.view.miss(1));await p.evaluate(a=>__m2.view.setAngle(a),miss);await io.tap('.ph-fire');
 check((await V(p)).flying,'[각도] 발사: 투사체 이동 중');await io.tap('.ph-fire');await p.keyboard.press('Space');await p.keyboard.press('Enter');await p.keyboard.press('ArrowRight');
 s=await V(p);check(s.shots.length===1&&s.deg===miss&&s.att===3,'[각도] 이동 중: 추가 발사·각도 바꾸기 무시, 결과 전에는 기회 그대로');await shot(p,'pc-angle-flight');
 await landed(p,1);s=await V(p);check(s.att===2&&s.ph==='play'&&s.done.length===0&&await p.evaluate(()=>document.querySelectorAll('.ph-trail').length===1),'[각도] 빗나감: 착지 후 기회 1 차감·지난 궤적 표시');
 await solveAngle(p,io,'key');await closed(p);await settle(p);let r=await lastAtk(p);check(r&&r.mg==='success','[각도] 맞히는 각도 + Space → 성공 (결과 1번, 스킬 발동)');
 check(await p.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='atk').length)===(await atks(p)).length,'[각도] 결과 한 번');
 // 기회 소진 → 실패. 마지막 투사체가 멈추기 전에는 실패하지 않음
 I=await launch(p,'mg2:angle','main',7);check(I.P.shots===3&&I.P.step===3&&I.q.targets[0].r===42,'[각도] 7세 주: 기회 3·3°·큰 목표물');
 check(await p.evaluate(()=>{const g=document.querySelector('.ph-guide').getAttribute('points').split(' ');return g.length>3&&g.length<70}),'[각도] 7세: 일부 예상 궤적');
 for(let k=0;k<3;k++){const m=await p.evaluate(()=>__m2.view.miss());await p.evaluate(a=>__m2.view.setAngle(a),m);await io.tap('.ph-fire');
  if(k===2){s=await V(p);check(s.flying&&s.ph==='play'&&s.att===1,'[각도] 마지막 발사 비행 중: 아직 실패 아님')}await landed(p,k+1)}
 await closed(p);await settle(p);r=await lastAtk(p);check(r&&r.mg==='fail','[각도] 기회 소진·목표물 남음 → 실패');
 // 필살기(10세): 여러 목표물, 마지막 기회에 모두 맞히면 성공 우선. 끌기로 조준
 I=await launch(p,'mg2:angle','ult',10);check(I.P.shots===5&&I.P.step===1&&I.q.targets.length>=2&&I.q.targets.length<=3&&I.q.obstacles.length>=2&&I.q.obstacles.length<=3&&I.q.targets.every(c=>c.r===20),'[각도] 10세 필살기: 목표물 2~3·장애물 2~3·기회 5·1°·작은 목표물');
 check(await p.evaluate(()=>document.querySelector('.ph-guide').getAttribute('points')===''),'[각도] 10세: 예상 궤적 없음');
 const nT=I.q.targets.length;for(let k=0;k<5-nT;k++){const m=await p.evaluate(()=>__m2.view.miss());await p.evaluate(a=>__m2.view.setAngle(a),m);await p.keyboard.press('Enter');await landed(p,k+1)}
 check((await V(p)).att===nT,`[각도] 남은 기회 = 남은 목표물 ${nT}`);await shot(p,'pc-angle-ult');
 await solveAngle(p,io,'drag');await closed(p);await settle(p);r=await lastAtk(p);check(r&&r.mg==='success','[각도] 마지막 기회에 마지막 목표물 → 성공 우선 (끌기 조준)');

 /* ===== 프레임·시간 (수동 프레임, 같은 문제) ===== */
 const FIX=await p.evaluate(()=>{const cf=BP2.MG2.config('mg2:angle',9,'ult');return BP2.MG2.makeProblem('mg2:angle',cf,{rng:BP2.RNG.seeded(424242),commit:false})});
 const runAt=async(frames)=>p.evaluate(async([fr,prob])=>{window.__R2TEST=true;window.__r2physManual=true;const host=document.createElement('div');document.body.appendChild(host);
  const cf=BP2.MG2.config('mg2:angle',9,'ult');prob.cfg=cf;const rules=BP2.MG2.implOf('mg2:angle').rules(cf,prob);
  const pr=BP2.MG2UI.play(host,{id:'mg2:angle',cfg:cf,problem:prob,rules,autoStart:true,fast:true});const v=__m2.view,out=[];
  for(let k=0;k<8&&__m2.S.phase==='play';k++){let m=0;v.done.forEach(i=>m|=1<<i);const sv=BP2.MG2PH.solveAngle(prob.q);const a=k===0?v.miss():sv.next(m);v.setAngle(a);v.fire();
   let guard=0;const t0=v.simT;while(v.flying&&guard++<2000){const f=fr[guard%fr.length];if(f==='gap')v.gap(5000);else v.run(1000/f,f)}out.push({a,shot:v.shots[v.shots.length-1],simDur:+(v.simT-t0).toFixed(3)})}
  const res=await pr;window.__r2physManual=false;host.remove();return {res:res.result,shots:out.map(o=>[o.a,o.shot.hit.type,o.shot.hit.i,o.shot.t]),dur:out.map(o=>o.simDur),frames:v.frames.slice(-5)}},[frames,FIX]);
 const f30=await runAt([30]),f60=await runAt([60]),f120=await runAt([120]),fJit=await runAt([24,90,60,33,144]),fGap=await runAt([60,'gap',60]);

 check(f30.res==='success'&&J(f30.shots)===J(f60.shots)&&J(f60.shots)===J(f120.shots),`[프레임] 30/60/120fps: 같은 발사 → 같은 충돌·결과 (${f60.shots.length}발, ${f60.res})`);
 check(J(fJit.shots)===J(f60.shots)&&fJit.res===f60.res,'[프레임] 불규칙 프레임(24~144fps 섞음): 같은 결과');
 check(J(fGap.shots)===J(f60.shots)&&fGap.res===f60.res&&fGap.dur.every((d,i)=>Math.abs(d-f60.dur[i])<0.06),'[프레임] 비행 중 5초 멈춤(백그라운드 복귀): 순간 이동 없이 같은 결과·같은 비행 시간');
 // 긴 멈춤 한 번에 반영되는 시간은 최대 0.05초, 숨김 동안 정지
 const gp=await p.evaluate(async prob=>{window.__R2TEST=true;window.__r2physManual=true;const host=document.createElement('div');document.body.appendChild(host);const cf=BP2.MG2.config('mg2:angle',9,'ult');prob.cfg=cf;
  const rules=BP2.MG2.implOf('mg2:angle').rules(cf,prob);const pr=BP2.MG2UI.play(host,{id:'mg2:angle',cfg:cf,problem:prob,rules,autoStart:true,fast:true});const v=__m2.view;
  v.setAngle(v.miss());v.fire();v.run(100,60);const a=v.state().flightT;v.gap(8000);const b=v.state().flightT;
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));const c0=v.simT;v.run(500,60);const c1=v.simT;
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));v.gap(3000);const d=v.simT;v.run(50,60);const e=v.simT;
  delete document.hidden;__m2.S.giveUp();await pr;window.__r2physManual=false;host.remove();return {jump:+(b-a).toFixed(4),hidden:+(c1-c0).toFixed(4),back:+(d-c1).toFixed(4),after:+(e-d).toFixed(4),clamped:v.frames.some(f=>f.clamped)}},FIX);
 check(gp.jump<=0.0501&&gp.clamped,`[프레임] 8초 멈춤 뒤 한 프레임: 물리 ${gp.jump}초만 진행 (최대 0.05)`);
 check(gp.hidden===0&&gp.back===0&&gp.after>0,`[프레임] 화면 숨김 동안 정지 (${gp.hidden}), 돌아온 첫 프레임 0초, 이후 정상 진행`);
 // 화면 크기 변경: 상태 그대로, 그림만 맞춰짐
 I=await launch(p,'mg2:angle','power',8);check(I.P.step===2&&I.q.targets.every(c=>c.r===32)&&await p.evaluate(()=>document.querySelector('.ph-guide.dir')&&document.querySelector('.ph-guide').getAttribute('points').split(' ').length===2),'[각도] 8세 강화: 2°·중간 목표물·발사 방향 표시');
 await p.evaluate(()=>__m2.view.setAngle(__m2.view.miss()));await io.tap('.ph-fire');const before=await V(p);await p.setViewportSize({width:820,height:620});
 await landed(p,1);const after=await V(p);check(after.deg===before.deg&&after.shots.length===1&&after.att===I.P.shots-1&&after.ph==='play','[각도] 비행 중 화면 크기 변경: 각도·발사·기회 상태 그대로');
 const fit=await p.evaluate(()=>{const s=document.querySelector('.ph-svg').getBoundingClientRect(),a=document.querySelector('.m2-area').getBoundingClientRect();return s.width<=a.width+1&&s.height<=a.height+1&&s.width>200});check(fit,'[각도] 바뀐 크기에 맞춰 그림');
 await p.setViewportSize({width:1280,height:900});await solveAngle(p,io,'btn');await closed(p);await settle(p);
 // 결과 뒤: 게임 자원 정리 (루프·입력), 늦은 입력 무시
 const cl=await p.evaluate(()=>({game:__m2.game.disposed&&__m2.game.size===0,scope:__m2.scope.disposed}));check(cl.game&&cl.scope,'[각도] 결과 뒤 루프·입력·타이머 정리');
 const nA=(await atks(p)).length;await p.keyboard.press('Space');await p.keyboard.press('Enter');check((await atks(p)).length===nA,'[각도] 끝난 뒤 입력 무시');

 /* ===== 스택타워 ===== */
 // 실제 입력: 블록이 아래 블록과 거의 맞을 때 누른다 (상태 기준 대기). 판정은 입력 시각의 위치로
 // 사람처럼 조금 앞서 누른다: 입력 지연(lead 초) 뒤의 위치가 맞을 때 (누를 좌표는 미리 계산 → 기다림이 끝나면 바로 입력)
 const near=(p,f,lead)=>p.waitForFunction(([f,lead])=>{const v=__m2.view,s=v.state();if(s.over||__m2.S.phase!=='play')return true;if(!v.ready()||!s.cur)return false;const b=v.blockAt(v.now+lead);return Math.abs(b.x-s.top.x)<=s.top.w*f},[f,lead||0.03],{timeout:30000,polling:'raf'});
 async function stackPlay(p,io,how,f){for(let k=0;k<20;k++){if(await p.evaluate(()=>__m2.S.phase!=='play'))return;
   const n=await p.evaluate(()=>__m2.view.state().floors);const h=how==='mix'?['key','svg','btn'][k%3]:how;const xy=h==='svg'?await io.at(500,300):h==='btn'?await center(p,'.ph-fire'):null;
   await near(p,f||0.04);if(await p.evaluate(()=>__m2.S.phase!=='play'))return;
   if(h==='key')await p.keyboard.press('Space');else if(io.cdp)await io.touch(xy[0],xy[1]);else await p.mouse.click(xy[0],xy[1])
   await p.waitForFunction(n=>__m2.S.phase!=='play'||__m2.view.state().floors>n,n,{timeout:5000})}}
 I=await launch(p,'mg2:stacktower','sub',6);
 check(I.P.floors===3&&I.P.speed===0.25&&I.P.perfectTol===0.05&&I.q.initW===500&&I.time===null,'[스택] 6세 보조: 목표 3층·폭 25%/초·완벽 ±5%·초기 너비 50%·시간 없음');
 check(await p.evaluate(()=>!document.querySelector('[data-k="time"]')&&/층 0 \/ 3/.test(document.querySelector('.m2-hud').textContent)),'[스택] 카운트다운 없음·층 진행 표시');
 await near(p,0.02);await p.keyboard.press('Space');await p.keyboard.press('Space');
 let st=await p.evaluate(()=>({s:__m2.view.state(),d:(__m2.vlog||[]).filter(x=>x.t==='drop')}));
 check(st.s.floors===1&&st.d.length===1,'[스택] Space 연속 두 번: 블록 하나만 처리');
 const d0=st.d[0];// 입력이 마지막 프레임 뒤면 그만큼 앞으로, 앞이면(이벤트가 프레임 뒤에 전달) 그만큼 되돌려 판정
 const want0=d0.ets>=d0.f0?Math.min(0.05,(d0.ets-d0.f0)/1000):-Math.min(0.1,(d0.f0-d0.ets)/1000);
 check(d0.ets!=null&&d0.f0!=null&&Math.abs((d0.st-d0.s0)-want0)<0.002,`[스택] 판정 시각 = 입력 시각 (마지막 그린 프레임 기준 ${((d0.st-d0.s0)*1000).toFixed(1)}ms)`);
 check(await p.evaluate(d=>{const top=__m2.view.tower[0],tol=__m2.problem.q.tol*top.w;return (Math.abs(d.bx-top.x)<=tol)===(d.type==='perfect')},d0),`[스택] 입력 위치로 판정 (${d0.type}, 어긋남 ${Math.abs(d0.bx-d0.top).toFixed(1)})`);
 await shot(p,'pc-stack');
 await stackPlay(p,io,'mix');await closed(p);await settle(p);r=await lastAtk(p);check(r&&r.mg==='success','[스택] 키보드·클릭·버튼으로 3층 → 성공 (결과 1번)');
 // 실패: 크게 어긋나게 놓아 너비를 줄인 뒤 아예 안 겹치게
 I=await launch(p,'mg2:stacktower','ult',7);check(I.P.floors===12&&I.q.initW===350&&Math.abs(I.P.speed-0.39)<1e-9&&I.P.up===0.05,'[스택] 7세 필살기: 12층·초기 너비 35%·폭 39%/초·층당 5%');
 for(let k=0;k<12;k++){if(await p.evaluate(()=>__m2.S.phase!=='play'))break;
  await p.waitForFunction(()=>{const v=__m2.view,s=v.state();if(s.over)return true;if(!v.ready()||!s.cur)return false;const dx=Math.abs(s.cur.x-s.top.x);return dx>=s.top.w+8||(dx>s.top.w*0.55&&dx<s.top.w*0.8)},null,{timeout:30000});
  const n=await p.evaluate(()=>__m2.view.state().floors);await p.keyboard.press('Space');await p.waitForFunction(n=>__m2.S.phase!=='play'||__m2.view.state().floors>n,n,{timeout:5000})}
 const fl=await p.evaluate(()=>(__m2.vlog||[]).filter(x=>x.t==='drop').map(x=>x.type));
 await closed(p);await settle(p);r=await lastAtk(p);check(r&&r.mg==='fail'&&fl[fl.length-1]==='miss'&&fl.slice(0,-1).every(t=>t==='cut'),`[스택] 실제 입력: 잘려서 좁아진 뒤 안 겹치면 즉시 실패 (${fl.join(',')})`);
 // 수동 프레임: 같은 입력 시각이면 30/60/120fps 상관없이 같은 탑, 카메라 상승, 화면 크기 변경, 긴 멈춤
 const stackRun=async(fps,resize)=>{await launch(p,'mg2:stacktower','ult',10,{manual:true,seed:777});
  const out=await p.evaluate(async([fps])=>{const v=__m2.view,offs=[0,9,-4,3,0,-11,6,0,2,-3,5,0];for(const o of offs){if(__m2.S.phase!=='play')break;const top=v.tower[v.tower.length-1];const t=v.timeAt(top.x+o,v.now+0.16);
    while(v.now+1/fps<t)v.run(1000/fps,fps);v.to(t);document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}))}return {tower:v.tower.map(b=>[+b.x.toFixed(6),+b.w.toFixed(6)]),cam:v.cam,res:__m2.S.result}},[fps]);
  return out};
 const s30=await stackRun(30),s60=await stackRun(60),s120=await stackRun(120);await settle(p);
 check(s60.res==='success'&&J(s30.tower)===J(s60.tower)&&J(s60.tower)===J(s120.tower),`[스택] 30/60/120fps: 같은 입력 시각 → 같은 탑 (${s60.tower.length-1}층, 소수 6자리까지 같음)`);
 check(s60.cam>100,`[스택] 탑이 높아지면 카메라 상승 (${s60.cam.toFixed(0)})`);
 await launch(p,'mg2:stacktower','power',9,{manual:true,seed:31});
 const g2=await p.evaluate(()=>{const v=__m2.view;v.run(300,60);const a=v.now;v.gap(9000);const b=v.now;return {jump:+(b-a).toFixed(4)}});check(g2.jump<=0.0501,`[스택] 9초 멈춤 뒤 한 프레임: ${g2.jump}초만 진행`);
 const sz0=await p.evaluate(()=>__m2.view.state());await p.setViewportSize({width:700,height:560});const sz1=await p.evaluate(()=>{__m2.view.run(16,60);return __m2.view.state()});
 check(sz1.floors===sz0.floors&&J(sz1.top)===J(sz0.top)&&await p.evaluate(()=>{const s=document.querySelector('.ph-svg').getBoundingClientRect(),a=document.querySelector('.m2-area').getBoundingClientRect();return s.width<=a.width+1&&s.height<=a.height+1}),'[스택] 화면 크기 변경: 탑 상태 그대로, 그림만 맞춤');
 await p.setViewportSize({width:1280,height:900});
 // 도전 포기: 공통 실패 계약
 await p.click('.m2 [data-a=quit]');await p.click('.m2 [data-a=quit]');await closed(p);await settle(p);r=await lastAtk(p);check(r&&r.mg==='fail','[스택] 도전 포기 → 실패 (공통 계약)');
 check(await p.evaluate(()=>__m2.game.disposed&&__m2.game.size===0&&__m2.scope.disposed),'[스택] 끝난 뒤 루프·입력 정리');

 /* ===== 핑퐁 ===== */
 // 실제 입력: 공이 내려오면 떨어질 곳(벽 반사 포함)을 계산해 마우스/손가락을 그 위치로 (패들 끝으로 받아 AI 반대쪽으로)
 const pongAim=(p,avoid)=>p.evaluate(avoid=>{if(__m2.S.phase!=='play'||!document.querySelector('.ph-svg'))return {done:true};   // 결과가 나면 창이 곧 닫힌다 (그 사이 조준 계산 안 함)
  const v=__m2.view,s=v.state(),PG=BP2.MG2PH.PG,q=__m2.problem.q;let gx=300;
  if(s.phase==='play'&&s.ball.vy<0){const ty=(s.ball.y-(PG.PY+PG.PH/2+PG.BR))/(-s.ball.vy);let x=s.ball.x+s.ball.vx*ty;const L=PG.BR,R=PG.W-PG.BR,sp=R-L;let d=((x-L)%(2*sp)+2*sp)%(2*sp);x=L+(d<=sp?d:2*sp-d);gx=Math.max(q.padW/2,Math.min(PG.W-q.padW/2,avoid?(x<PG.W/2?PG.W:0):x-(s.aiPad>300?-1:1)*0.5*q.padW/2))}   // avoid: 공에서 먼 끝으로 (일부러 놓치기)
  const svg=document.querySelector('.ph-svg'),pt=svg.createSVGPoint();pt.x=gx;pt.y=PG.H-PG.PY;const r=pt.matrixTransform(svg.getScreenCTM());return {x:r.x,y:r.y,done:__m2.S.phase!=='play',dbg:[Math.round(gx),Math.round(s.pad),Math.round(s.ball.x),Math.round(s.ball.y),Math.round(s.ball.vy)]}},!!avoid);
 const AIMLOG=[];
 async function pongPlay(p,io,lim,avoid){const t0=Date.now();let down=false;AIMLOG.length=0;while(Date.now()-t0<(lim||90000)){const a=await pongAim(p,avoid);if(a.done)break;AIMLOG.push([Date.now()-t0,Math.round(a.x),Math.round(a.y),a.dbg]);if(AIMLOG.length>60)AIMLOG.shift();
   if(io.cdp){if(!down){await io.cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a.x,y:a.y}]});down=true}else await io.cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x,y:a.y}]})}
   else await p.mouse.move(a.x,a.y);await p.waitForTimeout(25)}
  if(down)await io.cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
 I=await launch(p,'mg2:pong','sub',10);check(I.P.goal===1&&I.P.ballSpeed===0.55&&I.P.padW===0.25&&I.P.aiSpeed===0.45&&I.P.inc===0.03&&I.time===null,'[핑퐁] 10세 보조: 1점·공 55%·패들 25%·AI 45%·반사당 3%·시간 없음');
 check(await p.evaluate(()=>!document.querySelector('[data-k="time"]')&&/내 점수 0 \/ 1/.test(document.querySelector('.m2-hud').textContent)&&/목표 1점/.test(document.querySelector('.pg-score').textContent)),'[핑퐁] 카운트다운 없음·점수·목표 표시');
 // 키보드: → 누르는 동안만 이동
 const k0=(await p.evaluate(()=>__m2.view.state())).pad;await p.keyboard.down('ArrowRight');await p.waitForTimeout(250);await p.keyboard.up('ArrowRight');const k1=(await p.evaluate(()=>__m2.view.state())).pad;await p.waitForTimeout(150);const k2=(await p.evaluate(()=>__m2.view.state())).pad;
 check(k1>k0+40&&k2===k1,`[핑퐁] → 키: 누르는 동안만 오른쪽으로 (${k0.toFixed(0)} → ${k1.toFixed(0)}, 뗀 뒤 그대로)`);
 await pongPlay(p,io);const pv=await p.evaluate(()=>(__m2.vlog||[]).filter(x=>x.t==='point'));await shot(p,'pc-pong');
 await closed(p);await settle(p);r=await lastAtk(p);check(r&&r.mg==='success'&&pv.filter(x=>x.who==='me').length===1,`[핑퐁] 마우스로 실제 AI 상대 → 1점 먼저 성공 (점수 기록 ${pv.map(x=>x.who).join(',')})`+(r&&r.mg==='success'?'':' '+JSON.stringify(AIMLOG.slice(-25))));
 // 실패: 마우스로 패들을 공에서 먼 쪽으로 옮겨 일부러 놓침 → AI 가 먼저 2점
 I=await launch(p,'mg2:pong','main',9);
 let pf=[];{const t0=Date.now();while(Date.now()-t0<90000){const a=await pongAim(p,true);if(a.done)break;await p.mouse.move(a.x,a.y);await p.waitForTimeout(25)}pf=await p.evaluate(()=>(__m2.vlog||[]).filter(x=>x.t==='point').map(x=>x.who))}
 await closed(p);await settle(p);r=await lastAtk(p);check(r&&r.mg==='fail'&&pf.filter(x=>x==='ai').length===2,`[핑퐁] 공을 피해 놓치면 AI 가 2점 먼저 → 실패 (${pf.join(',')})`);
 // 수동 프레임: 같은 입력(간격마다 같은 플레이어)이면 30/60/120fps·불규칙·긴 멈춤에서 같은 경기
 const pongRun=async frames=>{await launch(p,'mg2:pong','power',8,{manual:true,seed:555});return p.evaluate(async fr=>{const v=__m2.view;v.autoplay(true);let g=0;
   while(__m2.S.phase==='play'&&g++<200000){const f=fr[g%fr.length];if(f==='gap')v.gap(6000);else v.run(1000/f,f)}const s=v.state();return {res:__m2.S.result,me:s.me,ai:s.ai,hits:s.hits,t:s.t}},frames)};
 const p30=await pongRun([30]);await settle(p);const p60=await pongRun([60]);await settle(p);const p120=await pongRun([120]);await settle(p);const pJ=await pongRun([60,24,144,'gap',90]);await settle(p);
 check(p60.res==='success'&&J(p30)===J(p60)&&J(p60)===J(p120),`[핑퐁] 30/60/120fps: 같은 경기 (${p60.me}:${p60.ai}, 반사 ${p60.hits}번, ${p60.t}초)`);
 check(J(pJ)===J(p60),'[핑퐁] 불규칙 프레임 + 6초 멈춤(백그라운드) 섞어도 같은 경기 (순간 이동·강제 실점 없음)');
 // 숨김: 공 정지, 돌아와도 밀린 시간 반영 안 함 → 실점 없음
 await launch(p,'mg2:pong','ult',10,{manual:true,seed:12});
 const hv=await p.evaluate(()=>{const v=__m2.view;v.run(1500,60);const a=v.state();Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));v.run(5000,60);const b=v.state();
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));v.gap(20000);const c=v.state();delete document.hidden;return {a,b,c}});
 check(J(hv.a.ball)===J(hv.b.ball)&&hv.b.ai===hv.a.ai&&J(hv.c.ball)===J(hv.a.ball)&&hv.c.ai===0,'[핑퐁] 화면 숨김 동안 공 정지, 복귀 첫 프레임에도 그대로 (실점 없음)');
 await p.click('.m2 [data-a=quit]');await p.click('.m2 [data-a=quit]');await closed(p);await settle(p);r=await lastAtk(p);check(r&&r.mg==='fail','[핑퐁] 도전 포기 → 실패');
 check(await p.evaluate(()=>__m2.game.disposed&&__m2.game.size===0),'[핑퐁] 끝난 뒤 루프·입력 정리');

 const save1=await p.evaluate(()=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))),s0=JSON.parse(save0);
 check(save1.cls===s0.cls&&JSON.stringify(save1.owned)===JSON.stringify(s0.owned)&&Object.keys(s0).every(k=>k in save1)&&['mg2:angle','mg2:stacktower','mg2:pong'].every(id=>Array.isArray(save1.hist[id])),'저장 데이터 유지 (기존 키 그대로·출제 이력만 추가)');
 check(!errs.length,'PC 오류 없음 '+errs.slice(0,3).join(' | '));
 await DG.close(A0);A0=null;

 /* ===== 휴대폰 320·360·390·430: 가장 복잡한 화면 + 실제 터치 ===== */
 for(const w of [320,360,390,430]){const ctx=await b.newContext({viewport:{width:w,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const m=await newApp(b,PORT,{ctx});const q2=m.p;AM=await DG.attach(ctx,q2,m.errs);await setupMage(q2);const cdp=await ctx.newCDPSession(q2);const tio=input(q2,cdp);
  const layout=()=>q2.evaluate(()=>{const W=innerWidth,area=document.querySelector('.m2-area');const els=[...document.querySelectorAll('.m2 .pz *')].filter(e=>e.getBoundingClientRect().width>0&&!(e instanceof SVGElement&&e.closest('svg')!==e));
   const sv=document.querySelector('.ph-svg').getBoundingClientRect();
   return {doc:document.documentElement.scrollWidth<=W,over:els.filter(e=>{const r=e.getBoundingClientRect();return r.right>W+1||r.left<-1}).length,areaOver:area.scrollWidth<=area.clientWidth+1,svg:sv.width>=W*0.7,
    btn:[...document.querySelectorAll('.m2 .pz button')].every(b=>{const r=b.getBoundingClientRect();return r.height>=40&&r.width>=40})}});
  const quit=async()=>{await tio.tap('.m2 [data-a=quit]');await tio.tap('.m2 [data-a=quit]');await closed(q2);await settle(q2)};
  for(const id of ['mg2:stacktower','mg2:pong']){await launch(q2,id,'ult',10,{tap:true});const L=await layout();const nm=id.slice(4);
   check(L.doc&&L.over===0&&L.areaOver&&L.svg,`${w}px ${nm} 필살기: 가로 넘침 없음·게임 화면 충분`);check(L.btn,`${w}px ${nm}: 버튼 40px 이상`);await shot(q2,`mobile-${w}-${nm}`);
   if(id==='mg2:pong'){// 손가락 끌기: 패들이 따라오고, 뗄 때는 움직이지 않음, 페이지 스크롤 없음
    const sy=await q2.evaluate(()=>[scrollY,document.querySelector('.m2-area').scrollTop]);const sv=await q2.evaluate(()=>{const r=document.querySelector('.ph-svg').getBoundingClientRect();return [r.left,r.top,r.width,r.height]});
    const y=sv[1]+sv[3]*0.85;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sv[0]+sv[2]*0.5,y}]});for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sv[0]+sv[2]*(0.5-k*0.05),y:y-k*8}]});
    await q2.waitForTimeout(120);const a=(await V(q2)).target;await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await q2.waitForTimeout(100);const b=await V(q2);const sy2=await q2.evaluate(()=>[scrollY,document.querySelector('.m2-area').scrollTop]);
    check(a<230&&b.target===a&&J(sy)===J(sy2),`${w}px 핑퐁: 손가락 끌기로 패들 이동(${a.toFixed(0)}), 뗄 때 그대로, 스크롤 없음`+J({a,b:b.target,sy,sy2}))}
   await quit()}
  await launch(q2,'mg2:stacktower','main',8,{tap:true});await stackPlay(q2,tio,'svg',0.03);await closed(q2);await settle(q2);let r3=await lastAtk(q2);check(r3&&r3.mg==='success',`${w}px 스택: 실제 터치로 5층 성공`);
  await launch(q2,'mg2:pong','sub',8,{tap:true});await pongPlay(q2,tio);await closed(q2);await settle(q2);r3=await lastAtk(q2);check(r3&&r3.mg==='success',`${w}px 핑퐁: 손가락 끌기로 AI 상대 성공`);
  await launch(q2,'mg2:angle','ult',10,{tap:true});const L=await layout();
  check(L.doc&&L.over===0&&L.areaOver&&L.svg,`${w}px 각도 필살기: 가로 넘침 없음·게임 화면 충분`);check(L.btn,`${w}px 각도: 버튼 40px 이상`);await shot(q2,`mobile-${w}-angle`);
  await tio.drag([aimPt(50),aimPt(35)]);check((await V(q2)).deg===35,`${w}px 각도: 실제 터치 끌기로 조준`);
  // 연속 터치: 발사 버튼 세 번 → 한 발만
  // 비행 1초 이상인 빗나가는 각도 (세 번 누르는 동안 착지하지 않게)
  await q2.evaluate(()=>__m2.view.setAngle(__m2.view.miss(1)));await tio.tap('.ph-fire');await tio.tap('.ph-fire');await tio.tap('.ph-fire');check((await V(q2)).shots.length===1,`${w}px 각도: 발사 연속 터치 → 한 발`);await landed(q2,1);
  await solveAngle(q2,tio,w%2?'drag':'btn');await closed(q2);await settle(q2);const r2=await lastAtk(q2);check(r2&&r2.mg==='success',`${w}px 각도: 실제 터치로 성공 (결과 1번)`);
  check(!m.errs.length,`${w}px 오류 없음 `+m.errs.slice(0,3).join(' | '));await DG.close(AM);AM=null;await ctx.close()}
}catch(e){const d=await DG.dump('physics-fail-'+Date.now(),AM||A0,{lastPassed:LAST,error:e.message,stack:e.stack,seedBase:SEED_BASE});
 check(false,'예외 (마지막 통과: '+LAST+'): '+e.message+' '+(e.stack||'').split('\n')[1]+(d?' · 진단: '+d:''))}
finally{await Promise.all(PEND).catch(()=>{});await b.close();srv.kill();done('rpg2-mg2-physics-ui')}})();
