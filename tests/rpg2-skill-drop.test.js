// Phase 28.7-2 스킬 획득 — 순수 로직 검사 (Node, 결정론적 난수)
// 확률 경계, 스켈레톤 미보유 메인 확정(처치 기록 무관, 2026-12-10)·보유 시 30%, 직업 일치, 중복 없음(교환 없음), 광역 동시 처치, 장비·스킬 동시, 스킬·레벨업 동시,
// 판정 기록에 확정(다시 굴리지 않음), 저장 실패 뒤 다시 시도, 쓰기마다 강제 종료 → 복구 = 기준, 다중 탭, 기존 캐릭터 호환, 관측 확률(보고용)
const {check,done}=require('./_util');
const D=require('../rpg2/data.js'),HU=require('../rpg2/hunt.js'),RNG=require('../rpg2/rng.js'),ST=require('../rpg2/store.js'),REC=require('../rpg2/recovery.js'),RU=require('../rpg2/rules.js');
const J=x=>JSON.stringify(x);RU.setMode('test');const cfg=RU.cfg();
const mk=(cls,o)=>{const G=ST.defaults();ST.chooseClass(G,cls,cfg);return Object.assign(G,o||{})};
const roll=(id,v,o)=>HU.rollReward(id,RNG.seeded(1),Object.assign({cls:'mage',owned:['mage_missile'],kills:5,skillRng:RNG.fixed([v])},o||{}));

/* 확률 경계 (난수 < 확률 이면 획득) */
{const T={golem:.15,orc:.2,goblinKing:.25};
 for(const [id,p] of Object.entries(T)){const a=roll(id,p-1e-9),b=roll(id,p);check(a.skill&&!a.skill.dup&&!b.skill,`${D.MONSTERS[id].n} ${p*100}%: 난수 ${p}-ε 획득, ${p} 없음`)}
 /* 스켈레톤 30% 경계는 메인 보유 캐릭터에서만 의미가 있다 (미보유는 확정). 당첨이면 이미 가짐(dup) */
 {const o={owned:['mage_missile','mage_fireball']},a=roll('skeleton',.3-1e-9,o),b=roll('skeleton',.3,o);check(a.skill&&a.skill.dup&&!b.skill,'스켈레톤 30% (메인 보유): 난수 0.3-ε 당첨(이미 가짐), 0.3 없음');}
 check(!roll('slime',0).skill&&!roll('goblin',0).skill,'슬라임·고블린: 스킬 없음 (0%)');
 check(!HU.rollReward('golem',RNG.seeded(1)).skill,'직업·별도 난수를 안 주면 스킬 판정 없음 (예전 호출 호환)');}
/* 스켈레톤 미보유 메인 확정 (2026-12-10 사용자 확정: 처치 기록과 관계없이 지금 직업 메인 스킬이 없으면 확정)
   기대값 변경 근거: 28.7-2 처음 규칙은 '처치 기록 0 일 때만 확정, 1 이상은 30%' 였다. 이 검사는 예전에 b(처치 1, 메인 없음)를 '없음'으로 기대했다 */
{const a=roll('skeleton',.99,{kills:0}),b=roll('skeleton',.99,{kills:1}),c=roll('skeleton',.99,{kills:57});
 check(a.skill&&a.skill.first&&!a.skill.dup&&a.skill.id==='mage_fireball'&&b.skill&&b.skill.first&&!b.skill.dup&&c.skill&&c.skill.first,'스켈레톤: 메인 스킬이 없으면 처치 기록 0·1·57 모두 확정 (난수 .99와 관계없이)');
 const own=['mage_missile','mage_fireball'],d=roll('skeleton',.99,{owned:own,kills:0}),e=roll('skeleton',.3-1e-9,{owned:own}),f=roll('skeleton',.3,{owned:own});
 check(!d.skill&&e.skill&&e.skill.dup&&!e.skill.first&&!f.skill,'메인 스킬을 이미 가짐: 확정 없음, 기존 30% 판정 유지 (당첨이어도 이미 가짐 → 지급 없음)');}
