/* G-33~G-39, G-46~G-52 시험용 그래픽 런타임 (lab/rpg2-lab.html 전용, gfx-boot.js 가 켜졌을 때만 읽음).
   - 그림: gfx-manifest.js 의 자동 추천 후보(사용자 승인 아님)를 별도 후보 목록(BP_ASSETS_GFX)에 둔다. lab-ui.js 가 운영·시험 등록보다 낮은 순위로 합친다.
   - 연출: 전투 화면 DOM 을 읽기만 해서(피해 숫자·처치·결과 표시) 그림 동작·이펙트를 덧입힌다.
     전투 계산·판정·보상·미니게임·저장에는 손대지 않는다 (게임 함수 호출 없음, 클릭은 기록만 하고 막지 않음).
   - 실패해도 게임은 계속: 모든 연출은 try/catch, 오류가 5번 넘으면 연출만 멈춤. 그림을 못 읽으면 원래 이모지 대체 경로.
   - 아이 안전: 화면 흔들림 최대 8px(보통 4px), 번쩍임은 그림 안에서만, 동작 줄이기 = 움직임 없이 짧은 바꿈. */
(function(g){
'use strict';
const M=g.BP_GFX_MANIFEST;const G=g.__gfx={on:true,state:'init',errors:[],stats:null,events:[]};
if(!M||!M.assets){G.state='no-manifest';return}
const BASE=(document.currentScript&&document.currentScript.src||'').replace(/[^/]*$/,'');
const A=M.assets,P=M.profiles||{families:{}};const has=id=>!!A[id];
const url=id=>A[id]?BASE+'art/'+A[id].f+'?v='+A[id].sha.slice(0,8):null;
const URL2ID=new Map();for(const id in A)URL2ID.set(url(id),id);
const idOfSrc=src=>{if(!src)return null;if(URL2ID.has(src))return URL2ID.get(src);const m=/\/gfx\/art\/([^?]+)\.webp/.exec(src);return m&&A[m[1]]?m[1]:null};
const RUNTIME_ONLY=/^(pose|fxs|job)\./;

/* ---------- 1. 후보 그림 목록 (G-43: 별도 목록 BP_ASSETS_GFX, lab-ui.js 가 가장 낮은 순위로 합침) ---------- */
/* 우선순위: 운영 등록 그림(BP_ASSETS, 승인 경로) > 사용자 시험 등록(BP_ASSETS_LAB, lab/art) > 자동 추천 후보(BP_ASSETS_GFX). 시험 등록 목록은 건드리지 않음 */
const gfxList=g.BP_ASSETS_GFX={};const PROD=g.BP_ASSETS||{},LABU=g.BP_ASSETS_LAB||{};let added=0,shadowed=0;
for(const id in A){if(RUNTIME_ONLY.test(id))continue;if(PROD[id]||LABU[id]){shadowed++;continue}gfxList[id]=url(id);added++}G.shadowed=shadowed;G.added=added;

/* ---------- 2. 키 고르기 보강 (그림 고르기만; 게임 자료는 읽기만) ---------- */
const TIER={common:0,uncommon:2,rare:4,epic:6,legendary:8,mythic:9};   // 6등급 → 무기·방어구 그림 10단계 중 대표 단계 (시험 대응, 후보)
const SC=g.BP2&&g.BP2.LAB_SCREENS;
if(SC){const mk=SC.monKeys,ik=SC.itemKeys;
 SC.monKeys=function(m){const k=mk.apply(this,arguments);const byName=m&&m.n&&M.monByName&&M.monByName[m.n];return byName?[...new Set([k[0],byName,...k.slice(1)])]:k};
 /* G-46: 무기는 10차 정책(WEAPON_STAGE: 일반 0·희귀 4·전설 8)을 그대로 쓴다. 방어구 등은 10차 키(직업 변형 → 공용 .0) 사이에 등급 단계 후보만 끼움 */
 SC.itemKeys=function(it,cls){const k=ik.apply(this,arguments);if(!it||it.slot==='weapon'||!it.grade||!(it.grade in TIER)||!k.length)return k;const i=k.findIndex(x=>/\.0$/.test(x));if(i<0)return k;const t=k[i].replace(/\.0$/,'.'+TIER[it.grade]);return [...new Set([...k.slice(0,i),t,...k.slice(i)])]}}

/* ---------- 3. 설정 (품질·동작 줄이기) ---------- */
const QK='bp2lab-gfx-q';let Q={q:'normal',rm:null,grow:false,wpn:true};try{Q=Object.assign(Q,JSON.parse(localStorage.getItem(QK)||'{}'))}catch(e){}
const mq=g.matchMedia?g.matchMedia('(prefers-reduced-motion: reduce)'):null;
/* RPG2 12차 화면 설정(내 정보 화면의 '동작 줄이기'·'저사양' → body.rm / body.lowfx)을 같이 따름: 게임 쪽에서 켜면 그래픽 계층도 줄임 */
const bodyHas=c=>!!(document.body&&document.body.classList.contains(c));
const reduced=()=>bodyHas('rm')||(Q.rm==null?!!(mq&&mq.matches):!!Q.rm);
const quality=()=>bodyHas('lowfx')?'low':['low','normal','high'].includes(Q.q)?Q.q:'normal';
const shakeCap=()=>reduced()||quality()==='low'?0:quality()==='high'?8:4;
function saveQ(){try{localStorage.setItem(QK,JSON.stringify(Q))}catch(e){}applyRoot()}
function applyRoot(){const r=document.documentElement;r.dataset.gfx='on';r.dataset.gfxQ=quality();r.dataset.gfxRm=reduced()?'1':'0'}
G.setQuality=q=>{Q.q=q;saveQ()};G.setOpt=(k,v)=>{Q[k]=v;saveQ()};G.setReduced=v=>{Q.rm=v;saveQ()};G.settings=()=>({quality:quality(),reduced:reduced()});

/* ---------- 4. 그림 읽기: 지연 로딩·전투 전 미리 읽기·캐시(개수 상한)·실패 시 기본 그림 ---------- */
const CACHE=new Map(),CAP=160,QUEUE=[];let inflight=0;
function load(id){if(!has(id))return Promise.resolve(null);let c=CACHE.get(id);if(c){CACHE.delete(id);CACHE.set(id,c);return c.p}
 c={ok:false};c.p=new Promise(res=>{QUEUE.push(()=>{const im=new Image();im.decoding='async';inflight++;const fin=ok=>{inflight--;c.ok=ok;c.img=ok?im:null;res(ok?im:null);pump()};im.onload=()=>fin(true);im.onerror=()=>{G.events.push({t:'load-fail',id});fin(false)};im.src=url(id)});pump()});
 CACHE.set(id,c);while(CACHE.size>CAP){const k=CACHE.keys().next().value;CACHE.delete(k)}return c.p}
function pump(){while(inflight<4&&QUEUE.length)QUEUE.shift()()}
const ready=id=>{const c=CACHE.get(id);return !!(c&&c.ok)};
G.preload=ids=>Promise.all(ids.map(load));G.cacheSize=()=>CACHE.size;
/* 무결성: 목록의 sha256 과 실제 받은 파일 비교 (시험·진단용) */
G.verify=async(limit)=>{const ids=Object.keys(A).slice(0,limit||1e9);const bad=[];for(const id of ids){try{const b=await (await fetch(url(id))).arrayBuffer();const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');if(h!==A[id].sha)bad.push(id)}catch(e){bad.push(id)}}return {checked:ids.length,bad}};

/* ---------- 5. 연출 도구 ---------- */
const LIVE={anims:new Set(),timers:new Set(),nodes:new Set()};let gen=0,errN=0,ACTIVE=-1;
const prune=()=>{for(const a of [...LIVE.anims]){const t=a.effect&&a.effect.target;if(a.playState==='finished'||a.playState==='idle')LIVE.anims.delete(a);else if(t&&!t.isConnected){try{a.cancel()}catch(e){}LIVE.anims.delete(a)}}};
G.stats=()=>(prune(),{anims:LIVE.anims.size,timers:LIVE.timers.size,fxNodes:LIVE.nodes.size,cache:CACHE.size,errors:G.errors.length,gen});
function guard(fn){return function(){if(G.state==='stopped')return;try{return fn.apply(this,arguments)}catch(e){G.errors.push(String(e&&e.message||e));if(++errN>5){G.state='stopped';cancelAll()}}}}
function later(ms,fn){const my=gen;const t=setTimeout(()=>{LIVE.timers.delete(t);if(my===gen)guard(fn)()},ms);LIVE.timers.add(t);return t}
function track(an){if(!an)return an;LIVE.anims.add(an);const off=()=>LIVE.anims.delete(an);an.onfinish=off;an.oncancel=off;return an}
function cancelAll(){gen++;for(const a of [...LIVE.anims])try{a.cancel()}catch(e){}LIVE.anims.clear();for(const t of LIVE.timers)clearTimeout(t);LIVE.timers.clear();for(const n of LIVE.nodes)n.remove();LIVE.nodes.clear();
 document.querySelectorAll('#battle img[data-gfx-base]').forEach(im=>{if(im.src!==im.dataset.gfxBase)im.src=im.dataset.gfxBase})}
function finishAll(){for(const a of [...LIVE.anims])try{a.finish()}catch(e){try{a.cancel()}catch(e2){}}LIVE.anims.clear();for(const n of LIVE.nodes)n.remove();LIVE.nodes.clear();document.querySelectorAll('#battle img[data-gfx-base]').forEach(im=>{if(im.src!==im.dataset.gfxBase)im.src=im.dataset.gfxBase})}
G.cancelAll=cancelAll;G.skip=()=>{gen++;finishAll()};
/* 게임형 화면의 전투 연출(lab-gui-battle.js)이 이미 보여 준 장면은 다음 화면 그리기에서 다시 돌리지 않음 */
G.consume=()=>{G._consumed=true};

/* G-48: 동작별 전용 포즈 (G-46 새 프레임; 없으면 기존 포즈) */
const ACT_POSE={'sword:power:charge':'pose.hero.sword.power','sword:ult:charge':'pose.hero.sword.power','mage:aoe:special':'pose.hero.mage.aoe','mage:ult:special':'pose.hero.mage.aoe','mage:aoe:charge':'pose.hero.mage.aoe','tao:heal:cast':'pose.hero.tao.heal','tao:barrier:guard':'pose.hero.tao.shield','archer:draw:aim':'pose.hero.archer.draw','archer:ult:charge':'pose.hero.archer.draw','archer:rain:special':'pose.hero.archer.draw'};
const WPN_POSE=/archer\.draw$/;   // 그림 안에 무기가 이미 있는 포즈 → 무기 레이어 잠깐 숨김
function poseId(actor,pose,act){if(!pose||pose==='base'||!actor.id)return null;const [kind,...r]=actor.id.split('.');const nm=r.join('.');const ov=kind==='hero'&&act?ACT_POSE[nm+':'+act+':'+pose]:null;if(ov&&has(ov))return ov;
 const c=kind==='hero'?[`pose.hero.${nm}.${pose}`,pose==='attack'||pose==='cast'||pose==='slash'?`hero.${nm}.atk`:null,pose==='attack'||pose==='cast'||pose==='gather'?`hero.${nm}.cast`:null,pose==='dash'?`hero.${nm}.dash`:null,pose==='win'?`pose.hero.${nm}.win`:null]
  :kind==='mon'?[`pose.mon.${nm}.${pose}`,pose==='special'?`pose.mon.${nm}.attack`:null,pose==='intro'?`pose.mon.${nm}.special`:null]:[];
 return c.find(x=>x&&has(x))||null}
function setPose(actor,pose,act){const im=actor.img;if(!im||!im.isConnected||quality()==='low'||(im.dataset.gfxGrow&&pose!=='base'))return;const pid=poseId(actor,pose,act);const to=pid&&ready(pid)?url(pid):im.dataset.gfxBase;if(to&&im.src!==to)im.src=to;const wr=im.parentNode;if(wr&&wr.classList)wr.classList.toggle('gfx-nowpn',!!(pid&&WPN_POSE.test(pid)&&to!==im.dataset.gfxBase))}
/* 프로필 동작 → Web Animations 키프레임 (x·y 는 몸 높이 비율, x 는 상대 쪽 방향이 +) */
function frames(act,H,dir){const last={x:0,y:0,r:0,sx:1,sy:1,a:1,flash:0};const rm=reduced();
 return act.keys.map(([pct,k])=>{for(const p in last)if(k[p]!=null)last[p]=k[p];const v=rm&&!act.loop?{x:0,y:0,r:0,sx:1,sy:1,a:last.a,flash:Math.min(last.flash,.3)}:last;
  return {offset:pct/100,transform:`translate(${(v.x*H*dir).toFixed(1)}px,${(v.y*H).toFixed(1)}px) rotate(${(v.r*dir).toFixed(1)}deg) scale(${v.sx},${v.sy})`,opacity:Math.max(0,Math.min(1,v.a)),filter:`brightness(${(1+Math.min(.8,v.flash||0)*0.9).toFixed(2)})`,easing:'ease-in-out'}})}
function actionOf(actor,name){const fam=P.families[actor.fam]||P.families.humanoid;if(name==='intro'&&P.boss&&P.boss.extra&&P.boss.extra.intro)return P.boss.extra.intro;return fam&&fam.actions&&(fam.actions[name]||null)}
function play(actor,name,o){o=o||{};return new Promise(res=>{const act=actionOf(actor,name);const el=actor&&actor.el;if(ACTIVE!==gen||!act||!el||!el.isConnected){res();return}
 const H=Math.max(24,actor.img?actor.img.offsetHeight:el.offsetHeight||64);const ms=Math.round((act.ms||600)*(reduced()?0.6:1)*(o.speed||1));
 for(const [pct,k] of act.keys)if(k.pose)later(pct/100*ms,()=>setPose(actor,k.pose,name));
 if(act.events&&!reduced())for(const ev of act.events)later(ev.at/100*ms,()=>event(actor,ev,o));
 const an=track(el.animate(frames(act,H,actor.dir),{duration:ms,fill:'none'}));an.finished.then(()=>{if(o.keepPose!==true)setPose(actor,'base');res()},()=>res())})}
function event(actor,ev,o){if(ev.type==='shake')shake(Math.min(ev.px||4,shakeCap()));else if(ev.type==='hook'&&o.onHook)o.onHook(ev.name)}
function shake(px){if(!px)return;const st=CUR.stage;if(!st||!st.isConnected)return;track(st.animate([{transform:'translate(0,0)'},{transform:`translate(${px}px,0)`},{transform:`translate(${-px}px,0)`},{transform:`translate(${px/2}px,0)`},{transform:'translate(0,0)'}],{duration:260}))}
function layer(){const st=CUR.stage;if(!st)return null;let l=st.querySelector(':scope>.gfx-layer');if(!l){l=document.createElement('div');l.className='gfx-layer';st.appendChild(l)}return l}
function center(el){const st=CUR.stage.getBoundingClientRect(),r=el.getBoundingClientRect();return {x:r.left-st.left+r.width/2,y:r.top-st.top+r.height*0.55,w:r.width,h:r.height}}
function sprite(id,at,size,o){o=o||{};const l=layer();if(!l||!has(id)||!ready(id))return null;const im=document.createElement('img');im.className='gfx-sp';im.alt='';im.src=url(id);
 Object.assign(im.style,{left:(at.x-size/2)+'px',top:(at.y-size/2)+'px',width:size+'px',height:size+'px'});l.appendChild(im);LIVE.nodes.add(im);
 const ms=o.ms||420;const k=reduced()?[{opacity:0},{opacity:.9,offset:.3},{opacity:0}]:o.keys||[{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'scale(1.05)',offset:.35},{opacity:0,transform:'scale(1.25)'}];
 const an=track(im.animate(k,{duration:ms,easing:'ease-out'}));an.finished.then(()=>{im.remove();LIVE.nodes.delete(im)},()=>{im.remove();LIVE.nodes.delete(im)});return an}
function fly(id,from,to,size){const l=layer();if(!l||!has(id)||!ready(id)||reduced())return Promise.resolve();const im=document.createElement('img');im.className='gfx-sp';im.alt='';im.src=url(id);
 Object.assign(im.style,{left:(from.x-size/2)+'px',top:(from.y-size/2)+'px',width:size+'px',height:size+'px'});l.appendChild(im);LIVE.nodes.add(im);
 const dx=to.x-from.x,dy=to.y-from.y,ang=Math.atan2(dy,dx)*180/Math.PI;
 const an=track(im.animate([{transform:`translate(0,0) rotate(${ang}deg) scale(.8)`,opacity:.2},{opacity:1,offset:.2},{transform:`translate(${dx}px,${dy}px) rotate(${ang}deg) scale(1)`,opacity:1}],{duration:Math.min(520,240+Math.hypot(dx,dy)*0.9),easing:'ease-in'}));
 return an.finished.then(()=>{im.remove();LIVE.nodes.delete(im)},()=>{im.remove();LIVE.nodes.delete(im)})}
function banner(text,cls,ms){const l=layer();if(!l)return;const b=document.createElement('div');b.className='gfx-banner '+(cls||'');b.textContent=text;l.appendChild(b);LIVE.nodes.add(b);
 const an=track(b.animate(reduced()?[{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.8},{opacity:0}]:[{opacity:0,transform:'translate(-50%,-8px) scale(.9)'},{opacity:1,transform:'translate(-50%,0) scale(1)',offset:.15},{opacity:1,offset:.8},{opacity:0,transform:'translate(-50%,-6px)'}],{duration:ms||1100}));
 an.finished.then(()=>{b.remove();LIVE.nodes.delete(b)},()=>{b.remove();LIVE.nodes.delete(b)})}

/* ---------- 6. 스킬 → 직업 동작·속성 이펙트 (직업별 고유 이펙트 fx.<직업>.<n> + 공용 12속성 단계 이펙트 fxs.<속성>.*) ---------- */
/* G-48: RPG2 스킬 정의에 맞춘 동작 (광역 강화 파이어볼 = 광역 마법, 대지 가르기 = 강력한 일격, 프로즌 미사일 = 강화 화살) */
if(P.rpg2Skills){const RS=P.rpg2Skills;if(RS.mage_bigfire)RS.mage_bigfire.action='aoe';if(RS.mage_meteor)RS.mage_meteor.action='ult';if(RS.archer_rain)RS.archer_rain.action='rain';if(RS.tao_lotus)RS.tao_lotus.action='talisman';if(RS.tao_dragon)RS.tao_dragon.action='kiShot'}
const CAT_ACT={sword:{sub:'slashH',main:'slashX',power:'power',ult:'ult'},mage:{sub:'cast',main:'castBig',power:'aoe',ult:'ult'},tao:{sub:'kiShot',main:'talisman',power:'kiShot',ult:'ult'},archer:{sub:'shoot',main:'volley',power:'rain',ult:'ult'}};
const CAT_EL={sword:{sub:'sword',main:'sword',power:'nature',ult:'thunder'},mage:{sub:'dark',main:'fire',power:'fire',ult:'fire'},tao:{sub:'ki',main:'holy',power:'thunder',ult:'ki'},archer:{sub:'arrow',main:'arrow',power:'arrow',ult:'ice'}};
const FX_NO={sub:1,main:2,power:3,ult:4};
function skillInfo(cls,intent){const D=g.BP2&&g.BP2.DATA;let cat='sub',name='';if(intent&&intent.kind==='super')cat='ult';else if(intent&&intent.skill){const s=D&&D.SKILL&&D.SKILL[intent.skill];if(s){cat=s.cat;name=s.n}else if(intent.cat)cat=intent.cat;name=name||intent.label||''}
 const mapped=intent&&intent.skill&&P.rpg2Skills&&P.rpg2Skills[intent.skill];const act=mapped?mapped.action:(CAT_ACT[cls]||{})[cat]||'attack';
 const fxk=SC&&SC.fxKeys?SC.fxKeys(cls,cat):[];/* G-46: 10차 직업별 이펙트 표(FX_BY_CLS) 먼저 */
 return {cat,name,act,el:(CAT_EL[cls]||{})[cat]||'sword',fx:fxk.find(has)||`fx.${cls}.${FX_NO[cat]||1}`,big:cat==='ult'||(intent&&intent.kind==='super'),sfx:(SKILL_SFX[cls]||{})[cat]}}
const SKILL_SFX={sword:{sub:'atk.sword',main:'atk.sword2',power:'atk.swordHeavy',ult:'atk.swordWave'},mage:{sub:'atk.missile',main:'atk.magic',power:'atk.magicGather',ult:'atk.magicGather'},tao:{sub:'atk.ki',main:'atk.talisman',power:'atk.ki',ult:'atk.talisman'},archer:{sub:'atk.bowDraw',main:'atk.arrowMulti',power:'atk.arrowPower',ult:'atk.bowDraw'}};
G.skillInfo=(c,i)=>{try{return skillInfo(c,i)}catch(e){return null}};
const sfx=(id,o)=>{try{g.dispatchEvent(new CustomEvent('gfx:sfx',{detail:Object.assign({id},o||{})}))}catch(e){}};G.sfx=sfx;

/* ---------- 7. 전투 화면 읽기 ---------- */
const CUR={stage:null,uids:'',dead:new Set(),hero:null,mons:[],result:null};let INTENT=null;
function actorOf(wrapEl,dir){const im=wrapEl.querySelector('img.art');const id=im?idOfSrc(im.dataset.gfxBase||im.src):null;const a=id&&A[id]||{};
 const fam=id&&id.startsWith('hero.')?id:a.fam||'humanoid';return {el:wrapEl.querySelector('.gfx-a')||wrapEl,img:im,id,fam,dir,boss:!!a.boss||wrapEl.classList.contains('boss')}}
function decorate(st){st.querySelectorAll('.st-hero img.art.big,.st-mon img.art.big').forEach(im=>{if(im.dataset.gfxBase)return;const id=idOfSrc(im.src);if(!id)return;im.dataset.gfxBase=im.src;const a=A[id];
 if(a.ay!=null)im.style.setProperty('--gfx-ay',a.ay);if(a.bb){const bh=a.bb[3]-a.bb[1];im.style.setProperty('--gfx-s',Math.max(1,Math.min(1.3,0.86/Math.max(.3,bh))).toFixed(3))}
 const w=document.createElement('span');w.className='gfx-a';im.parentNode.insertBefore(w,im);w.appendChild(im)});
 decorate2(st);
 if(!st.style.backgroundImage){const sec=document.getElementById('s-battle');const key=sec&&sec.dataset.bg||(st.querySelector('.st-mon.boss')?'bg.boss':'bg.forest');if(has(key)){st.style.backgroundImage=`url("${url(key)}")`;st.classList.add('gfx-bg')}}}
function preloadFor(hero,mons){const ids=[];if(hero&&hero.id){const c=hero.id.split('.')[1];for(const p of ['ready','hurt','guard','evade','win','faint','charge','special','attack2','aim','power','aoe','heal','shield','draw'])ids.push(`pose.hero.${c}.${p}`);ids.push(`hero.${c}.atk`,`hero.${c}.cast`,`hero.${c}.dash`);
  for(const n of [1,2,3,4])ids.push(`fx.${c}.${n}`);for(const el of new Set(Object.values(CAT_EL[c]||{})))for(const s of ['start','travel','impact'])ids.push(`fxs.${el}.${s}`)}
 for(const m of mons)if(m.id)for(const p of ['ready','attack','hit','intro','special'])ids.push(`pose.${m.id}.${p}`);ids.push('fxs.shield.impact');return G.preload(ids.filter(has))}
const sleep=ms=>new Promise(r=>later(ms,r));
async function seq(ev,my){ACTIVE=my;const {hero,mons}=CUR;
 if(ev.newBattle&&quality()!=='low'){await preloadFor(hero,mons);if(my!==gen)return;const boss=mons.find(m=>m.boss);if(boss){const nm=(boss.el.closest('.st-mon').querySelector('.st-name')||{}).textContent||'';banner('보스 등장! '+nm.replace(/Lv\d+.*/,'').trim(),'boss',reduced()?900:1500);sfx('boss.intro');await play(boss,'intro',{keepPose:false})}}
 else if(!CUR.preloaded){CUR.preloaded=true;preloadFor(hero,mons)}
 if(my!==gen)return;
 if(ev.atk.length||ev.heroFail){const cls=hero&&hero.id?hero.id.split('.')[1]:null;const si=cls?skillInfo(cls,INTENT):null;INTENT=null;
  if(hero&&si){if(!ev.heroFail){if(si.big)sfx('atk.ult');sfx(si.sfx||'atk.sword')}if(si.big)banner(si.name&&!/^v12:/.test(si.name)?si.name+'!':'초필살기!','ult',1000);else if(si.name)banner(si.name,'sk',800);
   const targets=ev.atk.map(t=>t.m);let hooked=false;const hit=async()=>{if(hooked)return;hooked=true;
    const from=center(hero.el);await Promise.all(targets.map(async(t,i)=>{const to=center(t.el);if(quality()!=='low'&&!ev.heroFail){sprite(`fxs.${si.el}.start`,{x:from.x+from.w*0.35,y:from.y},from.h*0.45,{ms:300});await fly(`fxs.${si.el}.travel`,from,to,Math.min(90,from.h*0.7))}
     const r=t.r;if(r==='miss'){sfx('miss');sprite('fxs.shield.impact',to,to.h*0.5,{ms:300})}else{if(i===0){sfx(r==='crit'?'crit':'hit');g.dispatchEvent(new CustomEvent('gfx:sfx',{detail:{el:si.el}}))}if(quality()!=='low'){sprite(`fxs.${si.el}.impact`,to,to.h*(r==='crit'||si.big?1.3:1),{ms:460});sprite(si.fx,to,to.h*(si.big?1.4:1.05),{ms:520})}
      if(r==='crit')shake(Math.min(6,shakeCap()));play(t,r==='crit'?'knockback':'hit')}}))};
   const pr=play(hero,ev.heroFail&&!ev.atk.length?'hurt':si.act,{onHook:()=>hit()});await sleep(Math.round((actionOf(hero,si.act)||{ms:600}).ms*0.55));await hit();await pr}}
 for(const d of ev.died){if(my!==gen)return;sfx('mon.die');await play(d,'death').catch(()=>{})}
 if(my!==gen)return;
 if(ev.mon){const atk=mons.find(m=>!CUR.dead.has(m.uid))||mons[0];if(atk){sfx('mon.attack');await play(atk,'attack',{onHook:()=>{}})}
  if(hero){if(ev.mon==='hurt'){sfx('hit.hero');sprite('fxs.fire.impact',center(hero.el),center(hero.el).h*0.7,{ms:320});await play(hero,'hurt')}else if(ev.mon==='evade'){sfx('evade');await play(hero,'evade')}else{const tao=hero.id==='hero.tao'&&actionOf(hero,'barrier');sfx(tao?'shield':'guard');sprite('fxs.shield.impact',center(hero.el),center(hero.el).h*0.9,{ms:420});await play(hero,tao?'barrier':'guard')}}}
 if(ev.result&&hero){if(ev.result==='win'){sfx('win');setPose(hero,'win');await play(hero,'win',{keepPose:true})}else{sfx('lose');setPose(hero,'faint')}}}

const onRender=guard(function(){const root=document.getElementById('battle');if(!root)return;const st=root.querySelector('.stage');applyRoot();
 if(!st){if(CUR.stage){cancelAll();CUR.stage=null;CUR.uids=''}return}
 if(st.dataset.gfx==='1')return;st.dataset.gfx='1';prune();decorate(st);CUR.stage=st;
 const heroW=st.querySelector('.st-hero');CUR.hero=heroW?actorOf(heroW,1):null;
 const monsW=[...st.querySelectorAll('.st-mon')];CUR.mons=monsW.map(w=>Object.assign(actorOf(w,-1),{uid:w.dataset.uid,w}));
 const uids=CUR.mons.map(m=>m.uid).join(',');const newBattle=uids!==CUR.uids;if(newBattle){cancelAll();CUR.dead=new Set();CUR.preloaded=false}CUR.uids=uids;
 const ev={newBattle,atk:[],died:[],mon:null,heroFail:false,result:null};
 for(const m of CUR.mons){const pops=[...m.w.querySelectorAll('.pop')].filter(p=>!p.classList.contains('kill'));if(pops.length)ev.atk.push({m,r:pops.some(p=>p.classList.contains('crit'))?'crit':pops.every(p=>p.classList.contains('miss'))?'miss':'dmg'});
  const dead=m.w.classList.contains('dead');if(dead&&!CUR.dead.has(m.uid)){CUR.dead.add(m.uid);if(!newBattle)ev.died.push(m)}}
 if(heroW){const hp=[...heroW.querySelectorAll('.pop')];if(hp.some(p=>p.classList.contains('hurt')))ev.mon='hurt';else if(hp.some(p=>/완전 회피|완벽 방어/.test(p.textContent)))ev.mon='evade';else if(hp.some(p=>/막았다/.test(p.textContent)))ev.mon='guard';ev.heroFail=hp.some(p=>/공격 불발/.test(p.textContent))}
 if(G._consumed&&!newBattle){ev.atk=[];ev.died=[];ev.mon=null;ev.heroFail=false}G._consumed=false;
 const res=root.querySelector('.result');ev.result=res?(res.classList.contains('win')?'win':'lose'):null;if(ev.result&&CUR.result===ev.result&&!newBattle)ev.result=null;CUR.result=res?(res.classList.contains('win')?'win':'lose'):null;
 if(ev.atk.length||ev.died.length||ev.mon||ev.heroFail||ev.result||newBattle){const my=++gen;G.events.push({t:'seq',atk:ev.atk.length,died:ev.died.length,mon:ev.mon,res:ev.result,nb:newBattle});if(G.events.length>200)G.events.splice(0,100);
  seq(ev,my).catch(e=>{G.errors.push(String(e&&e.message||e))})}});

/* 성능 측정·시연용: 지금 무대에서 연출만 한 번 (게임 상태·저장 변화 없음) */
G.demo=guard(function(kind){if(!CUR.stage||!CUR.stage.isConnected)return null;const alive=CUR.mons.filter(m=>!CUR.dead.has(m.uid));const ev={newBattle:kind==='intro',atk:[],died:[],mon:null,heroFail:false,result:null};
 if(kind==='atk'||kind==='crit'||kind==='ult')ev.atk=alive.map(m=>({m,r:kind==='crit'?'crit':'dmg'}));if(kind==='ult')INTENT={kind:'super'};if(kind==='mon')ev.mon='hurt';if(kind==='guard')ev.mon='guard';if(kind==='win')ev.result='win';
 const my=++gen;return seq(ev,my)});
/* 클릭은 '무엇을 눌렀는지'만 기록 (막지 않음, 게임 동작 호출 없음) */
document.addEventListener('click',e=>{const t=e.target&&e.target.closest&&e.target.closest('[data-use],#sup,#defgo,.stage');if(!t)return;
 if(t.classList.contains('stage')){G.skip();return}
 if(t.id==='sup')INTENT={kind:'super'};else if(t.dataset.use)INTENT={kind:'atk',skill:t.dataset.use,label:(t.textContent||'').replace(/\s+/g,' ').trim().split(' ').slice(0,3).join(' ')}},true);
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('[data-qp]');if(!b||b.disabled||!CUR.stage||!CUR.hero)return;later(60,()=>{if(!CUR.hero)return;sfx('heal');sprite('fxs.heal.impact',center(CUR.hero.el),center(CUR.hero.el).h,{ms:600});if(actionOf(CUR.hero,'heal'))play(CUR.hero,'heal')})},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAll()});
g.addEventListener('pagehide',()=>{cancelAll()});

/* ---------- 8. 전투 밖 장식: 물약·건물 아이콘 (그림만, 버튼 동작 그대로) ---------- */
const POT={'hp-s':'item.pot.s','hp-m':'item.pot.m','mp-s':'item.pot.mp'};const BLD={'대장간':'bld.smith','시장':'bld.shop','여관':'bld.inn','왕궁':'bld.hall','도서관':'bld.library'};
let decoPend=false;const decorateOther=()=>{if(decoPend)return;decoPend=true;requestAnimationFrame(()=>{decoPend=false;decorateOther2()})};
const decorateOther2=guard(function(){document.querySelectorAll('[data-qp]').forEach(b=>{const id=POT[b.dataset.qp];if(id&&has(id)&&!b.querySelector('.gfx-ico')){const im=new Image();im.className='gfx-ico';im.alt='';im.src=url(id);b.prepend(im)}});
 document.querySelectorAll('#kingdom tr').forEach(tr=>{const td=tr.cells&&tr.cells[0];if(!td)return;const txt=(td.textContent||'').trim();const nm=txt.split(/\s*Lv/)[0].trim();const lv=+((/Lv\s*(\d+)/.exec(txt)||[])[1]||0);const base=BLD[nm];if(!base)return;
  const sid=lv>=3&&has(base+'.lv3')?base+'.lv3':lv>=2&&has(base+'.lv2')?base+'.lv2':base;let im=td.querySelector('.gfx-ico');
  if(has(sid)){if(!im){im=new Image();im.className='gfx-ico gfx-bld';im.alt='';td.prepend(im)}if(im.dataset.id!==sid){im.src=url(sid);im.dataset.id=sid}}tr.classList.add('gfx-brow');tr.dataset.gfxLv=String(lv);
  const prev=KLV.get(nm);KLV.set(nm,lv);if(prev!=null&&lv>prev&&!reduced()){tr.classList.remove('gfx-up');void tr.offsetWidth;tr.classList.add('gfx-up');later(1600,()=>tr.classList.remove('gfx-up'))}})});
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('#kingdom button');if(b&&!b.disabled&&/골드|건설|업그레이드|짓기/.test(b.textContent||''))sfx('build.start')},true);

