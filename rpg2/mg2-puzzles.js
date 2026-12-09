/* 두뇌 RPG (Phase 27.5-2) · 논리·공간 퍼즐 5종의 순수 로직 (문제 생성·검증·판정·풀이기)
   패턴 맞추기(mg2:pattern) · 저울 맞추기(mg2:balance) · Longcat(mg2:longcat) · 선 잇기(mg2:connect) · 우봉고 퍼즐(mg2:ubongo)
   - 나이(6·7·8·9·10세 이상)는 문제 내용 수준, 스킬 등급(보조·주·강화·필살기)은 크기·개수·복잡도를 정한다 (지시서 5~9 표).
   - 모든 문제는 풀이기로 검증한 뒤에만 낸다 (패턴: 정답 유일, 저울: 정답 조합 존재, Longcat: 실제 직진 이동으로 풀이,
     선 잇기: 실제 경로로 풀이, 우봉고: 회전만으로 풀이).
   - 화면은 rpg2/mg2-puzzle-views.js 가 각 모듈의 view 로 붙인다. 이 파일은 Node 테스트에서 그대로 쓴다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const M=isNode?require('./mg2-core.js'):root.BP2.MG2;
const {int,pick,shuffle,chance}=RNG;
const TI={sub:0,main:1,power:2,ult:3};
const AGE_Q={6:0,7:.25,8:.5,9:.75,10:1};   // 나이별 복잡도 위치 (후보를 복잡도 순으로 늘어놓았을 때)
const byAge=(cands,A,score)=>{const s=cands.slice().sort((a,b)=>score(a)-score(b));return s[Math.round(AGE_Q[A]*(s.length-1))]};

/* ---------- 칸·도형 도우미 ---------- */
const K=(x,y)=>x+','+y;
const N4=[[1,0],[-1,0],[0,1],[0,-1]];
const DIRS={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const nrm=c=>{const mx=Math.min(...c.map(p=>p[0])),my=Math.min(...c.map(p=>p[1]));return c.map(([x,y])=>[x-mx,y-my]).sort((a,b)=>a[1]-b[1]||a[0]-b[0])};
const rot=c=>nrm(c.map(([x,y])=>[-y,x]));          // 90도 회전 (반전 없음)
const pkey=c=>nrm(c).map(p=>p.join(',')).join(';');
function rotations(c){const out=[],seen=new Set();let a=nrm(c);for(let i=0;i<4;i++){const k=pkey(a);if(!seen.has(k)){seen.add(k);out.push(a)}a=rot(a)}return out}
function connected(cells){if(!cells.length)return false;const set=new Set(cells.map(c=>K(c[0],c[1]))),seen=new Set([K(...cells[0])]),st=[cells[0]];
 while(st.length){const [x,y]=st.pop();for(const [dx,dy] of N4){const k=K(x+dx,y+dy);if(set.has(k)&&!seen.has(k)){seen.add(k);st.push([x+dx,y+dy])}}}return seen.size===set.size}

/* =====================================================================
   1. 패턴 맞추기 (지시서 5)
   ===================================================================== */
const PT={len:[[4,5],[6,7],[8,10],[10,12]],blanks:[1,1,2,3],opts:[3,4,5,6],attempts:2};
const P_SHAPES=['circle','square','triangle','star','diamond','heart'];
const P_COLS=['red','blue','green','yellow','purple','orange'];
// 나이별 출제 유형 (지시서 5 표)
const P_KINDS={6:['colorRep','shapeRep','num1'],7:['rep3','numStep23','sizeCycle'],8:['numStep','rot','two'],9:['alt','dirColor'],10:['grow','mul','complex']};
function patternParams(A,T){const i=TI[T],len=PT.len[i].slice();return {len,blanks:PT.blanks[i],opts:PT.opts[i],attempts:PT.attempts,kinds:P_KINDS[A].filter(k=>(P_MINLEN[k]||0)<=len[1]),skipped:P_KINDS[A].filter(k=>(P_MINLEN[k]||0)>len[1])}}
const tk=t=>t.n!=null?'n'+t.n:[t.s,t.c,t.z||2,t.r||0].join('/');
const fig=(s,c,z,r)=>({s,c,z:z||2,r:r||0});
function seqOf(kind,len,r){const per=(arr,p)=>Array.from({length:len},(_,i)=>arr[i%p]);
 switch(kind){
  case 'colorRep':{const cs=shuffle(r,P_COLS).slice(0,2),s=pick(r,P_SHAPES),m=chance(r,.5)?[0,1]:[0,0,1];return Array.from({length:len},(_,i)=>fig(s,cs[m[i%m.length]]))}
  case 'shapeRep':{const ss=shuffle(r,P_SHAPES).slice(0,2),c=pick(r,P_COLS),m=chance(r,.5)?[0,1]:[0,1,1];return Array.from({length:len},(_,i)=>fig(ss[m[i%m.length]],c))}
  case 'num1':{const a=int(r,1,9);return Array.from({length:len},(_,i)=>({n:a+i}))}
  case 'rep3':{const onShape=chance(r,.5),xs=shuffle(r,onShape?P_SHAPES:P_COLS).slice(0,3),o=pick(r,onShape?P_COLS:P_SHAPES);return per(xs,3).map(x=>onShape?fig(x,o):fig(o,x))}
  case 'numStep23':{const d=pick(r,[2,3]),a=int(r,1,10);return Array.from({length:len},(_,i)=>({n:a+d*i}))}
  case 'sizeCycle':{const s=pick(r,P_SHAPES),c=pick(r,P_COLS),m=chance(r,.5)?[1,2,3]:[3,2,1];return per(m,3).map(z=>fig(s,c,z))}
  case 'numStep':{const d=int(r,4,9),a=int(r,1,20);return Array.from({length:len},(_,i)=>({n:a+d*i}))}
  case 'rot':{const c=pick(r,P_COLS),k=pick(r,[1,3]),r0=int(r,0,3);return Array.from({length:len},(_,i)=>fig('arrow',c,2,(r0+k*i)%4))}
  case 'two':{const cs=shuffle(r,P_COLS).slice(0,2),ss=shuffle(r,P_SHAPES).slice(0,3);return Array.from({length:len},(_,i)=>fig(ss[i%3],cs[i%2]))}
  case 'alt':{const a=int(r,1,9),b=int(r,10,30),d1=int(r,1,5),d2=int(r,2,6);return Array.from({length:len},(_,i)=>({n:i%2?b+d2*((i-1)/2):a+d1*(i/2)}))}
  case 'dirColor':{const cs=shuffle(r,P_COLS).slice(0,pick(r,[2,3])),k=pick(r,[1,3]),r0=int(r,0,3);return Array.from({length:len},(_,i)=>fig('arrow',cs[i%cs.length],2,(r0+k*i)%4))}
  case 'grow':{const a=int(r,1,9),d0=int(r,1,3),c=int(r,1,2);let v=a;return Array.from({length:len},(_,i)=>{const o={n:v};v+=d0+c*i;return o})}
  case 'mul':{const q=len<=7?pick(r,[2,3]):2,a=len<=10?int(r,1,3):1;return Array.from({length:len},(_,i)=>({n:a*q**i}))}
  case 'complex':{const cs=shuffle(r,P_COLS).slice(0,3),k=pick(r,[1,3]),r0=int(r,0,3);return Array.from({length:len},(_,i)=>fig('arrow',cs[i%3],1+(i%2),(r0+k*i)%4))}
 }throw new Error('kind '+kind)}
/* ---- 정답 유일성 풀이기: 나이까지 배운 규칙(누적)으로 보이는 칸에 맞는 모든 규칙을 찾아, 빈칸 예측이 하나뿐인지 ---- */
// 가설 범위 = 그 나이에 내는 규칙 + 기본 규칙(반복·등차). 다른 나이의 규칙(예: 10세에 교차 수열)은 넣지 않는다
// (넣으면 길이 4~5인 보조 등급 수열은 거의 모두 두 가지로 읽혀서 낼 수 없다 — 문서 '충돌' 참고)
const P_HYP={6:{arith:[1],alt:false,second:false,geo:false,rotStep:false},7:{arith:[1,2,3],alt:false,second:false,geo:false,rotStep:false},
 8:{arith:'any',alt:false,second:false,geo:false,rotStep:true},9:{arith:'any',alt:true,second:false,geo:false,rotStep:true},10:{arith:'any',alt:false,second:true,geo:true,rotStep:true}};
// 주기 3 규칙은 두 번 이상 보여야 하므로 길이 6 이상에서만 낸다 (보조 등급 길이 4~5에서는 같은 나이의 다른 유형)
const P_MINLEN={rep3:6,sizeCycle:6,two:6,complex:6};
// 값 배열(보이는 칸: 값, 빈칸: null)에 대해 '주기' 가설들의 예측 → [{ok, pred:[...]}] (pred: 빈칸 위치의 값, 정해지지 않으면 undefined)
function periodicPreds(vals,blanks){const n=vals.length,out=[];
 for(let p=1;p<=Math.floor(n/2);p++){let ok=true;const cls={};
  vals.forEach((v,i)=>{if(v==null)return;const c=i%p;if(cls[c]===undefined)cls[c]=v;else if(cls[c]!==v)ok=false});
  if(ok)out.push(blanks.map(b=>cls[b%p]))}return out}
// 정수 다항식(차수 deg) 맞추기: 보이는 (i,v) 로 계수를 구해 모든 보이는 칸과 맞는지
function polyFit(pts,deg){if(pts.length<deg+1)return {under:true};const P=pts.slice(0,deg+1);
 const f=i=>{let s=0;P.forEach(([xj,yj],j)=>{let t=yj;P.forEach(([xk],k)=>{if(k!==j)t*=(i-xk)/(xj-xk)});s+=t});return s};   // 라그랑주 보간
 for(const [x,y] of pts)if(Math.abs(f(x)-y)>1e-9)return null;
 // 정수 수열인지 (0~길이 범위 모든 칸 정수)
 return {f}}
function numPreds(vals,blanks,H){const n=vals.length,pts=vals.map((v,i)=>v==null?null:[i,v]).filter(Boolean),out=[];let under=false;
 const add=f=>{const pr=blanks.map(b=>{const v=f(b);return Math.abs(v-Math.round(v))<1e-9?Math.round(v):NaN});if(pr.some(Number.isNaN))return;out.push(pr)};
 periodicPreds(vals,blanks).forEach(p=>{if(p.some(x=>x===undefined))under=true;else out.push(p)});
 // 등차
 const ar=polyFit(pts,1);if(ar&&ar.under)under=true;else if(ar){const d=ar.f(1)-ar.f(0);if(Number.isInteger(Math.round(d*1e9)/1e9)&&(H.arith==='any'||H.arith.includes(Math.round(d))))add(ar.f)}
 // 교차 등차 (짝수·홀수 칸 따로)
 if(H.alt){const fs=[0,1].map(par=>{const ps=pts.filter(([i])=>i%2===par);const bl=blanks.filter(b=>b%2===par);if(!bl.length)return ps.length<2||polyFit(ps,1)?{none:true}:null;if(ps.length<2)return {under:true};return polyFit(ps,1)});
  if(fs.some(f=>f&&f.under))under=true;else if(fs.every(f=>f))add(b=>fs[b%2].f(b))}
 // 증가폭이 일정하게 변하는 수열 (2차)
 if(H.second){const q=polyFit(pts,2);if(q&&q.under)under=true;else if(q)add(q.f)}
 // 곱셈 (정수 배)
 if(H.geo&&pts.length>=2){for(let k=2;k<=9;k++){const [i0,v0]=pts[0];if(pts.every(([i,v])=>Math.abs(v0*k**(i-i0)-v)<1e-9))add(b=>v0*k**(b-i0))}}
 return {preds:out,under}}
function attrPreds(vals,blanks,ring){const out=[];let under=false;periodicPreds(vals,blanks).forEach(p=>{if(p.some(x=>x===undefined))under=true;else out.push(p)});
 if(ring){const pts=vals.map((v,i)=>v==null?null:[i,v]).filter(Boolean),at=(k,i)=>(((pts[0][1]+k*(i-pts[0][0]))%4)+4)%4;
  for(let k=0;k<4;k++)if(pts.every(([i,v])=>at(k,i)===v))out.push(blanks.map(b=>at(k,b)))}
 return {preds:out,under}}
// 빈칸 정답이 하나로 정해지면 그 토큰 배열, 아니면 null
function patternSolve(seq,blanks,A){const H=P_HYP[A];const vis=seq.map((t,i)=>blanks.includes(i)?null:t);
 const same=ps=>ps.length>0&&ps.every(p=>JSON.stringify(p)===JSON.stringify(ps[0]));
 if(seq[0].n!=null){if(vis.some(t=>t&&t.n==null))return null;const r=numPreds(vis.map(t=>t&&t.n),blanks,H);if(r.under||!same(r.preds))return null;return r.preds[0].map(n=>({n}))}
 const attrs=['s','c','z','r'],res={};
 for(const a of attrs){const r=attrPreds(vis.map(t=>t&&t[a]),blanks,a==='r'&&H.rotStep);if(r.under||!same(r.preds))return null;res[a]=r.preds[0]}
 return blanks.map((_,j)=>fig(res.s[j],res.c[j],res.z[j],res.r[j]))}
function genPattern(cf,r){const A=cf.age,P=cf.params,kind=pick(r,P.kinds),len=int(r,Math.max(P.len[0],P_MINLEN[kind]||0),P.len[1]),seq=seqOf(kind,len,r);
 for(let t=0;t<40;t++){const blanks=shuffle(r,Array.from({length:len-2},(_,i)=>i+2)).slice(0,P.blanks).sort((a,b)=>a-b);   // 처음 두 칸은 항상 보인다
  const sol=patternSolve(seq,blanks,A);if(!sol||sol.some((x,j)=>tk(x)!==tk(seq[blanks[j]])))continue;
  const ans=blanks.map(b=>seq[b]),opts=patternOptions(ans,seq,P.opts,r);if(!opts)continue;
  return {q:{kind,len,seq:seq.map((x,i)=>blanks.includes(i)?null:x),blanks,opts},a:ans.map(tk),sig:'pattern|'+kind+'|'+seq.map(tk).join(',')+'|'+blanks.join(',')}}
 return null}
function patternOptions(ans,seq,n,r){const keys=new Set(ans.map(tk)),out=[...new Map(ans.map(x=>[tk(x),x])).values()];if(out.length>n)return null;
 const add=t=>{const k=tk(t);if(t.n!=null&&!(t.n>0))return;if(!keys.has(k)){keys.add(k);out.push(t)}};
 const base=ans[0];let g=0;
 while(out.length<n&&g++<200){if(base.n!=null){const d=Math.max(1,Math.abs((seq[1].n||0)-(seq[0].n||0)));add({n:pick(r,ans).n+pick(r,[-2,-1,1,2,d,-d,d+1,2*d])})}
  else{const b=pick(r,ans),k=pick(r,b.s==='arrow'?['c','r','z']:['s','c','z']);const t=Object.assign({},b);
   if(k==='s')t.s=pick(r,P_SHAPES);if(k==='c')t.c=pick(r,P_COLS);if(k==='z')t.z=int(r,1,3);if(k==='r')t.r=int(r,0,3);add(t)}}
 return out.length===n?shuffle(r,out):null}
function validPattern(p){const P=p.cfg.params,q=p.q;if(q.len<P.len[0]||q.len>P.len[1]||q.blanks.length!==P.blanks||q.opts.length!==P.opts)return false;if(!P.kinds.includes(q.kind))return false;
 if(new Set(q.opts.map(tk)).size!==q.opts.length)return false;if(!p.a.every(k=>q.opts.some(o=>tk(o)===k)))return false;
 const full=q.seq.map((t,i)=>t||null);const sol=patternSolve(full.map((t,i)=>t||{n:0}),q.blanks,p.cfg.age);
 // 빈칸 자리에 임시 값을 넣어도 풀이기는 빈칸을 보지 않는다 (보이는 칸만으로 유일한지)
 return !!sol&&sol.map(tk).join()===p.a.join()}
function checkPattern(p,resp){return Array.isArray(resp)&&resp.length===p.a.length&&resp.every((k,i)=>k===p.a[i])}

/* =====================================================================
   2. 저울 맞추기 (지시서 6)
   ===================================================================== */
const BT_AGE={6:[1,9],7:[8,15],8:[20,30],9:[30,50],10:[50,100]};
const BT_T={n:[[3,4],[5,8],[9,12],[13,16]],k:[[1,2],[2,3],[3,5],[4,7]],similar:[.2,.4,.6,.8]};
function balanceParams(A,T){const i=TI[T];return {target:BT_AGE[A].slice(),weights:BT_T.n[i].slice(),solution:BT_T.k[i].slice(),similar:BT_T.similar[i]}}
// 목표를 만드는 최소 무게추 개수 (0/1 배낭). 만들 수 없으면 Infinity
function minCount(T,ws){const best=new Array(T+1).fill(Infinity);best[0]=0;for(const w of ws)for(let s=T;s>=w;s--)if(best[s-w]+1<best[s])best[s]=best[s-w]+1;return best[T]}
function balanceSolutionIdx(T,ws){const from=new Map([[0,null]]);ws.forEach((w,i)=>{[...from.keys()].forEach(s=>{const v=s+w;if(v<=T&&!from.has(v))from.set(v,[s,i])})});
 if(!from.has(T))return null;const out=[];let s=T;while(s>0){const [p,i]=from.get(s);out.push(i);s=p}return out}
function genBalance(cf,r){const P=cf.params;const [tlo,thi]=P.target;
 for(let t=0;t<60;t++){const T=int(r,tlo,thi),n=int(r,P.weights[0],P.weights[1]);
  // 어린 나이의 작은 목표: 정답 무게추 수를 목표 무게 안에서 가능한 만큼으로 (목표 범위는 그대로)
  const kmax=Math.min(P.solution[1],T,n),kmin=Math.min(P.solution[0],kmax),k=int(r,kmin,kmax);
  const cut=shuffle(r,Array.from({length:T-1},(_,i)=>i+1)).slice(0,k-1).sort((a,b)=>a-b),sol=[];let prev=0;cut.concat([T]).forEach(c=>{sol.push(c-prev);prev=c});
  const ws=sol.slice(),hi=Math.max(9,Math.ceil(T*.6));
  while(ws.length<n){const near=chance(r,P.similar)?Math.max(1,pick(r,sol)+pick(r,[-2,-1,1,2])):int(r,1,hi);ws.push(near)}
  const W=shuffle(r,ws),mc=minCount(T,W);if(mc<kmin||mc>kmax)continue;   // 너무 쉬운 지름길(예: 무게추 하나로 끝) 방지
  return {q:{target:T,weights:W},a:balanceSolutionIdx(T,W),k:{min:kmin,max:kmax,minCount:mc},sig:'balance|'+T+'|'+W.slice().sort((a,b)=>a-b).join(',')}}
 return null}
function validBalance(p){const P=p.cfg.params,q=p.q;return q.target>=P.target[0]&&q.target<=P.target[1]&&q.weights.length>=P.weights[0]&&q.weights.length<=P.weights[1]&&
 q.weights.every(w=>Number.isInteger(w)&&w>0)&&(mc=>{const kmax=Math.min(P.solution[1],q.target,q.weights.length);return mc<=kmax&&mc>=Math.min(P.solution[0],kmax)})(minCount(q.target,q.weights))&&checkBalance(p,balanceSolutionIdx(q.target,q.weights)||[])}
function checkBalance(p,idx){if(!Array.isArray(idx)||!idx.length)return false;if(new Set(idx).size!==idx.length)return false;if(!idx.every(i=>Number.isInteger(i)&&i>=0&&i<p.q.weights.length))return false;
 return idx.reduce((a,i)=>a+p.q.weights[i],0)===p.q.target}

/* =====================================================================
   3. Longcat (지시서 7) — 방향을 고르면 벽·장애물·자기 몸 직전까지 직진, 모든 빈칸을 채우면 성공
   ===================================================================== */
const LC={n:[3,4,5,6],obs:[[0,1],[1,3],[2,5],[3,8]],attempts:2};
function longcatParams(A,T){const i=TI[T];return {n:LC.n[i],obstacles:LC.obs[i].slice(),attempts:LC.attempts}}
// 한 번 이동: 움직인 칸 목록 (못 움직이면 빈 배열)
function lcSlide(n,block,body,head,dir){const [dx,dy]=DIRS[dir],out=[];let [x,y]=head;
 while(true){const nx=x+dx,ny=y+dy,k=K(nx,ny);if(nx<0||ny<0||nx>=n||ny>=n||block.has(k)||body.has(k))break;out.push([nx,ny]);x=nx;y=ny}return out}
/* 풀이기: 실제 직진 규칙으로 모든 이동을 따라가 본다. 풀이 수·막다른 길 수·첫 풀이 (탐색 상한 cap) */
function lcSolve(n,obs,start,cap){cap=cap||40000;const block=new Set(obs.map(c=>K(...c))),free=n*n-block.size;let nodes=0,sols=0,dead=0,first=null;
 const body=new Set([K(...start)]),moves=[];
 (function dfs(head){if(nodes++>cap)return;if(body.size===free){sols++;if(!first)first=moves.slice();return}
  let any=false;for(const d of ['up','down','left','right']){const cells=lcSlide(n,block,body,head,d);if(!cells.length)continue;any=true;
   cells.forEach(c=>body.add(K(...c)));moves.push(d);dfs(cells[cells.length-1]);moves.pop();cells.forEach(c=>body.delete(K(...c)));if(nodes>cap)return}
  if(!any)dead++})(start);
 return {sols,dead,first,nodes,complete:nodes<=cap}}
/* 만들기: 빈 판에서 무작위로 직진하며 길을 만들고, 멈춘 자리 다음 칸은 장애물로 둔다 → 지나가지 않은 칸도 장애물.
   장애물 수가 등급 범위에 들면 후보. 후보마다 풀이기로 검증하고, 막다른 길 수(복잡도)로 나이에 맞는 것을 고른다 */
function lcBuild(n,r){const start=[int(r,0,n-1),int(r,0,n-1)],body=new Set([K(...start)]),obs=new Set();let head=start;const moves=[];
 for(let g=0;g<n*n*2;g++){const opts=[];for(const d of ['up','down','left','right']){const [dx,dy]=DIRS[d];let [x,y]=head,len=0;
   while(true){const nx=x+dx,ny=y+dy,k=K(nx,ny);if(nx<0||ny<0||nx>=n||ny>=n||obs.has(k)||body.has(k))break;len++;x=nx;y=ny}if(len)opts.push([d,len])}
  if(!opts.length)break;const [d,max]=pick(r,opts),L=chance(r,.6)?max:int(r,1,max),[dx,dy]=DIRS[d];
  for(let i=0;i<L;i++){head=[head[0]+dx,head[1]+dy];body.add(K(...head))}
  const nx=head[0]+dx,ny=head[1]+dy;if(nx>=0&&ny>=0&&nx<n&&ny<n&&!body.has(K(nx,ny)))obs.add(K(nx,ny));moves.push(d)}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!body.has(K(x,y)))obs.add(K(x,y));
 return {start,obs:[...obs].map(k=>k.split(',').map(Number)),moves}}
