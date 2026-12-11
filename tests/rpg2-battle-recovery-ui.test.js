// Phase 27.7 전투 복구 (브라우저 에뮬레이션, Chromium — 실제 휴대폰 기기 아님)
// '강제 종료'는 그 순간의 저장소(localStorage)를 그대로 새 브라우저 컨텍스트에 옮겨 다시 여는 것으로 흉내 낸다 (그 뒤의 저장·pagehide 없음).
// '새로고침'은 같은 페이지 reload (pagehide 저장 포함).
// [재시작 지점 19곳] 시작·대상 변경·스킬 준비(안내)·미니게임 시작·기억 중·유효 입력·생명·라운드·결과·공격 판정·보상·게이지 시작·게이지 중·방어 결과·몬스터 턴·승리·패배·사냥 진행·숨김
//   → 이어서 끝까지: 판정 ID 연속·중복 없음, 처치 보상 = 처치 수, 승리 회복·사냥 진행 1번, 몬스터 부활·HP 초기화 없음
// [15종] 실제 입력으로 풀던 중 강제 종료 → 같은 문제(서명)·진행·남은 시간·생명·기회 → '이어서 하기' → 실제 입력으로 끝 → 결과·MP 1번
//   기억 3종은 기억 단계와 풀이 단계 모두, 물리 3종은 움직이는 중
// [다시 굴리기] 안내 화면에서 새로고침 → 같은 스킬 = 같은 문제, MP 그대로 / 결과가 정해진 뒤 새로고침 → 다시 풀지 않고 그 결과로 1번
// [장애 주입] 저장 예외 → '저장하지 못했어요' 멈춤(다음 공격 없음, 캐릭터 그대로) → 다시 시도 → 1번만 반영
// [백업] 본 저장 손상 → 백업 복원 안내 / 둘 다 손상 → 손상 안내, 어떤 화면도 저장하지 않음
// [다중 탭] 같은 전투를 두 창에서: 잠금으로 두 번째 창 거부, 주인이 바뀌면 옛 창 멈춤(stale)·저장 없음
// [측정] 전투 키 최대 크기·체크포인트 비용·복구 시간·남은 시간 오차·최고 난이도 프레임
// [폭] PC 1000·320·360·390·430 (터치 에뮬레이션)에서 이어하기 화면·'이어서 하기' 버튼
const {chromium,devices}=require('playwright');
const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const fs=require('fs');
const hashS=require('../rpg2/store.js').hash;const PORT=+process.env.PORT||8811,J=x=>JSON.stringify(x),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const KEY='brainpark-rpg2-v1',BKEY='brainpark-rpg2-battle-v1',BACK='brainpark-rpg2-backup-v1';const url=h=>`http://127.0.0.1:${PORT}/index.html#${h}`;
const HASH='bptest&rpg2test';const MEAS={size:{},cp:{},restoreMs:[],leftErr:[],frames:{},restoreLoss:[]};
async function newPage(b,o={}){const ctx=await b.newContext(Object.assign({viewport:o.viewport||{width:1000,height:1000},serviceWorkers:'block'},o.ctx||{}));const p=await ctx.newPage();if(+process.env.THROTTLE>1){const c=await ctx.newCDPSession(p);await c.send("Emulation.setCPUThrottlingRate",{rate:+process.env.THROTTLE})}   // 개발용: 느린 CI 흉내
if(+process.env.R2_DELAY0>0)await ctx.addInitScript(ms=>{const st=window.setTimeout;window.setTimeout=function(f,t,...a){return st.call(window,f,(t|0)===0?ms:t,...a)}},+process.env.R2_DELAY0);   // 재현용: 0ms 타이머를 늦춰 '입력이 저장 타이머보다 먼저 처리되는' 상황을 만든다 (기본 꺼짐)
const errs=[];
 p.on('pageerror',e=>{errs.push('PAGEERR '+e.message);if(process.env.DBG)console.log('PAGEERR',e.stack)});p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});return {p,ctx,errs}}
async function open(b,o={}){const r=await newPage(b,o);const {p}=r;await p.goto(url(HASH));await p.evaluate(()=>localStorage.clear());await p.reload();await p.fill('#nm','복구');await p.click('.age[data-a="8"]');await p.click('#start');await p.waitForSelector('.lhub,.r2-main,.r2-ccard',{timeout:15000});
 await p.evaluate(()=>{const ST=BP2.STORE,D=BP2.DATA,ls=localStorage;const d=ST.load(ls);ST.chooseClass(d,'mage',BP2.RULES.cfg());d.owned=D.SKILLS.filter(s=>s.cls==='mage').map(s=>s.id);ST.setSkills(d,D.CAT_ORDER.map(c=>D.SKILLS.find(s=>s.cls==='mage'&&s.cat===c).id),BP2.RULES.cfg());ST.saveSafe(ls,d)});return r}
/* 강제 종료 흉내: 지금 이 순간의 저장소 전체 */
const dump=p=>p.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return o});
/* 저장소를 옮겨 새 컨텍스트로 다시 열기 */
async function reopen(b,store,o={}){const r=await newPage(b,o);const {p}=r;await p.goto(url(HASH));await p.evaluate(s=>{localStorage.clear();for(const k in s)localStorage.setItem(k,s[k])},store);await p.reload();
 await p.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX,null,{timeout:15000});await p.evaluate(()=>{window.__r2auto=false;window.__r2slow=false;window.__r2mg2pool=['mg2:balance']});return r}
/* 진행 중인 전투로: 사냥 화면 → (자동) 이어하기 안내 → 전투 이어하기 */
async function resume(p){await p.evaluate(()=>BPX.go(BP2.UI.basicHunt));await p.waitForSelector('#r2bgo,.r2-steps,.r2-defeat,.r2-king',{timeout:15000});if(!(await p.$('#r2bgo')))return -1;   // 결과까지 반영된 전투: 결과 화면으로
 const t0=Date.now();await p.click('#r2bgo');
 await p.waitForFunction(()=>window.__r2battle&&__r2battle.stage!==undefined&&(document.querySelector('.m2-pause:not([hidden]) .m2-resume:not([hidden])')||document.querySelector('.r2-defpause:not([hidden]) .r2-defgo:not([hidden])')||document.querySelector('button.r2-use:not([disabled])')||document.querySelector('.r2-def')||document.querySelector('.r2-savefail:not([hidden])')||['win','lose'].includes(__r2battle.B.phase)),null,{timeout:30000});
 return Date.now()-t0}
const bsOf=s=>s[BKEY]?JSON.parse(s[BKEY]):null,chOf=s=>JSON.parse(s[KEY]);
/* 사냥 + 전투 시작 (기본형 사냥의 첫 전투 자리에 시험 몬스터: 고블린 킹·골렘 — 판정이 여러 번 나오게) */
async function hunt(p,o={}){await p.evaluate(o=>{window.__r2auto=false;window.__r2slow=!!o.slow;window.__r2mg2pool=o.pool||null;BP2.UI.startHunt('basic')},o);await p.waitForSelector('#r2fight');
 await p.evaluate(o=>{const d=BP2.STORE.load(localStorage),h=d.hunt;window.__r2end=undefined;BP2.UI.battle(o.ids||['goblinKing','golem'],`${h.id}:${h.at}`,undefined,null,null,{mode:'basic',hid:h.id,at:h.at})},o);
 await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});return p.evaluate(()=>__r2battle.bs.battleId)}
const fillP=p=>p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;if(B.player.maxMp!=null)B.player.mp=B.player.maxMp;__r2battle.refresh()});
const stage=(p,st,t)=>p.waitForFunction(st=>window.__r2battle&&__r2battle.stage===st,st,{timeout:t||30000});
const force=(p,k)=>p.evaluate(k=>{const S=__m2.S;if(S.paused&&__m2.gate&&__m2.gate.on)__m2.gate.go();if(S.phase==='intro')S.start();if(S.phase==='memorize')S.toPlay();return k==='success'?S.succeed('t'):S.fail('t')},k);
/* 남은 전투를 빠르게 끝내기 (승리): 몬스터 HP 1 → 성공 → 방어는 가운데 */
async function finishBattle(p,how){for(let g=0;g<30;g++){const ph=await p.evaluate(()=>{if(!window.__r2battle)return 'none';const B=__r2battle.B;return B.phase});if(ph==='win'||ph==='lose'||ph==='none')break;
  const st=await p.evaluate(()=>({m2:!!document.querySelector('.m2'),gate:!!document.querySelector('.m2-pause:not([hidden]) .m2-resume:not([hidden])'),dg:!!document.querySelector('.r2-defpause:not([hidden]) .r2-defgo:not([hidden])'),def:!!(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result),ready:!!document.querySelector('button.r2-use:not([disabled])'),fail:!!document.querySelector('.r2-savefail:not([hidden])')}));
  if(process.env.DBG)console.log('fin',ph,JSON.stringify(st));if(st.fail)return 'savefail';
  if(st.gate){await p.click('.m2-resume');continue}if(st.dg){if(process.env.DBG)console.log(await p.evaluate(()=>{const g=document.querySelector('.r2-defgo'),r=g.getBoundingClientRect();return JSON.stringify([r.x,r.y,r.width,r.height,getComputedStyle(g).visibility,getComputedStyle(g.parentNode).display,document.querySelector('.r2-def').className,document.hidden])}).catch(e=>e.message));await p.click('.r2-defgo');continue}
  if(st.m2){if(how==='lose'){await force(p,'fail')}else await force(p,'success');await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});continue}
  if(st.def){await p.evaluate(how=>{const S=__r2def;S.press(how==='lose'?S.t0+S.windowMs*0.001:S.t0+S.windowMs*0.5);S.onTest()},how);await sleep(150);continue}
  if(st.ready){if(how==='lose')await p.evaluate(()=>{const B=__r2battle.B;B.player.hp=1;__r2battle.refresh()});else await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>{if(!m.dead)m.hp=1})});
   await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance','mg2:pattern']});   // 직전 게임 제외 규칙 때문에 두 종류
   await p.click('button.r2-use[data-s="mage_meteor"]').catch(()=>p.click('button.r2-use:not([disabled])'));await p.waitForSelector('.m2,.r2-mg',{timeout:15000}).catch(()=>{});continue}
  await sleep(200)}
 await p.waitForFunction(()=>!window.__r2battle||['win','lose'].includes(__r2battle.B.phase),null,{timeout:30000});await sleep(1200)}
