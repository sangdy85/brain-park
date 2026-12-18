// Phase 26 전투·미니게임 규칙: 화면 없이 규칙만 검사 (지시서 24.1~24.5)
// - 결정적 검사: 고정 난수(RNG.fixed)·씨앗 난수(seeded)로 결과를 정해 놓고 확인
// - 분포 검사: 충분히 많이 반복해서 확률이 허용 범위 안인지 확인
// - 미정 값이 필요한 검사는 테스트 전용 값(rules.js TEST_VALUES)을 켜고 한다. 운영 설정(live)은 따로 확인한다
const path=require('path');
const R2=p=>require(path.join(__dirname,'..','rpg2',p));
const RNG=R2('rng.js'),RU=R2('rules.js'),D=R2('data.js'),MG=R2('minigames.js'),DMG=R2('damage.js'),MANA=R2('mana.js'),DEF=R2('defense.js'),BT=R2('battle.js'),ST=R2('store.js'),HU=R2('hunt.js');
const {check,done}=require('./_util');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const S=D.SKILL,AGES=[6,7,8,9,10];
const LIVE=RU.cfg(),TESTC=(()=>{RU.setMode('test');const c=RU.cfg();RU.setMode('live');return c})();
const T=n=>Array.from({length:n},(_,i)=>({uid:'m'+i}));
const mons=(n,id,hp)=>Array.from({length:n},(_,i)=>({uid:'m'+i,id:id||'golem',hp:hp||35,maxHp:hp||35}));
const battle=(o)=>BT.createBattle(Object.assign({rng:RNG.seeded(1),cfg:TESTC,player:{cls:'mage',hp:45,maxHp:45,weaponAtk:0},skills:['mage_missile','mage_fireball','mage_bigfire','mage_meteor'],monsters:mons(1)},o));
const freq=(N,f)=>{let k=0;for(let i=0;i<N;i++)if(f())k++;return k/N};

/* ================= 설정: 확정 / 미정 구분 ================= */
// 기대값 변경 근거: 2026-12-10 사용자 확정으로 12~15(최대 레벨·경험치·레벨업 능력치·레벨업 회복)가 확정 → 미정 12개 → 8개
check(RU.PENDING.length===19&&Object.values(LIVE.u).filter(v=>v===null).length===8,'기존 번호 유지, 운영 5개 활성화 + 28.7-2 확정 2개(7·16) + 12~15 확정 · 나머지 8개 미정');
check(LIVE.mode==='live'&&MANA.enabled(LIVE)&&DEF.gaugeReady(LIVE)&&LIVE.u.halfRound==='ceil','기본 운영 설정에서 MP·방어 활성화');
check(TESTC.mode==='test'&&eq(TESTC.u.classMp,{mage:50,archer:30,sword:25,tao:40})&&eq(TESTC.u.skillMp,{sub:0,main:5,power:10,ult:20}),'테스트 설정 = 8.3 제안값');
check(RU.cfg().mode==='live','테스트 설정을 켰다 꺼도 운영 설정으로 돌아옴');

/* ================= 직업·스킬 ================= */
check(eq(D.CLASS_ORDER.map(c=>[D.CLASSES[c].hp,D.CLASSES[c].range]),[[45,'ranged'],[45,'ranged'],[50,'melee'],[50,'melee']]),'직업 HP·공격 유형 (마법사·궁수 원거리 45, 검사·도사 근거리 50)');
check(D.BASE_WEAPON_ATK===1,'기본 무기 공격력 +1');
for(const c of D.CLASS_ORDER){const d=ST.defaults();ST.chooseClass(d,c);const st=RU.CONFIRMED.starter[c];
 check(eq(d.owned,[st])&&eq(d.skills,[st])&&D.SKILL[st].cat==='sub',`${D.CLASSES[c].n}: 처음에는 보조 스킬(${D.SKILL[st].n})만 보유·장착`)}
check(eq(Object.values(RU.CONFIRMED.starter).map(id=>S[id].n),['매직 미사일','기본 활 쏘기','기본 검 베기','기공파']),'직업별 최초 보조 스킬 이름');
{const d=ST.defaults();ST.chooseClass(d,'archer');
 check(ST.setSkills(d,['archer_shot','archer_rain']).why==='locked'&&eq(d.skills,['archer_shot']),'미보유 스킬은 장착 불가');
 check(ST.grantSkill(d,'archer_rain')&&!ST.grantSkill(d,'archer_rain')&&!ST.grantSkill(d,'mage_meteor'),'스킬 얻기 구조: 내 직업 스킬만, 중복 없음 (Phase 28 연결용)');
 check(ST.setSkills(d,['archer_shot','archer_rain']).ok,'얻은 스킬은 장착 가능');
 ['archer_triple','archer_frozen'].forEach(id=>ST.grantSkill(d,id));
 check(ST.setSkills(d,['archer_shot','archer_triple','archer_rain','archer_frozen']).ok,'분류별 1개씩 4개 장착');
 const d2=ST.defaults();ST.chooseClass(d2,'mage');['mage_fireball','mage_bigfire'].forEach(id=>ST.grantSkill(d2,id));
 check(RU.CONFIRMED.equipLimit.power===1&&ST.setSkills(d2,['mage_missile','mage_fireball','mage_bigfire']).ok,'보조·주·강화 각 1개');
 // 같은 분류 2개 → 거부 (테스트용 가짜 스킬 데이터 없이: 분류 제한 검사 함수를 같은 분류 스킬 두 개로)
 const fakeCat=Object.assign({},S.mage_fireball,{id:'x_fake',cat:'main'});D.SKILL.x_fake=fakeCat;d2.owned.push('x_fake');
 check(ST.setSkills(d2,['mage_fireball','x_fake']).why==='cls'||ST.setSkills(d2,['mage_fireball','x_fake']).why==='cat','같은 분류 2개 장착 거부');delete D.SKILL.x_fake}
