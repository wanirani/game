// env kit - pieces of PIECE 2, fourth part (CONVENT-B, 2026-12-23): the last rooms of the convent and the inside of the Black Cat inn. Same shape as props8.js: PROPS[name](G, x, y, z, o), o.old = a hundred years on (default: the night of the stage). Loaded by build.js after props9.js (never import it earlier: props9.js must come after props8.js, whose pieces it replaces).
import { hash, sm, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { WEAR } from './wear.js';
import { pic } from './props9.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const shadow = (G, x, y, z, rx, rz = rx * 0.6, a = 0.5) => fx(G).shadows.push({ x, y, z, rx, rz, a });
const UP = [0, 1, 0], FWD = [0, 0, -1], EAST = [1, 0, 0], WEST = [-1, 0, 0], SX = [1, 0, 0], SZ = [0, 0, 1];
const IRON = [0.42, 0.43, 0.5], RUST = [0.62, 0.36, 0.26], OAK = [0.86, 0.72, 0.6], GREY = [0.5, 0.5, 0.56], SILVER = [1.5, 1.56, 1.7], COPPER = [1.5, 0.82, 0.46], PEWTER = [0.9, 0.94, 1.04];
const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], night = (o) => o.old ?? WEAR.age === 'now';
const ball = (G, mat, x, y, z, r, o) => G.lathe(mat, x, z, [[r * 0.5, y - r * 0.86], [r, y - r * 0.1], [r * 0.8, y + r * 0.6], [0, y + r]], 8, o);
/** the head of a nail or rivet that looks at the camera: four facets, light above, dark below (a ball of this size was ten times as dear and showed nothing more) */
const stud = (G, mat, x, y, z, r, o) => { const p = [[x - r, y, z], [x, y + r, z], [x + r, y, z], [x, y - r, z]]; for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; G.tri(mat, a, b, [x, y, z - r * 0.8], FWD, { ...o, keep: true, k: i < 2 ? 1.25 : 0.6 }); } };
/** a round plate, pan or dish on a wall or a shelf, its face to the camera: rim, well, a gleam at its upper left */
function dish(G, x, y, z, r, T, k = 1, n = 14) {   // MEND2: its light runs smoothly round it (a rim turned to the light above on the left, a well that answers on the other side; every facet had one tone of its own before); n = its corners
  const p = (i, f, d) => [x + Math.cos(i / n * 6.2832) * r * f, y + Math.sin(i / n * 6.2832) * r * f, z - d], at = (px, py) => { const a = (px - x) / r, b = (py - y) / r; return [Math.hypot(a, b), (-a * 0.6 + b * 0.8)]; };
  const rim = (px, py) => { const [d, l] = at(px, py); return 0.94 + 0.34 * l + (d > 0.96 ? 0.16 : 0); }, well = (px, py) => { const [d, l] = at(px, py); return d < 0.1 ? 0.98 : 0.86 - 0.42 * l; }, O = { tint: T, vary: 0, keep: true, k };
  for (let i = 0; i < n; i++) { G.quad4('metal', p(i, 1, 1.5), p(i + 1, 1, 1.5), p(i + 1, 0.7, 2.6), p(i, 0.7, 2.6), FWD, { ...O, shade: rim }); G.tri('metal', p(i, 0.7, 2.6), p(i + 1, 0.7, 2.6), [x, y, z - 1.4], FWD, { ...O, shade: well }); }
}
/** a cup of silver on a foot */
const cup = (G, x, y, z, T, s = 1) => {
  G.lathe('metal', x, z, [[4.7, 0], [4.4, 0.9], [2, 1.9], [1.2, 3.2], [1.2, 4.6], [2, 5.2], [1.3, 5.9], [3.4, 7.2], [4.8, 9.4], [5.3, 12.4], [5.1, 15], [5.3, 15.6], [5, 15.8]].map(([r, h]) => [r * s, y + h * s]), 24, { tint: T, vary: 0, keep: true, shade: gleam });
  for (let i = 0; i < 24; i++) { const c = (k, r, h) => { const a = Math.PI / 24 + k * 0.2618; return [x + Math.cos(a) * r * s, y + h * s, z + Math.sin(a) * r * s]; }, m = Math.PI / 24 + (i + 0.5) * 0.2618; G.quad4('metal', c(i, 5, 15.8), c(i + 1, 5, 15.8), c(i + 1, 4.6, 12.6), c(i, 4.6, 12.6), [-Math.cos(m), 0.3, -Math.sin(m)], { tint: T, vary: 0, keep: true, k: 0.5 + 0.7 * Math.max(0, Math.sin(m)) }); G.tri('white', [x, y + 12.6 * s, z], c(i, 4.7, 12.6), c(i + 1, 4.7, 12.6), UP, { tint: mix(T, [0.2, 0.04, 0.05], 0.84), vary: 0, keep: true }); }
};
/** how a turned thing of metal or glaze takes the light of a room: a broad side towards the eye, a narrow gleam on it, a fainter one opposite */
const gleam = (px, py, pz, n) => { const a = Math.max(0, n[1] * 0.26 - n[0] * 0.62 - n[2] * 0.74), b = Math.max(0, n[0] * 0.86 - n[2] * 0.5), c = Math.max(0, n[1]); return 0.2 + 0.34 * a + 2.3 * a ** 12 + 1.1 * b ** 10 + 0.5 * c * c; };
const glaze = (px, py, pz, n) => { const a = Math.max(0, n[1] * 0.34 - n[0] * 0.56 - n[2] * 0.74), b = Math.max(0, n[0] * 0.8 - n[2] * 0.6); return 0.62 + 0.42 * a + 0.5 * a ** 18 + 0.2 * b ** 8; };
/** a round loaf: dark under, floured on top, cut three times before it went into the oven */
const LOAF = [[10.4, 0], [12.7, 0.7], [14.1, 2.3], [14.7, 4.4], [14.3, 6.4], [13.1, 8.2], [11.2, 9.8], [8.7, 11], [5.8, 11.9], [2.9, 12.3], [0, 12.45]];   // (12-24: a talk is held right over it: a round back, no corners)
function loaf(G, x, y, z, T) {
  const up = (r) => { for (let i = 2; i + 1 < LOAF.length; i++) if (r <= LOAF[i][0] && r >= LOAF[i + 1][0]) return LOAF[i][1] + (LOAF[i + 1][1] - LOAF[i][1]) * (LOAF[i][0] - r) / (LOAF[i][0] - LOAF[i + 1][0]); return 4.6; }, crust = (px, py, pz) => { const t = Math.min(1, (py - y) / 12); return (0.5 + 0.66 * t * t * (3 - 2 * t)) * (0.84 + 0.34 * vnoise(px / 3.1, pz / 3.1 + py)); };
  G.lathe('white', x, z, LOAF.map(([r, h]) => [r, y + h]), 26, { sq: 0.72, tint: T([0.74, 0.45, 0.22]), vary: 0, keep: true, shade: crust });
  for (const e of [-6.4, 0, 6.4]) for (const [wide, lift, c, k] of [[1.5, 0.12, [0.42, 0.22, 0.1], 1], [0.95, 0.3, [0.98, 0.84, 0.6], 1]]) for (let i = 0; i < 7; i++) {
    const p = (q, side) => { const s = q / 3.5 - 1, w = wide * (1 - s * s) * side + 0.04 * side, a = e + s * 2.8 + w, b = s * 7.4; return [x + a, y + up(Math.hypot(a, b / 0.72)) + lift, z + b]; }; G.quad4('white', p(i, -1), p(i, 1), p(i + 1, 1), p(i + 1, -1), UP, { tint: T(c), vary: 0, keep: true, k });
  }
}

/** a flat stuffed cushion on a bench: what one sits on is seen from every side (12-24: table, bench and floor are one dark wood; whoever sat there seemed to hang in the air) */
function cushion(G, x, y, z, T) {
  const C = [[1, -1], [1, 1], [-1, 1], [-1, -1]], P = []; for (let q = 0; q < 4; q++) for (let k = 0; k < 4; k++) P.push([C[q], (q - 1) * 1.5708 + k * 0.5236]);   // (a rounded oblong: four points to a corner)
  const ring = (a, b, r, h, up) => P.map(([c, t]) => { const n = [Math.cos(t) * (1 - up), up, Math.sin(t) * (1 - up)], l = Math.hypot(...n); return [[x + c[0] * (a - r) + Math.cos(t) * r, y + h, z + c[1] * (b - r) + Math.sin(t) * r], [n[0] / l, n[1] / l, n[2] / l]]; });
  const R = [ring(21.4, 10.4, 5, 0, 0.05), ring(23, 12, 5.6, 1.7, 0.2), ring(21.6, 10.6, 5.4, 3.2, 0.62), ring(16, 5.6, 4, 4.4, 0.93)], n = P.length, t = { tint: T, vary: 0, keep: true };
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const m = (i + 1) % n, [a, na] = R[k][i], [b, nb] = R[k][m], [c, nc] = R[k + 1][m], [d, nd] = R[k + 1][i]; G.quad4('cloth', a, b, c, d, na, { ...t, ua: SX, va: k === 2 ? SZ : UP, ns: [na, nb, nc, nd], k: k === 0 ? 0.6 : k === 1 ? 0.84 : 1.04 }); }
  for (let i = 0; i < n; i++) G.tri('cloth', R[3][i][0], R[3][(i + 1) % n][0], [x, y + 4.6, z], UP, { ...t, ua: SX, va: SZ, k: 1.1 });
}
/** a linen runner along a table, three red threads at each end, its ends hanging down: the bread and the candles stand on it, and the board is told from the benches and the floor. top(x) = the height of the board there, T(colour) = the colour of that hour */
function runner(G, x0, x1, y, top, z, T) {
  const n = Math.max(10, Math.round((x1 - x0) / 26)), q = 11.6, at = (i) => x0 + (x1 - x0) * i / n, Y = (px) => top(px) + 0.75, L = T([0.94, 0.88, 0.76]), R = T([0.66, 0.2, 0.16]), strip = (a, b, c, k, up = 0) => G.quad4('cloth', [a, Y(a) + up, z - q], [b, Y(b) + up, z - q], [b, Y(b) + up, z + q], [a, Y(a) + up, z + q], UP, { ua: SX, va: SZ, tint: c, vary: 0, keep: true, k });
  for (let i = 0; i < n; i++) strip(at(i), at(i + 1), L, 0.94 + 0.1 * hash(i, 7));
  for (const [e, d] of [[x0, 1], [x1, -1]]) {
    for (const s of [10, 14, 21]) strip(e + d * s - 0.9, e + d * s + 0.9, R, 1, 0.12);
    const f = d > 0 ? WEST : EAST, x = e - d * 0.7, t = Y(e), hang = (a, b, o, c) => G.quad4('cloth', [x - d * o, Math.max(y + 0.4, t - b), z - q + 0.7], [x - d * o, Math.max(y + 0.4, t - b), z + q - 0.7], [x - d * o, Math.max(y + 0.4, t - a), z + q - 0.4], [x - d * o, Math.max(y + 0.4, t - a), z - q + 0.4], f, { tint: c, vary: 0, keep: true, k: 0.8 }); hang(0, 15, 0, L); for (const s of [9.4, 12]) hang(s, s + 1, 0.15, R);
  }
}

