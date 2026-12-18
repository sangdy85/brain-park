/* Brain Park RPG2 디자인 시안 — 공통 기반 (그림 찾기·소리·화면 이동·전환 효과·상태)
   게임 계산은 하지 않는다. 전투·보상·미니게임·왕국 수치는 실제 RPG2 모듈(BP2.*)을 그대로 부른다. */
(function(g){
'use strict';
const Q=new URLSearchParams(location.search);
const ART='../game/lab/gfx/art/',CON='../game/lab/gfx/art-concept/',LABART='../game/lab/art/';
const META=g.ART_META||{};
const GFX=Q.get('gfx')!=='0';           /* 그래픽 OFF: 그림 대신 단색 실루엣 (전투 결과 일치 검사용) */
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const h=(html)=>{const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms*S.speed));
/* 그림 주소: 키(예 'mon.slime') → 파일. 그래픽 OFF 면 빈 투명 그림 */
const BLANK='data:image/svg+xml;utf8,'+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><rect x='2' y='1' width='6' height='9' rx='3' fill='#888' fill-opacity='.55'/></svg>");
const CPA=()=>(g.CP&&g.CP.ART)||g.CP_ART||{};
function art(k){if(!k)return BLANK;{const v=g.V31_ART&&g.V31_ART[k];if(v)return v.f}if(k.startsWith('cp.')){const a=CPA()[k];return GFX&&a?'../game/lab/gfx/art-cp/'+a.f:BLANK}if(k.startsWith('ui.')||k.startsWith('region.')||k.startsWith('worldmap'))return GFX?CON+k+'.webp':BLANK;if(k==='eresia')return LABART+'eresia-world.webp';return GFX&&META[k]?ART+k+'.webp':BLANK}
const has=k=>!!(g.V31_ART&&g.V31_ART[k])||!!META[k]||!!CPA()[k];
/* 그림의 실제 보이는 영역 (투명 여백 제외) → 발 위치·크기 맞추기 */
function box(k){const c=CPA()[k];if(c&&c.b){const [x0,y0,x1,y1]=c.b;return {x0,y0,x1,y1,w:x1-x0,h:y1-y0,cx:(x0+x1)/2,rh:c.rh}}const m=META[k];if(!m||m.length<6)return {x0:0,y0:0,x1:1,y1:1,w:1,h:1,cx:.5};const [,, x0,y0,x1,y1]=m;return {x0,y0,x1,y1,w:x1-x0,h:y1-y0,cx:(x0+x1)/2}}
/* 소리: 기존 자체 합성 효과음(lab/gfx/gfx-sound.js) 재사용 */
const snd=(id,o)=>{try{g.__gfxSound&&g.__gfxSound.play(id,o)}catch(e){}};
const bgm=(t)=>{try{const s=g.__gfxSound;if(!s)return;s.bgm.want=t;if(s.settings().bgmOn)s.bgm.start(t)}catch(e){}};

/* 시안 상태 (메모리만, 실제 저장 데이터 사용·변경 없음) */
const S={theme:(Q.get('theme')||localStorage.getItem('bp-dr-theme')||'c').toLowerCase(),cls:Q.get('cls')||'sword',speed:+(Q.get('speed')||1)||1,
 seed:+(Q.get('seed')||20261214)>>>0,auto:Q.get('auto'),age:+(Q.get('age')||8),gold:1240,gems:35,lv:7,exp:62,
 res:{wood:420,stone:310,ore:96,rare:4,food:260},progress:{done:5,cur:6},weapon:'item.weapon.sword.3',eq:{},bag:[],pet:'fox',petStage:2};
if(!['a','b','c'].includes(S.theme))S.theme='c';
document.documentElement.dataset.theme=S.theme;
const fast=Q.get('fast')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches;if(fast)S.speed=Math.min(S.speed,.15);

/* 화면 이동 + 테마별 전환 효과 */
const SCREENS={};let cur=null,busy=false;
async function go(name,arg,opt){opt=opt||{};if(busy&&!opt.force)return;busy=true;const app=$('#app');
 const wipe=!opt.instant&&!fast&&cur;let w=null;
 if(wipe){w=h(`<div class="gm-wipe ${S.theme}"></div>`);document.body.appendChild(w);await sleep(S.theme==='b'?330:300)}
 try{if(cur&&SCREENS[cur.name].leave)SCREENS[cur.name].leave(cur.el)}catch(e){console.error(e)}
 app.innerHTML='';const el=h(`<section class="scr scr-${name}" data-scr="${name}"></section>`);app.appendChild(el);
 cur={name,el,arg};document.body.dataset.scr=name;
 try{await SCREENS[name].enter(el,arg)}catch(e){console.error(e);el.appendChild(h(`<pre style="color:#f88;white-space:pre-wrap">${esc(e.stack||e)}</pre>`))}
 if(w){await sleep(320);w.remove()}busy=false;try{history.replaceState(null,'',location.pathname+'?'+qs({s:name}))}catch(e){}
 g.dispatchEvent(new CustomEvent('dr:screen',{detail:{name}}))}
function qs(o){const p=new URLSearchParams(location.search);p.set('theme',S.theme);for(const k in o)p.set(k,o[k]);return p.toString()}
function toast(t){const e=h(`<div class="gm-toast">${t}</div>`);document.body.appendChild(e);setTimeout(()=>e.remove(),2000)}
function modal(inner,o){o=o||{};return new Promise(res=>{const m=h(`<div class="gm-modal" role="dialog" aria-modal="true"><div class="gm-frame ${o.cls||''}">${o.cap?`<span class="gm-cap">${o.cap}</span>`:''}${inner}</div></div>`);
 document.body.appendChild(m);const close=v=>{m.remove();res(v)};m.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b){snd('ui.click');close(b.dataset.v)}else if(e.target===m&&o.dismiss!==false)close(null)});if(o.onOpen)o.onOpen(m,close)})}
/* 테마 바꾸기 (시안 비교용, 실제 게임 설정 아님) */
function setTheme(t){S.theme=t;localStorage.setItem('bp-dr-theme',t);document.documentElement.dataset.theme=t;if(cur)go(cur.name,cur.arg,{instant:true,force:true})}

g.DR={Q,S,GFX,$,$$,h,esc,sleep,art,has,box,snd,bgm,SCREENS,go,toast,modal,setTheme,fast,get cur(){return cur}};
})(window);
