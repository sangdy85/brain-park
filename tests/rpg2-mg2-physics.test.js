// Phase 27.5-4 물리·반응 게임 — 공통 실행 구조·설정·생성기·풀이 검증 검사 (Node, 화면 없음)
// 구분: [실행기] 고정 간격·프레임 상한·멈춤 / [충돌] 연속 판정 / [설정] 확정 표 / [생성기] 조합마다 여러 씨앗(고정 + 다양한 씨앗) / [규칙] 세션 / [경계] 비정상 난수
const path=require('path');
const {check,done}=require('./_util');
const M=require(path.join(__dirname,'../rpg2/mg2-core.js'));
require(path.join(__dirname,'../rpg2/mg2-puzzles.js'));require(path.join(__dirname,'../rpg2/mg2-memory.js'));
const PH=require(path.join(__dirname,'../rpg2/mg2-physics.js'));
const RNG=require(path.join(__dirname,'../rpg2/rng.js'));
const T=['sub','main','power','ult'],A=[6,7,8,9,10],ti=t=>T.indexOf(t);const J=x=>JSON.stringify(x);
const SEEDS=+process.env.P27_SEEDS||20;
// 다양한 씨앗: 고정 씨앗과 별도로 실행마다 다른 씨앗 (실패하면 씨앗을 출력해 재현)
const VSEED=+process.env.VSEED||(Date.now()%100000);console.log('  다양한 씨앗 기준값 VSEED='+VSEED);

/* ---------- [실행기] ---------- */
{const run=(fps,ms,o)=>{let n=0;const st=PH.createStepper(Object.assign({update:()=>n++},o||{}));let t=0;st.frame(0);const f=1000/fps;for(;t<ms-1e-9;){t+=f;st.frame(t)}return {n,simT:st.simT,st}};
 const r30=run(30,2000),r60=run(60,2000),r120=run(120,2000),r144=run(144,2000);
 check([r30,r60,r120,r144].every(r=>Math.abs(r.n-480)<=1),`[실행기] 2초: 30/60/120/144fps 모두 고정 간격 약 480번 (${r30.n}/${r60.n}/${r120.n}/${r144.n})`);
 {let n=0;const st=PH.createStepper({update:()=>n++});st.frame(0);st.frame(16);const a=n;st.frame(8016);check(n-a===Math.round(0.05/PH.PHYS.STEP)&&st.frames[st.frames.length-1].clamped,`[실행기] 8초 멈춤 뒤 한 프레임: 최대 0.05초(${n-a}번)만 계산`)}
 {let n=0;const st=PH.createStepper({update:()=>n++});st.frame(0);st.frame(100);const a=n;st.pause();st.frame(200);st.frame(5000);const b=n;st.resume();st.frame(9000);const c=n;st.frame(9016);
  check(b===a&&c===b&&n>c,'[실행기] 멈춤 동안 계산 없음, 다시 시작한 첫 프레임은 0초 (밀린 시간 반영 안 함)')}
 {let n=0;const st=PH.createStepper({update:()=>{n++;if(n===3)st.stop()}});st.frame(0);st.frame(50);check(n===3,'[실행기] 멈춘(stop) 뒤에는 남은 간격도 계산하지 않음')}
 {const st=PH.createStepper({update:()=>{}});st.frame(0);st.frame(-50);st.frame(10);check(st.simT>=0&&st.simT<0.02,'[실행기] 시간이 거꾸로 가도 음수 진행 없음')}}

/* ---------- [충돌] 연속 판정: 빠르게 지나가도 건너뛰지 않음 ---------- */
{check(PH.segCircle(0,0,1000,0,500,0,5)!=null,'[충돌] 한 간격에 1000 이동해도 반지름 5 원을 지나면 충돌');
 check(Math.abs(PH.segCircle(0,0,100,0,50,0,10)-0.4)<1e-9,'[충돌] 원: 처음 닿는 비율 0.4');check(PH.segCircle(0,20,100,20,50,0,10)===null,'[충돌] 원: 비껴가면 없음');
 check(PH.segRect(0,50,1000,50,{x:400,y:0,w:4,h:100},0)!=null,'[충돌] 두께 4 벽도 한 간격 1000 이동에서 충돌');
 check(Math.abs(PH.segRect(0,50,100,50,{x:40,y:0,w:10,h:100},8)-0.32)<1e-9,'[충돌] 사각형: 투사체 반지름만큼 넓혀 판정');check(PH.segRect(0,150,100,150,{x:40,y:0,w:10,h:100},8)===null,'[충돌] 사각형: 위로 지나가면 없음');
 check(PH.segRect(45,50,60,50,{x:40,y:0,w:10,h:100},0)===0,'[충돌] 시작점이 이미 안이면 0')}

