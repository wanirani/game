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
/** a round plate, pan or dish on a wall or a shelf, its face to the camera: rim, well, a gleam at its upper left */
function dish(G, x, y, z, r, T, k = 1) {
  const n = 14, p = (i, f, d) => [x + Math.cos(i / n * 6.2832) * r * f, y + Math.sin(i / n * 6.2832) * r * f, z - d];
  for (let i = 0; i < n; i++) { const l = 0.8 + 0.5 * Math.max(0, Math.cos(i / n * 6.2832 - 2.2)), m = 0.8 + 0.5 * Math.max(0, Math.cos(i / n * 6.2832 + 0.94)); G.quad4('metal', p(i, 1, 1.5), p(i + 1, 1, 1.5), p(i + 1, 0.7, 2.6), p(i, 0.7, 2.6), FWD, { tint: T, vary: 0, keep: true, k: k * l }); G.tri('metal', p(i, 0.7, 2.6), p(i + 1, 0.7, 2.6), [x, y, z - 1.4], FWD, { tint: T, vary: 0, keep: true, k: k * m * 0.86 }); }
}
/** a cup of silver on a foot */
const cup = (G, x, y, z, T, s = 1) => { G.lathe('metal', x, z, [[4.6 * s, y], [4.4 * s, y + 1 * s], [1.4 * s, y + 2.4 * s], [1.3 * s, y + 5 * s], [3.8 * s, y + 7.4 * s], [5.2 * s, y + 11.5 * s], [5.4 * s, y + 15.6 * s]], 10, { tint: T, vary: 0, keep: true }); G.quad4('white', [x - 3.2, y + 8.5, z - 5], [x - 2, y + 8.5, z - 5], [x - 2.1, y + 14, z - 5.3], [x - 3.5, y + 14, z - 5.3], FWD, { emis: 1, tint: mix([0.2, 0.2, 0.24], T, 0.46), keep: true, vary: 0 }); };

