/* 14차 Windows 시험판 (Electron). 게임 엔진은 www/ 의 웹 코드 그대로. 이 파일은 창·보안·저장 위치만 맡는다.
   - 화면 파일은 app://rpg2/ 로만 연다 (www 폴더 밖 경로 거부). 외부 주소 이동·새 창·권한 요청 모두 거부.
   - Node 통합 끔, 문맥 격리·샌드박스 켬, 미리 불러오는 스크립트 없음 (게임 쪽에 Node·파일 기능을 열지 않음).
   - 저장: Chromium 저장소(localStorage·IndexedDB)가 사용자 폴더 %APPDATA%\Brain Park RPG2 에. 관리자 권한 필요 없음.
     휴대용(portable) 모드: 실행 파일 옆에 portable.txt 가 있으면 그 폴더의 userdata\ 에 저장.
   - 메뉴 없음(개발자 도구 단축키 없음). F11 전체 화면 전환, Esc 로 전체 화면 끝. */
'use strict';
const {app,BrowserWindow,protocol,session,Menu,net,shell}=require('electron');
const path=require('path'),fs=require('fs'),url=require('url');
const WWW=path.join(__dirname,'www');
const exeDir=process.env.PORTABLE_EXECUTABLE_DIR||path.dirname(process.execPath);   // 단일 실행 파일(portable)은 압축 풀린 임시 폴더가 아니라 원래 exe 폴더
if(fs.existsSync(path.join(exeDir,'portable.txt')))app.setPath('userData',path.join(exeDir,'userdata'));
else if(app.commandLine.hasSwitch('user-data-dir'))app.setPath('userData',path.resolve(app.commandLine.getSwitchValue('user-data-dir')));   // 시험 격리용 (Chromium 표준 스위치)
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
if(!app.requestSingleInstanceLock()){app.quit()}
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json',
 '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'};
let win=null;
function create(){
 win=new BrowserWindow({width:540,height:960,minWidth:360,minHeight:600,backgroundColor:'#f6f1ff',title:'Brain Park RPG2',icon:path.join(__dirname,'icon.png'),autoHideMenuBar:true,show:false,
  webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,devTools:!app.isPackaged||process.env.BP_DEVTOOLS==='1',spellcheck:false}});
 win.once('ready-to-show',()=>win.show());
 win.webContents.on('will-navigate',(e,u)=>{if(!u.startsWith('app://rpg2/'))e.preventDefault()});
 win.webContents.on('will-redirect',(e,u)=>{if(!u.startsWith('app://rpg2/'))e.preventDefault()});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('before-input-event',(e,i)=>{if(i.type!=='keyDown')return;
  if(i.key==='F11'){win.setFullScreen(!win.isFullScreen());e.preventDefault()}
  else if(i.key==='Escape'&&win.isFullScreen()){win.setFullScreen(false)}
  else if((i.control||i.meta)&&i.shift&&/^[ijc]$/i.test(i.key)&&app.isPackaged)e.preventDefault()});
 win.loadURL('app://rpg2/index.html');
}
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
app.on('web-contents-created',(_e,wc)=>{wc.on('will-attach-webview',e=>e.preventDefault())});
app.whenReady().then(()=>{
 Menu.setApplicationMenu(null);
 protocol.handle('app',req=>{const u=new URL(req.url);if(u.host!=='rpg2')return new Response('not found',{status:404});
  let rel=decodeURIComponent(u.pathname).replace(/^\/+/,'');if(!rel)rel='index.html';const f=path.normalize(path.join(WWW,rel));
  if(f!==WWW&&!f.startsWith(WWW+path.sep))return new Response('forbidden',{status:403});
  try{const b=fs.readFileSync(f);return new Response(b,{status:200,headers:{'content-type':TYPES[path.extname(f).toLowerCase()]||'application/octet-stream'}})}catch(e){return new Response('not found',{status:404})}});
 const s=session.defaultSession;
 s.setPermissionRequestHandler((_wc,_p,cb)=>cb(false));s.setPermissionCheckHandler(()=>false);
 s.webRequest.onBeforeRequest((d,cb)=>{const ok=/^(app:\/\/rpg2\/|data:|blob:|devtools:)/.test(d.url);cb({cancel:!ok})});
 s.on('will-download',(e,item)=>{ // 백업 파일 저장: 사용자에게 저장 위치를 묻는다 (기본: 문서 폴더)
  const n=item.getFilename();if(!/^brainpark-rpg2-backup-\d{8}\.json$/.test(n)){item.cancel();return}
  item.setSaveDialogOptions({title:'백업 파일 저장',defaultPath:path.join(app.getPath('documents'),n),filters:[{name:'JSON',extensions:['json']}]})});
 create()});
app.on('window-all-closed',()=>app.quit());
