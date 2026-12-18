/* 두뇌 RPG · 3차 격리 시험 환경 (BP2.LAB) — 운영 저장·운영 화면과 분리된 시험 경로
   - 저장: localStorage 키 앞에 'bp2lab:' (운영 키 brainpark-* 와 겹치지 않음), IndexedDB 'brainpark-rpg2-lab-ledger', Web Locks 이름 앞에 'bp2lab:',
     BroadcastChannel 은 쓰지 않는다 (window.__BP2_LAB). 운영 저장을 읽지도 옮기지도 않는다.
   - 시험 저장 표시 d.lab=true: 착용 칸 uid(C25)·장비 보너스(growth 제공자)는 이 저장에서만. 운영 저장소에는 store.saveSafe 가 쓰지 않는다 ('lab-only').
   - 정책: LAB_POLICY (사용자 추천 시험 정책, 운영 확정 아님). 판매가·등급 가중치·출처 대응도 시험값.
   - 기존 모듈 재사용: equip-data·equip-gen·equip·equip-bag·ledger·battle·hunt·store·growth·super-gauge. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const M=(n,g)=>isNode?require('./'+n):root.BP2[g];
const ST=M('store.js','STORE'),SAVEK=M('save.js','SAVEK'),LG=M('ledger.js','LEDGER'),EG=M('equip-gen.js','EQUIP_GEN'),EQ=M('equip.js','EQUIP'),
 EB=M('equip-bag.js','EQUIP_BAG'),EQM=M('equip-data.js','EQUIP_MASTER'),D=M('data.js','DATA'),RU=M('rules.js','RULES'),BT=M('battle.js','BATTLE'),
 HU=M('hunt.js','HUNT'),GR=M('growth.js','GROWTH'),SG=M('super-gauge.js','SUPER_GAUGE'),RNG=M('rng.js','RNG'),REC=M('recovery.js','REC'),
 KD=M('lab-kingdom.js','LAB_KINGDOM'),SH=M('lab-shop.js','LAB_SHOP'),JB=M('lab-jobs.js','LAB_JOBS'),J6=M('lab-jobs6.js','LAB_JOBS6'),CH=M('lab-chapter.js','LAB_CHAPTER'),TUNE=M('lab-tune.js','LAB_TUNE'),LM=M('lab-master.js','LAB_MASTER'),FL=M('lab-fxlink.js','LAB_FXLINK'),F3=M('lab-fx3.js','LAB_FX3');
const PREFIX='bp2lab:',IDB='brainpark-rpg2-lab-ledger',MV=1;
/* 통합 개선 v2.0 (lab-v2.js): 왕국 v2·EP1 v2·스토리 시험 훅. 파일이 없으면 기존 동작 그대로 */
let V2_=null;const V2=()=>{if(V2_)return V2_;try{V2_=isNode?require('./lab-v2.js'):(root.BP2&&root.BP2.LAB_V2)||null}catch(e){V2_=null}return V2_};

/* ---------- 저장 경로 분리 ---------- */
function nsStorage(ls,prefix){prefix=prefix||PREFIX;if(!/^bp2lab/.test(prefix))throw new Error('lab prefix');
 const keys=()=>{const out=[];for(let i=0;i<ls.length;i++){const k=ls.key(i);if(k&&k.indexOf(prefix)===0)out.push(k.slice(prefix.length))}return out};
 return {__lab:true,prefix,getItem:k=>ls.getItem(prefix+k),setItem:(k,v)=>ls.setItem(prefix+k,v),removeItem:k=>ls.removeItem(prefix+k),
  key:i=>keys()[i]==null?null:keys()[i],get length(){return keys().length},keys}}
function nsLocks(locks,prefix){prefix=prefix||PREFIX;if(!locks)return null;
 return {request(name,a,b){return typeof a==='function'?locks.request(prefix+name,a):locks.request(prefix+name,a,b)}}}

/* ---------- 시험 정책 (사용자 추천, 운영 아님) ---------- */
const LAB_POLICY=Object.freeze({id:'lab-1',testOnly:true,uncommon:false,round:'floorMin1',dist:'uniform',fixed:'fixed',
 ringSplit:Object.freeze({counts:Object.freeze([1]),weights:Object.freeze([1])}),special:Object.freeze({p:0,list:Object.freeze([])}),
 gradeWeights:Object.freeze({common:75,uncommon:0,rare:20,epic:4,legendary:1,mythic:0}),reqLevel:'itemLevel',necklace:'both',anomalies:'source'});
const MYTHIC_HOLD=true;                                                    // 신화 특수 효과 확정 전 신화 드롭 보류
const PRICE_MULT=Object.freeze({common:2,rare:4,epic:8,legendary:16});      // 시험 판매가 = Lv × 배수
const price=it=>it&&Number.isInteger(it.lv)&&PRICE_MULT[it.grade]!=null?it.lv*PRICE_MULT[it.grade]:null;
/* 출처 대응 (시험 후보, U16 미확정): 지금 몬스터는 일반 5종 + 보스 1종 */
const SOURCE_OF=Object.freeze({slime:'일반 몬스터',goblin:'일반 몬스터',skeleton:'일반 몬스터',golem:'일반 몬스터',orc:'일반 몬스터',goblinKing:'상급 몬스터'});
/* 등장 가능 등급: 레벨(원본 등장 레벨·고급 꺼짐) → 출처 → 신화 보류. 일반은 원본 출처가 '상점'뿐이라 earlyCommon(초기 몬스터 일반 드롭 후보)이 켜져야 몬스터 드롭에 나온다 */
function allowedGrades(lv,monId,o){o=o||{};const base=EG.gradesFor(MV,lv,LAB_POLICY);if(!base)return [];const Mst=EQM.get(MV),mo=D.MONSTERS[monId],src=SOURCE_OF[monId]||(mo&&mo.lab===true&&mo.labSrc)||null;
 return base.filter(g=>{if(g==='mythic'&&MYTHIC_HOLD)return false;if(g==='common')return o.earlyCommon!==false;
  if(o.anySource===true)return true;   // 시뮬레이션 '상위 장비 중심' 비교용 (출처 무시)
  const ss=(Mst.grades[g]&&Mst.grades[g].sources)||[];return !!src&&ss.some(x=>x.indexOf(src)===0)})}
function pickGrade(seed,allowed){if(!allowed.length)return null;return EG.weighted(EG.rngOf(seed+':grade'),allowed,allowed.map(g=>LAB_POLICY.gradeWeights[g]|0))}
/* 상자 장비 (상자 1개 = 장비 1개, 씨앗 box:bid, uid e:box:bid) */
function genBox(drop,bid,cls,o){if(!drop||typeof bid!=='string'||!LG.ID_RE.test(bid))return {ok:false,why:'box'};
 const allowed=allowedGrades(drop.lv,drop.from,o);const grade=pickGrade('box:'+bid,allowed);if(!grade)return {ok:false,why:'no-grade',allowed};
 const slot=EG.slotOfKind(EG.rngOf('box:'+bid+':slot'),drop.kind);if(!slot)return {ok:false,why:'kind'};
 const r=EG.generate({mv:MV,slot,lv:drop.lv,grade,playerCls:cls,seed:'box:'+bid,from:{src:'box',mon:drop.from||null,lv:drop.lv,kind:drop.kind}},LAB_POLICY);
 if(!r.ok)return r;const it=r.item;it.uid=LG.boxUid(bid);it.sum=EG.sumOf(it);return {ok:true,item:it}}

/* ---------- 전투 설정 (시험): 초필살기 분류 'super' = MP 0, 필살기(ult) 미니게임, 무기 배율은 필살기와 같음 ---------- */
let CFG=null;
function cfg(){if(CFG)return CFG;const c=JSON.parse(JSON.stringify(RU.cfg()));c.games.super=c.games.ult.slice();c.weaponMult.super=c.weaponMult.ult;
 if(c.u.skillMp)c.u.skillMp.super=0;c.equipLimit.super=1;CFG=c;registerSuper();return c}
const superId=cls=>'lab_super_'+cls;
/* 2026-12-16 초반 밸런스(사용자 요청): 초필살기는 Lv45 3차 전직 뒤 배운 다음에만. 배움 = 초필살기를 보유(owned)했거나 3차 전직(전직 경로 3단계)·Lv45 이상.
   이 규칙은 L.opts.superGate 를 켠 화면(v3 시험판)에만 — 배우기 전에는 게이지를 채우지 않고 발동도 막는다. 기존 시험 화면·검사는 그대로 */
