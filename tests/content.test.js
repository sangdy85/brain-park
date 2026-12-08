// 학습 콘텐츠 품질 (Phase 15): tools/check-content.js 자동 검사 + 화면 확인
// (1) 자동 검사 오류 0개  (2) 숨은그림: 진짜 그림을 넣어도 클릭 위치가 그대로 맞는지  (3) 도형 탐험대 큰 판이 휴대폰에서 누를 만한 크기인지
// (4) 영어: 그림 없는 문제에 '그림 준비 중' 표시, 비슷한 뜻이 보기로 같이 나오지 않음  (5) 한글·미궁 해설 조사
const {chromium}=require('playwright');const {serve,newApp,check,done,ROOT}=require('./_util');
const {execFileSync}=require('child_process'),path=require('path'),zlib=require('zlib');
function png(w,h,rgba){const crc=b=>{let c,t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}let x=0xffffffff;for(const v of b)x=t[(x^v)&255]^(x>>>8);return (x^0xffffffff)>>>0};
 const ch=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c])};
 const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=6;const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++){raw[y*(w*4+1)]=0;for(let x=0;x<w;x++){const o=y*(w*4+1)+1+x*4;raw.set(rgba,o)}}
 return Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw)),ch('IEND',Buffer.alloc(0))])}
(async()=>{
 // (1) 자동 검사
 let out;try{out=execFileSync('node',[path.join(ROOT,'tools/check-content.js'),'--json'],{encoding:'utf8'})}catch(e){out=e.stdout}
 const r=JSON.parse(out);check(r.errors.length===0,'콘텐츠 자동 검사 오류 '+r.errors.length+': '+r.errors.slice(0,5).join(' | '));
 check(r.info.hangul.total===1014&&r.info.detective.total===350&&r.info.english.total===1000&&r.info.science.total===40,'문제 수 '+JSON.stringify([r.info.hangul.total,r.info.detective.total,r.info.english.total,r.info.science.total]));
 const port=8793,srv=await serve(port);const b=await chromium.launch();
 try{
  // (2) 숨은그림 + 진짜 그림 (휴대폰 화면)
  const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await ctx.route('**/hidimg/**',rt=>rt.fulfill({contentType:'image/png',body:png(64,64,[200,40,40,255])}));
  const {p,errs}=await newApp(b,port,{ctx});
  for(const L of [1,8,15]){
   await p.evaluate(L=>{const D=window.LEARN_DATA.hidden.missions.find(m=>m.L===L);const m={};D.items.forEach(o=>m['hid.obj.'+o.e]='hidimg/'+encodeURIComponent(o.e)+'.png');m['hid.bg.'+D.theme]='hidimg/bg.png';BP_LOAD.add(m);
    return BP_LOAD.want(Object.keys(m))},L);
   await p.evaluate(L=>BP.go(()=>LEARN.play(LEARN.games.hid,{L,unit:0})),L);await p.waitForTimeout(400);
   // 기억하기 단계가 있으면 넘긴다
   await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(b=>/기억했어요|찾으러|시작|다 봤/.test(b.textContent));b&&b.click()});await p.waitForTimeout(300);
   const info=await p.evaluate(()=>{const H=window.__LHID;if(!H)return null;const imgs=document.querySelectorAll('.lhb .lhi img').length;
    const off=H.tg.map(k=>{const e0=document.querySelector(`.lhb .lhi[data-k="${k}"]`);if(!e0)return 0;const el=e0.querySelector('img')||e0;const rc=el.getBoundingClientRect(),t=H.tapAt(k);return Math.hypot(rc.left+rc.width/2-t.x,rc.top+rc.height/2-t.y)});
    const bg=getComputedStyle(document.querySelector('.lhb')).backgroundImage;return {imgs,off,bg:/hidimg/.test(bg),tg:H.tg}});
   check(info&&info.imgs>0,`숨은그림 ${L}단계: 그림이 적용되지 않음 ${JSON.stringify(info)}`);
   check(info&&info.bg,`숨은그림 ${L}단계: 배경 그림 없음`);
   check(info&&info.off.every(d=>d<1.5),`숨은그림 ${L}단계: 그림 중심과 클릭 위치 차이 ${info&&info.off.map(d=>d.toFixed(1))}`);
   const k=await p.evaluate(()=>{const H=window.__LHID;return H.m.ordered?H.order[0]:H.tg[0]}),t=await p.evaluate(k=>window.__LHID.tapAt(k),k);const before=await p.evaluate(()=>document.querySelectorAll('.lhmarks .lhring').length);
   await p.mouse.click(t.x,t.y);await p.waitForTimeout(150);const after=await p.evaluate(()=>document.querySelectorAll('.lhmarks .lhring').length);
   check(after>before,`숨은그림 ${L}단계: 그림 위를 눌렀는데 찾은 것으로 안 됨 (${before}→${after})`)}
  // (3) 도형 탐험대 15단계(7×8) 휴대폰 칸 크기
  await p.evaluate(()=>BP.go(()=>LEARN.play(LEARN.games.shp,{L:15,unit:0})));await p.waitForTimeout(400);
  const cs=await p.evaluate(()=>{const g=document.querySelector('#sgrid');const c=g&&g.firstElementChild;const rc=g.getBoundingClientRect();return {cell:c?c.getBoundingClientRect().width:0,gw:rc.width,vw:innerWidth}});
  check(cs.cell>=34&&cs.gw<=cs.vw,'도형 15단계 휴대폰 칸 크기 '+JSON.stringify(cs));
  // (4) 영어: 그림 없는 문제 표시 + 같은 뜻 보기 제외
  const en=await p.evaluate(()=>{const W=window.LEARN_DATA.english.words;const by={};W.forEach(w=>by[w.word]=w);
   const share=by.share,divide=by.divide;return {share:share&&share.syn,divide:divide&&divide.syn,seal:by.seal&&by.seal.ko,scared:by.scared&&by.scared.ko}});
  check(en.share&&en.share.length&&JSON.stringify(en.share)===JSON.stringify(en.divide),'share↔divide 같은 뜻 묶음 '+JSON.stringify(en));
  for(const L of [1,6,12]){await p.evaluate(L=>BP.go(()=>LEARN.play(LEARN.games.en,{L,unit:0})),L);await p.waitForTimeout(300);
   const s=await p.evaluate(()=>({temp:document.querySelectorAll('.ltemp').length,img:document.querySelectorAll('.lkpic,.lsw,.lbignum,img').length,txt:document.body.innerText.slice(0,0)}));
   check(s.temp+s.img>0,`영어 ${L}단계 그림 또는 '그림 준비 중' 표시 없음`)}
  const bad=errs.filter(e=>!/404|Failed to load resource/.test(e));check(bad.length===0,'콘솔 오류: '+bad.slice(0,3).join(' | '));
  await ctx.close();
 }finally{await b.close();srv.kill()}
 done('content')})();
