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
 const T=__bpT,S=T.S,M=T.MONSTERS,P=T.POTIONS,LOOT=BP_LOOT,CRAFT=BP_CRAFT,ENH=BP_ENH,ECO=BP_ECON,Q=BP_QUESTS,PET=BP_PETS,END=BP_END,IT=BP_ITEMS;
 const learnPool=Object.values(LEARN.games).reduce((a,g)=>a+LEARN.gameMax(g),0),ECON=LEARN.ECON;
 const GAMES=['mem','shp','det','sci','en','ko','lg','hid'];
 function rng32(a){return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
 const TYPES={
  efficient:{guess:(lo,hi,r)=>Math.floor((lo+hi)/2),ignore:0,miniStars:2.8,newStars:1.6},
  normal:{guess:(lo,hi,r)=>lo+Math.floor((hi-lo)*(0.25+0.5*r())),ignore:0,miniStars:2.3,newStars:1.2},
  beginner:{guess:(lo,hi,r)=>lo+Math.floor((hi-lo+1)*r()),ignore:.2,miniStars:1.7,newStars:.8},
  // 무관심: 초보처럼 고르고, 상점·여관·물약·대장간을 전혀 쓰지 않음 (받은 장비만 장착). 가장 나쁜 경우
  careless:{guess:(lo,hi,r)=>lo+Math.floor((hi-lo+1)*r()),ignore:.2,miniStars:1.5,newStars:.6,noShop:true},
  // 무관심 + 전투 전 '체력 낮음' 안내(체력 40% 아래)를 따름: 여관만 가고 상점·물약은 안 씀
  nudged:{guess:(lo,hi,r)=>lo+Math.floor((hi-lo+1)*r()),ignore:.2,miniStars:1.5,newStars:.6,noShop:true,nudge:true}};
 const SLOT_ORDER=['weapon','armor','shield','helm','boots','gloves','neck','ring'];
 const ENH_ORDER=['armor','helm','shield','gloves','boots','neck','ring','weapon'];
 function run(cls,type,seed){
  const r=rng32(seed),TY=TYPES[type];
  const R=T.rpgDefaults();R.cls=cls;R.inv=[{u:R.uid++,k:`weapon:${cls}:0`}];R.eq.weapon=R.inv[0].u;S.rpg=R;S.coins=50;
  R.hstar=15;ECO.migrate(R,S);Q.migrate(R,'d0');R.dex={eq:{},mat:{},set:{},rw:{}};END.migrate(R);R.pets={};R.petPaid={};R.hp=T.pstats().maxHp;
  const inc={hunt:0,boss:0,quest:0,learnFirst:0,learnRep:0,job:0,guildLearn:0,guildHunt:0,guildOther:0,end:0,sell:0},spend={equip:0,potion:0,inn:0,craft:0,enh:0,mats:0};
  const st=[],buys=[],crafts=[],jobs=[],enhLog=[],coinAt=[],regIO=Array.from({length:10},()=>({in:0,out:0,fights:0,def:0,learn:0}));
  let fights=0,day=0,today=0,kills=0,quick=0,learnGot=0,fail=0,farm=0,stuck=null,minis=0,phase='main',petId=null,pet30=null,enh15=null,creation=null,mats={got:{},used:{}},weekDet=0,weekShp=0,weekBoss=0,weekCraft=0,weekKinds=new Set(),weekStars=0,dayEnh=0,dayStars=0,hunts=0,dayPetExp=0,postDays=0;
  for(let i=1;i<=100;i++)st[i]={att:0,def:0,tries:0,wins:0,dmg:0,cnt:0,pot:0,lv:0,fight:0,day:0};
  const ps=()=>T.pstats(),grade=s=>{const u=R.eq[s];if(u==null)return -1;const it=R.inv.find(i=>i.u===u);return it?T.itemDef(it.k).g:-1};
  const ri=()=>Math.min(9,Math.floor(Math.max(0,R.cleared)/10));
  const add=(n,k)=>{const g=T.addCoins(n);inc[k]+=g;if(phase==='main')regIO[ri()].in+=g;if(phase==='main'&&(k==='learnFirst'||k==='learnRep'||k==='guildLearn'))regIO[ri()].learn+=g};
  const spendC=(n,k)=>{if(S.coins<n)return false;S.coins-=n;spend[k]+=n;if(phase==='main')regIO[ri()].out+=n;return true};
  const giveM=o=>{for(const k in o)mats.got[k]=(mats.got[k]||0)+o[k]};
  const ctx={S,itemDef:T.itemDef,spendCoins:n=>spendC(n,'craft'),unlockPet:id=>PET.unlock(R,id)};
  function guildDay(){// 실제 퀘스트 표: 어제 진행으로 받을 수 있는 보상을 다 받는다 (안 해도 벌칙 없음)
   const cat={d_mini3:'guildLearn',d_mem:'guildLearn',d_en:'guildLearn',d_sci:'guildLearn',d_kill3:'guildHunt',d_enh:'guildOther',d_pet:'guildOther',w_kinds:'guildLearn',w_stars:'guildLearn',w_det:'guildLearn',w_shp:'guildLearn',w_boss:'guildHunt',w_craft:'guildOther'};
   const qctx={S,addCoins:n=>{},petExp:n=>{if(petId)PET.addExp(R,petId,n)}};
   [...Q.DAILY,...Q.WEEKLY].forEach(q=>{const w=Q.WEEKLY.includes(q),s=Q.state(R,q,w);if(s.ok&&!s.got){const res=Q.claim(qctx,q.id,null);if(res.ok){if(q.rw.coins)add(q.rw.coins,cat[q.id]);if(q.rw.mats)giveM(q.rw.mats)}}})}
  function newDay(){
   if(day>0){guildDay();if(kills>=3)add(20,'quest');if(quick>=1)add(15,'quest');if(today>0&&cfg.mini>=3)add(15,'quest')}
   day++;today=0;kills=0;quick=0;let rep=0;dayEnh=0;dayStars=0;
   const dk=`d${day}`,wk=`w${Math.floor((day-1)/7)}`;if(R.guild.day!==dk){R.guild.day=dk;R.guild.d={}}if(R.guild.week!==wk){R.guild.week=wk;R.guild.w={};R.guild.kinds={}}
   for(let i=0;i<cfg.mini;i++){const g=GAMES[(minis++)%GAMES.length],stars=Math.max(0,Math.min(3,Math.round(TY.miniStars+(r()-.5))));rep+=stars*ECON.REP;R.hstar+=stars;dayStars+=stars;
    const nw=Math.min(learnPool-learnGot,TY.newStars*(1+r()*.4));if(nw>0){learnGot+=nw;add(Math.round(nw*ECON.ACH),'learnFirst')}
    Q.onLearn(R,g,stars);if(petId){const x=PET.addExp(R,petId,PET.learnExp(stars));if(x&&x.n)Q.bump(R,'petexp',x.n,'d');if(R.pets[petId].lv>=30&&!pet30)pet30={day,stage:R.cleared,minis}}}
   add(Math.min(ECON.REP_CAP,rep),'learnRep');
   // 펫: 열린 펫 중 처음 것과 함께 다님
   const env={learnGot:id=>id==='pet1'?learnGot>=25:id==='pet2'?learnGot>=330:learnGot>=450,totalStars:()=>learnGot,gamesDone:()=>Math.min(8,minis),killedKinds:()=>Object.keys(R.kills).length};
   PET.check(R,env);if(!petId){const k=Object.keys(R.pets)[0];if(k){petId=k;R.look.pet=k}}}
  function bestEq(){SLOT_ORDER.forEach(s=>{let best=null,bg=grade(s);R.inv.forEach(it=>{const d=T.itemDef(it.k);if(d.slot===s&&(s!=='weapon'||d.cls===cls)&&d.g>bg){bg=d.g;best=it}});if(best)R.eq[s]=best.u})}
  function buyGear(reserve){// 장비: 열린 등급 중 가장 좋은 것. 재료가 있으면 대장간이 더 싸다
   let did=false,bought=true;if(R.cleared>=100)bought=false; // 100단계 이후에는 창조 장비를 바로 만든다
   while(bought){bought=false;for(const s of SLOT_ORDER){const g0=grade(s);for(let g=8;g>g0;g--){if(R.cleared<T.GRADE_NEED[g])continue;
     const k=s==='weapon'?`weapon:${cls}:${g}`:`${s}:${g}`,d=T.itemDef(k),rc=g>=2?CRAFT.get('g:'+k):null;
     if(rc&&CRAFT.unlocked(R,rc)&&ECO.has(R,rc.mats)&&S.coins-rc.coins>=reserve){const before={...R.mats};const res=CRAFT.craft(ctx,rc.id,null);if(res.ok){for(const m in rc.mats)mats.used[m]=(mats.used[m]||0)+rc.mats[m];R.eq[s]=res.u;crafts.push({slot:s,g,stage:R.cleared+1,day});Q.bump(R,'craft',1,'w');bought=did=true;break}}
     if(g<=8&&S.coins-d.price>=reserve){spendC(d.price,'equip');const u=R.uid++;R.inv.push({u,k});R.eq[s]=u;buys.push({slot:s,g,stage:R.cleared+1,fight:fights,day});bought=did=true;break}}}}
   return did}
  function buyMat(k,n){// 지역 상점에서 재료 사기 (열린 상점 중 그 재료를 파는 곳)
   for(let i=9;i>=0;i--){if(!ECO.shopOpen(R,i))continue;const it=ECO.regionShop(i).find(x=>x.kind==='mat'&&x.id===k);if(it){if(!spendC(it.price*n,'mats'))return false;ECO.give(R,{[k]:n});giveM({[k]:n});return true}}return false}
  function enhance(budget){// 남는 코인으로 강화 (모자란 강화석·재료는 지역 상점에서)
   let left=budget;for(let pass=0;pass<4;pass++){for(const s of ENH_ORDER){const u=R.eq[s];if(u==null)continue;const it=R.inv.find(i=>i.u===u),d=T.itemDef(it.k),L=it.e|0;if(L>=15)continue;
     const c=ENH.cost(L,d.g);let extra=0;const miss=ECO.missing(R,c.mats);for(const m of miss){const sh=[...Array(10).keys()].reverse().find(i=>ECO.shopOpen(R,i)&&ECO.regionShop(i).some(x=>x.kind==='mat'&&x.id===m.k));if(sh==null){extra=1e12;break}extra+=ECO.regionShop(sh).find(x=>x.id===m.k).price*(m.n-m.have)}
     if(c.coins+extra>left||S.coins-(c.coins+extra)<200)continue;for(const m of miss)buyMat(m.k,m.n-m.have);
     const res=ENH.enhance({S,itemDef:T.itemDef,spendCoins:n=>spendC(n,'enh')},u,null);if(res.ok){left-=c.coins+extra;for(const m in c.mats)mats.used[m]=(mats.used[m]||0)+c.mats[m];enhLog.push({slot:s,to:res.to,stage:R.cleared,day});dayEnh++;Q.bump(R,'enh',1,'d');if(res.to>=15&&!enh15)enh15={day,stage:R.cleared}}}}}
  function town(){const p=ps();
   for(;;){const n=R.job+1;const q=cfg.jobReq[n];if(!q||R.lv<q.lv||R.cleared<q.st)break;R.job=n;jobs.push({tier:n,lv:R.lv,stage:R.cleared+1,fight:fights,day});
    const rw=cfg.jobRw[n];if(rw){add(rw.coins||0,'job');Object.entries(rw.pot||{}).forEach(([k,v])=>R.pot[k]=(R.pot[k]||0)+v);(rw.items||[]).forEach(k=>R.inv.push({u:R.uid++,k:k.replace('$',cls)}))}
    R.hp=Math.min(ps().maxHp,R.hp)}
   bestEq();
   if(R.hp<=0){if(S.coins>=10)spendC(10,'inn');R.hp=ps().maxHp}
   if(TY.noShop){if(TY.nudge&&R.hp<ps().maxHp*.4){if(S.coins>=10)spendC(10,'inn');R.hp=ps().maxHp}return}
   if(R.hp<ps().maxHp*.6){if(S.coins>=10)spendC(10,'inn');R.hp=ps().maxHp}
   if(R.cleared>=100&&cfg.enh)craftCreation();
   const did=buyGear(40);
   const pk=p.maxHp>=500?'l':p.maxHp>=200?'m':'s';while((R.pot[pk]||0)<3&&spendC(P[pk].price,'potion'))R.pot[pk]=(R.pot[pk]||0)+1;
   const next=M[R.cleared+1];if(next&&next.boss&&!(R.pot.def>0)&&S.coins>=P.def.price+40){spendC(P.def.price,'potion');R.pot.def=1}
   // 강화: 다음 장비 값만큼은 남겨 두고 남는 코인만 (장비를 산 날은 안 함)
   if(!did&&cfg.enh){const nextG=[0,1,2,3,4,5,6,7,8].find(g=>T.GRADE_NEED[g]>R.cleared);let keep=nextG!=null&&nextG<=8?T.PRICE[nextG]*2:0;
    if(R.cleared>=100&&SLOT_ORDER.some(s=>grade(s)<9))keep=16000; // 창조 장비 값은 남겨 둠
    if(S.coins-keep>300)enhance(S.coins-keep)}}
  function craftCreation(){for(const s of SLOT_ORDER){if(grade(s)>=9)continue;const k=s==='weapon'?`weapon:${cls}:9`:`${s}:9`,rc=CRAFT.get('g:'+k);
    // 창조 재료: 드래곤 재료는 지역 상점에서 살 수 있고, 전설의 정수는 전설의 몬스터·시련의 증표로
    const miss=ECO.missing(R,rc.mats).filter(m=>m.k!=='legend');let cost=0;for(const m of miss){const sh=[9,8,7,6,5,4,3,2,1,0].find(i=>ECO.shopOpen(R,i)&&ECO.regionShop(i).some(x=>x.kind==='mat'&&x.id===m.k));if(sh==null){cost=1e12;break}cost+=ECO.regionShop(sh).find(x=>x.id===m.k).price*(m.n-m.have)}
    if((R.mats.legend||0)<(rc.mats.legend||0)||S.coins<rc.coins+cost+300)continue;for(const m of miss)buyMat(m.k,m.n-m.have);
    const res=CRAFT.craft(ctx,rc.id,null);if(res.ok){for(const m in rc.mats)mats.used[m]=(mats.used[m]||0)+rc.mats[m];R.eq[s]=res.u;crafts.push({slot:s,g:9,stage:100,day});Q.bump(R,'craft',1,'w')}}
   if(!creation&&SLOT_ORDER.every(s=>grade(s)>=9))creation={day,post:postDays}}
  function drink(){const p=ps();if(TY.noShop||R.hp>=p.maxHp*.35)return false;
   for(const k of (R.hp<p.maxHp*.15?['full','l','m','s']:['l','m','s','full'])){if(R.pot[k]>0){R.pot[k]--;R.potUsed++;R.hp=Math.min(p.maxHp,R.hp+(P[k].full?p.maxHp:Math.round(P[k].heal*(1+p.pot/100))));return true}}return false}
  function fight(m,X,mode){R.hstar-=5;hunts++;fights++;today++;X.att++;if(phase==='main')regIO[ri()].fights++;
   const hp=m.hp[0]+Math.floor(r()*(m.hp[1]-m.hp[0]+1));let lo=m.hp[0],hi=m.hp[1],blo=lo,bhi=hi,tries=0,pot=0,dmgSum=0,cnt=0;
   if(m.boss&&R.pot.def>0&&!TY.noShop){R.pot.def--;R.defBuff=Math.min(9,(R.defBuff||0)+P.def.turns)}
   for(;;){if(drink())pot++;
    let g=TY.guess(blo,bhi,r);g=Math.max(m.hp[0],Math.min(m.hp[1],g));tries++;
    if(g===hp){const p=ps(),c=Math.round(m.coin*(1+p.bonus/100)),e=Math.round(m.exp*(1+p.expBonus/100)),sn=m.st,first=!mode&&R.cleared<sn;
     add(c,mode?'end':'hunt');T.giveExp(e);kills++;if(tries<=3)quick++;R.kills[sn]=(R.kills[sn]||0)+1;Q.bump(R,'kills',1,'d');if(m.boss)Q.bump(R,'boss',1,'w');
     if(!(mode&&mode.kind==='legend')){const before={...R.mats};LOOT.grant(R,sn,!!M[sn].boss,r);for(const k in R.mats){const d=R.mats[k]-(before[k]||0);if(d>0)giveM({[k]:d})}}
     if(mode){const before={...R.mats};const w=END.win({S,addCoins:n=>add(n,'end')},mode);for(const k in R.mats){const d=R.mats[k]-(before[k]||0);if(d>0)giveM({[k]:d})}}
     if(first){R.cleared=sn;X.lv=R.lv;X.fight=fights;X.day=day;coinAt[sn]=S.coins;
      const reg=T.regionOf(sn);if(m.boss&&sn===10){R.pot.full=(R.pot.full||0)+1;R.inv.push({u:R.uid++,k:'ring:2'})}
      else if(m.boss&&reg.reward){(reg.reward.items||[]).forEach(k=>R.inv.push({u:R.uid++,k}));Object.entries(reg.reward.pot||{}).forEach(([k,n])=>R.pot[k]=(R.pot[k]||0)+n);if(reg.reward.coins)add(reg.reward.coins,'boss')}}
     X.wins++;X.tries+=tries;X.dmg+=dmgSum;X.cnt+=cnt;X.pot+=pot;return true}
    if(g<hp){lo=Math.max(lo,g+1);if(r()>=TY.ignore)blo=Math.max(blo,g+1)}else{hi=Math.min(hi,g-1);if(r()>=TY.ignore)bhi=Math.min(bhi,g-1)}
    if(blo>bhi){blo=lo;bhi=hi}
    const p=ps(),ev=r()*100<p.eva,buff=R.defBuff>0,d=Math.max(1,m.atk-p.def-(buff?5:0));if(buff)R.defBuff--;cnt++;
    if(!ev){R.hp=Math.max(0,R.hp-d);dmgSum+=d;if(cls==='tao'&&R.hp>0)R.hp=Math.min(p.maxHp,R.hp+2+Math.floor(R.lv/3))}
    if(R.hp<=0){X.def++;X.dmg+=dmgSum;X.cnt+=cnt;X.pot+=pot;if(phase==='main')regIO[ri()].def++;R.hp=0;return false}}}
  while(R.cleared<100&&fights<cfg.maxFights){
   while(today>=cfg.perDay||day===0||R.hstar<5){newDay();today=Math.min(today,0)}
   town();
   const front=!(farm>0&&R.cleared>0),sn=front?R.cleared+1:R.cleared;if(!front)farm--;
   const won=fight(M[sn],st[sn]);
   if(front){if(won)fail=0;else if(++fail>=2){farm=cfg.farm;fail=0}if(st[sn].att>cfg.stuck&&!won){stuck=sn;break}}}
  if(R.cleared<100&&!stuck)stuck=R.cleared+1;
  const main={fights,days:day,coins:S.coins,lv:R.lv,hunts,minis};
  // 100단계 이후: 전설의 몬스터 → 시련의 탑 → 보스 러시, 창조 장비 제작·강화 (cfg.postDays일까지)
  const post={fights:0,def:0,tower:0,rush:0,legend:0,days:0},X0={att:0,def:0,tries:0,wins:0,dmg:0,cnt:0,pot:0};
  if(R.cleared>=100&&cfg.postDays){phase='post';const d0=day;let fails=0;
   while(day-d0<cfg.postDays&&fights<cfg.maxFights+6000){while(today>=cfg.perDay||R.hstar<5){newDay();postDays=day-d0}town();const E=R.end;
    let mode;const li=END.BOSSES.findIndex((_,i)=>!E.legend[i]);if(li>=0)mode={kind:'legend',i:li};else if(E.tower.best<50&&fails<6)mode={kind:'tower',f:E.tower.best+1};else mode={kind:'rush',i:E.rush.i};
    const m=END.monster(mode,M);const won=fight(m,X0,mode);post.fights++;if(!won){post.def++;fails++}else fails=Math.max(0,fails-1);
    if(won)post[mode.kind]++;if(mode.kind!=='tower'&&won&&fails>=6)fails=0;}
   post.days=day-d0;post.tower=R.end.tower.best;post.rushClears=R.end.rush.clears;post.legend=Object.keys(R.end.legend).length;post.coins=S.coins}
  const eqG=SLOT_ORDER.map(s=>grade(s)),eqE=SLOT_ORDER.map(s=>{const u=R.eq[s];const it=R.inv.find(i=>i.u===u);return it?it.e|0:0});
  return {cls,type,seed,hunts:main.hunts,minis:main.minis,cleared:R.cleared,lv:R.lv,job:R.job,fights:main.fights,days:main.days,coins:main.coins,inc,spend,st:st.slice(1),buys,crafts,jobs,stuck,learnPool,learnGot:Math.round(learnGot),potUsed:R.potUsed,
   regIO,coinAt,enhN:enhLog.length,enhAt100:enhLog.filter(e=>e.stage<=100&&e.day<=main.days).length,pet:{id:petId,lv:petId?R.pets[petId].lv:0,pet30},enh15,creation,mats,post,postAtt:X0,eqG,eqE,
   final:(()=>{const p=ps();return {maxHp:p.maxHp,def:p.def,eva:p.eva}})()};
 }
 const out=[];for(const cls of cfg.classes)for(const type of cfg.types)for(let s=1;s<=cfg.seeds;s++)out.push(run(cls,type,s*7919+cls.length*31+type.length));
 return out;
}

