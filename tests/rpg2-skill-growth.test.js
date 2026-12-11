// Phase 28.7-2 몬스터 6종·스킬 공격력/MP 성장 — 순수 로직 검사 (Node)
// [몬스터] 확정 수치 6종, 사냥 구성 그대로, 성장 검산 (기본형 1회 147~155 EXP, 3번째 전투까지 Lv2, 끝나면 Lv3)
// [공격] 4직업 × 4스킬 × 50레벨 = 800조합: 일반·크리 범위 = round(기본 × S(L) + 무기 × 배율), 1~3마리 광역·다단, 약한 공격·불발, 결빙
//        엔진(normalHits)·화면 표시(preview) 같은 값, Lv1 은 매직 미사일·기공파 말고 기존 그대로
// [MP] 4분류 × 50레벨 = Math.round(기본 × M(L)), 사용자 표, 부족·같음, 홀수 50% 올림, 레벨업 뒤 다음 공격부터, 진행 중 공격은 소급 없음
// [최소 피해] 기존 방어력 계산 유지 (최소 1 없음, 확정 표시)
// [규칙 버전] 업데이트 전 전투(rv 없음)는 시작 당시 수치로 끝까지 (몬스터 공격력·경험치, 보조 스킬 피해, 성장 없음), 몬스터 HP·처치 그대로
const {check,done}=require('./_util');
const D=require('../rpg2/data.js'),DMG=require('../rpg2/damage.js'),BT=require('../rpg2/battle.js'),MANA=require('../rpg2/mana.js'),GR=require('../rpg2/growth.js');
const HU=require('../rpg2/hunt.js'),RNG=require('../rpg2/rng.js'),RU=require('../rpg2/rules.js'),DEF=require('../rpg2/defense.js'),ST=require('../rpg2/store.js');
const J=x=>JSON.stringify(x),eq=(a,b)=>J(a)===J(b);
RU.setMode('test');const cfg=RU.cfg();const LIVE=(()=>{RU.setMode('live');const c=RU.cfg();RU.setMode('test');return c})();

/* ---------- 몬스터 6종 ---------- */
{const W={slime:[1,[8,10],[2,2],12,[1,2]],goblin:[1,[9,12],[2,3],14,[1,2]],skeleton:[2,[12,15],[3,3],18,[3,4]],golem:[3,[16,20],[4,4],24,[5,7]],orc:[4,[22,28],[5,7],30,[7,10]],goblinKing:[5,[22,26],[5,6],45,[10,15]]};
 check(eq(Object.keys(D.MONSTERS).sort(),Object.keys(W).sort()),'몬스터 ID 6종 그대로 (slime·goblin·skeleton·golem·orc·goblinKing)');
 for(const [id,[lv,hp,atk,exp,gold]] of Object.entries(W)){const m=D.MONSTERS[id];check(m.lv===lv&&eq(m.hp,hp)&&eq(m.atk,atk)&&m.exp===exp&&eq(m.gold,gold),`${m.n} Lv${lv} HP ${hp} 공격력 ${atk} EXP ${exp} 골드 ${gold}`)}
 check(D.MONSTERS.slime.art.look==='slime'&&D.MONSTERS.goblinKing.art.boss&&D.MONSTERS.goblinKing.n==='고블린 킹','이름·그림 설정 그대로');
 check(!D.MONSTERS.slime.drop&&D.MONSTERS.skeleton.drop.p===.05&&D.MONSTERS.golem.drop.p===.1&&D.MONSTERS.orc.drop.p===.1&&D.MONSTERS.goblinKing.drop.p===.1,'장비 드롭 확률 그대로 (5·10·10·10%)');
 const r=RNG.seeded(3),seen={};for(let i=0;i<3000;i++)for(const id in W){const s=HU.spawn(id,r);(seen[id]=seen[id]||new Set()).add(s.hp)}
 check(Object.keys(W).every(id=>Math.min(...seen[id])===W[id][1][0]&&Math.max(...seen[id])===W[id][1][1]),'HP 범위 안 정수 난수 (기존 방식)');
 // 사냥 구성
 const h=HU.createBasic(RNG.seeded(1));check(h.encounters.length===5&&h.encounters.reduce((a,e)=>a+e.ids.length,0)===7&&['slime','goblin'].includes(h.encounters[0].ids[0])&&h.encounters[1].ids[0]==='skeleton'&&h.encounters[2].ids[0]==='golem'&&eq(h.encounters[3].ids,['skeleton','skeleton'])&&h.encounters[4].ids[0]==='goblinKing'&&D.MONSTERS[h.encounters[4].ids[1]].lv<=2,'기본형 5회 전투·7마리 구성 그대로');
 const x=HU.createExplore(RNG.seeded(2),0);const cnt={};x.mons.forEach(m=>cnt[m.id]=(cnt[m.id]||0)+1);check(x.mons.length===15&&cnt.slime===4&&cnt.goblin===4&&cnt.skeleton===3&&cnt.golem===2&&cnt.orc===2&&x.W===20&&x.H===20,'탐험형 20×20·15마리 구성 그대로 '+J(cnt));
 // 성장 검산: 기본형 1회 모두 처치
 const ex=[[12,14],[18,18],[24,24],[36,36],[57,63]];let lo=0,hi=0;
 for(let s=1;s<=200;s++){const hh=HU.createBasic(RNG.seeded(s));const per=hh.encounters.map(e=>e.ids.reduce((a,id)=>a+D.MONSTERS[id].exp,0));per.forEach((v,i)=>{if(v<ex[i][0]||v>ex[i][1])lo=-1e9});const t=per.reduce((a,b)=>a+b,0);if(t<147||t>155)hi=-1e9;
  const after3=per[0]+per[1]+per[2];if(GR.levelFromTotalExp(after3)!==2||GR.levelFromTotalExp(t)!==3)hi=-1e9}
 check(lo===0&&hi===0,'검산: 전투별 12~14·18·24·36·57~63, 합 147~155 EXP, 3번째 전투 뒤 Lv2, 끝나면 Lv3 (시드 200개)')}

