/* 두뇌 RPG · 통합 개선 v2.0 — 왕국 엔진 (BP2.KD2). 순수 계산: 저장 d.kd2 와 d.gold 만 다룬다. 시각(now, ms)은 호출 쪽이 넘긴다.
   PHASE 01 왕궁·건설·동시 건설·오프라인 진행 / PHASE 02 장비 자동 생산(미수령 1개·일일 상한)·직접 제작·분해 /
   PHASE 03 자원 생산(60분 주기·12시간분·창고 합산 한도·대기 보상) / PHASE 04 병영·훈련소·담장·시장·길드·펫 / PHASE 07 파손·수리.
   원칙
   - 모든 변경 함수는 먼저 tick(now) 으로 지난 시간을 반영한 뒤 바꾼다. 같은 reqId 는 한 번만 (두 번 누름·다중 탭·새로고침).
   - 시계가 뒤로 가면(now < 지금까지 본 가장 늦은 시각) 그 시각으로 고정한다: 되감기로 생산·일일 횟수를 다시 얻지 못함.
     시계를 앞으로 돌리는 조작은 로컬 저장만으로는 막을 수 없다 (보고서 '제한 사항'). 하루 상한·미수령 1개·12시간분 한도로 피해를 줄인다.
   - 건설·생산·충원은 오프라인에서도 진행한다. 완료 전까지는 이전 레벨 효과, 완료 시각부터 새 레벨 효과.
   - 생산이 한도 때문에 멈춘 시간은 나중에 더 주지 않는다 (주기만 지나감). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const K=isNode?require('./kd2-data.js'):root.BP2.KD2_DATA;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
const MIN=60000,HOUR=3600000,REQ_KEEP=300,LOG_KEEP=120;
const isObj=x=>x!=null&&typeof x==='object'&&!Array.isArray(x);
const nn=x=>Number.isInteger(x)&&x>=0;

/* ---------- 상태 ---------- */
function create(now,seed){now=+now||0;const b={};for(const x of K.BUILDINGS)b[x.id]=[];b.palace=[{lv:1,busy:null}];b.wall=[{lv:1,busy:null}];
 return {v:1,ver:K.VERSION,t:now,tMax:now,seed:(seed>>>0)||1,n:0,b,res:Object.assign({},K.START),pend:{},pt:{},over:{},flags:{},tix:{},
  eq:{smith:eqNew(),armory:eqNew()},craft:{smith:null,armory:null},proc:null,troops:[],rt:[],auto:true,brk:{},guild:[],pet:null,lock:[],mail:[],req:[],log:[],clockBack:0,stat:{prod:{},eqMade:0}}}
const eqNew=()=>({job:null,ready:null,day:{k:null,n:0},wait:null});
function check(k){if(!isObj(k)||k.v!==1||!isObj(k.b)||!isObj(k.res))return null;for(const x of K.BUILDINGS)if(!Array.isArray(k.b[x.id]))return null;return k}
const inst=(k,id)=>k.b[id]||[];
const lvOf=(k,id,i)=>{const a=inst(k,id)[i|0];return a?a.lv|0:0};
const palaceLv=k=>lvOf(k,'palace');
const brkKey=(id,i)=>id==='barracks'?id+'#'+(i|0):id;
const isBroken=(k,id,i)=>!!k.brk[brkKey(id,i)];

/* 하루 구분 (기기 현지 날짜) */
function dayKey(ms){const t=new Date(ms);return t.getFullYear()+'-'+(t.getMonth()+1)+'-'+t.getDate()}

/* ---------- 창고 ---------- */
const storeLv=k=>lvOf(k,'warehouse');
function capOf(k,r){if(K.STORE_COL[r]==null)return Infinity;return K.STORAGE[Math.max(1,storeLv(k))-1][K.STORE_COL[r]]}
function pendOf(k,r){let s=0;for(const id of Object.keys(k.pend))s+=k.pend[id][r]|0;return s}
/* 합산 보유량 = 창고 + 시설 미수령 + 대기 보상 */
const totalOf=(k,r)=>(k.res[r]|0)+pendOf(k,r)+(k.over[r]|0);
const overCap=(k,r)=>Math.floor(capOf(k,r)*K.OVERFLOW_PCT);
/* 획득(사냥·퀘스트·파견·가공·분해): 창고 여유만큼 넣고 남는 것은 대기 보상(한도 있음). 대기도 가득이면 넣지 못한 양을 돌려줌 (호출 쪽이 보상을 그 자리에 둔다) */
function room(k,r){const c=capOf(k,r);return c===Infinity?Infinity:Math.max(0,c-totalOf(k,r))}
function canAdd(k,bag){for(const [r,n] of Object.entries(bag||{})){if(!(n>0)||r==='gold')continue;if(capOf(k,r)===Infinity)continue;
  const free=room(k,r)+Math.max(0,overCap(k,r)-(k.over[r]|0));if(free<n)return {ok:false,why:'storage-full',res:r,need:n,free}}return {ok:true}}
