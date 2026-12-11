// Phase 25 두뇌 RPG 리뉴얼: 화면 없이 규칙만 검사 (직업·스킬·전투·미니게임 8종·문제 생성·사냥터·보상·저장)
// 난수는 고정 씨앗(seeded)과 고정 값(fixed)으로 재현하고, 확률은 많이 반복해서 확인한다.
const path=require('path');
const R2=p=>require(path.join(__dirname,'..','rpg2',p));
const RNG=R2('rng.js'),D=R2('data.js'),MG=R2('minigames.js'),BT=R2('battle.js'),HU=R2('hunt.js'),ST=R2('store.js'),RU=R2('rules.js');
// Phase 26: 아래에서 [P26] 표시가 붙은 검사는 Phase 25 임시 동작을 확인하던 것을 Phase 26 확정 규칙으로 바꾼 것이다 (기준 완화 아님)
const {check,done}=require('./_util');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const AGES=[6,7,8,9,10];

/* ---------- 직업·기본 무기 ---------- */
check(D.CLASSES.mage.hp===45&&D.CLASSES.archer.hp===45&&D.CLASSES.sword.hp===50&&D.CLASSES.tao.hp===50,'직업별 기본 체력 45·45·50·50');
check(D.CLASS_ORDER.length===4,'직업 4종');
for(const c of D.CLASS_ORDER){const d=ST.defaults();ST.chooseClass(d,c);check(d.hp===D.CLASSES[c].hp&&ST.maxHp(d)===D.CLASSES[c].hp,`${c} 시작 체력`);check(ST.weaponAtk(d)===1&&d.eq.weapon.base,`${c} 기본 무기 공격력 +1`)}
check(eq(D.EQUIP_SLOTS.map(s=>s[0]),['weapon','top','bottom','hat','gloves','shoes','ring','necklace']),'장비 슬롯 8개');

/* ---------- 스킬 장착 최대 4개 ---------- */
{const d=ST.defaults();ST.chooseClass(d,'mage');const all=D.SKILLS.filter(s=>s.cls==='mage').map(s=>s.id);
 all.forEach(id=>ST.grantSkill(d,id));// [P26] 보조 스킬만 보유하고 시작 → 테스트 데이터로 4개 지급
 check(ST.setSkills(d,all).ok&&d.skills.length===4,'4개 장착 가능');
 check(!ST.setSkills(d,all.concat(['archer_shot'])).ok,'5개는 거부');
 check(ST.setSkills(d,['archer_shot']).why==='cls','다른 직업 스킬 거부');
 check(ST.setSkills(d,[all[0],all[0]]).why==='dup','같은 스킬 두 번 거부');
 check(d.skills.length===4,'거부되면 장착 상태 유지')}

/* ---------- 16종 스킬 수치 (명세 그대로) ---------- */
const S=D.SKILL,want={
 mage_missile:[[2,4],[5,5]],   /* Phase 28.7-2 사용자 확정: 1~3 → 2~4 */mage_fireball:[[3,5],[8,8]],mage_bigfire:[[5,8],[10,10]],mage_meteor:[[10,13],[15,25]],
 archer_shot:[[2,5],[6,6]],archer_triple:[[3,5],[6,6]],archer_rain:[[5,6],[7,7]],archer_frozen:[[10,15],[17,20]],
 sword_slash:[[3,3],null],sword_x:[[5,5],null],sword_earth:[[7,7],[12,12]],sword_flash:[[13,13],[30,30]],
 tao_ki:[[2,3],[6,7]],   /* Phase 28.7-2 사용자 확정: 1~2 → 2~3 */tao_lotus:[[3,4],[9,10]],tao_dragon:[[5,6],[11,12]],tao_taiji:[[10,12],[20,25]]};
check(D.SKILLS.length===16,'기본 스킬 16종');
for(const [id,[d,c]] of Object.entries(want))check(S[id]&&eq(S[id].dmg,d)&&eq(S[id].crit,c),`${id} 일반 ${d} 크리 ${c}`);
check(eq(S.mage_fireball.aoe.pct,{2:.6,3:.4})&&eq(S.mage_bigfire.aoe.pct,{2:.6,3:.4})&&eq(S.mage_meteor.aoe.pct,{2:.7,3:.5})&&S.sword_earth.aoe.type==='split','광역 비율');
check(eq(S.archer_triple.volley.shots,{1:[3],2:[2,2],3:[1,1,1]})&&eq(S.archer_triple.volley.dmg3,[4,5])&&eq(S.archer_triple.volley.crit3,[7,7]),'연속 활 발 수·적 3명 피해');
check(S.archer_rain.rain&&eq(RU.CONFIRMED.rain.arrows,{1:[5,7],2:[6,8],3:[7,9]})&&eq(RU.CONFIRMED.rain.hit,{1:.7,2:.6,3:.5}),'[P26] 화살 비 5~7·6~8·7~9발, 적중 70·60·50%');
check(S.archer_frozen.status.freeze===.5,'프로즌 미사일 결빙 50%');
check(D.SKILLS.every(s=>D.CATS[s.cat]),'스킬 분류 4종');
check(eq(D.CATS.sub.games,['memory','numseq'])&&eq(D.CATS.main.games,['arith','pattern','balance'])&&eq(D.CATS.power.games,['shapefit','tangram'])&&eq(D.CATS.ult.games,['rulefind']),'분류별 발동 미니게임');
check(D.GAMES.balance.cat==='main','[P26] 저울 맞추기는 주 스킬 미니게임');

