/* D-47 검사 · D-52 검사 스킬 타임라인 (관절 리그 자세 + 무기 끝 실제 궤적 + 다층 이펙트)
   피해·대상·횟수: T.res.hits 그대로. 아래 시각(ms)은 "언제 보여 줄지"만 정한다. */
(function(g){
'use strict';
const CP=g.CP,ACX=g.ACX,K=ACX.K,P=ACX.P;const W=CP.wait;
const BLUE=0x9fd8ff,STEEL=0xd6f0ff,GOLD=0xffe08a,WHITE=0xffffff;
/* 직선 섬광: 머리가 빠르게 지나가고 굵어졌다 가늘게 사라짐 */
function flashLine(o){if(!ACX.active||CP.clock.skipping)return null;const glow=ACX.Ribbon(o.layer||'trail',{color:o.color||BLUE,n:12}),core=ACX.Ribbon(o.layer||'trail',{color:WHITE,n:12});
 return ACX.addFx({obj:glow,ms:o.ms||600,upd:k=>{const t=k*(o.ms||600);const gk=Math.min(1,t/(o.grow||80));const hold=o.hold||200;const fade=t<(o.grow||80)+hold?1:Math.max(0,1-(t-(o.grow||80)-hold)/((o.ms||600)-(o.grow||80)-hold));
   const x1=o.x0+(o.x1-o.x0)*gk,y1=o.y0+(o.y1-o.y0)*gk;const w=(o.w||14)*(t<(o.grow||80)?1:(.35+.65*fade));
   const pts=[{x:o.x0,y:o.y0,w:w*.2},{x:(o.x0+x1)/2,y:(o.y0+y1)/2,w},{x:x1,y:y1,w:w*.6}];glow.setPts(pts.map(p=>({x:p.x,y:p.y,w:p.w*2.4})));core.setPts(pts.map(p=>({x:p.x,y:p.y,w:p.w*.6})));glow.alpha=core.alpha=fade},done:()=>core.destroy()})}
ACX.flashLine=flashLine;
/* 큰 X 베기 (두 획, 약간 시차) */
function crossSlash(x,y,r,o){o=o||{};ACX.slashArc({x,y,r,a0:-2.4,a1:-.5,rot:.35,sy:.32,ms:o.ms||300,w:o.w||30,color:o.color||BLUE});
 CP.wait(o.gap||70).then(()=>ACX.slashArc({x,y,r,a0:-.7,a1:-2.6,rot:-.35,sy:.32,ms:o.ms||300,w:o.w||30,color:o.color||BLUE}))}
/* ================= 필살기: 섬광일섬 (sword_flash) =================
   준비 자세(발도) → 기운 집결(바람이 칼집으로) → 칼끝 반짝 → 순간이동 일섬(잔상·속도선) → 등 돌린 정적 → 칼 집어넣는 "딸깍" → 지연 폭발(X·충격파·임팩트 프레임) → 잔광 → 복귀 */
ACX.def('sword_flash',{tier:'ult',build(T,tl){const H=T.hero,t=T.primary;const all=K.tgts(T);
 if(K.weak(T))return ACX.SKILLS.sword_slash.build(T,tl);
 let hg,tg,behind;
 tl.at(0,'cutin','필살 준비·컷인',async()=>{H.acting=true;K.ultDim(T,true,260);T.sfx('acx.ult.prep');H.rig('ready',160);T.phase('cut_in');T.sfx('cp.cutin');await CP.cutin(T,{img:'cp.cut.sword.ult',name:T.skill.n,cls:'sword'})},{dur:620});
 tl.at(640,'pose','발도 자세',()=>{T.phase('anticipation');H.rig('iai',300,'io');T.sfx('acx.sword.grip');hg=K.G(H);ACX.focus(hg.c.x+hg.w*.6,hg.c.y,1.14,420,'io');ACX.ambient(0x6fa8ff,.35,300)});
 tl.at(720,'charge','기운 집결(바람·빛)',()=>{T.phase('charge');T.sfx('acx.flash.silence');const get=()=>K.handF(H);K.gather(get,{color:BLUE,n:30,r:hg.h*1.2,ms:560,glow:hg.h*.35});
  K.arcRing({x:hg.foot.x,y:hg.foot.y,r:hg.w*.9,sy:.28,color:BLUE,ms:900,w:3,layer:'ground'});
  for(let i=0;i<3;i++)CP.wait(i*150).then(()=>P.burst({x:hg.c.x+hg.w*2.2,y:hg.c.y,n:8,tex:'streak',color:STEEL,alpha:.6,dir:Math.PI,spread:.25,sp:[500,800],life:[260,420],size:[22,40],ang:true,stretch:2,jy:hg.h*.4,layer:'back'}))},{dur:560});
 tl.at(1200,'weapon','칼끝 반짝',()=>{const p=K.tip(H);ACX.light({x:p.x,y:p.y,r:hg.h*.22,color:WHITE,ms:180,s0:.3,s1:1.4});K.img('cp.fx.impact.star',{x:p.x,y:p.y,size:hg.h*.3,ms:200,s0:.3,s1:1.2,rot:.4});T.sfx('cp.sword.draw')});
 tl.at(1280,'move','순간이동 일섬',()=>{T.phase('release');tg=K.G(t);hg=K.G(H);ACX.ghost(H,{color:0xbfe4ff,alpha:.75,ms:420});
  behind={dx:tg.box.x1+hg.w*.42-hg.foot.x,dy:tg.foot.y-hg.foot.y};const y=tg.foot.y-tg.h*.5;
  flashLine({x0:hg.c.x-hg.w*.4,y0:y,x1:tg.box.x1+hg.w*1.1,y1:y,w:18,ms:900,grow:70,hold:420,color:0xbfe8ff});
  K.speedLines((hg.c.x+tg.c.x)/2,y,0,{n:22,jx:(tg.c.x-hg.c.x)*.5,jy:hg.h*.35});ACX.fb('ult.sword.07',{x:(hg.c.x+tg.c.x)/2,y,size:Math.abs(tg.c.x-hg.c.x)*1.6,sy:.5,ms:420,layer:'frontP',alpha:.8});
  H.alpha=0;T.sfx('acx.move.blink');T.sfx('cp.sword.flash');ACX.punch(1.2,0,0);});
 tl.at(1340,'move','등 뒤 착지',()=>{T.phase('approach');H.x=behind.dx;H.y=behind.dy;H.alpha=1;H.facing='right';H.el.style.zIndex=(parseInt(t.el.style.zIndex)||80)+1;if(H.view)H.view.root.zIndex=(parseInt(t.el.style.zIndex)||80)+1;
  if(H.view&&H.view.rig&&!H.view.rigOff){H.view.useRig=true;H.view.rig.set('lunge');H.rigSpring('flashEnd',{k:340,z:.5})}else if(H.view&&H.view.rigOff){H.rig('lunge',0);H.rigSpring('flashEnd',{ms:0})}const f=K.G(H);K.dust(f.foot.x,f.foot.y,{n:8,dir:-2.8,spread:.9});
  ACX.focus((tg.c.x+f.c.x)/2,tg.c.y,1.1,300,'out');ACX.ghost(H,{color:0xbfe4ff,alpha:.4,ms:300})});
 tl.at(1360,'linger','정적(아직 아무 일도 없는 듯)',()=>{P.burst({x:tg.c.x,y:tg.foot.y-tg.h*.5,n:10,tex:'ash',color:STEEL,alpha:.6,sp:[10,40],life:[600,900],size:[4,8],jx:tg.w*.5,jy:6,grav:-10,drag:.6})},{dur:300});
 tl.at(1560,'pose','칼 집어넣기',()=>{H.rig('sheathe',200,'io');T.sfx('acx.sword.sheathe')});
 tl.hit(1760,T.res.hits,{strength:'ult',react:'knock',sfx:'cp.hit.ult',dark:.7},'지연 폭발(X 베기)');
 tl.at(1760,'fx','X 섬광·충격파',()=>{T.phase('impact');ACX.focus(tg.c.x,tg.c.y,1.16,90,'out');ACX.flash(WHITE,.55,160);ACX.ambient(0,0,200);K.ultDim(T,false,260);T.sfx('acx.flash.burst');T.sfx('acx.low.quake');
  for(const a of all){const q=K.G(a);const y=q.foot.y-q.h*.5;crossSlash(q.c.x,y,q.h*.75,{w:34,color:0xbfe8ff});ACX.light({x:q.c.x,y,r:q.h*1.3,color:0xdff2ff,ms:420,s0:.4,s1:1.3});
   ACX.shock({x:q.c.x,y,r:q.h*1.6,amp:16,ms:520,sy:.8});ACX.fb('ult.sword.01',{x:q.c.x,y,size:q.h*2.6,ms:520,layer:'impact'});ACX.fb('ult.sword.04',{x:q.c.x,y:q.foot.y,size:q.h*2.4,sy:.4,ms:640,layer:'ground'});ACX.fb('ult.sword.08',{x:q.c.x,y,size:q.h*2,ms:700,layer:'frontP'});ACX.ring({x:q.c.x,y:q.foot.y,r:q.w*1.2,r0:q.w*.2,sy:.3,color:BLUE,w:6,ms:420,layer:'ground'});
   P.burst({x:q.c.x,y,n:26,tex:'streak',color:0xe8f6ff,dir:0,spread:.6,sp:[500,1100],life:[200,360],size:[20,40],ang:true,stretch:2.4,drag:3});
   P.burst({x:q.c.x,y,n:14,tex:'shard',color:0xcfeaff,sp:[200,500],life:[300,600],size:[8,16],grav:600,spin:12})}});
 tl.at(2080,'linger','잔광·칼날 울림',()=>{T.phase('aftermath');T.sfx('acx.sword.ring');for(const a of all){const q=K.G(a);P.burst({x:q.c.x,y:q.foot.y-q.h*.5,n:16,texs:['spark','dot'],color:0xdff2ff,sp:[20,80],life:[700,1200],size:[4,9],jx:q.w*.4,jy:q.h*.3,grav:-40,wob:30,flick:1})}},{dur:400});
 tl.at(2300,'pose','복귀',async()=>{T.phase('recovery');ACX.camReset(320);H.facing='left';await K.back(T,440,{hop:false});H.facing='right'},{dur:460});
 tl.tail(2800)}});
/* 무기 끝 궤적(실제 리그 칼끝) */
const trail=(H,ms,o)=>{const tr=ACX.weaponTrail(()=>K.tip(H),Object.assign({color:0xcfeaff,w:30,life:120},o||{}));CP.wait(ms).then(()=>tr.stop());return tr};
/* 휘두름 스미어(가운데 굵은 호) — 영웅 가슴 앞, 바라보는 방향 기준 */
function smear(H,o){const g0=K.G(H);const d=H.facing==='left'?-1:1;const cx=g0.c.x+d*g0.w*(o.fwd==null?.35:o.fwd),cy=g0.foot.y-g0.h*(o.up==null?.55:o.up);
 let a0=o.a0,a1=o.a1;if(d<0){a0=Math.PI-a0;a1=Math.PI-a1}return ACX.slashArc({x:cx,y:cy,r:g0.h*(o.r||.6),a0,a1,sy:o.sy||.75,rot:o.rot||0,ms:o.ms||240,w:o.w||22,color:o.color||0xbfe4ff})}
/* 땅 갈라짐: 지그재그 선이 앞으로 자라며 빛남 */
function crack(x0,y0,x1,y1,ms,o){if(!ACX.active||CP.clock.skipping)return;o=o||{};const PIXI=g.PIXI;const gph=new PIXI.Graphics();ACX.L.ground.addChild(gph);const n=Math.max(6,Math.round(Math.hypot(x1-x0,y1-y0)/22));const pts=[];
 for(let i=0;i<=n;i++){const t=i/n;pts.push([x0+(x1-x0)*t+(i&&i<n?ACX.rr(-6,6):0),y0+(y1-y0)*t+(i&&i<n?ACX.rr(-7,7):0)])}
 const life=o.life||1200;ACX.addFx({obj:gph,ms:ms+life,upd:(k,dt)=>{const t=k*(ms+life);const grow=Math.min(1,t/ms);const fade=t<ms+life*.5?1:1-(t-ms-life*.5)/(life*.5);const m=Math.max(1,Math.round(grow*n));gph.clear();
  for(const [w,c,a] of [[12,o.glow||0xff9a3a,.28],[6,o.glow||0xffb35a,.55],[2.5,0x2a1608,.9]]){gph.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<=m;i++)gph.lineTo(pts[i][0],pts[i][1]);gph.stroke({width:w,color:c,alpha:a*fade,cap:'round',join:'round'})}}})}
/* 근접 공통: 달려가 → 휘두르고 → 돌아옴 */
async function dashIn(T,H,t,ms){const to=K.meleeTo(T,t);T.sfx('acx.move.dash');await K.run(T,H,to,ms,{hz:11})}
/* ================= 보조: 기본 검 베기 (sword_slash) =================
   달려들기 → 뒤로 젖혀 들기(예비 동작) → 대각 내려 베기(칼끝 궤적+스미어) → 팔로스루 → 뒤로 뛰어 복귀 */
ACX.def('sword_slash',{tier:'sub',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);
 tl.at(0,'move','달려들기',async()=>{H.acting=true;T.phase('approach');await dashIn(T,H,t,wk?240:300)},{dur:300});
 tl.at(310,'pose','칼 들어 올림(예비)',()=>{T.phase('anticipation');H.rig('windup',wk?90:120,'out');T.sfx('acx.sword.grip')});
 tl.at(440,'weapon','내려 베기',()=>{T.phase('release');H.rigSpring('slash',{k:620,z:.42});trail(H,200);T.sfx('cp.whoosh.m');T.sfx('acx.sword.slice');
  smear(H,{a0:-2.0,a1:.75,r:.62,ms:230,w:wk?16:24});const q=K.G(t);ACX.fb('slash.03',{x:q.c.x-q.w*.1,y:q.foot.y-q.h*.55,size:q.h*(wk?1.3:1.75),rot:.5,ms:260,layer:'impact'});ACX.fb('slash.15',{x:q.c.x,y:q.foot.y-q.h*.5,size:q.h*1.3,rot:2.2,ms:240,layer:'impact',alpha:.7})});
 tl.hit(500,T.res.hits,{strength:wk?'light':'normal',hs:wk?30:48,fx:(q)=>K.impact(q.c.x-q.w*.05,q.foot.y-q.h*.5,{size:q.h*.45,color:0xd6f0ff,dir:.6,spread:1.6})},'베기 명중');
 tl.at(560,'pose','팔로스루',()=>{T.phase('hit_reaction');H.rig('follow',180,'out')});
 tl.at(800,'pose','복귀',async()=>{await K.back(T,300,{h:34})},{dur:320});
 tl.tail(1160)}});
