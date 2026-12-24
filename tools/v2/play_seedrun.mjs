// PLAY: IS THE GAME OF CHAPTER 1 STILL THE SAME GAME? A seeded run of the rules (Node, no browser, about 15 s), hashed; two trees compare equal bit for bit or the first tick that differs is named.
//   node tools/v2/play_seedrun.mjs --write-base tools/v2/fixtures/seedrun_ch1.json      write the base from this tree (done once, 2026-12-23, before chapter 2 changed a rule: do not do it again to "make it green"; --worlds <a base>: take the places from it)
//   node tools/v2/play_seedrun.mjs --against tools/v2/fixtures/seedrun_ch1.json         compare: exit 0 = equal, 1 = not
//   [--entry <path to another play/index.js>] [--fights sq,keeper] [--seeds 10] [--why]   (--why: run the first difference again and print the fields that differ by value - needs --entry-old <the old tree's play/index.js>)
// What runs: every fight of chapter 1 (STEPS of balance3d.mjs: its real group in its real place), ten seeds each, difficulties in turn, a scripted player who uses EVERY button
//   (attack short and held, roll, guard, jump, the skill = whip ring or call, the bell short and long, next target), falls and stands up again (half of the seeds at a resting place, half from the start).
// What is hashed, every 30 ticks: every field of the sim, the hero, every enemy, every shot, every light, the breakables and what lies on the floor, how often Math.random was asked, and every event with
//   its numbers since the last hash. The LIST of fields is written into the base: a field that chapter 2 adds is not asked about, a field that is gone or holds another number is a difference.
// CORNERS (2026-12-23): the way round a wall (TUNE.corners, play/nav.js) is a change of chapter 1 that is meant: it is turned off here, so that everything else is still asked about bit for bit. What it does itself: corner_check.mjs, play_rules_test.mjs.
// KEEPCALL (2026-12-23): a call pressed in the last 0.19 s of its rest waits instead of being refused: meant too, turned off here for the same reason (with it on one run of 180 differs, from that press on).
// THE BELL'S BLOW, THE GREAT BLOW (2026-12-24): TUNE.bellHit and TUNE.ult.on are meant changes too and turned off here (what they do: play_rules_test.mjs, ult_cases.mjs).
// APART (2026-12-24): foes keep 12 px more between them (TUNE.apart): meant, turned off here.
// BATOFF (2026-12-24): a bat veers off after its bite (TUNE.batOff, enemies.js): meant, turned off here.
// STEPIN (2026-12-24): a foe steps into his blow before it counts, and it counts when the iron is there (TUNE.stepIn, `iron` and `lunge` of the rows, blow_check.mjs): meant, turned off here, and the rows it changed are put back (ROWS_WERE: longer steps, and a little more damage, because a blow through the air no longer hurts).
// The boxes and the enemies of the places are kept IN the base: a change of the world (src/v2/world) does not show here - this file asks about src/v2/play alone.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const mulb = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ROWS_WERE = [['skeleton_soldier', 'slash', { range: 86, lunge: 22, dmg: 12 }], ['skeleton_soldier', 'stab', { range: [92, 156], lunge: 74, dmg: 13 }], ['gravekeeper_armor', 'thrust', { lunge: 62 }], ['grave_ghost', 'swoop', { lunge: 126, dmg: 12 }], ['ghost_nun', 'veil', { dmg: 12 }], ['plague_corpse', 'grab', { dmg: 14 }]];
const DT = 1 / 60, EVERY = 30, TMAX = 2400, TBOSS = 3600, DIFFS = ['normal', 'story', 'red'];
const load = async (p) => { const f = path.resolve(p ?? path.join(root, 'src/v2/play/index.js')), P = await import(pathToFileURL(f).href).then((m) => { if (m.TUNE && m.TUNE.corners) m.TUNE.corners = false; if (m.TUNE && m.TUNE.apart) m.TUNE.apart = 0; if (m.TUNE && m.TUNE.batOff) m.TUNE.batOff = false; if (m.TUNE && m.TUNE.keepCall) m.TUNE.keepCall = false; if (m.TUNE && m.TUNE.lockSeen) m.TUNE.lockSeen = 0; if (m.TUNE && m.TUNE.bellHit) m.TUNE.bellHit = false; if (m.TUNE && m.TUNE.ult) m.TUNE.ult = { ...m.TUNE.ult, on: false }; if (m.TUNE && m.TUNE.stepIn) { m.TUNE.stepIn = false; for (const [k, id, was] of ROWS_WERE) m.KINDS[k].attacks = m.KINDS[k].attacks.map((a) => (a.id === id ? Object.freeze({ ...a, ...was }) : a)); } return m; }), D = await import(pathToFileURL(path.join(path.dirname(f), 'difficulty.js')).href); return { Sim: P.Sim, KINDS: P.KINDS, setDifficulty: D.setDifficulty }; };

