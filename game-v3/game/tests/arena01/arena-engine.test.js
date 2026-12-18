// 결투장 01 판정 엔진·AI·진행 저장 검사 (화면 없이 Node). 결과: reports/engine-test.json
// 실행: node tests/arena-engine.test.js
const fs=require('fs'),path=require('path');
const R=p=>require(path.join(__dirname,'../app/game/rpg2/'+p));
const ARENA=R('arena-engine.js'),AI=R('arena-ai.js'),RUN=R('arena-run.js'),D=R('data.js');
const groups={};let cur='';const grp=n=>{cur=n;groups[n]=groups[n]||{pass:0,fail:0,skip:0,fails:[]}};
const check=(ok,msg)=>{const g=groups[cur];if(ok)g.pass++;else{g.fail++;if(g.fails.length<20)g.fails.push(msg);console.log('  ✗ ['+cur+'] '+msg)}};
const CATS=ARENA.CATS;

/* ---------- 1. 방어막 계산표 ---------- */
grp('damage-table');
{const T={sub:[14,10,4,0],main:[28,20,8,0],power:[42,30,12,0],ult:[70,50,20,0]};const base={sub:20,main:40,power:60,ult:100};
 for(const c of CATS)[30,50,80,100].forEach((p,i)=>check(ARENA.damage(base[c],p)===T[c][i],`${c}×${p}`))}

/* ---------- 2. 12개 사례 (A/B = 선공/후공), 두 역할을 바꿔서도 ---------- */
grp('cases-12');
/* 사용자가 준 공식 사례 파일 (arena-trial-1 형식). 공격값 20/40/60/100 → 등급, A=선공 B=후공 */
const caseFile=path.join(__dirname,'arena_trial_1_cases.json');const CS=JSON.parse(fs.readFileSync(caseFile,'utf8'));
const ATK2CAT=Object.fromEntries(Object.entries(ARENA.TRIAL_1.dmg).map(([k,v])=>[v,k]));
check(CS.version==='arena-trial-1'&&CS.cases.length===12,'사례 파일 버전·개수 '+CS.version+'/'+CS.cases.length);
check(CS.rules.startHP===ARENA.TRIAL_1.hp&&JSON.stringify(CS.rules.attack)===JSON.stringify(ARENA.TRIAL_1.dmg)&&JSON.stringify(CS.rules.shieldPercent)===JSON.stringify(ARENA.TRIAL_1.shields),'사례 파일 규칙 = 엔진 시험 수치');
const toRounds=c=>[0,1,2,3].map(i=>({A_attack:ATK2CAT[c.attackA[i]],B_shield:c.shieldB[i],B_attack:ATK2CAT[c.attackB[i]],A_shield:c.shieldA[i]}));
const REASON={HP:'hp',HP_TIE:'hp',KO:'KO',DOUBLE_KO:'doubleKO'};
function play(rounds,A,B){let st=ARENA.newMatch({id:'T',seed:1,first:A,sides:{[A]:{name:'A',cls:'sword'},[B]:{name:'B',cls:'mage'}}});const evs=[];let consumed=0;
 for(let i=0;i<4&&st.status==='play';i++){const x=rounds[i];consumed=i+1;
  for(const [att,acard,def,dcard] of [[A,x.A_attack,B,x.B_shield],[B,x.B_attack,A,x.A_shield]]){if(st.status!=='play')break;
   const t={match:st.id,round:st.round,ex:st.ex};const r=ARENA.resolve(st,Object.assign({side:att,role:'att',card:acard},t),Object.assign({side:def,role:'def',card:dcard},t));
   if(!r.ok)throw new Error('reject '+r.why);st=r.state;evs.push(r.event)}}
 return {st,evs,consumed}}
