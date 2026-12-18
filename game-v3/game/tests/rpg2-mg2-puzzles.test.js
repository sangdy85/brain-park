// Phase 27.5-2 퍼즐 5종 (패턴·저울·Longcat·선 잇기·우봉고) — 난이도 설정·생성기·자동 풀이·세션 규칙 검사 (Node, 화면 없음)
// 구분: [설정] 100조합 params / [생성기] 조합마다 여러 씨앗으로 생성·검증 / [자동 풀이] 풀이기·실제 규칙으로 풀어 봄 / [규칙] 세션 동작
const path=require('path');
const {check,done}=require('./_util');
const M=require(path.join(__dirname,'../rpg2/mg2-core.js'));
const PZ=require(path.join(__dirname,'../rpg2/mg2-puzzles.js'));
const RNG=require(path.join(__dirname,'../rpg2/rng.js'));
const T=['sub','main','power','ult'],A=[6,7,8,9,10];
const FIVE=['pattern','balance','longcat','connect','ubongo'].map(k=>'mg2:'+k);
const SEEDS=+process.env.P27_SEEDS||12;
const stat={gen:0,auto:0};
const ti=t=>T.indexOf(t);

/* ---------- [설정] 5종 × 20 = 100조합 실제 params, 나머지 10종 × 20 = 200 미구현 ---------- */
{const rd=M.readiness();check(rd.implemented===5&&rd.missing.length===10&&!rd.ready,`구현 5종·미구현 10종 (${rd.implemented}/${rd.missing.length})`);
 check(FIVE.every(id=>M.isImplemented(id))&&M.ids().filter(id=>!FIVE.includes(id)).every(id=>!M.isImplemented(id)),'구현 목록 = 퍼즐 5종');
 check(M.liveEnabled()===false&&M.LIVE.enabled===false,'운영 활성화 꺼짐 (15종 미완성 + 승인 전)');
 const all=M.allConfigs();const five=all.filter(c=>FIVE.includes(c.id)),rest=all.filter(c=>!FIVE.includes(c.id));
 check(five.length===100&&five.every(c=>c.params&&!c.pending.length),'5종 100조합 모두 실제 params');check(rest.length===200&&rest.every(c=>c.params===null&&c.pending.includes('params')),'나머지 10종 200조합 미구현(null) 유지');
 // 지시서 표 그대로인지
 const bad=[];for(const a of A)for(const t of T){const i=ti(t);
  const pt=M.config('mg2:pattern',a,t).params;if(JSON.stringify(pt.len)!==JSON.stringify([[4,5],[6,7],[8,10],[10,12]][i])||pt.blanks!==[1,1,2,3][i]||pt.opts!==[3,4,5,6][i]||pt.attempts!==2)bad.push('pattern'+a+t);
  const bl=M.config('mg2:balance',a,t).params;if(JSON.stringify(bl.target)!==JSON.stringify({6:[1,9],7:[8,15],8:[20,30],9:[30,50],10:[50,100]}[a])||JSON.stringify(bl.weights)!==JSON.stringify([[3,4],[5,8],[9,12],[13,16]][i])||JSON.stringify(bl.solution)!==JSON.stringify([[1,2],[2,3],[3,5],[4,7]][i]))bad.push('balance'+a+t);
  const lc=M.config('mg2:longcat',a,t).params;if(lc.n!==[3,4,5,6][i]||JSON.stringify(lc.obstacles)!==JSON.stringify([[0,1],[1,3],[2,5],[3,8]][i])||lc.attempts!==2)bad.push('longcat'+a+t);
  const cn=M.config('mg2:connect',a,t).params;if(cn.n!==[3,4,5,6][i]||cn.pairs!==[2,3,4,5][i]||cn.fill!==[false,false,true,true][i])bad.push('connect'+a+t);
  const ub=M.config('mg2:ubongo',a,t).params;if(JSON.stringify(ub.box)!==JSON.stringify([[2,3],[3,3],[4,4],[5,5]][i])||JSON.stringify(ub.blocks)!==JSON.stringify([[2,2],[3,3],[4,5],[6,7]][i])||
   JSON.stringify(ub.cell)!==JSON.stringify({6:[1,3],7:[2,4],8:[2,4],9:[2,5],10:[2,5]}[a])||ub.guide!=={6:'all',7:'some',8:'none',9:'none',10:'none'}[a]||ub.flip!==false||ub.rotate!==true)bad.push('ubongo'+a+t)}
 check(!bad.length,'100조합 params = 지시서 표 '+bad.slice(0,4));
 const tm={pattern:[10,20,null,null],balance:[15,30,null,null],longcat:[15,30,null,null],connect:[15,30,null,null],ubongo:[15,30,null,null]};
 check(FIVE.every(id=>A.every(a=>T.every((t,i)=>M.config(id,a,t).timeSec===tm[id.slice(4)][i]))),'제한 시간: 보조·주만, 강화·필살기 무제한');
 check(M.config('mg2:pattern',7,'sub').params.skipped.join()==='rep3,sizeCycle'&&M.config('mg2:pattern',8,'sub').params.skipped.join()==='two'&&M.config('mg2:pattern',10,'sub').params.skipped.join()==='complex',
  '[충돌 기록] 보조 등급(길이 4~5)에서 주기 3 유형은 정답이 유일하게 안 돼서 제외 (7세 3요소·크기, 8세 두 속성, 10세 복합)')}

