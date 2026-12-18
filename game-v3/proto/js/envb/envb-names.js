/* B-env-02 보이는 명칭만 단계별로 (사용자 확정 2026-12-16)
   - 메뉴: 재건 전 ~ Lv.4 '내 마을', Lv.5~ '내 왕궁'
   - 가운데 건물: 파손된 마을회관 / 마을회관 / 확장된 마을회관 / 중앙 회관 / 영주관 / 왕궁 (envb-kingdom.js N.center)
   - 플레이어 거점을 가리키는 '왕국' → Lv.4 까지 '마을'
   - 내부 ID·저장 자료·기능 로직·원본 문구 자료(kd2-data·ep1-v2 등)는 그대로. 화면에 그려진 글자(텍스트·title·aria-label·alt)만 바꾼다.
   - 다른 나라 이름(아르테온 왕국·여러 왕국·발덴 왕국 …)과 아르테온 쪽 문맥(왕궁 서고·근위 기사 …)은 바꾸지 않는다.
   - ?envB=0 이면 꺼짐. */
(function(g){
'use strict';
const ENVB=g.ENVB;if(!ENVB||!ENVB.on)return;
const K=()=>ENVB.kingdom;
/* 다른 나라·문맥 (앞말/뒷말) — 이 경우는 그대로 둔다 */
const NOT_BEFORE=/(아르테온|여러|모든|다른|이웃|발덴|북도릭|노달|해양|탈원|엘파온|모그레이브|카엘리스|엘도리아|벤디아|프로스트헬름|두뇌)\s*$/;
const NOT_AFTER=/^(\s*(근위|최고|검술|기사|군대|지도자|의 전사|의 서신|의 엘리트|서고|대모험)|\s*[가-힣]*왕국)/;
function rules(v){const N=K().N;const place=N.place(v),center=N.center(v),menu=N.menu(v),small=N.small(v);
 return [
  [/내 왕국/g,()=>menu],
  [/나의 왕국/g,()=>'나의 '+place],
  /* 가운데 건물 '왕궁' (아르테온 왕궁·왕궁 서고 제외) */
  [/왕궁/g,(m,s,off)=>{const L=/^\s*Lv\.?\s*(\d+)/.exec(s.slice(off+m.length));if(L)return N.center(Math.max(1,+L[1]));return s.trim()==='왕궁'?center:N.center(Math.max(1,v))}],   /* B-R13 (사용자 18:24 "왕궁도 단계에 맞추고"): '왕궁 Lv.N' 은 그 레벨의 단계 이름 (Lv.2 확장된 마을회관 … Lv.5~ 왕궁) */   /* 이름표 하나면 그 단계 이름, 문장 속이면 재건 전에도 '마을회관' */
  /* 플레이어 거점 '왕국' + 조사 (으로 → 로) */
  [/왕국(으로|이에요|에서|에게|에|을|이|의|은|는|도|과|와|만| |$)/g,(m,s,i,p)=>small?(p==='으로'?'마을로':p==='는'?'마을은':p==='와'?'마을과':'마을'+p):m]];
}
function rw(text,v){if(!text||text.indexOf('왕')<0)return text;let out=text;
 for(const [re,fn] of rules(v)){out=out.replace(re,(m,...a)=>{const off=a[a.length-2],src=a[a.length-1];const before=src.slice(0,off),after=src.slice(off+m.length);
   if(NOT_BEFORE.test(before)||NOT_AFTER.test(after)||NOT_AFTER.test(m.replace(/^왕(국|궁)/,'')+after))return m;
   if(m.startsWith('왕궁')&&/아르테온[^.!?]{0,12}$/.test(before))return m;
   return fn(m,src,off,a[0])})}
 return out}
/* 하단 메뉴 등 정확히 '왕국' 한 단어 → 메뉴 이름 */
const exact=(t,v)=>t.trim()==='왕국'?t.replace('왕국',K().N.menu(v)):null;
/* 원본 자료 문장 속 옛 챕터 번호 → 화면 번호 (사용자 11:13 "지도 밖 번호도 새 번호로"). 자료 파일(kd2-data·exam·ep1-events)은 그대로,
   화면에 그려진 글자에서 이 문장들만 한 번 바꿈(같은 글자 두 번 바꾸지 않게 노드마다 기억). 이벤트면 "이벤트" */
const CHP=['CH04 완료','CH07 독립권 획득','CH09 완료','CH17 연합군 합류','CH25 완료 (EP1 최종)','CH04 이후','CH08 이후','CH16 이후','CH18 이후','CH3 루미 구출','CH4 마을 신호','CH6 숲의 세 불빛','CH9 카엘과의 경쟁','CH17 다시 만난 카엘','CH21 동맹의 징표','CH24 두 갈래','CH25 결전 직전'];
const chT=n=>(ENVB.MAPS&&ENVB.MAPS.chTag)?ENVB.MAPS.chTag(n):'CH'+n;
const CHRE=new RegExp(CHP.map(x=>x.replace(/[()]/g,'\\$&')).join('|'),'g');
const chDone=new WeakMap();
function chFix(t){if(!t||t.indexOf('CH')<0)return t;if(t.trim()==='CH22')return t.replace('CH22',chT(22));return t.replace(CHRE,m=>m.replace(/^CH0?(\d+)/,(x,n)=>chT(+n)))}
let v=1;const ATTR=['title','aria-label','alt','placeholder'];
function fixText(n){const pe=n.parentElement;if(pe&&pe.closest('.envb-stage'))return;if(n.nodeValue&&n.nodeValue.indexOf('CH')>=0&&chDone.get(n)!==n.nodeValue){const c=chFix(n.nodeValue);chDone.set(n,c);if(c!==n.nodeValue)n.nodeValue=c}const t=n.nodeValue;if(!t||t.indexOf('왕')<0)return;const e=exact(t,v);const r=e!=null?e:rw(t,v);if(r!==t)n.nodeValue=r}
function fixEl(el){for(const a of ATTR){const t=el.getAttribute&&el.getAttribute(a);if(t&&t.indexOf('왕')>=0){const e=exact(t,v);const r=e!=null?e:rw(t,v);if(r!==t)el.setAttribute(a,r)}}}
function walk(root){if(root.nodeType===3){fixText(root);return}if(root.nodeType!==1)return;if(root.closest&&root.closest('script,style,.kb-dev,.envb-stage'))return;fixEl(root);
 const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n;while((n=tw.nextNode())){if(n.nodeType===3)fixText(n);else{if(n.tagName==='SCRIPT'||n.tagName==='STYLE')continue;fixEl(n)}}}
/* 마을 화면: 가운데 건물 표시·정보 창 성장 단계 (envb-kingdom.js) */
const kui=()=>{try{K().ui&&K().ui()}catch(e){}};
/* 재건 전에는 Lv 대신 '재건 전' (왕궁 표시 HUD 가 다시 써도 바로 고침) */
function fixBadge(){const b=document.querySelector('.kb-pal .v-pl');if(!b)return;const k=K();const lv=k.dataLv();const vv=k.visLv(lv);const lt=vv===0?'재건 전':'Lv.'+lv;if(b.textContent!==lt)b.textContent=lt}
let busy=false;
const mo=new MutationObserver(ms=>{if(busy)return;busy=true;try{v=K()?K().curV():1;
 for(const m of ms){if(m.type==='characterData')fixText(m.target);else if(m.type==='attributes')fixEl(m.target);else m.addedNodes.forEach(walk)}
 fixBadge();kui()}catch(e){console.error('[envB] names',e)}busy=false});
function start(){if(!K())return setTimeout(start,200);v=K().curV();walk(document.body);mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTR})}
ENVB.names={rw:(t,vv)=>rw(t,vv==null?v:vv)};
if(document.body)start();else addEventListener('DOMContentLoaded',start);
})(window);
