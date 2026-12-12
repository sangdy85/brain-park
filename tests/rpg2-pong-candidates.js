// 5차 핑퐁 무조작 대책 후보 비교 (결정적 시뮬레이션, CI 아님): 6~10세 × 보조·주·강화·필살기 × {기존, 받기(requireHit), 입력 이동 뒤 받기, 최소 이동, 무입력 시간}
// 조작: 무입력(가운데) / 게으른 조작(공이 패들 밖으로 올 때만 움직임) / 느림 0.35초 / 보통 0.2초 / 능숙 0.12초. 판수 N(기본 100). OUT 에 JSON.
'use strict';
const P=require('../rpg2/mg2-physics.js'),fs=require('fs');const PG=P.PG;
const rng=s=>{let x=s;return ()=>{x=(x*1103515245+12345)%2147483648;return x/2147483648}};const gen=P.MODS['mg2:pong'].gen;
const N=+process.env.N||100;const AGES=[6,7,8,9,10],TIERS=['sub','main','power','ult'];
const RULES={기존:q=>q,받기:q=>Object.assign({},q,{requireHit:true}),입력이동받기:q=>Object.assign({},q,{pongRule:'moveHit'}),최소이동:q=>Object.assign({},q,{pongRule:'minMove',minMove:q.padW*0.25}),무입력4초:q=>Object.assign({},q,{pongRule:'idle',idleSec:4})};
function lazyBot(S,q,react){let last=null;return ()=>{const B=S.ball;if(last==null||S.t-last>=react){last=S.t;if(S.phase==='play'&&B.vy<0){const ty=(B.y-(PG.PY+PG.PH/2+PG.BR))/(-B.vy);let x=B.x+B.vx*ty;const L=PG.BR,R=PG.W-PG.BR,span=R-L;let d=((x-L)%(2*span)+2*span)%(2*span);x=L+(d<=span?d:2*span-d);
  if(Math.abs(x-S.pad.x)>q.padW/2*0.8)S.setTarget(x)}}}}
function play(q,mode){const S=P.pongState(q),dt=P.PHYS.STEP;let bot=null;if(mode==='lazy')bot=lazyBot(S,q,0.25);else if(mode!=='none')bot=P.pongBot(S,q,{react:{slow:.35,normal:.2,skilled:.12}[mode]});
 while(!S.over&&S.t<300){if(bot)bot();S.step(dt)}return {win:S.over==='success',voids:S.events.filter(e=>e.t==='void').length,t:S.t}}
const MODES=['none','lazy','slow','normal','skilled'];const rows=[];
for(const A of AGES)for(const T of TIERS){const row={age:A,tier:T};for(const [rn,f] of Object.entries(RULES))for(const m of MODES){let w=0,v=0,t=0;for(let i=0;i<N;i++){const q=f(gen({params:P.pongParams(A,T)},rng(i*7919+A*31+T.length*101)).q);const r=play(q,m);if(r.win)w++;v+=r.voids;t+=r.t}
 row[rn+'|'+m]={win:Math.round(w/N*100),voidsPerGame:+(v/N).toFixed(2),sec:+(t/N).toFixed(1)}}rows.push(row);process.stderr.write('.')}
const sum={};for(const rn of Object.keys(RULES))for(const m of MODES){const a=rows.map(r=>r[rn+'|'+m]);sum[rn+'|'+m]={winAvg:+(a.reduce((x,y)=>x+y.win,0)/a.length).toFixed(1),winMax:Math.max(...a.map(x=>x.win)),voids:+(a.reduce((x,y)=>x+y.voidsPerGame,0)/a.length).toFixed(2),sec:+(a.reduce((x,y)=>x+y.sec,0)/a.length).toFixed(1)}}
const out={note:'결정적 시뮬레이션 (봇). 실제 어린이 결과 아님. 연령 난이도·목표 점수 그대로.',N,rules:Object.keys(RULES),modes:MODES,summary:sum,rows};if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(out,null,1));
console.log();for(const [k,v] of Object.entries(sum))console.log(k.padEnd(16),JSON.stringify(v))
