// RPG2 EP1 그림 일괄 생성·검사·등록 도구 (사용자 PC 의 로컬 ComfyUI 전용. 유료 API·외부 서비스 없음)
//   1) 작업 목록 만들기:  node tools/rpg2-ep1-assets.js <EP1 원본 JSON> > ep1-assets-tasks.json
//   0) 점검: node tools/rpg2-ep1-gen.js doctor   (ComfyUI 연결·GPU 메모리·체크포인트 설치·워크플로 노드·프롬프트 스타일)
//   2) 계획 보기(생성 안 함): node tools/rpg2-ep1-gen.js plan  ep1-assets-tasks.json [--only 몬스터] [--limit 5]
//   3) 생성:                node tools/rpg2-ep1-gen.js run   ep1-assets-tasks.json [--only 몬스터] [--limit 5] [--seed 1234]
//        → <작업 폴더>/ep1/<그룹>/<파일> 에 '후보' 그림 + .json 기록 (assets/ 에는 넣지 않는다). 이미 있으면 건너뜀 (이어 하기)
//   4) 검사:                node tools/rpg2-ep1-gen.js check ep1-assets-tasks.json   (크기·PNG·투명 배경)
//   4b) 검수 시트(9차): node tools/rpg2-ep1-gen.js sheet ep1-assets-tasks.json → <작업 폴더>/ep1/review.html (브라우저로 열어 후보를 보고 골라 install 명령 복사)
//   4c) 다시 만들기(9차): run ... --id <id[,id]> --force [--seed N] → 이전 후보는 <작업 폴더>/ep1/_old/ 에 시각 붙여 보관한 뒤 새로 생성
//   5b) 시험 화면에만 등록(8차): install ... --lab → lab/art/ + lab/art/present-lab.js (운영 assets/·present.js 는 그대로, 저장소에 올리지 않음)
//   5) 사람이 보고 고른 것만 등록: node tools/rpg2-ep1-gen.js install ep1-assets-tasks.json <id 또는 파일명> ...
//        → manifest 규격이 있는 그림: 저장소 assets/<경로> 로 복사한 뒤 node tools/assets.js 로 present.js 자동 갱신 (앱이 바로 씀)
//        → 새 규격 초안(EP1 전용 경로): manifest 에 아직 없어 assets/ 에 넣지 않고 <작업 폴더>/ep1/approved/ 에만 모음 (규격 확정 뒤 등록)
//        등록 기록: <작업 폴더>/ep1/registered.json. 실제 파일이 있고 검사를 통과한 것만 '완료'.
// 대상 고르기: --set first (1차 우선: 직업 4·기존 몬스터 6·첫 지역 배경·기본 장비 아이콘) | --only <그룹> | --limit N
//   --set first 는 작업 목록 파일 없이도 됨: node tools/rpg2-ep1-gen.js plan --set first
// 저사양 GPU(4GB): 한 번에 하나, 긴 변 512(배경 768) 근처로 생성 후 규격 크기로 줄임. 메모리 부족·서버 꺼짐이면 멈추고, 다시 실행하면 이어서 함.
// 모델 선택(7차): --model sd15 (기본, 기존 4GB 노트북 설정) | --model flux2-klein-4b (FLUX.2 Klein 4B distilled, 16GB 급 GPU, 4 steps)
//   설정 파일(config.local.json)의 "model" 로도 고를 수 있어요. 모델별 라이선스는 tools/ai-assets/models.json.
//   상업 이용이 'verified-allowed' 로 확인되지 않은 모델의 그림은 install 때 --accept-license 를 붙여야 등록돼요 (확인 전 보류).
// ComfyUI 주소는 localhost/127.0.0.1 만 (tools/ai-assets/config.js 와 같은 규칙). 작업 폴더·체크포인트·워크플로는 tools/ai-assets 설정을 그대로 쓴다.
'use strict';
const fs=require('fs'),path=require('path');
const AI=path.join(__dirname,'ai-assets');const config=require(path.join(AI,'config.js')),WF=require(path.join(AI,'workflow.js')),IO=require(path.join(AI,'image-ops.js')),PNG=require(path.join(AI,'png.js')),PR=require(path.join(AI,'prompts.js'));
const ROOT=process.env.BP_AI_REPO||path.join(__dirname,'..');const MF=JSON.parse(fs.readFileSync(path.join(ROOT,'assets/manifest.json'),'utf8'));const SPEC=Object.fromEntries(MF.assets.map(a=>[a.id,a]));
function args(a){const o={_:[]};for(let i=0;i<a.length;i++){if(a[i].startsWith('--')){const k=a[i].slice(2);o[k]=a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true}else o._.push(a[i])}return o}
/* 10차: 작업에 labKey(화면이 찾는 슬롯 키)가 있으면 그것. 8차: 시험 화면 그림 키 = manifest 규격 id, 없으면 그룹 접두어 + 파일 이름 (lab-screens 의 monKeys: mon.ep1-<원본 id>) */
const labKeyOf=t=>t.labKey||t.spec||(({'몬스터':'mon.','배경':'bg.','직업':'hero.'})[t.group]||'lab.')+path.basename(t.path||t.need,'.png');
/* lab/art/ 의 PNG 와 registered-lab 기록으로 present-lab.js 를 다시 만든다 (실제 파일·PNG 머리 확인된 것만) */
function writeLabPresent(dir,reg){const map={};const idx=path.join(dir,'index.json');const known=fs.existsSync(idx)?JSON.parse(fs.readFileSync(idx,'utf8')):{};
 const cfgRoot=(()=>{try{return config.load().root}catch(_){return null}})();const lr=reg||(cfgRoot&&fs.existsSync(path.join(cfgRoot,'ep1','registered-lab.json'))?JSON.parse(fs.readFileSync(path.join(cfgRoot,'ep1','registered-lab.json'),'utf8')):{});
 for(const [k,v] of Object.entries(Object.assign({},known,Object.fromEntries(Object.entries(lr).map(([k,v])=>[k,v.file]))))){const f=path.join(dir,typeof v==='string'?v:v.file);if(!fs.existsSync(f))continue;const b=fs.readFileSync(f);
  if(!(b.length>24&&b.readUInt32BE(0)===0x89504e47))continue;map[k]='../lab/art/'+path.basename(f)+'?v='+require('crypto').createHash('sha1').update(b).digest('hex').slice(0,8)}
 fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(idx,JSON.stringify(Object.fromEntries(Object.entries(map).map(([k,v])=>[k,v.split('/').pop().split('?')[0]])),null,1));
 fs.writeFileSync(path.join(dir,'present-lab.js'),`/* tools/rpg2-ep1-gen.js install --lab 이 만든 파일: 시험 화면(lab/rpg2-lab.html) 전용 그림 ${Object.keys(map).length}장. 운영 화면은 읽지 않음. 사용자 PC 에서 만든 그림이므로 저장소에 올리지 않음 */\n(function(g){g.BP_ASSETS_LAB=${JSON.stringify(map)};g.BP_ASSETS_LAB_N=${Object.keys(map).length};})(self);\n`);return map}
