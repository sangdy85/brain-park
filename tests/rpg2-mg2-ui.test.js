// Phase 27.5-1 신규 미니게임 공통 화면 검사 (PC·휴대폰 320/360/390/430). 15종 게임은 이번 단계에서 구현하지 않았다.
// 화면·생명주기·전투 연결은 테스트 전용 가짜 게임(test:quiz·test:tap·test:mem)으로만 검사한다 (#bptest + __r2mg2pool).
// 화면 캡처: SHOTS 환경 변수 폴더
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const {serve,newApp,check,done}=require('./_util');
const PORT=8798,SHOTS=process.env.SHOTS||'';
const shot=async(p,n)=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,n+'.png')})}};
const grantAll=p=>p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.owned=BP2.DATA.SKILLS.filter(s=>s.cls===d.cls).map(s=>s.id);localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));BPX.go(BP2.UI.skillPick)});
// A0: 저장은 공통 저장 잠금(비동기)으로 하므로, 진행 중인 저장이 끝난 뒤 읽는다 (판정 기준은 그대로)
const G=p=>p.evaluate(()=>(window.BP2&&BP2.SAVE&&BP2.SAVE.idle?BP2.SAVE.idle():Promise.resolve()).then(()=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))));
async function setupMage(p){await p.evaluate(()=>{window.__r2auto=false});await p.click('#lrpg2');await p.waitForSelector('.r2-ccard');await p.click('.r2-ccard[data-c="mage"]');await p.waitForSelector('.r2-sk');
 await grantAll(p);await p.waitForSelector('.r2-sk:not(.locked)[data-s="mage_meteor"]');for(const s of ['mage_fireball','mage_bigfire','mage_meteor'])await p.click(`.r2-sk[data-s="${s}"]`);
 await p.click('#r2ok');await p.waitForSelector('.r2-king')}
/* 테스트 전용 가짜 게임 (15종이 아니다. 공통 화면·생명주기 연결만 검사) */
const FIXTURES=p=>p.evaluate(()=>{const M=BP2.MG2;M.clearFixtures();window.__fx={keys:0,moves:0,taps:0};const base={gen:()=>({q:{},a:null,sig:null}),rules:()=>Object.assign({},window.__fxRules||{})};
 // 1) 정답 고르고 제출 버튼으로 내는 게임 (보조 10초·주 20초·강화 30초·필살기 45초)
 const quiz={...base,how:'정답 버튼을 고른 뒤 제출해요. (테스트 게임)',help:'테스트용 도움말입니다.',
  view(c){let pick=null;c.area.innerHTML='<div class="fx"><button class="go alt" data-fx="ok">정답</button><button class="go alt" data-fx="no">오답</button></div>';
   c.scope.on(c.area,'click',e=>{const b=e.target.closest('[data-fx]');if(!b)return;pick=b.dataset.fx;c.setSubmit(true)});
   c.onSubmit(()=>{const r=c.S.submit(pick==='ok');c.hud();if(c.S.phase==='play')c.setSubmit(true)})}};
 M.registerFixture('test:quiz',{n:'테스트 퀴즈',time:[10,20,30,45]},quiz);M.registerFixture('test:quiz2',{n:'테스트 퀴즈 2',time:[10,20,30,45]},quiz);
 // 2) 자동 판정·무제한·생명 3·목표 3·드래그 영역·키보드 (숫자 1 = 정답, 0 = 오답)
 M.registerFixture('test:tap',{n:'테스트 누르기',time:[null,null,null,null]},{...base,how:'초록 버튼을 3번 누르면 성공, 빨간 버튼 3번이면 실패. (테스트 게임)',
  view(c){c.area.dataset.drag='1';c.area.innerHTML='<div class="fx"><button class="go" data-fx="ok" style="background:#9be7a8">초록 +1</button><button class="go" data-fx="no" style="background:#ffb3b3">빨강</button><div class="fx-pad" style="width:220px;height:140px;border:3px solid #2b2140;border-radius:14px;background:#e9f6ff;display:grid;place-items:center">드래그 영역</div></div>';
   c.scope.on(c.area,'click',e=>{const b=e.target.closest('[data-fx]');if(!b)return;__fx.taps++;b.dataset.fx==='ok'?c.S.answerCorrect():c.S.answerWrong();c.hud()});
   c.scope.on(c.area,'pointermove',()=>{__fx.moves++});
   c.scope.on(document,'keydown',e=>{__fx.keys++;if(e.key==='1'){c.S.answerCorrect();c.hud()}if(e.key==='0'){c.S.answerWrong();c.hud()}})}});
 // 3) 기억 단계 + 라운드 2
 M.registerFixture('test:mem',{n:'테스트 기억',time:[15,15,15,15]},{...base,how:'숫자를 외운 뒤 다음을 누르세요. (테스트 게임)',
  view(c){const draw=()=>{c.area.innerHTML=c.S.phase==='memorize'?'<b class="fx-mem jua" style="font-size:48px">7 3 9</b>':'<button class="go" data-fx="next">라운드 완료</button>'};draw();c.onPhase=draw;
   c.scope.on(c.area,'click',e=>{if(e.target.closest('[data-fx="next"]')){c.S.roundClear();c.hud()}})}});
 return true});
