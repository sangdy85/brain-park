// Phase 27.6 운영 정책 (브라우저 에뮬레이션, Chromium — 실제 휴대폰 기기 아님)
// 사용자 확정(2026-12-10): 앱 전환 B(일시정지 후 재개) · 도움말 B(기억 단계 제한) · 월드맵 A(유지) · 전투 이탈 B(상황별) · 기록 초기화 A(최신 RPG 보호)
// [일시정지] 15종 전체: 기억·풀이 단계에서 숨김 → 문제 가림·시간·입력·판정 정지, 복귀 → 같은 문제·같은 남은 시간. 1초·10초·60초, 반복·중복, 종료 뒤
// [게임별] 색깔 점등·소등 중 멈춤(추가·생략 없음), 카드 뒤집기 대기, 각도 발사 중, 핑퐁·스택 위치 유지(순간 이동 없음), 남은 1초 미만
// [도움말] 안내 열람(시간 안 흐름) · 기억 단계 비활성 · 풀이 중 열람(시간 계속) · 도움말+앱 전환 · 재도전 기억 단계에서 닫힘
// [전투 계약] 직접 포기 = 실패(MP 소모), 앱 전환 = 멈춤 후 정상 결과, 안내 중 이탈 = 취소(MP 그대로)
// [월드맵] 신규 메인 → 몬스터 사냥 → 월드맵 → 모험가의 숲 → 기본형·탐험형, 오가기만으로 저장 불변
// [기록 초기화] 안내 문구, 학습 기록 삭제, 두뇌 RPG 저장 그대로 (이름·나이 다시 설정 뒤에도)
const {chromium}=require('playwright');
const {serve,check,done}=require('./_util');
const PORT=+process.env.PORT||8809,J=x=>JSON.stringify(x),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const KEY='brainpark-rpg2-v1',OLD='brainpark-v2';const url=h=>`http://127.0.0.1:${PORT}/index.html#${h}`;
async function open(b,hash,o={}){const ctx=await b.newContext({viewport:o.viewport||{width:1000,height:1000},serviceWorkers:'block'});
 // 시계 건너뛰기(숨긴 동안 60초 같은 긴 시간을 흉내): Date.now 에만 더한다 (화면 프레임·실제 타이머는 그대로)
 await ctx.addInitScript(()=>{const n=Date.now.bind(Date);window.__skew=0;Date.now=()=>n()+window.__skew});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.goto(url(hash));await p.evaluate(()=>localStorage.clear());await p.reload();await p.fill('#nm','정책');await p.click('.age[data-a="8"]');await p.click('#start');await p.waitForSelector('.lhub,.r2-main,.r2-ccard',{timeout:15000});
 if(!o.noRpg)await p.evaluate(()=>{const ST=BP2.STORE,D=BP2.DATA,ls=localStorage;const d=ST.load(ls);ST.chooseClass(d,'mage',BP2.RULES.cfg());d.owned=D.SKILLS.filter(s=>s.cls==='mage').map(s=>s.id);ST.setSkills(d,D.CAT_ORDER.map(c=>D.SKILLS.find(s=>s.cls==='mage'&&s.cat===c).id),BP2.RULES.cfg());ST.save(ls,d)});
 return {p,ctx,errs}}
const hide=(p,h)=>p.evaluate(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))},h);
const skew=(p,ms)=>p.evaluate(ms=>{window.__skew+=ms},ms);
async function mount(p,id,tier,o={}){await p.evaluate(([id,tier,o])=>{document.querySelectorAll('.m2').forEach(x=>x.remove());window.__res=undefined;const P=BP2.MG2.prepare(id,8,tier,{hist:{}});
  BP2.MG2UI.play(document.body,{id,cfg:P.cfg,problem:P.problem,rules:P.rules,fast:true}).then(r=>{window.__res=r})},[id,tier,o]);await p.waitForSelector('.m2 .m2-start')}
