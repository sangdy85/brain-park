/* 두뇌 RPG · 통합 개선 v2.0 — 스토리형 사고력 시험 문제은행 (BP2.EXAM_BANK)
   PHASE 08: 수학·논리·추리·공간·전략 5영역, 연령 5구간(6·7·8·9·10+), 영역별 검증된 문제 '틀(템플릿)' + 씨앗 생성.
   - 모든 문제는 생성기가 답을 계산하고, 따로 만든 검증기(완전 탐색·다시 계산)가 답이 하나뿐인지·보기 중 정답이 하나인지·연령 수 범위를 다시 확인한다.
     검증에 실패한 문제는 내지 않고 다음 씨앗으로 다시 만든다 (AI 로 만든 문제를 그대로 내지 않음).
   - 같은 (시험, 연령, 세트 번호) 는 언제나 같은 문제 → 재현 가능. 세트는 시험·연령마다 20개.
   - 숫자만 바뀐 문제는 같은 '틀'로 센다 (보고서에서 틀 수와 생성 문제 수를 따로 적음).
   - 시험 안의 공격력·마나·회복량 숫자는 문제 풀이용이며 실제 전투 수치와 무관하다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const F=Object.freeze;
const VERSION='exam-bank-1';
const AGES=F([6,7,8,9,10]);
const ageIx=a=>Math.max(0,Math.min(4,(a|0)-6));
/* 8.4 연령별 수 범위·계산 단계·논리 조건 */
const AGE=F([F({max:10,steps:[1,2],conds:[1,2]}),F({max:20,steps:[2,2],conds:[2,2]}),F({max:100,steps:[2,3],conds:[2,3]}),F({max:500,steps:[3,4],conds:[3,4]}),F({max:1000,steps:[3,5],conds:[4,6]})]);
const DIFF_NAME=F(['하','중','상','최상']);
const int=(r,a,b)=>RNG.int(r,a,b),pick=(r,a)=>RNG.pick(r,a),shuffle=(r,a)=>RNG.shuffle(r,a);
const ICON=F({food:'🍞',gold:'🪙',wood:'🪵',stone:'🪨',soldier:'💂',arrow:'🏹',mana:'🔮',heal:'💚',sword:'⚔️',cart:'🛒',house:'🏠',tree:'🌲',flag:'🚩',hero:'🧒'});
const PEOPLE=F(['토리','미나','하루','도윤','서아','준이']);
const ITEMS=F([['밧줄',ICON.wood],['횃불','🔥'],['빵',ICON.food],['방패','🛡️'],['물병','💧'],['지도','🗺️']]);

/* ---------- 보기 만들기: 정답 1개 + 서로 다른 오답 ---------- */
function numChoices(r,ans,spread,lo){lo=lo==null?0:lo;const set=new Set([ans]);let g=0;while(set.size<4&&g++<200){const v=ans+(int(r,1,Math.max(2,spread)))*(r()<.5?-1:1);if(v>=lo)set.add(v)}
 let k=1;while(set.size<4)set.add(ans+spread+k++);return shuffle(r,[...set]).map(String)}
