// BODIES (piece 4): look at a body and what it holds, by the game's own Actor3D (tools/v2/body4_view.html says what a tile may ask for).
//   TMPDIR=/dev/shm node tools/v2/body4_shot.mjs <out.png> '<JSON list of tiles, or @file>' [--cw 300] [--ch 420] [--cols 6] [--all '<JSON for every tile>'] [--x folder --new id,id,clips]   (--x: new files from outside assets/)
//   e.g. '[{"who":"bran","clip":"walk","t":0.3,"v":70,"yaw":45}]'
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i >= 0 ? av[i + 1] : d; };
const out = av[0], tiles = JSON.parse(av[1].startsWith('@') ? fs.readFileSync(av[1].slice(1), 'utf8') : av[1]), x = opt('x', '');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]), f = x && u.startsWith('/__x/') ? path.join(x, u.slice(5)) : path.join(root, u); fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(d); }); });
await new Promise((r) => srv.listen(0, r));
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const page = await browser.newPage(); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text().slice(0, 300)); }); page.on('pageerror', (e) => { bad = 1; console.log('[pageerror]', e.message.slice(0, 600)); });
  await page.goto(`http://localhost:${srv.address().port}/tools/v2/body4_view.html?x=${x ? 1 : ''}&new=${opt('new', '')}&tex=${opt('tex', 1024)}`); await page.waitForFunction(() => window.__b?.ready, null, { timeout: 40000 });
  const r = await page.evaluate(([t, o]) => window.__b.sheet(t, o), [tiles, { cw: +opt('cw', 300), ch: +opt('ch', 420), cols: +opt('cols', 6), all: JSON.parse(opt('all', '{}')) }]);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, Buffer.from(r.url.split(',')[1], 'base64')); if (r.out.length) console.log(JSON.stringify(r.out)); console.log(out, tiles.length, 'tiles');
} finally { await browser.close(); srv.close(); }
process.exit(bad);
