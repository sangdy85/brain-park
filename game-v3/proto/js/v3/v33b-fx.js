/* v3.3-B 검사 1차 전투 연출 (G-10~G-12, 6장 미니게임 판정 연결)
   - 피해·대상·횟수·판정은 엔진 결과(T.res) 그대로. 여기서는 "보이는 방식"만 바꾼다.
   - 미니게임 시각 단계: 기존 결과(성공·실패·시간 초과) + 기존 요약(틀린 수·다시 도전 수·푼 시간)으로만 나눈다. 피해·밸런스는 그대로.
       실패/시간 초과 → fail (기존 흩어짐 연출) · 다시 도전 후 성공 → success · 틀린 답 있음 → good · 틀림 없음 → great · 틀림 없음 + 제한 시간 절반 안 → perfect
   - 연속 성공(이번 전투 안)은 콤보 표시와 누적 입자로.
   - 기본 검 베기 3종(내려 베기·올려 베기·찌르기)을 차례로, 0.9초 안.
   - 초필살기(lab_super_sword) 전용 시네마틱: 컷인 → 하늘빛 기둥 → 황금 기사 형상 → 거대 일섬 → 빛 비 → 복귀 (약 4초). 기존 공통 틀(CP.SUPER) 대신.
   - 필살기 섬광검 컷인은 새 와이드 그림으로 (타임라인·판정 시각 그대로). */