const JOSA={'는':'은','가':'이','를':'을','와':'과'};
const fixJosa=t=>String(t).replace(/(도윤|시장|대장간|병영|농장|보병|궁병|마법병|통)(는|가|를|와)(?=[\s.,"?!])/g,(m,w,j)=>w+JOSA[j]);
const q=(o)=>Object.assign({input:'choice'},o,{text:fixJosa(o.text),explain:fixJosa(o.explain||'')});

/* ================= 수학 ================= */
const MATH=F({
 /* 수량·묶음과 분배: 식량을 가족에게 나누고 남는 양 */
 share(r,a,d){const A=AGE[a];let fam,each,tot,ans,text,expl;
  if(a===0){fam=int(r,2,2+Math.min(1,d));each=int(r,1,3);ans=int(r,0,3);tot=fam*each+ans;if(tot>A.max){tot=A.max;ans=tot-fam*each}}
  else if(a<=2){fam=int(r,2,3+d);each=int(r,2,a===1?5:9);ans=int(r,0,each-1);tot=fam*each+ans;while(tot>A.max){each--;tot=fam*each+ans}}
  else{fam=int(r,3,4+d);each=int(r,6,a===3?40:90);ans=int(r,1,each-1);tot=fam*each+ans;while(tot>A.max){each=Math.floor(each*.8);tot=fam*each+ans}}
  text=`${ICON.food} 식량 ${tot}개가 있어요. ${fam}가족에게 ${each}개씩 나눠 주면 남는 식량은 몇 개일까요?`;expl=`${fam}×${each}=${fam*each}, ${tot}-${fam*each}=${ans}`;
  return q({text,icons:a===0?ICON.food.repeat(Math.min(tot,10)):null,answer:String(ans),choices:numChoices(r,ans,a===0?2:4,0),explain:expl,verify:{kind:'arith',expr:`${tot}-${fam}*${each}`}})},
 /* 비용 계산: 물건을 사고 남는 골드 */
 cost(r,a,d){const A=AGE[a];const n=Math.min(3,1+Math.floor((a+d)/2));const its=shuffle(r,ITEMS).slice(0,n).map(([nm,ic])=>({nm,ic,p:int(r,1,a===0?3:a===1?6:a===2?12:a===3?60:120),c:a===0?1:int(r,1,a>=3?4:2)}));
  const spent=its.reduce((s,x)=>s+x.p*x.c,0);const gold=Math.min(A.max,spent+int(r,a===0?0:1,a===0?3:Math.max(5,Math.floor(A.max/8))));const ans=gold-spent;if(ans<0)return null;
  const txt=its.map(x=>`${x.ic}${x.nm} ${x.c}개(${x.p}골드씩)`).join(', ');
  return q({text:`${ICON.gold} 골드 ${gold}개로 ${txt}를 사면 남는 골드는?`,answer:String(ans),choices:numChoices(r,ans,a<2?2:6,0),explain:its.map(x=>`${x.p}×${x.c}=${x.p*x.c}`).join(', ')+` → 합 ${spent}, ${gold}-${spent}=${ans}`,verify:{kind:'arith',expr:`${gold}-(${its.map(x=>x.p+'*'+x.c).join('+')})`}})},
 /* 시간 비교: 두 길 중 빠른 길과 차이 (7세 예시) */
 route(r,a,d){const A=AGE[a];const k=a===0?1:2+(a>=3?1:0);const mk=()=>Array.from({length:k},()=>int(r,1,a===0?5:a===1?9:a===2?30:a===3?90:180));let x=mk(),y=mk();let sx=x.reduce((s,v)=>s+v,0),sy=y.reduce((s,v)=>s+v,0);
  let g=0;while((sx===sy||Math.abs(sx-sy)>Math.max(3,A.max/5))&&g++<50){y=mk();sy=y.reduce((s,v)=>s+v,0)}if(sx===sy)return null;const fast=sx<sy?'A길':'B길',diff=Math.abs(sx-sy);
  const opts=new Set([`${fast} · ${diff}분`]);const other=fast==='A길'?'B길':'A길';opts.add(`${other} · ${diff}분`);opts.add(`${fast} · ${diff+1}분`);opts.add(`${other} · ${Math.max(1,diff-1)===diff?diff+2:Math.max(1,diff-1)}분`);
  return q({text:`🗺️ A길은 ${x.join('+')}분, B길은 ${y.join('+')}분 걸려요. 더 빠른 길과 시간 차이는?`,answer:`${fast} · ${diff}분`,choices:shuffle(r,[...opts]),explain:`A길 ${sx}분, B길 ${sy}분 → ${fast}가 ${diff}분 빨라요`,verify:{kind:'route',x,y}})},
 /* 수의 규칙: 다음 수 */
 pattern(r,a,d){let seq,ans,rule;const L=5;
  if(a===0){const st=int(r,1,3),k=int(r,1,2);seq=Array.from({length:L},(_,i)=>st+k*i);rule=`${k}씩 커져요`}
  else if(a===1){const st=int(r,1,5),k=int(r,2,3);seq=Array.from({length:L},(_,i)=>st+k*i);rule=`${k}씩 커져요`}
  else if(a===2){if(d<2){const st=int(r,2,9),k=int(r,3,9);seq=Array.from({length:L},(_,i)=>st+k*i);rule=`${k}씩 커져요`}else{const st=int(r,1,4);seq=Array.from({length:L},(_,i)=>st*Math.pow(2,i));rule='2배씩 커져요'}}
  else if(a===3){const st=int(r,1,9),k1=int(r,2,6),k2=int(r,7,15);seq=[st];for(let i=1;i<L;i++)seq.push(seq[i-1]+(i%2?k1:k2));rule=`+${k1}, +${k2} 가 번갈아`}
  else{const st=int(r,2,6),k=int(r,1,4);seq=[st];for(let i=1;i<L;i++)seq.push(seq[i-1]*2+k);rule=`×2 하고 +${k}`}
  ans=seq.pop();if(ans>AGE[a].max)return null;
  return q({text:`🔢 규칙을 찾아 빈칸의 수를 구해요: ${seq.join(', ')}, ?`,answer:String(ans),choices:numChoices(r,ans,a<2?2:5,0),explain:`${rule} → ${ans}`,verify:{kind:'seq',seq,ans}})},
 /* 분수·비율 (9·10세) / 덧셈·뺄셈 응용 (6~8세) */
 fraction(r,a,d){if(a<3){const s=int(r,2,a===0?5:a===1?9:40),t=int(r,1,s-1),u=int(r,1,a===0?3:9);const ans=s-t+u;if(ans>AGE[a].max)return null;
   return q({text:`${ICON.soldier} 성에 병사 ${s}명이 있었어요. ${t}명이 정찰을 나가고 ${u}명이 새로 왔어요. 지금 몇 명?`,answer:String(ans),choices:numChoices(r,ans,2,0),explain:`${s}-${t}+${u}=${ans}`,verify:{kind:'arith',expr:`${s}-${t}+${u}`}})}
  const den=a===3?pick(r,[[2,4],[3,6],[2,5]]):pick(r,[[3,4],[4,6],[3,5],[2,3]]);const L=den[0]*den[1]/gcd(den[0],den[1]);const tot=L*int(r,2,a===3?8:12);if(tot>AGE[a].max)return null;
  const g1=tot/den[0],g2=tot/den[1];const ans=tot-g1-g2;if(ans<0)return null;
  return q({text:`${ICON.food} 식량 ${tot}개 중 1/${den[0]}을 주민에게, 1/${den[1]}을 병사에게 주면 남는 식량은?`,answer:String(ans),choices:numChoices(r,ans,Math.max(3,Math.floor(tot/10)),0),explain:`${tot}÷${den[0]}=${g1}, ${tot}÷${den[1]}=${g2}, ${tot}-${g1}-${g2}=${ans}`,verify:{kind:'arith',expr:`${tot}-${tot}/${den[0]}-${tot}/${den[1]}`}})},
 /* 시간 계산: 건설 시작 시각 + 걸리는 시간 */
 time(r,a,d){const h=int(r,8,15),m=a<2?0:pick(r,[0,10,20,30,40,50]);const dur=a===0?60*int(r,1,2):a===1?pick(r,[30,60,90]):a===2?int(r,2,9)*10:int(r,5,20)*10+(a===4?int(r,1,9):0);
  const end=h*60+m+dur;const fmt=x=>`${Math.floor(x/60)}시 ${x%60?x%60+'분':''}`.trim();const ans=fmt(end);const opts=new Set([ans]);for(const dx of [-30,30,60,-10,10,20])if(opts.size<4)opts.add(fmt(end+dx));
  return q({text:`🏗️ ${fmt(h*60+m)}에 창고를 짓기 시작했어요. ${dur>=60&&dur%60===0?dur/60+'시간':dur+'분'}이 걸리면 언제 끝날까요?`,answer:ans,choices:shuffle(r,[...opts]),explain:`${fmt(h*60+m)} + ${dur}분 = ${ans}`,verify:{kind:'time',start:h*60+m,dur,end}})}});

/* ================= 논리 ================= */
const LOGIC=F({
 /* 그림 규칙 (6~7세): 반복 무늬 다음 그림 */
 icons(r,a,d){const pool=['🍎','🍌','🍇','⭐','🌙','☀️','🐟','🐸'];const k=Math.min(4,2+Math.floor((a+d)/2));const unit=shuffle(r,pool).slice(0,k);if(r()<.5&&k>=3)unit[k-1]=unit[0];
  const seqLen=unit.length*2+int(r,0,unit.length-1);const seq=Array.from({length:seqLen},(_,i)=>unit[i%unit.length]);const ans=unit[seqLen%unit.length];
  const opts=new Set([ans]);for(const x of shuffle(r,pool))if(opts.size<4)opts.add(x);
  return q({text:`🔍 다음에 올 그림은? ${seq.join(' ')} ❓`,answer:ans,choices:shuffle(r,[...opts]),explain:`${unit.join(' ')} 이 반복돼요`,verify:{kind:'cycle',seq,ans}})},
 /* 순서 배열: 단서로 줄 세우기 (몇 번째인지) */
 order(r,a,d){const n=a<=1?3:a<=3?4:5;const ppl=shuffle(r,PEOPLE).slice(0,n);const truth=shuffle(r,ppl);   // truth[0] = 맨 앞
  const facts=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j)facts.push({kind:'before',x:truth[i],y:truth[j],ok:i<j});for(let i=0;i<n;i++)facts.push({kind:'pos',x:truth[i],p:i});
  const all=perms(ppl);const target=pick(r,ppl);const clues=[];let rest=all;const pool=shuffle(r,facts.filter(f=>f.kind==='pos'?r()<.3:f.ok));
  for(const f of pool){if(rest.length===1)break;const nr=rest.filter(p=>sat(p,f));if(nr.length<rest.length&&nr.length>0){clues.push(f);rest=nr}}
  if(rest.length!==1||clues.length>Math.max(AGE[a].conds[1]+2,n+1))return null;const ans=String(truth.indexOf(target)+1)+'번째';
  return q({text:`🚶 ${ppl.join(', ')}가 한 줄로 서 있어요. ${clues.map(say).join(' ')} ${target}는 앞에서 몇 번째일까요?`,answer:ans,choices:Array.from({length:n},(_,i)=>(i+1)+'번째'),explain:`줄: ${truth.join(' → ')}`,verify:{kind:'order',ppl,clues,target,ans}})},
 /* 조건 충족: 모든 조건에 맞는 것 하나 */
 cond(r,a,d){const feats=[['색',['빨강','파랑','초록','노랑']],['모양',['동그라미','네모','세모']],['크기',['큰','작은']]];const n=4;const objs=[];let g=0;
  while(objs.length<n&&g++<100){const o={색:pick(r,feats[0][1]),모양:pick(r,feats[1][1]),크기:pick(r,feats[2][1])};if(!objs.some(x=>x.색===o.색&&x.모양===o.모양&&x.크기===o.크기))objs.push(o)}
  const ansI=int(r,0,n-1);const A=objs[ansI];const keys=shuffle(r,['색','모양','크기']);const conds=[];for(const k of keys){conds.push(k);const m=objs.filter(o=>conds.every(c=>o[c]===A[c]));if(m.length===1)break}
  if(objs.filter(o=>conds.every(c=>o[c]===A[c])).length!==1)return null;const lab=['가','나','다','라'];
  const neg=a>=3&&r()<.5;let text,ans=lab[ansI];
  text=`🧩 깃발 ${objs.map((o,i)=>`(${lab[i]}) ${o.크기} ${o.색} ${o.모양}`).join(', ')} 가 있어요. ${conds.map(c=>`${c}이(가) ${A[c]}`).join(', ')}인 깃발은?`;
  return q({text,answer:ans,choices:lab.slice(0,n),explain:`조건을 모두 만족하는 것은 (${ans}) 하나예요`,verify:{kind:'cond',objs,conds,want:conds.map(c=>A[c]),ans:ansI}})},
 /* 참과 거짓 (9세 이상): 정직한 기사·거짓말쟁이 */
 truth(r,a,d){if(a<3)return LOGIC.order(r,a,d);const n=a===3?3:4;const ppl=shuffle(r,PEOPLE).slice(0,n);
  for(let g=0;g<300;g++){const truth=Array.from({length:n},()=>r()<.5);const tgt=int(r,0,n-1);const stm=[];const liars=truth.filter(x=>!x).length;
   const solve=()=>{const out=[];for(let m=0;m<1<<n;m++){const T=Array.from({length:n},(_,i)=>!!(m>>i&1));if(stm.every(s=>T[s.who]===truthOf(s,T)))out.push(T)}return out};
   // 개수 말 하나(대칭을 깸) + 사람에 대한 말
   {const who=int(r,0,n-1);const c=truth[who]?liars:pick(r,Array.from({length:n+1},(_,i)=>i).filter(i=>i!==liars));stm.push({who,kind:'count',c})}
   for(let k=0;k<n*3&&stm.length<AGE[a].conds[1];k++){if(new Set(solve().map(T=>T[tgt])).size===1)break;const who=int(r,0,n-1);let about=int(r,0,n-2);if(about>=who)about++;if(stm.some(s=>s.who===who&&s.about===about))continue;
    const claim=truth[who]?truth[about]:!truth[about];stm.push({who,about,claim})}
   const sols=solve();if(!sols.length||new Set(sols.map(T=>T[tgt])).size!==1||sols[0][tgt]!==truth[tgt])continue;const ans=truth[tgt]?'정직해요':'거짓말쟁이예요';
   const lines=stm.map(s=>s.kind==='count'?`${ppl[s.who]}: "우리 중 거짓말쟁이는 ${s.c}명이에요."`:`${ppl[s.who]}: "${ppl[s.about]}는 ${s.claim?'정직해요':'거짓말쟁이예요'}."`);
   return q({text:`🎭 정직한 사람은 항상 참말, 거짓말쟁이는 항상 거짓말을 해요. ${ppl.join(', ')} 네 사람${n===3?'(아니, 세 사람)':''}이 말해요. ${lines.join(' ')} ${ppl[tgt]}는?`.replace(/ 네 사람\(아니, 세 사람\)/,' 세 사람'),answer:ans,choices:['정직해요','거짓말쟁이예요'],explain:`가능한 경우를 모두 따져 보면 ${ppl[tgt]}는 ${ans}`,verify:{kind:'truth',n,stm,tgt,ans:truth[tgt]}})}return null},
 /* 관계 추론: 무게·키 비교로 가장 무거운 것 */
 relation(r,a,d){const n=a<=1?3:4;const its=shuffle(r,['상자','통','자루','바구니','항아리']).slice(0,n);const w=shuffle(r,Array.from({length:n},(_,i)=>i+1));
  const pairs=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)pairs.push([i,j]);const ask=r()<.5?'max':'min';const truthIdx=w.indexOf(ask==='max'?n:1);const clues=[];
  for(const [i,j] of shuffle(r,pairs)){const lists=perms(Array.from({length:n},(_,k)=>k)).filter(p=>clues.every(c=>p[c[0]]>p[c[1]]));const best=new Set(lists.map(p=>p.indexOf(ask==='max'?n-1:0)));if(best.size===1)break;clues.push(w[i]>w[j]?[i,j]:[j,i])}
  const lists=perms(Array.from({length:n},(_,k)=>k)).filter(p=>clues.every(c=>p[c[0]]>p[c[1]]));const best=new Set(lists.map(p=>p.indexOf(ask==='max'?n-1:0)));if(best.size!==1||[...best][0]!==truthIdx)return null;
  return q({text:`⚖️ ${clues.map(([x,y])=>`${its[x]}는 ${its[y]}보다 무거워요.`).join(' ')} 가장 ${ask==='max'?'무거운':'가벼운'} 것은?`,answer:its[truthIdx],choices:its.slice(),explain:`비교를 이어 보면 ${its[truthIdx]}`,verify:{kind:'relation',n,clues,ask,ans:truthIdx}})}});

/* ================= 추리 ================= */
const DEDUCE=F({
 /* 제외법: 세 사람·세 물건 짝 (논리표) */
 elim(r,a,d){const n=a<=2?3:4;const ppl=shuffle(r,PEOPLE).slice(0,n);const things=shuffle(r,['🗡️ 칼','🏹 활','🔮 구슬','🛡️ 방패','📜 두루마리']).slice(0,n);const truth=shuffle(r,Array.from({length:n},(_,i)=>i));   // ppl[i] → things[truth[i]]
  const facts=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)facts.push({i,j,has:truth[i]===j});let all=perms(Array.from({length:n},(_,i)=>i));const clues=[];
  for(const f of shuffle(r,facts.filter(f=>!f.has||r()<.25))){if(all.length===1)break;const nr=all.filter(p=>(p[f.i]===f.j)===f.has);if(nr.length<all.length&&nr.length){clues.push(f);all=nr}}
  if(all.length!==1)return null;const ti=int(r,0,n-1);const ans=things[truth[ti]];
  return q({text:`🕵️ ${ppl.join(', ')}가 ${things.join(', ')}를 하나씩 가졌어요. ${clues.map(c=>`${ppl[c.i]}는 ${things[c.j].split(' ')[1]}을(를) ${c.has?'가졌어요':'안 가졌어요'}.`).join(' ')} ${ppl[ti]}가 가진 것은?`,answer:ans,choices:things.slice(),explain:`하나씩 지워 가면 ${ppl[ti]} → ${ans}`,verify:{kind:'elim',n,clues,ti,ans:truth[ti]}})},
 /* 암호 해독: 그림 = 수 */
 cipher(r,a,d){const ic=shuffle(r,['🍎','🍌','🍇','⭐','🌙']).slice(0,a<=1?2:3);const val=ic.map(()=>int(r,1,a===0?4:a===1?6:a===2?12:a===3?40:90));
  const eqs=[];if(ic.length===2){eqs.push([[0,0],val[0]*2]);eqs.push([[0,1],val[0]+val[1]])}else{eqs.push([[0,0],val[0]*2]);eqs.push([[0,1],val[0]+val[1]]);eqs.push([[1,2],val[1]+val[2]])}
  const askIdx=ic.length-1;const tgt=a>=3?[0,askIdx,askIdx]:[askIdx];const ans=tgt.reduce((s,i)=>s+val[i],0);if(ans>AGE[a].max||val.some(v=>v>AGE[a].max))return null;
  return q({text:`🔐 암호: ${eqs.map(([xs,s])=>xs.map(i=>ic[i]).join('+')+'='+s).join(', ')}. 그렇다면 ${tgt.map(i=>ic[i]).join('+')} = ?`,answer:String(ans),choices:numChoices(r,ans,a<2?2:5,0),explain:ic.map((x,i)=>`${x}=${val[i]}`).join(', ')+` → ${ans}`,verify:{kind:'cipher',eqs,tgt,n:ic.length,ans}})},
 /* 단서 조합: 몇 번 집인가 (줄 서기 + 색) */
 house(r,a,d){const n=a<=1?3:4;const col=shuffle(r,['빨간','파란','노란','초록']).slice(0,n);const truth=shuffle(r,Array.from({length:n},(_,i)=>i));   // 집 번호 i 의 색 = col[truth[i]]
  const facts=[];for(let h=0;h<n;h++){facts.push({kind:'is',h,c:truth[h]});if(h<n-1)facts.push({kind:'left',c1:truth[h],c2:truth[h+1]})}for(let h=0;h<n;h++)for(let c=0;c<n;c++)if(truth[h]!==c)facts.push({kind:'not',h,c});
  let all=perms(Array.from({length:n},(_,i)=>i));const clues=[];
  for(const f of shuffle(r,facts.filter(f=>f.kind!=='is'||r()<.3))){if(all.length===1)break;const nr=all.filter(p=>okH(p,f));if(nr.length<all.length&&nr.length){clues.push(f);all=nr}}if(all.length!==1)return null;
  const askC=int(r,0,n-1);const ans=(truth.indexOf(askC)+1)+'번 집';
  const sayH=f=>f.kind==='is'?`${f.h+1}번 집은 ${col[f.c]} 집이에요.`:f.kind==='not'?`${f.h+1}번 집은 ${col[f.c]} 집이 아니에요.`:`${col[f.c1]} 집 바로 오른쪽은 ${col[f.c2]} 집이에요.`;
  return q({text:`🏠 집 ${n}채가 1번부터 차례로 있어요. ${clues.map(sayH).join(' ')} ${col[askC]} 집은 몇 번?`,answer:ans,choices:Array.from({length:n},(_,i)=>(i+1)+'번 집'),explain:`차례: ${truth.map(c=>col[c]).join(', ')}`,verify:{kind:'house',n,clues,askC,ans:truth.indexOf(askC)}})},
 /* 모순 찾기: 기록 중 맞지 않는 것 (수량) */
 contra(r,a,d){const start=int(r,a===0?5:10,Math.min(AGE[a].max-5,a===0?8:a===1?15:60));const steps=[];let v=start;const m=a===0?2:3;
  for(let i=0;i<m;i++){const add=r()<.5;const k=int(r,1,Math.max(1,Math.min(a===0?2:9,add?AGE[a].max-v:v-1)));v=add?v+k:v-k;steps.push({add,k,after:v})}
  const bad=int(r,0,m-1);const shown=steps.map((s,i)=>i===bad?Object.assign({},s,{after:s.after+(r()<.5?1:-1)*int(r,1,2)}):s);
  // 검증: 첫 단계부터 다시 계산했을 때 틀린 줄이 정확히 하나 (틀린 줄 뒤는 그 줄의 '맞는 값'에서 이어 계산)
  let cur=start;const wrong=[];shown.forEach((s,i)=>{const exp=cur+(s.add?s.k:-s.k);if(exp!==s.after)wrong.push(i);cur=exp});if(wrong.length!==1||wrong[0]!==bad)return null;
  const lab=['첫째','둘째','셋째'];
  return q({text:`📒 창고 기록: 처음 ${ICON.wood} ${start}개. ${shown.map((s,i)=>`${lab[i]} 줄: ${s.add?s.k+'개 들어옴':s.k+'개 나감'} → ${s.after}개`).join(' / ')}. 계산이 틀린 줄은?`,answer:lab[bad]+' 줄',choices:lab.slice(0,m).map(x=>x+' 줄'),explain:`${lab[bad]} 줄은 ${steps[bad].after}개여야 해요`,verify:{kind:'contra',start,shown,bad}})}});