/* ---------- 공격 스킬 성장 800조합 ---------- */
const OLD={mage_missile:[[1,3],[5,5]],mage_fireball:[[3,5],[8,8]],mage_bigfire:[[5,8],[10,10]],mage_meteor:[[10,13],[15,25]],archer_shot:[[2,5],[6,6]],archer_triple:[[3,5],[6,6]],archer_rain:[[5,6],[7,7]],archer_frozen:[[10,15],[17,20]],
 sword_slash:[[3,3],null],sword_x:[[5,5],null],sword_earth:[[7,7],[12,12]],sword_flash:[[13,13],[30,30]],tao_ki:[[1,2],[6,7]],tao_lotus:[[3,4],[9,10]],tao_dragon:[[5,6],[11,12]],tao_taiji:[[10,12],[20,25]]};
{const bad=D.SKILLS.filter(s=>{const o=OLD[s.id];if(s.id==='mage_missile')return !(eq(s.dmg,[2,4])&&eq(s.crit,[5,5]));if(s.id==='tao_ki')return !(eq(s.dmg,[2,3])&&eq(s.crit,[6,7]));return !(eq(s.dmg,o[0])&&eq(s.crit,o[1]))});
 check(D.SKILLS.length===16&&!bad.length,'16종 피해 범위: 매직 미사일 2~4·기공파 2~3 (크리 5·6~7 그대로), 나머지 14종 그대로 '+J(bad.map(s=>s.id)));
 check(eq(cfg.weaponMult,{sub:1,main:1.2,power:1.5,ult:2})&&D.SKILL.archer_triple.wmult===.4&&D.SKILL.archer_rain.wmult===.25,'무기 배율 그대로 (보조 1·메인 1.2·강화 1.5·필살기 2, 연속 활 0.4·화살 비 0.25)');
 check(eq([1,15,30,45,50].map(L=>+GR.skillMult(L).toFixed(2)),[1,3.24,5.64,8.04,8.84])&&GR.skillMult(60)===GR.skillMult(50)&&GR.skillMult(0)===1,'S(L): Lv1 1·Lv15 3.24·Lv30 5.64·Lv45 8.04·Lv50 8.84, 1~50 제한');}
