// Phase 27.7 전투 복구·저장 안정화 — 순수 로직 검사 (Node)
// [저널] 판정 하나 = 전투 키 pend → 캐릭터 저장 1번 → done. 저장소 쓰기마다 '강제 종료'를 넣어 보고, 다시 열어 이어 간 결과가 끊김 없는 기준과 같은지
//        (중복 MP·HP·보상 0, 보상 누락 0, 몬스터 부활 0, 승리 회복 중복 0, 사냥 진행 중복 0, 무단 초기화 0)
// [장애 주입] 쓰기 예외(저장 공간)·확인 실패를 단계마다 → 성공으로 치지 않음, 다음 판정으로 넘어가지 않음, 정상 데이터 덮지 않음, 다시 시도하면 같은 결과
// [백업] 검증된 저장만 백업, 본 저장 손상 → 백업 복원 + 전투 기록으로 빠진 판정 반영, 둘 다 손상 → 초기화 없이 그대로
// [다중 탭] 다른 탭이 전투를 가져가면 쓰기 거부(stale), 같은 판정을 두 탭에서 반영하지 않음
// [세션] 미니게임 세션 저장·복구(남은 시간·생명·기회·점수·라운드), 방어 게이지 일시정지·위치·남은 시간, 물리 실행기 시각 복구
const {check,done}=require('./_util');
const ST=require('../rpg2/store.js'),REC=require('../rpg2/recovery.js'),BT=require('../rpg2/battle.js'),HU=require('../rpg2/hunt.js'),RNG=require('../rpg2/rng.js');
const RU=require('../rpg2/rules.js'),D=require('../rpg2/data.js'),M=require('../rpg2/mg2-core.js'),DEF=require('../rpg2/defense.js'),PH=require('../rpg2/mg2-physics.js');
const J=x=>JSON.stringify(x);
RU.setMode('test',{allSkills:true});const cfg=RU.cfg();

/* 저장소: 쓰기(setItem·removeItem) 번호를 세고, 정해진 번호에서 '강제 종료'(CRASH) 또는 예외(QUOTA)를 낸다 */
class Crash extends Error{}
function mkLs(init){const m=new Map(Object.entries(init||{}));let n=0;const L={plan:null,writes:0,crashed:false,
 getItem:k=>m.has(k)?m.get(k):null,removeItem:k=>{L.tick('rm:'+k);m.delete(k)},key:i=>[...m.keys()][i],get length(){return m.size},
 setItem:(k,v)=>{L.tick('set:'+k);m.set(k,String(v))},
 tick(what){if(L.crashed)throw new Crash('dead');n++;L.writes=n;const p=L.plan;if(p&&p.at===n){if(p.kind==='crash'){L.crashed=true;throw new Crash(what)}if(p.kind==='quota'){const e=new Error('QuotaExceededError');e.name='QuotaExceededError';throw e}}},
 dump:()=>Object.fromEntries(m),map:m};return L}

/* 전투 진행기: rpg2/ui.js battleScreen 과 같은 순서로 저장한다 (시작 → 스킬·문제 준비 → 미니게임 결과 → 공격 판정 저널 → 방어 결과 → 몬스터 판정 저널 → 끝)
   결과·방어 단계는 정해 둔 목록을 차례로 쓴다 (사람 입력 대신). 판정 난수는 전투 ID·판정 ID 씨앗 (ui 와 같음) */
const TAB='tabA';const LVUPS=[];const START_EXP=48;   /* Phase 28.7-1: 첫 레벨업(50) 직전에서 시작해 사냥 중 레벨업이 일어나게 함 */   // Phase 28.7-1: 기준 사냥 중 레벨업 기록
function charOps(ls){return {load:()=>{const r=ST.loadSafe(ls);return r.status==='broken'?null:r.d},save:G=>ST.saveSafe(ls,G)}}
function newChar(ls){const G=ST.defaults();ST.chooseClass(G,'mage',cfg);   /* 28.7-2: 처음 보조 스킬만 (사냥 중 스킬 획득을 검사하도록). 진행기는 매직 미사일만 쓴다 */
 G.exp=START_EXP;G.hunt=HU.createBasic(RNG.seeded(7));G.hunt.id='bFIX';ST.restoreAll(G,cfg);const r=ST.saveSafe(ls,G);if(!r.ok)throw new Error('init');return G}
const PLAN={mg:['success','fail','success','success','timeout','success','success','success','success','success','success','success'],def:['normal','fail','great','slight','evade','good','normal','normal','normal','normal','normal','normal'],skill:['mage_missile']};
function mkBattle(G,bs,bid,enc){const judge={cur:RNG.seeded(REC.seedOf(bid))},r=()=>judge.cur();
 const mons=bs&&bs.B?bs.B.mons.map(m=>({uid:m.uid,id:m.id,hp:m.hp,maxHp:m.maxHp})):enc.ids.map((id,i)=>HU.spawn(id,r,'m'+i));
 const B=BT.createBattle({rng:r,cfg,player:{cls:G.cls,lv:G.lv,hp:G.hp,maxHp:ST.maxHp(G),mp:ST.curMp(G,cfg),maxMp:ST.maxMp(G,cfg),weaponAtk:ST.weaponAtk(G),def:ST.armorDef(G)},skills:G.skills,owned:ST.owned(G,cfg),monsters:mons});
 if(bs&&bs.B){if(!B.restore(bs.B))throw new Error('restore');REC.syncPlayer(G,bs,B,cfg)}   /* ui battleScreen 과 같음 (28.7-1 보완) */return {B,reseed:id=>{judge.cur=RNG.seeded(REC.seedOf(id))}}}
