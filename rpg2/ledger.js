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

/* ---------- 무손실 사본 (D3): '<종류>1;개수;해시;|접두어|접두어…;항목,항목,…' (S = 판매 uid, O = 개봉 상자 bid) ----------
   - 각 ID 를 마지막 ':' 까지의 접두어와 나머지로 나눠 접두어는 표에 한 번만 둔다. 나머지가 32자 소문자 16진(128비트)이면 22자 base64url 로 묶는다 ('~'),
     아니면 그대로 ('='). 항목 = 접두어 번호(36진) + '~'|'=' + 값. ID → 항목은 일대일이라 복원 결과가 원래 목록과 완전히 같다 (순서 포함).
   - 해시는 항목 부분(본문) 전체의 값이다: 손상은 풀지 않고도 바로 검출 (빠른 대조), 중복·잘못된 문자는 전체 복원(전체 검증·반영) 때 검출.
   - 모르는 형식 버전·다른 종류·손상·중복을 구분해 알린다. 지우는 기능은 없다 (추가만) */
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
 const cnt=str.slice(p1+1,p2),hs=str.slice(p2+1,p3);if(!/^\d+$/.test(cnt)||!/^[0-9a-f]{16}$/.test(hs))return null;
 const pre=str.slice(p3+1,p4);if(pre!==''&&pre[0]!=='|')return null;return {tag:tv[1],ver:+tv[2],count:+cnt,hash:hs,pre:pre.split('|').slice(1),body:str.slice(p4+1)}}
/* 빠른 확인: 머리·본문 해시만 (풀지 않음) */
/* 같은 문자열을 거듭 확인할 때(한 거래 안의 대조·검사·반영) 해시를 다시 계산하지 않도록 마지막 결과를 기억한다. 내용 전체가 같을 때만(===) 다시 쓴다 */
const memo={S:null,O:null};
function checkIds(str,tag){tag=tag||'S';if(str==null||str==='')return {ok:true,count:0};if(typeof str!=='string')return {ok:false,why:'type'};
 const mm=memo[tag];if(mm&&mm.str===str)return mm.r;const r=checkIds0(str,tag);if(r.ok&&(tag==='S'||tag==='O'))memo[tag]={str,r};return r}
function checkIds0(str,tag){
 const h=head(str);if(!h){const v=/^([A-Z])(\d+);/.exec(str);return v&&v[1]===tag&&v[2]!=='1'?{ok:false,why:'version',ver:+v[2]}:{ok:false,why:'corrupt'}}if(h.tag!==tag)return {ok:false,why:'tag'};if(h.ver!==1)return {ok:false,why:'version',ver:h.ver};
 if(hash64(h.body)!==h.hash)return {ok:false,why:'corrupt'};if((h.body===''?0:1)!==(h.count?1:0))return {ok:false,why:'corrupt'};return {ok:true,count:h.count,h}}
function entOf(id,pre,pi){const k=id.lastIndexOf(':')+1,px=id.slice(0,k),rest=id.slice(k);let n=pi?pi.get(px):pre.indexOf(px);let add=null;
 if(n===undefined||n<0){n=pre.length;add=px}return {ent:n.toString(36)+(HEX32.test(rest)?'~'+hexToB64(rest):'='+rest),add}}
const hasEnt=(body,e)=>body===e||body.startsWith(e+',')||body.endsWith(','+e)||body.indexOf(','+e+',')>=0;
function build(tag,count,pre,body){return tag+'1;'+count+';'+hash64(body)+';'+pre.map(x=>'|'+x).join('')+';'+body}
function encodeIds(ids,tag){tag=tag||'S';if(!Array.isArray(ids))throw Object.assign(new Error('ids'),{why:'type'});
 const seen=new Set(),pre=[],pi=new Map(),ents=[];
 for(const id of ids){if(typeof id!=='string'||!ID_RE.test(id))throw Object.assign(new Error('bad id '+id),{why:'id',id});if(seen.has(id))throw Object.assign(new Error('dup '+id),{why:'dup',id});seen.add(id);
  const e=entOf(id,pre,pi);if(e.add!=null){pi.set(e.add,pre.length);pre.push(e.add)}ents.push(e.ent)}
 return build(tag,ids.length,pre,ents.join(','))}