const idOf=t=>t.spec||(t.path?path.basename(t.path,'.png'):t.need);
const PROFILES={
 sd15:{workflow:'txt2img.api.json',long:512,bgLong:768},
 'flux2-klein-4b':{workflow:'flux2-klein-4b.txt2img.api.json',checkpoint:'flux-2-klein-4b-fp8.safetensors',long:1024,bgLong:1024,gen:{steps:4,cfg:1.0,sampler:'euler'}},
 /* 11차: RTX 2050 4GB·RAM 16GB 용. 같은 FP8 모델, 글자 인코더는 CPU, 긴 변 512(배경 640)로 만든 뒤 규격 크기로 줄임(작은 그림은 다시 키우지 않음).
    ComfyUI 는 --lowvram 으로 켬 (부분 오프로딩). 한 번에 한 장(배치 1). 라이선스는 16GB 설정과 같은 파일이라 같음 */
 'flux2-klein-4b-lowvram':{workflow:'flux2-klein-4b-lowvram.txt2img.api.json',checkpoint:'flux-2-klein-4b-fp8.safetensors',long:512,bgLong:640,lowvram:true,gen:{steps:4,cfg:1.0,sampler:'euler'}},
 /* 11차 후보: GGUF 양자화(ComfyUI-GGUF 확장). VRAM 에 통째로 올라갈 수 있지만 파일 출처·라이선스 확인 전에는 install 보류 (models.json unverified) */
 'flux2-klein-4b-gguf':{workflow:'flux2-klein-4b-gguf.txt2img.api.json',checkpoint:'flux-2-klein-4b-Q4_K_M.gguf',long:512,bgLong:640,lowvram:true,gen:{steps:4,cfg:1.0,sampler:'euler'}}};
