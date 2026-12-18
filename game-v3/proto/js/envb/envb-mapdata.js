/* B-env-03 지도 계층 자료 (그림과 분리된 자료 레이어)
   세계 > 대륙 > 에피소드 > 챕터 묶음(권역) > 챕터.  챕터 ID·순서·저장 자료는 기존(ep1-v2 CHAPTERS) 그대로 읽기만 함.
   권역 = 기존 지역 자료(EP1V2.REGIONS, CHAPTERS[].region) 6곳을 그대로 묶음으로 사용 (스토리·지형 구분이 이미 같음).
   좌표: 세계 = 월드맵 4096×3072, 에피소드 = 에피소드 지도 그림 픽셀(세계 좌표의 잘라낸 사각형을 확대) */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on)return;
const E=g.BP2&&g.BP2.EP1V2;if(!E)return;
/* EP1 지도 그림 = 세계 지도 (1880,1080)~(3520,1840) 사각형을 같은 구도로 다시 그린 2048×944 */
/* 2차 재수정(화풍 D 선택): EP1 지도 = 세계 지도 (1880,960)~(3640,1900) 구역을 배치 참조로, 목표 예시 2단계 화풍으로 새로 그린 1920×1024 (ep1-map-r3) */
const EP1_RECT=[1880,960,1760,940],EP1_IMG=[1920,1024];
/* EP1 영토 기준점(세계 좌표, 시계 방향): 북쪽은 새벽골 위 능선~협곡 위~마왕 성채 위, 동쪽은 화염산 바깥 균열선,
   남쪽은 화염산·용암 광산·잿빛 숲 아래 능선, 서쪽은 아르테온 왕국 국경 점선 안쪽 */
const EP1_Z=[[1962,1078],[2060,1035],[2160,1055],[2250,1092],[2340,1078],[2440,1118],[2540,1150],[2640,1132],[2730,1158],[2820,1118],[2930,1102],[3060,1118],[3190,1108],
 [3300,1160],[3390,1240],[3470,1318],[3545,1420],[3562,1540],[3532,1662],[3466,1798],[3340,1832],[3200,1812],[3060,1772],[2930,1762],[2800,1792],[2660,1772],
 [2540,1738],[2440,1748],[2320,1764],[2190,1738],[2090,1662],[2010,1572],[1975,1470],[1945,1360],[1938,1240],[1944,1150]];
/* 닫힌 Catmull-Rom 곡선 + 위치 고정 잔물결(같은 점이면 언제나 같은 모양) → 판정용 다각형과 SVG 경로 */
function organic(P,seg=10,amp=15){const n=P.length,out=[];
 for(let i=0;i<n;i++){const p0=P[(i-1+n)%n],p1=P[i],p2=P[(i+1)%n],p3=P[(i+2)%n];
  for(let k=0;k<seg;k++){const t=k/seg,t2=t*t,t3=t2*t;const f=(a,b,c,d)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);
   out.push([f(p0[0],p1[0],p2[0],p3[0]),f(p0[1],p1[1],p2[1],p3[1])])}}
 return out.map((p,i)=>{const q=out[(i+1)%out.length],r=out[(i-1+out.length)%out.length];let nx=q[1]-r[1],ny=r[0]-q[0];const L=Math.hypot(nx,ny)||1;nx/=L;ny/=L;
  const w=Math.sin(p[0]*.011+p[1]*.017)*.45+Math.sin(p[0]*.031-p[1]*.023)*.35+Math.sin(p[0]*.083+p[1]*.067)*.2;return [Math.round(p[0]+nx*w*amp),Math.round(p[1]+ny*w*amp)]})}