function addRes(k,bag){const out={stored:{},over:{}};for(const [r,n0] of Object.entries(bag||{})){const n=n0|0;if(!(n>0)||r==='gold')continue;
  const fit=Math.min(n,room(k,r));k.res[r]=(k.res[r]|0)+fit;if(fit)out.stored[r]=fit;const rest=n-fit;if(rest>0){k.over[r]=(k.over[r]|0)+rest;out.over[r]=rest}}return out}
/* 대기 보상 → 창고 (여유가 생기면) */
function flushOver(k){for(const r of Object.keys(k.over)){const n=k.over[r]|0;if(!n){delete k.over[r];continue}const free=Math.max(0,capOf(k,r)-(k.res[r]|0)-pendOf(k,r));
  const m=Math.min(n,free);if(m>0){k.res[r]=(k.res[r]|0)+m;k.over[r]=n-m;if(!k.over[r])delete k.over[r]}}}
function spend(k,d,cost){for(const r of Object.keys(cost))if(r!=='gold'&&r!=='min'&&(k.res[r]|0)<(cost[r]|0))return {ok:false,why:'res',res:r,need:cost[r],have:k.res[r]|0};
 if(cost.gold&&(!Number.isInteger(d.gold)||d.gold<cost.gold))return {ok:false,why:'gold',need:cost.gold,have:d.gold|0};
 for(const r of Object.keys(cost))if(r!=='gold'&&r!=='min'&&cost[r])k.res[r]-=cost[r];if(cost.gold)d.gold-=cost.gold;return {ok:true}}

