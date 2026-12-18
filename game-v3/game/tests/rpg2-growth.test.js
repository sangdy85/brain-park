// Phase 28.7-1 캐릭터 성장 엔진 — 순수 로직 검사 (Node)
// A. 성장 공식 (경험치표·직업별 HP/MP 200조합 400값·경계값·잘못된 입력·전직 레벨 상수)
// B. 경험치·레벨업 (임계 직전·같음·이월·다중 레벨업·완전 회복·여러 처치·같은 보상 반복·Lv50 상한)
// C(엔진). 판정 순서 (MP 소모 → 보상 → 경험치 → 레벨업 회복 → 승리 10% 회복 상한), 오래된 전투 기록이 새 최대값으로 되돌리지 않음
// D. 레벨업 판정의 저장 쓰기마다 강제 종료·저장 공간 부족 → 다시 열어 반영한 결과 = 끊김 없는 결과
// E. 기존 저장 호환 (Lv1·경험치 50 이상·저장 레벨 유지·백업 복원·손상·미반영 판정·다중 탭)
const {check,done}=require('./_util');
const GR=require('../rpg2/growth.js'),ST=require('../rpg2/store.js'),REC=require('../rpg2/recovery.js'),BT=require('../rpg2/battle.js');
const RU=require('../rpg2/rules.js'),D=require('../rpg2/data.js'),HU=require('../rpg2/hunt.js'),RNG=require('../rpg2/rng.js');
const J=x=>JSON.stringify(x);
RU.setMode('test',{allSkills:true});const cfg=RU.cfg();
const CLS=['mage','archer','sword','tao'];
const SPEC={mage:{hp:[45,850],mp:[50,500]},archer:{hp:[45,900],mp:[30,425]},sword:{hp:[50,1000],mp:[25,400]},tao:{hp:[50,950],mp:[40,475]}};

/* ---------- A. 성장 공식 ---------- */
{// 경험치표: 사용자 확정 검산값
 const T={1:[50,0],2:[61,50],3:[74,111],5:[106,274],10:[221,1014],15:[386,2429],20:[601,4769],25:[866,8284],30:[1181,13224],35:[1546,19839],40:[1961,28379],45:[2426,39094],49:[2834,49400],50:[null,52234]};
 const bad=[];for(const L in T){const [n,t]=T[L];if(GR.expToNext(+L)!==n||GR.totalExpForLevel(+L)!==t)bad.push([L,GR.expToNext(+L),GR.totalExpForLevel(+L)])}
 check(!bad.length,'경험치표 검산값 14개 일치 (다음 필요·누적) '+J(bad));
 // 공식 그대로 Lv1~49 전체
 let acc=0,bad2=[];for(let L=1;L<50;L++){const k=L-1,e=50+10*k+k*k;if(GR.expToNext(L)!==e||GR.totalExpForLevel(L)!==acc)bad2.push(L);acc+=e}
 check(!bad2.length&&GR.totalExpForLevel(50)===acc&&acc===52234,'EXP(L)=50+10(L−1)+(L−1)² 와 누적 Lv1~50 전체 일치, Lv50 누적 52234 '+J(bad2));
 check(GR.expToNext(50)===null,'Lv50 다음 필요 경험치 없음 (MAX)');
 // 직업별 HP/MP: 4직업 × 50레벨 = 200조합, 400값
 let n=0;const bad3=[];
 for(const c of CLS)for(let L=1;L<=50;L++)for(const k of ['hp','mp']){const [a,b]=SPEC[c][k];const want=Math.round(a+(b-a)*Math.pow((L-1)/49,0.8));
  const got=k==='hp'?GR.baseHp(c,L):GR.baseMp(c,L);n++;if(got!==want)bad3.push([c,L,k,got,want])}
 check(n===400&&!bad3.length,`직업별 HP/MP 200조합 ${n}값 = round(시작 + (끝 − 시작) × ((L−1)/49)^0.8) `+J(bad3.slice(0,5)));
 const mono=CLS.every(c=>{for(let L=2;L<=50;L++)if(GR.baseHp(c,L)<GR.baseHp(c,L-1)||GR.baseMp(c,L)<GR.baseMp(c,L-1))return false;return true});
 check(mono,'레벨이 오르면 HP/MP 가 줄지 않음 (4직업)');
 check(CLS.every(c=>GR.baseHp(c,1)===D.CLASSES[c].hp&&GR.baseMp(c,1)===cfg.u.classMp[c]),'Lv1 HP/MP = 기존 직업 기본값 (기존 캐릭터 Lv1 값 그대로)');
 check(CLS.every(c=>GR.baseHp(c,50)===SPEC[c].hp[1]&&GR.baseMp(c,50)===SPEC[c].mp[1]),'Lv50 HP/MP = 확정값 (850/500, 900/425, 1000/400, 950/475)');
 // 경계값
 const B=[[0,1],[49,1],[50,2],[110,2],[111,3],[273,4],[274,5],[52233,49],[52234,50],[52235,50],[9999999,50]];
 check(B.every(([e,l])=>GR.levelFromTotalExp(e)===l),'누적 경험치 경계 49/50/110/111/273/274/52233/52234/그 이상 → 레벨 '+J(B.map(([e])=>GR.levelFromTotalExp(e))));
 const p0=GR.expProgress(0),p49=GR.expProgress(49),p50=GR.expProgress(50),pm=GR.expProgress(52234),pm2=GR.expProgress(60000);
 check(p0.lv===1&&p0.cur===0&&p0.need===50&&p49.cur===49&&p50.lv===2&&p50.cur===0&&p50.need===61,'현재 레벨 경험치 (0→0/50, 49→49/50, 50→Lv2 0/61)');
 check(pm.max&&pm.need===null&&pm.lv===50&&pm.pct===1&&pm2.max&&pm2.total===60000,'Lv50 진행 MAX, 누적은 그대로 보존');
 // 잘못된 입력
 const inv=[GR.levelFromTotalExp(-5),GR.levelFromTotalExp('abc'),GR.levelFromTotalExp(NaN),GR.levelFromTotalExp(null),GR.levelFromTotalExp(undefined),GR.levelFromTotalExp(Infinity),GR.levelFromTotalExp(50.9)];
 check(J(inv)===J([1,1,1,1,1,1,2]),'잘못된 경험치(음수·문자·NaN·null·undefined·무한) → Lv1, 소수는 내림 '+J(inv));
 const lvs=[GR.clampLevel(0),GR.clampLevel(-3),GR.clampLevel(99),GR.clampLevel(2.7),GR.clampLevel('x'),GR.clampLevel(null)];
 check(J(lvs)===J([1,1,50,2,1,1]),'잘못된 레벨 → 1~50 로 정리 '+J(lvs));
 check(GR.baseHp('nope',5)===0&&GR.finalHp(null)===0&&GR.finalHp({cls:null,lv:3})===0&&GR.finalMp({cls:'x',lv:1},cfg)===null&&GR.syncLevel({cls:'x',lv:1,exp:999},cfg)===null,'모르는 직업·직업 없음 → 0/null, 레벨업 없음 (예외 없음)');
 check(GR.expToNext(60)===null&&GR.expToNext(-1)===50&&GR.totalExpForLevel(99)===52234,'범위 밖 레벨 입력도 1~50 기준');
 // 전직 레벨 상수
 check(J(GR.JOB_LEVELS)===J([15,30,45])&&Object.isFrozen(GR.JOB_LEVELS)&&GR.isJobLevel(15)&&GR.isJobLevel(30)&&GR.isJobLevel(45)&&!GR.isJobLevel(14)&&!GR.isJobLevel(50),'전직 가능 레벨 15·30·45 상수 (고정, 기능 없음)');
 check(GR.MAX_LEVEL===50&&GR.maxLevel===50&&GR.FIRST_EXP===50&&Object.isFrozen(GR.STATS),'최대 레벨 50, 첫 레벨업 50, 능력치 표 고정');
 // 마나 꺼진 설정: MP null (기존 동작)
 const off=JSON.parse(JSON.stringify(cfg));off.u=Object.assign({},off.u,{classMp:null});
 check(GR.finalMp({cls:'mage',lv:3,exp:0},off)===null&&GR.finalMp({cls:'mage',lv:3,exp:0},cfg)===GR.baseMp('mage',3),'MP 미정 설정이면 최대 MP null, 확정이면 레벨 기준');
}

