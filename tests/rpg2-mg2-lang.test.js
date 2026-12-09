// Phase 27.5-5 언어·인지·관찰 4종 (스트룹·애너그램·단어찾기·다른 그림 찾기) — 설정·어휘·생성기·판정·규칙 검사 (Node, 화면 없음)
// 구분: [설정] 80조합(+기존 220 = 300) / [어휘] 데이터 품질 / [생성기] 조합마다 SEEDS(기본 30)개 씨앗 / [경계] 비정상 난수·작은 후보 집합 / [규칙] 세션 (시계 주입) / [엔진] 15종 출제
const path=require('path');
const {check,done}=require('./_util');
const M=require(path.join(__dirname,'../rpg2/mg2-core.js'));
require(path.join(__dirname,'../rpg2/mg2-puzzles.js'));require(path.join(__dirname,'../rpg2/mg2-memory.js'));require(path.join(__dirname,'../rpg2/mg2-physics.js'));
const WD=require(path.join(__dirname,'../rpg2/mg2-words.js'));
const L=require(path.join(__dirname,'../rpg2/mg2-lang.js'));
const RNG=require(path.join(__dirname,'../rpg2/rng.js'));
const T=['sub','main','power','ult'],A=[6,7,8,9,10],ti=t=>T.indexOf(t);
const NEW=['mg2:stroop','mg2:anagram','mg2:wordsearch','mg2:oddone'];
const SEEDS=+process.env.P27_SEEDS||30,VSEED=+process.env.VSEED||0;const J=x=>JSON.stringify(x);
const sylOf=w=>Array.from(w);

/* ---------- [설정] ---------- */
{const rd=M.readiness({ignoreView:true});check(rd.implemented===15&&!rd.missing.length&&rd.ready&&!rd.invalid.length,`15/15 구현 (로직 기준 준비 완료) ${rd.implemented}`);
 const rv=M.readiness();check(!rv.ready&&rv.invalid.length===15&&rv.invalid.every(x=>J(x.why)===J(['view'])),'Node 에는 화면이 없어서 readiness() 는 view 만 빠짐 (브라우저 검사에서 ready=true 확인)');
 check(M.LIVE.enabled===false&&M.liveEnabled()===false,'LIVE.enabled=false·liveEnabled()=false (15종이 다 구현돼도 운영 출제 꺼짐)');
 const all=M.allConfigs(),real=all.filter(c=>c.params),none=all.filter(c=>!c.params);
 check(all.length===300&&real.length===300&&none.length===0,`실제 설정 300/300, params:null 0개 (${real.length}/${none.length})`);
 check(NEW.every(id=>A.every(a=>T.every(t=>M.config(id,a,t).params))),'신규 4종 80조합 모두 실제 설정');
 for(const id of M.ids()){const m=M.implOf(id);check(['gen','valid','check','params'].every(f=>typeof m[f]==='function')&&m.rules,`${id} 필수 함수`)}
 const bad=[];
 for(const a of A)for(const t of T){const i=ti(t);
  const sp=M.config('mg2:stroop',a,t),P=sp.params,base={6:[3,.5],7:[3,.65],8:[4,.8],9:[5,.85],10:[6,.9]}[a];
  if(sp.timeSec!==[10,20,30,45][i]||P.goal!==[20,50,80,120][i]||P.colors!==Math.max(3,Math.min(6,base[0]+[-1,0,1,2][i]))||P.mismatch!==base[1]||P.right!==10||P.wrong!==-5||sp.bonusSec!==0)bad.push('sp'+a+t);
  const ag=M.config('mg2:anagram',a,t),Q=ag.params,rg={6:[2,2],7:[2,3],8:[3,4],9:[3,5],10:[4,6]}[a];
  const len=[[rg[0],rg[0]],rg,rg,[rg[1],rg[1]]][i];
  if(ag.timeSec!==[10,25,null,null][i]||ag.bonusSec!==(i<2?3:0)||Q.words!==[1,2,3,4][i]||Q.decoys!==[0,0,1,2][i]||Q.lives!==2||Q.minLen!==len[0]||Q.maxLen!==len[1]||Q.hint!==(a<=7?'picture':a<=9?'meaning':'topic'))bad.push('ag'+a+t);
  const ws=M.config('mg2:wordsearch',a,t),W=ws.params,wr={6:[2,2],7:[2,3],8:[2,4],9:[3,5],10:[3,6]}[a],g=[3,5,7,9][i];
  if(ws.timeSec!==[10,30,null,null][i]||W.grid!==g||W.words!==[1,3,4,6][i]||W.cross!==(i>0)||W.minLen!==Math.min(wr[0],g)||W.maxLen!==Math.min(wr[1],g)||ws.bonusSec!==0)bad.push('ws'+a+t);
  if(J(W.dirs)!==J({6:['E'],7:['E','S'],8:['E','S','SE'],9:['E','S','SE','NE','W','N','NW','SW'],10:['E','S','SE','NE','W','N','NW','SW']}[a]))bad.push('wsdir'+a);
  const od=M.config('mg2:oddone',a,t),O=od.params;
  if(od.timeSec!==[5,15,null,null][i]||O.n!==[4,9,16,25][i]||O.side*O.side!==O.n||O.rounds!==[1,2,3,4][i]||O.distract!==[0,0,1,2][i]||O.lives!==2)bad.push('od'+a+t)}
 check(!bad.length,'스트룹·애너그램·단어찾기·다른 그림 표 = 지시서 '+bad.slice(0,6).join(' '));
 check(J(L.OD_AGE[6].feats)===J(['color','shape'])&&J(L.OD_AGE[7].feats)===J(['color','shape','size'])&&J(L.OD_AGE[8].feats)===J(['dir','count','size'])&&J(L.OD_AGE[9].feats)===J(['face','pattern','deco'])&&L.OD_AGE[10].compound,'다른 그림 나이별 비교 특징 (6 색·모양 / 7 +크기 / 8 방향·개수·크기 / 9 표정·무늬·장식 / 10 복합)');
 check(M.config('mg2:stroop',6,'sub').params.colors===3&&M.config('mg2:stroop',10,'ult').params.colors===6&&M.config('mg2:stroop',9,'ult').params.colors===6&&M.config('mg2:stroop',7,'sub').params.colors===3,'스트룹 색 수 하한 3·상한 6');
 check(M.config('mg2:wordsearch',10,'sub').params.maxLen===3&&M.config('mg2:wordsearch',9,'sub').params.maxLen===3,'단어찾기 단어 길이 ≤ 격자 (3×3 → 3음절까지)')}