/* 한 전투를 끝까지 (또는 강제 종료까지). resume 이면 저장된 전투 키에서 이어 간다. 돌려줌: 'win'|'lose' */
function runBattle(ls,o){o=o||{};const ops=charOps(ls);
 const wr=(bs,B)=>{bs.B=B.snapshot();const w=REC.write(ls,bs,TAB);if(!w.ok)throw Object.assign(new Error('write '+w.why),{w});return w};
 const commit=(bs,B,entry)=>{for(let k=0;k<5;k++){const w=REC.commit(ls,bs,entry,{tab:TAB,cfg,load:ops.load,save:ops.save,before:()=>{bs.B=B.snapshot()}});if(w.ok)return w;
   if(o.onFail)o.onFail(w);if(ls.plan&&ls.plan.kind==='quota')ls.plan=null;}   // 실패: 다음으로 넘어가지 않고 '다시 시도'
  throw new Error('commit never ok')};
 let G=ops.load(),bs,bid,B,reseed;
 if(o.resume){const r=REC.read(ls);if(!r.bs)return 'none';bs=r.bs;const rc=REC.reconcile(G,bs,cfg);if(rc.changed&&!ops.save(G).ok)throw new Error('save');
  if(bs.B.phase==='win'||bs.B.phase==='lose'){REC.clear(ls,bs.battleId);return bs.B.phase}
  if(bs.hunt&&(!G.hunt||G.hunt.id!==bs.hunt.hid)){REC.clear(ls,bs.battleId);return 'orphan'}
  G=ops.load();if(bs.pend&&REC.applied(G,bs.battleId,bs.pend.id))REC.settle(bs,bs.pend);bid=bs.battleId;({B,reseed}=mkBattle(G,bs,bid));bs._takeover=true;wr(bs,B);delete bs._takeover}
 else{const h=G.hunt,at=h.at,enc=HU.basicNext(h);bid='bt-'+(o.bid||'x')+'-'+at;({B,reseed}=mkBattle(G,null,bid,enc));
  bs={v:1,battleId:bid,key:`${h.id}:${at}`,ids:enc.ids.slice(),hunt:{mode:'basic',hid:h.id,at},startedAt:0,seq:0,owner:TAB,B:null,cur:null,next:null,def:null,pend:null,done:[],_replace:true};wr(bs,B);delete bs._replace}
 const key=bs.key;let guard=0;
 while(guard++<200){
  if(B.phase==='player'){const turn=B.turn;const st=B.begin(PLAN.skill[0]);if(!st||!st.ok)throw new Error('begin '+J(st));bs.cur={skill:PLAN.skill[0],prep:{kind:'mg1',game:st.game},state:null,result:null};wr(bs,B);continue}
  if(B.phase==='minigame'){const c=bs.cur;if(!c){B.cancelBegin();continue}
   if(c.result==null){c.result=PLAN.mg[(B.turn-1)%PLAN.mg.length];wr(bs,B)}
   const turn=B.turn,jid=REC.atkId(bid,turn);reseed(jid);const res=B.playerAttack(c.skill,c.result);
   const pays=HU.rollKills(res.killed.map(uid=>({uid,id:B.mons.find(x=>x.uid===uid).id})),ops.load(),{key,seedOf:REC.seedOf,rv:B.rv});   /* ui 와 같음 (28.7-2 스킬 드롭 포함) */
   const win=B.phase==='win';bs.cur=null;bs.next=null;
   commit(bs,B,{id:jid,kind:'atk',ch:{hp:B.player.hp,mp:B.player.mp,pays,record:win?{res:'win',winKey:'win:'+key,hunt:Object.assign({},bs.hunt)}:null}});
   {const G2=ops.load(),lv0=B.player.lv;B.player.lv=G2.lv;B.player.maxHp=ST.maxHp(G2);B.player.maxMp=ST.maxMp(G2,cfg);B.player.hp=G2.hp;B.player.mp=G2.mp;if(G2.lv!==lv0){LVUPS.push([bid,turn,lv0,G2.lv]);wr(bs,B)}}   // Phase 28.7-1: ui syncFromChar 와 같음
   if(win){G=ops.load();if(G.rec['win:'+key]){B.player.hp=G.hp;B.player.mp=G.mp;wr(bs,B)}REC.clear(ls,bid);return 'win'}continue}
  if(B.phase==='monster'){if(!bs.def){bs.def={turn:B.turn,state:{elapsed:0},tier:null,done:false};wr(bs,B)}
   if(!bs.def.done){bs.def.tier=PLAN.def[(B.turn-1)%PLAN.def.length];bs.def.done=true;wr(bs,B)}
   const turn=B.turn,jid=REC.monId(bid,turn);reseed(jid);const mt=B.monsterTurn(bs.def.tier);const lose=B.phase==='lose';bs.def=null;
   const e={id:jid,kind:'mon',ch:{hp:B.player.hp,record:lose?{res:'lose',hunt:Object.assign({},bs.hunt)}:null}};if(lose)e.ch.mp=B.player.mp;commit(bs,B,e);
   if(lose){REC.clear(ls,bid);return 'lose'}continue}
  throw new Error('phase '+B.phase)}
 throw new Error('loop')}
/* 사냥 전체 (기본형 5회 전투) — 강제 종료가 나면 다시 열어(resume) 이어 간다 */
function runHunt(ls,o){o=o||{};const out=[];let crashes=0,g=0;
 while(g++<60){const G=charOps(ls).load();if(!G)return {out,crashes,broken:true};if((!G.hunt||G.hunt.done)&&!REC.read(ls).bs)break;
  let res;try{const has=REC.read(ls).bs;res=runBattle(ls,{resume:!!has,bid:o.bid,onFail:o.onFail})}catch(e){if(e instanceof Crash||ls.crashed){crashes++;ls.plan=null;ls.crashed=false;continue}throw e}
  if(ls.crashed){crashes++;ls.plan=null;ls.crashed=false;continue}   // 정리 단계(전투 키 지우기)에서 꺼진 경우: 결과는 다시 열어서 확인
  out.push(res);if(res==='lose')break}
 return {out,crashes}}
const charView=G=>({owned:G.owned.slice(),lv:G.lv,gold:G.gold,exp:G.exp,hp:G.hp,mp:G.mp,kills:G.kills,paid:Object.keys(G.paid).sort(),rec:Object.keys(G.rec).sort(),drops:G.drops.length,hunt:G.hunt&&{at:G.hunt.at,done:G.hunt.done,id:G.hunt.id}});
/* 기준 (끊김 없음) */
const base=mkLs();newChar(base);const bw0=base.writes;const ref=runHunt(base,{bid:'R'});const refG=charView(charOps(base).load());const totalWrites=base.writes-bw0;
check(ref.out.length>=2&&ref.crashes===0,'기준 사냥: 끊김 없이 전투 진행 '+J(ref.out)+' 쓰기 '+totalWrites+'번, 레벨업 '+J(LVUPS)+' 최종 Lv '+refG.lv);
check(base.getItem(REC.BATTLE_KEY)==null,'끝난 전투의 전투 키는 남지 않음');check(LVUPS.length>=1&&refG.lv>=2,'기준 사냥 중 레벨업 발생 (Lv1→'+refG.lv+') — 아래 강제 종료 검사가 레벨업 구간을 포함');check(refG.owned.includes('mage_fireball'),'기준 사냥 중 스킬 획득 (첫 스켈레톤 → 메인 스킬 파이어볼) '+J(refG.owned));console.log('  · 기준 사냥 레벨업 '+J(LVUPS)+' 최종 Lv '+refG.lv+' 경험치 '+refG.exp);

