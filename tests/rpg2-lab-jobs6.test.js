// 6차: 원본 v12 직업 60노드 전직·스킬 습득 (합성 v12 모양 자료, 원본 이름·수치 아님)
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),GR=require('../rpg2/growth.js'),D=require('../rpg2/data.js'),JB=require('../rpg2/lab-jobs.js'),J6=require('../rpg2/lab-jobs6.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
// 합성 v12 (변환 결과 모양): 계열마다 기본 1 + 1차 2 + 2차 4 + 3차 8 직업, 직업마다 공격 4칸
const CATS=['sub','main','power','ult'],LV=[1,15,30,45];
function synth(){const C={version:'syn',jobs:{},attacks:[],specials:[],passives:[],supers:[]};
 for(const cls of ['mage','archer','sword','tao']){const st=[[cls+'-기본'],[0,1].map(i=>`${cls}-1차${i}`),[0,1,2,3].map(i=>`${cls}-2차${i}`),[0,1,2,3,4,5,6,7].map(i=>`${cls}-3차${i}`)];C.jobs[cls]={stages:st,parents:null};
  st.forEach((jobs,s)=>jobs.forEach((job,ji)=>CATS.forEach((cat,ci)=>{const id=`${cls}_s${s}_j${ji}_${ci}`;C.attacks.push({id,entry:id,cls,job,stage:s,level:LV[s],cat,mp:0,name:job+' '+cat,normal:[2+s,3+s],critical:[5+s,6+s],hits:[1,1],target:ci===2&&s===2?'P20':'S',rule:'',effect:'없음'})})));
  st.slice(1).forEach((jobs,k)=>jobs.forEach(job=>C.specials.push({id:'sp_'+job,cls,job,stage:k+1,kind:'special',name:'특수 '+job,text:'공격력 +10%'})))}
 return C}
const C=synth();
(async()=>{
// 1. 노드 구조
const T=J6.treeFromV12(C);check(T.length===60&&T.filter(n=>n.tier===0).length===4&&T.filter(n=>n.tier>0).length===56,'노드 60 = 기본 4 + 전직 56');
check(!JB.validateTree(T).length,'트리 검사 통과 (단계 레벨 15·30·45, 같은 계열, 바로 윗 단계)');
check(T.filter(n=>n.tier>=2).every(n=>/추천 트리 후보/.test(n.parentBasis))&&T.filter(n=>n.tier>0).every(n=>n.status==='draft'),'2·3차 부모는 추천 후보로 표시 (확정 아님), 전직 노드는 모두 초안');
check(T.find(n=>n.id==='sword:2:sword-2차2').parent==='sword:1:sword-1차1'&&T.find(n=>n.id==='sword:3:sword-3차5').parent==='sword:2:sword-2차2','추천 후보: 원본 나열 순서 2개씩');
// 2. 전직 조건
const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});await LAB.newChar(L,'sword');check(LAB.useJobs(L,C).ok,'원본 자료 넣기 (실행 때)');
let r=await LAB.advanceJob6(L,'sword:1:sword-1차0',['q:sword:1:sword-1차0']);check(!r.ok&&r.why==='level'&&r.need===15,'Lv15 전에는 1차 전직 불가');
await L.SAVE.tx('lv',d=>{d.exp=GR.totalExpForLevel(31);GR.syncLevel(d,LAB.cfg());return {ok:true}});
check((await LAB.advanceJob6(L,'mage:1:mage-1차0',['q:mage:1:mage-1차0'])).why==='lineage','다른 계열 전직 불가');
check((await LAB.advanceJob6(L,'sword',[])).why==='base-change','기본 직업 변경 불가');
check((await LAB.advanceJob6(L,'sword:2:sword-2차0',['q:sword:2:sword-2차0'])).why==='not-child','1차 없이 2차 불가');
check((await LAB.advanceJob6(L,'sword:1:sword-1차0',[])).why==='quest','전직 퀘스트(구조만, 미확정) 확인');
const pv=LAB.jobPreview(L,'sword:1:sword-1차0');check(pv&&pv.add.length===4&&pv.add.every(a=>a.engine)&&pv.fx.length===1,'전직 전 미리 보기: 새 공격 4칸 + 특수 1');
r=await LAB.advanceJob6(L,'sword:1:sword-1차0',['q:sword:1:sword-1차0']);let d=LAB.read(L);check(r.ok&&d.cls==='sword'&&d.job.path[0]==='sword:1:sword-1차0'&&d.job.tree==='candidate','1차 전직 → 기본 직업 그대로, 경로만 쌓임');
check(r.diff.add.every(a=>d.owned.includes(a.engine))&&!d.skills.some(x=>/^v12:/.test(x)),'새 스킬은 습득 목록에 (장착은 따로)');
check((await LAB.advanceJob6(L,'sword:2:sword-2차2',['q:sword:2:sword-2차2'])).why==='not-child','추천 트리 후보: 다른 1차의 2차로는 불가');
r=await LAB.advanceJob6(L,'sword:2:sword-2차0',['q:sword:2:sword-2차0']);check(r.ok&&r.diff.unusable.length===1&&/대상별 배율/.test(r.diff.unusable[0].why),'2차 전직: 엔진 모양 없는 칸은 사용 불가로 표시 (지어내지 않음)');
check((await LAB.advanceJob6(L,'sword:3:sword-3차0',['q:sword:3:sword-3차0'])).why==='level','Lv45 전에는 3차 불가');
// 3. 습득·장착·사용 차단
const own=LAB.read(L).owned.find(x=>/^v12:sword_s1_j0_1$/.test(x));const other='v12:sword_s1_j1_1';J6.register(C,D,C.attacks.filter(a=>a.entry==='sword_s1_j1_1'));
check((await LAB.equipSkill(L,other)).why==='not-owned','습득하지 않은 스킬 장착 불가 (다른 1차 직업 스킬)');
r=await LAB.equipSkill(L,own);d=LAB.read(L);check(r.ok&&d.skills.includes(own)&&d.skills.filter(x=>D.SKILL[x].cat==='main').length===1,'장착: 같은 분류(주) 자리를 바꿈');
await LAB.startBattle(L);check((await LAB.equipSkill(L,own)).why==='battle','전투 중 장착 변경 불가');let v=LAB.battleView(L);check((await LAB.act(L,{kind:'atk',skill:other,mg:'success'},v.n,v.rec.bid)).why==='skill','장착 안 한 스킬로 공격 불가');
r=await LAB.act(L,{kind:'atk',skill:own,mg:'success'},v.n,v.rec.bid);v=LAB.battleView(L);const h=v.B.log[0].hits[0];const S=GR.skillMult(GR.levelOf(LAB.read(L)));
check(r.ok&&h.raw>=3*S&&h.raw<=7*S+v.rec.snap.weaponAtk*2+1,'원본 칸 스킬로 실제 공격 (피해 '+h.raw.toFixed(1)+', 설명 범위 안)');
// 4. 원본 없이 다시 열면: 직업 스킬 전투는 다시 만들지 않음 (원본 다시 넣기 안내)
const saved=D.SKILL[own];delete D.SKILL[own];const L2=LAB.open({ls,locks});const v2=LAB.battleView(L2);check(v2.missing===true,'원본 직업 스킬 없이 다시 열면 전투를 만들지 않음 (손상 대신 원본 필요)');
D.SKILL[own]=saved;const v3=LAB.battleView(LAB.open({ls,locks}));check(!v3.missing&&v3.B.log.length===1,'원본 다시 넣으면 같은 전투');
// 5. 부모 미확정 시험 ('open'): 같은 계열 윗 단계 아무 노드
{const L3=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L3,'tao');LAB.useJobs(L3,C,{tree:'open'});await L3.SAVE.tx('lv',d=>{d.exp=GR.totalExpForLevel(45);GR.syncLevel(d,LAB.cfg());return {ok:true}});
 await LAB.advanceJob6(L3,'tao:1:tao-1차1',['q:tao:1:tao-1차1']);const a=await LAB.advanceJob6(L3,'tao:2:tao-2차0',['q:tao:2:tao-2차0']);const b=await LAB.advanceJob6(L3,'tao:3:tao-3차7',['q:tao:3:tao-3차7']);
 check(a.ok&&b.ok&&LAB.read(L3).job.tree==='open'&&LAB.read(L3).job.path.length===3,'부모 미확정 시험: 윗 단계 아무 노드에서 (트리 확정 아님 표시)')}
