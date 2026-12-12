// Phase 28.7-3A-2 장비 마스터 변환·검증 (Node)
// [재생성] 원본 → rpg2/equip-data.js 바이트 동일, 두 번 변환 동일, --check 종료 코드
// [400행] 원본 JSON 을 직접 읽어 8부위 × Lv1~50 의 모든 칸(최소·최대)을 결과물과 비교, 칸 수·키 일치 (임의 생성·누락 없음)
// [등급] 원본 필드 그대로, 등장 레벨(gradesAt), 고급 비활성, 0.5 계수 그대로
// [구조] 반지 혼합 후보·목걸이 복합 능력치, 능력치 9종·unconnected 5종, 보존 이상값 7건, 미확정 U1~U20
// [실패] 원본에서 한 곳만 바꾼 사본으로 해시·레벨 누락·중복 키·범위·음수·소수·부위·반지 3중복·승인 안 된 감소·이상값 변경·버전·mv 삭제
// [조회] deepFreeze, 잘못된 부위·레벨·버전 null
// [격리] index.html·sw.js 가 장비 마스터를 싣지 않음
// 수치는 원본 파일에서만 읽는다. 이 검사 파일에는 장비 수치를 적지 않는다 (실패 사례는 원본 값을 바꿔 만든다).
'use strict';
const {check,done,ROOT}=require('./_util');
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto'),{spawnSync}=require('child_process');
const EM=require('../tools/equip-master.js');
const J=JSON.stringify;const C=x=>EM.canon(x);   // 키 순서와 무관한 비교
const MAP_PATH=path.join(ROOT,'tools/equip-map.json'),OUT=path.join(ROOT,'rpg2/equip-data.js');
const MAP=JSON.parse(fs.readFileSync(MAP_PATH,'utf8'));const ENT=MAP.masters[0];
const SRC_PATH=path.join(ROOT,ENT.file);
if(!fs.existsSync(SRC_PATH)){console.log('  ✗ 원본 없음: '+ENT.file+' (원본 없이 통과로 처리하지 않는다)');check(false,'원본 파일 존재');done('장비 마스터');process.exit(1)}
const RAW=fs.readFileSync(SRC_PATH);const SRC=JSON.parse(RAW.toString('utf8'));
const TIERS=['primary','secondary','additional'];

// ---- 재생성 ----
{const a=EM.build({root:ROOT,existing:[1]}),b=EM.build({root:ROOT,existing:[1]});
 check(a.errors.length===0,'원본 변환 성공: '+a.errors.join('; '));
 check(a.text===b.text,'두 번 변환하면 바이트까지 같음');
 check(a.text===fs.readFileSync(OUT,'utf8'),'저장소 rpg2/equip-data.js = 원본에서 다시 만든 것 (바이트 동일)');
 const c=spawnSync(process.execPath,[path.join(ROOT,'tools/equip-master.js'),'--check'],{encoding:'utf8'});
 check(c.status===0&&/일치/.test(c.stdout),'--check 종료 코드 0');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'eqm-'));const bad=path.join(tmp,'equip-data.js');
 fs.writeFileSync(bad,fs.readFileSync(OUT,'utf8').replace('"min":1','"min":2'));
 const c2=spawnSync(process.execPath,[path.join(ROOT,'tools/equip-master.js'),'--check','--out',bad],{encoding:'utf8'});
 check(c2.status===1,'--check: 결과물 한 글자만 달라도 종료 코드 1');
 const c3=spawnSync(process.execPath,[path.join(ROOT,'tools/equip-master.js'),'--check','--out',path.join(tmp,'none.js')],{encoding:'utf8'});
 check(c3.status===1,'--check: 결과물이 없으면 종료 코드 1')}

const EQ=require('../rpg2/equip-data.js');const M=EQ.get(1);