const polyD=poly=>'M'+poly.map(p=>p.join(',')).join(' L')+' Z';
function inPoly(poly,x,y){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
const toEp=(x,y)=>[(x-EP1_RECT[0])*EP1_IMG[0]/EP1_RECT[2],(y-EP1_RECT[1])*EP1_IMG[1]/EP1_RECT[3]];
/* 권역 중심(세계 좌표) = v3.3 월드맵에 그려 둔 지역 장소 위치 그대로 */
const RW=(g.V3&&g.V3.W33&&g.V3.W33.R)||[[2080,1300],[2300,1580],[2560,1320],[2800,1590],[3040,1320],[3300,1580]];
/* 권역 안 챕터 배치(권역 중심 기준, 에피소드 그림 픽셀). 다음 권역 쪽으로 이어지도록 배열 */
const CH_OFF={0:[[-150,-40],[-70,60],[40,-70],[120,40]],1:[[-150,-30],[-60,70],[50,60],[140,-20]],2:[[-150,40],[-60,-60],[60,-80],[150,10]],
 3:[[-150,-50],[-60,60],[60,70],[150,-30]],4:[[-200,40],[-110,-60],[0,70],[110,-60],[190,40]],5:[[-170,-60],[-70,40],[50,-50],[150,50]]};
/* B-R02 EP1 지도 그림(ep1-map-r2, 2048×944) 위 권역 자리: 그림에 그려진 장소를 보고 찍은 값.
   c=확대 중심, lab=이름판 아래 끝, hero=지금 위치 표시, area=누르기 판정(보이지 않음), road=다음 권역으로 가는 그림 속 길 */
/* ep1-map-r3 (1920×1024) 위 권역 자리 — 그림 속 장소를 보고 찍은 값. 옛 r2 값은 git 기록(03985b7)에 있음 */
const EP1_LAY=[
 {c:[340,300],lab:[500,215],hero:[440,370],area:[[0,0],[640,0],[700,180],[640,420],[420,470],[0,470]],road:[[440,370],[400,440],[330,520],[330,610],[400,680],[470,700]]},
 {c:[470,700],lab:[250,600],hero:[580,700],area:[[0,470],[420,470],[640,420],[760,560],[700,1024],[0,1024]],road:[[580,700],[640,640],[700,580],[760,520],[820,470],[880,440]]},
 {c:[910,330],lab:[930,105],hero:[880,480],area:[[640,0],[1180,0],[1200,200],[1180,430],[900,470],[760,560],[640,420],[700,180]],road:[[880,480],[930,540],[980,610],[1010,680]]},
 {c:[1010,720],lab:[1210,880],hero:[1130,790],area:[[760,560],[900,470],[1180,430],[1290,560],[1300,1024],[700,1024]],road:[[1130,790],[1190,700],[1240,610],[1300,530],[1335,470]]},
 {c:[1345,330],lab:[1345,135],hero:[1330,475],area:[[1180,0],[1920,0],[1920,300],[1600,420],[1420,470],[1290,560],[1180,430],[1200,200]],road:[[1330,475],[1390,510],[1450,560],[1490,600]]},
 {c:[1535,590],lab:[1720,830],hero:[1450,700],area:[[1290,560],[1420,470],[1600,420],[1920,300],[1920,1024],[1300,1024]],road:[]}];

const bundles=E.REGIONS.map((name,r)=>{const chs=E.CHAPTERS.filter(c=>c.region===r).map(c=>c.ch);const c=toEp(RW[r][0],RW[r][1]);
 return {id:'ep1.b'+(r+1),ep:'ep1',region:r,name,chapters:chs,world:RW[r],pos:EP1_LAY[r].c,lay:EP1_LAY[r],rad:[200,165],
  chPos:Object.fromEntries(chs.map((ch,i)=>[ch,[c[0]+CH_OFF[r][i][0],c[1]+CH_OFF[r][i][1]]])),
  unlock:{type:'chapter',ch:chs[0],txt:r?`${E.REGIONS[r-1]}을 모두 마치면 열려요`:'처음부터 열림'},
  detail:r===0?{bg:'envb/region/r0-s2.webp',screen:'region',note:'B-R03 새벽골 CH01~04 상세 지도(대표)'}:r===1?{bg:'envb/region/r1-s2.webp',screen:'region',note:'B-R03 잿빛 숲 CH05~08 상세 지도(대표)'}:r===2?{bg:'envb/region/r2-s2.webp',screen:'region',note:'확대 단계 붉은 바위 협곡 CH09~12 상세 지도'}:{bg:'envb/region/r'+r+'-s2.webp',screen:'region',note:'확대 단계 '+name+' 상세 지도'}}});
const D={
 world:{id:'world.eresia',name:'에레시아 세계',size:[4096,3072],bg:'v33/world (base-2048 + 타일 12장)'},
 continents:[{id:'cont.norheim',name:'노르헤임 대륙'},{id:'cont.belgar',name:'벨가르 대륙'},{id:'cont.eresia',name:'에레시아 대륙'},{id:'cont.seratis',name:'세라티스 대륙'}],
 /* B-R01 영토 경계: 직선 다각형 대신 지형(아르테온 국경 점선, 마족 땅의 붉은 균열선, 해안)을 따라 찍은 기준점을
    부드러운 곡선(닫힌 Catmull-Rom)으로 이어 쓰는 불규칙 경계. 확대 범위(rect)·클릭 판정(poly)·표시(d)를 따로 둠.
    EP1 = 기존 합의 범위(새벽골~화염산). EP2~6 = 마족 점령지 안 가안(스토리 확정 전, 잠금 표시만). */
 episodes:[
  {id:'ep1',n:1,name:'에피소드 1',cont:'cont.eresia',zone:EP1_Z,label:[2420,1010],rect:EP1_RECT,img:EP1_IMG,
   bg:'envb/ep1/ep1-map-r3.webp',bgSmall:'envb/ep1/ep1-map-r3-1024.webp',home:[300,800],unlock:{type:'always'},open:true},
  {id:'ep2',n:2,name:'에피소드 2',cont:'cont.eresia',zone:[...EP1_Z.slice(1,12).reverse(),[1990,960],[2000,820],[2060,680],[2160,560],[2330,470],[2520,430],[2720,470],[2900,540],[3040,650],[3110,800],[3150,950]],label:[2560,760],draft:true,unlock:{type:'episode',ep:'ep1',txt:'에피소드 1을 마치면 열려요'}},
  {id:'ep3',n:3,name:'에피소드 3',cont:'cont.eresia',zone:[...EP1_Z.slice(13,21),[3600,1830],[3760,1850],[3890,1790],[3960,1600],[3950,1380],[3880,1220],[3740,1150],[3560,1160],[3420,1190]],label:[3770,1520],draft:true,unlock:{type:'episode',ep:'ep2'}},
  {id:'ep4',n:4,name:'에피소드 4',cont:'cont.eresia',zone:[[3150,950],[3110,800],[3180,640],[3300,450],[3480,340],[3690,360],[3850,490],[3930,690],[3920,900],[3870,1060],[3740,1110],[3560,1110],[3400,1110],[3270,1080]],label:[3530,720],draft:true,unlock:{type:'episode',ep:'ep3'}},
  {id:'ep5',n:5,name:'에피소드 5',cont:'cont.seratis',zone:[[170,1960],[480,1900],[820,1930],[930,2160],[960,2420],[820,2650],[600,2790],[330,2760],[170,2600],[120,2300]],label:[530,2330],draft:true,unlock:{type:'episode',ep:'ep4'}},
  {id:'ep6',n:6,name:'에피소드 6',cont:'cont.seratis',zone:[[1010,2080],[1300,2020],[1600,2080],[1720,2330],[1740,2600],[1560,2820],[1300,2900],[1080,2780],[990,2560],[960,2300]],label:[1350,2450],draft:true,unlock:{type:'episode',ep:'ep5'}}],
 bundles,
 /* 권역 사이 연결: 챕터 순서대로 마지막 챕터 → 다음 권역 첫 챕터 */
 routes:bundles.slice(1).map((b,i)=>({from:bundles[i].id,to:b.id,fromCh:bundles[i].chapters.at(-1),toCh:b.chapters[0]})),
 kingdom:{world:(g.V3&&g.V3.W33&&g.V3.W33.KINGDOM)||[1880,1650]},
 toEp,
 chapterIds:E.CHAPTERS.map(c=>c.ch)};
D.episodes.forEach(z=>{const X=ENVB.ZONES_B14&&ENVB.ZONES_B14[z.id];z.poly=X?X.map(p=>p.slice()):organic(z.zone);z.d=polyD(z.poly);const LB=ENVB.ZONE_LABELS_B14&&ENVB.ZONE_LABELS_B14[z.id];if(LB)z.label=LB});
D.inPoly=inPoly;D.organic=organic;D.polyD=polyD;
D.epAt=(x,y)=>D.episodes.find(z=>inPoly(z.poly,x,y));
D.bundleOf=ch=>bundles.find(b=>b.chapters.includes(ch));
/* 지도 표시 번호 (사용자 2026-12-17 10:55 지역별 챕터 표). 기존 챕터 ID·순서·저장·해금은 그대로, 지도에 보이는 번호만 바꿈.
   n=지도에 쓰는 CH 번호, k=구분(챕터/이벤트). 이벤트는 CH 번호 없이 작은 보조 표시. 사용자 11:13 "CH16 당겨서 맞춰줘" → 빈 번호 없이 21개. "지도 밖 번호도 새 번호로" → V3.chTag 도 이것으로(지도 밖 화면 글자) */
D.DISP={1:{n:1},2:{n:2},3:{n:3},4:{n:4},5:{k:'이벤트'},6:{n:5},7:{n:6},8:{n:7},9:{n:8},10:{n:9},11:{n:10},12:{n:11},13:{n:12},14:{n:13},15:{n:14},16:{n:15},17:{k:'이벤트'},18:{n:16},19:{n:17},20:{n:18},21:{k:'이벤트'},22:{k:'이벤트'},23:{n:19},24:{n:20},25:{n:21}};
D.dn=ch=>(D.DISP[ch]||{}).n||0;
D.chTag=ch=>{const n=D.dn(ch);return n?'CH'+n:((D.DISP[ch]||{}).k||'이벤트')};
if(g.V3)g.V3.chTag=D.chTag;
D.chRange=chs=>{const ns=chs.map(D.dn).filter(Boolean);return ns.length?'CH'+ns[0]+(ns.length>1?'~'+ns.at(-1):''):''};
ENVB.MAPS=D;
})(window);
