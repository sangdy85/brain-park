/* 두뇌 RPG 리뉴얼 (Phase 25) · 스킬 발동 미니게임 8종: 규칙 기반 문제 생성 · 정답 검사 · 검증 · 출제 이력
   - 화면과 분리된 순수 로직이다 (Node 테스트에서 그대로 쓴다). 화면은 rpg2/minigame-ui.js.
   - 문제(내용)와 정답을 분리한다: problem.q 는 화면에 보여 줄 내용, problem.a 는 정답(검사용).
   - 모든 문제는 sig(서명)를 가진다: 보기 순서만 다른 같은 문제는 같은 서명이 되도록 정규화한다.
   - 생성 → validate() 통과한 문제만 낸다. 실패하면 다시 만든다. 최근 서명과 겹치면 다시 만든다.
   - 나이: 6,7,8,9 그리고 10 = "10세 이상". 6 미만은 6, 10 초과는 10으로 본다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const D=isNode?require('./data.js'):root.BP2.DATA;
const RU=isNode?require('./rules.js'):root.BP2.RULES;
const SH=isNode?require('../learn/games/shapes-solver.js'):root.SHAPES_CORE;   // 기존 도형 게임 엔진
const {int,pick,shuffle,chance}=RNG;
const ageKey=a=>Math.max(6,Math.min(10,Math.floor(+a||6)));
class PendingError extends Error{constructor(no,msg){super(msg);this.pending=no}}

/* ---------- 제한 시간 (명세 11~19) ----------
   show: 보여 주는 시간(외우기), answer: 답하는 제한 시간. 안내 화면 동안은 시간이 흐르지 않는다 */
function limits(game,age){const A=ageKey(age);
 switch(game){
  case 'memory':return {show:10000,answer:5000};
  case 'numseq':return {show:10000,answer:10000};
  case 'arith':return {show:0,answer:10000};
  case 'pattern':return {show:0,answer:A<=8?15000:10000};
  case 'balance':return {show:0,answer:15000};
  case 'shapefit':return {show:0,answer:30000};
  case 'tangram':return {show:0,answer:30000};
  case 'rulefind':return {show:0,answer:RU.CONFIRMED.rulefindMs[A]};   // Phase 26: 6세 20·7세 18·8세 15·9세 12·10세 이상 10초
 }
 throw new Error('unknown game '+game)}
// 사용자가 할 수 있는 조작(제출) 횟수: 정답 하나를 고르는 게임은 1번
const TRIES={memory:1,numseq:1,arith:1,pattern:1,rulefind:1,balance:Infinity,shapefit:Infinity,tangram:Infinity};

/* ================= 1. 기억력 카드 (명세 12) ================= */
const PICS=['🍎','🍌','🍇','🍓','🍒','🍑','🍍','🥝','🍉','🍋','🐶','🐱','🐰','🦊','🐻','🐼','🐸','🐵','🦁','🐯','🐧','🐷','🚗','🚌','🚀','✈️','⛵','🚲','⭐','🌙','☀️','🌈','🎈','🎁','⚽','🏀','🎸','🥁','🌻','🌵','🍄','🐢','🐙','🦋','🐳','🦖'];
const MEM_N={6:6,7:8,8:10,9:12,10:12};
function genMemory(age,r){const n=MEM_N[ageKey(age)],cards=shuffle(r,PICS).slice(0,n),t=int(r,0,n-1);
 return {q:{cards,target:cards[t]},a:t,sig:'memory|'+cards.join('')+'|'+t}}
function checkMemory(p,i){return Number.isInteger(i)&&i===p.a}
function validMemory(p){const c=p.q.cards;return c.length===MEM_N[p.age]&&c.filter(x=>x===p.q.target).length===1&&c[p.a]===p.q.target}

/* ================= 2. 숫자 순서 기억하기 (명세 13) ================= */
const SEQ_N={6:6,7:7,8:8,9:9,10:10};
function genNumseq(age,r){const n=SEQ_N[ageKey(age)],s=Array.from({length:n},()=>int(r,0,9));
 return {q:{len:n,digits:s},a:s.slice(),sig:'numseq|'+s.join('')}}
function checkNumseq(p,arr){return Array.isArray(arr)&&arr.length===p.a.length&&arr.every((v,i)=>v===p.a[i])}
function validNumseq(p){return p.a.length===SEQ_N[p.age]&&p.a.every(d=>Number.isInteger(d)&&d>=0&&d<=9)}

/* ================= 3. 덧셈·뺄셈 (명세 14) =================
   왼쪽부터 계산. 중간 결과와 답이 음수가 되지 않게 만든다 */
const ARITH={6:{n:2,lo:1,hi:9},7:{n:3,lo:1,hi:9},8:{n:2,lo:10,hi:99},9:{n:3,lo:10,hi:99},10:{n:3,lo:10,hi:999}};
function genArith(age,r){const A=ageKey(age),cfg=ARITH[A];
 for(let k=0;k<200;k++){const nums=[],ops=[];
  for(let i=0;i<cfg.n;i++){// 10세 이상: 두 자리 또는 세 자리 (자리 수를 먼저 고르고 그 범위에서)
   if(A===10){const three=chance(r,.5);nums.push(three?int(r,100,999):int(r,10,99))}else nums.push(int(r,cfg.lo,cfg.hi))}
  for(let i=1;i<cfg.n;i++)ops.push(chance(r,.5)?'+':'-');
  let v=nums[0],ok=true;for(let i=1;i<nums.length;i++){v=ops[i-1]==='+'?v+nums[i]:v-nums[i];if(v<0){ok=false;break}}
  if(!ok)continue;
  if(A===10&&!nums.some(x=>x>=100))continue;   // 예시(125+18+55)처럼 세 자리 수가 적어도 하나
  const text=nums.map((x,i)=>(i?ops[i-1]+' ':'')+x).join(' ');
  return {q:{nums,ops,text},a:v,sig:'arith|'+text}}
 throw new Error('arith gen')}
