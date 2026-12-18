// Phase 27.5-1 신규 미니게임 공통 엔진 (rpg2/mg2-core.js) 단위 검사 — 화면 없이 Node 로 실행
// 300개 '설정 조합' 검사이다. 15종 게임 자체는 이번 단계에서 구현하지 않았으므로 '게임 플레이' 검사가 아니다.
const path=require('path');
const {check,done}=require('./_util');
const M=require(path.join(__dirname,'../rpg2/mg2-core.js'));
const RNG=require(path.join(__dirname,'../rpg2/rng.js'));
const D=require(path.join(__dirname,'../rpg2/data.js'));
const MG=require(path.join(__dirname,'../rpg2/minigames.js'));
const RU=require(path.join(__dirname,'../rpg2/rules.js'));
const BT=require(path.join(__dirname,'../rpg2/battle.js'));

/* 지시서 4·6의 표를 테스트에 따로 적어 두고 엔진 값과 비교한다 */
const SPEC=[['pattern','패턴 맞추기',[10,20,null,null]],['balance','저울 맞추기',[15,30,null,null]],['longcat','Longcat',[15,30,null,null]],['connect','선 잇기',[15,30,null,null]],
 ['angle','각도 조절 목표물 맞추기',[null,null,null,null]],['cardmatch','카드 짝맞추기',[null,null,null,null]],['stacktower','스택타워',[null,null,null,null]],['stroop','스트룹 테스트',[10,20,30,45]],
 ['instantmemory','순간기억력',[null,null,null,null]],['pong','핑퐁',[null,null,null,null]],['anagram','애너그램',[10,25,null,null]],['wordsearch','단어찾기',[10,30,null,null]],
 ['oddone','다른 그림 찾기',[5,15,null,null]],['colorsequence','색깔 누르기',[null,null,null,null]],['ubongo','우봉고 퍼즐',[15,30,null,null]]];
const TIERS=['sub','main','power','ult'];

/* ---------- 등록 목록 ---------- */
{const ids=M.ids();check(ids.length===15,'등록 목록 15종 ('+ids.length+')');
 check(JSON.stringify(ids)===JSON.stringify(SPEC.map(s=>'mg2:'+s[0])),'등록 순서·ID (지시서 01~15)');
 check(SPEC.every(([k,n])=>M.get('mg2:'+k).n===n),'게임 이름 15개');
 check(new Set(ids).size===15,'ID 중복 없음');
 const old=new Set(Object.keys(D.GAMES).concat(Object.values(RU.CONFIRMED.games).flat()));
 check(ids.every(id=>!old.has(id))&&[...old].every(o=>!M.get(o)),'기존 8종 ID와 충돌 없음 (pattern·balance도 mg2: 로 분리)');
 check(M.LIST.map(x=>x[0]).join()==='01,02,03,04,05,06,07,08,09,10,11,12,13,14,15','번호 01~15');
 check(ids.every(id=>!M.isImplemented(id)),'이번 단계: 15종 모두 미구현 표시');
 let threw=0;try{M.register('pattern',{})}catch(e){threw++}try{M.register('mg2:nope',{})}catch(e){threw++}check(threw===2,'목록에 없는 ID는 구현 등록 거부');
 threw=0;try{M.registerFixture('mg2:pattern',{})}catch(e){threw++}try{M.registerFixture('pattern',{})}catch(e){threw++}check(threw===2,'테스트 게임은 test: 로만, 15종 ID와 충돌 거부')}

/* ---------- 나이·등급 ---------- */
{check([[3,6],[6,6],[6.9,6],[7,7],[8,8],[9,9],[10,10],[11,10],[15,10],[undefined,6],['8',8]].every(([a,b])=>M.ageKey(a)===b),'나이 5구간 정규화 (6 미만→6, 10 이상→10세 이상)');
 check(JSON.stringify(M.AGES)==='[6,7,8,9,10]'&&JSON.stringify(M.TIERS)===JSON.stringify(TIERS),'나이 5개 · 등급 4개');
 check(TIERS.every(t=>D.CATS[t]),'등급 id = 기존 스킬 분류 id (sub·main·power·ult)');
 let threw=false;try{M.config('mg2:pattern',7,'boss')}catch(e){threw=true}check(threw,'없는 등급은 오류')}