/* ---------- 요청 한 번만 ---------- */
const REQ_RE=/^[A-Za-z0-9:_.#-]{1,80}$/;
function req(k,reqId){if(typeof reqId!=='string'||!REQ_RE.test(reqId))return {ok:false,why:'req'};if(k.req.includes(reqId))return {ok:true,dup:true};return null}
function done(k,reqId){k.req.push(reqId);if(k.req.length>REQ_KEEP)k.req.splice(0,k.req.length-REQ_KEEP)}
function log(k,e){k.log.push(e);if(k.log.length>LOG_KEEP)k.log.splice(0,k.log.length-LOG_KEEP)}

/* ---------- 시간 반영 ---------- */
function clockOf(k,now){now=+now;if(!Number.isFinite(now))now=k.tMax;if(now<k.tMax){if(k.tMax-now>MIN)k.clockBack=(k.clockBack|0)+1;return k.tMax}return now}
function rate(k,id,i,r){const lv=lvOf(k,id,i);if(lv<1)return 0;if(id==='mine'&&r==='rare'&&lv<K.MINE_RARE_LV)return 0;return K.PROD[lv-1][K.PROD_COL[r]]}
function advance(k,t,ctx){
 // 1) 자원 생산 (60분 주기)
 for(const id of Object.keys(K.PRODUCERS)){if(lvOf(k,id)<1){delete k.pt[id];continue}if(k.pt[id]==null)k.pt[id]=t;
  if(isBroken(k,id)){k.pt[id]=Math.max(k.pt[id],t);continue}
  let guard=0;while(k.pt[id]+HOUR<=t&&guard++<24*400){k.pt[id]+=HOUR;const p=k.pend[id]||(k.pend[id]={});
   for(const r of K.PRODUCERS[id]){const per=rate(k,id,0,r);if(!per)continue;const fac=Math.max(0,per*K.PROD_HOURS_CAP-(p[r]|0));const tot=r==='gold'?Infinity:Math.max(0,capOf(k,r)-totalOf(k,r));
    const m=Math.min(per,fac,tot);if(m>0){p[r]=(p[r]|0)+m;k.stat.prod[r]=(k.stat.prod[r]|0)+m}}}
  if(guard>=24*400)k.pt[id]=t}
 // 2) 병력 충원 (병영마다 30분, 레벨만큼, 식량 2)
 const bar=inst(k,'barracks');for(let i=0;i<bar.length;i++){const lv=bar[i].lv|0;if(lv<1){k.rt[i]=null;continue}if(k.rt[i]==null)k.rt[i]=t;const step=K.RECRUIT.everyMin*MIN;
  let g=0;while(k.rt[i]+step<=t&&g++<48*400){k.rt[i]+=step;if(!k.auto||isBroken(k,'barracks',i))continue;const cap=K.TROOPS_PER(lv);const have=k.troops[i]|0;
   const n=Math.min(lv,cap-have,Math.floor((k.res.food|0)/K.RECRUIT.foodPer));if(n>0){k.troops[i]=have+n;k.res.food-=n*K.RECRUIT.foodPer}}if(g>=48*400)k.rt[i]=t}
 // 3) 장비 자동 생산
 for(const id of ['smith','armory']){const e=k.eq[id];if(e.job&&e.job.e<=t){e.ready=Object.assign({},e.job,{at:e.job.e});const dk=dayKey(e.job.e);if(e.day.k!==dk)e.day={k:dk,n:0};e.day.n++;k.stat.eqMade=(k.stat.eqMade|0)+1;e.job=null}
  if(!e.job&&!e.ready)tryStartEq(k,id,t,ctx)}
 // 4) 펫 먹이
 if(k.pet){const lv=lvOf(k,'petcare');const ph=K.PET.foodPerHour(lv);if(k.pet.ft==null)k.pet.ft=t;while(k.pet.ft+HOUR<=t){k.pet.ft+=HOUR;if(!isBroken(k,'petcare'))k.pet.food=Math.min(K.PET.cap(lv),(k.pet.food|0)+ph)}}
 // 5) 광물 가공 완료
 if(k.proc&&!k.proc.doneAt&&k.proc.e<=t){k.proc.doneAt=k.proc.e;k.proc.left=k.proc.n}
 if(k.proc&&k.proc.left>0){const m=Math.min(k.proc.left,room(k,'rare'));if(m>0){k.res.rare=(k.res.rare|0)+m;k.proc.left-=m}if(!k.proc.left)k.proc=null}
 flushOver(k);k.t=t}
/* 레벨 바뀌는 사건(건설·수리 완료)을 시각 순서로 */
function events(k){const ev=[];for(const id of Object.keys(k.b))k.b[id].forEach((x,i)=>{if(x.busy)ev.push({t:x.busy.to,kind:'build',id,i})});
 for(const [key,v] of Object.entries(k.brk))if(v.until!=null)ev.push({t:v.until,kind:'repair',key});return ev.sort((a,b)=>a.t-b.t)}
function tick(k,now,ctx){ctx=ctx||{};now=clockOf(k,now);if(now<k.t)now=k.t;
 for(const ev of events(k)){if(ev.t>now)break;advance(k,Math.max(k.t,ev.t),ctx);
  if(ev.kind==='build'){const x=k.b[ev.id][ev.i];if(x&&x.busy){x.lv=x.busy.lv;x.busy=null;log(k,{at:ev.t,ev:'built',id:ev.id,i:ev.i,lv:x.lv});if(ev.id==='palace')syncWall(k)}}
  else{const v=k.brk[ev.key];if(v){delete k.brk[ev.key];log(k,{at:ev.t,ev:'repaired',key:ev.key});const [id]=ev.key.split('#');if(k.eq[id]&&k.eq[id].job&&v.at!=null)k.eq[id].job.e+=Math.max(0,ev.t-v.at)}}}
 advance(k,now,ctx);k.tMax=Math.max(k.tMax,now);return now}
function syncWall(k){k.b.wall[0]={lv:palaceLv(k),busy:null}}

/* ---------- 건설 ---------- */
const busyCount=k=>Object.values(k.b).reduce((a,arr)=>a+arr.filter(x=>x.busy).length,0);
const slotsOf=k=>K.BUILD_SLOTS(palaceLv(k));
/* 순서 제한: 농장 ≤ 왕궁, 창고 ≤ 농장, 병영 ≤ 농장·창고. 모든 건물 ≤ 왕궁 */
function lvCap(k,id){const p=palaceLv(k);if(id==='palace')return K.MAX_LV;if(id==='farm')return p;if(id==='warehouse')return Math.min(p,lvOf(k,'farm'));
 if(id==='barracks')return Math.min(p,lvOf(k,'farm'),lvOf(k,'warehouse'));return p}
function gateOf(lv){return K.PALACE_GATES.find(g=>g.lv===lv)||null}
function canBuild(k,d,id,i,o){o=o||{};const B=K.byId(id);if(!B)return {ok:false,why:'building'};if(B.auto)return {ok:false,why:'auto'};
 const p=palaceLv(k);if(p<B.unlock)return {ok:false,why:'palace-lock',need:B.unlock};if(B.story&&!k.flags[B.story])return {ok:false,why:'story-lock',need:B.story};
 const arr=inst(k,id);i=i==null?(id==='barracks'?arr.length:0):i|0;if(i>arr.length||i<0)return {ok:false,why:'index'};
 if(i===arr.length){const maxN=id==='barracks'?K.BARRACKS_MAX(p):B.max;if(arr.length>=maxN)return {ok:false,why:'count',max:maxN}}
 const cur=arr[i]||{lv:0,busy:null};if(cur.busy)return {ok:false,why:'busy'};if(isBroken(k,id,i))return {ok:false,why:'broken'};const to=(cur.lv|0)+1;if(to>K.MAX_LV)return {ok:false,why:'max'};
 if(id==='palace'){const g=gateOf(to);if(g&&g.need&&!k.flags[g.need])return {ok:false,why:'gate',need:g.need,txt:g.txt};if(g&&g.ticket)return {ok:false,why:'ticket-only',lv:to,txt:g.txt}}
 else if(to>lvCap(k,id))return {ok:false,why:id==='warehouse'?'order-farm':id==='barracks'?'order-store':'palace',cap:lvCap(k,id)};
 if(busyCount(k)>=slotsOf(k))return {ok:false,why:'slots',slots:slotsOf(k)};
 const c=K.costOf(id,to);const cost={gold:c.gold,wood:c.wood,stone:c.stone,ore:c.ore};
 for(const r of ['wood','stone','ore'])if((k.res[r]|0)<cost[r])return {ok:false,why:'res',res:r,need:cost[r],have:k.res[r]|0,cost,min:c.min,to};
 if((d.gold|0)<cost.gold)return {ok:false,why:'gold',need:cost.gold,have:d.gold|0,cost,min:c.min,to};return {ok:true,to,i,cost,min:c.min}}
function startBuild(k,d,id,i,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);const c=canBuild(k,d,id,i);if(!c.ok)return c;
 const s=spend(k,d,c.cost);if(!s.ok)return s;const arr=k.b[id];if(c.i===arr.length){arr.push({lv:0,busy:null});if(id==='barracks'){k.troops[c.i]=0;k.rt[c.i]=null}}
 const x=arr[c.i];x.busy={s:now,to:now+c.min*MIN,lv:c.to,cost:c.cost};done(k,reqId);log(k,{at:now,ev:'build',id,i:c.i,lv:c.to});
 if(c.min===0)tick(k,now,ctx);return {ok:true,id,i:c.i,lv:c.to,to:x.busy?x.busy.to:now,cost:c.cost}}
