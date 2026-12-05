// Phase 17 전투 연출 검사
// - 연출 모듈(rpg/*-fx.js, combat-audio.js)이 데이터대로 갖춰졌는지 (스킬 40, 반격 7, 보스 10, 효과음)
// - 모든 스킬·단위·전직 단계 연출이 오류 없이 돌고, 맞는 순간(hit)을 정확히 한 번 알리는지
// - 숫자 식(3 + 5 + 7 = 15), 같은 숫자 다른 스킬(일 10 / 십 10) 구분
// - 연출이 전투 결과를 바꾸지 않는지: 반격 피해·회피·방어 물약·도사 회복·승리·패배·보상 한 번
// - 연출 오류·멈춤에도 전투가 진행되는지, 화면 이동·건너뛰기·백그라운드, 파티클 상한·정리, 그래픽 설정, 휴대폰 폭
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const {serve,newApp,check,done,ROOT}=require('./_util');
const mk=(o={})=>JSON.stringify({name:'하늘',age:8,sound:false,day:null,run:null,carry:{},coins:500,learn:o.learn,
 rpg:Object.assign({cls:'sword',job:3,lv:60,exp:0,hp:9999,cleared:99,uid:5,hstar:99,inv:[],eq:{},pot:{s:3,m:0,l:0,full:0,def:2},opt:{gfx:'high',shake:true,calc:false}},o.rpg||{})});
async function waitPhase(p,ph,n=200){for(let i=0;i<n;i++){if(await p.evaluate(ph=>window.__bpB&&__bpB.phase===ph&&(ph!=='over'||!!document.querySelector('.modal')),ph))return true;await p.waitForTimeout(60)}return false}
async function startBattle(p,st,setup){await p.evaluate(([st,setup])=>{document.querySelectorAll('.modal').forEach(m=>m.remove());BP.rpgInit();if(setup)new Function('R',setup)(BP.S.rpg);__bpT.go(()=>__bpT.battle(st,true))},[st,setup||'']);return waitPhase(p,'pick')}
/* 연출만 직접 실행(전투 로직 없음): 맞은 순간 기록 */
const runFx=(p,vals,mults)=>p.evaluate(async([vals,mults])=>{const log=[];window.__bpOnHit=x=>log.push({v:x.v,unit:x.unit,n:x.def.n,tier:x.tier,s:x.s});const e0=BPFX.stats.errors;
 await __bpA.attack(vals,mults);window.__bpOnHit=null;return {log,items:__bpA.F.items.map(i=>i.v),total:__bpA.F.total,err:BPFX.stats.errors-e0,last:BPFX.stats.lastErr}},[vals,mults]);
