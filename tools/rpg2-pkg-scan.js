#!/usr/bin/env node
// 14차: 출시 후보 패키지 검사 (APK·AAB·ZIP, 안의 app.asar 까지). 외부 도구 없이 Node 만으로 압축을 읽는다.
//   찾는 것: 비밀키·토큰 모양, 서명 키 파일, 모델 체크포인트, 비공개 원본·내부 보고서·생성 원본, 미승인 그림 폴더(lab/gfx·lab/art),
//            시험 코드·검사 훅(출시 묶음에 testHooks), 광고·분석·추적·로그인 SDK 흔적, 외부 주소, 개인 경로·이메일 모양.
//   사용: node tools/rpg2-pkg-scan.js <파일...> [--out result.json]   (이름에 testhooks 가 든 패키지는 검사 훅을 '예상됨'으로 봄)
'use strict';
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const A=process.argv.slice(2);const oi=A.indexOf('--out');const OUT=oi>=0?A[oi+1]:null;const FILES=A.filter((a,i)=>a!=='--out'&&!(oi>=0&&i===oi+1));

function zipEntries(buf){let e=buf.length-22;while(e>=0&&buf.readUInt32LE(e)!==0x06054b50)e--;if(e<0)throw new Error('zip 끝 레코드 없음');
 let n=buf.readUInt16LE(e+10),off=buf.readUInt32LE(e+16);if(off===0xffffffff){const l=buf.readUInt32LE(e-20+8);const z=Number(buf.readBigUInt64LE(l+48));n=Number(buf.readBigUInt64LE(l+32));off=z}
 const out=[];for(let i=0;i<n;i++){if(buf.readUInt32LE(off)!==0x02014b50)break;const m=buf.readUInt16LE(off+10);let cs=buf.readUInt32LE(off+20),us=buf.readUInt32LE(off+24);const nl=buf.readUInt16LE(off+28),xl=buf.readUInt16LE(off+30),cl=buf.readUInt16LE(off+32);let lo=buf.readUInt32LE(off+42);
  const name=buf.slice(off+46,off+46+nl).toString('utf8');let x=off+46+nl;const xe=x+xl;while(x+4<=xe){const id=buf.readUInt16LE(x),sz=buf.readUInt16LE(x+2);if(id===1){let q=x+4;if(us===0xffffffff){us=Number(buf.readBigUInt64LE(q));q+=8}if(cs===0xffffffff){cs=Number(buf.readBigUInt64LE(q));q+=8}if(lo===0xffffffff){lo=Number(buf.readBigUInt64LE(q))}}x+=4+sz}
  out.push({name,m,cs,us,lo});off+=46+nl+xl+cl}
 return out.map(z=>({name:z.name,size:z.us,read:()=>{const l=z.lo;const nl=buf.readUInt16LE(l+26),xl=buf.readUInt16LE(l+28);const d=buf.slice(l+30+nl+xl,l+30+nl+xl+z.cs);return z.m===0?d:zlib.inflateRawSync(d)}}))}
function asarEntries(buf){const hs=buf.readUInt32LE(4);const jl=buf.readUInt32LE(12);const h=JSON.parse(buf.slice(16,16+jl).toString('utf8'));const base=8+hs;const out=[];
 (function walk(node,pre){for(const [k,v] of Object.entries(node.files||{})){const p=pre?pre+'/'+k:k;if(v.files)walk(v,p);else if(!v.unpacked)out.push({name:p,size:v.size,read:()=>buf.slice(base+Number(v.offset),base+Number(v.offset)+v.size)})}})(h,'');return out}