// ---- 원본 해시·버전 ----
check(crypto.createHash('sha256').update(RAW).digest('hex')===ENT.sha256,'원본 SHA-256 = 대응표 값');
check(M.sourceHash===ENT.sha256&&M.sourceVersion==='1.2.0'&&M.source===ENT.name&&M.mapVersion===1&&M.mv===1&&J(EQ.MVS)==='[1]'&&EQ.LATEST===1&&EQ[1]===M,'결과물: BP2.EQUIP_MASTER[1], mv:1, 원본 1.2.0, 원본 해시·대응표 버전 기록');
check(['mv','source','sourceVersion','sourceHash','mapVersion','slots','grades','rows','ringPool','rules','unconnected','notes','pending'].every(k=>k in M),'필수 정보 13개 모두 있음');
check(RAW.length===115455,'원본 크기 115,455 바이트');

// ---- 400행 전체 비교 ----
{const statOut=k=>M.stats[k];let cells=0,rows=0,bad=[];const SL=Object.keys(SRC.slots);
 check(J([...SL].sort())===J([...M.slotOrder].sort())&&SL.length===8,'부위 8개 = 원본');
 for(const slot of SL){const s=SRC.slots[slot];const mixed=TIERS.every(t=>s.option_stats[t]==='mixed_pool');
  const lvObj=mixed?s.pool_by_level:s.levels;
  const keys=Object.keys(lvObj);check(keys.length===50&&new Set(keys).size===50&&keys.every(k=>/^[1-9]\d?$/.test(k)&&+k>=1&&+k<=50),`${slot}: 원본 레벨 1~50 빠짐·중복 없음`);
  const arr=mixed?M.ringPool:M.rows[slot];check(arr.length===51&&arr[0]===null,`${slot}: 결과물 Lv1~50 (0번 칸 비움)`);
  for(let L=1;L<=50;L++){rows++;const src=lvObj[String(L)],out=EQ.rowOf(1,slot,L);
   if(mixed){const oks=Object.keys(out.pool).sort(),sks=Object.keys(src).map(statOut).sort();if(J(oks)!==J(sks)||J(Object.keys(out))!=='["pool"]')bad.push(`${slot} Lv${L} 키`);
    for(const k of Object.keys(src)){cells++;const o=out.pool[statOut(k)];if(!o||o.min!==src[k][0]||o.max!==src[k][1]||Object.keys(o).length!==2)bad.push(`${slot} Lv${L} ${k}`)}}
   else{if(J(Object.keys(out).sort())!==J([...TIERS].sort()))bad.push(`${slot} Lv${L} 칸`);
    for(const t of TIERS){const v=src[t];const ent=Array.isArray(v)?{[s.option_stats[t]]:v}:v;
     if(J(Object.keys(out[t]).sort())!==J(Object.keys(ent).map(statOut).sort()))bad.push(`${slot} Lv${L} ${t} 키`);
     for(const k of Object.keys(ent)){cells++;const o=out[t][statOut(k)];if(!o||o.min!==ent[k][0]||o.max!==ent[k][1]||Object.keys(o).length!==2)bad.push(`${slot} Lv${L} ${t}.${k}`)}}}}}
 check(rows===400,'원본 행 400개 비교 ('+rows+')');
 check(bad.length===0,'모든 칸 최소·최대가 원본과 같음, 키도 같음 (다른 곳: '+bad.slice(0,5).join(', ')+')');
 // 결과물 쪽에서 세어도 같은 칸 수 → 원본에 없는 칸을 만들지 않음
 let outCells=0;for(const slot of M.slotOrder)for(let L=1;L<=50;L++){const r=EQ.rowOf(1,slot,L);for(const t of Object.keys(r))outCells+=Object.keys(r[t]).length}
 check(outCells===cells&&cells>1200,`결과물 칸 수 = 원본 칸 수 (${outCells}/${cells})`);
 // 고정값: 원본 [v,v] 는 min=max 그대로
 let fixedSrc=0,fixedOut=0;for(const slot of SL){const s=SRC.slots[slot];const lv=s.levels||s.pool_by_level;for(const L in lv){(function walk(x){if(Array.isArray(x)){if(x[0]===x[1])fixedSrc++}else for(const k in x)walk(x[k])})(lv[L])}}
 for(const slot of M.slotOrder)for(let L=1;L<=50;L++){const r=EQ.rowOf(1,slot,L);for(const t in r)for(const k in r[t])if(r[t][k].min===r[t][k].max)fixedOut++}
 check(fixedSrc===fixedOut&&fixedSrc>0,`고정값 칸 수 원본 = 결과물 (${fixedOut})`)}