/* 왕궁 승급권 (스토리 보상): 비용·시간 없이 1단계. 중간 단계를 건너뛰지 않음 (왕궁이 lv-1 일 때만) */
function grantTicket(k,lv){if(!gateOf(lv)||!gateOf(lv).ticket)return false;if(k.tix[lv]==='used')return false;k.tix[lv]='have';return true}
function canTicket(k,lv){if(k.tix[lv]!=='have')return {ok:false,why:'no-ticket'};const pl=k.b.palace[0];if(pl.busy)return {ok:false,why:'busy'};if(pl.lv!==lv-1)return {ok:false,why:'order',need:lv-1,have:pl.lv};return {ok:true}}
function useTicket(k,lv,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);const c=canTicket(k,lv);if(!c.ok)return c;k.b.palace[0].lv=lv;k.tix[lv]='used';syncWall(k);done(k,reqId);log(k,{at:now,ev:'ticket',lv});return {ok:true,lv}}
/* 스토리 플래그 (ch4·ch7·ch9·ch10·ch17·ch25 …, 옛 ch24 는 lab-v2 migrate 에서 ch25 로). 승급권 시점이면 승급권도 지급 */
function setFlag(k,f){if(!/^[a-z0-9]{1,12}$/.test(f))return false;const was=!!k.flags[f];k.flags[f]=true;for(const g of K.PALACE_GATES)if(g.need===f&&g.ticket&&!k.tix[g.lv])grantTicket(k,g.lv);return !was}

/* ---------- 자원 수령 (부분 수령 가능) ---------- */
function collect(k,d,id,now,reqId,amount,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);const p=k.pend[id];if(!p)return {ok:false,why:'nothing'};
 const got={};for(const r of Object.keys(p)){let n=p[r]|0;if(amount&&amount[r]!=null)n=Math.max(0,Math.min(n,amount[r]|0));if(!n)continue;
  if(r==='gold'){d.gold=(d.gold|0)+n}else k.res[r]=(k.res[r]|0)+n;p[r]-=n;got[r]=n;if(!p[r])delete p[r]}
 if(!Object.keys(got).length)return {ok:false,why:'nothing'};done(k,reqId);return {ok:true,got}}
function collectAll(k,d,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);const got={};
 for(const id of Object.keys(k.pend)){const p=k.pend[id];for(const r of Object.keys(p)){const n=p[r]|0;if(!n)continue;if(r==='gold')d.gold=(d.gold|0)+n;else k.res[r]=(k.res[r]|0)+n;got[r]=(got[r]|0)+n;delete p[r]}}
 done(k,reqId);return {ok:true,got}}

