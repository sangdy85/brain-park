/* 마법사 필살기 메테오 (사용자 시트 「해골을 향한 메테오 소환」 2026-12-18, 검수중 · 시험판 전용). 도구: work/meteor/install_mt.py
   몸(2차, 사용자 12-18 01:15Z 시트 01~05 자세 따라 다시): 01 대기(지팡이 세움·손바닥) → 02 마력 모으기 → 03 지팡이 하늘로·다른 손 펼침+발밑 마법진 → 04 하늘 겨눔(하늘 마법진)
       → 05 앞으로 내밀어 운석 유도 → 06·07 착탄 중 자세 유지(두 장 번갈아) → 08 = 01 → 대기. 얼굴·옷·지팡이 디자인 = 공식 원화 기준으로 새로 그림(1차는 work/meteor/bak-v1).
   이펙트: 발밑 마법진, 하늘 마법진, 운석(A/B 번갈아), 착탄 폭발, 대상마다 화염·연기 기둥, 불탄 구덩이·연기(서서히 사라짐). 컷인 = 공식 마법사 얼굴.
   타임라인(acx-sk-mage.js mage_meteor)의 시점·피해 판정·효과음·대상은 그대로. 바뀌는 것은 그림뿐. 미니게임 실패=기존, 약함=강화 파이어볼 연출(기존 대체 그대로).
   3차(사용자 12-18 01:54Z "마법사 주변의 기가 모이고 바닥에 마법진이 그려지는 효과… 2,3번 사이에 중간모션… 4,5번과 사이에도"):
       02→2b→03, 04→4b→05 중간 자세 추가 · 지팡이 수정 주위 보라·주황 소용돌이가 안으로 모임(swirl) · 몸 주위 빛기둥·회오리(aura) · 발밑 마법진이 원을 따라 그려지며 펼쳐짐. 2차는 work/meteor/bak-v2.
   ?mt=0 또는 ?c7=0 이면 이전 연출. */
