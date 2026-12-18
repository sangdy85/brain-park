// Phase 28.7-3A0 MP 차감 누락 후보 진단 (CI 단계 아님). CI 48768071216 의 rpg2-final-qa-ui '이탈 5-attack' 실패 조사용.
// 같은 흐름(결과 연출 중 이탈 → 남은 전투로 '이어하기' 안내 → 테스트 준비로 전투 키·사냥 비우기 → 새 사냥 → 공격 연출 중 이탈)을 반복하며
// 공격 전·판정 저장 직후·이탈 뒤의 값을 기록한다. 결정적 변형:
//   MODE=flow   : final-qa 와 같은 순서 (4-result 이탈 뒤 5-attack), 처치 여부는 무작위
//   MODE=nokill : 몬스터 HP 를 크게 두어 처치·레벨업 없음 (MP 는 정확히 소모량만큼 줄어야 함)
//   MODE=kill   : 레벨업 없이 처치 (몬스터 HP 1, 경험치 0) → 승리 → 승리 10% 회복 (MP = 소모 뒤 + 최대의 10%, 최대 넘지 않음)
//   MODE=levelup: 경험치를 레벨업 직전(49)으로, 몬스터 HP 1 → 처치 → 레벨업 완전 회복 (MP = 새 최대 MP)
//   MODE=fresh  : flow 와 같되 매 회차 Lv1·경험치 0 으로 되돌림 (final-qa 의 새 캐릭터 조건). qaFail = final-qa 5-attack 판정을 그대로 적용했을 때 실패 수
// OLD=1: 공통 저장 모듈이 없는 예전 코드(ROOT)에서도 돌도록 요청 기록을 건너뜀
// N(기본 10) 회. 결과: 한 줄 JSON 요약 + 기대와 다른 회차의 전체 기록
const {chromium}=require('playwright');const U=require('./_util');
const ROOT=process.env.ROOT||U.ROOT,PORT=+process.env.PORT||8841,N=+process.env.N||10,MODE=process.env.MODE||'flow',J=JSON.stringify,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const BP2SAVE_OLD=ROOT!==U.ROOT;const KEY='brainpark-rpg2-v1',url=h=>`http://127.0.0.1:${PORT}/index.html#${h}`;
async function open(b){const ctx=await b.newContext({viewport:{width:1000,height:1000},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(url('bptest&rpg2test'));await p.evaluate(()=>localStorage.clear());await p.reload();await p.fill('#nm','검증');await p.click('.age[data-a="8"]');await p.click('#start');await p.waitForSelector('.lhub,.r2-main,.r2-ccard',{timeout:15000});
 await p.evaluate(()=>{const ST=BP2.STORE,D=BP2.DATA,ls=localStorage;const d=ST.load(ls);ST.chooseClass(d,'mage',BP2.RULES.cfg());d.owned=D.SKILLS.filter(s=>s.cls==='mage').map(s=>s.id);ST.setSkills(d,D.CAT_ORDER.map(c=>D.SKILLS.find(s=>s.cls==='mage'&&s.cat===c).id),BP2.RULES.cfg());ST.save(ls,d)});
 await p.evaluate(()=>{window.__txl=[];if(!BP2.SAVE)return;const t=BP2.SAVE.tx,r=BP2.SAVE.run;const st=()=>(window.__r2battle&&__r2battle.stage)||'-';const T=()=>Math.round(performance.now());
  BP2.SAVE.tx=(n,c)=>{__txl.push(n+'@'+st()+'@'+T());return t(n,typeof c==='function'?(...a)=>{__txl.push('+'+n+'@'+T());return c(...a)}:c).then(x=>{__txl.push('/'+n+':'+(x.ok?'ok':x.why)+'@'+T());return x})};
  const sI=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='brainpark-rpg2-v1')__txl.push('W'+(BP2.SAVE.inBody&&BP2.SAVE.inBody()?'in':'OUT')+'@'+T());return sI.call(this,k,v)};
  BP2.SAVE.run=(n,f)=>{__txl.push(n+'@'+st()+'@'+T());return r(n,(...a)=>{__txl.push('+'+n+'@'+T());return f(...a)}).then(x=>{__txl.push('/'+n+':'+(x&&x.ok?'ok':x&&x.why)+'@'+T());return x})}});
 return {p,ctx,errs}}
