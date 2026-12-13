/* 두뇌 RPG · 4차 시험: EP1 시험용 마스터 (BP2.LAB_MASTER)
   - 원본 EP1 몬스터 JSON(v2 초안)을 실행 중에만 읽어 시험 환경 전용 몬스터로 바꾼다. 저장소에는 수치를 넣지 않는다 (CI 는 합성 자료).
   - 확정 엔진 몬스터 6종(rpg2/data.js)은 건드리지 않는다. 시험 몬스터는 id 앞에 'ep1t_' 를 붙이고 lab:true 로 표시해
     기본 사냥 몬스터 추첨(hunt.poolLv)에 섞이지 않는다.
   - 원본에 없는 연결(챕터별 몬스터 편성, 지역 해금, 장비 드롭 확률, 장비 출처 대응)은 '후보'로만 만든다:
       드롭 확률: 엔진의 같은 급 몬스터 값을 그대로 따라 쓴다 (일반 5%·상급 10%·보스급 10%, 보스급만 장신구 포함)
       장비 출처: 장비 원본의 출처 이름에 급을 대응 (일반→일반 몬스터, 상급→상급 몬스터, 중간 보스→네임드, 군단장→4대 천왕, 최종 보스→화염룡)
       사냥 구성: 기본 사냥(5회 전투)의 모양을 따른 지역 사냥 + 보스 도전 1회 전투
       몬스터 방어력: 원본 값은 기록만 하고 전투에는 쓰지 않는다 (지금 엔진 피해 공식에 몬스터 방어 없음)
   - 그림은 자리표시: 이름에 맞는 기존 몬스터 그림을 고르고, 없으면 지역 색의 오크 그림. 완성 그림이 아니다. */
(function(root){
'use strict';
const isObj=x=>x!=null&&typeof x==='object'&&!Array.isArray(x);
/* 원본 해시 (FNV-1a 두 갈래, 16자리 16진수): 키 순서를 정렬한 JSON 기준 — 같은 내용이면 같은 해시 */
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':isObj(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
function hashOf(x){const s=canon(x);let a=0x811c9dc5,b=0x01000193^0x5bd1e995;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,0x01000193)>>>0;b=Math.imul(b^(c+i&0xffff),0x01000193)>>>0}return ('00000000'+a.toString(16)).slice(-8)+('00000000'+b.toString(16)).slice(-8)}
const PFX='ep1t_';
const RANKS=Object.freeze(['일반','상급','중간 보스','군단장','최종 보스']);
const BOSSY=r=>r==='중간 보스'||r==='군단장'||r==='최종 보스';
/* 후보: 엔진 같은 급 드롭 (skeleton 5%, golem·orc 10%, goblinKing 10%+장신구) */
const RANK_DROP=Object.freeze({'일반':{p:.05,acc:false},'상급':{p:.1,acc:false},'중간 보스':{p:.1,acc:true},'군단장':{p:.1,acc:true},'최종 보스':{p:.1,acc:true}});
/* 후보 (U16 미확정): 장비 원본 출처 이름 앞부분과 대응 */
const RANK_SRC=Object.freeze({'일반':'일반 몬스터','상급':'상급 몬스터','중간 보스':'네임드','군단장':'4대 천왕','최종 보스':'화염룡'});
const REGION_COL=['#7cc44a','#6b7f5a','#b8643a','#d0482a','#4a4a5e','#e0602a'];
const LOOKS=[[/슬라임/,{look:'slime',box:75,atkType:'hop'}],[/고블린/,{look:'goblin',box:90,atkType:'lunge'}],[/스켈레톤|해골/,{base:'skeleton',look:'skeletonSoldier',acc:[],box:150,atkType:'lunge'}],
 [/골렘/,{base:'golem',look:'rockGolem',acc:[],box:170,atkType:'slam'}],[/오크/,{look:'orc',box:170,atkType:'slam'}]];
function artOf(m,ri){const hit=LOOKS.find(([re])=>re.test(m.name));const a=Object.assign({look:'orc',box:170,atkType:'slam'},hit?hit[1]:{});
 if(!hit)a.lookGuess=true;/* 10차: 이름이 안 맞아 기본 몸(orc)을 빌린 것 — 공용 그림 키로는 쓰지 않음 (늑대·거미가 오크 그림으로 나오지 않게) */a.col=REGION_COL[ri%REGION_COL.length];a.sz=BOSSY(m.rank)?1.2:1;if(BOSSY(m.rank))a.boss=true;a.placeholder=true;return a}

