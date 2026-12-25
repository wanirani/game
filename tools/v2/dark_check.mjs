// The screen goes dark (a call, the power key) or the phone is turned upright (2026-12-25): in a fight the pause menu waits when the picture is back, and 「이어하기」 goes on from that very moment;
// where nobody is near, in a talk and on a journey nothing opens.   node tools/v2/dark_check.mjs [--device fold_open] [--out <dir>]
// The saves are the prepared ones of 「장면 고르기」 (assets/v2/portraits/title/scenes*.json), so the check needs no earlier run.
import fs from 'node:fs';
import { openGame, argsOf } from './chapter4_page.mjs';
const A = argsOf(process.argv.slice(2)), OUT = A.out ? String(A.out) : null; if (OUT) fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (c, t) => { console.log((c ? '  ok   ' : '  FAIL ') + t); if (!c) bad++; return c; };
const save = (n, id) => JSON.stringify({ ...JSON.parse(fs.readFileSync(`assets/v2/portraits/title/scenes${n}.json`, 'utf8')).scenes.find((s) => s.id === id).save, t: 1 });
const G = await openGame({ res: 0.4, device: String(A.device ?? 'fold_open'), piece: 4 }), ev = (f, a) => G.page.evaluate(f, a);
/** the page's own way: hidden and shown again; -> the window open while it is dark, and when it is back */
const dark = () => ev(() => { const h = () => window.__v2.scene.hud.modal ?? null, set = (v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); };
  const before = h(); set(true); const off = h(); set(false); delete document.visibilityState; delete document.hidden; return { before, off, back: h() }; });
