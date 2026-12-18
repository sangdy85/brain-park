/* 두뇌 RPG · EP1 추가 이벤트 2종 (BP2.EP1_EV) — 2026-12-15 시나리오 제안 반영 (시험 저장 d.ep2.ev 만, 순수 함수)
   이벤트 1 「새벽골의 세 불빛」: CH3 루미 구출 → CH4 마을 신호(해·잎·달 순서) 정하기 → CH6 2전 뒤 숲의 가짜 불빛 구별 → CH21 같은 신호로 벨가르 연합군 유도.
   이벤트 2 「이번엔 네가 먼저 가」: CH9 경쟁 → CH10 뒤 콜로세움 결과 기록 → CH17 재회 대사 → CH24 두 갈래(2·3전 조작 캐릭터 교대, 공유 1회 협력 방어) → CH25 결전 직전 대사.
   규칙 (사용자 시나리오):
   - 두 이벤트가 늘리는 정규 전투·처치 대상·필수 시험은 0. 기존 전투에 목적·대사만 더한다.
   - 신호: 6가지 순서 모두 유효. 확정 전에는 바꿀 수 있고, 확정한 순서는 왕국 지붕·여행 수첩에 남고 다시 뽑지 않는다. 문양(해·잎·달)과 위치로 구별 (색·소리만으로 알리지 않음).
   - 숲: 진짜 1 + 서로 다른 가짜 2. 정답 위치는 매번 가운데가 아님(캐릭터마다 고정 난수). 시간제한 없음. 단서·연 길은 전투를 다시 해도 보존.
   - CH24 협력 행동: 2전·3전이 공유하는 1회. 쓴 적 공격 차례에만 기본 방어 대신 직접 피해 80% 막기 (방어 성공과 중첩 없음, 방어 입력 시작 뒤 바꿀 수 없음).
     전투를 지면 그 전투 시작 때 상태로 복원. 2전에서 쓰고 이긴 것은 돌아오지 않음. 같은 저장 쓰기 안에서 기록 → 재접속으로 횟수가 늘지 않음.
   - 동료 조작은 별도 전투 상태(rec.pilot). 주인공 직업·장비·스킬·HP·MP 는 바꾸지 않고, 경험치·골드·드롭은 그 전투 ID 로 주인공에게 한 번.
   - 2026-12-15 사용자 결정: 아르테온 동료는 이름 있는 주요 NPC '카엘'. 레벨은 주인공과 같게, 직업은 주인공이 고르지 않은 직업으로 출연
     (주인공 직업에 따라 근거리↔원거리를 바꿔 하나로 정함, 처음 정한 뒤 고정). 주인공 직업·능력치를 복사하지 않는다.
   - 2026-12-15 사용자 결정 2: 카엘은 왕국의 엘리트(근위) 기사, 한 수 위인 듯한 라이벌. 레벨만 주인공에 맞춘다(설정이 무너지지 않게).
   수치: 협력 막기 80% = 사용자 확정. CH21 편성 = 챕터 레벨에 맞춘 임의 구성(ep1-v2.js). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const F=Object.freeze;
const SYM=F(['sun','leaf','moon']);
const SYM_UI=F({sun:F({n:'해',ic:'☀️',shape:'동그라미에 빛살'}),leaf:F({n:'잎',ic:'🍃',shape:'뾰족한 잎'}),moon:F({n:'달',ic:'🌙',shape:'초승달'})});
const PERMS=F([['sun','leaf','moon'],['sun','moon','leaf'],['leaf','sun','moon'],['leaf','moon','sun'],['moon','sun','leaf'],['moon','leaf','sun']].map(F));
const PLACES=F([F({id:'stream',n:'개울가'}),F({id:'log',n:'쓰러진 나무'}),F({id:'rock',n:'바위틈'})]);
const FAKE_FIND=F([F({id:'wheel',txt:'물레바퀴가 돌 때마다 불이 켜지는 빈 등불이에요. 사람은 없어요.'}),F({id:'print',txt:'나뭇가지에 매달린 등불 옆에 스니가르의 발자국이 있어요!'})]);
const REAL_FIND='다친 정찰대원이 마지막 등불을 힘겹게 들어 올려요. 찾았어요!';
const ASSIST_PCT=80;   /* 2026-12-15 사용자 확정 */
/* 아르테온의 카엘 (주요 NPC, 「이번엔 네가 먼저 가」의 라이벌·동료) */
const RIVAL=F({id:'kael',name:'카엘',full:'아르테온의 카엘',role:'아르테온 왕국 근위 기사단의 엘리트 기사',
 profile:'어린 나이에 왕의 근위 기사로 뽑힌 왕국 최고의 유망주예요. 늘 나보다 한발 앞서 있는 듯 여유로운 얼굴이지만, 내가 따라붙을수록 은근히 즐거워해요. 같은 조건에서 이겨야 진짜 승리라고 믿는 기사예요.',
 like:'남보다 먼저 도착하기 · 정정당당한 대결 · 단짝 매 「바람깃」',weak:'기다리기 · 길 묻기'});
