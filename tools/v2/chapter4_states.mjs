// ENGINE lane (piece 2): saves cut in the middle of a decisive scene (docs/v2/PIECE2.md 11.3, docs/v2/ENGINE_API.md 15.9), in the real page. The app is hidden inside each of the rows below - at the first tick,
// in the middle and just before the end - and the save the game itself wrote at that moment is opened in a new page: the row's flags must stand and the next objective must come, with nothing done by the player.
//   node tools/v2/chapter4_states.mjs --saves <dir of chapter4_beats.mjs>/saves [--only <text>] [--root <tree>] [--res 0.4] [--out <dir>] [--max-seconds 540]
// Then the four shapes a finished chapter 1 can have (each must reach ev4_open), and a queen's save and a convent save one after the other in ONE page. Exit 1 on any fault.
import fs from 'node:fs';
import { openGame, argsOf } from './chapter4_page.mjs';
import { routes } from './story_walk2.mjs';

const A = argsOf(process.argv.slice(2)); if (!A.saves || A.saves === true) { console.error('usage: node tools/v2/chapter4_states.mjs --saves <out of chapter4_beats.mjs>/saves [--only <text>] [--out <dir>]'); process.exit(2); }
const FIX = 'tools/v2/fixtures/', AGAIN = new Set(['ev4_case_past', 'ev4_case_now', 'ev4_inn_night_1']), RUN = (() => { try { return JSON.parse(fs.readFileSync(`${A.saves}/../beats.json`, 'utf8')); } catch { return {}; } })(), STEPS = routes(RUN.sera ? { playAs: true, bind: RUN.bind } : {})['route A'].steps,   // (AUDIT: the steps of the walk that wrote the saves: with Sera played there are more of them)
  T0 = Date.now(), MAX = Number(A['max-seconds'] ?? 0), only = A.only && A.only !== true ? String(A.only) : null, want = (n) => !only || only.split(',').some((x) => n.includes(x));
const lines = []; let bad = 0; const ok = (c, m) => { if (!c) bad++; const t = `${c ? 'ok  ' : 'FAIL'} ${m}`; lines.push(t); console.log(t); return c; };
const read = (f) => { const o = JSON.parse(fs.readFileSync(f, 'utf8')), s = o.save ?? o; return typeof s === 'string' ? s : JSON.stringify(s); }, J = JSON.stringify;
/** the row to be cut · the action that starts it · the save it starts from (chapter4_beats writes one after every row) */
const CUTS = [['ev4_hedge_open', 'light:hedge_court', 'ev4_hedge'], ['ev4_candles_lit', 'light:c7', 'ev4_candles_4'], ['ev4_stilled_free', 'ring:hall', 'ev4_stilled_enter'], ['ev4_bride_face', 'light:b3', 'ev4_bride_count_1'], ['ev4_bride_sent', 'boss:knell', 'ev4_bride_kneel'], ['ev4_anchor_home', 'do:anchor_bell', 'ev4_anchor_past'],
  ['ev4_case_past', 'do:reliquary', 'ev4_shutters_done'], ['ev4_table_past', 'go:hall', 'ev4_case_past'], ['ev4_case_now', 'do:reliquary', 'ev4_chapel_changed'], ['ev4_anchor_past', 'do:anchor_bell', 'ev4_bride_sent'], ['ev4_stilled_enter', 'go:hall', 'ev4_candles_lit'], ['ev4_bride_intro', 'trigger:bride_enter', 'ev4_door_rest'], ['ev4_inn_night_1', 'do:inn_table', 'ev4_inn_door']];   // STAGE (round 4): the glass case, the supper, both bells of the anchor, the inn up to its card
