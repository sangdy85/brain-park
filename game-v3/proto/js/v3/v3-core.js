/* Brain Park RPG2 v3.0 통합 — 게임 상태 핵심 (V3)
   - 실제 RPG2 시험 게임층(BP2.LAB: 저장·챕터·보상·물약·왕국·이벤트)을 그대로 쓴다. 계산은 LAB·엔진이 하고, 화면은 결과만 그린다.
   - 저장 공간: 'bp2lab-v3:<계정>:' (운영 저장 'bp2:'·기존 시험 'bp2lab:' 과 분리). 운영 저장 자동 이전 없음.
   - EP1 몬스터 수치: 이 PC 에 실제 원본이 없어 합성 원본(v3-syn-ep1.js)을 시험 마스터로 설치한다 (화면에 '합성 수치' 표시).
   - 화면 전용 상태(탐험 위치·전투 복귀·최근 사용 기술·도서관 연습 기록·설정)는 'bp-v3-ui:v1:<계정>' 에 따로. */
(function(g){
'use strict';
const BP2=g.BP2,D=BP2.DATA,LAB=BP2.LAB,LM=BP2.LAB_MASTER,PL=BP2.LAB_PLAN,E=BP2.EP1V2,SH=BP2.LAB_SHOP,GR=BP2.GROWTH,ST=BP2.STORE,SG=BP2.SUPER_GAUGE,V2=BP2.LAB_V2,EV=BP2.EP1_EV;
const Q=new URLSearchParams(location.search);
const ACCT=(Q.get('acct')||localStorage.getItem('bp-v3-acct')||'trial').replace(/[^\w-]/g,'').slice(0,40)||'trial';
const PREFIX='bp2lab-v3:'+ACCT+':';
/* 시험 마스터: 합성 원본 → EP1 v2 25챕터 편성 (ep1-events 와 같은 방법) */
let M=null,MERR=null;
try{const X=E.extendSource(g.BP_V3_SYN);const b=LM.build(X);if(!b.ok)throw new Error('master '+JSON.stringify(b.err));const pb=PL.build(b.master,E.planRows(),{ep1:true});if(!pb.ok)throw new Error('plan '+pb.errors.join(','));M=PL.attach(b.master,pb).master}catch(e){MERR=e;console.error('[V3] master',e)}
const L=LAB.open({prefix:PREFIX,idbName:'brainpark-v3-'+ACCT,freeSkills:true,superGate:true/* 2026-12-16: 초필살기는 3차 전직(Lv45) 뒤 배운 다음에만 */});
if(M)LAB.useMaster(L,M);
/* ---- 화면 전용 상태 ---- */
const UKEY='bp-v3-ui:v1:'+ACCT;
const UDEF=()=>({v:1,pos:{},ret:null,recent:{},fav:[],mgHist:{},practice:{},seen:{},opt:{shake:true,fx:'full'},kmode:'walk'});
let U=(()=>{try{const u=JSON.parse(localStorage.getItem(UKEY)||'null');if(u&&u.v===1)return Object.assign(UDEF(),u)}catch(e){}return UDEF()})();
const saveU=()=>{try{localStorage.setItem(UKEY,JSON.stringify(U))}catch(e){}};
/* ---- 읽기 ---- */
const read=()=>LAB.read(L);
const cfg=()=>LAB.cfg();
const hasChar=()=>{const d=read();return !!(d&&d.cls&&d.lab)};
const lvOf=d=>GR.levelOf(d);
const expPct=d=>{try{const p=GR.expProgress(d.exp,d.lv);return Math.round(p.pct!=null?p.pct*(p.pct<=1?100:1):(p.cur/Math.max(1,p.need))*100)}catch(e){return 0}};
function hpmp(d){const c=cfg();const mh=ST.maxHp(d),mm=ST.maxMp(d,c);return {hp:d.hp==null?mh:Math.min(mh,d.hp),maxHp:mh,mp:mm==null?null:ST.curMp(d,c),maxMp:mm}}
/* 디자인 시안 상태(S)를 실제 저장 값으로 맞춤: 상단 바·초상화가 실제 캐릭터를 보이게 */
function syncS(){const S=g.DR&&g.DR.S;const d=read();if(!S||!d||!d.cls)return d;S.cls=(d.labBattle&&!d.labBattle.end&&d.labBattle.p0&&d.labBattle.pilot)?d.cls:d.cls;S.lv=lvOf(d);S.exp=expPct(d);S.gold=d.gold|0;S.gems=(d.kd2&&d.kd2.res&&d.kd2.res.hero)|0;
 if(d.kd2&&d.kd2.res)S.res=Object.assign({},S.res,d.kd2.res);S.age=d.labAge||S.age;const cv=chapterView();if(cv)S.progress={done:Math.max(0,(cv.next||26)-1),cur:cv.next||25};return d}
async function newChar(cls,age){if(!M)return {ok:false,why:'master'};const r=await LAB.newChar(L,cls,{master:M.id,baseSet:true,age:age||8,v2:true});U=UDEF();saveU();return r}
async function resetChar(){/* 이 시험판 저장 공간만 지움 (운영·다른 시험 저장 그대로) */const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&(k.indexOf(PREFIX)===0||k===UKEY))ks.push(k)}ks.forEach(k=>localStorage.removeItem(k));U=UDEF();try{L.close()}catch(e){}}
const chapterView=()=>{try{return LAB.chapterView(L)}catch(e){return null}};

