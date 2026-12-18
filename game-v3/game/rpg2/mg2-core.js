/* 두뇌 RPG (Phase 27.5-1) · 신규 스킬 미니게임 15종 공통 엔진 (화면과 분리된 순수 로직)
   - 기존 8종(rpg2/minigames.js)은 그대로 두고, 신규 게임은 'mg2:' 네임스페이스 ID로 따로 관리한다.
     (예: 기존 'pattern' ↔ 신규 'mg2:pattern'. 기존 ID·문제 이력·저장 데이터와 겹치지 않는다)
   - 이번 단계는 공통 엔진만: 15종 모두 implemented:false → 출제 대상이 없어서 운영 전투는 기존 8종을 그대로 쓴다.
   - 확정 정책: 15종 공통 목록(모든 스킬 등급), 같은 확률, 직전 게임 제외, 나이 6·7·8·9·10세 이상, 게임·등급별 풀이 시간.
   - 게임별 문제 수·크기·복잡도·목표(나이·등급별 내용)는 아직 정해지지 않았다 → params:null, pending 표시.
   - 시간은 now() 를 주입받는다 (테스트에서 시계를 정해 검사). 난수는 rpg2/rng.js. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const RNG=isNode?require('./rng.js'):root.BP2.RNG;
/* 2026-12-15 최종 난이도: 300개 프로필(rpg2/mg2-profiles.js)이 시간·난이도의 단일 원천. 아래 LIST 의 시간 배열은 쓰지 않는다 (이력·테스트 게임용) */
const PROF=isNode?require('./mg2-profiles.js'):root.BP2.MG2PROF;

const NS='mg2:';
const AGES=[6,7,8,9,10];                       // 10 = 10세 이상
const TIERS=['sub','main','power','ult'];      // 보조·주·강화·필살기 (기존 스킬 분류 id와 같다)
const TIER_N={sub:'보조',main:'주',power:'강화',ult:'필살기'};

/* ---------- 신규 15종 등록 목록 (지시서 4) ----------
   key: 지시서 제안 ID, id: 실제 사용 ID (네임스페이스), n: 이름
   time: 풀이 제한 시간(초) [보조, 주, 강화, 필살기], null = 풀이 시간 제한 없음 (지시서 6, 확정)
   bonusSec: 정답 시 추가 시간(초) — 제한 시간이 있는 등급에서만 (애너그램 3초, 확정) */
const LIST=[
 ['01','pattern','패턴 맞추기',[10,20,null,null]],
 ['02','balance','저울 맞추기',[15,30,null,null]],
 ['03','longcat','Longcat',[15,30,null,null]],
 ['04','connect','선 잇기',[15,30,null,null]],
 ['05','angle','각도 조절 목표물 맞추기',[null,null,null,null]],
 ['06','cardmatch','카드 짝맞추기',[null,null,null,null]],
 ['07','stacktower','스택타워',[null,null,null,null]],
 ['08','stroop','스트룹 테스트',[10,20,30,45]],
 ['09','instantmemory','순간기억력',[null,null,null,null]],
 ['10','pong','핑퐁',[null,null,null,null]],
 ['11','anagram','애너그램',[10,25,null,null],{bonusSec:3}],
 ['12','wordsearch','단어찾기',[10,30,null,null]],
 ['13','oddone','다른 그림 찾기',[5,15,null,null]],
 ['14','colorsequence','색깔 누르기',[null,null,null,null]],
 ['15','ubongo','우봉고 퍼즐',[15,30,null,null]]];

/* v2.0 (PHASE 11.2) 새 표시 이름. 내부 ID·저장 기록은 그대로. 시험 화면(BP2.MG2_NAMES_V2=true)에서만 화면 이름으로 쓴다 (운영 화면 적용은 별도 승인) */
const NAMES_V2=Object.freeze({pattern:'규칙 찾기',balance:'저울 무게 맞추기',longcat:'고양이 길 채우기',connect:'같은 색 연결하기',angle:'대포 각도 맞추기',cardmatch:'기억력 카드 맞추기',
 stacktower:'블록 높이 쌓기',stroop:'글자 색깔 맞히기',instantmemory:'숫자 위치 기억하기',pong:'공 받아치기',anagram:'글자 순서 맞추기',wordsearch:'숨은 단어 찾기',oddone:'다른 그림 찾기',
 colorsequence:'색깔 순서 기억하기',ubongo:'도형 퍼즐 맞추기'});
const nameOf=id=>{const g=REG.get(id)||fixtures.get(id);if(!g)return null;return (root&&root.BP2&&root.BP2.MG2_NAMES_V2&&NAMES_V2[g.key])||g.n};
/* 게임 정의 (등록부). 게임 구현이 추가되면 register() 로 모듈(문제 생성·검증·화면)을 붙이고 implemented 가 된다 */
const REG=new Map();
LIST.forEach(([no,key,n,time,extra])=>{const id=NS+key;
 REG.set(id,Object.freeze({no,key,id,n,time:Object.freeze(time.slice()),bonusSec:(extra&&extra.bonusSec)||0,builtin:true}))});
