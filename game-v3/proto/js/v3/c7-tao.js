/* 도사 스킬·반응 사용자 시트대로 다시 그림 (사용자 12-18 03:47Z "원화 느낌을 그대로 살리면서 모션과 이펙트, 효과를 똑같이 그대로 그려줘", 검수중 · 시험판 전용). 도구: work/taosk/install_tsk.py
   몸 자세 = 공식 원화(c5 대기) 기준으로 시트 칸 자세를 새로 그림(공식 대기와 같은 몸 크기·발 위치). 이펙트 = 시트 칸에서 뽑은 별도 스프라이트.
   타임라인(acx-sk-tao.js)의 시점·피해 판정·명중 시점·효과음·대상은 그대로. 바뀌는 것은 그림과 이펙트, 이동 연출뿐.
   ?tk=0 또는 ?c7=0 이면 이전 연출. 새 그림은 무기 등급 기능의 원래 그림(_c6o)도 자기 자신으로 적어 둠(등급 교체 코드는 건드리지 않음). */
(function(g){if(/[?&](c7|tk)=0/.test(location.search))return;
const A={"cp.hero.tao.c7lt2": {"f": "../game/lab/art/c7/c7.tao.lt2.webp", "w": 803, "h": 803, "b": [0.3014, 0.3948, 0.6775, 0.9502], "rh": 0.5716, "c7": "lt2"}, "cp.hero.tao.c7lt3": {"f": "../game/lab/art/c7/c7.tao.lt3.webp", "w": 803, "h": 803, "b": [0.2702, 0.3948, 0.6812, 0.9489], "rh": 0.5716, "c7": "lt3"}, "cp.hero.tao.c7dr2": {"f": "../game/lab/art/c7/c7.tao.dr2.webp", "w": 803, "h": 803, "b": [0.3636, 0.3948, 0.8082, 0.9502], "rh": 0.5716, "c7": "dr2"}, "cp.hero.tao.c7dr3": {"f": "../game/lab/art/c7/c7.tao.dr3.webp", "w": 803, "h": 803, "b": [0.3039, 0.3935, 0.6787, 0.9489], "rh": 0.5716, "c7": "dr3"}, "cp.hero.tao.c7dr4": {"f": "../game/lab/art/c7/c7.tao.dr4.webp", "w": 803, "h": 803, "b": [0.2665, 0.3948, 0.7248, 0.9489], "rh": 0.5716, "c7": "dr4"}, "cp.hero.tao.c7dr5": {"f": "../game/lab/art/c7/c7.tao.dr5.webp", "w": 803, "h": 803, "b": [0.2765, 0.4471, 0.8032, 0.9502], "rh": 0.5716, "c7": "dr5"}, "cp.hero.tao.c7dr6": {"f": "../game/lab/art/c7/c7.tao.dr6.webp", "w": 803, "h": 803, "b": [0.0897, 0.3948, 0.6301, 0.9489], "rh": 0.5716, "c7": "dr6"}, "cp.hero.tao.c7dr8": {"f": "../game/lab/art/c7/c7.tao.dr8.webp", "w": 803, "h": 803, "b": [0.3014, 0.3948, 0.6824, 0.9489], "rh": 0.5716, "c7": "dr8"}, "cp.hero.tao.c7tj2": {"f": "../game/lab/art/c7/c7.tao.tj2.webp", "w": 803, "h": 803, "b": [0.3176, 0.3935, 0.7372, 0.9489], "rh": 0.5716, "c7": "tj2"}, "cp.hero.tao.c7tj3": {"f": "../game/lab/art/c7/c7.tao.tj3.webp", "w": 803, "h": 803, "b": [0.33, 0.3935, 0.7534, 0.9489], "rh": 0.5716, "c7": "tj3"}, "cp.hero.tao.c7tj5": {"f": "../game/lab/art/c7/c7.tao.tj5.webp", "w": 803, "h": 803, "b": [0.3039, 0.3948, 0.6824, 0.9489], "rh": 0.5716, "c7": "tj5"}, "cp.hero.tao.c7tj6": {"f": "../game/lab/art/c7/c7.tao.tj6.webp", "w": 803, "h": 803, "b": [0.3375, 0.391, 0.7597, 0.9489], "rh": 0.5716, "c7": "tj6"}, "cp.hero.tao.c7tj7": {"f": "../game/lab/art/c7/c7.tao.tj7.webp", "w": 803, "h": 803, "b": [0.2503, 0.3973, 0.7447, 0.9489], "rh": 0.5716, "c7": "tj7"}, "cp.hero.tao.c7lt4": {"f": "../game/lab/art/c7/c7.tao.lt4.webp", "w": 803, "h": 803, "b": [0.3039, 0.3935, 0.68, 0.9502], "rh": 0.5716, "c7": "lt4"}, "cp.hero.tao.c8win": {"f": "../game/lab/art/c7/c7.tao.win.webp", "w": 803, "h": 803, "b": [0.2391, 0.3674, 0.68, 0.9502], "rh": 0.5716, "c7": "win"}, "cp.hero.tao.c8faint": {"f": "../game/lab/art/c7/c7.tao.faint.webp", "w": 803, "h": 803, "b": [0.3898, 0.4309, 0.8207, 0.9502], "rh": 0.5716, "c7": "faint"}, "cp.hero.tao.c8ev2": {"f": "../game/lab/art/c7/c7.tao.ev2.webp", "w": 803, "h": 803, "b": [0.2727, 0.3948, 0.6999, 0.9489], "rh": 0.5716, "c7": "ev2"}, "cp.hero.tao.c8ev3": {"f": "../game/lab/art/c7/c7.tao.ev3.webp", "w": 803, "h": 803, "b": [0.3039, 0.3935, 0.6924, 0.9489], "rh": 0.5716, "c7": "ev3"}};const F={"cp.hero.tao.c7lt2": [0.4994, 0.9502], "cp.hero.tao.c7lt3": [0.4994, 0.9502], "cp.hero.tao.c7dr2": [0.4994, 0.9502], "cp.hero.tao.c7dr3": [0.4994, 0.9502], "cp.hero.tao.c7dr4": [0.4994, 0.9502], "cp.hero.tao.c7dr5": [0.4994, 0.9502], "cp.hero.tao.c7dr6": [0.4994, 0.9502], "cp.hero.tao.c7dr8": [0.4994, 0.9502], "cp.hero.tao.c7tj2": [0.4994, 0.9502], "cp.hero.tao.c7tj3": [0.4994, 0.9502], "cp.hero.tao.c7tj5": [0.4994, 0.9502], "cp.hero.tao.c7tj6": [0.4994, 0.9502], "cp.hero.tao.c7tj7": [0.4994, 0.9502], "cp.hero.tao.c7lt4": [0.4994, 0.9502], "cp.hero.tao.c8win": [0.4994, 0.9502], "cp.hero.tao.c8faint": [0.4994, 0.9502], "cp.hero.tao.c8ev2": [0.4994, 0.9502], "cp.hero.tao.c8ev3": [0.4994, 0.9502]};const O={"cp.hero.tao.c7lt2": [0.825, 0.436], "cp.hero.tao.c7lt3": [0.868, 0.44], "cp.hero.tao.c7dr2": [0.303, 0.684], "cp.hero.tao.c7dr3": [0.605, 0.426], "cp.hero.tao.c7dr4": [0.092, 0.142], "cp.hero.tao.c7dr5": [0.92, 0.443], "cp.hero.tao.c7dr6": [0.958, 0.419], "cp.hero.tao.c7dr8": [0.879, 0.542], "cp.hero.tao.c7tj2": [0.87, 0.579], "cp.hero.tao.c7tj3": [0.883, 0.595], "cp.hero.tao.c7tj5": [0.891, 0.518], "cp.hero.tao.c7tj6": [0.883, 0.456], "cp.hero.tao.c7tj7": [0.875, 0.345], "cp.hero.tao.c7lt4": [0.908, 0.449], "cp.hero.tao.c8win": [0.949, 0.528], "cp.hero.tao.c8faint": [0.745, 0.614], "cp.hero.tao.c8ev2": [0.907, 0.518], "cp.hero.tao.c8ev3": [0.873, 0.539]};const FX={"cp.fx.tsk.lotus.e02": {"f": "../../art/c7/c7.tsk.lotus.e02.webp", "wh": [660, 645], "an": [0.47, 0.541]}, "cp.fx.tsk.lotus.e03": {"f": "../../art/c7/c7.tsk.lotus.e03.webp", "wh": [369, 368], "an": [0.492, 0.495]}, "cp.fx.tsk.lotus.e04": {"f": "../../art/c7/c7.tsk.lotus.e04.webp", "wh": [747, 533], "an": [0.335, 0.964]}, "cp.fx.tsk.lotus.e05": {"f": "../../art/c7/c7.tsk.lotus.e05.webp", "wh": [745, 737], "an": [0.473, 0.494]}, "cp.fx.tsk.lotus.e06": {"f": "../../art/c7/c7.tsk.lotus.e06.webp", "wh": [814, 266], "an": [0.92, 0.537]}, "cp.fx.tsk.lotus.e07": {"f": "../../art/c7/c7.tsk.lotus.e07.webp", "wh": [855, 853], "an": [0.523, 0.88]}, "cp.fx.tsk.dragon.e03": {"f": "../../art/c7/c7.tsk.dragon.e03.webp", "wh": [579, 420], "an": [0.536, 0.622]}, "cp.fx.tsk.dragon.e04": {"f": "../../art/c7/c7.tsk.dragon.e04.webp", "wh": [761, 505], "an": [0.448, 0.479]}, "cp.fx.tsk.dragon.e05": {"f": "../../art/c7/c7.tsk.dragon.e05.webp", "wh": [948, 581], "an": [0.528, 0.426]}, "cp.fx.tsk.dragon.e06": {"f": "../../art/c7/c7.tsk.dragon.e06.webp", "wh": [858, 383], "an": [0.888, 0.359]}, "cp.fx.tsk.dragon.e07": {"f": "../../art/c7/c7.tsk.dragon.e07.webp", "wh": [949, 320], "an": [0.931, 0.513]}, "cp.fx.tsk.dragon.e08": {"f": "../../art/c7/c7.tsk.dragon.e08.webp", "wh": [674, 696], "an": [0.502, 0.504]}, "cp.fx.tsk.dragon.e09": {"f": "../../art/c7/c7.tsk.dragon.e09.webp", "wh": [829, 671], "an": [0.522, 0.87]}, "cp.fx.tsk.taiji.e02": {"f": "../../art/c7/c7.tsk.taiji.e02.webp", "wh": [858, 605], "an": [0.582, 0.544]}, "cp.fx.tsk.taiji.e03": {"f": "../../art/c7/c7.tsk.taiji.e03.webp", "wh": [854, 850], "an": [0.567, 0.623]}, "cp.fx.tsk.taiji.e04": {"f": "../../art/c7/c7.tsk.taiji.e04.webp", "wh": [936, 893], "an": [0.59, 0.47]}, "cp.fx.tsk.taiji.e05": {"f": "../../art/c7/c7.tsk.taiji.e05.webp", "wh": [755, 663], "an": [0.554, 0.574]}, "cp.fx.tsk.taiji.e07": {"f": "../../art/c7/c7.tsk.taiji.e07.webp", "wh": [981, 616], "an": [0.948, 0.491]}, "cp.fx.tsk.taiji.e08": {"f": "../../art/c7/c7.tsk.taiji.e08.webp", "wh": [986, 987], "an": [0.497, 0.495]}, "cp.fx.tsk.taiji.e09": {"f": "../../art/c7/c7.tsk.taiji.e09.webp", "wh": [985, 923], "an": [0.522, 0.8]}, "cp.fx.tsk.react.e02": {"f": "../../art/c7/c7.tsk.react.e02.webp", "wh": [419, 535], "an": [0.416, 0.601]}, "cp.fx.tsk.react.e04": {"f": "../../art/c7/c7.tsk.react.e04.webp", "wh": [911, 854], "an": [0.512, 0.375]}, "cp.fx.tsk.react.e06": {"f": "../../art/c7/c7.tsk.react.e06.webp", "wh": [688, 646], "an": [0.603, 0.348]}, "cp.fx.tsk.react.e07": {"f": "../../art/c7/c7.tsk.react.e07.webp", "wh": [690, 647], "an": [0.622, 0.357]}, "cp.fx.tsk.react.scare": {"f": "../../art/c7/c7.tsk.react.scare.webp", "wh": [539, 846], "an": [0.5, 0.985]}, "cp.cut.tao.tk": {"f": "../../art/c7/c7.cut.tao.ult.webp", "wh": [840, 960], "an": [0.5, 0.5]}, "cp.fx.tsk.taiji.e09a": {"f": "../../art/c7/c7.tsk.taiji.e09a.webp", "wh": [985, 490], "an": [0.52, 1.0]}, "cp.fx.tsk.taiji.e09b": {"f": "../../art/c7/c7.tsk.taiji.e09b.webp", "wh": [985, 473], "an": [0.52, 0.529]}};
g.V31_ART=Object.assign(g.V31_ART||{},A);g.CP_ART=g.CP_ART||{};
for(const k in A){g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},{f:A[k].f,b:A[k].b,rh:A[k].rh,o:O[k],face:'right',c7:A[k].c7,_c6o:A[k].f})}
for(const k in FX){g.CP_ART[k]=Object.assign({},g.CP_ART[k]||{},{f:FX[k].f})}
/* 2026-12-18 무기 등급: 새 자세 그림 이름(c7.tao.<자세>)마다 등급별 부채 색 판(work/taosk/fan: fan-roi.json 영역·build.py)을 등급 기능 목록에 더함. 연결 규칙 = 자세 그림 이름 + 등급. ?tkg=0 이면 안 더함(기본 부채 색) */
/* 2026-12-18 14:11 사용자 결정 "전용 자세·스킬은 일단 다 기본 무기로" → 기본은 연결 안 함(색 판 파일은 보관). ?tkg=1 일 때만 시험으로 더함 */
const GV={"c7.tao.lt2": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.lt2.webp", "rare": "../game/lab/art/c6/rare/c7.tao.lt2.webp", "epic": "../game/lab/art/c6/epic/c7.tao.lt2.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.lt2.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.lt2.webp"}, "c7.tao.lt3": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.lt3.webp", "rare": "../game/lab/art/c6/rare/c7.tao.lt3.webp", "epic": "../game/lab/art/c6/epic/c7.tao.lt3.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.lt3.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.lt3.webp"}, "c7.tao.lt4": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.lt4.webp", "rare": "../game/lab/art/c6/rare/c7.tao.lt4.webp", "epic": "../game/lab/art/c6/epic/c7.tao.lt4.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.lt4.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.lt4.webp"}, "c7.tao.dr2": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.dr2.webp", "rare": "../game/lab/art/c6/rare/c7.tao.dr2.webp", "epic": "../game/lab/art/c6/epic/c7.tao.dr2.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.dr2.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.dr2.webp"}, "c7.tao.dr3": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.dr3.webp", "rare": "../game/lab/art/c6/rare/c7.tao.dr3.webp", "epic": "../game/lab/art/c6/epic/c7.tao.dr3.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.dr3.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.dr3.webp"}, "c7.tao.dr4": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.dr4.webp", "rare": "../game/lab/art/c6/rare/c7.tao.dr4.webp", "epic": "../game/lab/art/c6/epic/c7.tao.dr4.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.dr4.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.dr4.webp"}, "c7.tao.dr5": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.dr5.webp", "rare": "../game/lab/art/c6/rare/c7.tao.dr5.webp", "epic": "../game/lab/art/c6/epic/c7.tao.dr5.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.dr5.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.dr5.webp"}, "c7.tao.dr6": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.dr6.webp", "rare": "../game/lab/art/c6/rare/c7.tao.dr6.webp", "epic": "../game/lab/art/c6/epic/c7.tao.dr6.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.dr6.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.dr6.webp"}, "c7.tao.dr8": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.dr8.webp", "rare": "../game/lab/art/c6/rare/c7.tao.dr8.webp", "epic": "../game/lab/art/c6/epic/c7.tao.dr8.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.dr8.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.dr8.webp"}, "c7.tao.tj2": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.tj2.webp", "rare": "../game/lab/art/c6/rare/c7.tao.tj2.webp", "epic": "../game/lab/art/c6/epic/c7.tao.tj2.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.tj2.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.tj2.webp"}, "c7.tao.tj3": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.tj3.webp", "rare": "../game/lab/art/c6/rare/c7.tao.tj3.webp", "epic": "../game/lab/art/c6/epic/c7.tao.tj3.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.tj3.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.tj3.webp"}, "c7.tao.tj5": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.tj5.webp", "rare": "../game/lab/art/c6/rare/c7.tao.tj5.webp", "epic": "../game/lab/art/c6/epic/c7.tao.tj5.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.tj5.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.tj5.webp"}, "c7.tao.tj6": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.tj6.webp", "rare": "../game/lab/art/c6/rare/c7.tao.tj6.webp", "epic": "../game/lab/art/c6/epic/c7.tao.tj6.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.tj6.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.tj6.webp"}, "c7.tao.tj7": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.tj7.webp", "rare": "../game/lab/art/c6/rare/c7.tao.tj7.webp", "epic": "../game/lab/art/c6/epic/c7.tao.tj7.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.tj7.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.tj7.webp"}, "c7.tao.win": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.win.webp", "rare": "../game/lab/art/c6/rare/c7.tao.win.webp", "epic": "../game/lab/art/c6/epic/c7.tao.win.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.win.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.win.webp"}, "c7.tao.faint": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.faint.webp", "rare": "../game/lab/art/c6/rare/c7.tao.faint.webp", "epic": "../game/lab/art/c6/epic/c7.tao.faint.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.faint.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.faint.webp"}, "c7.tao.ev2": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.ev2.webp", "rare": "../game/lab/art/c6/rare/c7.tao.ev2.webp", "epic": "../game/lab/art/c6/epic/c7.tao.ev2.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.ev2.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.ev2.webp"}, "c7.tao.ev3": {"uncommon": "../game/lab/art/c6/uncommon/c7.tao.ev3.webp", "rare": "../game/lab/art/c6/rare/c7.tao.ev3.webp", "epic": "../game/lab/art/c6/epic/c7.tao.ev3.webp", "legendary": "../game/lab/art/c6/legendary/c7.tao.ev3.webp", "mythic": "../game/lab/art/c6/mythic/c7.tao.ev3.webp"}};if(/[?&]tkg=1/.test(location.search)&&g.C6_GEAR&&g.C6_GEAR.F){for(const n in GV)g.C6_GEAR.F[n]=Object.assign({},g.C6_GEAR.F[n]||{},GV[n]);try{g.C6_GEAR.apply()}catch(e){}}
g.CP_FOOT=Object.assign(g.CP_FOOT||{},F);if(g.CP&&g.CP.FOOT)Object.assign(g.CP.FOOT,F);
const FACE={};for(const k in A)FACE[k]='right';if(g.CP_FACE)Object.assign(g.CP_FACE,FACE);if(g.CP&&g.CP.FACE)Object.assign(g.CP.FACE,FACE);
for(const k in A){if(g.ART_META&&g.ART_META[k])delete g.ART_META[k];if(g.V33B_BLADE)delete g.V33B_BLADE[k]}
const C7=g.C7;if(!C7||!C7.MAP||!C7.HOOK||!g.CP)return;const CP=g.CP;
const has=n=>!!g.CP_ART['cp.hero.tao.'+n];
const set=(H,n)=>{if(H&&H.pose&&has(n)){H.pose(n);(C7.log||[]).push([Math.round(CP.clock.t),'tao',n])}};
const ACXg=()=>g.ACX&&g.ACX.active?g.ACX:null;
const tex=k=>{const X=ACXg();return X&&X.artTex?X.artTex(k):null};
const log=t=>(C7.log||[]).push([Math.round(CP.clock.t),'fx',t]);
const preload=pre=>Object.keys(FX).forEach(k=>{if(k.startsWith('cp.fx.tsk.'+pre))tex(k)});
/* 그림 한 장: at()=기준점 위치(매 프레임, 손 따라가기 가능), w=너비 px, in/out ms, s0→1 커짐, rot=회전 속도 */
function spr(k,o){const X=ACXg();if(!X)return null;const t=tex(k);if(!t)return null;const s=new g.PIXI.Sprite(t);const an=o.an||FX[k].an||[.5,.5];s.anchor.set(an[0],an[1]);
 const sc=o.w/FX[k].wh[0];s.scale.set(sc);s.alpha=0;if(o.blend)s.blendMode=o.blend;if(o.flipY)s.scale.y=-sc;X.L[o.layer||'impact'].addChild(s);const fi=o.fin||100,fo=o.fout||200,ms=o.ms;
 const pos=()=>{const p=typeof o.at==='function'?o.at():o.at;if(p)s.position.set(p.x+(o.dx||0),p.y+(o.dy||0))};pos();
 const f=X.addFx({obj:s,ms,upd:()=>{const t=f.t;pos();s.alpha=(o.alpha||1)*Math.min(1,t/fi)*Math.min(1,Math.max(0,(ms-t)/fo));let m=1;
   if(o.s0!=null){const k2=Math.min(1,t/(o.sMs||fi));m=o.s0+(1-o.s0)*(1-Math.pow(1-k2,3))}if(o.pulse)m*=1+.04*Math.sin(t/70);let sxm=1,sym=1;if(o.sq){const k3=Math.min(1,t/o.sq);sxm=1-.45*k3;sym=1+.25*k3}s.scale.set(sc*m*sxm,sc*m*sym);if(o.rot)s.rotation=o.rot*t/1000},done:()=>{try{s.destroy()}catch(e){}}});
 s._fx=f;log(k.slice(10));return s}
