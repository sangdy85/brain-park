/* 두뇌 RPG · Phase 28.7-3A-1 장비 정산 저장 기반 (equipment ledger)
   확정 정책: D1~D7 (docs/rpg2-phase28-7-3a0-d1-storage-options.md 13·14절), N1~N10, P1~P8.
   - 정산 원본(판매·상자 개봉)은 IndexedDB 'brainpark-rpg2-ledger' 에 둔다 (D1). 캐릭터·전투·백업은 localStorage 그대로.
   - 레코드 {id, seq, kind:'sell'|'box', sid, st:'pend'|'done', uid, gold, mv, item, at, sum, h}
       id   : 정산 ID ('sell:'+uid, 'box:'+bid). 같은 ID 는 add() 로만 넣어 덮어쓰지 않는다 (ConstraintError → 거래 취소)
       seq  : 정산 순번 (1부터, 빈 번호 없음)   sum: 바뀌지 않는 내용의 무결성 값   h: 연쇄 값 = hash(이전 h | sum)
     메타 {k:'meta', v, sid, seq, last, h} — 마지막 정산의 순번·ID·연쇄 값.
   - 캐릭터 본 저장의 d.led = {v, sid, seq, last, h, sold, opened, persist} (D3·D4). sold·opened 는 무손실 압축 사본 (판매 uid·개봉 bid 목록).
   - 두 저장소 사이 원자성은 가정하지 않는다. 순서: pend 기록(완료 확인) → 본 저장(백업 포함) → done. 끊기면 다음 대조에서 연쇄 값이 맞을 때만 앞으로 완료.
   - 손상·유실·sid 불일치·연쇄 불일치: 원본 보존, 자동 초기화·금액 추정·불완전 재구성 없음, 장비 지급·판매·개봉·복원 차단 (D6).
   3A-1 보완 (2026-12-12 승인 F1~F4):
   - F1 모든 IDB 쓰기 트랜잭션은 SAVE.settle 의 ctx 로 열고 추적한다 (wtx). 시간 초과 뒤에는 새 쓰기를 만들지 않고, 남은 쓰기는 끝남·취소를 확인한 뒤 잠금이 풀린다. 공유 상태(env.state·env.verified)도 거래가 살아 있을 때만 바꾼다.
   - F2 사본 형식 2 (S2·O2): 종류·버전·개수·접두어표·본문 전체에 해시, 개수 = 항목 수, 복원 때 정규 표기·중복 검사. 형식 1 은 정산 원본과 전체 대조가 맞을 때만 2 로 바꾼다.
   - F3 골드·장비·done 표시 전에 무결성 확인: 이 세션에 한 읽기 트랜잭션으로 한 전체 검증(또는 검증 지점부터 이어진 연쇄 확인)이 통과해야 한다. 레코드 수 = 메타 순번도 매번 확인.
   - F4 메타가 없고 레코드·격리 기록이 남아 있으면 차단. 메타 생성은 같은 트랜잭션에서 레코드·격리 기록이 없음을 확인한 뒤에만.
   이 단계에서는 실제 게임 화면·장비 기능에 연결하지 않는다. 검사 전용 경로(검사가 직접 불러 씀)에서만 쓴다.
   운영 저장 형식(sf)은 바꾸지 않는다 (sf:2 활성화 없음). 해시는 손상 검출용이며 암호학적 보증이 아니다. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const V=1,DB='brainpark-rpg2-ledger',GENESIS='0';
const NOTICE={sold:5000,bag:500};          // N1·N6 안내 기준 (기록은 보존, 보유 제한 없음)
const LS_LIMIT=4900000;                     // localStorage 보수적 한도 (Chromium 실측 약 4,980,783자, 브라우저별 다름)
const ID_RE=/^[A-Za-z0-9_.:-]{1,96}$/;      // 정산·장비 ID 문자 (사본 구분자 ',' ';' 를 쓰지 않음)

/* ---------- 해시 (64비트, 두 갈래 FNV 변형. 손상 검출용) ---------- */
function hash64(str){str=String(str);let a=0x811c9dc5,b=0x9e3779b9^str.length;
 for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);a=Math.imul(a^c,0x01000193)>>>0;b=Math.imul(b^c,0x5bd1e995)>>>0;b^=b>>>15}
 a=Math.imul(a^(a>>>16),0x85ebca6b)>>>0;b=Math.imul(b^(b>>>13),0xc2b2ae35)>>>0;
 return ('0000000'+a.toString(16)).slice(-8)+('0000000'+b.toString(16)).slice(-8)}
/* 정해진 순서의 직렬화 (객체 키 정렬) */
function canonJSON(x){if(x===null||typeof x!=='object')return JSON.stringify(x===undefined?null:x);
 if(Array.isArray(x))return '['+x.map(canonJSON).join(',')+']';
 return '{'+Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonJSON(x[k])).join(',')+'}'}
/* 바뀌지 않는 내용 (st 는 pend→done 으로 바뀌므로 제외) */
const sumOf=r=>hash64(canonJSON([V,r.id,r.seq,r.kind,r.sid,r.uid,r.gold==null?null:r.gold,r.mv==null?null:r.mv,r.at,r.item==null?null:r.item]));
const chainOf=(prevH,sum)=>hash64(prevH+'|'+sum);

/* ---------- 고유 ID (128비트 이상, crypto.getRandomValues) ---------- */
function rand128(cr){cr=cr||root.crypto;if(!cr||typeof cr.getRandomValues!=='function')throw Object.assign(new Error('no crypto'),{why:'crypto'});
 const u=new Uint8Array(16);cr.getRandomValues(u);return Array.from(u,x=>('0'+x.toString(16)).slice(-2)).join('')}
const newSid=cr=>rand128(cr);                                  // 32자 16진 (128비트)
const newUid=(src,cr)=>'e:'+(src||'k')+':'+rand128(cr);        // 장비 uid (무작위 생성 경로용)
const sellId=uid=>'sell:'+uid,boxId=bid=>'box:'+bid,boxUid=bid=>'e:box:'+bid;

/* ---------- 무손실 사본 (D3): '<종류>2;개수;해시;|접두어|접두어…;항목,항목,…' (S = 판매 uid, O = 개봉 상자 bid) ----------
   - 각 ID 를 마지막 ':' 까지의 접두어와 나머지로 나눠 접두어는 표에 한 번만 둔다. 나머지가 32자 소문자 16진(128비트)이면 22자 base64url 로 묶는다 ('~'),
     아니면 그대로 ('='). 항목 = 접두어 번호(36진) + '~'|'=' + 값. ID → 항목은 일대일이라 복원 결과가 원래 목록과 완전히 같다 (순서 포함).
   - 형식 2 (3A-1 F2): 해시 = hash64('<종류>2;개수;접두어표;본문') — 머리말(종류·버전·개수·접두어표)까지 덮는다. 빠른 확인은 해시와 '개수 = 본문 항목 수'.
     전체 복원은 정규 표기(같은 ID 의 다른 표기 거부)·중복·문자 규칙까지 본다.
   - 형식 1 (예전: 해시가 본문만) 은 빠른 경로에서 쓰지 않는다 ('legacy'). 정산 원본과 전체 대조가 맞을 때만 형식 2 로 다시 쓴다 (reconcileIn). 손상된 형식 1 을 고쳐 쓰지 않는다.
   - 모르는 형식 버전·다른 종류·손상·중복을 구분해 알린다. 지우는 기능은 없다 (추가만) */
