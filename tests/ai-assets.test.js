// Phase 20 AI 그래픽 에셋 파이프라인 테스트 (Playwright 불필요, 실제 ComfyUI 불필요)
//   PNG 읽기·쓰기, 워크플로 역할 식별(노드 ID가 바뀌어도), 설정(localhost만), 후처리(흰 눈동자·반투명 보존, 정규화, 색 변형),
//   Mock ComfyUI로 API 클라이언트·서버 미실행·모델 누락·생성 실패·메모리 부족·제출 제한 시간·중복 제출 방지,
//   CLI 전체 흐름(슬라임 시범 → 검수 → 승인 → 설치), 일시 중단·재개, 품질 게이트, 레지스트리와 게임 데이터 호환성
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { check, done, ROOT } = require('./_util');
const PNG = require('../tools/ai-assets/png');
const IO = require('../tools/ai-assets/image-ops');
const WF = require('../tools/ai-assets/workflow');
const config = require('../tools/ai-assets/config');
const { ComfyClient } = require('../tools/ai-assets/comfy-client');
const { State } = require('../tools/ai-assets/state');
const REG = require('../tools/ai-assets/registry');
const mock = require('./mock-comfy');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-ai-'));
const cfgFile = path.join(tmp, 'config.json');
fs.writeFileSync(cfgFile, JSON.stringify({ client: { requestTimeoutMs: 1500, submitTimeoutMs: 400, uploadTimeoutMs: 2000, jobTimeoutMs: 8000, pollIntervalMs: 20, getRetries: 1, retryBackoffMs: 30 } }));

// 테스트용 저장소 복사본 (install이 진짜 assets 폴더를 건드리지 않게)
const fakeRepo = path.join(tmp, 'repo');
fs.mkdirSync(path.join(fakeRepo, 'assets'), { recursive: true }); fs.mkdirSync(path.join(fakeRepo, 'tools'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'assets/manifest.json'), path.join(fakeRepo, 'assets/manifest.json'));
fs.copyFileSync(path.join(ROOT, 'tools/assets.js'), path.join(fakeRepo, 'tools/assets.js'));

function env(root, url) { process.env.BP_AI_CONFIG = cfgFile; process.env.BP_AI_ROOT = root; process.env.BP_COMFY_URL = url; process.env.BP_AI_REPO = fakeRepo; }
async function cli(args) {
  const { main } = require('../tools/ai-assets/cli');
  const lines = [], ol = console.log, oe = console.error;
  console.log = (...a) => lines.push(a.join(' ')); console.error = (...a) => lines.push(a.join(' '));
  let code;
  try { code = await main(args); } catch (e) { lines.push(`THROW ${e.code || ''} ${e.message}`); code = -1; } finally { console.log = ol; console.error = oe; }
  return { code, out: lines.join('\n') };
}
const jsonOf = r => { try { return JSON.parse(r.out); } catch (e) { return null; } };
const closeSrv = s => new Promise(r => { s.closeAllConnections && s.closeAllConnections(); s.close(() => r()); });

