// Phase 27.5-7: 게임별 UI 검사 파일에 있는 '실제 입력 풀이' 함수를 그대로 다시 쓰기 위한 불러오기 도우미.
// 각 검사 파일의 앞부분(실행 본문 `(async()=>{` 앞까지: 함수 정의만 있음)을 따로 된 범위에서 실행해 풀이 함수만 꺼낸다.
// 풀이 코드를 복사하지 않으므로 원래 검사와 같은 입력 방식(마우스·키보드·터치, 출제된 문제에서 정답 좌표 읽기)을 쓴다.
const fs=require('fs'),path=require('path');
function load(file,names){const src=fs.readFileSync(path.join(__dirname,file),'utf8');const cut=src.indexOf('\n(async()=>{');if(cut<0)throw new Error('본문 시작을 못 찾음: '+file);
 const head=src.slice(0,cut);const fn=new Function('require','__dirname','process','module',head+'\n;return {'+names.join(',')+'};');
 return fn(p=>require(p.startsWith('.')?path.join(__dirname,p):p),__dirname,process,{})}
const PZ=load('rpg2-mg2-puzzles-ui.test.js',['pointer','playPattern','playBalance','playLongcat','playConnect','playUbongo','ubPlace']);
const MM=load('rpg2-mg2-memory-ui.test.js',['input','solveCards','solveInstant','solveColor']);
const PH=load('rpg2-mg2-physics-ui.test.js',['input','solveAngle']);
const LG=load('rpg2-mg2-lang-ui.test.js',['input','solveStroop','solveAnagram','solveWords','solveOdd']);
// 스택: 움직이는 블록이 아래 블록 위에 거의 맞을 때 Space (실제 키 입력). 핑퐁: 방향키를 실제로 누르고 떼서 공을 따라감
async function solveStack(p){for(let k=0;k<40;k++){if(await p.evaluate(()=>__m2.S.phase!=='play'))return;
  await p.waitForFunction(()=>{if(__m2.S.phase!=='play')return true;const s=__m2.view.state();return s.cur&&s.top&&Math.abs(s.cur.x-s.top.x)<Math.max(4,s.top.w*0.03)},null,{timeout:20000}).catch(()=>{});
  if(await p.evaluate(()=>__m2.S.phase!=='play'))return;await p.keyboard.press('Space');await p.waitForTimeout(120)}}
async function solvePong(p){let held=null;const t0=Date.now();
 while(Date.now()-t0<240000){const st=await p.evaluate(()=>{if(__m2.S.phase!=='play')return null;const s=__m2.view.state();return {bx:s.ball?s.ball.x:null,px:s.pad}}).catch(()=>null);if(!st)break;
  const want=st.bx==null||st.px==null?null:st.bx<st.px-12?'ArrowLeft':st.bx>st.px+12?'ArrowRight':null;
  if(want!==held){if(held)await p.keyboard.up(held);if(want)await p.keyboard.down(want);held=want}await p.waitForTimeout(16)}
 if(held)await p.keyboard.up(held)}
module.exports={PZ,MM,PH,LG,solveStack,solvePong};
