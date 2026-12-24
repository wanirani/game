// env kit - props of the THINGS lane (2026-11-19, docs/v2/ENV_KIT.md 25). Same shape as props3.js: PROPS[name](G, x, y, z, o), code-built
// (the paid image-to-3D route was refused that day: /tmp/claude-0/v2/things/gen_requests.json holds the pictures that were wanted).
//   stairstump - what is left of a stone stair that fell: a landing the hero can stand on, the fallen treads flat in the earth before it
//   things with a footprint that a person who lives there put down: ladder, logpile, barrow, trough, anvil, bench, grindstone, shrine, fingerpost,
//   and for ground nobody reaches: hayrick, scarecrow.  o.old = the same thing a hundred years on (fallen, rotten, half in weeds).
import { hash } from './geo.js';
import { PROPS } from './props.js';
import { BAKED_ARGS, BAKED_EXTRA } from './props2.js';
import { tuft } from './life.js';
import { WEAR } from './wear.js';
import { TRIM } from './mats.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const shadow = (G, x, y, z, rx, rz = rx * 0.62, a = 0.5) => fx(G).shadows.push({ x, y, z, rx, rz, a });
const IRON = [0.46, 0.46, 0.52], RUST = [0.74, 0.43, 0.3], OAK = [0.92, 0.8, 0.7], GREY = [0.66, 0.64, 0.66], ROT = [0.5, 0.45, 0.42], MOSS = [0.52, 0.66, 0.5], HAY = [1.12, 0.98, 0.62], HAYOLD = [0.62, 0.58, 0.46];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** STONE (12-23): the blocks painted in k_block, as [u0, u1, v0, v1] in tile units (u may pass 1: the tile repeats). A stone whose faces are cut out of ONE of them shows no joint across it. */
const PAINTED = [[0.625, 1.59, 0.018, 0.232], [0.284, 0.872, 0.264, 0.484], [0.9, 1.254, 0.264, 0.484], [0.564, 1.534, 0.516, 0.736], [0.2, 0.75, 0.768, 0.984], [0.78, 1.17, 0.768, 0.984]];
/** the corners (lower left, lower right, upper right, upper left) of a w x h face cut out of one painted block at the scale of `stone` (a tile = 256) */
export function cut(w, h, seed) {
  const a = w / 256, b = Math.min(0.21, h / 256), fit = PAINTED.filter((q) => q[1] - q[0] >= a), q = fit[Math.floor(hash(seed, 17) * fit.length)] ?? PAINTED[0], u = q[0] + (q[1] - q[0] - a) * hash(seed, 5), v = q[2] + (q[3] - q[2] - b) * hash(5, seed);
  return [[u, v + b], [u + a, v + b], [u + a, v], [u, v]];
}
/** one dressed stone: a box whose faces each come out of one painted block */
function oneStone(G, x0, y0, z0, x1, y1, z1, seed, o) {
  G.quad('stone', [x0, y1, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], [0, 1, 0], { ...o, uv: cut(x1 - x0, z1 - z0, seed) });
  G.quad('stone', [x0, y0, z0], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, -1], { ...o, uv: cut(x1 - x0, y1 - y0, seed + 1) });
  G.quad('stone', [x0, y0, z1], [0, 0, z0 - z1], [0, y1 - y0, 0], [-1, 0, 0], { ...o, uv: cut(z1 - z0, y1 - y0, seed + 2) });
  G.quad('stone', [x1, y0, z0], [0, 0, z1 - z0], [0, y1 - y0, 0], [1, 0, 0], { ...o, uv: cut(z1 - z0, y1 - y0, seed + 3) });
}
/** a slab lying on the ground: centre (cx, cz), half sizes (hw, hd), turned by a, its far end (+u) sunk by `sink`; th thick; o.one = a seed: every face out of one painted block (material `stone`) */
function slab(G, mat, cx, y, cz, hw, hd, a, th, sink, o) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, v, yy) => [cx + c * u - s * v, yy, cz + s * u + c * v];
  const yl = y + th, yr = y + Math.max(0.6, th - sink), A = P(-hw, -hd, yl), B = P(hw, -hd, yr), C = P(hw, hd, yr), D = P(-hw, hd, yl);
  const top = o.one === undefined ? null : { uv: cut(hw * 2, hd * 2, o.one) }, rim = o.one === undefined ? null : { uv: cut(hw * 2, th, o.one + 1) };
  G.quad4(mat, A, B, C, D, [0, 1, 0], { ...o, ...top, keep: true });
  G.quad4(mat, P(-hw, -hd, y), P(hw, -hd, y), B, A, [s, 0, -c], { ...o, ...rim, k: (o.k ?? 1) * 0.62, keep: true });
  G.quad4(mat, P(hw * (c < 0 ? 1 : -1), -hd, y), P(hw * (c < 0 ? 1 : -1), hd, y), c < 0 ? C : D, c < 0 ? B : A, [c < 0 ? c : -c, 0, c < 0 ? s : -s], { ...o, k: (o.k ?? 1) * 0.74, keep: true });
}
/** tufts of weeds: n blades fanning from the ground round (x, z) within r - what grows through a thing nobody moved for a hundred years */
function weeds(G, x, y, z, r, n, seed, hgt = 16) {
  if (G.round) { for (let i = 0; i < Math.ceil(n * 0.7); i++) { const a = hash(i, seed) * 6.283, d = r * (0.25 + 0.75 * hash(seed, i * 3 + 1)); tuft(G, x + Math.cos(a) * d, y, z + Math.sin(a) * d * 0.6, hgt * (0.7 + 0.6 * hash(i * 7, seed + 2)), 4, Math.round(x + seed * 7 + i * 13), true, 1.2); } return; }   // GROUND: the same grass as beside the walls
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed) * 6.283, d = r * (0.25 + 0.75 * hash(seed, i * 3 + 1)), bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d * 0.6, hh = hgt * (0.6 + 0.7 * hash(i * 7, seed + 2)), lean = (hash(i, seed + 5) - 0.5) * 9;
    G.tri('white', [bx - 2.2, y, bz], [bx + 2.2, y, bz], [bx + lean, y + hh, bz - 1], [0, 0, -1], { tint: [0.3 + 0.1 * hash(i, 3), 0.42 + 0.12 * hash(3, i), 0.26], vary: 0, keep: true });
  }
}