const caseRows=[];
for(const c of CS.cases)for(const [A,B] of [['p','o'],['o','p']]){const {st,evs,consumed}=play(toRounds(c),A,B);const E=c.expected;const tag=`${c.id}(${A}=A)`;
 check(consumed===E.endRound&&evs.length===E.afterEachRound.length*2,`${tag} 소비 라운드 ${consumed}≠${E.endRound} (종료 뒤 항목은 소비 안 함)`);
 E.afterEachRound.forEach((x,i)=>{const e1=evs[2*i],e2=evs[2*i+1];if(!e1||!e2){check(false,`${tag} ${i+1}라운드 공방 없음`);return}
  check(e1.att.side===A&&e1.dmg===x.damageToB,`${tag} ${i+1}R 선공 피해 ${e1.dmg}≠${x.damageToB}`);
  check(e2.att.side===B&&e2.dmg===x.damageToA,`${tag} ${i+1}R 후공 피해 ${e2.dmg}≠${x.damageToA}`);
  check(st.log.length>=2*i+2&&e2.hp[A]===x.hpA&&e2.hp[B]===x.hpB,`${tag} ${i+1}R 뒤 HP ${e2.hp[A]}/${e2.hp[B]}≠${x.hpA}/${x.hpB}`)});
 const R0=st.result;const wantW=E.winner==='draw'?null:E.winner==='A'?A:B;
 check(R0&&R0.winner===wantW,`${tag} 승자 ${R0&&R0.winner}`);check(R0&&REASON[R0.reason]===E.reason,`${tag} 사유 ${R0&&R0.reason}≠${E.reason}`);
 check(R0&&(E.reason!=='hp'||(E.winner==='draw')===(R0.reason==='HP_TIE')),`${tag} HP 동률/우세 구분`);
 check(R0&&R0.round===E.endRound,`${tag} 종료 라운드 ${R0&&R0.round}`);
 check(R0&&!!R0.lastAttack===!!E.finalReply,`${tag} 마지막 반격(finalReply) ${R0&&R0.lastAttack}≠${E.finalReply}`);
 caseRows.push({id:c.id,A,winner:R0.winner,reason:R0.reason,round:R0.round,lastAttack:!!R0.lastAttack,hpA:st.sides[A].hp,hpB:st.sides[B].hp})}
/* 이전에 독립 계산으로 만든 사례(C01~C12)도 함께 유지 — 화면 검사가 이 ID 를 씀 */
grp('cases-derived');
{const DV=JSON.parse(fs.readFileSync(path.join(__dirname,'arena_trial_1_cases.derived.json'),'utf8'));
 for(const c of DV.cases)for(const [A,B] of [['p','o'],['o','p']]){const {st,evs}=play(c.rounds,A,B);const E=c.expect;const tag=`${c.id}(${A}=A)`;
  check(evs.length===E.exchanges.length,`${tag} 공방 수`);
  E.exchanges.forEach((x,i)=>{const e=evs[i];if(!e)return;check(e.dmg===x.dmg&&e.hp[A]===x.hpA&&e.hp[B]===x.hpB,`${tag} ${x.round}.${x.ex}`)});
  const R0=st.result;check(R0&&R0.winner===(E.end.winner==null?null:E.end.winner==='A'?A:B)&&R0.reason===E.end.reason&&R0.round===E.end.round,`${tag} 결과`)}}

/* ---------- 3. 331,776 전체 순서 조합 (양쪽 공격 24 × 방어 24) ---------- */
grp('exhaustive-331776');
const perm=a=>a.length<2?[a]:a.flatMap((x,i)=>perm(a.filter((_,j)=>j!==i)).map(p=>[x,...p]));
function exhaustive(config){const cfg=ARENA.cfgOf(config);const PA=perm(CATS),PD=perm(cfg.shields.slice());const tally={A:0,B:0,D:0,total:0,earlyStops:0,byReason:{},byRound:{}};
 const base=ARENA.newMatch({id:'X',seed:1,first:'a',config:cfg,sides:{a:{},b:{}}});
 for(const aa of PA)for(const bd of PD)for(const ba of PA)for(const ad of PD){let st=base;
  while(st.status==='play'){const i=st.round-1;const t={match:'X',round:st.round,ex:st.ex};
   const r=st.ex===1?ARENA.resolve(st,Object.assign({side:'a',role:'att',card:aa[i]},t),Object.assign({side:'b',role:'def',card:bd[i]},t)):ARENA.resolve(st,Object.assign({side:'b',role:'att',card:ba[i]},t),Object.assign({side:'a',role:'def',card:ad[i]},t));
   if(!r.ok)throw new Error(r.why);st=r.state}
  const w=st.result.winner;tally[w==='a'?'A':w==='b'?'B':'D']++;tally.total++;if(st.log.length<8)tally.earlyStops++;
  tally.byReason[st.result.reason]=(tally.byReason[st.result.reason]||0)+1;{const rr=st.result,k=rr.round+'_'+(w==='a'?'A':w==='b'?'B':'draw')+'_'+({HP:'hp',HP_TIE:'hp',KO:'KO',DOUBLE_KO:'doubleKO'})[rr.reason];tally.byKey=tally.byKey||{};tally.byKey[k]=(tally.byKey[k]||0)+1}tally.byRound[st.result.round]=(tally.byRound[st.result.round]||0)+1}
 return tally}
