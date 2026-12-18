// 3차 종합 밸런스 시뮬레이션 (지시서 8절). CI 단계 아님, 보고서 자료용. 자동 시뮬레이션이며 실제 어린이 결과가 아니다.
//   node tests/rpg2-lab-balance-sim.js [반복=6] [전투 수=150] [직업(선택)] > out.json
// 실제 시험 환경 코드 그대로: rpg2/lab.js 의 startBattle·act (엔진 전투·피해·방어 뺄셈·최소 피해 없음, 기존 드롭률·rollKills·pay·승리 회복 10%·레벨업 100%,
//   초필살기 게이지 v2 시험 획득값, 장갑 공격 배율 없이·크리 피해 옵션 시험 연결), kingdom (왕국 복귀 100%·게이지 0), equip (시작 시점 스냅숏).
// 상자 열기·판매는 원장(IndexedDB)이 Node 에 없어서 같은 함수(LAB.genBox·LAB.price)로 저장에 직접 반영한다. 원장 자체의 동작은 브라우저 검사(tests/rpg2-lab-ui.test.js)가 본다.
// 몬스터가 Lv1~5 6종뿐이라 Lv6 이상은 엔진 검증 범위가 아니다 (도달 레벨만 기록).
'use strict';
const path=require('path');const R=p=>require(path.join(__dirname,'../rpg2',p));
const LAB=R('lab.js'),RNG=R('rng.js'),D=R('data.js'),ST=R('store.js'),GR=R('growth.js'),EQ=R('equip.js'),EB=R('equip-bag.js'),SG=R('super-gauge.js'),KD=R('lab-kingdom.js');
const REP=+process.argv[2]||6,BATTLES=+process.argv[3]||150,ONLY=process.argv[4]||null;
function mkLs(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const TIERS=['fail','slight','normal','good','great','evade'];
const DEFW={beginner:[35,25,20,15,5,0],qa:[15,15,25,20,15,10],skilled:[5,10,20,30,20,15]};
const pickTier=(r,w)=>{let x=r()*100;for(let i=0;i<6;i++){x-=w[i];if(x<0)return TIERS[i]}return TIERS[5]};
const GRADE_RANK={common:0,uncommon:1,rare:2,epic:3,legendary:4,mythic:5};
const GEAR={none:{n:'장비 없음 (전부 판매)',ok:()=>false},progressive:{n:'점진 (나으면 착용)',ok:()=>true},common:{n:'일반 위주 (일반만 착용)',ok:it=>it.grade==='common'},high:{n:'고급 위주 (희귀 이상만 착용)',ok:it=>GRADE_RANK[it.grade]>=2}};
const score=c=>c?(c.weaponAtk||0)*3+(c.def||0)*3+(c.maxHp||0)*0.2+(c.maxMp||0)*0.1+(c.glovesAtkPending||0)*2:0;
// Math.random 을 씨앗 난수로 바꿔 전투 ID·사냥 구성까지 재현 가능하게 (이 프로세스 안에서만)
function seedMath(s){const r=RNG.seeded(s);Math.random=r;return r}

async function run(cls,succ,def,gear,rep){const r=seedMath((ST.hash([cls,succ,def,gear,rep].join('|')).split('').reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7))||1);
 const L=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L,cls);
 const m={battles:0,wins:0,loses:0,acts:0,turnsWin:[],monHits:0,zeroHits:0,playerHits:0,playerZero:0,dmgTaken:0,hpEnd:[],mpEnd:[],super:0,superOk:0,superDmg:0,
  gaugeFull:0,boxes:0,E:{battles:0,wins:0,monHits:0,zeroHits:0,turns:[],hpEnd:[],super:0},equips:0,firstEquipAt:null,goldHunt:0,goldSell:0,sold:0,lvAt:{},kingdom:0,gradeGot:{}};
 const opened=new Set();
 for(let b=0;b<BATTLES;b++){let d=LAB.read(L);
  if(d.labHunt&&d.labHunt.done||d.hp<=0){await LAB.kingdom(L);m.kingdom++}
  const s=await LAB.startBattle(L);if(!s.ok){await LAB.kingdom(L);m.kingdom++;const s2=await LAB.startBattle(L);if(!s2.ok)break}
  m.battles++;let n=0,res=null;const early=GR.levelOf(LAB.read(L))<=5;const mh0=m.monHits,z0=m.zeroHits,su0=m.super;
  for(let k=0;k<300;k++){const v=LAB.battleView(L);if(v.rec.end){res=v.rec.end;break}d=LAB.read(L);
   if(v.B.phase==='player'){let out;
    if(SG.canUse2(d.sg)){m.gaugeFull++;const ok=r()<succ;out=await LAB.act(L,{kind:'super',mg:ok?'success':'fail'},v.n,v.rec.bid);m.super++;if(ok)m.superOk++;if(out.ok&&out.res)m.superDmg+=(out.res.hits||[]).reduce((s,h)=>s+(h.dmg||0),0)}
    else{const ids=v.rec.skills.filter(id=>id!==LAB.superId(cls)&&v.B.canUse(id).ok);const by=c=>ids.find(id=>D.SKILL[id].cat===c);const sid=by('ult')||by('power')||by('main')||by('sub')||ids[0];
     out=await LAB.act(L,{kind:'atk',skill:sid,mg:r()<succ?'success':'fail'},v.n,v.rec.bid)}
    if(out&&out.ok){for(const h of (out.res.hits||[])){if(h.miss)continue;m.playerHits++;if((h.dmg|0)===0)m.playerZero++}for(const p of out.pays||[])m.goldHunt+=p.gold|0}
    n++}
   else{const hp0=v.B.player.hp;const tier=pickTier(r,DEFW[def]);const out=await LAB.act(L,{kind:'def',tier},v.n,v.rec.bid);
    if(out.ok){const v2=LAB.battleView(L);const dm=hp0-(v2.rec.end==='lose'?0:v2.B.player.hp);m.dmgTaken+=Math.max(0,dm);if(tier!=='evade'){m.monHits++;if(dm<=0)m.zeroHits++}}}
   m.acts++}
  d=LAB.read(L);
  if(res==='win'){m.wins++;m.turnsWin.push(n)}else m.loses++;
  m.hpEnd.push(d.hp/Math.max(1,ST.maxHp(d)));
  if(early){const E=m.E;E.battles++;if(res==='win'){E.wins++;E.turns.push(n)}E.monHits+=m.monHits-mh0;E.zeroHits+=m.zeroHits-z0;E.super+=m.super-su0;E.hpEnd.push(d.hp/Math.max(1,ST.maxHp(d)))}const mm=ST.maxMp(d,LAB.cfg());if(mm)m.mpEnd.push((d.mp==null?mm:d.mp)/mm);
  await LAB.endBattle(L);
  // 상자: 같은 생성 함수로 저장에 반영 → 전략대로 착용 또는 판매
  d=LAB.read(L);
  for(const x of d.drops||[]){if(!x||!x.bid||opened.has(x.bid))continue;opened.add(x.bid);const g=LAB.genBox(x,x.bid,cls,L.opts);if(!g.ok)continue;m.boxes++;m.gradeGot[g.item.grade]=(m.gradeGot[g.item.grade]||0)+1;
   await L.SAVE.tx('sim-box',dd=>{if(!dd.bag.some(y=>y&&y.uid===g.item.uid))dd.bag.push(g.item);return {ok:true}})}
  d=LAB.read(L);const worn=()=>new Set(Object.values(LAB.read(L).eq||{}).filter(v=>typeof v==='string'));
  for(const it of d.bag.filter(x=>x&&x.uid)){if(worn().has(it.uid))continue;const dd=LAB.read(L);
   let wear=false;if(GEAR[gear].ok(it)&&EQ.canEquip(dd,it.uid,{allowTest:true}).ok){const c=EQ.compare(dd,it.uid,LAB.cfg());wear=score(c)>0}
   if(wear){const old=dd.eq[it.slot];const e=await LAB.equip(L,it.uid);if(e.ok){m.equips++;if(m.firstEquipAt==null)m.firstEquipAt=m.battles;
     if(typeof old==='string'){const o=EQ.findItem(LAB.read(L),old);if(o){const p=LAB.price(o)|0;await L.SAVE.tx('sim-sell',x=>{x.bag=x.bag.filter(y=>!(y&&y.uid===old));x.gold+=p;KD.log(x,{id:'sell:'+old,kind:'sell',amount:p});return {ok:true}});m.goldSell+=p;m.sold++}}}}
   else{const p=LAB.price(it);if(p!=null){await L.SAVE.tx('sim-sell',x=>{x.bag=x.bag.filter(y=>!(y&&y.uid===it.uid));x.gold+=p;KD.log(x,{id:'sell:'+it.uid,kind:'sell',amount:p});return {ok:true}});m.goldSell+=p;m.sold++}}}
  const lv=GR.levelOf(LAB.read(L));if(m.lvAt[lv]==null)m.lvAt[lv]=m.battles}
 const d=LAB.read(L);m.lvEnd=GR.levelOf(d);m.goldEnd=d.gold;m.eqFinal=Object.values(d.eq||{}).filter(v=>typeof v==='string').length;
 const f=EQ.finalStats(d,LAB.cfg());m.final={weaponAtk:f.weaponAtk,def:f.def,maxHp:f.maxHp,glovesAtk:f.totals.pending.glovesAtk};
 return m}

