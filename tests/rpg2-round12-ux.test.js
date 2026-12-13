// 12차 첫 사용자 경험: 직업 카드 설명, 화면마다 짧은 도움말(하나씩·알았어요·끄기·다시 보기), 도움말은 게임 저장을 바꾸지 않음,
//   320 폭에서 시작 화면 고르기 칸·직업 카드·도움말 버튼이 손가락 크기(44px 이상). 자동 검사 기본(#labtest)에서는 도움말이 안 보임(기존 검사 환경 그대로).
'use strict';
const {chromium,ctxOpts}=require('./_pw');const {serve,check,done}=require('./_util');const path=require('path');
const PORT=+process.env.PORT||8922,BASE=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n';
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:60000});
const tips=p=>p.evaluate(()=>[...document.querySelectorAll('main>section.on .tip')].map(t=>t.dataset.tipid));
const save=p=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d?JSON.stringify(d):null});
const size=(p,sel)=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.getBoundingClientRect().width>0).map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]}),sel);
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{
 // 기본 자동 검사 주소: 도움말 없음
 {const ctx=await br.newContext(ctxOpts({viewport:{width:390,height:844}}));const p=await ctx.newPage();await p.goto(BASE);await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');
  check((await p.$$('.tip')).length===0,'#labtest 기본: 도움말 안 보임 (기존 검사 환경 그대로)');await ctx.close()}
 const ctx=await br.newContext(ctxOpts({viewport:{width:320,height:568},isMobile:true,hasTouch:true,serviceWorkers:'block'}));const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(BASE+'&tut');await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');
 // 직업 카드
 const cards=await p.evaluate(()=>[...document.querySelectorAll('button.clscard')].map(b=>b.textContent.replace(/\s+/g,' ').trim()));
 check(cards.length===4&&cards.every(t=>/(가까이에서 싸워요|멀리서 공격해요) · 체력 \d+/.test(t)&&/첫 스킬 .+ · 필살기 .+/.test(t)),'직업 카드 4장: 싸우는 거리·체력·첫 스킬·필살기 '+JSON.stringify(cards[0]));
 check(cards.some(t=>/검사.*가까이에서 싸워요 · 체력 50.*기본 검 베기.*섬광검/.test(t))&&cards.some(t=>/마법사.*멀리서 공격해요 · 체력 45.*매직 미사일.*메테오/.test(t)),'설명은 기존 자료 그대로 (검사 체력 50·섬광검, 마법사 체력 45·메테오)');
 // 손가락 크기
 const sz={card:await size(p,'button.clscard'),sel:await size(p,'#age'),cb:await size(p,'#usem,#bset'),tip:await size(p,'.tip button'),file:await size(p,'input[type=file]')};
 const ok44=a=>a.length&&a.every(([w,h])=>h>=44&&w>=44);
 check(ok44(sz.card)&&ok44(sz.sel)&&ok44(sz.tip)&&sz.file.every(([w,h])=>h>=44)&&sz.cb.every(([w,h])=>w>=26&&h>=26),'320 폭: 직업 카드·나이 고르기·도움말 버튼·파일 고르기 44px 이상, 체크 상자 26px '+JSON.stringify(sz));
 check(await p.evaluate(()=>[...document.querySelectorAll('button.clscard,.tip button,#age')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1})),'320 폭: 카드·도움말 버튼이 가로로 잘리지 않음');
 check(JSON.stringify(await tips(p))==='["cls"]','직업 화면 도움말 하나 (cls)');
 await p.click('[data-tip="cls"]');check((await tips(p)).length===0,'알았어요 → 사라짐');
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);check((await p.$$('.tip')).length===0,'새로고침 뒤에도 다시 안 나옴 (본 기록 유지)');
 await p.click('[data-c="mage"]');await p.waitForSelector('#tabs button[data-t]');
 await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');
 check(JSON.stringify(await tips(p))==='["adv"]','모험 화면 도움말 하나 (adv)');
 const s0=await save(p);await p.click('[data-tip="adv"]');const s1=await save(p);check(s0===s1,'도움말 닫기는 게임 저장을 바꾸지 않음');
 await p.click('#adv [data-ch="1"]');await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on'));await idle(p);
 check(JSON.stringify(await tips(p))==='["atk"]','전투(내 차례) 도움말은 한 번에 하나: 공격 설명 먼저');
 await p.click('[data-tip="atk"]');check(JSON.stringify(await tips(p))==='["bars"]','공격 설명을 닫으면 다음: HP·MP·초필살 게이지 설명');
 check(await p.evaluate(()=>/HP 가 0 이 되면 져요/.test(document.querySelector('main>section.on .tip').textContent)&&/초필살 게이지가 100/.test(document.querySelector('main>section.on .tip').textContent)),'게이지 설명 문구');
 await p.click('[data-tipoff]');check((await p.$$('.tip')).length===0,'도움말 끄기 → 모든 도움말 안 보임');
 // 다시 보기: 전투 화면 밖에서 (내 정보)
 await p.evaluate(()=>window.__lab.L.SAVE.tx('t-end',d=>{d.labBattle.end='lose';d.labHunt.done=true;return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);await idle(p);
 const lose=await tips(p);check(lose.length===0,'꺼 둔 동안 진 화면에도 도움말 없음');
 await p.click('#bclose').catch(()=>{});await idle(p);await p.click('#tabs button[data-t="me"]');await p.waitForSelector('[data-tipreset]');const s2=await save(p);await p.click('[data-tipreset]');
 const s3=await save(p);check(s2===s3,'도움말 다시 보기도 게임 저장을 바꾸지 않음');
 await p.click('#tabs button[data-t="kingdom"]');check(JSON.stringify(await tips(p))==='["kd"]','다시 보기 → 왕국 도움말 다시 나옴');
 await p.click('#tabs button[data-t="shop"]');const tp=await tips(p);check(tp.includes('pot')&&await p.evaluate(()=>/전투가 끝난 뒤에만/.test(document.querySelector('main>section.on .tip').textContent)),'상점 도움말: 물약은 전투가 끝난 뒤에만');
 check(errs.length===0,'화면 오류 0 '+errs.slice(0,2).join('|'));await ctx.close();
}catch(e){check(false,'예외 '+(e&&e.stack||e))}finally{await br.close();srv.kill()}
done('12차 첫 사용자 도움말·터치 크기')})();
