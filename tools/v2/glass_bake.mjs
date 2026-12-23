// STAGE (piece 2, round 4): THE TWO PICTURES IN THE GLASS (film `anchor_answer`, src/v2/game/films2.js) - the hill road of 1697, photographed in the game itself: six sisters with their lamps
// going down it, a seventh without one behind them; in the second picture she has stopped and turned her head.
//   node tools/v2/glass_bake.mjs [--out assets/v2/env]      writes glass_hill.webp, 640 x 560 = two pictures of 320 x 560 side by side. Run it again when the hill (world/rosehill.js) changes.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), i0 = argv.indexOf('--out'), out = i0 >= 0 ? argv[i0 + 1] : 'assets/v2/env', tmp = '/tmp/claude-0/v3d/p2/stage/bake', port = 8200 + Math.floor(Math.random() * 700); fs.mkdirSync(tmp, { recursive: true });
const srv = await start(port), br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let code = 0;
try {
  const pg = await (await br.newContext(contextOptions('fold_open'))).newPage(); pg.on('pageerror', (e) => { console.log('[pageerror]', e.message); code = 1; });
  await pg.goto(`http://localhost:${port}/index.html?scene=v2g&piece=2&area=rosehill_past&v2auto=0&v2tier=mid&v2story=0`); await pg.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 100000 });
  const vs = pg.viewportSize(), w = Math.round(vs.height * 320 / 560), F = [];
  for (const k of [0, 1]) {
    await pg.evaluate(async (k) => {
      const sc = window.__v2.scene, g = window.__game, h = sc.sim.hero; g._pageHidden = true; for (const e of sc.sim.enemies) { e.active = false; e.hid = true; if (e.x < 20000) e.x += 30000; }
      const { groundAt } = await import('/src/v2/play/world.js').catch(() => ({})), road = [[528, 456], [470, 410], [440, 352], [470, 290], [404, 250], [440, 180]], S = [0, -1];
      if (!window.__six) { window.__six = true; const A = sc.area, L = A.actors; for (const a of L) a.when = 'nobody'; road.forEach(([x, z], i) => L.push({ id: 'g' + i, model: L.find((q) => q.id === 'sister_watch').model, x, z, face: [0.8, 0.6], talk: null, pose: 'lantern', apart: true })); L.push({ id: 'g7', model: L.find((q) => q.id === 'agnes')?.model ?? 'agnes', x: 612, z: 500, face: [0.1, 1], talk: null, apart: true }); for (const m of sc.people.constructor.models(A)) await sc.cast.load([{ model: m }], []).catch(() => 0); sc.people.build(sc, A, (W, x, z, y) => 0); }
      h.x = h._px = 420; h.z = h._pz = 60; h.y = h._py = 0; sc.cam.snap = true; for (let i = 0; i < 50; i++) { h.hp = h.hpMax; g.tick(1 / 60); if (i % 10 === 9) { g.render(); await new Promise((r) => setTimeout(r, 80)); } }
      const P = (id) => sc.people.byId(id), next = [[500, 404], [452, 352], [432, 290], [424, 220], [420, 150], [420, 80]]; road.forEach(([x, z], i) => { const p = P('g' + i), t = k * 0.7, q = next[i], dx = q[0] - x, dz = q[1] - z, l = Math.hypot(dx, dz); p.x = x + dx * t; p.z = z + dz * t; p.a3.dx = p.hx = dx / l; p.a3.dz = p.hz = dz / l; p.turns = false; });
      { const p = P('g7'), a = k ? [0.7, 0.71] : [-0.75, -0.66]; p.x = 612; p.z = 500; p.turns = false; p.a3.dx = p.hx = a[0]; p.a3.dz = p.hz = a[1]; if (!k && p.a3.asset.clips.walk) { p.a3.anim.play('walk', { fade: 0 }); p.clip = 'walk'; } else { p.clip = 'idle'; p.a3.anim.play('idle', { fade: 0 }); } p.a3.anim.update(0.4); }
      if (!sc._hudOff) { sc._hudOff = true; sc.hud.draw = () => {}; } const E = [732, 138, 640], T = [548, 60, 462], d = T.map((v, i) => v - E[i]), l = Math.hypot(...d);
      for (const c of [sc.cam, sc.camP]) { c.px = E[0]; c.py = E[1]; c.pz = E[2]; c.fx = d[0] / l; c.fy = d[1] / l; c.fz = d[2] / l; c.tx = T[0]; c.tz = T[2]; }
      sc.heroA.draw = () => {}; h.y = h._py = sc.visY = sc.visYP = -900; g.alpha = 1; g.render();
    }, k);
    const f = `${tmp}/${k}.png`; fs.writeFileSync(f, await pg.screenshot({ clip: { x: (vs.width - w) / 2, y: 0, width: w, height: vs.height } })); F.push(f);
  }
  execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageEnhance
S=Image.new('RGB',(640,560))
for k,f in enumerate(sys.argv[2:]):
    i=ImageEnhance.Brightness(Image.open(f).convert('RGB').resize((320,560),Image.LANCZOS)).enhance(1.25); p=i.load()
    for y in range(560):
        for x in range(320):
            u=abs(x-160)/160; v=abs(y-280)/280; q=1-0.7*max(0,(max(u,v)-0.78)/0.22)**1.5; r,g,b=p[x,y]; p[x,y]=(int(r*.92*q),int(g*.95*q),int(min(255,b*1.04)*q))
    S.paste(i,(k*320,0))
S.save(sys.argv[1],quality=84,method=6)
`, `${out}/glass_hill.webp`, ...F]); console.log('wrote', fs.statSync(`${out}/glass_hill.webp`).size);
} catch (e) { console.log('[tool]', e.message.slice(0, 600)); code = 1; }
await br.close(); srv.close?.(); process.exit(code);