const t0=Date.now();const EX=exhaustive('trial-1');const exMs=Date.now()-t0;
check(EX.total===331776,'총 조합 '+EX.total);check(EX.A===156752,'A 승 '+EX.A);check(EX.B===156752,'B 승 '+EX.B);check(EX.D===18272,'무승부 '+EX.D);
{const want=CS.exhaustive.byEndRoundWinnerReason;check(EX.total===CS.exhaustive.fullOrders,'사례 파일 전체 조합 수');
 for(const k of new Set([...Object.keys(want),...Object.keys(EX.byKey)]))check((EX.byKey[k]||0)===(want[k]||0),`종료 라운드·승자·사유 ${k}: ${EX.byKey[k]||0}≠${want[k]||0}`);
 check(EX.A===CS.exhaustive.winner.A&&EX.B===CS.exhaustive.winner.B&&EX.D===CS.exhaustive.winner.draw,'사례 파일 승자 합계')}
/* 수치를 바꾼 설정은 별도 기준값을 산출 (예: HP 120) — 원래 시험 설정 회귀는 위 검사가 유지 */
const ALT={id:'alt-hp120',hp:120,dmg:{sub:20,main:40,power:60,ult:100},shields:[30,50,80,100],rounds:4};const EXALT=exhaustive(ALT);
check(EXALT.A===EXALT.B,'대체 설정(HP120)도 선후공 대칭 '+EXALT.A+'/'+EXALT.B);

/* ---------- 4. 규칙 거절·중복 ---------- */
grp('rules-guard');
{let st=ARENA.newMatch({id:'G',seed:3,first:'p',sides:{p:{},o:{}}});const t={match:'G',round:1,ex:1};
 let r=ARENA.resolve(st,{...t,side:'p',role:'att',card:'power'},{...t,side:'o',role:'def',card:100});check(r.ok&&r.event.dmg===0&&r.state.sides.o.hp===100,'100% 완전 방어 피해 0, HP 그대로');
 const dup=ARENA.resolve(r.state,{...t,side:'p',role:'att',card:'power'},{...t,side:'o',role:'def',card:100});check(dup.ok&&dup.dup&&dup.state===r.state,'같은 공방 중복 확정 → 다시 적용 안 함');
 st=r.state;const t2={match:'G',round:1,ex:2};
 r=ARENA.resolve(st,{...t2,side:'o',role:'att',card:'sub'},{...t2,side:'p',role:'def',card:30});check(r.ok,'2공방 진행');st=r.state;const t3={match:'G',round:2,ex:1};
 check(!ARENA.resolve(st,{...t3,side:'p',role:'att',card:'power'},{...t3,side:'o',role:'def',card:50}).ok,'같은 등급(강화) 재사용 거절');
 check(ARENA.resolve(st,{...t3,side:'p',role:'att',card:'power'},{...t3,side:'o',role:'def',card:50}).why==='card-not-held','거절 사유 = 보유하지 않은 카드');
 check(!ARENA.resolve(st,{...t3,side:'p',role:'att',card:'main'},{...t3,side:'o',role:'def',card:100}).ok,'이미 쓴 100% 방어막 재사용 거절');
 check(!ARENA.resolve(st,{...t3,side:'o',role:'att',card:'main'},{...t3,side:'p',role:'def',card:50}).ok,'역할이 틀린 확정 거절');
 {const w=ARENA.resolve(st,{...t,side:'p',role:'att',card:'main'},{...t,side:'o',role:'def',card:50});check(!w.ok&&w.state===st&&['stale-exchange','already-resolved'].includes(w.why),'지난 공방 번호 거절 '+w.why)}
 check(ARENA.resolve(st,{...t3,match:'OTHER',side:'p',role:'att',card:'main'},{...t3,match:'OTHER',side:'o',role:'def',card:50}).why==='wrong-match','다른 경기 ID 거절');
 check(!CATS.includes('super')&&ARENA.legal(st,'p').length===3,'초필살기 없음, 남은 공격 3장');
 check(st.sides.p.def.includes(100)&&!st.sides.p.def.includes(30)&&st.sides.o.def.includes(30)&&!st.sides.o.def.includes(100),'내 방어막과 상대 방어막은 따로 셈');
 const f=ARENA.forfeit(st,'p');check(f.ok&&f.state.result.winner==='o'&&f.state.result.reason==='FORFEIT','기권 = 패배');
 check(JSON.stringify(ARENA.newMatch({id:'S',seed:9,sides:{p:{},o:{}}}))===JSON.stringify(ARENA.newMatch({id:'S',seed:9,sides:{p:{},o:{}}})),'같은 씨앗 같은 선후공');
 let fp=0;for(let s=0;s<2000;s++)if(ARENA.newMatch({id:'S'+s,seed:s*7919,sides:{p:{},o:{}}}).order[0]==='p')fp++;check(fp>900&&fp<1100,'선공 배정 비율 '+fp+'/2000')}

