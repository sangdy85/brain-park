// 그림 에셋 목록 만들기: 앱이 그림을 찾는 모든 키를 실제 앱(브라우저)에서 모아서
//   assets/manifest.json (에셋 ID, 파일 이름, 경로, 크기, 투명 여부, 생성 프롬프트)
//   docs/assets/*.md (사람이 읽는 목록, 카테고리별)
// 를 만든다. 데이터(몬스터·단어·사건 등)를 바꾼 뒤 다시 실행한다. (개발용: playwright 필요)
//   node tools/gen-asset-manifest.js
const fs=require('fs'),path=require('path'),http=require('http'),{spawn}=require('child_process');
const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),PORT=8799;

const STYLE='Cute 2D cartoon game art for children aged 6 to 10. Thick rounded dark-purple outlines (#2b2140), bright friendly flat colors with soft cel shading, simple readable silhouette, gentle and not scary. No text, no letters, no numbers, no watermark, no signature.';
const ALPHA='Single subject, centered, fully visible, isolated on a fully transparent background (PNG with alpha channel), no background scenery, no cast shadow.';
const CAT={
 classes:{dir:'classes',size:[240,260],alpha:true,name:'직업 캐릭터 (RPG)'},
 monsters:{dir:'monsters',size:[320,320],alpha:true,name:'몬스터 (RPG)'},
 backgrounds:{dir:'backgrounds',size:[1920,880],alpha:false,name:'전투 배경 (RPG)'},
 items:{dir:'items',size:[128,128],alpha:true,name:'장비·물약 아이콘 (RPG)'},
 pets:{dir:'pets',size:[128,128],alpha:true,name:'펫 (RPG, 성장 단계 포함)'},
 materials:{dir:'materials',size:[128,128],alpha:true,name:'재료·강화석 (RPG, Phase 19)'},
 town:{dir:'town',size:[256,208],alpha:true,name:'마을 건물 (RPG, Phase 19)'},
 effects:{dir:'effects',size:[256,256],alpha:true,name:'전투 이펙트·공격 동작 (RPG, 선택)'},
 english:{dir:'english',size:[512,512],alpha:true,name:'영어 단어 그림'},
 memory:{dir:'memory',size:[256,256],alpha:true,name:'짝꿍 카드 그림'},
 detective:{dir:'detective',size:[256,256],alpha:true,name:'명탐정 (등장인물·증거)'},
 science:{dir:'science',size:[800,480],alpha:false,name:'과학 실험실 이야기 그림'},
 hidden:{dir:'hidden',size:[128,128],alpha:true,name:'숨은그림 (배경·물건)'},
 shapes:{dir:'shapes',size:[256,256],alpha:true,name:'도형 퍼즐'}};
const BASE_EN={ghost:'a floating round ghost with a wavy bottom edge and two little arms',skeleton:'a friendly cartoon skeleton standing on two legs, holding a bone club',golem:'a chunky blocky golem made of stone blocks with big fists',bat:'a round bat flying with wide membrane wings',
 serpent:'a coiled snake with its head raised and a forked tongue',fish:'a round fish with fins and a forked tail, floating',bird:'a round bird standing on thin legs with a beak and crest feathers',dragon:'a chubby dragon with wings, horns, a belly plate and a long tail',
 knight:'an armored knight with a closed helmet, glowing eyes, a sword and a round shield',slime:'a bouncy jelly slime blob',goblin:'a small goblin with pointy ears holding a wooden club',mushroom:'a walking mushroom creature with a big cap',
 boar:'a stout four-legged boar',wolf:'a four-legged wolf',bee:'a big round flying bee with a stinger',hobgoblin:'a big goblin with a spiked club',treant:'a tree spirit with a trunk body, branch arms and leafy crown',orc:'a sturdy orc warrior with an axe'};
const ACC_EN={horns:'curved ivory horns',crown:'a small golden crown',helmet:'a grey metal helmet',hat:'a purple witch hat with a star',gem:'a glowing blue gem on the forehead',bandage:'white bandages wrapped around the body',
 spikes:'spikes along the back',ice:'icy crystals on the head and shoulders',flame:'small dancing flames around the body',bubble:'floating bubbles around it',glow:'a soft magical glow aura',wings:'a pair of wings on the back'};
