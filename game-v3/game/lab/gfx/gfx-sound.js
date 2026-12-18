/* G-53 시험용 효과음·배경음 (lab/rpg2-lab.html 전용, 시험 그래픽이 켜졌을 때만 gfx-boot.js 가 읽음).
   - 모든 소리는 이 파일의 Web Audio 합성 코드로 즉석에서 만든다 (녹음 파일·외부 소리·생성 음악 모델 없음 → 출처: 자체 제작, 라이선스: 저장소와 같음).
   - 게임 계산·판정·저장에는 손대지 않는다. 화면(DOM)과 그래픽 런타임 이벤트(gfx:sfx)만 듣는다.
   - 아이 안전: 모든 소리는 정규화(목표 최고 -9dBFS 근처) + 리미터, 같은 소리 반복 제한, 동시 재생 상한, 첫 터치 전에는 소리 없음(모바일 오디오 초기화).
   - 설정: 전체·배경음·효과음 음량, 음소거, 배경음 켜기 (localStorage 'bp2lab-gfx-snd', 시험 이름 공간). */
(function(g){
'use strict';
const safe=pr=>{if(pr&&pr.catch)pr.catch(()=>{})};/* Firefox: 페이지를 떠나는 중 resume/suspend 는 거절됨(InvalidStateError) — 무시 */
const SK='bp2lab-gfx-snd';const DEF={master:0.7,sfx:0.8,bgm:0.35,mute:false,bgmOn:false};
let S=Object.assign({},DEF);try{S=Object.assign(S,JSON.parse(localStorage.getItem(SK)||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem(SK,JSON.stringify(S))}catch(e){}apply()};
let ctx=null,master=null,sfxBus=null,bgmBus=null,limiter=null,unlocked=false,noiseBuf=null;
const ST={played:0,dropped:0,voices:0,maxVoices:0,errors:0,last:{},log:[],bgm:null};
const MAXV=10,REPEAT_MS=70;

/* ---------- 1. 합성 기본 도구 ---------- */
function ensure(){if(ctx)return ctx;const AC=g.AudioContext||g.webkitAudioContext;if(!AC)return null;
 ctx=new AC();limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-10;limiter.knee.value=6;limiter.ratio.value=12;limiter.attack.value=0.003;limiter.release.value=0.15;
 master=ctx.createGain();sfxBus=ctx.createGain();bgmBus=ctx.createGain();sfxBus.connect(master);bgmBus.connect(master);master.connect(limiter);limiter.connect(ctx.destination);
 const n=ctx.sampleRate;noiseBuf=ctx.createBuffer(1,n,n);const d=noiseBuf.getChannelData(0);let s=12345;for(let i=0;i<n;i++){s=(s*1103515245+12345)&0x7fffffff;d[i]=s/0x3fffffff-1}apply();return ctx}
function apply(){if(!ctx)return;const m=S.mute?0:S.master;master.gain.setTargetAtTime(m,ctx.currentTime,0.02);sfxBus.gain.setTargetAtTime(S.sfx,ctx.currentTime,0.02);bgmBus.gain.setTargetAtTime(S.bgm*0.5,ctx.currentTime,0.05)}
function unlock(){if(!ensure())return;if(ctx.state==='suspended')safe(ctx.resume());unlocked=true;if(S.bgmOn)bgm.start(bgm.want||'field')}
['pointerdown','keydown','touchstart'].forEach(t=>g.addEventListener(t,unlock,{capture:true,passive:true}));
/* 한 목소리: {w:파형|'noise', f:[시작Hz,끝Hz], d:길이s, a:어택s, v:음량0~1, at:지연s, lp/hp/bp:필터Hz, q, vib:[Hz,깊이] } */
function voice(o,t0,out){const t=t0+(o.at||0),d=o.d||0.15,a=Math.min(o.a!=null?o.a:0.005,d*0.5),v=(o.v!=null?o.v:0.5);
 const env=ctx.createGain();env.gain.setValueAtTime(0.0001,t);env.gain.exponentialRampToValueAtTime(Math.max(0.0002,v),t+a);env.gain.exponentialRampToValueAtTime(0.0001,t+d);
 let src;if(o.w==='noise'){src=ctx.createBufferSource();src.buffer=noiseBuf;src.loop=true;if(o.f){src.playbackRate.setValueAtTime(o.f[0],t);src.playbackRate.exponentialRampToValueAtTime(Math.max(0.05,o.f[1]),t+d)}}
 else{src=ctx.createOscillator();src.type=o.w||'sine';const f=o.f||[440,440];src.frequency.setValueAtTime(f[0],t);if(f[1]!==f[0])src.frequency.exponentialRampToValueAtTime(Math.max(20,f[1]),t+d*(o.glide||1));
  if(o.vib){const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=o.vib[0];lg.gain.value=o.vib[1];l.connect(lg);lg.connect(src.frequency);l.start(t);l.stop(t+d+0.05)}}
 /* G-60: 잡음(바람·화살) 소리는 아이 귀에 거슬리는 8kHz 이상을 줄이려고 기본 저역 통과 6.5kHz */if(o.w==='noise'&&!o.lp&&!o.bp)o=Object.assign({},o,{lp:6500});
 let node=src;for(const [k,type] of [['lp','lowpass'],['hp','highpass'],['bp','bandpass']])if(o[k]){const fl=ctx.createBiquadFilter();fl.type=type;const fv=Array.isArray(o[k])?o[k]:[o[k],o[k]];fl.frequency.setValueAtTime(fv[0],t);if(fv[1]!==fv[0])fl.frequency.exponentialRampToValueAtTime(fv[1],t+d);fl.Q.value=o.q||1;node.connect(fl);node=fl}
 node.connect(env);env.connect(out);src.start(t);src.stop(t+d+0.05);return t+d}
const N=(n)=>440*Math.pow(2,(n-69)/12);   // MIDI → Hz
const arp=(notes,step,o)=>notes.map((n,i)=>Object.assign({w:'triangle',f:[N(n),N(n)],d:0.18,v:0.35,at:i*step},o||{}));

/* ---------- 2. 효과음 목록 (자체 합성, 52종) ---------- */
const L={
 /* 전투: 공격 */
 'atk.sword':{n:'검 공격',c:'battle',v:[{w:'noise',f:[1.6,0.6],d:0.16,v:0.5,bp:[2500,900],q:2},{w:'triangle',f:[900,300],d:0.1,v:0.18}]},
 'atk.sword2':{n:'연속 베기',c:'battle',v:[{w:'noise',f:[1.6,0.7],d:0.12,v:0.45,bp:[2600,1100],q:2},{w:'noise',f:[1.8,0.6],d:0.14,v:0.5,bp:[3000,900],q:2,at:0.11}]},
 'atk.swordHeavy':{n:'강한 검 공격',c:'battle',v:[{w:'noise',f:[1.2,0.3],d:0.3,v:0.6,bp:[1800,400],q:1.5},{w:'sawtooth',f:[220,60],d:0.28,v:0.22,lp:900},{w:'sine',f:[90,40],d:0.3,v:0.45}]},
 'atk.swordWave':{n:'검기',c:'battle',v:[{w:'noise',f:[2,0.5],d:0.35,v:0.4,bp:[4000,800],q:3},{w:'sine',f:[1200,300],d:0.3,v:0.15,vib:[30,40]}]},
 'atk.arrow':{n:'화살 발사',c:'battle',v:[{w:'triangle',f:[180,90],d:0.06,v:0.4},{w:'noise',f:[2.5,1.2],d:0.18,v:0.28,hp:2500,at:0.03}]},
 'atk.arrowMulti':{n:'연속 사격',c:'battle',v:[0,0.09,0.18].flatMap(at=>[{w:'triangle',f:[190,95],d:0.05,v:0.3,at},{w:'noise',f:[2.6,1.3],d:0.12,v:0.2,hp:2800,at:at+0.02}])},
 'atk.arrowPower':{n:'강화 화살',c:'battle',v:[{w:'sine',f:[300,1200],d:0.25,v:0.2},{w:'triangle',f:[160,80],d:0.07,v:0.45,at:0.25},{w:'noise',f:[2.4,0.8],d:0.25,v:0.32,hp:1800,at:0.27}]},
 'atk.bowDraw':{n:'활시위 당기기',c:'battle',v:[{w:'sawtooth',f:[120,190],d:0.35,v:0.08,lp:700},{w:'noise',f:[0.6,0.9],d:0.35,v:0.05,bp:600}]},
 'atk.magic':{n:'마법 발사',c:'battle',v:[{w:'sine',f:[500,1500],d:0.22,v:0.25,vib:[18,30]},{w:'triangle',f:[1000,2000],d:0.18,v:0.12,at:0.04}]},
 'atk.magicGather':{n:'마력 집결',c:'battle',v:[{w:'sine',f:[220,880],d:0.6,a:0.4,v:0.2,vib:[7,12]},{w:'triangle',f:[330,1320],d:0.6,a:0.4,v:0.1}]},
 'atk.missile':{n:'매직 미사일',c:'battle',v:[0,0.07,0.14].map(at=>({w:'square',f:[1400,500],d:0.09,v:0.1,lp:3000,at}))},
 'atk.ki':{n:'기공파',c:'battle',v:[{w:'sine',f:[160,520],d:0.25,v:0.3},{w:'noise',f:[0.6,1.6],d:0.3,v:0.22,bp:[500,1600],q:2},{w:'sine',f:[80,60],d:0.35,v:0.3,at:0.15}]},
 'atk.talisman':{n:'부적 시전',c:'battle',v:[{w:'noise',f:[1.4,1],d:0.12,v:0.2,hp:3000},{w:'triangle',f:[880,1320],d:0.25,v:0.18,at:0.08},{w:'triangle',f:[1320,1760],d:0.25,v:0.14,at:0.16}]},
 'atk.fire':{n:'화염 공격',c:'battle',v:[{w:'noise',f:[0.5,0.25],d:0.55,a:0.06,v:0.55,lp:[2500,500]},{w:'sine',f:[120,50],d:0.4,v:0.35}]},
 'atk.ice':{n:'냉기 공격',c:'battle',v:[{w:'triangle',f:[2400,1800],d:0.25,v:0.15},{w:'triangle',f:[3200,2600],d:0.2,v:0.1,at:0.05},{w:'noise',f:[2,1.5],d:0.3,v:0.18,hp:5000}]},
 'atk.thunder':{n:'번개 공격',c:'battle',v:[{w:'noise',f:[1.5,0.4],d:0.12,v:0.6,hp:1000},{w:'sawtooth',f:[120,40],d:0.45,v:0.25,lp:600,at:0.05},{w:'noise',f:[0.4,0.2],d:0.5,v:0.35,lp:400,at:0.08}]},
 'atk.holy':{n:'빛 공격',c:'battle',v:arp([79,83,86,91],0.05,{w:'sine',d:0.35,v:0.18})},
 'atk.ult':{n:'필살기',c:'battle',v:[{w:'sawtooth',f:[110,880],d:0.5,a:0.3,v:0.15,lp:[600,4000]},{w:'noise',f:[0.4,1.8],d:0.5,a:0.3,v:0.2,bp:[300,3000]},{w:'sine',f:[70,40],d:0.6,v:0.5,at:0.5},{w:'noise',f:[0.8,0.2],d:0.5,v:0.45,lp:1200,at:0.5}]},
 /* 전투: 결과 */
 'hit':{n:'피격',c:'battle',v:[{w:'sine',f:[180,70],d:0.14,v:0.5},{w:'noise',f:[1,0.5],d:0.08,v:0.3,lp:2000}]},
 'hit.hero':{n:'플레이어 피격',c:'battle',v:[{w:'square',f:[300,120],d:0.16,v:0.16,lp:1500},{w:'noise',f:[0.8,0.4],d:0.1,v:0.25,lp:1500}]},
 'crit':{n:'치명타',c:'battle',v:[{w:'sine',f:[200,60],d:0.22,v:0.55},{w:'noise',f:[1.2,0.4],d:0.14,v:0.4,lp:3000},{w:'triangle',f:[1760,1760],d:0.15,v:0.15,at:0.04},{w:'triangle',f:[2640,2640],d:0.2,v:0.12,at:0.08}]},
 'guard':{n:'방어',c:'battle',v:[{w:'triangle',f:[620,600],d:0.25,v:0.3},{w:'triangle',f:[930,900],d:0.2,v:0.18},{w:'noise',f:[1.2,1],d:0.05,v:0.3,hp:2000}]},
 'evade':{n:'회피',c:'battle',v:[{w:'noise',f:[0.8,2],d:0.18,v:0.28,bp:[600,3000],q:3}]},
 'miss':{n:'빗나감',c:'battle',v:[{w:'noise',f:[1.5,1],d:0.12,v:0.15,hp:3000}]},
 'shield':{n:'보호막',c:'battle',v:[{w:'sine',f:[440,660],d:0.4,a:0.08,v:0.2,vib:[6,8]},{w:'sine',f:[660,990],d:0.4,a:0.08,v:0.12}]},
 'heal':{n:'회복',c:'battle',v:arp([72,76,79,84],0.07,{w:'sine',d:0.4,v:0.2})},
 'mon.attack':{n:'몬스터 공격',c:'battle',v:[{w:'sawtooth',f:[160,90],d:0.18,v:0.15,lp:900},{w:'noise',f:[0.7,0.4],d:0.12,v:0.25,lp:1200}]},
 'mon.die':{n:'몬스터 쓰러짐',c:'battle',v:[{w:'triangle',f:[500,120],d:0.3,v:0.22},{w:'noise',f:[0.8,0.3],d:0.25,v:0.15,lp:1500,at:0.05}]},
 'boss.intro':{n:'보스 등장',c:'battle',v:[{w:'sawtooth',f:[55,55],d:0.9,a:0.2,v:0.18,lp:500},{w:'sawtooth',f:[82,82],d:0.9,a:0.2,v:0.12,lp:500},{w:'noise',f:[0.3,0.2],d:0.8,a:0.1,v:0.3,lp:300},{w:'square',f:[220,207],d:0.5,v:0.06,lp:1200,at:0.4}]},
 'win':{n:'전투 승리',c:'battle',v:arp([72,76,79,84,79,84],0.1,{w:'square',d:0.2,v:0.1,lp:3000}).concat([{w:'triangle',f:[N(84),N(84)],d:0.6,v:0.2,at:0.6}])},
 'lose':{n:'전투 패배',c:'battle',v:arp([67,63,60,55],0.18,{w:'triangle',d:0.35,v:0.2})},
 /* 성장·보상 */
 'exp':{n:'경험치 획득',c:'reward',v:arp([84,88],0.05,{w:'sine',d:0.15,v:0.18})},
 'coin':{n:'골드 획득',c:'reward',v:[{w:'square',f:[N(83),N(83)],d:0.07,v:0.1,lp:4000},{w:'square',f:[N(88),N(88)],d:0.25,v:0.1,lp:4000,at:0.07}]},
 'levelup':{n:'레벨업',c:'reward',v:arp([67,72,76,79,84],0.08,{w:'square',d:0.18,v:0.09,lp:3500}).concat(arp([79,84,88],0.08,{w:'triangle',d:0.5,v:0.18,at:0.42}))},
 'item':{n:'아이템 획득',c:'reward',v:arp([76,81,85],0.06,{w:'triangle',d:0.2,v:0.22})},
 'item.rare':{n:'희귀 장비 획득',c:'reward',v:arp([72,79,84,88,91],0.07,{w:'sine',d:0.45,v:0.18}).concat([{w:'noise',f:[2,2],d:0.5,v:0.05,hp:7000,at:0.1}])},
 'enhance.ok':{n:'강화 성공',c:'reward',v:[{w:'triangle',f:[800,800],d:0.06,v:0.25},{w:'triangle',f:[800,800],d:0.06,v:0.25,at:0.12}].concat(arp([79,84,91],0.07,{w:'sine',d:0.4,v:0.2,at:0.26}))},
 'enhance.fail':{n:'강화 실패',c:'reward',v:[{w:'triangle',f:[700,700],d:0.06,v:0.22},{w:'triangle',f:[400,250],d:0.35,v:0.2,at:0.14}]},
 'pet.hatch':{n:'펫 부화',c:'reward',v:[{w:'noise',f:[1.5,1],d:0.06,v:0.25,hp:2500},{w:'noise',f:[1.5,1],d:0.06,v:0.25,hp:2500,at:0.15}].concat(arp([84,88,91,96],0.06,{w:'sine',d:0.3,v:0.18,at:0.3}))},
 'pet.grow':{n:'펫 성장',c:'reward',v:[{w:'sine',f:[400,900],d:0.45,a:0.2,v:0.18}].concat(arp([79,83,86],0.07,{w:'triangle',d:0.3,v:0.15,at:0.4}))},
 'pet.happy':{n:'펫 기쁨',c:'reward',v:[{w:'sine',f:[900,1300],d:0.1,v:0.18},{w:'sine',f:[1000,1500],d:0.12,v:0.15,at:0.12}]},
 'build.start':{n:'건설 시작',c:'reward',v:[0,0.18,0.36].map(at=>({w:'triangle',f:[300,280],d:0.08,v:0.25,at})).concat([{w:'noise',f:[0.8,0.6],d:0.06,v:0.15,lp:1500,at:0}])},
 'build.done':{n:'건설 완료',c:'reward',v:arp([60,64,67,72],0.09,{w:'square',d:0.2,v:0.08,lp:2500}).concat([{w:'triangle',f:[N(72),N(72)],d:0.5,v:0.2,at:0.36},{w:'triangle',f:[N(76),N(76)],d:0.5,v:0.15,at:0.36}])},
 'build.produce':{n:'자원 생산',c:'reward',v:arp([88,91],0.06,{w:'sine',d:0.12,v:0.14})},
 /* UI */
 'ui.click':{n:'버튼 선택',c:'ui',v:[{w:'triangle',f:[880,660],d:0.05,v:0.12}]},
 'ui.open':{n:'메뉴 열기',c:'ui',v:[{w:'triangle',f:[520,780],d:0.09,v:0.14}]},
 'ui.close':{n:'메뉴 닫기',c:'ui',v:[{w:'triangle',f:[780,520],d:0.09,v:0.12}]},
 'ui.ok':{n:'확인',c:'ui',v:arp([76,83],0.06,{w:'triangle',d:0.12,v:0.18})},
 'ui.cancel':{n:'취소',c:'ui',v:arp([71,67],0.06,{w:'triangle',d:0.12,v:0.15})},
 'ui.tab':{n:'탭 바꾸기',c:'ui',v:[{w:'sine',f:[700,900],d:0.06,v:0.12}]},
 'mg.start':{n:'미니게임 시작',c:'ui',v:arp([72,76,79],0.07,{w:'square',d:0.12,v:0.08,lp:3000})},
 'mg.correct':{n:'정답',c:'ui',v:arp([79,84],0.08,{w:'sine',d:0.25,v:0.25})},
 'mg.wrong':{n:'오답',c:'ui',v:[{w:'square',f:[220,200],d:0.18,v:0.08,lp:900},{w:'square',f:[196,180],d:0.22,v:0.08,lp:900,at:0.14}]},
 'mg.timeout':{n:'제한 시간 종료',c:'ui',v:arp([69,65,62],0.12,{w:'triangle',d:0.2,v:0.18})},
 'mg.tick':{n:'남은 시간 째깍',c:'ui',v:[{w:'square',f:[1500,1500],d:0.03,v:0.05,lp:4000}]},
 'mg.success':{n:'미니게임 성공',c:'ui',v:arp([72,76,79,84],0.07,{w:'triangle',d:0.3,v:0.2})}
};
/* 소리별 정규화 계수: 오프라인 측정(sound-lab 'measure')으로 구한 최고값 기준, 목표 0.35 (-9dBFS) — 없으면 1 */
const NORM=g.BP_GFX_SND_NORM||{"atk.sword":1.45,"atk.sword2":2.63,"atk.swordHeavy":0.5,"atk.swordWave":1.14,"atk.arrow":1.17,"atk.arrowMulti":1.36,"atk.arrowPower":0.82,"atk.bowDraw":4,"atk.magic":1.42,"atk.magicGather":1.24,"atk.missile":2.97,"atk.ki":1.17,"atk.talisman":1.64,"atk.fire":0.63,"atk.ice":1.21,"atk.thunder":0.62,"atk.holy":1.43,"atk.ult":0.58,"hit":0.64,"hit.hero":1.66,"crit":0.5,"guard":0.57,"evade":4,"miss":2.08,"shield":1.1,"heal":1.39,"mon.attack":2.22,"mon.die":1.64,"boss.intro":1.71,"win":1.81,"lose":1.76,"exp":1.94,"coin":2.92,"levelup":0.73,"item":1.61,"item.rare":1.42,"enhance.ok":0.63,"enhance.fail":1.71,"pet.hatch":0.54,"pet.grow":0.85,"pet.happy":1.98,"build.start":1.48,"build.done":1.09,"build.produce":2.48,"ui.click":3.21,"ui.open":2.59,"ui.close":3.1,"ui.ok":2.06,"ui.cancel":2.43,"ui.tab":3.04,"mg.start":3.72,"mg.correct":1.33,"mg.wrong":3.65,"mg.timeout":1.99,"mg.tick":4,"mg.success":1.56};   // G-53 측정 2026-12-13 (sound-lab 음량 재기, 목표 최고 0.35)

/* ---------- 3. 재생 (반복 제한·동시 재생 상한) ---------- */
function play(id,o){try{const s=L[id];if(!s){ST.errors++;return false}if(!ctx||!unlocked||S.mute||!(S.master>0)||!(S.sfx>0))return false;/* 음량 0이면 소리를 만들지 않음 */if(ctx.state!=='running')safe(ctx.resume());
 const now=performance.now();if(now-(ST.last[id]||0)<(s.repeat||REPEAT_MS)){ST.dropped++;return false}if(ST.voices>=MAXV){ST.dropped++;return false}ST.last[id]=now;
 const out=ctx.createGain();out.gain.value=(NORM[id]||1)*((o&&o.vol)||1);out.connect(sfxBus);const t0=ctx.currentTime+0.005;let end=t0;for(const v of s.v)end=Math.max(end,voice(v,t0,out));
 ST.voices++;ST.maxVoices=Math.max(ST.maxVoices,ST.voices);ST.played++;ST.log.push(id);if(ST.log.length>60)ST.log.splice(0,30);setTimeout(()=>{ST.voices--;try{out.disconnect()}catch(e){}},(end-t0)*1000+120);return true}catch(e){ST.errors++;return false}}
/* 오프라인 렌더 (시험·검수용 WAV 만들기, 최고값 측정) */
async function render(id,rate){const s=L[id];if(!s)return null;rate=rate||44100;const dur=Math.max(...s.v.map(v=>(v.at||0)+(v.d||0.15)))+0.12;const OC=g.OfflineAudioContext||g.webkitOfflineAudioContext;if(typeof OC!=='function')return null;/* 일부 브라우저(Windows WebKit)는 미리 렌더 기능이 없음 — 측정·WAV 내보내기만 못 함, 게임 소리는 그대로 */
 const oc=new OC(1,Math.ceil(dur*rate),rate);const save={ctx,noiseBuf};ctx=oc;const n=rate;noiseBuf=oc.createBuffer(1,n,n);const d=noiseBuf.getChannelData(0);let x=12345;for(let i=0;i<n;i++){x=(x*1103515245+12345)&0x7fffffff;d[i]=x/0x3fffffff-1}
 const out=oc.createGain();out.gain.value=NORM[id]||1;out.connect(oc.destination);for(const v of s.v)voice(v,0,out);ctx=save.ctx;noiseBuf=save.noiseBuf;const buf=await oc.startRendering();const ch=buf.getChannelData(0);let peak=0,sum=0;for(const v of ch){const a=Math.abs(v);if(a>peak)peak=a;sum+=v*v}
 return {id,dur,rate,peak,rms:Math.sqrt(sum/ch.length),samples:ch}}
function wav(r){const n=r.samples.length,b=new ArrayBuffer(44+n*2),v=new DataView(b);const w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,r.rate,true);v.setUint32(28,r.rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 for(let i=0;i<n;i++){const s=Math.max(-1,Math.min(1,r.samples[i]));v.setInt16(44+i*2,s<0?s*0x8000:s*0x7fff,true)}return b}

/* ---------- 4. 배경음 시범 (자체 작곡 규칙: 고정 시드 5음계 선율 + 화음, 기존 곡 인용 없음) ---------- */
const TR={field:{bpm:96,key:60,prog:[[0,4,7],[9,12,16],[5,9,12],[7,11,14]],seed:7,lead:'triangle'},battle:{bpm:128,key:57,prog:[[0,3,7],[8,12,15],[3,7,10],[10,14,17]],seed:11,lead:'square'},boss:{bpm:120,key:50,prog:[[0,3,7],[1,5,8],[0,3,7],[10,13,17]],seed:23,lead:'sawtooth'},kingdom:{bpm:88,key:62,prog:[[0,4,7],[5,9,12],[7,11,14],[0,4,7]],seed:3,lead:'sine'}};
const bgm={timer:null,want:null,cur:null,step:0,
 start(name){this.want=name;if(!S.bgmOn||!ctx||!unlocked){return}if(this.cur===name&&this.timer)return;this.stop(true);const T=TR[name]||TR.field;this.cur=name;this.step=0;ST.bgm=name;
  const pent=[0,2,4,7,9,12,14,16];let s=T.seed;const rnd=()=>((s=(s*16807)%2147483647)/2147483647);const mel=Array.from({length:32},()=>rnd()<0.28?null:pent[Math.floor(rnd()*pent.length)]);
  const spb=60/T.bpm/2;let next=ctx.currentTime+0.1;const tick=()=>{if(!ctx||this.cur!==name)return;while(next<ctx.currentTime+0.4){const i=this.step%32,bar=Math.floor(this.step/8)%4,ch=T.prog[bar];
    if(i%8===0)ch.forEach((n,k)=>voice({w:'sine',f:[N(T.key-12+n),N(T.key-12+n)],d:spb*7.5,a:0.08,v:0.07-k*0.01},next-ctx.currentTime+ctx.currentTime,bgmBus));
    if(i%2===0)voice({w:'triangle',f:[N(T.key-24+ch[0]),N(T.key-24+ch[0])],d:spb*1.6,v:0.09},next,bgmBus);
    const m=mel[i];if(m!=null)voice({w:T.lead,f:[N(T.key+12+m),N(T.key+12+m)],d:spb*0.9,v:T.lead==='sine'?0.07:0.035,lp:2600},next,bgmBus);
    this.step++;next+=spb}};tick();this.timer=setInterval(tick,120)},
 stop(keep){clearInterval(this.timer);this.timer=null;this.cur=null;ST.bgm=null;if(!keep)this.want=null}};

/* ---------- 5. 화면 연결 (읽기만) ---------- */
const EL_SFX={sword:'atk.sword',fire:'atk.fire',ice:'atk.ice',thunder:'atk.thunder',ki:'atk.ki',holy:'atk.holy',arrow:'atk.arrow',dark:'atk.magic',nature:'atk.swordHeavy',heal:'heal',shield:'shield',poison:'atk.magic'};
g.addEventListener('gfx:sfx',e=>{const d=e.detail||{};if(d.id)play(d.id,d);else if(d.el)play(EL_SFX[d.el]||'atk.sword',d)});
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button,summary,select');if(!b||b.disabled)return;if(b.closest('#gfx-snd-box'))return;
 if(b.tagName==='SUMMARY'){play(b.parentElement&&b.parentElement.open?'ui.close':'ui.open');return}
 if(b.closest('#tabs'))play('ui.tab');else if(/취소|닫기|그만/.test(b.textContent||''))play('ui.cancel');else if(b.matches('.ok,.go,[data-use],#bstart,#hset'))play('ui.ok');else play('ui.click')},true);
const seen=new WeakSet();let lastTick=0;
const scan=()=>{document.querySelectorAll('.r2-mg').forEach(m=>{if(!seen.has(m)){seen.add(m);play('mg.start')}});
 document.querySelectorAll('.r2-res').forEach(r=>{if(seen.has(r))return;seen.add(r);const t=r.textContent||'';play(/성공/.test(t)?'mg.success':/시간/.test(t)?'mg.timeout':'mg.wrong')});
 document.querySelectorAll('.r2-mg .good,.r2-mg .bad').forEach(c=>{if(seen.has(c))return;seen.add(c);play(c.classList.contains('good')?'mg.correct':'mg.wrong')});
 document.querySelectorAll('.cele').forEach(c=>{if(seen.has(c))return;seen.add(c);const t=c.textContent||'';play(c.classList.contains('lv')?'levelup':c.classList.contains('build')?'build.done':/희귀|영웅|전설|신화/.test(t)?'item.rare':'item')});
 const tm=document.querySelector('.r2-mg .r2-timer');if(tm){const s=parseFloat(tm.textContent);if(s>0&&s<=3&&performance.now()-lastTick>900){lastTick=performance.now();play('mg.tick')}}
 const sec=document.querySelector('#battle .stage');const want=sec?(sec.querySelector('.st-mon.boss')?'boss':'battle'):'field';if(S.bgmOn&&unlocked&&bgm.cur!==want)bgm.start(want);else bgm.want=want};
let pend=false;const obs=new MutationObserver(()=>{if(pend)return;pend=true;requestAnimationFrame(()=>{pend=false;try{scan()}catch(e){ST.errors++}})});
document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden){bgm.stop(true);ctx.suspend&&safe(ctx.suspend())}else if(unlocked){safe(ctx.resume());if(S.bgmOn&&bgm.want)bgm.start(bgm.want)}});

