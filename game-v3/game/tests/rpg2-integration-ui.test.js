// Phase 27.5-6 통합 검사 (브라우저 에뮬레이션, Chromium)
// [메인] 신규 메인 화면(테스트 진입 #bptest&r2main): 신규·기존 사용자, 탐색 중 회복·사냥 초기화·보상 중복 없음, 기존 메뉴 숨김, 운영 기본 화면 그대로
// [통합] 테스트 전용 통합 경로(__r2mg2full=true, 강제 게임 없음)로 실제 전투에서 15종 무작위 출제:
//        4직업 × 4등급 × (성공·실패·시간 초과·포기) → MP 1번만·크리/효과·단일/다중 대상·방어 게이지·보상 1번만, 기존 8종 화면 미사용, 직전 반복 0
//        생성 실패·준비 미완료 → 기존 8종으로 돌아가지 않고 MP·이력 그대로 스킬 선택으로
// [안전] 스킬 중복 선택, 미니게임 중 몬스터 공격 정지, 화면 이탈 정리(미니게임·방어 게이지), 테스트 전체 스킬 모드가 보유 스킬을 저장하지 않음
// [사냥] 기본형 5회 전투·탐험형(이동·전투·60초 재등장) 처음부터 끝까지
// [화면] 320/360/390/430 + PC: 메인·처음 설정·왕국·사냥·미니게임 C안 넘침·이중 스크롤 / 새로고침 / 서비스워커 갱신·옛 캐시 삭제·오프라인
// 미니게임 결과는 세션 함수(S.succeed·fail·giveUp·deadline)로 정한다: 게임별 실제 풀이는 각 게임 UI 검사(puzzles·memory·physics·lang)가 맡는다.
let window_expSkill=[];const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const U=require('./_util'),{serve,check,done,ROOT}=U;
const PORT=+process.env.PORT||8806,SHOTS=process.env.SHOTS||'';
const shot=async(p,n)=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,n+'.png')})}};
const J=x=>JSON.stringify(x);const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const KEY='brainpark-rpg2-v1',OLD='brainpark-v2';
const url=h=>`http://127.0.0.1:${PORT}/index.html#${h}`;
async function open(b,hash,o={}){const ctx=o.ctx||await b.newContext({viewport:o.viewport||{width:900,height:1100},serviceWorkers:o.sw?'allow':'block',...(o.device||{})});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.goto(url(hash));if(!o.keep){await p.evaluate(()=>localStorage.clear());if(o.seed)await p.evaluate(([k,v,k2,v2])=>{localStorage.setItem(k,v);if(v2)localStorage.setItem(k2,v2)},o.seed);await p.reload()}
 return {p,ctx,errs}}
const save=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),KEY);
const vis=(p,sel)=>p.evaluate(s=>{const e=document.querySelector(s);return !!(e&&e.offsetParent!==null)},sel);
const overflowX=p=>p.evaluate(()=>{const d=document.documentElement;return d.scrollWidth-d.clientWidth});

/* 결과 정하기: 외우기 단계면 풀이로 넘긴 뒤 */
const force=(p,kind)=>p.evaluate(k=>{const S=__m2.S;if(S.phase==='intro')S.start();if(S.phase==='memorize')S.toPlay();
 if(k==='success')return S.succeed('t');if(k==='fail')return S.fail('t');if(k==='giveup')return S.giveUp();
 if(k==='timeout'){if(S.deadline==null)return 'nodeadline';S.deadline=0;S.tick();return S.result==='timeout'}},kind);
async function settle(p){await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(document.querySelector('.r2-def')&&window.__r2def&&!window.__r2def.result)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000});
 const def=await p.evaluate(()=>{const S=window.__r2def;if(window.__r2battle.B.phase==='monster'&&S&&!S.result&&document.querySelector('.r2-def')){S.press(S.t0+S.windowMs*0.5);S.onTest();return true}return false});
 await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(B.phase==='player'&&document.querySelector('button.r2-use:not([disabled])'))},null,{timeout:30000});return def}
async function startBattle(p,ids,key){await p.evaluate(([ids,key])=>{window.__r2end=undefined;BP2.UI.battle(ids,key,res=>{window.__r2end=res;BPX.go(BP2.UI.kingdom)})},[ids,key]);
 await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000})}