/* 몬스터 앞 반투명 빛가루(몬스터를 가리지 않음) */
function front(X,q,cols){try{if(X.P&&X.P.burst)X.P.burst({x:q.c.x,y:q.foot.y-q.h*.45,n:12,texs:['ember'],colors:cols,sp:[60,200],life:[300,650],size:[4,9],alpha:.6})}catch(e){}}
/* 원래 이펙트 색 바꾸기(분홍 꽃잎 → 시트의 녹색) — 연꽃 손바닥 동안만 */
const PINK=0xff9ad5,GREEN=0x7fe08a,GREEN2=0xc8ffb0,GOLD=0xffd36b;let lotusOn=false,skipFb=null;
(function(){const X=g.ACX;if(!X||!X.P||X.P._tk)return;const P=X.P,b0=P.burst,c0=P.converge;X.P._tk=1;
 const fix=o=>{if(!lotusOn||!o)return o;o=Object.assign({},o);if(o.color===PINK)o.color=GREEN;if(o.colors)o.colors=o.colors.map(c=>c===PINK?GREEN:c===0xffd0e8?GREEN2:c);return o};
 P.burst=o=>b0.call(P,fix(o));if(c0)P.converge=o=>c0.call(P,fix(o));
 const fb0=X.fb;X.fb=(id,o)=>(skipFb&&skipFb.test(String(id)))?null:fb0.call(X,id,o);
 const K=X.K;if(K&&K.impact&&!K.impact._tk){const i0=K.impact;K.impact=(x,y,o)=>i0(x,y,fix(o));K.impact._tk=1}})();