function genLongcat(cf,r){const P=cf.params,cands=[];
 for(let t=0;t<400&&cands.length<10;t++){const b=lcBuild(P.n,r);if(b.obs.length<P.obstacles[0]||b.obs.length>P.obstacles[1])continue;
  const s=lcSolve(P.n,b.obs,b.start);if(!s.sols||!s.complete)continue;cands.push(Object.assign(b,{solve:s}))}
 if(!cands.length)return null;const c=byAge(cands,cf.age,x=>x.solve.dead+x.moves.length*.01);
 return {q:{n:P.n,obs:c.obs,start:c.start},a:c.solve.first,score:{dead:c.solve.dead,sols:c.solve.sols},sig:'longcat|'+P.n+'|'+c.start.join(',')+'|'+c.obs.map(o=>o.join(',')).sort().join(';')}}
function validLongcat(p){const P=p.cfg.params,q=p.q;if(q.n!==P.n||q.obs.length<P.obstacles[0]||q.obs.length>P.obstacles[1])return false;
 if(q.obs.some(o=>o[0]===q.start[0]&&o[1]===q.start[1]))return false;const s=lcSolve(q.n,q.obs,q.start);return s.sols>0&&checkLongcat(p,s.first)}
/* 이동 목록을 실제로 해 보고 다 채우면 정답 (못 움직이는 방향은 건너뜀) */
function lcPlay(q,moves){const block=new Set(q.obs.map(c=>K(...c))),body=new Set([K(...q.start)]);let head=q.start;const free=q.n*q.n-block.size;
 for(const d of moves){const cells=lcSlide(q.n,block,body,head,d);cells.forEach(c=>body.add(K(...c)));if(cells.length)head=cells[cells.length-1]}
 return {filled:body.size,free,head,body,stuck:['up','down','left','right'].every(d=>!lcSlide(q.n,block,body,head,d).length)}}
