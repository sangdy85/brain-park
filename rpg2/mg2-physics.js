/* 두뇌 RPG (Phase 27.5-4) · 물리·반응 미니게임 공통 실행 구조 + 게임 로직 (순수, Node 테스트에서 그대로 쓴다)
   공통 실행 구조
   - 게임 좌표: 기기 픽셀과 무관한 고정 좌표 (각도 조절 1000 × 600, y 는 위쪽이 +). 화면은 SVG viewBox 로 늘리고 줄일 뿐 → 화면 크기가 바뀌어도 상태·난이도·물리 그대로.
   - 고정 시간 간격(STEP = 1/240초)으로만 물리를 계산한다. 화면 프레임(requestAnimationFrame)은 흐른 시간을 쌓아 두었다가 STEP 단위로 소비한다
     → 30/60/120fps, 프레임 저하에서도 같은 입력이면 같은 결과.
   - 한 프레임에 반영하는 시간은 최대 MAX_FRAME(0.05초). 백그라운드 전환·긴 멈춤 뒤에 큰 시간이 한꺼번에 들어오지 않는다 (순간 이동·건너뛴 충돌 없음).
     화면이 숨겨지면 멈추고, 돌아오면 그 순간부터 다시 잰다.
   - 충돌은 연속 판정: 한 STEP 동안 지나간 선분과 원·사각형(투사체 반지름만큼 넓힘)의 교차를 구해 가장 먼저 닿은 것을 고른다 → 빠르게 움직여도 건너뛰지 않음.
   - 물리 상태(이 파일)와 화면 그리기(rpg2/mg2-physics-views.js)는 분리.
   게임: 각도 조절 목표물 맞추기(mg2:angle) · 스택타워(mg2:stacktower) · 핑퐁(mg2:pong) */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const M=isNode?require('./mg2-core.js'):root.BP2.MG2;
const {int,pick,shuffle}=RNG;
const TI={sub:0,main:1,power:2,ult:3};

/* =====================================================================
   공통: 고정 간격 실행기 (화면·DOM 없음)
   ===================================================================== */
const PHYS=Object.freeze({STEP:1/240,MAX_FRAME:0.05,LOG:120});
const EPS=1e-9;   // 부동소수점 여유 (게임 좌표 단위)
/* update(dt, simT) 를 고정 간격으로 부른다. frame(ts ms) 은 화면 프레임마다 (rAF 시각). 결과: 이번 프레임에 계산한 STEP 수 */
function createStepper(o){o=o||{};const step=o.step||PHYS.STEP,maxFrame=o.maxFrame||PHYS.MAX_FRAME;
 let acc=0,last=null,simT=0,paused=false,stopped=false;const frames=[];
 const S={get simT(){return simT},get alpha(){return acc/step},get now(){return simT+acc},   // now: 아직 계산 안 한 몫까지 포함한 시각 (입력 판정용)
 get paused(){return paused},get frames(){return frames.slice()},step,maxFrame,
  frame(ts){if(stopped)return 0;if(paused||last==null){last=ts;return 0}
   const raw=(ts-last)/1000;if(raw<0)return 0;last=ts;const dt=Math.min(raw,maxFrame);acc+=dt;let n=0;   // 시계가 거꾸로 가면 그 프레임은 무시
   while(acc>=step-1e-9&&!stopped){acc-=step;try{o.update&&o.update(step,simT)}finally{simT+=step;n++}}
   if(acc<0)acc=0;frames.push({ts,raw:+raw.toFixed(4),dt:+dt.toFixed(4),n,clamped:raw>maxFrame});if(frames.length>PHYS.LOG)frames.shift();return n},
  pause(){paused=true},resume(){paused=false;last=null},stop(){stopped=true},
  /* Phase 27.7 복구: 저장한 게임 시각에서 다시 시작 (다음 프레임부터 그 시각 기준으로 잰다) */
  setTime(t){if(!(t>=0))return false;simT=t;acc=0;last=null;return true}};
 return S}
/* 연속 충돌: 선분 A→B 가 원(중심 c, 반지름 r)에 처음 닿는 비율 t(0~1), 없으면 null. 시작점이 이미 안이면 0 */
function segCircle(ax,ay,bx,by,cx,cy,r){const dx=bx-ax,dy=by-ay,fx=ax-cx,fy=ay-cy;const c=fx*fx+fy*fy-r*r;if(c<=0)return 0;
 const a=dx*dx+dy*dy;if(a===0)return null;const b=2*(fx*dx+fy*dy),D=b*b-4*a*c;if(D<0)return null;const t=(-b-Math.sqrt(D))/(2*a);return t>=0&&t<=1?t:null}
/* 연속 충돌: 선분 A→B 가 사각형(왼쪽 아래 x,y · 폭 w · 높이 h, pad 만큼 넓힘)에 처음 닿는 비율 (Liang–Barsky) */
function segRect(ax,ay,bx,by,R,pad){pad=pad||0;const x0=R.x-pad,x1=R.x+R.w+pad,y0=R.y-pad,y1=R.y+R.h+pad;
 if(ax>=x0&&ax<=x1&&ay>=y0&&ay<=y1)return 0;let t0=0,t1=1;const dx=bx-ax,dy=by-ay;
 for(const [p,q] of [[-dx,ax-x0],[dx,x1-ax],[-dy,ay-y0],[dy,y1-ay]]){if(p===0){if(q<0)return null;continue}const t=q/p;if(p<0){if(t>t1)return null;if(t>t0)t0=t}else{if(t<t0)return null;if(t<t1)t1=t}}
 return t0<=t1?t0:null}
