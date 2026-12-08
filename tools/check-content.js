#!/usr/bin/env node
/* 학습 콘텐츠 품질 자동 검사 (Phase 15).
   사람이 읽고 판단해야 하는 부분(재미, 문장의 자연스러움 전체)은 대신하지 못한다. 기계로 확인할 수 있는 것만 검사한다:
   - 한글/논리/명탐정/과학 문장의 조사(이/가, 을/를, 은/는, 와/과, 이에요/예요) 받침 일치
   - 모든 문제: ID 중복 없음, 정답이 보기 안에 있음, 보기 중복 없음
   - 명탐정: 이름만 바꾼 사건, 단서 번호, 단서만으로 풀 수 있는지(정답이 단서 글에 나오는지), 단계별 글 길이, 부적절 낱말
   - 영어: 뜻 비어 있음, 비슷한 뜻 보기 제외 후 오답 보기 3개 이상, 그림 없는 문제 수(임시 표시 대상)
   - 한글: 1,014문제, 정답 유일, 같은 단계 안 거의 같은 문제
   - 짝꿍 카드: 별 기준 경계(memGrade)와 안내 문구(memCrit)가 같은지
   - 도형 탐험대: 모든 퍼즐이 풀리고 저장된 정답이 올바른지
   - 규칙의 미궁: 단계마다 300문제를 만들어 정답이 하나뿐인지(숫자·반복·방향 규칙은 직접 다시 풀어 확인)
   - 숨은그림: 클릭 원 안에 다른 물건 중심이 없는지, 좌표가 판 안에 있는지
   사용: node tools/check-content.js [--json] [--md docs/content-qa.md]   오류가 있으면 종료 코드 1 */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const ctx={console,Math,JSON,Date};ctx.window=ctx;ctx.self=ctx;vm.createContext(ctx);
for(const f of ['english','hangul','science','detective','hidden','shapes'])vm.runInContext(rd(`learn/data/${f}.js`),ctx,{filename:f});
const D=ctx.LEARN_DATA;
// 게임 파일을 읽기 위한 최소 LEARN (브라우저 없이)
function rng(seed){let a=seed>>>0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const sh=(r,a)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
ctx.LEARN={games:{},u:{esc:s=>String(s),rnd:n=>0,shuffle:a=>a,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),rng,pick:a=>a[0],sh},register(g){this.games[g.id]=g},wrongList:()=>[],st:()=>({})};
vm.runInContext(rd('learn/games/logic.js'),ctx,{filename:'logic.js'});
vm.runInContext(rd('learn/games/memory.js'),ctx,{filename:'memory.js'});
const SC=require(path.join(ROOT,'learn/games/shapes-solver.js'));

const errors=[],warns=[],info={};
const E=(area,msg)=>errors.push(`[${area}] ${msg}`),W=(area,msg)=>warns.push(`[${area}] ${msg}`);
const strip=s=>String(s==null?'':s).replace(/<[^>]+>/g,'');

/* 조사 검사: 따옴표·괄호 바로 뒤의 조사, 또는 낱말 바로 뒤의 이에요/예요 (낱말 속 '이'와 헷갈리지 않도록 이 두 경우만 본다) */
const JOSA={이에요:1,예요:0,이:1,가:0,을:1,를:0,은:1,는:0,과:1,와:0};
const RX=/([가-힣])([”"’')\]]*)(이에요|예요|이|가|을|를|은|는|과|와)(?=[\s.,!?”"]|$)/g;
function josa(area,id,text){const s=strip(text);let m;RX.lastIndex=0;while((m=RX.exec(s))){let ch=m[1];
 // 괄호 안 설명 뒤의 조사는 괄호 앞 낱말에 맞춘다: 쇠(철)는, 얼음(고체)이
 if(m[2].includes(')')){const o=s.lastIndexOf('(',m.index);if(o>0&&/[가-힣]/.test(s[o-1]))ch=s[o-1];else continue}
 const n=ch.charCodeAt(0)-0xAC00,has=n%28>0;
 if(!m[2]&&!/예요/.test(m[3]))continue;if(JOSA[m[3]]!==+has)E(area,`${id} 조사 오류: “${s.slice(Math.max(0,m.index-10),m.index+m[0].length+2)}”`)}}