function checkLongcat(p,moves){if(!Array.isArray(moves))return false;const s=lcPlay(p.q,moves);return s.filled===s.free}

/* =====================================================================
   4. 선 잇기 (지시서 8)
   ===================================================================== */
const CN={n:[3,4,5,6],pairs:[2,3,4,5],fill:[false,false,true,true]};
const CN_MARKS=[['red','circle'],['blue','star'],['green','triangle'],['orange','diamond'],['purple','square'],['yellow','heart']];
function connectParams(A,T){const i=TI[T];return {n:CN.n[i],pairs:CN.pairs[i],fill:CN.fill[i]}}
/* 격자 전체를 한 번씩 지나는 무작위 경로 (뒤물기 backbite 이동으로 섞음) */
function hamPath(n,r){let path=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++)path.push(y%2?[n-1-x,y]:[x,y]);
 for(let it=0;it<n*n*20;it++){if(chance(r,.5))path.reverse();const [x,y]=path[0];const nb=pick(r,N4.map(([dx,dy])=>[x+dx,y+dy]).filter(([a,b])=>a>=0&&b>=0&&a<n&&b<n));
  const i=path.findIndex(c=>c[0]===nb[0]&&c[1]===nb[1]);if(i<=1)continue;path=path.slice(0,i).reverse().concat(path.slice(i))}
 return path}
