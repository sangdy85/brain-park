/* 14차: 출시 앱 백업·복원 (명시적, 사용자가 직접 누를 때만). 클라우드·계정 없음.
   - 대상: 이 앱의 기록만 (localStorage 'bp2lab-app:*' + IndexedDB 'brainpark-rpg2-lab-app-ledger'). 운영 저장(brainpark-*)·웹 시험 저장은 읽지 않는다.
   - 파일: JSON 한 개, 내용 SHA-256 을 같이 적어 손상·편집을 알아챈다 (보안 서명은 아님: 사용자가 고칠 수 있다고 가정).
   - 저장 위치: Android 는 시스템 파일 선택 창(BackupFile 다리, 권한 없음), Windows·웹은 브라우저 내려받기.
   - 전투 중(busy)에는 복원하지 않는다. 전투·저장 규칙은 바꾸지 않는다. */
(function(){'use strict';
var PREFIX='bp2lab-app:',IDB='brainpark-rpg2-lab-app-ledger',STORES=['meta','rec','quar'],KIND='bp2-app-backup',V=1,MAX=8*1024*1024;
function rel(){return window.BP_REL||{}}
function hex(buf){return Array.prototype.map.call(new Uint8Array(buf),function(b){return('0'+b.toString(16)).slice(-2)}).join('')}
function sha(s){return crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)).then(hex)}
function rq(r){return new Promise(function(ok,no){r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)}})}
function openDb(){return new Promise(function(ok,no){var r=indexedDB.open(IDB);r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)};
 r.onupgradeneeded=function(){var db=r.result;if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'k'});
  if(!db.objectStoreNames.contains('rec')){var s=db.createObjectStore('rec',{keyPath:'id'});s.createIndex('seq','seq',{unique:true});s.createIndex('st','st')}
  if(!db.objectStoreNames.contains('quar'))db.createObjectStore('quar',{autoIncrement:true})}})}
function lsDump(){var o={};for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf(PREFIX)===0)o[k]=localStorage.getItem(k)}return o}
function idbDump(){return openDb().then(function(db){var out={};var t=db.transaction(STORES.filter(function(s){return db.objectStoreNames.contains(s)}),'readonly');
 return Promise.all(STORES.filter(function(s){return db.objectStoreNames.contains(s)}).map(function(s){var st=t.objectStore(s);
  return Promise.all([rq(st.getAllKeys()),rq(st.getAll())]).then(function(r){out[s]=r[0].map(function(k,i){return[k,r[1][i]]})})})).then(function(){db.close();return out})})}
function body(o){return JSON.stringify({kind:KIND,v:V,app:'com.brainpark.kingdom',version:rel().version||null,contentId:rel().contentId||null,created:o.created,ls:o.ls,idb:o.idb})}
function make(){return idbDump().then(function(idb){var created=new Date().toISOString();var b=body({created:created,ls:lsDump(),idb:idb});
 return sha(b).then(function(h){var o=JSON.parse(b);o.sha256=h;var d=created.slice(0,10).replace(/-/g,'');return{name:'brainpark-rpg2-backup-'+d+'.json',text:JSON.stringify(o)}})})}
function check(text){var o;if(typeof text!=='string'||text.length>MAX)return Promise.resolve({ok:false,why:'size'});try{o=JSON.parse(text)}catch(e){return Promise.resolve({ok:false,why:'json'})}
 if(!o||o.kind!==KIND||o.v!==V||(o.app!=='com.brainpark.kingdom'&&o.app!=='com.brainpark.rpg2'))return Promise.resolve({ok:false,why:'kind'});
 if(!o.ls||typeof o.ls!=='object'||!o.idb||typeof o.idb!=='object')return Promise.resolve({ok:false,why:'shape'});
 for(var k in o.ls){if(k.indexOf(PREFIX)!==0||typeof o.ls[k]!=='string')return Promise.resolve({ok:false,why:'key'})}
 for(var s in o.idb){if(STORES.indexOf(s)<0||!Array.isArray(o.idb[s]))return Promise.resolve({ok:false,why:'store'})}
 return sha(body(o)).then(function(h){return h===o.sha256?{ok:true,data:o,sameContent:o.contentId===(rel().contentId||null)}:{ok:false,why:'sha'}})}
function delDb(){return new Promise(function(ok){var q=indexedDB.deleteDatabase(IDB),t=setTimeout(ok,5000);q.onsuccess=q.onerror=function(){clearTimeout(t);ok()}})}
/* 저장소 모양이 어긋난 DB(같은 이름·버전인데 저장소가 빠짐)는 지우고 새로 만든다 — 어차피 복원은 전부 바꿈 */
function readyDb(){return openDb().then(function(db){if(STORES.every(function(s){return db.objectStoreNames.contains(s)}))return db;db.close();return delDb().then(openDb)})}
function restore(o){if(window.__lab&&window.__lab.busy)return Promise.resolve({ok:false,why:'busy'});
 return readyDb().then(function(db){var t=db.transaction(STORES,'readwrite');STORES.forEach(function(s){var st=t.objectStore(s);st.clear();(o.idb[s]||[]).forEach(function(p){if(st.keyPath)st.put(p[1]);else st.put(p[1],p[0])})});
  return new Promise(function(ok,no){t.oncomplete=function(){db.close();ok()};t.onerror=function(){no(t.error)};t.onabort=function(){no(t.error||new Error('abort'))}})})
 .then(function(){var old=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf(PREFIX)===0)old.push(k)}old.forEach(function(k){localStorage.removeItem(k)});
  Object.keys(o.ls).forEach(function(k){localStorage.setItem(k,o.ls[k])});lockAfterRestore();return{ok:true}})}
