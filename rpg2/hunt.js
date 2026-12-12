/* 두뇌 RPG 리뉴얼 (Phase 25) · 사냥터(기본형·탐험형), 몬스터 생성, 보상
   - 보상(골드·경험치·드롭)은 전투 엔진과 분리한다. 지급은 store.pay()가 지급 키로 한 번만.
   - Phase 27: 기본형 5회·7마리, 탐험형 20×20·15마리·60초 재생성. 기존 진행 중 사냥은 구조 변경 없이 완료/복귀 가능.
   - 장비 실제 지급은 장비 명칭·능력치 미정(Phase 26 #17) → '미정 장비 상자'로 기록만 */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const D=isNode?require('./data.js'):root.BP2.DATA;
const {int,pick,chance}=RNG;
const E=D.EXPLORE;
let uidSeq=0;
const newId=(r,p)=>(p||'h')+Date.now().toString(36)+Math.floor(r()*1e9).toString(36)+(uidSeq++).toString(36);

/* 몬스터 한 마리: 체력은 범위 안에서 정하고, 실제 공격 피해만큼 줄어든다 */
function spawn(id,r,uid){const m=D.MONSTERS[id];if(!m)throw new Error('monster '+id);const hp=int(r,m.hp[0],m.hp[1]);return {uid:uid||id+'_'+(uidSeq++),id,hp,maxHp:hp}}
const poolLv=(lo,hi)=>Object.values(D.MONSTERS).filter(m=>m.lv>=lo&&m.lv<=hi&&!m.boss&&m.lab!==true).map(m=>m.id);

/* ---------- 기본형: 확정 5회 전투, 총 7마리 ---------- */
function createBasic(r){r=r||RNG.sys;
 const encounters=D.BASIC_PLAN.map(s=>({stage:s.id,ids:s.pick.flatMap(p=>Array.from({length:p.n||1},()=>p.fixed||pick(r,poolLv(p.lv[0],p.lv[1]))))}));
 return {version:2,mode:'basic',id:newId(r,'b'),encounters,at:0,done:false,pending:[]}}
function basicNext(h){if(h.done)return null;return h.encounters[h.at]||null}
function basicWin(h,at){if(h.done||at!==h.at||!basicNext(h))return false;h.at++;if(h.at>=h.encounters.length)h.done=true;return true}

/* ---------- 탐험형 ----------
   몬스터 종류·수는 고정, 최초 위치는 무작위로 서로 겹치지 않게 배치한다.
   앵커 주변 배회, 처치 후 60초에 같은 종류를 새 UID로 재생성.
   이전 저장(version 없음)은 기존 사냥을 유지하고 왕국 복귀 후 신규 규칙으로 시작. */
