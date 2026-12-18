#!/usr/bin/env node
/**
 * 캐릭터 사본(v3, git 아님) + 지도 사본(envB, 로컬 git)을 새 폴더 하나로 합친다. 원본 두 폴더는 읽기만 한다.
 *
 *   node merge-v3-envb.mjs --v3 D:\AI\BrainPark\v3\app --envb D:\AI\BrainPark\v3-envB\app --out D:\AI\BrainPark\v3-merged\app
 *        [--base f283728]   envB 첫 커밋(= v3 를 복사한 시점). 생략하면 envB 의 첫 커밋
 *        [--story D:\AI\BrainPark\v3-story\app]   오프닝(프롤로그) 사본도 얹기 (envB 저장소의 git worktree, 커밋 안 한 변경 포함)
 *        [--dry]            쓰지 않고 판단만 출력
 *
 * 다시 돌리면 out 폴더를 지우고 처음부터 다시 만든다 (그래서 v3·envB 가 그 뒤 바뀌어도 이 명령 하나로 다시 합친다).
 * out 폴더에 이 스크립트가 만든 표시(.merge-meta.json)가 없으면 지우지 않고 멈춘다.
 *
 * 규칙
 *  1. v3 현재 파일을 모두 복사한다 (.git 제외).
 *  2. envB 의 base→HEAD 변경 파일마다:
 *     - v3 쪽이 base 그대로(또는 없음)면 envB 것을 쓴다.
 *     - 두 쪽 내용이 같으면(줄끝 차이 무시) 그대로.
 *     - 캐릭터·그림 작업(A 트랙) 소유 파일(game/lab/art/c*, proto/js/v3/c숫자-*.js)은 v3 것을 쓴다.
 *       envB 는 이 파일들을 A 트랙에서 읽기 전용으로 복사해 왔을 뿐이다.
 *     - proto/index.html 은 v3 것에 envB 가 새로 넣은 줄(envb 스크립트 줄 등)만 같은 자리에 끼운다.
 *     - 그 밖의 두 쪽 모두 고친 글 파일은 3방향 병합(git merge-file). 충돌이 나면 그 파일 목록을 출력하고 실패로 끝난다
 *       (out 은 남겨 두며, 충돌 파일은 <<<<<<< 표시가 든 채로 .merge-conflict 확장자로 따로 둔다).
 *  3. --story 가 있으면 그 사본이 갈라진 지점(envB 와의 merge-base)부터 지금 작업 트리까지 바뀐 파일을 얹는다:
 *     합친 쪽에 없거나 갈라진 지점 그대로인 파일은 story 것, proto/index.html 은 story 가 넣은 태그만 끼움, 그 밖에 양쪽이 고친 파일은 충돌.
 *  4. 끝나면 out/.merge-meta.json 에 시점(v3 최신 수정 시각, envB HEAD), 파일별 판단을 남긴다.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
    return acc;
  }, []),
);
for (const k of ['v3', 'envb', 'out']) if (!args[k] || args[k] === true) die(`--${k} 가 필요합니다`);
const V3 = path.resolve(args.v3),
  ENVB = path.resolve(args.envb),
  OUT = path.resolve(args.out),
  DRY = !!args.dry;
if ([V3, ENVB].some((p) => OUT === p || OUT.startsWith(p + path.sep) || p.startsWith(OUT + path.sep))) die('out 은 v3·envB 와 겹치면 안 됩니다');

function die(m) {
  console.error('멈춤:', m);
  process.exit(2);
}
const git = (...a) => execFileSync('git', ['-C', ENVB, '-c', 'core.quotepath=off', ...a], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] });
const BASE = args.base && args.base !== true ? String(args.base) : git('rev-list', '--max-parents=0', 'HEAD').toString().trim().split('\n').pop();
const HEAD = git('rev-parse', 'HEAD').toString().trim();
const dirty = git('status', '--porcelain').toString().trim();
if (dirty) console.warn('주의: envB 작업 트리에 커밋 안 된 변경이 있습니다. 합치기는 커밋된 HEAD 기준입니다.\n' + dirty);
const blob = (rev, p) => {
  try {
    return git('cat-file', 'blob', `${rev}:${p}`);
  } catch {
    return null;
  }
};
const readOrNull = (p) => (fs.existsSync(p) ? fs.readFileSync(p) : null);
const TEXT = /\.(js|mjs|cjs|json|html|css|md|txt|svg)$/i;
const norm = (b, p) => (b && TEXT.test(p) ? b.toString('utf8').replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '') : b);
const same = (a, b, p) => (a === null || b === null ? a === b : TEXT.test(p) ? norm(a, p) === norm(b, p) : Buffer.compare(a, b) === 0);
const A_TRACK = (p) => /^game\/lab\/art\/c\d+\//.test(p) || /^proto\/js\/v3\/c\d+-[^/]+\.js$/.test(p);

// v3 최신 수정 시각 (시점 기록용) + 복사 목록
function walk(dir, rel = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.git') continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) walk(path.join(dir, e.name), r, out);
    else if (e.isFile()) out.push(r);
  }
  return out;
}
const v3Files = walk(V3);
const newest = (root, files) =>
  files.reduce(
    (m, f) => {
      const t = fs.statSync(path.join(root, f)).mtimeMs;
      return t > m.t ? { t, f } : m;
    },
    { t: 0, f: '' },
  );
const v3Newest = newest(V3, v3Files);

// envB 변경 목록
const changes = git('diff', '--name-status', '-z', '--no-renames', BASE, HEAD)
  .toString()
  .split('\0')
  .filter(Boolean)
  .reduce((acc, x, i, all) => (i % 2 === 0 ? acc.concat([[x, all[i + 1]]]) : acc), []);

const decisions = [];
const conflicts = [];
const plan = []; // [rel, Buffer|null(삭제)]
for (const [st, rel] of changes) {
  const base = blob(BASE, rel),
    theirs = st === 'D' ? null : blob(HEAD, rel),
    ours = readOrNull(path.join(V3, rel));
  let how, data;
  if (same(ours, theirs, rel)) how = 'same';
  else if (same(ours, base, rel)) (how = st === 'D' ? 'envb-delete' : 'envb'), (data = theirs);
  else if (A_TRACK(rel)) how = 'v3 (캐릭터·그림 작업 소유)';
  else if (theirs === null) how = 'v3 (envB 삭제했지만 v3 가 고침)';
  else if (rel === 'proto/index.html') (how = 'index: v3 + envB 새 줄'), (data = mergeIndex(base, ours, theirs));
  else if (TEXT.test(rel) && base && ours) {
    const r = merge3(ours, base, theirs, rel);
    if (r.ok) (how = '3방향 병합'), (data = r.data);
    else (how = '충돌'), conflicts.push(rel), (data = r.data);
  } else (how = '충돌(그림·새 파일)'), conflicts.push(rel);
  decisions.push({ file: rel, envb: st, how });
  if (data !== undefined) plan.push([rel, data, how]);
}

function eolOf(buf) {
  return buf.toString('utf8').includes('\r\n') ? '\r\n' : '\n';
}
function merge3(ours, base, theirs, rel) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bpmerge-'));
  const f = (n, b) => (fs.writeFileSync(path.join(tmp, n), norm(b, rel)), path.join(tmp, n));
  const o = f('ours', ours),
    b = f('base', base),
    t = f('theirs', theirs);
  let out,
    ok = true;
  try {
    out = execFileSync('git', ['merge-file', '-p', '-L', 'v3', '-L', 'base', '-L', 'envB', o, b, t]).toString();
  } catch (e) {
    ok = false;
    out = e.stdout.toString();
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  const eol = eolOf(ours);
  return { ok, data: Buffer.from(eol === '\n' ? out : out.replace(/\n/g, '\r\n'), 'utf8') };
}
function mergeIndex(base, ours, theirs, who = 'envB') {
  const eol = eolOf(ours);
  const B = new Set(norm(base, 'x.html').split('\n'));
  const O = norm(ours, 'x.html').split('\n');
  const T = norm(theirs, 'x.html').split('\n');
  // script src 와 link href 를 같이 본다
  const refs = (l) => [...l.matchAll(/<(?:script[^>]*\ssrc|link[^>]*\shref)="([^"]+)"/g)].map((m) => m[1]);
  const has = (r) => O.some((o) => refs(o).includes(r));
  // 1) 통째로 새로 넣은 줄 (그 줄의 파일이 하나도 없음): 앞 줄과 같은 자리 뒤에 줄째 끼운다
  for (let i = 0; i < T.length; i++) {
    const line = T[i];
    if (B.has(line) || O.includes(line) || !line.trim()) continue;
    const rs = refs(line);
    if (!rs.length || rs.some(has)) continue; // 기존 줄에 몇 개 덧붙인 경우는 2) 에서
    let at = -1;
    for (let j = i - 1; j >= 0 && at < 0; j--) {
      const r = refs(T[j]).pop();
      if (r) at = O.findIndex((o) => refs(o).includes(r));
      else if (T[j].trim()) at = O.indexOf(T[j]);
    }
    if (at < 0) die(`index.html: ${who} 새 줄을 끼울 자리를 찾지 못함: ` + line.slice(0, 120));
    O.splice(at + 1, 0, line);
  }
  // 2) 기존 줄에 덧붙인 태그: 바로 앞 태그(합친 쪽에도 있는 것) 뒤에 끼운다
  let text = O.join('\n');
  const TAG = /<script[^>]*\ssrc="([^"]+)"[^>]*>\s*<\/script>|<link[^>]*\shref="([^"]+)"[^>]*>/g;
  const tags = [...T.join('\n').matchAll(TAG)].map((m) => ({ ref: m[1] || m[2], html: m[0] }));
  const present = (r) => refs(text).includes(r);
  for (let k = 0; k < tags.length; k++) {
    if (present(tags[k].ref)) continue;
    let p = k - 1;
    while (p >= 0 && !present(tags[p].ref)) p--;
    if (p < 0) die(`index.html: ${who} 태그를 끼울 자리를 찾지 못함: ` + tags[k].html);
    const m = [...text.matchAll(TAG)].find((x) => (x[1] || x[2]) === tags[p].ref);
    const end = m.index + m[0].length;
    text = text.slice(0, end) + tags[k].html + text.slice(end);
  }
  const miss = tags.map((t) => t.ref).filter((r) => !present(r));
  if (miss.length) die(`index.html: 합친 결과에 ${who} 파일이 빠짐: ` + miss.join(', '));
  return Buffer.from(text.split('\n').join(eol), 'utf8');
}

// 오프닝(프롤로그) 사본
const STORY = args.story && args.story !== true ? path.resolve(args.story) : null;
const storyInfo = STORY ? { dir: STORY } : null;
if (STORY) {
  const sg = (...a) => execFileSync('git', ['-C', STORY, '-c', 'core.quotepath=off', ...a], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] });
  const sHead = sg('rev-parse', 'HEAD').toString().trim();
  const mb = sg('merge-base', sHead, HEAD).toString().trim();
  Object.assign(storyInfo, { head: sHead, branch: sg('rev-parse', '--abbrev-ref', 'HEAD').toString().trim(), mergeBase: mb, uncommitted: !!sg('status', '--porcelain').toString().trim() });
  const tracked = sg('diff', '--name-status', '-z', '--no-renames', mb).toString().split('\0').filter(Boolean)
    .reduce((acc, x, i, all) => (i % 2 === 0 ? acc.concat([[x, all[i + 1]]]) : acc), []);
  const untracked = sg('ls-files', '--others', '--exclude-standard', '-z').toString().split('\0').filter(Boolean).map((f) => ['A', f]);
  const planMap = new Map(plan.map(([r, d]) => [r, d]));
  const outNow = (rel) => (planMap.has(rel) ? planMap.get(rel) : readOrNull(path.join(V3, rel)));
  const sblob = (rel) => {
    try {
      return sg('cat-file', 'blob', `${mb}:${rel}`);
    } catch {
      return null;
    }
  };
  for (const [st, rel] of [...tracked, ...untracked]) {
    const base = sblob(rel), theirs = st === 'D' ? null : readOrNull(path.join(STORY, rel)), ours = outNow(rel);
    let how, data;
    if (same(ours, theirs, rel)) how = 'same';
    else if (ours === null || same(ours, base, rel)) (how = st === 'D' ? 'story-delete' : 'story'), (data = theirs);
    else if (theirs === null) how = '합친 쪽 유지 (story 삭제했지만 합친 쪽이 고침)';
    else if (rel === 'proto/index.html') (how = 'index: + story 태그'), (data = mergeIndex(base || ours, ours, theirs, 'story'));
    else (how = '충돌'), conflicts.push(rel), (data = theirs);
    decisions.push({ file: rel, story: st, how });
    if (data !== undefined) {
      const i = plan.findIndex(([r]) => r === rel);
      if (i >= 0) plan.splice(i, 1);
      plan.push([rel, data, how]);
    }
  }
}

// 출력
console.log(`v3   ${V3}  (파일 ${v3Files.length}개, 최신 수정 ${new Date(v3Newest.t).toISOString()} ${v3Newest.f})`);
console.log(`envB ${ENVB}  ${BASE.slice(0, 7)} → ${HEAD.slice(0, 7)}  변경 ${changes.length}개`);
if (storyInfo) console.log(`story ${STORY}  ${storyInfo.branch} ${storyInfo.head.slice(0, 7)} (갈라진 곳 ${storyInfo.mergeBase.slice(0, 7)}${storyInfo.uncommitted ? ', 커밋 안 한 변경 포함' : ''})`);
const count = decisions.reduce((m, d) => ((m[d.how] = (m[d.how] || 0) + 1), m), {});
for (const [k, v] of Object.entries(count)) console.log(`  ${k}: ${v}`);
for (const d of decisions.filter((d) => !['same', 'envb', 'story'].includes(d.how))) console.log(`  - ${d.file}: ${d.how}`);
if (DRY) process.exit(conflicts.length ? 1 : 0);

// 쓰기
const META = path.join(OUT, '.merge-meta.json');
// 폴더째 지우지 않고 맞춘다 (다른 프로그램이 폴더를 열어 두어도 되게): 바뀐 파일만 쓰고, 없어야 할 파일만 지운다
if (fs.existsSync(OUT) && !fs.existsSync(META) && fs.readdirSync(OUT).length) die(`${OUT} 에 파일이 있는데, 이 스크립트가 만든 폴더 표시(.merge-meta.json)가 없어 손대지 않습니다`);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(META, JSON.stringify({ state: 'copying' }));
const want = new Map(v3Files.map((f) => [f, path.join(V3, f)]));
for (const [rel, data, how] of plan) {
  if (data === null) want.delete(rel);
  else if (how === '충돌') want.set(rel + '.merge-conflict', data);
  else want.set(rel, data);
}
want.delete('.merge-meta.json');
let wrote = 0,
  removed = 0;
const busy = [];
for (const [rel, src] of want) {
  const to = path.join(OUT, rel);
  const data = Buffer.isBuffer(src) ? src : null;
  const cur = readOrNull(to);
  if (cur && (data ? Buffer.compare(cur, data) === 0 : cur.length === fs.statSync(src).size && Buffer.compare(cur, fs.readFileSync(src)) === 0)) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  try {
    if (data) fs.writeFileSync(to, data);
    else fs.copyFileSync(src, to);
    wrote++;
  } catch (e) {
    busy.push(`${rel} (${e.code || e.message})`);
  }
}
for (const rel of walk(OUT)) {
  if (rel === '.merge-meta.json' || want.has(rel)) continue;
  try {
    fs.rmSync(path.join(OUT, rel), { force: true });
    removed++;
  } catch (e) {
    busy.push(`${rel} 삭제 (${e.code || e.message})`);
  }
}
console.log(`쓴 파일 ${wrote}개, 지운 파일 ${removed}개`);
if (busy.length) {
  conflicts.push(...busy.map((b) => '쓰기 실패: ' + b));
}
const v3After = newest(V3, walk(V3));
const meta = {
  state: conflicts.length ? 'conflict' : 'ok',
  mergedAt: new Date().toISOString(),
  v3: { dir: V3, files: v3Files.length, newest: new Date(v3Newest.t).toISOString(), newestFile: v3Newest.f, changedDuringCopy: v3After.t > v3Newest.t ? v3After.f : null },
  envb: { dir: ENVB, base: BASE, head: HEAD, dirty: !!dirty },
  story: storyInfo,
  conflicts,
  decisions,
};
fs.writeFileSync(META, JSON.stringify(meta, null, 2));
if (meta.v3.changedDuringCopy) console.warn('주의: 복사하는 동안 v3 파일이 바뀌었습니다 →', meta.v3.changedDuringCopy, '(다시 돌리면 최신으로 합칩니다)');
if (conflicts.length) {
  console.error('충돌 파일 (out 안에 .merge-conflict 로 둠):\n  ' + conflicts.join('\n  '));
  process.exit(1);
}
console.log('완료 →', OUT);