// 실제 스킬 데이터로 분류 제한: 한 직업에 분류마다 스킬이 하나뿐이라, 제한 함수 자체를 확인
{const d=ST.defaults();ST.chooseClass(d,'tao');D.SKILLS.filter(s=>s.cls==='tao').forEach(s=>ST.grantSkill(d,s.id));
 const save=RU.CONFIRMED.equipLimit;check(Object.values(save).every(v=>v===1)&&RU.CONFIRMED.maxEquip===4,'분류별 최대 1개, 합계 4개')}
// 전투: 미보유 스킬은 쓸 수 없음
{const B=battle({skills:['mage_missile','mage_meteor'],owned:['mage_missile']});
 check(B.canUse('mage_meteor').why==='locked'&&B.begin('mage_meteor').why==='locked'&&B.playerAttack('mage_meteor','success')===null,'미보유 스킬 사용 방지');
 check(B.canUse('mage_missile').ok,'보유한 보조 스킬은 사용 가능')}

/* ================= 24.1 전투·공격 ================= */
// 미니게임 성공 → 정상 공격 / 실패 75% 불발 · 25% 약한 공격
{check(BT.rollOutcome('success',RNG.fixed([0]))==='success','성공은 항상 정상 공격');
 check(BT.rollOutcome('fail',RNG.fixed([.2499]))==='weak'&&BT.rollOutcome('fail',RNG.fixed([.25]))==='fail'&&BT.rollOutcome('timeout',RNG.fixed([.9]))==='fail','실패 분기 경계값 (25% 약한 공격, 75% 불발, 시간 초과=실패)');
 const r=RNG.seeded(5),N=60000;const w=freq(N,()=>BT.rollOutcome('fail',r)==='weak');check(Math.abs(w-.25)<.01,`분포: 실패 후 약한 공격 25% (${(w*100).toFixed(2)}%)`);
 const cr=freq(N,()=>BT.rollCrit(S.mage_fireball,r));check(Math.abs(cr-.1)<.006,`분포: 크리 10% (${(cr*100).toFixed(2)}%)`);
 check(BT.rollCrit(S.tao_ki,RNG.fixed([.0999]))&&!BT.rollCrit(S.tao_ki,RNG.fixed([.1])),'크리 경계값 10%');
 for(const id of ['sword_slash','sword_x']){let c=0;for(let i=0;i<4000;i++){const h=DMG.normalHits(S[id],T(1),null,{r,cfg:LIVE}).hits;if(h.some(x=>x.crit))c++}check(c===0&&S[id].crit===null,`${S[id].n}: 크리 판정 없음`)}
 // 성공 공격의 크리 비율 (단일)
 let n=0,c=0;for(let i=0;i<30000;i++){const h=DMG.normalHits(S.tao_lotus,T(1),null,{r,cfg:LIVE}).hits[0];n++;if(h.crit)c++}check(Math.abs(c/n-.1)<.007,`분포: 연꽃 손바닥 성공 시 크리 10% (${(c/n*100).toFixed(2)}%)`)}
// 정상·크리 피해 범위 (무기 0)
for(const s of D.SKILLS){if(s.volley||s.rain)continue;const r=RNG.seeded(3),lo=new Set(),hi=new Set();
 for(let i=0;i<400;i++){lo.add(DMG.normalHits(s,T(1),null,{r,cfg:LIVE,crit:false}).hits[0].dmg);if(s.crit)hi.add(DMG.normalHits(s,T(1),null,{r,cfg:LIVE,crit:true}).hits[0].dmg)}
 check(Math.min(...lo)===s.dmg[0]&&Math.max(...lo)===s.dmg[1],`${s.n} 일반 ${s.dmg}`);if(s.crit)check(Math.min(...hi)===s.crit[0]&&Math.max(...hi)===s.crit[1],`${s.n} 크리 ${s.crit}`)}
// 약한 공격: 정상 피해의 20%, 반올림, 최소 1, 크리·결빙 없음, 마나 50%
{const r=RNG.seeded(8);
 // 메테오 정상 13(최대) + 무기 1×200% = 15 → 20% = 3
 const w=DMG.weakHits(S.mage_meteor,T(1),null,{r:RNG.fixed([.99]),cfg:LIVE,weaponAtk:1}).hits[0];check(w.weak&&w.dmg===3&&!w.crit,'약한 공격 = 정상 피해 15의 20% = 3');
 const w2=DMG.weakHits(S.tao_ki,T(1),null,{r:RNG.fixed([0]),cfg:LIVE,weaponAtk:0}).hits[0];check(w2.dmg===1,'약한 공격 최소 1 (기공파 1×20%=0.2 → 1)');
 const w3=DMG.weakHits(S.sword_flash,T(1),null,{r,cfg:LIVE,weaponAtk:0}).hits[0];check(w3.dmg===Math.round(13*.2),'섬광검 13 → 약한 공격 3 (반올림)');
 let crit=0,frz=0;for(let i=0;i<3000;i++){const h=DMG.weakHits(S.archer_frozen,T(1),null,{r,cfg:LIVE,weaponAtk:1}).hits;if(h.some(x=>x.crit))crit++;if(DMG.rollStatus(S.archer_frozen,h,r).length)frz++}
 check(crit===0,'약한 공격은 크리 없음');check(frz===0,'약한 공격은 결빙 없음');
 // 전투 엔진: 약한 공격 → 결빙 없음
 let fz=0;for(let i=0;i<400;i++){const B=battle({rng:RNG.seeded(100+i),player:{cls:'archer',hp:45,maxHp:45,weaponAtk:1},skills:['archer_frozen'],monsters:mons(1,'goblinKing',50)});
  const a=B.playerAttack('archer_frozen','fail');if(a.outcome==='weak'&&(a.status.length||B.mons[0].frozen))fz++}check(fz===0,'전투: 약한 공격 프로즌 미사일은 결빙 안 됨');
 const mw=DMG.weakHits(S.mage_fireball,T(3),null,{r:RNG.fixed([.99]),cfg:LIVE,weaponAtk:0});check(mw.pending.has(8)&&mw.hits.length===3&&mw.hits.every(h=>h.weak&&h.dmg>=1),'광역 약한 공격: 배분 미정(8) 표시 + 임시(타격마다 20%, 최소 1)');
 const mp=DMG.weakHits(S.mage_fireball,T(3),{uid:'m1'},{r:RNG.fixed([.99]),cfg:RU.cfg({weakMulti:'primary'}),weaponAtk:0});check(mp.hits.length===1&&mp.hits[0].uid==='m1'&&!mp.pending.has(8),'배분 기준을 정하면(primary) 그대로 따름')}