(function(g){
'use strict';
const CP=g.CP,ACX=g.ACX;if(!CP||!ACX)return;const K=ACX.K,P=ACX.P;const W=CP.wait;
const Q=new URLSearchParams(location.search);
const V=g.V33B=g.V33B||{};
const GOLD=0xffd36a,WHITE=0xffffff,BLUE=0xbfe4ff;
/* ---------- 미니게임 시각 단계 ---------- */
V.state={tier:null,combo:0};
const TIER_N={fail:'',success:'성공',good:'GOOD',great:'GREAT',perfect:'PERFECT'};
V.tierOf=(r,sum,cf)=>{if(r!=='success')return 'fail';if(!sum)return 'success';
 if((sum.retries|0)>0)return 'success';if((sum.wrong|0)>0)return 'good';
 const lim=cf&&cf.timeSec?cf.timeSec*1000:null;if(lim&&sum.playMs!=null&&sum.playMs<=lim*.5)return 'perfect';return 'great'};
V.noteMg=(r,sum,cf)=>{let t=V.tierOf(r,sum,cf);
 /* 자동 검사(?mg=success): ?vt=perfect,great… 로 단계 지정 (검사·영상용) */
 if(!sum&&r==='success'&&Q.get('vt')){const a=Q.get('vt').split(',');t=a[(V._vti=(V._vti||0)+1)%a.length]||'success'}
 V.state.tier=t;V.state.combo=t==='fail'?0:V.state.combo+1;V.log.push({t,combo:V.state.combo});return t};
V.log=[];
/* 전투 시작마다 콤보 초기화 */
const bind0=ACX.bind;ACX.bind=function(){V.state.combo=0;try{V.regBoss()}catch(e){}try{V.preload()}catch(e){}V.state.tier=null;V.swingN=0;return bind0.apply(this,arguments)};
/* 판정 배지 (DOM, 무대 위) */
function badge(T,t,combo){const st=T.stage;if(!st||!TIER_N[t]||CP.clock.skipping)return;const d=document.createElement('div');d.className='v33b-tier t-'+t;
 d.innerHTML=`<b>${TIER_N[t]}</b>${combo>=2?`<small>연속 성공 ×${combo}</small>`:''}`;st.appendChild(d);setTimeout(()=>d.remove(),1300)}
/* 단계별 덧입힘: 시작 때 기운(영웅), 첫 명중 때 추가 빛·입자 */
function tierPre(T,t,combo){if(!ACX.active||CP.opts.q==='low'||CP.clock.skipping||t==='fail'||t==='success')return;const H=T.hero;const hg=K.G(H);
 const col=t==='perfect'?GOLD:t==='great'?0xffe9a8:0xcfeaff;const n={good:10,great:18,perfect:30}[t]+Math.min(20,(combo-1)*4);
 P.burst({x:hg.c.x,y:hg.foot.y-hg.h*.4,n,texs:['spark','dot'],color:col,sp:[30,120],life:[500,900],size:[4,10],jx:hg.w*.45,jy:hg.h*.35,grav:-120,wob:25,flick:1,layer:'back'});
 ACX.light({x:hg.c.x,y:hg.foot.y-hg.h*.5,r:hg.h*(t==='perfect'?1.1:.8),color:col,ms:520,s0:.5,s1:1.2});
 if(t==='perfect'){ACX.ring({x:hg.foot.x,y:hg.foot.y,r:hg.w*1.2,r0:hg.w*.3,sy:.3,color:GOLD,w:5,ms:620,layer:'ground'});ACX.ambient(0xffd890,.18,300);CP.wait(700).then(()=>ACX.ambient(0,0,400))}}
function tierHit(T,t,combo){if(!ACX.active||CP.opts.q==='low'||CP.clock.skipping||t==='fail'||t==='success')return;
 for(const a of K.tgts(T)){const q=K.G(a);const y=q.foot.y-q.h*.5;const col=t==='perfect'?GOLD:t==='great'?0xfff0b8:0xe6f6ff;
  P.burst({x:q.c.x,y,n:{good:10,great:16,perfect:26}[t]+Math.min(16,(combo-1)*3),tex:'streak',color:col,sp:[260,700],life:[220,420],size:[14,30],ang:true,stretch:2,drag:3});
  if(t!=='good')ACX.ring({x:q.c.x,y,r:q.h*.9,r0:q.h*.15,sy:.9,color:col,w:t==='perfect'?7:4,ms:420});
  if(t==='perfect'){ACX.light({x:q.c.x,y,r:q.h*1.4,color:GOLD,ms:480,s0:.4,s1:1.3});K.img('cp.fx.impact.star',{x:q.c.x,y,size:q.h*1.1,ms:360,s0:.4,s1:1.2,rot:.3,tint:0xfff2c0})}}}
const play0=ACX.playSkill;
ACX.playSkill=async(T,id)=>{const t=V.state.tier||'success',combo=V.state.combo|0;T.v33bTier=t;
 if(t!=='fail'){badge(T,t,combo);tierPre(T,t,combo)}
 const ph0=T.phase;let hitDone=false;T.phase=function(p){if(p==='impact'&&!hitDone){hitDone=true;tierHit(T,t,combo)}return ph0?ph0.apply(this,arguments):undefined};
 try{return await play0(T,id)}finally{T.phase=ph0;V.state.tier=null}};
/* ---------- 컷인: 와이드 그림 (필살기·초필살기) ---------- */
function wideCut(T,o){if(!CP.opts.cutin||CP.clock.skipping)return W(0);const st=T.stage;const d=document.createElement('div');d.className='v33b-cut '+(o.cls||'');
 d.innerHTML=`<div class="bars"></div><div class="pic"><img src="${g.DR.art(o.img)}" alt=""></div><div class="nm"><small>${o.tag||'필살기'}</small><b>${o.name||''}</b></div><i class="flash"></i>`;st.appendChild(d);
 const ms=CP.opts.rm?480:(o.ms||900);d.style.setProperty('--ms',ms+'ms');requestAnimationFrame(()=>d.classList.add('on'));
 return W(ms).then(()=>{d.classList.add('off');setTimeout(()=>d.remove(),260)})}
V.wideCut=wideCut;
const cut0=CP.cutin;CP.cutin=function(T,o){if(o&&o.img==='cp.cut.sword.ult'&&g.DR.has('v33b.cut.sword.ult'))return wideCut(T,{img:'v33b.cut.sword.ult',name:o.name,tag:'필살기',cls:'ult sword',ms:760});return cut0.apply(this,arguments)};
/* ---------- 공통 도우미 (acx-sk-sword.js 와 같은 방식) ---------- */
const trail=(H,ms,o)=>{const tr=ACX.weaponTrail(()=>K.tip(H),Object.assign({color:0xcfeaff,w:30,life:120},o||{}));CP.wait(ms).then(()=>tr.stop());return tr};
function smear(H,o){const g0=K.G(H);const d=H.facing==='left'?-1:1;const cx=g0.c.x+d*g0.w*(o.fwd==null?.35:o.fwd),cy=g0.foot.y-g0.h*(o.up==null?.55:o.up);
 let a0=o.a0,a1=o.a1;if(d<0){a0=Math.PI-a0;a1=Math.PI-a1}return ACX.slashArc({x:cx,y:cy,r:g0.h*(o.r||.6),a0,a1,sy:o.sy||.75,rot:o.rot||0,ms:o.ms||240,w:o.w||22,color:o.color||0xbfe4ff})}
async function dashIn(T,H,t,ms){const to=K.meleeTo(T,t);T.sfx('acx.move.dash');await K.run(T,H,to,ms,{hz:12})}
/* ---------- 기본 검 베기 3종 (G-12 직업별 기본 행동 3종, 0.9초 안) ---------- */
const slash0=V._slash0=ACX.SKILLS.sword_slash;
ACX.def('sword_slash',{tier:'sub',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);const v=(V.swingN=(V.swingN|0)+1)%3;T.v33bSwing=['down','up','thrust'][v];
 tl.at(0,'move','달려들기',async()=>{H.acting=true;T.phase('approach');await dashIn(T,H,t,wk?200:230)},{dur:230});
 if(v===0){/* 내려 베기: 들기 → 사선 내려 베기 → 팔로스루 */
  tl.at(235,'pose','칼 들어 올림',()=>{T.phase('anticipation');H.rig('windup',80,'out');T.sfx('acx.sword.grip')});
  tl.at(320,'weapon','내려 베기',()=>{T.phase('release');H.rigSpring('slash',{k:700,z:.42});trail(H,170);T.sfx('cp.whoosh.m');T.sfx('acx.sword.slice');
   smear(H,{a0:-2.0,a1:.75,r:.62,ms:200,w:wk?16:26});const q=K.G(t);ACX.fb('slash.03',{x:q.c.x-q.w*.1,y:q.foot.y-q.h*.55,size:q.h*(wk?1.3:1.75),rot:.5,ms:240,layer:'impact'})});
  tl.hit(370,T.res.hits,{strength:wk?'light':'normal',hs:wk?30:50,fx:(q)=>K.impact(q.c.x-q.w*.05,q.foot.y-q.h*.5,{size:q.h*.45,color:0xd6f0ff,dir:.6,spread:1.6})},'내려 베기 명중');
  tl.at(420,'pose','팔로스루',()=>{T.phase('hit_reaction');H.rig('follow',150,'out')})}
 else if(v===1){/* 올려 베기: 낮게 숙임 → 아래에서 위로 → 칼끝 반짝 */
  tl.at(235,'pose','낮게 숙임',()=>{T.phase('anticipation');H.rig('guard',70,'out');T.sfx('acx.sword.grip')});
  tl.at(310,'weapon','올려 베기',()=>{T.phase('release');H.rigSpring('upswing',{k:720,z:.42});trail(H,170,{color:0xdff2ff});T.sfx('cp.whoosh.m');T.sfx('acx.sword.slice');
   smear(H,{a0:1.1,a1:-1.9,r:.6,ms:200,w:wk?16:26,up:.5});const q=K.G(t);ACX.fb('slash.15',{x:q.c.x,y:q.foot.y-q.h*.5,size:q.h*(wk?1.2:1.6),rot:-.9,ms:240,layer:'impact'})});
  tl.hit(360,T.res.hits,{strength:wk?'light':'normal',hs:wk?30:50,react:'push',fx:(q)=>K.impact(q.c.x,q.foot.y-q.h*.55,{size:q.h*.42,color:0xe6f6ff,dir:-1.2,spread:1.4})},'올려 베기 명중');
  tl.at(400,'weapon','칼끝 반짝',()=>{const p=K.tip(H);ACX.light({x:p.x,y:p.y,r:K.G(H).h*.16,color:WHITE,ms:160,s0:.3,s1:1.3})});
  tl.at(430,'pose','칼 거두기',()=>{T.phase('hit_reaction');H.rig('raise',150,'out')})}
 else{/* 찌르기: 뒤로 당김 → 앞으로 찌름(속도선) → 뽑기 */
  tl.at(235,'pose','뒤로 당김',()=>{T.phase('anticipation');H.rig('charge',80,'out');T.sfx('acx.sword.grip')});
  tl.at(315,'weapon','찌르기',()=>{T.phase('release');H.rig('lunge',60,'out');const hg=K.G(H),q=K.G(t);T.sfx('cp.whoosh.m');
   K.speedLines(q.c.x-q.w*.3,q.foot.y-q.h*.55,0,{n:wk?6:10,jx:q.w*.4,jy:q.h*.18});ACX.light({x:q.c.x-q.w*.2,y:q.foot.y-q.h*.55,r:q.h*.35,color:BLUE,ms:180,s0:.4,s1:1.2})});
  tl.hit(355,T.res.hits,{strength:wk?'light':'normal',hs:wk?30:54,react:'push',fx:(q)=>K.impact(q.c.x-q.w*.15,q.foot.y-q.h*.55,{size:q.h*.5,color:0xe6f6ff,dir:0,spread:.8})},'찌르기 명중');
  tl.at(430,'pose','칼 뽑기',()=>{T.phase('hit_reaction');H.rig('follow',140,'out')})}
 tl.at(560,'pose','복귀',async()=>{await K.back(T,280,{h:30})},{dur:290});
 tl.tail(820)}});
