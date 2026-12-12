// Phase 28.7-6 장비 포함 밸런스 시뮬레이션 (CI 단계 아님, 보고서 docs/rpg2-phase28-7-6-balance-equip.md 자료용)
//   node tests/rpg2-equip-balance-sim.js [N=1000] > /tmp/eqbal.json
// 실제 엔진 그대로: battle.js 전투·피해·방어(뺄셈, 최소 피해 없음), hunt.js 기본형 사냥 5전투·처치 보상, store.js pay·recoverWin.
// 장비: 생성 엔진 시험 정책(TEST_POLICY, 제품 값 아님)으로 만든 7부위 한 벌을 3C EQUIP.finalStats 로 합산해 전투 시작 값에 넣는다.
//   장갑 공격력은 3C 대로 보류(합산 안 함), % 능력치는 엔진 미연결.
// 근사: 저장의 최대 HP 는 장비를 모르므로(연결 전), 레벨업 회복은 장비 포함 최대 HP 로 채우고, 승리 회복 10% 는 장비 포함 최대 HP 기준으로 다시 계산한다.
// 이 파일은 확정 수치를 바꾸지 않는다. 자동 시뮬레이션이며 실제 어린이 결과가 아니다.
'use strict';
const path=require('path');const R=p=>require(path.join(__dirname,'../rpg2',p));
const RNG=R('rng.js'),RU=R('rules.js'),D=R('data.js'),BT=R('battle.js'),HU=R('hunt.js'),ST=R('store.js'),GR=R('growth.js'),REC=R('recovery.js');
const EG=R('equip-gen.js'),EQ=R('equip.js'),EQM=R('equip-data.js');
const N=+process.argv[2]||1000,MAX_ATK=200,SEED0=28760;
const TIERS=['fail','slight','normal','good','great','evade'];
const DEF={qa:[15,15,25,20,15,10],beginner:[35,25,20,15,5,0]};
const pickTier=(r,w)=>{let x=r()*100;for(let i=0;i<6;i++){x-=w[i];if(x<0)return TIERS[i]}return TIERS[5]};
const hseed=s=>parseInt(ST.hash(s),16)>>>0||1;const seedFor=(...a)=>hseed([SEED0,...a].join('|'));
RU.setMode('live');const cfg=RU.cfg();
const M=EQM.get(1);

/* 장비 한 벌: 부위마다 같은 등급(가능하면)·같은 레벨, 자기 직업. 등급을 줄 수 없으면 null */
function gearSet(cls,lv,grade,seed){const items=[];
 for(const slot of M.slotOrder){const r=EG.generate({mv:1,slot,lv,playerCls:cls,cls:/^(ring|necklace)$/.test(slot)?undefined:cls,grade,seed:seed+':'+slot,from:'sim'},EG.TEST_POLICY);
  if(!r.ok)return {ok:false,why:slot+':'+r.why};items.push(r.item)}
 return {ok:true,items}}
function wear(d,items){const n=JSON.parse(JSON.stringify(d));n.bag=items.slice();n.eq=Object.assign({},n.eq||{});for(const it of items)n.eq[it.slot]=it.uid;return n}
const fin=(d,items)=>items?EQ.finalStats(wear(d,items),cfg):{maxHp:ST.maxHp(d),maxMp:ST.maxMp(d,cfg),weaponAtk:ST.weaponAtk(d),def:ST.armorDef(d)};

function newChar(cls){const d=ST.load({getItem:()=>null});ST.chooseClass(d,cls,cfg);for(const s of D.SKILLS)if(s.cls===cls)ST.grantSkill(d,s.id);ST.restoreAll(d,cfg);
 const ids=D.CAT_ORDER.map(cat=>D.SKILLS.find(s=>s.cls===cls&&s.cat===cat)).filter(Boolean).map(s=>s.id);ST.setSkills(d,ids,cfg);return d}
function choose(B,ids){const use=ids.filter(id=>B.canUse(id).ok);const by=c=>use.find(id=>D.SKILL[id].cat===c);return by('ult')||by('power')||by('main')||by('sub')||use[0]||null}