/* 판정 기록·보상 검사 (사냥 하나 = 전투 하나 기준) */
async function audit(p,bid,o){const r=await p.evaluate(([bid,K])=>{const d=BP2.STORE.load(localStorage),REC=BP2.REC,RNG=BP2.RNG,HU=BP2.HUNT;
  const ids=d.jd&&d.jd.b===bid?d.jd.ids:[];const dup=ids.length!==new Set(ids).size;
  // 판정 순서: a1 m1 a2 m2 ... (마지막은 a 또는 m)
  let seq=true;ids.forEach((id,i)=>{const want=`${bid}:${i%2?'m':'a'}${Math.floor(i/2)+1}`;if(id!==want)seq=false});
  const paid=Object.keys(d.paid).filter(k=>k.startsWith(K+':'));const rec=Object.keys(d.rec).filter(k=>k==='win:'+K);
  const gold=paid.reduce((a,k)=>{const uid=k.slice(K.length+1);return a},0);
  return {ids,dup,seq,paid,rec,hunt:d.hunt&&{at:d.hunt.at,id:d.hunt.id},bkey:localStorage.getItem('brainpark-rpg2-battle-v1')!=null,gold:d.gold,kills:d.kills}},[bid,o.key]);return r}

const SECT=process.env.SECT?new RegExp(process.env.SECT):null,on=k=>!SECT||SECT.test(k);   // 개발용: 일부 묶음만
// 복원된 저울: 이미 올린 무게추(복원된 sel)는 다시 누르지 않는다 (다시 누르면 내려가므로). 정답에 없는 무게추만 내리고 빠진 것만 올린다
async function solveBalanceResume(p,io){const {idx,on}=await p.evaluate(()=>({idx:BP2.MG2P.balanceSolutionIdx(__m2.problem.q.target,__m2.problem.q.weights),on:[...document.querySelectorAll('.r2-w.on')].map(b=>+b.dataset.i)}));
 const taps=on.filter(i=>!idx.includes(i)).concat(idx.filter(i=>!on.includes(i)));
 for(const i of taps){if(await p.evaluate(()=>__m2.S.phase!=='play'))break;const r=await p.evaluate(i=>{const b=document.querySelector(`.r2-w[data-i="${i}"]`);b.scrollIntoView({block:'nearest'});const x=b.getBoundingClientRect();return [x.left+x.width/2,x.top+x.height/2]},i);await io.tap(...r)}}
// 순간 기억: 지금 라운드·다음 숫자(next)부터 이어서 누른다 (원래 풀이 함수는 1라운드 기억 단계부터 시작한다고 가정)
async function solveInstantResume(p,io){for(let g=0;g<40;g++){const s=await p.evaluate(()=>({ph:__m2.S.phase,st:__m2.S.stage}));if(s.ph==='done'||s.ph==='result')return;
  if(s.ph!=='play'){await p.waitForFunction(st=>__m2.S.phase==='done'||(__m2.S.phase==='play'&&__m2.S.stage===st),s.st,{timeout:20000});continue}
  const {lay,next,st}=await p.evaluate(()=>({lay:__m2.view.layout,next:__m2.view.next|0,st:__m2.S.stage}));for(const c of lay.slice(next))await io.tap(`.im-cell.num[data-c="${c}"]`);
  await p.waitForFunction(st=>__m2.S.phase==='done'||__m2.S.stage!==st,st,{timeout:20000})}}
// 블록 맞추기: 복원된 판 위 조각(placed)은 건드리지 않고 남은 조각만 놓는다 (원래 풀이 함수는 모든 조각이 받침에 있다고 가정)
async function solveUbongoResume(p,io){const n=await p.evaluate(()=>__m2.problem.q.pieces.length);for(let i=0;i<n;i++){if(await p.evaluate(()=>__m2.S.phase!=='play'))break;
  if(await p.evaluate(i=>!!__m2.view.placed[i],i))continue;await PLAY.PZ.ubPlace(p,io,i)}}
// 복원된 색깔 누르기: 현재 라운드·위치(pos)에서 이어서 누른다 (원래 풀이 함수는 1라운드 기억 단계부터 시작한다고 가정)
async function solveColorResume(p,io){for(let g=0;g<40;g++){const s=await p.evaluate(()=>({ph:__m2.S.phase,st:__m2.S.stage}));if(s.ph==='done'||s.ph==='result')return;
  if(s.ph!=='play'){await p.waitForFunction(st=>__m2.S.phase==='done'||(__m2.S.phase==='play'&&__m2.S.stage===st),s.st,{timeout:20000});continue}
  const {seq,pos,st}=await p.evaluate(()=>({seq:__m2.view.seq,pos:__m2.view.pos,st:__m2.S.stage}));for(const k of seq.slice(pos))await io.tap(`.cs-btn[data-k="${k}"]`);
  await p.waitForFunction(st=>__m2.S.phase==='done'||__m2.S.stage!==st,st,{timeout:20000})}}
