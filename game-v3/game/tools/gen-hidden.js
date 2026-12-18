// 숨은그림 탐험대 미션 150개 생성 + 자동 검증
// 좌표계: 판 가로 100, 세로 75 (가로 기준 퍼센트). 물건 s = 크기(가로 %), 판정 반지름 r.
// 검증: 목표 판정 원 안에 다른 물건 중심이 없을 것, 목표가 화면 안에 있을 것, 조건/모양 문제의 정답이 하나로만 해석될 것.
// 실행: node tools/gen-hidden.js → learn/data/hidden.js
const fs=require('fs'),path=require('path');
function rng(seed){let a=seed>>>0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let R=rng(20261204);
const ri=(a,b)=>a+Math.floor(R()*(b-a+1)),pick=a=>a[Math.floor(R()*a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const W=100,H=75;

const THEMES={
 toy:{name:'장난감 방',items:['🧸','🪀','🎲','🧩','🪁','🎈','🚂','🪆','🎨','🖍️','📚','⚽','🏀','🎯','🛼','🎹','🥁','🧦','👟','🎁','🧱','🕹️','🚗','🤖','🎺','🪑','🔔','✏️']},
 zoo:{name:'동물원',items:['🦁','🐯','🐘','🦒','🦓','🐵','🦛','🐊','🦩','🐧','🦘','🐼','🐨','🌳','🌴','🪨','🍌','🥕','🦜','🐢','🐻','🦔','🐍','🦚','🐫','🦏']},
 sea:{name:'바닷속',items:['🐟','🐠','🐡','🦈','🐙','🦑','🦀','🦞','🦐','🐚','🌊','🐳','🐬','🦭','⭐','⚓','🐢','🪨','🐋','🌿','💎','🏝️']},
 village:{name:'판타지 마을',items:['🏰','🏠','🏡','⛲','🧙','🧚','🦄','🐉','🍄','🌈','🗝️','📜','🪄','🔮','👑','🛡️','🕯️','🌷','🐈','🧝','🪵','🏮','🍞','🎪']},
 space:{name:'우주선',items:['🚀','🛸','🪐','🌍','🌙','⭐','☄️','👽','🤖','🛰️','🔭','💫','🌟','🔧','🔋','💡','📡','🎛️','🧪','🧲','⚙️','🥫']},
 forest:{name:'마법의 숲',items:['🌲','🌳','🍄','🌿','🍀','🌸','🦉','🦊','🦌','🐿️','🦋','🐞','🐌','🌰','🍁','🧚','✨','🐸','🦔','🐝','🪵','🌼']},
 dino:{name:'공룡 시대',items:['🦖','🦕','🌋','🥚','🦴','🌴','🪨','🌿','🐊','🦎','🐢','🌾','☀️','🦤','🐚','💧','🍃','🌵','🦂','🪶']},
 market:{name:'왕국의 시장',items:['🍎','🍐','🍊','🍋','🍇','🍓','🥕','🥔','🧀','🍞','🥖','🐟','🧺','⚖️','💰','👑','🛒','🧵','🏺','🥚','🍯','🌽','🥬','🍉']},
};
const TK=Object.keys(THEMES);
// 방향이 뚜렷한(좌우가 다른) 그림
const DIR=['🐟','🐠','🐳','🐬','🦈','🐊','🐢','🐌','🦕','🦖','🚂','🚗','🚌','🐘','🦒','🐕','🐈','🐇','🦆','🐓','🐿️','🦔','🐎','🚜','🛵','🦜','🐫','🦏','🐊','🦎'];
const DIRT={toy:['🚂','🚗','🚌','🚜','🛵'],zoo:['🐘','🦒','🐫','🦏','🦜','🐢'],sea:['🐟','🐠','🐳','🐬','🦈','🐢'],village:['🐈','🐎','🐇','🦆'],space:['🚗','🚜','🐕','🐈','🦆'],forest:['🐿️','🦔','🐌','🐇','🦆'],dino:['🦕','🦖','🐊','🦎','🐢'],market:['🐓','🐎','🐕','🛵','🚜']};
// 서로 닮은 그림 짝 (다른 그림 찾기)
const PAIRS=[['🍎','🍅'],['🐱','🐯'],['🐶','🐺'],['🍊','🍑'],['🐟','🐠'],['🌲','🌳'],['🦆','🐔'],['🐝','🐞'],['⭐','🌟'],['🐮','🐷'],['🚗','🚕'],['🌸','🌺'],['🐭','🐹'],['🦁','🐯'],['🍋','🍌'],['🐳','🐋'],['🐢','🐊'],['🍩','🥯'],['🎈','🎀'],['🦋','🐛'],['🌙','🌛'],['🍇','🍒'],['🐸','🐢'],['🐻','🐼'],['🍪','🥠'],['🚂','🚃']];
// 조건 찾기용 태그 (f 날 수 있음, s 바다에 삶, w 바퀴가 있음, m 악기, r 빨간색, y 노란색, e 먹을거리). '?'는 애매해서 오답 보기에서 뺀다.
const TAG={'🦋':'f','🐝':'f y?','🦉':'f','🦜':'f r?','🐦':'f','🦅':'f','✈️':'f','🚁':'f','🎈':'r f?','🪁':'f','🦇':'f','🐞':'f r',
 '🐟':'s e?','🐠':'s y?','🐙':'s r? e?','🦀':'s r e?','🐳':'s','🐬':'s','🦈':'s','🦑':'s e?','🦞':'s r e?','🐚':'s?','🐡':'s y?',
 '🚗':'w r','🚌':'w y?','🚲':'w','🛴':'w','🚂':'w','🚜':'w','🛒':'w','🚒':'w r','🛵':'w',
 '🎹':'m','🥁':'m r?','🎺':'m y','🎸':'m r?','🎻':'m',
 '🍎':'e r','🍓':'e r','🍒':'e r','🍅':'e r','🌶️':'e r','🍋':'e y','🍌':'e y','🌽':'e y','🧀':'e y','🍇':'e','🥦':'e','🥕':'e','🍞':'e y?','🍪':'e','🍉':'e r?','🥨':'e',
 '🌹':'r','❤️':'r','🌻':'y','🐥':'y f?','⭐':'y','🌙':'y','☀️':'y?','🧸':'','⚽':'','📚':'','🪑':'','👟':'','🔑':'y?','🌲':'','🐘':'','🐢':'s?','🐸':'','🐻':'','🦒':'y?','🐄':'','🐑':'','🎲':'r?','🧩':'','🌍':'s?','⏰':'r?','💡':'y?','🧦':'','☂️':'','🐌':'','🐧':'s? f?','🏠':'','🌳':'','🪨':'','🦔':'','🐕':'','🐈':'y?','🖍️':'r?','🔧':'','✂️':'','🧤':'','🪣':'r?','👓':''};
const COND={f:'하늘을 날 수 있는 것',s:'바다에 사는 것',w:'바퀴가 달린 것',m:'악기',r:'빨간색인 것',y:'노란색인 것',e:'먹을 수 있는 음식'};
const tagOf=(e,c)=>{const t=(TAG[e]||'').split(' ');return t.includes(c)?1:t.includes(c+'?')?0.5:0};
const COLORS=['#e8483f','#2f7fe0','#22a35a','#f0a020','#9b51e0','#e04fa0'];
const HUES=[90,150,200,260];

// 겹치지 않게 놓기
function place(list,opt={}){// list: [{s,...}] → x,y 채움
 const out=[],pad=opt.pad||1,mul=opt.mul||0.85;
 for(const it of list){let ok=false;
  for(let tr=0;tr<900&&!ok;tr++){const m=it.s/2+pad;const x=m+R()*(W-2*m),y=m+R()*(H-2*m);
   if(out.every(o=>Math.hypot(o.x-x,o.y-y)>=Math.max((o.s+it.s)/2*mul,(o.r||0)+1,(it.r||0)+1))){it.x=+x.toFixed(1);it.y=+y.toFixed(1);ok=true}}
  if(!ok)return null;out.push(it)}
 return out}
const rad=s=>+Math.max(s*0.62,4.6).toFixed(1);
const T=(e,s,extra={})=>Object.assign({e,s,t:1,r:rad(s)},extra);
const D=(e,s,extra={})=>Object.assign({e,s},extra);
function camo(it,L){if(L>=6)it.rot=ri(-35,35);if(L>=12)it.o=0.82;return it}

const NAMES=['','같은 그림 찾기','다른 그림 찾기','숨은 물건 3개','다른 색상 찾기','틀린 그림 3곳','숨은 물건 5개','방향 구별','사라진 물건','숫자 순서 찾기','틀린 그림 5곳','조건에 맞는 물건','숨은 물건 8개','유사 그림 구별','복잡한 배경 관찰','종합 관찰 미션'];

function hiddenN(theme,L,n,clutterN,sz,csz){const pool=shuffle(THEMES[theme].items);const tg=pool.slice(0,n),rest=pool.slice(n);
 const targets=tg.map(e=>camo(T(e,ri(sz[0],sz[1])),L));
 const cl=[];for(let i=0;i<clutterN;i++)cl.push(D(rest[i%rest.length],ri(csz[0],csz[1]),L>=6?{rot:ri(-30,30)}:{}));
 return {kind:'find',prompt:`숨은 물건 ${n}개를 찾아요`,list:tg,items:[...targets,...cl]}}

function make(L,i){const theme=TK[(L*3+i)%TK.length],th=THEMES[theme];let m;
 switch(L){
 case 1:{const pool=shuffle(th.items),e=pool[0];const its=[T(e,10)];pool.slice(1,ri(9,11)).forEach(x=>its.push(D(x,10)));
  m={kind:'find',prompt:'보기와 똑같은 그림을 찾아요',show:e,list:[e],items:its};break}
 case 2:{const p=PAIRS[(i*7+L)%PAIRS.length],sw=R()<.5,a=sw?p[1]:p[0],b=sw?p[0]:p[1];const n=ri(10,14);const its=[T(b,9)];for(let k=0;k<n;k++)its.push(D(a,9));
  m={kind:'find',prompt:`모두 ${a} 인데, 하나만 다른 그림이 있어요. 찾아봐요!`,list:[b],items:its,hideList:1};break}
 case 3:m=hiddenN(theme,L,3,12,[8,9],[8,10]);break;
 case 4:{const e=pick(th.items.filter(x=>!['🌊','✨','💧','💫','🌟','⭐'].includes(x))),n=ri(10,13),h=pick(HUES);const its=[T(e,9,{h})];for(let k=0;k<n;k++)its.push(D(e,9));
  m={kind:'find',prompt:`${e} 중에 색깔이 다른 하나를 찾아요`,list:[e],items:its,hideList:1};break}
 case 5:case 10:m=diff(theme,L,L===5?3:5);break;
 case 6:m=hiddenN(theme,L,5,16,[7,8],[7,9]);break;
 case 7:{const e=pick(DIRT[theme]),n=ri(9,12);const its=[T(e,9,{fl:1})];for(let k=0;k<n;k++)its.push(D(e,9));
  m={kind:'find',prompt:`모두 같은 쪽을 보고 있는데, 하나만 반대쪽을 보고 있어요`,list:[e],items:its,hideList:1};break}
 case 8:{const pool=shuffle(th.items),n=ri(6,9);const its=pool.slice(0,n).map((e,k)=>k===0?T(e,10):D(e,10));
  m={kind:'miss',prompt:'잘 보고 기억해요. 무엇이 사라졌을까요?',items:its,list:[pool[0]],hideList:1};break}
 case 9:{const N=ri(5,8),pool=shuffle(th.items);const its=[];for(let n=1;n<=N;n++)its.push(T(String(n),7,{num:1,c:pick(COLORS),rot:ri(-25,25)}));
  for(let k=0;k<12;k++)its.push(D(pool[k%pool.length],ri(8,10)));
  m={kind:'find',ordered:1,prompt:`숫자 1부터 ${N}까지 순서대로 찾아요`,list:Array.from({length:N},(_,k)=>String(k+1)),items:its};break}
 case 11:{const cs=Object.keys(COND),c=cs[(i+L)%cs.length];const yes=shuffle(Object.keys(TAG).filter(e=>tagOf(e,c)===1)),no=shuffle(Object.keys(TAG).filter(e=>tagOf(e,c)===0));
  const n=Math.min(yes.length,ri(3,5));const its=yes.slice(0,n).map(e=>T(e,9));no.slice(0,ri(9,12)).forEach(e=>its.push(D(e,9)));
  m={kind:'find',prompt:`${COND[c]}${c==='m'?'를':'을'} 모두 찾아요 (${n}개)`,list:yes.slice(0,n),cond:c,items:its,hideList:1,countOnly:1};break}
 case 12:m=hiddenN(theme,L,8,18,[6,7],[6,8]);break;
 case 13:{// 보기와 똑같은 것 하나: 다른 것들은 방향·색·크기 중 하나가 달라요
  const e=pick(DIRT[theme]),base={rot:pick([-20,0,20]),fl:R()<.5?1:0,h:0,s:9};const vs=[];
  const vary=[{fl:1-base.fl},{h:pick(HUES)},{rot:-base.rot||25},{s:6},{fl:1-base.fl,h:pick(HUES)},{h:pick(HUES),s:6}];
  for(let k=0;k<ri(8,10);k++){const v=Object.assign({},base,vary[k%vary.length]);if(v.rot===base.rot&&v.fl===base.fl&&v.h===base.h&&v.s===base.s)continue;vs.push(D(e,v.s,{rot:v.rot,fl:v.fl,h:v.h}))}
  m={kind:'find',prompt:'보기와 방향·색깔·크기가 모두 똑같은 그림을 찾아요',show:e,showSty:{rot:base.rot,fl:base.fl,h:0},list:[e],items:[T(e,9,{rot:base.rot,fl:base.fl}),...vs],hideList:1};break}
 case 14:m=hiddenN(theme,L,6,34,[5,6],[5,7]);m.dense=1;break;
 case 15:m=i%2?diff(theme,L,6):hiddenN(theme,L,7,26,[5,7],[5,8]);if(!(i%2))m.dense=1;break;
 }
 m.theme=theme;return m}

function diff(theme,L,k){const pool=shuffle(THEMES[theme].items);const n=k+ri(6,9);const its=pool.slice(0,n).map(e=>D(e,ri(8,10),L>=10?{rot:ri(-20,20)}:{}));
 const kinds=shuffle(['gone','swap','color','flip','size','gone','swap','color']);const ch=[];
 const idx=shuffle(its.map((_,j)=>j)).slice(0,k);
 idx.forEach((j,q)=>{const it=its[j];let ty=kinds[q%kinds.length];if(ty==='flip'&&!DIR.includes(it.e))ty='color';
  const c={i:j,ty};if(ty==='swap')c.e=pool[n+q]||pick(PAIRS)[0];if(ty==='color')c.h=pick(HUES);if(ty==='size')c.s=Math.round(it.s*0.55);
  it.t=1;it.r=rad(it.s);ch.push(c)});
 const lab={gone:'사라진 물건',swap:'바뀐 물건',color:'색이 바뀐 물건',flip:'방향이 바뀐 물건',size:'크기가 바뀐 물건'};
 return {kind:'diff',prompt:`두 그림에서 다른 곳 ${k}군데를 찾아요`,items:its,changes:ch,list:ch.map(c=>lab[c.ty])}}

const out=[];const seen=new Set();let fails=0;
for(let L=1;L<=15;L++){let made=0,att=0;
 while(made<10){att++;if(att>400)throw new Error('gen fail L'+L);
  const m=make(L,made+att*13);const placed=place(m.items,{mul:m.dense?0.72:0.9});if(!placed){fails++;continue}
  m.items=placed;
  // 검증
  const tg=m.items.filter(x=>x.t);let bad=false;
  for(const t of tg){for(const o of m.items){if(o===t)continue;if(Math.hypot(o.x-t.x,o.y-t.y)<t.r+1){bad=true}}
   if(t.x-t.s/2<0||t.x+t.s/2>W||t.y-t.s/2<0||t.y+t.s/2>H)bad=true}
  if(m.kind==='find'&&!m.ordered&&!m.cond&&m.list.length>1&&new Set(m.list).size!==m.list.length)bad=true;
  if(m.kind==='find'&&!m.ordered&&!m.cond&&!m.hideList){const te=new Set(tg.map(t=>t.e));if(m.items.some(o=>!o.t&&te.has(o.e)))bad=true}
  if(L===1&&m.items.filter(o=>o.e===m.show).length!==1)bad=true;
  if(L===2||L===4||L===7){const odd=tg[0];const same=m.items.filter(o=>o.e===odd.e&&!!o.fl===!!odd.fl&&(o.h||0)===(odd.h||0));if(same.length!==1)bad=true}
  if(L===13){const t=tg[0];const same=m.items.filter(o=>o.e===t.e&&!!o.fl===!!t.fl&&(o.h||0)===(t.h||0)&&(o.rot||0)===(t.rot||0)&&o.s===t.s);if(same.length!==1)bad=true}
  if(m.cond){if(m.items.some(o=>!o.t&&tagOf(o.e,m.cond)!==0)||tg.some(o=>tagOf(o.e,m.cond)!==1))bad=true}
  const sig=L+':'+m.items.map(o=>o.e+(o.t?'*':'')).join('')+(m.changes||[]).map(c=>c.ty).join('');
  if(bad||seen.has(sig)){fails++;continue}seen.add(sig);
  made++;m.id=`hid-${String(L).padStart(2,'0')}-${String(made).padStart(2,'0')}`;m.L=L;m.title=`${THEMES[m.theme].name} · ${NAMES[L]} ${made}`;
  m.items.forEach(o=>{Object.keys(o).forEach(k=>{if(o[k]===0&&k!=='x'&&k!=='y')delete o[k]})});
  out.push(m)}}
const themes={};for(const k of TK)themes[k]={name:THEMES[k].name};
const js='/* 자동 생성: node tools/gen-hidden.js — 직접 고치지 말고 생성기를 고쳐요 */\nwindow.LEARN_DATA=window.LEARN_DATA||{};\nwindow.LEARN_DATA.hidden='+JSON.stringify({names:NAMES,themes,missions:out})+';\n';
fs.writeFileSync(path.join(__dirname,'../learn/data/hidden.js'),js);
const by={};out.forEach(m=>by[m.L]=(by[m.L]||0)+1);
const tc={};out.forEach(m=>tc[m.theme]=(tc[m.theme]||0)+1);
console.log('missions',out.length,'by level',JSON.stringify(by),'themes',JSON.stringify(tc),'rejected',fails,'bytes',js.length);
