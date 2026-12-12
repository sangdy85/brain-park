// Phase 28.7-3B 장비 생성 엔진 (Node, 순수 계산)
// [정책] 제품 정책은 미확정(U1~U20)이라 생성 거부, 시험 정책 장비는 test 표시
// [결정성] 같은 씨앗 = 같은 장비(같은 uid·값·sum), 다른 씨앗 = 다른 uid
// [범위] 모든 부위·레벨·등급에서 굴린 값이 마스터 범위 안, 등급 계수(1/0.5/0) 그대로, 등급 등장 레벨 필터, 고급 비활성
// [구조] 반지 혼합(칸마다 배분 합 1, 동일 능력치 최대 2), 목걸이 hp+mp 복합, 직업 80:20 (15칸), 부위 균등
// [검사] checkItem 이 변조·범위 밖·모르는 버전을 잡음
'use strict';
const {check,done,ROOT}=require('./_util');
const fs=require('fs'),path=require('path');
const EG=require('../rpg2/equip-gen.js'),EQM=require('../rpg2/equip-data.js'),RNG=require('../rpg2/rng.js'),LG=require('../rpg2/ledger.js');
const J=JSON.stringify,T=EG.TEST_POLICY,M=EQM.get(1);
const pol=o=>Object.assign({},T,o);

// ---- 정책 ----
{const r=EG.generate({mv:1,slot:'weapon',lv:1,playerCls:'mage',seed:'s'});
 check(!r.ok&&r.why==='pending'&&r.pending.length===10,'제품 정책: 미확정 10항목 → 생성 거부');
 check(J(r.pending.map(x=>x.split(':')[0]).sort())===J(['U1','U19','U2','U20','U3','U4','U5','U6','U7','U9']),'거부 사유에 미확정 번호');
 check(EG.PRODUCT_POLICY.testOnly===false&&Object.isFrozen(EG.PRODUCT_POLICY)&&Object.isFrozen(EG.TEST_POLICY)&&EG.TEST_POLICY.testOnly===true,'제품·시험 정책 분리, 얼림');
 check(EG.policyErrors(T).length===0,'시험 정책은 형식 통과');
 for(const [k,bad] of [['round','half'],['dist','normal'],['ringSplit',{counts:[4],weights:[1]}],['special',{p:2,list:[]}],['special',{p:.5,list:[]}],['gradeWeights',{common:.5}],['necklace','x'],['reqLevel','plus1'],['anomalies','fix']])
  check(EG.policyErrors(pol({[k]:bad})).length>0,'정책 형식 오류 검출: '+k);
 const t=EG.generate({mv:1,slot:'top',lv:3,playerCls:'sword',seed:'t'},T);check(t.ok&&t.item.test===true&&t.item.pol==='test-1','시험 정책 장비는 test:true, pol 기록')}

// ---- 결정성·uid ----
{let same=0,n=0;const uids=new Set();
 for(let i=0;i<600;i++){const slot=M.slotOrder[i%8],lv=1+(i*7)%50,seed='b'+i+':m'+(i%3)+':equip';
  const a=EG.generate({mv:1,slot,lv,playerCls:EG.CLASS_ORDER[i%4],seed},T),b=EG.generate({mv:1,slot,lv,playerCls:EG.CLASS_ORDER[i%4],seed},T);
  n++;if(a.ok&&b.ok&&J(a.item)===J(b.item))same++;uids.add(a.item.uid)}
 check(same===n,`같은 씨앗 두 번 생성 = 같은 장비 (${same}/${n})`);
 check(uids.size===n,'다른 씨앗 = 다른 uid');
 const u=EG.generate({mv:1,slot:'hat',lv:9,playerCls:'tao',seed:'x:y:equip'},T).item.uid;
 check(u===EG.uidOf('x:y:equip')&&LG.ID_RE.test(u)&&/^e:[0-9a-f]{16}$/.test(u),'uid = 출처 씨앗 해시, 정산 ID 규칙 통과');
 const d1=EG.fromDrop({mv:1,kind:'armor',lv:12,playerCls:'sword',seed:'k1:m3:equip'},T),d2=EG.fromDrop({mv:1,kind:'armor',lv:12,playerCls:'sword',seed:'k1:m3:equip'},T);
 check(d1.ok&&J(d1.item)===J(d2.item),'드롭(부위·직업·등급·옵션) 재실행 = 같은 장비 (복구·재정산 대비)')}