/* ---------- [어휘] ---------- */
{const lex=WD.LEX;check(lex.length>=140&&WD.EXTRA.length>=200,`출제 어휘 ${lex.length}개·보조 낱말 ${WD.EXTRA.length}개`);
 check(lex.every(x=>WD.isHangul(x.w)&&!/\s/.test(x.w)),'모든 단어가 완성형 한글 음절만 (공백·자모·기호 없음)');
 check(new Set(lex.map(x=>x.w)).size===lex.length&&!lex.some(x=>WD.EXTRA.includes(x.w)),'출제 단어 중복 없음 (보조 목록과도 겹치지 않음)');
 check(WD.EXTRA.every(w=>WD.isHangul(w)),'보조 낱말도 한글 음절만');
 check(lex.every(x=>x.hint&&!x.hint.includes(x.w)),'힌트에 정답 단어가 그대로 들어 있지 않음');
 check(lex.filter(x=>x.age<=7).every(x=>x.emoji)&&lex.filter(x=>x.age>=8).every(x=>!x.emoji),'6~7세 그림 있음, 8세 이상 그림 없음');
 check(lex.filter(x=>x.age===10).every(x=>x.hint.length<=12),'10세 이상 힌트 = 주제·분야 (짧은 분류어)');
 // 나이별 음절 수: 애너그램·단어찾기 허용 범위 안
 check(lex.every(x=>{const ag=L.AG_AGE[x.age],ws=L.WS_AGE[x.age];return (x.len>=ag[0]&&x.len<=ag[1])||(x.len>=ws.min&&x.len<=ws.max)}),'모든 단어가 자기 나이의 애너그램·단어찾기 음절 범위 안');
 // 등급별 필요한 개수 이상 (애너그램 필살기 4개·단어찾기 필살기 6개)
 const need=[];for(const a of A)for(const t of T){const P=M.config('mg2:anagram',a,t).params,n=WD.byAge(a).filter(x=>x.len>=P.minLen&&x.len<=P.maxLen).length;if(n<P.words+2)need.push('ag'+a+t+':'+n);
  const W=M.config('mg2:wordsearch',a,t).params,m=WD.byAge(a).filter(x=>x.len>=W.minLen&&x.len<=W.maxLen).length;if(m<W.words+2)need.push('ws'+a+t+':'+m)}
 check(!need.length,'나이·등급마다 후보 단어가 목표 수보다 넉넉함 '+need.join(' '));
 // 같은 음절을 가진 단어 (중복 음절 구분용)
 check(lex.some(x=>new Set(sylOf(x.w)).size<x.len),'같은 음절이 두 번 들어간 단어 있음 (기러기·수수께끼·민주주의)');
 // 어휘 목록 안의 유일성: 정답의 음절을 섞어 다른 낱말(출제·보조 목록)이 되지 않음
 const perms=a=>a.length<=1?[a]:a.flatMap((x,i)=>perms([...a.slice(0,i),...a.slice(i+1)]).map(p=>[x,...p]));
 const col=[];lex.forEach(x=>{const s=new Set(perms(sylOf(x.w)).map(p=>p.join('')));s.delete(x.w);[...s].forEach(w=>{if(WD.ALL.has(w))col.push(x.w+'→'+w)})});
 check(!col.length,'정답 음절을 섞어 만든 다른 낱말이 목록 안에 없음 (예: 수박↔박수 같은 단어는 출제 목록에서 뺌) '+col.join(' '));
 check(lex.every(x=>sylOf(x.w).length===x.len&&new Set(sylOf(x.w)).size>=2),'음절 분리 = 글자 수, 모든 단어가 서로 다른 음절 2개 이상 (섞으면 순서가 바뀜)')}