/* ---------- 쓰기마다 강제 종료 → 다시 열어 이어 가기 ---------- */
{const bad=[];let n=0;const t0=Date.now();
 for(let at=1;at<=totalWrites;at++){const ls=mkLs();newChar(ls);const w0=ls.writes;ls.plan={kind:'crash',at:w0+at};const r=runHunt(ls,{bid:'R'});n++;
  const g=charView(charOps(ls).load());const ok=J(g)===J(refG)&&J(r.out)===J(ref.out)&&r.crashes===1;if(!ok)bad.push({at,out:r.out,crashes:r.crashes,g:J(g)===J(refG)?'same':g})}
 check(!bad.length,`강제 종료 ${n}곳 (모든 저장소 쓰기 직전): 다시 열어 이어 간 결과 = 끊김 없는 기준 (골드·경험치·처치·지급 키·회복 키·HP·MP·사냥 진행·전투 결과) `+J(bad.slice(0,3)));
 console.log(`  · 강제 종료 지점 ${n}곳 검사 ${Date.now()-t0}ms`)}
/* 판정 ID 를 지운 채(이전 백업처럼) 다시 반영해도 보상 지급 키·회복 키가 중복을 막는다 + 판정 ID 가 있으면 그 자체로 막는다 */
{const ls=mkLs();newChar(ls);const G=charOps(ls).load();const e={id:'b1:a1',kind:'atk',ch:{hp:50,mp:10,pays:[['h:0:m0',{gold:7,exp:3,drop:null,mon:'slime'}]],record:{res:'win',winKey:'win:h:0',hunt:{mode:'basic',hid:G.hunt.id,at:0}}}};
 const a1=REC.apply(G,'b1',e,cfg),g1=charView(G),a2=REC.apply(G,'b1',e,cfg),g2=charView(G);
 G.jd=null;const a3=REC.apply(G,'b1',e,cfg),g3=charView(G);
 check(a1.applied&&!a2.applied&&J(g1)===J(g2),'같은 판정 ID 두 번: 두 번째는 아무것도 바꾸지 않음');
 check(a3.applied&&g3.gold===g1.gold&&g3.exp===g1.exp&&J(g3.kills)===J(g1.kills)&&g3.hunt.at===g1.hunt.at&&g3.rec.length===g1.rec.length,'판정 기록이 없어도(이전 백업) 지급 키·회복 키·사냥 진행 확인으로 중복 없음');
 check(g1.hunt.at===1,'승리 판정 → 사냥 진행 1번')}

/* ---------- 장애 주입: 단계마다 저장 예외(저장 공간) ---------- */
{const bad=[];let fails=0;
 for(let at=1;at<=totalWrites;at++){const ls=mkLs();newChar(ls);const w0=ls.writes;ls.plan={kind:'quota',at:w0+at};const seen=[];
  let r;try{r=runHunt(ls,{bid:'R',onFail:w=>{fails++;seen.push(w.step+':'+w.why)}})}catch(e){if(e.w){seen.push('write:'+e.w.why);ls.plan=null;r=runHunt(ls,{bid:'R'})}else throw e}
  const g=charView(charOps(ls).load());if(J(g)!==J(refG))bad.push({at,seen,g})}
 check(!bad.length,'쓰기 예외(저장 공간 부족)를 모든 쓰기 지점에 넣어도: 실패는 실패로 돌려주고 다시 시도하면 기준과 같은 결과 (중복·누락 없음) '+J(bad.slice(0,2)));
 check(fails>0,'저장 예외가 판정 반영 단계에서 실패로 보고됨 ('+fails+'번)')}
{// 확인 실패(쓴 값이 다시 읽은 값과 다름): 캐릭터 저장은 실패로, 백업은 쓰지 않음
 const ls=mkLs();newChar(ls);const before=ls.getItem(ST.BACKUP_KEY);const G=charOps(ls).load();G.gold=999;const real=ls.setItem;ls.setItem=(k,v)=>real(k,k===ST.KEY?v.replace('"gold":999','"gold":998'):v);
 const r=ST.saveSafe(ls,G);ls.setItem=real;check(!r.ok&&r.why==='verify'&&ls.getItem(ST.BACKUP_KEY)===before,'저장 확인 실패 → 실패로 보고, 정상 백업은 그대로')}
{// 검증 실패 데이터는 쓰지 않음 (정상 저장·백업 덮지 않음)
 const ls=mkLs();newChar(ls);const m0=ls.getItem(ST.KEY),b0=ls.getItem(ST.BACKUP_KEY);const G=charOps(ls).load();G.gold=-5;const r=ST.saveSafe(ls,G);
 check(!r.ok&&/invalid/.test(r.why)&&ls.getItem(ST.KEY)===m0&&ls.getItem(ST.BACKUP_KEY)===b0,'검증 실패(음수 골드) 저장 거부 → 본 저장·백업 그대로')}

