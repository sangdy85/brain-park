/* 마법사 강화 파이어볼 (사용자 시트 「파이어볼 스킬 애니메이션 레퍼런스」 승인 전달 2026-12-17, 검수중 · 시험판 전용). 도구: work/fireball/install_bf.py
   몸 7자세: 1 시전 준비 → 2 마력 응집 → 3 구체 성장 → 4 전방 투사 자세 → 5 발사 → 6 전진 → 7 후딜레이 (얼굴·옷·지팡이 = 공식 원화, 앞팔만 새로)
   투사체: 손바닥 앞에서 화염구 생성(기존) → A~D 4프레임 반복으로 목표까지 비행 → 명중 순간 E~H 폭발 → 몬스터 기존 피격 반응.
   타임라인(acx-sk-mage.js fireballBuild(true))의 타격 시점·피해 판정·효과음은 그대로. 바뀌는 것은 그림뿐.
   ?fbp=0 또는 ?c7=0 이면 이전 연출. 메테오(약할 때 강화 파이어볼로 대체되는 경우 포함)도 같은 그림을 씀. */
(function(g){if(/[?&](c7|fbp)=0/.test(location.search))return;
const A={"cp.hero.mage.c7bf1": {"f": "../game/lab/art/c7/c7.mage.bf1.webp", "w": 696, "h": 696, "b": [0.2974, 0.3764, 0.8693, 0.9497], "rh": 0.5718, "c7": "bf1"}, "cp.hero.mage.c7bf2": {"f": "../game/lab/art/c7/c7.mage.bf2.webp", "w": 696, "h": 696, "b": [0.2989, 0.3764, 0.8506, 0.9497], "rh": 0.5718, "c7": "bf2"}, "cp.hero.mage.c7bf3": {"f": "../game/lab/art/c7/c7.mage.bf3.webp", "w": 696, "h": 696, "b": [0.2989, 0.3764, 0.8434, 0.9497], "rh": 0.5718, "c7": "bf3"}, "cp.hero.mage.c7bf4": {"f": "../game/lab/art/c7/c7.mage.bf4.webp", "w": 696, "h": 696, "b": [0.2989, 0.3764, 0.8376, 0.954], "rh": 0.5718, "c7": "bf4"}, "cp.hero.mage.c7bf5": {"f": "../game/lab/art/c7/c7.mage.bf5.webp", "w": 696, "h": 696, "b": [0.2989, 0.3764, 0.8305, 0.9626], "rh": 0.5718, "c7": "bf5"}, "cp.hero.mage.c7bf6": {"f": "../game/lab/art/c7/c7.mage.bf6.webp", "w": 696, "h": 696, "b": [0.2989, 0.3764, 0.8362, 0.954], "rh": 0.5718, "c7": "bf6"}, "cp.hero.mage.c7bf7": {"f": "../game/lab/art/c7/c7.mage.bf7.webp", "w": 696, "h": 696, "b": [0.2945, 0.3764, 0.8721, 0.9497], "rh": 0.5718, "c7": "bf7"}};const F={"cp.hero.mage.c7bf1": [0.5, 0.9497], "cp.hero.mage.c7bf2": [0.5, 0.9497], "cp.hero.mage.c7bf3": [0.5, 0.9497], "cp.hero.mage.c7bf4": [0.5, 0.9497], "cp.hero.mage.c7bf5": [0.5, 0.9497], "cp.hero.mage.c7bf6": [0.5, 0.9497], "cp.hero.mage.c7bf7": [0.5, 0.9497]};const O={"cp.hero.mage.c7bf1": [0.847, 0.506], "cp.hero.mage.c7bf2": [0.906, 0.476], "cp.hero.mage.c7bf3": [0.929, 0.466], "cp.hero.mage.c7bf4": [0.944, 0.453], "cp.hero.mage.c7bf5": [0.968, 0.451], "cp.hero.mage.c7bf6": [0.947, 0.468], "cp.hero.mage.c7bf7": [0.838, 0.526]};const FX={"cp.fx.bfp.A": {"f": "../../art/c7/c7.bfp.A.webp"}, "cp.fx.bfp.B": {"f": "../../art/c7/c7.bfp.B.webp"}, "cp.fx.bfp.C": {"f": "../../art/c7/c7.bfp.C.webp"}, "cp.fx.bfp.D": {"f": "../../art/c7/c7.bfp.D.webp"}, "cp.fx.bfx.E": {"f": "../../art/c7/c7.bfx.E.webp"}, "cp.fx.bfx.F": {"f": "../../art/c7/c7.bfx.F.webp"}, "cp.fx.bfx.G": {"f": "../../art/c7/c7.bfx.G.webp"}, "cp.fx.bfx.H": {"f": "../../art/c7/c7.bfx.H.webp"}};
g.V31_ART=Object.assign(g.V31_ART||{},A);g.CP_ART=g.CP_ART||{};
for(const k in A){g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},{f:A[k].f,b:A[k].b,rh:A[k].rh,o:O[k],face:'right',c7:A[k].c7})}
for(const k in FX){g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},FX[k])}
g.CP_FOOT=Object.assign(g.CP_FOOT||{},F);if(g.CP&&g.CP.FOOT)Object.assign(g.CP.FOOT,F);
const FACE={};for(const k in A)FACE[k]='right';if(g.CP_FACE)Object.assign(g.CP_FACE,FACE);if(g.CP&&g.CP.FACE)Object.assign(g.CP.FACE,FACE);
for(const k in A){if(g.ART_META&&g.ART_META[k])delete g.ART_META[k];if(g.V33B_BLADE)delete g.V33B_BLADE[k]}
const C7=g.C7;if(!C7||!C7.MAP||!C7.HOOK||!g.CP)return;const CP=g.CP;
const set=(H,n)=>{if(H&&H.pose&&g.CP_ART['cp.hero.mage.'+n]){H.pose(n);(C7.log||[]).push([Math.round(CP.clock.t),'mage',n])}};
const ACXg=()=>g.ACX&&g.ACX.active?g.ACX:null;
const tex=k=>{const X=ACXg();return X&&X.artTex?X.artTex(k):null};
const PROJ=['A','B','C','D'].map(k=>'cp.fx.bfp.'+k),BOOM=['E','F','G','H'].map(k=>'cp.fx.bfx.'+k);
const preload=()=>{PROJ.concat(BOOM).forEach(tex)};
const log=(t)=>(C7.log||[]).push([Math.round(CP.clock.t),'fx',t]);
/* 투사체 머리: A~D 를 70ms 마다 반복. 구 중심이 비행 위치(그림 x 0.75), 구 반지름 = size*0.5 */
function projHead(size){return c=>{const X=ACXg();if(!X)return;const s=new g.PIXI.Sprite(g.PIXI.Texture.EMPTY);s.anchor.set(.75,.5);c.addChild(s);
 const gl=new g.PIXI.Sprite(X.glowTex());gl.anchor.set(.5);gl.blendMode='add';gl.tint=0xff9a3a;gl.alpha=.55;gl.scale.set(size*1.4/64);c.addChildAt(gl,0);
 let i=-1;const f=X.addFx({obj:s,ms:1e9,upd:()=>{if(!c.parent||c.destroyed){f.kill=1;return}const j=Math.floor(f.t/70)%4;if(j!==i){const t=tex(PROJ[j]);if(t){s.texture=t;s.scale.set(size*.5/64);i=j}}}});log('proj A-D')}}
