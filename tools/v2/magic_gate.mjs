// MAGICFIX-VERIFY lane — is the red line of `game_check --only alloc` the TREE or the MACHINE? The gate's own block on two trees in the same minutes.
//   node tools/v2/magic_gate.mjs --old /dev/shm/mf_b2014d1 [--device fold_open] [--trees this,old] [--semi 0|64] [--late 0|1] [--out dir]
// The measuring block is NOT copied: it is cut out of tools/v2/game_check.mjs as text (from "const al = await page.evaluate(" to "R.alloc = al;") and run in the page
// as it stands, after the steps game_check takes before it with --only alloc (ten ticks and a draw, a screenshot, the bot). One browser per page, one page at a time,
// each tree served by a static server that is tools/serve.mjs line for line (its root is the only difference). The verdict is game_check's own:
// standing <= shell + 12288 and fight <= shell + 20480 (medians of the repeats).
// --semi N  the young generation is N MB (V8 --min-semi-space-size / --max-semi-space-size): no collection falls into a window, so the heap difference of a window is the
//           true rate per frame (the gate's own flags let a collection fall into a window, and then the window reads about 1 KB whatever was allocated)
// --late 1  after the block: 1500 more standing frames, then five more standing windows of 240 frames (is "standing" a transient after the shell stub?)
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { installBot } from './game_bot.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const DEV = String(args.device || 'fold_open'), OLD = args.old ? String(args.old) : null, SEMI = Number(args.semi || 0), LATE = !!Number(args.late || 0), OUT = String(args.out || '/tmp/claude-0/v2/magicfixverify');
const WANT = String(args.trees || 'this,old').split(',');
const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(path.join(HERE, 'tools/v2/game_check.mjs'), 'utf8'), K0 = 'const al = await page.evaluate(', i0 = src.indexOf(K0), i1 = src.indexOf('R.alloc = al;');
if (i0 < 0 || i1 < i0) { console.log('the alloc block was not found in tools/v2/game_check.mjs'); process.exit(2); }
const BLOCK = src.slice(i0 + K0.length, i1).trim().replace(/\);$/, '');   // "async () => { ... }" exactly as game_check has it
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const serve = (root, port) => new Promise((done) => {
  const srv = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]);
    if (u === '/') u = '/index.html';
    const f = path.join(root, u);
    if (!f.startsWith(root)) { res.writeHead(403); res.end(); return; }
    fs.readFile(f, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  });
  srv.listen(port, () => done(srv));
});
const med = (a) => { const q = [...a].sort((x, y) => x - y); return q.length % 2 ? q[(q.length - 1) / 2] : Math.round((q[q.length / 2 - 1] + q[q.length / 2]) / 2); };
const stamp = () => new Date().toISOString().slice(11, 19);
/** in the page, after the block: more standing frames, then five more standing windows (the block's own measure, written again: its closures are gone) */
function late() {
  const g = window.__game, sc = window.__v2.scene, B = window.__bot, NONE = {}, resK = sc.perf.resK; sc.perf.resK = 0.08;
  const gc = () => { window.gc(); window.gc(); }, mem = () => performance.memory.usedJSHeapSize;
  const measure = (n) => { gc(); const m0 = mem(); for (let i = 0; i < n; i++) { B.act = NONE; g.tick(1 / 60); g.alpha = 0.5; g.render(); } const m1 = mem(); return Math.round((m1 - m0) / n); };
  sc.sim.reset(); sc.cam.snap = true; for (let i = 0; i < 1500; i++) { B.act = NONE; g.tick(1 / 60); g.alpha = 0.5; g.render(); }
  const out = [measure(240), measure(240), measure(240), measure(240), measure(240)]; sc.perf.resK = resK; return out;
}

fs.mkdirSync(OUT, { recursive: true });
const TREES = []; if (WANT.includes('this')) TREES.push({ name: 'this tree', root: HERE }); if (WANT.includes('old') && OLD) TREES.push({ name: 'old tree ' + OLD, root: path.resolve(OLD) });
const FLAGS = '--expose-gc' + (SEMI ? ` --min-semi-space-size=${SEMI} --max-semi-space-size=${SEMI}` : '');
const GL_ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=' + FLAGS];
const base = 9100 + Math.floor(Math.random() * 200), errs = [];
console.log(`${stamp()} ${DEV} · js flags "${FLAGS}" · late windows ${LATE ? 'yes' : 'no'} · block ${BLOCK.length} chars of game_check.mjs`);
for (let i = 0; i < TREES.length; i++) {
  const T = TREES[i], t0 = Date.now(); let srv = null, browser = null;
  try {
    srv = await serve(T.root, base + i);
    browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: GL_ARGS });
    const ctx = await browser.newContext(contextOptions(DEV)), page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`[${T.name}] ` + String(e).slice(0, 300)));
    await page.goto(`http://localhost:${base + i}/index.html?scene=v2g&area=slice0&v2auto=0&v2aa=0&v2res=0.5612`);
    await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 120000 });
    const info = await page.evaluate(() => { const v = window.__v2, g = window.__game; g._pageHidden = true; for (let k = 0; k < 10; k++) g.tick(1 / 60); g.render(); return { area: v.area, tier: v.scene.fx?.tier, enemies: v.scene.sim.enemies.length, semi: 0 }; });
    await page.waitForTimeout(120); await page.screenshot({ path: `${OUT}/gate_${DEV}_${i}.png` });
    await page.evaluate(installBot);
    const t1 = Date.now(), al = await page.evaluate(`(${BLOCK})()`), t2 = Date.now();
    const shell = med(al.shell), idle = med(al.idle), play = med(al.play), ok = al.gc && idle <= shell + 12288 && play <= shell + 20480;
    console.log(`${stamp()} ${T.name} · ${info.area} · ${info.enemies} enemies · tier ${info.tier} · load ${((t1 - t0) / 1000).toFixed(0)} s · block ${((t2 - t1) / 1000).toFixed(0)} s (${Math.round((t2 - t1) / 5520)} ms a frame)`);
    console.log(`   shell ${shell} (${al.shell.join('/')}) · standing ${idle} (${al.idle.join('/')}) · fight ${play} (${al.play.join('/')}) · standing over shell ${idle - shell} of 12288 · fight over shell ${play - shell} of 20480 -> ${ok ? 'ok' : 'FAIL'}`);
    if (LATE) { const lt = await page.evaluate(late); console.log(`   standing after 1500 more frames: ${med(lt)} (${lt.join('/')})`); }
    await ctx.close();
  } catch (e) { errs.push(`[tool, ${T.name}] ` + (e?.stack ?? e)); }
  if (browser) await browser.close(); if (srv) srv.close();
}
for (const e of errs) console.log('ERR ' + e);
console.log(errs.length ? `FAILED: ${errs.length} errors` : 'DONE');
process.exit(errs.length ? 1 : 0);
