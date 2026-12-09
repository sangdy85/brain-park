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
const {int,pick,shuffle}=RNG;
const TI={sub:0,main:1,power:2,ult:3};

/* =====================================================================
   6. 카드 짝맞추기 (지시서 5)
   ===================================================================== */
const CM_AGE={6:{base:8,mat:'animal'},7:{base:7,mat:'mixed'},8:{base:6,mat:'colorShape'},9:{base:5,mat:'similar'},10:{base:4,mat:'complex'}};
const CM_T={cards:[4,8,12,16],pairs:[2,4,6,8],grid:[[2,2],[4,2],[4,3],[4,4]],attempts:[4,9,15,22],add:[0,1,2,3]};
const CM_FLIPBACK_MS=1000;   // 틀린 두 장을 다시 뒤집기까지 (지시서: 1초)
const ANIMALS=['🐶','🐱','🐰','🐻','🐸','🐵','🐷','🐔','🦁','🐘'];
const MIXED=['🐶','🍎','🚗','🐟','🍌','⚽','🎈','🍇','🐢','⏰','🍓','✏️'];
const CM_COLORS=['red','blue','green','yellow','purple','orange'];
const CM_SHAPES=['circle','square','triangle','star','heart','diamond'];
const SIMILAR=[['square','diamond'],['circle','heart'],['triangle','arrow']];
function cardmatchParams(A,T){const i=TI[T],a=CM_AGE[A];return {cards:CM_T.cards[i],pairs:CM_T.pairs[i],cols:CM_T.grid[i][0],rows:CM_T.grid[i][1],attempts:CM_T.attempts[i],
 revealSec:a.base+CM_T.add[i],baseSec:a.base,addSec:CM_T.add[i],material:a.mat,flipBackMs:CM_FLIPBACK_MS}}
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
 return {q:{cols:P.cols,rows:P.rows,kinds,deck,revealMs:P.revealSec*1000,attempts:P.attempts},a:null,sig:'card|'+deck.map(i=>cardKey(kinds[i])).join(',')}}