/* 원본 검사: 형식만 본다 (수치를 고치지 않는다) */
function check(x){const err=[];if(!isObj(x))return ['type'];if(!Array.isArray(x.monsters)||!x.monsters.length)return ['monsters'];
 const ids=new Set();for(const m of x.monsters){const id=m&&m.id;if(typeof id!=='string'||!/^[A-Za-z0-9_]{1,40}$/.test(id)){err.push('id');continue}if(ids.has(id))err.push('dup:'+id);ids.add(id);
  if(typeof m.name!=='string'||!m.name)err.push('name:'+id);if(typeof m.region!=='string'||!m.region)err.push('region:'+id);if(!RANKS.includes(m.rank))err.push('rank:'+id);
  for(const k of ['level','hp','attack','xp','gold_min','gold_max'])if(!(Number.isInteger(m[k])&&m[k]>=0))err.push(k+':'+id);
  if(Number.isInteger(m.level)&&(m.level<1||m.level>50))err.push('level:'+id);if(Number.isInteger(m.hp)&&m.hp<1)err.push('hp:'+id);
  if(m.gold_min>m.gold_max)err.push('gold:'+id)}
 if(x.chapter_results!=null&&!Array.isArray(x.chapter_results))err.push('chapters');
 for(const c of x.chapter_results||[])if(!(Number.isInteger(c.chapter)&&Number.isInteger(c.start_level)&&Number.isInteger(c.end_level)&&c.start_level<=c.end_level))err.push('chapter:'+(c&&c.chapter));
 return err}

/* 원본 → 시험 마스터 (수치 그대로) */
function build(x){const err=check(x);if(err.length)return {ok:false,err};
 const regions=[],monsters={};
 for(const m of x.monsters){let r=regions.find(r=>r.name===m.region);if(!r){r={id:'r'+(regions.length+1),name:m.region,lv:[m.level,m.level],mons:[]};regions.push(r)}
  r.lv=[Math.min(r.lv[0],m.level),Math.max(r.lv[1],m.level)]}
 regions.sort((a,b)=>a.lv[0]-b.lv[0]||a.lv[1]-b.lv[1]);regions.forEach((r,i)=>{r.order=i+1});
 for(const m of x.monsters){const ri=regions.findIndex(r=>r.name===m.region),r=regions[ri];const id=PFX+m.id;const dr=RANK_DROP[m.rank];
  const pool=[{lv:m.level,kind:'weapon'},{lv:m.level,kind:'armor'}];if(dr.acc)pool.push({lv:m.level,kind:'accessory'});
  monsters[id]={id,n:m.name,lv:m.level,hp:[m.hp,m.hp],atk:[m.attack,m.attack],exp:m.xp,gold:[m.gold_min,m.gold_max],boss:BOSSY(m.rank),
   drop:{p:dr.p,pool},art:artOf(m,ri),lab:true,labSrc:RANK_SRC[m.rank],rank:m.rank,region:r.id,srcId:m.id,def:Number.isInteger(m.defense)?m.defense:null,refLv:Number.isInteger(m.reference_player_level)?m.reference_player_level:null};
  r.mons.push(id)}
 // 챕터: 원본 결과표의 레벨 범위만. 몬스터 편성은 원본(전투 편성 파일)이 없어 비워 두고, 레벨이 겹치는 지역을 후보로
 const rows=(x.chapter_results||[]).map(c=>({ch:c.chapter,lv:[c.start_level,c.end_level],battles:Number.isInteger(c.battle_count)?c.battle_count:null,xp:Number.isInteger(c.xp)?c.xp:null,
  target:typeof c.target_clear_rate==='number'?c.target_clear_rate:null,clear:typeof c.clear_rate==='number'?c.clear_rate:null,
  candRegions:regions.filter(r=>r.lv[0]<=c.end_level&&r.lv[1]>=c.start_level).map(r=>r.id),monsters:null})).sort((a,b)=>a.ch-b.ch);
 // 원본 노트의 'CHnn 전투 없음' 은 비전투 챕터로 보존 (전투·몬스터를 만들지 않음). 노트에도 없는 빈 번호만 missing
 const noteTxt=JSON.stringify(x.model_notes||x.notes||'');const nb=new Set();noteTxt.replace(/CH0*(\d+)\s*전투\s*없음/g,(_,n)=>{nb.add(+n);return _});
 const nums=rows.map(r=>r.ch),max=Math.max(nums.length?Math.max(...nums):0,...[...nb]),missing=[],nonBattle=[];
 for(let i=1;i<=max;i++)if(!nums.includes(i)){if(nb.has(i)){nonBattle.push(i);const prev=rows.filter(r=>r.ch<i).pop(),next=rows.find(r=>r.ch>i);
   rows.push({ch:i,nonBattle:true,lv:prev&&next?[prev.lv[1],next.lv[0]]:null,battles:0,xp:null,target:null,clear:null,candRegions:[],monsters:null,note:'원본 노트: 전투 없음'})}else missing.push(i)}
 rows.sort((a,b)=>a.ch-b.ch);
 return {ok:true,master:{id:'ep1-v2-test',hash:hashOf({monsters:x.monsters,chapter_results:x.chapter_results||null,notes:x.model_notes||x.notes||null}),status:'test',src:typeof x.version==='string'?x.version:(x.version!=null?String(x.version):null),regions,monsters,chapters:rows,missing,nonBattle,
  count:{monsters:Object.keys(monsters).length,regions:regions.length,chapters:rows.length,battleChapters:rows.filter(r=>!r.nonBattle).length,maxChapter:max}}}}

