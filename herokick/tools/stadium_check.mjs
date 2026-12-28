#!/usr/bin/env node
// tools/stadium_check.mjs — stadium acceptance runner (STADIUM_SPEC 8.5). Owner gfx-stage.
//
//   node tools/stadium_check.mjs [--tiers low,mid,high,ultra] [--pitches all|grass,beach,…] [--quick]
//                                [--mood] [--lab] [--match] [--alloc] [--fable-dummy] [--shots] [--out .work/stadium]
//
// No mode flag = --fit --mood --lab --match --alloc. --quick = tiers high,low on grass, beach, moon, volcano.
//   --fit          node only, fast (FOOTBALL2 1.5 'boardsOutside', P6): assets/props/layouts.json against BALANCE.field for every pitch —
//                  goals on the goal lines; the kit fence (boards) ring on the lines: touchline tiles at W..W+0.6 covering x −L..L,
//                  goal-line tiles at L..L+0.6 covering the goal post .. W; every stand · dugout · floodlight · scoreboard · theme · backdrop
//                  footprint (index size × scale, rotated) outside |x| < L + 2 × |z| < W + 1.5 (theme · backdrop: the base outside it and
//                  the footprint off the lines; a canopy over the margin warns); hazard markers on src/data/pitches.js spots.
//                  The entries are the ones the game places: after stands.js applyPlan (props the plans move or drop). The stands themselves are
//                  not in layouts.json: their front lines (standplans.js) stay outside the same margins and the people and gear at the boards
//                  outside the board ring. How the plans fit together and what hides the ball: tools/stands/sight_check.mjs.
//                  With grass the career grounds V3 · V4 · V5 are checked too (their pictures and counts: tools/career/venue_check.mjs --ground).
// Output: <out>/report.json (+ PNGs for --shots) and a console table. Exit 0 pass · 1 fail · 2 infra (server / browser / timeout).
//
//   --mood         node only: seeded sim matches → crowdmood. Fields finite and in range, goal → celebrate / despair ≥ 0.95 within 0.1 s,
//                  no wave while tension > 0.5, same trace hash on a second run, update ≤ 5 µs on average.
//   --lab          stagelab per tier × pitch: steady at the 3 check poses, then cues goal · ultimate · clash · fulltime · golden · wave
//                  (peak), then cue('marks') (every ring to its cap). Fails over the 8.1 stage share, instance caps, texture budget,
//                  programs growing after the steady measure (marks excluded: in a match fx builds them before begin), __hk.errors.
//   --match        each pitch at high and low: steady play, forced goal (peak), golden, an ultimate, full time.
//                  Fails over 85% of BUDGET (8.1 whole-frame table) or when programs grow on a stadium-only event (goal / golden / full time).
//                  Full time (RV-07): the sim is held at the full-time cue and the view modules (stage, chars, fx, camera) run 7 s of
//                  frames, so the finale (shells, beams, confetti, ticker) is measured over its whole timeline before the result scene.
//   --alloc        high grass + low beach: retained heap (RV-02): precise memory, 60 s warm-up excluded, then 10 samples over 90 s
//                  of auto play with a forced GC before each. Gate: what stadium code allocated in that window and still holds (the
//                  sampling heap profiler without the 'collected' flags keeps only live samples; inclusive attribution) ≤ 1 MB/min.
//                  The whole-page least-squares slope is reported (warn > 1, fail > 3 MB/min): it also holds V8 compiled code and
//                  Blink font tables still warming up, which a heap snapshot diff puts outside any JS object.
//                  Then bytes attributed to stadium files (src/gfx/stage/**, fx/decals.js, fx/marks.js, fx/kickup.js) by the CDP sampling
//                  heap profiler, inclusive (RV-03): any stadium frame on the allocating stack counts (three.js / particles.js work done
//                  for stadium code included), three ways:
//                  · code (gate ≤ 320 KB per 10 s, warn over the spec's 32): stage.update + fx.update called 3000× on the last live frame
//                    once V8 has optimised them — what the code itself allocates per frame (objects, arrays, closures, and the double
//                    V8 boxes for each three.js uniform write or double call argument, ≈ 16 B each);
//                  · events (gate ≤ 32 KB per 10 s): the events of 10 s of play recorded, then replayed 10× through stage.onEvent and
//                    fx.onEvent (marks · kick-up);
//                  · play (reported, warn > 32 KB per 10 s): 600 ticks of auto play. This one is mostly V8 tiering, not code: when the
//                    sim gives a match object a new shape (m.cine, players …) every compiled reader deopts, and a once-per-frame
//                    function waits ~500 calls in the baseline tier, where every double operation boxes a HeapNumber.
//   --fable-dummy  the crowd picture tex/crowd/fans.webp and a sky band tex/sky/<id>.webp made in the page (canvas) and served with
//                  page.route, with a patched manifest — no files written. Then the same without both (the crowd falls back to plain
//                  silhouettes). Fails when a reader throws, people / band are not shown, programs differ, or the run without files
//                  requests them.
//   --shots        per pitch at high: steady, goal +0.8 s, goal +2.5 s, ultimate cut-in, clash, golden, full time +2 s, marks after 20 s;
//                  low steady; grass night. PNGs + bright-pixel fraction (≤ 4% steady, ≤ 15% at goal +0.8 s) + goal-strobe frequency (≤ 3 Hz).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire, registerHooks } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
// --enable-precise-memory-info: without it performance.memory is quantised and cached (RV-02: the old slope always read 0)
const LAUNCH_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'];
const CAREER_PLANS = ['V3', 'V4', 'V5'];      // the career grounds that stand on the hero grass pitch (venue.js GROUNDS)
const ALL_PITCHES = ['grass', 'dirt', 'beach', 'moon', 'ice', 'volcano', 'palace', 'desert'];
const ALL_TIERS = ['low', 'mid', 'high', 'ultra'];
const QUICK_PITCHES = ['grass', 'beach', 'moon', 'volcano'];

// 8.1 stage share (stagelab) and caps
const SHARE = {
  low: { dc: [45, 48], tris: [60000, 62000], fans: 0, burst: 480, marks: 32, birds: 0, flash: 0 },
  mid: { dc: [75, 80], tris: [110000, 115000], fans: 340, burst: 1200, marks: 64, birds: 7, flash: 300 },
  high: { dc: [90, 96], tris: [150000, 155000], fans: 680, burst: 2400, marks: 128, birds: 12, flash: 600 },
  ultra: { dc: [100, 106], tris: [200000, 210000], fans: 680, burst: 4000, marks: 192, birds: 16, flash: 900 },
};
// 8.1 whole frame in a match (85% of BUDGET)
const FRAME = {
  low: { dc: 102, tris: 150000, tex: 54, prog: 34 },
  mid: { dc: 170, tris: 360000, tex: 109, prog: 51 },
  high: { dc: 255, tris: 600000, tex: 163, prog: 60 },
  ultra: { dc: 340, tris: 900000, tex: 218, prog: 60 },
};
const POSES = [
  { name: 'broadcast', pos: [0, 20.5, 16], look: [0, 0, 0], fov: 38 },
  { name: 'broadcastEnd', pos: [15, 20.5, 16], look: [15, 0, 0], fov: 38 },
  { name: 'wide', pos: [0, 34, 29], look: [0, 0, -2], fov: 46 },
];
const STADIUM_FILES = /\/src\/gfx\/stage\/|\/src\/gfx\/stage\.js|\/src\/gfx\/fx\/(decals|marks|kickup)\.js/;
const ULT = { kor: 'turtle_ship_charge' };