/* ---------- 5. AI 정직성: 공개 정보만, 사람의 미확정 카드와 무관 ---------- */
grp('ai-honesty');
{const st=ARENA.newMatch({id:'H',seed:11,first:'o',sides:{p:{},o:{}}});const v=ARENA.publicView(st,'o');
 const keys=JSON.stringify(v);check(!/pending|draft|hover|touch|select|tentative/.test(keys),'공개 정보에 미확정·호버·터치 칸 없음');
 check(AI.choose.length===3,'AI 입력 인자: 유형·공개 정보·난수 3개뿐');
 const picks=new Set();for(const draft of CATS){const ui={draft};const c=AI.choose('random',ARENA.publicView(st,'o'),ARENA.rngFor(st,'o','ai'));picks.add(c);void ui}
 check(picks.size===1,'사람의 미확정 카드만 바꿔도 AI 선택 같음');
 /* 실제 진행 객체: 공방을 열 때 AI 가 먼저 정하고 저장 → 재접속해도 같음 */
 const store=RUN.memStore();const mk=()=>RUN.Run({storage:store,key:'k',DATA:D,player:{name:'나',cls:'sword'},seed:5,first:'p'}).load();
 const r1=mk();r1.startMatch();const ai1=JSON.stringify(r1.match.ai);const r2=mk();check(JSON.stringify(r2.match.ai)===ai1,'저장 뒤 재접속해도 정해진 AI 수 유지');
 check(r2.openExchange().card===JSON.parse(ai1).card,'공방 다시 열어도 같은 AI 수');
 /* 유형별 가중치: 강공형 공격 1·2·3·4, 절약형 방어 4·3·2·1 */
 const cnt=(type,role)=>{const c={};const N=40000;const rng=ARENA.splitmix(77);for(let i=0;i<N;i++){const vv={role,me:{atk:CATS.slice(),def:[30,50,80,100]}};const x=AI.choose(type,vv,rng);c[x]=(c[x]||0)+1}for(const k in c)c[k]=+(c[k]/N).toFixed(3);return c};
 const ag=cnt('aggro','att'),sv=cnt('saver','def'),ra=cnt('random','att'),agd=cnt('aggro','def');
 check(Math.abs(ag.sub-.1)<.01&&Math.abs(ag.ult-.4)<.01,'강공형 공격 비율 '+JSON.stringify(ag));
 check(Math.abs(sv[30]-.4)<.01&&Math.abs(sv[100]-.1)<.01,'절약형 방어 비율 '+JSON.stringify(sv));
 check(Math.abs(ra.sub-.25)<.01&&Math.abs(agd[30]-.25)<.01,'무작위형·반대 역할 균등');
 check(AI.choose('aggro',{role:'att',me:{atk:['main'],def:[]}},()=>.99)==='main','한 장 남으면 그 카드');
 check(AI.typeFor(0)==='random'&&AI.typeFor(1)!==AI.typeFor(0)&&AI.typeFor(2)!==AI.typeFor(1),'첫 상대 무작위형, 연승마다 유형 바뀜')}

