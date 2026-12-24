// BODIES (piece 4): the oath's bodies inside the real game (its light, its camera, its renderer), beside the hunter; and what they cost.
//   node tools/v2/oath_look.mjs [--area eshville_now] [--piece 4] [--out /tmp/claude-0/v4/bodies/game] [--none] (--none: only load the area and look for errors)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; }, AREA = opt('area', 'eshville_now'), PIECE = opt('piece', '4'), OUT = opt('out', '/tmp/claude-0/v4/bodies/game'), port = 8200 + Math.floor(Math.random() * 700), srv = await start(port), errs = [];
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await (await browser.newContext(contextOptions('fold_open'))).newPage(); page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 3).join(' | '))); page.on('console', (m) => { if (m.type() === 'error') errs.push('[console] ' + m.text().slice(0, 300)); });
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&area=${AREA}&v2auto=0&v2story=0&piece=${PIECE}`); await page.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 100000 }).catch(() => {});
  console.log(JSON.stringify(await page.evaluate(() => { const g = window.__game; g._pageHidden = true; for (let i = 0; i < 260; i++) g.tick(1 / 60); g.render(); return { ready: window.__v2?.ready, error: String(window.__v2?.error ?? ''), area: window.__v2?.area }; })));
  if (!argv.includes('--none')) {
    console.log(JSON.stringify(await page.evaluate(async () => {
      const sc = window.__v2.scene, c = sc.cast, ids = ['bran', 'gareth', 'ember_knight', 'ember_knight', 'osvin']; await c.load([...new Set(ids)].map((model) => ({ model })), [], { texCap: sc.perf.texCap });
      const h = sc.sim.hero, A = ids.map((id) => c.actor(id, null, {})), draw = sc.heroA.draw.bind(sc.heroA); window.__A = A; window.__clip = ['idle', 'idle', 'idle_combat', 'idle_combat', 'idle'];
      const M = await import('/src/v2/play/motion.js'); const place = [[-70, 6], [-160, -30], [75, 0], [140, -20], [205, 10]];
      window.__step = (n) => { for (let i = 0; i < n; i++) A.forEach((a, k) => { a.dx = k > 1 ? -0.8 : 0.8; a.dz = -0.6; if (a.anim.cur?.name !== window.__clip[k]) a.anim.play(window.__clip[k], { fade: 0.1 }); a.anim.update(1 / 60); M.drivePerson(a, { x: h.x + place[k][0], y: h.y, z: h.z + place[k][1] }, 1 / 60); }); };
      window.__step(30); A[2].opt.heat = 0; A[3].opt.heat = 1; A[2].wopt && (A[2].wopt.heat = 0);
      sc.heroA.draw = (cr, m) => { draw(cr, m); A.forEach((a, k) => { a.place(h.x + place[k][0], h.y, h.z + place[k][1]); a.draw(cr); }); }; return A.map((a) => a.asset.id + ' ' + a.asset.tris);
    })));
    const shot = async (n) => { await page.evaluate(() => { const g = window.__game; window.__step(20); g.render(); }); fs.writeFileSync(`${OUT}/${n}.jpg`, await page.screenshot({ type: 'jpeg', quality: 92 })); };
    await shot('stand'); await page.evaluate(() => { window.__clip = ['guard_walk', 'axe_chop', 'relieved', 'heavy', 'talk1']; }); await shot('act'); await page.evaluate(() => { window.__clip = ['shield_plant', 'relieved', 'rattle', 'idle', 'lean']; window.__A[1].helm = false; window.__A[1].clasp = 1; window.__A[1].opt.heat = 0; }); await shot('rest'); await shot('rest2');
  }
} catch (e) { errs.push(String(e.stack ?? e)); }
console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'no page error'); await browser.close(); srv.close?.(); process.exit(errs.length ? 1 : 0);
