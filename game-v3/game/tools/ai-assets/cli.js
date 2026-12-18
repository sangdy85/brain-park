#!/usr/bin/env node
// Brain Park AI 그래픽 에셋 CLI (로컬 ComfyUI 전용, 유료·외부 AI 서비스 호출 없음)
// 사용법: node tools/ai-assets/cli.js <명령> [옵션]   (자세한 설명: tools/ai-assets/README.md)
'use strict';
const fs = require('fs'), path = require('path');
const config = require('./config');
const { ComfyClient } = require('./comfy-client');
const { State, displayStatus, LABEL } = require('./state');
const REG = require('./registry');
const PL = require('./pipeline');

const HELP = `Brain Park AI 그래픽 에셋 도구 (로컬 ComfyUI ${'http://127.0.0.1:8188'})

  init                         작업 폴더 만들기 (workflows·references·generated·approved·state) + 기본 워크플로 복사
  status                       ComfyUI 연결·GPU·큐 상태, 진행 중 일괄 작업·일시 중단 여부
  models                       설치된 체크포인트 목록, 설정한 모델 확인, 라이선스 기록
  list [--type T] [--status S] 생성 대상 목록 (T: monster boss equipment consumable pet material skill-effect stage-background hero building)
  missing [--type T]           게임에도 없고 승인본도 없는 에셋
  registry [--write|--check]   게임 데이터에서 레지스트리 다시 만들기 / 최신인지 검사
  generate <assetId> [옵션]    에셋 하나 생성 (--dry-run 으로 계획만)
      --method auto|txt2img|img2img|recolor  --seed N  --new-seed  --denoise D  --variant  --from <assetId>  --color #hex  --force
  slimes [--execute]           슬라임 시범 5종 (기본→화염·냉기·독·암흑). 색 변형과 img2img(denoise 0.40~0.55)를 함께 만들어 비교
      --methods recolor,img2img  --denoise 0.45
  batch (--type T | --ids a,b) [--limit N] [--execute] [--skip-quality-gate]
                               일괄 생성. --execute 없으면 dry-run. 슬라임 시범 승인 전에는 거부
  retry [--execute]            오류 난 작업 다시 (응답을 못 받은 작업은 서버 기록부터 확인)
  pause | resume [--execute]   일괄 작업 일시 중단 / 이어 하기
  review list | approve <id> [--attempt A] | reject <id> [--reason R] | regenerate <id> | serve [--port 8190]
  install [--execute] [--overwrite] [--accept-license]
                               승인된 그림만 게임 assets 폴더로 복사 (기본은 미리 보기). 이후 tools/assets.js 자동 실행
  report                       마지막 리포트 경로와 요약

공통 옵션: --url http://127.0.0.1:8188  --root <작업 폴더>  --json (결과를 JSON으로)
설정: 환경변수 BP_COMFY_URL, BP_AI_ROOT 등 또는 tools/ai-assets/config.local.json (config.example.json 참고)`;

// 값이 없는 플래그 (뒤 단어를 값으로 먹지 않게)
const FLAGS = new Set(['execute', 'dry-run', 'force', 'json', 'variant', 'new-seed', 'overwrite', 'accept-license', 'skip-quality-gate', 'write', 'check', 'all', 'help']);
function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const [k, v] = a.slice(2).split(/=(.*)/s);
    const key = k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (v !== undefined) o[key] = v;
    else if (!FLAGS.has(k) && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) o[key] = argv[++i];
    else o[key] = true;
  }
  return o;
}

function context(o) {
  const over = {}; if (o.url) over.comfyUrl = o.url; if (o.root) over.root = o.root;
  const cfg = config.load(over);
  const state = new State(cfg.stateDir);
  const client = new ComfyClient({ url: cfg.comfyUrl, client: cfg.client, errorLog: state.errorLog });
  const R = REG.readRegistry();
  const registry = new Map(R.assets.map(a => [a.assetId, a]));
  let stop = false;
  return { cfg, state, client, registry, trial: R.slimeTrial, R, log: m => { if (!o.json) console.log('  ' + m); }, stopRequested: () => stop, requestStop: () => { stop = true; } };
}

const out = (o, obj, text) => { if (o.json) console.log(JSON.stringify(obj, null, 1)); else console.log(text != null ? text : JSON.stringify(obj, null, 1)); };
const table = rows => rows.map(r => r.join('  ')).join('\n');

