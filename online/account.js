/* Brain Park v3 (proto/index.html) · 온라인 계정 (플레이어 로그인 + 계정별 서버 저장)
   - Brain Park 서버가 게임 화면을 함께 제공할 때만 켜진다: 서버가 첫 화면에 이 파일과 /online/config.js(window.BP_ONLINE)를
     게임 스크립트보다 먼저 끼워 넣는다. 게임 폴더의 파일은 하나도 바꾸지 않는다.
     주소에 ?acct= 가 있으면(시험용 계정 지정) 온라인은 꺼진다.
   - 게임은 이미 계정별 저장 공간을 쓴다 (v3-core.js: ACCT = ?acct= → localStorage 'bp-v3-acct' → 'trial').
     로그인하면 'bp-v3-acct' 를 'on-<계정 번호>' 로 정해 그 계정 전용 공간에서 게임이 돈다. 'trial' 진행은 그대로 남는다.
   - 계정에 올리는 범위: 'bp2lab-v3:<ACCT>:' 로 시작하는 키 전부 + 화면 상태('bp-v3-ui:v1:')·결투장('bp-arena-trial:v1:')·
     미니게임 안내('bp-trial-mgintro:v1:') 키 + IndexedDB 'brainpark-v3-<ACCT>' (meta·rec·quar).
     게임 규칙·저장 형식은 건드리지 않고 원문 그대로 올리고 받는다.
   - 읽기·쓰기는 게임의 저장 잠금(Web Locks '<이름 공간>brainpark-rpg2-save') 안에서 한다.
   - 서버 저장을 넣기 전에 지금 진행을 IndexedDB 'bponline-stash' 에 남긴다 (최근 10개).
   - 동시 수정: 서버 저장 번호(revision)로만 덮어쓴다. 다른 기기가 먼저 저장했으면 사용자가 고른다. */
