// EP1 그림 일괄 생성 도구 검사 (가짜 ComfyUI 서버로: 계획 → 생성 → 이어 하기 → 검사 → 등록. 실제 그림 생성 아님)
'use strict';
const fs=require('fs'),path=require('path'),os=require('os');
const ROOT=path.join(__dirname,'..');const mock=require('./mock-comfy');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bp-ep1gen-'));const cfgFile=path.join(tmp,'config.json');
fs.writeFileSync(cfgFile,JSON.stringify({client:{requestTimeoutMs:1500,submitTimeoutMs:400,uploadTimeoutMs:2000,jobTimeoutMs:8000,pollIntervalMs:20,getRetries:1,retryBackoffMs:30}}));
const fakeRepo=path.join(tmp,'repo');fs.mkdirSync(path.join(fakeRepo,'assets'),{recursive:true});fs.mkdirSync(path.join(fakeRepo,'tools'),{recursive:true});
fs.copyFileSync(path.join(ROOT,'assets/manifest.json'),path.join(fakeRepo,'assets/manifest.json'));fs.copyFileSync(path.join(ROOT,'tools/assets.js'),path.join(fakeRepo,'tools/assets.js'));
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++}else{fail++;console.log('✗ '+m)}};
async function cli(a){const {main}=require('../tools/rpg2-ep1-gen.js');const L=[],ol=console.log,oe=console.error;console.log=(...x)=>L.push(x.join(' '));console.error=(...x)=>L.push(x.join(' '));
 let code;try{code=await main(a)}catch(e){L.push('THROW '+e.message);code=-1}finally{console.log=ol;console.error=oe}return {code,out:L.join('\n')}}