/* ---------- 백업 ---------- */
{const ls=mkLs();newChar(ls);const r=runHunt(ls,{bid:'R'});const good=charView(charOps(ls).load());
 const b=JSON.parse(ls.getItem(ST.BACKUP_KEY));check(b&&b.v===1&&b.sum===ST.hash(b.data)&&b.data===ls.getItem(ST.KEY),'정상 백업 = 마지막 정상 본 저장 (해시 확인)');
 ls.setItem(ST.KEY,'{"v":1,"cls":"mage","gold":"많이"');const l=ST.loadSafe(ls);
 check(l.status==='restored'&&J(charView(l.d))===J(good)&&ls.getItem(ST.CORRUPT_KEY)!=null,'본 저장 JSON 손상 → 백업으로 복원, 손상 원본 보존');
 ls.setItem(ST.KEY,JSON.stringify(Object.assign(JSON.parse(ls.getItem(ST.KEY)),{lv:0})));check(ST.loadSafe(ls).status==='restored','본 저장 값 손상(레벨 0) → 백업 복원');
 const c0=ls.getItem(ST.CORRUPT_KEY);ls.setItem(ST.KEY,'x');ls.setItem(ST.BACKUP_KEY,JSON.stringify(Object.assign(JSON.parse(ls.getItem(ST.BACKUP_KEY)),{sum:'00000000'})));
 const l2=ST.loadSafe(ls);check(l2.status==='broken'&&ls.getItem(ST.KEY)==='x'&&ls.getItem(ST.CORRUPT_KEY)===c0,'본 저장·백업 모두 손상(해시 불일치) → broken, 자동 초기화·덮어쓰기 없음, 처음 보존본 유지');
 const fresh=mkLs();check(ST.loadSafe(fresh).status==='new','새 키가 없는 사용자 → 새 사용자로 정상 진입');
 const old=mkLs({[ST.KEY]:JSON.stringify({v:1,cls:'mage',skills:[],gold:12,exp:3,lv:1,hp:null})});const lo=ST.loadSafe(old);
 check(lo.status==='ok'&&lo.d.gold===12&&lo.d.jd===null&&old.getItem(ST.BACKUP_KEY)==null,'백업 키가 없는 기존 사용자(Phase 27.6 저장) → 정상 진입, 판정 기록 jd 기본값 null 채움')}
{// 백업이 한 판정 늦은 상태(본 저장 손상)에서 전투 기록으로 빠진 판정 반영
 const ls=mkLs();newChar(ls);const G=charOps(ls).load();const bsReal={v:1,battleId:'b9',key:G.hunt.id+':0',ids:['slime'],hunt:{mode:'basic',hid:G.hunt.id,at:0},B:{mons:[],phase:'player'},seq:0,done:[],pend:null};
 const e1={id:'b9:a1',kind:'atk',ch:{hp:40,mp:20,pays:[[G.hunt.id+':0:m0',{gold:9,exp:5,drop:null,mon:'slime'}]],record:{res:'win',winKey:'win:'+G.hunt.id+':0',hunt:{mode:'basic',hid:G.hunt.id,at:0}}}};
 const oldMain=ls.getItem(ST.KEY);REC.apply(G,'b9',e1,cfg);ST.saveSafe(ls,G);REC.settle(bsReal,e1);const want=charView(charOps(ls).load());
 // 백업을 판정 전 값으로 되돌리고 본 저장 손상
 ls.setItem(ST.BACKUP_KEY,JSON.stringify({v:1,at:1,sum:ST.hash(oldMain),data:oldMain}));ls.setItem(ST.KEY,'{broken');
 const l=ST.loadSafe(ls);const rc=REC.reconcile(l.d,bsReal,cfg);
 check(l.status==='restored'&&rc.n===1&&J(charView(l.d))===J(want),'본 저장 손상 + 백업이 한 판정 늦음 → 백업 복원 후 전투 기록(done)으로 빠진 판정 한 번 반영 = 손상 전과 같음');
 const rc2=REC.reconcile(l.d,bsReal,cfg);check(rc2.n===0,'같은 전투 기록을 다시 맞춰도 추가 반영 없음')}

/* ---------- 전투 키 ---------- */
{const ls=mkLs();const bs={v:1,battleId:'b1',key:'k',ids:['slime'],B:{mons:[{uid:'m0',id:'slime',hp:3,maxHp:5}],phase:'player'},done:[],pend:null,_replace:true};
 const w=REC.write(ls,bs,'A');const r=REC.read(ls);check(w.ok&&r.bs&&r.bs.seq===1&&r.bs.owner==='A','전투 키 쓰기·읽기 (순번·주인·해시)');
 const w2=REC.write(ls,Object.assign({},r.bs),'B');check(!w2.ok&&w2.why==='stale','다른 탭(주인 다름)의 쓰기 거부 = stale');
 const w3=REC.write(ls,{v:1,battleId:'b2',key:'k',ids:['slime'],B:{mons:[]},done:[]},'A');check(!w3.ok&&w3.why==='other','다른 전투가 남아 있으면 새 전투가 덮지 않음');
 const raw=ls.getItem(REC.BATTLE_KEY);ls.setItem(REC.BATTLE_KEY,raw.replace('"hp":3','"hp":1'));check(REC.read(ls).why==='sum','전투 키 값 변조 → 해시 불일치로 거부 (복구하지 않음)');
 ls.setItem(REC.BATTLE_KEY,'{nope');check(REC.read(ls).why==='json','전투 키 JSON 손상 → 거부');
 const w4=REC.write(ls,Object.assign({},bs,{_replace:true}),'A');check(w4.ok&&JSON.parse(ls.getItem(REC.CORRUPT_KEY)).raw==='{nope','손상된 전투 키를 새 전투가 덮기 전에 원본 보존');
 ls.setItem(REC.BATTLE_KEY,JSON.stringify({v:2,battleId:'x'}));const rv=REC.read(ls);check(rv.why==='version'&&!REC.write(ls,Object.assign({},bs,{_replace:true}),'A').ok&&JSON.parse(ls.getItem(REC.BATTLE_KEY)).v===2,'알 수 없는 버전(새 버전 앱이 쓴 전투) → 읽지도 덮지도 않음');
 const q=mkLs();q.plan={kind:'quota',at:1};const wq=REC.write(q,Object.assign({},bs,{_replace:true}),'A');check(!wq.ok&&wq.why==='quota'&&q.getItem(REC.BATTLE_KEY)==null,'저장 공간 부족 → 실패 보고, 아무것도 쓰지 않음');
 check(REC.clear(ls,'zz')===false&&ls.getItem(REC.BATTLE_KEY)!=null,'다른 전투 ID 로는 전투 키를 지우지 않음')}
/* ---------- 다중 탭: 같은 판정을 두 탭에서 반영하지 않음 ---------- */
{const ls=mkLs();newChar(ls);const G=charOps(ls).load();const mk=()=>({v:1,battleId:'bm',key:'k',ids:['slime'],B:{mons:[{uid:'m0',id:'slime',hp:3,maxHp:5}],phase:'player'},done:[],pend:null});
 const A=Object.assign(mk(),{_replace:true});REC.write(ls,A,'A');delete A._replace;const Bt=REC.read(ls).bs;
 const wsB=REC.write(ls,Object.assign({},Bt),'B');const wtB=REC.write(ls,Object.assign({},Bt,{_takeover:true}),'B');   // B 가 그냥 쓰면 거부, 다시 열어 이어 할 때(잠금 뒤 넘겨받기)만 주인이 B 로
 check(!wsB.ok&&wsB.why==='stale'&&wtB.ok&&REC.read(ls).bs.owner==='B','다른 탭: 그냥 쓰기는 거부, 이어하기(넘겨받기)로만 주인 변경');
 const e={id:'bm:a1',kind:'atk',ch:{hp:10,mp:5,pays:[['k:m0',{gold:4,exp:1,drop:null,mon:'slime'}]],record:null}};const ops=charOps(ls);
 const ra=REC.commit(ls,A,e,{tab:'A',cfg,load:ops.load,save:ops.save});const g1=charOps(ls).load().gold;
 check(!ra.ok&&ra.why==='stale'&&g1===G.gold,'주인이 바뀐 전투: 옛 탭의 판정은 저장 키에도 캐릭터에도 쓰지 않음 (stale)')}