const impl=new Map();     // id → 구현 모듈 {how, help, gen, valid, check, rules, view ...}
const fixtures=new Map(); // 테스트 전용 가짜 게임 (15종 목록·운영 출제에 절대 포함 안 됨)

const ageKey=PROF.ageKey;                      // 10세 이상 → 10, 잘못된 입력 → 6
const tierKey=PROF.tierKey;                    // 초필살기(super) → 필살기(ult) 프로필 (별도 75개 설정 없음)
const ids=()=>[...REG.keys()];
const get=id=>REG.get(id)||fixtures.get(id)||null;
const isImplemented=id=>impl.has(id)||fixtures.has(id);
const implOf=id=>impl.get(id)||(fixtures.get(id)&&fixtures.get(id).impl)||null;

/* 게임 구현 붙이기: 15종 ID만. 같은 게임을 두 번 붙일 수 없다 (덮어쓰기 방지) */
function register(id,mod){if(!REG.has(id))throw new Error('등록 목록에 없는 게임: '+id);if(impl.has(id))throw new Error('이미 구현이 붙은 게임: '+id);
 if(!mod||typeof mod!=='object')throw new Error('구현 모듈이 필요해요');impl.set(id,mod);return true}
/* 테스트 전용 가짜 게임: 'test:' 로 시작해야 하고, 15종·운영 출제와 섞이지 않는다 */
function registerFixture(id,def,mod){if(!/^test:/.test(id))throw new Error('테스트 게임 ID는 test: 로 시작');if(REG.has(id)||fixtures.has(id))throw new Error('ID 충돌: '+id);
 fixtures.set(id,Object.freeze(Object.assign({no:'T',key:id,id,n:def.n||id,time:Object.freeze((def.time||[null,null,null,null]).slice()),bonusSec:def.bonusSec||0,builtin:false,fixture:true},{impl:mod||{}})));return true}
function clearFixtures(){fixtures.clear()}

/* ---------- 설정 조회: 게임 × 나이(5) × 등급(4) = 15 × 20 = 300 조합 ----------
   timeSec: 확정 풀이 시간 (null = 제한 없음), bonusSec: 정답 시 추가 (제한 있을 때만)
   params: 게임별 난이도 (문제 수·크기·복잡도·목표). 정해지지 않았으면 null + pending */
function config(id,age,tier){const g=get(id);if(!g)throw new Error('unknown game '+id);const A=ageKey(age),T=tierKey(tier);if(!T)throw new Error('unknown tier '+tier);
 const ti=TIERS.indexOf(T),m=implOf(id);
 /* 시간·난이도: 실제 15종은 프로필 표 (스트룹·우봉고만 제한시간, 13종 null, 정답 추가 시간 없음). 테스트 전용 가짜 게임(test:)만 자기 time 배열 */
 const profile=g.builtin?PROF.get(id,A,T):null,timeSec=profile?profile.params.timeLimitSec:g.time[ti];
 const params=m&&typeof m.params==='function'?m.params(A,T):null;
 return Object.freeze({id,game:g.key,n:g.n,age:A,tier:T,skillTier:tier==='super'?'super':T,timeSec,limited:timeSec!=null,bonusSec:profile?0:(timeSec!=null?g.bonusSec:0),params,profile,provisional:profile?profile.provisional:[],pending:params==null?['params']:[]})}
function allConfigs(){const out=[];for(const id of ids())for(const a of AGES)for(const t of TIERS)out.push(config(id,a,t));return out}

/* ---------- 출제 (같은 확률, 직전 게임 제외) ----------
   후보: 15종 중 구현된 게임 (opt.pool 로 테스트용 목록을 줄 수 있다).
   hist.__mg2.last: 직전에 낸 신규 게임 (기존 출제 이력 hist 에 함께 저장 — 기존 키와 겹치지 않음).
   후보가 직전 게임 하나뿐이면 낼 수 없다 → null (호출하는 쪽은 기존 8종을 쓴다). */
/* 2026-12-16 초반 밸런스(사용자 요청): 핑퐁 폐지 — 출제 후보에서만 뺀다 (코드·그림·등록부는 그대로). opt.includeRetired 로 검사에서만 넣을 수 있다 */
const RETIRED=Object.freeze(['mg2:pong']);
function candidates(opt){opt=opt||{};const pool=opt.pool||ids();return pool.filter(id=>get(id)&&isImplemented(id)&&(opt.includeRetired||!RETIRED.includes(id)))}
function histOf(hist){if(!hist)return {last:null,seen:[]};if(!hist.__mg2||typeof hist.__mg2!=='object')hist.__mg2={last:null};if(!Array.isArray(hist.__mg2.seen))hist.__mg2.seen=[];return hist.__mg2}
/* 2026-12-16: 안 나온 게임 먼저 (셔플 가방). hist.__mg2.seen = 이번 회차에 이미 낸 게임. 후보(직전 게임 제외) 중 안 나온 게임에서만 같은 확률로 고르고,
   모두 한 번씩 나오면 새 회차 (직전 게임 제외 규칙은 그대로). 기록은 기존 출제 이력(hist) 안에 있어 저장 단위도 기존과 같다 */
