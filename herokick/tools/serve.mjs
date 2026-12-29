#!/usr/bin/env node
// tools/serve.mjs — 정적 서버 (ARCHITECTURE 16.4절).
//   node tools/serve.mjs [port] [--host 127.0.0.1] [--root <dir>] [--no-assets] [--quiet]
//   export async function startServer({ port = 8765, host = '127.0.0.1', root, assets = true, quiet = false } = {})
//     → { url: 'http://127.0.0.1:8765/', port, close(): Promise<void> }     root 기본값 = 이 파일의 한 칸 위 (herokick/)
// 명령줄로 돌리면 표준 출력의 첫 줄은 언제나 주소 하나다. 설치할 것 없음 — node 22 의 내장 모듈만 쓴다.

import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest } from './manifest.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = path.resolve(HERE, '..');
export const DEFAULT_PORT = 8765;

export const MIME = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
});
const FALLBACK_MIME = 'application/octet-stream';
const TEXT = 'text/plain; charset=utf-8';

const COMMON_HEADERS = Object.freeze({
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
});

/** HTML 응답의 CSP — 한 줄, 16.4절의 순서 그대로. */
export function cspFor(hash) {
  return `default-src 'self'; script-src 'self' 'sha256-${hash}'; style-src 'self'; img-src 'self' blob: data:; `
    + 'connect-src \'self\' blob: data:; font-src \'self\'; media-src \'self\' blob:; worker-src \'self\' blob:; '
    + 'object-src \'none\'; base-uri \'none\'; form-action \'none\'; frame-ancestors \'none\'';
}

export function mimeFor(file) {
  return MIME[path.extname(file).toLowerCase()] || FALLBACK_MIME;
}

// ── import map 찾기 ────────────────────────────────────────────────────────────

/** HTML 주석을 같은 길이의 빈칸으로 지운다 (바이트 위치를 지키려고 latin1 글로 다룬다). */
function blankComments(s) {
  return s.replace(/<!--[\s\S]*?(-->|$)/g, (m) => ' '.repeat(m.length));
}

/**
 * HTML(Buffer) 안의 유일한 `<script type="importmap">` 내용의 sha256(base64).
 * → { ok: true, hash } 또는 { ok: false, reason }.  name 은 까닭 줄에 쓸 이름.
 */
