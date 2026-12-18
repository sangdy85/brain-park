// 2026-12-15 최종 난이도(300 프로필 v1.0) 규칙 검사 — 화면 없이 Node 로 실행
// 기존 rpg2-mg2-*.test.js 의 옛 확정표 검사(풀이 시간 10/15/30초, 핑퐁 3점·60°·2배, 각도·스택 옛 표 등)는 이 표로 대체되었다.
const path=require('path');const {check,done}=require('./_util');
const R2=p=>require(path.join(__dirname,'../rpg2/'+p));
const M=R2('mg2-core.js');['mg2-puzzles.js','mg2-memory.js','mg2-physics.js','mg2-lang.js'].forEach(R2);
const RNG=R2('rng.js'),PROF=R2('mg2-profiles.js'),PH=R2('mg2-physics.js'),MM=R2('mg2-memory.js'),W=R2('mg2-words.js'),VOC=R2('mg2-vocab.js'),BANK=R2('mg2-bank.js'),BT=R2('battle.js'),D=R2('data.js');
const AGES=[6,7,8,9,10],TIERS=['sub','main','power','ult'];
const clock=()=>{let t=0;const f=()=>t;f.add=ms=>{t+=ms};return f};

/* ---------- 표·시간 ---------- */
{const v=PROF.validate();check(v.ok&&PROF.all().length===300,'프로필 300개 유일·누락 없음');
 let timed=0,untimed=0,bad=[];for(const id of M.ids())for(const a of AGES)for(const t of TIERS){const cf=M.config(id,a,t);const want=PROF.get(id,a,t).params.timeLimitSec;
  if(cf.timeSec!==want||cf.bonusSec)bad.push(id+a+t);if(cf.timeSec==null)untimed++;else timed++}
 check(!bad.length,'풀이 시간 = 표 (정답 추가 시간 0)',bad.slice(0,5).join(','));
 check(untimed===260&&timed===40,`13종 무제한·스트룹·우봉고만 제한 (${timed}/${untimed})`);
 check([10,20,30,45].every((s,i)=>M.config('mg2:stroop',8,TIERS[i]).timeSec===s),'스트룹 점수제 10/20/30/45초');
 check(M.config('mg2:ubongo',6,'sub').timeSec!==M.config('mg2:ubongo',10,'sub').timeSec,'우봉고: 나이×등급 시간 (나이마다 다름)');
 check(M.config('mg2:stroop',8,'super').tier==='ult','초필살기 = 필살기 프로필');
 check(M.config('mg2:pattern',12,'sub').age===10,'10세 이상 = 10세 프로필')}

