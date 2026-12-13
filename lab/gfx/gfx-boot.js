/* G-33 시험용 그래픽 스위치 (lab/rpg2-lab.html 전용). 기본 꺼짐.
   켜기: 주소 끝 #gfx (또는 #labtest&gfx), 또는 localStorage 'bp2lab-gfx'='1'. 끄기: #gfx=0 (저장된 켜짐도 지움).
   켜졌을 때만 gfx/gfx-manifest.js(자동 추천 후보 목록, 사용자 승인 아님)·gfx/gfx-runtime.js·gfx/gfx-sound.js(자체 합성 소리)·gfx/gfx-ui.css(시험 화면 디자인)를 읽는다.
   운영 그림 목록(assets/present.js)·시험 등록 그림(lab/art/present-lab.js)·저장 구조·전투 계산은 바꾸지 않는다. */
(function(g){
 'use strict';
 var on=false,h=String(location.hash||'');
 try{
  if(/(^|[#&])gfx=0(?=$|&)/.test(h))localStorage.removeItem('bp2lab-gfx');
  else if(/(^|[#&])gfx(=1)?(?=$|&)/.test(h))on=true;
  else on=localStorage.getItem('bp2lab-gfx')==='1';
 }catch(e){on=/(^|[#&])gfx(=1)?(?=$|&)/.test(h)}
 g.BP_GFX_ON=on;
 if(!on||!document.currentScript)return;
 var base=document.currentScript.src.replace(/[^/]*$/,'');
 /* 파서가 이 자리에서 바로 읽도록(lab-ui.js 가 그림 목록을 읽기 전에) document.write 사용 — 시험 화면 전용 */
 document.write('<link rel="stylesheet" href="'+base+'gfx-ui.css"><script src="'+base+'gfx-manifest.js"><\/script><script src="'+base+'gfx-runtime.js"><\/script><script src="'+base+'gfx-sound.js"><\/script>');
})(self);
