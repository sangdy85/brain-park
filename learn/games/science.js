/* 4. 꼬마 과학자 — 기초 과학 (8단계 × 주제 5개 = 40주제, 데이터: learn/data/science.js)
   흐름: ① 과학 이야기 → ② 원리 애니메이션 → ③ 결과 예측(★) → ④ 직접 실험 → ⑤ 미션(★) → ⑥ 이해도 평가와 해설(★) */
(function(){
const LEARN=window.LEARN,{esc,shuffle}=LEARN.u;
const T=()=>(window.LEARN_DATA||{}).science||[];
const byL=L=>T().filter(t=>t.L===L);
const NAMES=['','생활 속 과학','관찰하는 과학','힘과 소리','생명과 순환','도구와 빛','하늘을 나는 과학','에너지와 우주','지구와 안전'];
const tone=(f,d)=>{try{if(window.BP&&BP.tone)BP.tone(f,0,d||.4)}catch(e){}};
const r1=x=>Math.round(x*10)/10;
/* ── 조작 실험 모델: 값은 버튼으로 고르고, run()이 결과를 계산. ok = 미션 성공 ── */
const SIM={
 shadow:{ps:[{k:'a',l:'해의 높이',o:[[15,'아주 낮게'],[30,'낮게'],[45,'중간'],[60,'높게'],[75,'아주 높게']],v:60}],
  calc:p=>{const len=3/Math.tan(p.a*Math.PI/180);return {ok:len>3.05,val:len,msg:`그림자 길이 ${r1(len)}m (나무 키 3m)`}},
  view:(p,r)=>{const a=p.a*Math.PI/180,sx=60-110*Math.cos(a),sy=130-110*Math.sin(a),L=Math.min(230,r.val*20);
   return `<line x1="0" y1="130" x2="300" y2="130" stroke="#6a8f4e" stroke-width="4"/><polygon points="60,130 ${60+L},130 ${60+L},136 60,136" fill="#2b2140" opacity=".55"/><rect x="56" y="80" width="8" height="50" fill="#8a5a2b"/><circle cx="60" cy="74" r="16" fill="#3fae5a"/><line x1="${sx}" y1="${sy}" x2="${60+L}" y2="130" stroke="#ffcf4a" stroke-dasharray="4 4" stroke-width="2"/><circle cx="${sx}" cy="${sy}" r="13" fill="#ffcf4a" stroke="#f0a020" stroke-width="3"/>`}},
 daynight:{ps:[{k:'r',l:'지구 돌리기',o:[[0,'0°'],[60,'60°'],[120,'120°'],[180,'180°'],[240,'240°'],[300,'300°']],v:0}],
  calc:p=>{const day=Math.cos(p.r*Math.PI/180)>0;return {ok:!day,day,msg:day?'우리나라는 지금 낮이에요 ☀️':'우리나라는 지금 밤이에요 🌙'}},
  view:(p,r)=>{const th=(180+p.r)*Math.PI/180,hx=180+52*Math.cos(th),hy=80-52*Math.sin(th);
   return `<rect width="300" height="160" fill="#1c1840"/><circle cx="34" cy="80" r="24" fill="#ffcf4a"/><g class="sspin" style="transform-origin:180px 80px"><circle cx="180" cy="80" r="50" fill="#2f7fe0"/><path d="M180 30a50 50 0 0 0 0 100z" fill="#7cc7ff"/><path d="M180 30a50 50 0 0 1 0 100z" fill="#16305f"/></g><text x="${hx}" y="${hy+7}" font-size="20" text-anchor="middle">🏠</text><text x="180" y="152" font-size="11" fill="#fff" text-anchor="middle">해를 보는 쪽이 낮, 등진 쪽이 밤</text>`}},
 plant:{ps:[{k:'l',l:'빛',o:[[0,'어둠'],[1,'조금'],[2,'알맞게'],[3,'아주 많이']],v:1},{k:'w',l:'물',o:[[0,'안 줌'],[1,'조금'],[2,'알맞게'],[3,'너무 많이']],v:0}],
  calc:p=>{const h=[3,2,4,5][p.l]*[0,0.5,1,0.3][p.w];const ok=h>=4&&p.l>=2&&p.w===2;
   const msg=p.w===0?'물이 없어 싹이 말라 버렸어요.':p.w===3?'물이 너무 많아 뿌리가 숨을 못 쉬어 시들었어요.':p.l===0?'빛이 없어 노랗고 가늘게 웃자랐어요. 양분을 못 만들어 약해요.':`일주일 뒤 키 ${r1(h)}cm${ok?' — 튼튼하게 자랐어요!':''}`;
   return {ok,h,msg}},
  view:(p,r)=>{const H=Math.min(100,r.h*18),col=p.l===0?'#d8d27a':p.w===3?'#a3a35a':'#3fae5a';
   return `<rect width="300" height="160" fill="${['#3a3550','#c9d9e6','#d8f0ff','#fff4c2'][p.l]}"/><circle cx="260" cy="26" r="${p.l*7}" fill="#ffcf4a"/><path d="M110 120h80l-10 36h-60z" fill="#c0703a"/><rect x="110" y="112" width="80" height="10" fill="${p.w===3?'#3a6ea5':'#6b4a2b'}"/><g class="sgrow"><path d="M150 116 L150 ${116-H}" stroke="${col}" stroke-width="5"/>${H>20?`<ellipse cx="138" cy="${120-H*.6}" rx="12" ry="6" fill="${col}"/><ellipse cx="162" cy="${120-H*.8}" rx="12" ry="6" fill="${col}"/>`:''}</g>${[...Array(p.w)].map((_,i)=>`<text x="${40+i*18}" y="40" font-size="16">💧</text>`).join('')}`}},
 state:{ps:[{k:'t',l:'온도',o:[[-20,'-20℃'],[-10,'-10℃'],[0,'0℃'],[20,'20℃'],[50,'50℃'],[100,'100℃'],[110,'110℃']],v:20}],
  calc:p=>{const s=p.t<0?'s':p.t===0?'m':p.t<100?'l':'g';return {ok:s==='s',s,msg:{s:'꽁꽁! 얼음(고체)이 됐어요.',m:'0℃: 얼음과 물이 함께 있어요(녹거나 어는 중).',l:'찰랑찰랑 물(액체)이에요.',g:'보글보글 끓어 수증기(기체)가 돼요.'}[s]}},
  view:(p,r)=>{const c={s:'#bfe8ff',m:'#a6dcff',l:'#5fb6f0',g:'#cfe8f7'}[r.s];
   return `<rect x="40" y="20" width="16" height="120" rx="8" fill="#fff" stroke="#2b2140" stroke-width="3"/><rect x="44" y="${136-Math.max(4,(p.t+20)/130*112)}" width="8" height="${Math.max(4,(p.t+20)/130*112)}" fill="#e8483f"/><path d="M120 50h100v90h-100z" fill="#fff" stroke="#2b2140" stroke-width="4"/><rect x="124" y="${r.s==='g'?110:70}" width="92" height="${r.s==='g'?26:66}" fill="${c}"/>${r.s==='s'||r.s==='m'?'<rect x="140" y="80" width="26" height="22" rx="4" fill="#e9f7ff" stroke="#8cc" /><rect x="176" y="92" width="26" height="22" rx="4" fill="#e9f7ff" stroke="#8cc"/>':''}${r.s==='g'?'<g class="srise"><circle cx="150" cy="40" r="8" fill="#e6eef4"/><circle cx="175" cy="28" r="10" fill="#e6eef4"/><circle cx="195" cy="42" r="7" fill="#e6eef4"/></g>':''}${r.s==='l'?'<path d="M124 76q23-8 46 0t46 0" stroke="#fff" stroke-width="3" fill="none"/>':''}`}},
 sound:{ps:[{k:'L',l:'줄 길이',o:[[1,'아주 짧게'],[2,'짧게'],[3,'길게'],[4,'아주 길게']],v:3},{k:'T',l:'팽팽함',o:[[1,'느슨'],[2,'보통'],[3,'팽팽']],v:1}],
  calc:p=>{const f=Math.sqrt(p.T)/p.L;return {ok:p.L===1&&p.T===3,f,msg:`떨림 빠르기 ${r1(f*100)} — ${f>=1.5?'아주 높은 소리':f>=0.8?'높은 소리':f>=0.45?'중간 소리':'낮은 소리'}`}},
  view:(p,r)=>{const len=60*p.L,w=Math.max(2,Math.round(r.f*8)),amp=10/p.T;let d=`M40 80`;for(let i=1;i<=w*2;i++){d+=` Q${40+len*(i-.5)/(w*2)} ${80+(i%2?-amp:amp)} ${40+len*i/(w*2)} 80`}
   return `<rect x="30" y="60" width="8" height="40" fill="#8a5a2b"/><rect x="${40+len}" y="60" width="8" height="40" fill="#8a5a2b"/><path class="svib" d="${d}" stroke="#7b5cff" stroke-width="3" fill="none"/><text x="20" y="140" font-size="13">♪ 줄이 짧고 팽팽할수록 빨리 떨려요</text>`},
  onRun:r=>tone(220*r.f*2,.6)},
 ramp:{ps:[{k:'u',l:'길',o:[[1,'🧊 얼음'],[2,'🪵 나무'],[4,'🧶 카펫']],v:1},{k:'f',l:'미는 힘',o:[[1,'약하게'],[2,'보통'],[3,'세게']],v:2}],
  calc:p=>{const d=p.f*6/p.u;return {ok:d>=8&&d<=10,d,msg:`${r1(d)}m 가서 멈췄어요${d>=8&&d<=10?' — 깃발 구역 도착!':d<8?' — 조금 모자라요.':' — 너무 멀리 갔어요.'}`}},
  view:(p,r)=>{const X=x=>20+x*13,col={1:'#cdefff',2:'#d9a066',4:'#c86a8a'}[p.u];
   return `<rect x="20" y="110" width="260" height="16" fill="${col}" stroke="#2b2140" stroke-width="2"/><rect x="${X(8)}" y="96" width="${13*2}" height="14" fill="#5ccf7d" opacity=".6"/><text x="${X(9)}" y="92" font-size="16" text-anchor="middle">🚩</text>${[0,5,10,15,20].map(m=>`<text x="${X(m)}" y="142" font-size="10" text-anchor="middle">${m}m</text>`).join('')}<text class="scar" x="${X(Math.min(20,r.d))}" y="108" font-size="24" text-anchor="middle" style="--from:${X(0)-X(Math.min(20,r.d))}px">🚗</text>`}},
 lever:{ps:[{k:'a',l:'받침점 위치(바위에서)',o:[[1,'1칸'],[2,'2칸'],[3,'3칸'],[4,'4칸'],[5,'5칸']],v:4}],
  calc:p=>{const F=6*p.a/(6-p.a);return {ok:F<=2,F,msg:`필요한 힘 ${r1(F)} (내 힘은 2)${F<=2?' — 바위가 번쩍!':''}`}},
  view:(p,r)=>{const X=a=>40+a*36,ang=r.ok?-12:0;
   return `<line x1="0" y1="130" x2="300" y2="130" stroke="#6a8f4e" stroke-width="4"/><polygon points="${X(p.a)},104 ${X(p.a)-14},130 ${X(p.a)+14},130" fill="#9a7b5a" stroke="#2b2140" stroke-width="2"/><g class="slever" style="transform-origin:${X(p.a)}px 102px;--ang:${ang}deg"><rect x="${X(0)}" y="98" width="${36*6}" height="8" fill="#c0703a" stroke="#2b2140" stroke-width="2"/><text x="${X(0)+6}" y="96" font-size="30" text-anchor="middle">🪨</text><text x="${X(6)}" y="92" font-size="22" text-anchor="middle">✋</text></g><text x="150" y="20" font-size="12" text-anchor="middle">힘 = 6 × ${p.a} ÷ ${6-p.a}</text>`}},
 pulley:{ps:[{k:'n',l:'움직도르래 수',o:[[0,'0개'],[1,'1개'],[2,'2개'],[3,'3개']],v:0}],
  calc:p=>{const F=40/2**p.n,rope=2**p.n;const ok=p.n===2;return {ok,F,rope,msg:`필요한 힘 ${F} · 상자를 1m 올리려면 줄을 ${rope}m 당겨요${F>10?' — 힘이 모자라요.':p.n===3?' — 힘은 되지만 줄을 너무 많이 당겨요. 더 적게 당길 방법은?':' — 딱 좋아요!'}`}},
  view:(p,r)=>`<line x1="20" y1="14" x2="280" y2="14" stroke="#2b2140" stroke-width="4"/>${[...Array(p.n+1)].map((_,i)=>`<circle cx="${70+i*50}" cy="30" r="12" fill="#bbb" stroke="#2b2140" stroke-width="3"/>`).join('')}${[...Array(p.n)].map((_,i)=>`<circle cx="${95+i*50}" cy="90" r="12" fill="#ffd75a" stroke="#2b2140" stroke-width="3"/>`).join('')}<rect class="slift" x="${p.n?60:50}" y="104" width="${Math.max(40,p.n*50)}" height="34" fill="#c0703a" stroke="#2b2140" stroke-width="3"/><text x="${p.n?60+Math.max(40,p.n*50)/2:70}" y="127" font-size="14" text-anchor="middle" fill="#fff">40</text><text x="250" y="140" font-size="12" text-anchor="middle">힘 ${r.F}</text>`},
 boat:{ps:[{k:'w',l:'배 넓이',o:[[1,'좁게'],[2,'보통'],[3,'넓게']],v:1},{k:'c',l:'짐 상자',o:[[1,'1개'],[3,'3개'],[5,'5개'],[7,'7개'],[9,'9개']],v:7}],
  calc:p=>{const cap=p.w*3,sink=p.c>cap;return {ok:!sink&&p.c>=7,sink,cap,msg:sink?`꼬르륵! 이 배는 상자 ${cap}개까지만 실을 수 있어요.`:`둥둥 떠요! (최대 ${cap}개)${p.c<7?' 그런데 상자 7개를 실어야 해요.':''}`}},
  view:(p,r)=>{const bw=50+p.w*40,x0=150-bw/2,dep=r.sink?60:Math.min(30,8+p.c/r.cap*22);
   return `<rect y="80" width="300" height="80" fill="#5fb6f0"/><g class="${r.sink?'ssink':''}" transform="translate(0 ${dep-20})"><path d="M${x0} 60h${bw}l-14 26h-${bw-28}z" fill="#c0703a" stroke="#2b2140" stroke-width="3"/>${[...Array(p.c)].map((_,i)=>`<rect x="${x0+8+(i%Math.max(1,Math.floor((bw-16)/18)))*18}" y="${44-Math.floor(i/Math.max(1,Math.floor((bw-16)/18)))*16}" width="16" height="16" fill="#ffd75a" stroke="#2b2140"/>`).join('')}</g><rect y="80" width="300" height="80" fill="#5fb6f0" opacity=".35"/>`}},
 mirror:{ps:[{k:'t',l:'거울 각도',o:[[15,'15°'],[30,'30°'],[45,'45°'],[60,'60°'],[75,'75°']],v:30}],
  calc:p=>{const out=2*p.t;return {ok:out===90,out,msg:`빛이 ${out}° 방향으로 나가요${out===90?' — 별에 맞았어요! ✨':''}`}},
  view:(p,r)=>{const cx=150,cy=120,t=p.t*Math.PI/180,o=r.out*Math.PI/180;
   return `<rect width="300" height="160" fill="#2a2350"/><text x="150" y="22" font-size="22" text-anchor="middle">⭐</text><text x="12" y="${cy+6}" font-size="18">🔦</text><line x1="36" y1="${cy}" x2="${cx}" y2="${cy}" stroke="#ffe066" stroke-width="4"/><line class="sray" x1="${cx}" y1="${cy}" x2="${cx+150*Math.cos(o)}" y2="${cy-150*Math.sin(o)}" stroke="#ffe066" stroke-width="4"/><line x1="${cx-30*Math.cos(t)}" y1="${cy+30*Math.sin(t)}" x2="${cx+30*Math.cos(t)}" y2="${cy-30*Math.sin(t)}" stroke="#cfe8ff" stroke-width="7"/>`}},
 chute:{ps:[{k:'s',l:'낙하산',o:[[0,'없음'],[1,'작게'],[2,'보통'],[3,'크게']],v:0}],
  calc:p=>{const v=[20,10,6,4][p.s];return {ok:v<=5,v,msg:`내려오는 속도 초속 ${v}m — ${v<=5?'달걀이 무사해요! 🥚':'쨍그랑! 너무 빨라요.'}`}},
  view:(p,r)=>`<rect width="300" height="160" fill="#d8f0ff"/><rect x="0" y="140" width="300" height="20" fill="#9bd67c"/><g class="sdrop" style="--dur:${r.v/6}s">${p.s?`<path d="M${150-p.s*14} 40q${p.s*14}-${10+p.s*6} ${p.s*28} 0z" fill="#ff7a9a" stroke="#2b2140" stroke-width="2"/><line x1="${150-p.s*14}" y1="40" x2="150" y2="62" stroke="#2b2140"/><line x1="${150+p.s*14}" y1="40" x2="150" y2="62" stroke="#2b2140"/>`:''}<text x="150" y="78" font-size="20" text-anchor="middle">🥚</text></g>`},
 plane:{ps:[{k:'v',l:'속도',o:[[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5']],v:3},{k:'S',l:'날개 크기',o:[[1,'작게'],[2,'보통'],[3,'크게']],v:1}],
  calc:p=>{const lift=p.v*p.v*p.S,G=30;return {ok:lift>=G,lift,G,msg:`양력 ${lift} / 중력 ${G} — ${lift>=G?'이륙 성공! ✈️':'양력이 모자라 떠오르지 못해요.'}`}},
  view:(p,r)=>{const up=Math.min(60,r.lift*1.2),dn=36,th=p.v*8,dr=p.v*p.v*1.2;
   return `<rect width="300" height="160" fill="#cfeaff"/><rect y="132" width="300" height="28" fill="#7d8b99"/><g class="${r.ok?'stake':''}"><text x="150" y="112" font-size="34" text-anchor="middle">✈️</text><line x1="150" y1="88" x2="150" y2="${88-up}" stroke="#16a463" stroke-width="5" marker-end="url(#ah)"/><line x1="150" y1="116" x2="150" y2="${116+dn*.4}" stroke="#e8483f" stroke-width="5" marker-end="url(#ah)"/><line x1="172" y1="102" x2="${172+th}" y2="102" stroke="#2f7fe0" stroke-width="5" marker-end="url(#ah)"/><line x1="128" y1="102" x2="${128-dr}" y2="102" stroke="#9b51e0" stroke-width="5" marker-end="url(#ah)"/></g><text x="8" y="16" font-size="11"><tspan fill="#16a463">양력↑</tspan> <tspan fill="#e8483f">중력↓</tspan> <tspan fill="#2f7fe0">추력→</tspan> <tspan fill="#9b51e0">항력←</tspan></text>`}},
 rocket:{ps:[{k:'f',l:'엔진 힘',o:[[2,'2'],[4,'4'],[6,'6'],[8,'8'],[10,'10']],v:6},{k:'c',l:'짐',o:[[1,'1개'],[2,'2개'],[3,'3개']],v:3}],
  calc:p=>{const W=3+p.c*2,ok=p.f>W&&p.c===3;return {ok,W,up:p.f>W,msg:`엔진 힘 ${p.f} / 로켓 무게 ${W} — ${p.f>W?(p.c===3?'발사 성공! 🚀':'날아올랐지만 짐 3개를 실어야 해요.'):'무게를 이기지 못해요.'}`}},
  view:(p,r)=>`<rect width="300" height="160" fill="#1c1840"/><rect y="146" width="300" height="14" fill="#555"/><g class="${r.up?'slaunch':''}"><text x="150" y="120" font-size="40" text-anchor="middle">🚀</text><text x="150" y="146" font-size="${10+p.f*2}" text-anchor="middle">🔥</text>${[...Array(p.c)].map((_,i)=>`<rect x="${136+i*10}" y="76" width="8" height="8" fill="#ffd75a"/>`).join('')}</g><text x="10" y="18" font-size="11" fill="#fff">가스를 아래로 → 로켓은 위로 (반작용)</text>`},
 wind:{ps:[{k:'v',l:'바람 세기(초속)',o:[[2,'2m'],[4,'4m'],[6,'6m'],[8,'8m']],v:4},{k:'d',l:'풍차 방향',o:[[1,'바람 쪽'],[0,'옆쪽']],v:0}],
  calc:p=>{const P=p.d?p.v**3:0;const n=Math.min(5,Math.floor(P/100));return {ok:P>=200,P,n,msg:`전기 ${P} → 집 ${n}채 불이 켜져요${p.d?'':' (바람을 옆으로 받아 날개가 돌지 않아요)'}`}},
  view:(p,r)=>`<rect width="300" height="160" fill="#d8f0ff"/><rect y="130" width="300" height="30" fill="#9bd67c"/>${[...Array(Math.min(4,p.v/2))].map((_,i)=>`<text class="swind" x="${10+i*8}" y="${50+i*14}" font-size="16">💨</text>`).join('')}<rect x="118" y="60" width="6" height="72" fill="#eee" stroke="#999"/><g class="${p.d&&r.P?'sspin2':''}" style="transform-origin:121px 58px;--spd:${Math.max(.3,2.4/p.v)}s"><path d="M121 58l-4-36h8z M121 58l34 12-4 8z M121 58l-30 22-5-6z" fill="${p.d?'#fff':'#ddd'}" stroke="#2b2140" stroke-width="2" transform="${p.d?'':'scale(.4 1) translate(180 0)'}"/></g>${[...Array(5)].map((_,i)=>`<text x="${190+i*20}" y="124" font-size="16" opacity="${i<r.n?1:.25}">${i<r.n?'💡':'🏠'}</text>`).join('')}`},
 solar:{ps:[{k:'t',l:'전지판 각도',o:[[0,'0°'],[15,'15°'],[30,'30°'],[45,'45°'],[60,'60°'],[75,'75°'],[90,'90°']],v:15}],
  calc:p=>{const P=Math.round(100*Math.cos(Math.abs(p.t-45)*Math.PI/180));return {ok:P>=99,P,msg:`전기 ${P}%${P>=99?' — 햇빛을 정면으로 받아요!':''}`}},
  view:(p,r)=>{const t=p.t*Math.PI/180,cx=150,cy=120;
   return `<rect width="300" height="160" fill="#11163a"/><circle cx="40" cy="40" r="18" fill="#ffcf4a"/><line x1="52" y1="52" x2="${cx}" y2="${cy-8}" stroke="#ffe066" stroke-dasharray="5 5" stroke-width="2"/><line x1="${cx-40*Math.cos(t)}" y1="${cy-40*Math.sin(t)}" x2="${cx+40*Math.cos(t)}" y2="${cy+40*Math.sin(t)}" stroke="#2f7fe0" stroke-width="9"/><rect x="146" y="${cy}" width="8" height="30" fill="#999"/><rect x="200" y="${150-r.P}" width="18" height="${r.P}" fill="#5ccf7d"/><text x="209" y="40" font-size="11" fill="#fff" text-anchor="middle">${r.P}%</text>`}},
};
LEARN.sciSim=SIM;
/* 물감 섞기 (빛 섞기와 다름) */
const PAINT={R:['빨강','#e8483f'],Y:['노랑','#ffd23f'],B:['파랑','#2f7fe0'],W:['하양','#ffffff']};
const MIX={RY:['주황','#ff8a1f'],BY:['초록','#2fae55'],BR:['보라','#8a4fd0'],RW:['분홍','#ff9fb6'],BW:['하늘색','#9fd4ff'],WY:['연노랑','#fff3a0'],RR:['빨강','#e8483f'],YY:['노랑','#ffd23f'],BB:['파랑','#2f7fe0'],WW:['하양','#fff']};
const mixKey=(a,b)=>[a,b].sort().join('');
const eul=w=>{const c=w.charCodeAt(w.length-1)-0xAC00;return w+(c>=0&&c<11172&&c%28?'을':'를')},iga=w=>{const c=w.charCodeAt(w.length-1)-0xAC00;return w+(c>=0&&c<11172&&c%28?'이':'가')};
LEARN.sciMix=MIX;

function grade(pOk,mOk,qOk){return (pOk?1:0)+(mOk?1:0)+(qOk?1:0)}
LEARN.sciGrade=grade;
LEARN.register({id:'sci',name:'꼬마 과학자',area:'과학',color:'#1d8fef',levels:8,units:5,pass:3,
 unitCount:L=>byL(L).length,unitName:(L,i)=>{const t=byL(L)[i];return t?`${t.e} ${t.t}`:''},
 levelName:L=>NAMES[L],
 about:'과학 이야기를 듣고, 원리를 보고, 결과를 예측한 뒤 직접 실험해서 확인해요.',
 rule:'단계마다 주제 5개. 3개를 마치면 다음 단계가 열려요. 시간 제한은 없어요.',
 howto:'<p>① 이야기 → ② 원리 보기 → ③ 결과 예측 → ④ 직접 실험 → ⑤ 미션 → ⑥ 이해도 확인</p><p>별 3개 = 예측이 맞으면 ★, 미션 성공 ★, 이해도 문제 첫 번에 정답 ★</p><p>“교육용 단순화”는 어려운 계산을 쉽게 바꾼 부분이라는 뜻이에요.</p>',
 start(ctx){
  const tp=byL(ctx.L)[ctx.unit];if(!tp){ctx.board.innerHTML='<p>주제를 찾을 수 없어요.</p>';return}
  const s0=ctx.sess||{};let step=s0.step||'story',pk=s0.pk??null,pOk=!!s0.pOk,mOk=!!s0.mOk,mDone=!!s0.mDone,runs=s0.runs||0,mist=s0.mist||0,hints=s0.hints||0;
  const persist=()=>ctx.saveSess({step,pk,pOk,mOk,mDone,runs,mist,hints});
  const B=ctx.board,$=s=>B.querySelector(s);
  const STEPS=[['story','이야기'],['anim','원리'],['pred','예측'],['exp','실험'],['quiz','평가']];
  const bar=()=>`<div class="lsbar">${STEPS.map(([k,l],i)=>`<span class="${k===step?'on':STEPS.findIndex(x=>x[0]===step)>i?'done':''}">${i+1}. ${l}</span>`).join('')}</div>`;
  const hud=()=>ctx.hud(`<span class="chip">예측 ${pk==null?'·':pOk?'★':'☆'}</span><span class="chip">미션 ${mDone?(mOk?'★':'☆'):'·'}</span>`);
  const note=()=>`<p class="lsnote">🔬 ${esc(tp.note)}</p>`;
  ctx.hint(()=>{hints++;persist();const h={story:tp.story,anim:tp.anim.map(a=>a[3]).join(' '),pred:tp.anim.map(a=>a[3]).join(' '),exp:tp.exp.goal||tp.exp.q||'하나씩 눌러서 실험해 봐요.',quiz:tp.anim[tp.anim.length-1][3]}[step];ctx.ask('💡 '+h)},'💡 원리 다시 듣기');
  function go(s){step=s;persist();hud();({story,anim,pred,exp,quiz}[s]||story)()}
  function story(){B.innerHTML=`<div class="lsci">${bar()}<div class="lsstory"><div class="lsbig">${LEARN.img(`sci.${tp.id}.story`,tp.e)}</div><h3>${esc(tp.t)}</h3><p>${esc(tp.story)}</p><p class="note2">학습 목표: ${esc(tp.goal)}</p></div><div class="row"><button class="go" id="snext">원리 알아보기 →</button></div></div>`;
   ctx.ask(tp.story);$('#snext').onclick=()=>{ctx.sfx('tap');go('anim')}}
  let ai=0;
  function anim(){const a=tp.anim[ai];
   B.innerHTML=`<div class="lsci">${bar()}<div class="lsanim"><div class="lsstage fx-${a[2]}"><span class="sa">${a[0]}</span><span class="sb">${a[1]}</span></div><p class="lsatext">${esc(a[3])}</p><div class="lsdots">${tp.anim.map((_,i)=>`<i class="${i===ai?'on':''}"></i>`).join('')}</div></div>
    <div class="row">${ai>0?'<button class="go alt" id="sprev">← 이전</button>':''}<button class="go" id="snext">${ai<tp.anim.length-1?'다음 →':'예측하러 가기 →'}</button></div></div>`;
   ctx.ask(a[3]);
   $('#snext').onclick=()=>{ctx.sfx('tap');if(ai<tp.anim.length-1){ai++;anim()}else go('pred')};
   const pv=$('#sprev');if(pv)pv.onclick=()=>{ai--;anim()}}
  function mcHtml(q,id){return `<p class="lqp">${esc(q.q)}</p><div class="lch">${q.c.map((t,k)=>`<button class="lc" data-${id}="${k}">${esc(t)}</button>`).join('')}</div><div id="${id}fb"></div>`}
  let pOrd=null,qOrd=null,mOrd=null;
  const shufQ=q=>{const o=shuffle(q.c.map((t,k)=>k));return {q:q.q,c:o.map(k=>q.c[k]),a:o.indexOf(q.a),why:q.why}};
  function pred(){pOrd=pOrd||shufQ(tp.pq);
   B.innerHTML=`<div class="lsci">${bar()}<div class="lspred"><span class="ldstamp blue" style="position:static">결과 예측</span>${mcHtml(pOrd,'p')}<p class="note2">정답은 실험으로 확인해요. 생각한 대로 골라 봐요!</p></div></div>`;
   ctx.ask('실험하기 전에 예측해 봐요. '+tp.pq.q);
   B.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{pk=+b.dataset.p;pOk=pk===pOrd.a;persist();ctx.sfx('tap');b.classList.add('sel');B.querySelectorAll('[data-p]').forEach(x=>x.disabled=true);
    $('#pfb').innerHTML=`<div class="lok">📝 예측 완료! “${esc(pOrd.c[pk])}” — 실험으로 확인해 봐요.</div><div class="row"><button class="go" id="snext">실험실로 →</button></div>`;$('#snext').onclick=()=>go('exp')})}
  /* ── ④ 실험 + ⑤ 미션 ── */
  function exp(){if(mDone)return go('quiz');const k=tp.exp.k;({sort:expSort,seq:expSeq,sim:expSim,mix:expMix,choose:expChoose}[k])()}
  function missionDone(ok,txt){mDone=true;mOk=ok;persist();hud();if(ok){ctx.sfx('win');LEARN.goldBurst(innerWidth/2,innerHeight/2,18)}
   const fb=$('#mfb');if(fb){fb.innerHTML=`<div class="${ok?'lok':'lno'}"><b>${ok?'★ 미션 성공!':'미션 완료'}</b> ${txt||''}</div><div class="row"><button class="go" id="snext">이해도 확인 →</button></div>`;$('#snext').onclick=()=>go('quiz');fb.scrollIntoView({block:'nearest'})}}
  function expSort(){const E=tp.exp,its=E.items,nt=E.test||3;let placed=s0.placed||{},sel=null;
   const testIts=its.slice(0,nt),misIts=its.slice(nt);
   function draw(){const phase=testIts.every((_,i)=>placed[i]!=null)?'mis':'test';
    B.innerHTML=`<div class="lsci">${bar()}<h3 class="lsh">${phase==='test'?'🔬 실험: 물건을 눌러 직접 확인해요':'🎯 미션: 이제 스스로 나눠 봐요! (물건 → 상자 순서로 눌러요)'}</h3>
     <div class="lsbins">${E.bins.map((b,bi)=>`<div class="lsbin" data-b="${bi}"><b>${b[1]} ${esc(b[0])}</b><div>${its.map((it,i)=>placed[i]===bi?`<span class="lsit in" title="${esc(it[1])}">${it[0]}<small>${esc(it[1])}</small></span>`:'').join('')}</div></div>`).join('')}</div>
     <div class="lstray">${its.map((it,i)=>{if(placed[i]!=null)return '';const isT=i<nt;if(phase==='test'&&!isT)return '';return `<button class="lsit${sel===i?' sel':''}" data-i="${i}">${it[0]}<small>${esc(it[1])}</small></button>`}).join('')}</div>
     <div id="sfb2"></div>${phase==='mis'?`<p class="note2">잘못 넣은 횟수 ${mist} (1번까지는 별을 받아요)</p>`:''}<div id="mfb"></div></div>`;
    ctx.ask(phase==='test'?'물건을 하나씩 눌러서 어떻게 되는지 확인해요.':'이제 남은 물건을 알맞은 상자에 넣어요. 물건을 먼저 누르고 상자를 눌러요.');
    B.querySelectorAll('.lstray .lsit').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;ctx.sfx('tap');
     if(i<nt){placed[i]=its[i][2];persist();const it=its[i];draw();const bx=B.querySelector(`.lsbin[data-b="${it[2]}"]`);bx.classList.add('flash');LEARN.fxAt(bx);
      $('#sfb2').innerHTML=`<div class="lok">${it[0]} <b>${esc(it[1])}</b> → ${esc(E.bins[it[2]][0])}! ${esc(it[3])}</div>`;ctx.ask(`${it[1]}: ${E.bins[it[2]][0]}. ${it[3]}`);
      if(testIts.every((_,j)=>placed[j]!=null))later2();return}
     sel=i;B.querySelectorAll('.lstray .lsit').forEach(x=>x.classList.toggle('sel',+x.dataset.i===i))});
    if(phase==='mis')B.querySelectorAll('.lsbin').forEach(bx=>bx.onclick=()=>{if(sel==null||mDone)return;const it=its[sel],bi=+bx.dataset.b;
     if(bi===it[2]){placed[sel]=bi;ctx.sfx('ok');const msg=`${it[0]} ${it[1]} → ${E.bins[bi][0]}. ${it[3]}`;sel=null;persist();draw();$('#sfb2').innerHTML=`<div class="lok">✔ ${esc(msg)}</div>`;
      if(misIts.every((_,j)=>placed[nt+j]!=null))missionDone(mist<=1,`잘못 넣은 횟수 ${mist}번.`)}
     else{mist++;persist();ctx.sfx('bad');bx.classList.add('lshake');setTimeout(()=>bx.classList.remove('lshake'),400);$('#sfb2').innerHTML=`<div class="lno">✗ ${esc(it[1])}, 여기가 아니에요. 다시 생각해 봐요!</div>`;draw()}});
   }
   function later2(){$('#sfb2').insertAdjacentHTML('beforeend','<div class="row"><button class="go" id="smis">미션 시작 →</button></div>');$('#smis').onclick=()=>draw()}
   draw()}
  function expSeq(){const E=tp.exp,st=E.steps;let si=0;
   function watch(){B.innerHTML=`<div class="lsci">${bar()}<h3 class="lsh">🔬 실험 관찰: 차례대로 일어나는 일을 봐요</h3><div class="lsseq">${st.map((s,i)=>`<div class="lsstep${i<=si?' on':''}${i===si?' cur':''}"><span>${s[0]}</span><p>${i<=si?esc(s[1]):'?'}</p></div>`).join('<i>→</i>')}</div>
    <div class="row"><button class="go" id="snext">${si<st.length-1?'다음 일 보기 →':'미션: 순서 맞히기 →'}</button></div></div>`;
    ctx.ask(st[si][1]);$('#snext').onclick=()=>{ctx.sfx('tap');if(si<st.length-1){si++;watch()}else mission()}}
   let tries=0;
   function mission(){mOrd=mOrd||shuffle(st.map((_,i)=>i));let picked=[];
    B.innerHTML=`<div class="lsci">${bar()}<h3 class="lsh">🎯 미션: ${esc(E.q)}</h3><div class="lord" id="sord"></div><div class="lchips">${mOrd.map(i=>`<button class="lchip" data-i="${i}">${st[i][0]} ${esc(st[i][1])}</button>`).join('')}</div>
     <div class="row"><button class="go alt" id="sundo">하나 빼기</button><button class="go" id="sok" disabled>확인</button></div><div id="mfb"></div></div>`;
    ctx.ask(E.q);
    const upd=()=>{$('#sord').innerHTML=picked.map(i=>`<span>${st[i][0]} ${esc(st[i][1])}</span>`).join(' → ');$('#sok').disabled=picked.length!==st.length};
    B.querySelectorAll('.lchip').forEach(b=>b.onclick=()=>{picked.push(+b.dataset.i);b.disabled=true;ctx.sfx('tap');upd()});
    $('#sundo').onclick=()=>{const i=picked.pop();if(i!=null)B.querySelector(`.lchip[data-i="${i}"]`).disabled=false;upd()};
    $('#sok').onclick=()=>{tries++;const ok=picked.every((v,k)=>v===k);
     if(ok){missionDone(tries===1,tries===1?'한 번에 맞혔어요!':'다시 도전해서 맞혔어요. (첫 번에 맞히면 별)');B.querySelectorAll('.lchip,#sok,#sundo').forEach(b=>b.disabled=true);return}
     ctx.sfx('bad');const bad=picked.findIndex((v,k)=>v!==k);
     if(tries>=2){$('#mfb').innerHTML='';missionDone(false,'올바른 순서: '+st.map(s=>s[1]).join(' → '));B.querySelectorAll('.lchip,#sok,#sundo').forEach(b=>b.disabled=true);return}
     $('#mfb').innerHTML=`<div class="lno">✗ ${bad+1}번째부터 순서가 달라요. 한 번 더!</div>`;ctx.ask(`${bad+1}번째부터 다시 생각해 봐요.`);
     picked=[];B.querySelectorAll('.lchip').forEach(b=>b.disabled=false);upd()}}
   watch()}
  function expSim(){const M=SIM[tp.exp.m];const p={};M.ps.forEach(x=>p[x.k]=(s0.p&&s0.p[x.k]!=null)?s0.p[x.k]:x.v);
   function draw(run){const r=M.calc(p);
    B.innerHTML=`<div class="lsci">${bar()}<h3 class="lsh">🔬 실험 미션: ${esc(tp.exp.goal)}</h3>
     <div class="lssim${run?' run':''}"><svg viewBox="0 0 300 160" role="img" aria-label="${esc(tp.t)} 실험 화면"><defs><marker id="ah" markerWidth="12" markerHeight="12" refX="6" refY="6" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L12 6L0 12z" fill="currentColor"/></marker></defs>${M.view(p,r)}</svg></div>
     <div class="lsctl">${M.ps.map(x=>`<div class="lsctlrow"><b>${esc(x.l)}</b><div class="lsseg">${x.o.map(([v,l])=>`<button class="${p[x.k]===v?'on':''}" data-k="${x.k}" data-v="${v}">${esc(l)}</button>`).join('')}</div></div>`).join('')}</div>
     <div class="row"><button class="go" id="srun"${mDone?' disabled':''}>▶ 실험 시작!</button></div>
     <div id="sres">${run?`<div class="${r.ok?'lok':'lno'}">${r.ok?'✔':'🔁'} ${esc(r.msg)}</div>`:''}</div><p class="note2">실험 횟수 ${runs} (4번 안에 성공하면 별)</p>${note()}<div id="mfb"></div></div>`;
    B.querySelectorAll('.lsseg button').forEach(b=>b.onclick=()=>{if(mDone)return;p[b.dataset.k]=+b.dataset.v;ctx.saveSess({step,pk,pOk,mOk,mDone,runs,mist,hints,p});ctx.sfx('tap');draw(false)});
    $('#srun').onclick=()=>{runs++;persist();const r2=M.calc(p);draw(true);if(M.onRun)M.onRun(r2);ctx.ask(r2.msg);
     if(r2.ok){missionDone(runs<=4,runs<=4?`${runs}번 만에 성공!`:`${runs}번 만에 성공! (4번 안에 성공하면 별)`)}else ctx.sfx('bad')};}
   draw(false);ctx.ask(tp.exp.goal)}
  function expMix(){const ORD=['BY','BR','RY'];let oi=0,a=null,disc=new Set();
   function draw(res){const free=disc.size<2;const tgt=MIX[ORD[Math.min(oi,ORD.length-1)]];
    B.innerHTML=`<div class="lsci">${bar()}<h3 class="lsh">${free?'🔬 실험: 물감 두 개를 골라 섞어 봐요 (2번 이상)':`🎯 미션 ${oi+1}/3: <span class="lsw" style="background:${tgt[1]}"></span> <b>${tgt[0]}</b>${eul(tgt[0]).slice(-1)} 만들어요`}</h3>
     <div class="lspal">${Object.entries(PAINT).map(([k,v])=>`<button class="lspaint${a===k?' sel':''}" data-c="${k}" style="--c:${v[1]}"><i></i>${v[0]}</button>`).join('')}</div>
     <div class="lsbowl" style="--c:${res?res[1]:'#f4efe6'}">${res?`<b>${res[0]}</b>`:'<span>섞는 그릇</span>'}</div>
     <p class="note2">물감을 하나 누르고, 섞을 물감을 하나 더 눌러요.${free?'':` 잘못 섞은 횟수 ${mist}`}</p><div id="sfb2"></div>${note()}<div id="mfb"></div></div>`;
    B.querySelectorAll('.lspaint').forEach(b=>b.onclick=()=>{if(mDone)return;const c=b.dataset.c;ctx.sfx('tap');if(!a){a=c;draw(res);return}
     const k=mixKey(a,c),m=MIX[k];a=null;
     if(free){disc.add(k);draw(m);ctx.ask(`${iga(m[0])} 됐어요!`);return}
     if(k===ORD[oi]){ctx.sfx('ok');oi++;if(oi>=ORD.length){draw(m);missionDone(mist<=1,`주문서 3가지 완성! 잘못 섞은 횟수 ${mist}번.`);return}draw(m);ctx.ask(`정답! 다음은 ${MIX[ORD[oi]][0]}!`)}
     else{mist++;persist();ctx.sfx('bad');draw(m);$('#sfb2').innerHTML=`<div class="lno">✗ ${iga(m[0])} 나왔어요. ${eul(MIX[ORD[oi]][0])} 만들려면 다른 물감을 섞어 봐요.</div>`}});
   }
   draw(null);ctx.ask('물감 두 가지를 골라 섞어 봐요.')}
  function expChoose(){const E=tp.exp,done=new Set();
   function draw(){B.innerHTML=`<div class="lsci">${bar()}<h3 class="lsh">🔬 비교 실험: 카드를 모두 눌러 결과를 확인해요</h3><div class="lstests">${E.tests.map((t,i)=>`<button class="lstest${done.has(i)?' done':''}" data-i="${i}"><span class="lsbig2">${t[0]}</span><b>${esc(t[1])}</b>${done.has(i)?`<p class="lsres">➜ ${esc(t[2])}</p><small>${esc(t[3])}</small>`:'<p class="lsres q">눌러서 실험!</p>'}</button>`).join('')}</div>
    ${done.size===E.tests.length?'<div class="row"><button class="go" id="smis">미션 →</button></div>':''}</div>`;
    B.querySelectorAll('.lstest').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(done.has(i))return;done.add(i);ctx.sfx('ok');draw();const el=B.querySelector(`.lstest[data-i="${i}"]`);el.classList.add('pop');ctx.ask(`${E.tests[i][2]} ${E.tests[i][3]}`)});
    const m=$('#smis');if(m)m.onclick=mission}
   function mission(){mOrd=mOrd||shufQ(tp.ms);
    B.innerHTML=`<div class="lsci">${bar()}<h3 class="lsh">🎯 미션: 실험 결과를 생활에 적용해요</h3>${mcHtml(mOrd,'m')}</div>`;ctx.ask(tp.ms.q);
    B.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const k=+b.dataset.m,ok=k===mOrd.a;B.querySelectorAll('[data-m]').forEach(x=>x.disabled=true);
     b.classList.add(ok?'right':'wrong');if(!ok)B.querySelector(`[data-m="${mOrd.a}"]`).classList.add('right');$('#mfb').innerHTML='';missionDone(ok,mOrd.why);ctx.ask((ok?'정답! ':'아쉬워요. ')+mOrd.why)})}
   draw()}
  /* ── ⑥ 이해도 평가 ── */
  function quiz(){qOrd=qOrd||shufQ(tp.qz);
   const pr=pk==null?'':`<div class="${pOk?'lok':'lno'}">📝 내 예측: “${esc(pOrd?pOrd.c[pk]:tp.pq.c[tp.pq.a])}” — ${pOk?'★ 예측이 맞았어요!':'예측과 결과가 달랐어요.'} ${esc(tp.pq.why)}</div>`;
   B.innerHTML=`<div class="lsci">${bar()}${pr}<span class="ldstamp green" style="position:static;align-self:center">이해도 확인</span>${mcHtml(qOrd,'q')}${note()}</div>`;
   ctx.ask(tp.qz.q);
   B.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const k=+b.dataset.q,ok=k===qOrd.a;B.querySelectorAll('[data-q]').forEach(x=>x.disabled=true);
    b.classList.add(ok?'right':'wrong');if(ok){ctx.sfx('ok');LEARN.fxAt(b)}else{ctx.sfx('bad');B.querySelector(`[data-q="${qOrd.a}"]`).classList.add('right')}
    $('#qfb').innerHTML=`<div class="${ok?'lok':'lno'}"><b>${ok?'✔ 정답!':'✗ 정답은 “'+esc(qOrd.c[qOrd.a])+'”'}</b> ${esc(qOrd.why)}</div><div class="row"><button class="go" id="sfin">별 받기</button></div>`;
    ctx.ask((ok?'정답! ':'')+tp.qz.why);
    $('#sfin').onclick=()=>{const st=grade(pOk,mOk,ok);
     ctx.finish({stars:st,q:3,fc:(pOk?1:0)+(ok?1:0)+(mOk?1:0),fin:(pOk?1:0)+(ok?1:0)+(mDone?1:0),hints,tries:runs||mist,
      wrongTypes:[!pOk&&'예측',!mOk&&'실험',!ok&&'원리 이해'].filter(Boolean).map(x=>`${tp.t}:${x}`),rightTypes:ok?[tp.t]:[],
      detail:`${tp.e} ${esc(tp.t)}<br>${pOk?'★':'☆'} 결과 예측 · ${mOk?'★':'☆'} 실험 미션 · ${ok?'★':'☆'} 원리 이해`})}})}
  hud();go(step==='quiz'&&!mDone?'exp':step);
  if(/bptest/.test(location.hash))window.__LSCI={tp,SIM,go,state:()=>({step,pk,pOk,mOk,mDone,runs,mist})};
 }
});
})();
