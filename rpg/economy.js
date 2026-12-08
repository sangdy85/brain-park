/* Phase 19 경제: 거래(한 번만·전부 아니면 전무), 재료 지갑, 지역 상점
   - 코인 단위 거래는 index.html의 addCoins/spendCoins만 쓴다 (기존 코인은 절대 깎거나 지우지 않는다).
   - txn(): 같은 버튼 번호(nonce)는 두 번 처리하지 않고, 중간에 오류가 나면 전부 되돌린다(더블클릭·새로고침 중복 방지).
   - 지역 상점은 그 지역 보스를 처음 깨면 열린다. 진행에 꼭 필요한 물건은 한정·무작위 판매가 없다(재료·강화석은 언제나 무제한). */
(function(){
const I=()=>window.BP_ITEMS;
function migrate(R,S){
 const obj=(k,d)=>{if(!R[k]||typeof R[k]!=='object'||Array.isArray(R[k]))R[k]=d;return R[k]};
 const mats=obj('mats',{});for(const k in mats){const v=Math.floor(+mats[k]);if(!(v>0)||!I().MATS[k])delete mats[k];else mats[k]=v}
 obj('tx',{});obj('deco',{});obj('sou',{});obj('bossLoot',{});
 const cos=obj('cos',{});['title','wlook','plook'].forEach(k=>{if(!cos[k]||typeof cos[k]!=='object')cos[k]={}});
 R.inv.forEach(it=>{if(it.e!=null){const e=Math.floor(+it.e);if(e>0)it.e=Math.min(15,e);else delete it.e}if(it.lk&&it.lk!==1)it.lk=1});
 if(!Number.isFinite(R.enhMax))R.enhMax=R.inv.reduce((a,i)=>Math.max(a,i.e|0),0);
 if(!Number.isFinite(R.crafted))R.crafted=0;
 // 오래된 거래 번호 정리 (최근 80개만)
 const tk=Object.keys(R.tx);if(tk.length>80)tk.sort((a,b)=>R.tx[a]-R.tx[b]).slice(0,tk.length-80).forEach(k=>delete R.tx[k]);
}
function nonce(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
/* fn은 먼저 모든 조건을 확인하고 {ok:false,why}를 돌려주거나, 그다음 한꺼번에 바꾼다. 오류가 나면 저장 전 상태로 되돌림 */
function txn(S,id,fn){
 const R=S.rpg;if(id&&R.tx[id])return {ok:false,dup:true,why:'이미 처리했어요'};
 const snap=JSON.stringify({coins:S.coins,rpg:R});let res;
 try{res=fn()||{ok:false}}catch(e){const o=JSON.parse(snap);S.coins=o.coins;Object.keys(R).forEach(k=>delete R[k]);Object.assign(R,o.rpg);console.warn('거래를 되돌렸어요',e&&e.message);return {ok:false,why:'문제가 생겨서 되돌렸어요'}}
 if(res.ok&&id)R.tx[id]=Date.now();return res;
}
const has=(R,req)=>Object.entries(req||{}).every(([k,n])=>(R.mats[k]||0)>=n);
const missing=(R,req)=>Object.entries(req||{}).filter(([k,n])=>(R.mats[k]||0)<n).map(([k,n])=>({k,n,have:R.mats[k]||0}));
function take(R,req){if(!has(R,req))return false;for(const [k,n] of Object.entries(req||{})){R.mats[k]-=n;if(R.mats[k]<=0)delete R.mats[k]}return true}
function give(R,got){for(const [k,n0] of Object.entries(got||{})){const n=Math.floor(n0);if(!(n>0)||!I().MATS[k])continue;R.mats[k]=(R.mats[k]||0)+n;if(R.dex&&R.dex.mat)R.dex.mat[k]=1}return got}
const addTo=(a,b,mul=1)=>{for(const [k,n] of Object.entries(b||{}))a[k]=(a[k]||0)+Math.floor(n*mul);return a};

/* 지역 상점 (10곳). 값은 tools/sim-balance.js 결과로 맞춤 */
const SHOP_COS=[
 {deco:['🍄','버섯 화단'],sou:['🌰','도토리 배지'],wlook:['#7cd36a','새싹 빛 무기'],plook:['🍃','나뭇잎 모자']},
 {deco:['🏮','도깨비 등불'],sou:['🕯️','달빛 양초'],wlook:['#b49bff','달빛 무기'],plook:['🎃','호박 모자']},
 {deco:['🗿','바위 조각상'],sou:['💎','협곡 수정'],wlook:['#8fd3ff','수정 빛 무기'],plook:['⛏️','광부 모자']},
 {deco:['🌴','야자수'],sou:['🏺','작은 항아리'],wlook:['#ffcf4a','황금 모래 무기'],plook:['👳','사막 두건']},
 {deco:['⛄','눈사람'],sou:['❄️','눈꽃 유리구슬'],wlook:['#bfe8ff','얼음 빛 무기'],plook:['🧣','털목도리']},
 {deco:['🌋','작은 화산 분수'],sou:['🔥','불꽃 램프'],wlook:['#ff7a2f','불꽃 무기'],plook:['🎀','불꽃 리본']},
 {deco:['🐚','조개 분수'],sou:['🐠','물고기 유리병'],wlook:['#4fd1c5','물결 무기'],plook:['🫧','거품 왕관']},
 {deco:['🎈','구름 풍선'],sou:['🪁','바람 연'],wlook:['#ffffff','구름 빛 무기'],plook:['😇','천사 고리']},
 {deco:['🏰','작은 성 모형'],sou:['🗝️','마왕성 열쇠'],wlook:['#9b59ff','어둠 별 무기'],plook:['👑','작은 왕관']},
 {deco:['🐉','용 조각상'],sou:['🥚','황금 알 장식'],wlook:['rainbow','무지개 용 무기'],plook:['🌈','무지개 날개']}];
const STONE_PRICE={stone1:30,stone2:90,stone3:240,stone4:600,cryst:350};
function regionShop(r){
 const RM=I().REGION_MATS[r],L=[];
 RM.forEach((k,i)=>L.push({kind:'mat',id:k,price:i===0?12+r*8:(30+r*20),n:1}));
 ['stone1','stone2','stone3','stone4'].forEach((k,i)=>{if(i<=Math.floor(r/3)+1&&i<4)L.push({kind:'mat',id:k,price:STONE_PRICE[k],n:1})});
 if(r>=2)L.push({kind:'mat',id:'cryst',price:STONE_PRICE.cryst,n:1});
 // 높은 등급 장비: 천상은 심해의 왕국(70), 초월은 마왕의 영역(90) 상점에서
 if(r===6)L.push({kind:'gear',g:7});if(r===8)L.push({kind:'gear',g:8});
 const C=SHOP_COS[r],m=r+1;
 L.push({kind:'deco',id:'d'+r,ic:C.deco[0],n:C.deco[1],price:400*m});
 L.push({kind:'sou',id:'s'+r,ic:C.sou[0],n:C.sou[1],price:150*m});
 L.push({kind:'wlook',id:'w'+r,col:C.wlook[0],n:C.wlook[1],price:600*m});
 L.push({kind:'plook',id:'p'+r,ic:C.plook[0],n:C.plook[1],price:300*m});
 return L;
}
const shopOpen=(R,r)=>{const g=window.BP_WORLD.REGIONS[r];return !!g&&R.cleared>=g.to};
window.BP_ECON={migrate,nonce,txn,has,missing,take,give,addTo,regionShop,shopOpen,SHOP_COS,STONE_PRICE};
})();