/* 화면 버튼으로 공격 (전투 로직 포함). pick: [[v,m],...] */
async function uiAttack(p,pick){await p.evaluate(()=>{__bpB.pick=[];__bpB.pickM=[]});for(const [v,m] of pick)await p.click(`.sk[data-v="${v}"][data-m="${m||1}"]`);await p.click('#atk')}
async function waitPickOrOver(p){for(let i=0;i<300;i++){const ph=await p.evaluate(()=>__bpB.phase);if(ph==='pick'||ph==='over')return ph;await p.waitForTimeout(60)}return 'stuck'}
const textLog=p=>p.evaluate(()=>{window.__txt=[];const sc=window.__bpScene,o=sc.T;sc.T=(...a)=>{__txt.push(String(a[2]));return o(...a)}});
(async()=>{const port=8821,srv=await serve(port);const b=await chromium.launch();
try{
 /* ---------- 1. 데이터 ---------- */
 const {p,errs}=await newApp(b,port,{save:mk()});
 const meta=await p.evaluate(()=>{const C=__bpT.CLASSES;const o={};
  o.skills=Object.keys(BPFX.SKILL).map(k=>[k,BPFX.SKILL[k].length,BPFX.SKILL[k].every((s,i)=>s.n===C[k].skills[i]&&typeof s.run==='function'&&s.ms>0)]);
  o.counter=BPFX.COUNTER_TYPES.slice().sort();
  o.monTypes=[...new Set(__bpT.MONSTERS.filter(Boolean).map(m=>m.atkType))].sort();
  o.boss=__bpT.MONSTERS.filter(m=>m&&m.boss).map(m=>[m.st,m.n,!!BPFX.BOSS[m.st],BPFX.BOSS[m.st]&&BPFX.BOSS[m.st].n]);
  o.snd=BPSND.NAMES;o.tiers=BPFX.TIER.length;o.units=Object.keys(BPFX.UNIT);return o});
 check(meta.skills.length===4&&meta.skills.every(s=>s[1]===10&&s[2]),'직업 4 × 스킬 10, 이름이 게임 스킬 이름과 같음 '+JSON.stringify(meta.skills));
 check(meta.counter.length===7&&JSON.stringify(meta.counter)===JSON.stringify(meta.monTypes),'반격 7종이 몬스터 반격 종류와 같음 '+meta.counter+' / '+meta.monTypes);
 check(meta.boss.length===10&&meta.boss.every(x=>x[2]&&x[1]===x[3]),'보스 10종 연출 '+JSON.stringify(meta.boss));
 const needSnd=['slash','metal','fire','water','ice','thunder','ki','talisman','arrow','explode','counter','evade','shield','win','lose','bossIntro','levelup','jobup','heal','hurt'];
 check(needSnd.every(n=>meta.snd.includes(n)),'효과음 종류 '+needSnd.filter(n=>!meta.snd.includes(n)));
 check(meta.tiers===6&&meta.units.join()==='1,10,100,1000','전직 6단계·단위 4종');

 /* ---------- 2. 40개 스킬 × 단위, 맞는 순간 한 번 ---------- */
 for(const cls of ['sword','mage','tao','archer']){
  check(await startBattle(p,75,`R.cls='${cls}';R.job=2`),cls+' 전투 시작');
  const one=[];for(let v=1;v<=10;v++)one.push(v);
  let r=await runFx(p,one,one.map(()=>1));
  check(r.err===0,cls+' 일의 자리 10개 연출 오류 없음 '+r.last);
  check(r.log.length===10&&r.log.every((h,i)=>h.v===i+1&&h.unit===1),cls+' 스킬마다 맞는 순간 한 번 '+JSON.stringify(r.log.map(h=>h.v)));
  check(JSON.stringify(r.items)===JSON.stringify(one)&&r.total===55,cls+' 식 숫자 순서 '+r.items+' = '+r.total);
  for(const u of [10,100,1000]){r=await runFx(p,[u,5*u,9*u],[u,u,u]);
   check(r.err===0&&r.log.length===3&&r.log.every(h=>h.unit===u&&h.s>1),cls+` ${u}의 자리 연출 (크기 ${r.log.map(h=>h.s)})`);
   check(r.log[0].n===r.log[0].n&&r.log[1].n===(await p.evaluate(([c])=>__bpT.CLASSES[c].skills[4],[cls])),cls+` ${u}의 자리 5는 다섯째 스킬 모양`)}
 }
 /* ---------- 3. 같은 숫자 다른 스킬 (일의 자리 10 = 용사의 일격, 십의 자리 10 = 검기 베기) ---------- */
 check(await startBattle(p,75,"R.cls='sword';R.job=0"),'중복 숫자 전투');
 await p.evaluate(()=>{window.__hits=[];window.__bpOnHit=x=>__hits.push([x.v,x.unit,x.def.n])});
 const hp0=await p.evaluate(()=>__bpB.hp);
 await uiAttack(p,[[10,1],[10,10]]);
 const pm=await p.evaluate(()=>({pick:__bpB.pick,pickM:__bpB.pickM}));
 await waitPickOrOver(p);const dup=await p.evaluate(()=>__hits);
 check(JSON.stringify(dup)===JSON.stringify([[10,1,'용사의 일격'],[10,10,'베기']]),'같은 10이라도 고른 스킬대로 '+JSON.stringify(dup)+' '+JSON.stringify(pm));
 await p.evaluate(()=>{window.__bpOnHit=null});

 /* ---------- 4. 전직 단계 0~5 ---------- */
 for(let j=0;j<=5;j++){check(await startBattle(p,5,`R.cls='sword';R.job=${j}`),'전직 '+j);
  const r=await p.evaluate(async()=>{let g=0;const He=__bpA.He;const t=setInterval(()=>{g=Math.max(g,He.ghosts.length)},5);const e0=BPFX.stats.errors;const l=[];window.__bpOnHit=x=>l.push(x.tier);await __bpA.attack([1],[1]);clearInterval(t);return {g,tier:l[0],err:BPFX.stats.errors-e0}});
  check(r.err===0&&r.tier===j&&(j>=1?r.g>0:r.g===0),`전직 ${j}차 연출 (잔상 ${r.g})`)}

 /* ---------- 5. 반격 7종: 피해는 로직 값 그대로, 회피·방어 물약 ---------- */
 const types={lunge:1,hop:2,spore:3,charge:4,sting:6,roots:8,slam:9};
 for(const [t,st] of Object.entries(types)){
  check(await startBattle(p,st,"R.cls='sword';R.job=0;R.lv=5;R.hp=200;R.defBuff=0"),'반격 '+t);await textLog(p);
  const exp=await p.evaluate(()=>{const m=__bpB.m,ps=__bpT.pstats();Math.random=()=>.99;return {dmg:Math.max(1,m.atk-ps.def),hp:BP.S.rpg.hp,type:m.atkType}});
  const h=await p.evaluate(()=>__bpB.hp);await uiAttack(p,[[h>1?1:2,1]]);await waitPickOrOver(p);
  const r=await p.evaluate(()=>({hp:BP.S.rpg.hp,txt:__txt}));
  check(exp.type===t&&r.hp===exp.hp-exp.dmg&&r.txt.includes('-'+exp.dmg),`${t} 반격 피해 ${exp.dmg} (체력 ${exp.hp}→${r.hp}) 표시 ${r.txt.filter(x=>/^-/.test(x))}`)}
 // 회피
 check(await startBattle(p,1,"R.cls='archer';R.job=0;R.lv=5;R.hp=200"),'회피 전투');await textLog(p);
 await p.evaluate(()=>{Math.random=()=>0});let h=await p.evaluate(()=>__bpB.hp);const hpE=await p.evaluate(()=>BP.S.rpg.hp);
 await uiAttack(p,[[h>1?1:2,1]]);await waitPickOrOver(p);
 let r=await p.evaluate(()=>({hp:BP.S.rpg.hp,txt:__txt}));check(r.hp===hpE&&r.txt.includes('피했어요!'),'회피: 체력 그대로, "피했어요!" '+JSON.stringify(r));
 // 방어 물약
 check(await startBattle(p,9,"R.cls='sword';R.job=0;R.lv=5;R.hp=200;R.defBuff=3"),'방어 물약 전투');await textLog(p);
 const ed=await p.evaluate(()=>{Math.random=()=>.99;const m=__bpB.m,ps=__bpT.pstats();return {dmg:Math.max(1,m.atk-ps.def-5),hp:BP.S.rpg.hp}});
 h=await p.evaluate(()=>__bpB.hp);await uiAttack(p,[[h>1?1:2,1]]);await waitPickOrOver(p);
 r=await p.evaluate(()=>({hp:BP.S.rpg.hp,buff:BP.S.rpg.defBuff,txt:__txt}));
 check(r.hp===ed.hp-ed.dmg&&r.buff===2&&r.txt.includes('방어 +5'),'방어 물약: 피해 -5, 남은 횟수 2, 보호막 표시 '+JSON.stringify({...r,ed}));
 // 도사 회복
 check(await startBattle(p,5,"R.cls='tao';R.job=0;R.lv=9;R.hp=60;R.defBuff=0"),'도사 전투');await textLog(p);
 const et=await p.evaluate(()=>{Math.random=()=>.99;const m=__bpB.m,ps=__bpT.pstats(),R=BP.S.rpg;const after=R.hp-Math.max(1,m.atk-ps.def);const heal=Math.min(ps.maxHp-after,2+Math.floor(R.lv/3));return {hp:after+heal,heal}});
 h=await p.evaluate(()=>__bpB.hp);await uiAttack(p,[[h>1?1:2,1]]);await waitPickOrOver(p);
 r=await p.evaluate(()=>({hp:BP.S.rpg.hp,txt:__txt}));check(r.hp===et.hp&&r.txt.includes(`+${et.heal} 회복`),'도사 회복 표시와 값 '+JSON.stringify({r,et}));
 await p.evaluate(()=>{Math.random=window.__rnd||Math.random});
 await p.reload();

 /* ---------- 6. 연출이 결과를 바꾸지 않음: 너무 낮음/높음/정확, 보상 한 번, 체력 유지, 공격 두 번 누르기 ---------- */
 check(await startBattle(p,5,"R.cls='mage';R.job=1;R.lv=30;R.hp=300"),'결과 전투');
 const s0=await p.evaluate(()=>({hp:__bpB.hp,lo:__bpB.lo,hi:__bpB.hi}));
 if(s0.hp>1){await uiAttack(p,[[1,1]]);await waitPickOrOver(p);const a=await p.evaluate(()=>({lo:__bpB.lo,hist:__bpB.hist,F:__bpA.F.state}));check(a.lo===2&&a.hist[0][1]==='up'&&a.F==='up','낮게 치면 ▲ 힌트 '+JSON.stringify(a))}
 if(s0.hp<40){const hi=Math.min(40,s0.hp+5);const vals=[];let n=hi;for(const v of [10,9,8,7,6,5,4,3,2,1])while(n>=v){vals.push([v,1]);n-=v}await uiAttack(p,vals);await waitPickOrOver(p);const a=await p.evaluate(()=>({hi:__bpB.hi,F:__bpA.F.state}));check(a.hi===hi-1&&a.F==='dn','높게 치면 ▼ 힌트 '+JSON.stringify(a))}
 const c0=await p.evaluate(()=>({coins:BP.S.coins,hp:BP.S.rpg.hp,kills:BP.S.rpg.kills[5]||0}));
 { const vals=[];let n=s0.hp;for(const v of [10,9,8,7,6,5,4,3,2,1])while(n>=v){vals.push([v,1]);n-=v}
   await p.evaluate(()=>{__bpB.pick=[];__bpB.pickM=[]});for(const [v] of vals)await p.click(`.sk[data-v="${v}"][data-m="1"]`);
   await p.evaluate(()=>{const a=document.querySelector('#atk');a.click();a.click();a.click()}); }
 check(await waitPhase(p,'over'),'정확하면 승리');
 const c1=await p.evaluate(()=>({coins:BP.S.coins,hp:BP.S.rpg.hp,kills:BP.S.rpg.kills[5]||0,tries:__bpB.tries,win:!!document.querySelector('.modal .win'),F:__bpA.F.state}));
 check(c1.win&&c1.kills===c0.kills+1&&c1.coins>c0.coins&&c1.hp===c0.hp&&c1.F==='hit','승리 보상 한 번·체력 그대로 '+JSON.stringify({c0,c1}));
 check(c1.tries===((s0.hp>1)?1:0)+((s0.hp<40)?1:0)+1,'공격 버튼 여러 번 눌러도 한 번 '+c1.tries);

 /* ---------- 7. 보스 10종: 등장 → 반격 → 처치 ---------- */
 for(const st of [10,20,30,40,50,60,70,80,90,100]){
  check(await startBattle(p,st,"R.cls='sword';R.job=5;R.lv=100;R.hp=99999"),'보스 '+st+' 등장');await textLog(p);
  const e0=await p.evaluate(()=>BPFX.stats.errors);const bh=await p.evaluate(()=>({hp:__bpB.hp,lo:__bpB.lo}));
  const wrong=bh.hp>bh.lo?bh.lo:bh.hp+1;const H0=await p.evaluate(()=>BP.S.rpg.hp);
  await p.evaluate(()=>{__bpB.pick=[];__bpB.pickM=[]});
  // 틀린 공격 (단위 버튼 조합 대신 pick을 직접 채우고 공격 버튼)
  const mk2=n=>{const o=[];const us=[1000,100,10];for(const u of us){const d=Math.floor(n/u);if(d>=1&&d<=9&&n>=u){o.push([d*u,u]);n-=d*u}}while(n>=10){o.push([10,1]);n-=10}if(n>0)o.push([n,1]);return o};
  const pickIt=async pk=>{await p.evaluate(pk=>{__bpB.pick=pk.map(x=>x[0]);__bpB.pickM=pk.map(x=>x[1])},pk);};
  await pickIt(mk2(wrong));
  await p.evaluate(()=>{window.__r0=window.__r0||Math.random;Math.random=()=>.99;const b=document.querySelector('#atk');b.disabled=false;b.click()});await waitPickOrOver(p);await p.evaluate(()=>{Math.random=__r0});
  const H1=await p.evaluate(()=>BP.S.rpg.hp);
  await pickIt(mk2(bh.hp));await p.evaluate(()=>{const b=document.querySelector('#atk');b.disabled=false;b.click()});
  const won=await waitPhase(p,'over',400);const r=await p.evaluate(e0=>({err:BPFX.stats.errors-e0,txt:__txt,win:!!document.querySelector('.modal .win')}),e0);
  check(won&&r.win&&r.err===0&&H1<H0,`보스 ${st} 반격(체력 ${H0}→${H1})과 처치, 오류 ${r.err}`)}

 /* ---------- 8. 연출 오류·멈춤에도 전투는 진행 ---------- */
 check(await startBattle(p,5,"R.cls='sword';R.job=0;R.lv=5;R.hp=200"),'오류 주입 전투');
 await p.evaluate(()=>{window.__keep=[BPFX.SKILL.sword[0].run,BPFX.SKILL.sword[1].run,BPFX.COUNTER.lunge];BPFX.SKILL.sword[0].run=()=>{throw new Error('테스트 오류')};BPFX.SKILL.sword[1].run=()=>new Promise(()=>{});BPFX.COUNTER.lunge=()=>{throw new Error('반격 오류')};Math.random=()=>.99});
 h=await p.evaluate(()=>__bpB.hp);const hpA=await p.evaluate(()=>BP.S.rpg.hp);
 const wv=h===3?[[1,1],[1,1]]:[[1,1],[2,1]];await uiAttack(p,wv);const ph=await waitPickOrOver(p);
 const rr2=await p.evaluate(()=>({items:__bpA.F.items.map(i=>i.v),hp:BP.S.rpg.hp,dmg:Math.max(1,__bpB.m.atk-__bpT.pstats().def)}));
 check(ph!=='stuck','연출이 멈춰도 전투가 다음 단계로 '+ph);
 if(h!==3&&h!==2)check(rr2.items.length===2&&rr2.hp===hpA-rr2.dmg,'연출 오류에도 식 숫자와 반격 피해는 그대로 '+JSON.stringify(rr2));
 await p.evaluate(()=>{BPFX.SKILL.sword[0].run=__keep[0];BPFX.SKILL.sword[1].run=__keep[1];BPFX.COUNTER.lunge=__keep[2]});
 await p.reload();

 /* ---------- 9. 화면 이동·건너뛰기·백그라운드 ---------- */
 check(await startBattle(p,5,"R.cls='mage';R.job=1;R.lv=30;R.hp=300"),'이동 전투');
 const k0=await p.evaluate(()=>BP.S.rpg.kills[5]||0);
 { const hp=await p.evaluate(()=>__bpB.hp);const vals=[];let n=hp;for(const v of [10,9,8,7,6,5,4,3,2,1])while(n>=v){vals.push(v);n-=v}
   for(const v of vals)await p.click(`.sk[data-v="${v}"][data-m="1"]`);await p.click('#atk');await p.waitForTimeout(30);await p.evaluate(()=>__bpT.go(()=>BP.rpgEnter&&BP.rpgEnter()))}
 await p.waitForTimeout(1500);
 const nav=await p.evaluate(()=>({modal:document.querySelectorAll('.modal').length,kills:BP.S.rpg.kills[5]||0,bcv:!!document.querySelector('#bcv')}));
 check(nav.modal===0&&!nav.bcv,'공격 중 다른 화면으로 가도 승리 창이 남지 않음 '+JSON.stringify(nav));
 check(nav.kills<=k0+1,'보상 중복 없음 '+JSON.stringify({k0,nav}));
 // 건너뛰기: 실제 속도에서 보스 등장
 await p.evaluate(()=>localStorage.setItem('bptest-speed','1'));await p.reload();
 await p.evaluate(()=>{BP.rpgInit();Object.assign(BP.S.rpg,{cls:'sword',hp:99999});__bpT.go(()=>__bpT.battle(50,true))});
 await p.waitForTimeout(400);const sk=await p.evaluate(()=>({vis:!document.querySelector('#skipfx').hidden,ph:__bpB.phase}));
 const t0=Date.now();await p.click('#skipfx');const okSkip=await waitPhase(p,'pick',60);
 check(sk.vis&&sk.ph==='intro'&&okSkip&&Date.now()-t0<2500,'보스 등장 건너뛰기 '+JSON.stringify(sk)+' '+(Date.now()-t0)+'ms');
 // 공격 연출도 건너뛰기 (캔버스 누르기)
 { const hp=await p.evaluate(()=>__bpB.hp);const wv2=hp>1?1:2;await p.click(`.sk[data-v="${wv2}"][data-m="1"]`);await p.click('#atk');await p.waitForTimeout(200);const t1=Date.now();await p.click('#bcv');const ph2=await waitPickOrOver(p);
   check(ph2!=='stuck'&&Date.now()-t1<4000,'공격·반격 연출 건너뛰기 '+(Date.now()-t1)+'ms') }
 // 백그라운드 → 복귀
 await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});await p.waitForTimeout(200);
 await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))});
 check(await p.evaluate(()=>__bpB.phase==='pick'||__bpB.phase==='over'),'백그라운드 다녀와도 전투 그대로');
 await p.evaluate(()=>localStorage.removeItem('bptest-speed'));await p.reload();

 /* ---------- 10. 파티클 상한·정리, 그래픽 설정, 움직임 줄이기, 빠르게 ---------- */
 for(const [gfx,maxP] of [['high',700],['mid',320],['low',120]]){
  check(await startBattle(p,75,`R.cls='mage';R.job=5;R.opt.gfx='${gfx}'`),'품질 '+gfx);
  const r=await p.evaluate(async()=>{let mx=0;const sc=__bpScene;const t=setInterval(()=>{mx=Math.max(mx,sc.parts.length)},4);for(let i=0;i<3;i++)await __bpA.attack([10,9000,900,90],[1,1000,100,10]);clearInterval(t);return {mx,Q:sc.Q.maxP,pool:sc.pool.length}});
  check(r.mx<=maxP&&r.Q===maxP,`${gfx}: 동시 파티클 최대 ${r.mx} ≤ ${maxP} (재사용 풀 ${r.pool})`)}
 const leak=await p.evaluate(async()=>{const sc=__bpScene;__bpT.go(()=>BP.rpgEnter());await new Promise(r=>setTimeout(r,100));return {run:sc.run,parts:sc.parts.length,fx:sc.fx.length,tw:sc.tw.length,scenes:BPFX.stats.scenes}});
 check(!leak.run&&leak.parts===0&&leak.fx===0&&leak.tw===0&&leak.scenes<=1,'화면을 떠나면 파티클·효과 정리 '+JSON.stringify(leak));
 // 여러 전투 반복 후에도 장면 수가 늘지 않음
 for(let i=0;i<4;i++){await startBattle(p,3,"R.opt.gfx='high'");await runFx(p,[5,7],[1,1])}
 const sc2=await p.evaluate(()=>BPFX.stats.scenes);check(sc2<=2,'장면 누수 없음 '+sc2);
 check(await startBattle(p,5,"R.cls='mage';R.opt.reduce=true;R.opt.shake=true;R.opt.gfx='high'"),'움직임 줄이기');
 const red=await p.evaluate(async()=>{const sc=__bpScene;let sh=0,fl=0,z=1;const t=setInterval(()=>{sh=Math.max(sh,sc.shake);fl=Math.max(fl,sc.flash);z=Math.max(z,sc.cam.z)},4);await __bpA.attack([10,6],[1,1]);clearInterval(t);return {sh,fl,z}});
 check(red.sh===0&&red.fl===0&&red.z<=1.041,'움직임 줄이기: 흔들림·번쩍임 없음, 확대 거의 없음 '+JSON.stringify(red));
 const fast=await p.evaluate(()=>{BP.S.rpg.opt.fast=true;const a=BPFX.timeMul();BP.S.rpg.opt.fast=false;return [a,BPFX.timeMul()]});
 check(fast[0]===.6&&fast[1]===1,'전투 연출 빠르게 0.6배 '+fast);
 await p.evaluate(()=>{BP.S.rpg.opt.reduce=false});

 /* ---------- 11. 장비·꾸미기 보상 + 그림 에셋 (있으면 그림, 없으면 캔버스) ---------- */
 const {p:p2,errs:errs2}=await newApp(b,port,{save:mk({learn:{v:1,rew:{t10:1,pet1:1,skin1:1,wsk1:1,fx1:1}},rpg:{cls:'tao',job:4,inv:[{u:1,k:'weapon:tao:4'},{u:2,k:'armor:3'},{u:3,k:'helm:2'}],eq:{weapon:1,armor:2,helm:3},look:{pet:'pet1',skin:'skin1',wskin:'wsk1',fx:'fx1',title:'t10'}}})});
 const px='data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="70"><rect width="100" height="70" fill="#3aa8ff"/></svg>').toString('base64');
 const strip='data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="260"><rect width="240" height="260" fill="#f00"/><rect x="240" width="240" height="260" fill="#0f0"/></svg>').toString('base64');
 await p2.evaluate(([px,strip])=>{BP_LOAD.add({'fx.tao.dragon':px,'fx.tao.tiger':px,'fx.tao.5':px,'hero.tao':strip.replace('480','240'),'hero.tao.atk':strip});return Promise.all(['fx.tao.dragon','fx.tao.5','hero.tao','hero.tao.atk'].map(k=>BP_LOAD.img(k,'high')))},[px,strip]);
 check(await startBattle(p2,40,"R.hp=9999"),'장비·보상 착용 전투');
 const eq=await p2.evaluate(async()=>{const e0=BPFX.stats.errors;const im=BPFX.img('fx.tao.dragon');const none=BPFX.img('fx.tao.phoenix');const hasAtk=!!BP_LOAD.get('hero.tao.atk');const l=[];window.__bpOnHit=x=>l.push(x.glow);await __bpA.attack([5,8,9],[1,1,1]);return {err:BPFX.stats.errors-e0,im:!!im&&hasAtk,none:none===null,glow:l}});
 check(eq.err===0&&eq.im&&eq.none&&eq.glow.length===3,'장비·꾸미기·그림 에셋이 있어도/없어도 연출 '+JSON.stringify(eq));
 // 휴대폰 폭
 await p2.setViewportSize({width:375,height:812});check(await startBattle(p2,75,"R.hp=9999"),'휴대폰 전투');
 const mob=await p2.evaluate(async()=>{await __bpA.attack([3000,500,70,9],[1000,100,10,1]);const cv=document.querySelector('#bcv').getBoundingClientRect();return {w:cv.width,over:document.documentElement.scrollWidth>innerWidth+1,F:__bpA.F.total}});
 check(mob.w<=375&&!mob.over&&mob.F===3579,'휴대폰 폭에서 넘치지 않음 '+JSON.stringify(mob));
 const bad2=errs2.filter(e=>!/404|Failed to load resource/.test(e));check(!bad2.length,'콘솔 오류(2) '+bad2.slice(0,3).join(' | '));

 /* ---------- 12. 오프라인: 서비스 워커가 새 연출 파일을 캐시 ---------- */
 const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
 check(['rpg/combat-fx.js','rpg/combat-audio.js','rpg/skill-fx.js','rpg/monster-fx.js','rpg/boss-fx.js'].every(f=>sw.includes(`'${f}'`)),'sw.js FILES에 연출 모듈');
 const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
 check(/combat-fx\.js[\s\S]*combat-audio\.js[\s\S]*skill-fx\.js[\s\S]*monster-fx\.js[\s\S]*boss-fx\.js/.test(html),'모듈 읽는 순서');
 const bad=errs.filter(e=>!/404|Failed to load resource|테스트 오류|반격 오류/.test(e));check(!bad.length,'콘솔 오류 '+bad.slice(0,3).join(' | '));
}finally{await b.close();srv.kill()}done('combat-fx')})();