/* ================= 주스킬: 연꽃 손바닥 (시트 8칸) =================
   01 대기 → 02 손을 펴며 녹색·금빛 기운이 손에 감김 → 03 손바닥 앞 작은 연꽃 → 04 몸을 돌리며 당김·발밑 녹색 기류 → 05 깊게 앉아 큰 연꽃
   → 06 연꽃이 녹색 꼬리를 끌며 날아감 → 07 적 자리에서 큰 연꽃이 피어나며 터짐 → 08 대기. 다가가지 않고 제자리에서 쏨(시트대로). */
C7.MAP.tao_lotus={ready:'c7lt2',seal:'c7lt4',push:'c5palm',idle:'c5ready'};  /* 05·06 = 사용자 확정 공식 손바닥 자세(c5palm) 그대로 */
let small=null;
C7.HOOK.tao_lotus={
 '미끄러지듯 접근':(T,f)=>{lotusOn=true;preload('lotus');const X=ACXg();const H=T.hero;let r;
  if(X){const K=X.K,m0=K.meleeTo,tw=CP.tween;K.meleeTo=()=>({dx:0,dy:0});try{r=f()}finally{K.meleeTo=m0}}else r=f();
  set(H,'c7lt2');if(X){const K=X.K,hh=K.G(H).h;spr('cp.fx.tsk.lotus.e02',{at:()=>K.handF(H),w:hh*.42,ms:420,fin:120,fout:160,s0:.6,sMs:200,layer:'frontP',blend:'normal',rot:2.5})}
  CP.wait(170).then(()=>{if(H.key!=='cp.hero.tao.c7lt2')return;set(H,'c7lt3');const X2=ACXg();if(X2){const K=X2.K,hh=K.G(H).h;
   small=spr('cp.fx.tsk.lotus.e03',{at:()=>{const p=K.handF(H);return {x:p.x+hh*.09,y:p.y}},w:hh*.2,ms:420,fin:90,fout:80,s0:.3,sMs:160,layer:'frontP',blend:'normal',pulse:1})}});return r},
 '수인':(T,f)=>{const r=f();const X=ACXg();const H=T.hero;if(X){const K=X.K,q=K.G(H);
   spr('cp.fx.tsk.lotus.e04',{at:()=>K.G(H).foot,dx:-q.h*.05,dy:q.h*.02,w:q.h*1.0,ms:380,fin:100,fout:160,layer:'backP',blend:'normal',alpha:.9})}return r},
 '연꽃 기운':(T,f)=>{T.phase('charge');const H=T.hero;set(H,'c5palm');const X=ACXg();if(!X)return f();const K=X.K,hh=K.G(H).h;T.sfx('acx.tao.qi');
  /* c5palm 의 기준점(o)은 손바닥보다 0.2h 아래(기공파 발사 높이) → 손바닥 높이로 올림 */
  const palm=()=>{const p=K.handF(H);return {x:p.x,y:p.y-hh*.2}};const big=spr('cp.fx.tsk.lotus.e05',{at:()=>{const p=palm();return {x:p.x+hh*.16,y:p.y}},w:hh*.55,ms:200,fin:80,fout:40,s0:.35,sMs:150,layer:'frontP',blend:'normal',pulse:1,rot:1.2});
  X.light&&X.light({x:palm().x+hh*.16,y:palm().y,r:hh*.45,color:GREEN,ms:260});
  /* 06 발사: 600ms(=420+180) 손바닥에서 연꽃이 날아가 700ms 에 도착(개화·명중 시점은 원래대로) */
  CP.wait(180).then(()=>{if(!H.acting)return;set(H,'c5palm');T.sfx('cp.ki.push');T.sfx('cp.whoosh.m');const X2=ACXg();if(!X2)return;const K2=X2.K,q=K2.G(T.primary),p=palm();const fx=FX['cp.fx.tsk.lotus.e06'];
   K2.proj({from:{x:p.x+hh*.12,y:p.y},to:{x:q.c.x,y:q.foot.y-q.h*.5},ms:100,ease:'lin',w:0,trailMs:40,head:c=>{const t=tex('cp.fx.tsk.lotus.e06');if(!t)return;const s=new g.PIXI.Sprite(t);s.anchor.set(fx.an[0],fx.an[1]);s.scale.set(hh*.85/fx.wh[0]);c.addChild(s)}});log('lotus.e06(날아감)')});
  return null},
 '손바닥 일격':(T,f)=>{T.phase('release');return null},
 '연꽃 개화':(T,f)=>{T.sfx('cp.lotus.bloom');const X=ACXg();if(!X)return;const K=X.K;for(const a of [T.primary]){const q=K.G(a);
   /* 12-18: 시트처럼 연꽃이 몬스터 뒤에서 피어남(backP), 앞은 반투명 빛가루 */
   spr('cp.fx.tsk.lotus.e07',{at:{x:q.c.x,y:q.foot.y+q.h*.04},w:Math.min(q.h*1.8,(X.W||1280)*.4),ms:680,fin:60,fout:300,s0:.25,sMs:200,layer:'backP',blend:'normal'});front(X,q,[GREEN2,GOLD]);X.light&&X.light({x:q.c.x,y:q.foot.y-q.h*.4,r:q.h,color:GREEN,ms:420})}},
 '물러남':(T,f)=>{set(T.hero,'c5ready');const r=f();CP.wait(400).then(()=>{lotusOn=false});return r}};
