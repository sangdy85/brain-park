// 4차 EP1 시험 마스터 밸런스 시뮬레이션 (지시서 5·6절). CI 단계 아님. 원본 JSON 을 실행 중에만 읽는다 (저장소에 수치 없음).
//   EP1_JSON=/경로/brainpark_ep1_monster_balance_v2.json node tests/rpg2-ep1-sim.js [반복=4] [전투 수=500] > out.json
// 자동 확률 시뮬레이션이다: 미니게임은 성공 확률, 방어는 단계 분포로 뽑는다 (실제 미니게임 입력 검사는 tests/rpg2-lab-play-ui.test.js 가 따로 본다).
// 실제 시험 환경 코드 그대로 (lab.js startBattle·act·kingdom·equip, 엔진 전투·피해·방어 뺄셈, minHit1:false, 0 피해 허용, 승리 회복 10%, 레벨업 100%).
// 후보로 둔 것 (원본·확정 정책 없음): 지역 진행(레벨이 지역 최저 몬스터 Lv 이상이면 그 지역), 지역 사냥 5전투·보스 도전 모양, 드롭률(엔진 같은 급),
//   장비 출처 대응, 기본 스킬 4종 시작(v2 모델 가정), 몬스터 방어력 미적용(지금 엔진), 전직 없음.
'use strict';
const path=require('path'),fs=require('fs');const R=p=>require(path.join(__dirname,'../rpg2',p));
const LAB=R('lab.js'),LM=R('lab-master.js'),RNG=R('rng.js'),D=R('data.js'),ST=R('store.js'),GR=R('growth.js'),EQ=R('equip.js'),EG=R('equip-gen.js'),SG=R('super-gauge.js'),KD=R('lab-kingdom.js');
const SRC=process.env.EP1_JSON;if(!SRC||!fs.existsSync(SRC)){console.error('EP1_JSON 경로가 필요해요 (원본은 저장소에 없음)');process.exit(2)}
const BM=LM.build(JSON.parse(fs.readFileSync(SRC,'utf8')));if(!BM.ok){console.error(BM.err);process.exit(2)}const M=BM.master;LM.install(M,D);
/* 5차 마무리: FX=1 이면 원본 효과 묶음(V12_SRC·V3_SRC, MYTHIC_SRC 있으면 신화 최대 굴림 장착)을 시험 전투에 넣는다 (lab-fxlink).
   경로 후보: 각 단계 첫 직업(전직 부모 관계가 원본에 없어 고정 가정). 레벨이 그 단계 레벨 이상이면 묶음에 넣고, 특수는 쓸 수 있을 때마다 쓴다. */
const FXON=process.env.FX==='1';let FXC=null,FXP=null,FXMY=null,FXR=null;const F2=R('lab-fx2.js'),F3=R('lab-fx3.js'),V12=R('lab-v12.js');
let FXV3=null;if(FXON){FXV3=(JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8')).policy||null);FXC=V12.convert(JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8')));FXP=F3.policyFromV3(JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8')));if(process.env.MYTHIC_SRC){FXMY=JSON.parse(fs.readFileSync(process.env.MYTHIC_SRC,'utf8'));FXR=F3.mythicRules(FXMY)}}
function fxPack(cls,lv){if(!FXON)return null;const J=FXC.jobs[cls];const STL=[0,15,30,45];const path=[1,2,3].filter(st=>lv>=STL[st]).map(st=>J.stages[st][0]);const groups=[];
 for(const x of FXC.specials.concat(FXC.passives))if(x.cls===cls&&path.includes(x.job)){const c=F2.classify(x.text);groups.push({id:'v12:'+x.id,kind:x.kind,effects:c.effects,unsupported:c.unsupported,status:c.status,life:x.kind==='special'?{dur:x.dur||3,cd:x.cd||3,maxStack:1}:null})}
 for(const g of F3.superGroups(FXC))if(g.cls===cls&&path.includes(g.job))groups.push(g);
 if(FXMY)for(const [slot,list] of Object.entries(FXMY.slots)){const c=list[0];const inst={slot,id:c.id,value:c.value_range[1],p:c.proc_chance_range?c.proc_chance_range[1]:null,policyVer:FXMY.version,uid:'sim-'+c.id};groups.push(F3.mythicGroup(FXMY,inst,inst.uid))}
 if(REC!=='keep'){const rr=FXV3&&FXV3.equipment_roll_pct_range||[1,5];const mid=Math.round((rr[0]+rr[1])/2);groups.push({id:'eq-regen',kind:'equip',uid:'sim-eq',effects:[{type:'winRegen',res:'hp',rollPct:mid,budget:'passive'},{type:'winRegen',res:'mp',rollPct:mid,budget:'passive'}]})}
 return {name:'sim:'+cls+':'+path.join('>'),groups,policy:FXP,rules:FXR}}
/* 6차: 비교 선택 (시험). GEAR 에 rare·epic·legendary = 그 등급 한 벌을 5레벨마다 다시 지급(드롭은 판매).
   SUPER_AT: 'lab'(기본, Lv1 부터) | 'none' | 숫자(그 레벨부터 초필살기 사용). POTCAP: 사냥당 물약 1·2·3. REC: keep | both(FX 장부 병행) | v3(기존 10% 대신 장부만).
   FX 묶음에 장비 승리 회복(winRegen, 회복 v3 의 장비 롤 범위 가운데 값, 2칸) 을 넣는다 (REC both·v3) */
const SUPER_AT=process.env.SUPER_AT||'lab',POTCAP=+process.env.POTCAP||null,REC=process.env.REC||'keep';
const REP=+process.argv[2]||4,BATTLES=+process.argv[3]||500,CH_TRIALS=+process.argv[4]||120;
function mkLs(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const TIERS=['fail','slight','normal','good','great','evade'];const DEFW={beginner:[35,25,20,15,5,0],qa:[15,15,25,20,15,10],skilled:[5,10,20,30,20,15]};   // 3차 시뮬레이션과 같은 방어 숙련도 분포
/* 10차: DEFSIGMA=<ms> 이면 방어 단계를 고정 분포 대신 실제 게이지(몬스터 레벨별 속도·구간)에서 뽑는다: 가운데 지나는 순간을 노리고 누르는 시각 오차 ~ 정규분포(σ ms) */
const DEFSIGMA=process.env.DEFSIGMA?+process.env.DEFSIGMA:null,DEFM=require(path.join(__dirname,'../rpg2/defense.js'));
const gaussR=r=>{let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r())};
function gaugeTier(r,lv){const g=DEFM.gaugeFor(lv,LAB.cfg());if(!g)return 'fail';const t=250/g.cps+gaussR(r)*DEFSIGMA;return t<0||t>=g.windowMs?'fail':DEFM.judge(DEFM.pointerPos(t,g.cps),g)}
const pickTier=(r,w)=>{let x=r()*100;for(let i=0;i<6;i++){x-=w[i];if(x<0)return TIERS[i]}return TIERS[5]};
const GRADE_RANK={common:0,uncommon:1,rare:2,epic:3,legendary:4,mythic:5};
const GEAR={progressive:{n:'점진 (나으면 착용)',ok:()=>true},common:{n:'일반만 착용',ok:it=>it.grade==='common'},none:{n:'장비 없음 (전부 판매)',ok:()=>false},rare:{n:'희귀 한 벌',ok:()=>false,set:'rare'},epic:{n:'영웅 한 벌',ok:()=>false,set:'epic'},legendary:{n:'전설 한 벌',ok:()=>false,set:'legendary'}};
const score=c=>c?(c.weaponAtk||0)*3+(c.def||0)*3+(c.maxHp||0)*0.2+(c.maxMp||0)*0.1+(c.glovesAtkPending||0)*2:0;
function seedMath(s){const r=RNG.seeded(s);Math.random=r;return r}
const h32=s=>s.split('').reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7)||1;
const regionFor=(lv,kills)=>{const op=LM.unlocked(M,kills);let best=M.regions[0];for(const r of M.regions)if(op.includes(r.id)&&lv>=r.lv[0])best=r;return best};   // 해금 시험 정책 P2 + 레벨
const bossOf=r=>r.mons.map(id=>M.monsters[id]).find(m=>m.rank==='군단장'||m.rank==='최종 보스')||null;
const openNext=(kills)=>LM.unlocked(M,kills).length;

