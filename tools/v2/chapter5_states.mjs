// ENGINE lane (piece 4): saves cut in the middle of chapter 5 (docs/v2/PIECE4.md 11.1, 11.3; docs/v2/ENGINE_API.md 16), in the real page. After chapter4_states.mjs; it needs the saves of chapter5_beats.mjs.
//   node tools/v2/chapter5_states.mjs --saves <out of chapter5_beats.mjs>/saves [--only beat|fight|lost|shape|<part of a row or group>[,…]] [--from <row>] [--to ev6_rail] [--res 0.3] [--out <dir>] [--max-seconds 540]
// beat   every row with a `save` step: the app is hidden at the first tick of it, at tick 45 and just before its end; what the game wrote is opened in a new page. The flags of the row must stand, its goal must come, he must be free
//        (a row of his own touch may need the touch again: "by his act again"), nothing that was told is told twice, nobody is drawn twice, he stands on the floor
// scene  (AUDIT 5) every row with a film, a swap or the hold and WITHOUT a save step (only when asked for: --only scene): hidden at tick 60 and just before its end, the same questions
// fight  every fight of these rows: hidden in its middle, opened again: somebody of the group stands (or it is over and the story went on), and won, the story goes on
// lost   the same fight lost in its middle: he stands up again somewhere, the group stands there, and won, the story goes on
// shape  the four shapes a finished chapter 4 can have
// chain  (HOLD) a fall and a load after the first and the second stroke and in the middle of the hold: the room and its three waves again, never 'chain cut' without 'pot shown'
// captain (HOLD) a fall and a load in each of his three parts; the save in which he kneels and is not relieved yet, opened again: the long ring sends him and the story goes on
// end    (HOLD) the card of chapter 5 stands: closed, the app closed, opened again: he stands in the inn, nothing is told twice
// app1    (AUDIT 5) the saves of the version in which Bran was only called (--saves <chapter5_beats.mjs without --bran>/saves --only app1): each one from the lent hammer on, and one in each part of the captain, opened in the version in which he is played:
//        he stands somewhere sensible, nothing is told twice, and the next acts of the road (--ahead 4) go on; the last of them to the card
// --bran 0 = the version in which Bran is only called (the saves must come from chapter5_beats.mjs without --bran); without it he is played (the saves of chapter5_beats.mjs --bran 1)
// Exit 1 on any fault.
import fs from 'node:fs';
import { open5, argsOf } from './chapter5_page.mjs';
import { routes4 } from './story_walk4.mjs';
import { makeStory } from '../../src/v2/data/index.js';