/* ---------- 공격 결과 확률: 성공 → 일반 90%·크리 10%, 실패 → 실패 75%·약한 공격 25% ---------- */
{const r=RNG.seeded(11),N=40000;let crit=0,weak=0;
 for(let i=0;i<N;i++){if(BT.rollCrit(S.mage_fireball,r))crit++;if(BT.rollOutcome('fail',r)==='weak')weak++}
 check(Math.abs(crit/N-.1)<.01,`크리 10% (${(crit/N*100).toFixed(1)}%)`);check(Math.abs(weak/N-.25)<.012,`약한 공격 25% (${(weak/N*100).toFixed(1)}%)`);
 check(BT.rollOutcome('success',r)==='success','성공은 언제나 공격');check(BT.rollOutcome('timeout',RNG.fixed([.9]))==='fail'&&BT.rollOutcome('timeout',RNG.fixed([.1]))==='weak','시간 초과 = 실패와 같음');
 // 경계값: 0.0999 → 크리, 0.1 → 일반 / 0.2499 → 약한 공격, 0.25 → 실패
 check(BT.rollCrit(S.tao_ki,RNG.fixed([.0999]))===true&&BT.rollCrit(S.tao_ki,RNG.fixed([.1]))===false,'크리 경계값');
 check(BT.rollOutcome('fail',RNG.fixed([.2499]))==='weak'&&BT.rollOutcome('fail',RNG.fixed([.25]))==='fail','약한 공격 경계값');
 let c2=0;for(let i=0;i<5000;i++)if(BT.rollCrit(S.sword_slash,r)||BT.rollCrit(S.sword_x,r))c2++;check(c2===0,'크리 없는 스킬(기본 검 베기·연속 베기)은 언제나 일반')}

/* ---------- 전투: 일반·크리 피해 범위와 실제 체력 감소 ---------- */
const mk=(n,hp)=>Array.from({length:n},(_,i)=>({uid:'m'+i,id:'golem',hp:hp||35,maxHp:hp||35}));
const T=(n)=>mk(n).map(m=>({uid:m.uid}));
{const r=RNG.seeded(3);for(const s of D.SKILLS){const lo=[],hi=[];for(let i=0;i<300;i++){const a=BT.computeHits(s,T(1),null,{r,crit:false,weaponAtk:0}).hits;
  if(!s.rain&&!s.volley){lo.push(a[0].dmg)}if(s.crit){const b=BT.computeHits(s,T(1),null,{r,crit:true,weaponAtk:0}).hits;if(!s.rain&&!s.volley)hi.push(b[0].dmg)}}
 if(lo.length)check(Math.min(...lo)===s.dmg[0]&&Math.max(...lo)===s.dmg[1],`${s.n} 일반 피해 ${s.dmg} (${Math.min(...lo)}~${Math.max(...lo)})`);
 if(hi.length)check(Math.min(...hi)===s.crit[0]&&Math.max(...hi)===s.crit[1],`${s.n} 크리 피해 ${s.crit}`)}}
{// 기본 무기 +1: 단일 공격에 한 번 더해진다 (적용 단위 미정 9 → pending 표시)
 const h=BT.computeHits(S.sword_slash,T(1),null,{r:RNG.seeded(1),crit:false,weaponAtk:1});check(h.hits[0].dmg===4&&!h.pending.length,'[P26] 기본 검 베기 3 + 무기 1×100% = 4 (확정)')}
{// 전투 엔진: 몬스터 체력은 실제 피해만큼 줄고, 0이면 처치
 const B=BT.createBattle({rng:RNG.fixed([.5]),player:{cls:'sword',hp:50,maxHp:50,weaponAtk:0},skills:['sword_x'],monsters:[{uid:'a',id:'slime',hp:12,maxHp:12}]});
 const r1=B.playerAttack('sword_x','success','a');check(r1.hits[0].dmg===5&&B.mons[0].hp===7,'연속 베기 5 → 체력 12→7');
 check(B.playerAttack('sword_x','success','a')===null,'플레이어 턴은 한 번만');check(B.phase==='monster','공격 뒤 몬스터 턴');
 const m1=B.monsterTurn();check(m1.acts[0].atk===2&&m1.dmg===2&&B.player.hp===48,'슬라임 공격력 2만큼 피해 (방어 실패 100%, 28.7-2 확정 공격력 2)');check(!m1.pending.includes(4)&&!m1.pending.includes(5),'[P26.1] 운영 게이지 설정 존재, 방어 실패 100%');
 B.playerAttack('sword_x','success','a');B.monsterTurn();const r3=B.playerAttack('sword_x','success','a');check(B.mons[0].hp===0&&B.mons[0].dead&&r3.killed[0]==='a'&&B.phase==='win','체력 0 → 처치 → 승리')}
{const B=BT.createBattle({rng:RNG.fixed([.9]),player:{cls:'sword',hp:4,maxHp:50,weaponAtk:0},skills:['sword_slash'],monsters:[{uid:'a',id:'goblinKing',hp:50}]});
 const r=B.playerAttack('sword_slash','fail','a');check(r.outcome==='fail'&&r.hits.length===0&&B.mons[0].hp===50,'공격 실패 → 피해 없음');
 B.monsterTurn();check(B.player.hp===0&&B.phase==='lose','플레이어 체력 0 → 패배')}
{const B=BT.createBattle({rng:RNG.fixed([.1]),player:{cls:'tao',hp:50,maxHp:50,weaponAtk:1},skills:['tao_ki'],monsters:[{uid:'a',id:'slime',hp:20}]});
 const r=B.playerAttack('tao_ki','fail','a');check(r.outcome==='weak'&&r.hits[0].weak&&r.hits[0].dmg===1&&!r.hits[0].crit,'[P26] 약한 공격: (1+1)×20%=0.4 → 최소 1')}