/* ---------- 장비 자동 생산 ---------- */
function rngFor(k,tag){let h=k.seed>>>0;const s=tag+':'+(k.n|0);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}k.n=(k.n|0)+1;return RNG.seeded(h||1)}
/* 플레이어 레벨에 맞지 않는 등급 확률은 바로 아래 생성 가능한 등급으로 */
function gradeTable(bLv,plv){const p=K.GRADE_P[bLv-1].slice();for(let g=K.GRADES.length-1;g>0;g--){if(plv<K.GRADE_MIN_LV[K.GRADES[g]]){p[g-1]+=p[g];p[g]=0}}return p}
function rollGrade(r,bLv,plv){const p=gradeTable(bLv,plv);const T=p.reduce((a,b)=>a+b,0);let u=r()*T;for(let g=0;g<p.length;g++){if(u<p[g])return K.GRADES[g];u-=p[g]}return K.GRADES[0]}
const itemLv=plv=>Math.max(1,Math.min(K.ITEM_MAX_LV,plv|0));
function tryStartEq(k,id,t,ctx){const e=k.eq[id];const lv=lvOf(k,id);if(lv<1||isBroken(k,id)||e.job||e.ready)return false;
 const plv=ctx&&ctx.plv|0;if(!plv)return false;const dk=dayKey(t);if(e.day.k===dk&&e.day.n>=K.AUTO[id].cap[lv-1]){e.wait='cap';return false}
 if(id==='armory'&&!K.armorSlotsAt(lv).length)return false;const r=rngFor(k,'eq:'+id);const grade=rollGrade(r,lv,plv);
 const slot=id==='smith'?'weapon':RNG.pick(r,K.armorSlotsAt(lv));e.job={s:t,e:t+K.AUTO[id].min[lv-1]*MIN,lv:itemLv(plv),grade,slot,bLv:lv,seed:'kd2:'+id+':'+k.seed+':'+k.n};e.wait=null;return true}
/* 수령: gen(spec) 이 실제 장비를 만들고 bagFree 가 0 이면 거부 (생산 멈춘 상태 유지). 수령한 시각에 다음 생산 시작 */
function claimEq(k,d,id,now,reqId,o){const dup=req(k,reqId);if(dup)return dup;o=o||{};now=tick(k,now,o.ctx);const e=k.eq[id];if(!e||!e.ready)return {ok:false,why:'not-ready'};
 if(!(o.bagFree>0)){e.wait='bag';return {ok:false,why:'bag-full'}}const item=o.gen?o.gen(e.ready):null;if(o.gen&&!item)return {ok:false,why:'gen'};
 const spec=e.ready;e.ready=null;e.wait=null;done(k,reqId);tryStartEq(k,id,now,o.ctx);log(k,{at:now,ev:'eq',id,grade:spec.grade,slot:spec.slot});return {ok:true,spec,item}}
function eqView(k,id,now){const e=k.eq[id];const lv=lvOf(k,id);const cap=lv?K.AUTO[id].cap[lv-1]:0;const dk=dayKey(now);const n=e.day.k===dk?e.day.n:0;
 return {lv,job:e.job,ready:e.ready,left:e.job?Math.max(0,e.job.e-now):0,today:n,cap,wait:e.ready?'claim':e.job?null:(n>=cap&&lv?'cap':e.wait),slots:id==='armory'?K.armorSlotsAt(lv).slice():['weapon']}}

/* ---------- 직접 제작 ---------- */
function craftCost(kind,grade,lv){const row=K.CRAFT_MAT[kind][grade];if(!row)return null;const f=lv/20;return {gold:Math.ceil(row[0]*f-1e-9),ore:Math.ceil(row[1]*f-1e-9),rare:row[2],hero:row[3],boss:row[4]}}
function canCraft(k,d,id,grade,slot,plv){const B=id==='smith'?'weapon':'armor';const lv=lvOf(k,id);const C=K.CRAFT[grade];if(!C)return {ok:false,why:'grade'};
 if(lv<C.bld)return {ok:false,why:'building-lv',need:C.bld};if((plv|0)<C.plv)return {ok:false,why:'player-lv',need:C.plv};if(isBroken(k,id))return {ok:false,why:'broken'};
 const c=k.craft[id];if(c)return {ok:false,why:c.e>k.t?'crafting':'claim-first'};
 if(B==='weapon'){if(slot!=='weapon')return {ok:false,why:'slot'}}else if(!K.armorSlotsAt(lv).includes(slot)&&!(lv>=5&&['top','bottom','hat','shoes','gloves'].includes(slot)))return {ok:false,why:'slot'};
 const ilv=itemLv(plv);const cost=craftCost(B,grade,ilv);for(const r of ['ore','rare','hero','boss'])if((k.res[r]|0)<cost[r])return {ok:false,why:'res',res:r,need:cost[r],have:k.res[r]|0,cost};
 if((d.gold|0)<cost.gold)return {ok:false,why:'gold',need:cost.gold,cost};return {ok:true,cost,lv:ilv,min:B==='weapon'?C.wMin:C.aMin}}
