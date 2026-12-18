// 에셋 레지스트리: 실제 게임 데이터에서 ID를 읽어 AI 생성 대상 목록을 만든다 (게임 데이터는 읽기만 하고 바꾸지 않음)
//   - 몬스터: index.html의 MONSTERS(1~10단계) + rpg/world.js(11~100단계) → look 이름 = 게임 ID, 그림 키 mon.<look>
//   - 장비·물약·재료·펫·건물·이펙트·배경: assets/manifest.json (기존 그림 키 목록) + rpg/items.js·rpg/pets.js로 ID 확인
//   - 슬라임 시범 5종(기본·화염·냉기·독·암흑): 게임에 있는 ID로 매핑. 독 슬라임은 게임에 없어서 gameEntityId=null(설치 안 함)
// 정의(프롬프트·시드·경로)는 tools/ai-assets/registry.json에 저장(Git), 생성·검수 상태는 작업 폴더 state/registry-state.json(로컬)에 저장한다.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const P = require('./prompts');

const REPO = path.join(__dirname, '..', '..');
const REGISTRY_FILE = path.join(__dirname, 'registry.json');
const MODELS_FILE = path.join(__dirname, 'models.json');

const CATEGORY_TYPE = { monsters: 'monster', items: 'equipment', pets: 'pet', materials: 'material', effects: 'skill-effect', backgrounds: 'stage-background', classes: 'hero', town: 'building' };
const GRADE_EN = { 일반: 'common', 고급: 'uncommon', 희귀: 'rare', 영웅: 'epic', 전설: 'legendary', 신화: 'mythic', 고대: 'ancient', 천상: 'celestial', 초월: 'transcendent', 창조: 'genesis' };
const STATUS = { generation: ['not-generated', 'queued', 'generating', 'generated', 'error'], review: ['none', 'pending-review', 'approved', 'rejected', 'regenerate'] };

function loadScript(file, extra = {}) {
  const ctx = Object.assign({ window: {}, self: {}, console }, extra); ctx.window.window = ctx.window;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
  return ctx;
}

// 게임 데이터 읽기 (index.html, rpg/*.js)
function readGame(repo = REPO) {
  const world = loadScript(path.join(repo, 'rpg/world.js')).window.BP_WORLD;
  const html = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
  const m = /const MONSTERS=\[null,([\s\S]*?)\];\s*\n/.exec(html);
  if (!m) throw new Error('index.html에서 MONSTERS 표를 찾지 못했어요');
  const forest = vm.runInNewContext(`[${m[1]}]`, {});
  const monsters = forest.map(x => Object.assign({ base: x.look, acc: [], region: 0 }, x)).concat(world.monsters);
  const items = loadScript(path.join(repo, 'rpg/items.js')).window.BP_ITEMS;
  const pets = loadScript(path.join(repo, 'rpg/pets.js'), { BP_ITEMS: items }).window.BP_PETS;
  const manifest = JSON.parse(fs.readFileSync(path.join(repo, 'assets/manifest.json'), 'utf8'));
  return { monsters, regions: world.REGIONS, items, pets, manifest };
}

const seedOf = (salt, id) => parseInt(crypto.createHash('sha256').update(`${salt}:${id}`).digest('hex').slice(0, 12), 16) % 2147483647;

function models() { return JSON.parse(fs.readFileSync(MODELS_FILE, 'utf8')); }

// 슬라임 시범 5종: 속성 → 실제 게임 ID
const SLIME_TRIAL = [
  { element: 'normal', label: '기본 슬라임', look: 'slime' },
  { element: 'fire', label: '화염 슬라임', look: 'lavaSlime' },
  { element: 'ice', label: '냉기 슬라임', look: 'snowSlime' },
  { element: 'poison', label: '독 슬라임', look: null, note: '게임에 독 슬라임이 없어요. 시범 비교용으로만 만들고 게임에는 설치하지 않아요 (가까운 기존 몬스터: 묘지 슬라임 graveSlime, 다른 속성)' },
  { element: 'dark', label: '암흑 슬라임', look: 'shadowSlime' },
];