const CV=2;
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';const B64I=new Int16Array(128).fill(-1);for(let i=0;i<64;i++)B64I[B64.charCodeAt(i)]=i;
const HX='0123456789abcdef';const HXI=new Int16Array(128).fill(-1);for(let i=0;i<16;i++)HXI[HX.charCodeAt(i)]=i;
function hexToB64(h){let o='';let acc=0,bits=0;for(let i=0;i<32;i++){acc=(acc<<4)|HXI[h.charCodeAt(i)];bits+=4;if(bits>=6){bits-=6;o+=B64[(acc>>bits)&63];acc&=(1<<bits)-1}}
 if(bits)o+=B64[(acc<<(6-bits))&63];return o}   // 128비트 = 21자 + 2비트 → 22자
function b64ToHex(s){if(s.length!==22)return null;let o='',acc=0,bits=0;for(let i=0;i<22;i++){const c=s.charCodeAt(i),v=c<128?B64I[c]:-1;if(v<0)return null;acc=(acc<<6)|v;bits+=6;
  while(bits>=4&&o.length<32){bits-=4;o+=HX[(acc>>bits)&15];acc&=(1<<bits)-1}}
 return o.length===32&&acc===0?o:null}
const HEX32=/^[0-9a-f]{32}$/;
function head(str){const p1=str.indexOf(';'),p2=str.indexOf(';',p1+1),p3=str.indexOf(';',p2+1),p4=str.indexOf(';',p3+1);
 if(p1<2||p2<0||p3<0||p4<0)return null;const tv=/^([A-Z])(\d+)$/.exec(str.slice(0,p1));if(!tv)return null;
 const cnt=str.slice(p1+1,p2),hs=str.slice(p2+1,p3);if(!/^(0|[1-9]\d*)$/.test(cnt)||!/^[0-9a-f]{16}$/.test(hs))return null;
 const pre=str.slice(p3+1,p4);if(pre!==''&&pre[0]!=='|')return null;return {tag:tv[1],ver:+tv[2],cntRaw:cnt,count:+cnt,hash:hs,preRaw:pre,pre:pre.split('|').slice(1),body:str.slice(p4+1)}}
const hashV2=(tag,cnt,preRaw,body)=>hash64(tag+CV+';'+cnt+';'+preRaw+';'+body);
function countEnts(body){if(body==='')return 0;let n=1,i=-1;while((i=body.indexOf(',',i+1))>=0)n++;return n}
/* 빠른 확인 (풀지 않음). 같은 문자열을 거듭 확인할 때(한 거래 안의 대조·검사·반영) 다시 계산하지 않도록 마지막 결과를 기억한다 (내용 전체가 같을 때만) */
const memo={S:null,O:null};
function checkIds(str,tag,o){tag=tag||'S';const legacy=!!(o&&o.legacy);if(str==null||str==='')return {ok:true,count:0};if(typeof str!=='string')return {ok:false,why:'type'};
 const mm=memo[tag];if(mm&&mm.str===str&&mm.legacy===legacy)return mm.r;const r=checkIds0(str,tag,legacy);if(r.ok&&(tag==='S'||tag==='O'))memo[tag]={str,legacy,r};return r}
function checkIds0(str,tag,legacy){
 const h=head(str);if(!h){const v=/^([A-Z])(\d+);/.exec(str);return v&&v[1]===tag&&v[2]!=='1'&&v[2]!==String(CV)?{ok:false,why:'version',ver:+v[2]}:{ok:false,why:'corrupt'}}
 if(h.tag!==tag)return {ok:false,why:'tag'};
 if(h.ver===1){if(!legacy)return {ok:false,why:'legacy',ver:1};
  if(hash64(h.body)!==h.hash)return {ok:false,why:'corrupt'};if(countEnts(h.body)!==h.count)return {ok:false,why:'corrupt'};return {ok:true,count:h.count,h,legacy:true}}
 if(h.ver!==CV)return {ok:false,why:'version',ver:h.ver};
 if(hashV2(tag,h.cntRaw,h.preRaw,h.body)!==h.hash)return {ok:false,why:'corrupt'};
 if(countEnts(h.body)!==h.count)return {ok:false,why:'corrupt'};return {ok:true,count:h.count,h}}
function entOf(id,pre,pi){const k=id.lastIndexOf(':')+1,px=id.slice(0,k),rest=id.slice(k);let n=pi?pi.get(px):pre.indexOf(px);let add=null;
 if(n===undefined||n<0){n=pre.length;add=px}return {ent:n.toString(36)+(HEX32.test(rest)?'~'+hexToB64(rest):'='+rest),add}}
const hasEnt=(body,e)=>body===e||body.startsWith(e+',')||body.endsWith(','+e)||body.indexOf(','+e+',')>=0;
function build(tag,count,pre,body){const pr=pre.map(x=>'|'+x).join(''),c=String(count);return tag+CV+';'+c+';'+hashV2(tag,c,pr,body)+';'+pr+';'+body}
function encodeIds(ids,tag){tag=tag||'S';if(!Array.isArray(ids))throw Object.assign(new Error('ids'),{why:'type'});
 const seen=new Set(),pre=[],pi=new Map(),ents=[];
 for(const id of ids){if(typeof id!=='string'||!ID_RE.test(id))throw Object.assign(new Error('bad id '+id),{why:'id',id});if(seen.has(id))throw Object.assign(new Error('dup '+id),{why:'dup',id});seen.add(id);
  const e=entOf(id,pre,pi);if(e.add!=null){pi.set(e.add,pre.length);pre.push(e.add)}ents.push(e.ent)}
 return build(tag,ids.length,pre,ents.join(','))}
/* 전체 복원: 해시·개수 + 항목마다 정규 표기(복원한 ID 를 다시 묶으면 같은 항목)·ID 문자·중복. o.legacy 면 형식 1 도 읽는다 (전체 대조·변환용) */
function decodeIds(str,tag,o){tag=tag||'S';const c=checkIds(str,tag,o);if(!c.ok)return c;if(!c.h)return {ok:true,ids:[],empty:true};const h=c.h;
 const ents=h.body===''?[]:h.body.split(','),ids=new Array(ents.length);const pi=new Map();h.pre.forEach((x,i)=>{if(!pi.has(x))pi.set(x,i)});
 for(let i=0;i<ents.length;i++){const e=ents[i];const j=e.search(/[~=]/);if(j<1)return {ok:false,why:'corrupt'};const n=parseInt(e.slice(0,j),36);if(!(n>=0&&n<h.pre.length))return {ok:false,why:'corrupt'};
  let rest=e.slice(j+1);if(e[j]==='~'){rest=b64ToHex(rest);if(rest==null)return {ok:false,why:'corrupt'}}const id=h.pre[n]+rest;
  if(!ID_RE.test(id))return {ok:false,why:'corrupt',id};if(entOf(id,h.pre,pi).ent!==e)return {ok:false,why:'encoding',at:i};ids[i]=id}
 if(ids.length!==h.count)return {ok:false,why:'corrupt'};
 const seen=new Set();for(const id of ids){if(seen.has(id))return {ok:false,why:'dup',id};seen.add(id)}
 return {ok:true,ids,legacy:!!c.legacy}}
