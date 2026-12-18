// Phase 20: AI 파이프라인 결과가 게임에 연결되는지 (저장소를 임시 폴더에 복사해서 검사, 저장소 파일은 바꾸지 않음)
//   (1) 파이프라인 후처리 결과(투명 PNG + 휴대폰용 -m)를 승인→설치 경로로 넣고 tools/assets.js 실행 → present.js에 등록
//   (2) 전투 그리기: 몬스터 ID(mon.<look>)로 그림을 찾아 아래 가운데(발) 기준으로 그림, 피격 때 깜빡임
//   (3) 그림 파일이 없거나 못 불러오면 원래 임시 그림(캔버스)으로 그리고 게임이 멈추지 않음
//   (4) ComfyUI 없이 게임이 동작 (게임 페이지가 8188 포트·AI 도구 파일을 요청하지 않음)
'use strict';
const { chromium } = require('playwright');
const { serve, newApp, check, done, ROOT } = require('./_util');
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const PNG = require('../tools/ai-assets/png');
const IO = require('../tools/ai-assets/image-ops');
const mock = require('./mock-comfy');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-aigame-'));
  for (const f of ['index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'sw.js', 'online', 'learn', 'rpg', 'rpg2', 'assets', 'tools']) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
  // 파이프라인과 같은 후처리: 흰 배경 원본 → 배경 제거 → 320×320 아래 기준 → 휴대폰용 절반
  const raw = { width: 512, height: 512, data: mock.slimePicture(512, 512) };
  const n = IO.normalize(IO.removeBackground(raw).image, { width: 320, height: 320, anchor: 'bottom' }).image;
  fs.mkdirSync(path.join(tmp, 'assets/monsters'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'assets/monsters/mon-slime.png'), PNG.encode(n));
  fs.writeFileSync(path.join(tmp, 'assets/monsters/mon-slime-m.png'), PNG.encode(IO.resize(n, 160, 160)));
  fs.writeFileSync(path.join(tmp, 'assets/monsters/mon-lava-slime.png'), PNG.encode(n)); // 나중에 지워서 불러오기 실패 확인
  const out = execFileSync('node', [path.join(tmp, 'tools/assets.js')], { env: { ...process.env, BP_ROOT: tmp } }).toString();
  check(/문제 없음/.test(out), 'tools/assets.js 검사 통과: ' + out.split('\n').slice(0, 3).join(' / '));
  const pj = fs.readFileSync(path.join(tmp, 'assets/present.js'), 'utf8');
  check(/"mon.slime":"assets\/monsters\/mon-slime.png\?v=/.test(pj) && /"mon.slime":\{"m":"assets\/monsters\/mon-slime-m.png/.test(pj), 'present.js 등록 (기본 + 휴대폰용)');
  fs.unlinkSync(path.join(tmp, 'assets/monsters/mon-lava-slime.png'));

  const port = 8796, srv = await serve(port, tmp), b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 900, height: 1000 }, serviceWorkers: 'block' });
    const reqs = [], miss = []; ctx.on('request', q => reqs.push(q.url())); ctx.on('response', r => { if (r.status() === 404) miss.push(r.url().split('/').pop().split('?')[0]); });
    const { p, errs } = await newApp(b, port, { ctx });
    await p.waitForTimeout(800);
    const r = await p.evaluate(async () => {
      const T = window.__bpT, slime = T.MONSTERS.find(m => m && m.look === 'slime'), lava = T.MONSTERS.find(m => m && m.look === 'lavaSlime');
      await BP_LOAD.want(['mon.slime', 'mon.lavaSlime'], 'high');
      const draw = (m, o) => { const cv = document.createElement('canvas'); cv.width = cv.height = 200; const c = cv.getContext('2d'); c.translate(100, 190); T.drawMon(c, m, Object.assign({ t: 0, mode: 'idle', k: 0, flash: 0 }, o)); return c; };
      const px = (c, x, y) => [...c.getImageData(x, y, 1, 1).data];
      const c1 = draw(slime, {}), c2 = draw(slime, { flash: 0.05 }), c3 = draw(lava, {});
      // 그림 범위: 아래 가운데(100,190)가 발. 그림 위쪽(몸 밖)은 투명, 몸 가운데는 슬라임 색
      const lum = a => a[0] + a[1] + a[2];
      return { loaded: !!BP_LOAD.get('mon.slime'), top: px(c1, 100, 40)[3], body: px(c1, 100, 160), bodyFlash: px(c2, 100, 160), lavaAlpha: px(c3, 100, 165)[3], fail: window.BP_ASSET_FAIL || [], brighter: lum(px(c2, 100, 160)) > lum(px(c1, 100, 160)) };
    });
    check(r.loaded, '몬스터 ID(mon.slime)로 그림 불러오기');
    check(r.top === 0 && r.body[3] === 255 && r.body[1] > 150 && r.body[0] < 150, `그림 사용: 위는 투명·몸은 초록 (${r.body})`);
    check(r.brighter, `피격 깜빡임이 그림에도 보임 (${r.body} → ${r.bodyFlash})`);
    check(r.fail.includes('mon.lavaSlime') && r.lavaAlpha > 0, '파일이 없으면 기록하고 임시 그림(캔버스)으로 그림');
    // 전투 한 판: 슬라임 단계(2단계)에서 그림이 있는 채로 대기 → 빗나감(피격·반격) → 처치(사망 연출)까지 오류 없음
    const waitPhase = async (ph, n = 250) => { for (let i = 0; i < n; i++) { if (await p.evaluate(ph => window.__bpB && __bpB.phase === ph, ph)) return true; await p.waitForTimeout(60); } return false; };
    await p.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.remove()); BP.rpgInit(); BP.S.rpg.cls = BP.S.rpg.cls || 'sword'; BP.S.rpg.opt = Object.assign({}, BP.S.rpg.opt, { calc: false }); __bpT.go(() => __bpT.battle(2, true)); });
    check(await waitPhase('pick'), '슬라임 전투 시작');
    if (process.env.BP_SHOT) await p.screenshot({ path: process.env.BP_SHOT });
    const hp = await p.evaluate(() => __bpB.hp);
    const wrong = hp > 1 ? 1 : 2;
    await p.evaluate(() => { __bpB.pick = []; __bpB.pickM = []; });
    await p.click(`.sk[data-v="${wrong}"][data-m="1"]`); await p.click('#atk');
    const phs = []; for (let i = 0; i < 60; i++) { const ph = await p.evaluate(() => __bpB.phase); if (phs[phs.length - 1] !== ph) phs.push(ph); await p.waitForTimeout(60); }
    check(phs[phs.length - 1] === 'pick' && phs.length > 1, '빗나감 → 피격·반격 뒤 다시 고르기: ' + phs.join('→'));
    await p.evaluate(() => { __bpB.hp = 1; __bpB.pick = []; __bpB.pickM = []; });
    await p.click('.sk[data-v="1"][data-m="1"]'); await p.click('#atk');
    let over = false; for (let i = 0; i < 250 && !over; i++) { over = await p.evaluate(() => __bpB.phase === 'over'); if (!over) await p.waitForTimeout(60); }
    check(over, '처치 → 사망 연출 → 전투 끝');
    check(!reqs.some(u => /:8188|\/tools\//.test(u)), 'ComfyUI·AI 도구 파일을 요청하지 않음 (게임은 ComfyUI 없이 동작)');
    // 일부러 지운 mon-lava-slime.png 의 404만 있어야 함
    check(miss.length && miss.every(f => f === 'mon-lava-slime.png'), '404는 일부러 지운 파일뿐: ' + miss.join(','));
    const real = errs.filter(e => !/Failed to load resource: .*404/.test(e));
    check(!real.length, '페이지 오류 없음: ' + real.join(' | '));
  } finally { await b.close(); srv.kill(); await new Promise(r=>{if(!srv||srv.exitCode!==null||srv.signalCode)return r();srv.once('exit',r);setTimeout(r,5000)});/* Windows: 꺼진 서버가 폴더를 놓은 뒤 지움 */fs.rmSync(tmp, { recursive: true, force: true }); }
  done('ai-game');
})().catch(e => { console.error(e); process.exitCode = 1; });
