#!/usr/bin/env node
/* 통합 개선 v2.0 · EP1 재기획 전투 밸런스 모의 (PHASE 13.3~13.4). 자동 확률 모의이며 실제 어린이 결과가 아니다.
   EP1_SRC=/경로/brainpark_ep1_monster_balance_v2.json node tools/rpg2-v2-ep1-sim.js [반복=3] [출력폴더]
   실제 시험 코드 그대로: lab.js(startChapter·startBattle·act·kingdom·equip) + lab-v2.js(스킬 순차 해금·챕터 보상·번외 생략) + 재기획 편성 67전투.
   메인 챕터만 진행한다 (번외 미참여). 지면 왕국 복귀(HP·MP 100%) 뒤 같은 챕터 재도전 — 사냥으로 레벨을 따로 올리지 않는 '최소 경로'.
   왕국 성장 유형 (장비 공급 모형, 후보):
     A 왕국 미발전 — 사냥 드롭·확정 보상만
     B 평균 — 챕터마다 자동 생산 무기 1·방어구 1 (건물 Lv = 왕궁 Lv − 1, 최소 1)
     C 최대 — 챕터마다 무기 2·방어구 2 (건물 Lv = 왕궁 Lv)
     D 생산·제작 집중 — C + 챕터마다 직접 제작 1개 (허용되는 가장 높은 등급) */
'use strict';
process.env.TZ=process.env.TZ||'Asia/Seoul';
const fs=require('fs'),path=require('path');const R=p=>require(path.join(__dirname,'../rpg2',p));
const LAB=R('lab.js'),LM=R('lab-master.js'),PL=R('lab-plan.js'),D=R('data.js'),RNG=R('rng.js'),GR=R('growth.js'),EQ=R('equip.js'),SG=R('super-gauge.js'),V2=R('lab-v2.js'),E=R('ep1-v2.js'),KD2=R('kd2.js'),K=R('kd2-data.js');
const SRC=process.env.EP1_SRC||'/mnt/project-files/a2/source/brainpark_ep1_monster_balance_v2.json';
if(!fs.existsSync(SRC)){console.error('원본 몬스터 JSON 경로가 필요해요 (EP1_SRC). 원본 수치는 저장소에 넣지 않아요.');process.exit(2)}
const REP=+process.argv[2]||3,OUT=process.argv[3]||null;
const X=E.extendSource(JSON.parse(fs.readFileSync(SRC,'utf8')));const BM=LM.build(X);const pb=PL.build(BM.master,E.planRows(),{ep1:true});const M=PL.attach(BM.master,pb).master;LM.install&&LM.install(M,D);
function mkLs(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const TIERS=['fail','slight','normal','good','great','evade'];const DEFW=[15,15,25,20,15,10];
const pickTier=r=>{let x=r()*100;for(let i=0;i<6;i++){x-=DEFW[i];if(x<0)return TIERS[i]}return TIERS[5]};
const score=c=>c?(c.weaponAtk||0)*3+(c.def||0)*3+(c.maxHp||0)*0.2+(c.maxMp||0)*0.1:0;
const PAL=ch=>ch>=24?6:ch>=17?5:ch>=9?4:ch>=7?3:ch>=4?2:1;   // 그 챕터를 시작할 때 왕궁 (이전 챕터 완료 보상 기준)
async function fight(L,r,succ,m){for(let k=0;k<400;k++){const v=LAB.battleView(L);if(v.rec.end)return v.rec.end;const d=LAB.read(L);
  if(v.B.phase==='player'){if(SG.canUse2(d.sg)){await LAB.act(L,{kind:'super',mg:r()<succ?'success':'fail'},v.n,v.rec.bid);m.super++;continue}
   const ids=v.rec.skills.filter(id=>id!==LAB.superId(d.cls)&&v.B.canUse(id).ok);const by=c=>ids.find(id=>D.SKILL[id].cat===c);const sid=by('ult')||by('power')||by('main')||by('sub')||ids[0];
   if(!sid){await LAB.act(L,{kind:'atk',skill:v.rec.skills[0],mg:'fail'},v.n,v.rec.bid);continue}m.cat[D.SKILL[sid].cat]=(m.cat[D.SKILL[sid].cat]|0)+1;await LAB.act(L,{kind:'atk',skill:sid,mg:r()<succ?'success':'fail'},v.n,v.rec.bid)}
  else await LAB.act(L,{kind:'def',tier:pickTier(r)},v.n,v.rec.bid)}return 'timeout'}
async function wearBest(L,m){const d=LAB.read(L);const worn=new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));
 for(const it of d.bag.filter(x=>x&&x.uid&&!worn.has(x.uid))){const dd=LAB.read(L);if(!EQ.canEquip(dd,it.uid,{allowTest:true}).ok)continue;const c=EQ.compare(dd,it.uid,LAB.cfg());if(score(c)>0){const e=await LAB.equip(L,it.uid);if(e.ok)m.equips++}}}