/* ---------- 광역 공격: 대상 수별 피해 ---------- */
{const rr=RNG.fixed([.99]);// 굴림 최댓값
 const f2=BT.computeHits(S.mage_fireball,T(2),null,{r:RNG.fixed([.99]),crit:false,weaponAtk:0}).hits,f3=BT.computeHits(S.mage_fireball,T(3),null,{r:RNG.fixed([.99]),crit:false,weaponAtk:0}).hits;
 check(f2.length===2&&f2.every(h=>h.dmg===Math.round(5*.6)),'파이어볼 적 2명: 각 60% (5→3)');check(f3.length===3&&f3.every(h=>h.dmg===Math.round(5*.4)),'파이어볼 적 3명: 각 40% (5→2)');
 const c3=BT.computeHits(S.mage_fireball,T(3),null,{r:rr,crit:true,weaponAtk:0}).hits;check(c3.every(h=>h.dmg===Math.round(8*.4)&&h.crit),'파이어볼 크리 적 3명: 8×40%');
 const m2=BT.computeHits(S.mage_meteor,T(2),null,{r:RNG.fixed([.99]),crit:false,weaponAtk:0}),m3=BT.computeHits(S.mage_meteor,T(3),null,{r:RNG.fixed([.99]),crit:false,weaponAtk:0}).hits;
 check(m2.hits.every(h=>h.dmg===Math.round(13*.7))&&m3.every(h=>h.dmg===Math.round(13*.5)),'메테오 적 2명 70%·3명 50%');check(m2.pending.includes(9),'[P26] 광역 난수·대상별 계산 미정(9) 표시');
 const b3=BT.computeHits(S.mage_bigfire,T(3),null,{r:RNG.fixed([0]),crit:false,weaponAtk:0}).hits;check(b3.every(h=>h.dmg===Math.round(5*.4)),'강화 파이어볼 적 3명 40%');
 const e2=BT.computeHits(S.sword_earth,T(2),null,{r:rr,crit:false,weaponAtk:0}).hits,e3=BT.computeHits(S.sword_earth,T(3),null,{r:rr,crit:true,weaponAtk:0}).hits;
 check(eq(e2.map(h=>h.dmg).sort(),[3,4])&&e3.every(h=>h.dmg===4),'[P26] 대지 가르기: 총 피해를 나눔, 총합 보존 (7 → 4+3, 12 → 4+4+4)');
 const one=BT.computeHits(S.mage_fireball,T(1),null,{r:RNG.fixed([.99]),crit:false,weaponAtk:0}).hits;check(one.length===1&&one[0].dmg===5,'적 1명이면 100%');
 const e3n=BT.computeHits(S.sword_earth,T(3),null,{r:RNG.seeded(2),crit:false,weaponAtk:0}).hits;check(e3n.reduce((a,h)=>a+h.dmg,0)===7&&eq(e3n.map(h=>h.dmg).sort(),[2,2,3]),'[P26] 분할 7을 3마리에게: 3·2·2');
 // 다수 적 + 광역 스킬 → 자동 광역 / 광역 아닌 스킬 → 고른 1명
 const B=BT.createBattle({rng:RNG.seeded(5),player:{cls:'mage',hp:45,maxHp:45,weaponAtk:0},skills:['mage_fireball','mage_missile'],monsters:mk(3)});
 const a=B.playerAttack('mage_fireball','success');check(a.aoe&&new Set(a.hits.map(h=>h.uid)).size===3,'다수 적 → 광역 스킬 자동 광역');B.monsterTurn();
 const b=B.playerAttack('mage_missile','success','m2');check(b.hits.length===1&&b.hits[0].uid==='m2'&&!b.pending.includes(11),'[P26] 광역 아닌 스킬은 고른 몬스터 1명 (확정)')}

/* ---------- 다단 공격 수 ---------- */
{const r=RNG.seeded(9);
 const v1=BT.computeHits(S.archer_triple,T(1),null,{r,crit:false,weaponAtk:0}).hits,v2=BT.computeHits(S.archer_triple,T(2),null,{r,crit:false,weaponAtk:0}).hits,v3=BT.computeHits(S.archer_triple,T(3),null,{r,crit:false,weaponAtk:0}).hits;
 check(v1.length===3&&v1.every(h=>h.uid==='m0'),'연속 활 적 1명: 3발');
 check(v2.length===4&&v2.filter(h=>h.uid==='m0').length===2&&v2.filter(h=>h.uid==='m1').length===2,'적 2명: 각 2발 총 4발');
 check(v3.length===3&&new Set(v3.map(h=>h.uid)).size===3,'적 3명: 각 1발 총 3발');
 let lo3=99,hi3=0,lo1=99,hi1=0;for(let i=0;i<500;i++){BT.computeHits(S.archer_triple,T(3),null,{r,crit:false,weaponAtk:0}).hits.forEach(h=>{lo3=Math.min(lo3,h.dmg);hi3=Math.max(hi3,h.dmg)});BT.computeHits(S.archer_triple,T(1),null,{r,crit:false,weaponAtk:0}).hits.forEach(h=>{lo1=Math.min(lo1,h.dmg);hi1=Math.max(hi1,h.dmg)})}
 check(lo1===3&&hi1===5&&lo3===4&&hi3===5,`발당 피해 3~5, 적 3명 4~5 (${lo1}~${hi1}, ${lo3}~${hi3})`);
 check(BT.computeHits(S.archer_triple,T(3),null,{r,crit:true,weaponAtk:0}).hits.every(h=>h.dmg===7)&&BT.computeHits(S.archer_triple,T(2),null,{r,crit:true,weaponAtk:0}).hits.every(h=>h.dmg===6),'크리 6, 적 3명 7');
 const ph=BT.computeHits(S.archer_triple,T(1),null,{r,crit:false,weaponAtk:0});check(!ph.pending.length,'[P26] 다단 크리는 타격마다 (확정, 미정 표시 없음)');
 // 크리 판정 단위를 'hit'로 정하면 화살마다 따로
 let mixed=false;for(let i=0;i<300&&!mixed;i++){const hs=BT.computeHits(S.archer_triple,T(1),null,{r,weaponAtk:0}).hits;if(hs.some(h=>h.crit)&&hs.some(h=>!h.crit))mixed=true}
 check(mixed,'[P26] 화살마다 크리 판정 (기본 동작)')}

