// 합성 v12 모양 자료·합성 회복 v3 (원본 아님). rpg2-lab-v12.test.js 와 같은 모양 (8차: 시험판 묶음 검사에서 같이 씀)
'use strict';
const CN=['기사','마법사','궁수','도사'],SL=['보조','주','강화','필살기'],LV=[1,15,30,45];
function synthV12(){const A=[],SP=[],SU=[];
 CN.forEach((c,ci)=>{for(let s=0;s<4;s++){const jobs=s===0?[c]:Array.from({length:[0,2,4,8][s]},(_,i)=>`${c}-${s}차-${i+1}`);
  for(const job of jobs){const sets=s===0?2:1;for(let k=0;k<sets;k++)SL.forEach((sl,i)=>{const id=`c${ci}_s${s}_${job}_${k}_${i}`;
    A.push({id,entry_id:`e_${ci}_${s}_${job}_${k}_${i}`,class_name:c,job,stage:s,level:LV[s],slot:sl,mp:sl==='보조'?0:5*(i+1),normal:[3,5],critical:[4,6],hit_count:[1,1],target_mode:'S',effect:''})});
   if(s===1||s===2)SP.push({id:`sp_${ci}_${job}`,class_name:c,job,stage:s,level:LV[s],name:'특수 '+job,kind:'특수'+s,effect:s===1?'공격력 +20%':'크리 +15%p',duration:3,cooldown:3});
   if(s===3){SP.push({id:`pa_${ci}_${job}`,class_name:c,job,stage:3,level:45,name:'패시브 '+job,kind:'패시브',effect:'상시 공격력 +10%',duration:null,cooldown:null});
    SU.push({id:`su_${ci}_${job}`,class_name:c,job,stage:3,level:45,slot:'초필살기',mp:0,status:'수치 초안 / 게이지 100',normal:[100,120],critical:[150,180],hit_count:[8,8],target_mode:'D',effect:''})}}}});
 return {version:'synthetic-v12',attack_skills:A,special_and_passives:SP,super_skills:SU}}
const V3={version:'syn',policy:{basis:'entry_max_snapshot',passive:{hp:{battle:.1,chapter:.2},mp:{battle:.1,chapter:.2}},total:{hp:{battle:.4,chapter:.7},mp:{battle:.2,chapter:.35}},
 mp_free:{per_skill_roll:1,battle_count:1,chapter_count:2,stacked_chance_cap:.3},mp_discount_cap:.6,no_recovery_on_loss:true,event_based_passive:'maximum_single'}};
module.exports={synthV12,V3};