function decodeIds(str,tag){tag=tag||'S';const c=checkIds(str,tag);if(!c.ok)return c;if(!c.h)return {ok:true,ids:[],empty:true};const h=c.h;
 const ents=h.body===''?[]:h.body.split(','),ids=new Array(ents.length);
 for(let i=0;i<ents.length;i++){const e=ents[i];const j=e.search(/[~=]/);if(j<1)return {ok:false,why:'corrupt'};const n=parseInt(e.slice(0,j),36);if(!(n>=0&&n<h.pre.length))return {ok:false,why:'corrupt'};
  let rest=e.slice(j+1);if(e[j]==='~'){rest=b64ToHex(rest);if(rest==null)return {ok:false,why:'corrupt'}}ids[i]=h.pre[n]+rest}
 if(ids.length!==h.count)return {ok:false,why:'corrupt'};
 const seen=new Set();for(const id of ids){if(!ID_RE.test(id))return {ok:false,why:'corrupt',id};if(seen.has(id))return {ok:false,why:'dup',id};seen.add(id)}
 return {ok:true,ids}}
/* 있는지 (풀지 않고 항목 검색) / 하나 추가 (중복이면 거부). 본문 해시를 확인한 뒤에만 */
function hasId(str,id,tag){const c=checkIds(str,tag);if(!c.ok)return null;if(!c.h)return false;const e=entOf(id,c.h.pre);return e.add!=null?false:hasEnt(c.h.body,e.ent)}
function appendId(str,id,tag){tag=tag||'S';if(typeof id!=='string'||!ID_RE.test(id))return {ok:false,why:'id'};const c=checkIds(str,tag);if(!c.ok)return c;
 if(!c.h)return {ok:true,str:encodeIds([id],tag)};const h=c.h;const e=entOf(id,h.pre);if(e.add==null&&hasEnt(h.body,e.ent))return {ok:false,why:'dup'};
 const pre=e.add!=null?h.pre.concat([e.add]):h.pre;return {ok:true,str:build(tag,h.count+1,pre,h.body===''?e.ent:h.body+','+e.ent)}}

/* ---------- 본 저장의 정산 표시 d.led ---------- */
function ledOf(d){return d&&d.led&&typeof d.led==='object'?d.led:null}
function bindNew(d,sid){if(ledOf(d))return false;d.led={v:V,sid,seq:0,last:null,h:GENESIS,sold:'',opened:''};return true}
/* 레코드 하나를 본 저장에 반영 (순수 함수). 앞 레코드와 연쇄가 맞아야 한다 (호출 쪽이 verifyChain 으로 먼저 확인)
   판매: 사본에 uid 추가, 가방에서 제거, 기록된 금액 1번. 개봉: 사본에 bid 추가, 판 장비가 아니고 가방에 없으면 기록된 장비 객체를 그대로 넣음 */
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
/* 빠른 대조 판정 (순수): 메타·미완료 수·본 저장 표시만으로. 개수만으로 판단하지 않는다 (sid·순번·마지막 ID·연쇄 값) */
function plan(meta,d,pendN){const L=ledOf(d);
 if(L){const a=checkIds(L.sold,'S'),b=checkIds(L.opened,'O');if(!a.ok)return {state:'block',why:'copy-'+a.why};if(!b.ok)return {state:'block',why:'copy-'+b.why}}
 if(!meta&&!L)return {state:'empty'};
 if(!meta)return L.seq>0?{state:'block',why:'ledger-missing'}:{state:'nometa'};
 if(!L)return meta.seq>0?{state:'block',why:'sid-missing'}:{state:'unbound'};
 if(L.sid!==meta.sid)return {state:'block',why:'sid'};
 if(L.seq===meta.seq)return L.h===meta.h&&L.last===meta.last?(pendN?{state:'pend'}:{state:'ok'}):{state:'block',why:'diverged'};
 if(L.seq<meta.seq)return {state:'behind',from:L.seq,to:meta.seq};
 return {state:'block',why:'ledger-behind'}}