(function(w){
'use strict';
var CFG=w.BP_ONLINE;
var ls=null;try{ls=w.localStorage}catch(e){}
var Q;try{Q=new URLSearchParams(location.search)}catch(e){Q=null}
if(!CFG||!ls||(Q&&Q.has('acct'))){w.BP_ACCOUNT={enabled:false};return}

var ACCT_KEY='bp-v3-acct',MARK='bponline-v3',FORMAT='bp3-v1',STORES=['meta','rec','quar'];
/* 게임 이름 공간 밖에 있는 계정별 키: 서버에는 x.* 이름으로 둔다 */
var EXTRA={'x.ui':'bp-v3-ui:v1:','x.arena':'bp-arena-trial:v1:','x.mgintro':'bp-trial-mgintro:v1:'};
function cleanAcct(a){return (String(a||'').replace(/[^\w-]/g,'').slice(0,40))||'trial'} /* v3-core.js 와 같은 규칙 */
function acctOf(id){return 'on-'+String(id).replace(/[^A-Za-z0-9]/g,'').slice(0,36)}
function nsOf(a){a=cleanAcct(a);var p='bp2lab-v3:'+a+':';return {acct:a,prefix:p,idb:'brainpark-v3-'+a,lock:p+'brainpark-rpg2-save'}}
function readMark(){try{return JSON.parse(ls.getItem(MARK)||'null')}catch(e){return null}}
function writeMark(m){try{ls.setItem(MARK,JSON.stringify(m))}catch(e){}}

/* ---- 0. 게임보다 먼저 (동기): 어느 계정 공간에서 게임을 돌릴지 정한다 ---- */
var mark0=readMark();
try{
 if(mark0&&mark0.mode==='account'&&mark0.acct){if(ls.getItem(ACCT_KEY)!==mark0.acct)ls.setItem(ACCT_KEY,mark0.acct)}
 else{var a0=ls.getItem(ACCT_KEY);if(a0&&a0.indexOf('on-')===0)ls.removeItem(ACCT_KEY)} /* 로그아웃 상태에서는 계정 공간을 열지 않는다 */
}catch(e){}
var CUR=nsOf(ls.getItem(ACCT_KEY));

function nsKeys(ns){var out=[];for(var i=0;i<ls.length;i++){var k=ls.key(i);if(k&&k.indexOf(ns.prefix)===0)out.push(k)}return out.sort()}
function extraKey(ns,name){return EXTRA[name]+ns.acct}
function lsDump(ns){var o={};nsKeys(ns).forEach(function(k){var v=ls.getItem(k);if(v!==null)o[k.slice(ns.prefix.length)]=v});
 Object.keys(EXTRA).forEach(function(n){var v=ls.getItem(extraKey(ns,n));if(v!==null)o[n]=v});return o}
function lsClear(ns){nsKeys(ns).forEach(function(k){ls.removeItem(k)});Object.keys(EXTRA).forEach(function(n){ls.removeItem(extraKey(ns,n))})}
function lsWrite(ns,o){Object.keys(o||{}).forEach(function(k){if(EXTRA[k])ls.setItem(extraKey(ns,k),o[k]);else if(k.slice(0,2)!=='x.')ls.setItem(ns.prefix+k,o[k])})}
function hashOf(b){b=b||{};var L=b.ls||{},I=b.idb||{};var s=JSON.stringify([Object.keys(L).sort().map(function(k){return [k,L[k]]}),STORES.map(function(x){return I[x]||[]})]);
 var h=0x811c9dc5;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return s.length+':'+h.toString(16)}
function lsHashOf(ns){return hashOf({ls:lsDump(ns),idb:{}})}
function isEmpty(b){return !b||(!Object.keys(b.ls||{}).length&&!STORES.some(function(s){return b.idb&&b.idb[s]&&b.idb[s].length}))}
/* 게임은 시작할 때마다 저장을 다시 쓴다(백업 시각·정산 연결). 그래서 '마지막 동기화 뒤 이 기기에서 진행이 바뀌었나'는 지금(게임 코드 전) 판단한다 */
var bootClean=false;try{bootClean=!!(mark0&&mark0.mode==='account'&&mark0.acct===CUR.acct&&mark0.lsHash&&mark0.lsHash===lsHashOf(CUR))}catch(e){}

/* ---- 1. 게임 저장 읽기·쓰기 (게임 저장 잠금 안) ---- */
function withLock(ns,fn){var L=navigator.locks;if(!L||!L.request)return Promise.resolve().then(fn);return L.request(ns.lock,{mode:'exclusive'},function(){return fn()})}
function rq(r){return new Promise(function(ok,no){r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)}})}
function dbExists(name){if(!indexedDB.databases)return Promise.resolve(null);return indexedDB.databases().then(function(l){return l.some(function(d){return d.name===name})},function(){return null})}
function openDb(name){return new Promise(function(ok,no){var r=indexedDB.open(name);r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)};
 r.onupgradeneeded=function(){/* 없던 DB: 게임 정산 모듈(game/rpg2/ledger.js open)과 같은 모양 */var db=r.result;
  if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'k'});
  if(!db.objectStoreNames.contains('rec')){var s=db.createObjectStore('rec',{keyPath:'id'});s.createIndex('seq','seq',{unique:true});s.createIndex('st','st')}
  if(!db.objectStoreNames.contains('quar'))db.createObjectStore('quar',{autoIncrement:true})}})}
function idbDump(ns){return dbExists(ns.idb).then(function(ex){if(ex===false)return {};
 return openDb(ns.idb).then(function(db){var have=STORES.filter(function(s){return db.objectStoreNames.contains(s)});if(!have.length){db.close();return {}}
  var t=db.transaction(have,'readonly'),out={};
  return Promise.all(have.map(function(s){var st=t.objectStore(s);return Promise.all([rq(st.getAllKeys()),rq(st.getAll())]).then(function(r){if(r[0].length)out[s]=r[0].map(function(k,i){return [k,r[1][i]]})})}))
   .then(function(){db.close();return out})})})}
function idbWrite(ns,idb){var empty=!STORES.some(function(s){return idb[s]&&idb[s].length});
 return dbExists(ns.idb).then(function(ex){if(empty&&ex===false)return;
  return openDb(ns.idb).then(function(db){var t=db.transaction(STORES,'readwrite');
   STORES.forEach(function(s){var st=t.objectStore(s);st.clear();(idb[s]||[]).forEach(function(p){if(st.keyPath)st.put(p[1]);else st.put(p[1],p[0])})});
   return new Promise(function(ok,no){t.oncomplete=function(){db.close();ok()};t.onerror=function(){db.close();no(t.error)};t.onabort=function(){db.close();no(t.error||new Error('abort'))}})})})}