/* ---------- 10. G-47 몬스터 등급 표현 · G-49 장비 외형 · G-50 왕국 연출 (그림·CSS 만, 게임 자료는 화면에서 읽기만) ---------- */
const GRADE_T={'일반':0,'고급':1,'희귀':2,'영웅':3,'전설':4,'신화':5};
const tierOf=(txt,boss)=>/중간\s*보스/.test(txt)?'midboss':/군단장|최종|보스/.test(txt)||boss?'boss':/네임드/.test(txt)?'named':/상급|엘리트|정예/.test(txt)?'elite':'normal';
/* 착용 장비 칸(#eq)에서 등급 글자와 무기 그림만 읽음 */
function equipInfo(){const rows=[...document.querySelectorAll('#eq tr')];let best=0,n=0;for(const tr of rows){const t=tr.cells[1]&&tr.cells[1].querySelector('.tag');if(t){n++;best=Math.max(best,GRADE_T[t.textContent.trim()]||0)}}
 const wr=rows[0],wi=wr&&wr.querySelector('img.art'),wt=wr&&wr.cells[1]&&wr.cells[1].querySelector('.tag');return {best,n,wpn:wi?wi.getAttribute('src'):null,wpnGrade:wt?GRADE_T[wt.textContent.trim()]||0:0}}