(async () => {
  // ---------- PNG ----------
  {
    const img = PNG.create(7, 5, [10, 20, 30, 40]); img.data.set([255, 0, 0, 255], 4 * 8);
    const buf = PNG.encode(img), back = PNG.decode(buf);
    check(back.width === 7 && back.height === 5 && Buffer.compare(Buffer.from(back.data), Buffer.from(img.data)) === 0, 'PNG RGBA 저장 후 다시 읽으면 같아야 함');
    const rgb = mock.encodeRGB(4, 3, mock.slimePicture(4, 3));
    check(PNG.decode(rgb).data[3] === 255, 'ComfyUI식 RGB PNG 읽기');
    const bad = Buffer.from(buf); bad[bad.length - 20] ^= 0xff;
    let err = ''; try { PNG.decode(bad); } catch (e) { err = e.message; } check(/CRC|IEND|잘린/.test(err), '깨진 PNG는 오류여야 함: ' + err);
    err = ''; try { PNG.decode(buf.subarray(0, buf.length - 15)); } catch (e) { err = e.message; } check(/잘린|IEND/.test(err), '잘린 PNG 감지: ' + err);
    err = ''; try { PNG.decode(Buffer.from('not a png at all, definitely not a png')); } catch (e) { err = e.message; } check(/PNG 형식/.test(err), 'PNG 아님 감지');
  }

  // ---------- 설정: localhost만 ----------
  {
    let e1 = ''; try { config.load({ comfyUrl: 'http://192.168.0.5:8188' }, {}); } catch (e) { e1 = e.message; }
    check(/localhost/.test(e1), '외부 주소 ComfyUI 거부');
    let e2 = ''; try { config.load({ comfyUrl: 'http://example.com:8188' }, {}); } catch (e) { e2 = e.message; } check(/localhost/.test(e2), '도메인 주소 거부');
    const c = config.load({}, { BP_COMFY_URL: 'http://localhost:9999', BP_AI_ROOT: tmp });
    check(c.comfyUrl === 'http://localhost:9999' && c.generatedDir === path.join(tmp, 'generated'), '환경변수로 주소·경로 변경');
    const g = c.generation; check(g.width === 512 && g.steps === 24 && g.cfg === 6 && g.sampler === 'dpmpp_2m' && g.scheduler === 'karras' && g.img2imgDenoise === 0.3 && g.batchSize === 1, '기본 생성 조건(512, 24, 6.0, dpmpp_2m, karras, 0.30, batch 1)');
    let e3 = ''; try { config.load({ maxConcurrentJobs: 2 }, {}); } catch (e) { e3 = e.message; } check(/1개/.test(e3), '동시 작업 2개 거부');
  }

  // ---------- 워크플로 역할 식별 ----------
  {
    const base = WF.loadWorkflow(path.join(ROOT, 'tools/ai-assets/workflows/img2img.api.json'));
    // 노드 ID를 모두 바꾸고 LoRA 노드를 끼워 넣어도 찾아야 함
    const map = {}; Object.keys(base).forEach((k, i) => { map[k] = String(900 + i * 7); });
    const g = {};
    for (const [k, n] of Object.entries(base)) { const nn = JSON.parse(JSON.stringify(n)); for (const [ik, v] of Object.entries(nn.inputs)) if (WF.isLink(v)) nn.inputs[ik] = [map[v[0]], v[1]]; g[map[k]] = nn; }
    const ck = Object.keys(g).find(k => g[k].class_type === 'CheckpointLoaderSimple'), ks = Object.keys(g).find(k => g[k].class_type === 'KSampler');
    g['77'] = { class_type: 'LoraLoader', inputs: { model: [ck, 0], clip: [ck, 1], lora_name: 'x.safetensors', strength_model: 1, strength_clip: 1 } };
    g[ks].inputs.model = ['77', 0];
    // 긍정/부정 노드 순서를 바꿔도(부정이 먼저 정의) KSampler 연결로 구분
    const r = WF.identify(g);
    check(r.mode === 'img2img' && g[r.sampler].class_type === 'KSampler' && g[r.checkpoint].class_type === 'CheckpointLoaderSimple' && g[r.loadImage].class_type === 'LoadImage', '바뀐 노드 ID·LoRA 사이에서도 역할 찾기');
    check(g[r.positive].inputs.text === 'positive prompt' && g[r.negative].inputs.text === 'negative prompt', '긍정·부정 프롬프트를 연결로 구분');
    const { graph } = WF.apply(g, { seed: 42, steps: 24, cfg: 6, sampler: 'dpmpp_2m', scheduler: 'karras', denoise: 0.3, positive: 'P', negative: 'N', checkpoint: 'm.safetensors', image: 'brainpark/a.png', width: 512, height: 512, filenamePrefix: 'brainpark/x/y' });
    check(graph[r.sampler].inputs.seed === 42 && graph[r.sampler].inputs.denoise === 0.3 && graph[r.positive].inputs.text === 'P' && graph[r.loadImage].inputs.image === 'brainpark/a.png' && graph[r.save].inputs.filename_prefix === 'brainpark/x/y', '파라미터 적용');
    check(g[r.sampler].inputs.seed === 1, '원본 워크플로는 바뀌지 않음');
    const t = WF.loadWorkflow(path.join(ROOT, 'tools/ai-assets/workflows/txt2img.api.json'));
    const tg = WF.apply(t, { width: 512, height: 512, denoise: 0.3 }).graph, tr = WF.identify(t);
    check(tr.mode === 'txt2img' && tg[tr.sampler].inputs.denoise === 1 && tg[tr.latent].inputs.batch_size === 1, 'txt2img는 denoise 1, batch 1');
    const uiFile = path.join(tmp, 'ui.json'); fs.writeFileSync(uiFile, JSON.stringify({ nodes: [], links: [] }));
    let e = ''; try { WF.loadWorkflow(uiFile); } catch (x) { e = x.message; } check(/Export \(API\)/.test(e), 'UI 형식 워크플로는 API 형식으로 안내');
    const noSave = JSON.parse(JSON.stringify(t)); delete noSave['9'];
    e = ''; try { WF.identify(noSave); } catch (x) { e = x.code; } check(e === 'WORKFLOW_ROLE', 'SaveImage 없으면 역할 오류');
  }

  // ---------- 후처리 ----------
  {
    const W = 160, H = 160, raw = { width: W, height: H, data: mock.slimePicture(W, H) };
    const r = IO.removeBackground(raw);
    const at = (x, y) => r.image.data[(y * W + x) * 4 + 3];
    check(r.method === 'flood-fill' && at(0, 0) === 0 && at(W - 1, H - 1) === 0, '배경 제거: 테두리 투명');
    // 흰 눈: 슬라임 왼쪽 눈 흰자 위치 (배경과 같은 흰색이지만 몸 안에 갇혀 있음)
    const cx = W / 2 - 2, cy = H * 0.62, rx = W * 0.3, ry = H * 0.24, ex = Math.round(cx - 0.35 * rx - rx * 0.1), ey = Math.round(cy - ry * 0.25);
    const px = (raw.data[(ey * W + ex) * 4]);
    check(px === 255 && at(ex, ey) === 255, `흰 눈동자 보존 (색 ${px}, 알파 ${at(ex, ey)})`);
    const v = IO.validateAlpha(r.image); check(v.ok, '알파 검증 통과: ' + v.errors.join(','));
    // 외부 도구 마스크가 눈을 지웠을 때 되살리기, 큰 구멍은 유지
    const masked = IO.clone(r.image);
    for (let y = ey - 2; y <= ey + 2; y++) for (let x = ex - 2; x <= ex + 2; x++) masked.data[(y * W + x) * 4 + 3] = 0;
    const p = IO.protectInterior(masked, raw);
    check(p.image.data[(ey * W + ex) * 4 + 3] === 255 && p.restoredPixels >= 25, '외부 마스크가 지운 눈동자 복구');
    const ring = IO.clone(r.image); let holePx = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x - cx) / (rx * 0.5)) ** 2 + ((y - (cy + 10)) / (ry * 0.4)) ** 2 < 1) { ring.data[(y * W + x) * 4 + 3] = 0; holePx++; }
    const p2 = IO.protectInterior(ring, raw, { maxHoleFrac: 0.03 });
    check(p2.keptLargeHoles >= 1, '큰 내부 투명 영역(일부러 뚫린 곳)은 유지');
    // 반투명 몸: 이미 알파가 있는 그림은 알파를 건드리지 않음
    const jelly = IO.clone(r.image); for (let i = 3; i < jelly.data.length; i += 4) if (jelly.data[i] === 255) jelly.data[i] = 150;
    const rj = IO.removeBackground(jelly);
    check(rj.method === 'existing-alpha' && rj.image.data.filter((x, i) => i % 4 === 3 && x === 150).length > 1000, '반투명 몸 알파 보존');
    // 정규화: 320×320, 가로 중앙, 아래 기준
    const n = IO.normalize(r.image, { width: 320, height: 320, anchor: 'bottom' });
    const b = IO.bbox(n.image);
    check(n.image.width === 320 && Math.abs(b.x + b.w / 2 - 160) <= 2 && Math.abs(b.y + b.h - Math.round(320 * 0.96)) <= 1, `정규화: 중앙·하단 기준 (${JSON.stringify(b)})`);
    const ratio0 = IO.bbox(r.image), ratio1 = b; check(Math.abs(ratio0.w / ratio0.h - ratio1.w / ratio1.h) < 0.05, '종횡비 유지');
    const c = IO.normalize(r.image, { width: 128, height: 128, anchor: 'center' }), cb = IO.bbox(c.image);
    check(Math.abs(cb.y + cb.h / 2 - 64) <= 2, '아이콘은 가운데 정렬');
    // 색 변형: 몸색만 바뀌고 흰 눈·외곽선은 그대로
    const rc = IO.recolor(r.image, { target: '#ff7a2f' });
    const bodyI = (Math.round(cy + ry * 0.5) * W + Math.round(cx)) * 4;
    const [h1] = IO.rgb2hsl(rc.image.data[bodyI], rc.image.data[bodyI + 1], rc.image.data[bodyI + 2]);
    check(Math.abs(h1 * 360 - 21) < 15, `색 변형: 몸이 주황색 (색상 ${Math.round(h1 * 360)}°)`);
    check(rc.image.data[(ey * W + ex) * 4] === 255 && rc.image.data[(ey * W + ex) * 4 + 1] === 255, '색 변형: 흰 눈 유지');
    check(Buffer.compare(Buffer.from(rc.image.data.filter((x, i) => i % 4 === 3)), Buffer.from(r.image.data.filter((x, i) => i % 4 === 3))) === 0, '색 변형: 알파 그대로');
    check(IO.safeName('mon.lavaSlime') === 'mon-lava-slime', '파일 이름 정규화 (manifest 규칙과 같음)');
    // 빈 그림·배경이 안 지워진 그림은 검증 실패
    check(!IO.validateAlpha(PNG.create(32, 32)).ok && !IO.validateAlpha(PNG.create(32, 32, [255, 255, 255, 255])).ok, '빈 그림·불투명 그림 검증 실패');
  }

  // ---------- 레지스트리와 게임 데이터 호환성 ----------
  {
    const built = REG.build(), cur = REG.readRegistry();
    check(REG.stable(built) === REG.stable(cur), '레지스트리가 게임 데이터와 일치 (registry --write 필요 여부)');
    check(!built.problems.length, '레지스트리 문제 없음: ' + built.problems.join(','));
    const G = REG.readGame();
    const looks = new Set(G.monsters.map(m => m.look));
    const mons = built.assets.filter(a => (a.assetType === 'monster' || a.assetType === 'boss') && a.gameEntityId);
    check(mons.length === 100 && mons.every(a => looks.has(a.gameEntityId)), `몬스터 100종 모두 실제 게임 ID (${mons.length})`);
    check(G.monsters.length === 100, '게임 몬스터 표 100종 그대로');
    const keys = ['assetId', 'assetType', 'gameEntityId', 'name', 'rarity', 'element', 'referenceImage', 'positivePrompt', 'negativePrompt', 'seed', 'checkpoint', 'workflow', 'generationStatus', 'reviewStatus', 'imagePath', 'width', 'height', 'fileSize', 'checksum', 'license'];
    check(built.assets.every(a => keys.every(k => k in a)), '레지스트리 필수 필드 20개');
    const tr = Object.fromEntries(built.slimeTrial.map(t => [t.element, t.assetId]));
    check(tr.normal === 'mon.slime' && tr.fire === 'mon.lavaSlime' && tr.ice === 'mon.snowSlime' && tr.dark === 'mon.shadowSlime' && tr.poison === 'trial.slime.poison', '슬라임 5종 매핑: ' + JSON.stringify(tr));
    const poison = built.assets.find(a => a.assetId === 'trial.slime.poison');
    check(poison.gameEntityId === null && poison.install === false, '독 슬라임은 게임 ID 없음 → 설치 안 함');
    const refs = new Set(mons.map(a => a.referenceImage));
    check(refs.size > 5 && mons.find(a => a.assetId === 'mon.goblin').referenceImage === 'monsters/goblin.png', '몬스터 종류별 기준 이미지 (슬라임 기준을 다른 몬스터에 쓰지 않음)');
    check(new Set(built.assets.map(a => a.seed)).size === built.assets.length, '에셋마다 다른 고정 시드');
    check(built.assets.every(a => !/[\uac00-\ud7a3]/.test(a.positivePrompt)), '프롬프트에 한글 없음 (SD CLIP용)');
    check(built.assets.every(a => !a.target || fs.existsSync(path.join(ROOT, 'assets/manifest.json'))) && built.assets.filter(a => a.target).every(a => a.target.path.startsWith('assets/')), '설치 경로는 기존 manifest 경로');
  }

  // ---------- API 클라이언트: 서버 미실행 ----------
  const freePort = await new Promise(r => { const s = http.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  const deadUrl = `http://127.0.0.1:${freePort}`;
  {
    const dead = new ComfyClient({ url: deadUrl, client: { requestTimeoutMs: 500, getRetries: 1, retryBackoffMs: 10 } });
    const h = await dead.health(); check(!h.ok && h.code === 'SERVER_DOWN', '서버 미실행 → SERVER_DOWN: ' + JSON.stringify(h));
    let threw = false; try { new ComfyClient({ url: 'http://10.0.0.1:8188' }); } catch (e) { threw = true; } check(threw, '클라이언트도 외부 주소 거부');
    const root = path.join(tmp, 'dead'); env(root, deadUrl);
    const r = await cli(['status']); check(r.code === 2 && /연결할 수 없어요/.test(r.out), 'status: 서버 꺼짐 안내');
    const g = await cli(['generate', 'mon.goblin', '--json']); const gj = jsonOf(g);
    check(gj && gj.stopped === 'SERVER_DOWN' && gj.results[0].code === 'SERVER_DOWN', '생성: 서버 꺼짐이면 멈춤');
  }

  // ---------- Mock ComfyUI ----------
  const srv = await mock.start();
  const M = srv.mock;
  {
    const c = new ComfyClient({ url: srv.url, client: { pollIntervalMs: 10 } });
    const h = await c.health();
    check(h.ok && h.version === '0.47.0' && /RTX 2050/.test(h.device), 'system_stats 읽기');
    const ck = await c.listCheckpoints(); check(ck[0] === 'DreamShaper_8_pruned.safetensors', 'object_info에서 체크포인트 목록');
    const up = await c.uploadImage(PNG.encode(PNG.create(8, 8, [1, 2, 3, 255])), 'bp-test.png');
    check(up.loadImageValue === 'brainpark/bp-test.png' && M.uploads['brainpark/bp-test.png'], 'upload/image → LoadImage 값');
    const info = await c.objectInfo();
    const t = WF.apply(WF.loadWorkflow(path.join(ROOT, 'tools/ai-assets/workflows/txt2img.api.json')), { checkpoint: 'nope.safetensors', sampler: 'dpmpp_2m', scheduler: 'karras' });
    const probs = WF.validate(t.graph, t.roles, info);
    check(probs.some(p => p.code === 'MODEL_MISSING'), 'object_info로 모델 누락 감지');
    let code = ''; try { await c.submitPrompt(t.graph); } catch (e) { code = e.code; } check(code === 'MODEL_MISSING', '서버 400(value_not_in_list) → MODEL_MISSING');
    const ok = WF.apply(WF.loadWorkflow(path.join(ROOT, 'tools/ai-assets/workflows/txt2img.api.json')), { checkpoint: 'DreamShaper_8_pruned.safetensors', filenamePrefix: 'brainpark/t/one' });
    const s = await c.submitPrompt(ok.graph); const d = await c.waitForJob(s.promptId);
    check(d.images.length === 1 && PNG.isPng(await c.view(d.images[0])), '제출 → 완료 → 다운로드');
    M.failNext = 1; const s2 = await c.submitPrompt(ok.graph); code = ''; try { await c.waitForJob(s2.promptId); } catch (e) { code = e.code; } check(code === 'EXECUTION_ERROR', '실행 오류 기록 → EXECUTION_ERROR');
    M.oomNext = 1; const s3 = await c.submitPrompt(ok.graph); code = ''; try { await c.waitForJob(s3.promptId); } catch (e) { code = e.code; } check(code === 'OOM', 'CUDA out of memory → OOM');
    // 제출 응답이 늦어도(제한 시간 초과) 서버에 작업이 있으면 다시 보내지 않음
    const slow = new ComfyClient({ url: srv.url, client: { submitTimeoutMs: 150, retryBackoffMs: 30, pollIntervalMs: 10 } });
    M.slowSubmitMs = 600; const n0 = M.submits.length;
    const s4 = await slow.submitPrompt(ok.graph);
    check(s4.recovered && M.submits.length === n0 + 1, `제출 제한 시간 → 큐 확인 후 재제출 안 함 (제출 ${M.submits.length - n0}번)`);
    await slow.waitForJob(s4.promptId); M.slowSubmitMs = 0;
    // 서버가 받지 않았으면 SUBMIT_UNCONFIRMED, 역시 다시 보내지 않음
    M.dropSubmit = true; const n1 = M.submits.length; code = '';
    try { await slow.submitPrompt(ok.graph); } catch (e) { code = e.code; }
    check(code === 'SUBMIT_UNCONFIRMED' && M.submits.length === n1 + 1, `응답·작업 없음 → SUBMIT_UNCONFIRMED, 제출 1번 (${M.submits.length - n1})`);
    M.dropSubmit = false;
    // GET 재시도는 제한된 횟수만
    let hits = 0; const flaky = http.createServer((q, r) => { hits++; r.writeHead(503); r.end('busy'); });
    await new Promise(r => flaky.listen(0, '127.0.0.1', r));
    const fc = new ComfyClient({ url: `http://127.0.0.1:${flaky.address().port}`, client: { getRetries: 2, retryBackoffMs: 5 } });
    code = ''; try { await fc.queue(); } catch (e) { code = e.code; } check(code === 'HTTP_503' && hits === 3, `GET 재시도 제한 (${hits}번)`);
    await closeSrv(flaky);
  }

  // ---------- CLI 전체 흐름 ----------
  {
    const root = path.join(tmp, 'work'); env(root, srv.url);
    await cli(['init']);
    check(['workflows', 'references', 'generated', 'approved', 'state'].every(d => fs.existsSync(path.join(root, d))) && fs.existsSync(path.join(root, 'workflows/img2img.api.json')), 'init: 작업 폴더·워크플로');
    const st = jsonOf(await cli(['status', '--json'])); check(st && st.server.ok && st.server.vramTotalMB > 4000, 'status: GPU 정보');
    const md = await cli(['models']); check(md.code === 0 && /★ DreamShaper_8/.test(md.out), 'models: 설정 모델 확인');
    // 기본은 dry-run: 서버에 아무것도 보내지 않음
    const before = M.submits.length;
    const dry = jsonOf(await cli(['slimes', '--json']));
    check(dry && dry.mode === 'dry-run' && M.submits.length === before && dry.results.length === 9, 'slimes 기본은 dry-run (제출 0)');
    const gate = await cli(['batch', '--type', 'monster', '--execute']);
    check(gate.code === 4 && M.submits.length === before, '슬라임 승인 전 일괄 생성 거부 (품질 게이트)');
    // 실제 시범 실행 (mock)
    const run = jsonOf(await cli(['slimes', '--execute', '--json']));
    check(run && run.summary.generated === 9, '슬라임 시범: 기본 1 + 색 변형 4 + img2img 변형 4 = 9 생성: ' + JSON.stringify(run && run.summary));
    check(M.submits.length === before + 5, `ComfyUI 제출은 5번 (색 변형은 서버 없이) (${M.submits.length - before})`);
    const S = new State(path.join(root, 'state'));
    const base = S.get('mon.slime'), at = S.attempt('mon.slime');
    check(base.reviewStatus === 'pending-review' && at.method === 'txt2img' && at.seed === REG.readRegistry().assets.find(a => a.assetId === 'mon.slime').seed, '기본 슬라임: 기준 이미지 없으면 txt2img, 레지스트리 시드');
    const img = PNG.decode(fs.readFileSync(at.processedPath));
    check(img.width === 320 && img.height === 320 && IO.validateAlpha(img).ok, '가공본 320×320 투명 PNG');
    const mimg = PNG.decode(fs.readFileSync(at.mobilePath)); check(mimg.width === 160 && mimg.height === 160, '휴대폰용 절반 크기(-m) 160×160');
    check(at.checksum === IO.sha256(fs.readFileSync(at.processedPath)) && at.fileSize === fs.statSync(at.processedPath).size, '체크섬·파일 크기 기록');
    check(fs.existsSync(at.rawPath) && fs.existsSync(at.rawPath.replace('-raw.png', '.json')) && fs.existsSync(at.rawPath.replace('-raw.png', '.workflow.json')), '원본·메타·워크플로 기록 보관');
    const lava = S.get('mon.lavaSlime');
    const methods = lava.attempts.map(x => x.method + (x.variant ? '-v' : ''));
    check(methods.includes('recolor') && methods.includes('img2img-v'), '화염 슬라임: 색 변형과 img2img 변형 둘 다: ' + methods);
    const v = lava.attempts.find(x => x.variant);
    check(v.denoise >= 0.4 && v.denoise <= 0.55, `변형 denoise 0.40~0.55 (${v.denoise})`);
    const wf = JSON.parse(fs.readFileSync(v.rawPath.replace('-raw.png', '.workflow.json')));
    const ks = Object.values(wf).find(n => n.class_type === 'KSampler'), li = Object.values(wf).find(n => n.class_type === 'LoadImage');
    check(ks.inputs.steps === 24 && ks.inputs.cfg === 6 && ks.inputs.sampler_name === 'dpmpp_2m' && ks.inputs.scheduler === 'karras' && /^brainpark\/bp-[0-9a-f]{12}\.png$/.test(li.inputs.image), 'img2img: 업로드한 기준 이미지·생성 조건');
    const rcp = PNG.decode(fs.readFileSync(lava.attempts.find(x => x.method === 'recolor').processedPath));
    check(IO.dominantHue(rcp) && Math.abs(IO.dominantHue(rcp).h * 360 - 21) < 20, '색 변형 결과가 화염색');
    // 중복 생성 방지
    const n2 = M.submits.length;
    const again = jsonOf(await cli(['generate', 'mon.slime', '--json']));
    check(again.results[0].result === 'skipped' && M.submits.length === n2, '검수 대기 결과가 있으면 다시 만들지 않음');
    const again2 = jsonOf(await cli(['slimes', '--execute', '--json']));
    check(again2.summary.skipped === 9 && M.submits.length === n2, '시범 다시 실행해도 중복 생성 없음');
    // 잠금: 동시에 하나만
    fs.writeFileSync(S.lockFile, JSON.stringify({ pid: process.ppid, at: new Date().toISOString() }));
    const busy = await cli(['generate', 'mon.goblin']);
    check(/동시에 하나만|실행 중/.test(busy.out) && !new State(path.join(root, 'state')).get('mon.goblin'), '다른 생성 작업 실행 중이면 거부'); fs.unlinkSync(S.lockFile);
    // 검수: 승인 → approved 폴더, 반려, 재생성
    const ap = await cli(['review', 'approve', 'mon.lavaSlime', '--attempt', lava.attempts.find(x => x.method === 'recolor').attemptId]);
    const apPath = path.join(root, 'approved/monsters/mon-lava-slime.png');
    check(ap.code === 0 && fs.existsSync(apPath) && fs.existsSync(apPath.replace('.png', '.json')), '승인 → approved/monsters/mon-lava-slime.png');
    await cli(['review', 'approve', 'mon.slime']);
    await cli(['review', 'approve', 'trial.slime.poison']);
    await cli(['review', 'reject', 'mon.snowSlime', '--reason', '눈이 흐림']);
    check(new State(path.join(root, 'state')).get('mon.snowSlime').reviewStatus === 'rejected', '반려 기록');
    // 설치: 기본은 미리 보기, 라이선스 확인 전 AI 생성본은 막고, 기존 파일은 덮어쓰지 않음
    const pv = jsonOf(await cli(['install', '--json']));
    const byId = Object.fromEntries(pv.results.map(x => [x.assetId, x]));
    check(byId['mon.lavaSlime'].result === 'would-install' && byId['mon.slime'].result === 'blocked' && byId['trial.slime.poison'].result === 'skipped', '설치 미리 보기: 색 변형본 가능 / 라이선스 미확인 AI본 차단 / 독 슬라임 제외: ' + JSON.stringify(byId));
    check(!fs.existsSync(path.join(fakeRepo, 'assets/monsters/mon-lava-slime.png')), '미리 보기는 파일을 바꾸지 않음');
    const ex = jsonOf(await cli(['install', '--execute', '--accept-license', '--json']));
    check(fs.existsSync(path.join(fakeRepo, 'assets/monsters/mon-lava-slime.png')) && /mon-lava-slime/.test(fs.readFileSync(path.join(fakeRepo, 'assets/present.js'), 'utf8')), '설치 → assets/monsters + present.js 갱신');
    check(fs.existsSync(path.join(fakeRepo, 'assets/monsters/mon-lava-slime-m.png')) && /"mon.lavaSlime":\{"m":"assets\/monsters\/mon-lava-slime-m.png/.test(fs.readFileSync(path.join(fakeRepo, 'assets/present.js'), 'utf8')), '휴대폰용 그림도 설치·등록');
    check(ex && /문제 없음|1\d*장|2장/.test(ex.assetsTool || ''), 'tools/assets.js 검사 통과: ' + (ex && ex.assetsTool || '').split('\n')[0]);
    const existing = path.join(fakeRepo, 'assets/monsters/mon-slime.png'); fs.writeFileSync(existing, PNG.encode(PNG.create(320, 320)));
    const before2 = fs.readFileSync(existing);
    const ow = jsonOf(await cli(['install', '--execute', '--accept-license', '--json']));
    check(Buffer.compare(before2, fs.readFileSync(existing)) === 0 && ow.results.find(x => x.assetId === 'mon.slime').result === 'skipped', '기존 게임 그림은 덮어쓰지 않음 (--overwrite 필요)');
    // 오류·재시도: 생성 실패 → 오류 기록 → retry
    M.failNext = 1;
    const bad = jsonOf(await cli(['generate', 'mon.goblin', '--json']));
    const sg = new State(path.join(root, 'state')).get('mon.goblin');
    check(bad.results[0].code === 'EXECUTION_ERROR' && sg.generationStatus === 'error' && fs.readFileSync(path.join(root, 'state/errors.log'), 'utf8').includes('EXECUTION_ERROR'), '생성 실패 → 오류 상태·errors.log');
    const rdry = jsonOf(await cli(['retry', '--json'])); check(rdry.mode === 'dry-run', 'retry 기본은 dry-run');
    const rr = jsonOf(await cli(['retry', '--execute', '--json']));
    check(rr.summary.generated === 1 && new State(path.join(root, 'state')).get('mon.goblin').generationStatus === 'generated', 'retry --execute로 다시 생성');
    // 메모리 부족: /free 후 같은 시드로 한 번만 다시
    M.oomNext = 1; const f0 = M.frees;
    const oom = jsonOf(await cli(['generate', 'mon.mushroom', '--json']));
    const om = new State(path.join(root, 'state')).attempt('mon.mushroom');
    check(oom.results[0].result === 'generated' && M.frees === f0 + 1 && om.oomRetryOf, 'OOM → /free → 한 번 다시 → 성공');
    M.oomNext = 2;
    const oom2 = jsonOf(await cli(['generate', 'mon.boar', '--json']));
    check(oom2.results[0].code === 'OOM', 'OOM이 계속되면 오류로 멈춤 (무한 재시도 없음)');
    // 응답 못 받은 작업: 다음 실행이 서버 기록에서 결과를 가져오고 다시 제출하지 않음
    M.dropSubmit = true;
    const lost = jsonOf(await cli(['generate', 'mon.wolf', '--json']));
    check(lost.results[0].code === 'SUBMIT_UNCONFIRMED', '제출 확인 불가 → 오류');
    const inflight = new State(path.join(root, 'state')).get('mon.wolf').inflight;
    check(inflight && inflight.promptId, '제출 전에 prompt_id 기록');
    M.dropSubmit = false;
    // 서버가 실제로는 받았던 경우를 흉내: 같은 prompt_id로 작업을 넣어 둔다
    const g0 = JSON.parse(fs.readFileSync(path.join(root, 'generated/monsters/mon-wolf', `${inflight.attemptId}.workflow.json`)));
    M.jobs.set(inflight.promptId, { prompt: g0, state: 'pending' }); M.order.push(inflight.promptId);
    const n3 = M.submits.length;
    const rec = jsonOf(await cli(['retry', '--execute', '--json']));
    const wolf = new State(path.join(root, 'state')).get('mon.wolf');
    check(rec.results.find(x => x.assetId === 'mon.wolf').result === 'generated' && M.submits.length === n3 + (rec.results.length - 1) && !wolf.inflight, `retry가 서버의 기존 작업을 찾아 결과를 받음 (중복 제출 없음)`);
    // 모델 누락: 일괄 작업이 첫 항목에서 멈춤
    M.models = ['other.safetensors'];
    const mm = jsonOf(await cli(['generate', 'mon.bee', '--json']));
    check(mm.stopped === 'MODEL_MISSING' && /체크포인트/.test(mm.results[0].error), '모델 누락 → MODEL_MISSING으로 멈춤');
    const mo = await cli(['models']); check(mo.code === 3 && /없음/.test(mo.out), 'models: 설정 모델 없음 안내');
    M.models = ['DreamShaper_8_pruned.safetensors'];
    // 일시 중단·재개
    const S2 = new State(path.join(root, 'state'));
    S2.pause('test'); const nP = M.submits.length;
    const ps = jsonOf(await cli(['batch', '--ids', 'mon.hobgoblin,mon.treant,mon.orc', '--execute', '--json']));
    check(ps.stopped === 'paused' && ps.pending === 3 && M.submits.length === nP, '일시 중단 상태면 시작하지 않음');
    const rs = jsonOf(await cli(['resume', '--json'])); check(rs.pending === 3, 'resume(미리 보기): 남은 3개');
    const rs2 = jsonOf(await cli(['resume', '--execute', '--json']));
    check(rs2.summary.generated === 3 && !new State(path.join(root, 'state')).readBatch(), 'resume --execute로 이어서 완료');
    // 실행 중 일시 중단: 첫 작업 뒤 PAUSE
    const PL = require('../tools/ai-assets/pipeline');
    const cfg = config.load(); const ctx = { cfg, state: new State(cfg.stateDir), client: new ComfyClient({ url: srv.url, client: cfg.client }), registry: new Map(REG.readRegistry().assets.map(a => [a.assetId, a])), log: m => { if (/generated/.test(m) && !ctx.pausedOnce) { ctx.pausedOnce = true; ctx.state.pause(); } } };
    const half = await PL.runBatch(ctx, ['mon.imp', 'mon.darkBat', 'mon.caveBat'].map(id => ({ assetId: id, opts: {} })), {});
    check(half.stopped === 'paused' && half.summary.generated === 1 && half.pending === 2, `실행 중 일시 중단 → 지금 작업만 끝내고 멈춤 (${JSON.stringify(half.summary)}, 남음 ${half.pending})`);
    ctx.state.resume();
    const rest = await PL.runBatch(ctx, [], { resumeBatch: ctx.state.readBatch() });
    check(rest.summary.generated === 2, '이어서 나머지 2개: ' + JSON.stringify(rest.summary) + JSON.stringify(rest.results.map(r=>r.reason||r.error)));
    // 리포트
    const rp = await cli(['report']); check(/마지막 리포트/.test(rp.out), '리포트 확인');
    const repFiles = fs.readdirSync(path.join(root, 'state/reports')); check(repFiles.length >= 5, 'JSON 리포트 파일 저장');
    const one = JSON.parse(fs.readFileSync(path.join(root, 'state/reports', repFiles.find(f => !f.includes('dry'))), 'utf8'));
    check(one.summary && Array.isArray(one.results) && one.comfyUrl === srv.url, '리포트 형식');
    // 일괄 생성 제한: 품질 게이트 통과 뒤에도 기본 5개까지
    const lim = jsonOf(await cli(['batch', '--type', 'monster', '--json']));
    check(lim.mode === 'dry-run' && lim.results.length === 5, '일괄 기본 dry-run·최대 5개');
    // 검수 화면
    const RS = require('../tools/ai-assets/review-server');
    const rsrv = await RS.serve(ctx, { port: 0 });
    const port = rsrv.address().port;
    const get = (p, h = {}) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port, path: p, headers: h }, r => { let b = ''; r.on('data', c => b += c); r.on('end', () => ok({ s: r.statusCode, b })); }).on('error', no));
    const pg = await get('/'); check(pg.s === 200 && /그래픽 검수/.test(pg.b), '검수 화면 열림');
    const sj = JSON.parse((await get('/api/state')).b);
    const sl = sj.assets.find(a => a.assetId === 'mon.lavaSlime');
    check(sl.attempts.length === 2 && sl.attempts.every(x => x.raw && x.processed) && sl.approved, '원본·가공본·승인본 비교 데이터');
    const im = await get(sl.attempts[0].processed); check(im.s === 200, '이미지 제공');
    const evil = await get('/', { Host: 'evil.example.com' }); check(evil.s === 403, '다른 Host 헤더 거부 (DNS 리바인딩 방지)');
    const post = (p, body, h = {}) => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port, path: p, method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h) }, r => { let b = ''; r.on('data', c => b += c); r.on('end', () => ok({ s: r.statusCode, b })); }); q.on('error', no); q.end(JSON.stringify(body)); });
    check((await post('/api/regenerate', { assetId: 'mon.snowSlime' })).s === 403, '검수 동작은 전용 헤더 필요');
    const rg = await post('/api/regenerate', { assetId: 'mon.snowSlime' }, { 'X-BP-Review': '1' });
    check(rg.s === 200 && new State(path.join(root, 'state')).get('mon.snowSlime').reviewStatus === 'regenerate', '재생성 요청');
    await closeSrv(rsrv);
    let thr = ''; try { await RS.serve(ctx, { host: '0.0.0.0', port: 0 }); } catch (e) { thr = e.message; } check(/127\.0\.0\.1/.test(thr), '검수 화면은 0.0.0.0으로 열지 않음');
    // 재생성 요청 → retry는 새 시드
    const s0 = new State(path.join(root, 'state')).get('mon.snowSlime');
    const seeds0 = s0.attempts.filter(x => x.method === 'img2img').map(x => x.seed);
    await cli(['retry', '--execute']);
    const s1 = new State(path.join(root, 'state')).get('mon.snowSlime');
    const newAtt = s1.attempts[s1.attempts.length - 1];
    check(s1.attempts.length > s0.attempts.length && !seeds0.includes(newAtt.seed), `재생성은 새 시드 (${seeds0} → ${newAtt.seed})`);
  }
  await closeSrv(srv);

  // ---------- 보안: Git 제외 ----------
  {
    const gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
    check(/config\.local\.json/.test(gi) && /\*\.safetensors/.test(gi) && /\.ai-work/.test(gi), '.gitignore: 개인 설정·모델·작업 파일 제외');
    const src = fs.readdirSync(path.join(ROOT, 'tools/ai-assets')).filter(f => /\.(js|json)$/.test(f)).map(f => fs.readFileSync(path.join(ROOT, 'tools/ai-assets', f), 'utf8')).join('\n');
    check(!/api\.openai|anthropic\.com|replicate\.com|stability\.ai|https:\/\/api\./i.test(src), '외부 AI 서비스 주소 없음');
    check(!/C:\\\\Users\\\\user/.test(src), '개인 경로를 코드에 넣지 않음');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  done('ai-assets');
})().catch(e => { console.error(e); process.exitCode = 1; });
