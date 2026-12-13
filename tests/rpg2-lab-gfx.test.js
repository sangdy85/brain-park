// G-33~G-40 시험용 그래픽(lab/gfx) 브라우저 검사 — Chromium. 시험 화면(lab/rpg2-lab.html) 실제 플레이 경로.
// 그림 목록(lab/gfx/gfx-manifest.js)과 그림(lab/gfx/art)은 사용자 PC 에서만 설치되므로 없으면 '건너뜀'으로 끝낸다 (CI 에서는 꺼짐 확인만).
// 확인: 기본 꺼짐 · 켜도 운영 그림 목록 그대로 · 같은 입력이면 전투 결과·보상·미니게임 결과가 꺼짐/켜짐 동일 · 빠른 연타 중복 없음 ·
//       전투 사이 초기화 · 화면 이동/탭 숨김 정리 · 건너뛰기 · 연속 전투 누수 없음 · 연출 오류에도 전투 계속 · 그림 실패 시 대체 · 무결성 · 동작 줄이기 · 모바일 배치
'use strict';
const PW=require('playwright');/* G-56: BROWSER=chromium|chrome|msedge|firefox|webkit (기본 chromium) */const BR=process.env.BROWSER||'chromium';const chromium={launch:o=>BR==='firefox'?PW.firefox.launch(Object.assign({},o,process.env.FF_EXE?{executablePath:process.env.FF_EXE}:{})):BR==='webkit'?PW.webkit.launch(o):PW.chromium.launch(Object.assign({},o,BR==='chrome'||BR==='msedge'?{channel:BR}:{}))};const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const fs=require('fs'),path=require('path');
const PORT=+process.env.PORT||8897,BASE=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html`;const SHOT=process.env.LAB_SHOT_DIR||null;
const HAVE=fs.existsSync(path.join(__dirname,'..','lab','gfx','gfx-manifest.js'));
const N_BATTLES=+process.env.GFX_BATTLES||3;
// 결정적 입력: Math.random 고정 씨앗 + 시각으로 만드는 이름표(Date.now().toString(36))만 고정. 시간 자체는 그대로 흐름(대기·쿨타임 정상) (꺼짐/켜짐 비교용. 게임 코드는 그대로)
const DET=`(()=>{let s=20261213;Math.random=function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};const ts=Number.prototype.toString;Number.prototype.toString=function(r){const v=Number(this);if(r===36&&v>1e12&&v<1e13)return 'ts0';return ts.call(this,r)}})();`;
const st=p=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);if(!d)return null;const B=d.labBattle;let log=null;try{log=B?LAB.rebuild(B).log:null}catch(e){log='rebuild-err'}
 return {lv:window.BP2.GROWTH.levelOf(d),exp:d.exp,gold:d.gold,hp:d.hp,mp:d.mp,sg:d.sg&&d.sg.g,kills:d.kills,bag:(d.bag||[]).filter(x=>x&&x.uid).map(x=>[x.slot,x.grade,x.lv]),
  drops:(d.drops||[]).length,battle:B&&{bid:B.bid,n:B.acts.length,end:B.end,acts:B.acts.map(a=>[a.kind,a.skill||'',a.mg||'',a.tier||''])},log}});
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:120000});
async function playMg(p,io,solve){await p.waitForSelector('.m2 .m2-start',{timeout:20000});await p.click('.m2-start');await p.waitForFunction(()=>['memorize','play','done'].includes(__m2.S.phase),null,{timeout:15000});
 const id=await p.evaluate(()=>__m2.S.id);if(solve){await p.waitForFunction(()=>__m2.S.phase==='play');try{if(id==='mg2:stroop')await PLAY.LG.solveStroop(p,io,false);else if(id==='mg2:oddone')await PLAY.LG.solveOdd(p,io);else await PLAY.LG.solveAnagram(p,io,false)}catch(e){}}else await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:120000}).catch(()=>{});const r=await p.evaluate(()=>__m2.S.result);if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});return r}
async function defend(p){const open=await p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||(!window.__lab.busy),null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
 if(!open)return false;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*0.5);S.onTest&&S.onTest()});return true}
async function open(br,o){o=o||{};const ctx=await br.newContext({viewport:o.vp||{width:1280,height:900},serviceWorkers:'block',reducedMotion:o.rm?'reduce':'no-preference'});if(o.det)await ctx.addInitScript(DET);
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('CONSOLE '+m.text())});
 const req=[];p.on('request',r=>req.push(r.url()));if(o.route)await o.route(p);
 await p.goto(BASE+(o.hash||'#labtest'));await p.waitForFunction(()=>window.__labReady===true);await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone','mg2:anagram']});return {ctx,p,errs,req}}
const goBattle=async p=>{const t=await p.$('#tabs button[data-t="battle"]');if(t&&await t.isVisible())await t.click()};
/* 긴 연속 전투(GFX_BATTLES>3): 사냥이 끝났거나 HP 0이면 화면의 '왕국 복귀' 버튼을 눌러 회복 (게임 규칙 그대로) */
async function restIfNeeded(p){const need=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return !d.labHunt||d.labHunt.done||/HP 0\//.test((document.getElementById('char')||{}).innerText||'')});if(!need)return false;await p.click('#kret');await p.waitForFunction(()=>!window.__lab.busy);globalThis.__rest=(globalThis.__rest|0)+1;return true}
async function newChar(p,cls){await p.selectOption("#age","8");await p.click(`[data-c="${cls||"sword"}"]`);await goBattle(p);await p.waitForSelector("#bstart")}
async function battle(p,o){o=o||{};const io=PLAY.LG.input(p,null);const res=[];await goBattle(p);await p.click('#bstart');await p.waitForFunction(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labBattle&&!d.labBattle.end},null,{timeout:10000});await idle(p);
 for(let i=0;i<30;i++){const s=await st(p);if(!s.battle||s.battle.end)break;const sel='[data-use]:not([disabled])';await p.waitForSelector(sel,{timeout:30000});
  if(o.mash){await p.evaluate(sel=>{const b=document.querySelector(sel);for(let k=0;k<6;k++)b.click()},sel)}else await p.click(sel);
  try{res.push(await playMg(p,io,o.solve!==false&&(i%3!==2)))}catch(e){const dbg=await p.evaluate(()=>({busy:window.__lab.busy,m2:!!document.querySelector('.m2'),def:!!document.querySelector('.r2-def'),txt:(document.getElementById('battle')||{}).innerText.slice(0,200),log:(document.getElementById('log')||{}).innerText.slice(0,300)}));console.log('turn',i,JSON.stringify(dbg));throw e}for(let k=0;k<3;k++){if(!(await defend(p)))break}await idle(p);if(o.after)await o.after(i)}
 return res}

(async()=>{if(!HAVE){console.log('rpg2-lab-gfx: 시험 그래픽이 설치되지 않음 → 꺼짐 확인만');}
const srv=await serve(PORT);const br=await chromium.launch();const R={};
try{
 // 1. 기본 꺼짐: 시험 그래픽 파일 요청 없음, 운영 그림 목록 그대로
 {const {ctx,p,errs,req}=await open(br);const s=await p.evaluate(()=>({on:window.BP_GFX_ON,g:!!window.__gfx,lab:window.__labArt&&window.__labArt.lab,prod:Object.keys(window.BP_ASSETS||{}).length}));
  check(s.on===false&&!s.g&&!req.some(u=>/\/lab\/gfx\/(gfx-manifest|gfx-runtime|art\/)/.test(u)),'기본 꺼짐: 시험 그래픽 목록·그림 요청 없음 '+JSON.stringify(s));check(errs.length===0,'꺼짐 오류 없음 '+errs.join('|'));R.off=s;await ctx.close()}
 if(!HAVE){done('rpg2-lab-gfx');return}
 // 2. 켜짐: 시험 화면 목록에만 더함, 운영 목록·승인 상태 그대로
 {const {ctx,p,errs}=await open(br,{hash:'#labtest&gfx'});await newChar(p,'sword');
  const s=await p.evaluate(()=>({on:window.BP_GFX_ON,state:__gfx.state,added:__gfx.added,prod:Object.keys(window.BP_ASSETS||{}).length,labN:window.__labArt&&window.__labArt.lab,gfxN:Object.keys(window.BP_ASSETS_GFX||{}).length,approved:BP_GFX_MANIFEST.approved,channel:BP_GFX_MANIFEST.channel}));
  check(s.on&&s.state==='running'&&s.added>100&&s.approved===false&&s.channel==='lab-unapproved','켜짐: 시험 목록에 '+s.added+'개, 승인 아님 표시');check(s.prod===R.off.prod,'운영 그림 목록(BP_ASSETS) 개수 그대로 '+s.prod);check(s.labN===R.off.lab&&s.gfxN===s.added,'사용자 시험 등록 목록(BP_ASSETS_LAB) 그대로 '+s.labN+', 후보는 별도 목록 '+s.gfxN);
  const v=await p.evaluate(()=>__gfx.verify());check(v.bad.length===0,`무결성: ${v.checked}개 sha256 일치 (불일치 ${v.bad.length})`);R.verify=v.checked;
  // 저장 키 그대로 (설정만 bp2lab-gfx-q 추가 가능)
  const keys=await p.evaluate(()=>Object.keys(localStorage).sort());check(keys.every(k=>/^bp2lab|^bp2lab-gfx|^brainpark/.test(k)),'저장 키: '+keys.join(','));check(errs.length===0,'켜짐 오류 없음 '+errs.join('|'));await ctx.close()}
 // 2b. 우선순위: 운영 등록 그림(승인 경로)이 있으면 자동 추천 후보보다 먼저
 {const PNG1='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const {ctx,p,errs}=await open(br,{hash:'#labtest&gfx',route:async p=>p.route(/\/assets\/present\.js/,r=>r.fulfill({contentType:'application/javascript',body:`(function(g){g.BP_ASSETS={'hero.sword':'${PNG1}'};g.BP_ASSETS_ALT={};g.BP_ASSETS_VERSION='syn';})(self);`}))});
  await newChar(p,'sword');const s=await p.evaluate(()=>({src:(document.querySelector('#char img.art.hero')||{}).src||'',mon:(document.querySelector('#battle img.art')||{}).src||'',shadowed:__gfx.shadowed}));
  check(s.src.startsWith('data:image/png')&&s.shadowed>=1,'운영 등록 그림이 후보보다 우선 (hero.sword = 운영 그림, 가려진 후보 '+s.shadowed+')');check(errs.length===0,'우선순위 검사 오류 없음');await ctx.close()}
 // 3. 같은 입력 → 꺼짐/켜짐 결과 동일 (전투 기록·피해·보상·미니게임 결과·성장)
 const runDet=async hash=>{const {ctx,p,errs}=await open(br,{hash,det:true});await newChar(p,'mage');const mg=[];let rest=0;for(let b=0;b<N_BATTLES;b++){if(N_BATTLES>3&&await restIfNeeded(p))rest++;try{mg.push(await battle(p))}catch(e){const dbg=await p.evaluate(()=>({b:document.getElementById('battle').innerText.slice(0,300),char:(document.getElementById('char')||{}).innerText.slice(0,200),bs:(document.getElementById('bstart')||{}).disabled}));console.log('battle',b,JSON.stringify(dbg));throw e}}const s=await st(p);
  const g=await p.evaluate(()=>window.__gfx?{stats:__gfx.stats(),errors:__gfx.errors,ev:__gfx.events.filter(e=>e.t==='seq').length}:null);await ctx.close();return {s,mg,errs,g}};
 const off=await runDet('#labtest'),on=await runDet('#labtest&gfx');
 check(JSON.stringify(off.mg)===JSON.stringify(on.mg),'미니게임 결과 동일: '+JSON.stringify(on.mg).slice(0,120));
 for(const k of ['lv','exp','gold','hp','mp','sg','kills','bag','drops'])check(JSON.stringify(off.s[k])===JSON.stringify(on.s[k]),`${k} 동일 (꺼짐 ${JSON.stringify(off.s[k])} / 켜짐 ${JSON.stringify(on.s[k])})`);
 check(JSON.stringify(off.s.battle)===JSON.stringify(on.s.battle)&&JSON.stringify(off.s.log)===JSON.stringify(on.s.log),'마지막 전투 행동·기록(피해·치명타·처치) 동일');
 check(on.g&&on.g.ev>0&&on.g.errors.length===0,'켜짐: 연출 '+(on.g&&on.g.ev)+'번 실행, 연출 오류 0');check(!off.errs.length&&!on.errs.length,'오류 없음 '+off.errs.concat(on.errs).join('|'));
 R.det={rest:globalThis.__rest|0,battles:N_BATTLES,off:off.s.kills,on:on.s.kills,gold:on.s.gold,exp:on.s.exp,seq:on.g&&on.g.ev};
 // 4. 빠른 연타: 같은 스킬 버튼 6번 → 행동 1번 (꺼짐과 같은 규칙)
 for(const hash of ['#labtest','#labtest&gfx']){const {ctx,p}=await open(br,{hash});await newChar(p,'archer');await goBattle(p);await p.click('#bstart');await p.waitForFunction(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labBattle&&!d.labBattle.end});await idle(p);
  const n0=(await st(p)).battle.n;await p.evaluate(()=>{const b=document.querySelector('[data-use]:not([disabled])');for(let k=0;k<6;k++)b.click()});const io=PLAY.LG.input(p,null);await playMg(p,io,true);for(let k=0;k<3;k++){if(!(await defend(p)))break}await idle(p);
  const s=await st(p);const atk=s.battle.acts.slice(n0).filter(a=>a[0]==='atk').length;check(atk===1,`${hash} 연타 6번 → 공격 행동 ${atk}번`);R['mash'+hash]=atk;await ctx.close()}
 // 5. 연속 전투 누수·정리·건너뛰기·탭 숨김·화면 이동
 {const {ctx,p,errs}=await open(br,{hash:'#labtest&gfx'});await newChar(p,'tao');const mem=[];
  for(let b=0;b<Math.max(3,N_BATTLES+1);b++){if(N_BATTLES>3)await restIfNeeded(p);await battle(p,{after:async i=>{if(i===0){await p.click('#battle .stage').catch(()=>{});const k=await p.evaluate(()=>__gfx.stats());if(k.anims>0)errs.push('skip left '+k.anims)}}});
   await p.waitForFunction(()=>{const k=__gfx.stats();return k.anims===0&&k.timers===0&&k.fxNodes===0},null,{timeout:10000}).catch(()=>{});const k=await p.evaluate(()=>({...__gfx.stats(),nodes:document.getElementsByTagName('*').length,heap:performance.memory?performance.memory.usedJSHeapSize:null}));mem.push(k)}
  check(mem.every(k=>k.anims===0&&k.timers===0&&k.fxNodes===0),'전투 뒤 10초 안에 연출·타이머·이펙트 0 (영구 잔류 없음): '+JSON.stringify(mem.map(k=>[k.anims,k.timers,k.fxNodes])));
  check(mem[mem.length-1].cache<=160,'그림 캐시 상한 160 이하: '+mem[mem.length-1].cache);check(mem[mem.length-1].nodes-mem[0].nodes<400,'DOM 노드 증가 제한: '+mem.map(k=>k.nodes).join('→'));R.mem=mem;
  // 탭 숨김 → 즉시 정리
  await goBattle(p);await p.click('#bstart');await p.waitForSelector('#battle .stage');await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});
  const h=await p.evaluate(()=>__gfx.stats());await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))});check(h.anims===0&&h.timers===0,'탭 숨김 시 연출 정리 '+JSON.stringify(h));
  // 화면 이동(새로 고침) 중 연출 → 정리, 같은 전투 이어짐
  await p.waitForFunction(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d.labBattle&&!d.labBattle.end});await idle(p);const before=await st(p);await p.evaluate(()=>{const b=document.querySelector('[data-use]:not([disabled])');if(b)b.click()});await p.waitForTimeout(150);await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.waitForFunction(()=>window.__gfx&&__gfx.stats().anims===0&&__gfx.stats().timers===0,null,{timeout:8000}).catch(()=>{});
  const after=await st(p);const k2=await p.evaluate(()=>__gfx.stats());check(after.battle&&before.battle&&after.battle.bid===before.battle.bid&&after.battle.n>=before.battle.n&&k2.anims===0,'이동 뒤 같은 전투 유지·연출 0: '+JSON.stringify([before.battle&&before.battle.n,after.battle&&after.battle.n,after.battle&&before.battle&&after.battle.bid===before.battle.bid,k2.anims]));
  check(errs.length===0,'연속 전투 오류 없음 '+errs.join('|'));await ctx.close()}
 // 6. 연출이 깨져도 전투 계속 (Element.animate 가 오류를 내도록)
 {const {ctx,p,errs}=await open(br,{hash:'#labtest&gfx',route:async p=>p.addInitScript(()=>{Element.prototype.animate=function(){throw new Error('anim broken (test)')}})});await newChar(p,'sword');const r=await battle(p);const s=await st(p);
  const g=await p.evaluate(()=>({state:__gfx.state,err:__gfx.errors.length}));check(s.battle&&s.battle.end,'연출 오류 상황에서도 전투 끝까지 진행 ('+s.battle.end+', 연출 오류 '+g.err+'건, 상태 '+g.state+')');check(errs.filter(e=>!/anim broken/.test(e)).length===0,'다른 오류 없음');await ctx.close()}
 // 7. 그림 하나 실패 → 이모지 대체, 오류 없이 진행
 {const {ctx,p,errs}=await open(br,{hash:'#labtest&gfx',route:async p=>p.route(/\/lab\/gfx\/art\/hero\.archer\.webp/,r=>r.abort())});await newChar(p,'archer');await goBattle(p);await p.click('#bstart');await p.waitForSelector('#battle .stage');await p.waitForTimeout(800);
  const s=await p.evaluate(()=>({emo:!!document.querySelector('#battle .st-hero .emo'),fail:(window.__labArtFail||[]).length}));check(s.emo&&s.fail>=1,'그림 실패 → 이모지 대체 '+JSON.stringify(s));check(errs.length===0,'대체 중 오류 없음 '+errs.join('|'));await ctx.close()}
 // 8. 동작 줄이기 + 모바일 배치(390·360): 그림이 무대 안, 이름표·HP 줄이 버튼과 안 겹침
 for(const [vp,rm] of [[{width:390,height:844},true],[{width:360,height:740},false],[{width:1280,height:900},false]]){const {ctx,p,errs}=await open(br,{hash:'#labtest&gfx',vp,rm});await newChar(p,'mage');await goBattle(p);await p.click('#bstart');await p.waitForSelector('#battle .stage');await p.waitForTimeout(1200);
  const L=await p.evaluate(()=>{const st=document.querySelector('#battle .stage').getBoundingClientRect();const out=[...document.querySelectorAll('#battle .stage img.art')].map(i=>i.getBoundingClientRect()).filter(r=>r.left<st.left-1||r.right>st.right+1||r.top<st.top-1);
   const btn=[...document.querySelectorAll('#battle button')].map(b=>b.getBoundingClientRect());const lab=[...document.querySelectorAll('#battle .st-name')].map(b=>b.getBoundingClientRect());const ov=lab.filter(a=>btn.some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top));
   return {out:out.length,ov:ov.length,rm:document.documentElement.dataset.gfxRm,w:st.width}});
  check(L.out===0&&L.ov===0,`${vp.width}px: 무대 밖 그림 ${L.out}, 버튼과 겹친 이름표 ${L.ov}`);if(rm)check(L.rm==='1','동작 줄이기 설정 반영 (prefers-reduced-motion)');
  if(vp.width===1280){/* RPG2 12차 게임 화면 설정(동작 줄이기·저사양, body.rm/lowfx)을 그래픽 계층도 따름 */for(const t of ['char','my','info']){const tb=await p.$('#tabs button[data-t="'+t+'"]');if(tb&&await tb.isVisible()&&!(await p.$('[data-view="low"]')))await tb.click()}const vb=await p.$('[data-view="low"]');
   if(vb){await vb.click();await p.waitForTimeout(150);const v=await p.evaluate(()=>({rm:document.documentElement.dataset.gfxRm,q:document.documentElement.dataset.gfxQ,body:document.body.className}));check(v.rm==='1'&&v.q==='low','게임 저사양 설정 → 그래픽 동작 줄이기·낮은 품질 '+JSON.stringify(v));await (await p.$('[data-view="low"]')).click();await p.waitForTimeout(150);const w=await p.evaluate(()=>({rm:document.documentElement.dataset.gfxRm,q:document.documentElement.dataset.gfxQ}));check(w.rm==='0'&&w.q!=='low','게임 저사양 끄면 그래픽도 원래대로 '+JSON.stringify(w))}else check(false,'게임 화면 설정 버튼(data-view) 못 찾음')}
  if(SHOT)await p.screenshot({path:path.join(SHOT,`gfx-${vp.width}${rm?'-rm':''}.png`)});check(errs.length===0,vp.width+'px 오류 없음 '+errs.join('|'));await ctx.close()}
 if(process.env.GFX_JSON)fs.writeFileSync(process.env.GFX_JSON,JSON.stringify(R,null,1));
}catch(e){check(false,'예외: '+(e&&e.stack||e))}finally{await br.close();srv.kill()}
done('rpg2-lab-gfx')})();
