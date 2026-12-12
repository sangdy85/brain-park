// 4차 EP1 시험 마스터 (rpg2/lab-master.js + lab.js 연결) Node 검사. 합성 자료(tests/fixtures/ep1-synthetic.json)만 쓴다 — 실제 EP1 수치는 저장소에 없다.
'use strict';
const {check,done}=require('./_util');
const fs=require('fs'),path=require('path'),cp=require('child_process');
const LM=require('../rpg2/lab-master.js'),LAB=require('../rpg2/lab.js'),D=require('../rpg2/data.js'),HU=require('../rpg2/hunt.js'),RNG=require('../rpg2/rng.js');
const J=JSON.stringify;const FX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/ep1-synthetic.json'),'utf8'));
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
async function fight(L){for(let i=0;i<200;i++){const v=LAB.battleView(L);if(!v||v.rec.end)return v&&v.rec.end;
 const r=v.B.phase==='monster'?await LAB.act(L,{kind:'def',tier:'evade'},v.n,v.rec.bid):await LAB.act(L,{kind:'atk',skill:v.rec.skills.find(s=>D.SKILL[s]&&D.SKILL[s].cat==='sub'),mg:'success'},v.n,v.rec.bid);if(!r.ok)return 'err:'+r.why}return 'timeout'}
const ENGINE0=J(D.MONSTERS);