// 공격 불발: 피해 0, 몬스터 턴으로 전환
{const B=battle({rng:RNG.fixed([.9,.5,.5,.5])});const a=B.playerAttack('mage_missile','fail');check(a.outcome==='fail'&&!a.hits.length&&B.mons[0].hp===35&&B.phase==='monster','공격 불발: 피해 0 → 몬스터 턴')}
// 다단 공격 개별 크리 (연속 활·화살 비)
{const r=RNG.seeded(13);let mixed=0,tot=0,cr=0;for(let i=0;i<8000;i++){const hs=DMG.normalHits(S.archer_triple,T(1),null,{r,cfg:LIVE}).hits;if(hs.some(h=>h.crit)&&hs.some(h=>!h.crit))mixed++;hs.forEach(h=>{tot++;if(h.crit)cr++})}
 check(mixed>0,'연속 활: 한 번 쏠 때 크리·일반이 섞임 (타격마다 따로)');check(Math.abs(cr/tot-.1)<.008,`분포: 화살 1발마다 크리 10% (${(cr/tot*100).toFixed(2)}%)`);
 // 결정적: 고정 난수 → 1발째 크리, 2·3발째 일반
 const hs=DMG.normalHits(S.archer_triple,T(1),null,{r:RNG.fixed([.05,0,.5,0,.5,0]),cfg:LIVE,weaponAtk:0}).hits;check(eq(hs.map(h=>h.crit),[true,false,false])&&hs[0].dmg===6&&hs[1].dmg===3,'결정적: 화살마다 독립 결과 (크리 6, 일반 3)');
 let missCrit=0;for(let i=0;i<4000;i++)DMG.normalHits(S.archer_rain,T(2),null,{r,cfg:LIVE}).hits.forEach(h=>{if(h.miss&&h.crit)missCrit++});check(missCrit===0,'빗나간 화살은 크리 판정 없음')}
// 화살 비: 대상 수별 화살 수·적중률
{const r=RNG.seeded(21);for(const [n,arr,hp] of [[1,[5,6,7],.7],[2,[6,7,8],.6],[3,[7,8,9],.5]]){const ns=new Set();let tot=0,hit=0,bad=0;
  for(let i=0;i<6000;i++){const hs=DMG.normalHits(S.archer_rain,T(n),null,{r,cfg:LIVE,weaponAtk:0}).hits;ns.add(hs.length);hs.forEach(h=>{tot++;if(!h.miss){hit++;if(!(h.crit?h.dmg===7:h.dmg>=5&&h.dmg<=6))bad++}})}
  check(eq([...ns].sort(),arr),`화살 비 몬스터 ${n}마리: ${arr[0]}~${arr[2]}발`);check(Math.abs(hit/tot-hp)<.012,`분포: 몬스터 ${n}마리 적중률 ${hp*100}% (${(hit/tot*100).toFixed(1)}%)`);check(!bad,'화살 비 일반 5~6 / 크리 7')}
 const one=DMG.normalHits(S.archer_rain,T(3),null,{r,cfg:LIVE});check(new Set(one.hits.map(h=>h.uid)).size===3&&one.pending.has(10),'다수 몬스터 → 자동 광역, 화살 배분은 임시(미정 10)')}
// 사망한 몬스터에게 추가 피해 없음 (화살 비가 먼저 쓰러뜨린 몬스터)
{const B=battle({rng:RNG.seeded(4),player:{cls:'archer',hp:45,maxHp:45,weaponAtk:0},skills:['archer_rain'],monsters:[{uid:'a',id:'slime',hp:1,maxHp:15},{uid:'b',id:'golem',hp:35,maxHp:35}]});
 const res=B.playerAttack('archer_rain','success');const onA=res.hits.filter(h=>h.uid==='a'&&!h.miss);const applied=onA.reduce((s,h)=>s+(h.applied||0),0);
 check(B.mons[0].dead&&applied===1&&onA.slice(1).every(h=>h.overkill&&h.applied===0),'쓰러진 몬스터에게는 남은 화살 피해 적용 안 함')}
// 무기 공격력 배율
{const W=10,r0=()=>RNG.fixed([0]);// 굴림 최솟값 고정
 const one=(id,n)=>DMG.normalHits(S[id],T(n||1),null,{r:r0(),cfg:LIVE,weaponAtk:W,crit:false}).hits;
 check(one('mage_missile')[0].dmg===2+10,'보조 100%: 2 + 10 (매직 미사일 최소 2, 28.7-2 확정)');check(one('mage_fireball')[0].dmg===3+12,'주 120%: 3 + 12');
 check(one('mage_bigfire')[0].dmg===5+15,'강화 150%: 5 + 15');check(one('mage_meteor')[0].dmg===10+20,'필살기 200%: 10 + 20');
 check(one('archer_triple').every(h=>h.dmg===3+4),'연속 활 발당 40%: 3 + 4');check(DMG.weaponMult(S.archer_triple)===.4&&DMG.weaponMult(S.archer_rain)===.25,'개별 스킬 배율이 분류 배율보다 우선');
 check(DMG.normalHits(S.archer_rain,T(1),null,{r:RNG.fixed([0]),cfg:LIVE,weaponAtk:W,crit:false}).hits.filter(h=>!h.miss).every(h=>h.dmg===Math.round(5+2.5)),'화살 비 발당 25%: 5 + 2.5 → 8 (반올림)');
 check(one('sword_slash')[0].dmg===13,'기본 검 베기 3 + 10×100%');
 // 광역: 무기 반영 후 비율 → 대상마다 반올림
 const f3=one('mage_fireball',3);check(f3.every(h=>h.dmg===Math.round((3+12)*.4)),'광역 비율: (3+12)×40% = 6');
 const m2=DMG.normalHits(S.mage_meteor,T(2),null,{r:r0(),cfg:LIVE,weaponAtk:1,crit:false}).hits;check(m2.every(h=>h.dmg===Math.round((10+2)*.7)),'메테오 2마리: (10+2)×70% = 8.4 → 8');
 const e3=DMG.normalHits(S.sword_earth,T(3),null,{r:RNG.seeded(9),cfg:LIVE,weaponAtk:1,crit:false}).hits;check(e3.reduce((a,h)=>a+h.dmg,0)===Math.round(7+1.5),'분할 광역: (7+1.5)=8.5 → 9 를 나눠도 총합 9')}
