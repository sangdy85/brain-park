// 11차 연출 안전 회귀: 그림·연출이 붙어도 전투 자료와 보상이 바뀌지 않는지 화면에서 확인 (합성 자료 tests/fixtures/ep1-synthetic.json).
//   ① 그림 파일을 모두 못 불러와도(이미지 요청 차단) 화면 오류 없음, 전투 화면 그대로, 전투 시작 자료(캐릭터·몬스터 수치)가 그림 있는 쪽과 같음
//   ② 공격 버튼을 한 순간에 두 번 눌러도 미니게임 하나·공격 판정 하나
//   ③ 방어 게이지(피격 연출) 도중 새로고침 → 같은 전투·같은 판정 번호로 이어짐, 판정 중복 없음
//   ④ 초필살기 버튼 두 번 → 초필살기 판정 하나, 게이지 한 번만 깎임
//   ⑤ 승리 화면(보상 연출) 에서 닫기 두 번·새로고침 → 골드·경험치·상자 그대로
//   ⑥ 왕국 건설 버튼 두 번 → 골드 한 번만, 레벨 +1
//   ⑦ 모바일 360 폭에서 전투 버튼이 화면 밖으로 잘리지 않음
// 시험 설정(기록): Lv1 그대로 실제 미니게임 입력으로 싸운다. 초필살기 확인용 게이지 100·건설용 골드를 넣는다 (시험 저장 전용, 운영 보상 아님).
'use strict';
const {chromium,ctxOpts}=require('./_pw');const PNG=require('../tools/ai-assets/png.js');const {serve,check,done}=require('./_util');const PLAY=require('./_mg2play');const path=require('path');
const PORT=+process.env.PORT||8911,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const png=(w,h)=>{const data=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){data[i*4]=90;data[i*4+1]=160;data[i*4+2]=220;data[i*4+3]=255}return Buffer.from(PNG.encode({width:w,height:h,data}))};
// 합성 시험 그림 목록 (코드로 만든 PNG, 실제 생성 그림 아님): 직업·합성 몬스터·무기
const KEYS=['hero.mage','mon.SYN_A1','mon.SYN_A2','mon.ep1-syn_a1','mon.ep1-syn_a2','item.weapon.mage.0'];
const LABJS=`(function(g){g.BP_ASSETS_LAB=${JSON.stringify(Object.fromEntries(KEYS.map(k=>[k,'/__labart/'+k+'.png'])))};g.BP_ASSETS_LAB_N=${KEYS.length};})(self);`;
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n';
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:120000});
const tx=(p,src)=>p.evaluate(s=>window.__lab.L.SAVE.tx('t-setup',new Function('d',s)),src);
const st=p=>p.evaluate(()=>{const {L,LAB}=window.__lab;const d=LAB.read(L);const r=d.labBattle;return {gold:d.gold|0,exp:d.exp|0,drops:(d.drops||[]).length,sg:d.sg&&d.sg.g,hp:d.hp,
 bid:r&&r.bid,end:r&&r.end,acts:r?r.acts.length:0,atk:r?r.acts.filter(a=>a.kind!=='def').length:0,sup:r?r.acts.filter(a=>a.kind==='super').length:0,pendN:r&&r.pend&&r.pend.n,kd:Object.assign({},(d.kingdom&&d.kingdom.b)||{})}});
async function setup(p){await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);
 await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');await p.click('[data-c="mage"]');await p.waitForSelector('#tabs button[data-t]');
 await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])')}
async function startCh1(p){await p.click('#adv [data-ch="1"]');await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on'));await idle(p)}
// 미니게임 풀기 (실제 화면 입력). sel 버튼을 같은 순간에 두 번 누른다
async function attack(p,io,sel,twice){await p.evaluate(()=>{window.__labMgPool=['mg2:stroop','mg2:oddone']});await p.waitForSelector(sel+':not([disabled])',{timeout:30000});
 if(twice)await p.evaluate(s=>{const b=document.querySelector(s+':not([disabled])');b.click();b.click()},sel);else await p.click(sel+':not([disabled])');
 await p.waitForSelector('.m2 .m2-start',{timeout:20000});const m2n=await p.evaluate(()=>document.querySelectorAll('.m2').length);await p.click('.m2-start');
 await p.waitForFunction(()=>__m2.S.phase==='play'||__m2.S.phase==='done');
 const gid=await p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;return r&&r.pend&&r.pend.cur&&r.pend.cur.game});await (gid==='mg2:oddone'?PLAY.LG.solveOdd(p,io):PLAY.LG.solveStroop(p,io,false)).catch(()=>{});
 await p.waitForFunction(()=>__m2.S.result,null,{timeout:60000}).catch(()=>{});if(await p.evaluate(()=>__m2.S.phase!=='done'))await p.evaluate(()=>__m2.S.giveUp());
 await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});return m2n}