function hunt(d,items,o,r,hk){const ids=d.skills.slice();const h=HU.createBasic(r);let f=fin(d,items);d.hp=f.maxHp;
 const res={result:'win',atk:0,dmgTaken:0,monHits:0,zeroHits:0};
 for(let e=0;e<h.encounters.length;e++){const enc=h.encounters[e],key=`${hk}:${e}`;
  const B=BT.createBattle({rng:r,cfg,rv:D.RULE_VERSION,player:{cls:d.cls,lv:GR.levelOf(d),hp:d.hp,maxHp:f.maxHp,mp:ST.curMp(d,cfg),maxMp:f.maxMp,weaponAtk:f.weaponAtk,def:f.def},skills:ids,owned:d.owned.slice(),monsters:enc.ids.map((id,i)=>HU.spawn(id,r,'m'+i))});
  let a=0;
  while(B.phase==='player'&&a<MAX_ATK){const sid=choose(B,ids);if(!sid)break;if(!B.begin(sid))break;const ok=r()<o.succ;const out=B.playerAttack(sid,ok?'success':'fail');a++;if(!out)break;
   const lv0=GR.levelOf(d);d.hp=B.player.hp;if(B.manaOn)d.mp=B.player.mp;
   const pays=HU.rollKills(out.killed.map(uid=>({uid,id:B.mons.find(x=>x.uid===uid).id})),d,{key,seedOf:REC.seedOf,rv:B.rv});
   for(const [k,rw] of pays)ST.pay(d,k,rw,cfg);
   f=fin(d,items);if(GR.levelOf(d)>lv0)d.hp=f.maxHp;                                 // 레벨업 100% (장비 포함)
   if(B.phase==='win'&&ST.recoverWin(d,'win:'+key,cfg)){d.hp=Math.min(f.maxHp,B.player.hp+Math.round(f.maxHp*cfg.recover.win.hp))}
   B.player.lv=GR.levelOf(d);B.player.maxHp=f.maxHp;if(B.manaOn)B.player.maxMp=f.maxMp;B.player.hp=Math.min(f.maxHp,d.hp);if(B.manaOn)B.player.mp=Math.min(B.player.maxMp,d.mp);
   if(B.phase==='monster'){const hp0=B.player.hp;const tier=pickTier(r,DEF[o.def]);B.monsterTurn(tier);const dm=hp0-B.player.hp;res.dmgTaken+=dm;if(tier!=='evade'){res.monHits++;if(dm===0)res.zeroHits++}d.hp=B.player.hp}}
  res.atk+=a;
  if(B.phase==='lose'){res.result='lose';break}if(B.phase!=='win'){res.result='stalled';break}}
 res.lv=GR.levelOf(d);res.maxHp=f.maxHp;res.def=f.def;res.weaponAtk=f.weaponAtk;return res}

const q=(a,p)=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.ceil(p*s.length)-1)]};
const mean=a=>+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2);
/* 피해 0 대책 시뮬레이션 (2026-12-12 사용자 지시 4절). 값은 시뮬레이션용 예시이며 제안·확정 값이 아니다. 데이터 사본만 이 프로세스 안에서 잠시 바꾼다 */
const MON0=JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(D.MONSTERS).map(([k,m])=>[k,{atk:m.atk.slice(),lv:m.lv}]))));
const BOSS=new Set(['goblinKing']);
const restoreMon=()=>{for(const [k,m] of Object.entries(MON0))D.MONSTERS[k].atk=m.atk.slice()};
const MON_ADJ={
 base:{n:'지금 값',f:()=>{}},
 atkPlus2:{n:'몬스터 공격력 일괄 +2',f:()=>{for(const m of Object.values(D.MONSTERS))m.atk=m.atk.map(x=>x+2)}},
 growth:{n:'몬스터 성장 곡선: 레벨당 공격력 +1 추가 (Lv1 +0 … Lv5 +4)',f:()=>{for(const [k,m] of Object.entries(D.MONSTERS))m.atk=m.atk.map(x=>x+(MON0[k].lv-1))}},
 boss:{n:'보스만 공격력 ×1.5 (일반 그대로)',f:()=>{for(const k of BOSS)D.MONSTERS[k].atk=D.MONSTERS[k].atk.map(x=>Math.round(x*1.5))}}};
