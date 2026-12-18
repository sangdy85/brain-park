// 5차 상점·물약 추가 안전 검사 (시험 후보 값): 요청 기록 한도 뒤 재전송, 이전 화면 구매, uid 중복, 다른 캐릭터·예전 저장 복원, MP 가득·MP 꺼짐, 골드·지급 불일치, 사냥당 횟수·왕국 초기화
'use strict';
const {check,done}=require('./_util');
const LAB=require('../rpg2/lab.js'),SH=require('../rpg2/lab-shop.js'),ST=require('../rpg2/store.js'),KD=require('../rpg2/lab-kingdom.js'),EG=require('../rpg2/equip-gen.js'),RU=require('../rpg2/rules.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const X=L=>({n:LAB.read(L).labShopN|0});
/* 2026-12-15 물약 최종 밸런스: 물약은 '이긴 전투 뒤 다음 전투 전'만. 시험 설정(기록): 저장에 여러 전투 사냥의 N전 승리 상태를 직접 넣음 */
const gap=L=>L.SAVE.tx('qa-gap',d=>{const id='qa-h-'+(d.labCid||'');if(!d.labHunt||d.labHunt.id!==id){d.labHunt={id,mode:'qa',encounters:[1,2,3,4,5,6].map(()=>({ids:[]})),at:1,done:false};SH.startAttempt(d,id,ST.maxHp(d),ST.maxMp(d,LAB.cfg()))}else d.labHunt.at++;return {ok:true}});
const want=(d,pct,cur,kind)=>{const a=d.labPotAtt;const max=kind==='mp'?ST.maxMp(d,LAB.cfg()):ST.maxHp(d);return Math.min(Math.max(1,Math.floor(max*pct)),max-cur,(kind==='mp'?a.mpCap-a.mpUsed:a.hpCap-a.hpUsed))};

/* 2026-12-15 등급별 물약 상점: 하급 낱개 1개 상품 ID (진열은 캐릭터·진열 번호로 정해짐) */
const H1=(L,k)=>SH.offersFor(LAB.read(L),(k||'hp')+'-t1')[0].id;
async function char(cls){const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});await LAB.newChar(L,cls||'mage');
 await L.SAVE.tx('setup',d=>{d.gold=100000;if(!d.kingdom)d.kingdom=KD.create();d.kingdom.b.hall=1;d.kingdom.b.market=1;return {ok:true}});return {L,ls,locks}}
