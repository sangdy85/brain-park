/* Phase 19 강화 +0~+15
   - 100% 성공: 파괴·하락·확률 실패·유료 뽑기 없음. 코인 + 강화석(+6부터 지역 재료)이 든다.
   - 효과는 부위마다 다르다. 무기 강화는 코인·경험치 보너스와 빛 효과만 (공격 숫자·스킬 범위는 그대로).
   - 강화로 최대 체력이 올라도 지금 체력은 그대로 (공짜 회복 없음). */
(function(){
const MAXE=15;
// L → L+1 강화에 드는 재료
function cost(L,g){
 if(!(L>=0&&L<MAXE))return null;
 const coins=Math.round((20+12*L*L)*(1+.3*g)/10)*10,m={};
 if(L<5)m.stone1=1+Math.floor(L/2);
 else if(L<9){m.stone2=1+Math.floor((L-5)/2);m.ore=L-3}
 else if(L<12){m.stone3=1+(L-9);m.frost=L-7}
 else{m.stone4=L-10;m.dscale=L-10;m.cryst=1}
 return {coins,mats:m};
}
// 강화 단계 L일 때 더해지는 능력치 (부위마다 다름)
function bonus(slot,g,L){
 const o={};if(!(L>0))return o;
 if(slot==='weapon')o.bonus=L;
 else if(slot==='armor')o.def=Math.round(L*(.3+g*.05));
 else if(slot==='shield')o.def=Math.round(L*(.2+g*.04));
 else if(slot==='helm')o.hp=Math.round(L*(4+g*2));
 else if(slot==='gloves'){o.hp=L*(2+g);o.def=Math.floor(L/5)}
 else if(slot==='boots')o.eva=Math.floor(L/3);
 else if(slot==='neck')o.pot=L*3;
 else if(slot==='ring')o.bonus=L;
 return o;
}
function sum(E){const o={hp:0,def:0,eva:0,pot:0,bonus:0};for(const s in E){const d=E[s];if(!d||!d.e)continue;const b=bonus(d.slot,d.g,d.e);for(const k in b)o[k]+=b[k]}return o}
// 지금까지 쓴 재료(코인 제외) 합: 분해할 때 절반 돌려받기
function spent(L,g){const t={};for(let i=0;i<L;i++){const c=cost(i,g);for(const k in c.mats)t[k]=(t[k]||0)+c.mats[k]}return t}
const tier=L=>L>=15?4:L>=13?3:L>=10?2:L>=7?1:0; // 빛(7)·오라(10)·전설(13)·최대(15)
const TIER_N=['','무기 빛','오라','전설의 모습','최대 강화'];
/* 강화 실행: 모든 조건 확인 → 한꺼번에 차감·적용. ctx = {S, itemDef, spendCoins, onDone} */
function enhance(ctx,u,id){
 const S=ctx.S,E=window.BP_ECON;
 return E.txn(S,id,()=>{const R=S.rpg,it=R.inv.find(i=>i.u===u);if(!it)return {ok:false,why:'장비가 없어요'};
  const d=ctx.itemDef(it.k);if(!d)return {ok:false,why:'알 수 없는 장비'};const L=it.e|0;if(L>=MAXE)return {ok:false,why:'이미 최대 강화예요'};
  const c=cost(L,d.g);if(S.coins<c.coins)return {ok:false,why:'코인이 모자라요',miss:[]};
  const miss=E.missing(R,c.mats);if(miss.length)return {ok:false,why:'재료가 모자라요',miss};
  const hp0=R.hp;if(!ctx.spendCoins(c.coins))return {ok:false,why:'코인이 모자라요'};E.take(R,c.mats);
  it.e=L+1;R.enhMax=Math.max(R.enhMax||0,it.e);R.hp=hp0; // 체력은 그대로
  if(ctx.onDone)ctx.onDone(it);
  return {ok:true,from:L,to:L+1,tierUp:tier(L+1)>tier(L)?TIER_N[tier(L+1)]:'',cost:c}});
}
window.BP_ENH={MAXE,cost,bonus,sum,spent,tier,TIER_N,enhance};
})();