// 6. 7차: 전직 경로 → 효과 묶음 자동 연결 (시험 정책), 경로 밖 직업 효과 없음, 레벨 미달 단계 제외
{const F3=require('../rpg2/lab-fx3.js');const V3={version:'syn',policy:{basis:'entry_max_snapshot',passive:{hp:{battle:.1,chapter:.2},mp:{battle:.1,chapter:.2}},total:{hp:{battle:.4,chapter:.7},mp:{battle:.2,chapter:.35}},
  mp_free:{per_skill_roll:1,battle_count:1,chapter_count:2,stacked_chance_cap:.3},mp_discount_cap:.6,no_recovery_on_loss:true,event_based_passive:'maximum_single'}};const P=F3.policyFromV3(V3);
 const L4=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L4,'archer');LAB.useJobs(L4,C,{});L4.jobs.policy=P;
 check((await LAB.autoFx(LAB.open({ls:mkLs(),locks:mkLocks()}),P)).why==='v12','원본 없이 자동 연결 안 함');
 await L4.SAVE.tx('lv',d=>{d.exp=GR.totalExpForLevel(30);GR.syncLevel(d,LAB.cfg());return {ok:true}});
 const r1=await LAB.advanceJob6(L4,'archer:1:archer-1차1',['q:archer:1:archer-1차1']);let pk=LAB.read(L4).labFx;
 check(r1.ok&&r1.fx&&r1.fx.ok&&pk&&pk.auto&&pk.groups.map(g=>g.id).join()==='v12:sp_archer-1차1','1차 전직 → 그 직업 특수만 자동 연결 ('+(pk&&pk.groups.map(g=>g.id).join())+')');
 const r2=await LAB.advanceJob6(L4,'archer:2:archer-2차2',['q:archer:2:archer-2차2']);pk=LAB.read(L4).labFx;
 check(r2.ok&&pk.groups.length===2&&!pk.groups.some(g=>/1차0|2차[013]/.test(g.id)),'2차 전직 → 경로 1·2차 효과만 (다른 직업 효과 없음)');
 // 레벨 미달 단계: 저장에서 레벨을 낮추면 그 단계 효과 제외
 await L4.SAVE.tx('lv',d=>{d.lv=16;d.exp=GR.totalExpForLevel(16);return {ok:true}});const a=await LAB.autoFx(L4);check(a.ok&&a.groups===1&&a.skipped.length===1,'레벨 미달 단계(2차 Lv30) 효과는 넣지 않음')}
