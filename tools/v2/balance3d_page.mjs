// BALANCE: are the model players honest? One fight in the REAL page (fold_open, the pad's own pointer handlers, the real hit-stop of the feel table, the real wake rules), the same players, beside the meter's numbers.
//   node tools/v2/balance3d_page.mjs [--fight sq] [--players beginner,usual,good] [--tries 6] [--diff normal]
import { chromium } from 'playwright-core';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { installBot } from './game_bot.mjs';
import { STEPS } from './balance3d.mjs';
import fs from 'node:fs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const S = STEPS.find((q) => q.id === String(args.fight ?? 'sq')), TRIES = +(args.tries ?? 6), port = 8950 + Math.floor(Math.random() * 40), srv = await start(port);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext(contextOptions('fold_open'))).newPage(); page.on('pageerror', (e) => console.log('[pageerror] ' + e.message));
await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2story=0&v2auto=0&v2res=0.3&v2area=${S.area}`);
await page.waitForFunction(() => window.__v2?.id === 'g' && window.__v2.ready && window.__v2.stats?.hud === 'ui', null, { timeout: 90000 });
await page.evaluate(installBot);
await page.evaluate((src) => { window.__mk = new Function(src.replace(/export /g, '') + '; return makePlayer;')(); }, fs.readFileSync(new URL('./balance3d_players.mjs', import.meta.url), 'utf8'));
for (const who of String(args.players ?? 'beginner,usual,good').split(',')) {
  const L = [];
  for (let k = 0; k < TRIES; k++) L.push(await page.evaluate(({ S, who, k }) => {
    const v = window.__v2, sc = v.scene, g = window.__game, sim = sc.sim, B = window.__bot, m = sc.hud.metrics(), btn = {}; for (const b of m.pad.buttons) btn[b.id === 'roll' ? 'dash' : b.id] = { cx: b.cx, cy: b.cy };
    let sd = 77 + k * 1301; const R = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), sd | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    sim.rest = null; sim.reset(); for (const e of sim.enemies) if (!S.g.includes(e.group)) { e.dead = true; e.hp = 0; e.active = false; }
    const h = sim.hero; h.x = S.start[0]; h.z = S.start[1]; h.hp = h.hpMax; sim.respawnAt(h.x, h.z); h.y = sim.rest.y; sc.fired.clear(); sc.cam.snap = true; h.safe.x = h.x; h.safe.z = h.z; h.safe.y = h.y;
    const pl = window.__mk(who, R, { bell: false, call: false }), w = { mx: 0, mz: 0 }, inp = {}, d0 = sim.deaths; let lost = 0, hp = h.hp, n = 0, hits = 0;
    const first = sim.enemies.filter((e) => !e.dead).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
    B.opt.ring = null; const now = () => { const H = sc.sim.hero; pl.think(sc.sim, inp, null); const act = sc.sim.enemies.some((e) => e.active && !e.dead && e.state !== 'dead');
      if (!act) { const e = first.find((q) => !q.dead && q.state !== 'dead'); if (e) { const dx = e.x - H.x, dz = e.z - H.z, l = Math.hypot(dx, dz) || 1; inp.mx = dx / l; inp.mz = dz / l; } }
      w.mx = inp.mx; w.mz = inp.mz; w.attack = !!inp.attack; w.dash = !!inp.dash && !inp.guard; w.guard = !!inp.guard; w.jump = !!inp.jump; return w; };
    const keep = B.decide; B.decide = now; B.touchSetup(m.pad.stick?.cx ?? 180, m.pad.stick?.cy ?? innerHeight * 0.68, 60, btn); g._pageHidden = true;
    while (n < 60 * 120) { n++; B.simT = -1; B.touchStep(); g.tick(1 / 60); const H = sc.sim.hero; if (H.hp < hp - 0.5) { lost += hp - H.hp; hits++; } hp = H.hp; if (H.dead) break; if (sc.sim.enemies.every((e) => e.dead || e.state === 'dead')) break; if (n % 120 === 0) { g.alpha = 1; g.render(); } }
    B.touchEnd(); B.decide = keep; return { t: n / 60, lost: lost / h.hpMax, win: !sc.sim.hero.dead && n < 7190, hits, presses: { ...B.ts.presses } };
  }, { S, who, k }));
  const W = L.filter((x) => x.win), Q = W.length ? W : L, av = (A, f) => A.reduce((a, x) => a + f(x), 0) / A.length;
  console.log(`page ${S.id} ${who.padEnd(9)} t ${av(Q, (x) => x.t).toFixed(1)} s · lost ${(100 * av(L, (x) => x.lost)).toFixed(0)} % · won ${W.length}/${L.length} · struck ${av(L, (x) => x.hits).toFixed(1)} · presses ${JSON.stringify(L[0].presses)} · times ${L.map((x) => x.t.toFixed(0)).join(' ')}`);
}
await browser.close(); srv.close?.(); process.exit(0);