(async()=>{
// ---- 원본 형식 검사: 고치지 않고 거부 ----
{const bad=JSON.parse(J(FX));bad.monsters.push(Object.assign({},bad.monsters[0]));bad.monsters[1].rank='전설';bad.monsters[2].level=51;bad.monsters[3].gold_min=99;
 const e=LM.check(bad);check(e.some(x=>/^dup:/.test(x))&&e.some(x=>/^rank:/.test(x))&&e.some(x=>/^level:/.test(x))&&e.some(x=>/^gold:/.test(x)),'중복 id·없는 급·Lv51·골드 범위 오류를 모두 보고 ('+e.join(',')+')');
 check(!LM.build(bad).ok&&!LM.build(null).ok&&!LM.build({monsters:[]}).ok,'형식 오류면 마스터를 만들지 않음')}
// ---- 마스터 만들기: 수치 그대로, 누락 챕터는 만들지 않고 보고 ----
const b=LM.build(FX);const M=b.master;
{check(b.ok&&M.status==='test'&&M.count.monsters===8&&M.count.regions===2,'합성 자료 → 몬스터 8·지역 2');
 const a3=M.monsters['ep1t_SYN_A3'];check(a3&&J(a3.hp)==='[12,12]'&&J(a3.atk)==='[2,2]'&&a3.exp===6&&J(a3.gold)==='[3,5]'&&a3.def===2&&a3.lab===true,'수치 그대로 (HP·공격·경험치·골드), 방어력은 기록만');
 check(M.regions[0].name==='합성 들판'&&J(M.regions[0].lv)==='[1,4]'&&J(M.regions[1].lv)==='[9,12]','지역: 몬스터 레벨 범위, 낮은 지역부터');
 check(J(M.missing)==='[2]'&&M.chapters.length===2&&M.chapters.every(c=>c.monsters===null),'빠진 챕터 2 는 만들지 않고 목록으로 보고, 챕터 몬스터 편성은 비움(원본 없음)');
 check(J(M.chapters[0].candRegions)==='["r1"]'&&J(M.chapters[1].candRegions)==='["r2"]','챕터 ↔ 지역은 레벨이 겹치는 후보로만');
 check(a3.labSrc==='상급 몬스터'&&M.monsters['ep1t_SYN_A1'].labSrc==='일반 몬스터'&&M.monsters['ep1t_SYN_B4'].labSrc==='4대 천왕','장비 출처 대응 후보 (상급→상급 몬스터, 군단장→4대 천왕)');
 check(M.monsters['ep1t_SYN_A1'].drop.p===.05&&a3.drop.p===.1&&M.monsters['ep1t_SYN_A4'].drop.pool.some(p=>p.kind==='accessory')&&!a3.drop.pool.some(p=>p.kind==='accessory'),'드롭 후보 = 엔진 같은 급 값 (일반 5%·상급 10%·보스급 10%+장신구)')}
// ---- 설치: 엔진 몬스터 6종 그대로, 기본 사냥 추첨에 섞이지 않음 ----
{LM.install(M,D);const eng=JSON.parse(ENGINE0);check(Object.keys(eng).every(k=>J(D.MONSTERS[k])===J(eng[k])),'엔진 몬스터 6종 수치 그대로');
 check(HU.poolLv(1,50).every(id=>!D.MONSTERS[id].lab)&&HU.poolLv(1,50).length===5,'기본 사냥 추첨(poolLv)에는 시험 몬스터 없음');
 const hs=[];for(let i=0;i<30;i++)hs.push(HU.createBasic(RNG.seeded(i+1)));check(hs.every(h=>h.encounters.every(e=>e.ids.every(id=>!D.MONSTERS[id].lab))),'기본형 사냥 30회 모두 엔진 몬스터만')}
// ---- 사냥 후보 ----
{const r=RNG.seeded(7);const h=LM.hunt(M,{region:'r1',kind:'region'},r);check(h&&h.encounters.length===5&&h.encounters.every(e=>e.ids.every(id=>M.monsters[id].region==='r1')),'지역 사냥 5전투, 모두 그 지역 몬스터');
 check(M.monsters[h.encounters[4].ids[0]].rank==='중간 보스','마지막 전투는 중간 보스');
 const bb=LM.hunt(M,{region:'r2',kind:'boss'},r);check(bb&&bb.encounters.length===1&&M.monsters[bb.encounters[0].ids[0]].rank==='군단장','보스 도전 = 군단장 1전투');
 check(LM.hunt(M,{region:'r1',kind:'boss'},r)===null&&LM.hunt(M,{region:'zz'},r)===null,'군단장 없는 지역 보스 도전·없는 지역 → 없음')}
// ---- 시험 환경 연결 ----
{const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});
 check((await LAB.newChar(L,'sword',{master:'ep1-v2-test'})).why==='master-missing','마스터를 안 불러왔으면 마스터 캐릭터를 만들지 않음');
 LAB.useMaster(L,M);check((await LAB.newChar(L,'sword',{master:'ep1-v2-test'})).ok&&LAB.read(L).labMaster==='ep1-v2-test','마스터 캐릭터 생성');
 check((await LAB.startBattle(L)).why==='pick-region','지역을 안 고르면 사냥 시작 거부');
 check((await LAB.setHunt(L,{region:'nope'})).why==='region','없는 지역 거부');
 check((await LAB.setHunt(L,{region:'r1',kind:'region'})).ok,'지역 고르기');
 const s=await LAB.startBattle(L);const d=LAB.read(L);check(s.ok&&d.labBattle.spawn.every(m=>/^ep1t_SYN_A/.test(m.id))&&d.labHunt.master==='ep1-v2-test','첫 전투: 고른 지역 시험 몬스터');
 const hp=d.labBattle.spawn[0].hp;check(hp===M.monsters[d.labBattle.spawn[0].id].hp[0],'몬스터 HP 는 마스터 값');
 const g0=d.gold;const e=await fight(L);const d1=LAB.read(L);const k=d.labBattle.spawn.map(m=>M.monsters[m.id]);
 check(e==='win'&&d1.gold-g0>=k.reduce((s,m)=>s+m.gold[0],0)&&d1.gold-g0<=k.reduce((s,m)=>s+m.gold[1],0),'승리 보상 골드가 마스터 골드 범위 안 ('+(d1.gold-g0)+')');
 check(d1.exp>=k.reduce((s,m)=>s+m.exp,0),'경험치 = 마스터 xp 합');
 check((await LAB.setHunt(L,{region:'r2'})).why==='hunt-active','진행 중 사냥이 있으면 지역을 바꾸지 않음');
 await LAB.endBattle(L);await LAB.startBattle(L);
 // 마스터 없이 같은 저장을 열면: 전투 기록을 지우지 않고 진행만 막음
 LM.uninstall(M,D);   // 새 페이지 = 시험 몬스터 표가 비어 있음
 const L2=LAB.open({ls,locks});const raw0=J([...ls.m.entries()]);
 const v2=LAB.battleView(L2);check(v2&&v2.missing===true&&v2.B===null,'마스터 없이 열면 전투 화면은 missing 표시');
 check((await LAB.act(L2,{kind:'def',tier:'normal'})).why==='master-missing'&&(await LAB.startBattle(L2)).why==='master-missing','마스터 없으면 판정·전투 시작 거부');
 check(J([...ls.m.entries()])===raw0,'거부할 때 저장을 바꾸지 않음 (기록 보존)');
 LAB.useMaster(L2,M);check(!LAB.battleView(L2).missing,'다시 불러오면 같은 전투를 이어 감')}
{const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,M);await LAB.newChar(L,'tao',{master:'ep1-v2-test',baseSet:true});const d=LAB.read(L);
 check(d.skills.length===4&&d.skills.every(id=>D.SKILL[id].cls==='tao')&&d.labBaseSet===true,'기본 스킬 4종 시작은 마스터 캐릭터 선택 사항 (표시 labBaseSet)');
 const L3=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L3,'tao',{baseSet:true});check(LAB.read(L3).skills.length===1,'일반 시험 캐릭터는 기본 스킬 지급 없음 (기존 그대로)')}
{const y=JSON.parse(J(FX));y.model_notes=[['목표','x','CH02 전투 없음']];const Mb=LM.build(y).master;const c2=Mb.chapters.find(c=>c.ch===2);
 check(J(Mb.missing)==='[]'&&J(Mb.nonBattle)==='[2]'&&c2&&c2.nonBattle&&c2.battles===0&&c2.monsters===null&&J(c2.lv)==='[2,9]','원본 노트 "CH02 전투 없음" → 비전투 챕터로 보존 (전투·몬스터 만들지 않음, 앞뒤 챕터 사이 Lv)');
 check(Mb.count.chapters===3&&Mb.count.battleChapters===2&&Mb.hash!==M.hash,'챕터 수 3 (전투 2 + 비전투 1), 노트도 해시에 포함');
 check(LM.chapters(Mb,1,{}).find(c=>c.ch===2).state==='story','비전투 챕터 상태 = story')}
