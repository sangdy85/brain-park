// 그림 에셋 검사: (1) tools/assets.js가 잘못된 이름·깨진 파일·투명 여부를 잡고 올바른 그림만 present.js에 넣는지
// (2) 코드 수정 없이 그림이 적용되는지(영어 단어·RPG 몬스터), 못 불러온 그림은 원래 임시 그림으로 돌아가는지
// (3) 서비스 워커가 앱 파일과 넣은 그림을 캐시해서 오프라인으로 다시 열어도 그림까지 나오는지
// 저장소를 임시 폴더에 복사해서 검사한다 (저장소 파일은 바꾸지 않음)
const {chromium}=require('playwright');const {serve,newApp,check,done,ROOT}=require('./_util');
const fs=require('fs'),path=require('path'),os=require('os'),zlib=require('zlib'),{execFileSync}=require('child_process');
function png(w,h,rgba){const crc=b=>{let c,t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}let x=0xffffffff;for(const v of b)x=t[(x^v)&255]^(x>>>8);return (x^0xffffffff)>>>0};
 const ch=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c])};
 const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=6;const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++){raw[y*(w*4+1)]=0;for(let x=0;x<w;x++){const o=y*(w*4+1)+1+x*4;raw[o]=rgba[0];raw[o+1]=rgba[1];raw[o+2]=rgba[2];raw[o+3]=(x-w/2)**2+(y-h/2)**2<(w/2.2)**2?rgba[3]:0}}
 return Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw)),ch('IEND',Buffer.alloc(0))])}