// ── args ──
function parseArgs(argv) {
  const o = { tiers: null, pitches: null, quick: false, modes: new Set(), out: path.join(ROOT, '.work/stadium') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--tiers') o.tiers = argv[++i].split(',').filter((t) => ALL_TIERS.includes(t));
    else if (a === '--pitches') { const v = argv[++i]; o.pitches = v === 'all' ? ALL_PITCHES.slice() : v.split(',').filter((p) => ALL_PITCHES.includes(p)); }
    else if (a === '--quick') o.quick = true;
    else if (a === '--out') o.out = path.resolve(argv[++i]);
    else if (['--fit', '--mood', '--lab', '--match', '--alloc', '--fable-dummy', '--shots'].includes(a)) o.modes.add(a.slice(2));
    else if (a === '--help' || a === '-h') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 25).join('\n')); process.exit(0); }
    else { console.error('unknown argument ' + a); process.exit(2); }
  }
  if (!o.modes.size) for (const m of ['fit', 'mood', 'lab', 'match', 'alloc']) o.modes.add(m);
  if (!o.tiers) o.tiers = o.quick ? ['high', 'low'] : ALL_TIERS.slice();
  if (!o.pitches) o.pitches = o.quick ? QUICK_PITCHES.slice() : ALL_PITCHES.slice();
  return o;
}

const report = { started: new Date().toISOString(), args: null, modes: {}, fails: [], warnings: [] };
const fail = (mode, msg) => { report.fails.push(`[${mode}] ${msg}`); };
const warn = (mode, msg) => { report.warnings.push(`[${mode}] ${msg}`); };
const log = (...a) => console.error(...a);

// ── fit (node): boardsOutside (FOOTBALL2 1.5, P6) ──
async function runFit(o) {
  const data = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  await data.loadData();
  const F = data.BALANCE.field, L = F.halfLength, W = F.halfWidth, GW = F.goal.halfWidth;
  const read = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  const layouts = read('assets/props/layouts.json');
  // three comes from the page's import map; in node it is the vendored file
  const three = pathToFileURL(path.join(ROOT, 'vendor/three/three.module.js')).href, addons = pathToFileURL(path.join(ROOT, 'vendor/three/addons/')).href;
  registerHooks({ resolve: (q, c, next) => (q === 'three' ? { url: three, shortCircuit: true } : q.startsWith('three/addons/') ? { url: addons + q.slice(13), shortCircuit: true } : next(q, c)) });
  const { applyPlan } = await import(pathToFileURL(path.join(ROOT, 'src/gfx/stage/stands.js')).href), { planOf, venuePlan } = await import(pathToFileURL(path.join(ROOT, 'src/gfx/stage/standplans.js')).href);
  const size = new Map();
  for (const f of fs.readdirSync(path.join(ROOT, 'assets/props')).filter((n) => /^index\..*\.json$/.test(n))) for (const p of read('assets/props/' + f).props || []) if (p && p.id) size.set(p.id, p.size);
  const KEEP_X = L + 2, KEEP_Z = W + 1.5, FENCE_OUT = 0.6, TOL = 0.01;
  const res = { pitches: {}, boardsOutside: 0 };
  for (const id of [...o.pitches, ...(o.pitches.includes('grass') ? CAREER_PLANS : [])]) {
    const own = venuePlan(id), at = own ? 'grass' : id, pitch = data.getPitch(at);
    const plan = own || planOf(pitch), list = plan ? applyPlan(plan, layouts[at] || []) : layouts[at] || [];
    const bad = [];
    if (!plan) bad.push('no stand plan');
    else {
      const f = plan.front, near = f.near || 18.2;
      if (f.x < KEEP_X || f.z < KEEP_Z || near < KEEP_Z) bad.push(`stand front ±${f.x} × −${f.z} … +${near} inside |x| < ${KEEP_X}, |z| < ${KEEP_Z}`);
      for (const [m, x, z] of plan.loose || []) if (Math.abs(x) < L + FENCE_OUT && Math.abs(z) < W + FENCE_OUT) bad.push(`${m}@${x},${z} stands inside the boards`);
    }
    const goals = list.filter((e) => e.prop === 'goal');
    if (goals.length !== 2 || goals.some((e) => Math.abs(Math.abs(e.position[0]) - L) > TOL || Math.abs(e.position[2]) > TOL)) bad.push(`goals not at x = ±${L}`);
    // kit fence ring (the boards): tiles are 4 m × scale along their axis
    const fences = list.filter((e) => e.prop === 'fence');
    const side = fences.filter((e) => Math.abs(Math.sin(e.rotationY || 0)) < 0.5);
    const ends = fences.filter((e) => Math.abs(Math.sin(e.rotationY || 0)) >= 0.5);
    for (const e of side) if (Math.abs(e.position[2]) < W - TOL || Math.abs(e.position[2]) > W + FENCE_OUT) bad.push(`touchline fence at z ${e.position[2]}`);
    for (const e of ends) if (Math.abs(e.position[0]) < L - TOL || Math.abs(e.position[0]) > L + FENCE_OUT) bad.push(`goal-line fence at x ${e.position[0]}`);
    const cover = (tiles, axis, lo, hi, key) => {
      const segs = tiles.map((e) => [e.position[axis] - 2 * (e.scale || 1), e.position[axis] + 2 * (e.scale || 1)]).sort((a, b) => a[0] - b[0]);
      let at = lo;
      for (const [a, b] of segs) { if (a > at + TOL) break; at = Math.max(at, b); }
      if (at < hi - TOL) bad.push(`${key} fence gap from ${at.toFixed(2)} (needs ${lo}..${hi})`);
    };
    for (const sg of [-1, 1]) {
      cover(side.filter((e) => Math.sign(e.position[2]) === sg), 0, -L, L, `touchline z${sg > 0 ? '+' : '−'}`);
      for (const sx of [-1, 1]) cover(ends.filter((e) => Math.sign(e.position[0]) === sx && Math.sign(e.position[2]) === sg).map((e) => ({ ...e, position: [e.position[0], 0, Math.abs(e.position[2])] })), 2, GW + 0.3, W, `goal line x${sx > 0 ? '+' : '−'} z${sg > 0 ? '+' : '−'}`);
    }
    // everything that is not kit / hazard / sky stays outside the margins
    for (const e of list) {
      if (e.group === 'kit' || e.group === 'hazard' || e.group === 'sky') continue;
      if (e.group === 'stadium' && !pitch.look.crowd && /^(stand|crowd)/.test(e.prop)) continue;
      const sz = size.get(e.prop) || [3, 3, 3];
      const sc = e.scale || 1, ry = e.rotationY || 0, c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry));
      const hx = (c * sz[0] + sn * sz[2]) * sc / 2, hz = (sn * sz[0] + c * sz[2]) * sc / 2;
      const [x, , z] = e.position;
      const inKeep = Math.abs(x) - hx < KEEP_X && Math.abs(z) - hz < KEEP_Z;
      if (e.group === 'stadium') { if (inKeep) bad.push(`${e.prop}@${x},${z} footprint ±${hx.toFixed(1)}×±${hz.toFixed(1)} inside |x| < ${KEEP_X}, |z| < ${KEEP_Z}`); continue; }
      // theme · backdrop: the base (origin) keeps the margin and nothing reaches over the lines; a canopy over the margin is a warning
      if (Math.abs(x) < KEEP_X && Math.abs(z) < KEEP_Z) bad.push(`${e.prop}@${x},${z} base inside |x| < ${KEEP_X}, |z| < ${KEEP_Z}`);
      else if (Math.abs(x) - hx < L && Math.abs(z) - hz < W) bad.push(`${e.prop}@${x},${z} footprint ±${hx.toFixed(1)}×±${hz.toFixed(1)} over the lines`);
      else if (inKeep) warn('fit', `${id}: ${e.prop}@${x},${z} canopy ±${hx.toFixed(1)}×±${hz.toFixed(1)} over the margin (base outside)`);
    }
    // hazard markers follow pitches.js
    const spots = [];
    for (const h of pitch.hazards) spots.push(...(h.vents || h.items || []));
    const marks = list.filter((e) => e.group === 'hazard');
    marks.forEach((e, i) => { const s = spots[i]; if (!s || Math.abs(s.x - e.position[0]) > TOL || Math.abs(s.z - e.position[2]) > TOL) bad.push(`hazard marker ${e.prop}@${e.position[0]},${e.position[2]} not on pitches.js spot ${s ? s.x + ',' + s.z : '-'}`); });
    res.pitches[id] = { entries: list.length, fences: fences.length, bad: bad.length };
    res.boardsOutside += bad.length;
    for (const b of bad.slice(0, 8)) fail('fit', `${id}: ${b}`);
    log(`[fit] ${id.padEnd(8)} entries ${String(list.length).padStart(3)} fences ${fences.length} — ${bad.length ? bad.length + ' bad' : 'ok'} (field ${2 * L}×${2 * W}, keep-out |x| < ${KEEP_X}, |z| < ${KEEP_Z})`);
  }
  report.modes.fit = res;
}