const heroLv=()=>{const sp=[...document.querySelectorAll('#char .row span')].find(x=>/^Lv\s*\d+/.test(x.textContent||''));return sp?+/\d+/.exec(sp.textContent)[0]:1};
const GROW=[[50,5],[45,5],[30,4],[15,2]];   // 성장 외형 후보: Lv15·30·45(전직 레벨) → 전직 의상 그림 단계 (자리표시 전직이라 후보)
function decorate2(st){const hw=st.querySelector('.st-hero .gfx-a');
 st.querySelectorAll('.st-mon').forEach(m=>{const tg=m.querySelector('.st-name .tag');const t=tierOf(tg?tg.textContent:'',m.classList.contains('boss'));m.dataset.gfxTier=t;const a=m.querySelector('.gfx-a');if(a)a.dataset.gfxTier=t});
 if(!hw)return;const im=hw.querySelector('img.art');const id=im?idOfSrc(im.dataset.gfxBase||im.src):null;const cls=id&&id.startsWith('hero.')?id.split('.')[1]:null;const eq=equipInfo();hw.dataset.gfxAura=String(eq.best);
 if(cls&&Q.grow){const lv=heroLv();const st2=(GROW.find(([l])=>lv>=l)||[])[1];const jid=st2?`job.${cls}.${st2}`:null;if(jid&&has(jid)){im.dataset.gfxBase=url(jid);im.src=url(jid);im.dataset.gfxGrow=jid}}
 if(cls&&Q.wpn!==false&&quality()!=='low'&&eq.wpn&&!hw.querySelector('.gfx-wpn')){const w=new Image();w.className='gfx-wpn gfx-wpn-'+cls;w.alt='';w.src=eq.wpn;w.dataset.g=String(eq.wpnGrade);hw.appendChild(w)}}
