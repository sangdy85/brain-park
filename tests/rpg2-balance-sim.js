// Phase 28.7-2 밸런스 시뮬레이션 (CI 단계 아님, 보고서 docs/rpg2-phase28-7-2-balance-report.md 자료용)
//   node tests/rpg2-balance-sim.js [N=1000] [part=all|main|strat|repeat] > /tmp/balance.json
// 실제 엔진 그대로: rpg2/battle.js 전투·피해·MP, hunt.js 기본형 사냥 구성·처치 보상(rollKills: 경험치·골드·장비·스킬 드롭, 판정 기록과 같은 씨앗 규칙),
//   store.js pay(경험치 → 레벨업 100% 회복)·recoverWin(승리 10%)·restoreAll(왕국 100%)·setSkills(장착 제한).
//   전투 중 레벨업 뒤 전투 엔진 값을 캐릭터 값에 맞추는 것은 ui.js syncFromChar 와 같은 순서 (판정 반영 → 레벨업 회복 → 승리 회복 → 엔진 동기화).
// 이 파일은 수치를 바꾸지 않는다. 비교용 구성 A·B 는 이 프로세스 안의 데이터 사본만 잠시 바꿔 돌린다 (저장소·게임 파일 변경 없음).
// 자동 시뮬레이션 가정이며 실제 어린이 결과가 아니다. 실제 플레이 시간은 추정하지 않는다.
const path=require('path');
const R=p=>require(path.join(__dirname,'../rpg2',p));
const RNG=R('rng.js'),RU=R('rules.js'),D=R('data.js'),BT=R('battle.js'),HU=R('hunt.js'),ST=R('store.js'),GR=R('growth.js'),REC=R('recovery.js');
const N=+process.argv[2]||1000,PART=process.argv[3]||'all',MAX_ATK=200,SEED0=28720;

/* ---------- 구성 (A·B 는 비교 전용) ---------- */
const NEW_MON=JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(D.MONSTERS).map(([k,m])=>[k,{hp:m.hp,atk:m.atk,exp:m.exp}]))));
const OLD_MON={slime:{hp:[15,20],atk:[3,3],exp:1},goblin:{hp:[15,20],atk:[4,4],exp:1},skeleton:{hp:[20,25],atk:[5,5],exp:2},golem:{hp:[30,35],atk:[7,7],exp:3},orc:{hp:[30,35],atk:[7,10],exp:5},goblinKing:{hp:[50,50],atk:[12,12],exp:7}};
const NEW_DMG={mage_missile:D.SKILL.mage_missile.dmg.slice(),tao_ki:D.SKILL.tao_ki.dmg.slice()};
const OLD_DMG={mage_missile:D.R1.skillDmg.mage_missile.slice(),tao_ki:D.R1.skillDmg.tao_ki.slice()};
const CONFIGS={A:{n:'이전 몬스터·이전 스킬 + 새 성장(S(L)·M(L))',mon:OLD_MON,dmg:OLD_DMG},B:{n:'새 몬스터 + 이전 보조 스킬 피해 + 새 성장',mon:NEW_MON,dmg:OLD_DMG},C:{n:'승인 최종 (새 몬스터·새 보조 스킬 피해·새 성장)',mon:NEW_MON,dmg:NEW_DMG}};
function useConfig(k){const g=CONFIGS[k];for(const [id,m] of Object.entries(g.mon)){const t=D.MONSTERS[id];t.hp=m.hp.slice();t.atk=m.atk.slice();t.exp=m.exp}
 for(const [id,v] of Object.entries(g.dmg))D.SKILL[id].dmg=v.slice()}

/* ---------- 방어 분포 (가정) ---------- */
const TIERS=['fail','slight','normal','good','great','evade'];   // 피해 100·80·60·40·20·0%
const DEF={qa:[15,15,25,20,15,10],beginner:[35,25,20,15,5,0],allSuccess:[0,0,0,0,0,100],allFail:[100,0,0,0,0,0]};
const pickTier=(r,w)=>{let x=r()*100;for(let i=0;i<6;i++){x-=w[i];if(x<0)return TIERS[i]}return TIERS[5]};