function evalArith(q){let v=q.nums[0];for(let i=1;i<q.nums.length;i++)v=q.ops[i-1]==='+'?v+q.nums[i]:v-q.nums[i];return v}
function checkArith(p,v){return Number(v)===p.a&&String(v).trim()!==''}
function validArith(p){const A=p.age,cfg=ARITH[A],q=p.q;if(q.nums.length!==cfg.n||q.ops.length!==cfg.n-1)return false;
 const inR=x=>A===10?(x>=10&&x<=999):(x>=cfg.lo&&x<=cfg.hi);if(!q.nums.every(inR))return false;
 let v=q.nums[0];for(let i=1;i<q.nums.length;i++){v=q.ops[i-1]==='+'?v+q.nums[i]:v-q.nums[i];if(v<0)return false}
 return v===p.a&&q.ops.every(o=>o==='+'||o==='-')}

/* ================= 4. 숫자 패턴 맞추기 (명세 15) =================
   규칙 가족(family)으로 만들고, 같은 나이의 모든 규칙 가족으로 빈칸을 풀어 답이 하나뿐인지 검사한다 */
const FAM={
 step:(s,d)=>s.map((_,i)=>s[0]+d*i),
 // 알려진 값만으로 각 규칙 가족이 맞는지 확인하고 빈칸 값을 돌려준다 (안 맞으면 null)
};
function seqFrom(kind,o,n){const out=[];
 for(let i=0;i<n;i++){
  if(kind==='step')out.push(o.s+o.d*i);
  else if(kind==='rep')out.push(o.cyc[i%o.cyc.length]);
  else if(kind==='alt'){out.push(i===0?o.s:out[i-1]+(i%2?o.a:o.b))}
  else if(kind==='grow'){out.push(i===0?o.s:out[i-1]+o.d0+o.dd*(i-1))}
  else if(kind==='geo')out.push(o.s*Math.pow(o.k,i));
 }return out}
// Phase 26 18.4: 6세 +1·단순 반복 / 7세 ±2·±3 / 8세 일정한 간격 / 9세 교차 / 10세 이상 변화하는 증가폭 (증가폭이 커지는 수열·두 배씩)
const PAT_KINDS={6:['step1','rep'],7:['step23'],8:['step'],9:['alt'],10:['grow','geo']};
function genPattern(age,r){const A=ageKey(age);
 for(let t=0;t<300;t++){const kk=pick(r,PAT_KINDS[A]);let kind,o,n=A<=7?5:A===8?6:7;
  if(kk==='step1'){kind='step';o={s:int(r,0,15),d:1}}
  else if(kk==='rep'){kind='rep';const L=int(r,2,3);const pool=shuffle(r,[0,1,2,3,4,5,6,7,8,9]);o={cyc:pool.slice(0,L)};n=L===2?6:7}
  else if(kk==='step23'){kind='step';const d=pick(r,[2,3])*(chance(r,.5)?1:-1);o={s:d>0?int(r,0,12):int(r,-d*(n-1),30),d}}
  else if(kk==='step'){kind='step';let d=int(r,2,9)*(chance(r,.5)?1:-1);o={s:d>0?int(r,0,30):int(r,-d*(n-1),70),d}}
  else if(kk==='alt'){kind='alt';let a=int(r,1,9),b=int(r,1,9)*(A===10||chance(r,.4)?(chance(r,.5)?-1:1):1);if(a===b)continue;if(a+b<=0)continue;o={s:int(r,0,20),a,b}}
  else if(kk==='grow'){kind='grow';o={s:int(r,0,10),d0:int(r,1,4),dd:int(r,1,3)}}
  else if(kk==='geo'){kind='geo';o={s:int(r,1,3),k:2};n=6}
  const seq=seqFrom(kind,o,n);if(seq.some(x=>x<0||x>999))continue;
  // 빈칸 위치: 6~7세는 뒤쪽, 그 위로는 어디든 (규칙을 볼 수 있도록 앞 2칸은 비우지 않음)
  const blank=A<=7?int(r,Math.max(2,n-2),n-1):int(r,2,n-1);
  const shown=seq.map((v,i)=>i===blank?null:v);
  const p={q:{seq:shown,blank,kind},a:seq[blank],rule:{kind,o},sig:'pattern|'+shown.map(v=>v==null?'?':v).join(',')};
  if(patternAnswers(shown,A).size===1)return p}
 throw new Error('pattern gen')}
