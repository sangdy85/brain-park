/* Brain-Park v3 게임 ↔ 공통 스토리 재생기 연결 (기존 파일은 고치지 않고 이 파일 한 개 + <script> 한 줄로 연결)
   - 새 게임 '게임 시작'(캐릭터 없음) → 프롤로그(현재 시험판: 세트 A SC04~09) → 기존 직업 선택(select)
   - 시작 화면에 '스토리 다시 보기' → 다시 보기 모드(진행·보상·저장 변경 없음) → 시작 화면으로 복귀
   - 중간 종료 후 다시 '게임 시작' → 저장된 {sceneId,lineIndex}에서 이어 보기
   - 게임 배경음은 재생 중 멈췄다가 끝나면 원래 곡으로 복귀, 게임의 음소거·음량 설정을 따름
   이 파일은 proto/index.html 에서 v3-screens.js 뒤, story-player.js·이야기 데이터 뒤에 넣는다. */
(function(g){
// v3-3: ?story=all 전체 20장면(임시 그림) 추가
'use strict';
const SP=g.StoryPlayer;const SCR=g.SCREENS||(g.DR&&g.DR.SCREENS);if(!SP||!SCR||!SCR.title)return;
const Q=new URLSearchParams(location.search);
// 개발용 진입 경로: 주소에 ?story=1 이 있을 때만 켜짐(또는 localStorage bp.story.dev=1). 그 밖에는 기존 게임 흐름을 전혀 바꾸지 않음.
let DEV=Q.get('story')==='1'||Q.get('story')==='all';try{if(Q.get('story')!=='0'&&localStorage.getItem('bp.story.dev')==='1')DEV=true}catch(e){}
if(!DEV)return;
const FULL=(g.BP_STORIES||{})['prologue-main'];if(!FULL)return;
// 시험판 범위: ?story=1 → 세트 A(SC04~09). ?story=all → 20장면 전체(그림 없는 장면은 '임시' 판으로 표시, 출시 자산 아님).
const ALL=Q.get('story')==='all';
const RANGE=ALL?/^SC\d\d$/:/^SC0[4-9]$/;
// 임시 그림: 장면 번호·제목만 적힌 어두운 판(SVG). 그림 자리 확인과 대사·전환·소리·저장 시험용.
const PH=s=>{const e=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><defs><radialGradient id="g" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="#2a3352"/><stop offset="1" stop-color="#0a0d18"/></radialGradient></defs><rect width="1600" height="900" fill="url(#g)"/><rect x="40" y="40" width="1520" height="820" fill="none" stroke="#8a6a32" stroke-width="4" stroke-dasharray="18 14"/><text x="800" y="500" font-family="sans-serif" font-size="96" fill="#d9b46a" text-anchor="middle">${e(s.id)}</text><text x="800" y="590" font-family="sans-serif" font-size="64" fill="#f1e6cf" text-anchor="middle">${e(s.title||'')}</text><text x="800" y="670" font-family="sans-serif" font-size="40" fill="#9aa3b8" text-anchor="middle">임시 그림 · 출시 자산 아님</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)};
const IMG_BASE=(()=>{try{return new URL('../../../game/lab/art/story/',document.currentScript.src).href}catch(e){return '../game/lab/art/story/'}})();
const STORY=Object.assign({},FULL,{id:ALL?'prologue-main.full':'prologue-main.setA',title:FULL.title||'빼앗긴 세계, 새로운 희망',scenes:FULL.scenes.filter(s=>RANGE.test(s.id)).map(s=>Object.assign({},s,{image:s.image?IMG_BASE+s.image.replace(/^img\//,''):PH(s),placeholder:!s.image}))});
const go=(n,a)=>(g.go||(g.DR&&g.DR.go))(n,a);
const S0=()=>g.__gfxSound;
// 소리: 게임 설정 따르기 + 게임 배경음 잠시 멈춤
let wantBgm=null;
SP.hooks.canPlay=kind=>{const s=S0();if(!s)return true;const st=s.settings();if(st.mute||!(st.master>0))return false;if(kind==='sfx'&&!(st.sfx>0))return false;return true};
SP.hooks.onOpen=()=>{const s=S0();if(!s)return;try{s.unlock&&s.unlock();wantBgm=s.bgm.want;s.bgm.stop(true)}catch(e){}};
SP.hooks.onClose=()=>{const s=S0();if(!s)return;try{if(wantBgm&&s.settings().bgmOn)s.bgm.start(wantBgm)}catch(e){}};
const hasChar=()=>!!(g.V3&&g.V3.hasChar&&g.V3.hasChar());
/* ---- 프롤로그 → CH01 연결 (2026-12-17) ----
   프롤로그 끝(공식 로고 SC20) → 기존 직업 선택 → 기존 캐릭터 만들기·저장 → [새벽골 도착 → 습격당한 마을 → 주민의 도움 요청] → 기존 CH01 '잿더미 속의 만남' 탐험.
   - 연결 장면 3개는 이미 있는 게임 그림(새벽골 지역 조감도·새벽골 거리·촌장)만 씀. 대사는 연결용 임시 문구(사용자 검토 전).
   - '새 게임에서 프롤로그를 본 직후 처음 만든 캐릭터'일 때만 한 번 재생. 기존 캐릭터 이어하기·다시 보기·회원 기능에서는 실행되지 않음.
   - CH01 퀘스트·전투·보상 로직은 그대로(기존 탐험 화면으로 들어갈 뿐). 이 연결 장면은 보상·진행 저장을 바꾸지 않음. */
const ACCT=()=>{try{return (g.V3&&g.V3.ACCT)||'local'}catch(e){return 'local'}};
const KEY_DONE=()=>'bp.story.prologue.done.'+ACCT(), KEY_ARR='bp.story.arrive';
const ss={get:k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v)}catch(e){}}};
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const ART=(()=>{try{return new URL('../../../game/lab/art/',document.currentScript.src).href}catch(e){return '../game/lab/art/'}})();
const ARRIVE={id:'prologue-arrive',version:'임시-1',title:'새벽골 도착',
 speakers:{N:{n:'내레이션',c:'nar'},EL:{n:'촌장',c:'min',portrait:ART+'v31/npc.elder.webp'}},
 scenes:[
  {id:'AR1',title:'새벽골 도착',image:ART+'v33/region/r0.webp',focusX:.42,lines:[{who:'N',text:'긴 여행 끝에, 아르테온 왕국 동쪽의 작은 마을 새벽골이 보이기 시작했습니다.'}]},
  {id:'AR2',title:'습격당한 마을',image:ART+'v31/bg.ep.r0.webp',focusX:.5,fx:{tint:'rgba(40,20,10,.18)'},lines:[{who:'N',text:'하지만 마을은 조용했습니다. 무너진 지붕과 꺼져 가는 연기만 남아 있었습니다.'}]},
  {id:'AR3',title:'주민의 도움 요청',image:ART+'v31/bg.ep.r0.webp',focusX:.5,lines:[{who:'EL',text:'거기 누구시오? …혹시 지나가던 모험가님이시오?'},{who:'EL',text:'몬스터들이 마을을 덮쳤소. 아직 무너진 집에 사람들이 남아 있다오. 부디 도와주시오!'}]}
 ]};
g.BP_STORY_ARRIVE=ARRIVE;
const W1=SCR.world&&SCR.world.enter;
if(W1)SCR.world.enter=async function(root,arg){
  await W1.call(this,root,arg);
  if(ss.get(KEY_ARR)!=='1')return; ss.set(KEY_ARR,null);
  const V3=g.V3;if(!hasChar()||!V3||!V3.chState||V3.chState(1)!=='cur')return; // 새 캐릭터(CH01 진행 전)일 때만
  SP.play(ARRIVE,{mode:'new',resume:false,theme:'game',skipText:'도착 장면을 건너뛰고 새벽골로 갈까요?',onComplete:()=>go('explore',{map:'ch',ch:1})});
};

const T1=SCR.title.enter;
SCR.title.enter=async function(root,arg){
  await T1.call(this,root,arg);
  const menu=root.querySelector('.t-menu');if(!menu)return;
  const r=SP.hasResume(STORY.id);
  if(!hasChar()){const b=menu.querySelector('[data-a="new"]');if(b&&r)b.innerHTML='게임 시작 <small>· 프롤로그 이어 보기</small>'}
  const rb=document.createElement('button');rb.className='gm-btn alt';rb.dataset.a='story-replay';rb.innerHTML='스토리 다시 보기 <small>· 프롤로그: 빼앗긴 세계, 새로운 희망</small>';
  const st=menu.querySelector('[data-a="settings"]');menu.insertBefore(rb,st||null);
  // 기존 메뉴 처리보다 먼저(capture) 받아서 '게임 시작'(캐릭터 없음)과 '다시 보기'만 가로챔
  let started=false;
  menu.addEventListener('click',e=>{
    const a=e.target.closest('[data-a]');if(!a)return;const k=a.dataset.a;
    if(k==='story-replay'){e.stopImmediatePropagation();e.preventDefault();
      SP.play(STORY,{mode:'replay',resume:false,theme:'game',onExit:()=>{}}); // 시작 화면은 그대로 남아 있으므로 닫히면 그 자리로 돌아옴
      return}
    if(k==='new'&&!hasChar()){e.stopImmediatePropagation();e.preventDefault();
      if(started||!menu.isConnected||document.querySelector('.sp-root'))return; started=true; // 한 번만 (프롤로그 끝난 뒤 엔터 연타·남은 단추로 다시 눌리는 것 막음)
      const playP=()=>SP.play(STORY,{mode:'new',resume:true,theme:'game',skipText:'프롤로그를 건너뛰고 영웅 선택으로 갈까요?',onComplete:()=>{ls.set(KEY_DONE(),'1');ss.set(KEY_ARR,'1');go('select')}});
      if(ls.get(KEY_DONE())==='1'&&!r){ // 프롤로그를 이미 끝까지 본 기록: 볼지 물어봄(사용자 결정 2026-12-17). 처음 하는 플레이어는 묻지 않고 바로 프롤로그.
        const M=g.DR&&g.DR.modal;
        (async()=>{let v='skip';
          if(M)v=await M('<div class="sp-ask" style="text-align:center;display:grid;gap:.6em"><b>프롤로그를 다시 볼까요?</b><p class="gm-sub">「빼앗긴 세계, 새로운 희망」을 이미 끝까지 보셨어요.</p><div class="acts"><button class="gm-btn alt" data-v="skip">건너뛰기</button><button class="gm-btn" data-v="watch">보기</button></div></div>',{cap:'프롤로그'});
          else v=confirm('프롤로그를 다시 볼까요?')?'watch':'skip';
          if(v==='watch')playP();else if(v==='skip'){ss.set(KEY_ARR,'1');go('select')}else started=false; // 창을 닫으면(값 없음) 시작 화면에 그대로
        })();return}
      playP()}
  },true);
};
g.BP_STORY_HOOK={STORY,ARRIVE,ver:'v3-3',dev:DEV};
})(window);
