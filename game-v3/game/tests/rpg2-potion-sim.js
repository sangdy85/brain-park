// 물약 최종 밸런스 지시서 8절 — 실제 전투 엔진(lab.js 저장 경로 그대로)으로 챕터 성공률 비교. CI 단계 아님.
//   node tests/rpg2-potion-sim.js <EP1 원본 JSON> [반복=40] [출력 JSON]
// 원본 JSON 이 합성(report/syn-ep1-24ch.json 등)이면 결과도 합성 수치 기준 — 실제 EP1 밸런스 판정이 아님.
// 편성: EP1 v2 메인 24챕터 중 전투 챕터 23개 (ep1-v2.js). 조건: 직업 4 × 장비 수준 50·70·100% × 미니게임 성공률 50~90% × 물약 4모드
//   (none 미사용 · t1 하급 · t2 중급 · max 최상급 = 그 시점 최대 활용의 상한). 같은 시도 번호는 모든 모드가 같은 난수(시간·Math.random 고정)로 시작 → 짝 비교.
// 가정 (기록): 챕터 진입 = 추천 레벨 하한, HP·MP 가득, 장비 = 8부위 고급(uncommon) 장비, 장비 레벨 = 진입 레벨 × 수준(최소 1).
//   전직 분기·효과 묶음(v12)은 넣지 않음 (원본 v12 없음) → '기본 직업 4종'만. 방어 단계 = 기존 시뮬레이션 qa 분포. 스킬 = 쓸 수 있는 가장 강한 것, 초필살기는 찰 때마다.
//   물약 쓰기 = 전투 사이마다 손실이 있으면 HP 1개·MP 1개 (정책 상한 안에서 최대).
'use strict';
const path=require('path'),fs=require('fs');const R=p=>require(path.join(__dirname,'../rpg2',p));
const LAB=R('lab.js'),LM=R('lab-master.js'),PL=R('lab-plan.js'),CH=R('lab-chapter.js'),RNG=R('rng.js'),D=R('data.js'),ST=R('store.js'),GR=R('growth.js'),EG=R('equip-gen.js'),SG=R('super-gauge.js'),SH=R('lab-shop.js'),E=R('ep1-v2.js');
const SRC=process.argv[2];if(!SRC||!fs.existsSync(SRC)){console.error('EP1 원본 JSON 경로가 필요해요');process.exit(2)}
const N=+process.argv[3]||40,OUT=process.argv[4]||null;
const CLS=(process.env.CLS||'mage,archer,sword,tao').split(','),EQP=(process.env.EQP||'50,70,100').split(',').map(Number),MGP=(process.env.MGP||'50,60,70,80,90').split(',').map(Number);
const MODES={none:null,t1:'t1',t2:'t2',max:'t4'};const PRICE={t1:[5,8],t2:[12,18],t3:[25,35],t4:[45,65]};   // 지시서 2절 가격 (HP, MP) — 구매 골드 집계용
const src=JSON.parse(fs.readFileSync(SRC,'utf8'));const x=E.fitsSource(src)?E.extendSource(src):src;const BM=LM.build(x);if(!BM.ok){console.error(BM.err||BM);process.exit(2)}
const at=PL.attach(BM.master,PL.build(BM.master,PL.parseCsv(E.planCsv()).rows));if(!at.ok){console.error('편성 연결 실패',at);process.exit(2)}const M=at.master;LM.install(M,D);
const P=CH.planOf(M);const CHS=P.chapters.filter(c=>!c.nonBattle&&c.battles&&c.battles.length).map(c=>c.ch);const LV=ch=>(E.CHAPTERS.find(c=>c.ch===ch)||{lv:[1,1]}).lv[0];
const TIERS=['fail','slight','normal','good','great','evade'],DEFW=[15,15,25,20,15,10];const pickTier=r=>{let v=r()*100;for(let i=0;i<6;i++){v-=DEFW[i];if(v<0)return TIERS[i]}return 'evade'};
function mkLs(m){m=m||new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
let T0=1.7e12;const realNow=Date.now;Date.now=()=>T0++;   // 저장 시각·전투 ID 가 시도마다 같게 (짝 비교)
async function base(cls,ch,eqp){const ls=mkLs();const L=LAB.open({ls,locks:null});LAB.useMaster(L,M);await LAB.newChar(L,cls,{master:M.id});const lv=LV(ch);
 await L.SAVE.tx('sim-setup',d=>{d.exp=GR.totalExpForLevel(lv);GR.syncLevel(d,LAB.cfg());const S=d.labCh||(d.labCh=CH.newState());for(const c of P.chapters)if(c.ch<ch)S.done[c.ch]={clears:1,at:0};
  const ilv=Math.max(1,Math.round(lv*eqp/100));d.bag=d.bag||[];d.eq=d.eq||{};for(const [slot] of D.EQUIP_SLOTS){const g=EG.generate({mv:1,uid:'sim:'+slot,slot,lv:ilv,grade:'uncommon',cls:/ring|necklace/.test(slot)?undefined:cls,playerCls:cls,seed:'sim:'+cls+':'+ilv+':'+slot,from:{src:'shop',lv:ilv}},LAB.LAB_POLICY);if(g.ok){d.bag.push(g.item);d.eq[slot]=g.item.uid}}
  d.hp=ST.maxHp(d);d.mp=ST.maxMp(d,LAB.cfg());d.gold=0;return {ok:true}});return new Map(ls.m)}
async function fight(L,r,succ,m){for(let k=0;k<300;k++){const v=LAB.battleView(L);if(v.rec.end)return v.rec.end;const d=LAB.read(L);
  if(v.B.phase==='player'){if(SG.canUse2(d.sg)){await LAB.act(L,{kind:'super',mg:r()<succ?'success':'fail'},v.n,v.rec.bid);m.skill++;continue}
   const ids=v.rec.skills.filter(id=>id!==LAB.superId(d.cls)&&v.B.canUse(id).ok);const by=c=>ids.find(id=>D.SKILL[id].cat===c);const sid=by('ult')||by('power')||by('main')||by('sub')||ids[0];
   if(D.SKILL[sid]&&D.SKILL[sid].cat!=='sub')m.skill++;await LAB.act(L,{kind:'atk',skill:sid,mg:r()<succ?'success':'fail'},v.n,v.rec.bid)}
  else await LAB.act(L,{kind:'def',tier:pickTier(r)},v.n,v.rec.bid)}return 'timeout'}
async function runChapter(snap,ch,mode,succ,seed){T0=1.7e12;const r=RNG.seeded(seed);Math.random=RNG.seeded(seed^0x5bd1e995);const ls=mkLs(new Map(snap));const L=LAB.open({ls,locks:null});LAB.useMaster(L,M);
 const tier=MODES[mode];await L.SAVE.tx('sim-pot',d=>{d.labPotions=tier?{['hp-'+tier]:10,['mp-'+tier]:10}:{};return {ok:true}});   // 모든 모드가 같은 저장 횟수 (전투 ID·난수 같게)
 const m={win:false,battles:0,hpHeal:0,mpHeal:0,hpPot:0,mpPot:0,gold:0,skill:0,capOk:true,gapUses:0};const s=await LAB.startChapter(L,ch);if(!s.ok)throw new Error('start '+ch+' '+s.why);
 for(let b=0;b<40;b++){const st=await LAB.startBattle(L);if(!st.ok)throw new Error('battle '+st.why);const end=await fight(L,r,succ,m);m.battles++;if(end!=='win')break;
  const d=LAB.read(L);if(process.env.DBG)console.error('gap',ch,'hp',d.hp,ST.maxHp(d),'mp',d.mp,ST.maxMp(d,LAB.cfg()),JSON.stringify(d.labPotAtt));if(d.labHunt.done){m.win=true;break}
  if(tier){for(const k of ['hp','mp']){const i=LAB.potInfo(L);const x=i.list.find(y=>y.kind===k&&y.ok);if(!x)continue;const u=await LAB.usePotion(L,x.id,'s'+b+k,{n:LAB.read(L).labShopN|0});
    if(u.ok){m[k+'Heal']+=u.amount;m[k+'Pot']++;m.gold+=PRICE[tier][k==='hp'?0:1];m.gapUses++}}
   const a=LAB.read(L).labPotAtt;if(a.hpUsed>a.hpCap||a.mpUsed>a.mpCap)m.capOk=false}
  await LAB.endBattle(L)}
 return m}
(async()=>{const t0=realNow();const res=[];let runs=0;
 for(const cls of CLS)for(const eqp of EQP)for(const ch of CHS){const snap=await base(cls,ch,eqp);for(const mg of MGP){const row={cls,eqp,ch,mg,single:P.chapters.find(c=>c.ch===ch).battles.length===1,n:N,modes:{}};
   const per={};for(const mode of Object.keys(MODES))per[mode]=[];
   for(let i=0;i<N;i++){const seed=(RNG.hash32?RNG.hash32(cls+eqp+ch+':'+i):((ch*7919+i*104729+eqp*31+CLS.indexOf(cls)*1000003)>>>0))||1;for(const mode of Object.keys(MODES)){per[mode].push(await runChapter(snap,ch,mode,mg/100,seed));runs++}}
   for(const mode of Object.keys(MODES)){const a=per[mode];const avg=k=>a.reduce((s,x)=>s+(+x[k]),0)/a.length;row.modes[mode]={succ:avg('win'),hpHeal:avg('hpHeal'),mpHeal:avg('mpHeal'),pots:avg('hpPot')+avg('mpPot'),gold:avg('gold'),skill:avg('skill'),capOk:a.every(x=>x.capOk)};
    if(mode!=='none'){const dd=a.map((x,j)=>(+x.win)-(+per.none[j].win));const mu=dd.reduce((s,v)=>s+v,0)/N;const sd=Math.sqrt(dd.reduce((s,v)=>s+(v-mu)**2,0)/Math.max(1,N-1));row.modes[mode].diff=mu;row.modes[mode].se=sd/Math.sqrt(N)}}
   res.push(row)}
  process.stderr.write(`${cls} eq${eqp} CH${ch} 완료 (실행 ${runs}, ${((realNow()-t0)/1000).toFixed(0)}초)\n`)}
 const out={src:path.basename(SRC),synthetic:/syn/i.test(SRC+(src.version||'')),n:N,chapters:CHS,runs,secs:Math.round((realNow()-t0)/1000),rows:res};if(OUT)fs.writeFileSync(OUT,JSON.stringify(out));
 const all=res.flatMap(r=>Object.entries(r.modes).filter(([k])=>k!=='none').map(([k,v])=>({k,r,v})));const worst=all.sort((a,b)=>b.v.diff-a.v.diff).slice(0,5);
 console.log(JSON.stringify({runs,secs:out.secs,over10:all.filter(x=>x.v.diff>0.10).length,worst:worst.map(x=>[x.k,x.r.cls,x.r.eqp,'CH'+x.r.ch,x.r.mg,x.v.diff.toFixed(3),x.v.se.toFixed(3)]),capOk:res.every(r=>Object.values(r.modes).every(v=>v.capOk)),single:res.filter(r=>r.single).every(r=>Object.values(r.modes).every(v=>v.diff==null||v.diff===0))}))})().catch(e=>{console.error(e);process.exit(1)});
