// RPG 성장 시뮬레이션 (개발용, Playwright 필요): node tools/sim-balance.js [--seeds 6] [--out docs/balance.md]
// 실제 앱(index.html#bptest)을 열고 게임 데이터·공식(MONSTERS, pstats, giveExp, itemDef, PRICE, GRADE_NEED, POTIONS, 전직 조건)을 그대로 써서
// 새 캐릭터가 1단계부터 100단계까지 정상적으로 키워 가는 과정을 흉내 낸다. 저장값을 억지로 바꾸지 않는다.
// 전투 규칙은 index.html battle()과 같다: 체력 범위 안 숫자 하나를 맞히기, 틀리면 ▲/▼ 힌트 + 몬스터 반격 1번(회피·방어·방어 물약·도사 회복),
// 쓰러지면 체력 30%로 마을. 물약은 마시는 동안 반격이 없다.
// 플레이어 유형: efficient(범위 가운데를 고름), normal(가운데 근처를 대충 고름), beginner(범위 안 아무 수, 힌트를 20% 무시)
// 주의: 자동 시뮬레이션이다. 실제 어린이 사용성 검사 결과가 아니다.
const {chromium}=require('playwright');const {serve}=require('../tests/_util');
const fs=require('fs'),path=require('path');
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d};
const SEEDS=+arg('--seeds',6),OUT=arg('--out',path.join(__dirname,'..','docs','balance.md'));
const HUNT=5,AVG_STAR=2.5; // 사냥 1번에 드는 모험 별, 미니게임 한 판 평균 별(가정)

