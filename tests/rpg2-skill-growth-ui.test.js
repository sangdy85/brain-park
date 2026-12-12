// Phase 28.7-2 브라우저 검사: 새 몬스터 수치, 4직업 레벨 피해·MP, 전투 중 레벨업 뒤 새 공격·MP, 스켈레톤 첫 처치 주력 스킬,
// 왕국 장착 후 사용, 스킬 획득 연출 중 강제 종료, 보상 확정 전·후 종료, 광역 동시 처치, PC·320·360·390·430 폭.
// 미니게임 결과는 테스트 훅(__m2.S.succeed / fail)으로 정한다 (강제 성공). 실제 입력으로 푸는 검사는 rpg2-mg2-*-ui 검사(15종)가 맡는다.
// 몬스터 HP 를 1 또는 넉넉히 두는 것은 테스트 준비이며, 피해·MP·보상 계산은 엔진 그대로다.
const {chromium}=require('playwright');
const {serve,check,done}=require('./_util');const fs=require('fs'),path=require('path');
const PORT=+process.env.PORT||8813,J=x=>JSON.stringify(x),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const url=h=>`http://127.0.0.1:${PORT}/index.html#${h}`;const HASH='bptest&rpg2test';
const SHOT=process.env.SHOT_DIR||path.join(require('os').tmpdir(),'rpg2-phase28-7-2');try{fs.mkdirSync(SHOT,{recursive:true})}catch(e){}
const GRn=require('../rpg2/growth.js');const LV=n=>GRn.totalExpForLevel(n);
async function newPage(b,o={}){const ctx=await b.newContext(Object.assign({viewport:o.viewport||{width:1000,height:1000},serviceWorkers:'block'},o.ctx||{}));const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});return {p,ctx,errs}}
/* 캐릭터 준비: 직업·보유(own: 'all' | 스킬 id 목록, 시작 스킬은 늘 포함)·장착·경험치 */
async function setup(p,cls,exp,own){await p.evaluate(([cls,exp,own])=>{const ST=BP2.STORE,D=BP2.DATA,ls=localStorage,c=BP2.RULES.cfg();const d=ST.load(ls);ST.chooseClass(d,cls,c);
  const st=d.owned[0];d.owned=own==='all'?D.SKILLS.filter(s=>s.cls===cls).map(s=>s.id):[st,...(own||[])];
  ST.setSkills(d,D.CAT_ORDER.map(k=>D.SKILLS.find(s=>s.cls===cls&&s.cat===k&&d.owned.includes(s.id))).filter(Boolean).map(s=>s.id),c);d.exp=exp;d.lv=1;ST.fill(d);ST.restoreAll(d,c);ST.saveSafe(ls,d)},[cls,exp,own])}
async function open(b,cls,exp,own,o={}){const r=await newPage(b,o);const {p}=r;await p.goto(url(HASH));await p.evaluate(()=>localStorage.clear());await p.reload();
 await p.fill('#nm','스킬');await p.click('.age[data-a="8"]');await p.click('#start');await p.waitForSelector('.lhub,.r2-main,.r2-ccard',{timeout:15000});await setup(p,cls,exp,own);return r}
const dump=p=>p.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return o});
async function reopen(b,store,o={}){const r=await newPage(b,o);const {p}=r;await p.goto(url(HASH));await p.evaluate(s=>{localStorage.clear();for(const k in s)localStorage.setItem(k,s[k])},store);await p.reload();
 await p.waitForFunction(()=>window.BP2&&BP2.UI&&window.BPX,null,{timeout:15000});await p.evaluate(()=>{window.__r2auto=false;window.__r2slow=false;window.__r2mg2pool=['mg2:balance']});return r}
async function hunt(p,ids,o={}){await p.evaluate(o=>{window.__r2auto=false;window.__r2slow=!!o.slow;window.__r2mg2pool=['mg2:balance','mg2:pattern'];window.__r2lvup=undefined;window.__r2skillGet=undefined;BP2.UI.startHunt('basic')},o);await p.waitForSelector('#r2fight');
 await p.evaluate(ids=>{const d=BP2.STORE.load(localStorage),h=d.hunt;BP2.UI.battle(ids,`${h.id}:${h.at}`,undefined,null,null,{mode:'basic',hid:h.id,at:h.at})},ids);
 await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});return p.evaluate(()=>__r2battle.bs.battleId)}