/* ---------- [생성기] 100조합 × SEEDS 씨앗 ---------- */
const probs={};
for(const id of FIVE)for(const a of A)for(const t of T){const cf=M.config(id,a,t),key=id+'|'+a+'|'+t,list=probs[key]=[];let fail=0;
 for(let s=1;s<=SEEDS;s++){try{const p=M.makeProblem(id,cf,{rng:RNG.seeded(s*7919+a*31+ti(t)),hist:{}});list.push(p);stat.gen++}catch(e){fail++}}
 if(fail)check(false,`생성 실패 ${key} ${fail}/${SEEDS}`)}
check(Object.values(probs).every(l=>l.length===SEEDS),`[생성기] 100조합 × ${SEEDS}씨앗 모두 생성 (${stat.gen}개)`);
check(Object.entries(probs).every(([k,l])=>l.every(p=>M.implOf(p.game).valid(p))),'[생성기] 생성된 문제 모두 검증 통과');

/* ---- 패턴 ---- */
{let len=true,opts=true,uniq=true,inOpts=true,kinds=true,first2=true;const seen={};
 for(const a of A)for(const t of T)for(const p of probs['mg2:pattern|'+a+'|'+t]){const P=p.cfg.params,q=p.q;
  len=len&&q.len>=P.len[0]&&q.len<=P.len[1]&&q.blanks.length===P.blanks;opts=opts&&q.opts.length===P.opts&&new Set(q.opts.map(PZ.tk)).size===P.opts;
  inOpts=inOpts&&p.a.every(k=>q.opts.some(o=>PZ.tk(o)===k));kinds=kinds&&PZ.P_KINDS[a].includes(q.kind);first2=first2&&!q.blanks.includes(0)&&!q.blanks.includes(1);
  // 정답 유일: 풀이기 결과 = 정답, 그리고 다른 선택지로 바꾸면 규칙이 깨짐
  const sol=PZ.patternSolve(q.seq.map(x=>x||{n:0}),q.blanks,a);uniq=uniq&&!!sol&&sol.map(PZ.tk).join()===p.a.join();stat.auto++;
  (seen[a]=seen[a]||new Set()).add(q.kind)}
 check(len,'[패턴] 길이·빈칸 수 (4~5/6~7/8~10/10~12, 1/1/2/3)');check(opts,'[패턴] 선택지 3/4/5/6개, 서로 다름');check(inOpts,'[패턴] 모든 빈칸 정답이 선택지에 있음');
 check(uniq,'[패턴·자동 풀이] 나이 규칙 범위에서 정답 유일');check(kinds,'[패턴] 나이별 유형만 출제');check(first2,'[패턴] 처음 두 칸은 항상 보임');
 check(A.every(a=>[...seen[a]].length>=2),'[패턴] 나이마다 여러 유형 출제 '+A.map(a=>a+':'+[...seen[a]].join('/')).join(' '));
 // 일부러 모호한 수열은 거부: 1,2,_,? 처럼 보이는 칸이 부족하면 null
 check(PZ.patternSolve([{n:1},{n:2},{n:0},{n:0}],[2,3],8)===null,'[패턴] 정답이 둘 이상 가능하면 거부');
 check(PZ.patternSolve([{n:3},{n:4},{n:0},{n:6}],[2],6).map(PZ.tk).join()==='n5','[패턴] 6세 +1 수열 3,4,_,6 → 5');
 const p=probs['mg2:pattern|8|power'][0],ok=M.implOf('mg2:pattern').check(p,p.a.slice()),wrong=p.a.slice();wrong[0]=PZ.tk(p.q.opts.find(o=>PZ.tk(o)!==p.a[0]));
 check(ok&&!M.implOf('mg2:pattern').check(p,wrong)&&!M.implOf('mg2:pattern').check(p,p.a.slice(0,1)),'[패턴] 판정: 모든 빈칸 정확해야 성공')}