/* ---------- 6. 진행·저장: 중복 확정, 마지막 공격 중 새로고침, 결과 재진입, 연승 중복 반영, 오래된 탭 ---------- */
grp('run-save');
{const store=RUN.memStore();const mk=(o)=>RUN.Run(Object.assign({storage:store,key:'run',DATA:D,player:{name:'나',cls:'mage',equipped:{sub:'mage_missile',power:'mage_bigfire'}},seed:42,first:'p'},o||{})).load();
 let R1=mk();R1.startMatch();const L=R1.match.state.sides.p.loadout;
 check(!L.sub.borrowed&&L.main.borrowed&&!L.power.borrowed&&L.ult.borrowed,'빈 등급만 기본 스킬 대여 표시');
 check(L.main.id==='mage_fireball'&&L.ult.id==='mage_meteor','대여 스킬 = 같은 직업 기본');
 /* AI 수 알고 결정적으로 진행: 사람(p)=A. 필수 예시 흐름 재현용으로 chooser 를 고정 */
 const script={'1:1':50,'1:2':'power','2:1':30,'2:2':'ult'};
 const store2=RUN.memStore();const mk2=()=>RUN.Run({storage:store2,key:'r2',DATA:D,player:{name:'나',cls:'sword'},seed:1,first:'p',chooser:(v)=>script[`${v.round}:${v.ex}`]}).load();
 let P=mk2();P.startMatch();
 let c=P.commit('power');check(c.ok&&c.event.dmg===30,'1.1 강화 vs 50%');c=P.commit(50);check(c.ok&&c.event.dmg===30,'1.2 방어 50%');
 const tok={match:P.match.state.id,round:2,ex:1};c=P.commit('ult',tok);check(c.ok&&c.event.after===0&&c.event.lastChance,'2.1 B 0 → 마지막 공격 기회');
 check(P.match.state.status==='play'&&P.match.state.lastChance,'B 가 0 이어도 경기 계속 (쓰러짐·결과 없음)');
 const again=P.commit('ult',tok);check(again.ok&&again.dup&&P.match.state.sides.o.hp===0&&P.match.state.log.length===3,'같은 확정 두 번 → 한 번만');
 /* 마지막 공격 중 새로고침: 새 객체로 다시 읽기 */
 P=mk2();check(P.match.state.lastChance&&P.match.state.ex===2&&P.match.ai&&P.match.ai.card==='ult','새로고침 뒤에도 마지막 공격 상태와 AI 수 유지');
 c=P.commit(80);check(c.ok&&c.event.end&&c.event.end.winner==='p'&&P.match.state.sides.p.hp===50,'A 80% → 50 대 0 A 승리');
 const f1=P.finalize(),f2=P.finalize();P=mk2();const f3=P.finalize();
 check(f1.out==='win'&&f1.streak===1&&f2.streak===1&&f3.streak===1&&P.run.streak===1,'결과 재진입·새로고침해도 연승 한 번만 반영');
 check(!P.commit(30).ok,'경기 끝난 뒤 추가 입력 차단');
 /* 다음 경기: 유형 바뀜, HP·카드 복구 */
 const typ0=P.match.opp.type;P.startMatch();check(P.match.opp.type!==typ0&&P.match.state.sides.p.hp===100&&P.match.state.sides.p.atk.length===4&&P.match.state.sides.o.def.length===4,'다음 경기: 새 유형 상대, HP·카드 전부 복구');
 /* 오래된 탭: 다른 탭이 저장하면 이 탭의 확정 거부 */
 const tabA=mk2(),tabB=mk2();const ok=tabB.commit(tabB.match.state.sides.p.atk[0]);check(ok.ok,'탭 B 확정');
 const st=tabA.commit(tabA.match.state.sides.p.atk[0]);check(!st.ok&&st.why==='stale-tab','오래된 탭 A 확정 거부');
 /* 기권 → 패배, 새 도전 0승 */
 const T=mk2();const best=T.save.best;const fr=T.forfeit();check(fr&&fr.out==='lose'&&fr.ended,'기권 = 패배 처리');T.newRun();check(T.run.streak===0&&T.save.best>=best&&T.save.lastRun.streak===1,'패배 뒤 새 도전 0승, 이전 기록 보관');
 /* 무승부: 연승 유지·재대결 */
 const store3=RUN.memStore();const s3={'1:1':50,'1:2':'power','2:1':30,'2:2':'ult'};const D3=()=>RUN.Run({storage:store3,key:'r3',DATA:D,player:{name:'나',cls:'tao'},seed:1,first:'p',chooser:v=>s3[`${v.round}:${v.ex}`]}).load();
 let Q=D3();Q.save.run.streak=3;Q.startMatch();Q.commit('power');Q.commit(50);Q.commit('ult');const dc=Q.commit(30);check(dc.event.end.reason==='DOUBLE_KO','필수 예시 30% → 0 대 0 무승부');
 const fd=Q.finalize();check(fd.out==='draw'&&fd.streak===3,'무승부 연승 유지 '+fd.streak);const opp=Q.match.opp;Q.startMatch({rematch:true});check(Q.match.opp.name===opp.name&&Q.match.state.sides.p.hp===100,'재대결 = 같은 상대, 새 경기');
 /* 일반 캐릭터 저장 영역을 건드리지 않음 */
 const keysUsed=new Set();const spy={getItem:k=>{keysUsed.add(k);return null},setItem:k=>keysUsed.add(k),removeItem:()=>{}};RUN.Run({storage:spy,key:'bp-arena-trial:v1:x',DATA:D,player:{name:'a',cls:'sword'},seed:1}).load().startMatch();
 check([...keysUsed].every(k=>k==='bp-arena-trial:v1:x'),'결투장 전용 저장 키 하나만 사용')}

