/* 두뇌 RPG (Phase 27.5-5) · 언어·인지·관찰 미니게임 4종의 순수 로직 (난이도표·문제 생성·검증·판정)
   스트룹 테스트(mg2:stroop) · 애너그램(mg2:anagram) · 단어찾기(mg2:wordsearch) · 다른 그림 찾기(mg2:oddone)
   - 네 게임 모두 자동 판정 (제출 버튼 없음). 풀이 시간·정답 보너스 시간은 공통 엔진(mg2-core) 표를 그대로 쓴다.
   - 생성기는 시도 횟수에 상한이 있다 (비정상 난수에서도 멈추지 않음). 실패하면 null → 공통 엔진이 다시 시도하거나 오류로 되돌린다.
   - 화면은 rpg2/mg2-lang-views.js 가 각 모듈의 view 로 붙인다. 이 파일은 Node 테스트에서 그대로 쓴다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const M=isNode?require('./mg2-core.js'):root.BP2.MG2;
const WD=isNode?require('./mg2-words.js'):root.BP2.MG2W;
const PROF=isNode?require('./mg2-profiles.js'):root.BP2.MG2PROF;   // 2026-12-15 최종 난이도표 (300 프로필)
const PROFP=(id,A,T)=>PROF.get(id,A,T).params;
const {int,pick,shuffle}=RNG;
const TI={sub:0,main:1,power:2,ult:3};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* =====================================================================
   08. 스트룹 테스트 (지시서 4)
   ===================================================================== */
/* 2026-12-15: 제한시간 10/20/30/45초·목표 점수·실제 색 수·불일치 확률·정답 +10/오답 -5 = 프로필 값 (기존 점수제 유지, 오답 무제한, 점수 하한 없음 유지) */
const SP_RIGHT=10,SP_WRONG=-5;
// 색상 목록 (지시서 순서). 색 수가 k 이면 앞에서부터 k 개를 쓴다 (기술 구현값)
const SP_COLORS=[{k:'red',n:'빨강',hex:'#e5484d'},{k:'blue',n:'파랑',hex:'#1d6fe0'},{k:'green',n:'초록',hex:'#16a463'},{k:'yellow',n:'노랑',hex:'#f2c200'},{k:'purple',n:'보라',hex:'#8b3fd9'},{k:'orange',n:'주황',hex:'#ff7a1a'}];
const SP_TRIALS=300;      // 한 판에 미리 만드는 문제 수 (45초에 300문제 = 0.15초/문제보다 빠르면 처음부터 다시 돈다)
const SP_LOCK_MS=150;     // 답한 직후 입력 잠금 (같은 손가락 두 번 눌림이 다음 문제에 채점되지 않게, 기술 구현값)
function stroopParams(A,T){const x=PROFP('stroop',A,T);return {colors:x.colors,mismatch:x.mismatchPct/100,goal:x.goalScore,right:x.correctScore,wrong:x.wrongScore,timeSec:x.timeLimitSec,trials:SP_TRIALS,lockMs:SP_LOCK_MS}}
/* 문제 하나: 글자의 뜻(word) + 실제 글자 색(ink). 불일치 확률대로 먼저 정하고, 바로 앞 문제와 똑같은 (뜻, 색) 은 피한다 (화면이 바뀐 것을 알 수 있게) */
function stroopTrial(r,k,mis,prev){const bad=prev&&((w,c)=>w===prev.word&&c===prev.ink);const mm=r()<mis;
 for(let t=0;t<16;t++){const w=int(r,0,k-1);let c=w;if(mm){c=int(r,0,k-2);if(c>=w)c++}if(!bad||!bad(w,c))return {word:w,ink:c,mis:mm}}
 // 상한: 결정적으로 앞 문제와 다른 조합
 const w=prev?(prev.word+1)%k:0;let c=w;if(mm)c=(w+1)%k;return {word:w,ink:c,mis:mm}}
function genStroop(cf,r){const P=cf.params,k=P.colors,list=[];let prev=null;for(let i=0;i<P.trials;i++){prev=stroopTrial(r,k,P.mismatch,prev);list.push(prev)}
 return {q:{colors:k,trials:list,goal:P.goal},a:null,sig:'sp|'+k+'|'+list.slice(0,12).map(x=>x.word+''+x.ink).join('')}}
function validStroop(p){const P=p.cfg.params,q=p.q;if(q.colors!==P.colors||q.trials.length!==P.trials)return false;
 return q.trials.every((x,i)=>x.word>=0&&x.word<q.colors&&x.ink>=0&&x.ink<q.colors&&(x.mis===(x.word!==x.ink))&&(!i||x.word!==q.trials[i-1].word||x.ink!==q.trials[i-1].ink))}