/* 보이는 칸으로 가능한 규칙 가족을 모두 맞춰 보고, 빈칸 후보 값의 집합을 돌려준다 */
function patternAnswers(shown,A){const out=new Set(),n=shown.length,b=shown.indexOf(null),K=PAT_KINDS[ageKey(A)];
 const fams=new Set();K.forEach(k=>fams.add(k==='step1'||k==='step23'?'step':k));
 // 모든 나이에서 기본 규칙(일정한 증가)도 함께 시험해서, 다른 규칙으로도 풀리면 모호하다고 본다
 fams.add('step');
 const tryFill=f=>{for(let v=-50;v<=1100;v++){const s=shown.slice();s[b]=v;if(f(s))out.add(v)}};
 for(const fam of fams){
  if(fam==='step')tryFill(s=>{const d=s[1]-s[0];return s.every((x,i)=>x===s[0]+d*i)});
  if(fam==='rep')for(let L=2;L<=3;L++)tryFill(s=>s.every((x,i)=>i<L||x===s[i-L])&&new Set(s.slice(0,L)).size===L);
  if(fam==='alt')tryFill(s=>{const a=s[1]-s[0],bb=s[2]-s[1];return a!==bb&&s.every((x,i)=>i===0||x===s[i-1]+(i%2?a:bb))});
  if(fam==='grow')tryFill(s=>{const d0=s[1]-s[0],dd=(s[2]-s[1])-d0;return dd!==0&&s.every((x,i)=>i===0||x===s[i-1]+d0+dd*(i-1))});
  if(fam==='geo')tryFill(s=>s[0]>0&&s[1]%s[0]===0&&s[1]/s[0]>1&&s.every((x,i)=>i===0||x===s[i-1]*(s[1]/s[0])));
 }
 return out}
function checkPattern(p,v){return String(v).trim()!==''&&Number(v)===p.a}
function validPattern(p){const s=p.q.seq.slice();s[p.q.blank]=p.a;const re=seqFrom(p.rule.kind,p.rule.o,s.length);
 return re.every((x,i)=>x===s[i])&&s.every(x=>x>=0&&x<=999)&&patternAnswers(p.q.seq,p.age).size===1&&[...patternAnswers(p.q.seq,p.age)][0]===p.a}

/* ================= 5. 저울 맞추기 (Phase 26 명세 18.5, 주 스킬 미니게임) =================
   무게추마다 한 번만 쓸 수 있다. 목표 무게를 만드는 모든 조합을 정답으로 인정한다.
   합계는 내부에서만 계산하고 화면에는 보이지 않는다 (차이는 저울 기울기로만) */
const BAL={6:{t:[1,9],n:[3,5]},7:{t:[8,15],n:[5,8]},8:{t:[20,30],n:[10,15]},9:{t:[30,50],n:[15,25]},10:{t:[50,100],n:[20,30]}};
function genBalance(age,r){const A=ageKey(age),cfg=BAL[A];
 for(let t=0;t<200;t++){const T=int(r,cfg.t[0],cfg.t[1]),n=int(r,cfg.n[0],cfg.n[1]),maxW=Math.max(9,Math.ceil(T/2));
  // 정답 조합부터: 1~min(n,4)개의 추로 T를 만든다
  const k=Math.min(n,int(r,1,Math.min(4,T)));const sol=[];let left=T;
  for(let i=0;i<k-1;i++){const hi=Math.min(maxW,left-(k-1-i));if(hi<1)break;const w=int(r,1,hi);sol.push(w);left-=w}
  if(left<1||left>maxW)continue;sol.push(left);
  const ws=sol.slice();while(ws.length<n)ws.push(int(r,1,maxW));
  const weights=shuffle(r,ws);
  const p={q:{target:T,weights},a:null,sig:'balance|'+T+'|'+weights.slice().sort((x,y)=>x-y).join(',')};
  if(balanceSolvable(T,weights))return p}
 throw new Error('balance gen')}
function balanceSolvable(T,ws){let can=new Set([0]);for(const w of ws){const nx=new Set(can);can.forEach(s=>{if(s+w<=T)nx.add(s+w)});can=nx}return can.has(T)}
/* 정답 조합 하나 (무게추 번호). 없으면 null — 테스트·검증용 */
function balanceSolution(T,ws){const from=new Map([[0,null]]);ws.forEach((w,i)=>{[...from.keys()].forEach(s=>{const v=s+w;if(v<=T&&!from.has(v))from.set(v,[s,i])})});
 if(!from.has(T))return null;const out=[];let v=T;while(v){const [s,i]=from.get(v);out.push(i);v=s}return out.sort((a,b)=>a-b)}
// 고른 무게추 번호 목록 (같은 번호를 두 번 고를 수 없다)
function checkBalance(p,idx){if(!Array.isArray(idx)||!idx.length)return false;const set=new Set(idx);if(set.size!==idx.length)return false;
 if(!idx.every(i=>Number.isInteger(i)&&i>=0&&i<p.q.weights.length))return false;return idx.reduce((a,i)=>a+p.q.weights[i],0)===p.q.target}
function validBalance(p){const c=BAL[p.age];return !!c&&p.q.target>=c.t[0]&&p.q.target<=c.t[1]&&p.q.weights.length>=c.n[0]&&p.q.weights.length<=c.n[1]&&p.q.weights.every(w=>Number.isInteger(w)&&w>0)&&balanceSolvable(p.q.target,p.q.weights)}

/* ================= 6. 도형 맞추기 (명세 17, 기존 도형 엔진 SHAPES_CORE 사용) =================
   목표 영역(직사각형)을 조각으로 빈틈없이 채운다. 회전·이동만 (뒤집기 없음). 겹침·영역 밖 금지 */
