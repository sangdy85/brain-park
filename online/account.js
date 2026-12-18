/* 두뇌 RPG · 온라인 계정 (플레이어 로그인 + 계정별 저장)
   - 온라인은 Brain Park 서버가 게임을 함께 제공할 때만 켜진다 (online/config.js → window.BP_ONLINE). 꺼져 있으면 아무것도 하지 않는다.
     (정적 호스팅·앱 묶음·#diag 시험 저장소에서는 꺼짐)
   - 게임 규칙·저장 형식은 건드리지 않는다. 게임은 지금처럼 이 기기 저장소에서 동작하고, 이 파일이 게임 저장 전체를
     계정에 올리고 받는다: localStorage 의 게임 이름 공간(bp2lab:) 키 + IndexedDB 장비 정산 기록(meta·rec·quar).
     앱 백업(platform/common/app-backup.js)과 같은 범위다. 서버에는 이름 공간 앞머리를 뗀 키로 둔다 (웹·앱이 같은 저장을 쓸 수 있게).
   - 읽기·쓰기는 게임의 저장 잠금(Web Locks '<이름 공간>brainpark-rpg2-save') 안에서 한다 → 캐릭터 저장과 정산 기록이 서로 어긋난 순간을 올리지 않는다.
   - 서버 저장을 이 기기에 넣기 전에는 항상 IndexedDB 'bponline-stash' 에 지금 진행 사본을 남긴다 (최근 10개). 넣은 뒤에는 새로 고침까지
     게임이 옛 화면 상태로 저장 키를 다시 쓰지 못하게 막는다 (앱 백업 복원과 같은 방식).
   - 동시 수정: 서버 저장 번호(revision)를 기억했다가 그 번호로만 덮어쓴다. 다른 기기가 먼저 저장했으면 사용자가 고른다.
   lab/rpg2-lab.html 에서 게임 스크립트보다 먼저 불러야 한다. */
(function(w){
'use strict';
var CFG=w.BP_ONLINE;
var APP=!!w.__BP2_APP;
var NS=APP?'bp2lab-app:':'bp2lab:',IDB=APP?'brainpark-rpg2-lab-app-ledger':'brainpark-rpg2-lab-ledger',STORES=['meta','rec','quar'];
var LOCK=NS+'brainpark-rpg2-save',MARK='bponline:'+NS,FORMAT='bp2-v1';
var ls=null;try{ls=w.localStorage}catch(e){}
var diag=/diag|labtest|bptest/.test(location.hash||'');
if(!CFG||!ls||diag){w.BP_ACCOUNT={enabled:false};return}

function nsKeys(){var out=[];for(var i=0;i<ls.length;i++){var k=ls.key(i);if(k&&k.indexOf(NS)===0)out.push(k)}return out.sort()}
function readMark(){try{return JSON.parse(ls.getItem(MARK)||'null')}catch(e){return null}}
function writeMark(m){try{ls.setItem(MARK,JSON.stringify(m))}catch(e){}}
function lsHashNow(){var o={};nsKeys().forEach(function(k){o[k.slice(NS.length)]=ls.getItem(k)});return hashOf({ls:o,idb:{}})}
/* 이 기기 첫 시작: 게임이 기본 저장을 만들기 전에 '빈 기기'로 표시 → 로그인 때 그 기본 저장을 '가져올 진행'으로 오해하지 않음 */
try{if(!readMark()&&!nsKeys().length)writeMark({mode:'fresh'})}catch(e){}
/* 게임이 시작할 때 저장을 다시 쓰는 일(백업 시각·정산 연결 등)이 있어, '마지막 동기화 뒤 이 기기에서 진행이 바뀌었나'는
   게임 코드가 돌기 전(지금, 동기)에 판단한다: 기기 저장이 마지막 동기화 때와 같으면 깨끗한 기기 */
var bootClean=false;try{var m0=readMark();bootClean=!!(m0&&m0.lsHash&&m0.lsHash===lsHashNow())}catch(e){}

/* ---- 1. 게임 저장 읽기·쓰기 (게임 저장 잠금 안) ---- */
function withLock(fn){var L=navigator.locks;if(!L||!L.request)return Promise.resolve().then(fn);
 return L.request(LOCK,{mode:'exclusive'},function(){return fn()})}
function rq(r){return new Promise(function(ok,no){r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)}})}
function dbExists(){if(!indexedDB.databases)return Promise.resolve(null);return indexedDB.databases().then(function(l){return l.some(function(d){return d.name===IDB})},function(){return null})}
function openDb(){return new Promise(function(ok,no){var r=indexedDB.open(IDB);r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)};
 r.onupgradeneeded=function(){/* 없던 DB: 정산 모듈과 같은 모양으로 만든다 (rpg2/ledger.js open 과 같음) */var db=r.result;
  if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'k'});
  if(!db.objectStoreNames.contains('rec')){var s=db.createObjectStore('rec',{keyPath:'id'});s.createIndex('seq','seq',{unique:true});s.createIndex('st','st')}
  if(!db.objectStoreNames.contains('quar'))db.createObjectStore('quar',{autoIncrement:true})}})}
