/* 두뇌 놀이터 · 직업 4종 × 스킬 10종 공격 연출 (Phase 17)
   - 숫자(공격력)는 전투 로직이 정한다. 여기서는 그 숫자의 스킬이 "어떻게 보이는지"만 정한다.
   - 각 스킬은 { n:이름, kind:'melee'|'ranged'|'cast'|'bow', el:속성, col:색, ms:기본 길이, run(x) } 데이터.
   - run(x)는 x.hit()을 정확히 한 번 부른다(맞는 순간). 부르지 않아도 엔진이 끝에 대신 부른다.
   - 십·백·천의 자리 스킬은 같은 연출을 크기(x.s)·단위 색(x.ucol)·마법진·오라로 키워서 쓴다.
   - 전직 단계(x.tier 0~5)에 따라 잔상·꼬리·오라·날개·전설 연출이 덧붙는다 (공격력과 무관).
   - 청룡·백호·봉황은 벡터로 그리고, assets에 fx.tao.dragon / fx.tao.tiger / fx.tao.phoenix 그림이 들어오면 그 그림을 쓴다. */
(function(g){
 const FX=g.BPFX=g.BPFX||{};
 const TAU=Math.PI*2,R=(a,b)=>a+Math.random()*(b-a);
 const EL={fire:'#ff7a2f',water:'#3aa0ff',wind:'#5fe0a0',ice:'#9fe4ff',thunder:'#ffe14a',poison:'#7ad84a',ki:'#2fd6c8',gold:'#ffcf4a',holy:'#fff6a0',dark:'#8e5cff',earth:'#c8a060',steel:'#dfe8ff',lotus:'#ff8ac8'};
 FX.EL=EL;
 /* ---------- 공통 동작 ---------- */
 function approach(x,ms,gap){const He=x.He,to=x.reach-(gap||0);He.act='dash';x.snd('whoosh');let lg=0;
  return x.tw(ms,k=>{const e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;He.dx=to*e;if(x.tier>=1&&x.sc.t-lg>.035){lg=x.sc.t;x.T.ghost(He,.45)}})}
 function retreat(x,ms){const He=x.He,d0=He.dx,y0=He.dy;He.act='dash';return x.tw(ms,k=>{const e=1-Math.pow(1-k,3);He.dx=d0*(1-e);He.dy=y0*(1-e)}).then(()=>{He.act='idle';He.dx=0;He.dy=0;He.rot=0})}
 const swing=(x,ms)=>{x.He.act='atk';x.He.k=0;return x.tw(ms,k=>{x.He.k=k})};
 function cast(x,ms,col){const He=x.He;He.act='cast';He.k=0;const f=x.feet();x.T.circle(f.x,f.y,{r:46*Math.min(1.6,x.s),col:col||x.jc,dur:(ms+400)/1000,fl:.28});x.T.light(x.staff().x,x.staff().y,{r:40,col:col||x.col,dur:ms/1000});x.snd('magic');return x.wait(ms)}
 function bowDraw(x,ms){const He=x.He;He.act='atk';x.snd('bowdraw');return x.tw(ms,k=>{He.k=k*.5})}
 const release=x=>{x.He.k=.62;x.snd('arrow')};
 /* 화살 모양: 몸통·깃·촉 (속성 색으로 빛남) */
 const arrowShape=(col,o)=>(c,k)=>{o=o||{};const L=o.len||1;c.lineCap='round';
  if(o.glow){c.shadowColor=col;c.shadowBlur=14}c.strokeStyle='#8a5a33';c.lineWidth=3;c.beginPath();c.moveTo(-24*L,0);c.lineTo(14*L,0);c.stroke();
  c.fillStyle='#f4f4f4';c.beginPath();c.moveTo(-24*L,0);c.lineTo(-30*L,-6);c.lineTo(-18*L,0);c.lineTo(-30*L,6);c.fill();
  c.fillStyle=col;c.beginPath();c.moveTo(26*L,0);c.lineTo(12*L,-7);c.lineTo(15*L,0);c.lineTo(12*L,7);c.closePath();c.fill();c.shadowBlur=0};
 const orb=(col,r)=>(c,k)=>{const gr=c.createRadialGradient(0,0,1,0,0,r*1.5);gr.addColorStop(0,'#fff');gr.addColorStop(.35,col);gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.beginPath();c.arc(0,0,r*1.5,0,TAU);c.fill()};
 /* 맞는 순간 속성별 효과 */
 function impact(x,el,big){const p=x.mon(),T=x.T,s=x.s*(big||1),col=EL[el]||x.col;
  T.light(p.x,p.y,{r:80*s,col});
  if(el==='fire'){T.burst(p.x,p.y,{n:16*s,col:['#ff7a2f','#ffcf4a','#ff4f2f'],kind:'ember',sp:240*s,g:-40});T.smoke(p.x,p.y-10,{n:4,col:'rgba(120,110,110,.6)'});x.snd('fire')}
  else if(el==='water'){T.burst(p.x,p.y,{n:14*s,col:'#7cc8ff',kind:'bubble',sp:200*s,g:300});T.wave(p.x,p.y+30,{r:90*s,col:'#7cc8ff',fl:.3});x.snd('water')}
  else if(el==='ice'){T.burst(p.x,p.y,{n:14*s,col:['#bff0ff','#e8fbff'],kind:'ice',sp:260*s,g:500});T.wave(p.x,p.y,{r:80*s,col:'#cff4ff',w:6});x.snd('ice')}
  else if(el==='thunder'){T.sparks(p.x,p.y,{n:14*s,col:'#ffe14a'});x.snd('thunder')}
  else if(el==='wind'){T.vortex(p.x,p.y+10,{r:50*s,col:'rgba(140,240,190,.9)',dur:.45});T.wind(p.x,p.y,{n:5,col:'rgba(160,250,200,.9)'});x.snd('wind')}
  else if(el==='poison'){T.burst(p.x,p.y,{n:12*s,col:['#8be05a','#c6f59a'],kind:'bubble',sp:120,g:-60});x.snd('poison')}
  else if(el==='ki'){T.wave(p.x,p.y,{r:110*s,col:'#5ff0e0',fill:true});T.sparks(p.x,p.y,{n:10,col:'#bffff6'});x.snd('ki')}
  else if(el==='earth'){T.debris(p.x,x.GY,{n:10*s});T.wave(p.x,x.GY+4,{r:150*s,col:'rgba(220,190,130,.95)',fl:.25});x.snd('explode',{vol:.7})}
  else if(el==='lotus'){T.burst(p.x,p.y,{n:14*s,col:['#ff9ad0','#ffd0ea','#fff'],kind:'petal',sp:220,g:60,drag:.04});x.snd('magic')}
  else if(el==='gold'||el==='holy'){T.starburst(p.x,p.y,{n:10,col:'#fff6a0',sp:320*s});x.snd('star')}
  else{T.sparks(p.x,p.y,{n:10,col:'#fff'});x.snd('hit')}}
 /* ---------- 벡터 영수 (그림 에셋이 오면 교체) ---------- */
 function dragon(c,k,t){const col='#3aa8ff',belly='#bfe6ff';c.lineJoin='round';
  for(let i=11;i>=1;i--){const px=-i*13,py=Math.sin(t*12-i*.75)*9,r=11-i*.55;c.fillStyle=i%2?col:'#2a8fe0';c.strokeStyle='#2b2140';c.lineWidth=2;c.beginPath();c.arc(px,py,r,0,TAU);c.fill();c.stroke();
   if(i%3===0){c.fillStyle='#ffcf4a';c.beginPath();c.moveTo(px,py-r);c.lineTo(px-6,py-r-8);c.lineTo(px-9,py-r+2);c.fill()}}
  c.fillStyle=col;c.strokeStyle='#2b2140';c.lineWidth=2.5;c.beginPath();c.ellipse(6,0,18,13,0,0,TAU);c.fill();c.stroke();
  c.fillStyle=belly;c.beginPath();c.ellipse(16,4,10,6,0,0,TAU);c.fill();
  c.strokeStyle='#ffcf4a';c.lineWidth=3;c.beginPath();c.moveTo(-2,-10);c.lineTo(-12,-22);c.moveTo(6,-11);c.lineTo(0,-25);c.stroke();
  c.fillStyle='#fff';c.beginPath();c.arc(10,-4,4,0,TAU);c.fill();c.fillStyle='#2b2140';c.beginPath();c.arc(11,-4,2,0,TAU);c.fill();
  c.strokeStyle='#bfe6ff';c.lineWidth=2;c.beginPath();c.moveTo(22,2);c.quadraticCurveTo(34,8+Math.sin(t*10)*4,40,0);c.stroke()}
 function tiger(c,k,t){c.lineJoin='round';c.fillStyle='#f6f8ff';c.strokeStyle='#2b2140';c.lineWidth=2.5;
  c.beginPath();c.ellipse(-26,0,26,15,0,0,TAU);c.fill();c.stroke();
  [[-40,14],[-14,14]].forEach(([lx,ly])=>{c.beginPath();c.ellipse(lx+Math.sin(t*20)*4,ly,6,9,0,0,TAU);c.fill();c.stroke()});
  c.beginPath();c.ellipse(4,-4,18,16,0,0,TAU);c.fill();c.stroke();
  c.beginPath();c.moveTo(-6,-16);c.lineTo(-4,-28);c.lineTo(4,-18);c.moveTo(8,-18);c.lineTo(14,-28);c.lineTo(16,-14);c.fill();c.stroke();
  c.strokeStyle='#3a4a6a';c.lineWidth=3;[[-34,-10],[-24,-12],[-14,-10]].forEach(([sx,sy])=>{c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+4,sy+9);c.stroke()});
  c.beginPath();c.moveTo(0,-14);c.lineTo(3,-8);c.stroke();
  c.fillStyle='#2fd6c8';c.beginPath();c.arc(10,-7,3.2,0,TAU);c.fill();c.fillStyle='#ff9ab0';c.beginPath();c.arc(20,0,3,0,TAU);c.fill();
  c.strokeStyle='#f6f8ff';c.lineWidth=5;c.beginPath();c.moveTo(-50,-4);c.quadraticCurveTo(-64,-20+Math.sin(t*8)*6,-58,-30);c.stroke()}
 function phoenix(c,k,t){const fl=Math.sin(t*18)*.5;c.lineJoin='round';
  [1,-1].forEach(s=>{c.save();c.scale(1,s);c.rotate(-fl*.6);const gr=c.createLinearGradient(0,0,-40,-40);gr.addColorStop(0,'#ffcf4a');gr.addColorStop(1,'#ff4f2f');c.fillStyle=gr;c.strokeStyle='#2b2140';c.lineWidth=2;
   c.beginPath();c.moveTo(0,-2);c.quadraticCurveTo(-18,-38,-46,-34);c.quadraticCurveTo(-30,-24,-36,-14);c.quadraticCurveTo(-20,-14,-22,-4);c.closePath();c.fill();c.stroke();c.restore()});
  c.fillStyle='#ff7a2f';c.strokeStyle='#2b2140';c.lineWidth=2.5;c.beginPath();c.ellipse(0,0,16,9,0,0,TAU);c.fill();c.stroke();
  c.fillStyle='#ffcf4a';c.beginPath();c.arc(16,-4,8,0,TAU);c.fill();c.stroke();c.fillStyle='#ffb000';c.beginPath();c.moveTo(23,-4);c.lineTo(31,-1);c.lineTo(23,1);c.fill();
  c.fillStyle='#2b2140';c.beginPath();c.arc(18,-6,1.8,0,TAU);c.fill();
  c.strokeStyle='#ff4f2f';c.lineWidth=3;for(let i=0;i<3;i++){c.beginPath();c.moveTo(-14,0);c.quadraticCurveTo(-30,(i-1)*10+Math.sin(t*10+i)*4,-46,(i-1)*16);c.stroke()}
  c.strokeStyle='#ffcf4a';c.lineWidth=2;c.beginPath();c.moveTo(14,-11);c.quadraticCurveTo(10,-22,4,-20);c.stroke()}
 function beast(x,key,draw){const im=FX.img(key);if(!im)return draw;return (c,k)=>{c.drawImage(im,-50,-35,100,70)}}
 FX.BEAST={dragon,tiger,phoenix};
 const talisman=(c,k)=>{c.rotate(Math.sin(k*20)*.3);c.fillStyle='#fff3a8';c.strokeStyle='#2b2140';c.lineWidth=2;c.beginPath();c.rect(-9,-14,18,28);c.fill();c.stroke();
  c.strokeStyle='#e5484d';c.lineWidth=2;c.beginPath();c.moveTo(-4,-9);c.lineTo(4,-3);c.lineTo(-4,3);c.lineTo(4,9);c.stroke()};

 /* ================= 검사: 직접 다가가 베고 돌아온다 (검기 날리기는 제자리) ================= */
 const sword=[
  {n:'베기',kind:'melee',el:'steel',col:'#e8f0ff',ms:700,async run(x){await approach(x,170);x.snd('slash');const p=x.mon();
    await swing(x,90);x.T.slash(p.x-28,p.y,{r:72*x.s,col:x.glow,w:14*x.s});x.hit();await x.tw(80,k=>{x.He.k=1});await retreat(x,160)}},
  {n:'찌르기',kind:'melee',el:'steel',col:'#7ad0ff',ms:700,async run(x){await approach(x,150,30);const p=x.mon();x.He.act='atk';x.He.k=.5;
    await x.tw(70,k=>{x.He.dx+=4});x.T.streak(p.x-140*x.s,p.y,p.x+70*x.s,p.y,{col:'#7ad0ff',w:12*x.s});x.T.light(p.x,p.y,{r:60*x.s,col:'#7ad0ff'});x.snd('metal');x.hit();x.T.sparks(p.x,p.y,{col:'#bfe6ff'});await x.wait(110);await retreat(x,150)}},
  {n:'연속 베기',kind:'melee',el:'steel',col:'#ffffff',ms:950,async run(x){await approach(x,160);const rots=[-.7,.7,0];
    for(let i=0;i<3;i++){const p=x.mon();await swing(x,70);x.T.slash(p.x-20,p.y,{r:70*x.s,rot:rots[i],col:i===2?x.glow:'#ffffff',w:12*x.s,fl:.55});x.snd('slash',{pitch:1+i*.15});x.Mo.flash=.1;if(i===2)x.hit();else x.T.sparks(p.x,p.y,{n:4})}
    await retreat(x,160)}},
  {n:'방패 치기',kind:'melee',el:'steel',col:'#ffcf4a',ms:850,async run(x){await approach(x,160,10);const p=x.mon();x.He.act='atk';x.He.k=.2;
    await x.tw(90,k=>{x.He.dx+=3});x.T.wave(p.x-40,p.y,{r:120*x.s,col:'#ffe9a0',fill:true,w:12,fl:.9});x.T.light(p.x-40,p.y,{r:70,col:'#ffcf4a'});x.snd('metal');x.snd('hit');x.sc.doShake(8);x.hit();
    await x.wait(140);await retreat(x,160)}},
  {n:'회전 베기',kind:'melee',el:'steel',col:'#ff9f43',ms:1000,async run(x){await approach(x,160,10);const He=x.He;He.act='atk';x.snd('whoosh');
    const h=x.heroAt();x.T.push(.42,k=>{const c=x.sc.c;c.save();c.translate(h.x,h.y);c.scale(1,.55);c.globalAlpha=1-k;c.strokeStyle=x.glow;c.lineWidth=12*(1-k)+3;if(x.sc.Q.glow){c.shadowColor=x.glow;c.shadowBlur=16}
      c.beginPath();c.arc(0,0,90*x.s,k*TAU*1.5,k*TAU*1.5+4.4);c.stroke();c.restore()});
    await x.tw(330,k=>{He.rot=k*TAU;He.k=k});He.rot=0;x.snd('slash');x.hit();await retreat(x,160)}},
  {n:'돌진 베기',kind:'melee',el:'steel',col:'#ff6b6b',ms:950,async run(x){const He=x.He,d=x.reach+120;He.act='dash';x.snd('whoosh');let lg=0;
    await x.tw(200,k=>{He.dx=d*k*k;if(x.sc.t-lg>.025){lg=x.sc.t;x.T.ghost(He,.55)}});const p=x.mon();x.T.streak(p.x-160,p.y+10,p.x+140,p.y-10,{col:x.glow,w:16*x.s,dur:.35});x.snd('slash');x.hit();
    He.act='idle';await x.wait(120);await x.tw(220,k=>{He.alpha=1-k});He.dx=0;await x.tw(160,k=>{He.alpha=k});He.act='idle'}},
  {n:'검기 날리기',kind:'ranged',el:'steel',col:'#48c6fb',ms:850,async run(x){await swing(x,140);x.snd('slash');const h=x.hand();
    await x.T.proj({x:h.x,y:h.y},x.mon,{ms:260,shape:(c,k)=>{c.rotate(-.2);c.scale(x.s,x.s);if(x.sc.Q.glow){c.shadowColor='#48c6fb';c.shadowBlur=18}c.strokeStyle='#bfe6ff';c.lineWidth=8;c.lineCap='round';c.beginPath();c.arc(-20,0,34,-1.1,1.1);c.stroke();c.strokeStyle='#fff';c.lineWidth=3;c.stroke()},
     trail:(bx,by)=>x.trail(bx,by,'#7ad0ff')});x.hit();x.T.slash(x.mon().x-10,x.mon().y,{r:60*x.s,col:'#48c6fb',w:10});x.He.act='idle'}},
  {n:'대지 가르기',kind:'melee',el:'earth',col:'#c8a060',ms:1250,async run(x){const He=x.He;He.act='dash';x.snd('whoosh');const d=x.reach*.45;
    await x.tw(260,k=>{He.dx=d*k;He.dy=-Math.sin(k*Math.PI)*90});He.act='atk';He.k=1;const f=x.feet();x.sc.doShake(12);x.snd('explode');
    x.T.crack(f.x+30,x.GY+2,{len:(x.mon().x-f.x)+20,col:'#ffcf4a'});x.T.debris(f.x+40,x.GY,{n:6});await x.wait(180);impact(x,'earth');x.hit();await x.wait(140);await retreat(x,200)}},
  {n:'섬광검',kind:'melee',el:'gold',col:'#ffd84a',ms:1250,async run(x){await approach(x,150,10);x.He.act='atk';
    for(let i=0;i<5;i++){const p=x.mon(),a=R(-1.2,1.2);x.He.k=i%2;x.T.streak(p.x+Math.cos(a)*-120,p.y+Math.sin(a)*-120,p.x+Math.cos(a)*120,p.y+Math.sin(a)*120,{col:'#ffd84a',w:12*x.s,dur:.3});x.snd('slash',{pitch:1.2+i*.1});x.Mo.flash=.1;await x.wait(70)}
    x.sc.flashSafe(.2,'#fff3c4');impact(x,'gold');x.hit();await retreat(x,160)}},
  {n:'용사의 일격',kind:'melee',el:'holy',col:'#fff6a0',ms:1900,strong:true,async run(x){const He=x.He,p0=x.mon();He.act='cast';x.snd('magic');x.zoom(1.08,p0.x-80,p0.y);
    x.T.light(x.hand().x,x.hand().y-60,{r:90,col:'#fff6a0',dur:.6});x.T.pillar(p0.x,{w:120*x.s,dur:.9});
    let y=-260;const blade={x:p0.x,y:-260};const f=x.T.push(.95,(k)=>{const c=x.sc.c,yy=k<.6?-260+(p0.y+20)*Math.pow(k/.6,2)+60:p0.y+80;c.save();c.translate(blade.x,yy-120*x.s);c.scale(x.s,x.s);c.globalAlpha=k>.8?(1-k)*5:1;
     if(x.sc.Q.glow){c.shadowColor='#fff6a0';c.shadowBlur=30}c.fillStyle='rgba(255,250,210,.95)';c.strokeStyle='#ffcf4a';c.lineWidth=4;c.beginPath();c.moveTo(0,140);c.lineTo(-22,0);c.lineTo(-22,-110);c.lineTo(22,-110);c.lineTo(22,0);c.closePath();c.fill();c.stroke();
     c.fillStyle='#ffcf4a';c.fillRect(-48,-122,96,16);c.fillRect(-9,-170,18,50);c.restore()});
    await x.wait(560);x.sc.doShake(18);x.sc.flashSafe(.35,'#fffbe0');x.T.wave(p0.x,x.GY,{r:260*x.s,col:'#fff6a0',fl:.25,w:14});x.T.wave(p0.x,p0.y,{r:180*x.s,col:'#ffcf4a',fill:true});impact(x,'holy',1.4);x.snd('explode');x.hit();
    await x.wait(380);x.zoomBack();He.act='idle'}}
 ];
 /* ================= 마법사: 제자리에서 지팡이로 시전, 원소마다 다른 효과 ================= */
 const mage=[
  {n:'불씨',kind:'cast',el:'fire',col:'#ff7a2f',ms:650,async run(x){await cast(x,120,'#ff7a2f');const s=x.staff();
    await x.T.proj(s,x.mon,{ms:240,arc:30,shape:orb('#ff7a2f',8*x.s),trail:(bx,by)=>x.sc.P({kind:'ember',x:bx,y:by,vx:R(-20,20),vy:-30,r:3,grow:-2,col:'#ff9a3c',max:.35})});impact(x,'fire',.7);x.hit()}},
  {n:'물방울',kind:'cast',el:'water',col:'#3aa0ff',ms:700,async run(x){await cast(x,120,'#3aa0ff');const s=x.staff();
    await x.T.proj(s,x.mon,{ms:280,arc:50,shape:(c,k)=>{c.scale(x.s,x.s);c.rotate(Math.PI/2);c.fillStyle='rgba(90,180,255,.9)';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(0,-14);c.quadraticCurveTo(12,4,0,10);c.quadraticCurveTo(-12,4,0,-14);c.fill();c.stroke()},
     trail:(bx,by)=>x.sc.P({kind:'bubble',x:bx,y:by,vy:-20,r:R(2,4),col:'#9fd8ff',max:.4})});impact(x,'water');x.hit()}},
  {n:'바람 칼날',kind:'cast',el:'wind',col:'#5fe0a0',ms:800,async run(x){await cast(x,120,'#5fe0a0');const s=x.staff();x.snd('wind');
    const blade=(c)=>{c.scale(x.s,x.s);c.strokeStyle='rgba(120,240,180,.95)';c.lineWidth=5;c.lineCap='round';c.beginPath();c.arc(-10,0,22,-1.3,1.3);c.stroke();c.strokeStyle='#fff';c.lineWidth=2;c.stroke()};
    const a=x.T.proj(s,x.mon,{ms:300,wave:1,wamp:-40,shape:blade});x.T.proj({x:s.x,y:s.y+20},x.mon,{ms:330,wave:1,wamp:40,shape:blade});await a;impact(x,'wind');x.hit()}},
  {n:'얼음 창',kind:'cast',el:'ice',col:'#9fe4ff',ms:800,async run(x){await cast(x,150,'#9fe4ff');const s=x.staff();
    await x.T.proj(s,x.mon,{ms:200,shape:(c)=>{c.scale(x.s,x.s);c.fillStyle='rgba(200,240,255,.95)';c.strokeStyle='#5ab8e8';c.lineWidth=2;c.beginPath();c.moveTo(34,0);c.lineTo(0,-8);c.lineTo(-30,0);c.lineTo(0,8);c.closePath();c.fill();c.stroke();c.strokeStyle='#fff';c.beginPath();c.moveTo(28,0);c.lineTo(-20,0);c.stroke()},
     trail:(bx,by)=>x.sc.P({kind:'snow',x:bx,y:by,r:4,col:'#e8fbff',max:.5,vr:4})});impact(x,'ice');x.hit()}},
  {n:'화염구',kind:'cast',el:'fire',col:'#ff5a2f',ms:1000,async run(x){await cast(x,200,'#ff7a2f');const s=x.staff();x.snd('fire');
    await x.T.proj(s,x.mon,{ms:320,arc:40,shape:(c,k)=>{c.rotate(k*6);orb('#ff7a2f',16*x.s)(c,k);c.fillStyle='rgba(255,230,120,.9)';c.beginPath();c.arc(0,0,7*x.s,0,TAU);c.fill()},
     trail:(bx,by)=>{x.sc.P({kind:'ember',x:bx,y:by,vx:R(-30,30),vy:R(-40,0),r:5,grow:-3,col:'#ff7a2f',max:.4});if(Math.random()<.3)x.sc.P({kind:'smoke',x:bx,y:by,vy:-20,r:6,grow:10,col:'rgba(120,110,110,.5)',max:.6})}});
    const p=x.mon();x.T.wave(p.x,p.y,{r:130*x.s,col:'#ffb347',fill:true});x.sc.doShake(10);x.snd('explode');impact(x,'fire',1.2);x.hit()}},
  {n:'번개',kind:'cast',el:'thunder',col:'#ffe14a',ms:900,async run(x){await cast(x,220,'#ffe14a');const p=x.mon();
    x.T.bolt(p.x+R(-20,20),-10,p.x,p.y,{col:'#fff6a0',w:7*Math.min(1.6,x.s),branch:3});if(x.s>1.1)x.T.bolt(p.x+40,-10,p.x+10,p.y+10,{col:'#ffe14a',w:4});x.sc.flashSafe(.25,'#fffbd0');x.sc.doShake(8);impact(x,'thunder');x.hit();await x.wait(120)}},
  {n:'눈보라',kind:'cast',el:'ice',col:'#cfefff',ms:1100,async run(x){await cast(x,180,'#bfe8ff');const p=x.mon();x.snd('wind');x.T.vortex(p.x,p.y+20,{r:90*x.s,col:'rgba(230,248,255,.95)',dur:.75});
    for(let i=0;i<20;i++)x.sc.P({kind:'snow',x:p.x,y:p.y,r:R(3,6),col:'#ffffff',max:.8,vr:5,orb:{x:p.x,y:p.y,a:R(0,TAU),r:R(20,90)*x.s,w:R(5,8),dr:-30,fl:.6}});
    await x.wait(450);impact(x,'ice');x.hit()}},
  {n:'운석 조각',kind:'cast',el:'earth',col:'#ff9a3c',ms:1150,async run(x){await cast(x,180,'#ff9a3c');const ps=[];
    for(let i=0;i<3;i++){const dx=(i-1)*40;ps.push(x.T.proj({x:x.mon().x+260+dx,y:-40-i*20},()=>{const p=x.mon();return {x:p.x+dx*.6,y:p.y+10}},{ms:300,shape:(c)=>{c.scale(x.s,x.s);c.fillStyle='#8a5a3a';c.strokeStyle='#2b2140';c.lineWidth=2;c.beginPath();c.arc(0,0,10,0,TAU);c.fill();c.stroke();c.fillStyle='#ff9a3c';c.beginPath();c.arc(-3,-3,4,0,TAU);c.fill()},
      trail:(bx,by)=>x.sc.P({kind:'ember',x:bx,y:by,vy:-10,r:4,grow:-2,col:'#ff7a2f',max:.3})}).then(()=>{const p=x.mon();x.T.wave(p.x+dx*.6,p.y+10,{r:60,col:'#ffb347'});x.T.debris(p.x+dx*.6,p.y+10,{n:3});x.snd('hit');x.sc.doShake(5)}));await x.wait(110)}
    await Promise.all(ps);impact(x,'fire');x.hit()}},
  {n:'원소 폭발',kind:'cast',el:'dark',col:'#c86bff',ms:1350,async run(x){await cast(x,160,'#c86bff');const p=x.mon();x.T.circle(p.x,x.GY,{r:90*x.s,col:'#c86bff',dur:1.1,fl:.3,n:8});
    const cols=['#ff7a2f','#3aa0ff','#5fe0a0','#c8a060'];cols.forEach((col,i)=>{const a=i/4*TAU;x.T.proj({x:p.x+Math.cos(a)*120,y:p.y+Math.sin(a)*80},x.mon,{ms:420,shape:orb(col,10*x.s),trail:(bx,by)=>x.sc.P({x:bx,y:by,r:4,grow:-3,col,max:.3})})});
    await x.wait(430);x.T.wave(p.x,p.y,{r:150*x.s,col:'#fff',fill:true});cols.forEach(col=>x.T.burst(p.x,p.y,{n:6*x.s,col,sp:300}));x.sc.flashSafe(.2,'#f4e8ff');x.snd('explode');x.hit()}},
  {n:'메테오',kind:'cast',el:'fire',col:'#ff3b2f',ms:2000,strong:true,async run(x){x.He.act='cast';const p0=x.mon();x.T.circle(x.feet().x,x.feet().y,{r:80,col:'#ffcf4a',dur:1.6,fl:.28});x.snd('magic');x.dark(.45,300);
    x.zoom(1.07,p0.x-60,p0.y-40);await x.wait(300);x.snd('fire');
    await x.T.proj({x:x.W+60,y:-90},x.mon,{ms:760,scale:x.s,shape:(c,k)=>{c.rotate(k*4);const gr=c.createRadialGradient(0,0,4,0,0,46);gr.addColorStop(0,'#fff3b0');gr.addColorStop(.4,'#ff7a2f');gr.addColorStop(1,'rgba(255,60,30,0)');c.fillStyle=gr;c.beginPath();c.arc(0,0,46,0,TAU);c.fill();
      c.fillStyle='#7a3a2a';c.strokeStyle='#2b2140';c.lineWidth=3;c.beginPath();c.arc(0,0,22,0,TAU);c.fill();c.stroke();c.fillStyle='#ffb347';c.beginPath();c.arc(-6,-6,7,0,TAU);c.fill()},
     trail:(bx,by)=>{for(let i=0;i<2;i++)x.sc.P({kind:'ember',x:bx+R(-10,10),y:by+R(-10,10),vx:R(-40,40),vy:-30,r:9,grow:-6,col:i?'#ffcf4a':'#ff7a2f',max:.5});x.sc.P({kind:'smoke',x:bx,y:by,r:10,grow:20,col:'rgba(110,100,100,.5)',max:.8})}});
    const p=x.mon();x.T.wave(p.x,x.GY,{r:300*x.s,col:'#ffcf4a',fl:.25,w:16});x.T.wave(p.x,p.y,{r:200*x.s,col:'#ff7a2f',fill:true});x.T.debris(p.x,x.GY,{n:14});x.T.smoke(p.x,p.y,{n:8,col:'rgba(150,130,120,.7)'});
    x.sc.flashSafe(.4,'#ffe9b0');x.sc.doShake(20);x.snd('explode');impact(x,'fire',1.5);x.hit();x.dark(0,400);await x.wait(350);x.zoomBack()}}
 ];
 /* ================= 도사: 부적·기공·영수 ================= */
 const tao=[
  {n:'부적',kind:'ranged',el:'holy',col:'#fff3a8',ms:700,async run(x){await swing(x,110);x.snd('talisman');const h=x.hand();
    await x.T.proj(h,x.mon,{ms:260,arc:40,noRot:true,shape:(c,k)=>{c.scale(x.s,x.s);c.rotate(k*14);talisman(c,k)},trail:(bx,by)=>x.trail(bx,by,'#fff3a8')});
    const p=x.mon();x.T.circle(p.x,p.y,{r:46*x.s,col:'#e5484d',dur:.5,fl:1,n:5});x.T.light(p.x,p.y,{r:60,col:'#ffcf4a'});x.hit();x.He.act='idle'}},
  {n:'기공파',kind:'ranged',el:'ki',col:'#2fd6c8',ms:800,async run(x){const He=x.He;He.act='atk';He.k=0;x.snd('ki');const h=x.hand();x.T.light(h.x,h.y,{r:50,col:'#5ff0e0',dur:.3});await x.tw(140,k=>{He.k=k*.6});
    await x.T.proj(h,x.mon,{ms:260,shape:(c,k)=>{c.scale(x.s,x.s);c.strokeStyle='rgba(95,240,224,.9)';c.lineWidth=6;for(let i=0;i<3;i++){c.globalAlpha=1-i*.28;c.beginPath();c.arc(-i*14,0,16+i*4,-1.2,1.2);c.stroke()}c.globalAlpha=1;orb('#5ff0e0',10)(c,k)},
     trail:(bx,by)=>x.trail(bx,by,'#5ff0e0')});impact(x,'ki');x.hit();He.act='idle'}},
  {n:'풍뢰부',kind:'ranged',el:'thunder',col:'#7ad0ff',ms:900,async run(x){await swing(x,110);x.snd('talisman');const h=x.hand();
    await x.T.proj(h,x.mon,{ms:280,arc:30,noRot:true,shape:(c,k)=>{c.scale(x.s,x.s);c.rotate(k*12);talisman(c,k)},trail:(bx,by)=>x.sc.P({kind:'spark',x:bx,y:by,vx:R(-80,80),vy:R(-80,80),col:'#bfe6ff',max:.2})});
    const p=x.mon();x.T.vortex(p.x,p.y+20,{r:60*x.s,col:'rgba(160,240,220,.9)',dur:.45});x.T.bolt(p.x,p.y-150,p.x,p.y,{col:'#bfe6ff',w:4,branch:1});x.snd('wind');impact(x,'thunder',.8);x.hit();x.He.act='idle'}},
  {n:'연꽃 손바닥',kind:'ranged',el:'lotus',col:'#ff8ac8',ms:950,async run(x){const He=x.He;He.act='atk';await x.tw(140,k=>{He.k=k*.8});x.snd('ki');const p=x.mon();
    x.T.push(.55,k=>{const c=x.sc.c,s=(.4+Math.min(1,k*3)*.8)*x.s;c.save();c.translate(p.x-20,p.y);c.scale(s,s);c.globalAlpha=k>.6?(1-k)/.4:1;
     for(let i=0;i<8;i++){c.save();c.rotate(i/8*TAU+k);c.fillStyle=i%2?'#ffb0da':'#ff8ac8';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(22,-30,0,-62);c.quadraticCurveTo(-22,-30,0,0);c.fill();c.stroke();c.restore()}
     c.fillStyle='#ffe7a0';c.beginPath();c.arc(0,0,16,0,TAU);c.fill();c.restore()});await x.wait(200);impact(x,'lotus');x.hit();He.act='idle'}},
  {n:'청룡부',kind:'ranged',el:'water',col:'#3aa8ff',ms:1200,async run(x){await swing(x,120);x.snd('talisman');const h=x.hand();x.T.light(h.x,h.y,{r:60,col:'#3aa8ff'});x.snd('roar',{pitch:1.6,vol:.6});
    await x.T.proj({x:h.x,y:h.y-20},x.mon,{ms:520,wave:2,wamp:40,scale:1.1*x.s,shape:beast(x,'fx.tao.dragon',(c,k)=>dragon(c,k,x.sc.t)),trail:(bx,by)=>x.sc.P({kind:'bubble',x:bx,y:by,r:R(2,5),col:'#9fd8ff',max:.5,vy:-20})});
    const p=x.mon();x.T.vortex(p.x,p.y+20,{r:80*x.s,col:'rgba(120,200,255,.9)',dur:.5});impact(x,'water',1.1);x.hit();x.He.act='idle'}},
  {n:'뇌전부',kind:'ranged',el:'thunder',col:'#ffe14a',ms:1150,async run(x){await swing(x,110);x.snd('talisman');const p=x.mon(),n=4;
    for(let i=0;i<n;i++){const a=i/n*TAU;x.T.push(.75,k=>{const c=x.sc.c;c.save();c.translate(p.x+Math.cos(a+k*3)*70*x.s,p.y-120+Math.sin(a+k*3)*16);c.globalAlpha=k>.8?(1-k)*5:1;talisman(c,k);c.restore()})}
    await x.wait(420);for(let i=0;i<3;i++){x.T.bolt(p.x+(i-1)*36,p.y-120,p.x+(i-1)*12,p.y,{col:'#ffe14a',w:5,branch:1});x.snd('thunder',{vol:.6});await x.wait(60)}x.sc.flashSafe(.2,'#fffbd0');impact(x,'thunder');x.hit();x.He.act='idle'}},
  {n:'태극권',kind:'ranged',el:'ki',col:'#2b2140',ms:1150,async run(x){const He=x.He;He.act='cast';x.snd('ki');const h=x.hand();
    const yy=(c,r)=>{c.fillStyle='#fff';c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.fillStyle='#2b2140';c.beginPath();c.arc(0,0,r,-Math.PI/2,Math.PI/2);c.arc(0,r/2,r/2,Math.PI/2,-Math.PI/2,true);c.arc(0,-r/2,r/2,Math.PI/2,-Math.PI/2);c.fill();
     c.beginPath();c.arc(0,-r/2,r/7,0,TAU);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(0,r/2,r/7,0,TAU);c.fill();c.strokeStyle='#2fd6c8';c.lineWidth=3;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()};
    await x.T.proj({x:h.x,y:h.y-10},x.mon,{ms:480,noRot:true,ease:k=>k*k,shape:(c,k)=>{c.rotate(x.sc.t*10);yy(c,(24+k*14)*x.s)},trail:(bx,by)=>x.trail(bx,by,'#5ff0e0')});
    const p=x.mon();x.T.wave(p.x,p.y,{r:130*x.s,col:'#5ff0e0',fill:true});x.T.wave(p.x,p.y,{r:90*x.s,col:'#fff'});impact(x,'ki');x.hit();He.act='idle'}},
  {n:'백호참',kind:'melee',el:'steel',col:'#f6f8ff',ms:1250,async run(x){await swing(x,120);x.snd('roar',{pitch:1.3,vol:.6});const h=x.hand();
    await x.T.proj({x:h.x,y:x.GY-40},()=>{const p=x.mon();return {x:p.x-30,y:p.y+20}},{ms:380,scale:1.1*x.s,shape:beast(x,'fx.tao.tiger',(c,k)=>tiger(c,k,x.sc.t)),trail:(bx,by)=>x.sc.P({kind:'spark',x:bx-20,y:by+R(-10,10),vx:-120,r:2,col:'#d8fff8',max:.25})});
    for(let i=0;i<3;i++){const p=x.mon();x.T.streak(p.x-30+i*22,p.y-60,p.x-60+i*22,p.y+50,{col:i===1?'#5ff0e0':'#ffffff',w:9*x.s,dur:.32})}x.snd('slash');x.Mo.flash=.15;impact(x,'ki',.8);x.hit();x.He.act='idle'}},
  {n:'봉황부',kind:'ranged',el:'fire',col:'#ff7a2f',ms:1300,async run(x){await swing(x,120);x.snd('talisman');const h=x.hand();x.snd('fire',{vol:.6});
    await x.T.proj({x:h.x,y:h.y-30},x.mon,{ms:560,arc:140,scale:1.15*x.s,shape:beast(x,'fx.tao.phoenix',(c,k)=>phoenix(c,k,x.sc.t)),trail:(bx,by)=>{x.sc.P({kind:'feather',x:bx,y:by,vx:R(-30,30),vy:R(10,40),r:5,col:Math.random()<.5?'#ff7a2f':'#ffcf4a',max:.7,vr:R(-4,4)});x.sc.P({kind:'ember',x:bx,y:by,r:4,grow:-2,col:'#ffb347',max:.35})}});
    const p=x.mon();x.T.wave(p.x,p.y,{r:140*x.s,col:'#ffcf4a',fill:true});impact(x,'fire',1.2);x.hit();x.He.act='idle'}},
  {n:'천지개벽',kind:'cast',el:'holy',col:'#fff6a0',ms:2000,strong:true,async run(x){x.He.act='cast';const p0=x.mon();x.snd('magic');x.dark(.45,300);x.zoom(1.07,(x.feet().x+p0.x)/2,p0.y-20);
    x.T.circle(x.feet().x,x.feet().y,{r:80,col:'#2fd6c8',dur:1.7,fl:.28});x.T.circle(p0.x,x.GY,{r:120*x.s,col:'#ffcf4a',dur:1.4,fl:.28,n:8});await x.wait(450);
    x.T.pillar(p0.x,{w:150*x.s,dur:.9});x.snd('thunder',{vol:.6});await x.wait(200);x.T.crack(p0.x,x.GY+2,{len:150,dir:1});x.T.crack(p0.x,x.GY+2,{len:150,dir:-1});
    x.T.wave(p0.x,x.GY,{r:280*x.s,col:'#fff6a0',fl:.25,w:16});x.T.wave(p0.x,p0.y,{r:170*x.s,col:'#5ff0e0',fill:true});x.T.debris(p0.x,x.GY,{n:12,col:['#fff6a0','#c8a060']});x.sc.flashSafe(.35,'#fffbe0');x.sc.doShake(18);x.snd('explode');impact(x,'holy',1.5);x.hit();
    x.dark(0,400);await x.wait(350);x.zoomBack();x.He.act='idle'}}
 ];
 /* ================= 궁수: 시위 당김 → 발사 → 비행 → 명중 ================= */
 const shoot=(x,o)=>x.T.proj(o.from||x.bow(),o.to||x.mon,{ms:o.ms||200,arc:o.arc||0,scale:x.s,shape:arrowShape(o.col||x.glow,{glow:o.glow}),trail:o.trail||((bx,by)=>x.trail(bx,by,o.tc||'#ffffff'))});
 const archer=[
  {n:'화살',kind:'bow',el:'steel',col:'#ff9f43',ms:650,async run(x){await bowDraw(x,140);release(x);await shoot(x,{});impact(x,'steel',.7);x.hit();await x.tw(60,k=>{x.He.k=.62+k*.38});x.He.act='idle'}},
  {n:'쌍발 화살',kind:'bow',el:'steel',col:'#48c6fb',ms:750,async run(x){await bowDraw(x,140);release(x);const b=x.bow();
    const a=shoot(x,{from:{x:b.x,y:b.y-10},to:()=>{const p=x.mon();return {x:p.x,y:p.y-14}}});shoot(x,{from:{x:b.x,y:b.y+10},to:()=>{const p=x.mon();return {x:p.x,y:p.y+14}},ms:230});await a;await x.wait(30);impact(x,'steel',.8);x.hit();x.He.act='idle'}},
  {n:'독화살',kind:'bow',el:'poison',col:'#7ad84a',ms:800,async run(x){await bowDraw(x,150);release(x);await shoot(x,{col:'#7ad84a',glow:true,tc:'#b8f08a',trail:(bx,by)=>x.sc.P({kind:'bubble',x:bx,y:by,r:R(2,4),col:'#9be86a',vy:-20,max:.4})});
    const p=x.mon();x.T.smoke(p.x,p.y,{n:5,col:'rgba(150,230,110,.6)'});impact(x,'poison');x.hit();x.He.act='idle'}},
  {n:'불화살',kind:'bow',el:'fire',col:'#ff7a2f',ms:800,async run(x){await bowDraw(x,150);x.T.light(x.bow().x,x.bow().y,{r:30,col:'#ff7a2f'});release(x);
    await shoot(x,{col:'#ff7a2f',glow:true,trail:(bx,by)=>x.sc.P({kind:'ember',x:bx,y:by,vx:R(-20,20),vy:R(-30,0),r:4,grow:-2,col:'#ff9a3c',max:.35})});impact(x,'fire');x.hit();x.He.act='idle'}},
  {n:'얼음 화살',kind:'bow',el:'ice',col:'#9fe4ff',ms:800,async run(x){await bowDraw(x,150);release(x);
    await shoot(x,{col:'#bff0ff',glow:true,trail:(bx,by)=>x.sc.P({kind:'snow',x:bx,y:by,r:4,col:'#e8fbff',max:.45,vr:5})});impact(x,'ice');x.hit();x.He.act='idle'}},
  {n:'연속 사격',kind:'bow',el:'steel',col:'#ffcf4a',ms:1000,async run(x){const ps=[];for(let i=0;i<5;i++){await bowDraw(x,50);release(x);ps.push(shoot(x,{ms:180,to:()=>{const p=x.mon();return {x:p.x,y:p.y+(i-2)*10}}}).then(()=>{x.T.sparks(x.mon().x,x.mon().y,{n:3});x.Mo.flash=.08}))}
    await Promise.all(ps);impact(x,'steel');x.hit();x.He.act='idle'}},
  {n:'바람 화살',kind:'bow',el:'wind',col:'#5fe0a0',ms:900,async run(x){await bowDraw(x,150);release(x);x.snd('wind',{vol:.6});let i=0;
    await shoot(x,{col:'#5fe0a0',glow:true,ms:220,trail:(bx,by)=>{i++;const a=i*.9;x.sc.P({x:bx+Math.cos(a)*10,y:by+Math.sin(a)*10,r:3,grow:-2,col:'#b8f8d8',max:.35})}});
    x.T.wind(x.mon().x,x.mon().y,{n:6,col:'rgba(160,250,200,.95)'});impact(x,'wind');x.hit();x.He.act='idle'}},
  {n:'번개 화살',kind:'bow',el:'thunder',col:'#ffe14a',ms:950,async run(x){await bowDraw(x,150);x.T.sparks(x.bow().x,x.bow().y,{n:5,col:'#ffe14a'});release(x);
    await shoot(x,{col:'#ffe14a',glow:true,ms:160,trail:(bx,by)=>x.sc.P({kind:'spark',x:bx,y:by,vx:R(-120,120),vy:R(-120,120),col:'#fff6a0',max:.18})});
    const p=x.mon();x.T.bolt(p.x,-10,p.x,p.y,{col:'#ffe14a',w:5,branch:2});x.sc.flashSafe(.15,'#fffbd0');impact(x,'thunder');x.hit();x.He.act='idle'}},
  {n:'폭풍 사격',kind:'bow',el:'wind',col:'#8a9aff',ms:1350,async run(x){const He=x.He;He.act='atk';He.k=.5;x.snd('bowdraw');await x.wait(120);x.snd('arrow');
    const b=x.bow();for(let i=0;i<3;i++)x.T.proj(b,()=>({x:b.x+40+i*20,y:-40}),{ms:180,scale:x.s,shape:arrowShape('#cfd6ff')});
    await x.wait(220);const ps=[];const n=x.sc.Q.q<.5?6:10;for(let i=0;i<n;i++){const ox=R(-70,70);ps.push(x.T.proj({x:x.mon().x+ox-60,y:-30},()=>{const p=x.mon();return {x:p.x+ox*.6,y:p.y+R(-20,30)}},{ms:220,scale:x.s,shape:arrowShape('#8a9aff')}).then(()=>{x.T.sparks(x.mon().x+ox*.6,x.mon().y,{n:2,col:'#cfd6ff'})}));
      if(i%3===0)x.snd('arrow',{vol:.5});await x.wait(35)}await Promise.all(ps);x.T.wind(x.mon().x,x.mon().y,{n:6});impact(x,'wind');x.hit();He.act='idle'}},
  {n:'별똥별 화살',kind:'bow',el:'gold',col:'#ffd84a',ms:1900,strong:true,async run(x){const He=x.He;await bowDraw(x,260);x.T.light(x.bow().x,x.bow().y,{r:60,col:'#ffd84a',dur:.5});x.dark(.4,250);release(x);
    const p0=x.mon();x.zoom(1.06,p0.x-60,p0.y-60);
    await x.T.proj(x.bow(),()=>({x:p0.x-200,y:-60}),{ms:260,scale:x.s,shape:arrowShape('#ffd84a',{glow:true}),trail:(bx,by)=>x.sc.P({kind:'star',x:bx,y:by,r:4,col:'#fff6a0',max:.5})});
    await x.wait(140);x.snd('star');
    await x.T.proj({x:p0.x-200,y:-60},x.mon,{ms:420,scale:1.6*x.s,shape:(c,k)=>{FX.star(c,0,0,18,'#fff6a0');c.strokeStyle='#ffcf4a';c.lineWidth=2;c.stroke();arrowShape('#ffd84a',{glow:true,len:1.2})(c,k)},
     trail:(bx,by)=>{x.sc.P({kind:'star',x:bx+R(-8,8),y:by+R(-8,8),vx:R(-40,40),vy:R(-20,40),r:R(3,6),col:Math.random()<.5?'#fff6a0':'#ffcf4a',max:.7});x.sc.P({x:bx,y:by,r:10,grow:-8,col:'rgba(255,240,170,.8)',max:.35})}});
    const p=x.mon();x.T.wave(p.x,p.y,{r:200*x.s,col:'#ffd84a',fill:true});x.T.starburst(p.x,p.y,{n:16,sp:380});x.sc.flashSafe(.3,'#fff6d0');x.sc.doShake(14);x.snd('explode',{vol:.7});impact(x,'gold',1.3);x.hit();x.dark(0,400);await x.wait(300);x.zoomBack();He.act='idle'}}
 ];
 FX.SKILL={sword,mage,tao,archer};
 /* 단위별 크기·색 (일 1, 십 10, 백 100, 천 1000) */
 FX.UNIT={1:{s:1,col:null,name:''},10:{s:1.2,col:'#48c6fb',name:'십'},100:{s:1.4,col:'#c86bff',name:'백'},1000:{s:1.65,col:'#ffd84a',name:'천'}};
 /* 전직 단계 연출 이름 (보고·테스트용) */
 FX.TIER=['기본 공격','잔상','강화된 꼬리','직업 오라','날개 + 직업 마법진','전설 연출'];
 /* 스킬 하나 고르기: 값 v와 단위 m → {def, d(1~10), unit} */
 FX.pickSkill=(cls,v,m)=>{const L=FX.SKILL[cls]||FX.SKILL.sword;m=m||(v<=10?1:v>=1000?1000:v>=100?100:10);if(m===1)return {def:L[Math.max(0,Math.min(9,v-1))],d:v,unit:1};const d=Math.max(1,Math.min(9,Math.round(v/m)));return {def:L[d-1],d,unit:m}};
 /* 여러 스킬 조합의 시간 배율: 보통 공격은 0.5~1.5초, 조합은 합쳐서 약 3초 안 */
 FX.comboFactor=(cls,pick,mults)=>{if(pick.length<=1)return 1;let sum=0;pick.forEach((v,i)=>{sum+=FX.pickSkill(cls,v,mults&&mults[i]).def.ms});return Math.max(.3,Math.min(1,2700/sum))};
})(self);
