// 그림 에셋 검사: (1) tools/assets.js가 잘못된 이름·깨진 파일·투명 여부를 잡고 올바른 그림만 present.js에 넣는지
// (2) 코드 수정 없이 그림이 적용되는지(영어 단어·RPG 몬스터·영웅+레이어), 못 불러온 그림은 원래 임시 그림으로 돌아가는지
// (3) 지연 로딩: 처음에 그림을 받지 않고, 동시 요청은 4개까지, 모바일용(-m)·WebP 그림 선택
// (4) 서비스 워커: 설치 때 그림을 받지 않고, 본 그림만 캐시 → 오프라인 다시 열기, '모두 받기' 뒤에는 안 본 그림도 오프라인에서 나옴
// 저장소를 임시 폴더에 복사해서 검사한다 (저장소 파일은 바꾸지 않음)
const {chromium}=require('playwright');const {serve,newApp,check,done,ROOT}=require('./_util');
const fs=require('fs'),path=require('path'),os=require('os'),zlib=require('zlib'),{execFileSync}=require('child_process');
function png(w,h,rgba){const crc=b=>{let c,t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}let x=0xffffffff;for(const v of b)x=t[(x^v)&255]^(x>>>8);return (x^0xffffffff)>>>0};
 const ch=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c])};
 const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=6;const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++){raw[y*(w*4+1)]=0;for(let x=0;x<w;x++){const o=y*(w*4+1)+1+x*4;raw[o]=rgba[0];raw[o+1]=rgba[1];raw[o+2]=rgba[2];raw[o+3]=(x-w/2)**2+(y-h/2)**2<(w/2.2)**2?rgba[3]:0}}
 return Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw)),ch('IEND',Buffer.alloc(0))])}