// ---- 능력치 ----
{const want=['attack','defense','max_hp','max_mp','critical_damage_pct','accuracy_pct','evasion_pct','status_resist_pct','critical_unspecified_pct'];
 check(J(Object.keys(M.stats).sort())===J([...want].sort()),'원본 능력치 9종 모두 유지');
 check(M.stats.attack==='atk'&&M.stats.defense==='def'&&M.stats.max_hp==='hp'&&M.stats.max_mp==='mp','엔진 능력치 4종 대응 (atk·def·hp·mp)');
 check(J(M.unconnected)===J(['accuracy_pct','critical_damage_pct','critical_unspecified_pct','evasion_pct','status_resist_pct']),'엔진에 없는 5종 unconnected 표시');
 check(M.unconnected.every(k=>M.stats[k]===k),'unconnected 능력치는 원본 이름 그대로')}

// ---- 등급 ----
{check(J(M.gradeOrder)===J(Object.keys(SRC.grades))&&M.gradeOrder.length===6&&J(M.gradeOrder)===J(['common','uncommon','rare','epic','legendary','mythic'])&&!['hero','legend','myth'].some(g=>g in M.grades),'등급 6개, 원본 순서·원본 id');
 check(C(M.grades)===C(SRC.grades),'등급 필드 전부 원본과 같음');
 check(M.grades.uncommon.generation_enabled===false&&EQ.gradeOf(1,'uncommon').status===SRC.grades.uncommon.status,'고급: 생성 비활성 유지, 보류 상태 문구 보존');
 check(M.grades.uncommon.secondary===SRC.grades.uncommon.secondary&&M.grades.epic.additional===SRC.grades.epic.additional&&M.grades.uncommon.secondary===0.5&&M.grades.epic.additional===0.5,'50% 계수 0.5 그대로 (반올림 없음)');
 check(C(M.rules.generation)===C(SRC.generation_rules)&&C(M.rules.rangeEncoding)===C(SRC.range_encoding)&&M.rules.generation.slight_multiplier===0.5,'약간 옵션 배율·반올림 미정 문구 보존');
 check(M.grades.mythic.special_probability===null&&M.grades.mythic.special==='probabilistic','신화 특수 확률 null 그대로 (지어내지 않음)');
 let ok=true,uncommonSeen=false;for(let L=1;L<=50;L++){const g=EQ.gradesAt(1,L);
  const want=Object.keys(SRC.grades).filter(k=>{const G=SRC.grades[k];return G.generation_enabled&&G.source_item_level_range[0]<=L&&L<=G.source_item_level_range[1]});
  if(J(g)!==J(want))ok=false;if(g.includes('uncommon'))uncommonSeen=true}
 check(ok,'아이템 레벨 1~50 등장 등급 = 원본 필터');check(!uncommonSeen,'고급은 어느 레벨에서도 등장하지 않음');
 check(J(EQ.gradesAt(1,1))===J(['common'])&&EQ.gradesAt(1,6).includes('rare')&&!EQ.gradesAt(1,10).includes('epic')&&EQ.gradesAt(1,11).includes('epic')&&EQ.gradesAt(1,16).includes('legendary')&&!EQ.gradesAt(1,20).includes('mythic')&&EQ.gradesAt(1,21).includes('mythic'),'등장 시작 레벨 경계 (원본 범위 하한 그대로)')}

