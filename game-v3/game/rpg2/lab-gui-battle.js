/* 두뇌 RPG2 · 게임형 UI 전투 연출 (BT-01~BT-10). lab/rpg2-lab.html 전용, lab-gui.js 다음에 읽음.
   - 엔진이 이미 계산·저장한 결과(LAB.act 의 res)를 순서대로 보여 주기만 한다. 피해·치명타·MP·보상·판정은 바꾸지 않는다.
   - 순서: 플레이어 공격 미니게임 → [여기] 이동·시전 → 스킬 효과 → 타격 순간 피해 숫자·HP 반영 → 피격·처치 → 복귀
           → 몬스터 공격 안내 → 기존 방어 게이지 → [여기] 몬스터가 하나씩 다가와 공격 → 방어·피격 → 복귀 → 다음 턴
   - 그림이 있으면(시험 그래픽 #gfx) 기존 자세·이펙트 그림을 쓰고, 없으면 같은 움직임을 모양만으로 한다.
   - 무엇이 실패해도 전투는 멈추지 않는다: 단계마다 시간 상한, 오류는 기록만 하고 다음 단계로. 탭이 숨겨져 있으면 연출을 건너뜀. */
(function(root){
'use strict';
const BP=root.BP2=root.BP2||{};const G=BP.GUI;if(!G)return;
const LOG=[];const D=()=>BP.DATA;
const reduced=()=>document.body.classList.contains('reduced')||document.documentElement.dataset.view==='rm'||!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);
const hidden=()=>document.visibilityState==='hidden';
const sleep=ms=>new Promise(r=>setTimeout(r,hidden()?0:ms));
const cap=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(r,ms))]);
/* BT-10 연출 길이 (초 → ms). 동작 줄이기면 0.6배 */
const T={move:350,basic:350,sub:550,main:700,power:900,ult:1200,super:1800,hit:240,back:320,cast:380,fly:380,announce:1100,monMove:320,monHit:360};
const ms=k=>Math.round((T[k]||400)*(reduced()?0.6:1));
const MELEE={sword:true};
/* 직업·스킬 종류별 이펙트 속성·효과음 (시험 그래픽 런타임과 같은 표. 런타임이 있으면 그쪽 값을 씀) */
const CAT_EL={sword:{sub:'sword',main:'sword',power:'nature',ult:'thunder'},mage:{sub:'dark',main:'fire',power:'fire',ult:'fire'},tao:{sub:'ki',main:'holy',power:'thunder',ult:'ki'},archer:{sub:'arrow',main:'arrow',power:'arrow',ult:'ice'}};
const SFX={sword:{sub:'atk.sword',main:'atk.sword2',power:'atk.swordHeavy',ult:'atk.swordWave'},mage:{sub:'atk.missile',main:'atk.magic',power:'atk.magicGather',ult:'atk.magicGather'},tao:{sub:'atk.ki',main:'atk.talisman',power:'atk.ki',ult:'atk.talisman'},archer:{sub:'atk.bowDraw',main:'atk.arrowMulti',power:'atk.arrowPower',ult:'atk.bowDraw'}};
const COL={sword:'#e9ecef',dark:'#9775fa',fire:'#ff8787',ki:'#ffd43b',holy:'#fff3bf',thunder:'#74c0fc',arrow:'#ffe8cc',ice:'#a5d8ff',nature:'#8ce99a'};
const sfx=id=>{if(!id)return;try{root.dispatchEvent(new CustomEvent('gfx:sfx',{detail:{id}}))}catch(e){}LOG.push('sfx:'+id)};
/* 그림 주소: 운영·시험 등록 → 시험 그래픽 목록 (lab-gui.js pick 과 같은 순서) */
function artUrl(keys){for(const k of keys){if(!k)continue;const p=G._pick?G._pick([k],null):null;if(p&&p.url)return p.url}return null}
function stageEl(){return document.querySelector('#battle .stage')}
function heroEl(){const s=stageEl();return s&&s.querySelector('.st-hero')}
function monEl(uid){const s=stageEl();return s&&[...s.querySelectorAll('.st-mon')].find(x=>x.dataset.uid===uid)||null}
function box(el){const s=stageEl().getBoundingClientRect(),r=(el.querySelector('img.art,.art,.emo')||el).getBoundingClientRect();return {x:r.left-s.left+r.width/2,y:r.top-s.top+r.height*0.55,l:r.left-s.left,r:r.right-s.left,w:r.width,h:r.height}}
function layer(){const s=stageEl();if(!s)return null;let l=s.querySelector(':scope>.g-fxl');if(!l){l=document.createElement('div');l.className='g-fxl';s.appendChild(l)}return l}
/* 움직임: translate 속성만 쓴다 (배치용 transform 과 겹치지 않음) */
function anim(el,keys,dur,ease){if(!el||!el.animate||hidden())return Promise.resolve();try{const a=el.animate(keys,{duration:Math.max(1,dur),easing:ease||'ease-in-out',fill:'forwards'});return cap(a.finished.catch(()=>{}),dur+400).then(()=>a)}catch(e){LOG.push('anim:'+e.message);return Promise.resolve()}}
function clearAnim(el){if(el&&el.getAnimations)el.getAnimations().forEach(a=>{try{a.cancel()}catch(e){}})}
/* 자세 바꾸기: 기존 자세 그림(pose.*)이 있으면 그것, 없으면 그대로 */
function pose(el,keys){const im=el&&el.querySelector('img.art');if(!im)return ()=>{};const u=artUrl(keys);const base=im.dataset.gfxBase||im.dataset.gBase||im.src;im.dataset.gBase=base;if(u&&im.src!==u)im.src=u;return ()=>{if(im.isConnected)im.src=base}}
function spriteAt(keys,at,size,dur){const l=layer();if(!l||hidden())return null;const u=artUrl(keys);const n=document.createElement(u?'img':'span');n.className='g-sp'+(u?'':' g-sp-shape');if(u){n.src=u;n.alt=''}
 Object.assign(n.style,{left:(at.x-size/2)+'px',top:(at.y-size/2)+'px',width:size+'px',height:size+'px'});if(!u)n.style.setProperty('--c',at.c||'#fff');l.appendChild(n);
 const a=n.animate([{opacity:0,transform:'scale(.5)'},{opacity:1,transform:'scale(1.05)',offset:.35},{opacity:0,transform:'scale(1.3)'}],{duration:dur,easing:'ease-out'});a.finished.then(()=>n.remove(),()=>n.remove());setTimeout(()=>n.remove(),dur+500);return a}