const rectHitsCircle=(R,c,m)=>{const nx=Math.max(R.x,Math.min(c.x,R.x+R.w)),ny=Math.max(R.y,Math.min(c.y,R.y+R.h));return Math.hypot(c.x-nx,c.y-ny)<c.r+(m||0)};
const rectsOverlap=(a,b,m)=>a.x-m<b.x+b.w&&b.x-m<a.x+a.w&&a.y-m<b.y+b.h&&b.y-m<a.y+a.h;

/* =====================================================================
   5. 각도 조절 목표물 맞추기 (mg2:angle)
   ===================================================================== */
/* 기술 구현값 (난이도 확정값과 분리). 근거는 docs/rpg2-phase27-5-physics.md
   - 좌표 1000 × 600, 대포 축 (70, 50), 포신 60 → 발사 위치는 각도에 따라 포신 끝
   - 고정 속도 950, 중력 900 → 45°에서 약 1,050까지 날아가 화면 끝(1000)까지 모든 거리를 쓸 수 있고, 80°에서도 최고 높이 약 550으로 화면 안
   - 각도 10° ~ 80°, 시작 45°. 조절 단위 격자 = 45° ± k × 단위 (단위 5°: 10~80, 3°: 12~78, 2°: 11~79, 1°: 10~80)
   - 투사체 반지름 8, 한 비행 최대 4초 */
const AN=Object.freeze({W:1000,H:600,PX:70,PY:50,BARREL:60,V0:950,G:900,PR:8,MIN:10,MAX:80,START:45,MAX_T:4});
// 나이: 목표물 반지름·조준 보조·배치 (확정 표의 '큰/중간/작은, 전체/일부 궤적/방향 표시, 거리·높이 변화'를 구현값으로)
const AN_AGE={6:{r:46,assist:'full',place:'ground',dist:[520,840]},7:{r:42,assist:'part',place:'ground',dist:[480,860]},
 8:{r:32,assist:'dir',place:'low',dist:[420,880]},9:{r:24,assist:'none',place:'ground',dist:[280,900]},10:{r:20,assist:'none',place:'air',dist:[280,900]}};
// 스킬 등급 (사용자 확정값): 목표물 수, 장애물 수, 발사 기회, 각도 조절 단위. 제한 시간 없음
const AN_T={targets:[[1,1],[1,1],[1,2],[2,3]],obstacles:[[0,0],[0,1],[1,2],[2,3]],shots:[3,3,4,5],step:[5,3,2,1]};
const AN_PART_S=0.45;   // 7세 '일부 예상 궤적': 처음 0.45초 구간
const AN_DIR_LEN=140;   // 8세 '발사 방향 표시' 길이
function angleParams(A,T){const i=TI[T],a=AN_AGE[A];
 return {targets:AN_T.targets[i].slice(),obstacles:AN_T.obstacles[i].slice(),shots:AN_T.shots[i],step:AN_T.step[i],targetR:a.r,assist:a.assist,place:a.place,dist:a.dist.slice(),
  min:AN.MIN,max:AN.MAX,start:AN.START,v0:AN.V0,g:AN.G}}
/* 조절 가능한 각도 목록 (실제 단위) */
function angleGrid(step){const out=[];for(let a=AN.START;a>=AN.MIN;a-=step)out.unshift(a);for(let a=AN.START+step;a<=AN.MAX;a+=step)out.push(a);return out}
const muzzle=deg=>{const t=deg*Math.PI/180;return {x:AN.PX+AN.BARREL*Math.cos(t),y:AN.PY+AN.BARREL*Math.sin(t),vx:AN.V0*Math.cos(t),vy:AN.V0*Math.sin(t)}};
/* 시각 t 의 위치 (정확한 포물선). 예상 궤적·실제 비행 모두 이 함수와 같은 STEP 으로 계산한다 */
const posAt=(m,t)=>({x:m.x+m.vx*t,y:m.y+m.vy*t-AN.G*t*t/2});
/* 한 번 발사: 고정 STEP 으로 진행하며 매 STEP 선분을 목표물(아직 안 맞힌 것)·장애물·바닥·화면 밖과 연속 판정.
   결과 {hit:{type:'target',i}|{type:'obstacle',i}|{type:'ground'}|{type:'out'}, t(끝 시각), at, pts(그리기용 점)} */
