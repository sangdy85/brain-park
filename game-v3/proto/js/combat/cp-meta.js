/* D-18 방향·기준점 메타데이터 (실행 시 사용)
   nativeFacing: 그림 자체가 바라보는 방향 (right|left|front) — 그림마다 직접 조사한 값 (audit/facing-sheet.png)
   facingMode: flip = 스프라이트 층만 좌우 반전 / front = 정면 그림이라 반전하지 않음
   anchorX·anchorY: 발 기준점 = 보이는 영역 아래 가운데 (art-meta bbox) / groundOffset: 공중 자세 띄움(그림 높이 비율)
   projectileOrigin(o): 보이는 영역 안 비율 [x,y] (오른쪽을 볼 때 기준) — 무기 끝·손·활 위치 */
(function(g){
'use strict';
const CP=g.CP=g.CP||{};
CP.ART_BASE=CP.ART_BASE||'../game/lab/gfx/art-cp/';
CP.ART=g.CP_ART||{};
/* 기존 그림(lab/gfx/art) 실제 방향 — 2026-12-15 전수 육안 조사 */
const FACE_OLD={
 'mon.slime':'front','pose.mon.slime.ready':'front','pose.mon.slime.attack':'front','pose.mon.slime.hit':'front','pose.mon.slime.special':'front',
 'mon.goblin':'right','pose.mon.goblin.ready':'right','pose.mon.goblin.attack':'left','pose.mon.goblin.hit':'left','pose.mon.goblin.special':'right',
 'mon.skeletonSoldier':'right','pose.mon.skeletonSoldier.ready':'right','pose.mon.skeletonSoldier.attack':'left','pose.mon.skeletonSoldier.hit':'left','pose.mon.skeletonSoldier.special':'left',
 'mon.rockGolem':'left','pose.mon.rockGolem.ready':'left','pose.mon.rockGolem.attack':'left','pose.mon.rockGolem.hit':'front','pose.mon.rockGolem.special':'left',
 'mon.orc':'right','pose.mon.orc.ready':'right','pose.mon.orc.attack':'left','pose.mon.orc.hit':'right','pose.mon.orc.special':'left',
 'mon.goblinKing':'front','pose.mon.goblinKing.intro':'front','pose.mon.goblinKing.attack':'left','pose.mon.goblinKing.hit':'front','pose.mon.goblinKing.special':'left',
 'pose.hero.sword.special':'front','pose.hero.mage.aoe':'front','pose.hero.sword.guard':'right'};
CP.FACE_OLD=FACE_OLD;
/* 2026-12-15 Android 교정: 육안 재조사 표(cp-face.js, tools/facing/face-audit.json)를 가장 먼저 — 생성 메타(cp-art.js)·FACE_OLD 의 잘못 분류된 값(고블린·스켈레톤·오크 대기 등 'right')을 덮어씀 */
CP.FACE=g.CP_FACE||{};
CP.faceSrc=k=>!k?'none':CP.FACE[k]?'audit':(CP.ART[k]&&CP.ART[k].face)?'cp-art':FACE_OLD[k]?'FACE_OLD':'default';
CP.faceOf=k=>{if(!k)return 'right';if(CP.FACE[k])return CP.FACE[k];const a=CP.ART[k];if(a&&a.face)return a.face;if(FACE_OLD[k])return FACE_OLD[k];return /^mon\.|^pose\.mon\./.test(k)?'left':'right'};
/* 반전 결정: 원래 방향 nf 와 기대 방향 facing 이 반대일 때만 (정면은 뒤집지 않음). DOM(cp-engine)·PixiJS(acx-actors) 가 같은 함수를 쓴다 */
CP.flipFor=(k,facing)=>{const nf=CP.faceOf(k);return (nf==='left'&&facing==='right')||(nf==='right'&&facing==='left')};
CP.originOf=k=>{const a=CP.ART[k];return a&&a.o?a.o:null};
CP.groundOf=k=>{const a=CP.ART[k];return a&&a.gnd||0};
/* 크기 규칙 (D-19): 화면 높이 대비 — 플레이어 · 일반 · 큰 몬스터 · 보스 */
CP.SIZE={hero:.42,heroMobile:.34,mon:{slime:.25,goblin:.33,skeleton:.37,golem:.45,orc:.45,goblinKing:.56},tier:{normal:1,elite:1.12,boss:1.25}};
/* 몬스터 종족 분류 (D-28) — 실제 6종 */
CP.FAMILY={slime:'slime',goblin:'humanoid',skeleton:'skeleton',golem:'golem',orc:'humanoid',goblinKing:'boss'};
})(window);
