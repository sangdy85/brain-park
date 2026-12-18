// Phase 28.7-1 캐릭터 성장 — 브라우저 검사 (Chromium 에뮬레이션, 실제 휴대폰 기기 아님)
// C. 실제 전투: 4직업 × (단일 처치·마지막 처치 = 레벨업 + 승리 회복), 일부 처치 뒤 전투 계속·레벨업 직후 몬스터 공격, 광역 다중 처치
//    → 저장 캐릭터·전투 엔진·전투 기록(스냅숏)·HUD 가 같은 레벨·최대 HP/MP·현재 HP/MP
// D. 레벨업 연출 중 강제 종료 → 다시 열기: 성장·회복은 그대로, 다시 반영 없음 (연출은 다시 나와도 되지만 효과 중복 없음)
// F. 새 사냥 정책: 미니게임(기억·풀이)·방어 중 '새 사냥' → 이어하기로 (새 사냥 ID·전투 삭제·무료 회복 없음), 결과 뒤에는 정상 새 사냥, 다른 창에서도 같음
// UI. 왕국 성장 카드(레벨·HP/MP·경험치·MAX), 전투 패널 EXP, 폭 PC 1000·320·360·390·430 (가로 넘침·미니게임과 겹침 없음), 화면 캡처
const {chromium,devices}=require('playwright');
const {serve,check,done}=require('./_util');const fs=require('fs'),path=require('path');
const PORT=+process.env.PORT||8812,J=x=>JSON.stringify(x),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const KEY='brainpark-rpg2-v1',BKEY='brainpark-rpg2-battle-v1';const url=h=>`http://127.0.0.1:${PORT}/index.html#${h}`;const HASH='bptest&rpg2test';
const SHOT=process.env.SHOT_DIR||path.join(require('os').tmpdir(),'rpg2-phase28-7-1');try{fs.mkdirSync(SHOT,{recursive:true})}catch(e){}
// Phase 28.7-2 확정 몬스터 표: 슬라임 처치 경험치 12 (이전 1). 레벨업 경계(Lv2 = 누적 50)를 그대로 검사하도록 시작 경험치를 50-12 로 맞춘다 (기대값 경험치 50·EXP 0/61 그대로)
const SLIME_EXP=require('../rpg2/data.js').monStat('slime',2).exp,EXP0=50-SLIME_EXP;
async function newPage(b,o={}){const ctx=await b.newContext(Object.assign({viewport:o.viewport||{width:1000,height:1000},serviceWorkers:'block'},o.ctx||{}));const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});return {p,ctx,errs}}
/* 캐릭터 준비: 직업·보유/장착 스킬 전부·경험치 (레벨은 경험치로 정해짐) */
async function setup(p,cls,exp){await p.evaluate(([cls,exp])=>{const ST=BP2.STORE,D=BP2.DATA,ls=localStorage,c=BP2.RULES.cfg();const d=ST.load(ls);ST.chooseClass(d,cls,c);
  d.owned=D.SKILLS.filter(s=>s.cls===cls).map(s=>s.id);ST.setSkills(d,D.CAT_ORDER.map(k=>D.SKILLS.find(s=>s.cls===cls&&s.cat===k).id),c);d.exp=exp;d.lv=1;ST.fill(d);ST.restoreAll(d,c);ST.saveSafe(ls,d)},[cls,exp])}
async function open(b,cls,exp,o={}){const r=await newPage(b,o);const {p}=r;await p.goto(url(HASH));await p.evaluate(()=>localStorage.clear());await p.reload();
 await p.fill('#nm','성장');await p.click('.age[data-a="8"]');await p.click('#start');await p.waitForSelector('.lhub,.r2-main,.r2-ccard',{timeout:15000});await setup(p,cls,exp);return r}
const dump=p=>p.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return o});
async function reopen(b,store,o={}){const r=await newPage(b,o);const {p}=r;await p.goto(url(HASH));await p.evaluate(s=>{localStorage.clear();for(const k in s)localStorage.setItem(k,s[k])},store);await p.reload();
 await p.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX,null,{timeout:15000});await p.evaluate(()=>{window.__r2auto=false;window.__r2slow=false;window.__r2mg2pool=['mg2:balance']});return r}