const A = argsOf(process.argv.slice(2)); if (!A.saves || A.saves === true) { console.error('usage: node tools/v2/chapter5_states.mjs --saves <out of chapter5_beats.mjs>/saves [--only <text>] [--to ev6_rail]'); process.exit(2); }
const J = JSON.stringify, T0 = Date.now(), MAX = Number(A['max-seconds'] ?? 0), only = A.only && A.only !== true ? String(A.only).split(',') : null;
const BRAN = String(A.bran ?? '1') !== '0', STEPS = routes4({ playAs: true, armour: true, ...(BRAN ? { 'playAs.bran': true } : {}) })['main road'].steps, ROWS = makeStory(4).EVENTS.filter((e) => e.id.startsWith('ev6_')), ROW = new Map(ROWS.map((e) => [e.id, e]));
const SV = fs.readdirSync(A.saves).filter((f) => /^ev6_.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(`${A.saves}/${f}`, 'utf8'))).sort((a, b) => a.step - b.step || a.n - b.n), SVof = (id) => SV.find((q) => q.id === id);
const last = SVof(String(A.to ?? 'ev6_rail'))?.step ?? 60, first = A.from && A.from !== true ? SVof(String(A.from))?.step ?? 0 : 0;
const lines = []; let bad = 0, n0 = 0; const ok = (c, m) => { if (!c) bad++; n0++; const t = `${c ? 'ok  ' : 'FAIL'} ${m}`; lines.push(t); console.log(t); if (A.out && A.out !== true) { fs.mkdirSync(String(A.out), { recursive: true }); fs.writeFileSync(`${A.out}/states5.txt`, lines.join('\n') + '\n'); } return c; };
const want = (kind, n) => !only || only.some((x) => x === kind || (!['beat', 'fight', 'lost', 'shape', 'chain', 'captain', 'end', 'app1', 'scene'].includes(x) && n.includes(x))), late = () => MAX > 0 && (Date.now() - T0) / 1000 > MAX;
const G = await open5({ res: A.res ?? 0.3, extra: '&v2play=1&branplay=' + (BRAN ? 1 : 0) });
/** the page of the moment: who he is, where, what stands, who is there twice */
const look = () => G.ev(() => { const C = window.__c4, sc = window.__v2.scene, h = sc.sim?.hero, F = C.info(), W = sc.W; let gy = -1e9; if (h) for (const b of W.boxes) if (b.walk && h.x >= b.x0 && h.x <= b.x1 && h.z >= b.z0 && h.z <= b.z1 && b.y1 <= h.y + 8 && b.y1 > gy) gy = b.y1; return { ...C.state(), flags: F.flags, warn: F.warn, rows: C.rows.map((r) => r.id), twins: C.twins(), done: sc.host.st.state.done.slice(), floor: h ? Math.round(h.y - gy) : -1, hp: h?.hp ?? 0 }; });
/** he stands somewhere sensible, once, and may act */
const fault = (q) => [q.ready ? '' : 'the area is not there', q.idle ? '' : 'he is not free: ' + J([q.run, q.modal, q.dead]), q.floor > 30 ? `he hangs ${q.floor} px over the floor` : '', q.twins.length ? 'drawn twice: ' + q.twins.join(' ') : ''].filter(Boolean).join(' · ');
/** hides the app at the ticks `at` of every row that runs (the page's own way: visibilitychange) and just before each one's end; keeps what the game wrote */
const arm = (at) => G.ev((at) => {
  const C = window.__c4, H = window.__v2.scene.host, t = window.__v2.scene.game, was = t.tick; C.cuts = {}; let cur = null, n = 0;
  C.hide = () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; return localStorage.getItem('bn.v2.save'); };
  t.tick = function () { const r = was.apply(this, arguments), id = H.st.running; if (id !== cur) { cur = id; n = 0; } if (id && C.arm !== false) { n++; const q = (C.cuts[id] ??= { at: [], late: null }); if (at.includes(n)) q.at.push({ n, save: C.hide() }); else if (n % 15 === 0) q.late = { n, save: C.hide() }; } return r; };
}, at);
/** the save nearest before step i of the road, walked up to it */
async function before(i) { const o = SV.filter((q) => q.step <= i).pop() ?? (() => { const c = JSON.parse(fs.readFileSync('tools/v2/fixtures/saves_p2/e_card_r2_open.json', 'utf8')); const v = c.save ?? c; return { step: 0, save: typeof v === 'string' ? v : JSON.stringify(v) }; })();   // (before the first row of the chapter: the card of chapter 4)
  await G.boot(o.save); for (let k = o.step; k < i; k++) { const r = await G.doAct(STEPS[k]); if (r.fail) console.log(`     (on the way ${STEPS[k]}: ${r.fail})`); } return o; }
/** the act of step i; the blows of the white iron are counted anew after a load, so he strikes until the row has run (three times at most) */
async function actOf(i, ids) { let r = await G.doAct(STEPS[i]); for (let k = 0; k < 2 && /^(heat|stroke):/.test(STEPS[i]) && !(await G.ev((q) => q.every((id) => window.__v2.scene.host.st.isDone(id)), ids)); k++) r = await G.doAct(STEPS[i]); return r; }
const told = (save) => new Set((typeof save === 'string' ? JSON.parse(save) : save).story.done ?? []);

