// 13차 미니게임 75조합 (15종 × 6~10세) 생성 검사 (Node, 화면 없음). 각 조합에서 4등급(보조·주·강화·필살기) × SEEDS 개 연속 출제:
//   준비(prepare) 실패 0, 검증(valid) 통과, 한 판 안 연속 출제에서 직전 문제와 같은 문제 0, 최근 30개 안 반복 비율, 제한 시간이 등급으로만 정해짐(나이 무관).
//   정답 유일성·자동 풀이·세션 규칙은 게임군별 기존 검사(rpg2-mg2-puzzles/memory/physics/lang)가 맡고, 화면 실제 입력은 rpg2-lab-mg15 가 맡아요.
//   MG75_OUT=파일 이면 조합별 표 자료(JSON)를 남겨요.
'use strict';
const path=require('path'),fs=require('fs');const {check,done}=require('./_util');
const M=require(path.join(__dirname,'../rpg2/mg2-core.js'));
for(const f of ['mg2-puzzles','mg2-memory','mg2-physics','mg2-lang'])require(path.join(__dirname,'../rpg2/'+f+'.js'));
const RNG=require(path.join(__dirname,'../rpg2/rng.js'));
const T=['sub','main','power','ult'],A=[6,7,8,9,10],SEEDS=+process.env.MG75_SEEDS||25;
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h||1};
const ids=M.ids();check(ids.length===15&&ids.every(id=>M.isImplemented(id)),'15종 모두 구현 ('+ids.length+')');
const rows=[];let prepFail=0,invalid=0,backToBack=0;
for(const id of ids)for(const a of A){const r={id,age:a,n:0,prepFail:0,invalid:0,backToBack:0,repeat30:0,sigs:0,time:[],genTries:0};
 for(const t of T){const hist={};const rng=RNG.seeded(hash(id+'|'+a+'|'+t));let last=null;const seen=[];
  r.time.push(M.config(id,a,t).timeSec);
  for(let s=0;s<SEEDS;s++){r.n++;let p;try{p=M.prepare(id,a,t,{hist,rng}).problem}catch(e){r.prepFail++;continue}
   const m=M.implOf(id);if(typeof m.valid==='function'&&!m.valid(p))r.invalid++;r.genTries+=(p.stats&&p.stats.tries)|0;
   if(p.sig!=null){r.sigs++;if(p.sig===last)r.backToBack++;if(seen.slice(-30).includes(p.sig))r.repeat30++;seen.push(p.sig);last=p.sig}}}
 prepFail+=r.prepFail;invalid+=r.invalid;backToBack+=r.backToBack;rows.push(r)}
check(rows.length===75,'75조합 ('+rows.length+')');
check(prepFail===0,'출제 실패 0 ('+prepFail+'/'+rows.reduce((x,r)=>x+r.n,0)+')');
check(invalid===0,'검증 통과 못 한 문제 0 ('+invalid+')');
check(backToBack===0,'직전 문제와 같은 문제 0 ('+backToBack+')');
const tByTier=ids.every(id=>T.every((t,i)=>new Set(A.map(a=>M.config(id,a,t).timeSec)).size===1));check(tByTier,'제한 시간은 나이와 무관하게 등급으로만 정해짐 (15종 × 4등급)');
const hi=rows.filter(r=>r.sigs&&r.repeat30/r.sigs>0.5);
console.log('  참고: 최근 30개 안 반복 비율 50% 넘는 조합 '+hi.length+'개'+(hi.length?' ('+hi.slice(0,6).map(r=>r.id.slice(4)+r.age+':'+Math.round(100*r.repeat30/r.sigs)+'%').join(', ')+')':''));
if(process.env.MG75_OUT)fs.writeFileSync(process.env.MG75_OUT,JSON.stringify(rows,null,1));
done('13차 미니게임 75조합');