const force=(p,k)=>p.evaluate(k=>{const S=__m2.S;if(S.paused&&__m2.gate&&__m2.gate.on)__m2.gate.go();if(S.phase==='intro')S.start();if(S.phase==='memorize')S.toPlay();return k==='success'?S.succeed('t'):S.fail('t')},k);
/* 몬스터 HP 준비 → 스킬 버튼 → 미니게임 결과 */
async function strike(p,o){await p.evaluate(o=>{const B=__r2battle.B;B.mons.forEach((m,i)=>{if(m.dead)return;if(o.kill==='all'||(o.kill||[]).includes(i))m.hp=1;else{m.maxHp=Math.max(m.maxHp,999);m.hp=Math.max(m.hp,999)}});__r2battle.refresh()},o);
 await p.click(`button.r2-use[data-s="${o.skill}"]`);await p.waitForSelector('.m2,.r2-mg',{timeout:15000});await force(p,o.mg||'success');await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000})}
const lastAtk=p=>p.evaluate(()=>{const L=__r2battle.B.log.filter(x=>x.t==='atk');return L[L.length-1]});
/* 몬스터 턴 → 방어(적당히) → 다시 내 차례 */
async function defend(p){await p.waitForFunction(()=>document.querySelector('.r2-def,.r2-defpause:not([hidden])')||(__r2battle.B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])')),null,{timeout:20000});
 if(!await p.$('.r2-def,.r2-defpause:not([hidden])'))return;   // 몬스터가 모두 얼어 있으면 방어 없이 내 차례
if(await p.$('.r2-defpause:not([hidden]) .r2-defgo:not([hidden])'))await p.click('.r2-defgo');
 await p.waitForFunction(()=>window.__r2def&&document.querySelector('.r2-def'),null,{timeout:10000});await p.evaluate(()=>{const S=__r2def;S.press(S.t0+S.windowMs*0.5);S.onTest()});
 await p.waitForFunction(()=>__r2battle.B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'),null,{timeout:20000})}
const G=p=>p.evaluate(async()=>{if(BP2.SAVE&&BP2.SAVE.idle)await BP2.SAVE.idle();const d=BP2.STORE.load(localStorage);return {lv:BP2.GROWTH.levelOf(d),exp:d.exp,hp:d.hp,mp:d.mp,owned:d.owned.slice(),skills:d.skills.slice(),kills:Object.assign({},d.kills),paid:Object.keys(d.paid).length}});

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();const allErrs=[];
 const SECT=process.env.SECT?new RegExp(process.env.SECT):null,on=k=>!SECT||SECT.test(k);
 try{
 /* ---------- M. 새 몬스터 수치 (사냥 화면·전투) ---------- */
 if(on('M')){const {p,ctx,errs}=await open(b,'sword',0);await p.evaluate(()=>{window.__r2auto=false;BP2.UI.startHunt('basic')});await p.waitForSelector('#r2fight');
  const t=await p.textContent('.r2-steps');
  check(/스켈레톤 · HP 12~15 · EXP 18/.test(t)&&/돌 골렘 · HP 16~20 · EXP 24/.test(t)&&/고블린 킹 · HP 22~26 · EXP 45/.test(t),'기본형 사냥 화면: 새 HP 범위·처치 경험치 표시 ('+t.replace(/\s+/g,' ').slice(0,160)+')');
  await p.screenshot({path:path.join(SHOT,'basic-hunt-1000.png'),fullPage:true});
  await p.evaluate(()=>{const d=BP2.STORE.load(localStorage),h=d.hunt;BP2.UI.battle(['slime','goblin','skeleton'],`${h.id}:${h.at}`,undefined,null,null,{mode:'basic',hid:h.id,at:h.at})});
  await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});
  const m=await p.evaluate(()=>__r2battle.B.mons.map(x=>({id:x.id,hp:x.hp,maxHp:x.maxHp,atk:x.atk})));
  const want={slime:[[8,10],[2,2]],goblin:[[9,12],[2,3]],skeleton:[[12,15],[3,3]]};
  check(m.every(x=>x.hp>=want[x.id][0][0]&&x.hp<=want[x.id][0][1]&&x.maxHp===x.hp&&J(x.atk)===J(want[x.id][1])),'전투 몬스터 HP·공격력이 확정 표 범위 '+J(m));
  allErrs.push(...errs);await ctx.close()}

 /* ---------- D. 4직업 × 4스킬 Lv10 피해·MP (엔진 결과 = 화면 미리보기 같은 공식) ---------- */
 if(on('D'))for(const cls of ['mage','archer','sword','tao']){const {p,ctx,errs}=await open(b,cls,LV(10),'all');
  await p.evaluate(()=>{BPX.go(BP2.UI.skillPick)});await p.waitForSelector('.r2-sk .r2-dmg');
  const pick=await p.evaluate(()=>[...document.querySelectorAll('.r2-sk')].map(e=>({id:e.dataset.s,dmg:e.querySelector('.r2-dmg').textContent,mgn:e.querySelector('.mgn').textContent})));
  const exp=await p.evaluate(()=>{const D=BP2.DATA,G=BP2.STORE.load(localStorage),c=BP2.RULES.cfg();return D.SKILLS.filter(s=>s.cls===G.cls).map(s=>({id:s.id,cost:BP2.MANA.cost(s,c,10),P:BP2.DMG.preview(s,{lv:10,weaponAtk:BP2.STORE.weaponAtk(G),rv:2,cfg:c})}))});
  const MPT={sub:0,main:9,power:17,ult:34};
  check(exp.every(x=>x.cost===MPT[BP2X(x.id)]),`[${cls}] Lv10 MP 비용 표 (주력 9·강화 17·궁극 34) `+J(exp.map(x=>[x.id,x.cost])));
  function BP2X(id){return id.endsWith('missile')||id.endsWith('shot')||id.endsWith('slash')||id.endsWith('ki')?'sub':/fireball|triple|_x$|lotus/.test(id)?'main':/bigfire|rain|earth|dragon/.test(id)?'power':'ult'}
  check(pick.every(x=>{const e=exp.find(y=>y.id===x.id);return new RegExp(`MP ${e.cost}\\b`).test(x.mgn)}),`[${cls}] 스킬 장착 화면 MP 표시 = 엔진 비용`);
  const s0=exp.find(x=>BP2X(x.id)==='sub').P.single.dmg;check(pick.some(x=>BP2X(x.id)==='sub'&&x.dmg.includes(`${s0[0]}${s0[0]===s0[1]?'':'~'+s0[1]}`)),`[${cls}] 장착 화면 보조 스킬 피해 = 미리보기 (${s0.join('~')})`);
  if(cls==='mage')await p.screenshot({path:path.join(SHOT,'skillpick-mage-lv10-1000.png'),fullPage:true});
  await hunt(p,['orc']);let bad=[];
  for(const x of exp){const mp0=await p.evaluate(()=>__r2battle.B.player.mp);const txt=await p.textContent(`button.r2-use[data-s="${x.id}"] .r2-mp`);
   await strike(p,{skill:x.id,kill:[]});const a=await lastAtk(p);
   const per=x.P.perShot?x.P.perShot[1]:x.P.single;
   const okHits=a.hits.every(h=>h.miss||(h.crit?per.crit&&h.dmg>=per.crit[0]&&h.dmg<=per.crit[1]:h.dmg>=per.dmg[0]&&h.dmg<=per.dmg[1]));
   if(!(a.outcome==='success'&&okHits&&a.mp.spent===x.cost&&mp0-a.mp.after===x.cost&&txt.includes(`MP ${x.cost}`)))bad.push({id:x.id,hits:a.hits,per,spent:a.mp.spent,cost:x.cost,txt});
   if(await p.evaluate(()=>__r2battle.B.phase==='monster'||document.querySelector('.r2-def,.r2-defpause:not([hidden])')))await defend(p);
   await p.evaluate(()=>{const B=__r2battle.B;B.player.mp=B.player.maxMp;B.player.hp=B.player.maxHp;__r2battle.refresh()})}   // 테스트 준비: 다음 스킬 검사를 위해 MP·HP 채움 (판정 계산 그대로)
  check(!bad.length,`[${cls}] Lv10 4스킬 실제 공격: 명중 피해가 미리보기 범위(일반/크리)·MP 차감 = 비용·버튼 MP 표시 `+J(bad).slice(0,600));
  allErrs.push(...errs);await ctx.close()}

 /* ---------- F. 약한 공격 MP 50% 올림 · 공격 시작 뒤 레벨업은 다음 공격부터 ---------- */
 if(on('F')){const {p,ctx,errs}=await open(b,'mage',LV(10),'all');await hunt(p,['orc']);
  await strike(p,{skill:'mage_fireball',kill:[],mg:'fail'});const a=await lastAtk(p);
  check((a.outcome==='weak'||a.outcome==='fail')&&a.mp.spent===5,'Lv10 주력(비용 9) 미니게임 실패: MP 5 차감 (50% 올림) '+J({o:a.outcome,mp:a.mp}));
  allErrs.push(...errs);await ctx.close()}
 if(on('L')){const {p,ctx,errs}=await open(b,'mage',LV(5)-12,'all');await hunt(p,['slime','orc']);
  const t0=await p.textContent('button.r2-use[data-s="mage_fireball"] .r2-mp'),g0=await G(p);
  await strike(p,{skill:'mage_missile',kill:[0]});await p.waitForFunction(()=>window.__r2lvup,null,{timeout:20000});await defend(p);
  const g1=await G(p),t1=await p.textContent('button.r2-use[data-s="mage_fireball"] .r2-mp'),B1=await p.evaluate(()=>({lv:__r2battle.B.player.lv,costLv:__r2battle.B.costLv()}));
  check(g0.lv===4&&g1.lv===5&&/MP 6/.test(t0)&&/MP 7/.test(t1)&&B1.lv===5&&B1.costLv===5,`전투 중 Lv4→5: 주력 버튼 MP 6 → 7, 엔진 레벨 5 (${t0} → ${t1})`);
  await p.evaluate(()=>{const B=__r2battle.B;B.player.mp=B.player.maxMp;__r2battle.refresh()});
  await strike(p,{skill:'mage_fireball',kill:[]});const a=await lastAtk(p);
  const P5=await p.evaluate(()=>BP2.DMG.preview(BP2.DATA.SKILL.mage_fireball,{lv:5,weaponAtk:1,rv:2,cfg:BP2.RULES.cfg()}).single);
  check(a.mp.spent===7&&a.hits.every(h=>h.crit?h.dmg>=P5.crit[0]&&h.dmg<=P5.crit[1]:h.dmg>=P5.dmg[0]&&h.dmg<=P5.dmg[1]),'레벨업 뒤 새 공격: Lv5 비용 7·Lv5 피해 범위 '+J({mp:a.mp,hits:a.hits,P5}));
  allErrs.push(...errs);await ctx.close()}

 /* ---------- S. 스켈레톤 첫 처치 → 주력 스킬 (보유만, 자동 장착 없음, 이 전투 스킬 그대로) · 연출 중 강제 종료 ---------- */
 if(on('S'))for(const cls of ['mage','archer','sword','tao']){const {p,ctx,errs}=await open(b,cls,0,[],{viewport:{width:390,height:844}});
  const main=await p.evaluate(cls=>{const s=BP2.DATA.dropSkillOf(cls,'main');return s&&s.id||s},cls);
  await hunt(p,['skeleton','skeleton'],{slow:true});const st=(await G(p)).owned[0];const btn0=await p.evaluate(()=>[...document.querySelectorAll('button.r2-use')].map(e=>e.dataset.s));
  // 보상 확정 전 (미니게임 중) 강제 종료 → 다시 열기: 스킬 없음, 전투 이어하기
  await p.click(`button.r2-use[data-s="${st}"]`);await p.waitForSelector('.m2,.r2-mg',{timeout:15000});const pre=await dump(p);
  {const R=await reopen(b,pre,{viewport:{width:390,height:844}});const g=await G(R.p);check(!g.owned.includes(main)&&!(g.kills.skeleton>0),`[${cls}] 보상 확정 전 종료 → 스킬·처치 없음`);allErrs.push(...R.errs);await R.ctx.close()}
  await force(p,'success');await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:20000}).catch(()=>{});
  // 처치되도록 첫 몬스터 HP 1 로 다시 (위 공격은 그대로 반영) → 한 번 더
  if(await p.evaluate(()=>__r2battle.B.phase!=='player'))await defend(p);
  await p.evaluate(()=>{window.__r2slow=true});
  await p.evaluate(()=>{const B=__r2battle.B;B.mons.forEach((m,i)=>{if(!m.dead){if(i===0)m.hp=1;else{m.maxHp=Math.max(m.maxHp,999);m.hp=999}}});B.target=B.mons[0].uid;__r2battle.refresh()});
  await p.click(`button.r2-use[data-s="${st}"]`);await p.waitForSelector('.m2,.r2-mg',{timeout:15000});await force(p,'success');
  await p.waitForFunction(()=>window.__r2skillGet,null,{timeout:25000});const sg=await p.evaluate(()=>window.__r2skillGet);
  const g1=await G(p);const ov=await p.evaluate(()=>{const e=document.querySelector('.r2-lvup');const r=e.getBoundingClientRect();return {t:e.textContent,in:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}});
  if(cls==='mage')await p.screenshot({path:path.join(SHOT,'skill-get-390.png')});
  const btn1=await p.evaluate(()=>[...document.querySelectorAll('button.r2-use')].map(e=>e.dataset.s));
  check(sg.length===1&&sg[0].id===main&&sg[0].first&&g1.owned.filter(x=>x===main).length===1&&J(g1.skills)===J([st])&&J(btn1)===J(btn0)&&g1.kills.skeleton===1,`[${cls}] 첫 스켈레톤 처치 → ${main} 보유 (자동 장착 없음, 이 전투 버튼 그대로) `+J({sg,owned:g1.owned,skills:g1.skills}));
  check(/새 스킬/.test(ov.t)&&ov.in,`[${cls}] 새 스킬 연출 문구·화면 안 (${ov.t.replace(/\s+/g,' ').slice(0,60)})`);
  const mid=await dump(p);   // 연출 중 강제 종료
  const R=await reopen(b,mid,{viewport:{width:390,height:844}});const g2=await G(R.p);
  await R.p.evaluate(()=>BPX.go(BP2.UI.basicHunt));await R.p.waitForSelector('#r2bgo',{timeout:15000});await R.p.click('#r2bgo');await R.p.waitForFunction(()=>window.__r2battle&&__r2battle.B,null,{timeout:20000});await sleep(1200);
  const g3=await G(R.p);const again=await R.p.evaluate(()=>window.__r2skillGet||null);
  check(g2.owned.filter(x=>x===main).length===1&&g3.owned.filter(x=>x===main).length===1&&g3.paid===g1.paid&&g3.kills.skeleton===1&&!again,`[${cls}] 연출 중 종료 → 다시 열기: 스킬 1개 그대로 (사라짐·중복·다시 굴림 없음)`);
  allErrs.push(...errs,...R.errs);await R.ctx.close();await ctx.close()}

 /* ---------- A. 광역 동시 처치: 스켈레톤 2마리 → 주력 스킬 1번만 ---------- */
 if(on('A')){const {p,ctx,errs}=await open(b,'mage',0,['mage_meteor']);await hunt(p,['skeleton','skeleton']);
  await strike(p,{skill:'mage_meteor',kill:'all'});await p.waitForFunction(()=>window.__r2skillGet,null,{timeout:25000});const sg=await p.evaluate(()=>window.__r2skillGet);const g=await G(p);
  check(sg.length===1&&sg[0].id==='mage_fireball'&&g.owned.filter(x=>x==='mage_fireball').length===1&&g.kills.skeleton===2,'메테오로 스켈레톤 2마리 동시 처치: 파이어볼 1번만, 처치 2 '+J({sg,owned:g.owned,kills:g.kills}));
  allErrs.push(...errs);await ctx.close()}

 /* ---------- K. 왕국에서 장착 → 주력·강화·궁극 사용 ---------- */
 if(on('K')){const {p,ctx,errs}=await open(b,'tao',LV(3),['tao_lotus','tao_dragon','tao_taiji']);
  await p.evaluate(()=>{const ST=BP2.STORE,ls=localStorage,d=ST.load(ls);ST.setSkills(d,['tao_ki'],BP2.RULES.cfg());ST.saveSafe(ls,d)});
  await p.evaluate(()=>BPX.go(BP2.UI.skillPick));await p.waitForSelector('.r2-sk[data-s="tao_lotus"]');
  for(const id of ['tao_lotus','tao_dragon','tao_taiji'])await p.click(`.r2-sk[data-s="${id}"]`);await p.click('#r2ok');await p.waitForSelector('.r2-king',{timeout:15000});
  const g=await G(p);check(J(g.skills)===J(['tao_ki','tao_lotus','tao_dragon','tao_taiji']),'왕국 스킬 장착: 4개 장착 저장 '+J(g.skills));
  await hunt(p,['golem']);const used=[];
  for(const id of ['tao_lotus','tao_dragon','tao_taiji']){await p.evaluate(()=>{const B=__r2battle.B;B.player.mp=B.player.maxMp;__r2battle.refresh()});await strike(p,{skill:id,kill:[]});const a=await lastAtk(p);used.push([id,a.mp.spent]);if(await p.evaluate(()=>__r2battle.B.phase!=='player'))await defend(p)}
  check(J(used)===J([['tao_lotus',6],['tao_dragon',12],['tao_taiji',23]]),'Lv3 주력·강화·궁극 사용: MP 6·12·23 차감 '+J(used));
  allErrs.push(...errs);await ctx.close()}

 /* ---------- W. 폭: 스킬 장착 화면·전투 스킬 줄·사냥 화면 가로 넘침 없음 ---------- */
 if(on('W'))for(const [nm,vp] of [['PC',{width:1000,height:900}],['320',{width:320,height:640}],['360',{width:360,height:740}],['390',{width:390,height:844}],['430',{width:430,height:932}]]){
  const touch=nm!=='PC';const {p,ctx,errs}=await open(b,'archer',LV(10),'all',{viewport:vp,ctx:touch?{hasTouch:true,isMobile:true}:{}});
  await p.evaluate(()=>BPX.go(BP2.UI.skillPick));await p.waitForSelector('.r2-sk .r2-dmg');
  const k=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,w:innerWidth,out:[...document.querySelectorAll('.r2-sk')].filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth+0.5}).length}));
  check(k.sw<=k.w&&!k.out,`[${nm}] 스킬 장착 화면(피해·MP 표시) 가로 넘침 없음 `+J(k));if(nm==='390'||nm==='320')await p.screenshot({path:path.join(SHOT,`skillpick-archer-${nm}.png`),fullPage:true});
  await hunt(p,['slime','goblin','skeleton']);
  const s=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,w:innerWidth,mp:[...document.querySelectorAll('button.r2-use .r2-mp')].map(e=>e.textContent),out:[...document.querySelectorAll('button.r2-use')].filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth+0.5}).length}));
  check(s.sw<=s.w&&!s.out&&J(s.mp)===J(['MP 0','MP 9','MP 17','MP 34']),`[${nm}] 전투 스킬 줄 Lv10 MP 0·9·17·34, 가로 넘침 없음 `+J(s));
  if(nm==='390')await p.screenshot({path:path.join(SHOT,'battle-skills-archer-lv10-390.png')});
  allErrs.push(...errs);await ctx.close()}
 }catch(e){console.log('  ✗ 예외 '+(e&&e.stack||e));check(false,'예외 없이 끝남')}
 check(!allErrs.length,'페이지 오류·콘솔 오류 없음 '+J(allErrs.slice(0,5)));
 await b.close();srv.kill();done('rpg2-skill-growth-ui')})();