async function openDrops(L,m,opened){const d=LAB.read(L);for(const x of d.drops||[]){if(!x||!x.bid||opened.has(x.bid))continue;opened.add(x.bid);const g=LAB.genBox(x,x.bid,d.cls,L.opts);if(!g.ok)continue;m.boxes++;
  await L.SAVE.tx('sim-box',dd=>{if(!dd.bag.some(y=>y&&y.uid===g.item.uid))dd.bag.push(g.item);return {ok:true}})}}
async function kingdomGear(L,type,ch,r,m){if(type==='A')return;const pal=PAL(ch);const bLv=type==='B'?Math.max(1,pal-1):pal;const n=type==='B'?1:2;
 await L.SAVE.tx('sim-kd',d=>{const plv=GR.levelOf(d);const G=KD2.gradeTable(bLv,plv);const roll=()=>{let x=r()*100;const gs=['common','rare','epic','legendary'];for(let i=0;i<4;i++){x-=G[i];if(x<0)return gs[i]}return 'common'};
  const slots=K.armorSlotsAt(bLv);for(let i=0;i<n;i++){for(const slot of ['weapon',slots[Math.floor(r()*slots.length)]]){const it=V2.genItem(d,{slot,grade:roll(),lv:plv},'kd2');if(it){d.bag.push(it);m.kdItems++;m.kdGrades[it.grade]=(m.kdGrades[it.grade]|0)+1}}}
  if(type==='D'){const best=['legendary','epic','rare','common'].find(g=>bLv>=K.CRAFT[g].bld&&plv>=K.CRAFT[g].plv);if(best){const it=V2.genItem(d,{slot:r()<.5?'weapon':'top',grade:best,lv:plv},'craft');if(it){d.bag.push(it);m.kdItems++;m.kdGrades[it.grade]=(m.kdGrades[it.grade]|0)+1}}}
  return {ok:true}})}
async function run(cls,type,succ,rep){const r=RNG.seeded((cls+type+succ+rep).split('').reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7)||1);Math.random=r;
 const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,M);await LAB.newChar(L,cls,{master:M.id,baseSet:true,age:8,v2:true});
 const m={cls,type,succ,battles:0,wins:0,loses:0,retries:0,super:0,cat:{},boxes:0,equips:0,kdItems:0,kdGrades:{},lvAt:{},hpEnd:[],stuck:null,bossLose:{}};const opened=new Set();
 for(let ch=1;ch<=24;ch++){let tries=0;
  for(;;){tries++;if(tries>12){m.stuck=ch;break}
   await kingdomGear(L,tries===1?type:'A',ch,r,m);await wearBest(L,m);
   const s=await LAB.startChapter(L,ch);if(!s.ok){m.stuck=ch;m.why=s.why;break}if(s.nonBattle){break}
   let lost=false;for(let b=0;b<8;b++){const st=await LAB.startBattle(L);if(st&&st.ok===false){lost=true;break}const res=await fight(L,r,succ,m);m.battles++;const d=LAB.read(L);
    if(res==='win'){m.wins++;m.hpEnd.push(d.hp/Math.max(1,GR.finalHp(d)))}else{m.loses++;lost=true;const bs=(d.labBattle&&d.labBattle.spawn||[]).filter(x=>/보스|군단장/.test((D.MONSTERS[x.id]||{}).rank||''));if(bs.length)m.bossLose[ch]=(m.bossLose[ch]|0)+1}
    await LAB.endBattle(L);await openDrops(L,m,opened);await wearBest(L,m);const dd=LAB.read(L);if(dd.labCh&&dd.labCh.done&&dd.labCh.done[ch])break;if(lost)break}
   const dd=LAB.read(L);await LAB.kingdom(L);if(dd.labCh&&dd.labCh.done&&dd.labCh.done[ch])break;m.retries++}
  if(m.stuck)break;m.lvAt[ch]=GR.levelOf(LAB.read(L))}
 m.lvEnd=GR.levelOf(LAB.read(L));m.done=!m.stuck;return m}
