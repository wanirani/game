// env kit - pieces of PIECE 2, second half (2026-12-23, lane CONVENT-A; docs/v2/ENV_KIT.md 27.10): the rose convent from the inside. Same shape as props7.js: PROPS[name](G, x, y, z, o).
// A piece that changes reads o.phase (0 = the row's `from`, 1 = its `to`, anything between = on the way). o.old = a hundred years on (default: the night of the stage).
import { hash, sm, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { WEAR } from './wear.js';
import { cane, rose, tileSlope } from './props7.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const shadow = (G, x, y, z, rx, rz = rx * 0.6, a = 0.5) => fx(G).shadows.push({ x, y, z, rx, rz, a });
const UP = [0, 1, 0], FWD = [0, 0, -1], WEST = [-1, 0, 0], EAST = [1, 0, 0], SX = [1, 0, 0], SY = [0, 1, 0], SZ = [0, 0, 1];
const IRON = [0.42, 0.43, 0.5], RUST = [0.62, 0.36, 0.26], OAK = [0.86, 0.72, 0.6], GREY = [0.5, 0.5, 0.56], LINEN = [0.86, 0.8, 0.68], ASH = [0.42, 0.45, 0.52];
const lerp = (a, b, t) => a + (b - a) * t, night = (o) => o.old ?? WEAR.age === 'now';
/**
 * MEND 2: a roof a hundred years on, the one of the rose wall (props7 tileSlope): what is missing is missing by whole tiles, broken laths and rafters lie over the dark in the holes, tiles have slipped, a few hang over the eaves.
 * eave, ridge = [y, z]; holes = [[x, f (0 eave .. 1 ridge), rx, rf]] (world x)
 */
function brokenRoof(G, x0, x1, eave, ridge, holes, sd) {
  const l = Math.hypot(ridge[0] - eave[0], ridge[1] - eave[1]), u = [(ridge[0] - eave[0]) / l, (ridge[1] - eave[1]) / l], N = [0, u[1], -u[0]], at = (x, v, d) => [x, eave[0] + u[0] * v + N[1] * d, eave[1] + u[1] * v + N[2] * d], H = [];
  // the holes come out ragged: each is three overlapping ones
  for (const [i, h] of holes.entries()) for (let k = 0; k < 3; k++) H.push([h[0] + h[2] * (k - 1) * 0.55, h[1] + (hash(i, k + sd) - 0.5) * h[3] * 0.9, h[2] * (0.42 + 0.3 * hash(k, i)), h[3] * (0.5 + 0.5 * hash(i + 3, k))]);
  tileSlope(G, x0, x1, eave, (x) => [ridge[0] - 5 * vnoise(x / 120 + sd, 4), ridge[1]], { old: true, holes: H, miss: 0.035, slip: 0.16, seed: sd, k: 1.42 });
  for (const [i, h] of holes.entries()) for (let k = 0; k < 3; k++) {   // round every hole tiles have come loose: they lie crooked on their neighbours, one hangs into the dark
    const a = k * 1.57 + hash(i, k) * 1.2, px = h[0] + Math.cos(a) * h[2] * 0.86, pv = Math.max(10, Math.min(l - 12, (h[1] + Math.sin(a) * h[3] * 0.8) * l)), t = (hash(k + sd, i) - 0.5) * 1.9, cs = Math.cos(t), sn = Math.sin(t), P = (e, v, d) => at(px + e * cs - v * sn, pv + e * sn + v * cs, d); if (px < x0 + 10 || px > x1 - 10) continue;
    G.quad4('claytile', P(-7, -14, 2.5), P(7, -14, 4.5), P(6, 14, 3), P(-6, 14, 2), N, { uv: [[0.03, 0.16], [0.07, 0.16], [0.07, 0.01], [0.03, 0.01]], vary: 0.2, k: 0.38 + 0.2 * hash(i, k + 7), keep: true }); G.quad4('timber', P(-7, -15.5, 1.5), P(7, -15.5, 1.5), P(7, -14, 4.5), P(-7, -14, 2.5), FWD, { tint: [0.24, 0.16, 0.14], vary: 0, keep: true });
  }
  for (let c = Math.ceil((x0 + 14) / 78); c * 78 < x1 - 10; c++) G.box('timber', c * 78 - 4, eave[0] - 9, eave[1] - 5, c * 78 + 4, eave[0] - 2, eave[1] + 18, { faces: 'FLR', tint: [0.5, 0.46, 0.48], vary: 0.2 });   // the rafters' ends under the eaves
}
/** a horizontal turn: (u along, y, v across) round (cx, cz) */
const turn = (cx, cz, a) => { const c = Math.cos(a), s = Math.sin(a); return (u, y, v) => [cx + c * u - s * v, y, cz + s * u + c * v]; };
/** a slab in a turned frame: P(u, y, v), the two broad faces and the edges */
function slab(G, P, u0, u1, y0, y1, v0, v1, mat, t) {
  const o = P(0, 0, 0), a = P(0, 0, -1), n = [a[0] - o[0], 0, a[2] - o[2]], b = P(1, 0, 0), e = [b[0] - o[0], 0, b[2] - o[2]], bk = [-n[0], 0, -n[2]], k = t.k ?? 1;
  G.quad4(mat, P(u0, y0, v0), P(u1, y0, v0), P(u1, y1, v0), P(u0, y1, v0), n, { ...t, keep: true }); G.quad4(mat, P(u0, y0, v1), P(u1, y0, v1), P(u1, y1, v1), P(u0, y1, v1), bk, { ...t, keep: true, k: k * 0.75 });
  G.quad4(mat, P(u1, y0, v0), P(u1, y0, v1), P(u1, y1, v1), P(u1, y1, v0), e, { ...t, keep: true, k: k * 0.85 }); G.quad4(mat, P(u0, y0, v0), P(u0, y0, v1), P(u0, y1, v1), P(u0, y1, v0), [-e[0], 0, -e[2]], { ...t, keep: true, k: k * 0.85 });
  G.quad4(mat, P(u0, y1, v0), P(u1, y1, v0), P(u1, y1, v1), P(u0, y1, v1), UP, { ...t, keep: true, k: k * 1.15 });
}
/**
 * one iron leaf of a shutter: hinge at P(0), lw wide, h high. bar = the cross bar lies over it (it runs to the leaf's free edge, so that two leaves carry one bar). q: s = 1 | -1 (which of its two sides
 * looks into the room when it is shut: that one carries the straps; the leaf on the right is the left one in a glass) · sp (the rise of the arch its top follows, 0 = straight; its half width is the opening's, 3 in from the hinge)
 * MEND 3: both leaves had their straps on the same side of the iron, so the right one of every shut window was a blank board, square over an arch. That night the iron is new and dark, tonight it is rust.
 */
function ironLeaf(G, P0, y, lw, h, old, bar, q = {}) {
  const s = q.s ?? 1, sp = q.sp ?? 0, P = (u, yy, v) => P0(u, yy, v * s), O = P(0, 0, 0), dir = (a, b, k) => { const e = P(a, 0, b); return [(e[0] - O[0]) * k, 0, (e[2] - O[2]) * k]; }, F = dir(0, -1, 1), K = dir(0, 1, 1), U = dir(1, 0, 1), B = dir(-1, 0, 1);
  const mat = old ? 'metal' : 'white', I = { tint: old ? [0.6, 0.4, 0.33] : [0.235, 0.24, 0.27], vary: old ? 0.3 : 0.16, keep: true, ua: SX, va: SY }, S = { tint: old ? [0.74, 0.44, 0.31] : [0.34, 0.35, 0.39], vary: 0.12, keep: true, ua: SX, va: SY }, uv = { ua: undefined, va: undefined };
  const hw = lw - 3, foot = h - sp, top = (u) => y + foot + (sp ? sp * Math.sqrt(Math.max(0, 1 - ((hw - Math.max(0, u - 3)) / hw) ** 2)) : 0), N = sp ? [0, 0.12, 0.3, 0.6, 1] : [0, 0.5, 1];
  const quad = (u0, u1, y0, y1, v, t, n = F, m = mat) => G.quad4(m, P(u0, y0, v), P(u1, y0, v), P(u1, y1, v), P(u0, y1, v), n, t);
  for (let i = 0; i + 1 < N.length; i++) {
    const a = Math.max(0.6, lw * N[i]), b = lw * N[i + 1] - (N[i + 1] === 1 ? 0.5 : 0), ya = top(a), yb = top(b), e = 1.06 - 0.2 * N[i], f = 1.06 - 0.2 * N[i + 1], g = 0.8;
    G.quad4(mat, P(a, y, -1.6), P(b, y, -1.6), P(b, yb, -1.6), P(a, ya, -1.6), F, { ...I, mul: [[e * g, e * g, e * g], [f * g, f * g, f * g], [f, f, f], [e, e, e]] });
    G.quad4(mat, P(a, y, 1.6), P(b, y, 1.6), P(b, yb, 1.6), P(a, ya, 1.6), K, { ...I, k: q.back ? 1.05 : 0.74 }); G.quad4(mat, P(a, ya, -1.6), P(b, yb, -1.6), P(b, yb, 1.6), P(a, ya, 1.6), UP, { ...I, ...uv, k: 1.5 });
  }
  if (s > 0 && q.sp !== undefined) { quad(lw - 1.9, lw + 1.6, y + 1, top(lw) - 0.6, -2.3, { ...I, k: 1.12 }); quad(lw + 1.6, lw + 2.4, y + 1, top(lw) - 1.4, -2.2, { ...I, k: 0.4 }); }   // the joint between the two leaves
  G.quad4(mat, P(lw - 0.5, y, -1.6), P(lw - 0.5, y, 1.6), P(lw - 0.5, top(lw), 1.6), P(lw - 0.5, top(lw), -1.6), U, { ...I, ...uv, k: 0.8 }); G.quad4(mat, P(0.6, y, -1.6), P(0.6, y, 1.6), P(0.6, top(0), 1.6), P(0.6, top(0), -1.6), B, { ...I, ...uv, k: 0.7 });
  for (const u of [0.34, 0.67]) { quad(lw * u, lw * u + 0.8, y + 3, top(lw * u) - 3, -1.8, { ...I, k: 0.46 }); quad(lw * u + 0.8, lw * u + 1.7, y + 3, top(lw * u) - 3, -1.8, { ...I, k: 1.5 }); }   // it is riveted from three plates: a dark seam, its lit lip
  if (q.back) for (let i = 1, n = lw > 80 ? 5 : 3; i < n; i++) { const u = lw * i / n, t = top(u) - 2.5; quad(u, u + 1.1, y + 2, t, 1.9, { ...I, k: 0.34 }, K); quad(u + 1.1, u + 2.3, y + 2, t, 1.9, { ...I, k: 1.7 }, K); }   // a door is seen from behind too: its plates, bars and nails
  for (const f of [0.1, 0.52, 0.93]) {                                                                                                          // three straps from the hinge, each ends in a point; their round nails; on the back a plain bar
    const c = y + foot * f, w = 3.6, e = lw * 0.8, V = -3.4; quad(0, e, c - w, c + w, V, { ...S, k: 0.96 }); G.tri(mat, P(e, c - w * 1.5, V), P(e, c + w * 1.5, V), P(lw * 0.95, c, V), F, { ...S, k: 1.05 });
    G.quad4(mat, P(0, c + w, V), P(e, c + w, V), P(e, c + w, -1.6), P(0, c + w, -1.6), UP, { ...S, ...uv, k: 1.7 }); quad(0, e, c - w - 1.5, c - w, -1.9, { ...I, k: 0.36 });   // its lit upper edge, its shadow
    for (const u of [0.16, 0.42, 0.68]) { const a = lw * u, r = 1.5, D = (du, dy) => P(a + du, c + dy, V - 0.5); G.quad4(mat, D(-r, 0), D(0, -r), D(r, 0), D(0, r), F, { ...S, k: 1.75 }); }
    if (q.back) { const V2 = 3.6, b = lw > 80 ? 4.6 : 3.4; quad(2, lw * 0.96, c - b, c + b, V2, { ...S, k: 1.5 }, K); G.quad4(mat, P(2, c + b, V2), P(lw * 0.96, c + b, V2), P(lw * 0.96, c + b, 1.6), P(2, c + b, 1.6), UP, { ...S, ...uv, k: 2.4 }); quad(2, lw * 0.96, c - b - 2, c - b, 1.9, { ...I, k: 0.3 }, K); for (let i = 0, n = lw > 80 ? 7 : 4; i < n; i++) { const a = lw * (0.08 + 0.84 * i / (n - 1)); G.quad4(mat, P(a - 1.7, c, V2 + 0.5), P(a, c - 1.7, V2 + 0.5), P(a + 1.7, c, V2 + 0.5), P(a, c + 1.7, V2 + 0.5), K, { ...S, k: 2.3 }); } } else quad(0, lw * 0.9, c - 2.6, c + 2.6, 2.2, { ...S, k: 0.7 }, K); G.tube(mat, P(0.4, c - w - 2.4, -2.6), P(0.4, c + w + 2.4, -2.6), 2.3, 2.3, 5, { ...S, ...uv, k: 0.9 });      // the knuckle of the hinge
  }
  if (bar) { const c = y + foot * 0.31, u0 = lw * 0.16, u1 = lw + 0.6, V = -7.4, w = 3.4; quad(u0, u1, c - w, c + w, V, { ...S, k: 1.2 }); G.quad4(mat, P(u0, c + w, V), P(u1, c + w, V), P(u1, c + w, -3), P(u0, c + w, -3), UP, { ...S, ...uv, k: 1.9 }); quad(u0, u1, c - w - 2.6, c - w, -1.95, { ...I, k: 0.36 }); G.quad4(mat, P(u0, c - w, V), P(u0, c - w, -2), P(u0, c + w, -2), P(u0, c + w, V), B, { ...S, ...uv, k: 0.8 });
    for (const [a, b] of [[lw * 0.36, lw * 0.46]]) { quad(a, b, c - w - 3.4, c + w + 2.4, V - 1, { ...S, k: 0.8 }); G.quad4(mat, P(a, c + w + 2.4, V - 1), P(b, c + w + 2.4, V - 1), P(b, c + w + 2.4, -2), P(a, c + w + 2.4, -2), UP, { ...S, ...uv, k: 1.4 }); } }   // the one bar over both leaves, in a staple on each
}
/** folded cloth hanging from the line a -> b (both [x, y, z]), len long: the folds are drawn by their light. o = { tint, n, seed, torn, sway } */
function drape(G, a, b, len, o = {}) {
  const n = o.n ?? 9, sd = o.seed ?? 3, T = o.tint ?? LINEN, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, m = 3;
  const s = nz > 0 ? -1 : 1, P = (i, j) => { const f = i / n, q = j / m, w = (i % 2 ? 3.6 : -2.4) * (0.35 + 0.65 * q), L = len * (o.torn ? 0.34 + 0.66 * Math.pow(hash(i, sd), 0.8) : 0.96 + 0.05 * hash(i, sd)); return [lerp(a[0], b[0], f) + s * nx * w + (o.sway ?? 0) * q * 9, lerp(a[1], b[1], f) - L * q, lerp(a[2], b[2], f) + s * nz * w]; };
  const wd = o.wind ?? 0, W1 = (j) => wd * Math.pow(j / m, 1.4), K = (i, j) => { const k = (i % 2 ? 1.08 : 0.7) * (1 - 0.16 * j / m); return [k, k, k]; }, N = Math.abs(nz) < 0.3 ? WEST : FWD;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (o.torn && (j === m - 1 ? hash(i * 3, sd + 1) > 0.58 : j === 1 && hash(i * 3 + 1, sd + 2) > 0.84)) continue; if (o.torn && j === m - 1 && hash(i, sd + 6) > 0.4) { const A = P(i, j), B = P(i + 1, j), C = P(hash(i, sd + 7) > 0.5 ? i : i + 1, j + 1); G.tri('white', C, B, A, N, { tint: T, vary: 0.05, keep: true, mul: [K(i, j + 1), K(i + 1, j), K(i, j)], sway: wd ? [W1(j + 1), W1(j), W1(j)] : null }); continue; } G.quad4('white', P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), N, { tint: T, vary: 0.05, keep: true, mul: [K(i, j + 1), K(i + 1, j + 1), K(i + 1, j), K(i, j)], sway: wd ? [W1(j + 1), W1(j + 1), W1(j), W1(j)] : null }); }
}
/**
 * MEND 3: a garden rose near the camera (about 330 triangles): five rings of petals round a closed heart. Every petal is a curved shell whose rim rolls outwards and whose left edge lies over its neighbour.
 * N = where it looks (a unit vector towards the eye), r = its radius, C = the colour at the petals' rims (it deepens towards their roots), L = the light (G.litAt)
 */
