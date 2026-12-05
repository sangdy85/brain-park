/* 두뇌 놀이터 · 전투 효과음 (Phase 17)
   - 외부 음원 파일 없이 Web Audio로 직접 합성한다 (라이선스 걱정 없음).
   - 소리 켜기/끄기(S.sound)와 학습 왕국 설정의 효과음·배경음 음량(LEARN opt.sfx/bgm)을 그대로 따른다.
   - 말소리(TTS)가 나오는 동안에는 효과음을 작게 줄인다(덕킹).
   BPSND.play(이름, {pitch, vol}) · BPSND.bgm(true|false, boss) · BPSND.NAMES */
(function(g){
 const FX=g.BPFX=g.BPFX||{};
 let AC=null,noiseBuf=null,bgmT=0,bgmBoss=false,played=[];
 const ac=()=>{try{AC=AC||new (g.AudioContext||g.webkitAudioContext)();if(AC.state==='suspended')AC.resume();return AC}catch(e){return null}};
 const on=()=>{try{return !!FX.cfg.sound()}catch(e){return false}};
 const vol=bus=>{try{const v=FX.cfg.vol()||{};return bus==='bgm'?(v.bgm??.3):(v.sfx??.8)}catch(e){return .8}};
 const duck=()=>{try{return g.speechSynthesis&&g.speechSynthesis.speaking?.45:1}catch(e){return 1}};
 function noise(c){if(noiseBuf)return noiseBuf;const n=c.sampleRate*1.2,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;return noiseBuf=b}
 /* 기본 소리 조각: 음(osc) 또는 잡음(noise) + 필터 + 음높이 미끄럼 */
 function tone(c,out,o){const t=c.currentTime+(o.t||0),d=o.d||.15;let src;
  if(o.noise){src=c.createBufferSource();src.buffer=noise(c)}else{src=c.createOscillator();src.type=o.type||'triangle';src.frequency.setValueAtTime(o.f||440,t);if(o.f2)src.frequency.exponentialRampToValueAtTime(Math.max(20,o.f2),t+d)}
  const gn=c.createGain();gn.gain.setValueAtTime(.0001,t);gn.gain.exponentialRampToValueAtTime(Math.max(.0002,o.v||.12),t+(o.a||.008));gn.gain.exponentialRampToValueAtTime(.0001,t+d);
  let node=src;if(o.filt){const fl=c.createBiquadFilter();fl.type=o.filt;fl.frequency.setValueAtTime(o.ff||1200,t);if(o.ff2)fl.frequency.exponentialRampToValueAtTime(o.ff2,t+d);fl.Q.value=o.q||1;src.connect(fl);node=fl}
  node.connect(gn);gn.connect(out);src.start(t);src.stop(t+d+.05)}
 /* 효과음 표: 각 소리는 조각 여러 개 */
 const N=(o)=>Object.assign({noise:true},o);
 const SND={
  slash:[N({d:.16,v:.16,filt:'bandpass',ff:2400,ff2:900,q:1.4}),{f:900,f2:300,d:.1,type:'sawtooth',v:.04}],
  metal:[{f:1600,d:.25,type:'square',v:.05},{f:2380,d:.3,type:'triangle',v:.06},N({d:.06,v:.08,filt:'highpass',ff:3000})],
  whoosh:[N({d:.22,v:.12,filt:'bandpass',ff:500,ff2:2000,q:.8})],
  fire:[N({d:.4,v:.14,filt:'lowpass',ff:1800,ff2:300}),{f:180,f2:60,d:.3,type:'sawtooth',v:.05}],
  water:[{f:600,f2:1400,d:.12,type:'sine',v:.12},{f:900,f2:1800,d:.1,type:'sine',v:.08,t:.07},N({d:.2,v:.06,filt:'highpass',ff:2500,t:.05})],
  ice:[{f:2200,d:.25,type:'triangle',v:.06},{f:3100,d:.2,type:'sine',v:.05,t:.04},N({d:.12,v:.08,filt:'highpass',ff:4000})],
  thunder:[N({d:.5,v:.2,filt:'lowpass',ff:2500,ff2:200}),{f:90,f2:40,d:.45,type:'sawtooth',v:.08}],
  wind:[N({d:.45,v:.12,filt:'bandpass',ff:700,ff2:1800,q:2})],
  ki:[{f:220,f2:660,d:.3,type:'sine',v:.12},{f:440,f2:880,d:.25,type:'triangle',v:.05}],
  talisman:[{f:880,d:.08,type:'triangle',v:.08},{f:1320,d:.12,type:'triangle',v:.07,t:.06},N({d:.08,v:.06,filt:'highpass',ff:2000})],
  bowdraw:[{f:140,f2:220,d:.18,type:'triangle',v:.05}],
  arrow:[N({d:.12,v:.1,filt:'bandpass',ff:3000,ff2:1200,q:2}),{f:300,f2:120,d:.08,type:'square',v:.03}],
  hit:[{f:180,f2:70,d:.12,type:'square',v:.08},N({d:.08,v:.1,filt:'lowpass',ff:1500})],
  explode:[N({d:.6,v:.22,filt:'lowpass',ff:1500,ff2:120}),{f:120,f2:35,d:.5,type:'sine',v:.18}],
  magic:[{f:660,d:.15,type:'sine',v:.07},{f:990,d:.15,type:'sine',v:.06,t:.06},{f:1320,d:.2,type:'sine',v:.05,t:.12}],
  poison:[{f:300,f2:500,d:.12,type:'sine',v:.07},{f:350,f2:600,d:.12,type:'sine',v:.06,t:.1}],
  star:[{f:1320,d:.15,type:'sine',v:.07},{f:1760,d:.2,type:'sine',v:.06,t:.07},{f:2640,d:.25,type:'sine',v:.04,t:.14}],
  counter:[{f:200,f2:120,d:.2,type:'sawtooth',v:.06},N({d:.15,v:.08,filt:'lowpass',ff:800})],
  hurt:[{f:330,f2:180,d:.18,type:'square',v:.06}],
  evade:[N({d:.18,v:.08,filt:'bandpass',ff:1500,ff2:3500,q:2}),{f:700,f2:1200,d:.12,type:'sine',v:.06}],
  shield:[{f:520,d:.3,type:'sine',v:.08},{f:780,d:.35,type:'sine',v:.06,t:.05},{f:1040,d:.4,type:'triangle',v:.03,t:.1}],
  block:[{f:900,d:.18,type:'triangle',v:.07},{f:1200,d:.2,type:'sine',v:.05,t:.03}],
  heal:[{f:660,d:.15,type:'sine',v:.08},{f:880,d:.18,type:'sine',v:.07,t:.1},{f:1100,d:.25,type:'sine',v:.06,t:.2}],
  win:[{f:523,d:.14,v:.1},{f:659,d:.14,v:.1,t:.12},{f:784,d:.14,v:.1,t:.24},{f:1046,d:.4,v:.12,t:.36}],
  lose:[{f:392,d:.25,type:'sine',v:.08},{f:330,d:.25,type:'sine',v:.08,t:.22},{f:262,d:.5,type:'sine',v:.08,t:.44}],
  bossIntro:[{f:80,f2:60,d:.9,type:'sawtooth',v:.08},{f:120,f2:90,d:.7,type:'square',v:.04,t:.1},N({d:.8,v:.1,filt:'lowpass',ff:400})],
  roar:[{f:160,f2:90,d:.6,type:'sawtooth',v:.07},N({d:.5,v:.1,filt:'bandpass',ff:500,q:.7})],
  levelup:[{f:523,d:.1,v:.1},{f:659,d:.1,v:.1,t:.08},{f:784,d:.1,v:.1,t:.16},{f:1046,d:.12,v:.1,t:.24},{f:1318,d:.4,v:.1,t:.32}],
  jobup:[{f:392,d:.2,v:.09},{f:523,d:.2,v:.09,t:.15},{f:659,d:.2,v:.09,t:.3},{f:784,d:.6,v:.11,t:.45},{f:1046,d:.8,type:'sine',v:.07,t:.5}],
  coin:[{f:1320,d:.08,type:'square',v:.04},{f:1760,d:.15,type:'square',v:.04,t:.06}],
  sum:[{f:700,d:.08,type:'triangle',v:.06}],
  total:[{f:880,d:.12,type:'triangle',v:.08},{f:1175,d:.2,type:'triangle',v:.07,t:.08}]
 };
 /* 같은 소리를 아주 짧은 간격으로 겹쳐 내지 않는다 (연속 공격에서 소리가 뭉개지지 않게) */
 const lastAt={};
 function play(name,o){o=o||{};played.push(name);if(played.length>200)played.shift();
  if(!on())return false;const v=vol('sfx')*duck()*(o.vol??1);if(!(v>0))return false;const list=SND[name];if(!list)return false;
  const now=performance.now();if(lastAt[name]&&now-lastAt[name]<45)return false;lastAt[name]=now;
  const c=ac();if(!c)return false;
  try{const out=c.createGain();out.gain.value=v;out.connect(c.destination);const p=o.pitch||1;
   list.forEach(s=>tone(c,out,Object.assign({},s,{f:s.f&&s.f*p,f2:s.f2&&s.f2*p})));setTimeout(()=>{try{out.disconnect()}catch(e){}},2500)}catch(e){return false}
  return true}
 /* 전투 배경음: 아주 작은 반복 (배경음 음량 0이면 안 남) */
 const SEQ={field:[60,64,67,64,62,65,69,65],boss:[57,60,64,60,56,59,62,59]};
 function bgm(start,boss){clearInterval(bgmT);bgmT=0;if(!start||!on())return;const bv=vol('bgm');if(!(bv>0))return;bgmBoss=!!boss;const seq=SEQ[boss?'boss':'field'];let i=0;
  bgmT=setInterval(()=>{if(g.document&&g.document.hidden)return;const c=ac();if(!c)return;const v2=vol('bgm')*duck();if(!(v2>0))return;
   try{const out=c.createGain();out.gain.value=v2;out.connect(c.destination);const n=seq[i%seq.length],f=440*Math.pow(2,(n-69)/12);
    tone(c,out,{f,d:.42,type:'sine',v:.05});if(i%4===0)tone(c,out,{f:f/2,d:.8,type:'triangle',v:.04});i++;setTimeout(()=>{try{out.disconnect()}catch(e){}},1500)}catch(e){}},bgm.step)}
 bgm.step=440;
 /* 화면을 떠나면(백그라운드) 소리를 멈추고, 돌아오면 다시 */
 if(g.document)g.document.addEventListener('visibilitychange',()=>{try{if(!AC)return;if(g.document.hidden)AC.suspend();else AC.resume()}catch(e){}});
 g.BPSND={play,bgm,NAMES:Object.keys(SND),played:()=>played.slice(),bgmOn:()=>!!bgmT,stopAll:()=>bgm(false)};
 FX.snd=play;
})(self);
