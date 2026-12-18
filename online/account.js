/* 두뇌 놀이터 · 온라인 계정 (플레이어 로그인 + 계정별 저장)
   - 온라인은 Brain Park 서버가 게임을 함께 제공할 때만 켜진다 (online/config.js → window.BP_ONLINE). 꺼져 있으면 아무것도 하지 않는다.
   - 게임 규칙·저장 형식은 건드리지 않는다. 게임은 지금처럼 이 기기 저장소(localStorage)에서 동작하고,
     이 파일이 게임 저장 키(brainpark-*) 묶음을 계정에 올리고 받는다. 시험 화면(lab) 키는 다루지 않는다.
   - 서버 저장을 이 기기에 넣을 때는 게임 코드가 돌기 전에 넣는다: 받은 내용을 sessionStorage 에 두고 새로 고침 →
     이 파일이 다음 시작 때 (게임 스크립트보다 먼저, 동기로) 저장소에 쓴다. 실행 중인 게임이 옛 내용을 다시 쓰는 일을 막는다.
   - 이 기기의 진행을 서버 저장으로 바꾸기 전에는 항상 IndexedDB 'bponline-stash' 에 사본을 남긴다 (지우지 않음, 최근 10개).
   - 동시 수정: 서버 저장 번호(revision)를 기억했다가 그 번호로만 덮어쓴다. 다른 기기가 먼저 저장했으면 사용자가 고른다.
   index.html <head> 에서 게임 스크립트보다 먼저 불러야 한다. */
