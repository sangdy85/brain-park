// 물약 상점 (등급별 낱개·묶음) — 실제 화면 (Chromium): 게임 화면(#labtest&tabs&gui) PC 1280×800 · 모바일 390×844, 기본 탭 화면 PC 한 번.
// 실제 클릭으로 종류·등급 탭 → 상품 → 구매 확인창 → 구매·취소. 구매 전후 캡처(SHOTS 폴더)·골드·수량 기록. 화면 글자·접근성 이름에 개당 가격·평가·추천이 없는지 검사.
// 시험 설정(기록): 시작 골드·보유 물약·레벨·사냥 상태는 저장에 직접 넣음 (강제 지급, 실제 획득 아님).
//   node tests/rpg2-shop-bundle-ui.js [SHOTS 폴더]
'use strict';
const {chromium}=require('playwright');const {check,done}=require('./_util');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),PORT=+process.env.PORT||8931,SHOTS=process.argv[2]||path.join(ROOT,'../reports/shots');fs.mkdirSync(SHOTS,{recursive:true});
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
 r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
const BAN=/개당|한 개에|1개당|단가|최저가|가장 싸|가장 저렴|이득|절약|아꼈|추천|정답|오답|잘 샀|현명|베스트|BEST|할인|%\s*off|싸요|비싸요|힌트/;
const log=[];const rec=(k,v)=>{log.push(Object.assign({k},v))};
async function setup(p,gold,pots,lv){await p.evaluate(async([g,pt,lv])=>{const {L,LAB}=window.__lab;if(!LAB.read(L).cls)await LAB.newChar(L,'mage');await L.SAVE.tx('qa-shop',d=>{d.gold=g;d.labPotions=pt;d.lv=lv||1;d.exp=0;return {ok:true}})},[gold,pots,lv]);
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await openShop(p)}
async function openShop(p){const g=await p.$('#g-dock [data-g="shop"]');if(g)await g.click();else await p.click('#tabs [data-t="shop"]');await p.waitForSelector('#shop .pshop');await p.waitForTimeout(150)}
const st=p=>p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);const P=d.labPotions||{};return {gold:d.gold|0,h1:P['hp-t1']|0,m1:P['mp-t1']|0,m4:P['mp-t4']|0,hpm:P['hp-m']|0,n:d.labShopN|0}});
const offers=(p,pid)=>p.evaluate(pid=>{const {L,LAB}=window.__lab;return window.BP2.LAB_SHOP.offersFor(LAB.read(L),pid)},pid);
const role=(o,price)=>o.qty===1?'single':o.gold===o.qty*price?'same':o.gold>o.qty*price?'dear':'cheap';   // 검사 안에서만 계산
const shot=async(p,name)=>{await p.screenshot({path:path.join(SHOTS,name+'.png')});};
async function tab(p,sel){await p.click('#shop '+sel);await p.waitForTimeout(120)}
async function tapBuy(p,offer,confirm){await p.click(`#shop [data-offer="${offer}"]`);const ask=await p.waitForSelector('#confirm.ps-ask',{timeout:1500}).then(()=>true,()=>false);if(!ask)return {ask:false};
 const box=await p.evaluate(()=>({text:document.getElementById('confirm').innerText.replace(/\s+/g,' ').trim(),btn:[...document.querySelectorAll('#confirm button')].filter(b=>b.offsetParent).map(b=>b.textContent.trim())}));
 return {ask:true,box,go:async name=>{if(name)await shot(p,name);await p.click(confirm?'#cyes':'#cno');await p.waitForFunction(()=>!window.__lab.busy&&getComputedStyle(document.getElementById('confirm')).display==='none');await p.waitForTimeout(150)}}}
async function screenText(p){return p.evaluate(()=>{const el=document.getElementById('s-shop');const aria=[...el.querySelectorAll('[aria-label],[title],img[alt]')].map(x=>(x.getAttribute('aria-label')||'')+' '+(x.getAttribute('title')||'')+' '+(x.getAttribute('alt')||'')).join(' ');
 const cards=[...el.querySelectorAll('.ps-card')].filter(c=>c.offsetParent).map(c=>{const r=c.getBoundingClientRect(),s=getComputedStyle(c);return {id:c.dataset.offer,t:c.innerText.trim().replace(/\s+/g,' '),w:Math.round(r.width),h:Math.round(r.height),bg:s.backgroundColor+s.backgroundImage,bd:s.borderColor+s.borderWidth,fw:s.fontWeight,fs:getComputedStyle(c.querySelector('.ps-t')).fontSize,dis:c.disabled}});
 const tiers=[...el.querySelectorAll('[data-ptier]')].map(b=>b.textContent.trim());const pshop=el.querySelector('.pshop');
 return {text:el.innerText,aria,cards,tiers,lock:(el.querySelector('.ps-lock')||{}).textContent||'',have:(document.getElementById('ps-have')||{}).innerText||'',msg:(document.getElementById('ps-msg')||{}).textContent||'',focus:document.activeElement&&document.activeElement.dataset.offer||null}})}
