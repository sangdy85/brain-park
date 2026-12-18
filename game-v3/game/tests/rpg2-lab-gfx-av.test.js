// G-46~G-53 시험 그래픽의 소리·화면 디자인·장비/왕국/등급 표현 검사 — Chromium. 시험 화면(lab/rpg2-lab.html) 전용.
// 그림 목록(lab/gfx/gfx-manifest.js)이 없으면(CI) 기본 꺼짐만 확인한다. 전투 결과 동일성은 rpg2-lab-gfx.test.js 가 맡는다(소리·디자인도 같이 켜진 상태로 비교).
// 확인: 꺼짐이면 소리·디자인 파일 요청 없음 · 첫 터치 전에는 오디오 없음 · 효과음 목록·최고 음량 범위 · 음소거·반복 제한·동시 재생 상한 ·
//       설정 저장 키는 시험 이름 공간만 · 버튼 글자/배경 대비 · 터치 화면 버튼 44px · 몬스터 등급·무기 레이어·왕국 아이콘 · 펫·효과음 미리보기 화면
'use strict';const __ok=v=>v===true;
const PW=require('playwright');/* G-56: BROWSER=chromium|chrome|msedge|firefox|webkit (기본 chromium) */const BR=process.env.BROWSER||'chromium';const chromium={launch:o=>BR==='firefox'?PW.firefox.launch(Object.assign({},o,process.env.FF_EXE?{executablePath:process.env.FF_EXE}:{})):BR==='webkit'?PW.webkit.launch(o):PW.chromium.launch(Object.assign({},o,BR==='chrome'||BR==='msedge'?{channel:BR}:{}))};const {serve,check,done}=require('./_util');const fs=require('fs'),path=require('path');
const PORT=+process.env.PORT||8898,ROOT=`http://127.0.0.1:${PORT}`,BASE=ROOT+'/lab/rpg2-lab.html';
const HAVE=fs.existsSync(path.join(__dirname,'..','lab','gfx','gfx-manifest.js'));
async function open(br,o){o=o||{};const ctx=await br.newContext(Object.assign({viewport:o.vp||{width:1280,height:900},serviceWorkers:'block'},o.ctx||{}));const p=await ctx.newPage();const errs=[],req=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('CONSOLE '+m.text())});p.on('request',r=>req.push(r.url()));
 await p.goto(BASE+(o.hash||'#labtest'));await p.waitForFunction(()=>window.__labReady===true);return {ctx,p,errs,req}}
