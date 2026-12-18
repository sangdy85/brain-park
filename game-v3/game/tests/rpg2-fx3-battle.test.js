// 5차 보완: 효과 엔진(lab-fx2·fx3) ↔ 격리 시험 전투 실제 연결 (Node, 시험 저장). 합성 효과 팩 — 원본 수치 아님.
// 모듈 검사(rpg2-lab-fx3)와 구분: 여기서는 LAB.startBattle·act·rebuild 의 실제 판정·피해·HP·MP 변화를 본다.
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),GR=require('../rpg2/growth.js'),D=require('../rpg2/data.js'),F2=require('../rpg2/lab-fx2.js'),X=require('../rpg2/lab-fx3.js'),FL=require('../rpg2/lab-fxlink.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const V3={version:'syn',policy:{basis:'entry_max_snapshot',passive:{hp:{battle:.1,chapter:.2},mp:{battle:.1,chapter:.2}},total:{hp:{battle:.4,chapter:.7},mp:{battle:.2,chapter:.35}},
 mp_free:{per_skill_roll:1,battle_count:1,chapter_count:2,stacked_chance_cap:.3},mp_discount_cap:.6,no_recovery_on_loss:true,event_based_passive:'maximum_single'}};
const P=X.policyFromV3(V3);const G=(id,kind,text,life)=>({id,kind,effects:F2.classify(text).effects,life});
async function char(pack,o){o=o||{};const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});await LAB.newChar(L,o.cls||'mage');
 await L.SAVE.tx('t-lv',d=>{d.exp=GR.totalExpForLevel(o.lv||10);GR.syncLevel(d,LAB.cfg());d.hp=null;const all=Object.values(D.SKILL).filter(q=>q.cls===d.cls&&['sub','main','power','ult'].includes(q.cat)).map(q=>q.id);d.skills=all.slice();d.owned=all.slice();return {ok:true}});
 if(pack)check((await LAB.setFxPack(L,pack)).ok,'팩 넣기');await LAB.startBattle(L);
 await L.SAVE.tx('t-hp',d=>{d.labBattle.spawn.forEach(m=>{m.hp=m.maxHp=o.monHp||999});return {ok:true}});return {L,ls,locks}}
