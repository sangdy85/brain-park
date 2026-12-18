/* 두뇌 RPG · 통합 개선 v2.0 — EP1 새 이야기·편성 마스터 (BP2.EP1V2)
   PHASE 05 메인 25챕터 (전투 70회·전투 상대 130: 일반·상급 113 + 보스 17 — 2026-12-16 초반 CH1~3 재설계로 71·132·115 에서 바뀜) — 2026-12-15 개정: CH21 '동맹의 징표'(선상 전투 4회·상대 10) 신설, 기존 CH21~24 → CH22~25 / PHASE 06 번외 6종 (전투 7회·20: 19 + 보스 조우 1) / PHASE 10 보상.
   - 몬스터는 원본 EP1 몬스터 v2(53종, 보스 17) 의 id 를 그대로 쓴다 (수치는 원본, 저장소에는 넣지 않음). 새 상대는 아르테온 병사 1종과 '이그나벨 (습격)' 1종.
   - 편성은 새로 짰다 (기존 69회·113 편성 재사용 안 함). verify() 가 모든 합계를 자동 검사한다.
   - 사람(아르테온 병사)은 '처치'가 아니라 '제압'으로 표시한다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const F=Object.freeze;
const VERSION='ep1v2-trial-2';   /* 2: 25챕터 (CH21 신설). 저장 이전은 lab-v2 migrate() */
const LAYOUT=25;
/* 지역별 짧은 코드 → 원본 id (일반 4·상급 2·보스) */
const R=(r,m)=>'EP1_R0'+r+'_M0'+m;
const CODE=F({
 // 새벽골 마을
 S:R(1,1),G:R(1,2),RT:R(1,3),W:R(1,4),GW:R(1,5),WW:R(1,6),GRIK:R(1,7),MORG:R(1,8),
 // 잿빛 숲
 O:R(2,1),GA:R(2,2),SP:R(2,3),TS:R(2,4),OB:R(2,5),TR:R(2,6),SNIG:R(2,7),BURA:R(2,8),GRAM:R(2,9),
 // 붉은 바위 협곡
 RS:R(3,1),SE:R(3,2),RG:R(3,3),SC:R(3,4),GG:R(3,5),CG:R(3,6),ROCK:R(3,7),CREV:R(3,8),KARD:R(3,9),
 // 용암 광산
 FS:R(4,1),LB:R(4,2),FL:R(4,3),FE:R(4,4),FM:R(4,5),LG:R(4,6),VOLK:R(4,7),PYRA:R(4,8),IGNA:R(4,9),
 // 검은 성채
 DS:R(5,1),BA:R(5,2),SS:R(5,3),DL:R(5,4),HK:R(5,5),DK:R(5,6),DRAV:R(5,7),NERG:R(5,8),BELK:R(5,9),
 // 화염산
 WY:R(6,1),LS:R(6,2),DR:R(6,3),VS:R(6,4),GWY:R(6,5),GFS:R(6,6),SKAR:R(6,7),AGRA:R(6,8),VARK:R(6,9),
 // 새 전투 상대
 AS:'EP1V2_ARTEON_S',IGR:'EP1V2_IGNABEL_RAID'});
const BOSS_CODES=F(['GRIK','MORG','SNIG','BURA','GRAM','ROCK','CREV','KARD','VOLK','PYRA','IGNA','DRAV','NERG','BELK','SKAR','AGRA','VARK']);
const isBossCode=c=>BOSS_CODES.includes(c)||c==='IGR';
/* 새 전투 상대 (원본 몬스터 표에 없는 시험 추가분) */
const NEW_MON=F([
 F({id:'EP1V2_ARTEON_S',name:'아르테온 병사',region:'잿빛 숲',rank:'일반',level:5,hp:30,attack:6,defense:3,xp:6,gold_min:7,gold_max:10,human:true,from:'시험 추가 (CH05 영토 분쟁)'}),
 F({id:'EP1V2_IGNABEL_RAID',name:'이그나벨 (습격)',region:'용암 광산',rank:'중간 보스',base:'EP1_R04_M09',hpMul:0.45,atkMul:0.45,xp:40,gold_min:40,gold_max:60,flees:true,from:'시험 추가 (Q03 왕국 습격, 승리 시 도주 — CH16 처치와 따로 집계)'})]);

