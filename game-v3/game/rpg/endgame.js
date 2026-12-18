/* Phase 19 100단계 이후 콘텐츠
   - 보스 러시: 지역 보스 10마리를 차례로. 한 판마다 모험 별 5개(기존 규칙 그대로), 진행은 저장되고 이어서 할 수 있다.
   - 시련의 탑 50층: 기존 몬스터(f층 = 2f단계 몬스터)를 그대로 쓰고 체력 범위도 그대로라서 지금 숫자·칸으로 모두 만들 수 있다(새 수학 규칙 없음). 반격만 세진다.
   - 전설의 몬스터 10: 지역 보스의 강화판(특별한 모습). 100단계를 깨면 모두 열리고 몇 번이든 다시 도전. 처치하면 전설의 정수 확정.
   - 1~100단계의 체력·공격·필요한 학습량은 바꾸지 않는다. */
(function(){
const BOSSES=[10,20,30,40,50,60,70,80,90,100];
const FLOORS=50;
function migrate(R){
 let X=R.end;if(!X||typeof X!=='object'||Array.isArray(X))X=R.end={};
 if(!X.rush||typeof X.rush!=='object')X.rush={i:0,clears:0,best:0};
 if(!X.tower||typeof X.tower!=='object')X.tower={best:0};
 if(!X.legend||typeof X.legend!=='object')X.legend={};
 X.rush.i=Math.max(0,Math.min(9,Math.floor(+X.rush.i||0)));X.tower.best=Math.max(0,Math.min(FLOORS,Math.floor(+X.tower.best||0)));
 return X;
}
const open=R=>R.cleared>=100;
/* 전투에 쓸 몬스터 (기존 몬스터 데이터를 복사해서 반격·보상·모습만 바꿈. 체력 범위 hp는 그대로) */
function monster(mode,MON){
 if(mode.kind==='rush'){const m=MON[BOSSES[mode.i]];return Object.assign({},m,{n:m.n,rush:mode.i+1})}
 if(mode.kind==='tower'){const f=mode.f,m=MON[f*2];return Object.assign({},m,{n:`${f}층 ${m.n}`,atk:Math.round(m.atk*(1.2+f*.016))+f*2,coin:Math.round(m.coin*1.2),exp:Math.round(m.exp*1.2),tower:f,boss:f%10===0||m.boss})}
 if(mode.kind==='legend'){const m=MON[BOSSES[mode.i]];return Object.assign({},m,{n:`전설의 ${m.n}`,atk:Math.round(m.atk*1.6),coin:Math.round(m.coin*1.5),exp:Math.round(m.exp*1.5),legend:true,boss:true,acc:[...new Set([...(m.acc||[]),'glow','crown'])]})}
 return null;
}
const baseSt=mode=>mode.kind==='tower'?mode.f*2:BOSSES[mode.i];
const TOWER_TITLES={10:{id:'tw10',n:'탑의 도전자',ic:'🗼'},25:{id:'tw25',n:'탑의 정복자',ic:'🏯'},50:{id:'tw50',n:'시련의 탑 지배자',ic:'🌌'}};
/* 이겼을 때 보상: ctx={S,addCoins,give}. 반환: 보상 글 목록과 다음 모드 */
function win(ctx,mode){
 const R=ctx.S.rpg,X=R.end,E=window.BP_ECON,lines=[];let next=null;
 if(mode.kind==='rush'){X.rush.best=Math.max(X.rush.best,mode.i+1);
  if(mode.i>=9){const first=!X.rush.clears;X.rush.clears++;X.rush.i=0;const c=first?3000:1000;ctx.addCoins(c);lines.push(`보스 러시 완주! 🪙 ${c}`);
   if(first){R.cos.title.rush=1;lines.push('칭호 ⚔️ 보스 러시 완주자')}E.give(R,{stone4:first?3:2,legend:1});lines.push(`최상급 강화석 ×${first?3:2} · 전설의 정수 ×1`)}
  else{X.rush.i=mode.i+1;next={kind:'rush',i:X.rush.i}}}
 if(mode.kind==='tower'){const f=mode.f,first=f>X.tower.best;if(first){X.tower.best=f;const c=50+f*30;ctx.addCoins(c);lines.push(`${f}층 첫 돌파 🪙 ${c}`);E.give(R,{tower:f%10===0?3:1});lines.push(`시련의 증표 ×${f%10===0?3:1}`);
   const t=TOWER_TITLES[f];if(t){R.cos.title[t.id]=1;lines.push(`칭호 ${t.ic} ${t.n}`)}}
  else{E.give(R,{tower:1});lines.push('시련의 증표 ×1')}
  if(f<FLOORS)next={kind:'tower',f:f+1}}
 if(mode.kind==='legend'){const first=!X.legend[mode.i];X.legend[mode.i]=(X.legend[mode.i]||0)+1;const rare=window.BP_ITEMS.REGION_MATS[mode.i].slice(-1)[0];
  E.give(R,first?{legend:3,[rare]:5}:{legend:1,[rare]:2});lines.push(first?`전설의 정수 ×3 · ${window.BP_ITEMS.MATS[rare].n} ×5`:`전설의 정수 ×1 · ${window.BP_ITEMS.MATS[rare].n} ×2`);
  if(first){ctx.addCoins(1000);lines.push('첫 처치 🪙 1000')}
  if(first&&BOSSES.every((_,i)=>X.legend[i])){R.cos.title.legend=1;lines.push('칭호 🐉 전설 사냥꾼')}}
 return {lines,next};
}
/* 시련의 증표 교환 (언제나 같은 값) */
const TOKEN_SHOP=[{id:'t_stone4',n:'최상급 강화석 ×1',cost:5,give:{stone4:1}},{id:'t_legend',n:'전설의 정수 ×1',cost:10,give:{legend:1}},{id:'t_cryst',n:'장비 제작 결정 ×2',cost:4,give:{cryst:2}}];
function trade(ctx,id,tx){const S=ctx.S,E=window.BP_ECON,t=TOKEN_SHOP.find(x=>x.id===id);
 return E.txn(S,tx,()=>{const R=S.rpg;if(!t)return {ok:false};if(!E.take(R,{tower:t.cost}))return {ok:false,why:'시련의 증표가 모자라요'};E.give(R,t.give);return {ok:true,t}})}
/* 최종 업적 (기존 업적 목록 뒤에 붙는다). 보상은 코인 */
function achievements(h){return [
 {id:'e_create',n:'창조의 대장장이',d:'창조 등급 장비를 얻어요',r:300,ok:R=>R.inv.some(i=>{const d=h.itemDef(i.k);return d&&d.g===9}),p:R=>[R.inv.some(i=>{const d=h.itemDef(i.k);return d&&d.g===9})?1:0,1]},
 {id:'e_enh15',n:'최대 강화',d:'장비 하나를 +15까지 강화해요',r:300,ok:R=>(R.enhMax|0)>=15,p:R=>[R.enhMax|0,15]},
 {id:'e_set',n:'세트 완성',d:'직업 세트 8부위를 모두 입어요',r:200,ok:R=>Object.keys(R.dex.set).length>0,p:R=>[Object.keys(R.dex.set).length?1:0,1]},
 {id:'e_pet',n:'다 자란 펫',d:'펫 하나를 Lv30까지 키워요',r:200,ok:R=>Object.values(R.pets).some(p=>p.lv>=30),p:R=>[Math.max(0,...Object.values(R.pets).map(p=>p.lv)),30]},
 {id:'e_dex',n:'몬스터 박사',d:'몬스터 100종을 모두 물리쳐요',r:300,ok:R=>window.BP_DEX.killedKinds(R)>=100,p:R=>[window.BP_DEX.killedKinds(R),100]},
 {id:'e_rush',n:'보스 러시 완주',d:'보스 10마리를 차례로 물리쳐요',r:300,ok:R=>R.end.rush.clears>0,p:R=>[R.end.rush.clears>0?10:R.end.rush.best,10]},
 {id:'e_tower',n:'시련의 탑 꼭대기',d:'시련의 탑 50층을 돌파해요',r:400,ok:R=>R.end.tower.best>=50,p:R=>[R.end.tower.best,50]},
 {id:'e_master',n:'학습 왕국의 주인',d:'학습 별 1000개를 모아요',r:300,ok:R=>h.totalStars()>=1000,p:R=>[h.totalStars(),1000]}]}
window.BP_END={BOSSES,FLOORS,migrate,open,monster,baseSt,win,TOKEN_SHOP,trade,TOWER_TITLES,achievements};
})();