/* ---------- 초필살기: 검사 전용 시네마틱 (기존 공통 틀 대신) ---------- */
const PRE=['v33b.fx.sword.knight','v33b.fx.sword.pillar','v33b.fx.sword.bigslash','v33b.cut.sword.super','v33b.cut.sword.ult'];
/* 컷인 그림(DOM)도 전투 시작 때 미리 풀어 둠: 첫 필살기에서 그림 풀기로 0.5초 멈추던 문제 (에뮬레이터 측정) */
V._dec=V._dec||{};const decodeCuts=()=>['v33b.cut.sword.ult','v33b.cut.sword.super'].forEach(k=>{if(V._dec[k]||!g.DR.has(k))return;const im=new Image();im.src=g.DR.art(k);V._dec[k]=im;if(im.decode)im.decode().catch(()=>{})});
V.preload=()=>(decodeCuts(),Promise.all(PRE.filter(k=>CP.ART&&CP.ART[k]).map(k=>{const u=CP.ART_BASE+CP.ART[k].f;if(!ACX.texCache.has(u))ACX.texCache.set(u,g.PIXI.Assets.load(u).catch(()=>null));return ACX.texCache.get(u)})));
ACX.def('lab_super_sword',{tier:'super',build(T,tl){const H=T.hero,t=T.primary;const all=K.tgts(T);let hg,kn,pil=[];
 tl.at(0,'cutin','초필살 컷인(전용 그림)',async()=>{H.acting=true;T.phase('cut_in');K.ultDim(T,true,260);T.sfx('acx.ult.prep');T.sfx('cp.cutin');
  await wideCut(T,{img:g.DR.has('v33b.cut.sword.super')?'v33b.cut.sword.super':'cp.cut.sword.super',name:T.skill.n||'초필살기',tag:'초필살기',cls:'super sword',ms:1150})},{dur:1150});
 tl.at(1180,'pose','칼을 하늘로',()=>{T.phase('anticipation');H.rig('raise',220,'io');hg=K.G(H);T.sfx('cp.charge');ACX.ambient(0xffcf70,.4,400);ACX.focus(hg.c.x+hg.w*.8,hg.c.y-hg.h*.1,1.06,500,'io')});
 tl.at(1300,'charge','하늘빛 기둥',()=>{T.phase('charge');const p=K.tip(H);
  pil.push(K.img('v33b.fx.sword.pillar',{x:hg.c.x,y:hg.foot.y,ay:1,size:hg.h*3.4,ms:1500,s0:.9,s1:1.02,fadeIn:.12,fadeAt:.7,layer:'backP',alpha:.9}));
  for(const a of all){const q=K.G(a);pil.push(K.img('v33b.fx.sword.pillar',{x:q.c.x,y:q.foot.y,ay:1,size:q.h*3,ms:1300,s0:.7,s1:1,fadeIn:.2,fadeAt:.75,layer:'backP',alpha:.55}))}
  K.gather(()=>K.tip(H),{color:GOLD,n:34,r:hg.h*1.3,ms:700,glow:hg.h*.4});ACX.light({x:p.x,y:p.y,r:hg.h*.4,color:WHITE,ms:700,s0:.3,s1:1.4})},{dur:600});
 tl.at(1750,'summon','황금 기사 형상',()=>{T.phase('summon');T.sfx('acx.flash.burst');const x=hg.c.x+hg.w*.35,y=hg.foot.y+hg.h*.05;
  kn=K.img('v33b.fx.sword.knight',{x,y,ay:1,size:hg.h*2.15,ms:1350,s0:.86,s1:1.0,fadeIn:.18,fadeAt:.72,layer:'backP',alpha:.95});
  ACX.ring({x:hg.foot.x,y:hg.foot.y,r:hg.w*1.6,r0:hg.w*.3,sy:.28,color:GOLD,w:6,ms:700,layer:'ground'});
  P.burst({x:hg.c.x,y:hg.foot.y-hg.h*.6,n:30,texs:['spark','dot'],color:GOLD,sp:[40,160],life:[700,1100],size:[4,10],jx:hg.w*.8,jy:hg.h*.7,grav:-80,wob:30,flick:1,layer:'back'})},{dur:500});
 tl.at(2300,'release','거대 일섬',()=>{T.phase('release');H.rigSpring('smash',{k:640,z:.42});T.sfx('cp.whoosh.l');T.sfx('cp.sword.flash');ACX.punch(1.4,0,0);
  const q=K.G(t);K.img('v33b.fx.sword.bigslash',{x:(hg.c.x+q.c.x)/2+q.w*.3,y:q.foot.y-q.h*.6,size:Math.max(q.h*3.2,Math.abs(q.c.x-hg.c.x)*1.6),ms:520,s0:.75,s1:1.08,rot:.25,fadeIn:.05,fadeAt:.5,layer:'frontP'});
  ACX.flash(WHITE,.6,180)},{dur:200});
 tl.hit(2420,T.res.hits,{strength:'ult',react:'knock',sfx:'cp.hit.ult',dark:.6},'황금 일섬 명중');
 tl.at(2420,'impact','빛 폭발·충격파',()=>{T.phase('impact');T.sfx('acx.low.quake');K.ultDim(T,false,300);
  for(const a of all){const q=K.G(a);const y=q.foot.y-q.h*.5;ACX.light({x:q.c.x,y,r:q.h*1.6,color:GOLD,ms:520,s0:.4,s1:1.4});ACX.shock({x:q.c.x,y,r:q.h*1.8,amp:18,ms:560,sy:.8});
   ACX.ring({x:q.c.x,y:q.foot.y,r:q.w*1.5,r0:q.w*.2,sy:.3,color:GOLD,w:8,ms:600,layer:'ground'});
   P.burst({x:q.c.x,y,n:30,tex:'streak',color:0xfff0c0,sp:[400,1000],life:[220,420],size:[20,40],ang:true,stretch:2.4,drag:3})}},{dur:300});
 tl.at(2900,'linger','빛 비',()=>{T.phase('aftermath');T.sfx('acx.sword.ring');for(const a of all.concat([H])){const q=K.G(a);
  P.burst({x:q.c.x,y:q.foot.y-q.h*1.3,n:22,texs:['spark','dot'],color:0xffe7a0,sp:[20,60],life:[900,1400],size:[4,9],jx:q.w*.8,jy:q.h*.2,grav:160,wob:20,flick:1})}},{dur:500});
 tl.at(3350,'pose','승리 자세',()=>{T.phase('recovery');ACX.ambient(0,0,500);ACX.camReset(400);H.rig('win',200,'out');T.sfx('cp.ult.finish')});
 tl.at(3750,'pose','대기 복귀',()=>{H.rig('idle',220,'io')});
 tl.tail(4000)}});