// ── the hash: two 32-bit FNV streams over the bits of every number ──
const F = new Float64Array(1), U = new Uint32Array(F.buffer); let ha = 0, hb = 0, trace = null;
const word = (w) => { ha = Math.imul(ha ^ w, 16777619); hb = Math.imul(hb ^ (w + 0x9E3779B9), 2246822519) ^ (hb >>> 13); };
const num = (v) => { F[0] = v; if (v !== v) { word(0x7ff80000); word(1); } else { word(U[0]); word(U[1]); } };
const str = (s) => { for (let i = 0; i < s.length; i++) word(s.charCodeAt(i)); word(s.length + 0x10000); };
/** a value as the rules see it: numbers and words by value; another object by what it is called (an attack, a move, an enemy, a ring), never by its place in memory */
const val = (v) => {
  if (typeof v === 'number') num(v); else if (typeof v === 'string') str(v); else if (typeof v === 'boolean') word(v ? 3 : 5); else if (v === null || v === undefined) word(7);
  else if (v instanceof Set) { word(v.size); for (const q of v) val(q); } else if (Array.isArray(v)) { word(v.length); for (const q of v) val(q); }
  else if (typeof v === 'function') word(11); else { if (typeof v.id === 'string' || typeof v.id === 'number') val(v.id); if (typeof v.x === 'number') { num(v.x); num(v.z); } if (typeof v.dmg === 'number') num(v.dmg); }
};
const SKIP_SIM = new Set(['W', 'hooks', 'w', 'hero', 'enemies', 'shots', 'lights', 'breakables', 'pickups', 'hookPoints', '_probe', '_src', '_pvb', '_boss', 'caps']);
const own = (o, skip) => Object.keys(o).filter((k) => !(skip && skip.has(k)) && typeof o[k] !== 'function');
const obj = (o, K, tag) => { for (const k of K) { val(o[k]); if (trace) { const v = o[k]; trace.push([tag + '.' + k, typeof v === 'object' && v !== null ? (v.id ?? (v instanceof Set ? [...v].join() : Array.isArray(v) ? v.join() : '{}')) : v]); } } };