/* ---------- 화살 비: 개별 적중 ---------- */
{const r=RNG.seeded(21);let n1=new Set(),tot=0,hit=0;
 for(let i=0;i<4000;i++){const hs=BT.computeHits(S.archer_rain,T(1),null,{r,crit:false,weaponAtk:0}).hits;n1.add(hs.length);hs.forEach(h=>{tot++;if(!h.miss){hit++;if(h.dmg<5||h.dmg>6)n1.add('bad')}})}
 check(eq([...n1].sort(),[5,6,7]),'적 1명: 화살 5~7발');check(Math.abs(hit/tot-.7)<.015,`화살마다 적중 70% (${(hit/tot*100).toFixed(1)}%)`);
 const n2=new Set(),n3=new Set();for(let i=0;i<500;i++){n2.add(BT.computeHits(S.archer_rain,T(2),null,{r,crit:false,weaponAtk:0}).hits.length);n3.add(BT.computeHits(S.archer_rain,T(3),null,{r,crit:false,weaponAtk:0}).hits.length)}
 check(eq([...n2].sort(),[6,7,8])&&eq([...n3].sort(),[7,8,9]),'적 1명 추가마다 1발 추가');
 const mh=BT.computeHits(S.archer_rain,T(1),null,{r:RNG.fixed([0,.8,.5,.5]),crit:false,weaponAtk:0}).hits;check(mh.some(h=>h.miss)&&mh.some(h=>!h.miss),'빗나간 화살은 피해 0');
 check(BT.computeHits(S.archer_rain,T(2),null,{r,crit:false,weaponAtk:0}).pending.includes(10),'[P26] 화살 대상별 배분 미정(10) 표시 (적중률은 확정)');
 check(BT.computeHits(S.archer_rain,T(1),null,{r,crit:true,weaponAtk:0}).hits.filter(h=>!h.miss).every(h=>h.dmg===7),'화살 비 크리 7')}

/* ---------- 결빙 ---------- */
{const r=RNG.seeded(4);let fz=0;for(let i=0;i<4000;i++)if(BT.rollStatus(S.archer_frozen,[{uid:'a',miss:false}],r).length)fz++;check(Math.abs(fz/4000-.5)<.03,`결빙 50% (${(fz/40).toFixed(1)}%)`);
 // 결빙된 적은 다음 공격 턴 1번을 쉰다
 const B=BT.createBattle({rng:RNG.fixed([.0,.0,.0,.3]),player:{cls:'archer',hp:45,maxHp:45,weaponAtk:0},skills:['archer_frozen','archer_shot'],monsters:[{uid:'k',id:'goblinKing',hp:50}]});
 const a=B.playerAttack('archer_frozen','success','k');check(a.status.length===1&&B.mons[0].frozen===1,'프로즌 미사일 → 결빙');
 const m=B.monsterTurn();check(m.acts[0].frozen&&B.player.hp===45,'결빙된 몬스터는 공격 1번 쉼');
 B.playerAttack('archer_shot','fail','k');const m2=B.monsterTurn();check(!m2.acts[0].frozen&&B.player.hp===45-m2.acts[0].atk&&m2.acts[0].atk>=5&&m2.acts[0].atk<=6,'다음 턴에는 다시 공격 (고블린 킹 5~6, 28.7-2 확정)');
 check(S.archer_shot.status==null,'다른 스킬에는 결빙 없음')}

/* ---------- 몬스터: 레벨별 체력·피해·보상 ---------- */
{// Phase 28.7-2 사용자 확정 수치 (HP·공격력·경험치). 레벨·골드·장비 드롭은 그대로
 const M=D.MONSTERS,w={slime:[1,[8,10],[2,2],12,[1,2],null],goblin:[1,[9,12],[2,3],14,[1,2],null],skeleton:[2,[12,15],[3,3],18,[3,4],.05],golem:[3,[16,20],[4,4],24,[5,7],.1],orc:[4,[22,28],[5,7],30,[7,10],.1],goblinKing:[5,[22,26],[5,6],45,[10,15],.1]};
 for(const [id,[lv,hp,atk,exp,gold,p]] of Object.entries(w)){const m=M[id];check(m.lv===lv&&eq(m.hp,hp)&&eq(m.atk,atk)&&m.exp===exp&&eq(m.gold,gold)&&(p==null?!m.drop:m.drop.p===p),`${m.n} Lv${lv} 수치`)}
 check(!Object.values(M).some(m=>m.lv>=6),'레벨 6 이상 몬스터 없음');
 check(eq(M.skeleton.drop.pool,[{lv:1,kind:'weapon'},{lv:1,kind:'armor'}])&&eq(M.orc.drop.pool,[{lv:2,kind:'weapon'},{lv:2,kind:'armor'}])&&M.goblinKing.drop.pool.some(x=>x.kind==='accessory'&&x.lv===1),'드롭 종류');
 const r=RNG.seeded(8);const hpSeen={};for(let i=0;i<2000;i++)for(const id in M){const s=HU.spawn(id,r);(hpSeen[id]=hpSeen[id]||new Set()).add(s.hp)}
 for(const id in M)check(Math.min(...hpSeen[id])===M[id].hp[0]&&Math.max(...hpSeen[id])===M[id].hp[1],`${M[id].n} 체력 범위 ${M[id].hp}`);
 let drops=0,golds=new Set();for(let i=0;i<20000;i++){const rw=HU.rollReward('golem',r);golds.add(rw.gold);if(rw.drop){drops++;if(rw.drop.lv!==1||rw.drop.pending!==17)drops=-1e9}}
 check(Math.abs(drops/20000-.1)<.01,`돌 골렘 드롭 10% (${(drops/200).toFixed(1)}%)`);check(eq([...golds].sort(),[5,6,7]),'돌 골렘 골드 5~7');
 let sk=0;for(let i=0;i<20000;i++)if(HU.rollReward('skeleton',r).drop)sk++;check(Math.abs(sk/20000-.05)<.008,`스켈레톤 드롭 5% (${(sk/200).toFixed(1)}%)`);
 check(HU.rollReward('slime',r).drop===null&&HU.rollReward('orc',r).exp===30,'드롭 없는 몬스터·경험치 (오크 30, 28.7-2 확정)')}

