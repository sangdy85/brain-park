// 학습 보상(칭호·펫·캐릭터 외형·무기 스킨·스킬 이펙트) RPG 연동 검사
// - 연 보상만 고를 수 있고(잠긴 보상은 강제로 눌러도 안 됨), 같은 보상 id가 두 번 생기지 않음
// - 꾸미기 전후로 능력치(pstats)와 전투 공격 숫자 버튼이 똑같음, 새로고침 후에도 꾸미기가 남음
const {chromium}=require('playwright');const {serve,newApp,check,done}=require('./_util');
const SAVE=JSON.stringify({name:'하늘',age:8,sound:false,day:null,run:null,carry:{},coins:300,
 learn:{v:1,rew:{t10:1,pet1:1,skin1:1,wsk1:1,fx1:1,m_det:1}},
 rpg:{cls:'mage',lv:30,hp:9999,cleared:60,uid:3,inv:[{u:1,k:'weapon:mage:3'},{u:2,k:'armor:2'}],eq:{weapon:1,armor:2},opt:{gfx:'high',shake:false,calc:false}}});
(async()=>{const port=8793,srv=await serve(port);const b=await chromium.launch();
try{const {p,errs}=await newApp(b,port,{save:SAVE});
 const snap=()=>p.evaluate(()=>{const {go,battle,pstats}=__bpT;const ps=JSON.stringify(pstats());go(()=>battle(55));const v=[...document.querySelectorAll('.sk')].map(x=>x.dataset.v+(x.classList.contains('lock')?'L':'')).join(',');go(__bpT.invScreen);return {ps,v}});
 const before=await snap();
 const ids=await p.evaluate(()=>LEARN.rewardList().map(r=>r.id));check(new Set(ids).size===ids.length,'보상 id 중복');
 await p.evaluate(()=>__bpT.go(__bpT.invScreen));
 const btn=await p.$$eval('[data-look]',x=>x.map(b=>b.dataset.look));check(btn.length===6,'고를 수 있는 보상 수 '+btn.length+' '+btn);
 const locked=await p.$$eval('.lklock',x=>x.length);check(locked>=8,'잠긴 보상 표시 '+locked);
 for(const k of ['title:t10','pet:pet1','skin:skin1','wskin:wsk1','fx:fx1']){await p.click(`[data-look="${k}"]`);await p.waitForTimeout(50)}
 await p.click('[data-look="title:m_det"]');
 let look=await p.evaluate(()=>BP.S.rpg.look);check(JSON.stringify(look)===JSON.stringify({title:'m_det',pet:'pet1',skin:'skin1',wskin:'wsk1',fx:'fx1'}),'꾸미기 저장 '+JSON.stringify(look));
 // 잠긴 보상 강제 선택 → 무시
 await p.evaluate(()=>{const x=document.createElement('button');x.dataset.look='pet:pet2';document.querySelector('.panel').appendChild(x);x.click()});
 look=await p.evaluate(()=>BP.S.rpg.look);check(look.pet==='pet1','잠긴 펫이 선택됨');
 // 다른 칸 id를 넣으면 무시 (칭호 칸에 펫)
 await p.evaluate(()=>{const x=document.createElement('button');x.dataset.look='title:pet1';document.querySelector('.panel').appendChild(x);x.click()});
 look=await p.evaluate(()=>BP.S.rpg.look);check(look.title==='m_det','칸이 다른 보상이 선택됨');
 const after=await snap();check(after.ps===before.ps,'꾸미기로 능력치가 바뀜');check(after.v===before.v,'꾸미기로 공격 숫자가 바뀜');
 // 화면에 보이는지: 마을 HUD 칭호, 캐릭터, 전투
 await p.evaluate(()=>__bpT.go(__bpT.charScreen));await p.waitForTimeout(600);await p.screenshot({path:'/tmp/rw_char.png'});
 check(await p.evaluate(()=>/탐정 마스터|마스터/.test(document.querySelector('.rhud').innerText)),'HUD 칭호');
 await p.evaluate(()=>__bpT.go(()=>__bpT.battle(55)));await p.waitForTimeout(1500);await p.screenshot({path:'/tmp/rw_battle.png'});
 // 해제
 await p.evaluate(()=>__bpT.go(__bpT.invScreen));await p.click('[data-look="pet:pet1"]');look=await p.evaluate(()=>BP.S.rpg.look);check(!look.pet,'펫 해제');
 await p.reload();look=await p.evaluate(()=>BP.S.rpg.look);check(look.title==='m_det'&&!look.pet&&look.fx==='fx1','새로고침 후 '+JSON.stringify(look));
 // 보상 기록이 없는 저장에서 look만 남아 있으면 그리지 않음
 const ghost=await p.evaluate(()=>{BP.S.learn.rew={};const t=document.createElement('div');return JSON.stringify(Object.keys((function(){try{return __bpT.lookDefs()}catch(e){return {err:1}}})()))});
 check(ghost==='[]','보상 없는데 꾸미기가 보임 '+ghost);
 check(errs.length===0,'콘솔 오류: '+errs.slice(0,3).join(' | '));
}finally{await b.close();srv.kill()}done('rewards')})();