(async()=>{
// 1. 요청 기록 200개를 넘긴 뒤 가장 오래된 요청을 다시 보냄 → 예전 구현은 다시 반영됨 (재현), 지금은 상태 번호가 달라 거부
{const {L}=await char();const first={n:0};const r0=await LAB.buyBundle(L,H1(L),'old-1',first);await L.SAVE.tx('sell-all',d=>{d.labPotions['hp-t1']=0;return {ok:true}});
 for(let i=0;i<205;i++){await L.SAVE.tx('x',d=>{d.labPotions['hp-t1']=0;return {ok:true}});await LAB.buyBundle(L,H1(L),'fill-'+i,X(L))}
 const d0=LAB.read(L);check(!d0.labShopReq.includes('old-1')&&d0.labShopReq.length===200,'요청 기록은 200개만 (old-1 밀려남)');
 // 예전 구현 재현: 상태 번호 없이 순수 함수로 같은 요청 → 다시 반영됨
 const dd=JSON.parse(JSON.stringify(d0));dd.labShopN=0;const legacy=SH.buyBundle(dd,SH.offersFor(dd,'hp-t1')[0].id,'old-1',{n:0});check(legacy.ok&&!legacy.dup,'재현: 기록에서 밀려난 요청은 번호만 맞으면 다시 반영될 수 있음 → 번호 확인이 필요');
 const g=d0.gold;const r=await LAB.buyBundle(L,H1(L),'old-1',first);check(r0.ok&&r.why==='stale'&&LAB.read(L).gold===g,'오래된 요청 재전송 → stale 거부, 골드 그대로');
 check((await LAB.usePotion(L,'hp-s','fill-3',{n:0})).why==='stale','오래된 사용 요청도 거부');
 check((await LAB.buyBundle(L,H1(L),'no-n')).why==='need-n','상태 번호 없는 요청 거부')}
// 2. 진열 변경 뒤 이전 화면에서 구매
{const {L}=await char();const scr=X(L),pv=LAB.shopStock(L).find(x=>x.slot==='weapon');
 const a=await LAB.buyItem(L,'top','t1',Object.assign(X(L),{item:LAB.shopStock(L).find(x=>x.slot==='top').uid}));
 const g=LAB.read(L).gold,nb=LAB.read(L).bag.length;const b=await LAB.buyItem(L,'weapon','w-old',Object.assign({},scr,{item:pv.uid}));
 check(a.ok&&b.why==='stale'&&LAB.read(L).gold===g&&LAB.read(L).bag.length===nb,'다른 구매 뒤 이전 화면의 구매 → stale 거부 (골드·가방 그대로)');
 // 레벨업으로 진열이 바뀜 (상점 번호는 그대로) → 미리보기 uid 가 달라 거부
 const pv2=LAB.shopStock(L).find(x=>x.slot==='weapon');await L.SAVE.tx('lv',d=>{d.exp=(d.exp|0)+50000;require('../rpg2/growth.js').syncLevel(d,LAB.cfg());return {ok:true}});
 const c=await LAB.buyItem(L,'weapon','w-lv',Object.assign(X(L),{item:pv2.uid}));check(c.why==='stock-changed','레벨업으로 진열이 바뀐 뒤 이전 미리보기로 구매 → stock-changed')}
// 3. 구매 장비 uid 중복: 다른 캐릭터·같은 진열 순번 → 예전 구현은 같은 uid (재현), 지금은 구매 때 무작위
{const A=await char('mage'),B=await char('mage');const pa=LAB.shopStock(A.L).find(x=>x.slot==='ring'),pb=LAB.shopStock(B.L).find(x=>x.slot==='ring');
 check(pa.uid===pb.uid,'재현: 두 캐릭터의 같은 순번 진열 미리보기 uid 가 같음 (예전 구현은 이 uid 로 지급 → 판매 원장 sell:uid 충돌)');
 const ra=await LAB.buyItem(A.L,'ring','ra',Object.assign(X(A.L),{item:pa.uid})),rb=await LAB.buyItem(B.L,'ring','rb',Object.assign(X(B.L),{item:pb.uid}));
 const ia=LAB.read(A.L).bag.find(x=>x.uid===ra.uid),ib=LAB.read(B.L).bag.find(x=>x.uid===rb.uid);
 check(ra.ok&&rb.ok&&ra.uid!==rb.uid&&/^e:shop:/.test(ra.uid)&&EG.checkItem(ia)==null&&EG.checkItem(ib)==null&&JSON.stringify(ia.opts)===JSON.stringify(ib.opts),'구매 uid 는 무작위(e:shop:…), 능력치는 진열 그대로, 장비 검사 통과');
 // 같은 캐릭터 50번 구매: uid 모두 다름
 const s=new Set();for(let i=0;i<50;i++){const r=await LAB.buyItem(A.L,'shoes','bb'+i,X(A.L));if(r.ok)s.add(r.uid)}check(s.size===50,'같은 캐릭터 50번 구매 uid 모두 다름')}
// 4. 예전 저장 복원 뒤 다시 구매: 같은 진열 순번이어도 uid 가 겹치지 않음
{const {L,ls}=await char();const snap=new Map(ls.m);const pv=LAB.shopStock(L).find(x=>x.slot==='gloves');const r1=await LAB.buyItem(L,'gloves','g1',Object.assign(X(L),{item:pv.uid}));
 ls.m.clear();for(const [k,v] of snap)ls.m.set(k,v);const L2=LAB.open({ls,locks:mkLocks()});const pv2=LAB.shopStock(L2).find(x=>x.slot==='gloves');
 const r2=await LAB.buyItem(L2,'gloves','g1b',Object.assign(X(L2),{item:pv2.uid}));check(pv2.uid===pv.uid&&r1.ok&&r2.ok&&r1.uid!==r2.uid,'예전 저장 복원 뒤 같은 진열 재구매 → 다른 uid (판매 원장 충돌 없음)');
 // 복원된 저장에서 예전 요청 ID 재전송: 같은 저장 안의 기록 기준 (복원 전 요청은 복원본에 없음) → 번호가 맞으면 새 구매로 처리됨 (사람이 다시 누른 것과 같음)
 check(LAB.read(L2).labShopReq.includes('g1b')&&!LAB.read(L2).labShopReq.includes('g1'),'복원 저장의 요청 기록은 복원 시점 기준')}
// 5. MP 가득 · MP 꺼짐 상태에서 MP 물약 → 예전 구현은 물약만 사라짐 (재현), 지금은 거부
{const {L}=await char('mage');await L.SAVE.tx('p',d=>{d.labPotions={'mp-s':3,'hp-s':1};d.mp=ST.maxMp(d,LAB.cfg());d.hp=ST.maxHp(d);return {ok:true}});
 const legacy=(()=>{const d=JSON.parse(JSON.stringify(LAB.read(L)));const n0=d.labPotions['mp-s'];const hp=d.hp,mm=ST.maxMp(d,LAB.cfg());ST.heal(d,0,.5,LAB.cfg());return d.mp===mm&&n0===3})();
 check(legacy,'재현 조건: MP 가 가득일 때 회복해도 변화 없음 (예전 구현은 이때 물약을 소비)');
 await gap(L);const r=await LAB.usePotion(L,'mp-s','m1',X(L));check(r.why==='full'&&LAB.read(L).labPotions['mp-s']===3,'MP 가득 → full 거부, 물약 그대로');
 check((await LAB.usePotion(L,'hp-s','h1',X(L))).why==='full','HP 가득 → HP 물약 거부');
 await L.SAVE.tx('lowmp',d=>{d.mp=1;return {ok:true}});const u=await LAB.usePotion(L,'mp-s','m2',X(L));check(u.ok&&LAB.read(L).mp>1&&LAB.read(L).labPotions['mp-s']===2,'MP 부족 → 정상 사용');
 // MP 꺼짐 (최대 MP 없음): 순수 함수로 설정 주입
 const d=JSON.parse(JSON.stringify(LAB.read(L)));const c=JSON.parse(JSON.stringify(LAB.cfg()));c.u.classMp=null;const off=SH.usePotion(d,'mp-s','m3',c,{n:d.labShopN|0});
 check(off.why==='mp-off'&&d.labPotions['mp-s']===2,'MP 꺼짐 → mp-off 거부, 물약 그대로')}
// 6. 골드 차감과 지급 불일치: 저장 쓰기 실패·중간 예외 → 반쪽 반영 없음
{const {L,ls}=await char();const before=JSON.stringify(LAB.read(L));const orig=ls.setItem;ls.setItem=()=>{throw new Error('quota')};
 let threw=false;try{await LAB.buyItem(L,'necklace','nf',X(L))}catch(e){threw=true}try{await LAB.buyBundle(L,H1(L,'mp'),'pf',X(L))}catch(e){threw=true}ls.setItem=orig;
 const L2=LAB.open({ls,locks:mkLocks()});check(JSON.stringify(LAB.read(L2))===before,'쓰기 실패 → 골드·가방·물약·요청 기록 모두 그대로 '+threw);
 // 불변식: 처음 골드 = 지금 골드 + 상점 지출 기록 합
 const g0=LAB.read(L2).gold;for(let i=0;i<5;i++){await LAB.buyBundle(L2,H1(L2),'q'+i,X(L2));await L2.SAVE.tx('z',d=>{d.labPotions['hp-t1']=0;return {ok:true}})}await LAB.buyItem(L2,'hat','qh',X(L2));
 const d=LAB.read(L2);const spent=-(KD.check(d.kingdom)||d.kingdom).log.filter(e=>e.kind==='shop').reduce((a,e)=>a+e.amount,0);check(g0-d.gold===spent&&spent>0,'골드 감소 = 상점 지출 기록 합 ('+spent+')')}
// 7. 사냥당 사용 횟수 제한·왕국 초기화 (상태 번호와 함께)
{const {L}=await char();await L.SAVE.tx('p',d=>{d.labPotions={'hp-m':9};return {ok:true}});await gap(L);const used=[];
 for(let i=0;i<4;i++){await L.SAVE.tx('low',d=>{d.hp=1;return {ok:true}});used.push((await LAB.usePotion(L,'hp-m','k'+i,X(L))).ok||false)}check(used.join()==='true,false,false,false','전투 사이마다 HP 1개 (2026-12-15 정책)');
 await L.SAVE.tx('qa-new',d=>{d.labHunt=null;return {ok:true}});/* 새 시도 (챕터 한도 새로) */await gap(L);await L.SAVE.tx('low',d=>{d.hp=1;return {ok:true}});check((await LAB.usePotion(L,'hp-m','k9',X(L))).ok&&LAB.read(L).labPotionUse===2,'새 시도의 전투 사이 → 다시 1개')}

// 8. (마무리) 캐릭터 식별자 · 옛 저장 복원 뒤 재실행 · 같은 장비 재구매 · 물약 전후 실제 HP/MP · 골드 소비량
{const {L,ls}=await char();const d=LAB.read(L);check(typeof d.labCid==='string'&&d.labCid.length>4,'새 캐릭터 식별자');
 check((await LAB.buyBundle(L,H1(L),'c1',{n:X(L).n,cid:'someone-else'})).why==='other-char','다른 캐릭터 식별자 요청 거부');
 check((await LAB.buyBundle(L,H1(L),'c2',{n:X(L).n,cid:d.labCid})).ok,'같은 캐릭터 식별자 → 구매');
 const snap=new Map(ls.m);const g0=LAB.read(L).gold,p0=(LAB.read(L).labPotions||{})['hp-t1']|0,n0=X(L).n,h1=H1(L);const r1=await LAB.buyBundle(L,h1,'re-1',{n:n0,cid:d.labCid});
 ls.m.clear();for(const [k,v] of snap)ls.m.set(k,v);const L2=LAB.open({ls,locks:mkLocks()});const r2=await LAB.buyBundle(L2,h1,'re-1',{n:n0,cid:d.labCid});const r3=await LAB.buyBundle(L2,h1,'re-1',{n:X(L2).n,cid:d.labCid});const e=LAB.read(L2);
 check(r1.ok&&r2.ok&&(r3.dup||r3.why)&&e.labPotions['hp-t1']===p0+1&&g0-e.gold===5,'옛 저장 복원 뒤 같은 요청: 복원 상태에서 한 번(골드 −5, 물약 +1), 다시 보내면 '+(r3.dup?'중복':r3.why))}
{const {L}=await char();const g0=LAB.read(L).gold;const pv=LAB.shopStock(L).find(x=>x.slot==='weapon');const a=await LAB.buyItem(L,'weapon','w1',Object.assign(X(L),{item:pv.uid}));
 const d1=LAB.read(L);const it=d1.bag.find(x=>x.slot==='weapon');const cost=g0-d1.gold;check(a.ok&&cost>0&&it&&/^e:shop:/.test(it.uid),'장비 사기: 골드 '+cost+' 차감, 무작위 uid');
 const again=await LAB.buyItem(L,'weapon','w1',Object.assign(X(L),{item:pv.uid}));check((again.dup||again.why)&&LAB.read(L).gold===d1.gold,'같은 요청 다시 → '+(again.dup?'중복':again.why)+', 골드 그대로');
 /* 판매·재판매는 원장(IndexedDB) 경로 → 브라우저 검사(rpg2-lab-natural-drop·round4-risks-ui)에서 확인 */
 const pv2=LAB.shopStock(L).find(x=>x.slot==='weapon');const b=await LAB.buyItem(L,'weapon','w2',Object.assign(X(L),{item:pv2.uid}));const it2=LAB.read(L).bag.filter(x=>x.slot==='weapon').find(x=>x.uid!==it.uid);
 check(b.ok&&it2&&it2.uid!==it.uid,'같은 부위 재구매 → 새 uid (충돌 없음)')}
{const {L}=await char();await L.SAVE.tx('lv',d=>{d.exp=require('../rpg2/growth.js').totalExpForLevel(30);require('../rpg2/growth.js').syncLevel(d,LAB.cfg());return {ok:true}});await L.SAVE.tx('p',d=>{d.labPotions={'hp-s':2,'mp-s':2};d.hp=10;d.mp=5;return {ok:true}});await gap(L);const mh=ST.maxHp(LAB.read(L));const w1=want(LAB.read(L),.3,10,'hp'),w2=want(LAB.read(L),.5,5,'mp');
 const r=await LAB.usePotion(L,'hp-s','u1',X(L));const a1=LAB.read(L);check(r.ok&&w1>0&&a1.hp===10+w1&&a1.labPotions['hp-s']===1,'HP 물약 실제 회복 = min(30%, 손실, 챕터 한도): HP 10 → '+a1.hp+' (최대 '+mh+'), 개수 −1');
 const mm=ST.maxMp(a1,LAB.cfg());const r2=await LAB.usePotion(L,'mp-s','u2',X(L));const a2=LAB.read(L);check(r2.ok&&w2>0&&a2.mp===5+w2,'MP 물약 실제 회복 = min(50%, 손실, 챕터 한도 3%): MP 5 → '+a2.mp+' (최대 '+mm+')');
 check(a2.labPotionUse===2,'사용 횟수 2')}
done('5차 상점·물약 추가 안전 검사')})();