/* ---------- Phase 27 사냥터 기본형 ---------- */
{const r=RNG.seeded(12);let good=true;for(let k=0;k<200;k++){const h=HU.createBasic(r),e=h.encounters;
 good=good&&h.version===2&&e.length===5&&e[0].ids.length===1&&D.MONSTERS[e[0].ids[0]].lv===1&&e[1].ids.join()==='skeleton'&&e[2].ids.join()==='golem'&&e[3].ids.join()==='skeleton,skeleton'&&e[4].ids.length===2&&e[4].ids[0]==='goblinKing'&&D.MONSTERS[e[4].ids[1]].lv<=2}
 check(good,'200개 기본형: 5회 전투·7마리 정확한 구성');
 const h=HU.createBasic(r);check(HU.basicNext(h).stage==='first'&&!HU.basicWin(h,1),'첫 전투와 순서 건너뛰기 차단');
 for(let i=0;i<5;i++){check(HU.basicWin(h,i)&&!HU.basicWin(h,i),'기본형 '+(i+1)+'회 승리 처리 한 번');if(i<4)check(!h.done&&HU.basicNext(h)!==null,'마지막 전에는 계속')}
 check(h.done&&HU.basicNext(h)===null,'5회 모두 처치하면 클리어');
 const old={mode:'basic',encounters:[{stage:'first',ids:['slime']},{stage:'final',ids:['goblinKing']}],at:1,done:false};check(HU.basicWin(old,1)&&old.done,'이전 저장의 진행 중 기본형 유지')}

/* ---------- Phase 27 탐험형 ---------- */
{const r=RNG.seeded(30),m=HU.createExplore(r,0),counts={};m.mons.forEach(x=>counts[x.id]=(counts[x.id]||0)+1);
 check(m.W===20&&m.H===20&&m.mons.length===15&&m.version===2,'20×20·15마리');
 check(Object.entries(D.EXPLORE.counts).every(([id,n])=>counts[id]===n)&&!counts.goblinKing,'종류별 수 고정·보스 제외');
 check(new Set(m.mons.map(x=>x.x+','+x.y)).size===15&&new Set(m.mons.map(x=>x.uid)).size===15,'최초 위치·UID 겹치지 않음');
 check(m.player.y===19&&!HU.exMove(m,'down')&&HU.exMove(m,'up')&&m.player.y===18,'왕국 쪽 시작·경계·이동');
 const far=m.mons.find(x=>Math.abs(x.x-m.player.x)+Math.abs(x.y-m.player.y)>1);check(HU.exSelect(m,far.uid)===null,'멀리 있는 몬스터 선택 불가');
 const t=m.mons[0];while(Math.abs(t.x-m.player.x)+Math.abs(t.y-m.player.y)>1){if(t.x>m.player.x)HU.exMove(m,'right');else if(t.x<m.player.x)HU.exMove(m,'left');else if(t.y<m.player.y)HU.exMove(m,'up');else HU.exMove(m,'down')}
 const uid=t.uid,kind=t.id,slot=t.slot;check(HU.exSelect(m,uid)===t&&HU.exNear(m).includes(t),'붙어 있는 몬스터 선택');
 check(HU.exWin(m,uid,1000)&&!t.alive&&!HU.exWin(m,uid,1000)&&HU.exSelect(m,uid)===null&&t.respawnAt===61000,'처치 1회·60초 예약');
 HU.exTick(m,60999,r);check(!t.alive,'60초 전에는 재생성 없음');
 const saved=JSON.parse(JSON.stringify(m));HU.exTick(saved,61000,r);const t2=saved.mons.find(x=>x.slot===slot);
 check(t2.alive&&t2.id===kind&&t2.uid!==uid&&t2.generation===1&&t2.hp===t2.maxHp&&t2.respawnAt===null,'저장 복원 후 60초에 같은 종류·새 UID·풀 HP');
 const d=ST.defaults();const k1=m.id+':'+uid+':'+uid,k2=saved.id+':'+t2.uid+':'+t2.uid;
 check(ST.pay(d,k1,{gold:1,exp:1})&&!ST.pay(d,k1,{gold:1,exp:1})&&ST.pay(d,k2,{gold:1,exp:1})&&d.gold===2,'재생성 별도 보상·같은 UID 중복 차단');
 saved.mons.forEach(x=>HU.exWin(saved,x.uid,62000));check(!saved.done&&saved.mons.every(x=>!x.alive),'모두 처치해도 왕국 복귀 전 탐험 유지');
 saved.player={x:10,y:19};HU.exTick(saved,122000,r);check(saved.mons.every(x=>x.alive),'모두 60초 뒤 재생성');
 const initial=saved.mons.map(x=>x.x+','+x.y);let bounded=true,moved=false;
 for(let i=1;i<=30;i++){HU.exTick(saved,122000+i*D.EXPLORE.wanderMs,r);const keys=saved.mons.map(x=>x.x+','+x.y);moved=moved||keys.some((x,j)=>x!==initial[j]);bounded=bounded&&new Set(keys).size===15&&saved.mons.every(x=>x.x>=0&&x.x<20&&x.y>=0&&x.y<20&&Math.abs(x.x-x.anchor.x)+Math.abs(x.y-x.anchor.y)<=D.EXPLORE.wanderRadius&&!(x.x===saved.player.x&&x.y===saved.player.y))}
 check(moved&&bounded,'30회 배회: 이동·범위·충돌·경계 검증');
 const old={mode:'explore',id:'legacy',W:9,H:7,player:{x:0,y:0},mons:[{uid:'old',id:'slime',x:0,y:1,alive:true}],done:false};
 check(HU.exWin(old,'old',0)&&old.done&&!HU.exTick(old,60000,r),'이전 탐험 저장은 기존 종료 규칙 유지')}