/* 기본 직업 4종 × (처치 기록 없음 / 처치 기록 있으나 메인 없음 / 메인 보유) — 실제 지급(store.pay)까지 */
{const M={mage:'mage_fireball',archer:'archer_triple',sword:'sword_x',tao:'tao_lotus'};const bad=[];
 for(const [cls,main] of Object.entries(M)){
  for(const [lab,o,want] of [['기록 없음',{},1],['기록 있음·메인 없음',{kills:{skeleton:4}},1],['메인 보유',{kills:{skeleton:2},owned:null},0]]){
   const G=mk(cls,o.kills?{kills:o.kills}:{});if(o.owned===null)G.owned.push(main);const before=G.owned.slice(),sk0=J(G.skills);
   const pays=HU.rollKills([{uid:'m0',id:'skeleton'}],G,{key:'h4c:'+cls+lab,seedOf:REC.seedOf,rv:2});
   for(const [k,rw] of pays)ST.pay(G,k,rw,cfg);
   const got=G.owned.filter(x=>x===main).length,s=pays[0][1].skill;
   if(want&&!(got===1&&s&&s.first&&!s.dup&&G.owned.length===before.length+1))bad.push({cls,lab,owned:G.owned,s});
   if(!want&&!(got===1&&G.owned.length===before.length&&(!s||s.dup)))bad.push({cls,lab,owned:G.owned,s});
   if(J(G.skills)!==sk0)bad.push({cls,lab,auto:G.skills})}}
 check(!bad.length,'4직업 × 3경우: 메인 없으면 확정 1개 지급, 있으면 중복 지급 없음, 자동 장착 없음 '+J(bad));}
/* 같은 판정 스켈레톤 3마리 (기록 있음·메인 없음) → 메인 1개 */
{const G=mk('sword',{kills:{skeleton:9}});const pays=HU.rollKills([0,1,2].map(i=>({uid:'m'+i,id:'skeleton'})),G,{key:'h3s:1',seedOf:REC.seedOf,rv:2});
 const s=pays.map(([,rw])=>rw.skill);for(const [k,rw] of pays)ST.pay(G,k,rw,cfg);
 check(s[0]&&s[0].first&&s.slice(1).every(x=>!x||(x.dup&&!x.first))&&G.owned.filter(x=>x==='sword_x').length===1&&G.kills.skeleton===12,'광역으로 스켈레톤 3마리 동시 처치 (기록 9): 앞 처치만 확정, 뒤는 이미 가짐 → 메인 1개, 처치 +3 '+J(s));}
/* 옛 규칙 버전(rv 1) 전투도 같은 판정 (스킬 판정은 규칙 버전과 무관, 경험치만 rv 따름) */
{const G=mk('tao',{kills:{skeleton:2}});const p1=HU.rollKills([{uid:'m0',id:'skeleton'}],G,{key:'hr1:1',seedOf:REC.seedOf,rv:1})[0][1];
 check(p1.skill&&p1.skill.first&&p1.skill.id==='tao_lotus'&&p1.exp===D.monStat('skeleton',1).exp,'rv 1 전투의 스켈레톤: 메인 확정 + 그때 경험치 ('+p1.exp+')');}
/* 직업별 대상 */
{const W={sword:['sword_x','sword_earth','sword_flash'],mage:['mage_fireball','mage_bigfire','mage_meteor'],archer:['archer_triple','archer_rain','archer_frozen'],tao:['tao_lotus','tao_dragon','tao_taiji']};
 for(const [cls,[m,p,u]] of Object.entries(W)){const o={cls,owned:[]};check(roll('skeleton',0,o).skill.id===m&&roll('golem',0,o).skill.id===p&&roll('orc',0,o).skill.id===p&&roll('goblinKing',0,o).skill.id===u,`${D.CLASSES[cls].n}: 메인 ${D.SKILL[m].n}·강화 ${D.SKILL[p].n}·필살기 ${D.SKILL[u].n}`)}}
/* 중복: 지급 없음, 교환 없음 */
{const rw=roll('golem',0,{owned:['mage_missile','mage_bigfire']});check(rw.skill&&rw.skill.dup&&rw.skill.id==='mage_bigfire','이미 가진 스킬 → dup 표시');
 const G=mk('mage');G.owned.push('mage_bigfire');const g0=G.gold,e0=G.exp,o0=J(G.owned);ST.pay(G,'k1',Object.assign({mon:'golem'},rw),cfg);
 check(J(G.owned)===o0&&G.gold===g0+rw.gold&&G.exp===e0+rw.exp,'중복 스킬: 보유 그대로, 골드·경험치는 처치 보상만 (교환 없음)');
 const G2=mk('mage');ST.pay(G2,'k2',{gold:1,exp:1,mon:'golem',skill:{id:'mage_bigfire',cat:'power'}},cfg);ST.pay(G2,'k2',{gold:1,exp:1,mon:'golem',skill:{id:'mage_bigfire',cat:'power'}},cfg);
 check(J(G2.owned)===J(['mage_missile','mage_bigfire'])&&J(G2.skills)===J(['mage_missile']),'획득: 보유 목록에만 (자동 장착 없음), 같은 지급 키 두 번이어도 한 번');
 const G3=mk('mage');ST.pay(G3,'k3',{gold:1,exp:1,mon:'golem',skill:{id:'sword_earth',cat:'power'}},cfg);check(!G3.owned.includes('sword_earth'),'다른 직업 스킬은 보유되지 않음 (방어)');}
