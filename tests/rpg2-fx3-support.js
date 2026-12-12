// 5차 보완: 원본 효과(특수 24·패시브 32·초필살기 32·신화 24)를 격리 시험 전투에 하나씩 넣어 실제 발동 확인 → 지원 현황표 (CI 아님, 원본 필요)
// V12_SRC·V3_SRC·MYTHIC_SRC → OUT(JSON). '분석' = 모듈이 읽음 / '실전' = 시험 전투에서 실제로 피해·HP·MP·회복이 바뀜 / '연결 안 됨' = 엔진 입력 없음 / '조건 미충족' = 짧은 시험 전투에서 조건이 안 생김
'use strict';
const fs=require('fs');const LAB=require('../rpg2/lab.js'),GR=require('../rpg2/growth.js'),D=require('../rpg2/data.js'),F2=require('../rpg2/lab-fx2.js'),X=require('../rpg2/lab-fx3.js'),FL=require('../rpg2/lab-fxlink.js'),V=require('../rpg2/lab-v12.js');
function mkLs(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]==null?null:[...m.keys()][i],get length(){return m.size}}}
function mkLocks(){const q=[];let held=false;const L={request(n,o,cb){if(typeof o==='function'){cb=o;o={}}return new Promise((ok,no)=>{q.push({cb,ok,no});pump()})}};function pump(){if(held||!q.length)return;const it=q.shift();held=true;Promise.resolve().then(()=>it.cb()).then(r=>{held=false;it.ok(r);pump()},e=>{held=false;it.no(e);pump()})}return L}
const C=V.convert(JSON.parse(fs.readFileSync(process.env.V12_SRC,'utf8')));const P=X.policyFromV3(JSON.parse(fs.readFileSync(process.env.V3_SRC,'utf8')));const MYP=JSON.parse(fs.readFileSync(process.env.MYTHIC_SRC,'utf8'));const R=X.mythicRules(MYP);
const STRONG=Object.keys(D.MONSTERS).filter(k=>!D.MONSTERS[k].lab&&D.MONSTERS[k].atk).sort((a,b)=>D.MONSTERS[b].atk[1]-D.MONSTERS[a].atk[1])[0];/* 피해가 커야 MP 대체·감소 비율이 보임 (시험 설정) */
const CLS={sword:'sword',mage:'mage',archer:'archer',tao:'tao'};
async function run(cls,g,o){const ls=mkLs(),locks=mkLocks();const L=LAB.open({ls,locks});await LAB.newChar(L,D.CLASSES&&!D.CLASSES[cls]?'sword':cls).catch(()=>{});
 await L.SAVE.tx('lv',d=>{d.exp=GR.totalExpForLevel(20);GR.syncLevel(d,LAB.cfg());d.hp=null;const all=Object.values(D.SKILL).filter(q=>q.cls===d.cls&&['sub','main','power','ult'].includes(q.cat)).map(q=>q.id);d.skills=all.slice();d.owned=all.slice();return {ok:true}});
 await LAB.setFxPack(L,{name:'real',groups:[g],policy:P,rules:R});await LAB.startBattle(L);
 await L.SAVE.tx('setup',d=>{d.labBattle.spawn.forEach(m=>{if(o.strong)m.id=STRONG;m.hp=m.maxHp=o.monHp;if(o.rank)m.rank=o.rank});if(o.hurt){d.hp=Math.floor(d.labBattle.p0.maxHp/4);d.labBattle.p0.hp=d.hp;if(d.labBattle.p0.maxMp){d.mp=Math.floor(d.labBattle.p0.maxMp/4);d.labBattle.p0.mp=d.mp}}if(o.super)d.sg.g=100;return {ok:true}});
 const v0=()=>LAB.battleView(L);const pick=c=>v=>v.rec.skills.find(s=>D.SKILL[s].cat===c);
 if(g.kind==='special')await LAB.act(L,{kind:'fx3',id:g.id},v0().n,v0().rec.bid);
 if(o.super){const v=v0();await LAB.act(L,{kind:'super',mg:'success'},v.n,v.rec.bid)}
 for(let i=0;i<o.rounds;i++){let v=v0();if(!v||v.rec.end)break;if(v.B.phase==='player'){const r=await LAB.act(L,{kind:'atk',skill:pick(i%2?'main':'sub')(v),mg:'success'},v.n,v.rec.bid);if(!r.ok)break}v=v0();if(!v||v.rec.end)break;if(v.B.phase==='monster')await LAB.act(L,{kind:'def',tier:i%3?'fail':'evade'},v.n,v.rec.bid)}
 const d=LAB.read(L),rec=d.labBattle,B=LAB.rebuild(rec);const B0=LAB.rebuild((()=>{const r=JSON.parse(JSON.stringify(rec));delete r.fx3;r.acts.forEach(a=>delete a.fx3);return r})());
 const obs={hook:0,extra:0,mpBack:0,free:0,hpBack:0,shield:0,direct:0,win:rec.fx3win||null};
 B.log.forEach((l,i)=>{if(l.hits&&B0.log[i]&&B0.log[i].hits&&l.hits[0]&&B0.log[i].hits[0]&&l.hits[0].raw!==B0.log[i].hits[0].raw)obs.hook++});
 rec.acts.forEach(a=>{const f=a.fx3;if(!f)return;if(f.extra>0)obs.extra++;if(f.mpBack>0)obs.mpBack++;if(f.free)obs.free++;if(f.hpBack>0)obs.hpBack++;if(f.shieldUsed>0)obs.shield++;if(f.directHp>0)obs.direct++});
 return obs}