function startCraft(k,d,id,grade,slot,plv,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);const c=canCraft(k,d,id,grade,slot,plv);if(!c.ok)return c;
 const s=spend(k,d,c.cost);if(!s.ok)return s;k.craft[id]={s:now,e:now+c.min*MIN,grade,slot,lv:c.lv,cost:c.cost,seed:'kd2c:'+id+':'+k.seed+':'+(k.n=(k.n|0)+1)};done(k,reqId);log(k,{at:now,ev:'craft',id,grade,slot});return {ok:true,job:k.craft[id]}}
function claimCraft(k,d,id,now,reqId,o){const dup=req(k,reqId);if(dup)return dup;o=o||{};now=tick(k,now,o.ctx);const c=k.craft[id];if(!c)return {ok:false,why:'none'};if(c.e>now)return {ok:false,why:'not-ready',left:c.e-now};
 if(!(o.bagFree>0))return {ok:false,why:'bag-full'};const item=o.gen?o.gen(c):null;if(o.gen&&!item)return {ok:false,why:'gen'};k.craft[id]=null;
 if(item&&item.uid){k.crafted=k.crafted||{};k.crafted[item.uid]=c.cost;const ks=Object.keys(k.crafted);if(ks.length>400)delete k.crafted[ks[0]]}done(k,reqId);return {ok:true,spec:c,item}}

/* ---------- 분해 ---------- */
const kindOf=slot=>slot==='weapon'?'weapon':['top','bottom','hat','gloves','shoes'].includes(slot)?'armor':'accessory';
/* 저레벨 보정: 일반 광물은 장비 Lv/20 (0.25~1) 배. 직접 제작 장비는 각 재료가 투입량의 절반 이하 */
function dismantleYield(k,it,r){const kind=kindOf(it.slot);if(kind==='accessory')return {ok:false,why:'accessory'};if(it.grade==='mythic')return {ok:false,why:'mythic-policy'};
 const T=K.DISMANTLE[kind][it.grade];if(!T)return {ok:false,why:'grade'};const f=Math.max(0.25,Math.min(1,(it.lv|0)/20));const pick=([a,b])=>a+Math.floor(r()*(b-a+1));
 let ore=Math.max(T[0][0]?1:0,Math.round(pick(T[0])*f)),rare=pick(T[1]),hero=pick(T[2]);const cc=k.crafted&&k.crafted[it.uid];
 if(cc){ore=Math.min(ore,Math.floor(cc.ore/2));rare=Math.min(rare,Math.floor(cc.rare/2));hero=Math.min(hero,Math.floor(cc.hero/2))}
 const y={};if(ore)y.ore=ore;if(rare)y.rare=rare;if(hero)y.hero=hero;return {ok:true,y,kind}}
function canDismantle(k,d,it){if(!it)return {ok:false,why:'not-in-bag'};if(d.eq&&Object.values(d.eq).includes(it.uid))return {ok:false,why:'equipped'};if(isLocked(k,it.uid))return {ok:false,why:'locked'};
 const kind=kindOf(it.slot);if(kind==='accessory')return {ok:false,why:'accessory'};if(it.grade==='mythic')return {ok:false,why:'mythic-policy'};const bid=kind==='weapon'?'smith':'armory';
 if(lvOf(k,bid)<1)return {ok:false,why:'need-'+bid};if(isBroken(k,bid))return {ok:false,why:'broken'};const y=dismantleYield(k,it,()=>0.999);const c=canAdd(k,y.y);if(!c.ok)return c;
 return {ok:true,confirm:['epic','legendary'].includes(it.grade),kind}}
/* 분해 결과 반영 (원장 판매 기록과 같은 쓰기 안에서 한 번: id = 장비 uid) */
function applyDismantle(k,it){k.dis=k.dis||[];if(k.dis.includes(it.uid))return {ok:true,dup:true};const y=dismantleYield(k,it,rngFor(k,'dis:'+it.uid));if(!y.ok)return y;
 addRes(k,y.y);k.dis.push(it.uid);if(k.dis.length>600)k.dis.splice(0,k.dis.length-600);if(k.crafted)delete k.crafted[it.uid];log(k,{at:k.t,ev:'dismantle',uid:it.uid,y:y.y});return {ok:true,y:y.y}}
const isLocked=(k,uid)=>Array.isArray(k.lock)&&k.lock.includes(uid);
function setLock(k,uid,on){if(typeof uid!=='string')return false;k.lock=k.lock||[];const i=k.lock.indexOf(uid);if(on&&i<0){k.lock.push(uid);if(k.lock.length>K.BAG_CAP[9])k.lock.shift()}if(!on&&i>=0)k.lock.splice(i,1);return true}