async function newChar(p,cls){await p.selectOption('#age','8');await p.click(`[data-c="${cls||'sword'}"]`);const t=await p.$('#tabs button[data-t="battle"]');if(t&&await t.isVisible())await t.click();await p.waitForSelector('#bstart')}
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();
try{
 {const {ctx,p,req}=await open(br);check(!req.some(u=>/gfx-(sound|ui)|gfx-runtime/.test(u))&&await p.evaluate(()=>!window.__gfxSound&&!document.querySelector('link[href*="gfx-ui.css"]')),'기본 꺼짐: 소리·디자인·런타임 파일을 읽지 않음');await ctx.close()}
 if(!HAVE){check(true,'시험 그래픽 미설치 (CI) — 꺼짐 확인만');return}
 {const {ctx,p,errs}=await open(br,{hash:'#labtest&gfx'});
  const s0=await p.evaluate(()=>__gfxSound.stats());check(s0.ctx==='none'&&!s0.unlocked,'첫 터치 전에는 오디오를 만들지 않음 (모바일 자동 재생 규칙)');
  const L=await p.evaluate(()=>__gfxSound.list());const cats=L.reduce((o,x)=>(o[x.c]=(o[x.c]||0)+1,o),{});check(L.length>=40&&L.length<=60,`효과음 ${L.length}종 (40~60) ${JSON.stringify(cats)}`);
  const need=['atk.sword','atk.swordHeavy','atk.arrow','atk.magic','atk.ki','atk.fire','atk.ice','atk.thunder','hit','guard','evade','crit','boss.intro','win','exp','levelup','item','item.rare','enhance.ok','enhance.fail','pet.hatch','pet.grow','build.done','ui.click','ui.open','ui.ok','ui.cancel','mg.correct','mg.wrong','mg.timeout'];
  check(need.every(id=>L.some(x=>x.id===id)),'요청 목록의 소리 모두 있음 (전투 14·성장 9·UI 7) '+need.filter(id=>!L.some(x=>x.id===id)).join(','));
  const M=await p.evaluate(async()=>{const o=[];for(const x of __gfxSound.list()){const r=await __gfxSound.render(x.id,22050);if(!r)return null;o.push([x.id,r.peak,r.dur])}return o});
  if(!M)console.log('  - 건너뜀(미검증): 이 브라우저에 OfflineAudioContext 가 없어 음량 측정 불가 ('+BR+'). 측정은 Chromium·Firefox 결과로 판단');else{const hi=M.filter(m=>m[1]>0.6),lo=M.filter(m=>m[1]<0.04),long=M.filter(m=>m[2]>2.5);check(!hi.length&&!lo.length&&!long.length,`정규화: 최고 음량 0.04~0.6, 길이 2.5초 이하 (최대 ${Math.max(...M.map(m=>m[1])).toFixed(2)}) ${[...hi,...lo,...long].map(m=>m[0]).join(',')}`);}
  const noAudio=await p.evaluate(()=>typeof(window.AudioContext||window.webkitAudioContext)!=='function');
  await p.mouse.click(3,3);const s1=await p.evaluate(()=>__gfxSound.stats());
  if(noAudio){check(s1.ctx==='none'&&__ok(await p.evaluate(()=>__gfxSound.play('hit')===false)),'Web Audio 없는 브라우저: 소리만 꺼지고 오류 없이 계속 ('+BR+')');console.log('  - 건너뜀(미검증): 이 브라우저('+BR+')에는 Web Audio 가 없어 실제 재생·반복 제한·동시 상한은 확인 불가');}else{check(s1.unlocked&&s1.ctx!=='none','터치하면 오디오 준비 ('+s1.ctx+')');
  const rep=await p.evaluate(()=>[__gfxSound.play('hit'),__gfxSound.play('hit')]);check(rep[0]===true&&rep[1]===false,'같은 소리 70ms 안 반복은 한 번만 '+JSON.stringify(rep));
  const burst=await p.evaluate(()=>{const ids=__gfxSound.list().map(x=>x.id);let ok=0;for(const id of ids)if(__gfxSound.play(id))ok++;return {ok,st:__gfxSound.stats()}});check(burst.st.maxVoices<=10&&burst.ok<=10,`동시 재생 상한 10 (한꺼번에 ${burst.ok}개 재생, 나머지 생략)`);
  }
  await p.waitForTimeout(2600);const mute=await p.evaluate(()=>{__gfxSound.set('mute',true);const r=__gfxSound.play('win');__gfxSound.set('mute',false);return r});check(mute===false,'음소거면 재생 안 함');
  const keys=await p.evaluate(()=>Object.keys(localStorage).filter(k=>/gfx/.test(k)));check(keys.every(k=>/^bp2lab-gfx/.test(k)),'소리·그래픽 설정 저장 키는 시험 이름 공간(bp2lab-gfx*)만 '+keys.join(','));
  await newChar(p,'sword');await p.click('#bstart');await p.waitForSelector('#battle .stage .gfx-a');await p.waitForTimeout(600);
  const V=await p.evaluate(()=>({tier:[...document.querySelectorAll('.st-mon')].every(m=>!!m.dataset.gfxTier),wpn:!!document.querySelector('.st-hero .gfx-wpn'),aura:(document.querySelector('.st-hero .gfx-a')||{}).dataset.gfxAura,king:[...document.querySelectorAll('#kingdom .gfx-bld')].map(i=>i.dataset.id)}));
  check(V.tier&&V.wpn&&V.aura!=null,'전투: 몬스터 등급 표시·착용 무기 레이어·장비 등급 오라 '+JSON.stringify(V).slice(0,120));
  check(['bld.hall','bld.inn','bld.smith','bld.shop','bld.library'].every(k=>V.king.some(x=>x.startsWith(k))),'왕국 건물 5종 그림 (단계별) '+V.king.join(','));
  /* 버튼 글자·배경 대비 (디자인이 기능을 가리지 않는지) */
  const C=await p.evaluate(()=>{const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;const [r,g,b,a]=m.map(Number);if(a===0)return null;return [r,g,b].map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}).reduce((s,v,i)=>s+v*[0.2126,0.7152,0.0722][i],0)};
   const bgOf=el=>{for(let e=el;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage&&cs.backgroundImage!=='none'&&/gradient/.test(cs.backgroundImage)){const m=cs.backgroundImage.match(/rgba?\([^)]*\)/);if(m)return m[0]}const l=lum(cs.backgroundColor);if(l!=null)return cs.backgroundColor}return 'rgb(255,255,255)'};
   const bad=[];let n=0;for(const b of document.querySelectorAll('button')){const r=b.getBoundingClientRect();if(!r.width||!r.height||!(b.textContent||'').trim()||getComputedStyle(b).visibility==='hidden')continue;n++;const f=lum(getComputedStyle(b).color),g=lum(bgOf(b));const cr=(Math.max(f,g)+0.05)/(Math.min(f,g)+0.05);if(cr<3)bad.push((b.textContent||'').trim().slice(0,12)+':'+cr.toFixed(1))}return {n,bad}});
  check(C.bad.length===0,`버튼 ${C.n}개 글자/배경 대비 3:1 이상 ${C.bad.join(' | ')}`);
  check(errs.length===0,'오류 없음 '+errs.join('|'));await ctx.close()}
 {const {ctx,p}=await open(br,{hash:'#labtest&gfx',vp:{width:390,height:844},ctx:{isMobile:true,hasTouch:true,deviceScaleFactor:2}});await newChar(p,'mage');
  const T=await p.evaluate(()=>{const small=[];for(const b of document.querySelectorAll('button,select')){const r=b.getBoundingClientRect();if(!r.width||!r.height)continue;if(r.height<43.5||r.width<43.5)small.push((b.textContent||b.id||'').trim().slice(0,10)+' '+Math.round(r.width)+'x'+Math.round(r.height))}return small});
  check(T.length===0,'터치 화면(390px): 보이는 버튼·선택 상자 모두 44px 이상 '+T.slice(0,8).join(' | '));await ctx.close()}
 {const {ctx,p}=await open(br,{hash:'#labtest&gfx&gfx-q=low'});await p.evaluate(()=>__gfx.setQuality('low'));await newChar(p,'archer');await p.click('#bstart');await p.waitForSelector('#battle .stage .gfx-a');await p.waitForTimeout(400);
  const lw=await p.evaluate(()=>({wpn:!!document.querySelector('.st-hero .gfx-wpn'),q:document.documentElement.dataset.gfxQ}));check(lw.q==='low'&&!lw.wpn,'품질 낮음: 무기 레이어·오라 같은 장식 생략');await p.evaluate(()=>__gfx.setQuality('normal'));await ctx.close()}
 {const ctx=await br.newContext();const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(ROOT+'/lab/gfx/pet-lab.html');await p.waitForFunction(()=>window.__petLab);const P=await p.evaluate(()=>__petLab);
  await p.click('section button[data-a="hatch"]');await p.click('section button[data-a="jump"]');await p.waitForTimeout(1200);check(P.cards>=10&&P.actions>=9&&errs.length===0,`펫 연출 미리보기: 펫 ${P.cards}종 · 연출 ${P.actions}가지 (게임 미연결)`);
  await p.goto(ROOT+'/lab/gfx/sound-lab.html');const n=await p.$$eval('[data-id]',x=>x.length);check(n>=40,'효과음 목록 화면 '+n+'종');await ctx.close()}
}catch(e){check(false,'예외: '+(e&&e.stack||e))}finally{await br.close();srv.kill()}
done('rpg2-lab-gfx-av')})();
