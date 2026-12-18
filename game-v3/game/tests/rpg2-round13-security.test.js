// 13차 보안·비정상 입력 (시험 저장·합성 자료만, 외부 서버 없음).
//   ① 저장 변조: 골드 음수·무한대·문자열·null·소수·2^53 초과, 경험치 음수 → 손상으로 처리(골드 0), 화면 오류 없음, 상점 구매 꺼짐
//   ② 묶음 자료의 이름에 HTML·스크립트 → 화면에 글자로만 보이고 실행되지 않음 (전투·직업·모험 화면)
//   ③ 깨진 JSON·다른 형식 파일 불러오기 → 거부, 저장 그대로
//   ④ 외부 네트워크 요청 0 (모든 요청이 같은 출처)
// 로컬 저장 게임이라 사용자 본인의 직접 변조를 완벽히 막는다고 주장하지 않아요. 여기서는 잘못된 값이 게임 계산으로 들어가지 않는지만 봐요.
'use strict';
const {chromium,ctxOpts}=require('./_pw');const {serve,check,done}=require('./_util');const path=require('path'),fs=require('fs');
const PORT=+process.env.PORT||8927,ORIGIN=`http://127.0.0.1:${PORT}`,URL=`${ORIGIN}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n';
const idle=p=>p.waitForFunction(()=>!window.__lab.busy&&!document.querySelector('.m2')&&!document.querySelector('.r2-def'),null,{timeout:60000});
const MAIN='bp2lab:brainpark-rpg2-v1',BACK='bp2lab:brainpark-rpg2-backup-v1';
(async()=>{const srv=await serve(PORT);const br=await chromium.launch();const errs=[],ext=[];
try{
 const ctx=await br.newContext(ctxOpts({viewport:{width:390,height:844},serviceWorkers:'block'}));const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 ctx.on('request',r=>{const u=r.url();if(!u.startsWith(ORIGIN)&&!u.startsWith('data:')&&!u.startsWith('blob:'))ext.push(u)});
 await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);
 // ② 이름에 HTML·스크립트를 넣은 합성 묶음
 const X='<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
 const fx=JSON.parse(fs.readFileSync(FIX,'utf8'));fx.monsters=fx.monsters.map(m=>Object.assign({},m,{name:m.name+X,region:m.region+X}));
 await p.setInputFiles('#mfile',{name:'evil.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fx))});await p.waitForSelector('#usem');await p.click('[data-c="sword"]');await p.waitForSelector('#tabs button[data-t]');
 await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');
 await p.click('#adv [data-ch="1"]');await p.waitForFunction(()=>document.getElementById('s-battle').classList.contains('on'));await idle(p);await p.waitForTimeout(300);
 const xs=await p.evaluate(()=>({xss:window.__xss,imgs:document.querySelectorAll('img[src="x"]').length,scripts:[...document.scripts].filter(s=>/__xss/.test(s.textContent)).length,shown:/onerror=/.test(document.body.innerText)}));
 check(xs.xss===undefined&&xs.imgs===0&&xs.scripts===0&&xs.shown,'② 묶음 이름의 HTML·스크립트는 실행되지 않고 글자로만 보임 '+JSON.stringify(xs));
 await p.evaluate(()=>window.__lab.L.SAVE.tx('t-end',d=>{if(d.labBattle){d.labBattle.end='lose';d.labHunt.done=true}return {ok:true}}));await p.reload();await p.waitForFunction(()=>window.__labReady===true);await p.click('#bclose').catch(()=>{});await idle(p);
 // ③ 깨진 JSON·다른 형식: 새 창 시작 화면에서 잘못된 파일 4개 → 거부(묶음 화면으로 안 넘어감, 저장 그대로), 그 뒤 정상 묶음은 들어감
 {const c3=await br.newContext(ctxOpts({viewport:{width:390,height:844},serviceWorkers:'block'}));const q=await c3.newPage();q.on('pageerror',e=>errs.push(e.message));
  await q.goto(URL);await q.waitForFunction(()=>window.__labReady===true);
  const snap=()=>q.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));const s0=await snap();let tried=0,leaked=0;
  for(const [nm,buf] of [['broken.json','{"monsters":[{"id":'],['other.json',JSON.stringify({hello:'world'})],['wrongtype.json',JSON.stringify({monsters:'x'.repeat(10)})],['empty.json','']]){
   if(!await q.evaluate(()=>!!document.querySelector('#mfile')))break;await q.setInputFiles('#mfile',{name:nm,mimeType:'application/json',buffer:Buffer.from(buf)});await q.waitForTimeout(400);tried++;
   if(await q.evaluate(()=>!!document.querySelector('#usem')))leaked++}
  const s1=await snap();await q.setInputFiles('#mfile',FIX);const okAfter=await q.waitForSelector('#usem',{timeout:8000}).then(()=>true,()=>false);
  check(tried===4&&leaked===0&&s0===s1&&okAfter,'③ 깨진 JSON·다른 형식·빈 파일 4개 → 거부·저장 그대로, 뒤이은 정상 묶음은 들어감 (시도 '+tried+', 통과됨 '+leaked+')');await c3.close()}
 // ① 저장 변조
 const bad=[['골드 음수','"gold":-50'],['골드 무한대','"gold":1e400'],['골드 문자열','"gold":"abc"'],['골드 null','"gold":null'],['골드 소수','"gold":1.5'],['골드 2^53 초과','"gold":9007199254740993'],['경험치 음수','"exp":-1']];
 for(const [nm,rep] of bad){const key=rep.split(':')[0];
  await p.evaluate(([MAIN,BACK,key,rep])=>{for(const k of [MAIN,BACK]){const raw=localStorage.getItem(k);if(raw)localStorage.setItem(k,raw.replace(new RegExp(key+':[^,}]*'),rep))}},[MAIN,BACK,key,rep]);
  await p.reload();await p.waitForFunction(()=>window.__labReady===true,null,{timeout:20000}).catch(()=>{});
  const r=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L);return d?{gold:d.gold,exp:d.exp}:null});
  await p.click('#tabs button[data-t="shop"]').catch(()=>{});/* 2026-12-15 등급별 물약 상점: 카드는 늘 눌리고 서버 판단(canBuyBundle)이 거부 → 화면의 상품 중 살 수 있는 것이 있는지 */const buyOn=await p.evaluate(()=>{const d=window.__lab.LAB.read(window.__lab.L),SH=window.BP2.LAB_SHOP;return !!d&&[...document.querySelectorAll('#shop [data-offer]')].some(b=>SH.canBuyBundle(d,b.dataset.offer).ok)});
  check(r&&Number.isSafeInteger(r.gold)&&r.gold>=0&&r.gold<1e9&&Number.isFinite(r.exp)&&r.exp>=0&&!buyOn,`① ${nm} → 게임 계산에 들어가지 않음 (읽은 값 ${JSON.stringify(r)}, 구매 ${buyOn?'켜짐':'꺼짐'})`)}
 check(ext.length===0,'④ 외부 네트워크 요청 0 '+ext.slice(0,3).join(' '));
 check(errs.length===0,'화면 오류 0 '+errs.slice(0,2).join('|'));await ctx.close();
}catch(e){check(false,'예외 '+(e&&e.stack||e))}finally{await br.close();srv.kill()}
done('13차 보안·비정상 입력');})();