// 실행 규칙은 게임 모듈의 rules() 로 (Phase 27.5-2: 화면 코드는 테스트 전역 변수를 읽지 않는다). 가짜 게임 모듈만 테스트 값 __fxRules 를 돌려준다
const RULES=(p,r)=>p.evaluate(r=>{window.__fxRules=r},r);
const POOL=(p,a)=>p.evaluate(a=>{window.__r2mg2pool=a},a);
async function toBattle(p){await p.evaluate(()=>BP2.UI.battle(['goblinKing','golem'],'t'+Date.now(),res=>{window.__r2end=res;BPX.go(BP2.UI.kingdom)}));await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000})}
const atks=p=>p.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='atk'));
async function settle(p){await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(document.querySelector('.r2-def')&&window.__r2def&&!window.__r2def.result)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000});
 await p.evaluate(()=>{const S=window.__r2def;if(window.__r2battle.B.phase==='monster'&&S&&!S.result){S.press(S.t0);S.onTest()}});await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000})}
const fullHp=p=>p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;B.player.mp=B.player.maxMp;__r2battle.refresh()});

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();try{
 const {p,errs}=await newApp(b,PORT,{viewport:{width:1280,height:900}});
 await setupMage(p);await FIXTURES(p);

 /* 0. 운영 기본: 신규 출제 꺼짐 → 기존 미니게임 화면 그대로 */
 check(await p.evaluate(()=>BP2.MG2.liveEnabled()===false&&BP2.MG2.ids().length===15),'운영 신규 출제 꺼짐·등록 15종');
 await toBattle(p);await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.r2-mg');check(!(await p.$('.m2')),'운영 경로: 기존 미니게임 창 (신규 창 아님)');
 await p.evaluate(()=>__r2run.finish('fail'));await settle(p);

 /* 0-1. Phase 28.7-2 보완: 복구 세션 생성 → 화면 준비 지연(가상 시계 0·5·100·500·1000ms) → '이어서 하기' 전 남은 시간 손실 0ms (실제 화면 play 경로) */
 {const R=await p.evaluate(async()=>{const M=BP2.MG2,out=[];
   for(const D of [0,5,100,500,1000])for(const [id,ru,adv] of [['test:quiz',{submit:'button',attempts:2},3000],['test:mem',{memorizeMs:6000,rounds:2,memorizeEach:true},2500]]){
    window.__vt=900000;const now=()=>window.__vt,cf=M.config(id,8,'main');const S0=M.createSession(id,cf,{now,rules:ru});S0.start();window.__vt+=adv;S0.tick();
    const ss=JSON.parse(JSON.stringify(S0.snapshot())),want=ss.phase==='memorize'?ss.memLeft:ss.deadLeft;window.__vt+=60000;   // 꺼져 있던 시간
    window.__m2initHook=S=>{window.__m2born=S.paused;window.__vt+=D};
    const host=document.body;let done=null;const pr=BP2.MG2UI.play(host,{id,cfg:cf,rules:ru,now,fast:true,restore:{v:1,id,sig:null,session:ss,view:null,timers:[]}}).then(r=>{done=r});
    window.__m2initHook=null;const S=__m2.S,r={D,id,ph:ss.phase,born:window.__m2born,gate:__m2.gate.on&&S.paused,pauses:S.pauses===ss.pauses+1};
    r.loss=[want-S.left()];window.__vt+=4000;S.tick();r.loss.push(want-S.left());r.stay=S.phase===ss.phase;
    document.querySelector('.m2-resume').click();r.go=!S.paused&&!__m2.gate.on;r.loss.push(want-S.left());window.__vt+=1000;r.dec=S.left()===want-1000;
    S.giveUp();await pr;r.closed=!document.querySelector('.m2')&&done&&done.result==='giveup';out.push(r)}
   return out});
  const bad=k=>R.filter(r=>!r[k]).map(r=>[r.D,r.id]);
  check(R.length===10&&R.every(r=>r.born&&r.gate&&r.pauses),'실제 화면: 복구 세션은 만들어질 때부터 멈춤, 이어서 하기 문, 멈춤 1번만 기록 (중복 일시정지 없음) '+JSON.stringify(bad('born').concat(bad('gate'),bad('pauses'))));
  check(R.every(r=>r.loss.every(x=>x===0)&&r.stay),'실제 화면: 화면 준비 지연 0·5·100·500·1000ms → 이어서 하기 전·직후 남은 시간(풀이·기억) 손실 0ms '+JSON.stringify(R.filter(r=>!r.loss.every(x=>x===0)||!r.stay).map(r=>[r.D,r.id,r.ph,r.loss])));
  check(R.every(r=>r.go&&r.dec&&r.closed),'실제 화면: 이어서 하기(클릭) 뒤 시간 정상 감소 (1초 → 1초), 닫힘 정상 '+JSON.stringify(R.filter(r=>!(r.go&&r.dec&&r.closed)).map(r=>[r.D,r.id,r.go,r.dec,r.closed])))}

 /* 1. PC: 공통 화면 요소 + 안내 중 시간 정지 + 제출형 게임 */
 await POOL(p,['test:quiz']);await RULES(p,{submit:'button',attempts:2});await fullHp(p);
 await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2 .m2-start');
 const els=await p.evaluate(()=>({name:document.querySelector('.m2-name').textContent,how:!!document.querySelector('.m2-how').textContent.trim(),help:!!document.querySelector('[data-a="help"]'),quit:!!document.querySelector('[data-a="quit"]'),
  hp:/HP/.test(document.querySelector('.m2-bstat').textContent),mp:/MP/.test(document.querySelector('.m2-bstat').textContent),mons:document.querySelectorAll('.m2-mon').length,skill:document.querySelector('.m2-skill').textContent,submit:!!document.querySelector('.m2-submit')}));
 check(els.name==='테스트 퀴즈'&&els.how&&els.help&&els.quit,'항상 표시: 게임 이름·방법·도움말·포기');check(els.hp&&els.mp&&els.mons===2&&/보조/.test(els.skill)&&/매직 미사일|미사일/.test(els.skill),'항상 표시: HP·MP·몬스터 2마리·사용 스킬 ('+els.skill+')');
 check(els.submit,'제출형 게임: 제출 버튼 표시');
 check(await p.evaluate(()=>document.querySelectorAll('button.r2-use:not([disabled])').length===0),'미니게임 중 스킬 버튼 모두 잠김');
 await p.waitForTimeout(1200);check(await p.evaluate(()=>__m2.S.phase==='intro'&&__m2.S.deadline===null),'안내 화면 1.2초: 풀이 시간 시작 안 함');
 check(/풀이 시간 10초/.test(await p.textContent('.m2-lim')),'안내: 보조 등급 풀이 시간 10초 표시');
 await shot(p,'pc-intro');
 // 도움말
 await p.click('.m2-head [data-a="help"]');check(await p.isVisible('.m2-help'),'도움말 열림');await shot(p,'pc-help');await p.click('.m2-help [data-a="help"]');check(!(await p.isVisible('.m2-help')),'도움말 닫힘');
 // 키보드: 시작 버튼에 포커스 → Enter
 await p.focus('.m2-start');await p.keyboard.press('Enter');await p.waitForSelector('.m2-time');
 check(await p.evaluate(()=>__m2.S.phase==='play'&&Math.abs(__m2.S.left()-10000)<400),'Enter 로 시작 → 풀이 10초');
 check(await p.evaluate(()=>!!document.querySelector('[data-k="attempts"]')&&!document.querySelector('[data-k="lives"]')&&!document.querySelector('[data-k="round"]')),'HUD: 쓰는 것(기회)만 표시');
 await shot(p,'pc-play');
 // 오답 제출 → 기회 1 남음, 시간 초기화 없음
 const leftA=await p.evaluate(()=>__m2.S.left());await p.click('[data-fx="no"]');await p.click('.m2-submit');
 const st1=await p.evaluate(()=>({a:__m2.S.attempts,ph:__m2.S.phase,left:__m2.S.left()}));check(st1.a===1&&st1.ph==='play'&&st1.left<=leftA,'오답 제출: 기회 1 남고 시간 이어짐');
 // 연속 클릭: 정답 고르고 제출 버튼 5번 빠르게
 await p.click('[data-fx="ok"]');await p.evaluate(()=>{const b=document.querySelector('.m2-submit');for(let i=0;i<5;i++)b.click()});
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:5000});await settle(p);
 let A=await atks(p);check(A.length===2&&A[1].mg==='success','결과 1번만 전투로 (공격 기록 1개 추가, 성공)');
 check(await p.evaluate(()=>__m2.scope.disposed&&document.documentElement.style.overflow===''),'닫힌 뒤 타이머·이벤트 정리, 페이지 스크롤 복구');
 check(await p.evaluate(()=>{const B=__r2battle.B;return ['player','win'].includes(B.phase)&&!!document.querySelector('.r2-battle')}),'미니게임 끝 → 전투 화면 정상 복귀');

 /* 1-2. 후보가 직전 게임 하나뿐이면 신규 게임을 내지 않고 기존 미니게임으로 */
 await fullHp(p);await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.r2-mg');check(!(await p.$('.m2')),'후보가 직전 게임뿐 → 기존 미니게임으로 대체 (연속 출제 안 함)');
 await p.evaluate(()=>__r2run.finish('fail'));await settle(p);
 /* 2. 다른 스킬 중복 발동 방지: 미니게임 중 스킬 버튼 강제 클릭 */
 await POOL(p,['test:quiz2']);await fullHp(p);await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2 .m2-start');
 check(await p.evaluate(()=>__m2.S.cfg.tier==='main'&&__m2.S.cfg.timeSec===20),'주 스킬 → 주 등급 설정 (20초)');
 const n0=(await atks(p)).length;await p.evaluate(()=>document.querySelectorAll('button.r2-use').forEach(b=>{b.disabled=false;b.click()}));await p.waitForTimeout(200);
 check((await p.$$('.m2')).length===1&&await p.evaluate(()=>__r2battle.B.phase==='minigame')&&(await atks(p)).length===n0,'미니게임 중 다른 스킬 눌러도 추가 발동 없음');
 // 포기: 한 번 누르면 확인, 두 번째에 포기
 await p.click('.m2 [data-a="quit"]');check(await p.evaluate(()=>__m2.S.phase==='intro'&&!__m2.S.result),'포기 한 번: 확인만');check(/한 번 더/.test(await p.textContent('.m2 [data-a="quit"]')),'포기 확인 안내');
 await p.click('.m2 [data-a="quit"]');await p.waitForFunction(()=>!document.querySelector('.m2'));await settle(p);A=await atks(p);
 check(A.length===n0+1&&A[n0].mg==='fail'&&['fail','weak'].includes(A[n0].outcome),'포기 → 전투에 실패로 전달 (불발/약한 공격 규칙)');

 /* 3. 무제한·자동 판정·키보드 입력·정리 */
 await POOL(p,['test:tap']);await RULES(p,{lives:3,goal:3});await fullHp(p);
 await p.click('button.r2-use[data-s="mage_bigfire"]');await p.waitForSelector('.m2 .m2-start');await p.click('.m2-start');await p.waitForSelector('[data-fx="ok"]');
 check(await p.evaluate(()=>!document.querySelector('.m2-time')&&!document.querySelector('.m2-submit')&&!!document.querySelector('[data-k="lives"]')&&/0 \/ 3/.test(document.querySelector('[data-k="score"]').textContent)),'무제한: 카운트다운 없음 · 자동 제출: 제출 버튼 없음 · 생명·점수 표시');
 check(await p.evaluate(()=>__m2.S.cfg.tier==='power'&&__m2.S.cfg.timeSec===null),'강화 스킬 → 강화 등급 (무제한)');
 const sy=await p.evaluate(()=>scrollY);await p.keyboard.press('ArrowDown');await p.keyboard.press('1');await p.keyboard.press('1');
 check(await p.evaluate(()=>__m2.S.score===2)&&await p.evaluate(()=>scrollY)===sy,'키보드 입력 (1 = 정답) · 방향키가 뒤 화면을 스크롤하지 않음');
 await shot(p,'pc-unlimited');
 await p.click('[data-fx="no"]');check(await p.evaluate(()=>__m2.S.lives===2),'오답: 생명 3 → 2');
 await p.keyboard.press('1');await p.waitForFunction(()=>!document.querySelector('.m2'));const keysAt=await p.evaluate(()=>__fx.keys);await p.keyboard.press('1');
 check(await p.evaluate(k=>__fx.keys===k,keysAt),'닫힌 뒤 게임 키 입력 이벤트 제거됨');await settle(p);A=await atks(p);check(A[A.length-1].mg==='success','목표 3 → 성공 전달');

 /* 4. 기억 단계 + 라운드 */
 await POOL(p,['test:mem']);await RULES(p,{memorizeMs:1500,rounds:2});await fullHp(p);
 await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2 .m2-start');await p.click('.m2-start');await p.waitForSelector('.fx-mem');
 check(await p.evaluate(()=>__m2.S.phase==='memorize'&&!!document.querySelector('[data-k="mem"]')&&!document.querySelector('[data-k="time"]')),'기억 단계: 외우기 막대만 (풀이 시간 따로)');await shot(p,'pc-memorize');
 await p.waitForSelector('[data-fx="next"]',{timeout:5000});check(await p.evaluate(()=>__m2.S.phase==='play'&&__m2.S.left()>14000&&/1 \/ 2/.test(document.querySelector('[data-k="round"]').textContent)),'기억 끝 → 풀이 15초 시작 · 라운드 1/2');
 await p.click('[data-fx="next"]');check(await p.evaluate(()=>__m2.S.round===2),'라운드 2');await p.click('[data-fx="next"]');await p.waitForFunction(()=>!document.querySelector('.m2'));await settle(p);
 /* 5. 시간 초과 → 전투에 timeout */
 await POOL(p,['test:quiz']);await RULES(p,{submit:'button',attempts:1});await fullHp(p);
 await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2 .m2-start');await p.click('.m2-start');
 await p.evaluate(()=>{__m2.S.deadline=Date.now()+150});await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:5000});await settle(p);A=await atks(p);check(A[A.length-1].mg==='timeout','시간 초과 → 전투에 timeout 전달');
 /* 6. 직전 게임 제외 (테스트 게임 2개 번갈아) */
 await POOL(p,['test:quiz','test:tap']);await RULES(p,{});const seq=[];
 for(let i=0;i<4;i++){if(await p.evaluate(()=>__r2battle.B.phase!=='player'))break;await fullHp(p);await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2 .m2-start');seq.push(await p.evaluate(()=>__m2.S.id));await p.evaluate(()=>__m2.S.giveUp());await p.waitForFunction(()=>!document.querySelector('.m2'));await settle(p)}
 check(seq.length>=2&&seq.every((x,i)=>!i||x!==seq[i-1]),'전투에서 직전 게임 연속 출제 안 함 '+seq.join(','));
 check(await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));return d.hist&&d.hist.__mg2&&typeof d.hist.__mg2.last==='string'}),'직전 게임 기록이 저장(hist.__mg2)에 남음');
 check(!errs.length,'PC 오류 없음 '+errs.slice(0,3).join(' | '));

 /* 7. 휴대폰 320·360·390·430: 가로 넘침·전투 상태·터치·드래그·스크롤 */
 for(const w of [320,360,390,430]){const ctx=await b.newContext({viewport:{width:w,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const m=await newApp(b,PORT,{ctx});const q=m.p;await setupMage(q);await FIXTURES(q);await POOL(q,['test:tap']);await RULES(q,{lives:3,goal:3});await toBattle(q);
  await q.tap('button.r2-use[data-s="mage_missile"]');await q.waitForSelector('.m2 .m2-start');
  const L=await q.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();const box=r('.m2-box'),st=r('.m2-bstat'),area=r('.m2-area');
   return {doc:document.documentElement.scrollWidth<=innerWidth,box:box.left>=-1&&box.right<=innerWidth+1&&box.bottom<=innerHeight+1,top:st.top<area.top&&st.height<=90,
    areaH:area.height/innerHeight,btn:[...document.querySelectorAll('.m2 .m2-hbtn')].every(b=>{const x=b.getBoundingClientRect();return x.height>=44&&x.right<=innerWidth+1}),
    over:[...document.querySelectorAll('.m2 *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).length,lock:getComputedStyle(document.documentElement).overflow}});
  check(L.doc&&L.box&&L.over===0,`${w}px: 가로 잘림·넘침 없음`);check(L.top,`${w}px: 맨 위 간결한 전투 상태`);check(L.areaH>=.45,`${w}px: 게임 영역 ${Math.round(L.areaH*100)}% 확보`);check(L.btn,`${w}px: 도움말·포기 버튼 44px 이상`);check(L.lock==='hidden',`${w}px: 뒤 페이지 스크롤 잠금`);
  await shot(q,`mobile-${w}-intro`);
  await q.tap('.m2-start');await q.waitForSelector('[data-fx="ok"]');
  // 터치 드래그: 게임 영역 안에서 움직여도 페이지·영역이 스크롤되지 않고 게임이 입력을 받는다
  const pad=await q.evaluate(()=>{const r=document.querySelector('.fx-pad').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}});
  const cdp=await ctx.newCDPSession(q);const sy0=await q.evaluate(()=>[scrollY,document.querySelector('.m2-area').scrollTop]);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pad.x,y:pad.y}]});for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:pad.x,y:pad.y-i*20}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const sy1=await q.evaluate(()=>[scrollY,document.querySelector('.m2-area').scrollTop]);const mv=await q.evaluate(()=>__fx.moves);
  check(mv>0&&JSON.stringify(sy0)===JSON.stringify(sy1),`${w}px: 터치 드래그는 게임 입력 (${mv}번), 스크롤 충돌 없음`);
  // 중복 터치: 같은 버튼 빠르게 여러 번 → 목표 3에서 한 번만 끝남
  await q.tap('[data-fx="ok"]');await shot(q,`mobile-${w}-play`);
  for(let i=0;i<4;i++)await q.tap('[data-fx="ok"]').catch(()=>{});
  await q.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:5000});await settle(q);
  const AA=await atks(q);check(AA.length===1&&AA[0].mg==='success',`${w}px: 연속 터치에도 결과 1번 (공격 1번)`);
  check(await q.evaluate(()=>getComputedStyle(document.documentElement).overflow!=='hidden'&&document.documentElement.scrollWidth<=innerWidth),`${w}px: 닫힌 뒤 페이지 정상`);
  check(!m.errs.length,`${w}px 오류 없음 `+m.errs.slice(0,3).join(' | '));await ctx.close()}
}catch(e){check(false,'예외: '+e.message)}finally{await b.close();srv.kill();done('rpg2-mg2-ui')}})();