const superLearned=d=>{if(!d||!d.cls)return false;if((d.owned||[]).includes(superId(d.cls)))return true;const p=d.job&&Array.isArray(d.job.path)?d.job.path:[];return p.length>=3&&GR.levelOf(d)>=45};
const superLocked=(L,d)=>!!(L&&L.opts&&L.opts.superGate)&&!superLearned(d);
/* 초필살기 시험 피해: 직업 필살기 × 2 (시험 자료, 운영 값 아님) */
function registerSuper(){for(const cls of D.CLASS_ORDER){const id=superId(cls);if(D.SKILL[id])continue;const u=D.SKILLS.find(s=>s.cls===cls&&s.cat==='ult');
 D.SKILL[id]={id,cls,cat:'super',n:'초필살기 (시험)',desc:'시험 자료: 필살기 피해 × 2',dmg:u.dmg.map(x=>x*2),crit:u.crit?u.crit.map(x=>x*2):null,fx:u.fx,lab:true}}}

/* ---------- 장비 보너스 (growth 제공자): 시험 저장에서만. 장갑 공격력·% 능력치는 최대 HP·MP 와 무관 ---------- */
function bonusOf(d,k){if(!d||d.lab!==true)return 0;let t;try{t=EQ.totals(d)}catch(e){return 0}const job=d.job&&d.job.bonus?d.job.bonus[k]|0:0;return (k==='hp'?t.hp:k==='mp'?t.mp:0)+job}
GR.setBonusProvider(bonusOf);

/* 전투 시작 스냅숏 (고정): 3C snapshot + 시험 후보 (장갑 공격력 배율 없이 더함, 장비 크리 피해 %) */
function battleSnap(d,o){o=o||{};const c=cfg();const s=EQ.snapshot(d,c,D.RULE_VERSION);
 return {weaponAtk:s.weaponAtk,def:s.def,maxHp:ST.maxHp(d),maxMp:ST.maxMp(d,c),flatAtk:o.glovesFlat===false?0:(s.pending.glovesAtk|0),
  critDmgPct:o.critOpt===false?0:(s.pending.unconnected.critical_damage_pct||0),eq:s.eq}}

/* ---------- 환경 ---------- */
function open(o){o=o||{};const w=root;const ls=nsStorage(o.ls||w.localStorage,o.prefix);const locks=nsLocks(o.locks||(w.navigator&&w.navigator.locks),o.prefix);
 const SAVE=SAVEK.create({ls,locks,settleMs:o.settleMs});
 const L={real:o.real===true,idbName:o.idbName||IDB,ls,locks,SAVE,opts:{unlock:o.unlock!==false,earlyCommon:o.earlyCommon!==false,glovesFlat:o.glovesFlat!==false,critOpt:o.critOpt!==false,freeSkills:o.freeSkills===true,superGate:o.superGate===true},led:null,master:null};
 L.ledger=async()=>{if(L.led&&L.led.idb&&!L.led.idb.closed)return L.led;const h=await LG.open(o.idb||w.indexedDB,o.idbName||IDB);
  L.led={SAVE,idb:h,ls,state:null,onApply:(d,r)=>{if(r&&r.kind==='sell')KD.log(d,{id:'sell:'+r.uid,kind:'sell',amount:r.gold|0});if(r&&r.dis&&V2())V2().onApply(d,r)},allowTest:true,price,itemCheck:it=>EG.checkItem(it),fullEvery:o.fullEvery==null?20:o.fullEvery,hook:o.hook||null,lsLimit:o.lsLimit||undefined};
  const b=await LG.bind(L.led);L.led.bound=b;return L.led};
 L.close=()=>{if(L.led&&L.led.idb)LG.close(L.led.idb);L.led=null};
 return L}

/* ---------- 캐릭터 ---------- */
const read=L=>{const r=ST.loadSafe(L.ls,{noWrite:true});return r&&r.d&&r.status!=='broken'?r.d:null};
/* 4차: EP1 시험 마스터 (실행 중에만 읽은 원본, 시험 환경 몬스터 표에만 설치) */
/* 4차 후속: 다른 원본(해시가 다른 마스터)으로 바꾸기는 진행 중 전투가 있으면 막는다 (그 전투 기록은 시작 때 마스터 해시를 가짐) */
function useMaster(L,master){if(!master||!master.monsters)return false;if(L.master&&L.master.hash!==master.hash){const d=read(L);const rec=d&&d.labBattle;
  if(rec&&!rec.end&&rec.masterHash&&rec.masterHash!==master.hash)return false;LM.uninstall(L.master,D)}LM.install(master,D);L.master=master;return true}
function canSwapMaster(L,master){const d=read(L);const rec=d&&d.labBattle;if(rec&&!rec.end&&rec.masterHash&&(!master||rec.masterHash!==master.hash))return {ok:false,why:'battle-master'};return {ok:true}}
const masterOk=(L,d)=>!d.labMaster||!!(L.master&&L.master.id===d.labMaster&&(!d.labBattle||d.labBattle.end||!d.labBattle.masterHash||d.labBattle.masterHash===L.master.hash));
const spawnOk=rec=>!rec||(!Array.isArray(rec.spawn)||rec.spawn.every(m=>!!D.MONSTERS[m.id]))&&(!Array.isArray(rec.skills)||rec.skills.every(id=>!!D.SKILL[id]||id===superId(rec.p0&&rec.p0.cls)));   // 6차: 원본 직업 스킬(v12:)이 등록 안 됐으면 다시 만들지 않음
/* 사냥 지역 고르기 (마스터 캐릭터만). 진행 중 사냥(첫 전투 이후)·전투 중에는 바꾸지 않는다 */
function setHunt(L,pick){return L.SAVE.tx('lab-hunt',d=>{if(!d.labMaster)return {ok:false,why:'no-master-char'};if(!masterOk(L,d))return {ok:false,why:'master-missing'};
 if(d.labBattle&&!d.labBattle.end)return {ok:false,why:'battle'};if(d.labHunt&&!d.labHunt.done&&d.labHunt.at>0)return {ok:false,why:'hunt-active'};if(d.labCh&&d.labCh.cur&&!d.labCh.cur.over)return {ok:false,why:'chapter-active'};   // 7차: 챕터 시작 뒤 지역 사냥으로 덮어쓰기 금지 (왕국 복귀 = 챕터 중단 뒤 가능)
 pick={region:String(pick&&pick.region||''),kind:pick&&pick.kind==='boss'?'boss':'region'};if(!L.master.regions.some(r=>r.id===pick.region))return {ok:false,why:'region'};
 if(L.opts.unlock!==false&&!LM.unlocked(L.master,d.kills).includes(pick.region))return {ok:false,why:'locked'};   // 시험 정책 P2 (opts.unlock:false 면 모두 열림)
 if(!LM.hunt(L.master,pick,()=>0))return {ok:false,why:'no-hunt'};d.labPick=pick;d.labHunt=null;return {ok:true}})}
function newChar(L,cls,o){o=o||{};if(o.master&&!(L.master&&L.master.id===o.master))return Promise.resolve({ok:false,why:'master-missing'});
 return L.SAVE.tx('lab-new',d=>{if(d.cls)return {ok:false,why:'has-class'};const c=cfg();if(!ST.chooseClass(d,cls,c))return {ok:false,why:'cls'};
 d.lab=true;d.labCid=REC.newId();/* 5차: 캐릭터 식별자 (상점 요청 대조) */if(o.master)d.labMaster=o.master;if(o.master&&o.baseSet){/* 9차: 기본 세트는 등록표 전체가 아니라 엔진 기본 스킬 + (v12 연결 시) v12 기본 직업 칸만 — 같은 화면에서 앞 캐릭터가 전직으로 등록한 스킬이 새 캐릭터에 섞이던 결함 */const v12base=L.jobs?new Set(J6.attacksFor(L.jobs.C,cls,[],1).map(a=>'v12:'+a.entry)):new Set();const ids=Object.keys(D.SKILL).filter(id=>D.SKILL[id].cls===cls&&['sub','main','power','ult'].includes(D.SKILL[id].cat)&&id!==superId(cls)&&(!/^v12:/.test(id)||v12base.has(id)));d.skills=ids.slice();d.owned=ids.slice();d.labBaseSet=true}d.labAge=Math.max(6,Math.min(10,Math.floor(+o.age||7)));if(L.real)d.labReal=true;d.sg=SG.create2();d.job={base:cls,path:[],bonus:{}};d.kingdom=KD.create();if(o.v2)d.labV2=true;/* v2.0 통합 개선 시험 캐릭터 (켠 캐릭터만 새 규칙) */d.labBattle=null;d.labHunt=null;return {ok:true}})}