/* 광역으로 스켈레톤 2마리 동시 처치 */
{const G=mk('archer');const pays=HU.rollKills([{uid:'m0',id:'skeleton'},{uid:'m1',id:'skeleton'}],G,{key:'hA:3',seedOf:REC.seedOf,rv:2});
 const s=pays.map(([,rw])=>rw.skill);check(s[0]&&s[0].first&&!s[0].dup&&s[0].id==='archer_triple'&&(!s[1]||(s[1].dup&&!s[1].first)),'같은 판정 스켈레톤 2마리: 앞 처치만 첫 처치 확정, 뒤 처치는 이미 가짐(dup) 또는 없음 '+J(s));
 const e={id:'bA:a1',kind:'atk',ch:{hp:40,mp:20,pays,record:null}};G.hunt={mode:'basic',id:'hA',at:3,encounters:[],done:false};const r=REC.apply(G,'bA',e,cfg);
 check(G.owned.filter(x=>x==='archer_triple').length===1&&G.kills.skeleton===2&&J(r.skills)===J(['archer_triple']),'반영: 메인 1번, 처치 2');
 const again=HU.rollKills([{uid:'m0',id:'skeleton'},{uid:'m1',id:'skeleton'}],mk('archer'),{key:'hA:3',seedOf:REC.seedOf,rv:2});check(J(again)===J(pays),'같은 전투 키·처치 UID → 같은 결과 (새로고침으로 다시 굴릴 수 없음)');}
/* 장비·스킬 동시 (별도 판정) + 스킬·레벨업 동시 */
{let both=null;for(let s=0;s<5000&&!both;s++){const pays=HU.rollKills([{uid:'m0',id:'goblinKing'}],mk('sword',{kills:{skeleton:1}}),{key:'h'+s+':4',seedOf:REC.seedOf,rv:2});const rw=pays[0][1];if(rw.drop&&rw.skill)both={s,pays}}
 check(!!both,'장비 상자와 필살기가 같은 처치에서 함께 나올 수 있음 (서로 다른 판정) seed '+(both&&both.s));
 const G=mk('sword',{exp:40,kills:{skeleton:1},hp:3});G.hunt={mode:'basic',id:'h'+both.s,at:4,encounters:[],done:false};
 const r=REC.apply(G,'bK',{id:'bK:a1',kind:'atk',ch:{hp:3,mp:5,pays:both.pays,record:null}},cfg);
 check(r.lvUp&&r.lvUp.to===2&&G.hp===92&&G.owned.includes('sword_flash')&&G.drops.length===1&&J(r.skills)===J(['sword_flash']),'스킬·장비·레벨업 한 판정: 섬광검 보유, 장비 상자 1, Lv2 완전 회복');
 let n=0;for(let s=0;s<20000;s++){const a=HU.rollKills([{uid:'m0',id:'goblinKing'}],mk('sword'),{key:'x'+s,seedOf:REC.seedOf,rv:2})[0][1];if(a.skill&&a.drop)n++}
 check(n>0&&Math.abs(n/20000-.025)<.006,`장비 10% × 필살기 25% 독립 → 동시 약 2.5% (관측 ${(n/200).toFixed(2)}%)`);}

/* 판정 기록 → 저장 실패·강제 종료·다중 탭 */
class Crash extends Error{}
function mkLs(){const m=new Map();let n=0;const L={plan:null,crashed:false,get writes(){return n},
 tick(){if(L.crashed)throw new Crash('dead');n++;const p=L.plan;if(p&&p.at===n){if(p.kind==='crash'){L.crashed=true;throw new Crash('x')}const e=new Error('Quota');e.name='QuotaExceededError';throw e}},
 getItem:k=>m.has(k)?m.get(k):null,setItem(k,v){L.tick();m.set(k,String(v))},removeItem(k){L.tick();m.delete(k)}};return L}
