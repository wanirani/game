// MAGIC (piece 2, round 3): THE CORRIDOR'S GLASSES - what m1..m4 show, photographed in the game itself: the same place in the OTHER night, seen from before the glass with the eye turned along the corridor.
//   node tools/v2/mirror_bake.mjs [--only now|past] [--out assets/v2/env] [--sheet /tmp/.../look.jpg]      then look at it
//   writes mirror_twins_past.webp (the pictures of 1697: hung in tonight's glasses) and mirror_twins_now.webp (tonight's: hung in 1697's), each 768 x 336 = four cells of 192 x 336 in the order m1 m2 m3 m4.
//   RUN IT AGAIN whenever the corridor's rooms change (world/convent.js 3, convent_walls.js) or its people. The views are in VIEW below: eye x, height, z and the point looked at.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
export const VIEW = [   // m1 looks over the gap (whole floor | pit) · m2 along the landing to the oak door and past it · m3 back to that door from its other side · m4 to the chapel's end
  { id: 'm1', eye: [2540, 150, 930], at: [3060, 50, 1240] },
  { id: 'm2', eye: [3600, 128, 985], at: [4050, 86, 1262] },
  { id: 'm3', eye: [4560, 130, 1010], at: [4080, 82, 1195] },
  { id: 'm4', eye: [5020, 130, 1000], at: [5500, 84, 1200] },
];
const out = opt('out', 'assets/v2/env'), tmp = '/tmp/claude-0/v3d/p2/magic/bake', port = 8200 + Math.floor(Math.random() * 700), srv = await start(port); let code = 0; fs.mkdirSync(tmp, { recursive: true });
const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const era of ['past', 'now']) {
    if (opt('only', era) !== era) continue;
    const pg = await (await br.newContext(contextOptions('fold_open'))).newPage(); pg.on('pageerror', (e) => { console.log('[pageerror]', e.message); code = 1; });
    await pg.goto(`http://localhost:${port}/index.html?scene=v2g&piece=2&area=convent_${era}&v2auto=0&v2tier=mid&v2story=0`); await pg.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 100000 });
    const vs = pg.viewportSize(), w = Math.round(vs.height * 192 / 336), F = [];
    for (const V of VIEW) {
      await pg.evaluate(async (V) => {
        const sc = window.__v2.scene, g = window.__game, h = sc.sim.hero; g._pageHidden = true; for (const e of sc.sim.enemies) { e.active = false; e.hid = true; if (e.x < 20000) e.x += 30000; }
        h.x = h._px = V.eye[0]; h.z = h._pz = 1150; h.y = h._py = 0; sc.cam.snap = true; for (let i = 0; i < 40; i++) { h.hp = h.hpMax; g.tick(1 / 60); if (i % 10 === 9) { g.render(); await new Promise((r) => setTimeout(r, 80)); } }
        if (!sc._hudOff) { sc._hudOff = true; sc.hud.draw = () => {}; } const d = [V.at[0] - V.eye[0], V.at[1] - V.eye[1], V.at[2] - V.eye[2]], l = Math.hypot(...d);
        for (const c of [sc.cam, sc.camP]) { c.px = V.eye[0]; c.py = V.eye[1]; c.pz = V.eye[2]; c.fx = d[0] / l; c.fy = d[1] / l; c.fz = d[2] / l; }
        const A = sc.heroA, dr = A.draw; A.draw = () => {}; const ch = sc._chars; sc.heroA.vis = false; g.alpha = 1; window.__hideHero = [A, dr]; h.y = h._py = sc.visY = sc.visYP = -900; g.render(); A.draw = dr;
      }, V);
      const f = `${tmp}/${era}_${V.id}.png`; fs.writeFileSync(f, await pg.screenshot({ clip: { x: (vs.width - w) / 2, y: 0, width: w, height: vs.height } })); F.push(f);
    }
    // old silver: a little darker and cooler towards the rim, one pale streak - as the painted ones had it
    execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageFilter
import math
S=Image.new('RGB',(768,336))
for k,f in enumerate(sys.argv[2:]):
    i=Image.open(f).convert('RGB').resize((192,336),Image.LANCZOS); p=i.load()
    for y in range(336):
        for x in range(192):
            u=(x-96)/96; v=(y-168)/168; e=max(abs(u),abs(v)); q=1-0.62*max(0,(e-0.72)/0.28)**1.6
            s=0.05*max(0,1-abs(u-0.35-0.5*v)*5)
            r,g,b=p[x,y]; G=1.0; p[x,y]=tuple(int(min(255,255*min(1,(c/255)*G*q+s*t))) for c,t in ((r,.8),(g,.9),(b,1.0)))
    S.paste(i,(k*192,0))
S.save(sys.argv[1],quality=86,method=6)
`, `${out}/mirror_twins_${era}.webp`, ...F]); console.log('wrote', `${out}/mirror_twins_${era}.webp`, fs.statSync(`${out}/mirror_twins_${era}.webp`).size); await pg.close();
  }
} catch (e) { console.log('[tool]', e.message.slice(0, 500)); code = 1; }
await br.close(); srv.close?.(); process.exit(code);