function pick(opt){opt=opt||{};const r=opt.rng||RNG.sys,h=histOf(opt.hist),c=candidates(opt).filter(id=>id!==h.last);
 if(!c.length)return null;const fresh=c.filter(id=>!h.seen.includes(id)),from=fresh.length?fresh:c;const id=from[Math.floor(r()*from.length)];if(opt.commit!==false)markPicked(opt.hist,id);return id}
/* 전투 연결용 (Phase 27.5-2): pick({commit:false}) 로 고르고, 문제를 만든 뒤에만 직전 게임으로 기록한다 (생성 실패는 기록 안 함)
   2026-12-16: 이번 회차에 이미 나온 게임이 다시 뽑혔다면(= 모두 나와서 새 회차) 회차 기록을 그 게임부터 새로 시작 */
function markPicked(hist,id){if(!get(id))return false;const h=histOf(hist);h.last=id;if(h.seen.includes(id))h.seen=[id];else h.seen.push(id);return true}
/* 운영 활성화 조건 (Phase 27.5-2 보완): ① 별도 승인(LIVE.enabled) ② 등록 15종 전부 구현 ③ 각 게임의 300조합 중 자기 20조합 난이도(params) 전부 있음
   ④ 필수 함수(gen·valid·check·rules) 있음. 테스트 게임(test:)은 후보에 들어가지 않는다. 이번 단계: LIVE.enabled=false */
const LIVE=(!isNode&&root.BP2&&root.BP2.RULES&&root.BP2.RULES.LIVE_MG2)||Object.freeze({enabled:false});   // 활성화 의도 (Phase 27.5-7: 규칙 모듈의 LIVE_MG2 와 같은 객체)
const NEED=['gen','valid','check','rules'];
/* Phase 27.5-3: 실제 화면(view)도 있어야 준비 완료. 화면은 브라우저에서만 붙으므로 Node 에서는 view 없음으로 나온다 (opt.ignoreView 로 로직만 검사) */
function readiness(opt){opt=opt||{};const missing=[],invalid=[];
 for(const id of ids()){const m=impl.get(id);if(!m){missing.push(id);continue}
  const why=[];NEED.forEach(f=>{if(!(typeof m[f]==='function'||(f==='rules'&&m.rules&&typeof m.rules==='object')))why.push(f)});
  if(!opt.ignoreView&&typeof m.view!=='function')why.push('view');
  if(typeof m.params!=='function')why.push('params');else for(const a of AGES)for(const t of TIERS){let v=null;try{v=m.params(a,t)}catch(e){}if(v==null){why.push('params '+a+t);break}}
  if(why.length)invalid.push({id,why})}
 return {ready:!missing.length&&!invalid.length,implemented:ids().length-missing.length,missing,invalid}}
function liveEnabled(){return LIVE.enabled===true&&readiness().ready}
/* 게임별 실행 규칙 (제출 방식·기회·생명·기억 시간 …) */
function rulesOf(id,cf,p){const m=implOf(id);if(!m||m.rules==null)return {};return Object.assign({},typeof m.rules==='function'?m.rules(cf,p):m.rules)}

/* ---------- 미니게임 한 판 (생명주기) ----------
   intro(안내: 시간 안 흐름) → memorize(기억 단계: 있을 때, 풀이 시간과 별도) → play(풀이) → done
   rules (게임이 쓰는 것만): memorizeMs, lives, attempts, rounds, goal, autoGoal(목표 점수 도달 시 성공), submit:'auto'|'button'
   결과: 'success' | 'fail' | 'timeout' | 'giveup' — onResult 는 정확히 한 번.
   재도전(생명·기회 소모)·라운드 진행은 풀이 제한 시간을 되돌리지 않는다. 시간 추가는 addTime() 으로만.
   Phase 27.7: snapshot() 으로 진행 상태(단계·생명·기회·점수·라운드·남은 시간 …)를 저장하고, o.restore 로 같은 상태에서 다시 만든다.
   시각은 '남은 ms'로 저장한다 (강제 종료로 꺼져 있던 동안은 시간이 흐르지 않음 — 앱 전환 일시정지 정책과 같다) */
