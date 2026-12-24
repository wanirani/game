// env kit - things seen from close by, built again (MEND 2, 2026-12-23; docs/v2/ENV_KIT.md 27.14): the market stall, the tied hay, the well, the farm cart, the trader's goods, the horse trough, the burnt heap, the bench and the grindstone. Same shape as props12.js. Loaded by build.js.
// The generated models of these read as crumpled paper from close by (a stall beside the woman who keeps it, the well of the square); the hay read as gold bars. All keep their footprint, so nobody walks another way (build.js HAND).
import { hash, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { GEN_ALIAS } from './props3.js';

const UP = [0, 1, 0], DOWN = [0, -1, 0], FWD = [0, 0, -1];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => a + (b - a) * t;

/** a squared stick from a to b (post, rail, rafter): hw = half its width, hd = half its depth */
function stick(G, a, b, hw, hd, o) {
  const ax = norm(sub(b, a)), e1 = Math.abs(ax[2]) > 0.8 ? [1, 0, 0] : norm(cross([0, 0, 1], ax)), e2 = cross(ax, e1), P = (p, i, j) => [0, 1, 2].map((k) => p[k] + e1[k] * hw * i + e2[k] * hd * j);
  for (const [i0, j0, i1, j1, n] of [[-1, -1, 1, -1, e2.map((v) => -v)], [1, 1, -1, 1, e2], [1, -1, 1, 1, e1], [-1, 1, -1, -1, e1.map((v) => -v)]]) G.quad4('wood', P(a, i0, j0), P(a, i1, j1), P(b, i1, j1), P(b, i0, j0), n, { ...o, keep: n[2] < 0.62 });
}
/** a small round thing (apple, turnip, onion): m sides, only what can be seen of it. sq = flatter */
function ball(G, x, y, z, r, tint, whole = false, sq = 0.9, cap = null) {
  const m = 6, rows = whole ? [[0.35, -0.95], [0.98, -0.2], [0.78, 0.62], [0, 1]] : [[1, -0.25], [0.78, 0.6], [0, 1]], g = (whole ? [0.42, 0.74, 1, 1.14] : [0.46, 0.94, 1.14]).map((v, j, a) => cap && j >= a.length - 2 ? cap.map((c) => c * v) : [v, v, v]), a0 = hash(x, z) * 6, P = (i, j) => { const a = a0 + i / m * 6.2832, q = rows[j]; return [x + Math.cos(a) * r * q[0], y + r * sq * q[1], z + Math.sin(a) * r * q[0]]; };
  const N = (i, j) => { const a = a0 + i / m * 6.2832, q = rows[j]; return norm([Math.cos(a) * q[0], q[1], Math.sin(a) * q[0]]); }, o = { tint, vary: 0, keep: true };
  for (let i = 0; i < m; i++) { if (Math.sin(a0 + (i + 0.5) / m * 6.2832) > 0.7) continue; for (let j = 0; j + 1 < rows.length; j++) { const n = N(i + 0.5, j); if (rows[j + 1][0]) G.quad4('white', P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), n, { ...o, ns: [N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1)], mul: [g[j], g[j], g[j + 1], g[j + 1]] }); else G.tri('white', P(i, j), P(i + 1, j), P(i, j + 1), UP, { ...o, ns: [N(i, j), N(i + 1, j), UP], mul: [g[j], g[j], g[j + 1]] }); } }
}

/** a round body with as many sides as it is given (geo.js lathe rounds everything up): smooth, only what can be seen. sq = its depth / its width; lean(t) = how far its middle goes aside at the height t 0..1; o.fold = soft folds of a sack */
function blob(G, mat, cx, cz, prof, m, o, sq = 1, lean = null, hh = 1, y0 = 0) {
  const fo = o.fold ?? 0, R = (i, j) => prof[j][0] * (1 + (fo ? fo * Math.sin(i * 2.4 + j * 1.3 + (o.sd ?? 0)) : 0)), P = (i, j) => { const a = i / m * 6.2832 + 0.3, r = R(i % m, j); return [cx + (lean ? lean(Math.max(0, (prof[j][1] - y0) / hh)) : 0) + Math.cos(a) * r, prof[j][1], cz + Math.sin(a) * r * sq]; };
  const N = (i, j) => { const a = i / m * 6.2832 + 0.3, p = prof[Math.max(0, j - 1)], q = prof[Math.min(prof.length - 1, j + 1)], dy = q[1] - p[1] || 1e-3, s = Math.atan2(p[0] - q[0], dy), c = Math.cos(s); return norm([Math.cos(a) * c, Math.sin(s), Math.sin(a) * c / sq]); };
  for (let i = 0; i < m; i++) { if (Math.sin((i + 0.5) / m * 6.2832 + 0.3) > 0.62) continue; for (let j = 0; j + 1 < prof.length; j++) { const f = (v) => { const t = fo ? 0.9 + 0.16 * Math.sin(v * 2.4 + j * 1.3 + (o.sd ?? 0)) : 1; return [t, t, t]; }; G.quad4(mat, P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1), N(i + 0.5, j), { ...o, keep: true, ns: [N(i + 1, j), N(i, j), N(i, j + 1), N(i + 1, j + 1)], mul: fo ? [f(i + 1), f(i), f(i), f(i + 1)] : undefined }); } }
}
/** a pole of m sides from a to b, without the sides nobody sees */
function tubeN(G, mat, a, b, ra, rb, m, o) { G.tube(mat, a, b, ra, rb, m, { ...o }); }

/** a place and a direction on a thing that is turned by o.rot (the way baked.js turns its models): P(along, up, across), V the same without the place */
const turned = (x, y, z, rot = 0) => { const c = Math.cos(rot), s = Math.sin(rot); return [(u, v, w) => [x + c * u + s * w, y + v, z - s * u + c * w], (a, b, d) => [c * a + s * d, b, -s * a + c * d]]; };
/** a box on such a thing; the faces nobody can see are left out by the writer */
function boxAt(G, mat, [P, V], u0, u1, v0, v1, w0, w1, o = {}) {
  G.quad4(mat, P(u0, v0, w0), P(u1, v0, w0), P(u1, v1, w0), P(u0, v1, w0), V(0, 0, -1), o); G.quad4(mat, P(u1, v0, w1), P(u0, v0, w1), P(u0, v1, w1), P(u1, v1, w1), V(0, 0, 1), o); G.quad4(mat, P(u0, v0, w1), P(u0, v0, w0), P(u0, v1, w0), P(u0, v1, w1), V(-1, 0, 0), o); G.quad4(mat, P(u1, v0, w0), P(u1, v0, w1), P(u1, v1, w1), P(u1, v1, w0), V(1, 0, 0), o);
  G.quad4(mat, P(u0, v1, w0), P(u1, v1, w0), P(u1, v1, w1), P(u0, v1, w1), V(0, 1, 0), { ...o, k: (o.k ?? 1) * 1.06 });
}
/** a sack tied with cord. r = its width, h = its height */
function sackAt(G, x, y, z, r, h, tint, lean = 0, sd = 1) {
  const u = (t) => y + h * t; blob(G, 'cloth', x, z, [[r * 0.94, u(0)], [r * 1.1, u(0.24)], [r * 1.02, u(0.5)], [r * 0.66, u(0.74)], [r * 0.2, u(0.85)], [r * 0.4, u(1)]], 9, { tint, vary: 0.2, k: 0.98, fold: 0.1, sd }, 0.86, (t) => lean * t * t, h, y);
  blob(G, 'white', x + lean * 0.72, z, [[r * 0.27, u(0.835)], [r * 0.27, u(0.875)]], 6, { tint: [0.42, 0.3, 0.18], vary: 0 }, 0.86);
}