/* ---------- 300개 설정 조합 ---------- */
{const all=M.allConfigs();check(all.length===300,'설정 조합 300개 (15×5×4)');
 const keys=new Set(all.map(c=>c.id+'|'+c.age+'|'+c.tier));check(keys.size===300,'조합 중복 없음');
 let bad=[];for(const [k,,time] of SPEC)for(const a of M.AGES)TIERS.forEach((t,i)=>{const c=M.config('mg2:'+k,a,t);
  const want=time[i];if(c.timeSec!==want||c.limited!==(want!=null)||c.age!==a||c.tier!==t||c.game!==k)bad.push(k+a+t)});
 check(!bad.length,'300개 모두 확정 풀이 시간과 일치 '+bad.slice(0,3));
 check(all.every(c=>c.params===null&&c.pending.includes('params')),'게임별 난이도 값은 미정(null) 표시 — 임의 값 없음');
 check(all.every(c=>Object.isFrozen(c)),'설정 객체 변경 불가');
 const ana=all.filter(c=>c.game==='anagram');check(ana.every(c=>c.bonusSec===(c.limited?3:0)),'애너그램: 시간 제한 등급만 정답 +3초');
 check(all.filter(c=>c.game!=='anagram').every(c=>c.bonusSec===0),'다른 게임은 추가 시간 없음');
 check(M.config('mg2:stroop',10,'ult').timeSec===45&&M.config('mg2:oddone',6,'sub').timeSec===5&&M.config('mg2:pong',8,'main').timeSec===null,'표본: 스트룹 필살기 45·다른 그림 보조 5·핑퐁 무제한')}

/* ---------- 출제: 미구현 게임은 운영에 안 나온다 ---------- */
{const h={};check(M.candidates().length===0&&M.pick({hist:h})===null,'미구현 15종은 출제 후보 없음');
 check(M.liveEnabled()===false&&M.LIVE.enabled===false,'운영 전투 신규 출제 꺼짐');
 // 기존 전투 출제는 그대로 기존 8종
 const r=RNG.seeded(3);const seen=new Set();for(let i=0;i<400;i++)for(const cat of TIERS)seen.add(BT.pickGame(cat,r));check([...seen].every(g=>D.GAMES[g])&&seen.size===8,'기존 전투 출제는 기존 8종 그대로')}

/* ---------- 같은 확률 + 직전 게임 제외 (테스트 게임 15개로 검사) ---------- */
{M.clearFixtures();const pool=[];for(let i=0;i<15;i++){const id='test:g'+i;M.registerFixture(id,{n:'T'+i},{});pool.push(id)}
 check(M.candidates({pool}).length===15&&M.candidates().length===0,'테스트 게임은 pool 로만 후보 (운영 후보 0)');
 const r=RNG.seeded(77),h={},cnt={};let prev=null,rep=0;const N=150000;
 for(let i=0;i<N;i++){const id=M.pick({rng:r,hist:h,pool});cnt[id]=(cnt[id]||0)+1;if(id===prev)rep++;prev=id}
 check(rep===0,'직전 게임 연속 출제 0회 ('+N+'번)');
 const e=N/15,chi=pool.reduce((a,id)=>a+(cnt[id]-e)**2/e,0);check(chi<36.12,`같은 확률: 카이제곱 ${chi.toFixed(2)} < 36.12 (자유도 14, p=0.001)`);
 check(pool.every(id=>Math.abs(cnt[id]/N-1/15)<.004),'게임별 비율 1/15 ± 0.4%p');
 // 조건부: 직전이 A면 나머지 14개가 각각 1/14
 const r2=RNG.seeded(5),c2={};let n2=0;for(let i=0;i<70000;i++){const h2={__mg2:{last:pool[0]}};const id=M.pick({rng:r2,hist:h2,pool});c2[id]=(c2[id]||0)+1;n2++}
 check(!c2[pool[0]]&&pool.slice(1).every(id=>Math.abs(c2[id]/n2-1/14)<.006),'직전 제외 후 남은 14개 같은 확률');
 // 재현성
 const seq=s=>{const rr=RNG.seeded(s),hh={};return Array.from({length:50},()=>M.pick({rng:rr,hist:hh,pool})).join()};
 check(seq(9)===seq(9)&&seq(9)!==seq(10),'같은 씨앗 → 같은 출제 순서');
 // 후보 1개뿐이고 그게 직전이면 낼 수 없다
 check(M.pick({hist:{__mg2:{last:'test:g0'}},pool:['test:g0']})===null&&M.pick({hist:{},pool:['test:g0']})==='test:g0','후보가 직전 게임뿐이면 출제 안 함 (null)');
 // 기존 출제 이력과 호환: 기존 키는 건드리지 않음
 const hist={memory:['a','b'],arith:['x']};M.pick({hist,pool});check(JSON.stringify(hist.memory)==='["a","b"]'&&hist.arith.length===1&&typeof hist.__mg2.last==='string','기존 출제 이력 키 유지 + __mg2 만 추가');
 const p=MG.makeProblem('memory',7,{hist,rng:RNG.seeded(1)});check(p&&hist.memory.length===3,'__mg2 가 있어도 기존 문제 출제·이력 정상');
 const bad={__mg2:'oops'};M.pick({hist:bad,pool});check(typeof bad.__mg2==='object','깨진 __mg2 값은 새로 만든다')}