const stroopTrialAt=(q,i)=>q.trials[((i%q.trials.length)+q.trials.length)%q.trials.length];
/* 판정: 고른 색 = 실제 글자 색 */
const checkStroop=(p,i,choice)=>choice===stroopTrialAt(p.q,i).ink;
/* 점수: 정답 +10, 오답 -5. 최소 0점 제한은 정해지지 않아 두지 않는다 (음수 가능, 보고 항목) */
const stroopScore=(score,ok)=>score+(ok?SP_RIGHT:SP_WRONG);

/* =====================================================================
   11. 애너그램 (지시서 5)
   ===================================================================== */
/* 2026-12-15: 글자 수·출제 단어 수·방해 글자 수·힌트 유형·문제별 도전(1/1/1/2) = 프로필 값. 명시적 제출 버튼, 정답 시간 추가 없음 */
const AG_HINTS={'그림':'picture','그림+뜻':'picMean','뜻':'meaning','뜻+주제':'meanTopic'};
const AG_AGE={6:[2,3],7:[2,4],8:[2,4],9:[3,5],10:[3,6]};   // 나이별 글자 수 전체 범위 (모든 등급의 합)
const AG_REVEAL_MS=700;   // 정답 단어 결합·뜻 표시 뒤 다음 단어까지 (기술 구현값, 이 동안 입력 잠금. 풀이 시간은 흐른다)
function anagramParams(A,T){const x=PROFP('anagram',A,T);
 return {words:x.words,minLen:x.length[0],maxLen:x.length[1],decoys:x.decoys,itemAttempts:x.attemptsPerWord,hint:AG_HINTS[x.hint],hintName:x.hint,revealMs:AG_REVEAL_MS}}
// 힌트 유형에 필요한 자료가 있는 단어만 (그림 = 그림 자산, 뜻 = 뜻풀이, 주제 = 주제)
/* 뜻·주제에 정답의 2글자 이상 부분이 들어 있으면(예: 자전거길 ↔ '자전거가 다니는 길') 단어 조합 문제에 쓰지 않는다 (단어 찾기는 힌트를 보여 주지 않으므로 그대로 씀) */
const leaks=e=>{const s=Array.from(e.w),txt=(e.hint||'')+'|'+(e.topic||'');for(let L=2;L<=s.length;L++)for(let i=0;i+L<=s.length;i++)if(txt.includes(s.slice(i,i+L).join('')))return true;return false};
const hintOk=(e,h)=>!leaks(e)&&!!e&&(h==='picture'?!!e.emoji:h==='picMean'?!!(e.emoji&&e.hint):h==='meaning'?!!e.hint:h==='meanTopic'?!!(e.hint&&e.topic):false);
const sylOf=WD.syl;
/* 순열을 만들지 않고 검사: 글자 묶음(pool)에서 len 글자를 골라 만들 수 있는 '다른' 낱말 (전체 낱말 집합 안) */
function multiset(a){const m=new Map();a.forEach(x=>m.set(x,(m.get(x)||0)+1));return m}
function canForm(word,pool){const need=multiset(sylOf(word)),have=multiset(pool);for(const [k,v] of need)if((have.get(k)||0)<v)return false;return true}
const BY_LEN=new Map();WD.ALL.forEach(w=>{const n=sylOf(w).length;if(!BY_LEN.has(n))BY_LEN.set(n,[]);BY_LEN.get(n).push(w)});
function altWords(answer,pool){const n=sylOf(answer).length;return (BY_LEN.get(n)||[]).filter(w=>w!==answer&&canForm(w,pool))}
/* 방해 글자 후보: 같은 나이 구간 다른 단어들의 음절 (정답 단어에 없는 음절만) */
function decoyPool(A,answer){const own=new Set(sylOf(answer)),s=new Set();WD.byAge(A).forEach(x=>{if(x.w!==answer)sylOf(x.w).forEach(c=>{if(!own.has(c))s.add(c)})});return [...s].sort()}
/* 섞기: 방해 글자를 뺀 읽는 순서가 정답과 같으면 다시 (상한 뒤에는 한 칸 돌리기) */
function scramble(tiles,answer,r){const read=t=>t.filter(x=>!x.decoy).map(x=>x.s).join('');
 for(let t=0;t<24;t++){const s=shuffle(r,tiles);if(read(s)!==answer)return s}
 for(let k=1;k<tiles.length;k++){const s=tiles.slice(k).concat(tiles.slice(0,k));if(read(s)!==answer)return s}
 return null}
