/* 6. 한글 마법사 — 국어 및 독해 (15단계, 문제은행: learn/data/hangul.js) */
(function(){
const LEARN=window.LEARN;
let BANK=null,BYID=null;
function bank(){if(!BANK){BANK=window.LEARN_DATA.hangul.build();BYID={};Object.values(BANK).flat().forEach(q=>BYID[q.id]=q)}return BANK}
LEARN.hangulBank=()=>bank();
const NAMES=()=>window.LEARN_DATA.hangul.NAMES;
const reviewList=()=>LEARN.wrongList('ko');
LEARN.register({id:'ko',name:'한글 마법사',area:'국어',color:'#7b5cff',levels:15,units:1,pass:1,
 unitCount:L=>window.LEARN_DATA&&window.LEARN_DATA.hangul&&bank()[L].length>=10?1:0,
 levelName:L=>NAMES()[L],
 about:'한글 마법 학교에 온 걸 환영해! 글자 마법 주문을 풀면 마법 별이 반짝여요.',
 rule:'10문제 중 9~10개 ★3, 7~8개 ★2, 5~6개 ★1. 틀린 문제는 오답 노트에 모여요.',
 howto:'<p>• 문제를 듣고(🔊) 알맞은 답을 골라요.</p><p>• 틀리면 그 문제는 다시 고를 수 없고, 정답과 설명을 알려줘요.</p><p>• 틀린 문제는 <b>오답 복습</b>에서 다시 풀 수 있어요. 복습에서 맞히면 오답 노트에서 지워져요.</p>',
 review:{count:()=>reviewList().length,list:()=>reviewList().map(([id,x])=>x.label)},
 start(ctx){
  const B=bank();let qs;
  if(ctx.review){qs=reviewList().slice(0,10).map(([id])=>BYID[id]).filter(Boolean)}
  else{const pool=B[ctx.L].slice();LEARN.u.shuffle(pool);
   // 같은 유형만 몰리지 않게 섞고, 순서 문제는 최대 3개
   let ord=0;qs=pool.filter(q=>q.type!=='order'||ord++<3).slice(0,10)}
  if(!qs.length){ctx.board.innerHTML='<p class="note2">복습할 문제가 없어요!</p>';return}
  ctx.hint(null);
  // 보기 순서는 매번 새로
  qs=qs.map(q=>q.choices?Object.assign({},q,{choices:LEARN.u.shuffle(q.choices.slice())}):Object.assign({},q,{order:Object.assign({},q.order,{chips:LEARN.u.shuffle(q.order.chips.slice())})}));
  LEARN.quiz(ctx,qs,{cls:'lkoq',
   onWrong:q=>LEARN.wrongAdd('ko',q.id,`${q.tag}: ${String(q.answerText||'').slice(0,14)}`),
   onRight:q=>{if(ctx.review)LEARN.wrongDel('ko',q.id)}});
 }
});
})();