const ops=ls=>({load:()=>{const r=ST.loadSafe(ls);return r.status==='broken'?null:r.d},save:G=>ST.saveSafe(ls,G)});
function scen(ls,pre){const G=mk('tao',Object.assign({exp:40},pre||{}));G.hunt={mode:'basic',id:'hS',at:1,encounters:[{ids:['skeleton']},{ids:['skeleton','skeleton']}],done:false};ST.saveSafe(ls,G);
 const pays=HU.rollKills([{uid:'m0',id:'skeleton'},{uid:'m1',id:'skeleton'}],G,{key:'hS:1',seedOf:REC.seedOf,rv:2});
 const bs={v:1,cls:'tao',battleId:'bS',key:'hS:1',ids:['skeleton','skeleton'],hunt:{mode:'basic',hid:'hS',at:1},startedAt:0,seq:0,owner:'A',B:{rv:2,phase:'player',turn:1,mons:[],player:{lv:1,hp:9,mp:30}},cur:null,next:null,def:null,pend:null,done:[],_replace:true};
 REC.write(ls,bs,'A');delete bs._replace;return {bs,entry:{id:'bS:a1',kind:'atk',ch:{hp:9,mp:30,pays,record:null}}}}
const view=G=>({lv:G.lv,exp:G.exp,hp:G.hp,owned:G.owned,gold:G.gold,kills:G.kills,paid:Object.keys(G.paid).sort()});
let ref;{const ls=mkLs();const {bs,entry}=scen(ls);const w=REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)});ref=view(ops(ls).load());
 check(w.ok&&J(w.skills)===J(['tao_lotus'])&&ref.owned.includes('tao_lotus')&&ref.lv===2,'기준: 스켈레톤 2마리 → 연꽃 손바닥 획득 + Lv2 '+J(ref))}
{const bad=[];let N=0;for(let at=1;at<=8;at++){const ls=mkLs();const {bs,entry}=scen(ls);const w0=ls.writes;ls.plan={kind:'crash',at:w0+at};let cr=false;
  try{REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)})}catch(e){if(!(e instanceof Crash))throw e;cr=true}cr=cr||ls.crashed;ls.plan=null;ls.crashed=false;if(!cr)continue;N++;
  for(let k=0;k<2;k++){const G=ops(ls).load();const r=REC.read(ls);const rc=REC.reconcile(G,r.bs,cfg);if(rc.changed)ST.saveSafe(ls,G)}
  const v=view(ops(ls).load()),r=REC.read(ls);const ok=r.bs&&r.bs.pend?J(v)===J(ref):(J(v)===J(ref)||(v.lv===1&&J(v.owned)===J(['tao_ki'])));if(!ok)bad.push({at,v})}
 check(N>=2&&!bad.length,`스킬 보상 판정 쓰기 ${N}곳 강제 종료 → 다시 열어 반영 = 기준 (스킬 1번, 다시 굴리지 않음) `+J(bad))}
{const bad=[];for(let at=1;at<=8;at++){const ls=mkLs();const {bs,entry}=scen(ls);const w0=ls.writes;ls.plan={kind:'quota',at:w0+at};
  const w=REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)});ls.plan=null;if(!w.ok){const w2=REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)});if(!w2.ok)bad.push({at,w2})}
  const v=view(ops(ls).load());if(J(v)!==J(ref))bad.push({at,v})}
 check(!bad.length,'저장 공간 부족 → 실패 알림 → 다시 시도 = 기준 (스킬 중복 0) '+J(bad))}
{const ls=mkLs();const {bs,entry}=scen(ls);const A=ops(ls).load();REC.apply(A,'bS',entry,cfg);ST.saveSafe(ls,A);const B=ops(ls).load();const r=REC.apply(B,'bS',entry,cfg);
 check(!r.applied&&B.owned.filter(x=>x==='tao_lotus').length===1,'다른 탭이 같은 판정: 이미 반영 → 스킬 중복 없음');}

/* 처치 기록이 있지만 메인이 없는 기존 캐릭터(스켈레톤 5): 저장 쓰기마다 강제 종료·저장 실패 뒤 다시 시도 → 메인 1번, 처치 +2 */
{const pre={kills:{skeleton:5}};let ref2;{const ls=mkLs();const {bs,entry}=scen(ls,pre);const w=REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)});ref2=view(ops(ls).load());
  check(w.ok&&J(w.skills)===J(['tao_lotus'])&&ref2.owned.filter(x=>x==='tao_lotus').length===1&&ref2.kills.skeleton===7,'기존 캐릭터 기준: 스켈레톤 2마리 → 연꽃 손바닥 1번, 처치 5→7 '+J(ref2))}
 const bad=[];let N=0;for(let at=1;at<=8;at++){const ls=mkLs();const {bs,entry}=scen(ls,pre);const w0=ls.writes;ls.plan={kind:'crash',at:w0+at};let cr=false;
  try{REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)})}catch(e){if(!(e instanceof Crash))throw e;cr=true}cr=cr||ls.crashed;ls.plan=null;ls.crashed=false;if(!cr)continue;N++;
  for(let k=0;k<2;k++){const G=ops(ls).load();const r=REC.read(ls);const rc=REC.reconcile(G,r.bs,cfg);if(rc.changed)ST.saveSafe(ls,G)}
  const v=view(ops(ls).load()),r=REC.read(ls);const ok=r.bs&&r.bs.pend?J(v)===J(ref2):(J(v)===J(ref2)||(v.lv===1&&J(v.owned)===J(['tao_ki'])&&v.kills.skeleton===5));if(!ok)bad.push({at,v})}
 const bad2=[];for(let at=1;at<=8;at++){const ls=mkLs();const {bs,entry}=scen(ls,pre);const w0=ls.writes;ls.plan={kind:'quota',at:w0+at};
  const w=REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)});ls.plan=null;if(!w.ok){const w2=REC.commit(ls,bs,entry,{tab:'A',cfg,...ops(ls)});if(!w2.ok)bad2.push({at,w2})}
  const v=view(ops(ls).load());if(J(v)!==J(ref2))bad2.push({at,v})}
 check(N>=2&&!bad.length&&!bad2.length,`기존 캐릭터: 보상 저장 쓰기 ${N}곳 강제 종료·8곳 저장 실패 뒤 다시 시도 → 기준과 같음 (메인 중복 0) `+J({bad,bad2}))}