/* 있는지 (풀지 않고 항목 검색) / 하나 추가 (중복이면 거부). 형식 2 의 빠른 확인을 통과한 사본에만 */
function hasId(str,id,tag){const c=checkIds(str,tag);if(!c.ok)return null;if(!c.h)return false;const e=entOf(id,c.h.pre);return e.add!=null?false:hasEnt(c.h.body,e.ent)}
function appendId(str,id,tag){tag=tag||'S';if(typeof id!=='string'||!ID_RE.test(id))return {ok:false,why:'id'};const c=checkIds(str,tag);if(!c.ok)return c;
 if(!c.h)return {ok:true,str:encodeIds([id],tag)};const h=c.h;const e=entOf(id,h.pre);if(e.add==null&&hasEnt(h.body,e.ent))return {ok:false,why:'dup'};
 const pre=e.add!=null?h.pre.concat([e.add]):h.pre;return {ok:true,str:build(tag,h.count+1,pre,h.body===''?e.ent:h.body+','+e.ent)}}

/* ---------- 본 저장의 정산 표시 d.led ---------- */
function ledOf(d){return d&&d.led&&typeof d.led==='object'?d.led:null}
/* 3차 보완 (E1): 본 저장 사본(판매·개봉 표시) 지문. 같은 순번에서 사본만 바뀌면 관문이 'same' 으로 넘기지 않는다 */
const cpOf=L=>L?hash64(String(L.sold)+'|'+String(L.opened)):null;
function bindNew(d,sid){if(ledOf(d))return false;d.led={v:V,sid,seq:0,last:null,h:GENESIS,sold:'',opened:''};return true}
/* 레코드 하나를 본 저장에 반영 (순수 함수). 앞 레코드와 연쇄가 맞아야 한다 (호출 쪽이 verifyChain 으로 먼저 확인)
   판매: 사본에 uid 추가, 가방에서 제거, 기록된 금액 1번. 개봉: 사본에 bid 추가, 판 장비가 아니고 가방에 없으면 기록된 장비 객체를 그대로 넣음 */
/* 4차: 기록 반영과 같은 본 저장 쓰기 안에서 부가 기록(예: 시험 왕국 수입 기록)을 남기는 선택 연결. 같은 쓰기라 사이에서 끊겨도 어긋나지 않고, 대조(재반영) 때도 다시 불린다. 멱등이어야 한다 */
function onApplied(env,d,r){if(env&&typeof env.onApply==='function')env.onApply(d,r)}
function applyRec(d,r){const L=ledOf(d);if(!L)return {ok:false,why:'unbound'};
 if(r.seq!==L.seq+1||chainOf(L.h,r.sum)!==r.h)return {ok:false,why:'chain'};
 if(!Array.isArray(d.bag))d.bag=[];
 if(r.kind==='sell'){if(!Number.isInteger(r.gold)||r.gold<0)return {ok:false,why:'gold'};
  const a=appendId(L.sold,r.uid,'S');if(!a.ok)return {ok:false,why:a.why==='dup'?'dup-sold':'copy-'+a.why};
  d.bag=d.bag.filter(it=>!(it&&it.uid===r.uid));d.gold=(Number.isFinite(d.gold)?d.gold:0)+r.gold;L.sold=a.str}
 else if(r.kind==='box'){const bid=r.id.slice(4);const a=appendId(L.opened,bid,'O');if(!a.ok)return {ok:false,why:a.why==='dup'?'dup-opened':'copy-'+a.why};
  const sold=hasId(L.sold,r.uid,'S');if(sold==null)return {ok:false,why:'copy-corrupt'};
  if(!sold&&!d.bag.some(it=>it&&it.uid===r.uid))d.bag.push(JSON.parse(JSON.stringify(r.item)));
  L.opened=a.str}
 else return {ok:false,why:'kind'};
 L.seq=r.seq;L.last=r.id;L.h=r.h;return {ok:true}}
/* 연쇄 확인 (순수): prev={seq,h} 다음부터 recs 가 빈 번호 없이 이어지고, 각 레코드의 sum·h·sid 가 맞는지 */
function verifyChain(prev,recs,sid){let s=prev.seq,h=prev.h;
 for(const r of recs){if(!r||r.seq!==s+1)return {ok:false,why:'gap',at:s+1};if(r.sid!==sid)return {ok:false,why:'sid',at:r.seq};
  if(sumOf(r)!==r.sum)return {ok:false,why:'sum',at:r.seq,id:r.id};const nh=chainOf(h,r.sum);if(nh!==r.h)return {ok:false,why:'chain',at:r.seq,id:r.id};s=r.seq;h=nh}
 return {ok:true,seq:s,h}}
/* 빠른 대조 판정 (순수): 메타·미완료 수·레코드 수·본 저장 표시만으로. 개수만으로 판단하지 않는다 (sid·순번·마지막 ID·연쇄 값)
   x = 미완료 수(숫자) 또는 {pendN, recN}. recN(레코드 수)이 주어지면: 메타 없음 + 레코드 있음 → 차단(F4), 레코드 수 ≠ 메타 순번 → 차단(F3) */
function plan(meta,d,x){const o=x&&typeof x==='object'?x:{pendN:x||0};const pendN=o.pendN||0,recN=o.recN;const L=ledOf(d);let legacy=false;
 if(L){const a=checkIds(L.sold,'S',{legacy:true}),b=checkIds(L.opened,'O',{legacy:true});if(!a.ok)return {state:'block',why:'copy-'+a.why};if(!b.ok)return {state:'block',why:'copy-'+b.why};legacy=!!(a.legacy||b.legacy)}
 if(!meta){if(recN>0)return {state:'block',why:'meta-missing',recN};if(!L)return {state:'empty'};return L.seq>0?{state:'block',why:'ledger-missing'}:{state:'nometa'}}
 if(recN!=null&&recN!==meta.seq)return {state:'block',why:'count',recN,metaSeq:meta.seq};
 if(!L)return meta.seq>0?{state:'block',why:'sid-missing'}:{state:'unbound'};
 if(L.sid!==meta.sid)return {state:'block',why:'sid'};
 let r;
 if(L.seq===meta.seq)r=L.h===meta.h&&L.last===meta.last?(pendN?{state:'pend'}:{state:'ok'}):{state:'block',why:'diverged'};
 else if(L.seq<meta.seq)r={state:'behind',from:L.seq,to:meta.seq};
 else r={state:'block',why:'ledger-behind'};
 if(legacy&&r.state!=='block')r.legacy=true;return r}
/* 저장 공간 단계 (S1): u = (본 저장 3벌 + 그 밖의 같은 출처 저장) / 한도. 70·85·95% 안내, 남은 판매 추정 (항목당 약 25자) */
const SPACE_LEVELS=[95,85,70];
function spaceInfo(env,d){const ls=(env&&env.ls)||root.localStorage;let used=0;try{for(let i=0;i<ls.length;i++){const k=ls.key(i);used+=k.length+(ls.getItem(k)||'').length}}catch(e){return {ok:false,why:'ls-read'}}
 const limit=(env&&env.lsLimit)||LS_LIMIT;const main=JSON.stringify(d).length;const cur=(ls.getItem('brainpark-rpg2-v1')||'').length+(ls.getItem('brainpark-rpg2-backup-v1')||'').length;
 const other=Math.max(0,used-cur);const u=(3*main+other)/limit;const level=SPACE_LEVELS.find(x=>u*100>=x)||0;
 return {ok:true,u,level,remain:Math.max(0,Math.floor((limit-other-3*main)/3/25)),main,other,limit}}