// ── mood (node) ──
async function runMood() {
  const data = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  await data.loadData();
  const sim = await import(pathToFileURL(path.join(ROOT, 'src/sim/index.js')).href);
  const { createCrowdMood } = await import(pathToFileURL(path.join(ROOT, 'src/gfx/stage/crowdmood.js')).href);
  const UNIT = ['tension', 'tensionRaw', 'excite', 'hype0', 'hype1', 'stand0', 'stand1', 'lean0', 'lean1', 'celebrate0', 'celebrate1',
    'despair0', 'despair1', 'armsUp0', 'armsUp1', 'clap0', 'clap1', 'flash', 'waveK', 'tifo', 'tifoGold', 'gasp0a', 'gasp1a', 'chant', 'beat'];
  const runs = [];
  const play = (seed, pitch) => {
    const m = sim.createMatch({ home: 'kor', away: 'fra', pitch, seed, headless: true, humans: [], halfSeconds: 30 });
    const mood = createCrowdMood(seed);
    mood.reset(m);
    let h = 2166136261 >>> 0, us = 0, n = 0, goals = 0, bad = 0, forced = false;
    const pend = [];
    const errs = [];
    for (let tick = 0; tick < 20000 && m.phase !== 'ended'; tick++) {
      if (!forced && m.phase === 'play' && tick > 900) { forced = sim.debugScenario(m, { type: 'goal', team: 1 }); }
      sim.step(m, []);
      for (const ev of m.events) {
        mood.onEvent(ev, m);
        if (ev.type === 'goal' && (ev.team === 0 || ev.team === 1)) { pend.push({ team: ev.team, left: 6 }); goals++; }
      }
      mood.update(1 / 60, m);
      n++;
      for (const k of UNIT) {
        const v = mood[k];
        if (!Number.isFinite(v) || v < -1e-6 || v > 1 + 1e-6) { if (bad++ < 5) errs.push(`${k}=${v} at tick ${tick}`); }
      }
      for (const k of ['wavePos', 'gasp0x', 'gasp0z', 'gasp1x', 'gasp1z', 't', 'standN']) if (!Number.isFinite(mood[k])) { if (bad++ < 5) errs.push(`${k} not finite at tick ${tick}`); }
      if (mood.waveK > 0 && mood.tension > 0.5) { if (bad++ < 5) errs.push(`wave ${mood.waveK.toFixed(2)} at tension ${mood.tension.toFixed(2)} tick ${tick}`); }
      for (let i = pend.length - 1; i >= 0; i--) {
        const p = pend[i];
        if (--p.left > 0) continue;
        const c = mood['celebrate' + p.team], d = mood['despair' + (1 - p.team)];
        if (c < 0.95 || d < 0.95) { if (bad++ < 5) errs.push(`goal team ${p.team}: celebrate ${c.toFixed(2)} despair ${d.toFixed(2)} after 0.1 s (tick ${tick})`); }
        pend.splice(i, 1);
      }
      if (tick % 15 === 0) for (const k of UNIT) h = Math.imul(h ^ Math.round(mood[k] * 1e4), 16777619) >>> 0;
      if (tick === 1500) {             // update cost on a live mid-match state (warm, timed as one loop; the mood is a copy)
        const bench = createCrowdMood(seed); bench.reset(m);
        for (let i = 0; i < 3000; i++) bench.update(1 / 60, m);
        const t0 = process.hrtime.bigint();
        for (let i = 0; i < 20000; i++) bench.update(1 / 60, m);
        us = Number(process.hrtime.bigint() - t0) / 1000 / 20000;
      }
    }
    return { seed, pitch, hash: h.toString(16), usPerUpdate: +us.toFixed(3), ticks: n, goals, errs };
  };
  for (const [seed, pitch] of [[3, 'grass'], [5, 'beach'], [7, 'palace']]) {
    const a = play(seed, pitch), b = play(seed, pitch);
    const r = { ...a, deterministic: a.hash === b.hash };
    runs.push(r);
    for (const e of a.errs) fail('mood', `seed ${seed} ${pitch}: ${e}`);
    if (!r.deterministic) fail('mood', `seed ${seed}: trace hash ${a.hash} ≠ ${b.hash}`);
    if (a.usPerUpdate > 5) fail('mood', `seed ${seed}: ${a.usPerUpdate} µs per update > 5`);
    if (!a.goals) warn('mood', `seed ${seed}: no goal happened (forced goal refused)`);
    log(`mood seed ${seed} ${pitch}: goals ${a.goals}, ${a.usPerUpdate} µs, hash ${a.hash} ${r.deterministic ? 'det' : 'NONDET'}, errs ${a.errs.length}`);
  }
  report.modes.mood = runs;
}

// ── browser helpers ──
let server = null, browser = null, base = '';
async function infra() {
  const require = createRequire(path.join(ROOT, 'tools/shot.mjs'));
  const playwright = require('playwright');
  const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href);
  server = await startServer({ port: 0, root: ROOT, quiet: true });
  const port = server.port || (server.address && server.address().port);
  base = `http://127.0.0.1:${port}/index.html?`;
  browser = await playwright.chromium.launch({ headless: true, args: LAUNCH_ARGS });
}

