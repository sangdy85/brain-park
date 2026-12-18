// 그래픽 스타일 규격 (모든 에셋 공통) + 종류별 프롬프트 만들기
// 고품질 2D 카툰 판타지 RPG: 또렷한 외곽선, 선명한 색, 부드러운 셀 셰이딩, 일정한 광원(왼쪽 위), 모바일에서 읽히는 실루엣,
// 단일 개체 중심, 배경·글자·워터마크 없음, 여백 확보.
// Stable Diffusion은 투명 배경을 바로 만들지 못하므로 "흰 단색 배경"으로 만들고 후처리에서 지운다.
'use strict';

const STYLE = [
  'masterpiece, best quality, high quality 2d cartoon fantasy rpg game art',
  'clean bold dark outline, vivid saturated colors, soft cel shading',
  'consistent soft light from top left, simple readable silhouette, cute and friendly, for children',
];
const COMPOSITION = {
  monster: 'single character, full body, centered, facing left, standing on nothing, generous empty margin around the character, plain flat white background',
  boss: 'single large character, full body, centered, facing left, imposing but not scary, generous empty margin, plain flat white background',
  hero: 'single character, full body, centered, facing right, generous empty margin, plain flat white background',
  pet: 'single cute creature, full body, centered, generous empty margin, plain flat white background',
  equipment: 'single game item icon, centered, slight 3/4 view, generous empty margin, plain flat white background',
  consumable: 'single game item icon, centered, generous empty margin, plain flat white background',
  material: 'single crafting material icon, centered, generous empty margin, plain flat white background',
  'skill-effect': 'single magic effect burst, centered, generous empty margin, plain flat black background',
  building: 'single fantasy town building, front 3/4 view, centered, generous empty margin, plain flat white background',
  'stage-background': 'wide landscape game battle background, no characters, empty ground in lower third, soft depth',
};
const NEGATIVE_BASE = 'text, letters, words, numbers, watermark, signature, logo, ui, frame, border, multiple characters, duplicate, cropped, cut off, out of frame, '
  + 'realistic, photo, 3d render, blurry, lowres, jpeg artifacts, noisy, deformed, extra limbs, bad anatomy, scary, horror, gore, blood';
const NEGATIVE = {
  default: NEGATIVE_BASE + ', background scenery, gradient background, ground, floor, cast shadow, drop shadow',
  'stage-background': 'text, letters, watermark, signature, logo, ui, frame, characters, people, monsters, realistic, photo, blurry, lowres, jpeg artifacts',
};

// 몬스터 기본 몸(base)별 묘사. 기준 이미지도 base별로 따로 둔다 (슬라임 기준 이미지를 다른 몬스터에 쓰지 않음)
const BASE_DESC = {
  slime: 'round bouncy jelly slime blob monster with big cute eyes',
  goblin: 'small goblin with pointy ears', hobgoblin: 'big hobgoblin with a spiked club', orc: 'chunky orc warrior with an axe',
  mushroom: 'walking mushroom creature with a big cap', boar: 'wild boar with small tusks', wolf: 'wolf', bee: 'giant fuzzy bee',
  treant: 'tree spirit treant with leafy head', ghost: 'floating ghost', skeleton: 'cartoon skeleton', golem: 'stone golem',
  bat: 'flying bat creature', serpent: 'serpent', fish: 'fish monster', bird: 'bird monster', dragon: 'dragon', knight: 'armored knight',
};
const ACC_DESC = { flame: 'small flames around the body', ice: 'ice crystals on the body', horns: 'small horns', wings: 'small wings', glow: 'soft magical glow',
  crown: 'golden crown', gem: 'shiny gem embedded', spikes: 'spikes', bubble: 'floating bubbles', helmet: 'helmet', bandage: 'bandages', hat: 'hat', staff: 'magic staff' };

