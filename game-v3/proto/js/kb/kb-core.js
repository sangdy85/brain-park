/* KB-02/04/08/09 왕국 건설 — 순수 계산층 (BP2.KB_CORE). 화면 없음, node 에서 시험 가능.
   - 경제 계산은 하지 않는다. 비용·시간·생산·창고·파손은 전부 기존 BP2.KD2 / KD2_DATA 를 그대로 부른다.
   - 여기서 새로 다루는 것은 '어디에 놓였는가'(배치)와 '화면에 무엇을 보여줄까'(상태 판정)뿐이다.
   - 배치 자료는 d.kb = {v:1, pos:{키:[x,y]}} 로 왕국 경제 자료(d.kd2)와 따로 저장한다. 배치를 바꿔도 d.kd2 는 한 글자도 바뀌지 않는다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const K=isNode?require('../../../game/rpg2/kd2-data.js'):root.BP2.KD2_DATA;
const KD2=isNode?require('../../../game/rpg2/kd2.js'):root.BP2.KD2;

/* ---------- 격자 ---------- */
const N=48;                                   /* 최대 영토 (왕궁 Lv10) */
const MARGIN=8;                               /* 영토 밖 숲 */
const TERR=[12,16,20,24,28,32,36,40,44,48];   /* 지시서 KB-09 초기 시험 격자 그대로 */
const C=N/2;                                  /* 중심 (24) */
function terr(palaceLv){const s=TERR[Math.max(1,Math.min(10,palaceLv|0))-1];return {s,x0:C-s/2,y0:C-s/2,x1:C+s/2,y1:C+s/2}}
/* 담장은 영토 가장자리 한 줄, 건물은 그 안쪽에만 */
const inner=(t)=>({x0:t.x0+1,y0:t.y0+1,x1:t.x1-1,y1:t.y1-1});

/* 건물별 바닥 점유 (타일 w×h). 경제 수치와 무관한 화면 규칙 */
const FOOT={palace:4,farm:3,market:3,mine:3,quarry:3,training:3,guild:3,smith:2,armory:2,sawmill:2,warehouse:2,barracks:2,library:2,enchant:2,petcare:2};
const footOf=id=>FOOT[id]||2;
const keyOf=(id,i)=>id==='barracks'?'barracks#'+(i|0):id;
const parseKey=k=>{const [id,i]=String(k).split('#');return {id,i:i==null?0:+i}};
/* 왕궁 고정 위치 (가운데), 정문은 오른쪽 아래(+x) 가장자리 가운데, 큰길은 정문→왕궁 2칸 폭 */
const PALACE_AT=[C-2,C-2];
function reserved(t){const r=new Set();const add=(x,y)=>r.add(x+','+y);
 for(let x=C-2;x<C+2;x++)for(let y=C-2;y<C+2;y++)add(x,y);                  /* 왕궁 4×4 */
 for(let x=C+2;x<t.x1;x++){add(x,C-1);add(x,C)}                              /* 큰길: 왕궁 앞 → 정문 (2칸 폭) */
 return r}
const isRoadReserved=(x,y)=>x>=C+2&&(y===C-1||y===C);