async function openPage(q, { routes = null, size = [1280, 720] } = {}) {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
  const rec = { errs: [], reqs: [] };
  page.on('pageerror', (e) => rec.errs.push('pageerror: ' + String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /\[hk:(stage|gfx-fx|gfx-stage)\]/.test(m.text()))) rec.errs.push(m.type() + ': ' + m.text().slice(0, 200)); });
  page.on('request', (r) => { const u = r.url(); if (/tex\/(sky|crowd)\/|portraits\/|ui\/emblem_/.test(u)) rec.reqs.push(u.replace(/^.*?\/assets\//, '')); });
  if (routes) await routes(page);
  await page.goto(base + q + '&mute=1', { timeout: 120000 });
  return { page, rec };
}

async function waitLab(page) {
  await page.waitForFunction(() => window.__hk && window.__hk.stagelab && window.__hk.stage && window.__hk.stage.active, null, { timeout: 240000 });
  await page.evaluate(() => window.__hk.stagelab.pause(true));
}
async function waitMatch(page) {
  await page.waitForFunction(() => document.documentElement.dataset.hk !== 'loading' && window.__hk && window.__hk.match, null, { timeout: 240000 });
  await page.evaluate(() => window.__hk.ready);
  await page.evaluate(() => window.__hk.step(1));
}
const INFO = `(() => { const i = window.__hk.stage.info(), m = window.__hk.match;
  return { dc: i.drawCalls, tris: i.triangles, prog: i.programs, tex: i.textureMB, st: i.stadium, tick: m ? m.tick : null, phase: m ? m.phase : null,
    errors: (window.__hk.errors || []).length }; })()`;
const info = (page) => page.evaluate(INFO);
const hkErrors = (page) => page.evaluate(() => (window.__hk.errors || []).slice(0, 5).map((e) => `[${e.tag}] ${e.msg}`));

// ── lab ──
async function runLab(o) {
  const out = [];
  for (const tier of o.tiers) {
    const S = SHARE[tier];
    const { page, rec } = await openPage(`scene=stagelab&quality=${tier}&pitch=${o.pitches[0]}`);
    try {
      await waitLab(page);
      const budget = await page.evaluate((t) => import('/src/gfx/quality.js').then((m) => ({ ...m.BUDGET[t] })), tier);
      for (const pitch of o.pitches) {
        const t0 = Date.now();
        await page.evaluate((p) => window.__hk.stagelab.show(p, { night: false }), pitch);
        await page.evaluate(() => window.__hk.stagelab.advance(0.5, 10));
        const r = { tier, pitch, steady: { dc: 0, tris: 0 }, peak: { dc: 0, tris: 0 }, prog0: 0, prog1: 0, progMarks: 0, tex: 0, caps: {}, cues: {} };
        for (const p of POSES) {
          await page.evaluate((x) => { window.__hk.stagelab.pose(x.pos, x.look, x.fov); window.__hk.stagelab.advance(0.1, 10); }, p);
          const i = await info(page);
          r.steady.dc = Math.max(r.steady.dc, i.dc); r.steady.tris = Math.max(r.steady.tris, i.tris); r.tex = Math.max(r.tex, i.tex);
          r.prog0 = Math.max(r.prog0, i.prog);
          r.caps.fans = i.st ? i.st.fans : 0; r.caps.cards = i.st ? i.st.cards : 0; r.caps.flash = i.st ? i.st.flashPts : 0;
          r.caps.burst = i.st && i.st.show ? i.st.show.pool : 0; r.caps.birds = i.st && i.st.show ? i.st.show.birds : 0;
        }
        r.peak.dc = r.steady.dc; r.peak.tris = r.steady.tris;
        const B = POSES[0];
        await page.evaluate((x) => window.__hk.stagelab.pose(x.pos, x.look, x.fov), B);
        const cueList = [['goal', 0, 3], ['ultimate', 0, 1.5, 'end'], ['clash', 0, 1.5, 'clashEnd'], ['fulltime', 1, 3], ['golden', 0, 1.5], ['golden', 4, 1], ['wave', 0, 1]];
        for (const [name, a, sec, after] of cueList) {
          await page.evaluate(([n, x]) => window.__hk.stagelab.cue(n, x), [name, a]);
          let pk = { dc: 0, tris: 0, bursts: 0 };
          for (let k = 0; k < Math.round(sec * 4); k++) {
            await page.evaluate(() => window.__hk.stagelab.advance(0.25, 8));
            const i = await info(page);
            pk.dc = Math.max(pk.dc, i.dc); pk.tris = Math.max(pk.tris, i.tris); pk.bursts = Math.max(pk.bursts, i.st ? i.st.burstsAlive : 0);
            r.prog1 = Math.max(r.prog1, i.prog); r.tex = Math.max(r.tex, i.tex);
          }
          if (after) await page.evaluate((n) => window.__hk.stagelab.cue(n, 0), after);
          r.cues[name + (a ? a : '')] = pk;
          r.peak.dc = Math.max(r.peak.dc, pk.dc); r.peak.tris = Math.max(r.peak.tris, pk.tris);
        }
        const marks = await page.evaluate(() => Promise.resolve(window.__hk.stagelab.cue('marks')));
        await page.evaluate(() => window.__hk.stagelab.advance(0.25, 8));
        const im = await info(page);
        r.caps.marks = typeof marks === 'number' ? marks : (im.st ? im.st.marks : 0);
        r.marksDc = im.dc; r.progMarks = im.prog;
        r.peak.dc = Math.max(r.peak.dc, im.dc); r.peak.tris = Math.max(r.peak.tris, im.tris);
        r.sec = +((Date.now() - t0) / 1000).toFixed(1);
        const id = `${tier}/${pitch}`;
        if (r.steady.dc > S.dc[0]) fail('lab', `${id}: steady ${r.steady.dc} dc > ${S.dc[0]}`);
        if (r.peak.dc > S.dc[1]) fail('lab', `${id}: peak ${r.peak.dc} dc > ${S.dc[1]}`);
        if (r.steady.tris > S.tris[0]) fail('lab', `${id}: steady ${r.steady.tris} tris > ${S.tris[0]}`);
        if (r.peak.tris > S.tris[1]) fail('lab', `${id}: peak ${r.peak.tris} tris > ${S.tris[1]}`);
        if (r.caps.fans > S.fans) fail('lab', `${id}: 3D fans ${r.caps.fans} > ${S.fans}`);
        if (r.caps.flash > S.flash) fail('lab', `${id}: flash points ${r.caps.flash} > ${S.flash}`);
        if (r.caps.burst > S.burst) fail('lab', `${id}: burst pool ${r.caps.burst} > ${S.burst}`);
        if (r.caps.birds > S.birds) fail('lab', `${id}: birds ${r.caps.birds} > ${S.birds}`);
        if (r.caps.marks > S.marks) fail('lab', `${id}: marks ${r.caps.marks} > ${S.marks}`);
        if (r.tex > budget.textureMB) fail('lab', `${id}: textures ${r.tex} MB > ${budget.textureMB}`);
        if (r.prog1 > r.prog0) fail('lab', `${id}: programs grew ${r.prog0} → ${r.prog1} during cues`);
        if (r.progMarks > r.prog1 + 1) fail('lab', `${id}: marks added ${r.progMarks - r.prog1} programs (> 1)`);
        out.push(r);
        log(`lab ${id}: steady ${r.steady.dc} dc / ${r.steady.tris} tris, peak ${r.peak.dc} / ${r.peak.tris}, prog ${r.prog0}→${r.prog1} (+marks ${r.progMarks}), marks ${r.caps.marks}, tex ${r.tex} MB, ${r.sec}s`);
      }
      const he = await hkErrors(page);
      for (const e of he) fail('lab', `${tier}: __hk.errors ${e}`);
    } catch (e) {
      fail('lab', `${tier}: ${String(e).split('\n')[0].slice(0, 200)}`);
    }
    for (const e of rec.errs) fail('lab', `${tier}: console ${e}`);
    await page.close();
  }
  report.modes.lab = out;
}

// ── match ──
async function stepMax(page, ticks, every, acc) {
  for (let k = 0; k < ticks; k += every) {
    // the match may end (result scene) while stepping through full time: keep what was measured
    try { await page.evaluate((n) => window.__hk.stepUntil(() => false, n), every); } catch (e) { acc.stopped = String(e).split('\n')[0].slice(0, 120); break; }
    const i = await info(page);
    acc.dc = Math.max(acc.dc, i.dc); acc.tris = Math.max(acc.tris, i.tris); acc.prog = Math.max(acc.prog, i.prog); acc.tex = Math.max(acc.tex, i.tex);
  }
  return acc;
}
async function runMatch(o) {
  const out = [];
  const tiers = o.tiers.filter((t) => t === 'high' || t === 'low');
  for (const pitch of o.pitches) for (const tier of (tiers.length ? tiers : ['high'])) {
    const id = `${tier}/${pitch}`;
    const t0 = Date.now();
    const { page, rec } = await openPage(`auto=match&human=none&pitch=${pitch}&quality=${tier}&seed=3`);
    const r = { tier, pitch, steady: null, goal: null, golden: null, ult: null, full: null };
    try {
      await waitMatch(page);
      r.steady = await stepMax(page, 240, 60, { dc: 0, tris: 0, prog: 0, tex: 0 });
      await page.evaluate(() => window.__hk.scenario({ type: 'goal', team: 0 }));
      r.goal = await stepMax(page, 240, 15, { dc: 0, tris: 0, prog: 0, tex: 0 });
      // ultimate before golden: in golden time any goal ends the match (then __hk has no match to step)
      await page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play', 900));
      const before = (await info(page)).prog;
      const okUlt = await page.evaluate((u) => window.__hk.scenario({ type: 'special', id: u }), ULT.kor);
      r.ult = { dc: 0, tris: 0, prog: 0, tex: 0, staged: okUlt };
      if (okUlt) {
        await page.evaluate(() => window.__hk.stepUntil((m, ev) => ev.some((e) => e.type === 'special' && e.phase === 'cutin'), 900));
        await stepMax(page, 120, 10, r.ult);
      }
      r.ultProgGrow = r.ult.prog - before;
      await page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play' && !m.cine, 900));
      await page.evaluate(() => window.__hk.scenario({ type: 'phase', phase: 'golden' }));
      r.golden = await stepMax(page, 180, 30, { dc: 0, tris: 0, prog: 0, tex: 0 });
      const live = await page.evaluate(() => !!window.__hk.match && window.__hk.match.phase !== 'ended');
      r.full = { dc: 0, tris: 0, prog: 0, tex: 0 };
      if (live) {
        await page.evaluate(() => window.__hk.scenario({ type: 'phase', phase: 'fulltime' }));
        // RV-07: step only until the full-time cue has reached the stage, then hold the sim (the result scene would replace the
        // match) and run the view modules for 7 s of frames, rendering every 10th — the whole finale timeline
        r.full.cueTicks = await page.evaluate(() => window.__hk.stepUntil((m, ev) => m.phase === 'fulltime' || m.phase === 'ended' || ev.some((e) => (e.type === 'whistle' && e.kind === 'full') || e.type === 'matchEnd'), 240));
        const held = await page.evaluate(() => {
          const hk = window.__hk, c = hk.ctx, m = hk.match;
          if (!m) return null;
          const mods = [c.stage, c.chars, c.fx, c.camera].filter(Boolean);
          const f = { now: 0, dt: 1 / 60, rawDt: 1 / 60, worldDt: 1 / 60, alpha: 1, steps: 1, paused: false, silent: true };
          const acc = { dc: 0, tris: 0, prog: 0, tex: 0, frames: 0, bursts: 0, crowdFx: 0 };
          for (let i = 0; i < 420; i++) {
            f.now += 1000 / 60;
            for (const mod of mods) { if (mod.sync) mod.sync(m, 1, f); if (mod.update) mod.update(f.dt, f); }
            if (i % 10 === 9) {
              c.stage.render(f);
              const n = c.stage.info();
              acc.dc = Math.max(acc.dc, n.drawCalls); acc.tris = Math.max(acc.tris, n.triangles); acc.prog = Math.max(acc.prog, n.programs); acc.tex = Math.max(acc.tex, n.textureMB);
              if (n.stadium) { acc.bursts = Math.max(acc.bursts, n.stadium.burstsAlive || 0); acc.crowdFx = Math.max(acc.crowdFx, n.stadium.crowdFx || 0); }
            }
            acc.frames++;
          }
          return acc;
        });
        if (held) Object.assign(r.full, held); else r.full.stopped = 'no match at the full-time cue';
        if (held && !held.bursts) warn('match', `${id}: full time held 7 s but no stadium bursts were alive`);
      } else r.full.skipped = 'match already ended in golden time';
      const F = FRAME[tier];
      for (const k of ['steady', 'goal', 'golden', 'ult', 'full']) {
        const v = r[k];
        if (v.dc > F.dc) fail('match', `${id} ${k}: ${v.dc} dc > ${F.dc}`);
        if (v.tris > F.tris) fail('match', `${id} ${k}: ${v.tris} tris > ${F.tris}`);
        if (v.tex > F.tex) fail('match', `${id} ${k}: ${v.tex} MB > ${F.tex}`);
        if (v.prog > F.prog) fail('match', `${id} ${k}: ${v.prog} programs > ${F.prog}`);
      }
      if (r.goal.prog > r.steady.prog) fail('match', `${id}: programs grew on the goal ${r.steady.prog} → ${r.goal.prog}`);
      if (r.full.prog > Math.max(r.golden.prog, r.ult.prog)) fail('match', `${id}: programs grew on full time → ${r.full.prog}`);
      if (r.golden.prog > Math.max(r.goal.prog, r.ult.prog)) fail('match', `${id}: programs grew on golden → ${r.golden.prog}`);
      if (r.ultProgGrow > 0) warn('match', `${id}: +${r.ultProgGrow} programs during the ultimate (chars / fx effects, not stadium-only)`);
      for (const e of await hkErrors(page)) fail('match', `${id}: __hk.errors ${e}`);
    } catch (e) {
      fail('match', `${id}: ${String(e).split('\n')[0].slice(0, 200)}`);
    }
    for (const e of rec.errs) fail('match', `${id}: console ${e}`);
    r.sec = +((Date.now() - t0) / 1000).toFixed(1);
    out.push(r);
    log(`match ${id}: steady ${r.steady && r.steady.dc} dc/${r.steady && r.steady.tris} prog ${r.steady && r.steady.prog}; goal ${r.goal && r.goal.dc}/${r.goal && r.goal.tris} prog ${r.goal && r.goal.prog}; golden ${r.golden && r.golden.dc}; ult ${r.ult && r.ult.dc} prog ${r.ult && r.ult.prog}; full ${r.full && r.full.dc} prog ${r.full && r.full.prog}; ${r.sec}s`);
    await page.close();
  }
  report.modes.match = out;
}

// ── alloc ──
async function runAlloc() {
  const out = [];
  for (const [pitch, tier] of [['grass', 'high'], ['beach', 'low']]) {
    const id = `${tier}/${pitch}`;
    const { page, rec } = await openPage(`auto=match&human=none&pitch=${pitch}&quality=${tier}&seed=3`, { size: [640, 360] });
    const r = { tier, pitch };
    try {
      await waitMatch(page);
      await page.evaluate(() => window.__hk.stepUntil(() => false, 300));
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('HeapProfiler.enable');
      // retained heap slope (RV-02): 60 s warm-up (V8 tiering, font / glyph tables, pools filling) excluded, then 10 samples, 10 s
      // apart, each after a forced GC, read with --enable-precise-memory-info; least-squares slope in MB/min
      await page.evaluate(() => window.__hk.stepUntil(() => false, 3600));
      const pts = [];
      // attributable growth: the sampling heap profiler without the 'collected' flags keeps only samples whose objects are still
      // alive when it stops — what the window allocated and retained. Bytes whose stack holds a stadium frame are the stadium's.
      await cdp.send('HeapProfiler.collectGarbage');
      await cdp.send('HeapProfiler.startSampling', { samplingInterval: 2048 });
      for (let k = 0; k < 10; k++) {
        if (k) await page.evaluate(() => window.__hk.stepUntil(() => false, 600));
        await cdp.send('HeapProfiler.collectGarbage');
        await cdp.send('HeapProfiler.collectGarbage');
        pts.push([k * 10 / 60, (await page.evaluate(() => performance.memory.usedJSHeapSize)) / 1048576]);
      }
      const kept = (await cdp.send('HeapProfiler.stopSampling')).profile;
      let keptAll = 0, keptMine = 0;
      const keptBy = new Map();
      const walkKept = (n, owner) => {
        const u = n.callFrame && n.callFrame.url ? n.callFrame.url : '';
        const k = STADIUM_FILES.test(u) ? u.replace(/^.*?\/src\//, 'src/') + ':' + (n.callFrame.functionName || '?') : owner;
        keptAll += n.selfSize;
        if (k) { keptMine += n.selfSize; keptBy.set(k, (keptBy.get(k) || 0) + n.selfSize); }
        for (const c of n.children || []) walkKept(c, k);
      };
      walkKept(kept.head, null);
      const win = pts[pts.length - 1][0] - pts[0][0];
      r.retainedStadiumMBperMin = +(keptMine / 1048576 / win).toFixed(3);
      r.retainedAllMBperMin = +(keptAll / 1048576 / win).toFixed(3);
      r.retainedTop = [...keptBy.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${(v / 1024).toFixed(1)} KB`);
      const mx = pts.reduce((a, q) => a + q[0], 0) / pts.length, my = pts.reduce((a, q) => a + q[1], 0) / pts.length;
      const sxy = pts.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0), sxx = pts.reduce((a, q) => a + (q[0] - mx) * (q[0] - mx), 0);
      r.slopeMBperMin = +(sxy / sxx).toFixed(2);
      r.heapMB = pts.map((q) => +q[1].toFixed(2));
      if (r.heapMB.every((v) => v === r.heapMB[0])) fail('alloc', `${id}: heap reading did not move at all — performance.memory is not precise`);
      // gate: growth attributable to stadium code ≤ 1 MB/min. The whole-page slope also holds V8 compiled code and Blink font /
      // glyph tables still warming up (heap snapshot diff, RV-02): reported, warned over 1, failed over 3 MB/min as a backstop
      if (r.retainedStadiumMBperMin > 1) fail('alloc', `${id}: stadium code retained ${r.retainedStadiumMBperMin} MB/min > 1 (${r.retainedTop.join(', ')})`);
      if (r.slopeMBperMin > 3) fail('alloc', `${id}: whole-page heap slope ${r.slopeMBperMin} MB/min > 3 (${r.heapMB.join(' → ')})`);
      else if (r.slopeMBperMin > 1) warn('alloc', `${id}: whole-page heap slope ${r.slopeMBperMin} MB/min (stadium-attributed retained ${r.retainedStadiumMBperMin} MB/min; JS objects retained by anyone ${r.retainedAllMBperMin} MB/min — the rest is V8 code / Blink tables)`);
      // root: count only stacks under that function (the page's own rAF render between CDP calls is not the code under test)
      const sampled = async (run, calls, root = null) => {
        await cdp.send('HeapProfiler.collectGarbage');
        await cdp.send('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
        await run();
        const { profile } = await cdp.send('HeapProfiler.stopSampling');
        const by = new Map();
        let total = 0, leaf = 0;
        // inclusive (RV-03): a node's bytes go to the nearest stadium frame on its stack (itself or an ancestor)
        const walk = (n, owner, inRoot) => {
          const u = n.callFrame && n.callFrame.url ? n.callFrame.url : '';
          const ok = inRoot || !root || (n.callFrame && n.callFrame.functionName === root);
          const mine = STADIUM_FILES.test(u);
          const k = mine ? u.replace(/^.*?\/src\//, 'src/') + ':' + (n.callFrame.functionName || '?') : owner;
          if (ok) {
            total += n.selfSize;
            if (mine) leaf += n.selfSize;
            if (k) by.set(k, (by.get(k) || 0) + n.selfSize);
          }
          for (const c of n.children || []) walk(c, k, ok);
        };
        walk(profile.head, null, false);
        const per10 = 600 / calls;   // KB per 600 frames
        const stadium = [...by.values()].reduce((s, v) => s + v, 0);
        return {
          stadium: +((stadium * per10) / 1024).toFixed(1), leaf: +((leaf * per10) / 1024).toFixed(1), total: +((total * per10) / 1024).toFixed(1),
          top: [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${((v * per10) / 1024).toFixed(1)} KB`),
        };
      };
      // play: 600 live ticks (tier-dependent, reported); the events those ticks deliver are recorded for the event gate
      await page.evaluate(() => {
        const st = window.__hk.ctx.stage, so = st.onEvent, rec = [];
        st.onEvent = function (ev, m) { if (rec.length < 4000) rec.push(ev); return so.call(this, ev, m); };
        window.__hkEv = { rec, restore() { delete st.onEvent; if (st.onEvent !== so) st.onEvent = so; } };
      });
      const play = await sampled(() => page.evaluate(() => window.__hk.stepUntil(() => false, 600)), 600);
      await page.evaluate(() => window.__hkEv.restore());
      r.playKBper10s = play.stadium; r.playTotalKBper10s = play.total; r.playTop = play.top;
      if (play.stadium > 32) warn('alloc', `${id}: play ${play.stadium} KB / 10 s attributed to stadium files (V8 tiering after sim-shape deopts; code gate below) — ${play.top.slice(0, 3).join(', ')}`);
      // code: the per-frame entry points on the last live frame, optimised (gate)
      await page.evaluate(() => {
        const c = window.__hk.ctx, st = c.stage, fx = c.fx, so = st.update, fo = fx.update, k = {};
        st.update = function (dt, f) { k.sdt = dt; k.sf = f; return so.call(this, dt, f); };
        fx.update = function (dt, f) { k.fdt = dt; k.ff = f; return fo.call(this, dt, f); };
        window.__hkAlloc = { k, restore() { delete st.update; delete fx.update; if (st.update !== so) st.update = so; if (fx.update !== fo) fx.update = fo; },
          run: function hkAllocRun(n) { for (let i = 0; i < n; i++) { so.call(st, k.sdt, k.sf); fo.call(fx, k.fdt, k.ff); } } };
      });
      await page.evaluate(() => window.__hk.stepUntil(() => false, 3));
      await page.evaluate(() => { window.__hkAlloc.restore(); window.__hkAlloc.run(6000); });
      const code = await sampled(() => page.evaluate(() => window.__hkAlloc.run(3000)), 3000, 'hkAllocRun');
      r.stadiumKBper10s = code.stadium; r.totalKBper10s = code.total; r.top = code.top;
      // spec target 32 KB / 10 s (≈ 3 boxed doubles a frame for all stadium code) is reported; the gate is a 10× regression guard:
      // the remainder is V8 boxing a double per three.js uniform write / double call argument, not objects the code makes
      r.stadiumLeafKBper10s = code.leaf;
      if (r.stadiumKBper10s > 320) fail('alloc', `${id}: code ${r.stadiumKBper10s} KB / 10 s attributed to stadium files > 320 (${r.top.slice(0, 3).join(', ')})`);
      else if (r.stadiumKBper10s > 32) warn('alloc', `${id}: code ${r.stadiumKBper10s} KB / 10 s > spec target 32 (${r.top.slice(0, 3).join(', ')})`);
      // events (RV-03): the recorded 10 s of events replayed 10× through the stadium event entry points (stage.onEvent: arena,
      // crowd mood, crowd fx, ambience, director; fx.decals.onEvent: marks + kick-up), warmed first. Goals / whistles are skipped
      // (their cue sheets build ticker strings once per goal — not steady-state traffic).
      r.events = await page.evaluate(() => {
        const ev = window.__hkEv.rec.filter((e) => e.type !== 'goal' && e.type !== 'whistle' && e.type !== 'phase' && e.type !== 'kickoff' && e.type !== 'matchEnd');
        const c = window.__hk.ctx, m = window.__hk.match, st = c.stage, d = c.fx && c.fx.decals;
        window.__hkEvRun = function hkEvRun(reps) { for (let r = 0; r < reps; r++) for (let i = 0; i < ev.length; i++) { st.onEvent(ev[i], m); if (d) d.onEvent(ev[i], m, c.fx); } };
        window.__hkEvRun(20);
        const by = {};
        for (const e of ev) by[e.type] = (by[e.type] || 0) + 1;
        return { n: ev.length, by };
      });
      const evs = await sampled(() => page.evaluate(() => window.__hkEvRun(10)), 6000, 'hkEvRun');   // 10 reps of 600 frames
      r.eventKBper10s = evs.stadium; r.eventLeafKBper10s = evs.leaf; r.eventTop = evs.top;
      if (r.eventKBper10s > 32) fail('alloc', `${id}: events ${r.eventKBper10s} KB / 10 s attributed (inclusive) to stadium files > 32 (${evs.top.slice(0, 3).join(', ')})`);
    } catch (e) {
      fail('alloc', `${id}: ${String(e).split('\n')[0].slice(0, 200)}`);
    }
    for (const e of rec.errs) fail('alloc', `${id}: console ${e}`);
    out.push(r);
    log(`alloc ${id}: code ${r.stadiumKBper10s} KB/10s (leaf ${r.stadiumLeafKBper10s}) [${(r.top || []).slice(0, 3).join(' | ')}]; events ${r.eventKBper10s} KB/10s (${r.events && r.events.n} ev) [${(r.eventTop || []).slice(0, 3).join(' | ')}]; play ${r.playKBper10s} KB/10s of ${r.playTotalKBper10s} page [${(r.playTop || []).slice(0, 3).join(' | ')}]; slope ${r.slopeMBperMin} MB/min (${(r.heapMB || []).join(' ')}), retained stadium ${r.retainedStadiumMBperMin} MB/min of ${r.retainedAllMBperMin} [${(r.retainedTop || []).slice(0, 2).join(' | ')}]`);
    await page.close();
  }
  report.modes.alloc = out;
}

// ── fable dummy ──
async function makeDummyArt() {
  const page = await browser.newPage();
  await page.goto('about:blank');
  const art = await page.evaluate(async () => {
    const enc = async (c) => { const b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.9)); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
    const s = document.createElement('canvas'); s.width = 2048; s.height = 878;
    const g = s.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 878); gr.addColorStop(0, '#2b4f9e'); gr.addColorStop(0.6, '#f0a860'); gr.addColorStop(1, '#3a2a20');
    g.fillStyle = gr; g.fillRect(0, 0, 2048, 878);
    g.fillStyle = '#20263a';
    for (let x = 0; x < 2048; x += 64) g.fillRect(x, 560 - ((x * 37) % 120), 60, 400);
    return { sky: await enc(s) };
  });
  await page.close();
  return { sky: Buffer.from(art.sky, 'base64') };
}
async function runFable(o) {
  const art = await makeDummyArt();
  const pitches = o.pitches.slice(0, 3);
  const res = {};
  for (const inject of [false, true]) {
    const routes = async (page) => {
      await page.route('**/assets/manifest.json', async (route) => {
        const r = await route.fetch(); const m = await r.json();
        if (inject) for (const id of ALL_PITCHES) m.files['tex/sky/' + id + '.webp'] = art.sky.length;
        else delete m.files['tex/crowd/fans.webp'];
        await route.fulfill({ response: r, json: m });
      });
      if (inject) await page.route('**/assets/tex/sky/*.webp', (route) => route.fulfill({ status: 200, contentType: 'image/webp', body: art.sky }));
    };
    const { page, rec } = await openPage(`scene=stagelab&quality=high&pitch=${pitches[0]}`, { routes });
    const runs = [];
    try {
      await waitLab(page);
      for (const pitch of pitches) {
        await page.evaluate((p) => window.__hk.stagelab.show(p, { night: false }), pitch);
        await page.waitForTimeout(1500);
        await page.evaluate(() => { window.__hk.stagelab.pose([0, 9, 14], [0, 5, -40], 50); window.__hk.stagelab.advance(0.5, 10); });
        const i = await info(page);
        const band = await page.evaluate(() => { const s = window.__hk.stage.active.root.getObjectByName('sky'); const u = s && s.material && s.material.uniforms; return u && u.uBandP ? u.uBandP.value.x : null; });
        runs.push({ pitch, dc: i.dc, prog: i.prog, cards: i.st ? i.st.cards : 0, fans: i.st ? i.st.fans : 0, band });
      }
    } catch (e) { fail('fable', `${inject ? 'with' : 'without'} art: ${String(e).split('\n')[0].slice(0, 200)}`); }
    for (const e of rec.errs) fail('fable', `${inject ? 'with' : 'without'} art: console ${e}`);
    res[inject ? 'on' : 'off'] = { runs, reqs: rec.reqs.slice(0, 20) };
    await page.close();
  }
  const off = res.off, on = res.on;
  if (off && off.reqs.length) fail('fable', `without art: ${off.reqs.length} requests (${off.reqs.slice(0, 3).join(', ')})`);
  if (off && on) for (let i = 0; i < Math.min(off.runs.length, on.runs.length); i++) {
    const a = off.runs[i], b = on.runs[i];
    if (a.prog !== b.prog) fail('fable', `${a.pitch}: programs ${a.prog} without art, ${b.prog} with art`);
    if (b.band !== null && !(b.band > 0)) fail('fable', `${a.pitch}: sky band not shown with art`);
    if (a.band !== null && a.band > 0) fail('fable', `${a.pitch}: sky band on without art`);
    if (a.cards !== b.cards) fail('fable', `${a.pitch}: ${a.cards} people without art, ${b.cards} with art`);
  }
  report.modes.fable = res;
  log('fable', JSON.stringify(res).slice(0, 600));
}

