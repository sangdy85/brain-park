// 물약 상점 (개발 제목 '상점의 함정', 2026-12-15 사용자 확정 → 같은 날 등급별로 개정) — 저장 경로 검사
// 등급(하급~최상급) × 종류(HP·MP) = 판매 물약 8종. 물약마다 낱개 1개(기준 가격) + 묶음 3세트(2~6개 무작위, 같음·비쌈·쌈 하나씩).
// 물약 8종 × 상태 30개 × 상품 4개의 구매 가능 여부와 실제 변화, 레벨 잠금, 진열 결정성·왕국 귀환 새 진열,
// 취소(요청 없음) · 금액 부족 · 두 탭 · 오래된 요청·진열 · 다른 캐릭터 · 저장 실패 · 기존 물약 보존 · 낱개 우회 막힘.
// 구매를 정답·오답으로 판정하지 않는다. 같음·비쌈·쌈 구분은 이 검사 안에서만 계산한다 (앱 자료에는 없음).
'use strict';
const {check,done}=require('./_util');
const fs=require('fs'),path=require('path');
const LAB=require('../rpg2/lab.js'),SH=require('../rpg2/lab-shop.js'),ST=require('../rpg2/store.js'),KD=require('../rpg2/lab-kingdom.js'),GR=require('../rpg2/growth.js');
function mkLs(){const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};
 function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const X=L=>{const d=LAB.read(L);return {n:d.labShopN|0,cid:d.labCid||null}};
let seq=0;const rq=()=>'t'+(++seq);
async function char(gold,pots,lv){const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});await LAB.newChar(L,'mage');
 await L.SAVE.tx('setup',d=>{d.gold=gold;d.labPotions=Object.assign({},pots||{});if(lv){d.lv=lv;d.exp=GR.totalExpForLevel?GR.totalExpForLevel(lv):d.exp}return {ok:true}});return {L,ls,locks}}