(async()=>{const rows=[];const types=['A','B','C','D'],classes=['sword','mage','archer','tao'],succs=[0.6,0.85];
 for(const cls of classes)for(const type of types)for(const succ of succs)for(let rep=0;rep<REP;rep++){rows.push(await run(cls,type,succ,rep));process.stderr.write('.')}
 const agg={};for(const x of rows){const k=[x.cls,x.type,x.succ].join('|');const a=agg[k]=agg[k]||{cls:x.cls,type:x.type,succ:x.succ,n:0,done:0,battles:0,loses:0,retries:0,lv12:0,lv24:0,lvEnd:0,kd:0,stuck:[],hp:0,hpN:0};
  a.n++;if(x.done)a.done++;a.battles+=x.battles;a.loses+=x.loses;a.retries+=x.retries;a.lv12+=x.lvAt[12]||0;a.lv24+=x.lvAt[24]||x.lvEnd;a.lvEnd+=x.lvEnd;a.kd+=x.kdItems;if(x.stuck)a.stuck.push(x.stuck);a.hp+=x.hpEnd.reduce((s,v)=>s+v,0);a.hpN+=x.hpEnd.length}
 const CN={sword:'검사',mage:'마법사',archer:'궁수',tao:'도사'};const f=(a,b)=>(a/b).toFixed(1);
 const md=['# RPG2 v2.0 EP1 재기획 전투 모의 (자동 확률 모의, 실제 어린이 결과 아님)','',`반복 ${REP} · 메인 24챕터만(번외 미참여) · 지면 왕국 복귀 후 같은 챕터 재도전(따로 사냥 안 함) · 방어 단계 분포 qa · 미니게임 성공률 60%/85%`,'',
  '| 직업 | 왕국 유형 | 미니게임 성공 | 완주 | 전투 수 | 패배 | 챕터 재도전 | CH12 끝 Lv | CH24 끝 Lv | 승리 뒤 HP 평균 | 왕국 장비 | 막힌 챕터 |','|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|',
  ...Object.values(agg).map(a=>`| ${CN[a.cls]} | ${a.type} | ${Math.round(a.succ*100)}% | ${a.done}/${a.n} | ${f(a.battles,a.n)} | ${f(a.loses,a.n)} | ${f(a.retries,a.n)} | ${f(a.lv12,a.n)} | ${f(a.lv24,a.n)} | ${a.hpN?Math.round(a.hp/a.hpN*100)+'%':'-'} | ${f(a.kd,a.n)} | ${a.stuck.length?'CH'+[...new Set(a.stuck)].join(','):'-'} |`),'',
  '읽는 법: "챕터 재도전"이 많고 "막힌 챕터"가 있으면 그 구간은 메인 전투만으로는 레벨이 모자라요 (실제 게임은 지역 사냥으로 레벨을 올려요). 이 모의는 사냥을 하지 않는 가장 빡빡한 경로예요.'];
 console.log(md.join('\n'));if(OUT){fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'ep1-sim.md'),md.join('\n')+'\n');fs.writeFileSync(path.join(OUT,'ep1-sim.json'),JSON.stringify({agg,rows},null,1))}})();
