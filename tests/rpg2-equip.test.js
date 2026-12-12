// Phase 28.7-3C 장비 착용·능력치 합산·전투 스냅숏 (Node, 순수 계산, 저장·화면 미연결)
// [조건] 전투 중 거부, 가방에 없음, 판매됨, 손상·모르는 버전, 시험 장비, 직업, 레벨
// [P1] 착용·해제 뒤 HP·MP = min(현재, 새 최대), 올라가도 회복 없음, 마나 꺼짐 null
// [P3] 무기 해제 = 견습 무기(+1), 견습 무기는 해제 불가
// [합산] 무기 atk·def·hp·mp 합, 장갑 공격력·% 능력치는 pending/unconnected 로 분리, 손상 장비 제외
// [스냅숏] 얼린 값, 이후 장비 변경과 무관, rv 기록
// [호환] 지금 저장 검사(shape)는 eq 칸에 uid 문자열을 손상으로 본다 → 연결 전 저장 형식 변경 필요 (현재 동작을 고정해 기록)
'use strict';
const {check,done,ROOT}=require('./_util');
const fs=require('fs'),path=require('path');
const ST=require('../rpg2/store.js'),RU=require('../rpg2/rules.js'),GR=require('../rpg2/growth.js');
const EQ=require('../rpg2/equip.js'),EG=require('../rpg2/equip-gen.js'),EQM=require('../rpg2/equip-data.js');
RU.setMode('test',{allSkills:true});const c=RU.cfg();const J=JSON.stringify,T=EG.TEST_POLICY;
const ch=(cls,lv)=>{const d=ST.defaults();ST.chooseClass(d,cls,c);d.lv=lv;d.exp=GR.totalExpForLevel(lv);d.hp=GR.baseHp(cls,lv);d.mp=GR.baseMp(cls,lv);return d};
const gen=(o)=>EG.generate(Object.assign({mv:1,seed:'s:'+J(o)},o),T).item;
const OK={allowTest:true};

// ---- 조건 ----
{const d=ch('mage',20);const top=gen({slot:'top',lv:20,grade:'rare',cls:'mage'});d.bag.push(top);
 check(EQ.canEquip(d,top.uid).why==='test-item','시험 정책 장비는 기본으로 착용 거부');
 check(EQ.canEquip(d,top.uid,OK).ok,'시험 허용 시 착용 가능');
 check(EQ.canEquip(d,top.uid,{allowTest:true,battleKey:'b1'}).why==='battle','전투 중 거부');
 check(EQ.canEquip(d,'e:0000000000000000',OK).why==='not-in-bag','가방에 없는 uid 거부');
 check(EQ.canEquip(d,top.uid,{allowTest:true,sold:u=>u===top.uid}).why==='sold','판매된 장비 거부');
 const other=gen({slot:'hat',lv:20,grade:'rare',cls:'archer'});d.bag.push(other);check(EQ.canEquip(d,other.uid,OK).why==='cls','다른 직업 장비 거부 (판매만)');
 const ring=gen({slot:'ring',lv:20,grade:'rare'});d.bag.push(ring);check(EQ.canEquip(d,ring.uid,OK).ok,'반지(공용)는 직업 무관');
 const hi=gen({slot:'shoes',lv:21,grade:'common',cls:'mage'});d.bag.push(hi);check(EQ.canEquip(d,hi.uid,OK).why==='level'&&EQ.canEquip(d,hi.uid,OK).need===21,'요구 레벨 미달 거부');
 const br=JSON.parse(J(gen({slot:'gloves',lv:10,grade:'common',cls:'mage'})));br.opts[0].v=999;d.bag.push(br);check(EQ.canEquip(d,br.uid,OK).why==='broken','손상 장비 거부');
 const fu=JSON.parse(J(gen({slot:'bottom',lv:10,grade:'common',cls:'mage'})));fu.mv=9;d.bag.push(fu);check(EQ.canEquip(d,fu.uid,OK).why==='mv-unknown','모르는 마스터 버전 거부 (손상과 구분)');
 check(EQ.canEquip(ST.defaults(),top.uid,OK).why==='no-char','직업 없는 캐릭터 거부')}

