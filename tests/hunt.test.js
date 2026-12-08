// 모험 별과 체력 유지 규칙
// - 미니게임 한 판에서 받은 별(0~3)만큼 모험 별이 쌓인다 (같은 판은 한 번만, 복습 완료는 1개)
// - 몬스터 사냥 1번에 모험 별 5개를 쓴다. 모자라면 사냥이 시작되지 않고 미니게임으로 안내한다
// - 처음(기존 저장 포함)에는 사냥 3번 분량(15개)을 준다
// - 싸우거나 이기거나 레벨이 올라도 체력은 그대로. 지면 체력 0으로 남고, 여관·물약 없이는 싸울 수 없다
const {chromium}=require('playwright');const {serve,newApp,check,done}=require('./_util');
const save=JSON.stringify({name:'하늘',age:8,sound:false,day:null,run:null,carry:{},coins:500,
 rpg:{cls:'sword',lv:5,exp:0,hp:60,cleared:3,uid:1,inv:[],eq:{},pot:{s:1,m:0,l:0,full:0,def:0},opt:{gfx:'low',shake:false,calc:false}}});
async function waitPhase(p,ph,n=150){for(let i=0;i<n;i++){if(await p.evaluate(ph=>window.__bpB&&__bpB.phase===ph&&(ph!=='over'||!!document.querySelector('.modal')),ph))return true;await p.waitForTimeout(100)}return false}
async function attack(p,n){const vals=await p.evaluate(()=>[...new Set([...document.querySelectorAll('.sk:not(.lock)')].map(b=>+b.dataset.v))].sort((a,b)=>b-a));
 const o=[];for(const v of vals)while(n>=v){o.push(v);n-=v}for(const v of o)await p.click(`.sk[data-v="${v}"]`);await p.click('#atk')}
