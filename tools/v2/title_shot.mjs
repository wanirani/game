// TITLE lane: the title as a player meets it (the 3D app's own boot: the tree with window.__BN_BUILD.target = '3d', as the build tool writes it).
//   node tools/v2/title_shot.mjs --device fold_open --steps "wait:2;shot:main;tap:saves;shot:saves" [--saves '{"bn.v2.save":"<file>"}'] [--root <dir>] --out <dir>
//   steps: wait:<s> | live (until the living picture stands) | shot:<name> | tap:<row id> | key:<name> | eval:<js> | log:<js>
import { serve, launch, argv } from './cross_lib.mjs';
import fs from 'node:fs';
const A = argv(), OUT = String(A.out || '/tmp/claude-0/v3d/title/shot'), dev = String(A.device || 'fold_open'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve(A.root ? String(A.root) : undefined), { browser, page, errs } = await launch(dev); let bad = 0;
await page.addInitScript(() => { let v = { target: '3d' }; Object.defineProperty(window, '__BN_BUILD', { get: () => v, set: (o) => { v = { ...(o ?? {}), target: '3d' }; }, configurable: true }); });
const put = {}; if (A.saves) for (const [k, f] of Object.entries(JSON.parse(String(A.saves)))) { let o = f; if (typeof f === 'string' && fs.existsSync(f)) { o = JSON.parse(fs.readFileSync(f, 'utf8')); o = o.save ?? o; o.t = Date.now() - 3600e3; if (A.pt) o.pt = Number(A.pt); o = JSON.stringify(o); } put[k] = String(o); }
await page.addInitScript((o) => { if (sessionStorage.getItem('t_put')) return; sessionStorage.setItem('t_put', '1'); for (const k of Object.keys(o)) localStorage.setItem(k, o[k]); }, put);
const t0 = Date.now(); await page.goto(`http://localhost:${S.port}/index.html${A.q ? '?' + A.q : ''}`);
await page.waitForFunction(() => window.__game?.top?.constructor?.name === 'V2Title' && window.__game.top.info().still, null, { timeout: 20000 }).catch(async (e) => { console.log('NO TITLE', errs.join('\n'), await page.evaluate(() => [window.__game?.top?.constructor?.name, JSON.stringify(window.__game?.top?.info?.() ?? null), document.getElementById('boot')?.innerText])); await browser.close(); process.exit(1); }); console.log('title stands after ms', Date.now() - t0);
for (const s of String(A.steps || 'wait:1;shot:main').split(';')) {
  const i = s.indexOf(':'), k = i < 0 ? s : s.slice(0, i), v = i < 0 ? '' : s.slice(i + 1);
  try {
    if (k === 'wait') await page.waitForTimeout(Number(v) * 1000);
    else if (k === 'live') { await page.waitForFunction(() => window.__game.top.liveK >= 1, null, { timeout: 90000 }); console.log('living picture full after ms', Date.now() - t0); }
    else if (k === 'shot') { await page.screenshot({ path: `${OUT}/${dev}_${v}.png` }); }
    else if (k === 'key') { await page.keyboard.press(v, { delay: 80 }); await page.waitForTimeout(350); }
    else if (k === 'tap') { const p = await page.evaluate((id) => { const g = window.__game, q = g.top.pages?.info().items.find((x) => x.id === id || x.label === id); if (!q) return null; const R = g.canvas.getBoundingClientRect(), kx = R.width / g.viewW; return [R.left + (q.x + q.w / 2) * kx, R.top + (q.y + q.h / 2) * kx]; }, v); if (!p) { bad++; console.log('NO ROW', v, JSON.stringify(await page.evaluate(() => window.__game.top.pages?.info().items.map((x) => x.id)))); } else { await page.touchscreen.tap(p[0], p[1]); await page.waitForTimeout(450); } }
    else if (k === 'game') { await page.waitForFunction(() => window.__game.top?.host && window.__game.top.ready, null, { timeout: 90000 }); console.log('game ready after ms', Date.now() - t0, JSON.stringify(await page.evaluate(() => { const s = window.__game.top; return { area: s.area?.id, obj: s.host.objective, mode: s.mode }; }))); }
    else if (k === 'eval' || k === 'log') { const r = await page.evaluate(v); if (k === 'log') console.log(v.slice(0, 50), JSON.stringify(r)); }
  } catch (e) { bad++; console.log('STEP FAILED', s, String(e).slice(0, 200)); await page.screenshot({ path: `${OUT}/${dev}_failed.png` }).catch(() => {}); }
}
console.log('page errors', errs.length, errs.slice(0, 5).join('\n')); await browser.close(); S.close(); process.exit(bad || errs.length ? 1 : 0);