const view=L=>LAB.battleView(L);
const sub=v=>v.rec.skills.find(s=>D.SKILL[s].cat==='sub');
const main=v=>v.rec.skills.find(s=>D.SKILL[s].cat==='main');
const atk=async(L,mg,pick)=>{const v=view(L);return LAB.act(L,{kind:'atk',skill:(pick||sub)(v),mg:mg||'success'},v.n,v.rec.bid)};
const def=async(L,t)=>{const v=view(L);return LAB.act(L,{kind:'def',tier:t||'fail'},v.n,v.rec.bid)};
const pack=(groups,extra)=>Object.assign({name:'t',groups,policy:P,rules:null},extra||{});
const noFx=rec=>{const r=JSON.parse(JSON.stringify(rec));delete r.fx3;delete r.fx3use;r.acts.forEach(a=>{delete a.fx3});return r};
(async()=>{
// 0. 팩 검사
check(!(await (async()=>{const {L}=await char();return LAB.setFxPack(L,{groups:[]})})()).ok,'정책 없는 팩 거부');
// 1. 회귀: 효과 없는 팩 = 팩 없음 (같은 판정, 같은 피해)
{const {L}=await char(pack([G('e','passive','규칙 없는 문장')]));await atk(L);await def(L);await atk(L);const v=view(L);const B0=LAB.rebuild(noFx(v.rec));
 check(JSON.stringify(v.B.log.map(l=>l.hits?l.hits.map(h=>h.raw):l.dmg))===JSON.stringify(B0.log.map(l=>l.hits?l.hits.map(h=>h.raw):l.dmg)),'효과 없는 팩: 기존 전투와 같은 판정·피해 (회귀)')}
// 2. 패시브 공격 +20% · 보스 대상 · 크리 피해 → 엔진 입력
{const {L}=await char(pack([G('a','passive','공격력 +20%')]));await atk(L);const v=view(L);const raw=v.B.log[0].hits[0].raw,raw0=LAB.rebuild(noFx(v.rec)).log[0].hits[0].raw;
 check(Math.abs(raw/raw0-1.2)<1e-9,'패시브 공격 +20% → 같은 판정 피해 1.2배 ('+raw0+'→'+raw+')')}
// 3. 비활성 특수의 방어 효과 없음 → 켜면 적용 → 지속 끝나면 원상 복구
{const sp=G('s','special','공격력 +10%, 받는 피해 -50%',{dur:2,cd:3,maxStack:1});sp.effects.push(...F2.classify('상시 받는 피해 -50%').effects.map(e=>Object.assign({},e)));sp.effects.splice(1,1);
 const {L}=await char(pack([sp]));await atk(L);let r=await def(L);let v=view(L);const d0=v.B.log[1].dmg,lost0=v.rec.acts[1].fx3.hpBack;check(lost0===0,'꺼진 특수의 피해 감소는 발동 안 함 (돌려받은 HP 0)');
 r=await LAB.act(L,{kind:'fx3',id:'s'},view(L).n,view(L).rec.bid);check(r.ok,'특수 켜기 (판정 번호 그대로)');check((await LAB.act(L,{kind:'fx3',id:'s'},view(L).n,view(L).rec.bid)).why==='active','켜져 있는 동안 다시 사용 불가');
 v=view(L);check(v.B.fx3mods.atkPct===10,'켠 바로 다음 판정부터 공격 +10% (활성 시점 = 사용 시점)');await atk(L);await def(L);v=view(L);const a=v.rec.acts[3].fx3;check(a.hpBack===Math.floor(v.B.log[3].dmg*.5)||a.hpBack===v.B.log[3].dmg-Math.floor(v.B.log[3].dmg*.5),'켠 뒤 받는 피해 -50% (엔진 피해 '+v.B.log[3].dmg+', 돌려받음 '+a.hpBack+')');
 await atk(L);await def(L);await atk(L);v=view(L);check(v.B.fx3mods.atkPct===0&&!X.lifeActive(v.B.fx3life).has('s'),'지속 2턴 뒤 해제 → 공격 가산 0 (원상 복구)')}
// 4. 확률 추가 피해 100% — 실제 몬스터 HP, 재실행·새로고침에 중복 없음, 연쇄 없음
{const {L,ls,locks}=await char(pack([G('x','passive','성공 공격 100% 확률 총 피해 50% 추가')]));const v0=view(L);await atk(L);let v=view(L);const h=v.B.log[0].hits.find(q=>q.uid===v.B.log[0].target)||v.B.log[0].hits[0];const o=v.rec.acts[0].fx3;
 const m=v.B.mons.find(q=>q.uid===o.uid);check(o.extra===Math.floor(h.applied*.5)&&m.hp===999-h.applied-o.extra,'추가 피해 = floor(실제 '+h.applied+'×50%) = '+o.extra+', 몬스터 HP '+m.hp);
 const L2=LAB.open({ls,locks});const v2=view(L2);check(v2.B.mons.find(q=>q.uid===o.uid).hp===m.hp,'새로고침(다른 창) → 같은 HP (추가 피해 한 번)');
 check((await LAB.act(L2,{kind:'atk',skill:sub(v0),mg:'success'},v0.n,v0.rec.bid)).why!=null,'같은 판정 번호 재요청 거부 → 추가 피해 재적용 없음');
 check(v.rec.acts[0].fx3.extraSrc.job===50,'추가 피해는 공격 1회당 1번 (확률 추가 결과로 다시 굴리지 않음)')}
// 5. 보호막(특수): 켜면 보호막, 피해 흡수, 다 쓰면 끝
{const {L}=await char(pack([G('sh','special','최대HP 30% 보호막 3턴',{dur:3,cd:5,maxStack:1})]));const r=await LAB.act(L,{kind:'fx3',id:'sh'},view(L).n,view(L).rec.bid);let v=view(L);const mh=v.rec.p0.maxHp;
 check(r.shield===Math.floor(mh*.3)&&v.rec.fx3st.shield===r.shield,'보호막 = 최대 HP 30% = '+r.shield);await atk(L);await def(L);v=view(L);const o=v.rec.acts[1].fx3;
 check(o.shieldUsed===Math.min(r.shield,v.B.log[1].dmg)&&v.rec.fx3st.shield===r.shield-o.shieldUsed,'피해를 보호막이 먼저 흡수 ('+o.shieldUsed+')')}
// 6. MP 비용 감소 → 실제 MP 환급, 무료 발동
{const {L}=await char(pack([G('m','passive','MP 비용 -50%(올림)')]));const mp0=view(L).B.player.mp;const k=LAB.rebuild(noFx(view(L).rec)).canUse(main(view(L))).cost;const ra=await atk(L,'success',main);const v=view(L);const sp=v.B.log[0].mp.spent,o=v.rec.acts[0].fx3;
 // 6차: 할인은 판정 앞 비용으로 (사용 가능 판정·소모 모두 할인가). 판정 뒤 환급 없음
 check(sp===Math.ceil(k*.5)&&!(o.mpBack>0)&&v.B.player.mp===mp0-sp,'MP 할인: 정가 '+k+' → 할인가 '+sp+' 소모 (실제 MP '+mp0+'→'+v.B.player.mp+')')}
{const fr={id:'f',kind:'mythic',uid:'u-f',slot:'ring',effects:[{type:'freeChance',p:1}]};const P2=Object.assign({},P,{mpFree:Object.assign({},P.mpFree,{chanceCap:1})});const {L}=await char({name:'t',groups:[fr],policy:P2,rules:null});
 const mp0=view(L).B.player.mp;await atk(L,'success',main);let v=view(L);check(v.rec.acts[0].fx3.free&&v.B.player.mp===mp0,'무료 발동 → MP 그대로');await def(L);await atk(L,'success',main);v=view(L);check(!v.rec.acts[2].fx3.free,'전투당 1회 (두 번째 공격은 유료)')}
// 7. 승리 회복 (회복 v3 시험 장부) — 한 번만, 다시 열어도 중복 없음, 기존 승리 회복과 분리
{const {L,ls,locks}=await char(pack([G('w','passive','성공 적중 1회 이상이면 전투 승리 후 최대MP 8% 회복(전투 1회)'),{id:'eq1',kind:'equip',effects:[{type:'winRegen',res:'hp',rollPct:5,budget:'passive'}]}]),{monHp:1});
 await L.SAVE.tx('t-hurt',d=>{d.hp=10;d.labBattle.p0.hp=10;return {ok:true}});const r=await atk(L);const d=LAB.read(L);const st=d.labBattle.fx3win;
 check(r.ok&&d.labBattle.end==='win'&&st&&st.hp===Math.floor(d.labBattle.p0.maxHp*.05)&&st.mp>=0,'승리 → 회복 v3 장부 정산 (HP 5% = '+st.hp+', MP '+st.mp+')');
 const hp1=d.hp;const L2=LAB.open({ls,locks});LAB.battleView(L2);check(LAB.read(L2).hp===hp1&&Object.keys(LAB.read(L2).labFxLg.enc).length===1,'다시 열어도 회복 중복 없음');
 const Lg=LAB.read(L).labFxLg;check(X.ledgerSettle(Lg,d.labBattle.bid,{won:true,cur:{hp:0,mp:0},items:[{src:'z',res:'hp',amount:99,budget:'total'}]},P).replay===true,'같은 전투 id 재정산 → 첫 결과');
 check(Lg.chSnap&&Lg.enc[d.labBattle.bid].snap,'챕터 스냅숏·전투 스냅숏 따로 저장')}
// 8. 패배: 회복 없음
// 9. 초필살기 효과별 지속 (보호막 3턴 · 피해 감소 2턴)
{const sg={id:'sup:t',kind:'super',effects:X.classifySuper('최대HP 10% 보호막 3턴, 받는 피해 -20% 2턴').effects,life:{dur:3,cd:0,maxStack:1}};const {L}=await char(pack([sg]));
 await L.SAVE.tx('t-sg',d=>{d.sg.g=100;return {ok:true}});let v=view(L);const r=await LAB.act(L,{kind:'super',mg:'success'},v.n,v.rec.bid);v=view(L);
 check(r.ok&&v.rec.fx3use.some(u=>u.id==='sup:t'),'초필살기 사용 → 초필살기 효과 켜짐');check(v.rec.fx3st.shield===Math.floor(v.rec.p0.maxHp*.1),'초필살기 보호막 '+v.rec.fx3st.shield);
 await def(L);await atk(L);await def(L);v=view(L);let lv=X.lifeView(v.B.fx3life,[sg])[0].effects.map(e=>e.type).join();check(lv==='shield','2턴 뒤 피해 감소 끝, 보호막 효과 남음 ('+lv+')');
 await atk(L);await def(L);v=view(L);check(!X.lifeActive(v.B.fx3life).has('sup:t'),'3턴 뒤 초필살기 효과 끝')}
// 10. 신화: 저장값 검증 (uid·부위·정책 버전·범위) + 연속 공격 턴당 1회 · 남은 HP 까지
{const MP={version:'syn-my',slots:{weapon:[{id:'e',trigger:'successful_primary_hit',stat:'actual_primary_damage_ratio',value_range:[.4,.4],proc_chance_range:[1,1]}]}};
 const inst={uid:'u1',slot:'weapon',id:'e',value:.4,p:1,policyVer:'syn-my'};check(X.mythicCheck(MP,inst,{uid:'u1',slot:'weapon',grade:'mythic'}).ok,'신화 저장값 검증 통과');
 for(const [bad,why] of [[{value:.5},'value'],[{p:.95},'proc'],[{policyVer:'old'},'policy-version'],[{id:'zz'},'candidate']])check(X.mythicCheck(MP,Object.assign({},inst,bad),{uid:'u1',slot:'weapon',grade:'mythic'}).why===why,'신화 저장값 어긋남 → '+why);
 check(X.mythicCheck(MP,inst,{uid:'u2',slot:'weapon',grade:'mythic'}).why==='uid'&&X.mythicCheck(MP,inst,{uid:'u1',slot:'ring',grade:'mythic'}).why==='slot'&&X.mythicCheck(MP,inst,{uid:'u1',slot:'weapon',grade:'epic'}).why==='grade','장비 uid·부위·등급 대조');
 const {L}=await char(pack([X.mythicGroup(MP,inst,'u1')]),{monHp:60});await atk(L);const v=view(L);const o=v.rec.acts[0].fx3;const h=v.B.log[0].hits[0];
 check(o.extraSrc.mythic===Math.min(Math.floor(h.applied*.4),60-h.applied)||v.B.mons[0].dead,'신화 연속 공격 = min(floor(실제 피해×0.4), 남은 HP) = '+o.extraSrc.mythic)}
// 11. 다중 탭: 같은 판정 번호로 두 창 → 하나만
{const {L,ls,locks}=await char(pack([G('x','passive','성공 공격 100% 확률 총 피해 50% 추가')]));const L2=LAB.open({ls,locks});const v=view(L);
 const [a,b]=await Promise.all([LAB.act(L,{kind:'atk',skill:sub(v),mg:'success'},v.n,v.rec.bid),LAB.act(L2,{kind:'atk',skill:sub(v),mg:'success'},v.n,v.rec.bid)]);check((a.ok?1:0)+(b.ok?1:0)===1&&view(L).rec.acts.length===1,'두 창 같은 판정 → 하나만 (추가 피해 한 번)')}
// 12. 전투 중 팩 교체 거부
{const {L}=await char(pack([]));check((await LAB.setFxPack(L,pack([G('a','passive','공격력 +20%')]))).why==='battle','전투 중 효과 팩 교체 거부 (장착 고정)')}
done('효과 엔진 ↔ 격리 시험 전투 연결')})();
