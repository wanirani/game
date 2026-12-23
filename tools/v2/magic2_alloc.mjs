// MAGIC (piece 2, round 3): bytes a frame of the convent's fights (tick + draw, JS heap, no collection inside a window) - the way of game_check's `alloc` (tiny picture, settled first), in chapter 2.
//   node tools/v2/magic2_alloc.mjs [--device fold_open|phone2] [--tier mid] [--top 1 = who allocates (sampling profiler)]
// Places: the mirror corridor standing · its maids · the chapel with two nuns and seven candles · the bride (free, then with four lit glasses).
import { chromium } from 'playwright-core';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; }, port = 8900 + Math.floor(Math.random() * 90), srv = await start(port);
const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc --min-semi-space-size=32 --max-semi-space-size=32'] }); let code = 0;
try {
  const pg = await (await br.newContext(contextOptions(opt('device', 'fold_open')))).newPage(); pg.on('pageerror', (e) => { console.log('[pageerror]', e.message); code = 1; });
  await pg.goto(`http://localhost:${port}/index.html?scene=v2g&piece=2&area=convent_now&v2auto=0&v2story=0&v2tier=${opt('tier', 'mid')}`); await pg.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 100000 });
  await pg.evaluate(async () => {
    const sc = window.__v2.scene, g = window.__game; g._pageHidden = true; sc.perf.resK = 0.08; const inp = () => {}; const A = sc.sim._buf; let n = 0;
    window.R = (k) => { for (let i = 0; i < k; i++, n++) { const h = sc.sim.hero; h.hp = h.hpMax; if (n % 24 < 1) A.attack = true; g.tick(1 / 60); g.alpha = 0.5; g.render(); } }; window.R0 = (k) => { for (let i = 0; i < k; i++) { g.tick(1 / 60); g.alpha = 0.5; g.render(); } };
    window.W = (f, k = 240) => { window.gc(); window.gc(); const m = performance.memory.usedJSHeapSize; f(k); return Math.round((performance.memory.usedJSHeapSize - m) / k); };
    window.to = (x, z) => { const h = sc.sim.hero; h.x = h._px = x; h.z = h._pz = z; h.y = h._py = 0; sc.cam.snap = true; };
    window.off = () => { for (const e of sc.sim.enemies) { e.active = false; e.hid = true; if (e.x < 20000) e.x += 30000; } };
    window.put = (kind, x, z) => { const e = sc.sim.addEnemy({ kind, x, z, active: true }); e.active = true; e.hid = false; e.hp = e.hpMax = 1e7; return e; };
    window.LU = (await import('/src/v2/play/lightables.js')).lightUp;
  });
  const cdp = opt('top') ? await pg.context().newCDPSession(pg) : null;
  const run = async (name, setup, fight) => {
    await pg.evaluate(setup); await pg.evaluate((f) => { (f ? window.R : window.R0)(500); }, fight); if (cdp) await cdp.send('HeapProfiler.startSampling', { samplingInterval: 512 });
    const v = []; for (let i = 0; i < 5; i++) v.push(await pg.evaluate((f) => window.W(f ? window.R : window.R0), fight)); const m = [...v].sort((a, b) => a - b)[2]; console.log(name.padEnd(34), String(m).padStart(7), 'bytes a frame  (' + v.join(' ') + ')');
    if (cdp) { const { profile } = await cdp.send('HeapProfiler.stopSampling'), T = new Map(); const w = (q) => { const f = q.callFrame, k = f.functionName + ' ' + f.url.split('/').slice(-2).join('/') + ':' + (f.lineNumber + 1); T.set(k, (T.get(k) ?? 0) + q.selfSize); q.children.forEach(w); }; w(profile.head); for (const [k, b] of [...T].sort((a, c) => c[1] - a[1]).slice(0, 14)) console.log('      ', k.padEnd(60), Math.round(b / 1024), 'KB'); }
  };
  await run('corridor, standing', 'off(); to(3300, 1150)', false);
  await run('corridor, two maids', 'off(); to(3300, 1150); put("mirror_maid", 3400, 1160); put("mirror_maid", 3230, 1120); 1', true);
  await run('chapel, two nuns', 'off(); to(6300, 1100); put("ghost_nun", 6420, 1120); put("ghost_nun", 6200, 1100); 1', true);
  await run('bride, free', 'off(); to(10620, 960); { const e = __v2.scene.sim.enemies.find((q) => q.def && q.def.boss); e.x -= 30000; e.active = true; e.hid = false; e.hp = e.hpMax = 1e7; } 1', true);
  await run('bride, four glasses lit', 'for (const q of __v2.scene.sim.lits) if (q.group === "bride" && !q.lit) LU(__v2.scene.sim, q); 1', true);
} catch (e) { console.log('[tool]', e.message.slice(0, 500)); code = 1; }
await br.close(); srv.close?.(); process.exit(code);