const allText=o=>{const out=[];(function walk(v){if(typeof v==='string')out.push(v);else if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')Object.values(v).forEach(walk)})(o);return out};

/* ---------- 한글 ---------- */
{const B=D.hangul.build(),qs=Object.values(B).flat(),ids=new Set();
 info.hangul={total:qs.length,byL:Object.keys(B).map(k=>B[k].length)};
 if(qs.length!==1014)E('한글',`문제 수 ${qs.length} (1,014여야 함)`);
 const seen={};
 for(const q of qs){if(ids.has(q.id))E('한글',`ID 중복 ${q.id}`);ids.add(q.id);
  if(q.type==='order'){const o=q.order||{};if(JSON.stringify([...o.chips].sort())!==JSON.stringify([...o.answer].sort()))E('한글',`${q.id} 순서 조각과 정답이 다름`);josa('한글',q.id,q.prompt);continue}
  const vs=q.choices.map(c=>c.v);if(!vs.includes(q.answer))E('한글',`${q.id} 정답이 보기에 없음`);
  if(new Set(vs).size!==vs.length)E('한글',`${q.id} 보기 중복`);if(vs.length<2)E('한글',`${q.id} 보기 ${vs.length}개`);
  ['prompt','expl','ask'].forEach(f=>q[f]&&josa('한글',q.id,q[f]));
  const L=q.id.slice(3,5),k=L+'|'+strip(q.prompt)+'|'+q.answer;if(seen[k])W('한글',`같은 단계에 거의 같은 문제: ${seen[k]} / ${q.id}`);else seen[k]=q.id}
 // 반대말·비슷한 말: 오답 보기 안에 정답과 같은 뜻이 섞이면 안 된다 (같은 문제의 다른 보기가 다른 문제의 정답으로 같은 낱말과 짝인지)
 const pairs={};qs.filter(q=>/-(an|sy)-/.test(q.id)).forEach(q=>{const w=strip(q.prompt).split(/[의와과(]/)[0].trim();(pairs[q.id.split('-')[2]+w]=pairs[q.id.split('-')[2]+w]||new Set()).add(q.answer)});
 qs.filter(q=>/-(an|sy)-/.test(q.id)).forEach(q=>{const w=strip(q.prompt).split(/[의와과(]/)[0].trim(),ok=pairs[q.id.split('-')[2]+w];q.choices.forEach(c=>{if(c.v!==q.answer&&ok.has(c.v))E('한글',`${q.id} 오답 보기 “${c.v}”도 정답이 될 수 있음`)})})}

/* ---------- 영어 ---------- */
{const ws=D.english.words,ids=new Set();let noPic=0;
 const assets=fs.existsSync(path.join(ROOT,'assets/present.js'))?rd('assets/present.js'):'';
 for(const w of ws){if(ids.has(w.id))E('영어',`ID 중복 ${w.id}`);ids.add(w.id);
  if(!w.ko||!w.word)E('영어',`${w.id} 낱말/뜻 비어 있음`);
  if(!w.img&&!assets.includes(`"en.${w.id}"`))noPic++;
  const syn=new Set(w.syn||[]),pool=ws.filter(x=>x.id!==w.id&&x.ko!==w.ko&&x.word!==w.word&&!syn.has(x.word)&&x.sentence===w.sentence&&!(x.syn||[]).includes(w.word));
  if(pool.length<3)E('영어',`${w.id} 오답 보기 후보 ${pool.length}개`)}
 const kos={};ws.forEach(w=>{(kos[w.ko]=kos[w.ko]||[]).push(w.word)});
 Object.entries(kos).filter(([k,v])=>v.length>1).forEach(([k,v])=>W('영어',`같은 뜻 “${k}”: ${v.join(', ')} (보기에 함께 나오지 않도록 제외됨)`));
 info.english={total:ws.length,noPic,byAge:ws.reduce((a,w)=>(a[w.age]=(a[w.age]||0)+1,a),{})}}

/* ---------- 과학 ---------- */
{const S=D.science,ids=new Set();info.science={total:S.length};
 for(const t of S){if(ids.has(t.id))E('과학',`ID 중복 ${t.id}`);ids.add(t.id);
  allText(t).forEach(s=>josa('과학',t.id,s));
  for(const q of [].concat(t.pq||[],t.qz||[],t.quiz||[])){const ch=q.o||q.choices||q.c;if(!ch)continue;const a=q.a!=null?q.a:q.answer;
   if(typeof a==='number'?!(a>=0&&a<ch.length):!ch.includes(a))E('과학',`${t.id} 퀴즈 정답이 보기 밖`);if(new Set(ch).size!==ch.length)E('과학',`${t.id} 퀴즈 보기 중복`)}}}

/* ---------- 명탐정 ---------- */
{const C=D.detective,ids=new Set();
 const BAD=/(^|[^가-힣])(죽이|죽었|시체|피가|피를|칼로|총을|때렸|때리|바보|멍청|술을|담배|도박)|살인(사건|자|범)/;
 const skel=c=>{let s=JSON.stringify([c.request,c.intro,(c.people||[]).map(p=>p.say),(c.evidence||[]).map(e=>e.desc),c.q,c.choices,c.items]);
  [c.client].concat(c.people||[]).forEach(p=>{if(p&&p.n)s=s.split(p.n).join('◯')});return s};
 const sk={},lens={},noClue=[];
 for(const c of C){if(ids.has(c.id))E('명탐정',`ID 중복 ${c.id}`);ids.add(c.id);
  allText(c).forEach(s=>{josa('명탐정',c.id,s);if(BAD.test(s))E('명탐정',`${c.id} 부적절할 수 있는 낱말: “${s.match(BAD)[0].trim()}”`)});
  const k=skel(c);if(sk[k])E('명탐정',`이름만 다른 사건: ${sk[k]} / ${c.id}`);else sk[k]=c.id;
  (c.need||[]).forEach(n=>{const arr=n[0]==='p'?c.people:c.evidence;if(!arr||!arr[+n.slice(1)])E('명탐정',`${c.id} 필요한 단서 ${n} 없음`)});
  if(!c.why)E('명탐정',`${c.id} 해설 없음`);if(!(c.hints||[]).length)W('명탐정',`${c.id} 힌트 없음`);
  if(c.kind==='mc'){if(!(c.answer>=0&&c.answer<c.choices.length))E('명탐정',`${c.id} 정답 번호 오류`);
   if(new Set(c.choices).size!==c.choices.length)E('명탐정',`${c.id} 보기 중복`);
   if(c.wrong&&c.wrong.length!==c.choices.length)E('명탐정',`${c.id} 오답 설명 수가 보기 수와 다름`);
   if(c.wrong)c.choices.forEach((x,i)=>{if(i!==c.answer&&!c.wrong[i])W('명탐정',`${c.id} 오답 “${x}” 설명 없음`)});
   // 단서만으로 풀 수 있는가: 필요한 단서·의뢰·소개 글 어딘가에 정답 낱말(또는 정답의 핵심 글자)이 나와야 한다
   const ans=String(c.choices[c.answer]),clue=[c.request,c.intro].concat((c.need||[]).map(n=>{const a=n[0]==='p'?c.people:c.evidence,o=a&&a[+n.slice(1)];return o?(o.say||o.desc||'')+' '+(o.n||''):''})).join(' ');
   const core=ans.replace(/[\s\p{Extended_Pictographic}️]/gu,'');
   const cl=clue.replace(/\s/g,''),stem=core.length>2?core.slice(0,core.length-1):core.slice(0,1);
   if(!cl.includes(core)&&!cl.includes(stem)&&!(c.people||[]).some(p=>core.includes(p.n)||p.n.includes(core)))noClue.push(c.id)}
  else if(c.kind==='order'){if(!(c.items||[]).length)E('명탐정',`${c.id} 순서 항목 없음`);
   // 순서 항목마다 그 일을 가리키는 단서 낱말이 있어야 한다 (항목 낱말의 앞 두 글자가 단서 글에 나오는지)
   const ev=[c.intro].concat((c.evidence||[]).map(e=>e.desc),(c.people||[]).map(p=>p.say)).join(' ');
   (c.items||[]).forEach(it=>{if(!it.split(/\s+/).some(w=>w&&ev.includes(w.slice(0,2))))E('명탐정',`${c.id} 순서 항목 “${it}”을 가리키는 단서가 없음`)})}
  else E('명탐정',`${c.id} 알 수 없는 종류 ${c.kind}`);
  const len=strip([c.request,c.intro].concat((c.people||[]).map(p=>p.say),(c.evidence||[]).map(e=>e.desc)).join('')).length;(lens[c.L]=lens[c.L]||[]).push(len)}
 for(let L=1;L<=15;L++)for(let i=1;i<=10;i++){const id=`det-${String(L).padStart(2,'0')}-${String(i).padStart(2,'0')}`;if(!ids.has(id))E('명탐정',`기존 ID 없음 ${id}`)}
 if(C.length!==350)E('명탐정',`사건 수 ${C.length}`);
 const LIM=L=>L<=3?320:L<=7?480:L<=11?640:800;
 Object.entries(lens).forEach(([L,a])=>a.forEach((n,i)=>{if(n>LIM(+L))W('명탐정',`${L}단계 사건 글이 깁니다 (${n}자, 기준 ${LIM(+L)}자)`)}));
 info.detective={total:C.length,lenByL:Object.fromEntries(Object.entries(lens).map(([L,a])=>[L,{avg:Math.round(a.reduce((x,y)=>x+y,0)/a.length),max:Math.max(...a)}])),
  answerNotInClues:noClue.length,answerNotInCluesIds:noClue}}

/* ---------- 짝꿍 카드 ---------- */
{const g=ctx.LEARN.memGrade,c=ctx.LEARN.memCrit;const rows=[];
 for(let L=1;L<=15;L++){const k=c(L),N=k.N,pairs=N/2;
  for(let t=pairs;t<=N*2;t++){const s=g(L,t);const want=L<=5?(t<=N/2?3:t<=N?2:0):(t<N?3:t<=k.max?2:0);if(s!==want)E('짝꿍',`${L}단계 시도 ${t}번: 별 ${s} (안내 문구 기준 ${want})`)}
  if(g(L,pairs)!==3)E('짝꿍',`${L}단계 한 번도 안 틀려도 별 3개가 아님`);
  rows.push({L,cards:N,star3:k.g,star2:k.o,star0:k.f,mistakes3:L<=5?0:N-1-pairs})}
 info.memory=rows}

/* ---------- 도형 탐험대 ---------- */
{let n=0,bad=0;const big=[];
 for(const lv of D.shapes)for(const p of lv.puzzles){n++;
  const r=SC.solve({rows:p.rows},p.pieces,{flip:!!lv.flip,limit:1});if(!r.sols.length){E('도형',`${p.id} 풀 수 없음${r.areaMismatch?' (넓이 다름)':''}`);bad++}
  const T=SC.targetSet({rows:p.rows}),used=new Set();(p.sol||[]).forEach(s=>{const [i,cs]=s.split(':');cs.split(' ').forEach(xy=>{if(!T.has(xy)||used.has(xy))E('도형',`${p.id} 저장된 정답 칸 오류 ${xy}`);used.add(xy)})});
  if(used.size!==T.size)E('도형',`${p.id} 저장된 정답이 판을 다 덮지 않음`);
  const W_=Math.max(...p.rows.map(r=>r.length)),H=p.rows.length;if(W_>8||H>8||p.pieces.length>8)big.push(`${p.id}(${W_}×${H}, 조각 ${p.pieces.length})`)}
 if(big.length)W('도형',`큰 판(휴대폰에서 칸이 작아질 수 있음): ${big.join(', ')}`);
 info.shapes={puzzles:n,unsolvable:bad}}

/* ---------- 규칙의 미궁 ---------- */
{const make=ctx.LEARN.logicMake,per={};
 const toks=html=>[...String(html).matchAll(/<span class="ltk( num| emo| q)?"[^>]*>([\s\S]*?)<\/span>/g)].map(m=>m[1]===' q'?'?':m[1]===' num'?{n:+m[2]}:m[1]===' emo'?{e:m[2]}:
   ({k:(m[2].match(/aria-label="([^"]+)"/)||[])[1]+'|'+(m[2].match(/scale\(([\d.]+)\)/)||[])[1]+'|'+(m[2].match(/rotate\((\d+)/)||[])[1]}));
 const key=t=>JSON.stringify(t);
 for(let L=1;L<=15;L++){let n=0,fail=0;const tags={};
  for(let s=1;s<=300;s++){const q=make(L,s*7+L);if(!q){fail++;continue}n++;tags[q.tag]=(tags[q.tag]||0)+1;
   const vs=q.choices.map(c=>c.v);if(!vs.includes(q.answer))E('미궁',`${q.id} 정답이 보기에 없음`);if(new Set(vs).size!==vs.length)E('미궁',`${q.id} 보기 중복`);if(vs.length<3)E('미궁',`${q.id} 보기 ${vs.length}개`);
   ['prompt','expl'].forEach(f=>josa('미궁',q.id,q[f]));
   // 줄 규칙 문제는 다시 풀어 본다: 보이는 줄에서 규칙을 찾아 ? 를 계산하고, 그 값이 정답 하나뿐인지
   if(/반복|숫자 증가|숫자 감소|방향/.test(q.tag)){const seq=toks(q.img),i=seq.indexOf('?');if(i<0)continue;const shown=seq.slice(0,i);
    const opt=q.choices.map(c=>({v:c.v,t:toks(c.t)[0]}));let want;
    if(/숫자/.test(q.tag)){const d=shown[1].n-shown[0].n;if(!shown.every((x,j)=>!j||x.n-shown[j-1].n===d))E('미궁',`${q.id} 보이는 수가 일정하게 변하지 않음`);want={n:shown[shown.length-1].n+d}}
    else if(/방향/.test(q.tag)){const a=shown.map(x=>+x.k.split('|')[2]),d=((a[1]-a[0])%360+360)%360;if(!a.every((x,j)=>!j||((x-a[j-1])%360+360)%360===d))E('미궁',`${q.id} 방향이 일정하게 돌지 않음`);want={k:shown[0].k.split('|').slice(0,2).join('|')+'|'+((a[a.length-1]+d)%360)}}
    else if(/복합/.test(q.tag)){const lab=x=>x.k.split('|')[0].split(' '),per=a=>{let p=1;for(;p<a.length;p++)if(a.every((x,j)=>j<p||x===a[j-p]))break;return p};
     const cs=shown.map(x=>lab(x)[0]),ss=shown.map(x=>lab(x)[1]),pc=per(cs),ps=per(ss);if(shown.length<2*pc||shown.length<2*ps)E('미궁',`${q.id} 색깔/모양 반복이 두 번 이상 보이지 않음`);
     want={k:cs[cs.length-pc]+' '+ss[ss.length-ps]+'|'+shown[0].k.split('|').slice(1).join('|')}}
    else{let p=1;for(;p<shown.length;p++)if(shown.every((x,j)=>j<p||key(x)===key(shown[j-p])))break;if(shown.length<2*p)E('미궁',`${q.id} 반복이 두 번 이상 보이지 않음`);want=shown[shown.length-p]}
    const hit=opt.filter(o=>key(o.t)===key(want));if(hit.length!==1)E('미궁',`${q.id} 규칙에 맞는 보기 ${hit.length}개`);else if(hit[0].v!==q.answer)E('미궁',`${q.id} 정답과 규칙 풀이가 다름`)}}
  per[L]={made:n,skipped:fail,tags};if(n<250)E('미궁',`${L}단계 문제 만들기 실패가 많음 (${fail}/300)`)}
 info.logic=per}

/* ---------- 숨은그림 ---------- */
{const M=D.hidden.missions;let n=0;const HH=75;
 for(const m of M){n++;const tg=m.items.map((o,k)=>o.t?k:-1).filter(k=>k>=0);if(!tg.length)E('숨은그림',`${m.id} 찾을 대상 없음`);
  m.items.forEach((o,k)=>{if(!(o.x>=0&&o.x<=100&&o.y>=0&&o.y<=HH))E('숨은그림',`${m.id} 물건 ${k} 좌표가 판 밖 (${o.x},${o.y})`)});
  tg.forEach(k=>{const o=m.items[k];if(!(o.r>0))E('숨은그림',`${m.id} 대상 ${k} 클릭 반경 없음`);if(o.r<3)W('숨은그림',`${m.id} 대상 ${k} 클릭 반경이 작음 (${o.r})`);
   m.items.forEach((x,j)=>{if(j===k||x.t)return;const d=Math.hypot(x.x-o.x,x.y-o.y);if(d<o.r*0.6)E('숨은그림',`${m.id} 대상 ${k} 클릭 원 안에 다른 물건 ${j}(${x.e})가 겹침 (거리 ${d.toFixed(1)})`)})})}
 info.hidden={missions:n}}

const out={errors,warns,info};
if(process.argv.includes('--json'))console.log(JSON.stringify(out,null,1));
else{console.log(`콘텐츠 검사: 오류 ${errors.length}개, 확인 필요 ${warns.length}개`);errors.slice(0,80).forEach(e=>console.log('  ✗ '+e));warns.slice(0,30).forEach(w=>console.log('  ! '+w));if(warns.length>30)console.log(`  … 확인 필요 ${warns.length-30}개 더`)}
const mi=process.argv.indexOf('--md');
if(mi>0){const f=process.argv[mi+1];const md=require('fs');
 const s=[];s.push('<!-- tools/check-content.js --md 로 만든 자동 검사 결과 -->','## 자동 검사 결과',``,`- 오류: **${errors.length}개**`,`- 확인 필요(사람 검토): **${warns.length}개**`,'');
 if(errors.length){s.push('### 오류','');errors.forEach(e=>s.push('- '+e));s.push('')}
 if(warns.length){s.push('### 확인 필요','');warns.forEach(e=>s.push('- '+e));s.push('')}
 s.push('### 요약 수치','','```json',JSON.stringify(info,null,1),'```');md.writeFileSync(f,s.join('\n')+'\n');console.error('저장: '+f)}
process.exitCode=errors.length?1:0;
