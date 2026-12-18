// 12차 저장·장애 복구 (시험 저장만, 합성 자료). 브라우저를 닫았다 다시 여는 '강제 종료' 흉내는 같은 프로필(launchPersistentContext)을 닫고 다시 연다.
//   ① 장비 착용 직후 종료 → 다시 열면 착용 그대로, 상자·장비 수 그대로 ② 물약 사용 직후 종료 → 물약 수·HP 그대로(다시 열어도 한 번 더 쓰이지 않음)
//   ③ 건설 직후 종료 → 레벨·골드 그대로, 같은 요청 재전송 없음 ④ 오프라인(네트워크 끊김) 상태에서도 전투·건설 진행, 다시 연결 뒤 그대로
//   ⑤ IndexedDB 를 못 쓰는 브라우저: 화면 오류 없이 시작, 상자 열기는 거절되고 상자·가방은 그대로(복제·유실 없음)
//   ⑥ 두 탭: 한 탭에서 건설한 뒤 다른(오래된) 탭에서 같은 건설 버튼 → 골드 한 번만
//   ⑦ 공격 미니게임 도중 강제 종료: 시작 전이면 준비한 같은 문제 유지(다시 굴리기 없음), 진행 저장 뒤면 같은 문제가 멈춘 채 다시 열리고 '이어서 하기' 뒤 끝내면 판정 1회만
// 시험 설정(기록): 합성 Lv1 상자 1개·골드·HP 를 시험 저장에 직접 넣는다 (운영 보상 아님).
'use strict';
const {chromium,ctxOpts}=require('./_pw');const {serve,check,done}=require('./_util');const fs=require('fs'),os=require('os'),path=require('path');
const PORT=+process.env.PORT||8923,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n';
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:60000});
const tx=(p,src)=>p.evaluate(s=>window.__lab.L.SAVE.tx('t-setup',new Function('d',s)),src);
const st=p=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return {gold:d.gold|0,hp:d.hp,eq:Object.assign({},d.eq),bag:(d.bag||[]).filter(x=>x&&x.uid).length,drops:(d.drops||[]).length,pots:Object.assign({},d.labPotions||{}),kd:Object.assign({},(d.kingdom&&d.kingdom.b)||{})}});
const tab=(p,t)=>p.click(`#tabs button[data-t="${t}"]`);
const BOX="const L=window.__lab.LAB;const bid=L.boxIdOf('qa-r12-box-'+Date.now(),d);d.drops.push({lv:1,kind:'weapon',from:'SYN_A1',slots:window.BP2.DATA.DROP_KIND_SLOTS.weapon,pending:17,at:Date.now(),bid,lab:true,qa:'합성 상자 (12차 복구 검사)'});return {ok:true}";
async function setup(p){await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');await p.click('[data-c="sword"]');await p.waitForSelector('#tabs button[data-t]');
 await tab(p,'adv');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])')}
