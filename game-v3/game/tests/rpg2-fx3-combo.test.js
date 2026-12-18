// 6차: 복합 효과·전투 결함 후보 재현 (코드 검토에서 나온 위험 후보 11종). 합성 효과 팩 — 원본 수치 아님.
// 각 항목은 먼저 재현 여부를 보고(재현되면 고친 뒤 기대 동작), 무한 공격·무한 MP·무한 회복·추가 공격 연쇄·보상 중복이 없는지 본다.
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
const setP=async(L,f)=>L.SAVE.tx('t-p',d=>{f(d.labBattle,d);return {ok:true}});
// 1. MP 할인 뒤 실제 사용 가능 판정: 정가보다 적고 할인가 이상이면 쓸 수 있어야 하고, 할인가만 빠져야 함
{const {L}=await char(pack([G('m','passive','MP 비용 -50%(올림)')]));let v=view(L);const id=main(v);const k=LAB.rebuild(noFx(v.rec)).canUse(id).cost;const kd=Math.ceil(k*.5);
 await setP(L,b=>{b.p0.mp=kd});v=view(L);const u=v.B.canUse(id);check(k>kd&&u.ok&&u.cost===kd,'MP '+kd+' (정가 '+k+', 할인가 '+kd+') → 사용 가능, 비용 '+u.cost);
 const r=await atk(L,'success',main);v=view(L);check(r.ok&&v.B.player.mp===0&&v.B.log[0].mp.spent===kd&&!(v.rec.acts[0].fx3.mpBack>0),'성공 → 할인가만 소모 (남은 MP '+v.B.player.mp+', 환급 중복 없음)');
 await setP(L,b=>{b.p0.mp=kd-1});v=view(L);check(!v.B.canUse(id).ok,'할인가보다 적으면 사용 불가 (MP 0 반복 없음)')}
{const {L}=await char(pack([G('m','passive','MP 비용 -50%(올림)')]));let v=view(L);const id=main(v);const k=LAB.rebuild(noFx(v.rec)).canUse(id).cost,kd=Math.ceil(k*.5);const mp0=v.B.player.mp;
 await atk(L,'fail',main);v=view(L);check(v.B.log[0].mp.spent===Math.ceil(kd/2)&&v.B.player.mp===mp0-Math.ceil(kd/2),'실패 → 할인가의 절반(올림) '+v.B.log[0].mp.spent)}
{const {L}=await char(pack([G('m','passive','MP 비용 -50%(올림)')]));await setP(L,b=>{delete b.fx3.mpv});const r=await atk(L,'success',main);const v=view(L);const o=v.rec.acts[0].fx3,sp=v.B.log[0].mp.spent;
 check(r.ok&&o.mpBack===sp-Math.ceil(sp*.5),'5차 기록(판정 뒤 환급 방식)은 그대로 다시 만들어짐 (환급 '+o.mpBack+')')}
// 2. 무료 발동: 성공 유료 공격만, 실패면 없음, MP 가 늘지 않음
{const fr={id:'f',kind:'mythic',uid:'u-f',slot:'ring',effects:[{type:'freeChance',p:1}]};const P2=Object.assign({},P,{mpFree:Object.assign({},P.mpFree,{chanceCap:1})});
 const {L}=await char({name:'t',groups:[fr],policy:P2,rules:null});const mp0=view(L).B.player.mp;await atk(L,'fail',main);let v=view(L);const o=v.rec.acts[0].fx3;check(!o.free&&v.B.player.mp<mp0,'실패한 공격은 무료 발동 없음 (MP '+mp0+'→'+v.B.player.mp+')');
 await def(L);const mp1=view(L).B.player.mp;await atk(L,'success',sub);v=view(L);check(!v.rec.acts[2].fx3.free,'무료 MP 스킬(보조)은 무료 발동 굴림 없음');
 await def(L);await atk(L,'success',main);v=view(L);check(v.rec.acts[4].fx3.free&&v.B.player.mp===mp1,'성공 유료 공격 → 무료 (MP 그대로 '+v.B.player.mp+', 늘지 않음)')}
// 3. 꺼진 특수의 효과 · 4. 지속 시간·사용 횟수
{const sp=G('s','special','공격력 +30%',{dur:1,cd:2,maxStack:1});const {L}=await char(pack([sp]));await atk(L);let v=view(L);check(v.B.log[0].hits[0].raw===LAB.rebuild(noFx(v.rec)).log[0].hits[0].raw,'꺼진 특수: 공격 가산 없음');
 await def(L);await LAB.act(L,{kind:'fx3',id:'s'},view(L).n,view(L).rec.bid);await atk(L);v=view(L);const raw=v.B.log[2].hits[0].raw,raw0=LAB.rebuild(noFx(v.rec)).log[2].hits[0].raw;check(Math.abs(raw/raw0-1.3)<1e-9,'켠 판정 공격 +30%');
 await def(L);await atk(L);v=view(L);check(v.B.log[4].hits[0].raw===LAB.rebuild(noFx(v.rec)).log[4].hits[0].raw,'지속 1턴 뒤 해제');check((await LAB.act(L,{kind:'fx3',id:'s'},view(L).n,view(L).rec.bid)).ok===false,'재사용 대기 중 사용 불가')}
{const sg={id:'sup:e',kind:'super',effects:X.classifySuper('다음 피격 회피 +100%p 1회').effects,life:{dur:3,cd:0,maxStack:1}};const {L}=await char(pack([sg]));await L.SAVE.tx('t',d=>{d.sg.g=100;return {ok:true}});
 let v=view(L);await LAB.act(L,{kind:'super',mg:'success'},v.n,v.rec.bid);await def(L,'fail');v=view(L);const a=v.rec.acts[1].fx3;await atk(L);await def(L,'fail');v=view(L);const b=v.rec.acts[3].fx3;
 check((v.B.log[1].dmg===0||a.evaded)&&!b.evaded,'횟수 1회 회피: 첫 피격만 ('+(a.evaded?'회피':'피해 0')+'), 두 번째는 그대로')}
