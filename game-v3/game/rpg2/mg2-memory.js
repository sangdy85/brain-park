/* 두뇌 RPG (Phase 27.5-3) · 기억력 미니게임 3종의 순수 로직 (난이도표·문제 생성·검증·판정)
   카드 짝맞추기(mg2:cardmatch) · 순간기억력(mg2:instantmemory) · 색깔 누르기(mg2:colorsequence)
   - 세 게임 모두 풀이 제한 시간 없음. 카드 공개 시간 / 숫자 기억 시간 / 색깔 점등 시간만 따로 쓴다.
   - 상태 흐름(안내 → 기억 → 입력 → 라운드 성공 → 다음 기억 …)은 공통 엔진(mg2-core createSession)이 맡고,
     여기서는 라운드마다 외울 대상(카드 배치·숫자 위치·색 순서)만 만든다. 재도전용 새 대상도 문제에 미리 들어 있다 (같은 씨앗이면 같은 판).
   - 화면은 rpg2/mg2-memory-views.js 가 각 모듈의 view 로 붙인다. 이 파일은 Node 테스트에서 그대로 쓴다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const M=isNode?require('./mg2-core.js'):root.BP2.MG2;
const PROF=isNode?require('./mg2-profiles.js'):root.BP2.MG2PROF;   // 2026-12-15 최종 난이도표 (300 프로필)
const PROFP=(id,A,T)=>PROF.get(id,A,T).params;
const {int,pick,shuffle}=RNG;
const TI={sub:0,main:1,power:2,ult:3};

/* =====================================================================
   6. 카드 짝맞추기 (지시서 5)
   ===================================================================== */
/* 2026-12-15: 카드 수·최초 공개·오답 기회·오답 카드 공개 시간·소재 = 프로필 값. 정답은 기회 차감 없음, 오답 기회가 0 이 되는 오답에서 실패 */
const CM_MAT={'동물':'animal','다양한 사물':'mixed','색상·도형':'colorShape','유사 도형·색상':'similar','색상·도형·방향':'complex'};
// 배치 (시험 초기 제안): 14장은 4×4 슬롯 중 2칸 비활성
const CM_GRID={4:[2,2],6:[3,2],8:[4,2],10:[5,2],12:[4,3],14:[4,4],16:[4,4]};
const CM_FLIPBACK_MS=1000;   // (이전 값, 참고용) — 지금은 나이별 flipBackSec
const ANIMALS=['🐶','🐱','🐰','🐻','🐸','🐵','🐷','🐔','🦁','🐘'];
const MIXED=['🐶','🍎','🚗','🐟','🍌','⚽','🎈','🍇','🐢','⏰','🍓','✏️'];
const CM_COLORS=['red','blue','green','yellow','purple','orange'];
const CM_SHAPES=['circle','square','triangle','star','heart','diamond'];
const SIMILAR=[['square','diamond'],['circle','heart'],['triangle','arrow']];
function cardmatchParams(A,T){const x=PROFP('cardmatch',A,T),g=CM_GRID[x.cards];return {cards:x.cards,pairs:x.cards/2,cols:g[0],rows:g[1],slots:g[0]*g[1],wrongBudget:x.wrongBudget,
 revealSec:x.revealSec,material:CM_MAT[x.material],materialName:x.material,flipBackMs:Math.round(x.flipBackSec*1000)}}
const cardKey=k=>k.e!=null?k.e:[k.s,k.c,k.r||0].join('/');
/* 나이별 카드 소재: 짝 수만큼 서로 다른 종류를 고른다 */
function cardKinds(P,r){const n=P.pairs;
 if(P.material==='animal')return shuffle(r,ANIMALS).slice(0,n).map(e=>({e}));
 if(P.material==='mixed')return shuffle(r,MIXED).slice(0,n).map(e=>({e}));
 if(P.material==='colorShape'){const all=[];CM_SHAPES.forEach(s=>CM_COLORS.forEach(c=>all.push({s,c})));
  // 8세: 짝이 6쌍 이하면 도형과 색이 모두 다르게 (색·도형 둘 다 보고 구분), 더 많으면 겹치지 않는 조합으로 채움
  const out=[],us=new Set(),uc=new Set();for(const k of shuffle(r,all)){if(out.length>=n)break;if(n<=6&&(us.has(k.s)||uc.has(k.c)))continue;out.push(k);us.add(k.s);uc.add(k.c)}
  for(const k of shuffle(r,all)){if(out.length>=n)break;if(!out.some(o=>cardKey(o)===cardKey(k)))out.push(k)}return out}
 if(P.material==='similar'){// 비슷한 도형 두 가지 × 다른 색
  const g=pick(r,SIMILAR),all=[];g.forEach(s=>CM_COLORS.forEach(c=>all.push({s,c})));return shuffle(r,all).slice(0,n)}
 // complex: 색·도형·방향 (화살표·세모 × 색 × 4방향)
 const all=[];['arrow','triangle'].forEach(s=>CM_COLORS.slice(0,4).forEach(c=>[0,1,2,3].forEach(rr=>all.push({s,c,r:rr}))));return shuffle(r,all).slice(0,n)}