/* ---------- 전투 상태 저장·복구 ---------- */
{const r=RNG.seeded(3);const B=BT.createBattle({rng:r,cfg,player:{cls:'mage',hp:60,maxHp:60,mp:30,maxMp:40,weaponAtk:1},skills:['mage_missile'],monsters:[{uid:'m0',id:'slime',hp:5,maxHp:5},{uid:'m1',id:'slime',hp:6,maxHp:6}]});
 B.mons[0].hp=0;B.mons[0].dead=true;B.mons[0].counted=true;B.mons[1].frozen=1;B.turn=3;const z=JSON.parse(J(B.snapshot()));
 const B2=BT.createBattle({rng:r,cfg,player:{cls:'mage',hp:60,maxHp:60,mp:40,maxMp:40,weaponAtk:1},skills:['mage_missile'],monsters:[{uid:'m0',id:'slime',hp:5,maxHp:5},{uid:'m1',id:'slime',hp:6,maxHp:6}]});
 const ok=B2.restore(z);check(ok&&B2.mons[0].dead&&B2.mons[0].hp===0&&B2.mons[0].counted&&B2.mons[1].frozen===1&&B2.turn===3&&B2.player.mp===30&&B2.target==='m1','전투 복구: 처치된 몬스터는 처치 상태(부활 없음)·보상 계산 표시·결빙·턴·MP·대상 그대로');
 const z2=JSON.parse(J(z));z2.mons[1].uid='zz';check(!B2.restore(z2),'몬스터 uid 가 다르면 복구 거부');
 const z3=JSON.parse(J(z));z3.phase='weird';check(!B2.restore(z3),'알 수 없는 단계면 복구 거부')}
{// 판정 난수 고정: 같은 전투 ID·턴이면 같은 판정 (새로고침으로 다시 굴릴 수 없음)
 const res=[];for(let k=0;k<2;k++){const G=ST.defaults();ST.chooseClass(G,'mage',cfg);const {B,reseed}=mkBattle(G,null,'bt-fix',{ids:['slime','slime']});B.begin('mage_missile');reseed(REC.atkId('bt-fix',1));res.push(B.playerAttack('mage_missile','fail'))}
 check(J(res[0].hits)===J(res[1].hits)&&res[0].outcome===res[1].outcome,'같은 전투·같은 턴 공격 판정 두 번 계산 = 같은 결과 (불발·약한 공격·피해·크리)')}

/* ---------- 미니게임 세션 저장·복구 ---------- */
{let t=1000;const now=()=>t;const id='mg2:anagram',cf=M.config(id,8,'main');
 const S=M.createSession(id,cf,{now,rules:{lives:2,rounds:3,goal:3}});S.start();t+=500;S.answerCorrect();t+=4000;S.answerWrong();const z=J(S.snapshot());
 const left=S.left();t+=99999;   // 꺼져 있던 시간은 흐르지 않음
 const S2=M.createSession(id,cf,{now,rules:{lives:2,rounds:3,goal:3},restore:JSON.parse(z)});
 check(S2.phase==='play'&&S2.lives===1&&S2.score===1&&S2.correct===1&&S2.wrong===1&&S2.added===S.added&&S2.left()===left,'세션 복구: 단계·생명·점수·정답/오답·추가 시간·남은 시간 그대로 (꺼진 동안 시간 안 흐름) '+J([S2.left(),left]));
 S2.pause('restore');t+=5000;check(S2.left()===left,'복구 뒤 이어서 하기 전(멈춤) 시간 안 흐름');S2.resume('go');t+=1000;check(S2.left()===left-1000,'이어서 하기 → 같은 남은 시간부터');
 let bad=false;try{M.createSession('mg2:pong',cf,{now,restore:JSON.parse(z)})}catch(e){bad=true}check(bad,'다른 게임의 상태로는 복구 거부');
 const S3=M.createSession('mg2:cardmatch',M.config('mg2:cardmatch',8,'main'),{now,rules:{memorizeMs:5000,attempts:4}});S3.start();t+=2000;const z3=JSON.parse(J(S3.snapshot()));
 const S4=M.createSession('mg2:cardmatch',M.config('mg2:cardmatch',8,'main'),{now,rules:{memorizeMs:5000,attempts:4},restore:z3});check(S4.phase==='memorize'&&S4.left()===3000&&S4.attempts===4,'기억 단계 복구: 남은 기억 시간만 (처음부터 다시 보여 주지 않음)')}