/* ---------- [생성기] 80조합 × SEEDS ---------- */
const probs={};let gen=0,genFail=0;const seedOf=(s,a,t,id)=>(VSEED?VSEED*7919:0)+s*104729+a*131+ti(t)*17+NEW.indexOf(id)*3;
for(const id of NEW)for(const a of A)for(const t of T){const cf=M.config(id,a,t),l=probs[id+'|'+a+'|'+t]=[];
 for(let s=1;s<=SEEDS;s++){try{l.push(M.makeProblem(id,cf,{rng:RNG.seeded(seedOf(s,a,t,id)),hist:{}}));gen++}catch(e){genFail++}}}
check(!genFail&&Object.values(probs).every(l=>l.length===SEEDS),`[생성기] 80조합 × ${SEEDS}씨앗 모두 생성 (${gen}개, 실패 ${genFail})`);
check(Object.values(probs).every(l=>l.every(p=>M.implOf(p.game).valid(p))),'[생성기] 모두 검증 통과');
const each=(id,f)=>{for(const a of A)for(const t of T)for(const p of probs[id+'|'+a+'|'+t])f(p,a,t)};
/* 스트룹 */
{let range=true,neutral=true,rep=0,ok=true;const mis={};
 each('mg2:stroop',(p,a,t)=>{const q=p.q;q.trials.forEach((x,i)=>{range=range&&x.word<q.colors&&x.ink<q.colors;if(i&&x.word===q.trials[i-1].word&&x.ink===q.trials[i-1].ink)rep++;const k=a;mis[k]=mis[k]||[0,0];mis[k][0]+=x.mis?1:0;mis[k][1]++});
  ok=ok&&L.MODS['mg2:stroop'].check(p,0,q.trials[0].ink)&&(q.trials[0].mis?!L.MODS['mg2:stroop'].check(p,0,q.trials[0].word):true)});
 check(range,'[스트룹] 뜻·색 모두 실제 색 수 안');check(!rep,'[스트룹] 바로 앞 문제와 똑같은 (뜻, 색) 없음');check(ok,'[스트룹] 판정 = 글자 색 (뜻을 고르면 오답)');
 const dist=A.map(a=>[a,(mis[a][0]/mis[a][1])]);const want={6:.5,7:.65,8:.8,9:.85,10:.9};
 check(dist.every(([a,v])=>Math.abs(v-want[a])<.02),'[스트룹] 나이별 불일치 비율 '+dist.map(([a,v])=>a+'세 '+(v*100).toFixed(1)+'%').join(' · '));
 const sp=probs['mg2:stroop|8|main'][0];const t0=sp.q.trials.find(x=>!x.mis);check(!!t0&&t0.word===t0.ink,'[스트룹] 뜻과 색이 같은 문제도 나옴');
 check(L.stroopScore(0,true)===10&&L.stroopScore(0,false)===-5&&L.stroopScore(20,false)===15,'[스트룹] 점수 +10 / -5 (최소 0점 제한 없음: 0점에서 틀리면 -5)')}
