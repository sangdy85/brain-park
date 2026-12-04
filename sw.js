// 오프라인에서도 열리도록 앱 파일을 캐시합니다. 파일을 바꾸면 VERSION을 올려주세요.
const VERSION='v7-learn8-2026-12-04';
const FILES=['./','index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png',
  'learn/learn.css','learn/core.js','learn/data/shapes.js','learn/data/english.js','learn/data/hangul.js','learn/data/detective.js','learn/data/hidden.js','learn/data/science.js','learn/games/memory.js','learn/games/shapes-solver.js','learn/games/shapes.js','learn/games/detective.js','learn/games/science.js','learn/games/english.js','learn/games/hangul.js','learn/games/logic.js','learn/games/hidden.js','rpg/world.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok&&new URL(e.request.url).origin===location.origin){const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request).then(m=>m||caches.match('index.html'))));
});
