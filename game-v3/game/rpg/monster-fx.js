/* 두뇌 놀이터 · 몬스터 반격 7종 + 회피·방어 물약·도사 회복 표시 (Phase 17)
   - 반격 피해·회피 여부는 전투 로직(battle)이 미리 정해서 넘긴다. 여기서는 보여주기만 한다.
   - 반격은 준비 → 이동 → 공격 → 맞음(impact) → 복귀 순서. impact()는 정확히 한 번 (엔진이 보장).
   - 무섭거나 잔인한 표현 없이, 동글동글한 충격파·별·먼지로 표현한다. */
(function(g){
 const FX=g.BPFX=g.BPFX||{};
 const R=(a,b)=>a+Math.random()*(b-a),TAU=Math.PI*2;
 const eio=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
 /* 준비 동작: 몸을 뒤로 젖히고 '!' 표시 */
 async function prep(y,ms){const Mo=y.Mo;Mo.mode='atk';Mo.k=0;y.snd('counter');const p=y.mon();y.T.light(p.x,p.y-30,{r:50,col:'#ffd0a0',dur:ms/1000});
  await y.tw(ms,k=>{Mo.dx=24*Math.sin(k*Math.PI/2);Mo.k=k*.3;Mo.sq=-.08*Math.sin(k*Math.PI)})}
 async function back(y,ms){const Mo=y.Mo,d0=Mo.dx,y0=Mo.dy,r0=Mo.rot;await y.tw(ms,k=>{const e=eio(k);Mo.dx=d0*(1-e);Mo.dy=y0*(1-e)-Math.sin(k*Math.PI)*20;Mo.rot=r0*(1-e)});Mo.dx=0;Mo.dy=0;Mo.rot=0}
 const C={
  /* 달려들기: 앞으로 튀어나가 할퀴는 선 2개 */
  lunge:async(y,impact)=>{await prep(y,240);const Mo=y.Mo;await y.tw(260,k=>{Mo.dx=24+(y.reach-24)*eio(k);Mo.k=.3+k*.7});const h=y.hero();
   y.T.streak(h.x+30,h.y-40,h.x-20,h.y+20,{col:'#fff',w:8,dur:.25});y.T.streak(h.x+44,h.y-30,h.x-6,h.y+30,{col:'#ffe0c0',w:6,dur:.25});impact();await back(y,340)},
  /* 점프 박치기: 통통 튀어 와서 몸으로 쿵 */
  hop:async(y,impact)=>{await prep(y,200);const Mo=y.Mo;for(let i=0;i<2;i++){const a=Mo.dx,b=i?y.reach:y.reach*.45;await y.tw(220,k=>{Mo.dx=a+(b-a)*k;Mo.dy=-Math.sin(k*Math.PI)*(i?110:70);Mo.sq=k>.85?.2:-.1});
   Mo.sq=.25;y.T.wave(y.MX+Mo.dx,y.GY+4,{r:70,col:'rgba(255,255,255,.9)',fl:.25,dur:.3})}impact();y.T.starburst(y.hero().x,y.hero().y,{n:6,sp:200,col:'#fff'});await back(y,360);Mo.sq=0},
  /* 포자 구름: 몽글몽글한 보라 구름이 둥실 날아감 */
  spore:async(y,impact)=>{await prep(y,260);y.Mo.sq=.15;y.snd('poison');const from=y.mon();
   await y.T.proj({x:from.x-30,y:from.y-30},y.hero,{ms:520,arc:70,noRot:true,shape:(c,k)=>{for(let i=0;i<5;i++){c.fillStyle=i%2?'rgba(200,150,240,.85)':'rgba(170,120,220,.85)';c.beginPath();c.arc(Math.cos(i*1.3+k*8)*12,Math.sin(i*1.3+k*8)*10,10,0,TAU);c.fill()}},
    trail:(bx,by)=>y.sc.P({kind:'smoke',x:bx,y:by,r:5,grow:12,col:'rgba(200,160,240,.6)',max:.6})});
   y.T.smoke(y.hero().x,y.hero().y,{n:6,col:'rgba(210,170,250,.7)'});impact();y.Mo.sq=0;await y.wait(200)},
  /* 돌진: 먼지를 일으키며 빠르게 */
  charge:async(y,impact)=>{await prep(y,300);const Mo=y.Mo;y.snd('whoosh');await y.tw(200,k=>{Mo.dx=24+(y.reach-24)*k*k;Mo.k=.3+k*.7;if(Math.random()<.6)y.sc.P({kind:'smoke',x:y.MX+Mo.dx+40,y:y.GY-8,vx:80,vy:-20,r:8,grow:16,col:'rgba(220,200,160,.6)',max:.5})});
   y.T.wind(y.MX+Mo.dx+30,y.GY-50,{n:5,dir:-1,col:'rgba(255,255,255,.9)'});const h=y.hero();y.T.wave(h.x,h.y,{r:80,col:'#ffd27a',fill:true,dur:.3});y.T.starburst(h.x,h.y,{n:6,sp:240});impact();await back(y,360)},
  /* 침 쏘기: 하늘로 떠올랐다가 대각선으로 쓩 */
  sting:async(y,impact)=>{await prep(y,200);const Mo=y.Mo;await y.tw(200,k=>{Mo.dy=-60*k});y.T.light(y.mon().x-30,y.mon().y,{r:30,col:'#ffe14a',dur:.2});
   await y.tw(260,k=>{Mo.dx=24+(y.reach-24)*eio(k);Mo.dy=-60+80*k;Mo.rot=-.4*k;if(Math.random()<.5)y.sc.P({x:y.MX+Mo.dx,y:y.GY+Mo.dy-40,r:3,col:'#fff6a0',max:.3})});
   const h=y.hero();y.T.sparks(h.x,h.y,{n:6,col:'#ffe14a'});impact();await back(y,360)},
  /* 뿌리: 땅이 갈라지고 뿌리가 솟음 */
  roots:async(y,impact)=>{await prep(y,260);const Mo=y.Mo;await y.tw(300,k=>{Mo.k=k});y.T.crack(y.MX-40,y.GY+2,{len:y.MX-y.HX-20,dir:-1,col:'#9be06a',dur:.8});y.sc.doShake(5);
   Mo.roots=.01;await y.tw(320,k=>{Mo.roots=k*.5});y.T.debris(y.HX,y.GY,{n:5,col:['#8a6a3a','#6b4a2a']});impact();await y.tw(320,k=>{Mo.roots=.5+k*.5});Mo.roots=0},
  /* 내려찍기: 크게 뛰어올라 쿵! 충격파 + 균열 + 파편 */
  slam:async(y,impact)=>{await prep(y,260);const Mo=y.Mo;await y.tw(480,k=>{Mo.dx=24+(y.reach-24)*eio(k);Mo.dy=-Math.sin(k*Math.PI)*160;Mo.k=k});
   const fx=y.HX+30;y.T.wave(fx,y.GY+4,{r:240,col:'rgba(255,220,150,.95)',fl:.25,w:14});y.T.crack(fx-10,y.GY+2,{len:90,dir:-1,col:'#ffcf4a',dur:.6});y.T.crack(fx+10,y.GY+2,{len:90,dir:1,col:'#ffcf4a',dur:.6});
   y.T.debris(fx,y.GY,{n:10});y.sc.doShake(14);y.snd('explode',{vol:.6});impact();await back(y,420)}
 };
 FX.COUNTER=C;FX.COUNTER_TYPES=Object.keys(C);
 /* 맞았을 때 / 피했을 때 / 방어 물약 / 회복 */
 FX.react={
  hurt(y,res){const He=y.He,h=y.hero();He.act='hurt';He.flash=.4;y.T.sparks(h.x,h.y,{n:8,col:'#fff'});y.T.starburst(h.x,h.y-20,{n:5,sp:160,col:'#ffd27a',r:5});
   y.sc.tween(240,k=>{He.dx=-34*Math.sin(k*Math.PI)});y.sc.doShake(8+Math.min(10,res.dmg*.3));y.snd('hurt');
   y.sc.T(y.HX+10,y.GY-165*y.hs,`-${res.dmg}`,'#ff5a5a',44,1.2);y.sc.T(y.HX+10,y.GY-128*y.hs,'체력','#ffd0d0',20,1.1)},
  evade(y){const He=y.He;He.act='idle';y.T.ghost(He,.6);y.sc.tween(300,k=>{He.dx=-60*Math.sin(k*Math.PI);He.dy=-26*Math.sin(k*Math.PI);if(k<.5)y.T.ghost(He,.4)});
   y.sc.T(y.HX,y.GY-175*y.hs,'피했어요!','#7be0ff',38,1.2);y.T.wind(y.HX,y.GY-60,{n:4,dir:-1,col:'rgba(190,240,255,.95)'});y.snd('evade')},
  shieldHit(y){const h=y.hero();y.T.push(.55,k=>{const c=y.sc.c,r=78;c.save();c.globalAlpha=(1-k)*.9;c.strokeStyle='#7bd0ff';c.lineWidth=4;c.fillStyle='rgba(123,208,255,.18)';c.beginPath();
    for(let i=0;i<6;i++){const a=i*Math.PI/3+k;c.lineTo(h.x-10+Math.cos(a)*r,h.y+Math.sin(a)*r)}c.closePath();c.fill();c.stroke();c.restore()});
   y.sc.T(y.HX-30,y.GY-110*y.hs,'방어 +5','#7bd0ff',26,1);y.snd('shield',{vol:.6})},
  heal(y,n){const h=y.hero();for(let i=0;i<16;i++)y.sc.P({kind:i%3?'plus':'star',x:h.x+R(-40,40),y:h.y+40,vy:-R(60,120),r:R(4,7),col:i%2?'#7ef0a0':'#c8ffd8',max:.9});
   y.T.light(h.x,h.y,{r:70,col:'#7ef0a0',dur:.5});y.sc.T(y.HX,y.GY-165*y.hs,`+${n} 회복`,'#5fe08a',38,1.2);y.snd('heal')},
  potion(y){const h=y.hero();y.T.wave(h.x,h.y,{r:110,col:'#7bd0ff',fill:true,dur:.6});y.T.circle(y.HX,y.GY,{r:70,col:'#7bd0ff',dur:.8,fl:.3});y.sc.T(y.HX,y.GY-170*y.hs,'방어 +5 ×3','#7bd0ff',32,1.1);y.snd('shield')}
 };
})(self);
