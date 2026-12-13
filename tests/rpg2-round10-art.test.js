// 10차: 그림 슬롯 대응 — 그림 작업 목록의 키(install --lab 이 쓰는 키)가 시험 화면이 실제로 찾는 키와 맞는지, 누락 슬롯, 대체 이모지. 합성 마스터 (그림 생성 없음).
'use strict';
const {check,done}=require('./_util');const path=require('path'),cp=require('child_process');
const AU=require('../tools/rpg2-art-audit.js'),GEN=require('../tools/rpg2-ep1-gen.js'),SC=require('../rpg2/lab-screens.js');
const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const a=AU.audit({master:FIX});
check(a.present===0&&a.haveFile===0&&a.rows.every(r=>r.fallback),'등록된 그림 0장 → 모든 슬롯이 이모지로 대체 ('+a.slots+'개)');
check(a.missingTask.length===0,'화면이 찾는 슬롯은 모두 작업 목록에 있음 (누락 0) '+a.missingTask.join(','));
check(a.orphan.every(x=>/상자|방어 성공|회피|피격|왕국 건물|^UI$/.test(x.need+'|'+x.group)||/왕국 건물|UI/.test(x.group)),'화면 자리가 없는 작업은 상자·방어 이펙트·왕국 건물·UI 뿐 ('+a.orphan.length+')');
check(a.sizeMismatch.length===0,'manifest 규격과 작업 크기 같음');
const T=JSON.parse(cp.execFileSync(process.execPath,[path.join(__dirname,'../tools/rpg2-ep1-assets.js'),FIX]).toString()).tasks;
const mon=T.find(t=>t.group==='몬스터');check(GEN.labKeyOf(mon)==='mon.ep1-syn_a1'&&SC.monKeys({id:'ep1t_SYN_A1',srcId:'SYN_A1'}).includes('mon.ep1-syn_a1'),'몬스터 그림 키 = 몬스터마다 따로 (mon.ep1-<원본 id>), 화면도 그 키를 찾음');
const top=T.find(t=>/상의 \(mage/.test(t.need));check(GEN.labKeyOf(top)==='item.top.mage'&&SC.itemKeys({slot:'top'},'mage')[0]==='item.top.mage','직업 색 변형 장비 아이콘 = item.<부위>.<직업>, 화면이 먼저 찾음');
check(SC.itemKeys({slot:'weapon',grade:'legendary'},'tao').join()==='item.weapon.tao.8,item.weapon.tao.0'&&SC.itemKeys({slot:'weapon',grade:'common'},'tao').join()==='item.weapon.tao.0','무기 그림 단계 = 등급 대응(후보), 없으면 단계 0');
const fx=T.filter(t=>t.group==='이펙트'&&t.spec);check(fx.every(t=>{const [c,k]=t.need.split(' ');const cat={보조:'sub',주:'main',강화:'power',필살기:'ult'}[k];return SC.fxKeys(c,cat)[0]===GEN.labKeyOf(t)}),'스킬 이펙트: 작업 목록과 화면이 같은 직업별 표 사용 ('+fx.length+')');
const bg=T.find(t=>t.group==='배경');check(GEN.labKeyOf(bg)==='bg.ep1.'+bg.need&&SC.bgKeys(bg.need)[0]==='bg.ep1.'+bg.need,'배경 = 지역 전용 키(bg.ep1.<지역>) 먼저');
{const LMs=require('../rpg2/lab-master.js');const mm=LMs.build({version:'t',status:'t',monsters:[{id:'Z_W1',region:'합성 들판',name:'합성 늑대',rank:'일반',level:1,hp:5,attack:1,defense:0,xp:1,gold_min:1,gold_max:1},{id:'Z_S1',region:'합성 들판',name:'합성 슬라임',rank:'일반',level:1,hp:5,attack:1,defense:0,xp:1,gold_min:1,gold_max:1}],chapter_results:[]}).master;
 const ms=Object.values(mm.monsters||{});const w=ms.find(x=>/늑대/.test(x.n)),sl=ms.find(x=>/슬라임/.test(x.n));
 check(w&&sl&&!SC.monKeys(w).includes('mon.orc')&&SC.monKeys(sl).includes('mon.slime'),'이름이 안 맞는 몬스터(늑대)는 공용 오크 그림을 빌리지 않음, 슬라임은 공용 슬라임 그림 '+JSON.stringify([w&&SC.monKeys(w),sl&&SC.monKeys(sl)]))}
done('10차 그림 슬롯 대응');