/* ---------- 광물 가공 (광산 Lv5): 일반 광물 20 + 50골드 → 희귀 광물 1, 개당 1분, 1~20개, 동시 1건 ---------- */
function startProcess(k,d,n,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);if(lvOf(k,'mine')<K.MINE_PROCESS_LV)return {ok:false,why:'mine-lv',need:K.MINE_PROCESS_LV};
 if(isBroken(k,'mine'))return {ok:false,why:'broken'};if(k.proc)return {ok:false,why:'processing'};if(!(Number.isInteger(n)&&n>=1&&n<=K.PROCESS.maxN))return {ok:false,why:'n'};
 const s=spend(k,d,{ore:K.PROCESS.ore*n,gold:K.PROCESS.gold*n});if(!s.ok)return s;k.proc={s:now,e:now+n*K.PROCESS.min*MIN,n};done(k,reqId);return {ok:true,proc:k.proc}}

/* ---------- 병영·방어 ---------- */
const troopsOf=k=>k.troops.reduce((a,b)=>a+(b|0),0);
const troopCap=k=>inst(k,'barracks').reduce((a,x)=>a+K.TROOPS_PER(x.lv),0);
function defense(k){const tl=Math.max(1,lvOf(k,'training'));const w=K.WALL_DEF[palaceLv(k)-1];return troopsOf(k)*(10+(tl-1)*2)+w}
function setAuto(k,on){k.auto=!!on;return {ok:true,auto:k.auto}}

/* ---------- 방어전 실패: 1~2개 건물 일시 파손 (왕궁·창고·담장 제외). 레벨·자원·장비 그대로 ---------- */
function damage(k,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);const r=rngFor(k,'dmg');const cand=[];
 for(const id of Object.keys(k.b)){if(K.REPAIR.exempt.includes(id))continue;k.b[id].forEach((x,i)=>{if(x.lv>0&&!isBroken(k,id,i))cand.push([id,i])})}
 const n=Math.min(cand.length,K.REPAIR.minBroken+Math.floor(r()*(K.REPAIR.maxBroken-K.REPAIR.minBroken+1)));const out=[];
 for(let j=0;j<n;j++){const [id,i]=cand.splice(Math.floor(r()*cand.length),1)[0];const c=K.costOf(id,lvOf(k,id,i));const cost=Math.max(1,Math.ceil(c.gold*K.REPAIR.pct));
  const min=K.REPAIR.minMin+Math.floor(r()*(K.REPAIR.maxMin-K.REPAIR.minMin+1));k.brk[brkKey(id,i)]={at:now,cost,min,until:null};out.push({id,i,cost,min})}
 done(k,reqId);log(k,{at:now,ev:'damage',list:out});return {ok:true,broken:out}}
/* 수리: 골드(마지막 건설 비용 10%) → 1~5분. 골드가 모자라면 무료 느린 수리(30분) — 영구 정지 없음 */
function repair(k,d,key,now,reqId,o){const dup=req(k,reqId);if(dup)return dup;o=o||{};now=tick(k,now,o.ctx);const v=k.brk[key];if(!v)return {ok:false,why:'not-broken'};if(v.until!=null)return {ok:false,why:'repairing'};
 if(o.free){v.until=now+30*MIN;v.free=true}else{if((d.gold|0)<v.cost)return {ok:false,why:'gold',need:v.cost};d.gold-=v.cost;v.until=now+v.min*MIN}done(k,reqId);return {ok:true,until:v.until}}

/* ---------- 모험가 길드 ---------- */
function dispatch(k,area,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);const lv=lvOf(k,'guild');if(lv<1)return {ok:false,why:'need-guild'};if(isBroken(k,'guild'))return {ok:false,why:'broken'};
 const A=K.GUILD.areas.find(a=>a.id===area);if(!A)return {ok:false,why:'area'};if(lv<A.lv)return {ok:false,why:'guild-lv',need:A.lv};
 const slots=K.GUILD.slots(lv);const used=k.guild.filter(Boolean).length;if(used>=slots)return {ok:false,why:'slots',slots};   // 미수령 칸은 다시 보내지 않음
 const r=rngFor(k,'guild');const pick=([a,b])=>a+Math.floor(r()*(b-a+1));const rw={gold:pick(A.gold)};for(const [m,rg] of Object.entries(A.mat)){const v=pick(rg);if(v)rw[m]=v}
 k.guild.push({area,s:now,e:now+A.min*MIN,rw});done(k,reqId);return {ok:true,slot:k.guild.length-1,e:now+A.min*MIN}}
function claimGuild(k,d,idx,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);const g=k.guild[idx];if(!g)return {ok:false,why:'none'};if(g.e>now)return {ok:false,why:'not-ready'};
 const c=canAdd(k,g.rw);if(!c.ok)return c;d.gold=(d.gold|0)+(g.rw.gold|0);const put=addRes(k,g.rw);k.guild.splice(idx,1);done(k,reqId);return {ok:true,rw:g.rw,put}}