/* ---------- 세션 생명주기 · 시간 ---------- */
let T=0;const now=()=>T;
const fx=(time,extra)=>{const id='test:s'+Math.random().toString(36).slice(2);M.registerFixture(id,Object.assign({time},extra||{}),{});return id};
{const id=fx([10,20,30,45]);const cf=M.config(id,7,'sub');let calls=0,got=null;T=1000;
 const S=M.createSession(id,cf,{now,onResult:r=>{calls++;got=r}});
 check(S.phase==='intro'&&S.left()===null,'안내 단계: 시간 안 흐름');T+=600000;S.tick();check(S.phase==='intro','안내 화면에 오래 있어도 시간 초과 없음');
 S.start();check(S.phase==='play'&&S.left()===10000,'시작하면 풀이 10초');
 T+=9999;S.tick();check(S.phase==='play','9.999초: 아직 진행');T+=1;S.tick();check(S.phase==='done'&&got==='timeout'&&calls===1,'10.000초: 시간 초과');
 S.tick();S.giveUp();S.succeed();S.fail();S.finish('success');check(calls===1&&S.result==='timeout','결과는 한 번만 (이후 호출 무시)');
 check(S.answerCorrect()===null&&S.submit(true)===null&&S.addTime(1000)===false,'끝난 뒤 입력 무시')}
{for(const [tier,sec] of [['sub',10],['main',20],['power',30],['ult',45]]){const id=fx([10,20,30,45]);const cf=M.config(id,9,tier);T=0;let r=null;const S=M.createSession(id,cf,{now,onResult:x=>r=x});S.start();T=sec*1000-1;S.tick();const a=S.phase;T=sec*1000;S.tick();check(a==='play'&&r==='timeout',`제한 시간 정확 (${tier} ${sec}초)`)}}
{const id=fx([null,null,null,null]);const cf=M.config(id,6,'ult');T=0;let r=null;const S=M.createSession(id,cf,{now,onResult:x=>r=x});S.start();
 for(let i=0;i<100;i++){T+=3600000;S.tick()}check(S.phase==='play'&&r===null&&S.left()===null&&S.deadline===null,'무제한 게임: 100시간 지나도 시간 초과 없음');
 check(S.addTime(3000)===false,'무제한 게임에는 시간 추가 안 함');S.succeed();check(r==='success','무제한 게임 성공')}
{// 애너그램식 정답 보너스 +3초
 const id=fx([10,25,null,null],{bonusSec:3});const cf=M.config(id,8,'sub');T=0;let r=null;const S=M.createSession(id,cf,{now,rules:{goal:3},onResult:x=>r=x});S.start();
 T=5000;S.answerCorrect();check(S.left()===8000&&S.added===3000,'정답 +3초 (남은 5초 → 8초)');T=12999;S.tick();check(S.phase==='play','추가 시간 반영 (12.999초 진행)');T=13000;S.tick();check(r==='timeout','추가 후 13초에 시간 초과');
 const S2=M.createSession(id,M.config(id,8,'power'),{now,rules:{goal:2}});T=0;S2.start();S2.answerCorrect();check(S2.added===0&&S2.left()===null,'무제한 등급은 보너스 없음');
 const S3=M.createSession(id,cf,{now,rules:{goal:1}});T=0;S3.start();T=2000;check(S3.addTime(-5)===false&&S3.addTime(0)===false,'0·음수 시간 추가 거부');}
{// 기억 단계 분리
 const id=fx([10,10,10,10]);const cf=M.config(id,7,'main');T=0;const S=M.createSession(id,cf,{now,rules:{memorizeMs:4000}});S.start();
 check(S.phase==='memorize'&&S.deadline===null,'기억 단계: 풀이 시간 시작 전');T=3999;S.tick();check(S.phase==='memorize'&&S.left()===1,'기억 시간 따로 흐름');T=4000;S.tick();check(S.phase==='play'&&S.left()===10000,'기억 끝 → 풀이 10초 전부');
 const S2=M.createSession(id,cf,{now,rules:{memorizeMs:4000}});T=0;S2.start();T=1000;S2.toPlay();check(S2.phase==='play'&&S2.left()===10000,'다 외웠어요로 바로 풀이 (풀이 시간 그대로)');
 const S3=M.createSession(id,cf,{now,rules:{memorizeMs:4000}});T=0;S3.start();check(S3.answerCorrect()===null&&S3.submit(true)===null,'기억 단계에는 답 입력 안 받음')}
{// 생명
 const id=fx([30,30,30,30]);const cf=M.config(id,7,'sub');T=0;let r=null;const S=M.createSession(id,cf,{now,rules:{lives:3,goal:5},onResult:x=>r=x});S.start();
 S.answerWrong();S.answerWrong();check(S.lives===1&&S.phase==='play','생명 3 → 1');T=5000;const left=S.left();S.answerWrong();check(r==='fail'&&S.reason==='lives','생명 0 → 실패');
 check(left===25000,'오답(재도전)으로 제한 시간이 초기화되지 않음')}
{// 도전 기회
 const id=fx([30,30,30,30]);const cf=M.config(id,7,'sub');T=0;let r=null;const S=M.createSession(id,cf,{now,rules:{attempts:2},onResult:x=>r=x});S.start();
 check(S.submit(false)==='ok'&&S.attempts===1&&S.phase==='play','기회 2 → 1 (오답)');check(S.submit(false)==='fail'&&r==='fail'&&S.reason==='attempts','기회 다 쓰면 실패');
 const S2=M.createSession(id,cf,{now,rules:{attempts:2}});T=0;S2.start();S2.submit(false);check(S2.submit(true)==='success','남은 기회에 정답 → 성공')}
{// 점수·목표
 const id=fx([null,null,null,null]);const cf=M.config(id,7,'sub');T=0;let r=null;const S=M.createSession(id,cf,{now,rules:{goal:5},onResult:x=>r=x});S.start();
 for(let i=0;i<4;i++)S.answerCorrect();check(S.score===4&&S.phase==='play','점수 4/5 진행');S.answerCorrect(1);check(r==='success'&&S.reason==='goal','목표 5 도달 → 성공');
 const S2=M.createSession(id,cf,{now,rules:{goal:10}});S2.start();S2.answerCorrect(7);S2.answerCorrect(3);check(S2.result==='success'&&S2.score===10,'가중 점수 목표');
 const S3=M.createSession(id,cf,{now,rules:{goal:2,autoGoal:false}});S3.start();S3.answerCorrect();S3.answerCorrect();check(S3.phase==='play','autoGoal 끄면 목표 도달해도 게임이 판정')}
{// 라운드
 const id=fx([20,20,20,20]);const cf=M.config(id,7,'sub');T=0;let r=null;const S=M.createSession(id,cf,{now,rules:{rounds:3},onResult:x=>r=x});S.start();
 T=4000;check(S.roundClear()==='next'&&S.round===2,'라운드 1 → 2');T=9000;S.roundClear();check(S.round===3&&S.left()===11000,'라운드가 바뀌어도 시간 이어짐');check(S.roundClear()==='success'&&r==='success'&&S.reason==='rounds','마지막 라운드 → 성공')}
{// 포기
 const id=fx([10,10,10,10]);const cf=M.config(id,7,'sub');for(const ph of ['intro','memorize','play']){T=0;let r=null,n=0;const S=M.createSession(id,cf,{now,rules:{memorizeMs:ph==='play'?0:3000},onResult:x=>{r=x;n++}});
  if(ph!=='intro')S.start();S.giveUp();S.giveUp();check(r==='giveup'&&n===1&&S.reason==='giveup','도전 포기 ('+ph+' 단계, 결과 1번)')}
 check(M.toBattle('giveup')==='fail'&&M.toBattle('success')==='success'&&M.toBattle('timeout')==='timeout'&&M.toBattle('fail')==='fail','기존 전투 결과 계약: success·fail·timeout (포기→실패)');
 check(['success','fail','timeout','giveup'].every(x=>{const B=BT.createBattle({rng:RNG.seeded(1),cfg:RU.cfg(),player:{cls:'mage',hp:45,maxHp:45},skills:['mage_missile'],monsters:[{uid:'a',id:'slime',hp:5}]});B.begin('mage_missile');return !!B.playerAttack('mage_missile',M.toBattle(x))}),'변환된 결과를 기존 전투 엔진이 받음')}
{// onResult 안에서 예외가 나도 결과는 한 번
 const id=fx([10,10,10,10]);T=0;let n=0;const S=M.createSession(id,M.config(id,7,'sub'),{now,onResult:()=>{n++;throw new Error('x')}});const w=console.warn;console.warn=()=>{};S.start();S.succeed();S.fail();console.warn=w;check(n===1&&S.result==='success','결과 전달 중 오류가 나도 중복 전달 없음')}