function idbDump(){return dbExists().then(function(ex){if(ex===false)return {};
 return openDb().then(function(db){var have=STORES.filter(function(s){return db.objectStoreNames.contains(s)});if(!have.length){db.close();return {}}
  var t=db.transaction(have,'readonly'),out={};
  return Promise.all(have.map(function(s){var st=t.objectStore(s);return Promise.all([rq(st.getAllKeys()),rq(st.getAll())]).then(function(r){if(r[0].length)out[s]=r[0].map(function(k,i){return [k,r[1][i]]})})}))
   .then(function(){db.close();return out})})})}
function idbWrite(idb){var empty=!STORES.some(function(s){return idb[s]&&idb[s].length});
 return dbExists().then(function(ex){if(empty&&ex===false)return;
  return openDb().then(function(db){var t=db.transaction(STORES,'readwrite');
   STORES.forEach(function(s){var st=t.objectStore(s);st.clear();(idb[s]||[]).forEach(function(p){if(st.keyPath)st.put(p[1]);else st.put(p[1],p[0])})});
   return new Promise(function(ok,no){t.oncomplete=function(){db.close();ok()};t.onerror=function(){db.close();no(t.error)};t.onabort=function(){db.close();no(t.error||new Error('abort'))}})})})}
function lsDump(){var o={};nsKeys().forEach(function(k){var v=ls.getItem(k);if(v!==null)o[k.slice(NS.length)]=v});return o}
/* 지금 게임 저장 전체 (잠금 안) */
function snapshot(){return withLock(function(){return idbDump().then(function(idb){return {format:FORMAT,ls:lsDump(),idb:idb}})})}
function isEmpty(b){return !Object.keys(b.ls||{}).length&&!STORES.some(function(s){return b.idb&&b.idb[s]&&b.idb[s].length})}
function hashOf(b){b=b||{};var L=b.ls||{},I=b.idb||{};var s=JSON.stringify([Object.keys(L).sort().map(function(k){return [k,L[k]]}),STORES.map(function(x){return I[x]||[]})]);
 var h=0x811c9dc5;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16)+':'+s.length}
/* 새로 고침 전까지 게임이 이름 공간 키를 다시 쓰지 못하게 (앱 백업 복원과 같은 방식) */
function freeze(){var P=Storage.prototype,set=P.setItem,rm=P.removeItem;
 P.setItem=function(k,v){if(this===ls&&String(k).indexOf(NS)===0)return;return set.call(this,k,v)};
 P.removeItem=function(k){if(this===ls&&String(k).indexOf(NS)===0)return;return rm.call(this,k)}}

/* ---- 2. 서버 요청 ---- */
var API=CFG.api||'/api/v1',csrf=null;
function call(method,path,body,opt){opt=opt||{};var h={'accept':'application/json'};if(body!==undefined)h['content-type']='application/json';if(csrf&&method!=='GET')h['x-csrf-token']=csrf;
 return fetch(API+path,{method:method,credentials:'same-origin',cache:'no-store',headers:h,body:body===undefined?undefined:JSON.stringify(body),keepalive:!!opt.keepalive})
  .then(function(r){return r.json().catch(function(){return null}).then(function(j){if(j&&j.data&&j.data.csrfToken)csrf=j.data.csrfToken;return {status:r.status,j:j||{}}})},
        function(){return {status:0,j:{},offline:true}})}
