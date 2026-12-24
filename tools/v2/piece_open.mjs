// SWITCH lane (piece 4, 2026-12-24): does the app open as piece 1, 2 and 4? The title, 「장면 고르기」 and a new game, each with ?piece=n; every console error counts.
//   TMPDIR=/dev/shm node tools/v2/piece_open.mjs [--pieces 1,2,4] [--device fold_open] [--out /tmp/claude-0/v4/switch/open] [--third]
//   --third: piece 4 once more with a scenes4.json that has two cards (made in the page's answer, no file is written) and a save that has begun chapter 5: the third page, its tabs, the chapter's name; and the card of the ending r4
import fs from 'node:fs';
import { serve, launch, argv } from './cross_lib.mjs';
const A = argv(), OUT = String(A.out || '/tmp/claude-0/v4/switch/open'), DEV = String(A.device || 'fold_open'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve(A.root ? String(A.root) : undefined); let bad = 0; const ok = (c, t) => { console.log((c ? '  ok   ' : '  FAIL ') + t); if (!c) bad++; };
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
for (const n of A.third ? [4] : String(A.pieces || '1,2,4').split(',')) {
  const { browser, page, errs } = await launch(DEV), tag = `p${n}${A.third ? 't' : ''}_${DEV}`;
  try {
    await page.addInitScript(() => { let v = { target: '3d' }; Object.defineProperty(window, '__BN_BUILD', { get: () => v, set: (o) => { v = { ...(o ?? {}), target: '3d' }; }, configurable: true }); });
    if (A.third) {
      const two = J('assets/v2/portraits/title/scenes2.json').scenes, o = structuredClone(two.at(-1).save); o.t = 1; o.story.done.push('ev6_open'); o.story.flags.p4_open = true;
      const cards = { v: 1, scenes: [{ ...two[0], id: 'p4_a', name: '불탄 목장', after: 'ev6_open' }, { ...two[1], id: 'p4_b', name: '지하 대장간', after: 'ev6_never' }] };
      await page.addInitScript((c) => {   // (in the page itself: the app's own service worker fetches past a playwright route)
        const f = window.fetch, d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
        window.fetch = (u, o) => (String(u?.url ?? u).includes('scenes4.json') ? Promise.resolve(new Response(JSON.stringify(c))) : f(u, o)); Object.defineProperty(HTMLImageElement.prototype, 'src', { ...d, set(v) { d.set.call(this, String(v).replace('scenes4.webp', 'scenes2.webp')); } });
      }, cards);
      await page.addInitScript((s) => { if (!sessionStorage.getItem('k')) { sessionStorage.setItem('k', '1'); localStorage.setItem('bn.v2.save', s); } }, JSON.stringify(o));
    }
    await page.goto(`http://localhost:${S.port}/index.html?still=1&piece=${n}`);
    await page.waitForFunction(() => window.__game?.top?.constructor?.name === 'V2Title' && window.__game.top.pages?.host.scenes(), null, { timeout: 40000 }); await page.waitForTimeout(1200);
    if (A.third) await page.evaluate(async () => { const p = await import('/src/v2/game/piece.js'), X = p.storyOf().TEXT; /* (names of the chapter for the picture only, as long as the sheet has not written them) */ X.chapters.ch5 ??= { title: '5장 — 새벽의 서약', sub: '' }; X.chapters.end4 ??= { title: '달이 세 칸 기울었다', sub: '교대가 왔다' }; X.endings.r4 ??= { ...X.endings.r2, sub: '교대가 왔다' }; });
    await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${tag}_title.png` });
    await page.evaluate(() => window.__game.top.pages.open('scenes')); await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/${tag}_scenes.png` });
    const tabs = await page.evaluate(() => window.__game.top.pages.info().items.filter((i) => /^part/.test(i.id)).map((i) => i.id + ' ' + i.label)); ok(tabs.length === (A.third || n >= 4 ? 3 : n >= 2 ? 2 : 0), `piece ${n}: 「장면 고르기」 has the tabs [${tabs.join(', ')}]`);
    await page.evaluate((fresh) => window.__game.top.play(fresh ? 1 : 0, fresh), !A.third);
    await page.waitForFunction(() => window.__game.top?.host && window.__game.top.ready, null, { timeout: 100000 }); await page.waitForTimeout(3500);
    const st = await page.evaluate(() => { const c = window.__game.top; return { piece: c.host.piece, area: c.area.id, obj: c.host.objective, err: String(window.__v2?.error ?? '') }; }); ok(st.piece === Number(n) && !st.err, `piece ${n}: ${A.third ? 'the saved game' : 'a new game'} stands: ${JSON.stringify(st)}`); await page.screenshot({ path: `${OUT}/${tag}_game.png` });
    if (A.third) { await page.evaluate(() => { const c = window.__game.top; c.host.api.end('r4'); }); await page.waitForFunction(() => window.__game.top.hud.modal === 'end', null, { timeout: 60000 }).catch(() => ok(false, 'no card of the ending')); await page.waitForTimeout(2500); await page.screenshot({ path: `${OUT}/${tag}_end.png` }); }
  } catch (e) { ok(false, `piece ${n}: ${String(e.message ?? e).slice(0, 300)}`); await page.screenshot({ path: `${OUT}/${tag}_failed.png` }).catch(() => {}); }
  ok(!errs.length, `piece ${n}: console errors ${errs.length} ${errs.slice(0, 4).join(' | ')}`); await browser.close();
}
S.close(); console.log(bad ? `FAIL: ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
