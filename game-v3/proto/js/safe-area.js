/* 2026-12-15 Android 전투 화면 교정 — 시스템 바·컷아웃·제스처 영역 안전 여백을 한 곳에서 산출 (--sa-t/r/b/l, CSS px)
   세 경로로 같은 "겹침"을 잰 뒤 변마다 최댓값을 쓴다 (더하지 않음 → 이미 네이티브가 피한 여백을 다시 더하지 않는다):
   1) env(safe-area-inset-*)  — WebView 가 인셋을 받으면(Chromium 140+·viewport-fit=cover) 실제 겹침
   2) --safe-area-inset-*      — Capacitor SystemBars 가 insetsHandling:"css" 일 때 주입하는 값 (기본 설정에서는 없음)
   3) BpInsets 네이티브 다리     — 창 인셋 중 WebView 실제 사각형과 겹치는 물리 픽셀 → WebView 폭(px)/innerWidth 비율로 CSS px
   네이티브가 WebView 를 줄였다면(구형 WebView) 1)·3) 모두 0 → 웹은 여백을 더하지 않는다.
   세로·가로 회전, 앱 복귀, 바 모드 전환(전역 레이아웃 변화) 때 다시 계산. 특정 기기 수치는 넣지 않는다.
   개발용: ?sa=t,r,b,l (CSS px) 로 모의 여백, ?diag=sa 또는 BP_SA.diag(true) 로 진단 화면. */
(function(g){
'use strict';
const D=document.documentElement,Q=new URLSearchParams(location.search);
const SIDES=['t','r','b','l'],NAME={t:'top',r:'right',b:'bottom',l:'left'};
const SA=g.BP_SA={env:{t:0,r:0,b:0,l:0},cap:{t:0,r:0,b:0,l:0},nat:null,natCss:{t:0,r:0,b:0,l:0},val:{t:0,r:0,b:0,l:0},src:{},mock:null,n:0,log:[]};
if(Q.get('sa')){const v=Q.get('sa').split(',').map(x=>+x||0);SA.mock={t:v[0]||0,r:v[1]||0,b:v[2]||0,l:v[3]||0}}
let probe=null;
function readEnv(){if(!probe){probe=document.createElement('div');probe.id='bp-sa-probe';probe.setAttribute('aria-hidden','true');
  probe.style.cssText='position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';(document.body||D).appendChild(probe)}
 const cs=getComputedStyle(probe);return {t:parseFloat(cs.paddingTop)||0,r:parseFloat(cs.paddingRight)||0,b:parseFloat(cs.paddingBottom)||0,l:parseFloat(cs.paddingLeft)||0}}
function readCap(){const cs=getComputedStyle(D);const o={};for(const s of SIDES)o[s]=parseFloat(cs.getPropertyValue('--safe-area-inset-'+NAME[s]))||0;return o}
const plugin=()=>{const C=g.Capacitor;if(!C)return null;if(C.Plugins&&C.Plugins.BpInsets)return C.Plugins.BpInsets;
 if(C.nativePromise&&(!C.isNativePlatform||C.isNativePlatform()))return {get:()=>C.nativePromise('BpInsets','get',{}),addListener:(e,cb)=>C.addListener?C.addListener('BpInsets',e,cb):null};return null};
SA.ratio=()=>{const n=SA.nat;if(n&&n.wv&&n.wv[2]>0&&innerWidth>0)return n.wv[2]/innerWidth;return g.devicePixelRatio||1};
function natCss(){const n=SA.nat;if(!n||!n.overlapPx)return {t:0,r:0,b:0,l:0};const k=SA.ratio();const o={};for(const s of SIDES)o[s]=Math.ceil((n.overlapPx[s]||0)/k-0.01);return o}
function compute(why){SA.env=readEnv();SA.cap=readCap();SA.natCss=natCss();const v={};
 for(const s of SIDES){const c=[['env',SA.env[s]],['cap',SA.cap[s]],['native',SA.natCss[s]]];if(SA.mock)c.push(['mock',SA.mock[s]]);let best=c[0];for(const x of c)if(x[1]>best[1])best=x;v[s]=Math.round(best[1]*100)/100;SA.src[s]=best[1]>0?best[0]:'-'}
 const ch=SIDES.some(s=>v[s]!==SA.val[s]);SA.val=v;SA.n++;
 for(const s of SIDES)D.style.setProperty('--sa-'+s,v[s]+'px');
 D.dataset.sa=SIDES.map(s=>v[s]).join(',');
 SA.log.push({t:Math.round(performance.now()),why,v:Object.assign({},v),w:innerWidth,h:innerHeight});if(SA.log.length>40)SA.log.shift();
 if(ch)g.dispatchEvent(new CustomEvent('bp:safearea',{detail:v}));
 if(SA.panel)renderDiag();return v}
SA.compute=compute;
async function pullNative(why){const P=plugin();if(!P||!P.get)return;try{SA.nat=await P.get();compute('native:'+why)}catch(e){SA.natErr=String(e)}}
SA.refresh=why=>{compute(why||'refresh');pullNative(why||'refresh');setTimeout(()=>{compute('late:'+(why||''));pullNative('late')},350)};
function init(){compute('init');const P=plugin();
 if(P&&P.addListener){try{P.addListener('insets',d=>{SA.nat=d;compute('native-event')})}catch(e){}}pullNative('init');
 addEventListener('resize',()=>SA.refresh('resize'));addEventListener('orientationchange',()=>SA.refresh('orientation'));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)SA.refresh('resume')});addEventListener('pageshow',()=>SA.refresh('pageshow'));
 if(Q.get('diag')==='sa')SA.diag(true)}
