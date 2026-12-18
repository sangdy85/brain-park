// 수학 몬스터 RPG 회귀 + 11~100단계 검사
// - 1~100단계 모든 몬스터: 체력 범위의 모든 수를 그 단계의 공격 숫자로 만들 수 있는지(slotPlan, 스킬 5~10 모두), 11~100단계는 슬롯이 8칸 이하인지
// - 모든 몬스터 그림이 오류 없이 그려지는지, 이름·look이 겹치지 않는지
// - 전투: 1단계(계산 입력 포함), 20단계 보스(보상 한 번만), 55단계(십·백의 자리), 100단계(천의 자리)
// - 상점 구매·장착 후에도 공격 숫자 버튼이 그대로인지, 저장 후 새로고침해도 기록이 남는지
const {chromium}=require('playwright');const {serve,newApp,check,done}=require('./_util');
const save=(o)=>JSON.stringify(Object.assign({name:'하늘',age:8,sound:false,day:null,run:null,carry:{},coins:5000,
 rpg:{cls:'sword',lv:40,exp:0,hp:9999,cleared:0,uid:1,inv:[],eq:{},pot:{s:2,m:0,l:0,full:0,def:0},opt:{gfx:'low',shake:false,calc:false}}},o));
async function fight(p,st,{calc=false,wrongFirst=false}={}){
 await p.evaluate(st=>{const {go,battle}=__bpT;BP.S.rpg.hp=99999;go(()=>battle(st))},st);
 for(let i=0;i<80;i++){if(await p.evaluate(()=>window.__bpB&&__bpB.phase==='pick'))break;await p.waitForTimeout(100)}
 const info=await p.evaluate(()=>({hp:__bpB.hp,vals:[...document.querySelectorAll('.sk:not(.lock)')].map(b=>+b.dataset.v),slots:__bpB.slots}));
 const vals=[...new Set(info.vals)].sort((a,b)=>b-a);
 const decompose=n=>{const o=[];for(const v of vals)while(n>=v){o.push(v);n-=v}return n===0?o:null};
 const attack=async ps=>{for(const v of ps)await p.click(`.sk[data-v="${v}"]`);await p.click('#atk');
  if(calc){await p.waitForSelector('.calc');for(const ch of String(ps.reduce((a,b)=>a+b,0)))await p.click(`.calc [data-k="${ch}"]`);await p.click('.calc #ok')}};
 if(wrongFirst){const w=info.hp>1?decompose(info.hp-1):decompose(info.hp+1);await attack(w);
  for(let i=0;i<120;i++){if(await p.evaluate(()=>__bpB.phase==='pick'||__bpB.phase==='over'))break;await p.waitForTimeout(100)}}
 const picks=decompose(info.hp);if(!picks)return {err:'no decomposition '+info.hp};
 if(picks.length>info.slots)return {err:`slots ${picks.length}>${info.slots}`};
 await attack(picks);
 for(let i=0;i<150;i++){if(await p.evaluate(()=>__bpB.phase==='over'&&!!document.querySelector('.modal')))break;await p.waitForTimeout(100)}
 const r=await p.evaluate(()=>({phase:__bpB.phase,won:!!document.querySelector('.modal .win'),text:document.querySelector('.modal')?.innerText||''}));
 await p.evaluate(()=>document.querySelectorAll('.modal').forEach(m=>m.remove()));return Object.assign(r,{picks,vals:info.vals})}
