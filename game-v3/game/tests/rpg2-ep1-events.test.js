// 2026-12-15 EP1 추가 이벤트 2종 + 25챕터 개정 (CH21 동맹의 징표). 원본 EP1 몬스터 v2 가 없으면 합성 자료(원본 id 모양만)로
//   node tests/rpg2-ep1-events.test.js            (EP1_SRC=원본.json 이면 원본으로)
'use strict';
const {check,done}=require('./_util');
const fs=require('fs');
const LAB=require('../rpg2/lab.js'),LM=require('../rpg2/lab-master.js'),PL=require('../rpg2/lab-plan.js'),D=require('../rpg2/data.js'),V2=require('../rpg2/lab-v2.js'),E=require('../rpg2/ep1-v2.js'),EV=require('../rpg2/ep1-events.js'),
 CH=require('../rpg2/lab-chapter.js'),TU=require('../rpg2/lab-tune.js'),KD2=require('../rpg2/kd2.js'),ST=require('../rpg2/store.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const SRC=process.env.EP1_SRC||'';let src,SYN=false;try{src=JSON.parse(fs.readFileSync(SRC,'utf8'))}catch(e){SYN=true;src={version:'syn',monsters:[],chapter_results:[],model_notes:['CH21 전투 없음 (합성: 원본 노트 모양)']};const ranks=['일반','일반','일반','일반','상급','상급','중간 보스','중간 보스','군단장'];
 for(let r=1;r<=6;r++)for(let m=1;m<=9;m++){if(r===1&&m===9)continue;const lv=(r-1)*5+m;src.monsters.push({id:`EP1_R0${r}_M0${m}`,region:E.REGIONS[r-1],name:'몬'+r+m,rank:r===6&&m===9?'최종 보스':ranks[m-1],level:Math.min(50,lv),hp:10+lv*3,attack:2+lv,defense:1,xp:lv,gold_min:1,gold_max:2})}
 for(let c=1;c<=24;c++)if(c!==21)src.chapter_results.push({chapter:c,start_level:c,end_level:c+1,battle_count:1})}   // 옛 24챕터 결과표 (CH21 전투 없음)
const X=E.extendSource(src);const b=LM.build(X);const pb=PL.build(b.master,E.planRows(),{ep1:true});const M=PL.attach(b.master,pb).master;
const v=L=>LAB.battleView(L);
/* 몬스터를 거의 쓰러진 상태로: 이미 받은 피해는 그대로 두고 남은 HP 를 1 로 (기록을 다시 돌릴 때 앞선 행동으로 미리 쓰러져 승리 기록이 빠지는 일 방지) */
const weak=L=>{const cur={};const x0=v(L);for(const m of (x0&&x0.B&&x0.B.mons)||[])cur[m.uid]=m.hp;return L.SAVE.tx('t-weak',d=>{d.labBattle.spawn.forEach(m=>{const c=cur[m.uid];m.hp=c==null?1:Math.max(1,m.hp-c+1)});return {ok:true}})};
let lastWhy=null;
async function winNow(L){await weak(L);let x=v(L);for(let i=0;i<60&&!x.rec.end;i++){if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id]&&x.B.canUse(id).ok)||x.rec.skills[0];const r=await LAB.act(L,{kind:'atk',skill:s,mg:'success'},x.n,x.rec.bid);if(r&&r.ok===false)lastWhy=r.why}else await LAB.act(L,{kind:'def',tier:'evade'},x.n,x.rec.bid);x=v(L)}return x.rec.end}
async function loseNow(L){await L.SAVE.tx('t-strong',d=>{const b=d.labBattle;b.p0.hp=1;b.spawn.forEach(m=>{m.hp=m.maxHp=9999;m.atk=[50,50]});return {ok:true}});let x=v(L);for(let i=0;i<20&&!x.rec.end;i++){if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:s,mg:'fail'},x.n,x.rec.bid)}else await LAB.act(L,{kind:'def',tier:'fail'},x.n,x.rec.bid);x=v(L)}return x.rec.end}
/* 몬스터 차례까지 (공격 실패 1회) */
async function toMonsterPhase(L){let x=v(L);if(x.B.phase==='player'){const s=x.rec.skills.find(id=>D.SKILL[id].cat==='sub');await LAB.act(L,{kind:'atk',skill:s,mg:'fail'},x.n,x.rec.bid);x=v(L)}return x}
async function clearChapter(L,ch,before){let r=await LAB.startChapter(L,ch);if(!r.ok)return r;if(r.nonBattle)return r;for(let i=0;i<8;i++){if(before)await before(L,LAB.read(L).labHunt.at);const s=await LAB.startBattle(L);if(s&&s.ok===false)return s;await winNow(L);const d=LAB.read(L);await LAB.endBattle(L);if(d.labCh.done[ch]&&d.labCh.cur.over)return {ok:true}}return {ok:false,why:'not-done'}}
async function mkChar(cls,o){o=o||{};const ls=o.ls||mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});LAB.useMaster(L,M);L.__ls=ls;if(!o.ls)check((await LAB.newChar(L,cls,{master:M.id,baseSet:true,age:8,v2:true})).ok,'새 캐릭터 '+cls);return L}
async function upTo(L,last,hooks){hooks=hooks||{};for(let ch=1;ch<=last;ch++){const d=LAB.read(L);if(d.labCh&&d.labCh.done[ch])continue;if(hooks[ch])await hooks[ch](L,'pre');const r=await clearChapter(L,ch,hooks[ch]?(L2,at)=>hooks[ch](L2,at):null);if(!r.ok){check(false,'CH'+ch+' 완료 실패 '+JSON.stringify(r));return false}}return true}
const SIG=['moon','sun','leaf'];
const defaultHooks={4:async(L,at)=>{if(at==='pre')return;},6:async(L,at)=>{if(at!==2)return;const w=V2.ev.view(L);if(!w.ev.signal)await V2.ev.signal(L,SIG);await V2.ev.forest(L);const f=V2.ev.view(L).ev.forest;if(!f.mode)await V2.ev.pick(L,f.realAt)},
 24:async(L,at)=>{if(at!==1)return;const w=V2.ev.view(L);if(!(w.ev.ch24&&w.ev.ch24.path))await V2.ev.path(L,'fire')}};