const FIT={6:{w:3,h:2,k:[2,3]},7:{w:3,h:3,k:[3,4]},8:{w:4,h:3,k:[4,5]},9:{w:4,h:4,k:[4,6]},10:{w:5,h:4,k:[5,7]}};
function genShapefit(age,r){const A=ageKey(age),cfg=FIT[A];
 for(let t=0;t<400;t++){const swap=chance(r,.5),W=swap?cfg.h:cfg.w,H=swap?cfg.w:cfg.h,area=W*H,k=int(r,cfg.k[0],cfg.k[1]);
  // 넓이 합이 맞는 조각 묶음을 무작위로 (1칸 조각은 너무 쉬워서 하나까지만)
  const ids=[];let left=area;
  for(let i=0;i<k;i++){const rest=k-1-i;const cand=SH.PIECES.filter(pc=>{const a=pc.cells.length;if(pc.id==='sq'&&ids.includes('sq'))return false;
    return a<=left-rest&&(rest>0||a===left)&&a<=Math.max(W,H)*2&&Math.max(...pc.cells.map(c=>Math.max(c[0],c[1])))<Math.max(W,H)});
   if(!cand.length)break;const pc=pick(r,cand);ids.push(pc.id);left-=pc.cells.length}
  if(ids.length!==k||left!==0)continue;
  const P={W,H,rows:Array.from({length:H},()=>'#'.repeat(W))};
  const res=SH.solve(P,ids,{flip:false,limit:1,maxNodes:2e5});if(!res.sols.length)continue;
  // 처음 보여 줄 방향은 무작위 회전
  const pieces=ids.map(id=>{let c=SH.nrm(SH.PI[id].cells);for(let i=int(r,0,3);i>0;i--)c=SH.rot(c);return {id,cells:c,col:SH.PI[id].c}});
  return {q:{W,H,pieces},a:res.sols[0],sig:'shapefit|'+W+'x'+H+'|'+ids.slice().sort().join(',')}}
 throw new Error('shapefit gen')}
/* placed: [{i, cells:[[x,y]..]}] 놓인 조각들. 규칙: 조각 i는 한 번만, 모양은 회전한 것만, 칸은 영역 안, 서로 안 겹침 */
function fitPlacementOk(p,placed){const {W,H,pieces}=p.q,occ=new Set(),used=new Set();
 for(const pl of placed){if(used.has(pl.i)||!pieces[pl.i])return false;used.add(pl.i);
  const okShape=SH.orients(pieces[pl.i].cells,false).some(o=>SH.key(o)===SH.key(SH.nrm(pl.cells)));if(!okShape)return false;
  for(const [x,y] of pl.cells){if(x<0||y<0||x>=W||y>=H)return false;const k=x+','+y;if(occ.has(k))return false;occ.add(k)}}
 return true}
function checkShapefit(p,placed){if(!fitPlacementOk(p,placed))return false;const n=placed.reduce((a,pl)=>a+pl.cells.length,0);return n===p.q.W*p.q.H&&placed.length===p.q.pieces.length}
function validShapefit(p){const c=FIT[p.age],dimsOk=(p.q.W===c.w&&p.q.H===c.h)||(p.q.W===c.h&&p.q.H===c.w);
 return dimsOk&&p.q.pieces.length>=c.k[0]&&p.q.pieces.length<=c.k[1]&&checkShapefit(p,p.a)}

/* ================= 7. 칠교놀이 (명세 18) =================
   칸 하나를 대각선 두 개로 나눈 삼각형 4개(위0·오른1·아래2·왼3) 격자를 쓴다. 기본 칠교판 7조각이 이 격자에 꼭 맞는다.
   큰 삼각형 2, 중간 삼각형 1, 작은 삼각형 2, 정사각형 1, 평행사변형 1 (넓이 4·4·2·1·1·2·2 = 4×4 칸) */
const TAN_POLY={
 big:[[0,0],[4,0],[2,2]],mid:[[0,0],[2,0],[0,2]],small:[[0,0],[2,0],[1,1]],
 square:[[1,0],[2,1],[1,2],[0,1]],para:[[0,0],[2,0],[3,1],[1,1]]};
const TAN_SET=[{id:'big1',k:'big',n:'큰 삼각형',col:'#ff7a2f'},{id:'big2',k:'big',n:'큰 삼각형',col:'#1d8fef'},{id:'mid',k:'mid',n:'중간 삼각형',col:'#16a463'},
 {id:'small1',k:'small',n:'작은 삼각형',col:'#ffcf4a'},{id:'small2',k:'small',n:'작은 삼각형',col:'#ff4f8b'},{id:'square',k:'square',n:'정사각형',col:'#7b5cff'},{id:'para',k:'para',n:'평행사변형',col:'#00b5ad'}];
const QC=[[.5,1/6],[5/6,.5],[.5,5/6],[1/6,.5]];   // 삼각형 4개의 무게중심 (칸 안 좌표)
function inPoly(px,py,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if(((yi>py)!==(yj>py))&&(px<(xj-xi)*(py-yi)/(yj-yi)+xi))c=!c}return c}
function polyQuarters(poly){const out=[];const mx=Math.max(...poly.map(p=>p[0])),my=Math.max(...poly.map(p=>p[1]));
 for(let y=0;y<my;y++)for(let x=0;x<mx;x++)for(let q=0;q<4;q++)if(inPoly(x+QC[q][0],y+QC[q][1],poly))out.push([x,y,q]);return out}
