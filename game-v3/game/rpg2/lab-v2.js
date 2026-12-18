/* 두뇌 RPG · 통합 개선 v2.0 — 시험 환경 연결층 (BP2.LAB_V2)
   lab.js 의 저장 트랜잭션(L.SAVE.tx) 안에서 왕국 v2(kd2)·EP1 v2 이야기(ep2)·스토리 시험(exam)을 다룬다.
   - 저장: d.kd2 (왕국 v2), d.ep2 (이야기·번외·시험·스킬 해금·미니게임 설명 기록 제외). 기존 d.kingdom(이전 후보표)은 지우지 않고 그대로 둔다.
   - 운영 저장에는 쓰지 않는다 (시험 저장 d.lab===true 에서만 동작).
   - lab.js 는 hooks 로만 부른다: 전투 시작(스킬 해금·습격 보정), 전투 끝(번외·챕터 보상), 상자 열기·판매(가방·잠금), 전직(시험 합격), 원장 반영(분해 재료). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const M=(n,g)=>isNode?require('./'+n):root.BP2[g];
const KD2=M('kd2.js','KD2'),K=M('kd2-data.js','KD2_DATA'),E=M('ep1-v2.js','EP1V2'),EX=M('exam.js','EXAM'),EG=M('equip-gen.js','EQUIP_GEN'),LG=M('ledger.js','LEDGER'),
 D=M('data.js','DATA'),GR=M('growth.js','GROWTH'),ST=M('store.js','STORE'),RNG=M('rng.js','RNG'),EV=M('ep1-events.js','EP1_EV');
let LAB=null;function bind(api){LAB=api}
const now=()=>Date.now();
const on=d=>!!(d&&d.lab===true&&d.labV2===true);   /* v2.0 규칙은 v2 로 만든 시험 캐릭터에만 (기존 시험 캐릭터·기존 검사는 이전 규칙 그대로) */
const JOB_EXAM=Object.freeze({sword:'T05',mage:'T06',tao:'T07',archer:'T08'});
const ARMOR=['top','bottom','hat','gloves','shoes'];

/* ---------- 저장 준비 ---------- */
function ensure(d,t){if(!on(d))return null;if(!KD2.check(d.kd2))d.kd2=KD2.create(t||now(),(Math.random()*4294967295)>>>0);if(!E.check(d.ep2))d.ep2=E.create();migrate(d,t);EV.ensure(d.ep2);if(d.cls)EV.rivalOf(d.ep2.ev,d.cls);return d}
/* ---------- 2026-12-15 저장 이전: 24챕터 → 25챕터 (CH21 동맹의 징표 신설) ----------
   - 표시: d.labChLayout = 25 (챕터 진행 d.labCh), d.ep2.layout = 25 (이야기 기록). 둘 다 없으면 옛 저장.
   - 옛 CH21~24 기록(완료·보상·보스·실패·시작 횟수·진행 중·기록·이야기 보상 id 'chN')을 CH22~25 로 한 칸씩. 'ch21x'(회의 시험 목걸이) 는 그대로 (중복 지급 방지).
   - 왕국 플래그 ch24(EP1 최종 완료) → ch25. 신설 CH21 은 완료로 만들지 않는다: 이미 뒤 챕터를 지난 사람에게는 '우회(skip)'로 열어 두어 진행을 막지 않음.
   - 같은 저장에 두 번 적용되지 않음 (표시 확인). */