const notices=(d,env)=>{const L=ledOf(d);const c=L?checkIds(L.sold,'S',{legacy:true}):null;const n=c&&c.ok?c.count:0;
 const r={sold:n>=NOTICE.sold,bag:Array.isArray(d&&d.bag)&&d.bag.length>=NOTICE.bag,soldN:n};if(env){const sp=spaceInfo(env,d);if(sp.ok){r.space=sp.level;r.spaceU=sp.u;r.remain=sp.remain}}return r};

/* ---------- IndexedDB ---------- */
const P=req=>new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)});
function done(t){return new Promise((ok,no)=>{t.oncomplete=()=>ok(true);t.onerror=()=>no(t.error||new Error('tx error'));t.onabort=()=>no(t.error||Object.assign(new Error('abort'),{name:'AbortError'}))})}
/* 연결: {db, closed, why}. 다른 창의 버전 변경·브라우저가 연결을 닫으면 closed 로 표시하고 이후 요청은 'closed' */
function open(idb,name){idb=idb||root.indexedDB;if(!idb)return Promise.resolve({ok:false,why:'noidb'});
 return new Promise(ok=>{let r;try{r=idb.open(name||DB,1)}catch(e){ok({ok:false,why:'open',error:String(e&&e.name||e)});return}
  r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'k'});
   if(!db.objectStoreNames.contains('rec')){const s=db.createObjectStore('rec',{keyPath:'id'});s.createIndex('seq','seq',{unique:true});s.createIndex('st','st')}
   if(!db.objectStoreNames.contains('quar'))db.createObjectStore('quar',{autoIncrement:true})};
  r.onsuccess=()=>{const db=r.result;const h={ok:true,db,closed:false,name:name||DB};db.onversionchange=()=>{h.closed=true;h.why='versionchange';try{db.close()}catch(e){}};db.onclose=()=>{h.closed=true;h.why='closed'};ok(h)};
  r.onerror=()=>ok({ok:false,why:'open',error:String(r.error&&r.error.name||r.error)});r.onblocked=()=>{}})}
function close(h){if(h&&h.db){h.closed=true;try{h.db.close()}catch(e){}}}
function tx(h,stores,mode){if(!h||!h.ok||h.closed)throw Object.assign(new Error('closed'),{why:'closed'});
 return mode==='readwrite'?h.db.transaction(stores,mode,{durability:'strict'}):h.db.transaction(stores,mode||'readonly')}
/* 쓰기 트랜잭션 (F1): 거래 ctx 가 있으면 같은 동기 구간에서 살아 있는지 확인하고 추적에 넣는다. 죽은 거래는 'stale' 예외 (새 쓰기 없음) */
function wtx(h,stores,ctx){if(ctx)ctx.check();const t=tx(h,stores,'readwrite');if(ctx&&typeof ctx.track==='function')ctx.track(t);return t}
async function readMeta(h){const t=tx(h,['meta']);return (await P(t.objectStore('meta').get('meta')))||null}
async function getRec(h,id){const t=tx(h,['rec']);return (await P(t.objectStore('rec').get(id)))||null}
async function pendList(h){const t=tx(h,['rec']);return (await P(t.objectStore('rec').index('st').getAll('pend'))).sort((a,b)=>a.seq-b.seq)}
async function pendCount(h){const t=tx(h,['rec']);return P(t.objectStore('rec').index('st').count('pend'))}
async function range(h,fromSeq,toSeq){const t=tx(h,['rec']);const K=root.IDBKeyRange;return (await P(t.objectStore('rec').index('seq').getAll(K.bound(fromSeq,toSeq,true,false)))).sort((a,b)=>a.seq-b.seq)}
async function allRecs(h){const t=tx(h,['rec']);return (await P(t.objectStore('rec').index('seq').getAll()))}
async function count(h){const t=tx(h,['rec']);return P(t.objectStore('rec').count())}
/* 격리 기록 중 해제되지 않은 것 (해제는 {resolve:true, keys:[…]} 기록을 추가하는 방식, 기존 기록은 지우지 않음) */
function unresolvedQ(vals,keys){const ok=new Set();vals.forEach(v=>{if(v&&v.resolve&&Array.isArray(v.keys))v.keys.forEach(k=>ok.add(k))});
 const out=[];vals.forEach((v,i)=>{if(!(v&&v.resolve)&&!ok.has(keys[i]))out.push({key:keys[i],v})});return out}
/* 한 읽기 트랜잭션으로 메타·격리·레코드 수·미완료 목록 (같은 시점) */
async function snap(h){const t=tx(h,['meta','quar','rec']);
 const [meta,qv,qk,recN,pend]=await Promise.all([P(t.objectStore('meta').get('meta')),P(t.objectStore('quar').getAll()),P(t.objectStore('quar').getAllKeys()),P(t.objectStore('rec').count()),P(t.objectStore('rec').index('st').getAll('pend'))]);
 return {meta:meta||null,recN,pend:pend.sort((a,b)=>a.seq-b.seq),quarN:qv.length,unresolved:unresolvedQ(qv,qk)}}
const guard=(fn,fail)=>function(){try{return fn.apply(this,arguments)}catch(e){fail(e)}};
/* 메타 만들기 (F4): 같은 쓰기 트랜잭션에서 메타가 없고, 레코드·격리 기록이 하나도 없을 때만. 이미 있으면 sid 가 같아야 함 */
async function initMeta(h,sid,ctx){const t=wtx(h,['meta','quar','rec'],ctx);const ms=t.objectStore('meta');let res=null;const fail=e=>{res={ok:false,why:'abort'};try{t.abort()}catch(x){}};
 const g=ms.get('meta');g.onsuccess=guard(()=>{const m=g.result;if(m){res=m.sid===sid?{ok:true,existed:true}:{ok:false,why:'sid'};return}
  const c=t.objectStore('rec').count();c.onsuccess=guard(()=>{if(c.result>0){res={ok:false,why:'records-exist',recN:c.result};return}
   const q=t.objectStore('quar').count();q.onsuccess=guard(()=>{if(q.result>0){res={ok:false,why:'quarantined',n:q.result};return}
    ms.add({k:'meta',v:V,sid,seq:0,last:null,h:GENESIS});res={ok:true,created:true}},fail)},fail)},fail);
 try{await done(t)}catch(e){return {ok:false,why:res&&!res.ok?res.why:'idb',error:String(e&&e.name||e)}}return res||{ok:false,why:'idb'}}
/* pend 레코드 추가: 메타·레코드를 한 트랜잭션으로. 같은 ID·같은 순번이 있으면 이유를 나눠 거래 취소 (덮어쓰기 없음). 트랜잭션 완료까지 기다린다 */
async function appendPend(h,o,ctx){const t=wtx(h,['meta','rec'],ctx);const ms=t.objectStore('meta'),rs=t.objectStore('rec');let rec=null,why=null;
 const fail=w=>{why=why||w;try{t.abort()}catch(e){}};const gf=e=>fail('abort');
 const g=ms.get('meta');g.onsuccess=guard(()=>{const m=g.result;if(!m)return fail('nometa');if(m.sid!==o.sid)return fail('sid');
  const r0={id:o.id,seq:m.seq+1,kind:o.kind,sid:o.sid,st:'pend',uid:o.uid,gold:o.gold==null?null:o.gold,mv:o.mv==null?null:o.mv,item:o.item==null?null:o.item,at:o.at||Date.now()};
  r0.sum=sumOf(r0);r0.h=chainOf(m.h,r0.sum);
  const e=rs.get(o.id);e.onsuccess=guard(()=>{if(e.result)return fail('dup-id');
   const k=rs.index('seq').getKey(r0.seq);k.onsuccess=guard(()=>{if(k.result!==undefined)return fail('seq-conflict');
    const a=rs.add(r0);a.onerror=()=>{why=why||(a.error&&a.error.name==='ConstraintError'?'dup-id':'add')};ms.put({k:'meta',v:V,sid:m.sid,seq:r0.seq,last:r0.id,h:r0.h});rec=r0},gf)},gf)},gf);
 try{await done(t)}catch(e){return {ok:false,why:why||'idb',error:String(e&&e.name||e)}}return rec?{ok:true,rec}:{ok:false,why:why||'idb'}}