/* ================= 기술 분류 (PHASE 09~11) =================
   표시 분류(commandGroup)와 실제 규칙(엔진 스킬 cat)을 나눈다. 기술 ID 는 그대로.
   기존 보조(sub) → 공격(attack) 목록, 내부 미니게임 난이도 'support' 유지 · 주(main) · 강화(power→enhance) · 필살기(ult→finisher)
   특수1·2: 기존 직업 특수(LAB_JOBS 'special' 효과)가 있으면 연결, 없으면 잠금 · 초필살기(super): 따로 게이지 영역 (특수2 로 바꾸지 않음) */
const GROUP_OF={sub:'attack',main:'main',power:'enhance',ult:'finisher',super:'super'};
const TIER_OF={sub:'support',main:'main',power:'enhance',ult:'finisher',super:'finisher'};
const GROUP_N={attack:'공격',main:'주 스킬',enhance:'강화 스킬',finisher:'필살기',special1:'특수스킬 1',special2:'특수스킬 2',super:'초필살기'};
const ORIG_N={sub:'기존 보조 스킬',main:'주 스킬',power:'강화 스킬',ult:'필살기',super:'초필살기 (시험)'};
const superId=cls=>LAB.superId(cls);
function targetType(s){if(!s)return '단일';if(s.aoe||s.rain)return '광역';if(s.volley)return '연속 (대상 수에 따라 나눔)';return '단일'}
/* 이 직업의 모든 기술 (기본 4 + 보유한 v12 직업 기술 + 초필살기) */
function classSkills(d){const cls=d.cls;const ids=D.SKILLS.filter(s=>s.cls===cls).map(s=>s.id);for(const id of (d.owned||[]))if(!ids.includes(id)&&D.SKILL[id]&&D.SKILL[id].cls===cls)ids.push(id);const sid=superId(cls);if(D.SKILL[sid])ids.push(sid);return ids}
/* 획득 여부: 보유(owned) + 이야기 해금(EP1 v2: 보조 CH0·주 CH2·강화 CH4·필살 CH6 완료) */
function acquired(d,id){const s=D.SKILL[id];if(!s)return {ok:false,why:'없는 기술'};if(s.cls!==d.cls)return {ok:false,why:'다른 직업 기술'};
 if(s.cat==='super')return LAB.superLearned(d)?{ok:true}:{ok:false,why:'Lv45 3차 전직 후 획득'};if(!(d.owned||[]).includes(id))return {ok:false,why:'아직 획득하지 않음'};
 const gte=V2&&V2.skillGate?V2.skillGate(d,id):null;if(gte){const at=(E.SKILL_UNLOCK||{})[s.cat];return {ok:false,why:at?`${V3.chTag(at)} 완료 후 획득`:'아직 획득하지 않음'}}
 return {ok:true}}
