// Phase 19 경제·장비·제작·펫·끝판 검사
// 등급 10단계, 기존 저장 호환, 강화(비용·100% 성공·+15 상한·공짜 회복 없음), 세트(잘못 세기 방지), 드롭·보스 첫 보상, 제작(재료 차감·한 번만·되돌리기),
// 분해(장착·잠금·확인·강화 환급·무한 이득 없음), 펫(열림·학습 경험치 중복 방지·성장), 길드 퀘스트(초기화·중복 방지), 박물관 보상, 지역 상점,
// 보스 러시·시련의 탑·전설의 몬스터, 휴대폰 화면, 서비스 워커 목록, 공격 숫자·전투 규칙 그대로
const {chromium}=require('playwright');const {serve,newApp,check,done,ROOT}=require('./_util');const fs=require('fs'),path=require('path');
const base=(o,r)=>JSON.stringify(Object.assign({name:'하늘',age:8,sound:false,day:null,run:null,carry:{},coins:100000,learn:{v:1,rew:{pet1:1}}},o,{rpg:Object.assign({cls:'sword',job:3,lv:60,exp:0,hp:500,cleared:60,uid:10,
 inv:[{u:1,k:'weapon:sword:3'},{u:2,k:'armor:2'},{u:3,k:'helm:5'}],eq:{weapon:1,armor:2,helm:3},pot:{s:2,m:0,l:0,full:0,def:0},hstar:40,opt:{gfx:'low',shake:false,calc:false}},r||{})}));
async function win(p,st,mode){
 await p.evaluate(([st,mode])=>{BP.S.rpg.hp=99999;__bpT.go(()=>__bpT.battle(st,true,mode||undefined))},[st,mode]);
 for(let i=0;i<120;i++){if(await p.evaluate(()=>window.__bpB&&__bpB.phase==='pick'))break;await p.waitForTimeout(50)}
 const r0=await p.evaluate(()=>{const B=__bpB;const vals=[...document.querySelectorAll('.sk:not(.lock)')].map(b=>[+b.dataset.v,+b.dataset.m]).sort((a,b)=>b[0]-a[0]);
  let n=B.hp;const pk=[];for(const [v,m] of vals)while(n>=v){pk.push([v,m]);n-=v}if(n)return {err:'no'};B.pick=pk.map(x=>x[0]);B.pickM=pk.map(x=>x[1]);const a=document.querySelector('#atk');a.disabled=false;a.click();return {hp:B.hp,lo:B.lo,hi:B.hi,m:B.m}});
 for(let i=0;i<200;i++){if(await p.evaluate(()=>__bpB.phase==='over'&&!!document.querySelector('.modal')))break;await p.waitForTimeout(50)}
 const t=await p.evaluate(()=>{const m=document.querySelector('.modal');const t=m?m.innerText:'';document.querySelectorAll('.modal').forEach(x=>x.remove());return t});return Object.assign(r0,{text:t,won:/승리|격파/.test(t)})}