async function fightOne(L,r,succ,m,defw){defw=defw||DEFW.qa;let res=null;
 for(let k=0;k<400;k++){const v=LAB.battleView(L);if(v.rec.end){res=v.rec.end;break}const d=LAB.read(L);
  if(v.B.phase==='player'){let out;const hpB=v.B.player.hp;if(v.rec.fx3)for(const g of v.rec.fx3.groups)if(g.kind==='special'){const u=await LAB.act(L,{kind:'fx3',id:g.id},v.n,v.rec.bid);if(m&&u.ok)m.fxUsed=(m.fxUsed|0)+1}
   if(SG.canUse2(d.sg)&&(SUPER_AT==='lab'||(SUPER_AT!=='none'&&GR.levelOf(d)>=+SUPER_AT))){out=await LAB.act(L,{kind:'super',mg:r()<succ?'success':'fail'},v.n,v.rec.bid);if(m)m.super++}
   else{if(m&&v.rec.skills.some(id=>id!==LAB.superId(d.cls)&&v.B.canUse(id).why==='mana'))m.manaBlocked=(m.manaBlocked|0)+1;const ids=v.rec.skills.filter(id=>id!==LAB.superId(d.cls)&&v.B.canUse(id).ok);const by=c=>ids.find(id=>D.SKILL[id].cat===c);const sid=STRAT==='sub'?(by('sub')||ids[0]):STRAT==='ult'?(by('ult')||by('sub')||ids[0]):STRAT==='low'?(by('sub')||by('main')||by('power')||by('ult')||ids[0]):(by('ult')||by('power')||by('main')||by('sub')||ids[0]);
    const mg=r()<succ?'success':'fail';if(m){m.mgN=(m.mgN|0)+1;if(mg==='fail')m.mgFail=(m.mgFail|0)+1;(m.cat=m.cat||{})[D.SKILL[sid]?D.SKILL[sid].cat:'?']=((m.cat||{})[D.SKILL[sid]?D.SKILL[sid].cat:'?']|0)+1}out=await LAB.act(L,{kind:'atk',skill:sid,mg},v.n,v.rec.bid)}
   if(m&&out&&out.ok){for(const p of out.pays||[])m.goldHunt+=p.gold|0;if(out.phase==='win'){const hp2=LAB.read(L).hp|0;m.heal.win+=Math.max(0,hp2-hpB)}}}
  else await LAB.act(L,{kind:'def',tier:DEFSIGMA?gaugeTier(r,GLVCAP&&d.labHunt&&d.labHunt.mode==='chapter'&&d.labHunt.ch===24?Math.min(GLVCAP,v.B.attackLevel()):v.B.attackLevel()):pickTier(r,defw)},v.n,v.rec.bid)}
 if(m){const v=LAB.battleView(L);if(v&&v.B){m.lastMonLeft=v.B.mons.reduce((a,q)=>a+Math.max(0,q.hp),0)/Math.max(1,v.B.mons.reduce((a,q)=>a+(q.maxHp||q.hp),0));m.lastTurns=v.B.turn;for(const l of v.B.log){if(l.t==='mon'){m.hpLost+=l.dmg|0;m.monHits++;if((l.dmg|0)===0)m.monZero++}if(l.t==='atk'&&l.hits)for(const h of l.hits){if(h.miss)continue;m.atkHits++;if((h.applied==null?h.dmg:h.applied)===0)m.atkZero++}if(l.t==='atk'&&l.mp)m.mpSpent+=l.mp.spent|0}m.turns+=v.B.turn}}
 return res||'timeout'}
