// 4차 전직·특수·패시브 전투 연결 (시험 자리표시 효과) Node 검사: 지속·대기·중첩·해제, 판정 번호 유지, 새로고침 복구, 실제 플레이에서도 바로 사용, 전투 끝나면 소멸
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),JB=require('../rpg2/lab-jobs.js'),GR=require('../rpg2/growth.js'),D=require('../rpg2/data.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const quests=JB.TEST_TREE.filter(n=>n.quest).map(n=>n.quest.id);
async function char(o){o=o||{};const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks,real:o.real});await LAB.newChar(L,'sword');
 await L.SAVE.tx('t-lv',d=>{d.exp=GR.totalExpForLevel(o.lv||1);GR.syncLevel(d,LAB.cfg());d.hp=null;return {ok:true}});
 for(const t of o.tiers||[]){const ch=JB.choices(LAB.read(L));const r=await LAB.advanceJob(L,ch[0].id,quests);if(!r.ok)throw new Error('adv '+r.why+' '+t)}
 // 몬스터가 오래 버티도록 HP 를 크게 (전투 기록 시작값만, 엔진 그대로)
 await LAB.startBattle(L);await L.SAVE.tx('t-hp',d=>{d.labBattle.spawn.forEach(m=>{m.hp=m.maxHp=999});return {ok:true}});return {L,ls,locks}}
const view=L=>LAB.battleView(L);
const atk=async L=>{const v=view(L);return LAB.act(L,{kind:'atk',skill:v.rec.skills.find(s=>D.SKILL[s].cat==='sub'),mg:'success'},v.n,v.rec.bid)};
const def=async L=>{const v=view(L);return LAB.act(L,{kind:'def',tier:'evade'},v.n,v.rec.bid)};