function fly(keys,from,to,size,dur,color){const l=layer();if(!l||hidden())return Promise.resolve();const u=artUrl(keys);const n=document.createElement(u?'img':'span');n.className='g-sp g-proj'+(u?'':' g-sp-shape');if(u){n.src=u;n.alt=''}else n.style.setProperty('--c',color||'#fff');
 Object.assign(n.style,{left:(from.x-size/2)+'px',top:(from.y-size/2)+'px',width:size+'px',height:size+'px'});l.appendChild(n);const dx=to.x-from.x,dy=to.y-from.y,ang=Math.atan2(dy,dx)*180/Math.PI;
 const a=n.animate([{transform:`translate(0,0) rotate(${ang}deg) scale(.7)`,opacity:.3},{opacity:1,offset:.2},{transform:`translate(${dx}px,${dy}px) rotate(${ang}deg) scale(1)`,opacity:1}],{duration:dur,easing:'ease-in'});
 return cap(a.finished.catch(()=>{}),dur+400).then(()=>n.remove())}
function popAt(el,cls,text){if(!el)return;const b=document.createElement('b');b.className='pop g-dpop '+cls;b.textContent=text;el.appendChild(b);setTimeout(()=>b.remove(),1400)}
function banner(text,cls,dur){const l=layer();if(!l)return Promise.resolve();const b=document.createElement('div');b.className='g-abn '+(cls||'');b.innerHTML=text;l.appendChild(b);
 return cap(b.animate([{opacity:0,transform:'translate(-50%,-8px) scale(.92)'},{opacity:1,transform:'translate(-50%,0) scale(1)',offset:.15},{opacity:1,offset:.82},{opacity:0}],{duration:dur}).finished.catch(()=>{}),dur+300).then(()=>b.remove())}