const defWait=p=>p.waitForFunction(()=>(document.querySelector('.r2-def')&&window.__r2def&&!__r2def.result)||!window.__lab.busy,null,{timeout:30000}).then(()=>p.evaluate(()=>!!document.querySelector('.r2-def')));
async function defendAll(p){for(let i=0;i<4;i++){if(!(await defWait(p)))break;await p.evaluate(()=>{const S=window.__r2def;S.press(S.t0+S.windowMs*.5);S.onTest&&S.onTest()})}await idle(p)}
const startSnap=p=>p.evaluate(()=>{const r=window.__lab.LAB.read(window.__lab.L).labBattle;const v=window.__lab.LAB.battleView(window.__lab.L);
 return JSON.stringify({p0:r.p0,skills:r.skills,spawn:r.spawn.map(m=>m.id),mons:v.B.mons.map(m=>({id:m.id,hp:m.hp,maxHp:m.maxHp,atk:m.atk,def:m.def}))})});

(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
try{
 // ① 그림 없음(이미지 요청 전부 차단) vs 그림 있음: 같은 자료
 const snaps=[];let blocked=0;
 for(const noImg of [false,true]){const ctx=await br.newContext(ctxOpts({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}));
  await ctx.route('**/lab/art/present-lab.js',r=>r.fulfill({contentType:'application/javascript',body:LABJS}));
  await ctx.route('**/__labart/**',r=>{if(noImg){blocked++;return r.abort()}return r.fulfill({contentType:'image/png',body:png(64,64)})});
  const p=await ctx.newPage();const pe=[];p.on('pageerror',e=>pe.push(e.message));await setup(p);await startCh1(p);
  snaps.push(await startSnap(p));await p.waitForTimeout(300);const ui=await p.evaluate(()=>({btn:document.querySelectorAll('[data-use]').length,img:[...document.querySelectorAll('#s-battle img.art')].filter(i=>i.complete&&i.naturalWidth>0).length,emo:document.querySelectorAll('#s-battle .emo').length}));
  check(pe.length===0&&ui.btn>0&&(noImg?ui.img===0&&ui.emo>0:ui.img>0),(noImg?'그림 전부 못 불러옴 → 이모지 대체':'시험 그림 있음 → 그림 표시')+': 화면 오류 0, 공격 버튼 '+ui.btn+'개, 보인 그림 '+ui.img+'·이모지 '+ui.emo+(pe.length?' '+pe.join('|'):''));await ctx.close()}
 check(snaps[0]===snaps[1],'그림 유무와 관계없이 전투 시작 자료(캐릭터 스냅숏·스킬·몬스터 수치) 같음 (차단한 그림 요청 '+blocked+'개)');

 const ctx=await br.newContext(ctxOpts({viewport:{width:360,height:740},isMobile:true,hasTouch:true,serviceWorkers:'block'}));const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));const io=PLAY.LG.input(p,null);
 await setup(p);await startCh1(p);
 // ⑦ 360 폭: 공격 버튼이 화면 안
 const clip=await p.evaluate(()=>[...document.querySelectorAll('[data-use],#sup')].map(b=>{const r=b.getBoundingClientRect();return {l:Math.round(r.left),r:Math.round(r.right),w:innerWidth}}));
 check(clip.length>0&&clip.every(c=>c.l>=0&&c.r<=c.w+1),'360 폭: 전투 버튼이 가로로 잘리지 않음 '+JSON.stringify(clip.slice(0,3)));
 // ② 공격 두 번 누르기
 let s0=await st(p);const m2n=await attack(p,io,'[data-use]',true);await p.waitForFunction(()=>!window.__lab.busy||document.querySelector('.r2-def'),null,{timeout:30000});
 let s1=await st(p);check(m2n===1&&s1.atk===s0.atk+1,'공격 버튼 두 번: 미니게임 '+m2n+'개, 공격 판정 +'+(s1.atk-s0.atk));
 // ③ 방어 게이지 도중 새로고침
 if(await defWait(p)){const a=await st(p);await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.waitForTimeout(300);const b=await st(p);
  check(a.bid===b.bid&&a.acts===b.acts&&a.hp===b.hp&&!b.end,'방어(피격 연출) 도중 새로고침: 같은 전투·판정 수 '+a.acts+'→'+b.acts+'·HP 그대로');
  await p.click('#tabs button[data-t="adv"]').catch(()=>{});await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on')||document.querySelector('#adv [data-ch]'),null,{timeout:20000});
  if(await p.evaluate(()=>!document.getElementById('s-battle').classList.contains('on')))await p.click('#tabs button[data-t="battle"]').catch(()=>{});
  await p.waitForTimeout(500);const resume=await p.$('.r2-defgo:not([hidden])');const cont=await p.evaluate(()=>!!document.querySelector('.r2-def'));
  check(cont,'새로고침 뒤 방어 화면이 그 자리에서 다시 열림(멈춤 안내·이어서 방어하기)');
  if(resume)await resume.click();else{const defgo=await p.$('#defgo:not([disabled])');if(defgo)await defgo.click()}await defendAll(p);const c=await st(p);
  check(c.bid===a.bid&&c.acts>=a.acts+1&&c.acts-a.acts<=2,'새로고침 뒤 방어를 이어서 끝냄 (판정 '+a.acts+'→'+c.acts+', 중복 없음)')}
 else check(false,'방어 게이지가 열리지 않음 (몬스터 차례 없음)');
 // ④ 초필살기 두 번
 s0=await st(p);if(!s0.end){await tx(p,"d.sg.g=100;return {ok:true}");await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.waitForTimeout(500);{const g=await p.$('#r2bgo');if(g)await g.click()}
  await p.waitForSelector('#sup',{timeout:20000}).catch(()=>{});
  const has=await p.$('#sup:not([disabled])');if(has){await attack(p,io,'#sup',true);await p.waitForFunction(()=>!window.__lab.busy||document.querySelector('.r2-def'),null,{timeout:30000});s1=await st(p);
   check(s1.sup===s0.sup+1&&s1.sg<=50,'초필살기 두 번 누름: 판정 +'+(s1.sup-s0.sup)+', 게이지 100→'+s1.sg+' (한 번만 깎임)');await defendAll(p)}
  else check(false,'초필살기 버튼이 켜지지 않음')}
 // 승리까지
 for(let k=0;k<30;k++){const s=await st(p);if(s.end)break;await attack(p,io,'[data-use]',false);await defendAll(p)}
 s0=await st(p);check(s0.end==='win','Lv1 실제 입력으로 CH1 첫 전투 승리 ('+s0.end+')');
 // ⑤ 승리 화면: 닫기 두 번·새로고침
 const r0=await st(p);await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.waitForTimeout(300);const r1=await st(p);
 check(r1.gold===r0.gold&&r1.exp===r0.exp&&r1.drops===r0.drops&&r1.acts===r0.acts,'승리(보상 연출) 화면 새로고침: 골드·경험치·상자 그대로 '+JSON.stringify([r0.gold,r0.exp,r0.drops]));
 await p.click('#tabs button[data-t="battle"]').catch(()=>{});const bc=await p.$('#bclose');if(bc)await p.evaluate(()=>{const b=document.getElementById('bclose');b.click();b.click()});await idle(p);const r2=await st(p);
 check(r2.gold===r0.gold&&r2.exp===r0.exp&&r2.drops===r0.drops,'결과 닫기 두 번: 보상 그대로');
 // ⑥ 건설 두 번
 await tx(p,"d.gold=(d.gold|0)+5000;return {ok:true}");await p.click('#tabs button[data-t="adv"]');await p.click('#tabs button[data-t="kingdom"]');
 const k0=await st(p);const kid=await p.evaluate(()=>{const b=document.querySelector('#kingdom [data-k]:not([disabled])');if(!b)return null;b.click();b.click();return b.dataset.k});await idle(p);const k1=await st(p);
 const cost=await p.evaluate(id=>{const d=window.__lab.LAB.read(window.__lab.L);const KD=window.BP2.LAB_KINGDOM;return KD.costOf(Object.assign({},d.kingdom,{b:Object.assign({},d.kingdom.b,{[id]:(d.kingdom.b[id]|0)-1})}),id,KD.planOf(d))},kid);
 check(kid&&(k1.kd[kid]|0)===(k0.kd[kid]|0)+1&&k0.gold-k1.gold===cost,'건설 버튼 두 번('+kid+'): 레벨 +'+((k1.kd[kid]|0)-(k0.kd[kid]|0))+', 골드 '+(k0.gold-k1.gold)+' = 한 번 비용 '+cost);
 check(errs.length===0,'화면 오류 0'+(errs.length?' '+errs.slice(0,3).join('|'):''));
 await ctx.close();
}catch(e){check(false,'예외 '+(e&&e.stack||e))}finally{await br.close();srv.kill?srv.kill():srv.close()}
done('11차 연출 안전 회귀')})();