(async()=>{
 /* 1. 25챕터 구성 */
 const vr=E.verify();check(vr.ok,'EP1V2.verify: '+vr.err.join(','));
 check(E.CHAPTERS.length===25&&E.CHAPTERS[20].title==='동맹의 징표'&&E.CHAPTERS[21].title==='왕들의 회의'&&E.CHAPTERS[22].title==='화염산으로 향하는 길'&&E.CHAPTERS[23].title==='용의 둥지'&&E.CHAPTERS[24].title==='화염룡 바르카이온','CH21 신설·CH22~25 이동');
 check(vr.main.battles===70&&vr.main.total===130&&vr.main.boss===17,'메인 정규 전투 70회 (66+선상 4, 2026-12-16 CH2 4→3) · 상대 130 · 보스 17: '+JSON.stringify(vr.main));
 check(vr.side.battles===7&&vr.bossEnc===18,'번외 7회·보스 조우 18 그대로 (CH21 EP2 보스 2턴은 따로)');
 check(JSON.stringify(E.CHAPTERS[20].battles.map(b=>b.length))==='[1,2,3,4]'&&E.CHAPTERS[20].battles.flat().length===10,'CH21 선상 전투 1·2·3·4마리 = 상대 10');
 check(E.CHAPTERS[22].src===22&&E.CHAPTERS[24].src===24&&E.CHAPTERS[20].src==null,'원본 결과표 연결은 옛 번호로 (CH25 ← 옛 CH24)');
 check(TU.TARGET.join()==='25','최종 보스 보정 대상 = CH25 (새 CH24 용의 둥지 아님)');
 check(TU.of({lab:true,labOpts:{ch24:'C'}},{mode:'chapter',ch:24})===null&&!!TU.of({lab:true,labOpts:{ch24:'C'}},{mode:'chapter',ch:25}),'C안 보정이 CH24 에는 안 붙고 CH25 에만');
 check(pb.ok&&M.planComplete,'25챕터 편성이 편성 검증기 통과 (비전투 CH22): '+pb.errors.join(','));
 check((M.nonBattle||[]).join()==='22','원본 노트 "CH21 전투 없음" → CH22 로 옮김');
 check(!PL.build(b.master,E.planRows(),{ep1:true,ep1Layout:24}).ok,'옛 24챕터 구조 검사로는 통과하지 않음');
 /* 2. 신호 6가지 × 숲 정답 하나 */
 for(const o of EV.PERMS){for(const seed of ['a','b','c','d']){const ev=EV.create();EV.setSignal(ev,o,1);const f=EV.forestMake(ev,seed,1);const reals=f.paths.filter(p=>p.real);const seqs=new Set(f.paths.map(p=>p.seq.join()));
  check(reals.length===1&&reals[0].seq.join()===o.join()&&seqs.size===3&&f.paths.filter(p=>!p.real).every(p=>p.seq.join()!==o.join()),'신호 '+EV.seqTxt(o)+' 씨앗 '+seed+': 정답 1 · 서로 다른 가짜 2')}}
 {const pos=[0,0,0];for(let i=0;i<600;i++){const ev=EV.create();EV.setSignal(ev,EV.PERMS[i%6],1);pos[EV.forestMake(ev,'s'+i,1).realAt]++}check(pos.every(n=>n>150),'정답 위치가 한 곳에 고정되지 않음 '+pos.join('/'))}
 {const ev=EV.create();check(!EV.setSignal(ev,['sun','sun','moon'],1).ok&&!EV.setSignal(ev,['sun','leaf'],1).ok,'문양은 한 번씩만');check(EV.setSignal(ev,['leaf','moon','sun'],1).ok&&!EV.setSignal(ev,['sun','leaf','moon'],2).ok,'확정한 신호는 다시 뽑지 않음')}

 /* 3. 실제 진행: 검사 아닌 직업(마법사)으로 CH1~CH6 */
 const L=await mkChar('mage');
 check(await upTo(L,3),'CH1~3');let d=LAB.read(L);check(d.ep2.ev.lumi&&EV.scene(d.ep2.ev,'ch3').some(x=>x.who==='루미'),'CH3 완료 → 루미 구출 대사');
 check((await V2.ev.signal(L,SIG)).why==='locked','CH4 전에는 신호 정하기 잠김');
 check(await upTo(L,4),'CH4');check((await V2.ev.signal(L,SIG)).ok,'CH4 뒤 신호 확정 (달→해→잎)');check(!(await V2.ev.signal(L,['sun','leaf','moon'])).ok,'확정 뒤 바꿀 수 없음');
 check(await upTo(L,5),'CH5');
 await LAB.startChapter(L,6);for(let i=0;i<2;i++){await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L)}
 let g=await LAB.startBattle(L);check(g.ok===false&&g.why==='event'&&g.ev==='forest','CH6 2전 뒤: 숲 불빛을 정하기 전 3전 시작 안 됨');
 await V2.ev.forest(L);let f=V2.ev.view(L).ev.forest;const fake=[0,1,2].find(i=>!f.paths[i].real);
 check(!(await V2.ev.bossFirst(L)).ok,'단서 없이 보스 먼저 불가');
 let pk=await V2.ev.pick(L,fake);check(pk.ok&&!pk.real&&pk.txt,'가짜 불빛 → 단서');check((await V2.ev.pick(L,fake)).why==='visited','방문한 가짜 길은 다시 고르지 않음');
 // 다시 하기: 이 시도를 버리고 처음부터 → 단서 보존
 await LAB.kingdom(L);await LAB.startChapter(L,6);check(V2.ev.view(L).ev.forest.clues.includes(fake),'전투를 다시 해도 발견한 단서 보존');
 for(let i=0;i<2;i++){await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L)}
 check((await V2.ev.bossFirst(L)).ok,'첫 단서 뒤 발자국 따라 스니가르 먼저');g=await LAB.startBattle(L);check(g.ok,'보스 먼저 → 3전 시작');
 d=LAB.read(L);check(!d.labBattle.preTarget,'보스 먼저 경로는 선구출 연출(선택 대상 고정) 없음');const gold0=d.gold;
 await winNow(L);d=LAB.read(L);await LAB.endBattle(L);check(d.labCh.done[6]&&d.ep2.ev.forest.rescued==='after-boss','3전 승리 직후 정찰대 구조');check(d.ep2.skills.ult===true,'스니가르 전투 1회 · 필살기 보상 그대로');
 /* 정찰대 먼저 경로: 새 캐릭터 */
 {const L2=await mkChar('archer');await upTo(L2,5,{});await V2.ev.signal(L2,['sun','leaf','moon']);await LAB.startChapter(L2,6);for(let i=0;i<2;i++){await LAB.startBattle(L2);await winNow(L2);await LAB.endBattle(L2)}
  await V2.ev.forest(L2);const f2=V2.ev.view(L2).ev.forest;const r=await V2.ev.pick(L2,f2.realAt);check(r.ok&&r.real,'진짜 불빛 → 정찰대 먼저 구출');
  check((await LAB.startBattle(L2)).ok,'3전 시작');const d2=LAB.read(L2);const boss=d2.labBattle.spawn.find(m=>m.uid===d2.labBattle.preTarget);check(boss&&/중간 보스|군단장/.test((D.MONSTERS[boss.id]||{}).rank),'선구출: 스니가르가 처음부터 선택 대상');
  check(d2.labBattle.spawn.length===3,'3전 상대 수 그대로 (스니가르+수하 2)');await winNow(L2);await LAB.endBattle(L2);const d3=LAB.read(L2);check(d3.labCh.done[6]&&d3.ep2.ev.forest.rescued==='before','정찰대는 전투 전 구조로 기록')}

 /* 4. CH7~CH20, 콜로세움·CH17 대사 */
 check(await upTo(L,20,defaultHooks),'CH7~20');
 for(const [r,want] of [['none','협곡에서'],['out','협곡에서'],['final-loss','미뤄 두자'],['win','마지막까지 기다렸는지']]){await V2.ev.colo(L,r,'lab-test');check(EV.scene(V2.ev.view(L).ev,'ch17')[0].text.includes(want),'CH17 대사: 콜로세움 '+EV.COLO_UI[r])}
 {const ev=EV.create();EV.setColo(ev,'win',1);EV.setColo(ev,'out',2);check(EV.coloOf(ev)==='win','실제 기록은 겪은 가장 높은 결과 유지')}
 check(EV.scene(V2.ev.view(L).ev,'ch9').some(l=>l.who==='카엘'&&l.text.includes('한발 늦었군')),'CH9 경쟁 대사');
 /* 5. CH21 동맹의 징표 */
 await LAB.startChapter(L,21);const n21=[];for(let i=0;i<4;i++){await LAB.startBattle(L);n21.push(LAB.read(L).labBattle.spawn.length);await winNow(L);await LAB.endBattle(L)}
 d=LAB.read(L);check(n21.join()==='1,2,3,4'&&d.labCh.done[21],'CH21 선상 전투 1·2·3·4마리 완료');check(d.ep2.ev.ch21&&d.ep2.ev.ch21.step===0,'CH21 뒤 EP2 보스 조우 열림');
 await L.SAVE.tx('t-hurt',x=>{x.hp=5;return {ok:true}});const goldA=LAB.read(L).gold,killsA=JSON.stringify(LAB.read(L).kills||{}),dropsA=(LAB.read(L).drops||[]).length;
 check((await V2.ev.ch21(L,'signal')).why==='step','첫 턴 전에는 신호 버튼 없음');
 await V2.ev.ch21(L,'turn1');d=LAB.read(L);check(d.hp===ST.maxHp(d),'조우 전 HP 전량 회복');
 check((await V2.ev.ch21(L,'signal')).ok,'1턴 뒤 새벽골 신호 보내기 (다시 입력 없음)');check((await V2.ev.ch21(L,'turn2')).ok,'2턴 뒤 같은 순서 불빛 귀환');
 d=LAB.read(L);check(d.ep2.ev.ch21.done&&d.ep2.ev.ch21.enc===1,'보스 후퇴 · 조우 1회 따로 집계');check(d.gold===goldA&&JSON.stringify(d.kills||{})===killsA&&(d.drops||[]).length===dropsA,'2턴 조우: 처치·골드·드롭 없음');
 check(EV.scene(d.ep2.ev,'ch21').some(x=>x.text.includes(EV.seqTxt(SIG))),'CH21 연출에 CH4 신호 그대로');
 {const ev=EV.create();EV.ch21Open(ev,1);check(EV.ch21Step(ev,'skip',2).ok&&ev.ch21.done&&ev.ch21.enc===1,'연출 건너뛰기도 같은 결과')}
 /* 6. CH22 회의 (비전투) · T11 개방 · CH23 */
 g=await LAB.startChapter(L,22);check(g.ok&&g.nonBattle,'CH22 왕들의 회의 = 비전투');check((await V2.examStart(L,'T11',{})).ok!==false,'T11 은 CH21 뒤에 열림');await V2.examSubmit(L,true);await V2.examClose(L);
 check(await upTo(L,23,defaultHooks),'CH23');
 /* 7. CH24 두 갈래 */
 const hero0=LAB.read(L);const heroCls=hero0.cls,heroSkills=hero0.skills.slice(),heroEq=JSON.stringify(hero0.eq);
 await LAB.startChapter(L,24);await LAB.startBattle(L);await winNow(L);await LAB.endBattle(L);
 g=await LAB.startBattle(L);check(g.ok===false&&g.ev==='ch24-path','1전 뒤 길을 고르기 전 2전 시작 안 됨');
 check((await V2.ev.path(L,'fire')).ok,'불꽃길 선택');
 await LAB.startBattle(L);d=LAB.read(L);check(!d.labBattle.pilot&&d.labBattle.p0.cls==='mage'&&d.labBattle.ev24.idx===1,'불꽃길: 2전은 나(마법사)');
 let x=await toMonsterPhase(L);{const pp=await LAB.prepPend(L,{bid:x.rec.bid,n:x.n,kind:'def'},()=>null);await LAB.savePend(L,{bid:x.rec.bid,n:x.n,iid:pp.cur.iid},{state:{t:1}});check((await LAB.act(L,{kind:'def',ally:true},x.n,x.rec.bid)).why==='def-started','방어 입력이 시작된 뒤에는 협력으로 바꿀 수 없음');await LAB.savePend(L,{bid:x.rec.bid,n:x.n,iid:pp.cur.iid},{tier:'normal'});check((await LAB.act(L,{fromPend:true},x.n,x.rec.bid)).ok,'일반 방어는 원래 흐름');check(!LAB.read(L).ep2.ev.ch24.assist.used,'일반 방어는 협력 횟수를 쓰지 않음')}
 x=await toMonsterPhase(L);d=LAB.read(L);const hpBefore=x.B.player.hp;
 const ar=await LAB.act(L,{kind:'def',ally:true},x.n,x.rec.bid);check(ar.ok,'동료에게 신호 보내기 (2전)');
 x=v(L);const e=x.B.log.filter(z=>z.t==='mon').pop();check(e&&e.ally===Math.round(e.dmg*0.8)&&x.B.player.hp===Math.min(x.B.player.maxHp,hpBefore-e.dmg+e.ally),'직접 피해 80% 막음 (기본 방어 대신, 한 번만): dmg '+(e&&e.dmg)+' 막음 '+(e&&e.ally));
 check(e.tier==='fail','방어 성공과 중첩 없음 (방어 실패 피해 기준)');d=LAB.read(L);check(d.hp===x.B.player.hp,'저장 HP = 다시 만든 전투 HP');
 x=await toMonsterPhase(L);check((await LAB.act(L,{kind:'def',ally:true},x.n,x.rec.bid)).why==='ally-used','한 번뿐 (2전에서 다시 못 씀)');
 {const en=await winNow(L);check(en==='win','2전 승리 ('+en+' '+lastWhy+')'+(en==='win'?'':' DBG '+(()=>{const x=v(L);return JSON.stringify({ph:x.B.phase,p:{hp:x.B.player.hp,mp:x.B.player.mp,cls:x.B.player.cls},m:(x.B.monsters||x.B.mons||[]).map(m=>m.hp),keys:Object.keys(x.B).join(','),cu:x.rec.skills.map(id=>[id,x.B.canUse(id)]),acts:x.rec.acts.length})})()))}await LAB.endBattle(L);
 // 3전: 전사 조작
 const heroHp=LAB.read(L).hp,heroExp=LAB.read(L).exp;await LAB.startBattle(L);d=LAB.read(L);
 {const rc=EV.RIVAL_CLS[heroCls];check(d.labBattle.pilot&&d.labBattle.pilot.who==='warrior'&&d.labBattle.pilot.name==='카엘'&&rc&&rc!==heroCls&&d.labBattle.p0.cls===rc&&d.labBattle.skills.length===4&&d.labBattle.skills.every(id=>D.SKILL[id]&&D.SKILL[id].cls===rc),'불꽃길: 3전은 카엘 ('+heroCls+' → '+rc+' 기본 스킬 4종)'+(d.labBattle.pilot&&d.labBattle.p0.cls===rc?'':' DBG '+JSON.stringify({p:d.labBattle.pilot,c:d.labBattle.p0.cls,sk:d.labBattle.skills,st:d.labBattle.stage,h:d.labHunt&&d.labHunt.at,ev:d.ep2.ev.ch24})));
  const GRm=require('../rpg2/growth.js');const nd=Object.assign({},d,{cls:rc});check(d.labBattle.p0.lv===GRm.levelOf(d)&&d.labBattle.p0.maxHp===GRm.finalHp(nd),'카엘: 레벨은 주인공과 같고 HP 는 카엘 직업 기준 ('+d.labBattle.p0.maxHp+')');
  check(d.ep2.ev.rival&&d.ep2.ev.rival.cls===rc,'카엘 직업이 저장에 고정');}
 check(d.cls===heroCls&&JSON.stringify(d.skills)===JSON.stringify(heroSkills)&&JSON.stringify(d.eq)===heroEq,'카엘 조작 중에도 주인공 직업·스킬·장비 그대로');
 x=await toMonsterPhase(L);check((await LAB.act(L,{kind:'def',ally:true},x.n,x.rec.bid)).why==='ally-used','2전에서 쓴 협력은 3전에 소진 상태');
 check((await LAB.act(L,{kind:'super',mg:'success'},x.n,x.rec.bid)).ok===false,'전사 조작: 초필살기 없음');
 await LAB.act(L,{kind:'def',tier:'fail'},x.n,x.rec.bid);d=LAB.read(L);check(d.hp===heroHp,'전사가 맞아도 주인공 HP 그대로');
 check(await loseNow(L)==='lose','3전 패배');d=LAB.read(L);check(d.hp===heroHp&&d.ep2.ev.ch24.cp===2,'패배 뒤 주인공 HP 복원 · 3전 이어 하기 표시');await LAB.endBattle(L);await LAB.kingdom(L);
 g=await LAB.startChapter(L,24);d=LAB.read(L);check(g.resumeAt===2&&d.labHunt.at===2,'재도전은 3전부터');check(d.ep2.ev.ch24.assist.used&&d.ep2.ev.ch24.assist.battle===1,'2전에서 쓴 행동은 돌아오지 않음');
 // 재접속: 같은 저장으로 다시 열기 → 횟수 그대로
 {const L3=await mkChar(null,{ls:L.__ls});const d3=LAB.read(L3);check(d3.ep2.ev.ch24.assist.used&&d3.ep2.ev.ch24.uses.length===1,'재접속 뒤에도 사용 1회 그대로')}
 await LAB.startBattle(L);const bid3=LAB.read(L).labBattle.bid;const exp3=LAB.read(L).exp;await winNow(L);d=LAB.read(L);await LAB.endBattle(L);
 check(d.exp>exp3,'전사 전투의 경험치는 주인공에게');const paid=Object.keys(d.paid||{}).filter(k=>k.startsWith(bid3+':'));check(paid.length>0&&paid.length===new Set(paid).size,'그 전투 ID 로 한 번씩만 지급');
 for(let i=0;i<2;i++){await LAB.startBattle(L);d=LAB.read(L);check(!d.labBattle.pilot,(i+4)+'전: 주인공으로 복귀');await winNow(L);await LAB.endBattle(L)}
 d=LAB.read(L);check(d.labCh.done[24]&&d.ep2.ev.ch24.first.who==='hero','CH24 완료 · 불꽃길을 먼저 연 쪽 = 나');
 check(EV.scene(d.ep2.ev,'ch25')[0].text.includes('네가 먼저 도착했군'),'CH25 대사: 내가 불꽃길');
 /* 8. CH25 · 플래그 */
 check(await upTo(L,25,defaultHooks),'CH25');d=LAB.read(L);check(d.kd2.flags.ch25&&!d.kd2.flags.ch24,'EP1 최종 플래그 ch25');
 /* 8b. 카엘: 주인공이 고르지 않은 직업 · 네 직업 모두 다른 직업 · 고정 · 잘못된 값 복구 */
{const all=['mage','archer','sword','tao'];check(all.every(c=>EV.rivalClsFor(c)!==c&&all.includes(EV.rivalClsFor(c))),'카엘 직업은 언제나 주인공과 다름');
 check(new Set(all.map(c=>EV.rivalClsFor(c))).size===4,'주인공 직업마다 카엘 직업이 달라 네 직업이 모두 나옴');
 check(all.every(c=>D.CLASSES[c].range!==D.CLASSES[EV.rivalClsFor(c)].range),'근거리 ↔ 원거리로 서로 보완');
 const ev=EV.create();EV.rivalOf(ev,'mage');check(ev.rival.cls==='sword','마법사 → 카엘 검사');EV.rivalOf(ev,'mage');check(ev.rival.cls==='sword','다시 불러도 고정');
 ev.rival={cls:'archer'};EV.rivalOf(ev,'archer');check(ev.rival.cls==='tao','저장 값이 주인공과 같으면 다시 정함');ev.rival={cls:'zzz'};EV.rivalOf(ev,'tao');check(ev.rival.cls==='mage','잘못된 값 복구');
 const sc=EV.scene(ev,'ch9');check(sc.some(l=>l.who==='카엘')&&sc.some(l=>/지팡이를 든/.test(l.text))&&!JSON.stringify(EV.scene(ev,'ch24')).includes('아르테온 전사'),'대사: 이름 카엘 · 직업 무기 표현');
 const nb=EV.notebook(ev,()=>true);check(nb.rival&&nb.rival.full==='아르테온의 카엘'&&nb.rival.cn==='마법사','수첩: 카엘 소개');}