function snapshot(ns){ns=ns||CUR;return withLock(ns,function(){return idbDump(ns).then(function(idb){return {format:FORMAT,ls:lsDump(ns),idb:idb}})})}
/* 넣은 뒤 새로 고침까지: 게임이 옛 화면 상태로 이 공간 키를 다시 쓰지 못하게 */
function freeze(ns){var P=w.Storage&&w.Storage.prototype;if(!P)return;var set=P.setItem,rm=P.removeItem;
 var mine=function(k){k=String(k);return k.indexOf(ns.prefix)===0||Object.keys(EXTRA).some(function(n){return k===extraKey(ns,n)})};
 P.setItem=function(k,v){if(this===ls&&mine(k))return;return set.call(this,k,v)};
 P.removeItem=function(k){if(this===ls&&mine(k))return;return rm.call(this,k)}}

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
var S={enabled:true,acct:CUR.acct,mode:'boot',loginId:null,accountId:null,revision:0,sync:'idle',lastError:null,clientId:null,reloading:false,bootClean:bootClean};
w.BP_ACCOUNT=S;
S.clientId=(mark0&&mark0.clientId)||('web-'+Math.random().toString(36).slice(2,12)+Date.now().toString(36));
function markOf(ns,o){return Object.assign({clientId:S.clientId,mode:'account',acct:ns.acct,loginId:S.loginId,accountId:S.accountId,revision:S.revision},o||{})}

/* ---- 4. 진행 보관 + 저장 넣기 ---- */
function stash(b,why,ns){if(isEmpty(b))return Promise.resolve(true);
 return new Promise(function(res){try{var q=indexedDB.open('bponline-stash',1);q.onupgradeneeded=function(){q.result.createObjectStore('s',{keyPath:'at'})};
  q.onerror=function(){res(false)};q.onsuccess=function(){var db=q.result,t=db.transaction('s','readwrite'),st=t.objectStore('s');
   st.put({at:Date.now(),why:why,acct:ns.acct,account:S.loginId||null,data:b});
   var all=st.getAllKeys();all.onsuccess=function(){var ks=all.result.sort();while(ks.length>10)st.delete(ks.shift())};
   t.oncomplete=function(){db.close();res(true)};t.onerror=t.onabort=function(){db.close();res(false)}}}catch(e){res(false)}})}
/* 연출 재생·명령 입력 중이면 기다린다 (전투 기록 자체는 저장에 남으므로 전투 중 저장도 안전) */
function busyNow(){try{if(w.CP&&typeof w.CP.busy==='function'&&w.CP.busy())return true;if(w.__cpBattle&&typeof w.__cpBattle.isLocked==='function'&&w.__cpBattle.isLocked())return true}catch(e){}return false}
function notBusy(){var n=0;return new Promise(function(ok){(function wait(){if(busyNow()&&n++<30)setTimeout(wait,500);else ok()})()})}
/* ns 공간에 bundle(null 이면 비움)을 넣고 새로 고침. 새로 고침 뒤 게임은 mark 가 가리키는 공간에서 다시 시작한다 */
function applyAndReload(ns,bundle,mark,why){S.reloading=true;
 return notBusy().then(function(){return withLock(ns,function(){return idbDump(ns).then(function(idb){var cur={format:FORMAT,ls:lsDump(ns),idb:idb};
  return stash(cur,why,ns).then(function(ok){if(!ok&&!isEmpty(cur))throw new Error('stash');
   var b=bundle||{ls:{},idb:{}};
   return idbWrite(ns,b.idb||{}).then(function(){lsClear(ns);lsWrite(ns,b.ls);
    if(mark.hash!=='force')mark.hash=hashOf({ls:lsDump(ns),idb:b.idb||{}});mark.lsHash=lsHashOf(ns);writeMark(mark);
    if(mark.mode==='account')ls.setItem(ACCT_KEY,mark.acct);else{var a=ls.getItem(ACCT_KEY);if(a&&a.indexOf('on-')===0)ls.removeItem(ACCT_KEY)}
    if(ns.acct===CUR.acct)freeze(ns)})})})})})
 .then(function(){location.reload();return true},function(e){S.reloading=false;alertBox(String(e&&e.message)==='stash'?'이 기기의 진행을 보관하지 못해서 바꾸지 않았어요. 저장 공간을 확인해 주세요.':'저장을 넣는 데 실패했어요. 다시 해 주세요.');return false})}