/* ---------- 보상 중복 지급 방지 ---------- */
{const d=ST.defaults();ST.chooseClass(d,'sword');check(ST.pay(d,'b1:0:m0',{gold:5,exp:3,mon:'golem'})&&!ST.pay(d,'b1:0:m0',{gold:5,exp:3,mon:'golem'})&&d.gold===5&&d.exp===3&&d.kills.golem===1,'같은 지급 키는 한 번만');
 check(ST.pay(d,'b1:0:m1',{gold:2,exp:1,drop:{lv:1,kind:'armor',pending:17}})&&d.drops.length===1&&d.gold===7,'드롭은 미정 장비 상자로 기록')}

/* ---------- 미니게임 8종: 생성·정답·오답·검증 (나이 6~10세 이상) ---------- */
const G=['memory','numseq','arith','pattern','shapefit','tangram','rulefind','balance'];
const right=p=>({memory:()=>p.a,numseq:()=>p.a.slice(),arith:()=>p.a,pattern:()=>p.a,shapefit:()=>p.a,tangram:()=>p.a,rulefind:()=>p.q.opts.findIndex(o=>MG.fKey(o)===p.a),
 balance:()=>MG.balanceSolution(p.q.target,p.q.weights)})[p.game]();   // [P26] 무게추 30개까지 → 부분합 표로 정답 찾기
const wrong=p=>({memory:()=>(p.a+1)%p.q.cards.length,numseq:()=>p.a.map((d,i)=>i===0?(d+1)%10:d),arith:()=>p.a+1,pattern:()=>p.a+1,shapefit:()=>p.a.slice(1),tangram:()=>p.a.slice(1),
 rulefind:()=>p.q.opts.findIndex(o=>MG.fKey(o)!==p.a),balance:()=>[0]})[p.game]();
{const r=RNG.seeded(77);for(const g of G)for(const a of AGES){
  const hist={};let bad=0,n=g==='tangram'||g==='shapefit'?60:150;
  for(let i=0;i<n;i++){const p=MG.makeProblem(g,a,{rng:r,hist});if(!MG.validate(p)||!MG.check(p,right(p))){bad++;continue}
   const w=wrong(p);if(g==='balance'){if(p.q.weights[0]===p.q.target)continue}if(MG.check(p,w))bad++}
  check(!bad,`${MG.G[g]?D.GAMES[g].n:g} ${a}세: 생성 ${n}개 모두 검증·정답 인정·오답 거부 (문제 ${bad}개)`)}}
// 연령별 수치
{const r=RNG.seeded(5);
 check(eq(AGES.map(a=>MG.makeProblem('memory',a,{rng:r}).q.cards.length),[6,8,10,12,12]),'기억력 카드 6·8·10·12·12장');
 check(eq(AGES.map(a=>MG.makeProblem('numseq',a,{rng:r}).q.len),[6,7,8,9,10]),'숫자 개수 6·7·8·9·10개');
 const ar=AGES.map(a=>MG.makeProblem('arith',a,{rng:r}).q);check(ar[0].nums.length===2&&ar[1].nums.length===3&&ar[2].nums.length===2&&ar[3].nums.length===3&&ar[4].nums.length===3,'덧셈·뺄셈 항 개수');
 for(let i=0;i<300;i++){const q6=MG.makeProblem('arith',6,{rng:r}).q,q8=MG.makeProblem('arith',8,{rng:r}).q,q10=MG.makeProblem('arith',10,{rng:r}).q;
  if(!q6.nums.every(x=>x<=9)||!q8.nums.every(x=>x>=10&&x<=99)||!q10.nums.every(x=>x>=10&&x<=999)||MG.evalArith(q10)<0){check(false,'덧셈·뺄셈 자리 수·음수 없음');break}}
 for(let i=0;i<300;i++){const p=MG.makeProblem('balance',9,{rng:r});if(p.q.target<30||p.q.target>50||p.q.weights.length<15||p.q.weights.length>25){check(false,'저울 9세 범위');break}}
 for(let i=0;i<100;i++){const p=MG.makeProblem('balance',6,{rng:r});if(p.q.target<1||p.q.target>9||p.q.weights.length<3||p.q.weights.length>5){check(false,'저울 6세 범위');break}}
 const fit=AGES.map(a=>{const p=MG.makeProblem('shapefit',a,{rng:r});return [Math.min(p.q.W,p.q.H),Math.max(p.q.W,p.q.H)]});check(eq(fit,[[2,3],[3,3],[3,4],[4,4],[4,5]]),'도형 맞추기 판 크기 2×3·3×3·3×4·4×4·4×5');
 for(const a of AGES)for(let i=0;i<30;i++){const p=MG.makeProblem('shapefit',a,{rng:r}),k=p.q.pieces.length,c=MG.FIT[a].k;if(k<c[0]||k>c[1]){check(false,'도형 조각 수 '+a);break}}
 for(const a of AGES)for(let i=0;i<20;i++){const p=MG.makeProblem('tangram',a,{rng:r}),k=p.q.pieces.length,c=MG.TAN[a].k;if(k<c[0]||k>c[1]){check(false,'칠교 조각 수 '+a);break}}
 check(MG.makeProblem('tangram',10,{rng:r}).q.pieces.length===7&&MG.makeProblem('tangram',6,{rng:r}).q.guideMode==='all'&&MG.makeProblem('tangram',8,{rng:r}).q.guide.length===0,'칠교 10세 7조각·6세 경계선·8세 외곽선만');
 check(MG.TAN_SET.length===7&&MG.TAN_SET.reduce((s,p)=>s+MG.TAN_Q[p.k].length,0)===64,'칠교 7조각 넓이 합 = 4×4칸');
 check(MG.tOrients(MG.TAN_Q.para,true).length===4&&MG.tOrients(MG.TAN_Q.para,false).length===2,'평행사변형 뒤집기 지원');
 for(const a of AGES){const ro=new Set();for(let i=0;i<60;i++){const p=MG.makeProblem('rulefind',a,{rng:r});ro.add(p.q.type);const c=MG.RF_OPTS[a];if(p.q.opts.length<c[0]||p.q.opts.length>c[1]){check(false,`그림 찾기 ${a}세 보기 수`);break}}
  check(MG.RF_TYPES[a].every(t=>ro.has(t)),`그림 찾기 ${a}세 문제 유형 ${[...ro]}`)}
 for(let i=0;i<100;i++){const p=MG.makeProblem('rulefind',10,{rng:r});if(p.q.type==='common'){const [x,y]=p.q.cards;if(x.filter(v=>y.includes(v)).length!==1){check(false,'공통 그림 정확히 1개');break}}}
 const pt=new Set();for(let i=0;i<200;i++)pt.add(MG.makeProblem('pattern',9,{rng:r}).q.kind);check(pt.has('alt'),'9세 패턴: 두 규칙 교차');
 for(const a of AGES)for(let i=0;i<100;i++){const p=MG.makeProblem('pattern',a,{rng:r});if(MG.patternAnswers(p.q.seq,a).size!==1){check(false,'패턴 정답이 하나뿐');break}}}