/* ---------- [설정] ---------- */
{const rd=M.readiness({ignoreView:true});check(M.isImplemented('mg2:angle')&&!rd.ready&&M.liveEnabled()===false&&M.LIVE.enabled===false,`각도 조절 구현, 운영 활성화 꺼짐 (구현 ${rd.implemented}/15)`);
 const W={targets:[[1,1],[1,1],[1,2],[2,3]],obstacles:[[0,0],[0,1],[1,2],[2,3]],shots:[3,3,4,5],step:[5,3,2,1]};const bad=[];
 for(const a of A)for(const t of T){const c=M.config('mg2:angle',a,t),P=c.params,i=ti(t);if(c.timeSec!==null)bad.push(a+t+':time');
  if(J(P.targets)!==J(W.targets[i])||J(P.obstacles)!==J(W.obstacles[i])||P.shots!==W.shots[i]||P.step!==W.step[i])bad.push(a+t)}
 check(!bad.length,'[각도] 20조합: 목표물 수·장애물 수·발사 기회·조절 단위 = 확정 표, 시간 제한 없음 '+bad.join(','));
 const R=A.map(a=>M.config('mg2:angle',a,'main').params.targetR);check(R.every((r,i)=>i===0||r<=R[i-1])&&R[0]>=40&&R[4]<=24,`[각도] 나이별 목표물 크기: 큼 → 작음 (${R.join('/')})`);
 check(J(A.map(a=>M.config('mg2:angle',a,'sub').params.assist))===J(['full','part','dir','none','none']),'[각도] 조준 보조: 6세 전체 궤적·7세 일부·8세 방향·9~10세 없음');
 check(J(PH.angleGrid(5).slice(0,2))===J([10,15])&&PH.angleGrid(5).length===15&&PH.angleGrid(1).length===71&&PH.angleGrid(3)[0]===12&&PH.angleGrid(2)[0]===11&&PH.angleGrid(3).includes(45),'[각도] 조절 각도 = 45° ± 단위 × k, 10°~80° 안');
 const m=PH.muzzle(80),top=m.y+m.vy*m.vy/(2*PH.AN.G);check(top<PH.AN.H,`[각도] 80°에서도 최고 높이 ${top.toFixed(0)} < 화면 높이 ${PH.AN.H}`);
 const m45=PH.muzzle(45),tt=(m45.vy+Math.sqrt(m45.vy**2+2*PH.AN.G*(m45.y-PH.AN.PR)))/PH.AN.G;check(m45.x+m45.vx*tt>PH.AN.W,'[각도] 45°로 화면 끝까지 닿음 (모든 거리 사용 가능)')}