const JPG=Buffer.from('ffd8ffe000104a46494600010100000100010000ffc0000b080040004001011100ffd9','hex');
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bp-assets-'));
 for(const f of ['index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','sw.js','learn','rpg','assets','tools'])fs.cpSync(path.join(ROOT,f),path.join(tmp,f),{recursive:true});
 const put=(p,b)=>{fs.mkdirSync(path.dirname(path.join(tmp,p)),{recursive:true});fs.writeFileSync(path.join(tmp,p),b)};
 put('assets/english/en-dog.png',png(512,512,[255,120,40,255]));        // 올바른 그림
 put('assets/monsters/mon-goblin.png',png(320,320,[60,200,90,255]));     // 올바른 그림
 put('assets/english/en-dgo.png',png(512,512,[0,0,255,255]));            // 오타 → 비슷한 이름 제안
 put('assets/english/mon-slime.png',png(320,320,[0,0,255,255]));         // 폴더가 틀림 → 올바른 위치 제안
 put('assets/monsters/mon-wolf.png',Buffer.from('not an image'));        // 깨진 파일
 put('assets/memory/mem-animal-0.png',JPG);                              // 목록에는 PNG(투명) → 형식 다름
 put('assets/science/sci-sci-01.png',png(400,400,[1,2,3,255]));          // 비율 다름(경고)
 put('assets/detective/det-char-001.png',png(256,256,[200,200,200,255]));// 올바른 그림 (나중에 일부러 지워서 불러오기 실패 확인)
 let out;try{out=execFileSync('node',[path.join(tmp,'tools/assets.js'),'--json'],{env:{...process.env,BP_ROOT:tmp}}).toString()}catch(e){out=e.stdout.toString();check(e.status===1,'오류가 있으면 종료 코드 1')}
 const r=JSON.parse(out);const ef=r.errors.map(e=>e.file+' '+e.hint);
 check(r.have===4,'적용된 그림 수 '+r.have);
 check(ef.some(x=>x.includes('en-dgo.png')&&x.includes('비슷한 이름')),'오타 제안 '+ef);
 check(ef.some(x=>x.includes('english/mon-slime.png')&&x.includes('assets/monsters/mon-slime.png')),'폴더 제안');
 check(r.errors.some(e=>e.file.endsWith('mon-wolf.png')&&/깨진/.test(e.kind)),'깨진 파일');
 check(r.errors.some(e=>e.file.endsWith('mem-animal-0.png')&&/실제 내용/.test(e.kind)),'형식이 다른 파일');
 check(r.warnings.some(w=>w.file.endsWith('sci-sci-01.png')&&/비율/.test(w.kind)),'비율 경고');
 check(r.missing.english===999,'빠진 영어 그림 수 '+r.missing.english);
 try{execFileSync('node',[path.join(tmp,'tools/assets.js')],{env:{...process.env,BP_ROOT:tmp}})}catch(e){}
 const pj=fs.readFileSync(path.join(tmp,'assets/present.js'),'utf8');check(pj.includes('"en.dog":"assets/english/en-dog.png"')&&!pj.includes('mon-wolf'),'present.js 내용');
 // 일부러 지운 그림: 목록에는 있지만 파일이 없음 → 브라우저에서 불러오기 실패 → 원래 그림
 fs.unlinkSync(path.join(tmp,'assets/detective/det-char-001.png'));
 const port=8794,srv=await serve(port,tmp);const b=await chromium.launch();
 try{const ctx=await b.newContext({viewport:{width:900,height:1000},serviceWorkers:'allow'});
  const {p,errs}=await newApp(b,port,{ctx});
  // (2) 영어 단어 카드: en.dog 그림
  const en=await p.evaluate(async()=>{const w=LEARN_DATA.english.words.find(x=>x.id==='en-dog');const h=LEARN.enImg(w);const d=document.createElement('div');d.innerHTML=h;document.body.appendChild(d);const im=d.querySelector('img');if(!im)return 'no img';await new Promise(r=>{if(im.complete)r();else{im.onload=r;im.onerror=r}});return im.naturalWidth});
  check(en===512,'영어 그림 적용 '+en);
  // 불러오기 실패 → 이모지로 돌아감
  const fb=await p.evaluate(async()=>{const d=document.createElement('div');d.innerHTML=LEARN.img('det.char.토리','🐰');document.body.appendChild(d);await new Promise(r=>setTimeout(r,600));return {html:d.innerHTML,fail:window.BP_ASSET_FAIL||[]}});
  check(fb.html==='🐰'&&fb.fail.includes('det.char.토리'),'실패 시 기본 그림 '+JSON.stringify(fb));
  // RPG: mon.goblin 그림이 캔버스에 쓰이는지 (1단계 몬스터 카드 가운데 픽셀이 초록)
  const px=await p.evaluate(async()=>{await new Promise(r=>setTimeout(r,500));const cv=document.createElement('canvas');cv.width=cv.height=200;const c=cv.getContext('2d');c.translate(100,190);__bpT.drawMon(c,__bpT.MONSTERS[1],{t:0,mode:'idle',k:0,flash:0});const d=c.getImageData(100,110,1,1).data;return [...d]});
  check(px[1]>180&&px[0]<100,'몬스터 그림 적용 '+px);
  // (3) 오프라인
  await p.evaluate(async()=>{await navigator.serviceWorker.ready});await p.waitForTimeout(1500);
  const cached=await p.evaluate(async()=>{const ks=await caches.keys();const c=await caches.open(ks.find(k=>k.startsWith('v8')));const all=(await c.keys()).map(r=>new URL(r.url).pathname);return {ks,all}});
  check(cached.ks.some(k=>/^v8-phase11-.*-[0-9a-f]{10}$/.test(k)),'캐시 이름에 그림 버전 '+cached.ks);
  check(cached.all.includes('/assets/english/en-dog.png')&&cached.all.includes('/rpg/world.js')&&cached.all.includes('/learn/data/detective.js'),'캐시 목록 '+cached.all.length);
  await ctx.setOffline(true);await p.reload();await p.waitForTimeout(800);
  const off=await p.evaluate(async()=>{const w=LEARN_DATA.english.words.find(x=>x.id==='en-dog');const d=document.createElement('div');d.innerHTML=LEARN.enImg(w);document.body.appendChild(d);const im=d.querySelector('img');await new Promise(r=>{if(im.complete)r();else{im.onload=r;im.onerror=r}});
   return {det:LEARN_DATA.detective.length,mon:__bpT.MONSTERS.length-1,img:im.naturalWidth}});
  check(off.det===350&&off.mon===100&&off.img===512,'오프라인 '+JSON.stringify(off));
  await ctx.setOffline(false);
  const bad=errs.filter(e=>!/det-char-001|404|Failed to load resource/.test(e));check(bad.length===0,'콘솔 오류: '+bad.slice(0,3).join(' | '));
 }finally{await b.close();srv.kill();fs.rmSync(tmp,{recursive:true,force:true})}
 done('assets')})();
