// HOPFIX (2026-11-29) - HOP CHECK: no body is left standing inside a solid after a hop or a drop.  docs/v2/PLAY_API.md 14 · docs/v2/ENV_KIT.md 25.1 / 25.8
//
// The rule under test (src/v2/play/collide.js carryS, sim.js _carry): A BODY NEVER RESTS INSIDE A SOLID - a body that came down inside a solid lower than its feet
// were is carried out towards the nearest place where it fits, a few pixels a tick. This file asks the real Sim in the real areas (node, no browser):
//   THINGS  every solid without a top to stand on whose top is lower than a jump (131 = 113 + the step 18) over the reachable ground round it, in every area and
//           every state whose collision differs: stage props old and new, the kit's own low boxes, breakables (whole).
//   HOPS    from each free side of each thing (a start 50 px before the face, on reachable ground): 60 hops = 5 places along the face x 6 run-ups (0..22 ticks)
//           x jump held long / short; the stick stays on the thing for 50 ticks after the press, then the body is left alone for 90 ticks.
//   DROPS   from every raised edge (a drop of more than a step, a place the hero can stand) within 175 px of a thing: walked off (3 ways x 3 lengths), knocked off
//           (2 strengths x 3 ways), rolled off, walked off and steered back, and JUMPED off (3 ways x 2 run-ups x long / short) - the drop-in tool's own flights
//           fly the rules too since this round (tools/v2/world_dropin.mjs).
//   Counted per body: AT REST INSIDE (its square deeper than 0.1 px in a solid it overlaps in height - any solid, a floor's side too), WEDGED (it rests free but
//           can neither walk to a cell of the lane's reach grid nor hop out: a trap), PUT AT A FREE PLACE (the rule's fallback moved it in one tick: event unstuck), IN A NOOK (it rests free behind a thing where the reach grid
//           knows no ground, and hops out again - printed, not a failure: a jump over a jar lands there under any rules),
//           the LARGEST CARRY in one tick (sim.carryMax, px) and the LONGEST TIME INSIDE (ticks in a row with its square in a solid).
//
//   node tools/v2/hop_check.mjs [--areas a,b] [--quick] [--v] [--json out.json]      exit 1 unless "at rest inside" and "wedged" are 0 in every area
//        --quick = the short mode of the release chain (world_verify_node check 6): 12 hops a side, edges 40 px apart, fewer ways off        (slice0, the test strip, is printed only)
//   HOP_ROOT=<tree> node tools/v2/hop_check.mjs ...      the same questions asked of another tree (an older one in a scratch folder: the "before" numbers)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const STEP_UP = 18, STEP_DOWN = 20, HR = 14, HH = 92, EPS = 0.1, DT = 1 / 60, JUMP_TOP = 131, EDGE_NEAR = 175;
const inSolid = (B, x, z, y, r = HR - EPS) => { for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.solid && b.y1 > y + STEP_UP && b.y0 < y + HH && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) return b; } return null; };
const nameOf = (b, area) => { const P = b.part; if (b.brk !== undefined && b.brk !== null && typeof b.brk === 'number') { const q = (area.breakables ?? [])[b.brk]; return q ? `breakable ${q.kind} (${q.x}, ${q.z})` : 'breakable'; } if (!P) return `box x ${Math.round(b.x0)}..${Math.round(b.x1)} z ${Math.round(b.z0)}..${Math.round(b.z1)}`; return `${P.t}${P.mesh ? ' ' + P.mesh : ''}${P.kind ? ':' + P.kind : ''} (${Math.round(P.x ?? (b.x0 + b.x1) / 2)}, ${Math.round(P.z ?? (b.z0 + b.z1) / 2)})`; };

/**
 * One area in one state. mods = { Sim, reachGrid, groundAt, moveXZ } (the rules' own). opt = { quick, seen: Set (things already tried in another state of this area) }
 * -> { things, hops, drops, edges, inside, wedged, put, carryMax, longest, fails: [{ what, how, n, eg }] }
 */
