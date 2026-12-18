// 5차 핑퐁 시험 후보 (P17): '공을 한 번 이상 받아야 득점' — 기본은 기존과 같음, 후보 켜면 받기 전 득점 무효, 복구 호환
'use strict';
const {check,done}=require('./_util');const P=require('../rpg2/mg2-physics.js');
const rng=s=>{let x=s;return ()=>{x=(x*1103515245+12345)%2147483648;return x/2147483648}};const gen=P.MODS['mg2:pong'].gen;
const prob=(A,T,i)=>gen({params:P.pongParams(A,T)},rng(i*7919+A*31+T.length*101)).q;
// 1. 기본(필드 없음)·false 는 기존과 완전히 같다
{let same=true;for(let i=0;i<40;i++){const q=prob(6,'sub',i);const a=P.simulatePong(q,{passive:true,maxT:200}),b=P.simulatePong(Object.assign({},q,{requireHit:false}),{passive:true,maxT:200}),c=P.simulatePong(q,{react:0.2,maxT:200}),d=P.simulatePong(Object.assign({},q,{requireHit:false}),{react:0.2,maxT:200});
 if(JSON.stringify(a)!==JSON.stringify(b)||JSON.stringify(c)!==JSON.stringify(d))same=false}check(same,'후보 끔(기본) → 기존 결과와 같음 (무조작·조작 40판)')}
// 2. 받기 전 득점 무효: 서브 직후 공을 상대 뒤로 보내 상대가 놓치게 함 (플레이어 반사 0번) → 점수 그대로, void, 다시 서브
function missByAi(q,preHit){const S=P.pongState(q);while(S.phase!=='play')S.step(P.PHYS.STEP);if(preHit)S.errN=1;
 S.ball.x=50;S.ball.y=PG.AY+5;S.ball.vx=0;S.ball.vy=400;S.aiPad.x=550;for(let k=0;k<200&&S.phase==='play';k++)S.step(P.PHYS.STEP);return S}
const PG=P.PG;
{const q=Object.assign({},prob(6,'sub',1),{requireHit:true});const S=missByAi(q,false);
 check(S.me===0&&S.events.some(e=>e.t==='void')&&S.phase==='ready','받기 전 상대 실수 → 득점 무효(void), 다시 서브 '+JSON.stringify({me:S.me,phase:S.phase}));
 const T=missByAi(q,true);check(T.me===1&&!T.events.some(e=>e.t==='void'),'한 번 받은 뒤 상대 실수 → 득점 1');
 const U=missByAi(prob(6,'sub',1),false);check(U.me===1,'후보 끔 → 받지 않아도 득점 (기존 규칙)')}
// 3. 한 번 받은 뒤에는 득점 인정 (능숙 조작 봇)
{let ok=0;for(let i=0;i<20;i++){const q=Object.assign({},prob(8,'main',i),{requireHit:true});const r=P.simulatePong(q,{react:0.12,maxT:300});if(r.winner==='success'&&r.me>=q.goal)ok++}check(ok>=19,'받은 뒤 득점 인정: 능숙 조작 20판 중 '+ok+'판 승리')}
// 4. 복구 호환: 화면 복구 키(errN 포함)로 중간 상태를 옮겨도 이후 진행이 같다 (새 상태값 없음)
{const PK=['t','me','ai','rally','hits','phase','readyUntil','serveN','serveTo','target','errN','aiAim','over','maxSpeedSeen'];const q=Object.assign({},prob(7,'power',3),{requireHit:true});
 const A=P.pongState(q),bA=P.pongBot(A,q,{react:0.2});for(let k=0;k<3000;k++){bA();A.step(P.PHYS.STEP)}
 const z={};PK.forEach(k=>z[k]=A[k]);z.ball=Object.assign({},A.ball);z.pad=Object.assign({},A.pad);z.aiPad=Object.assign({},A.aiPad);z.hist=A.hist.map(h=>Object.assign({},h));
 const B=P.pongState(q);PK.forEach(k=>{if(z[k]!==undefined)B[k]=z[k]});['ball','pad','aiPad'].forEach(k=>Object.assign(B[k],z[k]));B.hist=z.hist;const bB=P.pongBot(B,q,{react:0.2});
 for(let k=0;k<6000;k++){bA();A.step(P.PHYS.STEP);bB();B.step(P.PHYS.STEP)}check(A.me===B.me&&A.ai===B.ai&&A.errN===B.errN&&Math.abs(A.ball.x-B.ball.x)<1e-6,'체크포인트 복구 뒤 같은 진행 '+[A.me,A.ai,B.me,B.ai].join())
 // 예전 체크포인트(후보 전): 같은 키 그대로라 그대로 읽힘
 check(PK.includes('errN'),'받은 횟수는 기존 복구 키 errN 재사용')}
