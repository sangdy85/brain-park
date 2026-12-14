#!/usr/bin/env node
// 14차: 스토어 그래픽 초안 (Google Play·Steam 규격) — 저장소 아이콘 + 실제 게임 화면 캡처만으로 조립. 다른 게임·브랜드 그림 없음.
//   그래픽 승인 전이라 모든 이미지에 'DRAFT' 표시를 넣는다 (hero·logo 처럼 글자 금지 규격은 파일 이름에 draft). 최종 스토어 이미지 아님.
//   사용: node tools/rpg2-store-art.js <shots dir> <out dir>
'use strict';
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const SH=path.resolve(process.argv[2]);const OUT=path.resolve(process.argv[3]);fs.mkdirSync(OUT,{recursive:true});
const du=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');const ICON=du(path.join(__dirname,'..','icon-512.png'));
const shot=n=>du(path.join(SH,n));
const T='Brain Park RPG2';
const tag='<div style="position:absolute;right:8px;bottom:6px;font:600 12px sans-serif;color:#fff;background:#0008;padding:2px 6px;border-radius:4px">DRAFT · 그래픽 미승인</div>';
function key(w,h,o){o=o||{};const s=Math.min(w,h);const phones=(o.shots||[]).map((n,i)=>`<img src="${shot(n)}" style="height:${Math.round(h*.86)}px;border-radius:${Math.round(h*.03)}px;box-shadow:0 8px 30px #0004;transform:rotate(${(i-(o.shots.length-1)/2)*4}deg)">`).join('');
 return `<div style="position:relative;width:${w}px;height:${h}px;overflow:hidden;background:linear-gradient(135deg,#ffcf4a,#ff9f68 55%,#8b6cff)">
 <div style="position:absolute;left:${Math.round(w*.05)}px;top:50%;transform:translateY(-50%);display:flex;${o.vertical?'flex-direction:column;text-align:center;left:50%!important;transform:translate(-50%,-50%)!important;':''}align-items:center;gap:${Math.round(s*.05)}px;max-width:${o.shots&&o.shots.length?Math.round(w*.5):w}px">
  <img src="${ICON}" style="width:${Math.round(s*(o.iconK||.5))}px;height:${Math.round(s*(o.iconK||.5))}px;filter:drop-shadow(0 6px 14px #0003)">
  ${o.noText?'':`<div style="font:800 ${Math.round(s*(o.fontK||.14))}px/1.05 'Segoe UI',sans-serif;color:#2b2140;text-shadow:0 2px 0 #fff8">${T.replace(' RPG2','<br>RPG2')}</div>`}</div>
 <div style="position:absolute;right:${Math.round(w*.03)}px;top:50%;transform:translateY(-50%);display:flex;gap:${Math.round(w*.015)}px;align-items:center">${phones}</div>${o.noTag?'':tag}</div>`}
const JOBS=[
 ['play-feature-graphic-1024x500.png',1024,500,{shots:['phone-08-battle.png','phone-10-minigame.png'],fontK:.11,iconK:.42}],
 ['steam-header-capsule-920x430.png',920,430,{shots:['phone-08-battle.png'],fontK:.12,iconK:.45}],
 ['steam-small-capsule-462x174.png',462,174,{fontK:.2,iconK:.75}],
 ['steam-main-capsule-1232x706.png',1232,706,{shots:['phone-08-battle.png'],fontK:.1,iconK:.4}],
 ['steam-vertical-capsule-748x896.png',748,896,{vertical:true,fontK:.15,iconK:.45}],
 ['steam-library-capsule-600x900.png',600,900,{vertical:true,fontK:.16,iconK:.45}],
 ['steam-library-header-920x430.png',920,430,{shots:['phone-05-kingdom.png'],fontK:.12,iconK:.45}],
 ['steam-library-hero-3840x1240-draft-notext.png',3840,1240,{noText:true,noTag:true,shots:['phone-02-adventure.png','phone-08-battle.png','phone-05-kingdom.png'],iconK:.5}],
 ['steam-page-background-1438x810.png',1438,810,{noText:true,shots:['phone-05-kingdom.png','phone-02-adventure.png'],iconK:.4}]];
(async()=>{const br=await chromium.launch();const p=await br.newPage();const made=[];
 for(const [n,w,h,o] of JOBS){await p.setViewportSize({width:w,height:h});await p.setContent(`<body style="margin:0">${key(w,h,o)}</body>`);await p.waitForTimeout(150);await p.screenshot({path:path.join(OUT,n),omitBackground:false});made.push({file:n,w,h})}
 // 라이브러리 로고: 투명 배경, 로고타입 + 아이콘만
 await p.setViewportSize({width:1280,height:720});await p.setContent(`<body style="margin:0;background:transparent"><div style="width:1280px;height:720px;display:flex;align-items:center;justify-content:center;gap:40px"><img src="${ICON}" style="width:300px"><div style="font:800 130px 'Segoe UI',sans-serif;color:#fff;-webkit-text-stroke:6px #2b2140;paint-order:stroke">${T}</div></div></body>`);
 await p.screenshot({path:path.join(OUT,'steam-library-logo-1280x720-draft.png'),omitBackground:true});made.push({file:'steam-library-logo-1280x720-draft.png',w:1280,h:720});
 fs.copyFileSync(path.join(__dirname,'..','icon-512.png'),path.join(OUT,'play-app-icon-512.png'));made.push({file:'play-app-icon-512.png',w:512,h:512,note:'저장소 기존 아이콘 (출처 문서 확인 필요, B-11)'});
 fs.writeFileSync(path.join(OUT,'store-art.json'),JSON.stringify({note:'초안 — 저장소 아이콘과 실제 게임 화면(합성 자료)만 사용. 그래픽 승인·아이콘 출처 확인 전 최종 아님.',files:made},null,1));await br.close();console.log(made.length+' images')})();
