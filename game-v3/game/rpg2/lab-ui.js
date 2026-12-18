/* 두뇌 RPG · 3차 시험 화면 (lab/rpg2-lab.html 전용). 운영 화면(index.html)에서 싣지 않는다. */
(function(){
'use strict';
const B=window.BP2,LAB=B.LAB,EQ=B.EQUIP,EB=B.EQUIP_BAG,D=B.DATA,ST=B.STORE,GR=B.GROWTH,SG=B.SUPER_GAUGE,KD=B.LAB_KINGDOM,JB=B.LAB_JOBS,EG=B.EQUIP_GEN;
const $=id=>document.getElementById(id),esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// 4차: 기본은 실제 플레이 (미니게임·방어 게이지로 판정). #diag 는 개발 진단 (결과 버튼) — 저장 이름 공간·IndexedDB 도 따로라 실제 플레이 저장에 진단 결과가 섞이지 않는다
/* 14차: 출시 모의 모드(window.BP_REL, app/index.html 이 켬) — 진단·자동 검사 훅·시험 설정·파일 고르기·묶음 고르기를 만들지 않고, 저장 이름 공간을 따로 쓰고, 내장 콘텐츠로 바로 시작 */
const REL=!!(window.BP_REL&&window.BP_REL.release===true);const RELTEST=REL&&window.BP_REL.testHooks===true;   // 검사용 빌드(--test-hooks)만: 자동 검사 훅·상태 읽기. 출시 빌드에는 없음
const DIAG=!REL&&/(^|[#&])diag\b/.test(location.hash);if((!REL&&/(^|[#&])labtest\b/.test(location.hash))||RELTEST)window.__R2TEST=true;
const L=LAB.open(REL?{prefix:'bp2lab-app:',idbName:'brainpark-rpg2-lab-app-ledger',real:true}:DIAG?{prefix:'bp2lab-diag:',idbName:'brainpark-rpg2-lab-diag-ledger'}:{real:true});window.__lab=REL&&!RELTEST?{REL:true,get busy(){return UI.busy}}:{L,LAB,DIAG,get busy(){return UI.busy}};const LP=B.LAB_PLAY;
const V2MODE=!!B.LAB_V2&&!DIAG&&!(window.__R2TEST&&!/(^|[#&])v2\b/.test(location.hash));if(!V2MODE){const q=document.getElementById('s-quest');if(q)q.remove()}   /* v2.0: 새 캐릭터를 통합 개선 규칙으로 (자동 검사 화면은 #v2 일 때만) */B.LAB_V2_MODE=V2MODE;
const V2UI=B.LAB_V2_UI||null;   /* v2.0 시험 화면 (lab-v2-ui.js) */
const UI={sel:null,busy:false,log:[],quest:new Set(),scr:null,q6:new Set(),shopTab:'hp',shopTier:1,shopMsg:''};
/* 6차: 플레이 화면(기본) = 한 번에 한 화면 + 큰 버튼. 진단(#diag)·자동 검사(#labtest)는 모든 칸 (#labtest&tabs 면 플레이 화면 검사) */
const SC=B.LAB_SCREENS,PL=B.LAB_PLAN,ART=Object.assign({},window.BP_ASSETS_GFX||{},window.BP_ASSETS||{},window.BP_ASSETS_LAB||{});/* G-43: 자동 추천 후보(lab/gfx, 기본 꺼짐)는 가장 낮은 순위 — 운영·시험 등록이 있으면 그쪽 *//* 8차: 시험 화면 전용 그림(lab/art/present-lab.js)을 운영 목록 위에 덧씌움 — 이 화면에서만 */const ART_SRC=k=>window.BP_ASSETS_LAB&&window.BP_ASSETS_LAB[k]?'lab':window.BP_ASSETS&&window.BP_ASSETS[k]?'assets':null;window.__labArt={ART_SRC,lab:Object.keys(window.BP_ASSETS_LAB||{}).length};const TABS_ON=REL||!DIAG&&(!/(^|[#&])labtest\b/.test(location.hash)||/(^|[#&])tabs\b/.test(location.hash));if(TABS_ON)document.body.classList.add('tabs');if(DIAG)document.body.classList.add('diag');
/* 그림: 등록된 실제 파일만 (BP_ASSETS). 없거나 못 불러오면 이모지 */
function art(keys,emo,cls){const p=SC.pick(ART,keys);return p?`<img class="art ${cls||''}" src="${esc(p.url)}" alt="" data-emo="${esc(emo)}" data-cls="${esc(cls||'')}">`:`<span class="emo ${cls||''}" aria-hidden="true">${emo}</span>`}
document.addEventListener('error',e=>{const t=e.target;if(t&&t.tagName==='IMG'&&t.dataset&&t.dataset.emo){const x=document.createElement('span');x.className='emo '+(t.dataset.cls||'');x.textContent=t.dataset.emo;(window.__labArtFail=window.__labArtFail||[]).push(t.getAttribute('src'));t.replaceWith(x)}},true);
/* 4차: EP1 시험 마스터 — 사용자가 고른 원본 JSON 을 이 브라우저의 시험 저장 공간에만 둔다 (저장소·운영 저장과 무관) */
const LM=B.LAB_MASTER,MKEY='master:ep1';
function loadMaster(txt,keep){let x;try{x=JSON.parse(txt)}catch(e){return {ok:false,why:'json'}}if(V2MODE&&B.EP1V2&&x&&Array.isArray(x.monsters)&&B.EP1V2.fitsSource(x))x=B.EP1V2.extendSource(x);const b=LM.build(x);   /* v2.0: 신규 몬스터(아르테온 병사·이그나벨 습격형) 추가 */
if(!b.ok)return {ok:false,why:'형식 오류 '+b.err.slice(0,3).join(',')};
 const sw=LAB.canSwapMaster(L,b.master);if(!sw.ok)return {ok:false,why:'진행 중 전투가 다른 원본(해시)으로 시작됐어요 — 같은 원본을 불러오거나 시험 자료를 지운 뒤 바꾸세요'};if(!LAB.useMaster(L,b.master))return {ok:false,why:'battle-master'};if(V2MODE&&B.EP1V2)applyV2Plan();if(keep)try{L.ls.setItem(MKEY,txt)}catch(e){return {ok:true,warn:'저장 공간 부족 (새로고침하면 다시 불러야 해요)'}}return {ok:true}}
try{const t=L.ls.getItem(MKEY);if(t)loadMaster(t,false)}catch(e){}
/* 6차: 챕터 전투 편성 CSV (원본 편성표를 CSV 로, lab-plan 검증 통과분만 연결). 원본이 없으면 챕터는 '편성 없음'으로 잠김 — 추정 편성을 만들지 않음 */
const PKEY='plan:ep1',VKEY='v12:skills';
function loadPlan(txt,keep){if(!L.master)return {ok:false,why:'master-missing'};const pr=PL.parseCsv(txt);if(!pr.ok)return {ok:false,why:'CSV '+(pr.errors||[]).slice(0,2).join(', ')};
 let res=PL.build(L.master,pr.rows);if(!res.ok)return {ok:false,why:res.errors.slice(0,3).join(' / ')};if(V2MODE&&B.EP1V2){const vr=PL.build(L.master,B.EP1V2.planRows(),{ep1:true});if(vr.ok)res=vr}   /* v2.0: EP1 24챕터 재기획 편성(67전투)을 우선 — 원본에 필요한 몬스터가 없으면 받은 편성 그대로 */
const a=PL.attach(L.master,res);const sw=LAB.canSwapMaster(L,a.master);if(!sw.ok||!LAB.useMaster(L,a.master))return {ok:false,why:'battle-master'};
 if(keep)try{L.ls.setItem(PKEY,txt)}catch(e){return {ok:true,warn:'저장 공간 부족'}}return {ok:true,complete:a.complete,warns:res.warns}}
try{const t=L.ls.getItem(PKEY);if(t&&L.master)loadPlan(t,false);else if(V2MODE&&L.master&&B.EP1V2)applyV2Plan()}catch(e){}
function applyV2Plan(){if(!L.master||!B.EP1V2)return {ok:false};const vr=PL.build(L.master,B.EP1V2.planRows(),{ep1:true});if(!vr.ok)return {ok:false,why:vr.errors.slice(0,3).join(' / ')};const a=PL.attach(L.master,vr);if(!LAB.canSwapMaster(L,a.master).ok||!LAB.useMaster(L,a.master))return {ok:false,why:'battle-master'};return {ok:true,complete:a.complete}}
/* 6차: 스킬 원본 v12 (전직 60노드·습득·장착 시험). 원본은 이 브라우저 시험 저장에만 */
function loadV12(txt,keep){let J;try{J=JSON.parse(txt)}catch(e){return {ok:false,why:'json'}}const C=B.LAB_V12.convert(J);if(C.errors&&C.errors.length)return {ok:false,why:'형식 오류 '+C.errors.slice(0,2).join(',')};
 const r=LAB.useJobs(L,C,{});if(!r.ok)return r;if(keep)try{L.ls.setItem(VKEY,txt)}catch(e){return {ok:true,warn:'저장 공간 부족 (새로고침하면 다시 불러야 해요)'}}return {ok:true,nodes:r.nodes}}
try{const t=L.ls.getItem(VKEY);if(t)loadV12(t,false)}catch(e){}
/* 8차: 출시 후보 시험판 — 시험 데이터 묶음 하나(tools/rpg2-rc-bundle.js)로 마스터·편성·스킬 원본·회복 v3 시험 한도를 한 번에. 저장해 두고 다음부터 자동 */
const RKEY='rv3:policy',BKEY='rc:info';
function useRv3(txt){if(!L.jobs||!txt)return false;try{L.jobs.policy=B.LAB_FX3.policyFromV3(JSON.parse(txt));return true}catch(e){return false}}
try{useRv3(L.ls.getItem(RKEY))}catch(e){}
function loadBundle(txt){let b;try{b=JSON.parse(txt)}catch(e){return {ok:false,why:'json'}}if(!b||b.kind!=='bp2-rc-bundle'||b.version!==1||!b.master||!b.plan||!b.v12)return {ok:false,why:'시험 데이터 묶음이 아니에요'};
 // 9차: 먼저 셋 다 검사만 하고(적용 없음), 모두 통과해야 적용 — 묶음 일부만 들어가 이전 자료와 섞이지 않게
 {let mx;try{mx=LM.build(JSON.parse(b.master))}catch(e){mx={ok:false,err:['json']}}if(!mx.ok)return {ok:false,why:'몬스터 마스터: 형식 오류 '+(mx.err||[]).slice(0,3).join(','),done:[]};
  const pr=PL.parseCsv(b.plan);if(!pr.ok)return {ok:false,why:'챕터 편성: CSV '+(pr.errors||[]).slice(0,2).join(', '),done:[]};const pb=PL.build(mx.master,pr.rows);if(!pb.ok)return {ok:false,why:'챕터 편성: '+pb.errors.slice(0,3).join(' / '),done:[]};
  let C;try{C=B.LAB_V12.convert(JSON.parse(b.v12))}catch(e){C={errors:['json']}}if(C.errors&&C.errors.length)return {ok:false,why:'스킬 원본: 형식 오류 '+C.errors.slice(0,2).join(','),done:[]}}
 const steps=[['몬스터 마스터',()=>loadMaster(b.master,true)],['챕터 편성',()=>loadPlan(b.plan,true)],['스킬 원본',()=>loadV12(b.v12,true)]];const done=[];
 for(const [n,f] of steps){const r=f();if(!r.ok)return {ok:false,why:n+': '+why(r.why),done};done.push(n)}
 if(b.rv3){if(!useRv3(b.rv3))return {ok:false,why:'회복 v3 시험 한도를 읽지 못했어요',done};try{L.ls.setItem(RKEY,b.rv3)}catch(e){}done.push('회복 v3 시험 한도')}
 const info={created:b.created,policy:b.policy,data:b.data,loaded:new Date().toISOString()};try{L.ls.setItem(BKEY,JSON.stringify(info))}catch(e){}window.__labRc=info;return {ok:true,done}}
try{const t=L.ls.getItem(BKEY);if(t)window.__labRc=JSON.parse(t)}catch(e){}
function rcInfo(){const r=window.__labRc;if(REL||!r||!r.data)return '';const D2=r.data;return `<p class="muted rcinfo">시험 데이터: 몬스터 ${esc(D2.master.version||'?')} · 편성 ${esc(D2.plan.kind)}(${esc(D2.plan.sha)}) · 스킬 ${esc(D2.v12.version||'?')}${D2.rv3?' · 회복 v3 시험 한도':''} · 정책 ${esc(r.policy||'')}</p>`}
function bundlePick(){if(REL)return '';return `<div class="rcbox"><b>📦 시험 데이터 묶음</b><p class="muted">받은 묶음 파일(brainpark-ep1-rc-bundle.json)을 한 번만 고르면 돼요. 다음부터는 자동으로 불러와요.</p>${filePick('rcfile','묶음 파일 고르기','.json,application/json')}</div>`}
function bindBundle(){const f=$('rcfile');if(f)f.onchange=()=>{const fl=f.files&&f.files[0];if(!fl)return;fl.text().then(t=>{const r=loadBundle(t);say(r.ok?'시험 데이터 묶음 불러옴: '+r.done.join(' · '):'묶음 거부: '+r.why);render()})}}
function filePick(id,label,acc){if(REL)return '';return `<label class="tag pick">${esc(label)} <input type="file" id="${id}" accept="${acc}"></label>`}
/* 12차: 처음 하는 아이를 위한 짧은 도움말 — 화면마다 하나씩, '알았어요'로 닫고 '도움말 다시 보기'로 다시. 본 기록은 시험 저장 밖(L.ls 'tut')에만 → 게임 자료·보상과 무관.
   자동 검사(#labtest)에서는 기존 검사 환경을 바꾸지 않도록 '&tut' 이 있을 때만 보임 */
const TUT_ON=!DIAG&&(!/(^|[#&])labtest\b/.test(location.hash)||/(^|[#&])tut\b/.test(location.hash));
const tutSeen=()=>{try{return JSON.parse(L.ls.getItem('tut')||'{}')||{}}catch(e){return {}}};
function tip(id,text,after){if(!TUT_ON)return '';const s=tutSeen();if(s.off||s[id]||(after&&!s[after]))return '';return `<div class="tip" role="note" data-tipid="${id}"><span>💡 ${text}</span><span class="tipb"><button class="tipx" data-tip="${id}">알았어요</button><button class="tipoff" data-tipoff="1">도움말 끄기</button></span></div>`}
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('[data-tip],[data-tipoff],[data-tipreset]');if(!b)return;if(b.dataset.tipreset){L.ls.setItem('tut','{}');say('도움말을 처음부터 다시 보여 줘요');render();return}
 const s=tutSeen();if(b.dataset.tip)s[b.dataset.tip]=1;if(b.dataset.tipoff)s.off=1;L.ls.setItem('tut',JSON.stringify(s));render()});
/* 12차: 화면 설정 — 동작 줄이기(rm)·저사양(low). 시험 저장 밖(L.ls 'view')에만 두고 body 클래스로 CSS 연출만 바꾼다 → 전투 계산·보상·규칙·미니게임 시간은 그대로.
   기기의 '동작 줄이기'(prefers-reduced-motion)는 따로 CSS 가 이미 따른다 */
const viewOpts=()=>{try{const v=JSON.parse(L.ls.getItem('view')||'{}')||{};return {rm:!!v.rm,low:!!v.low}}catch(e){return {rm:false,low:false}}};
function applyView(){const v=viewOpts();document.body.classList.toggle('rm',v.rm||v.low);document.body.classList.toggle('lowfx',v.low)}
applyView();
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('[data-view]');if(!b)return;const v=viewOpts(),k=b.dataset.view;if(k!=='rm'&&k!=='low')return;v[k]=!v[k];try{L.ls.setItem('view',JSON.stringify(v))}catch(_){}applyView();say(k==='rm'?(v.rm?'움직임을 줄였어요':'움직임을 되돌렸어요'):(v.low?'저사양 화면으로 바꿨어요 (결과·보상은 같아요)':'보통 화면으로 바꿨어요'));render()});
const viewBtns=()=>{const v=viewOpts();return `<button class="viewb" data-view="rm" aria-pressed="${v.rm}">🐢 동작 줄이기 ${v.rm?'켬':'끔'}</button><button class="viewb" data-view="low" aria-pressed="${v.low}">🪶 저사양 ${v.low?'켬':'끔'}</button>`};
/* 12차: 직업 고르기 카드 — 기존 자료(체력·근거리/원거리·스킬 이름)만으로 설명. 새 능력치·효과 없음 */
function clsCard(c){const k=D.CLASSES[c],sk=D.SKILLS.filter(x=>x.cls===c),nm=cat=>((sk.find(x=>x.cat===cat)||{}).n||'');
 return `<button class="clscard" data-c="${c}"><span class="ce">${SC.CLASS_EMO[c]||'🧒'}</span><b>${esc(k.n)}</b><span class="cd">${k.range==='melee'?'가까이에서 싸워요':'멀리서 공격해요'} · 체력 ${k.hp}</span><span class="cd">첫 스킬 ${esc(nm('sub'))} · 필살기 ${esc(nm('ult'))}</span></button>`}
function bindFile(id,fn,label){const f=$(id);if(f)f.onchange=()=>{const fl=f.files&&f.files[0];if(!fl)return;fl.text().then(t=>{const r=fn(t,true);say(r.ok?label+' 불러옴'+(r.warn?' · '+r.warn:''):label+' 거부: '+why(r.why));render()})}}
function masterPicker(label){if(REL)return '';return `<label class="tag">${esc(label)} <input type="file" id="mfile" accept=".json,application/json"></label>`}
function bindPicker(){const f=$('mfile');if(f)f.onchange=()=>{const fl=f.files&&f.files[0];if(!fl)return;fl.text().then(t=>{const r=loadMaster(t,true);say(r.ok?'EP1 시험 마스터 불러옴'+(r.warn?' · '+r.warn:''):'시험 마스터 거부: '+r.why);render()})}}
WHY_EXTRA={'not-on-path':'지금 직업 경로의 스킬이 아니에요','stale':'화면이 바뀌었어요. 다시 확인하고 눌러 주세요','need-n':'화면을 새로고침해 주세요','stock-changed':'진열이 바뀌었어요. 다시 확인해 주세요','mp-off':'지금은 MP 를 쓰지 않아요','master-missing':'EP1 시험 마스터를 다시 불러오세요','pick-region':'사냥 지역을 먼저 고르세요','hunt-active':'진행 중 사냥이 있어요 (왕국에 다녀오면 바꿀 수 있어요)','no-hunt':'이 지역에 해당 사냥이 없어요','no-master-char':'시험 마스터 캐릭터가 아니에요',locked:'아직 잠긴 지역 (앞 지역 보스 처치 필요)',active:'이미 켜져 있음',cooldown:'대기 중',fx:'없는 특수','pend-open':'미니게임 진행 중',carry:'더 들 수 없음',limit:'이번 사냥 사용 횟수 끝',none:'물약 없음',full:'이미 가득',market:'시장 건물 필요',potion:'없는 물약'};
const WHY={level:'레벨 부족',quest:'퀘스트 미완료',draft:'미확정',battle:'전투 중',gauge:'게이지 부족','other-char':'다른 캐릭터 화면의 요청이에요',stale:'다른 창에서 먼저 반영',equipped:'착용 중',broken:'손상','test-item':'시험 장비','not-in-bag':'가방에 없음','space-ls':'저장 공간 부족','space-idb':'저장 공간 부족',gold:'골드 부족',hall:'왕궁 레벨 필요',max:'최대 레벨',cls:'다른 직업 장비','drain-stuck':'저장 대기 중 문제 (다시 열기)','no-grade':'나올 수 있는 등급 없음'};
var WHY_EXTRA;const why=w=>WHY[w]||WHY_EXTRA[w]||w;
const say=m=>{UI.log.unshift(new Date().toLocaleTimeString()+' '+m);UI.log=UI.log.slice(0,40);$('log').innerHTML=UI.log.map(esc).join('<br>')};
async function run(f,label){if(UI.busy)return;UI.busy=true;try{const r=await f();if(r&&r.ok===false)say((label||'')+' 거부: '+why(r.why||'?'));else if(label)say(label+' 완료');return r}catch(e){say('오류: '+e.message)}finally{UI.busy=false;render()}}
/* 실제 플레이: 미니게임 → 판정 → 몬스터 차례면 이어서 방어 게이지. 한 번에 하나만 */
/* 8차: 레벨 업·장비 획득·건설 완료 연출 — 기존 popup 동작 재사용, 동작 줄이기면 움직임 없이 잠깐 표시. 진단 화면에는 없음 */
function celebrate(kind,emo,text,artKeys){if(DIAG)return;const box=document.createElement('div');box.className='cele '+kind;box.setAttribute('role','status');box.innerHTML=(artKeys?art(artKeys,emo,'big'):`<span class="emo big">${emo}</span>`)+`<b>${esc(text)}</b>`;
 document.body.appendChild(box);(window.__celes=window.__celes||[]).push(kind+':'+text);setTimeout(()=>box.remove(),1800)}
/* BT-02: 게임형 화면(B.GUI.director)이 켜져 있으면 판정 뒤 차례대로 보여 줌 — 내 공격 연출(피해 반영) → 몬스터 공격 안내 → 방어 게이지 → 몬스터 공격 연출. 연출은 결과를 바꾸지 않음 */
async function playRun(f,label,intent){if(UI.busy)return;UI.busy=true;render();const GD=B.GUI&&B.GUI.on&&B.GUI.director||null;let r;try{r=await f();if(r&&r.ok===false){if(r.why!=='cancelled')say((label||'')+' 거부: '+why(r.why))}else if(r&&r.res)say(label+': '+(r.res.outcome==='success'?'성공':r.res.outcome==='weak'?'약한 공격':r.res.tier?B.DEF.tierName(r.res.tier):'실패'));
  if(GD&&r&&r.ok&&r.res){if(r.res.acts)await GD.monster(r);else await GD.player(r,intent)}
  for(let i=0;i<3&&r&&r.ok&&r.phase==='monster';i++){if(GD){render();await GD.announce()}r=await LP.defend(L,$('mghost'));if(r&&r.ok)say('방어: '+(r.res&&r.res.tier?B.DEF.tierName(r.res.tier):'-'));if(GD&&r&&r.ok&&r.res&&r.res.acts)await GD.monster(r)}}
 catch(e){say('오류: '+e.message)}finally{UI.busy=false;render()}return r}
function ask(msg,strong){return new Promise(res=>{$('cmsg').innerHTML=msg;$('cyes').className=strong?'dng':'pri';$('confirm').style.display='flex';$('cyes').onclick=()=>{$('confirm').style.display='none';res(true)};$('cno').onclick=()=>{$('confirm').style.display='none';res(false)}})}
const GRADE_TXT=Object.freeze({common:'#5f6670',uncommon:'#17803f',legendary:'#b35f0a',mythic:'#c8303a'});   // 13차: 흰 바탕 글자 대비 4.5 이상 (등급 색 자체는 그대로, 글자만 조금 진하게)
const gradeChip=g=>{const u=EB.GRADE_UI[g]||{n:g,col:'#888'};return `<span class="tag" style="color:${GRADE_TXT[g]||u.col}">${esc(u.n)}</span>`};
const slotName=s=>(D.EQUIP_SLOTS.find(x=>x[0]===s)||[s,s])[1];
const statLine=it=>(it.opts||[]).map(o=>`${esc(EB.STAT_UI[o.stat]||o.stat)} ${o.v}${/_pct$/.test(o.stat)?'%':''}`).join(', ');

function render(){const d=LAB.read(L);if(d&&d.cls){const lv=GR.levelOf(d);if(UI.lv!=null&&UI.cls===d.cls&&lv>UI.lv)celebrate('lv','⭐','레벨 '+lv+'!',SC.heroKeys?SC.heroKeys(d.cls):null);UI.lv=lv;UI.cls=d.cls}renderChar(d);renderBattle(d);renderBoxes(d);renderBag(d);renderEq(d);renderKingdom(d);renderShop(d);renderJob(d);renderAdv(d);renderSkill(d);if(V2UI)V2UI.render(d);battleBg(d);applyTabs(d);if(B.GUI&&B.GUI.on)B.GUI.after(d)}   // UI 재설계: 게임 화면 배치 (rpg2/gui.js, 계산·저장 무관)
/* 전투 배경: 지역 이름 → 비슷한 등록 배경 (없으면 기본 색) */
function battleBg(d){const sec=$('s-battle');if(!sec)return;const v=d&&d.labBattle&&!d.labBattle.end?LAB.battleView(L):null;let p=null;
 if(v&&v.B&&L.master){const m=D.MONSTERS[v.B.mons[0]&&v.B.mons[0].id]||{};const r=(L.master.regions||[]).find(x=>x.id===m.region);if(r)p=SC.pick(ART,SC.bgKeys(r.name,!!m.boss))}
 sec.style.backgroundImage=p?`linear-gradient(rgba(255,255,255,.82),rgba(255,255,255,.82)),url("${p.url}")`:'';sec.dataset.bg=p?p.key:''}
/* 6차: 화면 고르기 (플레이 화면만). 전투 중이면 전투 화면 고정 */
function applyTabs(d){if(!TABS_ON)return;const scr=SC.screenFor(d,UI.scr);if(scr==='battle')UI.scr='battle';/* 전투가 끝나도 결과를 보도록 전투 화면 유지 */const on=new Set(UI.busy&&scr!=='start'?['s-battle']:SC.sectionsOf(scr));
 document.querySelectorAll('main>section').forEach(x=>x.classList.toggle('on',on.has(x.id)));const nav=$('tabs');const lock=scr==='start'||scr==='battle'&&d&&d.labBattle&&!d.labBattle.end;
 nav.style.display=scr==='start'?'none':'';nav.innerHTML=(V2MODE&&SC.TABS_V2?SC.TABS_V2:SC.TABS).map(([id,ic,n])=>`<button data-t="${id}" class="${id===scr?'on':''}" ${lock&&id!==scr?'disabled':''}><span class="ic">${ic}</span>${esc(n)}</button>`).join('');
 nav.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{UI.scr=b.dataset.t;render();window.scrollTo(0,0)})}
const go=scr=>{UI.scr=scr;if(TABS_ON)render()};
/* 14차: 출시 앱의 뒤로 버튼(Android) — 전투 중이면 무시, 다른 탭이면 모험으로, 모험·시작 화면이면 false(앱을 뒤로 보냄). 전투·저장 규칙은 건드리지 않음 */
if(REL)window.__bpBack=()=>{if(UI.busy)return true;const d=LAB.read(L);const scr=TABS_ON?SC.screenFor(d,UI.scr):null;if(!scr||scr==='start'||scr==='adv')return false;if(scr==='battle')return true;UI.scr='adv';render();window.scrollTo(0,0);return true};
/* 6차: 모험 — 챕터(편성 원본 연결 시) 진행·이어 하기·다시 하기. 지역 사냥은 전투 화면 */
/* 10차 UX: 진 이유를 짧게 (몬스터 남은 체력·MP 부족·추천 레벨) — 판정·보상은 그대로, 표시만 */
function failWhy(d,v){const B=v.B,out=[];const mh=B.mons.reduce((a,m)=>a+Math.max(0,m.hp),0),mm=B.mons.reduce((a,m)=>a+(m.maxHp||0),0);
 if(mm>0)out.push(`몬스터 체력이 ${Math.max(1,Math.round(mh/mm*100))}% 남았어요.`);if(B.player&&B.player.maxMp>0&&B.player.mp<B.player.maxMp*0.2)out.push('MP가 거의 없었어요. 왕국에서 쉬면 다시 채워져요.');
 const h=d.labHunt,cv=h&&h.mode==='chapter'?LAB.chapterView(L):null,c=cv&&cv.list.find(x=>x.ch===h.ch),lv=GR.levelOf(d);if(c&&Array.isArray(c.lv)&&lv<c.lv[0])out.push(`추천 레벨보다 낮아요 (지금 Lv${lv}, 추천 Lv${c.lv[0]}~${c.lv[1]}). 지역 사냥으로 레벨을 올려 봐요.`);
 return out.length?`<ul class="why">${out.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
function renderAdv(d){const el=$('adv');if(!el)return;if(!d||!d.cls){el.innerHTML='';return}
 if(!L.master){el.innerHTML='<p>EP1 시험 마스터가 없어요. 지역 사냥(기본형)은 전투 화면에서 할 수 있어요.</p><div class="row"><button class="pri" id="adv-hunt">⚔️ 사냥하러 가기</button></div>';$('adv-hunt').onclick=()=>go('battle');return}
 const cv=LAB.chapterView(L);const hasPlan=cv&&cv.list.some(c=>c.battles);
 let h=`<div class="row"><button id="adv-hunt">⚔️ 지역 사냥 (전투 화면)</button></div>`;
 if(!hasPlan)h+=`<p>챕터 전투 편성 원본이 아직 없어요. 편성표를 CSV(챕터·전투·몬스터·마리)로 고르면 챕터를 순서대로 할 수 있어요. 추정 편성은 만들지 않아요.</p><div class="row">${filePick('pfile','챕터 편성 CSV','.csv,text/csv')}</div>`;
 if(cv){const nb=cv.list.filter(c=>c.state==='done').length;const nx=cv.list.find(c=>c.ch===cv.next);if(nx)h+=`<p class="goal">🎯 다음 목표: <b>CH${nx.ch}</b> ${nx.nonBattle?'이야기 보기':`전투 ${nx.battles}번 모두 이기기`}${Array.isArray(nx.lv)?` <span class="muted">(추천 Lv${nx.lv[0]}~${nx.lv[1]}, 지금 Lv${GR.levelOf(d)})</span>`:''}</p>`;h+=`<p><b>챕터 ${nb}/${cv.list.length}</b> <span class="muted">편성 ${cv.complete?'전체':'일부'} · 판 ${esc(String(cv.hash).slice(0,8))}</span></p><div class="chs">`+cv.list.map(c=>{const cur=cv.cur&&cv.cur.ch===c.ch;
   const lab=c.nonBattle?'📖 이야기':c.battles?`⚔️ ${c.battles}전투`:'편성 없음';const st=c.state==='done'?'⭐ 완료':cur?'▶ 진행 중':c.state==='open'?'열림':c.state==='no-plan'?'편성 없음':'🔒';
   const can=c.state==='done'||c.state==='open';return `<button class="ch ${c.state}${cur?' cur':''}" data-ch="${c.ch}" ${can?'':'disabled'}><b>CH${c.ch}</b><span>${lab}</span><span class="muted">${st}${c.fails?` · 실패 ${c.fails}`:''}${c.boss.length?' · 👑':''}</span></button>`}).join('')+'</div>';
  if(cv.log.length)h+=`<details><summary>챕터 기록</summary><ul>${cv.log.slice(-8).reverse().map(x=>`<li>CH${x.ch} ${esc(x.ev)}${x.attempt?' (시도 '+x.attempt+')':''}</li>`).join('')}</ul></details>`}
 el.innerHTML=tip('adv','챕터 버튼을 누르면 전투가 시작돼요. 🎯 다음 목표를 따라가면 돼요.')+h;$('adv-hunt').onclick=()=>go('battle');bindFile('pfile',loadPlan,'챕터 편성');
 el.querySelectorAll('[data-ch]').forEach(b=>b.onclick=async()=>{const r=await run(()=>LAB.startChapter(L,+b.dataset.ch),'챕터 '+b.dataset.ch+' 입장');if(r&&r.ok&&V2MODE&&V2UI&&!r.resumed&&B.LAB_V2.on(LAB.read(L)))V2UI.chapterStory(+b.dataset.ch);if(r&&r.ok&&!r.nonBattle){let r2=await run(()=>LAB.startBattle(L),'전투 시작');if(r2&&r2.why==='event'&&B.LAB_EV_UI&&await B.LAB_EV_UI.gate(r2.ev))r2=await run(()=>LAB.startBattle(L),'전투 시작');if(r2&&r2.ok!==false)go('battle')}})}
/* 6차: 스킬 — v12 원본 전직(추천 트리 후보)·전직 전후 스킬·습득한 스킬만 장착 */
function renderSkill(d){const el=$('skill');if(!el)return;if(!d||!d.cls){el.innerHTML='';return}
 if(!L.jobs){el.innerHTML=`<p class="muted">스킬 원본(v12)을 고르면 원본 직업 60노드로 전직·스킬 습득을 시험할 수 있어요 (부모 관계는 원본에 없어 추천 후보).</p><div class="row">${filePick('vfile','스킬 원본 v12 JSON','.json,application/json')}</div>`;bindFile('vfile',loadV12,'스킬 원본');return}
 const T=L.jobs.tree,path=(d.job&&d.job.src==='v12'&&d.job.path)||[];const last=path.length?T.find(n=>n.id===path[path.length-1]):T.find(n=>n.id===d.cls);
 const next=T.filter(n=>n.base===d.cls&&n.tier===path.length+1&&(n.tier===1||!n.parent||n.parent===(last&&last.id)));
 let h=`<p>지금: <b>${esc(last?last.name:d.cls)}</b> <span class="muted">경로 ${path.length?path.map(id=>esc((T.find(n=>n.id===id)||{}).name||id)).join(' → '):'기본 직업'}</span></p>`;
 h+=next.length?next.map(n=>{const r=B.LAB_JOBS6.canAdvance(d,n.id,T,{allowDraft:true,questDone:UI.q6,tree:L.jobs.o.tree});return `<div class="jobn"><div class="row"><b>${esc(n.name)}</b><span class="muted">Lv${n.level} · ${esc(n.parentBasis||'')}</span></div><div class="row"><label class="muted"><input type="checkbox" data-q6="${esc(n.quest.id)}" ${UI.q6.has(n.quest.id)?'checked':''}>시험 퀘스트 완료 (조건 미확정)</label><button data-pv="${esc(n.id)}">배울 스킬 보기</button><button class="pri" data-a6="${esc(n.id)}" ${r.ok?'':'disabled'}>전직</button><span class="muted">${r.ok?'':esc(why(r.why))}</span></div><div id="pv-${esc(n.id).replace(/[^\w-]/g,'_')}"></div></div>`}).join(''):'<p class="muted">더 전직할 곳이 없어요.</p>';
 const own=(d.owned||[]).filter(id=>D.SKILL[id]&&D.SKILL[id].cls===d.cls&&id!==LAB.superId(d.cls));const CAT={sub:'보조',main:'주',power:'강화',ult:'필살기'};
 h+=`<h3>가진 스킬 (${own.length})</h3><div class="sk">`+own.map(id=>{const k=D.SKILL[id];const on=d.skills.includes(id);return `<button class="${on?'on':''}" data-eqs="${esc(id)}" ${on?'disabled':''}>${art(SC.fxKeys(d.cls,k.cat),{sub:'✨',main:'💥',power:'🔥',ult:'🌟'}[k.cat]||'✨','mini')} ${esc(k.n)} <span class="muted">${esc(CAT[k.cat]||k.cat)}${on?' · 장착':''}</span></button>`}).join('')+'</div><p class="muted">같은 분류 자리와 바꿔요. 전투 중에는 못 바꿔요. 배우지 않은 스킬은 목록에 없어요.</p>';
 el.innerHTML=h;
 el.querySelectorAll('[data-q6]').forEach(x=>x.onchange=()=>{x.checked?UI.q6.add(x.dataset.q6):UI.q6.delete(x.dataset.q6);render()});
 el.querySelectorAll('[data-pv]').forEach(b=>b.onclick=()=>{const p=LAB.jobPreview(L,b.dataset.pv);const box=$('pv-'+b.dataset.pv.replace(/[^\w-]/g,'_'));if(!p||!box)return;
  box.innerHTML=`<p class="muted">전직 전 공격 칸 ${p.before.length} → 새로 배움 ${p.add.length}${p.unusable.length?` (엔진 미지원 ${p.unusable.length})`:''}</p><ul>${p.add.map(a=>`<li>${esc(a.name)} <span class="muted">${esc(CAT[a.cat]||a.cat)}${a.engine?'':' · 사용 불가(엔진 미지원)'}</span></li>`).join('')}${p.fx.map(f=>`<li>${esc(f.name)} <span class="muted">${esc(f.kind)} · ${esc(f.text)}</span></li>`).join('')}</ul>`});
 el.querySelectorAll('[data-a6]').forEach(b=>b.onclick=()=>run(()=>LAB.advanceJob6(L,b.dataset.a6,[...UI.q6]),'전직'));
 el.querySelectorAll('[data-eqs]').forEach(b=>b.onclick=()=>run(()=>LAB.equipSkill(L,b.dataset.eqs),'스킬 장착'))}
function renderChar(d){const el=$('char');
 if(!d||!d.cls){el.innerHTML='<p>기본 직업을 고르세요 (처음 한 번만, 바꿀 수 없음).</p><div class="row"><label>나이 (미니게임 난이도) <select id="age">'+[6,7,8,9,10].map(a=>`<option value="${a}" ${a===7?'selected':''}>${a}살</option>`).join('')+'</select></label></div>'+
  (REL?(L.master?'<input type="checkbox" id="usem" checked hidden><input type="checkbox" id="bset" checked hidden>':''):`<div class="row">${L.master?`<label><input type="checkbox" id="usem" checked> EP1 시험 마스터로 시작 (몬스터 ${L.master.count.monsters} · 지역 ${L.master.count.regions}, 시험값)</label><label><input type="checkbox" id="bset" checked> 기본 스킬 4종으로 시작 (v2 모델 가정, 시험)</label>`:masterPicker('EP1 시험 마스터 (선택, 원본 JSON)')}</div>`)+
  tip('cls','직업마다 싸우는 방법이 달라요. 처음에는 마음에 드는 직업을 골라도 괜찮아요.')+'<div class="row clsrow">'+D.CLASS_ORDER.map(c=>clsCard(c)).join('')+'</div>'+(window.__labRc&&L.master&&L.jobs?rcInfo():bundlePick());bindPicker();bindBundle();
  el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>run(()=>LAB.newChar(L,b.dataset.c,{age:+$('age').value,master:$('usem')&&$('usem').checked?L.master.id:null,baseSet:!!($('bset')&&$('bset').checked),v2:V2MODE}),'직업 선택'));return}
 const c=LAB.cfg(),mh=ST.maxHp(d),mm=ST.maxMp(d,c),f=EQ.finalStats(d,c),g=d.sg?d.sg.g:0;
 el.innerHTML=`<div class="row">${art(SC.heroKeys(d.cls),SC.CLASS_EMO[d.cls]||'🧒','hero')}<b>${esc(D.CLASSES[d.cls].n)}</b><span>Lv ${GR.levelOf(d)}</span><span class="muted">${d.labAge||7}살 난이도 · ${d.labReal?'실제 플레이':'진단'}${d.labMaster?' · EP1 시험 마스터':''}</span><span>💰 ${d.gold} 골드</span>${TUT_ON?'<button class="tipreset" data-tipreset="1">💡 도움말 다시 보기</button>':''}${viewBtns()}</div>
 <div class="row">HP ${d.hp}/${mh}<div class="bar"><i style="width:${Math.round(100*(d.hp||0)/Math.max(1,mh))}%"></i></div></div>
 <div class="row">MP ${mm==null?'미정':(d.mp+'/'+mm)}</div>
 <div class="row">초필살기 ${g}/100<div class="bar"><i id="sgbar" style="width:${g}%;background:#f08a24"></i></div></div>
 <div class="muted">공격(무기 칸 합) ${f.weaponAtk} · 방어 ${f.def} · 장갑 공격력(배율 없이, 후보) ${f.totals.pending.glovesAtk} · 크리 피해 ${f.totals.unconnected.critical_damage_pct||0}%</div>`;el.insertAdjacentHTML('beforeend',rcInfo())}
/* 7차: 전투 무대 (실제 플레이). 그림은 등록된 파일만, 없으면 이모지. 크기 비율: 등급별. 움직임은 CSS transform 만 (저사양 부담 작게, 동작 줄이기 설정 존중)
   피해 숫자·치명타·빗나감·처치는 전투 기록(B.log)에서 직전 화면 이후 생긴 것만 한 번 보여 준다 */
const RANK_SZ={'일반':1,'상급':1.15,'중간 보스':1.4,'군단장':1.65,'최종 보스':1.85};
function gauge(cls,label,cur,max,txt){const k=max>0?Math.max(0,Math.min(1,cur/max)):0;return `<div class="gauge ${cls}"><span class="gl">${label}</span><div class="gb"><i style="width:${Math.round(k*100)}%"></i></div><span class="gv">${txt!=null?txt:cur+'/'+max}</span></div>`}
function stage(d,v){const Bt=v.B,key=v.rec.bid;if(UI.popBid!==key){UI.popBid=key;UI.popN=Bt.log.length}
 const fresh=Bt.log.slice(UI.popN);UI.popN=Bt.log.length;const pop={},heroPop=[];
 for(const e of fresh){if(e.t==='atk'){if(e.outcome==='fail')heroPop.push(['miss','공격 불발']);for(const h of e.hits||[])(pop[h.uid]=pop[h.uid]||[]).push(h.miss?['miss','빗나감']:h.crit?['crit','치명타! -'+h.dmg]:['dmg','-'+h.dmg])}
  else if(e.t==='mon'){if(e.tier==='evade')heroPop.push(['miss',(v.rec&&v.rec.pilot&&v.rec.pilot.cls)==='sword'?'완벽 방어!':'완전 회피!']);else if(e.dmg>0)heroPop.push(['hurt','-'+e.dmg]);else if(e.attackers)heroPop.push(['miss','막았다!'])}}
 const pops=a=>(a||[]).map((x,i)=>`<b class="pop ${x[0]}" style="animation-delay:${i*0.12}s">${esc(x[1])}</b>`).join('');
 const sg=d.sg&&typeof d.sg.g==='number'?d.sg.g:0;
 const pc=v.rec.pilot?v.rec.pilot.cls:d.cls;const hero=`<div class="st-hero${heroPop.some(x=>x[0]==='hurt')?' hit':''}${v.rec.pilot?' pilot':''}">${art(v.rec.pilot?['npc.kael.'+pc].concat(SC.heroKeys(pc)):SC.heroKeys(pc),SC.CLASS_EMO[pc]||'🧒','hero big')}${pops(heroPop)}</div>`;
 const mons=Bt.mons.map(m=>{const dm=D.MONSTERS[m.id]||{},z=RANK_SZ[dm.rank]||(dm.boss?1.6:1),hit=(pop[m.uid]||[]).some(x=>x[0]!=='miss');
  return `<div class="st-mon${m.dead?' dead':''}${hit?' hit':''}${dm.boss||z>=1.4?' boss':''}" style="--z:${z}" data-uid="${esc(m.uid)}"><div class="st-name">${esc(m.n)} <small>Lv${m.lv}</small>${dm.rank&&dm.rank!=='일반'?' <span class="tag">'+esc(dm.rank)+'</span>':''}</div><div class="st-hp"><i style="width:${Math.round(100*Math.max(0,m.hp)/m.maxHp)}%"></i></div>${art(SC.monKeys(dm),SC.RANK_EMO[dm.rank]||(dm.boss?'😈':'👾'),'mon big')}${m.dead?'<b class="pop kill">처치!</b>':''}${pops(pop[m.uid])}</div>`}).join('');
 return `<div class="stage" style="${UI.stageBg?'background-image:url('+esc(UI.stageBg)+')':''}">${hero}<div class="st-mons n${Bt.mons.length}">${mons}</div></div>
  <div class="gauges">${gauge('hp','HP',Bt.player.hp,Bt.player.maxHp)}${Bt.manaOn?gauge('mp','MP',Bt.player.mp,Bt.player.maxMp):''}${gauge('sp','초필살',sg,100,sg>=100?'준비 완료!':sg+'/100')}</div>`}
function renderBattle(d){const el=$('battle');if(!d||!d.cls){el.innerHTML='<p class="muted">캐릭터가 없어요.</p>';return}
 const v=LAB.battleView(L);
 if(d.labMaster&&!(L.master&&L.master.id===d.labMaster)){el.innerHTML=`<p>이 캐릭터는 EP1 시험 마스터를 써요. 원본 JSON 을 다시 불러오세요 (전투 기록은 그대로 둡니다).</p><div class="row">${masterPicker('원본 JSON')}</div>`;bindPicker();return}
 if(v&&v.missing){el.innerHTML='<p>저장된 전투의 몬스터가 지금 마스터에 없어요. 전투 기록은 지우지 않았어요.</p>';return}
 const regSel=d.labMaster&&(!v||v.rec.end)&&!(d.labHunt&&!d.labHunt.done&&d.labHunt.at>0)?`<div class="row"><label>사냥 지역 <select id="region">${(()=>{const op=LM.unlocked(L.master,d.kills);return L.master.regions.map(r=>`<option value="${r.id}" ${op.includes(r.id)?'':'disabled'} ${d.labPick&&d.labPick.region===r.id?'selected':''}>${op.includes(r.id)?'':'🔒 '}${esc(r.name)} (몬스터 Lv${r.lv[0]}~${r.lv[1]})</option>`).join('')})()}</select></label><select id="hkind"><option value="region">지역 사냥 5전투 (후보)</option><option value="boss" ${d.labPick&&d.labPick.kind==='boss'?'selected':''}>보스 도전 1전투 (후보)</option></select><button id="hset">정하기</button></div><p class="muted">${d.labPick?'지금: '+esc((L.master.regions.find(r=>r.id===d.labPick.region)||{}).name||'?')+' · '+(d.labPick.kind==='boss'?'보스 도전':'지역 사냥'):'사냥 지역을 먼저 정하세요'} · 지역 해금(시험 정책): 앞 지역 군단장(없으면 중간 보스 모두) 처치 시 다음 지역</p>${chapterTable(d)}`:'';
 if(!v||v.rec.end){el.innerHTML=(v&&v.rec.end?(!DIAG&&v.B?stage(d,v):'')+(DIAG?`<p>전투 결과: <b>${v.rec.end==='win'?'승리':'패배'}</b></p>`:`<p class="result ${v.rec.end}">${v.rec.end==='win'?'🎉 승리! 잘했어요!':'😢 아쉬워요. 왕국에서 쉬고 다시 해 봐요!'}</p>`+(v.rec.end!=='win'&&v.B?failWhy(d,v):'')+(v.rec.end==='win'?tip('win','이겼어요! 🎒 가방에서 새 장비를 입어 보고, 🏰 왕국에서 건물을 지어 봐요.'):tip('lose','져도 괜찮아요! 왕국에서 쉬면 HP 가 다시 가득 차요. 장비를 입거나 레벨을 올려 다시 도전해요.'))):'')+`<div class="row"><button class="pri" id="bstart">${d.labHunt&&!d.labHunt.done?'다음 전투':d.labMaster?'사냥 시작':'사냥 시작 (기본형 5전투)'}</button>${v&&v.rec.end?'<button id="bclose">결과 닫기</button>':''}</div><p class="muted">사냥 ${d.labHunt?(d.labHunt.at+'/'+d.labHunt.encounters.length):'-'}</p>`+quickPot(d)+regSel;
  if($('hset'))$('hset').onclick=()=>run(()=>LAB.setHunt(L,{region:$('region').value,kind:$('hkind').value}),'사냥 지역');
  el.querySelectorAll('[data-qp]').forEach(b=>b.onclick=()=>run(()=>LAB.usePotion(L,b.dataset.qp,rid(),{n:d.labShopN|0,cid:d.labCid||null}),'물약'));
  $('bstart').onclick=async()=>{const r=await run(async()=>{if(v&&v.rec.end)await LAB.endBattle(L);return LAB.startBattle(L)},'전투 시작');if(r&&r.why==='event'&&B.LAB_EV_UI&&await B.LAB_EV_UI.gate(r.ev))await run(()=>LAB.startBattle(L),'전투 시작')};   /* 2026-12-15 EP1 이벤트: 숲의 불빛·두 갈래 */if($('bclose'))$('bclose').onclick=()=>run(()=>LAB.endBattle(L),'결과 닫기');return}
 const Bt=v.B,ph=Bt.phase,n=v.n;
 const mons=Bt.mons.map(m=>{const dm=D.MONSTERS[m.id]||{};return `<div class="row mon${m.dead?' dead':''}">${art(SC.monKeys(dm),SC.RANK_EMO[dm.rank]||(dm.boss?'😈':'👾'),'mon')}<span>${esc(m.n)} Lv${m.lv}</span><div class="bar"><i style="width:${Math.round(100*m.hp/m.maxHp)}%;background:#e5484d"></i></div><span>${m.hp}/${m.maxHp}</span></div>`}).join('');
 let ctl='';
 const EVB=B.LAB_EV_UI?B.LAB_EV_UI.battleBits(d,v):{banner:'',ally:''};const pcls=v.rec.pilot?v.rec.pilot.cls:d.cls;
 if(!DIAG){const can=SG.canUse2(d.sg)&&!v.rec.pilot;
  if(ph==='player')ctl=v.rec.skills.filter(s=>s!==LAB.superId(d.cls)).map(s=>{const k=D.SKILL[s];const u=Bt.canUse(s);const mp=LAB.cfg().skillMp&&LAB.cfg().skillMp[k.cat];return `<button class="use" data-use="${s}" ${u.ok&&!UI.busy?'':'disabled'}>${art(SC.fxKeys(pcls,k.cat),{sub:'✨',main:'💥',power:'🔥',ult:'🌟'}[k.cat]||'✨','mini')} ${esc(k.n)} <span class="muted">${esc((D.CATS[k.cat]||{}).n||k.cat)}${mp!=null&&Bt.manaOn?' · MP '+mp:''}</span></button>`}).join('')+
   (v.rec.pilot?'<p class="muted">카엘을 조작하는 동안에는 초필살기를 쓰지 않아요.</p>':`<button class="pri" id="sup" ${can&&!UI.busy?'':'disabled'}>초필살기 (${can?'사용 가능':'게이지 100 필요'})</button>`)+'<p class="muted">스킬을 고르면 미니게임이 열려요. 잘할수록 공격이 세져요!</p>';
  else if(ph==='monster')ctl='<p class="muted">몬스터가 공격해요! 방어 버튼을 눌러 막아 보세요.</p><button class="pri" id="defgo">🛡️ 방어하기</button>'+EVB.ally}
 else{
 if(ph==='player'){ctl=v.rec.skills.filter(s=>s!==LAB.superId(d.cls)).map(s=>{const k=D.SKILL[s];const u=Bt.canUse(s);return `<div class="row"><span style="min-width:110px">${esc(k.n)}</span><button data-s="${s}" data-m="success" ${u.ok?'':'disabled'}>성공</button><button data-s="${s}" data-m="fail" ${u.ok?'':'disabled'}>실패</button></div>`}).join('');
  const can=SG.canUse2(d.sg);ctl+=`<div class="row"><b>초필살기</b><span class="muted">(${can?'사용 가능':'게이지 100 필요'}, MP 0, 필살기 미니게임)</span><button id="sup-s" ${can?'':'disabled'} class="pri">성공</button><button id="sup-f" ${can?'':'disabled'}>실패</button></div>`}
 else if(ph==='monster')ctl='<div class="row"><span>방어 결과:</span>'+['fail','slight','normal','good','great','evade'].map(t=>`<button data-t="${t}">${esc(B.DEF?B.DEF.tierName(t):t)}</button>`).join('')+'</div>'+EVB.ally;
 }
 if(DIAG)el.innerHTML=EVB.banner+`<p class="muted">전투 ${esc(v.rec.bid)} · 판정 ${n} · 내 HP ${Bt.player.hp}/${Bt.player.maxHp}${Bt.manaOn?' · MP '+Bt.player.mp+'/'+Bt.player.maxMp:''}${Bt.player.dmgPct?' · 피해 +'+Bt.player.dmgPct+'%':''}</p>${mons}${fxBar(v)}${ctl}`;
 else el.innerHTML=EVB.banner+stage(d,v)+(ph==='player'?tip('atk','스킬을 누르면 미니게임이 열려요. 미니게임을 잘할수록 공격이 세져요!')+tip('bars','빨간 HP 가 0 이 되면 져요. 파란 MP 는 스킬에 써요. 초필살 게이지가 100 이 되면 초필살기를 쓸 수 있어요.','atk'):ph==='monster'?tip('def','🛡️ 방어하기를 누르고, 움직이는 막대가 가운데 칸에 올 때 눌러요.'):'')+fxBar(v)+ctl;   // 7차: 실제 플레이 화면 = 무대(그림·크기 비율·대기 동작·피해 숫자) + 게이지. 전투 번호·판정 번호는 진단 화면에만
 el.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>run(()=>LAB.act(L,{kind:'fx',id:b.dataset.fx},n,v.rec.bid),'특수'));el.querySelectorAll('[data-fx3]').forEach(b=>b.onclick=()=>run(()=>LAB.act(L,{kind:'fx3',id:b.dataset.fx3},n,v.rec.bid),'특수'));
 el.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>{const tg=UI.tgt||null;playRun(()=>LP.attack(L,$('mghost'),{kind:'atk',skill:b.dataset.use,target:tg}),'공격',{kind:'atk',skill:b.dataset.use})});
 if($('sup'))$('sup').onclick=()=>{const tg=UI.tgt||null;playRun(()=>LP.attack(L,$('mghost'),{kind:'super',target:tg}),'초필살기',{kind:'super'})};if($('defgo'))$('defgo').onclick=()=>playRun(()=>LP.defend(L,$('mghost')),'방어');if($('allygo'))$('allygo').onclick=()=>run(()=>LAB.act(L,{kind:'def',ally:true},n,v.rec.bid),'동료에게 신호');
 el.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>run(()=>LAB.act(L,{kind:'atk',skill:b.dataset.s,mg:b.dataset.m},n,v.rec.bid),'공격'));
 el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>run(()=>LAB.act(L,{kind:'def',tier:b.dataset.t},n,v.rec.bid),'방어'));
 if($('sup-s'))$('sup-s').onclick=()=>run(()=>LAB.act(L,{kind:'super',mg:'success'},n,v.rec.bid),'초필살기');if($('sup-f'))$('sup-f').onclick=()=>run(()=>LAB.act(L,{kind:'super',mg:'fail'},n,v.rec.bid),'초필살기')}
const CH_STATE={story:'비전투 (원본: 전투 없음)',locked:'🔒 잠김','under-lv':'레벨 미달',open:'진입 가능','passed-lv':'레벨 통과'};
function chapterTable(d){if(!L.master)return '';const lv=GR.levelOf(d);const rows=LM.chapters(L.master,lv,d.kills);const miss=(L.master.missing.length?` · 원본에 없는 챕터: ${L.master.missing.join(', ')} (만들지 않음)`:'')+((L.master.nonBattle||[]).length?` · 비전투 챕터: ${L.master.nonBattle.join(', ')}`:'');
 return `<details id="chapters"><summary>챕터 진행 (후보, ${rows.filter(r=>r.state!=='locked').length}/${rows.length} 열림)${esc(miss)}</summary><table><tr><th>챕터</th><th>Lv</th><th>전투</th><th>후보 지역</th><th>상태</th></tr>${rows.map(r=>`<tr data-ch="${r.ch}" data-st="${r.state}"><td>${r.ch}</td><td>${r.lv[0]}~${r.lv[1]}</td><td>${r.nonBattle?'없음':r.battles==null?'-':r.battles}</td><td>${esc(r.cand.map(id=>(L.master.regions.find(x=>x.id===id)||{}).name).join(', '))}</td><td>${CH_STATE[r.state]}</td></tr>`).join('')}</table><p class="muted">챕터 몬스터 편성은 원본 편성 파일이 없어 미확정 — 완료 판정 없음</p></details>`}
/* 8차: 전직 경로에서 자동 연결된 특수(fx3) — 플레이 화면 버튼 (MP·미니게임 없음, 같은 판정 번호). 패시브는 상시 표시. 원본 설명 그대로 보여 줌 */
/* 효과 지원 표시: 분류기가 못 읽은 문구(unsupported)가 있으면 일부만, 읽은 효과가 없으면 미지원 */
const partTag=(g,sep)=>{const u=(g.unsupported||[]).length,e=(g.effects||[]).length;return u&&!e?sep+'효과 미지원':u?sep+'일부만 적용':''};
function fx3Bar(v){const rec=v.rec,B=v.B;if(!rec.fx3||!rec.fx3.groups)return '';const S=B.fx3life||{on:{},cd:{}};const txt=id=>{const C=L.jobs&&L.jobs.C;const x=C&&C.specials.concat(C.passives).find(y=>'v12:'+y.id===id);return x?x.text:''};
 const sp=rec.fx3.groups.filter(g=>g.kind==='special'),pa=rec.fx3.groups.filter(g=>g.kind==='passive');if(!sp.length&&!pa.length)return '';
 return '<div class="fx3">'+sp.map(g=>{const on=S.on[g.id],cd=S.cd[g.id]|0;const act=!!(on&&on.eff&&on.eff.some(e=>e&&(e.left===Infinity||e.left>0)));
  return `<button class="fx3b" data-fx3="${esc(g.id)}" ${!act&&!cd&&B.phase==='player'&&!UI.busy?'':'disabled'} title="${esc(txt(g.id))}">✨ ${esc(g.name||'특수')} <span class="muted">${act?'켜짐':cd?'다시 쓰려면 '+cd+'턴':esc(txt(g.id))}${partTag(g,' · ')}</span></button>`}).join('')+
  pa.map(g=>`<span class="tag" title="${esc(txt(g.id))}">상시 ${esc(g.name||'패시브')}${partTag(g,' ')}</span>`).join('')+'</div>'}
function fxBar(v){if(v.rec.fx3&&!DIAG)return fx3Bar(v);const B=v.B;if(!B.fxDefs||!B.fxDefs.length)return '';return '<div class="row">'+B.fxDefs.map(f=>{if(f.kind==='passive')return `<span class="tag">상시 ${esc(f.name)}</span>`;
 const on=B.fx.on.find(x=>x.id===f.id),cd=B.fx.cd[f.id]|0;return `<button data-fx="${f.id}" ${!on&&!cd&&B.phase==='player'&&!UI.busy?'':'disabled'}>${esc(f.name)} ${on?'· 지속 '+on.left+'턴':cd?'· 대기 '+cd+'턴':'(행동 없음)'}</button>`}).join('')+'</div>'}
/* 물약 최종 밸런스: 다음 전투 준비 (전투에서 이긴 뒤 다음 전투 전만). 지금·최대 HP·MP, 가진 물약, 실제 회복량, 남은 한도, 이번 쉬는 시간 사용 여부.
   한도 때문에 기본 회복량을 다 못 채우면 쓰기 전에 실제 회복량을 보여 줌. 가진 물약만, 자동 사용 없음 */
const POT_USE_WHY={battle:'전투 중에는 쓸 수 없어요','before-first':'첫 전투를 이긴 뒤에 쓸 수 있어요','hunt-over':'다음 전투가 없어서 쓸 수 없어요',single:'전투가 한 번뿐인 곳이라 쓸 수 없어요','no-hunt':'전투에서 이긴 뒤, 다음 전투 전에 쓸 수 있어요','no-attempt':'다음 전투를 시작하면 쓸 수 있어요',used:'이번 쉬는 시간에 이미 썼어요',full:'이미 가득 차 있어요',cap:'이번 챕터에 물약으로 채울 수 있는 만큼 다 채웠어요','mp-off':'지금은 MP 를 쓰지 않아요',none:'물약이 없어요',limit:'이번 쉬는 시간에 이미 썼어요'};
const potUseWhy=w=>POT_USE_WHY[w]||why(w);
function potRow(x,i){const k=i.kinds[x.kind];return `<span class="qp-row"><button data-qp="${x.id}" ${x.ok?'':'disabled'}>${esc(x.label)} ×${x.have}${x.ok?` <b>+${x.amount}</b>${x.amount<x.base?` <small>(원래 +${x.base})</small>`:''}`:''}</button>${x.ok?'':`<small class="muted">${esc(potUseWhy(x.why))}</small>`}</span>`}
function quickPot(d){const SH=B.LAB_SHOP;if(!SH||DIAG)return '';const i=LAB.potInfo(L);if(!i||!i.gap)return '';const H=i.kinds.hp,M=i.kinds.mp;
 const line=(n,k)=>k.max==null?'':`<span>${n} <b>${k.cur}/${k.max}</b></span>`;const gapTxt=k=>k.usedGap?'썼어요':'1개 쓸 수 있어요';
 return `<div class="quickpot potprep" data-gap="${d.labHunt?d.labHunt.at:''}"><b>🧪 다음 전투 준비</b><div class="row">${line('❤️ HP',H)}${line('💧 MP',M)}</div>
 <div class="muted">이번 챕터에 물약으로 더 채울 수 있는 양: HP ${H.left}${M.max==null?'':' · MP '+M.left}</div>
 <div class="muted">이번 쉬는 시간: 체력 물약 ${gapTxt(H)}${M.max==null?'':' · 마나 물약 '+gapTxt(M)}</div>
 ${i.list.length?`<div class="row">${i.list.map(x=>potRow(x,i)).join('')}</div>`:'<div class="muted">가진 물약이 없어요.</div>'}</div>`}
const rid=()=>'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
/* 물약 상점 (2026-12-15 확정, 같은 날 등급별로 개정): 종류 탭(체력·마나) → 등급 탭(하급~최상급) → 낱개 1개 + 묶음 3세트. 상품에는 종류·묶음 수량·총액만. 개당 가격·계산식·추천·평가·절약 금액은 어디에도 없음.
   모든 상품 카드는 같은 크기·같은 모양. 살 수 없으면 실제 사유만 보여 주고 다른 상품을 대신 고르지 않음. 구매 확인창: 고른 묶음·총액·구매·취소만 */
const POT_WHY={gold:'골드가 부족해요',carry:'물약을 더 담을 수 없어요',stale:'화면이 바뀌었어요. 다시 골라 주세요','need-n':'화면이 바뀌었어요. 다시 골라 주세요','other-char':'다른 캐릭터의 화면이에요. 다시 골라 주세요',offer:'지금은 살 수 없어요','stock-changed':'물건이 바뀌었어요. 다시 골라 주세요',potion:'지금은 살 수 없어요',error:'저장하지 못했어요. 다시 해 주세요','space-ls':'저장하지 못했어요. 다시 해 주세요','space-idb':'저장하지 못했어요. 다시 해 주세요',broken:'저장하지 못했어요. 다시 해 주세요',busy:'잠시 뒤에 다시 해 주세요',reentrant:'잠시 뒤에 다시 해 주세요'};
const lvGa=n=>'레벨 '+n+('2459'.includes(String(n).slice(-1))?'가':'이');   /* 4가 · 7이 · 10이 */
const potWhy=(w,c)=>w==='lock'&&c&&c.lv?lvGa(c.lv)+' 되면 살 수 있어요':POT_WHY[w]||'지금은 살 수 없어요';
const bottle=k=>`<svg class="ps-bt" viewBox="0 0 24 32" aria-hidden="true"><rect x="9" y="2" width="6" height="5" rx="1" fill="#8a5a2b"/><path d="M8 7h8v4l4 6v9a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-9l4-6Z" fill="${k==='mp'?'#3d6fe0':'#e0433b'}" stroke="#3a2a1a" stroke-width="1.2"/><ellipse cx="9" cy="19" rx="1.6" ry="3" fill="#fff" opacity=".55"/></svg>`;
const offerText=o=>{const p=B.LAB_SHOP.potionOf(o.potion);return `${p.label||p.name} ${o.qty}개 · ${o.gold}골드`};
/* 좁은 칸에서 줄이 바뀌어도 '수량'과 '총액'이 각각 한 덩어리로 남게 (글자는 offerText 와 같음) */
const offerHtml=o=>{const p=B.LAB_SHOP.potionOf(o.potion);return `<span class="ps-n">${esc(p.label||p.name)} ${o.qty}개</span> <span class="ps-g">· ${o.gold}골드</span>`};
function potionShop(d){const SH=B.LAB_SHOP,pots=d.labPotions||{};const kind=UI.shopTab==='mp'?'mp':'hp';const tier=SH.POT_TIERS.some(T=>T.t===UI.shopTier)?UI.shopTier:1;
 const p=SH.potionOf(kind+'-t'+tier),open=SH.tierOpen(d,p);
 return `<div class="pshop" data-tab="${kind}" data-tier="${tier}"><h3>물약 상점</h3>
 <div class="ps-have" id="ps-have"><span class="ps-gold">🪙 골드 <b>${d.gold|0}</b></span><span>${bottle(kind)}${esc(p.label)} <b>${pots[p.id]|0}/${SH.holdOf(p)}</b></span></div>
 <div class="ps-tabs" role="tablist">${[['hp','체력 물약'],['mp','마나 물약']].map(([k,l])=>`<button role="tab" data-pt="${k}" aria-selected="${k===kind}">${l}</button>`).join('')}</div>
 <div class="ps-tabs ps-tiers" role="tablist">${SH.POT_TIERS.map(T=>{const q=SH.potionOf(kind+'-t'+T.t),o=SH.tierOpen(d,q);return `<button role="tab" data-ptier="${T.t}" aria-selected="${T.t===tier}">${esc(T.name)}${o?'':' 🔒'}</button>`}).join('')}</div>
 <p class="ps-msg" id="ps-msg" role="status" aria-live="polite">${esc(UI.shopMsg||'')}</p>
 ${open?`<div class="ps-grp" data-k="${kind}"><div class="ps-cards">${SH.offersFor(d,p.id).map(o=>`<button class="ps-card" data-offer="${o.id}">${bottle(kind)}<span class="ps-t">${offerHtml(o)}</span></button>`).join('')}</div></div>`
  :`<p class="ps-lock">🔒 ${lvGa(p.openLv)} 되면 살 수 있어요</p>`}</div>`}
function askBuy(o){const y=$('cyes'),n=$('cno'),y0=y.textContent,n0=n.textContent;y.textContent='구매';n.textContent='취소';$('confirm').classList.add('ps-ask');
 return ask(`<b class="ps-q">${esc(offerText(o))}</b>`,false).then(v=>{y.textContent=y0;n.textContent=n0;$('confirm').classList.remove('ps-ask');return v})}
async function tapOffer(id){if(UI.busy)return;const SH=B.LAB_SHOP,d=LAB.read(L);if(!d||!d.cls)return;const o=SH.offerOf(d,id);if(!o)return;
 const c=SH.canBuyBundle(d,id);if(!c.ok){UI.shopMsg=potWhy(c.why,c);render();return}
 const ex={n:d.labShopN|0,cid:d.labCid||null},req=rid();UI.shopMsg='';
 if(!await askBuy(o)){render();return}
 UI.busy=true;let r;try{r=await LAB.buyBundle(L,id,req,ex)}catch(e){r={ok:false,why:'error'}}finally{UI.busy=false}
 UI.shopMsg=r&&r.ok?'':potWhy(r&&r.why,r);render()}
function renderShop(d){const el=$('shop');if(!el)return;if(!d||!d.cls){el.innerHTML='';return}const SH=B.LAB_SHOP;const inb=!!(d.labBattle&&!d.labBattle.end);const pots=d.labPotions||{};
 const mk=KD.levelOf(d.kingdom,'market');const own=SH.POTIONS.filter(p=>(pots[p.id]|0)>0);const pin=LAB.potInfo(L),pok=id=>{const x=pin&&pin.list.find(y=>y.id===id);return !!(x&&x.ok)};
 el.innerHTML=tip('pot','물약은 전투에서 이긴 뒤, 다음 전투 전에만 쓸 수 있어요. 쉬는 시간마다 체력 물약 1개, 마나 물약 1개까지예요.')+potionShop(d)+
  `<h3 style="margin:8px 0 4px">가진 물약</h3><p class="muted">물약은 전투에서 이긴 뒤, 다음 전투 전에만 쓸 수 있어요.</p>`+
  (own.length?own.map(p=>`<div class="row" data-pot="${p.id}"><span style="min-width:170px">${esc(p.label||p.name)} · ${pots[p.id]|0}개</span><button data-pu="${p.id}" ${pok(p.id)?'':'disabled'}>쓰기</button></div>`).join(''):'<p class="muted">가진 물약이 없어요.</p>')+
  `<h3 style="margin:8px 0 4px">일반 장비 상점 ${mk>=SH.SHOP.needMarket?'':'<span class="muted">(시장 Lv'+SH.SHOP.needMarket+' 필요)</span>'}</h3>`+
  LAB.shopStock(L).map(it=>`<div class="row" data-shop="${it.slot}">${gradeChip(it.grade)}<span>${esc(slotName(it.slot))} Lv${it.lv} · ${esc(statLine(it))}</span><button data-si="${it.slot}" data-pv="${esc(it.uid)}" ${mk>=SH.SHOP.needMarket&&d.gold>=it.shopPrice?'':'disabled'}>${it.shopPrice} 골드</button></div>`).join('');
 const sn=d.labShopN|0;   // 5차: 이 화면이 본 상점 상태 번호 (이전 화면 요청 거부)
 el.querySelectorAll('[data-offer]').forEach(b=>b.onclick=()=>tapOffer(b.dataset.offer));
 el.querySelectorAll('[data-pt]').forEach(b=>b.onclick=()=>{UI.shopTab=b.dataset.pt;UI.shopMsg='';render()});
 el.querySelectorAll('[data-ptier]').forEach(b=>b.onclick=()=>{UI.shopTier=+b.dataset.ptier;UI.shopMsg='';render()});
 el.querySelectorAll('[data-pu]').forEach(b=>b.onclick=()=>run(()=>LAB.usePotion(L,b.dataset.pu,rid(),{n:sn,cid:d.labCid||null}),'물약'));
 el.querySelectorAll('[data-si]').forEach(b=>b.onclick=()=>run(()=>LAB.buyItem(L,b.dataset.si,rid(),{n:sn,cid:d.labCid||null,item:b.dataset.pv}),'장비 사기'))}
function renderBoxes(d){const el=$('boxes');if(!d||!d.cls){el.innerHTML='';return}
 const list=(d.drops||[]).filter(x=>x&&x.bid);if(!list.length){el.innerHTML='<p class="muted">상자가 없어요. 몬스터를 잡으면 나와요 (기존 드롭률).</p>';return}
 el.innerHTML=list.map(x=>{const op=LAB.boxOpened(d,x.bid);return `<div class="row"><span>🎁 ${esc(x.kind)} Lv${x.lv} · ${esc(D.MONSTERS[x.from]?D.MONSTERS[x.from].n:x.from)}</span>${op?'<span class="muted">열림</span>':`<button data-b="${x.bid}">열기</button>`}</div>`}).join('');
 el.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>run(async()=>{const before=new Set((LAB.read(L).bag||[]).filter(Boolean).map(x=>x.uid));const r=await LAB.openBox(L,b.dataset.b);if(r&&r.ok!==false){const it=(LAB.read(L).bag||[]).find(x=>x&&!before.has(x.uid));if(it)celebrate('eq',SC.SLOT_EMO[it.slot]||'🎁',(EB.GRADE_UI[it.grade]||{n:''}).n+' '+slotName(it.slot)+' 획득!',SC.itemKeys(it,LAB.read(L).cls))}return r},'상자 열기'))}
function renderBag(d){const el=$('bag'),dt=$('detail');if(!d||!d.cls){el.innerHTML='';dt.innerHTML='';return}
 const f=$('filter');if(f.options.length<2)D.EQUIP_SLOTS.forEach(([s,n])=>f.add(new Option(n,s)));
 let bag=EB.sortBag(d.bag.filter(x=>x&&x.uid),$('sort').value,d);bag=EB.filterBag(bag,{slot:f.value||null,wearable:$('wearOnly').checked},d);
 const worn=new Set(Object.values(d.eq||{}).filter(v=>typeof v==='string'));
 el.innerHTML=tip('bag','장비를 누르면 입었을 때 ▲ 좋아지는 점과 ▼ 나빠지는 점이 보여요.')+(bag.length?bag.map(it=>`<div class="item ${UI.sel===it.uid?'sel':''}" data-u="${it.uid}" style="border-left-color:${(EB.GRADE_UI[it.grade]||{}).col}">${art(SC.itemKeys(it,d.cls),SC.SLOT_EMO[it.slot]||'📦','mini')}${gradeChip(it.grade)}<span>${esc(slotName(it.slot))} Lv${it.lv}${it.cls?' · '+esc(D.CLASSES[it.cls].n):''}</span>${worn.has(it.uid)?'<span class="tag">착용</span>':''}</div>`).join(''):'<p class="muted">장비가 없어요.</p>');
 el.querySelectorAll('[data-u]').forEach(x=>x.onclick=()=>{UI.sel=x.dataset.u;render()});
 const it=UI.sel&&EQ.findItem(d,UI.sel);if(!it){dt.innerHTML='';return}
 const de=EB.detail(it,d),cmp=EQ.compare(d,it.uid,LAB.cfg()),ce=EQ.canEquip(d,it.uid,{allowTest:true,battleKey:d.labBattle&&!d.labBattle.end?'b':null}),cs=EB.canSell(d,it.uid),pr=LAB.price(it);
 const dd=k=>{const x=cmp?cmp[k]:null;return x==null?'-':(x>=0?'+':'')+x};
 dt.innerHTML=`<div style="border:1px solid var(--line);border-radius:8px;padding:8px;margin-top:6px"><div class="row">${gradeChip(it.grade)}<b>${esc(slotName(it.slot))}</b><span>Lv${it.lv} (착용 Lv${it.req})</span>${de.test?'<span class="tag">시험</span>':''}${de.otherClass?'<span class="tag">다른 직업</span>':''}</div>
 <div>${esc(statLine(it))}</div>${cmp?`<div class="cmp"><span class="muted" style="background:none">착용하면</span>${[['weaponAtk','공격'],['def','방어'],['maxHp','최대 HP'],['glovesAtkPending','장갑 공격']].map(([k,n])=>{const x=cmp[k];return x==null?'':`<span class="${x>0?'up':x<0?'dn':''}">${n} ${x>0?'▲ +'+x:x<0?'▼ '+x:'같음'}</span>`}).join('')}</div>`:''}
 <div class="row"><button id="d-eq" ${ce.ok?'':'disabled'}>착용</button><button id="d-sell" ${cs.ok&&pr!=null?'':'disabled'}>판매 ${pr==null?'':pr+' 골드'}</button><span class="muted">${ce.ok?'':'착용 불가: '+esc(why(ce.why))} ${cs.ok?'':'판매 불가: '+esc(why(cs.why))}</span></div></div>`;
 $('d-eq').onclick=()=>run(()=>LAB.equip(L,it.uid),'착용');
 $('d-sell').onclick=async()=>{const c=EB.sellConfirm(Object.assign({},it,{test:false}),null);const strong=EB.GRADE_ORDER.indexOf(it.grade)>=EB.GRADE_ORDER.indexOf('epic');
  if(await ask(`${strong?'<b>영웅 이상 장비예요.</b><br>':''}${esc(EB.GRADE_UI[it.grade].n)} ${esc(slotName(it.slot))} Lv${it.lv} 을(를) ${pr} 골드에 팔까요?`,strong))run(()=>LAB.sellLogged(L,it.uid),'판매')}}
function renderEq(d){const el=$('eq');if(!d||!d.cls){el.innerHTML='';return}
 el.innerHTML='<table>'+D.EQUIP_SLOTS.map(([s,n])=>{const it=EQ.itemAt(d,s);const v=d.eq[s];const lab=it&&it.uid?`${gradeChip(it.grade)} Lv${it.lv} ${esc(statLine(it))}`:(v&&v.base?esc(v.n)+' (견습)':'<span class="muted">비어 있음</span>');
  return `<tr><td>${art(SC.itemKeys(it&&it.uid?it:{slot:s},d.cls),SC.SLOT_EMO[s]||'📦','mini')} ${esc(n)}</td><td>${lab}</td><td>${it&&it.uid?`<button data-x="${s}">해제</button>`:''}</td></tr>`}).join('')+'</table>';
 el.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>run(()=>LAB.unequip(L,b.dataset.x),'해제'))}
function renderKingdom(d){const el=$('kingdom');if(!d||!d.cls){el.innerHTML='';return}if(V2UI&&V2UI.kingdom(d))return;const k=KD.check(d.kingdom)||KD.create();const s=KD.summary(d);
 const o=d.labOpts||{},TU=B.LAB_TUNE;
 const opt=REL?'':`<details class="labopts"><summary>시험 후보 설정 (10차 비교용, 확정 아님)</summary><p class="muted">지금: 최종 보스 CH25 ${esc(o.ch24||(TU?TU.DEFAULT:'A'))}안 · 물약 사냥당 ${o.potCap||'기본'}회 · 건설 비용 ${esc(o.kdCost||'A')}안</p>
  <div class="row"><button id="lo-rec">10차 추천 후보 적용 (최종 CH25 C · 물약 2회 · 비용 D2)</button><button id="lo-reset">기본으로</button></div></details>`;
 el.innerHTML=tip('kd','골드로 건물을 지으면 왕국이 자라요. 왕궁 레벨을 올리면 다른 건물도 더 높이 지을 수 있어요.')+`<div class="row"><button class="pri" id="kret">왕국 복귀 (HP·MP 100%, 게이지 0)</button></div><p>💰 가진 골드 <b>${d.gold|0}</b> <span class="muted">골드 기록: 획득 ${s.earn} · 사용 ${s.spend} (후보표, 효과 미연결)</span></p><table>`+
  KD.CANDIDATES.map(c=>{const lv=KD.levelOf(k,c.id),cost=KD.costOf(k,c.id,KD.planOf?KD.planOf(d):'A'),u=KD.canUpgrade(d,c.id);return `<tr><td>${esc(c.name)} Lv${lv}/${c.max}</td><td class="muted">${esc(c.effect)}</td><td>${cost==null?'최대':`<button data-k="${c.id}" ${u.ok?'':'disabled'}>${cost} 골드</button>${u.ok?'':`<br><span class="muted">${u.why==='gold'?`골드 ${cost-(d.gold|0)} 더 필요`:u.why==='hall'?'왕궁 레벨을 먼저 올려요':''}</span>`}`}</td></tr>`}).join('')+'</table>'+opt;
 $('kret').onclick=()=>run(()=>LAB.kingdom(L),'왕국 복귀');if($('lo-rec'))$('lo-rec').onclick=()=>run(()=>LAB.setLabOpts(L,{ch24:'C',potCap:2,kdCost:'D2'}),'시험 후보 적용');if($('lo-reset'))$('lo-reset').onclick=()=>run(()=>LAB.setLabOpts(L,{ch24:null,potCap:null,kdCost:null}),'시험 후보 기본');el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>run(async()=>{const r=await LAB.build(L,b.dataset.k,'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));if(r&&r.ok&&!r.dup)celebrate('build','🏗️',(KD.CANDIDATES.find(x=>x.id===b.dataset.k)||{name:b.dataset.k}).name+' '+r.lv+'단계 완성!');return r},'건설'))}
function renderJob(d){const el=$('job');if(!d||!d.cls){el.innerHTML='';return}if(d.job&&d.job.src==='v12'){el.innerHTML='<p class="muted">원본 v12 전직을 쓰는 캐릭터예요. 전직·스킬은 아래 칸에서 해요. (자리표시 시험 트리는 쓰지 않아요)</p>';return}const cur=JB.current(d),ch=JB.choices(d);if(!cur){el.innerHTML='<p class="muted">전직 경로를 이 트리에서 찾을 수 없어요.</p>';return}
 el.innerHTML=`<p>지금: <b>${esc(cur.name)}</b> <span class="muted">(기본 직업 ${esc(D.CLASSES[d.cls].n)} 유지)</span></p>`+(ch.length?ch.map(n=>{const r=JB.canAdvance(d,n.id,null,{allowDraft:true,questDone:UI.quest});
  return `<div class="row"><span>${esc(n.name)} (Lv${n.level})</span><label class="muted"><input type="checkbox" data-q="${n.quest.id}" ${UI.quest.has(n.quest.id)?'checked':''}>시험 퀘스트 완료</label><button data-j="${n.id}" ${r.ok?'':'disabled'}>전직</button><span class="muted">${r.ok?'':esc(why(r.why))}</span></div>`}).join(''):'<p class="muted">더 이상 전직 없음</p>')+'<p class="muted">전직 이름·분기·퀘스트는 미확정이라 자리표시입니다.</p>';
 el.querySelectorAll('[data-q]').forEach(x=>x.onchange=()=>{x.checked?UI.quest.add(x.dataset.q):UI.quest.delete(x.dataset.q);render()});
 el.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>run(()=>LAB.advanceJob(L,b.dataset.j,[...UI.quest]),'전직'))}
['sort','filter','wearOnly'].forEach(id=>$(id).onchange=render);
$('reset').onclick=async()=>{if(!await ask(REL?'이 기기의 게임 기록(캐릭터·장비·왕국)을 모두 지워요. 되돌릴 수 없어요. 보호자와 함께 확인해 주세요.':'시험 자료(bp2lab: 키와 시험 IndexedDB)만 지웁니다. 운영 저장은 건드리지 않아요.',true))return;L.close();
 for(const k of L.ls.keys())L.ls.removeItem(k);await new Promise(r=>{const q=indexedDB.deleteDatabase(L.idbName);q.onsuccess=q.onerror=q.onblocked=()=>r()});location.reload()};
window.addEventListener('storage',e=>{if(e.key&&e.key.indexOf(L.ls.prefix)===0&&!UI.busy)render()});   // 다른 창에서 바뀌면 다시 그림
/* 14차: 출시 모의 — 내장 콘텐츠(BP_REL.bundle)를 처음 한 번(또는 콘텐츠 판이 바뀌었을 때) 적용. 실패하면 화면에 안내만 */
if(REL&&window.BP_REL.bundle){const want=String(window.BP_REL.contentId||'');if(!(window.__labRc&&window.__labRc.relId===want&&L.master&&L.jobs)){const r=loadBundle(JSON.stringify(window.BP_REL.bundle));if(r.ok){window.__labRc.relId=want;try{L.ls.setItem(BKEY,JSON.stringify(window.__labRc))}catch(e){}}else say('게임 자료를 읽지 못했어요: '+r.why)}}
if(B.GUI)B.GUI.bind({L,LAB,UI,B,SC,ART,art,go,run,render,esc,REL,DIAG,TABS_ON,TUT_ON,viewOpts,read:()=>LAB.read(L)});   // UI 재설계: 게임 화면 켜기 (#gui=0 이면 기존 화면)
if(V2UI)V2UI.attach({L,LAB,run,ask,celebrate,go,render,art,rid,say,why,UI});
render();window.__labReady=true;
/* 8차: 열 때 원장 대조 (백업 복원 뒤 원장이 앞서 있으면 상자 열기·판매를 지금 한 번만 반영. 막힘이면 이유를 기록 화면에) */
(()=>{const d=LAB.read(L);if(!d||!d.cls||!L.ledger)return;L.ledger().then(env=>{const b=env&&env.bound;if(b&&b.ok===false&&b.why){say('저장 기록 대조: '+why(b.why));render();return}return B.LEDGER.reconcile(env).then(s=>{if(s&&!s.ok&&s.why)say('저장 기록 대조: '+why(s.why));render()})}).catch(()=>{})})();
if(!DIAG){const d0=LAB.read(L);if(d0&&d0.labBattle&&!d0.labBattle.end)window.__labResume=playRun(()=>LP.resume(L,$('mghost')),'이어 하기')}
})();
