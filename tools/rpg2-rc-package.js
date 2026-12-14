#!/usr/bin/env node
// RPG2 출시 후보 시험판 패키지 만들기 (8차). 시험 화면(lab/rpg2-lab.html)에 필요한 정적 파일만 zip 하나로 묶는다.
//   node tools/rpg2-rc-package.js [--out dist/brainpark-rpg2-rc.zip] [--label 8차]
// 들어가는 것: 시험 화면 HTML, 그 HTML 이 읽는 스크립트, 운영 그림 목록(assets/present.js)과 그 그림, 시험 전용 그림 목록(lab/art),
//   시작 안내(README-RC.txt), 의존성 없는 로컬 서버(rc-server.js), 버전 기록(rc-manifest.json).
// 들어가지 않는 것: 운영 화면(index.html)·서비스 워커, 비공개 원본(몬스터 v2·v12·회복 v3·편성 CSV·시험 데이터 묶음). 묶음 파일은 사용자가 시작 화면에서 고른다.
'use strict';
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto'),cp=require('child_process');
const ROOT=process.env.BP_ROOT||path.join(__dirname,'..');
const ENTRY='lab/rpg2-lab.html';
function args(a){const o={};for(let i=0;i<a.length;i++)if(a[i].startsWith('--'))o[a[i].slice(2)]=a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true;return o}
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');const sha=b=>sha256(b).slice(0,16);
/* 시험 화면 HTML 이 읽는 파일 (script src·link href, 같은 저장소 안의 상대 경로만) */
function refsOf(html,base){const out=[];for(const m of html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"#?]+)[^"]*"/g)){const r=m[1];if(/^[a-z]+:|^\/\//i.test(r))throw new Error('외부 주소는 넣지 않아요: '+r);
  const p=path.posix.normalize(path.posix.join(path.posix.dirname(base),r));if(p.startsWith('..'))throw new Error('저장소 밖 경로: '+r);out.push(p)}return out}
/* present.js 안의 그림 주소 (assets/ 아래 실제 파일만) */
function artOf(js,base){const out=[];for(const m of js.matchAll(/"((?:\.\.\/)*[\w./-]+\.(?:png|webp))(?:\?v=[\w]+)?"/g)){const p=path.posix.normalize(path.posix.join(path.posix.dirname(base),m[1]));if(!p.startsWith('..'))out.push(p)}return out}
const FORBID=[/^index\.html$/,/^sw\.js$/,/\.safetensors$/,/rc-bundle\.json$/i,/monster_balance/i,/\.csv$/i];
function files(){const html=fs.readFileSync(path.join(ROOT,ENTRY),'utf8');const list=new Set([ENTRY]);for(const r of refsOf(html,ENTRY))list.add(r);
 /* 시험 그래픽 연결 파일(#gfx 로 켤 때 gfx-boot.js 가 읽음). 그림(lab/gfx/art)·그림 목록(gfx-manifest.js)은 승인 전이라 넣지 않음 — 사용자 PC 의 것을 복사해 씀 */
 if(list.has('lab/gfx/gfx-boot.js'))for(const f of ['lab/gfx/gfx-runtime.js','lab/gfx/gfx-sound.js','lab/gfx/gfx-ui.css'])if(fs.existsSync(path.join(ROOT,f)))list.add(f);
 /* 모험 지도·미니맵 바탕: 사용자가 준 에레시아 세계 지도 (저장소에는 없음, 작업 사본에 있을 때만) */
 for(const f of ['lab/art/eresia-world.webp','lab/art/eresia-world-mini.webp'])if(fs.existsSync(path.join(ROOT,f)))list.add(f);
 for(const js of ['assets/present.js','lab/art/present-lab.js'])if(list.has(js)&&fs.existsSync(path.join(ROOT,js)))for(const a of artOf(fs.readFileSync(path.join(ROOT,js),'utf8'),js))if(fs.existsSync(path.join(ROOT,a)))list.add(a);
 for(const f of list){if(!fs.existsSync(path.join(ROOT,f)))throw new Error('없는 파일: '+f);if(FORBID.some(re=>re.test(f)))throw new Error('넣으면 안 되는 파일: '+f)}return [...list].sort()}