// ---- P1·P3 ----
{const d=ch('sword',20);const full=GR.baseHp('sword',20);d.hp=full;const top=gen({slot:'top',lv:20,grade:'legendary',cls:'sword'});d.bag.push(top);
 const before=J(d);const r=EQ.equip(d,top.uid,OK,c);
 check(J(d)===before,'equip 은 입력 저장 객체를 바꾸지 않음 (새 객체 반환)');
 check(r.ok&&r.d.eq.top===top.uid&&r.stats.maxHp>full&&r.d.hp===full,'착용: 최대 HP 증가, 현재 HP 는 그대로 (무료 회복 없음)');
 const u=EQ.unequip(r.d,'top',{},c);check(u.ok&&u.d.eq.top===null&&u.d.hp===full,'해제: 새 최대(=기본)로만 자름');
 const r2=Object.assign(JSON.parse(J(r.d)),{hp:r.stats.maxHp});const u2=EQ.unequip(r2,'top',{},c);check(u2.d.hp===full,'최대치까지 찬 상태에서 해제 → 기본 최대로 차감');
 let x=r.d;for(let i=0;i<5;i++){x=EQ.unequip(x,'top',{},c).d;x=EQ.equip(x,top.uid,OK,c).d}check(x.hp===full,'착용·해제 반복해도 회복되지 않음');
 const w=gen({slot:'weapon',lv:20,grade:'rare',cls:'sword'});const dw=JSON.parse(J(r.d));dw.bag.push(w);const e=EQ.equip(dw,w.uid,OK,c);
 check(e.ok&&e.prev==='base'&&EQ.finalStats(e.d,c).weaponAtk===w.opts.filter(o=>o.stat==='atk').reduce((a,o)=>a+o.v,0),'무기 착용: 공격력 = 무기 장비 atk');
 const uw=EQ.unequip(e.d,'weapon',{},c);check(uw.ok&&uw.d.eq.weapon.base===true&&uw.d.eq.weapon.atk===1&&EQ.finalStats(uw.d,c).weaponAtk===1,'P3: 무기 해제 → 견습 무기 +1');
 check(EQ.unequip(uw.d,'weapon',{},c).why==='base-weapon','견습 무기는 해제 불가 (무기 칸이 비지 않음)');
 check(EQ.unequip(uw.d,'hat',{},c).why==='empty'&&EQ.unequip(uw.d,'boots',{},c).why==='slot'&&EQ.unequip(uw.d,'top',{battleKey:'b'},c).why==='battle','빈 칸·잘못된 칸·전투 중 해제 거부');
 // 마나 꺼짐
 const cOff=JSON.parse(J(c));cOff.u=Object.assign({},cOff.u,{classMp:null});const dm=ch('mage',10);dm.mp=null;const hat=gen({slot:'hat',lv:10,grade:'rare',cls:'mage'});dm.bag.push(hat);
 const em=EQ.equip(dm,hat.uid,OK,cOff);check(em.ok&&em.d.mp===null&&em.stats.maxMp===null,'마나 꺼짐: MP 는 null 그대로')}

