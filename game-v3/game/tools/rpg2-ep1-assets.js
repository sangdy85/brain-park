// RPG2 EP1 그래픽 우선순위·생성 작업 목록 (4차 지시서 9절). 그림을 만들지 않는다 — 규격·프롬프트를 모으고 '없음'을 그대로 보고한다.
//   node tools/rpg2-ep1-assets.js [EP1 원본 JSON 경로] > ep1-assets.json
// - 원본 EP1 JSON 은 실행 중에만 읽는다 (저장소에 없음). 없으면 몬스터·지역 항목은 개수만 비워 둔다.
// - manifest(assets/manifest.json) 규격을 재사용할 수 있으면 그 id·프롬프트를, 없으면 manifest 공통 스타일로 새 규격 초안(status:'new-spec')을 만든다.
// - 완료 표시는 assets/ 에 실제 파일이 있을 때만 (지금은 0장). 생성·검수·등록은 기존 도구: tools/ai-assets (로컬 ComfyUI, 유료 API 없음) → node tools/assets.js (검사·등록).
'use strict';
const fs=require('fs'),path=require('path');const ROOT=path.join(__dirname,'..');
const MF=JSON.parse(fs.readFileSync(path.join(ROOT,'assets/manifest.json'),'utf8'));const STYLE=MF.style;
const byId=Object.fromEntries(MF.assets.map(a=>[a.id,a]));const has=p=>!!p&&fs.existsSync(path.join(ROOT,p));
const out=[];let pri=0;
function add(group,need,specId,o){o=o||{};const s=specId&&byId[specId];out.push(Object.assign({pri:++pri,group,need,spec:s?s.id:null,status:s?(has(s.path)?'file':'spec-only'):'new-spec',
 path:s?s.path:o.path||null,size:s?s.size:o.size||null,transparent:s?s.transparent:o.transparent!==false,prompt:s?s.prompt:o.prompt||null,note:o.note||null},o.labKey?{labKey:o.labKey}:{}))}
const newPrompt=(what,extra)=>`${STYLE} ${what}${extra?' '+extra:''} Single subject, centered, fully visible, isolated on a fully transparent background (PNG with alpha channel).`;
// 1. 기본 직업 4종 (manifest 규격 있음)
for(const c of ['sword','mage','archer','tao'])add('직업',c,'hero.'+c);
// 2. EP1 몬스터 53종 (원본에서 이름·급·지역)
const src=process.argv[2];let ep=null;if(src&&fs.existsSync(src))ep=JSON.parse(fs.readFileSync(src,'utf8'));
const monByName=Object.fromEntries(MF.assets.filter(a=>a.category==='monsters').map(a=>[a.name,a.id]));
const REG_BG=require('../rpg2/lab-screens.js').REG_BG;   // 10차: 시험 화면과 같은 표
/* 10차 프롬프트 점검: SD 계열 모델은 한글 이름을 거의 읽지 못한다 → 지역 이름을 그대로 옮긴 영어 배경 설명을 붙인다 (이름 번역만, 새 설정 아님) */
const REG_EN=[[/마을/,'a peaceful village at dawn with small cottages and meadows'],[/숲/,'a misty forest with grey ash-colored trees'],[/협곡|바위/,'a canyon of red rocks'],[/광산/,'a mine with glowing lava streams and cart rails'],[/화염|화산|용암/,'a fiery volcano mountain'],[/성채|성/,'a dark stone fortress with soft purple light, not scary']];
const regEn=r=>{const h=REG_EN.find(([re])=>re.test(r));return h?h[1]:null};
if(ep){const regs=[];for(const m of ep.monsters){if(!regs.includes(m.region))regs.push(m.region);
  const sid=monByName[m.name]||null;add('몬스터',`${m.region} · ${m.name} (${m.rank}, Lv${m.level})`,sid,{labKey:'mon.ep1-'+m.id.toLowerCase(),path:`assets/monsters/ep1-${m.id.toLowerCase()}.png`,size:[320,320],
   prompt:sid?null:newPrompt(`Monster for the region "${m.region}"${regEn(m.region)?` (${regEn(m.region)})`:''} of a kids' brain-training RPG, named "${m.name}" (rank: ${m.rank}).`,'Facing left (toward the player), full body, feet at the bottom center, idle pose, expressive cartoon eyes.'+(/보스|군단장/.test(m.rank)?' Slightly bigger and more impressive, still friendly.':'')),
   note:sid?'manifest 같은 이름 규격 재사용 (지역 색은 다를 수 있음)':'새 규격 초안 — 이름만으로 만든 프롬프트, 외형 설명은 스토리 확정 뒤'})}
 for(const r of regs){const hit=REG_BG.find(([re])=>re.test(r));add('배경',r,hit?hit[1]:null,{labKey:'bg.ep1.'+r,path:`assets/backgrounds/ep1-${regs.indexOf(r)+1}.png`,size:[960,540],transparent:false,
  prompt:hit?null:newPrompt(`Wide battle background for the region "${r}"${regEn(r)?`, showing ${regEn(r)}`:''} of a kids' RPG, gentle daytime scene, empty ground area at the bottom for characters.`).replace(/ Single subject.*$/,' No characters, no text.'),note:hit?'비슷한 manifest 배경 후보 (이름이 다름, 확인 필요)':'새 규격 초안'})}}