/* ================= 강화: 청룡부 (시트 10칸) =================
   01 대기 → 02 부채를 접어 들고 부적을 꺼냄 → 03 부적을 가슴 앞에 세움·청록 기운과 글자 → 04 부적을 머리 옆으로·청록 기류 → 05 깊게 디디며 던짐
   → 06 부적이 청록 꼬리를 끌며 날아감 → 07 부적이 청룡으로 변해 날아감 → 08 청룡이 적에게 부딪혀 금빛 섬광 → 09 적 아래 팔괘 진·솟는 청룡·빛기둥 → 10 대기 */
C7.MAP.tao_dragon={talisman:'c7dr2',flingTal:'c7dr5',idle:'c5ready'};
const AZ=0x58c8ff;let drPt=null,drFrom=null;
function noTex(re,fn){const X=ACXg();if(!X)return fn();const a0=X.artTex,K=X.K,t0=K.tex;X.artTex=k=>re.test(k)?null:a0.call(X,k);K.tex=k=>re.test(k)?null:t0.call(K,k);try{return fn()}finally{X.artTex=a0;K.tex=t0}}
/* 12-18: 명중 순간 흰 빛·고리를 줄여 몬스터가 효과 가운데 보이게(피해·시점 그대로) */
function soft(fn){const X=ACXg();if(!X)return fn();const li=X.light,ri=X.ring;if(li)X.light=o=>li.call(X,Object.assign({},o,{r:(o.r||0)*.5}));if(ri)X.ring=o=>ri.call(X,Object.assign({},o,{r:(o.r||0)*.7,w:(o.w||6)*.6}));try{return fn()}finally{X.light=li;X.ring=ri}}
function without(re,fn){const X=ACXg();if(!X)return fn();const K=X.K,fb=X.fb,img=K.img;const skip=n=>re.test(String(n));X.fb=(id,o)=>skip(id)?null:fb(id,o);K.img=(n,o)=>skip(n)?null:img(n,o);try{return fn()}finally{X.fb=fb;K.img=img}}
C7.HOOK.tao_dragon={
 '부적 꺼내기':(T,f)=>{preload('dragon');skipFb=/^qi\.vortex\.00$/;const r=noTex(/^cp\.prop\.talisman$/,f);set(T.hero,'c7dr2');return r},
 '주문(글자 빛남)':(T,f)=>{const r=without(/^tex\.talisman\.glyph/,f);const H=T.hero;set(H,'c7dr3');const X=ACXg();if(X){const K=X.K,hh=K.G(H).h;
   spr('cp.fx.tsk.dragon.e03',{at:()=>K.handF(H),w:hh*.75,ms:260,fin:90,fout:90,s0:.5,sMs:200,layer:'frontP',blend:'normal',pulse:1})}
  CP.wait(220).then(()=>{if(!H.acting)return;set(H,'c7dr4');const X2=ACXg();if(X2){const K=X2.K,q=K.G(H);
   spr('cp.fx.tsk.dragon.e04',{at:()=>{const p=K.handF(H);return {x:p.x-q.h*.12,y:p.y+q.h*.08}},w:q.h*.85,ms:260,fin:80,fout:120,s0:.6,sMs:160,layer:'frontP',blend:'normal'})}});return r},
 '부적 던지기':(T,f)=>{const r=f();const H=T.hero;set(H,'c7dr5');const X=ACXg();if(!X)return r;const K=X.K,q=K.G(H),tq=K.G(T.primary),p=K.handF(H);
  spr('cp.fx.tsk.dragon.e05',{at:()=>K.G(H).c,dx:q.h*.1,w:q.h*1.05,ms:300,fin:60,fout:160,layer:'backP',blend:'normal',alpha:.9});
  drFrom={x:p.x,y:p.y};drPt={x:(p.x+tq.c.x)/2,y:tq.foot.y-tq.h*.95};
  CP.wait(90).then(()=>set(H,'c7dr6'));
  /* 06 부적: 손끝에서 앞쪽 높이로 날아감(260ms, 원래 부적 경로와 같은 시간) */
  const st={k:0};spr('cp.fx.tsk.dragon.e06',{at:()=>({x:drFrom.x+(drPt.x-drFrom.x)*st.k,y:drFrom.y+(drPt.y-drFrom.y)*st.k-Math.sin(Math.PI*st.k)*q.h*.08}),w:q.h*.75,ms:300,fin:40,fout:60,layer:'proj',blend:'normal'});CP.tween(st,{k:1},260,'out');return r},
 '부적 점화·청룡 출현':(T,f)=>{const r=f();return r},
 /* 07 청룡: 부적 자리에서 적에게 물결치며 날아감(520ms, 명중 1460 그대로) */
 '청룡 돌진':(T,f)=>{const X=ACXg();if(!X||!drPt)return f();const K=X.K,tq=K.G(T.primary),S=K.G(T.hero).h;const to={x:tq.c.x-tq.w*.1,y:tq.foot.y-tq.h*.55};const fx=FX['cp.fx.tsk.dragon.e07'];const t=tex('cp.fx.tsk.dragon.e07');
  if(t){const s=new g.PIXI.Sprite(t);s.anchor.set(fx.an[0],fx.an[1]);s.blendMode='normal';const sc=S*1.25/fx.wh[0];s.scale.set(sc*.5);s.alpha=0;X.L.proj.addChild(s);
   const f2=X.addFx({obj:s,ms:560,upd:()=>{const k=Math.min(1,f2.t/520),e=k*k*(3-2*k);s.position.set(drPt.x+(to.x-drPt.x)*e,drPt.y+(to.y-drPt.y)*e+Math.sin(k*Math.PI*2)*S*.06*(1-k));s.scale.set(sc*(.5+.5*Math.min(1,f2.t/160)));
    s.alpha=Math.min(1,f2.t/80)*(f2.t>520?Math.max(0,1-(f2.t-520)/40):1)},done:()=>{try{s.destroy()}catch(e){}}});log('dragon.e07(청룡)')}
  CP.wait(520).then(()=>{spr('cp.fx.tsk.dragon.e08',{at:{x:tq.c.x,y:tq.foot.y-tq.h*.5},w:tq.h*1.3,ms:320,fin:30,fout:180,s0:.4,sMs:100,layer:'frontP',blend:'add'});set(T.hero,'c7dr8')});
  return CP.wait(520)},
 '잔류 기운':(T,f)=>{const r=f();const X=ACXg();if(X){const K=X.K;for(const a of [T.primary]){const q=K.G(a);
   /* 12-18 15:52 사용자: 몬스터를 가리지 않게 — 팔괘 진 한가운데 몬스터, 청룡·빛기둥은 몬스터 뒤(backP), 높이 몬스터의 약 2.8배(화면 너비 60% 넘지 않게), 앞쪽은 반투명 빛가루만 */
   const W9=Math.min(q.h*2.8*829/671,(X.W||1280)*.6);spr('cp.fx.tsk.dragon.e09',{at:{x:q.c.x,y:q.foot.y},an:[.52,.79],w:W9,ms:1000,fin:120,fout:380,s0:.6,sMs:240,layer:'backP',blend:'normal'});front(X,q,[0x7ff3ff,0xffe08a])}}return r},
 '복귀':(T,f)=>{const r=f();set(T.hero,'c5ready');skipFb=null;return r}};