/* 폭발 E~H: 명중 위치 중심. 크기 d = 그림 640 칸이 차지할 너비 */
function boom(x,y,d,o){const X=ACXg();if(!X)return;o=o||{};const s=new g.PIXI.Sprite(g.PIXI.Texture.EMPTY);s.anchor.set(.5);s.position.set(x,y);X.L[o.layer||'impact'].addChild(s);
 const ms=o.ms||[70,90,150,240],from=o.from||0;let acc=0;const T=ms.map(v=>acc+=v);let i=-1;log('boom '+'EFGH'.slice(from));
 const f=X.addFx({obj:s,ms:acc,upd:()=>{let j=T.findIndex(v=>f.t<v);if(j<0)j=ms.length-1;j=Math.max(j,from);if(j!==i){const t=tex(BOOM[j]);if(t){s.texture=t;s.scale.set(d/640);i=j}}
  s.alpha=j===3?Math.max(0,1-(f.t-T[2])/ms[3]):1},done:()=>{try{s.destroy()}catch(e){}}})}
/* 원래 폭발 그림(불덩이 플립북·불기둥)만 이번 E~H 로 바꾸기 위해 잠시 건너뜀: 빛·흔들림·불씨·피격 판정은 그대로 */
function without(fn){const X=ACXg();if(!X)return fn();const K=X.K,fb=X.fb,img=K.img;const skip=n=>/burst|pillar/.test(String(n));
 X.fb=(id,o)=>skip(id)?null:fb(id,o);K.img=(n,o)=>skip(n)?null:img(n,o);try{return fn()}finally{X.fb=fb;K.img=img}}
C7.MAP.mage_bigfire={raise:'c7bf1',thrust:'c7bf5',idle:'c7fbready'};
C7.HOOK.mage_bigfire={
 '지팡이 들고 마법진':(T,f)=>{preload();f();set(T.hero,'c7bf1')},
 '불씨 모으기·구 성장':async(T,f)=>{f();const H=T.hero;set(H,'c7bf2');await CP.wait(300);set(H,'c7bf3')},
 '던지기 예비(뒤로 젖힘)':(T,f)=>{f();set(T.hero,'c7bf4')},
 '던지기':(T,f)=>{const X=ACXg();let r;if(X){const K=X.K,pj=K.proj;K.proj=o=>{K.proj=pj;const sz=X.K.G(T.hero).h*.2*1.55;return pj(Object.assign({},o,{head:projHead(sz),w:0,spin:0}))};try{r=f()}finally{K.proj=pj}}else r=f();
  const H=T.hero;set(H,'c7bf5');CP.wait(110).then(()=>set(H,'c7bf6'));return r},
 '폭발':(T,f)=>{const r=without(f);const X=ACXg();if(X){const q=X.K.G(T.primary);boom(q.c.x,q.foot.y-q.h*.5,q.h*2.3)}return r},
 '폭풍 번짐':(T,f)=>{const X=ACXg();if(!X)return f();const P=X.P,b=P.burst;let at=null;P.burst=o=>{if(!at)at={x:o.x,y:o.y};return b(o)};let r;try{r=f()}finally{P.burst=b}
  if(at){const q=X.K.G(T.primary);boom(at.x,at.y,q.h*1.3,{from:1,ms:[0,80,130,220]})}return r},
 '마무리':async(T,f)=>{f();const H=T.hero;set(H,'c7bf7');await CP.wait(240);set(H,'c7fbready')}};
g.C7_BF={A,O,FX};})(self);