const TAN_Q=Object.fromEntries(Object.entries(TAN_POLY).map(([k,p])=>[k,polyQuarters(p)]));
const tq=c=>c[0]+','+c[1]+','+c[2];
function tNorm(cs){const mx=Math.min(...cs.map(c=>c[0])),my=Math.min(...cs.map(c=>c[1]));return cs.map(([x,y,q])=>[x-mx,y-my,q]).sort((a,b)=>a[1]-b[1]||a[0]-b[0]||a[2]-b[2])}
const tRot=cs=>tNorm(cs.map(([x,y,q])=>[-y-1,x,(q+1)%4]));                 // 시계 방향 90°
const tFlip=cs=>tNorm(cs.map(([x,y,q])=>[-x-1,y,[0,3,2,1][q]]));           // 좌우 뒤집기
const tKey=cs=>tNorm(cs).map(tq).join(' ');
function tOrients(cs,flip){const out=[],seen=new Set();let a=tNorm(cs);for(let f=0;f<(flip?2:1);f++){for(let r=0;r<4;r++){const k=tKey(a);if(!seen.has(k)){seen.add(k);out.push(a)}a=tRot(a)}a=tFlip(a)}return out}
const canFlip=k=>k==='para';     // 평행사변형만 뒤집기 필요
const TAN={6:{k:[2,3],guide:'all'},7:{k:[3,4],guide:'some'},8:{k:[4,5],guide:'outline'},9:{k:[5,7],guide:'outline'},10:{k:[7,7],guide:'outline',complex:true}};
// 이웃 삼각형 (같은 칸 안의 옆 삼각형 + 옆 칸의 마주 보는 삼각형)
function tNeighbors([x,y,q]){const o=[[x,y,(q+1)%4],[x,y,(q+3)%4]];if(q===0)o.push([x,y-1,2]);if(q===1)o.push([x+1,y,3]);if(q===2)o.push([x,y+1,0]);if(q===3)o.push([x-1,y,1]);return o}
function genTangram(age,r){const A=ageKey(age),cfg=TAN[A];
 for(let t=0;t<200;t++){const k=int(r,cfg.k[0],cfg.k[1]);
  const set=k===7?TAN_SET.slice():shuffle(r,TAN_SET).slice(0,k);
  const occ=new Set(),sol=[];let ok=true;
  for(let i=0;i<set.length;i++){const pc=set[i],ors=tOrients(TAN_Q[pc.k],canFlip(pc.k));
   if(!occ.size){const o=pick(r,ors);const cells=o.map(([x,y,q])=>[x+3,y+3,q]);cells.forEach(c=>occ.add(tq(c)));sol.push({i,cells});continue}
   // 붙일 수 있는 자리 중 맞닿는 면이 많은 곳을 고른다 (모양이 흩어지지 않게)
   const cands=[];const occArr=[...occ].map(s=>s.split(',').map(Number));
   const xs=occArr.map(c=>c[0]),ys=occArr.map(c=>c[1]);
   for(const o of ors)for(let dy=Math.min(...ys)-4;dy<=Math.max(...ys)+1;dy++)for(let dx=Math.min(...xs)-4;dx<=Math.max(...xs)+1;dx++){
    const cells=o.map(([x,y,q])=>[x+dx,y+dy,q]);if(cells.some(c=>occ.has(tq(c))))continue;
    let touch=0;cells.forEach(c=>tNeighbors(c).forEach(nb=>{if(occ.has(tq(nb)))touch++}));if(!touch)continue;
    cands.push({cells,touch})}
   if(!cands.length){ok=false;break}
   // 10세 이상은 "복잡한 도형": 덜 붙는 자리도 골라 겉모양이 울퉁불퉁해지게
   cands.sort((a,b)=>b.touch-a.touch);const top=cfg.complex?cands:cands.filter(c=>c.touch>=cands[0].touch-1);const ch=pick(r,top);
   ch.cells.forEach(c=>occ.add(tq(c)));sol.push({i,cells:ch.cells})}
  if(!ok)continue;
  // 좌표를 0부터, 너무 넓으면 다시
  const all=[...occ].map(s=>s.split(',').map(Number)),mx=Math.min(...all.map(c=>c[0])),my=Math.min(...all.map(c=>c[1]));
  const W=Math.max(...all.map(c=>c[0]))-mx+1,H=Math.max(...all.map(c=>c[1]))-my+1;if(W>8||H>8)continue;
  const target=all.map(([x,y,q])=>[x-mx,y-my,q]).sort((a,b)=>a[1]-b[1]||a[0]-b[0]||a[2]-b[2]);
  const sol2=sol.map(s=>({i:s.i,cells:s.cells.map(([x,y,q])=>[x-mx,y-my,q])}));
  // 처음 조각 방향은 무작위 회전
  const pieces=set.map(pc=>{let c=tNorm(TAN_Q[pc.k]);for(let i=int(r,0,3);i>0;i--)c=tRot(c);return {id:pc.id,k:pc.k,n:pc.n,col:pc.col,cells:c,flip:canFlip(pc.k)}});
  // 경계선 안내: 6세 전부, 7세 일부(절반), 8세 이상 외곽선만
  const guide=cfg.guide==='all'?sol2.map(s=>s.i):cfg.guide==='some'?shuffle(r,sol2.map(s=>s.i)).slice(0,Math.ceil(sol2.length/2)):[];
  return {q:{W,H,target,pieces,guide,guideMode:cfg.guide},a:sol2,sig:'tangram|'+set.map(s=>s.k).sort().join(',')+'|'+target.map(tq).join(' ')}}
 throw new Error('tangram gen')}
