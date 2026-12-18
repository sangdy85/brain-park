/* D-53 전투 효과음 층 나누기 (Web Audio 실시간 합성, 외부 음원·샘플 없음 → 라이선스 문제 없음)
   준비(prep) · 이동(move) · 휘두름(swing) · 발사(launch) · 충돌 고음(imp) · 저음 쿵(low) · 속성 파편(debris) · 잔향(tail)
   기존 gfx-sound.js 목소리 형식·제한기(동시 10음, 같은 소리 70ms 간격)·음소거/음량 설정을 그대로 씀. */
(function(g){
'use strict';
const N=n=>440*Math.pow(2,(n-69)/12);
const S={
 /* 저음 (고음 충돌음과 겹쳐 무게감) */
 'acx.low.thud':{n:'저음 쿵(보통)',v:[{w:'sine',f:[120,48],d:.16,v:.55}]},
 'acx.low.boom':{n:'저음 쾅(강)',v:[{w:'sine',f:[90,30],d:.42,v:.85},{w:'noise',f:[.35,.12],d:.4,v:.35,lp:420}]},
 'acx.low.quake':{n:'저음 진동(필살)',v:[{w:'sine',f:[60,26],d:.9,v:.85,vib:[9,4]},{w:'noise',f:[.3,.1],d:.85,v:.4,lp:300}]},
 /* 이동 */
 'acx.move.step':{n:'발 구름',v:[{w:'noise',f:[.7,.4],d:.06,v:.25,lp:900}],repeat:50},
 'acx.move.dash':{n:'돌진 바람',v:[{w:'noise',f:[.8,2.2],d:.26,v:.4,bp:[600,2600],q:1.2}]},
 'acx.move.blink':{n:'순간 이동(찢김)',v:[{w:'noise',f:[3.2,.8],d:.09,v:.5,hp:3000},{w:'sine',f:[2400,300],d:.08,v:.12},{w:'noise',f:[1.2,.3],d:.2,v:.25,bp:[1800,500],q:2,at:.05}]},
 /* 검사 */
 'acx.sword.grip':{n:'칼자루 쥠',v:[{w:'square',f:[1800,1600],d:.03,v:.08,bp:2400,q:6},{w:'noise',f:[2,1.5],d:.05,v:.15,hp:3000,at:.02}]},
 'acx.sword.unsheathe':{n:'칼집에서 뽑기(긴)',v:[{w:'noise',f:[1.6,3.4],d:.42,v:.28,bp:[3000,7000],q:3},{w:'triangle',f:[N(95),N(100)],d:.45,v:.07,vib:[11,8]}]},
 'acx.sword.slice':{n:'공기 베기(고음)',v:[{w:'noise',f:[3.6,.5],d:.16,v:.55,bp:[7000,1800],q:1.6}]},
 'acx.sword.sheathe':{n:'칼 집어넣기(딸깍)',v:[{w:'noise',f:[2,1],d:.18,v:.2,bp:[4000,2500],q:3},{w:'square',f:[2600,2200],d:.025,v:.12,bp:3000,q:8,at:.2},{w:'triangle',f:[N(100),N(100)],d:.5,v:.06,at:.21}]},
 'acx.sword.ring':{n:'잔향(칼날 울림)',v:[{w:'triangle',f:[N(103),N(103)],d:.9,v:.08,vib:[7,5]},{w:'sine',f:[N(110),N(110)],d:.7,v:.04,at:.05}]},
 'acx.flash.silence':{n:'정적 직전(공기 빨림)',v:[{w:'noise',f:[.4,2.5],d:.5,v:.22,bp:[400,4000],q:1.5},{w:'sine',f:[200,1400],d:.5,v:.05}]},
 'acx.flash.burst':{n:'섬광 폭발(찢김+금속)',v:[{w:'noise',f:[2.4,.2],d:.5,v:.7,bp:[5000,800],q:.9},{w:'sawtooth',f:[N(86),N(74)],d:.35,v:.12,lp:3000},{w:'triangle',f:[N(98),N(98)],d:.6,v:.1,at:.04},{w:'triangle',f:[N(105),N(105)],d:.6,v:.07,at:.07}]},
 /* 마법사 */
 'acx.mage.hum':{n:'마력 웅웅(모으기)',v:[{w:'sine',f:[110,220],d:.9,a:.5,v:.2,vib:[6,8]},{w:'triangle',f:[N(76),N(83)],d:.9,a:.6,v:.06}]},
 'acx.mage.circle':{n:'마법진 새김',v:[{w:'triangle',f:[N(84),N(91)],d:.2,v:.1},{w:'triangle',f:[N(88),N(96)],d:.2,v:.09,at:.12},{w:'triangle',f:[N(91),N(100)],d:.25,v:.08,at:.24},{w:'noise',f:[1.5,2],d:.4,v:.08,hp:4000}]},
 'acx.meteor.rumble':{n:'운석 하늘 굉음',v:[{w:'noise',f:[.25,.6],d:1.1,a:.6,v:.5,lp:[300,900]},{w:'sawtooth',f:[45,70],d:1.1,a:.7,v:.1,lp:200}]},
 'acx.meteor.whistle':{n:'운석 낙하 바람',v:[{w:'noise',f:[.8,2.6],d:.55,a:.8,v:.4,bp:[700,3200],q:2.5},{w:'sine',f:[900,300],d:.55,v:.07}]},
 'acx.meteor.debris':{n:'바위 파편',v:Array.from({length:6},(_,i)=>({w:'noise',f:[.9,.5],d:.06,v:.22,bp:900+i*170,q:4,at:.05+i*.07}))},
 'acx.fire.roar':{n:'불길 솟음',v:[{w:'noise',f:[.5,.2],d:.8,a:.08,v:.5,lp:[2200,400]},{w:'noise',f:[2,1],d:.5,v:.12,hp:3000,at:.05}]},
 /* 궁수 */
 'acx.bow.stretch':{n:'시위 끝까지 당김',v:[{w:'sawtooth',f:[100,230],d:.55,a:.8,v:.07,lp:900},{w:'noise',f:[.5,1],d:.55,v:.05,bp:700,q:2}]},
 'acx.bow.release':{n:'시위 놓음(퉁)',v:[{w:'triangle',f:[160,70],d:.1,v:.5},{w:'sine',f:[N(57),N(57)],d:.3,v:.15,vib:[30,20]}]},
 'acx.arrow.zip':{n:'화살 가르는 소리',v:[{w:'noise',f:[3,1.4],d:.2,v:.35,bp:[5000,2200],q:2}]},
 'acx.ice.charge':{n:'냉기 응축',v:[{w:'triangle',f:[N(100),N(107)],d:.6,a:.6,v:.08,vib:[14,10]},{w:'noise',f:[2,3],d:.6,a:.5,v:.12,hp:5000}]},
 'acx.ice.crack':{n:'얼음 갈라짐',v:Array.from({length:4},(_,i)=>({w:'triangle',f:[N(100+i*2),N(96+i)],d:.08,v:.12,at:i*.05})).concat([{w:'noise',f:[1.6,.8],d:.2,v:.25,hp:3000}])},
 'acx.ice.shatter':{n:'얼음 산산조각',v:[{w:'noise',f:[2.2,.6],d:.45,v:.55,hp:2200},...Array.from({length:7},(_,i)=>({w:'triangle',f:[N(98+((i*5)%11)),N(94)],d:.1,v:.1,at:.03+i*.045}))]},
 /* 도사 */
 'acx.tao.seal':{n:'수인 맺기(짝)',v:[{w:'noise',f:[1.4,.8],d:.05,v:.4,bp:1800,q:2},{w:'sine',f:[N(69),N(69)],d:.3,v:.12,at:.02}]},
 'acx.tao.bell':{n:'도력 종소리',v:[{w:'sine',f:[N(76),N(76)],d:1.1,v:.16},{w:'sine',f:[N(83),N(83)],d:.9,v:.08,at:.01},{w:'sine',f:[N(95),N(95)],d:.6,v:.04,at:.02}]},
 'acx.tao.array':{n:'진법 회전 울림',v:[{w:'triangle',f:[N(62),N(62)],d:1,a:.4,v:.12,vib:[3,8]},{w:'sine',f:[N(69),N(69)],d:1,a:.5,v:.1,vib:[3.2,6]}]},
 'acx.tao.qi':{n:'기운 휘몰아침',v:[{w:'noise',f:[.5,1.4],d:.6,a:.3,v:.35,bp:[300,1400],q:2},{w:'sine',f:[90,180],d:.6,v:.18}]},
 'acx.tao.burst':{n:'태극 폭발(공명)',v:[{w:'sine',f:[N(50),N(38)],d:.9,v:.8},{w:'noise',f:[1,.2],d:.6,v:.4,lp:[2400,400]},{w:'sine',f:[N(74),N(74)],d:1.2,v:.12,at:.05},{w:'sine',f:[N(81),N(81)],d:1,v:.08,at:.08}]},
 /* 공통 */
 'acx.debris.rock':{n:'돌 파편',v:Array.from({length:4},(_,i)=>({w:'noise',f:[.8,.5],d:.05,v:.2,bp:700+i*240,q:4,at:i*.06}))},
 'acx.debris.spark':{n:'불꽃 튐',v:Array.from({length:5},(_,i)=>({w:'square',f:[3000+i*400,2000],d:.02,v:.05,bp:4000,q:6,at:i*.04}))},
 'acx.tail.wind':{n:'잔향 바람',v:[{w:'noise',f:[.6,.3],d:.9,a:.2,v:.18,bp:[900,400],q:1}]},
 'acx.ult.prep':{n:'필살 준비(낮은 상승)',v:[{w:'sawtooth',f:[55,110],d:.7,a:.6,v:.08,lp:[300,900]},{w:'sine',f:[110,220],d:.7,a:.6,v:.12}]}};
function reg(){const s=g.__gfxSound;if(!s||!s.add)return false;for(const [id,d] of Object.entries(S))s.add(id,Object.assign({c:'combat'},d),1);return true}
if(!reg())g.addEventListener('load',reg);
(g.ACX=g.ACX||{}).SOUNDS=S;
})(window);