/* ---- 저울 ---- */
{let rng=true,cnt=true,solv=true,minc=true;const P=PZ;
 for(const a of A)for(const t of T)for(const p of probs['mg2:balance|'+a+'|'+t]){const C=p.cfg.params,q=p.q;
  rng=rng&&q.target>=C.target[0]&&q.target<=C.target[1];cnt=cnt&&q.weights.length>=C.weights[0]&&q.weights.length<=C.weights[1];
  const idx=P.balanceSolutionIdx(q.target,q.weights);solv=solv&&!!idx&&M.implOf('mg2:balance').check(p,idx);stat.auto++;
  const mc=P.minCount(q.target,q.weights),kmax=Math.min(C.solution[1],q.target,q.weights.length);minc=minc&&mc<=kmax&&mc>=Math.min(C.solution[0],kmax)}
 check(rng,'[저울] 목표 무게 = 나이별 범위 (6:1~9 … 10:50~100, 올리지 않음)');check(cnt,'[저울] 무게추 3~4/5~8/9~12/13~16개');check(solv,'[저울·자동 풀이] 정답 조합 존재');
 check(minc,'[저울] 가장 적은 정답 무게추 수 = 등급 범위 (작은 목표는 목표 무게 안에서 조정)');
 const p=probs['mg2:balance|8|main'][0],W=p.q.weights;
 // 다른 조합도 성공: 가능한 모든 부분집합 중 합이 목표인 것 모두 성공
 let all=true,n=0;for(let m=1;m<(1<<Math.min(W.length,16));m++){const idx=[];for(let i=0;i<W.length;i++)if(m>>i&1)idx.push(i);const s=idx.reduce((x,i)=>x+W[i],0);if(s===p.q.target){n++;all=all&&M.implOf('mg2:balance').check(p,idx)}}
 check(n>=1&&all,`[저울] 다른 조합으로 같은 무게여도 성공 (${n}가지)`);check(!M.implOf('mg2:balance').check(p,[0,0])&&!M.implOf('mg2:balance').check(p,[]),'[저울] 같은 무게추 두 번·빈 선택은 무효')}