const REGIONS=F(['새벽골 마을','잿빛 숲','붉은 바위 협곡','용암 광산','검은 성채','화염산']);
/* 메인 챕터. battles: 전투별 상대 코드. reward: 첫 완료 1회 */
const C=(ch,region,lv,title,battles,reward,story,src)=>F({ch,region,lv:F(lv),title,battles:F(battles.map(b=>F(b))),reward:F(reward),story:F(story),src:src===undefined?(ch<=20?ch:ch-1):src});
const CHAPTERS=F([
 /* 2026-12-16 초반 설계 변경 (사용자 확정, 사유: 너무 어려움). CH1 전투 2·상대 2·보스 없음·주스킬 / CH2 전투 3·일반 4·그릭톨·상의 / CH3 전투 4·일반 6·모르가트·강화 스킬.
    상대는 챕터 레벨 안의 새벽골 몬스터로 (Lv1 졸개·Lv2 정찰병·Lv3 돌격병·Lv4 파수꾼), 보스 레벨은 v3-syn-ep1.js 에서 챕터 끝 레벨+1 로. 왕국 자원 보상(목재·석재·골드)은 원래 자리 그대로. 이전 값: docs/CHANGELOG-early-balance-20261216.md */
 C(1,0,[1,1],'잿더미 속의 만남',[['S'],['S']],{txt:'주스킬 · 경험치 10',skill:'main',exp:10,res:{wood:40,stone:20},gold:30},
  ['몬스터에게 습격당한 새벽골 마을에 도착했어요.','무너진 집에서 살아남은 주민들을 구하고, 기본 공격과 보조 스킬을 배워요.']),
 C(2,0,[1,2],'고블린의 습격',[['S','G'],['G','S'],['GRIK']],{txt:'상의 · 경험치 20',item:{slot:'top',grade:'common'},exp:20,res:{wood:30}},
  ['고블린 무리가 다시 마을로 몰려와요.','마을 입구를 지키고 고블린 대장 그릭톨을 물리쳐요.']),
 C(3,0,[2,4],'숲에서 들려오는 울음소리',[['G','G'],['G','RT'],['RT','W'],['MORG']],{txt:'강화 스킬 · 경험치 60',skill:'power',exp:60,res:{stone:30}},
  ['숲 쪽에서 실종된 주민의 울음소리가 들려요.','늑대 떼를 지나 모르가트에게 붙잡힌 주민을 구해요.']),
 C(4,0,[4,5],'새로운 터전',[['W','GW'],['WW','W']],{txt:'건설 재료 · 경험치 31',flag:'ch4',exp:31,res:{wood:60,stone:40,ore:20}},   /* 2026-12-16 사용자 확정: 강화 스킬은 CH3 에서 받으므로 CH4 의 강화 스킬 보상 삭제 (이전: txt '강화 스킬', skill:'power'). 왕궁 조건 flag·건설 재료는 그대로 */
  ['남은 몬스터를 몰아내고 마을을 다시 세워요.','주민들이 나를 믿기 시작했어요. 이제 리더의 길 시험을 볼 수 있어요.']),
 C(5,1,[5,6],'아르테온 왕국의 서신',[['AS','AS']],{txt:'하의',item:{slot:'bottom',grade:'common'},relation:'dispute'},
  ['아르테온 왕국에서 서신이 왔어요. "허가 없이 마을을 세웠으니 세금을 내라!"','찾아온 아르테온 병사 두 명과 겨루어 제압한 뒤, 차분하게 협상을 시작해요. (사람은 쓰러뜨리지 않고 제압해요)']),
 C(6,1,[6,7],'숲속의 추적자',[['O','GA'],['SP','O'],['SNIG','GA','SP']],{txt:'필살기',skill:'ult'},
  ['돌아오지 않은 정찰대를 찾아 잿빛 숲으로 들어가요.','숨어서 쫓아오는 스니가르를 물리치고 정찰대를 구해요.']),
 C(7,1,[7,8],'오크의 제재소',[['O','GA'],['TS','SP'],['OB'],['BURA']],{txt:'독립권, 반지, 왕국 레벨업',item:{slot:'ring',grade:'rare'},flag:'ch7',relation:'independent',res:{wood:80}},
  ['아르테온 왕이 제안했어요. "오크에게 빼앗긴 제재소를 되찾으면 독립을 인정하겠소."','부라칸을 물리치고 제재소를 되찾아 독립권을 얻어요!']),
 C(8,1,[8,9],'잿빛 숲의 지배자',[['TR','TS'],['GRAM','OB','O']],{txt:'신발',item:{slot:'shoes',grade:'rare'},res:{stone:60}},
  ['잿빛 숲을 지배하는 첫 번째 군단장 그라모크를 찾아가요.','그라모크를 물리치면 시련의 숲이 열려요.']),
 C(9,2,[9,10],'아르테온 왕국의 전사',[['RS','SE'],['SC','RS'],['RG']],{txt:'왕국 레벨업',flag:'ch9',relation:'rival',res:{ore:30}},
  ['아르테온 왕국의 전사가 몬스터 토벌 경쟁을 제안해요.','나는 맡은 전투를 모두 해냈어요. 경쟁 대상이던 보스는 아르테온 전사가 먼저 쓰러뜨렸지만, 내 임무와 보상은 그대로예요. (그 보스는 내 처치 수에 들어가지 않아요)']),
 C(10,2,[10,11],'위험에 빠진 광부들',[['SE','RS'],['RG'],['ROCK','SC']],{txt:'광산 건설 해금',flag:'ch10',res:{ore:40}},
  ['무너진 갱도에 광부들이 갇혔어요.','록바룬을 물리치고 광부들을 구하면, 광부들이 왕국에 광산을 지어 줘요.']),
 C(11,2,[11,12],'무너진 협곡의 길',[['SC','SE'],['RG','RS'],['GG'],['CREV','SE']],{txt:'스킬 세트2 보조 스킬',skill:'sub2',res:{stone:80}},
  ['왕국으로 오는 자원 수송로가 무너졌어요.','길을 고치고 수송대를 지켜 크레바쉬를 물리쳐요.']),
 C(12,2,[12,13],'바위 군단의 수호자',[['CG'],['KARD','GG']],{txt:'영웅 무기',item:{slot:'weapon',grade:'epic'}},
  ['두 번째 군단장 카르두렉이 협곡을 막고 있어요.','카르두렉을 물리친 뒤, 왕국 쪽에서 불길한 연기가 올라요…']),
 C(13,3,[13,14],'불타는 광산',[['FS','LB'],['FL','FS'],['FE','LB']],{txt:'장갑',item:{slot:'gloves',grade:'rare'}},
  ['용암 광산에서 이상한 열기가 솟아요.','광산 안쪽을 조사해 원인을 찾아요.']),
 C(14,3,[14,15],'왕국에 울리는 경보',[['FL','FE'],['FM','LB'],['VOLK','FS']],{txt:'건설 재료',res:{wood:120,stone:120,ore:60}},
  ['볼케론이 왕국을 공격해 와요! 경보가 울려요.','병사들과 함께 성문을 지키고 볼케론을 물리쳐요.']),
 C(15,3,[15,16],'화염 속의 구조 작전',[['FS','FE'],['LG','FL'],['PYRA','FM','LB']],{txt:'전직 연계 보상',gold:200,hero:2},
  ['불길에 갇힌 광산 주민을 구해요.','Lv15 가 되면 전직 교관에게 가서 전직 시험을 볼 수 있어요.']),
 C(16,3,[16,17],'용암 군단장의 분노',[['LG'],['IGNA','FM']],{txt:'목걸이',item:{slot:'necklace',grade:'epic'}},
  ['지난 습격에서 도망친 이그나벨이 다시 나타났어요.','이번에는 끝까지 쫓아가 이그나벨을 물리쳐요.']),
 C(17,4,[17,18],'연합군의 결성',[['DS','BA'],['SS','DS'],['DL','BA']],{txt:'왕국 레벨업',flag:'ch17',relation:'ally'},
  ['군단장을 물리친 공을 인정받아 아르테온 왕국이 연합군에 함께하자고 해요.','CH09 에서 경쟁했던 아르테온 전사와 다시 만나 이제는 동료가 돼요.']),
 C(18,4,[18,19],'검은 성채 잠입',[['SS','DL'],['HK','DS'],['DRAV','BA']],{txt:'영웅 재료',hero:3},
  ['검은 성채에 몰래 들어가 붙잡힌 사람들을 구해요.','드라벤토를 물리치면 연합군 작전 회의가 열려요.']),
 C(19,4,[19,20],'성문을 열어라',[['DS','BA'],['DK'],['NERG','HK']],{txt:'무작위 방어구',item:{slot:'armor-random',grade:'epic'}},
  ['왕국 병력과 연합군이 함께 성문을 공격해요.','네르가딘을 물리치고 성문을 열어요.']),
 C(20,4,[20,21],'어둠의 지휘관',[['DK','SS'],['BELK','HK']],{txt:'무기',item:{slot:'weapon',grade:'epic'}},
  ['네 번째 군단장 벨카르딘과 맞서요.','벨카르딘을 물리치면 왕들의 회의가 열려요.']),
 /* 2026-12-15 신설 (제안값): 선상 전투 1·2·3·4마리. 상대는 검은 성채 몬스터(지역 검사 규칙). 끝나면 HP 전량 회복 뒤 EP2 보스 2턴 조우(처치·드롭 없는 연출, 따로 집계 — ep1-events.js) */
 C(21,4,[21,21],'동맹의 징표',[['SS'],['DS','BA'],['DS','BA','SS'],['DS','BA','DS','SS']],{txt:'동맹의 징표 (연출 보상, 수치 없음)',token:'alliance'},   /* 2026-12-15: 챕터 Lv21 에 맞춰 검은 성채 일반 몬스터 중 약한 순 M1~M3 만 (상급·보스 없음, 4마리 전투가 있어서) */
  ['연합의 징표를 동맹국에 전하러 배를 타고 출항해요.','안개 낀 바다에서 검은 성채의 추격대가 배에 올라타요. 갑판을 지켜 내요.'],null),
 C(22,5,[21,21],'왕들의 회의',[],{txt:'시험 성공 시 목걸이',exam:'T11'},
  ['여러 왕국의 지도자들이 모여 화염산 작전을 세워요.','회의 시험에 합격하면 목걸이를 받아요. 떨어져도 이야기는 계속돼요.']),
 C(23,5,[21,22],'화염산으로 향하는 길',[['WY','LS'],['DR'],['VS','WY'],['GWY'],['SKAR','LS']],{txt:'영웅 재료',hero:4},
  ['연합군이 화염산으로 출발해요.','길을 막는 스카르베인을 물리쳐요.']),
 C(24,5,[22,24],'용의 둥지',[['WY','LS'],['DR','VS'],['GFS','WY'],['GWY','DR'],['AGRA','VS']],{txt:'상위 제작 재료',hero:4,boss:2},
  ['화염룡의 마지막 수호자 아그라노크가 둥지를 지켜요.','아그라노크를 물리치면 화염룡에게 갈 수 있어요.']),
 C(25,5,[24,24],'화염룡 바르카이온',[['VARK']],{txt:'특별 보상, EP2 해금',item:{slot:'weapon',grade:'legendary'},flag:'ch25',boss:3},
  ['화염룡 바르카이온과의 마지막 결전!','바르카이온의 마지막 말… "마왕님이 깨어나실 것이다." EP2 로 이어져요.'])]);