/* ================= 공간 ================= */
const SPACE=F({
 /* 좌우·위치 (6세) / 격자 이동 */
 grid(r,a,d){const W=a===0?3:a<=2?4:5,Hh=W;const sx=int(r,0,W-1),sy=int(r,0,Hh-1);const mv=[];let x=sx,y=sy;const n=a===0?2:a===1?3:a===2?4:5+d;const D=[['↑',0,-1],['↓',0,1],['←',-1,0],['→',1,0]];
  let g=0;while(mv.length<n&&g++<200){const m=pick(r,D);const nx=x+m[1],ny=y+m[2];if(nx<0||ny<0||nx>=W||ny>=Hh)continue;mv.push(m[0]);x=nx;y=ny}if(mv.length<n)return null;
  const cell=(cx,cy)=>String.fromCharCode(65+cy)+(cx+1);const ans=cell(x,y);const opts=new Set([ans]);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1]]){const ox=x+dx,oy=y+dy;if(ox>=0&&oy>=0&&ox<W&&oy<Hh&&opts.size<4)opts.add(cell(ox,oy))}
  return q({text:`🧭 ${W}×${Hh} 지도 (가로 1~${W}, 세로 A~${String.fromCharCode(64+Hh)}). ${ICON.hero}가 ${cell(sx,sy)} 에서 ${mv.join(' ')} 로 움직이면 어디에 있을까요?`,answer:ans,choices:shuffle(r,[...opts]),explain:`한 칸씩 따라가면 ${ans}`,grid:{W,H:Hh,start:[sx,sy]},verify:{kind:'grid',W,H:Hh,start:[sx,sy],mv,ans:[x,y]}})},
 /* 방향 판단 */
 turn(r,a,d){const dirs=['북','동','남','서'];const s=int(r,0,3);const n=a===0?1:a===1?2:3+d;const t=[];let c=s;for(let i=0;i<n;i++){const right=r()<.5;const k=a>=3?pick(r,[1,2]):1;t.push([right,k]);c=(c+(right?k:-k)+40)%4}
  const say=([rt,k])=>`${rt?'오른쪽':'왼쪽'}으로 ${k===2?'두 번':'한 번'}`;return q({text:`🧭 ${dirs[s]}쪽을 보고 있어요. ${t.map(say).join(', ')} 돌면 어느 쪽을 볼까요?`,answer:dirs[c],choices:dirs.slice(),explain:`차례로 돌면 ${dirs[c]}`,verify:{kind:'turn',s,t,ans:c}})},
 /* 최단 경로 (장애물 격자, BFS) */
 path(r,a,d){const W=a<=1?4:5,H=a<=1?4:5;let g=0;while(g++<60){const wall=new Set();const nW=a<=1?2:3+d;for(let i=0;i<nW;i++)wall.add(int(r,0,W-1)+','+int(r,0,H-1));const s=[0,0],e=[W-1,H-1];if(wall.has('0,0')||wall.has(e.join(',')))continue;
   const dist=bfs(W,H,wall,s,e);if(dist<0)continue;const ans=dist;
   const map=Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>x===0&&y===0?'🧒':x===W-1&&y===H-1?'🚩':wall.has(x+','+y)?'🪨':'⬜').join('')).join('\n');
   return q({text:`🗺️ 바위(🪨)는 지날 수 없어요. 위·아래·왼쪽·오른쪽으로 한 칸씩 움직여 🚩까지 가장 적게 몇 칸 움직일까요?`,map,answer:String(ans),choices:numChoices(r,ans,2,1),explain:`가장 짧은 길은 ${ans}칸`,verify:{kind:'path',W,H,wall:[...wall],s,e,ans}})}return null},
 /* 거리 계산 (지도 해석) */
 dist(r,a,d){const pts=['성','마을','광산','숲'];const n=a<=2?3:4;const legs=Array.from({length:n-1},()=>int(r,1,a===0?4:a===1?9:a===2?30:a===3?120:250));const tot=legs.reduce((s,v)=>s+v,0);if(tot>AGE[a].max)return null;
  const back=a>=3&&r()<.5;const ans=back?tot*2:tot;if(ans>AGE[a].max)return null;
  return q({text:`🛣️ ${pts.slice(0,n).map((p,i)=>i<n-1?`${p}→${pts[i+1]} ${legs[i]}km`:'').filter(Boolean).join(', ')}. ${pts[0]}에서 ${pts[n-1]}까지 ${back?'갔다가 다시 돌아오면':'가면'} 모두 몇 km?`,answer:String(ans),choices:numChoices(r,ans,a<2?2:8,1),explain:`${legs.join('+')}=${tot}${back?' ×2='+ans:''}`,verify:{kind:'arith',expr:back?`(${legs.join('+')})*2`:legs.join('+')}})}});

