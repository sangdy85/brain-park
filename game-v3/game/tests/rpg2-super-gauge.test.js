// 초필살기 게이지 v2 (3차 확정 + 시험 획득 정책): 획득·사용·왕국 초기화·판정 중복 방지(60개 창의 한계와 보완)
'use strict';
const {check,done}=require('./_util');
const SG0=require('../rpg2/super-gauge.js');
// 4차: 사건에 저장 안 전투 순번(seq)이 필요하다. 시험 환경처럼 전투 ID 가 처음 나올 때 순번을 정해 붙인다 (명시하면 그 값)
const SEQ=new Map();const seqOf=b=>{if(!SEQ.has(b))SEQ.set(b,SEQ.size+1);return SEQ.get(b)};
const withSeq=e=>e&&typeof e==='object'&&typeof e.bid==='string'&&e.seq===undefined?Object.assign({seq:seqOf(e.bid)},e):e;
const SG=Object.assign({},SG0,{event:(s,e,G)=>SG0.event(s,withSeq(e),G),eventWindowOnly:(s,e,G)=>SG0.eventWindowOnly(s,withSeq(e),G)});
const J=JSON.stringify,cp=x=>JSON.parse(J(x));
let clock=Date.parse('2026-12-12T10:00:00Z');const bid=()=>'bt'+(clock+=1000).toString(36)+'q';
const run=(s,evs,f)=>{for(const e of evs)s=(f||SG.event)(s,e).state;return s};

// ---- 획득 (시험 정책) ----
{const b=bid();let s=SG.create2();
 const g=e=>{const r=SG.event(s,e);s=r.state;return r.delta};
 check(g({bid:b,n:1,kind:'atk',result:'success'})===10,'공격 미니게임 성공 +10');
 check(g({bid:b,n:2,kind:'atk',result:'success',crit:true})===15,'크리 +5 추가 (공격 턴당 1번: 사건 하나에 한 번만 더함)');
 check(g({bid:b,n:3,kind:'atk',result:'fail'})===0&&g({bid:b,n:4,kind:'atk',result:'weak'})===0,'실패·약한 공격 0');
 check(g({bid:b,n:5,kind:'def',tier:'great'})===8,'방어 성공 +8');
 check(g({bid:b,n:6,kind:'def',tier:'evade'})===12,'완전 회피 +12 (방어 성공 +8 과 중복 없음)');
 check(['fail','slight','normal','good'].every((t,i)=>g({bid:b,n:7+i,kind:'def',tier:t})===0),'그 밖의 방어 0');
 check(s.g===45,'합계 45');
 for(let i=0;i<10;i++)g({bid:b,n:11+i,kind:'atk',result:'success'});check(s.g===100,'최대 100 에서 멈춤')}
// ---- 사용 ----
{const b=bid();let s=SG.create2();s=run(s,Array.from({length:9},(_,i)=>({bid:b,n:i+1,kind:'atk',result:'success'})));
 check(s.g===90&&!SG.canUse2(s)&&SG.event(s,{bid:b,n:10,kind:'super',result:'success'}).why==='gauge','90 에서는 사용 불가');
 s=SG.event(s,{bid:b,n:10,kind:'atk',result:'success'}).state;check(SG.canUse2(s),'100 에서 사용 가능');
 const ok=SG.event(s,{bid:b,n:11,kind:'super',result:'success'});check(ok.state.g===0&&ok.used===100,'성공: 100 소모, 초필살기 자체 획득 0');
 const f=SG.event(s,{bid:b,n:11,kind:'super',result:'fail'});check(f.state.g===50&&f.used===50,'실패: 50 소모');
 const w=SG.event(s,{bid:b,n:11,kind:'super',result:'weak'});check(w.state.g===50,'약한 공격도 실패 (50)');
 check(!SG.canUse2(f.state),'실패 뒤 50: 바로 다시 못 씀')}
// ---- 전투 사이 유지, 왕국 초기화 ----
{let s=SG.create2();const b1=bid(),b2=bid();s=run(s,[{bid:b1,n:1,kind:'atk',result:'success'},{bid:b1,n:2,kind:'def',tier:'evade'}]);
 s=SG.event(s,{bid:b2,n:1,kind:'atk',result:'success'}).state;check(s.g===32,'사냥 중 다음 전투로 게이지 유지 (22 → 32)');
 const k=SG.kingdom(s);check(k.ok&&k.state.g===0&&k.state.done.length===3,'왕국 복귀: 0 으로, 판정 기록은 유지');
 const again=SG.event(k.state,{bid:b2,n:1,kind:'atk',result:'success'});check(again.dup&&again.state.g===0,'복귀 뒤 옛 판정 재실행: 다시 쌓이지 않음')}