const turns=path=>{let t=0;for(let i=2;i<path.length;i++){const a=[path[i-1][0]-path[i-2][0],path[i-1][1]-path[i-2][1]],b=[path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]];if(a[0]!==b[0]||a[1]!==b[1])t++}return t};
const detour=path=>path.length-1-(Math.abs(path[0][0]-path[path.length-1][0])+Math.abs(path[0][1]-path[path.length-1][1]));
function cutPath(path,k,minLen,r){const n=path.length;for(let g=0;g<200;g++){const cuts=shuffle(r,Array.from({length:n-1},(_,i)=>i+1)).slice(0,k-1).sort((a,b)=>a-b);
 const segs=[];let p=0;cuts.concat([n]).forEach(c=>{segs.push(path.slice(p,c));p=c});if(segs.every(s=>s.length>=minLen))return segs}return null}
function genConnect(cf,r){const P=cf.params,cands=[];
 for(let t=0;t<120&&cands.length<12;t++){const path=hamPath(P.n,r);let segs;
  if(P.fill)segs=cutPath(path,P.pairs,3,r);
  else{const extra=int(r,1,Math.max(1,Math.floor(P.n*P.n/3)-P.pairs));const all=cutPath(path,P.pairs+extra,3,r);segs=all&&shuffle(r,all).slice(0,P.pairs)}
  if(!segs)continue;cands.push(segs)}
 if(!cands.length)return null;const score=s=>s.reduce((a,p)=>a+turns(p)+detour(p),0);const segs=byAge(cands,cf.age,score);
 const marks=shuffle(r,CN_MARKS).slice(0,P.pairs);
 const pairs=segs.map((s,i)=>({c:marks[i][0],m:marks[i][1],a:s[0],b:s[s.length-1]}));
 return {q:{n:P.n,fill:P.fill,pairs},a:segs,score:score(segs),sig:'connect|'+P.n+'|'+pairs.map(p=>p.a.join(',')+'-'+p.b.join(',')).sort().join(';')}}