(async()=>{
{const {L}=await char({lv:5});const v=view(L);check(!v.rec.fxDefs&&(await LAB.act(L,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid)).why==='fx','전직 전: 특수 없음, 사용 거부')}
{const {L,ls,locks}=await char({lv:15,tiers:[1]});let v=view(L);check(v.rec.fxDefs.length===1&&v.rec.fxDefs[0].id==='fx-sp1','1차 전직 → 1차 특수 (전투 시작 때 기록에 고정)');
 const n0=v.n;const r=await LAB.act(L,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid);v=view(L);
 check(r.ok&&v.n===n0&&v.rec.acts.length===0&&v.B.player.dmgPct===20,'특수 사용: 판정 번호 그대로(행동 소모 없음), 피해 +20%');
 check((await LAB.act(L,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid)).why==='active','켜져 있는 동안 다시 사용 불가');
 // 같은 전투 기록에서 특수만 뺀 것과 첫 공격 피해 비교 (난수 소비 같음)
 await atk(L);v=view(L);const raw=v.B.log.find(l=>l.t==='atk').hits[0].raw;const rec2=JSON.parse(JSON.stringify(v.rec));rec2.fx=[];const raw0=LAB.rebuild(rec2).log.find(l=>l.t==='atk').hits[0].raw;
 check(Math.abs(raw/raw0-1.2)<1e-9,'같은 판정 피해: 특수 있을 때 정확히 1.2배 ('+raw0+'→'+raw+')');
 // 새로고침: 다른 창(같은 저장)에서 다시 만들어도 같은 상태
 const L2=LAB.open({ls,locks});const v2=view(L2);check(JSON.stringify(v2.B.fx)===JSON.stringify(v.B.fx)&&v2.B.player.dmgPct===20,'새로고침·이탈 뒤 같은 효과 상태 '+JSON.stringify(v2.B.fx));
 const left=[];for(let i=0;i<3;i++){await def(L);v=view(L);left.push(v.B.fx.on.length?v.B.fx.on[0].left:0);if(i<2)await atk(L)}
 check(left.join()==='2,1,0'&&view(L).B.player.dmgPct===0,'지속 3턴: 몬스터 차례마다 1 줄고 끝나면 해제 ('+left.join()+')');
 v=view(L);check((await LAB.act(L,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid)).why==='cooldown','지속 끝난 뒤 대기 3턴 동안 사용 불가');
 for(let i=0;i<3;i++){await atk(L);await def(L)}v=view(L);check((await LAB.act(L,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid)).ok,'대기 끝나면 다시 사용')}
{const {L}=await char({lv:45,tiers:[1,2,3]});let v=view(L);check(v.rec.fxDefs.map(x=>x.id).join()==='fx-sp1,fx-sp2,fx-pas3'&&v.B.player.dmgPct===10,'3차까지: 특수 2 + 상시 패시브 (+10%)');
 await LAB.act(L,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid);v=view(L);await LAB.act(L,{kind:'fx',id:'fx-sp2'},v.n,v.rec.bid);v=view(L);
 check(v.B.player.dmgPct===45,'서로 다른 특수·패시브는 더해서 중첩 (20+15+10=45)');
 await atk(L);await def(L);await atk(L);await def(L);await atk(L);await def(L);v=view(L);check(v.B.player.dmgPct===10,'특수 끝나도 패시브는 유지');
 // 전투 끝 → 새 전투는 효과 없이 시작
 await L.SAVE.tx('t-end',d=>{d.labBattle.end='win';return {ok:true}});await LAB.endBattle(L);await LAB.startBattle(L);v=view(L);check(v.B.fx.on.length===0&&Object.keys(v.B.fx.cd).length===0,'다음 전투: 특수 지속·대기 초기화 (전투 단위)')}
{const {L}=await char({lv:15,tiers:[1],real:true});let v=view(L);const r=await LAB.act(L,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid);check(r.ok,'실제 플레이 캐릭터도 특수는 바로 (미니게임 없음, v12 초안 모양)');
 const d=LAB.read(L);check(d.labReal===true&&(await LAB.act(L,{kind:'atk',skill:v.rec.skills[0],mg:'success'},v.n,v.rec.bid)).why==='real-only','공격 결과 직접 입력은 여전히 거부')}
{const {L}=await char({lv:15,tiers:[1]});let v=view(L);await LAB.prepPend(L,{kind:'atk',skill:v.rec.skills[0],n:v.n,bid:v.rec.bid},()=>({game:'x',problem:{}}));
 v=view(L);const r=await LAB.act(L,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid);check(r.why==='pend-open','미니게임 진행 중에는 특수 사용 불가 (결과가 정해진 판정에 끼어들지 않음)')}
// 잔여 결함 검증: 두 창이 같은 전투·같은 판정 번호에서 같은 특수를 동시에 누름 → 한 번만 켜짐 (지속 효과 중복 없음)
{const {L,ls,locks}=await char({lv:15,tiers:[1]});const L2=LAB.open({ls,locks});const v=view(L);
 const [a,b]=await Promise.all([LAB.act(L,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid),LAB.act(L2,{kind:'fx',id:'fx-sp1'},v.n,v.rec.bid)]);const w=view(L2);
 check([a,b].filter(r=>r.ok).length===1&&[a,b].some(r=>r.why==='active')&&w.rec.fx.length===1&&w.B.fx.on.length===1&&w.B.player.dmgPct===20,'두 창 동시 특수 → 1번만 적용, 다른 창은 active 거부, 피해 +20% (중첩 없음) '+JSON.stringify([a,b]));
 check((await LAB.act(L2,{kind:'fx',id:'fx-sp1'},v.n,'old-battle')).why==='stale-battle','이전 전투 화면의 특수 요청 거부')}
{const v=JB.fxOf({path:[]});check(v.defs.length===0,'전직 없음 → 효과 없음');check(Object.values(JB.JOB_FX).every(f=>/시험/.test(f.name)),'효과 이름에 시험 자리표시 표시 (실제 전직 효과 아님)')}
done('4차 전직·특수·패시브')})();