function shake(px){const s=stageEl();if(!s||reduced()||!px)return;s.animate([{translate:'0 0'},{translate:px+'px 0'},{translate:-px+'px 0'},{translate:(px/2)+'px 0'},{translate:'0 0'}],{duration:240})}
/* 화면 숫자 반영 (타격 순간): 몬스터 HP 막대·숫자, 내 HP·MP (HUD 와 아래 게이지) */
function setMonHp(uid,hp,max){const m=monEl(uid);if(!m)return;const i=m.querySelector('.st-hp i');if(i)i.style.width=Math.round(100*Math.max(0,hp)/Math.max(1,max))+'%';const n=m.querySelector('.g-hpn');if(n)n.textContent=Math.max(0,hp)+'/'+max}
function setBar(kind,cur,max){document.querySelectorAll(`#g-me .g-bar.${kind}`).forEach(b=>{const i=b.querySelector('i');if(i)i.style.width=Math.round(100*Math.max(0,cur)/Math.max(1,max))+'%';const s=b.querySelector('span');if(s)s.textContent=`${kind.toUpperCase()} ${Math.max(0,cur|0)}/${max|0}`})}
/* 그림 키 찾기: 화면 그림 주소 → 시험 그래픽 목록의 키 (예: mon.slime) */
function keyOf(el){const im=el&&el.querySelector('img.art');const M=root.BP_GFX_MANIFEST;if(!im||!M||!M.assets)return null;const src=im.dataset.gfxBase||im.dataset.gBase||im.src;for(const k in M.assets)if(src.indexOf('/art/'+M.assets[k].f)>=0)return k;return null}
function poseKeys(el,p){const k=keyOf(el);return k?[`pose.${k}.${p}`,p==='hit'?`pose.${k}.hurt`:null,p==='attack'?`pose.${k}.special`:null]:[]}
function heroPose(cls,p){return [`pose.hero.${cls}.${p}`,p==='attack'||p==='cast'?`hero.${cls}.atk`:null,p==='cast'?`hero.${cls}.cast`:null,p==='dash'?`hero.${cls}.dash`:null]}
function info(cls,res,intent){const s=D().SKILL[res.skill]||{};const sup=intent&&intent.kind==='super';const cat=sup?'ult':(s.cat||'sub');
 const rt=root.__gfx&&root.__gfx.skillInfo?root.__gfx.skillInfo(cls,sup?{kind:'super'}:{skill:res.skill}):null;
 const fxk=BP.LAB_SCREENS&&BP.LAB_SCREENS.fxKeys?BP.LAB_SCREENS.fxKeys(cls,cat):[`fx.${cls}.1`];
 const basic=/기본/.test(s.n||'')||(s.cat==='sub'&&!s.aoe&&!s.volley&&!s.rain&&(s.hits||1)<=1);
 return {cat,sup,name:s.n||'',el:rt&&rt.el||(CAT_EL[cls]||{})[cat]||'sword',fx:rt&&rt.fx?[rt.fx].concat(fxk):fxk,sfx:rt&&rt.sfx||(SFX[cls]||{})[cat],aoe:!!(s.aoe||s.volley||s.rain),
  dur:sup?ms('super'):cat==='ult'?ms('ult'):cat==='power'?ms('power'):cat==='main'?ms('main'):basic?ms('basic'):ms('sub')}}