(async()=>{const port=8792,srv=await serve(port);const b=await chromium.launch();
try{
 const {p,errs}=await newApp(b,port,{save:save({})});
 // 1) 데이터 검사
 const d=await p.evaluate(()=>{const {MONSTERS,SKILL_UNITS,unitOpen,slotPlan,drawMon,REGIONS}=__bpT;const out={n:MONSTERS.length-1,bad:[],maxSlots:0,names:new Set(),looks:new Set(),dup:[],drawErr:[]};
  const cv=document.createElement('canvas');cv.width=300;cv.height=300;const c=cv.getContext('2d');
  for(let st=1;st<MONSTERS.length;st++){const m=MONSTERS[st];if(m.st!==st)out.bad.push('st '+st);if(!(m.hp[0]>=1&&m.hp[0]<m.hp[1]))out.bad.push('hp '+st);
   if(out.names.has(m.n))out.dup.push(m.n);out.names.add(m.n);if(out.looks.has(m.look))out.dup.push(m.look);out.looks.add(m.look);
   for(let sm=5;sm<=10;sm++){const vals=[];SKILL_UNITS.filter(u=>unitOpen(u,st)).forEach(u=>{for(let dd=1;dd<=10;dd++)if(u.mult===1?dd<=sm:dd<=9)vals.push(dd*u.mult)});
    const pl=slotPlan(m.hp[1],[...new Set(vals)]);if(pl.bad.length)out.bad.push(`만들 수 없는 체력 ${st}단계 스킬${sm}: ${pl.bad.slice(0,3)}`);if(st>10)out.maxSlots=Math.max(out.maxSlots,pl.slots);if(st>10&&pl.slots>8)out.bad.push(`슬롯 ${pl.slots}칸 ${st}단계 스킬${sm}`)}
   for(const mode of ['idle','atk','hurt','win','dead','dizzy','surprise'])try{c.save();c.translate(150,280);drawMon(c,m,{t:1.3,mode,k:.5,flash:0});c.restore()}catch(e){out.drawErr.push(st+' '+mode+' '+e.message)}}
  out.regions=REGIONS.map(g=>[g.n,g.from,g.to,g.theme]);out.names=out.names.size;out.looks=out.looks.size;return out});
 check(d.n===100,'몬스터 수 '+d.n);check(d.bad.length===0,'데이터: '+d.bad.slice(0,5).join(' | '));check(d.dup.length===0,'겹침 '+d.dup);check(d.drawErr.length===0,'그림 오류 '+d.drawErr.slice(0,3));
 check(d.regions.length===10&&d.regions.every((g,i)=>g[1]===i*10+1&&g[2]===i*10+10),'지역 구조');console.log('  11~100단계 최대 슬롯',d.maxSlots);
 // 2) 1단계 전투 (계산 입력 켬, 한 번 틀린 뒤 맞힘) → 코인 한 번만
 await p.evaluate(()=>{BP.S.rpg.opt.calc=true});
 const c0=await p.evaluate(()=>BP.S.coins);const r1=await fight(p,1,{calc:true,wrongFirst:true});
 check(r1.won,'1단계 승리 '+JSON.stringify(r1).slice(0,200));const c1=await p.evaluate(()=>BP.S.coins);check(c1-c0===await p.evaluate(()=>Math.round(__bpT.MONSTERS[1].coin*(1+__bpT.pstats().bonus/100))),'1단계 코인 '+(c1-c0));
 await p.evaluate(()=>{BP.S.rpg.opt.calc=false});
 // 3) 11단계: 십의 자리 버튼이 나오는지, 10단계에서는 안 나오는지
 await p.evaluate(()=>{BP.S.rpg.cleared=10});
 const r10=await fight(p,10);check(!r10.vals.some(v=>v>10),'10단계에 큰 숫자 버튼');
 const r11=await fight(p,11);check(r11.won&&r11.vals.includes(90)&&!r11.vals.includes(100),'11단계 십의 자리 '+r11.vals);
 // 4) 20단계 보스: 보상 장비·물약은 처음 한 번만
 await p.evaluate(()=>{BP.S.rpg.cleared=19});const inv0=await p.evaluate(()=>BP.S.rpg.inv.length);
 const r20=await fight(p,20);check(r20.won&&/공동묘지을\(를\) 모두 깼어요|공동묘지/.test(r20.text),'20단계 보스 '+r20.text.slice(0,80));
 const inv1=await p.evaluate(()=>BP.S.rpg.inv.length);check(inv1===inv0+1,'보스 보상 장비 수 '+(inv1-inv0));
 const r20b=await fight(p,20);const inv2=await p.evaluate(()=>BP.S.rpg.inv.length);check(r20b.won&&inv2===inv1,'보스 다시 잡아도 보상 장비 또 받지 않음');
 check(await p.evaluate(()=>BP.S.rpg.cleared)===20,'cleared 20');
 // 5) 55단계(백의 자리), 100단계(천의 자리)
 await p.evaluate(()=>{BP.S.rpg.cleared=54});const r55=await fight(p,55);check(r55.won&&r55.vals.includes(900)&&!r55.vals.includes(1000),'55단계 '+r55.err);
 await p.evaluate(()=>{BP.S.rpg.cleared=99});const r100=await fight(p,100);check(r100.won&&r100.vals.includes(9000)&&/드래곤 왕을 물리쳤어요/.test(r100.text),'100단계 '+(r100.err||r100.text.slice(0,80)));
 // 6) 상점 구매·장착 → 공격 숫자 그대로
 const before=await p.evaluate(()=>{const {go,battle}=__bpT;go(()=>battle(55));return [...document.querySelectorAll('.sk')].map(b=>b.dataset.v).join(',')});
 await p.evaluate(()=>__bpT.go(()=>__bpT.shopScreen('weapon')));const coinA=await p.evaluate(()=>BP.S.coins);
 await p.click('[data-buy="weapon:sword:5"]');const coinB=await p.evaluate(()=>BP.S.coins);check(coinA-coinB===2200,'신화 무기 가격 '+(coinA-coinB));
 await p.evaluate(()=>__bpT.go(__bpT.invScreen));await p.click('[data-on]');
 const after=await p.evaluate(()=>{const {go,battle}=__bpT;go(()=>battle(55));return [...document.querySelectorAll('.sk')].map(b=>b.dataset.v).join(',')});
 check(before===after,'장비 장착 후 공격 숫자 바뀜');
 // 7) 지역 화면·도감·캐릭터 화면이 열리는지
 for(const f of ['()=>__bpT.adventure(51)','()=>__bpT.dexScreen(91)','__bpT.charScreen','__bpT.questScreen']){const ok=await p.evaluate(f=>{try{__bpT.go(eval(f));return document.querySelectorAll('canvas').length>0||!!document.querySelector('.achs')}catch(e){return e.message}},f);check(ok===true,'화면 '+f+' '+ok)}
 // 8) 새로고침 후 저장 유지
 const invNow=await p.evaluate(()=>BP.S.rpg.inv.length);await p.reload();const kept=await p.evaluate(()=>({c:BP.S.rpg.cleared,inv:BP.S.rpg.inv.length,eq:Object.keys(BP.S.rpg.eq).length}));check(kept.c===100&&kept.inv===invNow&&invNow===inv2+3&&kept.eq===1,'새로고침 후 '+JSON.stringify(kept));
 check(errs.length===0,'콘솔 오류: '+errs.slice(0,3).join(' | '));
}finally{await b.close();srv.kill()}done('rpg')})();