/* 판정: 각 쌍의 경로가 끝점에서 끝점까지 상하좌우로 이어지고, 서로 겹치지 않고, 다른 쌍의 끝점을 지나지 않는다. 채우기 등급은 모든 칸 */
function connectState(q,paths){const own=new Map(),ends=new Map();q.pairs.forEach((p,i)=>{ends.set(K(...p.a),i);ends.set(K(...p.b),i)});let ok=true,done=0;
 for(let i=0;i<q.pairs.length;i++){const path=paths[i]||[];if(!path.length)continue;
  for(let j=0;j<path.length;j++){const [x,y]=path[j],k=K(x,y);if(x<0||y<0||x>=q.n||y>=q.n){ok=false;continue}if(own.has(k))ok=false;own.set(k,i);
   if(ends.has(k)&&ends.get(k)!==i)ok=false;if(j&&Math.abs(x-path[j-1][0])+Math.abs(y-path[j-1][1])!==1)ok=false}
  const s=K(...path[0]),e=K(...path[path.length-1]),A=K(...q.pairs[i].a),B=K(...q.pairs[i].b);if(path.length>1&&((s===A&&e===B)||(s===B&&e===A)))done++}
 return {ok,done,filled:own.size,all:q.n*q.n}}
function checkConnect(p,paths){if(!Array.isArray(paths))return false;const s=connectState(p.q,paths);return s.ok&&s.done===p.q.pairs.length&&(!p.q.fill||s.filled===s.all)}
function validConnect(p){const P=p.cfg.params,q=p.q;if(q.n!==P.n||q.pairs.length!==P.pairs||q.fill!==P.fill)return false;
 const ends=q.pairs.flatMap(x=>[K(...x.a),K(...x.b)]);if(new Set(ends).size!==ends.length)return false;
 if(new Set(q.pairs.map(x=>x.c+x.m)).size!==q.pairs.length)return false;return checkConnect(p,p.a)}

