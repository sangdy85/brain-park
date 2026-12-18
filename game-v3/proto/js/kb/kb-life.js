/* KB-07 왕국 생활·생산 애니메이션. 화면 연출만 한다: 주민·병사·수레는 그림일 뿐 자원·병력을 만들지 않는다.
   건물 상태(KB_CORE.statusOf)가 '가동' 일 때만 그 건물의 작업 연출을 켜고, 상한·창고 가득·자원 부족·파손이면 끈다. */
(function(g){
'use strict';
const KC=()=>g.BP2.KB_CORE,V=()=>g.KB_VIEW;
const rnd=(()=>{let s=12345;return ()=>((s=Math.imul(s^(s>>>15),2246822519)+0x9e3779b9|0)>>>0)/4294967296})();
const pick=a=>a[Math.floor(rnd()*a.length)];
/* 건물별 작업자 (KB-07 표) */
const JOBS={smith:[['h.smith','stand',{act:1}]],armory:[['h.worker','stand',{act:1}]],mine:[['h.miner','stand',{act:1}],['p.minecart','cart',{to:'store',hgt:22}]],
 sawmill:[['h.worker2','shuttle',{to:'store'}]],quarry:[['h.miner','stand',{act:1}],['p.cart','cart',{to:'store',hgt:22,carry:'c.stone'}]],farm:[['h.farmer','pace',{}]],
 warehouse:[['h.worker2','shuttle',{to:'prod'}]],barracks:[['h.soldier','gather',{}]],training:[['h.archer','stand',{act:0,shoot:1}],['h.soldier','stand',{act:1,dx:1}]],
 market:[['h.merchant','stand',{act:0}],['h.villager','wander',{}]],library:[['h.scholar','shuttle',{to:'palace'}],['h.kid','shuttle',{to:'market'}]],
 enchant:[['h.mage','stand',{act:1}]],guild:[['h.adventurer','exit',{}]],petcare:[['pet.a','pet',{}],['pet.b','pet',{}]],palace:[['h.soldier','patrol',{}]]};
class Life{
 constructor(view){this.v=view;this.ws=[];this.em=new Map();this.sig='';this.done=new Set();view.walkersFor=()=>this.resync(true)}
 get road(){return this.v.road}
 doorOf(key){const s=this.v.model.s;const {id}=KC().parseKey(key);if(id==='palace')return [KC().C+2,KC().C-1];const p=s.kb.pos[key];return p?KC().doorOf(id,p[0],p[1]):null}
 /* 상태가 바뀌면 필요한 작업자 목록을 다시 맞춤 */
 resync(force){const m=this.v.model;if(!m||!this.v.road)return;const st=m.st||{};const want=[];const lv=this.v.palaceLv();const low=this.v.lowfx;
  for(const [key,S] of Object.entries(st)){const {id}=KC().parseKey(key);if(!S||S.st==='none')continue;
   if(S.st==='build'||S.st==='upgrade'||S.st==='repair'){want.push([key,'site',0,S.st==='repair'?'h.worker':'h.worker',{act:1}]);if(!low)want.push([key,'site',1,'h.worker2',{act:1,dx:1}])}
   if(S.st==='broken'||S.st==='build'||S.st==='repair')continue;const on=KC().ANIM_ON.has(S.st)||(S.st==='upgrade'&&KC().ANIM_ON.has(S.upg.st));if(!on||S.prodStop)continue;
   (JOBS[id]||[]).forEach((j,n)=>{if(low&&n>0)return;if(id==='barracks'&&S.troops&&S.troops[0]<5)return;want.push([key,j[1],n,j[0],j[2]])})}
  const amb=low?2:Math.min(16,3+lv*2);for(let n=0;n<amb;n++)want.push(['~','wander',n,pick(['h.villager','h.villager2','h.kid','h.villager']),{}]);
  const sig=want.map(w=>w.slice(0,3).join(':')).join('|');if(!force&&sig===this.sig)return;this.sig=sig;
  const keep=new Map(this.ws.map(w=>[w.uid,w]));const out=[];
  for(const [key,beh,n,art,o] of want){const uid=key+':'+beh+':'+n;let w=keep.get(uid);if(w&&!force){out.push(w);continue}w=this.spawn(uid,key,beh,art,o);if(w)out.push(w)}
  this.ws=out;this.v.walkers=out}
 spawn(uid,key,beh,art,o){const d=key==='~'?this.randRoad():this.doorOf(key);if(!d)return null;const w={uid,key,beh,art:this.artOf(art),wx:d[0]+.5,wy:d[1]+.5,path:null,pi:0,speed:.9+rnd()*.5,ph:rnd()*9,moving:false,wait:rnd()*2,hgt:o.hgt||30,o,home:d,flip:rnd()<.5,act:!!o.act};
  if(beh==='stand'||beh==='site'){const S=this.v.model.st[key];const p=this.v.model.s.kb.pos[key]||KC().PALACE_AT;const f=KC().footOf(KC().parseKey(key).id);
   if(beh==='site'){w.wx=p[0]+f+.2-(o.dx?f*.55:0);w.wy=p[1]+f+.25-(o.dx?0:f*.4);w.flip=!o.dx}else{w.wx=d[0]+.5+(o.dx||0)*.6;w.wy=d[1]+.35;w.flip=!!o.dx}}
  if(beh==='pet'){w.hgt=22}return w}
 artOf(a){if(a==='pet.a')return V().has('pet.fox.baby')?'pet.fox.baby':'h.kid';if(a==='pet.b')return V().has('pet.griffin.baby')?'pet.griffin.baby':'pet.fox.baby';return a}
 randRoad(){const r=[...(this.road||new Map()).keys()];if(!r.length)return [KC().C+3,KC().C];return r[Math.floor(rnd()*r.length)].split(',').map(Number)}
 target(w){const s=this.v.model.s;const keys=Object.keys(s.kb.pos);const find=ids=>{for(const k of keys){const {id}=KC().parseKey(k);if(ids.includes(id))return this.doorOf(k)}return null};
  if(w.o.to==='store')return find(['warehouse'])||[KC().C+2,KC().C-1];if(w.o.to==='prod')return find(['sawmill','quarry','mine','farm'])||[KC().C+2,KC().C];
  if(w.o.to==='market')return find(['market'])||[KC().C+2,KC().C-1];if(w.o.to==='palace')return [KC().C+2,KC().C-1];return this.randRoad()}
 go(w,to){const from=[Math.floor(w.wx),Math.floor(w.wy)];const p=KC().pathOn(this.road,from,to);if(!p||p.length<2){w.path=null;return false}w.path=p;w.pi=1;w.moving=true;return true}
 step(dt){const v=this.v;const t=v.t;for(const w of this.ws){w.ph+=dt;if(w.hidden){w.wait-=dt;if(w.wait<=0){w.hidden=false;w.back=true;this.go(w,w.home)}continue}
   if(w.path){const [tx,ty]=w.path[w.pi];const gx=tx+.5,gy=ty+.5;const dx=gx-w.wx,dy=gy-w.wy;const d=Math.hypot(dx,dy);const sp=w.speed*dt*(w.beh==='cart'?1.3:1);
    if(d<=sp){w.wx=gx;w.wy=gy;w.pi++;if(w.pi>=w.path.length){w.path=null;w.moving=false;w.wait=1+rnd()*2.5;this.arrive(w)}}else{w.wx+=dx/d*sp;w.wy+=dy/d*sp;const sdx=(dx-dy);if(Math.abs(sdx)>.01)w.flip=sdx<0}continue}
   w.wait-=dt;if(w.wait>0){if(w.o.shoot&&v.anim&&!v.lowfx&&rnd()<dt*.7)this.shoot(w);continue}
   switch(w.beh){case 'wander':this.go(w,this.randRoad())||(w.wait=2);break;
    case 'shuttle':case 'cart':{const t2=w.atB?w.home:this.target(w);w.atB=!w.atB;if(w.beh==='cart'||w.art==='h.worker2')w.carry=w.atB?(w.o.carry||(w.key.startsWith('sawmill')?null:null)):null;this.go(w,t2)||(w.wait=3);break}
    case 'pace':{const h=w.home;const alt=[h[0]+(w.atB?0:2),h[1]];w.atB=!w.atB;const ok=this.road.has(alt[0]+','+alt[1]);this.go(w,ok?alt:h)||(w.wait=2,w.act=!w.act);break}
    case 'gather':{const rally=[KC().C+3+(w.uid.length%3),KC().C-1+(rnd()<.5?1:0)];w.atB=!w.atB;this.go(w,w.atB?rally:w.home)||(w.wait=3);break}
    case 'exit':{const gate=[KC().terr(v.palaceLv()).x1-1,KC().C];if(!w.back){this.go(w,gate)||(w.wait=3)}else{w.back=false;w.wait=4}break}
    case 'patrol':{const tt=KC().terr(v.palaceLv());const a=[tt.x1-2,KC().C-1],b=[KC().C+2,KC().C];w.atB=!w.atB;this.go(w,w.atB?a:b)||(w.wait=2);break}
    case 'pet':{const h=w.home;const nx=h[0]+(rnd()*2-1)*1.2,ny=h[1]+(rnd()*.8);w.wx=w.wx*.7+(nx+.5)*.3;w.wy=w.wy*.7+(ny+.5)*.3;w.wait=.8+rnd()*1.5;w.moving=true;setTimeout(()=>w.moving=false,500);break}
    default:w.wait=1+rnd()*2}}}
 arrive(w){if(w.beh==='exit'&&!w.back){w.hidden=true;w.wait=6+rnd()*6}}
 shoot(w){const [X,Y]=V().iso(w.wx,w.wy);this.v.fx.add({kind:'arrow',X,Y:Y-18,vx:90,vy:-20,g:60,life:.7,sz:26,a:1})}
 /* 생산 효과 (화면 안, 가동 중인 건물만) */
 emit(dt){const v=this.v;if(!v.anim||v.z<.45)return;const m=v.model;const low=v.lowfx;const rate=low?.35:1;
  for(const o of v.static){if(o.kind!=='b'||!o.box)continue;const S=m.st[o.key];if(!S)continue;const b=o.box;if(b[2]<0||b[0]>v.W||b[3]<0||b[1]>v.H)continue;
   const W=(sx,sy)=>v.toWorld(sx,sy);const bw=b[2]-b[0],bh=b[3]-b[1];
   if(S.st==='build'||S.st==='upgrade'||S.st==='repair'){if(rnd()<dt*2.5*rate){const [X,Y]=W(b[0]+bw*(.3+rnd()*.4),b[3]-bh*.25);v.fx.add({kind:rnd()<.5?'smoke':'spark',X,Y,vx:(rnd()-.5)*20,vy:-15,life:1.2,sz:rnd()<.5?18:3,c:'230,210,170',a:.8})}continue}
   if(S.st==='broken'){if(rnd()<dt*1.6*rate){const [X,Y]=W(b[0]+bw*(.35+rnd()*.3),b[1]+bh*.35);v.fx.add({kind:'smoke',X,Y,vx:(rnd()-.5)*8,vy:-18,life:2.2,sz:26,a:.9})}continue}
   const on=(KC().ANIM_ON.has(S.st)||(S.st==='upgrade'&&KC().ANIM_ON.has(S.upg.st)))&&!S.prodStop;if(!on)continue;
   const id=o.id;const chim=()=>W(b[0]+bw*.6,b[1]+bh*.12);const door=()=>W(b[0]+bw*.36,b[3]-bh*.2);
   if((id==='smith'||id==='armory')&&rnd()<dt*3*rate){const [X,Y]=door();for(let i=0;i<3;i++)v.fx.add({kind:'spark',X:X+(rnd()-.5)*6,Y,vx:(rnd()-.5)*70,vy:-40-rnd()*50,g:160,life:.5+rnd()*.3,sz:2.2,c:id==='smith'?'255,170,60':'200,230,255'})}
   if((id==='smith'||id==='sawmill'||id==='farm'||id==='palace'&&S.lv>=3)&&!low&&rnd()<dt*.9){const [X,Y]=chim();v.fx.add({kind:'smoke',X,Y,vx:6+rnd()*6,vy:-16,life:2.6,sz:16,a:.7})}
   if(id==='quarry'&&rnd()<dt*1.5*rate){const [X,Y]=door();v.fx.add({kind:'smoke',X,Y,vx:(rnd()-.5)*12,vy:-8,life:1,sz:12,a:.6})}
   if(id==='enchant'){if(!o._mg||o._mg.t>=o._mg.life){const [X,Y]=W(b[0]+bw*.5,b[3]-bh*.12);o._mg={kind:'magic',X,Y,life:3,sz:bw*.9/v.z,a:.9};v.fx.p.push(Object.assign({t:0,vx:0,vy:0,g:0},o._mg));o._mg=v.fx.p[v.fx.p.length-1]}
    if(rnd()<dt*2*rate){const [X,Y]=W(b[0]+bw*rnd(),b[1]+bh*(.2+rnd()*.5));v.fx.add({kind:'sparkle',X,Y,vy:-10,life:1,sz:14,a:.9})}}
   if(id==='sawmill'&&rnd()<dt*2*rate){const [X,Y]=door();v.fx.add({kind:'spark',X,Y,vx:(rnd()-.5)*50,vy:-30,g:120,life:.6,sz:2,c:'230,190,120'})}
   if(id==='petcare'&&rnd()<dt*.6*rate){const [X,Y]=W(b[0]+bw*(.3+rnd()*.4),b[1]+bh*.3);v.fx.add({kind:'sparkle',X,Y,vy:-14,life:1.2,sz:12,c:'255,150,200'})}}}
 /* 건설 완료 연출 (기존 효과음 build.done + 먼지·빛·완료 표시) */
 complete(key){const o=this.v.static.find(x=>x.key===key);if(!o)return;const [X,Y]=V().iso(o.x+o.f/2,o.y+o.f/2);const fx=this.v.fx;
  for(let i=0;i<22;i++){const a=rnd()*7;fx.add({kind:'smoke',X:X+Math.cos(a)*20,Y:Y+Math.sin(a)*10,vx:Math.cos(a)*40,vy:Math.sin(a)*20-10,life:1.4,sz:22,a:.8})}
  for(let i=0;i<16;i++)fx.add({kind:'spark',X,Y:Y-30,vx:(rnd()-.5)*120,vy:-60-rnd()*80,g:120,life:1.1,sz:3,c:'255,235,150'});
  fx.add({kind:'ring',X,Y,life:.9,sz:o.f*40,a:1});fx.add({kind:'sparkle',X,Y:Y-o.f*28,life:1.2,sz:o.f*36,a:1})}
}
g.KB_LIFE={Life,JOBS};
})(window);