(function(g){if(/[?&](c7|mt)=0/.test(location.search))return;
const A={"cp.hero.mage.c7mt1": {"f": "../game/lab/art/c7/c7.mage.mt1.webp", "w": 696, "h": 696, "b": [0.3578, 0.3491, 0.7989, 0.9483], "rh": 0.5718, "c7": "mt1"}, "cp.hero.mage.c7mt2": {"f": "../game/lab/art/c7/c7.mage.mt2.webp", "w": 696, "h": 696, "b": [0.398, 0.4095, 0.9741, 0.9483], "rh": 0.5718, "c7": "mt2"}, "cp.hero.mage.c7mt2b": {"f": "../game/lab/art/c7/c7.mage.mt2b.webp", "w": 696, "h": 696, "b": [0.2457, 0.3132, 0.7112, 0.9483], "rh": 0.5718, "c7": "mt2b"}, "cp.hero.mage.c7mt3": {"f": "../game/lab/art/c7/c7.mage.mt3.webp", "w": 696, "h": 696, "b": [0.2974, 0.2859, 0.7198, 0.9483], "rh": 0.5718, "c7": "mt3"}, "cp.hero.mage.c7mt4": {"f": "../game/lab/art/c7/c7.mage.mt4.webp", "w": 696, "h": 696, "b": [0.3678, 0.3621, 0.8894, 0.9483], "rh": 0.5718, "c7": "mt4"}, "cp.hero.mage.c7mt4b": {"f": "../game/lab/art/c7/c7.mage.mt4b.webp", "w": 696, "h": 696, "b": [0.1724, 0.3922, 0.8779, 0.9483], "rh": 0.5718, "c7": "mt4b"}, "cp.hero.mage.c7mt5": {"f": "../game/lab/art/c7/c7.mage.mt5.webp", "w": 696, "h": 696, "b": [0.2141, 0.4368, 0.842, 0.9497], "rh": 0.5718, "c7": "mt5"}, "cp.hero.mage.c7mt6": {"f": "../game/lab/art/c7/c7.mage.mt6.webp", "w": 722, "h": 696, "b": [0.3781, 0.4296, 0.9848, 0.9497], "rh": 0.5718, "c7": "mt6"}, "cp.hero.mage.c7mt7": {"f": "../game/lab/art/c7/c7.mage.mt7.webp", "w": 722, "h": 696, "b": [0.3781, 0.4353, 0.9848, 0.9497], "rh": 0.5718, "c7": "mt7"}};const F={"cp.hero.mage.c7mt1": [0.5, 0.9497], "cp.hero.mage.c7mt2": [0.5, 0.9497], "cp.hero.mage.c7mt2b": [0.5, 0.9497], "cp.hero.mage.c7mt3": [0.5, 0.9497], "cp.hero.mage.c7mt4": [0.5, 0.9497], "cp.hero.mage.c7mt4b": [0.5, 0.9497], "cp.hero.mage.c7mt5": [0.5, 0.9497], "cp.hero.mage.c7mt6": [0.482, 0.9497], "cp.hero.mage.c7mt7": [0.482, 0.9497]};const O={"cp.hero.mage.c7mt1": [0.155, 0.135], "cp.hero.mage.c7mt2": [0.85, 0.149], "cp.hero.mage.c7mt2b": [0.135, 0.1], "cp.hero.mage.c7mt3": [0.278, 0.081], "cp.hero.mage.c7mt4": [0.875, 0.107], "cp.hero.mage.c7mt4b": [0.876, 0.141], "cp.hero.mage.c7mt5": [0.875, 0.541], "cp.hero.mage.c7mt6": [0.894, 0.594], "cp.hero.mage.c7mt7": [0.894, 0.596]};const FX={"cp.fx.mt.gcircle": {"f": "../../art/c7/c7.mt.gcircle.webp", "wh": [939, 628], "an": [0.506, 0.735], "ang": 0}, "cp.fx.mt.scircle": {"f": "../../art/c7/c7.mt.scircle.webp", "wh": [956, 738], "an": [0.5, 0.5], "ang": 0}, "cp.fx.mt.rockA": {"f": "../../art/c7/c7.mt.rockA.webp", "wh": [879, 704], "an": [0.876, 0.87], "ang": 0.886}, "cp.fx.mt.rockB": {"f": "../../art/c7/c7.mt.rockB.webp", "wh": [884, 724], "an": [0.898, 0.887], "ang": 0.874}, "cp.fx.mt.impact": {"f": "../../art/c7/c7.mt.impact.webp", "wh": [989, 952], "an": [0.575, 0.734], "ang": 0}, "cp.fx.mt.pillar": {"f": "../../art/c7/c7.mt.pillar.webp", "wh": [939, 949], "an": [0.58, 0.738], "ang": 0}, "cp.fx.mt.crater": {"f": "../../art/c7/c7.mt.crater.webp", "wh": [805, 787], "an": [0.492, 0.809], "ang": 0}, "cp.cut.mage.mt": {"f": "../../art/c7/c7.cut.mage.ult.webp", "wh": [870, 960]}, "cp.fx.mt.swirl": {"f": "../../art/c7/c7.mt.swirl.webp", "wh": [585, 709], "an": [0.518, 0.489], "ang": 0}, "cp.fx.mt.aura": {"f": "../../art/c7/c7.mt.aura.webp", "wh": [657, 1008], "an": [0.466, 0.884], "ang": 0}};
g.V31_ART=Object.assign(g.V31_ART||{},A);g.CP_ART=g.CP_ART||{};
for(const k in A){g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},{f:A[k].f,b:A[k].b,rh:A[k].rh,o:O[k],face:'right',c7:A[k].c7})}
for(const k in FX){g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},{f:FX[k].f})}
g.CP_FOOT=Object.assign(g.CP_FOOT||{},F);if(g.CP&&g.CP.FOOT)Object.assign(g.CP.FOOT,F);
const FACE={};for(const k in A)FACE[k]='right';if(g.CP_FACE)Object.assign(g.CP_FACE,FACE);if(g.CP&&g.CP.FACE)Object.assign(g.CP.FACE,FACE);
for(const k in A){if(g.ART_META&&g.ART_META[k])delete g.ART_META[k];if(g.V33B_BLADE)delete g.V33B_BLADE[k]}
const C7=g.C7;if(!C7||!C7.MAP||!C7.HOOK||!g.CP)return;const CP=g.CP;
/* 컷인: 보라 후드 인물 → 공식 마법사 얼굴 */
const cut0=CP.cutin;CP.cutin=function(T,o){if(o&&o.img==='cp.cut.mage.ult')o=Object.assign({},o,{img:'cp.cut.mage.mt'});return cut0.call(this,T,o)};
const set=(H,n)=>{if(H&&H.pose&&g.CP_ART['cp.hero.mage.'+n]){H.pose(n);(C7.log||[]).push([Math.round(CP.clock.t),'mage',n])}};
const ACXg=()=>g.ACX&&g.ACX.active?g.ACX:null;
const tex=k=>{const X=ACXg();return X&&X.artTex?X.artTex(k):null};
const log=t=>(C7.log||[]).push([Math.round(CP.clock.t),'fx',t]);
const preload=()=>Object.keys(FX).forEach(k=>{if(k.startsWith('cp.fx.'))tex(k)});
/* 그림 한 장 띄우기: x,y = 그림의 기준점(an) 자리, w = 그림 너비(px). in/out = 나타남·사라짐 ms */
function spr(k,o){const X=ACXg();if(!X)return null;const t=tex(k);if(!t)return null;const s=new g.PIXI.Sprite(t);const an=FX[k].an||[.5,.5];s.anchor.set(an[0],an[1]);s.position.set(o.x,o.y);
 const sc=o.w/FX[k].wh[0];s.scale.set(sc);s.alpha=0;if(o.blend)s.blendMode=o.blend;X.L[o.layer||'impact'].addChild(s);const fi=o.fin||120,fo=o.fout||300,ms=o.ms;
 const f=X.addFx({obj:s,ms,upd:()=>{const t=f.t;s.alpha=(o.alpha||1)*Math.min(1,t/fi)*Math.min(1,Math.max(0,(ms-t)/fo));if(o.s0){const k2=Math.min(1,t/(o.sMs||fi));s.scale.set(sc*(o.s0+(1-o.s0)*(1-Math.pow(1-k2,3))))}
  if(o.pulse)s.scale.y=sc*(1+.03*Math.sin(t/90))},done:()=>{try{s.destroy()}catch(e){}}});log(k.slice(9));return s}
