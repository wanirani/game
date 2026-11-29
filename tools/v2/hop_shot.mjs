// HOPFIX (2026-11-29): one still of a HOP in the real scene (v2g, no story) - the hero is put at a spot, walks at a thing, jumps with the stick held on it, is left
// alone, and the still is taken when he is at rest. For the owner's before / after picture (the hop at the trough of the square).
//   node tools/v2/hop_shot.mjs --area eshville_now --from 3404,600 --dir -1,0 [--run 0] [--out /tmp/claude-0/v2/hopfix/shots] [--name after] [--device fold_open]
//        [--nocarry 1]  the rules' carry is switched off in the page (sim._carry does nothing): where the body rested before HOPFIX
// One browser, one page. Prints one JSON line (where he rests, how many ticks he was carried).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const DEV = String(args.device || 'fold_open'), OUT = String(args.out || '/tmp/claude-0/v2/hopfix/shots'), AREA = String(args.area || 'eshville_now'), NAME = String(args.name || 'hop');
const [FX, FZ] = String(args.from || '3404,600').split(',').map(Number), [DX, DZ] = String(args.dir || '-1,0').split(',').map(Number), RUN = Number(args.run ?? 0), NOCARRY = !!args.nocarry;
fs.mkdirSync(OUT, { recursive: true });
const port = 8200 + Math.floor(Math.random() * 700), srv = await start(port);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errs = []; let code = 0;
try {
  const ctx = await browser.newContext(contextOptions(DEV)), page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message));
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&area=${AREA}&v2auto=0&v2tier=mid&v2story=0`);
  await page.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 180000 }).catch(() => {});
  const st = await page.evaluate(() => ({ ready: window.__v2?.ready, error: String(window.__v2?.error ?? '') })); if (!st.ready) throw new Error('scene not ready: ' + st.error);
  const info = await page.evaluate(([fx, fz, dx, dz, run, nocarry]) => {
    const v = window.__v2, sc = v.scene, g = window.__game, sim = sc.sim, h = sim.hero; g._pageHidden = true;
    for (const e of sim.enemies) { e.active = false; e.wakeBy = 'trigger'; }   // nobody joins the picture
    if (nocarry) sim._carry = () => 0;
    let gy = -Infinity; for (const b of sc.W.boxes) { if (fx < b.x0 || fx > b.x1 || fz < b.z0 || fz > b.z1 || !b.walk) continue; if (b.y1 > gy && b.y1 < 2000) gy = b.y1; }
    h.x = fx; h.z = fz; h.y = gy; h.vx = h.vz = h.vy = 0; h.onGround = true; h.dirX = dx; h.dirZ = dz; h.safe.x = fx; h.safe.z = fz; h.safe.y = gy; if (sc.cam) sc.cam.snap = true;
    // the scene's own tick steps the rules once with the pad's input: the hop's stick and jump are written into that input on its way in (nothing is stepped twice)
    const H = { mx: 0, mz: 0, jump: false, jumpHeld: false }, orig = sim.update.bind(sim);
    sim.update = (dt, inp) => { if (inp) { inp.mx = H.mx; inp.mz = H.mz; if (H.jump) { inp.jump = true; H.jump = false; } inp.jumpHeld = H.jumpHeld; } return orig(dt, inp); };
    const tick = (n, mx, mz, jump, held) => { for (let i = 0; i < n; i++) { h.hp = h.hpMax; H.mx = mx; H.mz = mz; if (jump && i === 0) H.jump = true; H.jumpHeld = held; g.tick(1 / 60); } };
    const c0 = sim.carryN | 0; tick(30, 0, 0, false, false); tick(run, dx, dz, false, false); tick(1, dx, dz, true, true); tick(50, dx, dz, false, true); tick(90, 0, 0, false, false); g.render();
    let inside = null; for (const b of sc.W.boxes) if (b.solid && b.y1 > h.y + 18 && b.y0 < h.y + 92 && h.x + 13.9 > b.x0 && h.x - 13.9 < b.x1 && h.z + 13.9 > b.z0 && h.z - 13.9 < b.z1) inside = [b.x0, b.x1, b.z0, b.z1, b.y1];
    return { rest: [+h.x.toFixed(1), +h.z.toFixed(1), +h.y.toFixed(1)], onGround: h.onGround, insideBox: inside, carriedTicks: (sim.carryN | 0) - c0, lost: sc.glr.gl.isContextLost() };
  }, [FX, FZ, DX, DZ, RUN, NOCARRY]);
  const f = `${OUT}/${AREA}_${NAME}.png`; await page.screenshot({ path: f }); console.log(JSON.stringify({ file: f, nocarry: NOCARRY, ...info }));
  if (info.lost) { errs.push('context lost'); code = 1; }
} catch (e) { errs.push('[tool] ' + (e.stack || e.message)); code = 1; }
await browser.close(); srv.close?.();
if (errs.length) { console.log('ERRORS:'); for (const e of errs.slice(0, 10)) console.log('  ' + e); code = 1; }
console.log(code ? 'FAIL' : 'OK'); process.exit(code);
