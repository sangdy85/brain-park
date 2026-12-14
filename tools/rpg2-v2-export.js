#!/usr/bin/env node
/* 통합 개선 v2.0 · 산출물 내보내기 (PHASE 15.5): 코드에 들어 있는 마스터를 사람이 읽는 파일로 꺼낸다. 원본 몬스터 수치는 넣지 않는다 (ID·이름 코드만).
   node tools/rpg2-v2-export.js <출력폴더>
   → ep1-v2-chapters.json (챕터·스토리·보상·편성), ep1-v2-plan.csv (전투 회차별 몬스터 ID·수), side-quests.json, kingdom-master.json,
     equipment-policy.json, exam-bank.json (1,100세트 전체·정답·풀이), exam-bank-report.json, exam-age-table.json, reward-job-policy.json */
'use strict';
const fs=require('fs'),path=require('path');const R=p=>require(path.join(__dirname,'../rpg2',p));
const E=R('ep1-v2.js'),K=R('kd2-data.js'),EX=R('exam.js'),XB=R('exam-bank.js'),V2=R('lab-v2.js');
const OUT=process.argv[2];if(!OUT){console.error('출력 폴더를 주세요');process.exit(2)}fs.mkdirSync(OUT,{recursive:true});
const w=(n,o)=>{const p=path.join(OUT,n);fs.writeFileSync(p,typeof o==='string'?o:JSON.stringify(o,null,1));return p};
const ver=E.verify();
w('ep1-v2-chapters.json',{version:E.VERSION,note:'몬스터 코드 → 원본 ID 는 CODE 표. 수치(HP·공격력 등)는 비공개 원본(brainpark_ep1_monster_balance_v2.json)에서 읽음',verify:ver,CODE:E.CODE,BOSS_CODES:E.BOSS_CODES,NEW_MON:E.NEW_MON,REGIONS:E.REGIONS,CHAPTERS:E.CHAPTERS,SKILL_UNLOCK:E.SKILL_UNLOCK,TARGET:E.TARGET});
w('ep1-v2-plan.csv',E.planCsv());
w('side-quests.json',{SIDE:E.SIDE});
w('kingdom-master.json',{version:K.VERSION,BUILDINGS:K.BUILDINGS,PALACE_GATES:K.PALACE_GATES,BUILD_SLOTS:K.BUILD_SLOTS,PALACE_COST:K.PALACE_COST,SMITH_COST:K.SMITH_COST,ARMORY_COST:K.ARMORY_COST,MINE_COST:K.MINE_COST,MULT:K.MULT,
 costs:Object.fromEntries(K.BUILDINGS.map(b=>[b.id,Array.from({length:10},(_,i)=>K.costOf(b.id,i+1))])),PROD:K.PROD,PROD_COL:K.PROD_COL,PROD_HOURS_CAP:K.PROD_HOURS_CAP,STORAGE:K.STORAGE,START:K.START,OVERFLOW_PCT:K.OVERFLOW_PCT,BAG_CAP:K.BAG_CAP,
 TROOPS:Array.from({length:10},(_,i)=>({lv:i+1,maxBarracks:K.BARRACKS_MAX(i+1),perBarracks:K.TROOPS_PER(i+1)})),RECRUIT:K.RECRUIT,TRAINING:K.TRAINING,WALL_DEF:K.WALL_DEF,WALL_CUT:K.WALL_CUT,MARKET_SLOTS:K.MARKET_SLOTS,REPAIR:K.REPAIR,GUILD:K.GUILD,PET:K.PET,PROCESS:K.PROCESS});
w('equipment-policy.json',{AUTO:K.AUTO,GRADE_P:K.GRADE_P,GRADE_MIN_LV:K.GRADE_MIN_LV,ITEM_MAX_LV:K.ITEM_MAX_LV,ARMOR_SLOTS:Array.from({length:10},(_,i)=>K.armorSlotsAt(i+1)),CRAFT:K.CRAFT,CRAFT_MAT:K.CRAFT_MAT,DISMANTLE:K.DISMANTLE,
 notes:['자동 생산: 재료 없음, 미수령 1개, 받아야 다음 생산, 시작 때 캐릭터 레벨·등급·부위 확정, +0, 직업 장비 100%','직접 제작: 건물마다 1개, 골드·일반 광물은 장비 레벨/20 비례 올림, 상위 재료 고정','분해: 착용·잠금·장신구·신화 불가, 영웅 이상 확인, 직접 제작품은 투입량 절반 이하, 보스 재료 없음']});
const bank=[];for(const ex of EX.EXAMS)for(const A of XB.AGES)for(let i=0;i<EX.SETS;i++){const S=EX.buildSet(ex.id,A,i);bank.push({exam:ex.id,name:ex.n,age:A,set:i,qs:S.qs.map(q=>({dom:q.dom,tpl:q.tpl,diff:q.diff,input:q.input,text:q.text,map:q.map||null,choices:q.choices||null,answer:q.answer,accept:q.accept||null,explain:q.explain,sig:q.sig}))})}
w('exam-bank.json',{version:XB.VERSION,count:{sets:bank.length,questions:bank.reduce((a,s)=>a+s.qs.length,0)},sets:bank});
const rep=EX.bankReport();if(rep.sigs)rep.sigs=rep.sigs.size;w('exam-bank-report.json',rep);
w('exam-age-table.json',{AGES:XB.AGES,AGE:XB.AGE,DIFF_NAME:XB.DIFF_NAME,DOMAINS:XB.DOMAINS,DOMAIN_UI:XB.DOMAIN_UI,GRADES:EX.GRADES,LAYOUT:EX.LAYOUT,EXAMS:EX.EXAMS,templates:Object.fromEntries(Object.entries(XB.TEMPLATES).map(([d,t])=>[d,Object.keys(t)]))});
w('reward-job-policy.json',{chapterRewards:E.CHAPTERS.map(c=>({ch:c.ch,title:c.title,reward:c.reward})),sideRewards:E.SIDE.map(q=>({id:q.id,title:q.title,reward:q.reward})),JOB_EXAM:V2.JOB_EXAM,
 jobPolicy:['Lv15 → 전직 교관 → 직업별 시험 5문제 중 4개 → 1차 전직','불합격: 직업·레벨·스킬·골드·장비 그대로, 무료 재시험(새 문제)','Lv30·Lv45 전직은 기존 그대로'],skillUnlock:E.SKILL_UNLOCK});
console.log('내보냄:',fs.readdirSync(OUT).join(', '));