/* ================= 전략 ================= */
const STRAT=F({
 /* 단순 선택 (6세)·효율 비교: 더 많이 주는 것 */
 better(r,a,d){if(a===0){const x=int(r,1,9),y=int(r,1,9);if(x===y)return null;return q({text:`🧺 왼쪽 바구니 ${ICON.food.repeat(x)} / 오른쪽 바구니 ${ICON.food.repeat(y)}. 식량이 더 많은 쪽을 고르면?`,answer:x>y?'왼쪽':'오른쪽',choices:['왼쪽','오른쪽'],explain:`왼쪽 ${x}, 오른쪽 ${y}`,verify:{kind:'cmp',x,y}})}
  const k=a<=2?2:3;const offers=Array.from({length:k},()=>{const g=int(r,a===1?2:4,a===1?9:a===2?30:120);const c=int(r,1,a===1?3:a===2?5:9);return {g:g*c,c}});
  const eff=offers.map(o=>o.g/o.c);const best=eff.indexOf(Math.max(...eff));if(eff.filter(x=>x===eff[best]).length>1)return null;const lab=['가','나','다'];
  return q({text:`💰 상인의 제안: ${offers.map((o,i)=>`(${lab[i]}) ${o.c}시간 일하고 골드 ${o.g}`).join(', ')}. 한 시간에 가장 많이 버는 것은?`,answer:lab[best],choices:lab.slice(0,k),explain:offers.map((o,i)=>`(${lab[i]}) ${o.g}÷${o.c}=${+(o.g/o.c).toFixed(2)}`).join(', '),verify:{kind:'eff',offers,best}})},
 /* 자원 배분: 수레 두 대로 N 이상, 빈 공간 최소 (9세 예시) */
 carts(r,a,d){const k=a<=1?3:4;let g=0;while(g++<80){const caps=shuffle(r,Array.from({length:12},(_,i)=>i+(a<=1?1:3))).slice(0,k).map(x=>x*(a>=3?pick(r,[1,2,5]):1));const need=int(r,Math.min(...caps)+1,caps.reduce((s,v)=>s+v,0)-Math.min(...caps));
   let best=null,cnt=0;for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){const s=caps[i]+caps[j];if(s<need)continue;if(!best||s<best.s){best={i,j,s};cnt=1}else if(s===best.s)cnt++}if(!best||cnt!==1)continue;if(Math.max(need,best.s)>AGE[a].max)continue;
   const ch=[];for(let i=0;i<k;i++)for(let j=i+1;j<k;j++)ch.push(`${caps[i]}과 ${caps[j]}`);const ans=`${caps[best.i]}과 ${caps[best.j]}`;
   return q({text:`${ICON.cart} 수레 용량이 ${caps.join(', ')}이에요. 수레 두 대로 자원 ${need}개 이상을 옮기면서 빈 공간을 가장 적게 하려면?`,answer:ans,choices:shuffle(r,ch).slice(0,Math.min(6,ch.length)).concat([]).filter((v,i,A)=>A.indexOf(v)===i),explain:`합이 ${need} 이상인 짝 중 가장 작은 합 ${best.s} → ${ans} (빈 공간 ${best.s-need})`,verify:{kind:'carts',caps,need,ans:[best.i,best.j]}})}return null},
 /* 최소 비용 / 최적 조합: 예산 안에서 힘 최대 (작은 배낭) */
 knap(r,a,d){const n=a<=2?3:4;const units=['보병','궁병','마법병','기사'];let g=0;while(g++<80){const u=units.slice(0,n).map(nm=>({nm,c:int(r,a<=1?1:2,a<=1?5:a===2?20:a===3?80:150),p:int(r,1,a<=1?5:20)}));const budget=int(r,Math.min(...u.map(x=>x.c))*2,u.reduce((s,x)=>s+x.c,0));
   if(budget>AGE[a].max)continue;let best=null,cnt=0;for(let m=1;m<1<<n;m++){let c=0,p=0;for(let i=0;i<n;i++)if(m>>i&1){c+=u[i].c;p+=u[i].p}if(c>budget)continue;if(!best||p>best.p){best={m,p};cnt=1}else if(p===best.p)cnt++}if(!best||cnt!==1)continue;
   const name=m=>u.filter((_,i)=>m>>i&1).map(x=>x.nm).join('+');const ans=name(best.m);const opts=new Set([ans]);for(let m=1;m<1<<n&&opts.size<4;m++)if(m!==best.m)opts.add(name(m));
   return q({text:`⚔️ 골드 ${budget}로 부대를 한 번씩만 고용해요. ${u.map(x=>`${x.nm}(값 ${x.c}, 힘 ${x.p})`).join(', ')}. 힘의 합이 가장 큰 조합은?`,answer:ans,choices:shuffle(r,[...opts]),explain:`예산 ${budget} 안에서 힘 ${best.p} 가 최대: ${ans}`,verify:{kind:'knap',u,budget,ans:best.m}})}return null},
 /* 일정 계획: 짓는 순서 (먼저 지어야 하는 건물) */
 schedule(r,a,d){const B=['농장','창고','병영','시장','대장간'];const n=a<=1?3:4;const names=shuffle(r,B).slice(0,n);const order=names.slice();   // order: 짓는 순서 정답
  const pre=[];for(let i=1;i<n;i++)pre.push([order[i-1],order[i]]);const ask=int(r,0,n-1);let all=perms(names).filter(p=>pre.every(([x,y])=>p.indexOf(x)<p.indexOf(y)));if(all.length!==1)return null;
  return q({text:`🏗️ ${shuffle(r,pre).map(([x,y])=>`${y}는 ${x}가 있어야 지을 수 있어요.`).join(' ')} ${ask===0?'가장 먼저':ask===n-1?'가장 나중에':(ask+1)+'번째로'} 지을 건물은?`,answer:order[ask],choices:shuffle(r,names),explain:`순서: ${order.join(' → ')}`,verify:{kind:'sched',names,pre,ask,ans:order[ask]}})}});