function genCardmatch(cf,r){const P=cf.params,kinds=cardKinds(P,r);if(kinds.length!==P.pairs)return null;
 const deck=shuffle(r,kinds.flatMap((k,i)=>[i,i]));
 // 비활성 슬롯: 14장이면 4×4 의 가운데 아랫줄 두 칸이 아니라 마지막 줄 양 끝 (카드가 가운데로 모여 보이게)
 const off=P.slots-P.cards===2?[P.slots-P.cols,P.slots-1]:[];
 return {q:{cols:P.cols,rows:P.rows,kinds,deck,off,revealMs:P.revealSec*1000,wrongBudget:P.wrongBudget,flipBackMs:P.flipBackMs},a:null,sig:'card|'+deck.map(i=>cardKey(kinds[i])).join(',')}}
function validCardmatch(p){const P=p.cfg.params,q=p.q;if(q.deck.length!==P.cards||q.kinds.length!==P.pairs||q.cols*q.rows-(q.off||[]).length!==P.cards)return false;
 const cnt=new Map();q.deck.forEach(i=>cnt.set(i,(cnt.get(i)||0)+1));if(cnt.size!==P.pairs||[...cnt.values()].some(v=>v!==2))return false;
 return new Set(q.kinds.map(cardKey)).size===P.pairs}
/* 판정: 맞춘 짝(카드 자리 두 개씩)이 모두 같은 그림이고, 모든 짝을 맞췄는가 */
function checkCardmatch(p,pairs){if(!Array.isArray(pairs)||pairs.length!==p.q.kinds.length)return false;const used=new Set();
 for(const [x,y] of pairs){if(x===y||used.has(x)||used.has(y)||p.q.deck[x]==null||p.q.deck[x]!==p.q.deck[y])return false;used.add(x);used.add(y)}return true}
/* 한 번 비교 (화면·테스트 공용): 같은 그림인지 */
const cardSame=(q,x,y)=>x!==y&&q.deck[x]!=null&&q.deck[x]===q.deck[y];

/* =====================================================================
   9. 순간기억력 (지시서 6)
   ===================================================================== */
// 확정 숫자 개수 (사용자 수정 확정값, 보정 공식 없음): [보조, 주, 강화, 필살기] → 라운드별 숫자 개수
/* 2026-12-15: 판 한 변·숫자 수·공개 시간·1라운드·전체 도전(보조·주·강화 1, 필살기 2) = 프로필 값. 숫자 1 조기 종료 없음 */
function instantParams(A,T){const x=PROFP('instantmemory',A,T);return {grid:x.grid,rounds:x.rounds,counts:[x.count],memSec:x.memSec,lives:x.attempts}}
/* 숫자 배치: 칸 번호(0 ~ grid²-1) 목록, k번째가 숫자 k+1 의 자리. 라운드마다 [처음, 재도전용] 두 판 */
const RETRY_TRIES=64;   // 재도전 판(처음 판과 달라야 함)을 뽑는 최대 시도 횟수
const imLayout=(n,g,r)=>shuffle(r,Array.from({length:g*g},(_,i)=>i)).slice(0,n);
function genInstant(cf,r){const P=cf.params;if(P.counts.length!==P.rounds)return null;
 // 재도전 판은 처음 판과 다른 자리 (같은 판이 다시 나오지 않게)
 // 비정상 난수(고정값·반복값)에도 멈추지 않게 시도 횟수 상한. 상한에 닿으면 처음 판의 칸을 한 칸씩 민 판(결정적, 모든 숫자 자리가 달라짐)
 const rounds=P.counts.map(n=>{const a=imLayout(n,P.grid,r);let b=null;for(let t=0;t<RETRY_TRIES;t++){const c=imLayout(n,P.grid,r);if(c.join()!==a.join()){b=c;break}}
  if(!b)b=a.map(c=>(c+1)%(P.grid*P.grid));return [a,b]});
 return {q:{grid:P.grid,counts:P.counts,rounds,memMs:P.memSec*1000},a:null,sig:'im|'+rounds.map(x=>x[0].join('.')).join('/')}}
function validInstant(p){const P=p.cfg.params,q=p.q;if(q.rounds.length!==P.rounds)return false;
 return q.rounds.every((pair,k)=>pair[0].join()!==pair[1].join()&&pair.every(l=>l.length===P.counts[k]&&new Set(l).size===l.length&&l.every(c=>c>=0&&c<P.grid*P.grid)))}
