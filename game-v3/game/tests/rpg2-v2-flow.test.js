// 통합 개선 v2.0: 시험 환경 연결 (lab.js + lab-v2.js). 원본 몬스터 v2 가 있으면 그것으로, 없으면 합성 자료로 (저장소에 원본 수치 없음)
'use strict';
const {check,done}=require('./_util');
const fs=require('fs'),path=require('path');
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),PL=require('../rpg2/lab-plan.js'),D=require('../rpg2/data.js'),V2=require('../rpg2/lab-v2.js'),E=require('../rpg2/ep1-v2.js'),EX=require('../rpg2/exam.js'),KD2=require('../rpg2/kd2.js'),GR=require('../rpg2/growth.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const SRC=process.env.EP1_SRC||'/mnt/project-files/a2/source/brainpark_ep1_monster_balance_v2.json';
let src;try{src=JSON.parse(fs.readFileSync(SRC,'utf8'))}catch(e){/* 합성: 원본 id 모양만 같고 수치는 임의 */src={version:'syn',monsters:[],chapter_results:[]};const ranks=['일반','일반','일반','일반','상급','상급','중간 보스','중간 보스','군단장'];
 for(let r=1;r<=6;r++)for(let m=1;m<=9;m++){if(r===1&&m===9)continue;const lv=(r-1)*5+m;src.monsters.push({id:`EP1_R0${r}_M0${m}`,region:E.REGIONS[r-1],name:'몬'+r+m,rank:r===6&&m===9?'최종 보스':ranks[m-1],level:Math.min(50,lv),hp:10+lv*3,attack:2+lv,defense:1,xp:lv,gold_min:1,gold_max:2})}
 for(let c=1;c<=24;c++)if(c!==21)src.chapter_results.push({chapter:c,start_level:c,end_level:c+1,battle_count:1})}
const X=E.extendSource(src);const b=LM.build(X);const pb=PL.build(b.master,E.planRows(),{ep1:true});const M=PL.attach(b.master,pb).master;
const v=L=>LAB.battleView(L);
const winNow=async L=>{await L.SAVE.tx('t-weak',d=>{d.labBattle.spawn.forEach(m=>{m.hp=1});return {ok:true}});let x=v(L);for(let i=0;i<12&&!x.rec.end;i++){if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:s,mg:'success'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'evade'},x.n,x.rec.bid);x=v(L)}return x.rec.end};
const loseNow=async L=>{await L.SAVE.tx('t-strong',d=>{const b=d.labBattle;b.p0.hp=1;d.hp=1;b.spawn.forEach(m=>{m.hp=m.maxHp=9999;m.atk=[50,50]});return {ok:true}});let x=v(L);for(let i=0;i<12&&!x.rec.end;i++){if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:s,mg:'fail'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'fail'},x.n,x.rec.bid);x=v(L)}return x.rec.end};
/* 2026-12-15 EP1 이벤트: CH6 3전 전 숲의 불빛(신호→진짜 길), CH24 2전 전 두 갈래 선택 — 이 검사는 이벤트 검사(rpg2-ep1-events)가 따로 봄 */
async function evGate(L){const w=V2.ev.view(L);if(!w||!w.gate)return;if(w.gate.ev==='signal'||w.gate.ev==='forest'){if(!w.ev.signal)await V2.ev.signal(L,['sun','leaf','moon']);await V2.ev.forest(L);await V2.ev.pick(L,V2.ev.view(L).ev.forest.realAt)}if(w.gate.ev==='ch24-path')await V2.ev.path(L,'fire')}
async function clearChapter(L,ch){let r=await LAB.startChapter(L,ch);if(!r.ok)return r;if(r.nonBattle)return r;let last=null;for(let i=0;i<8;i++){await evGate(L);const s=await LAB.startBattle(L);if(s&&s.ok===false)return s;await winNow(L);const d=LAB.read(L);last=d;await LAB.endBattle(L);if(d.labCh.cur&&d.labCh.cur.over&&d.labCh.done[ch])return {ok:true}}return {ok:false,why:'not-done'}}
(async()=>{
 check(pb.ok&&M.planComplete,'새 편성 67전투가 기존 편성 검증기(lab-plan) 통과: '+pb.errors.join(','));
 const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});LAB.useMaster(L,M);
 check((await LAB.newChar(L,'sword',{master:M.id,baseSet:true,age:8,v2:true})).ok,'새 캐릭터');
 let d=LAB.read(L);V2.ensure(d);
 // 스킬 해금: 시작은 보조만
 await LAB.startChapter(L,1);await LAB.startBattle(L);d=LAB.read(L);
 check(d.labBattle.skills.filter(id=>id!==LAB.superId('sword')).every(id=>D.SKILL[id].cat==='sub'),'CH01: 보조 스킬만 (주·강화·필살기 잠금)');
 await winNow(L);await LAB.endBattle(L);await LAB.startBattle(L);await winNow(L);d=LAB.read(L);await LAB.endBattle(L);
 check(d.labCh.done[1],'CH01 완료');d=LAB.read(L);check(d.kd2&&d.kd2.mail.some(m=>m.id==='ch1'),'CH01 보상: 건설 재료 우편함');check(d.ep2.items.ch1,'CH01 보상 기록 (1회)');
 const g1=d.gold;check((await V2.kd.mail(L,'ch1','m1')).ok,'우편 받기');d=LAB.read(L);check(KD2.totalOf(d.kd2,'wood')>=160&&d.ep2.items.ch1,'목재 40 (창고 한도 넘는 몫은 대기 보상)');
 // CH02 → 주스킬
 check((await clearChapter(L,2)).ok,'CH02 완료');d=LAB.read(L);check(d.ep2.skills.main===true&&d.bag.some(it=>it.slot==='top'&&it.from&&it.from.src==='quest'),'CH01: 주스킬 해금 · CH02: 상의 지급 (2026-12-16 초반 개정)');
 await LAB.startChapter(L,3);await LAB.startBattle(L);d=LAB.read(L);check(d.labBattle.skills.some(id=>D.SKILL[id].cat==='main')&&!d.labBattle.skills.some(id=>D.SKILL[id].cat==='power'),'CH03 전투: 주스킬 사용, 강화 잠금');
 await winNow(L);await LAB.endBattle(L);for(let i=0;i<4;i++){const dd=LAB.read(L);if(dd.labCh.done[3])break;await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L)}
 d=LAB.read(L);check(d.ep2.skills.power===true,'CH03: 강화 스킬 해금 (2026-12-16 초반 개정, 이전: 상의)');const nb=d.bag.length;
 // 같은 챕터 다시 하기 → 보상 다시 없음
 check((await clearChapter(L,3)).ok,'CH03 다시 하기');d=LAB.read(L);check(d.bag.length===nb,'다시 해도 확정 장비 보상 없음');
 {const c4=await clearChapter(L,4);check(c4.ok,'CH04 '+(c4.why||''))}d=LAB.read(L);check(d.ep2.skills.power&&d.kd2.flags.ch4,'CH04: 강화 스킬·왕궁 Lv2 조건');
 // 리더의 길 시험 (T01): 오답 → 불합격, 재시험 새 세트, 정답 → 모자
 let r=await V2.examStart(L,'T01');check(r.ok&&r.view.total===3&&r.view.qs.every(q=>q.answer===undefined),'T01 3문제, 시험 중 정답 비공개');const set1=r.view.set;
 for(let i=0;i<3;i++)await V2.examAnswer(L,i,r.view.qs[i].choices?r.view.qs[i].choices.find(c=>!EX.isRight(LAB.read(L).ep2.exam.qs[i],c)):'0');
 r=await V2.examSubmit(L);check(r.ok&&!r.result.passed&&!r.v2,'오답 → 불합격, 보상 없음');await V2.examClose(L);
 r=await V2.examStart(L,'T01');check(r.view.set!==set1,'재시험은 다른 세트');d=LAB.read(L);for(let i=0;i<3;i++)await V2.examAnswer(L,i,d.ep2.exam.qs[i].answer);
 r=await V2.examSubmit(L);check(r.result.passed&&r.v2&&r.v2.items.length===1,'합격 → 모자');await V2.examClose(L);d=LAB.read(L);check(d.bag.some(it=>it.slot==='hat'),'모자 가방에');
 r=await V2.examStart(L,'T01');d=LAB.read(L);for(let i=0;i<3;i++)await V2.examAnswer(L,i,d.ep2.exam.qs[i].answer);r=await V2.examSubmit(L);check(r.result.passed&&!r.v2,'다시 합격해도 보상 한 번');await V2.examClose(L);
 r=await V2.examStart(L,'T01');r=await V2.examSubmit(L,true);check(r.result&&!r.result.passed&&r.result.abandon,'중도 포기 = 불합격');await V2.examClose(L);
 // 왕국 v2: 건설 → 오프라인 진행
 r=await V2.kd.build(L,'farm',null,'b1');check(r.ok,'농장 건설 '+JSON.stringify(r).slice(0,120));r=await V2.kd.build(L,'market',null,'b2');check(r.why==='slots','동시 건설 1개');
 await L.SAVE.tx('t-time',d=>{d.kd2.b.farm[0].busy.to-=3600000;return {ok:true}});await V2.kd.tick(L);d=LAB.read(L);check(KD2.lvOf(d.kd2,'farm')===1,'농장 완료');
 // 대장간 자동 생산 수령 → 가방
 await L.SAVE.tx('t-smith',d=>{d.kd2.b.smith=[{lv:1,busy:null}];return {ok:true}});await V2.kd.tick(L);await L.SAVE.tx('t-smith2',d=>{d.kd2.eq.smith.job.e=Date.now()-1;return {ok:true}});
 const before=LAB.read(L).bag.length;r=await V2.kd.claimEq(L,'smith','e1');check(r.ok&&r.item&&r.item.slot==='weapon'&&r.item.grade==='common','자동 생산 무기 수령 (일반, 직업 무기)');d=LAB.read(L);check(d.bag.length===before+1,'가방 +1');
 check(r.item.cls==null||r.item.cls==='sword','직업 맞춤 무기 '+r.item.cls);
 r=await V2.kd.claimEq(L,'smith','e1');check(r.dup,'같은 수령 두 번 = 한 번');
 // 가방 가득: 자동 생산 수령 불가, 상자 열기 불가
 await L.SAVE.tx('t-full',d=>{while(d.bag.length<KD2.bagCap(d.kd2))d.bag.push(Object.assign({},d.bag[0],{uid:'fill'+d.bag.length}));d.kd2.eq.smith.job.e=Date.now()-1;return {ok:true}});
 r=await V2.kd.claimEq(L,'smith','e2');check(r.why==='bag-full','가방 가득 → 수령 불가');d=LAB.read(L);{const st=V2.state(L).eq.smith;check(!st.job&&st.ready&&st.wait==='claim','생산 멈춤 유지 (미수령 1개, 다음 생산 없음)')}
 await L.SAVE.tx('t-unfill',d=>{d.bag=d.bag.filter(x=>!/^fill/.test(x.uid));return {ok:true}});
 // 전직 시험 게이트
 await L.SAVE.tx('t-lv',d=>{d.exp=999999;return {ok:true}});d=LAB.read(L);
 check(V2.jobGate(d)&&V2.jobGate(d).why==='job-exam','Lv15 이상이어도 전직 시험 합격 전에는 1차 전직 불가');
 r=await V2.examStart(L,'T06');check(r.why==='other-job','다른 직업 시험 응시 불가');r=await V2.examStart(L,'T05');check(r.ok&&r.view.total===5,'검사 전직 시험 5문제');d=LAB.read(L);
 for(let i=0;i<4;i++)await V2.examAnswer(L,i,d.ep2.exam.qs[i].answer);r=await V2.examSubmit(L);check(r.result.passed&&r.result.n>=4,'5문제 중 4문제 → 합격');await V2.examClose(L);d=LAB.read(L);check(V2.jobGate(d)===null,'합격 뒤 전직 가능');
 // 번외: 시련의 숲 (CH08 전에는 잠김)
 r=await V2.startQuest(L,'Q02',0);check(r.why==='locked','시련의 숲은 CH08 완료 뒤');
 for(let ch=5;ch<=8;ch++){const c=await clearChapter(L,ch);check(c.ok,'CH0'+ch+' 완료')}d=LAB.read(L);check(d.ep2.skills.ult&&d.kd2.tix[3]==='have'&&d.ep2.rel==='independent','CH06 필살기·CH07 독립권·왕궁 승급권');
 r=await V2.startQuest(L,'Q02',1);check(r.why==='prev-stage','앞 단계 먼저');r=await V2.startQuest(L,'Q02',0);check(r.ok,'시련의 숲 1단계');await LAB.startBattle(L);d=LAB.read(L);check(d.labBattle.spawn.length===2,'1단계 몬스터 2');await winNow(L);await LAB.endBattle(L);
 r=await V2.examStart(L,'T02');check(r.ok&&r.view.total===3,'1차 시험 3문제');d=LAB.read(L);for(let i=0;i<3;i++)await V2.examAnswer(L,i,d.ep2.exam.qs[i].answer);r=await V2.examSubmit(L);check(r.v2&&r.v2.items.length===1,'최초 성공 무작위 장비');await V2.examClose(L);
 r=await V2.examStart(L,'T02');d=LAB.read(L);for(let i=0;i<3;i++)await V2.examAnswer(L,i,d.ep2.exam.qs[i].answer);r=await V2.examSubmit(L);check(!r.v2,'반복 성공 장비 없음');await V2.examClose(L);
 // 습격(Q03) 실패 → 건물 일시 파손, 레벨 유지
 for(let ch=9;ch<=12;ch++){const c=await clearChapter(L,ch);check(c.ok,'CH'+ch)}d=LAB.read(L);check(d.kd2.flags.ch10,'CH10: 광산 해금 조건');
 r=await V2.startQuest(L,'Q03',0);check(r.ok,'이그나벨의 습격');await LAB.startBattle(L);d=LAB.read(L);check(d.labBattle.spawn.length===4,'습격 4명 동시 전투');check(d.labBattle.spawn[0].raidCut>0,'왕국 방어(담장·병력)가 적 HP 를 깎음 '+d.labBattle.spawn[0].raidCut+'%');
 const lvs=JSON.stringify(d.kd2.b);await loseNow(L);d=LAB.read(L);const br=Object.keys(d.kd2.brk);check(br.length>=1&&br.length<=2,'실패 → 1~2개 파손 ('+br.join(',')+')');check(JSON.stringify(d.kd2.b)===lvs,'건물 레벨 그대로');
 await LAB.kingdom(L);r=await V2.kd.repair(L,br[0],'rp',true);check(r.ok,'무료 수리 (골드 부족이어도 진행 가능)');
 r=await V2.startQuest(L,'Q03',0);await LAB.startBattle(L);await winNow(L);d=LAB.read(L);check(d.ep2.q.Q03.done&&d.ep2.land===1,'승리 → 이그나벨 도주·영토 확장');
 check(!(d.kills&&d.kills['ep1t_EP1_R04_M09']),'습격 승리는 CH16 이그나벨 처치와 따로');await LAB.endBattle(L);
 // CH21 (전투 없음) → 시험 연결
 for(let ch=13;ch<=20;ch++){const c=await clearChapter(L,ch);check(c.ok,'CH'+ch)}
 d=LAB.read(L);check(d.ep2.trap===true,'CH16 완료 → 벨카르딘의 결계 (Q05)');r=await V2.kd.build(L,'market',0,'trap1');check(!r.ok&&r.why==='trap','결계 중 새 건설 멈춤');
 r=await V2.examStart(L,'T09');{const e=LAB.read(L).ep2.exam;for(let i=0;i<e.qs.length;i++)await V2.examAnswer(L,i,String(e.qs[i].answer))}r=await V2.examSubmit(L,false);d=LAB.read(L);check(r.ok&&r.result.passed&&d.ep2.trap===false&&d.ep2.q.Q05.done,'T09 합격 → 결계 해제');
 check((await clearChapter(L,21)).ok,'CH21 동맹의 징표 (2026-12-15 신설, 선상 전투 4회)');r=await LAB.startChapter(L,22);check(r.ok&&r.nonBattle&&r.v2&&r.v2.exam==='T11','CH22 왕들의 회의: 전투 없이 완료, 시험 열림 (25챕터 개정: 옛 CH21)');
 d=LAB.read(L);check(d.labCh.done[22],'시험 실패와 무관하게 메인 진행');
 // 저장·재접속 복구: 진행 중 시험 이어 하기
 r=await V2.examStart(L,'T11');await V2.examAnswer(L,2,r.view.qs[2].choices?r.view.qs[2].choices[0]:'1');const L2=LAB.open({ls,locks});LAB.useMaster(L2,M);r=await V2.examStart(L2,'T11');check(r.resumed&&r.view.ans[2]!=null&&r.view.total===6,'재접속: 진행 중 시험 복구 (6문제)');
 done('rpg2-v2-flow');
})().catch(e=>{console.error(e);process.exitCode=1});