export function hopCheck(area, W0, mods, opt = {}) {
  const { Sim, reachGrid, groundAt, moveXZ } = mods, quick = !!opt.quick, seen = opt.seen ?? new Set();
  const W = { ...W0, boxes: W0.boxes.map((b) => ({ ...b })), spawns: [], hookPoints: [], breakables: area.breakables ?? [] };
  new Sim(W, {});   // (the rules size the breakables' boxes: W.boxes now holds every solid of the area)
  const B = W.boxes, hooks = area.stage.hookPoints ?? [], bells = (area.interact ?? []).filter((it) => it.kind === 'bell' && it.event === 'bell.ring');
  const seeds = [...Object.values(area.spawns).map((p) => [p.x, p.z]), ...hooks.filter((h) => h.to).map((h) => h.to), ...bells.map((b) => [b.x, b.z])];
  const G = reachGrid(W, 0, 0, 14, { noStart: true, seeds, hooks });
  const R = { things: 0, hops: 0, drops: 0, edges: 0, inside: 0, wedged: 0, put: 0, nook: 0, nookCarried: 0, carryMax: 0, longest: 0, fails: [], puts: [] }, FM = new Map(), PM = new Map();
  const fail = (what, how, eg) => { const k = what + '|' + how; let f = FM.get(k); if (!f) { FM.set(k, f = { what, how, n: 0, eg }); R.fails.push(f); } f.n++; };
  /** can a body resting at (x, z, y) walk to a cell of the reach grid? Pushes of 10 px in eight directions with the rules' own moveXZ (it slides along faces as the
   *  hero does, so a gap only just as wide as he is counts as a way), places 4 px apart, 900 at most */
  const canLeave = (x, z, y) => {
    const q = [[x, z]], S = new Set([Math.round(x / 4) + ',' + Math.round(z / 4)]);
    for (let h = 0; h < q.length && h < 900; h++) {
      const [cx, cz] = q[h]; if (G.reachable(cx, cz)) return true;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const e = { x: cx, z: cz, y, r: HR, h: HH }; moveXZ(W, e, dx * 10, dz * 10); if (Math.abs(e.x - cx) + Math.abs(e.z - cz) < 2) continue;
        const g = groundAt(W, e.x, e.z, y + STEP_UP); if (!(g >= y - STEP_DOWN)) continue;
        const k = Math.round(e.x / 4) + ',' + Math.round(e.z / 4); if (S.has(k)) continue; S.add(k); q.push([e.x, e.z]);
      }
    }
    return false;
  };
  const place = (x, z, y) => { const sim = new Sim(W, {}), h = sim.hero; h.x = x; h.z = z; h.y = y; h.vx = h.vz = h.vy = 0; h.onGround = true; h.ifr = 0; h.hp = h.hpMax = 1e6; h.safe.x = x; h.safe.z = z; h.safe.y = y; sim._put = 0; sim.hooks.unstuck = () => { sim._put++; }; for (let t = 0; t < 3; t++) sim.update(DT); return sim; };
  /** run the script f(t) for n ticks, watching the body; -> the longest run of ticks inside a solid */
  const watch = (sim, n, f, st) => { const h = sim.hero; for (let t = 0; t < n; t++) { sim.update(DT, f ? f(t) : undefined); if (inSolid(B, h.x, h.z, h.y)) { st.run++; if (st.run > st.longest) st.longest = st.run; } else st.run = 0; } };
  const judge = (sim, st, what, how, from) => {
    const h = sim.hero, b = inSolid(B, h.x, h.z, h.y);
    if ((sim.carryMax ?? 0) > R.carryMax) R.carryMax = sim.carryMax; if (st.longest > R.longest) R.longest = st.longest; R.put += sim._put;
    const eg = `${how} from (${from.map((v) => Math.round(v))}) -> rest (${h.x.toFixed(1)}, ${h.z.toFixed(1)}, y ${h.y.toFixed(1)})`;
    if (sim._put) { const k = what + '|put'; let f = PM.get(k); if (!f) { PM.set(k, f = { what, how: 'PUT at a free place (the fallback)', n: 0, eg }); R.puts.push(f); } f.n++; }
    if (b || !h.onGround) { R.inside++; fail(what, b ? `at rest INSIDE ${nameOf(b, area)}` : 'not on the ground', eg); }
    else if (!canLeave(h.x, h.z, h.y)) {   // a nook the reach grid does not know: can he hop out of it (eight ways)? Then it is a nook, not a trap
      let out = false;
      for (const [dx, dz] of [[0, -1], [1, 0], [-1, 0], [0, 1], [0.7, -0.7], [-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]) {
        const s2 = place(h.x, h.z, h.y), h2 = s2.hero; s2.update(DT, { mx: dx, mz: dz, jump: true, jumpHeld: true }); for (let t = 0; t < 45; t++) s2.update(DT, { mx: dx, mz: dz, jumpHeld: true }); for (let t = 0; t < 60; t++) s2.update(DT);
        if (h2.onGround && !inSolid(B, h2.x, h2.z, h2.y) && canLeave(h2.x, h2.z, h2.y)) { out = true; break; }
      }
      if (out) { R.nook++; if (sim.carryN > 0) R.nookCarried++; const k = what + '|nook'; let f = PM.get(k); if (!f) { PM.set(k, f = { what, how: `rests in a nook behind it (hops out)`, n: 0, eg }); R.puts.push(f); } f.n++; }
      else { R.wedged++; fail(what, 'WEDGED (rests free, cannot walk to the reach, cannot hop out)', eg); }
    }
  };
  // ---- things: solids without a top to stand on, lower than a jump over the reachable ground beside them
  const things = [];
  for (const b of B) {
    if (!b.solid || b.walk) continue;
    let gmin = Infinity;
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
      const x = b.x0 - 20 + (b.x1 - b.x0 + 40) * i / 12, z = b.z0 - 20 + (b.z1 - b.z0 + 40) * j / 12; if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) continue;
      if (!G.reachable(x, z)) continue; const g = groundAt(W, x, z, b.y1); if (Number.isFinite(g) && g < gmin) gmin = g;
    }
    if (!Number.isFinite(gmin) || !(b.y1 > gmin + STEP_UP) || !(b.y1 - gmin < JUMP_TOP)) continue;
    const near = B.filter((q) => q !== b && q.solid && q.x1 > b.x0 - 220 && q.x0 < b.x1 + 220 && q.z1 > b.z0 - 220 && q.z0 < b.z1 + 220).map((q) => [q.x0, q.x1, q.z0, q.z1, q.y0, q.y1, +q.walk].join(',')).sort().join('|');
    const key = [b.x0, b.x1, b.z0, b.z1, b.y0, b.y1].join(',') + '#' + near; if (seen.has(key)) continue; seen.add(key);
    things.push({ b, g: gmin, what: nameOf(b, area) });
  }
  R.things = things.length;
  // ---- hops
  const ALONG = quick ? [0, -0.4, 0.4] : [0, -0.2, 0.2, -0.4, 0.4], PRE = quick ? [0, 10] : [0, 4, 8, 12, 16, 22], HOLD = [60, 12];
  for (const T of things) {
    const b = T.b, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, wx = b.x1 - b.x0, wz = b.z1 - b.z0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (const u of ALONG) {
        let sx = 0, sz = 0, ok = false;
        for (const out of [50, 34]) {
          sx = dx ? (dx > 0 ? b.x0 - out : b.x1 + out) : cx + u * wx; sz = dz ? (dz > 0 ? b.z0 - out : b.z1 + out) : cz + u * wz;
          const g = groundAt(W, sx, sz, T.g + STEP_UP); if (!Number.isFinite(g) || Math.abs(g - T.g) > STEP_DOWN || inSolid(B, sx, sz, g) || !canLeave(sx, sz, g)) continue;
          ok = true; break;
        }
        if (!ok) continue;
        const y0 = groundAt(W, sx, sz, T.g + STEP_UP);
        for (const pre of PRE) for (const hold of HOLD) {
          const sim = place(sx, sz, y0), st = { run: 0, longest: 0 };
          watch(sim, pre, () => ({ mx: dx, mz: dz }), st);
          sim.update(DT, { mx: dx, mz: dz, jump: true, jumpHeld: true });
          watch(sim, 50, (t) => ({ mx: dx, mz: dz, jumpHeld: t < hold }), st); watch(sim, 90, null, st);
          R.hops++; judge(sim, st, T.what, `hop dir (${dx},${dz}) run ${pre} ticks jump held ${hold}`, [sx, sz, y0]);
        }
      }
    }
  }
  // ---- drops: every raised edge the hero can stand at, within EDGE_NEAR of a thing
  const STEP = quick ? 40 : 20, pts = [];
  for (const f of B) {
    if (!f.walk) continue; const y = f.y1;
    for (const [sx, sz, tx, tz, nx, nz, len] of [[f.x0, f.z0, 1, 0, 0, -1, f.x1 - f.x0], [f.x0, f.z1, 1, 0, 0, 1, f.x1 - f.x0], [f.x0, f.z0, 0, 1, -1, 0, f.z1 - f.z0], [f.x1, f.z0, 0, 1, 1, 0, f.z1 - f.z0]]) for (let s = Math.min(10, len / 2); s <= len - Math.min(10, len / 2) + 0.01; s += STEP) {
      const ex = sx + tx * s, ez = sz + tz * s, px = ex - nx * 4, pz = ez - nz * 4;
      if (Math.abs(groundAt(W, px, pz, y + STEP_UP) - y) > 0.5) continue;
      const go = groundAt(W, ex + nx * 18, ez + nz * 18, y + STEP_UP); if (!Number.isFinite(go) || go >= y - STEP_DOWN) continue;
      if (inSolid(B, px, pz, y) || (!G.reachable(px, pz) && !G.reachable(px - nx * 12, pz - nz * 12))) continue;
      if (!things.some((T) => px > T.b.x0 - EDGE_NEAR && px < T.b.x1 + EDGE_NEAR && pz > T.b.z0 - EDGE_NEAR && pz < T.b.z1 + EDGE_NEAR && T.g < y - STEP_DOWN)) continue;
      const k = [Math.round(px), Math.round(pz), y, nx, nz].join(','); if (seen.has('e' + k)) continue; seen.add('e' + k);
      pts.push([px, pz, y, nx, nz]);
    }
  }
  R.edges = pts.length;
  for (const p of pts) {
    const [px, pz, y, nx, nz] = p, what = `edge (${Math.round(px)}, ${Math.round(pz)}, y ${y})`;
    const go = (how, f) => { const sim = place(px, pz, y), st = { run: 0, longest: 0 }; f(sim, st); watch(sim, 200, null, st); R.drops++; judge(sim, st, what, how, p); };
    const WAYS = quick ? [[nx, nz]] : [[nx, nz], [nx + nz * 0.7, nz + nx * 0.7], [nx - nz * 0.7, nz - nx * 0.7]];
    for (const [ax, az] of WAYS) for (const hold of quick ? [8, 22] : [8, 22, 70]) go(`walk off ${hold} ticks dir (${ax.toFixed(1)},${az.toFixed(1)})`, (sim, st) => watch(sim, hold, () => ({ mx: ax, mz: az }), st));
    for (const kb of quick ? [380] : [240, 380]) for (const da of quick ? [0] : [-0.6, 0, 0.6]) go(`knock ${kb} dir ${da}`, (sim) => { const a0 = Math.atan2(nz, nx) + da; sim.hurtHero(1, Math.cos(a0), Math.sin(a0), { atk: { knock: kb, str: kb >= 300 ? 'H' : 'M' } }); });
    for (const [ax, az] of quick ? [[nx, nz]] : WAYS) go(`roll dir (${ax.toFixed(1)},${az.toFixed(1)})`, (sim, st) => { sim.update(DT, { mx: ax, mz: az, dash: true }); watch(sim, 30, () => ({ mx: ax, mz: az }), st); });
    go('walk off and steer back', (sim, st) => { watch(sim, 10, () => ({ mx: nx, mz: nz }), st); watch(sim, 40, () => ({ mx: -nx, mz: -nz }), st); });
    for (const [ax, az] of WAYS) for (const pre of [0, 8]) for (const hold of quick ? [60] : [60, 12]) go(`jump off dir (${ax.toFixed(1)},${az.toFixed(1)}) run ${pre} ticks held ${hold}`, (sim, st) => { watch(sim, pre, () => ({ mx: -ax, mz: -az }), st); watch(sim, pre, () => ({ mx: ax, mz: az }), st); sim.update(DT, { mx: ax, mz: az, jump: true, jumpHeld: true }); watch(sim, 50, (t) => ({ mx: ax, mz: az, jumpHeld: t < hold }), st); });
  }
  return R;
}