/* ---------- Phase 28.7-2 보완: 복구 세션은 생성 순간부터 멈춤 (가상 시계, 화면 준비 지연 0·5·100·500·1000ms) ----------
   화면(mg2-ui)은 세션을 만든 뒤 게임 화면을 그리고 나서 '이어서 하기' 문을 건다. 그 사이 지연이 남은 시간에서 빠지면 안 된다 (손실 0ms, 허용 오차 없음) */
{const DELAYS=[0,5,100,500,1000],rows=[];
 const ui=S=>{if(!S.paused)S.pause('restore')};   // mg2-ui begin() 과 같은 호출 (중복 호출이어도 상태가 바뀌지 않아야 한다)
 for(const D of DELAYS){let t=50000;const now=()=>t;
  // 풀이 단계 (제한 시간 있음 · 생명·점수·라운드·추가 시간)
  {const id='mg2:anagram',cf=M.config(id,8,'main'),ru={lives:2,rounds:3,goal:3};const S=M.createSession(id,cf,{now,rules:ru});S.start();t+=700;S.answerCorrect();t+=2300;S.answerWrong();
   const z=JSON.parse(J(S.snapshot())),want=z.deadLeft;t+=123456;   // 꺼져 있던 시간
   const S2=M.createSession(id,cf,{now,rules:ru,restore:JSON.parse(J(z))});const born=S2.paused,p0=S2.pauses;
   t+=D;const l1=S2.left(),s1=S2.snapshot();ui(S2);const dup=S2.pauses===p0&&S2.paused;t+=4000;const l2=S2.left(),s2=S2.snapshot();
   const keep=['lives','attempts','round','rounds','score','goal','correct','wrong','added','stage','retry','retries','heldLeft','playMs'].every(k=>J(s2[k])===J(z[k]));
   const goOk=S2.resume('go');const l3=S2.left();t+=1000;const l4=S2.left();t+=250;S2.tick();
   rows.push({D,ph:'play',born,dup,loss:[want-l1,want-l2,want-l3],snap:[want-s1.deadLeft,want-s2.deadLeft],keep,go:goOk&&!S2.paused&&l4===want-1000,
    pausedMs:S2.pausedMs===z.pausedMs+D+4000,phase:S2.phase==='play'})}
  // 기억 단계 (기억 남은 시간 · 기억 동안 멈춘 풀이 남은 시간 = 단계 전환 대기)
  {const id='mg2:cardmatch',cf=M.config(id,8,'main'),ru={memorizeMs:5000,attempts:4};const S=M.createSession(id,cf,{now,rules:ru});S.start();t+=1800;
   const z=JSON.parse(J(S.snapshot())),want=z.memLeft;t+=77777;
   const S2=M.createSession(id,cf,{now,rules:ru,restore:JSON.parse(J(z))});const born=S2.paused,p0=S2.pauses;
   t+=D;const l1=S2.left(),s1=S2.snapshot();ui(S2);const dup=S2.pauses===p0&&S2.paused;t+=9000;const l2=S2.left();S2.tick();const stay=S2.phase==='memorize';
   S2.resume('go');const l3=S2.left();t+=want-1;S2.tick();const still=S2.phase==='memorize'&&S2.left()===1;t+=1;S2.tick();
   rows.push({D,ph:'memorize',born,dup,loss:[want-l1,want-l2,want-l3],snap:[want-s1.memLeft],keep:stay&&S2.attempts===4,go:still&&S2.phase==='play',pausedMs:S2.pausedMs===z.pausedMs+D+9000,phase:true})}
  // 기억 → 풀이 전환을 기다리던 풀이 남은 시간 (heldLeft): 기억 단계가 끝나면 저장된 풀이 남은 시간 그대로
  {const id='test:memheld';if(!M.get(id))M.registerFixture(id,{n:'테스트 기억 대기',time:[20,20,20,20]},{gen:()=>({q:{},a:null,sig:null})});
   const cf=M.config(id,8,'main'),ru={memorizeMs:3000,memorizeEach:true,rounds:2};const S=M.createSession(id,cf,{now,rules:ru});S.start();t+=3000;S.tick();t+=6000;S.roundClear();t+=1000;
   const z=JSON.parse(J(S.snapshot()));const S2=M.createSession(id,cf,{now,rules:ru,restore:JSON.parse(J(z))});t+=D;ui(S2);t+=3000;const l1=S2.left();S2.resume('go');t+=z.memLeft;S2.tick();
   rows.push({D,ph:'held',born:S2.pauses===z.pauses+1,dup:true,loss:[z.memLeft-l1,z.heldLeft-S2.left()],snap:[0],keep:z.heldLeft!=null&&z.phase==='memorize',go:S2.phase==='play',pausedMs:true,phase:true})}}
 const bad=k=>rows.filter(r=>!r[k]).map(r=>[r.D,r.ph]);
 check(rows.every(r=>r.born),'복구 세션: 만들어지는 순간부터 멈춤 상태 (기억·풀이·전환 대기) '+J(bad('born')));
 check(rows.every(r=>r.loss.every(x=>x===0)&&r.snap.every(x=>x===0)),'복구 중 시간 손실 0ms: 화면 준비 지연 0·5·100·500·1000ms 모두 이어서 하기 전·직후 남은 시간 = 저장값 (오차 0) '+J(rows.filter(r=>!(r.loss.every(x=>x===0)&&r.snap.every(x=>x===0))).map(r=>[r.D,r.ph,r.loss,r.snap])));
 check(rows.every(r=>r.dup),'화면이 다시 일시정지를 불러도(중복) 멈춤 횟수·시간·상태 그대로 '+J(bad('dup')));
 check(rows.every(r=>r.keep&&r.phase),'멈춘 동안 생명·기회·점수·라운드·추가 시간·전환 대기 시간·진행 시간 그대로, 기억 단계가 저절로 끝나지 않음 '+J(bad('keep')));
 check(rows.every(r=>r.go),'이어서 하기 뒤에는 시간이 정상으로 줄어든다 (풀이 1초 → 1초 감소, 기억 시간 끝 → 풀이 시작) '+J(bad('go')));
 check(rows.every(r=>r.pausedMs),'멈춘 시간 기록 = 저장된 멈춘 시간 + 복구 뒤 멈춘 시간 '+J(bad('pausedMs')));
 // 복구하지 않는 새 게임: 기존과 같다 (멈추지 않고 시작하면 시간이 흐른다), 안내 단계 복구도 멈추지 않는다
 {let t=0;const now=()=>t;const S=M.createSession('mg2:anagram',M.config('mg2:anagram',8,'main'),{now});const a=!S.paused&&S.pauses===0;S.start();t+=1000;
  check(a&&!S.paused&&S.left()===S.limitMs()-1000,'복구 아닌 새 게임: 멈춤 없이 시작, 시간 그대로 흐름');
  const z=JSON.parse(J(M.createSession('mg2:anagram',M.config('mg2:anagram',8,'main'),{now}).snapshot()));const S2=M.createSession('mg2:anagram',M.config('mg2:anagram',8,'main'),{now,restore:z});
  check(S2.phase==='intro'&&!S2.paused&&S2.start()&&!S2.paused,'안내 단계 복구: 멈춤 없이 안내부터 (시작하면 바로 진행)')}}
/* ---------- 방어 게이지 일시정지·복구 ---------- */
{const g=DEF.gaugeFor(3,cfg);const S=DEF.createSession(g,0);const p1=S.posAt(700);S.pause(700);check(S.tick(700+60000)==null&&S.posAt(60700)===p1,'방어 일시정지: 60초 멈춰도 막대 위치 그대로, 시간 초과 없음');
 check(S.press(800)==null&&S.presses===0,'멈춘 동안 누르기 무시');S.resume(60700);check(Math.abs(S.elapsed(60700)-700)<1e-9,'재개: 같은 경과 시간');
 check(!S.pause(60700)||S.resume(60700),'중복 pause/resume 처리');S.pause(60700);S.pause(60800);check(S.pauses===3||S.pauses===2,'중복 pause 무시');S.resume(60900);
 const end=S.t0+g.windowMs;check(S.tick(end-1)==null&&S.tick(end)==='fail'&&S.timeout,'멈춘 시간만큼만 끝이 뒤로 (총 방어 시간 증가 없음)');
 const R=DEF.createSession(g,5000,{elapsed:1234});check(Math.abs(R.elapsed(5000)-1234)<1e-9&&Math.abs(R.posAt(5000)-DEF.pointerPos(1234,g.cps))<1e-9,'방어 복구: 저장한 위치·경과 시간에서 시작 (처음으로 되돌리지 않음)');
 const E=DEF.createSession(g,0);E.press(100);check(!E.pause(200)&&!E.resume(300),'결과가 난 뒤에는 멈춤·재개 없음')}