Object.assign(PROPS, {
  /**
   * The head of a stone stair whose flight has fallen (graveyard: below the ossuary terrace). { w, d, h }; x, z = the middle of the block's footprint, its back (+z)
   * against the terrace. The area gives it a solid box of exactly that size WITH `walk`: a body that leaves the terrace here steps onto the landing and goes off its
   * broken end onto open ground (docs/v2/ENV_KIT.md 25 - drop-in). ONE level: PLAY's rules know boxes, not slopes, and a second, lower tread would be a way up
   * (jump apex 112 + step 18 = 130: h must stay over that). The fallen treads lie flat (at most 5 high, drawn only, no box: nothing to come down into).
   */
  stairstump(G, x, y, z, o = {}) {
    const w = o.w ?? 120, d = o.d ?? 44, h = o.h ?? 134, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, sd = Math.round(x * 1.3 + z), cap = 9, old = !!o.old;
    G.box('ashlar', x0, y, z0 + 4, x1, y + h - cap, z1, { faces: 'LR', cell: 44, vary: 0.3 });                                   // the flanks, dressed like the stair bay behind
    G.quad('fieldstone', [x0, y, z0 + 6], [w, 0, 0], [0, h - cap, 0], [0, 0, -1], { k: 0.5, vary: 0.2 });                         // the core behind the torn courses: rubble in lime (dark)
    const rows = 5, rh = (h - cap) / rows;                                                                                        // the broken end: courses torn off at different depths
    for (let r = 0; r < rows; r++) {
      let u = x0, i = 0;
      while (u < x1 - 2) {
        const bw = Math.min(x1 - u, 24 + 30 * hash(r * 7 + i, sd)), gone = hash(i * 5 + r * 3, sd + 3) < 0.2 && r > 0, zz = z0 + (gone ? 5 : 3.6 * hash(i + r * 11, sd + 9));
        if (!gone) oneStone(G, u + 0.7, y + r * rh, zz, Math.min(x1, u + bw) - 0.7, y + (r + 1) * rh - 1.2, z0 + 7, r * 31 + i * 7 + sd, { vary: 0.34, k: 0.84 + 0.3 * hash(r, i + sd), tint: old ? [0.76, 0.82, 0.86] : undefined });
        u += bw; i++;
      }
    }
    for (const [a, b, q] of [[x0 - 2, x0 + w * 0.58, 1], [x0 + w * 0.58, x1 + 2, 2]]) oneStone(G, a + (q - 1) * 0.5, y + h - cap, z0 - 1.5 + (q - 1), b - (2 - q) * 0.5, y + h, z1, sd + q * 9, { vary: 0.22, k: 1.12 });   // the landing: the stair's top step, still whole (two slabs)
    oneStone(G, x0 + w * 0.5, y + h - cap - 11, z0 - 1, x1 - 6, y + h - cap, z0 + 6, sd + 40, { vary: 0.3, k: 0.92 });   // half of the next tread hangs under it
    // the fallen flight: treads lying where they slid, each lower and further out, the last ones broken
    const T = [[-6, 30, 0.07, 52, 0], [12, 62, -0.16, 50, 1.5], [-18, 96, 0.3, 30, 2], [30, 104, -0.5, 20, 3], [-34, 132, 0.62, 22, 2.5], [22, 142, 0.1, 16, 3.4]];
    for (const [ox, oz, a, hw, sink] of T) slab(G, 'stone', x + ox, y, z0 - oz, hw, 8.5, a, 4.6, sink, { one: sd + ox * 3 + oz, vary: 0.3, k: 0.96 + 0.2 * hash(ox, oz), tint: old ? [0.8, 0.88, 0.88] : [0.98, 0.97, 1.02] });
    if (old) { weeds(G, x - 40, y, z0 - 70, 34, 7, sd + 1, 13); weeds(G, x + 44, y, z0 - 118, 30, 6, sd + 2, 12); weeds(G, x + 54, y, z0 - 22, 14, 4, sd + 4, 15); }
    shadow(G, x, y, z0 - 6, w * 0.6, 24, 0.5);
  },
});

