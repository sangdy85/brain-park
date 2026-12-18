/* B-01 월드맵 보완 (v3.3 월드맵 구조 유지: 그림 지도 위 지형 속 장소 + 길 + 안개) — 코드만
   - EP1 지역 경계(점선)와 '에피소드 1' 표시: 에피소드가 늘어도 같은 자리에 같은 지역이 남도록 경계 자료(EP_ZONES)로 둔다.
   - 내 왕국 표시 그림: 왕국 그래픽 단계(envb-kingdom.js visLv)에 맞춤 — 폐허 마을이면 잔해, 마을이면 마을회관, Lv.5 부터 작은 성.
   - 진행 규칙·잠금 판정·버튼 기능은 v3.3 그대로. */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on||!g.DR)return;
const {SCREENS}=g.DR;
/* 에피소드 지역 경계 (월드 지도 4096×3072 좌표). EP2 이후는 자료만 추가하면 같은 방식으로 그려짐 */
const EP_ZONES=[{ep:1,label:'에피소드 1',pts:[[1640,1520],[1900,1130],[3420,1110],[3500,1760],[2000,1830]],lx:2560,ly:1105}];
ENVB.EP_ZONES=EP_ZONES;
function kingdomLv(){try{const KC=g.BP2&&g.BP2.KB_CORE,KD2=g.BP2&&g.BP2.KD2;if(!KC||!KD2)return 1;const s=JSON.parse(localStorage.getItem(KC.SAVE_KEY)||'null');return s&&s.kd2?KD2.palaceLv(s.kd2):1}catch(e){return 1}}
const css=`.w33 .envb-ep{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.w33 .envb-ep path{fill:rgba(255,226,140,.06);stroke:rgba(255,226,140,.85);stroke-width:7;stroke-dasharray:26 16;stroke-linejoin:round}
.w33 .envb-ep text{fill:#ffe9a8;font:800 54px system-ui,sans-serif;paint-order:stroke;stroke:rgba(20,16,40,.85);stroke-width:12;text-anchor:middle}
.mk3.kd .kimg.envb-k{filter:drop-shadow(0 3px 3px rgba(0,0,0,.5))}
/* 이름표 겹침 줄이기: 잠긴 지역은 '· 잠김' 글자 대신 자물쇠 표시, 멀리 볼 때(zf)는 잠긴 지역 이름을 숨기고 자물쇠만 */
.w33 .mk3.st-lock .envb-lk{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(var(--inv,1));font:900 22px/1 system-ui;filter:drop-shadow(0 2px 2px rgba(0,0,0,.7));pointer-events:none}
.w33.zf .mk3.st-lock b{display:none}
.w33 .mk3.st-lock b{font-size:11px;opacity:.92}
/* 월드맵 부분 수정(사용자 2026-12-17 10:49): 안개·구름이 지형을 덮지 않게 작고 옅게, 지역 사이 길은 그림 속 흙길처럼 */
.w33 .fog{width:300px!important;height:230px!important;margin:-115px 0 0 -150px!important;opacity:.38}
.w33 .cl{opacity:.35}
.w33 .rd33 path.open,.w33 .rd33 path.lock{stroke:#c89a5e!important;stroke-width:13!important;stroke-dasharray:none!important;stroke-opacity:.92!important;filter:drop-shadow(0 0 1.5px #3b2412) drop-shadow(0 3px 2px rgba(0,0,0,.45))}
.w33 .rd33 path.lock{stroke:#a77d4c!important;stroke-opacity:.7!important}
/* B-R15 내 마을 표시 (사용자 2026-12-17 22:39 "내마을 표시만 추가"): 그림 속 마을 위에 금테 둥근 표지 + 꼬리 + 깃발.
   단계 그림(폐허 잔해 → 마을회관 → 왕궁)을 표지 안에. 주인공 현재 위치 표시와 다른 모양. ?b14k=0 이면 이전 */
.w33 .mk3.kd.envb-home .kimg{opacity:0}
.w33 .mk3.kd .envb-pin{position:absolute;left:50%;top:50%;width:50px;height:66px;margin-left:-25px;margin-top:-66px;transform:scale(var(--inv,1));transform-origin:50% 100%;pointer-events:none;z-index:2}
.w33 .mk3.kd .envb-pin .bd{position:absolute;left:0;top:0;width:50px;height:50px;border-radius:50%;background:radial-gradient(circle at 50% 40%,#3a5296,#16204a 75%);box-shadow:0 0 0 3px #f2d27a,0 0 0 5px rgba(40,26,8,.85),0 4px 8px rgba(0,0,0,.6);overflow:hidden}
.w33 .mk3.kd .envb-pin .bd img{position:absolute;left:4px;top:5px;width:42px;height:40px;object-fit:contain;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))}
.w33 .mk3.kd .envb-pin .tl{position:absolute;left:17px;top:47px;width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:17px solid #f2d27a;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))}
.w33 .mk3.kd .envb-pin .fg{position:absolute;left:4px;top:-22px;width:3px;height:30px;background:#5a3a1a}
.w33 .mk3.kd .envb-pin .fg::after{content:"";position:absolute;right:3px;transform:scaleX(-1);top:0;width:20px;height:13px;background:linear-gradient(90deg,#2f8f4e,#3fbf68);clip-path:polygon(0 0,100% 12%,80% 50%,100% 88%,0 100%)}
.w33 .mk3.kd.lv5 .envb-pin .fg::after{background:linear-gradient(90deg,#c9932f,#f2d27a)}
/* B-R16 (사용자 23:28 빨간 점): 내 마을 = 새벽골 우물 옆. 글자는 표지 오른쪽, 표지도 누를 수 있게(에피소드 1 열기와 겹치지 않음) */
.w33 .mk3.kd.envb-home b{left:50%;top:50%;transform-origin:0 0;transform:scale(var(--inv,1)) translate(30px,-50px)}
.w33 .mk3.kd.envb-home .envb-pin{pointer-events:auto;cursor:pointer}
@media (max-height:520px){.w33 .mk3.kd .envb-pin{transform:scale(calc(var(--inv,1)*.62))}.w33 .mk3.kd.envb-home b{transform:scale(calc(var(--inv,1)*.8)) translate(24px,-46px)}}`;
const w=SCREENS.world;if(!w)return;const e0=w.enter;
w.enter=async function(root,arg){const r=await e0.call(this,root,arg);try{
 if(!document.getElementById('envb-w-css')){const s=document.createElement('style');s.id='envb-w-css';s.textContent=css;document.head.appendChild(s)}
 const layer=root.querySelector('.w33');const W3=g.V3&&g.V3.W33;
 if(layer&&W3&&!layer.querySelector('.envb-ep')){const ns='http://www.w3.org/2000/svg';const sv=document.createElementNS(ns,'svg');sv.setAttribute('class','envb-ep');sv.setAttribute('viewBox',`0 0 ${W3.W} ${W3.H}`);sv.setAttribute('aria-hidden','true');
  sv.innerHTML=EP_ZONES.map(z=>`<path d="M${z.pts.map(p=>p.join(',')).join(' L')} Z"/><text x="${z.lx}" y="${z.ly}">${g.DR.esc(z.label)}</text>`).join('');
  const rd=layer.querySelector('.rd33');layer.insertBefore(sv,rd||layer.firstChild)}
 root.querySelectorAll('.mk3.st-lock').forEach(m=>{const b=m.querySelector('b');if(b)b.textContent=b.textContent.replace(/ · 잠김$/,'');if(!m.querySelector('.envb-lk'))m.insertAdjacentHTML('beforeend','<i class="envb-lk" aria-hidden="true">🔒</i>')});
 /* 월드맵 그림 부분 수정: 내 마을(폐허) 자리를 그림에 넣은 타일 2장·축소판 (원본 v33/world 보존, ?wfix=0 이면 원본) */
 if(!/[?&]wfix=0/.test(location.search)){const EW='../game/lab/art/envb/world/';const bi=root.querySelector('.w33 .b33');if(bi&&!bi.dataset.envb){bi.dataset.envb=1;bi.src=EW+'base-2048.webp'}
  ['1_1','2_1'].forEach(k=>{const t=root.querySelector('.w33 .t33[data-t="'+k+'"]');if(t&&!t.dataset.envb){t.dataset.envb=1;t.src=EW+'t'+k+'.webp'}})}
 /* 내 왕국 그림 */
 const K=ENVB.kingdom;const im=root.querySelector('.mk3.kd .kimg');
 if(im&&K){const v=K.visLv(kingdomLv());const key=K.iconOf(v);im.src='kb-art/'+key+'.webp';im.classList.add('envb-k');
  const b=root.querySelector('.mk3.kd b');if(b)b.textContent=K.N.menu(v)+(v===0?' (폐허)':'')}
 /* B-R15 내 마을 표지 */
 const mk=root.querySelector('.mk3.kd');
 if(mk&&K&&!/[?&]b14k=0/.test(location.search)&&!mk.querySelector('.envb-pin')){const v=K.visLv(kingdomLv());mk.classList.add('envb-home');mk.classList.toggle('lv5',v>=5);
  const HOME=[2080,1244],W3=g.V3&&g.V3.W33;if(W3&&!/[?&]b16h=0/.test(location.search)){mk.style.left=HOME[0]/W3.W*100+'%';mk.style.top=HOME[1]/W3.H*100+'%';const rd=root.querySelectorAll('.w33 .rd33 path')[1];if(rd)rd.style.display='none'}
  mk.insertAdjacentHTML('beforeend',`<i class="envb-pin" aria-hidden="true"><i class="bd"><img src="kb-art/${K.iconOf(v)}.webp" alt=""></i><i class="tl"></i></i>`)}
}catch(e){console.error('[envB] world',e)}return r};
})(window);
