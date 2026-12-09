// Phase 27.5-3 기억력 3종 (카드 짝맞추기·순간기억력·색깔 누르기) + 공통 기억 단계 확장 — 설정·생성기·규칙 검사 (Node, 화면 없음)
// 구분: [설정] 60조합(+퍼즐 100 = 160) params / [생성기] 조합마다 여러 씨앗 / [규칙] 세션 단계 흐름 (시계 주입) / [엔진] prepare·readiness
const path=require('path');
const {check,done}=require('./_util');
const M=require(path.join(__dirname,'../rpg2/mg2-core.js'));
require(path.join(__dirname,'../rpg2/mg2-puzzles.js'));
const MM=require(path.join(__dirname,'../rpg2/mg2-memory.js'));
const RNG=require(path.join(__dirname,'../rpg2/rng.js'));
const T=['sub','main','power','ult'],A=[6,7,8,9,10],ti=t=>T.indexOf(t);
const MEM=['mg2:cardmatch','mg2:instantmemory','mg2:colorsequence'],PUZ=['pattern','balance','longcat','connect','ubongo'].map(k=>'mg2:'+k);
const SEEDS=+process.env.P27_SEEDS||20;const J=x=>JSON.stringify(x);

/* ---------- [설정] ---------- */
{const rd=M.readiness({ignoreView:true});check(rd.implemented===8&&rd.missing.length===7&&!rd.ready&&!rd.invalid.length,`구현 8종(로직)·미구현 7종 (${rd.implemented}/${rd.missing.length})`);
 const rv=M.readiness();check(!rv.ready&&rv.invalid.length===8&&rv.invalid.every(x=>x.why.includes('view')),'readiness: 화면(view)이 없으면 준비 안 됨 (Node 에는 화면이 없음)');
 check(M.liveEnabled()===false&&M.LIVE.enabled===false,'운영 활성화 꺼짐 (8종만으로 켜지 않음)');
 const all=M.allConfigs(),real=all.filter(c=>c.params),none=all.filter(c=>!c.params);
 check(real.length===160&&real.every(c=>MEM.includes(c.id)||PUZ.includes(c.id)),'실제 설정 160조합 (퍼즐 100 + 기억력 60)');check(none.length===140&&none.every(c=>c.pending.includes('params')),'미구현 7종 140조합 params:null');
 check(MEM.every(id=>A.every(a=>T.every(t=>M.config(id,a,t).timeSec===null))),'기억력 3종 풀이 시간 제한 없음 (모든 조합)');
 const bad=[];
 for(const a of A)for(const t of T){const i=ti(t);
  const c=M.config('mg2:cardmatch',a,t).params;if(c.cards!==[4,8,12,16][i]||c.pairs!==[2,4,6,8][i]||J([c.cols,c.rows])!==J([[2,2],[4,2],[4,3],[4,4]][i])||c.attempts!==[4,9,15,22][i]||c.revealSec!=={6:8,7:7,8:6,9:5,10:4}[a]+[0,1,2,3][i]||c.flipBackMs!==1000)bad.push('card'+a+t);
  const m=M.config('mg2:instantmemory',a,t).params;if(m.grid!==[4,5,5,6][i]||m.rounds!==[1,2,3,3][i]||m.lives!==2||m.memSec!=={6:5,7:4.5,8:4,9:3.5,10:3}[a]+[-1,0,1,2][i])bad.push('im'+a+t);
  const s=M.config('mg2:colorsequence',a,t).params;const base={6:[3,1000,400],7:[4,800,350],8:[4,700,300],9:[5,600,250],10:[6,500,200]}[a];
  if(s.colors!==Math.max(3,Math.min(6,base[0]+[-1,0,1,2][i]))||s.onMs!==base[1]||s.gapMs!==base[2]||s.rounds!==[1,2,3,3][i]||s.lives!==2||s.step!==1)bad.push('cs'+a+t)}
 check(!bad.length,'카드·순간기억력·색깔 난이도 = 지시서 표 '+bad.slice(0,5));
 // 확정 숫자 개수·순서 길이 표 전체 (보정 공식 없음)
 const IM={6:['2','2,3','2,3,4','3,4,5'],7:['3','3,4','4,5,6','6,7,8'],8:['4','4,5','6,7,8','7,8,9'],9:['5','5,6','7,8,9','8,9,10'],10:['5','6,7','7,8,9','9,10,11']};
 const CS={6:['2','3,4','3,4,5','4,5,6'],7:['3','4,5','4,5,6','5,6,7'],8:['3','5,6','6,7,8','7,8,9'],9:['4','6,7','7,8,9','8,9,10'],10:['5','7,8','8,9,10','9,10,11']};
 check(A.every(a=>T.every((t,i)=>M.config('mg2:instantmemory',a,t).params.counts.join()===IM[a][i])),'순간기억력 확정 숫자 개수 표 20칸 전체 일치');
 check(A.every(a=>T.every((t,i)=>M.config('mg2:colorsequence',a,t).params.lens.join()===CS[a][i])),'색깔 누르기 확정 순서 길이 표 20칸 전체 일치');
 check(M.config('mg2:colorsequence',6,'sub').params.colors===3&&M.config('mg2:colorsequence',10,'ult').params.colors===6&&M.config('mg2:colorsequence',9,'ult').params.colors===6,'색 수 최소 3·최대 6 제한')}

