/* 두뇌 RPG · 통합 개선 v2.0 — 스토리형 사고력 시험 진행 (BP2.EXAM). 저장은 d.ep2 (ep1-v2.create) 안의 exam·examLog·passed·examStats.
   PHASE 08.2 등급·합격 기준 / 08.3 EP1 시험 11종 / 08.5 영역 수량 / 08.7 난이도 배치 / 08.8 진행 정책 / PHASE 09 전직 시험.
   - 시작할 때 문제와 정답을 모두 정해 저장 (새로고침·재접속하면 같은 시험 그대로 이어서). 시간 제한 없음. 답 고치기·앞뒤 이동 가능.
   - 제출 뒤 한꺼번에 채점. 시험 중에는 정답·힌트를 보여 주지 않는다 (view 가 정답을 빼고 돌려줌).
   - 중도 포기 = 불합격. 재시험은 무료, 새 세트 (최근 세트와 겹치지 않게). 첫 합격 보상은 한 번만 (passed 기록).
   - 도서관 복습(mode:'review')은 보상·합격 기록 없이 학습 기록만. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const X=isNode?require('./exam-bank.js'):root.BP2.EXAM_BANK;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const F=Object.freeze;
const GRADES=F({beg:F({n:'초급',q:3,pass:2}),mid:F({n:'중급',q:4,pass:3}),adv:F({n:'상급',q:5,pass:4}),top:F({n:'최상급',q:6,pass:5}),sp:F({n:'특별 시험',q:7,pass:6})});
const LAYOUT=F({3:F([0,1,2]),4:F([0,1,1,2]),5:F([0,1,1,2,2]),6:F([0,1,1,2,2,3]),7:F([0,1,1,2,2,3,3])});
/* 8.3·8.5 시험 11종: 영역 수량 [수학, 논리, 추리, 공간, 전략] */
const T=(id,n,grade,when,dom,theme,extra)=>F(Object.assign({id,n,grade,when,dom:F(dom),theme:theme||null},extra||{}));
const EXAMS=F([
 T('T01','리더의 길','beg','CH04 이후',[1,1,0,0,1]),
 T('T02','시련의 숲 1차','beg','CH08 이후',[2,1,0,0,0]),
 T('T03','시련의 숲 2차','mid','CH08 이후',[0,2,2,0,0]),
 T('T04','시련의 숲 3차','adv','CH08 이후',[1,1,1,1,1]),
 T('T05','검사 전직 시험 · 전술의 시험','adv','Lv.15',[2,1,0,0,2],'sword',{job:'sword'}),
 T('T06','마법사 전직 시험 · 마력의 시험','adv','Lv.15',[3,2,0,0,0],'mage',{job:'mage'}),
 T('T07','도사 전직 시험 · 균형의 시험','adv','Lv.15',[2,1,1,0,1],'tao',{job:'tao'}),
 T('T08','궁수 전직 시험 · 명중의 시험','adv','Lv.15',[1,1,0,3,0],'archer',{job:'archer'}),
 T('T09','시험에 빠진 왕국','adv','CH16 이후',[1,2,2,0,0]),
 T('T10','연합군의 전략','adv','CH18 이후',[1,1,0,1,2]),
 T('T11','왕들의 회의','top','CH22',[2,1,1,0,2])]);
const DOMS=F(['math','logic','deduce','space','strat']);
const SETS=20;
const byId=id=>EXAMS.find(e=>e.id===id)||null;
/* 직업 시험 문구 (풀이용 숫자일 뿐, 실제 전투와 무관) */
const THEME=F({sword:F([[/식량/g,'기력'],[/🍞/g,'💪']]),mage:F([[/식량/g,'마나'],[/🍞/g,'🔮'],[/골드/g,'마력석'],[/🪙/g,'💠']]),tao:F([[/식량/g,'회복약'],[/🍞/g,'💚']]),archer:F([[/🧒/g,'🏹']])});
const themed=(Q,th)=>{if(!th||!THEME[th])return Q;let t=Q.text,e=Q.explain;for(const [re,to] of THEME[th]){t=t.replace(re,to);e=e.replace(re,to)}return Object.assign({},Q,{text:t,explain:e})};
/* 8.9 고정 문제 (사용자 예시, 검증기 통과) — 각 연령 세트 0 에 들어감 */
const FIXED=F({6:F({dom:'math',text:'🍞 식량 8개 중 두 가족에게 3개씩 주면 남는 식량은?',answer:'2',choices:F(['1','2','3','5']),explain:'3×2=6, 8-6=2',verify:F({kind:'arith',expr:'8-2*3'})}),
 7:F({dom:'math',text:'🗺️ A길은 7+5분, B길은 8+3분 걸려요. 더 빠른 길과 시간 차이는?',answer:'B길 · 1분',choices:F(['A길 · 1분','B길 · 1분','B길 · 2분','A길 · 2분']),explain:'A길 12분, B길 11분 → B길이 1분 빨라요',verify:F({kind:'route',x:F([7,5]),y:F([8,3])})}),
 8:F({dom:'math',text:'🪙 골드 24개로 6골드짜리 밧줄 2개와 5골드짜리 횃불 1개를 사면 남는 골드는?',answer:'7',choices:F(['5','7','8','13']),explain:'6×2+5=17, 24-17=7',verify:F({kind:'arith',expr:'24-(6*2+5*1)'})}),
 9:F({dom:'strat',text:'🛒 수레 용량이 8, 6, 5이에요. 두 대로 자원 13개 이상을 옮기면서 빈 공간을 가장 적게 하려면?',answer:'8과 5',choices:F(['8과 6','8과 5','6과 5']),explain:'8+5=13 (빈 공간 0)',verify:F({kind:'carts',caps:F([8,6,5]),need:13})}),
 10:F({dom:'math',text:'🍞 식량 60개 중 1/3을 주민에게, 1/4을 병사에게 주면 남는 식량은?',answer:'25',choices:F(['20','25','30','35']),explain:'60÷3=20, 60÷4=15, 60-20-15=25',verify:F({kind:'arith',expr:'60-60/3-60/4'})})});

