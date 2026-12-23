#!/usr/bin/env node
// STORY (PIECE 2): saved games of a finished chapter 1, in the page (docs/v2/PIECE2.md 11.1), and a save of a newer app (10.4).
//   node tools/v2/piece2_saves_check.mjs --make    writes tools/v2/fixtures/saves_p2/{a,b,c,d_*}.json from the two real saves beside them (_src_*): d_* are travelled to and saved by the game itself (?piece=1)
//   node tools/v2/piece2_saves_check.mjs           every shape with ?piece=2 -> ev4_open, the same with ?piece=1 -> as today; then the newer saves: the title, the two lines, the stored text byte-equal
//   --only <text>  only what has this in its name     --out <dir> pictures (/tmp/claude-0/v3d/p2/story/saves_p2)
// In the page only what a player can do is done: taps on a dialogue, the first row of the ending card, the book closed, the journey from bell to bell, the bell rung.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';

const argv = process.argv.slice(2), arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const DIR = 'tools/v2/fixtures/saves_p2', OUT = arg('--out', '/tmp/claude-0/v3d/p2/story/saves_p2'), ONLY = arg('--only', '');
fs.mkdirSync(OUT, { recursive: true });
const read = (f) => JSON.parse(fs.readFileSync(`${DIR}/${f}.json`, 'utf8')), KEYS = ['bn.v2.save', 'bn.v2.save2', 'bn.v2.save3'];
let bad = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; return c; };
const srv = await start(8900 + Math.floor(Math.random() * 90)), port = srv.port ?? srv.address?.().port;
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
function install() {
  const g = window.__game, v = () => window.__v2;
  const S = (window.__p2 = { said: new Set() });
  S.step = () => {
    const sc = v().scene, m = sc.hud?.modal ?? null; g._pageHidden = true;
    if (m === 'dialog' && (S.t = (S.t ?? 0) + 1) % 8 === 0) { const d = sc.hud.metrics?.().dialog, r = d?.choiceRects?.[0], q = g.canvasRect, x = r && d.shown >= d.total ? r.x + r.w / 2 : sc.state.viewW / 2, y = r && d.shown >= d.total ? r.y + r.h / 2 : sc.state.viewH * 0.3; for (const t of ['pointerdown', 'pointerup']) window.dispatchEvent(new PointerEvent(t, { pointerId: 31, pointerType: 'touch', clientX: q.x + x / sc.state.viewW * q.w, clientY: q.y + y / sc.state.viewH * q.h, bubbles: true, cancelable: true })); }
    g.tick(1 / 60);
  };
  /** ticks until the thing is true or n are over; the end card's first row and the book are pressed on the way when `card` */
  S.run = (n, what, card) => {
    const done = { ev4: () => v().scene.host.st.isDone('ev4_open') && !v().scene.host.st.busy, card: () => v().scene.ch.card, free: () => v().ready && !v().scene.hud.modal && !v().scene.host.st.busy && !v().scene._go && !v().scene.xing && v().scene.fadeA <= 0.01 && !v().scene.ch.pend && !v().scene.host.ended, never: () => false }[what];
    let i = 0; for (; i < n; i++) { if (!v().scene?.host) { g.tick(1 / 60); continue; } if (done()) break; const sc = v().scene; if (card && sc.ch.card && sc.ch.endT > 3) { sc.hud.tapEnd(); if (sc.hud.modal && sc.ch.endT > 6) sc.hud.closeScreen(); } S.step(); }
    g.alpha = 1; g.render(); return S.st(i);
  };
  S.st = (i) => { const sc = v().scene, H = sc?.host; if (!H) return { i, id: v().id, top: g.top?.constructor?.name }; const h = sc.sim?.hero, s = H.st.state; return { i, ready: v().ready, area: sc.area?.id, sec: v().section, x: Math.round(h?.x ?? 0), z: Math.round(h?.z ?? 0), modal: sc.hud.modal ?? null, busy: H.st.busy, card: !!sc.ch.card, pend: sc.ch.pend, ended: H.ended, held: H.held?.length ?? null, objective: s.objective, ev4: H.st.isDone('ev4_open'), hold: H.held !== null, waits: H.st.isDone('ev4_bell_waits'), cards: { ...sc.ch.cards }, growth: H.growth(), reso: h?.resoMax, seen: H.seen.slice(-60).map((q) => q[0] + ':' + q[1]) }; };
  S.travel = (area, spawn) => v().scene.travelTo(area, spawn);
}
async function open(piece, saves, slot, extra = '') {
  const ctx = await browser.newContext(contextOptions('fold_open')), page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.addInitScript(([sv, sl]) => { if (sessionStorage.getItem('p2')) return; sessionStorage.setItem('p2', '1'); for (const k in sv) localStorage.setItem(k, sv[k]); if (sl != null) localStorage.setItem('bn.v2.slot', String(sl)); }, [saves, slot]);
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=0.5&piece=${piece}${extra}`);
  return { ctx, page };
}
async function game(piece, saves, slot, extra) {
  const o = await open(piece, saves, slot, extra);
  await o.page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 90000 }); await o.page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 15000 }).catch(() => {});
  await o.page.evaluate(install); o.run = async (n, what, card) => { let s; for (let i = 0; i < n; i += 120) { s = await o.page.evaluate(([a, b, c]) => window.__p2.run(a, b, c), [120, what, card]); if (s.i < 120) break; await o.page.waitForTimeout(30); } return s; };
  o.there = async (area) => { for (let i = 0; i < 400; i++) { await o.run(120, 'never'); if (await o.page.evaluate((a) => window.__v2.ready && window.__v2.area === a && !window.__v2.scene.xing && !window.__v2.scene._go, area)) return; await o.page.waitForTimeout(80); } throw new Error('never got to ' + area); };
  o.shot = async (name) => { await o.page.evaluate(() => { window.__game.alpha = 1; window.__game.render(); }); await o.page.screenshot({ path: `${OUT}/${name}.png` }); };
  return o;
}
const text = (o) => JSON.stringify(o);

if (argv.includes('--make')) {
  const a = read('_src_084_ev_ending_home').save, c = read('_src_apk12_082').save, put = (n, o, how) => { fs.writeFileSync(`${DIR}/${n}.json`, JSON.stringify({ how, save: o }) + '\n'); console.log('  wrote', n, o.area, o.why, text(o.ch?.card)); };
  put('a_card_open', a, 'the app was closed on the ending card'); put('b_dismissed', { ...a, why: 'end', ch: { ...a.ch, card: true } }, 'the card was pressed through at the bell');
  put('c_apk12', { ...c, why: 'end' }, 'a finished game of APK 12: no card key');
  for (const [n, area, spawn] of [['d_graveyard_now', 'graveyard_now', 'bell'], ['d_ossuary_now', 'ossuary_now', 'default'], ['d_eshville_past', 'eshville_past', 'inn'], ['d_graveyard_past', 'graveyard_past', 'bell']]) {
    const o = await game(1, { [KEYS[0]]: text(read('b_dismissed').save) }, 0); await o.run(900, 'free'); await o.page.evaluate(([q, s]) => window.__p2.travel(q, s), [area, spawn]); await o.run(1500, 'free'); await o.page.waitForFunction((q) => window.__v2.ready && window.__v2.area === q, area, { timeout: 60000 }); await o.run(600, 'free');
    const s = await o.page.evaluate(() => { window.__v2.scene.host.saveNow('leave'); return JSON.parse(localStorage.getItem('bn.v2.save')); }); put(n, s, `stayed after the card, went to ${area}, left`); await o.ctx.close();
  }
}
const SHAPES = fs.readdirSync(DIR).filter((f) => /^[a-d]_.*\.json$/.test(f)).map((f) => f.slice(0, -5)).filter((f) => f.includes(ONLY) || !ONLY);
const opened = [];
async function shape(name, piece, slot, save) {
  const o = await game(piece, { [KEYS[slot]]: text(save) }, slot), tag = `${name}, place ${slot + 1}, piece ${piece}`; let s = await o.run(400, name[0] === 'a' ? 'card' : piece === 2 && !/^d_/.test(name) ? 'ev4' : 'free');
  try {
    if (name[0] === 'a') { ok(s.card, `${tag}: the card comes up`); ok(piece === 1 ? !s.hold : s.held > 0, `${tag}: ${piece === 1 ? 'nothing is held back' : `the story hears nothing meanwhile (${s.held} kept)`}`); await o.shot(`${name}_p${piece}_card`); s = await o.run(2400, piece === 2 ? 'ev4' : 'free', true); }
    else ok(!s.card && !s.pend, `${tag}: no card`);
    if (piece === 1) { ok(!s.ev4 && !s.busy && !s.modal && s.objective === 'r1_end' && !s.seen.some((q) => /대장간|수녀원 가는/.test(q)) && s.growth.resoMax === 3, `${tag}: as today - free in ${s.area} at ${s.x}, ${s.z}, objective r1_end`); const w = await o.page.evaluate(() => { window.__v2.scene.host.saveNow('leave'); return JSON.parse(localStorage.getItem('bn.v2.save') ?? localStorage.getItem('bn.v2.save2') ?? localStorage.getItem('bn.v2.save3')); }); ok((w.ch.card === true || /apk12/.test(name)) && !('cards' in w.ch) && !('caller' in w.story), `${tag}: the save keeps chapter 1's shape`); await o.ctx.close(); return; }
    if (/^d_/.test(name)) {
      ok(s.waits && !s.ev4, `${tag}: in ${s.area}: the notice that the bell waits`); await o.shot(`${name}_p2_waits`);
      if (/_past$/.test(name)) { await o.page.evaluate(() => window.__p2.travel('eshville_past', 'bell')); await o.there('eshville_past'); s = await o.run(900, 'free'); const at = await o.page.evaluate(() => { const sc = window.__v2.scene, q = sc.people.spots.find((x) => x.def.event === 'bell.ring'); return q ? (sc.emit('interact', { ...q.def, spot: q.def }), 1) : 0; }); ok(at === 1 && !s.ev4, `${tag}: at the bell of ${s.area}, chapter 4 does not begin in 1697`); await o.there('eshville_now'); s = await o.run(6000, 'ev4'); }
      else { await o.page.evaluate(() => window.__p2.travel('eshville_now', 'bell')); await o.there('eshville_now'); s = await o.run(6000, 'ev4'); }
    }
    if (!s.ev4) { console.log('       ' + text({ ...s, seen: s.seen.slice(-14) })); console.log('       ' + text(await o.page.evaluate(() => { const H = window.__v2.scene.host; return { flags: H.st.state.flags, done: H.st.state.done?.slice?.(-8), warn: H.warnings.slice(-5), running: H.st.running, waits: H.waits.length, moves: H.moves.length, walk: H.walk && { ...H.walk, done: 0, path: 0 }, cans: H.cans }; }))); }
    ok(s.ev4 && s.area === 'eshville_now' && s.objective === 'to_forge_past', `${tag}: ev4_open plays and ends (${s.area} ${s.x}, ${s.z}; objective ${s.objective})`); ok(s.growth.resoMax === 3.4, `${tag}: growth ${text(s.growth)}`); await o.shot(`${name}_p2_open`);
    const kept = await o.page.evaluate((k) => localStorage.getItem(k), KEYS[slot]), w = JSON.parse(kept); ok(w.story.done.includes('ev4_open') && w.ch.cards?.r1 === true, `${tag}: saved, with the card of r1 put away`); if (!opened.length) opened.push(w); await o.ctx.close();
    const r = await game(2, { [KEYS[slot]]: kept }, slot); s = await r.run(500, 'free'); ok(!s.card && !s.pend && s.ev4 && s.objective === 'to_forge_past' && !s.busy, `${tag}: loaded again - no card, no second scene`); await r.ctx.close();
  } catch (e) { ok(false, `${tag}: ${String(e?.message ?? e).slice(0, 300)} ${text(s)}`); await o.ctx.close().catch(() => null); }
}
if (fs.existsSync(`${DIR}/e_card_r2_open.json`) && (!ONLY || 'e_card_r2_open'.includes(ONLY))) {   // the app closed on the card of the second ending: the same rule (written by piece2_walk_page.mjs --route)
  const o = await game(2, { [KEYS[0]]: text(read('e_card_r2_open').save) }, 0); let s = await o.run(900, 'card'); const id = await o.page.evaluate(() => window.__v2.scene.ch.endId); ok(s.card && id === 'r2', `e_card_r2_open: after a load the card of ${id} comes up`); await o.run(240, 'never'); await o.shot('e_card'); await o.run(240, 'never'); await o.page.evaluate(() => window.__v2.scene.hud.tapEnd()); await o.run(200, 'never'); await o.shot('e_book'); s = await o.run(2400, 'free', true);
  const w = await o.page.evaluate(() => { window.__v2.scene.host.saveNow('leave'); return localStorage.getItem('bn.v2.save'); }); await o.ctx.close(); ok(JSON.parse(w).ch.cards?.r2 === true && !s.busy && !s.modal, 'e_card_r2_open: put away, free in ' + s.area);
  const q = await game(2, { [KEYS[0]]: w }, 0); s = await q.run(500, 'free'); ok(!s.card && !s.pend, 'e_card_r2_open: loaded again - no card'); await q.ctx.close();
}
for (const n of SHAPES) for (const piece of [2, 1]) await shape(n, piece, n === 'd_graveyard_now' ? 1 : 0, read(n).save);
const { encodeSave, decodeSave } = await import('../../src/v2/game/saveslots.js');
if (!ONLY || 'code'.includes(ONLY)) { const r = await decodeSave(await encodeSave(read('b_dismissed').save)); ok(text(r.save) === text(read('b_dismissed').save), 'through a save code: the same text'); if (r.save) await shape('b_by_code', 2, 2, r.save); }