/* ---------- [생성기] 60조합 × SEEDS ---------- */
const probs={};let gen=0;
for(const id of MEM)for(const a of A)for(const t of T){const cf=M.config(id,a,t),l=probs[id+'|'+a+'|'+t]=[];
 for(let s=1;s<=SEEDS;s++){try{l.push(M.makeProblem(id,cf,{rng:RNG.seeded(s*101+a*7+ti(t)),hist:{}}));gen++}catch(e){}}}
check(Object.values(probs).every(l=>l.length===SEEDS),`[생성기] 60조합 × ${SEEDS}씨앗 모두 생성 (${gen}개)`);
check(Object.values(probs).every(l=>l.every(p=>M.implOf(p.game).valid(p))),'[생성기] 모두 검증 통과');
/* 카드 */
{let pairs2=true,grid=true,mat=true,rnd=new Set();
 for(const a of A)for(const t of T)for(const p of probs['mg2:cardmatch|'+a+'|'+t]){const q=p.q,P=p.cfg.params;const cnt={};q.deck.forEach(i=>cnt[i]=(cnt[i]||0)+1);
  pairs2=pairs2&&Object.keys(cnt).length===P.pairs&&Object.values(cnt).every(v=>v===2)&&new Set(q.kinds.map(MM.cardKey)).size===P.pairs;grid=grid&&q.cols*q.rows===q.deck.length&&q.revealMs===P.revealSec*1000;
  const k=q.kinds[0];mat=mat&&({animal:k.e!=null,mixed:k.e!=null,colorShape:!!k.s&&k.r==null,similar:!!k.s,complex:k.r!=null}[P.material]);if(a===8&&t==='main')rnd.add(q.deck.join())}
 check(pairs2,'[카드] 모든 종류가 정확히 두 장, 종류끼리 서로 다름');check(grid,'[카드] 배열 2×2/4×2/4×3/4×4·공개 시간 = 기본 + 추가');check(mat,'[카드] 나이별 소재 (6 동물·7 동물/과일/사물·8 색·도형·9 비슷한 도형·10 색·도형·방향)');
 check(rnd.size>=SEEDS*.8,`[카드] 배치 무작위 (${rnd.size}/${SEEDS} 서로 다름)`);
 const p=probs['mg2:cardmatch|9|power'][0];const S2=new Set(p.q.kinds.map(k=>k.s));check(S2.size<=2,'[카드] 9세: 비슷한 도형 두 가지 × 다른 색');
 const pairs=[];const by={};p.q.deck.forEach((k,i)=>(by[k]=by[k]||[]).push(i));Object.values(by).forEach(x=>pairs.push(x));check(M.implOf('mg2:cardmatch').check(p,pairs)&&!M.implOf('mg2:cardmatch').check(p,pairs.slice(1))&&!M.implOf('mg2:cardmatch').check(p,[[0,0]].concat(pairs.slice(1))),'[카드] 판정: 모든 짝·같은 카드 두 번 무효')}