async function handleLoot(L,cls,gear,opened,m){let d=LAB.read(L);
 for(const x of d.drops||[]){if(!x||!x.bid||opened.has(x.bid))continue;opened.add(x.bid);const g=LAB.genBox(x,x.bid,cls,L.opts);if(!g.ok){m.boxFail++;continue}m.boxes++;m.grades[g.item.grade]=(m.grades[g.item.grade]||0)+1;
  const reg=M.monsters[x.from]?M.monsters[x.from].region:'?';(m.boxByReg[reg]=m.boxByReg[reg]||{});m.boxByReg[reg][g.item.grade]=(m.boxByReg[reg][g.item.grade]||0)+1;
  await L.SAVE.tx('sim-box',dd=>{if(!dd.bag.some(y=>y&&y.uid===g.item.uid))dd.bag.push(g.item);return {ok:true}})}
 d=LAB.read(L);const worn=()=>new Set(Object.values(LAB.read(L).eq||{}).filter(v=>typeof v==='string'));
 for(const it of d.bag.filter(x=>x&&x.uid)){if(worn().has(it.uid))continue;const dd=LAB.read(L);let wear=false;
  if(GEAR[gear].ok(it)&&EQ.canEquip(dd,it.uid,{allowTest:true}).ok){const c=EQ.compare(dd,it.uid,LAB.cfg());wear=score(c)>0}
  if(wear){const old=dd.eq[it.slot];const e=await LAB.equip(L,it.uid);if(e.ok){m.equips++;if(typeof old==='string')await sell(L,old,m)}}
  else if(!EQ.canEquip(dd,it.uid,{allowTest:true}).ok&&GEAR[gear].ok(it)&&it.lv>GR.levelOf(dd)){/* 레벨 부족: 보관 */m.kept++}
  else await sell(L,it.uid,m)}}
async function sell(L,uid,m){const it=EQ.findItem(LAB.read(L),uid);if(!it)return;const p=LAB.price(it);if(p==null)return;
 await L.SAVE.tx('sim-sell',x=>{x.bag=x.bag.filter(y=>!(y&&y.uid===uid));x.gold+=p;KD.log(x,{id:'sell:'+uid,kind:'sell',amount:p});return {ok:true}});m.goldSell+=p;m.sold++}

/* A. 진행 시뮬레이션: Lv1 부터 지역 진행 후보대로 사냥, 보스 Lv 이상이면 보스 도전 */
/* 5차: 물약·상점·건설 (시험 후보 값). POT=1 이면 왕국에서 체력 물약을 3개까지 사 두고 전투 뒤 HP 40% 미만이면 사용 (사냥당 3번, 전투 중 아님).
   SHOP=1 이면 시장이 있을 때 일반 장비 상점에서 착용 부위가 비었거나 레벨이 5 이상 낮으면 구매. BUILD=1 이면 왕국 방문 때 가장 싼 다음 건설 (후보 A 비용) */
const SN=L=>({n:LAB.read(L).labShopN|0});let RQ=0;const rq=()=>'s'+(++RQ);
async function kingdomShop(L,m,o){let d=LAB.read(L);
 if(o.build){for(let k=0;k<3;k++){d=LAB.read(L);const c=KD.CANDIDATES.map(b=>({id:b.id,cost:KD.costOf(d.kingdom,b.id,KD.planOf(d))})).filter(x=>x.cost!=null).sort((a,b)=>a.cost-b.cost)[0];if(!c||(d.gold|0)<c.cost)break;
  const r=await LAB.build(L,c.id,rq());if(!r.ok)break;m.goldBuild+=c.cost;m.builds++;if(KD.CANDIDATES.every(b=>KD.costOf(LAB.read(L).kingdom,b.id,'A')==null)&&m.allBuiltAt==null)m.allBuiltAt=m.battles}}
 if(o.pot){d=LAB.read(L);/* 2026-12-15 등급별 물약 상점: 하급 체력 물약 낱개로 3개까지 */for(let k=(d.labPotions&&d.labPotions['hp-t1'])|0;k<3;k++){const o=R('lab-shop.js').offersFor(LAB.read(L),'hp-t1')[0];const r=await LAB.buyBundle(L,o.id,rq(),SN(L));if(!r.ok)break;m.goldPotion+=o.gold;m.potBought+=1}
  if(MPPOT){d=LAB.read(L);for(let k=(d.labPotions&&d.labPotions['mp-t1'])|0;k<2;k++){const o=R('lab-shop.js').offersFor(LAB.read(L),'mp-t1')[0];const r=await LAB.buyBundle(L,o.id,rq(),SN(L));if(!r.ok)break;m.goldPotion+=o.gold;m.potBought+=1;m.mpBought=(m.mpBought|0)+1}}}
 if(o.shop){d=LAB.read(L);if(KD.levelOf(d.kingdom,'market')>=1){const lv=GR.levelOf(d);for(const it of LAB.shopStock(L)){const cur=d.eq[it.slot];const ci=typeof cur==='string'?EQ.findItem(LAB.read(L),cur):null;
   if((ci&&ci.lv>lv-5)||(d.gold|0)<it.shopPrice*3)continue;const r=await LAB.buyItem(L,it.slot,rq(),Object.assign(SN(L),{item:it.uid}));if(r.ok){m.goldShop+=r.price;m.shopBought++;const e=await LAB.equip(L,r.uid);if(e.ok&&typeof cur==='string')await sell(L,cur,m)}}}}}