const SHIFT_FROM=21;
function shiftKeys(o){if(!o||typeof o!=='object')return o;const out={};for(const [k,v] of Object.entries(o)){const n=+k;out[Number.isInteger(n)&&String(n)===k&&n>=SHIFT_FROM?String(n+1):k]=v}return out}
function migrate(d,t){if(d.labChLayout===E.LAYOUT&&d.ep2.layout===E.LAYOUT)return null;const rep={at:t||now(),from:24,moved:[]};
 if(d.labChLayout!==E.LAYOUT){const S=d.labCh;if(S){const any=[S.done,S.rewards,S.boss,S.fails,S.starts].some(m=>m&&Object.keys(m).some(k=>+k>=SHIFT_FROM))||(S.cur&&S.cur.ch>=SHIFT_FROM);
   if(any){for(const k of ['done','rewards','boss','fails','starts'])if(S[k])S[k]=shiftKeys(S[k]);if(S.cur&&S.cur.ch>=SHIFT_FROM)S.cur.ch++;(S.log||[]).forEach(x=>{if(x&&x.ch>=SHIFT_FROM)x.ch++});
    if(!S.done[21]&&Object.keys(S.done).some(k=>+k>21)){S.skip=Array.from(new Set((S.skip||[]).concat([21])));rep.skip=[21]}rep.moved.push('labCh')}
   if(d.labHunt&&d.labHunt.mode==='chapter'&&d.labHunt.ch>=SHIFT_FROM){d.labHunt.ch++;rep.moved.push('labHunt')}}   // 편성 해시가 달라 진행 중 시도는 다시 시작 (기존 plan-changed 규칙)
  d.labChLayout=E.LAYOUT}
 if(d.ep2.layout!==E.LAYOUT){const s=d.ep2;if(s.ch&&Object.keys(s.ch).some(k=>+k>=SHIFT_FROM)){s.ch=shiftKeys(s.ch);rep.moved.push('ep2.ch')}
  if(s.items){const it={};let mv=false;for(const [k,v] of Object.entries(s.items)){const m=/^ch(\d+)$/.exec(k);if(m&&+m[1]>=SHIFT_FROM){it['ch'+(+m[1]+1)]=v;mv=true}else it[k]=v}if(mv){s.items=it;rep.moved.push('ep2.items')}}
  if(d.kd2&&d.kd2.flags&&d.kd2.flags.ch24){delete d.kd2.flags.ch24;d.kd2.flags.ch25=true;rep.moved.push('flag ch24→ch25')}
  s.layout=E.LAYOUT;s.ver=E.VERSION;if(rep.moved.length)(s.migrated=s.migrated||[]).push(rep)}
 return rep}
const ctxOf=d=>({plv:GR.levelOf(d),cls:d.cls});
function tickD(d,t){ensure(d,t);return KD2.tick(d.kd2,t,ctxOf(d))}
const bagFree=d=>KD2.bagFree(d.kd2,d);
/* 장비 만들기 (기존 등급별 능력치·옵션 규칙 = equip-gen, 시험 정책 lab-1) */
function genItem(d,spec,src){const slot=spec.slot==='armor-random'?RNG.pick(RNG.seeded(LG.hash64(spec.seed||'x').length*7919+1),ARMOR):spec.slot;
 const pol=LAB&&LAB.LAB_POLICY;const allowed=(EG.gradesFor(LAB?LAB.MV:1,spec.lv,pol)||['common']).filter(g=>g!=='mythic'&&g!=='uncommon');let grade=spec.grade;
 const order=['common','rare','epic','legendary'];while(!allowed.includes(grade)&&order.indexOf(grade)>0)grade=order[order.indexOf(grade)-1];   // 레벨에 맞지 않는 등급은 바로 아래로
 const base={mv:LAB?LAB.MV:1,slot,lv:spec.lv,grade,playerCls:d.cls,seed:String(spec.seed||src),from:{src:src||'kd2',lv:spec.lv}};
 /* 직업 제한 장비는 플레이어 직업 100% (cls 고정), 공용 부위는 기존 공용 규칙 */let r=EG.generate(Object.assign({cls:d.cls},base),pol);if(!r.ok||(r.item&&r.item.cls==null&&false))r=EG.generate(base,pol);if(!r.ok)return null;
 const it=r.item;it.uid=LG.newUid(src==='craft'?'craft':'kd2');it.sum=EG.sumOf(it);return it}