Object.assign(PROPS, {
  /**
   * The harvest market's stall: a counter of loose boards on a boarded front with a linen cloth over its edge, four posts that do not stand quite straight, a striped cloth roof that sags between
   * its rafters and ends in scallops, and what is sold: apples in a basket, turnips in a tilted crate, loaves, cheeses (one cut), a jug, a pumpkin, a string of onions and herbs under the roof.
   * { w (default 150), c1, c2 (the two stripes), seed }. About 900 triangles.
   */
  stall(G, x, y, z, o = {}) {
    const w = (o.w ?? 150) * 0.94, sd = o.seed ?? Math.round(x) % 97, x0 = x - w / 2, x1 = x + w / 2, zf = z - 23, zb = z + 23, H = (i, j = 0) => hash(sd + i * 1.7, j * 2.3 + 1), c1 = o.c1 ?? [[0.72, 0.24, 0.18], [0.3, 0.44, 0.5], [0.66, 0.46, 0.18]][Math.round(x / 400) % 3], c2 = o.c2 ?? [0.92, 0.84, 0.68];
    const W = { tint: [0.92, 0.78, 0.64], vary: 0.22 }, D = { tint: [0.7, 0.58, 0.48], vary: 0.22 };
    G.shade = (px, py) => 0.55 + 0.45 * Math.min(1, (py - y) / 26);
    // the front: boards with gaps and the dark behind them, and the two ends
    G.quad('wood', [x0 + 6, y, zf + 5], [w - 12, 0, 0], [0, 43, 0], FWD, { ...D, k: 0.34, vary: 0 });
    for (let i = 0; i < 3; i++) { const a = y + 4 + i * 13.4, s = (H(i) - 0.5) * 2.2, e = 1.5 * H(i, 4); G.quad4('wood', [x0 + 5 - e, a, zf + 3.4], [x1 - 5, a + s, zf + 3.4], [x1 - 5, a + s + 11.6, zf + 3.4], [x0 + 5 - e, a + 11.6, zf + 3.4], FWD, { ...W, k: 0.84 + 0.2 * H(i, 2) }); }
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const px = s < 0 ? x0 + 5 : x1 - 5, a = y + 3 + i * 20.5; G.quad(`wood`, s < 0 ? [px, a, zb - 4] : [px, a, zf + 4], [0, 0, s < 0 ? -(zb - zf - 8) : zb - zf - 8], [0, 18.6, 0], [s, 0, 0], { ...W, k: 0.76 + 0.2 * H(i + 5, s) }); }
    G.shade = null;
    // the counter: three loose boards of different length
    const yT = y + 47.4;
    for (let i = 0; i < 3; i++) { const za = zf - 2.5 + i * 16.6, a = x0 - 1 - 4 * H(i, 7), b = x1 + 1 + 4 * H(i, 8), t = yT - 0.7 * H(i, 9); G.box('wood', a, t - 3.6, za, b, t, za + 15.8, { faces: i ? 'LRT' : 'FLRT', ...W, k: 1 + 0.14 * H(i, 3), cell: 0 }); }
    // the posts, the rails, three rafters
    const E = y + 105, B = y + 129, post = [[x0 + 2.5, zf + 1, E + 2], [x1 - 2.5, zf + 1, E + 2], [x0 + 2.5, zb - 2, B - 6], [x1 - 2.5, zb - 2, B - 6]];
    post.forEach(([px, pz, py], i) => { G.shade = (qx, qy) => 0.5 + 0.5 * Math.min(1, (qy - y) / 30); stick(G, [px + (H(i, 11) - 0.5) * 2, y, pz], [px + (H(i, 12) - 0.5) * 3, py, pz], 2.7, 2.7, { ...W, k: 0.9 }); G.shade = null; });
    stick(G, [x0 - 5, E - 1.4, zf - 5.6], [x1 + 5, E - 1.4, zf - 5.6], 1.7, 1.7, W); stick(G, [x0 - 4, E - 3, zf + 1], [x1 + 4, E - 3, zf + 1], 1.7, 1.7, { ...D, k: 0.8 });
    // the cloth roof: stripes, a sag between the rafters, scallops along the front and the two ends
    const n = 10, X0 = x0 - 6, X1 = x1 + 6, Zf = zf - 8.5, Zb = zb + 2, roof = (u, v) => { const r = Math.abs(Math.sin(u * Math.PI * 2)), s = Math.sin(v * Math.PI); return [mix(X0, X1, u), mix(E + 2.4, B + 2.5, v) - 4.6 * r * s - 1.6 * s + 0.7 * Math.sin(u * 23 + sd), mix(Zf, Zb, v)]; };
    const rn = (u, v) => { const e = 0.02, a = sub(roof(Math.min(1, u + e), v), roof(Math.max(0, u - e), v)), b = sub(roof(u, Math.min(1, v + e)), roof(u, Math.max(0, v - e))); const q = norm(cross(b, a)); return q[1] < 0 ? q.map((t) => -t) : q; };
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n, c = i % 2 ? c1 : c2, T = { tint: c, vary: 0.2, keep: true }, dirt = 0.9 + 0.12 * H(i, 20);
      for (let j = 0; j < 2; j++) { const a = j / 2, b = (j + 1) / 2; G.quad4('cloth', roof(u0, a), roof(u1, a), roof(u1, b), roof(u0, b), rn((u0 + u1) / 2, (a + b) / 2), { ...T, k: dirt * 1.06, ns: [rn(u0, a), rn(u1, a), rn(u1, b), rn(u0, b)] }); }
      const p = roof(u0, 0), q = roof(u1, 0), L = 7.5 + 1.5 * H(i, 21), sw = 1.2 * Math.sin(i * 1.9 + sd), m = [(p[0] + q[0]) / 2, 0, Zf - 1.6 - sw], lo = (t, k, zz) => [mix(p[0], q[0], t), mix(p[1], q[1], t) - k, zz];
      const s = [lo(0.04, L * 0.72, m[2]), lo(0.26, L * 1.22, m[2] - 0.5), lo(0.5, L * 1.42, m[2] - 0.7), lo(0.74, L * 1.22, m[2] - 0.5), lo(0.96, L * 0.72, m[2])], hi = [1.04, 1.04, 1.04], me = [0.86, 0.86, 0.86], lw = [0.7, 0.68, 0.68];
      G.quad4('cloth', s[0], s[4], q, p, FWD, { ...T, vary: 0, mul: [me, me, hi, hi] }); for (let k = 1; k + 1 < 5; k++) G.tri('cloth', s[0], s[k], s[k + 1], FWD, { ...T, vary: 0, mul: [me, lw, k === 3 ? me : lw] });
    }
    for (let i = 0; i < 5; i++) { const u0 = i / 5, u1 = (i + 1) / 5, d = (p) => [p[0], p[1] - 0.6, p[2]]; G.quad4('cloth', d(roof(u0, 1)), d(roof(u1, 1)), d(roof(u1, 0)), d(roof(u0, 0)), DOWN, { tint: [0.62, 0.5, 0.4], k: 0.62, vary: 0.1, keep: true }); }
    for (const s of [0, 1]) for (let i = 0; i < 3; i++) { const a = roof(s, i / 3), b = roof(s, (i + 1) / 3), m = [(a[0] + b[0]) / 2 + (s ? 1 : -1), (a[1] + b[1]) / 2 - 9, (a[2] + b[2]) / 2], c = i % 2 ? c1 : c2; G.tri('cloth', s ? a : b, s ? b : a, m, [s ? 1 : -1, 0, 0], { tint: c, vary: 0, k: 0.82, keep: true }); }
    { const a = roof(0.62, 0.36), b = roof(0.7, 0.36), c = roof(0.71, 0.66), d = roof(0.615, 0.64), up = (p) => [p[0], p[1] + 0.5, p[2] - 0.2]; G.quad4('cloth', up(a), up(b), up(c), up(d), rn(0.66, 0.5), { tint: [0.7, 0.6, 0.44], vary: 0.1, keep: true }); }   // a patch
    // the linen over the counter's edge: folds and an uneven hem
    { const a = x0 + 12, L = w * 0.6, m = 9, f = (i) => a + L * i / m, zz = (i, t) => zf - 3.2 - t * (0.9 + 1.5 * Math.sin(i * 2.05 + sd)), h = (i) => 17 + 2.6 * Math.sin(i * 0.8 + sd) + (i % 3 ? 0 : 1.2);
      for (let i = 0; i < m; i++) { const nx = 0.42 * Math.cos((i + 0.5) * 2.05 + sd), k0 = 0.84 + 0.18 * Math.sin(i * 2.05 + sd), k1 = 0.84 + 0.18 * Math.sin((i + 1) * 2.05 + sd), v = (k) => [k, k, k], P = (j, t) => [f(j), yT + 0.35 - h(j) * t, zz(j, t)]; G.quad4('cloth', P(i, 0.8), P(i + 1, 0.8), P(i + 1, 0), P(i, 0), norm([nx, 0, -1]), { tint: [0.94, 0.88, 0.76], vary: 0, mul: [v(k0), v(k1), v(1.04), v(1.04)] }); G.quad4('cloth', P(i, 1), P(i + 1, 1), P(i + 1, 0.8), P(i, 0.8), norm([nx, 0, -1]), { tint: c1, vary: 0, mul: [v(k0 * 0.9), v(k1 * 0.9), v(k0), v(k1)] }); }
      G.quad('cloth', [a, yT + 0.4, zf - 3.2], [L, 0, 0], [0, 0, 17], UP, { tint: [0.94, 0.88, 0.76], vary: 0.12 }); }
    // what is sold. From left to right: apples, loaves, cheeses, turnips, a pumpkin; a jug behind
    const T = yT + 0.5, bx = x0 + 19, bz = z - 6;
    G.lathe('straw', bx, bz, [[9.4, T], [11.6, T + 4], [12.8, T + 8.6], [13.4, T + 9]], 12, { flat: true, vary: 0.3, tint: [0.62, 0.5, 0.36], shade: (px, py) => 0.62 + 0.42 * ((py - T) / 9) }); G.lathe('straw', bx, bz, [[13.9, T + 7.6], [13.9, T + 9.8]], 12, { flat: true, vary: 0.2, tint: [0.72, 0.58, 0.42] });
    for (let i = 0; i < 8; i++) { const a = i * 2.4 + sd, r = i < 6 ? 8.2 : 3.2, c = [[0.52, 0.12, 0.09], [0.6, 0.22, 0.1], [0.5, 0.46, 0.18]][(H(i, 30) * 2.6) | 0]; ball(G, bx + Math.cos(a) * r, T + 10 + (i < 6 ? 0 : 3.6), bz + Math.sin(a) * r, 3.7 + 0.5 * H(i, 31), c); }
    for (const [dx, dz, dy, r, k] of [[-7, 5, 0, 8.6, 0.94], [6.5, -5, 0, 8.2, 1.06], [0, 1, 6.6, 7.8, 1]]) { const lx = x - 19 + dx, lz = z - 2 + dz, ly = T + dy; G.lathe('white', lx, lz, [[r * 0.8, ly], [r, ly + 3], [r * 0.74, ly + 6.4], [0, ly + 8.2]], 12, { sq: 0.7, tint: [0.6, 0.36, 0.18], vary: 0, k, shade: (px, py, pz) => (0.5 + 0.66 * (py - ly) / 8) * (0.88 + 0.26 * vnoise(px / 2.8, pz / 2.8)) }); G.quad4('white', [lx - r * 0.42, ly + 7, lz - r * 0.2], [lx - r * 0.3, ly + 6.9, lz - r * 0.3], [lx + r * 0.42, ly + 7, lz - r * 0.04], [lx + r * 0.3, ly + 7.3, lz + r * 0.06], UP, { tint: [0.84, 0.7, 0.5], vary: 0, keep: true }); }
    for (const [dx, dz, dy, r, k] of [[0, 4, 0, 9, 1], [2, 2, 5.6, 8, 1.06]]) { const lx = x + 11 + dx, lz = z + dz, ly = T + dy; G.lathe('white', lx, lz, [[r, ly], [r + 0.7, ly + 2.8], [r, ly + 5.4]], 12, { tint: [0.68, 0.5, 0.22], capTint: [0.76, 0.6, 0.32], cap: true, vary: 0, k, shade: (px, py) => 0.7 + 0.34 * (py - ly) / 5.4 }); }
    { const c = [x + 13, T, z - 12], A = [c[0] - 6, c[1], c[2] - 1], B2 = [c[0] + 6.5, c[1], c[2] - 2.5], C = [c[0] + 1, c[1], c[2] + 7], u = (p) => [p[0], p[1] + 5, p[2]], o2 = { vary: 0, keep: true }; G.quad4('white', A, B2, u(B2), u(A), norm([-0.12, 0, -1]), { ...o2, tint: [0.84, 0.72, 0.44] }); G.tri('white', u(A), u(B2), u(C), UP, { ...o2, tint: [0.86, 0.74, 0.46] }); G.quad4('white', B2, C, u(C), u(B2), norm([1, 0, 0.5]), { ...o2, tint: [0.68, 0.5, 0.22] }); }   // the piece that was cut
    { const cx = x + 38, cw = 15, cz0 = z - 17, cz1 = z + 9, t0 = T, t1 = T + 7.5, R = { ...W, tint: [1.0, 0.84, 0.66] }, hh = 6.4;   // a crate that leans towards the buyer
      G.quad4('wood', [cx - cw, t0, cz0], [cx + cw, t0, cz0], [cx + cw, t0 + hh, cz0], [cx - cw, t0 + hh, cz0], FWD, R); G.quad4('wood', [cx - cw, t0 + hh - 2.4, cz0 + 1.2], [cx + cw, t0 + hh - 2.4, cz0 + 1.2], [cx + cw, t1 + hh - 2.4, cz1], [cx - cw, t1 + hh - 2.4, cz1], norm([0, 1, -0.3]), { ...D, k: 0.5 });
      for (const s of [-1, 1]) { const a = [cx + s * cw, t0, cz0], b = [cx + s * cw, t0, cz1], c = [cx + s * cw, t1 + hh, cz1], d = [cx + s * cw, t0 + hh, cz0]; if (s > 0) G.quad4('wood', a, b, c, d, [1, 0, 0], { ...R, k: 0.86 }); else G.quad4('wood', b, a, d, c, [-1, 0, 0], { ...R, k: 0.86 }); }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const g = H(i * 3 + j, 40), px = cx - 9.4 + i * 9.4 + (g - 0.5) * 1.6, pz = cz0 + 5.5 + j * 7.6, py = mix(t0, t1, (pz - cz0) / (cz1 - cz0)) + hh - 0.6 + g; ball(G, px, py, pz, 4.4, [0.78, 0.72, 0.6], false, 0.84, [0.66, 0.42, 0.56]); G.quad4('white', [px - 1, py + 3.2, pz], [px + 1, py + 3.2, pz], [px + 2.6 + g * 3, py + 5.6, pz - 2.4], [px - 3 + g * 3, py + 5.2, pz - 2.8], norm([0, 1, -0.6]), { tint: [0.26, 0.36, 0.15], vary: 0, keep: true }); } }
    { const px = x1 - 10, pz = z + 6, r = 9.6, m = 7, rows = [[0.62, 0], [1, 0.42], [0.9, 0.9], [0.22, 1.16]], P = (i, j) => { const a = i / (2 * m) * 6.2832 + sd, q = r * rows[j][0] * (i % 2 ? 0.88 : 1); return [px + Math.cos(a) * q, T + r * rows[j][1], pz + Math.sin(a) * q]; };
      for (let i = 0; i < 2 * m; i++) { const a = (i + 0.5) / (2 * m) * 6.2832 + sd; if (Math.sin(a) > 0.55) continue; for (let j = 0; j < 3; j++) { const up = [-0.2, 0.3, 0.85][j], q = 1 - Math.abs(up) * 0.5, A = i % 2 ? [0.66, 0.66, 0.66] : [1.05, 1.05, 1.05], B1 = i % 2 ? [1.05, 1.05, 1.05] : [0.66, 0.66, 0.66]; G.quad4('white', P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), norm([Math.cos(a) * q, up, Math.sin(a) * q]), { tint: [0.66, 0.35, 0.13], vary: 0, keep: true, mul: [A, B1, B1, A] }); } }
      G.tube('white', [px, T + r * 1.1, pz], [px + 2.4, T + r * 1.6, pz - 1], 1.7, 1.1, 5, { keep: true, tint: [0.4, 0.38, 0.22], vary: 0 }); }
    G.lathe('white', x + 27, z + 16, [[4.8, T], [7.6, T + 7], [3.9, T + 15], [4.8, T + 20]], 10, { tint: [0.5, 0.32, 0.24], vary: 0, shade: (px, py) => 0.7 + 0.36 * (py - T) / 20 });
    // under the roof: a string of onions, two bundles of herbs
    { const hx = x0 + 15, hz = zf + 1, top = E - 4; for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; ball(G, hx + s * 2.3, top - 5 - i * 4.1, hz - 1.6 + s * 0.4, 3.1, i % 3 ? [0.62, 0.38, 0.2] : [0.48, 0.18, 0.22]); } G.quad('white', [hx - 0.5, top - 4, hz - 1.6], [1, 0, 0], [0, 5, 0], FWD, { tint: [0.6, 0.5, 0.34], vary: 0 }); }
    for (const [u, c] of [[0.6, [0.36, 0.42, 0.24]], [0.78, [0.5, 0.42, 0.44]]]) { const hx = mix(x0, x1, u), hz = zf, top = E - 4.4; for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.24, L = 15 + 4 * H(i, u * 9), ex = hx + Math.sin(a) * L; G.quad4('white', [ex - 1.5, top - L * 0.92, hz - 1 - (i % 2)], [ex + 1.5, top - L, hz - 1 - (i % 2)], [hx + 1, top, hz - 0.6], [hx - 1, top, hz - 0.6], FWD, { tint: c.map((v) => v * (0.8 + 0.4 * H(i, 3))), vary: 0, keep: true }); } }
    (G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] })).shadows.push({ x, y, z: z - 4, rx: w * 0.64, rz: 44, a: 0.55 });
  },

  /** Three trusses of hay, tied twice with straw rope: no edge of them is straight, the ends show the cut stalks, loose stalks stand out. Same place and size as before. { h (of all, default 62) } */
  hay(G, x, y, z, o = {}) {
    const h = (o.h ?? 62) * 0.5, w = h * 1.9, d = h * 1.25, sec = [[-0.5, 0.05], [-0.52, 0.72], [-0.36, 0.98], [0.34, 1], [0.5, 0.8]];   // the outline seen from the end: front low, front high, edge, top, back
    const truss = (cx, by, cz, k, sd) => {
      const st = [[-0.5, 0.95], [-0.26, 0.97], [0, 1.05], [0.26, 0.97], [0.5, 0.95]], P = (i, j) => { const [u, f] = st[i], [b, a] = sec[j], q = hash(sd + i * 3.1, j * 1.7) - 0.5; return [cx + u * w + q * 1.6, by + Math.max(0.2, a * h * (a > 0.5 ? f : 1) + q * 1.8), cz + b * d * f + q * 1.6]; };
      const O = { k, vary: 0.3, tint: [0.74, 0.69, 0.55], shade: (px, py) => 0.62 + 0.38 * Math.min(1, (py - by) / (h * 0.5)), rot: false };
      for (let i = 0; i + 1 < st.length; i++) for (let j = 0; j + 1 < sec.length; j++) { const n = [[0, 0.05, -1], [0, 0.6, -0.8], [0, 1, -0.05], [0, 0.8, 0.6]][j]; G.quad4('straw', P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), n, { ...O, uo: hash(i, sd), vo: hash(j, sd + 2), keep: true }); }
      for (const e of [0, 4]) { const c = [0, 1, 2, 3, 4].map((j) => P(e, j)), g = [cx + (e ? 0.515 : -0.515) * w, by + h * 0.46, cz], low = P(e, 4); low[1] = by + 0.2; const R = [...c, low]; for (let j = 0; j < R.length; j++) { const a = R[j], b = R[(j + 1) % R.length]; G.tri('straw', e ? a : b, e ? b : a, g, [e ? 1 : -1, 0.1, 0], { ...O, k: k * 0.72, tint: [0.66, 0.58, 0.43], keep: true }); } }
      for (const i of [1, 3]) for (let j = 0; j + 1 < 4; j++) { const a = P(i, j), b = P(i, j + 1), n = [[0, 0.05, -1], [0, 0.6, -0.8], [0, 1, 0]][j], f = (p, s) => [p[0] + s * 1.1, p[1] + n[1] * 0.7, p[2] + n[2] * 0.7]; G.quad4('cloth', f(a, -1), f(a, 1), f(b, 1), f(b, -1), n, { tint: [0.56, 0.4, 0.22], vary: 0, keep: true, k: 0.9 }); }
      for (let i = 0; i < 5; i++) { const q = hash(sd + i, 7), u = (hash(i, sd + 4) - 0.5) * 0.96, a = [cx + u * w, by + h * (0.97 + 0.02 * q), cz - d * 0.34], s = (q - 0.5) * 12; G.tri('straw', [a[0] - 0.8, a[1], a[2]], [a[0] + 0.8, a[1], a[2]], [a[0] + s, a[1] + 4 + 4 * q, a[2] - 4 - 3 * q], [0, 0.4, -0.9], { tint: [0.9, 0.8, 0.58], vary: 0, k, keep: true }); }
    };
    truss(x - w * 0.52, y, z, 0.96, 1 + Math.round(x) % 13); truss(x + w * 0.52, y, z + 2, 0.9, 5 + Math.round(x) % 11); truss(x + 2, y + h * 0.97, z + 1, 1.02, 9 + Math.round(x) % 7);
    (G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] })).shadows.push({ x, y, z, rx: w * 1.25, rz: d * 0.9, a: 0.5 });
  },

  /**
   * The well of the village: three courses of single stones with open joints, a ring of worn coping slabs, black water with a gleam deep in it, two oak posts on stone shoes with knee braces, a windlass
   * with its rope and an iron crank, a bucket that hangs over the mouth, and a small roof of split shingles with moss on them. { h (default 132), seed }. About 560 triangles.
   */
  well(G, x, y, z, o = {}) {
    const h = o.h ?? 132, sd = o.seed ?? Math.round(x) % 89, q = 0.76, H = (i, j = 0) => hash(sd + i * 1.9, j * 2.7 + 2), A = (r, a, yy) => [x + Math.cos(a) * r, yy, z + Math.sin(a) * r * q], out = (a) => norm([Math.cos(a), 0, Math.sin(a) / q]), TAU = Math.PI * 2;
    const S = { vary: 0.1, keep: true }, m = 13, K = (v) => [v, v, v];
    // the curb: behind the joints it is dark; every stone is a face of its own, lighter at its upper edge
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; if (Math.sin((a + b) / 2) > 0.6) continue; G.quad4('stone', A(35.4, b, y), A(35.4, a, y), A(35.4, a, y + 37), A(35.4, b, y + 37), out((a + b) / 2), { vary: 0, keep: true, tint: [0.2, 0.19, 0.2] }); }
    for (let c = 0; c < 3; c++) for (let i = 0; i < m; i++) {
      const w = 0.2 * (H(i, c) - 0.5), a = (i + c * 0.5 + w * 0.5) / m * TAU + 0.022, b = (i + 1 + c * 0.5 + 0.2 * (H(i + 1 < m ? i + 1 : 0, c) - 0.5) * 0.5) / m * TAU - 0.022, am = (a + b) / 2; if (Math.sin(am) > 0.56) continue;
      const r = 37 + 1.7 * H(i, c + 3) + (2 - c) * 0.7, y0 = y + c * 12.2 + 0.7, y1 = y0 + 11.1 - 0.5 * H(i, c + 9), k = 0.82 + 0.36 * H(i, c + 6), ao = c === 0 ? 0.6 : 0.84, wet = c === 0 && H(i, 14) > 0.4 ? [0.72, 0.86, 0.6] : H(i, c + 17) > 0.8 ? [0.86, 0.92, 0.74] : [1, 0.98, 0.96];
      G.quad4('stone', A(r, b, y0), A(r, a, y0), A(r - 0.7, a, y1), A(r - 0.7, b, y1), out(am), { ...S, k, tint: [0.98 * wet[0], 0.96 * wet[1], 1.0 * wet[2]], ns: [out(b), out(a), norm([out(a)[0], 0.5, out(a)[2]]), norm([out(b)[0], 0.5, out(b)[2]])], uo: H(i, c + 20), vo: H(c, i + 5), mul: [K(ao), K(ao), K(1.12), K(1.12)] });
    }
    // the inside: what is seen of its far wall, then the water with one gleam
    for (let i = 0; i < 9; i++) for (let c = 0; c < 2; c++) { const a = (0.02 + i * 0.107 + (c ? 0.05 : 0)) * Math.PI, b = Math.min(Math.PI, a + 0.1 * Math.PI), am = (a + b) / 2, t = c ? 0.42 : 0.16, u = c ? 0.86 : 0.4; G.quad4('stone', A(27.6, a, y + 13 + c * 12.4), A(27.6, b, y + 13 + c * 12.4), A(27.6, b, y + 24.8 + c * 12.4), A(27.6, a, y + 24.8 + c * 12.4), out(am).map((v) => -v), { ...S, k: 0.8 + 0.3 * H(i, c + 30), tint: [0.8, 0.86, 0.8], mul: [K(t), K(t), K(u), K(u)] }); }
    { const P = []; for (let i = 0; i < 10; i++) P.push(A(28.4, i / 10 * TAU, y + 13)); G.poly('white', P, UP, { tint: [0.03, 0.045, 0.07], vary: 0, keep: true }); G.quad4('white', [x - 13, y + 13.4, z + 9], [x + 4, y + 13.4, z + 7], [x + 8, y + 13.4, z + 10.4], [x - 9, y + 13.4, z + 12.6], UP, { tint: [0.2, 0.26, 0.36], vary: 0, keep: true }); }
    // the coping: slabs, no two at the same height
    for (let i = 0; i < 11; i++) {
      const a = (i + 0.14 * (H(i, 40) - 0.5)) / 11 * TAU + 0.02, b = (i + 1 + 0.14 * (H((i + 1) % 11, 40) - 0.5)) / 11 * TAU - 0.02, am = (a + b) / 2, r1 = 41 + 1.4 * H(i, 41), r0 = 27.4 - 1.2 * H(i, 42), t = y + 42.6 + 1.3 * H(i, 43), k = 0.94 + 0.26 * H(i, 44), T = { ...S, k, tint: H(i, 45) > 0.72 ? [0.94, 1.0, 0.82] : [1.08, 1.05, 1.06] };
      G.quad4('trimstone', A(r1 - 1.2, b, t), A(r1 - 1.2, a, t), A(r0, a, t - 0.3), A(r0, b, t - 0.3), UP, { ...T, ua: [1, 0, 0], va: [0, 0, 1], uo: H(i, 46), vo: H(i, 47) });
      if (Math.sin(am) < 0.56) { G.quad4('trimstone', A(r1, b, y + 36.6), A(r1, a, y + 36.6), A(r1, a, t - 1.2), A(r1, b, t - 1.2), out(am), { ...T, k: k * 0.92, mul: [K(0.7), K(0.7), K(1), K(1)] }); G.quad4('trimstone', A(r1, b, t - 1.2), A(r1, a, t - 1.2), A(r1 - 1.2, a, t), A(r1 - 1.2, b, t), norm([out(am)[0], 1, out(am)[2]]), { ...T, k: k * 1.12, vary: 0 }); }
      if (Math.sin(am) > -0.15) G.quad4('trimstone', A(r0, a, y + 36.6), A(r0, b, y + 36.6), A(r0, b, t - 0.3), A(r0, a, t - 0.3), out(am).map((v) => -v), { ...T, k: k * 0.7 });
      if (Math.sin(am) < 0.3) for (const e of [a - 0.02]) G.quad4('stone', A(r1 - 2, e + 0.03, t - 1.4), A(r1 - 2, e - 0.03, t - 1.4), A(r0, e - 0.04, t - 1.6), A(r0, e + 0.04, t - 1.6), UP, { vary: 0, keep: true, tint: [0.22, 0.21, 0.22] });
    }
    // posts on their shoes, the braces, the beam under the eaves
    const W = { tint: [0.86, 0.7, 0.56], vary: 0.2 }, E = y + h * 0.735, B = y + h, px = 45, zf = z - 27;
    for (const s of [-1, 1]) {
      G.box('trimstone', x + s * px - 6.4, y, z - 6.4, x + s * px + 6.4, y + 7.5, z + 6.4, { faces: 'FLRT', k: 0.82, vary: 0.1 }); G.shade = (a, b) => 0.62 + 0.38 * Math.min(1, (b - y - 6) / 34); stick(G, [x + s * px, y + 7, z], [x + s * (px - 0.8), E + 9, z], 4.1, 4.1, { ...W, k: 0.96 + 0.1 * s }); G.shade = null;
      stick(G, [x + s * (px - 1), E - 17, z - 1], [x + s * (px - 14), E + 1.5, z - 1], 2.2, 2.2, { ...W, k: 0.86 }); stick(G, [x + s * (px - 0.5), E - 1, z], [x + s * (px - 0.5), E + 1, zf + 4], 2.6, 2.4, { ...W, k: 0.8 });
    }
    stick(G, [x - 53, E - 0.6, zf + 3], [x + 53, E - 0.6, zf + 3], 2.4, 2.4, { ...W, k: 0.92 });
    // the windlass: barrel, five turns of rope, iron pins, the crank with its worn handle
    const yw = y + 73, M = { tint: [0.5, 0.52, 0.58], vary: 0 };
    tubeN(G, 'wood', [x - px + 4, yw, z], [x + px - 4, yw, z], 4.9, 4.9, 8, { ...W, k: 1.05 }); for (let i = 0; i < 5; i++) tubeN(G, 'white', [x - 13.6 + i * 3.1, yw, z], [x - 10.8 + i * 3.1, yw, z], 6.2, 6.2, 7, { tint: i % 2 ? [0.6, 0.5, 0.34] : [0.72, 0.61, 0.43], vary: 0 });
    tubeN(G, 'white', [x + px + 3, yw, z], [x + px + 11, yw, z], 1.5, 1.5, 5, M); stick(G, [x + px + 10, yw + 1.5, z], [x + px + 10.6, yw - 13.5, z - 6], 1.5, 1.1, { tint: [0.42, 0.44, 0.5], vary: 0 }); tubeN(G, 'wood', [x + px + 10, yw - 13, z - 6], [x + px + 21, yw - 13.4, z - 6], 2, 1.7, 6, { ...W, k: 1.2 });
    // the rope and the bucket over the mouth
    { const bx = x - 9, bz = z - 5, b0 = y + 45.5, b1 = b0 + 13, R = { tint: [0.66, 0.56, 0.39], vary: 0 }; tubeN(G, 'white', [bx, b1 + 8, bz], [bx + 0.6, yw - 3, bz], 0.9, 0.9, 4, R);
      blob(G, 'wood', bx, bz, [[5.8, b0], [7.2, b1]], 9, { ...W, k: 1.08 }, 1); for (const [yy, r] of [[b0 + 2.2, 6.4], [b1 - 3.4, 7.3]]) blob(G, 'white', bx, bz, [[r, yy], [r + 0.15, yy + 1.7]], 9, M, 1); { const P = []; for (let i = 0; i < 8; i++) P.push([bx + Math.cos(i / 8 * TAU) * 6.5, b1 - 1.6, bz + Math.sin(i / 8 * TAU) * 6.5]); G.poly('white', P, UP, { tint: [0.05, 0.07, 0.1], vary: 0, keep: true }); }
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, b = (i + 1) / 9 * TAU; if (Math.sin((a + b) / 2) < -0.1) continue; const Q = (r, t, yy) => [bx + Math.cos(t) * r, yy, bz + Math.sin(t) * r]; G.quad4('wood', Q(6.6, a, b1 - 2), Q(6.6, b, b1 - 2), Q(7.2, b, b1), Q(7.2, a, b1), [-Math.cos((a + b) / 2), 0.3, -Math.sin((a + b) / 2)], { ...W, k: 0.7, keep: true }); }
      for (const s of [-1, 1]) stick(G, [bx + s * 7, b1 - 0.5, bz], [bx + s * 0.6, b1 + 8.6, bz], 0.65, 0.65, { tint: [0.4, 0.42, 0.48], vary: 0 }); }
    // the roof: five rows of split shingles, each its own piece; bargeboards, the ridge; under it a dark face for low cameras
    const hw = 54, zr = z - 1.5, rows = 5, slope = (t) => [mix(E - 2.2, B - 1, t), mix(zf - 5.5, zr, t)], N = norm([0, zr - zf + 5.5, -(B - E + 1.2)]);
    G.quad4('darkwood', [x - hw + 3, E - 4, zf - 4], [x + hw - 3, E - 4, zf - 4], [x + hw - 3, B - 3, zr], [x - hw + 3, B - 3, zr], N, { k: 0.4, vary: 0, keep: true }); G.quad4('darkwood', [x + hw - 3, E - 4, z + 27], [x - hw + 3, E - 4, z + 27], [x - hw + 3, B - 3, zr], [x + hw - 3, B - 3, zr], norm([0, 0.6, 0.8]), { k: 0.6, vary: 0, keep: true });
    for (let r = rows - 1; r >= 0; r--) { let u = -hw - 2 * H(r, 50); const t0 = r / rows - 0.012, t1 = (r + 1) / rows + 0.045; for (let i = 0; u < hw - 3; i++) {
      const w = 9.4 + 6.2 * H(i, r + 51), u1 = Math.min(hw + 1.5 * H(r, 52), u + w), j = 0.045 * (H(i, r + 57) - 0.5), a = slope(Math.max(-0.03, t0 + j)), b = slope(Math.min(1, t1)), l = 1.9 + 0.8 * H(i, r + 63), g = H(i, r + 69), moss = g > 0.84 ? [0.8, 0.86, 0.62] : g < 0.2 ? [0.76, 0.7, 0.66] : [0.98, 0.93, 0.9], low = g > 0.6 && r < 3 ? [0.86, 1.06, 0.7] : K(1.12), k = 0.8 + 0.42 * H(i, r + 75), T = { tint: [0.92 * moss[0], 0.84 * moss[1], 0.78 * moss[2]], vary: 0, k, keep: true };
      const p = [x + u + 0.35, a[0] + l * N[1], a[1] + l * N[2]], c = [x + u1 - 0.35, a[0] + (l + 0.5 * (g - 0.5)) * N[1], a[1] + l * N[2]], d = [x + u1 - 0.35, b[0] + 0.3, b[1]], e = [x + u + 0.35, b[0] + 0.3, b[1]];
      G.quad4('wood', p, c, d, e, N, { ...T, ua: norm(sub(e, p)), va: [1, 0, 0], uo: H(i, r + 81), vo: H(i, r + 87), mul: [low, low, K(0.6), K(0.6)] }); G.quad4('wood', [p[0], p[1] - 2.1, p[2] + 0.5], [c[0], c[1] - 2.1, c[2] + 0.5], c, p, norm([0, -0.2, -1]), { ...T, k: k * 0.5 }); u = u1; } }
    for (const s of [-1, 1]) { const a = slope(-0.06), b = slope(1); stick(G, [x + s * hw, a[0] + 0.6, a[1]], [x + s * hw, b[0] + 2, b[1]], 1.7, 2.6, { ...W, k: 1.0 }); G.tri('darkwood', [x + s * (hw - 2), E - 4, zf - 3], [x + s * (hw - 2), E - 4, z + 25], [x + s * (hw - 2), B - 3, zr], [s, 0, 0], { k: 0.8, keep: true }); }
    stick(G, [x - hw - 3, B + 0.6, zr], [x + hw + 3, B + 0.2, zr], 2.6, 2.4, { ...W, k: 1.12 });
    // the stone people stand on, and grass where no foot goes
    G.box('trimstone', x - 19, y, z - 44, x + 15, y + 3.4, z - 31, { faces: 'FLRT', k: 0.98, vary: 0.2 });
    for (let i = 0; i < 9; i++) { const a = (1.03 + 0.94 * H(i, 92)) * Math.PI; if (Math.abs(Math.cos(a)) < 0.45) continue; const g = A(40 + 2 * H(i, 93), a, y), s = (H(i, 94) - 0.5) * 5, L = 5 + 5 * H(i, 95); G.tri('white', [g[0] - 1.1, y, g[2]], [g[0] + 1.1, y, g[2]], [g[0] + s, y + L, g[2] - 2], [0, 0.5, -0.86], { tint: [0.24, 0.3, 0.13], vary: 0, keep: true, k: 0.8 + 0.5 * H(i, 96) }); }
    (G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] })).shadows.push({ x, y, z, rx: 62, rz: 45, a: 0.6 });
  },

  /**
   * A farm cart that somebody has unhitched: it leans on its shafts. Bed of loose boards between stakes, one wheel towards us with felloes, spokes, a hub and an iron tyre, the far wheel behind it, and what it carries:
   * three sacks tied with cord, a basket of turnips, straw. { h (default 104, the size of all), seed }. About 640 triangles.
   */
  cart(G, x, y, z, o = {}) {
    const sd = o.seed ?? Math.round(x) % 83; x -= 18 * (o.h ?? 104) / 104;   // (12-24: with its shafts it reached 64 to the left and 100 to the right of its place, while what stops the hero lies evenly about it)
    const f = (o.h ?? 104) / 104, H = (i, j = 0) => hash(sd + i * 1.7, j * 2.9 + 4), K = (v) => [v, v, v], R = 28 * f, ax = x - 22 * f, ay = y + R + 1.4, th = -0.115, cs = Math.cos(th), sn = Math.sin(th);
    const P = (px, py, pz) => { const a = px * f + (x - ax), b = py * f - R; return [ax + a * cs - b * sn, ay + a * sn + b * cs, z + pz * f]; }, V = (a, b, c) => [a * cs - b * sn, a * sn + b * cs, c], W = { tint: [0.92, 0.75, 0.58], vary: 0.2 }, D = { tint: [0.72, 0.57, 0.45], vary: 0.2 };   // P: a place on the cart (origin: the ground under its middle), leaning
    const L0 = -64, L1 = 38, zf = -25, zb = 25, by = 37;
    // the bed: what is seen of its floor, the inner sides, then the boards of the near side between their stakes
    G.quad4('wood', P(L0, by, zf), P(L1, by, zf), P(L1, by, zb), P(L0, by, zb), V(0, 1, 0), { ...D, k: 0.62, keep: true }); G.quad4('wood', P(L0, by, zb), P(L1, by, zb), P(L1, by + 20, zb + 3), P(L0, by + 20, zb + 3), FWD, { ...W, k: 0.66, keep: true });
    for (let i = 0; i < 2; i++) { const a = by - 5 + i * 13.2, b = a + 11.4 + 0.6 * H(i, 1), s = (H(i, 2) - 0.5) * 1.6, w = (t) => zf - 1.6 - t * 0.12; G.quad4('wood', P(L0 - 2 * H(i, 3), a, w(a - by)), P(L1 + 2 * H(i, 4), a + s, w(a - by)), P(L1 + 2 * H(i, 4), b + s, w(b - by)), P(L0 - 2 * H(i, 3), b, w(b - by)), FWD, { ...W, k: 0.86 + 0.24 * H(i, 5), mul: [K(0.78), K(0.78), K(1.06), K(1.06)] }); G.quad4('wood', P(L0 - 2 * H(i, 3), b, w(b - by)), P(L1 + 2 * H(i, 4), b + s, w(b - by)), P(L1, b + s, w(b - by) + 2.8), P(L0, b, w(b - by) + 2.8), V(0, 1, 0), { ...W, k: 1.1 }); }
    for (const e of [L0, L1]) { const s = e < 0 ? -1 : 1; for (let i = 0; i < 2; i++) { const a = by - 4 + i * 11.6, q0 = P(e, a, s < 0 ? zb : zf), q1 = P(e, a, s < 0 ? zf : zb), q2 = P(e + s, a + 10.6, s < 0 ? zf : zb), q3 = P(e + s, a + 10.6, s < 0 ? zb : zf); G.quad4('wood', q0, q1, q2, q3, V(s, 0, 0), { ...W, k: 0.72 + 0.2 * H(i, 6 + e), keep: true }); } G.quad4('wood', P(e - s * 2.4, by + 18.4, zf), P(e + s, by + 18.4, zf), P(e + s, by + 18.4, zb), P(e - s * 2.4, by + 18.4, zb), V(0, 1, 0), { ...W, k: 1.05, keep: true }); }
    for (const [i, u] of [[0, L0 + 7], [1, -24], [2, 8], [3, L1 - 6]]) { const t = by + 23 + 4 * H(i, 9); stick(G, P(u, by - 8, zf - 2.6), P(u + 1.4 * (H(i, 10) - 0.5), t, zf - 6.4), 2 * f, 1.5 * f, { ...W, k: 1.02 }); stick(G, P(u, by + 8, zb + 1), P(u, t - 1, zb + 4.6), 2 * f, 1.5 * f, { ...D, k: 0.8 }); }
    // under it: the two long beams that run on as shafts to the ground, the axle, a cross piece
    for (const q of [zf + 7, zb - 7]) { tubeN(G, 'wood', P(L0 + 3, by - 6, q), P(L1 + 1, by - 6.5, q), 3 * f, 3.1 * f, 5, { ...D, k: 0.84 }); tubeN(G, 'wood', P(L1 + 1, by - 6.5, q), P(L1 + 63, by - 16, q * 0.84), 3.1 * f, 2.1 * f, 6, { ...W, k: 0.94 }); }
    stick(G, P(L1 + 22, by - 7.6, zf + 8), P(L1 + 22, by - 7.6, zb - 8), 1.7 * f, 1.7 * f, W);
    tubeN(G, 'wood', [ax, ay, z - 30 * f], [ax, ay, z + 28 * f], 3 * f, 3 * f, 6, { ...D, k: 0.7 });
    // the wheels: felloes (front, tread, inner side), iron tyre, spokes that taper, the hub
    const wheel = (wz, near) => {
      const n = near ? 20 : 10, r1 = R, r2 = R * 0.94, r3 = R * 0.79, w = 4.2 * f, a0 = 0.13, Q = (r, a, dz) => [ax + Math.cos(a) * r, ay + Math.sin(a) * r, wz + dz], o0 = { vary: 0.14, keep: true, tint: [0.88, 0.7, 0.54], k: near ? 1 : 0.5 }, iron = { vary: 0, keep: true, tint: [0.27, 0.26, 0.28], k: near ? 1 : 0.5 };
      for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.2832, b = a0 + (i + 1) / n * 6.2832, am = (a + b) / 2, lit = 0.86 + 0.2 * Math.sin(am), jo = near && i % 3 === 0 ? 0.62 : 1;
        G.quad4('wood', Q(r3, a, 0), Q(r2, a, 0), Q(r2, b, 0), Q(r3, b, 0), FWD, { ...o0, mul: [K(lit * jo), K(lit * jo), K(lit), K(lit)] }); if (near) G.quad4('white', Q(r2, a, 0), Q(r1, a, 0), Q(r1, b, 0), Q(r2, b, 0), FWD, { ...iron, k: 0.9 * lit });
        if (Math.sin(am) > 0.05) G.quad4('white', Q(r1, b, 0), Q(r1, a, 0), Q(r1, a, w), Q(r1, b, w), [Math.cos(am), Math.sin(am), 0], iron); else if (near && Math.sin(am) < -0.2) G.quad4('wood', Q(r3, a, 0), Q(r3, b, 0), Q(r3, b, w), Q(r3, a, w), [-Math.cos(am), -Math.sin(am), 0], { ...o0, k: 0.8 }); }
      const sp = near ? 10 : 6; for (let i = 0; i < sp; i++) { const a = a0 + 0.2 + i / sp * 6.2832, c = Math.cos(a), s = Math.sin(a), g = (r, hw, dz) => [ax + c * r - s * hw, ay + s * r + c * hw, wz + 1.2 * f + dz], h0 = 2.3 * f, h1 = 1.6 * f; G.quad4('wood', g(4 * f, -h0, 0), g(r3 + 0.5, -h1, 0), g(r3 + 0.5, h1, 0), g(4 * f, h0, 0), FWD, { ...o0, k: o0.k * (0.9 + 0.2 * H(i, 20)) }); if (near) { const u = c >= 0 ? 1 : -1; G.quad4('wood', g(4 * f, h0 * u, 0), g(r3, h1 * u, 0), g(r3, h1 * u, 2.4 * f), g(4 * f, h0 * u, 2.4 * f), [-s * u, c * u, 0], { ...o0, k: 1.1 }); } }
      if (near) { const ring = (r, dz) => { const L = []; for (let i = 0; i < 9; i++) L.push(Q(r, i / 9 * 6.2832, dz)); return L; }, A = ring(6.6 * f, 1), B = ring(5.2 * f, -5.4 * f), C = ring(2.3 * f, -5.6 * f); for (let i = 0; i < 9; i++) { const j = (i + 1) % 9, am = (i + 0.5) / 9 * 6.2832, n0 = norm([Math.cos(am), Math.sin(am), -0.3]); if (Math.sin(am) > -0.75) G.quad4('wood', A[i], A[j], B[j], B[i], n0, { ...o0, k: 0.94 }); G.quad4('wood', C[i], B[i], B[j], C[j], FWD, { ...o0, k: 0.8 }); } G.poly('white', C.map((p) => [p[0], p[1], p[2] - 0.6]), FWD, { ...iron, k: 1.2 }); }
    };
    wheel(z + 27 * f, false); wheel(z - 33 * f, true);
    // the load
    const sack = (sx, sz, r, hh, tint, lean, i) => { const b = P(sx, by, sz); sackAt(G, b[0], b[1], b[2], r * f, hh * f, tint, lean * f, sd + i * 3); };
    sack(-47, 5, 14.5, 32, [0.62, 0.54, 0.41], -5, 1); sack(-19, 8, 15.5, 35, [0.54, 0.47, 0.37], 4, 2); sack(-33, -9, 13.5, 27, [0.68, 0.6, 0.46], 2.5, 3);
    { const c = P(17, by, -1), g = 14 * f, t = c[1] + 13 * f; blob(G, 'straw', c[0], c[2], [[g * 0.8, c[1] - 2], [g, c[1] + 8 * f], [g * 1.08, t]], 10, { tint: [0.6, 0.48, 0.34], vary: 0.3 }, 0.9); blob(G, 'straw', c[0], c[2], [[g * 1.13, t - 2 * f], [g * 1.13, t + 1.2 * f]], 10, { tint: [0.74, 0.6, 0.42], vary: 0.2 }, 0.9);
      for (let i = 0; i < 6; i++) { const a = i * 1.257 + sd, r = (i < 5 ? 8.4 : 0.6) * f; ball(G, c[0] + Math.cos(a) * r, t + (i < 5 ? 1.2 : 5.4) * f, c[2] + Math.sin(a) * r * 0.9, (4.7 + 0.8 * H(i, 31)) * f, [0.66, 0.6, 0.5], false, 0.86, [0.44, 0.3, 0.38]); } }
    for (let i = 0; i < 12; i++) { const u = L0 + 16 + (L1 - L0 - 30) * H(i, 33), c = P(u, by + 20, zf - (i % 3 ? -3 : 3.4)), s = (H(i, 36) - 0.5) * 12 * f, L = (5 + 7 * H(i, 37)) * f; G.tri('straw', [c[0] - 1, c[1] - 3, c[2]], [c[0] + 1, c[1] - 3, c[2]], [c[0] + s, c[1] + L * (i % 3 ? 0.7 : -0.8), c[2] - 6 * f], [0, 0.4, -0.9], { tint: [0.72, 0.62, 0.42], vary: 0, keep: true }); }
    (G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] })).shadows.push({ x: x - 8 * f, y, z, rx: 78 * f, rz: 44 * f, a: 0.55 });
  },

  /** The horse trough of the square: cut from one stone, its rim worn hollow where the halters rubbed, black-green water, moss along the foot, two bedding stones, an iron ring. Long along x at rot 0. { h 44, rot }. About 90 triangles. */
  trough(G, x, y, z, o = {}) {
    const f = (o.h ?? 44) / 44, F = turned(x, y, z, o.rot ?? 0), [P0, V] = F, P = (u, v, w) => P0(u * f, v * f, w * f), sd = Math.round(x) % 71, H = (i, j = 0) => hash(sd + i * 1.9, j * 2.3 + 6), K = (v) => [v, v, v], n = 5, L = 65, W = 25, T = { vary: 0.16, keep: false, tint: [0.96, 0.98, 0.94] };
    for (const u of [-40, 40]) boxAt(G, 'trimstone', [P, V], u - 11, u + 11, 0, 8, -W + 2, W - 2, { k: 0.66, vary: 0.1 });
    const top = (i, w) => 43 - 1.8 * H(i, w > 0 ? 2 : 3) - (i === 2 || i === 3 ? 2.2 * H(i, 9) : 0), U = (i, r) => mix(-r, r, i / n), side = (w) => { const s = w < 0 ? -1 : 1; for (let i = 0; i < n; i++) { const a = U(i, L - 2), b = U(i + 1, L - 2), a1 = U(i, L), b1 = U(i + 1, L), q = [P(a, 6, s * (W - 2)), P(b, 6, s * (W - 2)), P(b1, top(i + 1, s), s * W), P(a1, top(i, s), s * W)]; G.quad4('stone', ...(s < 0 ? q : [q[1], q[0], q[3], q[2]]), V(0, 0.1, s), { ...T, k: 0.86 + 0.14 * H(i, s), mul: [K(0.56), K(0.56), K(1.06), K(1.06)] }); } };
    side(-1); side(1); for (const s of [-1, 1]) { const q = [P(s * (L - 2), 6, -s * (W - 2) * -1), P(s * (L - 2), 6, -s * (W - 2)), P(s * L, top(s < 0 ? 0 : n, -s), -s * W), P(s * L, top(s < 0 ? 0 : n, s), s * W)]; G.quad4('stone', ...q, V(s, 0.1, 0), { ...T, k: 0.9, mul: [K(0.56), K(0.56), K(1.06), K(1.06)] }); }
    // the rim, the inner sides, the water
    const iL = L - 7.5, iW = W - 7; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = P(U(i, L), top(i, s), s * W), b = P(U(i + 1, L), top(i + 1, s), s * W), c = P(U(i + 1, iL), top(i + 1, s) - 0.8, s * iW), d = P(U(i, iL), top(i, s) - 0.8, s * iW); G.quad4('trimstone', a, b, c, d, UP, { ...T, k: 1.0 + 0.12 * H(i, s + 4) }); G.quad4('stone', d, c, P(U(i + 1, iL - 2), 26, s * (iW - 2)), P(U(i, iL - 2), 26, s * (iW - 2)), V(0, 0.2, -s), { ...T, keep: true, k: 0.6, tint: [0.76, 0.84, 0.72] }); }
    for (const s of [-1, 1]) { const e = s < 0 ? 0 : n, a = P(s * L, top(e, -1), -W), b = P(s * L, top(e, 1), W), c = P(s * iL, top(e, 1) - 0.8, iW), d = P(s * iL, top(e, -1) - 0.8, -iW); G.quad4('trimstone', a, b, c, d, UP, { ...T, k: 1.04 }); G.quad4('stone', d, c, P(s * (iL - 2), 26, iW - 2), P(s * (iL - 2), 26, -iW + 2), V(-s, 0.2, 0), { ...T, keep: true, k: 0.6, tint: [0.76, 0.84, 0.72] }); }
    const O = { vary: 0, keep: true }; G.quad4('white', P(-iL + 1, 33, -iW + 1), P(iL - 1, 33, -iW + 1), P(iL - 1, 33, iW - 1), P(-iL + 1, 33, iW - 1), UP, { ...O, tint: [0.05, 0.075, 0.07] }); for (const [a, w, l, d, c] of [[-4, -5, 25, 1.3, 1], [9, -1.6, 14, 0.8, 0.7], [-27, 5, 11, 0.9, 0.7]]) { const g = [0.05 + 0.13 * c, 0.075 + 0.15 * c, 0.07 + 0.21 * c], e = [0.05, 0.075, 0.07], O2 = { ...O, tint: [1, 1, 1] }; for (const s of [-1, 1]) G.quad4('white', P(a - l, 33.3, w), P(a, 33.3, w + s * d * 2), P(a + l, 33.3, w), P(a, 33.3, w), UP, { ...O2, mul: [e, e, e, g] }); }
    for (let i = 0; i < 7; i++) { const u = mix(-L + 6, L - 6, H(i, 12)), s = i % 2 ? 1 : -1, w = 7 + 7 * H(i, 13), t = 13 + 9 * H(i, 14), q = [P(u - w, 6.4, s * (W - 1.6)), P(u + w, 6.4, s * (W - 1.6)), P(u + w * 0.5, t, s * (W - 1)), P(u - w * 0.3, t + 2, s * (W - 1))]; G.quad4('white', ...(s < 0 ? q : [q[1], q[0], q[3], q[2]]), V(0, 0.1, s), { tint: [0.14, 0.2, 0.09], vary: 0 }); }
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * 6.2832, b = (i + 1.5) / 6 * 6.2832, R = (t, r) => P(L + 0.8, 24 + Math.sin(t) * r, Math.cos(t) * r); G.quad4('white', R(a, 3.6), R(b, 3.6), R(b, 5), R(a, 5), V(1, 0, 0), { tint: [0.24, 0.22, 0.22], vary: 0, keep: true }); }
    (G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] })).shadows.push({ x, y, z, rx: Math.abs(V(L * f * 1.25, 0, 0)[0]) + Math.abs(V(0, 0, W * f * 1.4)[0]), rz: Math.abs(V(L * f * 1.25, 0, 0)[2]) + Math.abs(V(0, 0, W * f * 1.4)[2]), a: 0.5 });
  },

  /** What a trader left by the wall: a tall cask, a crate with a keg lying on it, two sacks before them. { h 92 (of all), flip }. About 420 triangles. */
  goods(G, x, y, z, o = {}) {
    const f = (o.h ?? 92) / 92, m = o.flip ? -1 : 1, sd = Math.round(x) % 67, W = { tint: [1.02, 0.8, 0.6], vary: 0.24 }, M = { tint: [0.36, 0.36, 0.4], vary: 0 }, X = (u) => x + u * m * f, Z = (w) => z + w * f, Y = (v) => y + v * f;
    { const cx = X(-38), cz = Z(9), h = 68, r = 21, rr = (t) => r * (0.84 + 0.16 * Math.sin(Math.PI * t)) * f; G.shade = (px, py) => 0.6 + 0.4 * Math.min(1, (py - y) / 24); blob(G, 'wood', cx, cz, [0, 0.25, 0.5, 0.75, 1].map((t) => [rr(t), Y(h * t)]), 12, W); for (const t of [0.1, 0.36, 0.86]) blob(G, 'white', cx, cz, [[rr(t) + 0.7, Y(h * t) - 1.9 * f], [rr(t + 0.03) + 0.7, Y(h * t) + 1.9 * f]], 12, M); G.shade = null;
      const D = (r2, v) => { const L = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832 + 0.3; L.push([cx + Math.cos(a) * r2, Y(v), cz + Math.sin(a) * r2]); } return L; }; G.poly('wood', D(rr(1) * 0.9, h - 2.6), UP, { ...W, k: 0.86 }); const a = D(rr(1), h), b = D(rr(1) * 0.88, h), c = D(rr(1) * 0.88, h - 2.6); for (let i = 0; i < 12; i++) { const j = (i + 1) % 12; G.quad4('wood', a[i], a[j], b[j], b[i], UP, { ...W, k: 1.16, keep: true }); if (i < 5) G.quad4('wood', c[i], c[j], b[j], b[i], [0, 0.2, -1], { ...W, k: 0.62, keep: true }); } }
    PROPS.crate(G, X(33), y, Z(9), { h: 40 * f, w: 52 * f, d: 42 * f, tint: [1.24, 0.98, 0.76] });
    { const kx = X(31), ky = Y(40 + 14.5), kz = Z(8), ang = 0.34 * m, ax = [Math.sin(ang), 0, -Math.cos(ang)], e1 = [Math.cos(ang), 0, Math.sin(ang)], R = 13.6 * f, hl = 17 * f, n = 10, rr = (t) => R * (0.86 + 0.14 * Math.sin(Math.PI * t)), Q = (i, t, r) => { const a = i / n * 6.2832, c = Math.cos(a) * r, s2 = Math.sin(a) * r, d = (t - 0.5) * -2 * hl; return [kx - ax[0] * d + e1[0] * c, ky + s2, kz - ax[2] * d + e1[2] * c]; };   // t 0 = the far end, 1 = the end that looks at us
      for (let i = 0; i < n; i++) { const am = (i + 0.5) / n * 6.2832, nn = [e1[0] * Math.cos(am), Math.sin(am), e1[2] * Math.cos(am)]; if (Math.sin(am) < -0.5) continue; for (let k = 0; k < 3; k++) { const a = k / 3, b = (k + 1) / 3; G.quad4('wood', Q(i, a, rr(a)), Q(i + 1, a, rr(a)), Q(i + 1, b, rr(b)), Q(i, b, rr(b)), nn, { ...W, k: 0.98, keep: true }); } for (const t of [0.16, 0.86]) G.quad4('white', Q(i, t - 0.05, rr(t) + 0.6), Q(i + 1, t - 0.05, rr(t) + 0.6), Q(i + 1, t + 0.05, rr(t) + 0.6), Q(i, t + 0.05, rr(t) + 0.6), nn, { ...M, keep: true }); }
      const E = [], E2 = []; for (let i = 0; i < n; i++) { E.push(Q(i, 0.96, rr(1) * 0.9)); E2.push(Q(i, 1, rr(1))); } G.poly('wood', E, ax, { ...W, k: 0.84, keep: true, ua: e1, va: UP }); for (let i = 0; i < n; i++) { const j = (i + 1) % n; G.quad4('wood', E[i], E[j], E2[j], E2[i], ax, { ...W, k: 1.12, keep: true }); } const c = Q(0, 0.99, 0); G.poly('white', [0, 1, 2, 3, 4].map((i) => [c[0] + e1[0] * Math.cos(i * 1.257) * 2.2 * f, c[1] - 4 * f + Math.sin(i * 1.257) * 2.2 * f, c[2] + e1[2] * Math.cos(i * 1.257) * 2.2 * f]), ax, { tint: [0.3, 0.2, 0.13], vary: 0, keep: true }); }
    sackAt(G, X(-9), y, Z(-15), 17 * f, 43 * f, [0.72, 0.62, 0.47], -2.5 * m * f, sd); sackAt(G, X(21), y, Z(-21), 14 * f, 33 * f, [0.6, 0.52, 0.41], 4 * m * f, sd + 4);
    (G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] })).shadows.push({ x, y, z: z - 4, rx: 78 * f, rz: 42 * f, a: 0.55 });
  },

  /**
   * What is left of a burnt lean-to: the foot of a sooty wall, a heap of ash with roof tiles in it, four charred beams that fell across each other (their ends burnt to points), a door that still leans there.
   * o.fire === false: cold; otherwise the beams glow in their cracks and coals lie under them (the flames are set by the game: flameSpots in props2.js). { w 150 }. About 250 triangles.
   */
  wreck(G, x, y, z, o = {}) {
    const f = (o.w ?? 150) / 150, sd = Math.round(x) % 61, H = (i, j = 0) => hash(sd + i * 1.7, j * 2.1 + 8), hot = o.fire !== false, K = (v) => [v, v, v], P = (u, v, w) => [x + u * f, y + v * f, z + w * f], C = { tint: [0.27, 0.245, 0.25], vary: 0.3 };
    // the wall's foot: single stones in three broken courses, lighter where they broke
    for (let c = 0; c < 3; c++) for (let i = 0; i < 4 - c; i++) { const u0 = -72 + i * 19 + (c % 2) * 8 + 2 * H(i, c), w = 17 + 3 * H(i, c + 3), v0 = c * 12.5, t = v0 + 11.6 + 1.6 * H(i, c + 6), k = 0.5 + 0.3 * H(i, c + 9); if (c === 2 && H(i, 40) > 0.75) continue; const T = { vary: 0.2, tint: [0.5, 0.46, 0.47], k }; G.quad4('stone', P(u0, v0, 13), P(u0 + w, v0, 13), P(u0 + w - 0.8, t, 13.8), P(u0 + 0.6, t - 1.2 * H(i, 7), 13.8), FWD, { ...T, mul: [K(0.8), K(0.8), K(1.1), K(1.1)] }); G.quad4('stone', P(u0 + 0.6, t, 13.8), P(u0 + w - 0.8, t, 13.8), P(u0 + w - 0.8, t, 27), P(u0 + 0.6, t, 27), UP, { ...T, k: k * 1.7 }); G.quad4('stone', P(u0 + w, v0, 13), P(u0 + w, v0, 27), P(u0 + w - 0.8, t, 27), P(u0 + w - 0.8, t, 13.8), [1, 0, 0], T); }
    // ash and what lies in it
    blob(G, 'soil', x + 6 * f, z - 2 * f, [[70 * f, y], [57 * f, y + 7 * f], [35 * f, y + 15 * f], [14 * f, y + 20 * f], [0.5, y + 21.5 * f]], 13, { tint: [0.34, 0.32, 0.33], vary: 0.4, fold: 0.13, sd }, 0.4); blob(G, 'soil', x - 14 * f, z - 7 * f, [[27 * f, y + 9 * f], [14 * f, y + 18 * f], [0.5, y + 20.5 * f]], 9, { tint: [0.66, 0.64, 0.64], vary: 0.3, fold: 0.16, sd: sd + 3 }, 0.5);
    for (let i = 0; i < 12; i++) { const a = H(i, 12) * 6.2832, r = 24 + 42 * H(i, 13), u = 6 + Math.cos(a) * r, w = -4 - Math.abs(Math.sin(a)) * r * 0.4, v = 21 * Math.max(0, 1 - (r / 72) ** 1.4) + 2.4, q = (H(i, 14) - 0.5) * 2.4, e = [Math.cos(q) * 6.4, (H(i, 15) - 0.5) * 5, Math.sin(q) * 5], g = [-Math.sin(q) * 5, 3.4 * H(i, 16), Math.cos(q) * 5]; G.quad4('stone', P(u - e[0] - g[0], v - e[1] - g[1] + 1, w - e[2] - g[2]), P(u + e[0] - g[0], v + e[1] - g[1] + 1, w + e[2] - g[2]), P(u + e[0] + g[0], v + e[1] + g[1] + 1, w + e[2] + g[2]), P(u - e[0] + g[0], v - e[1] + g[1] + 1, w - e[2] + g[2]), norm([0, 1, -0.4]), { tint: i % 3 ? [0.4, 0.36, 0.38] : [0.52, 0.34, 0.28], vary: 0.1, keep: true, k: 0.8 + 0.5 * H(i, 17) }); }
    // the door against the wall
    for (let i = 0; i < 3; i++) { const u = 22 + i * 9.6, t = 49 - 9 * H(i, 20), b = (v, w) => P(u + v * 0.09, v, w); G.quad4('wood', b(3, -1), P(u + 9 + 0.27, 3, -1), P(u + 9 + t * 0.09, t - 5 * H(i, 21), 11), b(t, 11), norm([0, 0.24, -1]), { tint: [0.44, 0.35, 0.31], vary: 0.2, k: 0.9 + 0.3 * H(i, 22), mul: [K(1), K(1), K(0.36), K(0.36)] }); } G.quad4('white', P(23, 17, 1.6), P(51.4, 17, 1.6), P(51.8, 20.6, 2.6), P(23.4, 20.6, 2.6), norm([0, 0.24, -1]), { tint: [0.2, 0.18, 0.19], vary: 0 });
    // the beams
    const beam = (a, b, w, i) => { const A = P(...a), B = P(...b), d = norm(sub(B, A)), e1 = norm(cross([0, 0, 1], d)), e2 = cross(d, e1), hw = w * f; stick(G, A, B, hw, hw, { ...C, k: 1.1 }); const tip = [0, 1, 2].map((k) => B[k] + d[k] * hw * (0.9 + 0.9 * H(i, 23)) + e1[k] * hw * (H(i, 24) - 0.5) * 1.9 + e2[k] * hw * (H(i, 25) - 0.5)), R = (p, q) => [0, 1, 2].map((k) => B[k] + e1[k] * hw * p + e2[k] * hw * q); for (const [p, q, r, t] of [[-1, -1, 1, -1], [1, -1, 1, 1], [-1, 1, -1, -1]]) G.tri('charred', R(p, q), R(r, t), tip, norm([0, 1, 2].map((k) => e1[k] * (p + r) + e2[k] * (q + t))), { vary: 0.2, k: 0.8, keep: true });
      if (hot) for (let j = 0; j < 3; j++) { const s0 = 0.14 + 0.26 * j + 0.1 * H(i, j + 26), s1 = s0 + 0.1 + 0.08 * H(j, i + 30), at = (s, p) => [0, 1, 2].map((k) => mix(A[k], B[k], s) - e2[k] * hw * 1.03 + e1[k] * hw * p), g = 0.7 + 0.7 * H(i, j + 33), p0 = (H(j, i + 36) - 0.5) * 1.1; const sm2 = (s0 + s1) / 2 + 0.02, q0 = p0 + 0.26 * (H(i + j, 39) - 0.5), O = { emis: g, tint: [1, 0.42, 0.1], fog: 0.45, keep: true }, nn = e2.map((v) => -v); G.tri('white', at(s0, p0), at(sm2, q0 - 0.07), at(sm2, q0 + 0.08), nn, O); G.tri('white', at(sm2, q0 - 0.07), at(s1, p0 + 0.12), at(sm2, q0 + 0.08), nn, O); } };
    beam([-62, 2, -14], [22, 40, 9], 5.2, 1); beam([70, 1, -9], [6, 27, 6], 4.6, 2); beam([-30, 47, 11], [-14, 7, -21], 3.6, 3); beam([4, 6, -26], [58, 9, -20], 4.4, 4); beam([44, 3, -4], [57, 41, 12], 3.4, 5);
    if (hot) for (let i = 0; i < 9; i++) { const u = -34 + 74 * H(i, 44), w = -11 - 13 * H(i, 45), g = H(i, 46), r = 2.4 + 2.4 * H(i, 47), v = 6 + 10 * Math.max(0, 1 - Math.abs(u - 6) / 60); G.poly('white', [P(u - r, v, w), P(u, v + 0.5, w - r * 0.7), P(u + r, v, w), P(u, v - 0.3, w + r * 0.7)], UP, { emis: 0.9 + 0.7 * g, tint: [1, 0.34 + 0.4 * g, 0.07 + 0.16 * g], fog: 0.45, keep: true }); }
    const fxs = G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] }); fxs.shadows.push({ x, y, z, rx: 92 * f, rz: 36 * f, a: 0.55 });
    if (hot) { const s = (o.w ?? 170) / 170; fxs.glows.push({ x: x + 10 * s, y: y + 50 * s, z: z - 16 * s, r: 96 * s, c: [1, 0.5, 0.18], flicker: true }); fxs.pools.push({ x, y, z: z - 20 * s, r: 240 * s, c: [1, 0.48, 0.18], a: 0.38, flicker: true }); }
  },

  /** A plank seat on two cut stones, worn in the middle, one plank split. Long along x at rot 0. { h 70 (of the old model with its back; the seat is at 0.44 of it), rot }. About 60 triangles. */
  bench(G, x, y, z, o = {}) {
    const f = (o.h ?? 70) / 70, F = turned(x, y, z, o.rot ?? 0), P = (u, v, w) => F[0](u * f, v * f, w * f), V = F[1], sd = Math.round(x) % 59, H = (i, j = 0) => hash(sd + i * 1.3, j * 2.7 + 3), W = { tint: [0.8, 0.66, 0.54], vary: 0.22 };
    for (const u of [-34, 34]) { boxAt(G, 'trimstone', [P, V], u - 7, u + 7, 0, 25, -13, 13, { k: 0.78, vary: 0.12 }); boxAt(G, 'trimstone', [P, V], u - 9, u + 9, 0, 5, -15, 15, { k: 0.7, vary: 0.12 }); }
    for (let i = 0; i < 3; i++) { const w0 = -16.5 + i * 11.2, w1 = w0 + 10.4, e = 2.5 * H(i, 1), t = 30.4 - 0.5 * H(i, 2); boxAt(G, 'wood', [P, V], -49 + e, 49 - 2 * H(i, 3), t - 5, t, w0, w1, { ...W, k: 0.92 + 0.2 * H(i, 4) }); }
    (G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] })).shadows.push({ x, y, z, rx: Math.abs(V(62 * f, 0, 0)[0]) + Math.abs(V(0, 0, 26 * f)[0]), rz: Math.abs(V(62 * f, 0, 0)[2]) + Math.abs(V(0, 0, 26 * f)[2]), a: 0.5 });
  },

  /** The smith's grindstone: a round stone on an iron axle between two trestles, the water box under it, the crank. The stone turns about x (we see its edge and, from aside, its face). { h 64, rot }. About 170 triangles. */
  grindstone(G, x, y, z, o = {}) {
    const f = (o.h ?? 64) / 64, F = turned(x, y, z, o.rot ?? 0), P = (u, v, w) => F[0](u * f, v * f, w * f), V = F[1], W = { tint: [0.84, 0.68, 0.54], vary: 0.2 }, D = { tint: [0.6, 0.47, 0.38], vary: 0.2 }, M = { tint: [0.34, 0.34, 0.38], vary: 0 }, sd = Math.round(x) % 53, H = (i, j = 0) => hash(sd + i * 1.9, j * 1.7 + 5), yc = 39, R = 23, n = 18;
    const S = { tint: [0.92, 0.88, 0.84], vary: 0.14, keep: true }, Q = (i, r, u) => { const a = i / n * 6.2832; return P(u, yc + Math.sin(a) * r, Math.cos(a) * r); };
    for (let i = 0; i < n; i++) { const am = (i + 0.5) / n * 6.2832, k = 0.94 + 0.12 * H(i, 1); if (Math.cos(am) < 0.6 || Math.sin(am) > 0) G.quad4('stone', Q(i, R, -5), Q(i, R, 5), Q(i + 1, R, 5), Q(i + 1, R, -5), V(0, Math.sin(am), Math.cos(am)), { ...S, k }); for (const s of [-1, 1]) G.quad4('stone', Q(i, R, s * 5), Q(i + 1, R, s * 5), Q(i + 1, 5, s * 5.4), Q(i, 5, s * 5.4), V(s, 0, 0), { ...S, k: 0.84 * k }); }
    for (const s of [-1, 1]) { stick(G, P(s * 13, 0, -28), P(s * 11, yc + 2, -3), 2.6 * f, 2.6 * f, W); stick(G, P(s * 13, 0, 28), P(s * 11, yc + 2, 3), 2.6 * f, 2.6 * f, { ...W, k: 0.86 }); boxAt(G, 'wood', [P, V], s * 11 - 3, s * 11 + 3, yc - 1, yc + 5, -10, 10, { ...W, k: 1.04 }); boxAt(G, 'wood', [P, V], s * 12.4 - 1.8, s * 12.4 + 1.8, 13, 17, -22, 22, { ...W, k: 0.9 }); }
    boxAt(G, 'wood', [P, V], -9, 9, 6, 19, -20, 20, { ...D, k: 0.9 }); { const a = P(-7, 17.6, -18), b = P(7, 17.6, -18), c = P(7, 17.6, 18), d = P(-7, 17.6, 18); G.quad4('white', a, b, c, d, UP, { tint: [0.06, 0.08, 0.1], vary: 0, keep: true }); }
    tubeN(G, 'white', P(-18, yc, 0), P(21, yc, 0), 1.7 * f, 1.7 * f, 6, M); stick(G, P(20.6, yc + 1, 0), P(20.6, yc - 12, -7), 1.5 * f, 1.3 * f, M); tubeN(G, 'wood', P(20, yc - 12, -7), P(29, yc - 12, -7), 2 * f, 1.8 * f, 6, { ...W, k: 1.2 });
    (G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] })).shadows.push({ x, y, z, rx: Math.abs(V(30 * f, 0, 0)[0]) + Math.abs(V(0, 0, 44 * f)[0]), rz: Math.abs(V(30 * f, 0, 0)[2]) + Math.abs(V(0, 0, 44 * f)[2]), a: 0.5 });
  },
});
for (const n of ['stall', 'wreck']) delete GEN_ALIAS[n];   // the hand-built ones stand again wherever a part says `stall` or `wreck`