const fill=p=>p.evaluate(()=>{const B=__r2battle.B;B.player.hp=B.player.maxHp;if(B.player.maxMp!=null)B.player.mp=B.player.maxMp;__r2battle.refresh()});
const equipAll=(p,cls)=>p.evaluate(cls=>{const D=BP2.DATA,ST=BP2.STORE,ls=localStorage;const d=ST.load(ls);if(d.cls!==cls){d.cls=null;ST.chooseClass(d,cls,BP2.RULES.cfg())}   /* 테스트 준비 (사용자 경로로는 직업을 바꿀 수 없음) */
 const ids=D.CAT_ORDER.map(c=>D.SKILLS.find(s=>s.cls===cls&&s.cat===c).id);const r=ST.setSkills(d,ids,BP2.RULES.cfg());ST.save(ls,d);return r.ok?ids:null},cls);

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();
try{
 /* ================= [메인] ================= */
 // 1) 운영 기본 화면은 그대로: #bptest·주소 없음 모두 학습 왕국(새 메인 아님), LIVE·MAIN 꺼짐
 {const o=await open(b,'bptest');const p=o.p;await p.fill('#nm','기본');await p.click('.age[data-a="7"]');await p.click('#start');await p.waitForSelector('.lhub');
  const st=await p.evaluate(()=>({main:!!document.querySelector('.r2-main'),mainOn:BP2.UI.mainOn(),MAIN:BP2.UI.MAIN.enabled,live:BP2.MG2.LIVE.enabled,liveOn:BP2.MG2.liveEnabled(),mode:BP2.UI.mg2Mode(),ready:BP2.MG2.readiness().ready,impl:BP2.MG2.readiness().implemented,cls:document.body.classList.contains('r2main')}));
  check(!st.main&&!st.mainOn&&st.MAIN===false&&!st.cls,'운영 기본 화면은 학습 왕국 그대로 (MAIN.enabled=false, 새 메인 아님) '+J(st));
  check(st.live===false&&st.liveOn===false&&st.mode===null,'LIVE.enabled=false·운영 출제는 기존 8종 (mg2Mode=null)');
  check(st.ready&&st.impl===15,'브라우저 readiness: 15종·화면 포함 준비 완료 (운영 활성화는 별도 승인)');
  const o2=await open(b,'',{ctx:o.ctx,keep:true});await o2.p.waitForSelector('.lhub');check(!(await o2.p.$('.r2-main')),'일반 주소(테스트 표시 없음)도 학습 왕국 그대로');
  check(!o.errs.length&&!o2.errs.length,'운영 화면 오류 없음 '+o.errs.concat(o2.errs).slice(0,3).join(' | '));await o.ctx.close()}

 // 2) 신규 사용자: 이름·나이 → 직업 → 기본 스킬 → 메인. 학습 왕국·기존 RPG·학습 별·코인·연습 메뉴 없음
 {const o=await open(b,'bptest&r2main');const p=o.p;
  await p.waitForSelector('#nm');check(!(await p.$('.lhub')),'처음 설정 화면 (학습 왕국 안 보임)');await shot(p,'i-setup');
  await p.fill('#nm','하늘');await p.click('.age[data-a="8"]');await p.click('#start');
  await p.waitForSelector('.r2-ccard');check(!(await p.$('.r2-back')),'처음 직업 고르기: 뒤로 가기 없음 (학습 왕국으로 가지 않음)');
  await p.click('.r2-ccard[data-c="archer"]');await p.waitForSelector('#r2ok');
  const sk=await p.evaluate(()=>({ok:document.querySelector('#r2ok').textContent,back:(document.querySelector('.r2-back')||{}).textContent,eq:[...document.querySelectorAll('.r2-sk.on')].map(x=>x.dataset.s)}));
  check(/시작/.test(sk.ok)&&/메인/.test(sk.back)&&sk.eq.length===1,'기본 스킬 1개 장착 상태로 시작 버튼 '+J(sk));
  await p.click('#r2ok');await p.waitForSelector('.r2-main');await shot(p,'i-main-new');
  const m=await p.evaluate(()=>({big:[...document.querySelectorAll('.r2-big')].map(x=>x.dataset.nav),lhub:!!document.querySelector('.lhub,#lrpg,#lrpg2'),pills:[...document.querySelectorAll('.top .pill')].filter(x=>x.offsetParent!==null).map(x=>x.id||x.textContent.trim()),sub:document.querySelector('#r2sub').hidden,txt:document.querySelector('.r2-main').textContent}));
  check(J(m.big)===J(['kingdom','hunt']),'메인 화면 핵심 메뉴 2개: 왕국 건설·몬스터 사냥 '+J(m.big));
  check(!m.lhub&&!/학습|수학|별|코인|연습/.test(m.txt),'메인에 학습 왕국·수학 RPG·학습 별·코인·연습 없음');
  check(J(m.pills)===J(['soundBtn']),'위쪽 막대: 학습 별·코인 표시 숨김 (소리만) '+J(m.pills));
  check(m.sub===true,'보조 메뉴(프로필·설정)는 접혀 있음');
  await p.click('#r2more');check(await vis(p,'#r2prof')&&await vis(p,'#r2opt'),'더보기: 이름·나이 바꾸기·소리·화면 설정');
  await p.click('#r2opt');const md=await p.waitForSelector('.modal',{timeout:3000}).then(()=>true).catch(()=>false);check(md,'설정 창 열림');
  if(md)await p.evaluate(()=>document.querySelector('.modal').remove());
  await p.click('#r2prof');await p.waitForSelector('#nm');await p.click('#start');await p.waitForSelector('.r2-main');check(true,'프로필 → 처음 설정 → 메인으로 복귀');
  // 왕국: 상태·직업·스킬 장착·골드·경험치·사냥 상태, 연습·학습 왕국 버튼 없음
  await p.click('[data-nav="kingdom"]');await p.waitForSelector('.r2-king');
  const k=await p.evaluate(()=>({back:document.querySelector('.r2-back').textContent,nav:[...document.querySelectorAll('.r2-king [data-nav]')].map(x=>x.dataset.nav),chips:document.querySelector('.r2-kinfo').textContent,build:!!document.querySelector('.r2-build')}));
  check(/메인/.test(k.back)&&!/학습/.test(k.back),'왕국 뒤로 가기: 학습 왕국 대신 메인 '+k.back);
  check(!k.nav.includes('practice')&&k.nav.includes('skills')&&k.nav.includes('cls')&&k.nav.includes('hunt'),'왕국 메뉴: 스킬 장착·직업·사냥 (미니게임 연습 없음) '+J(k.nav));
  check(/Lv/.test(k.chips)&&/HP/.test(k.chips)&&/경험치/.test(k.chips),'왕국: 상태·경험치 표시');await shot(p,'i-kingdom');
  await p.click('[data-nav="skills"]');await p.waitForSelector('#r2ok');check(/왕국/.test(await p.textContent('#r2ok')),'왕국에서 스킬 장착 → 왕국으로');await p.click('#r2ok');await p.waitForSelector('.r2-king');
  await p.click('.r2-back');await p.waitForSelector('.r2-main');
  await p.click('[data-nav="hunt"]');await p.waitForSelector('.r2-world');check(/메인/.test(await p.textContent('.r2-back'))&&!!(await p.$('[data-p="forest"]')),'몬스터 사냥 → 월드맵 (모험가의 숲 표시, 뒤로: 메인) — Phase 27.6 월드맵 유지');
  await p.click('[data-p="forest"]');await p.waitForSelector('[data-m="basic"]');check(/월드맵/.test(await p.textContent('.r2-back')),'월드맵 → 모험가의 숲 → 사냥 방식 고르기 (뒤로: 월드맵)');await shot(p,'i-hunt');
  check(!o.errs.length,'신규 사용자 흐름 오류 없음 '+o.errs.slice(0,3).join(' | '));
  // 3) 탐색만으로 회복·사냥 초기화·보상 없음 (저장이 바이트 단위로 같음)
  await p.click('[data-m="basic"]');await p.waitForSelector('#r2fight');
  await p.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));d.hp=3;d.gold=17;localStorage.setItem(k,JSON.stringify(d))},KEY);
  const before=await p.evaluate(k=>localStorage.getItem(k),KEY);
  await p.evaluate(()=>BPX.go(BP2.UI.main));await p.waitForSelector('.r2-main');check(/이어하기/.test(await p.textContent('[data-nav="hunt"]')),'메인: 진행 중인 사냥 표시');
  for(const nv of ['kingdom','__back','hunt','__back','kingdom','skills']){if(nv==='__back'){await p.click('.r2-back');await p.waitForSelector('.r2-main')}else{await p.click(`[data-nav="${nv}"]`);await sleep(80)}}
  await p.evaluate(()=>BPX.go(BP2.UI.main));await p.waitForSelector('.r2-main');
  check(await p.evaluate(k=>localStorage.getItem(k),KEY)===before,'메인·왕국·사냥·스킬 화면 오가기: 저장 변화 없음 (회복·사냥 초기화·보상 없음)');
  // 사냥 메뉴: 진행 중이면 이어하기, 새로 시작은 두 번 눌러야
  await p.click('[data-nav="hunt"]');await p.waitForSelector('.r2-world');check(/사냥 진행 중/.test(await p.textContent('[data-p="forest"]')),'월드맵: 모험가의 숲에 사냥 진행 중 표시');await p.click('[data-p="forest"]');await p.waitForSelector('#r2resume');await p.click('[data-m="explore"]');await sleep(80);
  check(await p.evaluate(k=>localStorage.getItem(k),KEY)===before&&await p.$('.r2-mode.armed'),'진행 중 사냥: 새로 시작 첫 번째 누름은 확인만 (초기화 안 함)');
  await p.click('#r2resume');await p.waitForSelector('#r2fight');check((await save(p)).hp===3,'이어서 사냥: 회복 없이 그대로 (HP 3)');
  // 새로고침해도 이어하기
  await p.reload();await p.waitForSelector('.r2-main');check(/이어하기/.test(await p.textContent('[data-nav="hunt"]'))&&(await save(p)).hp===3,'새로고침 → 메인, 사냥·HP 그대로');
  await o.ctx.close()}

 // 4) 기존 사용자: 기존 저장(이름·나이·학습·옛 RPG)과 rpg2 저장 그대로, 옛 코인·장비·레벨은 바꾸지 않음
 {const old=J({name:'기존이',age:9,sound:true,day:'',run:{},carry:{},coins:321,rpg:null,learn:{x:1}});
  const r2=J({v:1,cls:'tao',lv:3,exp:40,gold:99,hp:20,mp:null,owned:['tao_talisman'],skills:['tao_talisman'],eq:{},drops:[{id:'x'}],paid:{a:1},hist:{},kills:{slime:2},hunt:null,kingdom:{v:0,buildings:[]}});
  const o=await open(b,'bptest&r2main',{seed:[OLD,old,KEY,r2]});const p=o.p;await p.waitForSelector('.r2-main,.r2-ccard,#nm',{timeout:10000});
  const s=await p.evaluate(([a,b2])=>({main:!!document.querySelector('.r2-main'),txt:(document.querySelector('.r2-main')||{}).textContent||'',old:localStorage.getItem(a),r2:JSON.parse(localStorage.getItem(b2))}),[OLD,KEY]);
  check(s.main&&/기존이/.test(s.txt)&&/Lv 3/.test(s.txt)&&/99/.test(s.txt),'기존 사용자: 이름·직업·레벨·골드 그대로 메인 '+s.txt.slice(0,80));
  // 기존 앱은 켤 때 옛 RPG 저장에 빠진 기본값을 채운다 (rpgInit, 원래 동작). 신규 메인으로 열어도 운영 화면으로 열 때와 같은 결과여야 한다
  const oo=JSON.parse(s.old);const o0=await open(b,'bptest',{seed:[OLD,old,KEY,r2]});await o0.p.waitForSelector('.lhub');const base=await o0.p.evaluate(k=>localStorage.getItem(k),OLD);await o0.ctx.close();
  check(oo.coins===321&&oo.name==='기존이'&&oo.age===9,'기존 brainpark-v2: 코인·이름·나이 변환 없이 그대로');
  check(s.old===base,'신규 메인으로 열어도 brainpark-v2 는 운영 화면으로 열 때와 같음 (추가 변환 없음)');
  check(s.r2.gold===99&&s.r2.lv===3&&s.r2.drops.length===1&&s.r2.kills.slime===2,'brainpark-rpg2-v1 그대로 (골드·레벨·장비 상자·처치 수)');
  check(!o.errs.length,'기존 사용자 오류 없음 '+o.errs.slice(0,3).join(' | '));await o.ctx.close()}

 /* ================= [통합] 15종 전체 무작위 (테스트 전용 경로) ================= */
 const o=await open(b,'bptest&rpg2test');const p=o.p;await p.fill('#nm','통합');await p.click('.age[data-a="7"]');await p.click('#start');await p.waitForSelector('.lhub');
 await p.evaluate(()=>{window.__r2mg2full=true;window.__r2auto=true;BP2.UI.enter()});await p.waitForSelector('.r2-ccard');
 check(await p.evaluate(()=>BP2.UI.mg2Mode())==='full','테스트 전용 통합 경로 (mg2Mode=full, 강제 게임 목록 없음)');
 // 스킬 안내: 15종 무작위·등급=복잡도·나이=내용, 이름·피해·MP·크리·효과 문구 유지
 await p.click('.r2-ccard[data-c="mage"]');await p.waitForSelector('.r2-sk');
 const tx=await p.evaluate(()=>({lead:document.querySelector('.r2-lead').textContent,cards:[...document.querySelectorAll('.r2-sk')].map(x=>({n:x.querySelector('b').textContent,mg:x.querySelector('.mgn').textContent,dm:x.querySelectorAll('small')[0].textContent}))}));
 check(/15종/.test(tx.lead)&&/복잡/.test(tx.lead)&&/나이/.test(tx.lead),'스킬 장착 안내: 15종 무작위·등급=복잡도·나이=내용');
 check(tx.cards.length>=4&&tx.cards.every(c=>/15종 미니게임 중 무작위/.test(c.mg)&&/단계 복잡도/.test(c.mg)&&/나이/.test(c.mg)&&/MP/.test(c.mg)),'모든 스킬 카드: 15종 무작위·단계·나이·MP 표시');
 check(tx.cards.every(c=>/피해/.test(c.dm)&&/크리/.test(c.dm)),'스킬 이름·피해·크리 문구 유지');
 const seq=[],RES={};let usedOld=false,mpBad=[],dupPay=0,aoeSeen=false,singleSeen=false,critSeen=false,statusSeen=false,defSeen=0,luckyRow=null;
 for(const cls of ['mage','archer','sword','tao']){const ids=await equipAll(p,cls);check(!!ids,cls+' 4등급 스킬 장착 (테스트 전체 보유)');
  const tiers=['sub','main','power','ult'];
  for(const [ti,tier] of tiers.entries())for(const kind of ['success','fail','timeout','giveup']){
   await startBattle(p,['goblinKing','golem'],`int:${cls}:${tier}:${kind}:${Date.now()}`);await fill(p);
   let got=null,tries=0;
   while(tries++<(kind==='timeout'?60:12)){const sid=ids[ti];
    // 시간 초과는 제한 시간이 있는 게임에서만 난다. 무작위 20번 안에 못 만나면 그 등급의 제한 시간 게임 목록으로 좁혀서 확인 (무작위에만 기대지 않음)
    if(kind==='timeout'&&tries===21)await p.evaluate(t=>{window.__r2mg2pool=BP2.MG2.ids().filter(id=>BP2.MG2.config(id,8,t).timeSec!=null)},tier);
    if(kind==='timeout'&&tries>20)await p.evaluate(()=>{const d=BP2.UI.data();if(d.hist&&d.hist.__mg2){d.hist.__mg2.last=null;BP2.STORE.save(localStorage,d)}});
    // Phase 27.7: 판정 난수가 전투 ID 씨앗이 되어도 크리·상태 효과 경로를 우연에 맡기지 않는다 — 궁수 최고 등급 성공 1번은 테스트 난수(0.01)로 크리·얼음을 반드시 낸다
    const forceLucky=cls==='archer'&&tier==='ult'&&kind==='success';if(forceLucky)await p.evaluate(()=>{window.__r2rng=()=>0.01});
    const mp0=await p.evaluate(()=>__r2battle.B.player.mp);
    const lv0=await p.evaluate(()=>__r2battle.B.costLv());   /* 28.7-2: MP 소모는 공격 시작 때 레벨의 M(L) (앞 전투 처치 경험치로 Lv2 가 되면 필살기 20 → 22) */
    await p.click(`button.r2-use[data-s="${sid}"]`);await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2')&&['memorize','play'].includes(__m2.S.phase),null,{timeout:15000});
    const id=await p.evaluate(()=>__m2.S.id);seq.push(id);if(await p.$('.r2-mg'))usedOld=true;
    const fr=await force(p,kind);
    if(fr==='nodeadline'){await force(p,'giveup');await p.waitForFunction(()=>!document.querySelector('.m2'));await settle(p);await fill(p);continue}
    await p.waitForFunction(()=>!document.querySelector('.m2'),null,{timeout:15000});const def=await settle(p);if(def)defSeen++;
    const a=await p.evaluate(()=>{const L=__r2battle.B.log.filter(l=>l.t==='atk');return L[L.length-1]});
    const exp=await p.evaluate(([sid,out,lv])=>BP2.MANA.spend(BP2.DATA.SKILL[sid],out,BP2.RULES.cfg(),new Set(),lv),[sid,a.outcome,lv0]);
    if(a.mp.spent!==exp||a.mp.before!==mp0||a.mp.after!==mp0-exp)mpBad.push([cls,tier,kind,a.mp,exp,mp0,lv0]);
    if(a.hits.length>1)aoeSeen=true;if(a.hits.length===1)singleSeen=true;if(a.crit)critSeen=true;if(a.status&&a.status.length)statusSeen=true;
    if(forceLucky){await p.evaluate(()=>{delete window.__r2rng});luckyRow={crit:!!a.crit,status:(a.status||[]).length,outcome:a.outcome}}
    got={id,mg:a.mg,outcome:a.outcome,hits:a.hits.length};break}
   RES[`${cls}:${tier}:${kind}`]=got;await p.evaluate(()=>{delete window.__r2mg2pool;BPX.go(BP2.UI.kingdom)});await p.waitForSelector('.r2-king')}}
 const keys=Object.keys(RES),miss=keys.filter(k=>!RES[k]);
 check(keys.length===64&&!miss.length,`4직업 × 4등급 × 4결과 = 64 경우 모두 실행 (못한 경우 ${miss.length}: ${miss.slice(0,4).join(',')})`);
 const want={success:'success',fail:'fail',timeout:'timeout',giveup:'fail'};
 check(keys.every(k=>!RES[k]||RES[k].mg===want[k.split(':')[2]]),'결과 → 전투 반영: 성공 success·실패 fail·시간 초과 timeout·포기 fail');
 check(keys.filter(k=>k.endsWith(':success')).every(k=>!RES[k]||RES[k].outcome==='success'),'성공이면 공격 성공');
 check(!mpBad.length,'MP: 스킬 1번에 1번만, 결과별 규칙대로 (성공 100%·약한/불발 50%·보조 0) '+J(mpBad.slice(0,2)));
 check(singleSeen&&aoeSeen,`단일·다중 대상 공격 모두 확인 (단일 ${singleSeen}, 다중 ${aoeSeen})`);
 check(critSeen||statusSeen,`크리티컬·상태 효과 확인 (크리 ${critSeen}, 효과 ${statusSeen})`);
 check(luckyRow&&luckyRow.outcome==='success'&&luckyRow.crit&&luckyRow.status>0,'크리티컬·얼음(상태 효과) 실제 발생: 궁수 최고 등급 성공 + 테스트 난수 '+J(luckyRow));
 check(defSeen>0,'몬스터 공격 → 방어 게이지 '+defSeen+'회');
 check(!usedOld&&await p.evaluate(()=>window.__r2run===undefined),'신규 전투에서 기존 8종 화면(.r2-mg) 한 번도 안 씀');
 const all15=await p.evaluate(()=>BP2.MG2.ids());const seen=new Set(seq);let rep=0;for(let i=1;i<seq.length;i++)if(seq[i]===seq[i-1])rep++;
 check(seq.every(id=>all15.includes(id)),'출제는 모두 신규 15종');check(rep===0,`연속 출제 ${seq.length}회 중 직전 게임 반복 0 (${rep})`);
 check(seen.size>=12,`실제 전투 ${seq.length}회에서 ${seen.size}종 출제 (무작위)`);
 const RANDOM={n:seq.length,kinds:seen.size};

 // 보상 1번만: 처치 → 지급 키로 한 번. 같은 전투 키로 다시 처치해도 지급 없음
 {await equipAll(p,'mage');const key='rw:'+Date.now();const d0=await save(p);
  await startBattle(p,['slime','goblin'],key);await fill(p);await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>m.hp=1)});
  await p.click('button.r2-use[data-s="mage_meteor"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));await force(p,'success');
  await p.waitForFunction(()=>window.__r2end==='win',null,{timeout:30000});const d1=await save(p);
  const paid1=Object.keys(d1.paid).filter(k=>k.startsWith(key)).length;
  check(paid1===2&&d1.gold>d0.gold&&d1.exp>d0.exp,`처치 2마리 → 보상 2번 (골드 ${d0.gold}→${d1.gold})`);
  await p.evaluate(key=>{window.__r2end=undefined;BP2.UI.battle(['slime','goblin'],key,res=>{window.__r2end=res;BPX.go(BP2.UI.kingdom)},[{uid:'m0',id:'slime',hp:1,maxHp:20},{uid:'m1',id:'goblin',hp:1,maxHp:20}])},key);
  await p.waitForSelector('button.r2-use:not([disabled])');await p.click('button.r2-use[data-s="mage_meteor"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));await force(p,'success');
  await p.waitForFunction(()=>window.__r2end==='win',null,{timeout:30000});const d2=await save(p);
  check(d2.gold===d1.gold&&d2.exp===d1.exp&&Object.keys(d2.paid).filter(k=>k.startsWith(key)).length===2,'같은 지급 키로 다시 처치: 보상 중복 없음');
  check(Object.keys(d2.rec).filter(k=>k==='win:'+key).length===1,'승리 회복도 전투 키로 한 번만')}

 /* ================= [안전] ================= */
 await equipAll(p,'mage');
 // 생성 실패 → 기존 8종으로 돌아가지 않음, MP·이력 그대로, 스킬 선택으로
 {await startBattle(p,['goblinKing'],'fail:'+Date.now());await fill(p);
  const s0=await p.evaluate(()=>({mp:__r2battle.B.player.mp,hist:localStorage.getItem('brainpark-rpg2-v1')&&JSON.stringify(JSON.parse(localStorage.getItem('brainpark-rpg2-v1')).hist)}));
  await p.evaluate(()=>{window.__prep=BP2.MG2.prepare;BP2.MG2.prepare=()=>{const e=new Error('강제 실패');e.stage='problem';throw e}});
  await p.click('button.r2-use[data-s="mage_fireball"]');await sleep(200);
  const s1=await p.evaluate(()=>({mp:__r2battle.B.player.mp,phase:__r2battle.B.phase,old:!!document.querySelector('.r2-mg'),m2:!!document.querySelector('.m2'),msg:document.getElementById('r2msg').textContent,btn:!!document.querySelector('button.r2-use:not([disabled])'),hist:JSON.stringify(JSON.parse(localStorage.getItem('brainpark-rpg2-v1')).hist),err:window.__r2mg2err}));
  check(!s1.old&&!s1.m2,'문제 생성 실패: 기존 8종으로 돌아가지 않음');
  check(s1.mp===s0.mp&&s1.hist===s0.hist,'문제 생성 실패: MP·출제 이력 그대로');
  check(s1.phase==='player'&&s1.btn&&/다시 골라/.test(s1.msg),'문제 생성 실패: 스킬 선택으로 복귀 '+s1.msg);
  await p.evaluate(()=>{BP2.MG2.prepare=window.__prep;window.__rd=BP2.MG2.readiness;BP2.MG2.readiness=()=>({ready:false,implemented:14,missing:['x'],invalid:[]})});
  await p.click('button.r2-use[data-s="mage_fireball"]');await sleep(200);
  const s2=await p.evaluate(()=>({mp:__r2battle.B.player.mp,phase:__r2battle.B.phase,old:!!document.querySelector('.r2-mg'),m2:!!document.querySelector('.m2'),err:window.__r2mg2err}));
  check(!s2.old&&!s2.m2&&s2.mp===s0.mp&&s2.phase==='player','준비 미완료(readiness false): 출제 안 함, 기존 8종 대체 없음, MP 그대로 '+J(s2.err));
  await p.evaluate(()=>{BP2.MG2.readiness=window.__rd})}
 // 스킬 중복 선택: 같은 스킬 두 번·다른 스킬 동시 → 미니게임 1개, MP 1번
 {await startBattle(p,['goblinKing'],'dup:'+Date.now());await fill(p);const mp0=await p.evaluate(()=>__r2battle.B.player.mp);
  await p.evaluate(()=>{const bs=[...document.querySelectorAll('button.r2-use')];bs[1].click();bs[1].click();bs[2].click()});
  await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));check(await p.evaluate(()=>document.querySelectorAll('.m2').length)===1,'스킬 연속 누름: 미니게임 창 1개');
  // 미니게임 중 몬스터 공격 정지
  const h0=await p.evaluate(()=>({hp:__r2battle.B.player.hp,mon:__r2battle.B.log.filter(l=>l.t==='mon').length}));await sleep(1500);
  const h1=await p.evaluate(()=>({hp:__r2battle.B.player.hp,mon:__r2battle.B.log.filter(l=>l.t==='mon').length,phase:__r2battle.B.phase}));
  check(h1.phase==='minigame'&&h1.hp===h0.hp&&h1.mon===h0.mon,'미니게임 중 몬스터 공격 없음 (1.5초 대기)');
  await force(p,'success');await p.waitForFunction(()=>!document.querySelector('.m2'));await settle(p);
  const atk=await p.evaluate(()=>__r2battle.B.log.filter(l=>l.t==='atk'));check(atk.length===1&&atk[0].mp.before===mp0,'스킬 연속 누름: 공격·MP 차감 1번 '+atk.length)}
 // 화면 이탈: 미니게임 도중 → 창·타이머·스크롤 잠금·inert 정리, 결과 콜백 없음
 {await startBattle(p,['goblinKing'],'leave:'+Date.now());await fill(p);await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));
  check(await p.evaluate(()=>document.documentElement.style.overflow==='hidden'),'미니게임 중 페이지 스크롤 잠금');
  await p.evaluate(()=>{window.__r2end='none';window.__lv=__m2;BPX.go(BP2.UI.kingdom)});await p.waitForSelector('.r2-king');await sleep(1500);
  const l=await p.evaluate(()=>({m2:!!document.querySelector('.m2'),ov:document.documentElement.style.overflow,game:__lv.game.disposed,scope:__lv.scope.disposed,left:__lv.left,end:window.__r2end,king:!!document.querySelector('.r2-king'),inert:document.querySelectorAll('[inert]').length}));
  check(!l.m2&&l.ov===''&&l.game&&l.scope&&l.left&&l.inert===0,'미니게임 도중 화면 이탈: 창·게임·화면 자원 정리, 스크롤 잠금 해제 '+J(l));
  check(l.end==='none'&&l.king,'화면 이탈 뒤 떠난 전투의 콜백이 새 화면을 바꾸지 않음')}
 // 화면 이탈: 방어 게이지 도중
 {await startBattle(p,['goblinKing'],'leave2:'+Date.now());await fill(p);await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));await force(p,'fail');
  await p.waitForSelector('.r2-def',{timeout:15000});await p.evaluate(()=>{window.__r2end='none';BPX.go(BP2.UI.kingdom)});await p.waitForSelector('.r2-king');await sleep(1200);
  const l=await p.evaluate(()=>({def:!!document.querySelector('.r2-def'),end:window.__r2end,king:!!document.querySelector('.r2-king'),res:window.__r2def&&window.__r2def.result}));
  check(!l.def&&l.end==='none'&&l.king,'방어 게이지 도중 화면 이탈: 게이지 정리, 콜백 없음 '+J(l));
  const kd=await p.evaluate(()=>{const e=new KeyboardEvent('keydown',{key:' ',bubbles:true});document.dispatchEvent(e);return !!document.querySelector('.r2-def')});check(!kd,'떠난 뒤 Space 키가 방어 게이지를 건드리지 않음')}
 // 정상 종료 뒤: 스크롤 잠금 해제·inert 해제
 {await startBattle(p,['goblinKing'],'norm:'+Date.now());await fill(p);await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));await force(p,'success');
  await p.waitForFunction(()=>!document.querySelector('.m2'));await settle(p);
  const n=await p.evaluate(()=>({ov:document.documentElement.style.overflow,inert:document.querySelectorAll('[inert]').length,game:__m2.game.disposed,scope:__m2.scope.disposed}));check(n.ov===''&&n.inert===0&&n.game&&n.scope,'정상 종료: 스크롤·inert·자원 정리 '+J(n));
  // Phase 28.7-1 (바뀐 기대값): 진행 중 전투가 있으면 새 사냥이 이어하기로 가므로, 아래 사냥 검사 전에 이 전투를 끝까지 (승리) 마친다
  await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});await fill(p);await p.evaluate(()=>{__r2battle.B.mons.forEach(m=>{if(!m.dead)m.hp=1})});
  /* Phase 28.7-2: 이 처치는 실제 보상(고블린 킹 필살기 25% 스킬 드롭)을 받는다. 전투 키·처치 uid 로 정해지는 그 결과를 엔진과 같은 함수로 미리 계산해 둔다 (아래 보유 스킬 검사 기대값) */
  const killKey=await p.evaluate(()=>__r2battle.bs.key);
  window_expSkill=await p.evaluate(k=>{const B=__r2battle.B,d=BP2.STORE.load(localStorage);const ks=B.mons.filter(m=>!m.dead).map(m=>({uid:m.uid,id:m.id}));
   return BP2.HUNT.rollKills(ks,d,{key:k,seedOf:BP2.REC.seedOf,rv:B.rv}).map(([,rw])=>rw.skill).filter(x=>x&&!x.dup).map(x=>x.id)},killKey);
  await p.click('button.r2-use[data-s="mage_fireball"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));await force(p,'success');
  await p.waitForFunction(()=>window.__r2end!==undefined,null,{timeout:30000});check(await p.evaluate(()=>window.__r2end==='win'&&!localStorage.getItem('brainpark-rpg2-battle-v1')),'[28.7-1] 검사 전투 승리로 마침 (남은 전투 없음)');
  await p.evaluate(()=>BPX.go(BP2.UI.kingdom))}
 // 테스트 전체 스킬 모드: 보유 스킬을 저장하지 않음
 {const d=await save(p);const st=await p.evaluate(c=>BP2.RULES.CONFIRMED.starter[c],d.cls);
  // 기대값 변경 근거 (28.7-2 스킬 드롭): 위 실제 처치에서 정해진 드롭 스킬(있으면)은 정상 보유다. 테스트 전체 스킬 모드의 나머지 스킬은 저장되지 않아야 한다
  const realOwn=[st].concat(window_expSkill);
  check(J(d.owned)===J(realOwn)&&d.skills.length===4,'테스트 전체 스킬 모드: 4개 장착해도 저장의 보유 스킬은 기본 1개 + 실제 처치 드롭만 '+J({owned:d.owned,drop:window_expSkill}));
  const clean=await p.evaluate(k=>{const raw=JSON.parse(localStorage.getItem(k));BP2.RULES.setMode('live');const d=BP2.STORE.load(localStorage);BP2.RULES.setMode('test',{allSkills:true});return {skills:d.skills,owned:d.owned}},KEY);
  check(J(clean.owned)===J(realOwn)&&J(clean.skills)===J(d.skills.filter(id=>realOwn.includes(id))),'일반 모드로 읽으면 테스트 장착은 사라지고 보유 스킬만 '+J(clean))}
 check(!o.errs.length,'통합 전투 오류 없음 '+o.errs.slice(0,3).join(' | '));

 /* ================= [사냥] 기본형·탐험형 처음부터 끝까지 (15종 출제) ================= */
 {await p.evaluate(()=>BPX.go(BP2.UI.forest));await p.waitForSelector('[data-m="basic"]');await p.click('[data-m="basic"]');await p.waitForSelector('#r2fight');
  const turns=[];let n=0,lost=false;
  for(let e=0;e<5;e++){await p.click('#r2fight');await p.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});let t=0;
   while(true){await fill(p);await p.click('button.r2-use[data-s="mage_meteor"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));t++;n++;
    if(await p.$('.r2-mg'))usedOld=true;await force(p,'success');await p.waitForFunction(()=>!document.querySelector('.m2'));await settle(p);
    const ph=await p.evaluate(()=>__r2battle.B.phase);if(ph==='win'||ph==='lose'){lost=ph==='lose';break}}
   turns.push(t);if(lost)break;await p.waitForSelector('#r2fight,.r2-clear',{timeout:15000})}
  const h=(await save(p)).hunt;check(!lost&&h&&h.done&&h.at===5,'기본형 5회 전투 끝까지 (15종 출제) 공격 횟수 '+J(turns));
  check(await p.$('.r2-clear'),'기본형 클리어 화면');await p.click('#r2home');await p.waitForSelector('.r2-king');const d=await save(p);
  check(d.hunt===null&&d.hp===await p.evaluate(()=>BP2.STORE.maxHp(BP2.STORE.load(localStorage))),'클리어 후 왕국 복귀: 사냥 끝·HP 가득');RANDOM.basicTurns=turns}
 {await p.evaluate(()=>{window.__r2huntNow=1e6;BPX.go(BP2.UI.forest)});await p.waitForSelector('[data-m="explore"]');await p.click('[data-m="explore"]');await p.waitForSelector('.r2-emap');
  await p.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));const m=d.hunt;const P=m.player;m.mons.forEach((q,i)=>{q.x=(P.x+2+i)%m.W;q.y=(P.y+5)%m.H});m.mons[0].x=Math.min(m.W-1,P.x+1);m.mons[0].y=P.y;if(m.mons[0].x===P.x){m.mons[0].x=P.x-1}m.mons[0].id='slime';localStorage.setItem(k,JSON.stringify(d))},KEY);
  await p.evaluate(()=>BPX.go(BP2.UI.exploreHunt));await p.waitForSelector('.r2-emon.near');const uid=await p.evaluate(()=>document.querySelector('.r2-emon.near').dataset.u);
  await p.click('.r2-emon.near');await p.waitForSelector('button.r2-use:not([disabled])');
  while(true){await fill(p);await p.click('button.r2-use[data-s="mage_meteor"]');await p.waitForFunction(()=>window.__m2&&document.querySelector('.m2'));if(await p.$('.r2-mg'))usedOld=true;await force(p,'success');await p.waitForFunction(()=>!document.querySelector('.m2'));await settle(p);
   if(['win','lose'].includes(await p.evaluate(()=>__r2battle.B.phase)))break}
  await p.waitForSelector('.r2-emap',{timeout:15000});let m=(await save(p)).hunt;const q=m.mons.find(x=>x.uid===uid),slot=q&&q.slot;
  check(q&&!q.alive&&q.respawnAt>0,'탐험형: 근처 몬스터와 전투 → 처치 후 지도로 (재등장 예약)');
  await p.evaluate(()=>{window.__r2huntNow=1e6+61000});await sleep(700);m=(await save(p)).hunt;const q2=m.mons.find(x=>x.slot===slot);
  check(q2&&q2.alive&&q2.generation===1&&q2.uid!==uid,'탐험형: 60초 뒤 같은 자리 몬스터 다시 등장 (새 세대)');
  check(!usedOld,'사냥 전투에서도 기존 8종 화면 안 씀');await p.click('#r2home');await p.waitForSelector('.r2-king')}
 await o.ctx.close();

 /* ================= [화면] 휴대폰 폭 + PC ================= */
 for(const w of [320,360,390,430,1280]){const vp={width:w,height:w>=1000?900:Math.round(w*2.1)};
  const m=await open(b,'bptest&r2main&r2full',{viewport:vp,device:w<1000?{hasTouch:true,isMobile:true,deviceScaleFactor:1}:{}});const q=m.p;
  await q.waitForSelector('#nm');let ov=await overflowX(q);await q.fill('#nm','폭'+w);await q.click('.age[data-a="6"]');await q.click('#start');await q.waitForSelector('.r2-ccard');
  const ovc=await overflowX(q);await q.click('.r2-ccard[data-c="sword"]');await q.click('#r2ok');await q.waitForSelector('.r2-main');
  const big=await q.evaluate(()=>[...document.querySelectorAll('.r2-big,#r2more')].map(x=>Math.round(x.getBoundingClientRect().height)));
  const ovm=await overflowX(q);await shot(q,`i-main-${w}`);
  await q.click('[data-nav="kingdom"]');await q.waitForSelector('.r2-king');const ovk=await overflowX(q);
  await q.click('.r2-back');await q.click('[data-nav="hunt"]');await q.waitForSelector('.r2-world');const ovw=await overflowX(q);await q.click('[data-p="forest"]');await q.waitForSelector('[data-m]');const ovh=await overflowX(q);
  // 미니게임 C안: 전투에서 실제 출제 (테스트 경로 r2full)
  await q.click('[data-m="basic"]');await q.click('#r2fight');await q.waitForSelector('button.r2-use:not([disabled])',{timeout:30000});
  await q.evaluate(()=>{window.__r2auto=false});const sel='button.r2-use:not([disabled])';w<1000?await q.tap(sel):await q.click(sel);await q.waitForSelector('.m2 .m2-start');
  w<1000?await q.tap('.m2-start'):await q.click('.m2-start');await q.waitForFunction(()=>window.__m2&&['memorize','play'].includes(__m2.S.phase));await sleep(300);
  const mg=await q.evaluate(()=>{const bx=document.querySelector('.m2-box').getBoundingClientRect(),d=document.documentElement;return {id:__m2.S.id,ov:d.scrollWidth-d.clientWidth,lock:d.style.overflow,fit:bx.left>=-1&&bx.right<=innerWidth+1,top:bx.top}});
  await shot(q,`i-mg-${w}`);
  check([ov,ovc,ovm,ovk,ovw,ovh].every(x=>x<=0)&&big.every(h=>h>=44),`${w}px: 처음 설정·직업·메인·왕국·월드맵·사냥 가로 넘침 없음, 버튼 44px 이상 ${J(big)}`);
  check(mg.ov<=0&&mg.lock==='hidden'&&mg.fit,`${w}px: 미니게임 C안 (${mg.id}) 창이 화면 안, 페이지 스크롤 잠금 (이중 스크롤 없음)`);
  await force(q,'giveup');await q.waitForFunction(()=>!document.querySelector('.m2'));
  check(await q.evaluate(()=>document.documentElement.style.overflow)==='','미니게임 뒤 스크롤 잠금 해제 '+w);
  check(!m.errs.length,`${w}px 오류 없음 `+m.errs.slice(0,3).join(' | '));await m.ctx.close()}

 /* ================= [PWA] 서비스워커 갱신·옛 캐시 정리·오프라인 ================= */
 {const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8'),html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  const ver=(sw.match(/VERSION='([^']+)'/)||[])[1]||'';check(/phase27-5-(integration|final-qa)|phase27-6-operation-policy|phase27-7-battle-recovery|phase28-7-1-character-growth|phase28-7-2-monster-skill-growth|phase28-7-3a0-save-safety/.test(ver),'서비스워커 버전 갱신 '+ver);
  const srcs=[...html.matchAll(/(?:src|href)="((?:rpg2|rpg|learn|assets)\/[^"?#]+)"/g)].map(x=>x[1]);check(srcs.every(x=>sw.includes(`'${x}'`)),'index.html 이 쓰는 파일 모두 캐시 목록');
  const ctx=await b.newContext({serviceWorkers:'allow'});const w=await ctx.newPage();
  // 옛 버전 캐시가 남아 있는 기기: 옛 이름 캐시에 옛 ui.js
  await w.goto(`http://127.0.0.1:${PORT}/manifest.webmanifest`);await w.evaluate(async()=>{const c=await caches.open('v23-rpg2-phase27-5-language-2026-12-10');await (await caches.open('v24-rpg2-phase27-5-integration-2026-12-10')).put('/rpg2/ui.js',new Response('/*old24*/'));await (await caches.open('v25-rpg2-phase27-5-final-qa-2026-12-10')).put('/rpg2/ui.js',new Response('/*old25*/'));await c.put('/rpg2/ui.js',new Response('/*old*/'));await c.put('/index.html',new Response('<!DOCTYPE html><p>old'))});
  await w.goto(url('bptest&r2main'));await w.evaluate(()=>localStorage.clear());await w.reload();
  const r=await w.evaluate(async v=>{await navigator.serviceWorker.ready;for(let i=0;i<60&&!(await caches.has(v)&&!(await caches.has('v23-rpg2-phase27-5-language-2026-12-10'))&&!(await caches.has('v24-rpg2-phase27-5-integration-2026-12-10'))&&!(await caches.has('v25-rpg2-phase27-5-final-qa-2026-12-10')));i++)await new Promise(z=>setTimeout(z,100));
   const c=await caches.open(v);const ui=await c.match('rpg2/ui.js');return {keys:await caches.keys(),ui:ui?(await ui.text()).includes('function main()'):false}},ver);
  check(r.keys.includes(ver)&&!r.keys.some(k=>k!==ver&&/^v2\d-/.test(k)),'새 서비스워커: 옛 버전 캐시 삭제 '+J(r.keys));check(r.ui,'새 캐시에 신규 메인 코드');
  await w.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:10000}).catch(()=>{});
  await w.fill('#nm','오프');await w.click('.age[data-a="7"]');await w.click('#start');await w.waitForSelector('.r2-ccard');await w.click('.r2-ccard[data-c="tao"]');await w.click('#r2ok');await w.waitForSelector('.r2-main');
  await ctx.setOffline(true);await w.reload();const off=await w.waitForSelector('.r2-main',{timeout:10000}).then(()=>true).catch(()=>false);
  const mix=await w.evaluate(()=>({main:typeof BP2.UI.main,lang:!!BP2.MG2LV,ver:document.querySelectorAll('script[src]').length}));
  check(off&&mix.main==='function'&&mix.lang,'오프라인 새로고침: 새 버전 파일로 메인 열림 (옛 파일 섞임 없음) '+J(mix));
  const kept=await w.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k)||'null');return d&&d.cls},KEY);check(kept==='tao','서비스워커 갱신·오프라인 새로고침 뒤에도 진행 데이터 유지 ('+kept+')');
  await ctx.setOffline(false);await ctx.close()}
 if(process.env.P276_STAT)console.log(JSON.stringify(RANDOM));
}catch(e){check(false,'예외: '+e.stack)}finally{await b.close();srv.kill();done('rpg2-integration-ui')}})();