/* ---------- 왕국 v2 동작 (모두 저장 트랜잭션 하나) ---------- */
const tx=(L,name,f)=>L.SAVE.tx(name,d=>{if(!on(d)||!d.cls)return {ok:false,why:'no-char'};ensure(d);return f(d,now())});
const kd={
 view:(d,t)=>{ensure(d,t);return KD2.view(d.kd2,d,t)},
 build:(L,id,i,rid)=>tx(L,'kd2-build',(d,t)=>{if(d.ep2.trap&&id!=='palace')return {ok:false,why:'trap'};return KD2.startBuild(d.kd2,d,id,i,t,rid,ctxOf(d))}),
 ticket:(L,lv,rid)=>tx(L,'kd2-ticket',(d,t)=>KD2.useTicket(d.kd2,lv,t,rid,ctxOf(d))),
 collect:(L,id,rid,amount)=>tx(L,'kd2-collect',(d,t)=>KD2.collect(d.kd2,d,id,t,rid,amount,ctxOf(d))),
 collectAll:(L,rid)=>tx(L,'kd2-collect-all',(d,t)=>KD2.collectAll(d.kd2,d,t,rid,ctxOf(d))),
 claimEq:(L,id,rid)=>tx(L,'kd2-eq',(d,t)=>{tickD(d,t);const r=KD2.claimEq(d.kd2,d,id,t,rid,{bagFree:bagFree(d),ctx:ctxOf(d),gen:s=>genItem(d,s,'kd2')});if(r.ok&&r.item&&!r.dup)d.bag.push(r.item);return r}),
 craft:(L,id,grade,slot,rid)=>tx(L,'kd2-craft',(d,t)=>KD2.startCraft(d.kd2,d,id,grade,slot,GR.levelOf(d),t,rid,ctxOf(d))),
 claimCraft:(L,id,rid)=>tx(L,'kd2-craft-claim',(d,t)=>{tickD(d,t);const r=KD2.claimCraft(d.kd2,d,id,t,rid,{bagFree:bagFree(d),ctx:ctxOf(d),gen:s=>genItem(d,s,'craft')});if(r.ok&&r.item&&!r.dup)d.bag.push(r.item);return r}),
 lock:(L,uid,v)=>tx(L,'kd2-lock',d=>{if(!d.bag.some(x=>x&&x.uid===uid))return {ok:false,why:'not-in-bag'};KD2.setLock(d.kd2,uid,v);return {ok:true}}),
 process:(L,n,rid)=>tx(L,'kd2-proc',(d,t)=>KD2.startProcess(d.kd2,d,n,t,rid,ctxOf(d))),
 auto:(L,v)=>tx(L,'kd2-auto',d=>KD2.setAuto(d.kd2,v)),
 repair:(L,key,rid,free)=>tx(L,'kd2-repair',(d,t)=>KD2.repair(d.kd2,d,key,t,rid,{free,ctx:ctxOf(d)})),
 dispatch:(L,area,rid)=>tx(L,'kd2-guild',(d,t)=>KD2.dispatch(d.kd2,area,t,rid,ctxOf(d))),
 claimGuild:(L,i,rid)=>tx(L,'kd2-guild-claim',(d,t)=>KD2.claimGuild(d.kd2,d,i,t,rid,ctxOf(d))),
 hatch:(L,rid)=>tx(L,'kd2-hatch',(d,t)=>KD2.hatch(d.kd2,t,rid,ctxOf(d))),
 feed:(L,rid)=>tx(L,'kd2-feed',(d,t)=>KD2.feed(d.kd2,t,rid,ctxOf(d))),
 mail:(L,id,rid)=>tx(L,'kd2-mail',(d,t)=>KD2.claimMail(d.kd2,d,id,t,rid,ctxOf(d))),
 tick:L=>tx(L,'kd2-tick',(d,t)=>{tickD(d,t);return {ok:true}})};
/* 분해: 원장 판매 경로(가격 0)로 가방에서 빼고, 같은 쓰기 안에서 재료 지급 (onApply 훅) */
async function dismantle(L,uid){const d0=LAB.read(L);if(!d0||!on(d0))return {ok:false,why:'no-char'};ensure(d0);const it=(d0.bag||[]).find(x=>x&&x.uid===uid);const c=KD2.canDismantle(d0.kd2,d0,it);if(!c.ok)return c;
 const env=await L.ledger();const r=await LG.sell(env,uid,{price:()=>0,tag:'dismantle'});return r&&r.ok?Object.assign({},r,{dismantled:true}):r}
function onApply(d,r){if(!r||r.kind!=='sell'||!on(d))return;ensure(d);const it=r.item||null;if(r.dis&&r.it)KD2.applyDismantle(d.kd2,r.it)}