// ---- 범위·계수·등급 (전수에 가까운 표본) ----
{let bad=[],count=0;const rounds=EG.ROUNDS;
 for(const slot of M.slotOrder)for(let lv=1;lv<=50;lv++)for(const g of EG.gradesFor(1,lv,T))for(let k=0;k<3;k++){
  const p=pol({round:rounds[(lv+k)%rounds.length]});const r=EG.generate({mv:1,slot,lv,grade:g,playerCls:'archer',seed:`${slot}:${lv}:${g}:${k}`},p);count++;
  if(!r.ok){bad.push(slot+lv+g+':'+r.why);continue}const it=r.item,e=EG.checkItem(it);if(e)bad.push(`${slot} Lv${lv} ${g}: ${e}`);
  const G=M.grades[g];for(const t of ['primary','secondary','additional'])if(!!G[t]!==it.opts.some(o=>o.k===t))bad.push(`${slot} ${lv} ${g} ${t} 있음/없음`);
  for(const o of it.opts){if(o.coef!==G[o.k])bad.push('coef');if(o.v!==EG.finish(o.roll*o.coef*o.share,p.round))bad.push('v');}}
 check(bad.length===0,`8부위 × Lv1~50 × 등장 등급 × 3 (${count}개): 값이 마스터 범위 안, 등급 구성·계수 그대로 (${bad.slice(0,3).join(', ')})`)}
{let ok=true;for(let lv=1;lv<=50;lv++){for(const g of M.gradeOrder){const r=EG.generate({mv:1,slot:'weapon',lv,grade:g,playerCls:'mage',seed:'g'+lv+g},T);
  if(r.ok!==EQM.gradesAt(1,lv).includes(g))ok=false;if(g==='uncommon'&&r.ok)ok=false}}
 check(ok,'등급 등장 레벨 = 원본 필터, 고급은 생성 안 됨');
 const u=pol({uncommon:true});check(EG.generate({mv:1,slot:'top',lv:3,grade:'uncommon',playerCls:'mage',seed:'u'},u).ok&&!EG.generate({mv:1,slot:'top',lv:31,grade:'uncommon',playerCls:'mage',seed:'u'},u).ok&&!EG.generate({mv:1,slot:'top',lv:2,grade:'uncommon',playerCls:'mage',seed:'u'},u).ok,'시험: 고급을 켜면 원본 범위 Lv3~30 에서만');
 const e=EG.generate({mv:1,slot:'top',lv:20,grade:'epic',playerCls:'mage',seed:'e'},pol({round:'keep'})).item;const ad=e.opts.find(o=>o.k==='additional');
 check(ad.coef===0.5&&ad.v===ad.roll*0.5,'영웅 추가 = 값 × 0.5 (keep: 반올림 없음)');
 const rare=EG.generate({mv:1,slot:'top',lv:20,grade:'rare',playerCls:'mage',seed:'r'},T).item;check(rare.opts.length===2&&!rare.opts.some(o=>o.k==='additional'),'희귀: 주요+보조');
 const com=EG.generate({mv:1,slot:'top',lv:20,grade:'common',playerCls:'mage',seed:'c'},T).item;check(com.opts.length===1&&com.opts[0].k==='primary','일반: 주요만');
 check(!EG.generate({mv:1,slot:'top',lv:0,playerCls:'mage',seed:'c'},T).ok&&!EG.generate({mv:2,slot:'top',lv:1,playerCls:'mage',seed:'c'},T).ok&&!EG.generate({mv:1,slot:'boots',lv:1,playerCls:'mage',seed:'c'},T).ok&&!EG.generate({mv:1,slot:'top',lv:1,playerCls:'mage'},T).ok&&!EG.generate({mv:1,slot:'top',lv:1,playerCls:'knight',seed:'c'},T).ok,'잘못된 레벨·버전·부위·씨앗·직업 거부')}