/* 순간기억력 */
{let distinct=true,inGrid=true,retryDiff=true;
 for(const a of A)for(const t of T)for(const p of probs['mg2:instantmemory|'+a+'|'+t]){const q=p.q;q.rounds.forEach((pair,k)=>{pair.forEach(l=>{distinct=distinct&&new Set(l).size===l.length&&l.length===q.counts[k];inGrid=inGrid&&l.every(c=>c>=0&&c<q.grid*q.grid)});retryDiff=retryDiff&&pair[0].join()!==pair[1].join()})}
 check(distinct,'[순간기억력] 숫자 위치 중복 없음·라운드별 개수 = 표');check(inGrid,'[순간기억력] 격자 4×4/5×5/5×5/6×6 안');check(retryDiff,'[순간기억력] 재도전 판은 새 위치');
 const p=probs['mg2:instantmemory|8|power'][0];check(M.implOf('mg2:instantmemory').check(p,1,false,MM.imLayoutFor(p.q,1,false))&&!M.implOf('mg2:instantmemory').check(p,1,false,MM.imLayoutFor(p.q,1,false).slice().reverse()),'[순간기억력] 판정: 1부터 순서대로')}
/* 색깔 */
{let range=true,grow=true,retryLen=true,dup=0,afterRetry=true;
 for(const a of A)for(const t of T)for(const p of probs['mg2:colorsequence|'+a+'|'+t]){const q=p.q;const P=p.cfg.params;
  for(let k=0;k<P.rounds;k++){const s=MM.csSeqFor(q,k,-1);range=range&&s.every(c=>c>=0&&c<P.colors);grow=grow&&s.length===P.lens[k]&&(k===0||J(s.slice(0,-1))===J(MM.csSeqFor(q,k-1,-1)));
   for(let i=1;i<s.length;i++)if(s[i]===s[i-1]){dup++;break}
   const r=MM.csSeqFor(q,k,k);retryLen=retryLen&&r.length===s.length&&r.join()!==s.join();
   if(k+1<P.rounds){const nx=MM.csSeqFor(q,k+1,k);afterRetry=afterRetry&&J(nx.slice(0,-1))===J(r)&&nx.length===r.length+1}}}
 check(range,'[색깔] 순서의 색은 실제 색 수 안');check(grow,'[색깔] 라운드마다 기존 순서 끝에 1개 추가');check(dup>50,`[색깔] 같은 색 연속 등장 (${dup}번)`);
 check(retryLen,'[색깔] 재도전: 같은 길이의 새 순서');check(afterRetry,'[색깔] 재도전 성공 뒤 다음 라운드는 새 순서에 1개 추가');
 const q=probs['mg2:colorsequence|7|main'][0].q,sch=MM.csSchedule(q,4);
 check(sch.every((x,i)=>x.on===800&&x.at===MM.CS_LEAD+i*(800+350))&&MM.csDuration(q,4)===MM.CS_LEAD+4*800+3*350+MM.CS_TAIL,'[색깔] 7세 점등 0.8초·소등 0.35초 일정');
 check(sch.every((x,i)=>!i||x.at-(sch[i-1].at+sch[i-1].on)===350),'[색깔] 연속 점등 사이 소등 간격 유지 (같은 색 연속도 구분)')}