function tanPlacementOk(p,placed){const T=new Set(p.q.target.map(tq)),occ=new Set(),used=new Set();
 for(const pl of placed){const pc=p.q.pieces[pl.i];if(!pc||used.has(pl.i))return false;used.add(pl.i);
  if(!tOrients(TAN_Q[pc.k],canFlip(pc.k)).some(o=>tKey(o)===tKey(pl.cells)))return false;
  for(const c of pl.cells){const k=tq(c);if(!T.has(k)||occ.has(k))return false;occ.add(k)}}
 return true}
function checkTangram(p,placed){return tanPlacementOk(p,placed)&&placed.length===p.q.pieces.length&&placed.reduce((a,pl)=>a+pl.cells.length,0)===p.q.target.length}
function validTangram(p){const c=TAN[p.age];return p.q.pieces.length>=c.k[0]&&p.q.pieces.length<=c.k[1]&&checkTangram(p,p.a)}

/* ================= 8. 규칙에 맞는 그림 찾기 (명세 19) =================
   그림은 이 게임에서 직접 만든 단순 도형(모양·색·무늬·크기·회전·개수)이다. 참고 보드게임 그림을 쓰지 않는다 */
const RF_SHAPES=['circle','square','triangle','star','heart','diamond','moon','drop'];
const RF_SHAPE_N={circle:'동그라미',square:'네모',triangle:'세모',star:'별',heart:'하트',diamond:'마름모',moon:'달',drop:'물방울'};
const RF_COLS=['red','blue','green','yellow','purple','orange'];
const RF_COL_N={red:'빨간',blue:'파란',green:'초록',yellow:'노란',purple:'보라',orange:'주황'};
const RF_PATS=['solid','stripe','dot'];
const RF_PAT_N={solid:'꽉 찬',stripe:'줄무늬',dot:'점무늬'};
const RF_ICONS=['🍎','🐶','🚗','⭐','🌙','🎈','🐟','🌻','🍄','⚽','🔔','🎁','🐢','🍓','🦋','🚀','🌈','🎸','🐸','🍉','🧸','🍩','🦊','⛵'];
const RF_OPTS={6:[4,4],7:[4,6],8:[6,6],9:[8,8],10:[8,12]};
const RF_TYPES={6:['repAB','same'],7:['repABC','repAAB'],8:['count','size','rot'],9:['cond2','common'],10:['cond3','common','growcond']};
const fig=(o)=>Object.assign({s:'circle',c:'red',p:'solid',z:2,r:0,n:1},o);
const fKey=f=>f.icon?('i:'+f.icon):[f.s,f.c,f.p,f.z,f.r,f.n].join('/');
function distinctFigs(r,n,mk){const out=[],seen=new Set();let g=0;while(out.length<n&&g++<500){const f=mk();const k=fKey(f);if(!seen.has(k)){seen.add(k);out.push(f)}}return out}
function genRulefind(age,r){const A=ageKey(age),type=pick(r,RF_TYPES[A]),nOpt=int(r,RF_OPTS[A][0],RF_OPTS[A][1]);
 let seq=null,prompt='',answer,others=[],cards=null;
 const rndFig=()=>fig({s:pick(r,RF_SHAPES),c:pick(r,RF_COLS)});
 if(type==='repAB'||type==='repABC'||type==='repAAB'){const unit=type==='repAB'?2:3;const base=distinctFigs(r,unit===2?2:3,rndFig);
  const cyc=type==='repAAB'?[base[0],base[0],base[1]]:base.slice(0,unit);const len=type==='repAB'?5:7;
  seq=Array.from({length:len},(_,i)=>cyc[i%cyc.length]);answer=cyc[len%cyc.length];prompt='다음에 올 그림은?';
  others=distinctFigs(r,nOpt+4,rndFig).filter(f=>fKey(f)!==fKey(answer));
  others=shuffle(r,base.filter(f=>fKey(f)!==fKey(answer)).concat(others))}
 else if(type==='same'){answer=rndFig();prompt='위 그림과 똑같은 그림은?';seq=[answer];
  others=distinctFigs(r,nOpt+6,()=>chance(r,.5)?fig({s:answer.s,c:pick(r,RF_COLS)}):fig({s:pick(r,RF_SHAPES),c:answer.c})).filter(f=>fKey(f)!==fKey(answer))}
 else if(type==='count'){const f=rndFig(),st=int(r,1,2),d=1;const L=3;seq=Array.from({length:L},(_,i)=>Object.assign({},f,{n:st+d*i}));answer=Object.assign({},f,{n:st+d*L});prompt='다음에 올 그림은? (개수 규칙)';
  others=[answer.n-1,answer.n+1,answer.n+2,answer.n-2].filter(n=>n>=1&&n<=7).map(n=>Object.assign({},f,{n})).concat(distinctFigs(r,6,()=>Object.assign(rndFig(),{n:answer.n})))}
 else if(type==='size'){const f=rndFig(),up=chance(r,.5);const sz=up?[1,2,3,4]:[4,3,2,1];seq=sz.slice(0,3).map(z=>Object.assign({},f,{z}));answer=Object.assign({},f,{z:sz[3]});prompt=up?'점점 커져요. 다음 그림은?':'점점 작아져요. 다음 그림은?';
  others=[1,2,3,4].filter(z=>z!==sz[3]).map(z=>Object.assign({},f,{z})).concat(distinctFigs(r,6,()=>Object.assign(rndFig(),{z:sz[3]})))}
 else if(type==='rot'){const f=fig({s:pick(r,['triangle','heart','moon','drop']),c:pick(r,RF_COLS)}),step=pick(r,[45,90]);seq=[0,1,2].map(i=>Object.assign({},f,{r:(i*step)%360}));answer=Object.assign({},f,{r:(3*step)%360});prompt='돌아가는 규칙! 다음 그림은?';
  others=[0,45,90,135,180,225,270,315].filter(a=>a!==answer.r&&!(f.s!=='triangle'&&false)).map(a=>Object.assign({},f,{r:a}))}
 else if(type==='cond2'||type==='cond3'||type==='growcond'){
  // 조건 찾기: 모든 조건에 맞는 그림이 정확히 하나
  const keys=type==='cond2'?shuffle(r,['s','c','p']).slice(0,2):['s','c','p'];
  answer=fig({s:pick(r,RF_SHAPES),c:pick(r,RF_COLS),p:pick(r,RF_PATS)});
  if(type==='growcond')answer.n=int(r,2,4);
  const name={s:RF_SHAPE_N[answer.s],c:RF_COL_N[answer.c]+'색',p:RF_PAT_N[answer.p]};
  prompt=(type==='growcond'?`${answer.n}개 있고, `:'')+keys.map(k=>name[k]).join(', ')+' — 모두 맞는 그림은?';
  others=distinctFigs(r,40,()=>{const f=fig({s:pick(r,RF_SHAPES),c:pick(r,RF_COLS),p:pick(r,RF_PATS),n:type==='growcond'?int(r,1,4):1});
   // 조건 하나 이상은 다르게 (정답과 헷갈리게 대부분은 하나만 다르게)
   if(chance(r,.7)){const keep=Object.assign({},answer);const k=pick(r,keys.concat(type==='growcond'?['n']:[]));
    if(k==='s')keep.s=pick(r,RF_SHAPES.filter(x=>x!==answer.s));if(k==='c')keep.c=pick(r,RF_COLS.filter(x=>x!==answer.c));if(k==='p')keep.p=pick(r,RF_PATS.filter(x=>x!==answer.p));if(k==='n')keep.n=pick(r,[1,2,3,4].filter(x=>x!==answer.n));return keep}
   return f}).filter(f=>!keys.every(k=>f[k]===answer[k])||(type==='growcond'&&f.n!==answer.n));
  seq=null;answer.keys=keys}
 else if(type==='common'){const per=A>=10?6:5;const pool=shuffle(r,RF_ICONS);const same=pool[0];const a=[same].concat(pool.slice(1,per)),b=[same].concat(pool.slice(per,per*2-1));
  cards=[shuffle(r,a),shuffle(r,b)];answer={icon:same};prompt='두 카드에 똑같이 있는 그림은?';
  others=pool.slice(1,per*2-1).map(icon=>({icon}))}
 // 보기 만들기: 정답 1 + 서로 다른 오답 (정답과 같은 것은 빼기)
 const ak=fKey(answer),seen=new Set([ak]),wrong=[];
 for(const f of others){const k=fKey(f);if(seen.has(k))continue;if(type.startsWith('cond')&&answer.keys&&answer.keys.every(kk=>f[kk]===answer[kk]))continue;
  if(type==='growcond'&&answer.keys.every(kk=>f[kk]===answer[kk])&&f.n===answer.n)continue;seen.add(k);wrong.push(f)}
 const want=Math.min(nOpt-1,wrong.length);if(want<RF_OPTS[A][0]-1)return null;
 const opts=shuffle(r,[answer].concat(wrong.slice(0,want)));
 const q={type,prompt,seq,cards,opts:opts.map(o=>{const c=Object.assign({},o);delete c.keys;return c}),conds:answer.keys||null};
 return {q,a:fKey(answer),sig:rulefindSig(q)}}