/* 애너그램 */
{let lens=true,decoy=true,alt=true,scr=true,dupOK=0;const lenSeen={};
 each('mg2:anagram',(p,a,t)=>{const P=p.cfg.params;p.q.words.forEach(x=>{const k=a+t;(lenSeen[k]=lenSeen[k]||new Set()).add(x.len);lens=lens&&x.len>=P.minLen&&x.len<=P.maxLen;
  const real=x.tiles.filter(y=>!y.decoy).map(y=>y.s),dec=x.tiles.filter(y=>y.decoy);decoy=decoy&&dec.length===P.decoys&&dec.every(y=>!sylOf(x.w).includes(y.s));
  alt=alt&&!L.altWords(x.w,x.tiles.map(y=>y.s)).length;scr=scr&&real.join('')!==x.w;if(new Set(sylOf(x.w)).size<x.len)dupOK++})});
 check(lens,'[애너그램] 단어 길이 = 등급 범위 (보조 짧은 단어·필살기 긴 단어, 나이 범위 안)');
 check(J([...lenSeen['8main']].sort())===J([3,4])&&J([...lenSeen['10main']].sort())===J([4,5,6])&&J([...lenSeen['10ult']])===J([6])&&J([...lenSeen['9sub']])===J([3]),'[애너그램] 기본 등급은 나이 범위 전체에서 출제');
 check(decoy,'[애너그램] 방해 글자 수 = 표 (강화 1·필살기 2), 정답에 없는 음절');check(alt,'[애너그램] 방해 글자를 섞어도 목록 안의 다른 낱말이 만들어지지 않음');check(scr,'[애너그램] 섞은 순서가 정답 순서와 다름');
 check(dupOK>0,`[애너그램] 같은 음절이 두 번 있는 단어 출제 (${dupOK}번)`);
 // 판정: 같은 음절 타일은 어느 쪽이어도 정답, 같은 타일 두 번·방해 글자·순서 틀림은 오답
 const P=M.config('mg2:anagram',8,'ult');let pp=null;for(let s=1;s<400&&!pp;s++){const x=M.makeProblem('mg2:anagram',P,{rng:RNG.seeded(s)});if(x.q.words.some(w=>w.w==='수수께끼'))pp=x}
 if(pp){const k=pp.q.words.findIndex(w=>w.w==='수수께끼'),w=pp.q.words[k],su=w.tiles.filter(y=>y.s==='수').map(y=>y.id),kk=w.tiles.find(y=>y.s==='께').id,ki=w.tiles.find(y=>y.s==='끼').id,dc=w.tiles.find(y=>y.decoy).id;const ck=L.MODS['mg2:anagram'].check;
  check(ck(pp,k,[su[0],su[1],kk,ki])&&ck(pp,k,[su[1],su[0],kk,ki]),'[애너그램] 같은 음절(수·수)은 어느 타일이어도 정답 (타일 고유 ID)');
  check(!ck(pp,k,[su[0],su[0],kk,ki])&&!ck(pp,k,[su[0],dc,kk,ki])&&!ck(pp,k,[kk,su[0],su[1],ki]),'[애너그램] 같은 타일 두 번·방해 글자·순서 틀림은 오답')}else check(false,'[애너그램] 수수께끼 문제를 찾지 못함')}