const JPG=Buffer.from('ffd8ffe000104a46494600010100000100010000ffc0000b080040004001011100ffd9','hex');
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bp-assets-'));
 // 투명 WebP 한 장을 브라우저로 만든다 (WebP만 있는 그림)
 const b0=await chromium.launch();const webp=await (await b0.newPage()).evaluate(()=>{const cv=document.createElement('canvas');cv.width=cv.height=512;const c=cv.getContext('2d');c.fillStyle='#8e5cff';c.beginPath();c.arc(256,256,200,0,7);c.fill();return cv.toDataURL('image/webp',.9)});await b0.close();
 for(const f of ['index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','sw.js','online','learn','rpg','rpg2','assets','tools'])fs.cpSync(path.join(ROOT,f),path.join(tmp,f),{recursive:true});
 const put=(p,b)=>{fs.mkdirSync(path.dirname(path.join(tmp,p)),{recursive:true});fs.writeFileSync(path.join(tmp,p),b)};
 put('assets/english/en-dog.png',png(512,512,[255,120,40,255]));        // 올바른 그림
 put('assets/english/en-dog-m.png',png(256,256,[255,120,40,255]));      // 모바일용 작은 그림
 put('assets/english/en-cat.webp',Buffer.from(webp.split(',')[1],'base64')); // WebP만 있음
 put('assets/classes/hero-sword.png',png(240,260,[40,80,230,255]));    // 올바른 그림 (영웅)
 put('assets/monsters/mon-goblin.png',png(320,320,[60,200,90,255]));     // 올바른 그림
 put('assets/english/en-dgo.png',png(512,512,[0,0,255,255]));            // 오타 → 비슷한 이름 제안
 put('assets/english/mon-slime.png',png(320,320,[0,0,255,255]));         // 폴더가 틀림 → 올바른 위치 제안
 put('assets/monsters/mon-wolf.png',Buffer.from('not an image'));        // 깨진 파일
 put('assets/memory/mem-animal-0.png',JPG);                              // 목록에는 PNG(투명) → 형식 다름
 put('assets/science/sci-sci-01.png',png(400,400,[1,2,3,255]));          // 비율 다름(경고)
 put('assets/detective/det-char-001.png',png(256,256,[200,200,200,255]));// 올바른 그림 (나중에 일부러 지워서 불러오기 실패 확인)
 let out;try{out=execFileSync('node',[path.join(tmp,'tools/assets.js'),'--json'],{env:{...process.env,BP_ROOT:tmp}}).toString()}catch(e){out=e.stdout.toString();check(e.status===1,'오류가 있으면 종료 코드 1')}
 const r=JSON.parse(out);const ef=r.errors.map(e=>e.file+' '+e.hint);
 check(r.have===6,'적용된 그림 수 '+r.have);
 check(ef.some(x=>x.includes('en-dgo.png')&&x.includes('비슷한 이름')),'오타 제안 '+ef);
 check(ef.some(x=>x.includes('english/mon-slime.png')&&x.includes('assets/monsters/mon-slime.png')),'폴더 제안');
 check(r.errors.some(e=>e.file.endsWith('mon-wolf.png')&&/깨진/.test(e.kind)),'깨진 파일');
 check(r.errors.some(e=>e.file.endsWith('mem-animal-0.png')&&/실제 내용/.test(e.kind)),'형식이 다른 파일');
 check(r.warnings.some(w=>w.file.endsWith('sci-sci-01.png')&&/비율/.test(w.kind)),'비율 경고');
 check(r.missing.english===998,'빠진 영어 그림 수 '+r.missing.english);
 try{execFileSync('node',[path.join(tmp,'tools/assets.js')],{env:{...process.env,BP_ROOT:tmp}})}catch(e){}
 const pj=fs.readFileSync(path.join(tmp,'assets/present.js'),'utf8');check(/"hero.sword":"assets\/classes\/hero-sword.png\?v=[0-9a-f]{8}"/.test(pj)&&/"en.cat":"assets\/english\/en-cat.webp\?v=/.test(pj)&&/"en.dog":\{"m":"assets\/english\/en-dog-m.png\?v=/.test(pj)&&!pj.includes('mon-wolf'),'present.js 내용');
 // 일부러 지운 그림: 목록에는 있지만 파일이 없음 → 브라우저에서 불러오기 실패 → 원래 그림
 fs.unlinkSync(path.join(tmp,'assets/detective/det-char-001.png'));
 const port=8794,srv=await serve(port,tmp);const b=await chromium.launch();
 try{const ctx=await b.newContext({viewport:{width:900,height:1000},serviceWorkers:'allow'});
  const imgReq=[];ctx.on('request',q=>{if(/\/assets\/.+\.(png|webp)/.test(q.url()))imgReq.push(q.url().split('/assets/')[1])});
  const {p,errs}=await newApp(b,port,{ctx});await p.waitForTimeout(1500);
  // 처음 열었을 때 그림을 하나도 받지 않음 (지연 로딩)
  check(imgReq.length===0,'첫 화면에서 받은 그림 '+imgReq.join(','));
  // (2) 영어 단어 카드: 임시 그림 자리 → 그림을 받으면 <img>
  const en=await p.evaluate(async()=>{const w=LEARN_DATA.english.words.find(x=>x.id==='en-dog');const d=document.createElement('div');d.innerHTML=LEARN.enImg(w);document.body.appendChild(d);
   for(let i=0;i<40&&!d.querySelector('img');i++)await new Promise(r=>setTimeout(r,50));const im=d.querySelector('img');if(!im)return 'no img';await new Promise(r=>{if(im.complete)r();else{im.onload=r;im.onerror=r}});return im.naturalWidth});
  check(en===512,'영어 그림 적용 '+en);
  const cat=await p.evaluate(async()=>{const im=await BP_LOAD.img('en.cat');return im&&im.naturalWidth});check(cat===512,'WebP 그림 '+cat);
  // 불러오기 실패 → 이모지 그대로
  const fb=await p.evaluate(async()=>{const d=document.createElement('div');d.innerHTML=LEARN.img('det.char.토리','🐰');document.body.appendChild(d);await new Promise(r=>setTimeout(r,800));return {txt:d.textContent,img:!!d.querySelector('img'),st:d.querySelector('.bpa').dataset.st,fail:window.BP_ASSET_FAIL||[]}});
  check(fb.txt==='🐰'&&!fb.img&&fb.st==='fail'&&fb.fail.includes('det.char.토리'),'실패 시 기본 그림 '+JSON.stringify(fb));
  // RPG: mon.goblin 그림이 캔버스에 쓰이는지 (처음 그릴 때 받기 시작 → 받은 뒤 그림 사용)
  const px=await p.evaluate(async()=>{const cv0=document.createElement('canvas').getContext('2d');__bpT.drawMon(cv0,__bpT.MONSTERS[1],{t:0,mode:'idle',k:0,flash:0});__bpT.drawHero(cv0,{cls:'sword',t:0});await BP_LOAD.want(['mon.goblin','hero.sword']);const cv=document.createElement('canvas');cv.width=cv.height=200;const c=cv.getContext('2d');c.translate(100,190);__bpT.drawMon(c,__bpT.MONSTERS[1],{t:0,mode:'idle',k:0,flash:0});const d=c.getImageData(100,110,1,1).data;return [...d]});
  check(px[1]>180&&px[0]<100,'몬스터 그림 적용 '+px);
  // 영웅 그림 에셋 + 학습 보상 꾸미기: 그림을 써도 망토·방패·무기(스킨 색)·펫 레이어가 함께 그려져야 함
  const hero=await p.evaluate(()=>{const mk=look=>{const cv=document.createElement('canvas');cv.width=cv.height=300;const c=cv.getContext('2d');c.translate(150,250);
    __bpT.drawHero(c,{cls:'sword',eq:{weapon:{g:1},shield:{g:1}},t:0,act:'idle',look});return c.getImageData(0,0,300,300).data};
   const at=(d,x,y)=>[...d.slice((y*300+x)*4,(y*300+x)*4+4)];
   const cnt=(d,f)=>{let n=0;for(let i=0;i<d.length;i+=4)if(f(d[i],d[i+1],d[i+2],d[i+3]))n++;return n};
   const near=(r,g,b)=>(R,G,B,A)=>A>200&&Math.abs(R-r)+Math.abs(G-g)+Math.abs(B-b)<40;
   const plain=mk({}),deco=mk({pet:{id:'pet1'},skin:{id:'skin1'},wskin:{id:'wsk2'}}),gold=mk({skin:{id:'skin2'}});
   return {body:at(plain,150,185),shield:at(plain,125,203),petPlain:at(plain,104,132),petDeco:at(deco,104,132),
    cape:cnt(mk({skin:{id:'skin1'}}),near(0x2a,0x2f,0x7a))-cnt(plain,near(0x2a,0x2f,0x7a)),capeRaw:[cnt(mk({skin:{id:'skin1'}}),near(0x2a,0x2f,0x7a)),cnt(plain,near(0x2a,0x2f,0x7a))],wskin:cnt(deco,near(0xff,0x7a,0x2f)),wskinPlain:cnt(plain,near(0xff,0x7a,0x2f)),
    weaponPlain:cnt(plain,(R,G,B,A)=>A>200&&!(Math.abs(R-40)+Math.abs(G-80)+Math.abs(B-230)<40))>200,
    glow:cnt(gold,(R,G,B,A)=>A>20&&A<200&&R>200&&G>150&&B<120)}});
  check(hero.body[2]>200&&hero.body[0]<80,'영웅 그림 적용 '+hero.body);
  check(hero.shield[3]>200&&Math.abs(hero.shield[0]-0x3c)+Math.abs(hero.shield[1]-0xb3)+Math.abs(hero.shield[2]-0x71)<40,'그림 위 방패 '+hero.shield);
  check(hero.weaponPlain,'그림 위 무기');
  check(hero.petPlain[3]===0&&hero.petDeco[3]>200,'그림 + 펫 '+hero.petPlain+' / '+hero.petDeco);
  check(hero.cape>30,'그림 + 별빛 망토 '+hero.capeRaw);
  check(hero.wskin>20&&hero.wskinPlain===0,'그림 + 무기 스킨 '+hero.wskin);
  check(hero.glow>50,'그림 + 황금 갑옷 빛 '+hero.glow);
  // 13개 레이어가 그림 에셋과 함께 각각 독립적으로 그려지는지 (only로 한 레이어씩)
  const layers=await p.evaluate(()=>{const D=__bpT.itemDef;const eq={weapon:D('weapon:sword:3'),armor:D('armor:3'),helm:D('helm:3'),shield:D('shield:3'),gloves:D('gloves:3'),boots:D('boots:3'),neck:D('neck:3'),ring:D('ring:3')};
   const res={};for(const L of __bpT.HERO_LAYERS){const cv=document.createElement('canvas');cv.width=cv.height=300;const c=cv.getContext('2d');c.translate(150,250);
    const look=L==='cape'?{skin:{id:'skin1'}}:{pet:{id:'pet1'},skin:{id:'skin2'},wskin:{id:'wsk2'}};
    __bpT.drawHero(c,{cls:'sword',eq,job:5,t:1,act:L==='atkFx'?'atk':L==='status'?'hurt':'idle',k:.5,look,shadow:true,low:true,buff:true,only:[L]});
    let n=0;const d=c.getImageData(0,0,300,300).data;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;res[L]=n}return res});
  const emptyL=Object.entries(layers).filter(([k,n])=>k!=='shieldBack'&&n<20).map(([k])=>k);
  check(Object.keys(layers).length===15&&!emptyL.length&&layers.shieldBack===0,'레이어별 그리기 '+JSON.stringify(layers));
  // 캐릭터 화면도 오류 없이 그려지는지 (꾸미기 장착 상태)
  await p.evaluate(()=>{const S=__bpT.S;S.rpg.cls=S.rpg.cls||'sword';S.rpg.look={pet:'pet1',skin:'skin1',wskin:'wsk2'};__bpT.charScreen()});await p.waitForTimeout(400);
  // (4) 서비스 워커: 설치 때 그림은 받지 않고, 본 그림만 'bp-img'에
  await p.evaluate(async()=>{await navigator.serviceWorker.ready});await p.waitForTimeout(1200);
  await p.reload();await p.waitForTimeout(1000);// 서비스 워커가 페이지를 맡은 뒤 다시 본다
  await p.evaluate(async()=>{await BP_LOAD.want(['en.dog','mon.goblin'])});await p.waitForTimeout(800);
  const cached=await p.evaluate(async()=>{const ks=await caches.keys();const app=await caches.open(ks.find(k=>!k.startsWith('bp-img')));const run=await caches.open('bp-img');
   return {ks,app:(await app.keys()).map(r=>new URL(r.url).pathname),run:(await run.keys()).map(r=>new URL(r.url).pathname)}});
  const SWV=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8').match(/VERSION='([^']+)'/)[1];check(cached.ks.includes(SWV),'앱 캐시 이름 '+cached.ks+' / sw.js '+SWV);
  check(cached.app.includes('/rpg/world.js')&&cached.app.includes('/assets/loader.js')&&!cached.app.some(u=>/\.(png|webp)$/.test(u)&&u.startsWith('/assets/')),'앱 캐시에 그림을 미리 넣지 않음 '+cached.app.filter(u=>u.startsWith('/assets')));
  check(cached.run.includes('/assets/english/en-dog.png')&&!cached.run.includes('/assets/science/sci-sci-01.png'),'본 그림만 캐시 '+cached.run);
  await ctx.setOffline(true);await p.reload();await p.waitForTimeout(800);
  const off=await p.evaluate(async()=>{const dog=await BP_LOAD.img('en.dog'),sci=await BP_LOAD.img('sci.sci-01.story');
   const d=document.createElement('div');d.innerHTML=LEARN.img('sci.sci-01.story','🔬');document.body.appendChild(d);await new Promise(r=>setTimeout(r,500));
   return {det:LEARN_DATA.detective.length,mon:__bpT.MONSTERS.length-1,dog:dog&&dog.naturalWidth,sci:!!sci,sciTxt:d.textContent}});
  check(off.det===350&&off.mon===100&&off.dog===512&&!off.sci&&off.sciTxt==='🔬','오프라인: 본 그림은 나오고 안 본 그림은 임시 그림 '+JSON.stringify(off));
  await ctx.setOffline(false);await p.reload();await p.waitForTimeout(800);
  // 설정의 '모두 받기' → 안 본 그림도 오프라인에서 나옴
  const all=await p.evaluate(async()=>{const r=await BP_LOAD.downloadAll();const s=await BP_LOAD.stored();return {r,s}});
  check(all.r.total===6&&all.r.bad===1&&all.s.full===5,'모두 받기 '+JSON.stringify(all));
  await ctx.setOffline(true);await p.reload();await p.waitForTimeout(800);
  const off2=await p.evaluate(async()=>{const im=await BP_LOAD.img('sci.sci-01.story');return im&&im.naturalWidth});check(off2===400,'모두 받은 뒤 오프라인 '+off2);
  await ctx.setOffline(false);
  const clr=await p.evaluate(async()=>{await BP_LOAD.clear();return BP_LOAD.stored()});check(clr.full===0&&clr.run===0,'받은 그림 지우기 '+JSON.stringify(clr));
  // (3) 동시 요청 4개 제한, 모바일용 그림 선택 (서비스 워커 없이)
  const ctx2=await b.newContext({viewport:{width:390,height:844},screen:{width:390,height:844},serviceWorkers:'block'});
  let cur=0,peak=0;await ctx2.route('**/slow/*',async rt=>{cur++;peak=Math.max(peak,cur);await new Promise(r=>setTimeout(r,250));cur--;rt.fulfill({contentType:'image/png',body:png(8,8,[0,0,0,255])})});
  const {p:p2}=await newApp(b,port,{ctx:ctx2});
  const mob=await p2.evaluate(async()=>{const m={};for(let i=0;i<20;i++)m['test.k'+i]='slow/'+i+'.png';BP_LOAD.add(m);const r=await BP_LOAD.want(Object.keys(m));return {ok:r.filter(Boolean).length,dog:BP_LOAD.url('en.dog'),cat:BP_LOAD.url('en.cat')}});
  check(mob.ok===20&&peak<=4&&peak>=2,'동시 요청 최대 '+peak+' / 받은 '+mob.ok);
  check(/en-dog-m\.png/.test(mob.dog)&&/en-cat\.webp/.test(mob.cat),'모바일용 그림 선택 '+mob.dog);
  await ctx2.route('**/fast/*',rt=>rt.fulfill({contentType:'image/png',body:png(4,4,[0,0,0,255])}));
  const memN=await p2.evaluate(async()=>{const m={};for(let i=0;i<260;i++)m['test.f'+i]='fast/'+i+'.png';BP_LOAD.add(m);await BP_LOAD.want(Object.keys(m));return BP_LOAD.mem()});
  check(memN<=240,'메모리 그림 수 제한 '+memN);
  await ctx2.close();

  const bad=errs.filter(e=>!/det-char-001|404|Failed to load resource/.test(e));check(bad.length===0,'콘솔 오류: '+bad.slice(0,3).join(' | '));
 }finally{await b.close();srv.kill();await new Promise(r=>{if(!srv||srv.exitCode!==null||srv.signalCode)return r();srv.once('exit',r);setTimeout(r,5000)});/* Windows: 꺼진 서버가 폴더를 놓은 뒤 지움 */fs.rmSync(tmp,{recursive:true,force:true})}
 done('assets')})();