function agWord(A,entry,P,r){const ss=sylOf(entry.w);
 for(let t=0;t<12;t++){const dp=P.decoys?shuffle(r,decoyPool(A,entry.w)).slice(0,P.decoys):[];if(dp.length<P.decoys)return null;
  const pool=ss.concat(dp);if(altWords(entry.w,pool).length)continue;   // 방해 글자로 다른 낱말이 만들어지면 다른 방해 글자
  const tiles=ss.map((s,i)=>({id:'a'+i,s,decoy:false})).concat(dp.map((s,i)=>({id:'d'+i,s,decoy:true})));const sc=scramble(tiles,entry.w,r);if(!sc)return null;
  return {w:entry.w,id:entry.id||null,len:ss.length,hint:entry.hint,emoji:entry.emoji,topic:entry.topic||null,tiles:sc}}
 return null}
function genAnagram(cf,r){const P=cf.params,A=cf.age,cand=WD.byAge(A).filter(x=>x.len>=P.minLen&&x.len<=P.maxLen&&hintOk(x,P.hint));if(cand.length<P.words)return null;
 const out=[];for(const e of shuffle(r,cand)){if(out.length>=P.words)break;const w=agWord(A,e,P,r);if(w)out.push(w)}
 if(out.length<P.words)return null;
 return {q:{words:out,itemAttempts:P.itemAttempts,hint:P.hint},a:out.map(x=>x.w),sig:'ag|'+out.map(x=>x.w).join(',')}}
function validAnagram(p){const P=p.cfg.params,q=p.q,A=p.cfg.age;if(!q||q.words.length!==P.words)return false;if(new Set(q.words.map(x=>x.w)).size!==q.words.length)return false;
 return q.words.every(x=>{const ss=sylOf(x.w),e=WD.LEX.find(l=>l.w===x.w&&l.age===A);if(!e||!WD.isHangul(x.w))return false;
  if(ss.length<P.minLen||ss.length>P.maxLen||!hintOk(e,P.hint))return false;
  if(x.tiles.length!==ss.length+P.decoys||new Set(x.tiles.map(t=>t.id)).size!==x.tiles.length)return false;
  const real=x.tiles.filter(t=>!t.decoy).map(t=>t.s),dec=x.tiles.filter(t=>t.decoy).map(t=>t.s);if(dec.length!==P.decoys||real.slice().sort().join()!==ss.slice().sort().join())return false;
  if(dec.some(s=>ss.includes(s)))return false;if(real.join('')===x.w)return false;
  if(altWords(x.w,x.tiles.map(t=>t.s)).length)return false;
  if(!x.hint||x.hint.includes(x.w)||(x.topic&&x.topic.includes(x.w)))return false;return true})}   // 힌트에 정답 직접 포함 금지
/* 판정: 고른 글자(타일 id 순서)를 이으면 정답 단어 — 같은 음절은 어느 타일이어도 된다. 같은 타일 두 번은 무효 */
function checkAnagram(p,k,ids){const x=p.q.words[k];if(!x||!Array.isArray(ids)||ids.length!==x.len||new Set(ids).size!==ids.length)return false;
 const m=new Map(x.tiles.map(t=>[t.id,t]));if(!ids.every(id=>m.has(id)))return false;return ids.map(id=>m.get(id).s).join('')===x.w}

/* =====================================================================
   12. 단어찾기 (지시서 6)
   ===================================================================== */
// 방향 [행 변화, 열 변화]. 정방향 대각선은 ↘ 하나 (행·열 모두 증가: 왼쪽 위 → 오른쪽 아래, 기술 구현값)
const DIR={E:[0,1],S:[1,0],SE:[1,1],NE:[-1,1],W:[0,-1],N:[-1,0],NW:[-1,-1],SW:[1,-1]};
/* 2026-12-15: 판 한 변·찾을 단어 수·글자 수·배치 방향·교차 허용·유사 글자 확률 = 프로필 값. 6세 보조만 첫 글자 강조 */
const WS_TRIES=400;   // 배치 시도 상한 (한 번의 생성)
function wordsearchParams(A,T){const x=PROFP('wordsearch',A,T),g=x.grid;
 return {grid:g,words:x.words,cross:!!x.cross,similar:x.similarPct/100,minLen:Math.min(x.length[0],g),maxLen:Math.min(x.length[1],g),dirs:x.directions.slice(),firstHint:A<=6&&T==='sub'}}