/** one run -> { h: the hashes in a row (hex), n: ticks } · keys: the lists of fields (filled when they are empty) */
function run(P, Wj, seed, keys, stopAt, goals) {
  const W = JSON.parse(Wj), keep = Math.random, R = mulb(seed * 7919 + W.spawns.length * 131 + W.start.x), B = mulb(seed * 104729 + 17); let asked = 0; Math.random = () => { asked++; return R(); };
  P.setDifficulty(DIFFS[seed % 3]); ha = 0x811c9dc5 | 0; hb = 0x1234567;
  const seen = new Map(), hooks = { event(n, a, b, c, d, e, f, g) { str(n); val(a); val(b); val(c); val(d); val(e); val(f); val(g); goals?.set(n, (goals.get(n) ?? 0) + 1); } };
  const sim = new P.Sim(W, hooks); sim.seedDrops((seed * 31) | 0); sim.freezeSection = false; if (seed % 2) { sim.respawnAt(W.start.x, W.start.z, W.start.y); if (seed % 4 === 1) sim.rest.auto = true; }
  sim.hero.reso = 1.5; sim.hero.draughts = seed % 5 === 0 ? 1 : 0;
  const place = () => { const q = W.boss; if (!q) return; const e = sim.enemies.find((o) => o.def.boss); if (!e) return; e.hp = Math.round(e.hpMax * (q === 1 ? 0.53 : q === 2 ? 0.5 : 0.07)); if (q > 1) e.bphase = 2; sim.wake(e); }; place();
  const inp = {}; let hash = '', n = 0, plan = 0, what = 0, sx = 1, sz = 0, clear = 0, down = 0;
  for (; n < (W.boss ? TBOSS : TMAX) && !(stopAt && n >= stopAt); n++) {
    const h = sim.hero; inp.mx = inp.mz = 0; inp.attack = inp.dash = inp.jump = inp.skill = inp.bell = inp.lockNext = false; inp.guard = inp.attackHeld = inp.bellHeld = inp.jumpHeld = false;
    let near = null, nd = 1e9; for (const e of sim.enemies) if (!e.dead && e.state !== 'dead') { const d = Math.hypot(e.x - h.x, e.z - h.z); if (d < nd) { nd = d; near = e; } }
    if (near) { sx = (near.x - h.x) / (nd || 1); sz = (near.z - h.z) / (nd || 1); if (!near.active && nd < 170) { for (const o of sim.enemies) if (o.group === near.group) sim.wake(o); } }
    const kn = near && near.kneel > 0 && seed % 2 === 0, tl = near && near.state === 'attack' && near.phase === 'windup' && near.tele > 0.7 && nd < 190;   // (half of the seeds send the kneeling queen, half let her rise again)
    if (kn && what !== 8 && nd < 150) { what = 8; plan = 80; down = 0; } else if (tl && what !== 4 && B() < 0.12) { what = 4; plan = 35; down = 0; }
    if (plan <= 0) { const r = B(); down = 0; what = kn ? 0 : nd > 240 ? (r < 0.8 ? 0 : 5) : r < 0.42 ? 1 : r < 0.52 ? 2 : r < 0.6 ? 3 : r < 0.68 ? 4 : r < 0.75 ? 5 : r < 0.82 ? 6 : r < 0.88 ? 7 : r < 0.92 ? 8 : r < 0.96 ? 9 : 10; plan = [25, 40, 30, 60, 35, 40, 30, 40, 80, 12, 45][what]; }
    plan--; const k = down++;
    const to = (m, side = 0) => { inp.mx = sx * m - sz * side; inp.mz = sz * m + sx * side; };
    if (what === 0) to(1); else if (what === 1) { if (nd > 80) to(1); inp.attack = k % 11 === 0; } else if (what === 2) { to(-0.4, 1); inp.dash = k === 0; inp.attack = k === 6; }
    else if (what === 3) { inp.attackHeld = k < 52; inp.attack = k === 0; } else if (what === 4) { inp.guard = k < 26; inp.dash = k === 0; } else if (what === 5) { to(0.8, 0.3); inp.jump = k === 0; inp.jumpHeld = k < 14; inp.attack = k === 17; }
    else if (what === 6) { inp.skill = k === 1; if (k < 2) to(1); } else if (what === 7) { inp.bell = k === 0; inp.bellHeld = k < 8; } else if (what === 8) { inp.bell = k === 0; inp.bellHeld = k < 75; } else if (what === 9) { inp.lockNext = k === 0; to(0.3, 1); } else { to(-1); inp.dash = k === 20; }
    if (n === 700) sim.staggerEnemy(sim.enemies[0], 1); if (n === 900) sim.hold = true; if (n === 940) sim.hold = false; if (n === 1100) sim.reveal(h.x, h.z, 300, 1);
    if (sim.enemies.some((e) => e.fled) && n % 200 === 0) sim.bossReturn(sim.enemies.find((e) => e.fled));
    sim.update(DT, inp);
    if ((n + 1) % EVERY === 0) {
      trace = stopAt === n + 1 ? [] : null;
      const K = keys; K.sim ??= own(sim, SKIP_SIM); K.hero ??= own(sim.hero); if (sim.enemies[0]) K.enemy ??= own(sim.enemies[0]); if (sim.shots[0]) K.shot ??= own(sim.shots[0]); if (sim.lights[0]) K.light ??= own(sim.lights[0]);
      obj(sim, K.sim, 'sim'); obj(sim.hero, K.hero, 'hero'); word(sim.enemies.length); for (const e of sim.enemies) obj(e, K.enemy, 'enemy' + e.id + ' ' + e.kind);
      word(sim.shots.length); for (const s of sim.shots) obj(s, K.shot, 'shot'); word(sim.lights.length); for (const s of sim.lights) obj(s, K.light, 'light');
      if (sim.breakables) for (const b of sim.breakables) { val(b.x); val(b.hp); val(!!b.broken); } if (sim.pickups) for (const p of sim.pickups) { val(p.x); val(p.z); val(!!p.on); val(p.t); }
      num(asked); hash += ((ha >>> 0) ^ (hb >>> 0)).toString(16).padStart(8, '0').slice(-8);
    }
    if (!near && ++clear > 90) { n++; break; }
  }
  Math.random = keep; P.setDifficulty('normal'); const t = trace; trace = null; return { h: hash, n, t, deaths: sim.deaths };
}