/* ================= 필살기: 태극권 (시트 10칸) =================
   01 대기 → 02 깊게 앉으며 발밑 보라·금빛 기류 원 → 03 부채를 머리 위로·기류가 몸을 감음 → 04 몸 뒤로 거대한 태극 → 05 앞쪽에 태극 구슬
   → 06 손을 밀어 발사 준비 → 07 태극이 꼬리를 끌며 날아감 → 08 적에 부딪혀 섬광 → 09 적 위 거대 태극·발밑 팔괘 진·빛기둥·바위 파편 → 10 대기(금빛 잔광) */
/* 필살기 컷인: 다른 사람처럼 보이던 그림 → 공식 원화 인물(조정 메모 03:47Z 허용 범위) */
if(g.CP_ART['cp.cut.tao.tk']&&CP.cutin&&!CP.cutin._tk){const cut0=CP.cutin;CP.cutin=function(T,o){if(o&&o.img==='cp.cut.tao.ult')o=Object.assign({},o,{img:'cp.cut.tao.tk'});return cut0.call(this,T,o)};CP.cutin._tk=1}
C7.MAP.tao_taiji={seal:'c7tj2',gather:'c7tj2',circle1:'c7tj3',circle2:'c7tj3',push:'c7tj6',idle:'c5ready'};
C7.HOOK.tao_taiji={
 '컷인':(T,f)=>{preload('taiji');return f()},  /* 컷인 그림은 아래 CP.cutin 감싸기에서 공식 원화 인물(c7.cut.tao.ult)로 */
 '수인 1':(T,f)=>{const r=f();const H=T.hero;set(H,'c7tj2');const X=ACXg();if(X){const K=X.K,q=K.G(H);
   spr('cp.fx.tsk.taiji.e02',{at:()=>K.G(H).foot,dy:q.h*.02,w:q.h*1.35,ms:620,fin:140,fout:200,s0:.5,sMs:260,layer:'ground',blend:'normal',pulse:1})}return r},
 '수인 2':(T,f)=>{const r=f();set(T.hero,'c7tj2');return r},
 '원 그리기(음)':(T,f)=>{const r=without(/./,f);const H=T.hero;set(H,'c7tj3');const X=ACXg();if(X){const K=X.K,q=K.G(H);
   spr('cp.fx.tsk.taiji.e03',{at:()=>K.G(H).c,dy:-q.h*.05,w:q.h*1.5,ms:420,fin:120,fout:220,s0:.7,sMs:240,layer:'frontP',blend:'normal',alpha:.85})}return r},  /* 12-18: 04 뒤 태극이 커질 때 앞 기류가 도사를 덮지 않게 짧게 */
 '땅 위 태극 진법':(T,f)=>{T.sfx('acx.tao.array');const X=ACXg();if(X){const K=X.K,H=T.hero,q=K.G(H);
   spr('cp.fx.tsk.taiji.e04',{at:()=>K.G(H).c,dy:-q.h*.12,w:q.h*1.9,ms:820,fin:200,fout:240,s0:.4,sMs:300,layer:'backP',blend:'normal',rot:.35,alpha:.95})}return null},
 '원 그리기(양)':(T,f)=>{set(T.hero,'c7tj3');const X=ACXg();X&&X.ambient&&X.ambient(0x9ab6ff,.3,400);return null},
 '기운 소용돌이(대상 아래로)':(T,f)=>{T.sfx('acx.tao.qi');return null},
 '진법이 대상 발밑으로':(T,f)=>{T.sfx('acx.tao.bell');const H=T.hero;set(H,'c7tj5');const X=ACXg();if(X){const K=X.K,q=K.G(H),tq=K.G(T.primary);X.focus&&X.focus((q.c.x+tq.c.x)/2,tq.c.y,1.08,300,'io');
   spr('cp.fx.tsk.taiji.e05',{at:()=>{const p=K.handF(H);return {x:p.x+q.h*.06,y:p.y}},w:q.h*.6,ms:300,fin:120,fout:60,s0:.3,sMs:240,layer:'frontP',blend:'normal',rot:3})}
  /* 06 밀기 준비(1860) → 07 태극 구슬 발사(1900~2080), 폭발·명중 2100 그대로 */
  CP.wait(300).then(()=>{if(!H.acting)return;set(H,'c7tj6');const X2=ACXg();if(!X2)return;const K=X2.K,q=K.G(H),hh=q.h;
   /* 12-18 사용자 "기를 모은 게 손 앞으로": 손바닥 바로 앞(손 밖)에 크게 */
   spr('cp.fx.tsk.taiji.e05',{at:()=>{const p=K.handF(H);return {x:p.x+hh*.36,y:p.y-hh*.02}},w:hh*.72,ms:160,fin:40,fout:30,s0:.6,sMs:120,layer:'frontP',blend:'normal',rot:5});
   CP.wait(140).then(()=>{const tq=K.G(T.primary),p=K.handF(H);const fx=FX['cp.fx.tsk.taiji.e07'];set(H,'c7tj7');T.sfx('cp.whoosh.m');
    K.proj({from:{x:p.x+hh*1.0,y:p.y},to:{x:tq.c.x-tq.w*.25,y:tq.foot.y-tq.h*.5},ms:95,ease:'in',w:0,trailMs:30,head:c=>{const t=tex('cp.fx.tsk.taiji.e07');if(!t)return;const s=new g.PIXI.Sprite(t);s.anchor.set(fx.an[0],fx.an[1]);s.scale.set(hh*1.15/fx.wh[0]);c.addChild(s)}});log('taiji.e07(날아감)')})});
  return null},
 '두 손 밀기':(T,f)=>{T.phase('release');T.sfx('cp.ki.push');const X=ACXg();X&&X.punch&&X.punch(.8,0,0);return null},
 '태극 폭발':(T,f)=>{const ph=T.phase;T.phase=function(p){if(p==='impact')return;return ph&&ph.apply(this,arguments)};let r;try{r=soft(()=>without(/^ult\.tao\.0[89]$/,f))}finally{T.phase=ph}  /* 12-18 사용자: 피격은 09 마크가 올라올 때(아래 TJ_HIT) — 여기서는 충돌 연출만 */
  const X=ACXg();if(X){const K=X.K;for(const a of K.tgts(T)){const q=K.G(a);
   /* 12-18 사용자 "피격할 때 날아간 피사체가 사라짐": 날아온 태극이 몬스터 앞에서 찌그러지며 박히고(반투명, 몬스터가 비침) 빛·파편이 터짐 */
   if(a===T.primary)spr('cp.fx.tsk.taiji.e07',{at:{x:q.c.x-q.w*.25,y:q.foot.y-q.h*.5},w:q.h*1.15,ms:300,fin:1,fout:170,sq:120,layer:'frontP',blend:'normal',alpha:.8});
   spr('cp.fx.tsk.taiji.e08',{at:{x:q.c.x-q.w*.3,y:q.foot.y-q.h*.5},w:q.h*1.05,ms:300,fin:30,fout:180,s0:.4,sMs:110,layer:'frontP',blend:'add',alpha:.75});front(X,q,[0xffe08a,0xc9d4ff]);
   /* 12-18: 몬스터를 가리지 않게 — 진 한가운데 몬스터, 태극·진·연기는 몬스터 뒤(backP), 앞은 반투명 빛가루 */
   CP.wait(120).then(()=>{const W9=Math.min(q.h*2.6,(X.W||1280)*.55);spr('cp.fx.tsk.taiji.e09b',{at:{x:q.c.x,y:q.foot.y},w:W9,ms:1000,fin:140,fout:420,s0:.6,sMs:260,layer:'ground',blend:'normal'});
   const t9=CP.clock.t;spr('cp.fx.tsk.taiji.e09a',{at:()=>({x:q.c.x,y:q.foot.y-q.h*.62+q.h*.35*Math.pow(Math.max(0,1-(CP.clock.t-t9)/320),2)}),w:W9*.92,ms:1000,fin:180,fout:420,s0:.7,sMs:300,layer:'backP',blend:'normal',alpha:.9});front(X,q,[0xffe08a,0xffffff])})}}
  return r},
 '기 거두기':(T,f)=>{const r=f();set(T.hero,'c5ready');return r},
 '대기':(T,f)=>{const r=f();set(T.hero,'c5ready');return r}};

