// 오프라인에서도 열리도록 앱 파일을 캐시합니다. 앱 파일을 바꾸면 VERSION을 올려주세요.
// 그림 에셋(assets/ 아래 그림)은 설치 때 한꺼번에 받지 않습니다.
//  - 화면에 필요해서 받은 그림만 'bp-img' 캐시에 넣고, MAX_IMG장을 넘으면 오래된 것부터 지웁니다.
//  - 설정에서 '그림 모두 받기'를 고르면 'bp-img-full' 캐시에 모두 받아 둡니다 (장수 제한 없음, 설정에서 지울 수 있음).
//  - 그림 주소에는 파일 내용의 해시(?v=)가 붙어 있어서, 그림이 바뀌면 새 주소로 다시 받습니다.
try{importScripts('assets/present.js')}catch(e){}
const VERSION='v28-rpg2-phase28-7-3a0-save-safety-2026-12-11b';
const IMG_RUN='bp-img',IMG_FULL='bp-img-full',MAX_IMG=300;
const FILES=['./','index.html','manifest.webmanifest','online/config.js','online/account.js','icon.svg','icon-192.png','icon-512.png',
  'learn/learn.css','learn/core.js','learn/data/shapes.js','learn/data/english.js','learn/data/hangul.js','learn/data/detective.js','learn/data/hidden.js','learn/data/science.js','learn/games/memory.js','learn/games/shapes-solver.js','learn/games/shapes.js','learn/games/detective.js','learn/games/science.js','learn/games/english.js','learn/games/hangul.js','learn/games/logic.js','learn/games/hidden.js','rpg/world.js','rpg/combat-fx.js','rpg/combat-audio.js','rpg/skill-fx.js','rpg/monster-fx.js','rpg/boss-fx.js','rpg/items.js','rpg/economy.js','rpg/enhance.js','rpg/sets.js','rpg/loot.js','rpg/crafting.js','rpg/pets.js','rpg/quests.js','rpg/collection.js','rpg/endgame.js','rpg/town-ui.js','assets/present.js','assets/loader.js',
  'rpg2/rpg2.css','rpg2/rng.js','rpg2/rules.js','rpg2/data.js','rpg2/minigames.js','rpg2/mg2-core.js','rpg2/mg2-puzzles.js','rpg2/mg2-memory.js','rpg2/mg2-physics.js','rpg2/mg2-words.js','rpg2/mg2-lang.js','rpg2/damage.js','rpg2/mana.js','rpg2/growth.js','rpg2/defense.js','rpg2/battle.js','rpg2/hunt.js','rpg2/store.js','rpg2/save.js','rpg2/recovery.js','rpg2/minigame-ui.js','rpg2/mg2-ui.js','rpg2/mg2-puzzle-views.js','rpg2/mg2-memory-views.js','rpg2/mg2-physics-views.js','rpg2/mg2-lang-views.js','rpg2/defense-ui.js','rpg2/battle-ui.js','rpg2/ui.js'];
const isImg=u=>u.origin===location.origin&&/\/assets\/.+\.(png|webp|jpe?g)$/i.test(u.pathname);
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  const ks=await caches.keys();await Promise.all(ks.filter(k=>k!==VERSION&&k!==IMG_RUN&&k!==IMG_FULL).map(k=>caches.delete(k)));
  // 지금 목록에 없는 그림(바뀌었거나 지운 그림)은 캐시에서 뺀다
  const now=new Set(Object.values(self.BP_ASSETS||{}).concat(...Object.values(self.BP_ASSETS_ALT||{}).map(o=>Object.values(o))).map(u=>new URL(u,self.registration.scope).href));
  for(const n of [IMG_RUN,IMG_FULL]){const c=await caches.open(n);for(const r of await c.keys())if(!now.has(r.url))await c.delete(r)}
  await self.clients.claim()})())});
let trimming=null;
async function trim(){const c=await caches.open(IMG_RUN),ks=await c.keys();for(let i=0;i<ks.length-MAX_IMG;i++)await c.delete(ks[i])}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.origin===location.origin&&u.pathname.indexOf('/api/')>=0)return;// 계정·저장 API 는 캐시하지 않음 (online/account.js)
  if(isImg(u)){// 그림: 캐시 먼저, 없으면 받아서 캐시(장수 제한)
    e.respondWith(caches.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();e.waitUntil(caches.open(IMG_RUN).then(c=>c.put(e.request,cp)).then(()=>trimming=trimming||trim().finally(()=>trimming=null)))}return r})));
    return}
  e.respondWith(fetch(e.request).then(r=>{if(r.ok&&u.origin===location.origin){const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{cacheName:VERSION}).then(m=>m||caches.match(e.request)).then(m=>m||caches.match('index.html'))));
});
