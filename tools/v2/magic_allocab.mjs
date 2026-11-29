// MAGIC-VERIFY lane — WHO allocates in the scene standing still? The measurement of tools/v2/game_check.mjs --only alloc (JS heap per tick + draw, test
// route slice0, tiny picture, collector exposed), repeated in ONE page with the MAGIC lane's per-tick work switched off and on, interleaved:
//   asIs      the scene as it is (fx.begin -> rules -> fx.advance, Magic.tick every tick)
//   noMagic   Magic.tick does nothing
//   oldOrder  Magic.tick does nothing AND the effect engine is advanced by fx.update before the rules (the tick as it was before MAGIC 1b)
//   shell     the v1 shell alone (scene update and render stubbed), as game_check measures it
//   node tools/v2/magic_allocab.mjs [--device fold_open] [--repeats 7]
// Medians of the repeats, bytes per frame. The difference asIs - oldOrder is what the lane's tick costs in garbage in this container, this hour.
import { chromium } from 'playwright-core';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { argsOf } from './whip_lib.mjs';

const args = argsOf(process.argv), DEV = String(args.device || 'fold_open'), REP = Number(args.repeats || 7);
const port = 9100 + Math.floor(Math.random() * 300), srv = await start(port);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const errs = []; let out = null;
try {
  const ctx = await browser.newContext(contextOptions(DEV)), page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push('[page] ' + String(e).slice(0, 300)));
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&area=slice0&v2auto=0&v2aa=0&v2res=0.5612`);
  await page.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 180000 });
  out = await page.evaluate((REP) => {
    const g = window.__game, v = window.__v2, sc = v.scene, fx = sc.fx, mg = sc.mg; g._pageHidden = true;
    const gc = () => { window.gc(); window.gc(); }, mem = () => performance.memory.usedJSHeapSize;
    const run = (n) => { for (let i = 0; i < n; i++) { g.tick(1 / 60); g.alpha = 0.5; g.render(); } };
    const measure = (n) => { gc(); const m0 = mem(); run(n); return Math.round((mem() - m0) / n); };
    sc.sim.reset(); sc.cam.snap = true; fx.clear(); sc.perf.resK = 0.08;
    const upd0 = fx.update.bind(fx), nop = () => {}, oldBegin = (dt) => upd0(dt);
    const MODES = {
      asIs: () => { delete fx.begin; delete fx.advance; delete mg.tick; },
      noMagic: () => { delete fx.begin; delete fx.advance; mg.tick = nop; },
      oldOrder: () => { fx.begin = oldBegin; fx.advance = nop; mg.tick = nop; },
    };
    // every mode is run long enough before anything is measured: the code of each path is optimised
    for (const k of ['asIs', 'noMagic', 'oldOrder', 'asIs']) { MODES[k](); run(900); }
    const R = { asIs: [], noMagic: [], oldOrder: [], shell: [] };
    for (let r = 0; r < REP; r++) for (const k of ['asIs', 'noMagic', 'oldOrder']) { MODES[k](); run(60); R[k].push(measure(240)); }
    MODES.asIs();
    sc.update = function () {}; sc.render = function () {}; for (let i = 0; i < 3; i++) R.shell.push(measure(240)); delete sc.update; delete sc.render;
    const med = (a) => { const q = [...a].sort((x, y) => x - y); return q[q.length >> 1]; };
    return { repeats: R, median: Object.fromEntries(Object.entries(R).map(([k, a]) => [k, med(a)])), enemies: sc.sim.enemies.length, area: v.area, tier: fx.tier, gc: !!window.gc };
  }, REP);
} catch (e) { errs.push('[tool] ' + (e?.stack ?? e)); }
await browser.close(); srv.close?.();
if (out) { console.log(`${DEV} · ${out.area} · ${out.enemies} enemies · tier ${out.tier}`); for (const [k, a] of Object.entries(out.repeats)) console.log(`  ${k.padEnd(9)} median ${String(out.median[k]).padStart(6)} bytes per frame   repeats ${a.join(' / ')}`); console.log(`  asIs - oldOrder = ${out.median.asIs - out.median.oldOrder} bytes per frame · asIs - noMagic = ${out.median.asIs - out.median.noMagic} · gate of game_check: standing <= shell + 12288 = ${out.median.shell + 12288}`); }
for (const e of errs) console.log('ERR ' + e);
console.log(errs.length ? `FAILED: ${errs.length} errors` : 'ALL OK');
process.exit(errs.length ? 1 : 0);