const gapTx=(L,id)=>L.SAVE.tx('qa-gap',d=>{d.hp=1;if(!(d.labHunt&&d.labHunt.id===id)){d.labHunt={id,mode:'qa',encounters:[{ids:[]},{ids:[]},{ids:[]},{ids:[]},{ids:[]}],at:1,done:false};SH.startAttempt(d,id,ST.maxHp(d),ST.maxMp(d,LAB.cfg()))}else d.labHunt.at++;return {ok:true}});
const snap=L=>{const d=LAB.read(L);return {gold:d.gold|0,pots:JSON.stringify(d.labPotions||{}),n:d.labShopN|0,req:(d.labShopReq||[]).length}};
const same=(a,b)=>a.gold===b.gold&&a.pots===b.pots&&a.n===b.n&&a.req===b.req;
const role=(o)=>{const p=SH.potionOf(o.potion),b=o.qty*p.price;return o.qty===1?'single':o.gold===b?'same':o.gold>b?'dear':'cheap'};
const offs=(L,pid)=>SH.offersFor(LAB.read(L),pid);
const byRole=(L,pid,r)=>offs(L,pid).find(o=>role(o)===r);
(async()=>{
// 0. 등급표·상품 구조
{const want={'hp-t1':[5,20,1,.02],'hp-t2':[12,15,4,.03],'hp-t3':[25,10,7,.04],'hp-t4':[45,5,10,.05],'mp-t1':[8,20,1,.01],'mp-t2':[18,15,4,.015],'mp-t3':[35,10,7,.02],'mp-t4':[65,5,10,.03]};
 const sale=SH.salePotions();check(sale.length===8&&sale.every(p=>{const w=want[p.id];return w&&p.price===w[0]&&p.hold===w[1]&&p.openLv===w[2]&&(p.kind==='hp'?p.hp:p.mp)===w[3]}),'판매 물약 8종 = 등급표 (가격 5/12/25/45 · 8/18/35/65, 보유 20/15/10/5, 열림 Lv1/4/7/10, 회복률)');
 let okStruct=0,total=0,posCheap=new Set(),changed=0;
 for(let c=0;c<200;c++)for(const p of sale){const d={labCid:'cid'+c,labPotGen:c%3};const os=SH.offersFor(d,p.id);total++;
  const rs=os.map(role);const qs=os.map(o=>o.qty);
  if(os.length===4&&rs[0]==='single'&&os[0].gold===p.price&&rs.slice(1).sort().join()==='cheap,dear,same'&&new Set(qs).size===4&&qs.slice(1).every(q=>q>=2&&q<=Math.min(6,p.hold))&&os.every(o=>Object.keys(o).sort().join()==='gold,id,potion,qty'&&o.potion===p.id))okStruct++;
  posCheap.add(rs.indexOf('cheap'));if(JSON.stringify(SH.offersFor({labCid:'cid'+c,labPotGen:c%3+1},p.id))!==JSON.stringify(os))changed++}
 check(okStruct===total,'물약마다 낱개 1개(기준 가격) + 서로 다른 수량(2~6, 보유 한도 이하) 묶음 3세트 = 같음·비쌈·쌈 하나씩, 상품 자료는 id·potion·qty·gold 뿐 ('+okStruct+'/'+total+')');
 check(posCheap.size===3,'싼 묶음의 진열 위치가 고정되지 않음 (자리 '+[...posCheap].sort()+')');
 check(changed>=total*.9,'진열 번호가 바뀌면 진열이 바뀜 ('+changed+'/'+total+')');
 const d={labCid:'x',labPotGen:2};check(JSON.stringify(SH.offersFor(d,'hp-t1'))===JSON.stringify(SH.offersFor(JSON.parse(JSON.stringify(d)),'hp-t1')),'같은 캐릭터·같은 진열 번호 → 같은 진열 (새로고침·다른 탭에서 같은 상품)');
 check(SH.offersFor(d,'hp-s').length===0&&SH.offersFor(d,'hp-m').length===0&&SH.offersFor(d,'mp-s').length===0,'예전 물약(hp-s·hp-m·mp-s)은 팔지 않음 (보유·사용만)');
 const src=fs.readFileSync(path.join(__dirname,'../rpg2/lab-shop.js'),'utf8')+fs.readFileSync(path.join(__dirname,'../rpg2/lab-ui.js'),'utf8');
 check(!/단가|개당|최저가|절약|추천 상품|정답|이득/.test(src.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'')),'앱 코드(주석 제외)에 단가·개당·최저가·절약·추천 상품·정답·이득 문구 없음');
 check(!/상점의 함정/.test(fs.readFileSync(path.join(__dirname,'../lab/rpg2-lab.html'),'utf8'))&&!/'상점의 함정'[^*]*`/.test(src),'게임 화면에 개발 제목(상점의 함정) 없음')}
// 1. 기본 장면
{const {L}=await char(100,{});const o=offs(L,'hp-t1')[0];const r=await LAB.buyBundle(L,o.id,rq(),X(L));const d=LAB.read(L);
 check(r.ok&&d.gold===95&&d.labPotions['hp-t1']===1,'하급 체력 물약 낱개 1개 → 골드 100→95, 1개 ('+d.gold+')')}
{const {L}=await char(300,{});for(const rl of ['same','dear','cheap']){const o=byRole(L,'mp-t1',rl);const s0=snap(L);const r=await LAB.buyBundle(L,o.id,rq(),X(L));const d=LAB.read(L);
 check(r.ok&&s0.gold-d.gold===o.gold&&d.labPotions['mp-t1']===((JSON.parse(s0.pots)['mp-t1']|0)+o.qty),'하급 마나 물약 묶음('+o.qty+'개 · '+o.gold+'골드) → 총액만큼 골드 감소, 수량만큼 추가')}
 const d=LAB.read(L);check(d.labPotions['mp-t1']===['same','dear','cheap'].reduce((a,rl)=>a+byRole(L,'mp-t1',rl).qty,0),'세 묶음 모두 산 수량 합 정확 ('+d.labPotions['mp-t1']+')')}
{const {L}=await char(1000,{'hp-t1':19});const s0=snap(L);const o=byRole(L,'hp-t1','same');const r=await LAB.buyBundle(L,o.id,rq(),X(L));
 check(!r.ok&&r.why==='carry'&&same(s0,snap(L)),'하급 체력 물약 19/20 → '+o.qty+'개 묶음 거부 (carry), 변화 없음 (나눠 사지 않음)');
 const r2=await LAB.buyBundle(L,offs(L,'hp-t1')[0].id,rq(),X(L));check(r2.ok&&LAB.read(L).labPotions['hp-t1']===20,'같은 상태에서 낱개 1개는 가능 → 20/20')}
{const {L}=await char(1000,{});const s0=snap(L);const r=await LAB.buyBundle(L,offs(L,'hp-t2')[0].id,rq(),X(L));
 check(r.why==='lock'&&r.lv===4&&same(s0,snap(L)),'레벨 1 → 중급 물약 잠김 (lock, Lv4), 변화 없음');
 await L.SAVE.tx('lv',d=>{d.lv=4;d.exp=Math.max(d.exp|0,0);return {ok:true}});const lv=GR.levelOf(LAB.read(L));
 const r2=await LAB.buyBundle(L,offs(L,'hp-t2')[0].id,rq(),X(L));const r3=await LAB.buyBundle(L,offs(L,'hp-t3')[0].id,rq(),X(L));
 check(lv===4&&r2.ok&&r3.why==='lock'&&r3.lv===7,'레벨 4 → 중급 열림, 상급은 Lv7 까지 잠김 (lv '+lv+')')}
{const {L}=await char(500,{});const o=byRole(L,'hp-t1','cheap');const ex=X(L),id='dbl';const [a,b]=await Promise.all([LAB.buyBundle(L,o.id,id,ex),LAB.buyBundle(L,o.id,id,ex)]);const d=LAB.read(L);
 check(a.ok&&b.ok&&!!b.dup&&d.gold===500-o.gold&&d.labPotions['hp-t1']===o.qty,'같은 구매 확정 두 번 → 한 건만 (dup)');
 const c=await LAB.buyBundle(L,o.id,'dbl-2',ex);check(c.why==='stale'&&LAB.read(L).gold===500-o.gold,'같은 화면의 두 번째 확정(새 요청 ID)도 상점 번호가 달라 거부')}
// 진열 바뀜: 왕국 귀환 → 새 진열, 이전 진열 상품 요청 거부
{const {L}=await char(500,{});const old=offs(L,'hp-t1');const g0=LAB.read(L).labPotGen|0;await LAB.kingdom(L);const d=LAB.read(L);const now=SH.offersFor(d,'hp-t1');
 check((d.labPotGen|0)===g0+1&&JSON.stringify(now)!==JSON.stringify(old),'왕국 귀환 → 진열 번호 '+g0+'→'+(d.labPotGen|0)+', 새 진열');
 const s0=snap(L);const r=await LAB.buyBundle(L,old[1].id,rq(),X(L));check(r.why==='stock-changed'&&same(s0,snap(L)),'이전 진열의 상품 요청 → stock-changed, 변화 없음')}
// 기존 물약 보존·사용
{const {L,ls}=await char(100,{'hp-s':2,'hp-m':3});await gapTx(L,'g1');const mh=ST.maxHp(LAB.read(L));
 const u=await LAB.usePotion(L,'hp-m',rq(),X(L));const d1=LAB.read(L);const want=Math.min(Math.max(1,Math.floor(mh*.6)),mh-1,Math.floor(mh*.05));
 check(u.ok&&d1.labPotions['hp-m']===2&&d1.labPotions['hp-s']===2&&u.hp[1]===1+want,'예전 hp-m 사용 가능 (챕터 한도 5% 안: '+(u.hp&&u.hp.join('→'))+')');
 const main=ls.getItem('bp2lab:brainpark-rpg2-v1');ls.setItem('bp2lab:brainpark-rpg2-v1',main.slice(0,main.length>>1));const L3=LAB.open({ls,locks:mkLocks()});const d3=LAB.read(L3);
 check(d3&&d3.labPotions&&d3.labPotions['hp-m']>=2&&d3.labPotions['hp-s']===2,'본 저장 손상 → 백업 복구 뒤에도 예전 물약 그대로 ('+JSON.stringify(d3&&d3.labPotions)+')');
 const r=await LAB.buyBundle(L3,offs(L3,'hp-t1')[0].id,rq(),X(L3));const d4=LAB.read(L3);check(r.ok&&d4.labPotions['hp-t1']===1&&d4.labPotions['hp-s']===2&&d4.labPotions['hp-m']===d3.labPotions['hp-m'],'새 물약은 따로 쌓임 (예전 물약과 합치지 않음)');
 await gapTx(L3,'g3');await LAB.usePotion(L3,'hp-t1',rq(),X(L3));const u2=await LAB.usePotion(L3,'hp-m',rq(),X(L3));check(u2.why==='used','등급이 달라도 같은 전투 사이에 체력 물약은 1개 (used)')}
// 2. 물약 8종 × 상태 30개 × 상품 4개
const STATES=[];for(const gk of ['0','p-1','p','3p','6p','big'])for(const hk of ['0','h-6','h-2','h-1','h'])STATES.push({gk,hk});
const matrix={};let cells=0,okCells=0;const LV=10;
for(const p of SH.salePotions()){matrix[p.id]=[];const base={labCid:'mtx',labPotGen:0};const os=SH.offersFor(base,p.id);
 for(const st of STATES){const gold={'0':0,'p-1':p.price-1,'p':p.price,'3p':3*p.price,'6p':6*p.price,'big':99999}[st.gk];const have=Math.max(0,{'0':0,'h-6':p.hold-6,'h-2':p.hold-2,'h-1':p.hold-1,'h':p.hold}[st.hk]);
  for(const o of os){const d={cls:'mage',lv:LV,gold,labPotions:{[p.id]:have},labShopN:0,labShopReq:[],labCid:'mtx',labPotGen:0,kingdom:KD.create()};
   const expect=have+o.qty>p.hold?'carry':gold<o.gold?'gold':'ok';const can=SH.canBuyBundle(d,o.id);const got=can.ok?'ok':can.why;const before=JSON.stringify(d);
   const r=SH.buyBundle(d,o.id,'m'+cells,{n:0,cid:'mtx'});const after=r.ok?d.gold===gold-o.gold&&d.labPotions[p.id]===have+o.qty&&d.labShopN===1&&d.labShopReq.length===1:JSON.stringify(d)===before;
   cells++;if(got===expect&&(r.ok?'ok':r.why)===expect&&after)okCells++;else console.log('   불일치',p.id,JSON.stringify(st),o.qty+'/'+o.gold,expect,got,r.why);
   matrix[p.id].push({gold,have,qty:o.qty,total:o.gold,result:expect})}}}
check(cells===960&&okCells===960,'물약 8종 × 상태 30개 × 상품 4개 = '+cells+'칸: 판단·실제 변화 일치 '+okCells);
check(Object.values(matrix).every(m=>['ok','gold','carry'].every(k=>m.some(x=>x.result===k))),'모든 물약 표에 가능·골드 부족·보유 한도 경우가 섞여 있음');
{let lockOk=0,n=0;for(const p of SH.salePotions())for(const lv of [1,3,4,6,7,9,10]){const d={cls:'mage',lv,gold:99999,labPotions:{},labShopN:0,labShopReq:[],labCid:'mtx',labPotGen:0,kingdom:KD.create()};const o=SH.offersFor(d,p.id)[0];
  const r=SH.canBuyBundle(d,o.id);n++;if((lv>=p.openLv)===r.ok&&(r.ok||r.why==='lock'))lockOk++}check(lockOk===n,'레벨 1·3·4·6·7·9·10 × 8종: 열림 레벨 이상만 구매 ('+lockOk+'/'+n+')')}
// 3. 금액 부족 · 오래된 요청 · 다른 캐릭터 · 두 탭 · 저장 실패 · 낱개 우회
{const {L}=await char(4,{});const s0=snap(L);const r=await LAB.buyBundle(L,offs(L,'hp-t1')[0].id,rq(),X(L));check(r.why==='gold'&&same(s0,snap(L)),'골드 4 → 낱개(5) 거부, 변화 없음 (다른 상품을 대신 사지 않음)')}
{const {L}=await char(500,{});const old=X(L);await LAB.buyBundle(L,offs(L,'hp-t1')[0].id,rq(),X(L));const s0=snap(L);const r=await LAB.buyBundle(L,offs(L,'hp-t1')[1].id,rq(),old);
 check(r.why==='stale'&&same(s0,snap(L)),'오래된 화면 번호로 보낸 구매 → stale, 변화 없음');
 const r2=await LAB.buyBundle(L,offs(L,'hp-t1')[1].id,rq(),{cid:old.cid});check(r2.why==='need-n'&&same(s0,snap(L)),'상태 번호 없는 요청 거부')}
{const A=await char(500,{}),B=await char(500,{});const exA=X(A.L);const r=await LAB.buyBundle(B.L,offs(B.L,'hp-t1')[0].id,rq(),Object.assign({},X(B.L),{cid:exA.cid}));
 check(r.why==='other-char'&&LAB.read(B.L).gold===500,'다른 캐릭터 화면의 요청 → other-char, 변화 없음');
 const r2=await LAB.buyBundle(B.L,offs(A.L,'hp-t1')[1].id,rq(),X(B.L));const sameStock=JSON.stringify(offs(A.L,'hp-t1'))===JSON.stringify(offs(B.L,'hp-t1'));
 check(sameStock?r2.ok:(r2.ok||r2.why==='offer'),'다른 캐릭터 진열의 상품 ID 는 자기 진열에 같은 상품이 있을 때만 (진열 '+(sameStock?'같음':'다름')+', '+(r2.ok?'ok':r2.why)+')')}
{const ls=mkLs(),locks=mkLocks();const L1=LAB.open({ls,locks});await LAB.newChar(L1,'mage');await L1.SAVE.tx('g',d=>{d.gold=500;d.labPotions={};return {ok:true}});
 const L2=LAB.open({ls,locks});const e1=X(L1),e2=X(L2);const o1=offs(L1,'hp-t1')[1],o2=offs(L2,'hp-t1')[2];const [a,b]=await Promise.all([LAB.buyBundle(L1,o1.id,rq(),e1),LAB.buyBundle(L2,o2.id,rq(),e2)]);const d=LAB.read(L1);
 check([a,b].filter(r=>r.ok).length===1&&[a,b].some(r=>r.why==='stale')&&d.gold===500-o1.gold&&d.labPotions['hp-t1']===o1.qty,'두 탭이 같은 화면 번호로 동시에 구매 → 먼저 잠근 한 건만')}
{const {L,ls}=await char(500,{'mp-t1':1});const before=ls.getItem('bp2lab:brainpark-rpg2-v1');const orig=ls.setItem;ls.setItem=()=>{throw new Error('quota')};let r;try{r=await LAB.buyBundle(L,byRole(L,'mp-t1','dear').id,rq(),X(L))}catch(e){r={threw:e.message}}ls.setItem=orig;
 const L2=LAB.open({ls,locks:mkLocks()});const d=LAB.read(L2);check(ls.getItem('bp2lab:brainpark-rpg2-v1')===before&&d.gold===500&&d.labPotions['mp-t1']===1&&(d.labShopN|0)===0,'저장 실패 → 골드·물약·상점 번호 모두 그대로 '+JSON.stringify(r&&(r.why||r.threw)))}
{const {L}=await char(500,{});const s0=snap(L);const r=await LAB.buyPotion(L,'hp-t1',rq(),X(L));const r2=SH.buyPotion(LAB.read(L),'hp-t1',rq(),X(L));
 check(r.why==='single-off'&&r2.why==='single-off'&&same(s0,snap(L)),'예전 낱개 구매 경로(buyPotion) 막힘 — 낱개도 진열 상품으로만');
 const fakes=['hp-3','hp-t1~0~7','hp-t1~0~9','hp-s~0~1','mp-t4~0~1x',{id:'hp-t1~0~1',gold:1,qty:9}];const rs=[];for(const f of fakes)rs.push((await LAB.buyBundle(L,f,rq(),X(L))).why);
 check(rs.every(w=>w==='offer')&&same(s0,snap(L)),'없는 상품·예전 상품 ID·화면이 만든 가격·수량 객체 거부 ('+rs.join(',')+')');
 const o=offs(L,'hp-t1')[0];const r5=await LAB.buyBundle(L,o.id,rq(),Object.assign(X(L),{gold:1,qty:99,price:1}));const d=LAB.read(L);check(r5.ok&&d.gold===500-o.gold&&d.labPotions['hp-t1']===1,'요청에 붙은 가격·수량은 무시하고 상품표 값으로')}
// 4. 구매 기록 · 골드 불변식
{const {L}=await char(1000,{});await L.SAVE.tx('k',d=>{d.kingdom.b.hall=1;d.kingdom.b.market=1;return {ok:true}});const g0=1000;const bought=[];
 for(const pid of ['hp-t1','mp-t1'])for(const o of offs(L,pid)){const r=await LAB.buyBundle(L,o.id,rq(),X(L));if(r.ok)bought.push(o.id+':'+o.qty)}
 const it=await LAB.buyItem(L,'ring',rq(),Object.assign(X(L),{item:LAB.shopStock(L).find(x=>x.slot==='ring').uid}));
 const d=LAB.read(L);const lg=(KD.check(d.kingdom)||d.kingdom).log.filter(e=>e.kind==='shop');const spent=-lg.reduce((a,e)=>a+e.amount,0);
 check(it.ok&&bought.length===8&&g0-d.gold===spent&&lg.filter(e=>e.offer).map(e=>e.offer+':'+e.qty).join()===bought.join(),'구매 기록 = 상품·수량 8건, 골드 감소 = 상점 지출 합 ('+spent+'), 장비 상점 구매 그대로')}
fs.mkdirSync(path.join(__dirname,'../../reports'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../../reports/bundle-matrix.json'),JSON.stringify({states:STATES,matrix},null,1));
done('물약 상점 등급별 낱개·묶음 구매');
})().catch(e=>{console.error(e);process.exit(1)});
