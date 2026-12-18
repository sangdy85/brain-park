/* Phase 19 대장간: 제작 레시피와 분해
   레시피: {id, out:{item|mat|pet}, coins, mats, need:{st}, src} — 결과가 정해져 있다(확률 없음).
   - 장비: 희귀(2)~창조(9). 창조는 100단계 드래곤 왕을 깬 뒤에만. 코인은 상점 값의 60%(창조는 고정).
   - 재료: 희귀 지역 재료는 그 지역 일반 재료로, 강화석은 아래 단계 강화석 3개로, 제작 결정은 중급 강화석으로.
   - 제작·분해는 거래 번호로 한 번만 처리한다(더블클릭·새로고침 안전). 장착 중·잠근 장비는 분해할 수 없다.
   - 무한 이득 방지: 제작 코인(60%) > 판매 값(50%), 분해는 코인을 주지 않는다. */
(function(){
const I=()=>window.BP_ITEMS;
const GRADE_MATS={2:{twig:4,slimeg:1},3:{twig:6,gleather:2},4:{gleather:3,slimeg:3,stone1:2},5:{ore:5,qshard:2,soul:4,moon:1},
 6:{icec:5,frost:2,gsand:4,rune:2,cryst:1},7:{pearl:5,coral:2,fstone:4,pfeather:1,cryst:2},8:{mana:5,drune:2,skyf:4,bolt:2,cryst:3},9:{dscale:6,dcore:3,legend:1,cryst:4,stone4:2}};
const CLS=['sword','mage','tao','archer'],ARMOR=['armor','shield','helm','gloves','boots','neck','ring'];
let RECIPES=null;
function build(){
 const L=[],P=I().PRICE,N=I().GRADE_NEED;
 const gear=(key,slot,g,w)=>{const mats={};for(const [k,n] of Object.entries(GRADE_MATS[g]))mats[k]=w?Math.ceil(n*1.5):n;
  L.push({id:'g:'+key,kind:'gear',out:{item:key},g,slot,coins:g===9?(w?14000:12000):Math.round(P[g]*.6/10)*10,mats,need:{st:N[g]},src:g===9?'100단계 드래곤 왕을 깬 뒤':`${N[g]}단계를 깨면`})};
 for(let g=2;g<=9;g++){CLS.forEach(c=>gear(`weapon:${c}:${g}`,'weapon',g,true));ARMOR.forEach(s=>gear(`${s}:${g}`,s,g,false))}
 I().REGION_MATS.forEach((RM,r)=>{const from=window.BP_WORLD.REGIONS[r].from;RM.slice(1).forEach(k=>L.push({id:'m:'+k,kind:'mat',out:{mat:k,n:1},coins:20*(r+1),mats:{[RM[0]]:4},need:{st:Math.max(0,from-1)},src:`${window.BP_WORLD.REGIONS[r].n}에 가면`}))});
 L.push({id:'m:stone1',kind:'mat',out:{mat:'stone1',n:1},coins:10,mats:{twig:3},need:{st:0},src:'처음부터'});
 L.push({id:'m:stone2',kind:'mat',out:{mat:'stone2',n:1},coins:30,mats:{stone1:3},need:{st:20},src:'20단계를 깨면'});
 L.push({id:'m:stone3',kind:'mat',out:{mat:'stone3',n:1},coins:80,mats:{stone2:3},need:{st:50},src:'50단계를 깨면'});
 L.push({id:'m:stone4',kind:'mat',out:{mat:'stone4',n:1},coins:200,mats:{stone3:3},need:{st:80},src:'80단계를 깨면'});
 L.push({id:'m:cryst',kind:'mat',out:{mat:'cryst',n:1},coins:120,mats:{stone2:3},need:{st:20},src:'20단계를 깨면'});
 L.push({id:'p:bluedragon',kind:'pet',out:{pet:'bluedragon'},coins:3000,mats:{mana:8,drune:4,cryst:3},need:{st:90},src:'90단계를 깨면'});
 return L;
}
const recipes=()=>RECIPES||(RECIPES=build());
const get=id=>recipes().find(r=>r.id===id);
const unlocked=(R,r)=>R.cleared>=(r.need.st||0);
/* 재료를 어디서 얻나: 드롭하는 몬스터 단계, 레시피, 지역 상점 */
function sources(k){
 const M=I().MATS[k],o=[];if(!M)return o;const W=window.BP_WORLD.REGIONS;
 if(M.reg!=null){const g=W[M.reg];o.push(`${g.n} (${g.from}~${g.to}단계) 몬스터 ${M.rare?'추가 드롭':'처치마다 확정'}`);o.push(`${g.n} 상점 (${g.to}단계 보스를 깨면 열림)`)}
 if(M.stone){const r0=[0,3,6,9][M.stone-1];o.push(`${W[r0].n}부터 몬스터 추가 드롭 · 모험가 길드 퀘스트`);o.push('지역 상점에서 언제나 살 수 있어요')}
 if(k==='cryst')o.push('보스·몬스터 추가 드롭 · 지역 상점(바위산 협곡부터) · 주간 퀘스트');
 if(k==='legend')o.push('100단계 이후 전설의 몬스터 처치 (확정)');if(k==='tower')o.push('시련의 탑 층 돌파 (확정)');
 const r=recipes().find(x=>x.out.mat===k);if(r)o.push(`대장간에서 만들기 (${r.src})`);
 return o;
}
/* 제작 실행. ctx={S,itemDef,spendCoins,unlockPet} */
function craft(ctx,rid,id){
 const S=ctx.S,E=window.BP_ECON,r=get(rid);
 return E.txn(S,id,()=>{const R=S.rpg;if(!r)return {ok:false,why:'없는 레시피'};if(!unlocked(R,r))return {ok:false,why:`아직 잠겨 있어요 (${r.src})`};
  if(r.kind==='pet'&&R.pets&&R.pets[r.out.pet])return {ok:false,why:'이미 있는 펫이에요'};
  if(S.coins<r.coins)return {ok:false,why:'코인이 모자라요',miss:[]};const miss=E.missing(R,r.mats);if(miss.length)return {ok:false,why:'재료가 모자라요',miss};
  if(!ctx.spendCoins(r.coins))return {ok:false,why:'코인이 모자라요'};E.take(R,r.mats);let u=null;
  if(r.out.item){if(!ctx.itemDef(r.out.item))throw new Error('bad item');u=R.uid++;R.inv.push({u,k:r.out.item});if(R.dex)R.dex.eq[r.out.item]=1}
  else if(r.out.mat)E.give(R,{[r.out.mat]:r.out.n});else if(r.out.pet)ctx.unlockPet(r.out.pet);
  R.crafted=(R.crafted||0)+1;return {ok:true,r,u}});
}
/* 분해 */
const DIS=[{twig:1},{twig:2},{stone1:1,twig:1},{stone1:2},{stone1:2,stone2:1},{stone2:2,cryst:1},{stone2:3,cryst:1},{stone3:2,cryst:2},{stone3:3,cryst:2},{stone4:2,cryst:3}];
function disOut(d,e){const o=Object.assign({},DIS[d.g]);if(e>0){const sp=window.BP_ENH.spent(e,d.g);for(const k in sp){const h=Math.floor(sp[k]/2);if(h>0)o[k]=(o[k]||0)+h}}return o}
const needConfirm=(d,e)=>d.g>=5||(e|0)>=7;
function canDis(R,it){if(!it)return '없는 장비';if(Object.values(R.eq).includes(it.u))return '장착 중';if(it.lk)return '잠금';return ''}
function preview(ctx,uids){const R=ctx.S.rpg,o={},bad=[];let confirm=false;
 [...new Set(uids)].forEach(u=>{const it=R.inv.find(i=>i.u===u),why=canDis(R,it);if(why){bad.push({u,why});return}const d=ctx.itemDef(it.k);if(!d){bad.push({u,why:'?'});return}
  window.BP_ECON.addTo(o,disOut(d,it.e|0));if(needConfirm(d,it.e|0))confirm=true});return {out:o,bad,confirm}}
function dismantle(ctx,uids,id,confirmed){
 const S=ctx.S,E=window.BP_ECON;
 return E.txn(S,id,()=>{const R=S.rpg,list=[...new Set(uids)];if(!list.length)return {ok:false,why:'고른 장비가 없어요'};
  const pv=preview(ctx,list);if(pv.bad.length)return {ok:false,why:'분해할 수 없는 장비가 있어요 (장착 중·잠금)',bad:pv.bad};
  if(pv.confirm&&!confirmed)return {ok:false,need:'confirm',why:'높은 등급·강화 장비는 한 번 더 확인해요'};
  R.inv=R.inv.filter(i=>!list.includes(i.u));E.give(R,pv.out);return {ok:true,out:pv.out,n:list.length}});
}
window.BP_CRAFT={GRADE_MATS,recipes,get,unlocked,sources,craft,DIS,disOut,preview,dismantle,canDis,needConfirm};
})();
