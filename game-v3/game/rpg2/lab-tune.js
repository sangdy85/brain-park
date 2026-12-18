/* 두뇌 RPG · 10차 시험 정책: 챕터 몬스터 능력치 보정 (BP2.LAB_TUNE)
   - 원본 몬스터 자료(v2)·확정 전투 공식은 바꾸지 않는다. 시험 저장(d.lab===true)의 챕터 전투에서, 전투를 만들 때(spawn) 그 전투 기록에만 HP·공격력 보정을 적어 둔다.
     → 새로고침·이탈 뒤 다시 만들어도 같은 값 (기록에 고정). 운영 저장·운영 화면에는 연결하지 않는다.
   - 후보는 지시서 10차 2절 A~E. 대상은 EP1 최종 보스 챕터만 (2026-12-15 25챕터 개정으로 CH25 화염룡 바르카이온 — 새 CH24 용의 둥지에는 붙지 않음). 고르기: d.labOpts.ch24 (옛 이름 그대로, 뜻은 최종 보스 챕터) = 'A'..'E' (없으면 DEFAULT).
   - status:'candidate' — 사용자 확정 전까지 시험값. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const CANDS=Object.freeze({
 A:Object.freeze({hp:0,atk:0,n:'기존 유지'}),
 B:Object.freeze({hp:-10,atk:0,n:'HP 10% 감소'}),
 C:Object.freeze({hp:-15,atk:-5,n:'HP 15%·공격 5% 감소'}),
 D:Object.freeze({hp:-20,atk:-10,n:'HP 20%·공격 10% 감소'}),
 E:Object.freeze({hp:0,atk:-10,n:'공격 10% 감소'})});
let TARGET=[25];   // 최종 보스 챕터 (EP1V2.CHAPTERS 마지막). 검사에서만 setTargets 로 바꿈
let DEFAULT='A';
function pick(d){const k=d&&d.labOpts&&d.labOpts.ch24;return CANDS[k]?k:DEFAULT}
/* 이 사냥(챕터)의 보정. 없으면 null */
function of(d,hunt){if(!d||d.lab!==true||!hunt||hunt.mode!=='chapter'||!TARGET.includes(hunt.ch))return null;const id=pick(d),c=CANDS[id];if(!c.hp&&!c.atk)return null;return {id,hp:c.hp,atk:c.atk}}
/* spawn 목록에 보정을 적는다 (HP 는 값 자체, 공격력은 atkPct 로 전투 엔진이 범위에 곱함) */
function apply(spawn,t){if(!t)return spawn;for(const m of spawn){if(t.hp){m.hp=Math.max(1,Math.round(m.hp*(100+t.hp)/100));m.maxHp=m.hp}if(t.atk)m.atkPct=100+t.atk;m.tune=t.id}return spawn}
/* 공격력 범위 보정 (전투 엔진에서 사용) */
const scaleAtk=(atk,pct)=>pct==null||pct===100||!Array.isArray(atk)?atk:atk.map(x=>Math.max(0,Math.round(x*pct/100)));
const API={CANDS,get TARGET(){return TARGET.slice()},setTargets(a){TARGET=a.slice();return TARGET},get DEFAULT(){return DEFAULT},setDefault(k){if(CANDS[k])DEFAULT=k;return DEFAULT},pick,of,apply,scaleAtk,status:'candidate'};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LAB_TUNE=API;
})(typeof window!=='undefined'?window:globalThis);