/* 번외 콘텐츠. stages: 단계별 전투(각 1회). exam: 단계/퀘스트 시험. after/before: 열리는 시점 */
const SIDE=F([
 F({id:'Q01',title:'리더의 길',after:4,battles:F([]),exam:'T01',reward:F({txt:'모자 · 지도자 인정',item:{slot:'hat',grade:'common'}}),
  story:F(['주민들이 나를 마을의 수장으로 뽑으려 해요.','식량 나누기와 상황 판단 문제를 풀어 수장의 자격을 보여 줘요. (3문제 중 2문제)'])}),
 F({id:'Q02',title:'시련의 숲',after:8,stages:F([F({battle:F(['O','GA']),exam:'T02'}),F({battle:F(['SP','TS']),exam:'T03'}),F({battle:F(['OB','TR','TS']),exam:'T04'})]),reward:F({txt:'단계별 최초 성공: 희귀 또는 영웅 무작위 장비',stageItem:true}),
  story:F(['그라모크가 사라진 숲에 시련의 길이 열렸어요.','전투에서 이기고 시험에 합격하면 장비를 받아요. 이야기와 상관없는 선택 콘텐츠예요.'])}),
 F({id:'Q03',title:'이그나벨의 습격',after:12,stages:F([F({battle:F(['IGR','FS','LB','FE']),raid:true})]),reward:F({txt:'영토 확장',land:1,gold:150,res:{wood:80,stone:80}}),
  story:F(['이그나벨이 수하 셋을 데리고 왕국을 습격했어요!','병영의 병사와 담장이 함께 싸워요. 이기면 이그나벨이 도망가요. 지면 건물이 잠깐 부서지지만 수리하면 돼요.'])}),
 F({id:'Q04',title:'숨겨진 땅의 모험',before:13,stages:F([F({battle:F(['SE','RS','SC']),diff:'하'}),F({battle:F(['RG','GG','SC']),diff:'중'}),F({battle:F(['CG','FS','LB']),diff:'상'})]),reward:F({txt:'전투 최초 승리: 희귀 또는 영웅 무작위 장비',stageItem:true}),
  story:F(['협곡 끝에서 지도에 없는 땅을 발견했어요.','탐험을 마치고 나오는 길에, 어둠 속에서 거대한 그림자가 말해요. "나는 마왕이다…" (마왕과 싸우지는 않아요)'])}),
 F({id:'Q05',title:'시험에 빠진 왕국',after:16,battles:F([]),exam:'T09',reward:F({txt:'결계 해제'}),trap:true,
  story:F(['벨카르딘의 계략! 왕국 전체에 수수께끼 결계가 씌워졌어요.','암호와 조건을 풀면 결계가 풀려요. 실패해도 다시 도전할 수 있어요. (결계 중에는 새 건설을 시작할 수 없어요)'])}),
 F({id:'Q06',title:'연합군의 전략',after:18,battles:F([]),exam:'T10',reward:F({txt:'반지',item:{slot:'ring',grade:'epic'}}),
  story:F(['검은 성채 공격 작전을 세워요.','자원·병력·길을 정하는 전략 문제를 풀어요. (5문제 중 4문제, 실패해도 이야기는 계속돼요)'])})]);