const DOMAINS=F({math:MATH,logic:LOGIC,deduce:DEDUCE,space:SPACE,strat:STRAT});
const DOMAIN_UI=F({math:'수학',logic:'논리',deduce:'추리',space:'공간',strat:'전략'});
/* 연령별로 쓰는 틀 (6세는 그림·짧은 글, 나이가 많을수록 조건·단계가 많은 틀) */
const TEMPLATES=F({
 math:F([F(['share','cost','pattern','fraction']),F(['share','cost','route','pattern','time','fraction']),F(['share','cost','route','pattern','time','fraction']),F(['cost','route','pattern','time','fraction','share']),F(['fraction','cost','route','pattern','time','share'])]),
 logic:F([F(['icons','relation','order']),F(['icons','order','relation','cond']),F(['order','cond','relation']),F(['truth','order','cond','relation']),F(['truth','order','cond','relation'])]),
 deduce:F([F(['cipher','elim','house']),F(['cipher','elim','house','contra']),F(['elim','house','cipher','contra']),F(['elim','house','cipher','contra']),F(['elim','house','cipher','contra'])]),
 space:F([F(['grid','turn','path']),F(['grid','turn','path','dist']),F(['grid','path','turn','dist']),F(['grid','path','turn','dist']),F(['grid','path','turn','dist'])]),
 strat:F([F(['better','carts','schedule']),F(['better','carts','knap','schedule']),F(['carts','knap','better','schedule']),F(['carts','knap','better','schedule']),F(['knap','carts','better','schedule'])])});