/* 단어찾기 */
{let all=true,dirs=true,uniq=true,nocross=true,cross=0,ck=true;const dirSeen={};
 each('mg2:wordsearch',(p,a,t)=>{const q=p.q,P=p.cfg.params;
  all=all&&q.words.length===P.words&&q.words.every(x=>x.cells.length===x.len&&x.cells.every((k,i)=>q.cells[k]===sylOf(x.w)[i]));
  q.words.forEach(x=>{dirs=dirs&&P.dirs.includes(x.dir);(dirSeen[a]=dirSeen[a]||new Set()).add(x.dir);uniq=uniq&&L.occurrences(q.cells,q.grid,x.w).length===1});
  let sh=0;for(let i=0;i<q.words.length;i++)for(let j=i+1;j<q.words.length;j++)sh+=q.words[i].cells.filter(k=>q.words[j].cells.includes(k)).length;if(t==='sub')nocross=nocross&&!sh;else cross+=sh?1:0;
  const C=L.MODS['mg2:wordsearch'].check;q.words.forEach((x,i)=>{ck=ck&&C(p,x.cells)===i&&C(p,x.cells.slice().reverse())===i&&C(p,x.cells.slice(0,-1))===-1})});
 check(all,'[단어찾기] 모든 목표 단어가 격자에 실제로 배치 (경로 길이 = 단어 길이)');check(dirs,'[단어찾기] 허용 방향 밖 배치 없음');
 check(J([...dirSeen[6]])===J(['E'])&&J([...dirSeen[7]].sort())===J(['E','S'])&&J([...dirSeen[8]].sort())===J(['E','S','SE'])&&dirSeen[9].size===8&&dirSeen[10].size===8,'[단어찾기] 실제 배치 방향: 6 → / 7 →↓ / 8 →↓↘ / 9·10 8방향');
 check(uniq,'[단어찾기] 목표 단어마다 격자 전체(8방향·뒤집기 포함)에 정확히 한 번 (의도하지 않은 중복 없음)');
 check(nocross,'[단어찾기] 보조: 교차 없음');check(cross>0,`[단어찾기] 주·강화·필살기에서 교차 배치도 나옴 (${cross}판, 강제 아님)`);
 check(ck,'[단어찾기] 판정: 첫 글자→끝 글자, 반대로 끌어도 같은 칸이면 인정, 일부만 고르면 무효');
 const p=probs['mg2:wordsearch|9|ult'][0],C=L.MODS['mg2:wordsearch'].check;check(C(p,[0,1,11])===-1&&C(p,[0])===-1&&L.wsLine(9,0,11)===null&&J(L.wsLine(9,0,20))===J([0,10,20]),'[단어찾기] 직선·연속 경로만 인정 (꺾인 경로·한 칸 무효)');
 // 유사 방해 글자 비율: 빈칸 중 목표 단어 음절의 비율이 등급 순으로 늘어남
 const simRate=t=>{let s=0,n=0;for(const a of A)for(const p of probs['mg2:wordsearch|'+a+'|'+t]){const used=new Set(p.q.words.flatMap(x=>x.cells)),syl=new Set(p.q.words.flatMap(x=>sylOf(x.w)));p.q.cells.forEach((c,k)=>{if(!used.has(k)){n++;if(syl.has(c))s++}})}return s/n};
 const sr=T.map(simRate);check(sr[0]<sr[1]&&sr[1]<sr[2]&&sr[2]<sr[3],'[단어찾기] 유사 방해 글자 비율 적음<보통<많음<매우 많음 ('+sr.map(x=>(x*100).toFixed(0)+'%').join(' / ')+')')}
