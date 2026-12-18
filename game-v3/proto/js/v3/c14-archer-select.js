/* 궁수 캐릭터 선택 모션 (사용자 원화 12-18 18:33 「오른쪽 발사 4단계」 · 미검수(신규)). 도구: work/archer-select
   - 캐릭터 선택 화면에서 궁수를 고르면: 준비 → 당기기 → 놓기(불화살이 오른쪽으로 날아감) → 준비에서 멈춤. 한 번만 재생.
   - 궁수 스킬 버튼(미리보기)을 누르면 같은 동작을 한 번 더 함. 다른 직업 화면·전투·탐험은 그대로.
   - 02 당기기: 원화의 아래쪽 시위가 두 줄 → 한 줄로(로컬 Klein 편집). 03 놓기: 원화에 시위가 없어 곧게 펴진 시위 1줄을 그려 넣음.
   - (12-18 19:48 사용자 요청으로 불화살 효과 뺌) 04 불화살은 인물과 떼어 효과 그림(c14.fx.firearrow)으로 따로 날림. 화면 연출만, 규칙·저장 그대로. ?c14=0 이면 이전(정지 그림). */
(function(g){if(/[?&]c14=0/.test(location.search))return;
const B='../game/lab/art/c14/';const F={ready:B+'c14.archer.sel.ready.webp',draw:B+'c14.archer.sel.draw.webp',release:B+'c14.archer.sel.release.webp',fx:B+'c14.fx.firearrow.webp'};
for(const k in F){const i=new Image();i.src=F[k]}
const C14=g.C14=g.C14||{log:[]};const note=(t,o)=>C14.log.push(Object.assign({t,at:Math.round(performance.now())},o||{}));
const css=document.createElement('style');css.textContent=`.sel-hero .c14{position:absolute;inset:0;display:none;animation:dr-idle 2.6s ease-in-out infinite}
.sel-hero.c14on .c14{display:block}
.sel-hero .c14 .fr{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:bottom;filter:drop-shadow(0 18px 18px rgba(0,0,0,.45));opacity:0}
.sel-hero .c14 .fr.on{opacity:1}
.sel-hero .c14 .fa{position:absolute;left:66%;top:54%;width:46%;transform:translate(0,-50%) scale(.55);opacity:0;pointer-events:none;filter:drop-shadow(0 0 10px rgba(255,170,40,.7))}
.sel-hero .c14 .fa.go{animation:c14fa .62s cubic-bezier(.2,.7,.3,1) forwards}
@keyframes c14fa{0%{opacity:0;transform:translate(0,-50%) scale(.55)}12%{opacity:1}70%{opacity:1}100%{opacity:0;transform:translate(150%,-50%) scale(1)}}
.sel-hero.c14on>.spr{visibility:hidden}
.sel-hero.c14nofx>.fxp{visibility:hidden}`;document.head.appendChild(css);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let tok=0;
function setup(root){const hero=root.querySelector('.sel-hero');if(!hero||hero.querySelector('.c14'))return hero;
 const w=document.createElement('div');w.className='c14';w.innerHTML=['ready','draw','release'].map(k=>`<img class="fr" data-k="${k}" src="${F[k]}" alt="">`).join('');hero.appendChild(w);return hero}
const show=(hero,k)=>{hero.querySelectorAll('.c14 .fr').forEach(i=>i.classList.toggle('on',i.dataset.k===k));note('pose',{k})};
async function play(root){const hero=setup(root);if(!hero)return;const t=++tok;hero.classList.add('c14on');
 show(hero,'ready');await wait(420);if(t!==tok)return;
 show(hero,'draw');await wait(560);if(t!==tok)return;
 show(hero,'release');note('release');await wait(420);if(t!==tok)return;
 show(hero,'ready');note('end')}
function off(root){tok++;const hero=root.querySelector('.sel-hero');if(hero){hero.classList.remove('c14on');hero.querySelectorAll('.c14 .fr,.c14 .fa').forEach(i=>i.classList.remove('on','go'))}}
const cur=root=>{const on=root.querySelector('.sel-c.on');return on?on.dataset.c:null};
const hook=()=>{const SC=g.DR&&g.DR.SCREENS;if(!SC||!SC.select||SC.select._c14)return false;const E=SC.select.enter;
 SC.select.enter=async function(root,arg){const r=await E.call(this,root,arg);
  const hero0=()=>root.querySelector('.sel-hero');
  const upd=fxOn=>{const h=hero0();if(h)h.classList.toggle('c14nofx',!fxOn);if(cur(root)==='archer')play(root);else{off(root);if(h)h.classList.remove('c14nofx')}};upd(false);
  /* 직업을 고를 때는 불화살만(기존 스킬 그림 미리보기는 숨김), 스킬 버튼을 누르면 그 스킬 그림도 함께 */
  root.addEventListener('click',e=>{if(e.target.closest('.sel-c'))setTimeout(()=>upd(false),0);else if(e.target.closest('[data-demo]')&&cur(root)==='archer')setTimeout(()=>upd(true),0)});
  return r};SC.select._c14=1;return true};
if(!hook())addEventListener('DOMContentLoaded',hook);
})(self);
