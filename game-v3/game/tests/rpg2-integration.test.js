// Phase 27.5-6 전투 통합 — 15종 출제 엔진 검사 (Node, 화면 없음)
// 전투가 하는 순서 그대로: 스킬 등급(보조·주·강화·필살기) → MG2.pick(commit:false) → MG2.prepare(게임, 나이, 등급, 이력) → 성공해야만 이력 기록.
// [준비] 15종·300조합·필수 함수·LIVE=false / [목록] 4등급 같은 15종 / [분포] 장기 균등·직전 반복 0 / [이력] 최근 30 서명 회피 / [실패] 이력·직전 게임 그대로
// 실제 화면·전투(MP·결과·보상·기존 8종 미사용)는 tests/rpg2-integration-ui.test.js 가 검사한다.
const path=require('path');
const {check,done}=require('./_util');
const M=require(path.join(__dirname,'../rpg2/mg2-core.js'));
require(path.join(__dirname,'../rpg2/mg2-puzzles.js'));require(path.join(__dirname,'../rpg2/mg2-memory.js'));require(path.join(__dirname,'../rpg2/mg2-physics.js'));
require(path.join(__dirname,'../rpg2/mg2-words.js'));require(path.join(__dirname,'../rpg2/mg2-lang.js'));
const RNG=require(path.join(__dirname,'../rpg2/rng.js'));
const T=['sub','main','power','ult'],A=[6,7,8,9,10];const J=x=>JSON.stringify(x);
const N=+process.env.P276_N||6000;

/* ---------- [준비] ---------- */
{const rd=M.readiness({ignoreView:true});
 check(rd.ready&&rd.implemented===15&&!rd.missing.length&&!rd.invalid.length,`15/15 구현·필수 함수·300조합 난이도 (로직 기준) ${rd.implemented}`);
 check(M.allConfigs().length===300&&M.allConfigs().every(c=>c.params),'설정 300/300 (params 있음)');
 check(M.LIVE.enabled===false&&Object.isFrozen(M.LIVE)&&M.liveEnabled()===false,'LIVE.enabled=false 유지 (고정 객체)');
 check(M.ids().length===15&&M.ids().every(id=>/^mg2:/.test(id)),'후보는 신규 15종(mg2:)만 — 기존 8종 id 없음');}

/* ---------- [목록] 4등급이 같은 15종 목록을 쓴다 (pick 에 등급 입력이 없다) ---------- */
{const base=M.candidates({}).slice().sort();
 check(base.length===14&&!base.includes('mg2:pong'),'후보 14종 (2026-12-16 핑퐁 폐지 — 출제 후보에서만 제외)');
 // 등급별로 실제 출제를 많이 해서 나온 게임 집합이 등급마다 같은 15종인지
 const seen={};for(const t of T){seen[t]=new Set();const r=RNG.seeded(77+T.indexOf(t)),hist={};for(let i=0;i<600;i++){const id=M.pick({hist,rng:r,commit:true});seen[t].add(id)}}
 check(T.every(t=>J([...seen[t]].sort())===J(base)),'보조·주·강화·필살기 모두 같은 15종에서 출제 '+T.map(t=>seen[t].size).join('/'));
 // 등급은 복잡도: 게임·나이마다 4등급 설정이 모두 같지는 않다
 const flat=[];for(const id of M.ids())for(const a of A){const ps=T.map(t=>J(M.config(id,a,t).params));if(new Set(ps).size<2)flat.push(id+'@'+a)}
 check(!flat.length,'게임·나이마다 등급에 따라 난이도 설정이 달라짐 '+flat.slice(0,5).join(','));
 // 나이는 내용: 게임·등급마다 나이에 따라 설정이 모두 같지는 않다
 const flatA=[];for(const id of M.ids())for(const t of T){const ps=A.map(a=>J(M.config(id,a,t).params));if(new Set(ps).size<2)flatA.push(id+'@'+t)}
 // 확정 규칙상 나이와 무관한 게임: Longcat·선 잇기 (등급만 판 크기·장애물/쌍을 바꾼다, mg2-puzzles.js longcatParams·connectParams). 그 밖의 13종은 나이에 따라 달라야 한다
 const AGELESS=['mg2:connect','mg2:longcat'],agedOff=[...new Set(flatA.map(x=>x.split('@')[0]))].sort();
 check(J(agedOff)===J(AGELESS),'나이에 따라 설정이 바뀌지 않는 게임은 확정 규칙의 Longcat·선 잇기뿐 '+J(agedOff));}