(function(w){
'use strict';
var CFG=w.BP_ONLINE;
var MARK='bponline:v1',APPLY='bponline-apply';
var KEY_RE=/^brainpark-(?!.*lab)[a-z0-9][a-z0-9-]{0,59}$/;
var ls=null,ss=null;try{ls=w.localStorage;ss=w.sessionStorage}catch(e){}

function gameKeys(){var out=[];if(!ls)return out;for(var i=0;i<ls.length;i++){var k=ls.key(i);if(k&&KEY_RE.test(k))out.push(k)}return out.sort()}
function snapshot(){var o={};gameKeys().forEach(function(k){var v=ls.getItem(k);if(v!==null)o[k]=v});return o}
function hashOf(o){var s=JSON.stringify(Object.keys(o).sort().map(function(k){return [k,o[k]]}));var h=0x811c9dc5;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16)+':'+s.length}
function readMark(){try{return JSON.parse(ls.getItem(MARK)||'null')}catch(e){return null}}
function writeMark(m){try{ls.setItem(MARK,JSON.stringify(m))}catch(e){}}

/* ---- 1. 시작 직후(동기): 새로 고침 전에 맡겨 둔 저장 적용 ---- */
var applied=null;
if(CFG&&ls&&ss){try{var raw=ss.getItem(APPLY);if(raw){ss.removeItem(APPLY);var A=JSON.parse(raw);
  gameKeys().forEach(function(k){ls.removeItem(k)});
  if(A.keys)Object.keys(A.keys).forEach(function(k){if(KEY_RE.test(k))ls.setItem(k,A.keys[k])});
  if(A.mark){A.mark.hash=hashOf(snapshot());writeMark(A.mark)}
  applied=A}}catch(e){applied={error:String(e&&e.message||e)}}}
if(!CFG||!ls){w.BP_ACCOUNT={enabled:false};return}
/* 이 기기 첫 시작: 게임이 기본 저장을 만들기 전에 '빈 기기'로 표시 → 로그인 때 그 기본 저장을 '가져올 진행'으로 오해하지 않음 */
try{if(!ls.getItem(MARK)&&!gameKeys().length)writeMark({mode:'fresh'})}catch(e){}

/* ---- 2. 서버 요청 ---- */
var API=CFG.api||'/api/v1',csrf=null;
function call(method,path,body,opt){opt=opt||{};var h={'accept':'application/json'};if(body!==undefined)h['content-type']='application/json';if(csrf&&method!=='GET')h['x-csrf-token']=csrf;
 return fetch(API+path,{method:method,credentials:'same-origin',cache:'no-store',headers:h,body:body===undefined?undefined:JSON.stringify(body),keepalive:!!opt.keepalive})
  .then(function(r){return r.json().catch(function(){return null}).then(function(j){if(j&&j.data&&j.data.csrfToken)csrf=j.data.csrfToken;return {status:r.status,j:j||{}}})},
        function(){return {status:0,j:{},offline:true}})}
var MSG={INVALID_CREDENTIALS:'아이디나 비밀번호가 맞지 않아요.',CONFLICT:'이미 있는 아이디예요. 다른 아이디를 골라 주세요.',RATE_LIMITED:'너무 많이 시도했어요. 잠시 뒤에 다시 해 주세요.',
 VALIDATION_FAILED:'입력한 내용을 다시 확인해 주세요.',CONSENT_REQUIRED:'보호자 확인이 필요한 계정이에요.',UNAUTHENTICATED:'다시 로그인해 주세요.'};
function msgOf(r){if(r.offline)return '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.';var e=r.j&&r.j.error||{};if(e.code==='PASSWORD_POLICY')return e.message||'더 어려운 비밀번호를 써 주세요.';return MSG[e.code]||e.message||'잠시 뒤에 다시 해 주세요.'}

/* ---- 3. 이 기기 진행 보관 (IndexedDB) ---- */
function stash(why){var data=snapshot();if(!Object.keys(data).length)return Promise.resolve(true);
 return new Promise(function(res){try{var q=indexedDB.open('bponline-stash',1);q.onupgradeneeded=function(){q.result.createObjectStore('s',{keyPath:'at'})};
  q.onerror=function(){res(false)};q.onsuccess=function(){var db=q.result,t=db.transaction('s','readwrite'),st=t.objectStore('s'),m=readMark()||{};
   st.put({at:Date.now(),why:why,account:m.loginId||null,data:data});
   var all=st.getAllKeys();all.onsuccess=function(){var ks=all.result.sort();while(ks.length>10)st.delete(ks.shift())};
   t.oncomplete=function(){db.close();res(true)};t.onerror=t.onabort=function(){db.close();res(false)}}}catch(e){res(false)}})}
/* 서버 내용을 다음 시작 때 넣도록 맡기고 새로 고침 (keys:null 이면 게임 저장을 비움 = 새로 시작) */
function applyAndReload(keys,mark,why){return stash(why).then(function(ok){if(!ok&&Object.keys(snapshot()).length){alertBox('이 기기의 진행을 보관하지 못해서 바꾸지 않았어요. 저장 공간을 확인해 주세요.');return false}
 try{ss.setItem(APPLY,JSON.stringify({keys:keys||{},mark:mark,why:why}))}catch(e){alertBox('저장을 받는 데 실패했어요 (저장 공간 부족).');return false}
 S.reloading=true;location.reload();return true})}

/* ---- 4. 상태 ---- */
var S={enabled:true,mode:'boot',loginId:null,accountId:null,revision:0,sync:'idle',lastError:null,applied:applied,clientId:null,reloading:false};
w.BP_ACCOUNT=S;
(function(){var m=readMark();S.clientId=(m&&m.clientId)||('web-'+Math.random().toString(36).slice(2,12)+Date.now().toString(36))})();
function mark(extra){var m=Object.assign({clientId:S.clientId,mode:S.mode,loginId:S.loginId,accountId:S.accountId,revision:S.revision,hash:hashOf(snapshot())},extra||{});writeMark(m);return m}

/* ---- 5. 화면 ---- */
var CSS='#bpacc{position:fixed;inset:0;z-index:2147483000;background:rgba(43,33,64,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:17px/1.5 "Gowun Dodum",system-ui,sans-serif;color:#2b2140}'+
'#bpacc .bx{background:#fff4d9;border:4px solid #2b2140;border-radius:20px;box-shadow:0 8px 0 #2b2140;width:min(420px,100%);max-height:100%;overflow:auto;padding:20px}'+
'#bpacc h2{font-family:Jua,system-ui,sans-serif;margin:0 0 6px;font-size:26px}#bpacc p{margin:6px 0}'+
'#bpacc .tabs{display:flex;gap:8px;margin:12px 0}#bpacc .tabs button{flex:1}#bpacc .tabs button[aria-selected=true]{background:#ffcf4a}'+
'#bpacc label{display:block;margin:10px 0 4px;font-weight:700}#bpacc input,#bpacc select{width:100%;font:inherit;padding:10px 12px;border:3px solid #2b2140;border-radius:12px;background:#fff}'+
'#bpacc button{font:inherit;font-family:Jua,system-ui,sans-serif;font-size:18px;padding:10px 14px;border:3px solid #2b2140;border-radius:14px;background:#fff;color:#2b2140;cursor:pointer}'+
'#bpacc .go{width:100%;margin-top:16px;background:#16a463;color:#fff}#bpacc .alt{display:block;width:100%;margin-top:12px;background:none;border:0;text-decoration:underline;font-size:15px;font-family:inherit}'+
'#bpacc .err{color:#c0262d;font-weight:700;min-height:1.5em;margin-top:8px}#bpacc .ages{display:flex;gap:6px}#bpacc .ages button{flex:1;padding:8px 0}#bpacc .ages button[aria-pressed=true]{background:#7b5cff;color:#fff}'+
'#bpacc .row{display:flex;gap:8px;margin-top:14px}#bpacc .row button{flex:1}#bpacc .hint{font-size:14px;color:#6d6380}'+
'#bpchip{position:fixed;left:8px;bottom:8px;z-index:2147482000;font:14px/1.2 "Gowun Dodum",system-ui,sans-serif;background:rgba(43,33,64,.86);color:#fff;border:0;border-radius:999px;padding:7px 12px;cursor:pointer;max-width:70vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'#bpchip[data-s=error],#bpchip[data-s=conflict]{background:#c0262d}#bpchip[data-s=saving]{background:#1d8fef}';
function el(tag,attrs,kids){var e=document.createElement(tag);if(attrs)Object.keys(attrs).forEach(function(k){if(k==='text')e.textContent=attrs[k];else if(k.slice(0,2)==='on')e.addEventListener(k.slice(2),attrs[k]);else e.setAttribute(k,attrs[k])});(kids||[]).forEach(function(c){if(c)e.appendChild(c)});return e}
function ready(fn){if(document.body)fn();else document.addEventListener('DOMContentLoaded',fn,{once:true})}
function style(){if(!document.getElementById('bpaccss')){var s=el('style',{id:'bpaccss'});s.textContent=CSS;document.head.appendChild(s)}}
function closeBox(){var o=document.getElementById('bpacc');if(o)o.remove()}
function box(kids){closeBox();style();var o=el('div',{id:'bpacc',role:'dialog','aria-modal':'true'},[el('div',{'class':'bx'},kids)]);document.body.appendChild(o);var f=o.querySelector('input,button');if(f)f.focus();return o}
function alertBox(text){ready(function(){box([el('h2',{text:'알림'}),el('p',{text:text}),el('button',{'class':'go',text:'확인',onclick:closeBox})])})}
function choose(title,text,a,b){return new Promise(function(res){ready(function(){box([el('h2',{text:title}),el('p',{text:text}),el('div',{'class':'row'},[el('button',{text:a,'data-k':'a',onclick:function(){closeBox();res('a')}}),el('button',{text:b,'data-k':'b',onclick:function(){closeBox();res('b')}})])])})})}

var CHIP={saved:'저장됨',saving:'저장 중…',dirty:'저장 대기',offline:'연결 안 됨 · 나중에 저장',error:'저장 실패',conflict:'다른 기기 저장 있음'};
function chip(){ready(function(){style();var c=document.getElementById('bpchip');if(!c){c=el('button',{id:'bpchip',type:'button',onclick:menu});document.body.appendChild(c)}
 if(S.mode==='account'){c.textContent='👤 '+S.loginId+' · '+(CHIP[S.sync]||'');c.setAttribute('data-s',S.sync)}
 else if(S.mode==='local'){c.textContent='이 기기에만 저장 중 · 로그인';c.setAttribute('data-s','local')}
 else {c.remove()}})}
function menu(){if(S.mode==='local')return loginBox();
 box([el('h2',{text:'👤 '+S.loginId}),el('p',{'class':'hint',text:'진행은 계정에 자동으로 저장돼요. (저장 번호 '+S.revision+')'}),
  el('div',{'class':'row'},[el('button',{text:'지금 저장',onclick:function(){closeBox();syncNow()}}),el('button',{text:'로그아웃',onclick:function(){closeBox();logout()}})]),
  el('button',{'class':'alt',text:'닫기',onclick:closeBox})])}

function loginBox(prefill,note){ready(function(){var tab='login',age=8;var err=el('div',{'class':'err',role:'alert'});
 var id=el('input',{id:'bpacc-id',autocomplete:'username',autocapitalize:'none',spellcheck:'false',maxlength:'20'});if(prefill)id.value=prefill;
 var pw=el('input',{id:'bpacc-pw',type:'password',autocomplete:'current-password',maxlength:'128'});
 var pw2=el('input',{id:'bpacc-pw2',type:'password',autocomplete:'new-password',maxlength:'128'});
 var ages=el('div',{'class':'ages'},[6,7,8,9,10].map(function(n){return el('button',{type:'button','data-age':String(n),'aria-pressed':String(n===age),text:n+'살',onclick:function(){age=n;[].forEach.call(ages.children,function(b){b.setAttribute('aria-pressed',String(+b.getAttribute('data-age')===n))})}})}));
 var signupOnly=el('div',{hidden:''},[el('label',{'for':'bpacc-pw2',text:'비밀번호 한 번 더'}),pw2,el('label',{text:'나이 (알맞은 단계를 고르는 데만 써요)'}),ages]);
 var go=el('button',{'class':'go',id:'bpacc-go',type:'submit',text:'들어가기'});
 var tl=el('button',{type:'button',role:'tab','aria-selected':'true',text:'로그인',onclick:function(){setTab('login')}});
 var tsu=el('button',{type:'button',role:'tab','aria-selected':'false',id:'bpacc-tab-signup',text:'처음이에요',onclick:function(){setTab('signup')}});
 function setTab(t){tab=t;tl.setAttribute('aria-selected',String(t==='login'));tsu.setAttribute('aria-selected',String(t==='signup'));signupOnly.hidden=t==='login';go.textContent=t==='login'?'들어가기':'계정 만들기';pw.setAttribute('autocomplete',t==='login'?'current-password':'new-password');err.textContent=''}
 var form=el('form',{novalidate:'',onsubmit:function(ev){ev.preventDefault();submit()}},[
  el('label',{'for':'bpacc-id',text:'아이디'}),id,el('p',{'class':'hint',text:'영어·숫자 4~20자'}),
  el('label',{'for':'bpacc-pw',text:'비밀번호'}),pw,signupOnly,err,go]);
 box([el('h2',{text:'두뇌 놀이터'}),el('p',{text:note||'내 계정으로 들어가면 어느 기기에서든 이어서 할 수 있어요.'}),el('div',{'class':'tabs',role:'tablist'},[tl,tsu]),form,
  el('button',{'class':'alt',id:'bpacc-local',type:'button',text:'로그인 없이 이 기기에서만 하기',onclick:function(){S.mode='local';mark();closeBox();chip()}})]);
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
function me(){return call('GET','/auth/me').then(function(r){if(r.status!==200)throw r;var a=r.j.data.account;if(a.accountType!=='PLAYER'){throw {status:403,j:{error:{message:'플레이어 계정으로 들어가 주세요.'}}}}return a})}

/* ---- 6. 로그인 뒤: 서버 저장과 이 기기 진행 맞추기 ---- */
function afterLogin(){return me().then(function(a){var prev=readMark()||{};var same=prev.accountId===a.id;
 S.accountId=a.id;S.loginId=a.loginId;
 return call('GET','/players/me/save').then(function(r){if(r.status!==200)throw r;var sv=r.j.data,local=snapshot(),localHash=hashOf(local),hasLocal=Object.keys(local).length>0;
  var localDirty=same?localHash!==prev.hash:(prev.mode==='local'||!prev.mode)&&hasLocal; // 다른 계정에 맞춰져 있던 진행은 그 계정 몫(로그아웃 때 비움)
  var markOf=function(rev){return {clientId:S.clientId,mode:'account',loginId:a.loginId,accountId:a.id,revision:rev}};
  if(sv.revision===0){
   if(same&&prev.revision>0){S.mode='account';S.revision=0;mark({hash:'force'});chip();return upload(true)} // 서버에 저장이 없어짐 → 이 기기 진행을 다시 올림
   if(hasLocal&&localDirty&&!same)return choose('이 기기의 진행','이 기기에서 하던 진행을 이 계정으로 가져올까요?','가져오기','새로 시작').then(function(k){
     if(k==='a'){S.mode='account';S.revision=0;mark();return upload(true)}
     return applyAndReload(null,markOf(0),'new-start')});
   S.mode='account';S.revision=0;mark();chip();return upload(true)}
  var serverHash=hashOf(sv.keys||{});
  if(serverHash===localHash){S.mode='account';S.revision=sv.revision;mark();S.sync='saved';chip();return start()}
  if(same&&prev.revision===sv.revision){S.mode='account';S.revision=sv.revision;mark({hash:prev.hash});S.sync='dirty';chip();return start()} // 이 기기만 앞서 있음 → 올림
  if(localDirty&&(same||prev.mode==='local'||!prev.mode))return conflictFlow(sv.revision,null,sv);
  return applyAndReload(sv.keys,markOf(sv.revision),'server-load')})})
 .catch(function(r){if(r&&r.status===401){S.mode='out';loginBox(S.loginId,'로그인이 끝났어요. 다시 들어가 주세요.');return}S.sync='error';S.lastError=msgOf(r||{});chip()})}

/* 다른 기기 저장과 이 기기 진행이 다름: 사용자가 고른다 (어느 쪽을 골라도 이 기기 진행은 사본으로 남긴다) */
function conflictFlow(serverRev,text,sv){S.mode='account';S.sync='conflict';chip();
 return choose('저장이 두 개 있어요',text||'다른 기기에서 저장한 진행과 이 기기의 진행이 달라요. 어느 것으로 할까요?','다른 기기 진행으로','이 기기 진행으로').then(function(k){
  if(k==='a'){var get=sv?Promise.resolve({status:200,j:{data:sv}}):call('GET','/players/me/save');
   return get.then(function(r){if(r.status!==200)throw r;var d=r.j.data;return applyAndReload(d.keys||{},{clientId:S.clientId,mode:'account',loginId:S.loginId,accountId:S.accountId,revision:d.revision},'conflict-take-server')})}
  S.revision=serverRev;mark({hash:'force'});return upload(true)})}

/* ---- 7. 자동 저장 (20초마다, 화면을 떠날 때) ---- */
var timer=null,inflight=null;
function start(){if(timer)return;timer=setInterval(function(){syncNow()},20000);
 document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')syncNow({keepalive:true})});
 w.addEventListener('pagehide',function(){syncNow({keepalive:true})});
 return syncNow()}
function upload(startAfter){return syncNow({force:true}).then(function(r){if(startAfter)start();return r})}
function syncNow(opt){opt=opt||{};if(S.mode!=='account'||S.reloading)return Promise.resolve({skipped:true});if(inflight)return inflight;
 var data=snapshot(),h=hashOf(data),m=readMark()||{};
 if(!opt.force&&m.hash===h){if(S.sync!=='saved'&&S.sync!=='conflict'){S.sync='saved';chip()}return Promise.resolve({same:true})}
 if(!Object.keys(data).length)return Promise.resolve({empty:true});
 var size=0;Object.keys(data).forEach(function(k){size+=k.length+data[k].length});
 S.sync='saving';chip();
 inflight=call('PUT','/players/me/save',{baseRevision:S.revision,clientId:S.clientId,keys:data},{keepalive:!!opt.keepalive&&size<20000}).then(function(r){inflight=null;
  if(r.status===200){S.revision=r.j.data.revision;writeMark(Object.assign({},m,{clientId:S.clientId,mode:'account',loginId:S.loginId,accountId:S.accountId,revision:S.revision,hash:h}));S.sync=hashOf(snapshot())===h?'saved':'dirty';S.lastError=null;chip();return r}
  if(r.status===409&&r.j.error&&r.j.error.code==='SAVE_CONFLICT'){S.sync='conflict';chip();if(!opt.keepalive)conflictFlow(r.j.error.details.revision);return r}
  if(r.status===401){S.sync='error';chip();loginBox(S.loginId,'로그인이 끝났어요. 다시 들어가면 이어서 저장해요.');return r}
  S.sync=r.offline?'offline':'error';S.lastError=msgOf(r);chip();return r});
 return inflight}

function logout(){return syncNow({force:true}).then(function(r){var okSave=r&&(r.status===200||r.same);
 var go=function(){return call('POST','/auth/logout',{}).then(function(){S.mode='out';csrf=null;if(timer){clearInterval(timer);timer=null}
   return applyAndReload(null,{clientId:S.clientId,mode:'out'},'logout')})};
 if(okSave)return go();
 return choose('저장하지 못했어요','진행을 서버에 올리지 못했어요. 그래도 로그아웃할까요? (이 기기 진행은 따로 보관해요)','로그아웃','취소').then(function(k){if(k==='a')return go()})})}
S.syncNow=syncNow;S.logout=logout;S.snapshot=snapshot;S.hashOf=hashOf;

/* ---- 8. 시작 ---- */
function boot(){var m=readMark();
 if(applied&&applied.mark&&applied.mark.mode==='account'){S.mode='account';S.loginId=applied.mark.loginId;S.accountId=applied.mark.accountId;S.revision=applied.mark.revision}
 if(m&&m.mode==='local'&&!applied){S.mode='local';chip();return}
 if(m&&m.mode==='account'){S.loginId=m.loginId;S.accountId=m.accountId;S.revision=m.revision||0;S.mode='account';S.sync='saved';chip();
  return me().then(function(a){if(a.id!==m.accountId)return afterLogin();return call('GET','/players/me/save').then(function(r){if(r.status!==200)throw r;var sv=r.j.data,h=hashOf(snapshot());
    if(sv.revision===S.revision)return start();
    if(sv.revision===0){S.revision=0;mark({hash:'force'});return upload(true)} // 서버에 저장이 없어짐 → 이 기기 진행을 다시 올림
    if(sv.revision<S.revision)return conflictFlow(sv.revision,null,sv);
    if(h===m.hash)return applyAndReload(sv.keys||{},{clientId:S.clientId,mode:'account',loginId:S.loginId,accountId:S.accountId,revision:sv.revision},'server-newer');
    return conflictFlow(sv.revision,null,sv)})})
   .catch(function(r){if(r&&r.status===401){S.mode='out';chip();loginBox(m.loginId,'다시 들어가 주세요. 이 기기의 진행은 그대로 있어요.')}else{S.sync=r&&r.offline?'offline':'error';chip();
     /* 서버에 닿지 않아도 게임은 계속, 연결되면 올린다 */ if(!timer)timer=setInterval(function(){syncNow()},20000)}})}
 S.mode='out';loginBox()}
ready(boot);
})(window);