else out.push({group:'몬스터·배경',need:'EP1 원본 JSON 경로가 없어서 목록을 만들지 않음',status:'skipped'});
// 3. 장비 아이콘 43 (3차 보고서 표와 같은 기준)
for(const c of ['sword','mage','tao','archer'])for(const t of [0,4,8])add('장비 아이콘','무기 '+c+' 단계 '+t,'item.weapon.'+c+'.'+t,{note:'단계 대응(0·4·8)은 후보'});
const SLOT_OF={'상의':'top','하의':'bottom','모자':'hat','장갑':'gloves','신발':'shoes'};
for(const c of ['sword','mage','tao','archer'])for(const [k,id] of [['상의','item.armor.0'],['하의',null],['모자','item.helm.0'],['장갑','item.gloves.0'],['신발','item.boots.0']])
 add('장비 아이콘',`${k} (${c} 색 변형)`,null,{labKey:'item.'+SLOT_OF[k]+'.'+c,path:`assets/items/rpg2-${c}-${k}.png`,size:[128,128],prompt:newPrompt(`Game item icon: ${k==='하의'?'pants':k==='상의'?'tunic':k==='모자'?'hat':k==='장갑'?'gloves':'boots'} for a ${c} class.`),note:id?`공용 규격 ${id} 의 직업 색 변형`:'manifest 에 하의 없음'});
add('장비 아이콘','반지','item.ring.0');add('장비 아이콘','목걸이','item.neck.0');
for(const g of ['common','uncommon','rare','epic','legendary','mythic'])add('장비 아이콘','등급 테두리 '+g,null,{path:`assets/items/frame-${g}.png`,size:[128,128],prompt:null,note:'코드 그림(CSS) 으로도 가능 — 생성기 불필요 후보'});
add('장비 아이콘','장비 상자 (닫힘)',null,{path:'assets/items/rpg2-box.png',size:[128,128],prompt:newPrompt('Game icon: a small wooden treasure box with a gold latch, closed.')});
add('장비 아이콘','장비 상자 (열림)',null,{path:'assets/items/rpg2-box-open.png',size:[128,128],prompt:newPrompt('Game icon: a small wooden treasure box, open, soft sparkle.')});
add('장비 아이콘','손상 표시',null,{path:'assets/items/rpg2-broken.png',size:[64,64],prompt:null,note:'코드 그림 후보'});
// 4. 주요 공격 이펙트 (기본 스킬 4×4) + 방어 이펙트
const FX=require('../rpg2/lab-screens.js').FX_BY_CLS;   // 10차: 시험 화면과 같은 표
for(const [c,ids] of Object.entries(FX))['보조','주','강화','필살기'].forEach((k,i)=>add('이펙트',`${c} ${k}`,ids[i],{note:'기본 스킬 이름과 가장 가까운 manifest 이펙트 (후보)'}));
for(const t of ['방어 성공','회피','피격'])add('이펙트',t,null,{path:`assets/effects/rpg2-def-${['ok','evade','hit'][['방어 성공','회피','피격'].indexOf(t)]}.png`,size:[256,256],prompt:newPrompt(`Game effect sprite: ${t==='방어 성공'?'a bright round shield flash':t==='회피'?'a quick white motion swoosh':'a small star-shaped impact burst'}.`)});
// 5. 왕국 건물 5 (시험 후보 건물)
for(const [k,id] of [['왕궁',null],['여관','bld.inn'],['대장간','bld.smith'],['시장','bld.shop'],['도서관',null]])add('왕국 건물',k,id,{path:`assets/town/rpg2-${k}.png`,size:[256,256],prompt:id?null:newPrompt(`Kingdom building for a kids' RPG town: a ${k==='왕궁'?'small friendly royal palace':'cozy library with books on the sign'}.`)});
// 6. UI
for(const [k,p] of [['초필살기 게이지','a glowing orange energy bar frame'],['MP 아이콘','a blue mana drop icon'],['골드 아이콘','a gold coin icon'],['레벨업 배지','a star badge with sparkle']])add('UI',k,null,{path:`assets/ui/rpg2-${k}.png`,size:[96,96],prompt:newPrompt('Game UI icon: '+p+'.')});
const sum={};for(const x of out){const k=x.group+'|'+x.status;sum[k]=(sum[k]||0)+1}
console.log(JSON.stringify({note:'그림 생성 0장. 완료(file)는 assets/ 에 파일이 있을 때만.',generated:new Date().toISOString().slice(0,10),filesPresent:out.filter(x=>x.status==='file').length,summary:sum,tasks:out},null,1));