/* ---------- 이야기 보상 (챕터·번외 첫 완료 1회) ---------- */
function giveReward(d,id,rw,t,src){const s=d.ep2;if(s.items[id])return null;const out={id,txt:rw.txt,items:[],mail:null,skill:null};
 if(rw.skill){s.skills[rw.skill]=true;out.skill=E.SKILL_TXT[rw.skill]}
 if(rw.exp>0){out.exp=rw.exp|0;out.levelUp=GR.gainExp(d,rw.exp|0)}   /* 2026-12-16: 챕터 완료 경험치 (첫 완료 1회, 기존 경험치 곡선·레벨업 회복 그대로) */
 if(rw.flag){KD2.setFlag(d.kd2,rw.flag)}
 if(rw.relation)s.rel=rw.relation;if(rw.land)s.land=(s.land|0)+rw.land;
 if(rw.gold)d.gold=(d.gold|0)+rw.gold;
 const mats={};for(const r of ['hero','boss'])if(rw[r])mats[r]=rw[r];if(Object.keys(mats).length)KD2.addRes(d.kd2,mats);
 if(rw.res){KD2.mail(d.kd2,id,Object.assign({},rw.res),rw.txt+' (건설 재료)');out.mail=rw.res}
 if(rw.item){const lv=Math.max(1,Math.min(50,GR.levelOf(d)));const spec={slot:rw.item.slot,grade:rw.item.grade,lv,seed:'ep2:'+id+':'+(d.labCid||'')};
  if(bagFree(d)>0){const it=genItem(d,spec,'quest');if(it){d.bag.push(it);out.items.push(it.uid)}}else{s.pendItems=s.pendItems||[];if(s.pendItems.length<20)s.pendItems.push({id,spec})}}   // 가방이 가득이면 대기 (최대 20, 지우지 않음)
 s.items[id]={at:t,src};return Object.assign({ok:true},out)}
function claimPendItems(L){return tx(L,'ep2-pend',d=>{const s=d.ep2;const got=[];while((s.pendItems||[]).length&&bagFree(d)>0){const p=s.pendItems.shift();const it=genItem(d,p.spec,'quest');if(it){d.bag.push(it);got.push(it.uid)}}return {ok:true,got,left:(s.pendItems||[]).length}})}
/* 무작위 장비 (시련의 숲·숨겨진 땅): 희귀 75% · 영웅 25% → 레벨 제한으로 아래 등급 */
function stageItem(d,id){const r=RNG.seeded(LG.hash64('st:'+id+':'+(d.labCid||'')).split('').reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7));return {slot:RNG.pick(r,['weapon'].concat(ARMOR)),grade:r()<.75?'rare':'epic'}}

/* ---------- 전투 훅 ---------- */
function skillsFor(d,skills){if(!on(d))return skills;ensure(d);const s=d.ep2;return skills.filter(id=>{const k=D.SKILL[id];if(!k)return true;return k.cat==='super'||E.skillOn(s,k.cat)})}
/* Q03 습격: 왕국 방어력이 적 HP 를 깎음 (담장 피해 감소 % + 병력 보정, 최대 40%) — 전투 기록(spawn)에 고정 */
function raidCut(d){ensure(d);const k=d.kd2;const w=K.WALL_CUT[KD2.palaceLv(k)-1];const troops=Math.min(20,Math.floor(KD2.troopsOf(k)/10)*2);return Math.min(40,w+troops)}
function tuneSpawn(d,spawn){if(!on(d)||!d.labHunt||d.labHunt.mode!=='quest'||!d.labHunt.raid)return;const cut=raidCut(d);for(const m of spawn){m.maxHp=Math.max(1,Math.round(m.maxHp*(100-cut)/100));m.hp=Math.min(m.hp,m.maxHp);m.raidCut=cut}}
function onEnd(d,L,rec,phase,out){if(!on(d))return;ensure(d);const h=d.labHunt;const t=now();
 if(h&&h.mode==='quest'){const s=d.ep2;const q=s.q[h.q]||(s.q[h.q]={stages:{},fails:0});const won=phase==='win';q.last={stage:h.stage,won,at:t};
  if(won){q.stages[h.stage]=q.stages[h.stage]||{won:t};const Q=E.SIDE.find(x=>x.id===h.q);
   if(h.q==='Q04'){const id='Q04:'+h.stage;if(!s.items[id]){out.v2=giveReward(d,id,{txt:'숨겨진 땅 최초 승리',item:stageItem(d,id)},t,'Q04')}if(Object.keys(q.stages).length>=3)q.done=t}
   if(h.q==='Q03'){q.done=q.done||t;out.v2=giveReward(d,'Q03',Q.reward,t,'Q03');out.fled=true}
   if(h.q==='Q02'){q.stages[h.stage].needExam=true}}
  else{q.fails=(q.fails|0)+1;if(h.q==='Q03'){const r=KD2.damage(d.kd2,t,'raid:'+rec.bid,ctxOf(d));out.damage=r.broken||[]}}
  h.done=true}
 if(h&&h.mode==='chapter')evBattleEnd(d,h,rec,phase==='win',out,t);
 if(out.chapter&&out.chapter.cleared&&out.chapter.first&&h&&h.mode==='chapter')out.v2=onChapter(d,h.ch,t)}
