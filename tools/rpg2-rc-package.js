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
const sha=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);
/* 시험 화면 HTML 이 읽는 파일 (script src·link href, 같은 저장소 안의 상대 경로만) */
function refsOf(html,base){const out=[];for(const m of html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"#?]+)[^"]*"/g)){const r=m[1];if(/^[a-z]+:|^\/\//i.test(r))throw new Error('외부 주소는 넣지 않아요: '+r);
  const p=path.posix.normalize(path.posix.join(path.posix.dirname(base),r));if(p.startsWith('..'))throw new Error('저장소 밖 경로: '+r);out.push(p)}return out}
/* present.js 안의 그림 주소 (assets/ 아래 실제 파일만) */
function artOf(js,base){const out=[];for(const m of js.matchAll(/"((?:\.\.\/)*[\w./-]+\.(?:png|webp))(?:\?v=[\w]+)?"/g)){const p=path.posix.normalize(path.posix.join(path.posix.dirname(base),m[1]));if(!p.startsWith('..'))out.push(p)}return out}
const FORBID=[/^index\.html$/,/^sw\.js$/,/\.safetensors$/,/rc-bundle\.json$/i,/monster_balance/i,/\.csv$/i];
function files(){const html=fs.readFileSync(path.join(ROOT,ENTRY),'utf8');const list=new Set([ENTRY]);for(const r of refsOf(html,ENTRY))list.add(r);
 for(const js of ['assets/present.js','lab/art/present-lab.js'])if(list.has(js)&&fs.existsSync(path.join(ROOT,js)))for(const a of artOf(fs.readFileSync(path.join(ROOT,js),'utf8'),js))if(fs.existsSync(path.join(ROOT,a)))list.add(a);
 for(const f of list){if(!fs.existsSync(path.join(ROOT,f)))throw new Error('없는 파일: '+f);if(FORBID.some(re=>re.test(f)))throw new Error('넣으면 안 되는 파일: '+f)}return [...list].sort()}