/* ---------- [규칙] 세션 (시계 주입) ---------- */
let NOW=0;const now=()=>NOW;
function sess(id,a,t,seed,extra){const o=M.prepare(id,a,t,{rng:RNG.seeded(seed||1),hist:{}});NOW=0;const res=[],ph=[];
 const S=M.createSession(id,o.cfg,Object.assign({now,rules:o.rules,onResult:x=>res.push(x),onPhase:(x,s)=>ph.push(x+':'+s.stage)},extra||{}));S.start();return {S,p:o.problem,R:o.rules,res,ph,cf:o.cfg}}
{// 카드: 공개 시간 → 입력, 비교마다 기회 차감, 마지막 기회 성공 우선
 const {S,p,res}=sess('mg2:cardmatch',6,'sub');check(S.phase==='memorize'&&S.memMs===8000&&S.memMsConfig===8000,'[카드] 6세 보조 공개 8초');
 check(S.submit(true)===null&&S.attempts===4,'[카드] 공개 중 선택 무시');NOW=7999;S.tick();check(S.phase==='memorize','[카드] 7.999초: 아직 공개');NOW=8000;S.tick();check(S.phase==='play'&&S.deadline===null,'[카드] 8초에 뒤집기·풀이 시간 제한 없음');
 check(S.submit(false)==='ok'&&S.attempts===3,'[카드] 틀린 비교: 기회 1 차감');check(S.submit(true)==='ok'&&S.attempts===2&&S.score===1,'[카드] 맞은 비교도 기회 1 차감');
 S.submit(false);check(S.attempts===1,'');check(S.submit(true)==='success'&&res.join()==='success','[카드] 마지막 기회로 마지막 짝 → 성공 우선');
 const b=sess('mg2:cardmatch',10,'ult',2);check(b.S.memMs===7000,'[카드] 10세 필살기 공개 4+3=7초');NOW=7000;b.S.tick();for(let i=0;i<21;i++)b.S.submit(false);check(b.S.attempts===1&&b.S.phase==='play','');check(b.S.submit(false)==='fail'&&b.res.join()==='fail','[카드] 기회 22번 다 쓰면 실패');
 const c=sess('mg2:cardmatch',7,'sub',3);NOW=7000;c.S.tick();c.S.submit(true);c.S.submit(false);c.S.submit(false);check(c.S.submit(true)==='success','[카드] 기회 4 = 짝 2 + 오답 2 에도 성공');
 const d=sess('mg2:cardmatch',7,'sub',4);NOW=7000;d.S.tick();d.S.submit(false);d.S.submit(false);d.S.submit(true);check(d.S.submit(false)==='fail'&&d.res.join()==='fail','[카드] 기회가 남지 않으면 맞힌 짝이 있어도 실패')}
{// 순간기억력: 라운드마다 기억 단계, 첫 오답 → 같은 라운드 새 기억 단계, 두 번째 오답 실패
 const {S,res,ph}=sess('mg2:instantmemory',8,'power',5);check(S.phase==='memorize'&&S.memMs===5000&&S.rounds===3&&S.lives===2,'[순간] 8세 강화: 기억 4+1=5초·3라운드·생명 2');
 check(S.answerCorrect()===null,'[순간] 기억 중 입력 무시');const st1=S.stage;NOW=1200;check(S.toPlay(st1)===true&&S.phase==='play','[순간] 숫자 1 선택 → 기억 단계 조기 종료');check(S.toPlay(st1)===false,'[순간] 조기 종료는 한 번만');
 check(S.roundClear()==='next'&&S.phase==='memorize'&&S.round===2&&S.stage===st1+1,'[순간] 라운드 성공 → 다음 라운드 기억 단계');check(S.roundClear()===null,'[순간] 라운드 중복 전환 막힘 (기억 중)');
 NOW+=5000;S.tick();check(S.phase==='play','[순간] 기억 시간 만료 → 입력');
 check(S.answerWrong()==='retry'&&S.lives===1&&S.round===2&&S.phase==='memorize'&&S.retry===1,'[순간] 첫 오답: 생명 1·같은 라운드·새 기억 단계부터');
 check(S.toPlay(st1)===false,'[순간] 이전 단계 번호로는 조기 종료 안 됨 (이전 라운드 예약 무효)');
 NOW+=5000;S.tick();check(S.roundClear()==='next'&&S.round===3&&S.lives===1&&S.retry===0,'[순간] 재도전 성공 → 완료 라운드 유지·생명 그대로');
 NOW+=5000;S.tick();check(S.answerWrong()==='fail'&&res.join()==='fail'&&S.reason==='lives','[순간] 두 번째 오답 → 즉시 실패');
 check(ph.filter(x=>/^memorize/.test(x)).length===4&&new Set(ph).size===ph.length,'[순간] 단계마다 새 번호 ('+ph.join(' ')+')');
 const s2=sess('mg2:instantmemory',6,'main',6);NOW=5000;s2.S.tick();s2.S.roundClear();NOW=10000;s2.S.tick();check(s2.S.roundClear()==='success'&&s2.res.join()==='success','[순간] 마지막 라운드 성공 → 성공 1번');
 check(s2.S.roundClear()===null&&s2.res.length===1,'[순간] 결과 뒤 입력 무시')}
{// 색깔: 기억 단계 길이 = 점등 일정, 라운드마다 길이 증가
 const {S,p,res}=sess('mg2:colorsequence',7,'power',7);const q=p.q;check(S.memMs===MM.csDuration(q,4),'[색깔] 1라운드 점등 시간 = 4개 일정');
 NOW=S.memEnd;S.tick();S.roundClear();check(S.memMs===MM.csDuration(q,5),'[색깔] 2라운드 점등 시간 = 5개 (라운드별 기억 시간 변경)');
 NOW=S.memEnd;S.tick();check(S.answerWrong()==='retry'&&S.memMs===MM.csDuration(q,5)&&S.round===2,'[색깔] 첫 오답: 같은 길이로 다시 점등');
 NOW=S.memEnd;S.tick();S.roundClear();check(S.round===3&&S.memMs===MM.csDuration(q,6),'[색깔] 다음 라운드 6개');
 NOW=S.memEnd;S.tick();S.answerWrong();check(res.join()==='fail','[색깔] 두 번째 오답 실패')}
{// 엔진: 제한 시간 있는 게임에서 기억 단계 동안 풀이 시간 멈춤, 테스트 시간 배율
 M.registerFixture('test:m',{time:[10,10,10,10]},{gen:()=>({q:{},a:null,sig:null}),rules:{}});const cf=M.config('test:m',7,'sub');NOW=0;
 const S=M.createSession('test:m',cf,{now,rules:{memorizeMs:({round})=>round*1000,memorizeEach:true,rounds:2}});S.start();NOW=1000;S.tick();check(S.left()===10000,'[엔진] 기억 1초 뒤 풀이 10초 시작');
 NOW=4000;S.roundClear();check(S.phase==='memorize'&&S.memMs===2000&&S.deadline===null,'[엔진] 2라운드 기억 2초 (함수로 라운드별 시간), 풀이 시간 멈춤');NOW=6000;S.tick();check(S.left()===7000,'[엔진] 기억 끝나면 남은 풀이 시간 이어서 (7초)');
 const S2=M.createSession('test:m',cf,{now,rules:{memorizeMs:4000},timeScale:.1});NOW=0;S2.start();check(S2.memMs===400&&S2.memMsConfig===4000,'[엔진] 테스트 시간 배율은 실제 대기만 줄이고 난이도 값(4초)은 그대로');
 const S3=M.createSession('test:m',cf,{now,rules:{memorizeMs:3000}});NOW=0;S3.start();check(S3.giveUp()&&S3.result==='giveup'&&S3.phase==='done','[엔진] 기억 단계 중 포기');
 M.clearFixtures()}

