// MAGIC (piece 2, round 3): the convent's moments in the running game, whole pictures of the Fold (or a cut), frames side by side. One browser, one page, several moments one after another.
//   node tools/v2/magic2_look.mjs --area convent_now --set moments.json|"inline json" [--device fold_open] [--tier mid] [--q "&v2flags=.."] [--out dir] [--story 0]
//   a moment: { "name": "chapel1", "hero": [6550,1180,0,1], "js": "code before (sc, sim, h, F(n))", "frames": [0,6,12], "zoom": 0.5, "cut": [x,y,w,h in parts of the picture], "cols": 3, "warm": 30, "ask": "expression" }
//   sheets go to <out>/<name>.jpg. Enemies are put away unless "foes": true. window.__put(kind,x,z) sets one down awake.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const area = opt('area', 'convent_now'), out = opt('out', '/tmp/claude-0/v3d/p2/magic'), S = opt('set', '[]'), set = JSON.parse(S.trim()[0] === '[' ? S : fs.readFileSync(S, 'utf8')), port = 8200 + Math.floor(Math.random() * 700), srv = await start(port); let code = 0; fs.mkdirSync(out, { recursive: true });
const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  const pg = await (await br.newContext(contextOptions(opt('device', 'fold_open')))).newPage(); pg.on('pageerror', (e) => { console.log('[pageerror]', e.message, (e.stack ?? '').split('\n').slice(1, 4).join(' | ')); code = 1; }); pg.on('console', (m) => { if (['warning', 'error'].includes(m.type()) && !/GPU stall|Failed to load resource/.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, 240)); });
  await pg.goto(`http://localhost:${port}/index.html?scene=v2g&piece=2&area=${area}&v2auto=0&v2tier=${opt('tier', 'mid')}&v2story=${opt('story', '0')}${opt('q', '')}`); await pg.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 100000 });
  await pg.evaluate(() => {
    const sc = window.__v2.scene, g = window.__game; g._pageHidden = true; const F = (window.F = (n) => { for (let i = 0; i < n; i++) { const h = sc.sim.hero; h.hp = h.hpMax; g.tick(1 / 60); if (i % 10 === 9) g.render(); } });
    window.gy = (x, z) => { let y = 0; for (const b of sc.W.boxes) if (b.walk && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 < 1500) y = Math.max(y, b.y1); return y; };
    window.goto = (x, z, dx = 0, dz = 1) => { const h = sc.sim.hero; h.x = h._px = x; h.z = h._pz = z; h.y = h._py = sc.visY = sc.visYP = window.gy(x, z); h.dirX = dx; h.dirZ = dz; sc.heroA.dx = dx; sc.heroA.dz = dz; sc.cam.snap = true; };
    window.away = () => { for (const e of sc.sim.enemies) if (!e._mine) { e.active = false; e.hid = true; if (e.x < 20000) e.x += 30000; } };
    window.__put = (kind, x, z) => { const e = sc.sim.addEnemy({ kind, x, z, active: true }); e.active = true; e.hid = false; e._mine = true; return e; };
  });
  for (const M of set) {
    const shots = [], t0 = Date.now();
    await pg.evaluate(async (M) => { const sc = window.__v2.scene; if (!M.foes) window.away(); if (M.hero) window.goto(...M.hero); F(4); if (M.js) { const r = new Function('sc', 'sim', 'h', 'F', M.js.startsWith('return') ? M.js : 'return (async () => {' + M.js + '})()')(sc, sc.sim, sc.sim.hero, F); await r; } for (let i = 0; i < 3; i++) { F(1); await new Promise((r) => setTimeout(r, 60)); } if (M.warm !== 0) F(M.warm ?? 30); }, M);
    let t = 0; const vs = pg.viewportSize(), c = M.cut ?? [0, 0, 1, 1], Z = M.zoom ?? 0.5;
    for (const k of M.frames ?? [0]) {
      const a = await pg.evaluate(([n, ask, at]) => { F(n); if (at) (0, eval)(at); window.__game.alpha = 1; window.__game.render(); return ask ? JSON.stringify((0, eval)(ask)) : ''; }, [k - t, M.ask ?? '', M.at?.[k] ?? '']); t = k; if (a) console.log(M.name, k, a);
      shots.push((await pg.screenshot({ clip: { x: c[0] * vs.width, y: c[1] * vs.height, width: c[2] * vs.width, height: c[3] * vs.height } })).toString('base64'));
    }
    const url = await pg.evaluate(async ([S, cols, Z]) => { const im = await Promise.all(S.map((b) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + b; }))), c = document.createElement('canvas'), w = Math.round(im[0].width * Z), h = Math.round(im[0].height * Z); c.width = w * cols; c.height = h * Math.ceil(im.length / cols); const g = c.getContext('2d'); im.forEach((i, k) => g.drawImage(i, (k % cols) * w, Math.floor(k / cols) * h, w, h)); return c.toDataURL('image/jpeg', 0.88); }, [shots, M.cols ?? Math.min(3, shots.length), Z]);
    fs.writeFileSync(`${out}/${M.name}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', `${out}/${M.name}.jpg`, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
} catch (e) { console.log('[tool]', e.message.slice(0, 600)); code = 1; }
await br.close(); srv.close?.(); process.exit(code);