// ---- 지역 해금·챕터 진행 (시험 정책 P2) ----
{check(J(LM.unlocked(M,{}))==='["r1"]','처음엔 첫 지역만');check(J(LM.clearOf(M,M.regions[0]))==='["ep1t_SYN_A4"]'&&J(LM.clearOf(M,M.regions[1]))==='["ep1t_SYN_B4"]','돌파 조건: 군단장, 없으면 중간 보스 모두');
 check(J(LM.unlocked(M,{'ep1t_SYN_A4':1}))==='["r1","r2"]','첫 지역 중간 보스 처치 → 다음 지역');
 const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,M);await LAB.newChar(L,'mage',{master:'ep1-v2-test'});
 check((await LAB.setHunt(L,{region:'r2'})).why==='locked','잠긴 지역 사냥 거부');
 await L.SAVE.tx('t-k',d=>{d.kills['ep1t_SYN_A4']=1;return {ok:true}});check((await LAB.setHunt(L,{region:'r2'})).ok,'돌파 뒤 다음 지역 사냥');
 const L2=LAB.open({ls:mkLs(),locks:mkLocks(),unlock:false});LAB.useMaster(L2,M);await LAB.newChar(L2,'mage',{master:'ep1-v2-test'});check((await LAB.setHunt(L2,{region:'r2'})).ok,'시험 옵션 unlock:false 면 모두 열림');
 const ch=LM.chapters(M,1,{});check(ch.find(c=>c.ch===1).state==='open'&&ch.find(c=>c.ch===3).state==='locked','챕터 상태: 1 진입 가능, 3 잠김(후보 지역 잠김)');
 const ch2=LM.chapters(M,12,{'ep1t_SYN_A4':1});check(ch2.find(c=>c.ch===1).state==='passed-lv'&&ch2.find(c=>c.ch===3).state==='passed-lv'&&LM.chapters(M,9,{'ep1t_SYN_A4':1}).find(c=>c.ch===3).state==='open','레벨 통과·진입 가능 계산 (완료 판정은 편성 확정 뒤)')}
// ---- 장비 등급 후보: 출처 대응 ----
{check(J(LAB.allowedGrades(10,'ep1t_SYN_A1'))==='["common"]','일반 몬스터 → Lv10 에서도 일반만 (고급 끔)');
 check(LAB.allowedGrades(10,'ep1t_SYN_B2').includes('rare')&&!LAB.allowedGrades(10,'ep1t_SYN_B2').includes('epic'),'상급 → 희귀 가능, 영웅 불가');
 check(LAB.allowedGrades(15,'ep1t_SYN_B4').includes('epic')&&!LAB.allowedGrades(30,'ep1t_SYN_B4').includes('mythic'),'군단장(4대 천왕) → 영웅, 신화 보류')}
// ---- 비마스터 캐릭터는 그대로 ----
{const L=LAB.open({ls:mkLs(),locks:mkLocks()});LAB.useMaster(L,M);await LAB.newChar(L,'mage');const s=await LAB.startBattle(L);const d=LAB.read(L);
 check(s.ok&&!d.labMaster&&d.labBattle.spawn.every(m=>!D.MONSTERS[m.id].lab),'마스터를 불러와도 일반 시험 캐릭터는 기본형 사냥 그대로');
 check((await LAB.setHunt(L,{region:'r1'})).why==='no-master-char','일반 캐릭터는 지역 고르기 거부')}
// ---- 해제 ----
{LM.uninstall(M,D);check(J(D.MONSTERS)===ENGINE0,'해제하면 몬스터 표가 처음과 같음')}
// ---- 운영 화면·저장소 격리 ----
{const idx=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');check(!/lab-master\.js/.test(idx),'운영 index.html 은 lab-master.js 를 싣지 않음');
 const prodMods=fs.readdirSync(path.join(__dirname,'../rpg2')).filter(f=>/\.js$/.test(f)&&!/^lab/.test(f));check(prodMods.every(f=>!/LAB_MASTER|lab-master/.test(fs.readFileSync(path.join(__dirname,'../rpg2',f),'utf8'))),'운영 모듈은 시험 마스터를 참조하지 않음');
 let files=[];try{files=cp.execSync('git ls-files',{cwd:path.join(__dirname,'..')}).toString().split('\n').filter(f=>/\.json$/.test(f))}catch(e){}
 const leak=files.filter(f=>{try{const t=fs.readFileSync(path.join(__dirname,'..',f),'utf8');return /reference_player_level/.test(t)&&/EP1_R\d\d_M\d\d/.test(t)}catch(e){return false}});
 check(files.length>0&&leak.length===0,'저장소 JSON 에 EP1 원본 몬스터 자료 없음 ('+files.length+'개 확인)')}
done('EP1 시험 마스터')})();