/* 지금 엔진 상태 (이미 저장된 결과) */
function view(){try{return G._ctx().LAB.battleView(G._ctx().L)}catch(e){return null}}
let BUSY=0;
/* ===== 1) 플레이어 공격 ===== */
async function player(r,intent){const res=r&&r.res;if(!res||res.acts||!G.on)return;const v=view();const st=stageEl();const he=heroEl();if(!v||!v.B||!st||!he)return;BUSY++;
 try{const cls=G._ctx().read().cls;const k=info(cls,res,intent);const hits=res.hits||[];const fail=res.outcome==='fail'||!hits.length;
  const tg=[...new Set(hits.map(h=>h.uid))].map(uid=>({uid,el:monEl(uid),hits:hits.filter(h=>h.uid===uid)})).filter(t=>t.el);
  const prim=tg.find(t=>t.uid===res.target)||tg[0]||null;LOG.push(`atk:${res.skill}:${res.outcome}:${tg.map(t=>t.uid).join('+')}`);
  /* 스킬 이름 */
  if(k.sup){sfx('atk.ult');await banner(`<b>${k.name&&!/^v12:/.test(k.name)?k.name:'초필살기'}!</b>`,'ult',Math.min(900,ms('super')/2))}else if(k.name)banner(k.name,'sk',700);
  if(fail){const back=pose(he,heroPose(cls,'hurt'));await anim(he,[{translate:'0 0'},{translate:'-6px 4px'},{translate:'0 0'}],ms('hit'));back();popAt(he,'miss',res.outcome==='fail'?'공격 불발':'빗나감');await sleep(ms('hit'));return}
  const hb=box(he);let backPose=()=>{};
  /* 이동(근접) 또는 제자리 시전(원거리) */
  const melee=MELEE[cls]&&!k.aoe&&prim;
  if(melee){const tb=box(prim.el);const dx=(tb.l-hb.w*0.25)-hb.x,dy=(tb.y-hb.y)*0.9;backPose=pose(he,heroPose(cls,'dash'));
   await anim(he,[{translate:'0 0'},{translate:`${dx}px ${dy}px`}],ms('move'),'ease-in');backPose();backPose=pose(he,heroPose(cls,'attack'))}
  else{backPose=pose(he,heroPose(cls,cls==='archer'?'draw':cls==='mage'?'cast':'cast'));
   spriteAt([`fxs.${k.el}.start`],{x:hb.x+hb.w*0.35,y:hb.y,c:COL[k.el]},hb.h*0.5,ms('cast'));await anim(he,[{translate:'0 0'},{translate:'-8px 0'},{translate:'4px 0'}],ms('cast'))}
  sfx(k.sfx);
  /* 공격 동작: 스킬 종류에 맞는 길이 (기본 < 보조 < 주력 < 강화 < 필살 < 초필살) */
  const swing=melee?anim(he,[{scale:'1'},{scale:'1.08'},{scale:'1'}],k.dur*0.6):anim(he,[{scale:'1'},{scale:'1.05'},{scale:'1'}],k.dur*0.5);
  /* 원거리는 투사체가 대상까지 날아감 (광역은 모든 대상에게 동시에) */
  if(!melee)await Promise.all(tg.map(t=>fly([`fxs.${k.el}.travel`],{x:hb.x+hb.w*0.4,y:hb.y},box(t.el),Math.min(80,hb.h*0.6),ms('fly'),COL[k.el])));
  else await sleep(k.dur*0.35);
  /* 타격 순간: 효과 + 피해 숫자 + HP 막대 (엔진이 정한 값) */
  const after=view();let crit=false;
  tg.forEach((t,i)=>{const tb=box(t.el);const m=after&&after.B.mons.find(x=>x.uid===t.uid);
   for(const [j,h] of t.hits.entries()){setTimeout(()=>{if(h.miss){popAt(t.el,'miss','빗나감');return}if(h.crit)crit=true;popAt(t.el,h.crit?'crit':'dmg',(h.crit?'치명타! -':'-')+h.dmg)},j*140)}
   spriteAt([`fxs.${k.el}.impact`],{x:tb.x,y:tb.y,c:COL[k.el]},tb.h*(k.sup||k.cat==='ult'?1.3:1),460);spriteAt(k.fx,{x:tb.x,y:tb.y,c:COL[k.el]},tb.h*(k.sup?1.4:1.05),520);
   if(t.hits.some(h=>!h.miss)){const bp=pose(t.el,poseKeys(t.el,'hit'));setTimeout(bp,ms('monHit'));anim(t.el,[{translate:'0 0',filter:'brightness(1)'},{translate:'14px 0',filter:'brightness(2)'},{translate:'0 0',filter:'brightness(1)'}],ms('monHit'))}
   if(m)setMonHp(t.uid,m.hp,m.maxHp)});
  if(hits.some(h=>h.crit))shake(6);else if(k.sup||k.cat==='ult')shake(4);
  sfx(hits.some(h=>h.crit)?'crit':hits.every(h=>h.miss)?'miss':'hit');
  if(after&&after.B)setBar('mp',after.B.player.mp,after.B.player.maxMp);
  await swing;await sleep(Math.max(ms('hit'),Math.max(...tg.map(t=>t.hits.length))*140));
  /* 처치 */
  const killed=(res.killed||[]).map(monEl).filter(Boolean);if(killed.length){sfx('mon.die');await Promise.all(killed.map(el=>{popAt(el,'kill','처치!');return anim(el,[{opacity:1,translate:'0 0'},{opacity:.35,translate:'0 10px'}],ms('back')+200)}))}
  /* 복귀 */
  backPose();if(melee){const back=pose(he,heroPose(cls,'dash'));await anim(he,[{translate:getComputedStyle(he).translate||'0 0'},{translate:'0 0'}],ms('back'),'ease-out');back();clearAnim(he)}
  clearAnim(he)}
 catch(e){LOG.push('err:'+e.message)}finally{BUSY--;settle()}}