/* ---------- 물리 실행기 시각 복구 ---------- */
{const S=PH.createStepper({update:()=>{}});S.frame(0);S.frame(500);const t=S.now;const S2=PH.createStepper({update:()=>{}});S2.setTime(t);S2.frame(1000);S2.frame(1016);
 check(Math.abs(S2.now-(t+0.016))<0.02,'물리 실행기: 저장한 게임 시각에서 이어서 (첫 프레임은 기준만)');
 const q=PH.stackState({floors:5,initW:300,speed:300,up:0,growth:0,tol:0.05,starts:[0,1,0,1,0]});q.drop(1.3);const zt=J({tower:q.tower,k:q.k,spawnAt:q.spawnAt});const q2=PH.stackState({floors:5,initW:300,speed:300,up:0,growth:0,tol:0.05,starts:[0,1,0,1,0]});Object.assign(q2,JSON.parse(zt));
 check(Math.abs(q2.top().w-q.top().w)<1e-9&&J(q2.blockAt(2.2))===J(q.blockAt(2.2)),'스택 복구: 다음 블록 너비·위치가 저장 전과 같음 (너비 초기화 없음)')}

/* ---------- Phase 27.7 보완 (최종 검토) ---------- */
// [1] 오래된 전투: 직업·사냥이 바뀐 캐릭터에는 판정을 반영하지 않음. 이 전투의 패배로 사냥이 끝난 경우는 정상 종료
{const mk=()=>{const G=ST.defaults();ST.chooseClass(G,'mage',cfg);G.hunt=HU.createBasic(RNG.seeded(3));G.hunt.id='hA';G.gold=100;G.hp=20;return G};
 const bsOf=(G,entries)=>({v:1,battleId:'bOLD',key:'hA:0',ids:['goblin'],hunt:{mode:'basic',hid:'hA',at:0},cls:'mage',B:{mons:[]},pend:null,done:entries});
 const atk={id:'bOLD:a1',ch:{hp:5,mp:1,pays:[['hA:0:m0',{gold:50,exp:9}]],record:null}};
 const G1=mk();G1.hunt.id='hNEW';const r1=REC.reconcile(G1,bsOf(G1,[atk]),cfg);
 check(!r1.changed&&r1.skip==='hunt'&&G1.gold===100&&G1.hp===20&&!G1.paid['hA:0:m0'],'다른 사냥이 된 캐릭터: 오래된 전투의 HP·MP·보상을 반영하지 않음 '+J(r1));
 const G2=mk();G2.cls=null;ST.chooseClass(G2,'archer',cfg);   /* 테스트 준비: 다른 직업 캐릭터 (28.7-1 보완 뒤 사용자 경로로는 직업을 바꿀 수 없음) */G2.hunt=null;const hp2=G2.hp;const r2=REC.reconcile(G2,bsOf(G2,[atk]),cfg);
 check(!r2.changed&&r2.skip==='cls'&&G2.hp===hp2&&G2.gold===100,'다른 직업이 된 캐릭터: 오래된 전투를 반영하지 않음');
 const G3=mk();const r3=REC.reconcile(G3,bsOf(G3,[atk]),cfg);
 check(r3.changed&&G3.gold===150&&G3.hp===5&&G3.paid['hA:0:m0'],'같은 직업·같은 사냥: 빠진 판정(보상 포함)은 그대로 반영 (누락 없음)');
 const lose={id:'bOLD:m1',ch:{hp:0,record:{res:'lose',hunt:{mode:'basic',hid:'hA'}}}};
 const G4=mk();const b4=bsOf(G4,[atk,lose]);const r4=REC.reconcile(G4,b4,cfg);
 check(r4.n===2&&G4.hunt===null&&REC.belongs(G4,b4)==='hunt'&&REC.endedHere(G4,b4),'이 전투의 패배 판정으로 사냥이 끝남: 반영 후 정상 종료로 구분 (오래된 전투와 다름)');
 const G5=mk();G5.hunt=null;const b5=bsOf(G5,[atk,lose]);
 check(!REC.reconcile(G5,b5,cfg).changed&&!REC.endedHere(G5,b5),'다른 경로로 사냥이 끝난 캐릭터: 패배 판정이 반영 기록에 없으면 오래된 전투로 보고 반영 안 함');
 // 판정 반영 중 다른 창이 직업을 바꿈: commit 이 새 캐릭터에 반영하지 않고 owner 로 멈춤
 const ls=mkLs();const G6=mk();ST.saveSafe(ls,G6);const b6=bsOf(G6,[]);REC.write(ls,Object.assign(b6,{_replace:true}),'T');delete b6._replace;
 const G7=JSON.parse(JSON.stringify(G6));G7.cls=null;ST.chooseClass(G7,'archer',cfg);G7.hunt=null;ST.saveSafe(ls,G7);
 const c6=REC.commit(ls,b6,atk,{tab:'T',cfg,load:()=>ST.loadSafe(ls).d,save:G=>ST.saveSafe(ls,G)});
 check(!c6.ok&&c6.why==='owner'&&ST.loadSafe(ls).d.cls==='archer'&&ST.loadSafe(ls).d.gold===100,'판정 반영 중 다른 창이 직업을 바꿈: 반영하지 않고 멈춤 '+J(c6));
 // 다른 창이 정리한 전투 키를 옛 창이 다시 만들지 않음
 const ls2=mkLs();const b8=bsOf(G6,[]);REC.write(ls2,Object.assign(b8,{_replace:true}),'T');delete b8._replace;REC.clear(ls2,'bOLD');
 const w8=REC.write(ls2,b8,'T');const w9=REC.write(ls2,Object.assign({},b8,{_takeover:true}),'T');
 check(!w8.ok&&w8.why==='gone'&&w9.ok,'다른 창이 정리한 전투: 옛 창 쓰기 거부(gone), 이어 하기 첫 쓰기는 허용')}

