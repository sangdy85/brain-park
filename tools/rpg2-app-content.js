#!/usr/bin/env node
// 14차: 출시 모의 환경(app/)에 넣는 '내장 콘텐츠 묶음'을 만든다.
// 배포 승인된 실제 EP1 자료가 아직 없어서 **합성 자료**(실제 EP1 수치·이름 아님)로 구조만 검증한다:
//   24장(21장 비전투) · 지역 6곳 · 몬스터 30종 · 합성 스킬(v12 모양) · 합성 회복 한도.
// 비공개 원본은 읽지도 넣지도 않는다. 실제 자료가 승인되면 같은 모양(bp2-rc-bundle v1)으로 바꿔 넣으면 된다.
'use strict';
const crypto=require('crypto');const {synthV12,V3}=require('../tests/_synth-v12');
const KIND='bp2-rc-bundle',VERSION=1;
const REG=['합성 새싹 들판','합성 이슬 숲','합성 바람 언덕','합성 수정 동굴','합성 노을 사막','합성 별빛 성'];
const RANKS=['일반','일반','상급','중간 보스','군단장'];
const sha=t=>crypto.createHash('sha256').update(t).digest('hex').slice(0,16);
function master(){const monsters=[];
 REG.forEach((r,ri)=>{for(let k=0;k<5;k++){const lv=Math.min(50,1+ri*5+k);const rank=ri===5&&k===4?'최종 보스':RANKS[k];const boss=rank!=='일반'&&rank!=='상급';
  monsters.push({id:`APP_${ri+1}_${k+1}`,region:r,name:`합성 몬스터 ${ri+1}-${k+1}`,rank,level:lv,hp:(6+4*lv)*(boss?3:1),attack:1+Math.floor(lv/3)*(boss?2:1),defense:Math.floor(lv/4),xp:3*lv*(boss?3:1),gold_min:lv,gold_max:2*lv})}});
 const chapter_results=[];for(let c=1;c<=24;c++){if(c===21)continue;const lv=Math.min(30,1+Math.floor((c-1)*29/23));chapter_results.push({chapter:c,start_level:lv,end_level:Math.min(30,lv+1),battle_count:c===24?1:2,xp:null})}
 return {version:'app-synthetic-1',status:'합성 자료 (실제 EP1 수치 아님, 출시 모의 구조 검증용)',model_notes:'CH21 전투 없음',monsters,chapter_results}}
function plan(m){const by=lv=>m.monsters.filter(x=>x.rank==='일반'||x.rank==='상급').reduce((b,x)=>Math.abs(x.level-lv)<Math.abs(b.level-lv)?x:b);const rows=['chapter,battle,monster,count'];
 for(const c of m.chapter_results){if(c.chapter===24){rows.push('24,1,APP_6_5,1');continue}const x=by(c.start_level);rows.push(`${c.chapter},1,${x.id},2`);
  const boss=m.monsters.find(y=>y.region===x.region&&y.rank==='중간 보스');rows.push(`${c.chapter},2,${c.chapter%4===0&&boss?boss.id:x.id},${c.chapter%4===0?1:3}`)}
 return rows.join('\n')+'\n'}
function make(){const M=master();const ms=JSON.stringify(M),pl=plan(M),v=JSON.stringify(synthV12()),rv=JSON.stringify(V3);
 const bundle={kind:KIND,version:VERSION,created:'2026-12-14T00:00:00.000Z',policy:'출시 모의 (합성 자료) · 확정 정책 + 시험 후보 기본값',
  data:{master:{file:'app-synthetic-master.json',version:M.version,sha:sha(ms)},plan:{file:'app-synthetic-plan.csv',kind:'합성',sha:sha(pl)},v12:{file:'app-synthetic-v12.json',version:'synthetic-v12',sha:sha(v)},rv3:{file:'app-synthetic-rv3.json',sha:sha(rv)}},
  master:ms,plan:pl,v12:v,rv3:rv};
 const contentId='app-synthetic-1:'+sha(ms+pl+v+rv);return {bundle,contentId}}
module.exports={make,master,plan};
if(require.main===module)process.stdout.write(JSON.stringify(make(),null,1));
