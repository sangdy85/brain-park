/**
 * 게임 화면 파일 제공 (GAME_STATIC_DIR = 저장소 루트). API 와 같은 주소에서 열어 로그인 쿠키(SameSite=Strict)를 그대로 쓴다.
 * - 허용 목록에 있는 게임 파일·폴더만 연다. server/·infra/·docs/·tools/·tests/·숨김 파일(.env, .git) 은 절대 열지 않는다.
 * - /online/config.js 는 이 서버가 만들어 준다 (온라인 켜짐). 정적 호스팅에서는 저장소의 같은 파일(온라인 꺼짐)이 쓰인다.
 * - 화면 파일은 IP 요청 제한에서 뺀다 (한 화면에 파일이 100개 넘게 필요). API 요청 제한은 그대로.
 */
import { createReadStream, promises as fsp } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { AppContext } from '../../context.ts';
import { err } from '../../common/errors.ts';

const TOP_FILES = new Set(['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png']);
/** 두뇌 RPG(lab/rpg2-lab.html)가 쓰는 폴더만. 옛 학습 왕국(index.html·learn·rpg)은 제공하지 않는다 */
const TOP_DIRS = new Set(['lab', 'rpg2', 'assets', 'data', 'online']);
export const GAME_ENTRY = '/lab/rpg2-lab.html';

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
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
].join('; ');

/** 요청 경로 → 허용된 실제 파일 경로 (허용 밖이면 null) */
export function resolveGamePath(root: string, urlPath: string): string | null {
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
  if (segs.length === 1 ? !TOP_FILES.has(top) : !TOP_DIRS.has(top)) return null;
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
  const noLimit = { config: { rateLimit: false } };

  app.get('/online/config.js', noLimit, async (_req, reply) => {
    pageHeaders(reply);
    reply.type('text/javascript; charset=utf-8');
    const cfg = { api: '/api/v1', env: ctx.config.APP_ENV, guardianMode: ctx.config.GUARDIAN_CONSENT_MODE, minPassword: ctx.config.PLAYER_PASSWORD_MIN };
    return `/* 서버가 만든 설정: 온라인 계정 켜짐 */\nwindow.BP_ONLINE=${JSON.stringify(cfg)};\n`;
  });

  const serve = async (url: string, reply: FastifyReply, head: boolean) => {
    const file = resolveGamePath(root, url);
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
    reply.header('content-length', st.size);
    reply.header('last-modified', st.mtime.toUTCString());
    if (head) return reply.send();
    return reply.send(createReadStream(file));
  };
  app.get('/', noLimit, (_req, reply) => reply.redirect(GAME_ENTRY, 302));
  app.get('/*', noLimit, (req, reply) => serve(req.url, reply, false));
}