(async()=>{
 const aiRoot=path.join(tmp,'ai');process.env.BP_AI_CONFIG=cfgFile;process.env.BP_AI_ROOT=aiRoot;process.env.BP_AI_REPO=fakeRepo;
 // 서버 꺼짐: 멈추고 종료 코드 2, 아무 파일도 안 만듦
 process.env.BP_COMFY_URL='http://127.0.0.1:1';let r=await cli(['run','--set','first','--limit','1']);ok(r.code===2&&/연결 안 됨/.test(r.out)&&/생성하지 않았어요/.test(r.out),'서버 꺼짐 → 점검 실패, 생성 안 함 (2) '+r.out);
 ok(!fs.existsSync(path.join(aiRoot,'ep1')),'서버 꺼짐이면 파일 없음');
 // 계획: 1차 우선 22건 (직업 4·몬스터 6·배경 2·장비 10)
 r=await cli(['plan','--set','first']);ok(r.code===0&&/22건/.test(r.out),'plan 22건 '+r.out.slice(-200));
 ok(/hero\.sword/.test(r.out)&&/mon\.goblinKing/.test(r.out)&&/ep1-1/.test(r.out)&&/item\.neck\.0/.test(r.out),'plan 항목');
 // 체크포인트가 없는 서버: 점검 실패, 생성 안 함
 {const s0=await mock.start({models:['Other_model.safetensors']});process.env.BP_COMFY_URL=s0.url;r=await cli(['doctor','--set','first']);ok(r.code===2&&/체크포인트 DreamShaper_8_pruned.safetensors 없음/.test(r.out),'doctor: 체크포인트 없음 '+r.out);
  r=await cli(['run','--set','first','--limit','1']);ok(r.code===2&&s0.mock.submits.length===0,'체크포인트 없으면 제출 0');await new Promise(x=>s0.close(x))}
 const srv=await mock.start();process.env.BP_COMFY_URL=srv.url;
 r=await cli(['doctor','--set','first']);ok(r.code===0&&/✓ ComfyUI 연결/.test(r.out)&&/✓ 체크포인트/.test(r.out)&&/✓ 워크플로/.test(r.out)&&/✓ 한 번에 한 장/.test(r.out),'doctor 통과 '+r.out);
 try{
  r=await cli(['run','--set','first','--only','몬스터','--limit','2']);ok(r.code===0&&/생성 2/.test(r.out),'run 2건 '+r.out);
  const f=path.join(aiRoot,'ep1','몬스터','mon-slime.png');ok(fs.existsSync(f)&&fs.existsSync(f+'.json'),'후보 + 기록 파일');
  const rec=JSON.parse(fs.readFileSync(f+'.json','utf8'));ok(rec.check&&rec.check.width===320&&rec.check.height===320,'규격 320x320 '+JSON.stringify(rec.check));
  ok(srv.mock.submits.length===2,'제출 2번');
  // 이어 하기: 이미 있는 것은 건너뜀, 새 것만
  r=await cli(['run','--set','first','--only','몬스터','--limit','3']);ok(/생성 1 · 건너뜀\(이미 있음\) 2/.test(r.out),'이어 하기 '+r.out);ok(srv.mock.submits.length===3,'중복 제출 없음');
  // 서버 쪽 실행 오류: 실패로 세고 파일 안 만듦
  srv.mock.failNext=1;r=await cli(['run','--set','first','--only','직업','--limit','1']);ok(r.code===1&&!fs.existsSync(path.join(aiRoot,'ep1','직업','hero-sword.png')),'실행 오류 → 파일 없음 '+r.out);
  {const FL=JSON.parse(fs.readFileSync(path.join(aiRoot,'ep1','failed.json'),'utf8'));ok(FL['hero.sword']&&FL['hero.sword'].at,'11차: 실패한 작업 기록 '+JSON.stringify(FL))}
  {const n0=srv.mock.submits.length;srv.mock.failNext=1;r=await cli(['run','--set','first','--retry-failed']);ok(/실패했던 1건만/.test(r.out)&&srv.mock.submits.length===n0+1&&r.code===1,'11차: 실패한 것만 다시 (또 실패하면 기록 유지) '+r.out);
   const FL=JSON.parse(fs.readFileSync(path.join(aiRoot,'ep1','failed.json'),'utf8'));ok(!!FL['hero.sword'],'다시 실패 → 기록 남음')}
  r=await cli(['check','--set','first']);ok(/아직 없음 19/.test(r.out),'check 집계 '+r.out);
  // 등록: 사람이 고른 것만. 이름 없으면 거부. manifest 규격 → assets + present.js
  r=await cli(['install','--set','first']);ok(r.code===1,'이름 없이 등록 거부');
  const passed=JSON.parse(fs.readFileSync(f+'.json','utf8')).check.ok;
  // 11차: 사람 승인 기록이 없으면 등록 안 함 (자동 검사 통과 ≠ 승인). 승인은 --by 이름 필수, 승인 뒤 파일이 바뀌면 다시 승인 필요
  r=await cli(['install','--set','first','mon.slime','--accept-license']);ok(/사람 승인 기록이 없거나/.test(r.out)&&!fs.existsSync(path.join(fakeRepo,'assets/monsters/mon-slime.png')),'승인 없이 등록 안 함 '+r.out);
  r=await cli(['approve','--set','first','mon.slime']);ok(r.code===1,'승인자 이름 없으면 거부');
  r=await cli(['approve','--set','first','mon.slime','hero.mage','--by','검수자']);ok(passed?/mon\.slime 승인 기록/.test(r.out):true,'승인 기록 '+r.out);
  if(passed){const A=JSON.parse(fs.readFileSync(path.join(aiRoot,'ep1','approvals.json'),'utf8'));ok(A['mon.slime']&&A['mon.slime'].by==='검수자'&&/^[0-9a-f]{64}$/.test(A['mon.slime'].sha256)&&A['mon.slime'].seed!=null&&!A['hero.mage'],'승인 기록: 승인자·SHA256·시드, 파일 없는 것은 승인 안 됨')}
  // 7차: 상업 이용 미확인 모델(DreamShaper) 그림은 --accept-license 없이 등록 보류
  if(passed){r=await cli(['install','--set','first','mon.slime']);ok(/등록 보류/.test(r.out)&&!fs.existsSync(path.join(fakeRepo,'assets/monsters/mon-slime.png')),'라이선스 미확인 → 등록 보류 '+r.out)}
  r=await cli(['install','--set','first','mon.slime','hero.mage','--accept-license']);
  if(passed){ok(fs.existsSync(path.join(fakeRepo,'assets/monsters/mon-slime.png')),'assets 로 복사 '+r.out);ok(/mon-slime/.test(fs.readFileSync(path.join(fakeRepo,'assets/present.js'),'utf8'))&&/'mon\.slime'|"mon\.slime"/.test(fs.readFileSync(path.join(fakeRepo,'assets/present.js'),'utf8')),'present.js 자동 갱신 (게임이 mon.slime 키로 씀)')}
  else ok(/등록 안 함/.test(r.out)&&!fs.existsSync(path.join(fakeRepo,'assets/monsters/mon-slime.png')),'검사 실패 후보는 등록 안 함 '+r.out);
  ok(/hero\.mage 등록 안 함: 파일 없음/.test(r.out),'파일 없는 것은 완료 아님');
  ok(!fs.existsSync(path.join(ROOT,'assets/monsters/mon-slime.png')),'진짜 저장소 assets 는 그대로');
  // 새 규격 초안(EP1 배경)은 assets 에 넣지 않음
  r=await cli(['run','--set','first','--only','배경']);const bgf=path.join(aiRoot,'ep1','배경','ep1-1.png');ok(fs.existsSync(bgf),'배경 생성 '+r.out);
  r=await cli(['install','--set','first','ep1-1','--accept-license']);ok(!fs.existsSync(path.join(fakeRepo,'assets/backgrounds/ep1-1.png'))&&(/새 규격 초안/.test(r.out)||/등록 안 함/.test(r.out)),'초안은 assets 밖 '+r.out);
  // 7차: FLUX.2 Klein 4B 프로필 — 워크플로 역할 찾기, 4 steps·cfg 1·euler·1024, 모델 누락 감지
  {const G=require('../tools/rpg2-ep1-gen.js'),WF=require('../tools/ai-assets/workflow.js'),cfgm=require('../tools/ai-assets/config.js');
   const P=G.profileOf(cfgm.load(),{model:'flux2-klein-4b'});ok(P.checkpoint==='flux-2-klein-4b-fp8.safetensors'&&P.gen.steps===4&&P.gen.cfg===1&&P.gen.sampler==='euler','Klein 프로필 기본값');
   const wf=WF.loadWorkflow(path.join(ROOT,'tools/ai-assets/workflows',P.workflow));const a=WF.apply(wf,{seed:5,steps:4,cfg:1,sampler:'euler',positive:'p',negative:'n',width:1024,height:768,checkpoint:P.checkpoint});
   const g=a.graph,R=a.roles;ok(R.family==='custom'&&R.negative===null&&g[R.noise].inputs.noise_seed===5&&g[R.sigmas].inputs.steps===4&&g[R.sigmas].inputs.height===768&&g[R.latent].inputs.width===1024&&g[R.checkpoint].inputs.unet_name===P.checkpoint,'Klein 워크플로 값 넣기 (부정은 ZeroOut)');
   const info={UNETLoader:{input:{required:{unet_name:[['other.safetensors']]}}},KSamplerSelect:{input:{required:{sampler_name:[['euler']]}}}};for(const n of Object.values(g))info[n.class_type]=info[n.class_type]||{input:{required:{}}};
   ok(WF.validate(g,R,info).some(x=>x.code==='MODEL_MISSING'&&/UNET/.test(x.message)),'Klein 모델 누락 감지');
   let thrown='';try{G.profileOf(cfgm.load(),{model:'flux2-dev'})}catch(e){thrown=e.message}ok(/모르는 모델/.test(thrown),'비상업 FLUX.2 dev 프로필 없음');
   const lic=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/ai-assets/models.json'),'utf8')).checkpoints;ok(lic.filter(x=>/flux|qwen/.test(x.file)&&!/\.gguf$/.test(x.file)).length===3&&lic.filter(x=>/\.gguf$/.test(x.file)).every(x=>x.commercialUse==='unverified')&&lic.every(x=>x.commercialUse!=='verified-allowed'||x.checkedOn),'라이선스 기록: 확인 전 verified 아님');}
 }finally{await new Promise(r=>srv.close(r))}
 console.log(`rpg2-ep1-gen: ${pass} 통과, ${fail} 실패`);process.exitCode=fail?1:0})();
