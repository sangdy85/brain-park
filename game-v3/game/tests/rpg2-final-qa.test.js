// Phase 27.5-7 최종 검증 (Node, 화면 없음)
// [의도] 운영 활성화 의도(LIVE_MG2)와 준비 상태(readiness) 분리, 필수 함수·params·view 누락 감지
// [생성] 300조합 × 여러 씨앗: 모두 생성·검증(풀이 가능) 통과, 비정상 난수는 '정상 문제' 또는 '오류'만 (잘못된 문제 없음). 실패는 씨앗·서명과 함께 기록
// [설계] 확정 설계 대조: 생성된 실제 문제가 확정 표를 따르는지 (설정값이 있다는 것과 실제 난이도가 구현됐다는 것을 구분)
//        Longcat·선 잇기는 params 에 나이 차이가 없으므로 실제 문제의 경로 특징(막다른 길·꺾임+우회)을 나이별로 비교
// [세션] 스트룹 목표 즉시 성공, 애너그램 +3초, 기억 단계 시간은 숨김/복귀로 늘어나지 않음(세션 시계 기준)
const path=require('path');
const {check,done}=require('./_util');
const RU=require(path.join(__dirname,'../rpg2/rules.js'));
const M=require(path.join(__dirname,'../rpg2/mg2-core.js'));
const PZ=require(path.join(__dirname,'../rpg2/mg2-puzzles.js'));const MM=require(path.join(__dirname,'../rpg2/mg2-memory.js'));const PH=require(path.join(__dirname,'../rpg2/mg2-physics.js'));
require(path.join(__dirname,'../rpg2/mg2-words.js'));const L=require(path.join(__dirname,'../rpg2/mg2-lang.js'));
const RNG=require(path.join(__dirname,'../rpg2/rng.js'));
const T=['sub','main','power','ult'],A=[6,7,8,9,10],ti=t=>T.indexOf(t);const J=x=>JSON.stringify(x);
const SEEDS=+process.env.FQA_SEEDS||6,STAT=!!process.env.FQA_STAT;const OUT={};

/* ---------- [의도] ---------- */
{check(RU.LIVE_MG2&&RU.LIVE_MG2.enabled===false&&Object.isFrozen(RU.LIVE_MG2),'운영 활성화 의도 LIVE_MG2=false (고정 객체, 규칙 모듈)');
 check(M.LIVE.enabled===false&&Object.isFrozen(M.LIVE)&&M.liveEnabled()===false,'MG2.LIVE=false, liveEnabled()=false');
 const base=M.readiness({ignoreView:true});check(base.ready,'로직 준비 완료 (기준)');
 // 필수 함수·params 누락 → 준비 실패로 잡힘 (게임마다)
 const miss=[];for(const id of M.ids()){const m=M.implOf(id);
  for(const f of ['gen','valid','check']){const keep=m[f];m[f]=undefined;const r=M.readiness({ignoreView:true});m[f]=keep;if(r.ready||!r.invalid.some(x=>x.id===id&&x.why.includes(f)))miss.push(id+':'+f)}
  {const keep=m.rules;m.rules=undefined;const r=M.readiness({ignoreView:true});m.rules=keep;if(r.ready)miss.push(id+':rules')}
  {const keep=m.params;m.params=undefined;const r=M.readiness({ignoreView:true});m.params=keep;if(r.ready)miss.push(id+':params')}
  {const keep=m.params;m.params=(a,t)=>a===9&&t==='ult'?null:keep(a,t);const r=M.readiness({ignoreView:true});m.params=keep;if(r.ready||!r.invalid.some(x=>x.id===id&&x.why.some(w=>/params 9ult/.test(w))))miss.push(id+':params9ult')}
  {m.view=()=>{};const ok=M.readiness().invalid.every(x=>x.id!==id);delete m.view;const r=M.readiness();if(!ok||r.ready||!r.invalid.some(x=>x.id===id&&x.why.includes('view')))miss.push(id+':view')}}
 check(!miss.length,'15종 각각 gen·valid·check·rules·params·params(1조합)·view 누락을 준비 실패로 감지 '+miss.slice(0,6).join(','));
 check(M.readiness({ignoreView:true}).ready,'원래대로 되돌린 뒤 다시 준비 완료');}