/* 스킬 해금 (PHASE 10.1): 게임 시작 = 보조(sub). 초필살기는 기존 정책(게이지) 그대로 */
const SKILL_UNLOCK=F({sub:0,main:1,power:3,ult:6,sub2:11});   /* 2026-12-16: 주스킬 CH2→CH1, 강화 스킬 CH4→CH3 (초반 설계 변경) */
const SKILL_TXT=F({sub:'보조 스킬',main:'주스킬',power:'강화 스킬',ult:'필살기',sub2:'스킬 세트2 보조 스킬'});

/* ---------- 합계 검사 (PHASE 05.3·06.7) ---------- */
const TARGET=F({main:F({battles:70,normal:113,boss:17,total:130}),side:F({battles:7,normal:19,boss:1,total:20}),all:F({battles:77,total:150,uniqueBoss:17,bossEnc:18}),   /* 2026-12-16: CH2 전투 4→3·일반 6→4 */
 /* 연출 조우(따로 셈, 위 합계에 넣지 않음): CH21 EP2 보스 2턴 1회 */scripted:F({ep2BossTurns:2,encounters:1}),
 regions:F([F([11,16,2,18]),F([10,17,3,20]),F([12,17,3,20]),F([11,19,3,22]),F([15,28,3,31]),F([11,16,3,19])]),
 chapters:F([[2,2,0],[3,4,1],[4,6,1],[2,4,0],[1,2,0],[3,6,1],[4,5,1],[2,4,1],[3,5,0],[3,4,1],[4,6,1],[2,2,1],[3,6,0],[3,5,1],[3,6,1],[2,2,1],[3,6,0],[3,5,1],[3,4,1],[2,3,1],[4,10,0],[0,0,0],[5,7,1],[5,9,1],[1,0,1]].map(F))});
