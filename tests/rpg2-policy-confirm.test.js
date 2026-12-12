// 2026-12-12 사용자 확정 성장·전투 정책 유지 검사 (최신 후속 브랜치에서 정책이 그대로인지)
// 레벨 상한 50·Lv51+ 원본 보존 뒤 보정·보존 실패 시 원본 유지, 기본 직업 재선택 차단·전직 레벨, 매직 미사일·기공파 피해, 피해 0 허용(minHit1:false),
// 과거 규칙 버전 전투 호환, 초필살기 게이지 소모(성공 100·실패 50·음수 없음·판정 1번).
// 자세한 경우는 tests/rpg2-growth.test.js·rpg2-battle-recovery.test.js 에도 있다. 이 파일은 확정 문구 하나하나를 직접 확인한다.
'use strict';
const {check,done}=require('./_util');
const R=p=>require('../rpg2/'+p);
const ST=R('store.js'),RU=R('rules.js'),D=R('data.js'),GR=R('growth.js'),DEF=R('defense.js'),BT=R('battle.js'),RNG=R('rng.js'),SG=R('super-gauge.js');
const J=JSON.stringify;
function mkLs(init,fail){const m=Object.assign({},init||{});return {m,getItem:k=>k in m?m[k]:null,setItem(k,v){if(fail&&fail(k))throw Object.assign(new Error('full'),{name:'QuotaExceededError'});m[k]=String(v)},removeItem(k){delete m[k]},key:i=>Object.keys(m)[i],get length(){return Object.keys(m).length}}}
const save=o=>J(Object.assign({v:1,cls:'mage',skills:['mage_missile'],owned:['mage_missile'],gold:5,exp:3,lv:1,hp:20,mp:10,eq:{weapon:null},bag:[],drops:[],paid:{},hist:{},kills:{},rec:{},hunt:null},o));

// ---- 2. 최대 레벨 50, Lv51+ 보정 ----
check(GR.MAX_LEVEL===50,'최대 레벨 50');
{const ls=mkLs({[ST.KEY]:save({lv:57,exp:99999,hp:5,mp:3})});const raw=ls.m[ST.KEY];const r=ST.loadSafe(ls);const pm=JSON.parse(ls.m[ST.PREMIG_KEY]);
 check(r.cap&&r.cap.ok&&r.d.lv===50&&JSON.parse(ls.m[ST.KEY]).lv===50,'Lv57 → Lv50 보정');
 check(pm.items.length===1&&pm.items[0].raw===raw,'보정 전 원본을 별도 키에 보존');
 check(r.d.hp===5&&r.d.mp===3,'보정 때 HP·MP 회복 없음 (5·3 그대로)');
 check(r.d.exp===99999,'경험치 원본 그대로 (삭제·감소 없음)')}
{const ls=mkLs({[ST.KEY]:save({lv:60,hp:99999,mp:99999})});const r=ST.loadSafe(ls);
 check(r.d.hp===ST.maxHp(r.d)&&r.d.mp===ST.maxMp(r.d,RU.cfg()),'HP·MP 가 최대를 넘으면 최대까지만 낮춤')}
{const ls=mkLs({[ST.KEY]:save({lv:60})},k=>k===ST.PREMIG_KEY);const raw=ls.m[ST.KEY];const r=ST.loadSafe(ls);
 check(r.cap&&!r.cap.ok&&r.cap.why==='preserve'&&ls.m[ST.KEY]===raw&&!(ST.PREMIG_KEY in ls.m),'원본 보존 실패: 보정하지 않고 본 저장 원본 그대로')}

// ---- 2. 직업 ----
check(J(D.CLASS_ORDER)===J(['mage','archer','sword','tao'])&&J(D.CLASS_ORDER.map(k=>D.CLASSES[k].n))===J(['마법사','궁수','검사','도사']),'기본 직업 4종: 마법사·궁수·검사·도사');
{const d=ST.defaults();const c=RU.cfg();check(ST.chooseClass(d,'mage',c)===true,'처음 직업 선택');
 const before=J(d);check(ST.chooseClass(d,'sword',c)===false&&J(d)===before,'기본 직업 다시 고르기 차단 (저장 그대로)');
 check(ST.chooseClass(d,'mage',c)===false&&J(d)===before,'같은 직업 다시 고르기도 차단 (무료 회복 없음)')}