// ---- 반지·목걸이 ----
{const r=M.slots.ring;check(r.mode==='mixed_pool'&&C(r.options)===C({primary:'mixed_pool',secondary:'mixed_pool',additional:'mixed_pool'}),'반지: 세 칸 모두 혼합 후보');
 check(J(r.pool_stats)===J(SRC.slots.ring.pool_stats.map(k=>M.stats[k])),'반지: 후보 4종 순서 그대로');
 check(C(M.rules.ring)===C(SRC.slots.ring.rules)&&M.rules.ring.same_stat_in_all_three_options===false,'반지: 배분 규칙·원문 예시 보존, 같은 능력치 세 칸 금지');
 const n=M.slots.necklace;check(n.mode==='fixed'&&J(n.options.primary)===J(['hp','mp'])&&J(n.options.additional)===J(['hp','mp'])&&J(n.options.secondary)===J(['status_resist_pct']),'목걸이: 주요·추가 hp+mp 복합, 보조 상태이상 저항');
 check(J(n.special_examples)===J(SRC.slots.necklace.special_examples),'목걸이: 특수 예시 중복 기재 그대로 보존 (U20)');
 check(C(M.slots.weapon.extension_note)===C(SRC.slots.weapon.extension_note),'무기 Lv21~50 확장 메모 보존');
 check(M.slotOrder.filter(s=>s!=='ring').every(s=>M.slots[s].mode==='fixed')&&!('ring' in M.rows)&&Object.keys(M.rows).length===7,'반지 외 7부위는 rows, 반지는 ringPool')
 let rp=0;for(let L=1;L<=50;L++){const s=SRC.slots.ring.pool_by_level[L];for(const k of Object.keys(s)){const o=M.ringPool[L].pool[M.stats[k]];if(o&&o.min===s[k][0]&&o.max===s[k][1])rp++}}
 check(rp===200,'반지 후보 50레벨 × 4종 전체 대조 ('+rp+'/200)');
 let nk=0;for(let L=1;L<=50;L++)for(const t of ['primary','additional'])for(const k of ['max_hp','max_mp']){const s=SRC.slots.necklace.levels[L][t][k],o=M.rows.necklace[L][t][M.stats[k]];if(o.min===s[0]&&o.max===s[1])nk++}
 check(nk===200,'목걸이 주요·추가 HP·MP 복합 범위 50레벨 전체 대조 ('+nk+'/200)')}

// ---- 이상값·미확정 ----
{const W=M.notes.acceptedAnomalies;check(W.length===7&&W.every(w=>w.pending==='U19'),'승인된 이상값 7건 목록 (U19)');
 check(J(W.map(w=>w.id).sort())===J(ENT.accepted_anomalies.map(a=>a.id).sort())&&J(W.map(w=>w.id).sort())===J(['v5:bottom:secondary:max_hp:49-50','v5:gloves:primary:attack:3-4','v5:gloves:primary:attack:48-49','v5:hat:secondary:max_hp:49-50','v5:ring:pool:max_hp:49-50','v5:top:additional:max_hp:49-50','v5:top:primary:max_hp:49-50']),'승인 목록 = 검토서 A1(Lv50 HP 5건)·A2(장갑 2건), 개별 id');
 check(W.every(w=>{const [,slot,tier,stat,span]=w.id.split(':');const L=+span.split('-')[1];const s=SRC.slots[slot];
  const v=tier==='pool'?s.pool_by_level[L][stat]:Array.isArray(s.levels[L][tier])?s.levels[L][tier]:s.levels[L][tier][stat];return J(v)===J(w.cur)}),'이상값은 원본 값 그대로 (수정 없음)');
 check(J(M.pending.map(p=>p.id))===J(Array.from({length:20},(_,i)=>'U'+(i+1))),'미확정 U1~U20 목록');
 check(C(M.notes.sourceUnresolved)===C(SRC.unresolved),'원본 unresolved 목록 그대로');
 check(Array.isArray(M.notes.catalog.items)&&M.notes.catalog.items.length===0&&M.notes.catalog.note===SRC.item_catalog_note,'카탈로그: 원본처럼 비어 있음 (이름·가격 만들지 않음)');
 const bad=[];(function walk(x,p){if(x&&typeof x==='object')for(const k of Object.keys(x)){if(/price|sell|drop_rate|weight/i.test(k))bad.push(p+'/'+k);if(/probabilit/i.test(k)&&x[k]!==null&&x[k]!=='unspecified')bad.push(p+'/'+k);walk(x[k],p+'/'+k)}})(M,'');
 check(bad.length===0,'결과물에 가격·드롭률·가중치 키 없음, 확률은 원본처럼 null/unspecified 뿐 ('+bad.join(', ')+')')}

// ---- 대응표에 수치 없음 ----
{const nums=[];(function walk(x,p){if(typeof x==='number')nums.push(p);else if(x&&typeof x==='object')for(const k of Object.keys(x))walk(x[k],p+'/'+k)})(MAP,'');
 check(nums.every(p=>/^\/map_version$|^\/masters\/\d+\/mv$|^\/masters\/\d+\/accepted_anomalies\/\d+\/(prev|cur)\/[01]$/.test(p)),'대응표의 숫자는 버전·mv·승인 이상값(원본과 대조됨)뿐')}

