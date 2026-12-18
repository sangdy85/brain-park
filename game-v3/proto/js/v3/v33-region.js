/* Brain Park RPG2 v3.3 — 지역 전용 조감도 (M-09~M-12)
   지금은 새벽골 마을(지역 0)만 전용 그림. 나머지 지역은 v3.1 화면 그대로.
   챕터 = 그림 속 실제 장소: CH01 무너진 마을 우물 · CH02 마을 입구 목책 문 · CH03 숲속 늑대 동굴 · CH04 강가 새 터전.
   챕터 단추를 누르면 정보·탐험 시작 흐름은 v3.0 그대로(같은 단추를 그림 위로 옮겨 씀). */
(function(g){
'use strict';
if(!g.V3||!g.DR)return;
const {$,$$,esc,art,SCREENS}=g.DR;const V3=g.V3;
const RM={0:{src:'../game/lab/art/v33/region/r0.webp',w:1920,h:1088,
 ch:{1:[660,560],2:[1185,585],3:[1362,300],4:[1515,820]},hit:{1:150,2:95,3:120,4:150},
 roads:[{to:1,d:'M150,135 Q240,330 420,430 T660,560'},{to:2,d:'M660,560 Q930,450 1185,585'},{to:3,d:'M1185,585 Q1240,440 1362,380'},{to:4,d:'M1185,585 Q1420,500 1460,560 T1515,820'}],
 exits:[{x:150,y:135,t:'◀ 월드맵',go:'world'},{x:1720,y:330,t:'잿빛 숲으로 ▶',go:'next'}]}};
V3.RM33=RM;
const old=SCREENS.region;
SCREENS.region={async enter(root,arg){await old.enter.call(this,root,arg);const r=Math.max(0,Math.min(5,(arg&&arg.region)|0));const D=RM[r];if(!D)return;
 const reg=$('.v3-region',root),map=$('.v3-rmap',root);if(!reg||!map)return;reg.classList.add('v33r');
 const st=ch=>V3.chState(ch);
 const stage=document.createElement('div');stage.className='rst33';
 stage.innerHTML=`<img class="rbg33" src="${D.src}" alt="${esc(g.BP2.EP1V2.REGIONS[r])} 지역 지도" draggable="false">
  <svg class="rd33" viewBox="0 0 ${D.w} ${D.h}" preserveAspectRatio="none" aria-hidden="true">${D.roads.map(o=>`<path class="${st(o.to)==='lock'?'lock':'open'}" d="${o.d}"/>`).join('')}</svg>
  <div class="fog33">${Object.entries(D.ch).filter(([c])=>st(+c)==='lock').map(([c,p])=>`<i style="left:${p[0]/D.w*100}%;top:${p[1]/D.h*100}%"></i>`).join('')}</div>`;
 $$('.v3-node',map).forEach(n=>{const c=+n.dataset.ch,p=D.ch[c];if(!p)return;n.classList.add('n33');n.style.left=p[0]/D.w*100+'%';n.style.top=p[1]/D.h*100+'%';n.style.setProperty('--hr',D.hit[c]/D.w*100+'%');
  const lm=n.querySelector('.lm');if(lm)lm.style.display='none';if(st(c)==='done')n.insertAdjacentHTML('beforeend','<i class="flag" aria-hidden="true"></i>');stage.appendChild(n)});
 const cur=Object.keys(D.ch).map(Number).find(c=>st(c)==='cur');
 if(cur){const p=D.ch[cur];const a=g.V3_ART||{},cls=(V3.read()||{}).cls||'sword',k=`walk.${cls}.down.a`;
  stage.insertAdjacentHTML('beforeend',`<span class="hero33" style="left:${(p[0]-70)/D.w*100}%;top:${(p[1]+40)/D.h*100}%"><img src="${a[k]?'../game/lab/art/v3/'+a[k].f:art('cp.hero.'+cls+'.idle')}" alt="지금 위치"><i></i></span>`)}
 stage.insertAdjacentHTML('beforeend',D.exits.map(x=>`<button class="ex33" data-r="${x.go}" style="left:${x.x/D.w*100}%;top:${x.y/D.h*100}%">${esc(x.t)}</button>`).join(''));
 ['.v3-rbg','.v3-rpath','.v3-rnodes'].forEach(s=>{const e=$(s,map);if(e)e.style.display='none'});map.prepend(stage);
 let ox=0,oy=0,sw=0,sh=0,mw=0,mh=0;
 const put=()=>{ox=Math.min(0,Math.max(mw-sw,ox));oy=Math.min(0,Math.max(mh-sh,oy));stage.style.transform=`translate(${ox}px,${oy}px)`};
 const lay=()=>{const b=map.getBoundingClientRect();mw=b.width;mh=b.height;const s=Math.max(mw/D.w,mh/D.h)*1.04;sw=D.w*s;sh=D.h*s;stage.style.width=sw+'px';stage.style.height=sh+'px';put()};
 const center=c=>{const p=D.ch[c];if(!p)return;const info=$('.v3-cinfo',root);const land=innerWidth>innerHeight;const ib=land&&info?info.getBoundingClientRect().width+16:0;const pb=!land&&info?info.getBoundingClientRect().height+16:0;
  ox=(mw-ib)/2-p[0]/D.w*sw;oy=(mh-pb)/2-p[1]/D.h*sh;put()};
 lay();center(cur||1);const ro=new ResizeObserver(()=>lay());ro.observe(map);
 let dr=null;map.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;dr={x:e.clientX,y:e.clientY,ox,oy};map.setPointerCapture(e.pointerId)});
 map.addEventListener('pointermove',e=>{if(!dr)return;ox=dr.ox+e.clientX-dr.x;oy=dr.oy+e.clientY-dr.y;put()});
 const end=()=>{dr=null};map.addEventListener('pointerup',end);map.addEventListener('pointercancel',end);
 map.addEventListener('click',e=>{const n=e.target.closest('.v3-node');if(n)center(+n.dataset.ch)});
}};
})(window);