/* ---------- B. 경험치·레벨업 ---------- */
const mk=(cls,o)=>{const G=ST.defaults();ST.chooseClass(G,cls||'mage',cfg);return Object.assign(G,o||{})};
{const G=mk('mage');G.hp=10;G.mp=3;
 const r1=GR.gainExp(G,49,cfg);check(r1===null&&G.lv===1&&G.exp===49&&G.hp===10&&G.mp===3,'임계 1 전(49): 레벨업 없음, 회복 없음');
 const r2=GR.gainExp(G,1,cfg);check(r2&&r2.from===1&&r2.to===2&&G.lv===2&&G.exp===50&&G.hp===81&&G.mp===GR.baseMp('mage',2)&&r2.hp[0]===45&&r2.hp[1]===81&&r2.healed,'임계와 같음(50): Lv2, 새 최대 HP 81·MP '+GR.baseMp('mage',2)+' 로 완전 회복 '+J(r2));
 check(ST.maxHp(G)===81&&ST.curMp(G,cfg)===G.mp,'저장 캐릭터 최대 HP/MP = 새 레벨 기준');}
{const G=mk('archer',{exp:48});GR.gainExp(G,5,cfg);const p=GR.expProgress(G.exp,G.lv);check(G.lv===2&&G.exp===53&&p.cur===3&&p.need===61,'초과 경험치 이월 (48+5 → Lv2, 3/61)');}
{const G=mk('sword');G.hp=1;const r=GR.gainExp(G,274,cfg);check(r&&r.from===1&&r.to===5&&G.lv===5&&G.hp===GR.baseHp('sword',5)&&G.mp===GR.baseMp('sword',5),'한 번에 여러 레벨 (0+274 → Lv5, 최종 레벨로 완전 회복)');
 const G2=mk('sword');GR.gainExp(G2,273,cfg);check(G2.lv===4,'273 → Lv4 (1 모자람)');}
{const G=mk('tao');GR.gainExp(G,10,cfg);GR.gainExp(G,20,cfg);const r=GR.gainExp(G,20,cfg);check(r&&r.to===2&&G.exp===50,'여러 처치 누적 (10+20+20 → Lv2)');}
{const G=mk('tao');G.hp=5;const r=GR.gainExp(G,999999,cfg);check(r.to===50&&G.lv===50&&G.exp===999999&&G.hp===950&&G.mp===475,'Lv50 상한 (경험치 999999 → Lv50, 누적 보존, HP 950·MP 475)');
 G.hp=100;const r2=GR.gainExp(G,500,cfg);check(r2===null&&G.lv===50&&G.hp===100&&G.exp===1000499,'Lv50 뒤 경험치: 레벨·회복 없음, 누적만');}
{const G=mk('mage');G.hp=7;const rw={gold:3,exp:50,drop:null,mon:'slime'};
 const a=ST.pay(G,'h1:0:m0',rw,cfg),hp1=G.hp;G.hp=7;const b=ST.pay(G,'h1:0:m0',rw,cfg);
 check(a&&!b&&G.exp===50&&G.lv===2&&G.gold===3&&G.hp===7&&hp1===81,'같은 보상 키 반복: 경험치·레벨업·회복 한 번만');}
{const G=mk('mage');GR.gainExp(G,50,cfg);const r=GR.gainExp(G,0,cfg);const r2=GR.syncLevel(G,cfg);check(r===null&&r2===null&&G.lv===2,'경험치 0·다시 맞추기: 추가 레벨업 없음');}