/* 저장 내용은 그대로 두고 다른 공간으로 새로 고침 */
function switchTo(mark){S.reloading=true;writeMark(mark);try{if(mark.mode==='account')ls.setItem(ACCT_KEY,mark.acct);else{var a=ls.getItem(ACCT_KEY);if(a&&a.indexOf('on-')===0)ls.removeItem(ACCT_KEY)}}catch(e){}
 location.reload();return Promise.resolve(true)}

/* ---- 5. 화면 ---- */
var CSS='#bpacc{position:fixed;inset:0;z-index:2147483000;background:rgba(20,16,36,.78);display:flex;align-items:center;justify-content:center;padding:16px;font:17px/1.5 system-ui,sans-serif;color:#2b2440}'+
'#bpacc .bx{background:#f6f1ff;border:3px solid #2b2440;border-radius:18px;box-shadow:0 8px 0 #2b2440;width:min(420px,100%);max-height:100%;overflow:auto;padding:20px;box-sizing:border-box;text-align:left}'+
'#bpacc h2{margin:0 0 6px;font-size:24px;color:#2b2440}#bpacc p{margin:6px 0}'+
'#bpacc .tabs{display:flex;gap:8px;margin:12px 0}#bpacc .tabs button{flex:1}#bpacc .tabs button[aria-selected=true]{background:#ffcf4a}'+
'#bpacc label{display:block;margin:10px 0 4px;font-weight:700}#bpacc input{width:100%;box-sizing:border-box;font:inherit;padding:10px 12px;border:3px solid #2b2440;border-radius:12px;background:#fff;color:#2b2440}'+
'#bpacc button{font:inherit;font-weight:700;font-size:17px;padding:10px 14px;border:3px solid #2b2440;border-radius:14px;background:#fff;color:#2b2440;cursor:pointer;box-shadow:none;transform:none;min-height:0;width:auto}'+
'#bpacc .go{width:100%;margin-top:16px;background:#6a4cff;color:#fff}#bpacc .alt{display:block;width:100%;margin-top:12px;background:none;border:0;box-shadow:none;text-decoration:underline;font-size:15px;font-weight:400}'+
'#bpacc .err{color:#c0262d;font-weight:700;min-height:1.5em;margin-top:8px}#bpacc .ages{display:flex;gap:6px}#bpacc .ages button{flex:1;padding:8px 0}#bpacc .ages button[aria-pressed=true]{background:#6a4cff;color:#fff}'+
'#bpacc .row{display:flex;gap:8px;margin-top:14px}#bpacc .row button{flex:1}#bpacc .hint{font-size:14px;color:#6d6380}'+
'#bpchip{position:fixed;right:calc(4px + env(safe-area-inset-right,0px));top:42%;z-index:2147482000;font:12px/1.2 system-ui,sans-serif;background:rgba(20,16,36,.55);color:#fff;border:0;border-radius:999px;width:30px;height:30px;padding:0;cursor:pointer;box-shadow:none;min-height:0;display:flex;align-items:center;justify-content:center;opacity:.75}'+
'#bpchip .i{font-size:15px}#bpchip .t{display:none}#bpchip::after{content:"";position:absolute;right:1px;bottom:1px;width:8px;height:8px;border-radius:50%;background:#3ccf6e;border:1px solid #fff}'+
'#bpchip[data-s=saving]::after,#bpchip[data-s=dirty]::after,#bpchip[data-s=idle]::after{background:#ffcf4a}#bpchip[data-s=error]::after,#bpchip[data-s=conflict]::after,#bpchip[data-s=expired]::after,#bpchip[data-s=offline]::after{background:#ff4d55}#bpchip[data-s=local]::after{background:#9a92ad}'+
'#bpchip:hover,#bpchip:focus-visible{opacity:1}';
function el(tag,attrs,kids){var e=document.createElement(tag);if(attrs)Object.keys(attrs).forEach(function(k){if(k==='text')e.textContent=attrs[k];else if(k.slice(0,2)==='on')e.addEventListener(k.slice(2),attrs[k]);else e.setAttribute(k,attrs[k])});(kids||[]).forEach(function(c){if(c)e.appendChild(c)});return e}
function ready(fn){if(document.body)fn();else document.addEventListener('DOMContentLoaded',fn,{once:true})}
function style(){if(!document.getElementById('bpaccss')){var s=el('style',{id:'bpaccss'});s.textContent=CSS;document.head.appendChild(s)}}
function closeBox(){var o=document.getElementById('bpacc');if(o)o.remove()}
function box(kids){closeBox();style();var o=el('div',{id:'bpacc',role:'dialog','aria-modal':'true'},[el('div',{'class':'bx'},kids)]);document.body.appendChild(o);var f=o.querySelector('input,button');if(f)f.focus();return o}
function alertBox(text){ready(function(){box([el('h2',{text:'알림'}),el('p',{text:text}),el('button',{'class':'go',text:'확인',onclick:closeBox})])})}
function choose(title,text,a,b){return new Promise(function(res){ready(function(){box([el('h2',{text:title}),el('p',{text:text}),el('div',{'class':'row'},[el('button',{text:a,'data-k':'a',onclick:function(){closeBox();res('a')}}),el('button',{text:b,'data-k':'b',onclick:function(){closeBox();res('b')}})])])})})}
var CHIP={idle:'',saved:'저장됨',saving:'저장 중…',dirty:'저장 대기',offline:'연결 안 됨 · 나중에 저장',error:'저장 실패',conflict:'다른 기기 저장 있음',expired:'다시 로그인 필요'};
function chip(){ready(function(){style();var c=document.getElementById('bpchip');if(!c){c=el('button',{id:'bpchip',type:'button',onclick:menu},[el('span',{'class':'i',text:'👤'}),el('span',{'class':'t'})]);document.body.appendChild(c)}
 var t=c.querySelector('.t');
 if(S.mode==='account'){t.textContent=S.loginId+(CHIP[S.sync]?' · '+CHIP[S.sync]:'');c.setAttribute('data-s',S.sync)}
 else if(S.mode==='local'){t.textContent='이 기기에만 저장 중 · 로그인';c.setAttribute('data-s','local')}
 else{c.remove();return}
 c.setAttribute('aria-label',t.textContent);c.title=t.textContent})}
