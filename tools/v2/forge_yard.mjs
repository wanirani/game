// Pictures of the yard (tools/v2/forge_yard.html) at the game's camera, and the price of every piece.
//   node tools/v2/forge_yard.mjs --count [name,name]                          triangles by texture of every piece of iron.js / fort.js, both nights (no browser)
//   TMPDIR=/dev/shm node tools/v2/forge_yard.mjs --out <dir> [--yard yard_forge_now] [--only roster,gallery] [--device fold_open] [--at x,z] [--flags p4_yard_a,p4_yard_b] [--js "code"] [--raw]
// Prints per bay: static triangles seen, draws, texture memory. --at: the hunter's place in the bay (from its left end); --js runs in the page before the picture (scene = window.__v2.scene).
import fs from 'node:fs';
import path from 'node:path';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const { PROPS } = await import('../../src/v2/env/props.js');
if (args.count) {
  const before = new Set(Object.keys(PROPS)); await import('../../src/v2/env/iron.js'); try { await import('../../src/v2/env/fort.js'); } catch (e) { if (!/Cannot find/.test(String(e))) throw e; }
  const { Geo } = await import('../../src/v2/env/geo.js'), { WEAR } = await import('../../src/v2/env/wear.js'), W = { lights: [], light: { ambient: [0.3, 0.3, 0.3], moon: [0.2, 0.2, 0.2], moonDir: [0, 1, 0], shade: [0, -1] } };
  for (const n of args.count === true ? Object.keys(PROPS).filter((k) => !before.has(k)) : args.count.split(',')) {
    const r = ['now', 'past'].map((a) => { WEAR.age = a; const G = new Geo(W); G.round = true; G.cnt = new Map(); PROPS[n](G, 0, 0, 0, {}); return [G.tris, [...G.cnt].map(([k, v]) => k.slice(5) + ' ' + v).join(', ')]; });
    let live = ''; { WEAR.age = 'now'; const T = [0, 1].map((phase) => { const G = new Geo(W); G.round = true; G.cnt = new Map(); PROPS[n](G, 0, 0, 0, { phase }); return G.tris; }); live = T[0] === T[1] ? '' : `  !! phase 0 / 1 differ: ${T}`; }
    console.log(`${n.padEnd(14)} ${String(r[0][0]).padStart(6)} ${String(r[1][0]).padStart(6)}   ${r[0][1]}${live}`);
  }
  process.exit(0);
}
const { chromium } = await import('playwright-core'), { start } = await import('../serve.mjs'), { contextOptions } = await import('../qa/lib/viewports.mjs'), Y = await import('./forge_yard_area.js');
const OUT = String(args.out), yards = String(args.yard ?? 'yard_forge_now').split(','), only = args.only ? String(args.only).split(',') : null; fs.mkdirSync(OUT, { recursive: true });
const port = 8900 + Math.floor(Math.random() * 700), srv = await start(port); let bad = 0;
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const y of yards) {
    const ctx = await browser.newContext(contextOptions(String(args.device ?? 'fold_open'))), page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push('[pageerror] ' + String(e.stack ?? e.message).slice(0, 600))); page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /v2g|world/.test(m.text()))) errs.push(m.text().slice(0, 300)); });
    await page.goto(`http://localhost:${port}/tools/v2/forge_yard.html?scene=v2g&area=${y}&v2auto=0&v2story=0&piece=4`);
    await page.waitForFunction(() => window.__v2 && ((window.__v2.ready && window.__v2.scene?.sim) || window.__v2.error), null, { timeout: 120000 }).catch((e) => { console.log(errs.join('\n')); throw e; });
    await page.addStyleTag({ content: 'body * { visibility: hidden !important; } #v2g-gl { visibility: visible !important; } body { background: #000; }' });
    await page.evaluate(() => { window.__game._pageHidden = true; window.__v2.scene.sim.update = function () {}; });
    if (args.flags) { await page.evaluate((f) => { const sc = window.__v2.scene, o = { ...(sc.worldFlags || {}) }; for (const k of f) o[k] = true; sc.setWorldFlags(o); }, String(args.flags).split(',')); await page.evaluate(() => { for (let i = 0; i < 400; i++) window.__game.tick(1 / 60); }); await page.waitForTimeout(1500); }
    const sp = Y.YARDS[y]().spawns;
    for (const key of Object.keys(sp)) {
      if (key === 'default' || (only && !only.includes(key))) continue;
      const S = sp[key], at = args.at ? String(args.at).split(',').map(Number) : null, x = S.x + (at ? at[0] : 0), z = at ? at[1] : S.z;
      const r = await page.evaluate(([x, z, js]) => {
        const g = window.__game, v = window.__v2, sc = v.scene, h = sc.sim.hero; let gy = -1e9; for (const b of sc.W.boxes) if (b.walk && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 > gy) gy = b.y1;
        h.x = x; h.z = z; h.y = gy > -1e8 ? gy : 0; h.vx = h.vz = h.vy = 0; h.fx = 0; h.fz = -1; sc.cam.snap = true; let extra = null; if (js) extra = (0, eval)(js); for (let i = 0; i < 24; i++) g.tick(1 / 60); sc.cam.snap = true; g.tick(1 / 60); g.render(); const st = v.stats;
        return { extra, sec: v.section, stat: st.env?.visibleStaticTris, sdraws: st.env?.staticDraws, draws: st.gl?.draws, tris: st.gl?.tris, texMB: +((st.gl?.texBytes ?? 0) / 1048576).toFixed(1) };
      }, [x, z, typeof args.js === 'string' ? args.js : null]);
      await page.screenshot({ path: path.join(OUT, `${y.replace('yard_', '')}_${key}${args.tag ? '_' + args.tag : ''}.png`) }); console.log(y, key, JSON.stringify(r));
    }
    console.log(`${y}: ${errs.length ? errs.slice(0, 6).join(' | ') : 'no page errors'}`); bad += errs.length; await ctx.close();
  }
} finally { await browser.close(); srv.close(); }
process.exit(bad ? 1 : 0);