check(J(GR.JOB_LEVELS)===J([15,30,45]),'전직 레벨 15·30·45 (상수만, 전직 분기·이름은 미확정이라 없음)');
check(!/전직 분기|job_tree|advance\(/.test(require('fs').readFileSync(require('path').join(__dirname,'../rpg2/growth.js'),'utf8')),'전직 기능·분기 임의 구현 없음');

// ---- 3. 기본 공격력 ----
check(J(D.SKILL.mage_missile.dmg)===J([2,4])&&J(D.SKILL.mage_missile.crit)===J([5,5]),'매직 미사일 2~4, 크리 5 유지');
check(J(D.SKILL.tao_ki.dmg)===J([2,3])&&J(D.SKILL.tao_ki.crit)===J([6,7]),'기공파 2~3, 크리 6~7 유지');
check(D.RULE_VERSION===2&&J(D.skillOf('mage_missile',1).dmg)===J([1,3])&&J(D.skillOf('tao_ki',1).dmg)===J([1,2])&&J(D.skillOf('mage_missile',2).dmg)===J([2,4]),'과거 규칙 버전(rv1) 전투는 과거 피해로 계속');
{const mk=(rv,i)=>BT.createBattle({rng:RNG.seeded(1000+i),cfg:RU.cfg(),rv,player:{cls:'mage',lv:1,hp:45,maxHp:45,mp:50,maxMp:50,weaponAtk:0,def:0},skills:['mage_missile'],owned:['mage_missile'],monsters:[{uid:'m0',id:'golem',hp:999,maxHp:999}]});
 const hits=rv=>{const o=new Set();for(let i=0;i<300;i++){const B=mk(rv,i);B.begin('mage_missile');const out=B.playerAttack('mage_missile','success');const t=out&&out.hits?out.hits.reduce((a,h)=>a+(h.crit?0:h.dmg),0):null;if(t!=null&&!(out.hits.some(h=>h.crit)))o.add(t)}return [...o].sort((a,b)=>a-b)};
 const v1=hits(1),v2=hits(2);check(v2.length&&v2[0]>=2&&v2[v2.length-1]<=4&&v1.length&&v1[v1.length-1]<=3,'전투 엔진: rv2 매직 미사일 2~4, rv1 저장 전투 1~3 ('+J({v1,v2})+')')}

// ---- 4. 몬스터 최소 피해 ----
{const c=RU.cfg();check(c.u.minHit1===false,'운영 minHit1:false');
 const tiers=['fail','slight','normal','good','great'];const z=tiers.map(t=>DEF.monsterDamage([5],5,t,c).dmg);
 check(z.every(x=>x===0),'방어 5 ≥ 공격 5: 모든 방어 단계에서 피해 0 허용');
 check(DEF.monsterDamage([5],4,'fail',c).dmg===1&&DEF.monsterDamage([9],2,'fail',c).dmg===7,'기존 방어 계산(뺄셈) 그대로');
 check(DEF.monsterDamage([3],1,'great',c).dmg===0,'약간의 피해(2×0.2=0.4)도 반올림 0, 최소 1 강제 없음')}

// ---- 5. 초필살기 게이지 ----
{check(SG.MAX===100&&SG.COST.success===100&&SG.COST.fail===50,'게이지 최대 100, 성공 100·실패 50');
 const s=SG.create(100);const a=SG.consume(s,'bt1:a3','success');check(a.ok&&a.state.g===0&&a.used===100,'성공: 100 소모');
 const b=SG.consume(SG.create(100),'bt1:a4','fail');check(b.ok&&b.state.g===50&&b.used===50,'실패(불발): 50 소모');
 const w=SG.consume(SG.create(100),'bt1:a5','weak');check(w.ok&&w.state.g===50&&w.kind==='fail','실패 뒤 약한 공격도 실패: 50 소모');
 const n=SG.consume(SG.create(30),'bt1:a6','fail');check(n.ok&&n.state.g===0&&n.used===30,'음수 없음 (30 - 50 → 0)');
 const n2=SG.consume(SG.create(60),'bt1:a7','success');check(n2.state.g===0,'음수 없음 (60 - 100 → 0)');
 check(s.g===100&&s.done.length===0,'입력 상태는 바꾸지 않음 (새 상태만)');
 const d1=SG.consume(b.state,'bt1:a4','fail');check(d1.ok&&d1.dup&&d1.state.g===50&&d1.used===0,'같은 판정 다시 반영: 소모 없음');
 const d2=SG.consume(b.state,'bt1:a4','success');check(d2.dup&&d2.state.g===50,'같은 판정을 다른 결과로 다시 보내도 소모 없음 (결과 바꿔치기 차단)');
 const re=JSON.parse(J(b.state));const d3=SG.consume(re,'bt1:a4','fail');check(d3.dup&&d3.state.g===50,'저장·새로고침 뒤 같은 판정: 소모 없음');
 // 전투 복구 흉내: 판정 반영 전 꺼짐(상태는 이전 값) → 다시 반영 1번 / 반영 뒤 꺼짐(상태는 새 값) → 다시 반영 0번
 const st0=SG.create(100);const r1=SG.consume(JSON.parse(J(st0)),'bt2:a1','success');const again=SG.consume(r1.state,'bt2:a1','success');
 check(r1.state.g===0&&again.dup&&again.state.g===0,'전투 복구: 반영 전·후 어느 시점에 꺼져도 소모 정확히 1번');
 let st=SG.create(100);for(let i=0;i<5;i++)st=SG.consume(st,'bt3:a1','fail').state;check(st.g===50,'같은 판정 5번 반복: 50 한 번만');
 check(!SG.consume({v:1,g:-5,done:[]},'x:a1','fail').ok&&!SG.consume({v:1,g:150,done:[]},'x:a1','fail').ok&&!SG.consume(null,'x:a1','fail').ok,'잘못된 상태(음수·최대 초과·없음)는 거부');
 check(!SG.consume(SG.create(100),'','fail').ok&&!SG.consume(SG.create(100),'x:a1','crit').ok,'판정 ID 없음·모르는 결과는 거부');
 check(SG.canStart(SG.create(100)).ok&&!SG.canStart(SG.create(99)).ok,'시작 조건 (3차 확정): 게이지 100 에서만');
 check(typeof SG.gain==='undefined'&&SG.GAIN_TEST.testOnly===true,'운영 획득량 없음 (시험 정책 GAIN_TEST 만)')}

// ---- 8. 제한 ----
{const fs=require('fs'),path=require('path');const idx=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
 check(!/super-gauge/.test(idx+sw),'초필살기 게이지 모듈 미연결 (index.html·sw.js)');
 check(RU.LIVE_MG2.enabled===false&&ST.SF===1,'LIVE false, 저장 형식 sf 1 그대로')}
done('확정 정책 유지');