async function markDone(h,ids,ctx){if(!ids.length)return {ok:true,n:0};const t=wtx(h,['rec'],ctx);const rs=t.objectStore('rec');let n=0;const gf=()=>{try{t.abort()}catch(e){}};
 for(const id of ids){const g=rs.get(id);g.onsuccess=guard(()=>{const r=g.result;if(r&&r.st==='pend'){r.st='done';rs.put(r);n++}},gf)}
 try{await done(t)}catch(e){return {ok:false,why:'idb',error:String(e&&e.name||e)}}return {ok:true,n}}
/* 격리 기록: 손상·불일치를 발견한 때의 정보 (추가만, 지우지 않음). 원본 레코드는 그대로 둔다. 죽은 거래(시간 초과 뒤)는 쓰지 않는다 (F1) */
async function quarantine(h,note,ctx){if(ctx&&!ctx.alive)return false;try{const t=wtx(h,['quar'],ctx);t.objectStore('quar').add(Object.assign({at:Date.now()},note));await done(t);return true}catch(e){return false}}
async function resolveQuar(h,keys,note,ctx){if(ctx&&!ctx.alive)return false;try{const t=wtx(h,['quar'],ctx);t.objectStore('quar').add(Object.assign({at:Date.now(),resolve:true,keys},note));await done(t);return true}catch(e){return false}}
async function quarList(h){const t=tx(h,['quar']);return P(t.objectStore('quar').getAll())}

/* 전체 검증 (F1·F3): 한 읽기 트랜잭션으로 메타와 모든 레코드를 같은 시점에 읽는다. sum·연쇄·순번·sid·상태 필드, 메타 끝 값,
   본 저장(d 가 있으면) 사본과 레코드 집합(본 저장 순번까지), 본 저장 표시와 그 순번 레코드. o.recs 면 레코드도 돌려준다 */
async function fullVerify(h,d,o){const t=tx(h,['meta','rec']);
 const [m0,recs]=await Promise.all([P(t.objectStore('meta').get('meta')),P(t.objectStore('rec').index('seq').getAll())]);recs.sort((a,b)=>a.seq-b.seq);
 const meta=m0||null;const L=ledOf(d);const bad=[];
 if(!meta)return {ok:false,why:'nometa',n:recs.length,bad:[{why:recs.length?'meta-missing':'nometa'}]};
 const sid=meta.sid;const vc=verifyChain({seq:0,h:GENESIS},recs,sid);if(!vc.ok)bad.push(vc);
 else if(vc.seq!==meta.seq||vc.h!==meta.h||(recs.length&&recs[recs.length-1].id!==meta.last))bad.push({why:'meta',seq:vc.seq,metaSeq:meta.seq});
 const bst=recs.find(r=>r.st!=='pend'&&r.st!=='done');if(bst)bad.push({why:'st',at:bst.seq});
 let want=null,legacy=false;
 if(L){if(L.sid!==sid)bad.push({why:'sid'});const upto=recs.filter(r=>r.seq<=L.seq);
  want={S:upto.filter(r=>r.kind==='sell').map(r=>r.uid),O:upto.filter(r=>r.kind==='box').map(r=>r.id.slice(4))};
  const a=decodeIds(L.sold,'S',{legacy:true}),b=decodeIds(L.opened,'O',{legacy:true});legacy=!!(a.legacy||b.legacy);
  if(!a.ok||a.ids.join(',')!==want.S.join(','))bad.push({why:'copy-sold',have:a.ok?a.ids.length:a.why,want:want.S.length});
  if(!b.ok||b.ids.join(',')!==want.O.join(','))bad.push({why:'copy-opened',have:b.ok?b.ids.length:b.why,want:want.O.length});
  const at=upto.length?upto[upto.length-1]:null;if(L.seq>0&&(!at||at.seq!==L.seq||at.h!==L.h||at.id!==L.last))bad.push({why:'main-chain'});
  if(L.seq===0&&L.h!==GENESIS)bad.push({why:'main-chain'})}
 const r={ok:!bad.length,n:recs.length,bad,meta:{sid,seq:meta.seq,h:meta.h,last:meta.last},ids:want,legacy};if(o&&o.recs)r.recs=recs;return r}

/* ---------- 정산 엔진 (SAVE.settle 안에서만) ----------
   env = {SAVE, idb(연결 h), now(), price(item)(검사용), hook(step) (검사용 async), lsLimit, storage(navigator.storage)}
   env.state: 마지막 대조 결과 {state, why, at}. 'ok' 가 아니면 장비 지급·판매·개봉·복원을 막는다 (canChange)
   env.verified: 이 세션에서 무결성을 확인한 지점 {sid, seq, h, last, Lseq, Lh} (F3). 거래가 살아 있을 때만 바뀐다 */
const canChange=env=>!!(env&&env.state&&env.state.state==='ok'&&env.verified&&env.verified.ok);
const hook=async(env,step,x)=>{if(env&&typeof env.hook==='function')await env.hook(step,x)};
const setSt=(ctx,env,s)=>{const r=Object.assign({at:Date.now()},s);if(ctx.alive)env.state=r;return r};
/* 무결성 관문 (F3): 이 세션의 검증 지점과 같으면 통과, 검증 지점에서 이어진 기록(다른 창의 거래)만 있으면 그만큼 연쇄 확인, 아니면 전체 검증 */
async function gate(ctx,env,h,meta,d,pl){const L=ledOf(d);const v=env.verified;
 if(!pl.legacy&&v&&v.ok&&v.db===h.name&&v.sid===meta.sid&&v.seq<=meta.seq&&v.Lseq<=L.seq){
  const cpSame=v.Lseq!==L.seq||v.cp==null||v.cp===cpOf(L);   // 3차 E1: 같은 순번 사본 변경이면 빠른 길로 넘기지 않음 (전체 검증)
  const forceFull=env.fullEvery>0&&(env.commits||0)>0&&(env.commits%env.fullEvery)===0&&env.fullAt!==env.commits;   // 3차 E3: N 거래마다 전체 검증
  if(cpSame&&!forceFull&&v.seq===meta.seq&&v.h===meta.h&&v.last===meta.last&&v.Lseq===L.seq&&v.Lh===L.h)return {ok:true,how:'same'};
  const recs=v.Lseq<meta.seq?await range(h,v.Lseq,meta.seq):[];ctx.check();
  const vc=verifyChain({seq:v.Lseq,h:v.Lh},recs,meta.sid);const atV=recs.find(r=>r.seq===v.seq);
  const lastOk=recs.length?recs[recs.length-1].id===meta.last:v.last===meta.last;
  if(cpSame&&!forceFull&&vc.ok&&vc.seq===meta.seq&&vc.h===meta.h&&lastOk&&(v.seq===v.Lseq||(atV&&atV.h===v.h))){
   let lok;if(L.seq===v.Lseq)lok=L.h===v.Lh;else{const r=recs.find(x=>x.seq===L.seq);lok=!!r&&r.h===L.h&&r.id===L.last}
   if(lok)return {ok:true,how:'inc',n:recs.length}}}
 const fv=await fullVerify(h,d);ctx.check();if(env)env.fullAt=env.commits||0;
 if(!fv.ok)return {ok:false,fv};
 if(fv.meta.seq!==meta.seq||fv.meta.h!==meta.h)return {ok:false,fv:{bad:[{why:'moved'}]}};
 return {ok:true,how:'full',fv}}