function simulate(q,deg,done){const m=muzzle(deg),dt=PHYS.STEP,pts=[[m.x,m.y]];done=done||[];
 for(let k=1;k*dt<=AN.MAX_T+1e-9;k++){const a=posAt(m,(k-1)*dt),b=posAt(m,k*dt);let best=null;
  const take=(t,hit)=>{if(t!=null&&(!best||t<best.t-1e-12))best={t,hit}};
  q.obstacles.forEach((o,i)=>take(segRect(a.x,a.y,b.x,b.y,o,AN.PR),{type:'obstacle',i}));
  q.targets.forEach((c,i)=>{if(!done.includes(i))take(segCircle(a.x,a.y,b.x,b.y,c.x,c.y,c.r+AN.PR),{type:'target',i})});
  if(b.y<=AN.PR&&a.y>AN.PR)take((a.y-AN.PR)/(a.y-b.y),{type:'ground'});
  if(b.x>AN.W+AN.PR||b.x<-AN.PR)take(1,{type:'out'});
  if(best){const t=(k-1+best.t)*dt,p=posAt(m,t);pts.push([+p.x.toFixed(1),+p.y.toFixed(1)]);return {hit:best.hit,t,at:p,pts,deg}}
  if(k%3===0)pts.push([+b.x.toFixed(1),+b.y.toFixed(1)])}
 const t=AN.MAX_T,p=posAt(m,t);pts.push([p.x,p.y]);return {hit:{type:'out'},t,at:p,pts,deg}}
/* 풀이 검사: 실제 조절 단위의 모든 각도로, 실제 충돌 순서대로(맞힌 목표물은 사라짐) 쏴 본다.
   상태 = 맞힌 목표물 집합. 최소 발사 수, 맞힐 수 있는 각도 수, 어떤 순서로 맞혀도 나머지를 풀 수 있는지 */
function solveAngle(q){const n=q.targets.length,full=(1<<n)-1,grid=angleGrid(q.step),memo=new Map();
 const shotsAt=mask=>{if(memo.has(mask))return memo.get(mask);const done=[];for(let i=0;i<n;i++)if(mask>>i&1)done.push(i);
  const out=grid.map(a=>{const s=simulate(q,a,done);return {a,hit:s.hit.type==='target'?s.hit.i:-1}});memo.set(mask,out);return out};
 const dist=new Map([[0,0]]),queue=[0],reach=[0];
 while(queue.length){const m=queue.shift();for(const s of shotsAt(m))if(s.hit>=0){const m2=m|1<<s.hit;if(!dist.has(m2)){dist.set(m2,dist.get(m)+1);queue.push(m2);reach.push(m2)}}}
 const can=new Map();const canFinish=m=>{if(m===full)return true;if(can.has(m))return can.get(m);can.set(m,false);const ok=shotsAt(m).some(s=>s.hit>=0&&canFinish(m|1<<s.hit));can.set(m,ok);return ok};
 const windows=q.targets.map((_,i)=>shotsAt(0).filter(s=>s.hit===i).length);
 const firstAngles=i=>shotsAt(0).filter(s=>s.hit===i).map(s=>s.a);
 return {min:dist.has(full)?dist.get(full):Infinity,deadEnd:reach.some(m=>!canFinish(m)),windows,grid:grid.length,firstAngles,
  next:mask=>{const s=shotsAt(mask).find(x=>x.hit>=0&&canFinish(mask|1<<x.hit));return s?s.a:null}}}
/* 문제 만들기: 목표물은 실제 조절 각도의 궤적 위에 놓고(장애물 없을 때 맞힐 수 있음), 장애물을 배치한 뒤 풀이 검사로 확인 */
function placeTarget(P,r,placed){const grid=angleGrid(P.step).filter(a=>a>=18&&a<=76);
 for(let t=0;t<30;t++){const a=pick(r,grid),m=muzzle(a),R=P.targetR;let cy;
  if(P.place==='ground')cy=R;else if(P.place==='low')cy=R+int(r,0,120);else cy=int(r,R+60,340);
  const D=m.vy*m.vy+2*AN.G*(m.y-cy);if(D<0)continue;
  const up=P.place==='air'&&r()<0.3,tt=(m.vy+(up?-1:1)*Math.sqrt(D))/AN.G;if(!(tt>0))continue;const cx=m.x+m.vx*tt;
  if(cx<P.dist[0]||cx>P.dist[1]||cx+R>AN.W-8)continue;const c={x:Math.round(cx),y:Math.round(cy),r:R};
  if(placed.some(o=>Math.hypot(o.x-c.x,o.y-c.y)<o.r+c.r+40))continue;return c}
 return null}
function placeObstacle(P,r,targets,obs){const floaty=P.place==='air'||(P.place!=='ground'&&r()<0.35);
 for(let t=0;t<30;t++){let o;
  if(floaty&&r()<0.5){const w=int(r,80,140);o={x:int(r,240,880-w),y:int(r,150,320),w,h:int(r,24,34),kind:'ledge'}}
  else{const w=int(r,28,44);o={x:int(r,230,860-w),y:0,w,h:int(r,80,200),kind:'wall'}}
  if(targets.some(c=>rectHitsCircle(o,c,20)))continue;if(obs.some(b=>rectsOverlap(o,b,30)))continue;return o}
 return null}
function genAngle(cf,r){const P=cf.params;
 for(let attempt=0;attempt<8;attempt++){const nT=int(r,P.targets[0],P.targets[1]),nO=int(r,P.obstacles[0],P.obstacles[1]);
  const targets=[];for(let i=0;i<nT;i++){const c=placeTarget(P,r,targets);if(!c)break;targets.push(c)}if(targets.length!==nT)continue;
  const obstacles=[];for(let i=0;i<nO;i++){const o=placeObstacle(P,r,targets,obstacles);if(!o)break;obstacles.push(o)}if(obstacles.length!==nO)continue;
  targets.sort((a,b)=>a.x-b.x);
  const q={step:P.step,shots:P.shots,assist:P.assist,targets,obstacles};const sv=solveAngle(q);
  if(sv.min>P.shots||sv.deadEnd)continue;
  return {q,a:{min:sv.min,windows:sv.windows},sig:'ang|'+targets.map(c=>`${c.x},${c.y},${c.r}`).join(';')+'|'+obstacles.map(o=>`${o.x},${o.y},${o.w},${o.h}`).join(';')}}
 return null}