Object.assign(PROPS, {
  /**
   * The supper of the seven: one table for both nights, so that the frame is the same. places: [[u, side, 'own'?]] along it (u from its middle, side -1 = towards the camera).
   *   1697 (old false)          bowls full of soup, loaves, candles that burn
   *   tonight, phase 0          that same evening stopped: the table whole and drained to red, flames that do not move, cups of silver; only the bowl marked 'own' keeps its colour
   *   tonight, phase 0 -> 1     the hour goes on: the red leaves the wood, the wood is a hundred years old and falls to dust; seven cups of silver stay in a row on the floor (rowAt: [x of each] from its middle)
   */
  suppertable(G, x, y, z, o = {}) {
    const w = o.w ?? 700, h = o.h ?? 52, d = o.d ?? 64, old = night(o), ph = old ? o.phase ?? 0 : 0, P = o.places ?? [], x0 = x - w / 2, x1 = x + w / 2, red = old ? 1 - sm(0, 0.35, ph) : 0, age = old ? sm(0.1, 0.5, ph) : 0, fall = old ? sm(0.35, 0.98, ph) : 0, gone = ph >= 0.981;
    const RED = [0.9, 0.2, 0.17], W = mix(mix(OAK, RED, red), [0.36, 0.33, 0.34], age), T = (c, r = red) => mix(c, [Math.max(...c) * 0.95, Math.max(...c) * 0.17, Math.max(...c) * 0.15], r * 0.9), sag = (px, py) => { const q = Math.max(0, Math.min(1, fall * 1.6 - 0.6 * hash(Math.round(px / 90), 3))); return y + (py - y) * (1 - q) + 0.3; }, q4 = (a, b, c, e, n, t) => G.quad4('wood', a, b, c, e, n, { vary: 0.14, keep: true, ...t });
    const B = (a, ya, za, b, yb, zb, k = 1) => { const p = (px, py, pz) => [px, sag(px, py), pz + (py - y) * 0.3 * fall], t = { tint: W, k }; q4(p(a, ya, za), p(b, ya, za), p(b, yb, za), p(a, yb, za), FWD, t); q4(p(a, yb, za), p(b, yb, za), p(b, yb, zb), p(a, yb, zb), UP, { ...t, k: k * 1.12 }); q4(p(a, ya, zb), p(a, ya, za), p(a, yb, za), p(a, yb, zb), WEST, { ...t, k: k * 0.8 }); q4(p(b, ya, za), p(b, ya, zb), p(b, yb, zb), p(b, yb, za), EAST, { ...t, k: k * 0.8 }); };
    if (!gone) {
      const n = Math.max(2, Math.round(w / 116));
      for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) B(x0 + w * j / n, y + h - 6, z - d / 2 + d * i / 3 + 0.6, x0 + w * (j + 1) / n, y + h, z - d / 2 + d * (i + 1) / 3 - 0.6, 0.88 + 0.2 * hash(i, 3) + 0.06 * hash(j, i));
      for (let i = 0; i < Math.max(2, Math.round(w / 180)); i++) { const m = Math.max(2, Math.round(w / 180)), px = x0 + 22 + (w - 54) * i / (m - 1); B(px, y, z - d / 2 + 8, px + 10, y + h - 6, z - d / 2 + 18, 0.72); B(px, y, z + d / 2 - 18, px + 10, y + h - 6, z + d / 2 - 8, 0.6); B(px - 2, y, z - d / 2 + 5, px + 12, y + 5, z + d / 2 - 5, 0.7); }
      B(x0 + 24, y + 15, z - 3, x1 - 24, y + 21, z + 3, 0.6);
      for (const s of o.benches ?? [-1, 1]) { const bz = z + s * (d / 2 + 26), m = Math.max(1, Math.round((w - 40) / 220)); for (let j = 0; j < m; j++) { const a = x0 + 20 + (w - 40) * j / m, b = a + (w - 40) / m; B(a + 1, y + 24, bz - 10, b - 1, y + 29, bz + 10, 0.95); for (const px of [a + 16, b - 22]) B(px, y, bz - 8, px + 6, y + 24, bz + 8, 0.7); } }
    }
    let nc = 0; const row = o.rowAt ?? [];
    for (const [u, s, own] of P) {
      const bx = x + u, bz = z + s * (d / 2 - 15), r = own ? 0 : red, C = T(old && !own ? [0.6, 0.5, 0.44] : [0.74, 0.5, 0.34], r), yy = sag(bx, y + h), S = T([0.8, 0.56, 0.26], r);
      if (!gone) {
        G.lathe('white', bx, bz, [[4, yy], [8, yy + 3], [10.6, yy + 8], [9.6, yy + 8.4], [8, yy + 6]], 11, { tint: C, vary: 0, keep: true });
        for (let k = 0; k < 10; k++) G.tri('white', [bx, yy + 6.6, bz], [bx + Math.cos((k + 1) * 0.6283) * 8.8, yy + 6.6, bz + Math.sin((k + 1) * 0.6283) * 8.8], [bx + Math.cos(k * 0.6283) * 8.8, yy + 6.6, bz + Math.sin(k * 0.6283) * 8.8], UP, { ...(own && old ? { emis: 0.8 * (1 - fall), tint: [1, 0.66, 0.3] } : { tint: S, vary: 0 }), keep: true });
        G.tube('metal', [bx + 13, yy + 0.8, bz - 6], [bx + 15, yy + 0.8, bz + 6], 0.8, 0.6, 4, { tint: T(PEWTER, r), vary: 0 }); G.lathe('metal', bx + 15, bz + 7, [[2.4, yy], [2.4, yy + 1.6]], 6, { tint: T(PEWTER, r), vary: 0, cap: true });
      }
      if (own || !(old || o.cups)) continue;
      if (row.length) { const q = sm(0.45, 0.95, ph), tx = x + (row[nc] ?? 0), k = nc++; cup(G, lerp(bx - 17, tx, q), lerp(y + h, y + 0.4, q * q) , lerp(bz + s * -4, z, q), mix(T(SILVER), SILVER, 1 - red), 1 + 0.4 * q); shadow(G, tx, y, z, 8, 5, 0.5 * (k >= 0));
        if (q > 0) for (let e = 0, D = 1 - 0.9 * Math.max(0, q - 0.6) / 0.4; e < 12; e++) { const c = (i, f) => [tx + 1.6 + Math.cos(i * 0.5236) * 19 * f, y + 0.95, z - 1.5 + Math.sin(i * 0.5236) * 12 * f], sh = (v) => (r) => { const l = G.litAt(r[0], y, r[2]), k1 = v(r); return [l[0] * k1, l[1] * 0.95 * k1, l[2] * 0.9 * k1]; }, F = sh((r) => { const g = Math.min(1, Math.hypot((r[0] - tx - 1.6) / 19, (r[2] - z + 1.5) / 12)); return D + (1 - D) * Math.max(0, (g - 0.4) / 0.6); }), t = { ua: SX, va: SZ, keep: true, vary: 0, emis: F }; G.tri('planks', c(0, 0), c(e, 0.4), c(e + 1, 0.4), UP, t); G.quad4('planks', c(e, 0.4), c(e + 1, 0.4), c(e + 1, 1), c(e, 1), UP, t); }   // (ROOMS) the shadow each cup stands in: the boards once more, darker (a live part has no soft shadows of the kit)
      } else cup(G, bx - 17, y + h, bz + s * -4, SILVER);
    }
    if (!gone) for (const f of o.loaves ?? [0.24, 0.5, 0.76]) {
      const lx = x0 + w * f, yy = sag(lx, y + h), c = lx + 30; G.lathe('white', lx, z + 1, [[11, yy], [14, yy + 3], [13, yy + 8], [7, yy + 11.6], [0, yy + 12.4]], 12, { sq: 0.68, tint: T([0.66, 0.42, 0.22]), vary: 0.2 }); for (const e of [-5, 0, 5]) G.quad('white', [lx + e - 0.8, yy + 10.6, z - 5.4], [1.6, 0, 1], [1.4, 1.6, 5], FWD, { tint: T([0.92, 0.76, 0.5]), vary: 0, keep: true });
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
    const C = [[0.72, 0.84, 1.05], PEWTER, COPPER, [1.2, 1.1, 0.9]]; for (const [r, yy] of S.entries()) { const m = Math.round(w / 27); for (let i = 0; i < m; i++) { if (old && hash(i + r * 9, Math.round(x)) < 0.55) continue; const px = a + 14 + (w - 28) * i / (m - 1), k = Math.floor(hash(i, r + 4) * 4), T = old ? [0.5, 0.52, 0.58] : C[k]; if (r === 0 && i % 3 === 1) { const c = old ? GREY : [[0.72, 0.46, 0.3], [0.5, 0.58, 0.62], [0.8, 0.74, 0.6]][i % 3]; G.lathe('white', px, z - 11, [[5, yy], [7.4, yy + 7], [4.4, yy + 15], [5.4, yy + 20]], 10, { tint: c, vary: 0, cap: true, capK: 0.3 }); G.tube('white', [px + 5, yy + 16, z - 12], [px + 10, yy + 10, z - 12], 1, 1, 4, { tint: c, vary: 0 }); } else dish(G, px, yy + 11.4, z - 6, 11, T, 0.9); } }
    shadow(G, x, y, z - d, w * 0.55, 16, 0.45);
  },
  /** Pans and ladles on an iron rail along a wall. { w = 150, n } y = the rail */
  copperrail(G, x, y, z, o = {}) {
    const w = o.w ?? 150, n = o.n ?? 6, old = night(o), I = { tint: old ? RUST : IRON, vary: 0 }; G.tube('metal', [x - w / 2, y, z - 7], [x + w / 2, y, z - 7], 1.5, 1.5, 5, I); for (const s of [-1, 1]) G.box('metal', x + s * (w / 2 - 8) - 1.5, y - 2, z - 7, x + s * (w / 2 - 8) + 1.5, y + 2, z, { faces: 'FLRT', ...I });
    for (let i = 0; i < n; i++) { const px = x - w / 2 + 14 + (w - 28) * i / (n - 1), r = i % 3 === 2 ? 4 : 8 + 5 * hash(i, 5), L = 12 + 6 * hash(i, 8); G.tube('metal', [px, y + 1, z - 8], [px, y - L, z - 5], 1, 1.4, 4, { tint: old ? RUST : [1, 0.62, 0.4], vary: 0 }); dish(G, px, y - L - r + 1, z - 3, r, old ? [0.5, 0.42, 0.38] : COPPER, 0.92 + 0.16 * hash(i, 2)); }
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
