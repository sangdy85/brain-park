/* D-39 캐릭터 관절(파츠) 애니메이션
   - 파츠: tools/rig/build-rig.py 가 Klein T자 기준 그림에서 잘라 만든 머리·몸통·상완·하완(손)·허벅지·종아리(발)·치마(로브)·무기.
   - 뼈 = 중첩 Container (관절 = 부모 기준 회전 중심). 회전은 실제 관절(어깨·팔꿈치·엉덩이·무릎·목)을 중심으로 돈다.
   - 자세(pose) = 뼈별 [회전도, x, y, 가로배율, 세로배율] (T자 기준). 동작 = 자세 사이 보간(tween) 또는 스프링(오버슈트·팔로스루).
   - 2차 움직임: 치마·머리는 몸 이동 속도에 늦게 따라옴. 숨쉬기·달리기 주기는 덧씌움(additive). */
(function(g){
'use strict';
const CP=g.CP,PIXI=g.PIXI,ACX=g.ACX;const D2R=Math.PI/180;
const META=g.ACX_RIG_META||{};ACX.RIG_META=META;
const BASE='acx-art/rig/';
ACX.rigTex={};
ACX.loadRigs=async cls=>{const list=cls?[cls]:Object.keys(META);await Promise.all(list.map(async c=>{if(!META[c]||ACX.rigTex[c])return;try{ACX.rigTex[c]=await PIXI.Assets.load(BASE+META[c].img)}catch(e){console.warn('[ACX rig]',c,e)}}))};
const KEYS=['r','x','y','sx','sy'];
function rest(){return {r:0,x:0,y:0,sx:1,sy:1}}
/* 자세 합치기: base(대기) 위에 덮어쓰기. 배열 [r,x,y,sx,sy] 또는 숫자(r) */
function norm(v){if(v==null)return null;if(typeof v==='number')return {r:v};const o={};KEYS.forEach((k,i)=>{if(v[i]!=null)o[k]=v[i]});return o}
ACX.rigPose=(cls,name)=>{const L=ACX.POSES[cls]||{};const base=L.idle||{};const p=typeof name==='string'?L[name]:name;if(!p&&typeof name==='string')console.warn('[ACX] no pose',cls,name);
 const out={};for(const b in base){if(b==='z'||b==='ex')continue;out[b]=Object.assign(rest(),norm(base[b]))}for(const b in (p||{})){if(b==='z'||b==='ex')continue;out[b]=Object.assign(out[b]||rest(),norm(p[b]))}
 out.z=Object.assign({},base.z||{},(p&&p.z)||{});return out};
ACX.Rig=(cls)=>{const M=META[cls],tex=ACX.rigTex[cls];if(!M||!tex)return null;const S=M.scale;
 const root=new PIXI.Container();root.label='rig.'+cls;const bones={};const byN={};M.bones.forEach(b=>byN[b.n]=b);
 const order=[];const visit=n=>{if(bones[n])return;const b=byN[n];if(b.p&&!bones[b.p])visit(b.p);
  const c=new PIXI.Container();c.label=n;c.sortableChildren=true;const fr=b.fr;const t=new PIXI.Texture({source:tex.source,frame:new PIXI.Rectangle(fr[0],fr[1],fr[2],fr[3])});
  const s=new PIXI.Sprite(t);s.anchor.set(b.anc[0]/fr[2],b.anc[1]/fr[3]);s.zIndex=b.z;c.addChild(s);
  const par=b.p?bones[b.p]:null;const ppv=par?par.def.pv:[0,0];c.position.set(b.pv[0]-ppv[0],b.pv[1]-ppv[1]);c.zIndex=b.z;
  if(b.n==='weapon'&&b.r0)c.rotation=b.r0*D2R;
  (par?par.c:root).addChild(c);bones[n]={c,s,def:b,base:{x:c.position.x,y:c.position.y,z:b.z},cur:rest(),from:rest(),to:rest(),vel:{r:0,x:0,y:0,sx:0,sy:0},add:rest()};order.push(n)};
 M.bones.forEach(b=>visit(b.n));
 root.pivot.set(M.foot[0],M.foot[1]);root.sortableChildren=true;
 /* 실제 지지점: 몸통 뼈 위치 보정 (발이 땅에 붙도록) — 몸통이 루트라 몸통 y 이동 = 웅크림 */
 const R={cls,root,bones,meta:M,mode:'tween',tw:null,spring:null,t:0,breath:true,run:0,runPh:0,vx:0,lastX:null,sec:{skirt:0,skirtV:0,head:0,headV:0},
  /* 자세로 이동 (ms, ease) */
  to(pose,ms,ease){const P=typeof pose==='object'&&pose.__p?pose:ACX.rigPose(cls,pose);R.mode='tween';R.tw={t:0,ms:Math.max(1,ms||120),ease:typeof ease==='function'?ease:(CP.EASE[ease]||CP.EASE.out)};
   for(const n in bones){const b=bones[n];b.from=Object.assign({},b.cur);b.to=Object.assign(rest(),P[n]||rest())}R.applyZ(P.z);if(CP.clock.skipping||!(ms>0)){R.tw.t=R.tw.ms;R.step(0)}return CP.wait(ms||0)},
  /* 스프링으로 이동: 빠르게 가속해 넘쳤다가(오버슈트) 되돌아옴 */
  springTo(pose,o){o=o||{};const P=ACX.rigPose(cls,pose);R.mode='spring';R.spring={k:o.k||260,z:o.z==null?.45:o.z};for(const n in bones){const b=bones[n];b.to=Object.assign(rest(),P[n]||rest())}R.applyZ(P.z);return CP.wait(o.ms||0)},
  set(pose){const P=ACX.rigPose(cls,pose);for(const n in bones){const b=bones[n];b.cur=Object.assign(rest(),P[n]||rest());b.to=Object.assign({},b.cur);b.vel={r:0,x:0,y:0,sx:0,sy:0}}R.applyZ(P.z);R.tw=null;R.write()},
  applyZ(z){for(const n in bones){const b=bones[n];const zz=z&&z[n]!=null?z[n]:b.base.z;b.c.zIndex=zz}},
  step(dt){const s=dt/1000;R.t+=dt;if(R.run>0)R.runPh+=s*(R.runHz||9)*Math.PI;
   if(R.mode==='tween'&&R.tw){R.tw.t+=dt;const k=Math.min(1,R.tw.t/R.tw.ms),e=R.tw.ease(k);for(const n in bones){const b=bones[n];for(const q of KEYS)b.cur[q]=b.from[q]+(b.to[q]-b.from[q])*e}}
   else if(R.mode==='spring'&&s>0){const K=R.spring.k,Z=2*Math.sqrt(K)*R.spring.z;for(const n in bones){const b=bones[n];for(const q of KEYS){const a=K*(b.to[q]-b.cur[q])-Z*b.vel[q];b.vel[q]+=a*s;b.cur[q]+=b.vel[q]*s}}}
   R.write(s)},
  write(s){s=s||0;const t=R.t/1000;
   /* 숨쉬기 (대기 중만 크게) */const br=R.breath&&!ACX.rmOn()?1:0;
   /* 2차 움직임: 몸이 움직인 속도로 치마·머리가 늦게 따라옴 */const sec=R.sec;if(s>0){const tgt=Math.max(-14,Math.min(14,-R.vx*.02));sec.skirtV+=(160*(tgt-sec.skirt)-12*sec.skirtV)*s;sec.skirt+=sec.skirtV*s;const th=Math.max(-8,Math.min(8,-R.vx*.008));sec.headV+=(200*(th-sec.head)-16*sec.headV)*s;sec.head+=sec.headV*s}
   const rp=R.run>0?R.runPh:0;
   for(const n in bones){const b=bones[n],c=b.c,cur=b.cur;let r=cur.r,x=cur.x,y=cur.y,sx=cur.sx,sy=cur.sy;
    if(br){if(n==='torso'){sy*=1+Math.sin(t*2.4)*.012;y+=Math.sin(t*2.4)*1.2}if(n==='head')r+=Math.sin(t*2.4+.6)*1.2;if(n.startsWith('arm')&&n.endsWith('_up'))r+=Math.sin(t*2.4+1)*(n[3]==='F'?-1.5:1.5)}
    if(R.run>0){const a=R.run;if(n==='legF_up')r+=Math.sin(rp)*28*a;if(n==='legR_up')r-=Math.sin(rp)*28*a;if(n==='legF_lo')r+=Math.max(0,-Math.sin(rp))*30*a;if(n==='legR_lo')r+=Math.max(0,Math.sin(rp))*30*a;
     if(n==='torso')y-=Math.abs(Math.cos(rp))*6*a;if(n==='armR_up')r+=Math.sin(rp)*18*a;if(n==='skirt')r+=Math.sin(rp*2)*3*a}
    if(n==='skirt')r+=sec.skirt;if(n==='head')r+=sec.head;
    c.rotation=r*D2R;c.position.set(b.base.x+x,b.base.y+y);c.scale.set(sx,sy)}},
  /* 무기 끝 → 세계 좌표 */
  tip(which){const w=bones.weapon;if(!w)return null;const d=w.def;let p;if(which==='tips0'&&d.tips)p=d.tips[0];else if(which==='tips1'&&d.tips)p=d.tips[1];else p=d.tip||(d.tips&&d.tips[0]);if(!p)return null;
   const lx=p[0]-d.anc[0],ly=p[1]-d.anc[1];const gp=w.s.toGlobal({x:lx,y:ly});return ACX.wld.toLocal(gp)},
  boneAt(n,lx,ly){const b=bones[n];if(!b)return null;return ACX.wld.toLocal(b.c.toGlobal({x:lx||0,y:ly||0}))},
  /* 손(무기 쥔 곳) 세계 좌표 */
  hand(side){const b=bones[side==='R'?'armR_lo':'armF_lo'];if(!b)return null;const d=M.bones.find(q=>q.n===(side==='R'?'armR_lo':'armF_lo'));const w=bones.weapon&&side!=='R'?bones.weapon.def.pv:null;
   const pv=d.pv;const tgt=w||[pv[0]+(side==='R'?-50:50)*S*2,pv[1]];return ACX.wld.toLocal(b.c.toGlobal({x:tgt[0]-pv[0],y:tgt[1]-pv[1]}))}};
 R.set('idle');return R};
/* 정상 재생 속도 기준 달리기 주기 (발 구름 효과음·먼지와 맞춤) */
ACX.rigRun=(R,on,hz)=>{if(!R)return;R.run=on?1:0;R.runHz=hz||9};
})(window);