const WHY={mana:'MP 부족',locked:'아직 획득하지 않음',equip:'이번 전투 목록에 없음',gauge:'필요한 게이지 부족',phase:'지금은 사용할 수 없음',cool:'재사용 대기'};
/* SkillCommandView 목록. B 가 있으면 전투 중 사용 가능 여부(엔진 canUse)까지 */
function skillViews(d,B,rec){const out=[];const order=d.owned||[];
 const PIL=!!(rec&&rec.pilot);   /* CH24 동료(카엘) 조작 전투: 카엘 직업 기본 기술(이번 전투 목록)을 그대로 보여 줌 */
 for(const id of (PIL?rec.skills:classSkills(d))){const s=D.SKILL[id];if(!s)continue;const grp=GROUP_OF[s.cat]||'special1';const a=PIL?{ok:true}:acquired(d,id);let usable=a.ok,why=a.ok?null:a.why;
  if(B&&a.ok){if(s.cat==='super'){if(!SG.canUse2(d.sg)){usable=false;why='필요한 게이지 부족'}else if(rec&&rec.pilot){usable=false;why='동료 조작 중'}}
   else if(rec&&!rec.skills.includes(id)){usable=false;why='이번 전투 목록에 없음'}else{const u=B.canUse(id);if(!u.ok){usable=false;why=WHY[u.why]||'사용할 수 없음'}}}
  const cost=B&&a.ok&&s.cat!=='super'?(()=>{try{const u=B.canUse(id);return u.cost!=null?u.cost:null}catch(e){return null}})():null;
  out.push({skillId:id,commandGroup:grp,originalSkillType:s.cat,minigameTier:TIER_OF[s.cat],acquired:a.ok,usable,unavailableReason:why,
   name:s.n,desc:s.desc||'',dmg:s.dmg||null,crit:s.crit||null,target:targetType(s),status:s.status||null,mp:cost,mpRule:s.cat==='sub'?'MP 없음 (기존 보조 정책)':null,
   order:Math.max(0,order.indexOf(id)),recent:U.recent[id]|0,games:(cfg().games||{})[s.cat]||[]})}
 return out}
/* 정렬: 사용 가능 → 최근 사용 → 획득 순서 */
const sortViews=L_=>L_.slice().sort((a,b)=>(b.usable-a.usable)||(b.recent-a.recent)||(a.order-b.order));
function markUsed(id){U.recent[id]=Date.now();saveU()}
/* 특수1·2: 기존 직업 특수 효과 (lab-jobs 'special'). 지금 직업 트리는 시험 자리표시(전용 기술 없음) → 대부분 비어 있음 */
function specials(d){try{const JB=BP2.LAB_JOBS;const f=JB.fxOf(d.job);const sp=(f.defs||[]).filter(x=>x.kind==='special');return {special1:sp[0]||null,special2:sp[1]||null,all:sp}}catch(e){return {special1:null,special2:null,all:[]}}}

/* ================= 챕터·전투 진행 ================= */
const chapters=()=>E.CHAPTERS;
const chOf=n=>E.CHAPTERS.find(c=>c.ch===n);
function progress(){const d=read();const cv=chapterView();const done=d&&d.labCh?d.labCh.done||{}:{};const cur=d&&d.labCh&&d.labCh.cur&&!d.labCh.cur.over?d.labCh.cur:null;
 return {next:cv?cv.next:1,done,cur,hunt:d&&d.labHunt&&d.labHunt.mode==='chapter'&&!d.labHunt.done?d.labHunt:null,list:cv?cv.list:[]}}