async function places() {   // the boxes and the groups of every fight of chapter 1, out of today's world
  const { loadPropsNode } = await import('./world_node.mjs'), { STEPS } = await import('./balance3d.mjs'); loadPropsNode();
  const { AREAS } = await import('../../src/v2/world/index.js'), { compileEnv } = await import('../../src/v2/env/build.js'), out = {};
  for (const S of STEPS) {
    const A = await AREAS[S.area](S.flags ?? {}), W0 = compileEnv(A.stage), sp = A.stage.spawns.filter((e) => S.g.includes(e.group)), xs = [S.start[0], ...sp.map((e) => e.x)], zs = [S.start[1], ...sp.map((e) => e.z)];
    const b = [Math.min(...xs) - 500, Math.max(...xs) + 500, Math.min(...zs) - 500, Math.max(...zs) + 500], boxes = W0.boxes.filter((q) => q.x1 > b[0] && q.x0 < b[1] && q.z1 > b[2] && q.z0 < b[3]).map((q) => ({ x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, y0: Math.max(-1e6, q.y0), y1: q.y1, solid: !!q.solid, walk: !!q.walk }));
    let y = -1e9; for (const q of boxes) if (q.walk && S.start[0] >= q.x0 && S.start[0] <= q.x1 && S.start[1] >= q.z0 && S.start[1] <= q.z1 && q.y1 > y) y = q.y1;
    const f = sp[0];
    out[S.id] = { boxes, sections: W0.sections.map((q) => ({ id: q.id, x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1 })), spawns: sp.map((e) => JSON.parse(JSON.stringify(e))), start: { x: S.start[0], z: S.start[1], y: y > -1e9 ? y : 0 }, boss: S.boss ?? 0,
      hookPoints: [{ id: 'ring', x: f.x + 120, z: f.z, y: y > -1e9 ? y : 0, to: [f.x + 60, f.z] }], breakables: A.breakables.filter((q) => q.x > b[0] && q.x < b[1] && q.z > b[2] && q.z < b[3]) };
  }
  return out;
}
const t0 = Date.now(), P = await load(args.entry), SEEDS = +(args.seeds ?? 10), only = args.fights ? String(args.fights).split(',') : null;
if (args['write-base']) {
  const W = args.worlds ? JSON.parse(fs.readFileSync(String(args.worlds), 'utf8')).worlds : await places(), keys = {}, runs = {}, ev = new Map(); let ticks = 0, falls = 0;
  for (const id in W) { const j = JSON.stringify(W[id]); runs[id] = []; for (let s = 1; s <= SEEDS; s++) { const r = run(P, j, s, keys, 0, ev); runs[id].push(r.h); ticks += r.n; falls += r.deaths; } }
  // (the lists of fields fill up during the first runs - a shot is first seen in the third fight; run once more with the full lists)
  for (const id in W) { const j = JSON.stringify(W[id]); runs[id] = runs[id].map((_, i) => run(P, j, i + 1, keys).h); }
  fs.writeFileSync(String(args['write-base']), JSON.stringify({ what: 'play_seedrun.mjs --write-base', at: new Date().toISOString(), seeds: SEEDS, keys, worlds: W, runs }));
  console.log(`base written: ${Object.keys(W).length} fights x ${SEEDS} seeds, ${ticks} ticks, ${falls} falls, ${((Date.now() - t0) / 1000).toFixed(0)} s\nevents: ${[...ev].sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(' · ')}`);
} else {
  const B = JSON.parse(fs.readFileSync(String(args.against ?? path.join(root, 'tools/v2/fixtures/seedrun_ch1.json')), 'utf8')); let n = 0, bad = 0, first = null;
  for (const id in B.runs) { if (only && !only.includes(id)) continue; const j = JSON.stringify(B.worlds[id]); for (let s = 1; s <= Math.min(SEEDS, B.seeds); s++) { const r = run(P, j, s, B.keys), w = B.runs[id][s - 1]; n++; if (r.h === w) continue; bad++; let k = 0; while (k < w.length && r.h.slice(k, k + 8) === w.slice(k, k + 8)) k += 8; const at = (k / 8 + 1) * EVERY; if (bad <= 12) console.log(`DIFFERS ${id} seed ${s} (${DIFFS[s % 3]}): from tick ${at - EVERY + 1}..${at} on (${(at / 60).toFixed(1)} s)`); first ??= { id, s, at, j }; } }
  if (first && args.why && args['entry-old']) { const O = await load(args['entry-old']), a = run(O, first.j, first.s, B.keys, first.at).t, b = run(P, first.j, first.s, B.keys, first.at).t; let m = 0; for (let i = 0; i < a.length; i++) if (b[i] && !Object.is(a[i][1], b[i][1]) && m++ < 20) console.log(`   ${a[i][0]}: ${a[i][1]} -> ${b[i][1]}`); if (!m) console.log('   no field differs by value: the events or the number of random numbers do'); }
  console.log(`seedrun: ${n - bad} of ${n} runs equal to the base of ${B.at.slice(0, 10)}${bad ? ` · ${bad} DIFFER` : ''} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  process.exit(bad ? 1 : 0);
}