function createSession(id,cf,o){o=o||{};const now=o.now||(()=>Date.now());const R=Object.assign({memorizeMs:0,memorizeEach:false,retryMemorize:false,lives:null,attempts:null,wrongBudget:null,itemAttempts:null,undo:null,rounds:1,goal:null,autoGoal:true,submit:'auto',manualRetry:!!o.manualRetry},o.rules||{});
 const limitMs=cf&&cf.timeSec!=null?cf.timeSec*1000:null;
 /* 테스트 전용 시간 배율 (o.timeScale, 화면 테스트에서만). 난이도 값(memMsConfig)은 그대로 두고, 실제 기다리는 시간(memMs)만 줄인다 */
 const scale=o.timeScale>0?o.timeScale:1;
 const S={id,cfg:cf,rules:R,phase:'intro',result:null,reason:null,
  lives:R.lives,attempts:R.attempts,wrongLeft:R.wrongBudget,itemLeft:R.itemAttempts,undoLeft:R.undo,round:1,rounds:R.rounds,score:0,goal:R.goal,
  correct:0,wrong:0,added:0,t0:null,memEnd:null,memMs:0,memMsConfig:0,stage:0,retry:0,retries:0,deadline:null,playStart:null,endAt:null,events:[],onResult:o.onResult||null,onPhase:o.onPhase||null};
 const log=(t,x)=>{S.events.push(Object.assign({t,at:now()},x||{}))};
 const live=()=>S.phase!=='done';
 const emit=()=>{if(S.onPhase)try{S.onPhase(S.phase,S)}catch(e){if(typeof console!=='undefined')console.warn(e)}};
 let paused=null;   // 기억 단계 동안 멈춘 풀이 남은 시간 (제한 있는 게임만)
 /* Phase 27.6 앱 전환 일시정지 (사용자 확정 B안): 기억·풀이 단계에서만. 멈춘 동안 시간·입력·판정 정지, 재개 때 멈춘 시간만큼 끝 시각을 뒤로 민다
   (남은 시간이 줄거나 늘지 않음). 중복 pause·resume 은 무시, 끝난 뒤에는 resume 없음 */
 let hold=null,playPaused=0;S.paused=false;S.pausedMs=0;S.pauses=0;
 const clock=()=>S.paused?hold:now();
 S.pause=why=>{if(S.paused||(S.phase!=='memorize'&&S.phase!=='play'))return false;hold=now();S.paused=true;S.pauses++;log('pause',{why:why||null,phase:S.phase});return true};
 S.resume=why=>{if(!S.paused)return false;const d=Math.max(0,now()-hold);S.paused=false;hold=null;if(S.phase==='done')return false;
  if(S.memEnd!=null&&S.phase==='memorize')S.memEnd+=d;if(S.deadline!=null)S.deadline+=d;S.pausedMs+=d;if(S.phase==='play')playPaused+=d;log('resume',{why:why||null,ms:d,phase:S.phase});return true};
 function enterPlay(){S.phase='play';const t=now();if(S.playStart==null)S.playStart=t;
  if(paused!=null){S.deadline=t+paused;paused=null}else if(S.deadline==null&&limitMs!=null&&!S._limitStarted){S.deadline=t+limitMs;S._limitStarted=true}
  log('play',{stage:S.stage});emit()}
 /* 기억 단계 길이: 숫자 또는 함수 ({round, retry, stage}) → ms. 라운드·재도전마다 바뀔 수 있다 */
 const memFor=()=>{const m=typeof R.memorizeMs==='function'?R.memorizeMs({round:S.round,retry:S.retry,stage:S.stage}):R.memorizeMs;return m>0?m:0};
 /* 기억 단계 들어가기: stage 번호가 바뀐다 → 화면은 stage 로 이전 단계의 예약 타이머를 무시한다 */
 function enterMemorize(){const ms=memFor();if(!(ms>0)){S.stage++;enterPlay();return}
  if(S.phase==='play'&&S.deadline!=null){paused=Math.max(0,S.deadline-now());S.deadline=null}
  S.stage++;S.phase='memorize';S.memMsConfig=ms;S.memMs=Math.round(ms*scale);S.memEnd=now()+S.memMs;log('memorize',{stage:S.stage,round:S.round,retry:S.retry,ms});emit()}
 S.start=()=>{if(S.phase!=='intro')return false;S.t0=now();enterMemorize();return true};
 /* 기억 단계를 먼저 끝내기 (다 외웠어요 / 순간기억력: 숫자 1 선택). 같은 단계에서 한 번만 */
 /* 수동 재도전: 대기에서 한 번만 (연속 입력으로 두 번 시작·차감 없음) */
 S.retryGo=()=>{if(S.phase!=='wait')return false;const n=S.waitNext;S.waitNext=null;log('retryGo',{next:n});if(n==='mem'){S.retry++;S.retries++;log('retry',{round:S.round,retry:S.retry});enterMemorize()}else{S.stage++;enterPlay()}return true};
 S.toPlay=stage=>{if(S.phase!=='memorize'||S.paused)return false;if(stage!=null&&stage!==S.stage)return false;log('memEnd',{stage:S.stage,early:true});enterPlay();return true};
 /* 시간 진행: 화면 타이머가 부른다. 제한 없는 게임은 절대 시간 초과가 없다 */
 S.tick=()=>{if(S.paused)return S.phase;if(S.phase==='memorize'&&now()>=S.memEnd){log('memEnd',{stage:S.stage});enterPlay()}if(S.phase==='play'&&S.deadline!=null&&now()>=S.deadline)finish('timeout','time');return S.phase};
 S.left=()=>S.phase==='play'&&S.deadline!=null?Math.max(0,S.deadline-clock()):S.phase==='memorize'?Math.max(0,S.memEnd-clock()):null;
 S.limitMs=()=>limitMs==null?null:limitMs+S.added;
 const playing=()=>{if(S.phase!=='play'||S.paused)return false;S.tick();return S.phase==='play'};
 /* 시간 추가 (애너그램 정답 +3초 등): 제한 있는 풀이 중에만 */
 S.addTime=ms=>{if(!playing()||S.deadline==null||!(ms>0))return false;S.deadline+=ms;S.added+=ms;log('addTime',{ms});return true};
 /* 정답: 점수·목표·라운드 처리, 정답 보너스 시간 */
 S.answerCorrect=(pts)=>{if(!playing())return null;S.correct++;S.score+=pts==null?1:pts;log('correct');
  if(cf&&cf.bonusSec&&S.deadline!=null)S.addTime(cf.bonusSec*1000);   // 실제 15종은 bonusSec 0 (정답 추가 시간 없음)
  if(R.itemAttempts!=null)S.itemLeft=R.itemAttempts;   // 문제별 도전 기회: 다음 문제에서 다시 채운다
  if(R.autoGoal&&S.goal!=null&&S.score>=S.goal){finish('success','goal');return 'success'}return 'ok'};
 /* 오답 처리 (2026-12-15: 게임마다 기회의 의미가 다르다 — 하나의 생명값으로 합치지 않는다)
    wrongBudget(오답 기회, 카드): 줄기만 하고 대기 없음, 0 이 되는 오답에서 실패
    itemAttempts(문제별 도전, 단어 조합·다른 그림): 이 문제의 기회만 줄고, 다음 문제에서 다시 채움
    lives(전체 도전, 롱캣·스택타워·순간기억력·핑퐁): 판 전체를 다시 하는 기회
    attempts(제출·발사 기회)는 submit() 이 쓴다. 넷 다 없는 게임은 오답만 기록 (스트룹 등) */
 function toWait(why,next){if(S.deadline!=null){paused=Math.max(0,S.deadline-now());S.deadline=null}S.waitNext=next;S.waitWhy=why;S.phase='wait';S.waits=(S.waits|0)+1;log('wait',{why,lives:S.lives,item:S.itemLeft,next});emit();return 'wait'}
 S.answerWrong=()=>{if(!playing())return null;S.wrong++;log('wrong');
  if(S.wrongLeft!=null){S.wrongLeft=Math.max(0,S.wrongLeft-1);if(S.wrongLeft===0){finish('fail','wrong');return 'fail'}return 'ok'}
  if(S.itemLeft!=null){S.itemLeft=Math.max(0,S.itemLeft-1);if(S.itemLeft===0){finish('fail','item');return 'fail'}
   if(R.manualRetry)return toWait('item','play');return 'ok'}
  if(S.lives!=null){S.lives=Math.max(0,S.lives-1);if(S.lives===0){finish('fail','lives');return 'fail'}
   /* v2.0 (PHASE 11.4): 수동 재도전 — 기회를 잃으면 '대기'. 플레이어가 다시 도전하기를 눌러야 다음 시도 (대기 중 시간 정지·입력 무시) */
   if(R.manualRetry)return toWait('lives',R.retryMemorize?'mem':'play')}
  /* 기억력 게임: 같은 라운드를 새 기억 단계부터 다시 (생명은 그대로, 완료한 라운드 유지) */
  if(R.retryMemorize){S.retry++;S.retries++;log('retry',{round:S.round,retry:S.retry});enterMemorize();return 'retry'}
  return 'ok'};
 /* 제출 한 번 (정답 확인이 필요한 게임): 기회를 쓰고, 맞으면 성공/진행, 다 쓰면 실패 */
 S.submit=ok=>{if(!playing())return null;if(S.attempts!=null&&S.attempts<=0)return null;if(S.attempts!=null)S.attempts--;
  const r=ok?S.answerCorrect():S.answerWrong();if(S.phase==='done')return S.result;
  if(ok&&S.goal==null&&S.rounds<=1){finish('success','submit');return 'success'}
  /* 기회를 다 쓰면 실패. 마지막 기회에 목표를 이뤘으면 위에서 이미 성공 (성공 우선) */
  if(S.attempts!=null&&S.attempts<=0){finish('fail','attempts');return 'fail'}return r};
 /* 라운드 클리어: 마지막 라운드면 성공. 시간은 이어진다 */
 S.roundClear=()=>{if(!playing())return null;log('round',{round:S.round});if(S.round>=S.rounds){finish('success','rounds');return 'success'}S.round++;S.retry=0;
  if(R.memorizeEach)enterMemorize();return 'next'};
 /* 이동 취소(롱캣): 도전마다 정해진 횟수. 전체 도전을 다시 하면 view 가 resetUndo 로 다시 채운다 */
 S.useUndo=()=>{if(!playing()||!(S.undoLeft>0))return false;S.undoLeft--;log('undo',{left:S.undoLeft});return true};
 S.resetUndo=()=>{if(R.undo!=null)S.undoLeft=R.undo};
 /* 스스로 고른 전체 초기화(선 잇기): 전체 도전 기회를 1개 쓰고 바로 이어서 (마지막 기회는 쓸 수 없음 — 초기화로 실패하지 않는다) */
 /* 판을 처음부터 다시 하는 게임(스택타워·핑퐁 재경기): 새 시도에서 점수를 0 부터 다시 센다 (이전 시도 점수로 목표 달성 안 됨) */
 S.setScore=(n,why)=>{if(S.phase==='done')return false;S.score=Math.max(0,n|0);log('setScore',{n:S.score,why:why||null});emit();return true};
 S.spendLife=why=>{if(!playing()||!(S.lives>1))return false;S.lives--;log('spendLife',{why:why||null,lives:S.lives});return true};
 S.succeed=why=>playing()&&finish('success',why||'game');
 S.fail=why=>playing()&&finish('fail',why||'game');
 /* 도전 포기: 안내·기억·풀이 어느 단계에서도 (결과는 한 번만) */
 S.giveUp=()=>live()&&finish('giveup','giveup');
 function finish(res,why){if(S.result)return false;if(S.paused){const d=Math.max(0,now()-hold);S.pausedMs+=d;if(S.phase==='play')playPaused+=d;S.paused=false;hold=null}S.result=res;S.reason=why;S.phase='done';S.endAt=now();log('done',{res,why});emit();
  if(S.onResult){const f=S.onResult;S.onResult=null;try{f(res,S)}catch(e){if(typeof console!=='undefined')console.warn(e)}}return true}
 S.finish=finish;
 /* Phase 27.7 복구 저장: 화면(DOM)이 아니라 세션 값. 끝난 판(done)은 결과가 이미 정해진 것이라 복구하지 않는다 (호출하는 쪽이 결과를 따로 저장) */
 S.snapshot=()=>{const t=clock();return {v:1,id,phase:S.phase,waitNext:S.phase==='wait'?S.waitNext:null,waits:S.waits|0,result:S.result,reason:S.reason,lives:S.lives,attempts:S.attempts,wrongLeft:S.wrongLeft,itemLeft:S.itemLeft,undoLeft:S.undoLeft,waitWhy:S.phase==='wait'?S.waitWhy||null:null,round:S.round,rounds:S.rounds,score:S.score,goal:S.goal,
  correct:S.correct,wrong:S.wrong,added:S.added,stage:S.stage,retry:S.retry,retries:S.retries,memMs:S.memMs,memMsConfig:S.memMsConfig,
  memLeft:S.phase==='memorize'&&S.memEnd!=null?Math.max(0,S.memEnd-t):null,deadLeft:S.deadline!=null?Math.max(0,S.deadline-t):null,heldLeft:paused,limitStarted:!!S._limitStarted,
  playMs:S.playStart==null?null:Math.max(0,t-S.playStart-playPaused),pausedMs:S.pausedMs,pauses:S.pauses}};
 if(o.restore){const z=o.restore,t=now();if(!z||z.v!==1||z.id!==id||!['intro','memorize','play','wait'].includes(z.phase))throw new Error('복구할 수 없는 미니게임 상태');
  ['lives','attempts','wrongLeft','itemLeft','undoLeft','waitWhy','round','rounds','score','goal','correct','wrong','added','stage','retry','retries','memMs','memMsConfig','pausedMs','pauses'].forEach(k=>{if(z[k]!==undefined)S[k]=z[k]});
  S.phase=z.phase;S.waitNext=z.waitNext||null;S.waits=z.waits|0;S._limitStarted=!!z.limitStarted;paused=z.heldLeft!=null?z.heldLeft:null;
  if(z.phase!=='intro')S.t0=t;
  S.memEnd=z.phase==='memorize'?t+(z.memLeft||0):null;S.deadline=z.deadLeft!=null?t+z.deadLeft:null;
  if(z.playMs!=null)S.playStart=t-z.playMs;log('restore',{phase:z.phase,memLeft:z.memLeft,deadLeft:z.deadLeft});
  /* Phase 28.7-2 보완: 기억·풀이 복구는 만들어지는 순간(t)부터 멈춘다. 남은 시간·진행 시간과 멈춘 시각(hold)이 같은 t 를 쓰므로
     화면을 그리는 동안(세션 생성 → '이어서 하기' 문) 흐른 시간이 남은 시간에서 빠지지 않는다. 화면이 다시 pause 를 불러도 무시된다 */
  if(S.phase==='memorize'||S.phase==='play'){hold=t;S.paused=true;S.pauses++;log('pause',{why:'restore',phase:S.phase})}}
 S.summary=()=>({id,result:S.result,reason:S.reason,score:S.score,goal:S.goal,correct:S.correct,wrong:S.wrong,lives:S.lives,attempts:S.attempts,wrongLeft:S.wrongLeft,itemLeft:S.itemLeft,undoLeft:S.undoLeft,round:S.round,retries:S.retries,waits:S.waits|0,added:S.added,
  pausedMs:S.pausedMs,pauses:S.pauses,playMs:S.playStart==null?0:Math.max(0,(S.endAt||now())-S.playStart-playPaused)});
 return S}