const snap=p=>p.evaluate(k=>{let d=null,bs=null;try{d=JSON.parse(localStorage.getItem(k))}catch(e){}try{bs=JSON.parse(localStorage.getItem('brainpark-rpg2-battle-v1'))}catch(e){}
 const X=window.__r2battle;return {t:Math.round(performance.now()),char:d&&{lv:d.lv,exp:d.exp,mp:d.mp,hp:d.hp,hunt:d.hunt&&d.hunt.id,at:d.hunt&&d.hunt.at,jd:d.jd,paid:Object.keys(d.paid||{}).length,sf:d.sf},
  bs:bs&&{id:bs.battleId,mp:bs.B&&bs.B.player&&bs.B.player.mp,phase:bs.B&&bs.B.phase,pend:bs.pend&&bs.pend.id,done:(bs.done||[]).map(e=>e.id+':'+(e.ch&&e.ch.mp)),hunt:bs.hunt&&bs.hunt.hid},
  B:X&&{stage:X.stage,lv:X.B.player.lv,mp:X.B.player.mp,maxMp:X.B.player.maxMp,dead:X.B.mons.filter(m=>m.dead).map(m=>m.id),phase:X.B.phase}}},KEY);
(async()=>{const srv=await U.serve(PORT,ROOT);const b=await chromium.launch();const out=[];let bad=0;try{
 const {p,ctx,errs}=await open(b);
 const fill=()=>p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;if(B.player.maxMp!=null)B.player.mp=B.player.maxMp;__r2battle.refresh()});
 const force=k=>p.evaluate(k=>{const S=__m2.S;if(S.phase==='intro')S.start();if(S.phase==='memorize')S.toPlay();return k==='success'?S.succeed('t'):S.fail('t')},k);
 const stage=k=>p.waitForFunction(k=>window.__r2battle&&__r2battle.stage===k,k,{timeout:20000});
 const startBasic=async()=>{let redir=false;await p.evaluate(()=>{window.__r2slow=true;window.__r2auto=false;window.__r2mg2pool=null;window.__r2mg2full=true;BPX.go(BP2.UI.forest)});await p.waitForSelector('[data-m="basic"]');await p.click('[data-m="basic"]');await p.waitForSelector('#r2fight,#r2bgo');
  if(await p.$('#r2bgo')){redir=true;await p.evaluate(()=>{localStorage.removeItem('brainpark-rpg2-battle-v1');const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.hunt=null;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));BPX.go(BP2.UI.forest)});
   await p.waitForSelector('[data-m="basic"]');await p.click('[data-m="basic"]');await p.waitForSelector('#r2fight')}
  await p.click('#r2fight');await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});await fill();return redir};
 const leave=async()=>{const t=await p.evaluate(()=>{BPX.go(BP2.UI.kingdom);return Math.round(performance.now())});await p.waitForSelector('.r2-king');return t};
 for(let i=0;i<N;i++){
  if(MODE==='fresh')await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.lv=1;d.exp=0;d.hp=null;d.mp=null;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))});
  if(MODE==='flow'||MODE==='fresh'){await startBasic();await p.evaluate(()=>{window.__txl.length=0});await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2 .m2-start');await force('success');await p.waitForFunction(()=>__m2.S.result);await leave();await sleep(2600)}
  // 테스트 준비: 공격 전 레벨·경험치 고정 (levelup = 49, 나머지 = 그대로 두되 Lv1 유지용으로 0)
  if(MODE!=='flow'&&MODE!=='fresh')await p.evaluate(m=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.lv=1;d.exp=m==='levelup'?49:0;d.hp=null;d.mp=null;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))},MODE);
  const redir=await startBasic();await p.evaluate(()=>{window.__txl.length=0});
  if(MODE==='nokill')await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>{m.hp=999;m.maxHp=999})});
  if(MODE==='levelup'||MODE==='kill')await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>m.hp=1)});
  const s0=await snap(p);
  await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2 .m2-start');await force('success');await stage('attack');
  const s1=await snap(p);const tl=await leave();await sleep(2600);const s2=await snap(p);const tx=await p.evaluate(()=>window.__txl.slice());
  const lvUp=s1.char&&s0.char&&s1.char.lv>s0.char.lv,win=s1.B.phase==='win';
  const entryMp=s1.bs&&s1.bs.done&&s1.bs.done.length?+s1.bs.done[s1.bs.done.length-1].split(':').pop():null,cost=s0.B.mp-entryMp;
  // 기대 (정책): 판정 기록 MP = 공격 전 MP - 소모량. 저장 MP = 레벨업이면 새 최대(완전 회복), 아니고 승리면 min(최대, 기록 MP + 최대의 10%), 아니면 기록 MP. 이탈 뒤 그대로
  const maxMp0=s0.B.maxMp,maxMp1=s1.B.maxMp;const expect=lvUp?maxMp1:win?Math.min(maxMp0,entryMp+Math.round(maxMp0*0.1)):entryMp;
  const ok=cost>0&&s1.char.mp===expect&&s2.char.mp===s1.char.mp;const ev=tx.map(e=>{const m=e.match(/^([+\/]?)([^@:]+)(?::([^@]+))?@(?:([^@]+)@)?(\d+)$/);return m?{k:m[1]||(m[2][0]==='W'?'w':'q'),n:m[2],r:m[3],t:+m[5]}:{k:'?',n:e}});
  const cEnd=ev.find(e=>e.k==='/'&&e.n==='commit');let depth=0,overlap=0;for(const e of ev){if(e.k==='+'){depth++;if(depth>1)overlap++}if(e.k==='/')depth=Math.max(0,depth-1)}
  const order={commitDone:!!cEnd&&cEnd.r==='ok',leaveAfterCommit:!!cEnd&&tl>=cEnd.t,writesOut:ev.filter(e=>e.n==='WOUT').length,writesIn:ev.filter(e=>e.n==='Win').length,overlap,notOk:ev.filter(e=>e.k==='/'&&e.r!=='ok').map(e=>e.n+':'+e.r),after:ev.filter(e=>cEnd&&e.k==='q'&&e.t>cEnd.t).map(e=>e.n)};
  const qaPass=s2.char.mp===s1.B.mp&&s2.char.mp<s0.char.mp;const kind=lvUp?'levelup':win?'kill-win':s1.B.dead.length?'kill':'nokill';
  const rec={i,mode:MODE,redir,ok,qaPass,order,kind,expect,entryMp,cost,lvUp,kills:s1.B.dead,mp:{B0:s0.B.mp,char0:s0.char.mp,B1:s1.B.mp,char1:s1.char.mp,bs1:s1.bs&&s1.bs.mp,char2:s2.char.mp},lv:[s0.char.lv,s1.char.lv,s2.char.lv],exp:[s0.char.exp,s1.char.exp,s2.char.exp],
   ids:{hunt:[s0.char.hunt,s1.char.hunt,s2.char.hunt],battle:s1.bs&&s1.bs.id,jd:s1.char.jd,pend:s1.bs&&s1.bs.pend,done:s1.bs&&s1.bs.done},leaveAt:tl,t:[s0.t,s1.t,s2.t],tx};
  if(!ok)bad++;out.push(rec)}
 console.log('ERRS '+J(errs.slice(0,3)));await ctx.close()}catch(e){console.log('EXC '+e.message.split('\n')[0])}finally{await b.close();srv.kill();
  const sum={mode:MODE,n:out.length,bad,redir:out.filter(r=>r.redir).length,kinds:out.reduce((a,r)=>(a[r.kind]=(a[r.kind]||0)+1,a),{}),sameAsStart:out.filter(r=>r.mp.char2===r.mp.B0).length,sameAsStartKinds:out.filter(r=>r.mp.char2===r.mp.B0).reduce((a,r)=>(a[r.kind]=(a[r.kind]||0)+1,a),{}),costs:[...new Set(out.map(r=>r.cost))],byLv:out.reduce((a,r)=>{const k='Lv'+r.lv[0]+':'+r.kind;a[k]=(a[k]||0)+1;return a},{}),qaFail:out.filter(r=>!r.qaPass).length,qaFailKinds:out.filter(r=>!r.qaPass).reduce((a,r)=>(a[r.kind]=(a[r.kind]||0)+1,a),{}),order:BP2SAVE_OLD?null:{commitDone:out.filter(r=>r.order.commitDone).length,leaveAfterCommit:out.filter(r=>r.order.leaveAfterCommit).length,writesOut:out.reduce((a,r)=>a+r.order.writesOut,0),writesIn:out.reduce((a,r)=>a+r.order.writesIn,0),overlap:out.reduce((a,r)=>a+r.order.overlap,0),notOk:[...new Set(out.flatMap(r=>r.order.notOk))],afterCommit:[...new Set(out.flatMap(r=>r.order.after))]}};
  console.log('SUM '+J(sum));for(const r of out.filter(r=>!r.ok).slice(0,5))console.log('BAD '+J(r));if(out[0])console.log('EX '+J(out[0]))}})();