function build(opts = {}) {
  const G = readGame(opts.repo);
  const salt = opts.seedSalt || 'brainpark-v1';
  const model = models().checkpoints[0];
  const byLook = new Map(G.monsters.map(m => [m.look, m]));
  const matKeys = new Set(Object.keys(G.items.MATS));
  const petIds = new Set(G.pets.PETS.map(p => p.id));
  const assets = [], problems = [];
  for (const e of G.manifest.assets) {
    const type0 = CATEGORY_TYPE[e.category];
    if (!type0) continue; // 학습 미니게임 그림은 이 파이프라인 범위 밖 (manifest·tools/assets.js가 그대로 관리)
    let type = type0, gameEntityId = null, rarity = null, element = null, extra = {};
    if (e.category === 'monsters') {
      const look = e.id.slice(4), mon = byLook.get(look);
      if (!mon) { problems.push(`${e.id}: 게임 몬스터 표에 없는 ID`); continue; }
      gameEntityId = look; type = mon.boss ? 'boss' : 'monster'; rarity = mon.boss ? 'boss' : 'normal';
      const theme = (G.regions[mon.region] || {}).theme;
      element = P.elementOf({ look, acc: mon.acc || [], theme });
      extra = { base: mon.base, acc: mon.acc || [], color: mon.col, stage: mon.st, region: theme, boss: !!mon.boss, referenceImage: `monsters/${mon.base}.png` };
    } else if (e.category === 'items') {
      const m = /^item\.([a-z]+)\.(?:([a-z]+)\.)?(\d+|s|m|l|full|def)$/.exec(e.id);
      gameEntityId = e.id.slice(5);
      if (/^item\.pot\./.test(e.id)) { type = 'consumable'; }
      else { rarity = e.grade || null; if (!m) problems.push(`${e.id}: 장비 키 형식이 예상과 달라요`); }
      extra = { referenceImage: `items/${(m && m[1]) || 'item'}.png` };
    } else if (e.category === 'materials') {
      gameEntityId = e.id.slice(4);
      if (!matKeys.has(gameEntityId)) { problems.push(`${e.id}: rpg/items.js MATS에 없는 재료`); continue; }
      const mt = G.items.MATS[gameEntityId]; rarity = mt.rare ? 'rare' : 'normal'; extra = { color: mt.col, referenceImage: 'materials/material.png' };
    } else if (e.category === 'pets') {
      const [, pid, stage] = /^pet\.([a-z0-9]+)(?:\.(egg|baby|teen|adult))?$/.exec(e.id) || [];
      if (!pid || !petIds.has(pid)) { problems.push(`${e.id}: rpg/pets.js에 없는 펫`); continue; }
      gameEntityId = pid; extra = { petStage: stage || 'default', referenceImage: `pets/${pid}.png` };
    } else { gameEntityId = e.id.replace(/^[a-z]+\./, ''); extra = { referenceImage: null }; }
    const subject = e.category === 'monsters' ? (P.subjectFromManifest(e.prompt) || null) : null;
    const a = {
      assetId: e.id, assetType: type, gameEntityId, name: e.name, rarity, element,
      referenceImage: extra.referenceImage === undefined ? null : extra.referenceImage,
      positivePrompt: '', negativePrompt: P.negativeFor(type),
      seed: seedOf(salt, e.id), checkpoint: model.file, workflow: 'auto',
      generationStatus: 'not-generated', reviewStatus: 'none',
      imagePath: null, width: e.size[0], height: e.size[1], fileSize: null, checksum: null,
      license: { model: model.file, modelLicense: model.license, commercialUse: model.commercialUse },
      target: { path: e.path, size: e.size, transparent: !!e.transparent, anchor: ['monsters', 'classes', 'pets'].includes(e.category) ? 'bottom' : 'center' },
      install: true,
    };
    if (extra.base) Object.assign(a, { base: extra.base, acc: extra.acc, color: extra.color, stage: extra.stage, region: extra.region });
    if (extra.petStage) a.petStage = extra.petStage;
    if (e.category === 'materials') a.color = extra.color;
    a.positivePrompt = P.buildPrompt({ ...a, subject: subject || (e.category === 'monsters' ? null : P.subjectFor(a, e.prompt, G.manifest.style)), boss: extra.boss, colorWord: P.colorWord(extra.color), rarityEn: GRADE_EN[rarity] });
    assets.push(a);
  }
  // 슬라임 시범 묶음
  const trial = SLIME_TRIAL.map(t => {
    if (!t.look) {
      const id = `trial.slime.${t.element}`;
      const a = { assetId: id, assetType: 'monster', gameEntityId: null, name: t.label, rarity: 'normal', element: t.element, referenceImage: 'monsters/slime.png',
        positivePrompt: P.buildPrompt({ assetType: 'monster', base: 'slime', element: t.element, colorWord: P.colorWord(P.ELEMENT_COLOR[t.element]) }),
        negativePrompt: P.negativeFor('monster'), seed: seedOf(salt, id), checkpoint: model.file, workflow: 'auto', generationStatus: 'not-generated', reviewStatus: 'none',
        imagePath: null, width: 320, height: 320, fileSize: null, checksum: null, license: { model: model.file, modelLicense: model.license, commercialUse: model.commercialUse },
        target: null, install: false, base: 'slime', note: t.note };
      assets.push(a);
      return { element: t.element, label: t.label, assetId: id, gameEntityId: null, note: t.note };
    }
    const a = assets.find(x => x.assetId === `mon.${t.look}`);
    if (!a) problems.push(`슬라임 시범 ${t.label}: mon.${t.look}가 게임에 없어요`);
    else if (a.element !== t.element) a.element = t.element; // 시범 매핑의 속성을 우선 (프롬프트에도 반영)
    if (a) a.positivePrompt = P.buildPrompt({ ...a, subject: null, colorWord: P.colorWord(a.color) });
    return { element: t.element, label: t.label, assetId: `mon.${t.look}`, gameEntityId: t.look };
  });
  return { version: 1, note: '자동 생성 파일: node tools/ai-assets/cli.js registry --write. 게임 데이터를 바꾸면 다시 만들어 주세요. 생성·검수 상태는 작업 폴더의 state/registry-state.json에 따로 저장돼요.',
    statusValues: STATUS, seedSalt: salt, count: assets.length,
    countsByType: assets.reduce((o, a) => (o[a.assetType] = (o[a.assetType] || 0) + 1, o), {}),
    slimeTrial: trial, problems, assets };
}

function readRegistry() { return JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf8')); }
// 에셋 하나를 한 줄로 (파일 크기·diff를 작게)
function writeRegistry(r) {
  const { assets, ...head } = r;
  const top = JSON.stringify(head, null, 1).replace(/\n}$/, '');
  fs.writeFileSync(REGISTRY_FILE, `${top},\n "assets": [\n${assets.map(a => '  ' + JSON.stringify(a)).join(',\n')}\n ]\n}\n`);
}
const stable = r => JSON.stringify(r);

module.exports = { build, readGame, readRegistry, writeRegistry, REGISTRY_FILE, SLIME_TRIAL, seedOf, models, STATUS, stable };