function chState(n){const p=progress();if(p.done[n])return 'done';const row=(p.list||[]).find(r=>r.ch===n);if(row&&row.state==='open'&&n<=(p.next||1))return n===(p.next||1)?'cur':'open';return n===(p.next||1)?'cur':'lock'}
async function startChapter(n){return LAB.startChapter(L,n)}
async function startBattle(){return LAB.startBattle(L)}
const battleView=()=>LAB.battleView(L);
async function act(a,n,bid){return LAB.act(L,a,n,bid)}
async function endBattle(){return LAB.endBattle(L)}
/* 전투 복귀 기록 (PHASE 5.5): 시작 직전 탐험 위치·방향·조우·챕터 시도·회차를 남김 */
function setReturn(o){U.ret=Object.assign({at:Date.now()},o);saveU()}
function takeReturn(){const r=U.ret;return r}
function clearReturn(){U.ret=null;saveU()}
/* 물약 (기존 최종 정책 그대로: lab-shop.potInfo·usePotion) */
function potInfo(){const d=read();try{return SH.potInfo(d,cfg())}catch(e){return null}}
async function usePotion(pid){const d=read();return LAB.usePotion(L,pid,'v3pot:'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),{n:d.labShopN|0,cid:d.labCid})}
async function buyBundle(offerId){const d=read();return LAB.buyBundle(L,offerId,'v3buy:'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),{n:d.labShopN|0,cid:d.labCid})}
/* 왕국 복귀 (기존 LAB.kingdom: 100% 회복·게이지 0·사냥 끝·물약 진열 새로) */
async function kingdom(){return LAB.kingdom(L)}
/* CH24 동료 신호 (기존 V2.allyCheck 그대로) */
function allyCan(){const d=read();const rec=d&&d.labBattle;if(!rec||rec.end||!V2||!V2.allyCheck)return false;try{return !!V2.allyCheck(d,rec).ok}catch(e){return false}}
const allyPct=()=>(EV&&EV.ASSIST_PCT)||80;
/* 전투 뒤 돌아갈 곳: 탐험 위치(복귀 기록) → 없으면 지역 지도 → 월드맵 */
function backFromBattle(kind){const go=g.DR.go;const r=U.ret;syncS();
 if(kind==="clear"){const ch=r&&r.ch;U.ret=null;saveU();return go("region",{region:ch?(chOf(ch)||{}).region:0,cleared:ch},{force:true})}
 if(r&&r.screen)return go(r.screen,Object.assign({},r.arg||{},{back:kind}),{force:true});return go("world",null,{force:true})}