// ---- 실패 사례: 원본에서 한 곳만 바꾼 사본 ----
function tryWith(mut,o){o=o||{};const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'eqm-'));
 let txt=RAW.toString('utf8');if(o.text)txt=o.text(txt);else{const d=JSON.parse(txt);mut(d);txt=JSON.stringify(d,null,2)}
 const buf=Buffer.from(txt,'utf8');const map=JSON.parse(J(MAP));const e=map.masters[0];
 e.sha256=o.keepHash?ENT.sha256:crypto.createHash('sha256').update(buf).digest('hex');if(o.map)o.map(map);
 const mp=path.join(tmp,'map.json');fs.writeFileSync(mp,J(map));
 return EM.build({root:ROOT,map:mp,readFile:()=>buf,existing:o.existing||[1]}).errors.join('\n')}
{const has=(e,re,msg)=>check(re.test(e),msg+' → '+(e.split('\n')[0]||'(통과해 버림)'));
 has(tryWith(d=>{d.slots.weapon.levels['1'].primary=[1,3]},{keepHash:true}),/hash:/,'실패: 원본 한 칸 바꾸고 해시 그대로 → 해시 불일치');
 has(tryWith(d=>{delete d.slots.top.levels['37']}),/top: 레벨 키/,'실패: 상의 Lv37 누락');
 has(tryWith(null,{text:t=>t.replace('"levels": {\n        "1": {','"levels": {\n        "1": {"primary":[1,1],"secondary":[1,1],"additional":[1,1]},\n        "1": {')}),/중복 키/,'실패: 레벨 키 중복 (JSON.parse 가 덮어쓰는 경우)');
 has(tryWith(d=>{const r=d.slots.bottom.levels['20'].primary;d.slots.bottom.levels['20'].primary=[r[1]+1,r[1]]}),/범위/,'실패: 최소 > 최대');
 has(tryWith(d=>{d.slots.shoes.levels['5'].secondary=[-1,4]}),/범위/,'실패: 음수');
 has(tryWith(d=>{d.slots.hat.levels['8'].additional=[5,9.5]}),/범위/,'실패: 소수');
 has(tryWith(d=>{d.slots.hat.levels['8'].additional=[0,10]}),/범위/,'실패: 0');
 has(tryWith(d=>{d.slots.boots=d.slots.shoes}),/slots:/,'실패: 원본에 없는 부위 추가');
 has(tryWith(d=>{delete d.slots.necklace}),/slots:/,'실패: 부위 누락');
 has(tryWith(d=>{d.slots.ring.rules.same_stat_in_all_three_options=true}),/동일 옵션 최대 2개/,'실패: 반지 같은 능력치 세 칸 허용');
 has(tryWith(d=>{delete d.slots.ring.pool_by_level['12'].max_mp}),/pool_stats/,'실패: 반지 후보 누락');
 has(tryWith(d=>{delete d.slots.necklace.levels['30'].primary.max_mp}),/복합 능력치/,'실패: 목걸이 복합 능력치 누락');
 has(tryWith(d=>{const r=d.slots.weapon.levels['10'].primary;d.slots.weapon.levels['10'].primary=[r[0]-2,r[1]]}),/승인되지 않은 값 감소 v5:weapon:primary:attack:9-10/,'실패: 승인되지 않은 값 감소');
 has(tryWith(d=>{const r=d.slots.hat.levels['50'].secondary;d.slots.hat.levels['50'].secondary=[r[0],r[1]-1]}),/승인되지 않은 값 감소 v5:hat:secondary:max_hp:49-50/,'실패: 승인된 이상값의 값이 바뀜');
 has(tryWith(d=>{d.slots.gloves.levels['4'].primary=[2,3]}),/대응표의 승인된 이상값 v5:gloves:primary:attack:3-4 가 원본에 없음/,'실패: 승인 목록에 있는 이상값이 원본에서 사라짐 (낡은 대응표)');
 has(tryWith(d=>{d.schema_version='1.2.1'}),/version:/,'실패: 원본 버전 불일치');
 has(tryWith(d=>{d.slots.shoes.option_stats.primary='dodge_pct'}),/대응표에 없는 능력치 dodge_pct/,'실패: 대응표에 없는 능력치');
 has(tryWith(d=>{d.grades.uncommon.generation_enabled=true}),/active_grade_ids/,'실패: 고급 활성화 (active_grade_ids 와 불일치)');
 has(tryWith(d=>{d.grades.rare.source_item_level_range=[6,51]}),/레벨 범위/,'실패: 등급 레벨 범위 50 초과');
 has(tryWith(d=>{d.slots.weapon.price=[1,2]}),/모르는 키 price/,'실패: 원본의 모르는 키 (조용히 버리지 않음)');
 has(tryWith(d=>{},{existing:[1,2]}),/mv:2 가 대응표에서 빠짐/,'실패: 이전 마스터 mv 삭제');
 has(tryWith(d=>{},{map:m=>{m.masters[0].grades=['common','rare','uncommon','epic','legendary','mythic']}}),/grades: 원본 순서/,'실패: 등급 대응 순서 다름');
 has(tryWith(d=>{},{map:m=>{m.masters[0].stats.defense='atk'}}),/대응 결과 이름 중복/,'실패: 잘못된 매핑 (두 능력치를 같은 엔진 이름으로)');
 has(tryWith(d=>{},{map:m=>{delete m.masters[0].stats.evasion_pct}}),/대응표에 없는 능력치 evasion_pct/,'실패: 매핑 누락 (능력치 하나 빠짐)');
 has(tryWith(d=>{},{map:m=>{m.masters[0].stats.luck_pct=null}}),/대응표에만 있고 원본에 없는 능력치 luck_pct/,'실패: 원본에 없는 능력치 매핑');
 has(tryWith(d=>{},{map:m=>{m.masters[0].slots.hat='helmet'}}),/1:1 이 아님/,'실패: 부위 매핑 변경');
 has(tryWith(d=>{},{map:m=>{m.masters[0].accepted_anomalies.pop()}}),/승인되지 않은 값 감소 v5:ring:pool:max_hp:49-50/,'실패: 승인 목록에서 하나(반지) 빼면 그 감소가 검출됨 (일괄 무시 없음)');
 check(tryWith(d=>{})==='','대조: 원본을 다시 써서 해시만 갱신한 사본은 통과 (실패 사례가 우연히 실패한 것이 아님)')}

