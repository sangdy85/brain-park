/* Phase 19 직업 세트 16종 (직업 4 × 초급·중급·상급·최종)
   - 세트 부위 = 그 세트 등급의 장비 8부위(무기는 그 직업 무기만). 장착 중인 장비만 센다.
   - 같은 장비 중복, 다른 부위 칸에 잘못 들어간 장비, 다른 직업 무기는 세지 않는다.
   - 2·4·6·8부위 효과: 기본 → 직업 특성 → 전용 오라 → 완성 보너스 + 모습. 공격 숫자는 바꾸지 않는다. */
(function(){
const TIERS=[{k:'beg',n:'초급',g:2,m:1},{k:'mid',n:'중급',g:5,m:2},{k:'high',n:'상급',g:7,m:3},{k:'fin',n:'최종',g:9,m:4}];
const NAMES={sword:['검사 견습 기사','검사 용맹한 기사단','검사 빛의 성기사','검사 왕국 수호자'],mage:['마법사 견습 마법사','마법사 원소의 술사','마법사 별의 현자','마법사 대현자'],
 tao:['도사 산골 수련생','도사 구름 도인','도사 학의 선인','도사 천상의 신선'],archer:['궁수 숲의 정찰병','궁수 바람의 명사수','궁수 별빛 레인저','궁수 천공의 사냥꾼']};
const AURA={sword:'#ff5a4a',mage:'#9b6bff',tao:'#3fd08a',archer:'#ffb02e'};
const TRAIT={sword:m=>({def:2*m}),mage:m=>({exp:6*m}),tao:m=>({pot:10*m}),archer:m=>({eva:2*m})};
const TRAIT_T={sword:m=>`방어력 +${2*m}`,mage:m=>`경험치 +${6*m}%`,tao:m=>`물약 회복 +${10*m}%`,archer:m=>`회피율 +${2*m}%`};
const SETS=[];Object.keys(NAMES).forEach(cls=>TIERS.forEach((t,i)=>SETS.push({id:`${cls}.${t.k}`,cls,tier:i,g:t.g,m:t.m,n:NAMES[cls][i],tn:t.n})));
const SLOTS=['weapon','armor','shield','helm','gloves','boots','neck','ring'];
function desc(s){const m=s.m;return [[2,`최대 체력 +${20*m}`],[4,TRAIT_T[s.cls](m)],[6,`전용 오라 · 최대 체력 +${30*m}`],[8,`완성! 방어력 +${2*m} · 코인·경험치 +${5*m}% · 특별한 모습`]]}
/* 장착 중인 세트 부위 세기: R(저장), defOf(uid)->itemDef(+u) */
function count(R,defOf){
 const seen=new Set(),by={};
 for(const s of SLOTS){const u=R.eq&&R.eq[s];if(u==null||seen.has(u))continue;const d=defOf(u);if(!d||d.slot!==s)continue;if(s==='weapon'&&d.cls!==R.cls)continue;seen.add(u);
  (by[d.g]=by[d.g]||[]).push(s)}
 return by;
}
function evaluate(R,defOf){
 const st={hp:0,def:0,eva:0,pot:0,bonus:0,exp:0},act=[];let aura=null,look=null;
 if(!R.cls)return {stat:st,act,aura,look};
 const by=count(R,defOf);
 SETS.filter(s=>s.cls===R.cls).forEach(s=>{const n=(by[s.g]||[]).length;if(n<2)return;const m=s.m;
  st.hp+=20*m;if(n>=4){const t=TRAIT[s.cls](m);for(const k in t)st[k]+=t[k]}
  if(n>=6){st.hp+=30*m;aura=AURA[s.cls]}if(n>=8){st.def+=2*m;st.bonus+=5*m;look=s.id}
  act.push({id:s.id,n:s.n,cnt:n,slots:by[s.g]})});
 return {stat:st,act,aura,look};
}
const setOfItem=(d,cls)=>d?SETS.find(s=>s.g===d.g&&s.cls===(d.slot==='weapon'?d.cls:cls)):null;
window.BP_SETS={TIERS,SETS,NAMES,AURA,desc,count,evaluate,setOfItem,SLOTS};
})();
