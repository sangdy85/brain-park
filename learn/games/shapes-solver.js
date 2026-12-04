/* 도형 탐험대: 조각 정의와 풀이기(백트래킹 정확 덮개). 브라우저(window.SHAPES_CORE)와 Node(tools/gen-shapes.js) 모두에서 쓴다 */
(function(root){
'use strict';
// 기본 도형 10종 (좌표 [x,y])
const PIECES=[
 {id:'sq',n:'정사각형',cells:[[0,0]],c:'#ffb800'},
 {id:'rect',n:'직사각형',cells:[[0,0],[1,0]],c:'#ff7a2f'},
 {id:'L',n:'L자',cells:[[0,0],[0,1],[1,1]],c:'#7b5cff'},
 {id:'I',n:'일자형',cells:[[0,0],[1,0],[2,0],[3,0]],c:'#1d8fef'},
 {id:'O',n:'2×2',cells:[[0,0],[1,0],[0,1],[1,1]],c:'#a86b3c'},
 {id:'T',n:'T자',cells:[[0,0],[1,0],[2,0],[1,1]],c:'#16a463'},
 {id:'Z',n:'Z자',cells:[[0,0],[1,0],[1,1],[2,1]],c:'#00b5ad'},
 {id:'LL',n:'긴 L자',cells:[[0,0],[0,1],[0,2],[1,2]],c:'#ff4f8b'},
 {id:'X',n:'십자',cells:[[1,0],[0,1],[1,1],[2,1],[1,2]],c:'#e5484d'},
 {id:'U',n:'U자',cells:[[0,0],[2,0],[0,1],[1,1],[2,1]],c:'#5b6bd6'}];
const PI=Object.fromEntries(PIECES.map(p=>[p.id,p]));
const nrm=c=>{const mx=Math.min(...c.map(p=>p[0])),my=Math.min(...c.map(p=>p[1]));return c.map(([x,y])=>[x-mx,y-my]).sort((a,b)=>a[1]-b[1]||a[0]-b[0])};
const rot=c=>nrm(c.map(([x,y])=>[-y,x]));
const flp=c=>nrm(c.map(([x,y])=>[-x,y]));
const key=c=>c.map(p=>p.join(',')).join(' ');
// flip=false면 회전 4가지만, true면 뒤집기까지 8가지 (중복 제거)
function orients(cells,flip){const out=[],seen=new Set();let a=nrm(cells);for(let f=0;f<(flip?2:1);f++){for(let r=0;r<4;r++){const k=key(a);if(!seen.has(k)){seen.add(k);out.push(a)}a=rot(a)}a=flp(a)}return out}
/* 퍼즐: {W,H,rows:['##x.',...]} '#'=채울 칸 'x'=바위(장애물) '.'=바깥. 조각 목록 ids.
   placed: [{i:조각 번호, cells:[[x,y]...]}] 이미 놓은 조각(고정). 해가 있으면 나머지 조각 배치를 돌려준다 */
function targetSet(P){const s=new Set();P.rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch==='#')s.add(x+','+y)}));return s}
function solve(P,ids,opt){
 opt=opt||{};const flip=!!opt.flip,limit=opt.limit||1,maxNodes=opt.maxNodes||2e6;
 const T=targetSet(P),occ=new Set();
 const used=new Array(ids.length).fill(false);
 (opt.placed||[]).forEach(p=>{used[p.i]=true;p.cells.forEach(([x,y])=>occ.add(x+','+y))});
 const cells=[...T].map(s=>s.split(',').map(Number)).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
 const ors={};ids.forEach(id=>{if(!ors[id])ors[id]=orients(PI[id].cells,flip)});
 const sols=[],cur=[];let nodes=0;
 function first(){for(const [x,y] of cells)if(!occ.has(x+','+y))return [x,y];return null}
 function rec(){
  if(++nodes>maxNodes)return true;
  const f=first();if(!f){sols.push(cur.slice());return sols.length>=limit}
  const tried=new Set();
  for(let i=0;i<ids.length;i++){if(used[i]||tried.has(ids[i]))continue;tried.add(ids[i]);
   for(const o of ors[ids[i]]){const [ax,ay]=o[0];const pl=o.map(([x,y])=>[x+f[0]-ax,y+f[1]-ay]);
    if(pl.every(([x,y])=>T.has(x+','+y)&&!occ.has(x+','+y))){pl.forEach(([x,y])=>occ.add(x+','+y));used[i]=true;cur.push({i,cells:pl});
     const stop=rec();cur.pop();used[i]=false;pl.forEach(([x,y])=>occ.delete(x+','+y));if(stop)return true}}}
  return false}
 // 넓이 검사: 남은 조각 넓이 = 남은 칸 수
 const left=[...T].filter(s=>!occ.has(s)).length,area=ids.reduce((a,id,i)=>a+(used[i]?0:PI[id].cells.length),0);
 if(left!==area)return {sols:[],nodes:0,areaMismatch:true};
 rec();return {sols,nodes,capped:nodes>maxNodes};
}
const API={PIECES,PI,nrm,rot,flp,orients,solve,targetSet,key};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.SHAPES_CORE=API;
})(typeof window!=='undefined'?window:globalThis);