/* ---------- [생성기] 고정 씨앗 + 다양한 씨앗 ---------- */
let gen=0;
{const bad=[];let minWin=99,slow=0;
 const one=(a,t,seed)=>{const cf=M.config('mg2:angle',a,t),t0=Date.now();let p;try{p=M.makeProblem('mg2:angle',cf,{rng:RNG.seeded(seed),commit:false})}catch(e){bad.push(`${a}/${t}/${seed}:gen`);return}
  if(Date.now()-t0>3000)slow++;gen++;const q=p.q,P=cf.params,sv=PH.solveAngle(q);
  if(!(sv.min<=P.shots)||sv.deadEnd)bad.push(`${a}/${t}/${seed}:solve`);
  // 풀이 순서대로 실제로 쏴서 확인 (실제 각도 단위·충돌 순서)
  const seq=[];let mask=0;for(let k=0;k<q.targets.length;k++){const ang=sv.next(mask);if(ang==null)break;seq.push(ang);const s=PH.simulate(q,ang,q.targets.map((_,i)=>i).filter(i=>mask>>i&1));if(s.hit.type!=='target'){bad.push(`${a}/${t}/${seed}:seq`);break}mask|=1<<s.hit.i}
  if(!M.implOf('mg2:angle').check(p,seq))bad.push(`${a}/${t}/${seed}:check`);
  if(q.targets.some(c=>q.obstacles.some(o=>PH.rectHitsCircle(o,c,10))))bad.push(`${a}/${t}/${seed}:overlap`);
  minWin=Math.min(minWin,Math.max(...sv.windows))};
 for(const a of A)for(const t of T){for(let s=1;s<=SEEDS;s++)one(a,t,s*7919+a*31+ti(t));for(let s=0;s<5;s++)one(a,t,VSEED*13+s*104729+a*7+ti(t))}
 check(!bad.length&&!slow,`[각도] 20조합 × (고정 ${SEEDS} + 다양한 5) 씨앗: 기회 안에 풀이 가능·어떤 순서로 맞혀도 막힘 없음·실제 발사로 확인·겹침 없음 `+bad.slice(0,5).join(' '));
 check(minWin>=1,'[각도] 모든 문제: 처음부터 맞힐 수 있는 목표물이 있음')}
{// 단순 포물선이 지나간다고 풀이 가능으로 보지 않음: 목표물 앞을 벽으로 막으면 무효
 const cf=M.config('mg2:angle',6,'sub'),p=M.makeProblem('mg2:angle',cf,{rng:RNG.seeded(5),commit:false});const c=p.q.targets[0];
 const blocked=Object.assign({},p,{q:Object.assign({},p.q,{obstacles:[{x:230,y:0,w:40,h:560,kind:'wall'}]})});check(!M.implOf('mg2:angle').valid(blocked),'[각도] 장애물이 모든 길을 막으면 무효 (실제 충돌로 검사)');
 const over=Object.assign({},p,{q:Object.assign({},p.q,{obstacles:[{x:c.x-10,y:0,w:20,h:60,kind:'wall'}]})});check(!M.implOf('mg2:angle').valid(over),'[각도] 목표물과 장애물이 겹치면 무효');
 // 예상 궤적 = 실제 비행 (같은 계산)
 const g=PH.aimGuide(p.q,40,[]),s=PH.simulate(p.q,40,[]);check(J(g)===J(s.pts),'[각도] 6세 예상 궤적과 실제 비행 궤적이 같은 계산');
 const q7=Object.assign({},p.q,{assist:'part'}),g7=PH.aimGuide(q7,40,[]);check(g7.length>2&&g7.every(([x,y],i)=>{const r=PH.posAt(PH.muzzle(40),i*PH.PHYS.STEP*3);return Math.abs(r.x-x)<0.1&&Math.abs(r.y-y)<0.1}),'[각도] 7세 일부 궤적도 같은 계산');
 // 맞힌 목표물은 사라져 뒤 목표물을 막지 않음
 const q2={step:1,shots:3,assist:'none',obstacles:[],targets:[{x:500,y:20,r:20},{x:560,y:20,r:20}]};const sA=PH.simulate(q2,40,[]),sB=PH.simulate(q2,40,sA.hit.type==='target'?[sA.hit.i]:[]);
 check(sA.hit.type==='target'||sB.hit.type!=='target'||sA.hit.i!==sB.hit.i,'[각도] 맞힌 목표물은 다음 발사에서 충돌 대상이 아님')}
{// 비정상 난수: 멈추지 않음 (null 이거나 유효한 문제)
 const mk={zero:()=>()=>0,max:()=>()=>0.9999999999,half:()=>()=>0.5,rep2:()=>{let i=0;return ()=>[0.1,0.7][i++%2]}};const bad=[];
 for(const [nm,f] of Object.entries(mk))for(const a of A)for(const t of T){const cf=M.config('mg2:angle',a,t),t0=Date.now(),p=M.implOf('mg2:angle').gen(cf,f());if(Date.now()-t0>5000)bad.push(nm+a+t+':slow');
  if(p){p.cfg=cf;if(!M.implOf('mg2:angle').valid(p))bad.push(nm+a+t+':invalid')}}
 check(!bad.length,'[각도] 고정·반복 난수: 무한 반복 없음, 만든 문제는 유효 '+bad.slice(0,4).join(' '))}

