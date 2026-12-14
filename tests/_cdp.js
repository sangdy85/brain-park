// 14차: Android WebView 용 작은 CDP 페이지 대용품.
//   Playwright connectOverCDP 는 WebView 에서 Browser 수준 명령(setDownloadBehavior)이 거부되고,
//   Playwright _android 는 실행 중 에뮬레이터가 끊기는 일이 있어, adb forward 한 디버깅 소켓에 직접 붙는다.
//   검사용 Debug APK(--test-hooks) 에서만 쓴다. Release 빌드는 디버깅 소켓이 없다.
//   tests/rpg2-app-play.js 가 쓰는 메서드만 둔다: evaluate, waitForFunction, waitForSelector, click, $, reload, on('pageerror'), context().addInitScript
'use strict';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ser=(fn,arg)=>typeof fn==='function'?`(${fn.toString()})(${arg===undefined?'':JSON.stringify(arg)})`:String(fn);

async function connect(port,{timeout=30000}={}){
 const t0=Date.now();let tgt=null,last='';
 while(Date.now()-t0<timeout){try{const r=await fetch(`http://127.0.0.1:${port}/json/list`);const l=await r.json();tgt=l.find(x=>x.type==='page'&&x.webSocketDebuggerUrl);if(tgt)break;last='page 없음'}catch(e){last=e.message}await sleep(500)}
 if(!tgt)throw new Error('WebView 디버깅 대상 없음: '+last);
 const ws=new WebSocket(tgt.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=e=>no(new Error('ws 연결 실패'))});
 let id=0;const wait=new Map(),ls={pageerror:[],close:[]};let closed=false;
 ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&wait.has(m.id)){const w=wait.get(m.id);wait.delete(m.id);m.error?w.no(new Error(m.error.message)):w.ok(m.result)}
  else if(m.method==='Runtime.exceptionThrown'){const d=m.params.exceptionDetails;const msg=(d.exception&&d.exception.description)||d.text;ls.pageerror.forEach(f=>f({message:msg}))}};
 ws.onclose=()=>{closed=true;for(const w of wait.values())w.no(new Error('Target page, context or browser has been closed (CDP)'));wait.clear();ls.close.forEach(f=>f())};
 const send=(method,params={},to=60000)=>new Promise((ok,no)=>{if(process.env.CDP_DEBUG)console.error('>',method,String(params.expression||params.type||'').slice(0,90));if(closed)return no(new Error('Target page, context or browser has been closed (CDP)'));const i=++id;wait.set(i,{ok,no});ws.send(JSON.stringify({id:i,method,params}));
  setTimeout(()=>{if(wait.has(i)){wait.delete(i);no(new Error(method+' 응답 없음 '+to+'ms'))}},to)});
 await send('Runtime.enable');await send('Page.enable');
 const evaluate=async(fn,arg)=>{const r=await send('Runtime.evaluate',{expression:ser(fn,arg),awaitPromise:true,returnByValue:true,userGesture:true});
  if(r.exceptionDetails){const d=r.exceptionDetails;throw new Error('evaluate: '+((d.exception&&d.exception.description)||d.text))}return r.result.value};
 const poll=async(expr,what,timeout)=>{const t0=Date.now();let err='';while(Date.now()-t0<timeout){try{const v=await evaluate(expr);if(v)return v}catch(e){err=e.message;if(closed)throw e}await sleep(100)}throw new Error(`${what}: Timeout ${timeout}ms exceeded ${err}`)};
 const q=(sel,i)=>`document.querySelectorAll(${JSON.stringify(sel)})[${i|0}]`;
 const visible=(sel,i)=>`(()=>{const e=${q(sel,i)};if(!e)return false;const r=e.getBoundingClientRect();const s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'})()`;
 const click=async(sel,{timeout=30000}={},i=0)=>{await poll(visible(sel,i),'page.click '+sel,timeout);
  const c=await evaluate(`(()=>{const e=${q(sel,i)};e.scrollIntoView({block:'center',inline:'center'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  await sleep(30);
  // 실제 화면 입력과 같은 경로: 화면 좌표에 눌림·뗌 (가려져 있으면 가린 요소가 받는다 — Playwright 처럼 가림 확인은 하지 않음)
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:c.x,y:c.y,button:'left',clickCount:1});};
 let initSeq=0,mx=0,my=0,mb=0;
 const key=(type,k)=>{const one=k.length===1;return send('Input.dispatchKeyEvent',{type:type==='keyDown'&&one?'keyDown':type,key:k,code:one&&/\d/.test(k)?'Digit'+k:one?'Key'+k.toUpperCase():k,text:type==='keyDown'&&one?k:undefined,windowsVirtualKeyCode:one?k.toUpperCase().charCodeAt(0):({Enter:13,Escape:27,Space:32,' ':32,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40}[k]||0)})};
 const handle=(sel,i)=>({click:o=>click(sel,o,i),getAttribute:a=>evaluate(`(()=>{const e=${q(sel,i)};return e?e.getAttribute(${JSON.stringify(a)}):null})()`)});
 const page={
  evaluate,
  waitForFunction:async(fn,arg,o)=>poll(ser(fn,arg===null?undefined:arg),'page.waitForFunction',(o&&o.timeout)||30000),
  waitForSelector:async(sel,o)=>poll(visible(sel),'page.waitForSelector '+sel,(o&&o.timeout)||30000),
  click,
  $:async sel=>(await evaluate(`!!document.querySelector(${JSON.stringify(sel)})`))?handle(sel,0):null,
  $$:async sel=>{const n=await evaluate(`document.querySelectorAll(${JSON.stringify(sel)}).length`);return Array.from({length:n},(_,i)=>handle(sel,i))},
  reload:async()=>{await send('Page.reload',{ignoreCache:false});await sleep(300);await poll('document.readyState==="complete"','reload',60000)},
  on:(ev,f)=>{(ls[ev]||(ls[ev]=[])).push(f)},
  context:()=>({addInitScript:async src=>{initSeq++;await send('Page.addScriptToEvaluateOnNewDocument',{source:ser(src)})}}),
  mouse:{move:async(x,y)=>{mx=x;my=y;await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:mb?'left':'none'})},
   down:async()=>{mb=1;await send('Input.dispatchMouseEvent',{type:'mousePressed',x:mx,y:my,button:'left',clickCount:1})},
   up:async()=>{mb=0;await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:mx,y:my,button:'left',clickCount:1})},
   click:async(x,y)=>{mx=x;my=y;for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})}},
  keyboard:{down:k=>key('keyDown',k),up:k=>key('keyUp',k),press:async k=>{await key('keyDown',k);await key('keyUp',k)}},
  waitForTimeout:ms=>sleep(ms),
  close:async()=>{try{ws.close()}catch(e){}},
  isClosed:()=>closed};
 return page}
module.exports={connect};