const SERVER=`#!/usr/bin/env node
// 시험판 로컬 서버 (Node 만 있으면 됨, 설치할 것 없음). 기본은 이 PC 안(127.0.0.1)에서만 열려요.
//   node rc-server.js [포트]                 → http://127.0.0.1:<포트>/lab/rpg2-lab.html#tabs
//   node rc-server.js --stop                 → 켜 둔 서버 끄기 (rc-server.pid 의 비밀값으로 이 PC 안에서만)
//   node rc-server.js [포트] --open          → 켠 뒤 기본 브라우저로 열기 (Windows·macOS·Linux)
//   시험 전용 HTTPS (휴대폰 보안 컨텍스트 확인용, 사용자가 직접 만든 인증서): --https --cert cert.pem --key key.pem [--host 내부IP]
//   --host 는 사용자가 직접 줄 때만 바뀌어요. 공유기 포트 개방·외부 공개는 하지 않아요.
'use strict';const http=require('http'),https=require('https'),fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const A=process.argv.slice(2),opt=k=>{const i=A.indexOf(k);return i<0?null:(A[i+1]&&!A[i+1].startsWith('--')?A[i+1]:true)};
const DIR=__dirname,PIDF=path.join(DIR,'rc-server.pid');
if(opt('--stop')){let r;try{r=JSON.parse(fs.readFileSync(PIDF,'utf8'))}catch(_){console.log('켜진 시험판 서버가 없어요 (rc-server.pid 없음)');process.exit(0)}
 const q=(r.https?https:http).request({host:'127.0.0.1',port:r.port,path:'/__rc_stop?t='+r.token,method:'POST',rejectUnauthorized:false},s=>{s.resume();s.on('end',()=>{console.log('시험판 서버를 껐어요');process.exit(0)})});
 q.on('error',()=>{try{process.kill(r.pid)}catch(_){}try{fs.unlinkSync(PIDF)}catch(_){}console.log('시험판 서버를 껐어요 (프로세스 종료)');process.exit(0)});q.end();return}
const PORT=+(A.find(x=>/^\\d+$/.test(x)))||8765,HOST=typeof opt('--host')==='string'?opt('--host'):'127.0.0.1',TLS=!!opt('--https');
const T={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.css':'text/css','.txt':'text/plain; charset=utf-8'};
const TOKEN=crypto.randomBytes(16).toString('hex');
const h=(q,s)=>{let u;try{u=decodeURIComponent(q.url.split('?')[0])}catch(_){s.writeHead(400);return s.end()}
 if(u==='/__rc_stop'){const ok=q.method==='POST'&&/^(::ffff:)?127\\.0\\.0\\.1$|^::1$/.test(q.socket.remoteAddress||'')&&(q.url.split('t=')[1]||'')===TOKEN;s.writeHead(ok?200:403);s.end(ok?'bye':'');if(ok)stop();return}
 if(u==='/')u='/lab/rpg2-lab.html';const f=path.join(DIR,path.normalize(u));
 if(!f.startsWith(DIR+path.sep)||/rc-server\\.pid$/.test(f)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end('없음')}s.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(s)};
const srv=TLS?https.createServer({cert:fs.readFileSync(opt('--cert')),key:fs.readFileSync(opt('--key'))},h):http.createServer(h);
function stop(){try{fs.unlinkSync(PIDF)}catch(_){}srv.close(()=>process.exit(0));setTimeout(()=>process.exit(0),500).unref()}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
srv.on('error',e=>{console.log(e.code==='EADDRINUSE'?'포트 '+PORT+' 이(가) 이미 쓰이고 있어요. 다른 포트: node rc-server.js 8766  (또는 stop-rc 로 이전 서버 끄기)':'서버 오류: '+e.message);process.exit(1)});
srv.listen(PORT,HOST,()=>{fs.writeFileSync(PIDF,JSON.stringify({pid:process.pid,port:PORT,https:TLS,token:TOKEN}));const url=(TLS?'https':'http')+'://'+(HOST==='0.0.0.0'?'127.0.0.1':HOST)+':'+PORT+'/lab/rpg2-lab.html#tabs'+(fs.existsSync(path.join(DIR,'lab','gfx','gfx-manifest.js'))?'&gfx':'');   // 캐릭터 그림(get-art 로 연결)이 있으면 그림을 켠 채로 열기
 console.log('시험판: '+url+'  (끄려면 이 창에서 Ctrl+C 또는 stop-rc)');
 if(opt('--open')){const c=process.platform==='win32'?['cmd',['/c','start','',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];try{cp.spawn(c[0],c[1],{stdio:'ignore',detached:true}).unref()}catch(_){}}});
`;
const crlf=t=>t.replace(/\r?\n/g,'\r\n');
/* Windows 시작·종료 (메시지는 영어+숫자만: 명령 창 글꼴·코드 페이지와 무관하게 보이도록) */
const START_BAT=crlf(`@echo off
cd /d "%~dp0"
rem Character art is not inside this zip (not approved yet). Link it from this PC first if it is missing.
if not exist "lab\\gfx\\gfx-manifest.js" call get-art.bat auto
set "H=tabs"
if exist "lab\\gfx\\gfx-manifest.js" set "H=tabs&gfx"
where node >nul 2>nul
if %errorlevel%==0 (
  echo Brain Park RPG2 RC - starting local server on http://127.0.0.1:8765/  (close: stop-rc.bat or Ctrl+C)
  node rc-server.js 8765 --open
  goto :end
)
where python >nul 2>nul
if %errorlevel%==0 (
  echo Node.js not found - using Python. Open "http://127.0.0.1:8765/lab/rpg2-lab.html#%H%"  - close: Ctrl+C
  start "" "http://127.0.0.1:8765/lab/rpg2-lab.html#%H%"
  python -m http.server 8765 --bind 127.0.0.1
  goto :end
)
echo Node.js or Python is required. Install Node.js LTS from https://nodejs.org and run this file again.
:end
pause
`);
/* 캐릭터·몬스터 그림 연결 (Windows). 그림(lab/gfx/art, gfx-manifest.js)은 사용자 승인 전이라 zip 에 넣지 않는다.
   이 PC 에 이미 있는 그래픽 시험판·작업 폴더에서 복사해 온다. 폴더를 이 파일 위에 끌어다 놓아도 된다. */