/* ---------- [규칙] 세션 ---------- */
{const cf=M.config('mg2:angle',10,'ult'),p=M.makeProblem('mg2:angle',cf,{rng:RNG.seeded(77),commit:false}),R=M.implOf('mg2:angle').rules(cf,p);
 check(R.attempts===5&&R.goal===p.q.targets.length&&R.submit==='auto','[각도] 규칙: 기회 = 발사 5·목표 = 목표물 수');
 let t=0;const S=M.createSession('mg2:angle',cf,{now:()=>t,rules:R});S.start();check(S.phase==='play'&&S.deadline===null,'[각도] 풀이 시간 제한 없음');
 const n=p.q.targets.length;for(let k=0;k<5-n;k++)S.submit(false);check(S.phase==='play'&&S.attempts===n,'[각도] 빗나감: 기회만 줄고 계속');
 for(let k=0;k<n-1;k++)S.submit(true);check(S.phase==='play'&&S.attempts===1,'[각도] 마지막 기회 전까지 진행');const r=S.submit(true);check(r==='success'&&S.result==='success','[각도] 마지막 기회에 마지막 목표물 → 성공 우선');
 const S2=M.createSession('mg2:angle',cf,{now:()=>t,rules:R});S2.start();for(let k=0;k<4;k++)S2.submit(false);S2.submit(true);check(n===1?S2.result==='success':S2.result==='fail','[각도] 기회 소진·목표물 남음 → 실패');
 t=1e9;S2.tick();check(S2.result===(n===1?'success':'fail'),'[각도] 시간이 아무리 흘러도 시간 초과 없음')}


/* ===================== 스택타워 ===================== */
{const W={floors:[3,5,8,12],width:[0.5,0.45,0.4,0.35],mult:[1,1.1,1.2,1.3],up:[0,0.03,0.04,0.05]},AG={6:[0.25,0.05],7:[0.30,0.04],8:[0.35,0.03],9:[0.40,0.025],10:[0.45,0.02]};const bad=[];
 for(const a of A)for(const t of T){const c=M.config('mg2:stacktower',a,t),P=c.params,i=ti(t);if(c.timeSec!==null)bad.push(a+t+':time');
  if(P.floors!==W.floors[i]||P.initW!==W.width[i]||P.mult!==W.mult[i]||P.up!==W.up[i]||P.baseSpeed!==AG[a][0]||P.perfectTol!==AG[a][1]||Math.abs(P.speed-AG[a][0]*W.mult[i])>1e-9)bad.push(a+t)}
 check(!bad.length,'[스택] 20조합: 목표 층수·초기 너비·속도 배율·층당 증가·나이별 속도·완벽 오차 = 확정 표, 시간 제한 없음 '+bad.join(','));
 check(M.config('mg2:stacktower',8,'main').params.growth==='linear','[스택] 층당 속도 증가 누적: 임시 구현값 선형 (확정 아님)')}