/* ---- Longcat ---- */
{let size=true,obs=true,solv=true,start=true;const dead={};
 for(const a of A)for(const t of T)for(const p of probs['mg2:longcat|'+a+'|'+t]){const C=p.cfg.params,q=p.q;size=size&&q.n===C.n;obs=obs&&q.obs.length>=C.obstacles[0]&&q.obs.length<=C.obstacles[1];
  start=start&&!q.obs.some(o=>o[0]===q.start[0]&&o[1]===q.start[1]);
  const s=PZ.lcSolve(q.n,q.obs,q.start);solv=solv&&s.sols>0&&PZ.lcPlay(q,s.first).filled===q.n*q.n-q.obs.length;stat.auto++;(dead[a]=dead[a]||[]).push(s.dead)}
 check(size,'[Longcat] 맵 3×3/4×4/5×5/6×6');check(obs,'[Longcat] 장애물 0~1/1~3/2~5/3~8');check(start,'[Longcat] 시작 칸은 장애물 아님');
 check(solv,'[Longcat·자동 풀이] 실제 직진 이동으로 모든 칸 채움');
 const avg=a=>dead[a].reduce((x,y)=>x+y,0)/dead[a].length;check(avg(10)>avg(6),`[Longcat] 나이가 높을수록 막다른 길 많음 (6세 ${avg(6).toFixed(1)} → 10세 ${avg(10).toFixed(1)})`);
 // 연결만 된 판(직진으로 못 푸는 판)은 풀이기가 거부
 check(PZ.lcSolve(3,[[1,0],[0,1]],[1,1]).sols===0,'[Longcat] 시작이 막혀 풀 수 없는 판은 풀이기가 0으로 판정 → 거부 대상');
 check(PZ.lcSolve(3,[],[0,0]).sols>0,'[Longcat] 3×3 빈 판 모서리 시작은 풀 수 있음');
 const q={n:3,obs:[],start:[0,0]};const st=PZ.lcPlay(q,['right','down','left','up','right']);check(st.filled===9&&st.head[0]===1&&st.head[1]===1,'[Longcat] 직진 규칙: 벽·지나간 칸 직전까지 이동');
 const q2=PZ.lcPlay({n:3,obs:[],start:[0,1]},['down','right','up','left']);check(q2.filled===8&&q2.stuck,'[Longcat] 지나간 칸에서 멈추고 막힘 판정');
 // 이동 못 하는 방향은 상태 변화 없음
 const b=PZ.lcPlay(q,['left','up']);check(b.filled===1&&b.head[0]===0&&b.head[1]===0,'[Longcat] 못 가는 방향: 아무 변화 없음')}