const notices=d=>{const L=ledOf(d);const c=L?checkIds(L.sold,'S'):null;const n=c&&c.ok?c.count:0;return {sold:n>=NOTICE.sold,bag:Array.isArray(d&&d.bag)&&d.bag.length>=NOTICE.bag,soldN:n}};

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
async function readMeta(h){const t=tx(h,['meta']);return (await P(t.objectStore('meta').get('meta')))||null}
async function getRec(h,id){const t=tx(h,['rec']);return (await P(t.objectStore('rec').get(id)))||null}
async function pendList(h){const t=tx(h,['rec']);return (await P(t.objectStore('rec').index('st').getAll('pend'))).sort((a,b)=>a.seq-b.seq)}
async function pendCount(h){const t=tx(h,['rec']);return P(t.objectStore('rec').index('st').count('pend'))}
async function range(h,fromSeq,toSeq){const t=tx(h,['rec']);const K=root.IDBKeyRange;return (await P(t.objectStore('rec').index('seq').getAll(K.bound(fromSeq,toSeq,true,false)))).sort((a,b)=>a.seq-b.seq)}
async function allRecs(h){const t=tx(h,['rec']);return (await P(t.objectStore('rec').index('seq').getAll()))}
async function count(h){const t=tx(h,['rec']);return P(t.objectStore('rec').count())}
/* 메타 만들기: 이미 있으면 sid 가 같아야 함 */
async function initMeta(h,sid){const t=tx(h,['meta'],'readwrite');const s=t.objectStore('meta');const c=t.objectStore('meta').get('meta');let res=null;
 c.onsuccess=()=>{const m=c.result;if(m){res=m.sid===sid?{ok:true,existed:true}:{ok:false,why:'sid'}}else{s.add({k:'meta',v:V,sid,seq:0,last:null,h:GENESIS});res={ok:true,created:true}}};
 try{await done(t)}catch(e){return {ok:false,why:'idb',error:String(e&&e.name||e)}}return res}
/* pend 레코드 추가: 메타·레코드를 한 트랜잭션으로. 같은 ID 가 있으면 add 가 거부 → 전체 취소 (덮어쓰기 없음). 트랜잭션 완료까지 기다린다 */
async function appendPend(h,o){const t=tx(h,['meta','rec'],'readwrite');const ms=t.objectStore('meta'),rs=t.objectStore('rec');let rec=null,why=null;
 const g=ms.get('meta');g.onsuccess=()=>{const m=g.result;if(!m){why='nometa';t.abort();return}if(m.sid!==o.sid){why='sid';t.abort();return}
  rec={id:o.id,seq:m.seq+1,kind:o.kind,sid:o.sid,st:'pend',uid:o.uid,gold:o.gold==null?null:o.gold,mv:o.mv==null?null:o.mv,item:o.item==null?null:o.item,at:o.at||Date.now()};
  rec.sum=sumOf(rec);rec.h=chainOf(m.h,rec.sum);
  const a=rs.add(rec);a.onerror=e=>{why=a.error&&a.error.name==='ConstraintError'?'dup-id':'add';};ms.put({k:'meta',v:V,sid:m.sid,seq:rec.seq,last:rec.id,h:rec.h})};
 try{await done(t)}catch(e){return {ok:false,why:why||'idb',error:String(e&&e.name||e)}}return {ok:true,rec}}
async function markDone(h,ids){if(!ids.length)return {ok:true,n:0};const t=tx(h,['rec'],'readwrite');const rs=t.objectStore('rec');let n=0;
 for(const id of ids){const g=rs.get(id);g.onsuccess=()=>{const r=g.result;if(r&&r.st==='pend'){r.st='done';rs.put(r);n++}}}
 try{await done(t)}catch(e){return {ok:false,why:'idb',error:String(e&&e.name||e)}}return {ok:true,n}}
/* 격리 기록: 손상·불일치를 발견한 때의 정보 (추가만, 지우지 않음). 원본 레코드는 그대로 둔다 */
async function quarantine(h,note){try{const t=tx(h,['quar'],'readwrite');t.objectStore('quar').add(Object.assign({at:Date.now()},note));await done(t);return true}catch(e){return false}}
async function quarList(h){const t=tx(h,['quar']);return P(t.objectStore('quar').getAll())}

