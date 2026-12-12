// Phase 28.7-3A-1 추가 안전성 검증 (CI 단계 아님. 제품 코드 무수정, 기존 검사 합격 기준과 무관한 진단 전용)
// 실행: node tests/rpg2-ledger-audit.js   환경 변수 N(반복, 기본 1), ONLY(사례 쉼표 목록), PORT
// 출력: 사례별 {id, v(SAFE|DEFECT|RISK), 반복 중 판정 분포, 첫 회 세부}. 마지막 줄 SUMMARY.
//  SAFE   = 안전한 동작을 지킴
//  DEFECT = 안전한 동작을 어김이 재현됨 (제품 결함 후보)
//  RISK   = 결과는 안전하지만 다른 층에만 기대거나, 의도적 조작(해시 재계산)이 있어야 생기거나, 전체 검증에서만 잡힘
const {chromium}=require('playwright');const U=require('./_util');const LG=require('../rpg2/ledger.js');
const PORT=+process.env.PORT||8975,N=+process.env.N||1,ONLY=(process.env.ONLY||'').split(',').filter(Boolean),J=JSON.stringify;
const want=k=>!ONLY.length||ONLY.includes(k);const res={};
const add=(id,v,d)=>{const r=res[id]=res[id]||{id,n:0,dist:{},d:null,diff:null};r.n++;r.dist[v]=(r.dist[v]||0)+1;if(!r.d){r.d=d;r.v=v}else if(v!==r.v&&!r.diff)r.diff={v,d}};
/* ---------- 3. 압축 사본 (Node, 순수 함수) ---------- */
function copyCases(){
 const hx=c=>c.repeat(32),ids=['e:k:'+hx('a'),'e:k:'+hx('b'),'e:box:b1'];const s=LG.encodeIds(ids,'S');
 const parts=str=>{const p=str.split(';');return {tv:p[0],cnt:p[1],hash:p[2],pre:p[3],body:p.slice(4).join(';')}};
 const join=o=>[o.tv,o.cnt,o.hash,o.pre,o.body].join(';');const rehash=o=>{o.hash=LG.hash64(o.body);return join(o)};
 const mod=(f,re)=>{const o=parts(s);f(o);return re?rehash(o):join(o)};
 const judge=(id,str,re,o)=>{o=o||{};const c=LG.checkIds(str,'S'),dd=LG.decodeIds(str,'S');const has=LG.hasId(str,o.probe||ids[0],'S');
  const same=dd.ok&&J(dd.ids)===J(o.expect||ids);let v;
  if(!c.ok)v='SAFE';else if(!dd.ok||!same)v=re?'RISK':'DEFECT';else v=(has===true)?'SAFE':'RISK';
  add(id,v,{needsRehash:!!re,checkIds:c.ok?'통과':c.why,decodeIds:dd.ok?(same?'같은 목록':'다른 목록 '+dd.ids[0]):dd.why,hasId:has})};
 judge('C1 형식 버전 S1→S2',mod(o=>o.tv='S2'));
 judge('C2 개수 3→7 (본문 해시 그대로)',mod(o=>o.cnt='7'));
 judge('C2b 개수 3→03 (같은 수, 다른 표기)',mod(o=>o.cnt='03'));
 judge('C2c 개수 3→0 (본문 있음)',mod(o=>o.cnt='0'));
 judge('C3 접두어 목록 값 변경 e:k:→e:x:',mod(o=>o.pre=o.pre.replace('|e:k:','|e:x:')));
 judge('C3b 접두어 목록 순서 바꿈',mod(o=>{const a=o.pre.split('|').slice(1);o.pre='|'+a.reverse().join('|')}));
 judge('C3c 접두어 목록 항목 삭제',mod(o=>{const a=o.pre.split('|').slice(1);o.pre='|'+a.slice(0,1).join('|')}));
 judge('C3d 쓰지 않는 접두어 추가',mod(o=>o.pre+='|z:'));
 judge('C4 접두어 번호 변경 (해시 그대로)',mod(o=>o.body=o.body.replace(/^0/,'1')));
 judge('C4r 접두어 번호 변경 (해시 재계산)',mod(o=>o.body=o.body.replace(/^0/,'1'),1),1);
 judge('C5 압축 본문 한 글자 변경',mod(o=>o.body=o.body.slice(0,5)+(o.body[5]==='A'?'B':'A')+o.body.slice(6)));
 judge('C6 해시 변경',mod(o=>o.hash=(o.hash[0]==='0'?'1':'0')+o.hash.slice(1)));
 judge('C7 중복 ID (해시·개수 재계산)',mod(o=>{const e=o.body.split(',');o.body=e.concat(e[0]).join(',');o.cnt='4'},1),1);
 judge('C7b 중복 ID (해시만 재계산, 개수 그대로)',mod(o=>{const e=o.body.split(',');o.body=e.concat(e[0]).join(',')},1),1);
 judge('C8 잘못된 문자 (= 값에 !, 해시 재계산)',mod(o=>o.body=o.body.replace('=b1','=b!'),1),1,{probe:ids[0]});
 judge('C9 비정상 숫자 표기: 접두어 번호 0→00 (해시 재계산)',mod(o=>o.body=o.body.replace(/^0~/,'00~'),1),1);
 {const many=Array.from({length:11},(_,i)=>'p'+i+':'+hx('c'));const s2=LG.encodeIds(many,'S');const o=parts(s2);o.body=o.body.replace(/(^|,)a~/,'$1A~');o.hash=LG.hash64(o.body);
  judge('C9b 비정상 숫자 표기: 접두어 번호 a→A (해시 재계산)',join(o),1,{expect:many,probe:many[10]})}
 judge('C10 128비트 값 남는 비트 손상 (22자, 해시 재계산)',mod(o=>{const e=o.body.split(',');const v=e[0].slice(2);const last=v[21];e[0]='0~'+v.slice(0,21)+(last==='A'?'B':'A');o.body=e.join(',')},1),1);
 judge('C10b 128비트 값 21자 (해시 재계산)',mod(o=>{const e=o.body.split(',');e[0]=e[0].slice(0,-1);o.body=e.join(',')},1),1);
 judge('C10c 128비트 ID 를 = 형식으로 (같은 ID 다른 표기, 해시 재계산)',mod(o=>{const e=o.body.split(',');e[0]='0='+hx('a');o.body=e.join(',')},1),1);
 judge('C10d 128비트 자리에 대문자 16진 (= 형식, 해시 재계산)',mod(o=>{const e=o.body.split(',');e[0]='0='+hx('A');o.body=e.join(',')},1),1);
 // appendId 가 손상 머리말을 이어 쓰는가 (C2·C3 의 다음 쓰기)
 {const c2=mod(o=>o.cnt='7');const a=LG.appendId(c2,'e:k:'+hx('d'),'S');add('C11 개수 변조 뒤 appendId',a.ok?'DEFECT':'SAFE',{appendId:a.ok?'추가됨, 새 머리 개수 '+LG.checkIds(a.str,'S').count+' (실제 4)':a.why,decodeAfter:a.ok?LG.decodeIds(a.str,'S').why||'ok':null})}
 {const c3=mod(o=>o.pre=o.pre.replace('|e:k:','|e:x:'));const a=LG.appendId(c3,'e:k:'+hx('d'),'S');add('C11b 접두어 변조 뒤 appendId',a.ok?'DEFECT':'SAFE',{appendId:a.ok?'추가됨':a.why,hasSoldBefore:LG.hasId(c3,ids[0],'S'),decodeAfter:a.ok?(LG.decodeIds(a.str,'S').ok?'복원은 되지만 기존 2건이 e:x: 로':'손상'):null})}
}
(async()=>{
 if(ONLY.length===0||ONLY.some(x=>x[0]==='C'))copyCases();
 const srv=await U.serve(PORT);const b=await chromium.launch();
 try{const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGEERR '+e.message));
  await p.goto(`http://127.0.0.1:${PORT}/index.html#bptest`);await p.waitForFunction(()=>window.BP2&&BP2.SAVE&&BP2.SAVEK);
  await p.addScriptTag({url:'/rpg2/ledger.js'});await p.addScriptTag({url:'/tests/rpg2-ledger-audit-page.js'});await p.evaluate(()=>__T.watch());
  const ids=(await p.evaluate(()=>Object.keys(__C))).filter(want);const t0=Date.now();
  for(let i=0;i<N;i++){for(const id of ids){const db='au-'+id+'-'+i;let r;
    try{r=await p.evaluate(([id,db])=>__C[id](db).catch(e=>({v:'ERROR',d:String(e&&e.stack||e)})),[id,db])}catch(e){r={v:'ERROR',d:String(e)}}
    add(id,r.v,r.d);await p.evaluate(db=>{window.__lhook=null;return __T.del(db)},db)}
   if(N>1&&(i+1)%10===0)console.log(`.. ${i+1}/${N} ${Math.round((Date.now()-t0)/1000)}s`)}
  await ctx.close()}finally{await b.close();srv.kill()}
 for(const r of Object.values(res))console.log(J({id:r.id,v:r.v,n:r.n,dist:r.dist,d:r.d,diff:r.diff||undefined}));
 const vs=Object.values(res);const stable=vs.every(r=>Object.keys(r.dist).length===1);
 console.log('SUMMARY '+J({N,stable,cases:vs.length,DEFECT:vs.filter(r=>r.v==='DEFECT').map(r=>r.id.split(' ')[0]),RISK:vs.filter(r=>r.v==='RISK').map(r=>r.id.split(' ')[0]),SAFE:vs.filter(r=>r.v==='SAFE').length,ERROR:vs.filter(r=>r.dist.ERROR).map(r=>r.id)}))})();
