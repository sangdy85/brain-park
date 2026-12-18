// 2026-12-18 사용자 "지금 내가 확정이라고 한 자세가 기준이 되야돼. 무기 등급이나 다른 외적 요소가 바껴도 확정 모션 기반으로 무기 색만 바꾸고"
// 무기 등급 6종마다(전투 화면 기준) 마법사 확정 자세 키가 ① 확정 기준 그림을 가리키고 ② 그 그림의 무기 색 판(c6/<등급>/<같은 이름>)으로만 바뀌는지,
// 궁수·도사·검사 전용 자세(c8 피격·방어·승리)가 대기 그림으로 되돌아가지 않는지 확인. 실제 전투 재생 검사는 tools/qa/c10-gear-pose.sh
'use strict';
const {chromium}=require('playwright');const {serve,check,done}=require('./_util');const path=require('path');
const GR=['common','uncommon','rare','epic','legendary','mythic'];const A='../game/lab/art/';
const EXP={idle:'c0/c0.mage.ready',c5ready:'c5/c5.mage.ready',c5windup:'c5/c5.mage.windup',c5strike:'c5/c5.mage.strike',c5follow:'c5/c5.mage.follow',
 hurt:'c8/c8.mage.hurt',hurtBig:'c8/c8.mage.hurtBig',guard:'c9/c9.mage.guard2',c9g1:'c9/c9.mage.guard1',win:'c0/c0.mage.rest',faint:'c9/c9.mage.down'};
EXP.c7fbready='c5/c5.mage.ready';EXP.c7fbstrike='c5/c5.mage.strike';
// 12-18 05:11Z 사용자 "스킬 쓸 때는 기본 무기": c7… 스킬 자세 키는 모든 등급에서 기본 그림
for(let i=1;i<=7;i++)EXP['c7bf'+i]='c7/c7.mage.bf'+i;for(const n of ['mt1','mt2','mt2b','mt3','mt4','mt4b','mt5','mt6','mt7'])EXP['c7'+n]='c7/c7.mage.'+n;
// 다른 세 직업: 어떤 전용 그림이 연결되든(c8·c7 등 다른 작업이 바꿀 수 있음) 무기 등급 기능이 공식 대기·휴식 그림으로 되돌리지 않는지만 본다
const OTHER={'sword.hurt':'c0/c0.sword.ready','sword.guard':'c0/c0.sword.ready','archer.hurt':'c0/c0.archer.ready','archer.guard':'c0/c0.archer.ready','archer.win':'c0/c0.archer.rest','tao.hurt':'c0/c0.tao.ready','tao.guard':'c0/c0.tao.ready','tao.win':'c0/c0.tao.rest'};
(async()=>{const port=+process.env.PORT||8931;let srv=null;try{srv=await serve(port,path.join(__dirname,'..','..'))}catch(e){}
 const base=srv?`http://127.0.0.1:${port}`:'http://127.0.0.1:8990';const b=await chromium.launch();const errs=[];
 try{for(const g of GR){const p=await b.newPage();p.on('pageerror',e=>errs.push(g+' '+e.message));
  await p.goto(`${base}/proto/index.html?theme=c&acct=c10t${Date.now()%1e5}&c6g=${g}`);await p.waitForTimeout(2000);
  const r=await p.evaluate(()=>{const C6=C6_GEAR;C6.scr='battle';C6.apply();const o={};for(const k in CP_ART)if(k.startsWith('cp.hero.'))o[k]={f:CP_ART[k].f,b:C6.base(k)};
    o.__F=C6.F;C6.apply();o.__again=Object.keys(CP_ART).filter(k=>k.startsWith('cp.hero.')).every(k=>CP_ART[k].f===o[k].f);return o});
  const nm=f=>(f||'').split('/').pop().replace(/\.webp$/,'');
  for(const k in EXP){const e=r['cp.hero.mage.'+k];check(!!e,`${g} 마법사 ${k} 키 있음`);if(!e)continue;
   check(e.b===A+EXP[k]+'.webp',`${g} 마법사 ${k} 기준 그림 = 확정 ${EXP[k]} (지금 ${e.b})`);
   const sk=k.startsWith('c7');const want=(g==='common'||sk)?e.b:(r.__F[nm(e.b)]||{})[g];check(!!want,`${g} 마법사 ${k} 무기 색 판 있음`);check(e.f===want,`${g} 마법사 ${k} 화면 그림 = ${sk?'기본 무기(스킬)':'기준 그림의 무기 색 판'} (지금 ${e.f})`)}
  for(const k in OTHER){const e=r['cp.hero.'+k];check(e&&e.b&&e.b!==A+OTHER[k]+'.webp'&&(g==='common'||e.f!==A+OTHER[k]+'.webp'),`${g} ${k} 전용 자세가 대기·휴식 그림으로 되돌아가지 않음 (지금 ${e&&e.b})`)}
  check(r.__again,`${g} 다시 적용해도 그림 그대로(되돌림 없음)`);await p.close()}}
 finally{await b.close();if(srv)srv.kill()}
 check(!errs.length,'화면 오류 0 '+errs.slice(0,2).join(' | '));done('c10 무기 등급 + 확정 자세')})();