/* 전체 검증: 모든 레코드의 sum·연쇄·순번·sid, 메타와 끝 값, 본 저장 사본과 레코드 집합 (본 저장 순번까지) */
async function fullVerify(h,d){const meta=await readMeta(h);const L=ledOf(d);const recs=await allRecs(h);recs.sort((a,b)=>a.seq-b.seq);const bad=[];
 if(!meta)return {ok:false,why:'nometa',n:recs.length};
 const sid=meta.sid;const vc=verifyChain({seq:0,h:GENESIS},recs,sid);if(!vc.ok)bad.push(vc);
 else if(vc.seq!==meta.seq||vc.h!==meta.h||(recs.length&&recs[recs.length-1].id!==meta.last))bad.push({why:'meta',seq:vc.seq,metaSeq:meta.seq});
 if(L){if(L.sid!==sid)bad.push({why:'sid'});const upto=recs.filter(r=>r.seq<=L.seq);
  const want={S:upto.filter(r=>r.kind==='sell').map(r=>r.uid),O:upto.filter(r=>r.kind==='box').map(r=>r.id.slice(4))};
  const a=decodeIds(L.sold,'S'),b=decodeIds(L.opened,'O');
  if(!a.ok||a.ids.join(',')!==want.S.join(','))bad.push({why:'copy-sold',have:a.ok?a.ids.length:a.why,want:want.S.length});
  if(!b.ok||b.ids.join(',')!==want.O.join(','))bad.push({why:'copy-opened',have:b.ok?b.ids.length:b.why,want:want.O.length});
  const at=upto.length?upto[upto.length-1]:null;if(L.seq>0&&(!at||at.seq!==L.seq||at.h!==L.h||at.id!==L.last))bad.push({why:'main-chain'})}
 return {ok:!bad.length,n:recs.length,bad}}

/* ---------- 정산 엔진 (SAVE.settle 안에서만) ----------
   env = {SAVE, idb(연결 h), now(), price(item)(검사용), hook(step) (검사용 async), lsLimit, storage(navigator.storage)}
   상태 env.state: 마지막 대조 결과 {state, why, at}. 'ok' 가 아니면 장비 지급·판매·개봉·복원을 막는다 (canChange) */
const canChange=env=>!!(env&&env.state&&env.state.state==='ok');
const hook=async(env,step,x)=>{if(env&&typeof env.hook==='function')await env.hook(step,x)};
/* 대조: 빠른 판정 → 미완료면 done 만, 뒤처졌으면 연쇄 확인 뒤 앞으로 완료, 그 밖은 차단 (원본 보존·격리 기록) */
async function reconcileIn(ctx,env,o){o=o||{};const h=env.idb;ctx.check();
 if(!h||!h.ok||h.closed){env.state={state:'block',why:'idb-'+(h&&h.why||'closed')};return env.state}
 let meta,pn,qn;try{meta=await readMeta(h);pn=await pendCount(h);qn=await P(tx(h,['quar']).objectStore('quar').count())}catch(e){env.state={state:'block',why:'idb-read'};return env.state}
 // 격리 기록이 하나라도 있으면 (이전에 손상·불일치를 발견) 안전한 복구가 확인될 때까지 계속 차단 (D6). 격리 기록은 자동으로 지우지 않는다
 if(qn>0){env.state={state:'block',why:'quarantined',n:qn};return env.state}
 ctx.check();const d=ctx.readMain();if(!d){env.state={state:'block',why:'main-broken'};return env.state}
 const pl=plan(meta,d,pn);let res=pl;
 if(pl.state==='pend'||pl.state==='behind'){
  const L=ledOf(d);let recs=[];
  if(pl.state==='behind'){recs=await range(h,pl.from,pl.to);ctx.check();
   const vc=verifyChain({seq:L.seq,h:L.h},recs,L.sid);
   if(!vc.ok||vc.seq!==meta.seq||vc.h!==meta.h){await quarantine(h,{why:'chain',detail:vc,mainSeq:L.seq,metaSeq:meta.seq});env.state={state:'block',why:'chain'};return env.state}
   await hook(env,'reconcile-apply');
   const sv=ctx.saveMain(dd=>{const LL=ledOf(dd);if(!LL||LL.seq!==L.seq||LL.h!==L.h)return {ok:false,why:'moved'};for(const r of recs){const a=applyRec(dd,r);if(!a.ok)return a}return true});
   if(!sv.ok){env.state={state:'block',why:'apply-'+(sv.why||'fail')};return env.state}}
  const pend=(await pendList(h)).filter(r=>r.seq<=meta.seq);ctx.check();
  const md=await markDone(h,pend.map(r=>r.id));if(!md.ok){env.state={state:'pend',why:'done-fail'};return env.state}
  res={state:'ok',rolled:recs.length,done:md.n}}
 else if(pl.state==='block'){await quarantine(h,{why:pl.why,metaSeq:meta&&meta.seq,mainSeq:ledOf(d)&&ledOf(d).seq})}
 if(o.full&&res.state==='ok'){const fv=await fullVerify(h,ctx.readMain());if(!fv.ok){await quarantine(h,{why:'full',bad:fv.bad.slice(0,5)});res={state:'block',why:'full-'+fv.bad[0].why}}}
 env.state=Object.assign({at:Date.now()},res);return env.state}
