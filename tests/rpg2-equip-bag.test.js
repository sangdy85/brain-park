// Phase 28.7-3D 장비 가방 (Node, 순수 계산, 화면·저장 미연결)
// [정렬·필터] 저장 순서 불변, 안정 정렬, 부위 탭·착용 가능만
// [상세] 등급 글자·색, 미연결 % 능력치·장갑 공격력 표시 구분, 다른 직업·손상·모르는 버전·시험 표시
// [판매] 가격 미정(U10)이면 판매 불가, 모든 판매 확인, 영웅 이상 강조, 착용 중·손상·시험 장비 판매 불가
// [상자] 씨앗 box:bid 결정적, uid = e:box:bid, 기본 직업 80:20, 제품 정책은 생성 거부, 가방 500 안내
'use strict';
const {check,done}=require('./_util');
const ST=require('../rpg2/store.js'),RU=require('../rpg2/rules.js'),GR=require('../rpg2/growth.js');
const EG=require('../rpg2/equip-gen.js'),EQ=require('../rpg2/equip.js'),EB=require('../rpg2/equip-bag.js'),LG=require('../rpg2/ledger.js');
RU.setMode('test',{allSkills:true});const c=RU.cfg();const J=JSON.stringify,T=EG.TEST_POLICY;
const d=ST.defaults();ST.chooseClass(d,'mage',c);d.lv=20;d.exp=GR.totalExpForLevel(20);
const mk=(slot,lv,grade,cls,i)=>EG.generate({mv:1,slot,lv,grade,cls,seed:'bag'+i},T).item;
d.bag=[mk('top',5,'common','mage',1),mk('ring',25,'mythic',null,2),mk('weapon',20,'rare','archer',3),mk('hat',12,'epic','mage',4),mk('top',18,'legendary','mage',5),mk('gloves',30,'legendary','mage',6)];
const ids=d.bag.map(i=>i.uid);

{const before=J(d.bag);const s=EB.sortBag(d.bag,'grade',d);check(J(d.bag)===before,'정렬은 저장 순서를 바꾸지 않음');
 check(s[0].grade==='mythic'&&s[s.length-1].grade==='common','등급순 (높은 등급 먼저)');
 check(J(EB.sortBag(d.bag,'recent',d).map(i=>i.uid))===J(ids.slice().reverse()),'최근 획득순 = 가방 뒤쪽 먼저');
 check(EB.sortBag(d.bag,'slot',d)[0].slot==='weapon'&&EB.sortBag(d.bag,'level',d)[0].lv===30,'부위순·요구 레벨순');
 const w=EB.sortBag(d.bag,'wearable',d);check(w.slice(0,3).every(i=>EQ.canEquip(d,i.uid,{allowTest:true}).ok)&&!EQ.canEquip(d,w[w.length-1].uid,{allowTest:true}).ok,'착용 가능 먼저');
 const two=[mk('top',5,'common','mage',7),mk('top',5,'common','mage',8)];check(J(EB.sortBag(two,'grade',d).map(i=>i.uid))===J(two.map(i=>i.uid)),'같은 값은 원래 순서 (안정)');
 check(EB.filterBag(d.bag,{slot:'top'},d).length===2&&EB.filterBag(d.bag,{wearable:true},d).length===3&&EB.filterBag(d.bag,{},d).length===6,'부위 탭·착용 가능만 필터')}

{const g=EB.detail(d.bag[5],d);check(g.gradeName==='전설'&&g.color==='#f08a24'&&g.lines.some(l=>l.glovesPending)&&g.lines.some(l=>l.unconnected&&l.pct),'상세: 등급 글자·색, 장갑 공격력 미정·% 능력치 미연결 표시');
 check(EB.detail(d.bag[2],d).otherClass===true&&EB.detail(d.bag[1],d).otherClass===false,'다른 직업 표시 (반지는 공용)');
 const br=JSON.parse(J(d.bag[0]));br.opts[0].v=99;check(EB.detail(br,d).broken==='sum','손상 표시');
 const fu=JSON.parse(J(d.bag[0]));fu.mv=5;check(EB.detail(fu,d).unknownVersion===true&&EB.detail(fu,d).broken===null,'모르는 버전 표시 (손상 아님)');
 check(EB.detail(d.bag[0],d).test===true,'시험 장비 표시');
 check(Object.keys(EB.GRADE_UI).length===6&&EB.GRADE_UI.uncommon.n==='고급','등급 6종 이름')}

{const r=EB.sellPrice(d.bag[0]);check(!r.ok&&r.why==='pending'&&r.pending[0]==='U10:sell_price','판매 가격 미정(U10) → 판매 불가');
 const real=JSON.parse(J(d.bag[3]));delete real.test;real.sum=EG.sumOf(real);
 const tb={epic:{12:40}};const s=EB.sellConfirm(real,tb);check(s.ok&&s.confirm&&s.strong&&s.gold===40,'시험 가격표: 영웅 판매는 확인 + 강조');
 const com=JSON.parse(J(d.bag[0]));delete com.test;com.sum=EG.sumOf(com);const sc=EB.sellConfirm(com,{common:{5:3}});check(sc.ok&&sc.confirm&&!sc.strong,'일반: 확인만 (강조 없음)');
 check(!EB.sellConfirm(com,{common:{}}).ok,'가격표에 칸이 없으면 판매 불가 (지어내지 않음)');
 check(EB.sellConfirm(d.bag[0],{common:{5:3}}).why==='test-item','시험 장비는 판매 불가');
 const e=EQ.equip(d,d.bag[0].uid,{allowTest:true},c).d;check(EB.canSell(e,d.bag[0].uid).why==='equipped'&&EB.canSell(e,d.bag[3].uid).ok,'착용 중 장비 판매 불가');
 check(EB.canSell(d,'e:none').why==='not-in-bag','가방에 없는 장비')}

{const box={lv:2,kind:'armor',from:'orc',at:123};
 const p=EB.boxItem(box,'b:abc','mage',1);check(!p.ok&&p.why==='pending','제품 정책: 상자 장비 생성 거부 (미확정)');
 const a=EB.boxItem(box,'b:abc','mage',1,T),b=EB.boxItem(box,'b:abc','mage',1,T);
 check(a.ok&&J(a.item)===J(b.item)&&a.item.uid===LG.boxUid('b:abc')&&EG.checkItem(a.item)===null,'상자 장비: 결정적, uid = e:box:bid, 검사 통과');
 check(['top','bottom','hat','gloves','shoes'].includes(a.item.slot)&&a.item.lv===2&&a.item.from.src==='box','종류(방어구)·레벨은 상자 값');
 let mine=0;for(let i=0;i<3000;i++)if(EB.boxItem({lv:1,kind:'weapon'},'b:'+i,'tao',1,T).item.cls==='tao')mine++;check(Math.abs(mine/3000-.8)<.025,'기본 직업 80:20 ('+(mine/30).toFixed(1)+'%)');
 check(EB.boxItem({lv:1,kind:'accessory'},'b:x','tao',1,T).item.cls===null,'장신구 상자는 공용')}

{const big=Array.from({length:500},(_,i)=>({uid:'e:'+i}));check(EB.notices(big).bag.count===500&&EB.notices(big.slice(1)).bag===null,'가방 500개부터 안내 (N6, 제한 없음)')}
done('장비 가방');