/* 14차: 복원한 뒤 새로 불러오기 전까지, 지금 화면(복원 전 상태를 들고 있음)이 앱 저장 키를 다시 쓰지 못하게 막는다.
   (CI iPad WebKit 에서 복원 뒤 상태가 백업과 달랐던 경쟁 상태 대비. 다음 불러오기에서 풀림) */
function lockAfterRestore(){window.__bpRestored=true;var P=Storage.prototype,set=P.setItem,rm=P.removeItem;
 P.setItem=function(k,v){if(this===localStorage&&String(k).indexOf(PREFIX)===0)return;return set.call(this,k,v)};
 P.removeItem=function(k){if(this===localStorage&&String(k).indexOf(PREFIX)===0)return;return rm.call(this,k)}}
function saveFile(f){var C=window.Capacitor;if(C&&C.isNativePlatform&&C.isNativePlatform()&&C.nativePromise)return C.nativePromise('BackupFile','save',{name:f.name,text:f.text}).then(function(r){return{saved:!!(r&&r.saved)}});
 var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([f.text],{type:'application/json'}));a.download=f.name;document.body.appendChild(a);a.click();
 setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},2000);return Promise.resolve({saved:true})}
var WHY={size:'파일이 너무 크거나 비어 있어요.',json:'백업 파일 모양이 아니에요.',kind:'이 게임의 백업 파일이 아니에요.',shape:'백업 파일이 손상됐어요.',key:'백업 파일이 손상됐어요.',store:'백업 파일이 손상됐어요.',sha:'백업 파일이 바뀌었거나 손상됐어요. 복원하지 않았어요.',busy:'전투 중에는 복원할 수 없어요. 전투를 마친 뒤 다시 해 주세요.'};
function ui(){var d=document.getElementById('bp-backup');if(d){d.showModal();return}
 d=document.createElement('dialog');d.id='bp-backup';d.style.cssText='max-width:22rem;border:0;border-radius:14px;padding:16px';
 d.innerHTML='<h3 style="margin:0 0 8px">기록 백업·복원</h3><p style="margin:0 0 10px;font-size:.92em">기록은 이 기기 안에만 있어요. 앱을 지우면 기록도 지워져요. 바꾸기 전에 백업 파일을 저장해 두세요.</p>'+
  '<p><button id="bp-bk-save" type="button">백업 파일 저장</button></p><p><button id="bp-bk-load" type="button">백업 파일로 복원</button><input id="bp-bk-file" type="file" accept="application/json,.json" hidden></p>'+
  '<p id="bp-bk-msg" role="status" style="min-height:1.4em;font-size:.92em"></p><p><button id="bp-bk-close" type="button">닫기</button></p>';
 document.body.appendChild(d);var msg=function(t){d.querySelector('#bp-bk-msg').textContent=t};
 d.querySelector('#bp-bk-close').onclick=function(){d.close()};
 d.querySelector('#bp-bk-save').onclick=function(){msg('만드는 중…');make().then(saveFile).then(function(r){msg(r.saved?'백업 파일을 저장했어요.':'저장하지 않았어요.')}).catch(function(){msg('백업 파일을 만들지 못했어요.')})};
 var fi=d.querySelector('#bp-bk-file');d.querySelector('#bp-bk-load').onclick=function(){fi.value='';fi.click()};
 fi.onchange=function(){var f=fi.files&&fi.files[0];if(!f)return;if(f.size>MAX){msg(WHY.size);return}f.text().then(check).then(function(c){if(!c.ok){msg(WHY[c.why]||'복원하지 못했어요.');return}
  var q='지금 기록을 이 백업 파일('+String(c.data.created).slice(0,10)+')로 바꿔요. 되돌릴 수 없어요.'+(c.sameContent?'':' (게임 자료 버전이 달라요)')+' 계속할까요?';
  if(!confirm(q)){msg('복원하지 않았어요.');return}return restore(c.data).then(function(r){if(!r.ok){msg(WHY[r.why]||'복원하지 못했어요.');return}msg('복원했어요. 다시 시작해요…');setTimeout(function(){location.reload()},50)})}).catch(function(e){msg('복원하지 못했어요. 기록은 그대로예요.');try{console.warn('bp-backup',e&&e.name,e&&e.message)}catch(x){}})};
 d.showModal()}
window.BPBackup={make:make,check:check,restore:restore,ui:ui,PREFIX:PREFIX,IDB:IDB};
function bind(){var b=document.getElementById('backup');if(b)b.onclick=ui}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind()})();