function countBattles(list){let b=0,nm=0,bs=0;for(const bt of list){b++;for(const c of bt){if(!CODE[c])throw new Error('code '+c);if(isBossCode(c))bs++;else nm++}}return {battles:b,normal:nm,boss:bs,total:nm+bs}}
function sideBattles(q){return q.stages?q.stages.map(s=>s.battle):[]}
function verify(){const err=[];const per=[];
 CHAPTERS.forEach((c,i)=>{if(c.ch!==i+1)err.push('순서 CH'+c.ch);const x=countBattles(c.battles);per.push(x);const t=TARGET.chapters[i];if(x.battles!==t[0]||x.normal!==t[1]||x.boss!==t[2])err.push(`CH${c.ch}: ${x.battles}/${x.normal}/${x.boss} ≠ ${t.join('/')}`);
  for(const b of c.battles)if(b.length>5)err.push(`CH${c.ch}: 전투당 5 초과`)});
 const reg=REGIONS.map((_,ri)=>{const xs=CHAPTERS.filter(c=>c.region===ri).map(c=>countBattles(c.battles));return [xs.reduce((a,x)=>a+x.battles,0),xs.reduce((a,x)=>a+x.normal,0),xs.reduce((a,x)=>a+x.boss,0),xs.reduce((a,x)=>a+x.total,0)]});
 reg.forEach((r,i)=>{if(r.join()!==TARGET.regions[i].join())err.push(REGIONS[i]+': '+r.join('/')+' ≠ '+TARGET.regions[i].join('/'))});
 const main=countBattles(CHAPTERS.flatMap(c=>c.battles));for(const k of Object.keys(TARGET.main))if(main[k]!==TARGET.main[k])err.push('메인 '+k+' '+main[k]);
 const side=countBattles(SIDE.flatMap(sideBattles));for(const k of Object.keys(TARGET.side))if(side[k]!==TARGET.side[k])err.push('번외 '+k+' '+side[k]);
 const uniq=new Set(CHAPTERS.flatMap(c=>c.battles.flat()).filter(c=>BOSS_CODES.includes(c)));if(uniq.size!==17)err.push('고유 보스 '+uniq.size);
 const enc=main.boss+side.boss;if(enc!==TARGET.all.bossEnc)err.push('보스 조우 '+enc);if(main.battles+side.battles!==TARGET.all.battles)err.push('총 전투');if(main.total+side.total!==TARGET.all.total)err.push('총 상대');
 // 원본 몬스터 활용: 지역 몬스터만 그 지역 챕터에 (Q04 상급 단계는 예외 표기)
 CHAPTERS.forEach(c=>{for(const code of c.battles.flat()){const id=CODE[code];if(/^EP1_R0(\d)/.test(id)&&+RegExp.$1!==c.region+1)err.push(`CH${c.ch}: 다른 지역 몬스터 ${code}`)}});
 // 원본 몬스터별 등장 횟수 (새 편성)
 const occ={};for(const code of CHAPTERS.flatMap(c=>c.battles.flat()).concat(SIDE.flatMap(sideBattles).flat())){const id=CODE[code];occ[id]=(occ[id]|0)+1}
 return {ok:!err.length,err,main,side,regions:reg,perChapter:per,uniqueBoss:uniq.size,bossEnc:enc,occ}}