/* ---------- C(엔진). 판정 순서 ---------- */
{// 공격 판정: MP 소모 반영 → 처치 2마리 보상 → 경험치 → 레벨업(완전 회복) → 승리 10% 회복(상한)
 const G=mk('mage');G.hunt=HU.createBasic(RNG.seeded(1));G.hunt.id='hx';G.exp=40;G.hp=30;G.mp=40;
 const e={id:'b1:a1',kind:'atk',ch:{hp:30,mp:20,pays:[['hx:0:m0',{gold:2,exp:5,mon:'slime'}],['hx:0:m1',{gold:2,exp:6,mon:'slime'}]],record:{res:'win',winKey:'win:hx:0',hunt:{mode:'basic',hid:'hx',at:0}}}};
 const r=REC.apply(G,'b1',e,cfg);
 check(r.applied&&r.lvUp&&r.lvUp.from===1&&r.lvUp.to===2&&G.exp===51&&G.hp===81&&G.mp===GR.baseMp('mage',2)&&r.healed&&G.rec['win:hx:0'],'광역 2마리 처치 → 레벨업 + 승리 회복: HP·MP 새 최대 (넘치지 않음) '+J({hp:G.hp,mp:G.mp}));
 const r2=REC.apply(G,'b1',e,cfg);check(!r2.applied&&G.exp===51&&G.gold===4,'같은 판정 다시: 반영 없음 (경험치·골드 그대로)');}
{// 레벨업 없는 승리: 기존 10% 회복 그대로
 const G=mk('mage');G.hunt=HU.createBasic(RNG.seeded(1));G.hunt.id='hy';G.hp=10;G.mp=10;
 REC.apply(G,'b2',{id:'b2:a1',kind:'atk',ch:{hp:10,mp:10,pays:[['hy:0:m0',{gold:1,exp:1,mon:'slime'}]],record:{res:'win',winKey:'win:hy:0',hunt:{mode:'basic',hid:'hy',at:0}}}},cfg);
 check(G.lv===1&&G.hp===10+Math.round(45*.1)&&G.mp===10+Math.round(50*.1),'레벨업 없는 승리: 기존 10% 회복 (HP '+G.hp+', MP '+G.mp+')');}
{// 일부 처치 (전투 계속): 레벨업 회복 → 다음 몬스터 판정은 그 HP 에서
 const G=mk('archer');G.hunt=HU.createBasic(RNG.seeded(1));G.hunt.id='hz';G.exp=49;G.hp=12;G.mp=30;
 REC.apply(G,'b3',{id:'b3:a1',kind:'atk',ch:{hp:12,mp:24,pays:[['hz:0:m0',{gold:1,exp:1,mon:'slime'}]],record:null}},cfg);
 const mx=ST.maxHp(G);check(G.lv===2&&G.hp===mx&&mx===83,'일부 처치 레벨업: HP 83 완전 회복 (전투 계속)');
 REC.apply(G,'b3',{id:'b3:m1',kind:'mon',ch:{hp:mx-9,record:null}},cfg);check(G.hp===74&&G.lv===2,'레벨업 직후 몬스터 공격: 새 최대 기준 HP 에서 피해');}
{// 전투 엔진: 레벨업 뒤 전투 기록(옛 레벨 스냅샷)으로 복원해도 HP/MP 를 옛 값으로 되돌리지 않는다
 const G=mk('mage');const mons=[HU.spawn('slime',RNG.seeded(3),'m0'),HU.spawn('slime',RNG.seeded(4),'m1')];
 const mkB=G=>BT.createBattle({rng:RNG.seeded(9),cfg,player:{cls:G.cls,lv:G.lv,hp:G.hp,maxHp:ST.maxHp(G),mp:ST.curMp(G,cfg),maxMp:ST.maxMp(G,cfg),weaponAtk:0,def:0},skills:G.skills,owned:ST.owned(G,cfg),monsters:mons.map(m=>Object.assign({},m))});
 G.hp=20;G.mp=8;const B1=mkB(G);const snap=B1.snapshot();
 check(snap.player&&snap.player.lv===1&&snap.player.maxHp===45&&snap.player.maxMp===50,'전투 기록에 레벨·최대 HP/MP 저장');
 GR.gainExp(G,50,cfg);const B2=mkB(G);check(B2.restore(snap)&&B2.player.hp===81&&B2.player.mp===GR.baseMp('mage',2)&&B2.player.maxHp===81,'옛 레벨 전투 기록 복원: 레벨업 회복값 유지 (옛 최대로 되돌아가지 않음)');
 const B3=mkB(G);B3.player.hp=50;const s3=B3.snapshot();const B4=mkB(G);check(B4.restore(s3)&&B4.player.hp===50,'같은 레벨 전투 기록: HP 그대로 복원 (기존 동작)');
 check(J(B4.mons.map(m=>m.hp))===J(B1.mons.map(m=>m.hp)),'몬스터 HP 는 기록 그대로 (부활 없음)');}