function validAngle(p){const P=p.cfg.params,q=p.q;
 if(q.step!==P.step||q.shots!==P.shots)return false;
 if(q.targets.length<P.targets[0]||q.targets.length>P.targets[1]||q.obstacles.length<P.obstacles[0]||q.obstacles.length>P.obstacles[1])return false;
 if(!q.targets.every(c=>c.r===P.targetR&&c.x-c.r>200&&c.x+c.r<=AN.W&&c.y-c.r>=0&&c.y+c.r<AN.H))return false;
 if(q.targets.some((c,i)=>q.targets.some((d,j)=>j>i&&Math.hypot(c.x-d.x,c.y-d.y)<c.r+d.r+20)))return false;   // 목표물끼리 겹침 없음
 if(q.obstacles.some(o=>q.targets.some(c=>rectHitsCircle(o,c,10))))return false;                            // 목표물·장애물 겹침 없음
 if(q.obstacles.some(o=>o.x<200||o.x+o.w>AN.W||o.y<0||o.y+o.h>AN.H-60))return false;
 const sv=solveAngle(q);return sv.min<=P.shots&&!sv.deadEnd}
/* 판정: 각도 순서대로 쏘아(실제 충돌 순서) 기회 안에 모든 목표물을 맞히는가 */
function checkAngle(p,angles){const q=p.q,grid=angleGrid(q.step),done=[];if(!Array.isArray(angles)||angles.length>q.shots)return false;
 for(const a of angles){if(!grid.includes(a))return false;const s=simulate(q,a,done);if(s.hit.type==='target')done.push(s.hit.i);if(done.length===q.targets.length)return true}return false}
/* 조준 보조 선: 나이별 (전체 궤적 / 처음 일부 / 방향만 / 없음). 예상 궤적은 실제 비행과 같은 simulate 사용 */
function aimGuide(q,deg,done){if(q.assist==='none')return null;const m=muzzle(deg);
 if(q.assist==='dir'){const t=deg*Math.PI/180;return [[m.x,m.y],[m.x+AN_DIR_LEN*Math.cos(t),m.y+AN_DIR_LEN*Math.sin(t)]]}
 const s=simulate(q,deg,done);if(q.assist==='full')return s.pts;
 const lim=Math.min(s.t,AN_PART_S);const out=[];for(let t=0;t<=lim+1e-9;t+=PHYS.STEP*3){const p=posAt(m,t);out.push([+p.x.toFixed(1),+p.y.toFixed(1)])}return out}

/* =====================================================================
   7. 스택타워 (mg2:stacktower)
   ===================================================================== */
/* 게임 좌표: 폭 1000 (게임판 폭 = 1000), 층 높이 40. 속도는 '게임판 폭/초' → 1000 × 비율 */
const ST=Object.freeze({W:1000,BH:40,SPAWN:0.15});   // SPAWN: 블록을 놓은 뒤 다음 블록이 움직이기까지 0.15초 (연속 입력 방지, 기술 구현값)
// 나이 (사용자 확정): 기본 이동 속도(게임판 폭/초), 완벽 판정 오차(현재 블록 너비 대비 ±)
const ST_AGE={6:{v:0.25,tol:0.05},7:{v:0.30,tol:0.04},8:{v:0.35,tol:0.03},9:{v:0.40,tol:0.025},10:{v:0.45,tol:0.02}};
// 스킬 등급 (사용자 확정): 목표 층수, 초기 블록 너비(게임판 폭 대비), 이동 속도 배율, 층당 속도 증가
const ST_T={floors:[3,5,8,12],width:[0.50,0.45,0.40,0.35],mult:[1.0,1.1,1.2,1.3],up:[0,0.03,0.04,0.05]};
// 층당 속도 증가 누적 방식: 확정되지 않음 → 임시 구현값 '선형' (k번째 블록 속도 = 초기 속도 × (1 + 증가율 × k)). 확정 규칙 아님
const ST_GROWTH='linear';
function stackParams(A,T){const i=TI[T],a=ST_AGE[A];
 return {floors:ST_T.floors[i],initW:ST_T.width[i],baseSpeed:a.v,mult:ST_T.mult[i],speed:+(a.v*ST_T.mult[i]).toFixed(4),up:ST_T.up[i],growth:ST_GROWTH,perfectTol:a.tol}}
const stackSpeed=(q,k)=>q.speed*ST.W*(q.growth==='compound'?Math.pow(1+q.up,k):1+q.up*k);   // 단위/초
function genStack(cf,r){const P=cf.params;const starts=Array.from({length:P.floors},()=>r()<0.5?0:1);
 return {q:{floors:P.floors,initW:P.initW*ST.W,speed:P.speed,up:P.up,growth:P.growth,tol:P.perfectTol,starts},a:null,sig:'st|'+starts.join('')}}
