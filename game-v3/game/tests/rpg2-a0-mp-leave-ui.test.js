// Phase 28.7-3A0 (D2 승인): 공격 판정 저장 뒤 공격 연출 중 이탈 — MP 정책 독립 검사 3종 (브라우저, Chromium)
// CI 48768071216 의 final-qa '이탈 5-attack' 실패는 무작위 처치 승리 회복(최대 MP 의 10%)이 소모량과 같아 생긴 검사 기대값 오류였다
// (docs/rpg2-phase28-7-3a0-save-safety.md 17절). 무작위 몬스터 HP·피해에 기대 결과가 기대지 않도록 세 경우를 결정적으로 나눈다.
//   A 처치 없음 : 몬스터 HP·최대 HP 999. 저장 MP = 공격 전 MP − MANA.spend(성공, 공격 시작 레벨). 판정 1번, 사냥 진행 그대로
//   B 승리 회복 : Lv1·경험치 0·최대 MP 50, 몬스터 HP 1 (레벨업 없음 보장). 판정 저널 MP 45, 저장 MP 50 (승리 회복 1번), 보상·승리 기록 각 1번
//   C 레벨업    : 경험치 = 레벨업 직전, 몬스터 HP 1. 판정 저널 MP = 공격 전 − 시작 레벨 소모량, 레벨업, 새 최대 HP·MP 로 완전 회복
// 세 경우 모두: 공격 연출(stage attack) 시작 때 판정 저장 완료, 이탈 뒤·다시 불러오기 뒤 MP·HP·경험치·골드·레벨·보상·승리 기록·판정 ID 중복 없음.
// 실패하면 판정 전후 캐릭터 저장·전투 기록(판정 저널)·공통 저장 요청 순서·단계 기록을 출력한다.
// N(기본 1) 회 반복, ONLY=A|B|C 로 하나만. 집중 반복: N=100 (일반 CPU), taskset -c 0 (1코어)
const {chromium}=require('playwright');
const U=require('./_util'),{serve,check,done}=U;
const PORT=+process.env.PORT||8812,N=+process.env.N||1,ONLY=process.env.ONLY||'',J=x=>JSON.stringify(x),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const KEY='brainpark-rpg2-v1',BKEY='brainpark-rpg2-battle-v1',url=h=>`http://127.0.0.1:${PORT}/index.html#${h}`;
async function open(b){const ctx=await b.newContext({viewport:{width:1000,height:1000},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.goto(url('bptest&rpg2test'));await p.evaluate(()=>localStorage.clear());await p.reload();await p.fill('#nm','검증');await p.click('.age[data-a="8"]');await p.click('#start');await p.waitForSelector('.lhub,.r2-main,.r2-ccard',{timeout:15000});
 await p.evaluate(()=>{const ST=BP2.STORE,D=BP2.DATA,ls=localStorage;const d=ST.load(ls);ST.chooseClass(d,'mage',BP2.RULES.cfg());d.owned=D.SKILLS.filter(s=>s.cls==='mage').map(s=>s.id);ST.setSkills(d,D.CAT_ORDER.map(c=>D.SKILLS.find(s=>s.cls==='mage'&&s.cat===c).id),BP2.RULES.cfg());ST.save(ls,d)});
 return {p,ctx,errs}}
// 저장 요청 기록 + 단계 변화 때 판정 저장(commit) 완료 여부 기록 (판정에 영향 없음)
const watch=p=>p.evaluate(()=>{window.__txl=[];window.__cdone=false;window.__stl=[];const T=()=>Math.round(performance.now());
 if(!BP2.SAVE.__w){BP2.SAVE.__w=1;const t=BP2.SAVE.tx,r=BP2.SAVE.run;const st=()=>(window.__r2battle&&__r2battle.stage)||'-';
  BP2.SAVE.tx=(n,c)=>{__txl.push(n+'@'+st()+'@'+T());return t(n,c).then(x=>{__txl.push('/'+n+':'+(x&&x.ok?'ok':x&&x.why)+'@'+T());return x})};
  BP2.SAVE.run=(n,f)=>{__txl.push(n+'@'+st()+'@'+T());return r(n,f).then(x=>{const ok=x&&x.ok;__txl.push('/'+n+':'+(ok?'ok':x&&x.why)+'@'+T());if(n==='commit'&&ok)window.__cdone=true;return x})}}
 const o=window.__r2battle;let v=o.stage;try{Object.defineProperty(o,'stage',{configurable:true,enumerable:true,get(){return v},set(x){v=x;__stl.push(x+':'+(window.__cdone?'saved':'unsaved')+'@'+T())}});return true}catch(e){return false}});
const snap=p=>p.evaluate(([k,bk])=>{let d=null,bs=null;try{d=JSON.parse(localStorage.getItem(k))}catch(e){}try{bs=JSON.parse(localStorage.getItem(bk))}catch(e){}const X=window.__r2battle;
 return {d,bs:bs&&{id:bs.battleId,pend:bs.pend?{id:bs.pend.id,mp:bs.pend.ch&&bs.pend.ch.mp}:null,done:(bs.done||[]).map(e=>({id:e.id,mp:e.ch&&e.ch.mp,hp:e.ch&&e.ch.hp,pays:(e.ch&&e.ch.pays||[]).length,win:!!(e.ch&&e.ch.record&&e.ch.record.res==='win')}))},
  B:X&&{stage:X.stage,phase:X.B.phase,lv:X.B.player.lv,mp:X.B.player.mp,maxMp:X.B.player.maxMp,hp:X.B.player.hp,maxHp:X.B.player.maxHp,mons:X.B.mons.map(m=>({id:m.id,hp:m.hp}))}}},[KEY,BKEY]);
const brief=d=>d&&{lv:d.lv,exp:d.exp,mp:d.mp,hp:d.hp,gold:d.gold,hunt:d.hunt&&{id:d.hunt.id,at:d.hunt.at},jd:d.jd,paid:Object.keys(d.paid||{}).length,rec:Object.keys(d.rec||{}).filter(k=>k.startsWith('win:')).length};

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();const stats={A:{n:0,bad:0},B:{n:0,bad:0},C:{n:0,bad:0}};
try{const {p,ctx,errs}=await open(b);
 const startBasic=async()=>{await p.evaluate(()=>{window.__r2slow=true;window.__r2auto=false;window.__r2mg2pool=null;window.__r2mg2full=true;BPX.go(BP2.UI.forest)});await p.waitForSelector('[data-m="basic"]');await p.click('[data-m="basic"]');await p.waitForSelector('#r2fight,#r2bgo');
  // 앞 회차에서 떠난 전투가 남아 이어하기로 가면(28.7-1 정책), 검사 준비로만 전투 키·사냥을 비우고 새로 시작 (final-qa 와 같은 준비)
  if(await p.$('#r2bgo')){await p.evaluate(([k,bk])=>{localStorage.removeItem(bk);const d=JSON.parse(localStorage.getItem(k));d.hunt=null;localStorage.setItem(k,JSON.stringify(d));BPX.go(BP2.UI.forest)},[KEY,BKEY]);
   await p.waitForSelector('[data-m="basic"]');await p.click('[data-m="basic"]');await p.waitForSelector('#r2fight')}
  await p.click('#r2fight');await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000})};
 const force=()=>p.evaluate(()=>{const S=__m2.S;if(S.phase==='intro')S.start();if(S.phase==='memorize')S.toPlay();return S.succeed('t')});
 const stage=k=>p.waitForFunction(k=>window.__r2battle&&__r2battle.stage===k,k,{timeout:20000});
 const one=async(kind,i)=>{
  // 준비: 레벨·경험치 고정, HP·MP 가득 (null = 최대). 전투 키 비움 (검사 준비)
  await p.evaluate(([k,bk,kind])=>{localStorage.removeItem(bk);const G=BP2.GROWTH;const d=JSON.parse(localStorage.getItem(k));d.lv=1;d.exp=kind==='C'?G.totalExpForLevel(2)-1:0;d.hp=null;d.mp=null;d.hunt=null;localStorage.setItem(k,JSON.stringify(d))},[KEY,BKEY,kind]);
  await startBasic();
  await p.evaluate(kind=>{const X=__r2battle;X.B.mons.forEach(m=>{if(kind==='A'){m.hp=999;m.maxHp=999}else m.hp=1});X.refresh()},kind);
  const hooked=await watch(p);
  const s0=await snap(p);const d0=brief(s0.d);
  const exp=await p.evaluate(()=>{const D=BP2.DATA,c=BP2.RULES.cfg(),s=D.SKILLS.find(x=>x.id==='mage_fireball'),X=__r2battle,L=X.B.player.lv;
   return {cost:BP2.MANA.spend(s,'success',c,undefined,L),lv:L,maxMp:X.B.player.maxMp,winPct:c.recover.win.mp,nextMaxMp:BP2.STORE.maxMp(Object.assign({},BP2.STORE.load(localStorage),{lv:L+1}),c),nextMaxHp:BP2.STORE.maxHp(Object.assign({},BP2.STORE.load(localStorage),{lv:L+1}))}});
  await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForSelector('.m2 .m2-start');await force();await stage('attack');
  const s1=await snap(p);const atAttack=await p.evaluate(()=>({cdone:window.__cdone,stl:window.__stl.slice()}));
  await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.waitForSelector('.r2-king');await sleep(2600);
  const s2=await snap(p);const tx=await p.evaluate(()=>window.__txl.slice());
  await p.reload();await p.waitForSelector('.lhub,.r2-main',{timeout:15000});await p.evaluate(()=>BPX.go(BP2.UI.kingdom));await p.waitForSelector('.r2-king');await sleep(800);
  const s3=await snap(p);const d1=brief(s2.d),d2=brief(s3.d);
  // 공통
  const bid=s1.bs&&s1.bs.id,jn=s1.bs?s1.bs.done.concat(s1.bs.pend?[s1.bs.pend]:[]):[];const atk=jn.filter(e=>/:a\d+$/.test(e.id));
  const jdN=d1&&d1.jd&&d1.jd.b===bid?d1.jd.ids.filter(x=>atk.some(e=>e.id===x)).length:0;
  const stl=atAttack.stl,attackSt=stl.filter(x=>x.startsWith('attack:'));
  const c={hooked,attackSaved:attackSt.length>0&&attackSt.every(x=>x.includes(':saved@')),commitOnce:tx.filter(x=>x.startsWith('commit@')).length===1&&tx.filter(x=>x.startsWith('/commit:ok')).length===1,
   oneAtk:atk.length===1&&jdN===1,journalMp:atk[0]&&atk[0].mp,cost:exp.cost,lv0:exp.lv,costOk:exp.cost>0,
   reloadSame:J(d2)===J(d1)};
  let ok=c.hooked&&c.attackSaved&&c.commitOnce&&c.oneAtk&&c.costOk&&c.reloadSame&&c.journalMp===d0.mp-exp.cost&&s0.B.mp===d0.mp;
  if(kind==='A'){c.want={mp:d0.mp-exp.cost};ok=ok&&s1.B.mons.every(m=>m.hp>0)&&d1.mp===d0.mp-exp.cost&&d1.lv===d0.lv&&d1.exp===d0.exp&&d1.gold===d0.gold&&d1.paid===d0.paid&&d1.rec===d0.rec&&J(d1.hunt)===J(d0.hunt)}
  if(kind==='B'){const want=Math.min(exp.maxMp,c.journalMp+Math.round(exp.maxMp*exp.winPct));c.want={journal:45,mp:want,max:50};
   ok=ok&&exp.lv===1&&d0.exp===0&&exp.maxMp===50&&c.journalMp===45&&want===50&&d1.mp===50&&d1.lv===1&&s1.B.mons.every(m=>m.hp<=0)&&atk[0].win&&atk[0].pays===s1.B.mons.length
    &&d1.paid===d0.paid+s1.B.mons.length&&d1.rec===d0.rec+1&&d1.gold>d0.gold&&d1.exp>d0.exp&&d1.hunt.at===d0.hunt.at+1}
  if(kind==='C'){c.want={journal:d0.mp-exp.cost,mp:exp.nextMaxMp,hp:exp.nextMaxHp,lv:exp.lv+1};
   ok=ok&&d1.lv===exp.lv+1&&d1.mp===exp.nextMaxMp&&d1.hp===exp.nextMaxHp&&exp.nextMaxMp>exp.maxMp&&s1.B.mons.every(m=>m.hp<=0)&&atk[0].win&&d1.paid===d0.paid+s1.B.mons.length&&d1.rec===d0.rec+1&&d1.gold>d0.gold&&d1.exp>d0.exp}
  if(process.env.DUMP)console.log('  REC '+kind+' '+J({ok,c,d0,d1,stl}));
  stats[kind].n++;if(!ok){stats[kind].bad++;if(stats[kind].bad<=3)console.log('  DIAG '+kind+'#'+i+' '+J({c,d0,d1,d2,bs1:s1.bs,B0:s0.B,B1:s1.B,tx,stl}))}
  return ok};
 for(let i=0;i<N;i++)for(const k of ['A','B','C'])if(!ONLY||ONLY===k)await one(k,i);
 const lbl={A:'A 처치 없음: 저장 MP = 공격 전 − 소모량(공격 시작 레벨), 판정 1번, 사냥·경험치·골드 그대로',B:'B 승리 회복: Lv1 저널 MP 45 → 저장 MP 50 (회복 1번), 레벨업 없음, 보상·승리 기록 각 1번',C:'C 레벨업: 저널 MP = 공격 전 − 시작 레벨 소모량, 레벨업 1번, 새 최대 HP·MP 완전 회복, 보상 1번'};
 for(const k of ['A','B','C'])if(stats[k].n)check(stats[k].bad===0,`[A0 MP] ${lbl[k]}; 공격 연출 시작 전 판정 저장 완료, 이탈·다시 불러오기 뒤 중복 없음 (${stats[k].n-stats[k].bad}/${stats[k].n})`);
 check(!errs.length,'[A0 MP] 페이지 오류 없음 '+errs.slice(0,3).join(' | '));
 if(N>1)console.log('STATS '+J(stats));
 await ctx.close()}
catch(e){check(false,'[A0 MP] 실행 오류 '+e.message.split('\n')[0])}
finally{await b.close();srv.kill();done('rpg2-a0-mp-leave-ui')}})();