/* ---------- 세션 기회 종류 ---------- */
{const now=clock();const cf=M.config('mg2:cardmatch',7,'sub');const S=M.createSession('mg2:cardmatch',cf,{now,rules:{wrongBudget:2,goal:3}});S.start();S.toPlay&&S.toPlay();
 if(S.phase==='memorize'){now.add(60000);S.tick()}
 check(S.phase==='play'&&S.wrongLeft===2,'오답 기회 시작값');S.answerWrong();check(S.phase==='play'&&S.wrongLeft===1,'오답 1번: 대기 없이 계속');S.answerWrong();check(S.result==='fail'&&S.reason==='wrong','오답 기회 0 → 실패')}
{const now=clock();const cf=M.config('mg2:anagram',8,'main');const S=M.createSession('mg2:anagram',cf,{now,manualRetry:true,rules:{itemAttempts:2,goal:2}});S.start();
 S.answerWrong();check(S.phase==='wait'&&S.waitWhy==='item'&&S.itemLeft===1,'문제별 기회: 오답 → 대기(같은 문제)');S.retryGo();S.answerCorrect();check(S.itemLeft===2,'다음 문제에서 문제별 기회 다시 채움');S.answerWrong();S.retryGo();S.answerWrong();check(S.result==='fail'&&S.reason==='item','문제별 기회 소진 → 실패')}
{const now=clock();const cf=M.config('mg2:stacktower',8,'sub');const S=M.createSession('mg2:stacktower',cf,{now,manualRetry:true,rules:{lives:2,goal:4}});S.start();
 S.answerCorrect();S.answerCorrect();S.answerWrong();check(S.phase==='wait'&&S.lives===1,'전체 도전: 놓치면 대기 (자동 재시작 없음)');now.add(600000);S.tick();check(S.phase==='wait','대기 중 시간이 흘러도 그대로 (제한시간 없음)');
 S.retryGo();check(S.phase==='play','다시 도전하기 → 진행');S.setScore(0,'retry');S.answerCorrect();check(S.phase==='play'&&S.score===1,'새 시도 점수 0부터 (이전 시도 점수로 성공 안 함)')}
{const now=clock();const cf=M.config('mg2:longcat',8,'main');const R=M.rulesOf('mg2:longcat',cf,M.makeProblem('mg2:longcat',cf,{commit:false}));const S=M.createSession('mg2:longcat',cf,{now,manualRetry:true,rules:R});S.start();
 const u0=S.undoLeft;check(u0===PROF.get('longcat',8,'main').params.undo,'롱캣 되돌리기 = 표');if(u0>0){S.useUndo();check(S.undoLeft===u0-1,'되돌리기 차감')}
 check(S.spendLife('restart')&&S.lives===1,'처음부터 = 도전 1회 사용');check(!S.spendLife('restart'),'마지막 도전에서는 처음부터 불가');S.resetUndo();check(S.undoLeft===u0,'재도전 때 되돌리기 다시 채움')}
{const now=clock();const cf=M.config('mg2:angle',8,'power');const S=M.createSession('mg2:angle',cf,{now,rules:{submit:'auto',attempts:3,goal:2}});S.start();
 check(S.submit(false)==='ok'&&S.attempts===2,'발사 빗나감: 발사 기회만 줄고 계속');S.submit(true);check(S.submit(true)==='success','마지막 발사로 목표 달성 → 성공 우선')}

/* ---------- 게임별 특수 규칙 ---------- */
// 카드: 14장 = 4×4 중 2칸 비활성, 뒤집기 시간·조기 종료
{const cf=M.config('mg2:cardmatch',10,'ult');let ok=true,off=true;for(let i=0;i<30;i++){const p=M.makeProblem('mg2:cardmatch',cf,{rng:RNG.seeded(i),commit:false});if(p.q.deck.length!==cf.params.cards)ok=false;if(cf.params.cards===14&&!(p.q.cols===4&&p.q.rows===4&&p.q.off.length===2))off=false}
 check(ok,'카드 수 = 표');check(off,'14장: 4×4 판에 비활성 2칸');check(M.rulesOf('mg2:cardmatch',cf,M.makeProblem('mg2:cardmatch',cf,{commit:false})).earlyEnd===true,'"다 외웠어요" 조기 종료 허용')}
// 순간기억력: 1라운드
{let ok=true;for(const a of AGES)for(const t of TIERS){const cf=M.config('mg2:instantmemory',a,t);if(cf.params.rounds!==1)ok=false}check(ok,'순간기억력 1라운드')}
// 색상 순서: 라운드 누적·첫 오답 실패·연속 제한(경계 포함)·음높이
{let ok=true,run=true;for(const a of AGES)for(const t of TIERS){const cf=M.config('mg2:colorsequence',a,t),R=M.rulesOf('mg2:colorsequence',cf,M.makeProblem('mg2:colorsequence',cf,{commit:false}));if(R.lives!==1||R.retryMemorize)ok=false;
  for(let i=0;i<20;i++){const p=M.makeProblem('mg2:colorsequence',cf,{rng:RNG.seeded(i*7+a),commit:false});const full=p.q.base.concat(p.q.add||[]);let r=1;for(let k=1;k<full.length;k++){r=full[k]===full[k-1]?r+1:1;if(r>cf.params.maxRun)run=false}}}
 check(ok,'색상 순서: 첫 오답 = 실패 (재도전 없음)');check(run,'같은 색 연속 제한 (라운드 추가 경계 포함)');check(JSON.stringify(MM.CS_COLORS.map(c=>c.hz))==='[262,330,392,523,659,784]','점등음 262·330·392·523·659·784Hz')}
// 스택: 블록 준비 0.3초·생명 2·6세 방향 표시
{check(PH.ST.SPAWN===0.3,'스택: 블록 사이 준비 0.3초');check(M.config('mg2:stacktower',6,'sub').params.dirHint===true&&M.config('mg2:stacktower',7,'sub').params.dirHint===false,'6세만 방향 표시');
 check(AGES.every(a=>TIERS.every(t=>M.config('mg2:stacktower',a,t).params.lives===2)),'스택 전체 도전 2회')}