function menu(){if(S.mode==='local')return loginBox();
 if(S.sync==='expired')return loginBox(S.loginId,'다시 들어가면 이어서 저장해요.');
 box([el('h2',{text:'👤 '+S.loginId}),el('p',{'class':'hint',text:'진행은 계정에 자동으로 저장돼요. (저장 번호 '+S.revision+')'}),
  el('div',{'class':'row'},[el('button',{text:'지금 저장',onclick:function(){closeBox();syncNow({force:false})}}),el('button',{text:'로그아웃',onclick:function(){closeBox();logout()}})]),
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
 box([el('h2',{text:'Brain Park'}),el('p',{text:note||'내 계정으로 들어가면 어느 기기에서든 이어서 할 수 있어요.'}),el('div',{'class':'tabs',role:'tablist'},[tl,tsu]),form,
  el('button',{'class':'alt',id:'bpacc-local',type:'button',text:'로그인 없이 이 기기에서만 하기',onclick:playLocal})]);
 var busy=false;
 function submit(){if(busy)return;err.textContent='';var L=id.value.trim(),P=pw.value;
  if(!/^[A-Za-z0-9_-]{4,20}$/.test(L)){err.textContent='아이디는 영어·숫자 4~20자로 써 주세요.';return}
  if(!P){err.textContent='비밀번호를 써 주세요.';return}
  if(tab==='signup'){if(P.length<(CFG.minPassword||8)){err.textContent='비밀번호는 '+(CFG.minPassword||8)+'자 이상이어야 해요.';return}if(P!==pw2.value){err.textContent='두 비밀번호가 달라요.';return}}
  busy=true;go.disabled=true;
  var p=tab==='signup'?call('POST','/auth/player/register',{loginId:L,password:P,learningAge:age}).then(function(r){if(r.status!==201)throw r;return login(L,P)}):login(L,P);
  p.then(function(){closeBox();return afterLogin()},function(r){err.textContent=msgOf(r||{});busy=false;go.disabled=false})}
})}
function playLocal(){closeBox();var m={clientId:S.clientId,mode:'local'};
 if(CUR.acct.indexOf('on-')===0)return switchTo(m); /* 계정 공간에서 돌고 있었다면 기기 공간(trial)으로 */
 S.mode='local';writeMark(m);chip();return Promise.resolve()}
function login(L,P){return call('POST','/auth/login',{accountType:'PLAYER',identifier:L,password:P,client:'web'}).then(function(r){if(r.status!==200)throw r;return me()})}
function me(){return call('GET','/auth/me').then(function(r){if(r.status!==200)throw r;var a=r.j.data.account;if(a.accountType!=='PLAYER')throw {status:403,j:{error:{message:'플레이어 계정으로 들어가 주세요.'}}};return a})}