var MSG={INVALID_CREDENTIALS:'아이디나 비밀번호가 맞지 않아요.',CONFLICT:'이미 있는 아이디예요. 다른 아이디를 골라 주세요.',RATE_LIMITED:'너무 많이 시도했어요. 잠시 뒤에 다시 해 주세요.',
 VALIDATION_FAILED:'입력한 내용을 다시 확인해 주세요.',CONSENT_REQUIRED:'보호자 확인이 필요한 계정이에요.',UNAUTHENTICATED:'다시 로그인해 주세요.',PAYLOAD_TOO_LARGE:'저장이 너무 커서 올리지 못했어요.'};
function msgOf(r){if(r.offline)return '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.';var e=r.j&&r.j.error||{};if(e.code==='PASSWORD_POLICY')return e.message||'더 어려운 비밀번호를 써 주세요.';return MSG[e.code]||e.message||'잠시 뒤에 다시 해 주세요.'}

/* ---- 3. 상태 ---- */
var S={enabled:true,ns:NS,mode:'boot',loginId:null,accountId:null,revision:0,sync:'idle',lastError:null,clientId:null,reloading:false};
w.BP_ACCOUNT=S;
(function(){var m=readMark();S.clientId=(m&&m.clientId)||('web-'+Math.random().toString(36).slice(2,12)+Date.now().toString(36))})();
function markOf(o){return Object.assign({clientId:S.clientId,mode:S.mode,loginId:S.loginId,accountId:S.accountId,revision:S.revision},o||{})}

/* ---- 4. 이 기기 진행 보관 + 서버 저장 넣기 ---- */
function stash(b,why){if(isEmpty(b))return Promise.resolve(true);
 return new Promise(function(res){try{var q=indexedDB.open('bponline-stash',1);q.onupgradeneeded=function(){q.result.createObjectStore('s',{keyPath:'at'})};
  q.onerror=function(){res(false)};q.onsuccess=function(){var db=q.result,t=db.transaction('s','readwrite'),st=t.objectStore('s');
   st.put({at:Date.now(),why:why,ns:NS,account:S.loginId||null,data:b});
   var all=st.getAllKeys();all.onsuccess=function(){var ks=all.result.sort();while(ks.length>10)st.delete(ks.shift())};
   t.oncomplete=function(){db.close();res(true)};t.onerror=t.onabort=function(){db.close();res(false)}}}catch(e){res(false)}})}
function notBusy(){return new Promise(function(ok){(function wait(){if(w.__lab&&w.__lab.busy)setTimeout(wait,1000);else ok()})()})}
/* 서버 저장(bundle, null 이면 비움 = 새로 시작)을 이 기기에 넣고 새로 고침 */
function applyAndReload(bundle,mark,why){S.reloading=true;
 return notBusy().then(function(){return withLock(function(){return idbDump().then(function(idb){var cur={format:FORMAT,ls:lsDump(),idb:idb};
  return stash(cur,why).then(function(ok){if(!ok&&!isEmpty(cur))throw new Error('stash');
   var b=bundle||{ls:{},idb:{}};
   return idbWrite(b.idb||{}).then(function(){nsKeys().forEach(function(k){ls.removeItem(k)});Object.keys(b.ls||{}).forEach(function(k){ls.setItem(NS+k,b.ls[k])});
    mark.hash=hashOf(b);mark.lsHash=hashOf({ls:b.ls||{},idb:{}});writeMark(mark);freeze()})})})})})
 .then(function(){location.reload();return true},function(e){S.reloading=false;alertBox(String(e&&e.message)==='stash'?'이 기기의 진행을 보관하지 못해서 바꾸지 않았어요. 저장 공간을 확인해 주세요.':'저장을 넣는 데 실패했어요. 다시 해 주세요.');return false})}