/* ---------- 사냥·전투 (판정마다 한 번의 잠금 저장: 전투 기록·보상·게이지를 같은 저장에 → 새로고침·다중 탭·복구에서 중복 없음) ---------- */
function rebuild(rec){const c=cfg();const p=rec.p0;const defs=rec.fxDefs||[],pas=rec.fxPas||[],fxs=rec.fx||[];let st=JB.fxState();
 const B=BT.createBattle({rng:RNG.seeded(REC.seedOf(rec.bid)),cfg:c,rv:rec.rv,player:{cls:p.cls,lv:p.lv,hp:p.hp,maxHp:p.maxHp,mp:p.mp,maxMp:p.maxMp,weaponAtk:rec.snap.weaponAtk,def:rec.snap.def,flatAtk:rec.snap.flatAtk,critDmgPct:rec.snap.critDmgPct},
  skills:rec.skills,owned:rec.skills,monsters:rec.spawn});
 // 4차: 특수는 판정 번호를 쓰지 않고 '몇 번째 판정 앞'(at) 에 기록 → 다시 만들 때 같은 자리에서 켜고, 몬스터 차례가 지날 때 1턴 줄임 (새로고침·이탈 뒤에도 같음)
 const fire=i=>{for(const f of fxs)if(f.at===i){const u=JB.useFx(st,defs.find(x=>x.id===f.id));if(u.ok)st=u.state}};
 // 5차 보완: 효과 팩(rec.fx3)이 있으면 엔진 입력(dmgPct·critDmgPct)에 더하고, 판정 뒤 덧씌움은 기록 값(a.fx3)만 다시 적용
 const mods=i=>{const m=JB.modsOf(st,defs,pas);B.player.dmgPct=(m.atkPct|0)+(m.dmgPct|0);B.player.critDmgPct=rec.snap.critDmgPct;
  if(rec.fx3){const h=FL.hooks(B,rec,FL.lifeAt(rec,i),{dmgPct:B.player.dmgPct,critDmgPct:rec.snap.critDmgPct});B.player.dmgPct=h.dmgPct;B.player.critDmgPct=h.critDmgPct;B.player.mpCost=h.mpCost||null;B.fx3mods=h.mods}};
 rec.acts.forEach((a,i)=>{fire(i);mods(i);const rs=step(B,a);if(a.ally&&rs)allyFix(B,rs,a.ally.pct);if(a.fx3)FL.replay(B,a.fx3);if(a.p)Object.assign(B.player,a.p);if(a.kind==='def')st=JB.tickFx(st)});
 fire(rec.acts.length);mods(rec.acts.length);B.fx=st;B.fxDefs=defs;B.fxPas=pas;if(rec.fx3)B.fx3life=FL.lifeAt(rec);return B}
/* 5차 보완: 효과 팩 덧씌움 (판정 한 번에 한 번 계산, 기록 x.fx3) */
function F2sh(rec,g){const F2=isNode?require('./lab-fx2.js'):root.BP2.LAB_FX2;const e=g.effects.find(x=>x.type==='shield');if(!e||e.pct==null)return 0;return F2.shieldOn(rec.fx3.groups,g,rec.p0.maxHp,F2.statMods(rec.fx3.groups.filter(x=>x.kind!=='special'),{}))}
function fx3After(d,rec,B,x,res,n){const st=rec.fx3st||(rec.fx3st={}),rng=FL.rngOf(RNG,REC,rec.bid,n);let o;
 if(x.kind==='def'){o=FL.afterDef(B,rec,res,n,rng,st,B.player.mp);if(o.hpBack>0){B.player.hp=Math.min(B.player.maxHp,B.player.hp+o.hpBack);if(B.phase==='lose'&&B.player.hp>0){o.alive=true;B.phase='player';B.turn++}}
  if(o.mpUse>0&&B.manaOn)B.player.mp=Math.max(0,B.player.mp-o.mpUse);if(o.evaded)st.lastEvade=n}
 else{o=FL.afterAtk(B,rec,res,n,rng,st);x.mgOut=res.outcome;x.mpSpent=res.mp&&res.mp.spent|0;const ph=res.hits.find(h=>h.uid===res.target)||res.hits[0];x.dmg=ph?ph.applied|0:0;
  if(o.extra>0){const m=B.mons.find(q=>q.uid===o.uid);const was=m&&m.dead;FL.replay(B,o);if(m&&m.dead&&!was&&!res.killed.includes(m.uid))res.killed.push(m.uid);res.next=B.target}
  if(o.mpBack>0&&B.manaOn)B.player.mp=Math.min(B.player.maxMp,B.player.mp+o.mpBack);
  // 초필살기 사용 → 초필살기 효과 묶음 켜기 (다음 판정부터), 보호막
  if(x.kind==='super'&&res.outcome==='success'){for(const g of rec.fx3.groups.filter(q=>q.kind==='super')){const sh=F2sh(rec,g);if(sh)st.shield=(st.shield|0)+sh}}   // 판정 앞 사용 기록은 결과와 무관하게 유지 (다시 만들 때 같은 피해)
  // 켜진 초필살기의 피해 비례 직접 회복: 회복 v3 총한도, 판정 번호로 한 번
  const S=FL.lifeAt(rec);if(d.labFxLg&&x.dmg>0)for(const g of F3.lifeView(S,rec.fx3.groups))if(g.kind==='super'&&S.on[g.id])for(const e of g.effects)if(e.type==='directHealFromDmg'){
   const got=F3.ledgerDirect(d.labFxLg,rec.bid,'hp',x.dmg*e.pct/100,B.player.hp,rec.fx3.policy,n);if(got>0){B.player.hp=Math.min(B.player.maxHp,B.player.hp+got);o.directHp=(o.directHp|0)+got}}}
 x.fx3=o;d.hp=B.player.hp;if(B.manaOn)d.mp=B.player.mp;return o}