/* 서명: 보기 순서·카드 안 그림 순서가 달라도 같은 문제면 같은 서명 */
function rulefindSig(q){return 'rulefind|'+q.type+'|'+q.prompt+'|'+(q.seq?q.seq.map(fKey).join(','):'')+'|'+(q.cards?q.cards.map(c=>c.slice().sort().join(',')).join('/'):'')+'|'+q.opts.map(fKey).sort().join(',')}
function checkRulefind(p,i){return Number.isInteger(i)&&!!p.q.opts[i]&&fKey(p.q.opts[i])===p.a}
function validRulefind(p){const A=p.age,q=p.q,n=q.opts.length;if(n<RF_OPTS[A][0]||n>RF_OPTS[A][1])return false;
 const keys=q.opts.map(fKey);if(new Set(keys).size!==n)return false;if(keys.filter(k=>k===p.a).length!==1)return false;
 if(q.type==='common'){const [a,b]=q.cards;const both=a.filter(x=>b.includes(x));if(both.length!==1||'i:'+both[0]!==p.a)return false}
 if(q.conds){const ans=q.opts[keys.indexOf(p.a)];const match=q.opts.filter(o=>q.conds.every(k=>o[k]===ans[k])&&(q.type!=='growcond'||o.n===ans.n));if(match.length!==1)return false}
 return true}