/* 저장 공간 추정 (D7): 본 저장·백업 2벌 + 손상 원본 보존 여유 + IDB 레코드·미완료 복구 여유. 추정일 뿐 쓰기 성공을 보장하지 않는다 */
async function space(env,d,recBytes){const ls=env.ls||root.localStorage;let used=0;try{for(let i=0;i<ls.length;i++){const k=ls.key(i);used+=k.length+(ls.getItem(k)||'').length}}catch(e){return {ok:false,why:'ls-read'}}
 const main=JSON.stringify(d).length+recBytes;const cur=(ls.getItem('brainpark-rpg2-v1')||'').length+(ls.getItem('brainpark-rpg2-backup-v1')||'').length;
 const need=main*2+main-cur;const limit=env.lsLimit||LS_LIMIT;const free=limit-used;
 if(need>free)return {ok:false,why:'space-ls',need,free};
 const sto=env.storage||(root.navigator&&root.navigator.storage);
 if(sto&&typeof sto.estimate==='function'){try{const e=await sto.estimate();if(e&&Number.isFinite(e.quota)&&Number.isFinite(e.usage)&&e.quota-e.usage<recBytes*4+65536)return {ok:false,why:'space-idb',need:recBytes*4+65536,free:e.quota-e.usage}}catch(e){}}
 return {ok:true,need,free}}
/* 거래 공통: 잠금 → 대조(ok 여야 함) → 확인 → 공간 → pend → (완료) → 본 저장(+백업) → done → 해제 */
async function commitIn(ctx,env,o){const h=env.idb;
 const st=await reconcileIn(ctx,env);if(st.state!=='ok')return {ok:false,why:'state-'+(st.why||st.state)};
 const d=ctx.readMain();const L=ledOf(d);if(!L)return {ok:false,why:'unbound'};
 const pre=o.pre(d,L);if(!pre.ok)return pre;
 const ex=await getRec(h,o.id);ctx.check();if(ex)return {ok:false,why:'dup-id',rec:ex};
 const sp=await space(env,d,JSON.stringify(pre.rec).length+256);ctx.check();if(!sp.ok)return {ok:false,why:sp.why,space:sp};
 await hook(env,'pend-before');ctx.check();
 const ap=await appendPend(h,Object.assign({id:o.id,sid:L.sid,at:env.now?env.now():Date.now()},pre.rec));
 if(!ap.ok)return {ok:false,why:ap.why,error:ap.error};
 await hook(env,'pend-after');
 const sv=ctx.saveMain(dd=>{const a=applyRec(dd,ap.rec);return a.ok?true:a});
 if(!sv.ok)return {ok:false,why:'main-'+(sv.why||'fail'),pend:ap.rec.id,sv:{why:sv.why,backup:sv.backup}};
 await hook(env,'main-after');
 const md=await markDone(h,[ap.rec.id]);if(!md.ok)return {ok:true,pendLeft:true,rec:ap.rec};
 await hook(env,'done-after');
 return {ok:true,rec:ap.rec,backup:sv.backup!==false}}
/* 판매 (검사 전용 경로): 가방에 있고, 사본·정산 기록에 없는 장비. 금액은 호출 쪽 price(item) (검사용 고정 값) */
function sell(env,uid,o){o=o||{};return env.SAVE.settle('ledger-sell',ctx=>commitIn(ctx,env,{id:sellId(uid),pre:(d,L)=>{
  const it=(d.bag||[]).find(x=>x&&x.uid===uid);if(!it)return {ok:false,why:'not-in-bag'};
  const s=hasId(L.sold,uid,'S');if(s==null)return {ok:false,why:'copy-corrupt'};if(s)return {ok:false,why:'dup-sold'};
  const g=env.price(it);if(!Number.isInteger(g)||g<0)return {ok:false,why:'price'};
  return {ok:true,rec:{kind:'sell',uid,gold:g,mv:it.mv==null?null:it.mv}}}}),o)}