/* 11차: 실패 기록·승인 기록 (작업 폴더 ep1/failed.json, ep1/approvals.json). 승인은 사람이 approve 명령으로만 기록 — 자동 검사 통과는 승인이 아님 */
const jread=(f,d)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(_){return d}};const jwrite=(f,v)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(v,null,1))};
const FAILED=cfg=>path.join(cfg.root,'ep1','failed.json'),APPROVALS=cfg=>path.join(cfg.root,'ep1','approvals.json');
function profileOf(cfg,o){const k=(o&&o.model)||cfg.model||'sd15';const P=PROFILES[k];if(!P)throw new Error(`모르는 모델 설정: ${k} (가능: ${Object.keys(PROFILES).join(', ')})`);
 const ck=(o&&o.model&&P.checkpoint)||(k==='sd15'?cfg.checkpoint:(cfg.model===k&&cfg.checkpoint&&cfg.checkpoint!==config.DEFAULTS.checkpoint?cfg.checkpoint:P.checkpoint));
 return Object.assign({key:k,checkpoint:ck,gen:Object.assign({},cfg.generation||{},P.gen||{})},P)}
const LIC=()=>{try{return JSON.parse(fs.readFileSync(path.join(AI,'models.json'),'utf8')).checkpoints||[]}catch(_){return []}};
const licOf=ck=>LIC().find(x=>x.file===ck)||null;
let LONG=[512,768];
const genSize=t=>{const [w,h]=t.size||[512,512];const L=t.transparent===false?LONG[1]:LONG[0];const s=L/Math.max(w,h);const r=v=>Math.max(256,Math.round(v*s/64)*64);return [r(w),r(h)]};   // 4GB VRAM: 긴 변 512 근처
// 1차 우선 묶음: 엔진 기존 몬스터 6종(slime·goblin·skeleton·golem·orc·goblinKing)은 manifest 의 가장 가까운 규격을 쓴다
const FIRST=[['직업',['hero.sword','hero.mage','hero.archer','hero.tao']],['몬스터',['mon.slime','mon.goblin','mon.skeletonSoldier','mon.rockGolem','mon.orc','mon.goblinKing']],
 ['배경',['bg.forest']],/* 현재 엔진 첫 지역(초보자의 숲). EP1 첫 지역(새벽골 마을)은 아래 초안으로 따로 추가 */['장비 아이콘',['item.weapon.sword.0','item.weapon.mage.0','item.weapon.archer.0','item.weapon.tao.0','item.armor.0','item.helm.0','item.gloves.0','item.boots.0','item.ring.0','item.neck.0']]];
function firstSet(){const t=[];for(const [g,ids] of FIRST)for(const id of ids){const s=SPEC[id];if(!s)throw new Error('manifest 에 규격이 없어요: '+id);t.push({group:g,need:s.name||id,spec:id,path:s.path,size:s.size,transparent:s.transparent,prompt:s.prompt})}
 t.splice(11,0,{group:'배경',need:'EP1 첫 지역 새벽골 마을 (새 규격 초안)',spec:null,path:'assets/backgrounds/ep1-1.png',size:[1920,880],transparent:false,
  prompt:`${MF.style} Wide battle background for the region "새벽골 마을" (Dawn Valley Village) of a kids' RPG: a peaceful farming village at dawn with small cottages, wooden fences and soft morning light, gentle and bright. Empty flat ground area across the bottom third for characters. No characters, no text.`});return t}
function tasksOf(file,o){let t;if(o.set==='first')t=firstSet();else{if(!file)throw new Error('작업 목록 파일이 필요해요 (또는 --set first)');const J=JSON.parse(fs.readFileSync(file,'utf8'));t=J.tasks||[]}
 t=t.filter(x=>x.status!=='skipped'&&x.prompt&&x.path);
 if(o.only)t=t.filter(x=>x.group===o.only);if(o.id){const ids=new Set(String(o.id).split(','));t=t.filter(x=>ids.has(idOf(x))||ids.has(path.basename(x.path)))}if(o.limit)t=t.slice(0,+o.limit);return t}