/* 다른 그림 찾기 */
{let one=true,diff=true,dis=true,face=true;const pos={},tg={},subj={};
 each('mg2:oddone',(p,a,t)=>{const P=p.cfg.params;p.q.rounds.forEach(rd=>{const c=L.oddCandidates(rd.items);one=one&&c.length===1&&c[0]===rd.odd;
  const o=rd.items[rd.odd],rest=rd.items.filter((_,i)=>i!==rd.odd);diff=diff&&(rd.target==='pair'?!rest.some(x=>x.color===o.color&&x.shape===o.shape):rest.every(x=>x[rd.target]!==o[rd.target]));
  dis=dis&&rd.dists.length<=P.distract&&(P.distract===0?!rd.dists.length:rd.dists.length>=1);
  face=face&&(L.OD_SUBJ.find(s=>s.k===rd.subj).face||rd.target!=='face');
  (pos[P.n]=pos[P.n]||new Set()).add(rd.odd);(tg[a]=tg[a]||new Set()).add(rd.target);(subj[a]=subj[a]||new Set()).add(rd.subj)})});
 check(one,'[다른 그림] 모든 문제의 정답 후보(한 특징·두 특징 짝에서 혼자 다른 그림) = 정답 하나');check(diff,'[다른 그림] 정답 그림만 규칙 특징이 다름');
 check(dis,'[다른 그림] 방해 특징 수: 보조·주 0, 강화 1, 필살기 1~2');check(face,'[다른 그림] 표정 문제는 얼굴 있는 소재(동물·몬스터)만');
 check([4,9,16,25].every(n=>pos[n].size>=Math.min(n,12)),'[다른 그림] 정답 위치 무작위 ('+[4,9,16,25].map(n=>n+'칸 '+pos[n].size+'곳').join(' · ')+')');
 check(A.every(a=>[...tg[a]].every(f=>L.OD_AGE[a].feats.includes(f))&&tg[a].size===L.OD_AGE[a].feats.length),'[다른 그림] 나이별 비교 특징만, 모두 출제 ('+A.map(a=>a+':'+[...tg[a]].join('/')).join(' ')+')');
 check(A.every(a=>subj[a].size===6),'[다른 그림] 소재 6종 (동물·과일·몬스터·보석·마법 물약·방패) 모두 출제');
 // 필살기·강화: 일부 특징이 서로 달라도 (방해 특징) 정답은 하나
 const p=probs['mg2:oddone|9|ult'].flatMap(x=>x.q.rounds).find(rd=>rd.dists.length===2);check(!!p&&p.dists.every(f=>new Set(p.items.map(x=>x[f])).size>=2),'[다른 그림] 9세 필살기: 방해 특징 2종이 실제로 섞임');
 const pr=probs['mg2:oddone|10|ult'].flatMap(x=>x.q.rounds).find(rd=>rd.target==='pair');check(!!pr&&new Set(pr.items.map(x=>x.color)).size===2&&new Set(pr.items.map(x=>x.shape)).size===2,'[다른 그림] 10세 복합 특징 (색·모양 짝): 색·모양은 각각 여러 그림이 공유, 짝만 혼자 다름');
 // 문제마다 소재가 달라 같은 그림 반복 최소화
 let same=0,tot=0;each('mg2:oddone',p=>{for(let k=1;k<p.q.rounds.length;k++){tot++;if(p.q.rounds[k].subj===p.q.rounds[k-1].subj)same++}});check(same/tot<.2,`[다른 그림] 연속 문제 같은 소재 ${same}/${tot}`);
 // 정답 판정
 const q=probs['mg2:oddone|7|main'][0];check(L.MODS['mg2:oddone'].check(q,0,q.q.rounds[0].odd)&&!L.MODS['mg2:oddone'].check(q,0,(q.q.rounds[0].odd+1)%9),'[다른 그림] 판정: 정답 그림만')}

/* ---------- [경계] 비정상 난수·생성 실패 복구·직전 문제 반복 방지 ---------- */
{const mk={zero:()=>()=>0,max:()=>()=>0.9999999999,half:()=>()=>0.5,rep2:()=>{let i=0;return ()=>[0.1,0.7][i++%2]},rep3:()=>{let i=0;return ()=>[0.2,0.5,0.8][i++%3]}};
 for(const id of NEW){const bad=[];let slow=0,nul=0,okN=0;
  for(const [nm,f] of Object.entries(mk))for(const a of A)for(const t of T){const cf=M.config(id,a,t),t0=Date.now();let p=null;try{p=L.MODS[id].gen(cf,f())}catch(e){bad.push(nm+a+t+':throw '+e.message)}
   if(Date.now()-t0>1500)slow++;if(!p){nul++;continue}p.cfg=cf;p.game=id;if(!L.MODS[id].valid(p))bad.push(`${nm}/${a}/${t}:invalid`);else okN++}
  check(!bad.length&&!slow,`[경계] ${id} 고정·반복 난수 5종 × 20조합: 멈춤 없음·잘못된 문제 없음 (유효 ${okN}, 생성 포기 null ${nul}) ${bad.slice(0,3).join(' ')}`)}
 // 생성 포기 → 공통 엔진: 시도 상한 뒤 오류 (무한 반복 없음), 이력 그대로
 for(const id of NEW){const h={};let e1=null;const t0=Date.now();try{M.prepare(id,8,'ult',{rng:()=>0,hist:h,tries:30})}catch(e){e1=e}
  check(Date.now()-t0<5000&&(e1?e1.stage==='problem'&&!Object.keys(h).length:!!h[id]),`[경계] ${id} 고정 난수 0 으로 준비: ${e1?'시도 상한 뒤 오류(이력 그대로)':'유효한 문제 생성'} (${Date.now()-t0}ms)`)}
 // 직전 문제 반복 방지 + 작은 후보 집합: 같은 이력으로 40번 연속 출제해도 멈추지 않고 직전 문제와 다름
 for(const [id,a,t] of [['mg2:anagram',6,'sub'],['mg2:wordsearch',6,'sub'],['mg2:anagram',10,'ult'],['mg2:oddone',6,'sub'],['mg2:stroop',6,'sub']]){const h={},r=RNG.seeded(77);let last=null,rep=0,err=0;
  for(let i=0;i<40;i++){try{const p=M.makeProblem(id,M.config(id,a,t),{rng:r,hist:h});if(p.sig===last)rep++;last=p.sig}catch(e){err++}}
  check(!rep&&!err&&h[id].length===30,`[경계] ${id} ${a}세 ${t} 40번 연속: 직전 문제 반복 0·오류 0·최근 기록 30개 유지`)}}