/* ================= 공통: 생성기 표, 출제 이력, 실행(타이머·한 번만 처리) ================= */
const G={
 memory:{gen:genMemory,check:checkMemory,valid:validMemory},
 numseq:{gen:genNumseq,check:checkNumseq,valid:validNumseq},
 arith:{gen:genArith,check:checkArith,valid:validArith},
 pattern:{gen:genPattern,check:checkPattern,valid:validPattern},
 balance:{gen:genBalance,check:checkBalance,valid:validBalance},
 shapefit:{gen:genShapefit,check:checkShapefit,valid:validShapefit},
 tangram:{gen:genTangram,check:checkTangram,valid:validTangram},
 rulefind:{gen:genRulefind,check:checkRulefind,valid:validRulefind}};
/* 출제 이력: 게임마다 최근 서명 RECENT개를 기억한다 (저장 데이터 hist에 넣어 두면 다음 접속에도 이어진다) */
const RECENT=30;
function makeProblem(game,age,opt){opt=opt||{};const r=opt.rng||RNG.sys,hist=opt.hist||{},A=ageKey(age),g=G[game];if(!g)throw new Error('unknown game '+game);
 const recent=hist[game]||(hist[game]=[]);const last=recent[recent.length-1];let best=null,stats={tries:0,invalid:0,repeat:0};
 for(let t=0;t<60;t++){stats.tries++;let p;try{p=g.gen(A,r)}catch(e){if(e.pending)throw e;stats.invalid++;continue}
  if(!p){stats.invalid++;continue}
  p.game=game;p.age=A;p.limit=limits(game,A);
  if(!g.valid(p)){stats.invalid++;continue}          // 검증 실패 → 다른 문제
  if(p.sig===last){stats.repeat++;continue}           // 바로 전 문제와 같으면 절대 안 냄
  if(!best)best=p;
  if(recent.includes(p.sig)){stats.repeat++;continue} // 최근에 낸 문제면 가능하면 피함
  best=p;break}
 if(!best)throw new Error('문제를 만들지 못했어요: '+game);
 recent.push(best.sig);while(recent.length>RECENT)recent.shift();best.stats=stats;return best}
function check(p,resp){return !!G[p.game].check(p,resp)}
function validate(p){try{return !!G[p.game].valid(p)}catch(e){return false}}

/* 미니게임 한 판 실행기: 화면과 상관없이 시간·제출 횟수·결과 한 번만 처리를 책임진다.
   ready(안내, 시간 안 흐름) → start() → show(외우기, 있으면) → answer(제한 시간) → done
   결과는 'success' | 'fail' | 'timeout' 중 하나이고 onResult는 정확히 한 번 불린다 */
function createRun(p,opt){opt=opt||{};const now=opt.now||(()=>Date.now());
 const run={p,phase:'ready',result:null,submits:0,t0:0,phaseEnd:0,onResult:opt.onResult||null,
  start(){if(run.phase!=='ready')return false;const t=now();if(p.limit.show>0){run.phase='show';run.phaseEnd=t+p.limit.show}else{run.phase='answer';run.phaseEnd=t+p.limit.answer}run.t0=t;return true},
  // 외우기 시간을 다 쓰기 전에 넘어가기 (숫자 순서: 다 외웠어요 버튼)
  toAnswer(){if(run.phase!=='show')return false;run.phase='answer';run.phaseEnd=now()+p.limit.answer;return true},
  tick(){if(run.phase==='show'&&now()>=run.phaseEnd)run.toAnswer();if(run.phase==='answer'&&now()>=run.phaseEnd)run.finish('timeout');return run.phase},
  left(){return Math.max(0,run.phaseEnd-now())},
  // 제출: 허용 횟수 안에서만. 맞으면 성공, 틀리면 허용 횟수를 다 쓴 경우 실패
  submit(resp){if(run.phase!=='answer'||run.result)return null;run.tick();if(run.result)return run.result;
   if(run.submits>=TRIES[p.game])return null;run.submits++;const ok=check(p,resp);
   if(ok)run.finish('success');else if(run.submits>=TRIES[p.game])run.finish('fail');return ok},
  // 퍼즐형(저울·도형·칠교): 진행 중 상태를 보고 다 맞으면 성공. 틀린 상태는 실패가 아니라 계속
  progress(resp){if(run.phase!=='answer'||run.result)return false;run.tick();if(run.result)return false;if(check(p,resp)){run.finish('success');return true}return false},
  finish(res){if(run.result)return false;run.result=res;run.phase='done';if(run.onResult){try{run.onResult(res)}catch(e){if(typeof console!=='undefined')console.warn(e)}}return true}};
 return run}

const API={limits,TRIES,makeProblem,check,validate,createRun,PendingError,ageKey,G,RECENT,
 // 테스트·화면용 내부
 MEM_N,SEQ_N,ARITH,BAL,FIT,TAN,TAN_SET,TAN_Q,RF_OPTS,RF_TYPES,patternAnswers,balanceSolvable,balanceSolution,evalArith,
 fitPlacementOk,tanPlacementOk,rulefindSig,tOrients,tRot,tFlip,tNorm,tKey,canFlip,fKey,RF_SHAPE_N,RF_COL_N,RF_PAT_N,PICS};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MG=API;
})(typeof window!=='undefined'?window:globalThis);