/* 12-18 16:59 사용자 "마크가 올라올 때 피격 판정, 몬스터 피격이 조금 빠름": 태극 명중(피해 숫자·움찔·체력바·피격음) 2100 → TJ_HIT.
   피해·명중·대상은 엔진 결과 그대로, 보여 주는 시점만. 09 진·마크는 2220에 나타나 320ms 동안 아래에서 올라옴. 쓰러짐은 피격 뒤. */
const TJ_HIT=2420;
(function(){const S=g.ACX&&g.ACX.SKILLS,d=S&&S.tao_taiji;if(!d||d._tjh)return;d._tjh=1;const b0=d.build;
 d.build=function(T,tl){const t3=Object.create(tl);t3.hit=(ms,hits,o,label)=>tl.hit(label==='태극 명중'?TJ_HIT:ms,hits,o,label);return b0.call(this,T,t3)}})();
/* ================= 승리 · 패배 · 회피(허수아비 대역술) — 사용자 12-18 03:51Z 시트 =================
   승리·패배 = c8 승리·쓰러짐 그림 자리에 새 그림(몸 동작 코드는 c8 그대로).
   회피: 몬스터 공격마다 01 대기 → 02 맞는 순간(노란 섬광) → 03 움츠림 → 01, 모든 몬스터 공격이 끝난 뒤(battle.js 연결점 C8.afterMon) 04 연기 펑 → 05 허수아비 → 06 연기 흩어짐 → 07 빈 자리 → 08 제자리에 다시 나타나 대기.
   회피 판정·피해·'회피!' 표시는 그대로(한 턴의 방어 판정은 모든 몬스터 공격에 같은 단계가 적용됨). ?tkr=0 이면 이 부분만 끔. */