function outPath(cfg,t){return path.join(cfg.root,'ep1',t.group,path.basename(t.path))}
function checkFile(f,t){if(!fs.existsSync(f))return {ok:false,errors:['파일 없음']};const buf=fs.readFileSync(f);if(!PNG.isPng(buf))return {ok:false,errors:['PNG 아님']};const img=PNG.decode(buf);const errors=[];
 if(t.size&&(img.width!==t.size[0]||img.height!==t.size[1]))errors.push(`크기 ${img.width}x${img.height} (규격 ${t.size.join('x')})`);
 let alpha=null;if(t.transparent!==false){alpha=IO.validateAlpha(img);errors.push(...alpha.errors)}return {ok:!errors.length,errors,warnings:alpha?alpha.warnings:[],width:img.width,height:img.height}}

/* 실행 전 점검: 연결, GPU 메모리(4GB 기준 안내), 체크포인트 설치, 워크플로 노드·샘플러, 프롬프트 스타일 통일 */
async function doctor(cfg,client,T,PF){PF=PF||profileOf(cfg);const L=[];let ok=true;const bad=m=>{ok=false;L.push('✗ '+m)},good=m=>L.push('✓ '+m),note=m=>L.push('· '+m);
 const h=await client.health();if(!h.ok){bad(`ComfyUI 연결 안 됨 (${cfg.comfyUrl}): ${h.error}. ComfyUI 를 켜 주세요 (run_nvidia_gpu.bat)`);return {ok,lines:L,health:h}}
 good(`ComfyUI 연결 ${cfg.comfyUrl} (v${h.version||'?'}, ${h.device||'장치 정보 없음'})`);
 const mb=x=>x?Math.round(x/1048576):null;const vt=mb(h.vramTotal),vf=mb(h.vramFree);if(vt!=null){(vt<3500?bad:good)(`GPU 메모리 ${vf}/${vt}MB`);if(vt<=4600)note('4GB 급 GPU: 한 장씩·긴 변 512(배경 768)로 생성. 메모리 부족이 잦으면 ComfyUI 를 --lowvram 으로 켜 주세요')}else note('GPU 메모리 정보를 못 읽었어요');
 if((cfg.maxConcurrentJobs|0)!==1)bad('동시 작업 수는 1 이어야 해요 (maxConcurrentJobs)');else good('한 번에 한 장 (maxConcurrentJobs 1)');
 const CK=PF.checkpoint;
 if(PF.key==='sd15'){let list=null;try{list=await client.listCheckpoints()}catch(e){bad('체크포인트 목록을 못 읽었어요: '+e.message)}
  if(list){if(list.includes(CK))good('체크포인트 '+CK+' 설치됨');else bad(`체크포인트 ${CK} 없음 → ComfyUI models/checkpoints 에 넣거나 BP_AI_CHECKPOINT 로 바꿔 주세요. 설치된 것: ${list.join(', ')||'(없음)'}`)}}
 else note(`모델 ${PF.key}: ${CK} (확산 모델·CLIP·VAE 설치는 아래 워크플로 점검에서 확인)`);
 const lic=licOf(CK);if(lic&&lic.commercialUse==='verified-allowed')good(`라이선스 ${lic.license}: 상업 이용 확인됨`);else note(`라이선스: ${lic?lic.license+' / 상업 이용 '+lic.commercialUse:'기록 없음'} → 확인 전에는 install 에 --accept-license 필요 (보류)`);
 try{const wf=WF.loadWorkflow(config.workflowPath(cfg,PF.workflow));const roles=WF.identify(wf);const info={};for(const n of new Set(Object.values(wf).map(x=>x.class_type)))try{Object.assign(info,await client.objectInfo(n))}catch(_){}
  const pr=WF.validate(WF.apply(wf,{checkpoint:CK}).graph,roles,info);if(pr.length)pr.forEach(x=>bad('워크플로: '+x.message));else good(`워크플로 ${PF.workflow} 노드·샘플러·모델 확인`)}catch(e){bad('워크플로: '+e.message)}
 const off=T.filter(t=>!String(t.prompt||'').startsWith(MF.style));if(off.length)note(`공통 스타일로 시작하지 않는 프롬프트 ${off.length}건: ${off.slice(0,3).map(idOf).join(', ')}`);else good(`프롬프트 ${T.length}건 모두 공통 스타일로 시작`);
 return {ok,lines:L,health:h}}
