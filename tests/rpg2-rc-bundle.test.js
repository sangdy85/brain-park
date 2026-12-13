// 8차: 출시 후보 시험판 — 시험 데이터 묶음 하나로 시작 (개발자 도구 없이). 합성 자료만 (원본 아님).
//   묶음 만들기 도구 → 시작 화면에서 파일 하나 고르기 → 마스터·편성·스킬 원본·회복 v3 시험 한도 연결 → 새로고침 뒤 자동 → 잘못된 묶음 거부 → 시험 데이터·정책 버전 표시
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const path=require('path'),fs=require('fs'),os=require('os');
const RC=require('../tools/rpg2-rc-bundle.js');const {synthV12,V3}=require('./_synth-v12');
const PORT=+process.env.PORT||8895,URL=`http://127.0.0.1:${PORT}/lab/rpg2-lab.html#labtest&tabs`;
const CSV='chapter,battle,monster,count\n1,1,SYN_A1,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,SYN_B2,1\n3,3,SYN_B4,1\n';
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bp-rc-'));const W=(n,t)=>{const f=path.join(tmp,n);fs.writeFileSync(f,t);return f};
 const b=RC.make({master:path.join(__dirname,'fixtures/ep1-synthetic.json'),plan:W('plan.csv',CSV),v12:W('v12.json',JSON.stringify(synthV12())),rv3:W('rv3.json',JSON.stringify(V3)),'plan-kind':'합성'});
 check(b.kind==='bp2-rc-bundle'&&b.data.plan.kind==='합성'&&b.data.v12.version==='synthetic-v12'&&/^[0-9a-f]{16}$/.test(b.data.master.sha),'묶음 도구: 파일 4개 + 버전·해시 기록');
 let thrown='';try{RC.make({master:W('bad.json','{x'),plan:W('p.csv',CSV),v12:W('v.json','{}')})}catch(e){thrown=e.message}check(!!thrown,'깨진 원본이면 묶음을 만들지 않음');
 const BF=W('brainpark-ep1-rc-bundle.json',JSON.stringify(b));
 const srv=await serve(PORT);const br=await chromium.launch();const errs=[];
 try{const ctx=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);await p.waitForFunction(()=>window.__labReady===true);
  check(!!(await p.$('#rcfile')),'시작 화면에 시험 데이터 묶음 고르기');
  await p.setInputFiles('#rcfile',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"kind":"other"}')});await p.waitForTimeout(300);
  check(await p.evaluate(()=>!window.__lab.L.master&&/묶음 거부/.test(document.getElementById('log').textContent)),'다른 파일은 거부, 아무것도 안 바뀜');
  await p.setInputFiles('#rcfile',BF);await p.waitForSelector('#usem');
  const s1=await p.evaluate(()=>{const L=window.__lab.L;return {m:!!L.master,plan:!!(L.master&&L.master.chapters&&L.master.planHash!==undefined)||!!localStorage.length,jobs:!!L.jobs,pol:!!(L.jobs&&L.jobs.policy),nodes:L.jobs&&L.jobs.tree.length,info:document.querySelector('#char .rcinfo')&&document.querySelector('#char .rcinfo').textContent}});
  check(s1.m&&s1.jobs&&s1.pol&&s1.nodes===60,'묶음 하나로 마스터·스킬 원본(60노드)·회복 v3 시험 한도 연결 '+JSON.stringify(s1));
  check(/합성/.test(s1.info||'')&&/synthetic-v12/.test(s1.info||'')&&/lab-1/.test(s1.info||''),'시험 데이터·편성 종류·정책 버전 표시 ('+s1.info+')');
  await p.click('[data-c="sword"]');await p.waitForSelector('#tabs button[data-t]');await p.click('#tabs button[data-t="adv"]');
  check(!!(await p.$('#adv [data-ch="1"]:not([disabled])'))&&!(await p.$('#pfile')),'편성까지 들어가 챕터 1 바로 시작 가능 (따로 고를 파일 없음)');
  await p.reload();await p.waitForFunction(()=>window.__labReady===true);
  const s2=await p.evaluate(()=>{const L=window.__lab.L;return {m:!!L.master,jobs:!!L.jobs,pol:!!(L.jobs&&L.jobs.policy)}});
  await p.click('#tabs button[data-t="adv"]');check(s2.m&&s2.jobs&&s2.pol&&!!(await p.$('#adv [data-ch="1"]:not([disabled])')),'새로고침 뒤 자동으로 다시 불러옴 '+JSON.stringify(s2));
  await p.click('#tabs button[data-t="me"]');check(await p.evaluate(()=>!!document.querySelector('#char .rcinfo')),'내 정보 화면에도 시험 데이터·정책 버전');
  check(await p.evaluate(()=>Object.keys(localStorage).every(k=>/^bp2lab/.test(k))),'저장은 시험 이름 공간만 (운영 저장 키 없음)');
  check(!errs.length,'페이지 오류 없음 '+errs.join(' | '));
 }finally{await br.close();srv.kill&&srv.kill()}
 done('8차 시험 데이터 묶음')})();