// VERIFY3 (12-23): the hunters' table before the little tavern in 1697 - "three bowls of soup on the table, and one empty chair" is said there, and there was no table. x, z = the middle of the
// table (76 x 32, 45 high; the area gives it a solid box of that size); behind it a bench, at its near side the empty chair (drawn only, turned a little from the table).
Object.assign(PROPS, {
  huntertable(G, x, y, z) {
    const W = { tint: [1.02, 0.84, 0.7], vary: 0.14 }, D = { tint: [0.86, 0.7, 0.58], vary: 0.1 }, box = (x0, y0, z0, x1, y1, z1, o) => G.box('wood', x + x0, y + y0, z + z0, x + x1, y + y1, z + z1, { faces: 'FLRT', ...o });
    for (let i = 0; i < 4; i++) box(-38 + (i % 2), 41.6, -16 + i * 8, 38 - (i * 5) % 3, 45, -8.6 + i * 8, W);                               // the top: four boards
    for (const s of [-1, 1]) { box(s * 33 - 2.4, 3, -12, s * 33 + 2.4, 41.6, -7.6, D); box(s * 33 - 2.4, 3, 7.6, s * 33 + 2.4, 41.6, 12, D); box(s * 33 - 3.4, 0, -14.5, s * 33 + 3.4, 3.6, 14.5, D); box(s * 33 - 2.9, 37.6, -14, s * 33 + 2.9, 41.6, 14, D); }   // (12-24: wider apart, somebody's knees are between them)
    box(-32, 9, -1.8, 32, 13, 1.8, D);                                                                                                  // the stretcher
    box(-36, 22, 19, 36, 25.4, 28, D); for (const s of [-1, 1]) box(s * 28 - 2, 0, 20, s * 28 + 2, 22, 27, D);                              // the bench at the wall
    // three bowls of soup, spoons, a loaf that was cut, a candle in its dish
    for (const [bx, bz] of [[-25, 4], [-3, 7], [19, 6]]) { const cx = x + bx, cz = z + bz, h = y + 45; G.lathe('white', cx, cz, [[2.6, h], [3.2, h + 0.9], [5, h + 2.4], [6.2, h + 4.7], [6.3, h + 5.3], [5.5, h + 5.2]], 14, { tint: [0.56, 0.37, 0.26], vary: 0, cap: 'white', capTint: [0.5, 0.25, 0.1] }); }
    G.lathe('white', x + 12, z - 7, [[4.4, y + 45], [5.8, y + 46], [6.2, y + 47.4], [5.8, y + 48.9], [4.6, y + 50.2], [2.6, y + 51.1], [0, y + 51.4]], 16, { sq: 0.72, tint: [0.62, 0.38, 0.2], vary: 0 });
    G.lathe('metal', x - 11, z - 3, [[4.4, y + 45], [4.8, y + 46.2], [1.8, y + 46.4]], 12, { tint: [0.8, 0.66, 0.44], vary: 0 }); G.lathe('white', x - 11, z - 3, [[1.7, y + 46.2], [1.6, y + 54]], 8, { tint: [0.9, 0.82, 0.62], vary: 0, cap: true });
    G.lathe('white', x - 11, z - 3, [[0.3, y + 54.4], [1.05, y + 55.8], [0.75, y + 57.6], [0, y + 60]], 8, { tint: [1, 0.76, 0.36], emis: 1.5, fog: 0.4, vary: 0 });   // its small flame, and the light it gives
    fx(G).glows.push({ x: x - 11, y: y + 58, z: z - 9, r: 30, c: [1, 0.72, 0.36], flicker: true });
    // the empty chair: its back to the street
    const cx = 20, cz = -31, q = 0.2, c = Math.cos(q), s = Math.sin(q), P = (u, v, h) => [x + cx + c * u - s * v, y + h, z + cz + s * u + c * v], F = (a, b, e, f, n, o) => G.quad4('wood', a, b, e, f, n, { ...D, keep: true, ...o });
    F(P(-9, -9, 26), P(9, -9, 26), P(9, 9, 26), P(-9, 9, 26), [0, 1, 0], { k: 1.1 }); F(P(-9, -9, 23.6), P(9, -9, 23.6), P(9, -9, 26), P(-9, -9, 26), [s, 0, -c]); F(P(9, -9, 23.6), P(9, 9, 23.6), P(9, 9, 26), P(9, -9, 26), [c, 0, s]); F(P(-9, 9, 23.6), P(-9, -9, 23.6), P(-9, -9, 26), P(-9, 9, 26), [-c, 0, -s]);
    for (const [u, v, h] of [[-8, -8, 58], [8, -8, 58], [-8, 8, 24], [8, 8, 24]]) { const e = 1.3; F(P(u - e, v - e, 0), P(u + e, v - e, 0), P(u + e, v - e, h), P(u - e, v - e, h), [s, 0, -c]); F(P(u + e, v - e, 0), P(u + e, v + e, 0), P(u + e, v + e, h), P(u + e, v - e, h), [c, 0, s]); F(P(u - e, v + e, 0), P(u - e, v - e, 0), P(u - e, v - e, h), P(u - e, v + e, h), [-c, 0, -s]); F(P(u + e, v + e, 0), P(u - e, v + e, 0), P(u - e, v + e, h), P(u + e, v + e, h), [-s, 0, c]); }
    for (const [h0, h1] of [[34, 38], [43, 47], [52, 57]]) { F(P(-8, -8.6, h0), P(8, -8.6, h0), P(8, -8.6, h1), P(-8, -8.6, h1), [s, 0, -c], { k: 1.06 }); F(P(8, -7, h0), P(-8, -7, h0), P(-8, -7, h1), P(8, -7, h1), [-s, 0, c], { k: 0.8 }); }
    shadow(G, x, y, z, 46, 22, 0.55); shadow(G, x + cx, y, z + cz, 13, 11, 0.4);
  },
});