// 5. 보호막과 피해 감소 순서: 감소 먼저 → 보호막 → HP (원본 처리 순서와 같음)
{const sp=G('s','special','최대HP 5% 보호막 3턴',{dur:3,cd:5,maxStack:1});sp.effects.push(...F2.classify('상시 받는 피해 -50%').effects);const {L}=await char(pack([sp]));
 await LAB.act(L,{kind:'fx3',id:'s'},view(L).n,view(L).rec.bid);const sh0=view(L).rec.fx3st.shield;await atk(L);await def(L,'fail');const v=view(L);const dmg=v.B.log[1].dmg,o=v.rec.acts[1].fx3;const red=Math.floor(dmg*.5);
 check(o.shieldUsed===Math.min(sh0,red)&&dmg-o.hpBack===red-o.shieldUsed,'엔진 피해 '+dmg+' → 감소 '+red+' → 보호막 '+o.shieldUsed+' → HP '+(dmg-o.hpBack))}
// 6. 치명적 피해: 보호막·회피·마나 보호막으로 살면 패배가 아님 (다시 만들어도 같음)
for(const [nm,g,pre] of [['보호막',G('s','special','최대HP 90% 보호막 3턴',{dur:3,cd:5,maxStack:1}),'fx3'],['회피 1회',{id:'sup:e',kind:'super',effects:X.classifySuper('다음 피격 회피 +100%p 1회').effects,life:{dur:3,cd:0,maxStack:1}},'super'],['마나 보호막',G('m','passive','피격 피해 100%를 MP로 대체(1MP=1피해), 부족분 HP'),null]]){
 const {L,ls,locks}=await char(pack([g]),{lv:20});if(pre==='super')await L.SAVE.tx('t',d=>{d.sg.g=100;return {ok:true}});
 await setP(L,(b)=>{b.p0.hp=1;b.spawn.forEach(m=>{m.atk=[40,40]})});let v=view(L);if(pre==='fx3')await LAB.act(L,{kind:'fx3',id:'s'},v.n,v.rec.bid);
 if(pre==='super'){await LAB.act(L,{kind:'super',mg:'success'},v.n,v.rec.bid)}else await atk(L);await def(L,'fail');v=view(L);const L2=LAB.open({ls,locks});const v2=view(L2);
 const lethal=v.B.log[1].dmg>=1;check(lethal&&v.B.phase==='player'&&v.B.player.hp>0&&!v.rec.end&&v2.B.phase==='player'&&v2.B.player.hp===v.B.player.hp,nm+': 치명적 피해 '+v.B.log[1].dmg+' → 생존 HP '+v.B.player.hp+', 패배 아님 (다시 열어도 같음)')}
{const {L}=await char(pack([G('m','passive','피격 피해 100%를 MP로 대체(1MP=1피해), 부족분 HP')]),{lv:20});await setP(L,(b)=>{b.p0.hp=1;b.p0.mp=0;b.spawn.forEach(m=>{m.atk=[40,40]})});await atk(L);await def(L,'fail');const v=view(L);
 check(v.B.phase==='lose'||v.rec.end==='lose','MP 0 이면 마나 보호막 없음 → 치명적 피해로 패배 (무한 생존 없음)')}
// 7. 피해 감소·회피 뒤 회복이 최대 HP 를 넘지 않음
{const {L}=await char(pack([G('e','passive','받는 피해 -100%')]));await atk(L);await def(L,'fail');const v=view(L);check(v.B.player.hp<=v.B.player.maxHp&&v.B.player.hp===v.rec.p0.hp,'피해 전부 감소 → HP 그대로 (최대 '+v.B.player.maxHp+' 초과 없음)')}
// 8. 추가 피해로 처치: 보상 한 번, 승리, 다시 열어도 중복 없음
{let found=null;for(let t=0;t<40&&!found;t++){const {L,ls,locks}=await char(pack([G('x','passive','성공 공격 100% 확률 총 피해 50% 추가')]),{monHp:6+t%14});const H=6+t%14;
  await setP(L,b=>{b.spawn=b.spawn.slice(0,1)});const v0=view(L);const r=await atk(L);const v=view(L);const o=v.rec.acts[0].fx3;const h=v.B.log[0].hits[0];if(r.ok&&o.extra>0&&h.applied<H&&v.rec.end==='win')found={L,ls,locks,r,v}}
 check(!!found,'추가 피해가 마지막 HP 를 깎는 경우 재현');if(found){const {L,ls,locks,r,v}=found;const d=LAB.read(L);check(r.pays.length===1&&v.rec.end==='win','추가 피해 처치 → 승리·보상 1번 (경험치 '+r.pays[0].exp+')');
  const L2=LAB.open({ls,locks});const v2=view(L2);check(v2.B.phase==='win'&&LAB.read(L2).exp===d.exp&&LAB.read(L2).gold===d.gold,'다시 열어도 승리 그대로, 보상 중복 없음')}}