/* 8c. 2026-12-15 결정 2: 엘리트 기사 설정 · 80% 확정 · CH21 레벨 맞춤 편성 */
{check(EV.ASSIST_PCT===80,'협력 막기 80% (확정)');check(/엘리트/.test(EV.RIVAL.role)&&Object.values(EV.RIVAL_STYLE).every(x=>/^근위 /.test(x.t)),'카엘: 왕국 근위 엘리트 기사 · 직업별 칭호');
 const ev=EV.create();EV.rivalOf(ev,'sword');const ri=EV.rivalInfo(ev);check(ri.title==='근위 궁기사'&&ri.art==='npc.kael.archer','검사 주인공 → 근위 궁기사 카엘 그림 키');
 const c21=E.CHAPTERS[20];const lv=c21.battles.flat().map(code=>{const m=src.monsters.find(x=>x.id===E.CODE[code]);return m&&m.level});
 check(c21.battles.map(b=>b.length).join()==='1,2,3,4'&&lv.every(x=>x!=null&&Math.abs(x-c21.lv[0])<=3),'CH21 편성: 1·2·3·4마리, 챕터 Lv'+c21.lv[0]+' ±3 (합성 자료 Lv '+lv.join(',')+')');
 check(c21.battles.flat().every(code=>!E.BOSS_CODES.includes(code)&&!/상급|보스/.test((src.monsters.find(x=>x.id===E.CODE[code])||{}).rank||'')),'CH21: 상급·보스 없이 일반 몬스터만');}