/* ---------- 2026-12-15 EP1 이벤트 (ep1-events.js) 전투 연결 ---------- */
/* 카엘(주요 NPC) 직업 = 주인공이 고르지 않은 직업 (EV.rivalOf, 처음 정한 뒤 고정). 그 직업의 기본 스킬 4종 */
function pilotSkills(cls){const out=[];if(!cls)return out;for(const cat of ['sub','main','power','ult']){const id=Object.keys(D.SKILL).find(k=>D.SKILL[k].cls===cls&&D.SKILL[k].cat===cat);if(id)out.push(id)}return out}
/* 카엘 능력치: 주인공과 같은 레벨·같은 장비 보너스, 기본 HP·MP 는 카엘 직업 성장표 (주인공 직업 값을 복사하지 않음) */
function rivalStats(d,cls){const nd=Object.assign({},d,{cls});return {maxHp:GR.finalHp(nd),maxMp:GR.finalMp(nd)}}
const chHunt=d=>d.labHunt&&d.labHunt.mode==='chapter'&&!d.labHunt.done?d.labHunt:null;
/* 다음 전투를 시작하기 전에 정해야 할 이야기 선택 */
function battleGate(d){if(!on(d))return null;ensure(d);const h=chHunt(d);if(!h)return null;const ev=d.ep2.ev;
 if(h.ch===6&&h.at===2&&!EV.forestReady(ev))return {ok:false,why:'event',ev:EV.signalOf(ev)?'forest':'signal'};
 if(h.ch===24&&h.at===1&&!(ev.ch24&&ev.ch24.path))return {ok:false,why:'event',ev:'ch24-path'};return null}
function pilotFor(d){if(!on(d))return null;ensure(d);const h=chHunt(d);if(!h||h.ch!==24)return null;const c=d.ep2.ev.ch24;if(!c||!c.path)return null;if(EV.pilotAt(c.path,h.at)!=='warrior')return null;
 const cls=EV.rivalOf(d.ep2.ev,d.cls).cls;const sk=pilotSkills(cls);if(sk.length<4)return null;const s=rivalStats(d,cls);
 return {who:'warrior',cls,name:EV.RIVAL.name,skills:sk,maxHp:s.maxHp,maxMp:s.maxMp}}
function onBattleStart(d,rec){if(!on(d))return;const h=chHunt(d);if(!h)return;const ev=d.ep2.ev;
 if(h.ch===24&&(h.at===1||h.at===2)){EV.ch24BattleStart(ev,h.at,rec.bid);rec.ev24={idx:h.at,path:ev.ch24.path,pilot:EV.pilotAt(ev.ch24.path,h.at)}}
 if(h.ch===6&&h.at===2&&ev.forest&&ev.forest.mode==='scout'){const b=rec.spawn.find(m=>BOSSISH((D.MONSTERS[m.id]||{}).rank));if(b)rec.preTarget=b.uid;rec.ev6='scout'}}   /* 정찰대 선구출: 수하 뒤의 스니가르가 처음부터 선택 대상 (바꿀 수 있음) */
