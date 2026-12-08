/* 7. 규칙의 미궁 — 논리적 사고 (15단계, 자동 문제 생성: 단계별 규칙 종류가 다르고, 정답이 하나로 정해지는 문제만 낸다) */
(function(){
const LEARN=window.LEARN,{esc,rng,sh}=LEARN.u;
const COL=[['#e5484d','빨강'],['#1d8fef','파랑'],['#ffcf1f','노랑'],['#16a463','초록'],['#7b5cff','보라'],['#ff7a2f','주황']];
const SHP=['circle','square','triangle','star','heart','diamond'],SHN={circle:'동그라미',square:'네모',triangle:'세모',star:'별',heart:'하트',diamond:'마름모'};
const PATH={square:'M14 14h72v72H14z',triangle:'M50 10L92 88H8z',star:'M50 6l12 28 30 2-23 20 8 30-27-17-27 17 8-30L8 36l30-2z',heart:'M50 88C10 60 8 32 28 22c12-6 20 0 22 9 2-9 10-15 22-9 20 10 18 38-22 66z',diamond:'M50 6l40 44-40 44-40-44z'};
const SZ={S:.5,M:.75,L:1};
// 토큰 그림: {s:모양,c:색번호,z:크기,r:회전,n:숫자,e:이모지}
function tok(t,big){const W=big?72:60;
 if(t.n!=null)return `<span class="ltk num" style="--w:${W}px">${t.n}</span>`;
 if(t.e)return `<span class="ltk emo" style="--w:${W}px">${t.e}</span>`;
 if(t.a!=null)return `<span class="ltk" style="--w:${W}px"><svg viewBox="0 0 100 100" aria-label="화살표"><g transform="rotate(${t.a} 50 50)"><path d="M50 8l30 34H62v50H38V42H20z" fill="${COL[t.c||0][0]}" stroke="#2b2140" stroke-width="5" stroke-linejoin="round"/></g></svg></span>`;
 const k=SZ[t.z||'L'],col=COL[t.c||0][0],sh=t.s||'circle';
 const body=sh==='circle'?`<circle cx="50" cy="50" r="40" fill="${col}" stroke="#2b2140" stroke-width="${5/k}"/>`:`<path d="${PATH[sh]}" fill="${col}" stroke="#2b2140" stroke-width="${5/k}" stroke-linejoin="round"/>`;
 return `<span class="ltk" style="--w:${W}px"><svg viewBox="0 0 100 100" aria-label="${COL[t.c||0][1]} ${SHN[sh]}"><g transform="translate(50 50) scale(${k}) translate(-50 -50)">${body}</g></svg></span>`}
const seqHtml=(a,q)=>`<div class="lseq">${a.map(t=>t==='?'?'<span class="ltk q">?</span>':tok(t)).join('')}</div>`;
const sig=t=>JSON.stringify(t);
const hasJ=w=>{const c=String(w).charCodeAt(String(w).length-1)-0xAC00;return c>=0&&c<=11171&&c%28>0},J=(w,a,b)=>w+(hasJ(w)?a:b);
function mcq(r,ans,dis,make){const opts=[ans];for(const d of dis){if(opts.length>=4)break;if(!opts.some(o=>sig(o)===sig(d)))opts.push(d)}
 let guard=0;while(opts.length<4&&guard++<50){const d=make();if(!opts.some(o=>sig(o)===sig(d)))opts.push(d)}
 return sh(r,opts).map(o=>({t:tok(o,true),v:sig(o)}))}
const minPeriod=a=>{for(let p=1;p<=a.length;p++){if(a.every((x,i)=>i<p||sig(x)===sig(a[i-p])))return p}return a.length};
const UNITS=[[0,1],[0,1,2],[0,0,1],[0,1,1],[0,0,1,1],[0,1,2,1]];
/* 단계별 생성기: r(난수) → {tag,prompt,seq|img,ans,opts,expl} */
function repeatGen(r,kind,L){
 const unit=UNITS[Math.floor(r()*(L<=1?4:UNITS.length))];
 const vals=sh(r,kind==='c'?[0,1,2,3,4,5]:kind==='s'?SHP:['S','M','L']).slice(0,3);
 const base=Math.floor(r()*6),shape=SHP[Math.floor(r()*SHP.length)];
 const mk=v=>kind==='c'?{s:shape,c:v}:kind==='s'?{s:v,c:base}:{s:shape,c:base,z:v};
 const p=unit.length,len=Math.max(2*p+1,6+Math.floor(r()*3));
 const full=Array.from({length:len+1},(_,i)=>mk(vals[unit[i%p]]));
 const shown=full.slice(0,len),ans=full[len];
 if(minPeriod(shown)!==p)return null;
 const pool=(kind==='z'?['S','M','L']:vals.concat(kind==='c'?[0,1,2,3,4,5].filter(x=>!vals.includes(x)):SHP.filter(x=>!vals.includes(x)))).map(mk);
 const word=kind==='c'?'색깔':kind==='s'?'모양':'크기';
 return {tag:`${word} 반복`,prompt:`${J(word,'이','가')} 반복돼요. <b>?</b>에 들어갈 것은?`,img:seqHtml(shown.concat('?')),ans,opts:mcq(r,ans,sh(r,pool),()=>mk(pick(r,vals))),
  expl:`${J(word,'이','가')} ${p}개씩 되풀이돼요.`}}
const pick=(r,a)=>a[Math.floor(r()*a.length)];
function numGen(r,dir,L){
 const steps=dir>0?(L<=4?[1,2,3,5,10]:[2,3,4,5,10,11]):[1,2,3,5,10];const d=pick(r,steps);
 const n=5;let a0=dir>0?1+Math.floor(r()*20):d*(n+1)+Math.floor(r()*30);
 const s=Array.from({length:n+1},(_,i)=>a0+dir*d*i);if(s.some(x=>x<0))return null;
 const ans=s[n];const dis=[ans+1,ans-1,ans+dir*d,ans-dir*d,s[n-1],ans+2].filter(x=>x>=0&&x!==ans).map(x=>({n:x}));
 return {tag:dir>0?'숫자 증가':'숫자 감소',prompt:`숫자가 ${dir>0?'커져':'작아져'}요. <b>?</b>에 들어갈 수는?`,img:seqHtml(s.slice(0,n).map(x=>({n:x})).concat('?')),ans:{n:ans},opts:mcq(r,{n:ans},sh(r,dis),()=>({n:ans+1+Math.floor(r()*9)})),
  expl:`${dir>0?d+'씩 커져':d+'씩 작아져'}요. ${s[n-1]} ${dir>0?'+':'-'} ${d} = ${ans}`}}
function comboGen(r,L){
 const pc=pick(r,[2,3]),ps=pc===2?3:pick(r,[2,4].filter(x=>x!==pc)),cols=sh(r,[0,1,2,3,4,5]).slice(0,pc),shs=sh(r,SHP).slice(0,ps);
 const len=Math.max(2*Math.max(pc,ps),7);const full=Array.from({length:len+1},(_,i)=>({s:shs[i%ps],c:cols[i%pc]}));
 const ans=full[len];const dis=[{s:ans.s,c:cols[(len+1)%pc]},{s:shs[(len+1)%ps],c:ans.c},{s:shs[(len+1)%ps],c:cols[(len+1)%pc]},{s:shs[(len+2)%ps],c:ans.c}];
 return {tag:'복합 반복',prompt:'색깔과 모양이 <b>따로따로</b> 반복돼요. <b>?</b>는?',img:seqHtml(full.slice(0,len).concat('?')),ans,opts:mcq(r,ans,dis,()=>({s:pick(r,shs),c:pick(r,cols)})),
  expl:`색깔은 ${pc}개씩, 모양은 ${ps}개씩 되풀이돼요.`}}
function dirGen(r,L){
 const st=pick(r,[90,-90,45,-45]),a0=pick(r,[0,45,90,135,180,225,270,315]),c=Math.floor(r()*6);
 const s=Array.from({length:6},(_,i)=>({a:((a0+st*i)%360+360)%360,c}));const ans=s[5];
 const dis=[45,90,135,180,225,270,315,0].map(a=>({a:(ans.a+a)%360,c}));
 return {tag:'방향 규칙',prompt:'화살표가 규칙대로 돌아가요. <b>?</b> 방향은?',img:seqHtml(s.slice(0,5).concat('?')),ans,opts:mcq(r,ans,sh(r,Math.abs(st)===45?dis:dis.filter(d=>d.a%90===0)),()=>({a:pick(r,[0,90,180,270]),c})),
  expl:`화살표가 한 번에 ${Math.abs(st)===180?'반 바퀴':Math.abs(st)+'도'}씩 ${st>0?'시계 방향':'시계 반대 방향'}으로 돌아요.`}}
const CATS={동물:'🐶 🐱 🐰 🦊 🐻 🐼 🐸 🐵 🦁 🐯 🐧 🐷'.split(' '),과일:'🍎 🍌 🍇 🍓 🍒 🍑 🍍 🥝 🍉 🍋'.split(' '),탈것:'🚗 🚌 🚑 🚒 🚲 🚂 🚀 ✈️ 🚁 ⛵'.split(' '),채소:'🥕 🥦 🌽 🥔 🍆 🥒 🧅 🍅'.split(' ')};
function classGen(r,L){
 const mode=pick(r,L>=9?['col','shape','cat','even']:['col','shape','cat']);let items,odd,expl;
 if(mode==='col'||mode==='shape'){const v=Math.floor(r()*6),ov=(v+1+Math.floor(r()*5))%6;const others=sh(r,mode==='col'?SHP:[0,1,2,3,4,5]).slice(0,4);
  items=others.map(o=>mode==='col'?{s:o,c:v}:{s:SHP[v],c:o});odd=mode==='col'?{s:others[Math.floor(r()*4)],c:ov}:{s:SHP[ov],c:others[Math.floor(r()*4)]};
  expl=mode==='col'?`나머지는 모두 ${J(COL[v][1],'이에요','예요')}.`:`나머지는 모두 ${J(SHN[SHP[v]],'이에요','예요')}.`}
 else if(mode==='cat'){const ks=sh(r,Object.keys(CATS)),a=ks[0],b=ks[1];items=sh(r,CATS[a]).slice(0,4).map(e=>({e}));odd={e:pick(r,CATS[b])};expl=`나머지는 모두 ${J(a,'이에요','예요')}. 이것만 ${J(b,'이에요','예요')}.`}
 else{const ev=r()<.5;const nums=[];while(nums.length<4){const x=2+Math.floor(r()*40);if((x%2===0)===ev&&!nums.includes(x))nums.push(x)}items=nums.map(n=>({n}));let o;do{o=3+Math.floor(r()*40)}while((o%2===0)===ev);odd={n:o};expl=`나머지는 모두 ${ev?'짝수':'홀수'}예요.`}
 const all=sh(r,items.concat([odd]));
 return {tag:'분류',prompt:'규칙이 <b>다른 하나</b>를 골라요.',img:'',ans:odd,opts:all.map(o=>({t:tok(o,true),v:sig(o)})),expl}}
function symGen(r,L){
 const n=L>=12?4:3;let g;do{g=Array.from({length:n},()=>Array.from({length:n},()=>r()<.45?1:0))}while(g.flat().reduce((a,b)=>a+b,0)<3||sig(g)===sig(g.map(x=>x.slice().reverse())));
 const c=Math.floor(r()*6);const mir=g.map(x=>x.slice().reverse()),vf=g.slice().reverse(),r180=g.slice().reverse().map(x=>x.slice().reverse());
 const gh=(m,big)=>`<span class="lgridtok" style="--n:${n}">${m.flat().map(v=>`<i style="${v?`background:${COL[c][0]}`:''}"></i>`).join('')}</span>`;
 const cand=[mir,g,vf,r180];const uniq=[];cand.forEach(m=>{if(!uniq.some(u=>sig(u)===sig(m)))uniq.push(m)});if(uniq.length<3)return null;
 return {tag:'대칭',prompt:'거울(가운데 선)에 비친 모양을 골라요.',img:`<div class="lsym">${gh(g)}<span class="lmirror"></span><span class="ltk q">?</span></div>`,ans:mir,
  optsRaw:sh(r,uniq).map(m=>({t:gh(m),v:sig(m)})),expl:'거울에 비치면 왼쪽과 오른쪽이 바뀌어요.'}}
function sortGen(r,L){
 const n=5,big=L>=12;const set=[];while(set.length<n){const x=big?10+Math.floor(r()*90):1+Math.floor(r()*20);if(!set.includes(x))set.push(x)}
 const asc=r()<.6,sorted=set.slice().sort((a,b)=>asc?a-b:b-a),hole=1+Math.floor(r()*3),ans=sorted[hole];
 return {tag:'순서 배열',prompt:`주머니의 수를 <b>${asc?'작은':'큰'} 수부터</b> 늘어놓으면 <b>?</b>는?`,img:`<div class="lbag">주머니: ${sh(r,set).map(x=>`<b>${x}</b>`).join(' ')}</div>${seqHtml(sorted.map((x,i)=>i===hole?'?':{n:x}))}`,
  ans:{n:ans},opts:mcq(r,{n:ans},sh(r,set.filter(x=>x!==ans).map(x=>({n:x}))),()=>({n:ans+1})),expl:`${asc?'작은':'큰'} 순서: ${sorted.join(', ')}`}}
function num2Gen(r,L){
 const k=pick(r,['alt','grow','double','altpm']);let s;
 if(k==='alt'){const a=1+Math.floor(r()*4),b=a+1+Math.floor(r()*4),x=1+Math.floor(r()*10);s=[x];for(let i=1;i<7;i++)s.push(s[i-1]+(i%2?a:b));return pack(s,`+${a}, +${b}를 번갈아 더해요.`)}
 if(k==='grow'){const x=1+Math.floor(r()*10),d0=1+Math.floor(r()*2);s=[x];for(let i=1;i<6;i++)s.push(s[i-1]+d0+i-1);return pack(s,`더하는 수가 ${d0}, ${d0+1}, ${d0+2}…처럼 1씩 커져요.`)}
 if(k==='double'){const x=1+Math.floor(r()*3);s=[x];for(let i=1;i<6;i++)s.push(s[i-1]*2);return pack(s,'앞의 수에 2를 곱해요 (2배).')}
 const a=3+Math.floor(r()*5),b=1+Math.floor(r()*(a-1)),x=5+Math.floor(r()*10);s=[x];for(let i=1;i<7;i++)s.push(s[i-1]+(i%2?a:-b));return pack(s,`+${a}, −${b}를 번갈아 해요.`);
 function pack(s,ex){const n=s.length-1,ans=s[n];const dis=[ans+1,ans-1,ans+2,ans-2,s[n-1]+(s[n-1]-s[n-2]),s[n-1]].filter(x=>x!==ans&&x>=0).map(x=>({n:x}));
  return {tag:'복합 숫자 규칙',prompt:'숫자 규칙을 찾아요. <b>?</b>는?',img:seqHtml(s.slice(0,n).map(x=>({n:x})).concat('?')),ans:{n:ans},opts:mcq(r,{n:ans},sh(r,dis),()=>({n:ans+3})),expl:ex}}}
function machineGen(r,L){
 const k=pick(r,['color','shape','num','rule']);
 const arrow='<span class="larr">⚙️➜</span>';
 if(k==='rule'){const c1=Math.floor(r()*6),c2=(c1+1+Math.floor(r()*5))%6;const dir1=pick(r,['위','아래','왼쪽','오른쪽']),dir2=pick(r,['위','아래','왼쪽','오른쪽'].filter(x=>x!==dir1));
  const t={s:pick(r,SHP),c:r()<.5?c1:c2};const ans=t.c===c1?dir1:dir2;const ems={위:'⬆️',아래:'⬇️',왼쪽:'⬅️',오른쪽:'➡️'};
  return {tag:'조건 판단',prompt:`규칙: <b>${COL[c1][1]}</b>${hasJ(COL[c1][1])?'이면':'면'} ${dir1}(${ems[dir1]}), <b>${COL[c2][1]}</b>${hasJ(COL[c2][1])?'이면':'면'} ${dir2}(${ems[dir2]})${dir2.endsWith('쪽')?'으로':'로'} 가요. 이 도형은 어디로 갈까?`,img:seqHtml([t]),
   ans:{e:ems[ans]},opts:mcq(r,{e:ems[ans]},sh(r,Object.values(ems)).map(e=>({e})),()=>({e:'⬆️'})),expl:`${J(COL[t.c][1],'이니까','니까')} ${ans}${ans==='오른쪽'||ans==='왼쪽'?'으로':'로'} 가요.`}}
 const ex=[];let f,word;
 if(k==='color'){const to=Math.floor(r()*6);f=t=>({s:t.s,c:to});word=`모양은 그대로, 색깔은 모두 ${J(COL[to][1],'이','가')} 돼요.`;}
 else if(k==='shape'){const to=pick(r,SHP);f=t=>({s:to,c:t.c});word=`색깔은 그대로, 모양은 모두 ${J(SHN[to],'이','가')} 돼요.`}
 else{const add=pick(r,[1,2,3,5,10]),mul=L>=13&&r()<.4;f=t=>({n:mul?t.n*2:t.n+add});word=mul?'들어간 수의 2배가 나와요.':`들어간 수에 ${add}을(를) 더해요.`}
 const inp=()=>k==='num'?{n:1+Math.floor(r()*15)}:{s:pick(r,SHP),c:Math.floor(r()*6)};
 const ins=[];while(ins.length<4){const x=inp();if(!ins.some(y=>sig(y)===sig(x))&&(k!=='color'||!ins.some(y=>y.c===x.c))&&(k!=='shape'||!ins.some(y=>y.s===x.s)))ins.push(x)}
 const q=ins.pop();const ans=f(q);
 const dis=k==='num'?[{n:ans.n+1},{n:ans.n-1},{n:q.n},{n:ans.n+2}]:[q,{s:ans.s,c:(ans.c+1)%6},{s:pick(r,SHP),c:ans.c},{s:q.s,c:(q.c+2)%6}];
 return {tag:'조건 판단',prompt:'마법 기계의 규칙을 찾아요. 마지막에 나올 것은?',img:`<div class="lmach">${ins.map(x=>`<div>${tok(x)}${arrow}${tok(f(x))}</div>`).join('')}<div>${tok(q)}${arrow}<span class="ltk q">?</span></div></div>`,
  ans,opts:mcq(r,ans,dis.filter(d=>sig(d)!==sig(ans)),()=>inp()),expl:word}}
const FRU='🍎 🍌 🍇 🍓 🍒 🍑 🥝 🍉'.split(' ');
function pathGen(r,L){
 const n=L>=14?5:4;const sx=Math.floor(r()*n),sy=Math.floor(r()*n);const D={'➡️':[1,0],'⬅️':[-1,0],'⬇️':[0,1],'⬆️':[0,-1]};
 let x=sx,y=sy,moves=[];const want=L>=14?5:L>=13?4:3;let guard=0;
 while(moves.length<want&&guard++<50){const m=pick(r,Object.keys(D));const nx=x+D[m][0],ny=y+D[m][1];if(nx<0||ny<0||nx>=n||ny>=n)continue;if(nx===sx&&ny===sy)continue;moves.push(m);x=nx;y=ny}
 if(moves.length<want)return null;
 const cells=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(!(i===sx&&j===sy))cells.push([i,j]);
 const others=sh(r,cells.filter(([i,j])=>!(i===x&&j===y))).slice(0,3);const fr=sh(r,FRU).slice(0,4);const marks=[[x,y]].concat(others).map((p,k)=>({p,e:fr[k]}));
 const grid=`<div class="lpath" style="--n:${n}">${Array.from({length:n*n},(_,k)=>{const i=k%n,j=Math.floor(k/n);const m=marks.find(q=>q.p[0]===i&&q.p[1]===j);return `<i>${i===sx&&j===sy?'🦉':m?m.e:''}</i>`}).join('')}</div>`;
 return {tag:'이동 경로',prompt:`부엉이가 <b>${moves.join(' ')}</b> 순서로 한 칸씩 움직여요. 어디에 도착할까?`,img:grid,ans:{e:marks[0].e},opts:mcq(r,{e:marks[0].e},marks.slice(1).map(q=>({e:q.e})),()=>({e:'❓'})),expl:`화살표를 하나씩 따라가면 ${marks[0].e}에 도착해요.`}}
function doorGen(r,L){
 const doors=Array.from({length:4},(_,i)=>({c:Math.floor(r()*4),st:1+Math.floor(r()*3),k:r()<.5}));
 const C4=[0,1,2,3];const conds=[
  {t:d=>`별이 ${d}개 이상`,f:(x,d)=>x.st>=d,p:()=>2+Math.floor(r()*2)},
  {t:d=>`별이 ${d}개`,f:(x,d)=>x.st===d,p:()=>1+Math.floor(r()*3)},
  {t:d=>`${COL[d][1]} 문이 아님`,f:(x,d)=>x.c!==d,p:()=>pick(r,C4)},
  {t:d=>`${COL[d][1]} 문`,f:(x,d)=>x.c===d,p:()=>pick(r,C4)},
  {t:d=>d?'열쇠 🔑가 있음':'열쇠가 없음',f:(x,d)=>x.k===!!d,p:()=>r()<.5?1:0}];
 for(let g=0;g<60;g++){const cs=sh(r,conds).slice(0,L>=15?3:2).map(c=>({c,d:c.p()}));const ok=doors.map(x=>cs.every(q=>q.c.f(x,q.d)));if(ok.filter(Boolean).length===1){const ai=ok.indexOf(true);
  const dh=(x,i)=>`<span class="ldoor" style="--dc:${COL[x.c][0]}"><b>${i+1}</b><small>${'★'.repeat(x.st)}</small>${x.k?'🔑':''}</span>`;
  return {tag:'조건부 미궁',prompt:`조건을 <b>모두</b> 지키는 문은? ${cs.map(q=>`<span class="lcond">${q.c.t(q.d)}</span>`).join(' 그리고 ')}`,img:`<div class="ldoors">${doors.map(dh).join('')}</div>`,
   ans:{n:ai+1},optsRaw:doors.map((x,i)=>({t:`${i+1}번 문`,v:sig({n:i+1})})),expl:`${ai+1}번 문만 모든 조건에 맞아요.`}}}
 return null}
const GEN={1:r=>repeatGen(r,'c',1),2:r=>repeatGen(r,'s',2),3:r=>repeatGen(r,'z',3),4:r=>numGen(r,1,4),5:r=>comboGen(r,5),6:r=>dirGen(r,6),7:r=>numGen(r,-1,7),8:r=>classGen(r,8),
 9:r=>symGen(r,9),10:r=>sortGen(r,10),11:r=>num2Gen(r,11),12:r=>machineGen(r,12),13:r=>pathGen(r,13),14:r=>doorGen(r,14),
 15:r=>pick(r,[r=>comboGen(r,15),r=>classGen(r,15),r=>symGen(r,15),r=>num2Gen(r,15),r=>machineGen(r,15),r=>pathGen(r,15),r=>doorGen(r,15),r=>dirGen(r,15)])(r)};
const NAMES=['','색상 반복','도형 반복','크기 반복','숫자 증가','복합 반복','방향 규칙','숫자 감소','분류','대칭','순서 배열','복합 숫자 규칙','조건 판단','이동 경로 추론','조건부 미궁','종합 논리'];
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
// 문제 하나 만들기 (seed가 같으면 같은 문제)
function make(L,seed){for(let k=0;k<30;k++){const r=rng(seed*31+k*7919+L*104729);const g=GEN[L](r);if(!g)continue;
 const choices=g.optsRaw||g.opts;const av=sig(g.ans);if(!choices.some(c=>c.v===av))continue;if(new Set(choices.map(c=>c.v)).size!==choices.length)continue;
 const body=(g.img||'')+g.prompt+choices.map(c=>c.v).sort().join('|');
 return {id:`lg-${L}-${hash(body)}`,type:'mc',tag:g.tag,prompt:g.prompt,img:g.img?`<div class="llgimg">${g.img}</div>`:'',choices,answer:av,expl:g.expl,ask:g.prompt.replace(/<[^>]+>/g,'')}}
 return null}
LEARN.logicMake=make;LEARN.logicNames=NAMES;
function round(L,n){const out=[],seen=new Set();let s=(Date.now()%100000)*13+Math.floor(Math.random()*1e6);while(out.length<n){const q=make(L,s++);if(q&&!seen.has(q.id)){seen.add(q.id);out.push(q)}}return out}
const reviewList=()=>LEARN.wrongList('lg');
LEARN.register({id:'lg',name:'규칙의 미궁',area:'논리',color:'#5a4a8a',levels:15,units:1,pass:1,
 levelName:L=>NAMES[L],
 about:'마법 미궁의 문마다 규칙 수수께끼가 있어! 규칙을 찾아서 문 10개를 열고 탈출해요.',
 rule:'10문제 중 9~10개 ★3, 7~8개 ★2, 5~6개 ★1. 문제는 매번 새로 만들어져요.',
 howto:'<p>• 줄지어 있는 그림이나 숫자를 잘 보고 <b>되풀이되는 규칙</b>을 찾아요.</p><p>• <b>?</b> 자리에 들어갈 것을 골라요. 틀리면 그 문제는 다시 고를 수 없고, 정답과 이유를 알려줘요.</p><p>• 정답을 맞힐 때마다 미궁의 문이 하나씩 열려요.</p>',
 review:{count:()=>reviewList().length,list:()=>reviewList().map(([id,x])=>x.label)},
 start(ctx){
  let qs;
  if(ctx.review){const w=reviewList().slice(0,10);qs=w.map(([id,x])=>x.q).filter(Boolean)}else qs=round(ctx.L,10);
  if(!qs.length){ctx.board.innerHTML='<p class="note2">복습할 문제가 없어요!</p>';return}
  ctx.hint(null);
  LEARN.quiz(ctx,qs,{cls:'llgq',
   header:(i,res,n)=>`<div class="lmaze" aria-label="열린 문 ${res.filter(Boolean).length}개">${Array.from({length:n},(_,k)=>`<span class="${k<res.length?(res[k]?'open':'shut'):k===i?'now':''}">${k<res.length?(res[k]?'🚪✨':'🧱'):k===i?'🦉':'🚪'}</span>`).join('')}<span>🏁</span></div>`,
   onWrong:q=>{LEARN.wrongAdd('lg',q.id,q.tag);LEARN.st().wrong.lg[q.id].q=q},
   onRight:q=>{if(ctx.review)LEARN.wrongDel('lg',q.id)},
   detail:(c,n)=>`미궁의 문 ${n}개 중 <b>${c}개</b>를 열었어요!${c>=9?' 미궁 탈출 성공!':''}<br>(9~10개 ★3 · 7~8개 ★2 · 5~6개 ★1)`});
 }
});
})();