/* ---------- 진단 화면: 픽셀(px)과 CSS 좌표(css)를 나눠 표시 + 사용 가능한 사각형(초록)·피해야 할 영역(빨강) ---------- */
function renderDiag(){const p=SA.panel;if(!p)return;const n=SA.nat,k=SA.ratio(),v=SA.val;const f=o=>o?`${o.l??o[0]}, ${o.t??o[1]}, ${o.r??o[2]}, ${o.b??o[3]}`:'—';
 const T=n&&n.types||{};const css=o=>o?SIDES.map(s=>Math.round((o[s]||0)/k*10)/10).join(', '):'—';
 const usable={x:v.l,y:v.t,w:innerWidth-v.l-v.r,h:innerHeight-v.t-v.b};
 p.querySelector('.box').innerHTML=`<b>화면 경계 진단</b> <small>(px = 물리 픽셀, css = CSS 좌표)</small><table>
 <tr><td>CSS 화면</td><td>${innerWidth} × ${innerHeight} css · DPR ${g.devicePixelRatio} · ${screen.orientation?screen.orientation.type:''}</td></tr>
 <tr><td>visualViewport</td><td>${g.visualViewport?`${Math.round(visualViewport.width)} × ${Math.round(visualViewport.height)} css, 배율 ${visualViewport.scale}`:'—'}</td></tr>
 <tr><td>네이티브</td><td>${n?`밀도 ${n.density} (${n.dpi}dpi) · 글꼴 ${n.fontScale} · 회전 ${n.rotation}° ${n.orientation} · 내비 ${n.navMode}`:'없음 (브라우저 또는 다리 없음)'}</td></tr>
 ${n?`<tr><td>창 / WebView</td><td>창 ${n.win.join('×')} px · WebView [${n.wv.join(', ')}] px (x,y,w,h) · px/css ${k.toFixed(4)}</td></tr>
 <tr><td>decor 패딩</td><td>[${n.decorPad.join(', ')}] px (네이티브가 이미 뺀 여백)</td></tr>
 <tr><td>상태바</td><td>${f(T.statusBars)} px · 보임 ${T.statusVisible}</td></tr><tr><td>내비게이션 바</td><td>${f(T.navigationBars)} px · 보임 ${T.navVisible}</td></tr>
 <tr><td>컷아웃</td><td>${f(T.displayCutout)} px</td></tr><tr><td>제스처 / 필수</td><td>${f(T.systemGestures)} / ${f(T.mandatorySystemGestures)} px</td></tr><tr><td>탭 가능 요소</td><td>${f(T.tappableElement)} px</td></tr>
 <tr><td>피할 영역</td><td>${f(n.avoidPx)} px</td></tr><tr><td>WebView 와 겹침</td><td>${f(n.overlapPx)} px = ${css(n.overlapPx)} css</td></tr><tr><td>WebView</td><td>${n.webview||''}</td></tr>`:''}
 <tr><td>env()</td><td>${SIDES.map(s=>SA.env[s]).join(', ')} css (t,r,b,l)</td></tr><tr><td>Capacitor 변수</td><td>${SIDES.map(s=>SA.cap[s]).join(', ')} css</td></tr>
 ${SA.mock?`<tr><td>모의(?sa)</td><td>${SIDES.map(s=>SA.mock[s]).join(', ')} css</td></tr>`:''}
 <tr><td><b>최종 --sa</b></td><td><b>${SIDES.map(s=>v[s]+' ('+SA.src[s]+')').join(', ')}</b> css (t,r,b,l)</td></tr>
 <tr><td>사용 가능</td><td>x ${usable.x} y ${usable.y} · ${usable.w} × ${usable.h} css</td></tr><tr><td>계산 횟수</td><td>${SA.n} · 마지막 ${SA.log.length?SA.log[SA.log.length-1].why:''}</td></tr></table>
 <div class="acts"><button data-a="refresh">다시 읽기</button><button data-a="hit">터치 영역 표시</button><button data-a="close">닫기</button></div>`;
 const fr=p.querySelector('.frame');fr.style.cssText=`left:${usable.x}px;top:${usable.y}px;width:${usable.w}px;height:${usable.h}px`;
 const red=p.querySelectorAll('.unsafe');const R=[[0,0,innerWidth,v.t],[0,innerHeight-v.b,innerWidth,v.b],[0,0,v.l,innerHeight],[innerWidth-v.r,0,v.r,innerHeight]];R.forEach((r,i)=>{red[i].style.cssText=`left:${r[0]}px;top:${r[1]}px;width:${r[2]}px;height:${r[3]}px`})}
SA.diag=on=>{if(on==null)on=!SA.panel;if(!on){if(SA.panel){SA.panel.remove();SA.panel=null;document.body.classList.remove('bp-hitmap')}return}
 if(SA.panel)return renderDiag();const p=document.createElement('div');p.className='bp-sa-diag';p.innerHTML='<i class="unsafe"></i><i class="unsafe"></i><i class="unsafe"></i><i class="unsafe"></i><i class="frame"></i><div class="box"></div>';
 document.body.appendChild(p);SA.panel=p;p.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(!a)return;e.stopPropagation();if(a.dataset.a==='close')SA.diag(false);else if(a.dataset.a==='refresh')SA.refresh('diag');else if(a.dataset.a==='hit')document.body.classList.toggle('bp-hitmap')});SA.refresh('diag-open');renderDiag()};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(window);