const BOSSISH=r=>['중간 보스','군단장','최종 보스'].includes(r);
function allyCheck(d,rec){if(!on(d))return {ok:false,why:'ally-none'};ensure(d);if(!rec.ev24)return {ok:false,why:'ally-none'};const k=EV.assistCan(d.ep2.ev,rec.ev24.idx);return k.ok?{ok:true,pct:EV.ASSIST_PCT}:k}
function allyUse(d,rec,n,block){EV.assistUse(d.ep2.ev,rec.ev24.idx,rec.bid,n,now(),block)}
function resumeAt(d,ch){if(!on(d))return 0;ensure(d);if(ch!==24)return 0;return EV.ch24Resume(d.ep2.ev)}
function evBattleEnd(d,h,rec,won,out,t){const ev=d.ep2.ev;const idx=rec.stage;
 if(h.ch===24&&(idx===1||idx===2))EV.ch24BattleEnd(ev,idx,won,t);
 if(h.ch===6&&idx===2&&won&&EV.forestAfterBoss(ev,t))out.ev={rescued:'after-boss'};
 if(h.ch===24&&won&&out.chapter&&out.chapter.cleared)EV.ch24Clear(ev,t);
 if(out.chapter&&out.chapter.cleared&&h.ch===21)EV.ch21Open(ev,t)}
/* 이벤트 화면 동작 (모두 저장 트랜잭션 하나) */
const done=(d,ch)=>!!(d.labCh&&d.labCh.done&&d.labCh.done[ch]);
const evApi={
 signal:(L,order)=>tx(L,'ev-signal',(d,t)=>{if(!done(d,4))return {ok:false,why:'locked'};return EV.setSignal(d.ep2.ev,order,t,d.ep2.ev.forest||done(d,6)?'note':'ch4')}),
 forest:(L)=>tx(L,'ev-forest',(d,t)=>{const f=EV.forestMake(d.ep2.ev,d.labCid||'x',t);return f?{ok:true,forest:f}:{ok:false,why:'need-signal'}}),
 pick:(L,i)=>tx(L,'ev-forest-pick',(d,t)=>{if(!d.ep2.ev.forest)EV.forestMake(d.ep2.ev,d.labCid||'x',t);if(!d.ep2.ev.forest)return {ok:false,why:'need-signal'};return EV.forestPick(d.ep2.ev,i,t)}),
 bossFirst:(L)=>tx(L,'ev-forest-boss',(d,t)=>EV.forestBossFirst(d.ep2.ev,t)),
 ch21:(L,act)=>tx(L,'ev-ch21',(d,t)=>{const ev=d.ep2.ev;if(!ev.ch21){if(!done(d,21))return {ok:false,why:'locked'};EV.ch21Open(ev,t)}
  if(!ev.ch21.healed&&!ev.ch21.done&&act!=='skip'&&LAB){ST.restoreAll(d,LAB.cfg());ev.ch21.healed=t}   /* 조우 전 HP·MP 전량 회복 (한 번) */
  return EV.ch21Step(ev,act,t)}),
 colo:(L,result,src)=>tx(L,'ev-colo',(d,t)=>EV.setColo(d.ep2.ev,result,t,src)),
 path:(L,path)=>tx(L,'ev-ch24-path',(d,t)=>{if(d.labBattle&&!d.labBattle.end)return {ok:false,why:'battle'};const h=chHunt(d);if(!h||h.ch!==24||h.at<1)return {ok:false,why:'not-now'};return EV.choosePath(d.ep2.ev,path,h)}),
 view:(L)=>{const d=LAB.read(L);if(!d||!on(d))return null;const c=JSON.parse(JSON.stringify(d));ensure(c);const ev=c.ep2.ev;const h=chHunt(c);
  return {ev,nb:EV.notebook(ev,ch=>done(c,ch)),gate:battleGate(c),hunt:h?{ch:h.ch,at:h.at}:null,rival:EV.rivalInfo(ev),pilotSkills:pilotSkills(ev.rival&&ev.rival.cls),ch24Plan:E.CHAPTERS[23].battles.map(b=>b.map(code=>E.monId(code)))}}};
function onChapter(d,ch,t){if(!on(d))return null;ensure(d);d.ep2.ch[ch]=d.ep2.ch[ch]||{at:t};const ev=d.ep2.ev;
 if(ch===3&&!ev.lumi)ev.lumi={at:t};if(ch===21)EV.ch21Open(ev,t);   /* 이벤트 1: CH3 루미 · CH21 EP2 보스 2턴 조우 열기 */if(ch===16&&!(d.ep2.q.Q05&&d.ep2.q.Q05.done)&&!d.ep2.trapSeen){d.ep2.trap=true;d.ep2.trapSeen=true}   /* Q05: CH16 뒤 벨카르딘의 결계 (새 건설만 멈춤, 시험 합격으로 해제) */
 const rw=E.chapterReward(ch);if(!rw)return null;if(rw.exam)return {ok:true,exam:rw.exam};return giveReward(d,'ch'+ch,rw,t,'ch'+ch)}