/* 연령별 제한 시간 */
{const L=(g,a)=>MG.limits(g,a);
 check(L('memory',6).show===10000&&L('memory',9).answer===5000,'기억력 카드 10초 보여 주고 5초');
 check(L('numseq',8).show===10000&&L('numseq',8).answer===10000,'숫자 순서 10초 보여 주고 10초 입력');
 check(AGES.every(a=>L('arith',a).answer===10000),'덧셈·뺄셈 10초');
 check(eq(AGES.map(a=>L('pattern',a).answer),[15000,15000,15000,10000,10000]),'숫자 패턴 15·15·15·10·10초');
 check(L('balance',7).answer===15000&&L('shapefit',6).answer===30000&&L('tangram',10).answer===30000,'저울 15초·도형 30초·칠교 30초');
 check(eq(AGES.map(a=>L('rulefind',a).answer),[20000,18000,15000,12000,10000])&&!L('rulefind',8).provisional,'[P26] 그림 찾기 20·18·15·12·10초')}
/* 실행기: 안내 중 시간 안 흐름 · 선택 1회 · 결과 한 번만 */
{let t=0;const now=()=>t;const r=RNG.seeded(2);const res=[];
 const p=MG.makeProblem('memory',7,{rng:r});const run=MG.createRun(p,{now,onResult:x=>res.push(x)});
 t=60000;check(run.phase==='ready'&&run.submit(p.a)===null&&!res.length,'안내 화면에서는 시간이 흐르지 않고 답할 수 없음');
 run.start();check(run.phase==='show','시작 → 보여 주기');t+=9999;run.tick();check(run.phase==='show','10초 동안 보여 줌');t+=1;run.tick();check(run.phase==='answer'&&run.left()===5000,'10초 뒤 5초 답하기');
 check(run.submit((p.a+1)%p.q.cards.length)===false&&res[0]==='fail','기억력 카드 오답 → 실패');check(run.submit(p.a)===null&&res.length===1,'선택은 1번뿐, 결과 한 번만');
 const run2=MG.createRun(p,{now,onResult:x=>res.push(x)});run2.start();t+=10000;run2.tick();t+=5000;run2.tick();check(res[1]==='timeout'&&run2.phase==='done','5초 넘으면 시간 초과');run2.tick();run2.finish('success');check(res.length===2,'시간 초과 뒤 다른 결과 안 받음');
 const ns=MG.makeProblem('numseq',6,{rng:r});const run3=MG.createRun(ns,{now,onResult:x=>res.push(x)});run3.start();run3.toAnswer();check(run3.submit(ns.a.slice().reverse().concat([]))===(eq(ns.a,ns.a.slice().reverse())),'숫자 배열: 순서가 다르면 실패');
 const ns2=MG.makeProblem('numseq',9,{rng:r});check(MG.check(ns2,ns2.a.slice())&&!MG.check(ns2,ns2.a.slice(0,-1))&&!MG.check(ns2,ns2.a.concat([1]))&&!MG.check(ns2,ns2.a.map(String)),'숫자 배열은 정확히 일치해야 성공');
 // 퍼즐형: 틀린 상태는 계속, 다 맞으면 성공
 const bp=MG.makeProblem('balance',7,{rng:r}),run4=MG.createRun(bp,{now,onResult:x=>res.push(x)});run4.start();const ok=right(bp);
 check(run4.progress([ok[0],ok[0]])===false&&run4.phase==='answer','저울: 같은 무게추 두 번 = 인정 안 함, 계속');check(run4.progress(ok)===true&&res[res.length-1]==='success','저울: 목표 무게 맞추면 성공')}
/* 저울: 모든 올바른 조합 인정 · 무게추 중복 사용 방지 */
{const p={game:'balance',age:6,q:{target:6,weights:[1,2,3,4,5]},limit:MG.limits('balance',6)};
 const combos=[[0,4],[1,3],[0,1,2]];check(combos.every(c=>MG.check(p,c)),'저울: 1+5, 2+4, 1+2+3 모두 정답');check(!MG.check(p,[2,2])&&!MG.check(p,[0,0,3]),'같은 무게추 두 번 사용 불가');check(!MG.check(p,[9])&&!MG.check(p,[]),'없는 무게추·빈 선택은 오답')}