/* ---------- 6. 설정 패널 (시험 그래픽 패널 옆) ---------- */
function panel(){if(document.getElementById('gfx-snd'))return;const d=document.createElement('div');d.id='gfx-snd';
 d.innerHTML=`<button id="gfx-snd-tg" aria-expanded="false" title="시험용 소리 설정">🔊 소리</button><div id="gfx-snd-box" hidden><p><b>시험용 소리</b><br><small>모두 자체 합성(녹음·외부 소리 없음)</small></p>
 <label>전체 <input type="range" min="0" max="1" step="0.05" data-k="master"></label><label>효과음 <input type="range" min="0" max="1" step="0.05" data-k="sfx"></label><label>배경음 <input type="range" min="0" max="1" step="0.05" data-k="bgm"></label>
 <label><input type="checkbox" data-k="mute"> 음소거</label><label><input type="checkbox" data-k="bgmOn"> 배경음 켜기 (시범)</label><button id="gfx-snd-test">소리 들어 보기</button></div>`;
 const host=document.getElementById('gfx-panel');if(host&&host.parentNode)host.parentNode.insertBefore(d,host.nextSibling);else document.body.appendChild(d);
 const box=d.querySelector('#gfx-snd-box'),tg=d.querySelector('#gfx-snd-tg');tg.onclick=()=>{box.hidden=!box.hidden;tg.setAttribute('aria-expanded',String(!box.hidden))};
 d.querySelectorAll('[data-k]').forEach(i=>{const k=i.dataset.k;if(i.type==='checkbox')i.checked=!!S[k];else i.value=S[k];i.oninput=i.onchange=()=>{S[k]=i.type==='checkbox'?i.checked:+i.value;save();if(k==='bgmOn'){if(S.bgmOn){unlock();bgm.start(bgm.want||'field')}else bgm.stop()}}});
 d.querySelector('#gfx-snd-test').onclick=()=>{unlock();play('levelup')}}