G.equipInfo=equipInfo;G.heroLv=heroLv;
const KLV=new Map();
function panel(){if(document.getElementById('gfx-panel'))return;const d=document.createElement('div');d.id='gfx-panel';
 d.innerHTML=`<button id="gfx-tg" aria-expanded="false" title="시험용 그래픽 설정">🎨 시험 그래픽</button><div id="gfx-box" hidden><p><b>시험용 그래픽</b><br><small>사용자 승인 ${M.userApproved||0}장 · 나머지 ${M.count-(M.userApproved||0)}장은 자동 추천 후보(승인 아님)</small></p>
 <label>품질 <select id="gfx-q"><option value="low">낮음</option><option value="normal">보통</option><option value="high">높음</option></select></label>
 <label><input type="checkbox" id="gfx-rm"> 동작 줄이기</label><label><input type="checkbox" id="gfx-wpn"> 무기 그림 표시</label><label><input type="checkbox" id="gfx-grow"> 성장 외형 (Lv15·30·45, 후보)</label><p class="muted"><a href="gfx/pet-lab.html" target="_blank" rel="noopener">펫 연출 미리보기</a> · <a href="gfx/sound-lab.html" target="_blank" rel="noopener">효과음 목록</a></p><button id="gfx-off">시험 그래픽 끄기</button><p class="muted">그림 ${M.count}개 · ${M.version}</p></div>`;
 const h2=document.querySelector('#s-battle h2');if(h2)h2.appendChild(d);else document.body.appendChild(d);const q=d.querySelector('#gfx-q'),rm=d.querySelector('#gfx-rm'),box=d.querySelector('#gfx-box'),tg=d.querySelector('#gfx-tg');q.value=quality();rm.checked=reduced();
 const wp=d.querySelector('#gfx-wpn'),gr=d.querySelector('#gfx-grow');wp.checked=Q.wpn!==false;gr.checked=!!Q.grow;wp.onchange=()=>G.setOpt('wpn',wp.checked);gr.onchange=()=>G.setOpt('grow',gr.checked);
 tg.onclick=()=>{box.hidden=!box.hidden;tg.setAttribute('aria-expanded',String(!box.hidden))};q.onchange=()=>G.setQuality(q.value);rm.onchange=()=>G.setReduced(rm.checked);
 d.querySelector('#gfx-off').onclick=()=>{try{localStorage.removeItem('bp2lab-gfx')}catch(e){}location.hash=location.hash.replace(/(^#|&)gfx(=1)?(?=$|&)/,'$1').replace(/&&/,'&')||'';location.reload()}}

const CSS=`html[data-gfx=on] .gfx-a{display:inline-block;position:relative;transform-origin:50% 100%;line-height:0}
html[data-gfx=on] .gfx-a img.art.big{--gfx-h:min(calc(72px * var(--z,1) * var(--gfx-s,1)),150px);width:var(--gfx-h);height:var(--gfx-h);margin-bottom:calc((var(--gfx-ay,1) - 1) * var(--gfx-h));object-fit:contain;object-position:50% 100%}
html[data-gfx=on] .st-hero .gfx-a img.art.big{--z:1.15}
.gfx-layer{position:absolute;inset:0;pointer-events:none;z-index:3;overflow:hidden}
.gfx-sp{position:absolute;pointer-events:none;object-fit:contain}
.gfx-banner{position:absolute;left:50%;top:34%;transform:translateX(-50%);background:rgba(43,33,64,.9);color:#fff;font-weight:800;padding:4px 14px;border-radius:999px;font-size:16px;white-space:nowrap;max-width:94%;overflow:hidden;text-overflow:ellipsis}
.gfx-banner.boss{background:#7a1f2b;font-size:18px}.gfx-banner.ult{background:#d9480f}
.stage.gfx-bg{background-size:cover;background-position:center 70%}
html[data-gfx=on] .stage .st-name{box-shadow:0 1px 0 rgba(0,0,0,.15)}
html[data-gfx=on] .pop{font-size:22px;text-shadow:0 0 3px #fff,0 2px 0 #fff,0 -1px 0 #fff,2px 0 0 #fff,-2px 0 0 #fff;z-index:4}
html[data-gfx=on] .pop.crit{font-size:26px}
html[data-gfx-rm="1"] .art.big,html[data-gfx-q=low] .art.big{animation:none!important}
#gfx-panel{display:inline-block;position:relative;margin-left:8px;font-size:13px;font-weight:400;vertical-align:middle}
#gfx-tg{opacity:.9;font-size:12px;padding:4px 8px}
#gfx-box{position:absolute;left:0;top:100%;z-index:60;background:#fff;border:2px solid #2b2140;border-radius:10px;padding:8px;margin-top:4px;width:230px;text-align:left}
#gfx-box label{display:block;margin:4px 0}
.gfx-ico{width:22px;height:22px;object-fit:contain;vertical-align:middle;margin-right:4px}`;
function start(){if(!document.getElementById('gfx-css')){const s=document.createElement('style');s.id='gfx-css';s.textContent=CSS;document.head.appendChild(s)}applyRoot();const b=document.getElementById('battle');if(b){new MutationObserver(onRender).observe(b,{childList:true});onRender()}
 new MutationObserver(decorateOther).observe(document.querySelector('main')||document.body,{childList:true,subtree:true});new MutationObserver(applyRoot).observe(document.body,{attributes:true,attributeFilter:['class']});decorateOther();panel();G.state='running'}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})(self);

/* G-61 게임 안 검수 (시험 화면 전용, #gfxreview 일 때만): 지금 화면에 보이는 시험 그래픽을 보고 사용자가 직접 승인/반려를 누른다.
   기록은 로컬 Asset Studio(127.0.0.1:8191)의 검수 기록에만 남는다. 누르지 않으면 아무것도 기록하지 않는다(자동 승인 없음). 게임 저장·계산과 무관. */
(function(g){'use strict';if(!/(^|[#&])gfxreview\b/.test(location.hash))return;const M=g.BP_GFX_MANIFEST;if(!M||!M.assets)return;
 const ART=new URL('art/',(document.currentScript&&document.currentScript.src)||location.href).href;const STUDIO=(()=>{try{return localStorage.getItem('bp2lab-gfx-studio')||'http://127.0.0.1:8191'}catch(e){return 'http://127.0.0.1:8191'}})();
 const want=decodeURIComponent((location.hash.match(/gfxreview=([^&]+)/)||[])[1]||'');const byFile={};for(const [id,a] of Object.entries(M.assets))byFile[a.f]=id;const done={};
 const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function visible(){const ids=new Set();for(const im of document.querySelectorAll('img')){const m=(im.currentSrc||im.src||'').match(/\/lab\/gfx\/art\/([^?#]+)/);if(!m)continue;const r=im.getBoundingClientRect();if(!r.width||!r.height)continue;const id=byFile[decodeURIComponent(m[1])];if(id)ids.add(id)}if(want&&M.assets[want])ids.add(want);return [...ids]}
 function render(){let d=document.getElementById('gfx-review');if(!d){d=document.createElement('div');d.id='gfx-review';d.setAttribute('role','dialog');d.setAttribute('aria-label','그래픽 검수 (시험용)');
   d.style.cssText='position:fixed;right:8px;bottom:8px;z-index:99999;width:min(360px,94vw);max-height:60vh;overflow:auto;background:#1b1430;color:#fff;border:2px solid #c9a24a;border-radius:12px;padding:8px;font:13px/1.4 system-ui,sans-serif;box-shadow:0 6px 24px #0008';document.body.appendChild(d)}
  const ids=visible();d.innerHTML='<div style="display:flex;gap:6px;align-items:center"><b style="flex:1">🔍 그래픽 검수 (시험용)</b><button data-rv="refresh">새로 보기</button><button data-rv="hide">닫기</button></div><div style="opacity:.8;margin:4px 0">누른 것만 Studio 검수 기록에 남아요. 자동 승인 없음. 시험판 반영은 다시 설치한 뒤.</div>'+
   ids.map(id=>{const a=M.assets[id];const st=done[id]||(a.src==='release-assets'?'승인됨':'후보');return '<div style="display:flex;gap:6px;align-items:center;margin:4px 0;padding:4px;border-radius:8px;background:'+(id===want?'#3b2a5a':'#ffffff10')+'"><img src="'+esc(ART+a.f)+'" alt="" style="width:48px;height:48px;object-fit:contain;background:#0003;border-radius:6px"><div style="flex:1;min-width:0"><div style="word-break:break-all">'+esc(id)+'</div><div style="opacity:.75">'+esc(st)+'</div></div><button data-ap="'+esc(id)+'">승인</button><button data-rj="'+esc(id)+'">반려</button></div>'}).join('')+(ids.length?'':'<div>이 화면에는 시험 그래픽이 없어요.</div>');
  d.querySelector('[data-rv=refresh]').onclick=render;d.querySelector('[data-rv=hide]').onclick=()=>d.remove();
  d.querySelectorAll('[data-ap],[data-rj]').forEach(b=>b.onclick=()=>send(b.dataset.ap||b.dataset.rj,b.dataset.ap?'approved':'rejected'))}
 async function send(id,decision){const a=M.assets[id];if(!a||!a.job)return;if(!confirm(id+' 그림('+a.job+')을 '+(decision==='approved'?'승인':'반려')+'으로 Studio 검수 기록에 남길까요?'))return;
  try{const r=await fetch(STUDIO+'/api/review',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ids:[a.job],decision,reason:'lab in-game review',via:'lab-ingame'})});const j=await r.json();done[id]=j.updated?(decision==='approved'?'승인 기록됨 (Studio)':'반려 기록됨 (Studio)'):'기록 실패: '+(j.error||r.status)}
  catch(e){done[id]='Studio에 연결 못 함 ('+STUDIO+'). Studio 를 켠 뒤 다시 눌러요'}render()}
 const go=()=>setTimeout(render,600);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();g.__gfxReview={visible,render}})(self);