/* ---- 5. 화면 ---- */
var CSS='#bpacc{position:fixed;inset:0;z-index:2147483000;background:rgba(20,16,36,.78);display:flex;align-items:center;justify-content:center;padding:16px;font:17px/1.5 system-ui,sans-serif;color:#2b2440}'+
'#bpacc .bx{background:#f6f1ff;border:3px solid #2b2440;border-radius:18px;box-shadow:0 8px 0 #2b2440;width:min(420px,100%);max-height:100%;overflow:auto;padding:20px;box-sizing:border-box}'+
'#bpacc h2{margin:0 0 6px;font-size:24px}#bpacc p{margin:6px 0}'+
'#bpacc .tabs{display:flex;gap:8px;margin:12px 0}#bpacc .tabs button{flex:1}#bpacc .tabs button[aria-selected=true]{background:#ffcf4a}'+
'#bpacc label{display:block;margin:10px 0 4px;font-weight:700}#bpacc input{width:100%;box-sizing:border-box;font:inherit;padding:10px 12px;border:3px solid #2b2440;border-radius:12px;background:#fff}'+
'#bpacc button{font:inherit;font-weight:700;font-size:17px;padding:10px 14px;border:3px solid #2b2440;border-radius:14px;background:#fff;color:#2b2440;cursor:pointer;box-shadow:none;transform:none;min-height:0}'+
'#bpacc .go{width:100%;margin-top:16px;background:#6a4cff;color:#fff}#bpacc .alt{display:block;width:100%;margin-top:12px;background:none;border:0;box-shadow:none;text-decoration:underline;font-size:15px;font-weight:400}'+
'#bpacc .err{color:#c0262d;font-weight:700;min-height:1.5em;margin-top:8px}#bpacc .ages{display:flex;gap:6px}#bpacc .ages button{flex:1;padding:8px 0}#bpacc .ages button[aria-pressed=true]{background:#6a4cff;color:#fff}'+
'#bpacc .row{display:flex;gap:8px;margin-top:14px}#bpacc .row button{flex:1}#bpacc .hint{font-size:14px;color:#6d6380}'+
'#bpchip{position:fixed;left:10px;top:74px;z-index:2147482000;font:13px/1.2 system-ui,sans-serif;background:rgba(20,16,36,.82);color:#fff;border:0;border-radius:999px;padding:6px 11px;cursor:pointer;box-shadow:none;min-height:0;max-width:60vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'#bpchip .t{margin-left:5px}#bpchip[data-s=error],#bpchip[data-s=conflict]{background:#c0262d}#bpchip[data-s=saving]{background:#1d6fef}'+
'@media (max-width:700px){#bpchip{top:auto;left:auto;right:8px;bottom:96px;padding:8px 10px;font-size:16px}#bpchip .t{display:none}}';
function el(tag,attrs,kids){var e=document.createElement(tag);if(attrs)Object.keys(attrs).forEach(function(k){if(k==='text')e.textContent=attrs[k];else if(k.slice(0,2)==='on')e.addEventListener(k.slice(2),attrs[k]);else e.setAttribute(k,attrs[k])});(kids||[]).forEach(function(c){if(c)e.appendChild(c)});return e}
function ready(fn){if(document.body)fn();else document.addEventListener('DOMContentLoaded',fn,{once:true})}
function style(){if(!document.getElementById('bpaccss')){var s=el('style',{id:'bpaccss'});s.textContent=CSS;document.head.appendChild(s)}}
function closeBox(){var o=document.getElementById('bpacc');if(o)o.remove()}
function box(kids){closeBox();style();var o=el('div',{id:'bpacc',role:'dialog','aria-modal':'true'},[el('div',{'class':'bx'},kids)]);document.body.appendChild(o);var f=o.querySelector('input,button');if(f)f.focus();return o}
function alertBox(text){ready(function(){box([el('h2',{text:'알림'}),el('p',{text:text}),el('button',{'class':'go',text:'확인',onclick:closeBox})])})}
function choose(title,text,a,b){return new Promise(function(res){ready(function(){box([el('h2',{text:title}),el('p',{text:text}),el('div',{'class':'row'},[el('button',{text:a,'data-k':'a',onclick:function(){closeBox();res('a')}}),el('button',{text:b,'data-k':'b',onclick:function(){closeBox();res('b')}})])])})})}
var CHIP={idle:'',saved:'저장됨',saving:'저장 중…',dirty:'저장 대기',offline:'연결 안 됨 · 나중에 저장',error:'저장 실패',conflict:'다른 기기 저장 있음'};
function chip(){ready(function(){style();var c=document.getElementById('bpchip');if(!c){c=el('button',{id:'bpchip',type:'button',onclick:menu},[el('span',{'class':'i',text:'👤'}),el('span',{'class':'t'})]);document.body.appendChild(c)}
 var t=c.querySelector('.t');
 if(S.mode==='account'){t.textContent=S.loginId+(CHIP[S.sync]?' · '+CHIP[S.sync]:'');c.setAttribute('data-s',S.sync);c.setAttribute('aria-label','계정 '+t.textContent)}
 else if(S.mode==='local'){t.textContent='이 기기에만 저장 중 · 로그인';c.setAttribute('data-s','local');c.setAttribute('aria-label',t.textContent)}
 else c.remove()})}