// ---- 잘못된 원본은 기존 결과물을 덮어쓰지 않음, --check 는 쓰지 않음 ----
{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'eqm-'));fs.mkdirSync(path.join(tmp,'tools'));fs.mkdirSync(path.join(tmp,'rpg2'));fs.mkdirSync(path.join(tmp,'data/equip/1.2.0'),{recursive:true});
 const good=fs.readFileSync(OUT);fs.writeFileSync(path.join(tmp,'rpg2/equip-data.js'),good);fs.copyFileSync(MAP_PATH,path.join(tmp,'tools/equip-map.json'));
 const d=JSON.parse(RAW.toString('utf8'));d.slots.top.levels['20'].secondary=[5,3];fs.writeFileSync(path.join(tmp,ENT.file),JSON.stringify(d));
 const r=spawnSync(process.execPath,[path.join(ROOT,'tools/equip-master.js'),'--root',tmp],{encoding:'utf8'});
 check(r.status===1&&Buffer.compare(fs.readFileSync(path.join(tmp,'rpg2/equip-data.js')),good)===0,'잘못된 원본: 종료 코드 1, 기존 정상 결과물 그대로');
 const t0=fs.statSync(OUT).mtimeMs;const c=spawnSync(process.execPath,[path.join(ROOT,'tools/equip-master.js'),'--check'],{encoding:'utf8'});
 check(c.status===0&&fs.statSync(OUT).mtimeMs===t0&&Buffer.compare(fs.readFileSync(OUT),good)===0,'--check 는 결과물을 바꾸지 않음')}
