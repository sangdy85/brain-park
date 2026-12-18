// 12차 모바일 해상도 회귀: 9개 해상도 × 세로·가로(PC 2개는 가로만) = 16개 화면 크기에서 시작·직업·모험·왕국·내 정보·상점·전투 화면마다
//   가로 넘침 0, 잘린 버튼 0, 12px 미만 글자 0, 44px 미만 터치 영역 0 (예외: 시작 화면 체크 상자 2개 26px — 줄 전체가 눌림), 화면 오류 0.
//   Chromium 모의(isMobile·hasTouch)라 실제 기기 확인이 아니에요. OUT 을 주면 전투 화면 캡처와 측정 JSON 을 남겨요.
'use strict';
const {chromium}=require('./_pw');const {serve,check,done}=require('./_util');const path=require('path'),fs=require('fs');
const PORT=+process.env.PORT||8924,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const OUT=process.env.OUT||null;if(OUT)fs.mkdirSync(OUT,{recursive:true});
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n';
const SIZES=[[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],[768,1024],[1280,720],[1920,1080]];
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:60000});
const measure=(p,scr)=>p.evaluate(scr=>{const W=innerWidth;const vis=e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'};
 const sec=document.querySelector('main>section.on')||document.body;const nav=document.getElementById('tabs');
 const inScroller=e=>{for(let x=e.parentElement;x;x=x.parentElement){const s=getComputedStyle(x);if(/(auto|scroll)/.test(s.overflowX)&&x.scrollWidth>x.clientWidth)return true}return false};
 const btns=[...sec.querySelectorAll('button,[role=button],input,select,a[href]'),...(nav?nav.querySelectorAll('button'):[])].filter(vis);
 const clipped=btns.filter(b=>{const r=b.getBoundingClientRect();return (r.left<-1||r.right>W+1)&&!inScroller(b)}).map(b=>(b.id||b.textContent||'').trim().slice(0,20));
 const small=btns.filter(b=>{const r=b.getBoundingClientRect();return r.height<44||r.width<44}).map(b=>{const r=b.getBoundingClientRect();return (b.id||b.dataset.t||b.textContent||'').trim().slice(0,14)+' '+Math.round(r.width)+'x'+Math.round(r.height)});
 const tiny=[...sec.querySelectorAll('*')].filter(e=>e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&vis(e)&&parseFloat(getComputedStyle(e).fontSize)<12).length;
 return {scr,hScroll:document.documentElement.scrollWidth>W+1,clipped,smallN:small.length,small:small.slice(0,8),btnN:btns.length,tinyText:tiny}},scr);
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const R={note:'Chromium 모의(isMobile·hasTouch) 측정. 실제 기기 아님.',rows:[]};
try{for(const [w,h] of SIZES)for(const land of [false,true]){if(w>=1280&&land)continue;const vp=land?{width:h,height:w}:{width:w,height:h};const mob=w<1280;
  const ctx=await br.newContext({viewport:vp,isMobile:mob,hasTouch:mob,serviceWorkers:'block'});const p=await ctx.newPage();const pe=[];p.on('pageerror',e=>pe.push(e.message));
  await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);const tag=`${vp.width}x${vp.height}`;const rows=[await measure(p,'start')];
  await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');rows.push(await measure(p,'class'));await p.click('[data-c="archer"]');await p.waitForSelector('#tabs button[data-t]');
  await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');rows.push(await measure(p,'adv'));
  for(const t of ['kingdom','me','shop']){const b=await p.$(`#tabs button[data-t="${t}"]`);if(b){await b.click();await p.waitForTimeout(150);rows.push(await measure(p,t))}}
  await p.click('#tabs button[data-t="adv"]');await p.click('#adv [data-ch="1"]');await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on'));await idle(p);rows.push(await measure(p,'battle'));
  if(OUT)await p.screenshot({path:`${OUT}/${tag}-battle.png`});
  R.rows.push({vp:tag,land,pageErrors:pe.length,screens:rows});await ctx.close()}
}catch(e){R.error=String(e&&e.stack||e)}finally{await br.close();srv.kill()}
if(OUT)fs.writeFileSync(`${OUT}/mobile.json`,JSON.stringify(R,null,1));
const OK_SMALL=/^(usem|bset) 26x26$/;
check(!R.error&&R.rows.length===16,'16개 화면 크기 모두 측정 '+(R.error?R.error.slice(0,200):R.rows.length));
for(const r of R.rows){const bad=[];for(const s of r.screens){if(s.hScroll)bad.push(s.scr+':가로 넘침');if(s.clipped.length)bad.push(s.scr+':잘림 '+s.clipped.join('/'));if(s.tinyText)bad.push(s.scr+':작은 글자 '+s.tinyText);const sm=s.small.filter(x=>!OK_SMALL.test(x));if(sm.length)bad.push(s.scr+':작은 터치 '+sm.join('/'))}
 check(r.pageErrors===0&&bad.length===0&&r.screens.length===7,`${r.vp} ${r.land?'가로':'세로'}: 7개 화면 넘침·잘림·작은 글자·작은 터치 0, 화면 오류 ${r.pageErrors}`+(bad.length?' '+bad.join(' '):''))}
done('12차 모바일 해상도 16개');})();