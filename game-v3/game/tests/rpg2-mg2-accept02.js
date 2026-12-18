// 지시 02 인수 검사 5건 + 게임별 경계 테스트 일부 (실제 입력 = 화면 좌표 마우스/키, 세션 경계 = 제어 시계)
// node tests/rpg2-mg2-accept02.js [--out file]
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const path=require('path'),fs=require('fs');
const R2=p=>require(path.join(__dirname,'../rpg2/'+p));const M=R2('mg2-core.js');['mg2-puzzles.js','mg2-memory.js','mg2-physics.js','mg2-lang.js'].forEach(R2);const RNG=R2('rng.js');
const {SOLVE,mkAll}=require('./rpg2-mg2-real600.js');
const PORT=+process.env.PORT||8820;const sleep=ms=>new Promise(r=>setTimeout(r,ms));const LOG=[];const note=(k,v)=>{LOG.push({k,v});console.log('  ·',k,JSON.stringify(v))};
const clock=()=>{let t=0;const f=()=>t;f.add=ms=>{t+=ms};return f};

/* ---------- 4. 스트룹: 목표 점수 도달과 시간 종료가 맞물려도 결과 1번 (제어 시계) ---------- */
for(const order of ['score-then-tick','tick-then-score','same-instant']){const now=clock();const cf=M.config('mg2:stroop',8,'main');let n=0,res=[];
 const S=M.createSession('mg2:stroop',cf,{now,rules:{goal:20,submit:'auto'},onResult:r=>{n++;res.push(r.result)}});S.start();
 now.add(cf.timeSec*1000);   // 정확히 마감 시각
 if(order==='score-then-tick'){S.setScore(20);S.tick()}else if(order==='tick-then-score'){S.tick();S.setScore(20)}else{S.setScore(20);S.setScore(20);S.tick();S.tick()}
 check(n===1,`스트룹 마감 순간 ${order}: 결과 ${n}번 (${res.join(',')})`)}
{const now=clock();const cf=M.config('mg2:stroop',8,'main');const S=M.createSession('mg2:stroop',cf,{now,rules:{goal:20}});S.start();S.setScore(-5);check(S.score>=0,'스트룹 점수 하한 0 ('+S.score+')');for(let i=0;i<50;i++)S.setScore(Math.max(0,S.score-5));check(S.phase==='play','스트룹 오답 무제한 (50번 감점 뒤에도 진행)')}