const GET_ART_BAT=crlf(`@echo off
setlocal
cd /d "%~dp0"
set "SRC="
set "ARG=%~1"
if /i "%ARG%"=="auto" set "ARG="
if not "%ARG%"=="" (
  if exist "%ARG%\\lab\\gfx\\gfx-manifest.js" set "SRC=%ARG%\\lab\\gfx"
  if exist "%ARG%\\gfx-manifest.js" set "SRC=%ARG%"
  if exist "%ARG%\\gfx\\gfx-manifest.js" set "SRC=%ARG%\\gfx"
  goto :found
)
for %%D in ("D:\\AI\\BrainPark\\rc\\g65\\trial" "D:\\AI\\BrainPark\\worktrees\\g46-rpg2" "D:\\AI\\BrainPark\\worktrees\\g41-rpg2" "D:\\AI\\BrainPark\\worktrees\\g30-graphics" "D:\\AI\\BrainPark") do (
  if not defined SRC if exist "%%~D\\lab\\gfx\\gfx-manifest.js" if exist "%%~D\\lab\\gfx\\art" set "SRC=%%~D\\lab\\gfx"
)
if not defined SRC for /d %%R in ("D:\\AI\\BrainPark\\rc\\*") do (
  if not defined SRC if exist "%%~R\\trial\\lab\\gfx\\gfx-manifest.js" set "SRC=%%~R\\trial\\lab\\gfx"
  if not defined SRC if exist "%%~R\\lab\\gfx\\gfx-manifest.js" set "SRC=%%~R\\lab\\gfx"
)
if not defined SRC for /d %%R in ("D:\\AI\\BrainPark\\worktrees\\*") do (
  if not defined SRC if exist "%%~R\\lab\\gfx\\gfx-manifest.js" set "SRC=%%~R\\lab\\gfx"
)
:found
if not defined SRC (
  echo.
  echo Character art was not found on this PC.
  echo Drag the folder that has lab\\gfx\\art and lab\\gfx\\gfx-manifest.js onto get-art.bat, then run start-rc.bat again.
  echo The game still runs without it, with simple pictures.
  echo.
  goto :eof
)
if not exist "%SRC%\\art" (
  echo Found %SRC% but it has no art folder.
  goto :eof
)
echo Linking character art from: %SRC%
robocopy "%SRC%\\art" "lab\\gfx\\art" /E /NFL /NDL /NJH /NJS /NP >nul
copy /Y "%SRC%\\gfx-manifest.js" "lab\\gfx\\gfx-manifest.js" >nul
if exist "lab\\gfx\\gfx-manifest.js" (echo Character art linked.) else (echo Copy failed.)
if /i not "%~1"=="auto" pause
`);
const STOP_BAT=crlf(`@echo off
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node rc-server.js --stop
) else (
  echo Close the server window, or press Ctrl+C in it.
)
pause
`);
const START_SH=`#!/bin/sh
# macOS·Linux: 시험판 서버 켜기 (끄기: ./stop-rc.sh 또는 Ctrl+C)
cd "$(dirname "$0")" && exec node rc-server.js 8765 --open
`;
const STOP_SH=`#!/bin/sh
cd "$(dirname "$0")" && exec node rc-server.js --stop
`;
function readme(m){return `두뇌 RPG2 EP1 출시 후보 시험판 (${m.label})
만든 때 ${m.created} · 코드 ${m.commit} · 시험 정책 ${m.policy.lab} · 묶음 형식 ${m.policy.bundle}

이 파일은 시험판이에요. 운영 게임 화면·운영 저장과 따로 움직여요.
- 저장 위치: 브라우저 localStorage 키 앞 'bp2lab:' + IndexedDB 'brainpark-rpg2-lab-ledger' (운영 키 brainpark-* 는 읽지도 쓰지도 않음)
- 비공개 원본(몬스터 v2·스킬 v12·회복 v3·편성표)은 이 zip 에 없어요. 따로 받은 '시험 데이터 묶음' JSON 한 파일을 시작 화면에서 골라요.

[PC]
1) 압축을 풀어요 (압축 파일 안에서 바로 실행하지 말고 '모두 압축 풀기').
2) Windows: start-rc.bat 을 두 번 눌러요 → 서버가 켜지고 브라우저가 열려요.
   끌 때: stop-rc.bat 을 두 번 누르거나, 서버 창에서 Ctrl+C.
   macOS·Linux: sh start-rc.sh  /  sh stop-rc.sh
   직접 켜기: node rc-server.js  → 브라우저로 http://127.0.0.1:8765/lab/rpg2-lab.html#tabs
   Node 가 없으면: python -m http.server 8765 --bind 127.0.0.1  → 같은 주소 (start-rc.bat 이 알아서 골라요)
   포트가 이미 쓰이면: node rc-server.js 8766
   캐릭터·몬스터 그림: 아직 승인 전이라 zip 에 없어요. start-rc.bat 이 이 PC 의 그래픽 시험판·작업 폴더(D:\\AI\\BrainPark 아래)에서
   lab\\gfx\\art 와 gfx-manifest.js 를 찾아 자동으로 복사해 오고, 그림을 켠 주소(#tabs&gfx)로 열어요.
   못 찾으면 그림이 든 폴더를 get-art.bat 위에 끌어다 놓은 뒤 start-rc.bat 을 다시 실행해요. 그림이 없어도 게임은 간단한 그림으로 돌아가요.
3) 시작 화면 '시험 데이터 묶음 불러오기' 에서 묶음 JSON 을 골라요 (한 번만. 다음부터 자동).
4) 직업을 골라 시작해요.

[모바일]
- 휴대폰에서 PC 의 내부 IP(http://192.168.x.x:8765)로 열면 브라우저가 '보안 컨텍스트 아님'으로 봐요.
  그때도 localStorage·IndexedDB(저장·원장)는 동작하지만, 탭 여러 개 동시 실행 보호(Web Locks)는 꺼져요 → 휴대폰에서는 탭 하나만 쓰세요.
- 내부 IP 로 열려면 사용자가 직접  node rc-server.js 8765 --host <PC 내부 IP>  로 켜요 (집 안 네트워크에서만. Windows 방화벽 질문이 나오면 '개인 네트워크'만 허용. 공유기 포트 개방은 하지 마세요).
- 시험 전용 HTTPS 가 필요하면 자세한 절차는 rpg2-rc-guide 문서의 '모바일 보안 컨텍스트' 절을 보세요 (자체 서명 인증서, 시험에만).
- 휴대폰 브라우저에서 묶음 JSON 은 파일 고르기로 넣어요 (메신저·드라이브에서 받은 파일).

[화면 설정]
- 내 정보 화면의 '🐢 동작 줄이기'·'🪶 저사양' 으로 움직임·그림자 효과를 줄여요. 전투 결과·보상·규칙은 같아요. 이 PC·브라우저에만 기억돼요.

[휴대폰 실기기 확인·사용자 검수]
- docs/rpg2-rc-mobile-test.md : Android·iOS 확인 표, 내부망 접속, 아이 관찰지
- docs/rpg2-rc-review-checklist.md : 직접 해 보며 표시하는 검수 체크리스트

[처음부터 다시 하기(초기화)]
- 시험 화면 위쪽 '시험 자료 지우기' → 확인. 시험판 저장만 지워져요 (운영 저장은 그대로).
- 묶음도 다시 고르고 싶으면 초기화 뒤 시작 화면에서 다시 골라요.

[오류 확인]
- 화면 아래 기록(로그)에 '거부:' 와 이유가 나와요. 예: '사냥 지역을 먼저 고르세요'.
- 개발자 도구 없이도 주소 끝을 #diag 로 바꾸면 진단 화면(전투 번호·판정·정산 상태)이 나와요. 진단 화면 저장은 플레이 저장과 따로예요.
- 이상하면 화면 캡처 + 내 정보 화면 아래의 '시험 데이터' 줄(묶음·정책 버전)을 같이 보내 주세요.

파일 목록과 SHA256 은 rc-manifest.json 과 SHA256SUMS.txt 에 있어요. zip 전체 SHA256 은 zip 옆의 .sha256 파일에 있어요.
`}
/* 압축 없이(STORE) 담는 zip. 외부 의존성 없음 */
function zip(entries){const parts=[],cen=[];let off=0;const t=new Date();const dt=((t.getFullYear()-1980)<<25)|((t.getMonth()+1)<<21)|(t.getDate()<<16)|(t.getHours()<<11)|(t.getMinutes()<<5)|(t.getSeconds()>>1);
 for(const [name,data] of entries){const n=Buffer.from(name,'utf8'),crc=zlib.crc32(data)>>>0;const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(0x0800,6);h.writeUInt16LE(0,8);h.writeUInt32LE(dt>>>0,10);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);h.writeUInt16LE(0,28);
  parts.push(h,n,data);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x0800,8);c.writeUInt16LE(0,10);c.writeUInt32LE(dt>>>0,12);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(off,42);cen.push(c,n);off+=30+n.length+data.length}
 const cd=Buffer.concat(cen);const e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(entries.length,8);e.writeUInt16LE(entries.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(off,16);return Buffer.concat(parts.concat([cd,e]))}