// 광역 비율 (명세 7.1) 2마리·3마리
{const r=()=>RNG.fixed([.99]);for(const [id,p2,p3,base] of [['mage_fireball',.6,.4,5],['mage_bigfire',.6,.4,8],['mage_meteor',.7,.5,13]]){
  const h2=DMG.normalHits(S[id],T(2),null,{r:r(),cfg:LIVE,crit:false}).hits,h3=DMG.normalHits(S[id],T(3),null,{r:r(),cfg:LIVE,crit:false}).hits;
  check(h2.length===2&&h2.every(h=>h.dmg===Math.round(base*p2))&&h3.length===3&&h3.every(h=>h.dmg===Math.round(base*p3)),`${S[id].n} 2마리 ${p2*100}%·3마리 ${p3*100}%`)}}
// 분할 총합 보존
{const r=RNG.seeded(77);let bad=0;for(let i=0;i<3000;i++){const tot=int(r,1,60),n=int(r,1,3),parts=DMG.splitTotal(tot,n,r);if(parts.reduce((a,b)=>a+b,0)!==tot||Math.max(...parts)-Math.min(...parts)>1)bad++}
 check(!bad,'분할 총합 = 원래 총 피해, 나머지는 1씩');check(eq(DMG.splitTotal(7,3,RNG.fixed([0,0])).slice().sort(),[2,2,3]),'예시: 7을 3마리에게 3·2·2');
 const c=new Set();for(let i=0;i<300;i++)c.add(DMG.splitTotal(7,3,r).indexOf(3));check(c.size===3,'나머지 피해는 무작위 대상에게')}
function int(r,a,b){return RNG.int(r,a,b)}
// 결빙: 정상 공격 성공 시 50%, 결빙 몬스터는 다음 몬스터 턴 1번 쉼
{const r=RNG.seeded(6);check(Math.abs(freq(20000,()=>DMG.rollStatus(S.archer_frozen,[{uid:'a',miss:false}],r).length>0)-.5)<.015,'분포: 결빙 50%');
 const B=battle({rng:RNG.fixed([0,0,0,0,.3,.3,.3,.3]),player:{cls:'archer',hp:45,maxHp:45,weaponAtk:0},skills:['archer_frozen','archer_shot'],monsters:[{uid:'k',id:'goblinKing',hp:50},{uid:'s',id:'slime',hp:15}]});
 B.setTarget('k');const a=B.playerAttack('archer_frozen','success');check(a.status[0]&&a.status[0].uid==='k'&&B.mons[0].frozen===1,'고른 대상(고블린 킹) 결빙');
 const m=B.monsterTurn('fail');check(m.acts.find(x=>x.uid==='k').frozen&&m.attackers===1&&m.sum===2&&m.dmg===2,'결빙 몬스터는 공격에서 빠짐 (슬라임 2만, 28.7-2 확정 공격력)');
 check(B.mons[0].frozen===0,'결빙은 한 턴 뒤 풀림');B.playerAttack('archer_shot','fail');const m2=B.monsterTurn('fail');check(m2.attackers===2&&m2.sum===m2.acts.find(x=>x.uid==='k').atk+2&&m2.acts.find(x=>x.uid==='k').atk>=5&&m2.acts.find(x=>x.uid==='k').atk<=6,'다음 턴에는 다시 공격 (고블린 킹 5~6 + 슬라임 2, 28.7-2 확정)')}
// 사망 몬스터 공격 제외 + 공격 대상 자동 변경 + 직접 선택
{const B=battle({rng:RNG.fixed([.5]),player:{cls:'sword',hp:50,maxHp:50,weaponAtk:0},skills:['sword_flash'],owned:['sword_flash'],monsters:[{uid:'a',id:'slime',hp:5,maxHp:15},{uid:'b',id:'goblin',hp:15},{uid:'c',id:'skeleton',hp:20}]});
 check(B.target==='a','전투 시작: 가장 앞 몬스터 자동 지정');check(B.setTarget('c')&&B.target==='c','직접 대상 선택');B.setTarget('a');
 const a=B.playerAttack('sword_flash','success');check(B.mons[0].dead&&B.target==='b'&&a.next==='b','대상이 쓰러지면 다음 생존 몬스터 자동 지정');check(a.pending.includes(11),'섬광검 다수 대상 범위 미정(11) 표시 (임시: 1명)');
 check(!B.setTarget('a'),'쓰러진 몬스터는 대상으로 못 고름');
 const m=B.monsterTurn('fail');check(m.acts.length===2&&!m.acts.some(x=>x.uid==='a')&&m.sum===int(RNG.fixed([.5]),2,3)+3,'쓰러진 몬스터는 공격에서 빠짐 (고블린 2~3 + 스켈레톤 3, 28.7-2 확정)');
 B.player.mp=25;check(B.begin('sword_flash').ok&&!B.setTarget('c')&&B.phase==='minigame','미니게임 중에는 대상 변경 불가')}
// 광역은 선택 대상과 관계없이 모두
{const B=battle({monsters:mons(3)});B.setTarget('m2');const a=B.playerAttack('mage_fireball','success');check(a.aoe&&eq(a.hits.map(h=>h.uid).sort(),['m0','m1','m2']),'광역 스킬은 모든 생존 몬스터')}