const NAME_RULES=[[/\.(safetensors|ckpt|pt|pth|onnx|gguf)$/i,'모델 체크포인트'],[/\.(jks|keystore|p12|pfx|pem|key)$/i,'서명·인증 키 파일'],[/(^|\/)\.env(\.|$)/i,'환경 비밀 파일'],
 [/rc-bundle|monster_balance|skill_detail|recovery_policy|eqsrc/i,'비공개 원본·번들'],[/\.csv$/i,'표 원본(CSV)'],[/heapsnapshot$/i,'메모리 덤프'],[/(^|\/)lab\/(gfx|art)\//,'미승인 그림 폴더'],
 [/(^|\/)tests?\/|\.test\.js$|(^|\/)\.r\d+-/,'시험 코드'],[/rpg2-round\d+|decision-round|SHA256SUMS-round/i,'내부 보고서'],[/(^|\/)tools\/ai-assets\/|comfy|workflow.*\.json$/i,'생성 원본·작업 흐름']];
const TEXT=/\.(js|mjs|cjs|html?|json|webmanifest|css|txt|md|xml|properties|ini|cfg|yml|yaml)$/i;
const SECRET=[[/AKIA[0-9A-Z]{16}/,'AWS 키 모양'],[/-----BEGIN [A-Z ]*PRIVATE KEY-----/,'개인키'],[/gh[pousr]_[A-Za-z0-9]{30,}/,'GitHub 토큰 모양'],[/AIza[0-9A-Za-z_-]{35}/,'Google API 키 모양'],[/xox[abpr]-[0-9A-Za-z-]{10,}/,'Slack 토큰 모양'],[/sk-[A-Za-z0-9]{32,}/,'API 비밀키 모양']];
const PRIVATE=[[/\/tmp\/eqsrc|\/mnt\/project-files|\/home\/user\/brain-park/,'개발 환경 경로'],[/[A-Za-z0-9._%+-]+@(gmail|naver|daum|hanmail|kakao)\.(com|net)/,'개인 이메일 모양']];
const SDK=[[/com[\/.]google[\/.]android[\/.]gms[\/.]ads|admob/i,'광고 SDK(AdMob)'],[/com[\/.]google[\/.]firebase|firebase-analytics|firebaseio\.com/i,'Firebase'],[/com[\/.]facebook[\/.]|facebook\.net|connect\.facebook/i,'Facebook SDK'],
 [/googletagmanager|google-analytics\.com|gtag\(/i,'Google 분석·태그'],[/appsflyer|adjust\.com|branch\.io|mixpanel|amplitude\.com|segment\.io|sentry\.io/i,'분석·추적 SDK'],[/unityads|applovin|ironsource|vungle|chartboost/i,'광고 네트워크'],[/play-services-auth|GoogleSignIn|kakao_sdk|nid\.naver/i,'로그인 SDK']];
const OURS=/(^|\/)(assets\/public|www|resources\/app)\/|^index\.html$|^app-|^rpg2\//;   // 우리 게임 묶음 (외부 주소 검사 대상)
function scan(file){const buf=fs.readFileSync(file);const testhooks=/testhooks/i.test(path.basename(file));const R={file:path.basename(file),bytes:buf.length,sha256:crypto.createHash('sha256').update(buf).digest('hex'),entries:0,textScanned:0,findings:[],notes:[]};
 const add=(kind,where,what)=>{if(R.findings.length<200)R.findings.push({kind,where,what})};
 const walk=(list,pre)=>{for(const e of list){const n=pre+e.name;R.entries++;for(const [re,k] of NAME_RULES)if(re.test(e.name))add(k,n,'이름');
   const isDex=/\.dex$/.test(e.name),isAsar=/\.asar$/.test(e.name),isText=TEXT.test(e.name);if(!isDex&&!isAsar&&!isText)continue;if(e.size>64*1024*1024){R.notes.push('큰 파일 건너뜀 '+n);continue}
   let b;try{b=e.read()}catch(err){R.notes.push('읽기 실패 '+n);continue}
   if(isAsar){try{walk(asarEntries(b),n+'!/')}catch(err){R.notes.push('asar 해석 실패 '+n)}continue}
   const s=b.toString(isDex?'latin1':'utf8');if(isText)R.textScanned++;
   const lic=/(^|\/)(LICENSE[^/]*|LICENSES\.chromium\.html|NOTICE[^/]*)$/i.test(e.name);   // 라이선스 고지 문서는 SDK·이메일 이름이 원래 들어 있음 → 검사 제외(참고만)
   if(lic){R.notes.push('라이선스 고지 문서(검사 제외) '+n);continue}
   for(const [re,k] of SDK)if(re.test(s))add(k,n,(re.exec(s)||[''])[0]);
   if(!isText)continue;for(const [re,k] of SECRET)if(re.test(s))add(k,n,'(값 숨김)');for(const [re,k] of PRIVATE)if(re.test(s))add(k,n,'(값 숨김)');
   if(/app-content\.js$/.test(e.name)){if(/testHooks:true/.test(s)){if(testhooks)R.notes.push('검사 훅 켜짐 (검사용 패키지, 예상됨): '+n);else add('출시 묶음에 검사 훅',n,'testHooks:true')}if(!/release:true/.test(s))add('출시 모의 표시 없음',n,'BP_REL.release')}
   if(OURS.test(n.replace(/^.*!\//,''))||/assets\/public\//.test(n)){const u=(s.replace(/xmlns(:\w+)?="http:\/\/www\.w3\.org\/[^"]*"/g,'').match(/https?:\/\/[A-Za-z0-9.-]+/g)||[]).filter(x=>!/^https?:\/\/(localhost|127\.0\.0\.1)/.test(x));for(const x of new Set(u))R.notes.push('외부 주소 문자열 '+x+' @ '+n)}}};
 try{walk(zipEntries(buf),'')}catch(e){add('압축 해석 실패',R.file,String(e.message))}
 R.ok=R.findings.length===0;return R}
const res=FILES.map(scan);const out={tool:'rpg2-pkg-scan',when:new Date().toISOString(),results:res};
if(OUT){fs.mkdirSync(path.dirname(path.resolve(OUT)),{recursive:true});fs.writeFileSync(OUT,JSON.stringify(out,null,1))}
for(const r of res)console.log(`${r.ok?'OK  ':'FAIL'} ${r.file}  항목 ${r.entries} · 글 ${r.textScanned} · 발견 ${r.findings.length}${r.findings.length?'\n  '+r.findings.slice(0,20).map(f=>f.kind+' @ '+f.where+' '+f.what).join('\n  '):''}${r.notes.length?'\n  참고: '+r.notes.slice(0,12).join('\n        '):''}`);
process.exit(res.every(r=>r.ok)?0:1);
