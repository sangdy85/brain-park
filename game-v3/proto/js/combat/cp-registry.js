/* D-20·D-21·D-22 스킬 연출 등록부 (선언형). 실제 RPG2 스킬 16종(data.js SKILLS)과 1:1. 스크립트 구현은 cp-skills.js 의 같은 id.
   피해·타격 수·대상은 여기 적지 않는다 — 실제 값은 엔진(data.js·damage.js)에서 tools/build-registry.js 가 읽어 JSON 에 함께 기록한다. */
(function(g){
'use strict';
const CP=g.CP=g.CP||{};
/* 단계별 강도 정책 (D-22, D-32 히트스톱 범위) */
CP.TIER_POLICY={
 sub:{n:'보조',target:[500,800],hitstop:[20,40],layers:'1~2 (궤적·작은 충돌)',camera:'없음',cutin:false},
 main:{n:'주력',target:[800,1300],hitstop:[40,70],layers:'2~3 (전용 자세·속성 이펙트·피격)',camera:'흔들림 약',cutin:false},
 power:{n:'강화',target:[1300,2000],hitstop:[60,100],layers:'4+ (집결·복합 동작·잔류)',camera:'흔들림·번쩍임',cutin:false},
 ult:{n:'필살기',target:[2000,3500],hitstop:[80,140],layers:'6+ (컷인·전용 자세·집결·전용 투사체·강한 충돌·마무리)',camera:'어둡게·확대·흔들림',cutin:true}};
const V=(o)=>Object.assign({qualityLevel:{high:'전체',mid:'입자 60%·해상도 1.5x',low:'입자 30%·잔상 없음·해상도 1x'},reducedMotionProfile:'흔들림·확대 없음, 번쩍임 25%, 히트스톱 없음, 컷인 짧게'},o);
CP.SKILL_VISUALS={
 sword_slash:V({motionProfile:'sword.quickDashSlash',movementProfile:'melee: 짧은 돌진 → 대상 충돌 영역 앞 정지 → 복귀',anticipationPose:'windup',attackPose:'slashH',releasePose:'slashH',recoveryPose:'idle',
  projectileProfile:null,particleProfile:'충돌 별빛 1',impactProfile:'impact.star 작은 섬광',hitStop:30,cameraProfile:'none',soundProfile:['cp.sword.draw','cp.whoosh.s','cp.hit.light'],weaponTrail:'가로 호(무기 끝 궤적, 칼 위치에서 시작)',duration:[600,800]}),
 sword_x:V({motionProfile:'sword.xCross',movementProfile:'melee: 돌진 → 대각 베기 → 역대각 베기 → 복귀',anticipationPose:'raise',attackPose:'diag',releasePose:'slashUp',recoveryPose:'idle',
  projectileProfile:null,particleProfile:'칼날 파편 줄기',impactProfile:'X 잔상(slash.x) + 두 번째 베기에서 피해 1회 표시',hitStop:[40,60],cameraProfile:'none',soundProfile:['cp.sword.draw','cp.whoosh.m','cp.sword.cross','cp.hit.normal'],weaponTrail:'대각 2줄이 X 를 그림',duration:[1000,1300]}),
 sword_earth:V({motionProfile:'sword.groundSplit',movementProfile:'제자리 도약 → 검을 땅에 꽂음 (이동 없음)',anticipationPose:'charge→raise',attackPose:'smash',releasePose:'smash',recoveryPose:'idle',
  projectileProfile:'지면 균열(zig)이 대상마다 달려감',particleProfile:'바위 파편·먼지',impactProfile:'대상 발밑 바위 분출(earth.rocks)',hitStop:[70,90],cameraProfile:'흔들림 9px',soundProfile:['cp.charge','cp.whoosh.m','cp.sword.smash','cp.sword.crack','cp.hit.heavy'],duration:[1300,2000]}),
 sword_flash:V({motionProfile:'sword.flashIai',movementProfile:'발도 자세 → 잔상 남기며 대상 뒤로 순간 이동 → 정적 → 일섬 폭발 → 복귀',anticipationPose:'iai',attackPose:'flashEnd',releasePose:'flashEnd',recoveryPose:'idle',
  projectileProfile:'일직선 섬광(slash.flash)',particleProfile:'빛 줄기·불꽃',impactProfile:'crit.burst + 화면 백색 섬광',hitStop:130,cameraProfile:'어둡게 → 확대 1.06 → 흔들림 12px',soundProfile:['cp.cutin','cp.sword.draw','cp.charge','cp.sword.vanish','cp.sword.flash','cp.hit.ult','cp.sword.shing','cp.ult.finish'],cutin:'cp.cut.sword.ult',duration:[2000,3500]}),
 mage_missile:V({motionProfile:'mage.flickMissile',movementProfile:'제자리',anticipationPose:'flick',attackPose:'flick',releasePose:'flick',recoveryPose:'idle',
  projectileProfile:'보라 유도탄, 곡선 + 흔들림',particleProfile:'보라 반짝이 꼬리',impactProfile:'작은 별빛',hitStop:25,cameraProfile:'none',soundProfile:['cp.mage.spark','cp.mage.missile','cp.hit.light'],duration:[500,800]}),
 mage_fireball:V({motionProfile:'mage.palmFireThrow',movementProfile:'제자리',anticipationPose:'palmFire',attackPose:'throw',releasePose:'throw',recoveryPose:'idle',
  projectileProfile:'화염구(손바닥 위에서 커짐) 포물선',particleProfile:'불씨 꼬리·잔불',impactProfile:'fire.burst, 광역이면 폭풍 고리가 다른 대상에 번짐(실제 비율 피해)',hitStop:55,cameraProfile:'흔들림 5px',soundProfile:['cp.fire.ignite','cp.fire.throw','cp.fire.boom','cp.fire.crackle'],duration:[900,1300]}),
 mage_bigfire:V({motionProfile:'mage.bigFireCircle',movementProfile:'제자리',anticipationPose:'bigCharge',attackPose:'point',releasePose:'point',recoveryPose:'plant',
  projectileProfile:'1.5배 화염구, 느리고 무거운 비행',particleProfile:'집결 불꽃·불꽃 고리·잔불 상승',impactProfile:'큰 폭발 + 불기둥(fire.pillar) + 주황 섬광',hitStop:85,cameraProfile:'흔들림 8px',soundProfile:['cp.mage.circle','cp.charge','cp.fire.throw','cp.whoosh.l','cp.fire.boom','cp.hit.heavy','cp.fire.crackle'],magicCircle:'발밑 화염 마법진',duration:[1300,2000]}),
 mage_meteor:V({motionProfile:'mage.meteorCall',movementProfile:'제자리',anticipationPose:'skyCall',attackPose:'skyCall',releasePose:'skyCall',recoveryPose:'plant',
  projectileProfile:'하늘 마법진 → 대상마다 운석(실제 맞은 대상만)',particleProfile:'바위·연기·잔불',impactProfile:'대폭발 + 지면 충격파 + 화면 섬광',hitStop:120,cameraProfile:'하늘 붉게 → 흔들림 14px',soundProfile:['cp.cutin','cp.charge','cp.mage.circle','cp.meteor.fall','cp.meteor.impact','cp.hit.ult','cp.ult.finish'],cutin:'cp.cut.mage.ult',duration:[2000,3500]}),
 archer_shot:V({motionProfile:'archer.singleShot',movementProfile:'제자리 (시위 당길 때 몸이 살짝 뒤로)',anticipationPose:'nock→draw',attackPose:'release',releasePose:'release',recoveryPose:'idle',
  projectileProfile:'화살 1발, 활 위치에서 직선',particleProfile:'초록 줄기 꼬리',impactProfile:'꽂힘 + 작은 별빛',hitStop:25,cameraProfile:'none',soundProfile:['cp.bow.creak','cp.bow.twang','cp.arrow.fly','cp.arrow.thunk'],duration:[500,800]}),
 archer_triple:V({motionProfile:'archer.rapidVolley',movementProfile:'제자리, 한 발마다 시위 재장전',anticipationPose:'nock→draw',attackPose:'release/rapid 번갈아',releasePose:'release',recoveryPose:'idle',
  projectileProfile:'실제 발 수(1명 3발·2명 2+2·3명 1+1+1)만큼, 발마다 실제 대상',particleProfile:'줄기 꼬리',impactProfile:'발마다 꽂힘·숫자',hitStop:20,cameraProfile:'none',soundProfile:['cp.bow.creak','cp.bow.twang×N','cp.arrow.thunk×N'],duration:[900,1400]}),
 archer_rain:V({motionProfile:'archer.skyRain',movementProfile:'제자리, 하늘 조준',anticipationPose:'skyAim',attackPose:'skyAim',releasePose:'idle',recoveryPose:'idle',
  projectileProfile:'하늘로 빛 화살 → 갈라짐 → 실제 화살 수만큼 낙하 (빗나간 화살은 땅에 꽂힘)',particleProfile:'초록 줄기·흙먼지',impactProfile:'화살마다 꽂힘',hitStop:60,cameraProfile:'none',soundProfile:['cp.bow.creak','cp.bow.twang','cp.arrow.skyburst','cp.arrow.rain','cp.arrow.thunk×N'],duration:[1300,2000]}),
 archer_frozen:V({motionProfile:'archer.frozenMissile',movementProfile:'무릎 꿇고 조준 → 반동으로 뒤로 미끄러짐',anticipationPose:'iceCharge',attackPose:'recoil',releasePose:'recoil',recoveryPose:'idle',
  projectileProfile:'거대 얼음 화살 + 냉기 꼬리 + 집중선',particleProfile:'얼음 파편·서리',impactProfile:'ice.burst + 결빙 성공 시에만 얼음 결정(실제 status.applied)',hitStop:115,cameraProfile:'푸르게 → 흔들림 11px',soundProfile:['cp.cutin','cp.ice.form','cp.charge','cp.bow.twang','cp.whoosh.l','cp.ice.shatter','cp.hit.ult','cp.ice.freeze','cp.ult.finish'],cutin:'cp.cut.archer.ult',duration:[2000,3500]}),
 tao_ki:V({motionProfile:'tao.palmKi',movementProfile:'제자리, 손바닥 내밀며 반 걸음',anticipationPose:'gather',attackPose:'palm',releasePose:'palm',recoveryPose:'idle',
  projectileProfile:'장풍(ki.blast) — 내민 손 위치에서 발사',particleProfile:'청록 기운 꼬리',impactProfile:'파문 고리',hitStop:25,cameraProfile:'none',soundProfile:['cp.ki.gather','cp.ki.push','cp.hit.light'],duration:[500,800]}),
 tao_lotus:V({motionProfile:'tao.lotusPalm',movementProfile:'제자리',anticipationPose:'lotus',attackPose:'twinPalm',releasePose:'twinPalm',recoveryPose:'idle',
  projectileProfile:'연꽃이 손에서 피어 회전하며 날아감',particleProfile:'꽃잎',impactProfile:'대상에서 연꽃 개화 + 꽃잎 폭발',hitStop:50,cameraProfile:'none',soundProfile:['cp.lotus.bloom','cp.ki.push','cp.hit.normal'],duration:[900,1300]}),
 tao_dragon:V({motionProfile:'tao.talismanDragon',movementProfile:'제자리',anticipationPose:'talisman',attackPose:'throwTal',releasePose:'throwTal',recoveryPose:'idle',
  projectileProfile:'부적 투척 → 공중 점화 → 청룡이 물결치며 비행',particleProfile:'하늘색 기운·불씨',impactProfile:'봉인 문양(talisman.seal) + 고리',hitStop:80,cameraProfile:'흔들림 6px',soundProfile:['cp.charge','cp.talisman.flap','cp.talisman.ignite','cp.dragon.roar','cp.seal','cp.hit.heavy'],duration:[1300,2000]}),
 tao_taiji:V({motionProfile:'tao.taijiSeal',movementProfile:'제자리 태극 자세',anticipationPose:'taiji',attackPose:'dragon',releasePose:'dragon',recoveryPose:'finish',
  projectileProfile:'등 뒤 거대 태극 문양 → 대상에게 날아감',particleProfile:'흑백 기운 집결',impactProfile:'대상 발밑 봉인 진법 + 태극 확대 폭발 + 흑백 고리',hitStop:125,cameraProfile:'어둡게 → 흔들림 12px',soundProfile:['cp.cutin','cp.taiji.hum','cp.seal','cp.ki.push','cp.whoosh.l','cp.hit.ult','cp.ult.finish'],cutin:'cp.cut.tao.ult',duration:[2000,3500]})};
/* 초필살기: lab 시험 규칙(lab-jobs.js fx-super: 게이지 100, 효과 dmgPct 시험 자료). 시안 전투 엔진에는 없음 → 연출만 Studio 미리 보기 */
CP.SUPER_VISUALS=Object.fromEntries(['sword','mage','archer','tao'].map(c=>[`super_${c}`,{cls:c,status:'lab 시험 규칙 · 시안 엔진 미연결 (전투에서 누를 수 없음)',cutin:`cp.cut.${c}.super`,duration:[2600,3500],hitStop:140}]));
CP.MON_VISUALS={slime:{family:'slime',realAtk:'hop',motion:'몸 압축 → 점프 포물선 → 몸통 충돌(눌림) → 튕겨 복귀'},goblin:{family:'humanoid',realAtk:'lunge',motion:'몽둥이 들기 → 돌진 → 내려치기 궤적 → 복귀'},
 skeleton:{family:'skeleton',realAtk:'lunge',motion:'뼈 달그락 떨림 → 돌진 → 뼈 몽둥이 → 복귀'},golem:{family:'golem',realAtk:'slam',motion:'느린 준비(먼지) → 무거운 걸음 → 지면 강타 충격파·바위'},
 orc:{family:'humanoid',realAtk:'slam',motion:'도끼 들기 → 도약 → 내려찍기 궤적 → 복귀'},goblinKing:{family:'boss',realAtk:'slam',motion:'등장 포효 · 금빛 위협 → 돌진 → 거대 몽둥이 지면 강타(충격파 2겹)'}};
})(window);
