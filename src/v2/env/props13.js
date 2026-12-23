// env kit - things seen from close by, built again (MEND 2, 2026-12-23; docs/v2/ENV_KIT.md 27.14): the market stall and the tied hay. Same shape as props12.js. Loaded by build.js.
// The generated stall (stall2) read as a crumpled box beside the woman who keeps it; the hay read as gold bars. Both keep their footprint, so nobody walks another way.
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
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + sd, r = i < 6 ? 8.2 : 3.2, c = [[0.52, 0.12, 0.09], [0.6, 0.22, 0.1], [0.5, 0.46, 0.18]][(H(i, 30) * 2.6) | 0]; ball(G, bx + Math.cos(a) * r, T + 10 + (i < 6 ? 0 : 3.6), bz + Math.sin(a) * r, 3.7 + 0.5 * H(i, 31), c); }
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
    { const hx = x0 + 15, hz = zf + 1, top = E - 4; for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; ball(G, hx + s * 2.3, top - 5 - i * 4.1, hz - 1.6 + s * 0.4, 3.1, i % 3 ? [0.62, 0.38, 0.2] : [0.48, 0.18, 0.22], true); } G.quad('white', [hx - 0.5, top - 4, hz - 1.6], [1, 0, 0], [0, 5, 0], FWD, { tint: [0.6, 0.5, 0.34], vary: 0 }); }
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
});
delete GEN_ALIAS.stall;   // the hand-built stall stands again wherever a part says `stall`