/* ---- 선 잇기 ---- */
{let size=true,pairs=true,solv=true,marks=true,ends=true;const sc={};
 for(const a of A)for(const t of T)for(const p of probs['mg2:connect|'+a+'|'+t]){const C=p.cfg.params,q=p.q;size=size&&q.n===C.n;pairs=pairs&&q.pairs.length===C.pairs&&q.fill===C.fill;
  marks=marks&&new Set(q.pairs.map(x=>x.m)).size===q.pairs.length&&new Set(q.pairs.map(x=>x.c)).size===q.pairs.length;
  const e=q.pairs.flatMap(x=>[x.a.join(),x.b.join()]);ends=ends&&new Set(e).size===e.length;
  const st=PZ.connectState(q,p.a);solv=solv&&st.ok&&st.done===q.pairs.length&&(!q.fill||st.filled===q.n*q.n)&&M.implOf('mg2:connect').check(p,p.a);stat.auto++;(sc[a]=sc[a]||[]).push(p.score)}
 check(size,'[선 잇기] 맵 3×3/4×4/5×5/6×6');check(pairs,'[선 잇기] 2/3/4/5쌍, 강화·필살기만 빈칸 채우기 필수');check(marks,'[선 잇기] 쌍마다 색과 모양 모두 다름');check(ends,'[선 잇기] 끝점 겹침 없음');
 check(solv,'[선 잇기·자동 풀이] 실제 경로로 모두 연결 (채우기 등급은 전체 칸)');
 const avg=a=>sc[a].reduce((x,y)=>x+y,0)/sc[a].length;check(avg(10)>avg(6),`[선 잇기] 나이가 높을수록 꺾임·우회 많음 (6세 ${avg(6).toFixed(1)} → 10세 ${avg(10).toFixed(1)})`);
 const p=probs['mg2:connect|8|power'][0],q=p.q,C=M.implOf('mg2:connect');
 const cross=p.a.map(x=>x.slice());cross[0]=cross[0].concat([cross[1][1]]);check(!C.check(p,cross),'[선 잇기] 다른 선과 겹치면 무효');
 const partial=p.a.slice(0,-1).concat([[]]);check(!C.check(p,partial),'[선 잇기] 한 쌍이라도 안 이으면 무효');
 const jump=p.a.map(x=>x.slice());if(jump[0].length>2){jump[0]=[jump[0][0],jump[0][jump[0].length-1]];check(!C.check(p,jump),'[선 잇기] 칸을 건너뛰면 무효')}
 // 보조·주: 빈칸이 남아도 성공
 const ps=probs['mg2:connect|7|main'][0];const st=PZ.connectState(ps.q,ps.a);check(C.check(ps,ps.a)&&st.filled<ps.q.n*ps.q.n,'[선 잇기] 주 등급: 빈칸이 남아도 모두 이으면 성공');
 // 강화: 다른 경로로 모두 이었지만 빈칸이 남으면 실패
 const pf=probs['mg2:connect|6|power'][0];const shortest=pf.q.pairs.map(pr=>{const out=[pr.a.slice()];let [x,y]=pr.a;while(x!==pr.b[0]){x+=Math.sign(pr.b[0]-x);out.push([x,y])}while(y!==pr.b[1]){y+=Math.sign(pr.b[1]-y);out.push([x,y])}return out});
 const s2=PZ.connectState(pf.q,shortest);if(s2.ok&&s2.done===pf.q.pairs.length)check(s2.filled<pf.q.n*pf.q.n?!C.check(pf,shortest):true,'[선 잇기] 강화: 빈칸 남으면 실패');else check(true,'[선 잇기] 강화: (최단 경로가 겹쳐 비교 생략)')}

/* ---- 우봉고 ---- */
{let box=true,blocks=true,cells=true,area=true,conn=true,rot=true,rect=true,guide=true;const sc={};
 for(const a of A)for(const t of T)for(const p of probs['mg2:ubongo|'+a+'|'+t]){const C=p.cfg.params,q=p.q;box=box&&PZ.fitsBox(q.region,C.box);blocks=blocks&&q.pieces.length>=C.blocks[0]&&q.pieces.length<=C.blocks[1];
  cells=cells&&q.pieces.every(x=>x.cells.length>=C.cell[0]&&x.cells.length<=C.cell[1]);area=area&&q.pieces.reduce((s,x)=>s+x.cells.length,0)===q.region.length;conn=conn&&q.pieces.every(x=>PZ.connected(x.cells));
  rect=rect&&(a===6?PZ.isRect(q.region):!PZ.isRect(q.region));guide=guide&&q.guide.length===(C.guide==='all'?q.pieces.length:C.guide==='some'?Math.ceil(q.pieces.length/2):0);
  const s=PZ.ubSolve(q.region,q.pieces.map(x=>x.cells));rot=rot&&!!s.found&&M.implOf('mg2:ubongo').check(p,s.found);stat.auto++;(sc[a]=sc[a]||[]).push(PZ.concave(q.region))}
 check(box,'[우봉고] 외곽 2×3/3×3/4×4/5×5 이내');check(blocks,'[우봉고] 블록 2/3/4~5/6~7개');check(cells,'[우봉고] 블록당 칸 수 = 나이 범위 (6:1~3, 7·8:2~4, 9·10:2~5)');
 check(area,'[우봉고] 블록 총면적 = 퍼즐 영역');check(conn,'[우봉고] 블록은 모두 연결 도형');check(rect,'[우봉고] 6세 직사각형, 7세부터 굴곡 영역');check(guide,'[우봉고] 보조선 6세 전체·7세 일부·8세 이상 없음');
 check(rot,'[우봉고·자동 풀이] 회전만으로 풀이 가능 (반전 없이)');
 const avg=a=>sc[a].reduce((x,y)=>x+y,0)/sc[a].length;check(avg(10)>avg(7),`[우봉고] 나이가 높을수록 영역 굴곡 많음 (7세 ${avg(7).toFixed(1)} → 10세 ${avg(10).toFixed(1)})`);
 // 반전이 필요한 배치는 거부: S 조각을 Z 로 놓기
 const q={region:[[0,0],[1,0],[1,1],[2,1]],pieces:[{cells:[[1,0],[2,0],[0,1],[1,1]]}]};check(!PZ.ubPlacementOk(q,[{i:0,cells:q.region}])&&PZ.ubSolve(q.region,[q.pieces[0].cells]).found===null,'[우봉고] 반전해야 맞는 조각은 놓을 수 없음');
 const p=probs['mg2:ubongo|9|power'][0],s=PZ.ubSolve(p.q.region,p.q.pieces.map(x=>x.cells)).found;check(!M.implOf('mg2:ubongo').check(p,s.slice(1)),'[우봉고] 블록 하나라도 빠지면 무효');
 const over=s.map(x=>({i:x.i,cells:x.cells.map(c=>c.slice())}));over[0].cells=over[1].cells.slice(0,over[0].cells.length);check(!PZ.ubPlacementOk(p.q,over),'[우봉고] 겹침·영역 밖 무효')}