/* 기존 캐릭터 호환: 접속만으로 지급 없음, 다음 실제 스켈레톤 처치에서 확정
   기대값 변경 근거 (2026-12-10 사용자 확정): 예전 기대는 '다음 처치는 30% 판정 (난수 .5 → 없음)' 이었다 */
{const ls=mkLs();const old=mk('mage',{kills:{skeleton:3},exp:100});ST.saveSafe(ls,old);const G=ops(ls).load();ST.saveSafe(ls,G);const G2=ops(ls).load();
 check(J(G2.owned)===J(['mage_missile']),'스켈레톤 처치 기록이 있고 메인 스킬이 없는 기존 캐릭터: 불러오기·저장만으로는 지급 없음');
 const rw=HU.rollReward('skeleton',RNG.seeded(1),{cls:'mage',owned:G2.owned,kills:G2.kills.skeleton,skillRng:RNG.fixed([.5])});check(rw.skill&&rw.skill.first&&rw.skill.id==='mage_fireball'&&!rw.skill.dup,'다음 실제 스켈레톤 처치: 메인 스킬 확정 (난수 .5 여도)');}
/* 이미 확정된 과거 판정 기록은 다시 계산하지 않음: 예전 규칙으로 '없음'이 기록된 판정을 복구해도 스킬이 생기지 않음 */
{const G=mk('archer',{kills:{skeleton:1}});G.hunt={mode:'basic',id:'hOld',at:2,encounters:[],done:false};
 const oldPays=[['hOld:2:m0',{gold:3,exp:18,drop:null,mon:'skeleton'}]];const r=REC.apply(G,'bOld',{id:'bOld:a1',kind:'atk',ch:{hp:40,mp:20,pays:oldPays,record:null}},cfg);
 check(r.applied&&!G.owned.includes('archer_triple')&&G.kills.skeleton===2&&!r.skills.length,'예전에 기록된 판정(스킬 없음) 복구 → 기록 그대로 반영, 메인 소급 없음');}

/* 관측 확률 (보고용: 넓은 허용 범위, 시드 고정) */
/* 스켈레톤은 메인 보유 캐릭터로 30% 판정을 관측 (미보유는 확정이라 확률 관측 대상이 아님) */
{const N=40000,obs={};const who=id=>{const G=mk('mage',{kills:{skeleton:1}});if(id==='skeleton')G.owned.push('mage_fireball');return G};
 for(const id of ['skeleton','golem','orc','goblinKing']){let k=0;for(let s=0;s<N;s++){const a=HU.rollKills([{uid:'m0',id}],who(id),{key:'q'+s,seedOf:REC.seedOf,rv:2})[0][1];if(a.skill)k++}obs[id]=k/N}
 const P={skeleton:.3,golem:.15,orc:.2,goblinKing:.25};const sd=id=>Math.sqrt(P[id]*(1-P[id])/N);
 console.log('  · 관측 스킬 드롭 (시드 0~'+(N-1)+'): '+Object.entries(obs).map(([id,v])=>`${id} ${(v*100).toFixed(2)}% (설정 ${P[id]*100}%, 차이 ${((v-P[id])*100).toFixed(2)}%p)`).join(' · '));
 check(Object.keys(P).every(id=>Math.abs(obs[id]-P[id])<5*sd(id)),'관측 확률이 설정 확률의 ±5σ 안 (고정 시드)');}
done('rpg2-skill-drop');
