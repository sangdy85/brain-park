/* Brain-Park 공통 스토리 재생기 (엔진)
   - 엔진과 이야기 데이터 분리: StoryPlayer.play(story, opts)
   - 프롤로그·챕터·전직·왕국 이벤트에서 같은 데이터 형식으로 재사용
   - 게임 진행·보상은 opts.onComplete(새 게임 모드)에서만 호출. 다시 보기 모드는 호출하지 않음.
*/
(function(root){
'use strict';
const VER='1.3.0';
const RM=()=>root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches;
const h=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- 저장 어댑터 (게임 저장과 분리된 키) ---------- */
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const KEY_PREFIX='bp.story.';
function storeFor(storyId,mode,custom){
  if(custom)return custom;
  // 새 게임 진행 위치와 다시 보기 위치를 따로 저장
  const k=KEY_PREFIX+storyId+'.'+(mode==='replay'?'replay':'progress');
  return {load:()=>LS.get(k),save:v=>LS.set(k,v),clear:()=>LS.del(k)};
}
const PREF_KEY=KEY_PREFIX+'prefs';
const prefs=Object.assign({textScale:1,speed:'normal',auto:false,bgm:0.6,sfx:0.8},LS.get(PREF_KEY)||{});
const savePrefs=()=>LS.set(PREF_KEY,prefs);
const CPS={slow:18,normal:30,fast:55,instant:1e9};

/* ---------- 소리: 파일이 있으면 파일, 없으면 간단한 합성음 ---------- */
const HOOKS={canPlay:()=>true,onOpen:null,onClose:null};
const Sound=(function(){
  let ctx=null,master=null,bgmNode=null,bgmId=null,bgmEl=null;
  const ensure=()=>{if(!ctx){const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;ctx=new AC();master=ctx.createGain();master.connect(ctx.destination)}if(ctx.state==='suspended')ctx.resume();return ctx};
  const lib={files:{}};
  function noise(dur){const c=ctx,b=c.createBuffer(1,c.sampleRate*dur,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=c.createBufferSource();s.buffer=b;return s}
  const SYN={
    pick(c,g){ // 곡괭이 소리
      for(let i=0;i<2;i++){const t=c.currentTime+i*0.28;const o=c.createOscillator(),e=c.createGain();o.type='square';o.frequency.setValueAtTime(1400,t);o.frequency.exponentialRampToValueAtTime(500,t+.08);e.gain.setValueAtTime(.25*g,t);e.gain.exponentialRampToValueAtTime(.001,t+.12);o.connect(e).connect(master);o.start(t);o.stop(t+.15)}},
    rumble(c,g){const n=noise(2.4),f=c.createBiquadFilter(),e=c.createGain(),t=c.currentTime;f.type='lowpass';f.frequency.value=120;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(.9*g,t+.5);e.gain.linearRampToValueAtTime(0,t+2.4);n.connect(f).connect(e).connect(master);n.start(t)},
    chime(c,g){[660,990,1320].forEach((fr,i)=>{const t=c.currentTime+i*.12,o=c.createOscillator(),e=c.createGain();o.type='sine';o.frequency.value=fr;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(.12*g,t+.03);e.gain.exponentialRampToValueAtTime(.001,t+1.4);o.connect(e).connect(master);o.start(t);o.stop(t+1.5)})},
    hum(c,g){const t=c.currentTime,o=c.createOscillator(),o2=c.createOscillator(),e=c.createGain();o.frequency.value=110;o2.frequency.value=111.5;o.type=o2.type='sawtooth';const f=c.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(200,t);f.frequency.linearRampToValueAtTime(900,t+2);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(.12*g,t+1);e.gain.linearRampToValueAtTime(0,t+3);o.connect(f);o2.connect(f);f.connect(e).connect(master);o.start(t);o2.start(t);o.stop(t+3.1);o2.stop(t+3.1)},
    portal(c,g){const n=noise(3),f=c.createBiquadFilter(),e=c.createGain(),t=c.currentTime;f.type='bandpass';f.Q.value=4;f.frequency.setValueAtTime(200,t);f.frequency.exponentialRampToValueAtTime(1800,t+2.5);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(.5*g,t+1.2);e.gain.linearRampToValueAtTime(0,t+3);n.connect(f).connect(e).connect(master);n.start(t);SYN.hum(c,g)},
    alarm(c,g){for(let i=0;i<3;i++){const t=c.currentTime+i*.5,o=c.createOscillator(),e=c.createGain();o.type='triangle';o.frequency.value=440;e.gain.setValueAtTime(.2*g,t);e.gain.exponentialRampToValueAtTime(.001,t+.45);o.connect(e).connect(master);o.start(t);o.stop(t+.5)}},
    steps(c,g){for(let i=0;i<5;i++){const t=c.currentTime+i*.35,n=noise(.12),f=c.createBiquadFilter(),e=c.createGain();f.type='lowpass';f.frequency.value=300;e.gain.setValueAtTime(.5*g,t);e.gain.exponentialRampToValueAtTime(.001,t+.12);n.connect(f).connect(e).connect(master);n.start(t)}}
  };
  const BGM={ // 합성 배경음: 느린 화음 패드
    calm:[220,277.2,329.6],mystery:[196,233.1,293.7],tension:[174.6,207.7,261.6],dread:[146.8,174.6,220]};
  function playBgm(id){
    if(id===bgmId)return;stopBgm();bgmId=id;if(!id||!HOOKS.canPlay('bgm'))return;
    if(lib.files[id]){bgmEl=new Audio(lib.files[id]);bgmEl.loop=true;bgmEl.volume=prefs.bgm;bgmEl.play().catch(()=>{});return}
    const c=ensure();if(!c||!BGM[id])return;
    const g=c.createGain();g.gain.value=0;g.gain.linearRampToValueAtTime(.05*prefs.bgm,c.currentTime+2);
    const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=700;f.connect(g).connect(master);
    const os=BGM[id].map((fr,i)=>{const o=c.createOscillator();o.type=i?'triangle':'sine';o.frequency.value=fr/2;const l=c.createOscillator(),lg=c.createGain();l.frequency.value=.07+i*.03;lg.gain.value=fr*.004;l.connect(lg).connect(o.frequency);o.connect(f);o.start();l.start();return [o,l]});
    bgmNode={g,os};
  }
  function stopBgm(){bgmId=null;if(bgmEl){bgmEl.pause();bgmEl=null}if(bgmNode&&ctx){const {g,os}=bgmNode,t=ctx.currentTime;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+1);os.forEach(p=>p.forEach(o=>o.stop(t+1.1)));bgmNode=null}}
  function sfx(id){if(!id||prefs.sfx<=0||!HOOKS.canPlay('sfx'))return;if(lib.files[id]){const a=new Audio(lib.files[id]);a.volume=prefs.sfx;a.play().catch(()=>{});return}const c=ensure();if(c&&SYN[id])SYN[id](c,prefs.sfx)}
  return {lib,playBgm,stopBgm,sfx,unlock:ensure,setBgmVol(v){if(bgmEl)bgmEl.volume=v;if(bgmNode&&ctx)bgmNode.g.gain.setTargetAtTime(.05*v,ctx.currentTime,.2)}};
})();

/* ---------- 재생기 ---------- */
function play(story,opts){
  opts=Object.assign({mode:'new',resume:true,container:document.body},opts||{});
  const mode=opts.mode==='replay'?'replay':'new';
  const store=storeFor(story.id,mode,opts.store);
  const scenes=story.scenes, SPK=story.speakers||{};
  let si=0,li=0,pi=0,pages=[''],offs=[0],resumeOff=0,typing=null,autoT=null,ended=false,busy=false;
  const backlog=[];

  // 시작 위치: opts.start > 저장된 이어 보기 > 처음
  if(opts.start){si=Math.max(0,scenes.findIndex(s=>s.id===opts.start.sceneId));li=opts.start.lineIndex||0}
  else if(opts.resume){const r=store.load();if(r&&r.sceneId){const k=scenes.findIndex(s=>s.id===r.sceneId);if(k>=0){si=k;li=Math.min(r.lineIndex||0,scenes[k].lines.length-1);resumeOff=r.charOffset||0}}}

  const el=h('div','sp-root'+(opts.theme==='game'?' sp-game':''));el.setAttribute('role','dialog');el.setAttribute('aria-label',story.title||'이야기');
  el.style.setProperty('--sp-scale',prefs.textScale);
  el.innerHTML=`
  <div class="sp-stage"><div class="sp-bg sp-bg-a"></div><div class="sp-bg sp-bg-b"></div><div class="sp-fx"></div><div class="sp-vignette"></div></div>
  <div class="sp-top">
    <div class="sp-prog" aria-label="장면 진행"></div>
    <div class="sp-btns">
      <button type="button" class="sp-b" data-a="log" aria-label="대화 기록">기록</button>
      <button type="button" class="sp-b" data-a="auto" aria-pressed="false" aria-label="자동 진행">자동</button>
      <button type="button" class="sp-b" data-a="menu" aria-label="설정">설정</button>
      <button type="button" class="sp-b sp-skip" data-a="skip">건너뛰기 ▸▸</button>
    </div>
  </div>
  <div class="sp-cap" aria-live="polite"></div>
  <div class="sp-box" aria-live="polite">
    <div class="sp-por"></div>
    <div class="sp-txt"><div class="sp-name"></div><div class="sp-line"></div></div>
    <div class="sp-nav">
      <button type="button" class="sp-b sp-prev" data-a="prev" aria-label="이전 대사">이전</button>
      <span class="sp-pg" aria-label="대사 페이지"></span><span class="sp-next" aria-hidden="true">▼</span>
    </div>
  </div>
  <div class="sp-panel sp-logp" hidden><div class="sp-ph"><b>대화 기록</b><button type="button" class="sp-b" data-a="close">닫기</button></div><div class="sp-logl"></div></div>
  <div class="sp-panel sp-menup" hidden><div class="sp-ph"><b>설정</b><button type="button" class="sp-b" data-a="close">닫기</button></div>
    <div class="sp-row"><span>글자 크기</span><span class="sp-seg" data-k="textScale"><button type="button" data-v="0.9">작게</button><button type="button" data-v="1">보통</button><button type="button" data-v="1.15">크게</button><button type="button" data-v="1.3">아주 크게</button></span></div>
    <div class="sp-row"><span>글자 속도</span><span class="sp-seg" data-k="speed"><button type="button" data-v="slow">느리게</button><button type="button" data-v="normal">보통</button><button type="button" data-v="fast">빠르게</button><button type="button" data-v="instant">바로</button></span></div>
    <div class="sp-row"><span>배경 음악</span><input type="range" min="0" max="1" step="0.1" data-k="bgm"></div>
    <div class="sp-row"><span>효과음</span><input type="range" min="0" max="1" step="0.1" data-k="sfx"></div>
  </div>
  <div class="sp-confirm" hidden><div class="sp-cbox"><p></p><div><button type="button" class="sp-b" data-a="no">계속 보기</button><button type="button" class="sp-b sp-pri" data-a="yes"></button></div></div></div>`;
  (opts.container||document.body).appendChild(el);
  try{HOOKS.onOpen&&HOOKS.onOpen(story,mode)}catch(e){}
  const $=s=>el.querySelector(s);
  const bgA=$('.sp-bg-a'),bgB=$('.sp-bg-b'),fx=$('.sp-fx'),cap=$('.sp-cap'),box=$('.sp-box'),nameEl=$('.sp-name'),lineEl=$('.sp-line'),por=$('.sp-por'),prog=$('.sp-prog'),stage=$('.sp-stage');
  let front=bgA,curImg=null;

  // 진행 표시: 장면 점 + 현재 장면 제목
  prog.innerHTML=`<span class="sp-dots">${scenes.map((s,i)=>`<i data-i="${i}"></i>`).join('')}</span><span class="sp-ptxt"></span>`;
  const updProg=()=>{prog.querySelectorAll('i').forEach((d,i)=>{d.className=i<si?'done':i===si?'now':''});prog.querySelector('.sp-ptxt').textContent=`${si+1}/${scenes.length} ${scenes[si].title||''}`};

  function setImage(src,trans){
    if(src===curImg)return;curImg=src;
    const back=front===bgA?bgB:bgA;
    back.style.setProperty('--sp-img',src?`url("${src}")`:'none');
    { // 세로 화면 전용 그림(선택): imagePortrait 는 image 와 같은 폴더의 파일 이름
      const ip=scenes[si]&&scenes[si].imagePortrait;
      if(ip&&src)back.style.setProperty('--sp-imgp',`url("${src.replace(/[^/]+$/,ip.replace(/^.*\//,''))}")`);else back.style.removeProperty('--sp-imgp');}
    const px=String(scenes[si]&&scenes[si].focusX!=null?scenes[si].focusX:.5);back.style.setProperty('--sp-px',px);stage.style.setProperty('--sp-px',px); // 세로 화면에서 그림을 자를 때 가운데로 둘 가로 위치(0~1)
    const t=RM()?'cut':(trans||'fade');
    back.classList.remove('sp-on');void back.offsetWidth;back.dataset.t=t;back.classList.add('sp-on');front.classList.remove('sp-on');front=back;
  }
  /* 로고 겹치기(선택): 장면 logo:true 면 게임 타이틀 로고(DR_UI.logo, 없으면 글자 로고)를 그림 위에 띄움. 그림에 굽지 않음. */
  function setLogo(on){
    let lg=stage.querySelector('.sp-logo');
    if(!on){if(lg)lg.remove();return}
    if(lg)return;lg=h('div','sp-logo');
    const UIg=root.DR_UI;let svg='';try{svg=UIg&&UIg.logo?UIg.logo():''}catch(e){svg=''}
    lg.innerHTML=svg||'<span class="sp-logo-txt">Brain Park</span>';lg.setAttribute('aria-label','Brain Park');
    stage.appendChild(lg);
  }
  function applyFx(f){
    if(!f)return;
    if(f.glow!==undefined){fx.innerHTML='';(Array.isArray(f.glow)?f.glow:f.glow?[f.glow]:[]).forEach(g=>{const d=h('div','sp-glow');d.style.left=(g.x*100)+'%';d.style.top=(g.y*100)+'%';d.style.setProperty('--r',(g.r||0.2)*100+'vmin');d.style.setProperty('--c',g.color||'rgba(190,230,255,.85)');d.style.setProperty('--i',g.i==null?1:g.i);if(g.pulse&&!RM())d.classList.add('sp-pulse');if(g.flow)d.classList.add('sp-flow');fx.appendChild(d)})}
    if(f.flash&&!RM()){const d=h('div','sp-flash');stage.appendChild(d);setTimeout(()=>d.remove(),900)}
    if(f.shake&&!RM()){stage.classList.remove('sp-shake');void stage.offsetWidth;stage.classList.add('sp-shake')} // 한 번만
    if(f.sfx)Sound.sfx(f.sfx);
    if(f.bgm!==undefined)f.bgm?Sound.playBgm(f.bgm):Sound.stopBgm();
    if(f.tint!==undefined)stage.style.setProperty('--sp-tint',f.tint||'transparent');
  }
  function save(){if(!ended)store.save({sceneId:scenes[si].id,lineIndex:li,charOffset:offs[pi]||0,t:Date.now(),v:VER})}
  /* 긴 대사 페이지 나누기: 대화창 높이에 맞춰 띄어쓰기 단위로 나눔. 글자를 지우지 않음. */
  function paginate(text){
    const cs=getComputedStyle(lineEl);const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.6;
    const maxL=parseInt(getComputedStyle(el).getPropertyValue('--sp-maxlines'))||3;const maxH=lh*maxL+2;
    const m=document.createElement('div');m.className='sp-line sp-measure';m.style.width=lineEl.clientWidth+'px';lineEl.parentNode.appendChild(m);
    const fits=s=>{m.textContent=s;return m.scrollHeight<=maxH};
    const P=[],O=[];let start=0;
    if(fits(text)){m.remove();return {pages:[text],offs:[0]}}
    const words=text.split(/(\s+)/);let cur='',curStart=0,pos=0;
    for(const w of words){const t=cur+w;if(cur&&!/^\s+$/.test(w)&&!fits(t)){P.push(cur.trimEnd());O.push(curStart);cur=w.replace(/^\s+/,'');curStart=pos}else cur=t;pos+=w.length}
    if(cur.trim()){P.push(cur.trim());O.push(curStart)}
    // 마지막 쪽이 너무 짧으면(한두 단어만 남는 경우) 앞쪽 끝 단어를 넘겨 두 쪽 길이를 고르게 함
    for(let g=0;g<40&&P.length>1;g++){const n=P.length,ps=O[n-2],ls=O[n-1];const last=P[n-1],prev=P[n-2];
      if(last.length>=prev.length*0.5)break;
      const region=text.slice(ps,ls).replace(/\s+$/,'');const k=region.search(/\s\S*$/);if(k<=0)break;
      let s=ps+k;while(/\s/.test(text[s]))s++;const nl=text.slice(s,(O[n]||text.length)).trim(),np=text.slice(ps,s).trimEnd();
      if(!fits(nl)||nl.length>np.length+8)break;P[n-1]=nl;P[n-2]=np;O[n-1]=s}
    m.remove();return {pages:P,offs:O};
  }
  function layoutLine(keepOff){const t=scenes[si].lines[li].text;
    if(keepOff>0&&keepOff<t.length){ // 보던 글자에서 정확히 새 페이지가 시작되도록 앞·뒤를 따로 나눔(화면 회전·이어 보기)
      const A=paginate(t.slice(0,keepOff)),B=paginate(t.slice(keepOff));
      pages=A.pages.concat(B.pages);offs=A.offs.concat(B.offs.map(o=>o+keepOff));pi=A.pages.length;return}
    const r=paginate(t);pages=r.pages;offs=r.offs;pi=keepOff>=t.length?pages.length-1:0}
  function showPage(instant){
    $('.sp-pg').textContent=pages.length>1?`${pi+1}/${pages.length}`:'';
    save();type(pages[pi],instant);
  }

  function show(dir){
    clearTimeout(autoT);
    const sc=scenes[si],ln=sc.lines[li];
    if(li===0||dir==='jump'){setImage(sc.image,sc.enter);setLogo(sc.logo);cap.textContent=sc.caption||'';cap.classList.toggle('sp-on',!!sc.caption);applyFx(Object.assign({glow:null,tint:null},sc.fx||{}));if(sc.bgm!==undefined)sc.bgm?Sound.playBgm(sc.bgm):Sound.stopBgm()}
    { // 세로 화면 초점: 대사마다 focusX가 있으면 그쪽으로 천천히 이동, 없으면 그 장면에서 마지막으로 정한 값(없으면 장면 값)
      let px=sc.focusX!=null?sc.focusX:.5;for(let k=0;k<=li;k++){if(sc.lines[k].focusX!=null)px=sc.lines[k].focusX}
      stage.style.setProperty('--sp-px',String(px));front.style.setProperty('--sp-px',String(px));}
    if(dir!=='back')applyFx(ln.fx);
    const sp=SPK[ln.who]||{n:ln.who===undefined?'':ln.who};
    const isN=!sp.n||ln.who==='N';
    box.classList.toggle('sp-narr',isN);
    nameEl.textContent=isN?'':sp.n;nameEl.className='sp-name '+(sp.c||'');
    const pimg=ln.portrait||sp.portrait;
    por.style.backgroundImage=pimg&&!isN?`url("${pimg}")`:'none';box.classList.toggle('sp-hasp',!!(pimg&&!isN));
    $('.sp-prev').disabled=si===0&&li===0;
    updProg();save();
    if(dir!=='back'&&!backlog.some(b=>b.si===si&&b.li===li))backlog.push({si,li,who:isN?'':sp.n,text:ln.text});
    layoutLine(dir==='back'?1e9:(dir==='jump'?resumeOff:0));resumeOff=0;showPage(dir==='back');
  }
  function type(text,instant){
    clearInterval(typing);typing=null;box.classList.remove('sp-done');
    const cps=CPS[prefs.speed]||30;
    if(instant||cps>1e6||RM()&&prefs.speed!=='slow'&&false){lineEl.textContent=text;done();return}
    let i=0;lineEl.innerHTML='';const full=esc(text);
    lineEl.innerHTML=`<span class="sp-vis"></span><span class="sp-hid">${full}</span>`; // 자리 미리 확보 → 줄바꿈 흔들림 없음
    const vis=lineEl.firstChild,hid=lineEl.lastChild;
    typing=setInterval(()=>{i+=1;vis.textContent=text.slice(0,i);hid.textContent=text.slice(i);if(i>=text.length)finish()},1000/cps);
  }
  function finish(){clearInterval(typing);typing=null;lineEl.textContent=pages[pi];done()}
  function done(){box.classList.add('sp-done');if(prefs.auto){const n=(pages[pi]||'').length;autoT=setTimeout(next,1400+n*70)}}

  function next(){
    if(ended)return;
    if(typing){finish();return} // 글자 출력 중 탭 = 현재 줄 완성
    if(pi<pages.length-1){pi++;showPage();return} // 같은 대사의 다음 페이지
    const sc=scenes[si];
    if(li<sc.lines.length-1){li++;show()}
    else if(si<scenes.length-1){si++;li=0;show()}
    else end('complete');
  }
  function prev(){
    clearInterval(typing);typing=null;
    if(pi>0){pi--;showPage(true);return}
    if(li>0){li--;show('back')}else if(si>0){si--;li=scenes[si].lines.length-1;curImg=null;show('back');const sc=scenes[si];setImage(sc.image,'fade');setLogo(sc.logo);applyFx(Object.assign({glow:null,tint:null},sc.fx||{}));for(let k=0;k<=li;k++){const f=sc.lines[k].fx;if(f)applyFx(Object.assign({},f,{shake:0,flash:0,sfx:0}))}}
  }
  function confirm(msg,yes,cb){const c=$('.sp-confirm');c.querySelector('p').textContent=msg;c.querySelector('[data-a=yes]').textContent=yes;c.hidden=false;c._cb=cb;c.querySelector('[data-a=no]').focus()}
  function end(reason){
    if(ended)return;ended=true;clearInterval(typing);clearTimeout(autoT);Sound.stopBgm();
    if(mode==='new'&&reason==='complete')store.clear(); // 정상 완료 → 이어 보기 지움
    if(mode==='new'&&reason==='skip')store.clear();
    if(mode==='replay')store.clear();
    el.classList.add('sp-out');
    setTimeout(()=>{el.remove();unbind();LIVE.n--;try{HOOKS.onClose&&HOOKS.onClose(story,mode,reason)}catch(e){}
      // 새 게임: 다음 단계(예: 직업 선택)로. 다시 보기: 부른 화면으로 돌아가며 진행·보상 호출 없음.
      if(mode==='new'){opts.onComplete&&opts.onComplete({reason,storyId:story.id})}
      else{opts.onExit&&opts.onExit({reason,storyId:story.id})}
    },RM()?0:500);
  }
  // 중간 종료(창 닫기 등)는 save()로 위치가 남아 있음 → 다음 실행 시 이어 보기

  // 입력: 대사 영역/화면 탭은 넘김, 버튼·패널은 넘김으로 처리하지 않음
  let lastTap=0;
  el.addEventListener('click',e=>{
    Sound.unlock();
    const b=e.target.closest('button,input,.sp-panel,.sp-confirm,.sp-top');
    const a=e.target.closest('[data-a]');
    if(a){e.stopPropagation();act(a.dataset.a,a);return}
    if(b){e.stopPropagation();return}
    const now=Date.now();if(now-lastTap<120)return;lastTap=now; // 연타 방지
    next();
  });
  el.querySelectorAll('.sp-seg').forEach(seg=>{const k=seg.dataset.k;const mark=()=>seg.querySelectorAll('button').forEach(b=>b.classList.toggle('sp-sel',String(prefs[k])===b.dataset.v));mark();seg.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();prefs[k]=k==='textScale'?+b.dataset.v:b.dataset.v;savePrefs();mark();el.style.setProperty('--sp-scale',prefs.textScale)})});
  el.querySelectorAll('input[type=range]').forEach(r=>{r.value=prefs[r.dataset.k];r.addEventListener('input',()=>{prefs[r.dataset.k]=+r.value;savePrefs();if(r.dataset.k==='bgm')Sound.setBgmVol(prefs.bgm)})});
  function act(a,btn){
    if(a==='prev')prev();
    else if(a==='auto'){prefs.auto=!prefs.auto;savePrefs();btn.setAttribute('aria-pressed',prefs.auto);if(prefs.auto&&!typing)done();else clearTimeout(autoT)}
    else if(a==='log'){const L=$('.sp-logl');L.innerHTML=backlog.map(b=>`<div class="sp-lr"><b>${esc(b.who||'')}</b><span>${esc(b.text)}</span></div>`).join('');$('.sp-logp').hidden=false;L.scrollTop=L.scrollHeight;clearTimeout(autoT)}
    else if(a==='menu'){$('.sp-menup').hidden=false;clearTimeout(autoT)}
    else if(a==='close'){btn.closest('.sp-panel').hidden=true;if(prefs.auto&&!typing)done()}
    else if(a==='skip')confirm(mode==='replay'?'다시 보기를 끝내고 돌아갈까요?':(opts.skipText||'이야기를 건너뛰고 다음으로 갈까요?'),mode==='replay'?'돌아가기':'건너뛰기',()=>end('skip'));
    else if(a==='yes'){const c=$('.sp-confirm');c.hidden=true;c._cb&&c._cb()}
    else if(a==='no'){$('.sp-confirm').hidden=true}
  }
  function onKey(e){
    e.stopPropagation(); // 재생 중에는 게임 화면의 키 입력이 동작하지 않게
    if(!$('.sp-confirm').hidden){if(e.key==='Escape')act('no');return}
    if(!$('.sp-logp').hidden||!$('.sp-menup').hidden){if(e.key==='Escape')el.querySelectorAll('.sp-panel').forEach(p=>p.hidden=true);return}
    if(e.key===' '||e.key==='Enter'||e.key==='ArrowRight'){e.preventDefault();Sound.unlock();next()}
    else if(e.key==='ArrowLeft'||e.key==='Backspace'){e.preventDefault();prev()}
    else if(e.key==='Escape')act('skip');
  }
  document.addEventListener('keydown',onKey,true);
  let rzT=null;const onResize=()=>{clearTimeout(rzT);rzT=setTimeout(()=>{if(ended)return;const off=offs[pi]||0;const wasTyping=!!typing;clearInterval(typing);typing=null;layoutLine(off);$('.sp-pg').textContent=pages.length>1?`${pi+1}/${pages.length}`:'';lineEl.textContent=pages[pi];done();save()},120)};
  const onHide=()=>save();
  root.addEventListener('resize',onResize);root.addEventListener('orientationchange',onResize);root.addEventListener('pagehide',onHide);
  const unbind=()=>{document.removeEventListener('keydown',onKey,true);root.removeEventListener('resize',onResize);root.removeEventListener('orientationchange',onResize);root.removeEventListener('pagehide',onHide);clearTimeout(rzT)};
  LIVE.n++;
  $('[data-a=auto]').setAttribute('aria-pressed',prefs.auto);
  // 첫 장면: 지나온 장면 위치에서 시작하면 그 장면까지 효과 누적 적용
  show('jump');
  if(li>0){const sc=scenes[si];for(let k=0;k<li;k++){const f=sc.lines[k].fx;if(f)applyFx(Object.assign({},f,{shake:0,flash:0,sfx:0}))}}
  return {el,next,prev,skip:()=>end('skip'),get pos(){return{sceneId:scenes[si].id,lineIndex:li}},destroy:()=>{if(ended)return;ended=true;clearInterval(typing);clearTimeout(autoT);el.remove();Sound.stopBgm();unbind();LIVE.n--;try{HOOKS.onClose&&HOOKS.onClose(story,mode,'destroy')}catch(e){}}};
}
function hasResume(storyId){const r=LS.get(KEY_PREFIX+storyId+'.progress');return r&&r.sceneId?r:null}
const LIVE={n:0};
function isOpen(){return !!document.querySelector('.sp-root')}
root.StoryPlayer={VER,play,hasResume,isOpen,Sound,prefs,hooks:HOOKS,live:()=>LIVE.n};
})(window);