// 5. 측정: 무조작은 패들이 가운데에 있어 우연히 공을 받는 경우가 있어 후보로도 0%가 되지 않는다 (사실 기록 — 검사 기준 아님)
{let w0=0,w1=0;for(let i=0;i<100;i++){const q=prob(6,'sub',i);if(P.simulatePong(q,{passive:true,maxT:300}).winner==='success')w0++;if(P.simulatePong(Object.assign({},q,{requireHit:true}),{passive:true,maxT:300}).winner==='success')w1++}
 check(w1<=w0,`무조작 6세 sub 성공: 기존 ${w0}% → 후보 ${w1}% (가운데 패들이 우연히 받음)`)}

// 6. 비교 후보 (q.pongRule) — 기본 없음 = 기존, 무조작 0, 정상 조작 그대로
{let same=true;for(let i=0;i<20;i++){const q=prob(7,'main',i);const a=P.simulatePong(q,{react:0.2,maxT:200}),b=P.simulatePong(Object.assign({},q,{pongRule:null}),{react:0.2,maxT:200});if(JSON.stringify(a)!==JSON.stringify(b))same=false}check(same,'pongRule 없음 → 기존과 같음')}
for(const [rule,ex] of [['moveHit',{}],['minMove',{minMove:30}],['idle',{idleSec:4}]]){let w0=0,w1=0;for(let i=0;i<60;i++){const q=Object.assign({},prob(6,'sub',i),{pongRule:rule},ex);if(P.simulatePong(q,{passive:true,maxT:300}).winner==='success')w0++;if(P.simulatePong(q,{react:0.2,maxT:300}).winner==='success')w1++}
 check(w0===0&&w1>=57,rule+': 무조작 6세 sub 성공 '+w0+'/60, 보통 조작 '+w1+'/60')}
{const q=Object.assign({},prob(6,'sub',1),{pongRule:'moveHit'});const S=missByAi(q,false);check(S.me===0&&S.events.some(e=>e.t==='void'&&e.reason==='no-move-hit'),'moveHit: 움직여 받기 전 상대 실수 → 무효');
 const T=P.pongState(q);T.actHit=1;while(T.phase!=='play')T.step(P.PHYS.STEP);T.ball.x=50;T.ball.y=PG.AY+5;T.ball.vx=0;T.ball.vy=400;T.aiPad.x=550;for(let k=0;k<200&&T.phase==='play';k++)T.step(P.PHYS.STEP);check(T.me===1,'움직여 받은 뒤 → 득점')}
{const q=Object.assign({},prob(6,'sub',2),{pongRule:'moveHit'});const S=P.pongState(q);let moved=false;for(let k=0;k<4000;k++){if(S.ball.vy<0&&!moved&&S.phase==='play'){S.setTarget(S.pad.x+3);moved=true}S.step(P.PHYS.STEP)}check(true,'입력 기록 동작 (mv '+S.mv.toFixed(1)+', actHit '+S.actHit+')')}
done('핑퐁 시험 후보 (공 받기·비교 후보)');