/* =====================================================================
   5. 우봉고 퍼즐 (지시서 9) — 회전만 가능, 반전 불가
   ===================================================================== */
const UB_T={box:[[2,3],[3,3],[4,4],[5,5]],blocks:[[2,2],[3,3],[4,5],[6,7]]};
const UB_AGE={6:{cell:[1,3],region:'rect',guide:'all'},7:{cell:[2,4],region:'bend',guide:'some'},8:{cell:[2,4],region:'bends',guide:'none'},9:{cell:[2,5],region:'irregular',guide:'none'},10:{cell:[2,5],region:'complex',guide:'none'}};
function ubongoParams(A,T){const i=TI[T],a=UB_AGE[A];return {box:UB_T.box[i].slice(),blocks:UB_T.blocks[i].slice(),cell:a.cell.slice(),region:a.region,guide:a.guide,rotate:true,flip:false}}
const fitsBox=(cells,box)=>{const n=nrm(cells),w=Math.max(...n.map(c=>c[0]))+1,h=Math.max(...n.map(c=>c[1]))+1;return (w<=box[0]&&h<=box[1])||(w<=box[1]&&h<=box[0])};
// 오목한 모서리 수 (영역 굴곡 정도)
function concave(cells){const s=new Set(cells.map(c=>K(...c)));let n=0;
 const xs=cells.map(c=>c[0]),ys=cells.map(c=>c[1]);for(let y=Math.min(...ys)-1;y<=Math.max(...ys)+1;y++)for(let x=Math.min(...xs)-1;x<=Math.max(...xs)+1;x++){
  // 2×2 창에서 3칸이 차 있으면 오목 모서리 1개
  const c=[K(x,y),K(x+1,y),K(x,y+1),K(x+1,y+1)].filter(k=>s.has(k)).length;if(c===3)n++}return n}
const isRect=cells=>{const n=nrm(cells),w=Math.max(...n.map(c=>c[0]))+1,h=Math.max(...n.map(c=>c[1]))+1;return w*h===cells.length};
/* 영역을 k 조각(크기 sizes)으로 나누기: 여러 씨앗에서 동시에 자라게 (모두 연결 조각) */
function partition(region,sizes,r){const S=new Set(region.map(c=>K(...c)));
 for(let g=0;g<200;g++){const owner=new Map(),pieces=sizes.map(()=>[]),seeds=shuffle(r,region).slice(0,sizes.length);let fail=false;
  seeds.forEach((c,i)=>{owner.set(K(...c),i);pieces[i].push(c)});
  for(let step=0;step<region.length*4;step++){const grow=pieces.map((p,i)=>i).filter(i=>pieces[i].length<sizes[i]);if(!grow.length)break;const i=pick(r,grow);
   const fr=[];pieces[i].forEach(([x,y])=>N4.forEach(([dx,dy])=>{const k=K(x+dx,y+dy);if(S.has(k)&&!owner.has(k))fr.push([x+dx,y+dy])}));if(!fr.length){fail=true;break}
   const c=pick(r,fr);owner.set(K(...c),i);pieces[i].push(c)}
  if(fail||owner.size!==region.length||pieces.some((p,i)=>p.length!==sizes[i]))continue;return pieces}
 return null}
