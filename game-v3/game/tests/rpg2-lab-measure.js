// 3차 E7·ID 충돌: 시험 정책(lab-1)으로 만든 실제 장비 크기 재측정과 64비트 ID 충돌 확률 (측정 스크립트, 합격 판정 없음)
'use strict';
const LAB=require('../rpg2/lab.js'),EG=require('../rpg2/equip-gen.js'),D=require('../rpg2/data.js'),LG=require('../rpg2/ledger.js');
const N=+process.argv[2]||20000;const sizes=[],byG={};let fail=0;
const slots=D.EQUIP_SLOTS.map(s=>s[0]);
for(let i=0;i<N;i++){const lv=1+(i%50),slot=slots[i%slots.length],cls=D.CLASS_ORDER[i%4];
 const al=EG.gradesFor?null:null;const grades=['common','rare','epic','legendary'];const grade=grades[(i>>2)%4];
 const r=EG.generate({mv:1,slot,lv,grade,cls:/ring|necklace/.test(slot)?undefined:cls,playerCls:cls,seed:'m'+i},LAB.LAB_POLICY);
 if(!r.ok){fail++;continue}const it=Object.assign({uid:'e:box:k'+(i.toString(16).padStart(16,'0'))},r.item);const n=JSON.stringify(it).length;sizes.push(n);(byG[grade]=byG[grade]||[]).push(n)}
const st=a=>{a=a.slice().sort((x,y)=>x-y);const s=a.reduce((x,y)=>x+y,0);return {n:a.length,avg:+(s/a.length).toFixed(1),p50:a[a.length>>1],p95:a[Math.floor(a.length*.95)],max:a[a.length-1]}};
const all=st(sizes);const out={policy:LAB.LAB_POLICY.id,generated:sizes.length,genFail:fail,all,byGrade:Object.fromEntries(Object.entries(byG).map(([k,v])=>[k,st(v)]))};
// 저장 한도 대비: 본 저장 + 백업 2벌 (원장 공간 검사와 같은 3배 계산)
const LIM=4900000;out.capacity={lsLimit:LIM,itemsAt3x_avg:Math.floor(LIM/3/all.avg),itemsAt3x_max:Math.floor(LIM/3/all.max),bag100_bytes:all.avg*100,bag500_bytes:all.avg*500};
// 64비트 ID 충돌 (생일 근사 p≈n²/2^65)
const p=n=>n*n/Math.pow(2,65);out.collision64={n1e3:p(1e3),n1e4:p(1e4),n1e5:p(1e5),n1e6:p(1e6),note:'상자 bid=k+hash64(지급 키). 원장 레코드 id(box:bid)는 IndexedDB 키로 유일 보장, 가방 uid 덮어쓰기는 openBox 가 거부'};
console.log(JSON.stringify(out,null,1));