/* ================= 상태 관리: 중복 공격·중복 차감 방지 ================= */
{const B=battle({});const s1=B.begin('mage_fireball');check(s1.ok&&D.CATS.main.games.includes(s1.game)&&B.phase==='minigame','스킬 → 미니게임 상태');
 check(B.begin('mage_fireball')===null&&B.begin('mage_missile')===null,'미니게임 중 다른 스킬·같은 스킬 다시 누르기 무시');
 check(B.playerAttack('mage_missile','success')===null,'미니게임과 다른 스킬로 공격 불가');
 const mp0=B.player.mp;const a=B.playerAttack('mage_fireball','success');check(a&&B.player.mp===mp0-5,'공격 1번에 마나 1번 (5)');
 check(B.playerAttack('mage_fireball','success')===null&&B.player.mp===mp0-5,'같은 결과 두 번 → 무시, 마나 그대로');
 check(B.monsterTurn('fail')&&B.monsterTurn('fail')===null,'몬스터 턴도 한 번만');check(B.phase==='player'&&B.turn===2,'다음 공격 턴');
 const c=battle({});c.begin('mage_meteor');check(c.cancelBegin()&&c.phase==='player'&&c.player.mp===50,'미니게임을 못 만들면 되돌림 (마나 그대로)')}

/* ================= 24.2 마나 ================= */
{const mk=(mp,r)=>battle({rng:r||RNG.fixed([.9]),player:{cls:'mage',hp:45,maxHp:45,weaponAtk:0,mp,maxMp:50}});
 let B=mk(50);B.playerAttack('mage_missile','success');check(B.player.mp===50,'보조 스킬 MP 소모 없음');B.monsterTurn('fail');B.playerAttack('mage_missile','fail');check(B.player.mp===50,'보조 스킬 실패해도 0');
 B=mk(50);let a=B.playerAttack('mage_meteor','success');check(a.mp.spent===20&&B.player.mp===30,'정상 공격 100% (필살기 20)');
 B=mk(50,RNG.fixed([.1,.5,.5]));a=B.playerAttack('mage_meteor','fail');check(a.outcome==='weak'&&a.mp.spent===10&&B.player.mp===40,'약한 공격 50% (10)');
 B=mk(50,RNG.fixed([.9]));a=B.playerAttack('mage_bigfire','timeout');check(a.outcome==='fail'&&a.mp.spent===5&&B.player.mp===45,'공격 불발 50% (5)');
 B=mk(19);check(B.canUse('mage_meteor').why==='mana'&&B.begin('mage_meteor').why==='mana'&&B.playerAttack('mage_meteor','success')===null&&B.player.mp===19,'MP 부족 → 사용 차단 (전체 필요 MP 20 확인)');
 check(B.canUse('mage_bigfire').ok&&B.canUse('mage_missile').ok,'MP 19 → 강화(10)·보조는 가능');
 // 홀수 50%: 미정(3) → 테스트 값 ceil
 const odd=RU.cfg({classMp:{mage:50},skillMp:{sub:0,main:5,power:10,ult:20},halfRound:null});const pend=new Set();check(MANA.spend(S.mage_fireball,'fail',odd,pend)===3&&pend.has(3),'홀수 MP 50%: 미정(3) 표시 + 임시 올림 (5→3)');
 check(MANA.spend(S.mage_fireball,'weak',RU.cfg({classMp:{},skillMp:{main:5},halfRound:'floor'}))===2,'정하면 그대로 (내림 5→2)');
 // 마나 음수 없음
 check(MANA.apply(3,10)===0,'마나 음수 방지');
 // 전투 중 자동 회복 없음
 B=mk(50,RNG.seeded(3));B.playerAttack('mage_fireball','success');const left=B.player.mp;B.monsterTurn('fail');B.playerAttack('mage_missile','success');B.monsterTurn('fail');check(B.player.mp===left,'전투 중 자동 회복 없음');
 // 누락 설정 회귀 테스트: 명시적으로 MP 설정을 제거했을 때만 비활성화
 const L=BT.createBattle({rng:RNG.seeded(2),cfg:RU.cfg({classMp:null,skillMp:null}),player:{cls:'mage',hp:45,maxHp:45,weaponAtk:0},skills:['mage_meteor'],monsters:mons(1)});
 const la=L.playerAttack('mage_meteor','success');check(!L.manaOn&&L.player.mp===null&&la&&la.pending.includes(1)&&la.pending.includes(2),'운영: MP 미정이면 마나 계산 꺼짐 + 미정 1·2 표시');
 check(MANA.cost(S.mage_meteor,LIVE)===20&&MANA.cost(S.mage_missile,LIVE)===0&&MANA.spend(S.mage_fireball,'fail',LIVE)===3,'운영: 필살기 20, 보조 0, 주 스킬 실패 3');
 const A=battle({cfg:LIVE});const la2=A.playerAttack('mage_meteor','success');check(A.manaOn&&la2.mp.spent===20&&A.player.mp===30&&!la2.pending.includes(1)&&!la2.pending.includes(2),'운영 MP 실제 차감');
 for(const [cls,mp] of Object.entries({mage:50,archer:30,sword:25,tao:40}))check(MANA.maxMp(cls,LIVE)===mp,'운영 기본 MP '+cls+' '+mp)}