/* ---------- [규칙] 세션 (시계 주입) ---------- */
let NOW=0;const now=()=>NOW;
function sess(id,a,t,seed){const o=M.prepare(id,a,t,{rng:RNG.seeded(seed||1),hist:{}});NOW=0;const res=[];const S=M.createSession(id,o.cfg,{now,rules:o.rules,onResult:x=>res.push(x)});S.start();return {S,p:o.problem,R:o.rules,res,cf:o.cfg}}
{// 스트룹: 목표 점수 즉시 성공, 시간 경계, 시간 초과 뒤 입력 무효
 const {S,res}=sess('mg2:stroop',7,'sub');check(S.phase==='play'&&S.left()===10000&&S.goal===20&&S.lives===null,'[스트룹] 7세 보조: 10초·목표 20·생명 없음');
 S.answerCorrect(10);check(S.score===10&&S.phase==='play','[스트룹] 정답 +10');S.answerWrong();S.score=L.stroopScore(10,false);check(S.score===5&&S.phase==='play','[스트룹] 오답 -5 (오답 횟수 제한 없음)');
 S.answerCorrect(10);check(S.phase==='play','');NOW=9999;check(S.answerCorrect(10)==='success'&&res.join()==='success','[스트룹] 9.999초에 목표 20 도달 → 즉시 성공 (시간 끝까지 기다리지 않음)');
 const b=sess('mg2:stroop',10,'sub',2);b.S.answerCorrect(10);NOW=10000;check(b.S.answerCorrect(10)===null&&b.res.join()==='timeout'&&b.S.score===10,'[스트룹] 10초 경계: 시간 초과 뒤 입력 무효·목표 미달 → 시간 초과 실패');
 const c=sess('mg2:stroop',8,'ult',3);check(c.S.left()===45000&&c.S.goal===120,'[스트룹] 필살기 45초·목표 120');for(let i=0;i<20;i++){c.S.answerWrong();c.S.score=L.stroopScore(c.S.score,false)}check(c.S.phase==='play'&&c.S.score===-100,'[스트룹] 오답 20번에도 실패 아님 (생명 없음), 점수 -100 (최소 0점 제한 없음)')}
{// 애너그램: 정답 +3초는 제한 있는 등급에서만 정확히 한 번, 생명 2, 오답 횟수 유지
 const {S,res,cf}=sess('mg2:anagram',8,'main');check(cf.bonusSec===3&&S.left()===25000&&S.lives===2&&S.goal===2,'[애너그램] 8세 주: 25초·+3초·생명 2·단어 2');
 NOW=5000;check(S.answerCorrect()==='ok'&&S.added===3000&&S.left()===23000,'[애너그램] 정답: +3초 한 번 (남은 20초 → 23초)');
 check(S.answerWrong()==='ok'&&S.lives===1&&S.left()===23000&&S.score===1,'[애너그램] 첫 오답: 생명 1, 완료 단어·남은 시간 유지');
 check(S.answerCorrect()==='success'&&S.added===6000&&res.join()==='success','[애너그램] 마지막 단어 → 성공');
 const b=sess('mg2:anagram',9,'power',4);check(b.S.deadline===null&&b.cf.bonusSec===0,'[애너그램] 강화: 시간 제한 없음·추가 시간 없음');b.S.answerCorrect();check(b.S.added===0,'[애너그램] 제한 없는 등급은 정답에 시간 추가 없음');
 b.S.answerWrong();b.S.answerCorrect();check(b.S.lives===1,'[애너그램] 단어가 바뀌어도 오답 횟수(생명) 초기화 안 함');check(b.S.answerWrong()==='fail'&&b.res.join()==='fail','[애너그램] 두 번째 오답 → 즉시 실패');
 const c=sess('mg2:anagram',6,'sub',5);NOW=10000;c.S.tick();check(c.res.join()==='timeout','[애너그램] 보조 10초 시간 초과')}
{// 단어찾기 A안: 오답 제한 없음, 시간 초과(보조·주)·포기(강화·필살기)만 실패
 const {S,res}=sess('mg2:wordsearch',7,'main');check(S.lives===null&&S.goal===3&&S.left()===30000,'[단어찾기] 7세 주: 30초·생명 없음·단어 3');
 S.answerCorrect();S.answerCorrect();NOW=29999;check(S.answerCorrect()==='success'&&res.join()==='success','[단어찾기] 모두 찾으면 자동 성공');
 const b=sess('mg2:wordsearch',10,'ult',6);check(b.S.deadline===null,'[단어찾기] 필살기 시간 제한 없음');NOW=3600000;b.S.tick();check(b.S.phase==='play','[단어찾기] 필살기: 1시간이 지나도 시간 초과 없음');b.S.giveUp();check(b.res.join()==='giveup','[단어찾기] 강화·필살기는 포기로만 실패')}
{// 다른 그림 B안: 생명·남은 시간은 문제가 바뀌어도 이어짐
 const {S,res}=sess('mg2:oddone',8,'main');check(S.left()===15000&&S.lives===2&&S.goal===2,'[다른 그림] 8세 주: 15초·생명 2·문제 2');
 NOW=3000;S.answerWrong();check(S.lives===1&&S.score===0&&S.left()===12000,'[다른 그림] 첫 오답: 생명 1·같은 문제·시간 그대로');S.answerCorrect();check(S.lives===1&&S.left()===12000&&S.added===0,'[다른 그림] 다음 문제: 생명·시간 초기화 안 함 (추가 시간 없음)');
 check(S.answerWrong()==='fail'&&res.join()==='fail','[다른 그림] 두 번째 오답 → 즉시 실패');
 const b=sess('mg2:oddone',6,'sub',7);NOW=4999;b.S.tick();check(b.S.phase==='play','');NOW=5000;b.S.tick();check(b.res.join()==='timeout','[다른 그림] 보조 5초 시간 초과')}