/* 주인공 직업 → 카엘 직업: 근거리·원거리를 서로 바꿔 네 직업이 한 번씩 나오게 (주인공과 같은 직업은 나오지 않음) */
const RIVAL_CLS=F({mage:'sword',archer:'tao',sword:'archer',tao:'mage'});
const RIVAL_STYLE=F({sword:F({n:'검사',t:'근위 검기사',w:'검',wo:'검을',ic:'🗡️',line:'왕국 검술 대회를 최연소로 우승한 정통 검술이에요.'}),archer:F({n:'궁수',t:'근위 궁기사',w:'활',wo:'활을',ic:'🏹',line:'단짝 매 바람깃과 함께 왕실 궁수대에서도 백발백중이에요.'}),
 tao:F({n:'도사',t:'근위 기공기사',w:'부채',wo:'부채를',ic:'🪭',line:'왕궁 서고의 비전 기공을 부채에 실어 다뤄요.'}),mage:F({n:'마법사',t:'근위 마법기사',w:'지팡이',wo:'지팡이를',ic:'🪄',line:'왕립 마법원을 수석으로 마친 마법 기사예요.'})});
const CLS_IDS=F(Object.keys(RIVAL_CLS));
function rivalClsFor(heroCls){return RIVAL_CLS[heroCls]||'sword'}
/* 처음 정한 뒤 고정. 저장 값이 잘못됐거나 주인공과 같은 직업이면 다시 정한다 */
function rivalOf(ev,heroCls){const r=ev.rival;if(!r||!CLS_IDS.includes(r.cls)||r.cls===heroCls)ev.rival={cls:rivalClsFor(heroCls),hero:heroCls||null};return ev.rival}
function rivalInfo(ev){const cls=ev&&ev.rival&&ev.rival.cls;const st=cls?RIVAL_STYLE[cls]:null;return Object.assign({},RIVAL,{cls:cls||null,cn:st?st.n:null,weapon:st?st.w:null,weaponO:st?st.wo:null,title:st?st.t:null,art:cls?'npc.kael.'+cls:null,ic:st?st.ic:'🧑',styleLine:st?st.line:null})}
const PATHS=F({fire:F({n:'불꽃길',battle:1}),wind:F({n:'바람길',battle:2})});   /* battle: 그 길의 상대 = 기존 CH24 몇 번째 전투 편성 (0부터). 상대 모습·전사 스킬은 화면이 실제 자료에서 그린다 */
const COLO=F(['none','out','final-loss','win']);   /* 불참·미진출 / 중도 탈락 / 결승 패배 / 우승 */
const COLO_UI=F({none:'불참',out:'결승 미진출',['final-loss']:'결승 패배',win:'우승'});
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const seqTxt=s=>(s||[]).map(k=>SYM_UI[k].n).join(' → ');
const validOrder=o=>Array.isArray(o)&&o.length===3&&SYM.every(k=>o.includes(k));
/* 작은 결정 난수 (문자열 씨앗) */
function rngOf(seed){let h=2166136261>>>0;for(const c of String(seed)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0}return ()=>{h=(h+0x6D2B79F5)>>>0;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}

function create(){return {v:1,lumi:null,signal:null,forest:null,ch21:null,colo:null,ch24:null,ch25:null,seen:{}}}
function ensure(s){if(!s.ev||s.ev.v!==1)s.ev=create();return s.ev}

/* ---------- CH4 신호 ---------- */
function setSignal(ev,order,t,src){if(!validOrder(order))return {ok:false,why:'order'};if(ev.signal&&ev.signal.order)return {ok:false,why:'signal-fixed'};ev.signal={order:order.slice(),at:t,src:src||'ch4'};ev.seen.ch4=ev.seen.ch4||t;return {ok:true,order:ev.signal.order}}
const signalOf=ev=>ev&&ev.signal&&ev.signal.order||null;

/* ---------- CH6 숲 ---------- */
function forestMake(ev,seed,t){if(ev.forest)return ev.forest;const sig=signalOf(ev);if(!sig)return null;const r=rngOf('forest:'+seed+':'+sig.join(','));
 const others=PERMS.filter(p=>!same(p,sig));const i1=Math.floor(r()*others.length);let i2=Math.floor(r()*(others.length-1));if(i2>=i1)i2++;   // 서로 다른 가짜 둘
 const realAt=Math.floor(r()*3);const fakeFinds=r()<.5?[0,1]:[1,0];let k=0;
 const paths=PLACES.map((pl,i)=>{if(i===realAt)return {place:pl.id,seq:sig.slice(),real:true};const f=FAKE_FIND[fakeFinds[k]];const seq=(k===0?others[i1]:others[i2]).slice();k++;return {place:pl.id,seq,real:false,find:f.id}});
 ev.forest={paths,realAt,visited:[],clues:[],found:null,mode:null,rescued:null,log:[],at:t};return ev.forest}
/* 길 고르기: 진짜 → 정찰대 먼저 구출(mode scout). 가짜 → 단서 (다시 고를 필요 없음) */
function forestPick(ev,i,t){const f=ev.forest;if(!f)return {ok:false,why:'no-forest'};if(f.mode)return {ok:false,why:'forest-done'};const p=f.paths[i|0];if(!p)return {ok:false,why:'path'};
 if(f.visited.includes(i))return {ok:false,why:'visited'};f.visited.push(i);f.log.push({i,at:t});
 if(p.real){f.found=t;f.mode='scout';f.rescued='before';ev.seen.ch6=ev.seen.ch6||t;return {ok:true,real:true,txt:REAL_FIND}}
 f.clues.push(i);return {ok:true,real:false,clue:p.find,txt:(FAKE_FIND.find(x=>x.id===p.find)||{}).txt}}
/* 첫 단서 뒤: 발자국을 따라 스니가르 먼저 (정찰대는 3전 승리 직후 구조) */
function forestBossFirst(ev,t){const f=ev.forest;if(!f)return {ok:false,why:'no-forest'};if(f.mode)return {ok:false,why:'forest-done'};if(!f.clues.length)return {ok:false,why:'need-clue'};f.mode='boss';f.log.push({boss:true,at:t});return {ok:true}}
const forestReady=ev=>!!(ev&&ev.forest&&ev.forest.mode);
function forestAfterBoss(ev,t){const f=ev.forest;if(f&&f.mode==='boss'&&!f.rescued){f.rescued='after-boss';f.rescuedAt=t;ev.seen.ch6=ev.seen.ch6||t;return true}return false}

/* ---------- CH21 동맹의 징표: 4전 뒤 HP 전량 회복 → EP2 보스 2턴 조우 (처치·드롭 없음, 따로 집계) ---------- */
/* step: 0 대기 → 1 1턴 끝(신호 버튼) → 2 신호 보냄 → 3 2턴 끝: 같은 순서 불빛 귀환·보스 후퇴 = done */
function ch21Open(ev,t){if(!ev.ch21)ev.ch21={step:0,at:t,healed:false,signalAt:null,done:null,skipped:false,enc:0};return ev.ch21}
function ch21Step(ev,act,t){const c=ev.ch21;if(!c)return {ok:false,why:'no-scene'};if(c.done)return {ok:true,already:true,c};
 if(act==='skip'){c.skipped=true;c.step=3;c.done=t;c.enc=1;ev.seen.ch21=ev.seen.ch21||t;return {ok:true,c}}
 if(act==='turn1'&&c.step===0){c.step=1;return {ok:true,c}}
 if(act==='signal'&&c.step===1){c.step=2;c.signalAt=t;return {ok:true,c}}
 if(act==='turn2'&&c.step===2){c.step=3;c.done=t;c.enc=1;ev.seen.ch21=ev.seen.ch21||t;return {ok:true,c}}
 return {ok:false,why:'step'}}

/* ---------- 콜로세움 결과 (대회 자체는 별도 작업: 그 작업이 결과만 여기에 기록) ---------- */
function setColo(ev,result,t,src){if(!COLO.includes(result))return {ok:false,why:'result'};const rank={none:0,out:1,'final-loss':2,win:3};
 if(ev.colo&&rank[ev.colo.result]>=rank[result]&&src!=='lab-test')return {ok:true,kept:ev.colo.result};   // 실제 경험한 가장 높은 결과를 남김 (시험 설정은 덮어씀)
 ev.colo={result,at:t,src:src||'colosseum'};return {ok:true,result}}
const coloOf=ev=>ev&&ev.colo?ev.colo.result:'none';

/* ---------- CH24 두 갈래 ---------- */
/* idx: 전투 순서 0~4. 2전 = 1, 3전 = 2. 불꽃길 → 2전 나·3전 전사 / 바람길 → 2전 전사·3전 나 */
function ch24Of(ev){if(!ev.ch24)ev.ch24={path:null,assist:{used:false,battle:null,bid:null,n:null},snap:{},cp:null,first:null,last:null,attempt:0,uses:[]};return ev.ch24}
function pilotAt(path,idx){if(!path)return null;if(idx===1)return path==='fire'?'hero':'warrior';if(idx===2)return path==='fire'?'warrior':'hero';return 'hero'}
function choosePath(ev,path,cur){if(!PATHS[path])return {ok:false,why:'path'};const c=ch24Of(ev);if(cur&&cur.at>=2)return {ok:false,why:'path-fixed'};c.path=path;return {ok:true,path}}
/* 전투 시작: 2·3전이면 협력 행동 상태를 스냅숏 (지면 복원) */
function ch24BattleStart(ev,idx,bid){const c=ch24Of(ev);if(idx===1||idx===2)c.snap[idx]={used:!!c.assist.used,battle:c.assist.battle,bid,n:c.assist.n,assistBid:c.assist.bid}}
function assistCan(ev,idx){const c=ev&&ev.ch24;if(!c||!c.path||!(idx===1||idx===2))return {ok:false,why:'ally-none'};if(c.assist.used)return {ok:false,why:'ally-used'};return {ok:true}}
function assistUse(ev,idx,bid,n,t,block){const c=ch24Of(ev);c.assist={used:true,battle:idx,bid,n,at:t,block};c.uses.push({idx,bid,n,at:t,block});if(c.uses.length>20)c.uses.splice(0,c.uses.length-20)}
function ch24BattleEnd(ev,idx,won,t){const c=ch24Of(ev);
 if(!won){const s=c.snap[idx];if(s){c.assist=s.used?{used:true,battle:s.battle,bid:s.assistBid,n:s.n}:{used:false,battle:null,bid:null,n:null}}if(idx===2&&c.cp===2)c.resume=true;return}
 if(idx===1){c.cp=2;c.resume=false}if(idx===2){c.cp=null;c.resume=false}}
/* 새 시도 시작: 3전에서 멈췄으면(지거나 왕국 복귀) 3전부터, 그 전투 시작 때 상태로. 아니면 처음부터 새 1회 */
function ch24Resume(ev){const c=ev&&ev.ch24;if(c&&c.cp===2){const s=c.snap[2];if(s)c.assist=s.used?{used:true,battle:s.battle,bid:s.assistBid,n:s.n}:{used:false,battle:null,bid:null,n:null};return 2}
 if(c){c.assist={used:false,battle:null,bid:null,n:null};c.snap={};c.attempt=(c.attempt|0)+1}return 0}
function ch24Clear(ev,t){const c=ch24Of(ev);const who=c.path==='fire'?'hero':'warrior';c.last={who,path:c.path,at:t,assist:c.assist.used?c.assist.battle:null};if(!c.first)c.first={who,path:c.path,at:t};c.cp=null;ev.seen.ch24=ev.seen.ch24||t}

/* ---------- 대사 (장면별) ---------- */
const L_=(who,text)=>F({who,text});
function scene(ev,id,o){o=o||{};const sig=signalOf(ev);const K=RIVAL.name;const ri=rivalInfo(ev);switch(id){
 case 'ch3':return [L_('이야기','모르가트를 쓰러뜨린 뒤 마지막 수레의 덮개를 들어 올렸어요. 금이 간 등불 세 개를 끌어안은 아이, 루미가 있어요.'),L_('루미','아까 계속 소리쳤는데, 숲이 내 목소리를 다 따라 했어. 넌 어떻게 날 찾았어?'),L_('나','네가 흔든 불빛이 나뭇잎 사이로 보였거든.'),L_('루미','그럼 다음엔 목이 아프도록 소리치지 않아도 되겠다.')];
 case 'ch4':return [L_('이야기','왕국 첫 건물 지붕 위에 루미가 등불 세 개를 달았어요.'),L_('루미','우리 마을 사람이 길을 잃으면 어떤 순서로 불을 켤까? 네가 정해 줘.')].concat(sig?[L_('이야기','새벽골의 신호: '+seqTxt(sig)+' (왼쪽부터 차례로 켜져요)')]:[]);
 case 'ch6':{const f=ev.forest;const out=[L_('이야기','숲이 어두워졌어요. 세 갈래 오솔길 끝에서 불빛이 보여요. 스니가르가 정찰대의 불빛을 흉내 내고 있어요.'),L_('루미','저기에도, 저쪽에도 불이 있어. 잠깐, 불이 켜지는 순서가 달라!')];
  if(f&&f.mode==='scout')out.push(L_('정찰대장','신호를 알아봐 주셨군요! 샛길을 열겠습니다. 스니가르는 수하들 뒤에 숨어 있어요.'));
  if(f&&f.mode==='boss')out.push(L_('이야기','발자국을 따라 스니가르를 먼저 쫓아가요. 정찰대는 싸움이 끝난 뒤 구해요.'));
  if(f&&f.rescued==='after-boss')out.push(L_('정찰대장','스니가르를 물리쳐 주셔서 숲이 조용해졌어요. 덕분에 살았습니다.'));return out}
 case 'ch9':return [L_('이야기',(ri.weaponO?ri.weaponO+' 든 ':'')+'아르테온 왕국 '+(ri.title||'근위 기사')+' '+K+'이 보스를 먼저 쓰러뜨렸어요.'+(ri.styleLine?' '+ri.styleLine:'')),L_(K,'또 한발 늦었군. 나는 아르테온 근위 기사단의 '+K+'. 다음엔 누가 먼저 도착하는지 보자고. 물론, 이번처럼 나겠지만.')];
 case 'ch17':{const r=coloOf(ev);return [L_(K,r==='win'?'결승 때 네가 왜 마지막까지 기다렸는지 이제 알겠더군.':r==='final-loss'?'다음 대결은 잠시 미뤄 두자.':'협곡에서 만난 뒤로 처음이군.')]}
 case 'ch21':return [L_('이야기','출항 전, 루미가 배에 같은 등불을 달아 두었어요.'),L_('이야기','안개 속에서 거대한 그림자가 나타났어요. 아직 싸워서 이길 수 있는 상대가 아니에요.'),L_('이야기','새벽골 신호 '+(sig?seqTxt(sig):'(아직 정하지 않음)')+' 가 안개 속으로 번져요.'),L_('이야기','수평선 너머에서 같은 순서로 수십 개의 불빛이 돌아와요. 벨가르 함대예요! 그림자가 물러나요.'),L_('정찰대장','저 불빛, 기억하시죠? 이번엔 우리가 당신을 찾았습니다.'),L_('이야기','숲에서 구한 정찰대가 징표를 전할 배의 위치를 알리려고 먼저 연락선을 보냈던 거예요.')];
 case 'ch24':return [L_('이야기','길이 두 갈래로 갈라졌어요. 양쪽 통로 끝의 석판 두 개를 함께 밟아야 안쪽 문이 열려요.'),L_(K,'이상하군. 분명 내가 먼저 도착했는데.'),L_('나','그래서 안 열리는 거야. 저쪽에도 하나가 있어.'),L_(K,'……그럼 이번엔 네가 먼저 골라.'),L_(K,'바다에서 봤던 그 신호 맞지? 한 번은 내가 막아 줄 수 있어. 네가 날 도와줘도 좋고.')];
 case 'ch24-door':return [L_('이야기','두 석판을 함께 밟자 문이 열렸어요. 다시 내가 앞장서요.'),L_('이야기','아그라노크를 쓰러뜨리자 둥지가 흔들려요. '+K+'이 무너지는 문을 붙잡아 퇴로를 지켜요.')];
 case 'ch25':{const c=ev.ch24&&ev.ch24.first;if(!c)return [];return c.who==='hero'?[L_(K,'오늘은 네가 먼저 도착했군. 그런데 기다려 줘서 고맙다.')]:[L_('나','또 네가 먼저 왔네?'),L_(K,'그래. 이번에는 같이 들어가려고 기다렸지.')]}
 default:return []}}
/* 챕터 시작 이야기에 덧붙일 줄 (기존 이야기 뒤) */
function chapterExtra(ev,ch){if(ch===9)return scene(ev,'ch9');if(ch===17)return scene(ev,'ch17');if(ch===25)return scene(ev,'ch25');return []}
/* 여행 수첩: 신호·숲·콜로세움·두 갈래 기록 + 다시 보기 가능한 장면 */
function notebook(ev,done){const sig=signalOf(ev);const f=ev.forest;const c=ev.ch24;
 const scenes=[['ch3','CH3 루미 구출',done(3)],['ch4','CH4 마을 신호',done(4)],['ch6','CH6 숲의 세 불빛',done(6)||!!(f&&f.mode)],['ch9','CH9 카엘과의 경쟁',done(9)],['ch17','CH17 다시 만난 카엘',done(17)],['ch21','CH21 동맹의 징표',!!(ev.ch21&&ev.ch21.done)],['ch24','CH24 두 갈래',done(24)],['ch25','CH25 결전 직전',!!(c&&c.first)]]
  .filter(x=>x[2]).map(x=>({id:x[0],title:x[1]}));
 return {signal:sig?{order:sig,txt:seqTxt(sig),src:ev.signal.src}:null,needSignal:!sig&&done(4),
  forest:f?{paths:f.paths.map((p,i)=>({place:(PLACES.find(x=>x.id===p.place)||{}).n,seq:p.seq,txt:seqTxt(p.seq),visited:f.visited.includes(i),real:f.mode&&p.real?true:undefined})),mode:f.mode,rescued:f.rescued}:null,
  rival:ev.rival?rivalInfo(ev):null,colo:coloOf(ev),ch24:c?{path:c.path,first:c.first,assist:c.assist.used?c.assist.battle:null}:null,ch21:ev.ch21?{done:!!ev.ch21.done,skipped:!!ev.ch21.skipped}:null,scenes}}
const API={RIVAL,RIVAL_CLS,RIVAL_STYLE,rivalClsFor,rivalOf,rivalInfo,SYM,SYM_UI,PERMS,PLACES,FAKE_FIND,REAL_FIND,ASSIST_PCT,PATHS,COLO,COLO_UI,create,ensure,validOrder,seqTxt,setSignal,signalOf,forestMake,forestPick,forestBossFirst,forestReady,forestAfterBoss,
 ch21Open,ch21Step,setColo,coloOf,ch24Of,pilotAt,choosePath,ch24BattleStart,assistCan,assistUse,ch24BattleEnd,ch24Resume,ch24Clear,scene,chapterExtra,notebook,rngOf};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).EP1_EV=API;
})(typeof window!=='undefined'?window:globalThis);