const THEME_EN={forest:'a bright sunny forest with round trees and a dirt path',boss:'a forest at sunset with a dramatic purple-orange sky for a boss fight',graveyard:'a moonlit graveyard with rounded tombstones, crosses and soft fog',
 canyon:'a rocky orange canyon with mesas under a warm sky',desert:'a golden desert with dunes and cacti under a blue sky',ice:'a frozen kingdom with ice spikes and snowy ground',volcano:'a volcano landscape with glowing lava cracks and a red sky',
 sea:'an underwater kingdom with sandy floor, seaweed, coral and light rays',sky:'floating sky islands above the clouds with green grass',demon:'a dark demon realm with sharp spires, purple sky and a red moon',dragon:'a dragon sanctuary with pink and blue crystals under a sunset sky'};
const EN_GUIDE={'동사':'Show a cute child or animal character clearly doing this action, with motion lines.','기본 동작':'Show a cute child clearly doing this action.','형용사':'Show an obvious, exaggerated example of this quality so the meaning is unmistakable.',
 '개념 형용사':'Show an obvious example of this quality, if helpful next to its opposite for contrast.','감정':'Show a child character whose face and body clearly express this emotion.','성격':'Show a child character in a small scene that shows this personality trait.',
 '추상 명사':'Depict a simple concrete scene a 7-year-old would connect with this idea.','개념':'Depict a simple concrete scene or diagram-like picture (without text) that explains the idea.','물건과 생각':'Depict the thing or a simple scene that shows the idea.',
 '상황 표현':'Depict the everyday situation this expression is used in, with characters.','짧은 문장':'Depict the situation described by the sentence, with characters.','시간':'Depict a scene that clearly shows this time (sky, clock without numbers, routine).',
 '세계와 방향':'Depict the place or direction with a simple map-like scene or arrow (no letters).','과학':'Depict the science object or phenomenon clearly and simply.','환경':'Depict the nature or environment topic clearly.','우주':'Depict the space object clearly.',
 '숫자':'Show exactly that many identical cute objects arranged neatly (do not draw digits).','색깔':'Show a paint splash and a familiar object in exactly this color.','도형':'Show the geometric shape clearly as a friendly object.'};
const enGuide=c=>EN_GUIDE[c]||'Show one clear, recognizable picture of it.';

function serve(){const p=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
 return new Promise((ok,no)=>{let n=0;const t=setInterval(()=>{http.get(`http://127.0.0.1:${PORT}/index.html`,r=>{r.resume();clearInterval(t);ok(p)}).on('error',()=>{if(++n>50){clearInterval(t);p.kill();no(new Error('server'))}})},100)})}
const kb=s=>s.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
const cp=e=>[...e].map(c=>c.codePointAt(0).toString(16)).filter(h=>h!=='fe0f').join('-');