/* ---------- D. 레벨업 판정 쓰기마다 강제 종료·저장 공간 부족 ---------- */
class Crash extends Error{}
function mkLs(init){const m=new Map(Object.entries(init||{}));let n=0;const L={plan:null,writes:0,crashed:false,
 tick(){if(L.crashed)throw new Crash('dead');n++;L.writes=n;const p=L.plan;if(p&&p.at===n){if(p.kind==='crash'){L.crashed=true;throw new Crash('dead')}const e=new Error('Quota');e.name='QuotaExceededError';throw e}},
 getItem:k=>m.has(k)?m.get(k):null,setItem(k,v){L.tick();m.set(k,String(v))},removeItem(k){L.tick();m.delete(k)},map:m};return L}
const ops=ls=>({load:()=>{const r=ST.loadSafe(ls);return r.status==='broken'?null:r.d},save:G=>ST.saveSafe(ls,G)});
function scen(ls){const G=mk('mage');G.hunt=HU.createBasic(RNG.seeded(7));G.hunt.id='hD';G.exp=45;G.hp=9;G.mp=50;ST.saveSafe(ls,G);
 const bs={v:1,cls:'mage',battleId:'bD',key:'hD:0',ids:['slime','slime'],hunt:{mode:'basic',hid:'hD',at:0},startedAt:0,seq:0,owner:'A',B:{phase:'monster',turn:1,mons:[],player:{lv:1,hp:9,mp:40}},cur:null,next:null,def:null,pend:null,done:[],_replace:true};
 if(!REC.write(ls,bs,'A').ok)throw new Error('w');delete bs._replace;return bs}
const entry={id:'bD:a1',kind:'atk',ch:{hp:9,mp:40,pays:[['hD:0:m0',{gold:3,exp:5,mon:'slime'}],['hD:0:m1',{gold:3,exp:4,mon:'slime'}]],record:null}};
const view=G=>({lv:G.lv,exp:G.exp,hp:G.hp,mp:G.mp,gold:G.gold,paid:Object.keys(G.paid).sort(),jd:G.jd&&G.jd.ids});
let ref;{const ls=mkLs();const bs=scen(ls);const w=REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)});ref=view(ops(ls).load());
 check(w.ok&&w.lvUp&&w.lvUp.to===2&&ref.lv===2&&ref.exp===54&&ref.hp===81&&ref.mp===GR.baseMp('mage',2),'기준: 판정 하나에 처치 2·경험치 9·레벨업·완전 회복 '+J(ref))}
{const bad=[];let N=0;for(let at=1;at<=6;at++){const ls=mkLs();const bs=scen(ls);const w0=ls.writes;ls.plan={kind:'crash',at:w0+at};let crashed=false;
  try{REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)})}catch(e){if(!(e instanceof Crash))throw e;crashed=true}
  crashed=crashed||ls.crashed;ls.plan=null;ls.crashed=false;if(!crashed)continue;N++;
  // 다시 열기: 캐릭터 불러오기 → 전투 기록 판정 반영 (reconcile) → 저장. 두 번 열어도 같아야 함
  for(let k=0;k<2;k++){const G=ops(ls).load();const r=REC.read(ls);const rc=REC.reconcile(G,r.bs,cfg);if(rc.changed)ST.saveSafe(ls,G)}
  const G=ops(ls).load(),v=view(G);const r=REC.read(ls);
  const ok=r.bs&&r.bs.pend?J(v)===J(ref):(J(v)===J(ref)||(v.lv===1&&v.exp===45&&v.hp===9));   // pend 쓰기 전에 꺼지면 판정 자체가 없음 (전투 화면에서 다시)
  if(!ok)bad.push({at,v})}
 console.log('  · 레벨업 판정 강제 종료 지점 '+N+'곳');check(N>=2&&!bad.length,`레벨업 판정 저장 쓰기 ${N}곳 강제 종료 → 다시 열어 반영 = 기준 (경험치·레벨업·회복 중복 0) `+J(bad))}
{const bad=[];for(let at=1;at<=6;at++){const ls=mkLs();const bs=scen(ls);const w0=ls.writes;ls.plan={kind:'quota',at:w0+at};
  const w=REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)});ls.plan=null;
  if(!w.ok){const G=ops(ls).load();if(G.lv===2&&!G.paid['hD:0:m0'])bad.push({at,why:'lv without pay'});const w2=REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)});if(!w2.ok)bad.push({at,w2})}
  const v=view(ops(ls).load());if(J(v)!==J(ref))bad.push({at,v})}
 check(!bad.length,'레벨업 판정 쓰기마다 저장 공간 부족 → 실패를 알리고, 다시 시도하면 기준과 같음 '+J(bad))}