function validStack(p){const P=p.cfg.params,q=p.q;return q.floors===P.floors&&q.starts.length===P.floors&&Math.abs(q.initW-P.initW*ST.W)<EPS&&q.tol===P.perfectTol&&q.speed===P.speed}
/* 탑 상태 (순수). 시각 t 는 실행기의 게임 시간(초). 판정은 입력 시점의 정확한 위치로 한다 (그려진 위치가 아님) */
function stackState(q){const base={x:(ST.W-q.initW)/2,w:q.initW};
 const S={tower:[base],k:0,spawnAt:0,over:null,combo:0,maxCombo:0,perfects:0,log:[]};
 S.top=()=>S.tower[S.tower.length-1];
 /* 움직이는 블록: 너비 = 맨 위 블록 너비, 게임판 끝에서 끝까지 왕복. starts[k] 0 = 왼쪽에서, 1 = 오른쪽에서 */
 S.blockAt=t=>{const w=S.top().w,span=ST.W-w,v=stackSpeed(q,S.k),tt=Math.max(0,t-S.spawnAt-ST.SPAWN);if(span<=EPS)return {x:0,w};
  const d=(v*tt)%(2*span);let x=d<=span?d:2*span-d;if(q.starts[S.k])x=span-x;return {x,w}};
 S.ready=t=>!S.over&&t>=S.spawnAt+ST.SPAWN-EPS;
 /* 왼쪽 끝이 x 가 되는 가장 이른 시각 (after 이후). 테스트·풀이 검사용 */
 S.timeAt=(x,after)=>{const w=S.top().w,span=ST.W-w,v=stackSpeed(q,S.k),t0=S.spawnAt+ST.SPAWN;if(span<=EPS)return Math.max(after||0,t0);
  const tri=q.starts[S.k]?span-x:x,P=2*span/v,ds=[tri,2*span-tri].map(d=>d/v);let best=Infinity;
  for(let n=0;n<1000&&best===Infinity;n++)for(const d of ds){const t=t0+n*P+d;if(t>=(after||0)-EPS&&t<best)best=t}return best};
 /* 떨어뜨리기: 완벽(왼쪽 끝 차이 ≤ 오차 × 현재 너비)이면 아래 블록에 정렬·너비 유지, 아니면 실제 겹침만 남김. 겹침 0 이면 실패 */
 S.drop=t=>{if(!S.ready(t))return null;const b=S.blockAt(t),top=S.top(),tol=q.tol*b.w;let res;
  if(Math.abs(b.x-top.x)<=tol+EPS){res={type:'perfect',x:top.x,w:top.w,cut:null}}
  else{const l=Math.max(b.x,top.x),r=Math.min(b.x+b.w,top.x+top.w),ov=r-l;
   if(!(ov>EPS)){S.over='fail';res={type:'miss',x:b.x,w:b.w,cut:{x:b.x,w:b.w}};S.log.push(Object.assign({t,k:S.k,bx:b.x},res));return res}
   res={type:'cut',x:l,w:ov,cut:b.x<l?{x:b.x,w:l-b.x}:{x:r,w:b.x+b.w-r}}}
  S.tower.push({x:res.x,w:res.w});S.log.push(Object.assign({t,k:S.k,bx:b.x},res));S.k++;S.spawnAt=t;
  if(res.type==='perfect'){S.combo++;S.perfects++;S.maxCombo=Math.max(S.maxCombo,S.combo)}else S.combo=0;
  if(S.tower.length-1>=q.floors)S.over='success';return res};
 return S}
function checkStack(p,times){const S=stackState(p.q);for(const t of times){const r=S.drop(t);if(!r)continue;if(S.over)break}return S.over==='success'}

/* =====================================================================
   10. 핑퐁 (mg2:pong)
   ===================================================================== */
/* 게임 좌표: 폭 600 × 높이 800 (3:4 세로판, 휴대폰 게임 영역 비율에 맞춤). 플레이어 패들 아래, AI 패들 위. 속도·너비는 '게임판 폭' 비율 → 600 × 비율.
   미확정 기술 구현값 (기록·보고): 패들 높이 18, AI 패들 너비 = 폭 30%, 공 반지름 10, 서브 각도 세로에서 15~35°, 반사 최대 각도 60°,
   득점 후 준비 1초, 키보드 패들 속도 폭 1.4/초, 공은 실점한 쪽으로 서브 */
