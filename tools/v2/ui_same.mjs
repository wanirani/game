// UI lane, piece 4: do pieces 1 and 2 show exactly what they showed? The same screens drawn by two copies of the tree, compared dot by dot.
//   node tools/v2/ui_same.mjs --old <folder with an older copy of the tree> [--devices fold_open,phone2] [--out <folder>] [--only talk] [--new <folder>]
// (--new = the same old copy again shows what differs by itself: the flames, the ring and the page marker of a talk run by the wall clock.)
// Five pages of the test page (play, boss, talk, night, pause) for each piece, and four screens of the running game (map, chronicle, bag, buttons) with a save of piece 2. The game's picture shines a little through the veil: there the panel's
// dots may differ by up to --soft (default 10) of 255; on the test page by nothing.
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, argv, steps, REPO } from './cross_lib.mjs';
const A = argv(), OUT = String(A.out || '/tmp/claude-0/v4/ui/same'), DEV = String(A.devices || 'fold_open,phone2').split(','), SOFT = Number(A.soft ?? 10); fs.mkdirSync(OUT, { recursive: true });
const trees = [['old', path.resolve(String(A.old))], ['new', A.new ? path.resolve(String(A.new)) : REPO]], save = JSON.parse(fs.readFileSync(String(A.save || path.join(REPO, 'tools/v2/fixtures/saves_p2/ob1_corridor.json')), 'utf8')), sv = save.save ?? save; sv.t = 1766500000000;
const VIEW = [['play', 'view=play'], ['boss', 'view=boss'], ['talk', 'view=dialog'], ['night', 'view=night'], ['pause', 'view=pause']].filter(([n]) => !A.only || String(A.only).split(',').includes(n)), shots = new Map(); let bad = 0;
for (const dev of DEV) for (const [tree, root] of trees) {
  const S = await serve(root), { browser, page, errs } = await launch(dev), cap = async (n) => { const b = await page.screenshot({ type: 'png' }); shots.set(`${dev}_${n}_${tree}`, b); fs.writeFileSync(`${OUT}/${dev}_${n}_${tree}.png`, b); };
  try {
    for (const pc of [1, 2]) for (const [n, q] of VIEW) { await page.goto(`http://localhost:${S.port}/tools/v2/ui_view.html?piece=${pc}&${q}&dev=${dev}&bg=dark&freeze=1&burst=0.6`); await page.waitForFunction(() => window.__ui?.hud, null, { timeout: 40000 }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200); await cap(`p${pc}_${n}`); }
    if (!A.only) {
    await page.addInitScript((s) => localStorage.setItem('bn.v2.save', s), JSON.stringify(sv));
    await page.goto(`http://localhost:${S.port}/index.html?scene=v2g&v2auto=1&piece=2`); await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 200000 }); await page.waitForTimeout(700); await page.evaluate(() => { window.__game._pageHidden = true; }); await steps(page, 60);
    for (const k of ['map', 'chronicle', 'bag', 'moves']) { const r = await page.evaluate((q) => { const s = window.__v2.scene; s.hud.closeScreen(); for (let i = 0; i < 30; i++) window.__game.tick(1 / 60); return s.hud.openScreen(q); }, k); if (!r) { bad++; console.log('NOT OPEN', tree, k); } await steps(page, 60); await page.waitForTimeout(150); await cap(`g2_${k}`); }
    }
  } catch (e) { bad++; console.log('FAILED', dev, tree, String(e).slice(0, 300)); }
  for (const e of [...new Set(errs)].slice(0, 5)) console.log('  PAGE', tree, e); await browser.close(); S.close();
}
const { browser, page } = await launch('fold_open');
for (const [k, a] of shots) if (k.endsWith('_old')) {
  const n = k.slice(0, -4), b = shots.get(n + '_new'); if (!b) { bad++; console.log('MISSING', n); continue; }
  const r = await page.evaluate(async ([x, y]) => { const load = async (d) => { const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height); }; const p = await load(x), q = await load(y); if (p.width !== q.width || p.height !== q.height) return { size: true }; let max = 0, n1 = 0, n10 = 0, box = [1e9, 1e9, -1, -1]; for (let i = 0; i < p.data.length; i += 4) { const d = Math.max(Math.abs(p.data[i] - q.data[i]), Math.abs(p.data[i + 1] - q.data[i + 1]), Math.abs(p.data[i + 2] - q.data[i + 2])); if (d > max) max = d; if (d > 0) n1++; if (d > 10) { n10++; const u = (i / 4) % p.width, v = Math.floor(i / 4 / p.width); if (u < box[0]) box[0] = u; if (v < box[1]) box[1] = v; if (u > box[2]) box[2] = u; if (v > box[3]) box[3] = v; } } return { max, n1, n10, box, w: p.width, h: p.height }; }, [a.toString('base64'), b.toString('base64')]);
  const lim = n.includes('_g2_') ? SOFT : 0, good = !r.size && r.max <= lim; if (!good) bad++; console.log(good ? 'same ' : 'OTHER', n, JSON.stringify(r));
}
await browser.close(); console.log(bad ? 'NOT GOOD ' + bad : 'ok: pieces 1 and 2 show what they showed'); process.exit(bad ? 1 : 0);