/* ---------- 문제 서명·반복 출제·생성 실패 복구 ---------- */
{for(const id of FIVE){const cf=M.config(id,8,'main'),hist={};const sig=[];for(let i=0;i<40;i++)sig.push(M.makeProblem(id,cf,{hist,rng:RNG.seeded(500+i)}).sig);
  check(sig.every((s,i)=>!i||s!==sig[i-1]),id+' 직전 문제 반복 없음');check(hist[id].length===Math.min(40,M.RECENT),id+' 최근 서명 30개 기록')}
 // 후보가 거의 없는 경우에도 끝난다: 같은 문제만 만드는 가짜 생성기 → 직전과 같으면 실패(오류), 이력 변화 없음
 M.registerFixture('test:one',{time:[10,10,10,10]},{gen:()=>({q:{},a:1,sig:'same'}),valid:()=>true});
 const h={};const p1=M.makeProblem('test:one',M.config('test:one',7,'sub'),{hist:h});let err=null;const t0=Date.now();try{M.makeProblem('test:one',M.config('test:one',7,'sub'),{hist:h})}catch(e){err=e}
 check(p1&&err&&Date.now()-t0<1000&&h['test:one'].length===1,'후보 부족: 무한 반복 없이 실패하고 이력 그대로');
 M.registerFixture('test:bad',{time:[10,10,10,10]},{gen:()=>null,valid:()=>false});const h2={};let e2=null;try{M.makeProblem('test:bad',M.config('test:bad',7,'sub'),{hist:h2})}catch(e){e2=e}
 check(e2&&!('test:bad' in h2)&&e2.stats&&e2.stats.tries===60,'생성 실패: 이력 키를 만들지 않음 (60번 시도 후 중단)');
 const h3={};const id=M.pick({hist:h3,pool:['test:one','test:bad'],commit:false,rng:RNG.seeded(1)});check(id&&!h3.__mg2.last,'commit:false 로 고르면 직전 게임 기록 안 함');M.markPicked(h3,id);check(h3.__mg2.last===id,'문제 생성 뒤 markPicked 로만 기록');
 M.clearFixtures()}

