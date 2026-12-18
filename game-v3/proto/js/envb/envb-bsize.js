/* B-R06 전투 캐릭터 크기·대형 (B 트랙, 2026-12-16)
   - 크기: CP.SIZE 값만 바꿈(battle.js monSz·heroFrac 가 읽는 값). 원화 비율·관절·무기 파일은 그대로, 화면에 그리는 키만 줄임.
     목표(화면 높이 대비 몸 높이): 영웅 14~18%, 일반 몬스터 12~20%, 대형 20~30%, 보스 25~40%.
     크기는 전장 기준 높이(SH) 비율이고 SH ≈ 화면 높이(PC 1366×768 에서 1.09배, 모바일 844×390 에서 0.98배)라서 한 값으로 두 화면을 맞춤.
   - 배치: battle.js 의 연결점 g.BP_BATTLE_LAYOUT (없으면 기존 값). 영웅 x 20%, 몬스터 발 x 60~86%, 1~4마리 대형.
   - 켜기: envB 기본 = 중간값(?bsz=2 와 같음, 2026-12-17). ?bsz=1 1차 값, ?bsz=0 끔. 탐험 화면 몬스터 크기(V3.monSize)는 바꾸지 않음. */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on)return;
const Q=new URLSearchParams(location.search);const MODE=Q.has('bsz')?Q.get('bsz'):'2';/* 2026-12-17 사용자 2차 결과 승인 → 중간값을 envB 기본으로. ?bsz=0 끔, ?bsz=1 1차 값 */const ON=MODE==='1'||MODE==='2';const MID=MODE==='2';
const CP=g.CP;if(!ON||!CP||!CP.SIZE)return;
const O={hero:CP.SIZE.hero,heroMobile:CP.SIZE.heroMobile,mon:CP.SIZE.mon};
const HERO=.19,K_NORMAL=.45,K_LARGE=.50,K_BOSS=.58,LARGE=.42;
const isBoss=id=>{try{return !!g.BP2.DATA.MONSTERS[id].boss}catch(e){return false}};
function scaled(id){const base=(id in O.mon)?O.mon[id]:(g.V3&&g.V3.monSize?g.V3.monSize(id):.36);
 if(isBoss(id))return Math.max(.26,Math.min(.40,base*K_BOSS));
 return base>=LARGE?base*K_LARGE:Math.max(.115,base*K_NORMAL)}
/* 2차 지시(12-16 22:37): ?bsz=2 = 중간값 — 최종 배율 = (변경 전 배율 + 1차 수정 배율)/2, 영웅·몬스터 각각 */
const mid=(a,b)=>(a+b)/2;const fin=id=>MID?mid((id in O.mon)?O.mon[id]:(g.V3&&g.V3.monSize?g.V3.monSize(id):.36),scaled(id)):scaled(id);
CP.SIZE.hero=MID?mid(O.hero,HERO):HERO;CP.SIZE.heroMobile=MID?mid(O.heroMobile,HERO):HERO;
CP.SIZE.mon=new Proxy(O.mon,{get:(t,id)=>typeof id==='string'?fin(id):t[id],has:()=>true});
/* 대형 [x(몬스터 구역 안 0 왼쪽~1 오른쪽), d(바닥 깊이 0 뒤~1 앞)] */
g.BP_BATTLE_LAYOUT={heroX:.20,zoneL:.60,zoneR:.14,
 form:{1:[[.50,.55]],2:[[.55,.14],[.45,.90]],3:[[.10,.58],[.84,.06],[.60,.98]],4:[[.18,.10],[.78,.10],[.26,.92],[.86,.92]]}};
/* 이름표·HP 줄: 몸이 작아진 만큼 조금 작게 (겹침 방지) */
const st=document.createElement('style');st.textContent='body.envb-bsz .scr-battle .actor.mon .tag{font-size:11.5px;padding:1px 7px 3px!important}body.envb-bsz .scr-battle .actor.mon .tag .gm-bar{--bh:6px!important}@media (max-height:500px){body.envb-bsz .scr-battle .actor.mon .tag{font-size:10px;padding:1px 5px 2px!important;border-radius:6px}body.envb-bsz .scr-battle .actor.mon .tag .gm-bar{--bh:5px!important}body.envb-bsz .scr-battle .actor.mon .tag .boss-crown{font-size:8px}}';document.head.appendChild(st);
const mark=()=>document.body&&document.body.classList.add('envb-bsz');if(document.body)mark();else addEventListener('DOMContentLoaded',mark);
ENVB.bsize={O,scaled,fin,mode:MODE,on:ON,version:MID?'B-R06 중간값':'B-R06'};
})(window);