const stk=(a,t,seed)=>{const cf=M.config('mg2:stacktower',a,t);return M.makeProblem('mg2:stacktower',cf,{rng:RNG.seeded(seed||1),commit:false})};
{const p=stk(6,'main',3),q=p.q,S=PH.stackState(q),k0=S.top();check(Math.abs(k0.w-450)<1e-9&&Math.abs(k0.x-275)<1e-9,'[스택] 바닥 블록: 초기 너비 45% (450), 가운데');
 // 속도: 6세 주 = 0.25 × 1.1 = 게임판 폭 0.275/초
 const t0=S.spawnAt+PH.ST.SPAWN+0.01,x0=S.blockAt(t0).x,x1=S.blockAt(t0+0.1).x;check(Math.abs(Math.abs(x1-x0)-27.5)<1e-6,`[스택] 6세 주 첫 블록 속도 = 폭 27.5%/초 (0.1초에 ${Math.abs(x1-x0).toFixed(3)})`);
 check(S.drop(S.spawnAt+0.05)===null,'[스택] 놓은 직후(0.15초 안) 입력: 처리 안 함');
 // 완벽: 오차 4%?(6세 5%) 안 → 정렬·너비 유지
 const tol=q.tol*k0.w;let t=S.timeAt(k0.x+tol*0.98,0);let r=S.drop(t);check(r.type==='perfect'&&r.x===k0.x&&r.w===k0.w&&S.combo===1,`[스택] 완벽 범위 안(왼쪽 끝 차이 ${(tol*0.98).toFixed(2)} ≤ ${tol.toFixed(2)}): 아래에 정렬·너비 유지`);
 const k1=S.top();t=S.timeAt(k1.x+tol*1.05,t);r=S.drop(t);check(r.type==='cut'&&Math.abs(r.w-(k1.w-tol*1.05))<1e-9&&Math.abs(r.x-(k1.x+tol*1.05))<1e-9&&Math.abs(r.cut.w-tol*1.05)<1e-9&&S.combo===0,'[스택] 범위 밖: 실제 겹침만 남김·잘린 조각 = 어긋난 만큼');
 const nb=S.blockAt(t+1);check(Math.abs(nb.w-r.w)<1e-12,'[스택] 다음 블록 너비 = 남은 너비 (늘어나지 않음)');
 // 층당 속도 증가 (선형): k=2 → 1 + 0.03 × 2
 const v2=PH.stackSpeed(q,2);check(Math.abs(v2-0.275*1000*1.06)<1e-9,`[스택] 3번째 블록 속도 = 초기 × (1 + 3% × 2) (${v2.toFixed(2)})`)}
{// 겹침 0 → 실패, 아주 작은 양의 겹침은 성공 (부동소수점). 완전히 벗어날 수 있게 바닥 너비 200(게임판 20%)으로 검사
 const p=stk(10,'ult',4),q=Object.assign({},p.q,{initW:200});const S=PH.stackState(q),b=S.top();let t=S.timeAt(b.x+b.w,0);const r=S.drop(t);check(r&&r.type==='miss'&&S.over==='fail','[스택] 딱 붙기만 함(겹침 0): 실패');
 const S2=PH.stackState(q),b2=S2.top();const t2=S2.timeAt(b2.x+b2.w-1e-6,0);const r2=S2.drop(t2);check(r2&&r2.type==='cut'&&r2.w>0&&r2.w<1e-5&&!S2.over,`[스택] 겹침 0.000001: 실패 아님 (남은 너비 ${r2&&r2.w.toExponential(2)}), 최소 너비 패배 없음`);
 const t3=S2.timeAt(S2.top().x,t2+0.2);const r3=S2.drop(t3);check(r3&&r3.type==='perfect'&&!S2.over,'[스택] 아주 좁은 블록도 계속 쌓을 수 있음')}
{// 목표 층수: 바닥 제외, 마지막 층에서 성공
 let okAll=true;for(const a of A)for(const t of T){const p=stk(a,t,a*10+ti(t)),S=PH.stackState(p.q);let tt=0;for(let k=0;k<p.q.floors;k++){tt=S.timeAt(S.top().x+((k%2)?3:-3),tt+0.01);S.drop(tt);if(k<p.q.floors-1&&S.over)okAll=false}
  if(S.over!=='success'||S.tower.length-1!==p.q.floors)okAll=false}
 check(okAll,'[스택] 20조합: 목표 층수만큼 놓으면 성공 (바닥 블록은 세지 않음)');
 const p=stk(9,'power',6),S=PH.stackState(p.q);const times=[];let tt=0;for(let k=0;k<p.q.floors;k++){tt=S.timeAt(S.top().x+1,tt+0.01);times.push(tt);S.drop(tt)}check(M.implOf('mg2:stacktower').check(p,times),'[스택] 판정 함수: 같은 입력 시각 → 성공');
 // 다양한 씨앗
 let bad=0;for(const a of A)for(const t of T)for(let s=0;s<5;s++){const pp=stk(a,t,VSEED*7+s*31+a),Sx=PH.stackState(pp.q);if(!M.implOf('mg2:stacktower').valid(pp))bad++;let t1=0;for(let k=0;k<pp.q.floors;k++){t1=Sx.timeAt(Sx.top().x-2,t1+0.01);Sx.drop(t1)}if(Sx.over!=='success')bad++}
 check(!bad,'[스택] 다양한 씨앗 100판: 유효·풀이 가능')}
{const cf=M.config('mg2:stacktower',8,'power'),p=M.makeProblem('mg2:stacktower',cf,{rng:RNG.seeded(2),commit:false}),R=M.implOf('mg2:stacktower').rules(cf,p);
 let t=0;const S=M.createSession('mg2:stacktower',cf,{now:()=>t,rules:R});S.start();check(R.goal===8&&S.phase==='play'&&S.deadline===null,'[스택] 규칙: 목표 8층·시간 제한 없음');
 for(let k=0;k<7;k++)S.answerCorrect();check(S.phase==='play','[스택] 7층: 진행');S.answerCorrect();check(S.result==='success','[스택] 8층: 성공')}