/* 기존 전투 엔진과의 결과 계약: battle.playerAttack 은 'success'|'fail'|'timeout' 만 받는다.
   도전 포기는 실패로 넘긴다 (기존 실패 규칙: 불발 75%·약한 공격 25% 그대로) */
function toBattle(res){return res==='success'?'success':res==='timeout'?'timeout':'fail'}

/* ---------- 정리 도우미: 화면이 쓰는 타이머·이벤트·애니메이션을 한곳에 모아 한 번에 정리 ---------- */
function createScope(env){env=env||(typeof window!=='undefined'?window:globalThis);const list=[];let dead=false,paused=false;
 /* Phase 27.6: 일시정지 가능 — timeout 은 남은 시간을 보존했다가 재개 때 다시 걸고, interval·raf 는 멈춘 동안 부르지 않는다. 자식 범위(child)도 함께 멈춘다 */
 const tnow=()=>Date.now(),timers=new Set();let kids=[];
 const S={get disposed(){return dead},get size(){return list.length},get paused(){return paused},
  on(el,ev,fn,opt){if(dead)return ()=>{};el.addEventListener(ev,fn,opt);const off=()=>el.removeEventListener(ev,fn,opt);list.push(off);return off},
  timeout(fn,ms){if(dead)return 0;const r={remain:Math.max(0,+ms||0),due:0,h:0};
   r.arm=()=>{r.due=tnow()+r.remain;r.h=env.setTimeout(()=>{r.h=0;r.fired=true;timers.delete(r);if(!dead)fn()},r.remain)};
   /* Phase 27.7: 남은 시간 조회 (복구 저장용). 끝났거나 정리된 예약은 null */
   r.left=()=>r.fired||r.dead?null:r.h?Math.max(0,r.due-tnow()):r.remain;
   timers.add(r);if(!paused)r.arm();list.push(()=>{if(r.h)env.clearTimeout(r.h);r.h=0;r.dead=true;timers.delete(r)});return r},
  interval(fn,ms){if(dead)return 0;const t=env.setInterval(()=>{if(!dead&&!paused)fn()},ms);list.push(()=>env.clearInterval(t));return t},
  raf(fn){if(dead||!env.requestAnimationFrame)return 0;let id=0;const loop=ts=>{if(dead)return;if(paused||fn(ts)!==false)id=env.requestAnimationFrame(loop)};id=env.requestAnimationFrame(loop);list.push(()=>env.cancelAnimationFrame(id));return ()=>env.cancelAnimationFrame(id)},
  add(fn){if(dead){fn();return}list.push(fn)},
  child(){const c=createScope(env);if(dead){c.dispose();return c}kids=kids.filter(k=>!k.disposed);kids.push(c);if(paused)c.pause();list.push(()=>c.dispose());return c},
  pause(){if(dead||paused)return false;paused=true;timers.forEach(r=>{if(r.h){env.clearTimeout(r.h);r.h=0;r.remain=Math.max(0,r.due-tnow())}});kids.forEach(k=>k.pause());return true},
  resume(){if(dead||!paused)return false;paused=false;timers.forEach(r=>{if(!r.h)r.arm()});kids.forEach(k=>k.resume());return true},
  dispose(){if(dead)return false;dead=true;while(list.length){try{list.pop()()}catch(e){}}return true}};
 return S}

