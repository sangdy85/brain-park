#!/usr/bin/env node
// RPG2 출시 후보 시험판: 시험 데이터 묶음 만들기 (사용자 PC 에서 실행. 결과 파일은 비공개 원본을 담으므로 저장소에 넣지 않는다)
//   node tools/rpg2-rc-bundle.js --master <몬스터 v2 JSON> --plan <편성 CSV> --v12 <스킬 v12 JSON> [--rv3 <회복 v3 JSON>] [--plan-kind 후보|원본] > brainpark-ep1-rc-bundle.json
// 시험 화면 시작 화면의 '시험 데이터 묶음 불러오기' 로 한 번만 고르면 마스터·편성·스킬 원본이 모두 들어가고, 다음부터는 저장된 것을 자동으로 씀.
'use strict';
const fs=require('fs'),crypto=require('crypto');
const KIND='bp2-rc-bundle',VERSION=1,POLICY='lab-1 (시험 정책) · 초필살기 시험 획득값 · 회복 v3 는 시험 한도로만';
function args(a){const o={};for(let i=0;i<a.length;i++)if(a[i].startsWith('--'))o[a[i].slice(2)]=a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true;return o}
const sha=t=>crypto.createHash('sha256').update(t).digest('hex').slice(0,16);
function make(o){const rd=f=>fs.readFileSync(f,'utf8');const master=rd(o.master),plan=rd(o.plan),v12=rd(o.v12),rv3=o.rv3?rd(o.rv3):null;
 for(const [n,t] of [['master',master],['v12',v12]].concat(rv3?[['rv3',rv3]]:[]))JSON.parse(t);   // 형식 확인 (못 읽으면 여기서 멈춤)
 if(!/^chapter,battle,monster,count/m.test(plan))throw new Error('편성 CSV 머리줄은 chapter,battle,monster,count 여야 해요');
 const m=JSON.parse(master),s=JSON.parse(v12);
 return {kind:KIND,version:VERSION,created:new Date().toISOString(),policy:POLICY,
  data:{master:{file:o.master.split(/[\\/]/).pop(),version:m.version||null,sha:sha(master)},plan:{file:o.plan.split(/[\\/]/).pop(),kind:o['plan-kind']||'후보',sha:sha(plan)},v12:{file:o.v12.split(/[\\/]/).pop(),version:s.version||null,sha:sha(v12)},rv3:rv3?{file:o.rv3.split(/[\\/]/).pop(),sha:sha(rv3)}:null},
  master,plan,v12,rv3}}
if(require.main===module){const o=args(process.argv.slice(2));if(!o.master||!o.plan||!o.v12){console.error(fs.readFileSync(__filename,'utf8').split('\n').slice(1,5).join('\n'));process.exit(1)}
 process.stdout.write(JSON.stringify(make(o)))}
module.exports={make,KIND,VERSION,POLICY,sha};