const PG=Object.freeze({W:600,H:800,PH:18,PY:60,AY:740,BR:10,AIW:0.30,SERVE:[15,35],MAXANG:60,READY:1.0,KEY:1.4});
// 나이 (사용자 확정): 공 초기 속도(폭/초), 플레이어 패들 너비(폭 비율), AI 이동 속도(폭/초)
const PG_AGE={6:{ball:0.35,pad:0.40,ai:0.25},7:{ball:0.40,pad:0.36,ai:0.30},8:{ball:0.45,pad:0.32,ai:0.35},9:{ball:0.50,pad:0.28,ai:0.40},10:{ball:0.55,pad:0.25,ai:0.45}};
// 스킬 등급 (사용자 확정): 목표 점수, 공 속도 배율, AI 속도 배율, 플레이어 패들 너비 배율, 반사당 공 속도 증가, 최대 속도 = 초기의 2배
const PG_T={goal:[1,2,3,5],ball:[1.0,1.1,1.2,1.3],ai:[1.0,1.1,1.2,1.3],pad:[1.0,0.95,0.9,0.85],inc:[0.03,0.05,0.07,0.10],max:2};
// AI 반응 지연(초)·조준 오차(AI 패들 반폭 대비 최대 배율): 미확정 → 임시 구현값 (나이가 많을수록 지연 짧게, 등급이 높을수록 오차 작게)
const PG_AI={delay:{6:0.30,7:0.27,8:0.24,9:0.21,10:0.18},err:[1.6,1.5,1.4,1.3]};
function pongParams(A,T){const i=TI[T],a=PG_AGE[A];
 return {goal:PG_T.goal[i],ballSpeed:+(a.ball*PG_T.ball[i]).toFixed(4),padW:+(a.pad*PG_T.pad[i]).toFixed(4),aiSpeed:+(a.ai*PG_T.ai[i]).toFixed(4),inc:PG_T.inc[i],maxMul:PG_T.max,
  baseBall:a.ball,basePad:a.pad,baseAi:a.ai,aiDelay:PG_AI.delay[A],aiErr:PG_AI.err[i],aiW:PG.AIW}}
function genPong(cf,r){const P=cf.params;const serves=Array.from({length:24},()=>+((r()<0.5?-1:1)*(PG.SERVE[0]+r()*(PG.SERVE[1]-PG.SERVE[0]))).toFixed(2));
 const errs=Array.from({length:64},()=>+(r()*2-1).toFixed(3));
 return {q:{goal:P.goal,v0:P.ballSpeed*PG.W,padW:P.padW*PG.W,aiW:P.aiW*PG.W,aiV:P.aiSpeed*PG.W,inc:P.inc,maxMul:P.maxMul,aiDelay:P.aiDelay,aiErr:P.aiErr,serves,errs},a:null,sig:'pg|'+serves.slice(0,4).join(',')+'|'+errs.slice(0,4).join(',')}}
