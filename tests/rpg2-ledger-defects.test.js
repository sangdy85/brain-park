// Phase 28.7-3A-1 결함 회귀 검사 (CI). 진단 스크립트 두 개를 그대로 돌려, 모든 사례가 '안전한 동작'(SAFE) 이어야 통과한다.
//  - tests/rpg2-ledger-review.js : 보완 검토 결함 8개 (R1a·R1b·R2a·R2b·R3a·R3b·R4a·R4c) + 대조군 4개
//  - tests/rpg2-ledger-audit.js  : 추가 안전성 검증 61개 (시간 초과·압축 사본·복구 순서·메타 유실) + 확정 정책 6개 (Q1 사본 복구·형식 1 변환·S1 안내·S2 차단) + 잠금 밖 사전 검증 2개
// 수정 전 코드(b6671c4·e49e459)에서는 결함 8개·20개가 DEFECT 로 재현된다 (docs/rpg2-phase28-7-3a1-final.md).
// 판정 기준은 스크립트 안의 기대값 그대로이며 이 파일에서 완화하지 않는다. RISK·ERROR·MIXED 도 실패로 본다.
const {spawnSync}=require('child_process'),path=require('path');const U=require('./_util');const {check,done}=U;
const N=process.env.N||'1';
function run(file,port){const r=spawnSync(process.execPath,[path.join(__dirname,file)],{env:Object.assign({},process.env,{N,PORT:String(port)}),encoding:'utf8',timeout:1800000,maxBuffer:64<<20});
 const out=(r.stdout||'')+(r.stderr||'');const lines=out.split('\n');const sum=lines.find(l=>l.startsWith('SUMMARY '));
 check(r.status===0&&!!sum,file+': 실행·요약 줄 (status '+r.status+')');if(r.status!==0||!sum)console.log(out.slice(-3000));return {lines,sum:sum?JSON.parse(sum.slice(8)):null}}
{const {lines,sum}=run('rpg2-ledger-review.js',8961);
 if(sum){check(sum.length===12,'보완 검토 사례 12개 실행 '+sum.length);for(const x of sum)check(/:SAFE$/.test(x),'보완 검토 '+x);
  if(N==='1')lines.filter(l=>l.startsWith('{"id"')).forEach(l=>{const o=JSON.parse(l);if(o.verdict!=='SAFE')console.log('   '+l)})}}
{const {lines,sum}=run('rpg2-ledger-audit.js',8962);
 if(sum){check(sum.cases===69,'추가 검증 사례 69개 실행 (61 + 확정 정책 6 + 사전 검증 2) '+sum.cases);check(sum.stable===true,'반복 중 판정 흔들림 없음');
  check(!sum.DEFECT.length,'결함 0: '+JSON.stringify(sum.DEFECT));check(!sum.RISK.length,'위험 0: '+JSON.stringify(sum.RISK));check(!sum.ERROR.length,'오류 0: '+JSON.stringify(sum.ERROR));check(sum.SAFE===69,'안전 69: '+sum.SAFE);
  lines.filter(l=>l.startsWith('{"id"')).forEach(l=>{const o=JSON.parse(l);if(o.v!=='SAFE')console.log('   '+l.slice(0,600))})}}
done('rpg2-ledger-defects');
