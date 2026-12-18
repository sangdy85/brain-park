/* 3-0-08 피격·방어·회피·승리·패배 및 대표 몬스터 모션 (시험판 · 사용자 검수 전). ?c8=0 이면 끔.
   원칙: 전투 판정(BP2.BATTLE·DEF)·피해·턴·보상은 그대로. battle.js 의 연결점(C8.heroHit·C8.monScript·C8.monDeath·C8.victory·C8.defeat)에서 화면 연출만 바꾼다.
   거리·높이는 모두 대상 크기(CP.geo 의 w·h) 비율 → B 트랙 전투 배율과 무관하게 같은 모양. */
(function(g){if(/[?&]c8=0/.test(location.search))return;
const C8=g.C8=g.C8||{};C8.FAMILY=C8.FAMILY||{};const W=ms=>g.CP.wait(ms);const geo=a=>g.CP.geo(a);
C8.log=[];const note=(t,o)=>{C8.log.push(Object.assign({t,at:Math.round(performance.now())},o||{}));if(C8.log.length>400)C8.log.splice(0,200)};
/* ---------- 영웅 피격 · 방어 · 회피 (방어 게이지 단계 = 기존 판정) ---------- */
/* tier: evade·great·good·normal·slight·fail (엔진), o.strength: normal·heavy (몬스터 공격 세기, 연출만) */
C8.heroHit=(a,tier,o,fx)=>{o=o||{};const G0=geo(a),w=G0.w,h=G0.h;const heavy=o.strength==='heavy';
 a.acting=true;const x0=a.x||0,y0=a.y||0;let kind;
 if(tier==='evade'){kind='evade';a.pose('evade');fx.evade(G0);
  /* 뒤로 뛰어 피하기: 도약(위로) → 착지 → 제자리 복귀. 맞은 효과·피해 숫자 없음(battle.js 가 '회피!' 만 표시) */
  C8.pending=g.CP.tween(a,{x:x0-w*.34,y:y0-h*.10,rot:-4},150,'out').then(()=>g.CP.tween(a,{y:y0,rot:0},110,'in')).then(()=>W(90)).then(()=>{a.pose('idle');return g.CP.tween(a,{x:x0},300,'io')}).then(()=>{if(!a.dead)a.pose('idle')})}
 else if(tier!=='fail'){kind='guard';a.pose('guard');fx.guard(G0);const k={great:.03,good:.045,normal:.06,slight:.08}[tier]||.06;
  /* 막기: 무게를 낮추며 뒤로 조금 밀림 → 버팀 → 복귀 */
  C8.pending=g.CP.tween(a,{x:x0-w*k*(heavy?1.5:1),sy:.97,sx:1.02},80,'out').then(()=>W(140)).then(()=>g.CP.tween(a,{x:x0,sy:1,sx:1},260,'out')).then(()=>{if(!a.dead)a.pose('idle')})}
 else if(heavy){kind='hurtBig';a.pose('hurtBig');fx.hurt(G0,true);
  /* 강한 피격: 크게 젖혀지며 뒤로 밀림(무게 이동) → 버티며 원래 자세 */
  C8.pending=g.CP.tween(a,{x:x0-w*.20,rot:-7,y:y0-h*.02},110,'out').then(()=>g.CP.tween(a,{y:y0},90,'in')).then(()=>W(170)).then(()=>{a.pose('idle');return g.CP.tween(a,{x:x0,rot:0},360,'io')}).then(()=>{if(!a.dead)a.pose('idle')})}
 else{kind='hurt';a.pose('hurt');fx.hurt(G0,false);
  /* 일반 피격: 짧게 움찔 → 복귀 */
  C8.pending=g.CP.tween(a,{x:x0-w*.08,rot:-3},80,'out').then(()=>W(90)).then(()=>g.CP.tween(a,{x:x0,rot:0},240,'out')).then(()=>{if(!a.dead)a.pose('idle')})}
 a.bright=tier==='fail'?.8:tier==='evade'?0:.25;g.CP.tween(a,{bright:0},220,'lin');note('heroHit',{tier,kind,strength:o.strength||'normal'});return kind};
/* ---------- 승리 · 패배 ---------- */
C8.victory=async(a,boss)=>{a.acting=true;a.pose('win');const G0=geo(a);note('victory',{boss:!!boss});
 /* 짧은 승리: 살짝 뛰어오름 → 착지 / 보스전: 한 번 더 크게 들어 올림 */
 await g.CP.tween(a,{y:-G0.h*.05},140,'out');await g.CP.tween(a,{y:0},120,'in');
 if(boss){await W(260);await g.CP.tween(a,{y:-G0.h*.08},180,'out');await g.CP.tween(a,{y:0},140,'in')}};
C8.defeat=async a=>{a.acting=true;note('defeat');const G0=geo(a);a.pose('hurtBig');await g.CP.tween(a,{x:-G0.w*.06,rot:-4},160,'out');await W(160);
 /* 힘이 빠지며 주저앉기(무릎 꿇은 그림) — 그림을 돌려 눕히지 않음 */
 a.pose('faint');await g.CP.tween(a,{x:0,rot:0,y:G0.h*.01},380,'io')};
/* ---------- 몬스터 ---------- */
C8.FAMILY=C8.FAMILY||{};   /* 외형 → 몬스터 스크립트 이름 (대표 몬스터만, 확대는 승인 뒤) */
C8.monScript=(id,look)=>{const f=C8.FAMILY[look];return f&&g.CP.MON_SCRIPTS[f]?g.CP.MON_SCRIPTS[f]:null};
C8.monDeath=null;  /* 몬스터 체형별 쓰러짐 — c8-mon.js 에서 채움 */
})(self);