/* ---------- 배치 자료 ---------- */
function createLayout(){return {v:1,pos:{palace:PALACE_AT.slice()},deco:null}}
function checkLayout(L){if(!L||L.v!==1||typeof L.pos!=='object'||!L.pos)return null;for(const [k,p] of Object.entries(L.pos))if(!Array.isArray(p)||p.length!==2||!Number.isInteger(p[0])||!Number.isInteger(p[1]))return null;return L}
/* 현재 지어진(또는 공사 중인) 건물 목록: d.kd2 에서 읽기만 함 */
function instances(k){const out=[];for(const B of K.BUILDINGS){if(B.auto)continue;const arr=k.b[B.id]||[];arr.forEach((x,i)=>{if(x)out.push({id:B.id,i,key:keyOf(B.id,i),lv:x.lv|0,busy:x.busy||null})})}return out}
/* 점유 칸 → 키 */
function occMap(L,k,skipKey){const m=new Map();for(const it of instances(k)){if(it.key===skipKey)continue;const p=L.pos[it.key];if(!p)continue;const f=footOf(it.id);for(let x=p[0];x<p[0]+f;x++)for(let y=p[1];y<p[1]+f;y++)m.set(x+','+y,it.key)}return m}
/* 놓을 수 있는가: 영토 안쪽, 담장·광장·큰길 아님, 다른 건물과 겹치지 않음, 정문 앞 진입로(문 칸) 확보 */
function canPlace(L,k,id,x,y,skipKey,relaxed){const t=terr(KD2.palaceLv(k));const I=inner(t);const f=footOf(id);
 if(id==='palace')return {ok:false,why:'palace-fixed'};
 if(x<I.x0||y<I.y0||x+f>I.x1||y+f>I.y1)return {ok:false,why:'territory'};
 const occ=occMap(L,k,skipKey);const res=reserved(t);const bad=[];
 for(let xx=x;xx<x+f;xx++)for(let yy=y;yy<y+f;yy++){const s=xx+','+yy;if(res.has(s))bad.push([xx,yy,'road']);else if(occ.has(s))bad.push([xx,yy,'overlap'])}
 /* 다른 건물의 입구 칸을 막지 않음 */
 if(!relaxed)for(const it of instances(k)){if(it.key===skipKey||it.id==='palace')continue;const q=L.pos[it.key];if(!q)continue;const dd=doorOf(it.id,q[0],q[1]);if(dd[0]>=x&&dd[0]<x+f&&dd[1]>=y&&dd[1]<y+f)bad.push([dd[0],dd[1],'door'])}
 if(bad.length)return {ok:false,why:bad.some(b=>b[2]==='overlap')?'overlap':bad.some(b=>b[2]==='door')?'door':'road',bad};
 const door=doorOf(id,x,y);const ds=door[0]+','+door[1];if(!relaxed&&(door[0]<I.x0||door[1]<I.y0||door[0]>=I.x1||door[1]>=I.y1||occ.has(ds)))return {ok:false,why:'door',door};
 return {ok:true,door}}
/* 문 칸: 건물 왼쪽 앞면(+y 쪽) 가운데 바로 앞 */
const doorOf=(id,x,y)=>{const f=footOf(id);return [x+Math.floor((f-1)/2),y+f]};
/* 빈 자리 찾기 (왕궁에서 가까운 순, 결정적) */
function findSpot(L,k,id,skipKey){const t=terr(KD2.palaceLv(k));const I=inner(t);const f=footOf(id);const cand=[];
 for(let x=I.x0;x<=I.x1-f;x++)for(let y=I.y0;y<=I.y1-f;y++){const cx=x+f/2-C,cy=y+f/2-C;cand.push([Math.abs(cx)+Math.abs(cy)+(cy<0?.01:0)+(cx<0?.005:0),x,y])}
 cand.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
 for(const [,x,y] of cand)if(canPlace(L,k,id,x,y,skipKey).ok)return [x,y];return null}
/* 위치 없는 건물(예: 예전 저장, 최대 레벨 시험 자료)에 자리 주기. d.kd2 는 건드리지 않음 */
function ensurePositions(L,k){let n=0;L.pos.palace=PALACE_AT.slice();for(const it of instances(k)){if(it.id==='palace')continue;const p=L.pos[it.key];
  if(p&&canPlace(L,k,it.id,p[0],p[1],it.key,true).ok)continue;   /* 저장된 자리는 겹침·영토만 확인하고 그대로 둠 */const s=findSpot(L,k,it.id,it.key);if(s){L.pos[it.key]=s;n++}else delete L.pos[it.key]}
 for(const key of Object.keys(L.pos)){const {id,i}=parseKey(key);if(key==='palace')continue;if(!(k.b[id]&&k.b[id][i]))delete L.pos[key]}return n}
/* 이동 확정: 경제 자료 변경 없음 (생산·공사·파손 상태 그대로) */
function move(L,k,key,x,y){const {id}=parseKey(key);const c=canPlace(L,k,id,x,y,key);if(!c.ok)return c;L.pos[key]=[x,y];return {ok:true}}

