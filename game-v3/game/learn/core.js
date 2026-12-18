/* 학습 왕국 공통 엔진
   - 학습 별(스테이지별 최고 기록) · 코인 지급(최초 달성 / 반복 놀이 / 복습) · 중복 지급 방지 · 저장 검증
   - 미니게임 8종 등록, 허브 화면, 단계 지도, 게임 화면 틀, 결과 화면, 10문제 도전 엔진
   - 적응형 추천, 오답 노트, 학습 시간 기록, 설정(효과음·배경음악·음성·차분한 화면), 부모용 대시보드
   index.html이 window.BP(브리지)를 열어 주고, 이 파일은 BP를 통해서만 기존 앱(코인·RPG·저장)에 접근한다. */
(function(){
'use strict';
const LEARN=window.LEARN={games:{},order:[],data:{}};
const B=()=>window.BP;
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd=n=>Math.floor(Math.random()*n);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rng(seed){let a=seed>>>0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const pick=(r,a)=>a[Math.floor(r()*a.length)];
const sh=(r,a)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
LEARN.u={esc,rnd,shuffle,clamp,rng,pick,sh};

/* ---------- 경제 규칙 (README에 같은 내용) ---------- */
const ECON={ACH:20,REP:2,REP_CAP:150,REV:10,REV_MAX:5};
LEARN.ECON=ECON;

/* ---------- 저장 구조: S.learn (기존 저장 brainpark-v2에 learn 키만 추가) ---------- */
const DEF_OPT={sfx:.8,bgm:.3,voice:true,calm:false,allOpen:false};
function today(){return B().today()}
function st(){
 const S=B().S;let d=S.learn;
 if(!d||typeof d!=='object'||d.v!==1)d=S.learn={v:1};
 d.opt=Object.assign({},DEF_OPT,d.opt&&typeof d.opt==='object'?d.opt:{});
 ['g','paid','wrong','days','rew'].forEach(k=>{if(!d[k]||typeof d[k]!=='object'||Array.isArray(d[k]))d[k]={}});
 if(!Array.isArray(d.ledger))d.ledger=[];
 if(!d.daily||d.daily.day!==today()){
  // 지난 날의 반복·복습 지급 키는 정리 (최초 달성 키 a:는 영원히 유지)
  Object.keys(d.paid).forEach(k=>{if((k[0]==='p'||k[0]==='r'||k[0]==='h')&&!k.includes(today()))delete d.paid[k]});
  d.daily={day:today(),rep:0,rev:0};
 }
 return d;
}
function gs(id){const d=st();let g=d.g[id];
 if(!g||typeof g!=='object')g=d.g[id]={};
 const def={best:{},hist:[],sess:{},stats:{q:0,fc:0,fin:0,hints:0,tries:0,plays:0,sec:0},streak:{g:0,f:0},types:{},cur:0,firstAcc:{}};
 for(const k in def)if(g[k]==null||typeof g[k]!==typeof def[k])g[k]=def[k];
 return g}
LEARN.st=st;LEARN.gs=gs;
function save(){B().save()}
/* 저장 검증: 저장 후 다시 읽어 코인·기록이 같은지 확인. 다르면 한 번 더 저장 */
function saveVerified(check){
 save();
 try{const raw=JSON.parse(localStorage.getItem(B().KEY)||'null');
  if(!raw||raw.coins!==B().S.coins||!check(raw)){save();const raw2=JSON.parse(localStorage.getItem(B().KEY)||'null');return !!(raw2&&raw2.coins===B().S.coins&&check(raw2))}
  return true}catch(e){return false}
}

/* ---------- 소리: 효과음 · 배경음악 · 음성 ---------- */
let AC=null,master=null;
function ac(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();return AC}catch(e){return null}}
function beep(f,t0,d,type,v,bus){const S=B().S,o=st().opt;if(!S.sound)return;const vol=bus==='bgm'?o.bgm:o.sfx;if(!(vol>0))return;const c=ac();if(!c)return;
 try{const os=c.createOscillator(),g=c.createGain(),t=c.currentTime+t0;os.type=type||'triangle';os.frequency.value=f;g.gain.setValueAtTime(Math.max(.0002,(v||.12)*vol),t);g.gain.exponentialRampToValueAtTime(.0001,t+d);os.connect(g);g.connect(c.destination);os.start(t);os.stop(t+d+.05)}catch(e){}}
const SFX_BASE={mem:1,shp:.9,det:.8,sci:1.1,en:1.2,ko:1.05,lg:.95,hid:1.15};
let curTheme='mem';
function sfx(k){const m=SFX_BASE[curTheme]||1;
 if(k==='ok'){beep(660*m,0,.12);beep(990*m,.08,.2)}
 else if(k==='bad'){beep(220,0,.18,'square',.06);beep(160,.12,.3,'square',.06)}       // 땡
 else if(k==='flip')beep(560*m,0,.06,'sine',.08);
 else if(k==='tap')beep(440*m,0,.05,'sine',.06);
 else if(k==='star'){[784,988,1175,1568].forEach((f,i)=>beep(f*m,i*.07,.18,'triangle',.09))}
 else if(k==='win'){[523,659,784,1047,1319].forEach((f,i)=>beep(f*m,i*.1,.26))}
 else if(k==='unlock'){[392,523,659,784].forEach((f,i)=>beep(f,i*.12,.3,'sine',.1))}
 else if(k==='coin'){beep(988,0,.08,'square',.05);beep(1319,.07,.2,'square',.05)}
}
LEARN.sfx=sfx;
/* 게임별 배경음악: 오음계 멜로디를 아주 작게 반복 (끄기·볼륨 조절 가능) */
const BGM={mem:[72,76,79,76,74,77,81,77],shp:[67,69,72,74,72,69,67,64],det:[62,65,69,65,64,67,71,67],sci:[72,74,79,74,76,81,79,76],en:[76,79,84,79,77,81,84,81],ko:[69,72,76,72,71,74,79,74],lg:[64,67,71,67,62,66,69,66],hid:[74,77,81,79,77,74,72,74],hub:[72,76,79,84,79,76,74,79]};
let bgmT=0;
function bgmStart(th){bgmStop();const S=B().S;if(!S.sound||!(st().opt.bgm>0))return;const seq=BGM[th]||BGM.hub;let i=0;const step=()=>{const n=seq[i%seq.length],f=440*Math.pow(2,(n-69)/12);beep(f,0,.5,'sine',.05,'bgm');if(i%4===0)beep(f/2,0,.9,'triangle',.035,'bgm');i++};bgmT=setInterval(step,430)}
function bgmStop(){if(bgmT)clearInterval(bgmT);bgmT=0}
LEARN.bgmStop=bgmStop;
function speak(t,lang){const S=B().S;if(!S.sound||!st().opt.voice||!t)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(String(t).replace(/<[^>]+>/g,''));u.lang=lang||'ko-KR';u.rate=lang&&lang.startsWith('en')?.85:1;u.pitch=1.1;speechSynthesis.speak(u)}catch(e){}}
LEARN.speak=speak;

/* ---------- 그래픽 리소스: 교체 가능한 에셋 구조 ----------
   LEARN_ASSETS['키']에 이미지 주소를 넣으면 기본 그림(이모지·SVG) 대신 그 이미지를 쓴다. 필요한 키 목록은 README 참고 */
/* assets/loader.js(BP_LOAD)가 화면에 나온 그림만 차례로 받아서, 받으면 임시 그림 자리(span.bpa)를 <img>로 바꾼다. 못 받으면 임시 그림 그대로 */
const BPL=window.BP_LOAD||{url:k=>(window.LEARN_ASSETS||{})[k]||''};
LEARN.img=(key,fallback,cls)=>BPL.url(key)?`<span class="bpa" data-bpk="${esc(key)}"${cls?` data-cls="${esc(cls)}"`:''}>${fallback}</span>`:fallback;
/* 그림 파일을 못 불러오면 기본 그림으로 바꾸고 목록에 남긴다 (tests/assets.test.js가 확인) */
LEARN.imgFail=el=>{(window.BP_ASSET_FAIL=window.BP_ASSET_FAIL||[]).push(el.dataset.key);const t=document.createElement('template');t.innerHTML=el.dataset.fb||'';el.replaceWith(t.content)};
LEARN.hasAsset=k=>!!BPL.url(k);
LEARN.assetUrl=k=>BPL.url(k);

/* 부엉이 박사 SD 캐릭터 + 게임별 소품 */
const ACC={
 mem:'<rect x="62" y="62" width="22" height="30" rx="4" fill="#7b5cff" stroke="#2b2140" stroke-width="3" transform="rotate(14 73 77)"/><text x="73" y="84" font-size="14" text-anchor="middle" fill="#fff" transform="rotate(14 73 77)">?</text>',
 shp:'<path d="M18 22q32-26 64 0v6H18z" fill="#ffcf4a" stroke="#2b2140" stroke-width="3"/><rect x="44" y="6" width="12" height="10" rx="3" fill="#ffcf4a" stroke="#2b2140" stroke-width="3"/>',
 det:'<path d="M16 26q34-30 68 0l-6 4q-28-14-56 0z" fill="#9a6b3f" stroke="#2b2140" stroke-width="3"/><path d="M28 18q22-18 44 0" fill="#b8865a" stroke="#2b2140" stroke-width="3"/><circle cx="82" cy="78" r="10" fill="#cfefff" stroke="#2b2140" stroke-width="3"/><path d="M75 86l-10 10" stroke="#2b2140" stroke-width="5" stroke-linecap="round"/>',
 sci:'<rect x="20" y="30" width="60" height="10" rx="5" fill="#5a6b7a" stroke="#2b2140" stroke-width="2"/><circle cx="35" cy="35" r="9" fill="#aee6ff" stroke="#2b2140" stroke-width="3"/><circle cx="65" cy="35" r="9" fill="#aee6ff" stroke="#2b2140" stroke-width="3"/><path d="M80 70l8 20h-16z" fill="#7cffb0" stroke="#2b2140" stroke-width="3"/>',
 en:'<path d="M22 18l28-12 28 12-28 12z" fill="#2b2140"/><path d="M36 24v10q14 8 28 0V24" fill="#3b3060"/><path d="M78 18v16" stroke="#ffcf4a" stroke-width="3"/><circle cx="78" cy="36" r="3" fill="#ffcf4a"/>',
 ko:'<path d="M50 -8l20 34H30z" fill="#7b5cff" stroke="#2b2140" stroke-width="3"/><path d="M24 28q26-8 52 0" fill="none" stroke="#2b2140" stroke-width="4"/><path d="M50 6l3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z" fill="#ffcf4a"/><path d="M84 60l8-22" stroke="#8b5a2b" stroke-width="4" stroke-linecap="round"/><circle cx="92" cy="36" r="4" fill="#ffcf4a"/>',
 lg:'<path d="M30 20l6-14 14 10 14-10 6 14z" fill="#ffcf4a" stroke="#2b2140" stroke-width="3"/><rect x="78" y="64" width="14" height="20" rx="4" fill="#ffe27a" stroke="#2b2140" stroke-width="3"/><path d="M85 60v4" stroke="#2b2140" stroke-width="3"/>',
 hid:'<path d="M14 26q36-24 72 0l-8 4q-28-10-56 0z" fill="#8fbf5a" stroke="#2b2140" stroke-width="3"/><ellipse cx="50" cy="16" rx="20" ry="9" fill="#a8d672" stroke="#2b2140" stroke-width="3"/><circle cx="76" cy="80" r="7" fill="#444" stroke="#2b2140" stroke-width="2"/><circle cx="88" cy="80" r="7" fill="#444" stroke="#2b2140" stroke-width="2"/>'
};
LEARN.owl=(role,cls)=>`<svg class="owl lowl ${cls||''}" viewBox="0 -10 100 110" aria-hidden="true"><use href="#owl"/>${ACC[role]||''}</svg>`;

/* 반짝이 · 황금 파티클 · 별 날아가기 */
function calm(){const c=!!(st().opt.calm||matchMedia('(prefers-reduced-motion: reduce)').matches);document.body.classList.toggle('calm',c);return c}
LEARN.calm=calm;
function goldBurst(x,y,n){if(calm())return;const w=document.createElement('div');w.className='lgold';w.style.left=x+'px';w.style.top=y+'px';
 w.innerHTML=Array.from({length:n||22},(_,i)=>{const a=i/(n||22)*Math.PI*2+Math.random()*.3,r=60+Math.random()*90;return `<i style="--dx:${Math.cos(a)*r}px;--dy:${Math.sin(a)*r}px;animation-delay:${(Math.random()*.12).toFixed(2)}s">${i%3?'✦':'★'}</i>`}).join('');
 document.body.appendChild(w);setTimeout(()=>w.remove(),1300)}
LEARN.goldBurst=goldBurst;
function flyStar(fromEl){const t=$('#starCount');if(!fromEl||!t||calm())return;const a=fromEl.getBoundingClientRect(),b=t.getBoundingClientRect();const s=document.createElement('div');s.className='lfly';s.textContent='★';s.style.left=(a.left+a.width/2)+'px';s.style.top=(a.top+a.height/2)+'px';s.style.setProperty('--tx',(b.left-a.left-a.width/2)+'px');s.style.setProperty('--ty',(b.top-a.top-a.height/2)+'px');document.body.appendChild(s);setTimeout(()=>s.remove(),900)}
LEARN.flyStar=flyStar;
const fxAt=el=>{if(!el)return;const r=el.getBoundingClientRect();goldBurst(r.left+r.width/2,r.top+r.height/2,14)};
LEARN.fxAt=fxAt;

/* ---------- 게임 등록 ---------- */
// def: {id,name,area,color,role,levels,units(레벨당 스테이지 수),pass(다음 단계를 여는 조건),unitCount(L),unitName(L,i),start(ctx),about,howto}
LEARN.register=def=>{def.units=def.units||1;def.levels=def.levels||15;LEARN.games[def.id]=def};
const ORDER=['mem','shp','det','sci','en','ko','lg','hid'];
const defs=()=>ORDER.map(k=>LEARN.games[k]).filter(Boolean);

const startLevel=()=>{const a=B().S.age||6;return clamp(a-5,1,5)};
LEARN.startLevel=startLevel;
const ukey=(L,i)=>i==null?String(L):`${L}-${i}`;
LEARN.ukey=ukey;
function unitCount(def,L){return def.unitCount?def.unitCount(L):def.units}
function levelStars(def,L){const g=gs(def.id);if(def.units===1)return g.best[ukey(L)]||0;let s=0;for(let i=0;i<unitCount(def,L);i++)s+=g.best[ukey(L,i)]||0;return s}
function levelMax(def,L){return def.units===1?3:unitCount(def,L)*3}
function levelPassed(def,L){const g=gs(def.id);if(def.units===1)return (g.best[ukey(L)]||0)>=(def.pass||1);let n=0;for(let i=0;i<unitCount(def,L);i++)if((g.best[ukey(L,i)]||0)>=1)n++;return n>=Math.min(def.pass||3,unitCount(def,L))}
function isOpen(def,L){if(L<1||L>def.levels)return false;if(st().opt.allOpen)return true;if(def.allOpen)return true;if(L<=Math.min(startLevel(),def.levels))return true;if(levelStars(def,L)>0)return true;return levelPassed(def,L-1)}
function gameStars(def){let s=0;for(let L=1;L<=def.levels;L++)s+=levelStars(def,L);return s}
function gameMax(def){let s=0;for(let L=1;L<=def.levels;L++)s+=levelMax(def,L);return s}
LEARN.gameMax=gameMax;
LEARN.totalStars=()=>{try{return defs().reduce((a,d)=>a+gameStars(d),0)}catch(e){return 0}};
LEARN.levelStars=levelStars;LEARN.isOpen=isOpen;

/* ---------- 적응형 추천 ---------- */
// 3번 연속 아주 잘함 → 다음 단계, 2번 연속 실패 → 이전 단계 복습, 힌트 많이 씀 → 기초 설명, 같은 유형 반복 오답 → 맞춤 복습
function recommend(def){
 const g=gs(def.id),h=g.hist.slice(-6);let L=g.cur||startLevel();L=clamp(L,1,def.levels);
 let why='',kind='keep';
 const last=h.slice(-3);
 if(last.length===3&&last.every(x=>x.st===3)&&last[2].L>=L-0){L=clamp(last[2].L+1,1,def.levels);why='3번 연속 아주 잘했어요! 다음 단계에 도전해 봐요.';kind='up'}
 else if(h.length>=2&&h.slice(-2).every(x=>x.st===0)){L=clamp(h[h.length-1].L-1,1,def.levels);why='2번 연속 어려웠어요. 한 단계 아래에서 복습해 봐요.';kind='down'}
 else if(last.length>=2&&last.reduce((a,x)=>a+(x.hints||0),0)>=last.length*2){why='힌트를 많이 썼어요. 사용법과 기초 설명을 먼저 볼까요?';kind='basic'}
 else{ // 아직 별 3개가 아닌 가장 낮은 열린 단계
  for(let l=1;l<=def.levels;l++){if(isOpen(def,l)&&levelStars(def,l)<levelMax(def,l)&&l>=Math.min(startLevel(),def.levels)){L=l;break}}
  why=h.length?'아직 별을 다 모으지 못한 단계예요.':`${B().S.age||6}살 친구에게 추천하는 시작 단계예요.`}
 const weak=Object.entries(g.types).filter(([k,v])=>v>=3).sort((a,b)=>b[1]-a[1])[0];
 if(weak&&kind==='keep'){why+=` '${weak[0]}' 유형을 자주 틀렸어요. 오답 복습을 해 볼까요?`;kind='review'}
 if(!isOpen(def,L)){for(let l=L;l>=1;l--)if(isOpen(def,l)){L=l;break}}
 return {L,why,kind,weak:weak&&weak[0]};
}
LEARN.recommend=recommend;

/* ---------- 학습 시간 · RPG 이용 시간 (화면에 보이는 동안 10초마다) ---------- */
function day(){const d=st();const k=today();let x=d.days[k];if(!x)x=d.days[k]={learn:0,rpg:0,stars:0,plays:0,coins:0,g:{}};
 const ks=Object.keys(d.days).sort();while(ks.length>60)delete d.days[ks.shift()];return x}
LEARN.day=day;
setInterval(()=>{try{if(!B()||!B().S.name||document.visibilityState!=='visible')return;const v=B().view;const lg=v.querySelector('[data-learn-game]');
 if(lg){const x=day(),id=lg.dataset.learnGame;x.learn+=10;x.g[id]=(x.g[id]||0)+10;gs(id).stats.sec+=10;save()}else if(v.querySelector('.rpg')){day().rpg+=10;save()}}catch(e){}},10000);

/* ---------- 보상 확장: 학습 별 칭호 · 펫 · 외형 (데이터) ---------- */
const REWARDS=[
 {id:'t10',n:'새싹 탐험가',k:'칭호',need:10,ic:'🌱'},{id:'pet1',n:'아기 부엉이 펫',k:'펫',need:25,ic:'🦉'},
 {id:'t50',n:'지혜의 기사',k:'칭호',need:50,ic:'🛡️'},{id:'skin1',n:'별빛 망토',k:'캐릭터 외형',need:80,ic:'✨'},
 {id:'t120',n:'학습 왕국의 용사',k:'칭호',need:120,ic:'👑'},{id:'wsk1',n:'무지개 무기 스킨',k:'무기 스킨',need:180,ic:'🌈'},
 {id:'fx1',n:'황금 별 스킬 이펙트',k:'스킬 이펙트',need:250,ic:'🌟'},{id:'pet2',n:'아기 용 펫',k:'펫',need:330,ic:'🐉'},
 {id:'pet3',n:'아기 유니콘 펫',k:'펫',need:450,ic:'🦄'},{id:'skin2',n:'용사의 황금 갑옷',k:'캐릭터 외형',need:550,ic:'🥇'},{id:'wsk2',n:'불꽃 무기 스킨',k:'무기 스킨',need:650,ic:'🔥'},
 {id:'fx2',n:'무지개 스킬 이펙트',k:'스킬 이펙트',need:800,ic:'🌈'},{id:'t1000',n:'두뇌 놀이터의 전설',k:'칭호',need:1000,ic:'🏆'}
];
LEARN.REWARDS=REWARDS;
function checkRewards(){const d=st(),tot=LEARN.totalStars(),neu=[];REWARDS.forEach(r=>{if(tot>=r.need&&!d.rew[r.id]){d.rew[r.id]=Date.now();neu.push(r)}});
 defs().forEach(def=>{const id='m_'+def.id;if(!d.rew[id]&&gameStars(def)>=gameMax(def)&&gameMax(def)>0){d.rew[id]=Date.now();neu.push({id,n:`${def.area} 마스터`,k:'칭호',ic:'🏅'})}});return neu}
LEARN.rewardList=()=>{const d=st();return REWARDS.map(r=>({...r,got:!!d.rew[r.id]})).concat(defs().filter(def=>d.rew['m_'+def.id]).map(def=>({id:'m_'+def.id,n:`${def.area} 마스터`,k:'칭호',ic:'🏅',got:true})))};
/* RPG 꾸미기: 보상 종류 → 꾸미기 칸. 외형만 바꾸고 능력치·공격 숫자는 바꾸지 않는다 */
LEARN.REWARD_SLOT={'칭호':'title','펫':'pet','캐릭터 외형':'skin','무기 스킨':'wskin','스킬 이펙트':'fx'};

/* ---------- 허브 ---------- */
const AREA_ART={
 mem:'<svg viewBox="0 0 120 80"><g class="lflipcard"><rect x="18" y="10" width="38" height="56" rx="8" fill="#fff" stroke="#2b2140" stroke-width="4" transform="rotate(-10 37 38)"/><text x="37" y="48" font-size="26" text-anchor="middle" transform="rotate(-10 37 38)">🐶</text></g><rect x="62" y="10" width="38" height="56" rx="8" fill="#ffcf4a" stroke="#2b2140" stroke-width="4" transform="rotate(9 81 38)"/><text x="81" y="48" font-size="28" text-anchor="middle" font-family="Jua" transform="rotate(9 81 38)">?</text></svg>',
 shp:'<svg viewBox="0 0 120 80"><g stroke="#2b2140" stroke-width="3"><rect x="20" y="12" width="20" height="20" fill="#ff7a2f"/><rect x="40" y="12" width="20" height="20" fill="#ff7a2f"/><rect x="20" y="32" width="20" height="20" fill="#ff7a2f"/><rect x="60" y="12" width="20" height="20" fill="#7b5cff"/><rect x="60" y="32" width="20" height="20" fill="#7b5cff"/><rect x="40" y="32" width="20" height="20" fill="#7b5cff"/><rect x="80" y="32" width="20" height="20" fill="#16a463" class="lbob"/><rect x="20" y="52" width="20" height="20" fill="#fff" stroke-dasharray="4 3"/><rect x="40" y="52" width="20" height="20" fill="#fff" stroke-dasharray="4 3"/></g></svg>',
 det:'<svg viewBox="0 0 120 80"><rect x="22" y="14" width="50" height="58" rx="6" fill="#f4e2c2" stroke="#2b2140" stroke-width="4"/><path d="M30 28h34M30 38h28M30 48h34" stroke="#9a6b3f" stroke-width="3"/><g class="lbob"><circle cx="80" cy="40" r="16" fill="#cfefff" stroke="#2b2140" stroke-width="4"/><path d="M92 52l14 14" stroke="#2b2140" stroke-width="7" stroke-linecap="round"/></g></svg>',
 sci:'<svg viewBox="0 0 120 80"><path d="M48 10h20M52 10v20l-18 34q-3 8 6 8h36q9 0 6-8L64 30V10" fill="#e8f7ff" stroke="#2b2140" stroke-width="4" stroke-linejoin="round"/><path d="M38 56l14-20h16l14 20q3 8-6 8H44q-9 0-6-8z" fill="#5be3a0"/><circle cx="56" cy="50" r="4" fill="#fff" class="lbob"/><circle cx="66" cy="42" r="3" fill="#fff" class="lbob"/></svg>',
 en:'<svg viewBox="0 0 120 80"><rect x="14" y="14" width="56" height="48" rx="10" fill="#fff" stroke="#2b2140" stroke-width="4"/><text x="42" y="50" font-size="30" text-anchor="middle">🍎</text><g class="lbob"><rect x="62" y="34" width="46" height="28" rx="10" fill="#ff4f8b" stroke="#2b2140" stroke-width="4"/><text x="85" y="54" font-size="16" text-anchor="middle" fill="#fff" font-family="Jua">apple</text></g></svg>',
 ko:'<svg viewBox="0 0 120 80"><path d="M60 6l18 30H42z" fill="#7b5cff" stroke="#2b2140" stroke-width="4"/><rect x="30" y="38" width="60" height="34" rx="10" fill="#fff" stroke="#2b2140" stroke-width="4"/><text x="60" y="64" font-size="24" text-anchor="middle" font-family="Jua" fill="#2b2140">가나다</text><text x="98" y="30" font-size="18" class="lbob">✨</text></svg>',
 lg:'<svg viewBox="0 0 120 80"><rect x="10" y="10" width="100" height="62" rx="8" fill="#5a4a8a" stroke="#2b2140" stroke-width="4"/><path d="M20 20h20v20h20V20h20v40" fill="none" stroke="#ffe27a" stroke-width="5" stroke-linejoin="round"/><circle cx="24" cy="54" r="7" fill="#ff7a2f" stroke="#2b2140" stroke-width="3"/><rect x="40" y="48" width="12" height="12" fill="#1d8fef" stroke="#2b2140" stroke-width="3"/><circle cx="64" cy="54" r="7" fill="#ff7a2f" stroke="#2b2140" stroke-width="3"/><text x="88" y="61" font-size="18" font-family="Jua" fill="#fff" class="lbob">?</text></svg>',
 hid:'<svg viewBox="0 0 120 80"><rect x="10" y="10" width="100" height="62" rx="10" fill="#bdf0c6" stroke="#2b2140" stroke-width="4"/><text x="30" y="44" font-size="20">🌳</text><text x="64" y="62" font-size="16">🐞</text><text x="80" y="36" font-size="14">🍄</text><g class="lbob"><circle cx="70" cy="52" r="15" fill="rgba(255,255,255,.4)" stroke="#2b2140" stroke-width="4"/><path d="M81 63l12 12" stroke="#2b2140" stroke-width="6" stroke-linecap="round"/></g></svg>'
};
LEARN.AREA_ART=AREA_ART;

function hub(){
 const S=B().S;bgmStop();curTheme='hub';
 const P=B().RP(),tot=LEARN.totalStars();
 const v=B().view;
 v.innerHTML=`<section class="lhub">
 <div class="say">${LEARN.owl('hub','')}<div class="bubble" id="ask">안녕, ${esc(S.name)}! 학습 왕국에 온 걸 환영해. 놀이를 하면 학습 별이 모이고, 처음 모은 별은 코인이 돼서 몬스터 RPG에서 쓸 수 있어!</div></div>
 <button class="lrpg" id="lrpg"><span class="lrpg-art">${AREA_ART_RPG}</span><span class="lrpg-t"><span class="area">메인 모험 · 기초 수학</span><b>수학 몬스터 RPG</b><span>${P.cls?`Lv ${P.lv} ${esc(B().jobName())} · 초보자의 숲 ${P.cleared}/10단계`:'직업을 골라 모험을 시작해요'} · 🪙 ${S.coins}</span></span><span class="lrpg-go">모험 가기 ▶</span></button>
 ${window.BP2&&BP2.UI?`<button class="lrpg lrpg2" id="lrpg2"><span class="lrpg-art">${AREA_ART_RPG}</span><span class="lrpg-t"><span class="area">새 모험 · 시험판 (따로 저장)</span><b>두뇌 RPG</b><span>미니게임으로 스킬을 쓰는 턴제 사냥 · 나의 왕국</span></span><span class="lrpg-go">왕국 가기 ▶</span></button>`:''}
 <div class="lsum"><span class="chip">학습 별 ★ ${tot}</span>${nextReward(tot)}</div>
 <div class="ltiles">${defs().map(def=>{const r=recommend(def),s=gameStars(def),mx=gameMax(def),sess=Object.keys(gs(def.id).sess||{}).length;return `<button class="ltile" data-g="${def.id}" style="--c:${def.color}">
  ${sess?'<span class="lbadge">이어하기</span>':''}<span class="lart">${AREA_ART[def.id]||''}</span><span class="area">${def.area}</span><b>${def.name}</b>
  <span class="lmeter" aria-label="별 ${s} / ${mx}"><i style="width:${mx?Math.round(s/mx*100):0}%"></i></span><span class="lv">★ ${s}/${mx} · 추천 ${r.L}단계</span></button>`}).join('')}</div>
 <div class="homefoot"><span class="row" style="justify-content:flex-start"><button class="go alt" id="lparent">👪 부모님 대시보드</button><button class="go alt" id="lopt">⚙️ 소리·화면 설정</button></span>
 <span><button class="small" id="who">이름·나이 바꾸기</button><button class="small" id="reset">기록 초기화</button></span></div></section>`;
 v.onclick=e=>{
  const t=e.target.closest('.ltile');if(t){sfx('tap');B().go(()=>levelMap(t.dataset.g));return}
  if(e.target.closest('#lrpg')){B().rpgEnter();return}
  if(e.target.closest('#lrpg2')){sfx('tap');BP2.UI.enter();return}
  if(e.target.closest('#lparent')){pinGate(()=>B().go(dashboard));return}
  if(e.target.closest('#lopt')){optModal();return}
  if(e.target.closest('#who')){B().go(B().setup);return}
  if(e.target.closest('#reset')){B().resetLock();return}
 };
}
LEARN.hub=hub;
LEARN.optModal=()=>optModal();   // Phase 27.5-6: 신규 메인 화면의 보조 메뉴(소리·화면 설정)에서 다시 쓴다
const AREA_ART_RPG='<svg viewBox="0 0 160 100" aria-hidden="true"><ellipse cx="44" cy="90" rx="24" ry="5" fill="rgba(0,0,0,.18)"/><path d="M30 86h28l-3-30H33z" fill="#e5484d" stroke="#2b2140" stroke-width="3.5" stroke-linejoin="round"/><circle cx="44" cy="40" r="20" fill="#ffd9b8" stroke="#2b2140" stroke-width="3.5"/><path d="M24 38q4-22 22-22t20 20q-10-8-22-6t-20 8z" fill="#7a4a2a" stroke="#2b2140" stroke-width="3"/><circle cx="48" cy="42" r="3.5" fill="#2b2140"/><circle cx="58" cy="41" r="3" fill="#2b2140"/><path d="M60 62l26-34" stroke="#dfe6f0" stroke-width="7" stroke-linecap="round"/><path d="M100 88q-6-40 22-42t22 42z" fill="#5fd36a" stroke="#2b2140" stroke-width="3.5"/><circle cx="114" cy="66" r="5" fill="#fff" stroke="#2b2140" stroke-width="2.5"/><circle cx="130" cy="66" r="5" fill="#fff" stroke="#2b2140" stroke-width="2.5"/><circle cx="113" cy="67" r="2.5" fill="#2b2140"/><circle cx="129" cy="67" r="2.5" fill="#2b2140"/></svg>';
function nextReward(tot){const r=REWARDS.find(x=>tot<x.need);return r?`<span class="chip">다음 보상 ${r.ic} ${r.n} · ★ ${r.need-tot}개 더</span>`:'<span class="chip g">모든 학습 보상을 모았어요!</span>'}

/* ---------- 단계 지도 ---------- */
function levelMap(id,showL){
 const def=LEARN.games[id];if(!def)return hub();
 bgmStop();curTheme=id;
 const g=gs(id),r=recommend(def),v=B().view;
 const sel=showL&&def.units>1?showL:null;
 const lvBtn=L=>{const open=isOpen(def,L),s=levelStars(def,L),mx=levelMax(def,L),cnt=unitCount(def,L);
  const st3=def.units===1?`<span class="lst">${'★'.repeat(s)}<s>${'★'.repeat(3-s)}</s></span>`:`<span class="lst2">★ ${s}/${mx}</span>`;
  return `<button class="llv${open?'':' lock'}${L===r.L?' rec':''}${cnt?'':' empty'}" data-l="${L}" ${open&&cnt?'':'aria-disabled="true"'}><span class="no">${L}</span>${open?'':'<span class="lk">🔒</span>'}${L===r.L&&open?'<span class="lrec">추천</span>':''}<b>${esc(def.levelName?def.levelName(L):`${L}단계`)}</b>${cnt?st3:'<span class="lst2">준비 중</span>'}${g.sess[L]?'<span class="lres">이어하기</span>':''}</button>`};
 v.innerHTML=`<section class="lmap lsc-${id}" data-learn-map="${id}" style="--c:${def.color}">${scene(id)}
 <div class="rtitle"><h2>${def.name}</h2><button class="back" id="lhome">놀이 목록</button></div>
 <div class="say">${LEARN.owl(id)}<div class="bubble" id="ask">${esc(def.about||'')}</div><button class="replay" id="lrep" aria-label="다시 듣기">다시<br>듣기</button></div>
 <div class="lrecbox"><b>추천: ${r.L}단계</b> <span>${esc(r.why)}</span>${r.kind==='basic'?' <button class="ibtn y" id="lhow">기초 설명 보기</button>':''}${def.review&&def.review.count()>0?` <button class="ibtn g" id="lreview">오답 복습 ${def.review.count()}개</button>`:''}</div>
 <p class="note2">${esc(def.rule||'')} 원하는 단계를 자유롭게 골라도 돼요.</p>
 ${sel?unitList(def,sel):`<div class="llvs">${Array.from({length:def.levels},(_,i)=>lvBtn(i+1)).join('')}</div>`}
 <div class="row"><button class="small" id="lhow2">놀이 방법 보기</button></div></section>`;
 speak(def.about);
 v.onclick=e=>{
  if(e.target.closest('#lhome')){B().go(hub);return}
  if(e.target.closest('#lrep')){speak($('#ask').textContent);return}
  if(e.target.closest('#lhow')||e.target.closest('#lhow2')){howto(def);return}
  if(e.target.closest('#lreview')){B().go(()=>play(def,{L:0,review:true}));return}
  if(e.target.closest('#lback2')){B().go(()=>levelMap(id));return}
  const u=e.target.closest('[data-u]');if(u){const L=+u.dataset.l,i=+u.dataset.u;B().go(()=>play(def,{L,unit:i}));return}
  const b=e.target.closest('.llv');if(!b)return;const L=+b.dataset.l;
  if(!isOpen(def,L)){B().shake(b);speak(`${L-1}단계에서 별을 모으면 열려요.`);return}
  if(!unitCount(def,L)){B().shake(b);speak('이 단계는 아직 준비 중이에요.');return}
  g.cur=L;save();sfx('tap');
  if(def.units>1)B().go(()=>levelMap(id,L));else B().go(()=>play(def,{L}));
 };
}
LEARN.levelMap=levelMap;
function unitList(def,L){const g=gs(def.id),n=unitCount(def,L);
 return `<div class="panel"><h3>${L}단계 · ${esc(def.levelName?def.levelName(L):'')}</h3><div class="lunits">${Array.from({length:n},(_,i)=>{const s=g.best[ukey(L,i)]||0;return `<button class="lunit" data-l="${L}" data-u="${i}"><span class="no">${i+1}</span><b>${esc(def.unitName?def.unitName(L,i):`${i+1}번`)}</b><span class="lst">${'★'.repeat(s)}<s>${'★'.repeat(3-s)}</s></span></button>`}).join('')}</div>
 <div class="row"><button class="go alt" id="lback2">단계 목록</button></div></div>`}
function howto(def){const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="box" style="text-align:left;justify-items:stretch"><h3 style="text-align:center">${esc(def.name)} 놀이 방법</h3><div class="panel">${def.howto||''}</div><button class="go" id="mclose" style="justify-self:center">알겠어요</button></div>`;document.body.appendChild(m);speak(m.querySelector('.panel').textContent);m.onclick=e=>{if(e.target===m||e.target.closest('#mclose'))m.remove()};B().onLeave(()=>m.remove())}
LEARN.howto=howto;

/* 움직이는 배경 (게임별 테마) */
const SCN={
 mem:['🃏','✨','⭐','🃏','💜'],shp:['🔷','🔶','⬛','🔺','🟩'],det:['🔍','👣','❓','🗝️','📜'],sci:['🧪','⚛️','🔭','💡','🌱'],
 en:['🔤','🌍','🎈','💬','⭐'],ko:['✨','📖','🪄','🌙','⭐'],lg:['🚪','🕯️','🔮','🗝️','✨'],hid:['🍃','🔎','🌸','🦋','🌿']};
function scene(id){if(calm())return `<div class="lscene" aria-hidden="true"></div>`;const a=SCN[id]||SCN.mem;return `<div class="lscene" aria-hidden="true">${a.map((e,i)=>`<span style="left:${8+i*19}%;animation-delay:${-i*2.3}s;animation-duration:${11+i*2}s">${e}</span>`).join('')}<i class="lcloud c1"></i><i class="lcloud c2"></i></div>`}
LEARN.scene=scene;

/* ---------- 게임 화면 틀 + 컨텍스트 ---------- */
let pidN=0;
function play(def,o){
 const S=B().S,v=B().view,g=gs(def.id);
 curTheme=def.id;
 const L=o.L,key=o.review?null:ukey(L,def.units>1?o.unit:null);
 const pid=`${today()}:${def.id}:${Date.now().toString(36)}:${(++pidN)}`;
 v.innerHTML=`<section class="lg lsc-${def.id}" data-learn-game="${def.id}" style="--c:${def.color}">${scene(def.id)}
 <div class="lghead"><button class="back" id="lexit" aria-label="그만하고 지도로">← 지도</button><b>${def.name}</b><span class="tag">${o.review?'오답 복습':esc(def.levelName?`${L}단계 · ${def.levelName(L)}`:`${L}단계`)}</span>${def.units>1&&!o.review?`<span class="tag q">${o.unit+1}번</span>`:''}<span id="lhud" class="lhud"></span>
 <button class="ibtn y" id="lhint" hidden>💡 힌트</button><button class="ibtn" id="lsay" aria-label="다시 듣기">🔊 다시 듣기</button></div>
 <div class="say">${LEARN.owl(def.id)}<div class="bubble" id="ask" aria-live="polite"></div></div>
 <div class="lboard" id="lboard"></div></section>`;
 let hintFn=null,lastSay='',lastLang='ko-KR';
 const ctx={def,L,unit:o.unit,key,pid,review:!!o.review,board:$('#lboard'),sess:o.review?null:(g.sess[def.units>1?key:L]||null),done:false,
  ask(t,quiet,lang){const a=$('#ask');if(a)a.innerHTML=t;lastSay=String(t).replace(/<[^>]+>/g,'');lastLang=lang||'ko-KR';if(!quiet)speak(lastSay,lastLang)},
  hud(h){const x=$('#lhud');if(x)x.innerHTML=h},
  hint(fn,label){hintFn=fn;const b=$('#lhint');if(b){b.hidden=!fn;if(label)b.textContent=label}},
  saveSess(obj){if(ctx.review||ctx.done)return;g.sess[def.units>1?key:L]=obj;save()},
  clearSess(){delete g.sess[def.units>1?key:L];save()},
  finish:res=>finish(ctx,res),
  later:(f,ms)=>B().later(f,ms),every:(f,ms)=>B().every(f,ms),onLeave:f=>B().onLeave(f),
  sfx,speak,sayEn:t=>speak(t,'en-US')
 };
 $('#lsay').onclick=()=>speak(lastSay,lastLang);
 $('#lhint').onclick=()=>{if(hintFn)hintFn()};
 $('#lexit').onclick=()=>{bgmStop();try{speechSynthesis.cancel()}catch(e){}B().go(()=>levelMap(def.id,def.units>1&&!o.review?L:null))};
 B().onLeave(bgmStop);
 bgmStart(def.id);
 g.stats.plays++;save();
 if(TEST)window.__LCTX=ctx;
 def.start(ctx);
}
LEARN.play=play;
const TEST=/bptest/.test(location.hash);

/* ---------- 결과 처리: 별 · 코인 · 기록 (중복 지급 방지) ---------- */
// res: {stars 0~3, q 문제 수, fc 첫 시도 정답, fin 최종 정답, tries, hints, detail, qStars(문제별 별), wrongTypes:[], reviewDone}
function finish(ctx,res){
 if(ctx.done)return;ctx.done=true;
 const def=ctx.def,g=gs(def.id),d=st(),S=B().S;
 const stars=clamp(Math.round(res.stars||0),0,3);
 const before=LEARN.totalStars(),wasOpen=isOpen(def,ctx.L+1);
 let ach=0,rep=0,rev=0,hs=0;const lines=[];
 if(!ctx.review){
  const old=g.best[ctx.key]||0;
  for(let k=old+1;k<=stars;k++){const pk=`a:${def.id}:${ctx.key}:${k}`;if(!d.paid[pk]){d.paid[pk]=1;ach+=ECON.ACH}}
  if(stars>old)g.best[ctx.key]=stars;
  const pk=`p:${ctx.pid}`;
  if(!d.paid[pk]){d.paid[pk]=1;rep=clamp(stars*ECON.REP,0,Math.max(0,ECON.REP_CAP-d.daily.rep));d.daily.rep+=rep}
  // 모험 별: 이번 판에서 받은 별만큼 RPG 사냥에 쓸 별이 쌓인다 (같은 판은 한 번만)
  const hk=`h:${ctx.pid}`;if(stars&&!d.paid[hk]){d.paid[hk]=1;hs=stars}
  if(ach)lines.push(`첫 달성 별 ${ach/ECON.ACH}개 · 🪙 +${ach}`);
  if(rep)lines.push(`놀이 보상 · 🪙 +${rep}`);else if(stars&&d.daily.rep>=ECON.REP_CAP)lines.push('오늘의 놀이 보상은 다 받았어요 (첫 달성 보상은 계속 받아요)');
  ctx.clearSess();
  // 기록
  g.hist.push({L:ctx.L,k:ctx.key,st:stars,t:Date.now(),hints:res.hints||0,tries:res.tries||0,q:res.q||0,fc:res.fc||0,fin:res.fin||0});
  if(g.hist.length>80)g.hist.splice(0,g.hist.length-80);
  if(res.q&&g.firstAcc[ctx.key]==null)g.firstAcc[ctx.key]=Math.round((res.fc||0)/res.q*100);
  g.streak=stars===3?{g:g.streak.g+1,f:0}:stars===0?{g:0,f:g.streak.f+1}:{g:0,f:0};
 }else if(res.reviewDone){
  const pk=`r:${ctx.pid}`;if(!d.paid[pk]&&d.daily.rev<ECON.REV_MAX){d.paid[pk]=1;d.daily.rev++;rev=ECON.REV;lines.push(`복습 완료 보상 · 🪙 +${rev}`)}
  const hk=`h:${ctx.pid}`;if(!d.paid[hk]){d.paid[hk]=1;hs=1}
 }
 const s=g.stats;s.q+=res.q||0;s.fc+=res.fc||0;s.fin+=res.fin||0;s.hints+=res.hints||0;s.tries+=res.tries||0;
 (res.wrongTypes||[]).forEach(t=>{g.types[t]=(g.types[t]||0)+1});(res.rightTypes||[]).forEach(t=>{if(g.types[t])g.types[t]=Math.max(0,g.types[t]-1)});
 const coins=ach+rep+rev;
 if(hs){try{B().addHuntStars(hs);lines.unshift(`모험 별 ⭐ +${hs} (가진 모험 별 ${B().RP().hstar}개 · 몬스터 사냥 1번에 ${B().HUNT_COST}개)`)}catch(e){}}
 if(coins){B().addCoins(coins);const why=[ach&&'첫 달성',rep&&'놀이',rev&&'복습'].filter(Boolean).join('+');d.ledger.push({t:Date.now(),g:def.id,k:ctx.key||'복습',n:coins,why});if(d.ledger.length>200)d.ledger.splice(0,d.ledger.length-200)}
 const x=day();x.plays++;x.coins+=coins;x.stars+=Math.max(0,LEARN.totalStars()-before);
 try{B().rpgInit();B().RP().daily.mini++}catch(e){}
 // Phase 19: 펫 경험치·길드 퀘스트 (판 번호로 한 번만)
 try{const pl=B().onLearnDone&&B().onLearnDone({game:def.id,stars,pid:ctx.pid,review:!!ctx.review});if(pl&&pl.length)lines.push(...pl)}catch(e){}
 const neu=checkRewards();
 const ok=saveVerified(raw=>{const l=raw.learn&&raw.learn.g&&raw.learn.g[def.id];return ctx.review||!!(l&&l.best&&(l.best[ctx.key]||0)===(g.best[ctx.key]||0))});
 const unlocked=!ctx.review&&!wasOpen&&isOpen(def,ctx.L+1)&&ctx.L<def.levels;
 resultScreen(ctx,res,stars,{coins,lines,neu,ok,unlocked});
}
LEARN.finish=finish;

function resultScreen(ctx,res,stars,o){
 const def=ctx.def,v=B().view,g=gs(def.id);
 const V=stars===3?['g','아주 잘함!','🏆']:stars===2?['o','성공!','✅']:stars===1?['o','잘했어요!','👍']:['f','아쉬워요, 다시 해 볼까?','💪'];
 const r=recommend(def);
 B().go(()=>{
  v.innerHTML=`<section class="result lsc-${def.id}" data-learn-result="${def.id}" style="--c:${def.color}">${scene(def.id)}
  ${LEARN.owl(def.id,'big')}
  <div class="verdict ${V[0]}"><span aria-hidden="true">${V[2]}</span> ${V[1]}</div>
  ${ctx.review?'':`<div class="bigstars" aria-label="별 ${stars}개">${[1,2,3].map(i=>`<span class="${i<=stars?'on':''}" style="animation-delay:${i*.3}s">★</span>`).join('')}</div>`}
  ${res.qStars!=null?`<div class="lqstars" aria-label="문제 별 ${res.qStars}개">${Array.from({length:res.q||10},(_,i)=>`<i class="${i<res.qStars?'on':''}">★</i>`).join('')}</div>`:''}
  <div class="bubble">${res.detail||''}${stars===0&&!ctx.review?'<br>괜찮아! 실패해도 코인은 그대로야. 다시 하면 그림이 바뀌어요.':''}</div>
  ${o.lines.length?`<div class="lvchange">${o.lines.map(esc).join('<br>')}</div>`:''}
  ${o.unlocked?`<div class="lunlock"><span class="lk">🔓</span> ${ctx.L+1}단계가 열렸어요!</div>`:''}
  ${o.neu.map(x=>`<div class="lunlock">${x.ic} 새 ${esc(x.k)}: <b>${esc(x.n)}</b> <small>(수학 몬스터 RPG 인벤토리에서 꾸밀 수 있어요)</small></div>`).join('')}
  ${o.ok?'':'<div class="lvchange" style="background:#ffdcdc">저장이 잘 안 됐어요. 저장 공간을 확인해 주세요.</div>'}
  ${ctx.review?'':`<p class="note2">이 ${def.units>1?'스테이지':'단계'} 최고 기록 ★${g.best[ctx.key]||0} · ${esc(r.why)}</p>`}
  <div class="row">${ctx.review?'':`<button class="go${stars<3?'':' alt'}" id="lagain">${stars===0?'다시 도전':'한 번 더'}</button>`}${nextBtn(ctx)}<button class="go alt" id="lmap">지도로</button></div></section>`;
  if(stars>=2&&!calm())B().confetti();sfx(stars>=2?'win':'flip');
  later(()=>{const bs=v.querySelectorAll('.bigstars .on');bs.forEach((el,i)=>later(()=>{fxAt(el);sfx('star');flyStar(el)},300*i+200))},200);
  if(o.unlocked)later(()=>sfx('unlock'),1300);
  if(o.coins)later(()=>{sfx('coin');B().topbar()},900);
  speak(`${V[1]} ${ctx.review?'':`별 ${stars}개!`} ${String(res.detail||'').replace(/<[^>]+>/g,'')}`);
  v.onclick=e=>{
   if(e.target.closest('#lagain'))B().go(()=>play(def,{L:ctx.L,unit:ctx.unit}));
   else if(e.target.closest('#lnext')){const n=nextOf(ctx);if(n)B().go(()=>play(def,n))}
   else if(e.target.closest('#lmap'))B().go(()=>levelMap(def.id,def.units>1&&!ctx.review?ctx.L:null));
  };
 });
}
const later=(f,ms)=>B().later(f,ms);
function nextOf(ctx){const def=ctx.def;if(ctx.review)return null;
 if(def.units>1){if(ctx.unit+1<unitCount(def,ctx.L))return {L:ctx.L,unit:ctx.unit+1};if(ctx.L<def.levels&&isOpen(def,ctx.L+1)&&unitCount(def,ctx.L+1))return {L:ctx.L+1,unit:0};return null}
 if(ctx.L<def.levels&&isOpen(def,ctx.L+1)&&unitCount(def,ctx.L+1))return {L:ctx.L+1};return null}
function nextBtn(ctx){const n=nextOf(ctx);if(!n)return '';return `<button class="go" id="lnext">${n.L!==ctx.L?`${n.L}단계로`:'다음 스테이지'} ▶</button>`}

/* 10문제 기준 별: 9~10개 ★3, 7~8개 ★2, 5~6개 ★1, 4개 이하 ★0 */
LEARN.grade10=(c,n)=>{n=n||10;const k=c*10/n;return k>=9?3:k>=7?2:k>=5?1:0};

/* ---------- 10문제 도전 엔진 (영어·한글·규칙의 미궁·복습) ----------
   q: {id,type:'mc'|'order',tag(유형),prompt(html),say(읽어줄 말),sayEn(영어 발음),img(html),choices:[{t:html,v}],answer,expl,
       order:{chips:[...],answer:[...]}}  오답이면 그 문제는 다시 고를 수 없고 정답과 해설을 보여 준 뒤 다음 문제로 */
LEARN.quiz=function(ctx,qs,opt){
 opt=opt||{};
 const sess=ctx.sess&&Array.isArray(ctx.sess.qs)?ctx.sess:null;
 const Q=sess?sess.qs:qs.slice(0,opt.n||10);
 let i=sess?sess.i:0,res=sess?sess.res:[];
 const bd=ctx.board;
 const persist=()=>ctx.saveSess({qs:Q,i,res});
 if(!ctx.review)persist();
 function hud(){ctx.hud(`<span class="chip">${i+1<=Q.length?i+1:Q.length} / ${Q.length}</span><span class="lqstars sm">${res.map(r=>`<i class="${r?'on':'x'}">${r?'★':'✗'}</i>`).join('')}</span>`)}
 function show(){
  if(i>=Q.length)return done();
  const q=Q[i];hud();let locked=false,picked=[];
  const isOrder=q.type==='order';
  bd.innerHTML=`${opt.header?opt.header(i,res,Q.length):''}<div class="lq${opt.cls?' '+opt.cls:''}" data-qid="${esc(q.id)}" data-tag="${esc(q.tag||'')}">
   ${q.img?`<div class="lqimg">${q.img}</div>`:''}
   <div class="lqp">${q.prompt}</div>
   ${q.sayEn?`<button class="ibtn" id="lqen">🔊 발음 듣기</button>`:''}
   ${isOrder?`<div class="lord" id="lord" aria-label="고른 순서"></div><div class="lchips">${q.order.chips.map((c,k)=>`<button class="lchip" data-k="${k}">${c}</button>`).join('')}</div><div class="row"><button class="go alt" id="lundo">하나 빼기</button><button class="go" id="lok" disabled>확인</button></div>`
   :`<div class="lch${q.choices.length>4?' many':''}">${q.choices.map((c,k)=>`<button class="lc" data-k="${k}">${c.t}</button>`).join('')}</div>`}
   <div class="lfb" id="lfb" aria-live="polite"></div></div>`;
  const plain=q.prompt.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');ctx.ask(q.bubble||(q.ask&&q.ask.length<90?q.ask:plain.slice(-90)),true);speak(q.ask||plain);
  if(q.sayEn)later(()=>ctx.sayEn(q.sayEn),opt.enDelay||1600);
  const en=$('#lqen');if(en)en.onclick=()=>ctx.sayEn(q.sayEn);
  function judge(ok,btn){
   if(locked)return;locked=true;res.push(ok?1:0);i++;persist();
   const fb=$('#lfb');
   if(ok){sfx('ok');if(btn){btn.classList.add('right');fxAt(btn);flyStar(btn)}fb.innerHTML=`<div class="lok"><b>✔ 정답!</b> ${q.expl||''}</div>`;if(opt.onRight)opt.onRight(q)}
   else{sfx('bad');if(btn){btn.classList.add('wrong');btn.insertAdjacentHTML('beforeend','<span class="lx">땡!</span>');B().shake(btn)}
    const rb=bd.querySelector(`.lc[data-k="${q.choices?q.choices.findIndex(c=>c.v===q.answer):-1}"]`);if(rb)rb.classList.add('right');
    fb.innerHTML=`<div class="lno"><b>✗ 정답은 ${esc(q.answerText||(q.choices?String(q.choices.find(c=>c.v===q.answer).t).replace(/<[^>]+>/g,''):''))}</b> ${q.explWrong||q.expl||''}</div>`;if(opt.onWrong)opt.onWrong(q)}
   bd.querySelectorAll('.lc,.lchip,#lok,#lundo').forEach(b=>b.disabled=true);
   const en=q.sayEn||q.enAfter;
   if(en){later(()=>ctx.sayEn(en),ok?250:700);fb.insertAdjacentHTML('beforeend',`<div class="row"><button class="ibtn" id="lqen2">🔊 ${esc(en)} 발음 다시 듣기</button>${q.ex?`<span class="lex">${esc(q.ex)}<br><small>${esc(q.exKo||'')}</small></span>`:''}</div>`);$('#lqen2').onclick=()=>ctx.sayEn(en)}
   else speak((ok?'정답! ':'땡! ')+String(ok?(q.expl||''):`정답은 ${q.answerText||''}. ${q.explWrong||q.expl||''}`).replace(/<[^>]+>/g,''));
   fb.insertAdjacentHTML('beforeend',`<div class="row"><button class="go" id="lnextq">${i>=Q.length?'결과 보기':'다음 문제'} ▶</button></div>`);
   $('#lnextq').onclick=()=>{sfx('tap');show()};
   hud();
  }
  bd.onclick=e=>{
   if(locked)return;
   if(isOrder){
    const c=e.target.closest('.lchip');if(c&&!c.disabled){picked.push(+c.dataset.k);c.disabled=true;sfx('tap');upd();return}
    if(e.target.closest('#lundo')){const k=picked.pop();if(k!=null)bd.querySelector(`.lchip[data-k="${k}"]`).disabled=false;upd();return}
    if(e.target.closest('#lok')){const got=picked.map(k=>q.order.chips[k]);const ok=(q.order.accept||[q.order.answer]).some(a=>a.join('|')===got.join('|'));q.answerText=q.order.answer.join(' ');judge(ok,$('#lord'))}
    return}
   const b=e.target.closest('.lc');if(!b)return;const c=q.choices[+b.dataset.k];
   if(!q.answerText)q.answerText=String(q.choices.find(x=>x.v===q.answer).t).replace(/<[^>]+>/g,'');
   judge(c.v===q.answer,b);
  };
  function upd(){$('#lord').innerHTML=picked.map(k=>`<span>${q.order.chips[k]}</span>`).join('');$('#lok').disabled=picked.length!==q.order.chips.length}
 }
 function done(){
  const c=res.reduce((a,b)=>a+b,0);
  const wrongTypes=Q.filter((q,k)=>!res[k]).map(q=>q.tag).filter(Boolean),rightTypes=Q.filter((q,k)=>res[k]).map(q=>q.tag).filter(Boolean);
  const stars=LEARN.grade10(c,Q.length);
  ctx.finish({stars,q:Q.length,fc:c,fin:c,qStars:c,wrongTypes,rightTypes,reviewDone:ctx.review&&Q.length>0,
   detail:opt.detail?opt.detail(c,Q.length):`${Q.length}문제 중 <b>${c}개</b> 정답! (9~10개 ★3 · 7~8개 ★2 · 5~6개 ★1)`});
 }
 show();
};

/* ---------- 부모님 확인 (기존 비밀번호와 같은 0011) ---------- */
function pinGate(ok){
 const lk=$('#lock'),bx=$('#lockBox');
 const close=()=>{lk.hidden=true;bx.innerHTML='';lk.onclick=null;bx.onclick=bx.onkeydown=null};
 bx.innerHTML=`<h3>🔒 부모님 확인</h3><p>부모님 대시보드는 부모님 비밀번호가 필요해요.</p><input id="p1" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="••••"><div class="err" id="lockErr"></div><div class="row"><button class="go" id="lockOk">확인</button><button class="go alt" id="lockNo">취소</button></div>`;
 lk.hidden=false;$('#p1').focus();
 const go=()=>{if(($('#p1').value||'').trim()===B().PIN){close();ok()}else{$('#lockErr').textContent='비밀번호가 달라요.';$('#p1').value='';B().shake(bx)}};
 bx.onclick=e=>{if(e.target.closest('#lockNo'))close();else if(e.target.closest('#lockOk'))go()};
 bx.onkeydown=e=>{if(e.key==='Enter')go();if(e.key==='Escape')close()};
 lk.onclick=e=>{if(e.target===lk)close()};
}
LEARN.pinGate=pinGate;

/* ---------- 설정 ---------- */
function optModal(){
 const o=st().opt,S=B().S;const m=document.createElement('div');m.className='modal';
 const pct=v=>Math.round(v*100);
 const draw=()=>{m.innerHTML=`<div class="box"><h3>소리·화면 설정</h3><div class="panel" style="width:100%;text-align:left">
 <div class="opt"><span>모든 소리</span><span class="tabs"><button data-o="snd:1" class="${S.sound?'on':''}">켜기</button><button data-o="snd:0" class="${!S.sound?'on':''}">끄기</button></span></div>
 <label class="opt"><span>효과음 크기 ${pct(o.sfx)}%</span><input type="range" min="0" max="100" step="10" value="${pct(o.sfx)}" data-r="sfx"></label>
 <label class="opt"><span>배경음악 크기 ${pct(o.bgm)}%</span><input type="range" min="0" max="100" step="10" value="${pct(o.bgm)}" data-r="bgm"></label>
 <div class="opt"><span>문제·설명 읽어주기</span><span class="tabs"><button data-o="voice:1" class="${o.voice?'on':''}">켜기</button><button data-o="voice:0" class="${!o.voice?'on':''}">끄기</button></span></div>
 <div class="opt"><span>차분한 화면 (흔들림·반짝임 끄기)</span><span class="tabs"><button data-o="calm:1" class="${o.calm?'on':''}">켜기</button><button data-o="calm:0" class="${!o.calm?'on':''}">끄기</button></span></div></div>
 <div class="panel" style="width:100%;text-align:left" id="imgopt"></div>
 <button class="go" id="close">닫기</button></div>`;imgOpt()};
 /* 그림 미리 받기 (선택): 평소에는 화면에 나온 그림만 받아 두고, 원하면 모든 그림을 받아 오프라인에서도 쓴다 */
 let dl=null;const L=window.BP_LOAD;
 const mb=n=>n>=1048576?`${(n/1048576).toFixed(1)}MB`:`${Math.round(n/1024)}KB`;
 async function imgOpt(msg){const el=m.querySelector('#imgopt');if(!el)return;const n=L?L.count():0;
  if(!n){el.innerHTML='<h3 style="margin:0 0 4px">그림</h3><p class="note2" style="margin:0">아직 실제 그림 파일이 없어서 임시 그림(이모지·캔버스)으로 보여요.</p>';return}
  const s=await L.stored();if(!m.isConnected)return;
  el.innerHTML=`<h3 style="margin:0 0 4px">그림 ${n}장</h3><p class="note2" style="margin:0 0 6px">평소에는 화면에 나온 그림만 받아요. 미리 받아 두면 인터넷 없이도 모든 그림이 나와요.<br>받아 둔 그림 ${s.full}장, 최근 본 그림 ${s.run}장${s.quota?` · 저장 공간 ${mb(s.usage)} / ${mb(s.quota)}`:''}</p>
   ${msg?`<p class="note2" id="imgmsg" style="margin:0 0 6px">${msg}</p>`:''}<span class="tabs"><button id="imgall"${dl?' disabled':''}>모두 받기</button>${dl?'<button id="imgstop">멈추기</button>':''}<button id="imgclr"${dl?' disabled':''}>받은 그림 지우기</button></span>`}
 m.addEventListener('click',async e=>{
  if(e.target.closest('#imgall')&&!dl){dl=new AbortController();imgOpt('받는 중…');
   try{const r=await L.downloadAll((d,t)=>{const x=m.querySelector('#imgmsg');if(x)x.textContent=`받는 중… ${d} / ${t}`},dl.signal);dl=null;imgOpt(r.bad?`${r.total-r.bad}장 받음, ${r.bad}장은 못 받았어요 (임시 그림으로 보여요)`:'모두 받았어요!')}
   catch(err){dl=null;imgOpt('받지 못했어요: '+esc(err.message||''))}}
  if(e.target.closest('#imgstop')&&dl){dl.abort();dl=null;imgOpt('멈췄어요')}
  if(e.target.closest('#imgclr')&&!dl){await L.clear();imgOpt('받은 그림을 지웠어요. 필요할 때 다시 받아요.')}});
 draw();document.body.appendChild(m);
 m.onclick=e=>{const b=e.target.closest('[data-o]');if(b){const [k,val]=b.dataset.o.split(':');if(k==='snd'){S.sound=val==='1';B().topbar()}else o[k]=val==='1';document.body.classList.toggle('lcalm',!!o.calm);save();draw();return}
  if(e.target===m||e.target.closest('#close'))m.remove()};
 m.oninput=e=>{const r=e.target.closest('[data-r]');if(r){o[r.dataset.r]=+r.value/100;r.previousElementSibling.textContent=`${r.dataset.r==='sfx'?'효과음':'배경음악'} 크기 ${r.value}%`;save()}};
 m.onchange=()=>sfx('tap');
 B().onLeave(()=>m.remove());
}
LEARN.optModal=optModal;

/* ---------- 부모용 대시보드 ---------- */
function dashboard(){
 const v=B().view,d=st(),S=B().S;bgmStop();
 const days=Object.keys(d.days).sort().slice(-14);
 const mins=s=>Math.round((s||0)/60);
 const rows=defs().map(def=>{const g=gs(def.id),s=g.stats,stars=gameStars(def),mx=gameMax(def);let top=0;for(let L=1;L<=def.levels;L++)if(levelStars(def,L)>0)top=L;
  const acc1=s.q?Math.round(s.fc/s.q*100):null,acc2=s.q?Math.round(s.fin/s.q*100):null,r=recommend(def);
  const weak=Object.entries(g.types).filter(([k,v])=>v>=2).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>k);
  return {def,g,s,stars,mx,top,acc1,acc2,r,weak}});
 const maxDay=Math.max(1,...days.map(k=>(d.days[k].learn||0)+(d.days[k].rpg||0)));
 v.innerHTML=`<section class="ldash">
 <div class="rtitle"><h2>👪 부모님 대시보드</h2><button class="back" id="lhome">닫기</button></div>
 <p class="note2" style="text-align:left">${esc(S.name)} (${S.age}살) · 학습 별 ★ ${LEARN.totalStars()} · 보유 코인 🪙 ${S.coins}. 이 화면은 놀이 기록을 보여 줄 뿐이며 지능이나 발달을 평가하지 않아요. 기록은 이 기기에만 저장돼요.</p>
 <div class="panel"><h3>과목별 성취도</h3><p class="note2" style="text-align:left">막대 = 모은 별 / 전체 별 (콘텐츠가 준비된 단계 기준)</p>
 <div class="lbars">${rows.map(x=>`<div class="lbar"><span class="lbl">${x.def.area}</span><span class="trk"><i style="width:${x.mx?Math.round(x.stars/x.mx*100):0}%;background:${x.def.color}"></i></span><span class="val">★ ${x.stars}/${x.mx}</span></div>`).join('')}</div></div>
 <div class="panel" style="overflow:auto"><h3>과목별 기록</h3><table class="ltable"><thead><tr><th>놀이</th><th>도달 단계</th><th>추천</th><th>최초 정답률</th><th>최종 정답률</th><th>시도</th><th>힌트</th><th>놀이 횟수</th><th>학습 시간</th><th>복습 필요</th></tr></thead><tbody>
 ${rows.map(x=>`<tr><td>${x.def.name}</td><td>${x.top||'-'}</td><td>${x.r.L}단계</td><td>${x.acc1==null?'-':x.acc1+'%'}</td><td>${x.acc2==null?'-':x.acc2+'%'}</td><td>${x.s.tries}</td><td>${x.s.hints}</td><td>${x.g.hist.length}</td><td>${mins(x.s.sec)}분</td><td>${x.weak.map(esc).join(', ')||'-'}</td></tr>`).join('')}</tbody></table></div>
 <div class="panel"><h3>날짜별 이용 시간 (최근 14일)</h3>${days.length?`<div class="ldays">${days.map(k=>{const x=d.days[k];return `<div class="lday"><span class="lbl">${k.slice(5)}</span><span class="trk"><i class="a" style="width:${Math.round((x.learn||0)/maxDay*100)}%"></i><i class="b" style="width:${Math.round((x.rpg||0)/maxDay*100)}%"></i></span><span class="val">학습 ${mins(x.learn)}분 · RPG ${mins(x.rpg)}분 · ★+${x.stars||0}</span></div>`}).join('')}</div><p class="note2" style="text-align:left"><span class="lkey a"></span> 학습 <span class="lkey b"></span> RPG</p>`:'<p class="note2">아직 기록이 없어요.</p>'}</div>
 <div class="panel"><h3>단계별 최고 기록</h3>${rows.map(x=>`<details><summary>${x.def.name} · ★ ${x.stars}</summary><div class="lbest">${Array.from({length:x.def.levels},(_,i)=>{const L=i+1,s=levelStars(x.def,L),mx=levelMax(x.def,L);return `<span title="${L}단계">${L}: ${s}/${mx}${x.g.firstAcc[ukey(L)]!=null?` · 첫 ${x.g.firstAcc[ukey(L)]}%`:''}</span>`}).join('')}</div></details>`).join('')}</div>
 <div class="panel"><h3>오답 노트</h3>${wrongNotes()}</div>
 <div class="panel"><h3>코인 지급 내역 (최근 30건)</h3>${d.ledger.length?`<table class="ltable"><tbody>${d.ledger.slice(-30).reverse().map(l=>`<tr><td>${new Date(l.t).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</td><td>${esc((LEARN.games[l.g]||{}).name||l.g)}</td><td>${esc(l.k)}</td><td>${esc(l.why)}</td><td>🪙 +${l.n}</td></tr>`).join('')}</tbody></table>`:'<p class="note2">아직 없어요.</p>'}
 <p class="note2" style="text-align:left">규칙: 처음 모은 학습 별 1개당 🪙 ${ECON.ACH} (같은 단계 최고 기록이 오를 때 늘어난 별만) · 놀이 1번마다 별×${ECON.REP} (하루 최대 🪙 ${ECON.REP_CAP}) · 오답 복습 완료 🪙 ${ECON.REV} (하루 ${ECON.REV_MAX}번). 실패해도 코인을 빼앗지 않아요.</p></div>
 <div class="panel"><h3>학습 보상</h3><div class="lrew">${LEARN.rewardList().map(r=>`<span class="${r.got?'got':''}">${r.ic} ${esc(r.n)} <small>${esc(r.k)}${r.need?` · ★${r.need}`:''}</small></span>`).join('')}</div></div>
 <div class="panel"><h3>설정</h3><div class="opt"><span>모든 단계 열기 (추천과 상관없이 자유롭게)</span><span class="tabs"><button data-o="1" class="${d.opt.allOpen?'on':''}">켜기</button><button data-o="0" class="${!d.opt.allOpen?'on':''}">끄기</button></span></div></div>
 </section>`;
 v.onclick=e=>{if(e.target.closest('#lhome')){B().go(hub);return}const b=e.target.closest('[data-o]');if(b){d.opt.allOpen=b.dataset.o==='1';save();B().go(dashboard)}};
}
LEARN.dashboard=dashboard;
function wrongNotes(){const d=st();const parts=[];defs().forEach(def=>{if(def.review&&def.review.list){const l=def.review.list();if(l.length)parts.push(`<p style="margin:4px 0"><b>${def.name}</b> · ${l.slice(0,30).map(esc).join(', ')}${l.length>30?` 외 ${l.length-30}개`:''}</p>`)}});return parts.join('')||'<p class="note2">오답이 없어요.</p>'}

/* 오답 노트 저장 도우미: wrong[game][id]={n:틀린 횟수, t:시각, label} */
LEARN.wrongAdd=(gid,id,label)=>{const d=st();const w=d.wrong[gid]=d.wrong[gid]||{};const x=w[id]=w[id]||{n:0,label};x.n++;x.t=Date.now();x.label=label||x.label;save()};
LEARN.wrongDel=(gid,id)=>{const d=st();if(d.wrong[gid]&&d.wrong[gid][id]){delete d.wrong[gid][id];save()}};
LEARN.wrongList=gid=>{const d=st();return Object.entries(d.wrong[gid]||{}).sort((a,b)=>b[1].t-a[1].t)};

document.addEventListener('DOMContentLoaded',()=>{try{document.body.classList.toggle('lcalm',!!(window.BP&&st().opt.calm))}catch(e){}});
})();