/* 대조: 한 시점 읽기 → 빠른 판정(레코드 수 포함) → 무결성 관문 → (형식 1 사본 변환) → 뒤처졌으면 연쇄 확인 뒤 앞으로 완료 → 미완료 done. 그 밖은 차단 (원본 보존·격리 기록) */
async function reconcileIn(ctx,env,o){o=o||{};const h=env.idb;ctx.check();
 if(!h||!h.ok||h.closed)return setSt(ctx,env,{state:'block',why:'idb-'+(h&&h.why||'closed')});
 let s;try{s=await snap(h)}catch(e){return setSt(ctx,env,{state:'block',why:'idb-read'})}ctx.check();
 // 해제되지 않은 격리 기록이 있으면 (이전에 손상·불일치를 발견) 안전한 복구가 확인될 때까지 계속 차단 (D6·Q2). 격리 기록은 지우지 않는다
 if(s.unresolved.length)return setSt(ctx,env,{state:'block',why:'quarantined',n:s.unresolved.length});
 const d=ctx.readMain();if(!d)return setSt(ctx,env,{state:'block',why:'main-broken'});
 const meta=s.meta;const pl=plan(meta,d,{pendN:s.pend.length,recN:s.recN});
 if(pl.state==='block'){const L0=ledOf(d);await quarantine(h,{why:pl.why,metaSeq:meta&&meta.seq,mainSeq:L0&&L0.seq,recN:s.recN},ctx);return setSt(ctx,env,pl)}
 if(pl.state!=='ok'&&pl.state!=='pend'&&pl.state!=='behind')return setSt(ctx,env,pl);
 const g=await gate(ctx,env,h,meta,d,pl);
 if(!g.ok){const bw=g.fv&&g.fv.bad&&g.fv.bad[0]?g.fv.bad[0].why:'fail';await quarantine(h,{why:'full',bad:(g.fv&&g.fv.bad||[]).slice(0,5),metaSeq:meta.seq,mainSeq:ledOf(d).seq},ctx);
  if(ctx.alive)env.verified=null;return setSt(ctx,env,{state:'block',why:'full-'+bw})}
 const L=ledOf(d);
 if(pl.legacy){const ids=g.fv.ids;ctx.check();   // 형식 1 사본: 정산 원본과 전체 대조가 맞았을 때만 형식 2 로 (F2)
  const sv=ctx.saveMain(dd=>{const LL=ledOf(dd);if(!LL||LL.seq!==L.seq||LL.h!==L.h)return {ok:false,why:'moved'};LL.sold=encodeIds(ids.S,'S');LL.opened=encodeIds(ids.O,'O');return true});
  if(!sv.ok)return setSt(ctx,env,{state:'block',why:'convert-'+(sv.why||'fail')})}
 if(ctx.alive)env.verified={ok:true,db:h.name,sid:meta.sid,seq:meta.seq,h:meta.h,last:meta.last,Lseq:L.seq,Lh:L.h,cp:cpOf(ledOf(ctx.readMain())),how:g.how,at:Date.now()};
 let rolled=0;
 if(pl.state==='behind'){const recs=await range(h,L.seq,meta.seq);ctx.check();
  const vc=verifyChain({seq:L.seq,h:L.h},recs,L.sid);
  if(!vc.ok||vc.seq!==meta.seq||vc.h!==meta.h){await quarantine(h,{why:'chain',detail:vc,mainSeq:L.seq,metaSeq:meta.seq},ctx);if(ctx.alive)env.verified=null;return setSt(ctx,env,{state:'block',why:'chain'})}
  await hook(env,'reconcile-apply');
  const sv=ctx.saveMain(dd=>{const LL=ledOf(dd);if(!LL||LL.seq!==L.seq||LL.h!==L.h)return {ok:false,why:'moved'};for(const r of recs){const a=applyRec(dd,r);if(!a.ok)return a;onApplied(env,dd,r)}return true});
  if(!sv.ok)return setSt(ctx,env,{state:'block',why:'apply-'+(sv.why||'fail')});rolled=recs.length;
  if(ctx.alive&&env.verified){env.verified.Lseq=meta.seq;env.verified.Lh=meta.h;env.verified.cp=cpOf(ledOf(ctx.readMain()))}}
 // 미완료(pend): 무결성 관문을 통과한 순번 안의 것만, 각 레코드 sum 을 다시 확인한 뒤 done (정확히 한 번)
 const pend=s.pend.filter(r=>r.seq<=meta.seq);const bp=pend.find(r=>sumOf(r)!==r.sum||(r.seq===meta.seq&&(r.h!==meta.h||r.id!==meta.last)));
 if(bp){await quarantine(h,{why:'pend',at:bp.seq},ctx);if(ctx.alive)env.verified=null;return setSt(ctx,env,{state:'block',why:'pend-bad'})}
 const md=await markDone(h,pend.map(r=>r.id),ctx);if(!md.ok)return setSt(ctx,env,{state:'pend',why:'done-fail'});
 let res={state:'ok',rolled,done:md.n,verify:g.how};
 if(o.full&&g.how!=='full'){const fv=await fullVerify(h,ctx.readMain());ctx.check();
  if(!fv.ok){await quarantine(h,{why:'full',bad:fv.bad.slice(0,5)},ctx);if(ctx.alive)env.verified=null;res={state:'block',why:'full-'+fv.bad[0].why}}}
 return setSt(ctx,env,res)}
/* 저장 공간 추정 (D7·S1·S2): 본 저장·백업 2벌 + 손상 원본 보존 여유 + IDB 레코드·미완료 복구 여유. 추정일 뿐 쓰기 성공을 보장하지 않는다.
   95% 미만이어도 이 여유가 없으면 거래를 막는다 (복구 여유 우선) */
async function space(env,d,recBytes){const ls=env.ls||root.localStorage;let used=0;try{for(let i=0;i<ls.length;i++){const k=ls.key(i);used+=k.length+(ls.getItem(k)||'').length}}catch(e){return {ok:false,why:'ls-read'}}
 const main=JSON.stringify(d).length+recBytes;const cur=(ls.getItem('brainpark-rpg2-v1')||'').length+(ls.getItem('brainpark-rpg2-backup-v1')||'').length;
 const need=main*2+main-cur;const limit=env.lsLimit||LS_LIMIT;const free=limit-used;const other=Math.max(0,used-cur);const u=(3*main+other)/limit;const level=SPACE_LEVELS.find(x=>u*100>=x)||0;
 if(need>free)return {ok:false,why:'space-ls',need,free,u,level:100};
 const sto=env.storage||(root.navigator&&root.navigator.storage);
 if(sto&&typeof sto.estimate==='function'){try{const e=await sto.estimate();if(e&&Number.isFinite(e.quota)&&Number.isFinite(e.usage)&&e.quota-e.usage<recBytes*4+65536)return {ok:false,why:'space-idb',need:recBytes*4+65536,free:e.quota-e.usage,u,level:100}}catch(e){}}
 return {ok:true,need,free,u,level}}