/* ---------- [생성] 300조합 × 씨앗 ---------- */
{const fails=[];let n=0,slow=0;const t0=Date.now();
 for(const id of M.ids())for(const a of A)for(const t of T)for(let s=1;s<=SEEDS;s++){const seed=a*100000+ti(t)*10000+s*97+id.length;const cf=M.config(id,a,t);let p=null;const t1=Date.now();
  try{p=M.makeProblem(id,cf,{rng:RNG.seeded(seed),commit:false})}catch(e){fails.push({id,a,t,seed,stage:'gen',msg:e.message});continue}
  if(Date.now()-t1>2000)slow++;n++;if(!M.implOf(id).valid(p))fails.push({id,a,t,seed,stage:'valid',sig:p.sig});
  if(p.sig==null)fails.push({id,a,t,seed,stage:'sig'})}
 OUT.gen={problems:n,fails:fails.length,slow,ms:Date.now()-t0};
 check(!fails.length,`300조합 × ${SEEDS}씨앗 = ${n}문제 생성·검증(풀이 가능)·서명 통과 ${J(fails.slice(0,3))}`);
 // 비정상 난수: 상수 0·0.999999·0.5, 주기 2 반복. 결과는 '검증 통과 문제' 또는 '오류'만 허용
 const RNGS={zero:()=>()=>0,one:()=>()=>0.9999999,half:()=>()=>0.5,cycle2:()=>{let i=0;return ()=>(i++%2)?0.9:0.1}};
 const bad=[],errs={};for(const k in RNGS){errs[k]=0;for(const id of M.ids())for(const a of [6,10])for(const t of T){const cf=M.config(id,a,t);let p=null;
  try{p=M.makeProblem(id,cf,{rng:RNGS[k](),commit:false,tries:4})}catch(e){errs[k]++;continue}if(!M.implOf(id).valid(p))bad.push(k+':'+id+':'+a+t)}}
 OUT.abnormal=errs;check(!bad.length,'비정상 난수: 잘못된 문제를 내지 않음 (오류로만 실패) '+bad.slice(0,4).join(',')+' 오류 수 '+J(errs));
 // 반복 난수(같은 씨앗) → 같은 문제 (재현성)
 const rep=M.ids().filter(id=>{const cf=M.config(id,8,'main');return M.makeProblem(id,cf,{rng:RNG.seeded(42),commit:false}).sig!==M.makeProblem(id,cf,{rng:RNG.seeded(42),commit:false}).sig});
 check(!rep.length,'같은 씨앗 → 같은 문제 서명 (재현 가능) '+rep.join(','));
 // 최근 30 서명: 이력에 있는 서명은 피하고, 직전 서명은 절대 다시 내지 않음
 const last=[];for(const id of M.ids()){const cf=M.config(id,7,'main'),h={};let prev=null;for(let i=0;i<40;i++){let p;try{p=M.makeProblem(id,cf,{rng:RNG.seeded(900+i),hist:h})}catch(e){break}if(prev&&p.sig===prev)last.push(id);prev=p.sig}
  if((h[id]||[]).length>M.RECENT)last.push(id+':len')}
 check(!last.length,'최근 30 서명 이력: 직전 문제 반복 0, 이력 30개 이하 '+last.join(','))}