async function main(argv) {
  const o = parseArgs(argv);
  const cmd = o._[0];
  if (!cmd || cmd === 'help' || o.help) { console.log(HELP); return 0; }

  if (cmd === 'registry') {
    const built = REG.build();
    if (built.problems.length) console.error('레지스트리 문제:\n  ' + built.problems.join('\n  '));
    if (o.write) { REG.writeRegistry(built); out(o, { written: REG.REGISTRY_FILE, count: built.count }, `레지스트리 저장: ${built.count}개 (${JSON.stringify(built.countsByType)})`); return built.problems.length ? 1 : 0; }
    const cur = fs.existsSync(REG.REGISTRY_FILE) ? REG.readRegistry() : null;
    const same = cur && REG.stable(cur) === REG.stable(JSON.parse(JSON.stringify(built)));
    out(o, { upToDate: !!same, count: built.count, countsByType: built.countsByType, slimeTrial: built.slimeTrial },
      same ? `레지스트리 최신: ${built.count}개` : '레지스트리가 게임 데이터와 달라요 → node tools/ai-assets/cli.js registry --write');
    return same && !built.problems.length ? 0 : 1;
  }

  const ctx = context(o);
  const { cfg, state, client } = ctx;

  if (cmd === 'init') {
    config.ensureDirs(cfg);
    for (const f of fs.readdirSync(config.BUILTIN_WORKFLOWS)) { const d = path.join(cfg.workflowsDir, f); if (!fs.existsSync(d)) fs.copyFileSync(path.join(config.BUILTIN_WORKFLOWS, f), d); }
    for (const sub of ['monsters', 'items', 'pets', 'materials']) fs.mkdirSync(path.join(cfg.referencesDir, sub), { recursive: true });
    out(o, { root: cfg.root, dirs: [cfg.workflowsDir, cfg.referencesDir, cfg.generatedDir, cfg.approvedDir, cfg.stateDir] },
      `작업 폴더 준비 완료: ${cfg.root}\n  기준 이미지는 몬스터 종류별로 ${path.join(cfg.referencesDir, 'monsters')}\\<base>.png (예: slime.png, goblin.png)에 넣어 주세요`);
    return 0;
  }

  if (cmd === 'status') {
    const h = await client.health();
    let q = null; if (h.ok) { try { const r = await client.queue(); q = { running: (r.queue_running || []).length, pending: (r.queue_pending || []).length }; } catch (e) { q = { error: e.message }; } }
    const b = state.readBatch();
    const res = { comfyUrl: cfg.comfyUrl, server: h.ok ? { ok: true, version: h.version, device: h.device, vramTotalMB: h.vramTotal && Math.round(h.vramTotal / 2 ** 20), vramFreeMB: h.vramFree && Math.round(h.vramFree / 2 ** 20), ramFreeMB: h.ramFree && Math.round(h.ramFree / 2 ** 20) } : { ok: false, code: h.code, error: h.error },
      queue: q, paused: state.paused(), batch: b ? { batchId: b.batchId, pending: b.items.filter(x => x.status === 'pending').length, total: b.items.length } : null, root: cfg.root };
    out(o, res, h.ok ? `ComfyUI 연결됨 ${cfg.comfyUrl} (v${h.version || '?'}, ${h.device || '?'}, VRAM ${res.server.vramFreeMB}/${res.server.vramTotalMB}MB)\n  큐: 실행 ${q && q.running} · 대기 ${q && q.pending}\n  일시 중단: ${res.paused ? '예' : '아니요'}${b ? `\n  진행 중 일괄 작업 ${b.batchId}: 남은 ${res.batch.pending}/${res.batch.total}` : ''}`
      : `ComfyUI에 연결할 수 없어요 (${cfg.comfyUrl}): ${h.error}\n  ComfyUI를 켜고(run_nvidia_gpu.bat) 다시 시도해 주세요.`);
    return h.ok ? 0 : 2;
  }

  if (cmd === 'models') {
    const lic = REG.models().checkpoints;
    let list = null, err = null;
    try { list = await client.listCheckpoints(); } catch (e) { err = e; }
    const has = list ? list.includes(cfg.checkpoint) : null;
    const res = { configured: cfg.checkpoint, installed: list, configuredInstalled: has, licenses: lic, error: err && err.message };
    out(o, res, err ? `모델 목록을 못 읽었어요: ${err.message}` : `설치된 체크포인트 ${list.length}개:\n${list.map(x => `  ${x === cfg.checkpoint ? '★' : ' '} ${x}`).join('\n')}\n설정한 모델 ${cfg.checkpoint}: ${has ? '있음' : '없음 → models/checkpoints 폴더 확인'}\n라이선스 기록: ${lic.map(x => `${x.file} → ${x.commercialUse}`).join(', ')}`);
    return err ? 2 : has ? 0 : 3;
  }

  if (cmd === 'list' || cmd === 'missing') {
    let rows = PL.statusRows(ctx, { type: o.type, status: o.status });
    if (cmd === 'missing') rows = rows.filter(r => !r.inGame && r.status !== 'approved' && ctx.registry.get(r.assetId).install);
    out(o, rows, table(rows.map(r => [r.assetId.padEnd(26), r.assetType.padEnd(16), (r.gameEntityId || '-').padEnd(16), (LABEL[r.status] || r.status).padEnd(6), r.inGame ? '게임에 있음' : '', r.name])) + `\n${rows.length}개`);
    return 0;
  }

  const asset = id => { const a = ctx.registry.get(id); if (!a) throw new Error(`레지스트리에 없는 에셋 ID: ${id} (list 명령으로 확인)`); return a; };
  if (!process.listenerCount('SIGINT')) process.on('SIGINT', () => { if (ctx.stopRequested()) process.exit(130); ctx.requestStop(); console.error('\n멈춤 요청: 지금 작업을 끝낸 뒤 멈춰요 (한 번 더 누르면 바로 종료)'); });

  const withLock = async fn => { const un = state.lock(); try { return await fn(); } finally { un(); } };
  const printReport = rep => out(o, rep, `${rep.mode === 'dry-run' ? '[dry-run] ' : ''}결과: ${JSON.stringify(rep.summary)}${rep.stopped ? `  (멈춤: ${rep.stopped})` : ''}${rep.pending ? `  남은 작업 ${rep.pending}개 → resume --execute` : ''}\n리포트: ${rep.reportPath}\n` +
    rep.results.map(r => `  ${r.assetId}: ${r.result}${r.reason ? ` - ${r.reason}` : ''}${r.error ? ` - ${r.error}` : ''}${r.processedPath ? ` → ${r.processedPath}` : ''}`).join('\n'));

  if (cmd === 'generate') {
    const a = asset(o._[1] || '');
    const opts = { method: o.method, seed: o.seed, denoise: o.denoise, variant: !!o.variant, newSeed: !!o.newSeed, force: !!o.force, from: o.from, color: o.color };
    if (o.method === 'img2img' && o.variant && o.from) { opts.sourceFrom = o.from; }
    const rep = await (o.dryRun ? PL.runBatch(ctx, [{ assetId: a.assetId, opts }], { dryRun: true }) : withLock(() => PL.runBatch(ctx, [{ assetId: a.assetId, opts }], {})));
    printReport(rep);
    return rep.results.some(r => r.result === 'error' || r.result === 'invalid') ? 1 : 0;
  }

  if (cmd === 'slimes') {
    const methods = String(o.methods || 'recolor,img2img').split(',');
    const items = [{ assetId: 'mon.slime', opts: { method: 'auto' } }];
    for (const t of ctx.trial) {
      if (t.assetId === 'mon.slime') continue;
      if (methods.includes('recolor')) items.push({ assetId: t.assetId, opts: { method: 'recolor', from: 'mon.slime' } });
      if (methods.includes('img2img')) items.push({ assetId: t.assetId, opts: { method: 'img2img', variant: true, sourceFrom: 'mon.slime', denoise: o.denoise } });
    }
    const dry = !o.execute;
    const rep = await (dry ? PL.runBatch(ctx, items, { dryRun: true }) : withLock(() => PL.runBatch(ctx, items, {})));
    printReport(rep);
    if (dry && !o.json) console.log('\n실제로 만들려면: node tools/ai-assets/cli.js slimes --execute');
    return rep.results.some(r => r.result === 'error') ? 1 : 0;
  }

  if (cmd === 'batch') {
    let ids = o.ids ? String(o.ids).split(',') : [];
    if (o.type) ids = [...ctx.registry.values()].filter(a => a.assetType === o.type && a.install).map(a => a.assetId);
    if (!ids.length) { console.error('대상이 없어요: --type 또는 --ids 를 주세요'); return 1; }
    ids.forEach(asset);
    const trialIds = new Set(ctx.trial.map(t => t.assetId));
    const approvedTrial = ctx.trial.filter(t => (state.get(t.assetId) || {}).reviewStatus === 'approved').length;
    if (ids.some(id => !trialIds.has(id)) && !approvedTrial && !o.skipQualityGate) {
      console.error('품질 검수 전이에요: 슬라임 시범 결과를 하나 이상 승인한 뒤에 일괄 생성을 할 수 있어요 (slimes → review serve). 정말 필요하면 --skip-quality-gate');
      return 4;
    }
    const limit = o.all ? Infinity : Number(o.limit || 5);
    if (ids.length > limit) { if (!o.json) console.log(`대상 ${ids.length}개 중 ${limit}개만 해요 (--limit N 또는 --all)`); ids = ids.slice(0, limit); }
    const items = ids.map(id => ({ assetId: id, opts: { method: o.method || 'auto', newSeed: !!o.newSeed } }));
    const rep = await (o.execute ? withLock(() => PL.runBatch(ctx, items, {})) : PL.runBatch(ctx, items, { dryRun: true }));
    printReport(rep);
    if (!o.execute && !o.json) console.log('\n실제로 만들려면 같은 명령에 --execute 를 붙여 주세요');
    return 0;
  }

  if (cmd === 'retry') {
    const ids = Object.entries(state.data.assets).filter(([, s]) => s.generationStatus === 'error' || s.reviewStatus === 'regenerate').map(([id]) => id).filter(id => ctx.registry.has(id));
    if (!ids.length) { out(o, { retried: 0 }, '다시 할 작업이 없어요'); return 0; }
    const items = ids.map(id => { const s = state.get(id), last = state.attempt(id) || {}; return { assetId: id, opts: { method: last.method === 'recolor' ? 'recolor' : (last.method || 'auto'), from: last.from, variant: !!last.variant, sourceFrom: last.variant ? 'mon.slime' : undefined, denoise: last.variant ? last.denoise : undefined, force: s.reviewStatus === 'regenerate' } }; });
    const rep = await (o.execute ? withLock(() => PL.runBatch(ctx, items, {})) : PL.runBatch(ctx, items, { dryRun: true }));
    printReport(rep);
    return 0;
  }

  if (cmd === 'pause') { state.pause(o.reason || ''); out(o, { paused: true }, '일시 중단 표시를 했어요. 실행 중인 일괄 작업은 지금 그림을 끝낸 뒤 멈춰요'); return 0; }
  if (cmd === 'resume') {
    state.resume();
    const b = state.readBatch();
    if (!b) { out(o, { resumed: false }, '일시 중단을 풀었어요. 이어 할 일괄 작업은 없어요'); return 0; }
    const pending = b.items.filter(x => x.status === 'pending').length;
    if (!o.execute) { out(o, { batchId: b.batchId, pending }, `일시 중단을 풀었어요. ${b.batchId}: 남은 ${pending}개 → 이어 하려면 resume --execute`); return 0; }
    const rep = await withLock(() => PL.runBatch(ctx, [], { resumeBatch: b }));
    printReport(rep); return 0;
  }

  if (cmd === 'review') {
    const sub = o._[1];
    if (sub === 'approve') { const r = PL.approve(ctx, asset(o._[2]).assetId, o.attempt); out(o, r, `승인: ${r.assetId} → ${r.approvedPath}`); return 0; }
    if (sub === 'reject') { PL.reject(ctx, asset(o._[2]).assetId, o.reason || ''); out(o, { rejected: o._[2] }, `반려: ${o._[2]}`); return 0; }
    if (sub === 'regenerate') { PL.requestRegenerate(ctx, asset(o._[2]).assetId, o.reason || ''); out(o, { regenerate: o._[2] }, `재생성 요청: ${o._[2]} (retry --execute 때 새 시드로 다시 만들어요)`); return 0; }
    if (sub === 'serve') {
      const port = Number(o.port || 8190);
      await require('./review-server').serve(ctx, { port });
      console.log(`검수 화면: http://127.0.0.1:${port}  (끝내려면 Ctrl+C)`);
      return new Promise(() => {});
    }
    const rows = PL.statusRows(ctx, {}).filter(r => r.attempts > 0);
    out(o, rows, table(rows.map(r => [r.assetId.padEnd(26), (LABEL[r.status] || r.status).padEnd(6), `시도 ${r.attempts}`, r.lastError || ''])) || '검수할 결과가 없어요');
    return 0;
  }

  if (cmd === 'install') {
    const r = PL.install(ctx, { execute: !!o.execute, overwrite: !!o.overwrite, acceptLicense: !!o.acceptLicense });
    out(o, r, (r.results.map(x => `  ${x.assetId}: ${x.result}${x.reason ? ` - ${x.reason}` : ''}${x.path ? ` → ${x.path}` : ''}`).join('\n') || '  승인된 그림이 없어요') + (o.execute ? '' : '\n(미리 보기) 실제로 복사하려면 --execute') + (r.assetsTool ? `\n${r.assetsTool}` : ''));
    return 0;
  }

  if (cmd === 'report') {
    const dir = path.join(cfg.stateDir, 'reports');
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort() : [];
    if (!files.length) { out(o, { reports: [] }, '리포트가 없어요'); return 0; }
    const last = path.join(dir, files[files.length - 1]), rep = JSON.parse(fs.readFileSync(last, 'utf8'));
    out(o, rep, `마지막 리포트: ${last}\n  ${rep.mode} ${JSON.stringify(rep.summary)}${rep.stopped ? ` 멈춤: ${rep.stopped}` : ''}`);
    return 0;
  }

  console.error(`알 수 없는 명령: ${cmd}\n\n${HELP}`);
  return 1;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(e => { console.error(`오류${e.code ? ` [${e.code}]` : ''}: ${e.message}`); process.exitCode = e.code === 'SERVER_DOWN' ? 2 : 1; });
}
module.exports = { main, parseArgs };