const snap=p=>p.evaluate(()=>{const S=__m2.S,v=__m2.view||{},a=document.querySelector('.m2-area');let sim=null;try{sim=v.simT!=null?v.simT:v.now!=null?v.now:v.state?v.state().t:null}catch(e){}
 return {phase:S.phase,left:S.left(),paused:S.paused,pauses:S.pauses,lives:S.lives,attempts:S.attempts,score:S.score,round:S.round,stage:S.stage,correct:S.correct,wrong:S.wrong,result:S.result,memEnd:S.memEnd,deadline:S.deadline,
  sig:__m2.problem&&__m2.problem.sig,html:a.innerHTML,sim,veil:!document.querySelector('.m2-pause').hidden,vis:getComputedStyle(a).visibility}});
const same=(a,b)=>['phase','lives','attempts','score','round','stage','correct','wrong','sig'].every(k=>J(a[k])===J(b[k]));
const near=(a,b,tol)=>a==null&&b==null||Math.abs(a-b)<=tol;
const GAMES=[['mg2:pattern','sub'],['mg2:balance','sub'],['mg2:longcat','sub'],['mg2:connect','sub'],['mg2:ubongo','sub'],['mg2:cardmatch','main'],['mg2:instantmemory','main'],['mg2:colorsequence','main'],
 ['mg2:angle','main'],['mg2:stacktower','main'],['mg2:pong','main'],['mg2:stroop','sub'],['mg2:anagram','sub'],['mg2:wordsearch','sub'],['mg2:oddone','sub']];