/* 문제 만들기 (구현된 게임): 기존과 같은 방식으로 검증 통과 + 최근 서명 피하기. 이력은 hist[id] (네임스페이스 키) */
const RECENT=30;
/* 시도는 opt.tries(기본 60)번까지만 — 후보가 부족해도 무한 반복하지 않는다. 실패하면 오류 (이력은 건드리지 않음) */
function makeProblem(id,cf,opt){opt=opt||{};const commit=opt.commit!==false;const m=implOf(id);if(!m||typeof m.gen!=='function')throw new Error('구현되지 않은 게임: '+id);
 const r=opt.rng||RNG.sys,hist=opt.hist||{},recent=Array.isArray(hist[id])?hist[id]:[],last=recent[recent.length-1],tries=opt.tries||60;let best=null;const stats={tries:0,invalid:0,repeat:0};
 for(let t=0;t<tries;t++){stats.tries++;let p;try{p=m.gen(cf,r)}catch(e){stats.invalid++;continue}if(!p){stats.invalid++;continue}p.game=id;p.cfg=cf;
  if(typeof m.valid==='function'&&!m.valid(p)){stats.invalid++;continue}if(p.sig!=null&&p.sig===last){stats.repeat++;continue}if(!best)best=p;if(p.sig!=null&&recent.includes(p.sig)){stats.repeat++;continue}best=p;break}
 /* 생성 실패 대비: 같은 프로필(게임·나이·등급)로 미리 검증해 둔 문제 시드(mg2-bank.js)에서 다시 만든다. 난이도를 낮추지 않는다 */
 if(!best&&!opt.noFallback){const fb=fallbackProblem(id,cf,m,recent);if(fb){best=fb;stats.fallback=1;stats.fallbackSeed=fb.fallbackSeed}}
 if(!best){const e=new Error('문제를 만들지 못했어요: '+id);e.stats=stats;throw e}
 best.stats=stats;if(commit)commitProblem(hist,id,best);return best}