function sizesFor(k,lo,hi,total,r){for(let g=0;g<100;g++){const s=Array.from({length:k},()=>int(r,lo,hi));if(total==null||s.reduce((a,b)=>a+b,0)===total)return s}return null}
function growRegion(P,k,r){const [bw,bh]=chance(r,.5)?P.box:[P.box[1],P.box[0]],cells=new Set(),pieces=[];
 const inB=(x,y)=>x>=0&&y>=0&&x<bw&&y<bh;
 for(let i=0;i<k;i++){const size=int(r,P.cell[0],P.cell[1]);let piece=null;
  for(let g=0;g<40&&!piece;g++){let s;if(!cells.size)s=[int(r,0,bw-1),int(r,0,bh-1)];else{const fr=[];cells.forEach(k=>{const [x,y]=k.split(',').map(Number);N4.forEach(([dx,dy])=>{if(inB(x+dx,y+dy)&&!cells.has(K(x+dx,y+dy)))fr.push([x+dx,y+dy])})});if(!fr.length)break;s=pick(r,fr)}
   const pc=[s],own=new Set([K(...s)]);while(pc.length<size){const fr=[];pc.forEach(([x,y])=>N4.forEach(([dx,dy])=>{const kk=K(x+dx,y+dy);if(inB(x+dx,y+dy)&&!cells.has(kk)&&!own.has(kk))fr.push([x+dx,y+dy])}));if(!fr.length)break;const c=pick(r,fr);own.add(K(...c));pc.push(c)}
   if(pc.length===size)piece=pc}
  if(!piece)return null;piece.forEach(c=>cells.add(K(...c)));pieces.push(piece)}
 return pieces}
/* 풀이기: 영역을 조각들의 회전(반전 없음)으로 빈틈없이 덮을 수 있는지 (가장 앞 빈칸부터 채우는 정확 덮기) */
function ubSolve(region,pieces,cap){cap=cap||200000;const R=region.map(c=>K(...c)),S=new Set(R),order=region.slice().sort((a,b)=>a[1]-b[1]||a[0]-b[0]).map(c=>K(...c));
 const rots=pieces.map(p=>rotations(p));const used=new Array(pieces.length).fill(false),filled=new Set(),place=[];let nodes=0,found=null;
 (function go(){if(found||nodes++>cap)return;const first=order.find(k=>!filled.has(k));if(!first){found=place.map(x=>({i:x.i,cells:x.cells.map(c=>c.slice())}));return}
  const [fx,fy]=first.split(',').map(Number);
  for(let i=0;i<pieces.length;i++){if(used[i])continue;for(const ro of rots[i]){const a=ro[0];   // 조각의 맨 앞 칸을 첫 빈칸에 맞춘다
    const cells=ro.map(([x,y])=>[x-a[0]+fx,y-a[1]+fy]);if(!cells.every(c=>S.has(K(...c))&&!filled.has(K(...c))))continue;
    used[i]=true;cells.forEach(c=>filled.add(K(...c)));place.push({i,cells});go();place.pop();cells.forEach(c=>filled.delete(K(...c)));used[i]=false;if(found)return}}})();
 return {found,nodes,complete:nodes<=cap}}
function genUbongo(cf,r){const P=cf.params,cands=[];
 for(let t=0;t<200&&cands.length<10;t++){const k=int(r,P.blocks[0],P.blocks[1]);let pieces;
  if(P.region==='rect'){const dims=[];for(let w=1;w<=P.box[0];w++)for(let h=1;h<=P.box[1];h++){const a=w*h;if(a>=k*P.cell[0]&&a<=k*P.cell[1])dims.push([w,h])}if(!dims.length)continue;
   const [w,h]=pick(r,dims),reg=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)reg.push([x,y]);const sz=sizesFor(k,P.cell[0],P.cell[1],w*h,r);if(!sz)continue;pieces=partition(reg,sz,r)}
  else{pieces=growRegion(P,k,r)}
  if(!pieces||pieces.length!==k||!pieces.every(connected))continue;const region=pieces.flat();if(!fitsBox(region,P.box))continue;
  if(P.region!=='rect'&&isRect(region))continue;   // 7세부터는 굴곡 있는 영역
  cands.push({pieces,region})}
 if(!cands.length)return null;const c=byAge(cands,cf.age,x=>concave(x.region)+(isRect(x.region)?0:.5));
 const R=nrm(c.region),off=(()=>{const mx=Math.min(...c.region.map(q=>q[0])),my=Math.min(...c.region.map(q=>q[1]));return [mx,my]})();
 const sol=c.pieces.map(p=>p.map(([x,y])=>[x-off[0],y-off[1]]));
 const order=shuffle(r,sol.map((_,i)=>i)),COLS=['#ff7a2f','#1d8fef','#16a463','#ffcf4a','#7b5cff','#e5484d','#14b8a6'];
 const pieces=order.map((si,j)=>{let s=nrm(sol[si]);const turns=int(r,0,3);for(let t=0;t<turns;t++)s=rot(s);return {id:'b'+j,cells:s,col:COLS[j%COLS.length],sol:si}});
 const guide=P.guide==='all'?sol.map((_,i)=>i):P.guide==='some'?shuffle(r,sol.map((_,i)=>i)).slice(0,Math.ceil(sol.length/2)):[];
 return {q:{region:R,pieces,guide,box:P.box},a:sol,score:concave(R),sig:'ubongo|'+R.map(c=>c.join(',')).join(';')+'|'+pieces.map(p=>pkey(p.cells)).sort().join('/')}}
