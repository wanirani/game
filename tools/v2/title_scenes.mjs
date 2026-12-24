// TITLE lane: 「장면 고르기」 - the prepared saves and the small pictures.
//   node tools/v2/title_scenes.mjs build [--from <saves dir of chapter_audit>]    -> assets/v2/portraits/title/scenes.json (the saves of the bot's clean run, stripped)
//   node tools/v2/title_scenes.mjs shoot --out <dir>                              -> opens each scene from the title page itself, checks place and objective, takes its picture
//   python part (atlas): tools/v2/title_scenes.py <dir>                           -> assets/v2/portraits/title/scenes.webp (3 x 3)
import fs from 'node:fs';
import { serve, launch, argv } from './cross_lib.mjs';
import { nothingYet } from './sheet_pieces.mjs';
const A = argv(), mode = process.argv[2], CH = String(A.chapter ?? (A.piece === undefined || String(A.piece) === '1' ? '1' : String(A.piece) === '4' ? '5' : String(A.piece))), CH5 = CH === '5', CH2 = CH === '2' || CH5, PIECE = CH5 ? 4 : CH2 ? 2 : 1, OUT = `assets/v2/portraits/title/scenes${CH5 ? '4' : CH2 ? '2' : ''}.json`;   // PIECE 2: --chapter 2 = the eight cards of 「장미 수녀원」, their own two files (the first page stays as it is) · --chapter 5 (or --piece 4) = the third page, 「5장 — 새벽의 서약」, scenes4.json / .webp
if (mode && !['1', '2', '5'].includes(CH)) { console.error(`FAIL: --chapter ${CH}: there are the pages 1, 2 and 5`); process.exit(2); }
// id, name on the card, which save of the run (the event it was written at; null = a new game), minutes into the chapter (GDD table of the same events)
export const LIST = [
  ['opening', '서막 — 금 간 종', null, 0], ['tower', '종탑을 오르며', 'ev_tower_enter', 15], ['past', '백 년 전의 식탁', 'ev_past_wake', 20], ['home', '돌아온 오늘 밤', 'ev_return_first', 33], ['grave', '안개의 묘지', 'ev_graveyard_enter', 36],
  ['keeper', '묘지기의 밤', 'ev_keeper_greets', 45], ['ossuary', '배웅의 납골당', 'ev_oss_enter', 68], ['queen', '밴시 여왕', 'ev_boss_rest', 100], ['after', '맺음 뒤의 에슈빌', 'ending', 120],
];
// PIECE 2: the eight cards of the second page come from the sheet (docs/v2/PIECE2.md, ids block, screens.scenes) - never retyped
export const LIST2 = JSON.parse(`[${[...fs.readFileSync('docs/v2/PIECE2.md', 'utf8').matchAll(/\{"id": "p2_[a-z]+", "name": "[^"]+", "after": "ev4_[a-z_]+", "min": \d+\}/g)].map((m) => m[0]).join(',')}]`);
// PIECE 4: the third page, the same way out of docs/v2/PIECE4.md (screens.scenes of its ids block: { id, name, after, min })
export const LIST4 = !fs.existsSync('docs/v2/PIECE4.md') ? [] : JSON.parse(/```json ids\n([\s\S]*?)\n```/.exec(fs.readFileSync('docs/v2/PIECE4.md', 'utf8'))?.[1] ?? '{}').screens?.scenes ?? [];
if (mode && CH5 && (mode === 'build' ? !LIST4.length : !JSON.parse(fs.readFileSync(OUT, 'utf8')).scenes.length)) { nothingYet('title_scenes', mode === 'build' ? 'the sheet names no scene' : OUT + ' has no card', 'docs/v2/PIECE4.md, ids block, screens.scenes'); process.exit(0); }
if (mode === 'build' && CH2) {
  const dir = String(A.from || '/tmp/claude-0/v3d/p2/verify3/walk/saves'), files = A.first ? [] : fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort(), scenes = [];   // (--first: only the card that needs no run is made anew, the others stay as they are)
  for (const { id, name, after, min, from } of CH5 ? LIST4 : LIST2) {
    if (from === 'card') {   // the chapter from its very beginning: the record right after the last card of chapter 4, the card put away
      const o = JSON.parse(fs.readFileSync('tools/v2/fixtures/saves_p2/e_card_r2_open.json', 'utf8')), s = structuredClone(o.save ?? o); delete s.t; s.why = 'end'; s.hp = null; s.pt = min * 60; s.ch.cards = { ...(s.ch.cards ?? {}), r1: true, r2: true }; s.ch.card = true; s.scr = { ...s.scr, chip: false, read: [] };
      s.story.objective = 'leave_inn'; if (!s.story.done.includes('ev6_open_card')) s.story.done.push('ev6_open_card'); scenes.push({ id, name, min, era: s.era, after, save: s }); console.log(id, 'the card put away', s.area, s.era, JSON.stringify(s).length); continue;
    }
    if (A.first) { const old = JSON.parse(fs.readFileSync(OUT, 'utf8')).scenes.find((q) => q.id === id); if (!old) { console.error('no old card', id); process.exit(1); } scenes.push(old); continue; }
    const f = files.find((x) => x.replace(/^\d+_/, '') === after + '.json'); if (!f) { console.error('no save for', id, after); process.exit(1); }
    const o = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')), s = typeof o.save === 'string' ? JSON.parse(o.save) : structuredClone(o.save ?? o); delete s.t; delete s.why; s.hp = null; s.pt = min * 60; if (s.scr) s.scr = { ...s.scr, chip: false, read: [] };
    if (!s.story.done.includes(after)) { console.error('the save of', id, 'does not hold', after); process.exit(1); }
    scenes.push({ id, name, min, era: s.era, after, save: s }); console.log(id, f, s.area, s.era, JSON.stringify(s).length);
  }
  fs.writeFileSync(OUT, JSON.stringify({ v: 1, scenes })); console.log(OUT, fs.statSync(OUT).size);
} else if (mode === 'build') {
  const dir = String(A.from || '/tmp/claude-0/v3d/fx/bot/saves'), files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort(), scenes = [];
  for (const [id, name, ev, min] of LIST) {
    if (!ev) { scenes.push({ id, name, min, era: 'now', save: null }); continue; }
    const f = ev === 'ending' ? String(A.ending ?? files.at(-1)) : files.find((x) => x.replace(/^\d+_/, '') === ev + '.json'); if (!f) { console.error('no save for', id, ev); process.exit(1); }
    const o = JSON.parse(fs.readFileSync(f.includes('/') ? f : `${dir}/${f}`, 'utf8')), s = structuredClone(o.save ?? o); delete s.t; delete s.pt; delete s.why; s.hp = null; if (id === 'after') { s.why = 'end'; s.ch = { ...(s.ch ?? {}), card: true }; }   // (full health; after the ending: the card has been put away)
    if (s.scr) { s.scr = { ...s.scr, chip: false, read: [] }; }
    s.pt = min * 60; scenes.push({ id, name, min, era: s.era, save: s }); console.log(id, f, s.area, s.era, 'hp', s.hp, 'coins', s.coins, JSON.stringify(s).length);
  }
  fs.writeFileSync(OUT, JSON.stringify({ v: 1, scenes })); console.log(OUT, fs.statSync(OUT).size);
}