/* 설치: 시험 환경(시험 페이지·Node 시뮬레이션)의 몬스터 표에만 넣는다. 같은 마스터를 다시 넣어도 같다 */
function install(master,D){if(!master||!D||!D.MONSTERS)return false;for(const [id,m] of Object.entries(master.monsters))D.MONSTERS[id]=m;return true}
function uninstall(master,D){if(!master||!D||!D.MONSTERS)return;for(const id of Object.keys(master.monsters))if(D.MONSTERS[id]&&D.MONSTERS[id].lab)delete D.MONSTERS[id]}
const installed=(D,ids)=>ids.every(id=>D.MONSTERS[id]);

/* 사냥 (후보): kind 'region' = 기본 사냥 모양 5회 전투 (일반 → 일반·상급 → 일반 2 → 상급+일반 → 중간 보스+일반),
                kind 'boss'   = 그 지역 군단장·최종 보스 1회 (없으면 null) */
const pk=(r,a)=>a[Math.floor(r()*a.length)];
function hunt(master,pick,r){if(!master||!pick)return null;const reg=master.regions.find(x=>x.id===pick.region);if(!reg)return null;
 const by=rank=>reg.mons.filter(id=>master.monsters[id].rank===rank);const N=by('일반'),S=by('상급'),MB=by('중간 보스'),BB=by('군단장').concat(by('최종 보스'));
 const nz=a=>a.length?a:N;let enc;
 if(pick.kind==='boss'){if(!BB.length)return null;enc=[{stage:'boss',ids:[pk(r,BB)]}]}
 else{if(!N.length)return null;enc=[{stage:'first',ids:[pk(r,N)]},{stage:'second',ids:[pk(r,N.concat(S))]},{stage:'third',ids:[pk(r,N),pk(r,N)]},
  {stage:'fourth',ids:[pk(r,nz(S)),pk(r,N)]},{stage:'final',ids:[pk(r,nz(MB)),pk(r,N)]}]}
 return {version:2,mode:'basic',id:'h'+Math.floor(r()*1e9).toString(36),encounters:enc,at:0,done:false,pending:[],lab:true,master:master.id,region:reg.id,kind:pick.kind==='boss'?'boss':'region'}}

/* 지역 해금·챕터 진행 (시험 정책 후보 P2 — 원본에 해금 정보 없음):
   지역을 '돌파' = 그 지역 군단장·최종 보스를 한 번 처치 (없으면 중간 보스를 모두 한 번씩). 첫 지역은 열려 있고, 앞 지역을 돌파하면 다음 지역이 열린다.
   챕터는 원본 결과표의 레벨 범위와 후보 지역만 있으므로 상태만 계산한다: 잠김(후보 지역이 모두 잠김) / 진입 가능(시작 Lv 이상) / 레벨 미달 / 레벨 통과(끝 Lv 이상). 챕터 완료 판정은 편성(P1) 확정 뒤 */
function clearOf(master,reg){const ms=reg.mons.map(id=>master.monsters[id]);const top=ms.filter(m=>m.rank==='군단장'||m.rank==='최종 보스');return (top.length?top:ms.filter(m=>m.rank==='중간 보스')).map(m=>m.id)}
function cleared(master,kills,reg){const need=clearOf(master,reg);kills=kills||{};return need.length>0&&(need.some(id=>master.monsters[id].rank!=='중간 보스')?need.some(id=>(kills[id]|0)>0):need.every(id=>(kills[id]|0)>0))}
function unlocked(master,kills){const out=[];for(let i=0;i<master.regions.length;i++){if(i===0||cleared(master,kills,master.regions[i-1]))out.push(master.regions[i].id);else break}return out}
function chapters(master,lv,kills){const open=new Set(unlocked(master,kills));return master.chapters.map(c=>c.nonBattle?{ch:c.ch,lv:c.lv,battles:0,cand:[],nonBattle:true,state:'story'}:({ch:c.ch,lv:c.lv,battles:c.battles,cand:c.candRegions,
 state:!c.candRegions.some(r=>open.has(r))?'locked':lv>=c.lv[1]&&c.lv[1]>c.lv[0]?'passed-lv':lv>=c.lv[0]?'open':'under-lv'}))}
const API={hashOf,clearOf,cleared,unlocked,chapters,PFX,RANKS,RANK_DROP,RANK_SRC,check,build,install,uninstall,installed,hunt};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else (root.BP2=root.BP2||{}).LAB_MASTER=API;
})(typeof window!=='undefined'?window:globalThis);
