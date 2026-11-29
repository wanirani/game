// MAGICFIX lane — did the TREE change the frame garbage, or did the machine? (the gate of tools/v2/game_check.mjs --only alloc)
//   node tools/v2/magic_shell.mjs [--old /dev/shm/mf_b2014d1] [--device fold_open] [--rounds 3] [--long 1]
// ONE browser, two pages side by side: this tree and an older tree (git archive <commit> | tar -x -C <dir>), each served by its own little static server.
// Each round measures in turn, in each page, exactly what game_check measures (JS heap per tick + draw on the test route slice0, tiny picture, collector
// exposed, the same warm-up): shell = the v1 shell alone (scene update and render stubbed) · standing = the scene standing still · fight = a scripted yard fight.
// --long 1 adds what the gate does not look at: `settled` = standing after 3000 more ticks (the code is optimised by then) - the steady garbage per frame.
// Reading: the gate is  standing <= shell + 12288  and  fight <= shell + 20480  (medians). If both trees give the same shell here and now, the machine moved it.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { installBot } from './game_bot.mjs';
import { argsOf } from './whip_lib.mjs';

const args = argsOf(process.argv), DEV = String(args.device || 'fold_open'), OLD = args.old ? String(args.old) : null, ROUNDS = Number(args.rounds || 3), LONG = !!args.long;
const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm' };
const serve = (root, port) => new Promise((res) => { const s = http.createServer((req, rs) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const f = path.join(root, u); if (!f.startsWith(root)) { rs.writeHead(403); rs.end(); return; } fs.readFile(f, (e, d) => { if (e) { rs.writeHead(404); rs.end('not found'); return; } rs.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); rs.end(d); }); }); s.listen(port, () => res(s)); });