const CSS=`#gfx-snd{display:inline-block;position:relative;margin-left:6px;font-size:13px;font-weight:400;vertical-align:middle}#gfx-snd-tg{font-size:12px;padding:4px 8px}
#gfx-snd-box{position:absolute;left:0;top:100%;z-index:60;background:#fff;border:2px solid #2b2140;border-radius:10px;padding:8px;margin-top:4px;width:230px;text-align:left}#gfx-snd-box label{display:flex;align-items:center;gap:6px;margin:4px 0}#gfx-snd-box input[type=range]{flex:1}`;
function start(){if(!document.getElementById('gfx-snd-css')){const s=document.createElement('style');s.id='gfx-snd-css';s.textContent=CSS;document.head.appendChild(s)}obs.observe(document.body,{childList:true,subtree:true,characterData:true});setTimeout(panel,0)}
g.__gfxSound={add:(id,s,nv)=>{L[id]=s;if(nv)NORM[id]=nv},has:id=>!!L[id],play,render,wav,list:()=>Object.entries(L).map(([id,s])=>({id,n:s.n,c:s.c,voices:s.v.length})),settings:()=>Object.assign({},S),set:(k,v)=>{S[k]=v;save()},stats:()=>Object.assign({},ST,{ctx:ctx?ctx.state:'none',unlocked}),unlock,bgm,NORM};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})(self);
