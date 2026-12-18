/* 시험용 가짜 v3 게임: 실제 v3-core.js·lab.js 의 저장 방식만 흉내 낸다 (게임 규칙 없음).
   - ACCT = ?acct= → localStorage 'bp-v3-acct' → 'trial'
   - 캐릭터 저장 'bp2lab-v3:<ACCT>:brainpark-rpg2-v1', 화면 상태 'bp-v3-ui:v1:<ACCT>'
   - 정산 기록 IndexedDB 'brainpark-v3-<ACCT>' (meta·rec·quar), 저장 잠금 '<prefix>brainpark-rpg2-save'
   - 시작할 때마다 백업 시각을 다시 쓴다 (실제 게임처럼) */
(function(g){
var Q=new URLSearchParams(location.search);
var ACCT=(Q.get('acct')||localStorage.getItem('bp-v3-acct')||'trial').replace(/[^\w-]/g,'').slice(0,40)||'trial';
var PREFIX='bp2lab-v3:'+ACCT+':',KEY=PREFIX+'brainpark-rpg2-v1',UKEY='bp-v3-ui:v1:'+ACCT,LOCK=PREFIX+'brainpark-rpg2-save';
function read(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}}
localStorage.setItem(PREFIX+'brainpark-rpg2-backup-v1',JSON.stringify({at:Date.now(),d:read()}));
function openDb(){return new Promise(function(ok){var r=indexedDB.open('brainpark-v3-'+ACCT,1);r.onupgradeneeded=function(){var db=r.result;db.createObjectStore('meta',{keyPath:'k'});var s=db.createObjectStore('rec',{keyPath:'id'});s.createIndex('seq','seq',{unique:true});s.createIndex('st','st');db.createObjectStore('quar',{autoIncrement:true})};r.onsuccess=function(){ok(r.result)}})}
function lock(fn){return navigator.locks?navigator.locks.request(LOCK,{mode:'exclusive'},fn):Promise.resolve().then(fn)}
function render(){var d=read(),u=JSON.parse(localStorage.getItem(UKEY)||'{}');var app=document.getElementById('app');
 app.innerHTML='';var h=document.createElement('h1');h.id='who';h.textContent='계정 공간: '+ACCT;app.appendChild(h);
 var p=document.createElement('p');p.id='state';p.textContent=d?('직업 '+d.cls+' · 레벨 '+d.lv+' · 금화 '+d.gold+' · 위치 '+(u.pos||'-')):'캐릭터 없음';app.appendChild(p);
 ['sword','bow'].forEach(function(c){var b=document.createElement('button');b.className='mk';b.dataset.c=c;b.textContent=c+' 만들기';b.onclick=function(){newChar(c)};app.appendChild(b)});
 var b=document.createElement('button');b.id='hunt';b.textContent='사냥';b.onclick=hunt;app.appendChild(b)}
function newChar(c){return lock(function(){localStorage.setItem(KEY,JSON.stringify({cls:c,lv:1,gold:0}));localStorage.setItem(UKEY,JSON.stringify({pos:'마을'}))}).then(render)}
function hunt(){return lock(function(){var d=read();if(!d)return;d.lv++;d.gold+=10;localStorage.setItem(KEY,JSON.stringify(d));localStorage.setItem(UKEY,JSON.stringify({pos:'숲 '+d.lv}));
 return openDb().then(function(db){return new Promise(function(ok){var t=db.transaction('rec','readwrite');t.objectStore('rec').put({id:'r'+d.lv,seq:d.lv,st:'done'});t.oncomplete=function(){db.close();ok()}})})}).then(render)}
g.FAKE_V3={ACCT:ACCT,read:read,newChar:newChar,hunt:hunt};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render);else render();
})(window);
