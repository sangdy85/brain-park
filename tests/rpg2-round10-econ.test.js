// 10차: 왕국 비용 후보 A·B·C·D (시험 정책 labOpts.kdCost). 원본 표 그대로, 시험 저장만, 같은 요청 두 번 반영 없음.
'use strict';
const {check,done}=require('./_util');
const KD=require('../rpg2/lab-kingdom.js');
check(KD.totalOf('A')===6650&&KD.totalOf('B')===66500&&KD.totalOf('C')===77950&&KD.totalOf('D')===28350&&KD.totalOf('D2')===22150,'총비용 A 6,650 · B 66,500 · C 77,950 · D 28,350 · D2 22,150');
check(KD.CANDIDATES.find(c=>c.id==='inn').cost.join()==='100,300,900','원본 후보표는 그대로');
check(KD.planOf({})==='A'&&KD.planOf({labOpts:{kdCost:'Z'}})==='A'&&KD.planOf({labOpts:{kdCost:'D'}})==='D','설정 없거나 틀리면 A (현재 값)');
const mk=(plan,gold)=>({gold,kingdom:KD.create(),labOpts:plan?{kdCost:plan}:undefined});
{const d=mk('D',10000);check(KD.upgrade(d,'hall','r1').cost===0&&KD.upgrade(d,'inn','r2').cost===100,'D Lv1 비용 = 원본 그대로');
 check(KD.upgrade(d,'hall','r3').cost===600&&KD.upgrade(d,'inn','r4').cost===900,'D Lv2 비용 = ×3 (왕궁 600, 여관 900)');
 const g=d.gold;check(KD.upgrade(d,'inn','r4').dup===true&&d.gold===g,'같은 요청 두 번: 골드 한 번만');
 check(KD.costOf(d.kingdom,'hall','D')===3000&&KD.costOf(d.kingdom,'hall')===600,'costOf 는 고른 후보 값, 기본은 A')}
{const d=mk('C',999);KD.upgrade(d,'hall','a');const r=KD.canUpgrade(d,'hall');check(!r.ok&&r.why==='gold'&&r.cost===1000,'C Lv2 왕궁 1,000 → 골드 부족 거절')}
{const d=mk(null,700);KD.upgrade(d,'hall','a');check(KD.upgrade(d,'hall','b').cost===200,'설정 없음 = 기존 A 비용 (기존 동작 그대로)')}
done('10차 왕국 비용 후보');