const mons=n=>Array.from({length:n},(_,i)=>({uid:'m'+i,hp:9999}));
const MIN=()=>RNG.fixed([0]),MAX=()=>RNG.fixed([.99999]);
let combos=0,vals=0;const bad=[];
for(const s of D.SKILLS)for(let L=1;L<=50;L++){combos++;const w=1,S=1+0.16*(L-1),wm=s.wmult!=null?s.wmult:cfg.weaponMult[s.cat];const f=b=>Math.round(b*S+w*wm),fp=(b,k)=>Math.round((b*S+w*wm)*k);
 const P=DMG.preview(s,{lv:L,weaponAtk:w,cfg});
 // 단일 (1마리) 일반·크리 최소·최대
 for(const [cr,R] of [[false,s.dmg],[true,s.crit]]){if(!R)continue;
  if(s.volley){const a=DMG.normalHits(s,mons(1),null,{r:MIN(),weaponAtk:w,cfg,lv:L,crit:cr}).hits,b=DMG.normalHits(s,mons(1),null,{r:MAX(),weaponAtk:w,cfg,lv:L,crit:cr}).hits;vals+=2;
   if(a.length!==3||!a.every(h=>h.dmg===f(R[0]))||!b.every(h=>h.dmg===f(R[1])))bad.push([s.id,L,'volley1',cr])}
  else if(s.rain){const a=DMG.normalHits(s,mons(1),null,{r:MIN(),weaponAtk:w,cfg,lv:L,crit:cr}).hits;vals++;if(a.length!==cfg.rain.arrows[1][0]||!a.every(h=>!h.miss&&h.dmg===f(R[0])))bad.push([s.id,L,'rain1',cr])}
  else{const a=DMG.normalHits(s,mons(1),null,{r:MIN(),weaponAtk:w,cfg,lv:L,crit:cr}).hits[0],b=DMG.normalHits(s,mons(1),null,{r:MAX(),weaponAtk:w,cfg,lv:L,crit:cr}).hits[0];vals+=2;
   if(a.dmg!==f(R[0])||b.dmg!==f(R[1]))bad.push([s.id,L,'single',cr,a.dmg,f(R[0])])}
  const pv=cr?P.single.crit:P.single.dmg;if(!eq(pv,[f(R[0]),f(R[1])]))bad.push([s.id,L,'preview',cr])}
 // 2·3마리
 for(const n of [2,3]){const a=DMG.normalHits(s,mons(n),null,{r:MIN(),weaponAtk:w,cfg,lv:L,crit:false}).hits;vals++;
  if(s.volley){const R=n===3?s.volley.dmg3:s.dmg;if(a.length!==s.volley.shots[n].reduce((x,y)=>x+y,0)||!a.every(h=>h.dmg===f(R[0])))bad.push([s.id,L,'volley',n])}
  else if(s.rain){if(!a.every(h=>h.dmg===f(s.dmg[0])))bad.push([s.id,L,'rain',n])}
  else if(s.aoe&&s.aoe.type==='pct'){if(a.length!==n||!a.every(h=>h.dmg===fp(s.dmg[0],s.aoe.pct[n]))||!eq(P.aoe[n].dmg[0],fp(s.dmg[0],s.aoe.pct[n])))bad.push([s.id,L,'aoe',n])}
  else if(s.aoe&&s.aoe.type==='split'){const tot=a.reduce((x,h)=>x+h.dmg,0);if(a.length!==n||tot!==f(s.dmg[0]))bad.push([s.id,L,'split',n,tot,f(s.dmg[0])])}
  else if(a.length!==1||a[0].dmg!==f(s.dmg[0]))bad.push([s.id,L,'singleN',n])}
 // 약한 공격: 비크리 정상 raw 의 20%, 반올림, 최소 1
 const wk=DMG.weakHits(s,mons(1),null,{r:MIN(),weaponAtk:w,cfg,lv:L}).hits;vals++;
 if(!s.volley&&!s.rain&&wk[0].dmg!==Math.max(1,Math.round((s.dmg[0]*S+w*wm)*.2)))bad.push([s.id,L,'weak',wk[0].dmg])}