function menu(){if(S.mode==='local')return loginBox();
 box([el('h2',{text:'👤 '+S.loginId}),el('p',{'class':'hint',text:'진행은 계정에 자동으로 저장돼요. (저장 번호 '+S.revision+')'}),
  el('div',{'class':'row'},[el('button',{text:'지금 저장',onclick:function(){closeBox();syncNow()}}),el('button',{text:'로그아웃',onclick:function(){closeBox();logout()}})]),
  el('button',{'class':'alt',text:'닫기',onclick:closeBox})])}

function loginBox(prefill,note){ready(function(){var tab='login',age=8;var err=el('div',{'class':'err',role:'alert'});
 var id=el('input',{id:'bpacc-id',autocomplete:'username',autocapitalize:'none',spellcheck:'false',maxlength:'20'});if(prefill)id.value=prefill;
 var pw=el('input',{id:'bpacc-pw',type:'password',autocomplete:'current-password',maxlength:'128'});
 var pw2=el('input',{id:'bpacc-pw2',type:'password',autocomplete:'new-password',maxlength:'128'});
 var ages=el('div',{'class':'ages'},[6,7,8,9,10].map(function(n){return el('button',{type:'button','data-age':String(n),'aria-pressed':String(n===age),text:n+'살',onclick:function(){age=n;[].forEach.call(ages.children,function(b){b.setAttribute('aria-pressed',String(+b.getAttribute('data-age')===n))})}})}));
 var signupOnly=el('div',{hidden:''},[el('label',{'for':'bpacc-pw2',text:'비밀번호 한 번 더'}),pw2,el('label',{text:'나이 (알맞은 난이도를 고르는 데만 써요)'}),ages]);
 var go=el('button',{'class':'go',id:'bpacc-go',type:'submit',text:'들어가기'});
 var tl=el('button',{type:'button',role:'tab','aria-selected':'true',text:'로그인',onclick:function(){setTab('login')}});
 var tsu=el('button',{type:'button',role:'tab','aria-selected':'false',id:'bpacc-tab-signup',text:'처음이에요',onclick:function(){setTab('signup')}});
 function setTab(t){tab=t;tl.setAttribute('aria-selected',String(t==='login'));tsu.setAttribute('aria-selected',String(t==='signup'));signupOnly.hidden=t==='login';go.textContent=t==='login'?'들어가기':'계정 만들기';pw.setAttribute('autocomplete',t==='login'?'current-password':'new-password');err.textContent=''}
 var form=el('form',{novalidate:'',onsubmit:function(ev){ev.preventDefault();submit()}},[
  el('label',{'for':'bpacc-id',text:'아이디'}),id,el('p',{'class':'hint',text:'영어·숫자 4~20자'}),
  el('label',{'for':'bpacc-pw',text:'비밀번호'}),pw,signupOnly,err,go]);
 box([el('h2',{text:'두뇌 RPG'}),el('p',{text:note||'내 계정으로 들어가면 어느 기기에서든 이어서 할 수 있어요.'}),el('div',{'class':'tabs',role:'tablist'},[tl,tsu]),form,
  el('button',{'class':'alt',id:'bpacc-local',type:'button',text:'로그인 없이 이 기기에서만 하기',onclick:function(){S.mode='local';writeMark(markOf({mode:'local'}));closeBox();chip()}})]);
 var busy=false;
 function submit(){if(busy)return;err.textContent='';var L=id.value.trim(),P=pw.value;
  if(!/^[A-Za-z0-9_-]{4,20}$/.test(L)){err.textContent='아이디는 영어·숫자 4~20자로 써 주세요.';return}
  if(!P){err.textContent='비밀번호를 써 주세요.';return}
  if(tab==='signup'){if(P.length<(CFG.minPassword||8)){err.textContent='비밀번호는 '+(CFG.minPassword||8)+'자 이상이어야 해요.';return}if(P!==pw2.value){err.textContent='두 비밀번호가 달라요.';return}}
  busy=true;go.disabled=true;
  var p=tab==='signup'?call('POST','/auth/player/register',{loginId:L,password:P,learningAge:age}).then(function(r){if(r.status!==201)throw r;return login(L,P)}):login(L,P);
  p.then(function(){closeBox();return afterLogin()},function(r){err.textContent=msgOf(r||{});busy=false;go.disabled=false})}
})}
function login(L,P){return call('POST','/auth/login',{accountType:'PLAYER',identifier:L,password:P,client:'web'}).then(function(r){if(r.status!==200)throw r;return me()})}
function me(){return call('GET','/auth/me').then(function(r){if(r.status!==200)throw r;var a=r.j.data.account;if(a.accountType!=='PLAYER')throw {status:403,j:{error:{message:'플레이어 계정으로 들어가 주세요.'}}};return a})}