/* ---------- [엔진] 15종 공통 출제 (테스트 경로) ---------- */
{const all=M.ids(),cnt={};const h={};const r=RNG.seeded(11);let prev=null,same=0;
 for(let i=0;i<6000;i++){const id=M.pick({hist:h,rng:r});cnt[id]=(cnt[id]||0)+1;if(id===prev)same++;prev=id}
 const v=Object.values(cnt);check(Object.keys(cnt).length===15&&!same,'[엔진] 후보 15종 모두 출제·직전 게임 제외 (6000번)');check(Math.max(...v)/Math.min(...v)<1.25,'[엔진] 같은 확률 (최다/최소 '+(Math.max(...v)/Math.min(...v)).toFixed(2)+')');
 for(const id of NEW){const h2={};const o=M.prepare(id,9,'power',{hist:h2,rng:RNG.seeded(3)});check(h2.__mg2.last===id&&h2[id].length===1&&o.rules.submit==='auto',`[엔진] ${id} 준비: 자동 판정·이력 기록`)}
 // 결과 1회 전달
 const res=[];const S=M.createSession('mg2:oddone',M.config('mg2:oddone',7,'sub'),{now,rules:{lives:2,goal:1},onResult:x=>res.push(x)});NOW=0;S.start();S.answerCorrect();S.answerCorrect();S.giveUp();S.answerWrong();check(res.join()==='success','[엔진] 결과 1번만 전달')}
console.log(`  [생성기] ${gen}개 (씨앗 ${SEEDS}${VSEED?', VSEED '+VSEED:''})`);
done('rpg2-mg2-lang');