function SIM(cfg){
 const T=__bpT,S=T.S,M=T.MONSTERS,P=T.POTIONS;
 const learnPool=Object.values(LEARN.games).reduce((a,g)=>a+LEARN.gameMax(g),0),ECON=LEARN.ECON;
 function rng32(a){return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
 const TYPES={
  efficient:{guess:(lo,hi,r)=>Math.floor((lo+hi)/2),ignore:0,miniStars:2.8,newStars:1.6},
  normal:{guess:(lo,hi,r)=>lo+Math.floor((hi-lo)*(0.25+0.5*r())),ignore:0,miniStars:2.3,newStars:1.2},
  beginner:{guess:(lo,hi,r)=>lo+Math.floor((hi-lo+1)*r()),ignore:.2,miniStars:1.7,newStars:.8},
  // 무관심: 초보처럼 고르고, 상점·여관·물약을 전혀 쓰지 않음 (받은 장비만 장착). 가장 나쁜 경우
  careless:{guess:(lo,hi,r)=>lo+Math.floor((hi-lo+1)*r()),ignore:.2,miniStars:1.5,newStars:.6,noShop:true},
  // 무관심 + 전투 전 '체력 낮음' 안내(체력 40% 아래)를 따름: 여관만 가고 상점·물약은 안 씀
  nudged:{guess:(lo,hi,r)=>lo+Math.floor((hi-lo+1)*r()),ignore:.2,miniStars:1.5,newStars:.6,noShop:true,nudge:true}};
 const SLOT_ORDER=['weapon','armor','shield','helm','boots','gloves','neck','ring'];
 function run(cls,type,seed){
  const r=rng32(seed),TY=TYPES[type];
  const R=T.rpgDefaults();R.cls=cls;R.inv=[{u:R.uid++,k:`weapon:${cls}:0`}];R.eq.weapon=R.inv[0].u;S.rpg=R;S.coins=50;R.hp=T.pstats().maxHp;
  const inc={hunt:0,boss:0,quest:0,learnFirst:0,learnRep:0,job:0},spend={equip:0,potion:0,inn:0};
  const st=[],buys=[],jobs=[];let fights=0,day=0,today=0,kills=0,quick=0,learnGot=0,fail=0,farm=0,stuck=null;
  for(let i=1;i<=100;i++)st[i]={att:0,def:0,tries:0,wins:0,dmg:0,cnt:0,pot:0,lv:0,fight:0,day:0};
  const ps=()=>T.pstats(),grade=s=>{const u=R.eq[s];if(u==null)return -1;const it=R.inv.find(i=>i.u===u);return it?T.itemDef(it.k).g:-1};
  const add=(n,k)=>{const g=T.addCoins(n);inc[k]+=g};
  const spendC=(n,k)=>{if(S.coins<n)return false;S.coins-=n;spend[k]+=n;return true};
  function newDay(){// 하루: 미니게임 cfg.mini판 (학습 별 코인), 오늘의 퀘스트
   if(kills>=3)add(20,'quest');if(quick>=1)add(15,'quest');
   day++;today=0;kills=0;quick=0;let rep=0;
   for(let i=0;i<cfg.mini;i++){rep+=Math.round(TY.miniStars)*ECON.REP;const nw=Math.min(learnPool-learnGot,TY.newStars*(1+r()*.4));if(nw>0){learnGot+=nw;add(Math.round(nw*ECON.ACH),'learnFirst')}}
   add(Math.min(ECON.REP_CAP,rep),'learnRep');if(cfg.mini>=3)add(15,'quest')}
  function town(){const p=ps();
   // 전직
   for(;;){const n=R.job+1;const q=cfg.jobReq[n];if(!q||R.lv<q.lv||R.cleared<q.st)break;R.job=n;jobs.push({tier:n,lv:R.lv,stage:R.cleared+1,fight:fights,day});
    const rw=cfg.jobRw[n];if(rw){add(rw.coins||0,'job');Object.entries(rw.pot||{}).forEach(([k,v])=>R.pot[k]=(R.pot[k]||0)+v);(rw.items||[]).forEach(k=>R.inv.push({u:R.uid++,k:k.replace('$',cls)}))}
    R.hp=Math.min(ps().maxHp,R.hp)} // 전직해도 체력은 회복되지 않음
   // 받은 장비 중 더 좋은 것 장착
   SLOT_ORDER.forEach(s=>{let best=null,bg=grade(s);R.inv.forEach(it=>{const d=T.itemDef(it.k);if(d.slot===s&&(s!=='weapon'||d.cls===cls)&&d.g>bg){bg=d.g;best=it}});if(best)R.eq[s]=best.u});
   // 체력 0이면 싸울 수 없으므로 어떤 유형이든 여관에 간다 (코인이 모자라면 공짜)
   if(R.hp<=0){if(S.coins>=10)spendC(10,'inn');R.hp=ps().maxHp}
   if(TY.noShop){if(TY.nudge&&R.hp<ps().maxHp*.4){if(S.coins>=10)spendC(10,'inn');R.hp=ps().maxHp}return}
   // 여관: 체력 60% 아래면 쉼 (코인이 모자라면 공짜)
   if(R.hp<ps().maxHp*.6){if(S.coins>=10)spendC(10,'inn');R.hp=ps().maxHp}
   // 상점: 열린 등급 중 살 수 있는 가장 좋은 장비 (물약 값 40코인은 남김)
   let bought=true;while(bought){bought=false;for(const s of SLOT_ORDER){const g0=grade(s);for(let g=5;g>g0;g--){if(R.cleared<T.GRADE_NEED[g])continue;const k=s==='weapon'?`weapon:${cls}:${g}`:`${s}:${g}`,d=T.itemDef(k);
      if(S.coins-d.price>=40){spendC(d.price,'equip');const u=R.uid++;R.inv.push({u,k});R.eq[s]=u;buys.push({slot:s,g,stage:R.cleared+1,fight:fights});bought=true;break}}}}
   // 물약: 체력 물약을 상황에 맞게 3개까지
   const pk=p.maxHp>=500?'l':p.maxHp>=200?'m':'s';while((R.pot[pk]||0)<3&&spendC(P[pk].price,'potion'))R.pot[pk]=(R.pot[pk]||0)+1;
   const next=M[R.cleared+1];if(next&&next.boss&&!(R.pot.def>0)&&S.coins>=P.def.price+40){spendC(P.def.price,'potion');R.pot.def=1}}
  function drink(boss){const p=ps();if(TY.noShop||R.hp>=p.maxHp*.35)return false;
   for(const k of (R.hp<p.maxHp*.15?['full','l','m','s']:['l','m','s','full'])){if(R.pot[k]>0){R.pot[k]--;R.potUsed++;R.hp=Math.min(p.maxHp,R.hp+(P[k].full?p.maxHp:Math.round(P[k].heal*(1+p.pot/100))));return true}}return false}
  function fight(sn){const m=M[sn],X=st[sn];fights++;today++;X.att++;
   const hp=m.hp[0]+Math.floor(r()*(m.hp[1]-m.hp[0]+1));let lo=m.hp[0],hi=m.hp[1],blo=lo,bhi=hi,tries=0,pot=0,dmgSum=0,cnt=0;
   if(m.boss&&R.pot.def>0&&!TY.noShop){R.pot.def--;R.defBuff=Math.min(9,(R.defBuff||0)+P.def.turns)}
   for(;;){if(drink(m.boss))pot++;
    let g=TY.guess(blo,bhi,r);g=Math.max(m.hp[0],Math.min(m.hp[1],g));tries++;
    if(g===hp){const p=ps(),c=Math.round(m.coin*(1+p.bonus/100)),e=Math.round(m.exp*(1+p.expBonus/100)),first=R.cleared<sn;
     add(c,'hunt');T.giveExp(e);kills++;if(tries<=3)quick++;
     if(first){R.cleared=sn;X.lv=R.lv;X.fight=fights;X.day=day;
      const reg=T.regionOf(sn);if(m.boss&&sn===10){R.pot.full=(R.pot.full||0)+1;R.inv.push({u:R.uid++,k:'ring:2'})}
      else if(m.boss&&reg.reward){(reg.reward.items||[]).forEach(k=>R.inv.push({u:R.uid++,k}));Object.entries(reg.reward.pot||{}).forEach(([k,n])=>R.pot[k]=(R.pot[k]||0)+n);if(reg.reward.coins)add(reg.reward.coins,'boss')}}
     X.wins++;X.tries+=tries;X.dmg+=dmgSum;X.cnt+=cnt;X.pot+=pot;return true}
    if(g<hp){lo=Math.max(lo,g+1);if(r()>=TY.ignore)blo=Math.max(blo,g+1)}else{hi=Math.min(hi,g-1);if(r()>=TY.ignore)bhi=Math.min(bhi,g-1)}
    if(blo>bhi){blo=lo;bhi=hi}
    const p=ps(),ev=r()*100<p.eva,buff=R.defBuff>0,d=Math.max(1,m.atk-p.def-(buff?5:0));if(buff)R.defBuff--;cnt++;
    if(!ev){R.hp=Math.max(0,R.hp-d);dmgSum+=d;if(cls==='tao'&&R.hp>0)R.hp=Math.min(p.maxHp,R.hp+2+Math.floor(R.lv/3))}
    if(R.hp<=0){X.def++;X.dmg+=dmgSum;X.cnt+=cnt;X.pot+=pot;R.hp=0;return false}}} // 지면 체력 0 그대로 (회복은 여관·물약으로만)
  while(R.cleared<100&&fights<cfg.maxFights){
   if(today>=cfg.perDay)newDay();
   town();
   const front=!(farm>0&&R.cleared>0),sn=front?R.cleared+1:R.cleared;if(!front)farm--;
   const won=fight(sn);
   if(front){if(won)fail=0;else if(++fail>=2){farm=cfg.farm;fail=0}if(st[sn].att>cfg.stuck&&!won){stuck=sn;break}}}
  if(R.cleared<100&&!stuck)stuck=R.cleared+1;
  return {cls,type,seed,cleared:R.cleared,lv:R.lv,job:R.job,fights,days:day,coins:S.coins,inc,spend,st:st.slice(1),buys,jobs,stuck,learnPool,learnGot:Math.round(learnGot),potUsed:R.potUsed,
   final:(()=>{const p=ps();return {maxHp:p.maxHp,def:p.def,eva:p.eva}})()};
 }
 const out=[];for(const cls of cfg.classes)for(const type of cfg.types)for(let s=1;s<=cfg.seeds;s++)out.push(run(cls,type,s*7919+cls.length*31+type.length));
 return out;
}

const CFG={classes:['sword','mage','tao','archer'],types:['efficient','normal','beginner','careless','nudged'],seeds:SEEDS,perDay:15,mini:3,farm:4,stuck:60,maxFights:4000};
async function simulate(port,cfg){const b=await chromium.launch();try{const p=await b.newPage();await p.goto(`http://127.0.0.1:${port}/index.html#bptest`);await p.waitForFunction(()=>window.__bpT&&window.LEARN&&LEARN.games&&Object.keys(LEARN.games).length===8);
 const jr=await p.evaluate(()=>({req:__bpT.JOB_REQ,rw:__bpT.JOB_REWARD}));cfg=Object.assign({},cfg,{jobReq:jr.req,jobRw:jr.rw});
 return {cfg,res:await p.evaluate(SIM,cfg)}}finally{await b.close()}}
module.exports={simulate,CFG};

if(require.main===module)(async()=>{const port=8797,srv=await serve(port);let R;try{R=await simulate(port,CFG)}finally{srv.kill()}
 const {res,cfg}=R,mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length),f1=x=>Math.round(x*10)/10,f0=x=>Math.round(x);
 const grp=(fn)=>{const o={};res.forEach(x=>{const k=fn(x);(o[k]=o[k]||[]).push(x)});return o};
 const byCT=grp(x=>x.cls+'|'+x.type);
 const CN={sword:'검사',mage:'마법사',tao:'도사',archer:'궁수'},TN={efficient:'효율적',normal:'일반',beginner:'초보(오답 반복)',careless:'무관심(상점·여관·물약 안 씀)',nudged:'무관심 + 체력 낮음 안내 따름'};
 const regions=[[1,10],[11,20],[21,30],[31,40],[41,50],[51,60],[61,70],[71,80],[81,90],[91,100]];
 let md=`# RPG 밸런스 시뮬레이션\n\n> **자동 시뮬레이션 결과예요. 실제 어린이 대상 사용성 검사 결과가 아니에요.** 실제 아이들은 쉬는 시간, 실수, 흥미에 따라 크게 달라요.\n\n`+
 `- 실행: \`node tools/sim-balance.js\` (실제 앱의 데이터·공식을 그대로 씀, ${new Date().toISOString().slice(0,10)})\n- 직업 4개 × 플레이어 유형 3개 × 시드 ${cfg.seeds}개 = ${res.length}번, 새 캐릭터로 1단계부터 시작 (저장값을 억지로 바꾸지 않음)\n`+
 `- 하루 = 전투 ${cfg.perDay}번 + 학습 미니게임 ${cfg.mini}판. 진 단계를 2번 연속 지면 바로 앞 단계를 ${cfg.farm}번 사냥(레벨·코인 모으기)\n`+
 `- 플레이어 유형: **효율적** = 범위 가운데 숫자를 고름(이분 탐색), **일반** = 가운데 근처를 대충 고름, **초보** = 범위 안 아무 숫자, 힌트를 20% 무시(같은 실수 반복), **무관심** = 초보처럼 고르고 상점·여관·물약을 전혀 쓰지 않음(가장 나쁜 경우), **무관심 + 안내** = 무관심과 같지만 전투 전 '체력 낮음' 안내(40% 아래)를 따라 여관만 감\n`+
 `- 마을 행동: 체력 60% 아래면 여관, 열린 등급 중 살 수 있는 가장 좋은 장비 구매(물약 값은 남김), 체력 물약 3개 유지, 보스 앞 방어 물약. 전투 중 체력 35% 아래면 물약\n- 업적 코인은 넣지 않았어요 (작은 금액).\n\n`;
 md+=`## 요약 (평균)\n\n사냥 1번에 모험 별 ${HUNT}개를 쓴다. '필요한 모험 별'은 전투 수 × ${HUNT}, '미니게임 판 수'는 한 판에 평균 별 ${AVG_STAR}개를 받는다고 본 값이다.\n\n| 직업 | 유형 | 100단계 도달 | 막힌 단계 | 전투 수 | 필요한 모험 별 | 미니게임 판 수 | 날짜(일) | 최종 레벨 | 전직 | 물약 사용 | 최종 체력/방어/회피 |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
 Object.entries(byCT).forEach(([k,a])=>{const [c,t]=k.split('|');const ok=a.filter(x=>x.cleared>=100).length;md+=`| ${CN[c]} | ${TN[t]} | ${ok}/${a.length} | ${a.filter(x=>x.stuck).map(x=>x.stuck).join(', ')||'-'} | ${f0(mean(a.map(x=>x.fights)))} | ${f0(mean(a.map(x=>x.fights))*HUNT)} | ${f0(mean(a.map(x=>x.fights))*HUNT/AVG_STAR)} | ${f0(mean(a.map(x=>x.days)))} | ${f1(mean(a.map(x=>x.lv)))} | ${f1(mean(a.map(x=>x.job)))} | ${f0(mean(a.map(x=>x.potUsed)))} | ${f0(mean(a.map(x=>x.final.maxHp)))} / ${f0(mean(a.map(x=>x.final.def)))} / ${f0(mean(a.map(x=>x.final.eva)))}% |\n`});
 md+=`\n## 지역별 (모든 직업 평균)\n\n공격 횟수 = 한 번 이길 때까지 고른 숫자 수, 반격 피해 = 이긴 전투 한 번에 받은 피해 합, 패배 확률 = 그 지역 전투 중 진 비율\n\n`;
 ['efficient','normal','beginner','careless','nudged'].forEach(t=>{const a=res.filter(x=>x.type===t);md+=`### ${TN[t]}\n\n| 지역 | 단계 | 공격 횟수 | 반격 1번 피해 | 전투당 반격 피해 | 패배 확률 | 전투당 물약 | 첫 클리어 레벨 | 첫 클리어까지 전투 수 |\n|---|---|---|---|---|---|---|---|---|\n`;
  regions.forEach(([a0,b0],ri)=>{const S=[];a.forEach(x=>x.st.slice(a0-1,b0).forEach(s=>S.push(s)));const att=S.reduce((q,s)=>q+s.att,0),def=S.reduce((q,s)=>q+s.def,0),wins=S.reduce((q,s)=>q+s.wins,0);
   const cl=a.map(x=>x.st[b0-1]).filter(s=>s.lv);
   md+=`| ${ri+1} | ${a0}~${b0} | ${f1(S.reduce((q,s)=>q+s.tries,0)/Math.max(1,wins))} | ${f1(S.reduce((q,s)=>q+s.dmg,0)/Math.max(1,S.reduce((q,s)=>q+s.cnt,0)))} | ${f0(S.reduce((q,s)=>q+s.dmg,0)/Math.max(1,att))} | ${f1(def/Math.max(1,att)*100)}% | ${f1(S.reduce((q,s)=>q+s.pot,0)/Math.max(1,att))} | ${cl.length?f1(mean(cl.map(s=>s.lv))):'-'} | ${cl.length?f0(mean(cl.map(s=>s.fight))):'-'} |\n`});md+='\n'});
 md+=`## 직업별 차이 (일반 유형, 지역별 패배 확률)\n\n| 지역 | ${Object.values(CN).join(' | ')} |\n|---|---|---|---|---|\n`;
 regions.forEach(([a0,b0],ri)=>{md+=`| ${ri+1} | `+Object.keys(CN).map(c=>{const a=res.filter(x=>x.type==='normal'&&x.cls===c);let att=0,def=0;a.forEach(x=>x.st.slice(a0-1,b0).forEach(s=>{att+=s.att;def+=s.def}));return f1(def/Math.max(1,att)*100)+'%'}).join(' | ')+' |\n'});
 md+=`\n## 장비 구매 시점 (일반 유형, 처음 산 단계 평균)\n\n| 부위 | ${[0,1,2,3,4,5].map(g=>['일반','고급','희귀','영웅','전설','신화'][g]).join(' | ')} |\n|---|---|---|---|---|---|---|\n`;
 ['weapon','armor','shield','helm','boots','gloves','neck','ring'].forEach(s=>{md+=`| ${s} | `+[0,1,2,3,4,5].map(g=>{const v=res.filter(x=>x.type==='normal').map(x=>x.buys.find(b=>b.slot===s&&b.g>=g)).filter(Boolean).map(b=>b.stage);return v.length?f0(mean(v))+'단계':'-'}).join(' | ')+' |\n'});
 md+=`\n## 전직 시점 (평균: 레벨 / 그때 도전 중인 단계 / 날짜)\n\n| 직업 | 유형 | ${[1,2,3,4,5].map(n=>n+'차').join(' | ')} |\n|---|---|---|---|---|---|---|\n`;
 Object.entries(byCT).forEach(([k,a])=>{const [c,t]=k.split('|');md+=`| ${CN[c]} | ${TN[t]} | `+[1,2,3,4,5].map(n=>{const j=a.map(x=>x.jobs.find(q=>q.tier===n)).filter(Boolean);return j.length?`Lv${f0(mean(j.map(q=>q.lv)))} / ${f0(mean(j.map(q=>q.stage)))}단계 / ${f0(mean(j.map(q=>q.day)))}일${j.length<a.length?` (${j.length}/${a.length}명)`:''}`:'못 함'}).join(' | ')+' |\n'});
 md+=`\n## 코인 (100단계까지 평균, 일반 유형)\n\n`;
 {const a=res.filter(x=>x.type==='normal'),I=k=>f0(mean(a.map(x=>x.inc[k]))),Sp=k=>f0(mean(a.map(x=>x.spend[k])));const hunt=mean(a.map(x=>x.inc.hunt+x.inc.boss)),lrn=mean(a.map(x=>x.inc.learnFirst+x.inc.learnRep));
  md+=`| 들어온 코인 | 평균 | | 쓴 코인 | 평균 |\n|---|---|---|---|---|\n| 사냥 | ${I('hunt')} | | 장비 | ${Sp('equip')} |\n| 보스 보너스 | ${I('boss')} | | 물약 | ${Sp('potion')} |\n| 학습 첫 달성 | ${I('learnFirst')} | | 여관 | ${Sp('inn')} |\n| 학습 놀이 보상 | ${I('learnRep')} | | | |\n| 퀘스트 | ${I('quest')} | | | |\n| 전직 보상 | ${I('job')} | | | |\n\n`+
  `학습(미니게임)으로 번 코인 : 사냥으로 번 코인 = **${f0(lrn/(lrn+hunt)*100)} : ${f0(hunt/(lrn+hunt)*100)}**. 학습 별 전체 ${a[0].learnPool}개 중 평균 ${f0(mean(a.map(x=>x.learnGot)))}개를 모았다고 가정했어요.\n`}
 fs.writeFileSync(OUT,md);if(args.includes('--data'))fs.writeFileSync(OUT.replace(/\.md$/,'-data.json'),JSON.stringify(res.map(x=>({...x,st:x.st.map(s=>[s.att,s.def,s.wins,s.tries,s.dmg,s.cnt,s.pot,s.lv,s.fight])}))));
 console.log(md.split('\n').slice(0,30).join('\n'));
})().catch(e=>{console.error(e);process.exit(1)});