/* 10차: MPPOT=1 이면 마나 물약도 사 두고(2개) 전투 뒤 MP 30% 미만이면 사용. POTSPLIT=h,m 이면 HP·MP 따로 한도 (labOpts.potSplit) */
const KDCOST=process.env.KDCOST||null,GLVCAP=process.env.GLVCAP?+process.env.GLVCAP:null,STRAT=process.env.STRAT||'prio',MPPOT=process.env.MPPOT==='1',POTSPLIT=process.env.POTSPLIT?process.env.POTSPLIT.split(',').map(Number):null;
async function afterBattlePotion(L,m,o){if(!o.pot)return;let d=LAB.read(L);const mh=ST.maxHp(d);if((d.hp==null?mh:d.hp)<mh*0.4&&((d.labPotions||{})['hp-t1']|0)>0){const r=await LAB.usePotion(L,'hp-t1',rq(),SN(L));if(r.ok){m.potUsed++;m.heal.pot+=Math.max(0,r.hp[1]-r.hp[0])}else m.potRefused=(m.potRefused|0)+1}
 if(MPPOT){d=LAB.read(L);const mm=ST.maxMp(d,LAB.cfg());if(mm&&(d.mp==null?mm:d.mp)<mm*0.3&&((d.labPotions||{})['mp-t1']|0)>0){const r=await LAB.usePotion(L,'mp-t1',rq(),SN(L));if(r.ok){m.potUsed++;m.mpUsed=(m.mpUsed|0)+1;m.heal.mp=(m.heal.mp|0)+Math.max(0,(r.mp[1]|0)-(r.mp[0]|0))}else m.potRefused=(m.potRefused|0)+1}}}
async function progress(cls,succ,gear,rep,def,o){def=def||'qa';o=o||{};const r=seedMath(h32([cls,succ,gear,rep,def].concat(o.pot||o.shop||o.build?[+!!o.pot,+!!o.shop,+!!o.build]:[]).join('|')));
 const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,M);await LAB.newChar(L,cls,{master:M.id,baseSet:true});
 if(POTCAP||REC==='v3')await L.SAVE.tx('sim-opts',d=>{d.labOpts=Object.assign({},d.labOpts||{},POTCAP?{potCap:POTCAP}:{},REC==='v3'?{recMode:'v3'}:{});return {ok:true}});
 let setAt=-1;const m={setFail:0,setSlots:0,heal:{win:0,pot:0},monHits:0,monZero:0,atkHits:0,atkZero:0,goldBuild:0,builds:0,allBuiltAt:null,goldPotion:0,potBought:0,potUsed:0,goldShop:0,shopBought:0,hpLost:0,mpSpent:0,turns:0,battles:0,wins:0,hunts:0,huntDeaths:0,kingdom:0,super:0,goldHunt:0,goldSell:0,sold:0,boxes:0,boxFail:0,kept:0,equips:0,grades:{},boxByReg:{},lvAt:{},regAt:{},reg:{},boss:{}};const opened=new Set();
 const bossDone=new Set();
 for(let b=0;b<BATTLES;b++){let d=LAB.read(L);const lv=GR.levelOf(d);
  if(!d.labHunt||d.labHunt.done){await LAB.kingdom(L);m.kingdom++;await kingdomShop(L,m,o);if(GEAR[gear].set&&Math.floor(lv/5)!==setAt){setAt=Math.floor(lv/5);const slv=Math.max(1,setAt*5),ok=EG.gradesFor(1,slv,LAB.LAB_POLICY)||['common'],ORD=['common','rare','epic','legendary'];const g=ORD.slice(0,ORD.indexOf(GEAR[gear].set)+1).reverse().find(x=>ok.includes(x));if(g!==GEAR[gear].set)m.setFail++;const its=gradeSet(cls,slv,g);(m.setGrades=m.setGrades||{})[slv]=g;m.setSlots=its.length;
    for(const it of its){await L.SAVE.tx('sim-set',dd=>{dd.bag.push(it);return {ok:true}});const dd=LAB.read(L);if(EQ.canEquip(dd,it.uid,{allowTest:true}).ok){const old=dd.eq[it.slot];const e=await LAB.equip(L,it.uid);if(e.ok){m.equips++;if(typeof old==='string')await sell(L,old,m)}}}}
   if(FXON){const pk=fxPack(cls,lv);if(pk&&pk.groups.length){const r=await LAB.setFxPack(L,pk);if(!r||r.ok===false)throw new Error('fx '+(r&&r.why))}}d=LAB.read(L);const reg=regionFor(lv,d.kills);const bo=bossOf(reg);
   // 아직 다음 지역이 잠겨 있고 이 지역 군단장 Lv 이상이면 보스 도전 (돌파), 아니면 지역 사냥
   const kind=bo&&!bossDone.has(bo.id)&&lv>=bo.lv-2?'boss':'region';const s=await LAB.setHunt(L,{region:reg.id,kind});if(!s.ok)throw new Error('hunt '+s.why);m.hunts++;if(m.regAt[reg.id]==null)m.regAt[reg.id]=m.battles}
  const s=await LAB.startBattle(L);if(!s.ok)throw new Error('start '+s.why);d=LAB.read(L);const rid=d.labHunt.region,kind=d.labHunt.kind;
  const res=await fightOne(L,r,succ,m,DEFW[def]);m.battles++;const R0=(m.reg[rid]=m.reg[rid]||{battles:0,wins:0,hunts:0,deaths:0});R0.battles++;
  if(kind==='boss'){const id=d.labBattle.spawn[0].id;const B0=(m.boss[id]=m.boss[id]||{tries:0,wins:0,lvFirstWin:null});B0.tries++;if(res==='win'){B0.wins++;bossDone.add(id);if(B0.lvFirstWin==null)B0.lvFirstWin=lv}}
  if(res==='win'){m.wins++;R0.wins++}else{m.huntDeaths++;R0.deaths++}
  await LAB.endBattle(L);await handleLoot(L,cls,gear,opened,m);await afterBattlePotion(L,m,o);
  const lv2=GR.levelOf(LAB.read(L));if(m.lvAt[lv2]==null)m.lvAt[lv2]=m.battles}
 const d=LAB.read(L);m.lvEnd=GR.levelOf(d);m.unlocked=LM.unlocked(M,d.kills).length;m.goldEnd=d.gold;m.worn={};for(const u of Object.values(d.eq||{}))if(typeof u==='string'){const it=EQ.findItem(d,u);if(it)m.worn[it.grade]=(m.worn[it.grade]||0)+1}const f=EQ.finalStats(d,LAB.cfg());m.final={weaponAtk:f.weaponAtk,def:f.def,maxHp:f.maxHp};return m}