function build(o){o=o||{};const list=files();let commit='unknown';try{commit=cp.execSync('git rev-parse --short HEAD',{cwd:ROOT}).toString().trim()}catch(_){}
 const labJs=fs.readFileSync(path.join(ROOT,'rpg2/lab.js'),'utf8');const pol=(labJs.match(/LAB_POLICY=Object\.freeze\(\{id:'([^']+)'/)||[])[1]||'?';const RB=require('./rpg2-rc-bundle.js');
 const m={kind:'bp2-rc-package',version:1,label:o.label||'시험판',created:new Date().toISOString(),commit,entry:ENTRY,policy:{lab:pol,bundle:RB.KIND+' v'+RB.VERSION,note:RB.POLICY},storage:{prefix:'bp2lab:',idb:'brainpark-rpg2-lab-ledger',operational:'접근 없음'},
  excluded:['index.html','sw.js','비공개 원본(묶음 JSON·몬스터 v2·v12·회복 v3·편성 CSV)'],files:list.map(f=>{const b=fs.readFileSync(path.join(ROOT,f));return {path:f,bytes:b.length,sha:sha(b),sha256:sha256(b)}})};
 const ent=list.map(f=>[f,fs.readFileSync(path.join(ROOT,f))]);ent.push(['rc-server.js',Buffer.from(SERVER)],['start-rc.bat',Buffer.from(START_BAT)],['stop-rc.bat',Buffer.from(STOP_BAT)],['get-art.bat',Buffer.from(GET_ART_BAT)],['start-rc.sh',Buffer.from(START_SH)],['stop-rc.sh',Buffer.from(STOP_SH)],...['docs/rpg2-rc-mobile-test.md','docs/rpg2-rc-review-checklist.md',...(fs.existsSync(path.join(ROOT,'release/rc'))?fs.readdirSync(path.join(ROOT,'release/rc')).sort().map(f=>'release/rc/'+f):[])].filter(f=>fs.existsSync(path.join(ROOT,f))).map(f=>[f,fs.readFileSync(path.join(ROOT,f))]),['README-RC.txt',Buffer.from(readme(m))]);
 m.extra=ent.slice(list.length).map(([f,b])=>({path:f,bytes:b.length,sha256:sha256(b)}));ent.push(['rc-manifest.json',Buffer.from(JSON.stringify(m,null,1))]);
 // SHA256SUMS.txt: zip 안 모든 파일 (자기 자신 제외). sha256sum -c 로 확인 가능
 ent.push(['SHA256SUMS.txt',Buffer.from(ent.map(([f,b])=>sha256(b)+'  '+f).join('\n')+'\n')]);
 const z=zip(ent);return {zip:z,manifest:m,zipSha256:sha256(z)}}
if(require.main===module){const o=args(process.argv.slice(2));const out=o.out||path.join(ROOT,'dist','brainpark-rpg2-rc.zip');const r=build(o);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,r.zip);fs.writeFileSync(out+'.sha256',r.zipSha256+'  '+path.basename(out)+'\n');
 console.log(`시험판 ${out} (${r.manifest.files.length}개 파일 + 안내·서버·시작/종료·기록, ${(r.zip.length/1024).toFixed(0)}KB, 코드 ${r.manifest.commit})\nzip SHA256 ${r.zipSha256}`)}
module.exports={build,files,refsOf,artOf,zip,SERVER,START_BAT,STOP_BAT,GET_ART_BAT,sha256};