/* 세트 만들기 (같은 입력 → 같은 문제) */
function buildSet(examId,age,setIdx){const E=byId(examId);if(!E)return null;const G=GRADES[E.grade];const a=X.ageIx(age),A=X.AGES[a];
 const doms=[];E.dom.forEach((c,i)=>{for(let k=0;k<c;k++)doms.push(DOMS[i])});if(doms.length!==G.q)throw new Error('dom count '+examId);
 const r=RNG.seeded(X.hashStr(examId+':'+A+':'+setIdx));const order=RNG.shuffle(r,doms);const diffs=LAYOUT[G.q];const qs=[];const usedTpl={};
 for(let p=0;p<order.length;p++){const dom=order[p];const tpls=X.TEMPLATES[dom][a];const k=(usedTpl[dom]=(usedTpl[dom]|0)+1)-1;const tpl=tpls[(setIdx+k*2+p)%tpls.length];
  let Q=null;if(setIdx===0&&FIXED[A]&&FIXED[A].dom===dom&&!qs.some(x=>x.fixed)){const f=FIXED[A];const bad=X.verify(Object.assign({input:'choice'},f),A);if(!bad)Q=Object.assign({input:'choice',dom,tpl:'fixed',age:A,diff:diffs[p],fixed:true,sig:'fixed:'+A},JSON.parse(JSON.stringify(f)))}
  for(let t=0;!Q&&t<12;t++){Q=X.make(dom,X.TEMPLATES[dom][a][(tpls.indexOf(tpl)+t)%tpls.length],A,diffs[p],examId+':'+A+':'+setIdx+':'+p+':'+t);if(Q&&qs.some(x=>x.sig===Q.sig||x.tpl===Q.tpl&&t<tpls.length))Q=null}
  if(!Q)return null;qs.push(themed(Q,E.theme))}
 return {exam:examId,age:A,set:setIdx,grade:E.grade,pass:G.pass,qs}}

/* ---------- 진행 ---------- */
const strip=Q=>({text:Q.text,map:Q.map||null,input:Q.input,choices:Q.choices?Q.choices.slice():null,dom:Q.dom,diff:Q.diff,icons:Q.icons||null});
function ensure(s){s.examLog=s.examLog||[];s.passed=s.passed||{};s.examStats=s.examStats||{};s.examRecent=s.examRecent||{};return s}
function start(s,examId,age,now,o){o=o||{};ensure(s);if(s.exam&&!s.exam.over)return s.exam.id===examId?{ok:true,resumed:true,view:view(s)}:{ok:false,why:'exam-active',cur:s.exam.id};
 const E=byId(examId);if(!E)return {ok:false,why:'exam'};const A=X.AGES[X.ageIx(age)];const key=examId+':'+A;const recent=s.examRecent[key]||[];
 let idx=null;const r=RNG.seeded(X.hashStr(key+':'+(now|0)+':'+recent.length));const cand=Array.from({length:SETS},(_,i)=>i).filter(i=>!recent.includes(i));idx=cand.length?RNG.pick(r,cand):RNG.int(r,0,SETS-1);
 if(o.set!=null)idx=o.set|0;const S=buildSet(examId,A,idx);if(!S)return {ok:false,why:'bank'};
 recent.push(idx);if(recent.length>5)recent.shift();s.examRecent[key]=recent;
 s.exam={id:examId,age:A,set:idx,mode:o.mode==='review'?'review':'real',ctx:o.ctx||null,at:now,qs:S.qs,ans:S.qs.map(()=>null),cur:0,over:false,pass:S.pass};return {ok:true,view:view(s)}}
