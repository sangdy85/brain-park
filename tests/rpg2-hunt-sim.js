// Phase 27.5-7 기본형 사냥 시뮬레이션 (CI 단계 아님, 보고서·Phase 28 성장 설계 자료용)
//   node tests/rpg2-hunt-sim.js [N] > docs/phase27-5-7-hunt-sim.json
// 실제 전투 로직(rpg2/battle.js)·보상·회복 규칙 그대로. 전투 수치는 바꾸지 않는다.
// 조건: 설정(운영 live / 테스트 test) × 보유(기본 보조 스킬만 starter / 전체 all) × 전략 × 방어 분포 × 미니게임 성공률 × 직업
// 결과: 사냥 승리(5회 모두) / 패배 / 미종료(한 전투가 최대 턴에 닿음 — 승리로 세지 않음)
const path=require('path');
const R=p=>require(path.join(__dirname,'../rpg2',p));
const RNG=R('rng.js'),RU=R('rules.js'),D=R('data.js');const BT=R('battle.js'),HU=R('hunt.js'),ST=R('store.js'),DEFM=R('defense.js');
const N=+process.argv[2]||40,MAX_TURNS=120,SEED0=27570;
const DEF={uniform:{fail:1,slight:1,normal:1,good:1,great:1,evade:1},realistic:{fail:.15,slight:.15,normal:.25,good:.2,great:.15,evade:.1},allGreat:{great:1},noDefense:{fail:1}};
const pickW=(r,w)=>{const ks=Object.keys(w),tot=ks.reduce((s,k)=>s+w[k],0);let x=r()*tot;for(const k of ks){x-=w[k];if(x<0)return k}return ks[ks.length-1]};
function hunt(o){const {cls,mode,own,strat,def,succ,seed}=o;RU.setMode(mode==='test'?'test':'live',{allSkills:own==='all'});const cfg=RU.cfg();const r=RNG.seeded(seed);
 const d=ST.load({getItem:()=>null});ST.chooseClass(d,cls,cfg);const owned=own==='all'?D.SKILLS.filter(s=>s.cls===cls).map(s=>s.id):d.owned.slice();
 const ids=D.CAT_ORDER.map(c=>D.SKILLS.find(s=>s.cls===cls&&s.cat===c&&owned.includes(s.id))).filter(Boolean).map(s=>s.id);ST.restoreAll(d,cfg);
 const h=HU.createBasic(r);const res={result:'win',battles:0,uses:0,mpUsed:0,minHp:d.hp,perBattle:[],lostAt:null};
 for(let e=0;e<h.encounters.length;e++){const enc=h.encounters[e];
  const B=BT.createBattle({rng:r,cfg,player:{cls,lv:d.lv,hp:d.hp,maxHp:ST.maxHp(d),mp:ST.curMp(d,cfg),maxMp:ST.maxMp(d,cfg),weaponAtk:ST.weaponAtk(d),def:ST.armorDef(d)},skills:ids,owned,monsters:enc.ids.map((id,i)=>HU.spawn(id,r,'m'+i))});
  let u=0;
  while(B.phase==='player'&&u<MAX_TURNS){const usable=ids.filter(id=>B.canUse(id).ok);if(!usable.length)break;
   const sid=strat==='strong'?usable[usable.length-1]:strat==='weak'?usable[0]:usable[Math.floor(r()*usable.length)];
   const st=B.begin(sid);if(!st||!st.ok)break;const mp0=B.player.mp;B.playerAttack(sid,r()<succ?'success':'fail');if(B.player.mp!=null&&mp0!=null)res.mpUsed+=mp0-B.player.mp;u++;
   if(B.phase==='monster'){B.monsterTurn(DEFM.gaugeReady(cfg)?pickW(r,DEF[def]):null);res.minHp=Math.min(res.minHp,B.player.hp)}}
  res.uses+=u;res.perBattle.push(u);d.hp=B.player.hp;if(B.manaOn)d.mp=B.player.mp;
  if(B.phase==='lose'){res.result='lose';res.lostAt=e+1;break}
  if(B.phase!=='win'){res.result='stalled';res.lostAt=e+1;break}
  res.battles++;ST.recoverWin(d,'w'+e,cfg)}
 res.maxHp=ST.maxHp(d);res.maxMp=ST.maxMp(d,cfg);return res}
const out={note:'자동 시뮬레이션. 어린이 실제 결과 아님. 전투 수치 변경 없음',N,MAX_TURNS,SEED0,seedRule:'seed = SEED0 + 조건 번호 × 1000 + 반복 번호',
 strategies:{strong:'쓸 수 있는 가장 높은 등급 스킬',weak:'가장 낮은 등급(보조) 스킬만',random:'쓸 수 있는 스킬 무작위'},defense:DEF,rows:[]};
let cond=0;
for(const mode of ['live','test'])for(const own of ['starter','all'])for(const strat of (own==='starter'?['strong']:['strong','weak','random']))for(const def of Object.keys(DEF))for(const succ of [0.5,0.7,0.9,1])for(const cls of D.CLASS_ORDER){cond++;
 const rs=[];for(let i=0;i<N;i++)rs.push(hunt({cls,mode,own,strat,def,succ,seed:SEED0+cond*1000+i}));
 const c=k=>rs.filter(x=>x.result===k).length,avg=f=>+(rs.reduce((s,x)=>s+f(x),0)/rs.length).toFixed(1);
 out.rows.push({mode,own,strat,def,succ,cls,win:c('win'),lose:c('lose'),stalled:c('stalled'),battlesAvg:avg(x=>x.battles),usesAvg:avg(x=>x.uses),mpUsedAvg:avg(x=>x.mpUsed),maxHp:rs[0].maxHp,maxMp:rs[0].maxMp,
  lostAtAvg:+(rs.filter(x=>x.lostAt).reduce((s,x)=>s+x.lostAt,0)/(rs.filter(x=>x.lostAt).length||1)).toFixed(1)})}
console.log(JSON.stringify(out));