const mean=a=>a.length?+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(3):null;
(async()=>{const out={note:'시험 정책 lab-1·초필살기 시험 획득값. 자동 시뮬레이션 (Lv6 이상 엔진 미검증)',REP,BATTLES,defW:DEFW,gear:Object.fromEntries(Object.entries(GEAR).map(([k,v])=>[k,v.n])),rows:[]};
 const classes=ONLY?[ONLY]:D.CLASS_ORDER;
 for(const cls of classes)for(const succ of [.5,.7,.9])for(const def of Object.keys(DEFW))for(const gear of Object.keys(GEAR)){const ms=[];
  for(let i=0;i<REP;i++)ms.push(await run(cls,succ,def,gear,i));
  const S=k=>ms.reduce((s,x)=>s+x[k],0);
  out.rows.push({cls,succ,def,gear,
   winRate:+(S('wins')/S('battles')*100).toFixed(1),turnsWin:mean(ms.flatMap(x=>x.turnsWin)),
   zeroTakenPct:+(S('zeroHits')/Math.max(1,S('monHits'))*100).toFixed(1),zeroDealtPct:+(S('playerZero')/Math.max(1,S('playerHits'))*100).toFixed(1),
   hpEnd:mean(ms.flatMap(x=>x.hpEnd)),mpEnd:mean(ms.flatMap(x=>x.mpEnd)),
   superPer10:+(S('super')/S('battles')*10).toFixed(2),superOkPct:S('super')?+(S('superOk')/S('super')*100).toFixed(1):null,
   boxesPer100:+(S('boxes')/S('battles')*100).toFixed(2),firstEquipAt:mean(ms.map(x=>x.firstEquipAt).filter(x=>x!=null)),equips:mean(ms.map(x=>x.equips)),eqFinal:mean(ms.map(x=>x.eqFinal)),
   goldHuntPer100:+(S('goldHunt')/S('battles')*100).toFixed(1),goldSellPer100:+(S('goldSell')/S('battles')*100).toFixed(1),
   early:(()=>{const E=ms.map(x=>x.E);const T=k=>E.reduce((s,x)=>s+x[k],0);return {battles:T('battles'),winRate:T('battles')?+(T('wins')/T('battles')*100).toFixed(1):null,turnsWin:mean(E.flatMap(x=>x.turns)),zeroTakenPct:+(T('zeroHits')/Math.max(1,T('monHits'))*100).toFixed(1),hpEnd:mean(E.flatMap(x=>x.hpEnd)),superPer10:T('battles')?+(T('super')/T('battles')*10).toFixed(2):null}})(),
   lvEnd:mean(ms.map(x=>x.lvEnd)),lv5At:mean(ms.map(x=>x.lvAt[5]).filter(x=>x!=null)),kingdomPer100:+(S('kingdom')/S('battles')*100).toFixed(1),
   final:{weaponAtk:mean(ms.map(x=>x.final.weaponAtk)),def:mean(ms.map(x=>x.final.def)),maxHp:mean(ms.map(x=>x.final.maxHp)),glovesAtk:mean(ms.map(x=>x.final.glovesAtk))},
   grades:ms.reduce((o,x)=>{for(const [k,v] of Object.entries(x.gradeGot))o[k]=(o[k]||0)+v;return o},{})})
  process.stderr.write('.')}
 console.log(JSON.stringify(out))})();