const FILL=(()=>{const s=new Set();WD.LEX.forEach(x=>sylOf(x.w).forEach(c=>s.add(c)));return [...s].sort()})();   // 일반 채움 글자: 어휘 전체의 음절
const pathOf=(g,r0,c0,d,n)=>{const [dr,dc]=DIR[d],out=[];for(let i=0;i<n;i++){const r=r0+dr*i,c=c0+dc*i;if(r<0||c<0||r>=g||c>=g)return null;out.push(r*g+c)}return out};
/* 격자에서 단어가 나오는 모든 자리 (8방향 전부, 같은 칸 묶음은 하나로) */
function occurrences(grid,g,w){const ss=sylOf(w),n=ss.length,seen=new Set(),out=[];
 for(let r=0;r<g;r++)for(let c=0;c<g;c++)for(const d of Object.keys(DIR)){const pth=pathOf(g,r,c,d,n);if(!pth)continue;if(!pth.every((k,i)=>grid[k]===ss[i]))continue;
  const key=pth.slice().sort((a,b)=>a-b).join(',');if(seen.has(key))continue;seen.add(key);out.push({cells:pth,dir:d})}
 return out}
const related=(a,b)=>a.includes(b)||b.includes(a)||a.includes([...b].reverse().join(''))||b.includes([...a].reverse().join(''));
function genWordsearch(cf,r){const P=cf.params,g=P.grid,A=cf.age;
 const cand=shuffle(r,WD.byAge(A).filter(x=>x.len>=P.minLen&&x.len<=P.maxLen));const words=[];
 for(const e of cand){if(words.length>=P.words)break;if(words.some(w=>related(w,e.w)))continue;words.push(e.w)}
 if(words.length<P.words)return null;
 const order=words.slice().sort((a,b)=>sylOf(b).length-sylOf(a).length);const grid=new Array(g*g).fill(null),own=new Array(g*g).fill(0);const place={};let steps=0;
 function fits(w,pth){const ss=sylOf(w);let shared=0;for(let i=0;i<pth.length;i++){const k=pth[i];if(grid[k]==null)continue;if(!P.cross||grid[k]!==ss[i])return false;shared++}return shared<=1}
 function put(i){if(i>=order.length)return true;const w=order[i],n=sylOf(w).length,opts=[];
  for(let rr=0;rr<g;rr++)for(let c=0;c<g;c++)for(const d of P.dirs){const pth=pathOf(g,rr,c,d,n);if(pth)opts.push({pth,d})}
  for(const o of shuffle(r,opts)){if(++steps>WS_TRIES)return false;if(!fits(w,o.pth))continue;const ss=sylOf(w),prev=o.pth.map(k=>grid[k]);
   o.pth.forEach((k,j)=>{grid[k]=ss[j];own[k]++});place[w]={cells:o.pth,dir:o.d};if(put(i+1))return true;
   o.pth.forEach((k,j)=>{own[k]--;grid[k]=prev[j]});delete place[w]}
  return false}
 if(!put(0))return null;
 // 빈칸 채우기: 비슷한 글자(목표 단어의 음절) 비율만큼, 나머지는 일반 글자
 const sim=[...new Set(words.flatMap(sylOf))],filler=[];
 const roll=()=>r()<P.similar?pick(r,sim):pick(r,FILL);
 for(let k=0;k<g*g;k++)if(grid[k]==null){grid[k]=roll();filler.push(k)}
 // 의도하지 않은 목표 단어(뒤집힌 것 포함, 8방향 전부)가 생기면 그 자리의 채움 글자를 다시 뽑는다 (상한 있음)
 const fill=new Set(filler);
 for(let it=0;it<60;it++){let extra=null;for(const w of words){const oc=occurrences(grid,g,w);if(oc.length>1){extra=oc.find(o=>o.cells.join()!==place[w].cells.join()&&o.cells.slice().sort().join()!==place[w].cells.slice().sort().join());if(extra)break}}
  if(!extra)break;const fc=extra.cells.filter(k=>fill.has(k));if(!fc.length)return null;const k=pick(r,fc);grid[k]=it<30?roll():pick(r,FILL)}
 const q={grid:g,cells:grid,dirs:P.dirs,firstHint:!!P.firstHint,words:words.map(w=>({w,len:sylOf(w).length,cells:place[w].cells,dir:place[w].dir})),cross:P.cross};
 if(!wsSound(q))return null;
 return {q,a:words,sig:'ws|'+words.join(',')+'|'+q.words.map(x=>x.cells[0]+x.dir).join(',')}}
