// Phase 27.6 운영 정책 (Node): 공통 일시정지 세션·정리 범위, 도움말·월드맵·기록 초기화 문구의 코드 계약
// 사용자 확정(2026-12-10): 앱 전환 B(일시정지 후 재개) · 도움말 B(기억 단계 제한) · 월드맵 A(유지) · 전투 이탈 B · 기록 초기화 A(최신 RPG 보호)
const fs=require('fs'),path=require('path');
const {check,done,ROOT}=require('./_util');
const M=require('../rpg2/mg2-core.js');
require('../rpg2/mg2-puzzles.js');require('../rpg2/mg2-memory.js');require('../rpg2/mg2-physics.js');require('../rpg2/mg2-lang.js');
const J=x=>JSON.stringify(x);

/* ---------- 세션: 기억 단계 ---------- */
{let t=1000;const now=()=>t;const S=M.createSession('mg2:cardmatch',M.config('mg2:cardmatch',8,'sub'),{now,rules:{memorizeMs:4000,attempts:5}});
 check(S.pause()===false,'안내 단계에서는 일시정지 없음 (시간이 흐르지 않는 단계)');
 S.start();t+=1000;const l0=S.left();
 check(S.pause('hidden')===true&&S.pause('hidden')===false,'기억 단계 일시정지, 중복 pause 무시');
 t+=60000;check(S.tick()==='memorize'&&S.left()===l0,'멈춘 동안 기억 시간 그대로 (60초 지나도 남은 3초)');
 check(S.toPlay()===false,'멈춘 동안 기억 단계를 끝낼 수 없음');
 check(S.resume('hidden')===true&&S.resume('hidden')===false,'재개, 중복 resume 무시');
 check(S.left()===l0,'재개 직후 남은 기억 시간 = 멈추기 직전 (늘지도 줄지도 않음)');
 t+=l0-1;check(S.tick()==='memorize','남은 시간 직전까지 기억 단계');t+=1;check(S.tick()==='play','남은 시간을 다 쓰면 풀이로');
 check(S.events.filter(e=>e.t==='pause').length===1&&S.events.filter(e=>e.t==='resume').length===1,'일시정지·재개 기록 1번씩')}

/* ---------- 세션: 풀이 단계·제한 시간·판정 ---------- */
{let t=0;const now=()=>t;const cf=M.config('mg2:anagram',8,'sub');const S=M.createSession('mg2:anagram',cf,{now,rules:{}});S.start();
 check(S.phase==='play'&&S.left()===cf.timeSec*1000,'애너그램(보조) 풀이 시작');
 t=cf.timeSec*1000-400;S.pause();t+=10000;S.tick();
 check(S.phase==='play'&&S.left()===400,'남은 1초 미만에서 멈춤: 10초 지나도 시간 초과 없음 (남은 0.4초)');
 check(S.answerCorrect()===null&&S.correct===0&&S.added===0,'멈춘 동안 정답 처리 없음 (+3초 없음)');
 check(S.answerWrong()===null&&S.submit(true)===null&&S.succeed('x')===false&&S.fail('x')===false,'멈춘 동안 오답·제출·성공·실패 판정 없음');
 S.resume();check(S.left()===400,'재개: 남은 0.4초 그대로');
 check(S.answerCorrect()==='ok'&&S.added===3000&&S.left()===3400,'재개 뒤 정답 +3초 정확히 한 번');
 S.pause();t+=5000;S.resume();check(S.added===3000&&S.left()===3400,'다시 멈췄다 재개해도 +3초가 다시 붙지 않음');
 t+=3400;S.tick();check(S.result==='timeout','남은 시간을 다 쓰면 시간 초과');
 check(S.pause()===false&&S.resume()===false,'끝난 뒤 pause·resume 없음');
 const sm=S.summary();check(sm.pausedMs===15000&&sm.pauses===2,'요약: 멈춘 시간 15초, 2번 '+J({p:sm.pausedMs,n:sm.pauses}))}

/* ---------- 세션: 기억 단계로 돌아가는 재도전 중 일시정지 ---------- */
{let t=0;const now=()=>t;const S=M.createSession('mg2:colorsequence',M.config('mg2:colorsequence',8,'main'),{now,rules:{memorizeMs:2000,lives:3,retryMemorize:true,rounds:2}});
 S.start();t=2000;S.tick();check(S.phase==='play','색깔: 풀이');S.answerWrong();check(S.phase==='memorize'&&S.lives===2,'오답 → 같은 라운드 기억 단계로 (생명 2)');
 t+=500;S.pause();t+=30000;S.resume();check(S.left()===1500&&S.lives===2&&S.round===1,'재도전 기억 단계에서 멈춤·재개: 남은 1.5초, 생명·라운드 그대로')}