/* 거래 공통: 잠금 → 대조(ok·무결성 관문 통과) → 확인 → 공간 → pend → (완료) → 본 저장(+백업) → done → 해제 */
async function commitIn(ctx,env,o){const h=env.idb;
 if(env.SAVE&&env.SAVE.stats&&env.SAVE.stats.drainStuck>0)return {ok:false,why:'drain-stuck'};   // 3차 E2: 끝나지 않은 IDB 쓰기가 남은 세션은 새 거래를 막는다 (다시 열기 필요)
 const st=await reconcileIn(ctx,env);if(st.state!=='ok')return {ok:false,why:'state-'+(st.why||st.state)};
 const d=ctx.readMain();const L=ledOf(d);if(!L)return {ok:false,why:'unbound'};
 const pre=o.pre(d,L);if(!pre.ok)return pre;
 if(pre.rec&&pre.rec.item&&pre.rec.item.test===true&&env.allowTest!==true)return {ok:false,why:'test-item'};   // 3차: 시험 장비는 시험 환경 밖 저장 금지
 const ex=await getRec(h,o.id);ctx.check();if(ex)return {ok:false,why:'dup-id',rec:ex};
 const sp=await space(env,d,JSON.stringify(pre.rec).length+256);ctx.check();if(!sp.ok)return {ok:false,why:sp.why,space:sp};
 await hook(env,'pend-before');
 const ap=await appendPend(h,Object.assign({id:o.id,sid:L.sid,at:env.now?env.now():Date.now()},pre.rec),ctx);
 if(!ap.ok)return {ok:false,why:ap.why,error:ap.error};
 await hook(env,'pend-after');
 const sv=ctx.saveMain(dd=>{const a=applyRec(dd,ap.rec);if(a.ok)onApplied(env,dd,ap.rec);return a.ok?true:a});
 if(!sv.ok)return {ok:false,why:'main-'+(sv.why||'fail'),pend:ap.rec.id,sv:{why:sv.why,backup:sv.backup}};
 if(ctx.alive&&env.verified)Object.assign(env.verified,{seq:ap.rec.seq,h:ap.rec.h,last:ap.rec.id,Lseq:ap.rec.seq,Lh:ap.rec.h,cp:cpOf(ledOf(ctx.readMain()))});
 env.commits=(env.commits||0)+1;
 await hook(env,'main-after');
 const md=await markDone(h,[ap.rec.id],ctx);if(!md.ok)return {ok:true,pendLeft:true,rec:ap.rec};
 await hook(env,'done-after');
 return {ok:true,rec:ap.rec,backup:sv.backup!==false,space:{u:sp.u,level:sp.level}}}
/* 판매 (검사 전용 경로): 가방에 있고, 사본·정산 기록에 없는 장비. 금액은 호출 쪽 price(item) (검사용 고정 값) */
function sell(env,uid,o){o=o||{};return env.SAVE.settle('ledger-sell',ctx=>commitIn(ctx,env,{id:sellId(uid),pre:(d,L)=>{
  const it=(d.bag||[]).find(x=>x&&x.uid===uid);if(!it)return {ok:false,why:'not-in-bag'};
  if(d.eq&&Object.values(d.eq).includes(uid))return {ok:false,why:'equipped'};                 // 설계서 9.3: 착용 중 판매 불가 (3E 보완)
  if(it.test===true&&env.allowTest!==true)return {ok:false,why:'test-item'};
  if(env.itemCheck){const bad=env.itemCheck(it);if(bad)return {ok:false,why:'item-'+bad}}           // 설계서 9.3: 손상·모르는 버전 판매 불가
  const s=hasId(L.sold,uid,'S');if(s==null)return {ok:false,why:'copy-corrupt'};if(s)return {ok:false,why:'dup-sold'};
  const g=(typeof o.price==='function'?o.price:env.price)(it);if(!Number.isInteger(g)||g<0)return {ok:false,why:'price'};
  const rec={kind:'sell',uid,gold:g,mv:it.mv==null?null:it.mv};if(o.tag==='dismantle'){rec.dis=1;rec.it={uid:it.uid,slot:it.slot,grade:it.grade,lv:it.lv}}   /* v2.0: 분해 = 가격 0 판매 + 같은 쓰기에서 재료 (onApply) */
  return {ok:true,rec}}}),o)}
/* 상자 개봉 (검사 전용 경로): 기록이 있으면 그 장비 객체를 그대로 쓴다 (마스터 버전이 바뀌어도 다시 만들지 않음). 없을 때만 gen(bid) */
function openBox(env,bid,gen,o){o=o||{};return env.SAVE.settle('ledger-box',async ctx=>{const h=env.idb;
  if(env.SAVE&&env.SAVE.stats&&env.SAVE.stats.drainStuck>0)return {ok:false,why:'drain-stuck'};   // 3차 E2
  const ex=h&&h.ok&&!h.closed?await getRec(h,boxId(bid)):null;ctx.check();
  if(ex){const st=await reconcileIn(ctx,env);if(st.state!=='ok')return {ok:false,why:'state-'+(st.why||st.state)};
   const d=ctx.readMain();return hasId(ledOf(d).opened,bid,'O')?{ok:true,already:true,rec:ex}:{ok:false,why:'unapplied'}}
  return commitIn(ctx,env,{id:boxId(bid),pre:(d,L)=>{const item=gen(bid);if(!item||item.uid!==boxUid(bid))return {ok:false,why:'gen'};
   return {ok:true,rec:{kind:'box',uid:item.uid,gold:null,mv:item.mv==null?null:item.mv,item}}}})},o)}
/* 잠금 밖 사전 검증 (F3 성능 보완, 선택): 한 읽기 트랜잭션으로 전체 검증을 미리 하고 그 지점(메타·본 저장 표시)을 '후보'로 둔다.
   잠금 안 대조(gate)는 메타 seq·h·last 와 본 저장 표시 seq·h 가 후보와 같을 때만 받아들이고, 다르면 잠금 안에서 다시 검증한다.
   검증을 생략하지 않으며, 긴 전체 검증 동안 공통 잠금을 쥐지 않아 일반 저장이 기다리지 않게 한다. 결과로 상태(env.state)는 바꾸지 않는다 */
async function preverify(env){const h=env.idb;if(!h||!h.ok||h.closed)return {ok:false,why:'idb'};const ST=(root.BP2&&root.BP2.STORE)||null;
 let d=null;try{const r=ST?ST.loadSafe(env.ls||root.localStorage,{noWrite:true}):null;d=r&&r.status!=='broken'?r.d:null}catch(e){d=null}
 const L=ledOf(d);if(!L){env.verified=null;return {ok:false,why:'unbound'}}const fv=await fullVerify(h,d);if(!fv.ok){env.verified=null;return {ok:false,why:'full',bad:fv.bad.slice(0,3)}}   // 3차 E1: 실패하면 이전 검증 지점 폐기
 if(L.sid!==fv.meta.sid){env.verified=null;return {ok:false,why:'sid'}}
 env.verified={ok:true,db:h.name,sid:fv.meta.sid,seq:fv.meta.seq,h:fv.meta.h,last:fv.meta.last,Lseq:L.seq,Lh:L.h,cp:cpOf(L),how:'pre',at:Date.now(),legacy:fv.legacy};return {ok:true,n:fv.n}}