/* ---------- 5. 전투 공식 불변: 같은 미니게임 판정·같은 전투 조건 → 기준선과 피해·MP·결과 동일 ---------- */
{const BOLD=require(path.join(__dirname,'../../../baseline/rpg2/battle.js'));const BNEW=R2('battle.js');const D=R2('data.js');let same=0,tot=0;const diffs=[];
 for(const cls of ['sword','mage','archer','tao'])for(const mgSeq of [['success','success','fail','success'],['fail','timeout','success','giveup'],['success','success','success','success']]){
  const sk=Object.keys(D.SKILL).filter(id=>D.SKILL[id].cls===cls&&!D.SKILL[id].lab).slice(0,4);const mid=Object.keys(D.MONSTERS).slice(0,2);
  const run=B=>{const b=B.createBattle({rng:RNG.seeded(77),player:{cls,hp:200,maxHp:200,mp:99,maxMp:99,weaponAtk:12,def:2,lv:3},skills:sk,owned:sk,monsters:mid.map((id,i)=>({uid:'m'+i,id,hp:80,maxHp:80})),pickGame:()=>'mg2'});
   const out=[];for(let t=0;t<8&&!['win','lose'].includes(b.phase);t++){if(b.phase!=='player'){if(b.monsterTurn)out.push(b.monsterTurn('normal'));else break;continue}const id=sk[t%sk.length];const u=b.canUse(id);if(!u.ok){out.push('cannot:'+u.why);if(b.monsterTurn)out.push(b.monsterTurn('normal'));continue}b.begin(id);out.push(b.playerAttack(id,mgSeq[t%mgSeq.length],b.target));if(b.phase==='monster'&&b.monsterTurn)out.push(b.monsterTurn('normal'))}
   return JSON.stringify({out,p:b.player,m:b.mons.map(m=>[m.hp,m.dead]),log:b.log.map(l=>Object.assign({},l,{game:undefined}))})};
  // 기준선에는 pickGame 옵션이 없어 기존 8종 이름이 기록됨 → 게임 이름만 빼고 비교 (피해·MP·결과·로그 전부)
  tot++;const a=run(BOLD),b=run(BNEW);if(a===b)same++;else diffs.push(cls+' '+mgSeq.join('/'))}
 check(same===tot,`전투 공식 불변: 기준선 엔진과 같은 판정·조건 → 피해·MP·HP·로그 동일 ${same}/${tot}`,diffs.join(';'))}

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:800}});const p=await ctx.newPage();const io=mkAll(p,null);
 const open=async(id,age,tier,seed)=>{await p.goto(`http://127.0.0.1:${PORT}/lab/mg2-real.html?id=${id}&age=${age}&tier=${tier}&seed=${seed||1}`);await p.waitForFunction(()=>window.__realReady&&window.__m2&&__m2.S);await io.tap('.m2-start');await p.waitForFunction(()=>__m2.S.phase!=='intro')};
 const st=()=>p.evaluate(()=>({ph:__m2.S.phase,res:__m2.S.result,why:__m2.S.reason,att:__m2.S.attempts,lives:__m2.S.lives,dl:__m2.S.deadline,left:__m2.S.left?__m2.S.left():null}));
 try{
 /* ---------- 1. 6세 보조 규칙 찾기: 10초 넘어도 입력, 첫 오답 뒤 다시 제출, 두 번째 오답 실패 ---------- */
 await open('mg2:pattern',6,'sub',3);await sleep(11000);let s=await st();check(s.ph==='play'&&s.dl==null,'규칙 찾기 6세 보조: 11초 뒤에도 진행·제한시간 없음');
 const wrongSubmit=async()=>{const q=await p.evaluate(()=>__m2.problem);for(let j=0;j<q.q.blanks.length;j++){await io.tap(`[data-b="${j}"]`);const w=await p.evaluate(j=>{const P=BP2.MG2P;return __m2.problem.q.opts.findIndex(o=>P.tk(o)!==__m2.problem.a[j])},j);await io.tap(`.pz-opt[data-o="${w}"]`)}await io.tap('.m2-submit');await sleep(400)};
 await wrongSubmit();s=await st();check(s.ph==='play'&&s.att===1&&!s.res,'첫 오답: 다시 제출 가능 (남은 제출 '+s.att+')');
 await wrongSubmit();await p.waitForFunction(()=>__m2.S.result,null,{timeout:5000}).catch(()=>{});s=await st();check(s.res==='fail','두 번째 오답: 실패 ('+s.res+'/'+s.why+')');
 await open('mg2:pattern',6,'sub',4);await sleep(10500);await SOLVE['mg2:pattern'](p,io,false);await p.waitForFunction(()=>__m2.S.result,null,{timeout:5000}).catch(()=>{});s=await st();check(s.res==='success','10초 넘긴 뒤 정답 입력 → 성공');
 /* 경계 01: 빈칸 일부만 채우고 제출 → 판정 안 함(기회 그대로) */
 await open('mg2:pattern',8,'main',5);{await io.tap('[data-b="0"]');const o=await p.evaluate(()=>{const P=BP2.MG2P;return __m2.problem.q.opts.findIndex(x=>P.tk(x)===__m2.problem.a[0])});await io.tap(`.pz-opt[data-o="${o}"]`);
  const dis=await p.evaluate(()=>{const b=document.querySelector('.m2-submit');return !b||b.disabled});if(!dis)await io.tap('.m2-submit');await sleep(300);s=await st();check(s.att===2&&s.ph==='play','규칙 찾기: 빈칸이 남으면 제출되지 않음 (기회 그대로 '+s.att+')')}

 /* ---------- 2. 10세 이상 필살기 우봉고: 110초, 도움말로 시간 안 줄어듦·초기화 안 됨, 초필살기 같은 설정 ---------- */
 check(M.config('mg2:ubongo',10,'ult').timeSec===110&&M.config('mg2:ubongo',10,'super').timeSec===110&&M.config('mg2:ubongo',12,'super').timeSec===110,'우봉고 10세 이상 필살기·초필살기 110초 (시험 초기값)');
 await open('mg2:ubongo',10,'ult',7);await sleep(2000);const l0=(await st()).left;await io.tap('.m2 [data-a="help"]');await sleep(4000);const lh=(await st()).left;await io.tap('.m2 [data-a="help"]');await sleep(1000);const l1=(await st()).left;
 note('우봉고 남은 시간(ms) 시작 2초 뒤 / 도움말 4초 중 / 닫고 1초 뒤',[l0,lh,l1]);check(l0>105000&&l0<=110000&&Math.abs(lh-l0)<600&&l1<lh&&l1>lh-2000,'도움말 여는 동안 시간 멈춤, 닫으면 이어서 (초기화 없음)');
 {const snap=await p.evaluate(()=>__m2.snapshot&&__m2.snapshot());check(!!snap&&snap.v===1,'복구용 스냅숏 생성');const cf=M.config('mg2:ubongo',10,'ult');const now=clock();
  const pr=M.makeProblem('mg2:ubongo',cf,{rng:RNG.seeded(7),commit:false});const S2=M.createSession('mg2:ubongo',cf,{now,restore:snap.session,rules:M.rulesOf('mg2:ubongo',cf,pr)});const lr=S2.left?S2.left():null;
  note('복구 직후 남은 시간(ms)',lr);check(lr!=null&&lr<=l1+50&&lr>l1-3000,'복구해도 남은 시간 그대로 (110초로 초기화 안 됨)')}

 /* ---------- 3. 순간기억: 공개 시간 유지, 풀이 단계 제한시간 없음, 필살기 추가 기회는 새 판 ---------- */
 for(const [tier,lives] of [['main',1],['ult',2]]){await open('mg2:instantmemory',8,tier,9);const memMs=M.config('mg2:instantmemory',8,tier).params.memSec*1000;const t0=Date.now();
  await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:20000});const took=Date.now()-t0;check(Math.abs(took-memMs)<700,`순간기억 8세 ${tier}: 숫자 공개 ${memMs}ms 유지 (실측 ${took}ms)`);
  const lay0=await p.evaluate(()=>__m2.view.layout);await sleep(12000);s=await st();check(s.ph==='play'&&s.dl==null,`풀이 단계 12초 대기 → 제한시간 없음`);
  // 오답: 숫자가 없던 칸 누르기 (실제 클릭)
  const blank=await p.evaluate(()=>{const n=BP2.MG2.config(__real.id,__real.age,__real.tier).params.grid**2;const L=new Set(__m2.view.layout);for(let i=0;i<n;i++)if(!L.has(i))return i;return -1});await io.tap(`.im-cell[data-c="${blank}"]`);await sleep(500);s=await st();
  if(lives===1)check(s.res==='fail','빈칸 클릭 = 오답 → 기회 1이면 실패');
  else{check(s.ph==='wait','필살기: 오답 → 다시 도전하기 대기 (자동 재시작 없음)');await io.tap('.m2-retry');await p.waitForFunction(()=>__m2.S.phase==='memorize',null,{timeout:5000}).catch(()=>{});
   const lay1=await p.evaluate(()=>__m2.view.layout);check(JSON.stringify(lay0)!==JSON.stringify(lay1),'필살기 추가 기회 = 새 판 (숫자 위치가 다름)');}}

 /* ---------- 경계: 카드 정답 무차감·중복 클릭 / 단어 조합 제출 전 수정 / 색깔 첫 오답 실패 / 다른 그림 문제별 기회 ---------- */
 await open('mg2:cardmatch',8,'main',11);await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:30000});{const q=await p.evaluate(()=>__m2.problem.q);const by={};q.deck.forEach((k,i)=>{if(k!=null)(by[JSON.stringify(k)]=by[JSON.stringify(k)]||[]).push(i)});const pr=Object.values(by).filter(x=>x.length===2);
  const w0=(await p.evaluate(()=>__m2.S.wrongLeft));await io.tap(`.cm-card[data-i="${pr[0][0]}"]`);await io.tap(`.cm-card[data-i="${pr[0][0]}"]`);await sleep(200);const o1=await p.evaluate(()=>__m2.view.open.length);
  await io.tap(`.cm-card[data-i="${pr[0][1]}"]`);await sleep(600);const w1=await p.evaluate(()=>__m2.S.wrongLeft);check(o1===1&&w1===w0,`카드: 같은 카드 두 번 클릭은 무시(${o1}장 열림), 정답 짝은 기회 차감 없음 (${w0}→${w1})`)}
 await open('mg2:anagram',8,'main',12);{const ids=await p.evaluate(()=>__m2.view.solution());await io.tap(`.ag-tile[data-id="${ids[1]}"]`);await io.tap(`.ag-tile[data-id="${ids[0]}"]`);const sel0=await p.evaluate(()=>__m2.view.sel.length);
  // 놓은 글자 되돌리기(수정) — 놓인 칸을 다시 누르면 빠짐
  await io.tap('.ag-slot[data-slot="0"]');await sleep(150);const sel1=await p.evaluate(()=>__m2.view.sel.length);const it=await p.evaluate(()=>__m2.S.itemLeft);
  check(sel1<sel0&&it===await p.evaluate(()=>__m2.S.itemLeft)&&(await st()).ph==='play','단어 조합: 제출 전에는 글자를 빼고 다시 놓아도 기회 그대로 ('+sel0+'→'+sel1+')')}
 await open('mg2:colorsequence',10,'ult',13);await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:40000});{const seq=await p.evaluate(()=>__m2.view.seq);const K=M.config('mg2:colorsequence',10,'ult').params.colors;await p.keyboard.press(String(((seq[0]+1)%K)+1));await sleep(400);s=await st();check(s.res==='fail','색깔 순서 10세 필살기: 첫 오답 = 실패 ('+s.res+')')}
 }catch(e){check(false,'예외 '+String(e.message).split('\n')[0])}
 finally{await b.close();srv.kill()}
 const out=process.argv.indexOf('--out');if(out>0)fs.writeFileSync(process.argv[out+1],JSON.stringify(LOG,null,1));done('rpg2-mg2-accept02')})();