function validPong(p){const P=p.cfg.params,q=p.q;return q.goal===P.goal&&Math.abs(q.v0-P.ballSpeed*PG.W)<EPS&&Math.abs(q.padW-P.padW*PG.W)<EPS&&Math.abs(q.aiV-P.aiSpeed*PG.W)<EPS&&q.serves.every(a=>Math.abs(a)>=PG.SERVE[0]&&Math.abs(a)<=PG.SERVE[1])&&q.errs.every(e=>e>=-1&&e<=1)}
/* 경기 상태 (순수). step(dt) 를 고정 간격으로 부른다. 플레이어 패들은 setTarget(x) 로 (마우스·터치: 바로, 키보드: hold(-1|0|1)) */
function pongState(q){const S={t:0,me:0,ai:0,rally:0,hits:0,phase:'ready',readyUntil:PG.READY,serveN:0,serveTo:-1,events:[],
  ball:{x:PG.W/2,y:PG.H/2,vx:0,vy:0,v:q.v0},pad:{x:PG.W/2},aiPad:{x:PG.W/2},target:PG.W/2,hold:0,hist:[],errN:0,aiAim:null,over:null,maxSpeedSeen:0,mv:0,lastIn:0,actHit:0,padPrev:PG.W/2};
 const clampPad=(x,w)=>Math.max(w/2,Math.min(PG.W-w/2,x));
 /* 5차 후보 기록 (기본 규칙에는 쓰지 않음): mv = 이번 서브 뒤 패들 이동 거리, lastIn = 마지막 실제 입력 시각(위치가 바뀐 입력만), actHit = 입력으로 패들을 움직인 뒤 받은 횟수(경기 누적) */
 S.setTarget=x=>{if(isFinite(x)){const n=clampPad(x,q.padW);if(Math.abs(n-S.target)>0.5)S.lastIn=S.t;S.target=n}};S.setHold=d=>{S.hold=d;if(d)S.lastIn=S.t};
 const ev=(t,x)=>{S.events.push(Object.assign({t,at:+S.t.toFixed(4)},x||{}));if(S.events.length>5000)S.events.splice(0,1000)};
 function serve(){const a=q.serves[S.serveN%q.serves.length]*Math.PI/180;S.serveN++;const B=S.ball;B.x=PG.W/2;B.y=PG.H/2;B.v=q.v0;   // 득점 후 초기 속도로
  B.vx=B.v*Math.sin(a);B.vy=S.serveTo*B.v*Math.cos(a);S.rally=0;S.phase='play';S.aiAim=null;S.hist=[];S.mv=0;S.movedSinceContact=false;ev('serve',{to:S.serveTo})}
 /* 패들 반사: 닿은 위치(가운데 0, 끝 ±1, 모서리는 ±1로 고정)에 따라 세로에서 최대 60° → 세로 속도는 늘 속력의 절반 이상 (수평 무한 랠리 없음) */
 function bounce(px,w,dirY,who){const B=S.ball,off=Math.max(-1,Math.min(1,(B.x-px)/(w/2)));const a=off*PG.MAXANG*Math.PI/180;
  B.v=Math.min(q.v0*q.maxMul,B.v*(1+q.inc));B.vx=B.v*Math.sin(a);B.vy=dirY*B.v*Math.cos(a);S.rally++;S.hits++;S.maxSpeedSeen=Math.max(S.maxSpeedSeen,B.v);
  if(who==='me'){S.errN++;S.aiAim=null;if(S.movedSinceContact)S.actHit=(S.actHit|0)+1;S.movedSinceContact=false}ev('hit',{who,off:+off.toFixed(3),v:+B.v.toFixed(2)})}
 /* 5차 시험 후보(q.requireHit, 시험 환경에서만 켬): 플레이어가 그 경기에서 공을 한 번도 받지 않았으면 플레이어 득점을 인정하지 않고 다시 서브.
    받은 횟수는 기존 errN(플레이어 반사 수) 을 그대로 쓴다 → 새 상태값 없음, 예전 체크포인트 복구와 호환. 기본(없음·false)은 기존과 같다 */
 /* 5차 비교 후보 (q.pongRule, 시험 환경 전용, 기본 없음 = 기존):
    'moveHit'  — 그 경기에서 '입력으로 패들을 움직인 뒤 공을 받은' 적이 1번 이상이어야 득점
    'minMove'  — 이번 서브 뒤 패들 이동 거리가 q.minMove(px) 이상이어야 득점
    'idle'     — 마지막 실제 입력에서 q.idleSec 초가 지났으면 득점 무효 */
 function voidWhy(){if(q.requireHit&&!(S.errN>0))return 'no-hit';const R=q.pongRule;if(!R)return null;
  if(R==='moveHit'&&!((S.actHit|0)>0))return 'no-move-hit';if(R==='minMove'&&!((S.mv||0)>=(q.minMove||0)))return 'min-move';if(R==='idle'&&S.t-(S.lastIn||0)>(q.idleSec||0))return 'idle';return null}
 function point(who){if(S.phase!=='play')return;const vw=who==='me'?voidWhy():null;if(vw){S.phase='ready';S.readyUntil=S.t+PG.READY;S.serveTo=1;ev('void',{reason:vw});return}S.phase='ready';S.readyUntil=S.t+PG.READY;if(who==='me')S.me++;else S.ai++;S.serveTo=who==='me'?1:-1;ev('point',{who,me:S.me,ai:S.ai});
  if(S.me>=q.goal)S.over='success';else if(S.ai>=q.goal)S.over='fail'}
 /* AI: 지연된 공 위치로 AI 줄에 닿을 곳을 예측(벽 반사 접기) + 랠리마다 조준 오차, 이동 속도 상한. 공이 내려가는 동안은 가운데로 */
 function aiStep(dt){const A=S.aiPad,B=S.ball;S.hist.push({t:S.t,x:B.x,y:B.y,vx:B.vx,vy:B.vy});while(S.hist.length&&S.hist[0].t<S.t-q.aiDelay-0.05)S.hist.shift();
  const seen=S.hist.find(h=>h.t>=S.t-q.aiDelay)||S.hist[0];let goal=PG.W/2;
  if(seen&&seen.vy>0&&S.phase==='play'){const ty=(PG.AY-PG.PH/2-PG.BR-seen.y)/seen.vy;let x=seen.x+seen.vx*ty;const L=PG.BR,Rr=PG.W-PG.BR,span=Rr-L;let d=((x-L)%(2*span)+2*span)%(2*span);x=L+(d<=span?d:2*span-d);
   if(S.aiAim==null)S.aiAim=q.errs[S.errN%q.errs.length]*q.aiErr*(q.aiW/2);goal=x+S.aiAim}
  const dx=goal-A.x,m=q.aiV*dt;A.x=clampPad(A.x+Math.max(-m,Math.min(m,dx)),q.aiW)}
 S.step=dt=>{if(S.over)return;S.t+=dt;
  // 플레이어 패들: 키보드는 속도 상한, 마우스·터치는 목표 위치로 (게임판 밖 금지)
  if(S.hold)S.target=clampPad(S.target+S.hold*PG.KEY*PG.W*dt,q.padW);S.pad.x=clampPad(S.target,q.padW);
  {const dm=Math.abs(S.pad.x-(S.padPrev==null?S.pad.x:S.padPrev));if(dm>0){S.mv=(S.mv||0)+dm;if(dm>1e-9)S.movedSinceContact=true}S.padPrev=S.pad.x}
  aiStep(dt);
  if(S.phase==='ready'){if(S.t>=S.readyUntil-EPS)serve();return}
  const B=S.ball;let x0=B.x,y0=B.y,x1=x0+B.vx*dt,y1=y0+B.vy*dt;
  // 좌우 벽 반사 (한 간격 이동은 공 반지름보다 훨씬 작다)
  if(x1<PG.BR){x1=2*PG.BR-x1;B.vx=Math.abs(B.vx);ev('wall',{side:'L'})}else if(x1>PG.W-PG.BR){x1=2*(PG.W-PG.BR)-x1;B.vx=-Math.abs(B.vx);ev('wall',{side:'R'})}
  // 패들: 공 중심이 패들 면(패들 반높이 + 공 반지름)을 지나는 순간을 연속 판정. 다가오는 방향일 때만 → 같은 충돌로 두 번 반사·중복 가속 없음
  const meY=PG.PY+PG.PH/2+PG.BR,aiY=PG.AY-PG.PH/2-PG.BR;
  if(B.vy<0&&y0>=meY-EPS&&y1<meY){const f=(y0-meY)/(y0-y1),xh=x0+(x1-x0)*f;if(Math.abs(xh-S.pad.x)<=q.padW/2+PG.BR){B.x=xh;B.y=meY;bounce(S.pad.x,q.padW,1,'me');return}}
  if(B.vy>0&&y0<=aiY+EPS&&y1>aiY){const f=(aiY-y0)/(y1-y0),xh=x0+(x1-x0)*f;if(Math.abs(xh-S.aiPad.x)<=q.aiW/2+PG.BR){B.x=xh;B.y=aiY;bounce(S.aiPad.x,q.aiW,-1,'ai');return}}
  B.x=x1;B.y=y1;
  if(B.y<-PG.BR)point('ai');else if(B.y>PG.H+PG.BR)point('me')};
 return S}