/* 문제 건전성: 모든 목표 단어가 허용 방향으로 정확히 한 곳에만 있다 */
function wsSound(q){const g=q.grid;if(q.cells.length!==g*g||q.cells.some(c=>typeof c!=='string'||!WD.isHangul(c)||sylOf(c).length!==1))return false;
 for(const x of q.words){if(!q.dirs.includes(x.dir))return false;const pth=pathOf(g,Math.floor(x.cells[0]/g),x.cells[0]%g,x.dir,x.len);if(!pth||pth.join()!==x.cells.join())return false;
  if(!x.cells.every((k,i)=>q.cells[k]===sylOf(x.w)[i]))return false;if(occurrences(q.cells,g,x.w).length!==1)return false}
 // 교차: 같은 음절일 때만 칸 공유 (등급에서 허용할 때만), 두 단어가 공유하는 칸은 하나 이하
 for(let i=0;i<q.words.length;i++)for(let j=i+1;j<q.words.length;j++){const a=q.words[i],b=q.words[j],sh=a.cells.filter(k=>b.cells.includes(k));
  if(sh.length>1||(sh.length&&!q.cross))return false;if(sh.some(k=>sylOf(a.w)[a.cells.indexOf(k)]!==sylOf(b.w)[b.cells.indexOf(k)]))return false;if(related(a.w,b.w))return false}
 return true}
function validWordsearch(p){const P=p.cfg.params,q=p.q;if(!q||q.grid!==P.grid||q.words.length!==P.words)return false;
 if(!q.words.every(x=>x.len>=P.minLen&&x.len<=P.maxLen&&x.len<=q.grid&&WD.byAge(p.cfg.age).some(e=>e.w===x.w)))return false;return wsSound(q)}
/* 선택한 칸 경로 → 직선·연속인지 */
function wsLine(g,a,b){const r0=Math.floor(a/g),c0=a%g,r1=Math.floor(b/g),c1=b%g,dr=r1-r0,dc=c1-c0;if(dr&&dc&&Math.abs(dr)!==Math.abs(dc))return null;
 const n=Math.max(Math.abs(dr),Math.abs(dc))+1,sr=Math.sign(dr),sc=Math.sign(dc),out=[];for(let i=0;i<n;i++)out.push((r0+sr*i)*g+(c0+sc*i));return out}
/* 판정: 선택 경로(첫 글자 → 마지막 글자, 반대로 끌어도 같은 칸이면 인정)가 목표 단어의 자리와 같으면 그 단어 번호, 아니면 -1 */
function checkWordsearch(p,cells){if(!Array.isArray(cells)||cells.length<2)return -1;const q=p.q,line=wsLine(q.grid,cells[0],cells[cells.length-1]);
 if(!line||line.join()!==cells.join())return -1;const rev=cells.slice().reverse().join();return q.words.findIndex(x=>x.cells.join()===cells.join()||x.cells.join()===rev)}

/* =====================================================================
   13. 다른 그림 찾기 (지시서 7)
   ===================================================================== */
const OD_FEAT={color:['red','blue','green','yellow','purple','orange'],shape:['circle','square','triangle','star','heart','diamond'],size:[0,1,2],
 dir:[0,1,2,3],count:[1,2,3,4],pattern:['plain','stripe','spot'],face:['smile','sad','wow'],deco:['none','crown','bow','star']};
const OD_FN={color:'색깔',shape:'모양',size:'크기',dir:'방향',count:'점 개수',pattern:'무늬',face:'표정',deco:'장식'};
const OD_SIZE=[.62,.8,1];   // 크기 단계 (화면 배율)
const FEATS=Object.keys(OD_FEAT);
// 소재: 동물·과일·몬스터·보석·마법 물약·방패(무기). 표정은 얼굴이 있는 소재(동물·몬스터)에서만
const OD_SUBJ=[{k:'animal',n:'동물',face:true},{k:'fruit',n:'과일',face:false},{k:'monster',n:'몬스터',face:true},{k:'gem',n:'보석',face:false},{k:'potion',n:'마법 물약',face:false},{k:'shield',n:'방패',face:false}];
/* 2026-12-15: 비교 특징·그림 수·문제 수·방해 특징 수(실제로 변화)·복합 규칙 확률·문제별 도전(1/1/1/2) = 프로필 값.
   직사각형 판: 4=2×2 6=3×2 9=3×3 12=4×3 16=4×4 20=5×4 25=5×5. 유형 섞기(시험 초기 제안): 복합 확률 먼저, 나머지 신규 70% · 하위 30% (6세 자체만)
   복합(관계) 규칙: 색+모양, 크기+방향, 무늬+개수, 모양+장식 — 두 무리의 짝을 바꾼 그림 하나 */