function view(s){const e=s&&s.exam;if(!e)return null;const E=byId(e.id);return {id:e.id,n:E.n,grade:GRADES[E.grade].n,age:e.age,set:e.set,mode:e.mode,cur:e.cur,total:e.qs.length,pass:e.pass,
 answered:e.ans.map(a=>a!=null&&a!==''),qs:e.over?e.qs:e.qs.map(strip),ans:e.ans.slice(),over:e.over,result:e.result||null}}
function answer(s,i,v){const e=s.exam;if(!e||e.over)return {ok:false,why:'no-exam'};if(!(i>=0&&i<e.qs.length))return {ok:false,why:'index'};const Q=e.qs[i];
 if(v==null||v===''){e.ans[i]=null;return {ok:true}}v=String(v).trim().slice(0,40);if(Q.input==='choice'&&!Q.choices.includes(v))return {ok:false,why:'choice'};if(Q.input==='number'&&!/^-?\d{1,6}$/.test(v))return {ok:false,why:'number'};
 e.ans[i]=v;e.cur=i;return {ok:true}}
function go(s,i){const e=s.exam;if(!e||e.over)return {ok:false,why:'no-exam'};if(!(i>=0&&i<e.qs.length))return {ok:false,why:'index'};e.cur=i;return {ok:true}}
const isRight=(Q,a)=>a!=null&&(String(a)===String(Q.answer)||(Array.isArray(Q.accept)&&Q.accept.map(String).includes(String(a))));
function finish(s,now,abandon){const e=s.exam;if(!e||e.over)return {ok:false,why:'no-exam'};ensure(s);
 const right=e.qs.map((Q,i)=>!abandon&&isRight(Q,e.ans[i]));const n=right.filter(Boolean).length;const passed=!abandon&&n>=e.pass;
 const first=passed&&e.mode==='real'&&!s.passed[e.id];if(first)s.passed[e.id]={at:now,set:e.set,age:e.age,n};
 for(let i=0;i<e.qs.length;i++){const st=s.examStats[e.qs[i].dom]||(s.examStats[e.qs[i].dom]={n:0,ok:0,firstOk:0,first:0,wrongTpl:{}});st.n++;if(right[i])st.ok++;
  const seenKey=e.qs[i].sig;s.seenQ=s.seenQ||[];if(!s.seenQ.includes(seenKey)){st.first++;if(right[i])st.firstOk++;s.seenQ.push(seenKey);if(s.seenQ.length>800)s.seenQ.shift()}
  if(!right[i]){st.wrongTpl[e.qs[i].tpl]=(st.wrongTpl[e.qs[i].tpl]|0)+1}}
 e.over=true;e.result={n,total:e.qs.length,passed,first,abandon:!!abandon,right};s.examLog.push({id:e.id,at:now,n,total:e.qs.length,passed,mode:e.mode,age:e.age,set:e.set});if(s.examLog.length>200)s.examLog.shift();
 return {ok:true,result:e.result,view:view(s)}}
const submit=(s,now)=>finish(s,now,false);
const abandon=(s,now)=>finish(s,now,true);
function close(s){if(s.exam&&s.exam.over){const r=s.exam.result;s.exam=null;return {ok:true,result:r}}return {ok:false,why:'not-over'}}

/* 문제은행 전체 만들기·검증 (도구·검사용): 시험 11 × 연령 5 × 세트 20 */
function bankReport(){const out={sets:0,questions:0,failed:[],byGrade:{},byTpl:{},dup:0,sigs:new Set()};
 for(const E of EXAMS)for(const A of X.AGES)for(let i=0;i<SETS;i++){let S;try{S=buildSet(E.id,A,i)}catch(e){S=null}if(!S){out.failed.push(E.id+':'+A+':'+i);continue}
  out.sets++;out.questions+=S.qs.length;const g=GRADES[E.grade].n;out.byGrade[g]=out.byGrade[g]||{sets:0,q:0};out.byGrade[g].sets++;out.byGrade[g].q+=S.qs.length;
  const local=new Set();for(const Q of S.qs){const bad=Q.fixed?null:X.verify(Object.assign({},Q,{text:Q.text}),A);if(bad)out.failed.push(E.id+':'+A+':'+i+':'+bad);if(local.has(Q.sig))out.dup++;local.add(Q.sig);out.sigs.add(Q.sig);const k=Q.dom+'.'+Q.tpl;out.byTpl[k]=(out.byTpl[k]|0)+1}}
 out.unique=out.sigs.size;delete out.sigs;out.templates=Object.keys(out.byTpl).length;return out}
const API={GRADES,LAYOUT,EXAMS,SETS,FIXED,byId,buildSet,start,view,answer,go,submit,abandon,close,isRight,bankReport};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).EXAM=API;
})(typeof window!=='undefined'?window:globalThis);