/* ---- 6. 로그인 뒤: 서버 저장과 이 기기 진행 맞추기 ---- */
function afterLogin(){return me().then(function(a){var prev=readMark()||{};var same=prev.accountId===a.id;
 S.accountId=a.id;S.loginId=a.loginId;S.mode='account';
 return Promise.all([call('GET','/players/me/save'),snapshot()]).then(function(x){var r=x[0],local=x[1];if(r.status!==200)throw r;var sv=r.j.data,lh=hashOf(local),hasLocal=!isEmpty(local);
  // 다른 계정에 맞춰져 있던 진행은 그 계정 몫(로그아웃 때 비움). 'fresh'(빈 기기)·'out'(로그아웃 뒤)에 생긴 것은 게임 기본 저장
  var dirty=same?(lh!==prev.hash&&!bootClean):(prev.mode==='local'||!prev.mode)&&hasLocal;
  var am=function(rev){return markOf({mode:'account',revision:rev})};
  if(sv.revision===0){
   S.revision=0;
   if(dirty&&!same)return choose('이 기기의 진행','이 기기에서 하던 진행을 이 계정으로 가져올까요?','가져오기','새로 시작').then(function(k){
     if(k==='a'){writeMark(markOf({hash:'force'}));return upload(true)}
     return applyAndReload(null,am(0),'new-start')});
   writeMark(markOf({hash:'force'}));chip();return upload(true)} // 새 계정(또는 서버에 저장이 없어짐) → 이 기기 진행을 올림
  var sb=sv.save;
  if(hashOf(sb)===lh){S.revision=sv.revision;writeMark(markOf({hash:lh,lsHash:hashOf({ls:local.ls,idb:{}})}));S.sync='saved';chip();return start()}
  if(same&&prev.revision===sv.revision){S.revision=sv.revision;writeMark(markOf({hash:prev.hash}));S.sync='dirty';chip();return start()} // 이 기기만 앞서 있음 → 올림
  if(dirty)return conflictFlow(sv.revision,sv);
  return applyAndReload(sb,am(sv.revision),'server-load')})})
 .catch(function(r){if(r&&r.status===401){S.mode='out';loginBox(S.loginId,'로그인이 끝났어요. 다시 들어가 주세요.');return}S.sync='error';S.lastError=msgOf(r||{});chip()})}

/* 다른 기기 저장과 이 기기 진행이 다름: 사용자가 고른다 (어느 쪽을 골라도 다른 쪽은 서버 이력이나 이 기기 사본에 남는다) */
function conflictFlow(serverRev,sv){S.mode='account';S.sync='conflict';chip();
 return choose('저장이 두 개 있어요','다른 기기에서 저장한 진행과 이 기기의 진행이 달라요. 어느 것으로 할까요?','다른 기기 진행으로','이 기기 진행으로').then(function(k){
  if(k==='a'){var get=sv?Promise.resolve({status:200,j:{data:sv}}):call('GET','/players/me/save');
   return get.then(function(r){if(r.status!==200)throw r;var d=r.j.data;return applyAndReload(d.save,markOf({mode:'account',revision:d.revision}),'conflict-take-server')})}
  S.revision=serverRev;writeMark(markOf({hash:'force'}));return upload(true)})}