// ---- 합산 ----
{const d=ch('archer',30);const items=['weapon','top','bottom','hat','gloves','shoes','ring','necklace'].map(s=>gen({slot:s,lv:30,grade:'legendary',cls:SHARED(s)?undefined:'archer'}));
 function SHARED(s){return s==='ring'||s==='necklace'}
 let x=d;for(const it of items){x=JSON.parse(J(x));x.bag.push(it);x=EQ.equip(x,it.uid,OK,c).d}
 const t=EQ.totals(x);const sum=(stat,slots)=>items.filter(i=>slots.includes(i.slot)).reduce((a,i)=>a+i.opts.filter(o=>o.stat===stat).reduce((b,o)=>b+o.v,0),0);
 check(t.atk===sum('atk',['weapon']),'공격력 = 무기 atk 만 (장갑 제외)');
 check(t.pending.glovesAtk===sum('atk',['gloves'])&&t.pending.glovesAtk>0,'장갑 공격력은 pending(U14) 으로 따로');
 check(t.def===sum('def',['top','bottom','shoes'])&&t.hp===sum('hp',items.map(i=>i.slot))&&t.mp===sum('mp',items.map(i=>i.slot)),'방어력·HP·MP = 장착 장비 합');
 const pct=['critical_damage_pct','accuracy_pct','evasion_pct','status_resist_pct','critical_unspecified_pct'];
 check(Object.keys(t.unconnected).every(k=>pct.includes(k))&&'critical_damage_pct' in t.unconnected&&'accuracy_pct' in t.unconnected&&'evasion_pct' in t.unconnected&&'status_resist_pct' in t.unconnected,'% 능력치는 unconnected 로 따로 (전투 계산에 안 들어감)');
 const f=EQ.finalStats(x,c);check(f.maxHp===GR.baseHp('archer',30)+t.hp&&f.maxMp===GR.baseMp('archer',30)+t.mp,'최종 최대 = 기본 + 장비');
 // 비교
 const alt=gen({slot:'top',lv:30,grade:'common',cls:'archer',seed:'alt'});const y=JSON.parse(J(x));y.bag.push(alt);const cmp=EQ.compare(y,alt.uid,c);
 const z=EQ.equip(y,alt.uid,OK,c).d;check(cmp.def===EQ.finalStats(z,c).def-f.def&&cmp.maxHp===EQ.finalStats(z,c).maxHp-f.maxHp,'비교 = 착용 후 값 − 지금 값 (같은 합산 함수)');
 // 손상 장비는 합에서 제외
 const w=JSON.parse(J(x));const bi=w.bag.findIndex(i=>i.slot==='top');w.bag[bi].opts[0].v+=50;const tb=EQ.totals(w);
 check(tb.broken.some(b=>b.slot==='top'&&b.why==='sum')&&tb.hp<t.hp,'손상 장비는 능력치에서 제외, broken 표시');
 const db=EQ.dropBroken(w,c);check(db.cleared.length===1&&db.d.eq.top===null,'손상 장비 착용 칸 해제');
 const wk=JSON.parse(J(x));wk.bag=wk.bag.filter(i=>i.slot!=='weapon');const dk=EQ.dropBroken(wk,c);check(dk.d.eq.weapon.base===true,'가방에서 사라진 무기 → 견습 무기');
 // 스냅숏
 const s=EQ.snapshot(x,c,2);check(Object.isFrozen(s)&&Object.isFrozen(s.eq)&&s.rv===2&&s.weaponAtk===t.atk&&s.def===t.def&&s.maxHp===f.maxHp,'스냅숏: 얼린 값, rv 기록');
 const after=EQ.unequip(x,'top',{},c).d;check(s.def===t.def&&EQ.snapshot(after,c,2).def<s.def,'스냅숏은 이후 장비 변경과 무관')}

// ---- 저장 형식 호환 (현재 동작 기록) ----
{const d=ch('tao',5);const it=gen({slot:'top',lv:5,grade:'common',cls:'tao'});d.bag.push(it);const e=EQ.equip(d,it.uid,OK,c).d;
 check(ST.shape(e)==='eq','지금 저장 검사는 eq 칸의 uid 문자열을 손상(eq)으로 본다 → 운영 연결 전에 저장 형식(shape·armorDef) 변경과 승인 필요');
 check(ST.armorDef(e)===0,'지금 armorDef 는 uid 형식 장비의 방어력을 세지 않음 (연결 전 교체 대상)')}

// ---- 연결 없음 ----
{const idx=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
 check(!/rpg2\/equip/.test(idx+sw),'index.html·sw.js 에 장비 모듈 없음');
 const rp=fs.readdirSync(path.join(ROOT,'rpg2')).filter(f=>f.endsWith('.js')&&!/^equip/.test(f));
 check(rp.every(f=>!/BP2\.EQUIP\b|require\('\.\/equip\.js'\)/.test(fs.readFileSync(path.join(ROOT,'rpg2',f),'utf8'))),'store·battle 등 기존 코드가 착용 모듈을 쓰지 않음')}
done('장비 착용');