const GEAR_ADJ={full:{n:'장비 방어 그대로',k:1},half:{n:'장비 방어 범위 ×0.5',k:.5}};
function zeroStudy(){const rows=[];const def='qa',succ=.7;
 const timing=[['none',null],['lv1-gear',1],['lv3-gear',3],['lv5-gear',5]];   // 지역별 획득 시점: Lv1~5 지역에서 얻는 장비 레벨
 for(const [mk,M] of Object.entries(MON_ADJ))for(const [gk,G] of Object.entries(GEAR_ADJ))for(const [tk,glv] of timing){if(!glv&&gk!=='full')continue;
  restoreMon();M.f();
  for(const cls of D.CLASS_ORDER){const rs=[];
   for(let i=0;i<N;i++){const r=RNG.seeded(seedFor('z',cls,i));const d=newChar(cls);let items=null;
    if(glv){const g=gearSet(cls,glv,'common',`z:${cls}:${glv}:${i}`);items=g.items.map(it=>{const c=JSON.parse(JSON.stringify(it));for(const o of c.opts)if(o.stat==='def')o.v=Math.floor(o.v*G.k);c.sum=EG.sumOf(c);return c})}
    rs.push(hunt(d,items,{succ,def},r,`z${i}`))}
   const W=rs.filter(x=>x.result==='win').length;
   rows.push({mon:mk,gear:gk,timing:tk,cls,winRate:+(W/N*100).toFixed(1),zeroTurnPct:+(rs.reduce((s,x)=>s+x.zeroHits,0)/Math.max(1,rs.reduce((s,x)=>s+x.monHits,0))*100).toFixed(1),dmgTakenMean:mean(rs.map(x=>x.dmgTaken)),defMean:mean(rs.map(x=>x.def))})}}
 restoreMon();return {note:'피해 0 대책 비교. 방어 QA·성공률 0.7, 일반 등급. 값은 예시',monAdj:Object.fromEntries(Object.entries(MON_ADJ).map(([k,v])=>[k,v.n])),gearAdj:Object.fromEntries(Object.entries(GEAR_ADJ).map(([k,v])=>[k,v.n])),rows}}
if(process.argv[3]==='zero'){console.log(JSON.stringify(Object.assign({N,SEED0},zeroStudy())));process.exit(0)}
const out={note:'시험 정책 장비 (제품 값 아님). 몬스터는 Lv1~5 6종뿐이라 장비 레벨 1·3·5 만. 자동 시뮬레이션',N,SEED0,rows:[]};
const SETS=[['none',null,null],['common-lv1','common',1],['common-lv5','common',5],['testmix-lv5',undefined,5]];
for(const def of Object.keys(DEF))for(const succ of [.7,.9])for(const cls of D.CLASS_ORDER)for(const [name,grade,lv] of SETS){
 const rs=[];let gearInfo=null,skip=null;
 for(let i=0;i<N;i++){const r=RNG.seeded(seedFor(cls,succ,def,i));const d=newChar(cls);let items=null;
  if(lv){const g=gearSet(cls,lv,grade,`g:${cls}:${name}:${i}`);if(!g.ok){skip=g.why;break}items=g.items}
  const x=hunt(d,items,{succ,def},r,`h${i}`);rs.push(x);if(!gearInfo)gearInfo={def:x.def,weaponAtk:x.weaponAtk}}
 if(skip){out.rows.push({cls,def,succ,set:name,skip});continue}
 const W=rs.filter(x=>x.result==='win').length;
 out.rows.push({cls,def,succ,set:name,winRate:+(W/N*100).toFixed(1),stalled:rs.filter(x=>x.result==='stalled').length,atkMedian:q(rs.map(x=>x.atk),.5),dmgTakenMean:mean(rs.map(x=>x.dmgTaken)),
  zeroTurnPct:+(rs.reduce((s,x)=>s+x.zeroHits,0)/Math.max(1,rs.reduce((s,x)=>s+x.monHits,0))*100).toFixed(1),
  defMean:mean(rs.map(x=>x.def)),weaponAtkMean:mean(rs.map(x=>x.weaponAtk)),maxHpMean:mean(rs.map(x=>x.maxHp))})}
console.log(JSON.stringify(out));
