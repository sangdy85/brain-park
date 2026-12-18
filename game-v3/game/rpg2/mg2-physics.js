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
const PROF=isNode?require('./mg2-profiles.js'):root.BP2.MG2PROF;   // 2026-12-15 최종 난이도표 (300 프로필)
const PROFP=(id,A,T)=>PROF.get(id,A,T).params;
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
/* 2026-12-15: 목표물 지름(반지름=지름/2)·조준 가이드·목표물 수·장애물 수·전체 발사 수·각도 단위·배치 = 프로필 값
   기술 구현값: 나이별 목표 거리 범위(dist), 받침대 크기, 공중 높이, 6~7세 유효 각도 창 2개 이상(시험 초기 제안) */
const AN_AGE={6:{dist:[480,860],win:2},7:{dist:[440,870],win:2},8:{dist:[400,880],win:1},9:{dist:[300,900],win:1},10:{dist:[280,900],win:1}};
const AN_GUIDE={'full':'full','first70%':'p70','first40%':'p40','direction':'dir','none':'none'};
const AN_PLACE={'지상':'ground','지상·낮은 받침대':'lowped','지상·다양한 높이 받침대':'ped','지상·받침대·낮은 공중':'lowair','지상·받침대·다양한 공중 높이':'air'};
const AN_PART_S=0.45;   // (이전 값, 참고용)
const AN_DIR_LEN=140;   // '방향만' 표시 길이
function angleParams(A,T){const x=PROFP('angle',A,T),a=AN_AGE[A];
 return {targets:[x.targets,x.targets],obstacles:x.obstacles.slice(),shots:x.shots,step:x.angleStep,diameter:x.diameter,targetR:x.diameter/2,assist:AN_GUIDE[x.guide],place:AN_PLACE[x.placement],placeName:x.placement,dist:a.dist.slice(),minWin:a.win,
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
  (q.peds||[]).forEach((o,i)=>take(segRect(a.x,a.y,b.x,b.y,o,AN.PR),{type:'ped',i}));   // 받침대: 단단한 블록 (닿으면 그 발사 끝)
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
 // 유효 각도 창: 도달 가능한 각 상태에서, 끝까지 풀 수 있게 맞히는 각도 수의 최솟값
 const minWindow=reach.filter(m=>m!==full).reduce((lo,m)=>Math.min(lo,shotsAt(m).filter(s=>s.hit>=0&&canFinish(m|1<<s.hit)).length),Infinity);
 return {min:dist.has(full)?dist.get(full):Infinity,deadEnd:reach.some(m=>!canFinish(m)),windows,minWindow,grid:grid.length,firstAngles,
  next:mask=>{const s=shotsAt(mask).find(x=>x.hit>=0&&canFinish(mask|1<<x.hit));return s?s.a:null}}}
/* 문제 만들기: 목표물은 실제 조절 각도의 궤적 위에 놓고(장애물 없을 때 맞힐 수 있음), 장애물을 배치한 뒤 풀이 검사로 확인 */
/* 배치 종류: ground 지상 · ped 받침대 위(받침대 높이 hp) · air 공중(받침 없음). 연령별 허용 종류와 높이 */
function placeKinds(place){return {ground:['ground'],lowped:['ground','ped'],ped:['ground','ped'],lowair:['ground','ped','air'],air:['ground','ped','air']}[place]||['ground']}
function pedH(place,r){return place==='lowped'?int(r,40,100):int(r,40,220)}
function airY(place,R,r){return place==='lowair'?int(r,R+110,R+220):int(r,R+110,Math.min(420,AN.H-R-40))}
function placeTarget(P,r,placed,want){const grid=angleGrid(P.step).filter(a=>a>=18&&a<=76),R=P.targetR;
 for(let t=0;t<40;t++){const a=pick(r,grid),m=muzzle(a),kind=want||pick(r,placeKinds(P.place));let cy,hp=0;
  if(kind==='ground')cy=R;else if(kind==='ped'){hp=pedH(P.place,r);cy=hp+R}else cy=airY(P.place,R,r);
  const D=m.vy*m.vy+2*AN.G*(m.y-cy);if(D<0)continue;
  const up=kind==='air'&&r()<0.3,tt=(m.vy+(up?-1:1)*Math.sqrt(D))/AN.G;if(!(tt>0))continue;const cx=m.x+m.vx*tt+Math.round((r()-0.5)*R*0.8);   // 격자 각도 착지점에서 반지름의 ±40% 이내로 흔든다 (같은 문제 반복 방지, 풀이 가능성은 solveAngle 이 다시 검사)
  if(cx<P.dist[0]||cx>P.dist[1]||cx+R>AN.W-8)continue;const c={x:Math.round(cx),y:Math.round(cy),r:R,kind};
  if(placed.some(o=>Math.abs(o.x-c.x)<o.r+c.r+40))continue;   // 가로로 겹치지 않게 (받침대·지상 목표물이 서로 가리지 않음)
  if(kind==='ped'){const w=Math.round(R*1.3);c.ped={x:c.x-Math.round(w/2),y:0,w,h:hp,kind:'ped'}}
  return c}
 return null}
function placeObstacle(P,r,targets,obs){const floaty=P.place==='air'||P.place==='lowair'||(P.place!=='ground'&&r()<0.35);
 for(let t=0;t<30;t++){let o;
  if(floaty&&r()<0.5){const w=int(r,80,140);o={x:int(r,240,880-w),y:int(r,150,320),w,h:int(r,24,34),kind:'ledge'}}
  else{const w=int(r,28,44);o={x:int(r,230,860-w),y:0,w,h:int(r,80,200),kind:'wall'}}
  if(targets.some(c=>rectHitsCircle(o,c,20)||(c.ped&&rectsOverlap(o,c.ped,20))))continue;if(obs.some(b=>rectsOverlap(o,b,30)))continue;return o}
 return null}
function genAngle(cf,r){const P=cf.params;
 for(let attempt=0;attempt<12;attempt++){const nT=int(r,P.targets[0],P.targets[1]),nO=int(r,P.obstacles[0],P.obstacles[1]);
  const targets=[];for(let i=0;i<nT;i++){const c=placeTarget(P,r,targets);if(!c)break;targets.push(c)}if(targets.length!==nT)continue;
  const obstacles=[];for(let i=0;i<nO;i++){const o=placeObstacle(P,r,targets,obstacles);if(!o)break;obstacles.push(o)}if(obstacles.length!==nO)continue;
  targets.sort((a,b)=>a.x-b.x);const peds=targets.map(c=>c.ped).filter(Boolean);targets.forEach(c=>{delete c.ped});
  if(obstacles.some(o=>peds.some(p=>rectsOverlap(o,p,20))))continue;
  const q={step:P.step,shots:P.shots,assist:P.assist,targets,obstacles,peds};const sv=solveAngle(q);
  if(sv.min>P.shots||sv.deadEnd||sv.minWindow<P.minWin)continue;
  return {q,a:{min:sv.min,windows:sv.windows,minWindow:sv.minWindow},sig:'ang|'+targets.map(c=>`${c.x},${c.y},${c.r}`).join(';')+'|'+obstacles.map(o=>`${o.x},${o.y},${o.w},${o.h}`).join(';')}}
 return null}
function validAngle(p){const P=p.cfg.params,q=p.q;
 if(q.step!==P.step||q.shots!==P.shots||q.assist!==P.assist)return false;
 if(!q.targets.every(c=>placeKinds(P.place).includes(c.kind||'ground')))return false;
 if((q.peds||[]).some(p=>p.h<=0||p.y!==0||q.obstacles.some(o=>rectsOverlap(o,p,10))))return false;
 if(q.targets.length<P.targets[0]||q.targets.length>P.targets[1]||q.obstacles.length<P.obstacles[0]||q.obstacles.length>P.obstacles[1])return false;
 if(!q.targets.every(c=>c.r===P.targetR&&c.x-c.r>200&&c.x+c.r<=AN.W&&c.y-c.r>=0&&c.y+c.r<AN.H))return false;
 if(q.targets.some((c,i)=>q.targets.some((d,j)=>j>i&&Math.hypot(c.x-d.x,c.y-d.y)<c.r+d.r+20)))return false;   // 목표물끼리 겹침 없음
 if(q.obstacles.some(o=>q.targets.some(c=>rectHitsCircle(o,c,10))))return false;                            // 목표물·장애물 겹침 없음
 if(q.obstacles.some(o=>o.x<200||o.x+o.w>AN.W||o.y<0||o.y+o.h>AN.H-60))return false;
 const sv=solveAngle(q);return sv.min<=P.shots&&!sv.deadEnd&&sv.minWindow>=P.minWin}
/* 판정: 각도 순서대로 쏘아(실제 충돌 순서) 기회 안에 모든 목표물을 맞히는가 */
function checkAngle(p,angles){const q=p.q,grid=angleGrid(q.step),done=[];if(!Array.isArray(angles)||angles.length>q.shots)return false;
 for(const a of angles){if(!grid.includes(a))return false;const s=simulate(q,a,done);if(s.hit.type==='target')done.push(s.hit.i);if(done.length===q.targets.length)return true}return false}
/* 조준 보조 선: 나이별 (전체 경로 / 처음 70% / 처음 40% / 방향만 / 없음). 일부 경로 = 실제 비행(simulate)의 처음 70%·40% (시간 기준) */
function aimGuide(q,deg,done){if(q.assist==='none')return null;const m=muzzle(deg);
 if(q.assist==='dir'){const t=deg*Math.PI/180;return [[m.x,m.y],[m.x+AN_DIR_LEN*Math.cos(t),m.y+AN_DIR_LEN*Math.sin(t)]]}
 const s=simulate(q,deg,done);if(q.assist==='full')return s.pts;
 const lim=s.t*(q.assist==='p70'?0.7:q.assist==='p40'?0.4:AN_PART_S/s.t);const out=[];for(let t=0;t<=lim+1e-9;t+=PHYS.STEP*3){const p=posAt(m,t);out.push([+p.x.toFixed(1),+p.y.toFixed(1)])}return out}

/* =====================================================================
   7. 스택타워 (mg2:stacktower)
   ===================================================================== */
/* 게임 좌표: 폭 1000 (게임판 폭 = 1000), 층 높이 40. 속도는 '게임판 폭/초' → 1000 × 비율 */
const ST=Object.freeze({W:1000,BH:40,SPAWN:0.3});   // SPAWN: 블록 사이 준비 0.3초 (2026-12-15 지시서)
/* 2026-12-15: 목표 층수·최초 너비·기본 속도·스킬 배율·층당 선형 증가·완벽 오차(현재 블록 너비 기준)·전체 도전 2회 = 프로필 값.
   속도 = 폭 × 기본/100 × 배율 × (1 + (층 번호-1) × 증가/100) — 복리 아님 */
const ST_GROWTH='linear';
function stackParams(A,T){const x=PROFP('stacktower',A,T);
 return {floors:x.floors,initW:x.initialWidthPct/100,baseSpeed:x.baseSpeedPctPerSec/100,mult:x.speedMultiplier,speed:+(x.baseSpeedPctPerSec/100*x.speedMultiplier).toFixed(5),up:x.linearGrowthPct/100,growth:ST_GROWTH,perfectTol:x.perfectTolerancePct/100,lives:x.attempts,dirHint:A<=6}}
const stackSpeed=(q,k)=>q.speed*ST.W*(q.growth==='compound'?Math.pow(1+q.up,k):1+q.up*k);   // 단위/초
function genStack(cf,r){const P=cf.params;const starts=Array.from({length:P.floors},()=>r()<0.5?0:1),starts2=Array.from({length:P.floors},()=>r()<0.5?0:1);   // starts2: 두 번째 도전용 (시작 방향 무작위)
 return {q:{floors:P.floors,initW:P.initW*ST.W,speed:P.speed,up:P.up,growth:P.growth,tol:P.perfectTol,starts,starts2,dirHint:P.dirHint},a:null,sig:'st|'+starts.join('')}}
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
/* 2026-12-15: 2점 선취·경기 2회·패들/공/AI 속도·너비·반응 지연·조준 오차·최대 반사 각도 = 프로필 값. 준비 카운트다운 3초 (득점 뒤에도 — 시험 초기 해석)
   득점 인정: 그 랠리에서 플레이어가 공을 1번 이상 반사해야 한다 (랠리마다 새로 셈). 못 미치면 무득점 재서브 */
const PG=Object.freeze({W:600,H:800,PH:18,PY:60,AY:740,BR:10,SERVE:[15,35],READY:1.5,KEY:1.4});
function pongParams(A,T){const x=PROFP('pong',A,T);
 return {goal:x.goal,ballSpeed:+(x.initialBallPctPerSec/100).toFixed(5),padW:+(x.playerPadPct/100).toFixed(5),aiSpeed:+(x.aiSpeedPctPerSec/100).toFixed(5),inc:x.hitAccelerationPct/100,maxMul:x.maxSpeedMultiplier,
  aiDelay:x.aiDelaySec,aiErr:x.aiErrorMultiplier,aiW:x.aiPadPct/100,maxAngle:x.maxAngle,lives:x.attempts,guide:A<=6}}
function genPong(cf,r){const P=cf.params;const serves=Array.from({length:24},()=>+((r()<0.5?-1:1)*(PG.SERVE[0]+r()*(PG.SERVE[1]-PG.SERVE[0]))).toFixed(2));
 const errs=Array.from({length:64},()=>+(r()*2-1).toFixed(3));
 const firsts=[-1].concat(Array.from({length:4},()=>r()<0.5?-1:1));   // 경기별 첫 서브 방향: 첫 경기는 플레이어 쪽(-1), 재경기는 무작위
 return {q:{goal:P.goal,v0:P.ballSpeed*PG.W,padW:P.padW*PG.W,aiW:P.aiW*PG.W,aiV:P.aiSpeed*PG.W,inc:P.inc,maxMul:P.maxMul,aiDelay:P.aiDelay,aiErr:P.aiErr,maxAngle:P.maxAngle,guide:P.guide,rallyHit:true,serves,errs,firsts},a:null,sig:'pg|'+serves.slice(0,4).join(',')+'|'+errs.slice(0,4).join(',')}}
function validPong(p){const P=p.cfg.params,q=p.q;return q.goal===P.goal&&Math.abs(q.v0-P.ballSpeed*PG.W)<EPS&&Math.abs(q.padW-P.padW*PG.W)<EPS&&Math.abs(q.aiV-P.aiSpeed*PG.W)<EPS&&q.serves.every(a=>Math.abs(a)>=PG.SERVE[0]&&Math.abs(a)<=PG.SERVE[1])&&q.errs.every(e=>e>=-1&&e<=1)}
/* 경기 상태 (순수). step(dt) 를 고정 간격으로 부른다. 플레이어 패들은 setTarget(x) 로 (마우스·터치: 바로, 키보드: hold(-1|0|1)) */
function pongState(q,match){match=match|0;const S={t:0,me:0,ai:0,rally:0,hits:0,meHits:0,match,phase:'ready',readyUntil:PG.READY,serveN:match*5,serveTo:q.firsts?q.firsts[match%q.firsts.length]:-1,events:[],
  ball:{x:PG.W/2,y:PG.H/2,vx:0,vy:0,v:q.v0},pad:{x:PG.W/2},aiPad:{x:PG.W/2},target:PG.W/2,hold:0,hist:[],errN:0,aiAim:null,over:null,maxSpeedSeen:0,mv:0,lastIn:0,actHit:0,padPrev:PG.W/2};
 const clampPad=(x,w)=>Math.max(w/2,Math.min(PG.W-w/2,x));
 /* 5차 후보 기록 (기본 규칙에는 쓰지 않음): mv = 이번 서브 뒤 패들 이동 거리, lastIn = 마지막 실제 입력 시각(위치가 바뀐 입력만), actHit = 입력으로 패들을 움직인 뒤 받은 횟수(경기 누적) */
 S.setTarget=x=>{if(isFinite(x)){const n=clampPad(x,q.padW);if(Math.abs(n-S.target)>0.5)S.lastIn=S.t;S.target=n}};S.setHold=d=>{S.hold=d;if(d)S.lastIn=S.t};
 const ev=(t,x)=>{S.events.push(Object.assign({t,at:+S.t.toFixed(4)},x||{}));if(S.events.length>5000)S.events.splice(0,1000)};
 function serve(){const a=q.serves[S.serveN%q.serves.length]*Math.PI/180;S.serveN++;const B=S.ball;B.x=PG.W/2;B.y=PG.H/2;B.v=q.v0;   // 득점 후 초기 속도로
  B.vx=B.v*Math.sin(a);B.vy=S.serveTo*B.v*Math.cos(a);S.rally=0;S.meHits=0;S.phase='play';S.aiAim=null;S.hist=[];S.mv=0;S.movedSinceContact=false;ev('serve',{to:S.serveTo})}
 /* 패들 반사: 닿은 위치(가운데 0, 끝 ±1, 모서리는 ±1로 고정)에 따라 세로에서 최대 60° → 세로 속도는 늘 속력의 절반 이상 (수평 무한 랠리 없음) */
 function bounce(px,w,dirY,who){const B=S.ball,off=Math.max(-1,Math.min(1,(B.x-px)/(w/2)));const a=off*(q.maxAngle||60)*Math.PI/180;
  B.v=Math.min(q.v0*q.maxMul,B.v*(1+q.inc));B.vx=B.v*Math.sin(a);B.vy=dirY*B.v*Math.cos(a);S.rally++;S.hits++;S.maxSpeedSeen=Math.max(S.maxSpeedSeen,B.v);
  if(who==='me'){S.meHits=(S.meHits|0)+1;S.errN++;S.aiAim=null;if(S.movedSinceContact)S.actHit=(S.actHit|0)+1;S.movedSinceContact=false}ev('hit',{who,off:+off.toFixed(3),v:+B.v.toFixed(2)})}
 /* 5차 시험 후보(q.requireHit, 시험 환경에서만 켬): 플레이어가 그 경기에서 공을 한 번도 받지 않았으면 플레이어 득점을 인정하지 않고 다시 서브.
    받은 횟수는 기존 errN(플레이어 반사 수) 을 그대로 쓴다 → 새 상태값 없음, 예전 체크포인트 복구와 호환. 기본(없음·false)은 기존과 같다 */
 /* 5차 비교 후보 (q.pongRule, 시험 환경 전용, 기본 없음 = 기존):
    'moveHit'  — 그 경기에서 '입력으로 패들을 움직인 뒤 공을 받은' 적이 1번 이상이어야 득점
    'minMove'  — 이번 서브 뒤 패들 이동 거리가 q.minMove(px) 이상이어야 득점
    'idle'     — 마지막 실제 입력에서 q.idleSec 초가 지났으면 득점 무효 */
 function voidWhy(){if(q.rallyHit&&!((S.meHits|0)>0))return 'no-rally-hit';if(q.requireHit&&!(S.errN>0))return 'no-hit';const R=q.pongRule;if(!R)return null;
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
function simulatePong(q,o){o=o||{};const S=pongState(q,o.match|0),dt=PHYS.STEP,bot=o.passive?null:pongBot(S,q,o),lim=o.maxT||600;
 while(!S.over&&S.t<lim){if(bot)bot();S.step(dt)}return {winner:S.over,me:S.me,ai:S.ai,t:+S.t.toFixed(2),maxSpeed:S.maxSpeedSeen,hits:S.hits}}
function checkPong(p,res){return res&&res.me>=p.q.goal&&res.ai<p.q.goal}

/* ---------- 등록 ---------- */
const MODS={
 'mg2:angle':{params:angleParams,gen:genAngle,valid:validAngle,check:checkAngle,
  rules:(cf,p)=>({submit:'auto',attempts:cf.params.shots,attemptsLabel:'발사',goal:p.q.targets.length,scoreLabel:'목표물',memIntro:`발사 ${cf.params.shots}번 · 각도 ${cf.params.step}°씩`}),
  how:'대포 각도를 맞춰 목표물을 모두 맞혀요.',
  help:'각도만 바꿀 수 있고 힘은 늘 같아요. 대포를 끌거나 ◀ ▶ (방향키)로 각도를 정하고 발사(Space·Enter)해요. 맞히든 빗나가든 발사 1번이 줄어요. 방금 날아간 길이 남으니 보고 고쳐요. 장애물·받침대에 닿으면 그 발사는 끝나요. 발사 수 안에 목표물을 모두 맞히면 성공!'},
 'mg2:stacktower':{params:stackParams,gen:genStack,valid:validStack,check:checkStack,
  rules:cf=>({submit:'auto',lives:cf.params.lives,goal:cf.params.floors,scoreLabel:'층',memIntro:`목표 ${cf.params.floors}층`}),
  how:'움직이는 블록을 알맞을 때 떨어뜨려 탑을 쌓아요. 전체 도전 2번!',
  help:'블록이 좌우로 움직여요. 누르거나(터치·클릭) Space 를 누르면 떨어져요. 아래 블록과 겹친 부분만 남고 나머지는 잘려요. 거의 딱 맞추면 PERFECT! 너비가 그대로 남아요. 하나도 안 겹치면 그 도전은 끝 — 처음부터 한 번 더 할 수 있어요. 목표 층수를 쌓으면 성공!'},
 'mg2:pong':{params:pongParams,gen:genPong,valid:validPong,check:checkPong,
  rules:cf=>({submit:'auto',lives:cf.params.lives,livesLabel:'경기',goal:cf.params.goal,autoGoal:false,scoreLabel:'내 점수',memIntro:`${cf.params.goal}점 먼저 내기 · 경기 ${cf.params.lives}번`}),
  how:'패들로 공을 받아 넘겨요. 2점을 먼저 내면 이겨요. 경기 기회 2번!',
  help:'아래 패들이 내 것이에요. 마우스·손가락을 좌우로 움직이거나 ← → 키로 움직여요. 패들 끝에 맞으면 공이 비스듬히 날아가요. 그 랠리에서 내가 공을 한 번이라도 받아 넘겨야 점수가 나요 (안 받았는데 상대가 놓치면 다시 서브). 2점을 먼저 내면 성공! 지면 0:0 새 경기를 한 번 더 해요.'}};

Object.entries(MODS).forEach(([id,m])=>{if(!M.isImplemented(id))M.register(id,m)});

const API={PHYS,EPS,ST,ST_GROWTH,stackParams,stackSpeed,stackState,PG,pongParams,pongState,pongBot,simulatePong,createStepper,segCircle,segRect,rectHitsCircle,MODS,AN,AN_AGE,AN_GUIDE,AN_PLACE,placeKinds,AN_PART_S,AN_DIR_LEN,angleGrid,muzzle,posAt,simulate,solveAngle,aimGuide};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MG2PH=API;
})(typeof window!=='undefined'?window:globalThis);