/* 2026-12-15 EP1 이벤트 2: 동료 신호(협력 방어) — 기본 방어 대신 방어 실패 피해의 pct% 를 막음 (방어 성공과 중첩 없음, 같은 피해 판정 한 번) */
function allyFix(B,res,pct){const block=Math.round((res.dmg|0)*(pct|0)/100);B.player.hp=Math.min(B.player.maxHp,(res.after|0)+block);res.after=B.player.hp;res.allyBlock=block;if(B.phase==='lose'&&B.player.hp>0){B.phase='player';B.turn++}const e=B.log[B.log.length-1];if(e&&e.t==='mon'){e.ally=block;e.after=B.player.hp}return block}
/* v3.0 자유 선택: 보유(d.owned) 중 같은 직업·엔진 등록 스킬 전부, 획득 순서 유지, 중복 제거. 초필살기는 따로 (startBattle 이 뒤에 붙임) */
function freeSet(d){const out=[];for(const id of (d.owned||[])){const s=D.SKILL[id];if(!s||s.cls!==d.cls||s.cat==='super'||id===superId(d.cls)||out.includes(id))continue;out.push(id)}return out}
function step(B,a){if(a.kind==='def')return B.monsterTurn(a.tier);const sid=a.skill;if(B.phase==='player'){const s=B.begin(sid);if(!s||!s.ok)return null}return B.playerAttack(sid,a.mg,a.target||undefined)}   // UI 재설계: 기록에 대상(target)이 있으면 엔진의 기존 대상 인자로 (없는 옛 기록은 그대로 첫 살아 있는 몬스터)
function startBattle(L){return L.SAVE.tx('lab-battle',d=>{if(!d.lab||!d.cls)return {ok:false,why:'no-char'};if(!masterOk(L,d)||!spawnOk(d.labBattle))return {ok:false,why:'master-missing'};
 if(d.labBattle&&!d.labBattle.end)return {ok:true,resumed:true,bid:d.labBattle.bid};
 if(d.hp!=null&&d.hp<=0)return {ok:false,why:'hp-zero'};
 if(!d.skills.every(id=>!!D.SKILL[id]))return {ok:false,why:'skill-missing'};
 if(d.labHunt&&d.labHunt.mode==='chapter'&&!d.labHunt.done){const P=CH.planOf(L.master);if(!P||P.hash!==d.labHunt.planHash)return {ok:false,why:'plan-changed'}}   // 6차: 원본 자료를 다시 넣어야 하는 직업 스킬
 if(V2()&&d.labHunt&&d.labHunt.mode==='chapter'&&!d.labHunt.done){const g=V2().battleGate(d);if(g)return g}   /* 2026-12-15 EP1 이벤트: 숲의 불빛·두 갈래 선택 전에는 다음 전투를 시작하지 않음 */
 const c=cfg();let newHunt=!!d.labNewCh;d.labNewCh=false;if(!d.labHunt||d.labHunt.done){newHunt=true;const r=RNG.seeded(REC.seedOf(REC.newId()));if(d.labMaster){if(!d.labPick)return {ok:false,why:'pick-region'};d.labHunt=LM.hunt(L.master,d.labPick,r);if(!d.labHunt)return {ok:false,why:'no-hunt'}}else d.labHunt=HU.createBasic(r);d.labHunt.lab=true}
 const enc=HU.basicNext(d.labHunt);if(!enc)return {ok:false,why:'hunt-done'};
 const bid=REC.newId();const r=RNG.seeded(REC.seedOf(bid+':spawn'));const spawn=enc.ids.map((id,i)=>HU.spawn(id,r,'m'+i));const tune=TUNE?TUNE.of(d,d.labHunt):null;if(tune)TUNE.apply(spawn,tune);if(V2())V2().tuneSpawn(d,spawn);   // 10차: CH24 몬스터 능력치 시험 정책 (전투 기록에 고정)
 const snap=battleSnap(d,L.opts);let skills=L.opts.freeSkills?freeSet(d):d.skills.slice();   /* v3.0: 사전 장착 없이 획득한 기술 전체 (L.opts.freeSkills 를 켠 v3 시험판만; 기존 화면은 장착 목록 그대로) */if(V2())skills=V2().skillsFor(d,skills);const pilot=V2()?V2().pilotFor(d):null;let jf=JB.fxOf(d.job);
 if(pilot){skills=pilot.skills.slice();jf={defs:[],passives:[]}}else skills.push(superId(d.cls));   /* 카엘 조작: 카엘 직업 기본 스킬 (초필살기·직업 특수·효과 팩 없음, 주인공 스킬·장비는 그대로) */
 const mh=snap.maxHp,mm=snap.maxMp;if(d.hp==null)d.hp=mh;const ph=pilot&&pilot.maxHp>0?pilot.maxHp:mh,pm=pilot&&pilot.maxMp!==undefined?pilot.maxMp:mm;   /* 카엘: 자기 직업 HP·MP 로 가득 */
 if(!d.labHunt.id)d.labHunt.id=REC.newId();if(newHunt||!d.labPotAtt||d.labPotAtt.id!==d.labHunt.id)SH.startAttempt(d,d.labHunt.id,mh,mm);   // 물약 최종 밸런스: 시도(사냥) 진입 최대치 고정
 d.labSeq=(d.labSeq|0)+1;d.labBattle={v:1,bid,seq:d.labSeq,rv:D.RULE_VERSION,stage:d.labHunt.at,spawn,snap,skills,p0:pilot?{cls:pilot.cls,lv:GR.levelOf(d),hp:ph,maxHp:ph,mp:pm==null?null:pm,maxMp:pm}:{cls:d.cls,lv:GR.levelOf(d),hp:Math.min(d.hp,mh),maxHp:mh,mp:mm==null?null:Math.min(d.mp==null?mm:d.mp,mm),maxMp:mm},acts:[],end:null,at:Date.now()};
 if(pilot)d.labBattle.pilot={who:pilot.who,cls:pilot.cls,name:pilot.name,heroHp:d.hp,heroMp:d.mp==null?null:d.mp};
 if(V2())V2().onBattleStart(d,d.labBattle);
 if(d.labMaster&&L.master){d.labBattle.masterHash=L.master.hash;d.labBattle.masterSrc=L.master.src}
 if(jf.defs.length){d.labBattle.fxDefs=jf.defs.map(x=>JSON.parse(JSON.stringify(x)));d.labBattle.fxPas=jf.passives.slice();d.labBattle.fx=[]}
 // 5차 보완: 효과 팩 → 전투 기록에 고정. 회복 장부: 사냥(챕터) 시작 때 챕터 입장 스냅숏, 전투마다 전투 입장 스냅숏 (서로 따로)
 if(d.labFx&&!pilot){d.labBattle.fx3={name:d.labFx.name||'',groups:JSON.parse(JSON.stringify(d.labFx.groups)),policy:d.labFx.policy,rules:d.labFx.rules||null,mpv:2};d.labBattle.fx3use=[];d.labBattle.fx3st={};
  if(newHunt||!d.labFxLg)d.labFxLg=F3.ledgerNew('ch:'+d.labSeq+':'+bid,{maxHp:mh,maxMp:mm|0});F3.ledgerEnter(d.labFxLg,bid,{maxHp:mh,maxMp:mm|0});
  const ks=Object.keys(d.labFxLg.enc);if(ks.length>40)ks.slice(0,ks.length-40).forEach(k=>delete d.labFxLg.enc[k])}
 return {ok:true,bid}})}
/* 5차 보완: 효과 팩 넣기·빼기 (전투 중에는 안 됨 — 장착 고정과 같은 이유) */
function setFxPack(L,pack){return L.SAVE.tx('lab-fxpack',d=>{if(d.labBattle&&!d.labBattle.end)return {ok:false,why:'battle'};if(pack==null){d.labFx=null;return {ok:true,off:true}}
 const k=FL.checkPack(pack);if(!k.ok)return k;d.labFx=JSON.parse(JSON.stringify(pack));return {ok:true,notLinked:k.notLinked}})}
