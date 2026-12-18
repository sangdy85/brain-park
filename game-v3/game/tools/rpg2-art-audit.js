#!/usr/bin/env node
// 10차: 그림 슬롯 점검 (생성 없음). 시험 화면이 실제로 찾는 그림 키(lab-screens needFor) ↔ 운영 manifest 규격 ↔ EP1 그림 작업 목록 ↔ 지금 있는 파일(present.js·present-lab.js).
//   node tools/rpg2-art-audit.js [--master <몬스터 v2 원본 JSON>] [--tasks ep1-assets-tasks.json] [--md out.md] [--json out.json]
// 알려 주는 것: 슬롯마다 찾는 키, 규격(크기·투명), 작업 목록에서 그 슬롯을 채울 작업, 파일 유무(없으면 이모지 대체), 그리고
//   '작업 목록의 그림을 install --lab 해도 화면이 찾지 않는 키'(슬롯 불일치)와 '화면은 찾는데 작업 목록에 없는 슬롯'(누락).
'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),vm=require('vm');
const ROOT=process.env.BP_ROOT||path.join(__dirname,'..');
const R=p=>require(path.join(ROOT,'rpg2',p));const D=R('data.js'),LM=R('lab-master.js'),SC=R('lab-screens.js');const GEN=require('./rpg2-ep1-gen.js');
function args(a){const o={};for(let i=0;i<a.length;i++)if(a[i].startsWith('--'))o[a[i].slice(2)]=a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true;return o}
function present(file,name){const p=path.join(ROOT,file);if(!fs.existsSync(p))return {};const g={};try{vm.runInNewContext(fs.readFileSync(p,'utf8'),{self:g,window:g,globalThis:g})}catch(_){return {}}return g[name]||{}}
function audit(o){o=o||{};const MF=JSON.parse(fs.readFileSync(path.join(ROOT,'assets/manifest.json'),'utf8'));const SPEC=Object.fromEntries(MF.assets.map(a=>[a.id,a]));
 let M=null;if(o.master){const b=LM.build(JSON.parse(fs.readFileSync(o.master,'utf8')));if(!b.ok)throw new Error('마스터 형식 오류');M=b.master;LM.install(M,D)}
 const mons=M?Object.keys(M.monsters).map(k=>Object.assign({id:k},D.MONSTERS[k],{rank:M.monsters[k].rank})):[];
 let tasks=[];if(o.tasks)tasks=JSON.parse(fs.readFileSync(o.tasks,'utf8')).tasks||[];else if(o.master)tasks=JSON.parse(cp.execFileSync(process.execPath,[path.join(__dirname,'rpg2-ep1-assets.js'),o.master],{maxBuffer:1<<26}).toString()).tasks||[];
 const A=Object.assign({},present('assets/present.js','BP_ASSETS'),present('lab/art/present-lab.js','BP_ASSETS_LAB'));
 const rows=[];const need=[];for(const cls of D.CLASS_ORDER)need.push(...SC.needFor({cls},null).filter(n=>/^직업|^효과/.test(n.what)).map(n=>Object.assign(n,{what:n.what+(/^효과/.test(n.what)?' ('+cls+')':'')})));
 need.push(...SC.needFor(null,{monsters:mons,regions:M?M.regions:[]}).filter(n=>!/^직업|^효과|^장비/.test(n.what)));
 for(const cls of D.CLASS_ORDER){for(const g of ['common','rare','legendary'])need.push({what:'무기 ('+cls+', '+g+')',keys:SC.itemKeys({slot:'weapon',grade:g},cls),emo:'⚔️'});
  for(const [sl,e] of Object.entries(SC.SLOT_EMO))if(sl!=='weapon')need.push({what:'장비 '+sl+' ('+cls+')',keys:SC.itemKeys({slot:sl},cls),emo:e})}
 const seen=new Set();const uniq=need.filter(n=>{const k=n.what+'|'+n.keys.join();if(seen.has(k))return false;seen.add(k);return true});
 const taskByKey={};for(const t of tasks){const k=GEN.labKeyOf(t);(taskByKey[k]=taskByKey[k]||[]).push(t)}
 for(const n of uniq){const spec=n.keys.map(k=>SPEC[k]).find(Boolean)||null;const tk=n.keys.find(k=>taskByKey[k]);const t=tk?taskByKey[tk][0]:null;const file=SC.pick(A,n.keys);
  rows.push({what:n.what,keys:n.keys,spec:spec?{id:spec.id,size:spec.size,transparent:spec.transparent!==false}:null,task:t?{key:tk,group:t.group,size:t.size,transparent:t.transparent!==false,prompt:!!t.prompt,status:t.status||null}:null,file:file?file.key:null,fallback:file?null:n.emo,
   sizeMatch:spec&&t&&t.size?JSON.stringify(spec.size)===JSON.stringify(t.size):null})}
 const needKeys=new Set(uniq.flatMap(n=>n.keys));
 const orphan=tasks.filter(t=>t.prompt&&!needKeys.has(GEN.labKeyOf(t))).map(t=>({key:GEN.labKeyOf(t),group:t.group,need:t.need}));
 const missingTask=rows.filter(r=>!r.task&&!r.file).map(r=>r.what);
 return {at:new Date().toISOString(),manifest:MF.assets.length,present:Object.keys(A).length,tasks:tasks.length,slots:rows.length,haveFile:rows.filter(r=>r.file).length,withTask:rows.filter(r=>r.task).length,
  sizeMismatch:rows.filter(r=>r.sizeMatch===false).map(r=>({what:r.what,spec:r.spec.size,task:r.task.size})),orphan,missingTask,rows}}