(async()=>{const srv=await serve(PORT);const b=await chromium.launch();
try{
 /* ================= [재시작 지점 19곳] ================= */
 if(on('points')){const rows=[];
  const POINTS=[
   ['01-시작','kill',async p=>{}],
   ['02-대상변경','kill',async p=>{const box=await p.evaluate(()=>{const M=__r2battle.ui.MO[1];const r=document.getElementById('r2cv').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height,mx:M.MX,W:BPX.nar()?640:960}});await p.mouse.click(box.x+box.mx/box.W*box.w,box.y+box.h*.6);await sleep(100);return {target:await p.evaluate(()=>__r2battle.B.target)}}],
   ['03-스킬준비(안내)','reload',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:anagram']});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');return {sig:await p.evaluate(()=>__m2.problem.sig),mp:await p.evaluate(()=>__r2battle.B.player.mp)}}],
   ['04-미니게임시작','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:cardmatch']});await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='memorize');await sleep(80)}],
   ['05-기억중','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:instantmemory']});await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='memorize');await sleep(700)}],
   ['06-유효입력','reload',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:anagram']});await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');
     const sol=await p.evaluate(()=>__m2.view.solution());for(const id of sol)await p.click(`.ag-tile[data-id="${id}"]`);await p.waitForFunction(()=>__m2.S.correct===1);await sleep(60);return {added:await p.evaluate(()=>__m2.S.added)}}],
   ['07-생명변화','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:anagram']});await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');
     const sol=await p.evaluate(()=>__m2.view.solution());const bad=sol.slice().reverse();for(const id of bad)await p.click(`.ag-tile[data-id="${id}"]`);await sleep(120);return {lives:await p.evaluate(()=>__m2.S.lives)}}],
   ['08-라운드변화','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:colorsequence']});await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:20000});
     const seq=await p.evaluate(()=>__m2.view.seq);for(const k of seq)await p.click(`.cs-btn[data-k="${k}"]`);await p.waitForFunction(()=>__m2.S.round===2);await sleep(300);return {round:2}}],
   ['09-결과','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=true});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');await p.evaluate(()=>__m2.S.succeed('t'));await sleep(100);return {result:'success'}}],
   ['10-공격판정','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=true});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await force(p,'success');await stage(p,'attack')}],
   ['11-보상','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=true;__r2battle.B.mons[0].hp=1});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await force(p,'success');await stage(p,'reward')}],
   ['12-게이지시작','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=true});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await force(p,'fail');await p.waitForSelector('.r2-def',{timeout:30000})}],
   ['13-게이지중','reload',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=true});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await force(p,'fail');await p.waitForSelector('.r2-def',{timeout:30000});await sleep(700);
     return {el:await p.evaluate(()=>__r2defui.state().elapsed)}}],
   ['14-방어결과','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=true});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await force(p,'fail');await p.waitForSelector('.r2-def',{timeout:30000});await sleep(300);
     await p.keyboard.press('Space');await p.waitForSelector('.r2-defres');return {tier:await p.evaluate(()=>__r2def.result)}}],
   ['15-몬스터턴','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=true});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await force(p,'fail');await p.waitForSelector('.r2-def',{timeout:30000});await p.keyboard.press('Space');await stage(p,'monster')}],
   ['16-승리','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=true;__r2battle.B.mons.forEach(m=>m.hp=1)});await p.click('button.r2-use[data-s="mage_meteor"]');await p.waitForSelector('.m2-start');await force(p,'success');await stage(p,'win')}],
   ['17-패배','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=true;__r2battle.B.player.hp=1});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await force(p,'fail');await p.waitForSelector('.r2-def',{timeout:30000});
     await p.evaluate(()=>{const S=__r2def;S.press(S.t0+1);S.onTest()});await stage(p,'lose')}],
   ['18-사냥진행','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance'];window.__r2slow=false;__r2battle.B.mons.forEach(m=>m.hp=1)});await p.click('button.r2-use[data-s="mage_meteor"]');await p.waitForSelector('.m2-start');await force(p,'success');await stage(p,'finish')}],
   ['19-숨김','kill',async p=>{await p.evaluate(()=>{window.__r2mg2pool=['mg2:stroop']});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');await sleep(1200);
     await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});await sleep(50);return {left:await p.evaluate(()=>__m2.S.left())}}]];
  const ONLY=process.env.RP?new RegExp(process.env.RP):null;   // 개발용: 일부 지점만
  for(const [name,how,act] of POINTS){if(ONLY&&!ONLY.test(name))continue;const {p,ctx,errs}=await open(b);let row={name,how};
   try{const bid=await hunt(p,{});await fillP(p);const key=await p.evaluate(()=>__r2battle.bs.key);const info=(await act(p))||{};
    let store,p2=p,ctx2=null,errs2=errs;
    if(how==='kill'){store=await dump(p);const live=await p.evaluate(()=>window.__m2&&__m2.S&&!__m2.S.result&&document.querySelector('.m2')?{left:__m2.S.left(),ph:__m2.S.phase}:null);await ctx.close();
     const r2=await reopen(b,store);p2=r2.p;ctx2=r2.ctx;errs2=r2.errs;row.liveLeft=live&&live.left}
    else{await p.reload();await p.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX);await p.evaluate(()=>{window.__r2auto=false;window.__r2slow=false;window.__r2mg2pool=['mg2:balance']});store=await dump(p)}
    const bs=bsOf(store),ch=chOf(store);row.phase=bs&&bs.B.phase;
    const hadBattle=!!bs;let rt=0;
    if(hadBattle){rt=await resume(p2);if(rt>=0)MEAS.restoreMs.push(rt);row.direct=rt<0;
     if(!row.direct){const now=await p2.evaluate(()=>{const B=__r2battle.B;return {phase:B.phase,turn:B.turn,target:B.target,hp:B.player.hp,mp:B.player.mp,mons:B.mons.map(m=>({uid:m.uid,hp:m.hp,dead:m.dead})),m2:!!document.querySelector('.m2'),gate:!!document.querySelector('.m2-pause:not([hidden]) .m2-resume:not([hidden])'),dgate:!!document.querySelector('.r2-defpause:not([hidden]) .r2-defgo:not([hidden])'),
      S:window.__m2&&document.querySelector('.m2')?{id:__m2.S.id,phase:__m2.S.phase,left:__m2.S.left(),lives:__m2.S.lives,attempts:__m2.S.attempts,score:__m2.S.score,round:__m2.S.round,added:__m2.S.added,paused:__m2.S.paused,sig:__m2.problem&&__m2.problem.sig}:null,
      def:window.__r2defui&&document.querySelector('.r2-def')?__r2defui.state():null,intro:!!document.querySelector('.m2-start')}});
     row.now=now;
     // 저장된 전투 상태와 같은가 (몬스터 HP·처치, 플레이어 HP·MP) — 결과 화면으로 간 경우는 제외
     if(!['win','lose'].includes(bs.B.phase)&&now.mons&&!(bs.cur&&bs.cur.result!=null)&&!(bs.def&&bs.def.done)){row.sameB=J(now.mons)===J(bs.B.mons.map(m=>({uid:m.uid,hp:m.hp,dead:m.dead})))&&now.hp===bs.B.player.hp&&(bs.B.phase!=='minigame'||bs.cur&&bs.cur.result!=null||now.mp===bs.B.player.mp)}
     if(bs.cur&&bs.cur.state&&now.S){const z=bs.cur.state.session;row.sameMg=now.S.id===bs.cur.state.id&&now.S.sig===bs.cur.state.sig&&now.S.phase===z.phase&&now.S.lives===z.lives&&now.S.attempts===z.attempts&&now.S.score===z.score&&now.S.round===z.round&&now.S.added===z.added&&now.S.paused&&now.gate;
      const want=z.phase==='memorize'?z.memLeft:z.deadLeft;row.leftOk=want==null?now.S.left==null||now.S.phase==='memorize':Math.abs(now.S.left-want)<=5;if(want!=null&&now.S.left!=null)MEAS.restoreLoss.push([name.slice(0,2),Math.round(want-now.S.left)]);if(row.liveLeft!=null&&want!=null){row.leftErr=Math.round(want-row.liveLeft);MEAS.leftErr.push(row.leftErr)}}
     if(bs.def&&bs.def.state&&now.def){row.sameDef=Math.abs(now.def.elapsed-bs.def.state.elapsed)<=5&&now.dgate&&now.def.paused}
     if(name.startsWith('03')){// 안내 화면 복구 = 턴 취소(MP 그대로) → 같은 스킬을 다시 고르면 같은 문제
      row.introCancel=now.phase==='player'&&now.mp===info.mp;await p2.click('button.r2-use[data-s="mage_missile"]');await p2.waitForSelector('.m2-start');row.sameSig=await p2.evaluate(()=>__m2.problem.sig)===info.sig;
}
     if(name.startsWith('09'))row.noReplay=await p2.evaluate(()=>{const L=__r2battle.B.log.filter(l=>l.t==='atk');return !window.__m2&&L.length===1&&L[0].mg==='success'});
     if(name.startsWith('14'))row.noRedefend=!now.dgate&&!now.def;
     await finishBattle(p2,'win')}}
    const a=await audit(p2,bid,{key});row.audit={n:a.ids.length,dup:a.dup,seq:a.seq,paid:a.paid.length,rec:a.rec.length,hunt:a.hunt,bkey:a.bkey};
    const kills=Object.values(a.kills).reduce((x,y)=>x+y,0);
    const lost=name.startsWith('17');
    row.ok=!a.dup&&a.seq&&!a.bkey&&(lost?a.hunt===null&&a.paid.length===0:a.paid.length===2&&kills===2&&a.rec.length===1&&a.hunt&&a.hunt.at===1)&&(row.sameB!==false)&&(row.sameMg!==false)&&(row.leftOk!==false)&&(row.sameDef!==false)&&(row.introCancel!==false)&&(row.sameSig!==false)&&(row.noReplay!==false)&&(row.noRedefend!==false);
    row.errs=errs2.filter(e=>!/favicon|404/.test(e)).slice(0,2);if(ctx2)await ctx2.close();else await ctx.close()}
   catch(e){row.ok=false;row.err=e.message.slice(0,400);try{await ctx.close()}catch(_){}}
   rows.push(row);console.log('  · '+name+' '+how+' '+(row.ok?'OK':'FAIL '+J(row).slice(0,600)))}
  const F=k=>rows.find(r=>r.name.startsWith(k))||(ONLY?{introCancel:true,sameSig:true,noReplay:true,noRedefend:true}:{});
  check((ONLY||rows.length===19)&&rows.every(r=>r.ok),'재시작 19곳(강제 종료·새로고침): 이어서 끝까지 — 판정 ID 연속·중복 없음, 처치 보상 2번·승리 회복 1번·사냥 진행 1번(패배는 사냥 끝·보상 없음), 전투 키 정리 '+J(rows.filter(r=>!r.ok).map(r=>[r.name,r.err||r.audit])));
  check(rows.filter(r=>r.sameB!==undefined).every(r=>r.sameB),'복구 직후 몬스터 HP·처치 상태·플레이어 HP·MP = 저장된 값 (몬스터 부활·HP 초기화 없음)');
  check((ONLY||rows.filter(r=>r.sameMg!==undefined).length>=6)&&rows.filter(r=>r.sameMg!==undefined).every(r=>r.sameMg&&r.leftOk),'미니게임 복구: 같은 게임·문제 서명·단계·생명·기회·점수·라운드·추가 시간, 남은 시간 = 저장값, 이어서 하기 전 멈춤 '+J(rows.filter(r=>r.sameMg===false||r.leftOk===false).map(r=>[r.name,r.now&&r.now.S])));
  check(F('03').introCancel&&F('03').sameSig,'안내 화면에서 새로고침: 턴 취소(MP 그대로) → 같은 스킬을 다시 고르면 같은 문제 (다시 굴리기 아님)');
  check(F('09').noReplay,'결과가 정해진 뒤 강제 종료: 미니게임을 다시 열지 않고 저장된 결과로 공격 1번');
  check((ONLY||rows.filter(r=>r.sameDef!==undefined).length>=1)&&rows.filter(r=>r.sameDef!==undefined).every(r=>r.sameDef),'방어 게이지 복구: 저장된 위치(경과 시간) 그대로, 이어서 방어하기 전 멈춤');
  check(F('14').noRedefend,'방어 결과가 정해진 뒤 강제 종료: 방어 게이지를 다시 주지 않음 (피해 다시 계산 없음)');
  check(rows.every(r=>!r.errs||!r.errs.length),'재시작 검사 페이지 오류 없음 '+J(rows.filter(r=>r.errs&&r.errs.length).map(r=>[r.name,r.errs])))}

 /* ================= [15종] 실제 입력 중 강제 종료 → 같은 상태 → 실제 입력으로 끝 ================= */
 if(on('games')){const GAMES=[['mg2:pattern','mage_fireball'],['mg2:balance','mage_fireball'],['mg2:longcat','mage_fireball'],['mg2:connect','mage_fireball'],['mg2:ubongo','mage_fireball'],
   ['mg2:cardmatch','mage_fireball'],['mg2:instantmemory','mage_fireball'],['mg2:colorsequence','mage_fireball'],['mg2:angle','mage_fireball'],['mg2:stacktower','mage_fireball'],['mg2:pong','mage_missile'],
   ['mg2:stroop','mage_fireball'],['mg2:anagram','mage_fireball'],['mg2:wordsearch','mage_fireball'],['mg2:oddone','mage_fireball']];
  const rows=[];
  const solver=(p,io)=>({'mg2:pattern':()=>PLAY.PZ.playPattern(p,io.pz),'mg2:balance':()=>solveBalanceResume(p,io.pz),'mg2:longcat':()=>PLAY.PZ.playLongcat(p,io.pz,'key'),'mg2:connect':()=>PLAY.PZ.playConnect(p,io.pz),'mg2:ubongo':()=>solveUbongoResume(p,io.pz),
   'mg2:cardmatch':()=>PLAY.MM.solveCards(p,io.mm),'mg2:instantmemory':()=>solveInstantResume(p,io.mm),'mg2:colorsequence':()=>solveColorResume(p,io.mm),
   'mg2:angle':()=>PLAY.PH.solveAngle(p,io.ph,'btn'),'mg2:stacktower':()=>PLAY.solveStack(p),'mg2:pong':()=>PLAY.solvePong(p),
   'mg2:stroop':()=>PLAY.LG.solveStroop(p,io.lg,false),'mg2:anagram':()=>PLAY.LG.solveAnagram(p,io.lg,false),'mg2:wordsearch':()=>PLAY.LG.solveWords(p,io.lg),'mg2:oddone':()=>PLAY.LG.solveOdd(p,io.lg)});
  const ioOf=p=>({pz:PLAY.PZ.pointer(p,null),mm:PLAY.MM.input(p,null),ph:PLAY.PH.input(p,null),lg:PLAY.LG.input(p,null)});
  const memGames=/cardmatch|instantmemory|colorsequence/;
  /* 입력 관문: 모든 입력 함수(탭·끌기·키)가 같은 횟수를 센다. 첫 입력이 끝난 뒤의 입력은 영원히 기다리게 해서 실제로 보내지 않는다 (창을 닫으면 풀이 함수도 함께 끝남) */
  function gateIo(p,io){let n=0;const hold=new Promise(()=>{});const wrap=f=>async(...a)=>{if(n>=1)return hold;n++;return f(...a)};
   const out={};for(const [k,sub] of Object.entries(io)){out[k]={};for(const m in sub)out[k][m]=typeof sub[m]==='function'?wrap(sub[m].bind(sub)):sub[m]}
   const kb=p.keyboard,press=kb.press.bind(kb),down=kb.down.bind(kb),type=kb.type.bind(kb);kb.press=wrap(press);kb.down=wrap(down);kb.type=wrap(type);return out}
  /* Phase 28.7-2 보완: 기억 3종 풀이 단계는 '첫 번째 유효한 정답 1개'만 실제로 입력한다.
     예전 방식(자동 풀이 전체를 비동기로 돌려 두고 첫 입력 체크포인트 순간을 낚아챔)은 입력 직후 저장이 한 타이머(setTimeout 0)로 묶여
     브라우저가 입력 이벤트를 타이머보다 먼저 처리하면 그 라운드의 마지막 입력 뒤(이미 다음 기억 단계)에 저장이 일어나 조건(풀이 단계)을 놓치고,
     그동안 풀이가 끝까지 가 버렸다 (CI 48550557863 1차: 순간기억력·색깔 누르기 3번 모두). 제품 저장은 늦게라도 최신 상태를 쓰므로 결함이 아니라 검사 경쟁 조건.
     돌려줌 {ok, total(남은 입력 수), progress, stored(전투 키에 저장된 진행)} — total 이 2 이상인 문제만 (한 번 입력으로 끝나지 않음) */
  const cpWait=(p,base)=>p.waitForFunction(b=>__m2.cp&&__m2.cp.count>b&&__m2.cp.why==='input',base,{timeout:15000});
  const storedView=p=>p.evaluate(()=>{const r=BP2.REC.read(localStorage);const z=r.bs&&r.bs.cur&&r.bs.cur.state;return z?{view:z.view,phase:z.session.phase,res:r.bs.cur.result||null,why:z.why}:null});
  const ONE={
   'mg2:instantmemory':async(p,io)=>{const q=await p.evaluate(()=>({lay:__m2.view.layout,next:__m2.view.next,round:__m2.S.round,rounds:__m2.S.rounds,base:__m2.cp?__m2.cp.count:0}));
    const total=q.lay.length-q.next+(q.rounds-q.round)*1;if(total<2)return {ok:false,total};
    await io.tap(`.im-cell.num[data-c="${q.lay[q.next]}"]`);await cpWait(p,q.base);const now=await p.evaluate(()=>({next:__m2.view.next,phase:__m2.S.phase,res:__m2.S.result}));const st=await storedView(p);
    return {ok:now.next===q.next+1&&now.phase==='play'&&!now.res&&st&&st.phase==='play'&&!st.res&&st.view.next===q.next+1,total,progress:now,stored:st}},
   'mg2:colorsequence':async(p,io)=>{const q=await p.evaluate(()=>({seq:__m2.view.seq,pos:__m2.view.pos,round:__m2.S.round,rounds:__m2.S.rounds,base:__m2.cp?__m2.cp.count:0}));
    const total=q.seq.length-q.pos+(q.rounds-q.round)*1;if(total<2)return {ok:false,total};
    await io.tap(`.cs-btn[data-k="${q.seq[q.pos]}"]`);await cpWait(p,q.base);const now=await p.evaluate(()=>({pos:__m2.view.pos,phase:__m2.S.phase,res:__m2.S.result}));const st=await storedView(p);
    return {ok:now.pos===q.pos+1&&now.phase==='play'&&!now.res&&st&&st.phase==='play'&&!st.res&&st.view.pos===q.pos+1,total,progress:now,stored:st}},
   'mg2:cardmatch':async(p,io)=>{const q=await p.evaluate(()=>({deck:__m2.problem.q.deck,matched:__m2.view.matched,base:__m2.cp?__m2.cp.count:0}));const by={};q.deck.forEach((k,i)=>{if(!q.matched.includes(i))(by[k]=by[k]||[]).push(i)});
    const pairs=Object.values(by).filter(x=>x.length===2);if(pairs.length<2)return {ok:false,total:pairs.length};const [a,b]=pairs[0];
    await io.tap(`.cm-card[data-i="${a}"]`);await io.tap(`.cm-card[data-i="${b}"]`);await p.waitForFunction(([a,b])=>__m2.view.matched.includes(a)&&__m2.view.matched.includes(b),[a,b],{timeout:8000});
    /* 두 번째 카드 입력 뒤의 입력 저장: 전투 키에 그 짝이 맞춘 것으로 저장될 때까지 (추가 입력 없음) */
    await p.waitForFunction(([a,b])=>{const r=BP2.REC.read(localStorage);const z=r.bs&&r.bs.cur&&r.bs.cur.state;return !!(z&&z.view&&z.view.matched&&z.view.matched.includes(a)&&z.view.matched.includes(b))},[a,b],{timeout:15000}).catch(()=>{});
    const st=await storedView(p);const now=await p.evaluate(()=>({matched:__m2.view.matched,phase:__m2.S.phase,res:__m2.S.result}));
    return {ok:now.phase==='play'&&!now.res&&st&&st.phase==='play'&&!st.res&&st.view.matched.includes(a)&&st.view.matched.includes(b)&&now.matched.length===2,total:pairs.length,progress:now,stored:st}}};
  const variants=[];for(const g of GAMES){variants.push([g[0],g[1],'play']);if(memGames.test(g[0]))variants.push([g[0],g[1],'mem'])}
  const GONLY=process.env.GM?new RegExp(process.env.GM):null;   // 개발용: 일부 게임만
  const tries={};   // 풀이가 강제 종료 시점보다 먼저 끝나 버린 경우(검사 불가 타이밍)만 같은 조건으로 2번까지 다시 한다 — 실패한 복구는 다시 하지 않음
  for(let vi=0;vi<variants.length;vi++){const [id,skill,at]=variants[vi];if(GONLY&&!GONLY.test(id))continue;const {p,ctx,errs}=await open(b);const row={id,at};
   try{const bid=await hunt(p,{pool:[id]});await fillP(p);await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>{m.hp=m.maxHp=999})});
    const mp0=await p.evaluate(()=>__r2battle.B.player.mp);
    await p.click(`button.r2-use[data-s="${skill}"]`);await p.waitForSelector('.m2-start');await p.click('.m2-start');
    await p.waitForFunction(()=>window.__m2&&['memorize','play'].includes(__m2.S.phase)&&__m2.view!==undefined,null,{timeout:15000});
    if(at==='mem'){await p.waitForFunction(()=>__m2.S.phase==='memorize');await sleep(600)}
    else if(ONE[id]){// 기억 3종 풀이 단계: 첫 번째 유효한 정답 1개만 실제 입력 → 그 입력의 저장 반영 확인 → 추가 입력 없이 강제 종료 (자동 풀이를 돌려 두지 않음)
     await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:30000});
     const io=ioOf(p);row.one=await ONE[id](p,io.mm);
     if(!row.one.ok)row.err='한 번 입력으로 끝나는 문제가 아님을 확인하지 못함 '+J(row.one)}
    else{if(memGames.test(id))await p.waitForFunction(()=>__m2.S.phase==='play',null,{timeout:30000});
     // 실제 입력 풀이를 시작해 두고 도중에 강제 종료 (풀이는 옛 창에서 계속돼도 저장소 복사본과 상관없음)
     // 움직이지 않는 게임은 첫 실제 입력의 체크포인트가 저장된 바로 그 순간 저장소를 페이지 안에서 복사해 둔다 (느린 CI 에서도 풀이가 먼저 끝나 버리지 않게: 그 순간이 강제 종료 시점)
     await p.evaluate(()=>{window.__cpBase=__m2.cp?__m2.cp.count:0;window.__m2cpHook=cp=>{if(window.__snapIn||cp.why!=='input'||cp.count<=window.__cpBase||__m2.S.phase!=='play')return;
      const o={};for(let i=0;i<localStorage.length;i++){const kk=localStorage.key(i);o[kk]=localStorage.getItem(kk)}window.__snapIn={store:o,live:{left:__m2.S.left(),phase:__m2.S.phase,res:__m2.S.result,cp:Object.assign({},cp)}}}});
     /* Phase 28.7-2 보완: 움직이지 않는 게임은 풀이 함수를 '첫 실제 입력 1번'에서 멈춘다 (gate). 그 뒤 입력은 보내지 않는다 → 풀이가 강제 종료 시점보다 먼저 끝나는 경쟁이 없다.
        물리 3종은 움직이는 중을 보기 위해 예전처럼 계속 조작한다 */
     const phys=/pong|stacktower|angle/.test(id),io=phys?ioOf(p):gateIo(p,ioOf(p));row.gated=!phys;const run=solver(p,io)[id]().catch(()=>{});
     // 첫 실제 입력이 저장된 직후 (빠른 풀이도 끝나기 전에). 물리 게임은 움직이는 중 (공·블록·포탄)
     const waitMs={'mg2:pong':2600,'mg2:stacktower':1500,'mg2:angle':250}[id]||0;
     await p.waitForFunction(phys=>{const S=__m2.S;if(!phys)return !!window.__snapIn||S.phase==='done'||!!S.result;return S.phase!=='play'||(__m2.cp&&__m2.cp.why==='input'&&__m2.cp.count>(window.__cpBase||0))},/pong|stacktower|angle/.test(id),{timeout:15000,polling:'raf'}).catch(()=>{});   /* 움직이지 않는 게임: 첫 실제 입력 저장 순간의 복사가 생길 때까지 (잠깐 다른 단계로 바뀌어도 기다림) */if(waitMs)await sleep(waitMs)}
    const PHYS=/pong|stacktower|angle/.test(id),snap=at==='play'&&!PHYS&&!ONE[id]?await p.evaluate(()=>window.__snapIn||null):null;
    const live=snap?snap.live:await p.evaluate(()=>({left:__m2.S.left(),phase:__m2.S.phase,res:__m2.S.result,cp:__m2.cp}));const store=snap?snap.store:await dump(p);
    MEAS.cp[id]=live.cp;await ctx.close();
    const bs=bsOf(store);row.storedPhase=bs&&bs.B.phase;row.liveRes=live.res;row.snap=!!snap;
    if(!bs||!bs.cur||!bs.cur.state){row.skip='저장 시점에 이미 결과: '+(bs&&bs.cur&&bs.cur.result);}
    const r2=await reopen(b,store);const p2=r2.p;row.rt=await resume(p2);MEAS.restoreMs.push(row.rt);
    if(bs&&bs.cur&&bs.cur.state){const z=bs.cur.state,zs=z.session;
     const now=await p2.evaluate(()=>({id:__m2.S.id,sig:__m2.problem.sig,phase:__m2.S.phase,left:__m2.S.left(),lives:__m2.S.lives,attempts:__m2.S.attempts,score:__m2.S.score,round:__m2.S.round,correct:__m2.S.correct,wrong:__m2.S.wrong,paused:__m2.S.paused,gate:__m2.gate.on,view:__m2.snapshot().view,mp:__r2battle.B.player.mp}));
     const want=zs.phase==='memorize'?zs.memLeft:zs.deadLeft;
     row.same=now.id===id&&now.sig===z.sig&&now.phase===zs.phase&&now.lives===zs.lives&&now.attempts===zs.attempts&&now.score===zs.score&&now.round===zs.round&&now.correct===zs.correct&&now.wrong===zs.wrong;
     row.left=want==null?now.left==null||now.phase==='memorize':Math.abs(now.left-want)<=5;if(want!=null&&now.left!=null)MEAS.restoreLoss.push([id.slice(4)+(at==='mem'?'·기억':''),Math.round(want-now.left)]);row.gate=now.paused&&now.gate;
     const nv=x=>JSON.parse(J(x),(k,v)=>typeof v==='number'?Math.round(v*100)/100:v);row.view=J(nv(now.view))===J(nv(z.view));if(!row.view)row.viewDiff=[J(now.view).slice(0,200),J(z.view).slice(0,200)];
     row.mpKept=now.mp===bs.B.player.mp;if(live.left!=null&&want!=null){row.leftErr=Math.round(want-live.left);MEAS.leftErr.push(row.leftErr)}
     MEAS.size[id]=Math.max(MEAS.size[id]||0,store[BKEY].length);
     // 이어서 하기 (실제 클릭) → 실제 입력으로 끝
     await p2.click('.m2-resume');row.resumed=await p2.evaluate(()=>!__m2.S.paused);
     if(now.phase==='memorize'&&id==='mg2:colorsequence'){await p2.evaluate(()=>{__m2.vlog=[]})}
     const io2=ioOf(p2);await p2.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.result,null,{timeout:30000}).catch(()=>{});
     if(id==='mg2:colorsequence'&&now.phase==='memorize'){const lights=await p2.evaluate(()=>(__m2.vlog||[]).filter(x=>x.t==='on'&&!x.resumed).length);const total=await p2.evaluate(()=>__m2.view.seq.length);const before=(z.view&&0)||0;row.lights={after:lights,total}}
     try{await solver(p2,io2)[id]()}catch(e){row.solveErr=e.message.slice(0,80)}
     await p2.waitForFunction(()=>__m2.S.result,null,{timeout:240000}).catch(()=>{});row.res=await p2.evaluate(()=>__m2.S.result);
     await p2.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000}).catch(()=>{});
     await p2.waitForFunction(()=>{const B=__r2battle.B;return B.phase!=='minigame'},null,{timeout:20000}).catch(()=>{});
     const after=await p2.evaluate(([bid])=>{const d=BP2.STORE.load(localStorage);return {ids:d.jd&&d.jd.b===bid?d.jd.ids:[],mp:d.mp,log:__r2battle.B.log.filter(l=>l.t==='atk').length}},[bid]);
     const cost=await p2.evaluate(s=>BP2.MANA.cost(BP2.DATA.SKILL[s],BP2.RULES.cfg()),skill);
     row.once=after.ids.filter(x=>x===`${bid}:a1`).length===1&&after.log===1&&(row.res==='success'?mp0-after.mp===cost:true);row.mp=[mp0,after.mp,cost]}
    row.errs=r2.errs.filter(e=>!/favicon|404/.test(e)).slice(0,2);await r2.ctx.close()}
   catch(e){row.err=e.message.slice(0,200);try{await ctx.close()}catch(_){}}
   row.ok=!row.err&&!row.skip&&row.same&&row.left&&row.gate&&row.view&&row.mpKept&&row.resumed&&row.res==='success'&&row.once&&(!row.errs||!row.errs.length);
   const tk=id+at;if(row.skip&&!row.err&&!(at==='play'&&ONE[id])&&(tries[tk]=(tries[tk]||0)+1)<=2){console.log('  · '+id.slice(4)+' '+at+' 다시 (종료 전에 이미 끝남)');variants.splice(vi+1,0,[id,skill,at]);continue}
   rows.push(row);console.log('  · '+id.slice(4)+' '+at+' '+(row.ok?'OK':'FAIL '+J(row).slice(0,700)))}
  const R=k=>rows.filter(r=>r[k]===false||r[k]===undefined);
  check((GONLY||rows.length===18)&&rows.every(r=>r.same&&r.gate),'15종(+기억 3종은 기억 단계도) 강제 종료 → 같은 게임·같은 문제 서명·단계·생명·기회·점수·라운드, 이어서 하기 전 멈춤 '+J(R('same').map(r=>[r.id,r.at,r.err||r.skip])));
  check(rows.every(r=>r.view),'게임별 진행(고른 답·놓은 블록·그린 선·찾은 낱말·공/블록/포탄 위치 …) = 저장값 '+J(rows.filter(r=>!r.view).map(r=>[r.id,r.viewDiff])));
  check(rows.every(r=>r.left),'남은 시간(풀이·기억) = 저장된 남은 시간 (꺼져 있던 시간은 흐르지 않음)');
  check(rows.every(r=>r.mpKept),'미니게임 복구 때 MP 차감 없음 (결과 전)');
  check(rows.every(r=>r.resumed&&r.res==='success'),'이어서 하기(실제 클릭) → 실제 입력으로 끝까지 풀이 성공 '+J(rows.filter(r=>r.res!=='success').map(r=>[r.id,r.at,r.res,r.solveErr])));
  check(rows.every(r=>r.once),'결과 1번 전달: 공격 판정 1번·판정 ID 1번·MP 1번 차감 '+J(rows.filter(r=>!r.once).map(r=>[r.id,r.at,r.mp])));
  const cs=rows.find(r=>r.id==='mg2:colorsequence'&&r.at==='mem');if(!GONLY||GONLY.test('mg2:colorsequence'))check(cs&&cs.lights&&cs.lights.after<cs.lights.total,'색깔 누르기 기억 단계 복구: 이미 켠 단계는 다시 보여 주지 않음 '+J(cs&&cs.lights));
  check(rows.filter(r=>r.at==='play'&&!/pong|stacktower|angle/.test(r.id)).every(r=>r.snap||(r.one&&r.one.ok)),'움직이지 않는 게임: 풀이 시작 뒤 첫 실제 입력이 저장된 순간을 강제 종료 시점으로 사용 (기억 3종은 첫 정답 1개만 입력하고 저장 확인 뒤 종료) '+J(rows.filter(r=>r.at==='play'&&!/pong|stacktower|angle/.test(r.id)&&!r.snap&&!(r.one&&r.one.ok)).map(r=>[r.id,r.one])));
  if(!GONLY||GONLY.test('instantmemory|colorsequence|cardmatch'))check(rows.filter(r=>r.at==='play'&&ONE[r.id]).every(r=>r.one&&r.one.ok&&r.one.total>=2&&!r.skip),'기억 3종 풀이: 남은 입력 2개 이상인 문제에서 첫 정답 1개만 입력 → 진행·저장 반영 확인, 재시도 없이 한 번에 '+J(rows.filter(r=>r.at==='play'&&ONE[r.id]).map(r=>[r.id,r.one&&r.one.total,r.one&&r.one.ok,r.skip||''])));
  check(rows.every(r=>!r.errs||!r.errs.length),'15종 복구 페이지 오류 없음 '+J(rows.filter(r=>r.errs&&r.errs.length).map(r=>[r.id,r.errs])))}

 /* ================= [색깔 누르기 점등 시간] 기억 단계 강제 종료 → 켜져 있던 불의 남은 시간·다음 불까지 시간 ================= */
 if(on('colorlight')){const rows=[];
  for(const killAt of [350,900,1500]){const {p,ctx}=await open(b);const row={killAt};
   try{await hunt(p,{pool:['mg2:colorsequence']});await fillP(p);await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>{m.hp=m.maxHp=999})});
    await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');
    await p.waitForFunction(()=>__m2.S.phase==='memorize',null,{timeout:15000});await sleep(killAt);
    const store=await dump(p);await ctx.close();const r2=await reopen(b,store);const p2=r2.p;await resume(p2);
    await p2.waitForSelector('.m2-pause:not([hidden]) .m2-resume:not([hidden])',{timeout:15000});
    // 멈춘 채(이어서 하기 전) 남은 시간 = 저장값. 누르는 순간을 기준으로 소등·점등 예정 시각을 계산
    const exp=await p2.evaluate(()=>{const S=__m2.S,q=__m2.problem.q,sc=S.memMsConfig>0?S.memMs/S.memMsConfig:1,left=S.left(),from=S.memMs-left,seq=__m2.view.seq;
     const sch=BP2.MG2M.csSchedule(q,seq.length).map((x,i)=>({i,on:Math.round(x.at*sc)-from,off:Math.round((x.at+x.on)*sc)-from}));
     __m2.vlog=[];window.__t0=Date.now();document.querySelector('.m2-resume').click();return {left,from,memMs:S.memMs,sch:sch.filter(x=>x.off>0),lit0:__m2.view.lit}});
    await p2.waitForFunction(()=>__m2.S.phase!=='memorize',null,{timeout:20000});
    const log=await p2.evaluate(()=>(__m2.vlog||[]).filter(x=>x.t==='on'||x.t==='off'||x.t==='phase').map(x=>({t:x.t,i:x.i,resumed:!!x.resumed,d:x.at-window.__t0})));
    // 켜져 있던 불(on<=0<off): 이어서 하기 직후 켜진 상태, 남은 시간 뒤 소등. 그 뒤 불: 예정 시각에 점등·소등
    const errs=[];for(const x of exp.sch){const on=log.find(l=>l.t==='on'&&l.i===x.i),off=log.find(l=>l.t==='off'&&l.i===x.i);
     if(x.on>0){if(!on||on.resumed)errs.push(['on-missing',x.i]);else errs.push(['on',x.i,on.d-x.on])}
     if(!off)errs.push(['off-missing',x.i]);else errs.push(['off',x.i,off.d-x.off])}
    const gone=log.filter(l=>l.t==='on'&&!exp.sch.some(x=>x.i===l.i));   // 이미 지난 불을 다시 켬
    row.partial=exp.sch.some(x=>x.on<=0);row.diffs=errs.filter(e=>typeof e[2]==='number').map(e=>e[2]);row.missing=errs.filter(e=>typeof e[2]!=='number');row.replayed=gone.length;
    row.phaseEnd=(log.find(l=>l.t==='phase')||{}).d;row.memLeft=exp.left;
    row.ok=!row.missing.length&&!row.replayed&&row.diffs.every(d=>d>=-5&&d<=60)&&row.phaseEnd-exp.left>=-5&&row.phaseEnd-exp.left<=115;/* 기억→풀이 전환은 세션 확인 주기(100ms)마다 — 복구와 무관한 기존 주기 */await r2.ctx.close()}
   catch(e){row.err=e.message.slice(0,200);try{await ctx.close()}catch(_){}}
   rows.push(row);console.log('  · 색깔 점등 '+killAt+'ms '+(row.ok?'OK':'FAIL')+' '+J(row).slice(0,400))}
  check(rows.every(r=>r.ok),'색깔 누르기 기억 단계 복구: 켜져 있던 불은 남은 시간만큼 더 켜진 뒤 꺼지고, 다음 불은 저장된 시각표대로 켜지고 꺼짐 (오차 −5~+60ms), 지난 불 다시 켜지 않음, 기억 단계 끝 = 저장된 남은 시간 (+확인 주기 100ms) '+J(rows.map(r=>[r.killAt,r.partial,r.diffs&&Math.max(...r.diffs.map(Math.abs)),r.err||''])));
  MEAS.colorLight=rows.map(r=>({killAt:r.killAt,maxDiff:r.diffs&&r.diffs.length?Math.max(...r.diffs.map(Math.abs)):null,partial:r.partial}))}

 /* ================= [장애 주입] 저장 예외 ================= */
 if(on('fault')){const {p,ctx,errs}=await open(b);const bid=await hunt(p,{pool:['mg2:balance']});await fillP(p);
  const g0=await p.evaluate(k=>localStorage.getItem(k),KEY);
  await p.evaluate(()=>{const real=Storage.prototype.setItem;window.__fault={n:0,on:true};Storage.prototype.setItem=function(k,v){if(window.__fault.on&&(k==='brainpark-rpg2-battle-v1'||k==='brainpark-rpg2-v1')&&/"pend"\s*:\s*\{/.test(v)){window.__fault.n++;const e=new Error('quota');e.name='QuotaExceededError';throw e}return real.call(this,k,v)}});
  await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await force(p,'success');
  await p.waitForSelector('.r2-savefail:not([hidden])',{timeout:15000});const s1=await p.evaluate(([k,bk])=>({g:localStorage.getItem(k),b:JSON.parse(localStorage.getItem(bk)),turn:__r2battle.B.turn,stage:__r2battle.stage,btn:!!document.querySelector('button.r2-use:not([disabled])')}),[KEY,BKEY]);
  const noHist=x=>{const o=JSON.parse(x);delete o.hist;return J(o)};   // 출제 기록(hist)은 문제를 고를 때 저장되는 기존 규칙이라 판정과 무관
  check(noHist(s1.g)===noHist(g0)&&!s1.b.pend&&s1.stage==='minigame'&&!s1.btn,'판정 저장 실패: 저장하지 못했어요 멈춤 — 캐릭터 저장 그대로, 공격 연출·다음 단계 없음');
  await p.click('#r2retry');await sleep(200);check(await p.evaluate(()=>!document.querySelector('.r2-savefail').hidden),'실패가 계속되면 다시 시도해도 멈춘 채 (성공으로 치지 않음)');
  await p.evaluate(()=>{window.__fault.on=false});await p.click('#r2retry');await p.waitForFunction(()=>document.querySelector('.r2-savefail').hidden);
  await finishBattle(p,'win');const a=await audit(p,bid,{key:await p.evaluate(()=>BP2.STORE.load(localStorage).hunt.id+':0')});
  check(!a.dup&&a.seq&&a.paid.length===2&&a.rec.length===1,'다시 시도 → 판정 1번만 반영, 끝까지 중복 없음 '+J(a));
  check(!errs.filter(e=>!/favicon|404/.test(e)).length,'장애 주입 페이지 오류 없음 '+errs.slice(0,2).join('|'));await ctx.close()}

 /* ================= [백업] ================= */
 if(on('backup')){const {p,ctx}=await open(b);await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.waitForSelector('.r2-king');
  const good=await p.evaluate(k=>localStorage.getItem(k),KEY);check(await p.evaluate(([k,bk])=>{const b=JSON.parse(localStorage.getItem(bk));return b.data===localStorage.getItem(k)},[KEY,BACK]),'정상 백업 = 본 저장');
  await p.evaluate(k=>localStorage.setItem(k,'{"v":1,"cls":'),KEY);await p.reload();await p.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX);await p.evaluate(()=>BPX.go(BP2.UI.enter));await p.waitForSelector('.r2-king');
  const r1=await p.evaluate(k=>({note:!!document.querySelector('.r2-restored'),main:localStorage.getItem(k),corrupt:localStorage.getItem('brainpark-rpg2-corrupt-v1')}),KEY);
  check(r1.note&&r1.main===good&&JSON.parse(r1.corrupt).raw==='{"v":1,"cls":','본 저장 손상 → 백업으로 되살림 + 안내, 손상 원본 보존');
  await p.evaluate(([k,bk])=>{localStorage.setItem(k,'garbage');localStorage.setItem(bk,'garbage2')},[KEY,BACK]);await p.reload();await p.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX);
  await p.evaluate(()=>BPX.go(BP2.UI.enter));await p.waitForSelector('.r2-broken');
  for(const f of ['kingdom','worldMap','forest','basicHunt','classPick','skillPick']){await p.evaluate(f=>BPX.go(BP2.UI[f]),f);await sleep(150)}
  const r2=await p.evaluate(([k,bk])=>({m:localStorage.getItem(k),b:localStorage.getItem(bk),broken:!!document.querySelector('.r2-broken')}),[KEY,BACK]);
  check(r2.m==='garbage'&&r2.b==='garbage2'&&r2.broken,'본 저장·백업 모두 손상 → 손상 안내, 여러 화면을 열어도 자동 초기화·저장 없음 (원본 그대로)');await ctx.close()}

 /* ================= [다중 탭] ================= */
 if(on('tabs')){const {p,ctx,errs}=await open(b);const bid=await hunt(p,{pool:['mg2:balance']});const p2=await ctx.newPage();await p2.goto(url(HASH));await p2.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX);
  await p2.evaluate(()=>BPX.go(BP2.UI.kingdom));await p2.waitForSelector('#r2bres');check(true,'두 번째 창: 진행 중인 전투 안내');
  const seq0=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).seq,BKEY);
  // Phase 27.7 보완: 이어하기 안내 화면부터 잠금을 확인한다 (잠금 없이 다른 창의 전투를 반영·정리하지 않음) — 전에는 전투 화면에서 거부했음
  const g0=await p.evaluate(k=>localStorage.getItem(k),KEY);
  await p2.click('#r2bres');await p2.waitForFunction(()=>window.__r2resume&&__r2resume.why==='locked',null,{timeout:15000});
  const s1=await p2.evaluate(([k,gk])=>({seq:JSON.parse(localStorage.getItem(k)).seq,msg:document.querySelector('.r2-bres p').textContent,go:!!document.querySelector('#r2bgo'),g:localStorage.getItem(gk)}),[BKEY,KEY]);
  check(s1.seq===seq0&&/다른 창/.test(s1.msg)&&!s1.go&&s1.g===g0,'같은 전투를 두 번째 창에서: 이어하기 안내에서 잠금 거부 → 안내만, 전투 키·캐릭터 저장 그대로 (반영·정리 없음) '+J({seq:s1.seq,seq0,msg:s1.msg,go:s1.go}));
  // 진행 중 전투가 있는데 두 번째 창에서 새 사냥·직업 변경: 잠금 거부 → 사냥·직업·전투 키 그대로
  const h0=await p.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));return {hid:d.hunt.id,cls:d.cls}},KEY);
  await p2.evaluate(()=>{window.__r2lockDenied=0;BP2.UI.startHunt('basic')});await p2.waitForFunction(()=>window.__r2lockDenied>=1,null,{timeout:10000});
  const h1=await p2.evaluate(([k,bk])=>{const d=JSON.parse(localStorage.getItem(k));return {hid:d.hunt&&d.hunt.id,cls:d.cls,seq:JSON.parse(localStorage.getItem(bk)).seq}},[KEY,BKEY]);
  check(h1.hid===h0.hid&&h1.cls===h0.cls&&h1.seq===seq0,'두 번째 창의 새 사냥: 잠금 거부 → 사냥·직업·전투 키 그대로 '+J({h0,h1}));
  // 주인이 바뀐 경우 (예: 잠금이 없는 브라우저에서 다른 창이 가져감): 옛 창은 storage 이벤트로 멈추고 더 쓰지 않음
  await p2.evaluate(k=>{const REC=BP2.REC,r=REC.read(localStorage);r.bs._takeover=true;REC.write(localStorage,r.bs,'tabOTHER')},BKEY);
  await p.waitForFunction(()=>__r2battle.stale===true,null,{timeout:10000});const seq1=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).seq,BKEY);
  const g1=await p.evaluate(k=>localStorage.getItem(k),KEY);await p.evaluate(()=>{const b=document.querySelector('button.r2-use');if(b)b.click()});await sleep(300);
  const after=await p.evaluate(([k,bk])=>({seq:JSON.parse(localStorage.getItem(bk)).seq,g:localStorage.getItem(k),panel:!document.querySelector('.r2-savefail').hidden,m2:!!document.querySelector('.m2')}),[KEY,BKEY]);
  check(after.seq===seq1&&after.g===g1&&after.panel&&!after.m2,'주인이 바뀐 옛 창: 멈춤 안내, 스킬·저장 없음 (같은 판정을 두 창에서 반영하지 않음)');
  await p.close();await sleep(300);
  // 옛 창을 닫은 뒤에는 두 번째 창에서 이어 할 수 있음 (잠금 해제)
  await p2.evaluate(()=>{window.__r2lockFail=false;BPX.go(BP2.UI.basicHunt)});await p2.waitForSelector('#r2bgo');await p2.click('#r2bgo');
  await p2.waitForSelector('button.r2-use:not([disabled])',{timeout:20000});check(await p2.evaluate(k=>JSON.parse(localStorage.getItem(k)).owner!=='tabOTHER',BKEY),'옛 창을 닫으면 다른 창에서 이어하기 (주인 넘겨받기)');
  await ctx.close()}

 /* ================= [다중 탭 2] 두 창이 동시에 '전투 이어하기' ================= */
 if(on('tabs2')){const {p,ctx}=await open(b);await hunt(p,{pool:['mg2:balance']});const store=await dump(p);await ctx.close();
  // 앱이 꺼진 뒤 같은 브라우저(같은 잠금 범위)의 두 창에서 동시에 이어 하기
  const r=await reopen(b,store);const pA=r.p,pB=await r.ctx.newPage();await pB.goto(url(HASH));await pB.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX);
  await pB.evaluate(()=>{window.__r2auto=false;window.__r2mg2pool=['mg2:balance']});
  for(const q of [pA,pB]){await q.evaluate(()=>BPX.go(BP2.UI.basicHunt));await q.waitForSelector('#r2bgo',{timeout:15000})}
  const seq0=await pA.evaluate(k=>JSON.parse(localStorage.getItem(k)).seq,BKEY);
  await Promise.all([pA.evaluate(()=>document.querySelector('#r2bgo').click()),pB.evaluate(()=>document.querySelector('#r2bgo').click())]);
  const st=q=>q.evaluate(()=>({use:!!document.querySelector('button.r2-use:not([disabled])'),fail:window.__r2lockFail===true,stale:!!(window.__r2battle&&__r2battle.stale)}));
  await sleep(2500);const sA=await st(pA),sB=await st(pB);const playing=[sA,sB].filter(x=>x.use&&!x.stale).length,stopped=[sA,sB].filter(x=>x.fail||x.stale).length;
  const k1=await pA.evaluate(k=>JSON.parse(localStorage.getItem(k)),BKEY);
  check(playing===1&&stopped===1&&k1.seq===seq0+1,'두 창이 동시에 이어하기: 한 창만 전투(잠금), 다른 창은 다른 창에서 전투 중 안내, 전투 키 쓰기 1번 '+J({sA,sB,seq0,seq:k1.seq}));
  // 이긴 창에서 끝까지: 판정 중복 없음
  const win=sA.use&&!sA.stale?pA:pB;const res=await finishBattle(win,'win');const a=await audit(win,k1.battleId,{key:k1.key});
  check(res!=='savefail'&&!a.dup,'동시에 이어하기 뒤 끝까지: 판정 ID 중복 없음 '+J({res,dup:a.dup}));
  await r.ctx.close()}

 /* ================= [등급 바꾸기] 안내에서 꺼짐 → 다른 등급 스킬 → 다시 원래 등급: 같은 문제 ================= */
 if(on('tier')){const {p,ctx}=await open(b);await hunt(p,{pool:['mg2:balance','mg2:pattern','mg2:stroop']});
  const sigOf=q=>q.evaluate(()=>({game:__m2.S.id,sig:__m2.problem.sig}));
  const pick=async(q,sid)=>{await q.click(`button.r2-use[data-s="${sid}"]`);await q.waitForSelector('.m2-start',{timeout:15000});return sigOf(q)};
  const cycle=async(q,sid)=>{const s1=await pick(q,sid);const st=await dump(q);return {s1,st}};
  let cur=p,cx=ctx;const seen=[];
  for(const sid of ['mage_fireball','mage_missile','mage_fireball','mage_missile','mage_fireball']){
   const {s1,st}=await cycle(cur,sid);seen.push([sid,s1.game,s1.sig]);await cx.close();const r=await reopen(b,st);cur=r.p;cx=r.ctx;
   await cur.evaluate(()=>{window.__r2mg2pool=['mg2:balance','mg2:pattern','mg2:stroop']});const rt=await resume(cur);if(rt<0)break}
  const mp=await cur.evaluate(()=>__r2battle.B.player.mp);await cx.close();
  const A=seen.filter(x=>x[0]==='mage_fireball'),Bm=seen.filter(x=>x[0]==='mage_missile');
  check(seen.length===5&&A.every(x=>x[1]===A[0][1]&&x[2]===A[0][2])&&Bm.every(x=>x[1]===Bm[0][1]&&x[2]===Bm[0][2])&&A[0][1]===Bm[0][1],
   '안내에서 꺼짐을 반복하며 스킬 등급을 오가도: 같은 게임, 등급마다 처음 받은 문제 그대로 (다시 굴리기 불가) '+J(seen.map(x=>[x[0].slice(5),x[1].slice(4),String(x[2]).slice(0,16)])))}

 /* ================= [오래된 전투] 직업·사냥이 바뀐 뒤 남은 전투 기록 ================= */
 if(on('stale')){const rows=[];
  for(const kind of ['hunt','cls']){const {p,ctx}=await open(b);await hunt(p,{pool:['mg2:balance']});
   // 공격 판정 1번까지 진행 (pend 가 남게 저장 직후 강제 종료) — 판정에는 MP 차감·피해가 있다
   await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2-start');await force(p,'success');await p.waitForFunction(()=>__r2battle.bs.done.length>=1||__r2battle.bs.pend,null,{timeout:15000});
   const store=await dump(p);await ctx.close();const bs=bsOf(store);
   // 판정이 캐릭터에 반영되기 전 상태로 되돌리고(백업이 늦은 경우 흉내), 그 사이 다른 경로로 사냥·직업이 바뀐 캐릭터를 만든다
   const G=chOf(store);G.jd=null;if(kind==='hunt'){G.hunt=Object.assign({},G.hunt,{id:'hOTHER',at:0})}else{G.cls='archer';G.hunt=null;G.owned=['archer_shot'];G.skills=['archer_shot']}
   store[KEY]=JSON.stringify(G);store[BACK]=JSON.stringify({v:1,at:Date.now(),sum:hashS(store[KEY]),data:store[KEY]});
   const r2=await reopen(b,store);const p2=r2.p;await p2.evaluate(()=>BPX.go(BP2.UI.battleResume));await p2.waitForFunction(()=>window.__r2resume&&__r2resume.why!=='locked',null,{timeout:15000});await sleep(300);
   const out=await p2.evaluate(([k,bk])=>({g:localStorage.getItem(k),bk:localStorage.getItem(bk),res:window.__r2resume,go:!!document.querySelector('#r2bgo')}),[KEY,BKEY]);
   const g2=JSON.parse(out.g),same=['hp','mp','gold','exp','cls'].every(f=>J(g2[f])===J(G[f]))&&J(g2.paid)===J(G.paid)&&J(g2.hunt)===J(G.hunt);
   rows.push({kind,same,cleared:out.bk==null,skip:out.res&&out.res.skip,go:out.go,reconciled:out.res&&out.res.reconciled,entries:bs.done.length+(bs.pend?1:0)});await r2.ctx.close()}
  check(rows.every(r=>r.entries>=1&&r.same&&r.skip&&!r.reconciled&&r.cleared&&!r.go),'다른 사냥·다른 직업이 된 뒤 남은 전투: 판정을 반영하지 않음 (HP·MP·골드·경험치·지급 키·사냥 그대로), 이어하기 없이 정리 '+J(rows))}

 /* ================= [측정] 최고 난이도 프레임·체크포인트 비용 ================= */
 if(on('frames')){for(const id of ['mg2:pong','mg2:stacktower']){const {p,ctx}=await open(b);await hunt(p,{pool:[id]});await fillP(p);await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>{m.hp=m.maxHp=999})});
   await p.click('button.r2-use[data-s="mage_meteor"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');
   const fr=await p.evaluate(()=>new Promise(ok=>{const t=[];let last=performance.now();const f=ts=>{t.push(ts-last);last=ts;if(t.length<240)requestAnimationFrame(f);else ok(t)};requestAnimationFrame(f)}));
   const cp=await p.evaluate(()=>__m2.cp);const sz=await p.evaluate(k=>localStorage.getItem(k).length,BKEY);
   MEAS.frames[id]={n:fr.length,avg:+(fr.reduce((a,x)=>a+x,0)/fr.length).toFixed(2),max:+Math.max(...fr).toFixed(1),over34:fr.filter(x=>x>34).length,cp};MEAS.size[id+'@ult']=sz;await ctx.close()}
  check(Object.values(MEAS.frames).every(f=>f.over34<=f.n*0.05),'최고 등급(필살기) 물리 게임: 저장 체크포인트가 켜진 채 프레임 지연(34ms 초과) 5% 이하 '+J(MEAS.frames))}

 /* ================= [폭] PC·320·360·390·430 (터치 에뮬레이션) ================= */
 if(on('widths')){const sizes=[[1000,1000,false],[320,640,true],[360,740,true],[390,844,true],[430,932,true]];const rows=[];
  for(const [w,h,touch] of sizes){const {p,ctx}=await open(b,{viewport:{width:w,height:h},ctx:touch?{hasTouch:true,isMobile:true,deviceScaleFactor:2}:{}});
   await hunt(p,{pool:['mg2:wordsearch']});await fillP(p);await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2-start');await p.click('.m2-start');await p.waitForFunction(()=>__m2.S.phase==='play');await sleep(600);
   const store=await dump(p);await ctx.close();const r2=await reopen(b,store,{viewport:{width:w,height:h},ctx:touch?{hasTouch:true,isMobile:true,deviceScaleFactor:2}:{}});const p2=r2.p;
   await p2.evaluate(()=>BPX.go(BP2.UI.basicHunt));await p2.waitForSelector('#r2bgo');const fit1=await p2.evaluate(()=>{const r=document.getElementById('r2bgo').getBoundingClientRect();return r.right<=innerWidth+1&&r.left>=-1&&document.documentElement.scrollWidth<=innerWidth+1});
   if(touch)await p2.tap('#r2bgo');else await p2.click('#r2bgo');await p2.waitForSelector('.m2-pause:not([hidden]) .m2-resume:not([hidden])',{timeout:20000});
   const fit2=await p2.evaluate(()=>{const r=document.querySelector('.m2-resume').getBoundingClientRect();return r.width>=44&&r.height>=40&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0});
   const l0=await p2.evaluate(()=>__m2.S.left());await sleep(500);const l1=await p2.evaluate(()=>__m2.S.left());
   if(touch)await p2.tap('.m2-resume');else await p2.click('.m2-resume');const go=await p2.evaluate(()=>!__m2.S.paused);await sleep(400);const l2=await p2.evaluate(()=>__m2.S.left());
   rows.push({w,fit1,fit2,frozen:l0===l1,go,flows:l2<l1});await r2.ctx.close()}
  check(rows.every(r=>r.fit1&&r.fit2),'PC·320·360·390·430: 이어하기 안내·이어서 하기 버튼이 화면 안 (가로 넘침 없음, 누르기 크기) '+J(rows));
  check(rows.every(r=>r.frozen&&r.go&&r.flows),'모든 폭: 이어서 하기 전에는 시간 정지, 누르면(터치·클릭) 그 순간부터 시간 흐름 '+J(rows))}

 if(!SECT){const lm0=0}
 const lm=MEAS.leftErr.length?Math.max(...MEAS.leftErr.map(Math.abs)):0;
 console.log('  · 측정: 전투 키 최대 크기(바이트) '+J(MEAS.size));console.log('  · 측정: 체크포인트 '+J(MEAS.cp));
 if(MEAS.restoreMs.length)console.log('  · 측정: 복구 시간(ms, 이어하기 클릭→화면 준비) 최대 '+Math.max(...MEAS.restoreMs)+' 평균 '+Math.round(MEAS.restoreMs.reduce((a,x)=>a+x,0)/MEAS.restoreMs.length));
 console.log('  · 측정: 남은 시간 복구 오차(ms, 저장값 − 종료 순간 실제 값, +는 사용자에게 유리) 최대 '+lm+' '+J(MEAS.leftErr));
 console.log('  · 측정: 복구 뒤 남은 시간 손실(ms, 저장값 − 복구 화면의 남은 시간, 0 = 손실 없음) '+J(MEAS.restoreLoss));
 check(lm<=650,'강제 종료 때 남은 시간 오차 ≤ 체크포인트 주기(500ms)+여유 '+lm);
 try{fs.writeFileSync('/tmp/rpg2-recovery-measure.json',J(MEAS,null,1))}catch(e){}
}catch(e){check(false,'예외: '+e.stack.slice(0,800))}
finally{await b.close();srv.kill()}
done('rpg2-battle-recovery-ui')})();