/* 이벤트 화면 (EP1 추가 이벤트: 신호·숲의 불빛·두 갈래·CH21) — 기존 lab-ev-ui 그대로 붙임 */
const WHYN={battle:"전투 중이에요","hp-zero":"HP가 0이에요. 왕국에서 쉬어 주세요","need-event":"이야기 장면을 먼저 봐야 해요","plan-changed":"챕터 자료가 바뀌었어요","master-missing":"몬스터 자료가 없어요","chapter-active":"다른 챕터를 진행 중이에요","hunt-active":"진행 중인 사냥이 있어요",locked:"아직 열리지 않았어요",gauge:"게이지가 모자라요",used:"이번 전투 사이에 이미 썼어요",none:"물약이 없어요",full:"이미 가득 찼어요",cap:"이번 챕터 회복 한도를 다 썼어요","no-gap":"전투와 전투 사이에만 쓸 수 있어요","first-battle":"첫 전투 전에는 쓸 수 없어요","before-first":"첫 전투 전에는 쓸 수 없어요","hunt-over":"챕터가 끝나 쓸 수 없어요",single:"전투가 하나뿐인 곳에서는 쓸 수 없어요","no-hunt":"챕터 안에서 전투 사이에만 쓸 수 있어요","no-attempt":"챕터 안에서 전투 사이에만 쓸 수 있어요","mp-off":"이 캐릭터는 MP를 쓰지 않아요",lock:"레벨이 더 높아야 해요",carry:"더 가질 수 없어요 (보유 한도)",gold:"골드가 모자라요","stock-changed":"진열이 바뀌었어요",event:"이야기를 먼저 정해야 해요","no-char":"캐릭터가 없어요",stale:"화면이 오래됐어요. 다시 시도해 주세요","stale-battle":"다른 전투 기록이에요",phase:"지금은 할 수 없어요",skill:"이번 전투에서 쓸 수 없는 기술이에요","pilot-super":"동료를 조작할 때는 쓸 수 없어요"};
const why=w=>WHYN[w]||String(w||"알 수 없음");
function evAttach(){const EU=BP2.LAB_EV_UI;if(!EU||evAttach.done)return;evAttach.done=1;EU.attach({L,LAB,REL:true,render:()=>{try{g.DR.cur&&g.DR.cur.name&&g.dispatchEvent(new CustomEvent("v3:render"))}catch(e){}},run:async(f,lab)=>{const r=await f();if(!r||r.ok===false)g.DR.toast(lab+": "+why(r&&r.why));return r},say:t=>g.DR.toast(t),why})}
async function evCheck(){try{evAttach();const EU=BP2.LAB_EV_UI;if(EU)await EU.check(read())}catch(e){console.warn("[V3] ev",e)}}
async function evGate(ev){evAttach();const EU=BP2.LAB_EV_UI;return EU?EU.gate(ev):false}
const ui=()=>U;
/* 미니게임 출제 기록 (같은 게임 반복 줄이기) — 계정별 화면 기록 */
function mgHist(){return U.mgHist}
/* 2026-12-16 초반 밸런스: 초필살기 배움 여부 (배우기 전엔 게이지·버튼 숨김) · 기본 공격(보조 sub) 미니게임은 전투마다 첫 번째만 */
const superOn=d=>{d=d||read();return !!(d&&LAB.superLearned(d))};
const basicMgDone=(rec,log)=>{const isB=id=>!!(D.SKILL[id]&&D.SKILL[id].cat==='sub');if(rec&&Array.isArray(rec.acts))return rec.acts.some(x=>x&&x.kind==='atk'&&isB(x.skill));return (log||[]).some(x=>x&&x.t==='atk'&&isB(x.skill))};
g.V3={chTag:n=>'CH'+String(n).padStart(2,'0'),ACCT,PREFIX,L,M,MERR,LAB,superOn,basicMgDone,get U(){return U},saveU,read,cfg,hasChar,lvOf,expPct,hpmp,syncS,newChar,resetChar,chapterView,
 GROUP_OF,TIER_OF,GROUP_N,ORIG_N,superId,targetType,classSkills,acquired,skillViews,sortViews,markUsed,specials,
 chapters,chOf,progress,chState,startChapter,startBattle,battleView,act,endBattle,setReturn,takeReturn,clearReturn,potInfo,usePotion,buyBundle,mgHist,kingdom,allyCan,allyPct,backFromBattle,why,evAttach,evCheck,evGate,ui,saveUi:saveU,KINGDOM_SCREEN:"kingdom"};
})(window);
/* ================= EP1 몬스터 그림 대응 (자리표시) =================
   실제 EP1 몬스터 원본·전용 그림이 없어 기존 제작 몬스터 그림(mon.*, 620장 묶음)에서 지역·등급에 맞는 것을 고른 대응표.
   이름·수치는 시험 마스터(합성) 그대로. 유사성 검토 대상 3종(fireDrake·dragonKing·flameDrake)은 쓰지 않는다. */
