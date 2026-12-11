// Phase 25 두뇌 RPG 리뉴얼: 실제 화면에서 흐름 검사
//  왕국 → 직업 → 스킬(최대 4) → 월드맵 → 숲 기본형 전체 클리어 → 보상 한 번만 → 탐험형 이동·선택·전투 → 패배
//  미니게임 8종을 화면에서 눌러서 풀기(정답 성공·오답 실패) · 기존 brainpark-v2 그대로 · PC·휴대폰 화면 · 오프라인
// 화면 캡처: SHOTS 환경 변수 폴더에 저장 (없으면 저장 안 함)
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const {serve,newApp,check,done}=require('./_util');
const PORT=8793,SHOTS=process.env.SHOTS||'';
const shot=async(p,n)=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,n+'.png')})}};

/* 미니게임 자동 풀이: 정답(ok=true) 또는 오답. 화면이 아니라 실행기(run)에 직접 답한다 (전투 흐름 검사용) */
async function answerRun(p,ok){await p.waitForFunction(()=>window.__r2run&&['show','answer'].includes(window.__r2run.phase),null,{timeout:15000});
 return p.evaluate(ok=>{const run=window.__r2run,P=run.p;if(run.phase==='show')run.toAnswer();
  const R={memory:()=>ok?P.a:(P.a+1)%P.q.cards.length,numseq:()=>ok?P.a.slice():P.a.map((d,i)=>i?d:(d+1)%10),arith:()=>ok?P.a:P.a+1,pattern:()=>ok?P.a:P.a+1,
   rulefind:()=>P.q.opts.findIndex(o=>ok?BP2.MG.fKey(o)===P.a:BP2.MG.fKey(o)!==P.a)};
  if(R[P.game]){run.submit(R[P.game]());return P.game}
  if(!ok){run.finish('timeout');return P.game}
  if(P.game==='balance'){const ix=BP2.MG.balanceSolution(P.q.target,P.q.weights);if(!ix)throw Error('balance has no solution');run.progress(ix)}
  else run.progress(P.a);return P.game},ok)}
// 장시간 사냥 흐름 테스트용으로만 MP 부족 시 채운다. MP 제한 자체는 phase26 테스트에서 검사한다.
async function useSkill(p,id,ok){await p.evaluate(id=>{const x=window.__r2battle;if(x&&x.B.canUse(id).why==='mana'){x.B.player.mp=x.B.player.maxMp;x.refresh()}},id);await p.waitForSelector(`.r2-use[data-s="${id}"]:not([disabled])`,{timeout:20000});await p.evaluate(()=>{window.__r2run=null});
 await p.click(`.r2-use[data-s="${id}"]`);const g=await answerRun(p,ok);await p.waitForFunction(()=>{const B=window.__r2battle.B;return ['win','lose'].includes(B.phase)||(document.querySelector('.r2-def')&&window.__r2def&&!window.__r2def.result)},null,{timeout:30000});await p.evaluate(()=>{const S=window.__r2def;if(window.__r2battle.B.phase==='monster'&&S&&!S.result){S.press(S.t0);S.onTest()}});return g}
/* 전투 하나를 끝까지: 성공만 하면서 몬스터가 다 쓰러질 때까지 */
// 흐름 검사용: 매 턴 체력을 채워서 지지 않게 한다 (패배는 아래에서 따로 검사)
async function winBattle(p,skill){for(let t=0;t<40;t++){const st=await p.evaluate(()=>{const B=window.__r2battle&&window.__r2battle.B;if(B&&B.phase==='player')B.player.hp=B.player.maxHp;return B&&B.phase});if(st==='win'||!(await p.$('.r2-battle')))return true;
  await useSkill(p,skill,true);await p.waitForFunction(()=>{const B=window.__r2battle&&window.__r2battle.B;return !document.querySelector('.r2-battle')||(B&&(B.phase==='win'||B.phase==='lose'))||document.querySelector('.r2-use:not([disabled])')},null,{timeout:30000})}
 return false}
// A0: 저장은 공통 저장 잠금(비동기)으로 하므로, 진행 중인 저장이 끝난 뒤 읽는다 (판정 기준은 그대로)
const G=p=>p.evaluate(()=>(window.BP2&&BP2.SAVE&&BP2.SAVE.idle?BP2.SAVE.idle():Promise.resolve()).then(()=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1'))));
const BP2X_LV=g=>require('../rpg2/growth.js').levelOf(g);   // 28.7-2: 기본형 클리어 경험치 147~155 → Lv3
/* [P26] 새 캐릭터는 보조 스킬만 가진다. 흐름 검사는 테스트 데이터로 직업 스킬 4개를 지급한 뒤 진행한다 (일반 플레이 지급 아님) */
const grantAll=p=>p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.owned=BP2.DATA.SKILLS.filter(s=>s.cls===d.cls).map(s=>s.id);localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d));BPX.go(BP2.UI.skillPick)});