const OD_NEW={6:['color','shape'],7:['size'],8:['dir','count'],9:['face','pattern','deco'],10:[]};
const OD_STEP={6:2,7:2,8:1,9:1,10:1};   // 크기 차이 최소 단계 (기존 구현값)
const OD_GRID={4:[2,2],6:[3,2],9:[3,3],12:[4,3],16:[4,4],20:[5,4],25:[5,5]};
const OD_PAIRS=[['color','shape'],['size','dir'],['pattern','count'],['shape','deco']];
const OD_REVEAL_MS=500;   // 정답 공개(확대·반짝임) 뒤 다음 문제까지 (기술 구현값, 입력 잠금. 풀이 시간은 흐른다)
const OD_WRONG_LOCK_MS=350;   // 오답 흔들림 동안 입력 잠금 (두 번 눌림으로 생명 2개가 한꺼번에 줄지 않게)
function oddoneParams(A,T){const x=PROFP('oddone',A,T),g=OD_GRID[x.items],single=x.features.filter(f=>f!=='pair');
 const own=A===10?single.slice():OD_NEW[A].filter(f=>single.includes(f)),low=A===6?[]:single.filter(f=>!own.includes(f));
 return {n:x.items,cols:g[0],rows:g[1],side:g[0],rounds:x.rounds,distract:x.distractors,itemAttempts:x.attemptsPerRound,feats:single,own,low,compoundPct:x.compoundPct/100,compound:x.features.includes('pair'),sizeStep:OD_STEP[A],revealMs:OD_REVEAL_MS,wrongLockMs:OD_WRONG_LOCK_MS}}
/* 다른 그림 후보: 한 가지 특징이나 두 특징의 짝에서 혼자만 다른 그림. 정답 유일성 = 이 후보가 정답 하나뿐 */
function oddCandidates(items){const n=items.length,out=new Set();
 for(const f of FEATS){const c=new Map();items.forEach(it=>c.set(it[f],(c.get(it[f])||0)+1));items.forEach((it,i)=>{if(c.get(it[f])===1&&c.size>1)out.add(i)})}
 for(let a=0;a<FEATS.length;a++)for(let b=a+1;b<FEATS.length;b++){const fa=FEATS[a],fb=FEATS[b],c=new Map(),key=it=>it[fa]+'|'+it[fb];items.forEach(it=>c.set(key(it),(c.get(key(it))||0)+1));
  if(c.size>1)items.forEach((it,i)=>{if(c.get(key(it))===1)out.add(i)})}
 return [...out].sort((x,y)=>x-y)}
// 얼굴이 있는 소재(동물·몬스터)는 얼굴이 잘 보이는 넓은 모양만 (별·세모 제외)
const OD_ROOMY=['circle','square','heart','diamond'];
const space=(f,subj)=>f==='shape'&&subj.face?OD_ROOMY:OD_FEAT[f];
const pickOther=(r,vals,not)=>{const v=vals.filter(x=>!not.includes(x));return v.length?pick(r,v):null};
/* 한 문제 만들기. target: 다른 그림을 가르는 특징, 또는 'pair:가+나' (두 특징의 관계 — 10세 복합 규칙) */
const pairOf=t=>typeof t==='string'&&t.startsWith('pair:')?t.slice(5).split('+'):null;
function odRound(P,r,target,subj){const n=P.n,base={},faceOK=subj.face,pr=pairOf(target);
 FEATS.forEach(f=>base[f]=pick(r,space(f,subj)));if(!faceOK)base.face='smile';
 const sizePair=()=>{const ps=[];OD_FEAT.size.forEach(a=>OD_FEAT.size.forEach(b=>{if(Math.abs(a-b)>=P.sizeStep)ps.push([a,b])}));return pick(r,ps)};
 // 크기가 정답 특징이면 기준 크기와 다른 그림 크기를 먼저 정한다 (6·7세 두 단계 = 0.62 ↔ 1.0, 8세 이상 한 단계 이상)
 let oddSize=null;if(target==='size'){const [a,b]=sizePair();base.size=a;oddSize=b}
 // 방해 특징: 그 나이의 비교 특징 안에서, 정해진 수만큼 정확히 (정답 특징·관계 특징 제외, 얼굴 없는 소재는 표정 제외)
 const avail=P.feats.filter(f=>f!==target&&!(pr&&pr.includes(f))&&(f!=='face'||faceOK));if(avail.length<P.distract)return null;
 const dists=shuffle(r,avail).slice(0,P.distract);
 const vals={};dists.forEach(f=>{const all=shuffle(r,space(f,subj));vals[f]=all.slice(0,Math.min(all.length,int(r,2,3)))});
 // 관계 규칙: 두 무리 A(가1·나1)·B(가2·나2), 다른 그림 = (가1·나2)
 const pv=pr?pr.map(f=>f==='size'?sizePair():shuffle(r,space(f,subj)).slice(0,2)):null;
 const normals=n-1,G=pr?2:1,gs=Array.from({length:G},(_,g)=>Math.floor(normals/G)+(g<normals%G?1:0));
 // 방해 특징 값 묶음: 무리마다 같은 묶음을 두 그림 이상이 쓰게 (어느 특징·짝에서도 혼자 다른 그림이 생기지 않게)
 const nTup=dists.length?Math.max(1,Math.min(Math.floor(Math.min(...gs)/2),int(r,2,4))):1;
 const tuples=Array.from({length:nTup},()=>{const t={};dists.forEach(f=>t[f]=pick(r,vals[f]));return t});
 const items=[];
 gs.forEach((sz,g)=>{const ids=Array.from({length:sz},(_,j)=>Math.min(Math.floor(j/2),nTup-1)%nTup);
  shuffle(r,ids).forEach(ti=>{const it=Object.assign({},base,tuples[ti]);if(pv){it[pr[0]]=pv[0][g];it[pr[1]]=pv[1][g]}items.push(it)})});
 const odd=Object.assign({},base,tuples[int(r,0,nTup-1)]);
 if(pv){odd[pr[0]]=pv[0][0];odd[pr[1]]=pv[1][1]}
 else if(target==='size')odd.size=oddSize;
 else{const v=pickOther(r,space(target,subj),[base[target]]);if(v==null)return null;odd[target]=v}
 const all=shuffle(r,items),at=int(r,0,n-1);all.splice(at,0,odd);
 return {subj:subj.k,target,dists,items:all,odd:at}}