(function(g){
const E=g.BP2.EP1V2,D=g.BP2.DATA;
const LOOK={S:'slime',G:'goblin',RT:'caveBat',W:'wolf',GW:'hobgoblin',WW:'ghostWolf',GRIK:'goblinKing',MORG:'wingWolf',
 O:'orc',GA:'banditHob',SP:'pumpkinShroom',TS:'mushroom',OB:'graveOrc',TR:'treant',SNIG:'zombieGoblin',BURA:'ironBoar',GRAM:'earthGiant',
 RS:'rockSnake',SE:'canyonEagle',RG:'rockGolem',SC:'scaleSerpent',GG:'hornGoat',CG:'crystalGolem',ROCK:'turtleGolem',CREV:'sandSnake',KARD:'sandGolem',
 FS:'fireShroom',LB:'fireBat',FL:'lavaLizard',FE:'emberSpirit',FM:'lavaOrc',LG:'lavaSlime',VOLK:'hellhound',PYRA:'fireWolf',IGNA:'magmaGolem',
 DS:'skeletonSoldier',BA:'darkBat',SS:'shade',DL:'skeletonHero',HK:'demonKnight',DK:'demonGolem',DRAV:'lichKing',NERG:'skeletonMage',BELK:'demonGeneral',
 WY:'wyvern',LS:'seaSerpent',DR:'babyDragon',VS:'stormDrake',GWY:'griffin',GFS:'babyPhoenix',SKAR:'thunderbird',AGRA:'dragonKnight',VARK:'ancientDragon',
 AS:'skyKnight',IGR:'magmaGolem'};
const SZ={slime:.25,caveBat:.24,darkBat:.26,fireBat:.25,mushroom:.27,pumpkinShroom:.28,fireShroom:.27,lavaSlime:.27,wolf:.32,ghostWolf:.33,wingWolf:.4,fireWolf:.34,hellhound:.36,goblin:.33,hobgoblin:.38,banditHob:.38,zombieGoblin:.35,
 orc:.45,graveOrc:.45,lavaOrc:.45,rockSnake:.33,sandSnake:.34,scaleSerpent:.4,seaSerpent:.46,canyonEagle:.34,hornGoat:.38,ironBoar:.4,emberSpirit:.32,lavaLizard:.34,shade:.38,skeletonSoldier:.37,skeletonMage:.42,skeletonHero:.44,
 rockGolem:.45,crystalGolem:.47,turtleGolem:.5,sandGolem:.52,magmaGolem:.54,demonGolem:.54,treant:.5,earthGiant:.56,demonKnight:.48,lichKing:.56,demonGeneral:.6,goblinKing:.56,skyKnight:.44,
 wyvern:.5,babyDragon:.42,stormDrake:.52,griffin:.52,babyPhoenix:.44,thunderbird:.54,dragonKnight:.56,ancientDragon:.68};
const codeOf={};for(const [c,id] of Object.entries(E.CODE))codeOf[E.MASTER_PFX+id]=c;
function look(id){if(!id)return null;const c=codeOf[id];if(c&&LOOK[c])return LOOK[c];const m=D.MONSTERS[id];return m&&m.art&&m.art.look||id}
g.V3.MON_LOOK=LOOK;g.V3.monLook=look;g.V3.monSize=id=>SZ[look(id)]||.4;g.V3.codeOf=id=>codeOf[id]||null;
})(window);
/* 화면 흔들림 끄기 (설정 · 전투 메뉴). 효과 줄이기(rm)와 따로. 기존 연출 엔진(CP·ACX)의 흔들기만 건너뜀 */
(function(g){const V3=g.V3;const off=()=>{try{return V3.ui().opt.shake===false}catch(e){return false}};
 if(g.CP&&g.CP.shake){const s0=g.CP.shake;g.CP.shake=function(){return off()?Promise.resolve():s0.apply(this,arguments)}}
 if(g.ACX&&g.ACX.shake){const a0=g.ACX.shake;g.ACX.shake=function(){if(off())return;return a0.apply(this,arguments)}}
 V3.setShake=on=>{V3.ui().opt.shake=!!on;V3.saveUi()};V3.shakeOn=()=>!off();})(window);