/* ---- 7. 자동 저장 (20초마다, 화면을 떠날 때) ---- */
var timer=null,inflight=null;
function start(){if(timer)return syncNow();timer=setInterval(function(){syncNow()},20000);
 document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')syncNow({keepalive:true})});
 w.addEventListener('pagehide',function(){syncNow({keepalive:true})});
 return syncNow()}
function upload(startAfter){return syncNow({force:true}).then(function(r){if(startAfter)start();return r})}
function syncNow(opt){opt=opt||{};if(S.mode!=='account'||S.reloading)return Promise.resolve({skipped:true});if(inflight)return inflight;
 inflight=snapshot().then(function(b){var h=hashOf(b),m=readMark()||{};
  if(!opt.force&&m.hash===h){if(S.sync!=='saved'&&S.sync!=='conflict'){S.sync='saved';chip()}return {same:true}}
  if(isEmpty(b)){if(S.sync==='idle'){S.sync='saved';chip()}return {empty:true}}
  var body={baseRevision:S.revision,clientId:S.clientId,save:b},size=JSON.stringify(body).length;
  S.sync='saving';chip();
  return call('PUT','/players/me/save',body,{keepalive:!!opt.keepalive&&size<20000}).then(function(r){
   if(r.status===200){S.revision=r.j.data.revision;writeMark(markOf({mode:'account',revision:S.revision,hash:h,lsHash:hashOf({ls:b.ls,idb:{}})}));S.sync='saved';S.lastError=null;chip();return r}
   if(r.status===409&&r.j.error&&r.j.error.code==='SAVE_CONFLICT'){S.sync='conflict';chip();if(!opt.keepalive)conflictFlow(r.j.error.details.revision);return r}
   if(r.status===401){S.sync='error';chip();loginBox(S.loginId,'로그인이 끝났어요. 다시 들어가면 이어서 저장해요.');return r}
   S.sync=r.offline?'offline':'error';S.lastError=msgOf(r);chip();return r})})
 .then(function(r){inflight=null;return r},function(e){inflight=null;S.sync='error';S.lastError=String(e&&e.message||e);chip();return {error:true}});
 return inflight}

function logout(){return syncNow({force:true}).then(function(r){var okSave=r&&(r.status===200||r.same||r.empty);
 var go=function(){return call('POST','/auth/logout',{}).then(function(){if(timer){clearInterval(timer);timer=null}S.mode='out';csrf=null;
   return applyAndReload(null,{clientId:S.clientId,mode:'out'},'logout')})};
 if(okSave)return go();
 return choose('저장하지 못했어요','진행을 서버에 올리지 못했어요. 그래도 로그아웃할까요? (이 기기 진행은 따로 보관해요)','로그아웃','취소').then(function(k){if(k==='a')return go()})})}
S.syncNow=syncNow;S.logout=logout;S.snapshot=snapshot;S.hashOf=hashOf;S.bootClean=bootClean;

/* ---- 8. 시작 ---- */
function boot(){var m=readMark();
 if(m&&m.mode==='local'){S.mode='local';chip();return}
 if(m&&m.mode==='account'){S.loginId=m.loginId;S.accountId=m.accountId;S.revision=m.revision||0;S.mode='account';S.sync='idle';chip();
  return me().then(function(a){if(a.id!==m.accountId)return afterLogin();
    return Promise.all([call('GET','/players/me/save'),snapshot()]).then(function(x){var r=x[0];if(r.status!==200)throw r;var sv=r.j.data,h=hashOf(x[1]);
    if(sv.revision===S.revision)return start();
    if(sv.revision===0){S.revision=0;writeMark(markOf({hash:'force'}));return upload(true)}
    if(sv.revision<S.revision)return conflictFlow(sv.revision,sv);
    if(h===m.hash||bootClean)return applyAndReload(sv.save,markOf({mode:'account',revision:sv.revision}),'server-newer');
    return conflictFlow(sv.revision,sv)})})
   .catch(function(r){if(r&&r.status===401){S.mode='out';chip();loginBox(m.loginId,'다시 들어가 주세요. 이 기기의 진행은 그대로 있어요.')}
     else{S.sync=r&&r.offline?'offline':'error';chip();if(!timer)timer=setInterval(function(){syncNow()},20000)}})}
 S.mode='out';loginBox()}
ready(boot);
})(window);
