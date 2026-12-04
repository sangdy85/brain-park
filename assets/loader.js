/* 그림 에셋 불러오기 (앱·학습 게임 공통). assets/present.js(=tools/assets.js가 만든 목록) 다음, learn/core.js 앞에서 읽는다.
   - 처음 접속 때 모든 그림을 받지 않는다. 화면에 필요한 그림만 그때 받는다 (미니게임·RPG 지역별 지연 로딩)
   - 동시에 받는 그림 수를 MAX_PAR개로 제한하고, 급한 그림(high)을 먼저 받는다
   - 메모리에는 최근에 쓴 그림 MAX_MEM장만 두고, 오래된 것은 버린다 (다시 필요하면 브라우저·서비스 워커 캐시에서 다시 읽음)
   - 같은 그림의 WebP(.webp)와 모바일용 작은 그림(-m)이 있으면 기기에 맞는 것을 고른다
   - 못 불러오면 null을 돌려주고 BP_ASSET_FAIL에 남긴다 → 부르는 쪽은 원래 임시 그림(이모지·캔버스)을 그대로 쓴다
   - 서비스 워커가 한 번 받은 그림을 캐시(최대 장수 제한)하므로, 본 적 있는 그림은 오프라인에서도 나온다
   - 원하면 설정에서 모든 그림을 미리 받아 둘 수 있다 (downloadAll) */
(function(g){
 const A=Object.assign({},g.BP_ASSETS||{},g.LEARN_ASSETS||{}),ALT=g.BP_ASSETS_ALT||{};
 const MAX_PAR=4,MAX_MEM=240;
 const FULL_CACHE='bp-img-full',RUN_CACHE='bp-img';
 let webp=false;try{const cv=document.createElement('canvas');cv.width=cv.height=1;webp=cv.toDataURL('image/webp').indexOf('data:image/webp')===0}catch(e){}
 const conn=navigator.connection||{};
 const small=()=>!!conn.saveData||Math.min(screen.width||9999,screen.height||9999)<=820;
 /* 기기에 맞는 주소: 모바일용 작은 그림 → WebP → 기본(PNG) */
 function url(k){const base=A[k];if(!base)return '';const al=ALT[k]||{};
  if(small()&&al.m&&(webp||!/\.webp(\?|$)/.test(al.m)))return al.m;
  if(webp&&al.webp)return al.webp;
  if(!/\.webp(\?|$)/.test(base)||webp)return base;
  return al.png||'';}
 const mem=new Map(),wait=new Map(),q=[];let run=0;
 const fail=k=>{(g.BP_ASSET_FAIL=g.BP_ASSET_FAIL||[]).push(k)};
 function touch(k,im){mem.delete(k);mem.set(k,im);while(mem.size>MAX_MEM)mem.delete(mem.keys().next().value)}
 function pump(){while(run<MAX_PAR&&q.length){q.sort((a,b)=>b.p-a.p);const j=q.shift();run++;
  const im=new Image();im.decoding='async';
  const fin=ok=>{run--;wait.delete(j.k);if(ok){touch(j.k,im);j.res(im);try{g.dispatchEvent(new CustomEvent('bp-asset',{detail:j.k}))}catch(e){}}else{fail(j.k);j.res(null)}pump()};
  im.onload=()=>fin(true);im.onerror=()=>fin(false);im.src=j.u}}
 const PRI={high:2,normal:1,low:0};
 /* 그림 하나 불러오기. 이미 있으면 바로, 받는 중이면 같은 약속을 돌려준다 */
 function img(k,pri){const u=url(k);if(!u)return Promise.resolve(null);
  if(mem.has(k)){const im=mem.get(k);touch(k,im);return Promise.resolve(im)}
  if(wait.has(k)){const w=wait.get(k);const p=PRI[pri]||1;if(p>w.p)w.p=p;return w.pr}
  const j={k,u,p:PRI[pri]||1};j.pr=new Promise(r=>{j.res=r});wait.set(k,j);q.push(j);pump();return j.pr}
 /* 이미 받은 그림만 돌려준다 (캔버스 그리기용). 없으면 받기 시작하고 null → 그동안은 임시 그림 */
 function get(k,pri){if(!A[k])return null;if(mem.has(k))return mem.get(k);img(k,pri||'normal');return null}
 const want=(keys,pri)=>Promise.all(keys.filter(k=>A[k]).map(k=>img(k,pri||'normal')));
 const keys=prefix=>Object.keys(A).filter(k=>!prefix||k.indexOf(prefix)===0);
 /* 학습 게임 HTML: 그림이 있으면 임시 그림을 담은 자리(span.bpa)를 먼저 두고, 그림을 받으면 <img>로 바꾼다 */
 function hydrate(root){(root||document).querySelectorAll('.bpa:not([data-st])').forEach(el=>{el.dataset.st='q';const k=el.dataset.bpk;
  img(k,'high').then(im=>{if(!el.isConnected)return;if(!im){el.dataset.st='fail';return}
   el.dataset.st='ok';const i=document.createElement('img');i.className=el.dataset.cls||'lim';i.alt='';i.draggable=false;i.src=im.src;i.dataset.key=k;el.replaceChildren(i)})})}
 if(g.MutationObserver&&g.document){const mo=new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1&&(n.classList.contains('bpa')||n.querySelector('.bpa'))){hydrate(document);return}});
  const start=()=>mo.observe(document.body,{childList:true,subtree:true});if(document.body)start();else document.addEventListener('DOMContentLoaded',start)}
 /* 모든 그림 미리 받기 (설정에서 선택). 동시 MAX_PAR개, 이미 받은 것은 건너뜀. onp(받은 수, 전체) */
 async function downloadAll(onp,signal){if(!g.caches)throw new Error('이 브라우저는 저장소를 지원하지 않아요');
  const c=await caches.open(FULL_CACHE),list=[...new Set(Object.keys(A).map(url).filter(Boolean))];let done=0,bad=0,i=0;
  async function worker(){while(i<list.length){if(signal&&signal.aborted)return;const u=list[i++];
   try{if(!(await c.match(u))){const old=await caches.match(u);if(old)await c.put(u,old);else{const r=await fetch(u);if(r.ok)await c.put(u,r);else bad++}}}catch(e){bad++}done++;onp&&onp(done,list.length)}}
  await Promise.all(Array.from({length:MAX_PAR},worker));return {done,bad,total:list.length}}
 async function stored(){const o={full:0,run:0,quota:0,usage:0};try{if(g.caches){o.full=(await (await caches.open(FULL_CACHE)).keys()).length;o.run=(await (await caches.open(RUN_CACHE)).keys()).length}
  if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();o.quota=e.quota||0;o.usage=e.usage||0}}catch(e){}return o}
 async function clear(){mem.clear();if(g.caches){await caches.delete(FULL_CACHE);await caches.delete(RUN_CACHE)}}
 g.BP_LOAD={add:m=>{Object.entries(m||{}).forEach(([k,u])=>{if(u)A[k]=u})},url,img,get,want,keys,hydrate,downloadAll,stored,clear,count:()=>Object.keys(A).length,mem:()=>mem.size,busy:()=>({run,queued:q.length}),MAX_PAR,MAX_MEM,webp,small};
})(self);