/* ---------- 보스 등장: 이름·칭호 화면 + 기존 종족 등장 동작 (V3 몬스터 id 에도 연결) ----------
   칭호는 기존 이야기 문장에 있는 말만 쓴다 (예: CH02 '고블린 대장 그릭톨'). 없으면 칭호 없이 이름만. */
V.BOSS_TITLE={};/* 칭호는 원본 자료에 있을 때만 (지금은 없음 → 이름만) */
function titleCard(T,m,code){if(CP.clock.skipping)return W(0);const st=T.stage;const d=document.createElement('div');d.className='v33b-boss';const look=g.V3&&g.V3.MON_LOOK?g.V3.MON_LOOK[code]:'';
 const nm=(m.el&&m.el.getAttribute('aria-label')||'').replace(/ 공격 대상으로 고르기$/,'');
 d.innerHTML=`<div class="bk"></div><img class="bp" src="${g.DR.art(look?'mon.'+look:m.key)}" alt=""><div class="tx">${V.BOSS_TITLE[code]?`<small>${V.BOSS_TITLE[code]}</small>`:''}<b>${nm}</b><i>BOSS</i></div>`;st.appendChild(d);
 requestAnimationFrame(()=>d.classList.add('on'));T.sfx&&T.sfx('boss.intro');return W(CP.opts.rm?700:1500).then(()=>{d.classList.add('off');setTimeout(()=>d.remove(),300)})}