check(combos===800&&!bad.length,`공격 스킬 ${combos}조합 (값 ${vals}개): 일반·크리·1~3마리 광역·다단·약한 공격 = round(기본 × S(L) + 무기 × 배율), 화면 표시 같은 값 `+J(bad.slice(0,5)));
{// Lv1 = 기존 규칙 (보조 2종 말고)
 const s=D.SKILL.mage_fireball;const a=DMG.normalHits(s,mons(1),null,{r:MIN(),weaponAtk:1,cfg,lv:1,crit:false}).hits[0];const b=DMG.normalHits(s,mons(1),null,{r:MIN(),weaponAtk:1,cfg,crit:false}).hits[0];
 check(a.dmg===Math.round(3+1.2)&&b.dmg===a.dmg,'Lv1 파이어볼 3 + 1.2 = 4 (기존과 같음), 레벨을 안 주면 Lv1');
 check(DMG.normalHits(D.SKILL.sword_slash,mons(1),null,{r:MIN(),weaponAtk:1,cfg,lv:50,crit:false}).hits[0].dmg===Math.round(3*8.84+1),'Lv50 검 베기 3 × 8.84 + 1 = 28 (무기에는 성장 배율 없음)');
 check(DMG.normalHits(D.SKILL.sword_slash,mons(1),null,{r:MIN(),weaponAtk:1,cfg,lv:99,crit:false}).hits[0].dmg===28,'Lv 상한 50');
 // 불발: 피해 없음, 결빙: 정상 공격에서만 50% 그대로
 const B=BT.createBattle({rng:RNG.fixed([.99]),cfg,player:{cls:'archer',lv:20,hp:45,maxHp:45,mp:99,maxMp:99,weaponAtk:1},skills:['archer_frozen'],monsters:[{uid:'a',id:'golem',hp:200}]});
 const f=B.playerAttack('archer_frozen','fail');check(f.outcome==='fail'&&f.hits.length===0&&B.mons[0].hp===200,'불발: 피해 0');
 const r=RNG.seeded(5);let fz=0;for(let i=0;i<4000;i++)if(DMG.rollStatus(D.SKILL.archer_frozen,[{uid:'a',miss:false}],r).length)fz++;check(Math.abs(fz/4000-.5)<.03,'결빙 50% 그대로');}

/* ---------- MP 성장 ---------- */
{const T={1:[0,5,10,20],5:[0,7,13,26],10:[0,9,17,34],15:[0,11,21,42],20:[0,13,25,50],25:[0,15,29,58],30:[0,17,33,66],35:[0,19,37,74],40:[0,21,41,82],45:[0,23,45,90],50:[0,25,49,98]};
 const cats=['sub','main','power','ult'],sk=c=>D.SKILLS.find(s=>s.cls==='mage'&&s.cat===c);
 check(Object.entries(T).every(([L,v])=>eq(cats.map(c=>MANA.cost(sk(c),cfg,+L)),v)),'MP 사용자 표 (Lv1·5·10·…·50) 일치');
 let n=0,b2=[];for(const c of cats)for(let L=1;L<=50;L++){n++;const base={sub:0,main:5,power:10,ult:20}[c];if(MANA.cost(sk(c),cfg,L)!==Math.round(base*(1+0.08*(L-1))))b2.push([c,L])}
 check(n===200&&!b2.length,'4분류 × 50레벨 = Math.round(기본 × M(L)) '+J(b2.slice(0,3)));
 check(MANA.cost(sk('main'),cfg)===5&&MANA.cost(sk('ult'),cfg,77)===98,'레벨 없으면 Lv1, 상한 50');
 const m=sk('main');check(MANA.canUse(7,m,cfg,5).ok&&!MANA.canUse(6,m,cfg,5).ok&&MANA.canUse(6,m,cfg,5).cost===7,'Lv5 메인 7: MP 7 이면 시작, 6 이면 부족');
 check(MANA.spend(m,'fail',cfg,null,5)===4&&MANA.spend(m,'weak',cfg,null,5)===4&&MANA.spend(m,'success',cfg,null,5)===7,'홀수 7 의 50% → 올림 4, 성공 100% 7');
 check(MANA.spend(sk('sub'),'success',cfg,null,50)===0,'보조 0');
 // 전투: 레벨업 뒤 다음 공격부터, 진행 중 공격은 시작 레벨
 const B=BT.createBattle({rng:RNG.fixed([.5]),cfg,player:{cls:'mage',lv:4,hp:150,maxHp:150,mp:100,maxMp:100,weaponAtk:1},skills:['mage_fireball'],monsters:[{uid:'a',id:'orc',hp:900}]});
 const st=B.begin('mage_fireball');check(st.ok&&B.cur.lv===4,'시작 레벨 기록 (Lv4)');B.player.lv=5;const a=B.playerAttack('mage_fireball','success');
 check(a.mp.spent===Math.round(5*(1+.08*3))&&a.mp.spent===6,'진행 중 공격은 시작한 레벨(Lv4) MP 6 (레벨업 소급 없음)');
 const dmg4=Math.round((3*(1+.16*3)+1.2)),hit=a.hits[0];check(hit.dmg>=dmg4,'진행 중 공격 피해도 시작 레벨 기준');
 B.monsterTurn('evade');const st2=B.begin('mage_fireball');check(st2.ok&&B.cur.lv===5&&B.canUse('mage_fireball').cost===7,'다음 공격부터 새 레벨 (Lv5 MP 7)');
 const snap=B.snapshot();const B2=BT.createBattle({rng:RNG.fixed([.5]),cfg,player:{cls:'mage',lv:6,hp:150,maxHp:150,mp:100,maxMp:100,weaponAtk:1},skills:['mage_fireball'],monsters:[{uid:'a',id:'orc',hp:900}]});
 B2.restore(snap);check(B2.cur.lv===5&&B2.playerAttack('mage_fireball','success').mp.spent===7,'복구: 진행 중 공격은 기록된 레벨 그대로 (Lv5 MP 7)');}