const want=(os,label)=>os.map(o=>`${label} ${o.qty}개 · ${o.gold}골드`).join('|');
(async()=>{await new Promise(ok=>srv.listen(PORT,'127.0.0.1',ok));const br=await chromium.launch();const errs=[];
try{for(const [vn,vp,hash] of [['pc',{width:1280,height:800},'labtest&tabs&gui'],['mobile',{width:390,height:844},'labtest&tabs&gui'],['pc-basic',{width:1280,height:800},'labtest&tabs']]){
 const ctx=await br.newContext(Object.assign({viewport:vp,serviceWorkers:'block',deviceScaleFactor:vn==='mobile'?2:1},vn==='mobile'?{isMobile:true,hasTouch:true}:{}));const p=await ctx.newPage();p.on('pageerror',e=>errs.push(vn+': '+e.message));
 await p.goto(`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#${hash}`);await p.waitForFunction(()=>window.__labReady===true);
 // 1. 첫 화면: 체력·하급, 낱개 1개 + 묶음 3세트
 await setup(p,100,{});let s0=await st(p);let T=await screenText(p);let os=await offers(p,'hp-t1');
 check(T.cards.map(c=>c.t).join('|')===want(os,'하급 체력 물약')&&os[0].qty===1&&os[0].gold===5,vn+': 하급 체력 물약 상품 4개 = 낱개 1개(5골드) + 묶음 3세트, 글자는 물약·수량·총액만 ('+T.cards.map(c=>c.t).join(' / ')+')');
 check(os.slice(1).map(o=>role(o,5)).sort().join()==='cheap,dear,same',vn+': 세 묶음 = 기준과 같음·비쌈·쌈 하나씩 (화면에는 구분 표시 없음)');
 check(new Set(T.cards.map(c=>[c.w,c.h,c.bg,c.bd,c.fw,c.fs,c.dis].join())).size===1,vn+': 모든 상품 카드 같은 크기·색·굵기·활성 ('+T.cards[0].w+'×'+T.cards[0].h+')');
 check(!BAN.test(T.text+' '+T.aria),vn+': 상점 화면 글자·접근성 이름에 개당 가격·평가·추천·할인 표현 없음');
 check(/골드\s*100/.test(T.have)&&/하급 체력 물약\s*0\s*\/20/.test(T.have),vn+': 보유 골드·고른 물약 보유 수와 한도 ('+T.have.replace(/\s+/g,' ')+')');
 check(T.tiers.join()==='하급,중급 🔒,상급 🔒,최상급 🔒'&&!T.focus,vn+': 등급 탭 (레벨 1: 하급만 열림), 자동 선택된 상품 없음');
 await shot(p,vn+'-1-shop-hp-t1');
 // 2. 낱개 1개 사기
 let b=await tapBuy(p,os[0].id,true);check(b.ask&&b.box.text==='하급 체력 물약 1개 · 5골드 구매 취소'&&b.box.btn.join()==='구매,취소',vn+': 확인창 = 고른 상품·총액·구매·취소만 ('+(b.box&&b.box.text)+')');
 await b.go(vn+'-2-confirm-single');let s1=await st(p);T=await screenText(p);check(s1.gold===95&&s1.h1===1&&s1.n===s0.n+1&&T.msg===''&&!BAN.test(T.text),vn+': 낱개 → 골드 100→95, 1개, 결과 팝업·평가 없음');rec('낱개',{vn,before:s0,after:s1});
 // 3. 싼 묶음·비싼 묶음 사기 (아이가 고른다고 가정한 두 경우 — 판정 없음)
 for(const r of ['cheap','dear']){const o=os.find(x=>role(x,5)===r);s0=await st(p);b=await tapBuy(p,o.id,true);await b.go();s1=await st(p);
  check(s1.gold===s0.gold-o.gold&&s1.h1===s0.h1+o.qty,vn+': '+o.qty+'개 · '+o.gold+'골드 묶음 → 골드 '+s0.gold+'→'+s1.gold+', '+s0.h1+'→'+s1.h1+'개');rec('묶음-'+r,{vn,offer:o,before:s0,after:s1})}
 await shot(p,vn+'-3-after-bundles');
 // 4. 보유 한도: 19/20 → 묶음 거부, 낱개 가능
 await setup(p,1000,{'hp-t1':19});os=await offers(p,'hp-t1');s0=await st(p);b=await tapBuy(p,os[1].id,true);T=await screenText(p);s1=await st(p);
 check(!b.ask&&T.msg==='물약을 더 담을 수 없어요'&&JSON.stringify(s0)===JSON.stringify(s1)&&!BAN.test(T.text),vn+': 19/20 → 묶음 선택: 확인창 없이 실제 사유만, 수치 그대로, 다른 상품 권하지 않음');await shot(p,vn+'-4-refuse-carry');
 b=await tapBuy(p,os[0].id,true);await b.go();s1=await st(p);check(s1.h1===20,vn+': 같은 상태에서 낱개는 → 20/20');
 // 5. 골드 부족
 await setup(p,4,{});os=await offers(p,'hp-t1');b=await tapBuy(p,os[0].id,true);T=await screenText(p);s1=await st(p);check(!b.ask&&T.msg==='골드가 부족해요'&&s1.gold===4&&s1.h1===0,vn+': 골드 4 → 낱개(5) 거부, 사유만 ('+T.msg+')');await shot(p,vn+'-5-refuse-gold');
 // 6. 잠긴 등급
 await tab(p,'[data-ptier="2"]');T=await screenText(p);check(T.cards.length===0&&/레벨 4가 되면 살 수 있어요/.test(T.lock),vn+': 중급(레벨 1) → 상품 대신 "'+T.lock.trim()+'"');await shot(p,vn+'-6-locked');
 // 7. 레벨 10: 마나·최상급, 취소, 확인 두 번
 await setup(p,1000,{},10);await tab(p,'[data-pt="mp"]');await tab(p,'[data-ptier="4"]');T=await screenText(p);os=await offers(p,'mp-t4');
 check(T.tiers.join()==='하급,중급,상급,최상급'&&T.cards.map(c=>c.t).join('|')===want(os,'최상급 마나 물약')&&os[0].gold===65&&os.every(o=>o.qty<=5),vn+': 레벨 10 → 모든 등급 열림, 최상급 마나 = 낱개 65골드 + 묶음(보유 한도 5 이하) ('+T.cards.map(c=>c.t).join(' / ')+')');
 await shot(p,vn+'-7-shop-mp-t4');s0=await st(p);b=await tapBuy(p,os[2].id,false);await b.go(vn+'-8-confirm-mp-t4');s1=await st(p);check(JSON.stringify(s0)===JSON.stringify(s1),vn+': 취소 → 골드·물약·상점 번호 모두 그대로');
 await p.click(`#shop [data-offer="${os[1].id}"]`);await p.waitForSelector('#confirm.ps-ask');await p.evaluate(()=>{const y=document.getElementById('cyes');y.click();y.click()});await p.waitForFunction(()=>!window.__lab.busy);await p.waitForTimeout(200);
 s1=await st(p);check(s1.gold===1000-os[1].gold&&s1.m4===os[1].qty&&s1.n===s0.n+1,vn+': 확인 두 번 빠르게 → 한 건만');rec('최상급 마나',{vn,offer:os[1],before:s0,after:s1});await shot(p,vn+'-9-after-mp-t4');
 // 8. 예전 물약(hp-m) 보유·사용 유지, 판매 목록에 없음
 await setup(p,50,{'hp-s':1,'hp-m':2});await p.evaluate(()=>window.__lab.L.SAVE.tx('hurt',d=>{const B=window.BP2;d.hp=1;d.labHunt={id:'qa-old',mode:'qa',encounters:[{ids:[]},{ids:[]}],at:1,done:false};B.LAB_SHOP.startAttempt(d,'qa-old',B.STORE.maxHp(d),null);return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);await openShop(p);
 T=await screenText(p);const ids=await p.$$eval('#shop [data-offer]',x=>x.map(b=>b.dataset.offer));check(/큰 체력 물약 · 2개/.test(T.text)&&!!(await p.$('#shop [data-pu="hp-m"]:not([disabled])'))&&ids.every(o=>/^hp-t1~/.test(o)),vn+': 예전 hp-m 보유·사용 버튼 유지, 판매는 등급 물약만');
 const h0=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).hp);await p.click('#shop [data-pu="hp-m"]');await p.waitForFunction(()=>!window.__lab.busy);s1=await st(p);
 const h1=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).hp);check(s1.hpm===1&&h1>h0,vn+': hp-m 사용 → 1개 줄고 HP '+h0+'→'+h1);
 // 9. 다음 전투 준비 (시험 설정(기록): 3전투 사냥 1전 승리 상태·물약 보유를 저장에 직접 넣음)
 if(vn!=='pc-basic'){await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-gap',d=>{const B=window.BP2;d.labPotions={'hp-t1':3,'hp-m':1,'mp-t1':2};d.labHunt={id:'qa-prep',mode:'qa',encounters:[{ids:[]},{ids:[]},{ids:[]}],at:1,done:false};B.LAB_SHOP.startAttempt(d,'qa-prep',B.STORE.maxHp(d),B.STORE.maxMp(d,window.__lab.LAB.cfg()));d.hp=Math.max(1,Math.floor(B.STORE.maxHp(d)/3));return {ok:true}}));
  await p.reload();await p.waitForFunction(()=>window.__labReady===true);const g=await p.$('#g-dock [data-g="battle"]');if(g)await g.click();else await p.click('#tabs [data-t="battle"]');await p.waitForSelector('.potprep');await p.waitForTimeout(200);
  const pp=await p.evaluate(()=>({t:document.querySelector('.potprep').innerText,btn:[...document.querySelectorAll('.potprep [data-qp]')].map(b=>({id:b.dataset.qp,dis:b.disabled,t:b.innerText})),next:!!document.querySelector('#bstart')}));
  check(/HP\s*\d+\/\d+/.test(pp.t)&&/더 채울 수 있는 양/.test(pp.t)&&/쉬는 시간/.test(pp.t)&&pp.next&&pp.btn.length===3&&!BAN.test(pp.t),vn+': 다음 전투 준비 = HP·MP·남은 한도·쉬는 시간·가진 물약·다음 전투 버튼 '+JSON.stringify(pp.btn.map(b=>b.t)));
  await shot(p,vn+'-10-prep');const h0=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).hp);const amt=+(/\+(\d+)/.exec(pp.btn.find(b=>b.id==='hp-t1').t)||[])[1];
  await p.click('.potprep [data-qp="hp-t1"]');await p.waitForFunction(()=>!window.__lab.busy);await p.waitForTimeout(150);const h1=await p.evaluate(()=>window.__lab.LAB.read(window.__lab.L).hp);
  const pp2=await p.evaluate(()=>[...document.querySelectorAll('.potprep [data-qp]')].map(b=>b.dataset.qp+':'+b.disabled));
  check(amt>0&&h1===h0+amt&&pp2.filter(x=>/^hp-/.test(x)).every(x=>/true$/.test(x)),vn+': 표시한 만큼 회복 (HP '+h0+'→'+h1+'), 이번 쉬는 시간 HP 물약 더 못 씀 '+pp2.join());await shot(p,vn+'-11-prep-used')}
 // 10. 왕국 귀환 → 새 진열 (PC 게임 화면만)
 if(vn==='pc'){await setup(p,100,{});const before=await offers(p,'hp-t1');await p.evaluate(()=>window.__lab.LAB.kingdom(window.__lab.L));await p.reload();await p.waitForFunction(()=>window.__labReady===true);await openShop(p);
  const after=await offers(p,'hp-t1');T=await screenText(p);check(JSON.stringify(after)!==JSON.stringify(before)&&T.cards.map(c=>c.t).join('|')===want(after,'하급 체력 물약')&&after[0].gold===5,'왕국 귀환 → 새 진열 (낱개 5골드 그대로, 묶음 수량·총액 바뀜): '+T.cards.map(c=>c.t).join(' / '));await shot(p,'pc-12-restock')}
 await ctx.close()}
 check(!errs.length,'페이지 오류 없음 '+errs.slice(0,3).join(' | '))}
catch(e){console.error(e);check(false,'예외 '+e.message)}finally{await br.close();srv.close();fs.writeFileSync(path.join(SHOTS,'ui-log.json'),JSON.stringify(log,null,1))}
done('물약 상점 실제 화면')})();