/* 상자 개봉 (검사 전용 경로): 기록이 있으면 그 장비 객체를 그대로 쓴다 (마스터 버전이 바뀌어도 다시 만들지 않음). 없을 때만 gen(bid) */
function openBox(env,bid,gen,o){o=o||{};return env.SAVE.settle('ledger-box',async ctx=>{const h=env.idb;
  const ex=h&&h.ok&&!h.closed?await getRec(h,boxId(bid)):null;ctx.check();
  if(ex){const st=await reconcileIn(ctx,env);if(st.state!=='ok')return {ok:false,why:'state-'+(st.why||st.state)};
   const d=ctx.readMain();return hasId(ledOf(d).opened,bid,'O')?{ok:true,already:true,rec:ex}:{ok:false,why:'unapplied'}}
  return commitIn(ctx,env,{id:boxId(bid),pre:(d,L)=>{const item=gen(bid);if(!item||item.uid!==boxUid(bid))return {ok:false,why:'gen'};
   return {ok:true,rec:{kind:'box',uid:item.uid,gold:null,mv:item.mv==null?null:item.mv,item}}}})},o)}
/* 대조만 (시작·왕국 진입 때 쓸 경로. 이번 단계는 검사에서만) */
const reconcile=(env,o)=>env.SAVE.settle('ledger-reconcile',ctx=>reconcileIn(ctx,env,o).then(s=>Object.assign({ok:s.state==='ok'},s)),o&&o.settle);
/* 연결 (검사 전용): 본 저장에 d.led 가 없고 정산 기록도 없을 때만 새 sid 로 묶는다. 기록이 있으면 sid 누락을 새 캐릭터로 보지 않고 차단 */
function bind(env,cr){return env.SAVE.settle('ledger-bind',async ctx=>{const h=env.idb;if(!h||!h.ok||h.closed)return {ok:false,why:'idb'};
  const meta=await readMeta(h);ctx.check();const d=ctx.readMain();if(!d)return {ok:false,why:'main-broken'};const L=ledOf(d);
  if(L){if(meta)return meta.sid===L.sid?{ok:true,existed:true,sid:L.sid}:{ok:false,why:'sid'};if(L.seq>0)return {ok:false,why:'ledger-missing'};const im=await initMeta(h,L.sid);return Object.assign({sid:L.sid},im)}
  if(meta&&meta.seq>0)return {ok:false,why:'sid-missing'};
  const sid=meta?meta.sid:newSid(cr);if(!meta){const im=await initMeta(h,sid);if(!im.ok)return im}ctx.check();
  const sv=ctx.saveMain(dd=>bindNew(dd,sid)?true:{ok:false,why:'raced'});return sv.ok?{ok:true,sid,created:true}:{ok:false,why:sv.why||'save'}})}
/* 저장소 보존 요청 (D5): 한 번만. 결과는 d.led.persist 에 기록. 게임 진행과 무관. 이번 단계에서는 게임에서 부르지 않는다 */
async function persistOnce(env){const sto=env.storage||(root.navigator&&root.navigator.storage);
 return env.SAVE.settle('ledger-persist',async ctx=>{const d=ctx.readMain();const L=ledOf(d);if(!L)return {ok:false,why:'unbound'};if(L.persist)return {ok:true,asked:false,prev:L.persist};
  let granted=null;if(sto&&typeof sto.persist==='function'){try{granted=!!(await sto.persist())}catch(e){granted=false}}else granted='unsupported';ctx.check();
  const sv=ctx.saveMain(dd=>{const LL=ledOf(dd);if(!LL)return {ok:false,why:'unbound'};if(LL.persist)return {ok:true,noSave:true};LL.persist={at:Date.now(),granted};return true});
  return {ok:!!sv.ok,asked:true,granted}})}

const API={V,DB,GENESIS,NOTICE,LS_LIMIT,ID_RE,hash64,canonJSON,sumOf,chainOf,rand128,newSid,newUid,sellId,boxId,boxUid,encodeIds,decodeIds,checkIds,hasId,appendId,ledOf,bindNew,applyRec,verifyChain,plan,notices,
 open,close,readMeta,getRec,pendList,pendCount,range,allRecs,count,initMeta,appendPend,markDone,quarantine,quarList,fullVerify,canChange,reconcileIn,space,commitIn,sell,openBox,reconcile,bind,persistOnce};
if(isNode)module.exports=API;else (root.BP2=root.BP2||{}).LEDGER=API;
})(typeof window!=='undefined'?window:globalThis);