/* 행동: {kind:'atk', skill, mg} | {kind:'def', tier} | {kind:'super', mg}. expectN: 화면이 본 판정 번호 (다른 창이 먼저 반영했으면 거부) */
function act(L,a,expectN,expectBid){return L.SAVE.tx('lab-act',d=>{const rec=d.labBattle;
 // 4차: 화면 요청은 전투 ID 와 판정 번호를 함께 확인 (이전 전투의 늦은 요청이 같은 번호로 새 전투에 들어가지 않게)
 if(expectN!=null&&expectBid==null)return {ok:false,why:'need-bid'};
 if(expectBid!=null&&(!rec||rec.bid!==expectBid))return {ok:false,why:'stale-battle'};
 if(!spawnOk(rec)||!masterOk(L,d))return {ok:false,why:'master-missing'};
 if(!rec||rec.end)return {ok:false,why:'no-battle'};
 const n=rec.acts.length+1;if(expectN!=null&&expectN!==n)return {ok:false,why:'stale',n};
 // 4차 실제 플레이: 결과는 저장해 둔 미니게임·방어 결과(rec.pend)에서만 꺼낸다. 실제 플레이 캐릭터(d.labReal)는 결과를 직접 받지 않는다 (진단 버튼 분리)
 if(a&&a.fromPend){const P=rec.pend,cur=P&&P.cur;if(!cur||P.n!==n)return {ok:false,why:'no-pend'};
  if(cur.kind==='def'){if(!cur.done)return {ok:false,why:'pend-open'};a={kind:'def',tier:cur.tier}}
  else{if(cur.result==null)return {ok:false,why:'pend-open'};a={kind:cur.kind,skill:cur.skill,mg:cur.result,target:cur.target||null}}}
 else if(a&&a.kind==='fx'){const B=rebuild(rec);if(B.phase!=='player')return {ok:false,why:'phase'};if(rec.pend&&rec.pend.cur&&rec.pend.n===n)return {ok:false,why:'pend-open'};
  const def=(rec.fxDefs||[]).find(x=>x.id===a.id&&x.kind==='special');if(!def)return {ok:false,why:'fx'};const cf=JB.canFx(B.fx,def);if(!cf.ok)return cf;
  rec.fx.push({at:rec.acts.length,id:def.id});return {ok:true,fx:def.id,n}}   // 특수: MP·행동·미니게임 없음 (실제 플레이에서도 바로), 판정 번호 그대로
 else if(a&&a.kind==='fx3'){if(!rec.fx3)return {ok:false,why:'no-fx3'};const B=rebuild(rec);if(B.phase!=='player')return {ok:false,why:'phase'};if(rec.pend&&rec.pend.cur&&rec.pend.n===n)return {ok:false,why:'pend-open'};
  const g=rec.fx3.groups.find(x=>x.id===a.id&&x.kind==='special');if(!g)return {ok:false,why:'fx'};if((rec.fx3use||[]).some(u=>u.at===rec.acts.length&&u.id===g.id))return {ok:false,why:'active'};const S=FL.lifeAt(rec);const t=F3.lifeUse(S,g,'try:'+rec.acts.length);if(!t.ok)return t;
  rec.fx3use.push({at:rec.acts.length,id:g.id});const sh=F2sh(rec,g);if(sh)rec.fx3st.shield=(rec.fx3st.shield|0)+sh;return {ok:true,fx3:g.id,n,shield:sh}}
 else if(a&&a.kind==='def'&&a.ally){const P=rec.pend;if(P&&P.n===n&&P.cur&&P.cur.kind==='def'&&(P.cur.state!=null||P.cur.done))return {ok:false,why:'def-started'};   /* 방어 입력이 시작된 뒤에는 바꿀 수 없음 */
  const g=V2()?V2().allyCheck(d,rec):{ok:false,why:'ally-none'};if(!g.ok)return g;a={kind:'def',tier:'fail',ally:g.pct}}
 else if(d.labReal===true)return {ok:false,why:'real-only'};
 if(rec.pilot&&a&&a.kind==='super')return {ok:false,why:'pilot-super'};
 const c=cfg();const B=rebuild(rec);const x={n,kind:a.kind,at:Date.now()};
 if(a.kind==='def'){if(B.phase!=='monster')return {ok:false,why:'phase'};x.tier=a.tier;if(a.ally)x.ally={pct:a.ally}}
 else{if(B.phase!=='player')return {ok:false,why:'phase'};x.mg=a.mg;
  if(a.kind==='super'){if(superLocked(L,d))return {ok:false,why:'super-locked'};if(!SG.canUse2(d.sg))return {ok:false,why:'gauge'};x.skill=superId(d.cls)}
  else{if(!rec.skills.includes(a.skill)||a.skill===superId(d.cls))return {ok:false,why:'skill'};x.skill=a.skill}
  if(a.target&&B.alive().some(m=>m.uid===a.target))x.target=a.target}   // 화면에서 고른 공격 대상 (살아 있을 때만 기록)
 /* 5차 보완: 초필살기 효과는 그 초필살기 공격부터 (지속 턴이 없는 효과 = 그 공격에만). 판정 앞에 사용 기록 → 엔진 입력 다시 계산 */
 if(rec.fx3&&x.kind==='super'){for(const g of rec.fx3.groups.filter(q=>q.kind==='super'))if(!rec.fx3use.some(u=>u.at===rec.acts.length&&u.id===g.id))rec.fx3use.push({at:rec.acts.length,id:g.id});
  const h=FL.hooks(B,rec,FL.lifeAt(rec),{dmgPct:B.player.dmgPct-((B.fx3mods&&(B.fx3mods.atkPct|0)+(B.fx3mods.dmgPct|0))|0),critDmgPct:rec.snap.critDmgPct});B.player.dmgPct=h.dmgPct;B.player.critDmgPct=h.critDmgPct}
 const res=step(B,x);if(!res)return {ok:false,why:'engine'};
 if(x.ally){x.ally.block=allyFix(B,res,x.ally.pct);V2().allyUse(d,rec,n,x.ally.block)}
 if(rec.fx3)fx3After(d,rec,B,x,res,n);
 // 게이지 (시험 획득 정책, 판정 번호로 한 번만)
 const ev={bid:rec.bid,seq:rec.seq,n,kind:x.kind==='def'?'def':x.kind,result:res.outcome||'fail',crit:!!res.crit,tier:res.tier};
 const g=rec.pilot||superLocked(L,d)?{ok:true,state:d.sg,delta:0}:SG.event(d.sg,ev);if(!g.ok)return {ok:false,why:'gauge-'+g.why};d.sg=g.state;   /* 전사 조작 전투는 주인공 초필살 게이지를 채우지 않음 */
 // 처치 보상 (기존 rollKills·pay, 키 = 전투 ID:판정 번호) + 상자 ID
 const out={res,gauge:{g:d.sg.g,delta:g.delta},pays:[]};
 if(res.killed&&res.killed.length){const lv0=GR.levelOf(d);d.hp=B.player.hp;if(B.manaOn)d.mp=B.player.mp;
  const pays=HU.rollKills(res.killed.map(uid=>({uid,id:B.mons.find(m=>m.uid===uid).id})),d,{key:rec.bid+':'+n,seedOf:REC.seedOf,rv:B.rv});
  for(const [k,rw] of pays){const nd=d.drops.length;if(ST.pay(d,k,rw,c)){if(rw.gold)KD.log(d,{id:'hunt:'+LG.hash64(k),kind:'hunt',amount:rw.gold|0});if(d.drops.length>nd){const dr=d.drops[d.drops.length-1];dr.bid=boxIdOf(k,d);dr.lab=true}out.pays.push({k,gold:rw.gold,exp:rw.exp,drop:rw.drop?rw.drop.kind:null})}}
  if(GR.levelOf(d)>lv0)out.levelUp=GR.levelOf(d)}
 else{d.hp=B.player.hp;if(B.manaOn)d.mp=B.player.mp}
 if(!rec.pilot&&B.phase==='win'&&!(d.labOpts&&d.labOpts.recMode==='v3')&&ST.recoverWin(d,'win:'+rec.bid,c))out.winHeal=true;   // 6차 비교 시험: recMode 'v3' 면 기존 승리 10% 대신 회복 v3 장부만 (시험 저장 전용, 운영 정책 아님)
 if(rec.fx3&&(B.phase==='win'||B.phase==='lose')&&d.labFxLg){const s=FL.summary(Object.assign({},rec,{acts:rec.acts.concat([x])}),rec.p0.maxHp,rec.p0.maxMp|0);/* 이번 판정(x)도 포함 */const items=F3.winItems(rec.fx3.groups,s,FL.rngOf(RNG,REC,rec.bid,'win'));
  const st=F3.ledgerSettle(d.labFxLg,rec.bid,{won:B.phase==='win',cur:{hp:d.hp|0,mp:d.mp|0},items},rec.fx3.policy);if(st.ok&&!st.replay){const mh=ST.maxHp(d);d.hp=Math.min(mh,(d.hp|0)+st.hp);if(B.manaOn)d.mp=Math.min(ST.maxMp(d,c),(d.mp|0)+st.mp)}rec.fx3win=st;out.fx3win=st}
 // 엔진을 캐릭터 값에 맞춤 (레벨업·승리 회복 뒤), 그 값을 판정 기록에 남겨 다시 만들 때 같게
 let p;if(rec.pilot){p={lv:rec.p0.lv,maxHp:rec.p0.maxHp,hp:Math.min(rec.p0.maxHp,B.player.hp)};if(B.manaOn){p.maxMp=rec.p0.maxMp;p.mp=Math.min(p.maxMp,B.player.mp)}d.hp=rec.pilot.heroHp;if(rec.pilot.heroMp!=null)d.mp=rec.pilot.heroMp}   /* 전사의 HP·MP 는 전투 기록에만, 주인공 값은 그대로 복원 */
 else{p={lv:GR.levelOf(d),maxHp:ST.maxHp(d),hp:Math.min(ST.maxHp(d),d.hp)};if(B.manaOn){p.maxMp=ST.maxMp(d,c);p.mp=Math.min(p.maxMp,d.mp)}}x.p=p;
 rec.acts.push(x);rec.pend=null;
 if(B.phase==='win'||B.phase==='lose'){rec.end=B.phase;if(B.phase==='win'){d.labHunt.at++;if(d.labHunt.at>=d.labHunt.encounters.length)d.labHunt.done=true}else d.labHunt.done=true;
  // 6차: 챕터 진행 (전투 id 로 한 번). 완료 보상은 챕터당 한 번
  if(d.labHunt.mode==='chapter'&&d.labCh&&L.master){const P=CH.planOf(L.master);const won=B.phase==='win';const bosses=won?rec.spawn.map(m=>m.id).filter(id=>BOSS.includes((D.MONSTERS[id]||{}).rank)):[];
   const cr=CH.onBattle(d.labCh,P,{bid:rec.bid,planHash:d.labHunt.planHash,won,last:won&&d.labHunt.done,bosses,at:Date.now(),reward:L.chReward&&L.chReward(d.labHunt.ch)});out.chapter=cr;if(cr.reward&&cr.reward.gold>0)d.gold=(d.gold|0)+(cr.reward.gold|0)}
  if(V2())V2().onEnd(d,L,rec,B.phase,out)}
 out.phase=B.phase;out.n=n;return Object.assign({ok:true},out)})}