/* ---------- 길: 큰길·광장 + 각 건물 문에서 가장 가까운 길까지 (BFS, 결정적) ---------- */
function roads(L,k){const t=terr(KD2.palaceLv(k));const I=inner(t);const occ=occMap(L,k);const road=new Map();
 for(let x=I.x0;x<I.x1;x++)for(let y=I.y0;y<I.y1;y++)if(isRoadReserved(x,y))road.set(x+','+y,'main');
 for(let x=I.x1;x<t.x1;x++){road.set(x+','+(C-1),'gate');road.set(x+','+C,'gate')}  /* 정문 아래 */
 const doors=[];for(const it of instances(k)){if(it.id==='palace')continue;const p=L.pos[it.key];if(!p)continue;doors.push([it.key,doorOf(it.id,p[0],p[1])])}
 doors.sort((a,b)=>a[0]<b[0]?-1:1);
 for(const [key,[dx,dy]] of doors){const s=dx+','+dy;if(road.has(s))continue;const prev=new Map([[s,null]]);const q=[[dx,dy]];let hit=null;
  while(q.length&&!hit){const [x,y]=q.shift();for(const [ax,ay] of [[1,0],[0,1],[-1,0],[0,-1]]){const nx=x+ax,ny=y+ay,ns=nx+','+ny;if(prev.has(ns))continue;if(nx<I.x0||ny<I.y0||nx>=I.x1||ny>=I.y1)continue;
    if(road.has(ns)){prev.set(ns,x+','+y);hit=ns;break}if(occ.has(ns))continue;prev.set(ns,x+','+y);q.push([nx,ny])}}
  if(hit){let c=prev.get(hit);while(c){if(!road.has(c))road.set(c,'path');c=prev.get(c)}}else road.set(s,'path')}
 return road}
/* 길 위 최단 경로 (주민·수레 이동용, 화면 연출만) */
function pathOn(road,from,to){const s=from[0]+','+from[1],g=to[0]+','+to[1];if(!road.has(s)||!road.has(g))return null;const prev=new Map([[s,null]]);const q=[from];
 while(q.length){const [x,y]=q.shift();const cs=x+','+y;if(cs===g)break;for(const [ax,ay] of [[1,0],[0,1],[-1,0],[0,-1]]){const nx=x+ax,ny=y+ay,ns=nx+','+ny;if(prev.has(ns)||!road.has(ns))continue;prev.set(ns,cs);q.push([nx,ny])}}
 if(!prev.has(g))return null;const out=[];let c=g;while(c){out.push(c.split(',').map(Number));c=prev.get(c)}return out.reverse()}

/* ---------- 상태 판정 (KB-08): 실제 KD2 상태 → 화면 상태 ---------- */
const ST={none:'미건설',build:'건설 중',run:'정상 가동',auto:'자동 생산 중',craft:'직접 제작 중',ready:'수령 가능',cap:'생산 상한 도달',full:'창고 가득 참',lack:'자원 부족',upgrade:'업그레이드 중',broken:'일시 파손',repair:'수리 중'};
/* 작업 애니메이션을 켤 상태 */
const ANIM_ON=new Set(['run','auto','craft','ready','upgrade']);
function statusOf(k,d,id,i,now){const arr=k.b[id]||[];const x=arr[i|0];if(!x)return {st:'none'};const lv=x.lv|0;const out={lv,busy:x.busy||null};
 const bk=k.brk[KD2.brkKey(id,i)];if(bk)return Object.assign(out,{st:bk.until!=null?'repair':'broken',brk:bk,prodStop:true});
 if(x.busy&&lv===0)return Object.assign(out,{st:'build',prog:prog(x.busy,now),prodStop:true});
 const flags=[];let st='run';const P=K.PRODUCERS[id];
 if(P){const p=k.pend[id]||{};let ready=false,capped=false,full=false;for(const r of P){const per=lv>0?K.PROD[lv-1][K.PROD_COL[r]]:0;if(!per)continue;
   if((p[r]|0)>0)ready=true;if((p[r]|0)>=per*K.PROD_HOURS_CAP)capped=true;if(r!=='gold'&&KD2.totalOf(k,r)>=KD2.capOf(k,r))full=true}
  st=capped?'cap':full?'full':'auto';if(ready)flags.push('ready');out.pend=Object.assign({},p)}
 else if(id==='smith'||id==='armory'){const e=k.eq[id];const cr=k.craft[id];
  if(cr&&cr.e>now)st='craft';else if(cr&&cr.e<=now){st='craft';flags.push('ready')}
  else if(e.ready){st='ready';flags.push('ready')}else if(e.job)st='auto';else{const v=KD2.eqView(k,id,now);st=v.wait==='cap'?'cap':'run'}
  out.eq={job:e.job,ready:e.ready,craft:cr}}
 else if(id==='barracks'){const cap=K.TROOPS_PER(lv);const have=k.troops[i|0]|0;out.troops=[have,cap];if(have<cap&&(k.res.food|0)<K.RECRUIT.foodPer)st='lack';else if(have>=cap)st='run';else st=k.auto?'auto':'run'}
 else if(id==='guild'){const g=k.guild||[];if(g.some(x=>x.e<=now)){st='ready';flags.push('ready')}else if(g.length)st='auto'}
 else if(id==='petcare'&&k.pet){st=(k.pet.food|0)>=K.PET.cap(lv)?'full':'auto'}
 if(x.busy){out.upg={st,prog:prog(x.busy,now)};st='upgrade'}      /* 업그레이드 중에도 기존 기능 유지 (KD2: 완료 전까지 이전 레벨 효과) */
 out.st=st;out.flags=flags;out.prodStop=['cap','full','lack'].includes(st)||(st==='upgrade'&&['cap','full','lack'].includes(out.upg.st));return out}
