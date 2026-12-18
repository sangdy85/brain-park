/* 5. 영어 단어 탐험 — 영어 어휘 (6~10세 문제은행, 15단계 = 나이별 3단계) */
(function(){
const LEARN=window.LEARN,{esc,shuffle}=LEARN.u;
const W=()=>window.LEARN_DATA.english.words;
let BYID=null;const byId=()=>BYID||(BYID=Object.fromEntries(W().map(w=>[w.id,w])));
const imgHtml=w=>{const a=`en.${w.id.slice(3)}`;
 const fb=!w.img?'':w.img[0]==='#'?`<span class="lsw" style="background:${w.img}"></span>`:w.img[0]==='='?`<span class="lbignum">${esc(w.img.slice(1))}</span>`:`<span class="lkpic">${w.img}</span>`;
 return LEARN.hasAsset(a)?LEARN.img(a,fb):fb};
LEARN.enImg=imgHtml;
function question(w){
 const syn=new Set(w.syn||[]);
 const pool=W().filter(x=>x.id!==w.id&&x.ko!==w.ko&&x.sentence===w.sentence&&!(x.syn||[]).some(g=>syn.has(g)));
 let same=pool.filter(x=>x.cat===w.cat&&x.age<=w.age+1);if(same.length<3)same=pool.filter(x=>x.age<=w.age+1);
 const dis=shuffle(same.slice()).slice(0,3);
 const pic=imgHtml(w);
 return {id:w.id,type:'mc',tag:w.cat,
  // 실제 그림이 아직 없는 단어(546개)는 뜻 카드로 내고 '그림 준비 중'(임시 상태)을 표시한다
  img:pic||(w.sentence?'<span class="ltemp">🖼️ 그림 준비 중</span>':`<span class="lmean"><small>${esc(w.cat)}</small>${esc(w.ko)}<span class="ltemp">🖼️ 그림 준비 중</span></span>`),temp:!pic,
  prompt:pic?'그림에 알맞은 영어 단어는?':w.sentence?`“<b>${esc(w.ko)}</b>”를 영어로 하면?`:`“${esc(w.ko)}”를 영어로 하면?`,
  ask:pic?'그림에 알맞은 영어 단어를 골라요.':`${w.ko}, 영어로 무엇일까요?`,
  choices:shuffle([w].concat(dis)).map(x=>({t:esc(x.word),v:x.id})),answer:w.id,answerText:w.word,
  enAfter:w.word,ex:w.sentence?'':w.example,exKo:w.sentence?'':`${w.word} = ${w.ko}`,expl:`뜻: ${esc(w.ko)}`}}
LEARN.enQuestion=question;
const reviewList=()=>LEARN.wrongList('en');
const AGE=L=>5+Math.ceil(L/3);
LEARN.register({id:'en',name:'영어 단어 탐험',area:'영어',color:'#ff4f8b',levels:15,units:1,pass:1,
 unitCount:L=>W().filter(w=>w.level===L).length>=10?1:0,
 levelName:L=>`${AGE(L)}세 ${(L-1)%3+1}`,
 about:'영어 단어 나라를 탐험해요! 그림을 보고 알맞은 영어 단어를 골라 봐.',
 rule:'한 번에 10문제. 맞히면 문제 별 1개! 틀리면 “땡” 하고 그 문제 별은 없어요.',
 howto:'<p>• 그림(또는 뜻)을 보고 알맞은 영어 단어를 골라요.</p><p>• 맞히면 별 1개! 틀리면 그 문제는 다시 고를 수 없어요. 정답 단어와 발음을 들려준 뒤 다음 문제로 가요.</p><p>• 🔊 버튼으로 발음을 다시 들을 수 있어요.</p><p>• 틀린 단어는 자동으로 모여서 <b>오답 복습</b>에서 다시 연습해요.</p><p>• 단계 별: 10문제 중 9~10개 ★3, 7~8개 ★2, 5~6개 ★1</p>',
 review:{count:()=>reviewList().length,list:()=>reviewList().map(([id,x])=>x.label)},
 start(ctx){
  let ws;
  if(ctx.review)ws=reviewList().slice(0,10).map(([id])=>byId()[id]).filter(Boolean);
  else{const pool=W().filter(w=>w.level===ctx.L);
   // 아직 덜 본 단어를 먼저
   const seen=LEARN.st().enSeen=LEARN.st().enSeen||{};ws=shuffle(pool.slice()).sort((a,b)=>(seen[a.id]||0)-(seen[b.id]||0)).slice(0,10);ws.forEach(w=>seen[w.id]=(seen[w.id]||0)+1)}
  if(!ws.length){ctx.board.innerHTML='<p class="note2">복습할 단어가 없어요!</p>';return}
  ctx.hint(null);
  LEARN.quiz(ctx,ws.map(question),{cls:'lenq',
   onWrong:q=>LEARN.wrongAdd('en',q.id,q.answerText),
   onRight:q=>{if(ctx.review)LEARN.wrongDel('en',q.id)},
   detail:(c,n)=>`${n}문제 중 <b>${c}개</b> 정답! 문제 별 ★ ${c}개를 모았어요.<br>(단계 별: 9~10개 ★3 · 7~8개 ★2 · 5~6개 ★1)`});
 }
});
})();