/* ---------- 시험 마스터 연결 ---------- */
/* 원본 v2 → 새 상대 2종 추가 (원본 행 형식). 원본 객체는 바꾸지 않는다 */
function extendSource(src){const x=JSON.parse(JSON.stringify(src));const byId=new Map(x.monsters.map(m=>[m.id,m]));
 for(const n of NEW_MON){if(byId.has(n.id))continue;let row;if(n.base){const b=byId.get(n.base);if(!b)continue;row=Object.assign({},b,{id:n.id,name:n.name,rank:n.rank,hp:Math.max(1,Math.round(b.hp*n.hpMul)),attack:Math.max(1,Math.round(b.attack*n.atkMul)),xp:n.xp,gold_min:n.gold_min,gold_max:n.gold_max,story_occurrences:1})}
  else row={id:n.id,region:n.region,name:n.name,rank:n.rank,level:n.level,reference_player_level:n.level,hp:n.hp,attack:n.attack,defense:n.defense,xp:n.xp,gold_min:n.gold_min,gold_max:n.gold_max,story_occurrences:2};
  row.v2added=true;x.monsters.push(row)}
 // 챕터 결과표: 전투 수·레벨 범위를 새 편성으로 (전투 없는 CH21 은 원본처럼 결과표에서 빠짐)
 const cr=[];for(const c of CHAPTERS){if(!c.battles.length)continue;const o=c.src==null?{}:((src.chapter_results||[]).find(r=>r.chapter===c.src)||{});cr.push(Object.assign({},o,{chapter:c.ch,start_level:c.lv[0],end_level:c.lv[1],battle_count:c.battles.length}))}
 x.chapter_results=cr;
 const nb=CHAPTERS.filter(c=>!c.battles.length).map(c=>c.ch);let notes=src.model_notes!=null?src.model_notes:(src.notes!=null?src.notes:null);
 if(notes!=null)notes=JSON.parse(JSON.stringify(notes).replace(/CH0*(\d+)(\s*)전투(\s*)없음/g,(m,n,a,b)=>{const c=CHAPTERS.find(z=>z.src===+n);return c?'CH'+c.ch+a+'전투'+b+'없음 (옛 CH'+n+')':m}));
 x.model_notes={src:notes,v2:nb.map(n=>'CH'+n+' 전투 없음').join(' / ')+' (25챕터 개정)'};delete x.notes;
 x.version=(src.version||'')+'+'+VERSION;return x}