/* 라운드 k(0부터)의 배치: 그 라운드에서 재도전했으면 두 번째 판 */
const imLayoutFor=(q,k,retried)=>q.rounds[k][retried?1:0];
/* 판정: 누른 칸 순서가 1 → N 의 자리와 같은가 */
function checkInstant(p,k,retried,taps){const l=imLayoutFor(p.q,k,retried);return Array.isArray(taps)&&taps.length===l.length&&taps.every((c,i)=>c===l[i])}

/* =====================================================================
   14. 색깔 누르기 (지시서 7)
   ===================================================================== */
/* 2026-12-15: 색 수·라운드별 길이(누적)·점등/간격·같은 색 최대 연속·라운드 수·전체 도전 1회(첫 오답 즉시 실패) = 프로필 값 */
const CS_LEAD=600,CS_TAIL=300;   // 점등 시작 전 준비, 마지막 점등 뒤 여유 (ms)
// 색마다 고유 도형과 음 (색만으로 구분하지 않음). 음높이: 빨강 원 262Hz · 파랑 사각형 330 · 초록 삼각형 392 · 노랑 별 523 · 보라 마름모 659 · 주황 하트 784
const CS_COLORS=[{c:'red',s:'circle',n:'빨강',hz:262},{c:'blue',s:'square',n:'파랑',hz:330},{c:'green',s:'triangle',n:'초록',hz:392},{c:'yellow',s:'star',n:'노랑',hz:523},{c:'purple',s:'diamond',n:'보라',hz:659},{c:'orange',s:'heart',n:'주황',hz:784}];
function colorseqParams(A,T){const x=PROFP('colorsequence',A,T);
 return {colors:x.colors,onMs:Math.round(x.onSec*1000),gapMs:Math.round(x.gapSec*1000),rounds:x.rounds,lens:x.lengths.slice(),step:1,lives:x.attempts,maxRun:x.maxConsecutive}}
// 같은 색 연속 길이 (앞 순서 prev 끝과 이어서 센다)
const runOk=(s,max)=>{let run=1;for(let i=1;i<s.length;i++){run=s[i]===s[i-1]?run+1:1;if(run>max)return false}return true};
function csSeq(n,k,r,max,prev){const s=(prev||[]).slice(),start=s.length;for(let i=0;i<n;i++){let c,g=0;do{c=int(r,0,k-1);g++}while(g<50&&!runOk(s.concat([c]),max||n));s.push(c)}return s.slice(start)}
/* base: 1라운드 순서, add[k]: k+1 라운드로 갈 때 붙일 색, retry[k]: k 라운드 재도전용 새 순서(같은 길이) */
function genColorseq(cf,r){const P=cf.params,k=P.colors;if(P.lens.length!==P.rounds)return null;
 // 다음 라운드는 앞 순서 그대로 + 새 색 1개. 같은 색 연속 제한은 기본 순서와 라운드 경계 모두에 적용
 const base=csSeq(P.lens[0],k,r,P.maxRun),add=[];let cur=base.slice();for(let j=1;j<P.rounds;j++){const c=csSeq(1,k,r,P.maxRun,cur)[0];add.push(c);cur.push(c)}
 // 재도전 순서: 그 라운드의 원래 순서와 다른 새 순서 (같은 길이)
 const orig=P.lens.map((n,j)=>{let s2=base.slice();for(let i=1;i<=j;i++)s2=s2.concat([add[i-1]]);return s2.join()});
 // 시도 횟수 상한. 상한에 닿으면 원래 순서의 마지막 색을 다음 색으로 바꾼 순서(결정적, 길이 같음, 원래와 다름)
 const retry=P.lens.map((n,j)=>{for(let t=0;t<RETRY_TRIES;t++){const s2=csSeq(n,k,r,P.maxRun);if(s2.join()!==orig[j])return s2}
  const s2=orig[j].split(',').map(Number);s2[n-1]=(s2[n-1]+1)%k;return s2});
 return {q:{colors:k,onMs:P.onMs,gapMs:P.gapMs,lens:P.lens,base,add,retry},a:null,sig:'cs|'+base.join('')+'|'+add.join('')}}