/* ---------- E. 기존 저장 호환 ---------- */
const save=o=>JSON.stringify(Object.assign({v:1,cls:'mage',skills:['mage_missile'],owned:['mage_missile'],gold:5,exp:3,lv:1,hp:20,mp:10,eq:{weapon:null},bag:[],drops:[],paid:{},hist:{},kills:{},rec:{},hunt:null},o));
{const r=ST.loadSafe(mkLs({[ST.KEY]:save({})}));check(r.status==='ok'&&r.d.lv===1&&r.d.exp===3&&r.d.hp===20&&ST.maxHp(r.d)===45,'Lv1 경험치 3: 그대로 Lv1 (최대 HP 45)');}
{const ls=mkLs({[ST.KEY]:save({exp:120,hp:20,mp:10})});const r=ST.loadSafe(ls);
 check(r.status==='ok'&&r.d.lv===3&&r.d.exp===120&&r.d.hp===20&&r.d.mp===10&&ST.maxHp(r.d)===GR.baseHp('mage',3),'경험치 120 인 기존 Lv1: Lv3 으로 변환, 경험치 보존, 변환 회복 없음 (HP 20 그대로)');
 ST.saveSafe(ls,r.d);const r2=ST.loadSafe(ls);check(r2.d.lv===3&&r2.d.exp===120,'변환 뒤 저장·다시 불러오기 같음 (두 번 변환 없음)');}
{const r=ST.loadSafe(mkLs({[ST.KEY]:save({lv:5,exp:0})}));check(r.d.lv===5&&r.d.exp===0&&ST.maxHp(r.d)===GR.baseHp('mage',5),'저장 레벨이 경험치 레벨보다 높으면 낮추지 않음 (Lv5, 경험치 0)');}

/* ---------- 28.7-1 보완 A-1. Lv.51 이상 저장 보정 (원본 보존 뒤 Lv.50, 회복 없음) ---------- */
const premig=ls=>JSON.parse(ls.getItem(ST.PREMIG_KEY)||'null');
{const ls=mkLs({[ST.KEY]:save({lv:50,exp:60000,hp:30})});const raw=ls.getItem(ST.KEY);const r=ST.loadSafe(ls);
 check(r.status==='ok'&&!r.cap&&r.d.lv===50&&r.d.hp===30&&ls.getItem(ST.KEY)===raw&&premig(ls)===null,'Lv.50 정상 데이터: 보정·보존 없음, 저장 그대로');}
for(const L of [51,60,999999999]){const o={lv:L,exp:1234,gold:777,hp:900,mp:40,kills:{slime:3},paid:{'h:0:m0':1},rec:{'win:h:0':1},skills:['mage_missile'],owned:['mage_missile','mage_fireball'],hunt:{mode:'basic',id:'hK',at:2,encounters:[],done:false},kingdom:{v:0,buildings:[]}};
 const ls=mkLs({[ST.KEY]:save(o)});const raw=ls.getItem(ST.KEY);const r=ST.loadSafe(ls);const pm=premig(ls);const back=JSON.parse(ls.getItem(ST.KEY));
 check(r.status==='ok'&&r.cap&&r.cap.ok&&r.cap.from===L&&r.d.lv===50&&back.lv===50,`Lv.${L} → Lv.50 보정, 보정 결과 저장`);
 check(pm&&pm.items.length===1&&pm.items[0].raw===raw&&pm.items[0].from===L&&pm.items[0].why==='lv-cap','보정 전 원본을 따로 보존 (정상 백업 키와 별개) ');
 check(r.d.exp===1234&&r.d.gold===777&&J(r.d.kills)===J(o.kills)&&J(r.d.paid)===J(o.paid)&&J(r.d.rec)===J(o.rec)&&J(r.d.owned)===J(o.owned)&&r.d.hunt.id==='hK'&&r.d.hunt.at===2,'누적 경험치·골드·스킬·처치·보상·사냥 그대로');
 check(r.d.hp===850&&r.d.mp===40,'HP 는 최대(850)를 넘을 때만 최대로, MP 40 그대로 (무료 회복 없음)');
 const r2=ST.loadSafe(ls);check(!r2.cap&&r2.d.lv===50&&premig(ls).items.length===1,'다시 불러오기: 보정 반복 없음, 보존 1개 그대로');}
{// 보정 결과 쓰기가 실패해도: 원본 보존 1개, 다음에 같은 보정 (보존 중복 없음)
 const m={[ST.KEY]:save({lv:70})};const L={getItem:k=>k in m?m[k]:null,setItem(k,v){if(k===ST.KEY)throw new Error('Quota');m[k]=String(v)},removeItem(k){delete m[k]}};
 const r=ST.loadSafe(L);const r2=ST.loadSafe(L);check(r.d.lv===50&&r.cap.ok&&!r.cap.wrote&&r2.d.lv===50&&JSON.parse(m[ST.PREMIG_KEY]).items.length===1&&JSON.parse(m[ST.KEY]).lv===70,'보정 결과 저장 실패: 화면 값은 Lv.50, 원본 보존 1개, 본 저장은 원본 그대로');}
{// 원본 보존 실패 → 보정하지 않음
 const m={[ST.KEY]:save({lv:60,hp:20})};const raw=m[ST.KEY];const L={getItem:k=>k in m?m[k]:null,setItem(k,v){if(k===ST.PREMIG_KEY)throw new Error('Quota');m[k]=String(v)},removeItem(k){delete m[k]}};
 const r=ST.loadSafe(L);check(r.status==='ok'&&r.cap&&!r.cap.ok&&r.cap.why==='preserve'&&r.d.lv===60&&m[ST.KEY]===raw&&!(ST.PREMIG_KEY in m),'원본 보존 실패: 보정을 강행하지 않음 (저장 그대로, Lv 60 은 능력치만 Lv.50 기준)');
 check(ST.maxHp(r.d)===850&&GR.levelOf(r.d)===50,'보정 못 한 Lv 60: 표시·능력치 레벨은 50 (levelOf)');}
{// 보존 키가 읽을 수 없으면 덮지 않고 보정하지 않음
 const ls=mkLs({[ST.KEY]:save({lv:60}),[ST.PREMIG_KEY]:'{broken'});const r=ST.loadSafe(ls);check(!r.cap.ok&&r.d.lv===60&&ls.getItem(ST.PREMIG_KEY)==='{broken','읽을 수 없는 보존 키: 덮지 않고 보정 보류');}
{// 모르는 미래 버전·손상 JSON 은 보정하지 않음
 const f=mkLs({[ST.KEY]:save({v:2,lv:80})});const rf=ST.loadSafe(f);check(rf.status==='broken'&&rf.why==='version'&&JSON.parse(f.getItem(ST.KEY)).lv===80&&premig(f)===null,'미래 버전 저장(v2, Lv 80): 보정·다운그레이드 없음');
 const c=mkLs({[ST.KEY]:'{"v":1,"lv":80,'});const rc=ST.loadSafe(c);check(rc.status==='broken'&&c.getItem(ST.KEY)==='{"v":1,"lv":80,'&&premig(c)===null,'손상 JSON: 정상 데이터처럼 보정하지 않음');}
{// 백업 복원 + Lv 60 → 복원 뒤 보정 (원본 보존)
 const ls=mkLs();const bk=save({lv:60,exp:5});ls.setItem(ST.BACKUP_KEY,JSON.stringify({v:1,at:1,sum:ST.hash(bk),data:bk}));ls.setItem(ST.KEY,'{broken');
 const r=ST.loadSafe(ls);check(r.status==='restored'&&r.d.lv===50&&r.cap&&r.cap.ok&&premig(ls).items[0].raw===bk&&JSON.parse(ls.getItem(ST.KEY)).lv===50,'백업 복원된 Lv 60: 원본 보존 뒤 Lv.50');}
{// 진행 중 전투 + 미반영 판정 + Lv 60
 const ls=mkLs();const bs=scen(ls);const G0=JSON.parse(ls.getItem(ST.KEY));G0.lv=60;G0.exp=60000;ls.setItem(ST.KEY,JSON.stringify(G0));bs.pend=Object.assign({},entry,{_w:true});REC.write(ls,bs,'A');
 const G=ops(ls).load();const rc=REC.reconcile(G,REC.read(ls).bs,cfg);ST.saveSafe(ls,G);const G2=ops(ls).load();
 check(G.lv===50&&rc.n===1&&G2.lv===50&&G2.exp===60009&&G2.gold===G0.gold+6&&premig(ls).items.length===1,'Lv 60 + 미반영 판정: 보정 뒤 한 번 반영 (레벨 50 유지, 경험치·골드 누적)');}