function fineRose(G, x, y, z, r, C, L, N = [0.12, 0.42, -0.9], seed = 3) {
  const l = Math.hypot(...N), n = N.map((v) => v / l), e = [n[2] < 0 ? -n[2] : n[2], 0, n[0]], el = Math.hypot(...e), A = e.map((v) => v / el), B = [n[1] * A[2] - n[2] * A[1], n[2] * A[0] - n[0] * A[2], n[0] * A[1] - n[1] * A[0]], up = B[1] < 0 ? -1 : 1;
  const at = (a, q, d) => { const c = Math.cos(a) * q, t = Math.sin(a) * q * up; return [x + A[0] * c + B[0] * t + n[0] * d, y + A[1] * c + B[1] * t + n[1] * d, z + A[2] * c + B[2] * t + n[2] * d]; };
  // [petals, radius of the rim, of the root, height of the root, of the rim, half width as an angle, brightness, turn]
  const RINGS = [[5, 1, 0.3, -0.1, 0.04, 0.8, 0.92, 0], [5, 0.8, 0.26, 0.02, 0.26, 0.82, 1, 0.62], [4, 0.6, 0.2, 0.1, 0.44, 0.95, 1.04, 0.2], [3, 0.42, 0.14, 0.16, 0.56, 1.2, 1.02, 0.9], [2, 0.25, 0.06, 0.2, 0.62, 1.5, 0.92, 0.3]], U = 4, V = 2;
  for (const [k, [m, R, r0, d0, d1, w, br, tr]] of RINGS.entries()) for (let i = 0; i < m; i++) {
    const a0 = tr + (i + 0.16 * (hash(i, seed + k) - 0.5)) / m * 6.2832, big = 1 + 0.12 * (hash(seed + k, i) - 0.5), P = (u, v) => {   // u -1..1 across, v 0..1 from root to rim
      const c = 1 - 0.2 * u * u - 0.12 * Math.pow(Math.abs(u), 5), q = r * (r0 + (R * big * c - r0) * v), roll = v > 0.9 ? -0.1 * (k < 3 ? 1 : 0.3) : 0.02;
      return at(a0 + u * w * (0.62 + 0.38 * v), q, r * (d0 + (d1 - d0) * Math.pow(v, 0.7) + roll + 0.075 * u + 0.05 * (1 - u * u) * v)); };
    const sh = (u, v) => { const q = br * (0.34 + 0.76 * Math.pow(v, 0.8)) * (1 - 0.16 * u) * (0.94 + 0.12 * hash(i + k * 5, seed)); return [q, q * (0.62 + 0.38 * v), q * (0.68 + 0.32 * v)]; }, vs = [0, 0.62, 1];
    for (let a = 0; a < U; a++) for (let b = 0; b < V; b++) { const u0 = -1 + 2 * a / U, u1 = u0 + 2 / U, v0 = vs[b], v1 = vs[b + 1]; G.quad4('white', P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), n, { tint: C, vary: 0, keep: true, L, mul: [sh(u0, v0), sh(u1, v0), sh(u1, v1), sh(u0, v1)] }); }
  }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.2832, b = a + 1.1, k = 0.62 + 0.3 * (i % 2); G.tri('white', at(a, r * 0.2, r * 0.42), at(b, r * 0.17, r * 0.5), at(a + 2.2, r * 0.02, r * 0.72), n, { tint: C, vary: 0, keep: true, L, mul: [[k * 0.5, k * 0.36, k * 0.4], [k, k * 0.8, k * 0.84], [k * 0.8, k * 0.6, k * 0.64]] }); }   // the closed heart: seven leaves wound to a point
}
/** a cast ornament on a flat front (it looks at the camera): a raised six-leafed rosette round a stud, r in all, of the metal it sits on */
function boss6(G, x, y, z, r, t) {
  const m = 12, p = (i, q, d) => { const a = i / m * 6.2832 + 0.26; return [x + Math.cos(a) * r * q, y + Math.sin(a) * r * q, z - d]; }, li = (i, k) => { const a = (i + 0.5) / m * 6.2832 + 0.26; return k * (1 + 0.42 * Math.sin(a) - 0.16 * Math.cos(a)); };
  for (let i = 0; i < m; i++) { const f = i % 2 ? 1 : 0.84, g = i % 2 ? 0.84 : 1; G.quad4('metal', p(i, f, 0), p(i + 1, g, 0), p(i + 1, 0.42, r * 0.34), p(i, 0.42, r * 0.34), FWD, { ...t, keep: true, k: li(i, 1.15) }); if (i % 2 === 0) G.tri('metal', p(i, 0.4, r * 0.36), p(i + 2, 0.4, r * 0.36), [x, y, z - r * 0.72], FWD, { ...t, keep: true, k: li(i + 0.5, 1.6) }); }
}
const candleOn = (G, x, y, z, h, lit) => { G.lathe('white', x, z, [[2.6, y], [2.2, y + h]], 6, { tint: [0.92, 0.86, 0.7], vary: 0, cap: true }); if (lit) fx(G).glows.push({ x, y: y + h + 4, z: z - 4, r: 34, c: [1, 0.74, 0.38], flicker: true }); };

