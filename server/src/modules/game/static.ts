/**
 * 게임 화면 파일 제공 (GAME_STATIC_DIR = 게임 폴더, 예: 사용자 PC 의 v3\app). API 와 같은 주소에서 열어 로그인 쿠키(SameSite=Strict)를 그대로 쓴다.
 * - 게임 폴더의 파일은 바꾸지 않는다. 첫 화면(GAME_ENTRY)을 보낼 때만 온라인 스크립트 2줄을 첫 <script> 앞에 끼워 넣는다.
 * - 허용 목록(GAME_DIRS)에 있는 최상위 폴더만 연다. 숨김 파일(.env, .git)·상위 폴더·모르는 확장자는 절대 열지 않는다.
 * - /online/config.js 는 이 서버가 만든다(온라인 켜짐). /online/account.js 는 저장소의 online/ 폴더에서 보낸다.
 * - 화면 파일은 IP 요청 제한에서 뺀다 (한 화면에 파일이 100개 넘게 필요). API 요청 제한은 그대로.
 */
import { createReadStream, promises as fsp } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { AppContext } from '../../context.ts';
import { err } from '../../common/errors.ts';

/** 저장소의 online/ 폴더 (온라인 계정 화면 스크립트) */
const ONLINE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../online');
const ONLINE_FILES = new Set(['account.js']);
export const ONLINE_TAGS = '<script src="/online/config.js"></script><script src="/online/account.js"></script>';

/** 첫 화면 HTML 에 온라인 스크립트를 게임 스크립트보다 먼저 끼워 넣는다 (이미 있으면 그대로) */
export function injectOnline(html: string): string {
  if (html.includes('/online/account.js')) return html;
  const i = html.search(/<script[\s>]/i);
  if (i >= 0) return html.slice(0, i) + ONLINE_TAGS + '\n' + html.slice(i);
  const b = html.search(/<\/body>/i);
  return b >= 0 ? html.slice(0, b) + ONLINE_TAGS + html.slice(b) : html + ONLINE_TAGS;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.woff2': 'font/woff2',
};

/** 게임 화면용 보안 정책: 게임에 인라인 스크립트가 있어 'unsafe-inline' 이 필요. 외부는 글꼴만 */
const PAGE_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:", // 그래픽 모듈(pixi)이 blob: 워커를 만든다
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
].join('; ');

/** 요청 경로 → 허용된 실제 파일 경로 (허용 밖이면 null) */
export function resolveGamePath(root: string, urlPath: string, dirs: ReadonlySet<string>): string | null {
  let p: string;
  try {
    p = decodeURIComponent(urlPath.split('?')[0]!.split('#')[0]!);
  } catch {
    return null;
  }
  if (p.includes('\0') || p.includes('\\')) return null;
  const segs = p.split('/').filter(Boolean);
  if (!segs.length || segs.some((s) => s === '..' || s === '.' || s.startsWith('.'))) return null;
  const top = segs[0]!;
  if (segs.length === 1 || !dirs.has(top)) return null;
  if (!MIME[path.extname(segs[segs.length - 1]!).toLowerCase()]) return null;
  const full = path.resolve(root, ...segs);
  if (!full.startsWith(path.resolve(root) + path.sep)) return null;
  return full;
}

function pageHeaders(reply: FastifyReply) {
  reply.header('content-security-policy', PAGE_CSP);
  reply.header('cache-control', 'no-cache');
}

export function registerGameStatic(app: FastifyInstance, ctx: AppContext) {
  const root = path.resolve(process.cwd(), ctx.config.GAME_STATIC_DIR);
  const entry = ctx.config.GAME_ENTRY;
  const dirs = new Set(ctx.config.GAME_DIRS.split(',').map((d) => d.trim()).filter((d) => d && d !== 'online' && !d.startsWith('.')));
  const entryFile = resolveGamePath(root, entry, dirs);
  const noLimit = { config: { rateLimit: false } };

  app.get('/online/config.js', noLimit, async (_req, reply) => {
    pageHeaders(reply);
    reply.type('text/javascript; charset=utf-8');
    const cfg = { api: '/api/v1', env: ctx.config.APP_ENV, guardianMode: ctx.config.GUARDIAN_CONSENT_MODE, minPassword: ctx.config.PLAYER_PASSWORD_MIN };
    return `/* 서버가 만든 설정: 온라인 계정 켜짐 */\nwindow.BP_ONLINE=${JSON.stringify(cfg)};\n`;
  });
  app.get('/online/:file', noLimit, async (req, reply) => {
    const { file } = req.params as { file: string };
    if (!ONLINE_FILES.has(file)) throw err('NOT_FOUND');
    pageHeaders(reply);
    reply.type('text/javascript; charset=utf-8');
    return fsp.readFile(path.join(ONLINE_DIR, file), 'utf8');
  });

  const serve = async (url: string, reply: FastifyReply) => {
    const file = resolveGamePath(root, url, dirs);
    if (!file) throw err('NOT_FOUND');
    let st;
    try {
      st = await fsp.stat(file);
    } catch {
      throw err('NOT_FOUND');
    }
    if (!st.isFile()) throw err('NOT_FOUND');
    pageHeaders(reply);
    reply.type(MIME[path.extname(file).toLowerCase()]!);
    reply.header('last-modified', st.mtime.toUTCString());
    if (file === entryFile) return injectOnline(await fsp.readFile(file, 'utf8'));
    reply.header('content-length', st.size);
    return reply.send(createReadStream(file));
  };
  app.get('/', noLimit, (_req, reply) => reply.redirect(ctx.config.GAME_START || entry, 302));
  app.get('/*', noLimit, (req, reply) => serve(req.url, reply));
}