const prog=(b,now)=>{const T=b.to-b.s;return T<=0?1:Math.max(0,Math.min(1,(now-b.s)/T))};
/* 공사 단계 (KB-06): 0~25 기초, 25~50 골조, 50~75 벽·지붕, 75~99 마무리, 100 완료 */
const stageOf=p=>p>=1?4:p>=.75?3:p>=.5?2:p>=.25?1:0;
const STAGE_N=['지면 정리·기초 공사','골조 공사','벽·지붕 공사','마무리 공사','건설 완료'];
/* 외형 단계 (KB-05): Lv1~2→1, 3~4→2, 5~6→3, 7~8→4, 9~10→5 */
const tierOf=lv=>Math.max(1,Math.min(5,Math.ceil((lv|0)/2)));

/* ---------- 시험 저장 (운영 저장과 분리) ---------- */
const SAVE_KEY='bp-kb-trial-v1',MAX_KEY='bp-kb-maxtest-v1';
function newSave(now,o){o=o||{};const kd2=KD2.create(now,o.seed||((Math.random()*4294967295)>>>0));
 return {v:1,trial:true,gold:o.gold==null?1240:o.gold,kd2,kb:createLayout(),bag:[],dev:{off:0},made:now}}
function checkSave(s){if(!s||s.v!==1||!KD2.check(s.kd2)||!Number.isInteger(s.gold))return null;if(!checkLayout(s.kb))s.kb=createLayout();if(!Array.isArray(s.bag))s.bag=[];if(!s.dev)s.dev={off:0};return s}
/* 최대 레벨 검증용 자료 (운영 자료와 분리된 별도 칸): 시험 화면 확인용으로만 직접 구성 */
/* 최대 레벨(또는 지정 레벨 L) 검증용 저장 — 운영 저장과 분리된 칸에서만 사용 */
function maxSave(now,L){L=Math.max(1,Math.min(10,L|0||10));const s=newSave(now,{seed:20261215,gold:999999});s.maxTest=true;s.testLv=L;const k=s.kd2;
 for(const B of K.BUILDINGS){if(B.unlock>L&&B.id!=='palace'){k.b[B.id]=[];continue}if(B.id==='barracks'){const n=K.BARRACKS_MAX(L);k.b.barracks=Array.from({length:n},()=>({lv:L,busy:null}));k.troops=Array(n).fill(K.TROOPS_PER(L));k.rt=Array(n).fill(null)}else k.b[B.id]=[{lv:L,busy:null}]}
 for(const f of ['ch4','ch7','ch9','ch10','ch17','ch24','ep2','ep3','ep4','ep5'])k.flags[f]=true;for(const r of K.RES)k.res[r]=Math.floor(KD2.capOf(k,r)*.6);k.pet={lv:3,xp:0,food:10,ft:now,at:now};
 ensurePositions(s.kb,k);return s}

const API={N,MARGIN,TERR,C,terr,inner,FOOT,footOf,keyOf,parseKey,PALACE_AT,reserved,isRoadReserved,createLayout,checkLayout,instances,occMap,canPlace,doorOf,findSpot,ensurePositions,move,roads,pathOn,
 ST,ANIM_ON,statusOf,prog,stageOf,STAGE_N,tierOf,SAVE_KEY,MAX_KEY,newSave,checkSave,maxSave};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).KB_CORE=API;
})(typeof window!=='undefined'?window:globalThis);