/** a bunch of herbs hung head down: a knot, stalks that part below it, small leaves along their lower half */
function herbs(G, x, y, z, len, C, sd) {
  const S = { tint: C.map((c) => c * 0.62), vary: 0.1, keep: true }; G.quad4('white', [x - 2.4, y - 5, z - 2.6], [x + 2.4, y - 5, z - 2.6], [x + 1.7, y - 1, z - 2.4], [x - 1.7, y - 1, z - 2.4], FWD, { tint: [0.5, 0.4, 0.26], vary: 0, keep: true });
  for (let j = 0; j < 7; j++) { const a = j / 6 - 0.5 + 0.1 * (hash(j, sd) - 0.5), ex = x + a * len * 0.72, ey = y - len * (0.86 + 0.3 * hash(sd, j) - 0.5 * a * a), ez = z - 2 - 5 * hash(j, sd + 2); G.quad4('white', [x + a * 3 - 0.6, y, z - 1], [x + a * 3 + 0.6, y, z - 1], [ex + 0.4, ey, ez], [ex - 0.4, ey, ez], FWD, S);
    for (let q = 0; q < 4; q++) { const f = 0.4 + 0.19 * q, px = lerp(x + a * 3, ex, f), py = lerp(y, ey, f), pz = lerp(z - 1, ez, f) - 0.7, s = (q + j) % 2 ? 1 : -1, L = len * (0.13 + 0.09 * hash(q, j + sd)); G.quad4('white', [px, py, pz], [px + s * L * 0.3, py - L * 0.95, pz - 0.6], [px + s * L * 0.95, py - L * 1.05, pz - 0.4], [px + s * L * 0.8, py - L * 0.2, pz - 0.2], FWD, { tint: C, vary: 0.3, keep: true, k: 0.72 + 0.6 * hash(j, q + sd) }); } }
}
Object.assign(PROPS, {
  // ───────── walls ─────────
  /** Whitewash fallen off in maps: n ragged islands of bare stone in a rectangle of a wall, with the lip of the lime round them. side 'F' (the wall looks at the camera, plane z), 'L' (looks west, plane x) or 'R'. { w, h, n, size, seed, off: [[u0, u1], ...] (no island there: windows, mirrors) } (x, y = the rectangle's lower left corner) */
  whitefall(G, x, y, z, o = {}) {
    const w = o.w ?? 300, h = o.h ?? 180, n = o.n ?? 4, sd = o.seed ?? Math.round(x + z), side = o.side ?? 'F', N = side === 'F' ? FWD : side === 'L' ? WEST : EAST, l0 = G.lift; G.lift = false;
    const P = side === 'F' ? (u, v, d) => [x + u, y + v, z - d] : side === 'L' ? (u, v, d) => [x - d, y + v, z + u] : (u, v, d) => [x + d, y + v, z + u], q = { ua: side === 'F' ? SX : SZ, va: SY };
    for (let i = 0; i < n; i++) {
      const R = (o.size ?? 46) * (0.45 + 0.8 * hash(i, sd)), c = [w * (i + 0.2 + 0.6 * hash(sd, i)) / n, h * hash(i * 3.3, sd + 2)], m = 19; if ((o.off ?? []).some(([a, b]) => c[0] > a - R && c[0] < b + R)) continue; const pt = (k, a) => { const t = k / m * 6.283, r = R * a * (0.36 + 0.9 * vnoise(k * 0.8 + i * 7, sd * 1.3) + 0.22 * hash(k, i + sd)); return [Math.max(0, Math.min(w, c[0] + Math.cos(t) * r)), Math.max(0, Math.min(h, c[1] + Math.sin(t) * r * 0.8))]; };
      const ring = (a, d) => Array.from({ length: m }, (_, k) => { const p = pt(k, a); return P(p[0], p[1], d); }), A = ring(1.09, 0.5), B = ring(1, 0.7), C = P(c[0], c[1], 0.7);
      for (let k = 0; k < m; k++) { const k1 = (k + 1) % m, up = Math.sin((k + 0.5) / m * 6.283); G.quad4('lime', A[k], A[k1], B[k1], B[k], N, { ...q, vary: 0, k: up > 0 ? 0.52 : 1.22 }); G.tri('stone', C, B[k], B[k1], N, { ...q, vary: 0.22, tint: o.tint ?? [0.86, 0.74, 0.68], k: 0.86 }); }
      if (side === 'F' && o.heap !== false) for (let k = 0; k < 9; k++) {   // what fell lies at the foot of the wall: flakes of lime and a crumb of brick
        const px = x + c[0] + (hash(k, i + sd) - 0.5) * R * 3, u = hash(i, k * 1.7 + sd), pz = z - 9 - 44 * u * u, a = hash(k, sd) * 6.28, r = 3.4 + 6.5 * hash(sd, k + i), h1 = 1.4 + r * 0.42, lime = k % 4, v = [0, 1, 2, 3].map((j) => [px + Math.cos(a + j * 1.57) * r * (0.7 + 0.5 * hash(j, k)), y - (o.foot ?? 30) + 0.3, pz + Math.sin(a + j * 1.57) * r * 0.8]), t = [px, y - (o.foot ?? 30) + h1, pz];
        for (let j = 0; j < 4; j++) { const A1 = v[j], B1 = v[(j + 1) % 4]; if ((A1[2] + B1[2]) / 2 > pz + r * 0.3) continue; G.tri(lime ? 'lime' : 'stone', A1, B1, t, [Math.cos(a + (j + 0.5) * 1.57) * 0.6, 0.7, -0.4], { vary: 0.2, k: 1.05, ua: SX, va: SZ, tint: lime ? undefined : [0.86, 0.6, 0.5], keep: true }); }
      }
    }
    G.lift = l0;
  },
  /** The stone frame of a door in a wall that runs along z (you walk through along x): two jambs of alternating blocks and a lintel. { w (the opening along z), h, d (the wall's thickness) } rot: 1 = the wall runs along x */
  doorframe(G, x, y, z, o = {}) {
    const w = o.w ?? 140, h = o.h ?? 172, d = (o.d ?? 40) / 2 + 5, T = { vary: 0.16 }, B = (a0, a1, b0, b1, y0, y1, t) => (o.rot ? G.box('trimstone', b0, y0, a0, b1, y1, a1, { faces: 'FLRT', ...T, ...t }) : G.box('trimstone', a0, y0, b0, a1, y1, b1, { faces: 'FLRT', ...T, ...t }));
    const L = (a0, a1, b0, b1, y0, y1, t) => B(o.rot ? z + a0 : x + a0, o.rot ? z + a1 : x + a1, o.rot ? x + b0 : z + b0, o.rot ? x + b1 : z + b1, y0, y1, t);
    // MEND 2: a core of mortar in every jamb: the blocks stand IN the wall (seen from near they stood apart and seemed to float). solid: -1 | 1 = this jamb is one plain stone (beside the stone with the names)
    for (const s of [-1, 1]) { const b = s * (w / 2 - 1.8), one = o.solid === s, e = b + s * (one ? 11 : 17.6); L(one ? -d - 0.9 : -d + 2.6, one ? d + 0.9 : d - 2.6, Math.min(b, e), Math.max(b, e), y, y + h + 0.5, { k: one ? 0.98 : 0.6, cell: 60 }); }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { if (o.solid === s) break; const b = s * (w / 2 - 1.3), q = i % 2 ? 18.3 : 13.3, e = i % 2 ? 0 : 1.5; L(-d + e, d - e, Math.min(b, b + s * q), Math.max(b, b + s * q), y + h * i / 6, y + h * (i + 1) / 6 - 0.7, { k: 0.88 + 0.26 * hash(i, s + x) }); }
    if (!o.open) L(-d - 3, d + 3, -w / 2 - 20, w / 2 + 20, y + h, y + h + (o.lintel ?? 24), { k: 1.05 }); else for (const s of [-1, 1]) L(-d - 3, d + 3, Math.min(s * (w / 2 - 4), s * (w / 2 + 22)), Math.max(s * (w / 2 - 4), s * (w / 2 + 22)), y + h, y + h + 9, { k: 1.08 }), L(-d - 2.4, d + 2.4, Math.min(s * (w / 2 - 2), s * (w / 2 + 20.5)), Math.max(s * (w / 2 - 2), s * (w / 2 + 20.5)), y, y + (o.base ?? 28), { k: 0.96 });   // open: the doorway is cut open at the top, a cap on each side: he is seen when he stands behind it
    if (!o.open) L(-d - 6, d + 6, -w / 2 - 24, w / 2 + 24, y + h + (o.lintel ?? 24), y + h + (o.lintel ?? 24) + 6, { k: 1.12 });
    if (!o.bare) L(-d - 2, d + 2, -w / 2, w / 2, y, y + 2.4, { k: 0.8 });
  },
  /** Names cut into a lintel that faces the camera: rows of worn old strokes and four fresh ones, paler. { w, h, fresh } */
  carvednames(G, x, y, z, o = {}) {
    const w = o.w ?? 130, h = o.h ?? 24, l0 = G.lift; G.lift = false;
    for (let r = 0; r < 2; r++) for (let i = 0, u = -w / 2 + 4; u < w / 2 - 6; i++) { const L = 9 + 11 * hash(i, r * 7 + 2), new_ = r === 1 && i >= 2 && i < 6, yy = y + h * (r ? 0.26 : 0.66); for (let k = 0; k < L / 3; k++) { const a = u + k * 3, v = 2.2 + 2.4 * hash(k * 1.9, i); G.quad('white', [x + a, yy - v / 2, z - 0.8], [1.3, 0, 0], [0, v, 0], FWD, new_ && o.fresh ? { emis: 1, tint: [0.62, 0.6, 0.56] } : { tint: [0.16, 0.16, 0.18], vary: 0 }); } u += L + 5; }
    G.lift = l0;
  },
  /**
   * A row of arches on slim columns along x, before a covered walk: whitewashed spandrels, a kerb, a lean-to roof of clay tiles that climbs away from the camera. { w, n (bays), h (to the roof), d (the walk behind), roof: false, holes (share of missing tiles) }
   * tonight: tiles gone, one arch broken.
   */
  arcade(G, x, y, z, o = {}) {
    const w = o.w ?? 900, n = o.n ?? 6, h = o.h ?? 212, d = o.d ?? 120, old = night(o), bw = w / n, r = o.r ?? 8.5, ys = y + h * 0.56, x0 = x - w / 2, hw = bw / 2 - r * 1.3, S = { vary: 0.12 }, rise = h * 0.27, T = { mat: old ? 'lime' : 'plaster', o: { ua: SX, va: SY, vary: 0.12, ...(old ? (o.lime ? { tint: o.lime } : {}) : { tint: [1.1, 1.2, 1.44] }) } }, yT = y + h, m = 7;
    for (let i = 0; i <= n; i++) {
      const cx = x0 + bw * i; G.box('trimstone', cx - r * 1.7, y + 26, z - r * 1.7, cx + r * 1.7, y + 34, z + r * 1.7, { faces: 'FLRT', ...S }); G.lathe('trimstone', cx, z, [[r * 1.35, y + 34], [r * 1.35, y + 38], [r, y + 43], [r * 0.9, ys - 16], [r * 1.1, ys - 13], [r * 0.95, ys - 10], [r * 1.7, ys]], 9, { vary: 0.1, k: 0.9 + 0.2 * hash(i, 5) });
      G.box('trimstone', cx - r * 1.9, ys, z - r * 1.9, cx + r * 1.9, ys + 7, z + r * 1.9, { faces: 'FLRT', ...S });
    }
    for (let i = 0; i < n; i++) {
      const cx = x0 + bw * (i + 0.5), broken = old && o.broken === i, A = (t) => { const a = Math.PI * (1 - t); return [cx + Math.cos(a) * hw, ys + 7 + Math.pow(Math.sin(a), 0.82) * rise]; }; if (!(o.open ?? []).includes(i)) { G.box('trimstone', cx - bw / 2 + r * 1.7, y, z - 9, cx + bw / 2 - r * 1.7, y + 26, z + 9, { faces: 'FT', ...S, k: 0.94 }); }
      for (let k = 0; k < m; k++) { const p = A(k / m), q = A((k + 1) / m); if (broken && k > 2 && k < 6) continue; G.quad4(T.mat, [p[0], p[1], z - 6], [q[0], q[1], z - 6], [q[0], yT, z - 6], [p[0], yT, z - 6], FWD, T.o); G.quad4('trimstone', [p[0], p[1], z - 9], [q[0], q[1], z - 9], [cx + (q[0] - cx) * 1.1, q[1] + 8, z - 9], [cx + (p[0] - cx) * 1.1, p[1] + 8, z - 9], FWD, { vary: 0.14, k: 1.1 }); G.quad4('trimstone', [p[0], p[1], z + 8], [q[0], q[1], z + 8], [q[0], q[1], z - 9], [p[0], p[1], z - 9], [0, -1, 0], { vary: 0.1, k: 0.6, keep: true }); }
      for (const s of [-1, 1]) G.quad4(T.mat, [cx + s * hw, ys + 7, z - 6], [cx + s * bw / 2, ys + 7, z - 6], [cx + s * bw / 2, yT, z - 6], [cx + s * hw, yT, z - 6], FWD, T.o);
    }
    if (o.roof === false) { G.box('trimstone', x0 - 6, yT, z - 12, x0 + w + 6, yT + 7, z + 12, { faces: 'FLRT', ...S }); return; }
    G.box('timber', x0 - 6, yT - 2, z - 15, x0 + w + 6, yT + 5, z - 8, { faces: 'FT', k: 0.7, vary: 0.2 });
    if (old) { brokenRoof(G, x0 - 6, x0 + w + 6, [yT + 7, z - 20], [yT + 6 + (o.rise ?? 62), z + d], o.gaps ?? [[x0 + w * 0.2, 0.62, 62, 0.4], [x0 + w * 0.47, 0.3, 74, 0.44], [x0 + w * 0.78, 0.7, 84, 0.36]], 7); return; }
    const nx = Math.round(w / 62), rr = o.rise ?? 62; for (let i = 0; i < nx; i++) for (let j = 0; j < 3; j++) { if (old && hash(i * 1.7, j + 11) < (o.holes ?? 0.14)) continue; const a = x0 - 6 + (w + 12) * i / nx, b = x0 - 6 + (w + 12) * (i + 1) / nx, f0 = j / 3, f1 = (j + 1) / 3, Z = (f) => z - 18 + (d + 18) * f, Y = (f) => yT + 6 + rr * f - (old ? 5 * hash(i, j) : 0); G.quad4('claytile', [a, Y(f0), Z(f0)], [b, Y(f0), Z(f0)], [b, Y(f1), Z(f1)], [a, Y(f1), Z(f1)], [0, 0.9, -0.42], { ua: SX, va: [0, 0.4, 0.9], vary: 0.26, k: 1.02, ...(old ? { tint: [0.6, 0.66, 0.8] } : {}) }); }
  },
  /** Light lying on a floor: an arch of the moon ('arch'), a beam that falls out of a mirror or a window ('beam', from w wide at z to w * spread at z - d) or a plain square. It is the floor's own picture, brighter: the floor's light plus c * k, nothing at the rim. d < 0 = it falls away from the camera. { w, d, mat, c, k, skew, spread } */
  floorlight(G, x, y, z, o = {}) {
    const w = o.w ?? 90, d = o.d ?? 120, c = o.c ?? [0.62, 0.78, 1.1], k = o.k ?? 1, sk = o.skew ?? 0, mat = o.mat ?? 'quarry', sh = o.shape ?? 'arch', n = 6, m = 9, sp = o.spread ?? (sh === 'beam' ? 1.7 : 1);
    const half = (f) => (sh === 'arch' ? w / 2 * (f < 0.62 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow((f - 0.62) / 0.38, 2)))) : w / 2 * lerp(1, sp, f)), P = (f, u) => [x + u * half(f) + sk * f * d, y + 0.7, z - d * f];
    const e = (p) => { const f = Math.max(0, Math.min(1, (z - p[2]) / d)), u = Math.abs(p[0] - x - sk * f * d) / (half(Math.min(0.96, f)) + 0.01), q = k * (sh === 'beam' ? Math.pow(1 - f, 1.3) : 1 - 0.35 * f) * (1 - Math.pow(Math.min(1, u), 3)), l = G.litAt(p[0], y, p[2]); return [c[0] * q + l[0] * 0.96, c[1] * q + l[1] * 0.95, c[2] * q + l[2] * 0.96]; };   // the floor's own light and what falls on it: at its rim nothing is seen of it
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const f0 = j / m, f1 = (j + 1) / m, a = -1 + 2 * i / n, b = -1 + 2 * (i + 1) / n; G.quad4(mat, P(f1, a), P(f1, b), P(f0, b), P(f0, a), UP, { ua: SX, va: SZ, emis: e }); }
  },

  /** The ends of the ceiling's oak beams over a far wall, each on a stone corbel, with a wall plate along it: { w, n, len, k, herbs } y = their underside; herbs: bunches of dried herbs hang from every other beam (tonight what a hundred years left of them) */
  joists(G, x, y, z, o = {}) {
    const w = o.w ?? 600, n = o.n ?? Math.round(w / 130), len = o.len ?? 70, old = night(o), W = { tint: old ? [0.5, 0.48, 0.52] : [0.8, 0.66, 0.54], vary: 0.18 }, x0 = x - w / 2; G.box('timber', x0, y - 7, z - 9, x0 + w, y + 5, z, { faces: 'FT', ...W, k: 0.9 });
    for (let i = 0; i < n; i++) { const cx = x0 + w * (i + 0.5) / n, L = old && hash(i, x) > 0.86 ? len * 0.4 : len; G.box('timber', cx - 9, y, z - L, cx + 9, y + 20, z, { faces: 'FLRB', ...W, k: 0.86 + 0.2 * hash(i, 2) }); G.quad4('trimstone', [cx - 8, y - 26, z - 2], [cx + 8, y - 26, z - 2], [cx + 10, y - 7, z - 22], [cx - 10, y - 7, z - 22], [0, -0.5, -0.85], { vary: 0.1 }); for (const s of [-1, 1]) G.tri('trimstone', [cx + s * 9, y - 7, z - 22], [cx + s * 9, y - 7, z], [cx + s * 8, y - 26, z], [s, 0, 0], { vary: 0.1, k: 0.8 });
      if (o.herbs && i % 2 === 0) for (const s of [-1, 0, 1]) {
        if (old && hash(i, s + 3) > 0.45) continue; const hx = cx + s * 24, hz = z - 40 - 8 * hash(i, s + 5), ty = y - 4 - 10 * hash(s + 2, i), LL = 30 + 14 * hash(i * 1.3, s + 7), C = old ? [0.27, 0.24, 0.22] : [[0.24, 0.29, 0.16], [0.42, 0.34, 0.2], [0.3, 0.25, 0.32]][(i + s + 3) % 3];
        G.tube('timber', [cx + s * 9, y, hz], [hx, ty, hz], 0.8, 0.8, 4, { ...W, keep: true }); herbs(G, hx, ty, hz, LL, C, i * 7 + s * 3 + Math.round(cx));
      } }
  },
  /** What is seen of the hole in the floor from above: the wall under the floor's level behind it, and a heap of joists and tiles at the bottom. x = its middle, z = the far wall. { w, dep, d } */
  pitwall(G, x, y, z, o = {}) {
    const w = o.w ?? 800, dep = o.dep ?? 240, d = o.d ?? 290, x0 = x - w / 2, m = 5, n = Math.round(w / 90); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = x0 + w * i / n, b = x0 + w * (i + 1) / n, y1 = y - dep * j / m, y2 = y - dep * (j + 1) / m; G.quad4('stone', [a, y2, z - 0.4], [b, y2, z - 0.4], [b, y1, z - 0.4], [a, y1, z - 0.4], FWD, { ua: SX, va: SY, vary: 0.2, keep: true, k: 0.86 - 0.6 * (j + 0.5) / m }); }
    for (let i = 0; i < n; i++) { const a = x0 + w * i / n, b = x0 + w * (i + 1) / n, q = 6 + 26 * vnoise(i * 0.9, 4.1), r = 6 + 26 * vnoise((i + 1) * 0.9, 4.1); G.quad4('quarry', [a, y + 0.5, z], [b, y + 0.5, z], [b, y - 2, z - r], [a, y - 2, z - q], UP, { ua: SX, va: SZ, vary: 0.2, keep: true }); G.quad4('stone', [a, y - 2, z - q], [b, y - 2, z - r], [b, y - 15, z - r * 0.6], [a, y - 15, z - q * 0.6], FWD, { ua: SX, va: SY, vary: 0.2, keep: true, k: 0.7 }); }   // a ragged lip of tiles still holds to the wall
    for (let i = 0; i < n; i += 2) { const cx = x0 + w * (i + 0.3 + 0.5 * hash(i, 3)) / n, L = 40 + 80 * hash(i, 7); G.tube('timber', [cx, y - 20, z], [cx + 14 * (hash(i, 5) - 0.5), y - 24 - 30 * hash(i, 1), z - L], 7, 5.5, 5, { tint: [0.66, 0.58, 0.56], vary: 0.2, keep: true }); }
    for (let i = 0; i < 16; i++) { const cx = x0 + w * hash(i, 11), cz = z - d * (0.2 + 0.7 * hash(i, 13)), a = hash(i, 17) * 3.1, L = 50 + 60 * hash(i, 19), yb = y - dep + 16 + 26 * hash(i, 23); G.tube('timber', [cx - Math.cos(a) * L, yb, cz - Math.sin(a) * L * 0.5], [cx + Math.cos(a) * L, yb + 40 * (hash(i, 29) - 0.3), cz + Math.sin(a) * L * 0.5], 7, 6, 5, { tint: [0.7, 0.62, 0.6], vary: 0.3, keep: true, k: 1.3 }); }
  },
  /** One slope of old clay tiles that climbs away from the camera, along x: x = its middle, y = the eaves, z = the wall's face. { w, d, rise, holes } */
  tileroof(G, x, y, z, o = {}) {
    const w = o.w ?? 600, d = o.d ?? 110, rr = o.rise ?? 66, old = night(o), nx = Math.round(w / 62), x0 = x - w / 2; G.box('timber', x0, y - 6, z - 16, x0 + w, y + 2, z, { faces: 'FB', k: 0.7, vary: 0.2 });
    if (old) { brokenRoof(G, x0, x0 + w, [y + 3, z - 22], [y + 2 + rr, z + d], o.gaps ?? [[x0 + w * 0.14, 0.6, 58, 0.36], [x0 + w * 0.36, 0.42, 66, 0.5], [x0 + w * 0.63, 0.66, 88, 0.34], [x0 + w * 0.88, 0.4, 56, 0.4]], 11); return; }
    for (let i = 0; i < nx; i++) for (let j = 0; j < 3; j++) { const a = x0 + w * i / nx, b = x0 + w * (i + 1) / nx, f0 = j / 3, f1 = (j + 1) / 3, Z = (f) => z - 22 + (d + 22) * f, Y = (f) => y + 2 + rr * f - (old ? 6 * hash(i, j) : 0);
      if (old && hash(i * 1.7, j + 5) < (o.holes ?? 0.1)) {   // a hole: two rafters and a lath are seen in it, single tiles hang over its edges (VERIFY2: it was a ruler-straight square)
        const R = { tint: [0.34, 0.32, 0.38], vary: 0.2, keep: true }, bw = b - a; for (const q of [0.28, 0.74]) G.quad4('timber', [a + bw * q - 2.4, Y(f0) - 5, Z(f0)], [a + bw * q + 2.4, Y(f0) - 5, Z(f0)], [a + bw * q + 2.4, Y(f1) - 5, Z(f1)], [a + bw * q - 2.4, Y(f1) - 5, Z(f1)], [0, 0.9, -0.42], R); const fm = f0 + 0.17; G.quad4('timber', [a, Y(fm) - 3, Z(fm)], [b, Y(fm) - 3, Z(fm)], [b, Y(fm + 0.03) - 3, Z(fm + 0.03)], [a, Y(fm + 0.03) - 3, Z(fm + 0.03)], [0, 0.9, -0.42], { ...R, k: 1.2 });
        for (let k = 0; k < 6; k++) { const u = hash(k * 3 + i, j + 2), t = k < 4 ? (k % 2 ? 0.02 : 0.24) + 0.07 * hash(i, k) : 0.05 + 0.2 * hash(k, i), px = k < 4 ? a + bw * (0.12 + 0.76 * u) : (k === 4 ? a + 5 : b - 5), ff = f0 + t, l = 0.075, s = (hash(k, i + j) - 0.5) * 7, tw = 5.6; G.quad4('claytile', [px - tw, Y(ff) + 0.6, Z(ff)], [px + tw, Y(ff) + 0.6 + s * 0.3, Z(ff)], [px + tw + s, Y(ff + l) + 0.6, Z(ff + l)], [px - tw + s, Y(ff + l) + 0.6, Z(ff + l)], [0, 0.9, -0.42], { ua: SX, va: [0, 0.4, 0.9], vary: 0.3, tint: [0.5, 0.56, 0.7], keep: true }); }
        continue; } G.quad4('claytile', [a, Y(f0), Z(f0)], [b, Y(f0), Z(f0)], [b, Y(f1), Z(f1)], [a, Y(f1), Z(f1)], [0, 0.9, -0.42], { ua: SX, va: [0, 0.4, 0.9], vary: 0.26, ...(old ? { tint: [0.6, 0.66, 0.8] } : {}) }); }
  },
  /** A half column on a far wall from which the ribs of a vault spring and bend towards the camera: { h (to the capital), w, rise, reach } */
  pilaster(G, x, y, z, o = {}) {
    const h = o.h ?? 236, w = (o.w ?? 40) / 2, S = { vary: 0.13 }, R = o.reach ?? 190, H = o.rise ?? 170; G.box('trimstone', x - w - 7, y, z - 22, x + w + 7, y + 16, z, { faces: 'FLRT', ...S }); G.box('trimstone', x - w - 3, y + 16, z - 18, x + w + 3, y + 24, z, { faces: 'FLRT', ...S });
    G.box('trimstone', x - w, y + 24, z - 13, x + w, y + h - 18, z, { faces: 'FLR', ...S, cell: 50 }); G.box('trimstone', x - 7, y + 24, z - 19, x + 7, y + h - 18, z - 13, { faces: 'FLR', ...S, k: 1.08, cell: 50 }); G.box('trimstone', x - w - 4, y + h - 18, z - 18, x + w + 4, y + h - 10, z, { faces: 'FLRB', ...S }); G.box('trimstone', x - w - 9, y + h - 10, z - 24, x + w + 9, y + h, z, { faces: 'FLRTB', ...S, k: 1.1 });
    for (const s of o.ribs ?? [-1, 0, 1]) { let p = null; for (let i = 0; i <= 6; i++) { const a = i / 6 * 1.35, c = [x + s * (R * 0.95) * (1 - Math.cos(a)), y + h + Math.sin(a) * H, z - 12 - (s ? R * 0.35 : R) * (1 - Math.cos(a))]; if (p) G.tube('trimstone', p, c, 6.5, 6.5, 5, { vary: 0.1, k: 0.95 - 0.07 * i }); p = c; } }
  },
  /** The rose window high in the chapel's far wall: a stone wheel of eight petals round a heart. lit = it glows from inside (rose, amber, blue); else dead glass with a trace of the sky. { r } */
  rosewindow(G, x, y, z, o = {}) {
    const r = o.r ?? 70, lit = !!o.lit, old = night(o), S = { vary: 0.12, keep: true }, C = lit ? [[0.44, 0.06, 0.07], [0.46, 0.22, 0.07], [0.12, 0.18, 0.42], [0.36, 0.07, 0.15]] : old ? [[0.13, 0.07, 0.11], [0.13, 0.12, 0.13], [0.08, 0.12, 0.2], [0.11, 0.08, 0.13]] : [[0.36, 0.13, 0.14], [0.4, 0.27, 0.14], [0.15, 0.2, 0.36], [0.3, 0.12, 0.2]];
    const p = (a, q, d) => [x + Math.cos(a) * q, y + Math.sin(a) * q, z - d], ring = (q0, q1, d, k, n = 24) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; G.quad4('trimstone', p(a, q0, d), p(b, q0, d), p(b, q1, d), p(a, q1, d), FWD, { ...S, k }); } };
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, b = (i + 1) / 24 * 6.2832; G.tri('white', p(0, 0, 1), p(a, r * 0.96, 1), p(b, r * 0.96, 1), FWD, { emis: 1, tint: C[Math.floor((i + 1) / 3) % 4] }); }
    ring(r * 0.94, r * 1.2, 7, 1); ring(r * 1.2, r * 1.32, 3, 0.8); ring(r * 0.2, r * 0.3, 5, 1.05, 12); ring(0, r * 0.14, 2, lit ? 2 : 0.5, 8);
    for (let i = 0; i < 8; i++) { const a = (i / 8 + 1 / 24) * 6.2832, c = Math.cos(a), s = Math.sin(a), n = [-s * 3.4, c * 3.4]; G.quad4('trimstone', [x + c * r * 0.28 + n[0], y + s * r * 0.28 + n[1], z - 5], [x + c * r * 0.28 - n[0], y + s * r * 0.28 - n[1], z - 5], [x + c * r - n[0], y + s * r - n[1], z - 5], [x + c * r + n[0], y + s * r + n[1], z - 5], FWD, S); const m = p(a + 0.3927, r * 0.8, 4); for (let j = 0; j < 6; j++) { const t = (j / 6 - 0.5) * 2.6 + a + 0.3927, u = ((j + 1) / 6 - 0.5) * 2.6 + a + 0.3927, q = (e, l) => [m[0] + Math.cos(e) * l, m[1] + Math.sin(e) * l, z - 4.5]; G.quad4('trimstone', q(t, r * 0.2), q(u, r * 0.2), q(u, r * 0.26), q(t, r * 0.26), FWD, S); } }
    if (lit) fx(G).glows.push({ x, y, z: z - 20, r: 130, c: [1, 0.5, 0.4], a: 0.16 });
  },
  /** A candle in a small iron arm on a far wall: lit or a stump. { y0, lit } */
  wallcandle(G, x, y, z, o = {}) {
    const y0 = y + (o.y0 ?? 118), I = { tint: night(o) ? RUST : IRON, vary: 0.1, keep: true }; G.box('metal', x - 4, y0 - 16, z - 2, x + 4, y0 + 4, z, { faces: 'FLRT', ...I }); G.tube('metal', [x, y0 - 10, z - 1], [x, y0 - 6, z - 15], 1.7, 1.5, 5, I); G.lathe('metal', x, z - 15, [[2, y0 - 7], [7, y0 - 4], [7.4, y0 - 2]], 8, { ...I, cap: true }); candleOn(G, x, y0 - 2, z - 15, o.lit ? 15 : 6, !!o.lit);
  },

  /** A burning wick on a candle that stands there anyway: y = the wick's foot */
  litwick(G, x, y, z) {
    for (const [w, h, c] of [[3, 12, [1.0, 0.5, 0.14]], [1.8, 7.5, [1.2, 0.98, 0.6]]]) G.poly('white', [[-w * 0.6, 0], [w * 0.6, 0], [w, h * 0.3], [w * 0.5, h * 0.66], [0, h], [-w * 0.5, h * 0.66], [-w, h * 0.3]].map(([a, b]) => [x + a, y + b, z - 3 - (w < 2 ? 0.5 : 0)]), FWD, { emis: 1, tint: c, keep: true, vary: 0 });
    fx(G).glows.push({ x, y: y + 5, z: z - 5, r: 44, c: [1, 0.74, 0.38], flicker: true });
  },
  // ───────── roses of tonight ─────────
  /** Rose canes that have come in through a vault: they hang from y, w wide, down to h below it, and end in the air. { dens (per 100 px), seed } */
  rosehang(G, x, y, z, o = {}) {
    const w = o.w ?? 200, h = o.h ?? 130, sd = o.seed ?? Math.round(x + z), n = Math.max(2, Math.round(w / 100 * (o.dens ?? 4)));
    for (let i = 0; i < n; i++) { const bx = x - w / 2 + w * (i + 0.5 * hash(i, sd)) / n, L = h * (0.4 + 0.6 * hash(sd, i)), s = (hash(i, sd + 2) - 0.5) * 60, zz = z - 4 - 16 * hash(i, 5); cane(G, [[bx - s * 0.4, y + 16, zz + 10], [bx, y - L * 0.3, zz], [bx + s * 0.6, y - L * 0.72, zz - 4], [bx + s * 0.4, y - L, zz - 7]], sd + i * 13, { r: 2.4, n: 7, thorns: 1, leaves: 0.7, roses: 0.34, size: 7.4 }); }
  },
  /** Thorn canes wound round something that stands (a saint, a post): r wide, h high */
  thorncoil(G, x, y, z, o = {}) {
    const r = o.r ?? 26, h = o.h ?? 150, n = o.n ?? 4, sd = o.seed ?? 4; for (let i = 0; i < n; i++) { const a0 = i / n * 6.283 + hash(i, sd), dir = i % 2 ? 1 : -1, Q = []; for (let k = 0; k <= 7; k++) { const a = a0 + dir * k * 0.92, q = r * (1.25 - 0.5 * k / 7 + 0.3 * hash(k, i + sd)); Q.push([x + Math.cos(a) * q, y + h * Math.pow(k / 7, 0.9) * (0.8 + 0.3 * hash(i, 3)), z + Math.sin(a) * q * 0.7 - 4]); } cane(G, Q, sd + i * 17, { r: 3.6 - 0.4 * i, n: 14, thorns: 2, leaves: 0.55, roses: 0.2, size: 7 }); }
    shadow(G, x, y, z, r * 1.7, r, 0.6);
  },

  // ───────── doors, windows, shutters ─────────
  /** A single oak leaf in an opening of a wall that runs along z. { w (the opening along z), h, open (degrees, 0 = shut), thorns: true = gripped by blood thorns (phase 1: they let go and the leaf stands open), old, bare: true = only the two hinges are left } */
  sidedoor(G, x, y, z, o = {}) {
    const w = o.w ?? 140, h = o.h ?? 168, old = night(o), ph = sm(0, 1, o.phase ?? 0), th = (o.thorns ? ph * 84 : o.open ?? 0) * Math.PI / 180, P = turn(x, z + w / 2 - 1, -Math.PI / 2 + th), W = { tint: old ? GREY : OAK, vary: 0.24 }, I = { tint: old ? RUST : IRON, vary: 0.12 }, nb = 6;
    for (const f of [0.17, 0.82]) slab(G, P, -4, o.bare ? 12 + 9 * hash(f, 3) : 3, y + h * f - 6, y + h * f + 6, -4.6, 3, 'metal', I); if (o.bare) return;
    for (let i = 0; i < nb; i++) { const a = w * i / nb + 0.7, b = w * (i + 1) / nb - 0.7; slab(G, P, a, b, y + 3 + (old ? 5 * hash(i, 2) : 0), y + h - (old && hash(i, 8) > 0.75 ? 16 : 0), -3.4, 3.4, 'wood', { ...W, k: 0.84 + 0.3 * hash(i, x) }); }
    for (const f of [0.17, 0.5, 0.82]) slab(G, P, 1, w * 0.94, y + h * f - 5, y + h * f + 5, -5.4, -3.4, 'metal', I); slab(G, P, w * 0.86, w * 0.94, y + h * 0.4, y + h * 0.48, -8, -5.4, 'metal', { ...I, k: 1.3 });
    if (!o.thorns) return;
    const n = 11, few = ph > 0.8; for (let i = 0; i < n; i++) { if (few && i % 2) continue; const zz = z - w * 0.56 + w * 1.12 * hash(i, 4), s = i % 2 ? 1 : -1, Q = []; for (let k = 0; k <= 5; k++) { const f = k / 5, yy = y + h * 1.06 * f * (1 - 0.8 * ph), q = zz + s * w * 0.42 * Math.sin(f * 2.6 + i) * (1 - ph) + (ph ? (zz > z ? 1 : -1) * ph * w * 0.2 : 0); Q.push([x - 12 - 15 * hash(k, i + 3), yy, Math.max(z - w * 0.62, Math.min(z + w * 0.62, q))]); } cane(G, Q, 40 + i * 9, { r: 2.4 + 2.6 * hash(i, 9), n: 11, thorns: 2, leaves: few ? 0.1 : 0.6, roses: few ? 0 : 0.3, size: 7, ...(few ? { tint: [0.4, 0.36, 0.35] } : {}) }); }
  },
  /** A deep window in a far wall with the night behind it: stone frame, sill, iron cross bars, two iron leaves on it. { w, h, y0 (sill height), leaves: false | 'open' | 'shut' , moon: true } The live leaves are the piece `ironleaves` */
  nightwindow(G, x, y, z, o = {}) {
    const w = o.w ?? 84, h = o.h ?? 132, y0 = y + (o.y0 ?? 84), y1 = y0 + h, x0 = x - w / 2, x1 = x + w / 2, S = { vary: 0.14 }, red = night(o), c0 = o.c0 ?? (red ? [0.09, 0.075, 0.12] : [0.07, 0.11, 0.19]), c1 = o.c1 ?? (red ? [0.27, 0.16, 0.2] : [0.2, 0.29, 0.44]), rr = 0.55;   // (VERIFY2: tonight is the night of the red moon - the hill outside has it; the windows showed 1697's white one)
    const A = (t) => { const a = Math.PI * (1 - t); return [x + Math.cos(a) * w / 2, y1 - w * 0.28 + Math.sin(a) * w * 0.28 * (rr + 0.45)]; }, m = 8, e = (p) => { const f = (p[1] - y0) / h; return [lerp(c0[0], c1[0], f), lerp(c0[1], c1[1], f), lerp(c0[2], c1[2], f)]; };
    const pts = [[x0, y0, z - 0.6], [x1, y0, z - 0.6]]; for (let i = m; i >= 0; i--) { const p = A(i / m); pts.push([p[0], p[1], z - 0.6]); } for (let i = 1; i + 1 < pts.length; i++) G.tri('white', pts[0], pts[i], pts[i + 1], FWD, { emis: e });
    if (o.moon) { const mx = x + w * 0.12, my = y0 + h * 0.62, r = w * 0.15; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, b = (i + 1) / 14 * 6.283; G.tri('white', [mx, my, z - 0.9], [mx + Math.cos(a) * r, my + Math.sin(a) * r, z - 0.9], [mx + Math.cos(b) * r, my + Math.sin(b) * r, z - 0.9], FWD, { emis: 1, tint: o.moonc ?? (red ? [1.0, 0.36, 0.3] : [0.86, 0.94, 1.06]) }); } }
    G.box('trimstone', x0 - 10, y0, z - 7, x0, y1 - w * 0.28, z, { faces: 'FLR', ...S }); G.box('trimstone', x1, y0, z - 7, x1 + 10, y1 - w * 0.28, z, { faces: 'FLR', ...S }); G.box('trimstone', x0 - 15, y0 - 11, z - 14, x1 + 15, y0, z, { faces: 'FLRT', ...S, k: 1.1 });
    for (let i = 0; i < m; i++) { const p = A(i / m), q = A((i + 1) / m), f = 1.24; G.quad4('trimstone', [p[0], p[1], z - 7], [q[0], q[1], z - 7], [x + (q[0] - x) * f, q[1] + 10 * Math.sin((i + 1) / m * Math.PI), z - 7], [x + (p[0] - x) * f, p[1] + 10 * Math.sin(i / m * Math.PI), z - 7], FWD, { ...S, k: 1.06 }); }
    const I = { tint: IRON, vary: 0, keep: true, k: 0.5 }; G.tube('metal', [x, y0, z - 2.4], [x, y1 - 2, z - 2.4], 1.6, 1.6, 4, I); for (const f of [0.3, 0.6]) G.tube('metal', [x0, y0 + h * f, z - 2.4], [x1, y0 + h * f, z - 2.4], 1.4, 1.4, 4, I);
    if (o.leaves) PROPS.ironleaves(G, x, y, z, { ...o, phase: o.leaves === 'shut' ? 1 : 0 });
  },
  /** The two iron leaves of a window in a far wall. phase 0 = open (folded back against the wall), 1 = shut; flip: true = the other way round (0 = shut). { w, h, y0, bar } */
  ironleaves(G, x, y, z, o = {}) {
    const w = o.w ?? 84, h = o.h ?? 132, y0 = y + (o.y0 ?? 84), old = night(o), f = sm(0, 1, o.phase ?? 0), shut = o.flip ? 1 - f : f, lw = w / 2 + 3, op = (o.openDeg ?? 158) * Math.PI / 180;
    for (const s of [-1, 1]) { const th = (1 - shut) * op * (old && s > 0 ? 0.86 : 1); ironLeaf(G, turn(x + s * (w / 2 + 3), z - 9, s < 0 ? -th : Math.PI + th), y0 - 2, lw, h + 2, old, shut > 0.5, { s: -s, sp: o.sp ?? w * 0.28, back: shut < 0.95 }); }
  },
  /** The iron leaves before the four mirrors of the mirror room, moved by one bar. { at: [x of each], w, h } phase 0 = shut, 1 = propped open */
  glassleaves(G, x, y, z, o = {}) { for (const q of o.at ?? [x]) PROPS.ironleaves(G, q, y, z - 40, { w: 108, h: (o.h ?? 176) + 6, y0: 12, phase: o.phase ?? 0, flip: true, openDeg: 150, old: o.old, sp: 0 }); },   // (MEND 3: as high as the frame: the glass looked over them)
  /** The barred window into the mirror room: a painted depth behind real bars (no second room). red: true = the leaves over there stand open and red moonlight lies on the black and white floor; else rusted shut, black. warm: true = 1697 */
  barwindow(G, x, y, z, o = {}) {
    const w = o.w ?? 104, h = o.h ?? 96, y0 = y + (o.y0 ?? 72), x0 = x - w / 2, S = { vary: 0.14 }, hz = y0 + h * 0.56, V = [x + w * 0.06, hz + 6], red = !!o.red, zg = z - 0.6;
    const col = red ? [0.3, 0.052, 0.042] : o.warm ? [0.5, 0.36, 0.2] : [0.05, 0.06, 0.085], Q = (a, b, c, d, e, zz = zg) => G.quad4('white', [...a, zz], [...b, zz], [...c, zz], [...d, zz], FWD, { emis: typeof e === 'function' ? e : () => e });
    Q([x0, hz], [x0 + w, hz], [x0 + w, y0 + h], [x0, y0 + h], (p) => { const f = (p[1] - hz) / (y0 + h - hz); return red ? [0.1 - 0.055 * f, 0.026, 0.034] : o.warm ? [0.2 - 0.1 * f, 0.13 - 0.06 * f, 0.08 - 0.03 * f] : [0.022, 0.026, 0.036]; });
    for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) {   // the chequered floor, running away to a point
      const f0 = Math.pow(j / 4, 0.6), f1 = Math.pow((j + 1) / 4, 0.6), X = (u, f) => Math.max(x0, Math.min(x0 + w, V[0] + (x0 - w * 0.6 + w * 2.2 * u - V[0]) * (1 - f * 0.86))), Yf = (f) => y0 + (hz - y0) * f, lt = red ? Math.max(0.12, 1 - Math.abs(i - 3.2 + j * 0.3) * 0.34) : 1, k = ((i + j) % 2 ? 0.95 : 0.16) * lt; Q([X(i / 7, f0), Yf(f0)], [X((i + 1) / 7, f0), Yf(f0)], [X((i + 1) / 7, f1), Yf(f1)], [X(i / 7, f1), Yf(f1)], [col[0] * k, col[1] * k, col[2] * k]); }
    for (const u of [0.2, 0.44, 0.8]) { const a = x0 + w * u, lw = w * 0.14, yb = hz - 4, yt = y0 + h * 0.93; Q([a, yb], [a + lw, yb], [a + lw, yt], [a, yt], red ? (p) => { const f = (p[1] - yb) / (yt - yb); return [0.25 + 0.2 * f, 0.045 + 0.04 * f, 0.04]; } : o.warm ? [0.34, 0.3, 0.26] : [0.05, 0.045, 0.05], z - 0.9); if (red) for (const s of [-1, 1]) Q([a + (s < 0 ? -lw * 0.6 : lw), yb - 1], [a + (s < 0 ? 0 : lw * 1.6), yb - 1], [a + (s < 0 ? 0 : lw * 1.6), yt], [a + (s < 0 ? -lw * 0.6 : lw), yt], [0.07, 0.03, 0.035], z - 0.95); }
    G.box('trimstone', x0 - 12, y0, z - 9, x0, y0 + h, z, { faces: 'FLR', ...S }); G.box('trimstone', x0 + w, y0, z - 9, x0 + w + 12, y0 + h, z, { faces: 'FLR', ...S }); G.box('trimstone', x0 - 16, y0 + h, z - 10, x0 + w + 16, y0 + h + 14, z, { faces: 'FLRT', ...S, k: 1.06 }); G.box('trimstone', x0 - 16, y0 - 11, z - 15, x0 + w + 16, y0, z, { faces: 'FLRT', ...S, k: 1.1 });
    const I = { tint: night(o) ? RUST : IRON, vary: 0.1, keep: true, k: 0.8 }; for (let i = 1; i < 6; i++) G.tube('metal', [x0 + w * i / 6, y0, z - 5], [x0 + w * i / 6, y0 + h, z - 5], 2.3, 2.3, 5, I); for (const f of [0.34, 0.7]) G.tube('metal', [x0, y0 + h * f, z - 5], [x0 + w, y0 + h * f, z - 5], 1.9, 1.9, 4, I);
    if (red) fx(G).glows.push({ x, y: y0 + h * 0.5, z: z - 12, r: 74, c: [1, 0.2, 0.14], a: 0.2 });   // (VERIFY4: it was louder than the altar beside it)
  },

  // ───────── the chapel ─────────
  /** The glass case of the relic, on the side altar: a gilded foot, four thin posts, panes seen by their glints. hold = 'rose' | 'lantern' | null, phase 0..1 = the lid lifts (the lid falls shut again in the row's `to` unless `stay`). as changing row in 1697: phase 0 = the rose, 1 = the lantern (`swap`) */
  glasscase(G, x, y, z, o = {}) {
    const w = o.w ?? 58, h = o.h ?? 62, d = o.d ?? 34, old = night(o), ph = o.phase ?? 0, Au = { tint: old ? [0.5, 0.46, 0.44] : [0.95, 0.76, 0.42], vary: 0.1 }, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y0 = y + 8, y1 = y + h, hold = o.swap ? (ph < 0.5 ? 'rose' : 'lantern') : o.empties && ph > 0.5 ? null : o.hold;
    for (const sx of [-1, 1]) G.lathe('metal', x + sx * (w / 2 - 6), z0 + 5, [[5, y], [3, y + 3], [4.4, y + 8]], 7, Au); G.box('metal', x0 - 3, y0 - 2, z0 - 3, x1 + 3, y0 + 4, z1 + 3, { faces: 'FLRT', ...Au });
    for (const px of [x0, x1 - 2.4]) for (const pz of [z0, z1 - 2.4]) G.box('metal', px, y0 + 4, pz, px + 2.4, y1, pz + 2.4, { faces: 'FLR', ...Au });
    const E = { emis: 1, tint: old ? [0.2, 0.26, 0.36] : [0.46, 0.4, 0.3] }, gl = (a, b, c, e) => G.quad4('white', [a, y0 + 6, z0 - 0.4], [b, y0 + 6, z0 - 0.4], [e, y1 - 3, z0 - 0.4], [c, y1 - 3, z0 - 0.4], FWD, E); gl(x0 + 5, x0 + 8, x0 + 15, x0 + 18); gl(x1 - 21, x1 - 19.6, x1 - 11, x1 - 9.6);
    if (hold === 'lantern') { const N = 6, bx = x0 + 2, bw = (w - 4) / N, by = y0 + 4, bh = (y1 - by) / N, zb = z1 - 3, EB = { emis: (p) => { const r = Math.hypot((p[0] - x) / (w * 0.5), (p[1] - (y0 + 20)) / (h * 0.62)), f = Math.exp(-r * r * 2.6); return [0.13 + 0.62 * f, 0.075 + 0.33 * f, 0.045 + 0.1 * f]; } };   // the flame's own round light on the back of the case, dark towards its corners (VERIFY4: it was one flat orange sheet, and the film stands close before it)
      for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) G.quad4('white', [bx + bw * i, by + bh * k, zb], [bx + bw * (i + 1), by + bh * k, zb], [bx + bw * (i + 1), by + bh * (k + 1), zb], [bx + bw * i, by + bh * (k + 1), zb], FWD, EB); }
    else G.quad4('white', [x0 + 2, y0 + 4, z1 - 3], [x1 - 2, y0 + 4, z1 - 3], [x1 - 2, y1, z1 - 3], [x0 + 2, y1, z1 - 3], FWD, { emis: (p) => { const u = Math.abs(p[0] - x) / (w / 2), v = (p[1] - y0) / (h - 8); return (old ? [0.15, 0.2, 0.29] : [0.52, 0.4, 0.25]).map((c) => c * (1.15 - 0.45 * u) * (1.1 - 0.4 * v)); } });   // the light behind the glass (VERIFY2: the case read as a box of dark wood)
    G.quad4('cloth', [x0 + 3, y0 + 4.6, z0 + 2], [x1 - 3, y0 + 4.6, z0 + 2], [x1 - 3, y0 + 7, z1 - 3], [x0 + 3, y0 + 7, z1 - 3], [0, 1, -0.4], { tint: old ? [0.3, 0.1, 0.12] : [0.56, 0.14, 0.13], vary: 0.1, keep: true });
    for (const sx of [-1, 1]) { boss6(G, x + sx * (w / 2 - 1.2), y0 + 1, z0 - 3.2, 3.6, Au); boss6(G, x + sx * (w / 2 - 1.2), y1 - 7, z0 - 0.2, 2.9, Au); }   // MEND 3: cast rosettes of the case's own metal on its posts (they were white paper wheels beside them)
    const la = o.empties ? sm(0, 1, ph) * 1.25 : o.swap ? Math.sin(ph * Math.PI) * 1.1 : 0, L = (u, v) => [u, y1 + 1 + Math.sin(la) * (z1 - v), z1 - Math.cos(la) * (z1 - v)]; for (const [a, b, c, e] of [[x0 - 1, x1 + 1, z0 - 1, z0 + 3], [x0 - 1, x1 + 1, z1 - 3, z1 + 1], [x0 - 1, x0 + 3, z0, z1], [x1 - 3, x1 + 1, z0, z1]]) G.quad4('metal', L(a, c), L(b, c), L(b, e), L(a, e), [0, 0.8, -0.6], { ...Au, keep: true, k: 1.15 });
    { const V = (u, v, up) => { const p = L(u, v); return [p[0], p[1] + Math.cos(la) * up, p[2] + Math.sin(la) * up]; }, gt = old ? [0.13, 0.17, 0.25] : [0.4, 0.33, 0.24]; G.quad4('metal', V(x0 - 2, z0 - 2, -5), V(x1 + 2, z0 - 2, -5), V(x1 + 2, z0 - 2, 1.4), V(x0 - 2, z0 - 2, 1.4), FWD, { ...Au, keep: true, k: 1.3 }); G.quad4('white', V(x0 + 3, z0 + 3, 0.4), V(x1 - 3, z0 + 3, 0.4), V(x1 - 3, z1 - 3, 0.4), V(x0 + 3, z1 - 3, 0.4), [0, 0.8, -0.6], { emis: 1, tint: gt, keep: true }); G.quad4('white', V(x0 + 9, z0 + 4, 0.7), V(x0 + 15, z0 + 4, 0.7), V(x0 + 27, z1 - 4, 0.7), V(x0 + 21, z1 - 4, 0.7), [0, 0.8, -0.6], { emis: 1, tint: gt.map((c) => c * 1.7), keep: true }); const k = V(x, z0 - 2.4, -1.6); G.lathe('metal', k[0], k[2] - 1.6, [[1, k[1] - 3], [3, k[1]], [1, k[1] + 3]], 7, { ...Au, k: 1.4 }); }   // the lid: a rim one can take hold of, a pane with a gleam, a knob
    if (hold === 'rose') {   // MEND 3: a real one: a cut stem with two thorns and its leaves on the cushion, the flower turned to whoever stands before the case
      const L = [1.02, 0.95, 0.9], G1 = { tint: [0.24, 0.34, 0.15], vary: 0, keep: true, L }, S = [[x + 19, y0 + 8.4, z - 6], [x + 8, y0 + 10, z - 9], [x - 3, y0 + 14.5, z - 6.5]]; G.tube('white', S[0], S[1], 0.8, 0.75, 6, G1); G.tube('white', S[1], S[2], 0.75, 0.9, 6, G1);
      for (const [a, s] of [[0.35, 1], [0.8, -1]]) { const q = [lerp(S[0][0], S[1][0], a), lerp(S[0][1], S[1][1], a), S[0][2] - 2]; G.tri('white', [q[0] - 0.8, q[1], q[2]], [q[0] + 0.8, q[1], q[2]], [q[0] + 0.9, q[1] + s * 2.3, q[2]], FWD, { ...G1, tint: [0.4, 0.26, 0.16] }); }
      for (const [bx, by, a, l] of [[9, 10, 0.64, 11], [7, 10.4, 2.19, 10], [13, 9, 3.49, 8]]) { const q = [x + bx, y0 + by, z - 8.6], ca = Math.cos(a), sa = Math.sin(a), T = (u, v, d) => [q[0] + ca * u * l - sa * v * l, q[1] + sa * u * l + ca * v * l, q[2] - d]; for (const s of [-1, 1]) for (const [u0, u1, w0, w1] of [[0, 0.32, 0, 0.27], [0.32, 0.7, 0.27, 0.2], [0.7, 1, 0.2, 0]]) G.quad4('white', T(u0, 0, 1 + u0 * 2), T(u1, 0, 1 + u1 * 2), T(u1, s * w1, 0.2 + u1), T(u0, s * w0, 0.2 + u0), FWD, { ...G1, tint: [0.17, 0.31, 0.13], k: (s > 0 ? 1.15 : 0.78) * (0.85 + 0.3 * u1) }); }   // its leaves, folded along the rib
      for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.5, c = [x - 8, y0 + 18.4, z - 9]; G.tri('white', [c[0] + Math.cos(a - 0.4) * 5, c[1] + Math.sin(a - 0.4) * 5, c[2] + 2], [c[0] + Math.cos(a + 0.4) * 5, c[1] + Math.sin(a + 0.4) * 5, c[2] + 2], [c[0] + Math.cos(a) * 10.8, c[1] + Math.sin(a) * 10.4, c[2] + 1], FWD, { ...G1, k: 0.8 }); }   // sepals behind it
      fineRose(G, x - 8, y0 + 18.6, z - 10, 9.6, [1.02, 0.5, 0.53], L, [-0.1, 0.42, -0.9]);
    }
    if (hold === 'lantern') { const I = { tint: [0.66, 0.52, 0.34], vary: 0, keep: true }; G.lathe('metal', x, z - 2, [[11, y0 + 4], [11, y0 + 7], [8, y0 + 9]], 8, { ...I, cap: true }); for (const [ya, yb, ca, cb] of [[9, 15, [0.72, 0.3, 0.1], [1, 0.78, 0.4]], [15, 20, [1, 0.78, 0.4], [1, 0.9, 0.62]], [20, 27, [1, 0.9, 0.62], [0.7, 0.34, 0.12]]]) G.lathe('white', x, z - 2, [[7 + 0.033 * (ya - 9), y0 + ya], [7 + 0.033 * (yb - 9), y0 + yb]], 8, { emis: (p) => { const t = (p[1] - y0 - ya) / (yb - ya); return [ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t]; }, vary: 0 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; G.tube('metal', [x + Math.cos(a) * 8, y0 + 8, z - 2 + Math.sin(a) * 8], [x + Math.cos(a) * 8, y0 + 28, z - 2 + Math.sin(a) * 8], 0.8, 0.8, 3, I); } G.lathe('metal', x, z - 2, [[11, y0 + 27], [4, y0 + 36], [2, y0 + 40], [0, y0 + 41]], 8, I);
      fx(G).glows.push({ x, y: y0 + 18, z: z - 16, r: 120, c: [1, 0.72, 0.36], flicker: true }); fx(G).pools.push({ x, y: 0, z: z - 70, r: 190, c: [1, 0.66, 0.3], a: 0.45, flicker: true }); }
  },
  /** The side altar of the chapel: a whitewashed block with a linen cloth and a painted niche behind. { w, h, d } */
  sidealtar(G, x, y, z, o = {}) {
    const w = o.w ?? 150, h = o.h ?? 62, d = o.d ?? 52, old = night(o), x0 = x - w / 2, x1 = x0 + w, z0 = z - d / 2, z1 = z + d / 2;
    G.box('trimstone', x0 - 14, y, z0 - 16, x1 + 14, y + 8, z1, { faces: 'FLRT', vary: 0.14 }); G.box('lime', x0, y + 8, z0, x1, y + h - 7, z1, { faces: 'FLR', cell: 60, vary: 0.14, k: old ? 1 : 0.72 }); G.box('trimstone', x0 - 7, y + h - 7, z0 - 7, x1 + 7, y + h, z1, { faces: 'FLRT', vary: 0.12, k: 1.08 });
    const C = old ? [0.44, 0.44, 0.48] : [0.72, 0.67, 0.57]; G.box('white', x0 + 1, y + h, z0 - 10.6, x1 - 1, y + h + 0.9, z1, { faces: 'T', tint: C, vary: 0.06 }); for (let i = 0; i < 32; i++) { const a = lerp(x0 + 1, x1 - 1, i / 32), b = lerp(x0 + 1, x1 - 1, (i + 1) / 32); G.quad4('white', [a, y + h - 2.4, z0 - 12.4], [b, y + h - 2.4, z0 - 12.4], [b, y + h + 0.9, z0 - 10.6], [a, y + h + 0.9, z0 - 10.6], FWD, { tint: C, vary: 0.05, keep: true, k: 1.02 }); G.tri('white', [a, y + h - 2.4, z0 - 12.4], [b, y + h - 2.4, z0 - 12.4], [(a + b) / 2, y + h - (old && hash(i, 9) > 0.7 ? 3 : 5.4), z0 - 12.8], FWD, { tint: C, vary: 0, keep: true, k: 0.9 }); }   // the edge of the linen with its points; the coloured cloth (props9 altarcloth) hangs under it (MEND 3: a second linen in deep folds hung behind the green one and came through it in spikes)
    const pts = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; pts.push([x + Math.cos(a) * w * 0.36, y + h + 62 + Math.sin(a) * 42, z1 - 1]); } G.poly('white', [[x - w * 0.36, y + h, z1 - 1], [x + w * 0.36, y + h, z1 - 1], ...pts], FWD, { tint: old ? [0.13, 0.15, 0.22] : [0.3, 0.36, 0.52], vary: 0.1 });
    for (let i = 0; i < 10; i++) { const p = pts[i], q = pts[i + 1]; G.quad4('trimstone', [p[0], p[1], z1 - 6], [q[0], q[1], z1 - 6], [x + (q[0] - x) * 1.18, q[1] + 6, z1 - 6], [x + (p[0] - x) * 1.18, p[1] + 6, z1 - 6], FWD, { vary: 0.12, keep: true, k: 1.1 }); } for (const s of [-1, 1]) G.box('trimstone', x + s * w * 0.39 - 5, y + h, z1 - 7, x + s * w * 0.39 + 5, y + h + 62, z1, { faces: 'FLR', vary: 0.12 });
    for (let i = 0; i < 9; i++) { const a = 0.3 + 2.5 * i / 8, r = 20 + 14 * (i % 2); G.quad('white', [x + Math.cos(a) * r * 1.3 - 1.1, y + h + 60 + Math.sin(a) * r, z1 - 1.6], [2.2, 0, 0], [0, 2.2, 0], FWD, { emis: 1, tint: old ? [0.24, 0.26, 0.3] : [0.86, 0.7, 0.38] }); }   // painted stars
    shadow(G, x, y, z, w * 0.6, d * 0.8, 0.5);
  },
  /** A low oak pew, seen from behind: w long, 40 high. old = one board gone, grey */
  pew(G, x, y, z, o = {}) {
    const w = o.w ?? 170, h = o.h ?? 42, old = night(o), W = { tint: old ? GREY : OAK, vary: 0.2 }, x0 = x - w / 2, tip = old && o.fallen ? 0.5 : 0;
    for (const u of [0, 0.5, 1]) { const px = x0 + (w - 6) * u; G.box('wood', px, y, z - 9, px + 6, y + h * 0.5, z + 15, { faces: 'FLRT', ...W, k: 0.8 }); G.box('wood', px, y + h * 0.5, z - 9, px + 6, y + h, z - 4, { faces: 'FLRT', ...W, k: 0.9 }); }
    G.box('wood', x0 - 3, y + h * 0.46, z - 8, x0 + w + 3, y + h * 0.54, z + 17, { faces: 'FLRT', ...W }); G.box('wood', x0 - 3, y + h * 0.9, z - 11, x0 + w + 3, y + h, z - 3, { faces: 'FLRT', ...W, k: old ? 1.5 : 1.14 }); if (!tip) G.box('wood', x0, y + h * 0.6, z - 8, x0 + w, y + h * 0.84, z - 5, { faces: 'F', ...W, k: 0.86 });
    shadow(G, x, y, z + 2, w * 0.56, 18, 0.45);
  },

  // ───────── the sick room, the house's things ─────────
  /** A cot: head against the far wall, 58 x 112. lying: true = someone under the sheet. made = drawn smooth. old = grey, straw out of the mattress */
  cot(G, x, y, z, o = {}) {
    const w = o.w ?? 58, d = o.d ?? 112, old = night(o), W = { tint: old ? GREY : OAK, vary: 0.2 }, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, C = old ? [0.36, 0.38, 0.44] : LINEN, B = o.blanket ?? (old ? [0.22, 0.24, 0.3] : [0.52, 0.42, 0.3]);
    for (const [px, pz, ph] of [[x0, z0, 38], [x1 - 5, z0, 38], [x0, z1 - 5, 58], [x1 - 5, z1 - 5, 58]]) G.box('wood', px, y, pz, px + 5, y + ph, pz + 5, { faces: 'FLRT', ...W }); G.box('wood', x0 + 5, y + 12, z0 + 1, x1 - 5, y + 30, z0 + 4, { faces: 'FT', ...W }); G.box('wood', x0 + 5, y + 26, z1 - 4, x1 - 5, y + 54, z1 - 1, { faces: 'FT', ...W });
    for (const px of [x0 + 0.5, x1 - 4.5]) G.box('wood', px, y + 14, z0 + 5, px + 4, y + 22, z1 - 5, { faces: 'FLRT', ...W }); G.box('white', x0 + 4, y + 20, z0 + 5, x1 - 4, y + 30, z1 - 5, { faces: 'FLRT', tint: C, vary: 0.06, k: 0.9 });
    G.box('white', x - 17, y + 30, z1 - 28, x + 17, y + 36, z1 - 9, { faces: 'FLRT', tint: C, vary: 0.05, k: 1.08 });
    const m = 6, H = (f, u) => y + 31.5 + (o.lying ? 9 * Math.exp(-u * u * 5) * (f > 0.1 && f < 0.95 ? 1 : 0.3) : 1.6 * hash(f * 9, u * 5)), P = (i, j) => { const f = i / m, u = -1 + j * 0.5; return [x + u * (w / 2 - 2), Math.abs(u) === 1 ? y + 21 : H(f, u), lerp(z0 + 4, z1 - (o.lying ? 30 : 34), f)]; };
    for (let i = 0; i < m; i++) for (let j = 0; j < 4; j++) G.quad4('white', P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), UP, { tint: o.lying ? C : B, vary: 0.1, keep: true, k: j === 0 || j === 3 ? 0.7 : 1 });
    shadow(G, x, y, z, w * 0.66, d * 0.54, 0.5);
  },
  /** Linen on a rod between two posts (or, hang: true, from above): w wide, h high. rot 90 = it runs along z. torn = tonight's rags */
  linen(G, x, y, z, o = {}) {
    const w = o.w ?? 90, h = o.h ?? 128, old = night(o), q = o.rot ? 1 : 0, a = q ? [x, y + h, z - w / 2] : [x - w / 2, y + h, z], b = q ? [x, y + h, z + w / 2] : [x + w / 2, y + h, z], W = { tint: old ? GREY : OAK, vary: 0.1 };
    G.tube('timber', a, b, 1.6, 1.6, 5, W); if (!o.hang) for (const p of [a, b]) G.tube('timber', [p[0], y, p[2]], [p[0], y + h + 5, p[2]], 2.2, 1.8, 5, W); drape(G, a, b, h * (o.len ?? 0.86), { n: Math.max(5, Math.round(w / 9)), tint: o.tint ?? (old ? ASH : LINEN), torn: o.torn ?? old, seed: Math.round(x + z), sway: o.sway, wind: o.wind ?? (o.sway ? 40 : 7) });   // DRESS (D5): the wind moves its lower edge (o.wind: out of doors 40, in a room a breath)
  },
  /** Bundles for the road: n sacks of cloth, their corners drawn up and knotted. The folds run together to the knot; the side to the window is light, the foot dark */
  bundle(G, x, y, z, o = {}) {
    const n = o.n ?? 3, C = [[0.6, 0.48, 0.34], [0.42, 0.42, 0.5], [0.54, 0.33, 0.27], [0.66, 0.6, 0.48]];
    for (let i = 0; i < n; i++) {
      const r = 14 + 7 * hash(i, x), a = i * 2.3 + hash(x, 2) * 3, px = x + (i ? Math.cos(a) * 26 : 0), pz = z + (i ? Math.sin(a) * 17 : 0), h = r * (1.16 + 0.3 * hash(x, i + 5)), t = i * 1.7 + x, tint = C[(i + Math.round(x)) % 4];
      const T = { tint, vary: 0.1, shade: (qx, qy, qz, N) => { const f = Math.min(1, Math.max(0, (qy - y) / h)), l = Math.max(0, N[1] * 0.6 - N[0] * 0.42 - N[2] * 0.66), g = Math.atan2(qz - pz, qx - px); return (0.5 + 0.72 * l) * (0.66 + 0.34 * Math.min(1, f * 3)) * (1 - 0.34 * f * (0.5 + 0.5 * Math.cos(g * 6 + t))); } };
      G.lathe('cloth', px, pz, [[r * 0.86, y], [r * 1.1, y + h * 0.2], [r * 1.06, y + h * 0.46], [r * 0.78, y + h * 0.7], [r * 0.36, y + h * 0.88], [r * 0.17, y + h]], 12, { ...T, sq: 0.86 });
      G.lathe('cloth', px, pz, [[r * 0.15, y + h * 0.96], [r * 0.27, y + h + r * 0.1], [r * 0.12, y + h + r * 0.24]], 7, { tint, vary: 0.05, k: 0.8 });   // the knot
      for (const s of [-1, 1]) {   // its ears: each a leaf folded along the middle, one half in the light
        const b = [px + s * r * 0.1, y + h + r * 0.1, pz - 2], m = [px + s * r * (0.62 + 0.14 * hash(i, s + 3)), y + h + r * 0.5, pz - 4], c = [px + s * r * 0.34, y + h + r * 0.3, pz - 6];
        G.tri('cloth', b, [px + s * r * 0.3, y + h + r * 0.52, pz - 2], m, FWD, { tint, vary: 0, keep: true, k: 1.05 }); G.tri('cloth', b, c, m, FWD, { tint, vary: 0, keep: true, k: 0.72 });
        G.tri('cloth', b, [px + s * r * 0.44, y + h - r * 0.1, pz - r * 0.5], [px + s * r * 0.2, y + h - r * 0.02, pz - r * 0.36], FWD, { tint, vary: 0, keep: true, k: 0.86 });
      }
      shadow(G, px, y, pz, r * 1.25, r * 0.85, 0.55);
    }
  },
  /** The house's cat, sitting on something at y and looking out of the picture: grey tabby, white bib, muzzle and paws */
  cat(G, x, y, z, o = {}) {
    const s = o.s ?? 1, FUR = [0.4, 0.37, 0.36], WH = [0.74, 0.7, 0.64], lit = (N) => 0.46 + 0.74 * Math.max(0, N[1] * 0.6 - N[0] * 0.4 - N[2] * 0.68);
    const F = { tint: FUR, vary: 0.05, shade: (qx, qy, qz, N) => lit(N) * (Math.sin((qy - y) / s * 1.15 + Math.abs(qx - x) / s * 0.5) > 0.45 ? 0.68 : 1) }, V = { tint: WH, vary: 0, shade: (qx, qy, qz, N) => lit(N) }, at = (r, h) => r.map(([a, b]) => [a * s, y + b * s]), hx = x - 1 * s;
    G.lathe('white', x, z, at([[8.4, 0], [9.8, 4], [9, 10], [6.4, 16], [4.6, 20], [3.4, 23]]), 12, { ...F, sq: 0.94 });                                   // haunches and back
    G.lathe('white', hx + 0.6 * s, z - 4.6 * s, at([[1.8, 5], [3.4, 9], [3.6, 14], [2.6, 18.4], [0, 20.6]]), 8, V);                                          // bib
    for (const q of [-1, 1]) { const lx = hx + q * 2.5 * s; G.tube('white', [lx, y + 12 * s, z - 5.4 * s], [lx + q * 0.3 * s, y + 1.6 * s, z - 8.6 * s], 1.9 * s, 1.5 * s, 6, F); G.lathe('white', lx + q * 0.3 * s, z - 9.4 * s, at([[1.7, 0], [2, 1], [1.2, 2.2], [0, 2.6]]), 7, { ...V, sq: 1.3 }); }   // forelegs, paws
    G.lathe('white', hx, z - 3.4 * s, at([[0, 20], [3.3, 21], [5.2, 23.6], [5.4, 26], [4.3, 28.6], [2.2, 30.2], [0, 30.7]]), 10, { ...F, sq: 0.92 }); G.lathe('white', hx, z - 7.7 * s, at([[0, 22], [1.9, 22.7], [2.1, 24], [1.1, 25.2], [0, 25.4]]), 7, V);   // head, muzzle
    for (const q of [-1, 1]) {   // ears, eyes
      G.tri('white', [hx + q * 1.4 * s, y + 29 * s, z - 4 * s], [hx + q * 5.2 * s, y + 27.2 * s, z - 3.6 * s], [hx + q * 4.7 * s, y + 34 * s, z - 3 * s], FWD, { tint: FUR, vary: 0, keep: true, k: q < 0 ? 1 : 0.72 }); G.tri('white', [hx + q * 2.2 * s, y + 29 * s, z - 4.4 * s], [hx + q * 4.5 * s, y + 28 * s, z - 4 * s], [hx + q * 4.4 * s, y + 32.4 * s, z - 3.4 * s], FWD, { tint: [0.6, 0.42, 0.38], vary: 0, keep: true, k: 0.7 });
      G.quad('white', [hx + q * 2.1 * s - 0.65 * s, y + 25.3 * s, z - 8.3 * s], [1.3 * s, 0, 0], [0, 1.1 * s, 0], FWD, { emis: 1, tint: [0.5, 0.46, 0.16] }); G.quad('white', [hx + q * 2.1 * s - 0.2 * s, y + 25.3 * s, z - 8.5 * s], [0.4 * s, 0, 0], [0, 1.1 * s, 0], FWD, { emis: 1, tint: [0.03, 0.03, 0.03] });
    }
    G.tri('white', [hx - 0.6 * s, y + 24.6 * s, z - 10 * s], [hx + 0.6 * s, y + 24.6 * s, z - 10 * s], [hx, y + 23.8 * s, z - 10 * s], FWD, { tint: [0.6, 0.36, 0.34], vary: 0, keep: true });
    let p = [x + 7 * s, y + 2 * s, z]; for (const q of [[x + 13 * s, y + 1.8 * s, z - 4 * s], [x + 12.6 * s, y + 1.7 * s, z - 9.4 * s], [x + 7 * s, y + 1.6 * s, z - 12.4 * s], [x + 3 * s, y + 1.5 * s, z - 12.6 * s]]) { G.tube('white', p, q, 2 * s, 1.8 * s, 6, F); p = q; }   // the tail laid round
    shadow(G, x, y, z - 2 * s, 11 * s, 8 * s, 0.4);
  },
  /** The long table: w long, 52 high, benches on both long sides, bowls bowls along it, bread, two candles. bare: no benches. */
  longtable(G, x, y, z, o = {}) {
    const w = o.w ?? 700, h = o.h ?? 52, d = o.d ?? 64, old = night(o), W = { tint: old ? GREY : OAK, vary: 0.2 }, x0 = x - w / 2, x1 = x0 + w, n = o.bowls ?? 8;
    for (let i = 0; i < 3; i++) G.box('wood', x0, y + h - 6, z - d / 2 + d * i / 3 + 0.6, x1, y + h, z - d / 2 + d * (i + 1) / 3 - 0.6, { faces: 'FLRT', ...W, k: 0.9 + 0.2 * hash(i, 3) }); for (let i = 0; i < 4; i++) { const px = x0 + 26 + (w - 60) * i / 3; G.box('wood', px, y, z - d / 2 + 8, px + 9, y + h - 6, z + d / 2 - 8, { faces: 'FLR', ...W, k: 0.75 }); }
    if (!o.bare) for (const s of [-1, 1]) { const bz = z + s * (d / 2 + 26); G.box('wood', x0 + 20, y + 24, bz - 10, x1 - 20, y + 29, bz + 10, { faces: 'FLRT', ...W }); for (let i = 0; i < 3; i++) { const px = x0 + 50 + (w - 110) * i / 2; G.box('wood', px, y, bz - 8, px + 6, y + 24, bz + 8, { faces: 'FLR', ...W, k: 0.75 }); } }
    for (let i = 0; i < n; i++) { const bx = x0 + 50 + (w - 100) * i / (n - 1), bz = z + (i % 2 ? 14 : -14), T = { tint: old ? [0.5, 0.52, 0.58] : [0.72, 0.5, 0.36], vary: 0.1 }; G.lathe('white', bx, bz, [[4, y + h], [8, y + h + 3], [10.6, y + h + 8], [9.6, y + h + 8.4], [8, y + h + 5.4]], 11, { ...T, keep: true }); if (!old) { const pt = Array.from({ length: 10 }, (_, k) => [bx + Math.cos(k * 0.6283) * 8.6, y + h + 6, bz + Math.sin(k * 0.6283) * 8.6]); G.poly('white', pt.reverse(), UP, { tint: [0.78, 0.58, 0.3], vary: 0, keep: true }); } }
    if (!old) for (const u of [0.24, 0.5, 0.76]) { G.lathe('straw', x0 + w * u, z + 2, [[13, y + h], [15, y + h + 5], [9, y + h + 11], [0, y + h + 12]], 9, { tint: [0.86, 0.6, 0.36], sq: 0.7, vary: 0.2 }); candleOn(G, x0 + w * u + 34, y + h, z + 4, 16, true); }
    shadow(G, x, y, z, w * 0.52, d * 0.9, 0.5);
  },
  /** The bell that holds the valley: a dark bronze bell between two whitewashed piers under an oak beam. state: 'dead' = no rope, a bare iron eye; 'rope' = 1697, a new rope; 'hung' = tonight after her whip has been tied to it */
  /** o.only: 'frame' = the stone and the beam (baked with the room) · 'bell' = the bell alone (a changing part of move 'ring': it swings); state 'dead' (tonight: green with a hundred years, no rope) · 'rope' (1697); phase 1 = its rope is in somebody's hands (game/rope.js draws it) */
  anchorbell(G, x, y, z, o = {}) {
    const h = o.h ?? 172, w = o.w ?? 104, st = o.state ?? 'dead', old = st !== 'rope', S = { vary: 0.14 }, W = { tint: old ? GREY : OAK, vary: 0.16 }, by = y + h - 30, sheen = (px, py, pz, n) => { const a = Math.max(0, n[0] * 0.5 + n[1] * 0.34 - n[2] * 0.8), b = Math.max(0, -n[0] * 0.86 + n[1] * 0.1 - n[2] * 0.5); return 0.62 + 0.36 * a + (old ? 0.5 : 1.15) * a ** 9 + (old ? 0.16 : 0.3) * b ** 6; }, B = { tint: old ? [0.5, 0.58, 0.53] : [1.12, 0.8, 0.42], vary: old ? 0.2 : 0.06, shade: sheen };
    if (o.only !== 'bell') { for (const s of [-1, 1]) { const px = x + s * w / 2; G.box('trimstone', px - 13, y, z - 14, px + 13, y + 14, z + 14, { faces: 'FLRT', ...S }); G.box('trimstone', px - 9, y + 14, z - 10, px + 9, y + h, z + 10, { faces: 'FLRT', ...S }); G.box('trimstone', px - 12, y + h, z - 13, px + 12, y + h + 7, z + 13, { faces: 'FLRT', ...S, k: 1.1 }); }
      G.box('timber', x - w / 2 - 6, y + h - 22, z - 8, x + w / 2 + 6, y + h - 8, z + 8, { faces: 'FLRTB', ...W }); shadow(G, x, y, z, w * 0.6, 22, 0.5); if (o.only === 'frame') return; }
    G.lathe('metal', x, z, [[33, by - 66], [31, by - 62], [27.6, by - 55], [25, by - 47], [21.6, by - 32], [19.4, by - 20], [17.6, by - 13], [14.4, by - 7], [9.5, by - 3], [4, by], [4, by + 8]], 20, B); G.lathe('metal', x, z, [[20.2, by - 25], [21.4, by - 23.4], [20, by - 21.8]], 20, { ...B, k: 1.2 }); G.lathe('metal', x, z, [[34, by - 68], [35, by - 65], [33, by - 60]], 20, { ...B, k: 1.2 }); G.lathe('metal', x, z, [[25, by - 47.5], [26.4, by - 45.6], [24.6, by - 43.8]], 20, { ...B, k: 1.2 }); G.lathe('metal', x, z, [[0, by - 80], [5, by - 75], [3, by - 68]], 8, { tint: IRON, vary: 0 });
    const I = { tint: old ? RUST : IRON, vary: 0, keep: true }; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, b = (i + 1) / 8 * 6.283; G.tube('metal', [x + Math.cos(a) * 5, by - 86 + Math.sin(a) * 5, z - 3], [x + Math.cos(b) * 5, by - 86 + Math.sin(b) * 5, z - 3], 1.4, 1.4, 4, I); }
    if (st === 'rope' && (o.phase ?? 0) < 0.5) { let p = [x, by - 90, z - 3]; for (let k = 0; k < 5; k++) { const q = [x + Math.sin(k * 1.3) * 3, by - 90 - (k + 1) * 9, z - 3]; G.tube('straw', p, q, 2, 2, 5, { tint: [0.86, 0.72, 0.48], vary: 0.1 }); p = q; } }
  },
  /** The broken edge of a floor that runs along z (the pit lies on dir's side: 1 = east, -1 = west): tongues of tiles hang over it, joists stick out below. { d (length along z), mat } The side wall of the pit is drawn with it, dep deep */
  pitedge(G, x, y, z, o = {}) {
    const d = o.d ?? 300, dir = o.dir ?? 1, n = Math.round(d / 22), sd = o.seed ?? 5, mat = o.mat ?? 'quarry', N = dir > 0 ? EAST : WEST, dep = o.dep ?? 230, W = (i) => (6 + 24 * vnoise(i * 0.55 + sd, 2.2) + 10 * hash(i, sd)) * (i === 0 || i === n ? 0.5 : 1);
    for (let i = 0; i < n; i++) { const a = z + d * i / n, b = z + d * (i + 1) / n, wa = W(i), wb = W(i + 1); G.quad4(mat, [x - dir * 8, y + 0.6, a], [x - dir * 8, y + 0.6, b], [x + dir * wb, y - wb * 0.1, b], [x + dir * wa, y - wa * 0.1, a], UP, { ua: SX, va: SZ, vary: 0.16, keep: true, mul: [[1, 1, 1], [1, 1, 1], [0.6, 0.6, 0.64], [0.6, 0.6, 0.64]] });
      G.quad4('stone', [x + dir * wa, y - wa * 0.1, a], [x + dir * wb, y - wb * 0.1, b], [x + dir * wb * 0.5, y - 16, b], [x + dir * wa * 0.5, y - 16, a], N, { ua: SZ, va: SY, vary: 0.2, keep: true, k: 0.6 }); }
    const m = 4; for (let j = 0; j < m; j++) G.quad4('stone', [x, y - 14 - (dep - 14) * (j + 1) / m, z], [x, y - 14 - (dep - 14) * (j + 1) / m, z + d], [x, y - 14 - (dep - 14) * j / m, z + d], [x, y - 14 - (dep - 14) * j / m, z], N, { ua: SZ, va: SY, vary: 0.2, k: 0.72 - 0.6 * j / m, keep: true });
    for (let i = 0; i < 5; i++) { const bz = z + d * (i + 0.5) / 5, L = 34 + 60 * hash(i, sd); G.tube('timber', [x - dir * 4, y - 20, bz], [x + dir * L, y - 26 - 24 * hash(sd, i), bz + 8 * (hash(i, 9) - 0.5)], 6.5, 5, 5, { tint: [0.62, 0.55, 0.54], vary: 0.2, keep: true }); }
  },
  /** A small hand mirror hung on a wall (it breaks: a jar of its own to the rules); cracked: true = the tall cracked one */
  smallmirror(G, x, y, z, o = {}) {
    const w = o.w ?? 34, h = o.h ?? 46, y0 = y + (o.y0 ?? 84), F = { tint: night(o) ? [0.4, 0.38, 0.42] : [0.66, 0.52, 0.42], vary: 0.1 }, x0 = x - w / 2; G.box('timber', x0 - 4, y0 - 4, z - 5, x0 + w + 4, y0 + h + 4, z, { faces: 'FLRT', ...F }); G.quad4('white', [x0, y0, z - 5.4], [x0 + w, y0, z - 5.4], [x0 + w, y0 + h, z - 5.4], [x0, y0 + h, z - 5.4], FWD, { emis: (p) => { const f = (p[1] - y0) / h; return [0.1 + 0.16 * f, 0.13 + 0.2 * f, 0.18 + 0.28 * f]; } });
    if (o.cracked) { const c = [x + w * 0.1, y0 + h * 0.6]; for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, R = Math.min(w * 0.6, h * 0.5) * (0.6 + 0.6 * hash(i, 2)), q = [Math.max(x0, Math.min(x0 + w, c[0] + Math.cos(a) * R)), Math.max(y0, Math.min(y0 + h, c[1] + Math.sin(a) * R * 1.4))]; G.tri('white', [c[0], c[1], z - 5.8], [q[0], q[1], z - 5.8], [q[0] + 1.6, q[1] + 1.6, z - 5.8], FWD, { emis: 1, tint: [0.66, 0.74, 0.86], keep: true }); } }
  },
  /** The bar and the leaf that shuts the mirror room's doorway, along z like `sidedoor` but of iron: phase 0 = shut, 1 = open, flat against the wall behind it (`deg`; at a right angle it stood before him and before the camera of the bride's last talk); flip as in ironleaves */
  irondoor(G, x, y, z, o = {}) {
    const w = o.w ?? 140, h = o.h ?? 176, f = sm(0, 1, o.phase ?? 0), th = (o.flip ? 1 - f : f) * (o.deg ?? 175) * Math.PI / 180, P = turn(x, z + w / 2 - 1, -Math.PI / 2 + th); ironLeaf(G, P, y + 2, w - 2, h - 4, night(o), true, { back: true });
  },
});
