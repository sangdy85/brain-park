/* KB-04/08/10 왕국 화면 (SCREENS.kingdom): 아이소메트릭 장면 + 왕국 전용 HUD + 건물 팝업 + 건설·배치 편집 + 시험용 도구.
   모든 경제 동작은 기존 BP2.KD2 함수(startBuild·collect·claimEq·startCraft·claimCraft·repair·damage·useTicket·setFlag)를 그대로 부른다.
   저장: 시험판 전용 localStorage 'bp-kb-trial-v1' (운영 저장과 분리). 최대 레벨 검증 자료는 'bp-kb-maxtest-v1' 별도 칸. */
(function(g){
'use strict';
const {S,$,$$,h,esc,art,snd,bgm,SCREENS,go,toast,modal}=g.DR;const UI=g.DR_UI;
if(SCREENS.kingdom&&!SCREENS.kingdomOld)SCREENS.kingdomOld=SCREENS.kingdom;   /* 이전 화면은 ?s=kingdomOld 로 비교 */
const KC=g.BP2.KB_CORE,K=g.BP2.KD2_DATA,KD2=g.BP2.KD2,V=g.KB_VIEW;
const RES_IC={gold:'ui.gold',wood:'mat.twig',stone:'mat.stone1',ore:'mat.ore',rare:'mat.cryst',food:'ui.pet-food'};
const RES_N={gold:'골드',wood:'목재',stone:'석재',ore:'일반 광물',rare:'희귀 광물',food:'식량'};
const WHY={'palace-lock':'왕궁 레벨이 더 필요해요','story-lock':'이야기 진행이 더 필요해요',count:'더 지을 수 없어요 (최대 수량)',busy:'이미 공사 중이에요',broken:'파손돼서 먼저 수리해야 해요',max:'최고 레벨이에요',
 gate:'이야기 진행이 더 필요해요',  'ticket-only':'이 단계는 왕궁 승급권으로만 올려요',palace:'왕궁 레벨까지만 올릴 수 있어요','order-farm':'농장 레벨까지만 올릴 수 있어요','order-store':'농장·창고 레벨까지만 올릴 수 있어요',
 slots:'동시 공사 수가 가득 찼어요',res:'자원이 부족해요',gold:'골드가 부족해요',territory:'영토 밖이에요 (왕궁을 키우면 넓어져요)',overlap:'다른 건물과 겹쳐요',road:'큰길·왕궁 자리에는 지을 수 없어요',door:'입구 앞이 막혀요',
 'palace-fixed':'왕궁은 가운데 고정이에요',nothing:'받을 것이 없어요','bag-full':'가방이 가득 찼어요','not-ready':'아직 준비 중이에요','claim-first':'먼저 완성품을 받아야 해요',crafting:'이미 제작 중이에요','building-lv':'건물 레벨이 더 필요해요','player-lv':'캐릭터 레벨이 더 필요해요',
 'storage-full':'창고가 가득 찼어요','not-broken':'파손되지 않았어요',repairing:'이미 수리 중이에요','no-ticket':'승급권이 없어요',order:'앞 단계부터 올려야 해요',trap:'지금은 지을 수 없어요'};
const STORY=[['시작',[]],['CH04 완료',['ch4']],['CH07 완료',['ch4','ch7']],['CH09 완료',['ch4','ch7','ch9']],['CH10 완료',['ch4','ch7','ch9','ch10']],['CH17 완료',['ch4','ch7','ch9','ch10','ch17']],
 ['CH24 완료',['ch4','ch7','ch9','ch10','ch17','ch24']],['EP2 완료',['ch4','ch7','ch9','ch10','ch17','ch24','ep2']],['EP3 완료',['ch4','ch7','ch9','ch10','ch17','ch24','ep2','ep3']],['EP4 완료',['ch4','ch7','ch9','ch10','ch17','ch24','ep2','ep3','ep4']],['EP5 완료',['ch4','ch7','ch9','ch10','ch17','ch24','ep2','ep3','ep4','ep5']]];
const fmtT=ms=>{ms=Math.max(0,ms);const s=Math.ceil(ms/1000);if(s<60)return s+'초';const m=Math.floor(s/60);if(m<60)return m+'분 '+(s%60?(s%60)+'초':'');return Math.floor(m/60)+'시간 '+(m%60)+'분'};
const rid=t=>'kb:'+t+':'+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);

/* ---------- 시험 저장 ---------- */
const store={slot:KC.SAVE_KEY,
 load(slot){this.slot=slot||this.slot;let s=null;try{s=KC.checkSave(JSON.parse(localStorage.getItem(this.slot)||'null'))}catch(e){}
  if(!s){s=this.slot===KC.MAX_KEY?KC.maxSave(Date.now(),+new URLSearchParams(location.search).get('kblv')||10):KC.newSave(Date.now(),{gold:S.gold});if(this.slot!==KC.MAX_KEY){for(const f of ['ch4'])KD2.setFlag(s.kd2,f)}this.save(s)}
  KC.ensurePositions(s.kb,s.kd2);return s},
 save(s){try{localStorage.setItem(this.slot,JSON.stringify(s));return true}catch(e){console.warn('kb save',e);return false}}};

SCREENS.kingdom={async enter(root){bgm('kingdom');
 const lowfx=document.body.classList.contains('lowfx')||document.body.classList.contains('rm')||localStorage.getItem('bp-kb-lowfx')==='1';
 let s=store.load(new URLSearchParams(location.search).get('kbslot')==='max'?KC.MAX_KEY:KC.SAVE_KEY);
 const now=()=>Date.now()+(s.dev.off|0);const ctx=()=>({plv:S.lv});
 root.innerHTML=`<canvas class="kb-cv" aria-label="왕국 지도"></canvas>
 <div class="kb-top">
  <button class="kb-pal" data-k="palace" title="왕궁"><img src="${art('bld.hall.lv3')}" alt=""><span><small>왕궁</small><b class="v-pl">Lv.1</b></span></button>
  <div class="kb-res">${['gold','wood','stone','ore','rare','food'].map(r=>`<span class="kb-r" data-r="${r}" title="${RES_N[r]}"><img src="${art(RES_IC[r])}" alt="${RES_N[r]}"><b>0</b><i class="cap"></i></span>`).join('')}</div>
  <span class="kb-r kb-bq" title="현재 건설 작업 수"><img src="kb-art/${(g.KB_ART['i.hammer']||{}).f||''}" alt="건설"><b class="v-bq">0/1</b></span>
 </div>
 <nav class="kb-side" aria-label="왕국 메뉴">
  <button data-go="map"><img src="${art('ui.map')}" alt="">모험</button>
  <button data-m="build" class="hot"><img src="kb-art/${(g.KB_ART['i.hammer']||{}).f||''}" alt="">건설</button>
  <button data-m="edit"><img src="kb-art/${(g.KB_ART['i.move']||{}).f||''}" alt="">배치 편집</button>
  <button data-go="equip"><img src="${art(`hero.${S.cls}`)}" alt="">캐릭터</button>
  <button data-go="equip" data-bag="1"><img src="${art('ui.bag')}" alt="">가방</button>
  <button data-go="quest"><img src="${art('ui.quest')}" alt="">퀘스트</button>
  <button data-act="settings"><img src="${art('ui.settings')}" alt="">설정</button>
 </nav>
 <div class="kb-zoom"><button data-z="in" aria-label="확대">＋</button><button data-z="out" aria-label="축소">－</button><button data-z="fit" aria-label="전체 보기">⤢</button></div>
 <div class="kb-panel" hidden></div><div class="kb-menu" hidden></div><div class="kb-bar" hidden></div>
 ${g.CP_DEV?'<button class="kb-devbtn">시험 도구</button><div class="kb-dev" hidden></div>':''}<div class="kb-perf" hidden></div>`;
 const cv=$('.kb-cv',root);const view=new V.KView(cv);view.lowfx=lowfx;view.anim=!document.body.classList.contains('rm');const life=new g.KB_LIFE.Life(view);
 const model={s,st:{},now:now()};view.model=model;g.__kb={view,life,model,get s(){return s},store,KC,KD2,now,act:null};
 /* ---------- 상태 갱신 (0.5초마다): KD2.tick → 화면 상태 ---------- */
 let prevSt={},lastSave=0,selKey=null,mode='view',place=null;
 function refresh(force){const t=now();KD2.tick(s.kd2,t,ctx());model.now=t;S.gold=s.gold;const st={};
  for(const it of KC.instances(s.kd2))st[it.key]=KC.statusOf(s.kd2,s,it.id,it.i,t);
  /* 완료 감지 → 연출 */
  for(const [k2,v] of Object.entries(st)){const p=prevSt[k2];if(p&&(p.st==='build'||p.st==='upgrade')&&v.st!=='build'&&v.st!=='upgrade'){snd('build.done');life.complete(k2);toast(`${esc(K.byId(KC.parseKey(k2).id).n)} ${v.lv>1?'Lv.'+v.lv+' 업그레이드':'건설'} 완료!`);if(KC.parseKey(k2).id==='palace'){KC.ensurePositions(s.kb,s.kd2);view.dirty=true;view.fit()}}
   if(p&&p.st==='repair'&&v.st!=='repair'&&v.st!=='broken'){snd('build.done');toast('수리 완료!')}}
  prevSt=st;model.st=st;const sig=JSON.stringify(Object.entries(st).map(([a,b])=>[a,b.st,b.lv,b.prodStop,(b.flags||[]).join()]));if(sig!==refresh.sig){refresh.sig=sig;life.resync(false)}
  hud();if(selKey)panel();if(force||t-lastSave>8000){store.save(s);lastSave=t}}
 function commit(){store.save(s);lastSave=now();view.dirty=true;refresh(true)}
 /* ---------- HUD ---------- */
 function hud(){const k=s.kd2;$('.v-pl',root).textContent='Lv.'+KD2.palaceLv(k);
  for(const r of ['gold','wood','stone','ore','rare','food']){const e=$(`.kb-r[data-r="${r}"]`,root);const v=r==='gold'?s.gold:k.res[r]|0;e.querySelector('b').textContent=v.toLocaleString();
   const cap=r==='gold'?Infinity:KD2.capOf(k,r);e.classList.toggle('full',cap!==Infinity&&KD2.totalOf(k,r)>=cap);e.querySelector('.cap').style.width=cap===Infinity?'0':Math.min(100,v/cap*100)+'%'}
  const busy=KC.instances(k).filter(x=>x.busy).length;$('.v-bq',root).textContent=busy+'/'+K.BUILD_SLOTS(KD2.palaceLv(k))}
 /* ---------- 건물 팝업 (화면 안 하단 패널) ---------- */
 function costHtml(c,o){o=o||{};return ['gold','wood','stone','ore'].filter(r=>c[r]).map(r=>{const have=r==='gold'?s.gold:s.kd2.res[r]|0;return `<span class="kb-c ${have<c[r]?'lack':''}"><img src="${art(RES_IC[r])}" alt="${RES_N[r]}">${c[r].toLocaleString()}</span>`}).join('')+(c.min!=null?`<span class="kb-c">⏱ ${fmtT(c.min*60000)}</span>`:'')}
 function effectTxt(id,lv,to){const L=[];const P=K.PRODUCERS[id];
  if(P)for(const r of P){const a=lv?K.PROD[lv-1][K.PROD_COL[r]]:0,b=K.PROD[to-1][K.PROD_COL[r]];if(b||a)L.push(`${RES_N[r]} 생산 ${a} → <b>${b}</b>/시간`)}
  if(id==='warehouse'){L.push(`보관 한도 ${K.STORAGE[Math.max(1,lv)-1][2]} → <b>${K.STORAGE[to-1][2]}</b> (목재 기준)`)}
  if(id==='barracks')L.push(`병력 ${K.TROOPS_PER(lv)} → <b>${K.TROOPS_PER(to)}</b>명`);
  if(id==='smith'||id==='armory')L.push(`자동 생산 ${lv?K.AUTO[id].min[lv-1]:'-'}분 → <b>${K.AUTO[id].min[to-1]}</b>분, 하루 ${lv?K.AUTO[id].cap[lv-1]:'-'} → <b>${K.AUTO[id].cap[to-1]}</b>개`);
  if(id==='palace'){L.push(`영토 ${KC.TERR[lv-1]}×${KC.TERR[lv-1]} → <b>${KC.TERR[to-1]}×${KC.TERR[to-1]}</b>`);L.push(`동시 공사 ${K.BUILD_SLOTS(lv)} → <b>${K.BUILD_SLOTS(to)}</b>`);const un=K.BUILDINGS.filter(b=>b.unlock===to).map(b=>b.n);if(un.length)L.push('새 건물: '+un.join(', '))}
  if(id==='market')L.push(`판매 칸 ${lv?K.MARKET_SLOTS[lv-1]:'-'} → <b>${K.MARKET_SLOTS[to-1]}</b>`);if(id==='guild')L.push(`동시 파견 ${K.GUILD.slots(lv)} → <b>${K.GUILD.slots(to)}</b>`);
  if(id==='petcare')L.push(`펫 먹이 ${K.PET.foodPerHour(lv)} → <b>${K.PET.foodPerHour(to)}</b>/시간`);if(id==='training')L.push(`훈련: ${K.TRAINING[to-1]}`);return L}
 function panel(){const el=$('.kb-panel',root);if(!selKey){el.hidden=true;return}const {id,i}=KC.parseKey(selKey);const B=K.byId(id);const k=s.kd2;const x=(k.b[id]||[])[i];if(!x){selKey=null;el.hidden=true;return}
  const t=model.now;const Sx=model.st[selKey]||KC.statusOf(k,s,id,i,t);const lv=x.lv|0;const tier=KC.tierOf(lv||1);const key=V.bldKey(id,tier);const m=g.KB_ART[key];
  const rows=[];const acts=[];
  rows.push(`<div class="kb-st st-${Sx.st}">${esc(KC.ST[Sx.st]||'')}${Sx.st==='upgrade'?` · 기능 유지 (${esc(KC.ST[Sx.upg.st])})`:''}${Sx.prodStop&&Sx.st!=='broken'?' · 생산 작업 멈춤':''}</div>`);
  if(x.busy){const p=KC.prog(x.busy,t);rows.push(`<div class="kb-prog"><small>${lv?'업그레이드':'건설'} Lv.${x.busy.lv} · ${KC.STAGE_N[KC.stageOf(p)]} · 남은 시간 ${fmtT(x.busy.to-t)}</small><div class="gm-bar exp" style="--bh:12px;--v:${Math.round(p*100)}%"><i></i><span class="t">${Math.floor(p*100)}%</span></div></div>`)}
  const P=K.PRODUCERS[id];
  if(P&&lv){rows.push(`<div class="kb-row"><small>생산량</small>${P.map(r=>{const per=K.PROD[lv-1][K.PROD_COL[r]];return per?`<span class="kb-c"><img src="${art(RES_IC[r])}" alt="">${per}/시간</span>`:''}).join('')}<small class="kb-dim">최대 ${K.PROD_HOURS_CAP}시간분 보관</small></div>`);
   const pend=k.pend[id]||{};rows.push(`<div class="kb-row"><small>모인 자원</small>${P.map(r=>`<span class="kb-c"><img src="${art(RES_IC[r])}" alt="">${pend[r]|0}${r!=='gold'?` <small class="kb-dim">(창고 ${KD2.totalOf(k,r)}/${KD2.capOf(k,r)})</small>`:''}</span>`).join('')}</div>`);
   if(Object.values(pend).some(v=>v>0))acts.push(`<button class="gm-btn" data-a="collect">자원 받기</button>`)}
  if(id==='warehouse'&&lv)rows.push(`<div class="kb-row"><small>보관 한도</small>${['wood','stone','ore','rare','food'].map(r=>`<span class="kb-c"><img src="${art(RES_IC[r])}" alt="">${k.res[r]|0}/${KD2.capOf(k,r)}</span>`).join('')}</div>`);
  if((id==='smith'||id==='armory')&&lv){const v=KD2.eqView(k,id,t);rows.push(`<div class="kb-row"><small>자동 ${id==='smith'?'무기':'방어구'} 생산</small><span class="kb-c">${v.ready?'완성! 받아야 다음 생산 시작':v.job?'생산 중 · '+fmtT(v.left):v.wait==='cap'?'오늘 상한 도달':'대기'}</span><small class="kb-dim">오늘 ${v.today}/${v.cap}</small></div>`);
   if(v.ready)acts.push(`<button class="gm-btn" data-a="claimEq">완성 장비 받기</button>`);const cr=k.craft[id];
   if(cr)rows.push(`<div class="kb-row"><small>직접 제작</small><span class="kb-c">${cr.e>t?'제작 중 · '+fmtT(cr.e-t):'완성!'}</span></div>`);
   if(cr&&cr.e<=t)acts.push(`<button class="gm-btn" data-a="claimCraft">제작품 받기</button>`);else if(!cr&&lv>=K.CRAFT.common.bld){const cc=KD2.canCraft(k,s,id,'common',id==='smith'?'weapon':'top',S.lv);acts.push(`<button class="gm-btn alt" data-a="craft" ${cc.ok?'':'disabled'} title="${esc(cc.ok?'':WHY[cc.why]||cc.why)}">일반 ${id==='smith'?'무기':'상의'} 직접 제작</button>`)}}
  if(id==='barracks'&&lv)rows.push(`<div class="kb-row"><small>병력</small><span class="kb-c">💂 ${(k.troops[i]|0)}/${K.TROOPS_PER(lv)}명</span><small class="kb-dim">30분마다 ${lv}명 · 1명에 식량 ${K.RECRUIT.foodPer}${Sx.st==='lack'?' · 식량 부족으로 멈춤':''}</small></div>`);
  if(id==='palace')rows.push(`<div class="kb-row"><small>영토</small><span class="kb-c">${KC.TERR[lv-1]}×${KC.TERR[lv-1]}</span><small>담장</small><span class="kb-c">${esc(K.WALL_LOOK(lv))} · 방어 ${K.WALL_DEF[lv-1]}</span></div>`);
  if(Sx.st==='broken'){const b=Sx.brk;acts.push(`<button class="gm-btn" data-a="repair">수리 (골드 ${b.cost}, ${b.min}분)</button><button class="gm-btn alt" data-a="repairFree">무료 느린 수리 (30분)</button>`)}
  if(Sx.st==='repair')rows.push(`<div class="kb-row"><small>수리 중</small><span class="kb-c">남은 시간 ${fmtT(Sx.brk.until-t)}</span></div>`);
  /* 다음 레벨 */
  if(!B.auto&&lv<K.MAX_LV&&!x.busy){const c=KD2.canBuild(k,s,id,i);const cost=K.costOf(id,lv+1);
   rows.push(`<div class="kb-row kb-next"><small>Lv.${lv+1} 비용</small>${costHtml(cost)}</div>`);const eff=effectTxt(id,lv,lv+1);if(eff.length)rows.push(`<div class="kb-row kb-eff"><small>업그레이드 효과</small><span>${eff.join('<br>')}</span></div>`);
   if(id==='palace'&&c.why==='ticket-only'&&k.tix[lv+1]==='have')acts.push(`<button class="gm-btn" data-a="ticket">왕궁 승급권으로 Lv.${lv+1}</button>`);
   else acts.push(`<button class="gm-btn ${c.ok?'':'off'}" data-a="up" ${c.ok?'':'aria-disabled="true"'}>업그레이드</button>`);if(!c.ok)rows.push(`<div class="kb-why">${esc(WHY[c.why]||c.why)}${c.txt?' ('+esc(c.txt)+')':''}${c.need&&c.why==='palace'?'':''}</div>`)}
  if(id!=='palace')acts.push(`<button class="gm-btn alt" data-a="move">이동</button>`);
  el.innerHTML=`<button class="kb-x" data-a="close" aria-label="닫기">✕</button><div class="kb-ph">${m?`<img src="kb-art/${m.f}" alt="">`:''}<div><h2 class="gm-h">${esc(B.n)}${id==='barracks'?' '+(i+1):''} <small>${lv?'Lv.'+lv:'공사 중'}</small></h2><p class="gm-sub">${esc(B.fn)}</p></div></div>${rows.join('')}<div class="acts">${acts.join('')}</div>`;el.hidden=false}
 /* ---------- 동작 (전부 기존 KD2 함수) ---------- */
 function act(a){const {id,i}=selKey?KC.parseKey(selKey):{};const k=s.kd2,t=now();let r=null;
  if(a==='close'){selKey=null;view.sel=null;panel();return}
  if(a==='collect'){r=KD2.collect(k,s,id,t,rid('col'),null,ctx());if(r.ok){snd('coin');toast('받음: '+Object.entries(r.got).map(([q,n])=>`${RES_N[q]} ${n}`).join(', '));burst(selKey)}}
  else if(a==='claimEq'){r=KD2.claimEq(k,s,id,t,rid('eq'),{bagFree:KD2.bagFree(k,s),ctx:ctx()});if(r.ok){s.bag.push({uid:'kb'+Date.now(),slot:r.spec.slot,grade:r.spec.grade,lv:r.spec.lv});snd('item.rare');toast(`${id==='smith'?'무기':'방어구'} (${r.spec.grade}) Lv.${r.spec.lv} 받음 → 다음 생산 시작`)}}
  else if(a==='craft'){r=KD2.startCraft(k,s,id,'common',id==='smith'?'weapon':'top',S.lv,t,rid('cr'),ctx());if(r.ok){snd('build.start');toast('직접 제작 시작')}}
  else if(a==='claimCraft'){r=KD2.claimCraft(k,s,id,t,rid('crc'),{bagFree:KD2.bagFree(k,s),ctx:ctx()});if(r.ok){s.bag.push({uid:'kbc'+Date.now(),slot:r.spec.slot,grade:r.spec.grade,lv:r.spec.lv});snd('item.rare');toast('제작품 받음')}}
  else if(a==='up'){r=KD2.startBuild(k,s,id,i,t,rid('up'),ctx());if(r.ok){snd('build.start');toast(`${K.byId(id).n} Lv.${r.lv} 공사 시작`)}}
  else if(a==='ticket'){const lv=KD2.palaceLv(k)+1;r=KD2.useTicket(k,lv,t,rid('tix'),ctx());if(r.ok){snd('build.done');life.complete('palace');KC.ensurePositions(s.kb,k);toast(`왕궁 Lv.${lv}! 영토가 넓어졌어요`);view.dirty=true;view.fit()}}
  else if(a==='repair'||a==='repairFree'){r=KD2.repair(k,s,KD2.brkKey(id,i),t,rid('rep'),{free:a==='repairFree',ctx:ctx()});if(r.ok){snd('build.start');toast('수리 시작')}}
  else if(a==='move'){startEdit(selKey);return}
  if(r&&!r.ok)toast(esc(WHY[r.why]||r.why));commit()}
 function burst(key){const o=view.static.find(x=>x.key===key);if(!o||!o.box)return;const b=o.box;const [X,Y]=view.toWorld((b[0]+b[2])/2,b[1]);for(let n=0;n<10;n++)view.fx.add({kind:'sparkle',X:X+(Math.random()-.5)*30,Y:Y+(Math.random()-.5)*20,vy:-30,life:.8,sz:14})}
 /* ---------- 건설 메뉴 ---------- */
 function buildMenu(){const el=$('.kb-menu',root);const k=s.kd2;const items=K.BUILDINGS.filter(b=>!b.auto&&b.id!=='palace').map(B=>{const arr=k.b[B.id]||[];const n=arr.length;const max=B.id==='barracks'?K.BARRACKS_MAX(KD2.palaceLv(k)):B.max;
   const c=n<max?KD2.canBuild(k,s,B.id,n):{ok:false,why:'count',max};const key=V.bldKey(B.id,1);const cost=K.costOf(B.id,1);
   const lock=c.why==='palace-lock'?`왕궁 Lv.${c.need}`:c.why==='story-lock'?`이야기 ${String(c.need).toUpperCase()}`:'';
   return `<button class="kb-card ${c.ok?'':'no'} ${lock?'lock':''}" data-new="${B.id}" ${n>=max?'disabled':''}><img src="kb-art/${(g.KB_ART[key]||{}).f}" alt=""><b>${esc(B.n)}</b><small>${B.id==='barracks'?`${n}/${max}개`:n?'건설됨':''}</small>
    ${lock?`<span class="kb-lock">🔒 ${lock}</span>`:n>=max?'':`<span class="kb-cc">${costHtml(cost)}</span>`}${!c.ok&&!lock&&n<max?`<small class="kb-why">${esc(WHY[c.why]||c.why)}</small>`:''}</button>`}).join('');
  el.innerHTML=`<div class="kb-mh"><b class="gm-h">건설</b><small class="gm-sub">건물을 고르고 지도에서 자리를 정하세요 · 동시 공사 ${KC.instances(k).filter(x=>x.busy).length}/${K.BUILD_SLOTS(KD2.palaceLv(k))}</small><button class="kb-x" data-mx="1" aria-label="닫기">✕</button></div><div class="kb-cards">${items}</div>`;el.hidden=false}
 /* ---------- 배치 (새 건물·이동) ---------- */
 function freeSet(skipKey,id){const t=KC.terr(KD2.palaceLv(s.kd2)),I=KC.inner(t);const set=new Set();for(let x=I.x0;x<I.x1;x++)for(let y=I.y0;y<I.y1;y++)if(KC.canPlace(s.kb,s.kd2,'smith',x,y,skipKey).ok||KC.canPlace(s.kb,s.kd2,id,x,y,skipKey).ok)set.add(x+','+y);return set}
 function startPlace(id,moveKey){const f=KC.footOf(id);let p=moveKey?s.kb.pos[moveKey]:KC.findSpot(s.kb,s.kd2,id);if(!p){toast('빈 자리가 없어요');return}
  place={id,moveKey,orig:moveKey?s.kb.pos[moveKey].slice():null};view.ghost={id,f,x:p[0],y:p[1],tier:moveKey?KC.tierOf((model.st[moveKey]||{}).lv||1):1};view.mode='place';view.setFree(freeSet(moveKey,id));validate();view.centerOn(p[0]+f/2,p[1]+f/2);
  $('.kb-menu',root).hidden=true;selKey=null;panel();
  const B=K.byId(id);$('.kb-bar',root).innerHTML=`<span class="kb-bt">${moveKey?'이동':'건설'}: <b>${esc(B.n)}</b> · 초록 칸이면 놓을 수 있어요. 끌어서 옮기세요.</span><span class="kb-bw"></span><button class="gm-btn alt" data-p="cancel">취소</button><button class="gm-btn" data-p="ok">${moveKey?'이 자리로 이동':'여기에 건설'}</button>`;$('.kb-bar',root).hidden=false;validate()}
 function validate(){const G=view.ghost;if(!G)return;const c=KC.canPlace(s.kb,s.kd2,G.id,G.x,G.y,place&&place.moveKey);G.ok=c.ok;G.bad=c.bad||null;G.door=c.ok?c.door:null;
  const w=$('.kb-bw',root);if(w)w.textContent=c.ok?'':(WHY[c.why]||c.why);const ok=$('[data-p="ok"]',root);if(ok)ok.disabled=!c.ok}
 view.onGhost=()=>validate();
 function confirmPlace(){const G=view.ghost;if(!G||!G.ok)return;const k=s.kd2;
  if(place.moveKey){const r=KC.move(s.kb,k,place.moveKey,G.x,G.y);if(r.ok){snd('ui.ok');toast('이동 완료 (생산·공사 상태 그대로)')}else{toast(WHY[r.why]||r.why);return}}
  else{const id=G.id;const i=(k.b[id]||[]).length;const pre=KC.canPlace(s.kb,k,id,G.x,G.y);if(!pre.ok){toast(WHY[pre.why]);return}
   const r=KD2.startBuild(k,s,id,i,now(),rid('new'),ctx());if(!r.ok){toast(esc(WHY[r.why]||r.why)+(r.res?` (${RES_N[r.res]} ${r.have}/${r.need})`:r.why==='gold'?` (${r.have}/${r.need})`:''));snd('ui.cancel');return}
   s.kb.pos[KC.keyOf(id,r.i)]=[G.x,G.y];snd('build.start');toast(`${K.byId(id).n} 건설 시작!`)}
  endPlace(true)}
 function endPlace(saved){view.ghost=null;place=null;view.mode=mode==='edit'?'edit':'view';$('.kb-bar',root).hidden=true;if(mode==='edit')editBar();if(saved)commit()}
 function startEdit(key){mode='edit';view.mode='edit';if(key){const {id}=KC.parseKey(key);startPlace(id,key)}else editBar()}
 function editBar(){view.setFree(new Set());$('.kb-bar',root).innerHTML=`<span class="kb-bt"><b>배치 편집</b> · 옮길 건물을 누르세요 (왕궁은 고정)</span><button class="gm-btn" data-p="done">편집 끝내기</button>`;$('.kb-bar',root).hidden=false}
 /* ---------- 지도 누르기 ---------- */
 view.onTap=e=>{if(e.icon){selKey=e.icon.key;const {id}=KC.parseKey(selKey);const S2=model.st[selKey];
   if(S2&&S2.flags&&S2.flags.includes('ready')){if(K.PRODUCERS[id])act('collect');else if(id==='smith'||id==='armory'){if(s.kd2.craft[id]&&s.kd2.craft[id].e<=now())act('claimCraft');else act('claimEq')}else if(id==='guild'){const gi=s.kd2.guild.findIndex(x=>x.e<=now());if(gi>=0){const r=KD2.claimGuild(s.kd2,s,gi,now(),rid('gc'),ctx());toast(r.ok?'파견 보상 받음':WHY[r.why]||r.why);commit()}}}
   view.sel=selKey;panel();return}
  if(place){/* 배치 중: 누른 칸으로 유령 이동 */const G=view.ghost;G.x=e.tile[0]-Math.floor(G.f/2);G.y=e.tile[1]-Math.floor(G.f/2);validate();return}
  if(mode==='edit'){if(e.key&&e.key!=='palace')startEdit(e.key);else if(e.key==='palace')toast(WHY['palace-fixed']);return}
  selKey=e.key||null;view.sel=selKey;if(selKey)snd('ui.click');panel()};
 /* ---------- 버튼 ---------- */
 root.addEventListener('click',e=>{const t=e.target;
  const gb=t.closest('[data-go]');if(gb){snd('ui.tab');stop();go(gb.dataset.go);return}
  if(t.closest('[data-act="settings"]')){UI.settings();return}
  const m=t.closest('[data-m]');if(m){snd('ui.open');if(m.dataset.m==='build'){if(place)endPlace();buildMenu()}else{if(mode==='edit'){mode='view';view.mode='view';$('.kb-bar',root).hidden=true}else startEdit()}return}
  if(t.closest('[data-mx]')){$('.kb-menu',root).hidden=true;return}
  const nw=t.closest('[data-new]');if(nw){snd('ui.click');startPlace(nw.dataset.new);return}
  const p=t.closest('[data-p]');if(p){const v=p.dataset.p;if(v==='ok')confirmPlace();else if(v==='cancel'){snd('ui.cancel');endPlace()}else if(v==='done'){mode='view';view.mode='view';$('.kb-bar',root).hidden=true;snd('ui.ok');commit()}return}
  const a=t.closest('[data-a]');if(a&&!a.disabled){if(a.getAttribute('aria-disabled')==='true'){const {id,i}=KC.parseKey(selKey);const c=KD2.canBuild(s.kd2,s,id,i);toast(esc(WHY[c.why]||c.why));snd('ui.cancel');return}snd('ui.click');act(a.dataset.a);return}
  const z=t.closest('[data-z]');if(z){const v=z.dataset.z;if(v==='fit')view.fit();else view.setZoom(view.z*(v==='in'?1.25:.8));return}
  const pk=t.closest('.kb-pal');if(pk){selKey='palace';view.sel='palace';panel();view.centerOn(KC.C,KC.C);return}
  if(t.closest('.kb-devbtn')){const d=$('.kb-dev',root);d.hidden=!d.hidden;if(!d.hidden)dev();return}
  const dv=t.closest('[data-dev]');if(dv){devAct(dv.dataset.dev,dv);return}});
 /* ---------- 시험 도구 (시험판 전용, CP_DEV) ---------- */
 function dev(){if(!$(".kb-dev",root))return;const k=s.kd2;const fl=Object.keys(k.flags);const cur=STORY.reduce((a,[n,f],ix)=>f.every(x=>k.flags[x])?ix:a,0);
  $('.kb-dev',root).innerHTML=`<b>시험 도구</b> <small>(시험판 전용 · 운영 저장과 분리된 '${store.slot===KC.MAX_KEY?'최대 레벨 검증 칸':'시험 칸'}')</small>
  <div>시간 건너뛰기 <button data-dev="t:600000">+10분</button><button data-dev="t:3600000">+1시간</button><button data-dev="t:21600000">+6시간</button><button data-dev="t:43200000">+12시간</button><button data-dev="next">다음 공사 완료까지</button></div>
  <div>이야기 진행 <select data-dev="story">${STORY.map(([n],ix)=>`<option value="${ix}" ${ix===cur?'selected':''}>${n}</option>`).join('')}</select> <small>왕궁 승급권: ${Object.entries(k.tix).map(([a,b])=>a+':'+b).join(' ')||'없음'}</small></div>
  <div><button data-dev="raid">왕국 습격 시험 (방어 실패 → 일시 파손)</button><button data-dev="res">시험 자원 +500</button></div>
  <div><button data-dev="slot">${store.slot===KC.MAX_KEY?'시험 칸으로 돌아가기':'최대 레벨 검증 칸 열기'}</button><button data-dev="reset">이 칸 새로 시작</button><button data-dev="perf">성능 표시</button><label><input type="checkbox" data-dev="low" ${view.lowfx?'checked':''}> 효과 줄이기</label></div>`}
 function devAct(v,el){const k=s.kd2;
  if(v.startsWith('t:')){s.dev.off+=+v.slice(2);toast('시험 시간 +'+fmtT(+v.slice(2)))}
  else if(v==='next'){const t=now();const ends=[];for(const arr of Object.values(k.b))for(const x of arr)if(x&&x.busy)ends.push(x.busy.to);for(const b of Object.values(k.brk))if(b.until)ends.push(b.until);if(!ends.length){toast('진행 중인 공사가 없어요');return}s.dev.off+=Math.max(0,Math.min(...ends)-t)+1000}
  else if(v==='story'){const ix=+el.value;for(const f of STORY[ix][1])KD2.setFlag(k,f);toast(STORY[ix][0]+' 진행으로 설정')}
  else if(v==='raid'){const r=KD2.damage(k,now(),rid('raid'),ctx());toast(r.ok&&r.broken.length?'습격! 파손: '+r.broken.map(b=>K.byId(b.id).n).join(', '):'파손될 건물이 없어요')}
  else if(v==='res'){KD2.addRes(k,{wood:500,stone:500,ore:200,food:300});s.gold+=2000;toast('시험 자원 지급 (시험 칸만)')}
  else if(v==='slot'){store.save(s);s=store.load(store.slot===KC.MAX_KEY?KC.SAVE_KEY:KC.MAX_KEY);model.s=s;view.dirty=true;view.fit();selKey=null;panel()}
  else if(v==='reset'){if(!confirm('이 시험 칸을 처음부터 다시 시작할까요?'))return;localStorage.removeItem(store.slot);s=store.load(store.slot);model.s=s;view.dirty=true;view.fit()}
  else if(v==='perf'){const p=$('.kb-perf',root);p.hidden=!p.hidden;return}
  else if(v==='low'){view.lowfx=el.checked;localStorage.setItem('bp-kb-lowfx',el.checked?'1':'0');life.resync(true);return}
  commit();dev()}
 /* ---------- 그리기 반복 (화면 밖·백그라운드에서는 멈춤) ---------- */
 let raf=0,last=performance.now(),alive=true,tick=0;
 function loop(ts){if(!alive)return;raf=requestAnimationFrame(loop);if(document.hidden)return;const dt=Math.min(.1,(ts-last)/1000);last=ts;
  tick+=dt;if(tick>.5){tick=0;refresh()}life.step(dt);life.emit(dt);view.frame(model.now,dt);
  const pf=$('.kb-perf',root);if(pf&&!pf.hidden&&view.stats.frames%15===0){const sm=view.stats.samples;const avg=sm.reduce((a,b)=>a+b,0)/sm.length;const p95=sm.slice().sort((a,b)=>a-b)[Math.floor(sm.length*.95)]||0;
   pf.textContent=`FPS ${(1000/avg).toFixed(0)} · 1% 느린 프레임 ${p95.toFixed(1)}ms · 그리기 ${view.stats.ms.toFixed(1)}ms · 물체 ${view.stats.objs} · 주민 ${view.stats.walkers} · 입자 ${view.fx.p.length}`}}
 function stop(){alive=false;cancelAnimationFrame(raf);store.save(s);document.removeEventListener('visibilitychange',vis);g.removeEventListener('resize',rs)}
 const vis=()=>{if(document.hidden)store.save(s);else{last=performance.now();refresh()}};const rs=()=>{view.resize();view.clamp()};
 document.addEventListener('visibilitychange',vis);g.addEventListener('resize',rs);new ResizeObserver(rs).observe(cv,{box:'border-box'});
 SCREENS.kingdom._stop=stop;
 refresh(true);view.fit();raf=requestAnimationFrame(loop);
 /* 시험 자동화용 손잡이 */
 g.__kb.act=(a,key)=>{if(key){selKey=key;view.sel=key}act(a)};g.__kb.place=startPlace;g.__kb.confirm=confirmPlace;g.__kb.cancel=()=>endPlace();g.__kb.edit=startEdit;g.__kb.refresh=refresh;g.__kb.dev=(v,val)=>devAct(v,{value:val,checked:val});g.__kb.select=k=>{selKey=k;view.sel=k;panel()};g.__kb.buildMenu=buildMenu;
},leave(){try{SCREENS.kingdom._stop&&SCREENS.kingdom._stop()}catch(e){}}};
/* 이전 화면 (비교용): ?s=kingdomOld */
})(window);