/* ---------- 4차: 미니게임·방어 진행 상태 (rec.pend) ----------
   pend = {n, nexts:{분류: 준비한 문제}, cur:{kind:'atk'|'super'|'def', skill, key, state(진행 스냅숏), result | tier, done}}
   - 문제는 판정 번호마다 분류별로 한 번만 만든다 (취소·새로고침으로 다시 굴리기 불가, 기존 전투 규칙과 같음)
   - 진행 스냅숏·결과는 정해지는 순간 같은 저장에 남긴다 → 이탈·재접속 때 같은 문제·진행으로 이어 가거나 정해진 결과로 판정 */
function pendCheck(d,o){const rec=d.labBattle;if(!rec||rec.end)return {ok:false,why:'no-battle'};if(rec.bid!==o.bid)return {ok:false,why:'stale-battle'};
 const n=rec.acts.length+1;if(o.n!==n)return {ok:false,why:'stale',n};return {ok:true,rec,n}}
function prepPend(L,o,make){return L.SAVE.tx('lab-pend',d=>{const k=pendCheck(d,o);if(!k.ok)return k;const rec=k.rec,B=rebuild(rec);
 if(!rec.pend||rec.pend.n!==k.n)rec.pend={n:k.n,nexts:{},cur:null};const P=rec.pend,cur=P.cur;
 if(o.kind==='def'){if(B.phase!=='monster')return {ok:false,why:'phase'};if(!cur||cur.kind!=='def')P.cur={kind:'def',lv:B.attackLevel(),iid:REC.newId(),state:null,tier:null,done:false};return {ok:true,cur:P.cur}}
 if(B.phase!=='player')return {ok:false,why:'phase'};
 if(cur&&(cur.result!=null||cur.state!=null)&&!(cur.kind===o.kind&&cur.skill===o.skill))return {ok:false,why:'busy',cur};   // 시작한 미니게임은 끝내거나 이어서
 let skill=o.skill;if(o.kind==='super'){if(rec.pilot)return {ok:false,why:'pilot-super'};if(superLocked(L,d))return {ok:false,why:'super-locked'};if(!SG.canUse2(d.sg))return {ok:false,why:'gauge'};skill=superId(d.cls)}
 else{if(!rec.skills.includes(skill)||skill===superId(d.cls))return {ok:false,why:'skill'};const u=B.canUse(skill);if(!u.ok)return {ok:false,why:u.why||'use'}}
 const cat=o.kind==='super'?'ult':D.SKILL[skill].cat,key=o.kind==='super'?'super':cat;
 let prep=P.nexts[key];
 /* 2026-12-15: 예약해 둔 출제가 옛 규칙(기존 8종·옛 난이도)이면 시작 전일 때만 새로 출제. 이미 시작·결과가 있는 미니게임은 그대로 이어서 */
 let fresh=false;
 {const MG=isNode?(()=>{try{return require('./mg2-core.js')}catch(e){return null}})():(root.BP2&&root.BP2.MG2);const started=cur&&cur.key===key&&(cur.state!=null||cur.result!=null);const LEG=['memory','numseq','arith','pattern','balance','shapefit','tangram','rulefind'];const old=prep&&typeof prep.game==='string'&&(LEG.includes(prep.game)||prep.game.startsWith('mg2:'));   /* 옛 8종 또는 옛 규칙 mg2 출제만 다시 출제. 알 수 없는 형태는 그대로 이어서 (기존 동작) */
 if(old&&MG&&MG.compatible&&!started&&!MG.compatible(prep)){delete P.nexts[key];prep=null;fresh=true}}
 let reused=!!prep;if(!prep){try{prep=make(d,cat,key)}catch(e){return {ok:false,why:'prep',err:String(e&&e.message||e)}}if(!prep)return {ok:false,why:'prep'};P.nexts[key]=prep}
 if(fresh||!(cur&&cur.kind===o.kind&&cur.skill===skill))P.cur={kind:o.kind,skill,key,game:prep.game||null,iid:REC.newId(),state:null,result:null};
 if(o.target&&P.cur.result==null&&B.alive().some(m=>m.uid===o.target))P.cur.target=o.target;   // 화면에서 고른 공격 대상 (결과가 정해지기 전까지만 바꿈)
 return {ok:true,prep,cur:P.cur,reused}})}
function savePend(L,o,patch){return L.SAVE.tx('lab-pend-save',d=>{const k=pendCheck(d,o);if(!k.ok)return k;const P=k.rec.pend,cur=P&&P.n===k.n?P.cur:null;if(!cur)return {ok:false,why:'no-pend'};
 // 4차 후속: 미니게임 인스턴스·게임 대조 — 다른 창이 바꾼 미니게임이나 이전 미니게임의 늦은 체크포인트·결과는 거부
 if(o.iid!=null&&cur.iid!==o.iid)return {ok:false,why:'stale-mg'};if(o.game!=null&&cur.game!=null&&cur.game!==o.game)return {ok:false,why:'stale-mg'};
 if(cur.kind==='def'){if(cur.done)return {ok:true,already:true,cur};if(patch.tier!==undefined){cur.tier=patch.tier;cur.timeout=!!patch.timeout;cur.done=true;cur.state=null}else if(patch.state)cur.state=patch.state;return {ok:true,cur}}
 if(cur.result!=null)return {ok:true,already:true,cur};if(patch.result!=null){if(!['success','fail','timeout'].includes(patch.result))return {ok:false,why:'result'};cur.result=patch.result;cur.state=null}
 else if(patch.state)cur.state=patch.state;return {ok:true,cur}})}
const pendOf=L=>{const d=read(L);return d&&d.labBattle&&!d.labBattle.end&&d.labBattle.pend&&d.labBattle.pend.n===d.labBattle.acts.length+1?d.labBattle.pend:null};
function battleView(L){const d=read(L);if(!d||!d.labBattle)return null;if(!spawnOk(d.labBattle))return {rec:d.labBattle,B:null,missing:true,n:d.labBattle.acts.length+1};const B=rebuild(d.labBattle);return {rec:d.labBattle,B,n:d.labBattle.acts.length+1}}
/* 8차: 시험 저장의 지급 키(paid)는 최근 PAID_KEEP 개만 (끝난 전투의 지급 키는 다시 쓰이지 않음 — 다시 반영될 수 있는 건 지금 전투 기록뿐). 운영 저장은 그대로 */
const PAID_KEEP=600;function prunePaid(d){if(d.lab!==true||!d.paid)return 0;const ks=Object.keys(d.paid);if(ks.length<=PAID_KEEP)return 0;ks.sort((a,b)=>(d.paid[a]-d.paid[b])||0);const cut=ks.slice(0,ks.length-PAID_KEEP);cut.forEach(k=>delete d.paid[k]);return cut.length}
/* 9차: 열린 상자 기록(drops)도 최근 DROP_KEEP 개만 (안 연 상자는 모두 둠). 상자 번호 중복 방지·다시 열기 방지는 원장 opened 기록이 맡음 (boxIdOf·openBox 'no-box'). 시험 저장만 */
const DROP_KEEP=100;function pruneDrops(d){if(d.lab!==true||!Array.isArray(d.drops))return 0;const L0=LG.ledOf(d);const op=x=>x&&x.bid&&L0&&LG.hasId(L0.opened,x.bid,'O')===true;const opened=d.drops.filter(op);if(opened.length<=DROP_KEEP)return 0;
 const cut=new Set(opened.slice(0,opened.length-DROP_KEEP));d.drops=d.drops.filter(x=>!cut.has(x));return cut.size}
function endBattle(L){return L.SAVE.tx('lab-end',d=>{if(d.labBattle&&!d.labBattle.end)return {ok:false,why:'active'};d.labBattle=null;prunePaid(d);pruneDrops(d);return {ok:true}})}
/* 왕국 복귀: 100% 회복 (기존), 초필살기 게이지 0, 사냥 끝. 진행 중 전투가 있으면 거부 */
function kingdom(L){return L.SAVE.tx('lab-kingdom',d=>{if(d.labBattle&&!d.labBattle.end)return {ok:false,why:'battle'};const c=cfg();
 if(d.labCh&&d.labCh.cur&&!d.labCh.cur.over){d.labCh.cur.over=true;d.labCh.log.push({ch:d.labCh.cur.ch,attempt:d.labCh.cur.attempt,ev:'leave',at:Date.now()})}   // 6차: 챕터 도중 왕국 복귀 = 그 시도 끝 (시험 후보)
 ST.restoreAll(d,c);d.labPotionUse=0;d.labPotionUseHp=0;d.labPotionUseMp=0;SH.restock(d);/* 물약 상점: 왕국 귀환마다 새 진열 */const k=SG.kingdom(d.sg);if(k.ok)d.sg=k.state;d.labHunt=null;d.labBattle=null;return {ok:true}})}

