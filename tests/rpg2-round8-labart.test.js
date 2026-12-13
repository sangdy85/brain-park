// 8차: 시험 화면 전용 그림 등록 경로 — install --lab 은 lab/art/·present-lab.js 만 쓰고 운영 assets/present.js 는 그대로.
//   시험 화면은 운영 목록 위에 시험 그림을 덧씌워 실제로 표시, 운영 화면(index.html)은 시험 그림 목록을 읽지 않음. 그림은 코드로 만든 합성 PNG.
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const PNG=require('../tools/ai-assets/png.js');const GEN=require('../tools/rpg2-ep1-gen.js');
const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const PORT=+process.env.PORT||8898,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;const FIX=path.join(__dirname,'fixtures/ep1-synthetic.json');
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n';
const png=(w,h)=>{const data=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){data[i*4]=200;data[i*4+1]=80;data[i*4+2]=60;data[i*4+3]=255}return Buffer.from(PNG.encode({width:w,height:h,data}))};
(async()=>{
 // 1) 키 규칙·present-lab.js 만들기 (임시 폴더)
 check(GEN.labKeyOf({group:'몬스터',spec:null,path:'assets/monsters/ep1-syn_a1.png'})==='mon.ep1-syn_a1','새 규격 몬스터 키 = mon.ep1-<원본 id> (화면 monKeys 와 같음)');
 check(GEN.labKeyOf({group:'직업',spec:'hero.sword',path:'assets/classes/hero-sword.png'})==='hero.sword','manifest 규격이 있으면 규격 id');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'r8art-'));fs.writeFileSync(path.join(tmp,'ep1-syn_a1.png'),png(40,40));fs.writeFileSync(path.join(tmp,'broken.png'),'not a png');
 const map=GEN.writeLabPresent(tmp,{'mon.ep1-syn_a1':{file:'ep1-syn_a1.png'},'mon.broken':{file:'broken.png'},'mon.gone':{file:'gone.png'}});
 check(Object.keys(map).join()==='mon.ep1-syn_a1','실제 PNG 파일만 목록에 (깨진 파일·없는 파일 제외)');
 const js=fs.readFileSync(path.join(tmp,'present-lab.js'),'utf8');check(/BP_ASSETS_LAB=/.test(js)&&!/BP_ASSETS=/.test(js),'present-lab.js 는 시험 목록(BP_ASSETS_LAB)만 정의, 운영 목록은 건드리지 않음');
 const opHash=crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname,'../assets/present.js'))).digest('hex');
 // 2) 화면: 시험 화면은 시험 그림 표시, 운영 화면은 읽지 않음
 const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
 try{const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await ctx.route('**/lab/art/present-lab.js',r=>r.fulfill({contentType:'application/javascript',body:js.replace('../lab/art/','/__labart/')}));
  await ctx.route('**/__labart/**',r=>r.fulfill({contentType:'image/png',body:png(40,40)}));
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);
  check(await p.evaluate(()=>window.__labArt.lab===1&&window.__labArt.ART_SRC('mon.ep1-syn_a1')==='lab'),'시험 화면이 시험 그림 목록을 읽음 (출처 lab)');
  await p.setInputFiles('#mfile',FIX);await p.waitForSelector('#usem');await p.click('[data-c="mage"]');await p.waitForSelector('#tabs button[data-t]');
  await p.click('#tabs button[data-t="adv"]');await p.setInputFiles('#pfile',{name:'plan.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForSelector('#adv [data-ch="1"]:not([disabled])');
  await p.click('#adv [data-ch="1"]');await p.waitForFunction(()=>document.querySelector('#battle .st-mon img.art'),null,{timeout:20000}).catch(()=>{});
  const im=await p.evaluate(()=>{const i=document.querySelector('#battle .st-mon img.art');return i?{src:i.getAttribute('src'),w:i.naturalWidth,ok:i.complete}:null});
  check(im&&/__labart/.test(im.src)&&im.w===40,'시험 등록 그림이 전투 무대에 실제로 표시 '+JSON.stringify(im));
  const op=await ctx.newPage();await op.goto(`http://127.0.0.1:${PORT}/index.html`);await op.waitForTimeout(800);
  check(await op.evaluate(()=>typeof window.BP_ASSETS_LAB==='undefined'),'운영 화면은 시험 그림 목록을 읽지 않음');
  check(crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname,'../assets/present.js'))).digest('hex')===opHash,'운영 present.js 변경 없음');
  check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
 }finally{await br.close();srv.kill&&srv.kill();fs.rmSync(tmp,{recursive:true,force:true})}
 done('8차 시험 화면 전용 그림 경로')})();