V.titleCard=titleCard;
V.regBoss=()=>{const E=g.BP2&&g.BP2.EP1V2;if(!E||!E.CODE||!g.V3||!g.V3.MON_LOOK)return;try{for(const [code,id] of Object.entries(E.CODE)){const look=g.V3.MON_LOOK[code];const full=(E.MASTER_PFX||'')+id;const base=CP.MON_SCRIPTS['intro_'+look];
 if(base&&!CP.MON_SCRIPTS['intro_'+full])CP.MON_SCRIPTS['intro_'+full]=async(T,m)=>{await titleCard(T,m,code);await base(T,m)}}}catch(e){console.warn('[v33b] boss intro',e)}};V.regBoss();
/* ---------- 등급별 무기 빛 (장착 무기 등급 → 칼날에 빛·입자) ---------- */
V.GRADE_COL={common:null,uncommon:0xd8e6f0,rare:0x7fc4ff,epic:0xc58bff,legendary:0xffc94a,mythic:0xfff4ff};
V.weaponGrade=()=>{try{if(Q.get('wg'))return Q.get('wg');const d=g.V3&&g.V3.read&&g.V3.read();const it=d&&g.BP2.EQUIP&&g.BP2.EQUIP.itemAt(d,'weapon');return (it&&it.grade)||'common'}catch(e){return 'common'}};
/* 영웅 몸(변형 메시)과 같은 꼭짓점으로 칼날 마스크를 겹쳐 그린다 → 모든 자세·흔들림·피격 변형과 자동으로 맞음 */
const BL=()=>g.V33B_BLADE||{};
V.bladeUpdate=(v,a,dt,rigOn)=>{const PIXI=g.PIXI;if(v._wg===undefined){v._wg=V.weaponGrade();v._wgT=0}
 const col=V.GRADE_COL[v._wg];const pts=BL()[a.key];
 if(!col||rigOn||!pts||!v.mesh.visible||!v.geom){if(v.blade)v.blade.visible=false;return}
 if(!v.blade){v.blade=ACX.DeformMesh();v.blade.blendMode='normal';v.body.addChild(v.blade)}
 const url='../game/lab/art/v33b/blade/'+a.key+'.webp';const t=PIXI.Assets.get(url);if(!t){if(v._bl!==url){v._bl=url;PIXI.Assets.load(url).catch(()=>{})}v.blade.visible=false;return}
 if(v.blade.texture!==t)v.blade.texture=t;v.blade.vertices=v.mesh.vertices;v.blade.visible=true;v.blade.tint=v._wg==='mythic'?[0xffb3f0,0x9fd8ff,0xfff2a0][Math.floor(CP.clock.t/400)%3]:col;
 const tt=CP.clock.t/1000;const base={uncommon:.3,rare:.5,epic:.58,legendary:.62,mythic:.6}[v._wg]||.3;v.blade.alpha=base*(.8+.2*Math.sin(tt*4.2))*v.root.alpha;
 /* 입자: 희귀 이상, 칼날 위 무작위 점에서 */
 const rate={rare:5,epic:10,legendary:16,mythic:24}[v._wg]||0;if(!rate||CP.clock.skipping||!ACX.opts.particles||CP.opts.q==='low')return;v._wgT+=dt;const every=1000/rate;
 while(v._wgT>every){v._wgT-=every;const p=pts[(Math.random()*pts.length)|0];const lx=v.geom.L+p[0]*v.geom.w,ly=v.geom.T+p[1]*v.geom.h;try{const gp=v.body.toGlobal({x:lx,y:ly});const wp=ACX.wld.toLocal(gp);
  P.burst({x:wp.x,y:wp.y,n:1,texs:['spark','dot'],color:v._wg==='mythic'?[0xffd6f6,0xbfe8ff,0xfff2b0][(Math.random()*3)|0]:col,sp:[10,40],life:[380,700],size:[3,v._wg==='legendary'||v._wg==='mythic'?8:6],grav:-60,wob:18,flick:1,layer:'frontP'})}catch(e){}}};
})(window);
