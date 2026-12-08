/* 두뇌 RPG 리뉴얼 (Phase 25) · 전투 화면 (몬스터 1~3마리)
   - 그리기는 기존 엔진을 그대로 쓴다: makeScene(파티클·카메라·품질 설정), drawHero(캐릭터 15레이어), drawMon(몬스터 그림·에셋),
     bgScene/grassFront(숲 배경), BPFX.SKILL(직업별 Phase 17 스킬 연출), BPFX.COUNTER(몬스터 공격 7종), BPFX.react(피격), BPSND(효과음).
   - 새로 바뀐 점: 몬스터 여러 마리 배치·각자 체력 막대(실제 체력), 광역 공격은 맞은 몬스터 모두 반응, 피해 숫자 표시, 결빙 표시.
   - 전투 결과는 rpg2/battle.js가 정한다. 여기서는 보여 주기만 한다. */
(function(root){
'use strict';
const BP2=root.BP2,D=BP2.DATA;
const INK='#2b2140';
function create(cv,o){const X=root.BPX,FX=root.BPFX;
 const nar=X.nar(),W=nar?640:960,H=nar?440:440,GY=H*.84,hs=nar?1.35:1.25;
 const n=o.mons.length,base=nar?1.3:1.42,ms=base*(n===1?1:n===2?.82:.68);
 const HX=W*(nar?.17:.2);
 const xs=n===1?[.72]:n===2?[.6,.84]:[.52,.7,.88];
 const He={dx:0,dy:0,act:'idle',k:0,flash:0,rot:0,alpha:1,ghosts:[]};
 const MO=o.mons.map((m,i)=>({m,uid:m.uid,art:Object.assign({sz:1},D.MONSTERS[m.id].art),MX:W*xs[i],
  st:{dx:0,dy:0,mode:'idle',k:0,flash:0,sq:0,rot:0,alpha:1,scale:1,block:0,surp:0,hide:true,roots:0},hpShow:m.hp}));
 const theme=o.boss?'boss':'forest';
 let sel=o.sel||null,heroHp=o.hero.hp,heroShow=o.hero.hp;
 const sc=X.makeScene(cv,W,H,(c,dt,sc)=>{
  X.bgScene(c,W,H,GY,sc.t,theme,sc.q,o.boss);
  if(Math.random()<dt*3*sc.q)sc.P({kind:'leaf',x:Math.random()*W,y:-10,vx:15+Math.random()*25,vy:35+Math.random()*30,r:4.5,rot:Math.random()*6,vr:(Math.random()-.5)*4,col:['#7cc46a','#a6dc8b','#ffb347','#e9a23b'][Math.floor(Math.random()*4)],max:9,fade:false});
  He.flash=Math.max(0,He.flash-dt);heroShow+=(heroHp-heroShow)*Math.min(1,dt*6);
  c.fillStyle='rgba(30,20,50,.28)';X.ell(c,HX+He.dx,GY+4,34*hs,8);c.fill();
  MO.forEach(M=>{const s=M.st;s.flash=Math.max(0,s.flash-dt);s.surp=Math.max(0,s.surp-dt);if(s.hide)return;X.ell(c,M.MX+s.dx,GY+4,46*ms*M.art.sz*s.scale,10);c.fillStyle=`rgba(30,20,50,${.28*s.alpha})`;c.fill()});
  if(He.ghosts.length){He.ghosts=He.ghosts.filter(gh=>(gh.a-=dt*2.4)>0)}
  c.save();c.translate(HX+He.dx,GY+He.dy);c.rotate(He.rot);c.scale(hs,hs);c.globalAlpha=He.alpha;
  if(He.flash>0&&Math.floor(He.flash*20)%2&&sc.Q.glow)c.filter='brightness(1.8) saturate(.3)';
  X.drawHero(c,{cls:o.hero.cls,eq:{},job:0,t:sc.t,act:He.act,k:He.k,look:{},low:heroHp>0&&heroHp<o.hero.maxHp*.3});c.filter='none';c.restore();
  MO.forEach(M=>{const s=M.st;if(s.hide)return;M.hpShow+=(M.m.hp-M.hpShow)*Math.min(1,dt*6);
   c.save();c.translate(M.MX+s.dx,GY+s.dy);c.rotate(s.rot);c.scale(ms*s.scale,ms*s.scale);c.globalAlpha=s.alpha;
   if(M.art.boss&&s.mode!=='dead'){const ag=c.createRadialGradient(0,-80,10,0,-80,140);ag.addColorStop(0,'#7cc44a55');ag.addColorStop(1,'#7cc44a00');c.fillStyle=ag;X.ell(c,0,-80,140+Math.sin(sc.t*4)*6,140);c.fill()}
   X.drawMon(c,M.art,{t:sc.t+M.MX,mode:s.mode,k:s.k,flash:s.flash,sq:s.sq+Math.sin(sc.t*3)*.02});c.restore();
   // 결빙: 얼음 막
   if(M.m.frozen>0&&!M.m.dead){const top=GY-M.art.box*ms*M.art.sz;c.save();c.globalAlpha=.45+Math.sin(sc.t*3)*.08;c.fillStyle='#bfefff';c.strokeStyle='#7bd0ff';c.lineWidth=3;
    c.beginPath();c.roundRect?c.roundRect(M.MX-M.art.box*ms*.42,top,M.art.box*ms*.84,GY-top,16):c.rect(M.MX-M.art.box*ms*.42,top,M.art.box*ms*.84,GY-top);c.fill();c.stroke();c.restore()}
  });
  X.grassFront(c,W,H,sc.t,theme);
 },(c,dt,sc)=>{
  // 플레이어 체력
  const bw=nar?200:230;c.fillStyle='rgba(255,255,255,.92)';c.lineWidth=3;c.strokeStyle=INK;rr(c,10,10,bw+20,56,14);c.fill();c.stroke();
  c.font='17px Jua, sans-serif';c.textAlign='left';c.fillStyle=INK;c.fillText(`${D.CLASSES[o.hero.cls].n} · 체력`,22,31);
  c.fillStyle='#efe6d6';rr(c,20,38,bw,18,9);c.fill();c.stroke();const k=Math.max(0,heroShow/o.hero.maxHp);c.fillStyle=k<.3?'#ff4040':'#e5484d';if(k>0){rr(c,22,40,(bw-4)*k,14,7);c.fill()}
  c.font='13px Jua, sans-serif';c.textAlign='center';c.fillStyle=INK;c.fillText(`${heroHp} / ${o.hero.maxHp}`,20+bw/2,52);
  // 몬스터마다: 이름·레벨·실제 체력 막대 (고른 대상은 화살표)
  MO.forEach(M=>{const s=M.st;if(s.hide&&!M.m.dead)return;if(M.m.dead&&s.alpha<=0)return;const top=Math.max(70,GY-M.art.box*ms*M.art.sz-70),w=nar?104:124,x=M.MX-w/2;
   c.globalAlpha=M.m.dead?Math.max(0,s.alpha):1;c.fillStyle=M.art.boss?'rgba(255,225,225,.95)':'rgba(255,255,255,.92)';c.strokeStyle=sel===M.uid?'#ffb800':INK;c.lineWidth=sel===M.uid?5:3;rr(c,x,top,w,46,12);c.fill();c.stroke();
   c.font=(nar?'13px':'15px')+' Jua, sans-serif';c.textAlign='center';c.fillStyle=M.art.boss?'#b3263a':INK;c.fillText(`Lv${D.MONSTERS[M.m.id].lv} ${D.MONSTERS[M.m.id].n}${M.m.frozen>0&&!M.m.dead?' ❄':''}`,M.MX,top+18);
   c.lineWidth=2.5;c.strokeStyle=INK;c.fillStyle='#efe6d6';rr(c,x+8,top+25,w-16,14,7);c.fill();c.stroke();const kk=Math.max(0,M.hpShow/M.m.maxHp);if(kk>0){c.fillStyle='#16a463';rr(c,x+10,top+27,(w-20)*kk,10,5);c.fill()}
   c.font='12px Jua, sans-serif';c.fillStyle=INK;c.fillText(`${Math.max(0,M.m.hp)} / ${M.m.maxHp}`,M.MX,top+36);
   if(sel===M.uid&&!M.m.dead){c.fillStyle='#ffb800';c.strokeStyle=INK;c.lineWidth=3;const ay=top-14+Math.sin(sc.t*6)*3;c.beginPath();c.moveTo(M.MX-12,ay-12);c.lineTo(M.MX+12,ay-12);c.lineTo(M.MX,ay+2);c.closePath();c.fill();c.stroke()}
   c.globalAlpha=1});
 });
 function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
 const T=sc.fxT,snd=(nm,op)=>{try{root.BPSND.play(nm,op)}catch(e){}};
 const byUid=u=>MO.find(M=>M.uid===u);
 const monC=M=>()=>({x:M.MX+M.st.dx-10,y:GY+M.st.dy-M.art.box*ms*M.art.sz*.5});
 const heroC=()=>({x:HX+He.dx+40*hs,y:GY+He.dy-70*hs});
 function react(M,h){const s=M.st,p=monC(M)();s.flash=.2;s.sq=-.1;if(s.mode==='idle'||s.mode==='atk')s.mode='hurt';
  sc.tween(240,k=>{s.dx=(14)*Math.sin(k*Math.PI);s.sq=-.1*(1-k)}).then(()=>{if(s.mode==='hurt')s.mode='idle'});
  if(h.miss){sc.T(p.x,p.y-40,'빗나감','#ffffff',24,.8);return}
  sc.T(p.x+(Math.random()-.5)*30,p.y-50-(h.shot||0)%3*14,(h.crit?'크리티컬! ':'')+'-'+h.dmg,h.crit?'#ffd84a':h.weak?'#c8c8c8':'#ffffff',h.crit?34:28,1);
  if(h.crit){T.starburst(p.x,p.y,{n:10,col:'#ffd84a',sp:240});sc.doShake(10)}else sc.doShake(4)}
 /* 스킬 연출: 기존 Phase 17 연출(BPFX.SKILL)을 주 대상에게, 맞는 순간 맞은 몬스터 모두 반응 */
 function ctxFor(skill,M,onHit){const def=(FX.SKILL[o.hero.cls]||FX.SKILL.sword)[skill.fx.d-1],f=1;
  const x={sc,T,He,Mo:M.st,m:Object.assign({},M.art,{box:M.art.box}),W,H,GY,MX:M.MX,HX,hs,ms,f,v:skill.fx.d,def,s:skill.fx.s||1,unit:1,ucol:'#ffffff',tier:0,jc:D.CLASSES[o.hero.cls].col,col:def.col,glow:def.col,
   reach:M.MX-HX-140*ms*M.art.sz,snd,mon:monC(M),hero:heroC,tw:(t,fn)=>sc.tween(t*f,fn),wait:t=>sc.wait(t*f),
   heroAt:()=>({x:HX+He.dx,y:GY+He.dy-60*hs}),feet:()=>({x:HX+He.dx,y:GY+4}),hand:()=>({x:HX+He.dx+40*hs,y:GY+He.dy-70*hs}),
   staff:()=>({x:HX+He.dx+44*hs,y:GY+He.dy-118*hs}),bow:()=>({x:HX+He.dx+52*hs,y:GY+He.dy-66*hs}),
   zoom:(z,cx,cy)=>{if(sc.Q.q>=.6)sc.zoom(z,cx,cy,220)},zoomBack:()=>sc.camReset(300),dark:(v2,t)=>{const d0=sc.dark;return sc.tween(t||250,k=>{sc.dark=d0+(v2-d0)*k})},
   trail:(bx,by,col)=>{sc.P({x:bx,y:by,vx:(Math.random()-.5)*30,vy:(Math.random()-.5)*30,r:4*x.s,grow:-3,col:col||x.col,max:.3})},
   hits:0,hit:()=>{if(x.hits++)return;try{onHit()}catch(e){FX.err(e)}}};return {x,def}}
 const resetHero=()=>{He.act=heroHp>0?'idle':'down';He.k=0;He.rot=0;He.alpha=1;He.dx=0;He.dy=0};
 const api={sc,MO,
  setSel(u){sel=u},
  pickAt(px){// 캔버스 가로 위치(0~1) → 가장 가까운 살아 있는 몬스터
   let best=null,bd=1e9;MO.forEach(M=>{if(M.m.dead)return;const d=Math.abs(M.MX/W-px);if(d<bd){bd=d;best=M}});return best&&best.uid},
  async enter(){try{root.BPSND.bgm(true,!!o.boss)}catch(e){}
   for(const M of MO){const s=M.st;s.hide=false;s.dy=-H;sc.tween(520,k=>{s.dy=-H*(1-k*k)}).then(()=>{s.dy=0;s.sq=.25;sc.tween(300,k=>{s.sq=.25*(1-k)});sc.doShake(7);T.smoke(M.MX,GY,{n:6,col:'rgba(220,200,160,.7)'});snd('hit',{pitch:.6})});await sc.wait(160)}
   await sc.wait(500);sc.banner={txt:o.boss?'고블린 킹 등장!':`몬스터 ${n}마리!`,col:'#ffcf4a',size:nar?40:50,life:0,max:1.3,y:H*.32};await sc.wait(700)},
  /* 공격: res(전투 엔진 결과)에 따라 연출 */
  async attack(skill,res){const tgt=res.hits.length?byUid(res.hits[0].uid):MO.find(M=>!M.m.dead&&M.uid===sel)||MO.find(M=>!M.m.dead);
   sc.T(HX+20,GY-190*hs,skill.n,'#ffffff',nar?22:24,.9);
   if(res.outcome==='fail'){He.act='atk';await sc.tween(260,k=>{He.k=k});snd('block');sc.T(HX+60,GY-150*hs,'앗, 실패!','#ffd0d0',30,1.1);await sc.wait(500);resetHero();return}
   const hitUids=[...new Set(res.hits.map(h=>h.uid))].map(byUid);
   const main=res.aoe?hitUids[Math.floor(hitUids.length/2)]||tgt:tgt;
   const many=res.hits.length>hitUids.length;   // 다단: 화살마다 반응
   const {x,def}=ctxFor(skill,main,()=>{const p=monC(main)();T.image(`fx.${o.hero.cls}.${skill.fx.d}`,p.x,p.y,{size:170*(skill.fx.s||1),dur:.45});
    if(many){res.hits.forEach((h,i)=>{sc.wait(i*90).then(()=>{const M=byUid(h.uid);if(M)react(M,h);if(!h.miss)snd('arrow',{vol:.4})})})}
    else res.hits.forEach(h=>{const M=byUid(h.uid);if(M){react(M,h);if(M!==main){const q=monC(M)();T.burst(q.x,q.y,{n:12,col:[def.col,'#fff'],sp:240})}}})});
   if(res.outcome==='weak'){x.s=.5}
   await FX.safe(()=>def.run(x),def.ms*3+800);if(!x.hits)x.hit();if(many)await sc.wait(res.hits.length*90+200);
   res.status.forEach(s=>{if(s.applied){const M=byUid(s.uid);if(M){const p=monC(M)();T.sparks(p.x,p.y,{n:14,col:'#bfefff'});sc.T(p.x,p.y-90,'꽁꽁 얼었다!','#bfefff',28,1.2)}}});
   resetHero();await sc.wait(350)},
  async die(uid){const M=byUid(uid);if(!M)return;const s=M.st;s.mode='dead';s.flash=.5;await sc.wait(200);const p=monC(M)();
   for(let i=0;i<26;i++){const a=Math.random()*7,v=60+Math.random()*220;sc.P({x:p.x,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-50,g:-20,r:3+Math.random()*4,col:i%2?'#ffcf4a':'#fff6a0',max:1.1,kind:i%4?'dot':'star'})}
   snd('star');await sc.tween(500,k=>{s.alpha=1-k;s.scale=1+k*.25;s.rot=k*.4});s.hide=true},
  async reward(uid,rw){const M=byUid(uid);const p=M?monC(M)():{x:W*.7,y:H*.5};
   for(let i=0;i<8;i++)sc.P({x:p.x,y:p.y,vx:(Math.random()-.5)*200,vy:-200-Math.random()*150,g:500,r:8,col:'#ffcf4a',max:1.2,kind:'coin',vr:12,fade:false});
   sc.T(p.x,p.y-120,`+${rw.gold} 골드`,'#ffcf4a',32,1.5);snd('coin');await sc.wait(250);sc.T(p.x,p.y-80,`+${rw.exp} 경험치`,'#7bd0ff',26,1.5);
   if(rw.drop){await sc.wait(250);sc.T(p.x,p.y-160,'🎁 장비 상자!','#ffe58a',28,1.8)}await sc.wait(500)},
  /* 몬스터 공격: 기존 반격 연출(BPFX.COUNTER) + 맞는 순간 체력 반영 */
  async monAttack(act,apply){const M=byUid(act.uid);if(!M)return;
   if(act.frozen){const p=monC(M)();sc.T(p.x,p.y-80,'얼어서 못 움직여요','#bfefff',24,1.1);await sc.wait(700);return}
   const y={sc,T,He,Mo:M.st,m:Object.assign({},M.art),W,H,GY,MX:M.MX,HX,hs,ms,reach:-(M.MX-HX-130*hs),mon:monC(M),hero:heroC,snd,tw:(t,fn)=>sc.tween(t,fn),wait:t=>sc.wait(t)};
   let done=false;const impact=()=>{if(done)return;done=true;try{apply()}catch(e){FX.err(e)}try{FX.react.hurt(y,{dmg:act.dmg});const h=heroC();sc.T(h.x,h.y-60,'-'+act.dmg,'#ff8a8a',30,1)}catch(e){FX.err(e)}};
   const fn=FX.COUNTER[M.art.atkType]||FX.COUNTER.lunge;await FX.safe(()=>fn(y,impact),4500);if(!done)impact();
   const s=M.st;s.dx=0;s.dy=0;s.rot=0;s.mode='idle';s.k=0;s.sq=0;s.roots=0;await sc.wait(250);resetHero()},
  setHeroHp(v){heroHp=v},
  async win(){He.act='win';sc.banner={txt:'승리!',grad:true,size:nar?52:64,life:0,max:1.6,y:H*.36};snd('win');await sc.wait(1100)},
  async down(){try{root.BPSND.bgm(false)}catch(e){}snd('lose');He.act='down';await sc.tween(500,k=>{He.rot=-.22*(1-Math.pow(1-k,3));He.dy=12*k});
   sc.T(HX+30,GY-190*hs,'괜찮아, 다시 해 보자!','#ffffff',nar?22:26,2);await sc.wait(900)}};
 return api}
BP2.BUI={create};
})(window);