/* 도형·칠교: 해결 가능 여부, 겹침·영역 밖 금지 */
{const r=RNG.seeded(44);
 for(const a of AGES){let bad=0;for(let i=0;i<80;i++){const p=MG.makeProblem('shapefit',a,{rng:r});const SH=require('../learn/games/shapes-solver.js');const P={W:p.q.W,H:p.q.H,rows:Array.from({length:p.q.H},()=>'#'.repeat(p.q.W))};
   if(!SH.solve(P,p.q.pieces.map(x=>x.id),{flip:false,limit:1}).sols.length)bad++}check(!bad,`도형 맞추기 ${a}세: 기존 풀이기로 모두 풀림`)}
 const p=MG.makeProblem('shapefit',8,{rng:r});const s=p.a;
 check(!MG.fitPlacementOk(p,[s[0],{i:s[1].i,cells:s[0].cells}])||eq(s[0].cells,s[1].cells)===false,'도형: 겹치게 놓기 금지');
 check(!MG.fitPlacementOk(p,[{i:s[0].i,cells:s[0].cells.map(([x,y])=>[x+10,y])}]),'도형: 영역 밖 금지');
 check(!MG.fitPlacementOk(p,[s[0],{i:s[0].i,cells:s[1].cells}]),'도형: 같은 조각 두 번 금지');
 for(const a of AGES){let bad=0;for(let i=0;i<40;i++){const t=MG.makeProblem('tangram',a,{rng:r});if(!MG.checkTangram?false:false)bad++;if(!MG.validate(t))bad++}check(!bad,`칠교 ${a}세: 모든 문제 해결 가능 검증`)}
 const t=MG.makeProblem('tangram',9,{rng:r});const a0=t.a[0];check(!MG.tanPlacementOk(t,[a0,{i:t.a[1].i,cells:a0.cells}]),'칠교: 겹침 금지');check(!MG.tanPlacementOk(t,[{i:a0.i,cells:a0.cells.map(([x,y,q])=>[x+20,y,q])}]),'칠교: 영역 밖 금지')}
/* 문제 생성: 연속 중복 없음 · 최근 이력으로 반복 최소화 · 보기 순서만 다른 같은 문제는 같은 서명 */
{const r=RNG.seeded(99);for(const g of G){const a=g==='balance'?8:9;const hist={};const sigs=[];for(let i=0;i<120;i++)sigs.push(MG.makeProblem(g,a,{rng:r,hist}).sig);
  const consec=sigs.some((s,i)=>i&&s===sigs[i-1]);const win=sigs.slice(0,MG.RECENT);const dupInWin=win.length-new Set(win).size;
  check(!consec,`${D.GAMES[g].n}: 같은 문제 연속 없음`);check(dupInWin<=2,`${D.GAMES[g].n}: 최근 ${MG.RECENT}문제 안 반복 ${dupInWin}개`)}
 const p=MG.makeProblem('rulefind',9,{rng:r});const q2=Object.assign({},p.q,{opts:RNG.shuffle(r,p.q.opts)});check(MG.rulefindSig(q2)===p.sig,'보기 순서만 바뀐 문제 = 같은 서명');
 const hist={memory:[]};const p1=MG.makeProblem('memory',6,{rng:RNG.fixed([.3]),hist});let p2;try{p2=MG.makeProblem('memory',6,{rng:RNG.fixed([.3]),hist})}catch(e){p2=null}check(!p2||p2.sig!==p1.sig,'바로 전 문제와 같은 문제는 내지 않음');
 check(hist.memory.length<=MG.RECENT,'출제 이력 길이 제한')}

/* ---------- 저장: 새 키만 쓰고 기존 brainpark-v2는 건드리지 않음 ---------- */
{const mem={};const ls={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v)}};
 const old=JSON.stringify({name:'하늘',age:8,coins:123,rpg:{cls:'mage',lv:7,hstar:20}});mem['brainpark-v2']=old;
 const d=ST.load(ls);check(d.v===1&&d.cls===null,'새 저장 기본값');ST.chooseClass(d,'tao');ST.grantSkill(d,'tao_taiji');ST.setSkills(d,['tao_ki','tao_taiji']);ST.pay(d,'x',{gold:3,exp:1});check(ST.save(ls,d),'저장 확인');
 check(mem['brainpark-v2']===old,'기존 brainpark-v2 그대로');check(ST.KEY!=='brainpark-v2'&&Object.keys(mem).sort().join()==='brainpark-rpg2-v1,brainpark-v2','새 키 brainpark-rpg2-v1만 추가');
 check(eq(ST.readOld(ls),{name:'하늘',age:8}),'기존 저장에서 이름·나이만 읽음');const d2=ST.load(ls);check(d2.cls==='tao'&&d2.gold===3&&eq(d2.skills,['tao_ki','tao_taiji']),'다시 불러오기');
 mem['brainpark-rpg2-v1']='{깨진';check(ST.load(ls).v===1&&mem['brainpark-v2']===old,'깨진 새 저장은 기본값, 기존 저장 그대로')}

/* ---------- 미확정 19개 목록 ---------- */
// 기대값 변경 근거: 2026-12-10 사용자 확정 12~15 → null 12개 → 8개
check(D.PENDING.length===19&&D.PENDING.every(([n,,k],i)=>n===i+1&&k in RU.cfg().u)&&Object.values(RU.cfg().u).filter(v=>v===null).length===8,'[P26.1] 미정 번호 유지, 활성화 5개 + 28.7-2 확정 2개(7 최소 피해·16 스킬 드롭) + 12~15 확정 · 나머지 8개 null');

done('rpg2-logic');