(async()=>{const srv=await serve(PORT);const b=await chromium.launch();try{
 const {p,ctx,errs}=await newApp(b,PORT,{viewport:{width:1100,height:1000}});
 await p.evaluate(()=>{window.__r2auto=true});
 const OLD=await p.evaluate(()=>localStorage.getItem('brainpark-v2'));
 const KEYS0=await p.evaluate(()=>Object.keys(localStorage).sort());
 /* 입구: 학습 왕국에 새 버튼, 기존 수학 몬스터 RPG 버튼도 그대로 */
 check(await p.$('#lrpg2')&&await p.$('#lrpg'),'학습 왕국에 두뇌 RPG 입구 + 기존 RPG 입구 유지');
 await p.click('#lrpg2');await p.waitForSelector('.r2-ccard');
 const cls=await p.$$eval('.r2-ccard',a=>a.map(x=>x.textContent));check(cls.length===4&&/마법사.*45/.test(cls[0])&&/궁수.*45/.test(cls[1])&&/검사.*50/.test(cls[2])&&/도사.*50/.test(cls[3]),'직업 4종·기본 체력 표시');await shot(p,'pc-class');
 await p.click('.r2-ccard[data-c="mage"]');await p.waitForSelector('.r2-sk');
 check((await p.$$('.r2-sk')).length===4,'마법사 스킬 4개');
 check((await p.$$('.r2-sk.locked')).length===3&&(await p.$$('.r2-sk.on')).length===1,'[P26] 처음에는 보조 스킬만 보유·장착, 나머지 3개 잠김');
 await grantAll(p);await p.waitForSelector('.r2-sk:not(.locked)[data-s="mage_meteor"]');
 for(const s of ['mage_fireball','mage_bigfire','mage_meteor'])await p.click(`.r2-sk[data-s="${s}"]`);
 check((await p.$$('.r2-sk.on')).length===4,'4개 장착');await shot(p,'pc-skills');
 await p.click('#r2ok');await p.waitForSelector('.r2-king');await p.waitForTimeout(300);await shot(p,'pc-kingdom');
 let g=await G(p);check(g.cls==='mage'&&g.hp===45&&g.eq.weapon.atk===1&&g.skills.length===4,'저장: 직업·체력·기본 무기 +1·스킬');
 /* 5번째 스킬은 안 됨: 직업 화면에서 다른 직업 고른 뒤 확인 */
 await p.click('[data-nav="map"]');await p.waitForSelector('.r2-world');await shot(p,'pc-worldmap');
 const places=await p.$$eval('.r2-place',a=>a.map(x=>x.textContent));check(places.length===2&&/모험가의 숲/.test(places[0])&&/나의 왕국/.test(places[1]),'월드맵: 왕국(아래) + 모험가의 숲만');
 const pos=await p.evaluate(()=>{const f=document.querySelector('[data-p="forest"]').getBoundingClientRect(),k=document.querySelector('.r2-place.home').getBoundingClientRect();return f.top<k.top});check(pos,'왕국은 아래, 탐험 장소는 위');
 await p.click('[data-p="forest"]');await p.click('[data-m="basic"]');await p.waitForSelector('.r2-steps');await shot(p,'pc-basic');
 g=await G(p);const enc=g.hunt.encounters;check(enc.length===5&&enc[0].ids.length===1&&enc[1].ids.join()==='skeleton'&&enc[2].ids.join()==='golem'&&enc[3].ids.join()==='skeleton,skeleton'&&enc[4].ids[0]==='goblinKing','기본형 5회 전투 정확한 구성');
 /* 첫 전투: 공격 실패·약한 공격·성공 확인 + 실제 체력 감소 */
 await p.click('#r2fight');await p.waitForSelector('.r2-use:not([disabled])',{timeout:20000});await shot(p,'pc-battle-1');
 const hp0=await p.evaluate(()=>__r2battle.B.mons[0].hp);
 await useSkill(p,'mage_missile',false);await p.waitForFunction(()=>__r2battle.B.log.length>=1);
 const l1=await p.evaluate(()=>__r2battle.B.log[0]);check(l1.mg!=='success'&&['fail','weak'].includes(l1.outcome),'미니게임 실패 → 공격 실패 또는 약한 공격 '+l1.outcome);
 await p.waitForSelector('.r2-use:not([disabled])',{timeout:20000});
 const after1=await p.evaluate(()=>({hp:__r2battle.B.player.hp,log:__r2battle.B.log}));const md=after1.log[1];check(md&&md.t==='mon'&&after1.hp===45-md.dmg&&md.dmg===md.sum,'몬스터 공격만큼 체력 감소 ([P26.1] 방어 실패 → 100%)');
 await useSkill(p,'mage_fireball',true);await p.waitForFunction(()=>__r2battle.B.log.length>=3);
 const a2=await p.evaluate(()=>({l:__r2battle.B.log[2],m:__r2battle.B.mons[0],w:__r2battle.B.log[0].hits.reduce((s,h)=>s+h.dmg,0)}));const dealt=a2.l.hits.reduce((s,h)=>s+h.dmg,0);
 // [P26] 약한 공격도 피해(최소 1)를 주므로 첫 공격 피해(a2.w)를 함께 뺀다
 check(a2.l.outcome==='success'&&a2.m.hp===Math.max(0,hp0-a2.w-dealt),`몬스터 체력은 실제 피해만큼 감소 (${hp0}-${a2.w}-${dealt}=${a2.m.hp})`);
 const pend=await p.textContent('#r2pend');check(!/#(?:1|2|4|5)(?!\d)/.test(pend),'[P26.1] MP·게이지 미정 표시 없음: '+pend.slice(0,60));
 check(await winBattle(p,'mage_fireball'),'첫 전투 승리');await p.waitForSelector('.r2-steps',{timeout:20000});
 g=await G(p);check(g.hunt.at===1&&g.gold>=1&&g.exp>=1&&Object.keys(g.paid).length===1,'첫 처치 보상 지급 (골드·경험치)');
 /* 두 번째·세 번째 순차 전투 */
 for(const [at,id] of [[1,'skeleton'],[2,'golem']]){await p.click('#r2fight');await p.waitForSelector('.r2-use:not([disabled])',{timeout:20000});check(await p.evaluate(id=>__r2battle.B.mons.length===1&&__r2battle.B.mons[0].id===id,id),'순차 전투 '+id);check(await winBattle(p,'mage_fireball'),'순차 승리 '+id);await p.waitForSelector('.r2-steps',{timeout:30000});check((await G(p)).hunt.at===at+1,'다음 단계 '+(at+1))}
 /* 네 번째 2마리: 광역 자동 */
 await p.click('#r2fight');await p.waitForSelector('.r2-use:not([disabled])',{timeout:20000});await p.waitForTimeout(200);await shot(p,'pc-battle-3');
 const nm=await p.evaluate(()=>__r2battle.B.mons.length);check(nm===2,'네 번째 전투 스켈레톤 2마리 동시');
 await useSkill(p,'mage_fireball',true);await p.waitForFunction(()=>__r2battle.B.log.length>=1);
 const aoe=await p.evaluate(()=>__r2battle.B.log[0]);check(aoe.aoe&&new Set(aoe.hits.map(h=>h.uid)).size===2,'적 2명 → 파이어볼 자동 광역');
 await p.waitForTimeout(100);await shot(p,'pc-battle-aoe');
 check(await winBattle(p,'mage_meteor'),'중간 전투 승리');await p.waitForSelector('.r2-steps',{timeout:30000});
 /* 마지막: 고블린 킹 + 1마리 (체력이 모자라면 테스트용으로만 체력 채움) */
 await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.hp=45;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))});
 await p.click('#r2fight');await p.waitForSelector('.r2-use:not([disabled])',{timeout:20000});await p.waitForTimeout(200);await shot(p,'pc-battle-boss');
 const boss=await p.evaluate(()=>__r2battle.B.mons.map(m=>[m.id,m.hp]));check(boss[0][0]==='goblinKing'&&boss[0][1]>=22&&boss[0][1]<=26&&boss.length===2,'고블린 킹 체력 22~26 (28.7-2 확정 표, 이전 50) + 1마리 '+JSON.stringify(boss));
 // 고블린 킹이 세서 체력을 계속 채워 준다 (테스트 전용: 흐름만 검사)
 for(let t=0;t<30;t++){const ph=await p.evaluate(()=>{const B=window.__r2battle&&window.__r2battle.B;if(B)B.player.hp=45;return B&&B.phase});if(ph==='win'||!(await p.$('.r2-battle')))break;
  await useSkill(p,'mage_meteor',true);await p.waitForFunction(()=>!document.querySelector('.r2-battle')||document.querySelector('.r2-use:not([disabled])')||__r2battle.B.phase==='win',null,{timeout:30000})}
 await p.waitForSelector('.r2-clear',{timeout:30000});await shot(p,'pc-clear');
 g=await G(p);const kills=Object.values(g.kills).reduce((a,b)=>a+b,0);check(g.hunt.done&&kills===7&&Object.keys(g.paid).length===7&&g.exp>=147&&g.exp<=155&&BP2X_LV(g)===3&&g.gold>=26&&g.gold<=40,`기본형 클리어: 7마리 처치·보상 7번 (${kills}, ${Object.keys(g.paid).length})`);
 const goldNow=g.gold;
 // 보상 중복 지급 방지: 같은 지급 키로 다시 지급 시도
 const dup=await p.evaluate(k=>{const d=BP2.STORE.load(localStorage);const r=BP2.STORE.pay(d,k,{gold:99,exp:99});return r},Object.keys(g.paid)[0]);check(dup===false,'같은 처치로 보상 두 번 안 받음');
 await p.click('#r2home');await p.waitForSelector('.r2-king');g=await G(p);check(g.hunt===null&&g.gold===goldNow,'왕국으로 복귀 (골드 유지)');
 /* 탐험형: 이동 → 붙어 있는 몬스터 선택 → 전투 → 맵으로. 테스트 시계 고정으로 배회 경합 방지. */
 await p.evaluate(()=>window.__r2huntNow=100000);
 // 출발 회복을 실제로 확인하려고 왕국에서 HP·MP를 낮춰 둔다 (테스트 데이터)
 await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.hp=5;d.mp=0;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))});
 await p.click('[data-nav="map"]');await p.click('[data-p="forest"]');await p.click('[data-m="explore"]');await p.waitForSelector('.r2-emap');await shot(p,'pc-explore');
 g=await G(p);const ex=g.hunt;
 check(ex.mode==='explore'&&ex.version===2,'탐험형 사냥 모드 (신규 구조 version 2)');
 check(ex.W===20,'탐험 지도 가로 20칸 ('+ex.W+')');check(ex.H===20,'탐험 지도 세로 20칸 ('+ex.H+')');
 {const cnt={};ex.mons.forEach(m=>cnt[m.id]=(cnt[m.id]||0)+1);check(ex.mons.length===15&&JSON.stringify(cnt)===JSON.stringify({slime:4,goblin:4,skeleton:3,golem:2,orc:2}),'몬스터 15마리 (슬라임4·고블린4·스켈레톤3·골렘2·오크2) '+JSON.stringify(cnt))}
 {const mx=await p.evaluate(()=>{const d=BP2.STORE.load(localStorage),c=BP2.RULES.cfg();return {hp:BP2.STORE.maxHp(d),mp:BP2.STORE.maxMp(d,c),base:BP2.GROWTH.baseHp(d.cls,BP2.GROWTH.levelOf(d))}});
  check(g.hp===mx.hp&&g.hp===mx.base,`왕국 출발 시 HP 전체 회복 (${g.hp}/${mx.hp})`);check(mx.mp>0&&g.mp===mx.mp,`왕국 출발 시 MP 전체 회복 (${g.mp}/${mx.mp})`)}
 check((await p.$$('.r2-cell')).length===400,'화면에 지도 셀 400개 ('+(await p.$$('.r2-cell')).length+')');
 {const ui=await p.evaluate(()=>({mons:[...document.querySelectorAll('.r2-emon')].map(b=>b.dataset.u).sort(),me:[...document.querySelectorAll('.r2-cell')].findIndex(c=>c.querySelector('.r2-me'))}));
  check(JSON.stringify(ui.mons)===JSON.stringify(ex.mons.filter(m=>m.alive).map(m=>m.uid).sort())&&ui.me===ex.player.y*ex.W+ex.player.x,'저장 데이터와 화면 일치 (몬스터 15·플레이어 위치)')}
 const t0=ex.mons[0];let me=ex.player;
 for(let i=0;i<40;i++){const d=Math.abs(t0.x-me.x)+Math.abs(t0.y-me.y);if(d<=1)break;const k=t0.x>me.x?'ArrowRight':t0.x<me.x?'ArrowLeft':t0.y<me.y?'ArrowUp':'ArrowDown';await p.keyboard.press(k);me=(await G(p)).hunt.player}
 check(Math.abs(t0.x-me.x)+Math.abs(t0.y-me.y)<=1,'방향키로 이동해서 몬스터 옆까지');
 const far=ex.mons.find(m=>Math.abs(m.x-me.x)+Math.abs(m.y-me.y)>1);if(far){await p.click(`[data-u="${far.uid}"]`);check(await p.$('.r2-emap'),'멀리 있는 몬스터는 못 고름')}
 await p.click(`[data-u="${t0.uid}"]`);await p.waitForSelector('.r2-battle');const bm=await p.evaluate(()=>__r2battle.B.mons.map(m=>m.uid));check(bm.length===1&&bm[0]===t0.uid,'고른 몬스터와 전투');
 check(await winBattle(p,'mage_bigfire'),'탐험 전투 승리');await p.waitForSelector('.r2-emap',{timeout:20000});
 g=await G(p);check(g.hunt.mons.find(m=>m.uid===t0.uid).alive===false&&g.hunt.mons.filter(m=>m.alive).length===14,'처치한 몬스터는 맵에서 사라짐');
 // 재생성 시간 경계 및 UI/보상 UID 검증
 await p.evaluate(()=>window.__r2huntNow=159999);await p.waitForTimeout(400);check((await G(p)).hunt.mons.find(m=>m.uid===t0.uid).alive===false,'59.999초에는 재생성 없음');
 await p.evaluate(()=>window.__r2huntNow=160000);await p.waitForFunction(slot=>JSON.parse(localStorage.getItem('brainpark-rpg2-v1')).hunt.mons.find(m=>m.slot===slot).generation===1,t0.slot);g=await G(p);const reborn=g.hunt.mons.find(m=>m.slot===t0.slot);check(reborn.alive&&reborn.uid!==t0.uid&&reborn.id===t0.id&&g.hunt.mons.filter(m=>m.alive).length===15,'60초에 새 UID로 동일 몬스터 재생성');
 check(await p.$(`[data-u="${reborn.uid}"]`),'재생성 몬스터 지도 표시');
 /* 패배: 체력 0 → 패배 화면 → 왕국 */
 const t1=g.hunt.mons.find(m=>m.alive);await p.evaluate(u=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.hp=1;const m=d.hunt.mons.find(x=>x.uid===u);m.x=d.hunt.player.x;m.y=d.hunt.player.y-1;localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))},t1.uid);
 await p.click('#r2home');await p.waitForSelector('.r2-king');
 await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('brainpark-rpg2-v1'));d.hunt=BP2.HUNT.createExplore(undefined,window.__r2huntNow);d.hp=1;const m=d.hunt.mons[0];m.x=d.hunt.player.x;m.y=d.hunt.player.y-1;m.anchor={x:m.x,y:m.y};localStorage.setItem('brainpark-rpg2-v1',JSON.stringify(d))});
 await p.evaluate(()=>BPX.go(BP2.UI.exploreHunt));await p.waitForSelector('.r2-emon.near');await p.click('.r2-emon.near');
 await useSkill(p,'mage_missile',false);await p.waitForSelector('.r2-defeat',{timeout:30000});g=await G(p);check(g.hunt===null&&g.gold>=goldNow,'패배: 사냥 끝, 골드 유지');await shot(p,'pc-defeat');
 /* 기존 저장 손상 없음 */
 check(await p.evaluate(()=>localStorage.getItem('brainpark-v2'))===OLD,'기존 brainpark-v2 저장 그대로 (바이트 단위)');
 const KEYS1=await p.evaluate(()=>Object.keys(localStorage).sort());// Phase 27.7 (사용자 확정: 정상 저장 백업 추가): 새 키 = 캐릭터 저장 + 정상 백업. 끝난 전투의 전투 키(brainpark-rpg2-battle-v1)는 남지 않는다
 check(JSON.stringify(KEYS1.filter(k=>!KEYS0.includes(k)))==='["brainpark-rpg2-backup-v1","brainpark-rpg2-v1"]','새 저장 키는 brainpark-rpg2-v1 과 정상 백업 키 둘뿐 (끝난 전투 키 없음)');
 /* 미니게임 8종: 화면에서 직접 눌러서 풀기 (연습 화면, 7세) */
 await p.click('[data-nav="kingdom"]');await p.waitForSelector('.r2-king');await p.click('[data-nav="practice"]');await p.waitForSelector('.r2-prac');
 const played={};
 async function open(gm){await p.evaluate(()=>{window.__r2run=null});await p.click(`[data-g="${gm}"]`);await p.waitForFunction(()=>window.__r2run&&window.__r2run.phase!=='ready');return p.evaluate(()=>window.__r2run.p)}
 async function result(){await p.waitForFunction(()=>!document.querySelector('.r2-mg'),null,{timeout:40000});return p.textContent('#r2msg')}
 // 기억력 카드: 10초 공개 → 뒤집기 → 1번만 선택
 let P=await open('memory');check(P.q.cards.length===8,'7세 카드 8장');await p.waitForTimeout(150);await shot(p,'pc-mg-memory-show');
 check((await p.$$('.r2-card[disabled]')).length===8,'보여 주는 동안은 못 누름');await p.evaluate(()=>__r2run.toAnswer());await p.waitForSelector('.r2-card:not([disabled])');await shot(p,'pc-mg-memory');
 await p.click(`.r2-card[data-i="${(P.a+1)%8}"]`);await p.click(`.r2-card[data-i="${P.a}"]`);played.memory=await result();check(/실패/.test(played.memory),'기억력 카드: 오답 → 실패, 두 번째 선택은 무시');
 P=await open('memory');await p.evaluate(()=>__r2run.toAnswer());await p.waitForSelector('.r2-card:not([disabled])');await p.click(`.r2-card[data-i="${P.a}"]`);check(/성공/.test(await result()),'기억력 카드: 정답 → 성공');
 // 숫자 순서
 P=await open('numseq');await p.waitForTimeout(100);await shot(p,'pc-mg-numseq-show');await p.evaluate(()=>__r2run.toAnswer());await p.waitForSelector('.r2-pad');for(const d of P.a)await p.click(`.r2-pad [data-k="${d}"]`);check(/성공/.test(await result()),'숫자 순서: 순서대로 누르면 성공');
 P=await open('numseq');await p.evaluate(()=>__r2run.toAnswer());await p.waitForSelector('.r2-pad');const wr=P.a.slice().reverse();if(JSON.stringify(wr)===JSON.stringify(P.a))wr[0]=(wr[0]+1)%10;for(const d of wr)await p.click(`.r2-pad [data-k="${d}"]`);check(/실패/.test(await result()),'숫자 순서: 다르면 실패');
 // 덧셈·뺄셈, 숫자 패턴: 숫자 패드 + 확인
 for(const gm of ['arith','pattern']){P=await open(gm);await p.waitForTimeout(80);await shot(p,'pc-mg-'+gm);for(const ch of String(P.a))await p.click(`.r2-pad [data-k="${ch}"]`);await p.click('.r2-pad [data-k="ok"]');check(/성공/.test(await result()),gm+': 정답 → 성공')}
 P=await open('arith');for(const ch of String(P.a+1))await p.click(`.r2-pad [data-k="${ch}"]`);await p.click('.r2-pad [data-k="ok"]');check(/실패/.test(await result()),'덧셈·뺄셈 오답 → 실패');
 // 저울: 실제 UI에서 단일 정답·다중 정답을 각각 재현한다. 출제 난수는 별도의 생성 테스트에서 검사.
 async function balanceFixture(weights){await p.evaluate(weights=>{const MG=BP2.MG,make=MG.makeProblem;MG.makeProblem=function(game,age,opt){MG.makeProblem=make;if(game!=='balance')throw Error('expected balance');const q={game,age:MG.ageKey(age),q:{target:9,weights},a:null,limit:MG.limits(game,age),sig:'fixture-balance-'+weights.join(',')};if(!MG.validate(q))throw Error('invalid balance fixture');return q}},weights);return open('balance')}
 P=await balanceFixture([4,5,2,7,3]);await shot(p,'pc-mg-balance');
 await p.click('.r2-w[data-i="0"]');check(await p.evaluate(()=>__r2run.phase==='answer'&&document.querySelectorAll('.r2-pw').length===1),'정답 미달 추를 한 번 올림');
 await p.click('.r2-w[data-i="0"]');check(await p.evaluate(()=>__r2run.phase==='answer'&&!document.querySelector('.r2-w.on,.r2-pw')),'같은 무게추를 다시 누르면 빠짐 (두 번 못 씀)');
 await p.click('.r2-w[data-i="0"]');await p.click('.r2-w[data-i="1"]');check(/성공/.test(await result()),'저울: 4+5=9 자동 성공');
 P=await balanceFixture([9,2,3,4,5]);await p.click('.r2-w[data-i="0"]');check(await p.evaluate(()=>__r2run.result==='success'),'저울: 단일 무게추 9도 즉시 성공');
 check(/성공/.test(await result()),'저울: 단일 정답 성공 결과 표시');
 P=await open('balance');const ix=await p.evaluate(()=>BP2.MG.balanceSolution(__r2run.p.q.target,__r2run.p.q.weights));if(!ix)throw Error('random balance has no solution');
 for(const i of ix)await p.click(`.r2-w[data-i="${i}"]`);check(/성공/.test(await result()),'저울: 실제 무작위 문제도 정답 선택 시 성공');
 // 도형 맞추기·칠교: 조각 고르기 → 돌리기 → 칸 누르기 (실제 클릭)
 for(const gm of ['shapefit','tangram']){P=await open(gm);await p.waitForTimeout(80);await shot(p,'pc-mg-'+gm);const tan=gm==='tangram';
  for(const s of P.a){await p.click(`.r2-piece[data-p="${s.i}"]`);
   // 원하는 방향이 될 때까지 돌리고(칠교 평행사변형은 뒤집기도), 조각 가운데 칸을 누른다
   const want=await p.evaluate(([tan,cells])=>tan?BP2.MG.tKey(cells):SHAPES_CORE.key(SHAPES_CORE.nrm(cells)),[tan,s.cells]);
   for(let k=0;k<8;k++){if(await p.getAttribute(`.r2-piece[data-p="${s.i}"]`,'data-k')===want)break;if(k===4)await p.click('[data-t="flip"]');else await p.click('[data-t="rot"]')}
   const xs=s.cells.map(c=>c[0]),ys=s.cells.map(c=>c[1]),w2=Math.max(...xs)-Math.min(...xs)+1,h2=Math.max(...ys)-Math.min(...ys)+1;
   await p.locator(`.r2-hit[data-x="${Math.min(...xs)+Math.floor((w2-1)/2)}"][data-y="${Math.min(...ys)+Math.floor((h2-1)/2)}"]`).click({force:true});
   check(!(await p.$(`.r2-piece[data-p="${s.i}"]`)),gm+' 조각 놓기 '+s.i)}
  const res=await result();check(/성공/.test(res),gm+': 화면에서 조각을 놓아 완성 → 성공 '+res)}
 // 규칙에 맞는 그림 찾기
 P=await open('rulefind');await p.waitForTimeout(80);await shot(p,'pc-mg-rulefind');const ai=P.q.opts.findIndex(o=>{const k=o.icon?'i:'+o.icon:[o.s,o.c,o.p,o.z,o.r,o.n].join('/');return k===P.a});await p.click(`.r2-opt[data-i="${ai}"]`);check(/성공/.test(await result()),'그림 찾기: 정답 → 성공');
 // 시간 초과
 P=await open('arith');await p.evaluate(()=>{__r2run.phaseEnd=Date.now()-1});check(/시간 초과/.test(await result()),'제한 시간이 지나면 시간 초과');
 // 안내 화면에서는 시간이 흐르지 않음
 await p.evaluate(()=>{window.__r2auto=false;window.__r2run=null});await p.click('[data-g="pattern"]');await p.waitForSelector('#r2go');await p.waitForTimeout(400);
 const rd=await p.evaluate(()=>({ph:__r2run.phase,t0:__r2run.t0}));check(rd.ph==='ready'&&rd.t0===0,'안내 화면(시작 전)에는 시간이 흐르지 않음');await p.click('#r2go');await p.evaluate(()=>__r2run.finish('fail'));await result();await p.evaluate(()=>{window.__r2auto=true});
 check(await p.evaluate(()=>localStorage.getItem('brainpark-v2'))===OLD,'미니게임 연습 뒤에도 기존 저장 그대로');
 /* 기존 게임 회귀: 기존 수학 몬스터 RPG도 그대로 열림 */
 await p.evaluate(()=>LEARN.hub());await p.click('#lrpg');await p.waitForSelector('#view .rhud,#view .town,#view canvas',{timeout:10000});check(true,'기존 RPG 입구 동작');
 check(!errs.length,'오류 없음 '+errs.slice(0,3).join(' | '));
 await ctx.close();

 /* 휴대폰 화면 */
 const m=await newApp(b,PORT,{viewport:{width:390,height:844}});const q=m.p;await q.evaluate(()=>{window.__r2auto=true});
 await q.click('#lrpg2');await q.click('.r2-ccard[data-c="archer"]');await q.waitForSelector('.r2-sk');await grantAll(q);await q.waitForSelector('.r2-sk:not(.locked)[data-s="archer_rain"]');for(const s of ['archer_triple','archer_rain','archer_frozen'])await q.click(`.r2-sk[data-s="${s}"]`);await shot(q,'mobile-skills');
 await q.click('#r2ok');await q.waitForSelector('.r2-king');await q.waitForTimeout(300);await shot(q,'mobile-kingdom');
 const ovf=await q.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);check(ovf,'휴대폰: 가로 넘침 없음 (왕국)');
 await q.click('[data-nav="map"]');await shot(q,'mobile-worldmap');await q.click('[data-p="forest"]');await q.click('[data-m="basic"]');await q.click('#r2fight');await q.waitForSelector('.r2-use:not([disabled])',{timeout:20000});await shot(q,'mobile-battle');
 check(await q.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'휴대폰: 가로 넘침 없음 (전투)');
 await q.evaluate(()=>{window.__r2auto=false;window.__r2run=null});await q.click('.r2-use[data-s="archer_rain"]');await q.waitForSelector('#r2go');await q.click('#r2go');await q.waitForTimeout(150);await shot(q,'mobile-mg-'+(await q.evaluate(()=>__r2run.p.game)));
 const fit=await q.evaluate(()=>{const b=document.querySelector('.r2-mgbox').getBoundingClientRect();return b.right<=innerWidth+1&&b.left>=-1});check(fit,'휴대폰: 미니게임 창이 화면 안');
 await q.evaluate(()=>__r2run.finish('fail'));await q.waitForFunction(()=>document.querySelector('.r2-def')&&window.__r2def&&!window.__r2def.result);await q.evaluate(()=>{const S=window.__r2def;S.press(S.t0);S.onTest()});await q.waitForSelector('.r2-use:not([disabled])',{timeout:20000});
 await q.evaluate(()=>{window.__r2huntNow=100000;BPX.go(BP2.UI.kingdom)});await q.click('[data-nav="map"]');await q.click('[data-p="forest"]');await q.click('[data-m="explore"]');
 // Phase 28.7-1 (바뀐 기대값): 진행 중인 전투가 있으면 새 사냥 대신 이어하기 → 그 전투를 끝낸 뒤 탐험형 시작
 await q.waitForSelector('#r2bgo',{timeout:15000});check(await q.evaluate(()=>(window.__r2huntRedirect||0)>0&&JSON.parse(localStorage.getItem('brainpark-rpg2-v1')).hunt.mode==='basic'),'[28.7-1] 전투 중 떠났다가 새 사냥 → 이어하기 (새 사냥 없음)');
 await q.evaluate(()=>{window.__r2auto=true});await q.click('#r2bgo');await q.waitForSelector('.r2-use:not([disabled])',{timeout:20000});await q.evaluate(()=>{__r2battle.B.mons.forEach(m=>{if(!m.dead)m.hp=1})});check(await winBattle(q,'archer_rain'),'[28.7-1] 이어 한 전투 승리');await q.evaluate(()=>{window.__r2auto=false});
 await q.waitForSelector('.r2-steps',{timeout:30000});await q.evaluate(()=>BPX.go(BP2.UI.kingdom));await q.click('[data-nav="map"]');await q.click('[data-p="forest"]');await q.click('[data-m="explore"]');await q.waitForSelector('.r2-mapview');await shot(q,'mobile-explore');
 check(await q.evaluate(()=>{const b=document.querySelector('.r2-mapview');return b.scrollWidth>b.clientWidth&&b.getBoundingClientRect().right<=innerWidth+1&&document.documentElement.scrollWidth<=innerWidth+1}),'휴대폰 20×20 지도 내부 스크롤·가로 넘침 없음');
 const beforeMove=(await G(q)).hunt.player.y;await q.click('[data-d="up"]');check((await G(q)).hunt.player.y===beforeMove-1,'휴대폰 방향 버튼 이동');await q.click('[data-nav="kingdom"]');await q.waitForSelector('.r2-king');check((await G(q)).hunt===null,'상단 왕국 복귀 시 탐험 종료');
 await q.evaluate(()=>{BPX.go(BP2.UI.practice)});for(const gm of ['memory','tangram','rulefind']){await q.evaluate(()=>{window.__r2run=null});await q.click(`[data-g="${gm}"]`);await q.click('#r2go');await q.waitForTimeout(120);if(gm==='memory')await q.evaluate(()=>__r2run.toAnswer());await q.waitForTimeout(80);
  await shot(q,'mobile-mg-'+gm);check(await q.evaluate(()=>{const b=document.querySelector('.r2-mgbox').getBoundingClientRect();return b.right<=innerWidth+1}),'휴대폰 미니게임 '+gm);await q.evaluate(()=>__r2run.finish('fail'));await q.waitForFunction(()=>!document.querySelector('.r2-mg'))}
 check(!m.errs.length,'휴대폰 오류 없음 '+m.errs.slice(0,3).join(' | '));await m.ctx.close();

 /* 오프라인: 서비스 워커가 새 파일을 캐시 → 인터넷 없이 새 게임 열림 */
 const o=await newApp(b,PORT,{sw:true});const op=o.p;
 await op.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.controller,null,{timeout:15000}).catch(()=>{});
 await op.reload();await op.waitForTimeout(800);
 const cached=await op.evaluate(async()=>{const ks=await caches.keys();const c=await caches.open(ks.find(k=>/rpg2/.test(k)));const r=await c.keys();return r.map(x=>new URL(x.url).pathname).filter(x=>/rpg2/.test(x)).length});
 check(cached>=15,'서비스 워커가 rpg2 파일 15개 캐시 ('+cached+')');
 await o.ctx.setOffline(true);await op.reload();await op.waitForSelector('#lrpg2',{timeout:10000});await op.click('#lrpg2');await op.waitForSelector('.r2-ccard');
 await op.click('.r2-ccard[data-c="sword"]');await op.waitForSelector('.r2-sk.on[data-s="sword_slash"]');await op.click('#r2ok');await op.waitForSelector('.r2-king');
 check(true,'오프라인에서 새 게임 열기·직업·스킬 장착');await o.ctx.setOffline(false);await o.ctx.close();
}catch(e){console.log('  ✗ 예외 '+(e&&e.stack||e));process.exitCode=1}finally{await b.close();srv.kill()}
 if(process.exitCode!==1)done('rpg2');else console.log('rpg2: 실패')})();