// ───────── things with a footprint (generated models in the prop pack: ENV_KIT 25.2) ─────────
// The same model stands in both nights. A part with `old: true` is the thing a hundred years on: darker and greener, leaning or lying (`tip`, `tipX`, `sink` of
// bakedProp - the part may give its own), weeds grown through it. In 1697 it is the part itself (upright, in use); the area sets a lantern beside it.
const OLD = {   // name: [tint, tip, tipX, sink, weeds round it (radius, blades)]
  anvil: [[1.06, 0.9, 0.84], 0, 0, 0, [30, 4]], grindstone: [[0.92, 0.9, 0.84], 0.07, 0, 2, [40, 8]], trough: [[0.66, 0.74, 0.64], 0.05, 0, 3, [56, 9]], bench: [[0.62, 0.64, 0.6], 0.2, 0, 2, [44, 7]],
  woodpile: [[0.56, 0.58, 0.56], 0.07, 0, 20, [46, 9]], wheelbarrow: [[0.62, 0.64, 0.58], 0, 1.18, 2, [44, 8]], fingerpost: [[0.7, 0.74, 0.72], 0.2, 0, 4, [26, 5]], shrine: [[0.74, 0.84, 0.76], -0.07, 0, 5, [30, 6]],
  hayrick: [[0.5, 0.5, 0.46], 0.1, 0, 46, [50, 7]], scarecrow: [[0.6, 0.62, 0.62], -0.36, 0, 6, [22, 4]],
};
const NEW_K = { anvil: 1.3, grindstone: 1.2 };   // dark iron and wet stone against a house front at night: lifted so that they read
for (const [name, [tint, tip, tipX, sink, wd]] of Object.entries(OLD)) {
  BAKED_ARGS[name] = (o) => (o.old ? { ...o, tint: o.tint ?? tint, tip: o.tip ?? tip, tipX: o.tipX ?? tipX, sink: o.sink ?? sink, k: o.k ?? 0.92 } : { ...o, k: o.k ?? NEW_K[name] ?? 1 });
  BAKED_EXTRA[name] = (G, x, y, z, o) => { if (o.old && o.weeds !== false) weeds(G, x, y, z - 4, wd[0], wd[1], Math.round(x * 1.7 + z), 15); };
}