/* ---------- 펫 육성소 (RPG2 에는 기존 펫 시스템이 없어 최소 구조: 알 1개 부화 → 먹이 → 성장. 전투 보정 미연결) ---------- */
function hatch(k,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);if(lvOf(k,'petcare')<1)return {ok:false,why:'need-petcare'};if(k.pet)return {ok:false,why:'has-pet'};
 k.pet={lv:1,xp:0,food:0,ft:now,at:now};done(k,reqId);return {ok:true}}
function feed(k,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);if(!k.pet)return {ok:false,why:'no-pet'};if((k.pet.food|0)<K.PET.feedCost)return {ok:false,why:'food'};
 k.pet.food-=K.PET.feedCost;k.pet.xp++;const need=k.pet.lv*5;if(k.pet.xp>=need&&k.pet.lv<Math.max(1,lvOf(k,'petcare'))*2){k.pet.xp-=need;k.pet.lv++}done(k,reqId);return {ok:true,pet:Object.assign({},k.pet)}}

/* ---------- 우편함 (스토리 자원 보상: 창고가 가득이면 여기 남음, 챕터 수만큼만 생김) ---------- */
function mail(k,id,bag,txt){if(k.mail.some(m=>m.id===id)||(k.mailDone||[]).includes(id))return false;k.mail.push({id,bag,txt});return true}
function claimMail(k,d,id,now,reqId,ctx){const dup=req(k,reqId);if(dup)return dup;now=tick(k,now,ctx);const i=k.mail.findIndex(m=>m.id===id);if(i<0)return {ok:false,why:'none'};const m=k.mail[i];
 const c=canAdd(k,m.bag);if(!c.ok)return c;d.gold=(d.gold|0)+((m.bag&&m.bag.gold)|0);addRes(k,m.bag);k.mail.splice(i,1);(k.mailDone=k.mailDone||[]).push(id);done(k,reqId);return {ok:true,bag:m.bag}}

/* ---------- 가방 ---------- */
const bagCap=k=>K.BAG_CAP[Math.max(1,palaceLv(k))-1];
function bagFree(k,d){return bagCap(k)-((d&&Array.isArray(d.bag))?d.bag.length:0)}

/* ---------- 화면용 요약 ---------- */
function view(k,d,now){const out=[];for(const B of K.BUILDINGS){const arr=inst(k,B.id);const n=Math.max(1,arr.length);for(let i=0;i<n;i++){const x=arr[i]||{lv:0,busy:null};
  const c=B.auto?{ok:false,why:'auto'}:canBuild(k,d,B.id,arr[i]?i:undefined);out.push({id:B.id,i,n:B.n,ic:B.ic,lv:x.lv|0,busy:x.busy,left:x.busy?Math.max(0,x.busy.to-now):0,broken:k.brk[brkKey(B.id,i)]||null,can:c,fn:B.fn,
   pend:(i===0&&k.pend[B.id])||null})}
  if(B.id==='barracks'&&arr.length&&arr.length<K.BARRACKS_MAX(palaceLv(k)))out.push({id:B.id,i:arr.length,n:B.n+' (새로 짓기)',ic:B.ic,lv:0,busy:null,left:0,broken:null,can:canBuild(k,d,B.id,arr.length),fn:B.fn,pend:null})}
 const res={};for(const r of K.RES)res[r]={have:k.res[r]|0,pend:pendOf(k,r),over:k.over[r]|0,cap:capOf(k,r)};for(const r of K.MATS)res[r]={have:k.res[r]|0,cap:Infinity};
 return {palace:palaceLv(k),slots:slotsOf(k),busy:busyCount(k),list:out,res,troops:troopsOf(k),troopCap:troopCap(k),defense:defense(k),wall:{lv:palaceLv(k),def:K.WALL_DEF[palaceLv(k)-1],cut:K.WALL_CUT[palaceLv(k)-1],look:K.WALL_LOOK(palaceLv(k))},
  bag:{cap:bagCap(k),used:d&&d.bag?d.bag.length:0},tix:Object.assign({},k.tix),flags:Object.assign({},k.flags),clockBack:k.clockBack|0}}

const API={create,check,tick,dayKey,capOf,totalOf,room,canAdd,addRes,spend,lvOf,palaceLv,canBuild,startBuild,lvCap,grantTicket,canTicket,useTicket,setFlag,collect,collectAll,
 gradeTable,rollGrade,eqView,claimEq,tryStartEq,craftCost,canCraft,startCraft,claimCraft,kindOf,dismantleYield,canDismantle,applyDismantle,isLocked,setLock,startProcess,
 troopsOf,troopCap,defense,setAuto,damage,repair,dispatch,claimGuild,hatch,feed,mail,claimMail,bagCap,bagFree,view,isBroken,brkKey,MIN,HOUR};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).KD2=API;
})(typeof window!=='undefined'?window:globalThis);
