// 테스트 공용: 저장소 폴더를 로컬 서버로 띄우고, 첫 실행 설정을 끝낸 페이지를 돌려준다.
const {spawn}=require('child_process'),path=require('path'),http=require('http');
const ROOT=path.join(__dirname,'..');
function serve(port,root){const p=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:root||ROOT,stdio:'ignore'});
 return new Promise((ok,no)=>{let n=0;const t=setInterval(()=>{http.get(`http://127.0.0.1:${port}/index.html`,r=>{r.resume();clearInterval(t);ok(p)}).on('error',()=>{if(++n>50){clearInterval(t);p.kill();no(new Error('server'))}})},100)})}
async function newApp(browser,port,opt={}){const ctx=opt.ctx||await browser.newContext({viewport:opt.viewport||{width:900,height:1100},serviceWorkers:opt.sw?'allow':'block'});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.goto(`http://127.0.0.1:${port}/index.html#bptest`);
 if(opt.save)await p.evaluate(s=>{localStorage.clear();localStorage.setItem('brainpark-v2',s)},opt.save);else await p.evaluate(()=>localStorage.clear());
 // 사냥마다 모험 별 5개를 쓰는 규칙은 tests/hunt.test.js가 검사한다. 나머지 테스트는 별 걱정 없이 사냥하도록 테스트 모드에서만 끈다
 await p.evaluate(on=>{if(on)localStorage.setItem('bptest-freehunt','1');else localStorage.removeItem('bptest-freehunt')},!opt.realHunt);
 await p.reload();
 if(!opt.save){await p.fill('#nm','테스트');await p.click('.age[data-a="7"]');await p.click('#start')}
 return {p,ctx,errs}}
let fails=0,total=0;const check=(ok,msg)=>{total++;if(!ok){fails++;console.log('  ✗ '+msg)}};
const done=name=>{console.log(fails?`${name}: 실패 ${fails}건 (검사 ${total}개)`:`${name}: 통과 (검사 ${total}개)`);process.exitCode=fails?1:0};
module.exports={serve,newApp,check,done,ROOT};