export function importMapHash(buf, name = 'index.html') {
  const text = blankComments(buf.toString('latin1'));   // 한 글자 = 한 바이트
  const lower = text.toLowerCase();
  const open = /<script\b([^>]*)>/gi;
  const maps = [];
  const inline = [];
  let m;
  while ((m = open.exec(text)) !== null) {
    const attrs = m[1];
    const start = m.index + m[0].length;
    const close = lower.indexOf('</script', start);
    const end = close < 0 ? text.length : close;
    if (/\btype\s*=\s*["']?importmap["']?/i.test(attrs)) maps.push([start, end]);
    else if (!/\bsrc\s*=/i.test(attrs)) inline.push(start);
    open.lastIndex = end;
  }
  if (maps.length === 0) return { ok: false, reason: `${name}: import map 이 없음 — 1개여야 한다` };
  if (maps.length > 1) return { ok: false, reason: `${name}: import map 이 ${maps.length}개 — 1개여야 한다` };
  if (inline.length) return { ok: false, reason: `${name}: src 없는 <script> 가 ${inline.length}개 — 인라인 스크립트는 쓰지 않는다 (2.1절)` };
  const [s, e] = maps[0];
  const hash = crypto.createHash('sha256').update(buf.subarray(s, e)).digest('base64');
  return { ok: true, hash };
}

// ── 경로 ──────────────────────────────────────────────────────────────────────

/** 요청 주소 → { pathname } 또는 { status, reason }. URL 정규화 전에 날 경로를 본다(`..` 를 400 으로 잡으려고). */
export function parseRequestPath(rawUrl) {
  let raw = String(rawUrl || '/');
  const cut = raw.search(/[?#]/);
  if (cut >= 0) raw = raw.slice(0, cut);
  if (!raw.startsWith('/')) return { status: 400, reason: '경로가 / 로 시작하지 않음' };
  let decoded;
  try { decoded = decodeURIComponent(raw); } catch { return { status: 400, reason: '주소를 풀 수 없음' }; }
  if (decoded.includes('\0')) return { status: 400, reason: 'NUL 이 든 경로' };
  if (decoded.split(/[\\/]/).some((seg) => seg === '..')) return { status: 400, reason: "'..' 이 든 경로" };
  return { pathname: decoded === '/' ? '/index.html' : decoded };
}

function insideRoot(rootReal, real) {
  return real === rootReal || real.startsWith(rootReal.endsWith(path.sep) ? rootReal : rootReal + path.sep);
}

// ── Range ─────────────────────────────────────────────────────────────────────

/** 'bytes=a-b' 한 구간 → { start, end } · 여럿이거나 못 읽으면 null (전체) · 만족 못 하면 'unsatisfiable'. */
export function parseRange(header, size) {
  if (typeof header !== 'string') return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return null;                 // 여러 구간("a-b,c-d")이나 다른 단위 → 전체
  const [, a, b] = m;
  if (a === '' && b === '') return null;
  let start, end;
  if (a === '') {                      // 끝에서 n 바이트
    const n = Number(b);
    if (n === 0) return 'unsatisfiable';
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(a);
    end = b === '' ? size - 1 : Math.min(Number(b), size - 1);
    if (start >= size || end < start) return 'unsatisfiable';
  }
  return { start, end };
}

// ── 응답 ──────────────────────────────────────────────────────────────────────

function send(res, status, headers, body, head) {
  const h = { ...COMMON_HEADERS, ...headers };
  if (body !== undefined && body !== null && h['Content-Length'] === undefined) h['Content-Length'] = Buffer.byteLength(body);
  res.writeHead(status, h);
  if (head || body === undefined || body === null) res.end();
  else res.end(body);
}

function sendText(res, status, text, head, extra = {}) {
  send(res, status, { 'Content-Type': TEXT, ...extra }, `${text}\n`, head);
}

function statOrNull(p) {
  try { return fs.statSync(p); } catch { return null; }
}

function sendFile(res, file, st, req, head) {
  const type = mimeFor(file);
  const size = st.size;
  const range = parseRange(req.headers.range, size);
  if (range === 'unsatisfiable') {
    send(res, 416, { 'Content-Type': TEXT, 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' }, '', head);
    return 416;
  }
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes' };
  let status = 200;
  let opts = {};
  if (range) {
    status = 206;
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${size}`;
    headers['Content-Length'] = range.end - range.start + 1;
    opts = { start: range.start, end: range.end };
  } else {
    headers['Content-Length'] = size;
  }
  res.writeHead(status, { ...COMMON_HEADERS, ...headers });
  if (head || headers['Content-Length'] === 0) { res.end(); return status; }
  const stream = fs.createReadStream(file, opts);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
  return status;
}

function sendHtml(res, file, head) {
  const buf = fs.readFileSync(file);
  const check = importMapHash(buf, path.basename(file));
  if (!check.ok) { sendText(res, 500, check.reason, head); return 500; }
  send(res, 200, { 'Content-Type': MIME['.html'], 'Content-Security-Policy': cspFor(check.hash) }, buf, head);
  return 200;
}

async function sendManifest(res, ctx, head) {
  const body = ctx.assets ? JSON.stringify(await buildManifest(path.join(ctx.root, 'assets'))) : JSON.stringify({ v: 1, files: {} });
  send(res, 200, { 'Content-Type': MIME['.json'], 'X-HK-Manifest': ctx.assets ? 'generated' : 'empty' }, body, head);
  return 200;
}

/** SHIP_ALL=grow … : 도전 모드의 SHIP 표와 함께 고칠 값을 그 판의 것으로 바꿔 내준다 (tools/career/ship_all.mjs 의 asShipped). 없으면 null: 파일 그대로 */
async function shippedBy(mode) {
  if (!mode || mode === 'on-hunt') return null;
  const { asShipped } = await import('./career/ship_all.mjs');
  return (rel, real) => (/^src\/(data\/career|career|core)\/\w+\.js$/.test(rel) ? asShipped(rel, fs.readFileSync(real, 'utf8'), mode) : null);
}

/** 요청 하나를 처리하고 상태 번호를 돌려준다. */
async function handle(req, res, ctx) {
  const head = req.method === 'HEAD';
  if (req.method !== 'GET' && !head) { sendText(res, 405, '받는 것은 GET · HEAD 뿐', false, { Allow: 'GET, HEAD' }); return 405; }
  const parsed = parseRequestPath(req.url);
  if (!parsed.pathname) { sendText(res, parsed.status, parsed.reason, head); return parsed.status; }
  const pathname = parsed.pathname;
  if (pathname === '/assets/manifest.json') return sendManifest(res, ctx, head);
  if (!ctx.assets && pathname.startsWith('/assets/')) { sendText(res, 404, '없음 (--no-assets)', head); return 404; }

  const abs = path.join(ctx.root, pathname);
  const st = statOrNull(abs);
  if (!st) {
    if (/^\/css\/[^/]+\.css$/.test(pathname)) { send(res, 200, { 'Content-Type': MIME['.css'], 'X-HK-Missing': '1', 'Content-Length': 0 }, '', head); return 200; }
    if (pathname === '/favicon.ico') { send(res, 204, {}, null, head); return 204; }
    sendText(res, 404, '없음', head);
    return 404;
  }
  let real;
  try { real = fs.realpathSync(abs); } catch { sendText(res, 404, '없음', head); return 404; }
  if (!insideRoot(ctx.rootReal, real)) { sendText(res, 403, '루트 밖', head); return 403; }
  if (!st.isFile()) { sendText(res, 404, '없음 (폴더 목록은 보여 주지 않는다)', head); return 404; }
  if (path.extname(real).toLowerCase() === '.html') return sendHtml(res, real, head);
  if (ctx.shipped) { const text = ctx.shipped(pathname.slice(1), real); if (text !== null) { send(res, 200, { 'Content-Type': MIME['.js'] }, text, head); return 200; } }
  return sendFile(res, real, st, req, head);
}

function logLine(ctx, method, status, ms, url) {
  const line = `${method} ${status} ${ms}ms ${url}\n`;
  if (!ctx.quiet) process.stdout.write(line);
  else if (status >= 400) process.stderr.write(line);
}

/** 시작할 때 index.html 을 한 번 본다 — 없거나 어긋나면 표준 오류로 알린다(서버는 그대로 뜬다). */
function checkIndexAtStart(root, quiet) {
  const file = path.join(root, 'index.html');
  let buf;
  try { buf = fs.readFileSync(file); } catch {
    if (!quiet) process.stderr.write('serve: index.html 이 아직 없음 — 다른 파일은 그대로 준다\n');
    return null;
  }
  const r = importMapHash(buf, 'index.html');
  if (!r.ok && !quiet) process.stderr.write(`serve: ${r.reason} (이대로면 / 는 500)\n`);
  return r.ok ? r.hash : null;
}

function formatUrl(host, port) {
  const h = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
  return `http://${h}:${port}/`;
}

export async function startServer({ port = DEFAULT_PORT, host = '127.0.0.1', root, assets = true, quiet = false } = {}) {
  const base = path.resolve(root || DEFAULT_ROOT);
  const ctx = { root: base, rootReal: fs.realpathSync(base), assets: assets !== false, quiet: !!quiet, shipped: await shippedBy(process.env.SHIP_ALL) };
  checkIndexAtStart(base, ctx.quiet);
  const server = http.createServer((req, res) => {
    const t0 = Date.now();
    handle(req, res, ctx).then(
      (status) => logLine(ctx, req.method, status, Date.now() - t0, req.url),
      (err) => {
        if (!res.headersSent) sendText(res, 500, `서버 오류: ${err && err.message}`, req.method === 'HEAD');
        else res.destroy();
        logLine(ctx, req.method, 500, Date.now() - t0, req.url);
      },
    );
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(Number(port) || 0, host, () => { server.off('error', reject); resolve(); });
  });
  const actual = server.address().port;
  const close = () => new Promise((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
  return { url: formatUrl(host, actual), port: actual, close };
}

function parseCli(argv) {
  const opts = { port: DEFAULT_PORT, host: '127.0.0.1', root: undefined, assets: true, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--host') opts.host = argv[++i];
    else if (a === '--root') opts.root = argv[++i];
    else if (a === '--no-assets') opts.assets = false;
    else if (a === '--quiet') opts.quiet = true;
    else if (/^\d+$/.test(a)) opts.port = Number(a);
    else throw new Error(`모르는 인자: ${a}\n쓰는 법: node tools/serve.mjs [port] [--host 127.0.0.1] [--root <dir>] [--no-assets] [--quiet]`);
  }
  return opts;
}

async function main() {
  const srv = await startServer(parseCli(process.argv.slice(2)));
  process.stdout.write(`${srv.url}\n`);
  const stop = () => { srv.close().then(() => process.exit(0)); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { process.stderr.write(`serve: ${e.message}\n`); process.exit(1); });
}