/* ---------- [규칙] 게임별 세션 동작 (시계 주입) ---------- */
let NOW=0;const now=()=>NOW;
const sess=(id,a,t,seed)=>{const cf=M.config(id,a,t),p=M.makeProblem(id,cf,{rng:RNG.seeded(seed||1),hist:{}}),R=M.rulesOf(id,cf,p);NOW=0;let res=[];const S=M.createSession(id,cf,{now,rules:R,onResult:x=>res.push(x)});S.start();return {S,p,R,res}};
{// 패턴: 제출형·기회 2
 const {S,p,R,res}=sess('mg2:pattern',7,'sub');check(R.submit==='button'&&R.attempts===2,'[패턴] 제출 버튼·기회 2');
 NOW=3000;check(S.submit(false)==='ok'&&S.attempts===1&&S.left()===7000,'[패턴] 첫 오답: 재도전, 시간 이어짐');check(S.submit(false)==='fail'&&res.join()==='fail','[패턴] 두 번째 오답: 실패');
 const b=sess('mg2:pattern',7,'main',2);b.S.submit(false);check(b.S.submit(true)==='success','[패턴] 첫 오답 후 정답: 성공');
 const c=sess('mg2:pattern',9,'sub',3);NOW=10000;c.S.tick();check(c.res.join()==='timeout','[패턴] 보조 10초 시간 초과');
 const d=sess('mg2:pattern',9,'ult',4);NOW=3600e3;d.S.tick();check(d.S.phase==='play'&&d.S.left()===null,'[패턴] 필살기 무제한')}
{// 저울: 자동 성공, 보조·주 시간 초과, 강화·필살기 포기 = 실패
 const a=sess('mg2:balance',8,'sub');check(a.R.submit==='auto'&&a.R.attempts==null,'[저울] 자동 판정·횟수 제한 없음');NOW=15000;a.S.tick();check(a.res.join()==='timeout'&&M.toBattle('timeout')==='timeout','[저울] 보조 15초 초과 → 시간 초과(실패)');
 const b=sess('mg2:balance',8,'power');NOW=1e9;b.S.tick();check(b.S.phase==='play','[저울] 강화 무제한');b.S.giveUp();check(b.res.join()==='giveup'&&M.toBattle('giveup')==='fail','[저울] 강화 포기 → 실패');
 const c=sess('mg2:balance',10,'main');c.S.succeed('balanced');c.S.succeed('balanced');check(c.res.join()==='success','[저울] 균형 → 성공 1번')}
{// Longcat: 막히면 기회 1개 차감 후 재도전, 두 번째 막힘 = 실패, 시간 유지
 const a=sess('mg2:longcat',6,'sub');check(a.R.attempts===2,'[Longcat] 도전 기회 2');NOW=4000;check(a.S.submit(false)==='ok'&&a.S.attempts===1&&a.S.left()===11000,'[Longcat] 첫 막힘: 재도전, 남은 시간 그대로');
 check(a.S.submit(false)==='fail'&&a.res.join()==='fail','[Longcat] 두 번째 막힘: 실패');
 const b=sess('mg2:longcat',8,'main');b.S.succeed('filled');check(b.res.join()==='success','[Longcat] 모두 채우면 성공')}
{// 선 잇기·우봉고: 자동, 수정·초기화 무제한 (시간 유지)
 for(const id of ['mg2:connect','mg2:ubongo']){const a=sess(id,7,'main');check(a.R.submit==='auto'&&a.R.attempts==null&&a.R.lives==null,`[${id.slice(4)}] 자동 판정·수정 횟수 제한 없음`);
  NOW=29999;a.S.tick();check(a.S.phase==='play','['+id.slice(4)+'] 주 30초 직전 진행');NOW=30000;a.S.tick();check(a.res.join()==='timeout','['+id.slice(4)+'] 주 30초 시간 초과')}}
console.log(`  [생성기] ${stat.gen}개 생성 · [자동 풀이] ${stat.auto}개 풀이`);
done('rpg2-mg2-puzzles');
