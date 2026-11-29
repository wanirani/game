// WORLD (THINGS, 2026-11-29): how long does an area take to stand ready, before and after a change - same machine, same minute.
//   node tools/v2/world_loadtime.mjs [--roots .,/tmp/claude-0/v2/things/snap] [--areas eshville_past,graveyard_now] [--devices fold_open,phone2] [--tier mid] [--runs 3]
// Scene v2g (?area=<id>, no story), one browser, one page per load, the trees taken in turn (a, b, a, b ...) so that a busy minute hits both.
// Prints per tree / device / area: the loads in seconds (navigation start -> window.__v2.ready) and their median; then the difference of the medians.
// Headless Chromium draws with SwiftShader and shares four processors with whatever else runs: the absolute numbers say nothing about a phone.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { contextOptions } from '../qa/lib/viewports.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const ROOTS = String(args.roots || '.').split(',').map((r) => path.resolve(r)), AREAS = String(args.areas || 'eshville_past,graveyard_now').split(','), DEVS = String(args.devices || 'fold_open').split(',');
const TIER = String(args.tier || 'mid'), RUNS = Math.max(1, Number(args.runs ?? 3));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.m4a': 'audio/mp4', '.mp4': 'video/mp4' };
const serve = (root, port) => new Promise((ok) => { const srv = http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const f = path.join(root, u); if (!f.startsWith(root)) { res.writeHead(403); res.end(); return; } fs.readFile(f, (err, data) => { if (err) { res.writeHead(404); res.end('not found'); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(data); }); }); srv.listen(port, () => ok(srv)); });
const base = 8300 + Math.floor(Math.random() * 500), servers = [];
for (let i = 0; i < ROOTS.length; i++) servers.push(await serve(ROOTS[i], base + i));
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const T = {}, med = (a) => { const s = [...a].sort((p, q) => p - q); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
let code = 0;
try {
  for (const dev of DEVS) for (const area of AREAS) for (let r = 0; r < RUNS; r++) for (let i = 0; i < ROOTS.length; i++) {
    const ctx = await browser.newContext(contextOptions(dev)), page = await ctx.newPage(), t0 = Date.now();
    await page.goto(`http://localhost:${base + i}/index.html?scene=v2g&area=${area}&v2auto=0&v2tier=${TIER}&v2story=0`);
    await page.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 180000 }).catch(() => {});
    const st = await page.evaluate(() => ({ ready: !!window.__v2?.ready, error: String(window.__v2?.error ?? '') }));
    const s = (Date.now() - t0) / 1000; if (!st.ready) { console.log(`NOT READY ${ROOTS[i]} ${dev} ${area}: ${st.error}`); code = 1; }
    (T[`${dev} ${area}`] ??= ROOTS.map(() => []))[i].push(+s.toFixed(2));
    await ctx.close();
  }
} finally { await browser.close(); for (const s of servers) s.close(); }
for (const [k, L] of Object.entries(T)) console.log(`${k.padEnd(28)} ${L.map((a, i) => `${i ? 'b' : 'a'} [${a.join(', ')}] median ${med(a).toFixed(2)} s`).join('   ')}${L.length > 1 ? `   a - b = ${(med(L[0]) - med(L[1])).toFixed(2)} s` : ''}`);
console.log(`a = ${ROOTS[0]}${ROOTS[1] ? `   b = ${ROOTS[1]}` : ''}   tier ${TIER}`);
process.exit(code);