/* ---------- 최소 피해 (기존 방어력 계산 유지) ---------- */
{const q=new Set();const d=DEF.monsterDamage([2],0,'great',LIVE,q);check(d.dmg===0&&!q.has(7)&&LIVE.u.minHit1===false,'방어 성공 20%: 2 × 0.2 = 0.4 → 0 (최소 1 없음, 확정 표시)');
 check(DEF.monsterDamage([2,3],0,'normal',LIVE).dmg===3&&DEF.monsterDamage([5],6,'fail',LIVE).dmg===0&&DEF.monsterDamage([6],0,'evade',LIVE).dmg===0,'합산 → 방어력 차감(0 미만 0) → 배율 → 반올림 그대로');
 check(eq(RU.CONFIRMED.defense.map(t=>t[2]),[1,.8,.6,.4,.2,0]),'방어 배율 100·80·60·40·20·0% 그대로');
 const und=RU.PENDING.filter(([,,k])=>LIVE.u[k]==null).map(([n])=>n);check(!und.includes(7)&&!und.includes(16)&&und.includes(6)&&und.includes(4)===false,'확정: 7(최소 피해)·16(스킬 드롭). 6(다수 방어력 차감) 등 다른 방어 미정은 그대로 '+J(und));}

/* ---------- 규칙 버전: 업데이트 전 전투 ---------- */
{const mk=rv=>BT.createBattle({rng:RNG.fixed([0]),cfg,rv,player:{cls:'tao',lv:10,hp:300,maxHp:300,mp:200,maxMp:200,weaponAtk:1},skills:['tao_ki','tao_lotus'],monsters:[{uid:'a',id:'goblinKing',hp:50,maxHp:50},{uid:'b',id:'slime',hp:3,maxHp:17}]});
 const B=mk();check(B.rv===D.RULE_VERSION&&B.rv===2&&eq(B.mons[0].atk,[5,6]),'새 전투: 규칙 2 (고블린 킹 공격력 5~6)');
 const old=mk();const snap=old.snapshot();delete snap.rv;   // Phase 28.7-1 이전 스냅숏 형식
 const R=mk();R.restore(snap);check(R.rv===1&&eq(R.mons[0].atk,[12,12])&&eq(R.mons[1].atk,[3,3])&&R.mons[0].hp===50&&R.mons[0].maxHp===50&&R.mons[1].maxHp===17,'rv 없는 전투 기록 → 규칙 1: 옛 공격력(12·3), 몬스터 HP·최대 HP 기록 그대로');
 const h=R.playerAttack('tao_ki','success');check(h.hits[0].crit&&h.hits[0].dmg===6*1+1&&R.skills.find(s=>s.id==='tao_ki').dmg[0]===1,'규칙 1: 기공파 1~2·성장 없음 (Lv10 이어도 크리 6 × 1 + 무기 1 = 7)');
 const m=R.monsterTurn('fail');check(m.sum===12+3,'규칙 1: 몬스터 공격력 12+3');
 check(R.begin('tao_lotus').ok&&R.canUse('tao_lotus').cost===5,'규칙 1: MP 기본값 (Lv10 이어도 5)');
 const s2=R.snapshot();check(s2.rv===1,'다시 저장해도 규칙 1 유지');
 check(HU.rollReward('slime',RNG.seeded(1),{rv:1}).exp===1&&HU.rollReward('slime',RNG.seeded(1)).exp===12,'규칙 1 처치 경험치는 옛 값 (슬라임 1), 새 전투는 12');}
done('rpg2-skill-growth');