/* B. 챕터 후보 측정: 챕터 시작 Lv·완전 회복, 레벨 겹치는 후보 지역의 사냥 전투를 챕터 전투 수만큼 연속 (사이 회복 없음, 승리 회복 10% 만).
   장비: 없음 / 그 레벨 일반 장비 한 벌 (직업 무기 + 방어구·장신구). 실제 챕터 편성이 아니라 후보 지역 전투로 잰 근사다. */
function gradeSet(cls,lv,grade){const out=[];for(const [slot] of D.EQUIP_SLOTS){const r=EG.generate({mv:1,slot,lv,grade,cls:/ring|necklace/.test(slot)?undefined:cls,playerCls:cls,seed:'gs:'+grade+':'+cls+':'+slot+':'+lv},LAB.LAB_POLICY);if(r.ok)out.push(r.item)}return out}
function commonSet(cls,lv){const out=[];for(const [slot] of D.EQUIP_SLOTS){const r=EG.generate({mv:1,slot,lv,grade:'common',cls:/ring|necklace/.test(slot)?undefined:cls,playerCls:cls,seed:'cs:'+cls+':'+slot+':'+lv},LAB.LAB_POLICY);if(r.ok)out.push(r.item)}return out}
async function chapterTrial(cls,ch,reg,gear,succ,seed){const r=seedMath(h32(seed));const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,M);await LAB.newChar(L,cls,{master:M.id,baseSet:true});
 await L.SAVE.tx('sim-lv',d=>{d.exp=GR.totalExpForLevel(ch.lv[0]);GR.syncLevel(d,LAB.cfg());if(gear==='common')for(const it of commonSet(cls,ch.lv[0]))d.bag.push(it);return {ok:true}});
 if(gear==='common'){for(const it of LAB.read(L).bag)await LAB.equip(L,it.uid)}
 await LAB.kingdom(L);
 const enc=LM.hunt(M,{region:reg,kind:'region'},r).encounters;const want=Math.max(1,ch.battles||1);const list=[];for(let i=0;i<want;i++)list.push(enc[Math.min(i,enc.length-1)]);
 // 마지막 전투가 보스 도전 후보: 챕터 전투 수가 5 이상이면 마지막을 중간 보스 전투로 (enc[4])
 await L.SAVE.tx('sim-hunt',d=>{d.labPick={region:reg,kind:'region'};d.labHunt={version:2,mode:'basic',id:'c',encounters:list,at:0,done:false,pending:[],lab:true,master:M.id,region:reg,kind:'region'};return {ok:true}});
 for(let i=0;i<want;i++){const s=await LAB.startBattle(L);if(!s.ok)return {ok:false,at:i,why:s.why};const res=await fightOne(L,r,succ,null);if(res!=='win')return {ok:false,at:i};await LAB.endBattle(L)}
 return {ok:true}}

/* 7차 C. EP1 연속 플레이 (SIM_PART=campaign, PLAN_CSV=챕터 편성 CSV — 원본이 없으면 역산 후보). 강제 골드·레벨·HP 조정 없음.
   챕터를 순서대로: 승리하면 다음 전투, 지면 왕국(100% 회복)·상점·건설 뒤 같은 챕터 1전투부터. 같은 챕터 연속 3번 실패면 열린 지역에서 5전투 사냥 1번(자연 경험치·장비) 뒤 다시.
   물약은 전투 뒤(HP 40% 미만), 장비는 드롭·상점에서 나으면 착용(점진). 한 캐릭터 최대 BUDGET 전투. */
const PL=require('../rpg2/lab-plan.js'),CHM=require('../rpg2/lab-chapter.js');
/* 8차: JOBS=1 (V12_SRC·V3_SRC 필요) — 왕국에서 레벨이 되면 실제 전직 경로로 전직(lab advanceJob6: 경로 효과 자동 연결) → 새로 배운 스킬을 분류마다 장착. 갈림길은 rep 로 고름 (원본에 부모 관계 없음 → 추천 트리 후보) */
const JOBS=process.env.JOBS==='1';let JC=null,JP=null;if(JOBS){JC=V12.convert(JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8')));JP=F3.policyFromV3(JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8')))}
async function jobStep(L,rep,m){if(!L.jobs)return;let d=LAB.read(L);const T=L.jobs.tree;const path=(d.job&&d.job.src==='v12'&&d.job.path)||[];const last=path.length?T.find(n=>n.id===path[path.length-1]):null;
 const nx=T.filter(n=>n.base===d.cls&&n.tier===path.length+1&&(n.tier===1||!n.parent||n.parent===(last&&last.id))&&GR.levelOf(d)>=n.level);if(!nx.length)return;
 const pick=nx[rep%nx.length];const a=await LAB.advanceJob6(L,pick.id,[pick.quest&&pick.quest.id].filter(Boolean));if(!a||!a.ok){m.jobFail=(m.jobFail||0)+1;m.jobWhy=a&&a.why;return}
 (m.jobs=m.jobs||[]).push({tier:pick.tier,name:pick.name,lv:GR.levelOf(LAB.read(L)),fx:a.fx&&a.fx.ok?a.fx.groups:0,at:m.battles});
 d=LAB.read(L);const best={};for(const id of d.owned||[]){const k=D.SKILL[id];if(!k||k.cls!==d.cls||id===LAB.superId(d.cls))continue;best[k.cat]=id}   // 나중에 배운 것 = 뒤쪽
 for(const id of Object.values(best))if(!d.skills.includes(id)){const e=await LAB.equipSkill(L,id);if(e&&e.ok)m.skillEq=(m.skillEq|0)+1}}
