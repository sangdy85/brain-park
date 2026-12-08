// 정상 성장 경로 회귀 검사: 새 캐릭터(1레벨)가 저장값을 억지로 바꾸지 않고 사냥·상점·여관·물약·전직만으로
// 4개 직업 × 플레이어 유형 모두 100단계까지 가는지, 막히는 단계가 없는지, 보통 유형이 5차 전직까지 닿는지 (tools/sim-balance.js)
const {serve,check,done}=require('./_util');const {simulate,CFG}=require('../tools/sim-balance');
(async()=>{const port=8796,srv=await serve(port);
try{const {res}=await simulate(port,Object.assign({},CFG,{seeds:2}));
 check(res.length===4*5*2,'시뮬레이션 수 '+res.length);
 const stuck=res.filter(x=>x.cleared<100||x.stuck).map(x=>`${x.cls}/${x.type}:${x.cleared}`);check(!stuck.length,'100단계까지 못 감 '+stuck);
 const norm=res.filter(x=>x.type!=='careless');check(norm.every(x=>x.job===5&&x.lv===100),'5차 전직 '+norm.filter(x=>x.job<5).map(x=>x.cls+'/'+x.type+':'+x.job));
 const tooHard=[];res.filter(x=>x.type==='normal'||x.type==='nudged').forEach(x=>x.st.forEach((s,i)=>{if(s.att>=8)tooHard.push(`${x.cls}/${x.type}:${i+1}단계 ${s.att}번`)}));
 check(!tooHard.length,'한 단계에 8번 넘게 도전 '+tooHard.slice(0,5));
 const tiers=res.filter(x=>x.type==='normal').map(x=>x.jobs.map(j=>j.stage));check(tiers.every(t=>t[1]<=45&&t[2]<=70&&t[3]<=90),'전직 시점 '+JSON.stringify(tiers[0]));
 // Phase 19 경제: 학습 몫, 73단계 이후에도 코인을 씀(쌓이지 않음), 강화·제작·펫·끝판이 막히지 않음
 const N=res.filter(x=>x.type==='normal'),mean=a=>a.reduce((p,q)=>p+q,0)/a.length;
 const lrn=mean(N.map(x=>x.inc.learnFirst+x.inc.learnRep+x.inc.guildLearn)),hunt=mean(N.map(x=>x.inc.hunt+x.inc.boss));check(lrn/(lrn+hunt)>=.25,'학습 코인 몫 '+Math.round(lrn/(lrn+hunt)*100)+'%');
 const late=N.map(x=>x.regIO.slice(7).reduce((a,r)=>[a[0]+r.in,a[1]+r.out],[0,0]));check(late.every(([i,o])=>o>=i*.85),'71~100단계 코인 사용 '+JSON.stringify(late));
 check(res.every(x=>x.coins>=0&&Number.isFinite(x.coins)),'코인 음수');
 const act=res.filter(x=>!['careless','nudged'].includes(x.type));
 check(act.every(x=>x.crafts.length>0&&x.enhAt100>0),'100단계 전 제작·강화를 함');
 check(act.every(x=>x.creation&&x.post.tower===50&&x.post.legend===10&&x.post.rushClears>=1),'끝판: 창조 8부위·탑 50층·전설 10·보스 러시 '+act.filter(x=>!(x.creation&&x.post.tower===50)).map(x=>x.cls+'/'+x.type+':'+x.post.tower).slice(0,3));
 check(act.every(x=>x.post.def/Math.max(1,x.post.fights)<.3),'끝판 패배율');
 check(res.filter(x=>x.type!=='careless').every(x=>x.pet.pet30),'펫 Lv30까지 자람 '+res.filter(x=>!x.pet.pet30).map(x=>x.cls+'/'+x.type).slice(0,3));
}finally{srv.kill()}done('balance')})().catch(e=>{console.error(e);process.exit(1)});