/* 문제 유형 고르기: 복합 확률 먼저(그림 9개 이상), 나머지는 신규 70% · 하위 30% */
function odTarget(P,r){if(P.compound&&P.n>=9&&P.compoundPct>0&&r()<P.compoundPct){const pr=pick(r,OD_PAIRS);return 'pair:'+pr.join('+')}
 if(!P.low.length||!P.own.length)return pick(r,P.own.length?P.own:P.low);return r()<0.7?pick(r,P.own):pick(r,P.low)}
function genOddone(cf,r){const P=cf.params;const subjs=shuffle(r,OD_SUBJ);const rounds=[];
 for(let k=0;k<P.rounds;k++){let ok=null;
  for(let t=0;t<30&&!ok;t++){const target=odTarget(P,r);
   let subj=subjs[(k+t)%subjs.length];if(target==='face'&&!subj.face)subj=pick(r,OD_SUBJ.filter(s=>s.face));
   const rd=odRound(P,r,target,subj);if(rd&&odSound(rd,P))ok=rd}
  if(!ok)return null;rounds.push(ok)}
 return {q:{side:P.cols,cols:P.cols,rows:P.rows,n:P.n,rounds},a:rounds.map(x=>x.odd),sig:'od|'+rounds.map(x=>x.subj+':'+x.target+':'+x.odd).join(',')}}
/* 한 문제 건전성: 그림 수, 정답 하나 (모든 단일·두 특징 짝 후보 = 정답뿐), 정답 특징이 실제로 다름, 방해 특징이 정해진 수만큼 실제로 섞임, 얼굴 없는 소재에 표정 없음.
   관계 규칙은 정답이 어느 한 특징만으로는 혼자 다르지 않아야 한다 (두 특성 관계를 실제로 요구) */
function odSound(rd,P){const it=rd.items;if(it.length!==P.n||rd.odd<0||rd.odd>=P.n)return false;
 const cand=oddCandidates(it);if(cand.length!==1||cand[0]!==rd.odd)return false;const o=it[rd.odd],rest=it.filter((_,i)=>i!==rd.odd);const pr=pairOf(rd.target);
 if(pr){if(rest.some(x=>x[pr[0]]===o[pr[0]]&&x[pr[1]]===o[pr[1]]))return false;if(FEATS.some(f=>rest.every(x=>x[f]!==o[f])))return false}
 else{if(!rest.every(x=>x[rd.target]===rest[0][rd.target])||o[rd.target]===rest[0][rd.target])return false;
  if(rd.target==='size'&&Math.abs(o.size-rest[0].size)<P.sizeStep)return false}
 if(rd.dists.length!==P.distract||rd.dists.some(f=>new Set(it.map(x=>x[f])).size<2))return false;
 const subj=OD_SUBJ.find(s=>s.k===rd.subj);if(!subj)return false;if(!subj.face&&it.some(x=>x.face!=='smile'))return false;if(subj.face&&it.some(x=>!OD_ROOMY.includes(x.shape)))return false;
 // 바뀌지 않는 특징은 모두 같다
 const vary=new Set([...(pr||[rd.target]),...rd.dists]);
 return FEATS.every(f=>vary.has(f)||it.every(x=>x[f]===it[0][f]))}