/** he stands before the first foe who is up, and the foe has seen him */
const fight = async () => { for (let i = 0; i < 8; i++) { const r = await ev((k) => { const sc = window.__v2.scene, L = sc.sim.enemies.filter((e) => !e.dead && e.state !== 'dead' && !e.buried && !e.hid); const e = L[k % Math.max(1, L.length)]; if (!e) return null; return window.__c4.put(e.x, e.z, 90, 170); }, i); if (!r) continue; await G.run(40); if (await ev(() => !window.__v2.scene.people.calm && !window.__v2.scene.sim.hero.dead)) return true; } return false; };
const now = () => ev(() => { const sc = window.__v2.scene, s = sc.sim; return { t: s.time, hp: s.hero.hp, x: Math.round(s.hero.x), z: Math.round(s.hero.z), modal: sc.hud.modal ?? null }; });
const resume = () => ev(() => { const sc = window.__v2.scene, g = window.__game, m = sc.hud.metrics().pause, i = m.ids.indexOf('resume'), r = m.rows[i], R = g.canvas.getBoundingClientRect(), k = R.width / g.viewW, x = R.left + (r.x + r.w / 2) * k, y = R.top + (r.y + r.h / 2) * k; const f = (t) => (document.elementFromPoint(x, y) ?? g.canvas).dispatchEvent(new PointerEvent(t, { pointerId: 71, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1 })); f('pointerdown'); for (let j = 0; j < 4; j++) g.tick(1 / 60); f('pointerup'); for (let j = 0; j < 12; j++) g.tick(1 / 60); return sc.hud.modal ?? null; });
try {
  for (const [n, id] of [['', 'grave'], ['2', 'p2_corridor'], ['4', 'p4_fire']]) {
    await G.boot(save(n, id)); await G.run(30); const calm = await ev(() => window.__v2.scene.people.calm && window.__v2.scene.state.boss === null), d0 = await dark();
    if (calm) ok(d0.off === null && d0.back === null, `${id}: nobody near: nothing opens (${JSON.stringify(d0)})`); else ok(true, `${id}: he begins with foes awake (${JSON.stringify(d0)})`);
    if (!calm) await ev(() => window.__v2.scene.hud.closePause());
    if (!ok(await fight(), `${id}: a foe has seen him`)) continue;
    const d = await dark(), a = await now(); ok(d.before === null && d.off === 'pause' && d.back === 'pause', `${id}: dark in a fight: ${JSON.stringify(d)}`);
    await G.run(90); const b = await now(); ok(b.t === a.t && b.hp === a.hp && b.modal === 'pause', `${id}: 1.5 s in the menu: the fight stands still (${a.t.toFixed(2)} = ${b.t.toFixed(2)}, health ${a.hp} = ${b.hp})`);
    if (OUT) await G.page.screenshot({ path: `${OUT}/${id}.jpg`, type: 'jpeg', quality: 85 });
    const m = await resume(); await G.run(30); const c = await now(); ok(m === null && c.t > b.t + 0.3, `${id}: 「이어하기」: the fight goes on (${(c.t - b.t).toFixed(2)} s in half a second)`);
    await ev(() => window.__v2.scene._pause()); const e = await dark(); ok(e.before === 'pause' && e.back === 'pause', `${id}: dark while the menu is open: one menu (${JSON.stringify(e)})`); await resume();
  }
  // the queen's first act: she holds the bell of her hall (chapter.js bellHeld), and the fight waits all the same
  await G.boot(save('', 'queen')); await G.run(30); await ev(() => { const q = window.__v2.scene.ch._queen(); if (q) window.__c4.put(q.x, q.z, 150, 330); }); await G.run(60); await G.settle();
  { const held = await ev(() => window.__v2.scene.ch.bellHeld()), d = await dark(), a = await now(); await G.run(60); const b = await now();
    ok(held && d.off === 'pause' && d.back === 'pause' && a.t === b.t && a.hp === b.hp, `queen, first act (her bell is held: ${held}): dark in the fight: ${JSON.stringify(d)}`); if (OUT) await G.page.screenshot({ path: `${OUT}/queen.jpg`, type: 'jpeg', quality: 85 }); await resume(); }
  // the phone turned upright in a fight, and back: the loop of the game itself (src/core/game.js)
  await G.boot(save('', 'grave')); await G.run(30);
  if (await fight()) {
    const v = G.page.viewportSize(); await ev(() => { const g = window.__game; g._pageHidden = false; g.last = performance.now(); }); await G.page.setViewportSize({ width: v.height * 0.55 | 0, height: v.height }); await G.page.waitForTimeout(900);
    const up = await ev(() => ({ locked: window.__game.portraitLocked, modal: window.__v2.scene.hud.modal ?? null })); await G.page.setViewportSize(v); await G.page.waitForTimeout(500); await ev(() => { window.__game._pageHidden = true; }); const back = await now();
    ok(up.locked && up.modal === 'pause' && back.modal === 'pause', `turned upright in a fight: ${JSON.stringify(up)}, and back: ${back.modal}`); await resume();
  } else ok(false, 'no foe for the turned phone');
  // a talk is left alone
  await G.boot(save('4', 'p4_open')); await G.run(60); const who = await ev(() => { const p = window.__v2.scene.people.list.find((q) => q.on && q.def.talk && q.def.talk !== null); return p ? p.id : null; });
  if (who) { await ev((id) => { const t = window.__c4.target(id); window.__c4.put(t.x, t.z, 60, 110); }, who); await G.run(16); await ev((id) => window.__c4.use(id), who); for (let i = 0; i < 30 && (await now()).modal !== 'dialog'; i++) await G.run(1); const d = await dark(); ok(d.before === 'dialog' && d.back === 'dialog', `a talk with ${who}: ${JSON.stringify(d)}`); }
} catch (e) { ok(false, 'stopped: ' + String(e.stack ?? e).slice(0, 400)); }
ok(G.errors.length === 0, `page errors ${G.errors.length} ${JSON.stringify(G.errors.slice(0, 2)).slice(0, 300)}`);
await G.close(); console.log(bad ? `${bad} FAIL` : 'ALL OK'); process.exit(bad ? 1 : 0);