/* ===== 2) 몬스터 공격 안내 (방어 게이지 전에) ===== */
async function announce(){const v=view();if(!v||!v.B||v.B.phase!=='monster'||!G.on)return;const att=v.B.alive().filter(m=>!m.frozen);if(!att.length)return;
 const DM=D().MONSTERS;const boss=att.find(m=>{const dm=DM[m.id]||{};return dm.boss||/보스|군단장/.test(dm.rank||'')});
 const who=boss?boss.n:att[0].n;const more=att.length>1?` 외 ${att.length-1}마리`:'';const kind=boss?'보스의 공격':'기본 공격';
 att.forEach(m=>{const el=monEl(m.uid);if(el)el.classList.add('g-ready')});
 sfx(boss?'boss.intro':'mon.ready');LOG.push(`announce:${att.map(m=>m.uid).join('+')}`);
 await banner(`<b>${esc(who)}${more}</b> · ${kind}!<small>방어 준비! 게이지가 맞을 때 눌러요</small>`,boss?'boss':'mon',ms('announce'))}
/* ===== 3) 몬스터 공격 (방어 결과가 정해진 뒤, 공격한 몬스터마다 차례로) ===== */
async function monster(r){const res=r&&r.res;if(!res||!res.acts||!G.on)return;const v=view();const he=heroEl();if(!v||!he)return;BUSY++;
 try{const cls=G._ctx().read().cls;const acts=res.acts.filter(a=>!a.frozen);const frozen=res.acts.filter(a=>a.frozen);
  frozen.forEach(a=>{const el=monEl(a.uid);if(el)popAt(el,'miss','얼어서 못 움직여요')});
  /* 피해 나누기: 엔진이 정한 합계(res.dmg)를 각 몬스터 공격력 비율로 나눠 차례로 보여 줌 (합계는 그대로) */
  const tot=res.dmg|0,sum=acts.reduce((s,a)=>s+(a.atk|0),0)||1;let left=tot;const share=acts.map((a,i)=>{const x=i===acts.length-1?left:Math.round(tot*(a.atk|0)/sum);left-=x;return Math.max(0,x)});
  let hp=res.before;const maxHp=v.B.player.maxHp;
  for(let i=0;i<acts.length;i++){const a=acts[i];const el=monEl(a.uid);if(!el)continue;const dm=D().MONSTERS[(v.B.mons.find(m=>m.uid===a.uid)||{}).id]||{};
   const hb=box(he),mb=box(el);const dx=(hb.r+mb.w*0.15)-mb.x,dy=(hb.y-mb.y)*0.9;const ranged=/마법|궁수|사수|주술|mage|archer|wizard|shaman/i.test((dm.n||'')+' '+(dm.kind||''));
   el.classList.remove('g-ready');sfx('mon.attack');LOG.push(`mon:${a.uid}:${share[i]}`);
   const mp=pose(el,poseKeys(el,'attack'));
   if(ranged){await anim(el,[{translate:'0 0'},{translate:'-10px 0'},{translate:'0 0'}],ms('cast'));await fly(['fxs.dark.travel'],mb,hb,Math.min(70,mb.h*0.5),ms('fly'),'#9775fa')}
   else await anim(el,[{translate:'0 0'},{translate:`${dx}px ${dy}px`}],ms('monMove'),'ease-in');
   /* 방어·피격 */
   if(res.tier==='evade'){sfx('evade');popAt(he,'miss',cls==='sword'?'완벽 방어!':'회피!');await anim(he,[{translate:'0 0'},{translate:'-26px -10px'},{translate:'0 0'}],ms('monHit'))}
   else if(share[i]>0){sfx('hit.hero');const hp0=hp;hp=Math.max(res.after,hp-share[i]);spriteAt(['fxs.fire.impact'],{x:hb.x,y:hb.y,c:'#ff8787'},hb.h*0.6,320);popAt(he,'hurt','-'+(hp0-hp));setBar('hp',hp,maxHp);
    const hp2=pose(he,heroPose(cls,res.tier&&res.tier!=='fail'?'guard':'hurt'));await anim(he,[{translate:'0 0',filter:'brightness(1)'},{translate:'-12px 0',filter:'brightness(1.8) saturate(.4)'},{translate:'0 0',filter:'brightness(1)'}],ms('monHit'));hp2()}
   else{sfx(cls==='tao'?'shield':'guard');spriteAt(['fxs.shield.impact'],{x:hb.x,y:hb.y,c:'#a5d8ff'},hb.h*0.8,420);popAt(he,'miss','막았다!');const g2=pose(he,heroPose(cls,'guard'));await anim(he,[{translate:'0 0'},{translate:'-6px 0'},{translate:'0 0'}],ms('monHit'));g2()}
   mp();if(!ranged)await anim(el,[{translate:`${dx}px ${dy}px`},{translate:'0 0'}],ms('back'),'ease-out');clearAnim(el)}
  setBar('hp',res.after,maxHp);if(res.after<=0){const f=pose(he,heroPose(cls,'faint'));await sleep(400);f()}clearAnim(he)}
 catch(e){LOG.push('err:'+e.message)}finally{BUSY--;settle()}}
