// 14차: 플랫폼 간 엔진 동일성 검사 — 실시간 입력(미니게임 시간·방어 게이지 타이밍)이 없는 엔진 계산만 같은 씨앗으로 돌려 해시를 비교.
//   페이지(웹·Android WebView·Electron)에서 GOLDEN 문자열을 evaluate 하면 {hash, parts} 를 돌려준다. Node 에서도 같은 모듈로 돌릴 수 있다(goldenNode).
'use strict';
const BODY=function(B){const out={};const fnv=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return ('0000000'+h.toString(16)).slice(-8)};
 const part=(k,f)=>{let v;try{v=f()}catch(e){v='ERR:'+(e&&e.message)}out[k]=fnv(JSON.stringify(v))+':'+JSON.stringify(v).length};
 const R=B.RNG,D=B.DATA,G=B.GROWTH,H=B.HUNT,EG=B.EQUIP_GEN,BT=B.BATTLE,DM=B.DMG,LAB=B.LAB;const cls=Object.keys(D.CLASSES);
 part('rng',()=>{const a=[];for(let s=1;s<=60;s++){const r=R.seeded(s);for(let i=0;i<25;i++)a.push(Math.floor(r()*1e9))}return a});
 part('growth',()=>cls.map(c=>{const a=[];for(let L=1;L<=50;L++)a.push([G.baseHp(c,L),G.baseMp(c,L),G.expToNext?G.expToNext(L):null]);return a}));
 part('hunt',()=>Object.keys(D.MONSTERS).sort().map((id,i)=>{const r=R.seeded(1000+i);return [H.spawn(id,r,'u'+i),H.rollReward(id,r)]}));
 part('outcome',()=>{const r=R.seeded(77);const a=[];for(let i=0;i<500;i++)a.push(BT.rollOutcome(i%3?'fail':'success',r));return a});
 part('split',()=>{const r=R.seeded(99);const a=[];for(let t=0;t<300;t++)a.push(DM.splitTotal(t*7%97+1,1+t%5,r));return a});
 part('grades',()=>{const a=[];for(let lv=1;lv<=50;lv+=1)for(const m of Object.keys(D.MONSTERS).sort().slice(0,6))a.push(LAB.allowedGrades(lv,m));return a});
 part('equip',()=>{const a=[];for(let i=0;i<400;i++){const g=LAB.pickGrade('g'+i,['common','rare','epic','legendary']);const slot=['weapon','top','bottom','hat','gloves','shoes','ring','necklace'][i%8];
   const r=EG.generate({mv:LAB.MV,slot,lv:1+(i%50),grade:g,playerCls:cls[i%cls.length],seed:'golden:'+i,from:null},LAB.LAB_POLICY);a.push(r&&r.ok?r.item||r:r)}return a});
 out.hash=fnv(Object.keys(out).sort().map(k=>k+'='+out[k]).join('|'));return out};
const GOLDEN='('+BODY.toString()+')(window.BP2)';
module.exports={GOLDEN,BODY};