// 7. 7차: 원본 버전 변경 보호
{const L5=LAB.open({ls:mkLs(),locks:mkLocks()});await LAB.newChar(L5,'mage');LAB.useJobs(L5,C,{});await L5.SAVE.tx('lv',d=>{d.exp=GR.totalExpForLevel(15);GR.syncLevel(d,LAB.cfg());return {ok:true}});
 await LAB.advanceJob6(L5,'mage:1:mage-1차0',['q:mage:1:mage-1차0']);const own5=LAB.read(L5).owned.find(x=>/^v12:/.test(x));await LAB.equipSkill(L5,own5);await LAB.startBattle(L5);
 const C2=JSON.parse(JSON.stringify(C));C2.version='syn2';C2.attacks=C2.attacks.filter(a=>'v12:'+a.entry!==own5);
 check(LAB.useJobs(L5,C2,{}).why==='battle-v12','진행 중 전투가 v12 스킬을 쓰면 원본 버전 교체 거부');
 for(let k=0;k<200;k++){const v=LAB.battleView(L5);if(v.rec.end)break;if(v.B.phase==='player')await LAB.act(L5,{kind:'atk',skill:own5,mg:'success'},v.n,v.rec.bid);else await LAB.act(L5,{kind:'def',tier:'evade'},v.n,v.rec.bid)}await LAB.endBattle(L5);
 const u=LAB.useJobs(L5,C2,{});const d5=LAB.read(L5);
 check(u.ok&&u.verChanged&&u.missing.includes(own5)&&d5.owned.includes(own5),'전투 밖 교체: 새 원본에 없는 습득 스킬은 목록 보존·missing 알림');
 const sk=D.SKILL[own5];delete D.SKILL[own5];const sb=await LAB.startBattle(L5);const d6=LAB.read(L5);
 check(sb.ok&&d6.skills.every(id=>!!D.SKILL[id])&&!d6.skills.includes(own5)&&d6.owned.includes(own5),'장착 스킬이 새 원본에 없으면 기존 저장 정리 규칙대로 기본 스킬로 전투 (깨지지 않음), 습득 목록은 보존');D.SKILL[own5]=sk}
done('6차 원본 직업 60노드 전직·스킬')})();