/* 연출이 끝나면: 화면이 같은 결과를 또 보여 주지 않게 (피해 숫자는 이미 보였음) + 시험 그래픽 런타임이 같은 장면을 다시 돌리지 않게 */
function settle(){try{const c=G._ctx(),v=view();if(v&&v.B){c.UI.popBid=v.rec.bid;c.UI.popN=v.B.log.length}if(root.__gfx&&root.__gfx.consume)root.__gfx.consume()}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
/* 효과음: 시험 그래픽(#gfx)이 꺼져 있어도 게임형 화면이면 자체 합성 효과음(lab/gfx/gfx-sound.js)을 읽음. 시험 화면에만 있음 (출시 앱 빌드에는 없음) */
function loadSound(){try{if(!G.on||root.__gfxSound)return;const b=document.querySelector('script[src*="gfx/gfx-boot.js"]');if(!b)return;const s=document.createElement('script');s.src=b.src.replace(/gfx-boot\.js.*$/,'gfx-sound.js');document.head.appendChild(s)}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(loadSound,0));else setTimeout(loadSound,0);
G.director={player:(r,i)=>cap(player(r,i),9000),announce:()=>cap(announce(),3000),monster:r=>cap(monster(r),12000),get busy(){return BUSY>0},log:LOG};
})(typeof self!=='undefined'?self:this);