/* 10차: TUNE=A..E (CH24 시험 정책), POTCAP=1·2·3, POTSPLIT=1 (HP·MP 따로 한도 비교), CAMP_GEAR=progressive|none|common|rare|epic|legendary|mythic(시험 비교 전용 지급), SEED_SALT 로 같은 시드 비교.
   시드는 (직업·성공률·방어·반복)만으로 정해져 후보(TUNE 등)가 달라도 같은 난수 흐름에서 출발한다. */
const TUNE=process.env.TUNE||null,CAMP_GEAR=process.env.CAMP_GEAR||'progressive';
async function campaign(cls,succ,def,rep,MC,budget){const r=seedMath(h32(['camp',cls,succ,def,rep].join('|')));const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,MC);await LAB.newChar(L,cls,{master:MC.id,baseSet:true});if(JOBS){const u=LAB.useJobs(L,JC,{});if(u.ok)L.jobs.policy=JP}
 if(TUNE||POTCAP||POTSPLIT||KDCOST)await L.SAVE.tx('sim-opts',d=>{d.labOpts=Object.assign({},d.labOpts||{},KDCOST?{kdCost:KDCOST}:{},TUNE?{ch24:TUNE}:{},POTCAP?{potCap:POTCAP}:{},POTSPLIT?{potSplit:{hp:POTSPLIT[0],mp:POTSPLIT[1]}}:{});return {ok:true}});let setAt=-1;
 const m={setFail:0,setSlots:0,heal:{win:0,pot:0},monHits:0,monZero:0,atkHits:0,atkZero:0,goldBuild:0,builds:0,allBuiltAt:null,goldPotion:0,potBought:0,potUsed:0,goldShop:0,shopBought:0,hpLost:0,mpSpent:0,turns:0,battles:0,wins:0,hunts:0,huntDeaths:0,kingdom:0,super:0,goldHunt:0,goldSell:0,sold:0,boxes:0,boxFail:0,kept:0,equips:0,grades:{},boxByReg:{},lvAt:{},regAt:{},reg:{},boss:{}};
 const opened=new Set(),O={pot:true,shop:true,build:true};const chs={};let grind=0,streak=0,stuck=null;
 while(m.battles<budget){let d=LAB.read(L);const P=CHM.planOf(MC);const S=d.labCh||CHM.newState();const nx=CHM.nextOf(S,P);if(!nx)break;
  const c=(chs[nx]=chs[nx]||{tries:0,fails:0,lvStart:GR.levelOf(d),battles:0,cleared:false,lvEnd:null,clearAt:null});
  if(streak>=3){/* 막힘: 열린 지역 사냥 5전투 */streak=0;await LAB.kingdom(L);m.kingdom++;await kingdomShop(L,m,O);const reg=regionFor(GR.levelOf(LAB.read(L)),LAB.read(L).kills);const s=await LAB.setHunt(L,{region:reg.id,kind:'region'});
   if(!s.ok){stuck='hunt '+s.why;break}for(let i=0;i<5&&m.battles<budget;i++){const st=await LAB.startBattle(L);if(!st.ok)break;const res=await fightOne(L,r,succ,m,DEFW[def]);m.battles++;grind++;if(res==='win')m.wins++;else m.huntDeaths++;await LAB.endBattle(L);await handleLoot(L,cls,'progressive',opened,m);await afterBattlePotion(L,m,O);if(res!=='win'){await LAB.kingdom(L);m.kingdom++;break}}
   await LAB.kingdom(L);m.kingdom++;continue}
  const sc=await LAB.startChapter(L,nx);if(!sc.ok){stuck='chapter '+nx+' '+sc.why;break}if(sc.nonBattle){c.cleared=true;c.clearAt=m.battles;continue}c.tries++;
  let lost=false;for(let i=0;i<99&&m.battles<budget;i++){d=LAB.read(L);if(!d.labHunt||d.labHunt.done||d.labHunt.mode!=='chapter')break;const st=await LAB.startBattle(L);if(!st.ok){stuck='start '+st.why;break}
   const s0={turns:m.turns,monHits:m.monHits,monZero:m.monZero,super:m.super,hpLost:m.hpLost,mpSpent:m.mpSpent,mgN:m.mgN|0,mgFail:m.mgFail|0,mana:m.manaBlocked|0};const lv0=GR.levelOf(LAB.read(L));
   const res=await fightOne(L,r,succ,m,DEFW[def]);m.battles++;c.battles++;if(res==='win')m.wins++;else m.huntDeaths++;
   {const dd=LAB.read(L);const mh=ST.maxHp(dd),mm=ST.maxMp?ST.maxMp(dd,LAB.cfg()):null;const S=(c.st=c.st||{n:0,win:0,turns:0,monHits:0,monZero:0,super:0,hpLost:0,mpSpent:0,mgN:0,mgFail:0,mana:0,hpEnd:0,mpEnd:0,mpN:0,leftOnLoss:[],lv:[]});
    S.n++;if(res==='win')S.win++;for(const k of ['turns','monHits','monZero','super','hpLost','mpSpent'])S[k]+=m[k]-s0[k];S.mgN+=(m.mgN|0)-s0.mgN;S.mgFail+=(m.mgFail|0)-s0.mgFail;S.mana+=(m.manaBlocked|0)-s0.mana;
    S.hpEnd+=Math.max(0,dd.hp==null?mh:dd.hp)/mh;if(mm){S.mpEnd+=Math.max(0,dd.mp==null?mm:dd.mp)/mm;S.mpN++}if(res!=='win')S.leftOnLoss.push(+m.lastMonLeft.toFixed(3));S.lv.push(lv0);
    const f=EQ.finalStats(dd,LAB.cfg());(S.gear=S.gear||[]).push({atk:f.weaponAtk,def:f.def,maxHp:f.maxHp});}
   await LAB.endBattle(L);await handleLoot(L,cls,CAMP_GEAR==='progressive'||CAMP_GEAR==='common'?CAMP_GEAR:'none',opened,m);
   if(res!=='win'){lost=true;break}await afterBattlePotion(L,m,O)}
  if(GEAR[CAMP_GEAR]&&GEAR[CAMP_GEAR].set||CAMP_GEAR==='mythic'){const lv=GR.levelOf(LAB.read(L));if(Math.floor(lv/5)!==setAt){setAt=Math.floor(lv/5);const its=gradeSet(cls,Math.max(1,lv),CAMP_GEAR==='mythic'?'legendary':GEAR[CAMP_GEAR].set);
    for(const it of its){await L.SAVE.tx('sim-set',dd=>{dd.bag.push(it);return {ok:true}});const dd=LAB.read(L);if(EQ.canEquip(dd,it.uid,{allowTest:true}).ok){const old=dd.eq[it.slot];const e=await LAB.equip(L,it.uid);if(e.ok){m.equips++;if(typeof old==='string')await sell(L,old,m)}}else m.setFail++}}}
  c.potUsed=(c.potUsed|0)+m.potUsed-(c._pot0==null?(c._pot0=m.potUsed):c._pot0);c._pot0=m.potUsed;
  if(stuck)break;d=LAB.read(L);if(d.labCh&&d.labCh.done&&d.labCh.done[nx]){c.cleared=true;c.clearAt=m.battles;c.lvEnd=GR.levelOf(d);c.kd=KD.CANDIDATES.map(b=>KD.levelOf(d.kingdom,b.id));c.gold=d.gold;c.earn=m.goldHunt+m.goldSell;streak=0;await LAB.kingdom(L);m.kingdom++;await kingdomShop(L,m,O);await jobStep(L,rep,m)}
  else{c.fails++;streak++;await LAB.kingdom(L);m.kingdom++;await kingdomShop(L,m,O);await jobStep(L,rep,m)}}
 const d=LAB.read(L);const P=CHM.planOf(MC);const done=Object.keys((d.labCh||{}).done||{}).map(Number);
 return {cls,succ,def,rep,battles:m.battles,grind,wins:m.wins,deaths:m.huntDeaths,lvEnd:GR.levelOf(d),cleared:done.length,total:P.chapters.length,finalBoss:done.includes(Math.max(...P.chapters.map(c=>c.ch))),stuck,gold:d.gold,potUsed:m.potUsed,shopBought:m.shopBought,builds:m.builds,equips:m.equips,jobs:m.jobs||[],jobFail:m.jobFail|0,jobWhy:m.jobWhy||null,skillEq:m.skillEq|0,super:m.super,fxUsed:m.fxUsed|0,stat:{turns:m.turns,kingdom:m.kingdom,healWin:m.heal.win,healPot:m.heal.pot,hpLost:m.hpLost,mpSpent:m.mpSpent,grades:m.grades,monZero:m.monZero,monHits:m.monHits},econ:{hunt:m.goldHunt,sell:m.goldSell,sold:m.sold,build:m.goldBuild,builds:m.builds,allBuiltAt:m.allBuiltAt,potion:m.goldPotion,potBought:m.potBought,potUsed:m.potUsed,shop:m.goldShop,shopBought:m.shopBought,boxes:m.boxes,kingdom:m.kingdom,end:d.gold},
  potSplit:POTSPLIT,mpPot:MPPOT,mpBought:m.mpBought|0,mpUsed:m.mpUsed|0,healMp:m.heal.mp|0,potRefused:m.potRefused|0,manaBlocked:m.manaBlocked|0,mgN:m.mgN|0,mgFail:m.mgFail|0,cat:m.cat||{},tune:TUNE,kdCost:KDCOST,gLvCap:GLVCAP,strat:STRAT,defSigma:DEFSIGMA,potCap:POTCAP,gear:CAMP_GEAR,setFail:m.setFail,
  chapters:Object.fromEntries(Object.entries(chs).map(([k,v])=>[k,{tries:v.tries,fails:v.fails,lvStart:v.lvStart,lvEnd:v.lvEnd,cleared:v.cleared,clearAt:v.clearAt,potUsed:v.potUsed|0,st:v.st||null,kd:v.kd||null,gold:v.gold,earn:v.earn}]))}}