/* 한 단계(기억 또는 풀이)에서 숨김 → 시계 건너뛰기 → 복귀 */
async function pauseCycle(p,jump,label){const s0=await snap(p);await hide(p,true);const s1=await snap(p);await skew(p,jump);
 // 멈춘 동안 실제 입력 시도: 판 가운데 누르기·숫자 키
 const box=await p.evaluate(()=>{const r=document.querySelector('.m2-box').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});await p.mouse.click(box[0],box[1]);await p.keyboard.press('1');await p.keyboard.press('ArrowLeft');
 await sleep(450);const s2=await snap(p);await hide(p,false);const s3=await snap(p);await sleep(150);const s4=await snap(p);
 return {s0,s1,s2,s3,s4,ok:{paused:s1.paused&&s2.paused&&!s3.paused,veil:s2.veil&&s2.vis==='hidden'&&!s3.veil&&s3.vis==='visible',frozen:s2.left===s1.left&&s2.html===s1.html&&same(s1,s2)&&s2.sim===s1.sim,
  kept:near(s3.left,s1.left,40)&&same(s1,s3),noJump:s4.sim==null||s1.sim==null||(s4.sim-s1.sim)<0.6,noLoss:s0.left==null||s1.left<=s0.left&&s0.left-s1.left<200}}}

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();
try{
 /* ================= [일시정지] 15종 전체 ================= */
 {const {p,ctx,errs}=await open(b,'bptest&rpg2test');const rows={};const jumps=[1000,10000,60000];let gi=0;
  for(const [id,tier] of GAMES){const k=id.slice(4),jump=jumps[gi++%3];await mount(p,id,tier);await p.click('.m2-start');await p.waitForFunction(()=>['memorize','play'].includes(__m2.S.phase));const r={jump};
   if(await p.evaluate(()=>__m2.S.phase==='memorize')){await sleep(250);r.mem=await pauseCycle(p,jump,'mem');r.memEndShift=r.mem.s3.memEnd-r.mem.s1.memEnd;await p.evaluate(()=>__m2.S.toPlay())}
   await p.waitForFunction(()=>__m2.S.phase==='play');await sleep(250);r.play=await pauseCycle(p,jump,'play');
   // 중복 pause·resume, 반복 전환
   const n0=await p.evaluate(()=>__m2.S.pauses);await hide(p,true);await hide(p,true);await hide(p,false);await hide(p,false);for(let i=0;i<5;i++){await hide(p,true);await skew(p,3000);await hide(p,false)}
   const s5=await snap(p);r.dup=s5.pauses-n0;r.rep=near(s5.left,r.play.s4.left,400)&&!s5.paused&&s5.phase==='play';
   // 끝난 뒤: 숨김·복귀가 아무것도 하지 않음, 결과 한 번
   await p.evaluate(()=>__m2.S.giveUp());await p.waitForFunction(()=>window.__res!==undefined);const n1=await p.evaluate(()=>__m2.S.pauses);await hide(p,true);await hide(p,false);
   r.after=await p.evaluate(n=>__m2.S.pauses===n&&!__m2.S.paused&&__res.result==='giveup'&&__res.battle==='fail',n1);rows[k]=r}
  const R=Object.entries(rows);
  check(R.every(([,r])=>!r.mem||r.mem.ok.paused&&r.mem.ok.veil&&r.mem.ok.frozen&&r.mem.ok.kept),'기억 단계(카드·순간기억·색깔): 숨기면 멈추고 문제 가림, 멈춘 동안 남은 기억 시간·화면·상태 그대로, 복귀하면 같은 남은 시간 '+J(R.filter(([,r])=>r.mem).map(([k,r])=>[k,r.mem.ok])));
  check(R.every(([,r])=>!r.mem||near(r.memEndShift,r.jump+450,250)),'기억 단계: 끝 시각이 멈춘 시간만큼만 뒤로 (기억 시간 증가·감소 없음) '+J(R.filter(([,r])=>r.mem).map(([k,r])=>[k,r.memEndShift])));
  check(R.every(([,r])=>r.play.ok.paused&&r.play.ok.veil),'15종 풀이 단계: 화면 숨김 → 일시정지·문제 가림, 복귀 → 재개·가림 해제 '+J(R.filter(([,r])=>!(r.play.ok.paused&&r.play.ok.veil)).map(([k])=>k)));
  check(R.every(([,r])=>r.play.ok.frozen),'15종: 멈춘 동안 남은 시간·화면·생명·기회·점수·라운드·문제 그대로 (누르기·숫자키·방향키 입력도 막힘) '+J(R.filter(([,r])=>!r.play.ok.frozen).map(([k,r])=>[k,r.play.s1.left,r.play.s2.left,r.play.s1.sim,r.play.s2.sim])));
  check(R.every(([,r])=>r.play.ok.kept),'15종: 복귀 직후 같은 문제·같은 진행 상태·같은 남은 시간 (1초·10초·60초 멈춤) '+J(R.filter(([,r])=>!r.play.ok.kept).map(([k,r])=>[k,r.play.s1.left,r.play.s3.left])));
  check(R.filter(([k])=>/angle|stacktower|pong/.test(k)).every(([,r])=>r.play.ok.noJump&&r.play.s1.sim!=null),'물리 3종: 멈춘 동안 물리 시간 정지, 복귀 뒤 순간 이동 없음 '+J(R.filter(([k])=>/angle|stack|pong/.test(k)).map(([k,r])=>[k,r.play.s1.sim,r.play.s2.sim,r.play.s4.sim])));
  check(R.every(([,r])=>r.dup===6&&r.rep),'중복 pause·resume 무시(2번씩 → 1번), 반복 전환 5번 뒤에도 남은 시간 유지 '+J(R.map(([k,r])=>[k,r.dup,r.rep])));
  check(R.every(([,r])=>r.after),'끝난 뒤 숨김·복귀: 재개·일시정지 없음, 결과 한 번 (직접 포기 = 전투 실패)');
  check(!errs.length,'일시정지 검사 오류 없음 '+errs.slice(0,3).join(' | '));

  /* ---- 제한 시간 1초 미만에서 전환 ---- */
  await mount(p,'mg2:stroop','sub');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');
  await p.evaluate(()=>{__m2.S.deadline=Date.now()+700});await hide(p,true);await skew(p,10000);await sleep(1000);const t1=await snap(p);await hide(p,false);const t2=await snap(p);
  await p.waitForFunction(()=>window.__res!==undefined,null,{timeout:5000});const t3=await p.evaluate(()=>({res:__res.result,ms:__m2.S.summary().pausedMs}));
  check(t1.phase==='play'&&!t1.result&&near(t2.left,700,60)&&t3.res==='timeout','남은 0.7초에서 숨김 → 10초 동안 시간 초과 없음, 복귀 뒤 남은 0.7초가 지나 시간 초과 '+J([t1.phase,t2.left,t3]));

  /* ---- 색깔 누르기: 점등·소등 중 멈춤 → 중단된 단계부터, 추가·생략 없음 ---- */
  await mount(p,'mg2:colorsequence','power');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='memorize'&&__m2.view&&__m2.view.lit>=0);
  const seq=await p.evaluate(()=>__m2.view.seq);const litA=await p.evaluate(()=>__m2.view.lit);await hide(p,true);await skew(p,60000);await sleep(900);
  const cs1=await p.evaluate(()=>({lit:__m2.view.lit,on:__m2.vlog.filter(x=>x.t==='on').length}));await hide(p,false);
  await p.waitForFunction(()=>__m2.view.lit<0&&__m2.S.phase==='memorize');const on0=await p.evaluate(()=>__m2.vlog.filter(x=>x.t==='on').length);await hide(p,true);await sleep(700);
  const cs2=await p.evaluate(()=>({lit:__m2.view.lit,on:__m2.vlog.filter(x=>x.t==='on').length}));await hide(p,false);
  await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:30000});const on=await p.evaluate(()=>__m2.vlog.filter(x=>x.t==='on').map(x=>[x.i,x.k]));
  check(cs1.lit===litA&&cs2.lit===-1&&cs2.on===on0,'색깔: 점등 중 멈추면 불 켜진 채 그대로, 소등 중 멈추면 꺼진 채 그대로 (멈춘 동안 다음 색 안 켜짐)');
  check(J(on.map(x=>x[0]))===J(seq.map((_,i)=>i))&&J(on.map(x=>x[1]))===J(seq),'색깔: 재생된 순서 = 문제 순서 (처음부터 다시·추가 반복·건너뛰기 없음) '+J({seq,on}));

  /* ---- 카드: 틀린 두 장 뒤집기 대기 중 멈춤 ---- */
  await mount(p,'mg2:cardmatch','main');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='memorize');await p.evaluate(()=>__m2.S.toPlay());await p.waitForFunction(()=>__m2.S.phase==='play');
  const pr=await p.evaluate(()=>{const d=__m2.problem.q.deck;const i=0,j=d.findIndex((x,k)=>k>0&&J2(x)!==J2(d[0]));function J2(x){return JSON.stringify(x)}return [i,j]});
  await p.evaluate(([i,j])=>{__m2.view.pick(i);__m2.view.pick(j)},pr);const c0=await p.evaluate(()=>({busy:__m2.view.busy,att:__m2.S.attempts,open:__m2.view.open}));await hide(p,true);await sleep(1600);
  const c1=await p.evaluate(()=>({busy:__m2.view.busy,att:__m2.S.attempts,open:__m2.view.open}));await hide(p,false);await p.waitForFunction(()=>!__m2.view.busy,null,{timeout:5000});const c2=await p.evaluate(()=>({att:__m2.S.attempts}));
  check(c0.busy&&c1.busy&&J(c1.open)===J(c0.open)&&c1.att===c0.att&&c2.att===c0.att,'카드: 틀린 두 장 뒤집기 대기 중 멈추면 1.6초가 지나도 그대로, 복귀 뒤 남은 대기 후 뒤집힘 (기회 중복 차감 없음) '+J([c0,c1,c2]));

  /* ---- 각도: 발사 중 멈춤 ---- */
  await mount(p,'mg2:angle','main');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');const a0=await p.evaluate(()=>({att:__m2.S.attempts,shots:__m2.view.shots.length}));
  await p.evaluate(()=>__m2.view.fire());await sleep(120);await hide(p,true);const a1=await p.evaluate(()=>({fly:__m2.view.flying,t:__m2.view.simT,att:__m2.S.attempts}));await sleep(700);const a2=await p.evaluate(()=>({fly:__m2.view.flying,t:__m2.view.simT}));
  await hide(p,false);await p.waitForFunction(()=>!__m2.view.flying,null,{timeout:15000});const a3=await p.evaluate(()=>({att:__m2.S.attempts,shots:__m2.view.shots.length}));
  check(a1.fly&&a2.fly&&a2.t===a1.t&&a3.shots===a0.shots+1&&(a0.att==null||a3.att===a0.att-1),'각도: 날아가는 중 멈추면 투사체 정지, 복귀 뒤 이어서 날아가 착지 (발사 1번 = 기회 1번) '+J([a0,a1,a2,a3]));
  await ctx.close()}

 /* ================= [도움말] ================= */
 {const {p,ctx,errs}=await open(b,'bptest&rpg2test');
  await mount(p,'mg2:cardmatch','main');await p.click('.m2-hbtn[data-a="help"]');const h0=await p.evaluate(()=>({open:!document.querySelector('.m2-help').hidden,ph:__m2.S.phase,t0:__m2.S.t0}));await sleep(400);
  check(h0.open&&h0.ph==='intro'&&h0.t0==null&&await p.evaluate(()=>__m2.S.t0==null),'안내 단계: 도움말 열람 가능, 시간 안 흐름');
  await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='memorize');
  const h1=await p.evaluate(()=>{const b=document.querySelector('.m2-hbtn[data-a="help"]');b.click();b.dispatchEvent(new MouseEvent('click',{bubbles:true}));return {open:!document.querySelector('.m2-help').hidden,dis:b.disabled}});
  await p.keyboard.press('Tab');await p.keyboard.press('Enter');await p.keyboard.press('?');const h1b=await p.evaluate(()=>!document.querySelector('.m2-help').hidden);
  check(!h1.open&&h1.dis&&!h1b,'기억 단계: 열려 있던 도움말이 닫히고 버튼 꺼짐, 누르기·키보드로도 못 엶');
  await p.evaluate(()=>__m2.S.toPlay());await p.waitForFunction(()=>__m2.S.phase==='play');check(await p.evaluate(()=>!document.querySelector('.m2-hbtn[data-a="help"]').disabled),'풀이 단계: 도움말 버튼 다시 켜짐');
  await mount(p,'mg2:stroop','sub');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');const g0=await snap(p);await p.click('.m2-hbtn[data-a="help"]');await sleep(700);const g1=await snap(p);
  check(await p.evaluate(()=>!document.querySelector('.m2-help').hidden)&&g0.left-g1.left>=600&&same(g0,g1),'풀이 중 도움말: 열람 가능, 제한 시간은 계속 흐름, 문제·점수·생명 그대로 '+J([g0.left,g1.left]));
  await hide(p,true);const g2=await snap(p);await skew(p,10000);await sleep(400);await hide(p,false);const g3=await snap(p);
  check(near(g3.left,g2.left,40)&&g2.paused,'도움말을 연 채 앱 전환: 멈춘 시간만 한 번 보정 (이중 보정·시간 변화 없음) '+J([g2.left,g3.left]));
  await p.click('.m2-help [data-a="help"]');const g4=await snap(p);check(same(g0,g4)&&await p.evaluate(()=>document.querySelector('.m2-help').hidden),'도움말 닫은 뒤 진행 상태 그대로');
  await mount(p,'mg2:colorsequence','main');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='memorize');await p.evaluate(()=>__m2.S.toPlay());await p.waitForFunction(()=>__m2.S.phase==='play');
  await p.click('.m2-hbtn[data-a="help"]');await p.evaluate(()=>{const v=__m2.view,w=(v.seq[0]+1)%(__m2.problem.q.colors);v.press(w)});await p.waitForFunction(()=>__m2.S.phase==='memorize');
  check(await p.evaluate(()=>document.querySelector('.m2-help').hidden&&document.querySelector('.m2-hbtn[data-a="help"]').disabled),'재도전으로 기억 단계가 다시 오면 도움말 닫힘·비활성');
  check(!errs.length,'도움말 검사 오류 없음 '+errs.slice(0,3).join(' | '));await ctx.close()}

 /* ================= [전투 계약] ================= */
 {const {p,ctx,errs}=await open(b,'bptest&rpg2test');await p.evaluate(()=>{window.__r2auto=false;window.__r2mg2pool=['mg2:stroop','mg2:oddone']});
  const bt=async key=>{await p.evaluate(k=>{window.__r2end=undefined;BP2.UI.battle(['goblinKing'],k,res=>{window.__r2end=res;BPX.go(BP2.UI.kingdom)})},key);await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});
   await p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;B.player.mp=B.player.maxMp;__r2battle.refresh()})};
  const mp=()=>p.evaluate(()=>__r2battle.B.player.mp);
  // 직접 포기 = 기존 실패 판정, MP 소모
  await bt('gu'+Date.now());const m0=await mp();await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2 .m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');
  await p.click('.m2-hbtn.quit');await p.click('.m2-hbtn.quit');await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:10000});await p.waitForFunction(()=>__r2battle.B.log.some(l=>l.t==='atk'));
  const gu=await p.evaluate(()=>({a:__r2battle.B.log.filter(l=>l.t==='atk').pop(),mp:__r2battle.B.player.mp}));
  check(gu.a.mg==='fail'&&gu.mp<m0,'직접 포기: 전투에서 기존 실패 판정, MP 소모 '+J([m0,gu.mp,gu.a.mg]));
  // 앱 전환 = 멈춤 후 이어서, 결과는 정상 처리 (취소 아님)
  await bt('vis'+Date.now());const m1=await mp();await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2 .m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');
  await hide(p,true);await skew(p,60000);await sleep(300);const vv=await p.evaluate(()=>({m2:!!document.querySelector('.m2'),paused:__m2.S.paused,stage:__r2battle.stage}));await hide(p,false);
  await p.evaluate(()=>__m2.S.succeed('t'));await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:10000});await p.waitForFunction(()=>__r2battle.B.log.some(l=>l.t==='atk'));
  const va=await p.evaluate(()=>({a:__r2battle.B.log.filter(l=>l.t==='atk').pop(),mp:__r2battle.B.player.mp}));
  check(vv.m2&&vv.paused&&va.a.mg==='success'&&va.mp<m1,'앱 전환: 전투 미니게임이 닫히지 않고 멈춤 → 복귀 뒤 이어서, 결과 정상 반영 (취소 아님) '+J([vv,va.a.mg]));
  // 안내 중 이탈 = 턴 취소, MP 그대로
  await bt('ic'+Date.now());const m2v=(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY)).mp;await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2 .m2-start');await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await sleep(300);
  const d=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
  check(d.mp===m2v&&typeof m2v==='number','안내 중 이탈: 턴 취소, MP 소모 없음 (저장 MP '+d.mp+')');
  check(!errs.length,'전투 계약 검사 오류 없음 '+errs.slice(0,3).join(' | '));await ctx.close()}

 /* ================= [월드맵] ================= */
 for(const w of [1280,320,360,390,430]){const {p,ctx,errs}=await open(b,'bptest&r2main',{viewport:{width:w,height:w>500?900:780}});await p.evaluate(()=>BPX.go(BP2.UI.main));await p.waitForSelector('.r2-main');
  const before=await p.evaluate(k=>localStorage.getItem(k),KEY);const ov=()=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  await p.click('[data-nav="hunt"]');await p.waitForSelector('.r2-world');const m={back:await p.textContent('.r2-back'),forest:!!(await p.$('[data-p="forest"]')),ov:await ov()};
  await p.click('[data-p="forest"]');await p.waitForSelector('[data-m="basic"]');m.fb=await p.textContent('.r2-back');m.ov2=await ov();
  await p.click('.r2-back');await p.waitForSelector('.r2-world');await p.click('.r2-back');await p.waitForSelector('.r2-main');m.same=await p.evaluate(k=>localStorage.getItem(k),KEY)===before;
  if(w===1280){await p.click('[data-nav="hunt"]');await p.click('[data-p="forest"]');await p.click('[data-m="explore"]');m.ex=await p.waitForSelector('.r2-mapview',{timeout:8000}).then(()=>true).catch(()=>false);
   const h=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).hunt,KEY);m.exh=h&&h.mode==='explore'&&h.W===20&&h.H===20&&h.mons.length===15;
   await p.evaluate(()=>BPX.go(BP2.UI.main));await p.click('[data-nav="hunt"]');await p.click('[data-p="forest"]');await p.waitForSelector('#r2resume');m.resume=true;
   await p.click('[data-m="basic"]');m.armed=!!(await p.$('.r2-mode.armed'))&&(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).hunt.mode,KEY))==='explore';
   await p.click('[data-m="basic"]');await p.waitForSelector('#r2fight');m.basic=(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).hunt,KEY)).mode==='basic'}
  check(/메인/.test(m.back)&&m.forest&&/월드맵/.test(m.fb)&&m.same&&m.ov<=0&&m.ov2<=0,`${w}px 월드맵: 메인 → 몬스터 사냥 → 월드맵(모험가의 숲) → 숲(뒤로: 월드맵), 오가기만으로 저장 불변, 가로 넘침 없음 `+J(m));
  if(w===1280)check(m.ex&&m.exh&&m.resume&&m.armed&&m.basic,'월드맵 경유 탐험형(20×20·15마리) 진입, 이어하기, 새 사냥은 두 번 눌러야 (첫 누름은 확인만), 기본형 진입 '+J(m));
  check(!errs.length,`${w}px 월드맵 오류 없음 `+errs.slice(0,2).join(' | '));await ctx.close()}

 /* ================= [기록 초기화] ================= */
 {const {p,ctx,errs}=await open(b,'bptest');await p.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));d.lv=4;d.exp=37;d.gold=321;localStorage.setItem(k,JSON.stringify(d))},KEY);
  const r0=await p.evaluate(k=>localStorage.getItem(k),KEY);await p.reload();await p.waitForSelector('#reset');await p.click('#reset');await p.fill('#p1','0011');await p.click('#lockOk');await p.waitForSelector('.rs-keep');
  const txt=await p.textContent('#lockBox');await p.click('#lockOk');await p.waitForSelector('#nm');
  const mid=await p.evaluate(([k,o])=>({r:localStorage.getItem(k),v:JSON.parse(localStorage.getItem(o))}),[KEY,OLD]);
  await p.fill('#nm','새이름');await p.click('.age[data-a="6"]');await p.click('#start');await sleep(500);const r1=await p.evaluate(([k,o])=>({r:localStorage.getItem(k),v:JSON.parse(localStorage.getItem(o))}),[KEY,OLD]);
  check(/학습 기록/.test(txt)&&/두뇌 RPG의 캐릭터·레벨·경험치·골드·스킬·장비는 지워지지 않고/.test(txt)&&!/캐릭터·장비가 모두 지워지고/.test(txt),'기록 초기화 안내: 지우는 것(이름·나이·학습 기록·코인·예전 RPG)과 남는 것(두뇌 RPG) 정확히 표시');
  check(mid.v.name===''&&!mid.v.age&&mid.r===r0,'초기화: 학습 기록(brainpark-v2)만 지움, 두뇌 RPG 저장 바이트 그대로');
  check(r1.v.name==='새이름'&&r1.v.age===6&&r1.r===r0&&JSON.parse(r1.r).gold===321&&JSON.parse(r1.r).lv===4,'이름·나이 다시 설정 뒤에도 두뇌 RPG 캐릭터·레벨·골드 그대로');
  check(!errs.length,'기록 초기화 검사 오류 없음 '+errs.slice(0,2).join(' | '));await ctx.close()}
}catch(e){check(false,'예외: '+e.stack)}finally{await b.close();srv.kill();done('rpg2-operation-policy-ui')}})();