/* 원래 그림 일부만 건너뛰기(빛·흔들림·불씨·피격 판정은 그대로) */
function without(re,fn){const X=ACXg();if(!X)return fn();const K=X.K,fb=X.fb,img=K.img;const skip=n=>re.test(String(n));
 X.fb=(id,o)=>skip(id)?null:fb(id,o);K.img=(n,o)=>skip(n)?null:img(n,o);try{return fn()}finally{X.fb=fb;K.img=img}}
/* 3차 기 모으기: 지팡이 수정 주위 소용돌이(돌며 안으로 줄어듦, 수정 따라감) */
function swirl(X,H){const t=tex('cp.fx.mt.swirl');if(!t)return;const K=X.K,q=K.G(H),FXs=FX['cp.fx.mt.swirl'];const ms=1050;
 const mk=(rot0,dir,sc0,al)=>{const s=new g.PIXI.Sprite(t);s.anchor.set(FXs.an[0],FXs.an[1]);s.blendMode='add';s.alpha=0;X.L.frontP.addChild(s);const base=q.h*1.15/FXs.wh[0];
  const f=X.addFx({obj:s,ms,upd:()=>{const k=f.t/ms,p=K.tip(H)||q.hand;s.position.set(p.x,p.y);s.rotation=rot0+dir*k*4.2;s.scale.set(base*sc0*(1.25-.75*k));s.alpha=al*Math.min(1,f.t/160)*Math.min(1,(ms-f.t)/220)},done:()=>{try{s.destroy()}catch(e){}}})};
 mk(0,1,1,1);mk(2.4,1,.75,.8);
 const gl=new g.PIXI.Sprite(X.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=0xc9a2ff;gl.alpha=0;X.L.frontP.addChild(gl);
 const f=X.addFx({obj:gl,ms,upd:()=>{const k=f.t/ms,p=K.tip(H)||q.hand;gl.position.set(p.x,p.y);gl.scale.set(q.h*(.25+.35*k)/64);gl.alpha=.85*Math.min(1,f.t/200)*Math.min(1,(ms-f.t)/200)},done:()=>{try{gl.destroy()}catch(e){}}});log('mt.swirl')}
/* 3차 몸 주위 빛기둥·회오리(뒤), 03 부터 하늘 마법진까지 */
function aura(X,H){const q=X.K.G(H);spr('cp.fx.mt.aura',{x:q.foot.x,y:q.foot.y+q.h*.02,w:q.h*1.05,ms:1000,fin:160,fout:320,s0:.55,sMs:260,layer:'backP',blend:'add',alpha:.95,pulse:1})}
/* 3차 발밑 마법진: 원을 따라 그려지며 펼쳐지고(0.45초) 천천히 돌다 운석 낙하 뒤 사라짐 */
function circle(X,H){const t=tex('cp.fx.mt.gcircle');if(!t)return;const q=X.K.G(H),FXc=FX['cp.fx.mt.gcircle'];const s=new g.PIXI.Sprite(t);s.anchor.set(FXc.an[0],FXc.an[1]);s.blendMode='add';
 const w=q.h*1.55,sc=w/FXc.wh[0];s.scale.set(sc);s.position.set(q.foot.x,q.foot.y);X.L.ground.addChild(s);const m=new g.PIXI.Graphics();X.L.ground.addChild(m);s.mask=m;const R=w*1.2,ms=1550,a0=-Math.PI/2;
 const f=X.addFx({obj:s,ms,upd:()=>{const k=Math.min(1,f.t/450);m.clear();if(k<1){m.moveTo(s.x,s.y).arc(s.x,s.y,R,a0,a0+k*Math.PI*2+.001).lineTo(s.x,s.y).fill({color:0xffffff})}else{m.rect(s.x-R,s.y-R,R*2,R*2).fill({color:0xffffff})}
   s.alpha=Math.min(1,f.t/120)*Math.min(1,Math.max(0,(ms-f.t)/350))*(1+.06*Math.sin(f.t/80));s.scale.y=sc*(1+.03*Math.sin(f.t/90))},done:()=>{try{s.mask=null;m.destroy();s.destroy()}catch(e){}}});log('mt.gcircle(그려짐)')}
let jit=null;
C7.MAP.mage_meteor={summon:'c7mt2',plant:'c7mt1',idle:'c7fbready'};
C7.HOOK.mage_meteor={
 '컷인':(T,f)=>{preload();set(T.hero,'c7mt1');return f()},
 '소환 자세':async(T,f)=>{f();const H=T.hero;set(H,'c7mt2');const X=ACXg();if(X){swirl(X,H);circle(X,H)}
  await CP.wait(120);set(H,'c7mt2b');await CP.wait(130);set(H,'c7mt3');if(X)aura(X,H)},
 '하늘 마법진':(T,f)=>{const r=without(/^tex\.circle\.|^ult\.mage\.06$/,f);const X=ACXg();if(X){const H=T.hero,K=X.K,all=K.tgts(T),tq=K.G(T.primary);
   const cx=all.reduce((s,a)=>s+K.G(a).c.x,0)/all.length,gy=all.reduce((s,a)=>s+K.G(a).foot.y,0)/all.length;const sx=Math.min(X.W-tq.h*1.25,cx+tq.h*.1),sy=Math.max(tq.h*.7,gy-tq.h*1.7);
   spr('cp.fx.mt.scircle',{x:sx,y:sy,w:tq.h*2.5,ms:1500,fin:260,fout:260,s0:.2,sMs:400,layer:'bg',blend:'add',pulse:1});CP.wait(250).then(()=>{set(H,'c7mt4');return CP.wait(200)}).then(()=>{if(H.key==='cp.hero.mage.c7mt4'||!H.key)set(H,'c7mt4b')})}return r},
 '운석 낙하':(T,f)=>{const X=ACXg();let r;const H=T.hero;set(H,'c7mt5');
  if(X){const K=X.K,pj=K.proj;const tq=K.G(T.primary);K.proj=o=>{K.proj=pj;return pj(Object.assign({},o,{w:0,rotate:true,head:c=>{const s=new g.PIXI.Sprite(g.PIXI.Texture.EMPTY);const an=FX['cp.fx.mt.rockA'].an;s.anchor.set(an[0],an[1]);
     s.rotation=-FX['cp.fx.mt.rockA'].ang;s.scale.set(tq.h*2.2/FX['cp.fx.mt.rockA'].wh[0]);c.addChild(s);const gl=new g.PIXI.Sprite(X.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=0xff8a3a;gl.alpha=.6;gl.scale.set(tq.h*1.2/64);c.addChildAt(gl,0);
     let i=-1;const fx=X.addFx({obj:s,ms:1e9,upd:()=>{if(!c.parent||c.destroyed){fx.kill=1;return}const j=Math.floor(fx.t/90)%2;if(j!==i){const t=tex(j?'cp.fx.mt.rockB':'cp.fx.mt.rockA');if(t){s.texture=t;i=j}}}});log('mt.rock A/B')}}))};
   try{r=f()}finally{K.proj=pj}}else r=f();return r},
 '충돌 대폭발':(T,f)=>{const r=without(/^ult\.mage\.(00|08)$/,f);const X=ACXg();const H=T.hero;set(H,'c7mt6');
  if(X){const K=X.K,all=K.tgts(T),tq=K.G(T.primary);const cx=all.reduce((s,a)=>s+K.G(a).c.x,0)/all.length,gy=all.reduce((s,a)=>s+K.G(a).foot.y,0)/all.length;
   spr('cp.fx.mt.impact',{x:cx,y:gy,w:tq.h*2.5,ms:620,fin:40,fout:260,s0:.5,sMs:140,layer:'frontP'})}
  const my=jit={};(async()=>{for(let k=1;k<=3;k++){await CP.wait(170);if(jit!==my)return;set(H,k%2?'c7mt7':'c7mt6')}})();return r},
 '화염 기둥':(T,f)=>{let at=null;const X=ACXg();if(!X)return f();const K=X.K,img=K.img;K.img=(n,o)=>{if(n==='cp.fx.fire.pillar'){at=o;return null}return img(n,o)};let r;try{r=f()}finally{K.img=img}
  if(at)spr('cp.fx.mt.pillar',{x:at.x,y:at.y,w:at.size*.62,ms:900,fin:80,fout:380,s0:.45,sMs:200,layer:'impact'});return r},
 '잔불·연기':(T,f)=>{const r=f();const X=ACXg();if(X){const K=X.K;for(const a of K.tgts(T)){const q=K.G(a);spr('cp.fx.mt.crater',{x:q.c.x,y:q.foot.y+q.h*.02,w:q.h*1.15,ms:1700,fin:200,fout:900,layer:'ground',alpha:.9})}}return r},
 '마무리 자세(지팡이 내리꽂기)':(T,f)=>{jit=null;const r=f();set(T.hero,'c7mt1');return r},
 '대기':(T,f)=>{const r=f();set(T.hero,'c7fbready');return r}};
g.C7_MT={A,O,FX};})(self);