const NOT_LINKED=new Set(['critPp','accPp','evadePp','defPenPct','delayChance','enemyAtkDebuff','debuffPp','resistPp','maxHpPct','critTakenHeal','procPen','mythicResist','maxHpMul','maxMpMul','shadowStep']);
const why={critPp:'크리 확률 입력 없음',accPp:'명중 판정 없음',evadePp:'회피 확률 입력 없음(횟수형 초필살기만 연결)',defPenPct:'몬스터 방어 계산 입력 없음',delayChance:'행동 지연 상태 없음',enemyAtkDebuff:'몬스터 공격 약화 입력 없음',debuffPp:'약화 체계 없음',resistPp:'상태 이상 저항 판정 없음',
 maxHpPct:'최대 HP 증가 → 장비 교체 HP 증가 금지·스냅숏 정책과 충돌 검토 필요(보류)',critTakenHeal:'몬스터 공격 크리 판정 없음',procPen:'관통 입력 없음',mythicResist:'저항 판정 없음',maxHpMul:'최대 HP 증가 보류(위와 같음)',maxMpMul:'최대 MP 증가 보류',shadowStep:'회피 성공 이벤트는 방어 결과 evade 로만 — 연결 보류'};
(async()=>{const rows=[];
 const job=C.specials.concat(C.passives).map(x=>({src:x.id,kind:x.kind,cls:x.cls,job:x.job,text:x.text,g:Object.assign({id:'v12:'+x.id,kind:x.kind,life:x.kind==='special'?{dur:x.dur||3,cd:x.cd||3,maxStack:1}:null},(()=>{const c=F2.classify(x.text);return {effects:c.effects,unsupported:c.unsupported,status:c.status}})())}));
 const sup=X.superGroups(C).map(g=>({src:g.src,kind:'super',cls:g.cls,job:g.job,text:C.supers.find(s=>s.id===g.src).effect,g}));
 const my=[];for(const [slot,list] of Object.entries(MYP.slots))for(const c of list){const inst={slot,id:c.id,value:c.value_range[1],p:c.proc_chance_range?c.proc_chance_range[1]:null,policyVer:MYP.version,uid:'u-'+c.id};my.push({src:c.id,kind:'mythic',cls:'sword',job:slot,text:c.name_ko,g:X.mythicGroup(MYP,inst,inst.uid),check:X.mythicCheck(MYP,inst,{uid:inst.uid,slot,grade:'mythic'}).ok})}
 for(const it of job.concat(sup,my)){const types=it.g.effects.map(e=>e.type);
  const a=await run(it.cls,it.g,{strong:true,monHp:9999,rounds:12,rank:'최종 보스',super:it.kind==='super'});const b=await run(it.cls,it.g,{monHp:120,rounds:30,hurt:true,super:it.kind==='super'});
  const per={};for(const t of new Set(types)){let st;if(NOT_LINKED.has(t))st='연결 안 됨: '+(why[t]||'');else{const seen=({atkPct:a.hook,dmgPct:a.hook,rankDmgPct:a.hook,multiTargetDmgPct:a.hook,stackPerTurn:a.hook,critDmgPct:a.hook,chanceExtra:a.extra,extraHitPct:a.extra,mythicEcho:a.extra,nextAfterEvade:a.extra,nextAfterDefChance:a.extra,
   mpCostPct:a.mpBack,mythicDisc:a.mpBack,freeChance:a.free,takenPct:a.hpBack,eqReduce:a.hpBack,procReduce:a.hpBack,manaShield:a.hpBack,extraEvade:a.hpBack,shield:a.shield+a.hpBack,shieldPct:a.shield,directHealFromDmg:a.direct,healPct:(b.win&&b.win.hp)||0,
   postWinHeal:(b.win&&(b.win.hp+b.win.mp))||0,postWinHealFromDmg:(b.win&&b.win.hp)||0,winRegen:(b.win&&(b.win.hp+b.win.mp))||0})[t];st=seen>0?'실전 확인':'조건 미충족(짧은 시험 전투)'}per[t]=st}
  const linked=Object.values(per).filter(s=>s==='실전 확인').length;
  rows.push({src:it.src,kind:it.kind,cls:it.cls,job:it.job,text:it.text,analysis:it.g.status,unsupported:(it.g.unsupported||[]).map(u=>u.clause+' → '+u.why),effects:per,battle:!types.length?'없음(미지원)':linked===types.length?'실전 지원':linked?'실전 일부':'실전 미확인',mythicCheck:it.check})}
 const sum={};for(const r of rows){const k=r.kind;sum[k]=sum[k]||{total:0,analysis:{},battle:{}};sum[k].total++;sum[k].analysis[r.analysis]=(sum[k].analysis[r.analysis]||0)+1;sum[k].battle[r.battle]=(sum[k].battle[r.battle]||0)+1}
 fs.writeFileSync(process.env.OUT,JSON.stringify({note:'원본 효과를 격리 시험 전투에 하나씩 넣은 결과 (짧은 시험 전투, 확률 효과는 최대 굴림값). 분석 상태와 실전 상태를 따로 적음.',summary:sum,rows},null,1));console.log(JSON.stringify(sum,null,1))})();