(async()=>{const srv=await serve(PORT);const errs=[];const prof=fs.mkdtempSync(path.join(os.tmpdir(),'r12rec-'));let ctx;
const launch=async()=>{ctx=await chromium.launchPersistentContext(prof,ctxOpts({viewport:{width:390,height:844},serviceWorkers:'block'}));const p=ctx.pages()[0]||await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));return p};
const reopen=async()=>{await ctx.close();const p=await launch();await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.waitForTimeout(200);return p};
try{
 let p=await launch();await setup(p);
 // ① 장비: 상자 열기 → 착용 → 바로 종료
 // 상자 장비의 직업은 무작위(다른 직업 장비도 나옴) → 이 직업이 낄 수 있는 장비가 나올 때까지 합성 상자를 더 연다 (최대 12개)
 const canUid=()=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);const w=new Set(Object.values(d.eq||{}));const it=(d.bag||[]).find(x=>x&&x.uid&&!w.has(x.uid)&&window.BP2.EQUIP.canEquip(d,x.uid,{allowTest:true}).ok);return it&&it.uid});
 let uid=null,boxes=0;for(;boxes<12&&!uid;boxes++){const n0=await p.evaluate(()=>(window.__lab.LAB.read(window.__lab.L).bag||[]).filter(x=>x&&x.uid).length);
  await tx(p,BOX);await tab(p,'kingdom');await tab(p,'me');await tab(p,'bag');await p.waitForSelector('[data-b]');await p.click('[data-b]');
  await p.waitForFunction(n=>(window.__lab.LAB.read(window.__lab.L).bag||[]).filter(x=>x&&x.uid).length>n,n0,{timeout:15000}).catch(()=>{});await idle(p);uid=await canUid()}
 check(!!uid,"합성 상자 열기 → 착용할 장비 생김 (상자 "+boxes+"개)");
 await p.waitForSelector(`#bag [data-u="${uid}"]`);await p.click(`#bag [data-u="${uid}"]`);await p.waitForSelector('#d-eq:not([disabled])');await p.click("#d-eq");await idle(p);const a=await st(p);p=await reopen();const b=await st(p);
 check(Object.values(b.eq).includes(uid)&&b.bag===a.bag&&b.drops===a.drops,'① 장비 착용 직후 종료 → 다시 열어도 착용 그대로, 가방 '+a.bag+'→'+b.bag+'·상자 '+a.drops+'→'+b.drops);
 // ② 물약: 사서 쓰고 바로 종료
 /* 2026-12-15 물약 정책: 이긴 전투 뒤 다음 전투 전만 → 시험 설정(기록): 2전투 사냥 1전 승리 상태를 저장에 넣음 */await tx(p,"d.gold=(d.gold|0)+200;d.hp=1;d.labHunt={id:'qa-gap',mode:'qa',encounters:[{ids:[]},{ids:[]}],at:1,done:false};window.BP2.LAB_SHOP.startAttempt(d,'qa-gap',window.BP2.STORE.maxHp(d),null);return {ok:true}");await tab(p,'kingdom');await tab(p,'shop');
 const buy=!!(await p.$('#shop [data-offer$="~1"]'));
 if(buy){await p.click('#shop [data-offer$="~1"]');await p.waitForSelector('#confirm.ps-ask');await p.click('#cyes');await idle(p)}const s1=await st(p);const use=!!(await p.$('#shop [data-pu]:not([disabled])'));
 if(use){await p.click('#shop [data-pu]:not([disabled])');await idle(p)}const s2=await st(p);p=await reopen();const s3=await st(p);
 check(!!buy&&!!use&&s2.hp>s1.hp&&JSON.stringify(s3.pots)===JSON.stringify(s2.pots)&&s3.hp===s2.hp&&s3.gold===s2.gold,'② 물약 사고 쓴 직후 종료 → 물약 수·HP·골드 그대로 (사용 HP '+s1.hp+'→'+s2.hp+', 다시 열기 '+s3.hp+')'+(buy&&use?'':' 버튼 못 찾음'));
 await tx(p,"d.labHunt=null;d.labPotAtt=null;return {ok:true}");/* 시험 설정으로 넣은 사냥 상태 지우기 (뒤 단계의 챕터 시작이 막히지 않게) */
 // ③ 건설 직후 종료
 await tx(p,"d.gold=(d.gold|0)+3000;return {ok:true}");await tab(p,'shop');await tab(p,'kingdom');const k0=await st(p);
 const kid=await p.evaluate(()=>{const bs=[...document.querySelectorAll('#kingdom [data-k]:not([disabled])')];const b=bs.find(x=>!/^\s*0\s/.test(x.textContent))||bs[0];if(!b)return null;b.click();return b.dataset.k});await idle(p);const k1=await st(p);p=await reopen();const k2=await st(p);
 check(kid&&k1.gold<k0.gold&&(k1.kd[kid]|0)===(k0.kd[kid]|0)+1&&JSON.stringify(k2.kd)===JSON.stringify(k1.kd)&&k2.gold===k1.gold,'③ 건설('+kid+') 직후 종료 → 레벨·골드 그대로 '+k0.gold+'→'+k1.gold+'→'+k2.gold);
 // ⑥ 두 탭: 오래된 탭에서 같은 건설 버튼
 const p2=await ctx.newPage();p2.on('pageerror',e=>errs.push(e.message));await p2.goto(URL);await p2.waitForFunction(()=>window.__labReady===true);await tab(p2,'kingdom');
 await tab(p,'shop');await tab(p,'kingdom');const t0=await st(p);
 const kid2=await p.evaluate(()=>{const bs=[...document.querySelectorAll('#kingdom [data-k]:not([disabled])')];const b=bs.find(x=>!/^\s*0\s/.test(x.textContent))||bs[0];return b&&b.dataset.k});
 await p.click(`#kingdom [data-k="${kid2}"]`);await idle(p);const t1=await st(p);
 await p2.evaluate(k=>{const b=document.querySelector(`#kingdom [data-k="${k}"]`);if(b&&!b.disabled)b.click()},kid2);await p2.waitForTimeout(800);await idle(p2);const t2=await st(p2);
 const cost=t0.gold-t1.gold;const lvUp=(t2.kd[kid2]|0)-(t0.kd[kid2]|0);
 const paid=await p.evaluate(([k,a,b])=>{const c=window.BP2.LAB_KINGDOM.CANDIDATES.find(x=>x.id===k).cost;let s=0;for(let l=a;l<b;l++)s+=c[l];return s},[kid2,t0.kd[kid2]|0,t2.kd[kid2]|0]);
 check(cost>0&&lvUp>=1&&t0.gold-t2.gold===paid,'⑥ 두 탭: 오래된 탭의 같은 버튼 → '+(lvUp===1?'다시 처리 안 됨':'저장 변경을 받아 다음 레벨 요청으로 따로 처리')+', 골드는 오른 레벨 비용 합과 정확히 같음 '+JSON.stringify({kid2,lvUp,paid,g:[t0.gold,t1.gold,t2.gold]}));
  await p2.close();
 // ④ 오프라인
 await ctx.setOffline(true);await tab(p,'adv');await p.click('#adv [data-ch="1"]');await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on'));await idle(p);
 const on=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return !!(r&&!r.end)});await ctx.setOffline(false);
 check(on,'④ 네트워크가 끊겨도 챕터 전투 시작 (모든 파일이 로컬)');
 // ⑦ 미니게임 도중 강제 종료 (설계: 문제는 판정 번호·분류마다 한 번만 만들고, 진행 스냅숏이 저장된 뒤면 같은 문제·진행으로 이어 감)
 const bs=()=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);const b=d.labBattle;const P=b&&b.pend;return {has:!!b,bid:b&&b.bid,n:b&&b.acts.length,np:b&&b.acts.filter(a=>a.kind!=='def').length,end:b&&b.end,sg:d.sg&&d.sg.g|0,mp:d.mp,hp:d.hp,
  prep:P?JSON.stringify(P.nexts):null,cur:P&&P.cur?{kind:P.cur.kind,skill:P.cur.skill,game:P.cur.game,st:P.cur.state!=null}:null}});
 const atkOpen=async()=>{await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});await p.waitForSelector('[data-use]:not([disabled])',{timeout:30000});await p.click('[data-use]:not([disabled])');await p.waitForSelector('.m2 .m2-start',{timeout:20000})};
 // ⑦-1 공격 버튼만 누르고(시작 전) 종료 → 판정 수 그대로, 다시 누르면 미리 만든 같은 문제 (다시 굴리기 없음)
 await atkOpen();const a0=await bs();p=await reopen();await tab(p,'battle').catch(()=>{});const a1=await bs();
 check(a0.bid&&a1.bid===a0.bid&&a1.n===a0.n&&!a1.end&&a1.sg===a0.sg&&a1.mp===a0.mp&&a0.prep&&a1.prep===a0.prep,'⑦-1 미니게임 시작 전 종료 → 같은 전투·판정 '+a0.n+'→'+a1.n+'·MP '+a0.mp+'→'+a1.mp+', 준비한 문제 그대로 ('+(a1.prep===a0.prep?'같음':'바뀜')+')');
 // ⑦-2 미니게임을 시작해 진행 스냅숏이 저장된 뒤 종료 → 같은 문제가 멈춘 채 다시 열리고 '이어서 하기' 뒤 끝내면 공격 판정 1회만
 await atkOpen();await p.click('.m2-start');await p.waitForFunction(()=>{const b=window.__lab.LAB.read(window.__lab.L).labBattle;return b&&b.pend&&b.pend.cur&&b.pend.cur.state!=null},null,{timeout:15000}).catch(()=>{});const m0=await bs();
 p=await reopen();await tab(p,'battle').catch(()=>{});const m1=await bs();
 const res=await p.waitForSelector('.m2 .m2-resume:not([hidden])',{timeout:20000}).then(()=>true,()=>false);
 if(res){await p.click('.m2 .m2-resume');await p.waitForFunction(()=>window.__m2&&__m2.S.phase==='play',null,{timeout:10000}).catch(()=>{})}
 const ph=await p.evaluate(()=>window.__m2&&__m2.S&&__m2.S.phase);
 if(ph)await p.evaluate(()=>__m2.S.giveUp());await idle(p).catch(()=>{});const m2=await bs();
 check(m0.cur&&m0.cur.st&&m1.bid===m0.bid&&m1.n===m0.n&&!m1.end&&m1.sg===m0.sg&&m1.mp===m0.mp&&m1.hp===m0.hp&&m1.cur&&m1.cur.game===m0.cur.game&&res&&ph==='play'&&m2.bid===m0.bid&&m2.np===m0.np+1,'⑦-2 미니게임 진행 중 종료 → 같은 전투·판정 '+m0.n+'→'+m1.n+'·게이지 '+m0.sg+'→'+m1.sg+'·MP '+m0.mp+'→'+m1.mp+', 같은 미니게임('+(m0.cur&&m0.cur.game)+') 멈춤 상태로 다시 열림('+res+') → 이어서 하기 → 끝내면 공격 판정 1회만 ('+m0.np+'→'+m2.np+')');
 await ctx.close();
 // ⑤ IndexedDB 못 씀
 const br=await chromium.launch();const c2=await br.newContext(ctxOpts({viewport:{width:390,height:844}}));await c2.addInitScript(()=>{indexedDB.open=function(){throw new DOMException('blocked','SecurityError')}});
 const q=await c2.newPage();const qe=[];q.on('pageerror',e=>qe.push(e.message));await setup(q);await tx(q,BOX);const d0=await st(q);
 const r=await q.evaluate(async()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);try{return await LAB.openBox(L,d.drops[d.drops.length-1].bid)}catch(e){return {ok:false,why:'throw',err:String(e.message||e)}}});const d1=await st(q);
 check(qe.length===0&&r&&r.ok===false&&d1.drops===d0.drops&&d1.bag===d0.bag,'⑤ IndexedDB 를 못 쓰면 상자 열기 거절, 상자·가방 그대로 (복제·유실 없음) '+JSON.stringify({why:r&&r.why,err:r&&r.err&&r.err.slice(0,40)}));
 await br.close();
 check(errs.length===0,'화면 오류 0 '+errs.slice(0,2).join('|'));
}catch(e){check(false,'예외 '+(e&&e.stack||e))}finally{try{await ctx.close()}catch(_){}srv.kill();fs.rmSync(prof,{recursive:true,force:true})}
done('12차 저장·장애 복구')})();