/* 입력 시뮬레이션용 플레이어: 공이 내려오면 떨어질 곳을 예측해 패들 끝으로 받아 AI 반대쪽으로 보낸다 (반응 지연 react 초) */
function pongBot(S,q,o){o=o||{};const react=o.react||0.12,edge=o.edge==null?0.6:o.edge;let lastSeen=null;
 return ()=>{const B=S.ball;if(lastSeen==null||S.t-lastSeen>=react){lastSeen=S.t;
  if(S.phase==='play'&&B.vy<0){const ty=(B.y-(PG.PY+PG.PH/2+PG.BR))/(-B.vy);let x=B.x+B.vx*ty;const L=PG.BR,R=PG.W-PG.BR,span=R-L;let d=((x-L)%(2*span)+2*span)%(2*span);x=L+(d<=span?d:2*span-d);
   const away=S.aiPad.x>PG.W/2?-1:1;S.setTarget(x-away*edge*q.padW/2)}else S.setTarget(PG.W/2)}}}
/* 결정적 경기 시뮬레이션: bot 이 매 간격 입력. 결과 {winner, me, ai, t, maxSpeed, hits} */
function simulatePong(q,o){o=o||{};const S=pongState(q),dt=PHYS.STEP,bot=o.passive?null:pongBot(S,q,o),lim=o.maxT||600;
 while(!S.over&&S.t<lim){if(bot)bot();S.step(dt)}return {winner:S.over,me:S.me,ai:S.ai,t:+S.t.toFixed(2),maxSpeed:S.maxSpeedSeen,hits:S.hits}}
function checkPong(p,res){return res&&res.me>=p.q.goal&&res.ai<p.q.goal}

/* ---------- 등록 ---------- */
const MODS={
 'mg2:angle':{params:angleParams,gen:genAngle,valid:validAngle,check:checkAngle,
  rules:(cf,p)=>({submit:'auto',attempts:cf.params.shots,goal:p.q.targets.length,scoreLabel:'목표물',memIntro:`발사 ${cf.params.shots}번 · 각도 ${cf.params.step}°씩`}),
  how:'대포 각도를 맞춰 목표물을 모두 맞혀요.',
  help:'각도만 바꿀 수 있고 힘은 늘 같아요. 대포를 끌거나 ◀ ▶ (방향키)로 각도를 정하고 발사(Space·Enter)해요. 날아간 길이 남으니 보고 고쳐요. 장애물에 닿으면 그 발사는 끝나요. 발사 기회 안에 목표물을 모두 맞히면 성공!'},
 'mg2:stacktower':{params:stackParams,gen:genStack,valid:validStack,check:checkStack,
  rules:cf=>({submit:'auto',goal:cf.params.floors,scoreLabel:'층',memIntro:`목표 ${cf.params.floors}층`}),
  how:'움직이는 블록을 알맞을 때 떨어뜨려 탑을 쌓아요.',
  help:'블록이 좌우로 움직여요. 누르거나(터치·클릭) Space 를 누르면 떨어져요. 아래 블록과 겹친 부분만 남고 나머지는 잘려요. 딱 맞추면 그대로 남아요. 하나도 안 겹치면 실패, 목표 층수를 쌓으면 성공!'},
 'mg2:pong':{params:pongParams,gen:genPong,valid:validPong,check:checkPong,
  rules:cf=>({submit:'auto',goal:cf.params.goal,scoreLabel:'내 점수',memIntro:`${cf.params.goal}점 먼저 내기`}),
  how:'패들을 움직여 공을 받아 넘겨요. 먼저 목표 점수를 내면 이겨요.',
  help:'아래 패들이 내 것이에요. 마우스·손가락을 좌우로 움직이거나 ← → 키로 움직여요. 패들 끝에 맞으면 공이 비스듬히 날아가요. 공을 놓치면 상대가 1점, 상대가 놓치면 내가 1점. 목표 점수를 먼저 내면 성공!'}};

Object.entries(MODS).forEach(([id,m])=>{if(!M.isImplemented(id))M.register(id,m)});

const API={PHYS,EPS,ST,ST_AGE,ST_T,ST_GROWTH,stackParams,stackSpeed,stackState,PG,PG_AGE,PG_T,PG_AI,pongParams,pongState,pongBot,simulatePong,createStepper,segCircle,segRect,rectHitsCircle,MODS,AN,AN_AGE,AN_T,AN_PART_S,AN_DIR_LEN,angleGrid,muzzle,posAt,simulate,solveAngle,aimGuide};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MG2PH=API;
})(typeof window!=='undefined'?window:globalThis);