// 고정값: [v,v] 는 그 값
{const r=EG.generate({mv:1,slot:'top',lv:30,grade:'legendary',playerCls:'mage',seed:'f'},T).item;const row=EQM.rowOf(1,'top',30);
 check(r.opts.find(o=>o.k==='primary').roll===row.primary.hp.min&&row.primary.hp.min===row.primary.hp.max,'고정값 칸은 그 값 그대로');
 const a=EG.generate({mv:1,slot:'hat',lv:50,grade:'legendary',playerCls:'mage',seed:'a'},T).item.opts.find(o=>o.k==='secondary');const rg=EQM.rowOf(1,'hat',50).secondary.hp;
 check(a.roll>=rg.min&&a.roll<=rg.max,'승인 보존 이상값(Lv50 HP)도 원본 범위 그대로 사용 (시험 정책 anomalies:source)')}

// ---- 반지·목걸이 ----
{let bad=0,n=0,shares=0,multi=0;for(let i=0;i<2000;i++){const lv=21+(i%30);const it=EG.generate({mv:1,slot:'ring',lv,grade:'mythic',seed:'ring'+i},T).item;n++;
  if(it.cls!==null)bad++;const cnt={};for(const o of it.opts)cnt[o.stat]=(cnt[o.stat]||0)+1;if(Object.values(cnt).some(c=>c>2))bad++;
  for(const t of ['primary','secondary','additional']){const s=it.opts.filter(o=>o.k===t);if(!s.length)bad++;if(Math.abs(s.reduce((a,o)=>a+o.share,0)-1)>1e-9)shares++;if(s.length>1)multi++}}
 check(bad===0&&shares===0,`반지 ${n}개: 공용(cls null), 세 칸 모두 있음, 칸별 배분 합 1, 동일 능력치 최대 2`);check(multi>0,'반지: 한 칸에 여러 능력치 배분도 나옴');
 const nb=EG.generate({mv:1,slot:'necklace',lv:30,grade:'legendary',seed:'n'},T).item;
 check(nb.cls===null&&J(nb.opts.filter(o=>o.k==='primary').map(o=>o.stat))===J(['hp','mp'])&&J(nb.opts.filter(o=>o.k==='additional').map(o=>o.stat))===J(['hp','mp']),'목걸이 both: 주요·추가 각 hp+mp');
 const np=EG.generate({mv:1,slot:'necklace',lv:30,grade:'legendary',seed:'n'},pol({necklace:'pickOne'})).item;
 check(np.opts.filter(o=>o.k==='primary').length===1&&np.opts.filter(o=>o.k==='additional').length===1,'목걸이 pickOne(시험 대안): 칸마다 하나')}

// ---- 직업 80:20, 부위 균등 ----
{const map=[];for(let u=0;u<15;u++){const r=RNG.fixed([(u+.5)/15]);map.push(EG.classOf(r,'top','sword'))}
 check(map.slice(0,12).every(c=>c==='sword')&&J(map.slice(12))===J(['mage','archer','tao']),'15칸: 0~11 지금 직업, 12·13·14 나머지 세 직업 (CLASS_ORDER 순)');
 check(EG.classOf(RNG.fixed([.99]),'ring','sword')===null&&EG.classOf(RNG.fixed([.99]),'necklace','mage')===null,'반지·목걸이는 직업 판정 없음');
 const cnt={};for(let i=0;i<15000;i++){const c=EG.generate({mv:1,slot:'gloves',lv:10,grade:'common',playerCls:'tao',seed:'c'+i},T).item.cls;cnt[c]=(cnt[c]||0)+1}
 check(Math.abs(cnt.tao/15000-.8)<.015&&['mage','archer','sword'].every(c=>Math.abs(cnt[c]/15000-.0667)<.01),`직업 분포 근사 (도사 ${(cnt.tao/150).toFixed(1)}%)`);
 const sl={};for(let i=0;i<10000;i++){const s=EG.slotOfKind(EG.rngOf('s'+i),'armor');sl[s]=(sl[s]||0)+1}
 check(Object.keys(sl).length===5&&Object.values(sl).every(v=>Math.abs(v/10000-.2)<.02),'방어구 5부위 균등 근사');
 check(EG.slotOfKind(EG.rngOf('w'),'weapon')==='weapon'&&EG.slotOfKind(EG.rngOf('w'),'potion')===null,'무기 100%, 모르는 종류 거부')}

