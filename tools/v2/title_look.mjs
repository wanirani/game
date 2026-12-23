// TITLE lane: look at the living picture of the title alone (no letters, no rows), at any moment of it, with any framing.
//   node tools/v2/title_look.mjs --device fold_open --at 0,8 --cross 1 --out <dir> [--set '{"VIEWS":{"tall":{"eye":[..]}},"HERO":{..},"SKY":{..}}']
import { serve, launch, argv } from './cross_lib.mjs';
import fs from 'node:fs';
const A = argv(), OUT = String(A.out || '/tmp/claude-0/v3d/title/look'), dev = String(A.device || 'fold_open'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve(A.root ? String(A.root) : undefined), { browser, page, errs } = await launch(dev);
await page.goto(`http://localhost:${S.port}/index.html?scene=v2pick&v2auto=0`);
await page.waitForFunction(() => window.__game?.top, null, { timeout: 60000 });
const t0 = Date.now();
await page.evaluate(async (set) => {
  const g = window.__game, L = await import('/src/v2/title/live.js'), { Scene } = await import('/src/core/game.js');
  for (const k of Object.keys(set)) for (const q of Object.keys(set[k])) L[k][q] = set[k][q] && typeof set[k][q] === 'object' && !Array.isArray(set[k][q]) ? { ...L[k][q], ...set[k][q] } : set[k][q];
  class Bare extends Scene { constructor(gm) { super(gm); this.glUnder = true; this.hidePad = true; } enter() { this.live = new L.default(this.game, this); this.live.view = this.game.viewH > 600 ? 'tall' : 'wide'; this.live.want = true; this.live.enter(); } exit() { this.live.exit(); } update(dt) { this.live.update(dt); } render(ctx) { this.live.render(ctx); } }
  g.register('v2bare', Bare); g.go('v2bare', {}, { fade: false });
}, A.set ? JSON.parse(String(A.set)) : {});
await page.waitForFunction(() => window.__game.top.live?.ready || window.__game.top.live?.glError, null, { timeout: 120000 });
console.log('ready ms', Date.now() - t0, await page.evaluate(() => window.__game.top.live.glError));
await page.evaluate(() => { window.__game._pageHidden = true; });
if (A.still) await page.evaluate(() => { window.__game.top.live.still = true; });
console.log('view', await page.evaluate(() => [window.__game.viewW, window.__game.viewH, window.__game.scale]));
const step = (n) => page.evaluate((k) => { const g = window.__game; for (let i = 0; i < k; i++) g.tick(1 / 60); g.alpha = 1; g.render(); }, n);
let t = await page.evaluate(() => window.__game.top.live.clock);
for (const at of String(A.at || '1').split(',').map(Number)) { while (t < at) { const n = Math.min(60, Math.ceil((at - t) * 60)); await step(n); t += n / 60; } await step(1); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/${dev}_${at}.png` }); }
if (A.cross) {
  await page.evaluate(() => { const l = window.__game.top.live; l.nextBell = 0; });
  let i = 0; for (; i < 400; i++) { await step(4); await page.waitForTimeout(30); const s = await page.evaluate(() => { const l = window.__game.top.live; return [l.cx.on, l.cx.phase, l.area?.era, l.ready]; }); if (i === 6 || s[1] === 'reveal') await page.screenshot({ path: `${OUT}/${dev}_cross_${s[1]}.png` }); if (s[2] === 'past' && !s[0]) break; }
  await step(60); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/${dev}_past.png` });
}
console.log(JSON.stringify(await page.evaluate(() => { const l = window.__game.top.live; return { env: l.envStat, c3: l.c3, era: l.area.era, load: l.loadMs }; })));
console.log(errs.slice(0, 5).join('\n')); await browser.close(); S.close();