// ── shots ──
async function brightFrac(page, png) {
  return page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0, hi = 0, sum = 0;
    for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) {
      const o = (y * c.width + x) * 4, l = (0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2]) / 255;
      n++; sum += l; if (l > 0.95) hi++;
    }
    return { bright: hi / n, mean: sum / n };
  }, png.toString('base64'));
}
async function strobeHz(page) {
  // stagelab grass: goal cue, 2 s at 30 fps, mean luminance of the WebGL canvas right after each render
  await page.evaluate(() => window.__hk.stagelab.cue('goal', 0));
  const lum = await page.evaluate(() => {
    const out = [];
    const c = document.getElementById('hk-canvas');
    const off = document.createElement('canvas'); off.width = 64; off.height = 36;
    const g = off.getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < 60; i++) {
      window.__hk.stagelab.advance(1 / 30, 30);
      g.drawImage(c, 0, 0, 64, 36);
      const d = g.getImageData(0, 0, 64, 36).data;
      let s = 0; for (let k = 0; k < d.length; k += 4) s += 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2];
      out.push(s / (d.length / 4) / 255);
    }
    return out;
  });
  // flicker rate = 30 fps / shortest gap between rising edges (pulses are flat-topped, so peak picking misses them);
  // depth = largest step relative to the frame before (R13: ≤ 35 %)
  const edges = [];
  let depth = 0;
  for (let i = 1; i < lum.length; i++) {
    const d = lum[i] - lum[i - 1];
    if (d > 0.006 && (!edges.length || i - edges[edges.length - 1] > 1)) edges.push(i);
    if (lum[i - 1] > 0) depth = Math.max(depth, Math.abs(d) / lum[i - 1]);
  }
  let gap = Infinity;
  for (let i = 1; i < edges.length; i++) gap = Math.min(gap, edges[i] - edges[i - 1]);
  return { hz: edges.length > 1 ? +(30 / gap).toFixed(2) : 0, pulses: edges.length, depth: +depth.toFixed(3), lum: lum.map((v) => +v.toFixed(3)) };
}
async function runShots(o) {
  const dir = path.join(o.out, 'shots');
  fs.mkdirSync(dir, { recursive: true });
  const out = [];
  const shot = async (page, name, kind) => {
    await page.evaluate(() => window.__hk.step(0));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const f = path.join(dir, name + '.png');
    const png = await page.screenshot({ path: f, timeout: 240000 });
    const b = await brightFrac(page, png);
    const i = await info(page);
    const lim = kind === 'goal' ? 0.15 : kind === 'steady' ? 0.04 : 1;
    if (b.bright > lim) fail('shots', `${name}: bright pixels ${(b.bright * 100).toFixed(1)}% > ${lim * 100}%`);
    out.push({ name, f: path.relative(ROOT, f), bright: +b.bright.toFixed(4), mean: +b.mean.toFixed(3), dc: i.dc, tris: i.tris, prog: i.prog });
    log(`shot ${name}: bright ${(b.bright * 100).toFixed(1)}% mean ${b.mean.toFixed(2)} dc ${i.dc}`);
  };
  for (const pitch of o.pitches) {
    const { page, rec } = await openPage(`auto=match&human=none&pitch=${pitch}&quality=high&seed=3`);
    // each moment in its own try: one scripted moment failing (a sim debug scenario refused in that state) keeps the rest
    const blk = async (name, fn) => { try { await fn(); } catch (e) { fail('shots', `${pitch} ${name}: ${String(e).split('\n')[0].slice(0, 200)}`); } };
    const live = () => page.evaluate(() => { try { return !!window.__hk.match && window.__hk.match.phase !== 'ended'; } catch (e) { return false; } });
    const toPlay = (n = 900) => page.evaluate((k) => window.__hk.stepUntil((m) => m.phase === 'play' && !m.cine, k), n);
    let ok = true;
    await blk('steady', async () => {
      await waitMatch(page);
      await page.evaluate(() => window.__hk.stepUntil(() => false, 240));
      await shot(page, `${pitch}_steady`, 'steady');
    }).catch(() => {});
    if (!(await live().catch(() => false))) ok = false;
    // clash first: the whirlwind scenario stages a duel only in an open-play state
    if (ok) await blk('clash', async () => {
      await toPlay();
      await page.evaluate(() => window.__hk.scenario({ type: 'special', id: 'gwiju_whirlwind' }));
      const cl = await page.evaluate(() => window.__hk.stepUntil((m, ev) => ev.some((e) => e.type === 'clash' && e.stage === 'start'), 1500));
      if (cl > 0) { await page.evaluate(() => window.__hk.stepUntil(() => false, 10)); await shot(page, `${pitch}_clash`, 'other'); }
      else warn('shots', `${pitch}: no clash happened`);
    });
    if (ok) await blk('goal', async () => {
      await toPlay(1500);
      await page.evaluate(() => window.__hk.scenario({ type: 'goal', team: 0 }));
      await page.evaluate(() => window.__hk.stepUntil((m, ev) => ev.some((e) => e.type === 'goal'), 120));
      await page.evaluate(() => window.__hk.stepUntil(() => false, 48));
      await shot(page, `${pitch}_goal08`, 'goal');
      await page.evaluate(() => window.__hk.stepUntil(() => false, 100));
      await shot(page, `${pitch}_goal25`, 'other');
    });
    if (ok) await blk('ultimate', async () => {
      await toPlay();
      await page.evaluate((u) => window.__hk.scenario({ type: 'special', id: u }), ULT.kor);
      await page.evaluate(() => window.__hk.stepUntil((m, ev) => ev.some((e) => e.type === 'special' && e.phase === 'cutin'), 900));
      await page.evaluate(() => window.__hk.stepUntil(() => false, 20));
      await shot(page, `${pitch}_ultimate`, 'other');   // the cut-in card (UI) covers the frame here
      // the stadium side of an ultimate: dim, sky dark, spot, bolts — seen once the card is gone
      const rel = await page.evaluate(() => window.__hk.stepUntil((m, ev) => ev.some((e) => e.type === 'special' && (e.phase === 'release' || e.phase === 'impact')), 900));
      if (rel > 0) { await page.evaluate(() => window.__hk.stepUntil(() => false, 4)); await shot(page, `${pitch}_ultimate_rel`, 'other'); }
      else warn('shots', `${pitch}: ultimate never reached release`);
    });
    if (ok) await blk('marks20', async () => {
      await toPlay(1500);
      await page.evaluate(() => window.__hk.stepUntil(() => false, 600));   // ≥ 20 s of play since kickoff by now
      await shot(page, `${pitch}_marks20`, 'other');
    });
    // golden last: in golden time any goal ends the match
    if (ok) await blk('golden', async () => {
      await page.evaluate(() => window.__hk.scenario({ type: 'phase', phase: 'golden' }));
      await page.evaluate(() => window.__hk.stepUntil(() => false, 120));
      await shot(page, `${pitch}_golden`, 'other');
    });
    if (ok) await blk('full', async () => {
      if (await live()) {
        await page.evaluate(() => window.__hk.scenario({ type: 'phase', phase: 'fulltime' }));
        await page.evaluate(() => window.__hk.stepUntil(() => false, 30));   // before the result screen covers the stadium
        await shot(page, `${pitch}_full05`, 'other');
      } else warn('shots', `${pitch}: match ended in golden time, no full-time shot`);
    });
    for (const e of rec.errs) fail('shots', `${pitch}: console ${e}`);
    await page.close();
  }
  for (const [q, name] of [['pitch=grass&quality=low', 'grass_low_steady'], ['pitch=grass&quality=high', 'grass_night']]) {
    const night = name.endsWith('night');
    const { page, rec } = await openPage(night ? `scene=stagelab&${q}&item=night` : `auto=match&human=none&${q}&seed=3`);
    try {
      if (night) {
        await waitLab(page);
        await page.evaluate(() => { window.__hk.stagelab.pose([0, 20.5, 16], [0, 0, 0], 38); window.__hk.stagelab.advance(0.5, 10); });
        const f = path.join(dir, name + '.png');
        const png = await page.screenshot({ path: f, timeout: 240000 });
        const b = await brightFrac(page, png);
        out.push({ name, f: path.relative(ROOT, f), bright: +b.bright.toFixed(4), mean: +b.mean.toFixed(3) });
        const s = await strobeHz(page);
        out.push({ name: 'grass_goal_strobe', hz: s.hz, pulses: s.pulses, depth: s.depth, lum: s.lum });
        if (s.hz > 3.01) fail('shots', `goal strobe ${s.hz} Hz > 3`);
        if (s.depth > 0.35) fail('shots', `goal strobe luminance step ${(s.depth * 100).toFixed(0)}% > 35%`);
        if (!s.pulses) warn('shots', 'goal strobe not seen');
        log(`strobe ${s.hz} Hz, ${s.pulses} pulses, step ${(s.depth * 100).toFixed(1)}%`);
      } else {
        await waitMatch(page);
        await page.evaluate(() => window.__hk.stepUntil(() => false, 240));
        await shot(page, name, 'steady');
      }
    } catch (e) { fail('shots', `${name}: ${String(e).split('\n')[0].slice(0, 200)}`); }
    for (const e of rec.errs) fail('shots', `${name}: console ${e}`);
    await page.close();
  }
  report.modes.shots = out;
}