/* ---------- 검증기 (생성기와 따로 다시 계산) ---------- */
function evalArith(expr){if(!/^[0-9+\-*/() ]+$/.test(expr))return NaN;return Function('"use strict";return ('+expr+')')()}
function verify(Q,age){const v=Q.verify;if(!v)return 'no-verify';const a=ageIx(age);let ans;
 switch(v.kind){
  case 'arith':ans=String(evalArith(v.expr));break;
  case 'route':{const sx=v.x.reduce((s,x)=>s+x,0),sy=v.y.reduce((s,x)=>s+x,0);if(sx===sy)return 'tie';ans=`${sx<sy?'A길':'B길'} · ${Math.abs(sx-sy)}분`;break}
  case 'seq':{const s=v.seq;const d1=s.slice(1).map((x,i)=>x-s[i]);let ok=false;
   if(d1.every(x=>x===d1[0]))ok=v.ans===s[s.length-1]+d1[0];else if(s.every((x,i)=>!i||x===s[i-1]*2))ok=v.ans===s[s.length-1]*2;
   else if(d1.length>=3&&d1.every((x,i)=>x===d1[i%2]))ok=v.ans===s[s.length-1]+d1[d1.length%2];else{const k=s[1]-2*s[0];ok=s.every((x,i)=>!i||x===s[i-1]*2+k)&&v.ans===s[s.length-1]*2+k}
   if(!ok)return 'seq';ans=String(v.ans);break}
  case 'time':ans=`${Math.floor(v.end/60)}시 ${v.end%60?v.end%60+'분':''}`.trim();if(v.start+v.dur!==v.end)return 'time';break;
  case 'cycle':{let p=0;for(let L=1;L<=v.seq.length;L++){if(v.seq.every((x,i)=>x===v.seq[i%L])){p=L;break}}if(!p||p*2>v.seq.length)return 'cycle';ans=v.seq[v.seq.length%p];break}
  case 'order':{const all=perms(v.ppl).filter(p=>v.clues.every(c=>sat(p,c)));if(all.length!==1)return 'order-unique';ans=(all[0].indexOf(v.target)+1)+'번째';break}
  case 'cond':{const m=v.objs.map((o,i)=>v.conds.every((c,k)=>o[c]===v.want[k])?i:-1).filter(i=>i>=0);if(m.length!==1)return 'cond-unique';ans=['가','나','다','라'][m[0]];break}
  case 'truth':{const sols=[];for(let m=0;m<1<<v.n;m++){const T=Array.from({length:v.n},(_,i)=>!!(m>>i&1));if(v.stm.every(s=>T[s.who]===truthOf(s,T)))sols.push(T)}
   const vals=new Set(sols.map(T=>T[v.tgt]));if(!sols.length||vals.size!==1)return 'truth-unique';ans=[...vals][0]?'정직해요':'거짓말쟁이예요';break}
  case 'relation':{const lists=perms(Array.from({length:v.n},(_,k)=>k)).filter(p=>v.clues.every(c=>p[c[0]]>p[c[1]]));const best=new Set(lists.map(p=>p.indexOf(v.ask==='max'?v.n-1:0)));if(best.size!==1)return 'rel-unique';if([...best][0]!==v.ans)return 'rel';ans=Q.answer;break}
  case 'elim':{const all=perms(Array.from({length:v.n},(_,i)=>i)).filter(p=>v.clues.every(f=>(p[f.i]===f.j)===f.has));if(all.length!==1||all[0][v.ti]!==v.ans)return 'elim';ans=Q.answer;break}
  case 'cipher':{/* 식으로 값을 다시 구함 */const val=[];for(const [xs,s] of v.eqs){const unk=xs.filter(i=>val[i]==null);const known=xs.filter(i=>val[i]!=null).reduce((t,i)=>t+val[i],0);
    if(unk.length===0)continue;if(new Set(unk).size!==1)return 'cipher';const u=unk[0];const c=unk.length;if((s-known)%c)return 'cipher';val[u]=(s-known)/c}if(val.length<v.n||val.some(x=>x==null))return 'cipher';ans=String(v.tgt.reduce((t,i)=>t+val[i],0));break}
  case 'house':{const all=perms(Array.from({length:v.n},(_,i)=>i)).filter(p=>v.clues.every(f=>okH(p,f)));if(all.length!==1||all[0].indexOf(v.askC)!==v.ans)return 'house';ans=Q.answer;break}
  case 'contra':{let cur=v.start;const wrong=[];v.shown.forEach((s,i)=>{const e=cur+(s.add?s.k:-s.k);if(e!==s.after)wrong.push(i);cur=e});if(wrong.length!==1||wrong[0]!==v.bad)return 'contra';ans=Q.answer;break}
  case 'grid':{let x=v.start[0],y=v.start[1];for(const m of v.mv){if(m==='↑')y--;else if(m==='↓')y++;else if(m==='←')x--;else x++;if(x<0||y<0||x>=v.W||y>=v.H)return 'grid-out'}ans=String.fromCharCode(65+y)+(x+1);break}
  case 'turn':{let c=v.s;for(const [rt,k] of v.t)c=(c+(rt?k:-k)+40)%4;ans=['북','동','남','서'][c];break}
  case 'path':{const d=bfs(v.W,v.H,new Set(v.wall),v.s,v.e);if(d<0)return 'path';ans=String(d);break}
  case 'cmp':ans=v.x>v.y?'왼쪽':'오른쪽';break;
  case 'eff':{const e=v.offers.map(o=>o.g/o.c);const m=Math.max(...e);if(e.filter(x=>x===m).length!==1)return 'eff';ans=['가','나','다'][e.indexOf(m)];break}
  case 'carts':{let best=null,cnt=0;const k=v.caps.length;for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){const s=v.caps[i]+v.caps[j];if(s<v.need)continue;if(!best||s<best.s){best={i,j,s};cnt=1}else if(s===best.s)cnt++}if(!best||cnt!==1)return 'carts';ans=`${v.caps[best.i]}과 ${v.caps[best.j]}`;break}
  case 'knap':{let best=null,cnt=0;const n=v.u.length;for(let m=1;m<1<<n;m++){let c=0,p=0;for(let i=0;i<n;i++)if(m>>i&1){c+=v.u[i].c;p+=v.u[i].p}if(c>v.budget)continue;if(!best||p>best.p){best={m,p};cnt=1}else if(p===best.p)cnt++}if(!best||cnt!==1||best.m!==v.ans)return 'knap';ans=Q.answer;break}
  case 'sched':{const all=perms(v.names).filter(p=>v.pre.every(([x,y])=>p.indexOf(x)<p.indexOf(y)));if(all.length!==1)return 'sched';ans=all[0][v.ask];break}
  default:return 'kind'}
 if(String(ans)!==String(Q.answer))return 'answer-mismatch';
 if(Q.input==='choice'){if(!Array.isArray(Q.choices)||Q.choices.length<2)return 'choices';if(new Set(Q.choices).size!==Q.choices.length)return 'dup-choice';if(Q.choices.filter(c=>c===Q.answer).length!==1)return 'answer-not-in-choices'}
 // 연령 수 범위: 문제 글의 모든 수가 범위 안 (시각·km·번째·지도 칸 표기는 예외 없이 검사)
 const nums=(Q.text.match(/\d+/g)||[]).map(Number);if(nums.some(n=>n>AGE[a].max&&!(v.kind==='time')))return 'age-range';
 if(Q.text.length>(a===0?110:a===1?150:260))return 'too-long';
 return null}