function bankOf(){return isNode?(()=>{try{return require('./mg2-bank.js')}catch(e){return null}})():((root.BP2||{}).MG2BANK||null)}
function fallbackProblem(id,cf,m,recent){const B=bankOf();if(!B||!B.seeds)return null;const L=B.seeds[cf.id+'|'+cf.age+'|'+cf.tier]||[];let any=null;
 for(const seed of L){let p=null;try{p=m.gen(cf,RNG.seeded(seed))}catch(e){continue}if(!p)continue;p.game=id;p.cfg=cf;if(typeof m.valid==='function'&&!m.valid(p))continue;p.fallbackSeed=seed;if(!any)any=p;if(p.sig==null||!recent.includes(p.sig))return p}
 return any}
/* 2026-12-15 옛 저장 읽기 어댑터: 저장해 둔 '아직 시작하지 않은' 출제가 지금 난이도표·규칙과 맞는지. 기존 8종 id·옛 매개변수 문제는 false → 호출한 쪽이 새로 출제 (저장 데이터를 지우지 않고 그 예약만 바꿈) */
function compatible(prep){try{if(!prep||typeof prep.game!=='string'||!prep.game.startsWith(NS)||!prep.problem)return false;const m=implOf(prep.game);if(!m)return false;const cf=config(prep.game,prep.age,prep.tier);
 const p=Object.assign({},prep.problem,{game:prep.game,cfg:cf});return typeof m.valid!=='function'||!!m.valid(p)}catch(e){return false}}