/* 번외 전투 시작: 한 번에 전투 1회짜리 사냥 (mode 'quest') */
function startQuest(L,qid,stage){return L.SAVE.tx('ep2-quest',d=>{if(!on(d)||!d.cls)return {ok:false,why:'no-char'};ensure(d);if(d.labBattle&&!d.labBattle.end)return {ok:false,why:'battle'};
 if(d.labHunt&&!d.labHunt.done&&d.labHunt.at>0)return {ok:false,why:'hunt-active'};if(d.labCh&&d.labCh.cur&&!d.labCh.cur.over)return {ok:false,why:'chapter-active'};
 const Q=E.SIDE.find(x=>x.id===qid);if(!Q||!Q.stages)return {ok:false,why:'quest'};if(!sideOpenD(d,qid))return {ok:false,why:'locked'};const st=Q.stages[stage|0];if(!st)return {ok:false,why:'stage'};
 const q=d.ep2.q[qid]||{stages:{}};if(qid==='Q02'&&stage>0&&!(q.stages[stage-1]&&q.stages[stage-1].exam))return {ok:false,why:'prev-stage'};if(qid==='Q04'&&stage>0&&!(q.stages[stage-1]))return {ok:false,why:'prev-stage'};
 if(qid==='Q03'&&q.done)return {ok:false,why:'done'};
 const ids=st.battle.map(c=>E.monId(c));if(!ids.every(id=>!!D.MONSTERS[id]))return {ok:false,why:'master-missing'};
 d.labHunt={version:2,mode:'quest',id:'q'+t36(),q:qid,stage:stage|0,raid:!!st.raid,encounters:[{stage:'b1',ids}],at:0,done:false,pending:[],lab:true,master:d.labMaster||null};d.labNewCh=true;return {ok:true,q:qid,stage}})}
const t36=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function sideOpenD(d,qid){const done=ch=>!!(d.labCh&&d.labCh.done&&d.labCh.done[ch]);return E.sideOpen(d.ep2,qid,done)}

/* ---------- 시험 ---------- */
function examStart(L,id,o){o=o||{};return tx(L,'ep2-exam',(d,t)=>{const s=d.ep2;const ex=EX.byId(id);if(!ex)return {ok:false,why:'exam'};
 if(o.mode!=='review'){if(ex.job){if(ex.job!==d.cls)return {ok:false,why:'other-job'};if(GR.levelOf(d)<15)return {ok:false,why:'lv15'}}
  const gate={T01:4,T02:8,T03:8,T04:8,T09:16,T10:18,T11:21}[id]   /* T11: 왕들의 회의(CH22) 앞 챕터 = CH21 완료 (옛 24챕터에서는 CH20). 옛 저장의 CH21 우회는 아래 */;const done=ch=>!!(d.labCh&&d.labCh.done&&d.labCh.done[ch]);if(gate&&!done(gate)&&!(id==='T11'&&done(22)))return {ok:false,why:'locked'};
  const q2=s.q.Q02;if(id==='T02'&&!(q2&&q2.stages[0]))return {ok:false,why:'battle-first'};if(id==='T03'&&!(q2&&q2.stages[1]))return {ok:false,why:'battle-first'};if(id==='T04'&&!(q2&&q2.stages[2]))return {ok:false,why:'battle-first'}}
 else if(KD2.lvOf(d.kd2,'library')<1)return {ok:false,why:'need-library'};
 return EX.start(s,id,d.labAge||7,t,{mode:o.mode,set:o.set})})}
