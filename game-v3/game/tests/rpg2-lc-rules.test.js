// 2026-12-15 롱캣 한 칸 이동 규칙: 공통 검증기·되돌리기 구간·구형 기록 변환·생성기·예비 문제 (화면 없음)
'use strict';const {check,done}=require('./_util');const PZ=require('../rpg2/mg2-puzzles.js');const M=require('../rpg2/mg2-core.js');const RNG=require('../rpg2/rng.js');
const EX={n:5,start:[0,0],obs:[[0,1],[1,1],[4,4]]};
check(PZ.lcReplay(EX,[[0,0],[1,0],[2,0]]).ok&&PZ.lcReplay(EX,[[1,0],[2,0]]).filled===3,'좌표 경로 재생 (시작 칸 있어도·없어도)');
check(!PZ.lcReplay(EX,[[0,0],[1,0],[2,1]]).ok,'대각선 거부');check(!PZ.lcReplay(EX,[[0,0],[2,0]]).ok,'건너뜀(순간 이동) 거부');
check(!PZ.lcReplay(EX,[[0,0],[0,1]]).ok,'장애물 거부');check(!PZ.lcReplay(EX,[[0,0],[1,0],[0,0]]).ok,'몸 재진입(뒤로 문지르기) 거부');check(!PZ.lcReplay(EX,[[0,0],[-1,0]]).ok,'외곽 거부');
check(JSON.stringify(PZ.lcSegments([[0,0],[1,0],[2,0],[2,1]]))==='[2,1]','오른쪽 2 → 아래 1 = 구간 [2,1] (되돌리기 1회 = 아래 1칸만)');
check(JSON.stringify(PZ.lcSegments([[0,0],[1,0],[2,0],[3,0]]))==='[3]','같은 방향은 손을 뗐다 다시 눌러도 한 구간');
const full=PZ.lcSolve(EX.n,EX.obs,EX.start,200000).first;check(full&&full.length===22,'예시 판 완주 경로 22칸');
const p={q:EX,cfg:M.config('mg2:longcat',8,'power')};check(PZ.MODS['mg2:longcat'].check(p,full),'판정: 22칸 유효 완주 = 성공');
const alt=PZ.lcSolve(EX.n,EX.obs,EX.start,200000);check(alt.sols>1,'완주 경로가 여러 개 ('+alt.sols+'개) — 정답 경로와 달라도 인정');
check(!PZ.MODS['mg2:longcat'].check(p,full.slice(0,10)),'덜 채우면 실패');
// 구형 방향 기록(직진 규칙): 당시 규칙으로 좌표 복원 → 새 검증기
{const q={n:3,start:[0,0],obs:[]};const legacy=['right','down','left','up','right'];const path=PZ.lcLegacyPath(q,legacy);
 check(path.length===9&&PZ.MODS['mg2:longcat'].check({q,cfg:M.config('mg2:longcat',6,'sub')},legacy),'구형 방향 기록 → 좌표 9칸 복원, 판정 그대로 성공')}
// 생성기·예비 문제: 20개 설정 × 50판, 함께 만든 완주 경로가 새 검증기 통과, 판 크기·장애물 범위 유지
{let bad=[],n=0;const T0=Date.now();let slow=0;for(const a of [6,7,8,9,10])for(const t of ['sub','main','power','ult']){const cf=M.config('mg2:longcat',a,t);
  for(let s=1;s<=50;s++){const t1=Date.now();const pr=M.makeProblem('mg2:longcat',cf,{rng:RNG.seeded(s*31+a),commit:false});slow=Math.max(slow,Date.now()-t1);n++;
   if(!pr||pr.fallback||pr.q.n!==cf.params.n||pr.q.obs.length<cf.params.obstacles[0]||pr.q.obs.length>cf.params.obstacles[1]||!PZ.MODS['mg2:longcat'].check(pr,pr.a))bad.push(a+t+s)}}
 check(bad.length===0,`생성 ${n}판: 판 크기·장애물 범위·검증된 완주 경로 (실패 ${bad.length})`,bad.slice(0,5).join());check(slow<500,'한 판 생성 최대 '+slow+'ms (화면 멈춤 없음)')}
{let k=0,ok=0;for(const a of [6,7,8,9,10])for(const t of ['sub','main','power','ult']){const cf=M.config('mg2:longcat',a,t);const pr=M.fallbackProblem('mg2:longcat',cf,PZ.MODS['mg2:longcat'],[]);if(!pr)continue;k++;if(PZ.MODS['mg2:longcat'].check(pr,pr.a))ok++}
 check(k===20&&ok===k,`예비 문제(씨앗 은행 재생성) ${ok}/${k} 새 검증기 통과`)}
check(M.config('mg2:longcat',10,'super').params.undo===0&&M.rulesOf('mg2:longcat',M.config('mg2:longcat',9,'sub'),null).undo===3&&M.rulesOf('mg2:longcat',M.config('mg2:longcat',9,'main'),null).undo===2&&M.rulesOf('mg2:longcat',M.config('mg2:longcat',9,'power'),null).undo===1,'되돌리기 보조 3·주 2·강화 1·필살기 0, 초필살기 = 필살기');
check(M.config('mg2:longcat',8,'main').timeSec==null&&M.rulesOf('mg2:longcat',M.config('mg2:longcat',8,'main'),null).lives===2,'풀이 제한시간 없음, 전체 도전 2');
done('rpg2-lc-rules');
