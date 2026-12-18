/* 두뇌 RPG · 6차 시험: 실제 플레이 화면 구성과 그림 연결 (BP2.LAB_SCREENS, lab/rpg2-lab.html 전용, 운영 화면에서 싣지 않음)
   - 플레이 화면(기본)은 한 번에 한 화면: 왕국·건설 / 모험(지역·챕터) / 전투 / 내 정보 / 가방 / 상점 / 직업·스킬. 캐릭터가 없으면 시작(직업 선택)만.
     전투가 진행 중이면 전투 화면으로 고정한다 (다른 화면으로 가도 전투 기록은 그대로).
   - 진단 화면(#diag)은 지금처럼 모든 칸을 한 번에 보인다 (저장 이름 공간도 따로).
   - 그림: assets/present.js(BP_ASSETS, tools/assets.js 가 실제 파일만 올림)에 있는 키만 쓴다. 없거나 못 불러오면 이모지로 대신한다.
     키 대응(몬스터 원본 id → mon.ep1-<id>, 지역 이름 → 비슷한 배경, 스킬 분류 → 효과 번호)은 후보이며, 등록 규격이 정해지면 바꾼다. */
(function(root){
'use strict';
const TABS=Object.freeze([
 ['kingdom','🏰','왕국·건설',['s-kingdom']],['adv','🗺️','모험',['s-adv']],['battle','⚔️','전투',['s-battle']],
 ['me','🧍','내 정보',['s-char','s-eq']],['bag','🎒','가방',['s-box','s-bag']],['shop','🛒','상점',['s-shop']],['job','📜','직업·스킬',['s-job','s-skill']]]);
/* v2.0: 통합 개선 시험 캐릭터 화면 = 기존 7개 + 이야기(번외·시험) */
const TABS_V2=Object.freeze(TABS.slice(0,2).concat([['quest','📖','이야기',['s-quest']]],TABS.slice(2)));
const START=Object.freeze(['s-char']);
const CLASS_EMO=Object.freeze({sword:'🗡️',mage:'🔮',archer:'🏹',tao:'☯️'});
const RANK_EMO=Object.freeze({'일반':'👾','상급':'👹','중간 보스':'😈','군단장':'👺','최종 보스':'🐲'});
const SLOT_EMO=Object.freeze({weapon:'⚔️',top:'👕',bottom:'👖',hat:'🎩',gloves:'🧤',shoes:'👟',ring:'💍',necklace:'📿'});
const SLOT_KEY=Object.freeze({top:'item.armor',hat:'item.helm',gloves:'item.gloves',shoes:'item.boots',ring:'item.ring',necklace:'item.neck'});   // 하의는 manifest 규격 없음 → 이모지
const REG_BG=Object.freeze([[/숲/,'bg.forest'],[/협곡|바위/,'bg.canyon'],[/용암|화염|화산/,'bg.volcano'],[/성채|마족|어둠/,'bg.demon'],[/동굴|묘지|무덤/,'bg.graveyard'],[/사막|모래/,'bg.desert'],[/얼음|눈/,'bg.ice'],[/바다|해안|항구/,'bg.sea'],[/하늘|구름/,'bg.sky']]);
const FX_NO=Object.freeze({sub:1,main:2,power:3,ult:4});   // 스킬 분류 → 효과 번호 (후보, 아래 직업별 표가 없을 때)
/* 10차: 직업별 기본 스킬 이펙트 (그림 작업 목록 tools/rpg2-ep1-assets.js 와 같은 표 — 한 곳에서 씀) */
const FX_BY_CLS=Object.freeze({sword:['fx.sword.1','fx.sword.3','fx.sword.8','fx.sword.9'],mage:['fx.mage.1','fx.mage.5','fx.mage.5','fx.mage.10'],archer:['fx.archer.1','fx.archer.6','fx.archer.9','fx.archer.5'],tao:['fx.tao.2','fx.tao.4','fx.tao.5','fx.tao.7']});
const CAT_I=Object.freeze({sub:0,main:1,power:2,ult:3});
/* 10차: 무기 그림 단계 = 등급 대응 (후보): 일반·고급 0, 희귀·영웅 4, 전설·신화 8 */
const WEAPON_STAGE=Object.freeze({common:0,uncommon:0,rare:4,epic:4,legendary:8,mythic:8});
const heroKeys=cls=>['hero.'+cls];
/* m: D.MONSTERS 항목 (시험 마스터 몬스터는 srcId·art.look 이 있다). 원본 전용 그림 → 엔진 같은 몸 그림 순 */
function monKeys(m){const id=String(m&&m.id||''),k=['mon.'+id];if(m&&m.srcId)k.push('mon.ep1-'+String(m.srcId).toLowerCase());if(m&&m.art&&m.art.look&&!m.art.lookGuess)k.push('mon.'+m.art.look);return [...new Set(k)]}
function itemKeys(it,cls){if(!it)return [];const c=it.cls||cls;if(it.slot==='weapon'){const st=WEAPON_STAGE[it.grade];return [...new Set((st?['item.weapon.'+c+'.'+st]:[]).concat(['item.weapon.'+c+'.0']))]}
 const k=[];if(c&&!/ring|necklace/.test(it.slot))k.push('item.'+it.slot+'.'+c);if(SLOT_KEY[it.slot])k.push(SLOT_KEY[it.slot]+'.0');return k}   // 10차: 직업 색 변형(item.<부위>.<직업>) → 공용 규격
function bgKeys(region,boss){const own=region?['bg.ep1.'+String(region)]:[];const hit=REG_BG.find(([re])=>re.test(String(region||'')));return own.concat(hit?(boss?[hit[1]+'Boss',hit[1]]:[hit[1]]):[])}   // 10차: 지역 전용 그림(bg.ep1.<지역 이름>) 먼저
function fxKeys(cls,cat){const t=FX_BY_CLS[cls],i=CAT_I[cat];const k=t&&i!=null?[t[i]]:[];const n=FX_NO[cat];if(n)k.push('fx.'+cls+'.'+n);return [...new Set(k)]}
const pick=(A,keys)=>{A=A||{};for(const k of keys||[])if(A[k])return {key:k,url:A[k]};return null};
/* 보여 줄 화면: 캐릭터 없음 → 시작, 전투 진행 중 → 전투, 그 밖에는 고른 화면 (처음엔 왕국) */
function screenFor(d,cur){if(!d||!d.cls)return 'start';if(d.labBattle&&!d.labBattle.end)return 'battle';if(TABS_V2.some(t=>t[0]===cur))return cur;return d.labBattle&&d.labBattle.end?'battle':'kingdom'}   // 결과를 아직 안 닫았으면(새로고침 뒤 포함) 전투 화면에서 결과 보기
function sectionsOf(scr){if(scr==='start')return START.slice();const t=TABS_V2.find(x=>x[0]===scr);return t?t[3].slice():[]}
/* 그림 연결 현황: 지금 화면에 필요한 키와 실제 파일 유무 (없으면 이모지로 대신) */
function coverage(A,need){const rows=need.map(n=>{const p=pick(A,n.keys);return {what:n.what,keys:n.keys,file:p?p.key:null,fallback:p?null:n.emo}});return {rows,have:rows.filter(r=>r.file).length,total:rows.length}}
function needFor(d,M){const out=[];if(d&&d.cls)out.push({what:'직업 '+d.cls,keys:heroKeys(d.cls),emo:CLASS_EMO[d.cls]});
 if(M&&Array.isArray(M.monsters))for(const m of M.monsters)out.push({what:'몬스터 '+(m.n||m.id),keys:monKeys(m),emo:RANK_EMO[m.rank]||'👾'});
 if(M&&Array.isArray(M.regions))for(const r of M.regions)out.push({what:'배경 '+r.name,keys:bgKeys(r.name),emo:'🌄'});
 for(const [s,e] of Object.entries(SLOT_EMO))out.push({what:'장비 '+s,keys:itemKeys({slot:s},d&&d.cls||'sword'),emo:e});
 for(const [c,n] of Object.entries(FX_NO))out.push({what:'효과 '+c,keys:fxKeys(d&&d.cls||'sword',c),emo:'💥'});return out}
const API={TABS,TABS_V2,START,CLASS_EMO,RANK_EMO,SLOT_EMO,FX_BY_CLS,REG_BG,WEAPON_STAGE,heroKeys,monKeys,itemKeys,bgKeys,fxKeys,pick,screenFor,sectionsOf,coverage,needFor};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else{root.BP2=root.BP2||{};root.BP2.LAB_SCREENS=API}
})(typeof self!=='undefined'?self:this);