if (mode === 'shoot') {
  const O = String(A.out || '/tmp/claude-0/v3d/title/scenes'), dev = String(A.device || 'phone2'); fs.mkdirSync(O, { recursive: true }); let bad = 0; const only = A.only ? String(A.only).split(',') : null;
  const S = await serve(A.root ? String(A.root) : undefined), { browser, page, errs } = await launch(dev), L = JSON.parse(fs.readFileSync(OUT, 'utf8')).scenes;
  await page.addInitScript(() => { let v = { target: '3d' }; Object.defineProperty(window, '__BN_BUILD', { get: () => v, set: (o) => { v = { ...(o ?? {}), target: '3d' }; } }); });
  for (const s of L) {
    if (only && !only.includes(s.id)) continue; errs.length = 0;
    try {
      await page.goto(`http://localhost:${S.port}/index.html?still=1${CH2 ? '&piece=' + PIECE : ''}`); await page.evaluate((third) => { localStorage.clear(); if (third) localStorage.setItem('bn.v2.save3', JSON.stringify({ ...third, t: 1 })); }, CH2 ? L.at(-1).save : null);   // (chapter 2: a save that has seen every beat lies in the third place, so that every card is open)
      await page.reload();
      await page.waitForFunction(() => window.__game?.top?.name === 'v2title' && window.__game.top.pages?.host.scenes(), null, { timeout: 40000 });
      const tap = async (id) => { const p = await page.evaluate((q) => { const g = window.__game, i = g.top.pages.info().items.find((x) => x.id === q), R = g.canvas.getBoundingClientRect(), k = R.width / g.viewW; return i ? [R.left + (i.x + i.w / 2) * k, R.top + (i.y + i.h / 2) * k] : null; }, id); if (!p) throw new Error('no row ' + id); await page.touchscreen.tap(p[0], p[1]); };
      await page.waitForTimeout(300); await tap('scenes'); await page.waitForTimeout(500); if (!only || only[0] === s.id) await page.screenshot({ path: `${O}/page_${dev}.png` }); if (CH2) { await tap(CH5 ? 'part2' : 'part1'); await page.waitForTimeout(300); if (!only || only[0] === s.id) await page.screenshot({ path: `${O}/page2_${dev}.png` }); } await tap('scene_' + s.id); await page.waitForTimeout(400); await tap('diff_normal');   // (a scene asks for its difficulty)
      await page.waitForFunction(() => window.__game.top?.host && window.__game.top.ready, null, { timeout: 90000 });
      await page.evaluate(() => { const h = window.__game.top.hud; h._d = h.draw; }); await page.waitForTimeout(Number(A.wait ?? 1400));
      const st = await page.evaluate(() => { const c = window.__game.top, H = c.host; return { area: c.area.id, era: c.area.era, obj: H.objective, hp: c.sim.hero.hp, busy: H.st.busy, modal: c.hud.modal, lock: H.inputLock, x: Math.round(c.sim.hero.x), z: Math.round(c.sim.hero.z), slot: localStorage.getItem('bn.v2.slot') }; });
      const want = s.save ? s.save.area : 'eshville_now', ok = st.area === want && !errs.length && (s.id === 'opening' || !!st.obj || s.id === 'after'); if (!ok) bad++;
      console.log(ok ? 'ok  ' : 'FAIL', s.id, s.name, JSON.stringify(st), errs.slice(0, 2).join(' | ')); await page.screenshot({ path: `${O}/${s.id}_hud.png` });
      await page.evaluate(() => { const c = window.__game.top, h = c.hud; h.draw = () => {}; const gl = c.glr?.gl?.canvas; for (const e of document.querySelectorAll('canvas')) if (e !== window.__game.canvas && e !== gl) e.style.visibility = 'hidden'; });
      await page.waitForTimeout(300); await page.screenshot({ path: `${O}/${s.id}.png` });
    } catch (e) { bad++; console.log('FAIL', s.id, String(e).slice(0, 200)); }
  }
  await browser.close(); S.close(); process.exit(bad ? 1 : 0);
}
