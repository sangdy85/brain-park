/* Phase 19 모험 박물관(도감): 몬스터·보스·장비·재료·펫·세트·지역
   - 몬스터는 '만남'과 '처치'를 나눠 센다. 처음 열 때 기존 처치·보유 기록에서만 채운다(없는 기록을 지어내지 않음).
   - 단계별 수집 보상(25·50·75·100%)은 한 번만 받는다. */
(function(){
const I=()=>window.BP_ITEMS;
const CATS=[['monster','몬스터','👾'],['boss','보스','👑'],['equip','장비','🗡️'],['material','재료','🧱'],['pet','펫','🐾'],['set','세트','🛡️'],['region','지역','🗺️']];
const STEPS=[25,50,75,100];
function migrate(R,ctx){
 let D=R.dex;if(!D||typeof D!=='object'||Array.isArray(D))D=R.dex={};
 ['eq','mat','set','rw'].forEach(k=>{if(!D[k]||typeof D[k]!=='object'||Array.isArray(D[k]))D[k]={}});
 R.inv.forEach(it=>{if(ctx.itemDef(it.k))D.eq[it.k]=1});
 for(const k in R.mats)if(R.mats[k]>0)D.mat[k]=1;
 return D;
}
function allEquip(){const o=[],S=['armor','shield','helm','gloves','boots','neck','ring'];for(let g=0;g<10;g++){['sword','mage','tao','archer'].forEach(c=>o.push(`weapon:${c}:${g}`));S.forEach(s=>o.push(`${s}:${g}`))}return o}
/* 각 분류의 [가진 수, 전체 수] */
function progress(R,cat,ctx){
 const M=ctx.MONSTERS.filter(Boolean);
 if(cat==='monster')return [M.filter(m=>(R.kills[m.st]|0)>0).length,M.length,M.filter(m=>R.seen[m.st]).length];
 if(cat==='boss'){const B=M.filter(m=>m.boss);return [B.filter(m=>(R.kills[m.st]|0)>0).length,B.length,B.filter(m=>R.seen[m.st]).length]}
 if(cat==='equip'){const a=allEquip();return [a.filter(k=>R.dex.eq[k]).length,a.length]}
 if(cat==='material'){const a=I().MAT_KEYS;return [a.filter(k=>R.dex.mat[k]).length,a.length]}
 if(cat==='pet')return [Object.keys(R.pets||{}).length,window.BP_PETS.PETS.length];
 if(cat==='set')return [Object.keys(R.dex.set).length,window.BP_SETS.SETS.length];
 if(cat==='region'){const G=window.BP_WORLD.REGIONS;return [G.filter(g=>R.cleared>=g.to).length,G.length]}
 return [0,1];
}
const pct=(a,b)=>b?Math.floor(a/b*100):0;
const reward=(cat,step)=>({coins:step*4+(cat==='monster'||cat==='equip'?step*2:0),mats:step>=100?{cryst:3,stone3:2}:step>=50?{stone2:2}:{stone1:3},title:step===100?{id:'dex_'+cat,n:`${CATS.find(c=>c[0]===cat)[1]} 박사`,ic:'🎓'}:null});
function claim(ctx,cat,step,tx){
 const S=ctx.S,E=window.BP_ECON;
 return E.txn(S,tx,()=>{const R=S.rpg,[a,b]=progress(R,cat,ctx),key=cat+':'+step;if(!STEPS.includes(step))return {ok:false};
  if(R.dex.rw[key])return {ok:false,why:'이미 받았어요'};if(pct(a,b)<step)return {ok:false,why:'아직이에요'};
  R.dex.rw[key]=Date.now();const rw=reward(cat,step);ctx.addCoins(rw.coins);E.give(R,rw.mats);if(rw.title)R.cos.title[rw.title.id]=1;return {ok:true,rw}});
}
const claimable=(R,ctx)=>CATS.some(([c])=>{const [a,b]=progress(R,c,ctx);return STEPS.some(s=>pct(a,b)>=s&&!R.dex.rw[c+':'+s])});
const killedKinds=R=>Object.keys(R.kills||{}).filter(k=>(R.kills[k]|0)>0).length;
window.BP_DEX={CATS,STEPS,migrate,allEquip,progress,pct,reward,claim,claimable,killedKinds};
})();