/* 판정: 놓은 조각 [{i, cells}] 이 영역 안·겹침 없음·회전만(모양이 그 조각의 회전 중 하나)·모든 조각 사용·영역 전부 */
function ubPlacementOk(q,placed){const S=new Set(q.region.map(c=>K(...c))),occ=new Set(),used=new Set();
 for(const pl of placed){if(used.has(pl.i)||!q.pieces[pl.i])return false;used.add(pl.i);
  const keys=rotations(q.pieces[pl.i].cells).map(pkey);if(!keys.includes(pkey(pl.cells)))return false;
  for(const c of pl.cells){const k=K(...c);if(!S.has(k)||occ.has(k))return false;occ.add(k)}}return true}
function checkUbongo(p,placed){return Array.isArray(placed)&&ubPlacementOk(p.q,placed)&&placed.length===p.q.pieces.length&&placed.reduce((a,x)=>a+x.cells.length,0)===p.q.region.length}
function validUbongo(p){const P=p.cfg.params,q=p.q;if(q.pieces.length<P.blocks[0]||q.pieces.length>P.blocks[1])return false;if(!fitsBox(q.region,P.box))return false;
 if(!q.pieces.every(x=>connected(x.cells)&&x.cells.length>=P.cell[0]&&x.cells.length<=P.cell[1]))return false;
 if(q.pieces.reduce((a,x)=>a+x.cells.length,0)!==q.region.length)return false;if(P.region==='rect'?!isRect(q.region):isRect(q.region))return false;
 const s=ubSolve(q.region,q.pieces.map(x=>x.cells));if(!s.found)return false;return checkUbongo(p,s.found)}

/* ---------- 등록 ---------- */
const MODS={
 'mg2:pattern':{params:patternParams,gen:genPattern,valid:validPattern,check:checkPattern,rules:cf=>({submit:'button',attempts:cf.params.attempts}),
  how:'규칙을 찾아 빈칸을 채우고 제출해요. 기회는 2번!',help:'색깔·모양·크기·방향·숫자가 어떤 규칙으로 바뀌는지 찾아요. 빈칸을 누르고 아래에서 알맞은 것을 골라요. 다른 것을 고르면 바꿀 수 있어요. 모든 빈칸을 채우면 제출할 수 있어요. 처음 틀리면 한 번 더 할 수 있어요.'},
 'mg2:balance':{params:balanceParams,gen:genBalance,valid:validBalance,check:checkBalance,rules:()=>({submit:'auto'}),
  how:'무게추를 올려 저울을 똑바로 맞춰요.',help:'왼쪽 접시의 목표 무게와 같아지도록 무게추를 올려요. 무게추는 하나씩만 쓸 수 있고, 다시 누르면 내려와요. 합계는 보이지 않아요. 저울이 기운 쪽을 보고 맞춰요. 똑바로 서면 바로 성공!'},
 'mg2:longcat':{params:longcatParams,gen:genLongcat,valid:validLongcat,check:checkLongcat,rules:cf=>({submit:'auto',attempts:cf.params.attempts}),
  how:'고양이를 움직여 모든 빈칸을 채워요. 기회는 2번!',help:'방향을 고르면 고양이가 벽·나무·자기 몸에 닿기 전까지 쭉 가요. 지나간 칸은 다시 못 가요. 모든 빈칸을 채우면 성공! 더 갈 곳이 없으면 처음 자리에서 한 번 더 할 수 있어요. 방향키, 화면 밀기, 방향 버튼을 쓸 수 있어요.'},
 'mg2:connect':{params:connectParams,gen:genConnect,valid:validConnect,check:checkConnect,rules:()=>({submit:'auto'}),
  how:'같은 색·모양의 점끼리 선으로 이어요.',help:'점에서 시작해 손가락(마우스)으로 끌어 같은 점까지 이어요. 선은 위·아래·왼쪽·오른쪽으로만 가고, 다른 선과 겹치거나 다른 점을 지날 수 없어요. 그린 선을 다시 끌면 고칠 수 있고, 선을 누르면 지워져요. 강화·필살기는 빈칸도 모두 채워야 해요.'},
 'mg2:ubongo':{params:ubongoParams,gen:genUbongo,valid:validUbongo,check:checkUbongo,rules:()=>({submit:'auto'}),
  how:'블록을 모두 써서 빈틈없이 채워요. 회전만 돼요.',help:'아래 블록을 끌어서 퍼즐 칸에 놓아요. 블록을 누르고 ⟳ 로 돌릴 수 있어요 (뒤집기는 안 돼요). 놓은 블록은 다시 끌어 옮기거나 블록 칸으로 돌려놓을 수 있어요. 모든 블록으로 빈틈없이 채우면 성공!'}};
Object.entries(MODS).forEach(([id,m])=>{if(!M.isImplemented(id))M.register(id,m)});

const API={MODS,K,DIRS,nrm,rot,rotations,pkey,connected,tk,fig,P_KINDS,P_HYP,P_MINLEN,patternSolve,seqOf,PT,BT_AGE,BT_T,minCount,balanceSolutionIdx,LC,lcSlide,lcSolve,lcPlay,
 CN,CN_MARKS,connectState,hamPath,turns,detour,UB_T,UB_AGE,ubSolve,ubPlacementOk,concave,isRect,fitsBox};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MG2P=API;
})(typeof window!=='undefined'?window:globalThis);
