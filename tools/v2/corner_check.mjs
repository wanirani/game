// CORNERS (node, no browser): does an enemy that has seen him ever stand still behind a corner? The hero stands at a place and does nothing (he cannot fall); one enemy of a group is put at every free place round him
// from which the straight way is shut by a wall, and has 12 seconds to strike once. Printed: tries, how many never struck, the worst places. A group's door stays shut until the last of them has come, so one that never comes is a lock.
//   node tools/v2/corner_check.mjs [--areas convent_past,graveyard_now] [--step 60] [--secs 12] [--kinds plague_corpse,skeleton_soldier] [--max 5] [--allow 0] [--spot area:x,z:ex,ez:kind]   exit 1 = more than `allow` never struck
import { loadPropsNode } from './world_node.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const src = process.env.BN_SRC || '../../src/v2', DT = 1 / 60;
loadPropsNode();
const { AREAS } = await import(src + '/world/index.js'), { compileEnv } = await import(src + '/env/build.js'), { Sim, KINDS: KINDS_ } = await import(src + '/play/index.js');
let seed = 1; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const cache = new Map();
async function area(id) { if (cache.has(id)) return cache.get(id); const A = await AREAS[id]({}), W0 = compileEnv(A.stage); const r = { A, W0 }; cache.set(id, r); return r; }
const near = (W0, x, z, R) => ({ boxes: W0.boxes.filter((q) => q.x1 > x - R && q.x0 < x + R && q.z1 > z - R && q.z0 < z + R).map((q) => ({ ...q })), sections: W0.sections, sprites: [], hookPoints: [], breakables: [] });
/** the ground at (x, z), or NaN; blocked = a solid box within r at hip height */
function ground(W, x, z) { let g = NaN; for (const b of W.boxes) if (b.walk && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 < 260 && !(b.y1 <= g)) g = b.y1; return g; }
function free(W, x, z, g, r = 18) { for (const b of W.boxes) if (b.solid && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && b.y1 > g + 20 && b.y0 < g + 90) return false; return true; }
/** every place one can walk to from (hx, hz) on foot: a flood of its own over squares of 10 px, 1000 px to each side (not play/nav.js: that is what is being asked about) */
function reach(W0, hx, hz) {
  const S = 10, M = 201, x0 = hx - 100 * S, z0 = hz - 100 * S, W = near(W0, hx, hz, 1020), g = new Float32Array(M * M).fill(NaN), seen = new Uint8Array(M * M), top = ground(W, hx, hz) + 90;
  for (const b of W.boxes) if (b.walk && b.y1 < top) for (let j = Math.max(0, Math.ceil((b.z0 - z0) / S)); j <= Math.min(M - 1, Math.floor((b.z1 - z0) / S)); j++) for (let i = Math.max(0, Math.ceil((b.x0 - x0) / S)); i <= Math.min(M - 1, Math.floor((b.x1 - x0) / S)); i++) { const k = j * M + i; if (!(b.y1 <= g[k])) g[k] = b.y1; }
  for (const b of W.boxes) if (b.solid) for (let j = Math.max(0, Math.ceil((b.z0 - 15 - z0) / S)); j <= Math.min(M - 1, Math.floor((b.z1 + 15 - z0) / S)); j++) for (let i = Math.max(0, Math.ceil((b.x0 - 15 - x0) / S)); i <= Math.min(M - 1, Math.floor((b.x1 + 15 - x0) / S)); i++) { const k = j * M + i; if (b.y1 > g[k] + 18 && b.y0 < g[k] + 80) g[k] = NaN; }
  const Q = [100 * M + 100]; seen[Q[0]] = 1; for (let n = 0; n < Q.length; n++) { const k = Q[n], i = k % M; for (const [d, ok] of [[-1, i > 0], [1, i < M - 1], [-M, k >= M], [M, k < M * M - M]]) if (ok && !seen[k + d] && Math.abs(g[k + d] - g[k]) <= 18) { seen[k + d] = 1; Q.push(k + d); } }
  return (x, z) => { const i = Math.round((x - x0) / S), j = Math.round((z - z0) / S); for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (seen[(j + b) * M + i + a]) return true; return false; };
}
/** one try: -> seconds until the first blow that could reach him (or -1), and where the enemy stood at the end */
export function tryOne(W0, hx, hz, ex, ez, kind, secs, log) {
  const W = near(W0, (hx + ex) / 2, (hz + ez) / 2, 900), gy = ground(W, hx, hz), ey = ground(W, ex, ez); W.start = { x: hx, y: gy, z: hz }; W.spawns = [{ kind, x: ex, y: ey, z: ez, active: true }];
  let hit = -1, t = 0; const sim = new Sim(W, { event(n) { if ((n === 'heroHurt' || n === 'guard') && hit < 0) hit = t; } }), h = sim.hero, e = sim.enemies[0]; h.hpMax = h.hp = 1e6;
  for (let i = 0; i < secs * 60 && hit < 0; i++) { t = i * DT; h.x = hx; h.z = hz; h.y = gy; h.vx = h.vz = 0; h.hp = 1e6; h.ifr = 0; h.reso = 0; sim.update(DT, {}); if (log && i % 30 === 0) console.log(`  ${t.toFixed(1)}s  ${e.kind} ${e.x.toFixed(0)},${e.z.toFixed(0)} dist ${Math.hypot(e.x - hx, e.z - hz).toFixed(0)} ${e.state}${e.atk ? ':' + e.atk.id + ':' + e.phase : ''} detour ${(e.detourT ?? 0).toFixed(2)} cd ${e.cd.toFixed(1)} line ${sim.clearLine(e.x, e.z, hx, hz, e.gy + 56) ? 'open' : 'shut'}`); }
  return { hit, x: e.x, z: e.z };
}
if (args.spot) { const [id, h, q, kind] = String(args.spot).split(':'), [hx, hz] = h.split(',').map(Number), [ex, ez] = q.split(',').map(Number), { W0 } = await area(id); const r = tryOne(W0, hx, hz, ex, ez, kind, +(args.secs ?? 12), true); console.log(r.hit < 0 ? `NEVER struck; stands at ${r.x.toFixed(0)}, ${r.z.toFixed(0)}` : `struck after ${r.hit.toFixed(1)} s`); process.exit(0); }
const WHERE = { eshville_now: ['skeleton_soldier'], eshville_past: ['plague_corpse'], graveyard_now: ['skeleton_soldier', 'gravekeeper_armor'], graveyard_past: ['plague_corpse'], ossuary_now: ['skeleton_soldier'], rosehill_now: ['skeleton_soldier'], rosehill_past: ['plague_corpse'], convent_now: ['skeleton_soldier', 'mirror_maid', 'gravekeeper_armor'], convent_past: ['plague_corpse'] };
const LIST = args.areas ? String(args.areas).split(',') : Object.keys(WHERE), STEP = +(args.step ?? 90), SECS = +(args.secs ?? 12), KINDS = args.kinds ? String(args.kinds).split(',') : null; let bad = 0, all = 0, out = 0;
for (const id of LIST) {
  const { A, W0 } = await area(id), sp = A.stage.spawns; if (!sp.length) continue;
  for (const kind of KINDS ?? WHERE[id] ?? ['skeleton_soldier']) {
    const worst = []; let n = 0, never = 0, sum = 0; const seen = new Set();
    // places of the hero: a grid round every group of this kind's fights (each square once)
    const mine = sp.filter((q) => (q.kind ?? '').length); for (const s of mine) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const hx = Math.round((s.x + a * STEP) / STEP) * STEP, hz = Math.round((s.z + b * STEP) / STEP) * STEP, k = hx + ',' + hz; if (seen.has(k)) continue; seen.add(k);
      const W = near(W0, hx, hz, 420), g = ground(W, hx, hz); if (!(g === g) || !free(W, hx, hz, g, 20)) continue;
      const S = new Sim({ ...W, start: { x: hx, y: g, z: hz }, spawns: [] }, {}); let tried = 0, way = null;
      for (let i = 0; i < 16 && tried < 2; i++) { const an = i * 0.3927 + (hx * 7 + hz) % 3, R = i % 2 ? 90 : 150, ex = hx + Math.cos(an) * R, ez = hz + Math.sin(an) * R, eg = ground(W, ex, ez); if (!(eg === eg) || Math.abs(eg - g) > 20 || !free(W, ex, ez, eg, Math.max(20, KINDS_[kind].r + 2)) || S.clearLine(ex, ez, hx, hz, g + 56)) continue; way ??= reach(W0, hx, hz); if (!way(ex, ez)) { out++; continue; } tried++; n++;
        const r = tryOne(W0, hx, hz, ex, ez, kind, SECS); if (r.hit < 0) { never++; worst.push([hx, hz, Math.round(ex), Math.round(ez), Math.round(r.x), Math.round(r.z)]); } else sum += r.hit; } }
    all += n; bad += never; console.log(`${id.padEnd(15)} ${kind.padEnd(18)} tries ${String(n).padStart(4)} · never struck ${String(never).padStart(4)} · mean ${(sum / Math.max(1, n - never)).toFixed(1)} s`); for (const q of worst.slice(0, +(args.max ?? 4))) console.log(`     hero ${q[0]},${q[1]} · enemy from ${q[2]},${q[3]} stands at ${q[4]},${q[5]}`);
  }
}
console.log(`${all} tries, ${bad} never struck (${out} places left out: no way there on foot)`); process.exit(bad > +(args.allow ?? 0) ? 1 : 0);