const CFG={classes:['sword','mage','tao','archer'],types:['efficient','normal','beginner','careless','nudged'],seeds:SEEDS,perDay:15,mini:+arg('--mini',8),farm:4,stuck:60,maxFights:4000,enh:true,postDays:+arg('--post',60)};
async function simulate(port,cfg){const b=await chromium.launch();try{const p=await b.newPage();await p.goto(`http://127.0.0.1:${port}/index.html#bptest`);await p.waitForFunction(()=>window.__bpT&&window.LEARN&&LEARN.games&&Object.keys(LEARN.games).length===8);
 const jr=await p.evaluate(()=>({req:__bpT.JOB_REQ,rw:__bpT.JOB_REWARD,mats:Object.fromEntries(Object.entries(BP_ITEMS.MATS).map(([k,v])=>[k,v.n]))}));cfg=Object.assign({},cfg,{jobReq:jr.req,jobRw:jr.rw});
 return {cfg,mats:jr.mats,res:await p.evaluate(SIM,cfg)}}finally{await b.close()}}
module.exports={simulate,CFG};

if(require.main===module)(async()=>{const port=8797,srv=await serve(port);let R;try{R=await simulate(port,CFG)}finally{srv.kill()}
 global.BP_MATS=R.mats;
 const {res,cfg}=R,mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length),f1=x=>Math.round(x*10)/10,f0=x=>Math.round(x);
 const grp=(fn)=>{const o={};res.forEach(x=>{const k=fn(x);(o[k]=o[k]||[]).push(x)});return o};
 const byCT=grp(x=>x.cls+'|'+x.type);
 const CN={sword:'검사',mage:'마법사',tao:'도사',archer:'궁수'},TN={efficient:'효율적',normal:'일반',beginner:'초보(오답 반복)',careless:'무관심(상점·여관·물약 안 씀)',nudged:'무관심 + 체력 낮음 안내 따름'};
 const regions=[[1,10],[11,20],[21,30],[31,40],[41,50],[51,60],[61,70],[71,80],[81,90],[91,100]];
 let md=`# RPG 밸런스 시뮬레이션\n\n> **자동 시뮬레이션 결과예요. 실제 어린이 대상 사용성 검사 결과가 아니에요.** 실제 아이들은 쉬는 시간, 실수, 흥미에 따라 크게 달라요.\n\n`+
 `- 실행: \`node tools/sim-balance.js\` (실제 앱의 데이터·공식을 그대로 씀, ${new Date().toISOString().slice(0,10)})\n- 직업 4개 × 플레이어 유형 5개 × 시드 ${cfg.seeds}개 = ${res.length}번, 새 캐릭터로 1단계부터 시작 (저장값을 억지로 바꾸지 않음)\n`+
 `- 하루 = 학습 미니게임 ${cfg.mini}판(받은 별이 모험 별로 쌓임) + 모험 별이 있는 만큼 사냥(1번에 별 5개, 하루 최대 ${cfg.perDay}번). 100단계 뒤에는 ${cfg.postDays}일 더 끝판 콘텐츠를 함. 진 단계를 2번 연속 지면 바로 앞 단계를 ${cfg.farm}번 사냥(레벨·코인 모으기)\n`+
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
 md+=`\n## 장비를 처음 얻은 단계 (일반 유형 평균, 상점 구매 또는 대장간 제작)\n\n| 부위 | ${['일반','고급','희귀','영웅','전설','신화','고대','천상','초월','창조'].join(' | ')} |\n|---|---|---|---|---|---|---|---|---|---|---|\n`;
 ['weapon','armor','shield','helm','boots','gloves','neck','ring'].forEach(s=>{md+=`| ${s} | `+[0,1,2,3,4,5,6,7,8,9].map(g=>{const v=res.filter(x=>x.type==='normal').map(x=>[...x.buys,...x.crafts].filter(b=>b.slot===s&&b.g>=g).sort((p,q)=>p.stage-q.stage)[0]).filter(Boolean).map(b=>b.stage);return v.length?(f0(mean(v))>100?'100+':f0(mean(v))+'단계'):'-'}).join(' | ')+' |\n'});
md+=`\n## 전직 시점 (평균: 레벨 / 그때 도전 중인 단계 / 날짜)\n\n| 직업 | 유형 | ${[1,2,3,4,5].map(n=>n+'차').join(' | ')} |\n|---|---|---|---|---|---|---|\n`;
 Object.entries(byCT).forEach(([k,a])=>{const [c,t]=k.split('|');md+=`| ${CN[c]} | ${TN[t]} | `+[1,2,3,4,5].map(n=>{const j=a.map(x=>x.jobs.find(q=>q.tier===n)).filter(Boolean);return j.length?`Lv${f0(mean(j.map(q=>q.lv)))} / ${f0(mean(j.map(q=>q.stage)))}단계 / ${f0(mean(j.map(q=>q.day)))}일${j.length<a.length?` (${j.length}/${a.length}명)`:''}`:'못 함'}).join(' | ')+' |\n'});
 {const N=res.filter(x=>x.type==='normal'),I=k=>f0(mean(N.map(x=>x.inc[k]))),Sp=k=>f0(mean(N.map(x=>x.spend[k])));
  const hunt=mean(N.map(x=>x.inc.hunt+x.inc.boss)),lrnOld=mean(N.map(x=>x.inc.learnFirst+x.inc.learnRep)),lrn=lrnOld+mean(N.map(x=>x.inc.guildLearn));
  md+=`\n## 코인 흐름 (일반 유형 평균, 100단계까지 + 100단계 뒤 ${cfg.postDays}일)\n\n| 들어온 코인 | 평균 | | 쓴 코인 | 평균 |\n|---|---|---|---|---|\n| 사냥 | ${I('hunt')} | | 장비 구매 | ${Sp('equip')} |\n| 보스 보너스 | ${I('boss')} | | 대장간 제작 | ${Sp('craft')} |\n| 학습 첫 달성 | ${I('learnFirst')} | | 강화 | ${Sp('enh')} |\n| 학습 놀이 보상 | ${I('learnRep')} | | 지역 상점 재료 | ${Sp('mats')} |\n| 길드 퀘스트(학습) | ${I('guildLearn')} | | 물약 | ${Sp('potion')} |\n| 길드 퀘스트(사냥) | ${I('guildHunt')} | | 여관 | ${Sp('inn')} |\n| 길드 퀘스트(강화·펫) | ${I('guildOther')} | | | |\n| 오늘의 퀘스트(기존) | ${I('quest')} | | | |\n| 전직 보상 | ${I('job')} | | | |\n| 100단계 뒤 끝판 | ${I('end')} | | | |\n\n`+
  `- 100단계까지 학습으로 번 코인 : 사냥으로 번 코인 = **${f0(lrn/(lrn+hunt)*100)} : ${f0(hunt/(lrn+hunt)*100)}** (길드 학습 퀘스트 포함). 길드 퀘스트를 빼면 ${f0(lrnOld/(lrnOld+hunt)*100)} : ${f0(hunt/(lrnOld+hunt)*100)}.\n`+
  `- 100단계까지 사냥 ${f0(mean(N.map(x=>x.hunts)))}번에 모험 별 ${f0(mean(N.map(x=>x.hunts))*5)}개, 미니게임 ${f0(mean(N.map(x=>x.minis)))}판 (${f0(mean(N.map(x=>x.days)))}일 × ${cfg.mini}판). 학습 별 전체 ${N[0].learnPool}개 중 평균 ${f0(mean(N.map(x=>x.learnGot)))}개.\n\n`;
  md+=`### 지역별 코인 (일반 유형 평균: 그 지역을 깨는 동안 들어온 / 쓴 코인, 학습 몫)\n\n| 지역 | 들어옴 | 씀 | 남김 | 학습에서 | 전투 수 | 패배 |\n|---|---|---|---|---|---|---|\n`;
  for(let i=0;i<10;i++){const g=k=>mean(N.map(x=>x.regIO[i][k]));md+=`| ${i+1} | ${f0(g('in'))} | ${f0(g('out'))} | ${f0(g('in')-g('out'))} | ${f0(g('learn')/Math.max(1,g('in'))*100)}% | ${f1(g('fights'))} | ${f1(g('def'))} |\n`}
  md+=`\n### 단계를 처음 깼을 때 가진 코인 (일반 유형 평균)\n\n| 단계 | ${[10,20,30,40,50,60,70,73,80,90,100].join(' | ')} |\n|---|${'---|'.repeat(11)}\n| 코인 | ${[10,20,30,40,50,60,70,73,80,90,100].map(s=>f0(mean(N.map(x=>x.coinAt[s]||0)))).join(' | ')} |\n\n`+
   `73단계 이후에도 천상(70)·초월(90) 장비, 대장간 제작, 강화로 코인을 계속 써서, 예전처럼 "살 것이 없어 쌓이는" 일이 없어요.\n\n`;
  md+=`## 재료 흐름 (일반 유형 평균, 끝판 포함)\n\n| 재료 | 얻음 | 씀 |\n|---|---|---|\n`+Object.keys(BP_MATS).map(k=>`| ${BP_MATS[k]} | ${f0(mean(N.map(x=>x.mats.got[k]||0)))} | ${f0(mean(N.map(x=>x.mats.used[k]||0)))} |`).join('\n')+'\n\n';
  md+=`## 강화·제작·펫·끝판 (유형별 평균)\n\n| 직업 | 유형 | 100단계까지 강화 횟수 | 제작 횟수 | 첫 +15 (100단계 뒤 날) | 창조 8부위 완성 (100단계 뒤 날) | 펫 Lv30 (날 / 미니게임 판) | 끝판 전투 | 끝판 패배율 | 시련의 탑 | 보스 러시 완주 | 전설 처치 | 끝 코인 |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
  Object.entries(byCT).forEach(([k,a])=>{const [c,t]=k.split('|');const m2=(f)=>{const v=a.map(f).filter(v=>v!=null);return v.length?f0(mean(v))+(v.length<a.length?` (${v.length}/${a.length}명)`:''):'못 함'};
   md+=`| ${CN[c]} | ${TN[t]} | ${m2(x=>x.enhAt100)} | ${m2(x=>x.crafts.length)} | ${m2(x=>x.enh15?x.enh15.day-x.days:null)} | ${m2(x=>x.creation?x.creation.day-x.days:null)} | ${m2(x=>x.pet.pet30?x.pet.pet30.day:null)} / ${m2(x=>x.pet.pet30?x.pet.pet30.minis:null)} | ${m2(x=>x.post.fights)} | ${f1(mean(a.map(x=>x.post.def/Math.max(1,x.post.fights)))*100)}% | ${m2(x=>x.post.tower)}층 | ${m2(x=>x.post.rushClears)} | ${m2(x=>x.post.legend)} | ${m2(x=>x.post.coins)} |\n`});}
 fs.writeFileSync(OUT,md);if(args.includes('--data'))fs.writeFileSync(OUT.replace(/\.md$/,'-data.json'),JSON.stringify(res.map(x=>({...x,st:x.st.map(s=>[s.att,s.def,s.wins,s.tries,s.dmg,s.cnt,s.pot,s.lv,s.fight])}))));
 console.log(md.split('\n').slice(0,30).join('\n'));
})().catch(e=>{console.error(e);process.exit(1)});