/* ---------- [설계] 실제 문제가 확정 표를 따르는지 ---------- */
const gen=(id,a,t,s)=>M.makeProblem(id,M.config(id,a,t),{rng:RNG.seeded(s),commit:false});
const NS=+process.env.FQA_FEAT||16;
{// 패턴: 보조 등급(길이 4~5)은 주기 3 유형(rep3·sizeCycle·two·complex) 제외, 실제 출제 유형은 params.kinds 안
 const bad=[];for(const a of A)for(const t of T){const P=M.config('mg2:pattern',a,t).params;for(let s=1;s<=NS;s++){const p=gen('mg2:pattern',a,t,s);if(!P.kinds.includes(p.q.kind))bad.push(a+t+p.q.kind)}
  if(t==='sub'&&P.kinds.some(k=>(PZ.P_MINLEN[k]||0)>P.len[1]))bad.push('sub-kinds'+a)}
 const subSkip=A.map(a=>M.config('mg2:pattern',a,'sub').params.skipped);
 check(!bad.length,'패턴: 출제 유형이 나이별 표 안, 보조 등급은 길이 부족 유형 제외 '+J(subSkip));OUT.patternSubSkipped=subSkip}
{// Longcat·선 잇기: 나이별 경로 복잡도 (같은 등급, 실제 생성 문제)
 const lc={},cn={};let mono=true;const flat=[];
 for(const t of T){lc[t]=[];cn[t]=[];for(const a of A){let d=0,c=0;for(let s=1;s<=NS;s++){d+=gen('mg2:longcat',a,t,s*13).score.dead;c+=gen('mg2:connect',a,t,s*17).score}lc[t].push(+(d/NS).toFixed(2));cn[t].push(+(c/NS).toFixed(1))}
  for(const arr of [lc[t],cn[t]]){if(arr[4]<arr[0])mono=false;if(arr[4]===arr[0])flat.push(t)}}
 OUT.longcatDead=lc;OUT.connectTurns=cn;
 check(mono,'Longcat 막다른 길·선 잇기 꺾임+우회: 같은 등급에서 10세 ≥ 6세 (나이별 복잡도) '+J({lc,cn}));
 // 판 크기·장애물 수·쌍 수는 확정 표 그대로 (나이와 무관)
 const lcBad=[],cnBad=[];for(const a of A)for(const t of T){const i=ti(t);for(let s=1;s<=4;s++){const p=gen('mg2:longcat',a,t,s),P=p.cfg.params;if(p.q.n!==[3,4,5,6][i]||p.q.obs.length<P.obstacles[0]||p.q.obs.length>P.obstacles[1])lcBad.push(a+t);
  const c=gen('mg2:connect',a,t,s);if(c.q.n!==[3,4,5,6][i]||c.q.pairs.length!==[2,3,4,5][i]||c.q.fill!==(i>=2))cnBad.push(a+t)}}
 check(!lcBad.length&&!cnBad.length,'Longcat 판 3~6·장애물 범위, 선 잇기 판·쌍 수·채우기(강화·필살기) 확정 표 그대로 '+lcBad.concat(cnBad).slice(0,4).join(','));
 OUT.ageFlat=flat}
{// 카드 공개 시간 · 순간기억 숫자 개수 · 색깔 누르기 순서 길이
 const bad=[];for(const a of A)for(const t of T){const i=ti(t);
  const c=gen('mg2:cardmatch',a,t,3),cp=c.cfg.params;if(c.q.revealMs!==cp.revealSec*1000||cp.revealSec!==cp.baseSec+cp.addSec||c.q.deck.length!==cp.cards)bad.push('card'+a+t);
  const im=gen('mg2:instantmemory',a,t,3),ip=im.cfg.params;if(J(ip.counts)!==J(MM.IM_N[a][i])||!im.q.rounds.every((r,k)=>r[0].length===ip.counts[k]&&r[1].length===ip.counts[k]))bad.push('inst'+a+t);
  const cs=gen('mg2:colorsequence',a,t,3),sp=cs.cfg.params;if(J(sp.lens)!==J(MM.CS_LEN[a][i])||!sp.lens.every((n,k)=>MM.csSeqFor(cs.q,k,-1).length===n&&MM.csSeqFor(cs.q,k,k).length===n))bad.push('cs'+a+t)}
 check(!bad.length,'카드 공개 시간=기본+등급 추가, 순간기억 숫자 개수=확정 표, 색깔 순서 길이=확정 표 (다시 보기 순서도 같은 길이) '+bad.slice(0,4).join(','))}
{// 애너그램: 자동 제출, 정답 +3초(제한 시간 있는 등급) / 단어찾기: 방향·단어 길이 / 스트룹: 목표 즉시 성공 / 다른 그림: 정답 유일
 const bad=[];for(const a of A)for(const t of T){
  const ag=gen('mg2:anagram',a,t,5),agR=M.rulesOf('mg2:anagram',ag.cfg,ag);if(agR.submit!=='auto'||(ag.cfg.timeSec!=null?ag.cfg.bonusSec!==3:false)||!ag.q.words.every(w=>w.len>=ag.cfg.params.minLen&&w.len<=ag.cfg.params.maxLen))bad.push('ag'+a+t);
  const ws=gen('mg2:wordsearch',a,t,5),wp=ws.cfg.params;if(J(wp.dirs)!==J(L.WS_AGE[a].dirs)||!ws.q.words.every(w=>wp.dirs.includes(w.dir)&&w.len>=wp.minLen&&w.len<=wp.maxLen)||ws.q.grid!==wp.grid)bad.push('ws'+a+t);
  const od=gen('mg2:oddone',a,t,5);if(!od.q.rounds.every(rd=>{const c=L.oddCandidates(rd.items);return c.length===1&&c[0]===rd.odd}))bad.push('od'+a+t)}
 check(!bad.length,'애너그램 자동 제출·+3초·글자 수, 단어찾기 나이별 방향·길이·판, 다른 그림 정답 1개 '+bad.slice(0,4).join(','));
 // 애너그램 +3초는 제한 시간이 있을 때만 실제로 더해짐
 {let now=0;const cf=M.config('mg2:anagram',8,'main'),p=gen('mg2:anagram',8,'main',1);const S=M.createSession('mg2:anagram',cf,{now:()=>now,rules:M.rulesOf('mg2:anagram',cf,p)});S.start();if(S.phase==='memorize')S.toPlay();const d0=S.deadline;S.answerCorrect(1);check(S.deadline===d0+3000,'애너그램 정답 → 제한 시간 +3초 ('+(S.deadline-d0)+'ms)')}
 // 스트룹: 목표 점수 도달 순간 성공
 {let now=0;const cf=M.config('mg2:stroop',7,'power'),p=gen('mg2:stroop',7,'power',1);const R=M.rulesOf('mg2:stroop',cf,p);const S=M.createSession('mg2:stroop',cf,{now:()=>now,rules:R});S.start();if(S.phase==='memorize')S.toPlay();let k=0;
  while(S.phase==='play'&&k<500){S.answerCorrect(cf.params.right);k++}check(S.result==='success'&&S.score>=cf.params.goal&&S.score<cf.params.goal+cf.params.right,`스트룹: 목표 ${cf.params.goal}점 도달 즉시 성공 (${k}번째 정답, ${S.score}점)`)}}
{// 물리: 속도·도전 횟수·목표 (확정 표)
 const bad=[];for(const a of A)for(const t of T){const i=ti(t);
  const an=gen('mg2:angle',a,t,7);if(an.q.shots!==PH.AN_T.shots[i]||an.q.step!==PH.AN_T.step[i]||an.q.targets.length<PH.AN_T.targets[i][0]||an.q.targets.length>PH.AN_T.targets[i][1])bad.push('angle'+a+t);
  const st=gen('mg2:stacktower',a,t,7);if(st.q.floors!==PH.ST_T.floors[i]||Math.abs(st.q.speed-PH.ST_AGE[a].v*PH.ST_T.mult[i])>1e-3)bad.push('stack'+a+t);
  const pg=gen('mg2:pong',a,t,7);if(pg.q.goal!==PH.PG_T.goal[i])bad.push('pong'+a+t)}
 check(!bad.length,'각도 기회·조절 단위·목표물 수, 스택 층수·속도, 핑퐁 목표 점수 = 확정 표 '+bad.slice(0,4).join(','))}
{// 우봉고: 나이별 조각 크기·보조선·블록 수
 const bad=[];for(const a of A)for(const t of T){const P=M.config('mg2:ubongo',a,t).params;for(let s=1;s<=4;s++){const p=gen('mg2:ubongo',a,t,s);
  if(!p.q.pieces.every(pc=>pc.cells.length>=P.cell[0]&&pc.cells.length<=P.cell[1])||p.q.pieces.length<P.blocks[0]||p.q.pieces.length>P.blocks[1])bad.push(a+t+s)}
  if(J(P.cell)!==J(PZ.UB_AGE?PZ.UB_AGE[a].cell:P.cell))bad.push('cell'+a)}
 check(!bad.length,'우봉고: 조각 칸 수·블록 수가 나이·등급 표 안 '+bad.slice(0,4).join(','));
 check(A.map(a=>M.config('mg2:ubongo',a,'main').params.guide).join(',')==='all,some,none,none,none','우봉고 보조선: 6세 전체·7세 일부·8세 이상 없음')}

/* ---------- [세션] 기억 단계는 숨김·복귀로 늘어나지 않음 (세션 시계 기준, 현재 정책: 시간은 계속 흐름) ---------- */
{let now=1000;const cf=M.config('mg2:instantmemory',7,'main'),p=gen('mg2:instantmemory',7,'main',2);const S=M.createSession('mg2:instantmemory',cf,{now:()=>now,rules:M.rulesOf('mg2:instantmemory',cf,p)});
 S.start();const end0=S.memEnd;for(let i=0;i<20;i++){now+=100;S.tick()}   // 숨김/복귀가 반복돼도 세션에는 멈춤 함수가 없다
 check(S.memEnd===end0,'순간기억: 기억 단계 끝 시각은 그대로 (앱 전환 반복으로 늘릴 수 없음)');now=end0+1;S.tick();check(S.phase==='play','기억 시간이 지나면 풀이로')}

if(STAT)console.log(JSON.stringify(OUT));
done('rpg2-final-qa');