const G = await openGame({ root: A.root && A.root !== true ? A.root : null, res: A.res, device: A.device, extra: RUN.sera === false ? '&v2play=0' : '' });
/** hides the app at the ticks `at` of a row (the page's own way: visibilitychange) and keeps what the game wrote */
const arm = (row, at) => G.ev(([row, at]) => {
  const C = window.__c4, H = window.__v2.scene.host, t = window.__v2.scene.game, was = t.tick; let n = 0, last = null; C.cuts = [];
  const hide = () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; return localStorage.getItem('bn.v2.save'); };
  t.tick = function () { const r = was.apply(this, arguments); if (H.st.running === row) { n++; last = { n, save: null }; if (at.includes(n)) C.cuts.push({ n, save: hide() }); else if (n % 20 === 0) last.save = hide(); if (last.save) C.late = last; } return r; };
}, [row, at]);
const has = (save, row) => (JSON.parse(save).story.done ?? []).includes(row);
try {
  for (const [row, act, from] of CUTS) {
    if (!want(row)) continue; if (MAX && (Date.now() - T0) / 1000 > MAX) { ok(false, `${row}: not reached in time`); continue; }
    const f = `${A.saves}/${from}.json`; if (!fs.existsSync(f)) { ok(false, `${row}: no save after ${from} (run chapter4_beats.mjs first)`); continue; }
    const o = JSON.parse(fs.readFileSync(f, 'utf8')), i1 = STEPS.indexOf(act, o.step), e0 = G.errors.length; await G.boot(o.save); let i0 = o.step; if (i1 < 0) { ok(false, `${row}: the route has no ${act} after ${from}`); continue; }
    for (let i = i0; i < i1; i++) { const r = await G.doAct(STEPS[i]); if (r.fail) ok(false, `${row}: on the way there ${STEPS[i]}: ${r.fail}`); }
    const f0 = new Set((await G.ev(() => window.__c4.info())).flags); await arm(row, [1, 45]); for (let i = i1; i < Math.min(STEPS.length, i1 + 3); i++) { await G.doAct(STEPS[i]); if (await G.ev((row) => window.__c4.rows.some((x) => x.id === row && x.t1 !== null), row)) break; }
    const q = await G.ev((row) => { const C = window.__c4, r = C.rows.filter((x) => x.id === row).pop(); return { cuts: C.cuts.concat(C.late && !C.cuts.some((c) => c.n === C.late.n) ? [C.late] : []), row: r && { set: r.set, cleared: r.cleared, obj: r.obj, t: r.t1 - r.t0 }, end: C.state(), flags: C.info().flags }; }, row);
    if (!q.row) { ok(false, `${row}: did not run after ${act}`); continue; } if (!q.cuts.length) { ok(false, `${row}: was never under way at the end of a tick (${q.row.t} ticks)`); continue; }
    for (const c of q.cuts) {
      if (has(c.save, row)) { ok(true, `${row} hidden at tick ${c.n} of ${q.row.t}: the save has the whole row already`); continue; }
      let s = await G.boot(c.save), again = ''; if (AGAIN.has(row) && !(await G.ev((row) => window.__c4.rows.some((r) => r.id === row), row))) { await G.doAct(act); s = await G.settle(); again = ' · by his touch again'; }   // (a row of his own touch: he stands before the thing and touches it again)
      const n = await G.ev(() => ({ ...window.__c4.info(), rows: window.__c4.rows.map((r) => r.id) })), miss = q.row.set.filter((x) => !n.flags.includes(x));
      const got = !miss.length && (s.obj === q.end.obj || s.obj === q.row.obj) && s.idle; ok(got, `${row} hidden at tick ${c.n} of ${q.row.t}, loaded: ${s.area} ${s.x},${s.z} · objective ${s.obj} (whole: ${q.row.obj}) · ran ${n.rows.join(' ') || '-'} · lit ${n.lit.length} freed ${n.freed.length}${again}${miss.length ? ' · FLAGS MISSING ' + miss.join(' ') : ''}${s.idle ? '' : ' · not free: ' + J(s)}`);
    }
    const E = G.errors.slice(e0); if (E.length) ok(false, `${row}: ${E.length} page error(s): ${E[0].text}`);
  }
  if (want('shape') || /^shape /.test(only ?? '')) for (const n of only && only !== 'shape' ? [only.replace('shape ', '')] : ['a_card_open', 'b_dismissed', 'c_apk12', 'd_eshville_past', 'd_graveyard_now', 'd_graveyard_past', 'd_ossuary_now']) {
    const e0 = G.errors.length; let s = await G.boot(read(`${FIX}saves_p2/${n}.json`)), way = '-';
    if (n[0] === 'a' && s.modal !== 'end') s = await G.run(420, 'never'); if (s.modal === 'end') { await G.ev(() => { window.__c4.tapCard = true; }); s = await G.settle(); way = 'the card put away'; }
    if (n[0] === 'd') { const past = s.area.endsWith('_past'); await G.ev((a) => window.__c4.travel(a, 'bell'), past ? 'eshville_past' : 'eshville_now'); s = await G.settle(); way = 'he goes home by the ring'; if (past) { await G.run(60); await G.doAct('bell:big_bell'); s = await G.settle(); way += ' and strikes the bell'; } }
    const done = await G.ev(() => window.__v2.scene.host.st.state.done.includes('ev4_open')); ok(done && s.obj === 'to_forge_past' && G.errors.length === e0, `shape ${n}: ${way} -> ev4_open ${done ? 'played' : 'DID NOT COME'}, ${s.area}, objective ${s.obj}`);
  }
  if (want('chain')) {   // a queen's save, then a convent save, then the queen's again, in one page: nothing of the one boss may be left in the other
    const Q = read(`${FIX}saves_apk15/075_ev_boss_flee.json`), P = fs.existsSync(`${A.saves}/ev4_bride_count_1.json`) ? read(`${A.saves}/ev4_bride_count_1.json`) : null, e0 = G.errors.length;
    const look = () => G.ev(() => { const sc = window.__v2.scene; return { area: window.__v2.area, boss: sc.sim.enemies.filter((e) => e.def?.boss).map((e) => `${e.kind}${e.dead ? ' dead' : ''} ${Math.round(e.hp)}`).sort().join(', '), obj: sc.host.st.state.objective, lit: window.__c4.lit().join(' '), mem: JSON.stringify(sc.ch.boss ?? null) }; });
    const into = async (save) => { await G.ev((t) => { const g = window.__game; localStorage.setItem('bn.v2.save', t); window.__v2.scene.host.saveNow = () => false; const n = g.top.name; g.scenes.pop().exit(); localStorage.setItem('bn.v2.save', t); g.push(n, {}); }, save); await G.page.waitForTimeout(300); await G.page.waitForFunction(() => window.__v2?.ready || window.__v2?.error, null, { timeout: 60000 }); };
    await G.boot(Q); const q1 = await look();
    if (!P) ok(false, 'chain: no convent save'); else {
      await G.boot(P); const p1 = await look(); let one = false; try { await into(Q); one = true; } catch (e) { console.log('     (one page is not possible: ' + String(e.message).slice(0, 140) + ')'); }
      if (one) { const q2 = await G.ev(() => { const sc = window.__v2.scene; return { area: window.__v2.area, boss: sc.sim.enemies.filter((e) => e.def?.boss).map((e) => `${e.kind}${e.dead ? ' dead' : ''} ${Math.round(e.hp)}`).sort().join(', '), obj: sc.host.st.state.objective, mem: JSON.stringify(sc.ch.boss ?? null) }; }); ok(q2.area === q1.area && q2.boss === q1.boss && q2.obj === q1.obj, `chain: the queen's save after the bride's, one page: ${J(q2)} (alone: ${J(q1)})`); }
      ok(/elsebeth/.test(p1.boss) && !/banshee/.test(p1.boss) && !/elsebeth/.test(q1.boss), `chain: convent ${J(p1)} · queen ${J(q1)}`); const b = await G.boot(Q); const q3 = await look(); ok(J(q3) === J(q1) && b.ready, `chain: the queen's save after a convent one, new page: ${J(q3)}`);
    }
    if (G.errors.length > e0) ok(false, `chain: page errors: ${G.errors[e0].text}`);
  }
} catch (e) { ok(false, 'STOPPED ' + String(e?.stack ?? e).slice(0, 600)); }
await G.close(); lines.push(`${bad ? 'FAIL: ' + bad : 'ALL OK'} · ${Math.round((Date.now() - T0) / 1000)} s`); console.log(lines[lines.length - 1]);
if (A.out && A.out !== true) { fs.mkdirSync(String(A.out), { recursive: true }); fs.writeFileSync(`${A.out}/states4.txt`, lines.join('\n') + '\n'); } process.exit(bad ? 1 : 0);
