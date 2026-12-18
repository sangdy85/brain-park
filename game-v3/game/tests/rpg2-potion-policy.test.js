// 물약 최종 밸런스 지시서 (2026-12-15) — 사용 시점·챕터 회복 상한·저장/초기화 방지 (시험 구현, 실제 저장 경로 LAB.*)
// 합성 마스터·합성 편성 CSV (tests/fixtures/ep1-synthetic.json, rpg2-lab-chapter 와 같은 합성). 전투는 실제 엔진 판정 (몬스터 HP 1 로 낮춤 = 시험 설정, 기록).
// 시험 설정(기록): 물약 보유량·손상 HP 는 저장에 직접 넣음 (강제 지급·피해 흉내, 실제 구매·전투 피해 아님).
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),PL=require('../rpg2/lab-plan.js'),SH=require('../rpg2/lab-shop.js'),ST=require('../rpg2/store.js'),GR=require('../rpg2/growth.js'),D=require('../rpg2/data.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const FX=JSON.parse(JSON.stringify(require('./fixtures/ep1-synthetic.json')));FX.chapter_results=[{chapter:1,start_level:1,end_level:2,battle_count:4,xp:7},{chapter:2,start_level:2,end_level:3,battle_count:1,xp:3}];   // 합성: CH1 4전투·CH2 1전투 (검사용)
const M0=LM.build(FX).master;
const CSV='챕터,전투,몬스터,마리\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n1,3,SYN_A1,1\n1,4,SYN_A2,1\n2,1,SYN_A1,1\n';
const M=PL.attach(M0,PL.build(M0,PL.parseCsv(CSV).rows)).master;
const v=L=>LAB.battleView(L);let q=0;const rq=()=>'p'+(++q);const X=L=>{const d=LAB.read(L);return {n:d.labShopN|0,cid:d.labCid||null}};
const winNow=async L=>{await L.SAVE.tx('t-weak',d=>{d.labBattle.spawn.forEach(m=>{m.hp=1});return {ok:true}});let x=v(L);for(let i=0;i<8&&!x.rec.end;i++){if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:s,mg:'success'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'evade'},x.n,x.rec.bid);x=v(L)}return x.rec.end};
const loseNow=async L=>{await L.SAVE.tx('t-strong',d=>{const b=d.labBattle;b.p0.hp=1;d.hp=1;b.spawn.forEach(m=>{m.hp=m.maxHp=9999;m.atk=[50,50]});return {ok:true}});let x=v(L);for(let i=0;i<8&&!x.rec.end;i++){if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:s,mg:'fail'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'fail'},x.n,x.rec.bid);x=v(L)}return x.rec.end};
const hurt=(L,hp,mp)=>L.SAVE.tx('t-hurt',d=>{d.hp=hp;if(mp!=null)d.mp=mp;return {ok:true}});
const give=(L,pots)=>L.SAVE.tx('t-give',d=>{d.labPotions=Object.assign(d.labPotions||{},pots);return {ok:true}});
const use=(L,id)=>LAB.usePotion(L,id,rq(),X(L));
async function char(){const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});LAB.useMaster(L,M);await LAB.newChar(L,'mage',{master:M.id});await L.SAVE.tx('t-lv',d=>{d.exp=GR.totalExpForLevel(20);GR.syncLevel(d,LAB.cfg());d.hp=ST.maxHp(d);d.mp=ST.maxMp(d,LAB.cfg());return {ok:true}});return {L,ls,locks}}
(async()=>{
const P=SH.POT_POLICY;check(P.hpCapPct===.05&&P.mpCapPct===.03&&P.perGap.hp===1&&P.perGap.mp===1,'정책 값: 챕터 HP 5%·MP 3%, 전투 사이 HP 1·MP 1');
check(['1:.02:.01','2:.03:.015','3:.04:.02','4:.05:.03'].every(s=>{const [t,h,m]=s.split(':');return SH.potionOf('hp-t'+t).hp===+h&&SH.potionOf('mp-t'+t).mp===+m}),'등급 4종 × HP·MP 회복률 (지시서 표)');
const {L,ls,locks}=await char();await give(L,{'hp-t1':5,'hp-t4':5,'mp-t1':5,'hp-s':3});
// 1. 첫 전투 전 · 전투 중
let r=await LAB.startChapter(L,1);check(r.ok&&r.battles===4,'CH1 4전투 시작');await hurt(L,10,1);
{const w=(await use(L,'hp-t1')).why;check(w==='before-first'||w==='no-hunt','첫 전투 전 사용 불가 ('+w+')')}
await LAB.startBattle(L);const d0=LAB.read(L),a0=d0.labPotAtt;const mh0=ST.maxHp(d0),mm0=ST.maxMp(d0,LAB.cfg());
check(a0&&a0.id===d0.labHunt.id&&a0.maxHp===d0.labBattle.p0.maxHp&&a0.hpCap===Math.floor(a0.maxHp*.05)&&a0.mpCap===Math.floor(a0.maxMp*.03),'챕터 진입: 시도 ID·진입 최대 HP '+a0.maxHp+'·MP '+a0.maxMp+' → 상한 HP '+a0.hpCap+'·MP '+a0.mpCap+' (버림)');
let u=await use(L,'hp-t1');check(u.why==='battle'&&LAB.read(L).labPotions['hp-t1']===5,'전투 중 사용 불가, 차감 없음');
// 2. 이긴 뒤 다음 전투 전: HP 1·MP 1
check(await winNow(L)==='win','1전 승리');await hurt(L,10,1);
let info=LAB.potInfo(L);const t1=info.list.find(x=>x.id==='hp-t1');const base1=Math.max(1,Math.floor(ST.maxHp(LAB.read(L))*.02));
check(info.gap&&t1.ok&&t1.amount===Math.min(base1,a0.hpCap),'사용 전 표시 = 실제 회복량 min(기본 '+base1+', 손실, 남은 한도 '+a0.hpCap+') = '+t1.amount);
u=await use(L,'hp-t1');check(u.ok&&u.amount===t1.amount&&LAB.read(L).hp===10+t1.amount&&LAB.read(L).labPotions['hp-t1']===4,'1전 뒤 하급 HP 물약: HP 10→'+(10+t1.amount));
u=await use(L,'hp-t4');check(u.why==='used'&&LAB.read(L).labPotions['hp-t4']===5,'같은 쉬는 시간에 다른 등급 HP 물약 → 거부 (우회 금지), 차감 없음');
u=await use(L,'mp-t1');check(u.ok&&u.amount===Math.min(Math.max(1,Math.floor(ST.maxMp(LAB.read(L),LAB.cfg())*.01)),a0.mpCap),'MP 물약은 따로 1개 (+'+u.amount+')');
check((await use(L,'mp-t1')).why==='used','MP 두 번째 거부');
// 3. 새로고침·다른 탭·장비·레벨업으로 초기화 안 됨
{const L2=LAB.open({ls,locks});LAB.useMaster(L2,M);check((await use(L2,'hp-t4')).why==='used'&&LAB.read(L2).labPotAtt.hpUsed===t1.amount,'다시 열기(새로고침·재접속) 뒤에도 사용 기록 그대로');
 await L.SAVE.tx('t-lvup',d=>{d.exp=GR.totalExpForLevel(25);GR.syncLevel(d,LAB.cfg());return {ok:true}});const d=LAB.read(L);
 check(ST.maxHp(d)>mh0&&d.labPotAtt.hpCap===a0.hpCap&&d.labPotAtt.maxHp===a0.maxHp&&d.labPotAtt.hpUsed===t1.amount,'챕터 중 레벨업(최대 HP '+mh0+'→'+ST.maxHp(d)+') → 상한·누적 그대로');
 const it=d.bag.find(x=>x&&x.uid);if(it){await LAB.equip(L,it.uid)}check(LAB.read(L).labPotAtt.hpCap===a0.hpCap,'장비 변경 → 상한 그대로')}
// 4. 다음 쉬는 시간: 다시 1개씩, 누적이 상한까지
await LAB.endBattle(L);await LAB.startBattle(L);check(await winNow(L)==='win','2전 승리');await hurt(L,1,1);
info=LAB.potInfo(L);const left=a0.hpCap-t1.amount;const t4=info.list.find(x=>x.id==='hp-t4');
check(info.kinds.hp.left===left&&t4.amount===Math.min(Math.max(1,Math.floor(ST.maxHp(LAB.read(L))*.05)),left),'2전 뒤: 남은 HP 한도 '+left+', 최상급 실제 회복 '+t4.amount+' (기본 '+t4.base+')');
u=await use(L,'hp-t4');const sumAfter=LAB.read(L).labPotAtt.hpUsed;check(u.ok&&sumAfter<=a0.hpCap,'누적 HP 회복 '+sumAfter+' ≤ 상한 '+a0.hpCap);
// 5. 상한을 다 쓰면 0 → 사용·차감 안 함
await LAB.endBattle(L);await LAB.startBattle(L);check(await winNow(L)==='win','3전 승리');await hurt(L,1,1);
const att3=LAB.read(L).labPotAtt;if(att3.hpUsed<att3.hpCap){await use(L,'hp-t4');await L.SAVE.tx('t-gap',d=>{d.labPotAtt.hpGap=false;return {ok:true}})}   // 한도를 다 쓰게 (시험 설정)
{const n0=LAB.read(L).labPotions['hp-s'];const u2=await use(L,'hp-s');check(u2.why==='cap'&&LAB.read(L).labPotions['hp-s']===n0&&LAB.read(L).labPotAtt.hpUsed===a0.hpCap,'상한을 다 쓰면 실제 회복 0 → 거부(cap), 차감 없음')}
// 6. 가득 찬 상태: 0 → 거부
await L.SAVE.tx('t-full',d=>{d.mp=ST.maxMp(d,LAB.cfg());return {ok:true}});{const u3=await use(L,'mp-t1');check(u3.why==='full'||u3.why==='cap','MP 가득 → 거부 ('+u3.why+')')}
// 7. 마지막 전투 뒤 · 진 뒤
await LAB.endBattle(L);await LAB.startBattle(L);check(await winNow(L)==='win','4전(마지막) 승리');await hurt(L,1,1);
check((await use(L,'hp-t1')).why==='hunt-over'&&!LAB.potInfo(L).gap,'마지막 전투 뒤 물약 단계 없음');
// 8. 왕국 귀환 → 시도 끝, 새 시도는 새 기록, 소비한 물약은 돌려주지 않음
{const before=JSON.stringify(LAB.read(L).labPotions);await LAB.kingdom(L);r=await LAB.startChapter(L,1);await LAB.startBattle(L);const a=LAB.read(L).labPotAtt;
 check(a.id!==a0.id&&a.hpUsed===0&&JSON.stringify(LAB.read(L).labPotions)===before&&LAB.read(L).labHunt.at===0,'다시 시작 = 새 시도 (새 기록·1전부터), 소비한 물약 반환 없음');
 check(await winNow(L)==='win','새 시도 1전 승리');await hurt(L,1,1);await LAB.kingdom(L);const d=LAB.read(L);
 check(!d.labHunt&&d.hp===ST.maxHp(d)&&d.labCh.cur.over,'챕터 도중 왕국 귀환: 회복하지만 그 시도는 끝 (진행 유지 안 됨 → 회복 제한 우회 불가)');
 r=await LAB.startChapter(L,1);check(r.ok&&!r.resumed&&LAB.read(L).labHunt.at===0,'귀환 뒤 같은 챕터는 1전부터 새로')}
// 9. 진 뒤
{await LAB.startBattle(L);check(await winNow(L)==='win','1전 승리');await LAB.endBattle(L);await LAB.startBattle(L);check(await loseNow(L)==='lose','2전 패배');await hurt(L,1,1);
 check((await use(L,'hp-t1')).why==='hunt-over','진 뒤 사용 불가');await LAB.kingdom(L)}
// 10. 단일 전투 챕터 (CH2 1전투)
{await L.SAVE.tx('t-ch1',d=>{d.labCh.done[1]=d.labCh.done[1]||{clears:1};return {ok:true}});r=await LAB.startChapter(L,2);if(r.ok){await LAB.startBattle(L);check(await winNow(L)==='win','CH2 승리');await hurt(L,1,1);check((await use(L,'hp-t1')).why==='single','단일 전투 챕터: 물약 사용 없음')}else check(false,'CH2 시작 '+r.why);await LAB.kingdom(L)}
// 11. 다른 탭 동시 사용: 한 개만
{await LAB.startChapter(L,1);await LAB.startBattle(L);await winNow(L);await hurt(L,1,1);const L2=LAB.open({ls,locks});LAB.useMaster(L2,M);const e1=X(L),e2=X(L2);
 const [a,b]=await Promise.all([LAB.usePotion(L,'hp-t1',rq(),e1),LAB.usePotion(L2,'hp-t4',rq(),e2)]);const d=LAB.read(L);
 check([a,b].filter(x=>x.ok).length===1&&d.labPotAtt.hpGap===true,'두 탭이 같은 쉬는 시간에 HP 물약 → 한 개만 ('+[a.why,b.why].join(',')+')');
 const id='same-req';const ex=X(L);await hurt(L,1,1);const [c1,c2]=await Promise.all([LAB.usePotion(L,'mp-t1',id,ex),LAB.usePotion(L,'mp-t1',id,ex)]);check(c1.ok&&c2.dup&&LAB.read(L).labPotAtt.mpGap,'같은 요청 두 번 → 한 번만 소비')}
// 12. 저장 실패 → 부분 반영 없음
{const before=ls.getItem('bp2lab:brainpark-rpg2-v1');await LAB.endBattle(L);await LAB.startBattle(L);await winNow(L);await hurt(L,1,1);const snap=ls.getItem('bp2lab:brainpark-rpg2-v1');
 const orig=ls.setItem;ls.setItem=()=>{throw new Error('quota')};try{await use(L,'hp-t1')}catch(e){}ls.setItem=orig;check(ls.getItem('bp2lab:brainpark-rpg2-v1')===snap&&before!==snap,'저장 실패 → 물약·HP·누적 기록 그대로')}
// 13. 자동 사용 없음: 전투·승리·다음 전투 시작이 물약을 줄이지 않음
{const n0=JSON.stringify(LAB.read(L).labPotions);await LAB.endBattle(L);await LAB.startBattle(L);await winNow(L);check(JSON.stringify(LAB.read(L).labPotions)===n0,'전투·승리·다음 전투가 물약을 저절로 쓰지 않음')}
// 14. 정수 처리 (순수 계산)
{const d={hp:1,mp:1,labHunt:{id:'h',encounters:[1,2],at:1,done:false},labPotAtt:null,cls:'mage',lv:1,exp:0,eq:{},labPotions:{'hp-t1':1}};SH.startAttempt(d,'h',45,33);
 check(d.labPotAtt.hpCap===2&&d.labPotAtt.mpCap===0,'최대 HP 45 → 상한 2 (2.25 버림), 최대 MP 33 → 0 (0.99 버림)')}
done('물약 사용 정책 (최종 밸런스 시험 구현)');
})().catch(e=>{console.error(e);process.exit(1)});