// ───────── a save this app does not understand ─────────
if (!ONLY || 'newer'.includes(ONLY)) {
  const b = read('b_dismissed').save, two = opened[0] ?? { ...b, story: { ...b.story, done: [...b.story.done, 'ev4_open'], flags: { ...b.story.flags, p2_open: true } } };
  const L = [['chapter 4 begun, piece 1', 1, two], ['an unknown area, piece 1', 1, { ...b, area: 'convent_now', story: { ...b.story, area: 'convent_now' } }], ['an unknown area, piece 2', 2, { ...b, area: 'ranch_now', story: { ...b.story, area: 'ranch_now' } }]];
  for (const [what, piece, save] of L) for (const slot of piece === 1 && save === two ? [0, 1, 2] : [0]) {
    const raw = text(save), o = await open(piece, { [KEYS[slot]]: raw }, slot);
    try {
      await o.page.waitForFunction(() => window.__game?.top?.constructor?.name === 'V2Title' || window.__v2?.ready, null, { timeout: 60000 }); await o.page.waitForTimeout(700);
      const s = await o.page.evaluate((k) => ({ top: window.__game.top.constructor.name, say: window.__game.top.pages?.info().say, raw: localStorage.getItem(k) }), KEYS[slot]);
      ok(s.top === 'V2Title' && /더 새로운 판/.test(s.say ?? ''), `${what}, place ${slot + 1}: back at the title: "${s.say}"`); ok(s.raw === raw, `${what}, place ${slot + 1}: the stored text is the same, letter by letter`); if (!slot) await o.page.screenshot({ path: `${OUT}/newer_${piece}_${what.startsWith('an') ? 'area' : 'ch4'}.png` });
      const p = await o.page.evaluate((i) => { const t = window.__game.top; t.pages.say = ''; t.play(i, false); return { left: t.left, say: t.pages.say }; }, slot); await o.page.waitForTimeout(400);
      ok(!p.left && /더 새로운 판/.test(p.say) && await o.page.evaluate((k) => localStorage.getItem(k), KEYS[slot]) === raw, `${what}, place ${slot + 1}: the title does not open it either`);
    } catch (e) { ok(false, `${what}: ${String(e?.message ?? e).slice(0, 200)}`); }
    await o.ctx.close();
  }
  const c = await decodeSave(await encodeSave(two)); const { PIECE } = await import('../../src/v2/data/index.js'); ok(PIECE >= 2 ? !!c.save : !c.save && c.why === 'version', `through a code (the tree is piece ${PIECE}): ${c.save ? 'read' : '"' + c.why + '"'}`);   // (VERIFY4: the code is read by the tree's own story, not by ?piece=)
}
for (const e of [...new Set(errs)].slice(0, 8)) console.log('  page error: ' + e); ok(!errs.length, `page errors: ${errs.length}`);
await browser.close(); srv.close?.(); console.log(bad ? `FAIL ${bad}` : 'PASS'); process.exit(bad ? 1 : 0);
