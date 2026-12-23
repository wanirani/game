// GROUND (3D edition, round 2): stills of places, not of a fight - the real scene (v2g) at the game's own camera, no HUD, no enemies; and the same place near.
//   node tools/v2/ground_shot.mjs --area eshville_now --spots "inn:1800,170;well:3900,330,n" [--out dir] [--device fold_open] [--flags a,b] [--smash 14] (break every jar, crate and barrel within 260 and wait so many ticks)
// a spot: name:x,z[,n[,k[,dx,dy]]]   n = also a near still (the eye moved k = 0.55 of the way to the hero, shifted dx right and dy up)
// Prints draws / triangles / texture memory per spot. One browser, one page.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const OUT = String(args.out || '/tmp/claude-0/v3d/ground/now'), AREA = String(args.area || 'eshville_now'), FLAGS = args.flags ? String(args.flags).split(',') : [];
const SPOTS = String(args.spots || '').split(';').filter(Boolean).map((s) => { const [name, r] = s.split(':'), q = r.split(','); return { name, x: +q[0], z: +q[1], near: q[2] === 'n', k: +(q[3] ?? 0.55), dx: +(q[4] ?? 0), dy: +(q[5] ?? 0) }; });
fs.mkdirSync(OUT, { recursive: true });
const port = 8200 + Math.floor(Math.random() * 700), srv = await start(port), errs = [];
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  const ctx = await browser.newContext(contextOptions(String(args.device || 'fold_open'))), page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&area=${AREA}&v2auto=0&v2tier=${args.tier || 'mid'}&v2story=0`);
  await page.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 120000 });
  await page.evaluate(async (flags) => {
    const sc = window.__v2.scene, g = window.__game; g._pageHidden = true;
    if (flags.length) { sc.setWorldFlags(Object.fromEntries(flags.map((f) => [f, true]))); for (let i = 0; i < 400; i++) { try { g.tick(1 / 60); } catch { /* between worlds */ } await new Promise((r) => setTimeout(r, 40)); if (i > 4 && !sc._go && !sc.state?.loading && sc.sim?.hero && window.__v2.ready) break; } }
    sc.hud.draw = () => {};
  }, FLAGS);
  for (const s of SPOTS) {
    const r = await page.evaluate(([s, smash]) => {
      const sc = window.__v2.scene, g = window.__game, h = sc.sim.hero; let gy = -1e9;
      for (const e of sc.sim.enemies) { e.x = -9000; e.z = -9000; e._px = e.x; e._pz = e.z; e.active = false; }
      for (const b of sc.W.boxes) if (b.walk && s.x >= b.x0 && s.x <= b.x1 && s.z >= b.z0 && s.z <= b.z1 && b.y1 > gy && b.y1 < 2000) gy = b.y1;
      h.x = h._px = s.x; h.z = h._pz = s.z; h.y = h._py = gy; h.vx = h.vy = h.vz = 0; h.onGround = true; h.dirX = 1; h.dirZ = 0; h.safe && Object.assign(h.safe, { x: s.x, y: gy, z: s.z }); sc.visY = sc.visYP = gy; sc.cam.snap = true; sc._whipReset = true;
      for (let i = 0; i < 50; i++) { h.hp = h.hpMax ?? h.hp; g.tick(1 / 60); if (i % 10 === 9) g.render(); } if (smash) { sc.sim.breakAt(s.x, s.z, 260, 'c1'); for (let i = 0; i < smash; i++) g.tick(1 / 60); } g.alpha = 1; g.render();
      const G = sc.glr.stats; return { draws: G.draws + (sc.fx?.stats.draws ?? 0), tris: Math.round(G.tris), world: sc.envStat.tris, worldDraws: sc.envStat.draws, texMB: +(G.texBytes / 1048576).toFixed(1) };
    }, [s, +(args.smash ?? 0)]);
    await page.screenshot({ path: `${OUT}/${AREA}_${s.name}.png` }); console.log(s.name, JSON.stringify(r));
    if (s.near) {
      await page.evaluate((s) => { const sc = window.__v2.scene, c = sc.cam, q = sc.camP, h = sc.sim.hero, d = Math.hypot(h.x - c.px, h.y + 60 - c.py, h.z - c.pz) * s.k; for (const o of [c, q]) { o.px += o.fx * d + s.dx; o.py += o.fy * d + s.dy; o.pz += o.fz * d; if (o === q) { q.px = c.px; q.py = c.py; q.pz = c.pz; } } window.__game.render(); }, s);
      await page.screenshot({ path: `${OUT}/${AREA}_${s.name}_near.png` });
    }
  }
} catch (e) { errs.push('[tool] ' + (e.stack || e.message)); }
await browser.close(); srv.close?.(); if (errs.length) console.log('ERRORS ' + errs.slice(0, 8).join('\n  ')); process.exit(errs.length ? 1 : 0);
