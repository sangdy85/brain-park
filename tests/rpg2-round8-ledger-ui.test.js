// 8차: 과거 백업(로컬 저장)과 더 새 원장(IndexedDB)이 섞일 때 보상 안전성 — 시험 화면 실제 플레이 모드, Chromium.
// 시험 설정(기록함): 상자 1개를 저장에 직접 넣음 (드롭을 기다리지 않으려고. 상자 내용·장비 생성·판매가는 엔진 그대로).
// 순서: 상자 있는 저장을 백업 → 상자 열기(원장 기록) → 장비 판매(원장 기록) → 백업 저장으로 되돌림(원장은 그대로) → 새로고침
// 기대: 같은 상자를 다시 열어 장비를 또 받지 못함, 판매 골드는 한 번만 (두 번 받거나 잃지 않음)
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');
const PORT=+process.env.PORT||8894,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest`;
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{const p=await (await br.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);await p.click('[data-c="archer"]');await p.waitForSelector('#bstart');
 const S=()=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return {gold:d.gold,bag:d.bag.filter(x=>x&&x.uid).map(x=>x.uid),open:(d.drops||[]).filter(x=>x&&x.bid).map(x=>LAB.boxOpened(d,x.bid))}});
 await p.evaluate(()=>window.__lab.L.SAVE.tx('qa-box',d=>{d.drops.push({bid:'qa-box-1',lv:3,kind:'weapon',from:null,lab:true,at:Date.now()});return {ok:true}}));
 const backup=await p.evaluate(()=>JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k=>/^bp2lab/.test(k)).map(k=>[k,localStorage.getItem(k)]))));
 const s0=await S();
 const o=await p.evaluate(()=>window.__lab.LAB.openBox(window.__lab.L,'qa-box-1'));const s1=await S();
 check(o.ok&&s1.bag.length===s0.bag.length+1&&s1.open[0]===true,'상자 열기 → 장비 1개 '+JSON.stringify(o.ok?'ok':o));
 const uid=s1.bag.find(u=>!s0.bag.includes(u));const sl=await p.evaluate(u=>window.__lab.LAB.sellLogged(window.__lab.L,u),uid);const s2=await S();
 check(sl.ok&&s2.gold>s1.gold&&!s2.bag.includes(uid),'판매 → 골드 증가 '+(s2.gold-s1.gold));
 // 과거 백업으로 로컬 저장만 되돌림 (원장 IndexedDB 는 그대로)
 await p.evaluate(b=>{for(const k of Object.keys(localStorage).filter(k=>/^bp2lab/.test(k)))localStorage.removeItem(k);for(const [k,v] of Object.entries(JSON.parse(b)))localStorage.setItem(k,v)},backup);
 await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.waitForTimeout(500);
 const again=await p.evaluate(()=>window.__lab.LAB.openBox(window.__lab.L,'qa-box-1'));const s3=await S();
 const items=s3.bag.filter(u=>u===uid).length;
 check(!(again.ok&&!again.dup&&items>=1&&s3.gold>=s2.gold),'복원 뒤 같은 상자로 장비와 판매 골드를 둘 다 다시 받지 못함 '+JSON.stringify({again:again.ok?(again.dup?'dup':'ok'):again.why,items,gold:[s0.gold,s2.gold,s3.gold]}));
 check(s3.gold<=s2.gold,'복원 뒤 골드가 판매 후보다 늘지 않음 ('+s3.gold+' ≤ '+s2.gold+')');
 check(items<=1,'같은 장비가 두 개 생기지 않음');
 // 복원 뒤 다시 판매해도 골드 두 번 받지 않음
 if(items===1){const sl2=await p.evaluate(u=>window.__lab.LAB.sellLogged(window.__lab.L,u),uid);const s4=await S();check(!(sl2.ok&&!sl2.dup&&s4.gold>s2.gold),'복원 뒤 같은 장비 다시 판매 → 골드 두 번 없음 '+JSON.stringify({ok:sl2.ok,dup:sl2.dup,why:sl2.why,gold:s4.gold}))}
 check(again.ok===false&&/sid-missing/.test(again.why||''),'원장 이전 백업은 원장 규칙(M5)대로 차단 ('+(again.why||'ok')+')');

 // 2) 원장이 생긴 뒤의 백업: 백업 → 상자2 열기·판매 → 백업으로 되돌림 → 새로고침 → 원장이 앞선 기록을 한 번만 다시 반영
 const p2=await (await br.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'})).newPage();p2.on('pageerror',e=>errs.push(e.message));
 await p2.goto(URL);await p2.waitForFunction(()=>window.__labReady===true);await p2.click('[data-c="mage"]');await p2.waitForSelector('#bstart');
 const S2=()=>p2.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);return {gold:d.gold,bag:d.bag.filter(x=>x&&x.uid).map(x=>x.uid),open:Object.fromEntries((d.drops||[]).filter(x=>x&&x.bid).map(x=>[x.bid,LAB.boxOpened(d,x.bid)]))}});
 await p2.evaluate(()=>window.__lab.L.SAVE.tx('qa-box',d=>{d.drops.push({bid:'qa-b1',lv:3,kind:'weapon',from:null,lab:true,at:1},{bid:'qa-b2',lv:3,kind:'armor',from:null,lab:true,at:2});return {ok:true}}));
 await p2.evaluate(()=>window.__lab.LAB.openBox(window.__lab.L,'qa-b1'));
 const bk=await p2.evaluate(()=>JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k=>/^bp2lab/.test(k)).map(k=>[k,localStorage.getItem(k)]))));const t0=await S2();
 await p2.evaluate(()=>window.__lab.LAB.openBox(window.__lab.L,'qa-b2'));const t1=await S2();const u2=t1.bag.find(u=>!t0.bag.includes(u));
 await p2.evaluate(u=>window.__lab.LAB.sellLogged(window.__lab.L,u),u2);const t2=await S2();
 await p2.evaluate(b=>{for(const k of Object.keys(localStorage).filter(k=>/^bp2lab/.test(k)))localStorage.removeItem(k);for(const [k,v] of Object.entries(JSON.parse(b)))localStorage.setItem(k,v)},bk);
 await p2.reload();await p2.waitForFunction(()=>window.__labReady===true);await p2.waitForTimeout(800);
 const tPre=await S2();const re=await p2.evaluate(()=>window.__lab.LAB.openBox(window.__lab.L,'qa-b2'));const t3=await S2();
 check(t3.gold===t2.gold&&!t3.bag.includes(u2)&&t3.open['qa-b2']===true,'원장 뒤 백업 복원: 앞선 상자 열기·판매를 한 번만 다시 반영 (골드 '+[t0.gold,t2.gold,t3.gold].join('→')+', 상자2 '+t3.open['qa-b2']+', 다시 열기 '+(re.ok?(re.dup?'중복 무시':'열림'):re.why)+')');
 check(tPre.gold===t2.gold&&tPre.open['qa-b2']===true&&t3.bag.length===tPre.bag.length&&t3.gold===tPre.gold,'복원 뒤 열자마자 원장 반영(눌러야 맞춰지지 않음), 같은 상자 다시 열어도 장비·골드 그대로 '+JSON.stringify({re:re.ok?Object.keys(re):re.why,pre:tPre.bag.length,after:t3.bag.length,g:[tPre.gold,t3.gold]}));
 check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
}finally{await br.close();srv.kill&&srv.kill()}
done('8차 백업·원장 혼재')})();