/* ================= 24.3 방어 ================= */
{const tiers=[['fail',1],['slight',.8],['normal',.6],['good',.4],['great',.2],['evade',0]];
 check(eq(RU.CONFIRMED.defense.map(t=>[t[0],t[2]]),tiers),'방어 6단계 받는 피해 100·80·60·40·20·0%');
 for(const [t,k] of tiers){const d=DEF.monsterDamage([20],0,t,LIVE);check(d.dmg===Math.round(20*k),`${DEF.tierName(t)}: 20 → ${Math.round(20*k)}`)}
 check(DEF.monsterDamage([7],0,'slight',LIVE).dmg===6&&DEF.monsterDamage([7],0,'great',LIVE).dmg===1&&DEF.monsterDamage([3],0,'great',LIVE).dmg===1,'최종 피해 반올림 (5.6→6, 1.4→1, 0.6→1)');
 check(DEF.monsterDamage([30,12],0,'evade',LIVE).dmg===0,'완전 회피는 항상 0');
 // 장비 방어력: 합산 후 1번 차감(제안 방식, 미정 6)
 const p=new Set();const d=DEF.monsterDamage([7,5],3,'fail',LIVE,p);check(d.pre===9&&d.dmg===9&&p.has(6),'다수 몬스터 + 방어력 3: 합산 12 - 3 = 9 (미정 6 표시)');
 check(DEF.monsterDamage([7,5],3,'fail',RU.cfg({multiDefense:'perMonster'})).dmg===6,'몬스터별 차감으로 정하면 그대로 (4+2)');
 check(DEF.monsterDamage([2],5,'fail',LIVE).dmg===0,'방어력이 공격력보다 크면 0 (음수 없음)');
 check(DEF.monsterDamage([8],2,'normal',LIVE).dmg===Math.round(6*.6),'방어력 적용 후 비율: (8-2)×60%');
 const q=new Set();DEF.monsterDamage([1],0,'great',LIVE,q);check(!q.has(7)&&LIVE.u.minHit1===false,'회피 외 최소 피해 1: 28.7-2 확정 (기존 방어력 계산 유지, 최소 1 없음) → 미정(7) 표시 없음');check(DEF.monsterDamage([1],0,'great',RU.cfg({minHit1:true})).dmg===1&&DEF.monsterDamage([1],0,'great',LIVE).dmg===0,'최소 1을 정하면 적용 (0.2 → 1)');
 // 다수 몬스터 동시 공격 + 방어 판정 1번
 const B=battle({rng:RNG.fixed([.5]),monsters:[{uid:'a',id:'slime',hp:15},{uid:'b',id:'goblin',hp:15},{uid:'c',id:'orc',hp:30}]});B.playerAttack('mage_missile','fail');
 const m=B.monsterTurn('good');check(m.attackers===3&&m.sum===2+int(RNG.fixed([.5]),2,3)+int(RNG.fixed([.5]),5,7)&&m.dmg===Math.round(m.sum*.4)&&B.player.hp===45-m.dmg,'3마리 동시 공격 → 합산 피해에 방어 1번 (40%)');
 check(B.log.filter(l=>l.t==='mon').length===1,'몬스터 턴 기록 1번')}
// 타이밍 게이지 (테스트 값)
{const g=DEF.gaugeFor(1,TESTC);check(g&&g.cps===.6&&g.windowMs===4000,'테스트 게이지: 왕복 0.6/초, 4초');
 const gl=DEF.gaugeFor(1,LIVE),gl5=DEF.gaugeFor(5,LIVE);check(gl&&gl.cps===.7&&gl.windowMs===4000&&gl5.cps>gl.cps&&gl5.half.great<gl.half.great,'운영 게이지 활성화, 레벨에 따른 난이도 증가');
 check(gl.half.evade<g.half.evade&&gl.half.great<g.half.great&&gl.minPx===12,'운영 판정 영역은 테스트보다 좁음');
 check(DEF.gaugeFor(1,RU.cfg({gaugeSpeed:null,gaugeZones:null}))===null,'설정 누락 시 비활성화 회귀');
 check(DEF.pointerPos(0,1)===0&&Math.abs(DEF.pointerPos(250,1)-.5)<1e-9&&Math.abs(DEF.pointerPos(500,1)-1)<1e-9&&Math.abs(DEF.pointerPos(750,1)-.5)<1e-9,'포인터는 시간으로만 정해짐 (왕복)');
 check(DEF.judge(.5,g)==='evade'&&DEF.judge(.5+g.half.great-.001,g)==='great'&&DEF.judge(.5-g.half.good+.001,g)==='good'&&DEF.judge(.5+g.half.normal-.001,g)==='normal'&&DEF.judge(.5+g.half.slight-.001,g)==='slight'&&DEF.judge(.02,g)==='fail','위치 → 6단계 판정');
 check(g.half.evade<g.half.great&&g.half.great<g.half.good&&g.half.good<g.half.normal,'방어 성공·완전 회피 구간이 더 좁음');
 const g5=DEF.gaugeFor(5,TESTC);check(g5.cps>g.cps&&g5.half.great<g.half.great&&g5.half.evade>=TESTC.u.gaugeZones.minHalf,'몬스터 레벨이 높을수록 빠르고 좁게 (최소 폭 유지)');
 const wide=DEF.widenForPx(g5,320,28);check(wide.half.evade*2*320>=28-1e-9,'휴대폰 폭 320px: 가장 좁은 구간도 28px 이상');
 // 입력 시각으로 판정 → 프레임과 무관
 const at=pos=>pos/(g.cps*2)*1000;const s=DEF.createSession(g,1000);check(s.press(1000+at(.5))==='evade'&&Math.abs(s.pos-.5)<1e-9,'가운데에서 누르면 완전 회피');
 check(s.press(1000+at(.0))===null&&s.result==='evade'&&s.presses===2,'두 번째 입력은 무시 (연속 입력 방지)');
 const s2=DEF.createSession(g,0);check(s2.tick(3999)===null&&s2.tick(4000)==='fail'&&s2.timeout,'방어 기회 4초가 지나면 방어 실패');check(s2.press(10)===null,'시간 초과 뒤 입력 무시');
 const s3=DEF.createSession(g,0);check(s3.press(at(.1))==='fail','바깥에서 누르면 방어 실패');
 // 같은 입력 시각이면 프레임(틱) 횟수와 상관없이 같은 결과
 const sa=DEF.createSession(g,0),sb=DEF.createSession(g,0);for(let t=0;t<at(.45);t+=16)sa.tick(t);for(let t=0;t<at(.45);t+=50)sb.tick(t);check(sa.press(at(.45))===sb.press(at(.45))&&sa.result===DEF.judge(.45,g),'프레임 속도가 달라도 같은 판정')}
// 전투: 게이지 없이(운영) 몬스터 턴 → 100% + 미정 4·5
{const L=BT.createBattle({rng:RNG.fixed([.5]),cfg:RU.cfg({gaugeSpeed:null,gaugeZones:null}),player:{cls:'tao',hp:50,maxHp:50,weaponAtk:0},skills:['tao_ki'],monsters:mons(2,'goblin',15)});L.playerAttack('tao_ki','fail');
 const m=L.monsterTurn();check(m.tier==='fail'&&m.dmg===2*int(RNG.fixed([.5]),2,3)&&m.pending.includes(4)&&m.pending.includes(5),'운영: 게이지 미정 → 방어 실패와 같이 100%, 미정 4·5 표시');
 check(eq(Object.keys(RU.CONFIRMED.defenseFx),['mage','archer','sword','tao'])&&RU.CONFIRMED.defenseFx.mage[1]==='순간이동'&&RU.CONFIRMED.defenseFx.tao[1]==='잔상 회피','직업별 방어·회피 연출 이름')}