const SERVER=`#!/usr/bin/env node
// 시험판 로컬 서버 (Node 만 있으면 됨, 설치할 것 없음). 이 폴더를 127.0.0.1 에서만 열어요.
//   node rc-server.js [포트]   → 브라우저에서 http://127.0.0.1:<포트>/lab/rpg2-lab.html#tabs
'use strict';const http=require('http'),fs=require('fs'),path=require('path');const PORT=+process.argv[2]||8765,DIR=__dirname;
const T={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.css':'text/css'};
http.createServer((q,s)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/lab/rpg2-lab.html';const f=path.join(DIR,path.normalize(u));
 if(!f.startsWith(DIR)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end('없음')}s.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(s)})
 .listen(PORT,'127.0.0.1',()=>console.log('시험판: http://127.0.0.1:'+PORT+'/lab/rpg2-lab.html#tabs  (끄려면 Ctrl+C)'));
`;
function readme(m){return `두뇌 RPG2 EP1 출시 후보 시험판 (${m.label})
만든 때 ${m.created} · 코드 ${m.commit} · 시험 정책 ${m.policy.lab} · 묶음 형식 ${m.policy.bundle}

이 파일은 시험판이에요. 운영 게임 화면·운영 저장과 따로 움직여요.
- 저장 위치: 브라우저 localStorage 키 앞 'bp2lab:' + IndexedDB 'brainpark-rpg2-lab-ledger' (운영 키 brainpark-* 는 읽지도 쓰지도 않음)
- 비공개 원본(몬스터 v2·스킬 v12·회복 v3·편성표)은 이 zip 에 없어요. 따로 받은 '시험 데이터 묶음' JSON 한 파일을 시작 화면에서 골라요.

[PC]
1) 압축을 풀어요.
2) Node 가 있으면: 압축 푼 폴더에서  node rc-server.js  → 브라우저로 http://127.0.0.1:8765/lab/rpg2-lab.html#tabs
   Node 가 없으면: Python 으로  python -m http.server 8765 --bind 127.0.0.1  → 같은 주소
3) 시작 화면 '시험 데이터 묶음 불러오기' 에서 묶음 JSON 을 골라요 (한 번만. 다음부터 자동).
4) 직업을 골라 시작해요.

[모바일]
- 같은 와이파이의 PC 에서 서버를 켜고 휴대폰으로 열려면 rc-server.js 의 127.0.0.1 을 PC 의 내부 IP 로 바꿔야 해요 (집 안 네트워크에서만).
- 휴대폰 브라우저에서 묶음 JSON 은 파일 고르기로 넣어요 (메신저·드라이브에서 받은 파일).

[처음부터 다시 하기(초기화)]
- 시험 화면 위쪽 '시험 자료 지우기' → 확인. 시험판 저장만 지워져요 (운영 저장은 그대로).
- 묶음도 다시 고르고 싶으면 초기화 뒤 시작 화면에서 다시 골라요.

[오류 확인]
- 화면 아래 기록(로그)에 '거부:' 와 이유가 나와요. 예: '사냥 지역을 먼저 고르세요'.
- 개발자 도구 없이도 주소 끝을 #diag 로 바꾸면 진단 화면(전투 번호·판정·정산 상태)이 나와요. 진단 화면 저장은 플레이 저장과 따로예요.
- 이상하면 화면 캡처 + 내 정보 화면 아래의 '시험 데이터' 줄(묶음·정책 버전)을 같이 보내 주세요.

파일 목록과 해시는 rc-manifest.json 에 있어요.
`}
/* 압축 없이(STORE) 담는 zip. 외부 의존성 없음 */
function zip(entries){const parts=[],cen=[];let off=0;const t=new Date();const dt=((t.getFullYear()-1980)<<25)|((t.getMonth()+1)<<21)|(t.getDate()<<16)|(t.getHours()<<11)|(t.getMinutes()<<5)|(t.getSeconds()>>1);
 for(const [name,data] of entries){const n=Buffer.from(name,'utf8'),crc=zlib.crc32(data)>>>0;const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(0x0800,6);h.writeUInt16LE(0,8);h.writeUInt32LE(dt>>>0,10);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);h.writeUInt16LE(0,28);
  parts.push(h,n,data);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x0800,8);c.writeUInt16LE(0,10);c.writeUInt32LE(dt>>>0,12);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(off,42);cen.push(c,n);off+=30+n.length+data.length}
 const cd=Buffer.concat(cen);const e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(entries.length,8);e.writeUInt16LE(entries.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(off,16);return Buffer.concat(parts.concat([cd,e]))}
function build(o){o=o||{};const list=files();let commit='unknown';try{commit=cp.execSync('git rev-parse --short HEAD',{cwd:ROOT}).toString().trim()}catch(_){}
 const labJs=fs.readFileSync(path.join(ROOT,'rpg2/lab.js'),'utf8');const pol=(labJs.match(/LAB_POLICY=Object\.freeze\(\{id:'([^']+)'/)||[])[1]||'?';const RB=require('./rpg2-rc-bundle.js');
 const m={kind:'bp2-rc-package',version:1,label:o.label||'시험판',created:new Date().toISOString(),commit,entry:ENTRY,policy:{lab:pol,bundle:RB.KIND+' v'+RB.VERSION,note:RB.POLICY},storage:{prefix:'bp2lab:',idb:'brainpark-rpg2-lab-ledger',operational:'접근 없음'},
  excluded:['index.html','sw.js','비공개 원본(묶음 JSON·몬스터 v2·v12·회복 v3·편성 CSV)'],files:list.map(f=>{const b=fs.readFileSync(path.join(ROOT,f));return {path:f,bytes:b.length,sha:sha(b)}})};
 const ent=list.map(f=>[f,fs.readFileSync(path.join(ROOT,f))]);ent.push(['rc-server.js',Buffer.from(SERVER)],['README-RC.txt',Buffer.from(readme(m))],['rc-manifest.json',Buffer.from(JSON.stringify(m,null,1))]);
 return {zip:zip(ent),manifest:m}}
if(require.main===module){const o=args(process.argv.slice(2));const out=o.out||path.join(ROOT,'dist','brainpark-rpg2-rc.zip');const r=build(o);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,r.zip);
 console.log(`시험판 ${out} (${r.manifest.files.length}개 파일 + 안내·서버·기록, ${(r.zip.length/1024).toFixed(0)}KB, 코드 ${r.manifest.commit})`)}
module.exports={build,files,refsOf,artOf,zip,SERVER};