/* ---------- 장비 ---------- */
const inBattle=d=>!!(d.labBattle&&!d.labBattle.end);
function equip(L,uid){return L.SAVE.tx('lab-equip',d=>{const r=EQ.equip(d,uid,{battleKey:inBattle(d)?d.labBattle.bid:null,allowTest:true},cfg());if(!r.ok)return r;d.eq=r.d.eq;d.hp=r.d.hp;d.mp=r.d.mp;return {ok:true,slot:r.slot}})}
function unequip(L,slot){return L.SAVE.tx('lab-unequip',d=>{const r=EQ.unequip(d,slot,{battleKey:inBattle(d)?d.labBattle.bid:null},cfg());if(!r.ok)return r;d.eq=r.d.eq;d.hp=r.d.hp;d.mp=r.d.mp;return {ok:true}})}
/* 4차: 상자 ID. 64비트 해시가 이미 쓰인 상자 ID(저장의 상자·원장 개봉 기록)와 겹치면 번호를 붙여 다시 만든다 → 서로 다른 지급이 한 상자로 합쳐져 유실되지 않음 */
function boxIdOf(k,d,hf){hf=hf||LG.hash64;const L0=LG.ledOf(d);const used=b=>(d.drops||[]).some(x=>x&&x.bid===b)||(L0&&LG.hasId(L0.opened,b,'O')===true);
 for(let i=0;i<16;i++){const b='k'+hf(i?k+'#'+i:k);if(!used(b))return b;if(i>0&&hf(k+'#'+i)===hf(k))break}
 for(let i=1;i<1000;i++){const b='k'+LG.hash64(k+'#c'+i)+i.toString(36);if(!used(b))return b}return null}
/* 4차: 상자 내용은 잠금 안에서 다시 읽은 본 저장으로 만든다 (잠금 전에 읽은 상자·직업이 그 사이 바뀌어도 그 값으로 만들지 않음) */
async function openBox(L,bid){const env=await L.ledger();const d0=read(L);if(!d0||!d0.drops.some(x=>x&&x.bid===bid))return {ok:false,why:'no-box'};if(V2()&&V2().on(d0)&&d0.kd2&&!LG.hasId(LG.ledOf(d0)&&LG.ledOf(d0).opened||'',bid,'O')&&(B2KD().bagFree(d0.kd2,d0)<=0))return {ok:false,why:'bag-full'};
 return LG.openBox(env,bid,b=>{const d=read(L);const dr=d&&d.drops.find(x=>x&&x.bid===b);if(!dr)return null;const g=genBox(dr,b,d.cls,L.opts);return g.ok?g.item:null})}
async function sell(L,uid){const env=await L.ledger();const d=read(L);const it=d&&EQ.findItem(d,uid);if(!it)return {ok:false,why:'not-in-bag'};if(d.kd2&&Array.isArray(d.kd2.lock)&&d.kd2.lock.includes(uid))return {ok:false,why:'locked'};
 const cs=EB.canSell(d,uid);if(!cs.ok)return cs;return LG.sell(env,uid)}
/* 판매 골드와 왕국 수입 기록은 원장 반영과 같은 본 저장 쓰기 (onApply) — 사이 강제 종료로 어긋나지 않음 */
const sellLogged=sell;
/* 왕국 건물 (후보표, 효과 미연결). reqId 로 같은 요청 한 번만 */
function build(L,id,reqId){return L.SAVE.tx('lab-build',d=>KD.upgrade(d,id,reqId))}
/* 전직 (시험): 자리표시 노드 허용·퀘스트는 시험 완료 표시로. 기본 직업(cls)은 그대로 */
function advanceJob(L,toId,questDone){return L.SAVE.tx('lab-job',d=>{if(inBattle(d))return {ok:false,why:'battle'};{const g=V2()&&V2().jobGate(d);if(g)return g}const r=JB.advance(d,toId,null,{allowDraft:true,questDone:new Set(questDone||[])});if(!r.ok)return r;d.job=r.job;return {ok:true,job:r.job}})}
/* 6차: 원본 v12 직업 60노드 전직 (시험). 원본은 실행 때 useJobs 로 받는다 (저장에는 경로·습득 id 만) */
function useJobs(L,C,o){o=o||{};if(!C||!C.jobs||!C.attacks)return {ok:false,why:'v12'};
 /* 7차: 원본 버전이 바뀔 때 보호 — 진행 중 전투가 v12 스킬을 쓰면 바꾸지 않음. 가진 스킬 목록은 그대로 두고, 새 원본에 없는 스킬은 missing 으로 알림 (장착돼 있으면 전투 시작이 'skill-missing' 으로 막힘) */
 /* 8차: 버전명만 보지 않고 내용 해시로 비교 (같은 버전명에 다른 내용이 와도 진행 중 전투 보호) */
 const d0=read(L);const ver=C.version||null,hash=contentHash(C),prev=L.jobs?L.jobs.hash:null;if(d0&&d0.labBattle&&!d0.labBattle.end&&(d0.labBattle.skills||[]).some(id=>/^v12:/.test(id))&&L.jobs&&(prev!==hash||(L.jobs.C.version||null)!==ver))return {ok:false,why:'battle-v12'};
 const pol=L.jobs&&prev===hash?L.jobs.policy:(L.jobs?L.jobs.policy:undefined);L.jobs={C,o,tree:J6.treeFromV12(C,o),hash};if(pol)L.jobs.policy=pol;const base=[];for(const cls of Object.keys(C.jobs))base.push(...J6.attacksFor(C,cls,[],1));J6.register(C,D,base);
 /* 다시 열 때: 저장된 v12 경로의 공격 칸도 다시 등록 (등록 안 하면 장착 스킬이 'skill-missing') */const d=read(L);if(d&&d.cls&&d.job&&d.job.src==='v12'&&Array.isArray(d.job.path)){const pn=d.job.path.map(id=>L.jobs.tree.find(n=>n.id===id)).filter(Boolean);J6.register(C,D,J6.attacksFor(C,d.cls,pn,GR.levelOf(d)))}
 const ids=new Set(C.attacks.map(a=>'v12:'+a.entry));const missing=d&&d.owned?d.owned.filter(id=>/^v12:/.test(id)&&!ids.has(id)):[];
 return {ok:true,nodes:L.jobs.tree.length,verChanged:!!(d&&d.job&&d.job.src==='v12'&&d.job.ver!==ver),contentChanged:!!(prev&&prev!==hash)||!!(d&&d.job&&d.job.src==='v12'&&d.job.hash&&d.job.hash!==hash),missing}}
function contentHash(C){const t=JSON.stringify([C.version||null,C.attacks,C.specials,C.passives,C.supers]);let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)+':'+t.length}
/* 7차: 전직 경로 → 효과 묶음 자동 연결 (시험). policy 는 회복 v3 등에서 만든 시험 한도(lab-fx3.policyFromV3), 없으면 연결 안 함 */
function autoFx(L,policy,rules){if(!L.jobs)return Promise.resolve({ok:false,why:'v12'});const d=read(L);if(!d||!d.cls)return Promise.resolve({ok:false,why:'no-char'});const P=policy||L.jobs.policy;if(!P)return Promise.resolve({ok:false,why:'no-policy'});
 const f=J6.fxGroupsFor(L.jobs.C,d,L.jobs.tree);if(!f.groups.length)return setFxPack(L,null).then(r=>Object.assign({},r,{groups:0,jobs:f.jobs}));
 return setFxPack(L,{name:'auto:'+d.cls+':'+f.jobs.join('>'),groups:f.groups,policy:P,rules:rules||L.jobs.rules||null,auto:true}).then(r=>Object.assign({},r,{groups:f.groups.length,jobs:f.jobs,skipped:f.skipped}))}