// 속성: 게임 데이터에는 속성 필드가 없어서 이름·장식·지역 테마에서 이끌어 낸 값 (표시·프롬프트용, 게임 규칙에는 쓰지 않음)
const ELEMENT_PROMPT = {
  normal: '', fire: 'fire element, glowing lava orange and red, small flames', ice: 'ice element, frosty pale blue, snowflakes and ice crystals',
  poison: 'poison element, toxic purple and acid green, bubbling ooze', dark: 'dark element, deep purple shadow, faint violet glow',
  water: 'water element, clear aqua blue, bubbles', wind: 'wind element, fluffy white cloud', earth: 'earth element, sandy brown pebbles',
  crystal: 'crystal element, translucent cyan crystal shards', spirit: 'spirit element, pale moonlight glow', nature: 'nature element, leafy green',
  thunder: 'thunder element, yellow lightning sparks',
};
// 색 변형 방식에 쓰는 속성 대표 색
const ELEMENT_COLOR = { normal: '#5fd36a', fire: '#ff7a2f', ice: '#8fd8ff', poison: '#9b5de5', dark: '#5a3a7a', water: '#4fb8ff', wind: '#e8f4ff', earth: '#c8a060', crystal: '#7fe8ff', spirit: '#8fd0b0', nature: '#4caf50', thunder: '#ffe14a' };

function elementOf({ look = '', acc = [], theme = '' }) {
  const s = look.toLowerCase();
  if (/lava|flame|fire|phoenix|ember/.test(s) || acc.includes('flame') || theme === 'volcano') return 'fire';
  if (/snow|ice|frost|penguin/.test(s) || acc.includes('ice') || theme === 'ice') return 'ice';
  if (/poison|toxic|venom/.test(s)) return 'poison';
  if (/shadow|dark|demon|imp/.test(s) || theme === 'demon') return 'dark';
  if (/storm|thunder|bolt/.test(s)) return 'thunder';
  if (/bubble|sea|puffer|jelly|coral|shark/.test(s) || theme === 'sea') return 'water';
  if (/cloud|wind|sky/.test(s) || theme === 'sky') return 'wind';
  if (/crystal/.test(s)) return 'crystal';
  if (/grave|ghost|zombie|skeleton|moon/.test(s) || theme === 'graveyard') return 'spirit';
  if (/sand|pebble|rock|cactus/.test(s) || theme === 'desert' || theme === 'canyon') return 'earth';
  if (theme === 'forest') return 'nature';
  return 'normal';
}