const DIRS={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const inMap=(m,x,y)=>x>=0&&y>=0&&x<m.W&&y<m.H;
const occupied=(m,x,y,except)=>m.player.x===x&&m.player.y===y||m.mons.some(q=>q!==except&&q.alive&&q.x===x&&q.y===y);
function createExplore(r,now){r=r||RNG.sys;now=Number.isFinite(now)?now:Date.now();
 const W=E.w,H=E.h,player={x:Math.floor(W/2),y:H-1},id=newId(r,'e'),mons=[],cells=[];
 for(let y=0;y<H-2;y++)for(let x=0;x<W;x++)cells.push({x,y});
 const positions=RNG.shuffle(r,cells);let i=0;
 for(const [kind,n] of Object.entries(E.counts))for(let k=0;k<n;k++){const pos=positions[i],slot=i++,uid=id+'-s'+slot+'-g0';
  mons.push(Object.assign(spawn(kind,r,uid),pos,{slot,generation:0,anchor:{...pos},alive:true,respawnAt:null}))}
 return {version:2,mode:'explore',id,W,H,player,mons,done:false,pending:[],nextWanderAt:now+E.wanderMs}}
function exMove(m,dir){if(m.done)return false;const d=DIRS[dir];if(!d)return false;const x=m.player.x+d[0],y=m.player.y+d[1];
 if(!inMap(m,x,y))return false;m.player.x=x;m.player.y=y;return true}
const near=(m,mon)=>dist(m.player,mon)<=1;
function exNear(m){return m.mons.filter(x=>x.alive&&near(m,x))}
function exSelect(m,uid){const mon=m.mons.find(x=>x.uid===uid);if(!mon||!mon.alive||!near(m,mon)||m.done)return null;return mon}
function exWin(m,uid,now){const mon=m.mons.find(x=>x.uid===uid);if(!mon||!mon.alive||m.done)return false;mon.alive=false;
 if(m.version===2){mon.respawnAt=(Number.isFinite(now)?now:Date.now())+E.respawnMs}
 else if(!m.mons.some(x=>x.alive))m.done=true;
 return true}
function respawnCell(m,mon){const a=mon.anchor;if(!occupied(m,a.x,a.y,mon))return a;
 for(let d=1;d<=E.wanderRadius;d++)for(let y=a.y-d;y<=a.y+d;y++)for(let x=a.x-d;x<=a.x+d;x++)
  if(dist({x,y},a)===d&&inMap(m,x,y)&&!occupied(m,x,y,mon))return {x,y};
 return null}
function exTick(m,now,r){if(!m||m.mode!=='explore'||m.version!==2||m.done)return false;now=Number.isFinite(now)?now:Date.now();r=r||RNG.sys;let changed=false;const fresh=new Set();
 for(const mon of m.mons){if(mon.alive||mon.respawnAt==null||now<mon.respawnAt)continue;const pos=respawnCell(m,mon);if(!pos)continue;
  const gen=mon.generation+1,uid=m.id+'-s'+mon.slot+'-g'+gen;
  Object.assign(mon,spawn(mon.id,r,uid),pos,{generation:gen,alive:true,respawnAt:null});fresh.add(mon);changed=true}
 if(now>=m.nextWanderAt){m.nextWanderAt=now+E.wanderMs;changed=true;
  for(const mon of m.mons){if(!mon.alive||fresh.has(mon))continue;
   const choices=Object.values(DIRS).map(([dx,dy])=>({x:mon.x+dx,y:mon.y+dy})).filter(p=>inMap(m,p.x,p.y)&&dist(p,mon.anchor)<=E.wanderRadius&&!occupied(m,p.x,p.y,mon));
   if(choices.length){const pos=pick(r,choices);mon.x=pos.x;mon.y=pos.y}}
 }
 return changed}
 
/* ---------- 보상 (명세 21) ----------
   골드는 범위 안에서, 경험치는 고정. 드롭은 확률 판정만 하고, 장비 정의가 없어서 '미정 장비 상자'로 기록한다(17) */
/* Phase 28.7-2: o = {rv, cls, owned, kills, skillRng}
   - rv 1 (업데이트 전 전투)은 그때의 처치 경험치. 골드·장비 드롭은 같은 난수 r 로 (기존 순서 그대로)
   - 스킬 드롭은 장비와 따로, 별도 난수 skillRng 한 번 (판정 ID·처치 UID 씨앗 → 다시 열어도 같은 결과, 판정 기록에 저장되어 다시 굴리지 않음)
     owned: 이 처치 전까지 가진 스킬 (같은 판정 앞 처치에서 얻은 것 포함), kills: 이 처치 전까지 이 몬스터 처치 수 (기록용, 확정 판정에는 안 씀)
     2026-12-10 사용자 확정: 스켈레톤은 처치 기록과 관계없이 지금 직업의 메인 스킬을 갖고 있지 않으면 확정 지급 (first).
       가지고 있으면 기존 30% 판정 → 이미 가짐(dup, 지급 없음). 신규·기존 캐릭터 같음. 접속만으로 지급하지 않고 실제 처치 때만.
       판정 결과는 판정 기록(저널)에 저장되어 복구 때 다시 계산하지 않는다 (이미 기록된 과거 보상은 바뀌지 않음)
     결과 rw.skill = {id, cat, first(미보유 메인 확정), dup(이미 가짐 → 지급 없음)} 또는 없음 */
function rollReward(id,r,o){o=o||{};const m=D.monStat(id,o.rv===1?1:D.RULE_VERSION);const rw={gold:int(r,m.gold[0],m.gold[1]),exp:m.exp,drop:null};
 if(m.drop&&chance(r,m.drop.p)){const d=pick(r,m.drop.pool);rw.drop={lv:d.lv,kind:d.kind,from:id,slots:D.DROP_KIND_SLOTS[d.kind],pending:17}}
 const sd=D.SKILL_DROP[id];
 if(sd&&o.cls&&o.skillRng){const sk=D.dropSkillOf(o.cls,sd.cat);const roll=o.skillRng();
  const own=!!sk&&(o.owned instanceof Set?o.owned.has(sk.id):Array.isArray(o.owned)&&o.owned.includes(sk.id));
  const first=!!sd.first&&!!sk&&!own;   /* 미보유 확정이 일반 30% 판정보다 먼저 (난수는 늘 한 번만 소비 → 씨앗 순서 그대로) */
  if(sk&&(first||roll<sd.p))rw.skill={id:sk.id,cat:sd.cat,first,dup:own}}
 return rw}
/* 한 판정의 처치 보상 목록 (ui·검사 공용). kills: [{uid,id}] 처치 순서, G: 판정 전 캐릭터, seedOf: 씨앗 함수, key: 전투 키.
   앞 처치의 스킬 획득·처치 수를 다음 처치 판정에 반영한다 (같은 스킬 두 번 없음: 광역으로 스켈레톤 여럿을 동시에 처치해도 앞 처치만 확정, 뒤 처치는 이미 가짐) */
function rollKills(kills,G,o){const owned=new Set((G&&G.owned)||[]),cnt=Object.assign({},(G&&G.kills)||{}),out=[];
 for(const k of kills){const rw=rollReward(k.id,RNG.seeded(o.seedOf(`${o.key}:${k.uid}`)),{rv:o.rv,cls:G&&G.cls,owned,kills:cnt[k.id]|0,skillRng:RNG.seeded(o.seedOf(`${o.key}:${k.uid}:skill`))});
  rw.mon=k.id;if(rw.skill&&!rw.skill.dup)owned.add(rw.skill.id);cnt[k.id]=(cnt[k.id]|0)+1;out.push([`${o.key}:${k.uid}`,rw])}
 return out}

const API={spawn,poolLv,createBasic,basicNext,basicWin,createExplore,exMove,exNear,exSelect,exWin,exTick,rollReward,rollKills,DIRS};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).HUNT=API;
})(typeof window!=='undefined'?window:globalThis);
