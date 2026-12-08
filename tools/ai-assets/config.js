// 설정: 기본값 → 설정 파일(JSON) → 환경변수 순서로 덮어쓴다
//   설정 파일: BP_AI_CONFIG 경로, 없으면 tools/ai-assets/config.local.json (Git에 올리지 않음, .gitignore)
//   환경변수: BP_COMFY_URL, BP_AI_ROOT, BP_AI_WORKFLOWS, BP_AI_REFERENCES, BP_AI_GENERATED, BP_AI_APPROVED, BP_AI_STATE, BP_AI_CHECKPOINT
// ComfyUI 주소는 이 컴퓨터(localhost)만 허용한다. 외부 주소는 설정 단계에서 거부한다.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');

const REPO = path.join(__dirname, '..', '..');
const BUILTIN_WORKFLOWS = path.join(__dirname, 'workflows');

const DEFAULT_ROOT = process.platform === 'win32' ? 'C:\\AI\\BrainPark' : path.join(os.homedir(), 'BrainParkAI');

const DEFAULTS = {
  comfyUrl: 'http://127.0.0.1:8188',
  root: DEFAULT_ROOT,
  workflowsDir: null,   // 비우면 <root>/workflows
  referencesDir: null,  // <root>/references
  generatedDir: null,   // <root>/generated
  approvedDir: null,    // <root>/approved
  stateDir: null,       // <root>/state (작업 상태·잠금·일시 중단 표시·리포트)
  checkpoint: 'DreamShaper_8_pruned.safetensors',
  generation: {
    width: 512, height: 512, batchSize: 1,
    steps: 24, cfg: 6.0, sampler: 'dpmpp_2m', scheduler: 'karras',
    img2imgDenoise: 0.30,
    variantDenoise: [0.40, 0.55],
    seedSalt: 'brainpark-v1',
  },
  client: {
    requestTimeoutMs: 15000,     // GET 요청 하나의 제한 시간
    submitTimeoutMs: 30000,      // POST /prompt 제한 시간 (넘으면 큐·기록을 먼저 확인)
    uploadTimeoutMs: 60000,
    jobTimeoutMs: 10 * 60 * 1000, // 작업 하나가 끝나기를 기다리는 최대 시간
    pollIntervalMs: 1500,
    getRetries: 2,               // GET 재시도 (POST /prompt는 자동 재제출하지 않음)
    retryBackoffMs: 800,
  },
  maxConcurrentJobs: 1,           // RTX 2050(4GB): 동시에 하나만. 1 외의 값은 거부
  oomRetries: 1,                  // 메모리 부족이면 /free 뒤 한 번만 다시
};

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
function assertLocalUrl(u) {
  let p;
  try { p = new URL(u); } catch (e) { throw new Error(`ComfyUI 주소가 올바르지 않아요: ${u}`); }
  if (!/^https?:$/.test(p.protocol)) throw new Error(`ComfyUI 주소는 http(s)만 써요: ${u}`);
  if (!LOOPBACK.has(p.hostname)) throw new Error(`보안: ComfyUI는 이 컴퓨터(localhost/127.0.0.1)에서만 써요. 받은 주소: ${p.hostname}`);
  return p.origin;
}

function deepMerge(a, b) {
  const o = Array.isArray(a) ? a.slice() : Object.assign({}, a);
  for (const [k, v] of Object.entries(b || {})) {
    o[k] = v && typeof v === 'object' && !Array.isArray(v) && a && typeof a[k] === 'object' && !Array.isArray(a[k]) ? deepMerge(a[k], v) : v;
  }
  return o;
}

function load(overrides = {}, env = process.env) {
  let cfg = deepMerge(DEFAULTS, {});
  const file = env.BP_AI_CONFIG || path.join(__dirname, 'config.local.json');
  if (fs.existsSync(file)) cfg = deepMerge(cfg, JSON.parse(fs.readFileSync(file, 'utf8')));
  const envMap = { BP_COMFY_URL: 'comfyUrl', BP_AI_ROOT: 'root', BP_AI_WORKFLOWS: 'workflowsDir', BP_AI_REFERENCES: 'referencesDir', BP_AI_GENERATED: 'generatedDir', BP_AI_APPROVED: 'approvedDir', BP_AI_STATE: 'stateDir', BP_AI_CHECKPOINT: 'checkpoint' };
  for (const [k, f] of Object.entries(envMap)) if (env[k]) cfg[f] = env[k];
  cfg = deepMerge(cfg, overrides);
  cfg.comfyUrl = assertLocalUrl(cfg.comfyUrl);
  const r = cfg.root;
  cfg.workflowsDir = cfg.workflowsDir || path.join(r, 'workflows');
  cfg.referencesDir = cfg.referencesDir || path.join(r, 'references');
  cfg.generatedDir = cfg.generatedDir || path.join(r, 'generated');
  cfg.approvedDir = cfg.approvedDir || path.join(r, 'approved');
  cfg.stateDir = cfg.stateDir || path.join(r, 'state');
  if (cfg.maxConcurrentJobs !== 1) throw new Error('VRAM 4GB 환경: 동시 생성 작업은 1개만 허용해요 (maxConcurrentJobs=1)');
  if (cfg.generation.batchSize !== 1) throw new Error('batchSize는 1만 허용해요');
  cfg.configFile = fs.existsSync(file) ? file : null;
  cfg.repo = env.BP_AI_REPO || cfg.repo || REPO; // 테스트에서 임시 저장소 복사본을 쓸 때만 바꿈
  return cfg;
}

// 워크플로 파일: 사용자 폴더에 있으면 그것을, 없으면 저장소에 들어 있는 기본 워크플로를 쓴다
function workflowPath(cfg, name) {
  const user = path.join(cfg.workflowsDir, name);
  if (fs.existsSync(user)) return user;
  const builtin = path.join(BUILTIN_WORKFLOWS, name);
  if (fs.existsSync(builtin)) return builtin;
  throw new Error(`워크플로 파일이 없어요: ${name} (찾은 곳: ${cfg.workflowsDir}, ${BUILTIN_WORKFLOWS})`);
}

function ensureDirs(cfg) {
  for (const d of [cfg.workflowsDir, cfg.referencesDir, cfg.generatedDir, cfg.approvedDir, cfg.stateDir]) fs.mkdirSync(d, { recursive: true });
}

module.exports = { load, DEFAULTS, assertLocalUrl, workflowPath, ensureDirs, REPO, BUILTIN_WORKFLOWS };