function commitProblem(hist,id,p){if(!hist||!p||p.sig==null)return;if(!Array.isArray(hist[id]))hist[id]=[];const r=hist[id];r.push(p.sig);while(r.length>RECENT)r.shift()}
/* Phase 27.5-3: 한 번에 준비 — 난이도 → 문제 생성·검증 → 실행 규칙. 모두 성공한 뒤에만 출제 이력(문제 서명·직전 게임)을 기록한다.
   어느 단계든 실패하면 오류 (e.stage = 'config'|'problem'|'rules'), 이력은 그대로 → 호출하는 쪽은 스킬 사용을 되돌린다 */
function prepare(id,age,tier,opt){opt=opt||{};let stage='config';
 try{const cf=config(id,age,tier);stage='problem';const p=makeProblem(id,cf,{rng:opt.rng,hist:opt.hist,tries:opt.tries,commit:false});
  stage='rules';const rules=rulesOf(id,cf,p);if(!rules||typeof rules!=='object')throw new Error('실행 규칙 없음: '+id);
  commitProblem(opt.hist,id,p);markPicked(opt.hist,id);return {cfg:cf,problem:p,rules}}
 catch(e){e.stage=e.stage||stage;throw e}}

const API={NS,AGES,TIERS,TIER_N,LIST,NAMES_V2,nameOf,ids,get,implOf,ageKey,tierKey,isImplemented,register,registerFixture,clearFixtures,config,allConfigs,
 candidates,pick,markPicked,histOf,RETIRED,LIVE,readiness,liveEnabled,rulesOf,createSession,toBattle,createScope,makeProblem,commitProblem,fallbackProblem,compatible,prepare,RECENT};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).MG2=API;
})(typeof window!=='undefined'?window:globalThis);
