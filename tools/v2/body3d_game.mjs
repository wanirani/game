// BODY: the real scene, close: the hero (or a person) in the running game, cut out of the fold's picture and enlarged - feet on steps, people who look at him, the pose between two ticks.
//   node tools/v2/body3d_game.mjs --area eshville_now --at "3900,1290,0,1" [--input up|down|left|right|none] [--ticks 6,12,18] [--find steps|people] [--who <actor id>] [--out f.png]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const area = opt('area', 'eshville_now'), out = opt('out', '/tmp/claude-0/v3d/body/game.png'), port = 8200 + Math.floor(Math.random() * 700), srv = await start(port); let code = 0;
const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  const pg = await (await br.newContext(contextOptions('fold_open'))).newPage(); pg.on('pageerror', (e) => { console.log('[pageerror]', e.message, (e.stack ?? '').split('\n')[1]); code = 1; });
  await pg.goto(`http://localhost:${port}/index.html?scene=v2g&area=${area}&v2auto=0&v2tier=mid&v2story=0`); await pg.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 100000 });
  if (opt('find', '')) console.log(JSON.stringify(await pg.evaluate((what) => { const sc = window.__v2.scene, B = sc.W.boxes; if (what === 'people') return sc.people.list.map((p) => [p.id, Math.round(p.x), Math.round(p.y), Math.round(p.z), p.on, p.clip]); return B.filter((b) => b.walk && b.y1 > 4 && (b.x1 - b.x0) < 400 && (b.z1 - b.z0) < 40).map((b) => [b.x0, b.x1, b.z0, b.z1, b.y1].map(Math.round)).slice(0, 60); }, opt('find'))));
  const [x, z, dx, dz] = opt('at', '0,0,1,0').split(',').map(Number), ticks = opt('ticks', '6,12,18,24').split(',').map(Number), who = opt('who', ''), inp = opt('input', 'none'), D = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0], none: [0, 0] }[inp];
  await pg.evaluate(([x, z, dx, dz]) => { const sc = window.__v2.scene, g = window.__game, h = sc.sim.hero; g._pageHidden = true; let y = 0; for (const b of sc.W.boxes) if (b.walk && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 < 1500) y = Math.max(y, b.y1); h.x = h._px = x; h.z = h._pz = z; h.y = h._py = sc.visY = sc.visYP = y; h.vx = h.vz = h.vy = 0; h.dirX = dx; h.dirZ = dz; sc.heroA.dx = dx; sc.heroA.dz = dz; sc.cam.snap = true; for (let i = 0; i < 40; i++) { h.hp = h.hpMax; g.tick(1 / 60); if (i % 8 === 0) g.render(); } }, [x, z, dx, dz]);
  const shots = []; let t = 0;
  for (const k of ticks) {
    const c = await pg.evaluate(([n, D, who]) => { const sc = window.__v2.scene, g = window.__game, h = sc.sim.hero, up = sc.sim.update.bind(sc.sim); if (!sc.sim._bodyIn) { sc.sim._bodyIn = true; sc.sim.update = (dt, i) => { i.mx = window.__D[0]; i.mz = window.__D[1]; return up(dt, i); }; } window.__D = D; for (let i = 0; i < n; i++) { h.hp = h.hpMax; g.tick(1 / 60); } g.alpha = 1; g.render(); const p = who ? sc.people.byId(who) : null, q = p ?? h, m = sc.vp, y = (p ? p.y : h.y) + 52, w = m[3] * q.x + m[7] * y + m[11] * q.z + m[15]; return [(m[0] * q.x + m[4] * y + m[8] * q.z + m[12]) / w * 0.5 + 0.5, 0.5 - (m[1] * q.x + m[5] * y + m[9] * q.z + m[13]) / w * 0.5, [h.x, h.y, h.z].map(Math.round), h.anim]; }, [k - t, D, who]); t = k;
    const vs = pg.viewportSize(), W = +opt("cut", 170), H = Math.round(W * 1.18), clip = { x: Math.max(0, c[0] * vs.width - W / 2), y: Math.max(0, c[1] * vs.height - H / 2), width: W, height: H }; shots.push((await pg.screenshot({ clip })).toString('base64')); console.log(k, JSON.stringify(c.slice(2)));
  }
  const url = await pg.evaluate(async (S) => { const im = await Promise.all(S.map((b) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + b; }))), c = document.createElement('canvas'), w = 300, h = Math.round(300 * im[0].height / im[0].width); c.width = w * im.length; c.height = h; const g = c.getContext('2d'); im.forEach((i, k) => g.drawImage(i, k * w, 0, w, h)); return c.toDataURL('image/png'); }, shots);
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', out);
} catch (e) { console.log('[tool]', e.message); code = 1; }
await br.close(); srv.close?.(); process.exit(code);