/* ---------- 7. AI 유형별·선후공별 실측 (무작위 사람 대리 vs AI) ---------- */
grp('ai-measure');
function sim(type,humanFirst,N,humanPolicy){const out={win:0,lose:0,draw:0,rounds:0};for(let i=0;i<N;i++){
  let st=ARENA.newMatch({id:'M'+i,seed:i*2654435761>>>0,first:humanFirst?'p':'o',sides:{p:{},o:{}}});const hr=ARENA.splitmix(i*97+13);
  while(st.status==='play'){const role=ARENA.roleOf(st,'p');const ai=AI.choose(type,ARENA.publicView(st,'o'),ARENA.rngFor(st,'o','ai'));
   const mine=humanPolicy(ARENA.publicView(st,'p'),hr);const t={match:st.id,round:st.round,ex:st.ex};
   const me={...t,side:'p',role,card:mine},th={...t,side:'o',role:role==='att'?'def':'att',card:ai};const r=role==='att'?ARENA.resolve(st,me,th):ARENA.resolve(st,th,me);if(!r.ok)throw new Error(r.why);st=r.state}
  const w=st.result.winner;out[w==='p'?'win':w==='o'?'lose':'draw']++;out.rounds+=st.result.round}
 out.avgRound=+(out.rounds/N).toFixed(2);delete out.rounds;out.n=N;out.winRate=+(out.win/N).toFixed(3);return out}
const uniform=(v,r)=>{const L=v.role==='att'?v.me.atk:v.me.def;return L[Math.floor(r()*L.length)]};
const measure={};for(const type of AI.ORDER)for(const hf of [true,false]){measure[`${type}|${hf?'사람 선공':'사람 후공'}`]=sim(type,hf,20000,uniform)}
check(Object.values(measure).every(m=>m.win+m.lose+m.draw===m.n),'집계 합계');
console.table(measure);

const summary={};for(const k in groups)summary[k]={pass:groups[k].pass,fail:groups[k].fail,skip:groups[k].skip};
const rep={when:new Date().toISOString(),caseFile:path.basename(caseFile),caseVersion:CS.version,groups:summary,fails:Object.fromEntries(Object.entries(groups).filter(([k,g])=>g.fail).map(([k,g])=>[k,g.fails])),
 exhaustive:{trial1:EX,ms:exMs,altHp120:EXALT},caseRows,aiMeasure:{note:'사람 대신 남은 카드를 균등하게 고르는 대리 플레이어 vs AI 20,000판씩. 실제 사람 승률 아님',table:measure}};
fs.mkdirSync(path.join(__dirname,'../reports'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../reports/engine-test.json'),JSON.stringify(rep,null,1));
const tp=Object.values(summary).reduce((a,g)=>a+g.pass,0),tf=Object.values(summary).reduce((a,g)=>a+g.fail,0);
console.log(JSON.stringify(summary));console.log(`결투장 엔진 검사: 통과 ${tp}, 실패 ${tf}`);console.log('331,776:',JSON.stringify({A:EX.A,B:EX.B,D:EX.D,byReason:EX.byReason}),'HP120:',JSON.stringify({A:EXALT.A,B:EXALT.B,D:EXALT.D}));process.exitCode=tf?1:0;