function validCardmatch(p){const P=p.cfg.params,q=p.q;if(q.deck.length!==P.cards||q.kinds.length!==P.pairs||q.cols*q.rows!==P.cards)return false;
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
const IM_N={6:[[2],[2,3],[2,3,4],[3,4,5]],7:[[3],[3,4],[4,5,6],[6,7,8]],8:[[4],[4,5],[6,7,8],[7,8,9]],9:[[5],[5,6],[7,8,9],[8,9,10]],10:[[5],[6,7],[7,8,9],[9,10,11]]};
const IM_BASE={6:5,7:4.5,8:4,9:3.5,10:3};   // 기본 기억 시간(초)
const IM_T={grid:[4,5,5,6],rounds:[1,2,3,3],adj:[-1,0,1,2],lives:2};
function instantParams(A,T){const i=TI[T];return {grid:IM_T.grid[i],rounds:IM_T.rounds[i],counts:IM_N[A][i].slice(),memSec:IM_BASE[A]+IM_T.adj[i],baseSec:IM_BASE[A],adjSec:IM_T.adj[i],lives:IM_T.lives}}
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
const CS_AGE={6:{colors:3,on:1000,gap:400},7:{colors:4,on:800,gap:350},8:{colors:4,on:700,gap:300},9:{colors:5,on:600,gap:250},10:{colors:6,on:500,gap:200}};
// 확정 기억 순서 길이 (라운드별)
const CS_LEN={6:[[2],[3,4],[3,4,5],[4,5,6]],7:[[3],[4,5],[4,5,6],[5,6,7]],8:[[3],[5,6],[6,7,8],[7,8,9]],9:[[4],[6,7],[7,8,9],[8,9,10]],10:[[5],[7,8],[8,9,10],[9,10,11]]};
const CS_T={adj:[-1,0,1,2],rounds:[1,2,3,3],lives:2};
const CS_LEAD=600,CS_TAIL=300;   // 점등 시작 전 준비, 마지막 점등 뒤 여유 (ms)
// 색마다 고유 도형과 음 (색만으로 구분하지 않음)
const CS_COLORS=[{c:'red',s:'circle',n:'빨강'},{c:'blue',s:'square',n:'파랑'},{c:'green',s:'triangle',n:'초록'},{c:'yellow',s:'star',n:'노랑'},{c:'purple',s:'diamond',n:'보라'},{c:'orange',s:'heart',n:'주황'}];
function colorseqParams(A,T){const i=TI[T],a=CS_AGE[A],colors=Math.max(3,Math.min(6,a.colors+CS_T.adj[i]));
 return {colors,baseColors:a.colors,onMs:a.on,gapMs:a.gap,rounds:CS_T.rounds[i],lens:CS_LEN[A][i].slice(),step:1,lives:CS_T.lives}}
const csSeq=(n,k,r)=>Array.from({length:n},()=>int(r,0,k-1));
/* base: 1라운드 순서, add[k]: k+1 라운드로 갈 때 붙일 색, retry[k]: k 라운드 재도전용 새 순서(같은 길이) */
function genColorseq(cf,r){const P=cf.params,k=P.colors;if(P.lens.length!==P.rounds)return null;
 const base=csSeq(P.lens[0],k,r),add=P.lens.slice(1).map(()=>int(r,0,k-1));
 // 재도전 순서: 그 라운드의 원래 순서와 다른 새 순서 (같은 길이)
 const orig=P.lens.map((n,j)=>{let s2=base.slice();for(let i=1;i<=j;i++)s2=s2.concat([add[i-1]]);return s2.join()});
 // 시도 횟수 상한. 상한에 닿으면 원래 순서의 마지막 색을 다음 색으로 바꾼 순서(결정적, 길이 같음, 원래와 다름)
 const retry=P.lens.map((n,j)=>{for(let t=0;t<RETRY_TRIES;t++){const s2=csSeq(n,k,r);if(s2.join()!==orig[j])return s2}
  const s2=orig[j].split(',').map(Number);s2[n-1]=(s2[n-1]+1)%k;return s2});
 return {q:{colors:k,onMs:P.onMs,gapMs:P.gapMs,lens:P.lens,base,add,retry},a:null,sig:'cs|'+base.join('')+'|'+add.join('')}}
/* 라운드 k(0부터)의 순서. retryRound: 재도전한 라운드(없으면 -1). 재도전한 라운드부터는 새 순서에 이어 붙인다 */
function csSeqFor(q,k,retryRound){let s=q.base.slice();for(let j=0;j<=k;j++){if(j>0)s=s.concat([q.add[j-1]]);if(retryRound===j)s=q.retry[j].slice()}return s}
function validColorseq(p){const P=p.cfg.params,q=p.q;if(q.base.length!==P.lens[0]||q.add.length!==P.rounds-1||q.retry.length!==P.rounds)return false;
 if(![...q.base,...q.add,...q.retry.flat()].every(c=>c>=0&&c<P.colors))return false;
 for(let k=0;k<P.rounds;k++)if(q.retry[k].join()===csSeqFor(q,k,-1).join())return false;
 for(let k=0;k<P.rounds;k++)for(const rr of [-1,...Array.from({length:k+1},(_,j)=>j)])if(csSeqFor(q,k,rr).length!==P.lens[k])return false;return true}
/* 점등 일정: i번째 점등 시작 = LEAD + i × (점등 + 소등). 전체 길이 = 기억 단계 길이 */
const csSchedule=(q,len)=>Array.from({length:len},(_,i)=>({at:CS_LEAD+i*(q.onMs+q.gapMs),on:q.onMs}));
const csDuration=(q,len)=>CS_LEAD+len*q.onMs+(len-1)*q.gapMs+CS_TAIL;
function checkColorseq(p,k,retryRound,taps){const s=csSeqFor(p.q,k,retryRound);return Array.isArray(taps)&&taps.length===s.length&&taps.every((c,i)=>c===s[i])}

/* ---------- 등록 ---------- */
const MODS={
 'mg2:cardmatch':{params:cardmatchParams,gen:genCardmatch,valid:validCardmatch,check:checkCardmatch,
  rules:cf=>({submit:'auto',memorizeMs:cf.params.revealSec*1000,attempts:cf.params.attempts,goal:cf.params.pairs,scoreLabel:'짝',memLabel:'카드 외우기',memIntro:`카드 공개 ${cf.params.revealSec}초`}),
  how:'카드를 외운 뒤 같은 그림 두 장씩 찾아요.',help:'처음에 모든 카드가 잠깐 보여요. 카드가 뒤집히면 두 장씩 눌러 같은 그림을 찾아요. 두 장을 열 때마다 비교 기회가 하나 줄어요. 다르면 1초 뒤 다시 뒤집혀요. 모든 짝을 찾으면 성공!'},
 'mg2:instantmemory':{params:instantParams,gen:genInstant,valid:validInstant,check:checkInstant,
  rules:cf=>({submit:'auto',memorizeMs:cf.params.memSec*1000,memorizeEach:true,retryMemorize:true,lives:cf.params.lives,rounds:cf.params.rounds,memLabel:'숫자 외우기',memIntro:`숫자 기억 ${cf.params.memSec}초`}),
  how:'숫자 자리를 외우고 1부터 순서대로 눌러요.',help:'숫자가 잠깐 보였다가 사라져요. 숫자가 있던 칸을 1, 2, 3… 순서대로 눌러요. 다 외웠으면 바로 1을 눌러도 돼요. 한 번 틀리면 새 자리로 다시 해요. 두 번 틀리면 실패!'},
 'mg2:colorsequence':{params:colorseqParams,gen:genColorseq,valid:validColorseq,check:checkColorseq,
  rules:(cf,p)=>({submit:'auto',memorizeMs:({round})=>csDuration(p.q,p.q.lens[round-1]),memorizeEach:true,retryMemorize:true,lives:cf.params.lives,rounds:cf.params.rounds,memLabel:'잘 보기',memIntro:`색 ${cf.params.colors}개 · ${cf.params.lens[0]}번부터`}),
  how:'불이 켜진 순서대로 색깔을 눌러요.',help:'색 버튼에 차례로 불이 켜져요. 불이 다 꺼지면 같은 순서로 눌러요. 같은 색이 연달아 켜질 수도 있어요. 맞히면 다음 라운드에 하나가 더 붙어요. 한 번 틀리면 새 순서로 다시 해요. 두 번 틀리면 실패!'}};
Object.entries(MODS).forEach(([id,m])=>{if(!M.isImplemented(id))M.register(id,m)});

const API={MODS,CM_AGE,CM_T,CM_FLIPBACK_MS,cardKey,cardSame,IM_N,IM_BASE,IM_T,imLayoutFor,CS_AGE,CS_LEN,CS_T,CS_COLORS,CS_LEAD,CS_TAIL,csSeqFor,csSchedule,csDuration};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MG2M=API;
})(typeof window!=='undefined'?window:globalThis);