/* 사냥 + 전투 (기본형 사냥 첫 자리에 정한 몬스터) */
async function hunt(p,ids,o={}){await p.evaluate(o=>{window.__r2auto=false;window.__r2slow=!!o.slow;window.__r2mg2pool=['mg2:balance','mg2:pattern'];window.__r2lvup=undefined;BP2.UI.startHunt('basic')},o);await p.waitForSelector('#r2fight');
 await p.evaluate(ids=>{const d=BP2.STORE.load(localStorage),h=d.hunt;window.__r2end=undefined;BP2.UI.battle(ids,`${h.id}:${h.at}`,undefined,null,null,{mode:'basic',hid:h.id,at:h.at})},ids);
 await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});return p.evaluate(()=>__r2battle.bs.battleId)}
const force=(p,k)=>p.evaluate(k=>{const S=__m2.S;if(S.paused&&__m2.gate&&__m2.gate.on)__m2.gate.go();if(S.phase==='intro')S.start();if(S.phase==='memorize')S.toPlay();return k==='success'?S.succeed('t'):S.fail('t')},k);
/* 스킬 하나로 공격: 정한 몬스터 HP 1 (나머지는 넉넉히) → 미니게임 성공 */
async function strike(p,o){await p.evaluate(o=>{const B=__r2battle.B;B.mons.forEach((m,i)=>{if(m.dead)return;if(o.kill==='all'||o.kill.includes(i))m.hp=1;else m.hp=Math.max(m.hp,40)});
  if(o.target!=null){B.target=B.mons[o.target].uid}__r2battle.refresh()},o);
 const sel=o.skill?`button.r2-use[data-s="${o.skill}"]`:'button.r2-use:not([disabled])';await p.click(sel);
 await p.waitForSelector('.m2,.r2-mg',{timeout:15000});await force(p,'success');await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000})}
/* 세 곳(저장 캐릭터·전투 엔진·전투 기록 스냅숏)과 HUD */
const state=p=>p.evaluate(()=>{const d=BP2.STORE.load(localStorage),c=BP2.RULES.cfg(),ST=BP2.STORE;const bs=JSON.parse(localStorage.getItem('brainpark-rpg2-battle-v1')||'null');const W=window.__r2battle;
  return {G:{lv:d.lv,exp:d.exp,hp:d.hp,mp:d.mp,maxHp:ST.maxHp(d),maxMp:ST.maxMp(d,c),gold:d.gold,hunt:d.hunt&&d.hunt.id,paid:Object.keys(d.paid).length,jd:d.jd&&d.jd.ids.length},
   B:W&&{lv:W.B.player.lv,hp:W.B.player.hp,mp:W.B.player.mp,maxHp:W.B.player.maxHp,maxMp:W.B.player.maxMp,phase:W.B.phase},
   S:bs&&bs.B&&{lv:bs.B.player.lv,hp:bs.B.player.hp,mp:bs.B.player.mp,maxHp:bs.B.player.maxHp,maxMp:bs.B.player.maxMp,id:bs.battleId,mons:bs.B.mons.map(m=>m.hp)},
   hud:(document.querySelector('.r2-pid b')||{}).textContent||'',exp:(document.querySelector('#r2exp')||{}).textContent||'',lvup:window.__r2lvup||null,redirect:window.__r2huntRedirect||0}});