// ---- 중복 방지 ----
{const b=bid();let s=SG.create2();s=SG.event(s,{bid:b,n:1,kind:'atk',result:'success'}).state;
 const d1=SG.event(s,{bid:b,n:1,kind:'atk',result:'success'});check(d1.dup&&d1.state.g===10,'같은 판정 다시: 0');
 const d2=SG.event(cp(s),{bid:b,n:1,kind:'atk',result:'success',crit:true});check(d2.dup&&d2.state.g===10,'저장·새로고침 뒤 같은 판정 (결과를 바꿔 보내도): 0');
 // 다중 탭: 두 창이 같은 판정을 잠금 안에서 차례로 반영 (각자 최신 저장을 다시 읽음)
 let saved=J(s);const tab=()=>{const st=JSON.parse(saved);const r=SG.event(st,{bid:b,n:2,kind:'def',tier:'great'});saved=J(r.state);return r.delta};
 check(tab()+tab()===8&&JSON.parse(saved).g===18,'다중 탭: 같은 판정은 한 번만 (+8)');
 // 전투 복구: 반영 전 꺼짐 → 이전 상태에 다시 반영 1번, 반영 뒤 꺼짐 → 0번
 const pre=cp(s),r1=SG.event(pre,{bid:b,n:2,kind:'atk',result:'success'}),r2=SG.event(r1.state,{bid:b,n:2,kind:'atk',result:'success'});
 check(r1.delta===10&&r2.dup,'전투 복구: 꺼진 시점과 상관없이 1번');
 // 초필살기 소모 복구
 let t=SG.create2();const bb=bid();t=run(t,Array.from({length:10},(_,i)=>({bid:bb,n:i+1,kind:'atk',result:'success'})));
 const u1=SG.event(t,{bid:bb,n:11,kind:'super',result:'fail'}),u2=SG.event(cp(u1.state),{bid:bb,n:11,kind:'super',result:'fail'});
 check(u1.state.g===50&&u2.dup&&u2.state.g===50,'초필살기 소모: 새로고침·복구 뒤 다시 빼지 않음')}
// ---- 60개 창만으로는 부족 (검증) → 판정 번호·전투 시각으로 보완 ----
{const b=bid();const evs=Array.from({length:70},(_,i)=>({bid:b,n:i+1,kind:i%2?'def':'atk',result:'fail',tier:'normal'}));
 evs[0]={bid:b,n:1,kind:'atk',result:'success'};
 let w=run(SG.create2(),evs,SG.eventWindowOnly),v=run(SG.create2(),evs);
 const wr=SG.eventWindowOnly(w,evs[0]),vr=SG.event(v,evs[0]);
 check(w.done.length===60&&!wr.dup&&wr.state.g===w.g+10,'60개 창만: 61번째 전 판정 재실행이 다시 +10 (창 밖은 못 막음)');
 check(vr.dup&&vr.why==='seq'&&vr.state.g===v.g,'v2: 같은 전투의 지난 판정 번호라 거부');
 // 다른 전투 25개 뒤 오래된 전투의 판정 재실행
 let s=SG.create2();const old=bid();s=SG.event(s,{bid:old,n:1,kind:'atk',result:'success'}).state;
 for(let k=0;k<25;k++){const x=bid();for(let n=1;n<=3;n++)s=SG.event(s,{bid:x,n,kind:'atk',result:'fail'}).state}
 const ro=SG.event(s,{bid:old,n:2,kind:'atk',result:'success'});
 check(s.battles.length===SG.BATTLE_KEEP&&!s.battles.some(x=>x.bid===old),'전투 목록은 최근 20개만');
 check(ro.dup&&ro.why==='old'&&ro.state.g===s.g,'목록 밖 오래된 전투의 판정: 저장 전투 순번으로 거부');
 const nb=bid();const rn=SG.event(s,{bid:nb,n:1,kind:'atk',result:'success'});check(!rn.dup&&rn.delta===10,'새 전투는 정상 반영')}
// ---- 백업 복원: 예전 상태로 돌아가면 그 뒤 판정은 다시 반영될 수 있음 (본 저장과 같이 되돌아가므로 일관), 같은 판정 두 번은 없음 ----
{const b=bid();let s=SG.create2();s=SG.event(s,{bid:b,n:1,kind:'atk',result:'success'}).state;const backup=J(s);
 s=SG.event(s,{bid:b,n:2,kind:'atk',result:'success'}).state;const live=s.g;
 let r=JSON.parse(backup);r=SG.event(r,{bid:b,n:2,kind:'atk',result:'success'}).state;r=SG.event(r,{bid:b,n:2,kind:'atk',result:'success'}).state;
 check(r.g===live,'백업 복원 뒤 같은 판정 재실행: 복원 전과 같은 값 (중복 증가 없음)')}
// ---- 잘못된 입력 ----
{const s=SG.create2();check(!SG.event(s,{bid:'x',n:1,kind:'atk'}).ok&&!SG.event(s,{bid:bid(),n:0,kind:'atk'}).ok&&!SG.event({v:2,g:101,done:[],battles:[]},{bid:bid(),n:1,kind:'atk'}).ok,'잘못된 전투 ID·번호·상태 거부');
 check(J(s)===J(SG.create2()),'입력 상태 불변')}
done('초필살기 게이지');