/* 대조만 (시작·왕국 진입 때 쓸 경로. 이번 단계는 검사에서만) */
const reconcile=(env,o)=>env.SAVE.settle('ledger-reconcile',ctx=>reconcileIn(ctx,env,o).then(s=>Object.assign({ok:s.state==='ok'},s)),o&&o.settle);
/* 연결 (검사 전용): 본 저장에 d.led 가 없고 정산 기록도 없을 때만 새 sid 로 묶는다. 기록이 있으면 sid 누락을 새 캐릭터로 보지 않고 차단.
   메타 없음 + 레코드 있음(F4)·레코드 수 ≠ 메타 순번은 격리 기록 뒤 거부. 메타 생성은 initMeta 가 같은 트랜잭션에서 다시 확인 */
function bind(env,cr){return env.SAVE.settle('ledger-bind',async ctx=>{const h=env.idb;if(!h||!h.ok||h.closed)return {ok:false,why:'idb'};
  const s=await snap(h);ctx.check();const q=s.unresolved.length?{ok:false,why:'quarantined',n:s.unresolved.length}:null;
  const meta=s.meta;const d=ctx.readMain();if(!d)return {ok:false,why:'main-broken'};const L=ledOf(d);
  if(!meta&&s.recN>0){await quarantine(h,{why:'meta-missing',recN:s.recN,mainSeq:L&&L.seq},ctx);return {ok:false,why:'meta-missing'}}
  if(meta&&s.recN!==meta.seq){await quarantine(h,{why:'count',recN:s.recN,metaSeq:meta.seq},ctx);return {ok:false,why:'count'}}
  if(L){if(meta)return meta.sid===L.sid?{ok:true,existed:true,sid:L.sid}:{ok:false,why:'sid'};if(L.seq>0)return {ok:false,why:'ledger-missing'};if(q)return q;const im=await initMeta(h,L.sid,ctx);return Object.assign({sid:L.sid},im)}
  if(meta&&meta.seq>0)return {ok:false,why:'sid-missing'};if(q)return q;
  const sid=meta?meta.sid:newSid(cr);if(!meta){const im=await initMeta(h,sid,ctx);if(!im.ok)return im}ctx.check();
  const sv=ctx.saveMain(dd=>bindNew(dd,sid)?true:{ok:false,why:'raced'});return sv.ok?{ok:true,sid,created:true}:{ok:false,why:sv.why||'save'}})}
/* 손상된 판매·개봉 사본 복구 (Q1, 엔진만·화면 없음): 사용자 확인(confirm:true) 뒤에만.
   정산 원본(레코드) 전체 검증 통과 + 본 저장 sid·순번·연쇄 값이 그 순번 레코드와 같을 때, 원래 본 저장을 손상 키에 보존하고 사본만 레코드에서 다시 만든다.
   골드·가방은 바꾸지 않는다 (중복 반영·금액 추정 없음). 해제할 격리 기록은 사본 관련뿐이어야 하고, 해제는 기록을 추가하는 방식 (지우지 않음) */
const isCopyQ=v=>!!v&&(/^copy-/.test(v.why||'')||(v.why==='full'&&Array.isArray(v.bad)&&v.bad.length>0&&v.bad.every(b=>b&&/^copy-/.test(b.why||''))));
function repairCopy(env,o){o=o||{};return env.SAVE.settle('ledger-repair-copy',async ctx=>{if(o.confirm!==true)return {ok:false,why:'confirm'};
  const h=env.idb;if(!h||!h.ok||h.closed)return {ok:false,why:'idb'};
  const s=await snap(h);ctx.check();const meta=s.meta;if(!meta)return {ok:false,why:'nometa'};if(s.recN!==meta.seq)return {ok:false,why:'count'};
  if(!s.unresolved.every(q=>isCopyQ(q.v)))return {ok:false,why:'other-quarantine'};
  const raw=ctx.readRaw();const d=ctx.readMain();const L=ledOf(d);if(!d||!L)return {ok:false,why:'main'};if(L.sid!==meta.sid)return {ok:false,why:'sid'};
  const fv=await fullVerify(h,null,{recs:true});ctx.check();if(!fv.ok)return {ok:false,why:'unverified',bad:fv.bad.slice(0,5)};
  if(L.seq>meta.seq)return {ok:false,why:'ledger-behind'};const recs=fv.recs;
  const at=L.seq?recs[L.seq-1]:null;if(L.seq>0?(!at||at.seq!==L.seq||at.h!==L.h||at.id!==L.last):L.h!==GENESIS)return {ok:false,why:'main-chain'};
  const upto=recs.slice(0,L.seq);const S=upto.filter(r=>r.kind==='sell').map(r=>r.uid),O=upto.filter(r=>r.kind==='box').map(r=>r.id.slice(4));
  const a=decodeIds(L.sold,'S'),b=decodeIds(L.opened,'O');const same=a.ok&&b.ok&&a.ids.join(',')===S.join(',')&&b.ids.join(',')===O.join(',');
  if(same&&!s.unresolved.length)return {ok:false,why:'no-damage'};
  if(!same){if(!ctx.preserve(raw,'ledger-copy-repair'))return {ok:false,why:'preserve'};
   const sv=ctx.saveMain(dd=>{const LL=ledOf(dd);if(!LL||LL.seq!==L.seq||LL.h!==L.h)return {ok:false,why:'moved'};LL.sold=encodeIds(S,'S');LL.opened=encodeIds(O,'O');return true});
   if(!sv.ok)return {ok:false,why:'save-'+(sv.why||'fail')}}
  if(s.unresolved.length&&!(await resolveQuar(h,s.unresolved.map(q=>q.key),{by:'repair-copy',seq:L.seq},ctx)))return {ok:false,why:'resolve'};
  if(ctx.alive){env.verified=null;env.state=null}
  return {ok:true,repaired:!same,resolved:s.unresolved.length,count:{S:S.length,O:O.length}}})}
/* 저장소 보존 요청 (D5): 한 번만. 결과는 d.led.persist 에 기록. 게임 진행과 무관. 이번 단계에서는 게임에서 부르지 않는다 */
async function persistOnce(env){const sto=env.storage||(root.navigator&&root.navigator.storage);
 return env.SAVE.settle('ledger-persist',async ctx=>{const d=ctx.readMain();const L=ledOf(d);if(!L)return {ok:false,why:'unbound'};if(L.persist)return {ok:true,asked:false,prev:L.persist};
  let granted=null;if(sto&&typeof sto.persist==='function'){try{granted=!!(await sto.persist())}catch(e){granted=false}}else granted='unsupported';ctx.check();
  const sv=ctx.saveMain(dd=>{const LL=ledOf(dd);if(!LL)return {ok:false,why:'unbound'};if(LL.persist)return {ok:true,noSave:true};LL.persist={at:Date.now(),granted};return true});
  return {ok:!!sv.ok,asked:true,granted}})}

const API={V,CV,DB,GENESIS,NOTICE,LS_LIMIT,SPACE_LEVELS,ID_RE,hash64,canonJSON,sumOf,chainOf,rand128,newSid,newUid,sellId,boxId,boxUid,encodeIds,decodeIds,checkIds,hasId,appendId,ledOf,bindNew,applyRec,verifyChain,plan,notices,spaceInfo,snap,unresolvedQ,resolveQuar,repairCopy,isCopyQ,
 open,close,readMeta,getRec,pendList,pendCount,range,allRecs,count,initMeta,appendPend,markDone,quarantine,quarList,fullVerify,canChange,reconcileIn,space,commitIn,sell,openBox,reconcile,bind,persistOnce,preverify};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LEDGER=API;
})(typeof window!=='undefined'?window:globalThis);