const SECT=process.env.SECT?new RegExp(process.env.SECT):null,on=k=>!SECT||SECT.test(k);
(async()=>{const srv=await serve(PORT);const b=await chromium.launch();const allErrs=[];
 try{
 /* ---------- C. 4직업 실전: 단일 처치 = 마지막 처치 → 레벨업 + 승리 회복 ---------- */
 if(on('C1'))for(const cls of ['mage','archer','sword','tao']){const {p,ctx,errs}=await open(b,cls,EXP0);
  await hunt(p,['slime']);const s0=await state(p);
  await p.evaluate(()=>{const B=__r2battle.B;B.player.hp=10;__r2battle.refresh()});
  await strike(p,{kill:'all'});
  await p.waitForFunction(()=>window.__r2lvup,null,{timeout:20000});const s1=await state(p);
  await p.waitForFunction(()=>!window.__r2battle||__r2battle.B.phase==='win',null,{timeout:20000});await sleep(900);const s2=await state(p);
  const C=await p.evaluate(cls=>({hp:BP2.GROWTH.baseHp(cls,2),mp:BP2.GROWTH.baseMp(cls,2),hp1:BP2.GROWTH.baseHp(cls,1),mp1:BP2.GROWTH.baseMp(cls,1)}),cls);
  check(s0.G.lv===1&&s0.B.lv===1&&s0.B.maxHp===C.hp1,`[${cls}] 시작 Lv1 (최대 HP ${C.hp1}), 경험치 ${EXP0}`);
  check(s1.lvup&&s1.lvup.from===1&&s1.lvup.to===2&&s1.lvup.dHp===C.hp-C.hp1&&s1.lvup.dMp===C.mp-C.mp1,`[${cls}] 마지막 처치 → LEVEL UP 연출 Lv1→2, 최대 HP +${C.hp-C.hp1}·MP +${C.mp-C.mp1} `+J(s1.lvup));
  check(s2.G.lv===2&&s2.G.exp===50&&s2.G.hp===C.hp&&s2.G.mp===C.mp&&s2.G.maxHp===C.hp,`[${cls}] 저장 캐릭터 Lv2·경험치 50·HP ${C.hp}/${C.hp}·MP ${C.mp} (레벨업 완전 회복 + 승리 회복은 최대에서 멈춤) `+J(s2.G));
  check(s1.B.lv===2&&s1.B.maxHp===C.hp&&s1.B.hp===C.hp&&s1.B.maxMp===C.mp&&/Lv 2/.test(s1.hud)&&/EXP 0 \/ 61/.test(s1.exp),`[${cls}] 전투 엔진·HUD 도 Lv2·새 최대 (${s1.hud} · ${s1.exp})`);
  check(!s2.S,`[${cls}] 끝난 전투의 전투 기록 정리`);
  if(cls==='mage'){await p.setViewportSize({width:390,height:844})}
  allErrs.push(...errs);await ctx.close()}

 /* ---------- C. 일부 처치 → 전투 계속 → 레벨업 직후 몬스터 공격 / 연출 중 강제 종료 ---------- */
 if(on('C2')){const {p,ctx,errs}=await open(b,'mage',EXP0,{viewport:{width:390,height:844}});
  const bid=await hunt(p,['slime','slime'],{slow:true});await p.evaluate(()=>{const B=__r2battle.B;B.player.hp=12;__r2battle.refresh()});
  await strike(p,{kill:[0],target:0,skill:'mage_missile'});
  await p.waitForSelector('.r2-lvup:not([hidden])',{timeout:20000});await p.screenshot({path:path.join(SHOT,'levelup-390.png')});
  const fit=async()=>p.evaluate(()=>{const b=document.querySelector('.r2-lvup').getBoundingClientRect(),s=document.querySelector('.r2-lvup').closest('.r2-stage').getBoundingClientRect(),el=document.querySelector('.r2-lvup');return {in:b.left>=s.left&&b.right<=s.right&&b.top>=s.top&&b.bottom<=s.bottom,clip:el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1}});
  {const f=await fit();check(f.in&&!f.clip,'[390] LEVEL UP 창이 전투 화면 안에 잘리지 않고 다 보임 '+J(f));await p.setViewportSize({width:320,height:640});await sleep(50);const f2=await fit();check(f2.in&&!f2.clip,'[320] LEVEL UP 창이 잘리지 않음 '+J(f2));if(f2.in)await p.screenshot({path:path.join(SHOT,'levelup-320.png')});await p.setViewportSize({width:390,height:844})}
  const mid=await state(p);const store=await dump(p);   // 연출 중 '강제 종료' 순간
  check(mid.G.lv===2&&mid.G.hp===81&&mid.B.lv===2&&mid.B.hp===81&&mid.B.maxHp===81&&mid.S.lv===2&&mid.S.hp===81&&mid.S.maxHp===81,'일부 처치 레벨업: 캐릭터·전투 엔진·전투 기록 모두 Lv2·HP 81/81 '+J({G:mid.G.hp,B:mid.B,S:mid.S}));
  check(mid.S.mons.filter(h=>h<=0).length===1&&mid.B.phase!=='win','남은 몬스터 1마리 → 전투 계속');
  const txt=await p.textContent('.r2-lvup');check(/LEVEL UP/.test(txt)&&/Lv 1 → Lv 2/.test(txt)&&/최대 HP \+36/.test(txt)&&/최대 MP \+/.test(txt)&&/모두 회복/.test(txt),'연출 문구: Lv 1 → Lv 2 · 최대 HP +36 · 최대 MP · 모두 회복 ('+txt.trim().replace(/\s+/g,' ')+')');
  // 연출 뒤 몬스터 공격 → 방어
  await p.evaluate(()=>{window.__r2slow=false});
  await p.waitForSelector('.r2-def,.r2-defpause:not([hidden])',{timeout:20000});
  if(await p.$('.r2-defpause:not([hidden]) .r2-defgo:not([hidden])'))await p.click('.r2-defgo');
  await p.waitForFunction(()=>window.__r2def&&__r2def.S!==undefined||document.querySelector('.r2-def'),null,{timeout:10000});
  await p.evaluate(()=>{const S=__r2def;S.press(S.t0+S.windowMs*0.001);S.onTest()});
  await p.waitForFunction(()=>__r2battle.B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'),null,{timeout:20000});
  const aft=await state(p);check(aft.G.lv===2&&aft.B.maxHp===81&&aft.G.hp<81&&aft.G.hp===aft.B.hp&&aft.S.hp===aft.G.hp&&aft.G.exp===50,`레벨업 직후 몬스터 공격: 새 최대 81 기준 피해 (HP ${aft.G.hp}), 세 곳 같음, 경험치 그대로`);
  allErrs.push(...errs);
  // 연출 중 강제 종료한 저장소로 다시 열기
  const R=await reopen(b,store,{viewport:{width:390,height:844}});const q=R.p;
  const g0=await state(q);await q.evaluate(()=>BPX.go(BP2.UI.basicHunt));await q.waitForSelector('#r2bgo',{timeout:15000});await q.click('#r2bgo');
  await q.waitForFunction(()=>window.__r2battle&&__r2battle.B,null,{timeout:20000});await sleep(1500);const g1=await state(q);
  check(g0.G.lv===2&&g0.G.exp===50&&g0.G.hp===81&&g1.G.lv===2&&g1.G.exp===50&&g1.G.paid===g0.G.paid&&g1.B.lv===2&&g1.B.maxHp===81&&g1.B.hp===81&&g1.S.mons.filter(h=>h<=0).length===1,'연출 중 강제 종료 → 다시 열기: Lv2·경험치 50·HP 81 그대로, 다시 반영·부활 없음 '+J({g0:g0.G,g1:g1.G,B:g1.B}));
  check(!g1.lvup,'다시 연 뒤 레벨업이 다시 일어나지 않음 (효과 중복 없음)');
  allErrs.push(...R.errs);await R.ctx.close();await ctx.close()}

 /* ---------- C. 광역 다중 처치 → 레벨업 한 번 ---------- */
 if(on('C3')){const {p,ctx,errs}=await open(b,'mage',EXP0-SLIME_EXP);await hunt(p,['slime','slime','slime']);
  const aoe=await p.evaluate(()=>{const D=BP2.DATA;const s=D.SKILLS.find(x=>x.cls==='mage'&&x.aoe&&document.querySelector(`button.r2-use[data-s="${x.id}"]:not([disabled])`));return s&&s.id});
  await strike(p,{kill:[0,1],skill:aoe||'mage_meteor'});await p.waitForFunction(()=>window.__r2lvup,null,{timeout:20000});const s=await state(p);
  check(s.G.exp===50&&s.G.lv===2&&s.G.paid===2&&s.lvup.from===1&&s.lvup.to===2&&s.B.hp===81&&s.S.mons.filter(h=>h<=0).length===2,`광역(${aoe}) 2마리 처치: 경험치 +${2*SLIME_EXP} → Lv2 한 번, 보상 2, 남은 1마리 `+J(s.G));
  allErrs.push(...errs);await ctx.close()}

 /* ---------- F. 진행 중 전투가 있을 때 '새 사냥' ---------- */
 if(on('F')){const {p,ctx,errs}=await open(b,'mage',0);
  const bid=await hunt(p,['slime','slime']);const h0=(await state(p)).G.hunt;
  const tryNew=async(lbl)=>{const a=await state(p);   // 전투 화면을 떠나(왕국) 사냥 메뉴의 '새 사냥'을 누른 것과 같음
   await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.waitForSelector('.r2-king',{timeout:15000});await p.evaluate(()=>BP2.UI.startHunt('basic'));await p.waitForSelector('.r2-bres,#r2bgo',{timeout:15000});const z=await state(p);
   check(z.redirect>a.redirect&&z.G.hunt===h0&&z.S&&z.S.id===bid&&z.G.hp===a.G.hp&&z.G.mp===a.G.mp&&J(z.S.mons)===J(a.S.mons),`[${lbl}] 새 사냥 → 이어하기 화면 (새 사냥 ID·전투 삭제·무료 회복 없음)`);
   await p.click('#r2bgo');await p.waitForFunction(()=>window.__r2battle&&__r2battle.B,null,{timeout:20000})};
  // 미니게임 기억 단계 / 풀이 단계
  await p.evaluate(()=>{window.__r2mg2pool=['mg2:pattern']});await p.evaluate(()=>{__r2battle.B.player.hp=30;__r2battle.refresh()});
  await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2',{timeout:15000});
  await p.evaluate(()=>{const S=__m2.S;if(S.paused&&__m2.gate&&__m2.gate.on)__m2.gate.go();if(S.phase==='intro')S.start()});await sleep(300);
  const ph1=await p.evaluate(()=>__m2.S.phase);await tryNew('미니게임 '+ph1);
  // 떠났다 돌아오면 (기존 27.7 정책) 스킬 다시 고르기·같은 문제 → 다시 눌러 풀이 단계로
  const again=async()=>{await p.waitForSelector('button.r2-use[data-s="mage_missile"]:not([disabled])',{timeout:20000});await p.click('button.r2-use[data-s="mage_missile"]');await p.waitForSelector('.m2',{timeout:15000});
   await p.evaluate(()=>{const S=__m2.S;if(S.paused&&__m2.gate&&__m2.gate.on)__m2.gate.go();if(S.phase==='intro')S.start();if(S.phase==='memorize')S.toPlay()});await sleep(200)};
  await again();await tryNew('미니게임 '+(await p.evaluate(()=>__m2.S.phase)));
  await again();
  await force(p,'fail');await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000});
  // 방어 중
  await p.waitForSelector('.r2-def,.r2-defpause:not([hidden])',{timeout:20000});await tryNew('방어 중');
  await p.waitForSelector('.r2-def,.r2-defpause:not([hidden])',{timeout:20000});if(await p.$('.r2-defpause:not([hidden]) .r2-defgo:not([hidden])'))await p.click('.r2-defgo');
  await p.waitForFunction(()=>window.__r2def&&document.querySelector('.r2-def'),null,{timeout:10000});await p.evaluate(()=>{const S=__r2def;S.press(S.t0+S.windowMs*0.5);S.onTest()});
  await p.waitForFunction(()=>__r2battle.B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'),null,{timeout:20000});
  // 다른 창에서 새 사냥
  const T={p:await ctx.newPage(),errs:[]};T.p.on('pageerror',e=>T.errs.push('PAGEERR '+e.message));await T.p.goto(url(HASH));await T.p.waitForFunction(()=>window.BP2&&BP2.UI,null,{timeout:15000});
  const t0=await T.p.evaluate(()=>({h:BP2.STORE.load(localStorage).hunt.id,b:JSON.parse(localStorage.getItem('brainpark-rpg2-battle-v1')).battleId}));
  await T.p.evaluate(()=>BP2.UI.startHunt('basic'));await sleep(2500);
  const t1=await T.p.evaluate(()=>({h:BP2.STORE.load(localStorage).hunt.id,b:(JSON.parse(localStorage.getItem('brainpark-rpg2-battle-v1')||'null')||{}).battleId,r:window.__r2huntRedirect||0,d:window.__r2lockDenied||0}));
  check(t1.h===t0.h&&t1.b===t0.b&&(t1.r>0||t1.d>0),'다른 창에서 새 사냥: 새 사냥·전투 삭제 없음 (이어하기 안내 또는 다른 창 전투 중 안내) '+J(t1));
  allErrs.push(...T.errs);await T.p.close();
  // 결과 뒤: 정상 새 사냥
  await p.evaluate(()=>{window.__r2mg2pool=['mg2:balance','mg2:pattern'];const B=__r2battle.B;B.mons.forEach(m=>{if(!m.dead)m.hp=1})});await p.click('button.r2-use[data-s="mage_meteor"]').catch(()=>p.click('button.r2-use:not([disabled])'));
  await p.waitForSelector('.m2,.r2-mg',{timeout:15000});await force(p,'success');await p.waitForFunction(()=>!window.__r2battle||__r2battle.B.phase==='win',null,{timeout:30000});await sleep(1200);
  const w=await state(p);await p.evaluate(()=>BP2.UI.startHunt('basic'));await p.waitForSelector('#r2fight',{timeout:15000});const n=await state(p);
  check(n.redirect===w.redirect&&n.G.hunt!==h0&&!n.S,'전투 결과 뒤 새 사냥: 정상 시작 (새 사냥 ID) '+J({h0,h:n.G.hunt}));
  allErrs.push(...errs);await ctx.close()}

 /* ---------- 28.7-1 보완: 기본 직업 변경 제한·Lv.51 이상 보정 (브라우저) ---------- */
 if(on('A')){const {p,ctx,errs}=await open(b,'sword',300);await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.waitForSelector('.r2-king');
  const k=await p.evaluate(()=>({chg:/직업 바꾸기/.test(document.querySelector('.r2-king').textContent),me:!!document.querySelector('[data-nav="cls"]')}));
  check(!k.chg&&k.me,'왕국: 직업 바꾸기 버튼 없음, 나의 직업 보기만');
  const d0=await p.evaluate(()=>localStorage.getItem('brainpark-rpg2-v1'));await p.click('[data-nav="cls"]');await p.waitForSelector('.r2-clsme');
  const v=await p.evaluate(()=>({btn:document.querySelectorAll('button.r2-ccard').length,cards:[...document.querySelectorAll('.r2-ccard')].map(e=>e.dataset.c)}));
  await p.click('.r2-ccard').catch(()=>{});await sleep(200);
  check(v.btn===0&&J(v.cards)===J(['sword'])&&await p.evaluate(()=>localStorage.getItem('brainpark-rpg2-v1'))===d0,'나의 직업: 지금 직업(검사)만 보기, 눌러도 저장 그대로');
  const direct=await p.evaluate(()=>{const ST=BP2.STORE,ls=localStorage,d=ST.load(ls);const r=ST.chooseClass(d,'mage',BP2.RULES.cfg());return {r,cls:d.cls}});
  check(!direct.r&&direct.cls==='sword','직접 호출(chooseClass)로도 변경 차단');
  // 진행 중 전투 + 직업 고르기 화면 직접 열기 → 전투 그대로
  const bid=await hunt(p,['slime','slime']);await p.evaluate(()=>BPX.go(BP2.UI.classPick));await p.waitForSelector('.r2-clsme');
  const st=await p.evaluate(()=>({b:(JSON.parse(localStorage.getItem('brainpark-rpg2-battle-v1')||'null')||{}).battleId,cls:BP2.STORE.load(localStorage).cls,h:!!BP2.STORE.load(localStorage).hunt}));
  check(st.b===bid&&st.cls==='sword'&&st.h,'진행 중 전투에서 직업 화면: 전투 기록·사냥 그대로 '+J(st));
  allErrs.push(...errs);await ctx.close()}
 if(on('A')){// 첫 직업 고르기는 그대로 (다른 창이 먼저 고르면 거부)
  const r=await newPage(b);const p=r.p;await p.goto(url(HASH));await p.evaluate(()=>localStorage.clear());await p.reload();await p.fill('#nm','첫');await p.click('.age[data-a="8"]');await p.click('#start');
  await p.waitForSelector('.lhub,.r2-main,.r2-ccard',{timeout:15000});await p.evaluate(()=>BPX.go(BP2.UI.classPick));await p.waitForSelector('button.r2-ccard[data-c="tao"]');
  const t2=await r.ctx.newPage();await t2.goto(url(HASH));await t2.waitForFunction(()=>window.BP2&&BP2.UI);await t2.evaluate(()=>BPX.go(BP2.UI.classPick));await t2.waitForSelector('button.r2-ccard[data-c="archer"]');
  await p.click('button.r2-ccard[data-c="tao"]');await p.waitForSelector('.r2-sk');await t2.click('button.r2-ccard[data-c="archer"]');await sleep(500);
  check(await p.evaluate(()=>BP2.STORE.load(localStorage).cls)==='tao'&&await t2.$('.r2-clsme'),'다른 창에서 먼저 고른 직업(도사) 유지, 뒤 창은 거부하고 나의 직업 화면');
  allErrs.push(...r.errs);await r.ctx.close()}
 if(on('A')){// Lv 60 저장 → 원본 보존 뒤 Lv 50, 왕국 칩·카드·전투 HUD·스냅숏 일치
  const {p,ctx,errs}=await open(b,'mage',0);await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.lv=60;d.exp=1000;d.hp=30;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))});
  await p.reload();await p.waitForFunction(()=>window.BP2&&BP2.UI);await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.waitForSelector('.r2-grow');
  const k=await p.evaluate(()=>({chip:document.querySelector('.r2-kinfo .chip').textContent,card:document.querySelector('.r2-glv').textContent,pm:JSON.parse(localStorage.getItem('brainpark-rpg2-premig-v1')||'null'),d:JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))}));
  check(/Lv 50/.test(k.chip)&&/Lv 50/.test(k.card)&&k.d.lv===50&&k.d.exp===1000&&k.d.hp===30&&k.pm&&k.pm.items.length===1&&JSON.parse(k.pm.items[0].raw).lv===60,'Lv 60 저장: 원본 보존 뒤 Lv 50 (칩·카드·저장), HP 30 그대로 '+J({chip:k.chip,card:k.card}));
  await hunt(p,['slime']);const s=await state(p);check(s.B.lv===50&&/Lv 50/.test(s.hud)&&s.S.lv===50&&/EXP MAX/.test(s.exp),'전투 HUD·전투 엔진·스냅숏 Lv 50');
  allErrs.push(...errs);await ctx.close()}

 /* ---------- UI: 왕국 성장 카드·전투 패널·폭 ---------- */
 if(on('W')){const widths=[['PC',{width:1000,height:900}],['320',{width:320,height:640}],['360',{width:360,height:740}],['390',{width:390,height:844}],['430',{width:430,height:932}]];
  for(const [nm,vp] of widths){const touch=nm!=='PC';const {p,ctx,errs}=await open(b,'archer',120,{viewport:vp,ctx:touch?{hasTouch:true,isMobile:true}:{}});
   await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.waitForSelector('.r2-grow',{timeout:15000});
   const k=await p.evaluate(()=>{const g=document.querySelector('.r2-grow'),r=g.getBoundingClientRect();return {t:g.textContent.replace(/\s+/g,' '),l:r.left,r:r.right,w:innerWidth,sw:document.documentElement.scrollWidth}});
   check(/Lv 3/.test(k.t)&&/최대 HP 1\d\d/.test(k.t)&&/경험치 9 \/ 74/.test(k.t)&&/다음 레벨까지 65/.test(k.t)&&k.l>=0&&k.r<=k.w+0.5&&k.sw<=k.w,`[${nm}] 왕국 성장 카드: Lv3·최대 HP/MP·현재·경험치 9/74, 가로 넘침 없음 (${k.t.slice(0,80)})`);
   if(nm==='390'||nm==='PC')await p.screenshot({path:path.join(SHOT,`kingdom-${nm}.png`),fullPage:true});
   await hunt(p,['slime','goblin']);
   // 전투 패널: EXP 줄이 이름·HP/MP 막대와 겹치지 않고 패널 안에
   const pn=await p.evaluate(()=>{const R=s=>document.querySelector(s).getBoundingClientRect(),e=R('#r2exp'),bars=R('.r2-bars'),pid=R('.r2-pid'),ps=R('.r2-pstat');
    const x=(a,b)=>!(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom);return {t:document.querySelector('#r2exp').textContent,hitBars:x(e,bars),inPid:e.left>=pid.left-0.5&&e.right<=pid.right+0.5,inPanel:e.left>=ps.left&&e.right<=ps.right&&e.top>=ps.top&&e.bottom<=ps.bottom,w:e.width}});
   check(/EXP 9 \/ 74/.test(pn.t)&&!pn.hitBars&&pn.inPid&&pn.inPanel&&pn.w>0,`[${nm}] 전투 패널 EXP (${pn.t}): HP/MP 막대와 겹치지 않고 패널 안 `+J(pn));
   if(nm==='390')await p.screenshot({path:path.join(SHOT,'battle-panel-390.png')});
   await p.click('button.r2-use:not([disabled])');await p.waitForSelector('.m2',{timeout:15000});await sleep(400);
   // 미니게임: 화면 전체를 덮는 창(.m2) — 미니게임 카드 위에 EXP 줄이 올라오지 않음 (카드 네 귀퉁이·가운데의 맨 위 요소가 미니게임 안)
   const o=await p.evaluate(()=>{const m=document.querySelector('.m2'),card=m.firstElementChild,c=card.getBoundingClientRect(),e=document.querySelector('#r2exp').getBoundingClientRect();
    const pts=[[c.left+4,c.top+4],[c.right-4,c.top+4],[c.left+4,c.bottom-4],[c.right-4,c.bottom-4],[(c.left+c.right)/2,(c.top+c.bottom)/2]].filter(([x,y])=>y>=0&&y<innerHeight);
    const top=pts.every(([x,y])=>{const el=document.elementFromPoint(x,y);return el&&m.contains(el)});const ee=document.elementFromPoint((e.left+e.right)/2,(e.top+e.bottom)/2);
    return {top,covered:!ee||m.contains(ee)||e.bottom<0||e.top>innerHeight,sw:document.documentElement.scrollWidth,w:innerWidth}});
   check(o.top&&o.covered&&o.sw<=o.w,`[${nm}] 미니게임 중 EXP 줄이 미니게임 위로 올라오지 않음, 가로 넘침 없음 `+J(o));
   if(nm==='390')await p.screenshot({path:path.join(SHOT,'battle-minigame-390.png')});
   allErrs.push(...errs);await ctx.close()}
  // Lv50 MAX
  {const {p,ctx,errs}=await open(b,'tao',60000,{viewport:{width:360,height:740}});await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.waitForSelector('.r2-grow');
   const t=await p.textContent('.r2-grow');check(/Lv 50/.test(t)&&/MAX/.test(t)&&/최대 HP 950/.test(t)&&/최대 MP 475/.test(t),'Lv50: 카드에 MAX·HP 950·MP 475');await p.screenshot({path:path.join(SHOT,'kingdom-max-360.png'),fullPage:true});
   await hunt(p,['slime']);const e=await p.textContent('#r2exp');check(/EXP MAX/.test(e),'Lv50 전투 패널: EXP MAX');allErrs.push(...errs);await ctx.close()}}
 }catch(e){console.log('  ✗ 예외 '+(e&&e.stack||e));check(false,'예외 없이 끝남')}
 check(!allErrs.length,'페이지 오류·콘솔 오류 없음 '+J(allErrs.slice(0,5)));
 await b.close();srv.kill();done('rpg2-growth-ui')})();