(async()=>{const port=8797,srv=await serve(port);const b=await chromium.launch();
try{const {p,errs}=await newApp(b,port,{save,realHunt:true});
 await p.evaluate(()=>__bpT.rpgInit&&__bpT.rpgInit());
 const s0=await p.evaluate(()=>{BP.rpgInit();return {hs:BP.S.rpg.hstar,hp:BP.S.rpg.hp}});
 check(s0.hs===15,'기존 저장에 처음 주는 모험 별 15개: '+s0.hs);
 // 1) 사냥 시작에 5개 소모, 한 번에 이겨도 체력 그대로
 await p.evaluate(()=>{const {go,battle}=__bpT;BP.S.rpg.hp=60;go(()=>battle(2,true))});
 check(await waitPhase(p,'pick'),'전투 시작');
 const hs1=await p.evaluate(()=>BP.S.rpg.hstar);check(hs1===10,'사냥 시작 뒤 모험 별 10: '+hs1);
 const hp=await p.evaluate(()=>__bpB.hp);await attack(p,hp);check(await waitPhase(p,'over'),'승리 화면');
 const w=await p.evaluate(()=>({won:!!document.querySelector('.modal .win'),hp:BP.S.rpg.hp,hs:BP.S.rpg.hstar}));
 check(w.won&&w.hp===60,'이겨도 체력 그대로 60: '+JSON.stringify(w));check(w.hs===10,'이겨도 모험 별은 돌려받지 않음 '+w.hs);
 // 2) 레벨 업해도 체력 그대로 (최대 체력만 오름)
 const lv=await p.evaluate(()=>{const R=BP.S.rpg,before={lv:R.lv,hp:R.hp};R.exp=__bpT.needExp(R.lv)-1;__bpT.giveExp(5);return {before,lv:R.lv,hp:R.hp}});
 check(lv.lv===lv.before.lv+1&&lv.hp===lv.before.hp,'레벨 업 뒤 체력 그대로 '+JSON.stringify(lv));
 // 3) 지면 체력 0 그대로, 체력 0이면 사냥 시작 안 됨(별도 안 씀)
 await p.evaluate(()=>document.querySelectorAll('.modal').forEach(m=>m.remove()));
 await p.evaluate(()=>{const {go,battle}=__bpT;BP.S.rpg.hp=1;BP.S.rpg.pot={s:0,m:0,l:0,full:0,def:0};go(()=>battle(2,true))});
 check(await waitPhase(p,'pick'),'두 번째 전투 시작');
 let lost=false;for(let k=0;k<12&&!lost;k++){const h=await p.evaluate(()=>__bpB.hp);await attack(p,h>1?h-1:h+1);
  for(let i=0;i<120;i++){const ph=await p.evaluate(()=>__bpB.phase);if(ph==='pick'||ph==='over')break;await p.waitForTimeout(100)}
  lost=await p.evaluate(()=>__bpB.phase==='over')}
 await p.waitForTimeout(600);
 const d=await p.evaluate(()=>({lose:!!document.querySelector('.modal .lose'),hp:BP.S.rpg.hp,hs:BP.S.rpg.hstar}));
 check(d.lose&&d.hp===0,'지면 체력 0으로 남음 '+JSON.stringify(d));
 await p.evaluate(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());const {go,battle}=__bpT;go(()=>battle(2))});await p.waitForTimeout(300);
 const z=await p.evaluate(()=>({btn:!!document.querySelector('#zinn'),hs:BP.S.rpg.hstar,phase:window.__bpB&&__bpB.phase}));
 check(z.btn&&z.hs===d.hs,'체력 0이면 여관·물약 안내, 별 소모 없음 '+JSON.stringify(z));
 await p.click('#zinn');await p.waitForTimeout(400);
 const inn=await p.evaluate(()=>({hp:BP.S.rpg.hp,max:BP.S.rpg.hp>0}));check(inn.hp>0,'여관에서 쉬면 체력 회복 '+inn.hp);
 // 4) 모험 별이 모자라면 사냥 안 됨
 await p.evaluate(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());const {go,battle}=__bpT;BP.S.rpg.hstar=4;go(()=>battle(2))});await p.waitForTimeout(300);
 const no=await p.evaluate(()=>({mini:!!document.querySelector('#tomini'),hs:BP.S.rpg.hstar,txt:document.querySelector('#ask')?.textContent||''}));
 check(no.mini&&no.hs===4&&/모자라요/.test(no.txt),'별 4개면 사냥 시작 안 됨 '+JSON.stringify(no));
 // 5) 미니게임: 받은 별만큼 쌓이고, 같은 판은 한 번만, 0별은 0개, 복습 완료 1개
 const g=await p.evaluate(async()=>{const d=LEARN.games.ko;const mk=pid=>({def:d,L:1,unit:0,key:'1-0',pid,review:false,clearSess(){}});const out=[];
  for(const [pid,st] of [['a',3],['a',3],['b',0],['c',2]]){const h0=BP.S.rpg.hstar;LEARN.finish(mk(BP.today()+':'+pid),{stars:st,q:10,fc:st*3,fin:st*3,tries:0,hints:0,detail:''});await new Promise(r=>setTimeout(r,30));out.push(BP.S.rpg.hstar-h0)}
  const h0=BP.S.rpg.hstar;LEARN.finish(Object.assign(mk(BP.today()+':r'),{review:true}),{stars:0,reviewDone:true,q:1});out.push(BP.S.rpg.hstar-h0);
  const saved=JSON.parse(localStorage.getItem('brainpark-v2'));return {out,saved:saved.rpg.hstar,mem:BP.S.rpg.hstar,line:document.body.innerText.includes('모험 별')}});
 check(JSON.stringify(g.out)===JSON.stringify([3,0,0,2,1]),'미니게임 모험 별 지급 '+JSON.stringify(g.out));
 check(g.saved===g.mem&&g.mem===10,'모험 별 저장 '+JSON.stringify(g));check(g.line,'결과 화면에 모험 별 표시');
 // 6) 별을 모으면 다시 사냥 가능
 await p.evaluate(()=>{const {go,battle}=__bpT;go(()=>battle(2))});check(await waitPhase(p,'pick'),'별을 모은 뒤 사냥 시작');
 check(await p.evaluate(()=>BP.S.rpg.hstar)===5,'사냥 뒤 남은 별 5');
 // 7) HUD 표시 (휴대폰 폭에서 넘치지 않음)
 await p.setViewportSize({width:375,height:800});await p.evaluate(()=>{__bpT.go(__bpT.town||(()=>BP.rpgEnter()))});await p.waitForTimeout(300);
 const hud=await p.evaluate(()=>{const h=document.querySelector('.rhud');const st=h&&h.querySelector('.hstar');return {txt:st&&st.textContent,over:h?h.scrollWidth>h.clientWidth+1:true}});
 check(hud.txt&&/⭐/.test(hud.txt)&&!hud.over,'HUD 모험 별 '+JSON.stringify(hud));
 const bad=errs.filter(e=>!/404|Failed to load resource/.test(e));check(!bad.length,'콘솔 오류 '+bad.slice(0,3).join(' | '));
}finally{await b.close();srv.kill()}done('hunt')})();