if(!/[?&]tkr=0/.test(location.search)&&g.C8){const C8=g.C8;
 if(has('c8win'))g.CP_ART['cp.hero.tao.win']=Object.assign({},g.CP_ART['cp.hero.tao.c8win'],{c8:'win'});
 if(has('c8faint'))g.CP_ART['cp.hero.tao.faint']=Object.assign({},g.CP_ART['cp.hero.tao.c8faint'],{c8:'faint'});
 for(const n of ['win','faint']){const k='cp.hero.tao.'+n,s='cp.hero.tao.c8'+n;if(g.V31_ART[s])g.V31_ART[k]=g.V31_ART[s];if(F[s])g.CP_FOOT[k]=F[s];if(g.CP&&g.CP.FOOT&&F[s])g.CP.FOOT[k]=F[s];if(g.CP_FACE)g.CP_FACE[k]='right';if(g.CP&&g.CP.FACE)g.CP.FACE[k]='right'}
 const hh0=C8.heroHit;let evN=0;
 C8.heroHit=(a,tier,o,fx)=>{if(!(tier==='evade'&&a&&a.cls==='tao'&&has('c8ev2')))return hh0(a,tier,o,fx);
  a.acting=true;evN++;const G0=CP.geo(a);try{fx.evade&&fx.evade(G0)}catch(e){}a.pose('c8ev2');
  spr('cp.fx.tsk.react.e02',{at:{x:G0.c.x+G0.w*.32,y:G0.c.y-G0.h*.05},w:G0.h*.42,ms:260,fin:20,fout:140,s0:.4,sMs:80,layer:'frontP',blend:'add'});
  C8.pending=CP.tween(a,{x:(a.x||0)-G0.w*.04},70,'out').then(()=>CP.wait(110)).then(()=>{a.pose('c8ev3');return CP.tween(a,{x:(a.x||0)-G0.w*.03},90,'out')}).then(()=>CP.wait(150)).then(()=>{a.pose('c5ready');return CP.tween(a,{x:0},160,'io')});
  (C8.log||[]).push({t:'taoEvadeHit',n:evN,at:Math.round(performance.now())});return 'evade'};
 const am0=C8.afterMon;
 C8.afterMon=async(a,mres)=>{if(am0)await am0(a,mres);if(!(a&&a.cls==='tao'&&mres&&mres.tier==='evade'&&evN>0&&has('c8ev2')))return;evN=0;
  const G0=CP.geo(a);const at={x:G0.foot.x,y:G0.foot.y};const H=G0.h;(C8.log||[]).push({t:'taoEvadeSub',at:Math.round(performance.now())});
  spr('cp.fx.tsk.react.e04',{at:{x:at.x,y:at.y-H*.45},w:H*1.25,ms:520,fin:40,fout:260,s0:.5,sMs:140,layer:'frontP',blend:'normal'});
  await CP.wait(90);a.alpha=0;
  const sc=spr('cp.fx.tsk.react.scare',{at:{x:at.x,y:at.y},w:H*.72,ms:760,fin:160,fout:160,layer:'frontP',blend:'normal'});
  await CP.wait(430);spr('cp.fx.tsk.react.e06',{at:{x:at.x,y:at.y-H*.42},w:H*1.15,ms:460,fin:60,fout:260,layer:'frontP',blend:'normal'});
  await CP.wait(330);spr('cp.fx.tsk.react.e07',{at:{x:at.x,y:at.y-H*.3},w:H*.8,ms:420,fin:60,fout:260,layer:'frontP',blend:'normal',alpha:.8});
  await CP.wait(220);a.pose('c5ready');a.x=0;await CP.tween(a,{alpha:1},180,'out');a.alpha=1};
}

g.C7_TAO={A,O,FX};})(self);