/* ---------- 집합 도우미 ---------- */
function perms(a){if(a.length<=1)return [a.slice()];const out=[];a.forEach((x,i)=>{for(const p of perms(a.slice(0,i).concat(a.slice(i+1))))out.push([x].concat(p))});return out}
function truthOf(s,T){return s.kind==='count'?T.filter(x=>!x).length===s.c:T[s.about]===s.claim}
function sat(p,f){if(f.kind==='before')return p.indexOf(f.x)<p.indexOf(f.y);if(f.kind==='pos')return p.indexOf(f.x)===f.p;return true}
function say(f){return f.kind==='before'?`${f.x}는 ${f.y}보다 앞에 있어요.`:`${f.x}는 ${f.p+1}번째예요.`}
function okH(p,f){if(f.kind==='is')return p[f.h]===f.c;if(f.kind==='not')return p[f.h]!==f.c;if(f.kind==='left')return p.indexOf(f.c2)===p.indexOf(f.c1)+1;return true}
function bfs(W,H,wall,s,e){const seen=new Set([s.join(',')]);let fr=[s],d=0;while(fr.length){for(const [x,y] of fr)if(x===e[0]&&y===e[1])return d;const nx=[];for(const [x,y] of fr)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy,k=X+','+Y;if(X<0||Y<0||X>=W||Y>=H||wall.has(k)||seen.has(k))continue;seen.add(k);nx.push([X,Y])}fr=nx;d++}return -1}
function gcd(a,b){return b?gcd(b,a%b):a}

/* ---------- 문제 하나 만들기 (검증 통과할 때까지 씨앗 바꿔) ---------- */
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function make(dom,tpl,age,diff,seed){const a=ageIx(age);const G=DOMAINS[dom][tpl];if(!G)return null;
 for(let t=0;t<40;t++){const r=RNG.seeded(hashStr(seed+'#'+t));let Q;try{Q=G(r,a,diff)}catch(e){Q=null}if(!Q)continue;const bad=verify(Q,age);if(bad)continue;
  Q.dom=dom;Q.tpl=tpl;Q.age=AGES[a];Q.diff=diff;Q.sig=dom+':'+tpl+':'+hashStr(Q.text+'|'+Q.answer).toString(36);Q.id=Q.sig;return Q}return null}
const API={VERSION,AGES,AGE,DIFF_NAME,DOMAINS,DOMAIN_UI,TEMPLATES,make,verify,ageIx,hashStr,perms,bfs};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).EXAM_BANK=API;
})(typeof window!=='undefined'?window:globalThis);
