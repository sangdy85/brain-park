// 명탐정 사건 350개를 화면에서 하나씩 열어 단서를 모으고 정답을 맞힌다. 기존 150개 id가 그대로인지, 별이 저장되는지도 확인한다.
const {chromium}=require('playwright');const {serve,newApp,check,done}=require('./_util');
(async()=>{const port=8791,srv=await serve(port);const b=await chromium.launch();
try{const {p,errs}=await newApp(b,port);
 const info=await p.evaluate(()=>{const d=window.LEARN_DATA.detective;return {n:d.length,ids:d.map(c=>c.id),byL:Array.from({length:15},(_,i)=>d.filter(c=>c.L===i+1).length)}});
 check(info.n===350,'사건 수 '+info.n);
 for(let L=1;L<=15;L++)for(let i=1;i<=10;i++)check(info.ids.includes(`det-${String(L).padStart(2,'0')}-${String(i).padStart(2,'0')}`),'기존 id 없음 '+L+'-'+i);
 let solved=0;
 for(let L=1;L<=15;L++)for(let u=0;u<info.byL[L-1];u++){
  await p.evaluate(([L,u])=>BP.go(()=>LEARN.play(LEARN.games.det,{L,unit:u})),[L,u]);await p.waitForTimeout(30);
  const ok=await p.evaluate(async()=>{const D=window.__LDET;if(!D)return 'no hook';D.collectAll();D.think();await new Promise(r=>setTimeout(r,20));const c=D.c;
   if(c.kind==='order'){for(const it of c.items){const b=[...document.querySelectorAll('.lchip')].find(b=>b.textContent===it&&!b.disabled);if(!b)return 'chip '+it;b.click()}document.querySelector('#dok').click()}
   else{const b=document.querySelector(`.lc[data-k="${c.answer}"]`);if(!b)return 'choice';b.click()}
   await new Promise(r=>setTimeout(r,20));const t=document.querySelector('.ldcase,.lboard,#lboard');return document.querySelector('#dfin')?'ok':'no finish '+(t?t.textContent.slice(0,80):'')});
  check(ok==='ok',`L${L} #${u}: ${ok}`);if(ok==='ok'){await p.click('#dfin');solved++}}
 const best=await p.evaluate(()=>LEARN.st().g.det.best);const three=Object.values(best).filter(v=>v===3).length;
 check(three===350,'별 3개 기록 수 '+three);console.log('  풀이 완료',solved,'개');
 check(errs.length===0,'콘솔 오류: '+errs.slice(0,3).join(' | '));
}finally{await b.close();srv.kill()}done('detective')})();