/* ================= 24.4 미니게임 ================= */
{check(eq(RU.CONFIRMED.games,{sub:['memory','numseq'],main:['arith','pattern','balance'],power:['shapefit','tangram'],ult:['rulefind']}),'분류별 미니게임 (주 스킬에 저울 포함)');
 const r=RNG.seeded(31),N=30000;for(const [cat,gs] of Object.entries(RU.CONFIRMED.games)){const cnt={};for(let i=0;i<N;i++){const g=BT.pickGame(cat,r);cnt[g]=(cnt[g]||0)+1}
  check(eq(Object.keys(cnt).sort(),gs.slice().sort()),`${D.CATS[cat].n}: 그 분류의 미니게임만`);check(gs.every(g=>Math.abs(cnt[g]/N-1/gs.length)<.012),`${D.CATS[cat].n}: 같은 확률 (${gs.map(g=>(cnt[g]/N*100).toFixed(1)+'%').join(' ')})`)}
 const B=battle({});const seen=new Set();for(let i=0;i<60;i++){const b=battle({rng:RNG.seeded(i)});seen.add(b.begin('mage_fireball').game)}check(eq([...seen].sort(),['arith','balance','pattern']),'전투에서 주 스킬 → 덧셈·패턴·저울 무작위')}
// 연령별 난이도·제한 시간
{const r=RNG.seeded(5),L=(g,a)=>MG.limits(g,a);
 check(eq(AGES.map(a=>MG.makeProblem('memory',a,{rng:r}).q.cards.length),[6,8,10,12,12])&&L('memory',6).show===10000&&L('memory',6).answer===5000&&MG.TRIES.memory===1,'기억력 카드 6·8·10·12장, 10초 공개, 5초 선택, 1번');
 check(eq(AGES.map(a=>MG.makeProblem('numseq',a,{rng:r}).q.len),[6,7,8,9,10])&&L('numseq',9).show===10000&&L('numseq',9).answer===10000,'숫자 순서 6~10개, 10초·10초');
 check(AGES.every(a=>L('arith',a).answer===10000),'덧셈·뺄셈 10초');
 const ar=AGES.map(a=>MG.makeProblem('arith',a,{rng:r}).q);check(eq(ar.map(q=>q.nums.length),[2,3,2,3,3])&&ar.every(q=>q.ops.every(o=>o==='+'||o==='-')),'덧셈·뺄셈 항 수 2·3·2·3·3, 곱셈·나눗셈 없음');
 check(eq(AGES.map(a=>L('pattern',a).answer),[15000,15000,15000,10000,10000]),'숫자 패턴 15·15·15·10·10초');
 const kinds=a=>{const s=new Set();for(let i=0;i<150;i++)s.add(MG.makeProblem('pattern',a,{rng:r}).rule.kind);return [...s].sort()};
 check(eq(kinds(9),['alt'])&&kinds(10).every(k=>k==='grow'||k==='geo')&&kinds(10).includes('grow'),'패턴: 9세 교차, 10세 이상 변화하는 증가폭');
 for(const a of AGES){const c=MG.BAL[a];let bad=0;for(let i=0;i<120;i++){const p=MG.makeProblem('balance',a,{rng:r});if(p.q.target<c.t[0]||p.q.target>c.t[1]||p.q.weights.length<c.n[0]||p.q.weights.length>c.n[1]||!MG.balanceSolution(p.q.target,p.q.weights))bad++}
  check(!bad&&L('balance',a).answer===15000,`저울 ${a}세: 목표 ${c.t.join('~')}·무게추 ${c.n.join('~')}개·풀 수 있음·15초`)}
 check(eq(MG.BAL[10],{t:[50,100],n:[20,30]}),'저울 10세 이상: 50~100, 20~30개');
 check(eq(AGES.map(a=>[MG.FIT[a].w,MG.FIT[a].h,MG.FIT[a].k]),[[3,2,[2,3]],[3,3,[3,4]],[4,3,[4,5]],[4,4,[4,6]],[5,4,[5,7]]])&&AGES.every(a=>L('shapefit',a).answer===30000),'도형 맞추기 판·조각 수, 30초');
 check(eq(AGES.map(a=>MG.TAN[a].k),[[2,3],[3,4],[4,5],[5,7],[7,7]])&&eq(AGES.map(a=>MG.TAN[a].guide),['all','some','outline','outline','outline'])&&MG.TAN[10].complex&&AGES.every(a=>L('tangram',a).answer===30000),'칠교 조각 수·가이드·10세 복잡한 도형, 30초');
 check(eq(AGES.map(a=>MG.RF_OPTS[a]),[[4,4],[4,6],[6,6],[8,8],[8,12]])&&eq(AGES.map(a=>L('rulefind',a).answer),[20000,18000,15000,12000,10000]),'필살기(그림 찾기) 보기 수·제한 시간 20·18·15·12·10초');
 const types=new Set(Object.values(MG.RF_TYPES).flat());check(['repAB','repABC','repAAB','count','rot','cond2','cond3','common'].every(t=>types.has(t)),'그림 찾기 문제 유형 유지 (AB·ABC·AAB·개수·회전·여러 속성·공통 기호)');
 for(const a of AGES){let bad=0;for(let i=0;i<120;i++){const p=MG.makeProblem('rulefind',a,{rng:r});if(!MG.validate(p))bad++;if(p.q.opts.filter(o=>MG.fKey(o)===p.a).length!==1)bad++}check(!bad,`그림 찾기 ${a}세: 정답이 정확히 하나`)}}