/* ---- 6. 서버 저장과 이 기기 진행 맞추기 ---- */
function getSave(){return call('GET','/players/me/save').then(function(r){if(r.status!==200)throw r;return r.j.data})}
/* 로그인 직후 */
function afterLogin(){return me().then(function(a){S.accountId=a.id;S.loginId=a.loginId;var T=nsOf(acctOf(a.id)),prev=readMark()||{};
 if(prev.mode==='account'&&prev.accountId===a.id&&T.acct===CUR.acct){S.mode='account';S.revision=prev.revision||0;return reconcile(prev)} /* 같은 계정 재로그인: 지금 공간 그대로 */
 return Promise.all([getSave(),snapshot(T)]).then(function(x){var sv=x[0],local=x[1],lh=hashOf(local);
  if(sv.revision>0){
   if(isEmpty(local)||hashOf(sv.save)===lh)return applyAndReload(T,sv.save,markOf(T,{revision:sv.revision}),'login');
   return choose('저장이 두 개 있어요','서버에 저장된 진행과 이 기기에 남아 있던 이 계정 진행이 달라요. 어느 것으로 할까요?','서버 진행으로','이 기기 진행으로').then(function(k){
    if(k==='a')return applyAndReload(T,sv.save,markOf(T,{revision:sv.revision}),'login-take-server');
    return switchTo(markOf(T,{revision:sv.revision,hash:'force'}))})}
  if(!isEmpty(local))return switchTo(markOf(T,{revision:0,hash:'force'}));
  /* 새 계정: 로그인 전에 이 기기(trial)에서 하던 진행이 있으면 가져올지 묻는다. 가져와도 trial 진행은 그대로 남는다 */
  var D=nsOf('trial');
  return snapshot(D).then(function(tb){if(isEmpty(tb)||!tb.ls['brainpark-rpg2-v1'])return switchTo(markOf(T,{revision:0}));
   return choose('이 기기의 진행','로그인 전에 이 기기에서 하던 진행을 이 계정으로 가져올까요?','가져오기','새로 시작').then(function(k){
    if(k==='a')return applyAndReload(T,tb,markOf(T,{revision:0,hash:'force'}),'import-trial');
    return switchTo(markOf(T,{revision:0}))})})})})
 .catch(fail)}
/* 이 공간(CUR)이 계정 공간일 때: 서버 저장 번호와 마지막으로 맞춘 번호를 비교한다 */
/* 게임이 시작하며 다시 쓴 것(백업 시각·정산 연결)은 진행 변경이 아니다: 깨끗하게 시작했고 아직 손대지 않았으면 지금 상태를 기준으로 삼는다.
   (그러지 않으면 기기를 열기만 해도 저장 번호가 올라가 다른 기기에 충돌 질문이 뜬다) */
var acted=false;['pointerdown','keydown','touchstart'].forEach(function(t){w.addEventListener(t,function(){acted=true},{capture:true,passive:true})});
function rebase(b){var m=readMark()||{};if(m.hash==='force'||acted)return;writeMark(markOf(CUR,{hash:hashOf(b),lsHash:hashOf({ls:b.ls,idb:{}})}))}
function rebaseLater(){setTimeout(function(){if(!acted&&!S.reloading)snapshot(CUR).then(rebase)},2500)}
function reconcile(m){return Promise.all([getSave(),snapshot(CUR)]).then(function(x){var sv=x[0],local=x[1],h=hashOf(local);
 if(sv.revision===S.revision){if(bootClean){rebase(local);rebaseLater()}return start()}
 if(sv.revision===0){S.revision=0;writeMark(markOf(CUR,{hash:'force'}));return start()} /* 서버에 저장이 없어짐 → 이 기기 진행을 올림 */
 if(sv.revision>S.revision){
  if(hashOf(sv.save)===h){S.revision=sv.revision;writeMark(markOf(CUR,{hash:h,lsHash:lsHashOf(CUR)}));return start()}
  if(h===m.hash||bootClean||isEmpty(local))return applyAndReload(CUR,sv.save,markOf(CUR,{revision:sv.revision}),'server-newer');}
 return conflictFlow(sv)})
 .catch(fail)}
function fail(r){if(r&&r.status===401){S.sync='expired';chip();loginBox(S.loginId,'로그인이 끝났어요. 다시 들어가 주세요. 이 기기의 진행은 그대로 있어요.');return}
 S.sync=r&&r.offline?'offline':'error';S.lastError=msgOf(r||{});chip();if(S.mode==='account'&&!timer)timer=setInterval(function(){syncNow()},20000)}