(async()=>{const srv=await serve();const b=await chromium.launch();
try{const pg=await b.newPage();await pg.goto(`http://127.0.0.1:${PORT}/index.html#bptest`);await pg.evaluate(()=>localStorage.clear());await pg.reload();
 await pg.fill('#nm','에셋');await pg.click('.age[data-a="7"]');await pg.click('#start');
 const D=await pg.evaluate(()=>{const T=window.__bpT,L=window.LEARN_DATA;
  const items=[];T.SLOTS.forEach(([s,n])=>{for(let g=0;g<T.GRADES.length;g++){if(s==='weapon')Object.keys(T.CLASSES).forEach(c=>{const d=T.itemDef(`weapon:${c}:${g}`);items.push({key:d.key,n:d.n,slot:n,g:T.GRADES[g],cls:T.CLASSES[c].n})});else{const d=T.itemDef(`${s}:${g}`);items.push({key:d.key,n:d.n,slot:n,g:T.GRADES[g]})}}});
  const det=L.detective,chars={};det.forEach(c=>[c.client].concat(c.people).forEach(p=>{if(!chars[p.n])chars[p.n]={e:p.e,n:0};chars[p.n].n++}));
  const hidObj={};L.hidden.missions.forEach(m=>{(m.items||[]).forEach(x=>{hidObj[x.e]=(hidObj[x.e]||0)+1});if(m.show)hidObj[m.show]=(hidObj[m.show]||0)+1});
  return {classes:Object.entries(T.CLASSES).map(([k,c])=>({k,n:c.n,trait:c.trait,skills:c.skills})),
   monsters:T.MONSTERS.slice(1).map(m=>({st:m.st,n:m.n,look:m.look,base:m.base||m.look,col:m.col,acc:m.acc||[],boss:!!m.boss,desc:m.desc,region:T.REGIONS.find(g=>m.st>=g.from&&m.st<=g.to).n})),
   regions:T.REGIONS.map(g=>({n:g.n,theme:g.theme})),items,pots:Object.entries(T.POTIONS).map(([k,p])=>({k,n:p.n})),
   pets:LEARN.REWARDS.filter(r=>r.k==='펫').map(r=>({id:r.id,n:r.n,ic:r.ic})),pets19:BP_PETS.PETS.map(p=>({id:p.id,n:p.n,ic:p.ic,old:!!p.old,pers:p.pers})),
   mats:Object.entries(BP_ITEMS.MATS).map(([k,m])=>({k,n:m.n,ic:m.ic,col:m.col})),
   words:L.english.words.map(w=>({id:w.id,word:w.word,ko:w.ko,cat:w.cat,img:w.img||null,example:w.example,age:w.age})),
   mem:LEARN.memThemes.filter(t=>Array.isArray(t.items)&&!['num','abc'].includes(t.id)).map(t=>({id:t.id,n:t.n,items:t.id==='shape'?t.names:t.items})),
   chars:Object.entries(chars).map(([n,v])=>({n,e:v.e,count:v.n})).sort((a,b)=>b.count-a.count||a.n.localeCompare(b.n)),
   ev:det.flatMap(c=>c.evidence.map((e,i)=>({id:c.id,i,n:e.n,e:e.e,desc:e.desc,title:c.title,map:!!e.map}))),
   sci:L.science.map(t=>({id:t.id,t:t.t,e:t.e,goal:t.goal,story:t.story})),
   hidThemes:Object.entries(L.hidden.themes).map(([k,v])=>({k,n:v.name})),hidObj:Object.entries(hidObj).map(([e,n])=>({e,n}))}});
 const out=[];const add=(cat,id,file,o)=>{const C=CAT[cat];out.push(Object.assign({id,category:cat,file,path:`assets/${C.dir}/${file}`,size:o.size||C.size,transparent:o.alpha!=null?o.alpha:C.alpha},o.extra||{},{prompt:o.prompt}))};
 const P=(...a)=>a.filter(Boolean).join(' ');
 // RPG
 D.classes.forEach(c=>add('classes',`hero.${c.k}`,`hero-${c.k}.png`,{extra:{name:c.n,usedFor:'전투·마을·캐릭터 화면 영웅 (기본 몸 레이어. 망토·갑옷·투구·장갑·신발·무기·방패·외형·펫·이펙트는 앱이 위에 겹쳐 그림)',anchors:{headCenter:[120,92],headRadius:54,torso:[[88,144],[158,220]],frontHand:[144,196],feet:[120,260]}},prompt:P(STYLE,`Full-body SD (chibi, big head) hero character for a math RPG: a child ${({sword:'swordsman in a red tunic',mage:'mage in a blue robe and purple pointed wizard hat',tao:'Taoist sage in white and blue robes',archer:'archer in green with a hood'})[c.k]}.`,`Class: ${c.n}. ${c.trait}.`,'Facing right, standing idle pose, feet at the bottom center of the canvas. Hands empty: draw NO weapon, NO shield and NO cape, because the game draws the weapon (by equipment grade and weapon skin), shield, cape and pet as separate layers on top. Plain simple clothes and bare head (no helmet), because armor, helmet, gloves and boots are also drawn on top by the game. Layout on the 240x260 canvas: head centered at x=120, y=92 with a radius of about 54 px; torso from y=144 to y=220 and x=88 to 158; front hand open at x=144, y=196; feet touching the bottom edge at x=120.',ALPHA)}));
 D.monsters.forEach(m=>add('monsters',`mon.${m.look}`,`mon-${kb(m.look)}.png`,{extra:{name:m.n,stage:m.st,boss:m.boss,region:m.region,usedFor:'전투·모험 지도·도감·짝꿍 카드(1~10단계)'},
  prompt:P(STYLE,`Monster for stage ${m.st} (${m.region}) of a kids' math RPG, named "${m.n}": ${BASE_EN[m.base]||m.base}.`,`Main color ${m.col}.`,m.acc.length?`Accessories: ${m.acc.map(a=>ACC_EN[a]||a).join(', ')}.`:'',`Character note (Korean): ${m.desc}.`,
   m.boss?'This is the region BOSS: larger, more detailed and impressive, but still cute.':'','Facing left (toward the player), full body, feet at the bottom center, idle pose, expressive cartoon eyes.',ALPHA)}));
 const bgs=[['forest','초보자의 숲 (1~9단계)'],['boss','초보자의 숲 보스 (10단계)']].concat(D.regions.slice(1).flatMap(g=>[[g.theme,`${g.n} (일반 단계)`],[g.theme+'Boss',`${g.n} 보스 단계 (없으면 일반 배경을 씀)`]]));
 bgs.forEach(([th,label])=>{const base=th.replace(/Boss$/,'');add('backgrounds',`bg.${th}`,`bg-${kb(th)}.png`,{extra:{name:label,usedFor:'전투 배경',optional:/Boss$/.test(th)},
  prompt:P(STYLE,`Wide side-view battle background (1920x880): ${THEME_EN[base]}.`,/Boss$/.test(th)||th==='boss'?'Darker, dramatic mood for a boss battle.':'','Flat open ground across the lower 20% of the image (horizon line near 84% of the height) where the hero stands on the left and the monster on the right; keep the middle area uncluttered. No characters, no UI.')})});
 D.items.forEach(it=>add('items',`item.${it.key.replace(/:/g,'.')}`,`item-${it.key.replace(/:/g,'-')}.png`,{extra:{name:it.n,grade:it.g,slot:it.slot,usedFor:'상점·인벤토리 아이콘'},
  prompt:P(STYLE,`Game item icon: "${it.n}" (${it.slot}${it.cls?`, for the ${it.cls} class`:''}), grade ${it.g}.`,`Grade color hint: ${({일반:'plain grey',고급:'green trim',희귀:'blue trim',영웅:'purple glow',전설:'orange-gold glow',신화:'rainbow-red legendary glow'})[it.g]}.`,'Slightly tilted 3/4 view, fills about 80% of the canvas.',ALPHA)}));
 D.pots.forEach(p=>add('items',`item.pot.${p.k}`,`item-pot-${p.k}.png`,{extra:{name:p.n,usedFor:'상점·인벤토리·전투 물약 아이콘'},prompt:P(STYLE,`Potion bottle icon: "${p.n}". Round glass bottle with a cork, colored liquid, small sparkle.`,ALPHA)}));
 D.pets.forEach(p=>add('pets',`pet.${p.id}`,`pet-${p.id}.png`,{extra:{name:p.n,usedFor:'영웅 옆을 따라다니는 학습 보상 펫'},prompt:P(STYLE,`Tiny companion pet "${p.n}" (like the emoji ${p.ic}), baby version, floating happily, facing right.`,ALPHA)}));
/* Phase 19: 새 펫과 성장 단계(알·아기·성장기·어른), 재료·강화석, 마을 건물. 없으면 캔버스·이모지·SVG 임시 그림 */
 const STG={egg:'as a cute spotted EGG with a tiny crack (not hatched yet)',baby:'as a tiny BABY, very round and small',teen:'as a GROWING youngster, a bit bigger and braver',adult:'as a grown-up ADULT, majestic but still cute, with a soft sparkle'};
 D.pets19.forEach(p=>{if(!p.old)add('pets',`pet.${p.id}`,`pet-${p.id}.png`,{extra:{name:p.n,usedFor:'펫 기본 그림 (단계 그림이 없을 때)'},prompt:P(STYLE,`Tiny companion pet "${p.n}" (like the emoji ${p.ic}), ${p.pers}, floating happily, facing right.`,ALPHA)});
  Object.entries(STG).forEach(([k,t])=>add('pets',`pet.${p.id}.${k}`,`pet-${p.id}-${k}.png`,{extra:{name:`${p.n} (${({egg:'알',baby:'아기',teen:'성장기',adult:'어른'})[k]})`,optional:true,usedFor:'펫의 집·영웅 옆 펫 (성장 단계)'},prompt:P(STYLE,`Companion pet "${p.n}" (like the emoji ${p.ic}) ${t}, facing right.`,ALPHA)}))});
 D.mats.forEach(m=>add('materials',`mat.${m.k}`,`mat-${m.k}.png`,{extra:{name:m.n,usedFor:'재료 칩·인벤토리·대장간'},prompt:P(STYLE,`Crafting material icon: "${m.n}" (like the emoji ${m.ic}), main color ${m.col}, readable at 32 pixels.`,ALPHA)}));
 [['adv','모험 지도','an adventurer signpost with a rolled map and a red flag'],['mini','학습 왕국','a small purple castle of learning with a book and star banner'],['shop','상점','a cozy green market stall with potions and a shield on display'],['smith','대장간','a stone blacksmith forge with an anvil, hammer and warm glowing chimney'],
  ['pets','펫의 집','an orange round pet house with a paw sign and little bowl'],['guild','모험가 길드','a blue guild hall with a quest board and scroll banner'],['museum','모험 박물관','a white columned museum with a purple roof and a trophy'],['inn','여관','a pink cozy inn with a bed sign and warm windows'],
  ['inv','인벤토리','a big leather adventurer backpack with straps'],['char','캐릭터','a dressing-room tent with a mirror and costume rack'],['end','전설의 문','a mysterious glowing starry gate made of stone with swirling galaxy light']].forEach(([k,n,d])=>add('town',`bld.${k}`,`bld-${k}.png`,{extra:{name:n,usedFor:'마을 건물 버튼 (없으면 SVG 집 그림)'},prompt:P(STYLE,`Small town building icon for a kids' fantasy RPG village: ${d}. Front view, slightly isometric, fits a 256x208 frame.`,ALPHA)}));
/* 전투 이펙트(선택): 없으면 캔버스 연출을 그대로 쓴다. 가로로 긴 스프라이트 시트(정사각 프레임 여러 장)도 된다 */
 const ELX={sword:'steel blue-white sword light',mage:'elemental magic',tao:'jade and gold talisman energy',archer:'arrow impact'};
 D.classes.forEach(c=>c.skills.forEach((n,i)=>add('effects',`fx.${c.k}.${i+1}`,`fx-${c.k}-${i+1}.png`,{extra:{name:`${c.n} · ${n}`,optional:true,usedFor:'몬스터가 맞는 순간 겹쳐 그리는 효과 (십·백·천의 자리는 크게). 정사각 프레임을 가로로 이어 붙이면 애니메이션',spritesheet:'가로 스트립, 프레임 크기 256×256, 4~8프레임 권장'},
  prompt:P(STYLE,`Impact effect for the kid-friendly RPG skill "${n}" of the ${c.n} class (${ELX[c.k]}). A bright burst centered in the square, no characters, no blood, soft glowing edges.`,ALPHA)})));
 [['dragon','청룡','a friendly cute blue Eastern dragon flying right, long serpentine body'],['tiger','백호','a friendly cute white tiger with teal stripes pouncing right'],['phoenix','봉황','a friendly cute phoenix with flame-colored wings flying right']].forEach(([k,n,d])=>add('effects',`fx.tao.${k}`,`fx-tao-${k}.png`,{size:[400,280],extra:{name:`도사 영수 · ${n}`,optional:true,usedFor:'도사 청룡부·백호참·봉황부에서 날아가는 영수 (없으면 벡터 그림)'},prompt:P(STYLE,`${d}, glowing spiritual energy, no text.`,ALPHA)}));
 const MOT={sword:['atk','dash'],mage:['cast'],tao:['atk','cast'],archer:['atk']};
 D.classes.forEach(c=>MOT[c.k].forEach(a=>add('classes',`hero.${c.k}.${a}`,`hero-${c.k}-${a}.png`,{extra:{name:`${c.n} ${({atk:'공격',dash:'돌진',cast:'시전'})[a]} 동작`,optional:true,usedFor:'공격 동작 그림. 없으면 기본 몸(hero.'+c.k+') + 캔버스 팔·무기 동작',spritesheet:'240×260 프레임을 가로로 이어 붙이면 동작 진행에 맞춰 넘김'},
  prompt:P(STYLE,`Same hero as hero.${c.k} (${c.n}), ${({atk:'mid-attack pose swinging or releasing',dash:'running dash pose leaning forward',cast:'casting pose with the staff raised'})[a]}, facing right, no weapon drawn.`,ALPHA)})));
 // 영어 단어
 const SCENE=new Set(['짧은 문장','상황 표현','추상 명사','개념','시간','성격','세계와 방향']);
 D.words.forEach(w=>{const sid=w.id.slice(3);const no=!w.img,scene=SCENE.has(w.cat),sent=/\s/.test(w.word.trim());add('english',`en.${sid}`,`en-${sid}.png`,{alpha:!scene,extra:{word:w.word,ko:w.ko,cat:w.cat,age:w.age,priority:no?'high':'normal',current:no?'그림 없음 (뜻 카드로 출제)':w.img[0]==='#'?'색 견본':w.img[0]==='='?'숫자 글자':`이모지 ${w.img}`},
  prompt:P(STYLE,`Vocabulary picture card that shows the meaning of the English ${sent?'expression':'word'} "${w.word}" (Korean: ${w.ko}), category: ${w.cat}.`,enGuide(w.cat),w.example&&w.example!==w.word?`It should fit this example sentence: "${w.example}".`:'',
   w.img&&w.img[0]!=='#'&&w.img[0]!=='='?`(Currently shown as the emoji ${w.img}; make a richer illustration of the same idea.)`:'','Simple composition readable at small size.',scene?'Square picture with a soft, simple background; keep the main idea large and in the center.':ALPHA)})});
 // 짝꿍 카드
 add('memory','mem.back','mem-back.png',{alpha:false,extra:{usedFor:'카드 뒷면'},prompt:P(STYLE,'Playing-card back design for a memory game: a cute owl emblem in the center on a purple and gold patterned background, symmetrical, rounded corners.')});
 D.mem.forEach(t=>t.items.forEach((x,k)=>add('memory',`mem.${t.id}.${k}`,`mem-${t.id}-${k}.png`,{extra:{theme:t.n,card:x},prompt:P(STYLE,`Memory-game card face, theme "${t.n}": ${t.id==='shape'?`the shape "${x}" as a bold friendly shape with a face`:`the subject of the emoji ${x}`}.`,'Fills about 75% of the square.',ALPHA)})));
 // 명탐정
 D.chars.forEach((c,i)=>add('detective',`det.char.${c.n}`,`det-char-${String(i+1).padStart(3,'0')}.png`,{extra:{name:c.n,emoji:c.e,cases:c.count,usedFor:'사건 등장인물·의뢰인 얼굴'},prompt:P(STYLE,`Bust portrait of a friendly anthropomorphic character named "${c.n}" for a kids' detective game, based on the animal or person in the emoji ${c.e}.`,'Looking at the viewer, warm expression, head and shoulders.',ALPHA)}));
 D.ev.forEach(e=>add('detective',`det.ev.${e.id}.${e.i}`,`det-ev-${e.id.slice(4)}-${e.i}.png`,{extra:{name:e.n,case:e.title,priority:'low',note:e.map?'지도 증거: 게임이 지도를 따로 그리므로 아이콘만':''},prompt:P(STYLE,`Clue item icon for a kids' detective case "${e.title}": "${e.n}" — ${e.desc}`,`(Similar to the emoji ${e.e}.)`,'Show only the object or the trace, clearly.',ALPHA)}));
 // 과학
 D.sci.forEach(t=>add('science',`sci.${t.id}.story`,`sci-${t.id}.png`,{extra:{name:t.t},prompt:P(STYLE,`Storybook illustration (800x480) for the science topic "${t.t}" (${t.goal}). Scene: ${t.story}`,'A wise owl professor and a child explorer may appear. Bright, clear, educational.')}));
 // 숨은그림
 D.hidThemes.forEach(t=>add('hidden',`hid.bg.${t.k}`,`hid-bg-${t.k}.png`,{size:[1200,800],alpha:false,extra:{name:t.n,usedFor:'숨은그림 판 배경 (물건은 위에 따로 올림)'},prompt:P(STYLE,`Hidden-object game background scene: ${t.n}. Rich, detailed but calm scene with many small decorative details and soft colors, so small objects placed on top remain findable.`,'No characters in the foreground.')}));
 D.hidObj.forEach(o=>add('hidden',`hid.obj.${o.e}`,`hid-obj-${cp(o.e)}.png`,{extra:{emoji:o.e,uses:o.n},prompt:P(STYLE,`Small object icon for a hidden-object game, the same subject as the emoji ${o.e}, drawn in the game style, readable at 32 pixels.`,ALPHA)}));
 add('shapes','shp.rock','shp-rock.png',{extra:{usedFor:'도형 퍼즐 판의 막힌 칸'},prompt:P(STYLE,'A grey cartoon boulder tile that fills a square grid cell, top-down slightly angled view.',ALPHA)});
 // 검사
 const ids=new Set(),paths=new Set();out.forEach(a=>{if(ids.has(a.id))throw new Error('id 중복 '+a.id);ids.add(a.id);if(paths.has(a.path))throw new Error('경로 중복 '+a.path);paths.add(a.path);if(!/^[a-z0-9.\-]+$/.test(a.file))throw new Error('파일 이름 '+a.file)});
 const byCat={};out.forEach(a=>byCat[a.category]=(byCat[a.category]||0)+1);
 const manifest={version:1,generated:new Date().toISOString().slice(0,10),note:'지금 앱의 그림은 모두 임시 리소스(캔버스·이모지·SVG)입니다. 이 목록의 파일을 assets 폴더에 넣고 node tools/assets.js 를 실행하면 코드 수정 없이 적용됩니다.',
  style:STYLE,categories:Object.fromEntries(Object.entries(CAT).map(([k,c])=>[k,{name:c.name,folder:`assets/${c.dir}/`,size:c.size,transparent:c.alpha,count:byCat[k]||0}])),assets:out};
 fs.writeFileSync(path.join(ROOT,'assets/manifest.json'),JSON.stringify(manifest,null,1)+'\n');
 // 문서
 const dd=path.join(ROOT,'docs/assets');fs.mkdirSync(dd,{recursive:true});const cell=s=>String(s==null?'':s).replace(/\|/g,'\\|').replace(/\n/g,' ');
 Object.entries(CAT).forEach(([k,c])=>{const rows=out.filter(a=>a.category===k);
  const extraCols=k==='english'?['word','ko','cat','priority','current']:k==='monsters'?['name','stage','region','boss']:['name'];
  fs.writeFileSync(path.join(dd,`${k}.md`),`# ${c.name} (${rows.length}장)\n\n> 지금은 임시 리소스(캔버스·이모지)로 그려요. 파일을 \`assets/${c.dir}/\`에 아래 파일 이름 그대로 넣고 \`node tools/assets.js\`를 실행하면 적용돼요.\n> 기본 크기 ${c.size.join('×')}, ${c.alpha?'투명 배경 PNG':'불투명 PNG'}. 공통 스타일은 [README](README.md) 참고.\n\n`+
   `| 에셋 ID | ${extraCols.join(' | ')} | 파일 | 경로 | 크기 | 투명 | 생성 프롬프트 |\n|${' --- |'.repeat(extraCols.length+6)}\n`+rows.map(a=>`| \`${cell(a.id)}\` | ${extraCols.map(x=>cell(a[x])).join(' | ')} | ${a.file} | ${a.path} | ${a.size.join('×')} | ${a.transparent?'예':'아니요'} | ${cell(a.prompt)} |`).join('\n')+'\n')});
 const enNo=out.filter(a=>a.category==='english'&&a.priority==='high').length;
 fs.writeFileSync(path.join(dd,'README.md'),`# 그림 에셋 목록\n\n**지금 앱의 그림은 모두 임시 리소스예요** (캔버스로 그린 그림, 이모지, SVG). 실제 일러스트는 아직 없어요.\n\n`+
  `- 기계가 읽는 목록: [\`assets/manifest.json\`](../../assets/manifest.json) (에셋 ID, 파일 이름, 경로, 크기, 투명 여부, 생성 프롬프트)\n- 목록 다시 만들기: \`node tools/gen-asset-manifest.js\` (데이터를 바꾼 뒤, playwright 필요)\n- 그림 넣기·검사: 파일을 해당 폴더에 넣고 \`node tools/assets.js\` → 잘못된 이름·빠진 그림·깨진 파일·크기·투명 여부를 알려 주고 \`assets/present.js\`를 새로 만들어요. 앱은 이 목록을 읽어 코드 수정 없이 그림을 바꿔요. 못 불러온 그림은 원래 임시 그림으로 돌아가요.\n- 형식: PNG(목록의 파일 이름) 또는 같은 이름의 \`.webp\`. 둘 다 있으면 WebP를 지원하는 기기는 WebP를 받아요. 투명 배경이 필요한 그림은 알파 채널을 넣어 주세요.\n- 모바일용 작은 그림(선택): 같은 이름 끝에 \`-m\`을 붙여 절반 크기로 넣으면(예: \`en-dog-m.webp\`) 작은 화면·데이터 절약 모드에서 그 그림을 받아요.\n- 불러오기: 처음 접속 때 모든 그림을 받지 않아요 (\`assets/loader.js\`). 화면에 나온 그림만 동시에 4장까지 받고, RPG는 지금 전투의 몬스터·배경·영웅·펫을 먼저, 다음 몬스터를 나중에 받아요.\n- 오프라인: \`sw.js\`가 본 그림만 최대 300장 캐시해요(오래된 것부터 지움). 설정 → 소리·화면 설정 → '그림 모두 받기'로 모든 그림을 미리 받아 둘 수 있어요. 앱 기본 기능은 그림 없이도 오프라인에서 돌아가요. 외부 주소를 쓰지 말고 저장소 안 파일만 써요.\n- 영웅 그림(\`classes\`)은 무기·방패·망토·투구 없이 기준점에 맞춰 그려요. 장비·학습 보상·전직 장식은 앱이 레이어로 겹쳐 그려요 (manifest의 \`anchors\`).\n\n`+
  `## 공통 스타일 (모든 프롬프트 앞부분)\n\n${STYLE}\n\n## 카테고리\n\n| 카테고리 | 폴더 | 개수 | 기본 크기 | 투명 | 문서 |\n| --- | --- | --- | --- | --- | --- |\n`+
  Object.entries(CAT).map(([k,c])=>`| ${c.name} | \`assets/${c.dir}/\` | ${byCat[k]||0} | ${c.size.join('×')} | ${c.alpha?'예':'아니요'} | [${k}.md](${k}.md) |`).join('\n')+
  `\n\n전체 ${out.length}장. 영어 단어 중 지금 그림 없이 뜻 카드로만 나오는 단어 ${enNo}개는 \`priority: high\`로 표시했어요 (각 단어마다 따로 쓴 프롬프트).\n명탐정 증거 그림은 많아서 \`priority: low\`예요. 넣지 않으면 이모지로 나와요.\n짝꿍 카드의 숫자·영어 알파벳 카드는 글자 자체가 내용이라 목록에서 뺐어요. 몬스터 카드는 RPG 몬스터 그림(mon.*)을 그대로 써요.\n`);
 console.log('에셋',out.length,'장',byCat,'영어(그림 없음)',enNo);
}finally{await b.close();srv.kill()}})().catch(e=>{console.error(e);process.exit(1)});