// 저울 규칙: 무게추 중복 사용 차단·제거·자동 성공·시간 초과
{const p={game:'balance',age:6,q:{target:9,weights:[4,5,2,7]},a:null,limit:MG.limits('balance',6)};let t=0;const res=[];const run=MG.createRun(p,{now:()=>t,onResult:x=>res.push(x)});run.start();
 check(run.progress([0,0,1])===false&&run.phase==='answer','같은 무게추 두 번(4+4+... ) 인정 안 함');check(run.progress([0])===false,'모자라면 계속');check(run.progress([0,2])===false,'4+2 ≠ 9 계속 (선택 제거 후 다시 고르기 가능)');
 check(run.progress([0,1])===true&&res[0]==='success','4+5 = 9 → 자동 성공');check(run.progress([2,3])===false&&res.length===1,'성공 뒤에는 다시 판정 안 함');
 const r2=MG.createRun(p,{now:()=>t,onResult:x=>res.push(x)});r2.start();t+=15000;r2.tick();check(res[1]==='timeout','15초 지나면 실패');
 check(!MG.check(p,[1,3,3])&&MG.check(p,[3,2]),'저울 정답 검사 (7+2)')}
// 단일 무게추가 목표와 같은 경우 첫 선택에서 종료되어야 한다 (UI 회귀 원인).
{const p={game:'balance',age:7,q:{target:9,weights:[9,2,3,4,5]},a:null,limit:MG.limits('balance',7)};const results=[];const r=MG.createRun(p,{now:()=>0,onResult:v=>results.push(v)});r.start();check(MG.validate(p)&&r.progress([0])===true&&r.result==='success','저울: 단일 정답도 자동 성공');check(r.progress([])===false&&r.progress([0])===false&&results.length===1,'저울: 자동 성공 뒤 선택 해제·중복 입력 무시')}
// 미니게임 종료 이벤트 한 번만
{let t=0,n=0;const p=MG.makeProblem('rulefind',10,{rng:RNG.seeded(3)});const run=MG.createRun(p,{now:()=>t,onResult:()=>n++});run.start();
 const ai=p.q.opts.findIndex(o=>MG.fKey(o)===p.a);run.submit(ai);run.submit(ai);run.finish('fail');t+=99999;run.tick();check(n===1&&run.result==='success','미니게임 결과는 한 번만');
 const run2=MG.createRun(p,{now:()=>t,onResult:()=>n++});run2.start();t+=10000;run2.tick();check(run2.result==='timeout'&&n===2,'필살기 10세 이상: 10초 지나면 실패')}
// 문제 중복 방지 (최근 30개)
{const r=RNG.seeded(8);for(const g of ['balance','arith','rulefind']){const hist={};const sig=[];for(let i=0;i<60;i++)sig.push(MG.makeProblem(g,8,{rng:r,hist}).sig);check(!sig.some((s,i)=>i&&s===sig[i-1])&&hist[g].length===MG.RECENT,`${D.GAMES[g].n}: 연속 같은 문제 없음, 최근 30개 기록`)}}

/* ================= 24.5 회복·저장 ================= */
{const mem={};const ls={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v)}};
 const old=JSON.stringify({name:'하늘',age:8,coins:5,rpg:{cls:'mage',lv:3}});mem['brainpark-v2']=old;
 // Phase 25 저장 (owned·mp·rec 없음, 스킬 4개 장착)
 const p25={v:1,cls:'mage',skills:['mage_missile','mage_fireball','mage_bigfire','mage_meteor'],gold:12,exp:7,lv:1,hp:30,eq:{weapon:{id:'w0_mage',n:'견습 지팡이',atk:1,base:true},top:null,bottom:null,hat:null,gloves:null,shoes:null,ring:null,necklace:null},bag:[],drops:[],paid:{'x:0:m0':1},hist:{memory:['a']},kills:{slime:2},hunt:null,kingdom:{v:0,buildings:[]}};
 mem['brainpark-rpg2-v1']=JSON.stringify(p25);
 const d=ST.load(ls);check(d.gold===12&&d.exp===7&&d.hp===30&&d.kills.slime===2&&d.paid['x:0:m0']&&eq(d.hist.memory,['a']),'Phase 25 저장 불러오기 (골드·경험치·체력·이력 그대로)');
 check(eq(d.owned,['mage_missile'])&&eq(d.skills,['mage_missile'])&&d.mp===null&&eq(d.rec,{}),'새 필드 채움: 보유 = 보조 스킬, 장착은 보유 스킬만');
 check(ST.save(ls,d)&&mem['brainpark-v2']===old,'저장 → 기존 brainpark-v2 그대로');
 const d2=ST.load(ls);check(eq(d2,d),'재접속: 같은 데이터');
 // 테스트 설정(MP 켜짐)에서 회복
 const c=TESTC;const e=ST.defaults();ST.chooseClass(e,'archer',c);check(e.mp===30&&e.hp===45,'테스트 설정: 궁수 MP 30');
 e.hp=20;e.mp=10;check(ST.recoverWin(e,'win:b1',c)&&e.hp===20+Math.round(4.5)&&e.mp===13,'승리 후 HP 10%(4.5→5)·MP 10%(3) 회복');
 check(!ST.recoverWin(e,'win:b1',c)&&e.hp===25&&e.mp===13,'같은 전투 회복은 한 번만');
 e.hp=44;e.mp=29;ST.recoverWin(e,'win:b2',c);check(e.hp===45&&e.mp===30,'최대치 초과 없음');
 e.hp=3;e.mp=0;ST.restoreAll(e,c);check(e.hp===45&&e.mp===30,'왕국 복귀 시 전체 회복');
 // 운영: HP와 MP 모두 회복
 const f=ST.defaults();ST.chooseClass(f,'sword');f.hp=10;f.mp=10;ST.recoverWin(f,'w',LIVE);check(f.hp===15&&f.mp===13,'운영: 승리 HP 5, MP 3 회복');
 // 테스트 전용 보유 스킬은 저장하지 않음
 RU.setMode('test',{allSkills:true});const g=ST.defaults();ST.chooseClass(g,'tao');check(ST.owned(g).length===4&&g.owned.length===1,'테스트 화면 전체 스킬 보유는 저장에 쓰지 않음');RU.setMode('live');check(ST.owned(g).length===1,'일반 플레이에서는 테스트 스킬 지급 없음')}

done('rpg2-phase26');
