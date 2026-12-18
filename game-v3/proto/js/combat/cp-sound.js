/* D-32 신규 자체 합성 효과음 (Web Audio, 외부 음원·샘플 없음). 기존 56종(gfx-sound.js)과 같은 목소리 형식·같은 제한기·같은 설정(음소거·음량).
   준비(prep) · 발사(rel) · 충돌(imp) · 잔류(tail) 를 나눠 스킬마다 다른 조합을 쓴다. 음량 정규화 값은 cp-sound-norm.js(측정값). */
(function(g){
'use strict';
const N=n=>440*Math.pow(2,(n-69)/12);
const S={
 /* 공통 휘두름·충돌 */
 'cp.whoosh.s':{n:'짧은 휘두름',v:[{w:'noise',f:[2.2,.8],d:.12,v:.45,bp:[3200,1200],q:1.4}]},
 'cp.whoosh.m':{n:'중간 휘두름',v:[{w:'noise',f:[1.8,.5],d:.2,v:.5,bp:[2600,700],q:1.2}]},
 'cp.whoosh.l':{n:'큰 휘두름',v:[{w:'noise',f:[1.2,.3],d:.32,v:.55,bp:[1800,400],q:1},{w:'sine',f:[180,60],d:.3,v:.2}]},
 'cp.hit.light':{n:'약한 타격',v:[{w:'noise',f:[1,.5],d:.07,v:.5,lp:3000},{w:'square',f:[420,180],d:.05,v:.12}]},
 'cp.hit.normal':{n:'보통 타격',v:[{w:'noise',f:[1,.4],d:.11,v:.6,lp:2600},{w:'sine',f:[220,70],d:.12,v:.45}]},
 'cp.hit.heavy':{n:'강한 타격',v:[{w:'noise',f:[.8,.25],d:.22,v:.7,lp:1800},{w:'sine',f:[150,40],d:.25,v:.7},{w:'square',f:[90,45],d:.12,v:.15}]},
 'cp.hit.crit':{n:'치명타',v:[{w:'noise',f:[1.2,.3],d:.18,v:.6,lp:4000},{w:'sine',f:[160,45],d:.3,v:.7},{w:'triangle',f:[N(88),N(88)],d:.35,v:.22,at:.03},{w:'triangle',f:[N(95),N(95)],d:.4,v:.18,at:.07}]},
 'cp.hit.ult':{n:'필살 충돌',v:[{w:'noise',f:[.9,.15],d:.6,v:.75,lp:[3000,500]},{w:'sine',f:[110,30],d:.7,v:.9},{w:'sawtooth',f:[70,35],d:.35,v:.15,lp:400}]},
 /* 검사 */
 'cp.sword.draw':{n:'칼 뽑기',v:[{w:'noise',f:[2.5,3],d:.18,v:.25,hp:4000,lp:9000},{w:'triangle',f:[N(96),N(98)],d:.22,v:.08}]},
 'cp.sword.shing':{n:'칼날 울림',v:[{w:'triangle',f:[N(100),N(100)],d:.45,v:.12,vib:[9,6]},{w:'sine',f:[N(107),N(107)],d:.35,v:.06}]},
 'cp.sword.cross':{n:'X 교차 울림',v:[{w:'noise',f:[2,.6],d:.1,v:.5,bp:[3000,1200],q:2},{w:'noise',f:[2,.6],d:.12,v:.5,bp:[3300,1000],q:2,at:.12},{w:'triangle',f:[N(93),N(93)],d:.3,v:.1,at:.14}]},
 'cp.sword.smash':{n:'대지 강타',v:[{w:'sine',f:[90,30],d:.55,v:.9},{w:'noise',f:[.6,.15],d:.6,v:.6,lp:900},{w:'noise',f:[1.4,.4],d:.25,v:.3,bp:2000,at:.05}]},
 'cp.sword.crack':{n:'땅 갈라짐',v:[{w:'noise',f:[.9,.5],d:.5,v:.45,bp:[700,300],q:3},{w:'square',f:[60,40],d:.4,v:.08,lp:300}]},
 'cp.sword.vanish':{n:'순간 이동',v:[{w:'noise',f:[3,1],d:.12,v:.45,hp:2500},{w:'sine',f:[1800,400],d:.1,v:.1}]},
 'cp.sword.flash':{n:'섬광 베기',v:[{w:'noise',f:[3,.4],d:.35,v:.55,bp:[6000,1500],q:1},{w:'triangle',f:[N(101),N(89)],d:.5,v:.12},{w:'sine',f:[N(108),N(108)],d:.6,v:.05,at:.1}]},
 /* 마법사 */
 'cp.mage.spark':{n:'마력 반짝',v:[{w:'triangle',f:[N(96),N(103)],d:.12,v:.2},{w:'sine',f:[N(108),N(108)],d:.15,v:.08,at:.04}]},
 'cp.mage.missile':{n:'마법 탄 발사',v:[{w:'sine',f:[900,1800],d:.14,v:.3},{w:'noise',f:[2,1],d:.12,v:.2,bp:4000,q:3}]},
 'cp.fire.ignite':{n:'불 붙음',v:[{w:'noise',f:[.6,1.2],d:.35,v:.45,lp:[800,2400]},{w:'sine',f:[120,240],d:.3,v:.15}]},
 'cp.fire.throw':{n:'화염구 던짐',v:[{w:'noise',f:[1.4,.5],d:.3,v:.5,bp:[1800,500],q:1}]},
 'cp.fire.boom':{n:'화염 폭발',v:[{w:'noise',f:[.7,.2],d:.6,v:.75,lp:[2200,400]},{w:'sine',f:[120,40],d:.45,v:.6}]},
 'cp.fire.crackle':{n:'잔불 타닥',v:[{w:'noise',f:[2,2],d:.05,v:.25,hp:2500},{w:'noise',f:[2,2],d:.04,v:.2,hp:3000,at:.11},{w:'noise',f:[2,2],d:.05,v:.22,hp:2800,at:.23},{w:'noise',f:[2,2],d:.04,v:.18,hp:3200,at:.37}]},
 'cp.mage.circle':{n:'마법진',v:[{w:'triangle',f:[N(72),N(72)],d:.5,v:.18},{w:'triangle',f:[N(79),N(79)],d:.5,v:.14,at:.08},{w:'triangle',f:[N(84),N(84)],d:.6,v:.12,at:.16},{w:'sine',f:[N(91),N(96)],d:.5,v:.06,at:.24}]},
 'cp.meteor.fall':{n:'운석 낙하',v:[{w:'noise',f:[.3,1.4],d:.7,v:.5,lp:[600,3500]},{w:'sawtooth',f:[60,140],d:.7,v:.08,lp:600}]},
 'cp.meteor.impact':{n:'운석 충돌',v:[{w:'sine',f:[80,22],d:1,v:1},{w:'noise',f:[.5,.1],d:1,v:.8,lp:[2600,300]},{w:'square',f:[55,30],d:.4,v:.12,lp:300}]},
 /* 궁수 */
 'cp.bow.creak':{n:'활시위 당김',v:[{w:'sawtooth',f:[140,190],d:.28,v:.06,lp:900},{w:'noise',f:[.5,.6],d:.28,v:.1,bp:600,q:4}]},
 'cp.bow.twang':{n:'활시위 튕김',v:[{w:'triangle',f:[320,180],d:.18,v:.35,vib:[38,22]},{w:'noise',f:[2.5,1],d:.08,v:.3,hp:3000}]},
 'cp.arrow.fly':{n:'화살 비행',v:[{w:'noise',f:[2.6,1.4],d:.2,v:.3,bp:[5000,2500],q:2}]},
 'cp.arrow.thunk':{n:'화살 꽂힘',v:[{w:'noise',f:[1,.5],d:.06,v:.5,lp:2000},{w:'square',f:[260,120],d:.06,v:.15}]},
 'cp.arrow.skyburst':{n:'하늘 화살 분열',v:[{w:'triangle',f:[N(91),N(98)],d:.25,v:.15},{w:'noise',f:[2,.8],d:.3,v:.35,hp:2500}]},
 'cp.arrow.rain':{n:'화살비 쏟아짐',v:Array.from({length:7},(_,i)=>({w:'noise',f:[2.6,1.2],d:.1,v:.22,bp:[4500,2000],q:2,at:i*.06}))},
 'cp.ice.form':{n:'얼음 맺힘',v:[{w:'triangle',f:[N(100),N(105)],d:.25,v:.12},{w:'triangle',f:[N(103),N(108)],d:.25,v:.1,at:.1},{w:'noise',f:[3,3],d:.2,v:.12,hp:6000}]},
 'cp.ice.shatter':{n:'얼음 부서짐',v:[{w:'noise',f:[2.5,1],d:.35,v:.5,hp:2500},{w:'triangle',f:[N(98),N(86)],d:.3,v:.15},{w:'triangle',f:[N(105),N(93)],d:.25,v:.1,at:.05},{w:'sine',f:[140,50],d:.3,v:.45}]},
 'cp.ice.freeze':{n:'결빙',v:[{w:'noise',f:[2,3],d:.4,v:.2,hp:5000},{w:'sine',f:[N(96),N(108)],d:.4,v:.08}]},
 /* 도사 */
 'cp.ki.gather':{n:'기공 모음',v:[{w:'sine',f:[180,520],d:.35,v:.22},{w:'noise',f:[.5,1.5],d:.35,v:.15,bp:[500,1500],q:2}]},
 'cp.ki.push':{n:'장풍',v:[{w:'noise',f:[.9,.3],d:.3,v:.55,lp:[2400,600]},{w:'sine',f:[260,90],d:.25,v:.35}]},
 'cp.lotus.bloom':{n:'연꽃 피어남',v:[{w:'triangle',f:[N(79),N(79)],d:.3,v:.15},{w:'triangle',f:[N(83),N(83)],d:.3,v:.13,at:.07},{w:'triangle',f:[N(86),N(86)],d:.35,v:.12,at:.14},{w:'triangle',f:[N(91),N(91)],d:.4,v:.1,at:.21}]},
 'cp.talisman.flap':{n:'부적 날림',v:[{w:'noise',f:[1.5,1.5],d:.05,v:.3,bp:1800,q:3},{w:'noise',f:[1.5,1.5],d:.05,v:.25,bp:2000,q:3,at:.07},{w:'noise',f:[1.5,1.5],d:.05,v:.2,bp:2200,q:3,at:.14}]},
 'cp.talisman.ignite':{n:'부적 점화',v:[{w:'noise',f:[.8,2],d:.25,v:.35,lp:[1500,5000]},{w:'triangle',f:[N(86),N(93)],d:.25,v:.12}]},
 'cp.dragon.roar':{n:'청룡 포효',v:[{w:'sawtooth',f:[110,220],d:.45,v:.12,lp:[600,1800],vib:[22,18]},{w:'noise',f:[.6,.9],d:.5,v:.35,lp:1500}]},
 'cp.taiji.hum':{n:'태극 공명',v:[{w:'sine',f:[N(55),N(55)],d:.8,v:.35},{w:'sine',f:[N(62),N(62)],d:.8,v:.25},{w:'triangle',f:[N(79),N(79)],d:.6,v:.08,at:.2}]},
 'cp.seal':{n:'봉인 문양',v:[{w:'triangle',f:[N(84),N(84)],d:.25,v:.14},{w:'triangle',f:[N(91),N(91)],d:.35,v:.12,at:.1},{w:'noise',f:[2,2],d:.15,v:.12,hp:5000,at:.1}]},
 /* 필살기 공통 연출음 (컷인·충전) */
 'cp.cutin':{n:'컷인',v:[{w:'noise',f:[2.5,.6],d:.25,v:.45,bp:[5000,1500],q:1},{w:'triangle',f:[N(84),N(84)],d:.18,v:.18,at:.06},{w:'triangle',f:[N(91),N(91)],d:.3,v:.16,at:.14}]},
 'cp.charge':{n:'힘 모으기',v:[{w:'sawtooth',f:[110,440],d:.7,v:.08,lp:[500,2500]},{w:'sine',f:[220,880],d:.7,v:.12},{w:'noise',f:[.4,1.6],d:.7,v:.12,bp:[400,2500],q:2}]},
 'cp.ult.finish':{n:'필살 마무리',v:[{w:'triangle',f:[N(79),N(79)],d:.3,v:.15},{w:'triangle',f:[N(84),N(84)],d:.3,v:.15,at:.09},{w:'triangle',f:[N(91),N(91)],d:.55,v:.15,at:.18}]},
 'cp.fizzle':{n:'불발 (기운 흩어짐)',v:[{w:'sine',f:[500,140],d:.35,v:.2},{w:'noise',f:[1,.3],d:.3,v:.15,lp:1200}]},
 /* 몬스터 */
 'cp.mon.squish':{n:'슬라임 눌림',v:[{w:'sine',f:[300,120],d:.15,v:.35},{w:'noise',f:[.5,.3],d:.1,v:.2,lp:800}]},
 'cp.mon.boing':{n:'슬라임 튐',v:[{w:'sine',f:[160,520],d:.18,v:.35,glide:.6}]},
 'cp.mon.splat':{n:'슬라임 철퍽',v:[{w:'noise',f:[.6,.2],d:.18,v:.45,lp:1200},{w:'sine',f:[200,80],d:.15,v:.3}]},
 'cp.mon.club':{n:'몽둥이',v:[{w:'noise',f:[1.2,.4],d:.16,v:.45,bp:[1500,500],q:1.2},{w:'sine',f:[180,70],d:.12,v:.3,at:.12}]},
 'cp.mon.rattle':{n:'뼈 달그락',v:Array.from({length:5},(_,i)=>({w:'square',f:[900+i*120,700],d:.03,v:.12,bp:1500,q:5,at:i*.045}))},
 'cp.mon.stomp':{n:'쿵 발구름',v:[{w:'sine',f:[70,30],d:.35,v:.8},{w:'noise',f:[.4,.1],d:.3,v:.4,lp:500}]},
 'cp.mon.axe':{n:'도끼 내려찍기',v:[{w:'noise',f:[1.4,.3],d:.24,v:.5,bp:[2200,500],q:1},{w:'square',f:[200,80],d:.1,v:.18,at:.18}]},
 'cp.mon.roar':{n:'보스 포효',v:[{w:'sawtooth',f:[90,70],d:.7,v:.15,lp:[700,400],vib:[18,14]},{w:'noise',f:[.5,.4],d:.7,v:.3,lp:1100}]},
 'cp.mon.down':{n:'몬스터 쓰러짐',v:[{w:'sine',f:[400,90],d:.4,v:.3},{w:'noise',f:[.5,.2],d:.25,v:.25,lp:900,at:.25}]}};
function reg(){const s=g.__gfxSound;if(!s||!s.add)return false;const NORM=g.CP_SND_NORM||{};for(const [id,d] of Object.entries(S))s.add(id,Object.assign({c:'combat'},d),NORM[id]||1);return true}
if(!reg())g.addEventListener('load',reg);
(g.CP=g.CP||{}).SOUNDS=S;
})(window);
