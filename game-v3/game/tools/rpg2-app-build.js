#!/usr/bin/env node
// 14차: 출시 모의 웹 묶음(dist/app) 만들기 — 웹/PWA·Android(Capacitor)·Windows(Electron) 가 모두 이 한 폴더를 그대로 쓴다 (게임 엔진 복제 없음).
//   node tools/rpg2-app-build.js [--out dist/app] [--version 1.0.0-rc.2]
// 시험 화면(lab/rpg2-lab.html)과 같은 스크립트를 쓰되:
//   - window.BP_REL={release:true,...} 로 출시 모의 모드: 진단(#diag)·자동 검사 훅(#labtest)·시험 후보 설정·파일 고르기·묶음 고르기 없음,
//     저장 이름 공간 bp2lab-app: + IndexedDB brainpark-rpg2-lab-app-ledger (시험 저장·운영 저장과 분리)
//   - 내장 콘텐츠(app-content.js, 합성 자료)로 JSON 고르기 없이 바로 시작
//   - 콘텐츠 보안 정책(CSP): 같은 출처 스크립트만, 외부 연결 없음
//   - 운영 화면(index.html)·서비스 워커(sw.js)·비공개 원본·시험 그림 목록은 넣지 않음
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const ROOT=path.join(__dirname,'..');const PKG=require('./rpg2-rc-package.js');const CONTENT=require('./rpg2-app-content.js');
function args(a){const o={};for(let i=0;i<a.length;i++)if(a[i].startsWith('--'))o[a[i].slice(2)]=a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true;return o}
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";
const FORBID=[/^index\.html$/,/^sw\.js$/,/\.safetensors$/i,/rc-bundle\.json$/i,/monster_balance/i,/skill_detail/i,/recovery_policy/i,/\.csv$/i,/^lab\/gfx\//,/^lab\/art\//,/heapsnapshot$/];
function page(html,ver,o){o=o||{};let h=html;
 const rep=(a,b)=>{if(!h.includes(a))throw new Error('출시 화면 변환 실패 (시험 화면이 바뀜?): '+a.slice(0,40));h=h.replace(a,b)};
 h=h.replace(/<title>[^<]*<\/title>/,'<title>Brain Park RPG2</title>');
 h=h.replace(/<head>/,`<head>\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
 h=h.replace(/<header>[\s\S]*?<\/header>/,'<header style="flex-wrap:nowrap"><b style="flex:1;min-width:0">Brain Park RPG2</b><button id="backup" type="button" style="min-height:44px;min-width:0;padding:4px 12px;font-size:15px">백업</button><button id="reset" class="dng" style="min-height:44px;min-width:0;padding:4px 12px;font-size:15px">기록 지우기</button></header>');
 h=h.replace(/<div class="warn">[\s\S]*?<\/div>\n/,'');
 rep('<h2>상점·물약 (시험 후보)</h2>','<h2>상점·물약</h2>');rep('<h2>직업·전직 (자리표시 시험 트리)</h2>','<h2>직업·전직</h2>');
 rep('<h2>스킬 — 원본 v12 전직·습득·장착 (시험)</h2>','<h2>스킬</h2>');
 h=h.replace(/<script src="art\/present-lab\.js"><\/script>\n?/,'');
 /* --trial-art: 승인 전 캐릭터·몬스터 그림을 넣은 '개인 시험용' 묶음. 그래픽을 항상 켠 채로 같은 출처 파일만 읽음 (gfx-boot 의 document.write·주소 스위치 대신) */
 if(o.trialArt)h=h.replace(/<script src="gfx\/gfx-boot\.js"><\/script>[^\n]*\n?/,'<link rel="stylesheet" href="../lab/gfx/gfx-ui.css"><script src="../app-trial-art.js"></script><script src="../lab/gfx/gfx-manifest.js"></script><script src="../lab/gfx/gfx-runtime.js"></script><script src="../lab/gfx/gfx-sound.js"></script>\n');
 else h=h.replace(/<script src="gfx\/gfx-boot\.js"><\/script>[^\n]*\n?/,'');   // 통합: 시험용 그래픽 스위치(lab/gfx)는 출시 묶음에 넣지 않음
 h=h.replace(/src="\.\.\//g,'src="');h=h.replace(/href="\.\.\//g,'href="');
 rep('<script src="rpg2/lab-ui.js"></script>','<script src="app-content.js"></script>\n<script src="rpg2/lab-ui.js"></script>\n<script src="app-boot.js"></script>\n<script src="app-backup.js"></script>');
 rep('<script>window.__BP2_LAB=true;</script>','<script src="app-flags.js"></script>');
 if(/<script>(?!<\/script>)/.test(h.replace(/<script src=[^>]*><\/script>/g,'')))throw new Error('인라인 스크립트가 남음 (CSP 위반)');
 if(/https?:\/\//.test(h.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g,'')))throw new Error('외부 주소가 남음');return h}
const BOOT=`/* 출시 모의: 서비스 워커는 웹(https/http) 에서만, 앱 안(Capacitor·Electron)에서는 쓰지 않음 */
(function(){var n=navigator,u=n.userAgent||'';var inApp=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())||/Electron\\//.test(u)||location.protocol==='app:';
if(!inApp&&'serviceWorker' in n&&/^https?:$/.test(location.protocol)&&!/^(127\\.|localhost)/.test(location.hostname))n.serviceWorker.register('app-sw.js').catch(function(){});
document.documentElement.dataset.platform=inApp?(/Electron\\//.test(u)?'windows':'android'):'web'})();`;
function sw(list,ver){return `/* 출시 모의 PWA: 같은 출처 파일만 캐시 (외부 요청 없음) */
const V='bp2app-${ver}';const F=${JSON.stringify(list.map(f=>'./'+f))};
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});`}
function build(o){o=o||{};const ver=o.version||'1.0.0-rc.2';const out=path.resolve(o.out||path.join(ROOT,'dist','app'));
 /* --trial-art [lab/gfx 폴더]: 승인 전 그림(lab/gfx/art·gfx-manifest.js)과 세계 지도(lab/art/eresia-world*.webp)를 넣는다. 개인 기기 시험용, 스토어·외부 배포 금지 */
 let TA=null;if(o['trial-art']){const d=path.resolve(o['trial-art']===true?path.join(ROOT,'lab','gfx'):o['trial-art']);const g=fs.existsSync(path.join(d,'gfx-manifest.js'))?d:path.join(d,'lab','gfx');
  if(!fs.existsSync(path.join(g,'gfx-manifest.js'))||!fs.existsSync(path.join(g,'art')))throw new Error('--trial-art: gfx-manifest.js 와 art 폴더가 있는 lab/gfx 폴더를 주세요 ('+g+')');TA=g}
 const labHtml=fs.readFileSync(path.join(ROOT,'lab/rpg2-lab.html'),'utf8');const html=page(labHtml,ver,{trialArt:!!TA});
 const refs=PKG.refsOf(labHtml,'lab/rpg2-lab.html').filter(f=>f!=='lab/art/present-lab.js'&&f!=='lab/gfx/gfx-boot.js');const list=new Set(refs);
 for(const a of PKG.artOf(fs.readFileSync(path.join(ROOT,'assets/present.js'),'utf8'),'assets/present.js'))if(fs.existsSync(path.join(ROOT,a)))list.add(a);
 for(const f of list)if(FORBID.some(re=>re.test(f)))throw new Error('넣으면 안 되는 파일: '+f);
 let commit='unknown';try{commit=cp.execSync('git rev-parse --short HEAD',{cwd:ROOT}).toString().trim()}catch(e){}
 const C=CONTENT.make();
 const gen={'index.html':html,'app-flags.js':'window.__BP2_LAB=true;window.__BP2_APP=true;\n','app-boot.js':BOOT+'\n','app-backup.js':fs.readFileSync(path.join(ROOT,'platform/common/app-backup.js'),'utf8'),
  'app-content.js':'/* 출시 모의 내장 콘텐츠 — 합성 자료 (실제 EP1 수치 아님). 클라이언트에 들어간 자료는 사용자가 볼 수 있다고 가정한다. */\nwindow.BP_REL={release:true,version:'+JSON.stringify(ver)+',commit:'+JSON.stringify(commit)+',contentId:'+JSON.stringify(C.contentId)+(o['test-hooks']?',testHooks:true':'')+',bundle:'+JSON.stringify(C.bundle)+'};\n',
  'manifest.webmanifest':JSON.stringify({name:'Brain Park RPG2',short_name:'RPG2',start_url:'./index.html',display:'standalone',orientation:'any',background_color:'#f6f1ff',theme_color:'#2b2440',icons:[{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png'}]},null,1)};
 fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
 const files=[];const put=(rel,buf)=>{const p=path.join(out,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,buf);files.push(rel)};
 for(const f of [...list].sort())put(f,fs.readFileSync(path.join(ROOT,f)));for(const f of ['icon-192.png','icon-512.png'])put(f,fs.readFileSync(path.join(ROOT,f)));
 for(const [k,v] of Object.entries(gen))put(k,Buffer.from(v));
 let trialArt=0;if(TA){put('app-trial-art.js',Buffer.from('/* 개인 시험용 묶음: 승인 전 그림 포함 (배포 금지) */\nwindow.BP_GFX_ON=true;window.BP_TRIAL_ART=true;\n'));
  put('lab/gfx/gfx-manifest.js',fs.readFileSync(path.join(TA,'gfx-manifest.js')));for(const f of ['gfx-runtime.js','gfx-sound.js','gfx-ui.css'])put('lab/gfx/'+f,fs.readFileSync(path.join(ROOT,'lab/gfx',f)));
  const walk=(dir,rel)=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name),r=rel+'/'+e.name;if(e.isDirectory())walk(p,r);else if(/\.(webp|png|jpe?g|svg)$/i.test(e.name)){put('lab/gfx/art'+r,fs.readFileSync(p));trialArt++}}};walk(path.join(TA,'art'),'');
  for(const f of ['lab/art/eresia-world.webp','lab/art/eresia-world-mini.webp'])if(fs.existsSync(path.join(ROOT,f)))put(f,fs.readFileSync(path.join(ROOT,f)))}
 for(const f of ['platform/common/docs/NOTICE.txt','platform/common/docs/KNOWN-ISSUES.md'])if(fs.existsSync(path.join(ROOT,f)))put('docs/'+path.basename(f),fs.readFileSync(path.join(ROOT,f)));
 put('app-sw.js',Buffer.from(sw(files.slice().sort(),ver)));
 const man={kind:'bp2-app',version:ver,testHooks:!!o['test-hooks'],trialArt:trialArt?{images:trialArt,note:'승인 전 그림 포함 — 개인 기기 시험용, 배포 금지'}:false,commit,contentId:C.contentId,content:'합성 자료 (출시 모의 구조 검증용)',csp:CSP,storage:{prefix:'bp2lab-app:',idb:'brainpark-rpg2-lab-app-ledger'},
  files:files.slice().sort().map(f=>{const b=fs.readFileSync(path.join(out,f));return {path:f,bytes:b.length,sha256:sha256(b)}})};
 fs.writeFileSync(path.join(out,'app-manifest.json'),JSON.stringify(man,null,1));
 fs.writeFileSync(path.join(out,'SHA256SUMS.txt'),man.files.map(f=>f.sha256+'  '+f.path).join('\n')+'\n');
 return {out,man,bytes:man.files.reduce((a,f)=>a+f.bytes,0)}}
module.exports={build,page,CSP};
if(require.main===module){const r=build(args(process.argv.slice(2)));console.log(`출시 모의 묶음 ${r.out} (파일 ${r.man.files.length}개, ${(r.bytes/1024).toFixed(0)}KB, 코드 ${r.man.commit}, 콘텐츠 ${r.man.contentId})`);if(r.man.trialArt)console.log(`주의: 승인 전 그림 ${r.man.trialArt.images}장 포함 (--trial-art). 개인 기기 시험용이며 스토어·외부 배포 금지`)}