// IRONFIRE (12-23): the brazier people talk beside. The camera of a talk stands three times nearer than the play camera, and the generated model (240 triangles) was a bowl of a few flat
// planes on splinters. A stage with wear builds this one instead, inside the same measures (bowl's rim 90 of 112 high, 34 wide; three legs on a 44 circle): a beaten bowl with a rolled
// rim and rivets, legs that swing out and end in a foot, a ring that ties them. The coals and the living fire above are the same (props2.js coalHeap, the area's fire anchor).
const MB = { vary: 0.1, keep: true }, FORGED = [0.98, 0.86, 0.83];
/** a turned iron body: prof = [[radius, height, tone, warmth], ...] from the foot up. The metal's picture runs round it without a seam, the shade from ring to ring (a lathe of a trim material lays the whole picture on every facet) */
function turned(G, cx, y0, cz, s, prof, n, o = {}) {
  const R = TRIM.metal, len = [0]; for (let k = 1; k < prof.length; k++) len.push(len[k - 1] + Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1])); const L = len[len.length - 1];
  const slope = (k) => { const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; };
  const U = (i) => { const t = (i / n * 4) % 2, q = t < 1 ? t : 2 - t; return R[0] + (0.03 + 0.94 * q) * (R[2] - R[0]); }, V = (k) => R[3] - (0.03 + 0.94 * len[k] / L) * (R[3] - R[1]);
  const at = (i, k) => { const a = i / n * 6.2832; return [cx + Math.cos(a) * prof[k][0] * s, y0 + prof[k][1] * s, cz + Math.sin(a) * prof[k][0] * s]; }, nor = (i, k) => { const a = i / n * 6.2832, [c, d] = slope(k); return [Math.cos(a) * c, d, Math.sin(a) * c]; };
  const tone = (k) => { const t = prof[k][2] ?? 1, w = prof[k][3] ?? 0; return [t * (1 + 0.5 * w), t * (1 - 0.08 * w), t * (1 - 0.4 * w)]; };
  for (let i = 0; i < n; i++) for (let k = 0; k + 1 < prof.length; k++) { const ns = [nor(i + 1, k), nor(i, k), nor(i, k + 1), nor(i + 1, k + 1)], m = [ns[0][0] + ns[2][0], ns[0][1] + ns[2][1], ns[0][2] + ns[2][2]];
    G.quad4('metal', at(i + 1, k), at(i, k), at(i, k + 1), at(i + 1, k + 1), m, { ...MB, tint: FORGED, ...o, ns, uv: [[U(i + 1), V(k)], [U(i), V(k)], [U(i), V(k + 1)], [U(i + 1), V(k + 1)]], mul: [tone(k), tone(k), tone(k + 1), tone(k + 1)] }); }
}
export function ironfire(G, x, y, z, s, seed = 1) {
  const q = { ...MB, tint: FORGED, k: 0.8 }, P = (r, a, h) => [x + Math.cos(a) * r * s, y + h * s, z + Math.sin(a) * r * s];
  // the bowl with its rolled rim, the inside down to the coals (red from them), rivets under the rim
  turned(G, x, y, z, s, [[3, 63, 0.42], [14, 65.5, 0.5], [24, 72, 0.68], [31, 81.5, 0.9, 0.1], [33.2, 88.8, 0.72, 0.2], [36.2, 90.2, 1.2, 0.3], [36.4, 93, 1.4, 0.45], [32, 93.8, 1.15, 0.9]], 24);
  const n = 18; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, m = (a + b) / 2; G.quad4('metal', P(32, a, 93.4), P(32, b, 93.4), P(30, b, 88), P(30, a, 88), [-Math.cos(m), 0.3, -Math.sin(m)], { vary: 0.1, keep: true, tint: [1, 0.45, 0.19], emis: 0.5, fog: 0.5 }); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832 + 0.2, r = 34.6, e = 1.7, d = e / 33, A = P(33.1, a - d, 86.6 - e), B = P(33.1, a + d, 86.6 - e), C = P(33.6, a + d, 86.6 + e), D = P(33.6, a - d, 86.6 + e), T = P(r, a, 86.8), N = [Math.cos(a), 0.2, Math.sin(a)], h = { ...q, k: 1.15 }; G.tri('metal', B, A, T, N, h); G.tri('metal', C, B, T, N, h); G.tri('metal', D, C, T, N, { ...h, k: 1.75 }); G.tri('metal', A, D, T, N, h); }
  // three legs: out of the bowl, in at the waist, out to the foot; each ends in a flat pad; a ring ties them
  for (let i = 0; i < 3; i++) {
    const a = -1.5708 + i * 2.0944 + 0.26, L = [[31, 84, 2.3], [16, 46, 2.6], [16.5, 26, 2.5], [24, 9, 2.3], [28.5, 1.6, 2.5]];
    for (let j = 0; j + 1 < L.length; j++) G.tube('metal', P(L[j][0], a, L[j][1]), P(L[j + 1][0], a, L[j + 1][1]), L[j][2] * s, L[j + 1][2] * s, 5, { ...q, k: 0.95 - 0.1 * j, uo: 0.3 * j + 0.2 * i, vo: 0.37 * i });
    const f = P(29.5, a, 0); G.lathe('metal', f[0], f[2], [[4.6 * s, y + 0.3], [4.4 * s, y + 2 * s], [0, y + 2.6 * s]], 8, { ...q, k: 0.75 });
  }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832, b = (i + 1) / 9 * 6.2832; G.tube('metal', P(16.4, a, 34), P(16.4, b, 34), 1.7 * s, 1.7 * s, 4, { ...q, k: 0.85 }); }
  for (let i = 0; i < 8; i++) { const a = i * 2.4 + seed, r = 5 + 17 * hash(i, seed), w = (1.2 + 1.8 * hash(seed, i)) * s, c = P(r, a, 0); G.poly('white', [[c[0] - w, y + 0.5, c[2]], [c[0], y + 0.5, c[2] - w * 0.6], [c[0] + w, y + 0.5, c[2]], [c[0], y + 0.5, c[2] + w * 0.6]], [0, 1, 0], { tint: [0.13, 0.11, 0.11], vary: 0.3, keep: true }); }   // ash that fell through
}
const BRZ_ARGS = BAKED_ARGS.brazier, BRZ_EXTRA = BAKED_EXTRA.brazier;
BAKED_ARGS.brazier = (o, d) => { const a = BRZ_ARGS ? BRZ_ARGS(o, d) : o; return WEAR.age ? { ...a, drop: () => true } : a; };   // (the generated body is left out where the new one stands)
BAKED_EXTRA.brazier = (G, x, y, z, o, s) => {
  if (WEAR.age) { ironfire(G, x, y, z, s, Math.round(x)); const g = G.fx?.glows; if (g?.length && Math.abs(g[g.length - 1].x - x) < 20 * s) g[g.length - 1].z = z - 38 * s; }   // the halo stands before the bowl, not through its middle (it was cut off on the bowl with a hard line)
  BRZ_EXTRA?.(G, x, y, z, o, s);
};