/* 9. 바람길: 2전 전사(아낌) → 3전 나(사용) → 3전 패배 시 복원, 미사용 경로 */
 {const ev=EV.create();EV.choosePath(ev,'wind',{at:1});check(EV.pilotAt('wind',1)==='warrior'&&EV.pilotAt('wind',2)==='hero','바람길: 2전 전사·3전 나');
  EV.ch24BattleStart(ev,1,'b2');check(EV.assistCan(ev,1).ok,'2전에서 아끼면');EV.ch24BattleEnd(ev,1,true,1);EV.ch24BattleStart(ev,2,'b3');check(EV.assistCan(ev,2).ok,'3전(반대편)에서 사용 가능');
  EV.assistUse(ev,2,'b3',4,1,9);check(!EV.assistCan(ev,2).ok,'3전 사용 뒤 소진');EV.ch24BattleEnd(ev,2,false,1);check(EV.assistCan(ev,2).ok,'3전 도중 실패 → 3전 시작 때 상태로 복원');
  check(EV.ch24Resume(ev)===2&&EV.assistCan(ev,2).ok,'3전부터 재도전, 협력 1회 그대로');EV.ch24BattleStart(ev,2,'b3b');EV.ch24BattleEnd(ev,2,true,1);EV.ch24Clear(ev,1);check(ev.ch24.first.who==='warrior'&&EV.scene(ev,'ch25').length===2,'바람길 → CH25 "또 네가 먼저 왔네?"')}
 {const ev=EV.create();EV.choosePath(ev,'fire',{at:1});EV.ch24BattleStart(ev,1,'a');EV.assistUse(ev,1,'a',2,1,5);EV.ch24BattleEnd(ev,1,false,1);check(EV.assistCan(ev,1).ok,'2전 사용 뒤 2전 패배 → 복원');check(EV.ch24Resume(ev)===0,'2전 실패는 처음부터 (기존 규칙)')}
 /* 10. 실제 진행 2: 바람길 (전사가 2전) */
 {const L4=await mkChar('tao');await upTo(L4,23,defaultHooks);await LAB.startChapter(L4,24);await LAB.startBattle(L4);await winNow(L4);await LAB.endBattle(L4);await V2.ev.path(L4,'wind');
  await LAB.startBattle(L4);let d4=LAB.read(L4);check(d4.labBattle.pilot&&d4.labBattle.ev24.idx===1,'바람길 실제: 2전 전사');await winNow(L4);await LAB.endBattle(L4);
  await LAB.startBattle(L4);d4=LAB.read(L4);check(!d4.labBattle.pilot,'바람길 실제: 3전 나');let x4=await toMonsterPhase(L4);check((await LAB.act(L4,{kind:'def',ally:true},x4.n,x4.rec.bid)).ok,'3전에서 아껴 둔 협력 사용');
  // 방어 입력이 시작된 뒤에는 협력으로 바꿀 수 없음 (다음 몬스터 차례에서)
  x4=await toMonsterPhase(L4);if(x4.B.phase==='monster'){const pp=await LAB.prepPend(L4,{bid:x4.rec.bid,n:x4.n,kind:'def'},()=>null);await LAB.savePend(L4,{bid:x4.rec.bid,n:x4.n,iid:pp.cur.iid},{state:{t:1}});const L5=await mkChar(null,{ls:L4.__ls});const r5=await LAB.act(L5,{kind:'def',ally:true},x4.n,x4.rec.bid);check(r5.why==='def-started'||r5.why==='ally-used','방어 입력 시작 뒤·이미 사용: 협력 불가 ('+r5.why+')');await LAB.savePend(L4,{bid:x4.rec.bid,n:x4.n,iid:pp.cur.iid},{tier:'normal'});await LAB.act(L4,{fromPend:true},x4.n,x4.rec.bid)}
  await winNow(L4);await LAB.endBattle(L4);for(let i=0;i<2;i++){await LAB.startBattle(L4);await winNow(L4);await LAB.endBattle(L4)}d4=LAB.read(L4);check(d4.ep2.ev.ch24.first.who==='warrior'&&d4.ep2.ev.ch24.last.assist===2,'바람길 완료 기록 (협력은 3전)');
  check(d4.ep2.ev.ch24.uses.length===1,'협력 사용 기록 1회')}
 /* 11. 옛 24챕터 저장 이전 */
 {const L6=await mkChar('sword');await upTo(L6,25,defaultHooks);
  // 옛 모양으로 되돌림: CH21 삭제, 22~25 → 21~24, 표시 지움, 플래그 ch24
  await L6.SAVE.tx('t-old',d=>{const S=d.labCh;const back=o=>{const n={};for(const [k,v] of Object.entries(o||{})){const c=+k;if(c===21)continue;n[c>21?c-1:c]=v}return n};for(const k of ['done','rewards','boss','fails','starts'])S[k]=back(S[k]);
   const it={};for(const [k,v] of Object.entries(d.ep2.items)){const m=/^ch(\d+)$/.exec(k);if(m&&+m[1]===21)continue;if(m&&+m[1]>21)it['ch'+(+m[1]-1)]=v;else it[k]=v}d.ep2.items=it;d.ep2.ch=back(d.ep2.ch);
   delete d.labChLayout;delete d.ep2.layout;delete d.ep2.ev;delete d.kd2.flags.ch25;d.kd2.flags.ch24=true;S.skip=undefined;return {ok:true}});
  let o=LAB.read(L6);check(o.labCh.done[24]&&!o.labCh.done[25]&&o.ep2.items.ch24,'옛 저장 모양 (24챕터)');
  await LAB.startBattle(L6).catch(()=>{});await V2.kd.tick(L6);o=LAB.read(L6);
  check(o.labChLayout===25&&o.ep2.layout===25,'이전 표시');check(o.labCh.done[25]&&o.labCh.done[22]&&!o.labCh.done[21],'옛 CH21~24 → 22~25, 신설 CH21 은 완료로 위조 안 함');
  check(o.ep2.items.ch25&&o.ep2.items.ch23&&!o.ep2.items.ch21,'이야기 보상 id 이동 (다시 지급 안 함)');check(o.kd2.flags.ch25&&!o.kd2.flags.ch24,'플래그 ch24 → ch25');
  const P=CH.planOf(M);check(CH.nextOf(o.labCh,P)===null&&CH.canStart(o.labCh,P,21).ok,'CH21 은 우회로 열려 있고 진행을 되돌리지 않음');
  const rewardsBefore=JSON.stringify(o.ep2.items);await V2.kd.tick(L6);o=LAB.read(L6);check(JSON.stringify(o.ep2.items)===rewardsBefore&&o.labCh.done[25],'두 번 적용되지 않음');
  check(EV.notebook(o.ep2.ev,ch=>!!o.labCh.done[ch]).needSignal,'옛 진행자: 수첩에서 신호 정하기');check((await V2.ev.signal(L6,['leaf','sun','moon'])).ok,'수첩에서 신호 확정');
  check((await V2.examStart(L6,'T11',{})).ok!==false,'옛 저장: T11 열림 (CH22 완료)');await V2.examSubmit(L6,true);await V2.examClose(L6);
  const it0=o.bag.length;let r=await clearChapter(L6,21);o=LAB.read(L6);check(r.ok&&o.labCh.done[21]&&o.ep2.ev.ch21,'옛 진행자도 CH21 을 나중에 할 수 있음');
  check(EV.notebook(o.ep2.ev,ch=>!!o.labCh.done[ch]).scenes.some(s=>s.id==='ch24'),'수첩 다시 보기에 지난 장면')}
 done('EP1 이벤트 2종 · 25챕터 ('+(SYN?'합성 자료':'원본')+')')})().catch(e=>{console.error(e);process.exit(1)});