function md(a){const L=[`# 그림 슬롯 점검 (${a.at.slice(0,10)})`,'',`화면이 찾는 슬롯 ${a.slots} · 파일 있음 ${a.haveFile} (나머지는 이모지 대체) · 작업 목록으로 채울 수 있는 슬롯 ${a.withTask} · 운영 manifest 규격 ${a.manifest}개 · 지금 등록된 그림 ${a.present}장 · 작업 ${a.tasks}건`,'',
 `- 작업은 있는데 시험 화면에 그 그림을 보여 줄 자리가 없는 것 (install --lab 해도 안 보임, 지금은 이모지·CSS): ${a.orphan.length}건`,...a.orphan.map(x=>`  - ${x.group} · ${x.need} → ${x.key}`),`- 화면은 찾는데 작업도 파일도 없는 슬롯: ${a.missingTask.length}건`,...a.missingTask.map(x=>'  - '+x),
 `- manifest 규격과 작업 크기가 다른 슬롯: ${a.sizeMismatch.length}건`,...a.sizeMismatch.map(x=>`  - ${x.what}: 규격 ${x.spec.join('x')} / 작업 ${x.task.join('x')}`),'',
 '| 슬롯 | 찾는 키 | 규격(manifest) | 작업 | 파일 | 대체 |','|---|---|---|---|---|---|',
 ...a.rows.map(r=>`| ${r.what} | ${r.keys.join(' · ')} | ${r.spec?r.spec.size.join('x')+(r.spec.transparent?' 투명':' 배경'):'없음(새 규격 초안)'} | ${r.task?r.task.group+' '+(r.task.size||[]).join('x')+(r.task.prompt?'':' (프롬프트 없음)'):'—'} | ${r.file||'없음'} | ${r.fallback||''} |`)];return L.join('\n')+'\n'}
if(require.main===module){const o=args(process.argv.slice(2));const a=audit(o);if(o.json)fs.writeFileSync(o.json,JSON.stringify(a,null,1));const m=md(a);if(o.md)fs.writeFileSync(o.md,m);else process.stdout.write(m);
 console.error(`슬롯 ${a.slots} · 파일 ${a.haveFile} · 작업 있음 ${a.withTask} · 불일치 ${a.orphan.length} · 누락 ${a.missingTask.length} · 크기 차이 ${a.sizeMismatch.length}`)}
module.exports={audit,md};
