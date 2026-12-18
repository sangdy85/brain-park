/* 수학 몬스터 RPG 세계 데이터: 2~10지역 (11~100단계)
   - 몬스터 표(이름·기본 그림 base·색·장식 acc·반격 방식)만 사람이 정하고, 체력·공격력·보상은 아래 공식으로 정한다.
   - 그림은 임시 리소스: base 그림에 색과 장식을 입혀 그린다. look 이름으로 에셋(mon.<look>)을 넣으면 그 그림으로 바뀐다.
   - 체력 범위의 모든 수를 그 단계에서 쓸 수 있는 공격 숫자로 만들 수 있는지는 index.html의 slotPlan과 tests/rpg.test.js가 검사한다. */
(function(){
// 공격 단위가 열리는 단계: 십의 자리(10~90)는 11단계, 백의 자리(100~900)는 31단계, 천의 자리(1000~9000)는 71단계부터
const UNIT_OPEN={10:11,100:31,1000:71};
// 지역: 이름, 단계, 배경 테마, 소개, 보스 첫 처치 보상(장비 key, 물약), 상점에서 열리는 등급
const REGIONS=[
 {n:'초보자의 숲',from:1,to:10,theme:'forest',intro:'숲속 몬스터들이 장난을 치고 있어요.'},
 {n:'잊혀진 공동묘지',from:11,to:20,theme:'graveyard',intro:'달빛 아래 유령과 해골이 돌아다녀요. 이제 십의 자리 공격(10~90)을 쓸 수 있어요!',
  reward:{items:['neck:3'],pot:{full:1,def:2},coins:150}},
 {n:'바위산 협곡',from:21,to:30,theme:'canyon',intro:'단단한 바위 몬스터들이 길을 막고 있어요.',reward:{items:['boots:3'],pot:{full:1,l:2},coins:200}},
 {n:'신비의 사막',from:31,to:40,theme:'desert',intro:'뜨거운 모래 속 수수께끼의 사막. 백의 자리 공격(100~900)이 열려요!',reward:{items:['helm:4'],pot:{full:2},coins:300}},
 {n:'얼어붙은 왕국',from:41,to:50,theme:'ice',intro:'모든 것이 꽁꽁 언 왕국이에요.',reward:{items:['gloves:4'],pot:{full:2,def:2},coins:400}},
 {n:'불타는 화산',from:51,to:60,theme:'volcano',intro:'용암이 부글부글 끓는 화산이에요.',reward:{items:['ring:4'],pot:{full:2,l:3},coins:500}},
 {n:'심해의 왕국',from:61,to:70,theme:'sea',intro:'깊은 바닷속, 거품 사이로 몬스터가 헤엄쳐요.',reward:{items:['neck:5'],pot:{full:3},coins:650}},
 {n:'천공의 섬',from:71,to:80,theme:'sky',intro:'구름 위에 떠 있는 섬. 천의 자리 공격(1000~9000)이 열려요!',reward:{items:['boots:5'],pot:{full:3,def:3},coins:800}},
 {n:'마왕의 영역',from:81,to:90,theme:'demon',intro:'어둠의 마왕이 사는 곳이에요. 용기를 내요!',reward:{items:['shield:5','helm:5'],pot:{full:3},coins:1000}},
 {n:'드래곤의 성역',from:91,to:100,theme:'dragon',intro:'전설의 용들이 지키는 마지막 성역이에요.',reward:{items:['ring:5','gloves:5'],pot:{full:5},coins:2000}}];
// [이름, base, look(에셋 이름), 색, 장식, 반격, 설명]
const T={
 graveyard:[['꼬마 유령','ghost','ghostKid','#eef2ff',[],'lunge','장난치기 좋아하는 꼬마 유령'],['해골 병사','skeleton','skeletonSoldier','#f2ead8',[],'lunge','뼈다귀 몽둥이를 휘둘러요'],['박쥐 떼 대장','bat','batCaptain','#7a5a9a',[],'sting','밤하늘을 휙휙 날아요'],
  ['묘지 슬라임','slime','graveSlime','#8fd0b0',['glow'],'hop','달빛을 받아 은은하게 빛나요'],['좀비 고블린','goblin','zombieGoblin','#9db88a',['bandage'],'lunge','붕대를 감고 비틀비틀 걸어요'],['호박 버섯','mushroom','pumpkinShroom','#ff9a3c',['glow'],'spore','호박처럼 생긴 버섯 몬스터'],
  ['유령 늑대','wolf','ghostWolf','#b8c4e8',['glow'],'lunge','안개 속에서 나타나요'],['무덤지기 오크','orc','graveOrc','#6f7f6a',['helmet'],'slam','삽 대신 도끼를 들었어요'],['해골 마법사','skeleton','skeletonMage','#d8cff0',['hat'],'spore','보라색 마법 가루를 뿌려요'],
  ['리치 왕','skeleton','lichKing','#b49bff',['crown','glow'],'slam','공동묘지의 주인. 왕관이 보랏빛으로 빛나요']],
 canyon:[['돌멩이 슬라임','slime','pebbleSlime','#a89f91',[],'hop','작은 돌멩이를 품은 슬라임'],['바위 골렘','golem','rockGolem','#9b8b7a',[],'slam','바위로 만든 몸이 아주 단단해요'],['협곡 독수리','bird','canyonEagle','#b0763c',[],'sting','하늘에서 내리꽂아요'],
  ['뿔 산양','boar','hornGoat','#d9c7a6',['horns'],'charge','휘어진 뿔로 들이받아요'],['동굴 박쥐','bat','caveBat','#5a4a3a',[],'sting','어두운 동굴에서 날아와요'],['바위 뱀','serpent','rockSnake','#8a7a5a',['spikes'],'lunge','바위 틈에 숨어 있어요'],
  ['철갑 멧돼지','boar','ironBoar','#7a6a5a',['spikes','helmet'],'charge','쇠 갑옷을 두르고 돌진해요'],['수정 골렘','golem','crystalGolem','#8fd3ff',['gem'],'slam','몸속 수정이 반짝여요'],['산적 홉고블린','hobgoblin','banditHob','#c9824a',['helmet'],'lunge','협곡 길을 막는 산적'],
  ['대지의 거인','golem','earthGiant','#8a6a4a',['crown','spikes'],'slam','협곡을 지키는 거대한 바위 거인']],
 desert:[['모래 슬라임','slime','sandSlime','#f0d37a',[],'hop','모래알이 반짝이는 슬라임'],['선인장 정령','treant','cactusSpirit','#6cbf5a',['spikes'],'roots','가시 뿌리로 찔러요'],['모래 뱀','serpent','sandSnake','#e0b060',[],'lunge','모래 속에서 쓱 나와요'],
  ['사막 말벌','bee','desertWasp','#e8a33c',[],'sting','뜨거운 바람을 타고 날아요'],['미라 병사','skeleton','mummy','#e9dfc2',['bandage'],'lunge','붕대를 칭칭 감았어요'],['신기루 유령','ghost','mirage','#ffd9a0',['glow'],'lunge','보였다 안 보였다 해요'],
  ['모래 늑대','wolf','sandWolf','#d8b27a',[],'lunge','모래 언덕을 빠르게 달려요'],['사막 독수리','bird','desertHawk','#a0703c',[],'sting','태양을 등지고 날아와요'],['모래 골렘','golem','sandGolem','#d9b36a',[],'slam','모래가 뭉쳐 생긴 골렘'],
  ['황금 파라오','knight','pharaoh','#ffcf4a',['crown','gem'],'slam','피라미드를 지키는 황금 파라오']],
 ice:[['눈송이 슬라임','slime','snowSlime','#bfe8ff',['ice'],'hop','차가운 눈송이 슬라임'],['얼음 펭귄 병사','bird','penguinGuard','#3a4a6a',['helmet'],'charge','배로 미끄러지며 들이받아요'],['눈 늑대','wolf','snowWolf','#e8f4ff',[],'lunge','눈보라 속을 달려요'],
  ['얼음 박쥐','bat','iceBat','#9fd8ff',['ice'],'sting','얼음 날개로 날아요'],['서리 정령','ghost','frostSpirit','#cfefff',['ice'],'spore','차가운 입김을 불어요'],['설인','orc','yeti','#f0f4ff',[],'slam','털이 북슬북슬한 눈의 거인'],
  ['얼음 골렘','golem','iceGolem','#8fd3ff',['ice'],'slam','얼음 덩어리 몸이에요'],['꼬마 매머드','boar','babyMammoth','#a07a5a',['horns','ice'],'charge','긴 엄니를 가진 꼬마 매머드'],['얼음 기사','knight','iceKnight','#9fc8ff',['ice'],'lunge','얼음 갑옷을 입은 기사'],
  ['얼음 여왕','ghost','iceQueen','#dff6ff',['crown','ice'],'slam','얼어붙은 왕국의 여왕. 눈보라를 일으켜요']],
 volcano:[['용암 슬라임','slime','lavaSlime','#ff7a2f',['flame'],'hop','뜨끈뜨끈한 용암 슬라임'],['불꽃 박쥐','bat','fireBat','#e5484d',['flame'],'sting','불꽃 날개로 날아요'],['화산 도마뱀','serpent','lavaLizard','#ff9a3c',[],'lunge','용암 위를 기어 다녀요'],
  ['불씨 정령','ghost','emberSpirit','#ffb347',['flame'],'spore','불씨를 뿌려요'],['마그마 골렘','golem','magmaGolem','#8a3a2a',['flame'],'slam','갈라진 틈으로 용암이 보여요'],['불꽃 늑대','wolf','fireWolf','#ff6b3b',['flame'],'lunge','꼬리에서 불꽃이 튀어요'],
  ['화염 버섯','mushroom','fireShroom','#ff5a2a',['flame'],'spore','뜨거운 포자를 뿜어요'],['아기 불사조','bird','babyPhoenix','#ffcf4a',['flame'],'sting','불꽃 깃털을 가진 아기 새'],['용암 오크','orc','lavaOrc','#b3452a',['helmet'],'slam','용암 망치를 내려쳐요'],
  ['화염 드레이크','dragon','fireDrake','#e5484d',['flame','horns'],'slam','화산의 군주. 불꽃 숨결을 뿜어요']],
 sea:[['물방울 슬라임','slime','bubbleSlime','#6fd0ff',['bubble'],'hop','통통 튀는 물방울'],['가시 복어','fish','pufferfish','#ffd36a',['spikes'],'charge','화나면 빵빵하게 부풀어요'],['분홍 해파리','ghost','jellyfish','#ff9ad8',['bubble'],'sting','찌릿찌릿 촉수를 가졌어요'],
  ['꼬마 상어','fish','babyShark','#6a8aa8',[],'charge','이빨이 뾰족한 꼬마 상어'],['바다뱀','serpent','seaSerpent','#3aa8a0',['bubble'],'lunge','물결처럼 헤엄쳐요'],['등불 아귀','fish','anglerfish','#4a4a7a',['glow'],'lunge','머리의 등불로 유혹해요'],
  ['산호 정령','treant','coralSpirit','#ff7a9a',['bubble'],'roots','산호 가지로 휘감아요'],['인어 기사','knight','merKnight','#3ab0c8',['bubble'],'lunge','삼지창을 든 바다의 기사'],['거북 골렘','golem','turtleGolem','#4a8a6a',['bubble'],'slam','등껍질이 바위처럼 단단해요'],
  ['크라켄','serpent','kraken','#8a3aa8',['crown','bubble'],'slam','심해의 왕. 커다란 촉수로 휘둘러요']],
 sky:[['구름 슬라임','slime','cloudSlime','#ffffff',['wings'],'hop','폭신폭신 구름 슬라임'],['바람 정령','ghost','windSpirit','#c8f0ff',['wings'],'sting','휘이잉 바람을 일으켜요'],['하늘 독수리','bird','skyEagle','#f0c070',[],'sting','구름 사이를 날아요'],
  ['번개 벌','bee','thunderBee','#ffe14a',['glow'],'sting','찌릿한 침을 쏘아요'],['날개 늑대','wolf','wingWolf','#e0e8ff',['wings'],'lunge','하늘을 달리는 늑대'],['천공 골렘','golem','skyGolem','#d0d8f0',['gem','wings'],'slam','하늘섬을 지키는 골렘'],
  ['그리핀','bird','griffin','#d9a03c',['horns'],'charge','독수리 머리와 사자 몸'],['하늘 기사','knight','skyKnight','#f0f0ff',['wings'],'lunge','날개 달린 하늘의 기사'],['폭풍 정령','ghost','stormSpirit','#8a9aff',['glow'],'spore','먹구름을 몰고 다녀요'],
  ['천둥새','bird','thunderbird','#ffcf4a',['crown','glow'],'slam','천공의 섬의 주인. 날갯짓에 번개가 쳐요']],
 demon:[['그림자 슬라임','slime','shadowSlime','#5a3a7a',['horns'],'hop','그림자처럼 스르륵'],['꼬마 임프','goblin','imp','#c83a4a',['horns','wings'],'lunge','작은 날개를 단 장난꾸러기'],['어둠 박쥐','bat','darkBat','#5a4a7a',['glow'],'sting','붉은 눈이 빛나요'],
  ['지옥 늑대','wolf','hellhound','#8a4a5a',['flame'],'lunge','불꽃 발자국을 남겨요'],['악마 기사','knight','demonKnight','#6a5a8a',['horns'],'lunge','검은 갑옷의 기사'],['그림자 유령','ghost','shade','#6a4a8a',['horns'],'spore','어둠 가루를 뿌려요'],
  ['마계 골렘','golem','demonGolem','#6a5a8a',['glow'],'slam','보랏빛 힘으로 움직여요'],['해골 용사','skeleton','skeletonHero','#c8b8e8',['helmet'],'lunge','투구를 쓴 해골 용사'],['마왕의 부관','orc','demonGeneral','#7a3a6a',['horns','helmet'],'slam','마왕을 지키는 장군'],
  ['마왕','knight','demonLord','#6a3a7a',['horns','crown','flame'],'slam','어둠의 마왕. 마지막 지역으로 가는 길을 막아요']],
 dragon:[['아기 용','dragon','babyDragon','#7cd36a',[],'hop','아직 날개가 작은 아기 용'],['수정 슬라임','slime','crystalSlime','#b0f0ff',['gem'],'hop','몸속에 수정이 박혀 있어요'],['용알 수호자','golem','eggGuardian','#d9b36a',['gem'],'slam','용의 알을 지키는 골렘'],
  ['와이번','bat','wyvern','#6a8a5a',['horns'],'sting','두 발 달린 작은 용'],['비늘 뱀','serpent','scaleSerpent','#3a8a6a',['horns'],'lunge','용의 비늘을 가진 뱀'],['용기사','knight','dragonKnight','#c8a040',['wings'],'lunge','용과 함께 싸우는 기사'],
  ['번개 드레이크','dragon','stormDrake','#5a7aff',['glow'],'charge','번개를 두른 드레이크'],['불꽃 드레이크','dragon','flameDrake','#ff6b3b',['flame'],'charge','불꽃을 두른 드레이크'],['고대 용','dragon','ancientDragon','#8a7a5a',['horns','spikes'],'slam','천 년을 산 지혜로운 용'],
  ['드래곤 왕','dragon','dragonKing','#ffcf4a',['crown','horns','gem'],'slam','모든 용의 왕. 마지막 보스예요']]};
const BOX={ghost:130,skeleton:150,golem:170,bat:130,serpent:140,fish:120,bird:140,dragon:190,knight:170,slime:75,goblin:90,mushroom:110,boar:90,wolf:95,bee:130,hobgoblin:130,treant:190,orc:170};
// 경험치: 뒤 단계일수록 더 많이 줘서, 보통 속도로 100단계에 가까워질 때 레벨 100(5차 전직)에 닿게 한다 (tools/sim-balance.js로 확인)
// 체력 범위: 최대 체력은 지역마다 정한 범위에서 단계마다 늘고, 범위 폭은 천천히 넓어진다 (추측 횟수가 너무 늘지 않도록)
const HI=[null,null,[80,200],[220,400],[450,1000],[1100,1800],[1900,2600],[2700,3500],[3600,5000],[5200,7000],[7200,9999]];
const monsters=[];
REGIONS.forEach((g,ri)=>{if(!ri)return;const list=T[g.theme];
 list.forEach((x,i)=>{const st=g.from+i,boss=i===9,[lo0,hi0]=HI[ri+1];
  let hi=Math.round(lo0+(hi0-lo0)*i/9);if(hi0<9999||!boss)hi=Math.round(hi/5)*5;
  const width=Math.min(hi-1,Math.round((40+(st-11)*8)/10)*10),lo=hi-width;
  monsters.push({st,n:x[0],base:x[1],look:x[2],col:x[3],acc:x[4],atkType:x[5],desc:x[6],boss:boss||undefined,hp:[lo,hi],
   atk:Math.round(5+st*1.15+(boss?5:0)),coin:Math.round(40+st*6+(boss?st*4:0)),exp:Math.round((30+st*5.5+(boss?st*3:0))*(1+(st-10)/45)),
   sz:x[1]==='dragon'?(boss?.95:i===0?.7:.85):boss?1.08:1,box:Math.round(BOX[x[1]]*(x[4].some(a=>['horns','crown','hat','flame','wings','ice','spikes'].includes(a))?(BOX[x[1]]<120?1.45:1.2):1)),region:ri})})});
window.BP_WORLD={REGIONS,monsters,UNIT_OPEN};
})();