/* 9차: 다시 만들기 전 이전 후보 보관 (덮어써서 잃지 않게) */
function keepOld(cfg,f){const d=path.join(cfg.root,'ep1','_old');fs.mkdirSync(d,{recursive:true});const st=new Date().toISOString().replace(/[:.]/g,'-');const b=path.basename(f,'.png');
 fs.copyFileSync(f,path.join(d,`${b}.${st}.png`));if(fs.existsSync(f+'.json'))fs.copyFileSync(f+'.json',path.join(d,`${b}.${st}.png.json`));return d}
/* 9차: 검수 시트 — 후보 그림·검사 결과·시드·프롬프트를 한 쪽에. 고른 id 로 install 명령을 만들어 줌 (로컬 파일, 외부 주소 없음) */
const escH=x=>String(x==null?'':x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
function sheet(cfg,T,file,o){const root=path.join(cfg.root,'ep1');fs.mkdirSync(root,{recursive:true});const rows=[];const cnt={have:0,ok:0,miss:0};
 for(const t of T){const f=outPath(cfg,t);const has=fs.existsSync(f);const r=has?checkFile(f,t):null;let meta={};try{meta=JSON.parse(fs.readFileSync(f+'.json','utf8'))}catch(_){}
  if(has){cnt.have++;if(r.ok)cnt.ok++}else cnt.miss++;
  rows.push(`<tr data-id="${escH(idOf(t))}"><td><input type="checkbox" ${has&&r.ok?'':'disabled'}></td><td class="g">${escH(t.group)}</td><td>${has?`<img src="${escH(path.relative(root,f).split(path.sep).join('/'))}" class="${t.transparent===false?'bg':'tp'}">`:'<i>아직 없음</i>'}</td>
<td><b>${escH(idOf(t))}</b><br>${escH(t.need||'')}<br><small>${escH(t.path)} · ${(t.size||[]).join('x')} · ${t.transparent===false?'배경 있음':'투명'}</small></td>
<td>${has?(r.ok?'✓ 통과':'✗ '+escH(r.errors.join(' / '))):''}<br><small>${meta.seed!=null?'시드 '+meta.seed:''} ${escH(meta.checkpoint||'')}</small></td><td><small>${escH(t.prompt)}</small></td></tr>`)}
 const tf=file?JSON.stringify(file):'--set first';const model=o.model?' --model '+o.model:'';
 const html=`<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><title>EP1 그림 검수 시트</title><style>body{font:14px system-ui;margin:12px}table{border-collapse:collapse;width:100%}td{border-top:1px solid #ccc;padding:6px;vertical-align:top}
img{max-width:220px;max-height:220px}img.tp{background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px}.g{white-space:nowrap}textarea{width:100%;height:5em;font:12px monospace}small{color:#555}</style>
<h1>EP1 그림 검수 시트</h1><p>후보 ${cnt.have}장 (검사 통과 ${cnt.ok}) · 아직 없음 ${cnt.miss} · 전체 ${T.length} · 만든 때 ${new Date().toISOString()}</p>
<p>눈으로 보고 쓸 것만 고르면 아래에 명령이 만들어져요. 마음에 안 들면 다시 만들기 명령을 쓰세요 (이전 후보는 _old 에 보관).</p>
<p><b>1. 승인 기록 (사람이 본 것만, 이름을 바꿔 쓰세요)</b><textarea id="ap" readonly></textarea><b>2. 시험 화면 등록</b><textarea id="ins" readonly></textarea><b>다시 만들기 (고른 것)</b><textarea id="re" readonly></textarea></p>
<table>${rows.join('\n')}</table>
<script>const T=${JSON.stringify(tf)},M=${JSON.stringify(model)};function up(){const ids=[...document.querySelectorAll('tr[data-id]')].filter(r=>r.querySelector('input').checked).map(r=>r.dataset.id);
document.getElementById('ap').value=ids.length?'node tools/rpg2-ep1-gen.js approve '+T+' '+ids.join(' ')+' --by 이름':'';document.getElementById('ins').value=ids.length?'node tools/rpg2-ep1-gen.js install '+T+' '+ids.join(' ')+M+' --lab':'';document.getElementById('re').value=ids.length?'node tools/rpg2-ep1-gen.js run '+T+' --id '+ids.join(',')+M+' --force --seed '+(Date.now()%100000):''}
document.querySelectorAll('tr[data-id] input').forEach(i=>i.onchange=up);document.querySelectorAll('tr[data-id] input[disabled]').forEach(i=>{i.disabled=false;i.title='후보 없음/검사 실패: 다시 만들기만 가능'});up()</script></html>`;
 const out=path.join(root,'review.html');fs.writeFileSync(out,html);return {out,...cnt,total:T.length}}
async function main(argv){const o=args(argv||process.argv.slice(2));const cmd=o._[0],file=o._[1];
 if(!cmd||(!file&&o.set!=='first')){console.log(fs.readFileSync(__filename,'utf8').split('\n').slice(0,19).join('\n'));return 1}
 const cfg=config.load();const T=tasksOf(file,o);const PF=profileOf(cfg,o);LONG=[PF.long,PF.bgLong];
 if(cmd==='plan'){for(const t of T){const [w,h]=genSize(t);console.log(`${t.group}\t${idOf(t)}\t${t.path}\t${(t.size||[]).join('x')}\t생성 ${w}x${h}\t${t.transparent===false?'배경 있음':'투명'}\t${fs.existsSync(outPath(cfg,t))?'후보 있음':'없음'}`)}
  console.log(`\n${T.length}건 · 작업 폴더 ${path.join(cfg.root,'ep1')} · ComfyUI ${cfg.comfyUrl} · 모델 ${PF.key} (${PF.checkpoint}) · 라이선스 ${(licOf(PF.checkpoint)||{}).commercialUse||'기록 없음'}`);return 0}
 if(cmd==='sheet'){const r=sheet(cfg,T,file,o);console.log(`검수 시트 ${r.out} (후보 ${r.have} · 통과 ${r.ok} · 없음 ${r.miss} / ${r.total}). 브라우저로 열어 보고 고르세요.`);return 0}
 if(cmd==='check'){let ok=0,bad=0,miss=0;for(const t of T){const f=outPath(cfg,t);if(!fs.existsSync(f)){miss++;continue}const r=checkFile(f,t);if(r.ok)ok++;else{bad++;console.log(`✗ ${idOf(t)}: ${r.errors.join(' / ')}`)}}
  console.log(`후보 통과 ${ok} · 실패 ${bad} · 아직 없음 ${miss} (전체 ${T.length})`);return bad?1:0}
 if(cmd==='install'){const want=new Set(o._.slice(o.set==='first'?1:2).concat(o.set==='first'&&o.all?T.map(idOf):[]));if(!want.size){console.error('등록할 id 또는 파일명을 적어 주세요 (사람이 눈으로 본 것만)');return 1}
  const REG=path.join(cfg.root,'ep1','registered.json');const reg=fs.existsSync(REG)?JSON.parse(fs.readFileSync(REG,'utf8')):{};let n=0,toAssets=0;
  for(const t of T){if(!want.has(idOf(t))&&!want.has(path.basename(t.path)))continue;const f=outPath(cfg,t);const r=checkFile(f,t);if(!r.ok){console.log(`✗ ${idOf(t)} 등록 안 함: ${r.errors.join(' / ')}`);continue}{const A=jread(APPROVALS(cfg),{})[idOf(t)];const sha=require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');if(!A||A.sha256!==sha){console.log(`✗ ${idOf(t)} 등록 안 함: 사람 승인 기록이 없거나 승인 뒤 파일이 바뀜 → sheet 로 보고 approve ${idOf(t)} --by <이름>`);continue}}
   let meta={};try{meta=JSON.parse(fs.readFileSync(f+'.json','utf8'))}catch(_){}const lic=licOf(meta.checkpoint||PF.checkpoint);
   if(!(lic&&lic.commercialUse==='verified-allowed')&&!o['accept-license']){console.log(`✗ ${idOf(t)} 등록 보류: 모델 ${meta.checkpoint||PF.checkpoint} 상업 이용 ${lic?lic.commercialUse:'기록 없음'} → 라이선스를 확인한 뒤 --accept-license`);continue}
   if(o.lab){/* 8차: 시험 화면 전용 등록 — assets/·present.js(운영) 는 건드리지 않고 lab/art/ 와 lab/art/present-lab.js 만 */
    const key=labKeyOf(t),dst=path.join(ROOT,'lab','art',path.basename(t.path));fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(f,dst);
    const LREG=path.join(cfg.root,'ep1','registered-lab.json');const lr=fs.existsSync(LREG)?JSON.parse(fs.readFileSync(LREG,'utf8')):{};lr[key]={file:path.basename(dst),size:[r.width,r.height],checkpoint:meta.checkpoint||PF.checkpoint,license:lic?lic.commercialUse:'기록 없음',at:new Date().toISOString()};
    fs.mkdirSync(path.dirname(LREG),{recursive:true});fs.writeFileSync(LREG,JSON.stringify(lr,null,1));n++;console.log(`✓ ${key} → ${dst} (시험 화면 전용)`);continue}
   const inMf=!!(t.spec&&SPEC[t.spec]&&SPEC[t.spec].path===t.path);const dst=inMf?path.join(ROOT,t.path):path.join(cfg.root,'ep1','approved',t.group,path.basename(t.path));
   fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(f,dst);if(inMf)toAssets++;reg[idOf(t)]={dst,inManifest:inMf,size:[r.width,r.height],at:new Date().toISOString()};n++;console.log(`✓ ${idOf(t)} → ${dst}${inMf?'':' (새 규격 초안: assets 에 넣지 않음)'}`)}
  fs.mkdirSync(path.dirname(REG),{recursive:true});fs.writeFileSync(REG,JSON.stringify(reg,null,1));
  if(o.lab){writeLabPresent(path.join(ROOT,'lab','art'));console.log(`시험 화면 등록 ${n}건 → lab/art/present-lab.js (운영 assets/present.js 는 그대로)`);return 0}
  if(toAssets){const cp=require('child_process').spawnSync(process.execPath,[path.join(ROOT,'tools/assets.js')],{stdio:'inherit',env:{...process.env,BP_ROOT:ROOT}});if(cp.status){console.error('tools/assets.js 검사 실패 — present.js 를 확인해 주세요');return 1}}
  console.log(`등록 ${n}건 (assets ${toAssets}건 → present.js 갱신)`);return 0}
 if(cmd==='approve'){/* 11차: 사람이 검수 시트를 보고 고른 것만 승인 기록. 자동 검사(check)를 통과해야 기록. --by 이름 필수 */
  if(!o.by||o.by===true){console.error('누가 승인했는지 --by <이름> 을 붙여 주세요 (자동 승인 없음)');return 1}const ids=o._.slice(o.set==='first'?1:2);if(!ids.length){console.error('승인할 id 를 적어 주세요');return 1}
  const A=jread(APPROVALS(cfg),{});let n=0;for(const t of T){if(!ids.includes(idOf(t))&&!ids.includes(path.basename(t.path||'')))continue;const f=outPath(cfg,t);const r=checkFile(f,t);if(!r.ok){console.log(`✗ ${idOf(t)} 승인 안 함 (자동 검사 실패: ${r.errors.join(' / ')})`);continue}
   const meta=jread(f+'.json',{});const sha=require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');A[idOf(t)]={by:String(o.by),at:new Date().toISOString(),sha256:sha,model:meta.model||null,checkpoint:meta.checkpoint||null,seed:meta.seed!=null?meta.seed:null,prompt:t.prompt||null,license:meta.license?meta.license.commercialUse:null};n++;console.log(`✓ ${idOf(t)} 승인 기록 (${o.by})`)}
  jwrite(APPROVALS(cfg),A);console.log(`승인 ${n}건 → ${APPROVALS(cfg)}`);return 0}
 if(cmd==='doctor'||cmd==='run'){const {ComfyClient}=require(path.join(AI,'comfy-client.js'));const client=new ComfyClient({url:cfg.comfyUrl,client:cfg.client});const pre=await doctor(cfg,client,T,PF);
  if(cmd==='doctor'){for(const l of pre.lines)console.log(l);return pre.ok?0:2}
  if(!pre.ok){for(const l of pre.lines.filter(x=>/^✗/.test(x)))console.error(l);console.error('점검을 통과하지 못해 생성하지 않았어요. node tools/rpg2-ep1-gen.js doctor 로 자세히 볼 수 있어요.');return 2}
  const h=pre.health;
  const wf=WF.loadWorkflow(config.workflowPath(cfg,PF.workflow));const G=PF.gen;let done=0,skip=0,fail=0;
  const FL0=jread(FAILED(cfg),{});const TT=o['retry-failed']?T.filter(t=>FL0[idOf(t)]):T;if(o['retry-failed'])console.log(`실패했던 ${TT.length}건만 다시 해요`);
  for(const t of TT){const f=outPath(cfg,t);if(fs.existsSync(f)&&!o.force){skip++;continue}fs.mkdirSync(path.dirname(f),{recursive:true});if(fs.existsSync(f))keepOld(cfg,f);
   const [w,h2]=genSize(t);const seed=o.seed!=null?+o.seed:Math.abs([...idOf(t)].reduce((a,c)=>(a*31+c.charCodeAt(0))|0,7));
   const neg=t.transparent===false?PR.NEGATIVE['stage-background']:PR.NEGATIVE.default;
   try{const {graph}=WF.apply(wf,{positive:t.prompt,negative:neg,seed,width:w,height:h2,checkpoint:PF.checkpoint,steps:G.steps,cfg:G.cfg,sampler:G.sampler,scheduler:G.scheduler,filenamePrefix:'bp-ep1/'+path.basename(t.path,'.png')});
    const sub=await client.submitPrompt(graph);const res=await client.waitForJob(sub.promptId);const im=res.images[0];const raw=Buffer.from(await client.view(im));
    let img=PNG.decode(raw);const [W,H]=t.size||[img.width,img.height];
    if(t.transparent!==false){img=IO.removeBackground(img).image;img=IO.normalize(img,{width:W,height:H,anchor:t.group==='장비 아이콘'?'center':'bottom'}).image}else img=IO.resize(img,W,H);
    fs.writeFileSync(f,PNG.encode(img));const r=checkFile(f,t);fs.writeFileSync(f+'.json',JSON.stringify({task:t,seed,promptId:sub.promptId,model:PF.key,checkpoint:PF.checkpoint,license:licOf(PF.checkpoint),check:r,at:new Date().toISOString()},null,1));
    console.log(`${r.ok?'✓':'△'} ${idOf(t)} → ${f}${r.ok?'':' ('+r.errors.join(' / ')+')'}`);done++;
    {const FL=jread(FAILED(cfg),{});if(FL[idOf(t)]){delete FL[idOf(t)];jwrite(FAILED(cfg),FL)}}}
   catch(e){fail++;console.error(`✗ ${idOf(t)}: ${e.code||''} ${e.message}`);const FL=jread(FAILED(cfg),{});FL[idOf(t)]={code:e.code||null,message:String(e.message).slice(0,300),model:PF.key,at:new Date().toISOString()};jwrite(FAILED(cfg),FL);
    if(e.code==='OOM')console.error(PF.lowvram?'  메모리 부족: ComfyUI 를 --novram 으로 다시 켜거나 --model flux2-klein-4b-gguf 후보를 검토해 주세요. 다시 실행하면 이어서 해요.':'  메모리 부족: 4GB GPU 면 --model flux2-klein-4b-lowvram 으로 (ComfyUI 는 --lowvram). 다시 실행하면 이어서 해요.');
    if(e.code==='SERVER_DOWN'||e.code==='OOM')break}}
  console.log(`생성 ${done} · 건너뜀(이미 있음) ${skip} · 실패 ${fail}${fail?' (실패 목록 '+FAILED(cfg)+', 실패한 것만 다시: run ... --retry-failed)':''}. 다음: check → sheet 로 눈으로 확인 → approve → install`);return fail?1:0}
 console.error('명령: doctor | plan | run [--retry-failed] | check | sheet | approve <id...> --by <이름> | install');return 1}
if(require.main===module)main().then(c=>{process.exitCode=c},e=>{console.error('오류:',e.message);process.exitCode=1});
module.exports={jread,FAILED,APPROVALS,main,genSize,checkFile,idOf,FIRST,PROFILES,profileOf,labKeyOf,writeLabPresent,sheet,keepOld,tasksOf,outPath};
