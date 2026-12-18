/* D-44~D-46 공통 연출 도구 (타임라인에서 쓰는 부품)
   - strike: 정해진 타격 묶음을 같은 순간에 → 피해 숫자(Ledger, 한 번) · 피격 반응(공격 방향) · 충돌 이펙트 · 고/저음 타격음 · 히트스톱 · 카메라 펀치
   - 이동: 달리기 주기 + 먼지 + 잔상 / 순간이동(잔상 줄) / 복귀
   - 손·무기 끝 위치(리그 실제 좌표)에서 발사 */
(function(g){
'use strict';
const CP=g.CP,PIXI=g.PIXI,ACX=g.ACX;const W=CP.wait;const P=ACX.P;
const K=ACX.K={};
K.G=a=>CP.geo(a);
K.uniq=hs=>[...new Set(hs.map(h=>h.uid))];
K.tgts=T=>{const u=K.uniq(T.res.hits);return u.length?u.map(T.mon).filter(Boolean):[T.primary]};
/* 타격 나누기: hits 를 n 묶음으로 (적으면 뒤쪽 묶음에 — 마지막 동작에서 숫자 표시) */
K.split=(hs,n)=>{const out=Array.from({length:n},()=>[]);if(!hs.length)return out;if(hs.length<n){hs.forEach((h,i)=>out[n-hs.length+i].push(h));return out}hs.forEach((h,i)=>out[Math.min(n-1,Math.floor(i*n/hs.length))].push(h));return out};
K.byUid=hs=>{const m=new Map();hs.forEach(h=>{if(!m.has(h.uid))m.set(h.uid,[]);m.get(h.uid).push(h)});return m};
K.weak=T=>T.res.outcome==='weak';
K.col=c=>typeof c==='string'?new PIXI.Color(c).toNumber():c;
/* 손·무기 위치 (리그 실제 좌표; 리그가 꺼진 키포즈 그림이면 그림의 손 위치) */
K.tip=(H)=>ACX.handOf(H,'tip')||K.G(H).hand;
K.handF=H=>ACX.handOf(H,'F')||K.G(H).hand;
K.handR=H=>ACX.handOf(H,'R')||K.G(H).hand;
K.chest=a=>{const g0=K.G(a);return {x:g0.c.x,y:g0.foot.y-g0.h*.62}};
/* Klein 효과 텍스처 */
K.texUrl=n=>{const m=g.ACX_TEX&&g.ACX_TEX[n];return m?'acx-art/tex/'+m.f:null};
K.preloadTex=async names=>{await Promise.all(names.map(n=>{const u=K.texUrl(n);return u?PIXI.Assets.load(u).catch(()=>null):null}))};
K.tex=n=>{const u=K.texUrl(n);if(!u)return null;const t=PIXI.Assets.get(u);if(!t)PIXI.Assets.load(u).catch(()=>{});return t||null};
/* 정지 그림 효과 (Klein 텍스처·기존 cp.fx): o {x,y,size,layer,blend,ms,s0,s1,rot,spin,alpha,tint,fadeIn,fadeAt,follow,sy} */
K.img=(name,o)=>{if(!ACX.active||CP.clock.skipping)return null;const t=K.tex(name)||ACX.artTex(name);if(!t)return null;const m=g.ACX_TEX&&g.ACX_TEX[name];
 const s=new PIXI.Sprite(t);s.anchor.set(o.ax==null?.5:o.ax,o.ay==null?.5:o.ay);s.blendMode=o.blend||(m&&m.blend)||'add';s.tint=K.col(o.tint||0xffffff);
 /* 납작한 바닥/하늘 원(sy)을 돌릴 때: 그림은 자기 평면에서 돌고, 바깥 상자가 납작하게 눌러 준다 (타원째 기울어지지 않게) */
 const sc=(o.size||160)/Math.max(t.width,t.height);const h=new PIXI.Container();h.addChild(s);h.x=o.x;h.y=o.y;h.scale.y=o.sy||1;s.rotation=o.rot||0;(ACX.L[o.layer||'impact']).addChild(h);const a=o.alpha==null?1:o.alpha;s.alpha=0;
 const f=ACX.addFx({obj:h,ms:o.ms||400,upd:k=>{const e=o.ease?o.ease(k):1-Math.pow(1-k,3);const s0=o.s0==null?.8:o.s0,s1=o.s1==null?1.1:o.s1;const ss=sc*(s0+(s1-s0)*e);s.scale.set(ss*(o.flipX?-1:1),ss);
  const fi=o.fadeIn==null?.08:o.fadeIn,fa=o.fadeAt==null?.55:o.fadeAt;s.alpha=a*(k<fi?k/Math.max(.001,fi):k>fa?1-(k-fa)/(1-fa):1);if(o.spin)s.rotation=(o.rot||0)+o.spin*k;if(o.follow){const p=o.follow();if(p){h.x=p.x;h.y=p.y}}}});f.sprite=s;f.holder=h;return f};
/* ---------- 타격 강도 (D-44 히트스톱 범위 안) ---------- */
K.STR={light:{hs:32,shake:.16,react:'light',snd:'cp.hit.light',low:null,punch:.4,imp:0},
 normal:{hs:55,shake:.26,react:'squash',snd:'cp.hit.normal',low:'acx.low.thud',punch:.7,imp:0},
 strong:{hs:82,shake:.42,react:'heavy',snd:'cp.hit.heavy',low:'acx.low.boom',punch:1.1,imp:40},
 ult:{hs:118,shake:.62,react:'knock',snd:'cp.hit.ult',low:'acx.low.boom',punch:1.6,imp:60}};
const UP={light:'normal',normal:'strong',strong:'ult',ult:'ult'};
/* strike(T, hits, o): o {strength, from(공격 위치 x), fx(g,h,a), react(종류 덮어쓰기), noStop, sfx, low, mul, dark, shake, color} */
ACX.strike=(T,hs,o)=>{o=o||{};let st=o.strength||'normal';const crit=hs.some(h=>h.crit&&!h.miss);if(crit&&!o.noCritUp)st=UP[st];const S=K.STR[st];
 const from=o.from!=null?o.from:K.G(T.hero).foot.x;const tg=[];
 for(const h of hs){const a=T.mon(h.uid);if(!a)continue;const g0=K.G(a);
  T.ctx.ledger.show(h,{strength:st});
  if(h.miss){ACX.react(a,{kind:'evade',dir:Math.sign(g0.foot.x-from)||1});continue}
  tg.push(a);ACX.react(a,{kind:o.react||S.react,dir:Math.sign(g0.foot.x-from)||1,mul:o.mul||1});
  if(o.fx)try{o.fx(g0,h,a)}catch(e){console.error('[ACX fx]',e)}}
 if(!tg.length){T.sfx('cp.whoosh.s');return {crit,st,n:0}}
 T.sfx(crit?'cp.hit.crit':(o.sfx||S.snd));const low=o.low===undefined?S.low:o.low;if(low)T.sfx(low);if(crit)T.sfx('crit');
 if(!o.noStop){CP.hitstop(o.hs||S.hs);if((S.imp||o.impact)&&o.impact!==false)ACX.impactFrame(tg,o.impact||S.imp,{attacker:o.attacker?T.hero:null,dark:o.dark})}
 const d=Math.sign(K.G(tg[0]).foot.x-from)||1;ACX.punch(d*S.punch*(o.mul||1),-.15*S.punch,st==='ult'?.6:0);ACX.shake(o.shake||S.shake,{freq:st==='light'?30:st==='ult'?18:24,dir:o.shakeDir,rot:st==='ult'?1:0,max:st==='ult'?18:12});
 return {crit,st,n:tg.length,targets:tg}};
/* 기본 충돌 이펙트 (속성 색 + 모양) */
K.impact=(x,y,o)=>{o=o||{};const s=o.size||80;const c=K.col(o.color||0xfff0c0);
 ACX.light({x,y,r:s*1.2,color:c,ms:260,alpha:.9,s0:.5,s1:1.3,layer:'impact'});
 K.img('cp.fx.impact.star',{x,y,size:s*1.3,ms:200,s0:.5,s1:1.25,rot:ACX.rr(0,6.28),tint:o.tint||0xffffff});
 ACX.ring({x,y,r:s*.9,r0:s*.15,color:c,w:o.ringW||7,ms:300,sy:.75});
 P.burst({x,y,n:o.n||14,texs:o.texs||['spark','streak'],sp:[160,520],life:[160,380],size:[8,18],color:c,ang:true,stretch:1,dir:o.dir,spread:o.spread==null?Math.PI*2:o.spread,drag:4})};
/* ---------- 이동 ---------- */
K.dust=(x,y,o)=>{o=o||{};P.burst({x,y,n:o.n||8,tex:'smoke',blend:'normal',layer:'back',color:o.color||0xc9b79a,alpha:.55,sp:[30,120],dir:o.dir==null?-Math.PI/2:o.dir,spread:o.spread||1.6,life:[380,700],size:[16,34],end:1.8,grav:-30,drag:3})};
/* 달려가기: 달리기 주기 + 발 먼지 + 몸 기울기. to={dx,dy} (현재 위치 기준) */
K.run=async(T,H,to,ms,o)=>{o=o||{};const v=H.view;const R=v&&v.rig&&!v.rigOff?v.rig:null;H.acting=true;if(R){v.useRig=true;R.to(o.pose||'run',Math.min(140,ms*.4));ACX.rigRun(R,true,o.hz||10)}else if(v&&v.rigOff&&H.rig)H.rig(o.pose||'run',0)/* 리그 임시 대체: 달리기 = 완성형 그림 */
 const x0=H.x,y0=H.y;let lastDust=0;const st={k:0};
 await CP.tween(st,{k:1},ms,o.ease||'io',{onK:k=>{H.x=x0+to.dx*k;H.y=y0+to.dy*k;if(CP.clock.t-lastDust>90){lastDust=CP.clock.t;const g0=K.G(H);K.dust(g0.foot.x,g0.foot.y,{n:2,dir:Math.sign(-to.dx||-1)>0?-.4:-2.7,spread:.8})}if(o.ghost&&ACX.rnd()<.35)ACX.ghost(H,{color:o.ghostColor||0x9fd8ff,alpha:.3,ms:180})}});
 if(R)ACX.rigRun(R,false)};
/* 대상 앞(근접) 위치까지 거리 */
K.meleeTo=(T,t,gap)=>{const H=T.hero;const tg=K.G(t),hg=K.G(H);const destX=tg.box.x0+tg.w*.12-hg.w*.42-(gap||0);H.el.style.zIndex=(parseInt(t.el.style.zIndex)||80)+1;if(H.view)H.view.root.zIndex=(parseInt(t.el.style.zIndex)||80)+1;return {dx:destX-hg.foot.x,dy:tg.foot.y-hg.foot.y+2}};
/* 복귀: 뒤로 점프 또는 달려서 */
K.back=async(T,ms,o)=>{o=o||{};const H=T.hero;if(!H.x&&!H.y){if(H.rig)H.rig('idle',160);return}T.phase('return');const R=H.view&&H.view.rig&&!H.view.rigOff?H.view.rig:null;if(H.view&&H.view.rigOff&&H.rig)H.rig('ready',0);
 if(o.hop!==false){if(R){H.view.useRig=true;R.to('ready',120)}const x0=H.x,y0=H.y;const st={k:0};T.sfx('cp.whoosh.s');
  await CP.tween(st,{k:1},ms||300,'io',{onK:k=>{H.x=x0*(1-k);H.y=y0*(1-k)-Math.sin(Math.PI*k)*(o.h||40)}});H.x=H.y=0;const g0=K.G(H);K.dust(g0.foot.x,g0.foot.y,{n:4,spread:2.6})}
 else{H.facing='left';await K.run(T,H,{dx:-H.x,dy:-H.y},ms||300);H.facing='right'}
 /* 2026-12-15: 고정 86 대신 배치 때 정한 접지점 깊이(z0) 로 복귀 */const z0=H.el._z0||86;H.el.style.zIndex=z0;if(H.view)H.view.root.zIndex=z0;if(R)R.springTo('idle',{k:200,z:.55});else if(H.view&&H.view.rigOff)H.pose('idle')};
/* ---------- 모으기 ---------- */
/* 손 주변으로 기운이 빨려 듦 (o.get = 위치 함수, 따라감) */
K.gather=(get,o)=>{o=o||{};const p=get();if(!p)return;const n=o.n||26;
 P.converge({x:p.x,y:p.y,n,texs:o.texs||['spark','dot'],color:o.color||0x9fd8ff,colors:o.colors,r0:o.r0||40,r:o.r||140,ms:o.ms||520,size:o.size||[6,14],layer:o.layer||'front'});
 const lt=ACX.light({x:p.x,y:p.y,r:o.glow||70,color:o.color||0x9fd8ff,ms:o.ms||520,s0:.2,s1:1,fadeIn:.7,follow:get});return lt};
/* 원 그리기 진행형 링(마법진 테두리 등) */
K.arcRing=(o)=>{if(!ACX.active||CP.clock.skipping)return null;const gph=new PIXI.Graphics();gph.blendMode='add';(ACX.L[o.layer||'ground']).addChild(gph);
 return ACX.addFx({obj:gph,ms:o.ms||600,upd:k=>{const e=Math.min(1,k/(o.drawK||.4));gph.clear();const a=o.alpha==null?1:o.alpha;const fade=k>.8?(1-k)/.2:1;
  gph.ellipse(o.x,o.y,o.r,o.r*(o.sy||.4)).stroke({width:o.w||3,color:K.col(o.color||0xffffff),alpha:a*fade*.35});
  const a1=-Math.PI/2+e*Math.PI*2;gph.moveTo(o.x,o.y-o.r*(o.sy||.4));for(let i=1;i<=40;i++){const t=-Math.PI/2+(a1+Math.PI/2)*i/40;gph.lineTo(o.x+Math.cos(t)*o.r,o.y+Math.sin(t)*o.r*(o.sy||.4))}gph.stroke({width:(o.w||3)*1.6,color:K.col(o.color||0xffffff),alpha:a*fade})}})};
/* 속도선 (화면 쪽 층, 방향) */
K.speedLines=(x,y,dir,o)=>{o=o||{};P.burst({x,y,n:o.n||18,tex:'streak',color:o.color||0xffffff,alpha:o.alpha||.7,dir,spread:o.spread||.12,sp:[900,1600],life:[120,220],size:[30,60],ang:true,stretch:2.5,jx:o.jx||40,jy:o.jy||60,drag:.5,layer:'front'})};
/* 화면 어둡게 + 캐릭터 강조 (필살기) */
K.ultDim=(T,on,ms)=>ACX.dim(on?(ACX.rmOn()?.35:.62):0,ms||220);
/* 화살 꼬리 등 투사체: 리본 꼬리 + 머리 스프라이트. o {from,to,ms,arc,ease,head(fn(container)),color,w,trailMs,layer,spin,onTick} → Promise(도착) */
K.proj=(o)=>new Promise(res=>{if(!ACX.active||CP.clock.skipping){res();return}const lay=o.layer||'proj';const c=new PIXI.Container();ACX.L[lay].addChild(c);if(o.head)o.head(c);
 const rb=o.w?ACX.Ribbon(lay,{color:o.color||0xffffff,n:18}):null;const rc=o.w?ACX.Ribbon(lay,{color:0xffffff,n:18}):null;const hist=[];let done=false;let px=o.from.x,py=o.from.y;
 const dx=o.to.x-o.from.x,dy=o.to.y-o.from.y;
 const fx=ACX.addFx({obj:c,ms:o.ms+(o.trailMs||140),upd:(k,dt)=>{const t=fx.t;const kk=Math.min(1,t/o.ms);const e=(typeof o.ease==='function'?o.ease:(CP.EASE[o.ease]||CP.EASE.lin))(kk);
   let x=o.from.x+dx*e,y=o.from.y+dy*e-(o.arc||0)*Math.sin(Math.PI*e);if(o.wave)y+=Math.sin(e*Math.PI*o.wave.n)*o.wave.a*(1-e);
   if(kk<1){c.position.set(x,y);if(o.rotate!==false&&(x!==px||y!==py))c.rotation=Math.atan2(y-py,x-px);if(o.spin)c.rotation+=o.spin*dt/1000;hist.push({x,y,t});if(o.onTick)o.onTick(x,y,kk)}
   else{c.visible=false;if(!done){done=true;res()}}px=x;py=y;
   if(rb){const life=o.trailMs||140;while(hist.length&&t-hist[0].t>life)hist.shift();if(hist.length>1){const n=hist.length;const pts=hist.map((h,i)=>({x:h.x,y:h.y,w:o.w*(i/(n-1))}));rb.setPts(pts);rc.setPts(pts.map(p=>({x:p.x,y:p.y,w:p.w*.35})));rb.visible=rc.visible=true}else rb.visible=rc.visible=false}},
  done:()=>{if(!done){done=true;res()}try{rb&&rb.destroy();rc&&rc.destroy()}catch(e){}}})});
/* 흔들리는 잔류 불씨 */
K.embers=(x,y,o)=>{o=o||{};P.burst({x,y,n:o.n||12,texs:['ember','dot'],color:o.color||0xffb35a,colors:o.colors,sp:[20,90],dir:-Math.PI/2,spread:1.4,life:[600,1200],size:[4,9],grav:-60,drag:1.2,wob:40,flick:1,jx:o.jx||30,jy:o.jy||10})};
})(window);
/* 전투 시작 때 미리 읽기: 리그 아틀라스 · 영웅/몬스터 자세 그림 · Klein 효과 텍스처 · 직업 플립북 (첫 사용 때 끊김 방지) */
(function(g){const CP=g.CP,ACX=g.ACX,PIXI=g.PIXI;
ACX.preloadBattle=async(cls,monIds,actors)=>{const t0=performance.now();const keys=new Set();const A=(CP.ART||{}),M=g.ART_META||{};
 for(const k in A)if(k.startsWith(`cp.hero.${cls}.`)||k.startsWith(`acx.hero.${cls}.`))keys.add(k);
 for(const a of actors||[]){if(a.kind!=='mon')continue;const m=/mon\.([A-Za-z]+)/.exec(a.key||'');if(!m)continue;const n=m[1];for(const k of [...Object.keys(A),...Object.keys(M)])if(k==='mon.'+n||k.startsWith('cp.mon.'+n+'.')||k.startsWith('pose.mon.'+n+'.'))keys.add(k)}
 const urls=[...keys].map(k=>k.startsWith('acx.')?CP.ART_BASE+A[k].f:g.DR.art(k)).filter(u=>u&&!u.startsWith('data:'));
 const fxKeys=Object.keys(A).filter(k=>k.startsWith('cp.fx.')||k.startsWith('cp.prop.'));
 const tex=Object.keys(g.ACX_TEX||{});
 await Promise.all([ACX.loadRigs(cls),...urls.map(u=>PIXI.Assets.load(u).catch(()=>null)),ACX.preloadArt(fxKeys),ACX.K.preloadTex(tex),ACX.FB&&ACX.FB.man?ACX.FB.load(Object.keys(ACX.FB.man).filter(id=>{const m=ACX.FB.man[id];return !m.cls||m.cls===cls||m.cls==='all'})):null]);
 ACX.preloadMs=Math.round(performance.now()-t0)};
})(window);