/* ---------- 28.7-1 보완 A-2. 기본 직업은 처음 한 번만 ---------- */
{const d=ST.defaults();check(ST.chooseClass(d,'sword',cfg)&&d.cls==='sword'&&d.hp===50,'처음 기본 직업 고르기 성공');
 d.hp=7;d.mp=3;d.exp=300;d.lv=5;const snap=J(d);
 check(!ST.chooseClass(d,'mage',cfg)&&J(d)===snap,'다른 기본 직업으로 변경 차단 (저장 그대로)');
 check(!ST.chooseClass(d,'sword',cfg)&&J(d)===snap&&d.hp===7,'같은 직업 다시 고르기: 무료 회복·스킬 초기화 없음');
 check(!ST.chooseClass(d,'nope',cfg)&&!ST.chooseClass(null,'mage',cfg),'잘못된 입력: 변경 없음');}
{// 진행 중 전투를 직업 변경으로 지우지 못함 (저장소 수준: 직업이 바뀌지 않으므로 전투가 그대로 이 캐릭터의 것)
 const ls=mkLs();const bs=scen(ls);const G=ops(ls).load();const ok=ST.chooseClass(G,'archer',cfg);ST.saveSafe(ls,G);const r=REC.read(ls);
 check(!ok&&ops(ls).load().cls==='mage'&&r.bs&&r.bs.battleId==='bD'&&REC.belongs(ops(ls).load(),r.bs)==='','진행 중 전투: 직업 변경 차단, 전투 기록·사냥 그대로');}
{// 다중 탭: 두 창이 직업 없는 캐릭터를 동시에 열고 서로 다른 직업을 고름 → 뒤 창은 저장 전에 다시 읽어 거부 (ui 와 같은 순서)
 const ls=mkLs();ST.saveSafe(ls,ST.defaults());const A=ops(ls).load(),Bt=ops(ls).load();ST.chooseClass(A,'tao',cfg);ST.saveSafe(ls,A);
 const fresh=ops(ls).load();const okB=ST.chooseClass(fresh,'mage',cfg);check(!okB&&ops(ls).load().cls==='tao','다른 창이 먼저 고름: 다시 읽은 뒤 변경 거부 (도사 그대로)');}