// 9. 다중 공격: 추가 효과는 스킬당 1번
{const {L}=await char(pack([G('x','passive','성공 공격 100% 확률 총 피해 50% 추가')]),{cls:'archer'});await setP(L,b=>{const m0=b.spawn[0];b.spawn=[0,1,2].map(i=>Object.assign({},m0,{uid:'m'+i}))});
 const r=await atk(L,'success',main);const v=view(L);const o=v.rec.acts[0].fx3;const h=v.B.log[0].hits;const prim=h.filter(x=>x.uid===v.B.log[0].target).reduce((s,x)=>s+(x.applied|0),0)||h[0].applied;
 check(r.ok&&h.length>1&&o.extra<=Math.floor(prim*.5)+1&&!Array.isArray(o.extra),'타격 '+h.length+'번 → 추가 피해 1번 ('+o.extra+')')}
// 10. 판정 기록 재생 = 실제 전투
{const sp=G('s','special','공격력 +10%, 최대HP 10% 보호막 2턴',{dur:2,cd:3,maxStack:1});const {L,ls,locks}=await char(pack([sp,G('x','passive','성공 공격 100% 확률 총 피해 50% 추가'),G('m','passive','MP 비용 -50%(올림)')]));
 const live=[];for(let i=0;i<6;i++){let v=view(L);if(v.rec.end)break;if(i===1)await LAB.act(L,{kind:'fx3',id:'s'},v.n,v.rec.bid);if(view(L).B.phase==='player')await atk(L,i%3?'success':'fail',i%2?main:sub);else await def(L,i%2?'fail':'great');v=view(L);live.push(JSON.stringify([v.B.player.hp,v.B.player.mp,v.B.mons.map(m=>m.hp),v.B.phase]))}
 const L2=LAB.open({ls,locks});const v2=view(L2);const now=JSON.stringify([v2.B.player.hp,v2.B.player.mp,v2.B.mons.map(m=>m.hp),v2.B.phase]);check(now===live[live.length-1],'기록만으로 다시 만든 전투 = 실제 전투 ('+now+')')}
// 11. 효과 묶음 검사: 타입·범위·정책 버전·장착 자격
{const {L}=await char();await L.SAVE.tx('end',d=>{d.labBattle=null;return {ok:true}});const bad=[
  ['타입',pack([{id:'a',kind:'passive',effects:[{type:'atkPct',v:'20'}]}]),'effect'],['범위',pack([{id:'a',kind:'passive',effects:[{type:'chanceExtra',p:150,pct:50}]}]),'range'],
  ['종류',pack([{id:'a',kind:'boss',effects:[]}]),'kind'],['수명',pack([{id:'a',kind:'special',effects:[],life:{dur:-1,cd:0}}]),'life'],
  ['정책 버전',pack([{id:'my:u1:e',kind:'mythic',uid:'u1',slot:'weapon',policyVer:'old',effects:[]}],{rules:{status:'test',ver:'syn-my'}}),'policy-version'],
  ['같은 부위 신화 2개',pack([{id:'my:u1:e',kind:'mythic',uid:'u1',slot:'weapon',effects:[]},{id:'my:u2:e',kind:'mythic',uid:'u2',slot:'weapon',effects:[]}]),'slot'],
  ['정책 상태',Object.assign(pack([]),{policy:Object.assign({},P,{status:'live'})}),'policy']];
 for(const [nm,p,why] of bad){const r=await LAB.setFxPack(L,p);check(!r.ok&&r.why===why,'효과 묶음 '+nm+' 어긋남 → 거부 ('+(r.why||'통과됨')+')')}
 check((await LAB.setFxPack(L,pack([G('a','passive','공격력 +20%')]))).ok,'정상 묶음은 통과')
 /* 회귀: 효과 생성기가 넣는 설명 문자열(event·k 등)은 정상 — 신화 피격 크리 회복(event:'max1') 묶음이 거부되던 결함 */
 check((await LAB.setFxPack(L,pack([{id:'my:u9:e',kind:'mythic',uid:'u9',slot:'ring',effects:[{src:'x',name:'x',type:'critTakenHeal',p:20,pct:50,budget:'passive',event:'max1'}]}]))).ok,'신화 효과 설명 문자열(event) 묶음 통과')}
done('6차 복합 효과·전투 결함 재현')})();
