// Phase 27.5-6 측정 (CI 단계 아님, 보고서용). node tests/rpg2-integration-measure.js > out.json
// 값은 바꾸지 않는다. 자동 플레이·시뮬레이션 결과이며 어린이 실제 성공률·소요 시간이 아니다.
//  1) 미니게임 시간: 게임·등급별 제한 시간(설정) / 핑퐁 경기 시간(봇 시뮬레이션) / 스택 보조·주 등급 무작위 누름 성공률 / 각도 정답 각도 1개 문제 비율
//  2) 전투·기본형 사냥: 실제 전투 로직(BP2.BATTLE)으로 4직업 × 미니게임 성공률(100·70·50%) × 방어(무작위) — 공격 횟수·HP·MP 사용
const path=require('path');
const R=p=>require(path.join(__dirname,'../rpg2',p));
const RNG=R('rng.js'),RU=R('rules.js'),D=R('data.js');const M=R('mg2-core.js');R('mg2-puzzles.js');R('mg2-memory.js');const PH=R('mg2-physics.js');R('mg2-words.js');R('mg2-lang.js');
const BT=R('battle.js'),HU=R('hunt.js'),ST=R('store.js');const BP2={STORE:ST};
const T=['sub','main','power','ult'],A=[6,7,8,9,10];const N=+process.env.N||40;
const avg=a=>a.reduce((s,x)=>s+x,0)/(a.length||1),pct=(a,q)=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(q*s.length))]};
const out={note:'자동 플레이·시뮬레이션. 어린이 실제 성공률·시간이 아님. 값 변경 없음'};

/* 1-a 제한 시간 (설정) */
out.timeLimit={};for(const id of M.ids()){out.timeLimit[id.slice(4)]=T.map(t=>M.config(id,7,t).timeSec)}

/* 1-b 핑퐁 경기 시간 (봇이 내 패들) */
out.pong={};for(const a of A)for(const t of T){const ts=[],win=[];for(let s=1;s<=N;s++){const p=M.makeProblem('mg2:pong',M.config('mg2:pong',a,t),{rng:RNG.seeded(a*1000+T.indexOf(t)*100+s)});const r=PH.simulatePong(p.q,{});ts.push(r.t);win.push(r.winner==='success')}
 out.pong[a+t]={avg:+avg(ts).toFixed(1),p90:pct(ts,.9),max:Math.max(...ts),goal:M.config('mg2:pong',a,t).params.goal,botWin:+(avg(win.map(Number))*100).toFixed(0)}}

/* 1-c 스택: 블록이 움직이는 동안 아무 때나 누를 때(무작위) 성공률 */
out.stackRandom={};for(const a of A)for(const t of ['sub','main']){let ok=0;const n=N*5;for(let s=1;s<=n;s++){const r=RNG.seeded(a*977+s*31+(t==='main'?7:0));const p=M.makeProblem('mg2:stacktower',M.config('mg2:stacktower',a,t),{rng:r});const S=PH.stackState(p.q);let tt=0;
  for(let k=0;k<p.q.floors&&!S.over;k++){const per=2*(PH.ST.W)/Math.max(1,PH.stackSpeed(p.q,k));tt+=0.2+r()*per;S.drop(tt)}if(S.over==='success')ok++}
 out.stackRandom[a+t]=+(ok/n*100).toFixed(1)}

/* 1-d 각도: 처음 상태에서 목표물마다 맞힐 수 있는 각도 수 — 1개뿐인 목표물이 있는 문제 비율 */
out.angleSingle={};for(const a of A)for(const t of T){let single=0,n=0;const wmin=[];for(let s=1;s<=N;s++){let p;try{p=M.makeProblem('mg2:angle',M.config('mg2:angle',a,t),{rng:RNG.seeded(a*313+T.indexOf(t)*41+s)})}catch(e){continue}n++;const sv=PH.solveAngle(p.q);const w=Math.min(...sv.windows);wmin.push(w);if(w===1)single++}
 out.angleSingle[a+t]={step:M.config('mg2:angle',a,t).params.step,singlePct:+(single/n*100).toFixed(0),minWindowAvg:+avg(wmin).toFixed(1)}}

/* 2) 전투·기본형 사냥 시뮬레이션 (테스트 설정값 MP·게이지 — 운영 MP 미정) */
RU.setMode('test',{allSkills:true});const cfg=RU.cfg();
const DEF_TIERS=['slight','normal','good','great','evade'];
function hunt(cls,succ,seed,dmode){const r=RNG.seeded(seed),d=BP2.STORE.load({getItem:()=>null});BP2.STORE.chooseClass(d,cls,cfg);
 const ids=D.CAT_ORDER.map(c=>D.SKILLS.find(s=>s.cls===cls&&s.cat===c).id);BP2.STORE.setSkills(d,ids,cfg);BP2.STORE.restoreAll(d,cfg);
 const h=HU.createBasic(r);let uses=0,mpUsed=0,minHp=d.hp,lost=false,lostAt=0;const per=[];
 for(let e=0;e<h.encounters.length;e++){const enc=h.encounters[e];const B=BT.createBattle({rng:r,cfg,player:{cls,lv:d.lv,hp:d.hp,maxHp:BP2.STORE.maxHp(d),mp:BP2.STORE.curMp(d,cfg),maxMp:BP2.STORE.maxMp(d,cfg),weaponAtk:BP2.STORE.weaponAtk(d),def:0},skills:ids,owned:ids,monsters:enc.ids.map((id,i)=>HU.spawn(id,r,'m'+i))});
  let u=0;while(B.phase==='player'&&u<200){// 가장 센 쓸 수 있는 스킬
   const sid=ids.slice().reverse().find(id=>B.canUse(id).ok);const st=B.begin(sid);const mg=r()<succ?'success':'fail';const mp0=B.player.mp;B.playerAttack(sid,mg);mpUsed+=mp0-B.player.mp;u++;
   if(B.phase==='monster'){B.monsterTurn(dmode==='great'?'great':DEF_TIERS[Math.floor(r()*5)]);minHp=Math.min(minHp,B.player.hp)}}
  uses+=u;per.push(u);d.hp=B.player.hp;d.mp=B.player.mp;if(B.phase==='lose'){lost=true;lostAt=e+1;break}
  BP2.STORE.recoverWin(d,'w'+e,cfg)}
 return {uses,per,mpUsed,minHp,lost,lostAt,maxHp:BP2.STORE.maxHp(d),maxMp:BP2.STORE.maxMp(d,cfg)}}
out.huntSim={};for(const cls of D.CLASS_ORDER)for(const succ of [1,0.7,0.5])for(const dmode of ['rand','great']){const rs=[];for(let s=1;s<=N;s++)rs.push(hunt(cls,succ,s*7919+succ*100,dmode));
 out.huntSim[cls+'@'+succ+'@'+dmode]={uses:+avg(rs.map(x=>x.uses)).toFixed(1),usesP90:pct(rs.map(x=>x.uses),.9),perBattle:D.BASIC_PLAN.map((_,i)=>+avg(rs.map(x=>x.per[i]||0)).toFixed(1)),mpUsed:+avg(rs.map(x=>x.mpUsed)).toFixed(0),maxMp:rs[0].maxMp,
  minHpAvg:+avg(rs.map(x=>x.minHp)).toFixed(0),maxHp:rs[0].maxHp,lossPct:+(avg(rs.map(x=>x.lost?1:0))*100).toFixed(0),lostAt:+avg(rs.filter(x=>x.lost).map(x=>x.lostAt)).toFixed(1)}}
console.log(JSON.stringify(out,null,1));