/* ---------- 28.7-1 보완 A-3. 구버전 전투 스냅숏 (player.lv 없음) ---------- */
function oldSnapCase(o){const ls=mkLs();const G=mk('mage');G.hunt=HU.createBasic(RNG.seeded(7));G.hunt.id='hO';G.exp=o.exp;G.hp=o.hp;G.mp=o.mp;ST.saveSafe(ls,G);
 const mons=[HU.spawn('slime',RNG.seeded(3),'m0'),HU.spawn('slime',RNG.seeded(4),'m1'),HU.spawn('slime',RNG.seeded(5),'m2')];
 const mkB=G=>BT.createBattle({rng:RNG.seeded(9),cfg,player:{cls:G.cls,lv:G.lv,hp:G.hp,maxHp:ST.maxHp(G),mp:ST.curMp(G,cfg),maxMp:ST.maxMp(G,cfg),weaponAtk:1,def:0},skills:G.skills,owned:ST.owned(G,cfg),monsters:mons.map(m=>Object.assign({},m))});
 const B0=mkB(G);B0.player.hp=o.snapHp;B0.player.mp=o.snapMp;o.kill.forEach(i=>{B0.mons[i].hp=0;B0.mons[i].dead=true});const snap=B0.snapshot();delete snap.player.lv;delete snap.player.maxHp;delete snap.player.maxMp;   // Phase 27.7 형식
 const pays=o.kill.map(i=>[`hO:0:m${i}`,{gold:1,exp:o.expEach,mon:'slime'}]);
 const e={id:'bO:a1',kind:'atk',ch:{hp:o.snapHp,mp:o.snapMp,pays,record:o.win?{res:'win',winKey:'win:hO:0',hunt:{mode:'basic',hid:'hO',at:0}}:null}};
 const bs={v:1,cls:'mage',battleId:'bO',key:'hO:0',ids:['slime','slime','slime'],hunt:{mode:'basic',hid:'hO',at:0},startedAt:0,seq:0,owner:'A',B:snap,cur:null,next:null,def:null,pend:o.pending?Object.assign({},e,{_w:true}):null,done:o.pending?[]:[e],_replace:true};
 REC.write(ls,bs,'A');if(!o.pending){const G1=ops(ls).load();REC.apply(G1,'bO',e,cfg);ST.saveSafe(ls,G1)}   // 이미 본 저장에 반영된 경우
 if(o.backup){const b=ls.getItem(ST.BACKUP_KEY);ls.setItem(ST.KEY,'{broken');}
 const Gr=ops(ls).load();const rb=REC.read(ls).bs;const rc=REC.reconcile(Gr,rb,cfg);if(rc.changed)ST.saveSafe(ls,Gr);const G2=ops(ls).load();
 const B=mkB(G2);const restored=B.restore(rb.B);const naive=B.player.hp;REC.syncPlayer(G2,rb,B,cfg);return {G:G2,B,naive,restored,rc}}
{const r=oldSnapCase({exp:45,hp:12,mp:30,snapHp:12,snapMp:25,kill:[0],expEach:5,pending:true});
 check(r.restored&&r.G.lv===2&&r.G.hp===81&&r.naive===12,'재현: 구버전 스냅숏을 그대로 복원하면 레벨업 회복(81)이 스냅숏 HP 12 로 덮임');
 check(r.B.player.hp===81&&r.B.player.mp===r.G.mp&&r.B.player.maxHp===81&&r.B.player.lv===2,'보완: 반영된 판정 기준 → 전투 HP 81·MP 최대 (캐릭터와 같음)');}
{const r=oldSnapCase({exp:0,hp:30,mp:40,snapHp:30,snapMp:35,kill:[],expEach:0,pending:true});
 check(r.G.lv===1&&r.B.player.hp===30&&r.B.player.mp===35&&r.G.mp===35,'구버전·미반영 보상 없음 (공격만): HP 30·MP 35 그대로 (무조건 회복하지 않음)');}
{const r=oldSnapCase({exp:45,hp:12,mp:30,snapHp:12,snapMp:25,kill:[0],expEach:5,pending:false});
 check(r.rc.n===0&&r.G.lv===2&&r.B.player.hp===81,'레벨업이 이미 본 저장에 반영된 구버전 전투: HP 81 유지');}
{const r=oldSnapCase({exp:45,hp:12,mp:30,snapHp:12,snapMp:25,kill:[0,1],expEach:3,pending:true});
 check(r.G.lv===2&&r.G.exp===51&&r.B.player.hp===81&&r.B.mons.filter(m=>m.dead).length===2&&r.B.mons[2].hp>0,'광역 2마리 처치 + 레벨업 (구버전): HP 81, 처치 2·남은 1 그대로');}
{const r=oldSnapCase({exp:45,hp:12,mp:30,snapHp:12,snapMp:25,kill:[0,1,2],expEach:3,pending:true,win:true});
 check(r.G.lv===2&&r.G.hp===81&&r.G.rec['win:hO:0']&&r.B.player.hp===81,'레벨업 + 승리 회복 동시 (구버전): HP 81 (최대에서 멈춤)');}
{const r=oldSnapCase({exp:45,hp:12,mp:30,snapHp:12,snapMp:25,kill:[0],expEach:5,pending:false,backup:true});
 check(r.G.lv===2&&r.G.hp===81&&r.B.player.hp===81,'본 저장 손상 → 백업 복원 (구버전 전투): HP 81');}
{// 반영 못 한 판정이 남으면 스냅숏 그대로 (캐릭터 기준으로 덮지 않음)
 const G=mk('mage');const bs={battleId:'bP',done:[],pend:{id:'bP:a1'}};const B={player:{hp:5,maxHp:45,mp:3,maxMp:50},manaOn:true};check(!REC.syncPlayer(G,bs,B,cfg)&&B.player.hp===5,'미반영 판정이 남은 전투: 전투 HP 를 캐릭터 값으로 바꾸지 않음');}
{const r=ST.loadSafe(mkLs({[ST.KEY]:save({exp:999999})}));check(r.d.lv===50&&r.d.exp===999999,'경험치 52234 이상: Lv50, 누적 보존');}
{const r=ST.loadSafe(mkLs({[ST.KEY]:save({cls:null,exp:500,skills:[],owned:[]})}));check(r.status==='ok'&&r.d.lv===1&&r.d.exp===500,'직업 없는 저장: 레벨 변환 안 함 (직업 고른 뒤 적용)');}
{for(const [o,w] of [[{exp:-3},'exp'],[{exp:'12'},'exp'],[{lv:0},'lv'],[{lv:2.5},'lv']]){const ls=mkLs({[ST.KEY]:save(o)});const raw=ls.getItem(ST.KEY);const r=ST.loadSafe(ls);
  check(r.status==='broken'&&r.why===w&&ls.getItem(ST.KEY)===raw,'잘못된 '+w+' '+J(o)+': 손상으로 알리고 원본을 지우거나 덮지 않음 (자동 삭제 없음)')}}
{// 백업 복원: 본 저장 손상, 백업은 경험치 120 의 Lv1 → 복원하며 Lv3
 const ls=mkLs();const G=JSON.parse(save({exp:120}));ST.saveSafe(ls,ST.fill(JSON.parse(save({exp:3}))));
 ls.setItem(ST.BACKUP_KEY,JSON.stringify({v:1,at:1,sum:ST.hash(save({exp:120})),data:save({exp:120})}));ls.setItem(ST.KEY,'{broken');
 const r=ST.loadSafe(ls);check(r.status==='restored'&&r.d.lv===3&&r.d.exp===120&&r.d.hp===20,'백업 복원: 경험치로 레벨 변환 (Lv3), 회복 없음 '+J(G.lv));}
{// 미반영 판정이 있는 기존 전투: 다시 열면 한 번만 반영하고 레벨업
 const ls=mkLs();const bs=scen(ls);bs.pend=Object.assign({},entry,{_w:true});REC.write(ls,bs,'A');
 const G=ops(ls).load();const rc=REC.reconcile(G,REC.read(ls).bs,cfg);ST.saveSafe(ls,G);const G2=ops(ls).load();const rc2=REC.reconcile(G2,REC.read(ls).bs,cfg);
 check(rc.n===1&&!rc2.changed&&J(view(G2))===J(ref),'미반영 판정(레벨업 포함) 다시 열기: 한 번만 반영 = 기준');}
{// 다중 탭: 두 탭이 같은 판정을 반영하려 해도 한 번
 const ls=mkLs();const bs=scen(ls);const A=ops(ls).load(),Bt=ops(ls).load();
 REC.apply(A,'bD',entry,cfg);ST.saveSafe(ls,A);const B2=ops(ls).load();const r=REC.apply(B2,'bD',entry,cfg);
 check(!r.applied&&B2.lv===2&&B2.exp===54,'다른 탭이 같은 판정: 이미 반영 → 경험치·레벨업 중복 없음');
 const st=REC.apply(Bt,'bD',entry,cfg);check(st.applied&&Bt.exp===54,'(참고) 탭이 오래된 캐릭터를 들고 있으면 자기 안에서만 계산 — 저장은 전투 잠금·commit 이 막음 (recovery 검사)');}
{// 다른 직업으로 바뀐 캐릭터: 오래된 전투의 경험치를 받지 않음
 const ls=mkLs();const bs=scen(ls);const G=ops(ls).load();G.cls=null;ST.chooseClass(G,'archer',cfg);   /* 테스트 준비: 다른 직업 캐릭터 */G.hunt=null;const rc=REC.reconcile(G,REC.read(ls).bs&&Object.assign(REC.read(ls).bs,{pend:entry}),cfg);
 check(!rc.changed&&rc.skip==='cls'&&G.exp===45&&G.lv===1,'새 직업 캐릭터에 오래된 전투 판정 반영 없음 (경험치·레벨업 0)');}
