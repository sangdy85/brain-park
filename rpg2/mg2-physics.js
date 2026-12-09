/* 두뇌 RPG (Phase 27.5-4) · 물리·반응 미니게임 공통 실행 구조 + 게임 로직 (순수, Node 테스트에서 그대로 쓴다)
   공통 실행 구조
   - 게임 좌표: 기기 픽셀과 무관한 고정 좌표 (각도 조절 1000 × 600, y 는 위쪽이 +). 화면은 SVG viewBox 로 늘리고 줄일 뿐 → 화면 크기가 바뀌어도 상태·난이도·물리 그대로.
   - 고정 시간 간격(STEP = 1/240초)으로만 물리를 계산한다. 화면 프레임(requestAnimationFrame)은 흐른 시간을 쌓아 두었다가 STEP 단위로 소비한다
     → 30/60/120fps, 프레임 저하에서도 같은 입력이면 같은 결과.
   - 한 프레임에 반영하는 시간은 최대 MAX_FRAME(0.05초). 백그라운드 전환·긴 멈춤 뒤에 큰 시간이 한꺼번에 들어오지 않는다 (순간 이동·건너뛴 충돌 없음).
     화면이 숨겨지면 멈추고, 돌아오면 그 순간부터 다시 잰다.
   - 충돌은 연속 판정: 한 STEP 동안 지나간 선분과 원·사각형(투사체 반지름만큼 넓힘)의 교차를 구해 가장 먼저 닿은 것을 고른다 → 빠르게 움직여도 건너뛰지 않음.
   - 물리 상태(이 파일)와 화면 그리기(rpg2/mg2-physics-views.js)는 분리.
   게임: 각도 조절 목표물 맞추기(mg2:angle) */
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
/* update(dt, simT) 를 고정 간격으로 부른다. frame(ts ms) 은 화면 프레임마다 (rAF 시각). 결과: 이번 프레임에 계산한 STEP 수 */
function createStepper(o){o=o||{};const step=o.step||PHYS.STEP,maxFrame=o.maxFrame||PHYS.MAX_FRAME;
 let acc=0,last=null,simT=0,paused=false,stopped=false;const frames=[];
 const S={get simT(){return simT},get alpha(){return acc/step},get paused(){return paused},get frames(){return frames.slice()},step,maxFrame,
  frame(ts){if(stopped)return 0;if(paused||last==null){last=ts;return 0}
   const raw=(ts-last)/1000;if(raw<0)return 0;last=ts;const dt=Math.min(raw,maxFrame);acc+=dt;let n=0;   // 시계가 거꾸로 가면 그 프레임은 무시
   while(acc>=step-1e-9&&!stopped){acc-=step;try{o.update&&o.update(step,simT)}finally{simT+=step;n++}}
   if(acc<0)acc=0;frames.push({ts,raw:+raw.toFixed(4),dt:+dt.toFixed(4),n,clamped:raw>maxFrame});if(frames.length>PHYS.LOG)frames.shift();return n},
  pause(){paused=true},resume(){paused=false;last=null},stop(){stopped=true}};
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

/* ---------- 등록 ---------- */
const MODS={
 'mg2:angle':{params:angleParams,gen:genAngle,valid:validAngle,check:checkAngle,
  rules:(cf,p)=>({submit:'auto',attempts:cf.params.shots,goal:p.q.targets.length,scoreLabel:'목표물',memIntro:`발사 ${cf.params.shots}번 · 각도 ${cf.params.step}°씩`}),
  how:'대포 각도를 맞춰 목표물을 모두 맞혀요.',
  help:'각도만 바꿀 수 있고 힘은 늘 같아요. 대포를 끌거나 ◀ ▶ (방향키)로 각도를 정하고 발사(Space·Enter)해요. 날아간 길이 남으니 보고 고쳐요. 장애물에 닿으면 그 발사는 끝나요. 발사 기회 안에 목표물을 모두 맞히면 성공!'}};
Object.entries(MODS).forEach(([id,m])=>{if(!M.isImplemented(id))M.register(id,m)});

const API={PHYS,createStepper,segCircle,segRect,rectHitsCircle,MODS,AN,AN_AGE,AN_T,AN_PART_S,AN_DIR_LEN,angleGrid,muzzle,posAt,simulate,solveAngle,aimGuide};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MG2PH=API;
})(typeof window!=='undefined'?window:globalThis);