if (process.argv[1] && process.argv[1].endsWith('hop_check.mjs')) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
  const ROOT = process.env.HOP_ROOT ? path.resolve(process.env.HOP_ROOT) : path.resolve(new URL('../..', import.meta.url).pathname), imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
  const baked = await imp('src/v2/env/baked.js'); if (!baked.propPack()) baked.setPropPack(fs.readFileSync(path.join(ROOT, 'assets/v2/props/props.bin')));
  const { AREAS, areaStates, stateName } = await imp('src/v2/world/index.js'), { reachGrid } = await imp('src/v2/world/reach.js'), { compileEnv } = await imp('src/v2/env/build.js'), { Sim } = await imp('src/v2/play/sim.js'), { groundAt, moveXZ } = await imp('src/v2/play/collide.js');
  const LIST = String(args.areas || Object.keys(AREAS).join(',')).split(','), out = {}, t0 = Date.now(); let bad = 0;
  console.log(`hop check${args.quick ? ' (quick)' : ''} on ${ROOT}`);
  for (const id of LIST) {
    const seen = new Set(), geos = new Set(), A = { states: 0, things: 0, hops: 0, drops: 0, edges: 0, inside: 0, wedged: 0, put: 0, nook: 0, nookCarried: 0, carryMax: 0, longest: 0, fails: [], puts: [] };
    for (const flags of areaStates(id)) {
      const a = await AREAS[id](flags), W = compileEnv(a.stage);
      const geo = W.boxes.map((b) => [b.x0, b.x1, b.z0, b.z1, b.y0, b.y1, +b.solid, +b.walk].join(',')).join('|') + '#' + JSON.stringify(a.breakables ?? []); if (geos.has(geo)) continue; geos.add(geo);
      const r = hopCheck(a, W, { Sim, reachGrid, groundAt, moveXZ }, { quick: !!args.quick, seen }); A.states++;
      for (const k of ['things', 'hops', 'drops', 'edges', 'inside', 'wedged', 'put', 'nook', 'nookCarried']) A[k] += r[k];
      A.carryMax = Math.max(A.carryMax, r.carryMax); A.longest = Math.max(A.longest, r.longest); for (const f of r.fails) A.fails.push({ ...f, state: stateName(flags) }); for (const f of r.puts) A.puts.push({ ...f, state: stateName(flags) });
    }
    out[id] = A; if (id !== 'slice0') bad += A.inside + A.wedged;
    console.log(`[${id}] states ${A.states} · things tried ${A.things} · hops ${A.hops} · edges ${A.edges}, drops ${A.drops} · at rest inside: ${A.inside} · wedged: ${A.wedged} · put at a free place: ${A.put} · in a nook he hops out of: ${A.nook} (the rule had carried him in ${A.nookCarried} of them) · largest carry in one tick: ${A.carryMax.toFixed(1)} px · longest time inside: ${A.longest} ticks${id === 'slice0' ? '   (test strip: printed only)' : ''}`);
    const byWhat = new Map(); for (const f of A.fails) { const e = byWhat.get(f.what + ' - ' + f.how) ?? { n: 0, eg: f.eg, st: f.state }; e.n += f.n; byWhat.set(f.what + ' - ' + f.how, e); }
    const rows = [...byWhat].sort((p, q) => q[1].n - p[1].n); for (const [k, e] of rows.slice(0, args.v ? 1e9 : 12)) console.log(`   ${k}: ${e.n} time(s), e.g. @${e.st} ${e.eg}`); if (rows.length > 12 && !args.v) console.log(`   ... ${rows.length - 12} more kinds (--v)`);
    for (const f of A.puts.sort((p, q) => q.n - p.n).slice(0, args.v ? 1e9 : 3)) console.log(`   (put) ${f.what}: ${f.n} time(s), e.g. @${f.state} ${f.eg}`);
  }
  if (args.json) fs.writeFileSync(String(args.json), JSON.stringify(out, null, 1));
  console.log(`${bad ? `\nFAIL: ${bad} rest(s) inside a solid or wedged` : '\nALL OK (no body at rest inside a solid, none wedged)'}   [${((Date.now() - t0) / 1000).toFixed(0)} s]`);
  process.exit(bad ? 1 : 0);
}