/* ---------- [엔진] prepare: 생성·규칙·이력 일관 처리 ---------- */
{const h={};const o=M.prepare('mg2:cardmatch',7,'main',{hist:h,rng:RNG.seeded(9)});check(h['mg2:cardmatch'].length===1&&h.__mg2.last==='mg2:cardmatch'&&o.rules.attempts===9,'prepare 성공: 문제 서명·직전 게임 기록');
 const m=M.implOf('mg2:colorsequence'),keep=m.rules;m.rules=()=>{throw new Error('rules boom')};const h2={__mg2:{last:'mg2:pattern'}};let e1=null;
 try{M.prepare('mg2:colorsequence',8,'sub',{hist:h2,rng:RNG.seeded(1)})}catch(e){e1=e}m.rules=keep;
 check(e1&&e1.stage==='rules'&&!('mg2:colorsequence' in h2)&&h2.__mg2.last==='mg2:pattern','규칙 조회 실패: 오류(stage=rules), 출제 이력·직전 게임 그대로');
 const g=m.gen;m.gen=()=>null;let e2=null;const h3={};try{M.prepare('mg2:colorsequence',8,'sub',{hist:h3})}catch(e){e2=e}m.gen=g;
 check(e2&&e2.stage==='problem'&&!Object.keys(h3).length,'문제 생성 실패: 오류(stage=problem), 이력 그대로')}