/* ---------- 정리 도우미 (가짜 타이머 환경) ---------- */
{const timers=new Map();let seq=0;const env={setTimeout:(f)=>{timers.set(++seq,f);return seq},clearTimeout:id=>timers.delete(id),setInterval:(f)=>{timers.set(++seq,f);return seq},clearInterval:id=>timers.delete(id),
  requestAnimationFrame:f=>{timers.set(++seq,f);return seq},cancelAnimationFrame:id=>timers.delete(id)};
 const evs=[];const el={addEventListener:(e,f)=>evs.push([e,f]),removeEventListener:(e,f)=>{const i=evs.findIndex(x=>x[0]===e&&x[1]===f);if(i>=0)evs.splice(i,1)}};
 const sc=M.createScope(env);let ran=0;sc.timeout(()=>ran++,10);sc.interval(()=>ran++,10);sc.raf(()=>{ran++});sc.on(el,'pointerdown',()=>{});sc.on(el,'keydown',()=>{});let extra=0;sc.add(()=>extra++);
 check(timers.size===3&&evs.length===2&&sc.size===6,'타이머 3·이벤트 2·정리 함수 등록');
 sc.dispose();check(timers.size===0&&evs.length===0&&extra===1&&sc.disposed,'dispose: 타이머·이벤트·애니메이션 전부 정리');
 check(sc.dispose()===false&&sc.timeout(()=>{},1)===0&&timers.size===0,'정리 후 새 타이머 안 만듦 (두 번 정리 안전)');
 let late=0;sc.add(()=>late++);check(late===1,'정리 후 추가한 정리 함수는 바로 실행')}

/* ---------- 문제 생성 도우미 (테스트 게임으로) ---------- */
{const id='test:gen';let k=0;M.registerFixture(id,{time:[10,10,10,10]},{gen:(cf,r)=>({q:{v:k},a:k,sig:'s'+(k++%3)}),valid:p=>p.q.v!==4});
 const hist={};const cf=M.config(id,7,'sub');const sigs=[];for(let i=0;i<6;i++){const p=M.makeProblem(id,cf,{hist,rng:RNG.seeded(i)});sigs.push(p.sig);check(p.q.v!==4,'검증 실패 문제는 내지 않음 #'+i)}
 check(sigs.every((s,i)=>i===0||s!==sigs[i-1]),'바로 전 문제와 같은 문제 안 냄');check(Array.isArray(hist[id])&&!hist.memory,'이력은 게임 ID 키로 따로');
 let threw=false;try{M.makeProblem('mg2:pattern',M.config('mg2:pattern',7,'sub'),{})}catch(e){threw=/구현되지 않은/.test(e.message)}check(threw,'미구현 게임 문제 생성 거부')}
M.clearFixtures();check(M.candidates({pool:['test:g0']}).length===0,'테스트 게임 정리');
done('rpg2-mg2-core');