/* ================= 주력: 연속 베기 X (sword_x) =================
   달려들기 → 1타 대각 내려 베기 → 몸 회전 → 2타 올려 베기 → 대상에 X 자국이 남았다가 갈라지며 숫자 */
ACX.def('sword_x',{tier:'main',build(T,tl){const H=T.hero,t=T.primary;const wk=K.weak(T);const [h1,h2]=K.split(T.res.hits,2);let q;
 tl.at(0,'move','달려들기',async()=>{H.acting=true;T.phase('approach');await dashIn(T,H,t,280)},{dur:280});
 tl.at(290,'pose','1타 예비',()=>{T.phase('anticipation');H.rig('windup',100,'out');q=K.G(t)});
 tl.at(390,'weapon','1타 내려 베기',()=>{T.phase('release');H.rigSpring('slash',{k:700,z:.4});trail(H,180);T.sfx('cp.whoosh.m');T.sfx('acx.sword.slice');smear(H,{a0:-2.1,a1:.8,r:.62,ms:210,w:22})});
 tl.at(440,'hit','1타 접촉(반응만)',()=>{if(!h1.length){ACX.react(t,{kind:'light',dir:1});K.impact(q.c.x,q.foot.y-q.h*.55,{size:q.h*.32,color:0xd6f0ff,n:8,dir:.8,spread:1.2});T.sfx('cp.hit.light');CP.hitstop(30)}});
 if(h1.length)tl.hit(440,h1,{strength:'light',fx:(g0)=>K.impact(g0.c.x,g0.foot.y-g0.h*.55,{size:g0.h*.35,color:0xd6f0ff})},'1타');
 tl.at(520,'pose','2타 몸 비틀기',()=>{H.rig('upswing',90,'in');T.sfx('cp.whoosh.s')});
 tl.at(610,'weapon','2타 올려 베기',()=>{H.rigSpring('follow',{k:700,z:.4});trail(H,180,{color:0xffe7a0});T.sfx('cp.whoosh.l');T.sfx('acx.sword.slice');smear(H,{a0:1.9,a1:-.9,r:.62,ms:210,w:24,color:0xffe7a0})});
 tl.at(650,'fx','X 자국',()=>{const y=q.foot.y-q.h*.52;for(const [a,b,c] of [[-2.3,-.6,0xbfe4ff],[2.3,.6,0xffe7a0]])ACX.slashArc({x:q.c.x,y,r:q.h*.42,a0:a,a1:b,sy:.2,rot:a<0?.75:-.75,ms:520,w:18,color:c,len:1});T.sfx('cp.sword.cross');ACX.fb('slash.22',{x:q.c.x,y:q.foot.y-q.h*.52,size:q.h*1.7,rot:-.4,ms:280,layer:'impact'})});
 tl.hit(700,h2,{strength:wk?'light':'normal',hs:wk?34:66,fx:(g0)=>{K.impact(g0.c.x,g0.foot.y-g0.h*.52,{size:g0.h*.6,color:0xfff0c0});P.burst({x:g0.c.x,y:g0.foot.y-g0.h*.52,n:10,tex:'shard',color:0xe8f6ff,sp:[150,380],life:[260,520],size:[8,14],grav:500,spin:10})}},'2타 X 명중');
 tl.at(980,'pose','복귀',async()=>{await K.back(T,300,{h:36})},{dur:320});
 tl.tail(1330)}});
