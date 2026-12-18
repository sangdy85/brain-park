/* Phase 19 모험가 길드: 일일·주간 퀘스트
   - 안 해도 벌칙 없음, 연속 출석 강요 없음. 날짜·주가 바뀌면 진행만 새로 시작한다.
   - 보상은 기간 번호(d:날짜:id, w:주:id)로 기록해서 날짜 변경·주 초기화·저장 복원 때 두 번 받지 않는다. */
(function(){
const DAILY=[
 {id:'d_mini3',n:'미니게임 3판 끝내기',key:'mini',goal:3,rw:{coins:40,pet:20}},
 {id:'d_mem',n:'기억력 게임 1판',key:'mem',goal:1,rw:{coins:25}},
 {id:'d_en',n:'영어 놀이 1판',key:'en',goal:1,rw:{coins:25}},
 {id:'d_sci',n:'과학 놀이 1판',key:'sci',goal:1,rw:{coins:25}},
 {id:'d_kill3',n:'몬스터 3마리 물리치기',key:'kills',goal:3,rw:{coins:30,mats:{stone1:1}}},
 {id:'d_enh',n:'장비 1번 강화하기',key:'enh',goal:1,rw:{mats:{stone1:2}}},
 {id:'d_pet',n:'펫 경험치 30 모으기',key:'petexp',goal:30,rw:{coins:20,mats:{twig:3}}}];
const WEEKLY=[
 {id:'w_kinds',n:'서로 다른 미니게임 5가지',key:'kinds',goal:5,rw:{coins:150,mats:{cryst:1}}},
 {id:'w_stars',n:'학습 별 15개 모으기',key:'stars',goal:15,rw:{coins:150,pet:60}},
 {id:'w_det',n:'탐정 사건 5개 풀기',key:'det',goal:5,rw:{coins:120,mats:{stone2:2}}},
 {id:'w_shp',n:'도형 퍼즐 5개 풀기',key:'shp',goal:5,rw:{coins:120,mats:{stone2:2}}},
 {id:'w_boss',n:'지역 보스 1마리 물리치기',key:'boss',goal:1,rw:{coins:100,mats:{cryst:1}}},
 {id:'w_craft',n:'대장간에서 1번 만들기',key:'craft',goal:1,rw:{mats:{stone2:3}}}];
// 주간 보상을 받은 횟수에 따른 칭호
const TITLES=[{id:'g1',n:'길드 새내기',ic:'📜',need:1},{id:'g5',n:'성실한 모험가',ic:'🎖️',need:5},{id:'g12',n:'길드의 자랑',ic:'🏅',need:12},{id:'g24',n:'전설의 길드원',ic:'👑',need:24}];
function weekKey(d){d=d?new Date(d):new Date();const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());const wd=(x.getDay()+6)%7;x.setDate(x.getDate()-wd);
 return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`}
function migrate(R,today,now){
 let G=R.guild;if(!G||typeof G!=='object'||Array.isArray(G))G=R.guild={};
 ['d','w','claim','kinds'].forEach(k=>{if(!G[k]||typeof G[k]!=='object'||Array.isArray(G[k]))G[k]={}});
 if(!Number.isFinite(G.wdone))G.wdone=0;
 const wk=weekKey(now);
 if(G.day!==today){G.day=today;G.d={}}
 if(G.week!==wk){G.week=wk;G.w={};G.kinds={}}
 // 오래된 기록 정리 (40일 지난 것)
 const lim=Date.now()-40*864e5;for(const k in G.claim)if(G.claim[k]<lim)delete G.claim[k];
 return G;
}
function bump(R,key,n,scope){const G=R.guild;if(!G)return;n=n==null?1:n;if(!(n>0))return;
 if(scope!=='w')G.d[key]=(G.d[key]||0)+n;if(scope!=='d')G.w[key]=(G.w[key]||0)+n}
function onLearn(R,game,stars){const G=R.guild;if(!G)return;bump(R,'mini',1,'d');if(['mem','en','sci'].includes(game))bump(R,game,1,'d');
 G.kinds[game]=1;G.w.kinds=Object.keys(G.kinds).length;bump(R,'stars',stars,'w');if(game==='det'&&stars>0)bump(R,'det',1,'w');if(game==='shp'&&stars>0)bump(R,'shp',1,'w')}
const ckey=(R,q,w)=>`${w?'w':'d'}:${w?R.guild.week:R.guild.day}:${q.id}`;
function state(R,q,w){const G=R.guild,v=Math.min(q.goal,(w?G.w:G.d)[q.key]||0);return {v,ok:v>=q.goal,got:!!G.claim[ckey(R,q,w)]}}
/* 보상 받기: ctx={S, addCoins, petExp(n), give(mats)} */
function claim(ctx,id,tx){
 const S=ctx.S,E=window.BP_ECON;
 return E.txn(S,tx,()=>{const R=S.rpg;let q=DAILY.find(x=>x.id===id),w=false;if(!q){q=WEEKLY.find(x=>x.id===id);w=true}if(!q)return {ok:false,why:'없는 퀘스트'};
  const s=state(R,q,w);if(s.got)return {ok:false,why:'이미 받았어요'};if(!s.ok)return {ok:false,why:'아직이에요'};
  R.guild.claim[ckey(R,q,w)]=Date.now();if(q.rw.coins)ctx.addCoins(q.rw.coins);if(q.rw.mats)E.give(R,q.rw.mats);if(q.rw.pet)ctx.petExp(q.rw.pet);
  let title=null;if(w){R.guild.wdone++;const t=TITLES.find(t=>t.need===R.guild.wdone);if(t){R.cos.title[t.id]=1;title=t}}
  return {ok:true,q,w,title}});
}
const claimable=R=>!!R.guild&&(DAILY.some(q=>{const s=state(R,q,false);return s.ok&&!s.got})||WEEKLY.some(q=>{const s=state(R,q,true);return s.ok&&!s.got}));
const rwText=rw=>[rw.coins&&`🪙 ${rw.coins}`,rw.pet&&`펫 경험치 ${rw.pet}`,...Object.entries(rw.mats||{}).map(([k,n])=>`${window.BP_ITEMS.MATS[k].ic} ${window.BP_ITEMS.MATS[k].n} ×${n}`)].filter(Boolean).join(' · ');
window.BP_QUESTS={DAILY,WEEKLY,TITLES,weekKey,migrate,bump,onLearn,state,claim,claimable,rwText};
})();