/* ---------- 전략 ---------- */
const STRATS={
 sub:'보조 스킬만',
 main:'주력 스킬 중심 (주력을 쓸 MP 가 있으면 주력, 없으면 보조)',
 mp:'MP 에 따라 강한 등급부터 (궁극기 → 강화 → 주력 → 보조 중 지금 쓸 수 있는 가장 높은 등급)',
 survive:'생존 우선 (HP 50% 이상이면 보조로 MP 를 아끼고, 50% 미만이면 쓸 수 있는 가장 높은 등급으로 빨리 끝냄)'};
function choose(strat,B,ids){const use=ids.filter(id=>B.canUse(id).ok);if(!use.length)return null;const by=c=>use.find(id=>D.SKILL[id].cat===c);
 const best=()=>by('ult')||by('power')||by('main')||by('sub')||use[0];
 if(strat==='sub')return by('sub')||use[0];
 if(strat==='main')return by('main')||by('sub')||use[0];
 if(strat==='mp')return best();
 if(strat==='survive')return B.player.hp>=B.player.maxHp*.5?(by('sub')||use[0]):best();
 return use[0]}
function equipBest(d,c){const ids=D.CAT_ORDER.map(cat=>D.SKILLS.find(s=>s.cls===d.cls&&s.cat===cat&&d.owned.includes(s.id))).filter(Boolean).map(s=>s.id);ST.setSkills(d,ids,c);return d.skills.slice()}
const seedOf=REC.seedOf;
const hseed=s=>parseInt(ST.hash(s),16)>>>0||1;

/* ---------- 새 캐릭터 (Lv1, 기본 무기 +1, 방어구 없음, 소비 아이템 없음) ---------- */
function newChar(cls,c,own){const d=ST.load({getItem:()=>null});ST.chooseClass(d,cls,c);if(own==='all')for(const s of D.SKILLS)if(s.cls===cls)ST.grantSkill(d,s.id);ST.restoreAll(d,c);return d}

/* 기본형 사냥 1회 (5 전투). 처치 보상·레벨업·승리 회복은 실제 저장 순서와 같게 */
function hunt(d,o,c,r,hk){const ids=d.skills.slice();const h=HU.createBasic(r);
 const res={result:'win',at:0,deathAt:null,atk:0,mgFail:0,dmgTaken:0,expBy:[],lvBy:[],skillsGot:[],lvAtStart:GR.levelOf(d)};
 for(let e=0;e<h.encounters.length;e++){const enc=h.encounters[e],key=`${hk}:${e}`;let ex=0;
  const B=BT.createBattle({rng:r,cfg:c,rv:D.RULE_VERSION,player:{cls:d.cls,lv:GR.levelOf(d),hp:d.hp,maxHp:ST.maxHp(d),mp:ST.curMp(d,c),maxMp:ST.maxMp(d,c),weaponAtk:ST.weaponAtk(d),def:ST.armorDef(d)},skills:ids,owned:d.owned.slice(),monsters:enc.ids.map((id,i)=>HU.spawn(id,r,'m'+i))});
  let a=0;
  while(B.phase==='player'&&a<MAX_ATK){const sid=choose(o.strat,B,ids);if(!sid)break;const st=B.begin(sid);if(!st||!st.ok)break;
   const ok=r()<o.succ;if(!ok)res.mgFail++;const out=B.playerAttack(sid,ok?'success':'fail');a++;if(!out)break;
   // 판정 반영: 캐릭터 HP·MP ← 전투, 처치 보상 지급(경험치 → 레벨업 회복), 승리면 10% 회복, 그 뒤 엔진을 캐릭터 값에 맞춤
   d.hp=B.player.hp;if(B.manaOn)d.mp=B.player.mp;
   const pays=HU.rollKills(out.killed.map(uid=>({uid,id:B.mons.find(x=>x.uid===uid).id})),d,{key,seedOf,rv:B.rv});
   for(const [k,rw] of pays){ex+=rw.exp|0;const before=d.owned.length;ST.pay(d,k,rw,c);if(d.owned.length>before)res.skillsGot.push({id:rw.skill.id,cat:rw.skill.cat,battle:e+1,first:!!rw.skill.first})}
   if(B.phase==='win')ST.recoverWin(d,'win:'+key,c);
   B.player.lv=GR.levelOf(d);B.player.maxHp=ST.maxHp(d);if(B.manaOn)B.player.maxMp=ST.maxMp(d,c);B.player.hp=Math.min(B.player.maxHp,d.hp);if(B.manaOn)B.player.mp=Math.min(B.player.maxMp,d.mp);
   if(B.phase==='monster'){const hp0=B.player.hp;B.monsterTurn(pickTier(r,DEF[o.def]));res.dmgTaken+=hp0-B.player.hp;d.hp=B.player.hp}}
  res.atk+=a;res.expBy.push(ex);res.lvBy.push(GR.levelOf(d));
  if(B.phase==='lose'){res.result='lose';res.deathAt=e+1;break}
  if(B.phase!=='win'){res.result='stalled';res.deathAt=e+1;break}
  res.at=e+1}
 res.endHp=d.hp;res.endMp=d.mp;res.maxHp=ST.maxHp(d);res.maxMp=ST.maxMp(d,c);res.lv=GR.levelOf(d);res.exp=d.exp;return res}