/* ---------- [분포] 전투 순서 그대로 장기 출제 ---------- */
const STAT={};
{const r=RNG.seeded(20261209),hist={};const cnt={};let rep=0,fail=0,last=null,inRecent=0,prepN=0;const byTier={};T.forEach(t=>byTier[t]={});
 for(let i=0;i<N;i++){const t=T[i%4],a=A[Math.floor(r()*5)];
  const id=M.pick({hist,rng:r,commit:false});const before=(hist[id]||[]).slice();
  let o=null;try{o=M.prepare(id,a,t,{hist,rng:r});prepN++}catch(e){fail++;continue}
  if(id===last)rep++;last=id;cnt[id]=(cnt[id]||0)+1;byTier[t][id]=(byTier[t][id]||0)+1;
  if(o.problem.sig!=null&&before.includes(o.problem.sig))inRecent++}
 const ids=M.candidates(),n=ids.reduce((s,id)=>s+(cnt[id]||0),0),exp=n/ids.length;   /* 2026-12-16: 핑퐁 폐지 → 14종 */
 const chi=ids.reduce((s,id)=>s+((cnt[id]||0)-exp)**2/exp,0);   // 자유도 13, p=0.001 임계값 34.53 (2026-12-16: 14종)
 const mn=Math.min(...ids.map(id=>cnt[id]||0)),mx=Math.max(...ids.map(id=>cnt[id]||0));
 STAT.dist={n,fail,rep,chi:+chi.toFixed(2),min:mn,max:mx,inRecent,share:ids.map(id=>[id.slice(4),+((cnt[id]||0)/n*100).toFixed(2)])};
 check(fail===0,`장기 출제 ${N}회 생성 실패 0 (${fail})`);
 check(rep===0,`직전 게임 반복 0회 (${rep})`);
 check(chi<34.53&&!cnt['mg2:pong'],`14종 균등·핑퐁 0 (카이제곱 ${chi.toFixed(2)} < 34.53, 최소 ${mn} 최대 ${mx}, 기대 ${exp.toFixed(0)})`);
 check(T.every(t=>ids.every(id=>(byTier[t][id]||0)>0)),'등급마다 14종 모두 출제됨');
 check(inRecent/n<0.02,`최근 30 서명과 겹친 문제 비율 ${(inRecent/n*100).toFixed(2)}% (<2%, 문제 공간이 작을 때만 허용)`);
 check(ids.every(id=>(hist[id]||[]).length<=M.RECENT),'게임별 서명 이력은 최근 30개까지만');}

/* ---------- [실패] 생성 실패 → 이력·직전 게임 그대로 (전투는 MP 를 쓰지 않고 스킬 선택으로) ---------- */
{const hist={};M.pick({hist,rng:RNG.seeded(1),commit:true});const id=M.pick({hist,rng:RNG.seeded(2),commit:false});
 const snap=J(hist);const m=M.implOf(id),gen=m.gen;m.gen=()=>{throw new Error('강제 실패')};
 let err=null;try{M.prepare(id,7,'main',{hist,rng:RNG.seeded(3)})}catch(e){err=e}m.gen=gen;
 check(err&&err.stage==='problem','생성 실패는 오류(stage=problem)로 알린다');
 check(J(hist)===snap,'생성 실패 때 이력(서명·직전 게임) 변화 없음');
 // 상수 난수(모든 시도가 같은 문제) 에서도 실패는 오류로만 나오고 이력을 건드리지 않는다
 const h2={};let bad=0,errs=0;for(const id2 of M.ids())for(const t of T){const s=J(h2);try{M.prepare(id2,6,t,{hist:h2,rng:()=>0.5,tries:5})}catch(e){errs++;if(J(h2)!==s)bad++}}
 check(bad===0,`상수 난수 실패 ${errs}건 모두 이력 그대로`);STAT.constFail=errs;}

if(process.env.P276_STAT)console.log(JSON.stringify(STAT));
done('rpg2-integration');