const mean=a=>a.length?+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2):null;
(async()=>{const out={note:'EP1 v2 시험 마스터 · 자동 확률 시뮬레이션 (실제 어린이 결과 아님). 미니게임 성공률·방어 분포는 가정값.',src:path.basename(SRC),REP,BATTLES,CH_TRIALS,defW:DEFW.qa,
  regions:M.regions.map(r=>({id:r.id,name:r.name,lv:r.lv,n:r.mons.length})),missingChapters:M.missing,progress:[],chapters:[],kingdomCost:KD.CANDIDATES.reduce((s,b)=>s+b.cost.reduce((a,c)=>a+c,0),0)};
 const PART=process.env.SIM_PART||'all';
 if(PART==='campaign'){const csv=fs.readFileSync(process.env.PLAN_CSV,'utf8');const b=PL.build(M,PL.parseCsv(csv).rows);if(!b.ok){console.error(b.errors);process.exit(2)}const MC=PL.attach(M,b).master;LM.install(MC,D);
  const SUCC=(process.env.SUCCS||'0.7').split(',').map(Number),DF=(process.env.DEFS||'qa').split(','),BUD=+process.env.BUDGET||1500,CL=(process.env.CLASSES||D.CLASS_ORDER.join(',')).split(',');const runs=[];
  for(const cls of CL)for(const succ of SUCC)for(const def of DF)for(let i=0;i<REP;i++){runs.push(await campaign(cls,succ,def,i,MC,BUD));process.stderr.write('C')}
  console.log(JSON.stringify({note:'EP1 연속 플레이 시뮬 (편성: '+path.basename(process.env.PLAN_CSV)+', 자동 확률, 강제 지급 없음)',planWarns:b.warns,complete:b.complete,budget:BUD,runs},null,1));return}const OPT={pot:process.env.POT==='1',shop:process.env.SHOP==='1',build:process.env.BUILD==='1'};out.opt=OPT;out.fx=FXON?{mythic:!!FXMY,path:'각 단계 첫 직업'}:null;out.opts6={SUPER_AT,POTCAP,REC,GEARS:process.env.GEARS||null};
 const SUCCS=(process.env.SUCCS||'0.7').split(',').map(Number),DEFS=(process.env.DEFS||'qa').split(',');
 if(PART!=='ch')for(const cls of D.CLASS_ORDER)for(const succ of SUCCS)for(const def of DEFS)for(const gear of (process.env.GEARS?process.env.GEARS.split(','):['progressive','common','none'])){const ms=[];for(let i=0;i<REP;i++)ms.push(await progress(cls,succ,gear,i,def,OPT));process.stderr.write('p');
  const S=k=>ms.reduce((s,x)=>s+x[k],0);const regs={};for(const x of ms)for(const [k,v] of Object.entries(x.reg)){const a=(regs[k]=regs[k]||{battles:0,wins:0,deaths:0});a.battles+=v.battles;a.wins+=v.wins;a.deaths+=v.deaths}
  const boss={};for(const x of ms)for(const [k,v] of Object.entries(x.boss)){const a=(boss[k]=boss[k]||{name:M.monsters[k].n,lv:M.monsters[k].lv,tries:0,wins:0,lvFirstWin:[]});a.tries+=v.tries;a.wins+=v.wins;if(v.lvFirstWin!=null)a.lvFirstWin.push(v.lvFirstWin)}
  const grades=ms.reduce((o,x)=>{for(const [k,v] of Object.entries(x.grades))o[k]=(o[k]||0)+v;return o},{});
  out.progress.push({cls,gear,succ,def,hpLostPerBattle:+(S('hpLost')/S('battles')).toFixed(1),mpSpentPerBattle:+(S('mpSpent')/S('battles')).toFixed(1),turnsPerBattle:+(S('turns')/S('battles')).toFixed(2),winRate:+(S('wins')/S('battles')*100).toFixed(1),deathsPer100:+(S('huntDeaths')/S('battles')*100).toFixed(1),kingdomPer100:+(S('kingdom')/S('battles')*100).toFixed(1),
   lvEnd:mean(ms.map(x=>x.lvEnd)),unlocked:mean(ms.map(x=>x.unlocked)),lvAt:Object.fromEntries([5,10,15,20,25,30].map(l=>[l,mean(ms.map(x=>x.lvAt[l]).filter(v=>v!=null))])),regAt:Object.fromEntries(M.regions.map(r=>[r.id,mean(ms.map(x=>x.regAt[r.id]).filter(v=>v!=null))])),
   regions:Object.fromEntries(Object.entries(regs).map(([k,v])=>[k,{battles:v.battles,winRate:+(v.wins/v.battles*100).toFixed(1)}])),boss:Object.values(boss).map(b=>({name:b.name,lv:b.lv,tries:b.tries,winRate:+(b.wins/b.tries*100).toFixed(1),lvFirstWin:mean(b.lvFirstWin)})),
   boxesPer100:+(S('boxes')/S('battles')*100).toFixed(2),boxFail:S('boxFail'),grades,goldHuntPer100:+(S('goldHunt')/S('battles')*100).toFixed(1),goldSellPer100:+(S('goldSell')/S('battles')*100).toFixed(1),goldEnd:mean(ms.map(x=>x.goldEnd)),
   superPer100:+(S('super')/S('battles')*100).toFixed(2),zeroMonPct:+(S('monZero')/Math.max(1,S('monHits'))*100).toFixed(1),zeroAtkPct:+(S('atkZero')/Math.max(1,S('atkHits'))*100).toFixed(1),healWinPer100:+(ms.reduce((s,x)=>s+x.heal.win,0)/S('battles')*100).toFixed(1),healPotPer100:+(ms.reduce((s,x)=>s+x.heal.pot,0)/S('battles')*100).toFixed(1),potUsedPer100:+(S('potUsed')/S('battles')*100).toFixed(1),equipsPer100:+(S('equips')/S('battles')*100).toFixed(1),setFail:S('setFail'),fxUsedPer100:+(ms.reduce((s,x)=>s+(x.fxUsed|0),0)/S('battles')*100).toFixed(1),huntDeathRate:+(S('huntDeaths')/Math.max(1,S('hunts'))*100).toFixed(1),goldPotion:mean(ms.map(x=>x.goldPotion)),potUsed:mean(ms.map(x=>x.potUsed)),goldShop:mean(ms.map(x=>x.goldShop)),shopBought:mean(ms.map(x=>x.shopBought)),goldBuild:mean(ms.map(x=>x.goldBuild)),allBuiltAt:mean(ms.map(x=>x.allBuiltAt).filter(v=>v!=null)),worn:ms[0].worn,
   equips:mean(ms.map(x=>x.equips)),final:{weaponAtk:mean(ms.map(x=>x.final.weaponAtk)),def:mean(ms.map(x=>x.final.def)),maxHp:mean(ms.map(x=>x.final.maxHp))}})}
 if(PART!=='progress')for(const ch of M.chapters)for(const reg of ch.candRegions)for(const gear of ['none','common'])for(const succ of SUCCS){const row={approx:true,succ,ch:ch.ch,lv:ch.lv,battles:ch.battles,region:reg,gear,target:ch.target,v2clear:ch.clear,byCls:{}};let ok=0,n=0;
  for(const cls of D.CLASS_ORDER){let c=0;for(let t=0;t<CH_TRIALS;t++){const x=await chapterTrial(cls,ch,reg,gear,succ,[cls,ch.ch,reg,gear,succ,t].join('|'));if(x.ok)c++}row.byCls[cls]=+(c/CH_TRIALS*100).toFixed(1);ok+=c;n+=CH_TRIALS}
  row.clear=+(ok/n*100).toFixed(1);out.chapters.push(row);process.stderr.write('c')}
 console.log(JSON.stringify(out))})();