/* ---------- 통계 ---------- */
const q=(a,p)=>{if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.ceil(p*s.length)-1)]};
const st=a=>a.length?{mean:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2),median:q(a,.5),p90:q(a,.9)}:null;
const dist=a=>a.reduce((o,v)=>(o[v]=(o[v]||0)+1,o),{});
function summarize(rs){const c=k=>rs.filter(x=>x.result===k).length;const W=c('win');
 return {runs:rs.length,win:W,winRate:+(W/rs.length*100).toFixed(1),lose:c('lose'),stalled:c('stalled'),deathAt:dist(rs.filter(x=>x.deathAt).map(x=>x.deathAt)),
  attacks:st(rs.map(x=>x.atk)),attacksWin:st(rs.filter(x=>x.result==='win').map(x=>x.atk)),mgFail:st(rs.map(x=>x.mgFail)),dmgTaken:st(rs.map(x=>x.dmgTaken)),
  endHpPct:st(rs.map(x=>Math.round(x.endHp/x.maxHp*100))),endMpPct:st(rs.filter(x=>x.maxMp).map(x=>Math.round((x.endMp||0)/x.maxMp*100))),
  exp:st(rs.map(x=>x.exp)),lv:dist(rs.map(x=>x.lv)),
  expByBattleWin:rs.filter(x=>x.result==='win').length?[0,1,2,3,4].map(i=>st(rs.filter(x=>x.result==='win').map(x=>x.expBy[i]))):null,
  lv2AfterBattle3:(()=>{const w=rs.filter(x=>x.lvBy.length>=3);return w.length?+(w.filter(x=>x.lvBy[2]>=2).length/w.length*100).toFixed(1):null})(),
  lv3AtClear:(()=>{const w=rs.filter(x=>x.result==='win');return w.length?+(w.filter(x=>x.lv>=3).length/w.length*100).toFixed(1):null})(),
  expTotalWin:st(rs.filter(x=>x.result==='win').map(x=>x.expBy.reduce((s,v)=>s+v,0))),
  skill:{anyRate:+(rs.filter(x=>x.skillsGot.length).length/rs.length*100).toFixed(1),main:+(rs.filter(x=>x.skillsGot.some(s=>s.cat==='main')).length/rs.length*100).toFixed(1),
   power:+(rs.filter(x=>x.skillsGot.some(s=>s.cat==='power')).length/rs.length*100).toFixed(1),ult:+(rs.filter(x=>x.skillsGot.some(s=>s.cat==='ult')).length/rs.length*100).toFixed(1),
   firstMainBattle:dist(rs.map(x=>{const m=x.skillsGot.find(s=>s.cat==='main');return m?m.battle:'none'}))}}}

const out={note:'자동 시뮬레이션 가정 (실제 어린이 결과 아님, 실제 플레이 시간 추정 없음). Lv6~50 밸런스는 확정 대상 아님',N,MAX_ATK,SEED0,
 seedRule:'run 씨앗 = hash(`${SEED0}|${part}|${cls}|${succ}|${def}|${strat}|${i}`) — 구성 A·B·C 는 같은 씨앗을 쓴다 (구성 키는 씨앗에 넣지 않음)',
 fixed:'4직업, Lv1 시작, 기본 무기 공격 +1, 방어구 없음, 소비 아이템 없음, 레벨업 100% 회복, 승리 10% 회복, 기본형 사냥 5전투, 실제 보상(경험치·골드·장비·스킬 드롭)',
 configs:Object.fromEntries(Object.entries(CONFIGS).map(([k,v])=>[k,v.n])),defense:{tiers:TIERS,dist:DEF},strategies:STRATS,rows:[],repeat:[]};
