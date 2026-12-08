/* 두뇌 RPG 리뉴얼 (Phase 25) · 사냥터(기본형·탐험형), 몬스터 생성, 보상
   - 보상(골드·경험치·드롭)은 전투 엔진과 분리한다. 지급은 store.pay()가 지급 키로 한 번만.
   - Phase 26: 사냥터 구조는 Phase 27 에서 바뀐다(구성은 이미 확정, 구현은 다음 단계). 이번에는 Phase 25 구현을 그대로 두고 later 표시만 붙인다.
   - 장비 실제 지급은 장비 명칭·능력치 미정(Phase 26 #17) → '미정 장비 상자'로 기록만 */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const D=isNode?require('./data.js'):root.BP2.DATA;
const {int,pick,chance}=RNG;
const rulesOf=o=>Object.assign({middleSpawn:null,explore:null},o||{});
let uidSeq=0;
const newId=(r,p)=>(p||'h')+Date.now().toString(36)+Math.floor(r()*1e9).toString(36)+(uidSeq++).toString(36);

/* 몬스터 한 마리: 체력은 범위 안에서 정하고, 실제 공격 피해만큼 줄어든다 */
function spawn(id,r,uid){const m=D.MONSTERS[id];if(!m)throw new Error('monster '+id);const hp=int(r,m.hp[0],m.hp[1]);return {uid:uid||id+'_'+(uidSeq++),id,hp,maxHp:hp}}
const poolLv=(lo,hi)=>Object.values(D.MONSTERS).filter(m=>m.lv>=lo&&m.lv<=hi&&!m.boss).map(m=>m.id);

/* ---------- 기본형 ----------
   첫 전투: 레벨 1 한 마리 → 중간: 레벨 1~4 무작위 3마리 → 마지막: 고블린 킹 + 레벨 1~2 한 마리.
   encounters: 전투 목록(전투마다 몬스터 id 배열). 모두 처치하면 클리어 */
function createBasic(r,rules){rules=rulesOf(rules);r=r||RNG.sys;const pending=[];
 const first=[pick(r,poolLv(1,1))];
 const mid=[0,1,2].map(()=>pick(r,poolLv(1,4)));
 const fin=['goblinKing',pick(r,poolLv(1,2))];
 const how=rules.middleSpawn||'together';
 const encounters=[{stage:'first',ids:first}].concat(how==='sequential'?mid.map(id=>({stage:'middle',ids:[id]})):[{stage:'middle',ids:mid}],[{stage:'final',ids:fin}]);
 return {mode:'basic',id:newId(r,'b'),encounters,at:0,done:false,pending,later:'basicPlan'}}
function basicNext(h){if(h.done)return null;return h.encounters[h.at]||null}
// 전투에서 이기면 다음으로. 마지막까지 이기면 클리어
function basicWin(h,at){if(h.done||at!==h.at)return false;h.at++;if(h.at>=h.encounters.length)h.done=true;return true}

/* ---------- 탐험형 (임시 맵) ----------
   맵 크기·몬스터 수·재생성·끝나는 조건은 아직 정해지지 않았다(14) → 임시: 9×7 칸, 몬스터 6마리(레벨 1~4), 재생성 없음.
   플레이어는 아래쪽(왕국 쪽)에서 시작해 한 칸씩 움직이고, 붙어 있는(같은 칸·상하좌우) 몬스터를 골라 싸운다 */
function createExplore(r,rules){rules=rulesOf(rules);r=r||RNG.sys;const ex=rules.explore||{};
 const W=ex.w||D.PROVISIONAL.exploreW,H=ex.h||D.PROVISIONAL.exploreH,N=ex.monsters||D.PROVISIONAL.exploreMonsters;
 const player={x:Math.floor(W/2),y:H-1},used=new Set([player.x+','+player.y,player.x+','+(player.y-1)]),mons=[];
 let g=0;while(mons.length<N&&g++<500){const x=int(r,0,W-1),y=int(r,0,H-3),k=x+','+y;if(used.has(k))continue;used.add(k);
  const id=pick(r,poolLv(1,4));mons.push(Object.assign(spawn(id,r),{x,y,alive:true}))}
 return {mode:'explore',id:newId(r,'e'),W,H,player,mons,done:false,pending:[],later:'explore'}}
const DIRS={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
function exMove(m,dir){if(m.done)return false;const d=DIRS[dir];if(!d)return false;const x=m.player.x+d[0],y=m.player.y+d[1];
 if(x<0||y<0||x>=m.W||y>=m.H)return false;m.player.x=x;m.player.y=y;return true}
const near=(m,mon)=>Math.abs(mon.x-m.player.x)+Math.abs(mon.y-m.player.y)<=1;
function exNear(m){return m.mons.filter(x=>x.alive&&near(m,x))}
// 몬스터 고르기: 살아 있고 붙어 있어야 한다 → 그 몬스터 한 마리와 전투
function exSelect(m,uid){const mon=m.mons.find(x=>x.uid===uid);if(!mon||!mon.alive||!near(m,mon)||m.done)return null;return mon}
function exWin(m,uid){const mon=m.mons.find(x=>x.uid===uid);if(!mon||!mon.alive)return false;mon.alive=false;if(!m.mons.some(x=>x.alive))m.done=true;return true}

/* ---------- 보상 (명세 21) ----------
   골드는 범위 안에서, 경험치는 고정. 드롭은 확률 판정만 하고, 장비 정의가 없어서 '미정 장비 상자'로 기록한다(17) */
function rollReward(id,r){const m=D.MONSTERS[id];const rw={gold:int(r,m.gold[0],m.gold[1]),exp:m.exp,drop:null};
 if(m.drop&&chance(r,m.drop.p)){const d=pick(r,m.drop.pool);rw.drop={lv:d.lv,kind:d.kind,from:id,slots:D.DROP_KIND_SLOTS[d.kind],pending:17}}
 return rw}

const API={spawn,poolLv,createBasic,basicNext,basicWin,createExplore,exMove,exNear,exSelect,exWin,rollReward,DIRS};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).HUNT=API;
})(typeof window!=='undefined'?window:globalThis);