const TREES = args['only-old'] ? [] : [{ name: 'this tree', root: HERE }]; if (OLD) TREES.push({ name: 'old tree ' + OLD, root: OLD });
const base = 9400 + Math.floor(Math.random() * 300), servers = [];
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const errs = [];
/** in the page: the preparation of game_check's alloc block, once */
function prep() {
  const g = window.__game, v = window.__v2, sc = v.scene, B = window.__bot; g._pageHidden = true; sc.sim.reset(); sc.cam.snap = true; sc.fx?.clear(); B.wp = 0; B.t = 0; B.skipMap = {};
  const NONE = {}, RIGHT = { right: true }, LEFT = { left: true }, ATK = { attack: true }, DASH = { dash: true, right: true };
  const script = (i) => (i % 24 < 2 ? ATK : i % 180 === 100 ? DASH : i % 96 < 30 ? RIGHT : i % 96 < 48 ? NONE : i % 96 < 78 ? LEFT : NONE);
  const gc = () => { window.gc(); window.gc(); }, mem = () => performance.memory.usedJSHeapSize;
  const toYard = () => { sc.sim.reset(); sc.cam.snap = true; v.teleport('yard'); sc.sim.hero.z = 1700; };
  const M = (window.__MS = { NONE, script, toYard });
  M.measure = (n, fight) => { gc(); const m0 = mem(); for (let i = 0; i < n; i++) { B.act = fight ? script(i) : NONE; g.tick(1 / 60); g.alpha = 0.5; g.render(); } const m1 = mem(); return Math.round((m1 - m0) / n); };
  M.stub = (on) => { if (on) { sc.update = function () {}; sc.render = function () {}; } else { delete sc.update; delete sc.render; } };
  sc.perf.resK = 0.08;
  toYard(); for (let i = 0; i < 1200; i++) { B.act = script(i); g.tick(1 / 60); g.render(); }
  sc.sim.reset(); sc.cam.snap = true; for (let i = 0; i < 900; i++) { B.act = NONE; g.tick(1 / 60); g.render(); }
  return { area: v.area, tier: sc.fx?.tier, enemies: sc.sim.enemies.length };
}
function round(long) {
  const M = window.__MS, g = window.__game, sc = window.__v2.scene, B = window.__bot, out = {};
  M.stub(true); out.shell = [M.measure(240, false), M.measure(240, false), M.measure(240, false)]; M.stub(false);
  out.standing = [M.measure(240, false), M.measure(240, false), M.measure(240, false), M.measure(240, false), M.measure(240, false)];
  if (long) { for (let i = 0; i < 3000; i++) { B.act = M.NONE; g.tick(1 / 60); g.alpha = 0.5; g.render(); } out.settled = [M.measure(240, false), M.measure(240, false), M.measure(240, false), M.measure(240, false), M.measure(240, false)]; }
  M.toYard(); out.fight = [M.measure(300, true), M.measure(300, true), M.measure(300, true), M.measure(300, true), M.measure(300, true)]; B.act = M.NONE;
  return out;
}
const med = (a) => { const q = [...a].sort((x, y) => x - y); return q.length % 2 ? q[(q.length - 1) / 2] : Math.round((q[q.length / 2 - 1] + q[q.length / 2]) / 2); };
try {
  for (let i = 0; i < TREES.length; i++) { servers.push(await serve(TREES[i].root, base + i)); TREES[i].rounds = []; }
  // one page at a time (two scenes alive in one software renderer starve each other): every round opens each tree afresh, warms it as game_check does, measures, closes
  for (let r = 0; r < ROUNDS; r++) for (let i = 0; i < TREES.length; i++) {
    const T = TREES[i], ctx = await browser.newContext(contextOptions(DEV)), page = await ctx.newPage(), t0 = Date.now();
    page.on('pageerror', (e) => errs.push(`[${T.name}] ` + String(e).slice(0, 300)));
    await page.goto(`http://localhost:${base + i}/index.html?scene=v2g&area=slice0&v2auto=0&v2aa=0&v2res=0.5612`);
    await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 400000 });
    await page.evaluate(installBot, null);
    T.info = await page.evaluate(prep);
    let cdp = null; if (args.profile) { cdp = await ctx.newCDPSession(page); await cdp.send('HeapProfiler.enable'); await page.evaluate(() => { window.gc(); window.gc(); }); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); }
    const R = await page.evaluate(round, LONG); R.loadS = Math.round((Date.now() - t0) / 1000); T.rounds.push(R);
    if (cdp) {   // WHO allocated during the round (shell 720 frames + standing 1200 + fight 1500 = 3420 frames): sampled allocation sites, collected objects included
      const { profile } = await cdp.send('HeapProfiler.stopSampling'), sites = new Map();
      const walk = (n) => { const f = n.callFrame, k = `${(f.url || '').replace(/^.*\/\/[^/]+\//, '')}:${f.lineNumber + 1} ${f.functionName || '(anonymous)'}`; if (n.selfSize) sites.set(k, (sites.get(k) || 0) + n.selfSize); for (const c of n.children || []) walk(c); };
      walk(profile.head); const frames = 240 * 3 + 240 * 5 + (LONG ? 3000 + 240 * 5 : 0) + 300 * 5;
      T.sites = [...sites.entries()].sort((a, b) => b[1] - a[1]).slice(0, Number(args.top || 28)).map(([k, v]) => `${String(Math.round(v / frames)).padStart(6)} B/frame  ${k}`); T.total = Math.round([...sites.values()].reduce((a, b) => a + b, 0) / frames);
    }
    await ctx.close();
  }
} catch (e) { errs.push('[tool] ' + (e?.stack ?? e)); }
await browser.close(); for (const s of servers) s.close();
for (const T of TREES) {
  if (!T.rounds || !T.info) continue;
  console.log(`${DEV} · ${T.name} · ${T.info.area} · ${T.info.enemies} enemies · tier ${T.info.tier}`);
  T.rounds.forEach((R, i) => console.log(`  round ${i + 1}: shell ${med(R.shell)} (${R.shell.join('/')}) · standing ${med(R.standing)} (${R.standing.join('/')})${R.settled ? ' · settled ' + med(R.settled) + ' (' + R.settled.join('/') + ')' : ''} · fight ${med(R.fight)} (${R.fight.join('/')}) · gate standing <= ${med(R.shell) + 12288}: ${med(R.standing) <= med(R.shell) + 12288 ? 'ok' : 'FAIL'}`));
}
for (const T of TREES) if (T.sites) { console.log(`\nallocation sites, ${T.name} (sampled, all frames of the last round, bytes per frame; total ${T.total}):`); for (const l of T.sites) console.log('  ' + l); }
for (const e of errs) console.log('ERR ' + e);
console.log(errs.length ? `FAILED: ${errs.length} errors` : 'DONE');
process.exit(errs.length ? 1 : 0);
