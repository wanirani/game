// Pictures of places at the game's own camera (scene v2g, no story, nobody wakes): the changing parts, lights and people are there as in the game.   docs/v2/AREA_FORMAT.md 17.2
//   node tools/v2/v2g_places.mjs --out <dir> --spots '[["name","area",x,z,"flag,flag",{ "lit": ["c1"], "js": "..." }],...]' [--device fold_open] [--scale 1]
// Prints for every place: static triangles seen, draws, texture memory. One browser, one page per area + state.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const OUT = String(args.out), DEV = String(args.device || 'fold_open'), spots = JSON.parse(fs.existsSync(String(args.spots)) ? fs.readFileSync(String(args.spots), 'utf8') : String(args.spots)).filter((s) => !args.only || new RegExp(args.only).test(s[0]));
fs.mkdirSync(OUT, { recursive: true });
const port = 8200 + Math.floor(Math.random() * 700), srv = await start(port), num = {}; let bad = 0;
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  const groups = new Map(); for (const s of spots) { const k = s[1] + '|' + (s[4] ?? ''); (groups.get(k) ?? groups.set(k, []).get(k)).push(s); }
  for (const [key, list] of groups) {
    const [area, fl] = key.split('|'), ctx = await browser.newContext(contextOptions(DEV)), page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push('[pageerror] ' + String(e.stack ?? e.message).slice(0, 400))); page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /v2g|world/.test(m.text()))) errs.push(m.text().slice(0, 200)); });
    await page.goto(`http://localhost:${port}/index.html?scene=v2g&area=${area}&v2auto=0&v2story=0&piece=2`);
    await page.waitForFunction(() => window.__v2 && ((window.__v2.ready && window.__v2.scene?.sim) || window.__v2.error), null, { timeout: 120000 });
    if (fl) await page.evaluate((flags) => { const sc = window.__v2.scene, o = { ...(sc.worldFlags || {}) }; for (const f of flags) o[f] = true; sc.setWorldFlags(o); }, fl.split(','));
    if (fl) await page.waitForFunction(() => { const w = window, ok = w.__v2.ready && w.__v2.scene?.sim && w.__v2.scene.fadeA < 0.5; w.__okT = ok ? w.__okT ?? performance.now() : null; return ok && performance.now() - w.__okT > 2500; }, null, { timeout: 600000 }); await page.waitForFunction(() => window.__v2.ready && window.__v2.scene?.sim, null, { timeout: 120000 });   // (DRESS: on a busy machine `ready` came a moment before the rules stood)
    if (!args.hud) await page.addStyleTag({ content: 'body * { visibility: hidden !important; } #v2g-gl { visibility: visible !important; } body { background: #000; }' });
    await page.evaluate(() => { const g = window.__game, sc = window.__v2.scene; g._pageHidden = true; sc.sim.update = function () {}; });
    for (const [name, , x, z, , o = {}] of list) {
      const r = await page.evaluate(([x, z, o]) => {
        const g = window.__game, v = window.__v2, sc = v.scene, h = sc.sim.hero; let gy = -1e9;
        for (const b of sc.W.boxes) if (b.walk && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 > gy) gy = b.y1;
        for (const e of sc.sim.enemies) { e.x0 ??= e.x; e.x = o.foes ? e.x0 : -99999; }
        for (const q of sc.sim.lits ?? []) q.lit = (o.lit ?? []).includes(q.id) || q.lit === true;
        h.x = x; h.z = z; h.y = gy; h.vx = h.vz = h.vy = 0; if (o.face) { h.fx = o.face[0]; h.fz = o.face[1]; } sc.cam.snap = true; let extra = null; if (o.js) extra = (0, eval)(o.js);
        for (let i = 0; i < 16; i++) g.tick(1 / 60); sc.cam.snap = true; g.tick(1 / 60); g.render(); const st = v.stats;
        return { extra, sec: v.section, draws: st.gl?.draws, tris: st.gl?.tris, stat: st.env?.visibleStaticTris, sdraws: st.env?.staticDraws, chunks: st.env?.visibleChunks, texMB: +((st.gl?.texBytes ?? 0) / 1048576).toFixed(1) };
      }, [x, z, o]);
      await page.screenshot({ path: path.join(OUT, name + '.png') }); num[name] = r; console.log(name, JSON.stringify(r));
    }
    console.log(`${key}: ${errs.length ? errs.slice(0, 6).join(' | ') : 'no page errors'}`); bad += errs.length; await ctx.close();
  }
} finally { await browser.close(); srv.close(); }
if (args.numbers) fs.writeFileSync(String(args.numbers), JSON.stringify(num, null, 1));
process.exit(bad ? 1 : 0);