try {
  // ── the beats ──
  const SCENE = !!only?.includes('scene'), film = (id) => { const L = ROW.get(id)?.steps ?? [], has = (Q, k) => Q.some((s) => s[0] === k || (s[0] === 'if' && (has(s[2] ?? [], k) || has(s[3] ?? [], k)))); return !has(L, 'save') && (has(L, 'camera') || has(L, 'playAs') || has(L, 'hold')); };
  const acts = new Map(); for (const q of SV) if (q.step > first && q.step <= last && (SCENE ? film(q.id) && (only.length === 1 || only.some((x) => x !== 'scene' && q.id.includes(x))) : ROW.get(q.id)?.steps.some((s) => s[0] === 'save') && want('beat', q.id))) { if (!acts.has(q.step - 1)) acts.set(q.step - 1, []); acts.get(q.step - 1).push(q.id); }
  for (const [i, ids] of acts) {
    if (late()) { ok(false, `${ids.join(' ')}: not reached in time (go on with --from)`); break; } if (i < 0) { ids.length = 0; continue; }
    const e0 = G.errors.length; if (!(await before(i))) { ok(false, `${ids.join(' ')}: no save before step ${i}`); continue; }
    const f0 = await look(); await arm(SCENE ? [60] : [1, 45]); await actOf(i, ids); const end = await look(), cut = await G.ev(() => window.__c4.cuts), rows = await G.ev(() => window.__c4.rows.map((r) => ({ id: r.id, set: r.set, obj: r.obj, t: (r.t1 ?? 0) - r.t0 })));
    for (const id of ids) {
      const c = cut[id], w = rows.filter((r) => r.id === id).pop(); if (!w) { ok(false, `${id}: did not run after ${STEPS[i]}`); continue; } if (!c) { ok(true, `${id}: over within one tick, it cannot be cut`); continue; }
      const L = [...c.at, ...(c.late ? [c.late] : [])];
      for (const q of L) {
        const was = told(q.save); let s = (await G.boot(q.save), await look()), again = ''; const twice = s.rows.filter((r) => was.has(r) && ROW.get(r)?.once !== false);
        if (!s.done.includes(id)) { const r = await actOf(i, [id]); again = ` · by his act again (${STEPS[i]}${r.fail ? ': ' + r.fail : ''})`; s = await look(); }
        const miss = end.flags.filter((x) => !f0.flags.includes(x) && !s.flags.includes(x)), F = [fault(s), s.done.includes(id) || ROW.get(id)?.once === false /* (a row that may run again is never written down) */ ? '' : 'the row was never told', miss.length ? 'flags missing ' + miss.join(' ') : '', s.obj === end.obj || s.obj === w.obj ? '' : `goal ${s.obj}, not ${end.obj}`, twice.length ? 'told twice: ' + twice.join(' ') : ''].filter(Boolean).join(' · ');
        ok(!F, `${id} hidden at tick ${q.n} of ${w.t}: ${s.area} ${s.x},${s.z},${s.y} · ${s.obj}${again}${F ? ' · ' + F : ''}`);
      }
    }
    const E = G.errors.slice(e0); if (E.length) ok(false, `${ids.join(' ')}: ${E.length} page error(s): ${E[0].text}`);
  }
  // ── the fights: in the middle, saved or lost ──
  const GR = (act) => { const [k, id] = act.split(':'); return k === 'fight' ? id : k === 'relief' ? { rolf: 'rolf_again', ian: 'post_twins', dit: 'post_twins', bern: 'post_bern', loren: 'post_loren', markus: 'post_markus' }[id] ?? null : k === 'stroke' ? 'chain_waves' : null; }, seen = new Set();
  for (let i = first; i < last; i++) {
    const gr = GR(STEPS[i]); if (!gr || seen.has(gr)) continue; seen.add(gr);
    for (const kind of ['fight', 'lost']) {
      if (!want(kind, gr)) continue; if (late()) { ok(false, `${kind} ${gr}: not reached in time (go on with --only ${gr})`); continue; }
      const e0 = G.errors.length; if (!(await before(i))) { ok(false, `${kind} ${gr}: no save before`); continue; }
      let g = await G.ev((q) => window.__c4.group(q), gr); if (!g.all) { ok(false, `${kind} ${gr}: no such group here`); continue; }
      if (g.at) { await G.ev(([x, z]) => window.__c4.put(x, z, 90, 420), g.at); await G.run(90); } const a0 = await look(); await G.ev((q) => { const S = window.__v2.scene.sim, L = S.enemies.filter((e) => e.group === q && e.active && !e.dead && e.state !== 'dead'); if (L.length > 1 && L[0].brother === undefined) { L[0].hp = 0; S._kill(L[0]); } else if (L.length > 1) L[0].hp = L[0].hpMax * 0.4; }, gr); await G.run(20, 'never'); g = await G.ev((q) => window.__c4.group(q), gr);
      let s;
      if (kind === 'fight') { const save = await G.ev(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; return localStorage.getItem('bn.v2.save'); }); await G.boot(save); }
      else { await G.ev(() => { const S = window.__v2.scene.sim; S.hero.hp = 1; S.hero.inv = 0; S.hero.iframes = 0; for (let k = 0; k < 6 && !S.hero.dead; k++) S.hurtHero(999, 1, 0, { kind: 'test', unblockable: true }); if (!S.hero.dead) { S.hero.hp = 0; S._die(S.hero); } }); for (let k = 0; k < 40; k++) { await G.run(30, 'never'); if (await G.ev(() => window.__c4.idle())) break; } await G.settle(); }
      s = await look(); const g2 = await G.ev((q) => window.__c4.group(q), gr), over = g2.n === 0 && s.done.length > a0.done.length, f = fault(s); const near = await G.ev((q) => { const sc = window.__v2.scene, h = sc.sim.hero; let d = 1e9; for (const e of sc.sim.enemies) if (e.group === q && !e.dead && e.state !== 'dead') d = Math.min(d, Math.hypot(e.x - h.x, e.z - h.z)); return Math.round(d); }, gr);
      const r = over ? {} : await G.doAct(STEPS[i]), z = await look(), on = SV.filter((q) => q.step === i + 1).map((q) => q.id).filter((q) => !/^ev6_stroke_/.test(q)), /* (the two short rows of the strokes may run again and are never written down as done) */ told2 = gr === 'chain_waves' ? true /* the act waits for his stroke itself; the next wave stands then */ : on.length ? on.every((q) => z.done.includes(q)) : (await G.ev((q) => window.__c4.group(q), gr)).n === 0;
      const F = [f, g2.n > 0 || over ? '' : 'nobody of the group is there and the story did not go on', r.fail ?? '', told2 ? '' : 'won, but the story did not go on: ' + (on.join(' ') || 'the group stands'), fault(z)].filter(Boolean).join(' · ');
      ok(!F, `${kind === 'fight' ? 'saved' : 'lost '} in the middle of ${gr} (${g.n} of ${g.all} stood): ${s.area} ${s.x},${s.z},${s.y}, ${g2.n} of ${g2.all} stand, the nearest ${near} px · won: ${z.obj}${F ? ' · ' + F : ''}`);
      const E = G.errors.slice(e0); if (E.length) ok(false, `${kind} ${gr}: ${E.length} page error(s): ${E[0].text}`);
    }
  }
  // ── the chain: one breath (sheet 10.4: the save rule) ──
  const HIDE = () => G.ev(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; return localStorage.getItem('bn.v2.save'); });
  const FALL = async () => { await G.ev(() => { const S = window.__v2.scene.sim; S.hero.inv = 0; S.hero.iframes = 0; S.hero.hp = 1; for (let k = 0; k < 6 && !S.hero.dead; k++) S.hurtHero(999, 1, 0, { kind: 'test', unblockable: true }); if (!S.hero.dead) { S.hero.hp = 0; S._die(S.hero); } }); for (let k = 0; k < 40; k++) { await G.run(30, 'never'); const s = await G.ev(() => window.__c4.state()); if (!s.dead && s.deaths > 0) break; } await G.settle(); };
  const past = (id) => STEPS.indexOf(id), errOf = (n, e0) => { const E = G.errors.slice(e0); if (E.length) ok(false, `${n}: ${E.length} page error(s): ${E[0].text}`); };
  if (want('chain', 'chain')) for (const n of [1, 2]) for (const kind of ['fall', 'load']) {
    if (late()) { ok(false, 'chain: not reached in time'); break; } const e0 = G.errors.length, i = past('stroke:chain'); await before(i); for (let k = 0; k < n; k++) await G.doAct(STEPS[i]);
    const a = await look(); if (kind === 'load') await G.boot(await HIDE()); else await FALL(); await G.run(90); const s = await look(), g = await G.ev((q) => window.__c4.group(q), 'chain_waves'), cut = s.flags.includes('p4_chain_cut'), pot = s.done.includes('ev6_let_go');
    let r = {}; for (let k = 0; k < 4 && !(await G.ev(() => window.__v2.scene.host.st.isDone('ev6_let_go'))); k++) r = await G.doAct(STEPS[i]); const z = await look(), F = [fault(s), cut !== pot || cut ? 'kept: cut ' + cut + ', pot ' + pot : '', g.all > 0 ? '' : 'no waves', z.flags.includes('p4_chain_cut') && z.done.includes('ev6_let_go') ? '' : 'the chain was not cut afterwards ' + (r.fail ?? ''), fault(z)].filter(Boolean).join(' · ');
    ok(!F, `${kind} after stroke ${n} (${a.obj}): ${s.area} ${s.x},${s.z},${s.y} · ${g.n} of ${g.all} stand · again: ${z.obj}${F ? ' · ' + F : ''}`); errOf('chain', e0);
  }
  // ── the captain ──
  if (want('captain', 'captain')) for (const part of ['clasp', 'two', 'three']) for (const kind of ['fall', 'load']) {
    if (late()) { ok(false, 'captain: not reached in time'); break; } const e0 = G.errors.length, i = past('boss:clasp'), k1 = past('boss:' + part); await before(i); for (let k = i; k <= k1; k++) await G.doAct(STEPS[k]);
    const cap = () => G.ev(() => { const S = window.__v2.scene.sim, e = S.enemies.find((q) => q.kind === 'gareth' && !q.dead); return e ? { hp: Math.round(e.hp), part: S.cap?.part ?? 0, active: !!e.active, met: S.cap?.met ?? 0 } : null; }), a = await cap(); await G.ev(() => { window.__c4.rows.length = 0; });
    if (kind === 'load') await G.boot(await HIDE()); else await FALL(); const s0 = await look(), ran = s0.rows.join(' '); if (kind === 'fall') await G.ev(() => window.__c4.put(1700, 1860, 0, 160)); await G.run(300, 'never'); /* he sleeps until the hunter is in his hall again */ const b = await cap(), s = await look(); let r = {}; for (let k = k1 + 1; k <= past('boss:knell'); k++) r = await G.doAct(STEPS[k]); const z = await look();
    const F = [fault(s0), b ? '' : 'he is not there', b && !b.active ? 'he does not wake' : '', b && b.part < a.part - (kind === 'fall' ? 0 : 0) ? `part ${a.part} -> ${b.part}` : '', kind === 'fall' && !/ev6_retry/.test(ran) && !s0.done.includes('ev6_handover') /* (Bran himself fell: his word to the hunter has no place, p4_events 76) */ ? 'no word when he stands up' : '', z.flags.includes('p4_gareth_sent') ? '' : 'he could not be relieved ' + (r.fail ?? ''), fault(z)].filter(Boolean).join(' · ');
    ok(!F, `captain ${part}, ${kind}: ${JSON.stringify(a)} -> ${JSON.stringify(b)} · stood up ${s0.area} ${s0.x},${s0.z} · ran ${ran || '-'} · then ${z.obj}${F ? ' · ' + F : ''}`); errOf('captain', e0);
  }
  if (want('captain', 'knelt')) { const e0 = G.errors.length, i = past('boss:kneel'); await before(i); await G.doAct(STEPS[i]); const a = await look(); await G.boot(await HIDE()); await G.run(90); const s = await look(), r = await G.doAct('boss:knell'), z = await look();
    const F = [a.flags.includes('p4_gareth_knelt') && !a.flags.includes('p4_gareth_sent') ? '' : 'the save is not the one meant', fault(s), z.flags.includes('p4_gareth_sent') ? '' : 'he could not be relieved ' + (r.fail ?? ''), z.obj === 'anchor_to_past' ? '' : 'goal ' + z.obj, fault(z)].filter(Boolean).join(' · '); ok(!F, `knelt and not sent, opened again: ${s.area} ${s.x},${s.z} · ${s.obj} · then ${z.obj} (${r.how ?? '-'})${F ? ' · ' + F : ''}`); errOf('knelt', e0); }
  // ── the card at the end ──
  if (want('end', 'card')) for (const closed of [false, true]) { const e0 = G.errors.length, i = past('trigger:bran_post'); await before(i); await G.ev(() => { window.__c4.tapCard = false; }); await G.doAct(STEPS[i]); let a = await look(); for (let n = 0; n < 10 && a.modal !== 'end'; n++) { await G.run(60, 'never'); a = await look(); }
    if (closed) { await G.ev(() => { window.__c4.tapCard = true; }); await G.settle(); await G.run(120); await G.settle(); } const save = await HIDE(); await G.boot(save); await G.run(120); await G.ev(() => { window.__c4.tapCard = true; }); await G.settle(); const s = await look(), was = told(save), twice = s.rows.filter((r) => was.has(r) && ROW.get(r)?.once !== false);
    const F = [a.modal === 'end' ? '' : 'the card did not come: ' + a.modal, was.has('ev6_post') && was.has('ev6_open') ? '' : 'the save does not know the chapter', s.area.startsWith('inn') || /inn/.test(s.area) ? '' : 'he stands in ' + s.area, fault(s), twice.length ? 'told twice: ' + twice.join(' ') : ''].filter(Boolean).join(' · '); ok(!F, `card of chapter 5 ${closed ? 'closed' : 'still open'}, the app closed and opened: ${s.area} ${s.x},${s.z} · ${s.obj} · modal ${s.modal}${F ? ' · ' + F : ''}`); errOf('card', e0); }
  // ── a save of the first owner app (Bran called) goes on in the second (Bran played) ──
  if (only?.includes('app1')) {
    const CUT = routes4({ playAs: true, armour: true })['main road'].steps, i0 = CUT.indexOf('go:corridor') - 1, ahead = Number(A.ahead ?? 4); /** the place in the full road behind the n-th act of the cut one */ const at = (k) => { const act = CUT[k - 1], nth = CUT.slice(0, k).filter((q) => q === act).length; let c = 0; for (let j = 0; j < STEPS.length; j++) if (STEPS[j] === act && ++c === nth) return j + 1; return -1; };
    const L = SV.filter((q) => q.step >= i0).map((q) => ({ name: q.id, save: q.save, i: at(q.step) })), cutG = await open5({ res: A.res ?? 0.3, extra: '&v2play=1&branplay=0' }); const b0 = SV.filter((q) => q.step <= CUT.indexOf('boss:clasp')).pop();
    for (const part of ['clasp', 'two', 'three']) { await cutG.boot(b0.save); for (let k = b0.step; k <= CUT.indexOf('boss:' + part); k++) await cutG.doAct(CUT[k]); L.push({ name: 'the captain, after ' + part, save: await cutG.ev(() => window.__c4.save()), i: STEPS.indexOf('boss:' + part) + 1 }); } await cutG.close();
    for (const o of L) {
      if (late()) { ok(false, `app1 ${o.name}: not reached in time`); break; } if (o.i < 0) { ok(false, `app1 ${o.name}: its place in the road is not found`); continue; } const e0 = G.errors.length, was = told(o.save); await G.boot(o.save); await G.run(60); await G.settle(); const s = await look(), who = await G.ev(() => window.__v2.scene.heroId), twice = s.rows.filter((r) => was.has(r) && ROW.get(r)?.once !== false), F0 = fault(s); const acts = [];
      const end = /three|ev6_loan$|ev6_loren$/.test(o.name) ? STEPS.length : Math.min(STEPS.length, o.i + ahead); for (let k = o.i; k < end; k++) { const r = await G.doAct(STEPS[k]); if (r.fail || r.how === 'hand') acts.push(`${STEPS[k]}: ${r.fail ?? 'by hand: ' + r.why}`); } const z = await look(), F = [F0, twice.length ? 'told twice: ' + twice.join(' ') : '', ...acts, end === STEPS.length && !z.done.includes('ev6_post') ? 'the last row did not run' : '', fault(z)].filter(Boolean).join(' · ');
      ok(!F, `app1 ${o.name}: opened as ${who} in ${s.area} ${s.x},${s.z},${s.y} · ${s.obj} · ran ${s.rows.join(' ') || '-'} · ${end - o.i} acts on: ${z.obj}${F ? ' · ' + F : ''}`); errOf('app1 ' + o.name, e0);
    }
  }
  // ── the shapes of a finished chapter 4 (11.1) ──
  const FX = 'tools/v2/fixtures/saves_p2/', card = JSON.parse(fs.readFileSync(FX + 'e_card_r2_open.json', 'utf8')), base = card.save ?? card;
  const shapes = { a_card: async () => { let s = await G.boot(J(base)); for (let n = 0; n < 12 && s.modal !== 'end' && !s.done?.includes?.('ev6_open_card'); n++) { await G.run(60); s = await G.ev(() => window.__c4.state()); } await G.ev(() => { window.__c4.tapCard = true; }); await G.settle(); await G.run(120); await G.settle(); return 'leave_inn'; },
    b_gone: async () => { await shapes.a_card(); await G.run(60); const sv = await G.ev(() => window.__c4.save()); await G.boot(sv); return 'leave_inn'; },
    c_town: async () => { await shapes.a_card(); await G.doAct('exit:to_eshville'); const sv = await G.ev(() => window.__c4.save()); const o = JSON.parse(sv); o.story.done = o.story.done.filter((q) => !q.startsWith('ev6_')); for (const k of Object.keys(o.story.flags)) if (k.startsWith('p4_')) delete o.story.flags[k]; await G.boot(J(o)); return 'see_hadwin'; },
    d_far: async () => { await shapes.a_card(); await G.ev(() => window.__c4.travel('rosehill_now', null)); await G.settle(); const o = JSON.parse(await G.ev(() => window.__c4.save())); o.story.done = o.story.done.filter((q) => !q.startsWith('ev6_')); for (const k of Object.keys(o.story.flags)) if (k.startsWith('p4_')) delete o.story.flags[k]; await G.boot(J(o)); return 'see_hadwin'; } };
  for (const n of Object.keys(shapes)) { if (!want('shape', n)) continue; const e0 = G.errors.length, goal = await shapes[n](), s = await look(), f = fault(s); ok(!f && s.obj === goal && G.errors.length === e0, `shape ${n}: ${s.area} ${s.x},${s.z} · ${s.obj} (wanted ${goal}) · ran ${s.rows.join(' ') || '-'}${f ? ' · ' + f : ''}${G.errors.length > e0 ? ' · ' + G.errors[e0].text : ''}`); }
} catch (e) { ok(false, 'STOPPED ' + String(e?.stack ?? e).slice(0, 700)); }
await G.close(); ok(true, `${bad ? 'FAIL: ' + bad : 'ALL OK'} · ${n0} checks · ${Math.round((Date.now() - T0) / 1000)} s`); process.exit(bad ? 1 : 0);