// 색 코드 → 프롬프트용 색 이름
function colorWord(hex) {
  if (!hex) return '';
  const v = parseInt(hex.replace('#', ''), 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
  if (s < 0.15) return l > 0.85 ? 'white' : l < 0.25 ? 'black' : 'grey';
  let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h = (h * 60 + 360) % 360;
  const name = h < 15 ? 'red' : h < 40 ? 'orange' : h < 65 ? 'yellow' : h < 160 ? 'green' : h < 200 ? 'cyan' : h < 250 ? 'blue' : h < 290 ? 'purple' : h < 335 ? 'pink' : 'red';
  return (l > 0.75 ? 'pale ' : l < 0.3 ? 'dark ' : '') + name;
}

// 기존 manifest 프롬프트(영문)에서 대상 묘사를 꺼낸다 (예: named "고블린": a small goblin ... )
function subjectFromManifest(p) {
  const m = /named "[^"]*": ([^.]+)\./.exec(p || '');
  return m ? m[1].trim() : '';
}
// SD 1.5의 CLIP은 한글을 읽지 못한다: manifest 프롬프트에서 공통 스타일·투명 배경 문장·한글을 빼고 영어 묘사만 남긴다
function englishOnly(p, style = '') {
  let t = String(p || '').replace(style, '');
  t = t.split(/(?<=\.)\s+/).filter(x => !/transparent background|Single subject|Character note|Layout on the|because the game|fits a \d+x\d+|fills about|readable at/i.test(x)).join(' ');
  t = t.replace(/[\uac00-\ud7a3\u3131-\u318e]+/g, '').replace(/\(like the emoji [^)]*\)/g, '').replace(/"\s*"/g, '').replace(/\(\s*[,.]?\s*\)/g, '')
    .replace(/#[0-9a-f]{6}/gi, m => colorWord(m)).replace(/\s+([,.])/g, '$1').replace(/[,.]\s*[,.]+/g, ',').replace(/\s{2,}/g, ' ').trim();
  return t;
}
const SLOT_EN = { weapon: 'weapon', armor: 'armor chestplate', shield: 'shield', helm: 'helmet', gloves: 'gauntlet gloves', boots: 'boots', ring: 'magic ring', neck: 'amulet necklace', cape: 'cape' };
const WEAPON_EN = { sword: 'sword', mage: 'magic wand staff', tao: 'taoist talisman fan', archer: 'bow' };
const PET_EN = { pet1: 'owl', pet2: 'baby dragon', pet3: 'unicorn', slime: 'slime', fox: 'fox', wolf: 'wolf', griffin: 'griffin', icefox: 'ice fox', phoenix: 'phoenix', tiger: 'white tiger', thunder: 'thunder bird', bluedragon: 'blue dragon' };
const PET_STAGE_EN = { egg: 'spotted creature egg', baby: 'tiny round baby', teen: 'young', adult: 'grown up', default: 'cute' };
// 몬스터가 아닌 에셋의 영어 대상 묘사
function subjectFor(a, manifestPrompt, style) {
  if (a.assetType === 'equipment') {
    const m = /^item\.([a-z]+)\.(?:([a-z]+)\.)?(\d+)$/.exec(a.assetId) || [];
    const hint = (/Grade color hint: ([^.]+)\./.exec(manifestPrompt || '') || [])[1];
    return [m[1] === 'weapon' ? (WEAPON_EN[m[2]] || 'weapon') : (SLOT_EN[m[1]] || 'equipment'), hint].filter(Boolean).join(', ');
  }
  if (a.assetType === 'consumable') return `round glass potion bottle with a cork, ${/def/.test(a.assetId) ? 'blue' : 'red'} liquid, small sparkle`;
  if (a.assetType === 'pet') { const n = PET_EN[a.gameEntityId] || 'pet creature'; return a.petStage === 'egg' ? `${PET_STAGE_EN.egg} of a ${n}` : `${PET_STAGE_EN[a.petStage] || 'cute'} ${n} companion pet, facing right`; }
  if (a.assetType === 'material') return `crafting material, ${colorWord(a.color) || 'colorful'} gem or object`;
  return englishOnly(manifestPrompt, style);
}

function buildPrompt(a) {
  const comp = COMPOSITION[a.assetType] || COMPOSITION.monster;
  const parts = [...STYLE];
  if (a.assetType === 'monster' || a.assetType === 'boss') {
    parts.push((a.subject || BASE_DESC[a.base] || 'cute fantasy monster') + (a.boss ? ', boss monster, larger and more detailed' : ''));
    if (a.colorWord) parts.push(`${a.colorWord} body`);
    if (a.acc && a.acc.length) parts.push(a.acc.map(x => ACC_DESC[x]).filter(Boolean).join(', '));
    if (ELEMENT_PROMPT[a.element]) parts.push(ELEMENT_PROMPT[a.element]);
  } else {
    parts.push(a.subject || a.nameEn || a.name);
    if (a.rarity && a.assetType === 'equipment') parts.push(`${a.rarityEn || a.rarity} rarity look`);
  }
  parts.push(comp);
  return parts.filter(Boolean).join(', ');
}
const negativeFor = type => NEGATIVE[type] || NEGATIVE.default;

module.exports = { englishOnly, subjectFor, STYLE, COMPOSITION, NEGATIVE, BASE_DESC, ACC_DESC, ELEMENT_PROMPT, ELEMENT_COLOR, elementOf, colorWord, subjectFromManifest, buildPrompt, negativeFor };