// [3] 유효한 JSON 이지만 잘못된 저장: 예외 없이 손상으로 판단 → 백업 복원. 모르는 버전은 되돌리지 않음. 구버전 정상 저장은 호환
{const good=ST.defaults();ST.chooseClass(good,'mage',cfg);good.gold=77;
 const cases={'eq:null':{eq:null},'eq:문자열':{eq:'x'},'eq:배열':{eq:[]},'eq 칸:숫자':{eq:{weapon:5}},'skills:문자열':{skills:'abc'},'skills:숫자':{skills:5},'skills:[숫자]':{skills:[1]},
  'owned:객체':{owned:{}},'bag:문자열':{bag:'x'},'drops:숫자':{drops:1},'paid:배열':{paid:[]},'hunt:숫자':{hunt:3},'jd:문자열':{jd:'x'},'jd.b:숫자':{jd:{b:1,ids:[]}},'jd.ids:문자열':{jd:{b:'b',ids:'x'}},'jd.ids:[숫자]':{jd:{b:'b',ids:[1]}}};
 const bad=[];for(const [name,patch] of Object.entries(cases)){const ls=mkLs();ST.saveSafe(ls,good);const raw=JSON.stringify(Object.assign(JSON.parse(JSON.stringify(good)),patch));ls.setItem(ST.KEY,raw);
  let r;try{r=ST.loadSafe(ls)}catch(e){bad.push([name,'예외 '+e.message]);continue}
  const c=JSON.parse(ls.getItem(ST.CORRUPT_KEY)||'null');if(!(r.status==='restored'&&r.d.gold===77&&c&&c.raw===raw))bad.push([name,r.status,r.why])}
 check(!bad.length,'잘못된 자료형 '+Object.keys(cases).length+'가지 (eq:null·skills·owned·bag·drops·jd 등): 예외 없이 손상 판단 → 원본 보존 + 백업 복원 '+J(bad));
 // 백업이 없을 때: 예외 없이 broken (자동 초기화 없음)
 {const ls=mkLs();ls.setItem(ST.KEY,JSON.stringify(Object.assign({},good,{eq:null})));let r;try{r=ST.loadSafe(ls)}catch(e){r={status:'예외'}}
  check(r.status==='broken'&&ls.getItem(ST.KEY).includes('"eq":null'),'잘못된 자료형 + 백업 없음: 예외 없이 broken, 원본 그대로')}
 // 모르는 버전: 백업(예전 형식)으로 되돌리지 않고, 쓰지도 않음
 {const ls=mkLs();ST.saveSafe(ls,good);const raw=JSON.stringify(Object.assign({},good,{v:2,gold:999}));ls.setItem(ST.KEY,raw);const r=ST.loadSafe(ls);
  check(r.status==='broken'&&r.why==='version'&&ls.getItem(ST.KEY)===raw&&ls.getItem(ST.CORRUPT_KEY)==null,'모르는 저장 버전(v2): 백업으로 되돌리지 않음, 본 저장·보존 키 그대로')}
 // 구버전 정상 저장 (Phase 25: owned·mp·rec·jd·kingdom 없음) 호환
 {const old={v:1,cls:'mage',skills:['mage_missile'],gold:5,exp:3,lv:1,hp:20,eq:{weapon:null},bag:[],drops:[],paid:{},hist:{},kills:{},hunt:null};const ls=mkLs({[ST.KEY]:JSON.stringify(old)});const r=ST.loadSafe(ls);
  check(r.status==='ok'&&r.d.gold===5&&Array.isArray(r.d.owned)&&r.d.jd===null,'구버전 정상 저장(필드 없음): 그대로 불러옴 '+J({s:r.status,why:r.why}))}
 // 손상 원본 보존 실패(저장 공간): 원본을 덮지 않도록 백업으로 되살리지 않음
 {const ls=mkLs();ST.saveSafe(ls,good);ls.setItem(ST.KEY,'{"v":1,"cls":');const real=ls.setItem;ls.setItem=(k,v)=>{if(k===ST.CORRUPT_KEY){const e=new Error('q');e.name='QuotaExceededError';throw e}return real(k,v)};
  const r=ST.loadSafe(ls);ls.setItem=real;check(r.status==='broken'&&r.backupWhy==='preserve'&&ls.getItem(ST.KEY)==='{"v":1,"cls":','손상 원본 보존 실패: 원본 덮지 않음, broken(preserve)으로 알림')}
 // 두 번째 손상: 처음 보존본 유지 + 새 원본도 보존(more)
 {const ls=mkLs();ST.saveSafe(ls,good);ls.setItem(ST.KEY,'A{');ST.loadSafe(ls);ls.setItem(ST.KEY,'B{');ST.loadSafe(ls);const c=JSON.parse(ls.getItem(ST.CORRUPT_KEY));
  check(c.raw==='A{'&&c.more&&c.more.length===1&&c.more[0].raw==='B{','두 번째 손상: 처음 보존본 유지, 새 손상 원본도 보존')}
 // 백업 저장 실패: 본 저장은 성공, 백업 실패를 돌려줌
 {const ls=mkLs();const real=ls.setItem;ls.setItem=(k,v)=>{if(k===ST.BACKUP_KEY){const e=new Error('q');e.name='QuotaExceededError';throw e}return real(k,v)};const r=ST.saveSafe(ls,good);
  check(r.ok&&r.backup===false&&ls.getItem(ST.KEY)===JSON.stringify(good),'백업 저장 실패: 본 저장은 됨, backup:false 로 알림')}}

// [4] 방어 게이지 판정 구간: 화면 폭에 따른 차이 (기존 규칙: 구간이 28px 보다 좁으면 넓힘). 복구는 이 규칙을 그 기기 폭으로 다시 적용한다
//     = 그 기기에서 새로 시작한 전투와 같은 구간. 게이지 폭 600px 이상이면 모든 구간이 같고, 좁은 화면에서는 좁은 구간(회피·대성공)만 넓어진다 (측정값 기록)
{const rows=[];let wide=0;for(let lv=1;lv<=10;lv++){const g=DEF.gaugeFor(lv,cfg);if(!g)continue;const h0=DEF.widenForPx(g,900,g.minPx).half;
  for(const w of [600,430,390,360,300,260]){const h=DEF.widenForPx(g,w,g.minPx).half;for(const k of Object.keys(h0)){const d=(h[k]-h0[k])*200;if(w>=600&&Math.abs(d)>1e-9)wide++;if(d>1e-9)rows.push([lv,w,k,+d.toFixed(2)])}}}
 const mx=rows.reduce((a,r)=>r[3]>a[3]?r:a,[0,0,'',0]);
 check(wide===0&&rows.every(r=>['evade','great'].includes(r[2])&&r[3]>0),'방어 게이지 폭: 600px 이상은 구간 같음, 좁은 화면은 회피·대성공 구간만 넓어짐 (최소 28px 기존 규칙). 최대 차이 '+J(mx)+' (레벨, 게이지 폭, 구간, %p)')}
done('rpg2-battle-recovery');