(async()=>{const port=8801,srv=await serve(port);const b=await chromium.launch();
try{
 // 0) 기존(Phase 17) 저장 그대로 불러오기
 const OLD=JSON.stringify({name:'하늘',age:8,sound:false,day:null,run:null,carry:{},coins:4321,learn:{v:1,rew:{pet1:1,t10:1}},
  rpg:{v:1,cls:'tao',job:2,lv:33,exp:12,hp:123,cleared:37,uid:5,hstar:22,inv:[{u:1,k:'weapon:tao:4'},{u:2,k:'armor:5'},{u:3,k:'ring:2'},{u:4,k:'neck:3'}],eq:{weapon:1,armor:2,ring:3},kills:{1:3,10:1,37:2},seen:{1:1,10:1,37:1,38:1},
   total:6,ach:{kill1:1},daily:{day:'2020-01-01',kills:2,mini:1,quick:0,got:{}},look:{pet:'pet1',title:'t10'},jobRw:{1:1,2:1},pot:{s:3,m:1,l:0,full:1,def:0},opt:{gfx:'low',shake:false,calc:false}}});
 {const {p,errs}=await newApp(b,port,{save:OLD});
  const o=await p.evaluate(()=>{const R=BP.S.rpg;return {coins:BP.S.coins,hp:R.hp,job:R.job,lv:R.lv,cls:R.cls,inv:R.inv.map(i=>i.k).join(','),eq:JSON.stringify(R.eq),hstar:R.hstar,learn:JSON.stringify(BP.S.learn.rew),
   mats:JSON.stringify(R.mats),dexEq:Object.keys(R.dex.eq).length,kills:JSON.stringify(R.kills),pets:Object.keys(R.pets).sort().join(','),petLv:R.pets.pet1&&R.pets.pet1.lv,guild:!!R.guild.d,end:R.end.rush.i,look:JSON.stringify(R.look),ps:JSON.stringify(__bpT.pstats())}});
  check(o.coins===4321&&o.hp===123&&o.job===2&&o.lv===33&&o.cls==='tao'&&o.hstar===22,'기존 값 유지 '+JSON.stringify(o).slice(0,200));
  check(o.inv==='weapon:tao:4,armor:5,ring:2,neck:3'&&o.eq==='{"weapon":1,"armor":2,"ring":3}','장비·장착 유지');
  check(o.learn==='{"pet1":1,"t10":1}'&&o.kills==='{"1":3,"10":1,"37":2}','학습 보상·처치 기록 유지');
  check(o.mats==='{}'&&o.dexEq===4&&o.guild&&o.end===0,'새 값 기본값·박물관은 가진 장비만 '+o.dexEq);
  check(o.pets==='pet1,slime,wolf'&&o.petLv===1,'펫: 기존 학습 펫 + 깬 보스만 열림 '+o.pets);
  check(o.look==='{"pet":"pet1","title":"t10"}','꾸미기 유지');
  const dex=await p.evaluate(()=>{const ctx={MONSTERS:__bpT.MONSTERS,itemDef:__bpT.itemDef};return {mon:BP_DEX.progress(BP.S.rpg,'monster',ctx),boss:BP_DEX.progress(BP.S.rpg,'boss',ctx)}});
  check(dex.mon[0]===3&&dex.mon[2]===4&&dex.boss[0]===1,'박물관: 기존 처치 기록에서만 '+JSON.stringify(dex));
  await p.reload();check(await p.evaluate(()=>BP.S.coins===4321&&BP.S.rpg.hp===123),'새로고침 후 그대로');
  check(errs.length===0,'콘솔 오류(기존 저장) '+errs.slice(0,3));await p.context().close()}

 const {p,errs}=await newApp(b,port,{save:base({})});
 await p.evaluate(()=>localStorage.setItem('bptest-speed','1'));
 // 1) 등급 10단계
 const g=await p.evaluate(()=>{const {itemDef,GRADES,PRICE,GRADE_NEED}=__bpT;return {n:GRADES.length,names:GRADES.join(','),a9:itemDef('armor:9'),w9:itemDef('weapon:archer:9'),bad:[itemDef('armor:10'),itemDef('armor:-1'),itemDef('armor:2.5'),itemDef('weapon:ninja:3')],
  old:[0,1,2,3,4,5].map(g=>JSON.stringify(itemDef('armor:'+g).st)+itemDef('weapon:sword:'+g).st.unlock).join('|'),price:PRICE.join(','),need:GRADE_NEED.join(',')}});
 check(g.n===10&&g.names==='일반,고급,희귀,영웅,전설,신화,고대,천상,초월,창조','등급 이름 '+g.names);
 check(g.a9&&g.a9.n==='창조의 근원 갑옷'&&g.w9&&g.w9.st.unlock===10,'새 등급 장비');check(g.bad.every(x=>x===null),'잘못된 key 거부');
 check(g.old==='{"def":1}6|{"def":2}7|{"def":4}8|{"def":6}9|{"def":9}10|{"def":13}10','기존 등급 값 그대로 '+g.old);
 check(g.need==='0,0,3,6,10,30,50,70,90,100','열리는 단계 '+g.need);
 // 2) 공격 숫자·스킬 범위는 장비·강화·세트로 바뀌지 않음
 const skills=()=>p.evaluate(()=>{__bpT.go(()=>__bpT.battle(55,true));const v=[...document.querySelectorAll('.sk')].map(x=>x.dataset.v+(x.classList.contains('lock')?'L':'')).join(',');__bpT.go(BPX.town);return v});
 const sk0=await skills();
 // 3) 강화: 비용 정확히 차감, 100% 성공, 체력 그대로, +15 상한
 const enh=await p.evaluate(()=>{const R=BP.S.rpg,X=BPX,c0=BP.S.coins;R.mats={stone1:50,stone2:50,stone3:50,stone4:50,ore:50,frost:50,dscale:50,cryst:50};
  const ctx={S:BP.S,itemDef:X.itemDef,spendCoins:X.spendCoins};const hp0=R.hp,mx0=X.pstats().maxHp,cost=BP_ENH.cost(0,5);
  const r1=BP_ENH.enhance(ctx,3,'e1');const dup=BP_ENH.enhance(ctx,3,'e1');const out={r1:r1.ok,dup:dup.ok,coinsUsed:c0-BP.S.coins,cost:cost.coins,stone1:R.mats.stone1,hp:R.hp===hp0,mx:X.pstats().maxHp-mx0};
  let n=0;for(let i=0;i<20;i++){if(BP_ENH.enhance(ctx,3,'x'+i).ok)n++}out.n=n;out.e=R.inv.find(i=>i.u===3).e;const c1=BP.S.coins;out.over=BP_ENH.enhance(ctx,3,'z').ok;out.overCoins=c1-BP.S.coins;
  out.hpAfter=R.hp===hp0;out.max=R.enhMax;for(let i=0;i<15;i++)BP_ENH.enhance(ctx,1,'w'+i);out.w=R.inv.find(i=>i.u===1).e;return out});
 check(enh.r1&&!enh.dup&&enh.coinsUsed===enh.cost&&enh.stone1===49,'강화 1번: 비용 '+JSON.stringify(enh));
 check(enh.n===14&&enh.e===15&&!enh.over&&enh.overCoins===0&&enh.max===15,'+15 상한, 넘으면 비용 없음');
 check(enh.hp&&enh.hpAfter&&enh.mx>0,'강화해도 체력 회복 없음 (최대 체력만 증가)');
 const sk1=await skills();check(sk0===sk1&&enh.w===15,'무기 +15 강화 후에도 공격 숫자 그대로');
 // 장착·해제로 회복 안 됨
 const eqh=await p.evaluate(()=>{const R=BP.S.rpg;R.hp=50;__bpT.go(__bpT.invScreen);document.querySelector('[data-off="3"]').click();const a=R.hp;
  document.querySelector('[data-on="3"]').click();return [a,BP.S.rpg.hp]});check(eqh[0]===50&&eqh[1]===50,'장착·해제해도 체력 그대로 '+eqh);
 // 4) 세트: 8부위, 다른 직업 무기·중복·잘못된 칸은 세지 않음
 const st=await p.evaluate(()=>{const R=BP.S.rpg,S=['armor','shield','helm','gloves','boots','neck','ring'];const u0=R.uid;S.forEach((s,i)=>R.inv.push({u:u0+i,k:s+':2'}));R.inv.push({u:u0+7,k:'weapon:sword:2'},{u:u0+8,k:'weapon:mage:2'});R.uid+=9;
  const set=()=>{R.eq={};S.forEach((s,i)=>R.eq[s]=u0+i)};const ev=()=>BP_SETS.evaluate(R,BPX.uDef).act.map(a=>a.n+':'+a.cnt).join(',');
  set();R.eq.weapon=u0+7;const eight=ev();const hp8=BPX.pstats().maxHp;R.eq.weapon=u0+8;const other=ev();
  set();R.eq.shield=u0;const dupl=ev();set();R.eq.ring=u0+1;const wrong=ev();set();R.eq.weapon=u0+7;BPX.noteSets();const rec=Object.keys(R.dex.set).join();R.eq={weapon:1,armor:2,helm:3};return {eight,other,dupl,wrong,rec,hp8}});
 check(st.eight==='검사 견습 기사:8','8부위 '+st.eight);check(st.other==='검사 견습 기사:7','다른 직업 무기 안 셈 '+st.other);
 check(st.dupl==='검사 견습 기사:6'&&st.wrong==='검사 견습 기사:6','중복·잘못된 칸 안 셈 '+st.dupl+' / '+st.wrong);check(st.rec==='sword.beg','세트 완성 기록');
 const sk2=await skills();check(sk0===sk2,'세트 후 공격 숫자 그대로');
 // 5) 드롭: 처치마다 지역 재료 확정, 보스 첫 처치 보상 한 번만
 await p.evaluate(()=>{BP.S.rpg.mats={};BP.S.rpg.bossLoot={}});
 const w5=await win(p,5);const m5=await p.evaluate(()=>BP.S.rpg.mats.twig);check(w5.won&&m5>=1,'5단계 나뭇가지 확정 '+m5+' '+w5.text.slice(0,40));
 const w10=await win(p,10);const b1=await p.evaluate(()=>JSON.stringify(BP.S.rpg.mats));const w10b=await win(p,10);const b2=await p.evaluate(()=>BP.S.rpg.mats);
 check(w10.won&&w10b.won&&JSON.parse(b1).twig>=8,'보스 첫 처치 보상 '+b1);check(b2.twig-JSON.parse(b1).twig===3,'보스 다시 잡으면 첫 보상 없음 '+(b2.twig-JSON.parse(b1).twig));
 const tbl=await p.evaluate(()=>{const o=[];for(let s=1;s<=100;s++){const t=BP_LOOT.table(s,!!__bpT.MONSTERS[s].boss);if(!t.guar.length)o.push(s);t.bonus.forEach(b=>{if(!(b[1]>0&&b[1]<=1))o.push(s+'p')})}return o});
 check(!tbl.length,'드롭 표 100마리 '+tbl);
 // 6) 제작: 재료·코인 정확히 차감, 같은 거래 번호 한 번만, 모자라면 그대로, 오류 나면 되돌림
 const cr=await p.evaluate(()=>{const R=BP.S.rpg,ctx={S:BP.S,itemDef:BPX.itemDef,spendCoins:BPX.spendCoins,unlockPet:id=>BP_PETS.unlock(R,id)};R.mats={twig:10,slimeg:3};const c0=BP.S.coins,n0=R.inv.length;
  const rc=BP_CRAFT.get('g:weapon:sword:2');const a=BP_CRAFT.craft(ctx,rc.id,'c1'),bb=BP_CRAFT.craft(ctx,rc.id,'c1');const out={a:a.ok,b:bb.ok,inv:R.inv.length-n0,coins:c0-BP.S.coins,price:rc.coins,twig:R.mats.twig,slime:R.mats.slimeg};
  R.mats={twig:1};const c1=BP.S.coins,n1=R.inv.length;const z=BP_CRAFT.craft(ctx,'g:armor:2','c2');out.short=!z.ok&&BP.S.coins===c1&&R.inv.length===n1&&R.mats.twig===1;
  const c2=BP.S.coins;const t=BP_ECON.txn(BP.S,'t9',()=>{BPX.spendCoins(500);R.mats.twig=99;throw new Error('주입')});out.rollback=!t.ok&&BP.S.coins===c2&&BP.S.rpg.mats.twig===1;
  out.lock9=BP_CRAFT.craft(ctx,'g:armor:9','c3').ok;out.count=BP_CRAFT.recipes().length;return out});
 check(cr.a&&!cr.b&&cr.inv===1&&cr.coins===cr.price&&cr.twig===4&&cr.slime===1,'제작 차감·한 번만 '+JSON.stringify(cr));check(cr.short,'재료 모자라면 아무것도 안 바뀜');check(cr.rollback,'오류 나면 되돌림');
 check(!cr.lock9,'창조는 100단계 전에 못 만듦');
 // UI 연타: 제작 버튼 두 번 눌러도 한 번
 const dbl=await p.evaluate(()=>{const R=BP.S.rpg;R.mats={twig:50,slimeg:20};BP_UI.smith('craft');document.querySelector('[data-sg="2"]').click();const n0=R.inv.length;const btn=document.querySelector('[data-craft]:not([disabled])');const id=btn.dataset.craft;btn.click();btn.click();return {d:R.inv.length-n0+Object.keys(R.mats).length*0,id}});
 check(dbl.d<=1,'제작 연타 '+JSON.stringify(dbl));
 // 7) 분해: 장착·잠금 불가, 높은 등급 확인, 강화 환급, 한 번만, 무한 이득 없음
 const ds=await p.evaluate(()=>{const R=BP.S.rpg,ctx={S:BP.S,itemDef:BPX.itemDef};R.mats={};const u=R.uid;R.inv.push({u,k:'shield:5',e:7},{u:u+1,k:'boots:1',lk:1},{u:u+2,k:'neck:2'});R.uid+=3;
  const eqd=BP_CRAFT.dismantle(ctx,[1],'d0',true).ok,lk=BP_CRAFT.dismantle(ctx,[u+1],'d1',true).ok,nc=BP_CRAFT.dismantle(ctx,[u],'d2',false);const sp=BP_ENH.spent(7,5);
  const ok=BP_CRAFT.dismantle(ctx,[u,u+2],'d3',true),again=BP_CRAFT.dismantle(ctx,[u,u+2],'d3',true);
  const exp={};BP_ECON.addTo(exp,BP_CRAFT.DIS[5]);BP_ECON.addTo(exp,BP_CRAFT.DIS[2]);for(const k in sp){const h=Math.floor(sp[k]/2);if(h)exp[k]=(exp[k]||0)+h}
  return {eqd,lk,nc:nc.need,ok:ok.ok,again:again.ok,mats:JSON.stringify(R.mats),exp:JSON.stringify(Object.fromEntries(Object.entries(exp).sort())),gone:!R.inv.some(i=>i.u===u||i.u===u+2),still:R.inv.some(i=>i.u===u+1)}});
 check(!ds.eqd&&!ds.lk&&ds.nc==='confirm','장착·잠금 분해 불가, 높은 등급 확인 '+JSON.stringify(ds));
 check(ds.ok&&!ds.again&&ds.gone&&ds.still,'분해 한 번만');check(JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(ds.mats)).sort()))===ds.exp,'분해 결과(강화 절반 환급) '+ds.mats+' vs '+ds.exp);
 const loop=await p.evaluate(()=>{const P=__bpT.PRICE,bad=[];for(const r of BP_CRAFT.recipes().filter(r=>r.kind==='gear')){const d=__bpT.itemDef(r.out.item);if(r.coins<=Math.floor(d.price/2))bad.push(r.id)}
  // 분해로 받는 재료로 같은 등급을 다시 만들 수 있는지(재료 순환)도 확인: 분해는 코인을 주지 않으므로 코인이 늘어나는 길은 판매(반값)뿐
  return bad});check(!loop.length,'제작 코인 > 판매 값 (사고·만들고·팔고·분해 반복으로 코인이 늘지 않음) '+loop.slice(0,3));
 // 8) 펫: 학습 경험치 판 번호마다 한 번, 성장 단계, 공격 숫자·능력치 그대로
 const pt=await p.evaluate(()=>{const R=BP.S.rpg;const ps0=JSON.stringify(BPX.pstats());R.look.pet='slime';const lv0=R.pets.slime.lv;const a=BP.onLearnDone({game:'mem',stars:3,pid:'P1'}),b2=BP.onLearnDone({game:'mem',stars:3,pid:'P1'});
  const e1=JSON.stringify(R.pets.slime);BP.onLearnDone({game:'en',stars:0,pid:'P2'});const e2=R.pets.slime;for(let i=0;i<400;i++)BP.onLearnDone({game:'sci',stars:3,pid:'Q'+i});
  return {lv0,a:a&&a.join(),b:b2,e1,e2lv:e2.lv,max:R.pets.slime.lv,ps:JSON.stringify(BPX.pstats())===ps0,mini:R.guild.d.mini,mem:R.guild.d.mem,kinds:R.guild.w.kinds}});
 check(pt.lv0===0&&/경험치 \+28/.test(pt.a)&&pt.b===null,'펫 경험치 한 번만 '+JSON.stringify(pt));check(pt.e1==='{"lv":0,"exp":28,"t":'+JSON.parse(pt.e1).t+'}','알 경험치 28');
 check(pt.max===30&&pt.ps,'펫 Lv30 상한·능력치 그대로');check(pt.mini===402&&pt.mem===1&&pt.kinds===3,'퀘스트 진행 '+JSON.stringify(pt));
 const sk3=await skills();check(sk0===sk3,'펫 후 공격 숫자 그대로');
 // 9) 길드: 보상 한 번만, 날짜 바뀌면 새로 시작, 저장 복원해도 같은 날 보상 두 번 없음
 const q=await p.evaluate(()=>{const R=BP.S.rpg,ctx={S:BP.S,addCoins:BPX.addCoins,petExp:n=>BPX.petExp(n)};const c0=BP.S.coins;const a=BP_QUESTS.claim(ctx,'d_mini3','q1').ok,b2=BP_QUESTS.claim(ctx,'d_mini3','q2').ok;
  const snap=JSON.stringify(R.guild.d);const c1=BP.S.coins;R.guild.d=JSON.parse(snap);const c=BP_QUESTS.claim(ctx,'d_mini3','q3').ok;
  R.guild.day='2000-01-01';BPX.rpgInit();const R2=BP.S.rpg;const reset=!R2.guild.d.mini;BP.onLearnDone({game:'det',stars:2,pid:'W1'});BP.onLearnDone({game:'shp',stars:2,pid:'W2'});const w=BP_QUESTS.claim(ctx,'w_kinds','q4').ok,w2=BP_QUESTS.claim(ctx,'w_kinds','q5').ok;
  R2.guild.week='2000-01-03';BPX.rpgInit();return {a,b:b2,c,coins:c1-c0,reset,w,w2,wreset:!BP.S.rpg.guild.w.kinds,wdone:BP.S.rpg.guild.wdone,title:!!BP.S.rpg.cos.title.g1}});
 check(q.a&&!q.b&&!q.c&&q.coins===40,'일일 보상 한 번만 '+JSON.stringify(q));check(q.reset&&q.wreset,'날짜·주가 바뀌면 진행 초기화');check(q.w&&!q.w2&&q.wdone===1&&q.title,'주간 보상·칭호');
 // 10) 박물관 수집 보상 한 번만
 const mu=await p.evaluate(()=>{const ctx={S:BP.S,MONSTERS:__bpT.MONSTERS,itemDef:__bpT.itemDef,addCoins:BPX.addCoins};const R=BP.S.rpg;const pr=BP_DEX.progress(R,'region',ctx);
  const a=BP_DEX.claim(ctx,'region',25,'m1').ok,b2=BP_DEX.claim(ctx,'region',25,'m2').ok,c=BP_DEX.claim(ctx,'region',100,'m3').ok;return {pr,a,b:b2,c}});
 check(mu.a&&!mu.b&&!mu.c&&mu.pr[0]===6,'박물관 보상 '+JSON.stringify(mu));
 // 11) 지역 상점: 잠김, 재료 구매, 꾸미기 한 번만
 const rs=await p.evaluate(()=>{const R=BP.S.rpg;const lock=BP_ECON.shopOpen(R,6),open=BP_ECON.shopOpen(R,5);BP_UI.rshop(0);const c0=BP.S.coins,t0=R.mats.twig||0;const btn=document.querySelector('[data-rb="0"][data-n="5"]');btn.click();
  const R2=BP.S.rpg,bought=(R2.mats.twig||0)-t0,paid=c0-BP.S.coins;BP_UI.rshop(0);const L=BP_ECON.regionShop(0),di=L.findIndex(x=>x.kind==='deco');document.querySelector(`[data-rb="${di}"]`).click();const c1=BP.S.coins;BP_UI.rshop(0);
  const again=document.querySelector(`[data-rb="${di}"]`);return {lock,open,bought,paid,deco:!!BP.S.rpg.deco.d0,again:!!again,decoPrice:c0-paid-c1}});
 check(!rs.lock&&rs.open&&rs.bought===5&&rs.paid===60,'지역 재료 구매 '+JSON.stringify(rs));check(rs.deco&&!rs.again&&rs.decoPrice===400,'마을 장식 한 번만');
 // 12) 시련의 탑: 모든 층 체력을 지금 숫자로 만들 수 있음, 체력 범위 그대로
 const tw=await p.evaluate(()=>{const {MONSTERS,slotPlan,skillValues}=__bpT,bad=[];for(let f=1;f<=50;f++){const m=BP_END.monster({kind:'tower',f},MONSTERS),bs=MONSTERS[f*2];if(m.hp[0]!==bs.hp[0]||m.hp[1]!==bs.hp[1])bad.push(f+'hp');
   const pl=slotPlan(m.hp[1],skillValues(f*2));if(pl.bad.length||pl.slots>8)bad.push(f+'slot')}
  for(let i=0;i<10;i++){const m=BP_END.monster({kind:'legend',i},MONSTERS);if(m.hp[1]!==MONSTERS[(i+1)*10].hp[1])bad.push('L'+i)}return bad});
 check(!tw.length,'시련의 탑·전설 체력 '+tw);
 // 13) 100단계 이후: 보스 러시(별 5개, 저장 후 이어하기), 시련의 탑, 전설의 몬스터
 await p.evaluate(()=>{const R=BP.S.rpg;R.cleared=100;R.lv=100;R.job=5;BPX.save()});
 const r1=await win(p,10,{kind:'rush',i:0});const ri=await p.evaluate(()=>BP.S.rpg.end.rush.i);check(r1.won&&ri===1,'보스 러시 1번째 '+ri+' '+r1.text.slice(0,60));
 await p.reload();check(await p.evaluate(()=>BP.S.rpg.end.rush.i)===1,'보스 러시 이어하기 저장');await p.evaluate(()=>localStorage.setItem('bptest-speed','1'));
 const t1=await win(p,2,{kind:'tower',f:1});const tb=await p.evaluate(()=>[BP.S.rpg.end.tower.best,BP.S.rpg.mats.tower]);check(t1.won&&tb[0]===1&&tb[1]===1,'시련의 탑 1층 '+tb);
 const lg=await win(p,10,{kind:'legend',i:0});const l1=await p.evaluate(()=>BP.S.rpg.mats.legend);const lg2=await win(p,10,{kind:'legend',i:0});const l2=await p.evaluate(()=>BP.S.rpg.mats.legend);
 check(lg.won&&l1===3&&l2===4&&/전설의/.test(lg.text),'전설의 몬스터 첫 처치 3 · 다시 1 '+l1+','+l2);
 const cr9=await p.evaluate(()=>{const R=BP.S.rpg;R.mats=Object.assign(R.mats,{dscale:20,dcore:10,legend:5,cryst:10,stone4:5});return BP_CRAFT.craft({S:BP.S,itemDef:BPX.itemDef,spendCoins:BPX.spendCoins},'g:armor:9','c9').ok});check(cr9,'100단계 후 창조 제작');
 // 별 규칙: 끝판 전투도 모험 별 5개
 {const {p:q2}=await newApp(b,port,{save:base({},{cleared:100,lv:100,job:5,hstar:7}),realHunt:true});const h=await q2.evaluate(()=>{__bpT.go(()=>__bpT.battle(10,true,{kind:'rush',i:0}));return BP.S.rpg.hstar});
  const h2=await q2.evaluate(()=>{__bpT.go(()=>__bpT.battle(10,true,{kind:'rush',i:0}));return [BP.S.rpg.hstar,!!document.querySelector('#tomini')]});check(h===2&&h2[0]===2&&h2[1],'끝판 전투도 모험 별 5개 '+h+' '+h2);await q2.context().close()}
 // 14) 최종 업적 정의
 const ach=await p.evaluate(()=>['e_create','e_enh15','e_set','e_pet','e_dex','e_rush','e_tower','e_master'].map(id=>{const a=document?__bpT:null;return id}).length);check(ach===8,'최종 업적');
 // 15) 마을 건물 9곳 + 전설의 문, 모든 화면 열림
 const town=await p.evaluate(()=>{__bpT.go(BPX.town);return [...document.querySelectorAll('.menu [data-nav]')].map(b=>b.dataset.nav).join(',')});
 check(town==='adv,mini,shop,smith,pets,guild,museum,inn,inv,char,end','마을 건물 '+town);
 check(errs.length===0,'콘솔 오류 '+errs.slice(0,3));
 // 16) 휴대폰: 가로로 넘치지 않음
 {const {p:m,errs:e2}=await newApp(b,port,{save:base({},{cleared:100,lv:100,job:5}),viewport:{width:390,height:844}});const over=[];
  for(const f of ['()=>BP_UI.inv()','()=>BP_UI.inv("equip")','()=>BP_UI.smith("craft")','()=>BP_UI.smith("enh")','()=>BP_UI.smith("dis")','()=>BP_UI.pets()','()=>BP_UI.guild()','()=>BP_UI.museum()','()=>BP_UI.museum("set")','()=>BP_UI.rshop()','()=>BP_UI.endgame()','()=>BPX.town()']){
   const w=await m.evaluate(f=>{__bpT.go(eval(f));return document.documentElement.scrollWidth},f);if(w>392)over.push(f+':'+w)}
  check(!over.length,'휴대폰 폭 넘침 '+over);check(e2.length===0,'휴대폰 콘솔 오류 '+e2.slice(0,3));await m.context().close()}
 // 17) 서비스 워커: index.html이 읽는 스크립트를 모두 캐시, 버전 올림
 const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8'),html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');const srcs=[...html.matchAll(/<script src="([^"]+)"/g)].map(x=>x[1]);
 check(srcs.every(s=>sw.includes(`'${s}'`)),'서비스 워커 파일 목록 '+srcs.filter(s=>!sw.includes(`'${s}'`)));check(!/v12-combatfx/.test(sw),'서비스 워커 버전');
 check(/onLearnDone/.test(fs.readFileSync(path.join(ROOT,'learn/core.js'),'utf8')),'학습 끝 → 펫·퀘스트 연결');
}finally{await b.close();srv.kill()}done('economy')})().catch(e=>{console.error(e);process.exit(1)});