/* ================= 강화: 대지 가르기 (sword_earth) =================
   뛰어올라 칼을 높이 듦(기운) → 땅에 내려찍기 → 갈라짐이 땅을 타고 각 대상까지 → 대상 발밑 바위 솟음(거리 순서로 타격) */
ACX.def('sword_earth',{tier:'power',build(T,tl){const H=T.hero;const wk=K.weak(T);const by=K.byUid(T.res.hits);const hg=K.G(H);
 const sx=hg.foot.x+hg.w*.75,sy=hg.foot.y;const SP=1.5;/* 갈라짐 속도 px/ms */
 const list=[...by.keys()].map(u=>({u,a:T.mon(u)})).filter(o=>o.a).map(o=>{const q=K.G(o.a);return Object.assign(o,{q,d:Math.hypot(q.foot.x-sx,q.foot.y-sy)})}).sort((a,b)=>a.d-b.d);
 const SLAM=wk?420:600;
 tl.at(0,'pose','뛰어올라 칼 들기',async()=>{H.acting=true;T.phase('anticipation');H.rig('raise',220,'out');T.sfx('cp.whoosh.m');await CP.tween(H,{y:-hg.h*.22},220,'out')},{dur:220});
 if(!wk)tl.at(200,'charge','칼끝 대지 기운',()=>{T.phase('charge');T.sfx('cp.ki.gather');K.gather(()=>K.tip(H),{color:0xffb347,colors:[0xffb347,0xffe08a],n:24,r:hg.h*.9,ms:360,glow:hg.h*.3,texs:['rock','spark']})},{dur:360});
 tl.at(SLAM-90,'weapon','내려찍기',async()=>{T.phase('release');H.rigSpring('smash',{k:800,z:.45});trail(H,120,{color:0xffd08a,w:36});T.sfx('cp.whoosh.l');await CP.tween(H,{y:0},90,'in')},{dur:90});
 tl.at(SLAM,'fx','땅 충격',()=>{T.phase('impact');T.sfx('cp.sword.smash');T.sfx('acx.low.boom');ACX.shake(.42,{dir:Math.PI/2,freq:20,max:14});ACX.punch(0,1,0);CP.hitstop(60);
  ACX.ring({x:sx,y:sy,r:hg.w*1.4,r0:hg.w*.2,sy:.28,color:0xffb347,w:8,ms:420,layer:'ground'});ACX.fb('ground.wave.00',{x:sx,y:sy,size:hg.h*2.2,sy:.35,ms:420,layer:'ground',tint:0xffd8a0});ACX.fb('ground.crack.01',{x:sx+hg.h*.3,y:sy,size:hg.h*1.4,sy:.45,ms:700,layer:'ground'});ACX.fb('debris.00',{x:sx,y:sy-hg.h*.4,size:hg.h*1.2,ms:600,layer:'frontP'});K.dust(sx,sy,{n:14,spread:3,color:0xb59a74});
  P.burst({x:sx,y:sy-6,n:14,tex:'rock',blend:'normal',color:0x9c7b55,sp:[160,420],dir:-Math.PI/2,spread:1.4,life:[400,700],size:[8,16],grav:1400,spin:8,layer:'front'});
  for(const o of list)crack(sx,sy,o.q.foot.x-o.q.w*.1,o.q.foot.y,o.d/SP,{life:1100});T.sfx('cp.sword.crack')});
 for(const o of list){const at=SLAM+o.d/SP;const q=o.q;
  tl.at(at-30,'fx','바위 솟음',()=>{K.img('cp.fx.earth.rocks',{x:q.foot.x,y:q.foot.y,ay:.9,size:q.w*1.5,ms:620,s0:.4,s1:1,blend:'normal',layer:'impact',fadeAt:.7});
   P.burst({x:q.foot.x,y:q.foot.y-4,n:16,tex:'rock',blend:'normal',color:0xa88660,sp:[260,620],dir:-Math.PI/2,spread:.9,life:[500,800],size:[9,18],grav:1500,spin:10,jx:q.w*.3});K.dust(q.foot.x,q.foot.y,{n:10,spread:2.4});ACX.light({x:q.foot.x,y:q.foot.y-q.h*.3,r:q.h*.8,color:0xffa84a,ms:360})});
  tl.hit(at,by.get(o.u),{strength:wk?'normal':'strong',react:'knock',sfx:'cp.hit.heavy',fx:(g0)=>{K.impact(g0.c.x,g0.foot.y-g0.h*.35,{size:g0.h*.5,color:0xffc070,dir:-Math.PI/2,spread:1.2});T.sfx('acx.debris.rock')}},'바위 타격')}
 const last=SLAM+(list.length?list[list.length-1].d/SP:0);
 tl.at(SLAM+140,'pose','내려찍은 자세 유지 후 일어남',()=>{H.rig('ready',260,'io')});
 tl.at(last+300,'pose','대기',()=>{T.phase('recovery');H.rigSpring('idle',{k:180,z:.6})});
 tl.tail(last+620)}});
})(window);