/* ---------- [경계] 비정상 난수: 고정값·반복값에서도 멈추지 않고, 재도전 판은 처음 판과 다르다 (Phase 27.5-4 보완) ---------- */
{const mk={zero:()=>()=>0,max:()=>()=>0.9999999999,half:()=>()=>0.5,rep2:()=>{let i=0;return ()=>[0.1,0.7][i++%2]},rep3:()=>{let i=0;return ()=>[0.2,0.5,0.8][i++%3]}};
 for(const id of ['mg2:instantmemory','mg2:colorsequence']){const bad=[];let slow=0;
  for(const [nm,f] of Object.entries(mk))for(const a of A)for(const t of T){const cf=M.config(id,a,t),t0=Date.now(),p=MM.MODS[id].gen(cf,f());if(Date.now()-t0>100)slow++;
   if(!p){bad.push(`${nm}/${a}/${t}:null`);continue}p.cfg=cf;if(!MM.MODS[id].valid(p))bad.push(`${nm}/${a}/${t}:invalid`);
   const diff=id==='mg2:instantmemory'?p.q.rounds.every(([x,y])=>J(x)!==J(y)):p.q.retry.every((r2,k)=>J(r2)!==J(MM.csSeqFor(p.q,k,-1)));if(!diff)bad.push(`${nm}/${a}/${t}:same`);
   // 확정 난이도 그대로: 라운드별 개수·길이
   const lens=id==='mg2:instantmemory'?p.q.rounds.map(x=>x[1].length):p.q.retry.map(x=>x.length),want=id==='mg2:instantmemory'?cf.params.counts:cf.params.lens;if(J(lens)!==J(want))bad.push(`${nm}/${a}/${t}:len`)}
  check(!bad.length&&!slow,`${id} 고정·반복 난수 5종 × 20조합: 무한 반복 없음, 재도전 판 다름, 확정 개수 그대로 ${bad.slice(0,3).join(' ')}`)}
 // 검증 함수도 같은 판을 거른다
 {const cf=M.config('mg2:instantmemory',8,'main'),p=MM.MODS['mg2:instantmemory'].gen(cf,RNG.seeded(3));p.cfg=cf;p.q.rounds[0][1]=p.q.rounds[0][0].slice();check(!MM.MODS['mg2:instantmemory'].valid(p),'순간기억력 검증: 재도전 판이 처음 판과 같으면 무효')}
 {const cf=M.config('mg2:colorsequence',8,'main'),p=MM.MODS['mg2:colorsequence'].gen(cf,RNG.seeded(3));p.cfg=cf;p.q.retry[0]=MM.csSeqFor(p.q,0,-1);check(!MM.MODS['mg2:colorsequence'].valid(p),'색깔 누르기 검증: 재도전 순서가 원래 순서와 같으면 무효')}}
console.log(`  [생성기] ${gen}개`);
done('rpg2-mg2-memory');
