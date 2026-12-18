/* 두뇌 놀이터 · 지역 보스 10종 등장·공격·처치 연출 (Phase 17)
   - 보스 피해 공식은 그대로 (전투 로직이 정함). 반격 모양만 보스마다 다르다.
   - intro(y): 등장 연출(이름판·오라·소리는 공통, 여기서는 보스 고유 효과)
   - atk(y,impact): 보스 반격 연출. impact()는 정확히 한 번
   - 처치 연출은 공통(빛 조각으로 흩어짐) + 100단계 드래곤 왕은 마지막 승리 축하 */
(function(g){
 const FX=g.BPFX=g.BPFX||{};
 const R=(a,b)=>a+Math.random()*(b-a),TAU=Math.PI*2;
 const eio=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
 async function lift(y,ms,h){const Mo=y.Mo;Mo.mode='atk';await y.tw(ms,k=>{Mo.dy=-(h||30)*Math.sin(k*Math.PI/2);Mo.k=k})}
 async function land(y,ms){const Mo=y.Mo,d0=Mo.dy,x0=Mo.dx;await y.tw(ms,k=>{Mo.dy=d0*(1-k);Mo.dx=x0*(1-eio(k))});Mo.dy=0;Mo.dx=0;Mo.mode='idle'}
 const rain=(y,n,mk,ms)=>{const ps=[];for(let i=0;i<n;i++){const ox=R(-90,90);ps.push(y.wait(i*(ms||60)).then(()=>y.T.proj({x:y.HX+ox+R(-40,40),y:-40},()=>{const h=y.hero();return {x:h.x+ox*.5,y:y.GY-20}},mk(i))))}return Promise.all(ps)};
 FX.BOSS={
  10:{n:'고블린 킹',col:'#7cc44a',sig:'몽둥이 충격파',
   intro:async y=>{const p=y.mon();y.T.wave(p.x,y.GY,{r:200,col:'#c8e89a',fl:.25});y.T.debris(p.x,y.GY,{n:6})},
   atk:async(y,impact)=>{await lift(y,300,40);y.Mo.dx=-30;y.snd('whoosh');await y.wait(120);const x0=y.MX-80;y.sc.doShake(12);y.snd('explode',{vol:.6});
    for(let i=0;i<3;i++){const xx=x0-i*((x0-y.HX)/3);await y.wait(90);y.T.wave(xx,y.GY+4,{r:90,col:'rgba(200,240,150,.95)',fl:.3,w:12});y.T.debris(xx,y.GY,{n:4})}impact();await land(y,300)}},
  20:{n:'리치 왕',col:'#b49bff',sig:'보라색 영혼 구슬',
   intro:async y=>{const p=y.mon();for(let i=0;i<10;i++)y.sc.P({kind:'dot',x:p.x,y:p.y,r:6,col:'rgba(180,155,255,.8)',max:1.2,orb:{x:p.x,y:p.y-20,a:i/10*TAU,r:90,w:3,fl:.5}})},
   atk:async(y,impact)=>{await lift(y,300,30);const p=y.mon();y.T.circle(p.x,y.GY,{r:90,col:'#b49bff',dur:1,fl:.3});y.snd('magic');const ps=[];
    for(let i=0;i<4;i++)ps.push(y.wait(i*90).then(()=>y.T.proj({x:p.x,y:p.y-40-i*10},y.hero,{ms:420,arc:60+i*20,shape:(c,k)=>{const gr=c.createRadialGradient(0,0,1,0,0,16);gr.addColorStop(0,'#fff');gr.addColorStop(.4,'#b49bff');gr.addColorStop(1,'rgba(120,80,220,0)');c.fillStyle=gr;c.beginPath();c.arc(0,0,16,0,TAU);c.fill();
     c.fillStyle='#fff';c.beginPath();c.arc(-4,-2,2,0,TAU);c.arc(4,-2,2,0,TAU);c.fill()},trail:(bx,by)=>y.sc.P({x:bx,y:by,r:5,grow:-4,col:'rgba(180,155,255,.7)',max:.4})})));
    await Promise.all(ps);impact();await land(y,260)}},
  30:{n:'대지의 거인',col:'#a88a5a',sig:'바위 낙하',
   intro:async y=>{y.sc.doShake(14);y.T.debris(y.mon().x,y.GY,{n:12})},
   atk:async(y,impact)=>{await lift(y,320,50);y.sc.doShake(10);y.snd('explode',{vol:.5});await y.wait(120);
    await rain(y,4,i=>({ms:360,noRot:true,shape:(c,k)=>{c.rotate(k*3);c.fillStyle='#8a6a4a';c.strokeStyle='#2b2140';c.lineWidth=2.5;c.beginPath();c.moveTo(-14,-10);c.lineTo(6,-16);c.lineTo(16,0);c.lineTo(8,14);c.lineTo(-12,12);c.closePath();c.fill();c.stroke()}}),80);
    y.T.debris(y.HX,y.GY,{n:8});y.T.wave(y.HX,y.GY+4,{r:150,col:'rgba(220,190,130,.95)',fl:.25});y.sc.doShake(12);impact();await land(y,300)}},
  40:{n:'황금 파라오',col:'#ffcf4a',sig:'모래 폭풍',
   intro:async y=>{const p=y.mon();y.T.vortex(p.x,p.y+30,{r:110,col:'rgba(240,210,140,.9)',dur:1})},
   atk:async(y,impact)=>{await lift(y,280,30);y.snd('wind');const h=y.hero();y.T.vortex(h.x,h.y+20,{r:90,col:'rgba(240,210,140,.95)',dur:.8,spin:12});
    for(let i=0;i<30;i++)y.sc.P({kind:'dot',x:y.MX,y:y.GY-R(20,120),vx:-R(400,700),vy:R(-30,30),r:R(2,4),col:i%2?'#f0d37a':'#e0b060',max:R(.5,.9)});
    await y.wait(420);impact();await land(y,280)}},
  50:{n:'얼음 여왕',col:'#bfe8ff',sig:'얼음 결정',
   intro:async y=>{for(let i=0;i<24;i++)y.sc.P({kind:'snow',x:R(0,y.W),y:-10,vx:R(-20,20),vy:R(60,120),r:R(3,6),col:'#fff',max:2,vr:2,fade:false})},
   atk:async(y,impact)=>{await lift(y,280,40);y.snd('ice');const p=y.mon();const ps=[];
    for(let i=0;i<5;i++)ps.push(y.wait(i*70).then(()=>y.T.proj({x:p.x,y:p.y-60},()=>{const h=y.hero();return {x:h.x+(i-2)*12,y:h.y+(i-2)*14}},{ms:320,shape:(c)=>{c.fillStyle='rgba(210,245,255,.95)';c.strokeStyle='#5ab8e8';c.lineWidth=2;c.beginPath();c.moveTo(20,0);c.lineTo(0,-7);c.lineTo(-16,0);c.lineTo(0,7);c.closePath();c.fill();c.stroke()}})));
    await Promise.all(ps);const h=y.hero();y.T.burst(h.x,h.y,{n:12,col:['#e8fbff','#bff0ff'],kind:'ice',sp:220,g:400});impact();await land(y,280)}},
  60:{n:'화염 드레이크',col:'#ff7a2f',sig:'불꽃 브레스',
   intro:async y=>{for(let i=0;i<20;i++)y.sc.P({kind:'ember',x:R(0,y.W),y:y.H+10,vy:-R(60,140),vx:R(-20,20),r:R(2,4),col:'#ff9a3c',max:1.8})},
   atk:async(y,impact)=>{await lift(y,300,30);y.snd('fire');y.snd('roar',{vol:.5});const p=y.mon(),from={x:p.x-60,y:p.y-30};
    const t0=y.sc.t;await y.tw(520,k=>{const h=y.hero();for(let i=0;i<3;i++){const kk=Math.random();y.sc.P({kind:'ember',x:from.x+(h.x-from.x)*kk*k,y:from.y+(h.y-from.y)*kk*k+R(-20,20)*kk,vx:-R(60,160),vy:R(-30,30),r:R(5,10),grow:6,col:i?'#ffcf4a':'#ff7a2f',max:.45})}});
    impact();await land(y,280)}},
  70:{n:'크라켄',col:'#8a3aa8',sig:'촉수 물보라',
   intro:async y=>{for(let i=0;i<14;i++)y.sc.P({kind:'bubble',x:R(y.W*.5,y.W),y:y.H,vy:-R(60,140),r:R(3,8),col:'#bfe6ff',max:2})},
   atk:async(y,impact)=>{await lift(y,260,20);y.snd('water');const h=y.hero();
    const tent=y.T.push(.9,k=>{const c=y.sc.c,a=k<.3?k/.3:k>.7?(1-k)/.3:1,hh=160*Math.max(0,a);c.save();c.translate(h.x+20,y.GY+6);c.fillStyle='#b05ad0';c.strokeStyle='#2b2140';c.lineWidth=3;
     c.beginPath();c.moveTo(-16,0);c.quadraticCurveTo(-30,-hh*.5,-4+Math.sin(y.sc.t*6)*14,-hh);c.quadraticCurveTo(10,-hh*.5,16,0);c.closePath();c.fill();c.stroke();
     c.fillStyle='#ffd0f0';for(let i=1;i<5;i++){c.beginPath();c.arc(-2,-hh*i/5,4,0,TAU);c.fill()}c.restore()});
    await y.wait(330);y.T.burst(h.x,y.GY-20,{n:16,col:'#9fd8ff',kind:'bubble',sp:260,g:500});y.T.wave(h.x,y.GY+4,{r:120,col:'#9fd8ff',fl:.3});impact();await y.wait(300);await land(y,240)}},
  80:{n:'천둥새',col:'#ffe14a',sig:'번개 폭풍',
   intro:async y=>{const p=y.mon();y.T.bolt(p.x-80,-10,p.x-60,y.GY,{col:'#ffe14a',branch:2});y.snd('thunder',{vol:.6})},
   atk:async(y,impact)=>{await lift(y,300,60);y.snd('wind');y.T.wind(y.mon().x,y.mon().y,{n:6,dir:-1});
    for(let i=0;i<3;i++){const h=y.hero();y.T.bolt(h.x+(i-1)*50,-10,h.x+(i-1)*14,h.y+20,{col:'#fff6a0',branch:1,w:5});y.snd('thunder',{vol:.5});await y.wait(110)}
    y.sc.flashSafe(.2,'#fffbd0');impact();await land(y,300)}},
  90:{n:'마왕',col:'#8e5cff',sig:'어둠 마법진',
   intro:async y=>{const p=y.mon();y.T.circle(p.x,y.GY,{r:140,col:'#8e5cff',dur:1.4,fl:.3,n:7})},
   atk:async(y,impact)=>{await lift(y,300,30);y.snd('magic',{pitch:.6});const h=y.hero();y.T.circle(h.x,y.GY,{r:90,col:'#a06bff',dur:.9,fl:.3,n:5});
    await y.wait(360);y.T.pillar(h.x,{w:90,col:'rgba(160,110,255,.85)',dur:.5});y.T.starburst(h.x,h.y,{n:8,col:'#c8b0ff',sp:220});impact();await land(y,300)}},
  100:{n:'드래곤 왕',col:'#ffcf4a',sig:'황금 브레스',final:true,
   intro:async y=>{const p=y.mon();y.T.wave(p.x,p.y,{r:260,col:'#ffcf4a',w:14});y.T.starburst(p.x,p.y-40,{n:12,sp:300});y.snd('roar')},
   atk:async(y,impact)=>{await lift(y,320,40);y.snd('roar');const p=y.mon(),from={x:p.x-80,y:p.y-40};
    await y.tw(560,k=>{const h=y.hero();for(let i=0;i<3;i++){const kk=Math.random();y.sc.P({kind:i?'star':'ember',x:from.x+(h.x-from.x)*kk*k,y:from.y+(h.y-from.y)*kk*k+R(-18,18)*kk,vx:-R(60,160),vy:R(-30,30),r:R(5,9),grow:4,col:i?'#fff6a0':'#ffcf4a',max:.45})}});
    y.T.wave(y.hero().x,y.hero().y,{r:120,col:'#ffcf4a',fill:true});impact();await land(y,300)}}
 };
 FX.bossFor=st=>FX.BOSS[st]||null;
})(self);
