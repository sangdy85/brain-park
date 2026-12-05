/* Phase 19 펫 12종 (기존 학습 보상 펫 3종은 그대로 + 새 펫 9종)
   - 성장: 알 → 아기(Lv1~10) → 성장기(Lv11~20) → 어른(Lv21~30). 최대 Lv30. 줄어들거나 죽지 않는다.
   - 경험치: 학습 미니게임을 끝낼 때(받은 별만큼, 실패해도 조금), 길드 퀘스트. 같은 판은 한 번만(판 번호로 기록).
   - 펫은 공격하지 않고 정답을 알려 주지 않는다. 모습과 응원만. */
(function(){
const PETS=[
 {id:'pet1',n:'부엉이',ic:'🦉',col:'#a8784a',how:'학습 별 25개 (학습 보상)',old:1,pers:'똑똑하고 차분해요'},
 {id:'pet2',n:'아기 드래곤',ic:'🐉',col:'#7cd36a',how:'학습 별 330개 (학습 보상)',old:1,pers:'용감하고 장난꾸러기예요'},
 {id:'pet3',n:'유니콘',ic:'🦄',col:'#ffffff',how:'학습 별 450개 (학습 보상)',old:1,pers:'다정하고 반짝반짝해요'},
 {id:'slime',n:'슬라임',ic:'🟢',col:'#7cd36a',how:'초보자의 숲 보스 첫 처치 (10단계)',st:10,pers:'말랑말랑 잘 웃어요'},
 {id:'fox',n:'숲의 여우',ic:'🦊',col:'#ff9a3c',how:'학습 별 40개',stars:40,pers:'호기심이 많아요'},
 {id:'wolf',n:'늑대',ic:'🐺',col:'#8a95a8',how:'잊혀진 공동묘지 보스 첫 처치 (20단계)',st:20,pers:'든든한 친구예요'},
 {id:'griffin',n:'그리핀',ic:'🦅',col:'#e0b060',how:'학습 업적: 8가지 미니게임을 모두 한 번씩 끝내기',games:8,pers:'하늘을 좋아해요'},
 {id:'icefox',n:'얼음 여우',ic:'❄️',col:'#bfe8ff',how:'얼어붙은 왕국 보스 첫 처치 (50단계)',st:50,pers:'시원하고 새침해요'},
 {id:'phoenix',n:'불사조',ic:'🔥',col:'#ff6b3b',how:'불타는 화산 보스 첫 처치 (60단계)',st:60,pers:'따뜻하고 힘이 넘쳐요'},
 {id:'tiger',n:'백호',ic:'🐯',col:'#f4f4f4',how:'몬스터 도감: 50종 처치',dex:50,pers:'씩씩하고 의젓해요'},
 {id:'thunder',n:'천둥새',ic:'⚡',col:'#ffe14a',how:'모험가 길드 주간 퀘스트 보상 3번 받기',wq:3,pers:'빠르고 신나요'},
 {id:'bluedragon',n:'청룡',ic:'🐲',col:'#3fa0ff',how:'대장간에서 청룡의 알 만들기 (90단계 이후)',craft:1,pers:'지혜롭고 멋져요'}];
const MAXLV=30,EGG=30;
const need=lv=>lv<=0?EGG:20+lv*8; // 알은 30, Lv n→n+1은 20+8n
const stage=lv=>lv<=0?{k:'egg',n:'알'}:lv<=10?{k:'baby',n:'아기'}:lv<=20?{k:'teen',n:'성장기'}:{k:'adult',n:'어른'};
const def=id=>PETS.find(p=>p.id===id);
/* 열림 조건 확인. env = {learnGot(id), totalStars(), gamesDone(), killedKinds(), wqDone} */
function canUnlock(R,p,env){
 if(p.old)return !!env.learnGot(p.id);if(p.st)return R.cleared>=p.st;if(p.stars)return env.totalStars()>=p.stars;
 if(p.games)return env.gamesDone()>=p.games;if(p.dex)return env.killedKinds()>=p.dex;if(p.wq)return (R.guild&&R.guild.wdone||0)>=p.wq;return false;
}
function migrate(R,env){
 if(!R.pets||typeof R.pets!=='object'||Array.isArray(R.pets))R.pets={};
 for(const k in R.pets){const p=R.pets[k];if(!def(k)||!p||typeof p!=='object'){delete R.pets[k];continue}p.lv=Math.max(0,Math.min(MAXLV,Math.floor(+p.lv||0)));p.exp=Math.max(0,Math.floor(+p.exp||0))}
 if(!R.petPaid||typeof R.petPaid!=='object')R.petPaid={};
 check(R,env);
 // 기존 저장: 꾸미기로 고른 펫은 그대로 같이 다닌다 (아기 단계부터)
}
function unlock(R,id){if(!def(id)||R.pets[id])return false;R.pets[id]={lv:def(id).old?1:0,exp:0,t:Date.now()};return true}
function check(R,env){const neu=[];PETS.forEach(p=>{if(!p.craft&&!R.pets[p.id]&&canUnlock(R,p,env)&&unlock(R,p.id))neu.push(p)});return neu}
function addExp(R,id,n){const p=R.pets[id];if(!p||!(n>0))return null;const lv0=p.lv;if(p.lv>=MAXLV)return {lv0,lv:p.lv,n:0};p.exp+=Math.floor(n);
 while(p.lv<MAXLV&&p.exp>=need(p.lv)){p.exp-=need(p.lv);p.lv++}if(p.lv>=MAXLV)p.exp=0;return {lv0,lv:p.lv,n,stageUp:stage(lv0).k!==stage(p.lv).k}}
/* 학습 미니게임 한 판이 끝났을 때: 판 번호(pid)로 한 번만. 같이 다니는 펫이 경험치를 받는다 */
const learnExp=stars=>stars>0?stars*8+4:2;
function onLearn(R,pid,stars,active){if(!pid||R.petPaid[pid])return null;R.petPaid[pid]=Date.now();
 const ks=Object.keys(R.petPaid);if(ks.length>200)ks.sort((a,b)=>R.petPaid[a]-R.petPaid[b]).slice(0,ks.length-200).forEach(k=>delete R.petPaid[k]);
 if(!active||!R.pets[active])return null;const n=learnExp(stars);const r=addExp(R,active,n);if(r)r.id=active;return r}
window.BP_PETS={PETS,MAXLV,need,stage,def,canUnlock,migrate,unlock,check,addExp,learnExp,onLearn};
})();
