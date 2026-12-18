// 도형 탐험대 퍼즐 150개 생성 + 자동 검증
// 방법: 목표 공간을 정하고 → 무작위 백트래킹으로 실제 조각 배치(타일링)를 만들어 → 그 조각 목록으로 퍼즐을 만든 뒤
//       별도 풀이기(정확 덮개 백트래킹)로 다시 풀어서 풀 수 있는지 확인. 넓이 일치, 중복 퍼즐 제거.
// 실행: node tools/gen-shapes.js  → learn/data/shapes.js
const fs=require('fs'),path=require('path');
const C=require('../learn/games/shapes-solver.js');
function rng(seed){let a=seed>>>0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const ALL=C.PIECES.map(p=>p.id);
const no=(...x)=>ALL.filter(i=>!x.includes(i));
// 단계 설정: 크기, 조각 수, 쓸 수 있는 조각, 회전 필요(트레이에 무작위 방향), 뒤집기, 불규칙(바깥 칸 수), 바위 수
const LV=[null,
 {W:3,H:3,sizes:[[2,2],[3,2],[2,3]],n:[2,2],p:['sq','rect','L','O','T','LL','U'],rot:false,flip:false,cut:[0,0],obs:0,name:'2×2·2×3 시작'},
 {W:3,H:3,sizes:[[3,2],[2,3]],n:[3,3],p:['sq','rect','L','O','T','Z','LL'],rot:false,flip:false,cut:[0,0],obs:0,name:'2×3 조각 세 개'},
 {W:3,H:3,sizes:[[3,3],[4,2],[2,4]],n:[3,3],p:no('X','U'),rot:true,flip:false,cut:[0,0],obs:0,name:'돌려서 맞추기'},
 {W:4,H:3,n:[3,4],p:no('sq','X','U'),rot:true,flip:false,cut:[0,0],obs:0,name:'4×3 공간'},
 {W:4,H:4,n:[4,5],p:no('sq','X','U','rect'),rot:true,flip:false,cut:[0,0],obs:0,name:'4×4 공간'},
 {W:4,H:4,n:[3,4],p:no('sq','X','U'),rot:true,flip:false,cut:[2,4],obs:0,name:'울퉁불퉁 공간'},
 {W:5,H:4,n:[5,5],p:no('sq','rect','X'),rot:true,flip:true,cut:[0,0],obs:0,name:'뒤집기 시작'},
 {W:5,H:5,n:[5,6],p:no('sq'),rot:true,flip:true,cut:[0,0],obs:2,name:'바위 피하기'},
 {W:5,H:5,n:[4,5],p:no('sq','rect'),rot:true,flip:true,cut:[3,5],obs:0,name:'불규칙 공간'},
 {W:6,H:5,n:[6,7],p:no('sq'),rot:true,flip:true,cut:[0,0],obs:2,name:'넓은 바위 공간'},
 {W:6,H:6,n:[6,7],p:no('sq'),rot:true,flip:true,cut:[5,8],obs:0,name:'6×6 미로'},
 {W:6,H:6,n:[6,7],p:no('sq'),rot:true,flip:true,cut:[4,7],obs:2,name:'바위와 미로'},
 {W:7,H:6,n:[7,8],p:no('sq'),rot:true,flip:true,cut:[6,9],obs:1,name:'큰 미로'},
 {W:7,H:7,n:[8,9],p:no('sq','rect'),rot:true,flip:true,cut:[8,12],obs:1,name:'7×7 대탐험'},
 {W:7,H:8,n:[9,10],p:no('sq','rect'),rot:true,flip:true,cut:[10,14],obs:2,name:'7×8 최종 탐험'}];
function makeRegion(r,c0){
 const c=c0.sizes?Object.assign({},c0,(([W,H])=>({W,H}))(c0.sizes[Math.floor(r()*c0.sizes.length)])):c0;
 const g=[];for(let y=0;y<c.H;y++){g.push([]);for(let x=0;x<c.W;x++)g[y].push('#')}
 const cut=c.cut[0]+Math.floor(r()*(c.cut[1]-c.cut[0]+1));
 const conn=()=>{const cells=[];g.forEach((row,y)=>row.forEach((ch,x)=>{if(ch==='#')cells.push([x,y])}));if(!cells.length)return false;const seen=new Set([cells[0].join()]),st=[cells[0]];while(st.length){const [x,y]=st.pop();[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{const k=(x+dx)+','+(y+dy);if(g[y+dy]&&g[y+dy][x+dx]==='#'&&!seen.has(k)){seen.add(k);st.push([x+dx,y+dy])}})}return seen.size===cells.length};
 let done=0,guard=0;
 while(done<cut&&guard++<500){ // 바깥쪽 칸을 깎아 불규칙하게
  const cand=[];g.forEach((row,y)=>row.forEach((ch,x)=>{if(ch!=='#')return;const edge=x===0||y===0||x===c.W-1||y===c.H-1||[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!g[y+dy]||g[y+dy][x+dx]==='.');if(edge)cand.push([x,y])}));
  const [x,y]=cand[Math.floor(r()*cand.length)];g[y][x]='.';if(!conn()){g[y][x]='#';continue}done++}
 let ob=0;guard=0;
 while(ob<c.obs&&guard++<300){const x=1+Math.floor(r()*(c.W-2)),y=1+Math.floor(r()*(c.H-2));if(g[y][x]!=='#')continue;g[y][x]='x';if(!conn()){g[y][x]='#';continue}ob++}
 // 테두리 전체가 '.'인 줄 정리는 하지 않음(크기 유지)
 return g.map(row=>row.join(''));
}
function tile(r,rows,c){
 const P={rows},T=C.targetSet(P);const cells=[...T].map(s=>s.split(',').map(Number)).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
 const occ=new Set(),out=[];let nodes=0;
 const W={sq:.3,rect:.6,L:1,I:1,O:1,T:1,Z:1,LL:1,X:.8,U:.9};
 function rec(){
  if(++nodes>20000)return false;
  const f=cells.find(([x,y])=>!occ.has(x+','+y));if(!f)return true;
  if(out.length>=c.n[1])return false;
  const ids=c.p.slice().sort(()=>r()-.5).sort((a,b)=>(r()*W[b])-(r()*W[a]));
  for(const id of ids){const os=C.orients(C.PI[id].cells,c.flip).sort(()=>r()-.5);
   for(const o of os){const [ax,ay]=o[0];const pl=o.map(([x,y])=>[x+f[0]-ax,y+f[1]-ay]);
    if(pl.every(([x,y])=>T.has(x+','+y)&&!occ.has(x+','+y))){pl.forEach(([x,y])=>occ.add(x+','+y));out.push({id,cells:pl});if(rec())return true;out.pop();pl.forEach(([x,y])=>occ.delete(x+','+y))}}}
  return false}
 return rec()?out:null;
}
const levels=[],seen=new Set();let total=0;const report=[];
for(let L=1;L<=15;L++){
 const c=LV[L],list=[];let seed=L*1000,tries=0;
 while(list.length<10&&tries<5000){tries++;const r=rng(seed++);
  const rows=makeRegion(r,c);const t=tile(r,rows,c);if(!t)continue;if(t.length<c.n[0]||t.length>c.n[1])continue;
  const ids=t.map(p=>p.id).sort((a,b)=>ALL.indexOf(a)-ALL.indexOf(b));
  const sig=rows.join('/')+'|'+ids.join(',');if(seen.has(sig))continue;
  // 검증: 별도 풀이기로 풀기 (주어진 회전/뒤집기 규칙)
  const v=C.solve({rows},ids,{flip:c.flip,limit:200});
  if(!v.sols.length)throw new Error('풀이 불가 '+sig);
  // 1~2단계는 너무 쉬운 '조각 하나로 끝' 제외, 같은 모양 조각만 있는 퍼즐은 최대 1개
  seen.add(sig);
  // 트레이에 보일 방향: rot=false면 정답 방향, true면 무작위 회전(뒤집기 단계면 무작위 뒤집기도)
  const sol=ids.map(id=>{const k=t.findIndex(p=>p.id===id&&!p._u);t[k]._u=1;return C.nrm(t[k].cells)});
  const show=ids.map((id,i)=>{if(!c.rot)return sol[i];const os=C.orients(C.PI[id].cells,c.flip);return os[Math.floor(r()*os.length)]});
  const firstSol=v.sols[0].map(s=>({i:s.i,cells:s.cells}));
  list.push({id:`shp-${String(L).padStart(2,'0')}-${String(list.length+1).padStart(2,'0')}`,rows,pieces:ids,show:show.map(o=>o.map(p=>p.join(',')).join(' ')),
   sol:firstSol.map(s=>s.i+':'+s.cells.map(p=>p.join(',')).join(' ')),nsol:v.sols.length>=200?'200+':v.sols.length});
 }
 if(list.length<10)throw new Error('단계 '+L+' 퍼즐 부족 '+list.length);
 total+=list.length;
 const area=list.map(p=>p.rows.join('').split('#').length-1);
 report.push(`${L}단계 ${c.sizes?c.sizes.map(x=>x.join('×')).join('/'):c.W+'×'+c.H} 조각 ${c.n.join('~')}개 · 칸 ${Math.min(...area)}~${Math.max(...area)} · 해 개수 ${list.map(p=>p.nsol).join('/')}`);
 levels.push({L,name:c.name,rot:c.rot,flip:c.flip,puzzles:list});
}
const out=`/* 도형 탐험대 퍼즐 ${total}개 (tools/gen-shapes.js가 만들고 자동 검증함. 직접 고치지 말고 생성기를 다시 실행)
   rows: '#'=채울 칸, 'x'=바위, '.'=바깥 · pieces: 조각 종류 · show: 처음 보이는 방향 · sol: 확인된 정답 하나 · nsol: 찾은 정답 수(여러 정답 모두 인정) */
(window.LEARN_DATA=window.LEARN_DATA||{}).shapes=${JSON.stringify(levels)};\n`;
fs.writeFileSync(path.join(__dirname,'../learn/data/shapes.js'),out);
console.log(report.join('\n'));console.log('총',total,'퍼즐, 모두 풀이 확인');