/* 2026-12-10 rules.js 12~15 확정: rules.js 는 growth.js 를 가리키기만 하고, 실제 값·식은 growth.js 단일 기준 */
{const RUx=require('../rpg2/rules.js'),fs=require('fs');const src=fs.readFileSync(require.resolve('../rpg2/rules.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');   /* 주석 제외한 코드만 */
 const keys={maxLevel:12,expCurve:13,levelStats:14,levelHeal:15};const bad=[];
 for(const m of ['live','test']){RUx.setMode(m);const c=RUx.cfg();for(const [k,n] of Object.entries(keys)){const v=c.u[k];if(!v||v.src!=='growth.js'||RUx.NO[k]!==n)bad.push([m,k,v])}}RUx.setMode('live');
 const fnOk=k=>k.split('/').every(f=>f in GR);
 check(!bad.length&&Object.values(RUx.GROWTH_REF).every(r=>fnOk(r.key)),'rules.js 12~15 확정 (운영·테스트 같음), 출처 growth.js 의 '+Object.values(RUx.GROWTH_REF).map(r=>r.key).join(', ')+' '+JSON.stringify(bad));
 check(!/Math\.pow|\*\*\s*0?\.8|49\)|expToNext\s*\(/.test(src),'rules.js 에 성장 계산식 중복 구현 없음');
 let ok=GR.MAX_LEVEL===50;for(let L=1;L<50;L++)ok=ok&&GR.expToNext(L)===50+10*(L-1)+(L-1)**2;
 for(const cls of Object.keys(GR.STATS))for(let L=1;L<=50;L++)for(const k of ['hp','mp']){const [a,b]=GR.STATS[cls][k],g=((L-1)/49)**.8;ok=ok&&(k==='hp'?GR.baseHp(cls,L):GR.baseMp(cls,L))===Math.round(a+(b-a)*g)}
 const d={cls:'tao',lv:3,exp:GR.totalExpForLevel(5),hp:1,mp:0};const up=GR.syncLevel(d);
 check(ok&&up&&up.to===5&&d.hp===GR.baseHp('tao',5)&&d.mp===GR.baseMp('tao',5),'확정 식 대조: 최대 50, EXP(L), g(L) 4직업 HP·MP Lv1~50, 레벨업 100% 회복');}
done('rpg2-growth');