// ---- 브라우저 방식으로 읽기 (BP2.EQUIP_MASTER) ----
{const vm=require('vm');const win={};win.window=win;vm.runInNewContext(fs.readFileSync(OUT,'utf8'),win);
 const B=win.BP2&&win.BP2.EQUIP_MASTER;check(!!B&&B[1]&&B[1].sourceHash===ENT.sha256&&Object.isFrozen(B[1].rows.top[1])&&B.rowOf(1,'weapon',51)===null,'브라우저: BP2.EQUIP_MASTER[1] 읽기 전용')}
// ---- deepFreeze·조회 ----
{check(Object.isFrozen(M)&&Object.isFrozen(M.rows.weapon)&&Object.isFrozen(M.rows.weapon[1].primary.atk)&&Object.isFrozen(M.ringPool[50].pool.hp)&&Object.isFrozen(M.notes.acceptedAnomalies[0])&&Object.isFrozen(M.grades.mythic)&&Object.isFrozen(M.pending[0])&&Object.isFrozen(EQ),'deepFreeze: 깊은 곳까지 얼림');
 const before=J(M);let threw=0;
 for(const f of [()=>{M.rows.weapon[1].primary.atk.max=999},()=>{M.grades.uncommon.generation_enabled=true},()=>{M.rows.hat.push({})},()=>{delete M.slots.ring},()=>{EQ.get=()=>null}])try{f()}catch(e){threw++}
 check(threw===5&&J(M)===before,'고치려는 시도는 모두 오류, 값 그대로');
 const nul=[EQ.get(0),EQ.get(2),EQ.get('1'),EQ.get(1.5),EQ.get(null),EQ.rowOf(1,'boots',1),EQ.rowOf(1,'__proto__',1),EQ.rowOf(1,'toString',1),EQ.rowOf(1,'weapon',0),EQ.rowOf(1,'weapon',51),EQ.rowOf(1,'weapon',1.5),EQ.rowOf(1,'weapon','1'),EQ.rowOf(2,'weapon',1),EQ.rowOf(1,null,1),EQ.rowOf(1,'ring',0),EQ.rowOf(1,'ring',51),EQ.rowOf(2,'ring',1),
  EQ.gradeOf(1,'hero'),EQ.gradeOf(1,'constructor'),EQ.gradeOf(9,'common'),EQ.slotOf(1,'boots'),EQ.slotOf(1,'hasOwnProperty'),EQ.gradesAt(1,0),EQ.gradesAt(1,51),EQ.gradesAt(2,10)];
 check(nul.every(x=>x===null),'잘못된 부위·레벨·버전·등급 조회는 null (값을 지어내지 않음)');
 check(EQ.rowOf(1,'weapon',50)!==null&&EQ.slotOf(1,'ring')!==null&&EQ.gradeOf(1,'epic')!==null,'정상 조회')}

// ---- 장비 기능 연결 없음 ----
{const idx=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
 check(!/equip-data/.test(idx)&&!/equip-data/.test(sw),'index.html·sw.js 가 equip-data.js 를 싣지 않음');
 // 3차 격리 시험 환경(rpg2/lab*.js, lab/rpg2-lab.html)은 시험 화면에서만 싣는다: 운영 화면·서비스 워커·운영 rpg2 코드가 이를 싣거나 부르지 않음을 함께 확인
 const LABF=/^lab[-.]/;check(!/lab[-.\/]|rpg2-lab|LAB/.test(idx+sw),'index.html·sw.js 가 시험 환경(lab)을 싣지 않음');
 const rp=fs.readdirSync(path.join(ROOT,'rpg2')).filter(f=>f.endsWith('.js')&&!/^equip[-.]/.test(f)&&!LABF.test(f));
 check(rp.every(f=>!/BP2\.LAB|\.LAB\b|lab-ui|lab\.js/.test(fs.readFileSync(path.join(ROOT,'rpg2',f),'utf8'))),'운영 rpg2 코드가 시험 환경을 부르지 않음');   // equip-gen.js(3B 생성 엔진, 미연결)는 마스터를 읽는 쪽
 check(rp.every(f=>!/EQUIP_MASTER|equip-data/.test(fs.readFileSync(path.join(ROOT,'rpg2',f),'utf8'))),'장비 모듈 밖의 rpg2 코드가 장비 마스터를 쓰지 않음 (드롭·판매·착용 연결 없음)')}

done('장비 마스터');