/* ===================== 핑퐁 ===================== */
{const AG={6:[0.35,0.40,0.25],7:[0.40,0.36,0.30],8:[0.45,0.32,0.35],9:[0.50,0.28,0.40],10:[0.55,0.25,0.45]},TT={goal:[1,2,3,5],ball:[1,1.1,1.2,1.3],ai:[1,1.1,1.2,1.3],pad:[1,0.95,0.9,0.85],inc:[0.03,0.05,0.07,0.10]};const bad=[];
 for(const a of A)for(const t of T){const c=M.config('mg2:pong',a,t),P=c.params,i=ti(t),g=AG[a];if(c.timeSec!==null)bad.push(a+t+':time');
  if(P.goal!==TT.goal[i]||Math.abs(P.ballSpeed-g[0]*TT.ball[i])>1e-9||Math.abs(P.padW-g[1]*TT.pad[i])>1e-9||Math.abs(P.aiSpeed-g[2]*TT.ai[i])>1e-9||P.inc!==TT.inc[i]||P.maxMul!==2)bad.push(a+t)}
 check(!bad.length,'[핑퐁] 20조합: 목표 점수·공 속도·패들 너비·AI 속도·반사당 증가·최대 2배 = 확정 표, 시간 제한 없음 '+bad.join(','))}