const examAnswer=(L,i,v)=>tx(L,'ep2-exam-ans',d=>EX.answer(d.ep2,i,v));
const examGo=(L,i)=>tx(L,'ep2-exam-go',d=>EX.go(d.ep2,i));
function examSubmit(L,abandon){return tx(L,'ep2-exam-submit',(d,t)=>{const s=d.ep2;const e=s.exam;if(!e||e.over)return {ok:false,why:'no-exam'};const r=abandon?EX.abandon(s,t):EX.submit(s,t);if(!r.ok)return r;
 const out=Object.assign({},r);if(e.mode==='real'&&r.result.passed){const id=e.id;
  if(id==='T01')out.v2=giveReward(d,'Q01',E.SIDE[0].reward,t,'Q01');
  if(['T02','T03','T04'].includes(id)){const st={T02:0,T03:1,T04:2}[id];const q=s.q.Q02||(s.q.Q02={stages:{}});(q.stages[st]=q.stages[st]||{}).exam=t;const rid='Q02:'+st;if(!s.items[rid])out.v2=giveReward(d,rid,{txt:'시련의 숲 '+(st+1)+'차 최초 성공',item:stageItem(d,rid)},t,'Q02');if(st===2)q.done=t}
  if(id==='T09'){s.trap=false;(s.q.Q05=s.q.Q05||{stages:{}}).done=t}
  if(id==='T10'){(s.q.Q06=s.q.Q06||{stages:{}}).done=t;out.v2=giveReward(d,'Q06',E.SIDE[5].reward,t,'Q06')}
  if(id==='T11')out.v2=giveReward(d,'ch21x',{txt:'왕들의 회의 시험 성공: 목걸이',item:{slot:'necklace',grade:'epic'}},t,'ch22')}   /* 지급 id 'ch21x' 는 옛 저장과 같게 그대로 (중복 지급 방지) */
 return out})}
const examClose=L=>tx(L,'ep2-exam-close',d=>EX.close(d.ep2));
/* Q05 결계: CH16 완료 뒤 시험 전까지 (새 건설 시작만 막힘, 수리·수령·사냥·이야기는 그대로) */
function trapOn(L){return tx(L,'ep2-trap',d=>{const done=!!(d.labCh&&d.labCh.done&&d.labCh.done[16]);if(done&&!(d.ep2.q.Q05&&d.ep2.q.Q05.done)&&!d.ep2.trapSeen){d.ep2.trap=true;d.ep2.trapSeen=true}return {ok:true,trap:d.ep2.trap}})}
/* 전직 1차: 직업 시험 합격 전에는 불가 */
function jobGate(d){if(!on(d))return null;ensure(d);const path=d.job&&Array.isArray(d.job.path)?d.job.path:[];if(path.length)return null;const ex=JOB_EXAM[d.cls];if(ex&&!d.ep2.passed[ex])return {ok:false,why:'job-exam',exam:ex};return null}
/* 보조 스킬 두 번째 세트: CH11 전에는 처음 가진 보조 스킬만 */
function skillGate(d,id){if(!on(d))return null;ensure(d);const k=D.SKILL[id];if(!k)return null;if(!E.skillOn(d.ep2,k.cat))return {ok:false,why:'skill-locked',cat:k.cat};
 if(k.cat==='sub'&&!d.ep2.skills.sub2){const first=(d.owned||[]).find(x=>D.SKILL[x]&&D.SKILL[x].cat==='sub'&&D.SKILL[x].cls===d.cls);if(first&&first!==id)return {ok:false,why:'skill-locked',cat:'sub2'}}return null}

function state(L){const d=LAB.read(L);if(!d||!on(d))return null;const c=JSON.parse(JSON.stringify(d));ensure(c);const t=now();KD2.tick(c.kd2,t,ctxOf(c));return {d:c,t,kd:KD2.view(c.kd2,c,t),eq:{smith:KD2.eqView(c.kd2,'smith',t),armory:KD2.eqView(c.kd2,'armory',t)},ep2:c.ep2,exam:EX.view(c.ep2)}}
const API={bind,ensure,migrate,battleGate,pilotFor,onBattleStart,allyCheck,allyUse,resumeAt,ev:evApi,EV,kd,dismantle,onApply,giveReward,claimPendItems,skillsFor,tuneSpawn,raidCut,onEnd,onChapter,startQuest,sideOpenD,examStart,examAnswer,examGo,examSubmit,examClose,trapOn,jobGate,skillGate,state,JOB_EXAM,genItem,on};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB_V2=API;
})(typeof window!=='undefined'?window:globalThis);
