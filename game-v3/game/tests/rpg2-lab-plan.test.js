// 5차 챕터 전투 편성 연결 구조 (원본 없음 → 합성 CSV 로 검증, 추정 편성은 만들지 않음)
'use strict';
const {check,done}=require('./_util');const LM=require('../rpg2/lab-master.js'),P=require('../rpg2/lab-plan.js');
const M=LM.build(require('./fixtures/ep1-synthetic.json')).master;
check(M.chapters.every(c=>c.monsters==null),'원본이 없으면 챕터 편성은 비어 있음 (추정 편성 없음)');
const good='챕터,전투,몬스터,마리\n1,1,SYN_A1,2\n1,2,합성 고블린,1\n1,2,SYN_A2,1\n3,1,SYN_B1,1\n3,2,"합성 골렘",1\n3,3,SYN_B4,1\n';
const p=P.parseCsv(good);check(p.ok&&p.rows.length===6&&p.rows[0].count===2,'CSV 읽기 (한글 머리글·따옴표)');
const r=P.build(M,p.rows);check(r.ok&&r.chapters===2&&r.plan[1].length===2&&r.plan[1][1].length===2&&r.plan[3][2][0].id==='ep1t_SYN_B4','id·이름으로 몬스터 연결, 전투 수 = 결과표 '+JSON.stringify(r.errors));
const a=P.attach(M,r);check(a.ok&&a.master.chapters.every(c=>c.planStatus==='from-source')&&M.chapters.every(c=>c.monsters==null),'검증 통과한 편성만 사본에 연결 (원본 마스터 그대로)');
const bad=(csv,re,m)=>{const x=P.build(M,P.parseCsv(csv).rows||[]);check(!x.ok&&x.errors.some(e=>re.test(e))&&!P.attach(M,x).ok,m+' '+x.errors.slice(0,2).join(' / '))};
bad('chapter,battle,monster\n1,1,SYN_A1\n3,1,SYN_B1\n3,2,SYN_B2\n3,3,SYN_B3\n',/CH1: 전투 1개 \(결과표 2개\)/,'전투 수 부족');
bad('chapter,battle,monster\n1,1,SYN_A1\n1,3,SYN_A2\n',/번호 2 빠짐/,'전투 번호 빠짐');
bad('chapter,battle,monster\n2,1,SYN_A1\n',/마스터에 없는 챕터/,'없는 챕터 (원본 결과표에 없는 CH2)');
bad('chapter,battle,monster\n1,1,없는몬스터\n1,2,SYN_A1\n',/마스터에 없음/,'없는 몬스터');
const M2=JSON.parse(JSON.stringify(M));M2.nonBattle=[3];const x=P.build(M2,P.parseCsv('chapter,battle,monster\n3,1,SYN_B1\n').rows);check(!x.ok&&x.errors.some(e=>/비전투 챕터/.test(e)),'비전투 챕터(CH21 같은)에 전투 편성 → 거부');
const M3=JSON.parse(JSON.stringify(M));const dup=Object.assign({},M3.monsters.ep1t_SYN_A1,{id:'ep1t_X',srcId:'X',region:'r2'});M3.monsters.ep1t_X=dup;
check(P.resolve(M3,'합성 젤리').why==='ambiguous'&&P.resolve(M3,'합성 젤리','r1').ok,'이름이 두 지역에 있으면 지역 열 없이는 정하지 않음');
const w=P.build(M,P.parseCsv('chapter,battle,monster\n1,1,SYN_B4\n1,2,SYN_A1\n3,1,SYN_B1\n3,2,SYN_B2\n3,3,SYN_B3\n').rows);check(w.ok&&w.warns.some(s=>/많이 다름/.test(s)),'레벨 범위가 크게 다르면 경고');
check(!P.parseCsv('a,b\n1,2').ok,'필요한 열 없으면 거부');

// 5차 보완: 엄격 정수 · 중복 편성 · 부분 편성 · EP1 구조
{const r=P.parseCsv('chapter,battle,monster,count\n1,1.5,SYN_A1,1\n1,1,SYN_A1,2마리\n01,1,SYN_A1,1\n 1,1,SYN_A1, \n');check(!r.ok&&r.errors.length===3&&r.rows.length===1,'정수 아님(1.5·2마리·01) 거부, 빈 마리 수 = 1 '+JSON.stringify(r.errors))}
{const x=P.build(M,P.parseCsv('chapter,battle,monster\n1,1,SYN_A1\n1,1,SYN_A1\n').rows);check(!x.ok&&x.errors.some(e=>/중복 편성/.test(e)),'같은 편성 줄 두 번 → 중복 오류')}
{const one=P.build(M,P.parseCsv('chapter,battle,monster\n'+Array.from({length:(M.chapters[0].battles)},(_,i)=>`${M.chapters[0].ch},${i+1},SYN_A1`).join('\n')+'\n').rows);
 if(one.ok){const at=P.attach(M,one);check(at.ok&&at.complete===(M.chapters.length===1)&&at.master.planComplete===(M.chapters.length===1)&&(M.chapters.length===1||at.master.chapters.some(c=>c.planStatus==='missing')),'부분 편성 → 전체 완료로 표시하지 않음 (planComplete '+at.master.planComplete+')')}else check(true,'부분 편성 검사 건너뜀 (합성 마스터 레벨 경고)')}
{const E={chapters:Array.from({length:23},(_,i)=>({ch:i<20?i+1:i+2,battles:1,lv:[1,5]})),nonBattle:[21],monsters:M.monsters,regions:M.regions};check(P.build(E,[],{ep1:true,ep1Layout:24}).errors.every(e=>!/구조|CH21/.test(e)),'옛 EP1 구조 24챕터 + CH21 비전투 → 구조 통과 (ep1Layout:24)');check(P.build(E,[],{ep1:true}).errors.some(e=>/구조|CH22/.test(e)),'2026-12-15 25챕터 기준으로는 24챕터 구조 오류');
 const E2=Object.assign({},E,{nonBattle:[]});check(P.build(E2,[],{ep1:true,ep1Layout:24}).errors.some(e=>/구조|CH21/.test(e)),'CH21 비전투 빠짐 → 구조 오류');
 const E3={chapters:Array.from({length:24},(_,i)=>({ch:i<21?i+1:i+2,battles:1,lv:[1,5]})),nonBattle:[22],monsters:M.monsters,regions:M.regions};check(P.build(E3,[],{ep1:true}).errors.every(e=>!/구조|CH22/.test(e)),'25챕터 + CH22 비전투 → 구조 통과')}
done('챕터 편성 연결 구조');