/* 원본이 새 편성에 필요한 몬스터를 모두 갖췄는지 (아니면 원본·기존 편성을 그대로 쓴다) */
function fitsSource(src){const ids=new Set(((src&&src.monsters)||[]).map(m=>m.id));const nw=new Set(NEW_MON.map(n=>n.id));return Object.values(CODE).every(id=>nw.has(id)||ids.has(id))&&NEW_MON.every(n=>!n.base||ids.has(n.base))}
/* 편성 행 (lab-plan.build 입력과 같은 모양) */
function planRows(){const rows=[];for(const c of CHAPTERS)c.battles.forEach((b,bi)=>{const cnt={};for(const code of b)cnt[CODE[code]]=(cnt[CODE[code]]|0)+1;for(const [id,n] of Object.entries(cnt))rows.push({chapter:c.ch,battle:bi+1,monster:id,count:n,region:null})});return rows}
function planCsv(){return 'chapter,battle,monster,count\n'+planRows().map(r=>[r.chapter,r.battle,r.monster,r.count].join(',')).join('\n')+'\n'}
const MASTER_PFX='ep1t_';
const monId=code=>MASTER_PFX+CODE[code];
const isHuman=id=>NEW_MON.some(n=>n.human&&MASTER_PFX+n.id===id);
const fleesOf=id=>NEW_MON.some(n=>n.flees&&MASTER_PFX+n.id===id);

/* ---------- 진행 상태 d.ep2 ---------- */
function create(){return {v:1,ver:VERSION,layout:LAYOUT,ch:{},q:{},items:{},skills:{sub:true},rel:'none',land:0,trap:false,mg:{},exam:null,examLog:[],passed:{},jobExam:null}}
function check(s){return s&&typeof s==='object'&&s.v===1&&s.ch&&s.q&&s.skills?s:null}
const chDone=(s,ch)=>!!(s&&s.ch[ch]);
function sideOpen(s,id,mainDone){const q=SIDE.find(x=>x.id===id);if(!q)return false;if(q.after)return !!mainDone(q.after);if(q.before)return !!mainDone(q.before-1);return true}
function skillOn(s,cat){if(cat==='super')return true;return !!(s&&s.skills[cat])}
/* 챕터 첫 완료 보상 묶음 → 적용할 목록 (중복 지급 방지 id = 'ch'+번호) */
function chapterReward(ch){const c=CHAPTERS[ch-1];return c?c.reward:null}
const API={VERSION,LAYOUT,CODE,BOSS_CODES,NEW_MON,REGIONS,CHAPTERS,SIDE,SKILL_UNLOCK,SKILL_TXT,TARGET,verify,countBattles,extendSource,fitsSource,planRows,planCsv,monId,isHuman,fleesOf,MASTER_PFX,
 create,check,chDone,sideOpen,skillOn,chapterReward,isBossCode,sideBattles};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).EP1V2=API;
})(typeof window!=='undefined'?window:globalThis);