RU.setMode('live');const cfg=RU.cfg();
const seedFor=(...a)=>hseed([SEED0,...a].join('|'));

/* 1) 주 비교: 시작 스킬만 (보조 스킬 1개) · 구성 A/B/C · 성공률 · 방어 분포 · 직업 */
if(PART==='all'||PART==='main')for(const conf of ['A','B','C']){useConfig(conf);
 for(const def of Object.keys(DEF))for(const succ of [.5,.7,.9,1])for(const cls of D.CLASS_ORDER){const rs=[];
  for(let i=0;i<N;i++){const r=RNG.seeded(seedFor('main',cls,succ,def,'sub',i));const d=newChar(cls,cfg,'starter');rs.push(hunt(d,{strat:'sub',succ,def},cfg,r,`h${i}`))}
  out.rows.push(Object.assign({part:'main',conf,own:'starter',strat:'sub',def,succ,cls},summarize(rs)))}}
useConfig('C');
/* 2) 전략 비교 (구성 C): 첫 사냥 뒤 왕국에서 얻은 스킬 장착 후 두 번째 사냥 / 전체 보유(비교용) */
if(PART==='all'||PART==='strat')for(const own of ['equip2','all'])for(const strat of Object.keys(STRATS))for(const def of ['qa','beginner'])for(const succ of [.5,.7,.9,1])for(const cls of D.CLASS_ORDER){const rs=[];let h1Win=0,equipped={main:0,power:0,ult:0};
 for(let i=0;i<N;i++){const r=RNG.seeded(seedFor('strat',cls,succ,def,strat+own,i));const d=newChar(cls,cfg,own==='all'?'all':'starter');
  if(own==='equip2'){const h1=hunt(d,{strat:'sub',succ,def},cfg,r,`a${i}`);if(h1.result==='win')h1Win++;ST.restoreAll(d,cfg)}
  const ids=equipBest(d,cfg);for(const k of ['main','power','ult'])if(ids.some(id=>D.SKILL[id].cat===k))equipped[k]++;
  rs.push(hunt(d,{strat,succ,def},cfg,r,`b${i}`))}
 out.rows.push(Object.assign({part:'strat',conf:'C',own,strat,def,succ,cls,firstHuntWin:own==='equip2'?h1Win:null,equippedPct:Object.fromEntries(Object.entries(equipped).map(([k,v])=>[k,+(v/N*100).toFixed(1)]))},summarize(rs)))}
/* 3) 반복 사냥 (구성 C): 사냥마다 왕국 복귀(100% 회복) → 보유 스킬 중 등급별 최고 장착 → 다음 사냥, 최대 10회. 패배해도 얻은 경험치·스킬은 남는다 */
if(PART==='all'||PART==='repeat')for(const def of ['qa','beginner'])for(const succ of [.7,.9])for(const cls of D.CLASS_ORDER){const H=10,runs=[];
 for(let i=0;i<N;i++){const r=RNG.seeded(seedFor('rep',cls,succ,def,'mp',i));const d=newChar(cls,cfg,'starter');const o={byHunt:[],until:{main:null,power:null,ult:null}};
  for(let h=1;h<=H;h++){equipBest(d,cfg);const x=hunt(d,{strat:'mp',succ,def},cfg,r,`r${i}:${h}`);ST.restoreAll(d,cfg);
   for(const k of ['main','power','ult'])if(o.until[k]==null&&d.owned.some(id=>D.SKILL[id].cat===k))o.until[k]=h;
   o.byHunt.push({win:x.result==='win',lv:x.lv,atk:x.atk})}
  runs.push(o)}
 const row={part:'repeat',conf:'C',strat:'mp',def,succ,cls,runs:N,hunts:H,
  winRateByHunt:Array.from({length:H},(_,h)=>+(runs.filter(o=>o.byHunt[h].win).length/N*100).toFixed(1)),
  lvByHunt:Array.from({length:H},(_,h)=>st(runs.map(o=>o.byHunt[h].lv))),
  attacksByHunt:Array.from({length:H},(_,h)=>st(runs.map(o=>o.byHunt[h].atk)).median),
  huntsUntil:Object.fromEntries(['main','power','ult'].map(k=>{const v=runs.map(o=>o.until[k]).filter(x=>x!=null);return [k,{gotWithin10:+(v.length/N*100).toFixed(1),stat:st(v)}]}))};
 out.repeat.push(row)}
console.log(JSON.stringify(out));