/** the two syllables of his name, written with a pen: strokes in a unit square each */
const NAME = [
  [[[0.08, 0.88], [0.5, 0.92]], [[0.5, 0.92], [0.43, 0.5]], [[0.43, 0.5], [0.2, 0.14]], [[0.1, 0.56], [0.46, 0.6]], [[0.7, 1], [0.68, 0]], [[0.7, 0.5], [0.92, 0.52]]],
  [...Array.from({ length: 7 }, (_, i) => [0, 1].map((k) => [0.25 + 0.17 * Math.cos((i + k) * 0.8976), 0.78 + 0.18 * Math.sin((i + k) * 0.8976)])), [[0.46, 0.78], [0.62, 0.8]], [[0.62, 1], [0.61, 0.5]], [[0.84, 1.04], [0.82, 0.48]], [[0.18, 0.4], [0.82, 0.42]], [[0.82, 0.42], [0.8, 0.24]], [[0.8, 0.24], [0.2, 0.23]], [[0.2, 0.23], [0.19, 0.05]], [[0.19, 0.05], [0.88, 0.07]]],
];

Object.assign(PROPS, {
  /**
   * The smith's chest: four generations kept one piece of iron in oil for the hunter. It stands open: its lid leans back and shows what they cut into it, one stroke a year, a hundred of them, the oldest dark, the last ones pale;
   * beside them the slip with his name. (x, y, z) = the middle of its foot. { w = 46, d = 26, body = 20: how high the box is without its lid, lamp: false = without the smith's hand lamp } (the lamp's light is a row of the stage). About 900 triangles
   */
  smithchest(G, x, y, z, o = {}) {
    const w = o.w ?? 46, d = o.d ?? 26, h = o.body ?? 20, x0 = x - w / 2, x1 = x + w / 2, f = z - d / 2, b = z + d / 2, WO = [0.8, 0.55, 0.37], BK = [0.5, 0.33, 0.22], FE = [0.5, 0.5, 0.57], C = 0.97, S = 0.242, by = y + h + 0.4, bz = b - 1.4;
    const box = (m, a, c, e, a1, c1, e1, t, k = 1) => G.box(m, a, c, e, a1, c1, e1, { tint: t, k, vary: 0.1 });
    // the body: boards, bands of iron, the lock that hangs open
    for (let i = 0; i < 3; i++) box('wood', x0, y + 1 + (h - 1) * i / 3 + 0.2, f, x1, y + 1 + (h - 1) * (i + 1) / 3 - 0.2, f + 2.4, WO, 0.86 + 0.12 * hash(i, 5));
    box('wood', x0, y + 1, b - 2.4, x1, y + h, b, BK); box('wood', x0, y + 1, f, x0 + 2.4, y + h, b, WO, 0.8); box('wood', x1 - 2.4, y + 1, f, x1, y + h, b, WO, 0.8);
    for (const u of [-w / 2 + 1.4, -w * 0.24, w * 0.24, w / 2 - 1.4]) { box('metal', x + u - 1.7, y + 0.4, f - 0.7, x + u + 1.7, y + h + 0.5, f, FE); for (const q of [4, 10.5, 17]) stud(G, 'metal', x + u, y + q, f - 0.74, 0.9, { tint: [0.8, 0.8, 0.9], vary: 0 }); }
    box('metal', x - 3.4, y + h - 8.4, f - 1.1, x + 3.4, y + h - 1, f - 0.2, [0.66, 0.62, 0.6]); box('wood', x - 0.6, y + h - 6.2, f - 1.4, x + 0.6, y + h - 3.6, f - 1, [0.05, 0.05, 0.06]);
    // the lid: L(u, v, e) = across, up along it from the hinge, out of it towards the eye
    const L = (u, v, e) => [x + u, by + v * C + e * S, bz + v * S - e * C], NL = [0, S, -C], lq = (m, u0, v0, u1, v1, e, t, k = 1, more = null) => G.quad4(m, L(u0, v0, e), L(u1, v0, e), L(u1, v1, e), L(u0, v1, e), NL, { tint: t, k, vary: 0, keep: true, ua: SX, va: [0, C, S], ...more });
    for (let i = 0; i < 4; i++) { lq('wood', -w / 2, d * i / 4 + 0.15, w / 2, d * (i + 1) / 4 - 0.15, 0, [0.62, 0.4, 0.26], 0.9 + 0.16 * hash(i, 9), { vary: 0.08 }); lq('wood', -w / 2, d * i / 4 - 0.15, w / 2, d * i / 4 + 0.15, -0.1, [0.08, 0.06, 0.05]); }
    for (const [u0, v0, u1, v1] of [[-w / 2, 0, -w / 2 + 2, d], [w / 2 - 2, 0, w / 2, d], [-w / 2, d - 2, w / 2, d]]) lq('wood', u0, v0, u1, v1, 1.7, WO, 1.05);
    G.quad4('wood', L(-w / 2, d, 1.7), L(w / 2, d, 1.7), L(w / 2, d, -2.6), L(-w / 2, d, -2.6), [0, C, S], { tint: WO, k: 1.2, vary: 0.1, keep: true }); for (const s of [-1, 1]) G.quad4('wood', L(s * w / 2, 0, 1.7), L(s * w / 2, 0, -2.6), L(s * w / 2, d, -2.6), L(s * w / 2, d, 1.7), [s, 0, 0], { tint: WO, k: 0.75, vary: 0.1, keep: true });
    lq('metal', -2.6, d - 3.2, 2.6, d + 0.6, 2, [0.62, 0.58, 0.56]);
    // one stroke for every year: twenty bundles of five, the oldest above on the left
    const cut = (a, c, wd, e, t, k = 1) => { const dx = c[0] - a[0], dy = c[1] - a[1], n = Math.hypot(dx, dy) || 1, px = -dy / n * wd / 2, py = dx / n * wd / 2; G.quad4('white', L(a[0] - px, a[1] - py, e), L(a[0] + px, a[1] + py, e), L(c[0] + px, c[1] + py, e), L(c[0] - px, c[1] - py, e), NL, { tint: t, k, vary: 0, keep: true }); };
    for (let n = 0; n < 100; n++) {
      const r = Math.floor(n / 25), g = Math.floor((n % 25) / 5), i = n % 5, t = n / 99, u = -w / 2 + 4.4 + g * 6, v = d - 7.6 - r * 5.1, j = (hash(n, 3) - 0.5) * 0.5, c = mix([0.1, 0.07, 0.05], [1.02, 0.76, 0.47], t * t * (3 - 2 * t)), wd = 0.5 + 0.14 * hash(n, 8);
      if (i < 4) { const uu = u + i * 1.16 + j * 0.4; cut([uu, v + j * 0.6], [uu + j * 0.7, v + 3.9 + j * 0.5], wd, 0.18, c); if (n > 24) cut([uu + 0.34, v + j * 0.6], [uu + j * 0.7 + 0.34, v + 3.9 + j * 0.5], 0.16, 0.2, mix(c, [0.03, 0.02, 0.02], 0.7)); } else cut([u - 0.9, v + 0.7 + j], [u + 4.4, v + 3.2 + j], wd, 0.24, c);
    }
    // the slip: an old paper on two nails, his name on it from above to below
    { const cu = w / 2 - 7.6, cv = d * 0.52, ca = Math.cos(-0.07), sa = Math.sin(-0.07), at = (a, c) => [cu + a * ca - c * sa, cv + a * sa + c * ca], A = 4.6, B = 7.6, q = (a, c, a1, c1, e, t, k = 1) => { const p = [at(a, c), at(a1, c), at(a1, c1), at(a, c1)].map(([m, n]) => L(m, n, e)); G.quad4('white', p[0], p[1], p[2], p[3], NL, { tint: t, k, vary: 0, keep: true }); };
      q(-A + 0.5, -B - 0.5, A + 0.6, B - 0.4, 0.3, [0.12, 0.08, 0.06]); const old = (px, py, pz) => { const a = (px - x) * 0.42, c = (py - y) * 0.36, e = Math.max(Math.abs(px - x - cu) / A, Math.abs((py - by) / C - cv) / B); return 0.62 + 0.5 * vnoise(a + 2, c) + 0.12 * vnoise(a * 2.7, c * 2.6 + 4) - 0.24 * Math.max(0, e - 0.62) / 0.38; };
      for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const p = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([m, n]) => { const g = at(-A + 2 * A * m / 4, -B + 2 * B * n / 6); return L(g[0], g[1], 0.5); }); G.quad4('white', p[0], p[1], p[2], p[3], NL, { tint: [1.12, 0.92, 0.64], vary: 0, keep: true, shade: old }); }
      NAME.forEach((sy, k) => { for (const [a, c] of sy) { const m = (p) => at((p[0] - 0.5) * 6, (p[1] - 0.5) * 5.8 + (k ? -3.5 : 3.3)); cut(m(a), m(c), 0.52, 0.72, [0.1, 0.06, 0.05]); } });
      for (const a of [-3.6, 3.6]) { const p = at(a, B - 1.1), n = L(p[0], p[1], 0.8); stud(G, 'metal', n[0], n[1], n[2], 0.62, { tint: FE, vary: 0 }); } }
    // cloth black with oil, and on it the iron that waited
    const NX = 12, NZ = 5, cy = (i, j) => y + 13.4 + 2.8 * vnoise(i * 0.69 + 3, j * 0.87) - 2.6 * Math.exp(-(((i - 5.6) / 3.7) ** 2 + ((j - 2.2) / 1.6) ** 2)), cp = (i, j) => [x0 + 2.4 + (w - 4.8) * i / NX, cy(i, j), f + 2.4 + (d - 4.8) * j / NZ];
    const oily = (px, py, pz) => { const q = vnoise((px - x) * 0.31 + 7, (pz - z) * 0.33 + 2), r = vnoise((px - x) * 0.9, (pz - z) * 0.8 + 5); return Math.max(0.26, 0.34 + 0.85 * q * q + 0.22 * r + (py - y - 14) * 0.13); };
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) G.quad4('white', cp(i, j), cp(i + 1, j), cp(i + 1, j + 1), cp(i, j + 1), UP, { tint: [0.4, 0.31, 0.19], vary: 0, keep: true, shade: oily });
    { const ix = x - 1, iy = y + 17.4, iz = z - 1.5, T = [2.3, 2.06, 1.76], tb = (a, c, r) => G.tube('metal', [ix + a, iy, iz], [ix + c, iy, iz], r, r, 11, { tint: T, vary: 0, keep: true, shade: gleam });
      tb(-9, 1.6, 2.9); for (const u of [-9.4, -4.6, 0.6]) { tb(u, u + 1.5, 3.6); for (const s of [-1, 1]) G.tube('metal', [ix + (s < 0 ? u : u + 1.5), iy, iz], [ix + (s < 0 ? u - 0.01 : u + 1.51), iy, iz], 3.6, 0, 11, { tint: T, vary: 0, keep: true, k: 0.7 }); }
      for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) { const P = (p, q) => { const a = p * 0.5236, c = q * 1.0472, m = 4.1 + Math.cos(c); return [[ix + 7.4 + m * Math.cos(a), iy - 1.2 + Math.sin(c), iz + m * Math.sin(a)], [Math.cos(c) * Math.cos(a), Math.sin(c), Math.cos(c) * Math.sin(a)]]; }, A = P(i, j), B = P(i + 1, j), C2 = P(i + 1, j + 1), E = P(i, j + 1); G.quad4('metal', A[0], B[0], C2[0], E[0], A[1], { tint: T, vary: 0, keep: true, shade: gleam, ns: [A[1], B[1], C2[1], E[1]] }); }
      fx(G).glows.push({ x: ix - 5, y: iy + 4, z: iz - 3, r: 9, c: [1, 0.86, 0.56] }); }
    shadow(G, x, y, z, w * 0.62, d * 0.8, 0.55);
    if (o.lamp === false) return;
    const lx = x0 - 10, lz = f + 4, IR = [0.36, 0.34, 0.36]; box('metal', lx - 4.4, y, lz - 4.4, lx + 4.4, y + 1.4, lz + 4.4, IR); for (const [a, c] of [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]]) G.tube('metal', [lx + a, y + 1.4, lz + c], [lx + a, y + 13, lz + c], 0.5, 0.5, 4, { tint: IR, vary: 0 });
    const PANE = (p) => { const q = Math.max(0, 1 - Math.hypot((p[0] - lx) / 5, (p[1] - y - 6) / 8)); return [0.62 + 0.7 * q, 0.34 + 0.6 * q, 0.1 + 0.34 * q]; }; G.quad4('white', [lx - 3.5, y + 1.4, lz - 3.6], [lx + 3.5, y + 1.4, lz - 3.6], [lx + 3.5, y + 13, lz - 3.6], [lx - 3.5, y + 13, lz - 3.6], FWD, { emis: PANE, vary: 0, keep: true }); for (const s of [-1, 1]) G.quad4('white', [lx + s * 3.6, y + 1.4, lz + 3.5 * s], [lx + s * 3.6, y + 1.4, lz - 3.5 * s], [lx + s * 3.6, y + 13, lz - 3.5 * s], [lx + s * 3.6, y + 13, lz + 3.5 * s], [s, 0, 0], { emis: 0.8, tint: [1, 0.6, 0.24], vary: 0, keep: true });
    G.lathe('metal', lx, lz, [[5.8, y + 12.8], [5.4, y + 13.8], [2.2, y + 16.6], [1.6, y + 18.2], [0, y + 18.8]], 4, { tint: IR, vary: 0, keep: true }); for (let i = 0; i < 6; i++) { const p = (k) => [lx + 3 * Math.cos(k * 0.5236), y + 18.4 + 3.4 * Math.sin(k * 0.5236), lz]; G.tube('metal', p(i), p(i + 1), 0.4, 0.4, 4, { tint: IR, vary: 0 }); }
    fx(G).glows.push({ x: lx, y: y + 7, z: lz - 6, r: 34, c: [1, 0.7, 0.34], flicker: true }); shadow(G, lx, y, lz, 7, 5, 0.5);
  },
  /**
   * The supper of the seven: one table for both nights, so that the frame is the same. places: [[u, side, 'own'?]] along it (u from its middle, side -1 = towards the camera).
   *   1697 (old false)          bowls full of soup, loaves, candles that burn
   *   tonight, phase 0          that same evening stopped: the table whole and drained to red, flames that do not move, cups of silver; only the bowl marked 'own' keeps its colour
   *   tonight, phase 0 -> 1     the hour goes on: the red leaves the wood, the wood is a hundred years old and falls to dust; seven cups of silver stay in a row on the floor (rowAt: [x of each] from its middle)
   */
  suppertable(G, x, y, z, o = {}) {
    const w = o.w ?? 700, h = o.h ?? 52, d = o.d ?? 64, old = night(o), ph = old ? o.phase ?? 0 : 0, P = o.places ?? [], x0 = x - w / 2, x1 = x + w / 2, red = old ? 1 - sm(0, 0.35, ph) : 0, age = old ? sm(0.1, 0.5, ph) : 0, fall = old ? sm(0.35, 0.98, ph) : 0, gone = ph >= 0.981;
    const RED = [0.9, 0.2, 0.17], W = mix(mix(OAK, RED, red), [0.36, 0.33, 0.34], age), T = (c, r = red) => mix(c, [Math.max(...c) * 0.95, Math.max(...c) * 0.17, Math.max(...c) * 0.15], r * 0.9), sag = (px, py) => { const q = Math.max(0, Math.min(1, fall * 1.6 - 0.6 * hash(Math.round(px / 90), 3))); return y + (py - y) * (1 - q) + 0.3; }, q4 = (a, b, c, e, n, t) => G.quad4('wood', a, b, c, e, n, { vary: 0.14, keep: true, ...t });
    const B = (a, ya, za, b, yb, zb, k = 1, kt = 1.12) => { const p = (px, py, pz) => [px, sag(px, py), pz + (py - y) * 0.3 * fall], t = { tint: W, k }; q4(p(a, ya, za), p(b, ya, za), p(b, yb, za), p(a, yb, za), FWD, t); q4(p(a, yb, za), p(b, yb, za), p(b, yb, zb), p(a, yb, zb), UP, { ...t, k: k * kt }); q4(p(a, ya, zb), p(a, ya, za), p(a, yb, za), p(a, yb, zb), WEST, { ...t, k: k * 0.8 }); q4(p(b, ya, za), p(b, ya, zb), p(b, yb, zb), p(b, yb, za), EAST, { ...t, k: k * 0.8 }); };
    if (!gone) {
      const n = Math.max(2, Math.round(w / 116));
      for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) B(x0 + w * j / n, y + h - 6, z - d / 2 + d * i / 3 + 0.6, x0 + w * (j + 1) / n, y + h, z - d / 2 + d * (i + 1) / 3 - 0.6, 0.88 + 0.2 * hash(i, 3) + 0.06 * hash(j, i), old ? 1.12 : 1.85);
      for (let i = 0; i < Math.max(2, Math.round(w / 180)); i++) { const m = Math.max(2, Math.round(w / 180)), px = x0 + 22 + (w - 54) * i / (m - 1); B(px, y, z - d / 2 + 8, px + 10, y + h - 6, z - d / 2 + 18, 0.72); B(px, y, z + d / 2 - 18, px + 10, y + h - 6, z + d / 2 - 8, 0.6); B(px - 2, y, z - d / 2 + 5, px + 12, y + 5, z + d / 2 - 5, 0.7); }
      B(x0 + 24, y + 15, z - 3, x1 - 24, y + 21, z + 3, 0.6);
      if (!old) G.quad4('wood', [x0 + 2, y + h - 3, z - d / 2 + 2], [x1 - 2, y + h - 3, z - d / 2 + 2], [x1 - 2, y + h - 3, z + d / 2 - 2], [x0 + 2, y + h - 3, z + d / 2 - 2], UP, { tint: W, vary: 0, keep: true, k: 0.3 });   // (his knees were seen through the seams of the board)
      for (const [u, s] of o.pads ?? []) cushion(G, x + u, y + 29.2, z + s * (d / 2 + 17), o.padTint ?? [0.72, 0.24, 0.2]);
      if (o.cloth) runner(G, x0, x1, y, (px) => sag(px, y + h), z, (c) => (old ? mix(T(c), [0.4, 0.37, 0.36], age) : c));
      for (const s of o.benches ?? [-1, 1]) { const bz = z + s * (d / 2 + 17), m = Math.max(1, Math.round((w - 40) / 220)); for (let j = 0; j < m; j++) { const a = x0 + 20 + (w - 40) * j / m, b = a + (w - 40) / m; B(a + 1, y + 24, bz - 10, b - 1, y + 29, bz + 10, 0.95, old ? 1.12 : 2.1); for (const px of [a + 16, b - 22]) B(px, y, bz - 8, px + 6, y + 24, bz + 8, 0.7); } }
    }
    let nc = 0; const row = o.rowAt ?? [];
    for (const [u, s, own, big = 1] of P) {   // big: a bowl for a big man (PIECE 4: the fifth one, at the end of the table by the door; side 0 = on the middle line)
      const bx = x + u, bz = z + s * (d / 2 - 15), r = own ? 0 : red, C = T(old && !own ? [0.6, 0.5, 0.44] : [0.74, 0.5, 0.34], r), yy = sag(bx, y + h), S = T([0.8, 0.56, 0.26], r);
      if (!gone) {
        G.lathe('white', bx, bz, [[4.2, 0], [4.4, 1], [7.6, 2.8], [9.8, 5.6], [10.7, 8.4], [10.3, 9], [9.7, 8.7], [9, 6.2]].map(([a, b]) => [a * big, yy + b * big]), 28, { tint: C, vary: 0, keep: true, shade: glaze });
        const R = (k, f) => [bx + Math.cos(k * 0.2618) * 9.1 * big * f, yy + 6.7 * big, bz + Math.sin(k * 0.2618) * 9.1 * big * f], lit = own && old, warm = (p) => { const f = 0.62 + 0.3 * (1 - Math.min(1, Math.hypot(p[0] - bx, p[2] - bz) / 9)); return [1 * f * (1 - fall), 0.62 * f * (1 - fall), 0.27 * f * (1 - fall)]; };
        for (let k = 0; k < 24; k++) { const q = lit ? { emis: warm, keep: true, vary: 0 } : { tint: S, vary: 0, keep: true }; G.tri('white', [bx, yy + 6.7 * big, bz], R(k + 1, 0.62), R(k, 0.62), UP, lit ? q : { ...q, k: 1.08 }); G.quad4('white', R(k, 0.62), R(k + 1, 0.62), R(k + 1, 1), R(k, 1), UP, lit ? q : { ...q, mul: [[1.08, 1.08, 1.08], [1.08, 1.08, 1.08], [0.6, 0.55, 0.5], [0.6, 0.55, 0.5]] }); }
        for (let k = 0; k < 6; k++) { const a = hash(k, bx) * 6.283, f = 0.2 + 0.52 * hash(k * 3 + 1, bx), e = 0.9 + 0.7 * hash(k, bx + 5), px = bx + Math.cos(a) * 9 * big * f, pz = bz + Math.sin(a) * 9 * big * f, g = k % 3, t = T([[0.86, 0.36, 0.12], [0.34, 0.46, 0.16], [0.95, 0.86, 0.6]][g], r), p = (i) => [px + Math.cos(a + i * 1.257) * e * (g === 1 ? 0.6 : 1), yy + 6.7 * big + 0.3, pz + Math.sin(a + i * 1.257) * e]; for (let i = 1; i < 4; i++) G.tri('white', p(0), p(i), p(i + 1), UP, { tint: t, vary: 0, keep: true, ...(lit ? { emis: 0.7 * (1 - fall) } : {}) }); }   // carrot, leek, turnip
        const wo = T([0.52, 0.33, 0.19], r); G.tube('white', [bx - 12.6 * big, yy + 1, bz - 8], [bx - 14.8 * big, yy + 0.9, bz + 4], 0.75, 0.6, 5, { tint: wo, vary: 0, keep: true, shade: glaze }); G.lathe('white', bx - 15.4 * big, bz + 7, [[1.2, yy + 0.2], [2.4, yy + 0.8], [2.7, yy + 1.5], [1.6, yy + 1.1], [0, yy + 0.8]], 10, { sq: 1.35, tint: wo, vary: 0, keep: true, shade: glaze });
      }
      if (own || !(old || o.cups)) continue;
      if (row.length) { const q = sm(0.45, 0.95, ph), tx = x + (row[nc] ?? 0), k = nc++; cup(G, lerp(bx + 21, tx, q), lerp(y + h, y + 0.4, q * q) , lerp(bz + s * -4, z, q), mix(T(SILVER), SILVER, 1 - red), 1 + 0.4 * q); shadow(G, tx, y, z, 8, 5, 0.5 * (k >= 0));
        if (q > 0) for (let e = 0, D = 1 - 0.9 * Math.max(0, q - 0.6) / 0.4; e < 12; e++) { const c = (i, f) => [tx + 1.6 + Math.cos(i * 0.5236) * 19 * f, y + 0.95, z - 1.5 + Math.sin(i * 0.5236) * 12 * f], sh = (v) => (r) => { const l = G.litAt(r[0], y, r[2]), k1 = v(r); return [l[0] * k1, l[1] * 0.95 * k1, l[2] * 0.9 * k1]; }, F = sh((r) => { const g = Math.min(1, Math.hypot((r[0] - tx - 1.6) / 19, (r[2] - z + 1.5) / 12)); return D + (1 - D) * Math.max(0, (g - 0.4) / 0.6); }), t = { ua: SX, va: SZ, keep: true, vary: 0, emis: F }; G.tri('planks', c(0, 0), c(e, 0.4), c(e + 1, 0.4), UP, t); G.quad4('planks', c(e, 0.4), c(e + 1, 0.4), c(e + 1, 1), c(e, 1), UP, t); }   // (ROOMS) the shadow each cup stands in: the boards once more, darker (a live part has no soft shadows of the kit)
      } else cup(G, bx + 21, y + h, bz + s * -3, old ? SILVER : [1.72, 1.5, 1.14]);
    }
    if (!gone) for (const f of o.loaves ?? [0.24, 0.5, 0.76]) {
      const lx = x0 + w * f, yy = sag(lx, y + h), c = lx + 30; loaf(G, lx, yy, z + 1, T);
      G.lathe('metal', c, z + 2, [[5.6, yy], [6, yy + 1.6], [2.4, yy + 2.4]], 10, { tint: T([1, 0.8, 0.5]), vary: 0 }); G.lathe('white', c, z + 2, [[2.5, yy + 2], [2.2, yy + 17]], 8, { tint: T([0.94, 0.88, 0.7]), vary: 0, cap: true });
      const e = old ? 0.9 * red : 1.35; G.lathe('white', c, z + 2, [[0.3, yy + 17.4], [1.5, yy + 20], [1.1, yy + 24], [0, yy + 29]], 7, { tint: old ? [1, 0.2, 0.12] : [1, 0.8, 0.42], emis: Math.max(0.02, e), vary: 0 }); if (!old) fx(G).glows.push({ x: c, y: yy + 22, z: z - 5, r: 36, c: [1, 0.74, 0.38], flicker: true });
    }
    if (!gone) shadow(G, x, y, z, w * 0.52, d * 0.9, 0.5);
    if (old && o.pool && !gone) {   // the red of that hour on the boards round it: the floor once more, with a colour that is nothing at its rim
      const a = w / 2 + 150, b = 118, n = 14, m = 6; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = (s, t) => [x - a + 2 * a * s / n, y + 0.6, z - b + 2 * b * t / m + 16]; G.quad4('planks', p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), UP, { ua: SX, va: SZ, keep: true, emis: (q) => { const l = G.litAt(q[0], y, q[2]), e = Math.max(0, 1 - ((q[0] - x) / a) ** 2) * Math.max(0, 1 - ((q[2] - z - 16) / b) ** 2) * red; return [l[0] * 1.0 + 0.62 * e, l[1] * 0.95 + 0.07 * e, l[2] * 0.9 + 0.06 * e]; } }); }
    }
  },

  /** A great hearth against a far wall: stone jambs, an oak beam, a plaster hood that narrows up to the ceiling. { w = 170, h = 320 (the hood's top), d = 44, lit, jars } The world adds the fire anchor and the light */
  hearth(G, x, y, z, o = {}) {
    const BR = o.old === true || (o.old == null && WEAR.age === 'now') ? 'oldbrick' : 'trimstone', w = o.w ?? 170, H = o.h ?? 320, d = o.d ?? 44, old = night(o), lit = o.lit ?? !old, j = 24, a = x - w / 2, b = x + w / 2, oh = o.open ?? 82, S = { vary: 0.18 }, W = { tint: old ? GREY : OAK, vary: 0.16 }, PL = old ? 'lime' : 'wall97', zf = z - d;
    for (const [p, q] of [[a, a + j], [b - j, b]]) { G.box('trimstone', p, y, zf, q, y + oh, z, { faces: 'FLR', cell: 40, ...S }); G.box('trimstone', p - 4, y, zf - 4, q + 4, y + 12, z, { faces: 'FLRT', ...S, k: 0.9 }); }
    G.quad4(BR, [a + j, y, z - 6], [b - j, y, z - 6], [b - j, y + oh, z - 6], [a + j, y + oh, z - 6], FWD, { keep: true, ua: SX, va: UP, ...(lit ? { emis: (p) => { const f = Math.max(0, 1 - Math.abs(p[0] - x) / (w * 0.6)) * (1.15 - 0.75 * (p[1] - y) / oh); return [0.9 * f, 0.4 * f, 0.16 * f]; } } : { k: 0.26 }) });
    for (const [u, n] of [[a + j, EAST], [b - j, WEST]]) G.quad4(BR, [u, y, zf], [u, y, z - 6], [u, y + oh, z - 6], [u, y + oh, zf], n, { keep: true, ua: SZ, va: UP, ...(lit ? { emis: 0.46, tint: [1, 0.52, 0.26] } : { k: 0.34 }) });
    G.quad4('slabs', [a - 14, y + 1.6, zf - 26], [b + 14, y + 1.6, zf - 26], [b + 14, y + 1.6, zf + 2], [a - 14, y + 1.6, zf + 2], UP, { ...S, k: lit ? 1.1 : 0.8 }); G.quad4('coal', [a + j, y + 1.2, zf], [b - j, y + 1.2, zf], [b - j, y + 3, z - 6], [a + j, y + 3, z - 6], UP, { keep: true, vary: 0, ...(lit ? { emis: 0.7 } : { k: 0.5, tint: [0.3, 0.42, 0.6] }) });
    G.box('timber', a - 10, y + oh, zf - 8, b + 10, y + oh + 17, z, { faces: 'FLRTB', ...W }); G.box('timber', a - 15, y + oh + 17, zf - 13, b + 15, y + oh + 22, z, { faces: 'FLRTB', ...W, k: 1.12 });
    const y0 = y + oh + 22, t0 = w / 2 - 4, t1 = w * 0.3, n = 5; for (let i = 0; i < n; i++) { const f = i / n, g = (i + 1) / n, r = (q) => lerp(t0, t1, 1 - (1 - q) * (1 - q)), e = (q) => lerp(d - 4, 26, q), K = (q) => old ? 0.62 : 1 - 0.3 * (1 - q) * (1 - q), k = K((f + g) / 2), M = [K(f), K(f), K(g), K(g)].map((v) => [v, v, v]); G.quad4(PL, [x - r(f), lerp(y0, H, f), z - e(f)], [x + r(f), lerp(y0, H, f), z - e(f)], [x + r(g), lerp(y0, H, g), z - e(g)], [x - r(g), lerp(y0, H, g), z - e(g)], [0, 0.12, -1], { ua: SX, va: UP, keep: true, mul: M, vary: 0.04, ...(o.lime ? { tint: o.lime } : {}) }); for (const s of [-1, 1]) G.quad4(PL, [x + s * r(f), lerp(y0, H, f), z - e(f)], [x + s * r(f), lerp(y0, H, f), z], [x + s * r(g), lerp(y0, H, g), z], [x + s * r(g), lerp(y0, H, g), z - e(g)], [s, 0.2, 0], { ua: SZ, va: UP, keep: true, k: k * 0.7, vary: 0.1 }); }
    for (const [u, v, r, q] of [[-26, -14, 7, 9], [20, -18, 6.4, 6], [-4, -26, 5.6, 14]]) G.tube('timber', [x + u - 26, y + r + (q > 10 ? 7 : 0), z + v], [x + u + 26, y + r + q * 0.5, z + v + 4], r, r * 0.86, 7, { tint: lit ? [0.62, 0.36, 0.24] : [0.24, 0.22, 0.23], vary: 0.3 });
    for (const s of [-1, 1]) { G.tube('metal', [x + s * 44, y, zf + 8], [x + s * 44, y + 26, zf + 8], 1.8, 1.8, 5, { tint: old ? RUST : IRON, vary: 0 }); ball(G, 'metal', x + s * 44, y + 28, zf + 8, 3.4, { tint: old ? RUST : IRON, vary: 0 }); }
    if (o.pot) { const T = { tint: [0.34, 0.33, 0.37], vary: 0.1 }; G.tube('metal', [x + 6, y + oh, z - 22], [x + 6, y + 50, z - 22], 1.2, 1.2, 4, T); G.lathe('metal', x + 6, z - 22, [[7, y + 30], [15, y + 34], [17, y + 42], [14, y + 50], [15.6, y + 52]], 12, { ...T, cap: 'white', capTint: [0.6, 0.36, 0.16] }); }
    const yy = y + oh + 22; (o.jars ?? (old ? [2] : [0, 1, 2, 3, 4])).forEach((i) => { const jx = a + 14 + (w - 28) * (i + 0.5) / 5, C = [[0.5, 0.62, 0.66], [0.76, 0.5, 0.34], [0.84, 0.78, 0.62], [0.52, 0.38, 0.3], [0.44, 0.5, 0.36]][i % 5], r = 5 + 3 * hash(i, 3), jh = 13 + 12 * hash(i, 7), q = { tint: old ? GREY : C, vary: 0 }; if (i % 2) dish(G, jx, yy + 11, zf + 6, 11, old ? GREY : PEWTER); else { G.lathe('white', jx, zf + 4, [[r * 0.7, yy], [r, yy + jh * 0.4], [r * 0.6, yy + jh * 0.84], [r * 0.7, yy + jh]], 9, { ...q, cap: true, capK: 0.4 }); } });
    if (lit) { fx(G).glows.push({ x, y: y + 34, z: zf - 6, r: 150, c: [1, 0.56, 0.22], a: 0.5, flicker: true }); fx(G).pools.push({ x, y, z: zf - 90, r: 250, c: [1, 0.6, 0.28], a: 0.42, flicker: true }); } shadow(G, x, y, zf, w * 0.6, 20, 0.4);
  },
  /** A dresser against a far wall: doors below, plates and jugs on two shelves above. { w = 150, h = 176 } old = half its plates gone, a door off */
  dresser(G, x, y, z, o = {}) {
    const w = o.w ?? 150, h = o.h ?? 176, old = night(o), W = { tint: old ? [0.44, 0.42, 0.45] : [0.78, 0.6, 0.46], vary: 0.16 }, a = x - w / 2, b = x + w / 2, bh = 66, d = 34;
    G.box('timber', a, y + 6, z - d, b, y + bh, z, { faces: 'FLR', ...W, k: 0.8 }); G.box('timber', a - 4, y + bh, z - d - 4, b + 4, y + bh + 5, z, { faces: 'FLRT', ...W, k: 1.15 }); G.box('timber', a - 3, y, z - d - 3, b + 3, y + 7, z, { faces: 'FLRT', ...W, k: 0.9 });
    const n = Math.max(2, Math.round(w / 52)); for (let i = 0; i < n; i++) { const p = a + 6 + (w - 12) * i / n, q = p + (w - 12) / n - 5, off = old && i === 1; if (off) { G.quad('white', [p + 2, y + 12, z - d - 0.5], [q - p - 2, 0, 0], [0, bh - 18, 0], FWD, { tint: [0.05, 0.05, 0.06], vary: 0, keep: true }); continue; } pic(G, 'oak', (s, t) => [p + 2 + (q - p - 2) * s, y + 12 + (bh - 18) * t, z - d - 1.2], FWD, { nu: 1, nv: 1, tint: old ? [0.8, 0.76, 0.8] : [1.5, 1.34, 1.2] }); ball(G, 'metal', q - 3, y + bh * 0.55, z - d - 3, 1.8, { tint: old ? RUST : COPPER, vary: 0 }); }
    G.quad4('timber', [a + 4, y + bh + 5, z - 2], [b - 4, y + bh + 5, z - 2], [b - 4, y + h, z - 2], [a + 4, y + h, z - 2], FWD, { ...W, keep: true, k: 0.5 }); for (const u of [a, b - 5]) G.box('timber', u, y + bh + 5, z - 20, u + 5, y + h, z, { faces: 'FLR', ...W, k: 0.95 });
    const S = [y + bh + 5, y + bh + 5 + (h - bh - 5) * 0.52]; G.box('timber', a + 4, S[1] - 3, z - 20, b - 4, S[1], z, { faces: 'FTB', ...W, k: 1.1 }); G.box('timber', a - 5, y + h, z - 24, b + 5, y + h + 7, z, { faces: 'FLRTB', ...W, k: 1.1 });
    const C = [[0.72, 0.84, 1.05], PEWTER, COPPER, [1.2, 1.1, 0.9]]; for (const [r, yy] of S.entries()) { const m = Math.round(w / 27); for (let i = 0; i < m; i++) { if (old && hash(i + r * 9, Math.round(x)) < 0.55) continue; const px = a + 14 + (w - 28) * i / (m - 1), k = Math.floor(hash(i, r + 4) * 4), T = old ? [0.5, 0.52, 0.58] : C[k]; if (r === 0 && i % 3 === 1) { const c = old ? GREY : [[0.72, 0.46, 0.3], [0.5, 0.58, 0.62], [0.8, 0.74, 0.6]][i % 3]; // MEND2: thrown on a wheel: a foot, a belly, a neck and a lip, and the glaze's one light (four straight cones before)
      G.lathe('white', px, z - 11, [[4.6, yy], [4.4, yy + 1], [6.4, yy + 3.6], [7.5, yy + 7], [7, yy + 10.4], [5, yy + 14], [4.2, yy + 16.4], [4.5, yy + 18.6], [5.6, yy + 20.4]], 16, { tint: c, vary: 0, cap: true, capK: 0.3, shade: glaze }); const H = [[4.6, 17.6], [8.4, 18.4], [10.4, 15.6], [9.8, 11.6], [6.8, 8.8]]; for (let j = 0; j < 4; j++) G.tube('white', [px + H[j][0], yy + H[j][1], z - 12], [px + H[j + 1][0], yy + H[j + 1][1], z - 12], 0.95, 0.95, 5, { tint: c, vary: 0, keep: true, shade: glaze }); } else dish(G, px, yy + 11.4, z - 6, 11, T, 0.9, o.fine ? 28 : 14); } }
    shadow(G, x, y, z - d, w * 0.55, 16, 0.45);
  },
  /** Pans and ladles on an iron rail along a wall. { w = 150, n } y = the rail */
  copperrail(G, x, y, z, o = {}) {
    const w = o.w ?? 150, n = o.n ?? 6, old = night(o), I = { tint: old ? RUST : IRON, vary: 0 }; G.tube('metal', [x - w / 2, y, z - 7], [x + w / 2, y, z - 7], 1.5, 1.5, 5, I); for (const s of [-1, 1]) G.box('metal', x + s * (w / 2 - 8) - 1.5, y - 2, z - 7, x + s * (w / 2 - 8) + 1.5, y + 2, z, { faces: 'FLRT', ...I });
    for (let i = 0; i < n; i++) { const px = x - w / 2 + 14 + (w - 28) * i / (n - 1), r = i % 3 === 2 ? 4 : 8 + 5 * hash(i, 5), L = 12 + 6 * hash(i, 8); G.tube('metal', [px, y + 1, z - 8], [px, y - L, z - 5], 1, 1.4, 4, { tint: old ? RUST : [1, 0.62, 0.4], vary: 0 }); dish(G, px, y - L - r + 1, z - 3, r, old ? [0.5, 0.42, 0.38] : COPPER, 0.92 + 0.16 * hash(i, 2), o.fine ? 28 : 14); }
  },
  /** A high-backed settle by the fire, a blanket over its arm. { w = 116 } The seat is at 25, its front looks at the camera */
  settle(G, x, y, z, o = {}) {
    const w = o.w ?? 116, W = { tint: night(o) ? GREY : [0.72, 0.55, 0.42], vary: 0.16 }, a = x - w / 2, b = x + w / 2; G.quad4('timber', [a, y + 24, z + 13], [b, y + 24, z + 13], [b, y + 92, z + 17], [a, y + 92, z + 17], [0, 0.05, -1], { ...W, keep: true, k: 0.86 }); for (let i = 1; i < 5; i++) G.box('timber', a + w * i / 5 - 1.6, y + 28, z + 11.6, a + w * i / 5 + 1.6, y + 90, z + 14, { faces: 'FLR', ...W, k: 0.7 }); G.box('timber', a - 4, y + 90, z + 9, b + 4, y + 97, z + 20, { faces: 'FLRT', ...W, k: 1.15 });
    G.box('timber', a, y + 20, z - 15, b, y + 25, z + 14, { faces: 'FT', ...W, k: 1.05 }); G.box('timber', a, y, z - 12, b, y + 20, z + 12, { faces: 'F', ...W, k: 0.66 }); for (const [p, q] of [[a - 5, a], [b, b + 5]]) { G.box('timber', p, y, z - 16, q, y + 42, z + 16, { faces: 'FLRT', ...W, k: 0.95 }); G.quad4('timber', [q, y + 42, z - 4], [q, y + 42, z + 16], [q, y + 92, z + 16], [q, y + 80, z + 6], EAST, { ...W, keep: true, k: 0.7 }); G.quad4('timber', [p, y + 42, z - 4], [p, y + 42, z + 16], [p, y + 92, z + 16], [p, y + 80, z + 6], WEST, { ...W, keep: true, k: 0.8 }); }
    G.box('cloth', a + 3, y + 25, z - 13, b - 3, y + 29, z + 12, { faces: 'FT', tint: o.cushion ?? [0.62, 0.2, 0.18], vary: 0.12 }); shadow(G, x, y, z, w * 0.55, 20, 0.5);
  },
  /** The front of a room that is cut open: a low stump of wall along the whole edge with a doorway in it - two sawn posts, a worn step, a mat. { w = the doorway, x0, x1 = the wall's ends } x = the doorway's middle, z = the wall's inner face */
  doorstump(G, x, y, z, o = {}) {
    const w = o.w ?? 110, W = { tint: night(o) ? GREY : [0.72, 0.56, 0.43], vary: 0.14 }, a = x - w / 2, b = x + w / 2; for (const [p, q] of [[o.x0 ?? x - 200, a - 9], [b + 9, o.x1 ?? x + 200]]) if (q > p + 4) { G.box('trimstone', p, y - 26, z - 22, q, y + 15, z, { faces: 'FLRTB', vary: 0.14, cell: 60 }); G.box('timber', p, y + 15, z - 20, q, y + 19, z - 2, { faces: 'FLRTB', ...W, k: 1.05 }); }
    for (const p of [a - 9, b]) { G.box('timber', p, y - 4, z - 24, p + 9, y + 34, z + 2, { faces: 'FLRTB', ...W }); G.quad4('white', [p + 0.6, y + 34.4, z - 23], [p + 8.4, y + 34.4, z - 23], [p + 8.4, y + 34.4, z + 1], [p + 0.6, y + 34.4, z + 1], UP, { tint: [0.5, 0.37, 0.25], vary: 0.1, keep: true }); }
    G.box('trimstone', a, y - 26, z - 34, b, y + 1.4, z, { faces: 'FLRT', vary: 0.12, k: 1.05 }); G.quad4('cloth', [a + 14, y + 2.2, z + 12], [b - 14, y + 2.2, z + 12], [b - 16, y + 2.2, z + 54], [a + 16, y + 2.2, z + 54], UP, { tint: [0.42, 0.33, 0.24], vary: 0.2, keep: true });
  },
  /** A sundial on a front that looks south: a disc of pale stone, twelve strokes, an iron gnomon. { r = 21 } y = its middle. (It also covers the scaffold hole which the kit leaves in the court's front.) */
  sundial(G, x, y, z, o = {}) {
    const r = o.r ?? 21, n = 20, I = { tint: night(o) ? RUST : IRON, vary: 0, keep: true }, p = (a, f, d) => [x + Math.cos(a) * r * f, y + Math.sin(a) * r * f, z - d]; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; G.tri('trimstone', [x, y, z - 3], p(a, 0.86, 3), p(b, 0.86, 3), FWD, { vary: 0.08, keep: true, k: 1.1 }); G.quad4('trimstone', p(a, 0.86, 5), p(b, 0.86, 5), p(b, 1, 5), p(a, 1, 5), FWD, { vary: 0.1, keep: true }); G.quad4('trimstone', p(a, 1, 5), p(b, 1, 5), p(b, 1, 0), p(a, 1, 0), [Math.cos(a), Math.sin(a), 0], { vary: 0.1, keep: true, k: 0.8 }); }
    for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 + i / 8), c = Math.cos(a), s = Math.sin(a), q = 0.7; G.quad4('white', [x + c * r * 0.5 - s * q, y + s * r * 0.5 + c * q, z - 3.4], [x + c * r * 0.5 + s * q, y + s * r * 0.5 - c * q, z - 3.4], [x + c * r * 0.8 + s * q, y + s * r * 0.8 - c * q, z - 3.4], [x + c * r * 0.8 - s * q, y + s * r * 0.8 + c * q, z - 3.4], FWD, { tint: [0.16, 0.13, 0.12], vary: 0, keep: true }); } G.tube('metal', [x, y + 2, z - 3], [x + 1, y - r * 0.5, z - 15], 1.1, 0.7, 4, I); G.tube('metal', [x, y - r * 0.4, z - 3], [x + 1, y - r * 0.5, z - 15], 0.8, 0.6, 4, I);
  },
  /** A house door that stands open on a lit room: what is seen of the room through it, the leaf turned in, light on the step. { w = 60, h = 116, d = 13: how deep the doorway is } z = the wall's face */
  litdoorway(G, x, y, z, o = {}) {
    const w = o.w ?? 60, h = o.h ?? 116, zz = z + (o.d ?? 13), a = x - w / 2, fl = 0.2, Q = (p, q, r, s, d, e) => G.quad4('white', [a + w * p, y + h * r, zz - d], [a + w * q, y + h * r, zz - d], [a + w * q, y + h * s, zz - d], [a + w * p, y + h * s, zz - d], FWD, { emis: e, keep: true });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) Q(i / 4, (i + 1) / 4, fl + (1 - fl) * j / 4, fl + (1 - fl) * (j + 1) / 4, 0, (p) => { const u = (p[0] - a) / w, v = (p[1] - y) / h, l = Math.max(0, 1 - Math.hypot(u - 0.66, (v - 0.42) * 1.3) * 1.15); return [0.2 + 0.72 * l, 0.095 + 0.4 * l, 0.04 + 0.16 * l]; });
    Q(0, 1, 0, fl, 0, (p) => { const u = (p[0] - a) / w; return [0.3 + 0.24 * u, 0.15 + 0.13 * u, 0.07 + 0.05 * u]; }); Q(0, 1, 0.9, 0.95, 0.4, [0.13, 0.07, 0.04]);   // the floor inside, a beam
    Q(0.42, 1, 0.34, 0.375, 0.6, [0.12, 0.06, 0.035]); Q(0.48, 0.54, 0.14, 0.34, 0.6, [0.1, 0.05, 0.03]); Q(0.9, 0.96, 0.14, 0.34, 0.6, [0.1, 0.05, 0.03]); Q(0.66, 0.7, 0.375, 0.45, 0.6, [1.1, 0.9, 0.6]);   // the table's end and its candle
    const W = { tint: [0.6, 0.42, 0.3], vary: 0.14, keep: true }; G.quad4('timber', [a, y, zz - 1], [a + w * 0.24, y + h * 0.07, zz - 1.2], [a + w * 0.24, y + h * 0.95, zz - 1.2], [a, y + h, zz - 1], FWD, { ...W, k: 0.8 }); for (const f of [0.2, 0.78]) G.quad4('metal', [a, y + h * f, zz - 1.6], [a + w * 0.2, y + h * (f + 0.012), zz - 1.7], [a + w * 0.2, y + h * (f + 0.036), zz - 1.7], [a, y + h * (f + 0.034), zz - 1.6], FWD, { tint: IRON, vary: 0, keep: true });
    fx(G).glows.push({ x, y: y + h * 0.45, z: z - 6, r: 90, c: [1, 0.66, 0.3], a: 0.4 }); fx(G).pools.push({ x, y, z: z - 60, r: 130, c: [1, 0.66, 0.32], a: 0.5 });
  },
  /** The pole of a hayrick with its straw rope and the stones that hold it: stands in the middle of a `hayrick`. { h = 150 } */
  haypole(G, x, y, z, o = {}) { const h = o.h ?? 150; G.tube('timber', [x, y + h * 0.5, z], [x + 3, y + h, z], 2.8, 2, 6, { tint: [0.56, 0.44, 0.34], vary: 0.1 }); G.lathe('straw', x + 2, z, [[10, y + h * 0.74], [7, y + h * 0.8], [3, y + h * 0.84]], 9, { tint: [0.6, 0.5, 0.36], vary: 0.2 }); },
  /** A round rug of plaited rags. { rx, rz } */
  ragrug(G, x, y, z, o = {}) {
    const rx = o.rx ?? 150, rz = o.rz ?? 66, n = 32, C = [[0.34, 0.13, 0.12], [0.4, 0.27, 0.19], [0.19, 0.19, 0.24], [0.36, 0.15, 0.13], [0.42, 0.31, 0.22], [0.3, 0.12, 0.115], [0.24, 0.2, 0.2], [0.35, 0.14, 0.12], [0.4, 0.28, 0.2]], p = (i, f) => [x + Math.cos(i / n * 6.2832) * rx * f, y + 1.6, z + Math.sin(i / n * 6.2832) * rz * f];
    for (let r = 0; r < 9; r++) for (let i = 0; i < n; i++) { const a = r / 9, b = (r + 1) / 9, t = { tint: C[r], vary: 0.2, keep: true, k: 0.86 + 0.24 * (i % 2) }; if (r === 0) G.tri('cloth', p(i, b), p(i + 1, b), [x, y + 1.6, z], UP, t); else G.quad4('cloth', p(i, b), p(i + 1, b), p(i + 1, a), p(i, a), UP, t); }
  },
  /** Great beams of a ceiling that is cut open towards the camera: each comes out of the far wall over a curved brace. { w, n | at: [x of each], len = 300, post: false = no post on the wall } y = their underside */
  ceilbeams(G, x, y, z, o = {}) {
    const w = o.w ?? 900, n = o.n ?? 4, len = o.len ?? 300, old = night(o), W = { tint: old ? [0.46, 0.44, 0.48] : [0.7, 0.55, 0.43], vary: 0.2 };
    for (let i = 0; i < (o.at?.length ?? n); i++) {
      const cx = o.at ? o.at[i] : x - w / 2 + w * (i + 0.5) / n, L = old && o.broken === i ? 120 : len, z0 = z - L; G.box('timber', cx - 13, y, z0, cx + 13, y + 28, z, { faces: 'FLRB', underY: 0, ...W, k: 0.8 }); if (o.post === false) continue; G.box('timber', cx - 10, y - 96, z - 13, cx + 10, y, z, { faces: 'FLR', ...W, k: 0.95 }); G.box('trimstone', cx - 13, y - 112, z - 17, cx + 13, y - 96, z, { faces: 'FLRTB', vary: 0.1 });
      const m = 5, P = (t, s, e) => { const a = t * 1.5708; return [cx + s * 6, y - 84 + 84 * Math.sin(a) - e * Math.cos(a) * 3, z - 13 - 84 * (1 - Math.cos(a)) - e * 9 * Math.cos(a)]; };
      for (let k = 0; k < m; k++) { const a = k / m, b = (k + 1) / m, q = { ...W, keep: true }; G.quad4('timber', P(a, -1, 1), P(a, 1, 1), P(b, 1, 1), P(b, -1, 1), [0, -0.6, -0.8], { ...q, k: 0.74 }); for (const s of [-1, 1]) G.quad4('timber', P(a, s, 0), P(a, s, 1), P(b, s, 1), P(b, s, 0), [s, 0, 0], { ...q, k: 0.85 }); }
    }
  },

  /** The one bar of the house: an iron rod on brackets along a far wall, a jointed arm down to every leaf it moves. { w, at: [x of each arm], drop = 16, turn: z = it goes round the corner at its left end and runs along that wall to z } y = the rod */
  leafbar(G, x, y, z, o = {}) {
    const w = o.w ?? 800, old = night(o), I = { tint: old ? [0.66, 0.42, 0.32] : [0.72, 0.7, 0.78], vary: 0.14 }, D = { ...I, k: 1.3 }, zz = z - 17, a = x - w / 2, b = x + w / 2; G.tube('metal', [a, y, zz], [b, y, zz], 3.6, 3.6, 7, I);
    for (let i = 0, n = Math.max(2, Math.round(w / 150)); i <= n; i++) { const px = lerp(a + 10, b - 10, i / n); if ((o.gap ?? []).some(([p, q]) => px > p && px < q)) continue; G.box('metal', px - 2.4, y - 7, zz - 5, px + 2.4, y + 7, z + (o.deep ?? 0), { faces: 'FLRTB', ...I, k: 0.8 }); }
    for (const q of o.at ?? []) { ball(G, 'metal', q, y, zz - 3, 6.4, D); G.tube('metal', [q, y, zz - 4], [q + 12, y - (o.drop ?? 16), zz - 8], 2.2, 2, 5, I); ball(G, 'metal', q + 12, y - (o.drop ?? 16), zz - 8, 3.6, D); }
    if (o.turn != null) { ball(G, 'metal', a + 4, y, zz, 6, D); G.tube('metal', [a + 4, y, zz], [a + 4, y, o.turn], 3.6, 3.6, 7, I); ball(G, 'metal', a + 4, y, o.turn, 5, D); }
  },
  /** The same along a wall that runs along z (the last door): from z0 to z1 at x; an arm down to the door's leaf at `arm` */
  sidebar(G, x, y, z, o = {}) {
    const old = night(o), I = { tint: old ? [0.66, 0.42, 0.32] : [0.72, 0.7, 0.78], vary: 0.14 }, s = o.s ?? -1; G.tube('metal', [x, y, o.z0], [x, y, o.z1], 3.8, 3.8, 7, I); for (const q of [o.z0 + 14, (o.z0 + o.z1) / 2, o.z1 - 12]) G.box('metal', Math.min(x, x - s * 14), y - 7, q - 3, Math.max(x, x - s * 14), y + 7, q + 3, { faces: 'FLRT', ...I, k: 0.8 }); ball(G, 'metal', x, y, o.arm, 7, { ...I, k: 1.3 }); G.tube('metal', [x, y, o.arm], [x + s * 5, y - (o.drop ?? 34), o.arm - 6], 2.6, 2.2, 5, I); ball(G, 'metal', x + s * 5, y - (o.drop ?? 34), o.arm - 6, 4.4, { ...I, k: 1.3 });
  },
  /** What the last door tells without a word: a stone tablet with five small iron leaves on one bar - four over glass, the fifth over a doorway. open = they stand open and the glass shines. { w = 150, h = 78 } y = its foot */
  leaftablet(G, x, y, z, o = {}) {
    const w = o.w ?? 150, h = o.h ?? 78, old = night(o), S = { vary: 0.1 }, I = { tint: old ? [0.62, 0.38, 0.3] : [0.66, 0.62, 0.66], vary: 0.2, keep: true }, a = x - w / 2, y1 = y + h; G.box('trimstone', a, y, z - 6, a + w, y1, z, { faces: 'FLRTB', cell: 60, ...S }); G.box('trimstone', a - 7, y - 8, z - 11, a + w + 7, y, z, { faces: 'FLRTB', ...S, k: 1.05 }); G.box('trimstone', a - 7, y1, z - 11, a + w + 7, y1 + 8, z, { faces: 'FLRTB', ...S, k: 1.12 });
    const by = y1 - 13; G.tube('metal', [a + 6, by, z - 11], [a + w - 6, by, z - 11], 2.2, 2.2, 6, { ...I, k: 1.2 });
    for (let i = 0; i < 5; i++) { const door = i === 0, lw = door ? 20 : 17, cx = a + 20 + (w - 40) * i / 4, y0 = y + (door ? 5 : 10), t = by - 8, F = (p, q, yy, e, d, c) => G.quad('white', [p, yy, z - d], [q - p, 0, 0], [0, e, 0], FWD, c);
      F(cx - lw / 2, cx + lw / 2, y0, t - y0, 6.8, o.open ? { emis: 1, tint: door ? [0.2, 0.09, 0.07] : [0.34, 0.42, 0.56], keep: true } : { tint: [0.06, 0.06, 0.07], vary: 0, keep: true }); G.tube('metal', [cx, by, z - 11], [cx, t, z - 10], 1.2, 1.2, 4, I); ball(G, 'metal', cx, by, z - 11, 3, { ...I, k: 1.3 });
      const L = o.open ? [[cx - lw / 2 - 6, cx - lw / 2 + 1], [cx + lw / 2 - 1, cx + lw / 2 + 6]] : [[cx - lw / 2, cx - 0.4], [cx + 0.4, cx + lw / 2]]; for (const [p, q] of L) { G.box('metal', p, y0, z - 10, q, t, z - 6, { faces: 'FLRT', ...I }); for (const f of [0.2, 0.75]) G.quad('metal', [p, y0 + (t - y0) * f, z - 10.6], [q - p, 0, 0], [0, 2.4, 0], FWD, { ...I, k: 1.5 }); } }
  },
  /** A tall arched niche in a wall with a plinth in it, as deep as the dark makes it. { w = 112, h = 196, tint } What stands on the plinth is the world's */
  guardniche(G, x, y, z, o = {}) {
    const w = o.w ?? 112, h = o.h ?? 196, old = night(o), m = 12, r = w / 2, ys = y + h - r, S = { vary: 0.14 }, q = (i, f, d) => { const a = Math.PI * (1 - i / m); return [x + Math.cos(a) * r * f, ys + Math.sin(a) * r * f, z - d]; }, E = old ? [0.075, 0.09, 0.12] : [0.2, 0.14, 0.085], e = (p) => { const k = 0.35 + 0.9 * Math.abs(p[0] - x) / r * (p[0] < x ? 0.5 : 1); return [E[0] * k, E[1] * k, E[2] * k]; };
    G.quad4('white', [x - r, y, z - 0.8], [x, y, z - 0.8], [x, ys, z - 0.8], [x - r, ys, z - 0.8], FWD, { emis: e, keep: true }); G.quad4('white', [x, y, z - 0.8], [x + r, y, z - 0.8], [x + r, ys, z - 0.8], [x, ys, z - 0.8], FWD, { emis: e, keep: true }); for (let i = 0; i < m; i++) G.tri('white', [x, ys, z - 0.8], q(i, 1, 0.8), q(i + 1, 1, 0.8), FWD, { emis: e, keep: true });
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const a = y + (ys - y) * i / 7, b = y + (ys - y) * (i + 1) / 7 - 0.8, t = i % 2 ? 15 : 21; G.box('trimstone', s < 0 ? x - r - t : x + r - 2, a, z - 9, s < 0 ? x - r + 2 : x + r + t, b, z, { faces: 'FLR', ...S, k: 0.9 + 0.2 * hash(i, s + 4) }); }
    for (let i = 0; i < m; i++) { const k = 0.92 + 0.2 * hash(i, 5); G.quad4('trimstone', q(i, 0.97, 9), q(i + 1, 0.97, 9), q(i + 1, 1.32, 9), q(i, 1.32, 9), FWD, { ...S, k, keep: true }); G.quad4('trimstone', q(i, 0.97, 0.8), q(i + 1, 0.97, 0.8), q(i + 1, 0.97, 9), q(i, 0.97, 9), [0, -1, 0], { ...S, k: 0.4, keep: true }); }
    if (o.plinth !== false) { G.box('trimstone', x - r + 6, y, z - 32, x + r - 6, y + 13, z, { faces: 'FLRT', ...S }); G.box('trimstone', x - r + 12, y + 13, z - 27, x + r - 12, y + 20, z, { faces: 'FLRT', ...S, k: 1.1 }); shadow(G, x, y, z - 30, r, 12, 0.5); }
  },
  /** A low rail of turned stone before an apse. { w = 232, h = 46, gone: [from, to] in its length (0..1) where it is broken } */
  altarrail(G, x, y, z, o = {}) {
    const w = o.w ?? 232, h = o.h ?? 46, S = { vary: 0.12 }, a = x - w / 2, n = Math.round(w / 21), g = o.gone ?? [2, 2]; const part = (p, q) => { G.box('trimstone', p, y, z - 8, q, y + 6, z + 8, { faces: 'FLRT', ...S, k: 0.95 }); G.box('trimstone', p, y + h - 7, z - 9, q, y + h, z + 9, { faces: 'FLRT', ...S, k: 1.12 }); }; if (g[0] > 1) part(a, a + w); else { part(a, a + w * g[0]); part(a + w * g[1], a + w); }
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; if (f > g[0] && f < g[1]) continue; G.lathe('trimstone', a + w * f, z, [[4.6, y + 6], [3, y + 9], [5.4, y + 17], [2.6, y + h - 14], [4.4, y + h - 7]], 7, { ...S, flat: false }); } shadow(G, x, y, z, w * 0.52, 16, 0.4);
  },
  /** A stone sill deep enough to stand on under a high window, on two corbels, with a low iron rail. { w = 150, d = 40 } y = the sill's top */
  balcony(G, x, y, z, o = {}) {
    const w = o.w ?? 150, d = o.d ?? 40, old = night(o), S = { vary: 0.12 }, I = { tint: old ? [0.34, 0.27, 0.27] : IRON, vary: 0 }; G.box('trimstone', x - w / 2, y - 9, z - d, x + w / 2, y, z, { faces: 'FLRTB', underY: 0, ...S, k: 1.08 }); G.box('trimstone', x - w / 2 + 5, y - 15, z - d + 6, x + w / 2 - 5, y - 9, z, { faces: 'FLRB', underY: 0, ...S, k: 0.85 });
    for (const s of [-1, 1]) { const c = x + s * (w / 2 - 22), P = [[0, -15], [0.62, -19], [0.4, -30], [0, -46]]; for (let i = 0; i < 3; i++) { const [f, a] = P[i + 1], [e, b] = i ? P[i] : [0.8, -15]; G.quad4('trimstone', [c - 8, y + a, z - d * f], [c + 8, y + a, z - d * f], [c + 8, y + b, z - d * e], [c - 8, y + b, z - d * e], [0, -0.5, -0.86], { ...S, keep: true, k: 0.8 - 0.12 * i }); } }
    for (const yy of [6, 26]) G.tube('metal', [x - w / 2 + 3, y + yy, z - d + 3], [x + w / 2 - 3, y + yy, z - d + 3], 1.3, 1.3, 4, I); for (let i = 0; i <= 12; i++) { const px = x - w / 2 + 3 + (w - 6) * i / 12; G.tube('metal', [px, y, z - d + 3], [px, y + 27, z - d + 3], 0.9, 0.9, 4, I); if (i % 3 === 0) ball(G, 'metal', px, y + 29, z - d + 3, 2.6, I); }
  },
  /** Long curtains: a red cloth from a ring at the ceiling, gathered low down, its foot on the floor. old = torn to strips. { w = 60, h = 330 } x = the side where it is tied, dir = 1: it falls to the right */
  longcurtain(G, x, y, z, o = {}) {
    const w = o.w ?? 64, h = o.h ?? 330, dir = o.dir ?? 1, old = night(o), C = o.tint ?? (old ? [0.3, 0.075, 0.085] : [0.62, 0.17, 0.15]), n = 14, m = 9, tie = 0.36, tear = Array.from({ length: n + 1 }, (_, i) => { const a = hash(i, 5 + (o.seed ?? 0)); return 0.02 + 0.05 * a + (a > 0.6 ? (a - 0.6) * 0.62 : 0); }), wd = (t) => t < tie ? lerp(0.66, 0.36, sm(0, tie, t)) : lerp(0.36, 1, Math.pow((t - tie) / (1 - tie), 0.8));
    const P = (i, j) => { const s = i / n, t = j / m, f = Math.sin(s * 21 + 1.2 + (o.seed ?? 0)) * (2.4 + 3.4 * Math.abs(t - tie)); return [x + dir * w * wd(t) * s, y + h * Math.max(t, old ? tear[i] + 0.012 * j : 0), z - 12 - f]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (old && (j + 1) / m <= Math.min(tear[i], tear[i + 1])) continue; const g = (e) => 0.62 + 0.52 * (0.5 + 0.5 * Math.cos(e / n * 21 + 1.2 + (o.seed ?? 0))), a = g(i), b = g(i + 1), M = [[a, a, a], [b, b, b], [b, b, b], [a, a, a]]; G.quad4('cloth', P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), FWD, { tint: C, vary: 0.1, keep: true, mul: M }); }
    G.tube('straw', [x - dir * 2, y + h * tie, z - 19], [x + dir * w * 0.4, y + h * tie - 3, z - 19], 2.4, 2.4, 6, { tint: old ? [0.46, 0.38, 0.3] : [0.95, 0.74, 0.42], vary: 0 });
  },
  /** A rose of dark and pale stone laid into a dance floor: two rings, eight petals round eight, a heart. It lies under the dust: every tone is one of the floor's own two, brought nearer to each other, so that a mark on it reads as well as beside it. { r = 150 } */
  rosefloor(G, x, y, z, o = {}) {
    const r = o.r ?? 150, old = night(o), D = old ? [0.115, 0.125, 0.155] : [0.16, 0.14, 0.125], B = old ? [0.27, 0.285, 0.33] : [0.5, 0.44, 0.36], M = mix(D, B, 0.45), R = old ? [0.18, 0.125, 0.145] : [0.34, 0.165, 0.14], n = 48, at = (a, f, l) => [x + Math.cos(a) * r * f, y + 0.5 + 0.4 * l, z + Math.sin(a) * r * f], q = (c, k = 1) => ({ tint: c, vary: 0.34, keep: true, k });
    const ring = (f, g, c, l = 0) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, k = 0.9 + 0.2 * hash(i, Math.round(f * 40)); if (f < 0.01) G.tri('white', at(a, g, l), at(b, g, l), at(0, 0, l), UP, q(c, k)); else G.quad4('white', at(a, g, l), at(b, g, l), at(b, f, l), at(a, f, l), UP, q(c, k)); } };
    ring(0.97, 1, B); ring(0.86, 0.97, D); ring(0.83, 0.86, B);
    const petals = (m, turn, f0, f1, wide, c, e, l) => { for (let i = 0; i < m; i++) { const a = (i + turn) / m * 6.2832, P = (t, s) => { const f = lerp(f0, f1, t), h = wide * Math.sin(Math.PI * Math.pow(t, 0.72)) * s; return [x + (Math.cos(a) * f - Math.sin(a) * h) * r, y + 0.5 + 0.4 * l, z + (Math.sin(a) * f + Math.cos(a) * h) * r]; }; for (let j = 0; j < 7; j++) { const t = j / 7, u = (j + 1) / 7; for (const s of [-1, 1]) { G.quad4('white', P(t, 0), P(u, 0), P(u, s * 0.82), P(t, s * 0.82), UP, q(c, s < 0 ? 0.86 : 1.06)); G.quad4('white', P(t, s * 0.82), P(u, s * 0.82), P(u, s), P(t, s), UP, q(e)); } } } };
    ring(0, 0.83, M); petals(8, 0.5, 0.42, 0.82, 0.125, D, B, 1); petals(8, 0, 0.2, 0.66, 0.11, R, B, 2); petals(6, 0.25, 0.06, 0.36, 0.085, D, B, 3); ring(0, 0.1, B, 4); ring(0, 0.07, R, 5);
  },
  /** A bed of straw on the floor with a blanket. { w = 104, d = 46, tint, pillow } */
  strawbed(G, x, y, z, o = {}) {
    const w = o.w ?? 104, d = o.d ?? 46, a = x - w / 2, n = 9, h = 8, C = o.tint ?? [0.5, 0.36, 0.3]; for (let i = 0; i < n; i++) { const p = a + w * i / n, q = a + w * (i + 1) / n, e = 7 * hash(i, x), f = 7 * hash(i + 1, x); G.quad4('straw', [p, y, z - d / 2 - e], [q, y, z - d / 2 - f], [q, y + h, z - d / 2 + 5], [p, y + h, z - d / 2 + 5], [0, 0.5, -0.86], { vary: 0.3, keep: true, k: 0.8, tint: [0.86, 0.74, 0.54] }); G.quad4('straw', [p, y + h, z - d / 2 + 5], [q, y + h, z - d / 2 + 5], [q, y + h + 1, z + d / 2], [p, y + h + 1, z + d / 2], UP, { vary: 0.3, keep: true, tint: [0.92, 0.8, 0.58] }); }
    const m = 6; for (let i = 0; i < m; i++) { const p = a + w * (0.3 + 0.66 * i / m), q = a + w * (0.3 + 0.66 * (i + 1) / m), u = (e) => h + 3 + 2.4 * Math.sin(e * 1.9 + x), k = 0.86 + 0.24 * (i % 2), t = { tint: C, vary: 0.12, keep: true, k }; G.quad4('cloth', [p, y + u(i), z - d / 2 + 2], [q, y + u(i + 1), z - d / 2 + 2], [q, y + u(i + 1) + 2, z + d / 2 - 3], [p, y + u(i) + 2, z + d / 2 - 3], UP, t); G.quad4('cloth', [p, y + 2 + 3 * hash(i, 4), z - d / 2 - 5], [q, y + 2 + 3 * hash(i + 1, 4), z - d / 2 - 5], [q, y + u(i + 1), z - d / 2 + 2], [p, y + u(i), z - d / 2 + 2], [0, 0.4, -0.9], { ...t, k: k * 0.8 }); }
    G.lathe('cloth', a + 16, z + 2, [[10, y + h], [13, y + h + 4], [9, y + h + 8], [0, y + h + 9]], 10, { sq: 1.3, tint: [0.84, 0.8, 0.7], vary: 0.06 }); shadow(G, x, y, z, w * 0.56, d * 0.6, 0.4);
  },
});