/* 라운드 k(0부터)의 순서. retryRound: 재도전한 라운드(없으면 -1). 재도전한 라운드부터는 새 순서에 이어 붙인다 */
function csSeqFor(q,k,retryRound){let s=q.base.slice();for(let j=0;j<=k;j++){if(j>0)s=s.concat([q.add[j-1]]);if(retryRound===j)s=q.retry[j].slice()}return s}
function validColorseq(p){const P=p.cfg.params,q=p.q;if(q.base.length!==P.lens[0]||q.add.length!==P.rounds-1||q.retry.length!==P.rounds)return false;
 if(![...q.base,...q.add,...q.retry.flat()].every(c=>c>=0&&c<P.colors))return false;
 for(let k=0;k<P.rounds;k++)if(q.retry[k].join()===csSeqFor(q,k,-1).join())return false;
 for(let k=0;k<P.rounds;k++)for(const rr of [-1,...Array.from({length:k+1},(_,j)=>j)])if(csSeqFor(q,k,rr).length!==P.lens[k])return false;
 for(let k=0;k<P.rounds;k++)if(!runOk(csSeqFor(q,k,-1),P.maxRun))return false;   // 같은 색 최대 연속 (라운드 경계 포함)
 return true}
/* 점등 일정: i번째 점등 시작 = LEAD + i × (점등 + 소등). 전체 길이 = 기억 단계 길이 */
const csSchedule=(q,len)=>Array.from({length:len},(_,i)=>({at:CS_LEAD+i*(q.onMs+q.gapMs),on:q.onMs}));
const csDuration=(q,len)=>CS_LEAD+len*q.onMs+(len-1)*q.gapMs+CS_TAIL;
function checkColorseq(p,k,retryRound,taps){const s=csSeqFor(p.q,k,retryRound);return Array.isArray(taps)&&taps.length===s.length&&taps.every((c,i)=>c===s[i])}

/* ---------- 등록 ---------- */
const MODS={
 'mg2:cardmatch':{params:cardmatchParams,gen:genCardmatch,valid:validCardmatch,check:checkCardmatch,
  rules:cf=>({submit:'auto',memorizeMs:cf.params.revealSec*1000,earlyEnd:true,wrongBudget:cf.params.wrongBudget,goal:cf.params.pairs,scoreLabel:'짝',memLabel:'카드 외우기',memIntro:`카드 공개 ${cf.params.revealSec}초`}),
  how:'카드를 외운 뒤 같은 그림 두 장씩 찾아요.',help:'처음에 모든 카드가 잠깐 보여요. 다 외웠으면 "다 외웠어요"를 눌러 바로 시작해도 돼요. 카드가 뒤집히면 두 장씩 눌러 같은 그림을 찾아요. 맞히면 기회가 줄지 않아요. 틀리면 오답 기회가 하나 줄고, 두 장이 잠깐 보였다가 다시 뒤집혀요. 오답 기회를 다 쓰면 실패, 모든 짝을 찾으면 성공!'},
 'mg2:instantmemory':{params:instantParams,gen:genInstant,valid:validInstant,check:checkInstant,
  rules:cf=>({submit:'auto',memorizeMs:cf.params.memSec*1000,memorizeEach:true,retryMemorize:true,lives:cf.params.lives,rounds:cf.params.rounds,memLabel:'숫자 외우기',memIntro:`숫자 기억 ${cf.params.memSec}초`}),
  how:'숫자 자리를 외우고 1부터 순서대로 눌러요.',help:'숫자가 잠깐 보였다가 모두 사라져요. 숫자가 있던 칸을 1, 2, 3… 순서대로 눌러요. 숫자가 없던 칸을 누르거나 순서가 틀리면 오답이에요. 보조·주·강화는 한 번 틀리면 실패, 필살기는 한 번 틀리면 새 자리로 한 번 더 할 수 있어요.'},
 'mg2:colorsequence':{params:colorseqParams,gen:genColorseq,valid:validColorseq,check:checkColorseq,
  rules:(cf,p)=>({submit:'auto',memorizeMs:({round})=>csDuration(p.q,p.q.lens[round-1]),memorizeEach:true,retryMemorize:false,lives:cf.params.lives,rounds:cf.params.rounds,memLabel:'잘 보기',memIntro:`색 ${cf.params.colors}개 · ${cf.params.lens.join('→')}개`}),
  how:'불이 켜진 순서대로 색깔을 눌러요. 한 번 틀리면 실패!',help:'색 버튼에 차례로 불이 켜져요. 불이 다 꺼지면 같은 순서로 처음부터 눌러요. 같은 색이 연달아 켜질 수도 있어요. 라운드가 더 있으면 앞 순서 그대로에 색이 하나 더 붙고, 처음부터 다시 보여 줘요. 한 번이라도 틀리면 바로 실패예요.'}};
Object.entries(MODS).forEach(([id,m])=>{if(!M.isImplemented(id))M.register(id,m)});

const API={MODS,CM_MAT,CM_GRID,CM_FLIPBACK_MS,cardKey,cardSame,imLayoutFor,runOk,CS_COLORS,CS_LEAD,CS_TAIL,csSeqFor,csSchedule,csDuration};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MG2M=API;
})(typeof window!=='undefined'?window:globalThis);