const png=(a,t,seed)=>{const cf=M.config('mg2:pong',a,t);return M.makeProblem('mg2:pong',cf,{rng:RNG.seeded(seed||1),commit:false})};
const PG=PH.PG,meY=PG.PY+PG.PH/2+PG.BR,dt=PH.PHYS.STEP;
const playTo=(S,cond,lim)=>{let n=0;while(!cond()&&n++<(lim||240*20))S.step(dt);return cond()};
{const p=png(8,'main',2),q=p.q,S=PH.pongState(q);
 check(playTo(S,()=>S.phase==='play')&&Math.abs(S.ball.v-q.v0)<1e-9&&S.ball.vy<0&&Math.abs(S.t-PG.READY)<0.01,'[핑퐁] 시작: 준비 1초 뒤 플레이어 쪽으로 초기 속도 서브');
 // 벽 반사
 S.ball.x=PG.W-PG.BR-1;S.ball.y=450;S.ball.vx=300;S.ball.vy=-100;S.step(dt);check(S.ball.vx<0&&S.ball.x<=PG.W-PG.BR,'[핑퐁] 오른쪽 벽: 반사, 판 안');
 S.ball.x=PG.BR+1;S.ball.vx=-300;S.step(dt);check(S.ball.vx>0&&S.ball.x>=PG.BR,'[핑퐁] 왼쪽 벽: 반사');
 // 패들 가운데: 거의 수직 반사 + 속도 증가
 const hit=(off,v)=>{const T=PH.pongState(q);playTo(T,()=>T.phase==='play');T.setTarget(300);T.step(dt);T.ball.x=300+off;T.ball.y=meY+v*dt*0.5;T.ball.vx=0;T.ball.vy=-v;T.ball.v=v;const h0=T.hits;T.step(dt);return {T,hit:T.hits-h0}};
 let h=hit(0,q.v0);check(h.hit===1&&Math.abs(h.T.ball.vx)<1e-6&&h.T.ball.vy>0&&Math.abs(h.T.ball.v-q.v0*(1+q.inc))<1e-9,'[핑퐁] 패들 가운데: 수직 반사·속도 +5%');
 h=hit(q.padW/2,q.v0);check(h.hit===1&&Math.abs(Math.atan2(h.T.ball.vx,h.T.ball.vy)*180/Math.PI-60)<1e-6,'[핑퐁] 패들 끝: 60° 반사');
 h=hit(q.padW/2+PG.BR*0.9,q.v0);check(h.hit===1&&Math.abs(Math.atan2(h.T.ball.vx,h.T.ball.vy)*180/Math.PI-60)<1e-6,'[핑퐁] 패들 모서리(공 반지름 안): 반사, 각도 60°로 제한');
 h=hit(q.padW/2+PG.BR+2,q.v0);check(h.hit===0,'[핑퐁] 모서리 밖: 놓침');
 h=hit(-q.padW/4,q.v0);check(h.T.ball.vx<0,'[핑퐁] 왼쪽에 맞으면 왼쪽으로');
 // 고속 관통 방지: 한 간격에 패들 두께보다 훨씬 많이 이동
 h=hit(0,20000);check(h.hit===1&&h.T.ball.vy>0,'[핑퐁] 초고속(한 간격 83 이동, 패들 두께 18): 관통 없이 반사');
 // 같은 충돌로 두 번 반사·중복 가속 없음
 {const T=h.T,v=T.ball.v,hh=T.hits;for(let k=0;k<5;k++)T.step(dt);check(T.hits===hh&&T.ball.v===v,'[핑퐁] 반사 직후 몇 간격: 다시 반사·가속 없음')}
 // 2배 상한
 {const T=PH.pongState(q);playTo(T,()=>T.phase==='play');for(let k=0;k<40;k++){T.setTarget(300);T.step(dt);T.ball.x=300;T.ball.y=meY+1;T.ball.vx=0;T.ball.vy=-T.ball.v;T.step(dt)}check(Math.abs(T.ball.v-2*q.v0)<1e-9,`[핑퐁] 40번 반사: 속도 = 초기의 2배에서 멈춤`)}
 // 점수 한 번·속도 초기화
 {const T=PH.pongState(q);playTo(T,()=>T.phase==='play');T.ball.v=q.v0*1.7;T.ball.x=20;T.ball.y=30;T.ball.vx=0;T.ball.vy=-500;T.setTarget(500);playTo(T,()=>T.phase==='ready');const ai1=T.ai;for(let k=0;k<60;k++)T.step(dt);
  check(ai1===1&&T.ai===1&&T.me===0,'[핑퐁] 놓침: 상대 1점, 두 번 오르지 않음');playTo(T,()=>T.phase==='play');check(Math.abs(T.ball.v-q.v0)<1e-9&&T.ball.vy<0,'[핑퐁] 다음 서브: 초기 속도, 실점한 쪽으로')}
 // 패들 판 밖 금지
 {const T=PH.pongState(q);T.setTarget(-999);T.step(dt);const a=T.pad.x;T.setTarget(99999);T.step(dt);check(Math.abs(a-q.padW/2)<1e-9&&Math.abs(T.pad.x-(PG.W-q.padW/2))<1e-9,'[핑퐁] 패들은 게임판 밖으로 못 나감');
  T.setHold(1);for(let k=0;k<2000;k++)T.step(dt);check(T.pad.x<=PG.W-q.padW/2+1e-9&&T.aiPad.x>=q.aiW/2-1e-9&&T.aiPad.x<=PG.W-q.aiW/2+1e-9,'[핑퐁] 키보드로 계속 밀어도·AI 도 판 안')}}
{// 실제 AI 상대: 입력 시뮬레이션 플레이어가 20조합 모두 이김, 가만히 있으면 AI 가 이김 (고정 씨앗 + 다양한 씨앗)
 const res=[];let botLose=[],passiveWin=0,games=0;
 for(const a of A)for(const t of T)for(const seed of [a*100+ti(t)+1,VSEED+a*17+ti(t)]){const p=png(a,t,seed);const r=PH.simulatePong(p.q,{});games++;if(r.winner!=='success')botLose.push(`${a}/${t}/${seed}`);
  const r2=PH.simulatePong(p.q,{passive:true});if(r2.winner!=='fail')passiveWin++;if(!M.implOf('mg2:pong').check(p,r))botLose.push('check');res.push(r.t)}
 check(!botLose.length,`[핑퐁] 입력 시뮬레이션 플레이어: ${games}판 모두 AI 를 이김 (평균 ${(res.reduce((x,y)=>x+y)/res.length).toFixed(0)}초) `+botLose.slice(0,3).join(' '));
 check(passiveWin<=games*0.2,`[핑퐁] 패들을 움직이지 않으면 AI 가 이김 (${games-passiveWin}/${games}판)`);
 // 플레이어 선취 = 성공, AI 선취 = 실패 (세션)
 const cf=M.config('mg2:pong',7,'power'),p=png(7,'power',9),R=M.implOf('mg2:pong').rules(cf,p);let t=0;const S=M.createSession('mg2:pong',cf,{now:()=>t,rules:R});S.start();
 S.answerCorrect();S.answerCorrect();check(S.phase==='play'&&R.goal===3,'[핑퐁] 2점: 진행');S.answerCorrect();check(S.result==='success','[핑퐁] 목표 3점 먼저: 성공');
 const S2=M.createSession('mg2:pong',cf,{now:()=>t,rules:R});S2.start();S2.fail('ai');check(S2.result==='fail','[핑퐁] AI 먼저 목표: 실패');t=1e9;S2.tick();check(S2.result==='fail','[핑퐁] 시간 초과 없음')}
{// 긴 랠리: AI 가 완벽(지연·오차 0, 아주 빠름)해도 물리 상태 정상 (판 안, 세로 속도 ≥ 절반, 2배 상한, 숫자 정상)
 const p=png(10,'ult',5),q=Object.assign({},p.q,{aiDelay:0,aiErr:0,aiV:1e6,goal:999});const S=PH.pongState(q),bot=PH.pongBot(S,q,{react:0,edge:0.3});let bad=0,minVy=1,n=0;
 while(S.t<300){bot();S.step(dt);const B=S.ball;if(S.phase==='play'){if(!isFinite(B.x+B.y+B.vx+B.vy)||B.x<PG.BR-1e-6||B.x>PG.W-PG.BR+1e-6||B.v>2*q.v0+1e-9)bad++;minVy=Math.min(minVy,Math.abs(B.vy)/B.v);n++}}
 check(!bad&&S.hits>200&&minVy>=0.5-1e-9,`[핑퐁] 5분 긴 랠리(${S.hits}번 반사): 판 안·속도 상한·세로 속도 ≥ ${minVy.toFixed(2)} (수평 무한 랠리 없음)`)}
{// 프레임 무관: 같은 입력(간격마다)이면 실행기 fps 와 상관없이 같은 경기
 const p=png(9,'main',3);const run=fps=>{const S=PH.pongState(p.q),bot=PH.pongBot(S,p.q,{});const st=PH.createStepper({update:d=>{bot();S.step(d)}});let ts=0;st.frame(0);while(!S.over&&S.t<400){ts+=1000/fps;st.frame(ts)}return J([S.over,S.me,S.ai,S.hits,+S.t.toFixed(3)])};
 const a=run(30),b=run(60),c=run(120),d=run(47);check(a===b&&b===c&&c===d,`[핑퐁] 30/60/120/47fps: 같은 경기 결과 ${b}`)}
{const bad=[];for(const id of ['mg2:stacktower','mg2:pong'])for(const [nm,f] of Object.entries({zero:()=>()=>0,max:()=>()=>0.9999999999}))for(const a of A)for(const t of T){const cf=M.config(id,a,t),p=M.implOf(id).gen(cf,f());if(p){p.cfg=cf;if(!M.implOf(id).valid(p))bad.push(id+nm+a+t)}else bad.push(id+nm+a+t+':null')}
 check(!bad.length,'[스택·핑퐁] 고정 난수에서도 바로 유효한 문제 '+bad.slice(0,3).join(' '))}
{const all=M.allConfigs(),real=all.filter(c=>c.params),none=all.filter(c=>!c.params);const NEW=['mg2:angle','mg2:stacktower','mg2:pong'];
 check(real.length===220&&NEW.every(id=>real.filter(c=>c.id===id).length===20),`[설정] 실제 난이도 220조합 (기존 160 + 물리 60) (${real.length})`);
 check(none.length===80&&new Set(none.map(c=>c.id)).size===4&&none.every(c=>c.pending.includes('params')),'[설정] 미구현 4종 80조합 params:null');
 const rd=M.readiness({ignoreView:true});check(rd.implemented===11&&rd.missing.length===4&&!rd.ready&&M.liveEnabled()===false,`[설정] 구현 11/15, 운영 활성화 꺼짐`)}
console.log(`  [생성기] ${gen}개`);
done('rpg2-mg2-physics');