function jobPreview(L,toId){const d=read(L);if(!L.jobs||!d)return null;return J6.skillDiff(L.jobs.C,D,d,L.jobs.tree,toId)}
function advanceJob6(L,toId,questDone){if(!L.jobs)return Promise.resolve({ok:false,why:'v12'});const {C,tree,o}=L.jobs;
 return advanceJob6tx(L,toId,questDone,C,tree,o).then(r=>r&&r.ok&&L.jobs.policy?autoFx(L).then(a=>Object.assign({},r,{fx:a})):r)}
function advanceJob6tx(L,toId,questDone,C,tree,o){
 return L.SAVE.tx('lab-job6',d=>{if(inBattle(d))return {ok:false,why:'battle'};{const g=V2()&&V2().jobGate(d);if(g)return g}const r=J6.canAdvance(d,toId,tree,{allowDraft:true,questDone:new Set(questDone||[]),tree:o.tree});if(!r.ok)return r;
  const diff=J6.skillDiff(C,D,d,tree,toId);const path=(d.job&&Array.isArray(d.job.path)?d.job.path:[]).concat(toId);d.job={base:d.cls,path,bonus:{},at:Date.now(),src:'v12',ver:C.version||null,hash:L.jobs&&L.jobs.hash||null,tree:o.tree==='open'?'open':'candidate'};
  const add=diff.add.map(a=>a.engine).filter(Boolean);d.owned=[...new Set((d.owned||[]).concat(add))];return {ok:true,job:d.job,diff}})}
/* 스킬 장착: 가진 스킬만, 같은 분류(보조·주·강화·필살기) 자리를 바꾼다. 전투 중 불가 */
function equipSkill(L,id){return L.SAVE.tx('lab-skill',d=>{if(inBattle(d))return {ok:false,why:'battle'};const s=D.SKILL[id];if(!s)return {ok:false,why:'skill-missing'};if(!(d.owned||[]).includes(id))return {ok:false,why:'not-owned'};{const g=V2()&&V2().skillGate(d,id);if(g)return g}if(s.cls!==d.cls)return {ok:false,why:'lineage'};
  /* 8차: v12 스킬은 지금 전직 경로(기본 직업 + 경로 직업)의 칸만 장착 (복원·조작으로 경로 밖 스킬이 목록에 있어도 거부) */
  if(/^v12:/.test(id)&&L.jobs){const path=(d.job&&d.job.src==='v12'&&Array.isArray(d.job.path)?d.job.path:[]).map(x=>L.jobs.tree.find(n=>n.id===x)).filter(Boolean);
   const ok=J6.attacksFor(L.jobs.C,d.cls,path,50).some(a=>'v12:'+a.entry===id);if(!ok)return {ok:false,why:'not-on-path'}}
  const i=d.skills.findIndex(x=>D.SKILL[x]&&D.SKILL[x].cat===s.cat);if(i>=0)d.skills[i]=id;else d.skills.push(id);return {ok:true,skills:d.skills.slice()}})}
/* 6차: EP1 챕터 플레이 (lab-chapter). 편성이 연결된 마스터(L.master)만. 보상은 시험 값(L.chReward), 없으면 기록만 */
const BOSS=['중간 보스','군단장','최종 보스'];
function chapterView(L){const d=read(L);const P=CH.planOf(L.master);if(!P||!d)return null;const S=d.labCh||CH.newState();return {hash:P.hash,ver:P.ver,complete:P.complete,next:CH.nextOf(S,P),cur:S.cur,list:CH.status(S,P),rewards:S.rewards,log:S.log.slice(-20)}}
function startChapter(L,ch){return L.SAVE.tx('lab-chapter',d=>{if(!d.lab||!d.cls)return {ok:false,why:'no-char'};if(inBattle(d))return {ok:false,why:'battle'};const P=CH.planOf(L.master);if(!P)return {ok:false,why:'no-master'};
  if(d.labHunt&&!d.labHunt.done&&d.labHunt.mode!=='chapter'&&d.labHunt.at>0)return {ok:false,why:'hunt-active'};const S=d.labCh||(d.labCh=CH.newState());
  const r=CH.start(S,P,ch,{at:Date.now()});if(!r.ok)return r;
  if(r.nonBattle){const c=CH.complete(S,P,ch,{at:Date.now(),reward:L.chReward&&L.chReward(ch)});if(c.reward&&c.reward.gold>0)d.gold=(d.gold|0)+(c.reward.gold|0);const v2r=c.first&&V2()?V2().onChapter(d,ch,Date.now()):null;return Object.assign({ok:true,nonBattle:true,v2:v2r},c)}
  if(r.resumed&&d.labHunt&&d.labHunt.mode==='chapter'&&d.labHunt.ch===ch&&!d.labHunt.done)return {ok:true,resumed:true,at:d.labHunt.at};
  d.labHunt=CH.huntOf(P,ch,REC.newId());d.labHunt.master=L.master.id;d.labNewCh=true;
  const ra=V2()?V2().resumeAt(d,ch):0;if(ra>0&&ra<d.labHunt.encounters.length){d.labHunt.at=ra;S.cur.won=ra;S.cur.resumeAt=ra;S.log.push({ch,attempt:S.cur.attempt,ev:'resume',battle:ra+1,at:Date.now()})}   /* 2026-12-15: CH24 3전에서 멈추면 3전부터 (그 전투 시작 때 협력 상태) */
  return {ok:true,ch,battles:d.labHunt.encounters.length,attempt:S.cur.attempt,resumeAt:ra||0}})}
/* 4차 후속: 상점·물약 (시험 후보, lab-shop.js) */
const shopStock=L=>{const d=read(L);return d&&d.cls?SH.stock(d,LAB_POLICY):[]};
function buyPotion(L,pid,reqId,ex){return Promise.resolve(SH.buyPotion())}   /* 낱개 구매 막음 (물약 상점 묶음 판매) */
function buyBundle(L,offerId,reqId,ex){return L.SAVE.tx('lab-bundle-buy',d=>SH.buyBundle(d,offerId,reqId,ex))}
function usePotion(L,pid,reqId,ex){return L.SAVE.tx('lab-potion',d=>SH.usePotion(d,pid,reqId,cfg(),ex))}
const potInfo=L=>{const d=read(L);return d&&d.cls?SH.potInfo(d,cfg()):null};
function buyItem(L,slot,reqId,ex){return L.SAVE.tx('lab-shop',d=>SH.buyItem(d,slot,reqId,LAB_POLICY,ex,()=>LG.newUid('shop')))}
const boxOpened=(d,bid)=>{const Lg=LG.ledOf(d);return !!Lg&&LG.hasId(Lg.opened,bid,'O')===true};

/* 10차: 시험 후보 설정 (시험 저장 labOpts 만). ch24 A~E, potCap 1~3, kdCost A·B·C·D·D2. null 이면 그 항목을 지움(기본값으로). 전투 중에는 바꾸지 않음 */
function setLabOpts(L,o){return L.SAVE.tx('lab-opts',d=>{if(!d.lab)return {ok:false,why:'not-lab'};if(inBattle(d))return {ok:false,why:'battle'};const n=Object.assign({},d.labOpts||{});
 const set=(k,ok)=>{if(!o||!(k in o))return true;if(o[k]==null){delete n[k];return true}if(!ok(o[k]))return false;n[k]=o[k];return true};
 if(!set('ch24',v=>!!(TUNE&&TUNE.CANDS[v]))||!set('potCap',v=>[1,2,3].includes(v))||!set('kdCost',v=>!!KD.COST_PLANS[v]))return {ok:false,why:'value'};
 d.labOpts=n;return {ok:true,opts:Object.assign({},n)}})}
const B2KD=()=>isNode?require('./kd2.js'):root.BP2.KD2;
const API={setLabOpts,autoFx,chapterView,startChapter,useJobs,jobPreview,advanceJob6,equipSkill,setFxPack,prepPend,savePend,pendOf,boxIdOf,PREFIX,IDB,MV,LAB_POLICY,MYTHIC_HOLD,PRICE_MULT,price,SOURCE_OF,allowedGrades,pickGrade,genBox,nsStorage,nsLocks,cfg,superId,superLearned,registerSuper,bonusOf,battleSnap,
 shopStock,buyPotion,buyBundle,usePotion,potInfo,buyItem,useMaster,canSwapMaster,setHunt,open,read,newChar,rebuild,startBattle,act,battleView,endBattle,kingdom,equip,unequip,openBox,sell,sellLogged,build,advanceJob,boxOpened};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB=API;
if(V2())V2().bind(API);
})(typeof window!=='undefined'?window:globalThis);
