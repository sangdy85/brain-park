// Phase 27.5-7 최종 검증 (브라우저 에뮬레이션, Chromium)
// [의도] 운영 활성화 의도(__r2liveIntent: 테스트 화면에서만 의도를 켠 것처럼)와 준비 상태 분리:
//        의도 꺼짐 → 기존 8종 / 의도 켜짐+준비 완료 → 15종 / 의도 켜짐+준비 실패(view·params·생성·MG2 모듈 없음) → 기존 8종 대체 없음, MP·이력 그대로
// [이탈] 전투 12시점에서 화면 이탈 → 떠난 화면 콜백 없음, MP·보상·HP·사냥 진행이 한 번만·일관되게 저장. 3시점은 새로고침으로도
// [실제 입력] 통합 경로(15종 무작위)에서 출제된 게임을 각 게임 UI 검사의 실제 입력 풀이로 풀어 전투 진행 (세션 함수 직접 호출 아님)
// [앱 전환] 기억 단계 중 숨김/복귀 반복으로 기억 시간이 늘지 않음 (Phase 27.6부터 멈춘 시간만큼만 끝 시각 이동)
const {chromium}=require('playwright');
const U=require('./_util'),{serve,check,done}=U;const PLAY=require('./_mg2play');
const PORT=+process.env.PORT||8808,J=x=>JSON.stringify(x),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const KEY='brainpark-rpg2-v1';const save=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
const url=h=>`http://127.0.0.1:${PORT}/index.html#${h}`;
async function open(b,hash,o={}){const ctx=await b.newContext({viewport:{width:1000,height:1000},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 if(o.block)await p.route(o.block,r=>r.abort());
 await p.goto(url(hash));await p.evaluate(()=>localStorage.clear());await p.reload();await p.fill('#nm','검증');await p.click('.age[data-a="8"]');await p.click('#start');await p.waitForSelector('.lhub,.r2-main,.r2-ccard',{timeout:15000});
 await p.evaluate(()=>{const ST=BP2.STORE,D=BP2.DATA,ls=localStorage;const d=ST.load(ls);ST.chooseClass(d,'mage',BP2.RULES.cfg());d.owned=D.SKILLS.filter(s=>s.cls==='mage').map(s=>s.id);ST.setSkills(d,D.CAT_ORDER.map(c=>D.SKILLS.find(s=>s.cls==='mage'&&s.cat===c).id),BP2.RULES.cfg());ST.save(ls,d)});
 return {p,ctx,errs}}
async function battle(p,ids,key,pre){await p.evaluate(([ids,key,pre])=>{window.__r2end=undefined;BP2.UI.battle(ids,key,res=>{window.__r2end=res;BPX.go(BP2.UI.kingdom)},pre||undefined)},[ids,key,pre]);await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000})}
const fill=p=>p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;if(B.player.maxMp!=null)B.player.mp=B.player.maxMp;__r2battle.refresh()});
const force=(p,k)=>p.evaluate(k=>{const S=__m2.S;if(S.phase==='intro')S.start();if(S.phase==='memorize')S.toPlay();return k==='success'?S.succeed('t'):S.fail('t')},k);
const state=p=>p.evaluate(k=>({d:JSON.parse(localStorage.getItem(k)),old:!!document.querySelector('.r2-mg'),m2:!!document.querySelector('.m2'),msg:(document.getElementById('r2msg')||{}).textContent||'',phase:window.__r2battle&&__r2battle.B.phase,mp:window.__r2battle&&__r2battle.B.player.mp,err:window.__r2mg2err}),KEY);

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();
try{
 /* ================= [의도] ================= */
 {const {p,ctx,errs}=await open(b,'bptest&rpg2test');await p.evaluate(()=>{window.__r2auto=true});
  const tryUse=async()=>{await battle(p,['goblinKing'],'i'+Date.now());await fill(p);const s0=await state(p);await p.click('button.r2-use[data-s="mage_fireball"]');await sleep(250);const s1=await state(p);
   if(s1.m2){await force(p,'fail');await p.waitForFunction(()=>!document.querySelector('.m2'))}if(s1.old){await p.waitForFunction(()=>!document.querySelector('.r2-mg'),null,{timeout:30000}).catch(()=>{})}return {s0,s1}};
  let r=await tryUse();check(r.s1.old&&!r.s1.m2&&await p.evaluate(()=>BP2.UI.mg2Mode())===null,'의도 꺼짐(운영 현재): 기존 8종 출제');
  await p.evaluate(()=>{window.__r2liveIntent=true});await p.evaluate(()=>BPX.go(BP2.UI.kingdom));
  r=await tryUse();check(r.s1.m2&&!r.s1.old&&await p.evaluate(()=>BP2.UI.mg2Mode())==='live','의도 켜짐 + 준비 완료: 신규 15종 출제 (mode live)');
  const fails={
   view:()=>{const m=BP2.MG2.implOf('mg2:stroop');window.__keep=m.view;delete m.view},viewR:()=>{BP2.MG2.implOf('mg2:stroop').view=window.__keep},
   params:()=>{const m=BP2.MG2.implOf('mg2:pong');const k=m.params;window.__keep=k;m.params=(a,t)=>a===8&&t==='main'?null:k(a,t)},paramsR:()=>{BP2.MG2.implOf('mg2:pong').params=window.__keep},
   gen:()=>{window.__keep={};for(const id of BP2.MG2.ids()){const m=BP2.MG2.implOf(id);window.__keep[id]=m.gen;m.gen=()=>{throw new Error('강제 생성 실패')}}},genR:()=>{for(const id of BP2.MG2.ids())BP2.MG2.implOf(id).gen=window.__keep[id]},
   ui:()=>{window.__keep=BP2.MG2UI;BP2.MG2UI=undefined},uiR:()=>{BP2.MG2UI=window.__keep}};
  for(const k of ['view','params','gen','ui']){await p.evaluate(`(${fails[k].toString()})()`);r=await tryUse();await p.evaluate(`(${fails[k+'R'].toString()})()`);
   check(!r.s1.old&&!r.s1.m2&&r.s1.mp===r.s0.mp&&J(r.s1.d.hist)===J(r.s0.d.hist)&&r.s1.phase==='player'&&/다시 골라/.test(r.s1.msg),`의도 켜짐 + 준비 실패(${k}): 기존 8종 대체 없음, MP·출제 이력 그대로, 스킬 선택으로 ${J(r.s1.err)}`)}
  check(!errs.length,'의도 검사 오류 없음 '+errs.slice(0,2).join(' | '));await ctx.close()}
 // MG2 모듈 자체가 없을 때 (mg2-core.js 를 받지 못함)
 {const {p,ctx}=await open(b,'bptest&rpg2test',{block:/mg2-core\.js/});
  const st=await p.evaluate(()=>({mg2:!!BP2.MG2,intent:BP2.RULES.LIVE_MG2.enabled}));check(!st.mg2&&st.intent===false,'MG2 모듈 없음 상태 재현 (의도는 규칙 모듈에서 읽힘)');
  await p.evaluate(()=>{window.__r2liveIntent=true;window.__r2auto=true});await battle(p,['goblinKing'],'nomod');await fill(p);const s0=await state(p);
  await p.click('button.r2-use[data-s="mage_fireball"]');await sleep(300);const s1=await state(p);
  check(!s1.old&&!s1.m2&&s1.mp===s0.mp&&s1.phase==='player'&&/다시 골라/.test(s1.msg),'의도 켜짐 + MG2 모듈 없음: 기존 8종 대체 없음, MP 그대로, 스킬 선택으로');
  await p.evaluate(()=>{window.__r2liveIntent=false});await p.click('button.r2-use[data-s="mage_fireball"]');await sleep(300);check((await state(p)).old,'의도 꺼짐 + MG2 모듈 없음: 기존 8종 (운영 현재와 같음)');await ctx.close()}

 /* ================= [이탈] 12시점 ================= */
 {const {p,ctx,errs}=await open(b,'bptest&rpg2test');const REDIR=[];
  // 기본형 사냥을 시작해서 실제 사냥 전투로 (onRecord 포함)
  const startBasic=async()=>{await p.evaluate(()=>{window.__r2slow=true;window.__r2auto=false;window.__r2mg2pool=null;window.__r2mg2full=true;BPX.go(BP2.UI.forest)});await p.waitForSelector('[data-m="basic"]');await p.click('[data-m="basic"]');await p.waitForSelector('#r2fight,#r2bgo');
   // Phase 28.7-1 (바뀐 기대값): 앞 시점에서 떠난 전투가 남아 있으면 새 사냥 대신 이어하기로 간다 → 확인한 뒤, 다음 시점 검사를 위해 테스트 준비로만 전투 키·사냥을 비우고 새로 시작
   if(await p.$('#r2bgo')){REDIR.push(await p.evaluate(()=>({n:window.__r2huntRedirect||0,b:!!localStorage.getItem('brainpark-rpg2-battle-v1')})));
    await p.evaluate(()=>{localStorage.removeItem('brainpark-rpg2-battle-v1');const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.hunt=null;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));BPX.go(BP2.UI.forest)});
    await p.waitForSelector('[data-m="basic"]');await p.click('[data-m="basic"]');await p.waitForSelector('#r2fight')}
   await p.click('#r2fight');await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});await fill(p)};
  const leave=async how=>{if(how==='reload'){await p.reload();await p.waitForSelector('.lhub',{timeout:15000})}else{await p.evaluate(()=>{window.__left=Date.now();BPX.go(BP2.UI.kingdom)});await p.waitForSelector('.r2-king')}};
  const after=async(how)=>{if(how!=='reload'){await sleep(2600);return p.evaluate(()=>({king:!!document.querySelector('.r2-king'),m2:!!document.querySelector('.m2,.r2-mg,.r2-def'),ov:document.documentElement.style.overflow,inert:document.querySelectorAll('[inert]').length,end:window.__r2end}))}return {king:true,m2:false,ov:'',inert:0}};
  const use=async(sid,pool)=>{if(pool)await p.evaluate(pl=>{window.__r2mg2full=false;window.__r2mg2pool=pl;const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));if(d.hist.__mg2)d.hist.__mg2.last=null;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))},pool);
   await p.click(`button.r2-use[data-s="${sid}"]`);await p.waitForSelector('.m2 .m2-start')};
  const stage=k=>p.waitForFunction(k=>window.__r2battle&&__r2battle.stage===k,k,{timeout:20000});
  const R={};
  // A0 진단: 시점마다 공통 저장 요청(이름@전투 단계)을 기록해 실패 메시지에 붙인다 (판정 변경 없음)
  const txWatch=()=>p.evaluate(()=>{window.__txl=[];if(window.BP2&&BP2.SAVE&&!BP2.SAVE.__w){BP2.SAVE.__w=1;const t=BP2.SAVE.tx,r=BP2.SAVE.run;const st=()=>(window.__r2battle&&__r2battle.stage)||'-';
   BP2.SAVE.tx=(n,c)=>{__txl.push(n+'@'+st());return t(n,c)};BP2.SAVE.run=(n,f)=>{__txl.push(n+'@'+st());return r(n,f)}}}).catch(()=>{});
  const run=async(name,how,fn)=>{await startBasic();await txWatch();const d0=await save(p);let ctxv={};try{ctxv=await fn(d0)||{}}catch(e){R[name]={err:e.message};return}await leave(how);const a=await after(how);const d1=await save(p);const tx=await p.evaluate(()=>window.__txl||null).catch(()=>null);R[name]={a,d0,d1,ctxv,tx}};
  // 1 안내 중
  await run('1-intro','go',async()=>{await use('mage_fireball')});
  // 2 기억 단계 중 / 3 풀이 단계 중 (기억 게임 고정)
  await run('2-memorize','go',async()=>{await use('mage_fireball',['mg2:instantmemory']);await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='memorize')});
  await run('3-play','go',async()=>{await use('mage_fireball',['mg2:stroop']);await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play')});
  await run('3r-play-reload','reload',async()=>{await use('mage_fireball',['mg2:oddone']);await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play')});
  // 4 결과 연출 중
  await run('4-result','go',async()=>{await use('mage_fireball');await force(p,'success');await p.waitForFunction(()=>__m2.S.result)});
  // 5 공격 연출 중
  // Phase 28.7-3A0 (D2): 처치 없음으로 고정 (몬스터 HP·최대 HP 999). 무작위 처치 때의 승리 회복(최대 MP 10%)이 소모량과 같아 50→45→50 이 되는 정상 동작을
  // 실패로 보던 기대값 오류를 없앤다. 승리 회복·레벨업 회복은 tests/rpg2-a0-mp-leave-ui.test.js 의 B·C 가 따로 검사한다
  await run('5-attack','go',async()=>{const k=await p.evaluate(()=>{const X=__r2battle;X.B.mons.forEach(m=>{m.hp=999;m.maxHp=999});X.refresh();const c=BP2.RULES.cfg();return BP2.MANA.spend(BP2.DATA.SKILLS.find(s=>s.id==='mage_fireball'),'success',c,undefined,X.B.player.lv)});
   const mp0=await p.evaluate(()=>__r2battle.B.player.mp);await use('mage_fireball');await force(p,'success');await stage('attack');return {mp:await p.evaluate(()=>__r2battle.B.player.mp),mp0,cost:k,alive:await p.evaluate(()=>__r2battle.B.mons.every(m=>m.hp>0))}});
  // 6 처치 연출 중 / 7 보상 지급 연출 중 (몬스터 HP 1로 두어 처치)
  const kill=async st=>{await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>m.hp=1)});await use('mage_meteor');await force(p,'success');await stage(st);return {mp:await p.evaluate(()=>__r2battle.B.player.mp),hp:await p.evaluate(()=>__r2battle.B.player.hp)}};
  await run('6-die','go',()=>kill('die'));await run('7-reward','go',()=>kill('reward'));await run('6r-die-reload','reload',()=>kill('die'));
  // 8 방어 게이지 / 9 몬스터 공격 연출
  await run('8-defense','go',async()=>{await use('mage_fireball');await force(p,'fail');await stage('defense');return {mp:await p.evaluate(()=>__r2battle.B.player.mp)}});
  await run('9-monster','go',async()=>{await use('mage_fireball');await force(p,'fail');await stage('defense');await p.waitForSelector('.r2-def');await p.evaluate(()=>{const S=__r2def;S.press(S.t0+S.windowMs*0.5);S.onTest()});await stage('monster');return {hp:await p.evaluate(()=>__r2battle.B.player.hp),mp:await p.evaluate(()=>__r2battle.B.player.mp)}});
  // 10 승리 연출 / 11 패배 연출 / 12 지도 복귀 직전
  await run('10-win','go',()=>kill('win'));await run('10r-win-reload','reload',()=>kill('win'));
  await run('11-lose','go',async()=>{await p.evaluate(()=>{__r2battle.B.player.hp=1;__r2battle.refresh()});await use('mage_fireball');await force(p,'fail');await stage('defense');await p.waitForSelector('.r2-def');
   await p.evaluate(()=>{const S=__r2def;S.press(S.t0+1);S.onTest()});await stage('lose')});
  await run('12-finish','go',()=>kill('finish'));
  for(const [k,v] of Object.entries(R))if(v.err)check(false,`이탈 ${k}: 시점 맞추기 실패 ${v.err}`);
  const ok=k=>R[k]&&!R[k].err;
  check(REDIR.length>0&&REDIR.every(r=>r.n>=1&&r.b),'[28.7-1] 떠난 전투가 남은 채 새 사냥 → 매번 이어하기로 (새 사냥 없음, 전투 키 그대로) '+REDIR.length+'번 '+J(REDIR));
  // 공통: 떠난 화면 콜백 없음·자원 정리
  check(Object.keys(R).filter(ok).every(k=>R[k].a.king&&!R[k].a.m2&&R[k].a.ov===''&&R[k].a.inert===0&&R[k].a.end===undefined),'12시점 모두: 이탈 뒤 왕국 화면 유지, 미니게임·게이지 창 없음, 스크롤·inert 해제, 떠난 전투의 화면 이동 없음 '+J(Object.fromEntries(Object.entries(R).filter(([k])=>ok(k)).map(([k,v])=>[k,v.a]))));
  // 결과가 정해지기 전(1~4): MP·HP·보상·사냥 진행 변화 없음
  for(const k of ['1-intro','2-memorize','3-play','3r-play-reload','4-result'])if(ok(k)){const {d0,d1}=R[k];check(d1.mp===d0.mp&&d1.hp===d0.hp&&d1.gold===d0.gold&&J(d1.paid)===J(d0.paid)&&d1.hunt&&d1.hunt.at===d0.hunt.at,`이탈 ${k}: 결과 전 → MP·HP·골드·보상·사냥 진행 그대로 (턴 취소)`)}
  // 공격 결정 뒤(5): MP 1번 차감 저장, 사냥 진행 그대로
  if(ok('5-attack')){const {d0,d1,ctxv}=R['5-attack'];check(ctxv.alive&&ctxv.cost>0&&d1.mp===ctxv.mp&&d1.mp===ctxv.mp0-ctxv.cost&&d1.hunt.at===d0.hunt.at,`이탈 5-attack(처치 없음): MP 정확히 소모량 ${ctxv.cost} 만큼 1번 차감 저장 (공격 시작 ${ctxv.mp0}→${d1.mp}), 사냥 진행 그대로 `+J({ctx:ctxv.mp,d0:d0.mp,h0:d0.hunt&&d0.hunt.id,h1:d1.hunt&&d1.hunt.id,tx:R['5-attack'].tx})+``)}
  // 처치·보상·승리(6·7·10·12, 새로고침 포함): 보상 1번, 승리 기록(사냥 진행 +1, 회복 1번) 이미 저장
  for(const k of ['6-die','7-reward','6r-die-reload','10-win','10r-win-reload','12-finish'])if(ok(k)){const {d0,d1}=R[k];const key=d0.hunt.id+':'+d0.hunt.at;const paid=Object.keys(d1.paid).filter(x=>x.startsWith(key+':')).length;const ids=d0.hunt.encounters[d0.hunt.at].ids.length;
   check(paid===ids&&d1.gold>d0.gold&&d1.hunt.at===d0.hunt.at+1&&Object.keys(d1.rec).filter(x=>x==='win:'+key).length===1,`이탈 ${k}: 처치 보상 ${paid}/${ids}번, 사냥 진행 +1, 승리 회복 1번 저장`)}
  // 방어 게이지 중(8): 몬스터 턴 없음, HP 그대로, MP 는 공격분만
  if(ok('8-defense')){const {d0,d1,ctxv}=R['8-defense'];check(d1.hp===d0.hp&&d1.mp===ctxv.mp&&d1.hunt.at===d0.hunt.at,'이탈 8-defense: HP 그대로(몬스터 턴 전), MP 공격분만')}
  if(ok('9-monster')){const {d0,d1,ctxv}=R['9-monster'];check(d1.hp===ctxv.hp&&d1.hp<d0.hp,`이탈 9-monster: 정해진 피해가 저장됨 (HP ${d0.hp}→${d1.hp})`)}
  if(ok('11-lose')){const {d1}=R['11-lose'];const mx=await p.evaluate(()=>BP2.STORE.maxHp(BP2.STORE.load(localStorage)));check(d1.hunt===null&&d1.hp===mx,'이탈 11-lose: 패배 기록(사냥 끝·왕국 복귀 회복) 1번 저장, HP 0 으로 남지 않음')}
  // 다시 이어서: 승리가 기록된 뒤 이어하기 → 다음 전투 (같은 전투 반복·보상 반복 없음)
  {await startBasic();const d0=await save(p);await kill('win');await leave('go');await p.evaluate(()=>BPX.go(BP2.UI.basicHunt));await p.waitForSelector('.r2-steps');
   const at=(await save(p)).hunt.at;check(at===d0.hunt.at+1&&await p.evaluate(()=>document.querySelectorAll('.r2-steps li.done').length)===at,'이탈 뒤 이어하기: 다음 전투부터 (처치한 전투 반복 없음)')}
  check(!errs.length,'이탈 검사 오류 없음 '+errs.slice(0,3).join(' | '));await ctx.close()}

 /* ================= [앱 전환] 기억 단계 ================= */
 {const {p,ctx}=await open(b,'bptest&rpg2test');await p.evaluate(()=>{window.__r2auto=false;window.__r2mg2pool=['mg2:cardmatch']});await battle(p,['goblinKing'],'vis');await fill(p);
  await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='memorize');
  const e0=await p.evaluate(()=>__m2.S.memEnd);
  for(let i=0;i<6;i++){await p.evaluate(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event(h?'blur':'focus'))},i%2===0);await sleep(60)}
  // Phase 27.6 (사용자 확정 B안: 일시정지 후 재개): 끝 시각은 멈춘 시간만큼만 뒤로 → 기억에 쓸 수 있는 시간(멈추지 않은 시간)은 늘지 않는다
  const e1=await p.evaluate(()=>({end:__m2.S.memEnd,paused:__m2.S.pausedMs,ms:__m2.S.memMs}));check(e1.end-e0===e1.paused&&!(await p.evaluate(()=>__m2.S.paused)),'카드 공개(기억) 단계: 앱 전환 6번 반복 → 끝 시각은 멈춘 시간만큼만 이동 (기억 시간 증가 없음) '+JSON.stringify([e1.end-e0,e1.paused]));
  const t0=Date.now();await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:20000});check(true,'남은 기억 시간이 지나면 풀이로');await ctx.close()}

 /* ================= [실제 입력] 15종 무작위 전투를 실제 입력으로 ================= */
 {const {p,ctx,errs}=await open(b,'bptest&rpg2test');await p.evaluate(()=>{window.__r2mg2full=true;window.__r2auto=false;window.__r2slow=false});
  const io={pz:PLAY.PZ.pointer(p,null),mm:PLAY.MM.input(p,null),ph:PLAY.PH.input(p,null),lg:PLAY.LG.input(p,null)};
  const SOLVE={'mg2:pattern':()=>PLAY.PZ.playPattern(p,io.pz),'mg2:balance':()=>PLAY.PZ.playBalance(p,io.pz),'mg2:longcat':()=>PLAY.PZ.playLongcat(p,io.pz,'key'),'mg2:connect':()=>PLAY.PZ.playConnect(p,io.pz),'mg2:ubongo':()=>PLAY.PZ.playUbongo(p,io.pz),
   'mg2:cardmatch':()=>PLAY.MM.solveCards(p,io.mm),'mg2:instantmemory':()=>PLAY.MM.solveInstant(p,io.mm),'mg2:colorsequence':()=>PLAY.MM.solveColor(p,io.mm),
   'mg2:angle':()=>PLAY.PH.solveAngle(p,io.ph,'btn'),'mg2:stacktower':()=>PLAY.solveStack(p),'mg2:pong':()=>PLAY.solvePong(p),
   'mg2:stroop':()=>PLAY.LG.solveStroop(p,io.lg,false),'mg2:anagram':()=>PLAY.LG.solveAnagram(p,io.lg,false),'mg2:wordsearch':()=>PLAY.LG.solveWords(p,io.lg),'mg2:oddone':()=>PLAY.LG.solveOdd(p,io.lg)};
  const got={},lost=[];let uses=0,battles=0;const MAXU=+process.env.FQA_USES||60,RANDU=+process.env.FQA_RAND||30;let randKinds=0;
  await battle(p,['goblinKing','golem'],'real'+Date.now());battles++;
  while(uses<MAXU&&Object.keys(got).length<15){await fill(p);await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>{if(m.hp>0)m.hp=m.maxHp})});
   if(uses>=RANDU){if(uses===RANDU)randKinds=Object.keys(got).length;const miss=Object.keys(SOLVE).filter(k=>!got[k]);await p.evaluate(m=>{window.__r2mg2pool=m},miss)}
   await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2 .m2-start');await p.click('.m2-start');
   await p.waitForFunction(()=>window.__m2&&['memorize','play'].includes(__m2.S.phase)&&__m2.view!==undefined,null,{timeout:15000});const id=await p.evaluate(()=>__m2.S.id);
   if(!(await p.evaluate(()=>__m2.S.phase==='play'))&&!/cardmatch|instantmemory|colorsequence/.test(id))await p.waitForFunction(()=>__m2.S.phase==='play');
   try{await SOLVE[id]()}catch(e){lost.push(id+':'+e.message.slice(0,60))}
   await p.waitForFunction(()=>__m2.S.result,null,{timeout:240000}).catch(()=>{});const res=await p.evaluate(()=>__m2.S.result);
   if(await p.evaluate(()=>__m2.S.phase!=='done')){await p.evaluate(()=>__m2.S.giveUp());lost.push(id+':미완료')}
   await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
   await p.waitForFunction(()=>{const B=__r2battle.B;return ['win','lose'].includes(B.phase)||(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000});
   await p.evaluate(()=>{const S=window.__r2def;if(__r2battle.B.phase==='monster'&&S&&!S.result){S.press(S.t0+S.windowMs*0.5);S.onTest()}});
   await p.waitForFunction(()=>{const B=__r2battle.B;return ['win','lose'].includes(B.phase)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000});
   const a=await p.evaluate(()=>{const L=__r2battle.B.log.filter(l=>l.t==='atk');return L[L.length-1]});uses++;
   (got[id]=got[id]||[]).push(res);if(res!=='success'||a.mg!=='success')lost.push(id+':'+res);
   if(await p.evaluate(()=>['win','lose'].includes(__r2battle.B.phase))){await p.waitForFunction(()=>window.__r2end!==undefined,null,{timeout:20000});await battle(p,['goblinKing','golem'],'real'+Date.now());battles++}}
  const kinds=Object.keys(got).length;
  if(!randKinds)randKinds=kinds;check(kinds===15,`실제 입력: ${uses}회(무작위 ${Math.min(uses,RANDU)}회에서 ${randKinds}종, 이후 빠진 종류 지정)에서 15종 모두 실제 입력으로 풀이 (${kinds}종) ${J(Object.keys(got).map(x=>x.slice(4)))}`);
  check(!lost.length,`실제 입력 풀이 모두 성공 → 전투 성공 공격 (실패 ${lost.length}: ${lost.slice(0,5).join(', ')})`);
  check(!errs.length,'실제 입력 전투 오류 없음 '+errs.slice(0,3).join(' | '));
  if(process.env.FQA_STAT)console.log(JSON.stringify({uses,battles,got}));await ctx.close()}
}catch(e){check(false,'예외: '+e.stack)}finally{await b.close();srv.kill();done('rpg2-final-qa-ui')}})();
