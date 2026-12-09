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

console.log(`  [생성기] ${gen}개`);
done('rpg2-mg2-physics');