/* ---------- 세션: 멈춘 채 포기·이탈 ---------- */
{let t=0;const now=()=>t;const S=M.createSession('mg2:stroop',M.config('mg2:stroop',8,'sub'),{now,rules:{}});S.start();t=1000;S.pause();t=5000;
 check(S.giveUp()===true&&S.result==='giveup'&&!S.paused,'멈춘 상태에서도 포기(명시적)는 가능 → 포기 결과');check(S.summary().playMs===1000,'풀이 시간에 멈춘 시간 제외 (1초)');
 check(M.toBattle('giveup')==='fail','직접 포기는 전투에서 기존 실패 판정')}

/* ---------- 정리 범위: timeout 남은 시간 보존, interval·raf 정지, 자식 범위 ---------- */
{let clock=0,seq=0;const q=new Map();const env={setTimeout:(f,ms)=>{const id=++seq;q.set(id,{f,at:clock+ms});return id},clearTimeout:id=>q.delete(id),setInterval:()=>0,clearInterval:()=>{}};
 const realNow=Date.now;Date.now=()=>clock;
 const run=to=>{clock=to;for(const [id,x] of [...q].sort((a,b)=>a[1].at-b[1].at))if(x.at<=to){q.delete(id);x.f()}};
 try{const sc=M.createScope(env),kid=sc.child(),fired=[];sc.timeout(()=>fired.push('a'),1000);kid.timeout(()=>fired.push('k'),1500);
  run(400);check(sc.pause()&&!sc.pause()&&kid.paused,'범위 일시정지 (자식도), 중복 무시');run(100000);check(!fired.length,'멈춘 동안 예약 실행 없음');
  check(sc.resume()&&!sc.resume(),'범위 재개');run(100000+599);check(!fired.length,'재개 뒤 남은 시간(0.6초) 전에는 실행 없음');run(100000+600);check(J(fired)==='["a"]','남은 0.6초 뒤 실행 (처음부터 다시 1초가 아님)');
  run(100000+1100);check(J(fired)==='["a","k"]','자식 범위 예약도 남은 시간 그대로 (점등·소등·카드 뒤집기)');
  const sc2=M.createScope(env);sc2.timeout(()=>fired.push('x'),100);sc2.pause();sc2.dispose();check(sc2.resume()===false,'정리된 뒤 재개 없음');run(1e9);check(!fired.includes('x'),'정리된 예약은 실행 안 됨');
  const sc3=M.createScope(env);sc3.pause();sc3.timeout(()=>fired.push('p'),50);run(2e9);check(!fired.includes('p'),'멈춘 동안 새로 건 예약도 재개 전에는 실행 안 됨');sc3.resume();run(2e9+50);check(fired.includes('p'),'재개 뒤 실행')}
 finally{Date.now=realNow}}

/* ---------- 화면·정책 코드 계약 ---------- */
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
{const ui=read('rpg2/mg2-ui.js');
 check(/visibilitychange/.test(ui)&&!/on\(root,'blur'[^)]*pause/.test(ui),'미니게임 창: 화면 숨김(visibilitychange)으로만 일시정지 — 입력창 포커스 이동(blur)은 앱 전환으로 보지 않음');
 check(/S\.phase==='memorize'/.test(ui)&&/b\.disabled=lock/.test(ui),'도움말: 기억 단계에서 버튼 끔');
 const rv=read('rpg2/mg2-memory-views.js');check(/ctx\.scope\.child/.test(rv),'기억 게임 단계 타이머(점등·소등·뒤집기)가 게임 범위의 자식 → 함께 멈춤');
 const pv=read('rpg2/mg2-physics-views.js');check(/pauseHooks/.test(pv),'물리 게임 실행기가 공통 일시정지와 연결')}
{const ui=read('rpg2/ui.js');check(/function huntMenu\(\)\{worldMap\(\)\}/.test(ui),'월드맵 유지: 신규 메인의 몬스터 사냥 → 월드맵');
 check(/top\(M\?'몬스터 사냥 · 모험가의 숲':'모험가의 숲','map'\)/.test(ui),'모험가의 숲 뒤로 → 월드맵')}
{const html=read('index.html');check(/두뇌 RPG의 캐릭터·레벨·경험치·골드·스킬·장비는 지워지지 않고/.test(html)&&!/몬스터 RPG 캐릭터·장비가 모두 지워지고/.test(html),'기록 초기화 안내: 실제 범위(brainpark-v2)와 일치, 두뇌 RPG 보호 명시');
 const reset=html.slice(html.indexOf('function confirmStep'),html.indexOf('askStep();\n}'));check(!/brainpark-rpg2|removeItem|localStorage\.clear/.test(reset),'기록 초기화: 두뇌 RPG 저장(brainpark-rpg2-v1) 삭제 코드 없음')}
{const r=read('rpg2/rules.js'),u=read('rpg2/ui.js');check(/LIVE_MG2=Object\.freeze\(\{enabled:false\}\)/.test(r)&&/MAIN=Object\.freeze\(\{enabled:false\}\)/.test(u),'LIVE_MG2·MAIN 운영 스위치 꺼짐 유지')}
done('rpg2-operation-policy');
