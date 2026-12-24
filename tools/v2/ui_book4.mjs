// UI lane, piece 4: the screens of chapter 5 in the running game: the valley's map (west, forge, both nights, third ring), the letters, the book, the bag, the shop's neighbour pages, the ending card, the title's picture.
//   node tools/v2/ui_book4.mjs --save <a save written in forge_now> [--devices fold_open,phone2] [--only map,book,bag,card,title] [--out /tmp/claude-0/v4/ui/book]
// The game is loaded once a device; what the story has not reached is laid into its state by the tool (ring, letters, items, pages): for looking only, nothing is saved.
import fs from 'node:fs';
import { serve, launch, argv, steps } from './cross_lib.mjs';
const A = argv(), OUT = String(A.out || '/tmp/claude-0/v4/ui/book'), DEV = String(A.devices || 'fold_open,phone2').split(','), ONLY = A.only ? String(A.only).split(',') : null, want = (n) => !ONLY || ONLY.some((o) => n.startsWith(o)); fs.mkdirSync(OUT, { recursive: true });
const o = JSON.parse(fs.readFileSync(String(A.save), 'utf8')), sv = o.save ?? o; sv.t = Date.now() - 3600e3; const S = await serve(); let bad = 0;
for (const dev of DEV) {
  const { browser, page, errs } = await launch(dev), shot = async (n) => { await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/${dev}_${n}.jpg`, type: 'jpeg', quality: 90 }); console.log(dev, n); };
  try {
    await page.addInitScript((s) => { if (sessionStorage.getItem('t_put')) return; sessionStorage.setItem('t_put', '1'); localStorage.setItem('bn.v2.save', s); }, JSON.stringify(sv));
    await page.goto(`http://localhost:${S.port}/index.html?scene=v2g&v2auto=1&piece=4`);
    await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 150000 }); await page.waitForTimeout(700); await page.evaluate(() => { window.__game._pageHidden = true; }); await steps(page, 60);
    const at = await page.evaluate(() => { const s = window.__v2.scene; return { area: s.area?.id, obj: s.host?.st.state.objective, err: String(window.__v2.error ?? '') }; }); console.log(dev, JSON.stringify(at));
    const scr = async (n, kind, prep, opt, more) => { if (!want(n)) return; const r = await page.evaluate(([k, p, q, m]) => { const s = window.__v2.scene, st = s.host.st.state, M = s.host.model; if (p) new Function('s', 'st', 'M', p)(s, st, M); M.rev++; s.hud.closeScreen(); for (let i = 0; i < 20; i++) window.__game.tick(1 / 60); const ok = s.hud.openScreen(k, q); if (m) new Function('s', 'st', 'M', m)(s, st, M); return ok; }, [kind, prep ?? '', opt ?? null, more ?? '']); if (!r) { bad++; console.log('NOT OPEN', n); } await steps(page, 50); await shot(n); };
    await scr('map_forge', 'map', "st.objective = 'relieve_rolf';");
    await scr('map_ring3', 'map', "st.ring = 3; st.objective = 'to_captain'; for (const id of ['ditch','collar','still']) st.seen['letter:' + id] = 1;");
    await scr('book_last', 'chronicle', '', { at: A.at ?? null });
    await scr('bag', 'bag', "st.items = st.items || {}; for (const id of ['ember_pot','old_hammer']) { if (Array.isArray(st.items)) { if (!st.items.includes(id)) st.items.push(id); } else st.items[id] = 1; }");
    if (want('card')) { await page.evaluate(() => { const s = window.__v2.scene, T = s.host.STORY.TEXT; s.hud.closeScreen(); s.host.st.state.ring = 3; for (let i = 0; i < 20; i++) window.__game.tick(1 / 60); s.hud.showEnd({ ...T.endings.r4, head: T.chapters.end4.title, choices: [['이 밤에 남아 계속한다', () => {}], ['처음 화면으로 나간다', () => {}]] }); }); await steps(page, 60 * 7); await shot('card'); await page.evaluate(() => window.__v2.scene.hud.closeEnd()); }
    if (want('title')) { await page.goto(`http://localhost:${S.port}/index.html?scene=v2title&piece=4`); await page.waitForFunction(() => window.__game?.top?.info?.().still, null, { timeout: 40000 }); await page.waitForTimeout(1500); console.log(JSON.stringify(await page.evaluate(() => ({ paint: window.__game.top.info().paint, live: window.__game.top.info().live })))); await shot('title'); await page.evaluate(() => window.__game.top.pages.open('scenes')); await page.waitForTimeout(700); await shot('title_scenes'); }
  } catch (e) { bad++; console.log('FAILED', dev, String(e).slice(0, 300)); await page.screenshot({ path: `${OUT}/${dev}_failed.png` }).catch(() => {}); }
  for (const e of [...new Set(errs)].slice(0, 8)) console.log('  PAGE', e); bad += errs.length ? 1 : 0; await browser.close();
}
S.close(); console.log(bad ? 'NOT GOOD ' + bad : 'ok'); process.exit(bad ? 1 : 0);