// ---- 신화 특수 (시험) ----
{const p=pol({special:{p:1,list:[{id:'t1',text:'시험'}]}});
 check(EG.generate({mv:1,slot:'weapon',lv:30,grade:'mythic',playerCls:'mage',seed:'m'},p).item.special.id==='t1','시험: 신화 특수 p=1 이면 붙음');
 check(EG.generate({mv:1,slot:'weapon',lv:30,grade:'legendary',playerCls:'mage',seed:'m'},p).item.special===null,'신화 외 등급은 특수 없음');
 check(EG.generate({mv:1,slot:'weapon',lv:30,grade:'mythic',playerCls:'mage',seed:'m'},T).item.special===null,'시험 기본 정책은 특수 확률 0 (원본 null)')}

// ---- 등급 가중치 (시험) ----
{const p=pol({gradeWeights:{common:0,uncommon:0,rare:0,epic:0,legendary:0,mythic:1}});
 check(EG.generate({mv:1,slot:'top',lv:25,playerCls:'mage',seed:'w'},p).item.grade==='mythic'&&!EG.generate({mv:1,slot:'top',lv:5,playerCls:'mage',seed:'w'},p).ok,'가중치 0 등급 제외, 남는 등급 없으면 거부');
 check(EG.weighted(RNG.fixed([0]),['a','b'],[1,3])==='a'&&EG.weighted(RNG.fixed([.25]),['a','b'],[1,3])==='b'&&EG.weighted(RNG.fixed([.999]),['a','b'],[1,3])==='b','정수 가중치 경계')}

// ---- checkItem ----
{const it=EG.generate({mv:1,slot:'weapon',lv:20,grade:'legendary',playerCls:'mage',seed:'ci'},T).item;const cp=x=>JSON.parse(J(x));
 check(EG.checkItem(it)===null,'정상 장비 통과');
 const a=cp(it);a.opts[0].v+=1;check(EG.checkItem(a)==='sum','값 변조 → sum');
 const b=cp(it);b.opts[0].roll=9999;b.sum=EG.sumOf(b);check(EG.checkItem(b)==='range','sum 다시 맞춰도 범위 밖 → range');
 const c=cp(it);c.mv=7;check(EG.checkItem(c)==='mv-unknown','모르는 마스터 버전 (손상 아님 표시)');
 const d=cp(it);d.cls=null;d.sum=EG.sumOf(d);check(EG.checkItem(d)==='cls','직업 부위인데 직업 없음');
 const e=cp(it);e.opts.push(Object.assign({},e.opts[0]));e.sum=EG.sumOf(e);check(EG.checkItem(e)==='same-stat','동일 능력치 3개');
 const f=cp(it);f.opts[1].coef=0.5;f.sum=EG.sumOf(f);check(EG.checkItem(f)==='opt','등급 계수와 다른 칸');
 const s=EG.statsOf(it);check(s.engine.atk>0&&'critical_damage_pct' in s.unconnected&&!('critical_damage_pct' in s.engine),'능력치 합: 엔진·미연결 분리')}

// ---- 연결 없음 ----
{const idx=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
 check(!/equip-gen|equip-data/.test(idx+sw),'index.html·sw.js 가 생성 엔진·마스터를 싣지 않음');
 // 3차 격리 시험 환경(rpg2/lab*.js, lab/rpg2-lab.html)은 시험 화면에서만 싣는다: 운영 화면·서비스 워커·운영 rpg2 코드가 이를 싣거나 부르지 않음을 함께 확인
 const LABF=/^lab[-.]/;check(!/lab[-.\/]|rpg2-lab|LAB/.test(idx+sw),'index.html·sw.js 가 시험 환경(lab)을 싣지 않음');
 const rp=fs.readdirSync(path.join(ROOT,'rpg2')).filter(f=>f.endsWith('.js')&&!/^equip[-.]/.test(f)&&!LABF.test(f));
 check(rp.every(f=>!/BP2\.LAB|\.LAB\b|lab-ui|lab\.js/.test(fs.readFileSync(path.join(ROOT,'rpg2',f),'utf8'))),'운영 rpg2 코드가 시험 환경을 부르지 않음');
 check(rp.every(f=>!/EQUIP_GEN|equip-gen/.test(fs.readFileSync(path.join(ROOT,'rpg2',f),'utf8'))),'다른 rpg2 코드가 생성 엔진을 쓰지 않음 (드롭·판매·착용 연결 없음)')}

done('장비 생성 엔진');