function validOddone(p){const P=p.cfg.params,q=p.q;if(!q||q.rounds.length!==P.rounds||q.n!==P.n||q.cols*q.rows!==P.n||q.cols!==P.cols)return false;
 return q.rounds.every(rd=>{const pr=pairOf(rd.target);if(pr?!(P.compound&&OD_PAIRS.some(x=>x.join('+')===pr.join('+'))):!P.feats.includes(rd.target))return false;return odSound(rd,P)})}
const checkOddone=(p,k,i)=>!!p.q.rounds[k]&&p.q.rounds[k].odd===i;
const josaWa=w=>{const c=w.charCodeAt(w.length-1)-0xAC00;return c>=0&&c<11172&&c%28?'과':'와'};
const odExplain=rd=>{const pr=pairOf(rd.target);return pr?OD_FN[pr[0]]+josaWa(OD_FN[pr[0]])+' '+OD_FN[pr[1]]+'의 짝':OD_FN[rd.target]};

/* ---------- 등록 ---------- */
const MODS={
 'mg2:stroop':{params:stroopParams,gen:genStroop,valid:validStroop,check:checkStroop,
  rules:cf=>({submit:'auto',goal:cf.params.goal,scoreLabel:'점수'}),
  how:'글자의 뜻이 아니라 글자의 색깔을 골라요.',help:'가운데 글자가 무슨 색으로 쓰여 있는지 골라요. 글자가 "빨강"이어도 파란색으로 쓰여 있으면 "파랑"이 정답이에요. 맞히면 +10점, 틀리면 -5점. 목표 점수에 닿으면 바로 성공!'},
 'mg2:anagram':{params:anagramParams,gen:genAnagram,valid:validAnagram,check:checkAnagram,
  rules:cf=>({submit:'button',itemAttempts:cf.params.itemAttempts,goal:cf.params.words,scoreLabel:'단어'}),
  how:'섞인 글자를 순서대로 골라 낱말을 만들고 제출해요.',help:'힌트를 보고 섞인 글자를 낱말 순서대로 골라요. 고른 글자를 누르면 빠지고, ↺ 로 모두 비울 수 있어요. 다 고르면 "제출"을 눌러요. 쓰지 않는 글자가 섞여 있을 수도 있어요. 보조·주·강화는 한 번 틀리면 실패, 필살기는 낱말마다 한 번 더 할 수 있어요.'},
 'mg2:wordsearch':{params:wordsearchParams,gen:genWordsearch,valid:validWordsearch,check:checkWordsearch,
  rules:cf=>({submit:'auto',goal:cf.params.words,scoreLabel:'찾은 단어'}),
  how:'글자판에 숨은 낱말을 첫 글자부터 끝 글자까지 그어요.',help:'아래 목록의 낱말이 글자판에 숨어 있어요. 첫 글자에서 마지막 글자까지 손가락이나 마우스로 쭉 그어요. 방향키로 움직이고 Enter로 시작과 끝을 골라도 돼요. 틀려도 괜찮아요. 모두 찾으면 성공!'},
 'mg2:oddone':{params:oddoneParams,gen:genOddone,valid:validOddone,check:checkOddone,
  rules:cf=>({submit:'auto',itemAttempts:cf.params.itemAttempts,goal:cf.params.rounds,scoreLabel:'문제'}),
  how:'여러 그림 중에서 하나만 다른 그림을 찾아요.',help:'그림들은 모두 같은 규칙을 지키고 있어요. 규칙에서 벗어난 그림 하나를 눌러요. 색이나 모양이 서로 달라도 속지 마세요! 보조·주·강화는 한 번 틀리면 실패, 필살기는 문제마다 한 번 더 고를 수 있어요.'}};
Object.entries(MODS).forEach(([id,m])=>{if(!M.isImplemented(id))M.register(id,m)});

const API={MODS,SP_COLORS,SP_LOCK_MS,stroopTrialAt,stroopScore,AG_AGE,AG_HINTS,hintOk,AG_REVEAL_MS,altWords,decoyPool,canForm,
 DIR,occurrences,wsLine,wsSound,pathOf,related,OD_FEAT,OD_FN,OD_SIZE,OD_SUBJ,OD_NEW,OD_GRID,OD_PAIRS,pairOf,odTarget,OD_REVEAL_MS,OD_WRONG_LOCK_MS,OD_ROOMY,oddCandidates,odSound,odExplain,FEATS};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MG2L=API;
})(typeof window!=='undefined'?window:globalThis);