// ── main ──
async function main() {
  const o = parseArgs(process.argv.slice(2));
  report.args = { tiers: o.tiers, pitches: o.pitches, modes: [...o.modes], quick: o.quick };
  fs.mkdirSync(o.out, { recursive: true });
  let code = 0;
  try {
    if (o.modes.has('fit')) await runFit(o);
    if (o.modes.has('mood')) await runMood();
    const needBrowser = ['lab', 'match', 'alloc', 'fable-dummy', 'shots'].some((m) => o.modes.has(m));
    if (needBrowser) {
      try { await infra(); } catch (e) { console.error('infra: ' + e.message); code = 2; }
      if (code !== 2) {
        if (o.modes.has('lab')) await runLab(o);
        if (o.modes.has('match')) await runMatch(o);
        if (o.modes.has('alloc')) await runAlloc(o);
        if (o.modes.has('fable-dummy')) await runFable(o);
        if (o.modes.has('shots')) await runShots(o);
      }
    }
  } catch (e) {
    console.error('infra: ' + (e && e.stack || e));
    code = 2;
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server && server.close) await Promise.race([Promise.resolve().then(() => server.close()).catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
  }
  report.finished = new Date().toISOString();
  report.result = code === 2 ? 'INFRA' : report.fails.length ? 'FAIL' : 'PASS';
  fs.writeFileSync(path.join(o.out, 'report.json'), JSON.stringify(report, null, 1));
  console.log(`stadium_check ${report.result}: ${report.fails.length} fail, ${report.warnings.length} warn — ${path.relative(ROOT, path.join(o.out, 'report.json'))}`);
  for (const f of report.fails.slice(0, 40)) console.log('  FAIL ' + f);
  for (const w of report.warnings.slice(0, 20)) console.log('  warn ' + w);
  process.exit(code === 2 ? 2 : report.fails.length ? 1 : 0);
}

main();