// 핑퐁: 2점 선취·랠리별 반사 조건·3초 준비·재경기 서브 무작위
{check(PH.PG.READY===1.5,'핑퐁 서브 전 1.5초 준비 (2026-12-15 사용자: 공 속도 느림·지루함 → 3초에서 줄임)');check(Math.abs(M.config('mg2:pong',8,'main').params.ballSpeed-0.84)<1e-9&&Math.abs(M.config('mg2:pong',8,'main').params.aiSpeed-0.63)<1e-9,'핑퐁 공·AI 속도 = 지시서 × 2 (사용자 확정)');const cf=M.config('mg2:pong',8,'main');const p=M.makeProblem('mg2:pong',cf,{rng:RNG.seeded(5),commit:false});const q=p.q;
 check(q.goal===2&&q.rallyHit===true,'2점 선취·랠리 반사 조건');check(q.firsts[0]===-1,'첫 서브는 플레이어 쪽');
 let fs=new Set();for(let i=0;i<40;i++){const pp=M.makeProblem('mg2:pong',cf,{rng:RNG.seeded(100+i),commit:false});fs.add(pp.q.firsts[1])}check(fs.size===2,'재경기 첫 서브 방향 무작위');
 // 무조작: 플레이어가 그 랠리에 한 번도 받지 않으면 AI 실수 득점 없음
 const G=PH.pongState(q);for(let i=0;i<60*120&&!G.over;i++)G.step(1/60);const voids=G.events.filter(e=>e.t==='void');
 check(G.me===0,'플레이어가 공을 받지 않으면 플레이어 득점 없음 (무득점 재서브)',`me ${G.me} ai ${G.ai} void ${voids.length}`);
 // 자동 플레이(정상 반사)면 득점 인정
 const G2=PH.pongState(q),bot=PH.pongBot(G2,q,{});let maxV=0;for(let i=0;i<60*600&&!G2.over;i++){bot();G2.step(1/60);maxV=Math.max(maxV,G2.ball.v)}
 check(G2.me+G2.ai>0,'정상 반사 경기 진행',`me ${G2.me} ai ${G2.ai}`);check(maxV<=q.v0*q.maxMul+1e-6,'공 최대 속도 = 표 배율 이하');
 const G3=PH.pongState(q,1);check(G3.serveTo===q.firsts[1],'재경기 상태: 경기별 첫 서브 방향')}
// 단어: 공용 어휘·제출 버튼·힌트에 정답 일부 없음
{const st=VOC.STAT;check(VOC.TOTAL>=2000,`공용 어휘 ${VOC.TOTAL}개 (목표 2,000)`);check(st[6].count>=200&&st[7].count>=300&&st[8].count>=400&&st[9].count>=500&&st[10].count>=600,'나이별 목표 200/300/400/500/600 이상');
 check(new Set(VOC.ROWS.map(r=>r[1])).size===VOC.ROWS.length,'어휘 중복 없음');check(W.VOCAB===true&&W.LEX.length===VOC.ROWS.length,'단어 조합·단어 찾기가 같은 어휘 사용');
 check(VOC.ROWS.every(r=>!r[3].includes(r[1])),'뜻에 정답 낱말 없음');
 let leak=0;for(const a of AGES)for(const t of TIERS){const cf=M.config('mg2:anagram',a,t);if(M.rulesOf('mg2:anagram',cf,M.makeProblem('mg2:anagram',cf,{commit:false})).submit!=='button')leak=-999;
  for(let i=0;i<10;i++){const p=M.makeProblem('mg2:anagram',cf,{rng:RNG.seeded(i),commit:false});p.q.words.forEach(w=>{const s=[...w.w];for(let L=2;L<=s.length;L++)for(let k=0;k+L<=s.length;k++)if((w.hint+'|'+(w.topic||'')).includes(s.slice(k,k+L).join('')))leak++})}}
 check(leak===0,'단어 조합: 제출 버튼·힌트에 정답 2글자 이상 부분 없음',String(leak));
 const ws=M.config('mg2:wordsearch',6,'sub'),p=M.makeProblem('mg2:wordsearch',ws,{commit:false});const m=M.implOf('mg2:wordsearch');
 check(p.q.firstHint===true&&M.config('mg2:wordsearch',6,'main').params.firstHint===false,'단어 찾기 6세 보조만 첫 글자 표시');check(m.check(p,p.q.words[0].cells.slice().reverse())===0,'거꾸로 끌어도 인정')}
