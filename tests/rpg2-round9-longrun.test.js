// 9차: 장기 저장 안전성 (Chromium, 실제 localStorage·IndexedDB 원장) — 지급 키 600개·열린 상자 표시 100개 상한이 찬 뒤에도 (기본 1000전투, LONG_N=10000 로컬)
//   ① 골드 = 전투 지급 합 + 판매 − 건설 (정산 일치) ② 상한 정리 뒤 오래된 판정·상자 개봉·판매·건설 요청 재전송이 다시 처리되지 않음
//   ③ 완료한 챕터 다시 하기: 완료 기록 1번 ④ 과거 백업 복원 뒤 원장 대조 두 번 → 두 번째는 바뀜 없음 ⑤ 저장 공간 부족이면 quota 로 알리고 이전 저장 유지
//   ⑥ 영구 원장(개봉·판매 기록)은 정리하지 않음. 별도 이름 공간(bp2lab-long:)·별도 IndexedDB 를 쓰는 시험용 저장 (플레이 저장·운영 저장 아님).
// 합성 마스터·합성 편성 (원본 아님). 미니게임 결과만 성공 고정(시험 설정, 진단 모드와 같은 경로), 전투 공식·드롭·보상은 엔진 그대로.
// 여러 탭 충돌은 rpg2-round7-safety·rpg2-lab-tabs, 원장 손상·유실은 rpg2-ledger 가 따로 검사.
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const fs=require('fs'),path=require('path');
const PORT=+process.env.PORT||8902,N=+process.env.LONG_N||1000;
const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/ep1-synthetic.json'),'utf8'));const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();let R;
try{const p=await (await br.newContext()).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest`);await p.waitForFunction(()=>window.__labReady===true);
 R=await p.evaluate(async({FIX,CSV,N})=>{const B=window.BP2,LAB=B.LAB,LG=B.LEDGER,KD=B.LAB_KINGDOM;const M0=B.LAB_MASTER.build(FIX).master;const M=B.LAB_PLAN.attach(M0,B.LAB_PLAN.build(M0,B.LAB_PLAN.parseCsv(CSV).rows)).master;
  const PRE='bp2lab-long:',IDB='brainpark-rpg2-lab-long';for(const k of Object.keys(localStorage))if(k.startsWith(PRE))localStorage.removeItem(k);await new Promise(r=>{const q=indexedDB.deleteDatabase(IDB);q.onsuccess=q.onerror=q.onblocked=()=>r()});
  const L=LAB.open({prefix:PRE,idbName:IDB});LAB.useMaster(L,M);await LAB.newChar(L,'sword',{master:M.id,baseSet:true});const v=()=>LAB.battleView(L);const out={};
  const acc={gold:LAB.read(L).gold,sold:0,spent:0};let firstReq=null,firstBox=null,firstSold=null,backup200=null,buildReq=null,opened=0,sold=0,maxPaid=0,maxOpenedMark=0;const sizes=[];
  async function fight(){let x=v(),first=null;for(let i=0;i<300&&!x.rec.end;i++){if(x.B.phase==='player'){const ids=x.rec.skills.filter(id=>id!==LAB.superId(LAB.read(L).cls)&&x.B.canUse(id).ok);const req={kind:'atk',skill:ids[0],mg:'success'};const r=await LAB.act(L,req,x.n,x.rec.bid);if(!first)first={req,n:x.n,bid:x.rec.bid};if(r.ok)for(const q of r.pays||[])acc.gold+=q.gold|0}else await LAB.act(L,{kind:'def',tier:'great'},x.n,x.rec.bid);x=v()}return {end:x.rec.end,first}}
  for(const ch of [1,3]){await LAB.startChapter(L,ch);for(let b=0;b<5;b++){const d=LAB.read(L);if(!d.labHunt||d.labHunt.done||d.labHunt.mode!=='chapter')break;await LAB.startBattle(L);const f=await fight();await LAB.endBattle(L);if(f.end!=='win')break}await LAB.kingdom(L)}
  out.chDone=Object.keys(LAB.read(L).labCh.done).join();await LAB.startChapter(L,1);for(let b=0;b<3;b++){const d=LAB.read(L);if(!d.labHunt||d.labHunt.done||d.labHunt.mode!=='chapter')break;await LAB.startBattle(L);await fight();await LAB.endBattle(L)}await LAB.kingdom(L);out.chDoneAfter=Object.keys(LAB.read(L).labCh.done).join();
  const regionHunt=()=>LAB.setHunt(L,{region:M.regions[0].id,kind:'region'});await regionHunt();
  for(let b=1;b<=N;b++){let d=LAB.read(L);if(!d.labHunt||d.labHunt.done){await LAB.kingdom(L);await regionHunt()}
   const s=await LAB.startBattle(L);if(!s.ok){await LAB.kingdom(L);await regionHunt();continue}const f=await fight();if(!firstReq)firstReq=f.first;await LAB.endBattle(L);{const dd=LAB.read(L);maxPaid=Math.max(maxPaid,Object.keys(dd.paid).length);maxOpenedMark=Math.max(maxOpenedMark,dd.drops.filter(x=>x&&LAB.boxOpened(dd,x.bid)).length)}   /* 상한은 전투를 끝낼 때 적용 → 그 직후에 잼 */if(f.end!=='win')await LAB.kingdom(L);
   if(b%10===0){d=LAB.read(L);for(const x of d.drops.filter(x=>x&&x.bid&&!LAB.boxOpened(d,x.bid))){const r=await LAB.openBox(L,x.bid);if(r&&r.ok){opened++;if(!firstBox)firstBox=x.bid}else out.openFail=r&&r.why}
    d=LAB.read(L);for(const it of d.bag.filter(x=>x&&x.uid&&!['epic','legendary','mythic'].includes(x.grade))){const g0=LAB.read(L).gold;const r=await LAB.sellLogged(L,it.uid);if(r&&r.ok){sold++;acc.sold+=LAB.read(L).gold-g0;if(!firstSold)firstSold=it.uid}else out.sellFail=r&&r.why}}
   if(b===50){const c=KD.canUpgrade(LAB.read(L),'hall');if(c.ok){buildReq='qa-build-1';const g0=LAB.read(L).gold;await LAB.build(L,'hall',buildReq);acc.spent+=g0-LAB.read(L).gold}}
   if(b===200)backup200=localStorage.getItem(PRE+'brainpark-rpg2-backup-v1');
      if(b%Math.max(100,N/10)===0)sizes.push(Object.keys(localStorage).filter(k=>k.startsWith(PRE)).reduce((s,k)=>s+localStorage.getItem(k).length,0))}
  let d=LAB.read(L);out.big=Object.entries(d).map(([k,x])=>[k,JSON.stringify(x||'').length]).sort((a,b)=>b[1]-a[1]).slice(0,8);out.ledgerLen=await (async()=>{try{const e=await L.ledger();return JSON.stringify(LG.ledOf(d)||'').length}catch(_){return null}})();Object.assign(out,{N,opened,sold,maxPaid,maxOpenedMark,paid:Object.keys(d.paid).length,gold:d.gold,acc,sizes,battles:d.kills?Object.values(d.kills).reduce((a,b)=>a+b,0):null});
  const g0=d.gold;const r1=await LAB.act(L,firstReq.req,firstReq.n,firstReq.bid);out.resendAct={ok:r1.ok,why:r1.why,gold:LAB.read(L).gold===g0};
  const bag0=LAB.read(L).bag.length;const r2=firstBox?await LAB.openBox(L,firstBox):null;out.resendBox={why:r2&&(r2.why||(r2.dup?'dup':'ok')),firstBox:!!firstBox,inDrops:LAB.read(L).drops.some(x=>x&&x.bid===firstBox),bag:LAB.read(L).bag.length===bag0};
  const r3=firstSold?await LAB.sellLogged(L,firstSold):null;out.resendSell={why:r3&&r3.why,ok:r3&&r3.ok,gold:LAB.read(L).gold===g0};
  if(buildReq){const lv=KD.levelOf(LAB.read(L).kingdom,'hall');const r4=await LAB.build(L,'hall',buildReq);out.resendBuild={dup:!!r4.dup,lv:KD.levelOf(LAB.read(L).kingdom,'hall')===lv,gold:LAB.read(L).gold===g0}}
  const led=LG.ledOf(LAB.read(L));out.ledgerKeepsFirst=!!led&&firstBox?LG.hasId(led.opened,firstBox,'O')===true:null;
  // 과거 백업 복원 → 다시 열기(원장 대조) 2번
  if(backup200){const bk=JSON.parse(backup200);localStorage.setItem(PRE+'brainpark-rpg2-v1',bk.data);L.close&&L.close();const L2=LAB.open({prefix:PRE,idbName:IDB});const env=await L2.ledger();const p1=await LG.reconcile(env);const s1=JSON.stringify(LAB.read(L2));const p2=await LG.reconcile(env);const s2=JSON.stringify(LAB.read(L2));
   out.restore={p1:p1&&(p1.state||p1.why||p1.ok),p2:p2&&(p2.state||p2.why||p2.ok),same:s1===s2,goldRestored:LAB.read(L2).gold};L2.close&&L2.close()}
  // 저장 공간 부족 (가짜 저장소, 6KB)
  {const m=new Map();const size=()=>[...m.entries()].reduce((s,[k,x])=>s+k.length+x.length,0);const ls={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,x)=>{x=String(x);if(size()-(m.has(k)?m.get(k).length:0)+x.length>9000){const e=new Error('quota');e.name='QuotaExceededError';throw e}m.set(k,x)},removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}};
   const L3=LAB.open({ls,prefix:'bp2lab-q:',idbName:'brainpark-rpg2-lab-q'});LAB.useMaster(L3,M);const nc=await LAB.newChar(L3,'mage',{master:M.id,baseSet:true});const before=ls.getItem('bp2lab-q:brainpark-rpg2-v1');const r=await L3.SAVE.tx('qa-big',x=>{x.labJunk='x'.repeat(9000);return {ok:true}});
   out.quota={nc:nc.ok,ok:r.ok,why:r.why,same:ls.getItem('bp2lab-q:brainpark-rpg2-v1')===before,cls:LAB.read(L3)&&LAB.read(L3).cls}}
  for(const k of Object.keys(localStorage))if(k.startsWith(PRE))localStorage.removeItem(k);return out},{FIX,CSV,N});
 const o=R;if(process.env.LONG_OUT)fs.writeFileSync(process.env.LONG_OUT,JSON.stringify(o,null,1));
 check(o.chDone==='1,3'&&o.chDoneAfter==='1,3','챕터 1·3 완료, 다시 하기 뒤에도 완료 기록 그대로');
 check(o.opened>0&&o.sold>0,`실제 원장으로 상자 개봉 ${o.opened}번·판매 ${o.sold}번 ${o.openFail||''}`);
 check(o.maxPaid<=600,`${N}전투 동안 지급 키 최대 ${o.maxPaid}개 ≤ 600`);
 check(o.maxOpenedMark<=100,`전투 끝낼 때마다 열린 상자 표시 최대 ${o.maxOpenedMark}개 ≤ 100`);
 check(o.gold===o.acc.gold+o.acc.sold-o.acc.spent,`골드 정산 일치: 저장 ${o.gold} = 지급 ${o.acc.gold} + 판매 ${o.acc.sold} − 건설 ${o.acc.spent}`);
 const sz=o.sizes,seg=Math.max(100,N/10),i0=Math.floor((sz.length-1)/2),per1000=(sz[sz.length-1]-sz[i0])*1000/((sz.length-1-i0)*seg);/* 뒤쪽 절반의 평균 기울기 (상자 드롭이 무작위라 한 구간만 재면 흔들림) */const room=Math.floor((5*1024*1024-sz[sz.length-1])/Math.max(1,per1000)*1000);
 /* 정리되는 칸(지급 키·열린 상자 표시·왕국 기록)은 상한, 계속 느는 것은 영구 원장 사본(led: 판매·개봉 기록)뿐 — 지우지 않는 것이 정책 */
 check(sz[sz.length-1]<(200+12*Math.max(0,N-1000)/1000)*1024&&per1000<12*1024&&room>100000,`저장(본+백업) ${sz.map(x=>Math.round(x/1024)+'KB').join('→')}: 뒤쪽 절반 평균 1000전투당 ${Math.round(per1000/1024)}KB 증가(영구 원장), 5MB 까지 약 ${room.toLocaleString()}전투 여유`);
 check(o.big.filter(([k])=>['paid','drops','kingdom','rec'].includes(k)).every(([k,n])=>n<40*1024),'정리 대상 칸 각각 40KB 미만 '+o.big.slice(0,6).map(([k,n])=>k+':'+Math.round(n/1024)+'KB').join(','));
 check(!o.resendAct.ok&&o.resendAct.gold,'첫 전투 판정 요청 재전송: 거부 ('+o.resendAct.why+'), 골드 그대로');
 check(o.resendBox.firstBox&&o.resendBox.why!=='ok'&&o.resendBox.bag,'첫 상자 개봉 재전송(표시 정리됨: '+(!o.resendBox.inDrops)+'): 다시 열리지 않음 ('+o.resendBox.why+')');
 check(o.resendSell&&!o.resendSell.ok&&o.resendSell.gold,'첫 판매 재전송: 골드 그대로 ('+(o.resendSell&&o.resendSell.why)+')');
 if(o.resendBuild)check(o.resendBuild.dup&&o.resendBuild.lv&&o.resendBuild.gold,'50전투째 건설 요청 재전송: 중복 처리, 골드·단계 그대로');
 check(o.ledgerKeepsFirst===true,'영구 원장(개봉 기록)은 정리되지 않음 — 첫 상자 기록 남음');
 check(o.restore&&o.restore.same,'200전투째 백업 복원 뒤 원장 대조 두 번: 두 번째는 바뀜 없음 ('+(o.restore&&o.restore.p1)+')');
 check(o.quota.nc&&!o.quota.ok&&o.quota.why==='quota'&&o.quota.same&&o.quota.cls==='mage','저장 공간 부족: quota 로 알리고 이전 저장 그대로');
 check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
}finally{await br.close();srv.kill&&srv.kill()}
done(`9차 장기 저장 ${N}전투`)})().catch(e=>{console.error(e);process.exit(1)});