/* 다른 기기 저장과 이 기기 진행이 다름: 사용자가 고른다 (고르지 않은 쪽도 서버 이력이나 이 기기 보관본에 남는다) */
function conflictFlow(sv){S.sync='conflict';chip();
 return choose('저장이 두 개 있어요','다른 기기에서 저장한 진행과 이 기기의 진행이 달라요. 어느 것으로 할까요?','다른 기기 진행으로','이 기기 진행으로').then(function(k){
  var get=sv&&sv.save?Promise.resolve(sv):getSave();
  return get.then(function(d){
   if(k==='a')return applyAndReload(CUR,d.save,markOf(CUR,{revision:d.revision}),'conflict-take-server');
   S.revision=d.revision;writeMark(markOf(CUR,{hash:'force'}));return syncNow({force:true}).then(function(){start()})})}).catch(fail)}

/* ---- 7. 자동 저장 (20초마다, 화면을 떠날 때) ---- */
var timer=null,inflight=null,started=false;
function start(){if(!started){started=true;if(!timer)timer=setInterval(function(){syncNow()},20000);
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')syncNow({keepalive:true})});
  w.addEventListener('pagehide',function(){syncNow({keepalive:true})})}
 return syncNow()}
function syncNow(opt){opt=opt||{};if(S.mode!=='account'||S.reloading||S.sync==='expired')return Promise.resolve({skipped:true});if(inflight)return inflight;
 inflight=snapshot(CUR).then(function(b){var h=hashOf(b),m=readMark()||{};
  if(!opt.force&&m.hash===h){if(S.sync!=='saved'&&S.sync!=='conflict'){S.sync='saved';chip()}return {same:true}}
  if(isEmpty(b)){if(S.sync!=='saved'){S.sync='saved';chip()}return {empty:true}}
  var body={baseRevision:S.revision,clientId:S.clientId,save:b},size=JSON.stringify(body).length;
  S.sync='saving';chip();
  return call('PUT','/players/me/save',body,{keepalive:!!opt.keepalive&&size<60000}).then(function(r){
   if(r.status===200){S.revision=r.j.data.revision;writeMark(markOf(CUR,{revision:S.revision,hash:h,lsHash:hashOf({ls:b.ls,idb:{}})}));S.sync='saved';S.lastError=null;chip();return r}
   if(r.status===409&&r.j.error&&r.j.error.code==='SAVE_CONFLICT'){S.sync='conflict';chip();if(!opt.keepalive)conflictFlow(null);return r}
   if(r.status===401){fail(r);return r}
   S.sync=r.offline?'offline':'error';S.lastError=msgOf(r);chip();return r})})
 .then(function(r){inflight=null;return r},function(e){inflight=null;S.sync='error';S.lastError=String(e&&e.message||e);chip();return {error:true}});
 return inflight}

/* 로그아웃: 올린 뒤 이 기기의 계정 공간을 비우고(보관본은 남김) 기기 공간(trial)으로 */
function logout(){return syncNow({force:true}).then(function(r){var okSave=r&&(r.status===200||r.same||r.empty);
 var go=function(){return call('POST','/auth/logout',{}).then(function(){if(timer){clearInterval(timer);timer=null}S.mode='out';csrf=null;
   return applyAndReload(CUR,null,{clientId:S.clientId,mode:'out'},'logout')})};
 if(okSave)return go();
 return choose('저장하지 못했어요','진행을 서버에 올리지 못했어요. 그래도 로그아웃할까요? (이 기기 진행은 따로 보관해요)','로그아웃','취소').then(function(k){if(k==='a')return go()})})}
S.syncNow=syncNow;S.logout=logout;S.snapshot=snapshot;S.hashOf=hashOf;

/* ---- 8. 시작 ---- */
function boot(){var m=mark0;
 if(m&&m.mode==='local'){S.mode='local';chip();return}
 if(m&&m.mode==='account'&&m.acct===CUR.acct){S.loginId=m.loginId;S.accountId=m.accountId;S.revision=m.revision||0;S.mode='account';S.sync='idle';chip();
  return me().then(function(a){if(a.id!==m.accountId)return afterLogin();return reconcile(m)},fail)}
 S.mode='out';loginBox()}
ready(boot);
})(window);