// 다른 그림: 직사각형 판·방해 속성 수 정확
{let ok=true;for(const a of AGES)for(const t of TIERS){const cf=M.config('mg2:oddone',a,t);if(cf.params.cols*cf.params.rows<cf.params.n)ok=false}check(ok,'다른 그림: 판 칸 ≥ 그림 수 (직사각형)')}
// 선 잇기: 청록 육각형 포함 7종
{const PZ=R2('mg2-puzzles.js');check(PZ.CN_MARKS.length===7&&PZ.CN_MARKS.some(m=>m[0]==='teal'&&m[1]==='hexagon'),'선 잇기 마크 7종 (청록 육각형)')}

/* ---------- 생성 실패 대비 ---------- */
{check(Object.keys(BANK.seeds).length===300,'예비 문제 시드: 300 프로필');let ok=0,n=0;for(const k in BANK.seeds){const [id,a,t]=k.split('|');const cf=M.config(id,+a,t);const p=M.fallbackProblem(id,cf,M.implOf(id),[]);n++;if(p&&p.cfg.tier===cf.tier&&p.cfg.age===cf.age)ok++}
 check(ok===n,`예비 문제: 같은 나이·등급으로 다시 만들어짐 (${ok}/${n})`);
 // 생성기가 계속 실패하는 상황: 예비 문제로 대체 (난이도 그대로)
 const id='mg2:connect',cf=M.config(id,9,'power'),m=M.implOf(id),g0=m.gen;let calls=0;m.gen=(c,r)=>++calls<=5?null:g0(c,r);   // 처음 5번(정상 출제 시도)은 실패, 그 뒤(예비 문제 재생성)는 정상
 let p=null;try{p=M.makeProblem(id,cf,{rng:RNG.seeded(1),tries:5,commit:false})}catch(e){p=null}
 m.gen=g0;check(p&&p.stats.fallback===1&&p.cfg.tier==='power','생성 실패 → 같은 난이도 예비 문제 (fallback 기록)')}

/* ---------- 기존 8종 제외·옛 저장 ---------- */
{const legacy=['memory','numseq','arith','pattern','balance','shapefit','tangram','rulefind'];check(M.ids().every(id=>!legacy.includes(id))&&legacy.every(id=>!M.get(id)),'신규 출제 목록에 기존 8종 없음');
 check(!!M.get('mg2:pattern')&&!!M.get('mg2:balance'),'mg2:pattern·mg2:balance 유지');
 const sk=Object.keys(D.SKILL).filter(k=>D.SKILL[k].cat==='sub').slice(0,1),mid=Object.keys(D.MONSTERS)[0],mk=pg=>BT.createBattle(Object.assign({rng:RNG.seeded(1),player:{cls:'mage',hp:100,maxHp:100,mp:99,maxMp:99,weaponAtk:10,def:0,lv:1},skills:sk,owned:sk,monsters:[{uid:'m1',id:mid,hp:30,maxHp:30}]},pg?{pickGame:pg}:{}));
 const r=mk(()=>'mg2').begin(sk[0]),r0=mk(null).begin(sk[0]);check(r&&r.ok&&r.game==='mg2','통합 시험판 전투: 기존 8종 표를 쓰지 않음',JSON.stringify(r).slice(0,80));check(r0&&r0.ok&&legacy.includes(r0.game),'운영 경로(옵션 없음)는 기존과 같음 (운영 기능 변경 없음)',JSON.stringify(r0).slice(0,80));
 check(M.compatible({game:'pattern',age:8,tier:'main',problem:{}})===false,'옛 예약 출제(기존 8종) → 새로 출제');
 const o=M.prepare('mg2:oddone',8,'main');check(M.compatible({game:'mg2:oddone',age:8,tier:'main',problem:o.problem})===true,'지금 규칙 예약 출제 → 그대로')}
done('rpg2-mg2-balance-v1');
