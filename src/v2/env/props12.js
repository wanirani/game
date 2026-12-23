// env kit - pieces of PIECE 2, sixth part (DRESS, 2026-12-23; docs/v2/ENV_KIT.md 27.13): the hill's bank and gorge, the feast's garlands. Same shape as props8.js. Loaded by build.js.
import { hash, sm, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { WEAR } from './wear.js';
import { tuft } from './life.js';
import { fieldrock, rose } from './props7.js';
import { bakedDef, bakedProp } from './baked.js';
import './props8.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const UP = [0, 1, 0], FWD = [0, 0, -1], SX = [1, 0, 0], SY = [0, 1, 0], SZ = [0, 0, 1];
const lerp = (a, b, t) => a + (b - a) * t;
const night = (o) => o.old ?? WEAR.age === 'now';
/** the hand-built shapes that stand in as long as the second pack is not there (or for a part that says `code`) */
const OLD = { pew: PROPS.pew, cot: PROPS.cot };

Object.assign(PROPS, {
  /**
   * What grows and lies on the upper edge of an `earthbank` (same x, z, w, d, h, gap), so that it is no ruler's line: humps of turf, places where the turf has slid off and the earth
   * shows, stones, long grass in clumps, a root that loops over the edge. { seed, wild (how long the grass is) }. Nothing of it is a box.
   */
  bankbrow(G, x, y, z, o = {}) {
    const { w, d, h } = o, sd = o.seed ?? 5, wild = o.wild ?? (WEAR.age === 'now' ? 1 : 0.6), Y = y + h, g = o.gap ?? [w, w];
    const run = (P, len, nx, nz, id) => { const C = (u, out, yy) => { const p = P(u); return [p[0] + nx * out, yy, p[1] + nz * out]; }, ax = nx ? SZ : SX, bx = nx ? SX : SZ;
      for (let u = 6, i = 0; u < len - 26; i++) { const r = hash(i + id, sd), l = 30 + 40 * hash(sd, i * 1.7 + id), e = Math.min(len - 4, u + l), m = (u + e) / 2, q = { ua: ax, va: bx, vary: 0.2 };
        if (r > 0.36) {   // a hump of turf: up from the hanging lip, over, and down onto the level
          const hh = 7 + 11 * hash(i, id + 3), n = 4, H = (k) => hh * Math.sin(k / n * 3.1416) * (0.8 + 0.4 * hash(i, k)); for (let k = 0; k < n; k++) { const a = lerp(u, e, k / n), b = lerp(u, e, (k + 1) / n), ha = H(k), hb = H(k + 1);
            G.quad4('sod', C(a, 15, Y - 7), C(b, 15, Y - 7), C(b, 6, Y + hb), C(a, 6, Y + ha), [nx * 0.6, 0.7, nz * 0.6], { ...q, va: SY, mul: [[0.62, 0.62, 0.62], [0.62, 0.62, 0.62], [1.12, 1.12, 1.06], [1.12, 1.12, 1.06]] }); G.quad4('sod', C(a, 6, Y + ha), C(b, 6, Y + hb), C(b, -26, Y + 0.6), C(a, -26, Y + 0.6), UP, { ...q, mul: [[1.12, 1.12, 1.06], [1.12, 1.12, 1.06], [1, 1, 1], [1, 1, 1]] }); }
          const c = C(m, 4, 0); for (let k = 0; k < (r > 0.66 ? 2 : 1); k++) tuft(G, c[0] + ax[0] * (k * 11 - 5), Y + hh * 0.7, c[2] + ax[2] * (k * 11 - 5), (22 + 18 * hash(i, sd + k)) * wild, 7, i * 7 + id + k); }
        else if (r > 0.17) {   // the turf has slid off: bare earth from the edge inwards
          const dp = 12 + 14 * hash(i, id), a = C(u, 13, Y - 6), b = C(e, 13, Y - 6), c = C(e - 5, -dp * 0.7, Y + 0.9), f = C(u + 6, -dp, Y + 0.9), t = C(m, 9, Y + 0.9), K = [0.5, 0.42, 0.38], K2 = [0.86, 0.74, 0.66]; G.quad4('soil', a, b, C(e, 9, Y + 0.8), C(u, 9, Y + 0.8), [nx, 0.4, nz], { ...q, va: SY, mul: [K, K, K2, K2] }); G.quad4('soil', C(u, 9, Y + 0.8), C(e, 9, Y + 0.8), c, f, UP, { ...q, mul: [K2, K2, [1, 0.94, 0.84], [1, 0.94, 0.84]] });
          fieldrock(G, t[0] - nx * 8, Y, t[2] - nz * 8, 8 + 6 * hash(i, 2), 6 + 5 * hash(i, 4), i * 9 + id, 0.5); }
        else { const c = C(m, 1, 0); fieldrock(G, c[0], Y - 1, c[2], 11 + 7 * hash(i, 7), 9 + 6 * hash(i, 8), i * 5 + id, 0.65); tuft(G, c[0] + ax[0] * 15, Y, c[2] + ax[2] * 15, 22 * wild, 6, i * 3 + id); }
        if (hash(i * 2.3, id) > 0.62) { const s = (hash(i, 1) - 0.5) * 16, A = C(m, -14, Y + 1), B = C(m + s * 0.4, 9, Y + 5), D = C(m + s, 18, Y - 9), E = C(m + s * 1.6, 14, Y - 26 - 16 * hash(i, 9)), t = { tint: [0.56, 0.45, 0.38], vary: 0.2 }; G.tube('timber', A, B, 1.4, 2.6, 5, t); G.tube('timber', B, D, 2.6, 2.1, 5, t); G.tube('timber', D, E, 2.1, 0.6, 4, t); }
        u = e + 4 + 16 * hash(i, id * 2.1); } };
    run((u) => [x + u, z], g[0], 0, -1, 1); if (g[1] < w) run((u) => [x + g[1] + u, z], w - g[1], 0, -1, 40); if (o.right !== false) run((u) => [x + w, z + u], d, 1, 0, 80);
  },
  /**
   * The mist that lies in a gorge: soft level clouds at several depths (they are drawn with the light pools of the lamps: no draw call, no picture, nothing that moves), the deeper the denser.
   * x, z = its middle, y = its upper level. { w, d, c, a, n (clouds in a row), rows, dy, seed }
   */
  gorgemist(G, x, y, z, o = {}) {
    const w = o.w ?? 1400, n = o.n ?? 6, rows = o.rows ?? 3, dy = o.dy ?? 46, c = o.c ?? [0.3, 0.32, 0.42], a = o.a ?? 0.5, sd = o.seed ?? 3;
    for (let j = rows - 1; j >= 0; j--) for (let i = 0; i < n; i++) { const r = (w / n) * (0.72 + 0.4 * hash(i, j + sd)); fx(G).pools.push({ x: x - w / 2 + w * (i + 0.5 + 0.6 * (hash(j, i + sd) - 0.5)) / n, y: y - dy * j - 12 * hash(i, j), z: z + 10 * j + (hash(i * 3, j) - 0.5) * (o.d ?? 90), r, c, a: a * (0.6 + 0.5 * hash(i + 2, j)) * (0.7 + 0.3 * j) }); }
  },
  // ───────── the second pack in its places (assets/v2/props2; boxes and places as the parts give them) ─────────
  /** a row of the chapel: two benches of the pack side by side in the one long bench's place. The sitter looks at the altar, so the camera sees the back */
  pew(G, x, y, z, o = {}) {
    const d = bakedDef('r_pew'); if (!d || o.code) return OLD.pew(G, x, y, z, o); const w = o.w ?? 170, old = night(o), one = d.hi[0] - d.lo[0], h = o.bh ?? 56, s = h / d.h, sd = Math.round(x + z);
    for (const e of [-1, 1]) { const r = old ? (hash(sd, e) - 0.5) * 0.1 : 0; bakedProp(G, 'r_pew', x + e * w * 0.252, y, z + 3 + (old ? 3 * hash(sd, e + 2) : 0), { h, sx: (w * 0.49) / (one * s), sz: 0.94, rot: r, k: (old ? 0.64 : 0.98) * (0.86 + 0.28 * hash(sd, e + 5)), tint: old ? [0.74, 0.84, 1.08] : [1.06, 0.96, 0.84], shadow: false }); }
    fx(G).shadows.push({ x, y, z: z + 3, rx: w * 0.56, rz: 19, a: 0.5 });
  },
  /** a bed of the sick room; o.lying: somebody lies in it, a sheet drawn over him from the pillow to the foot */
  cot(G, x, y, z, o = {}) {
    if (!bakedDef('r_bed') || o.code) return OLD.cot(G, x, y, z, o); const old = night(o), sd = Math.round(x);
    bakedProp(G, 'r_bed', x, y, z, { h: 57, sx: 1.04, rot: old ? (hash(sd, 1) - 0.5) * 0.09 : 0, flip: hash(sd, 3) > 0.5, k: (old ? 0.76 : 1.06) * (0.9 + 0.2 * hash(sd, 7)), tint: old ? [0.74, 0.8, 0.96] : [1.06, 0.98, 0.86], shadow: false }); fx(G).shadows.push({ x, y, z, rx: 38, rz: 60, a: 0.5 });
    if (o.lying) { const m = 8, C = [0.86, 0.8, 0.7], H = (f, u) => y + 33 + (f > 0.9 ? 12 : f > 0.78 ? 7 : 9 + 5 * Math.sin(f * 5)) * Math.exp(-u * u * 3.4) + 1.6 * hash(f * 9, u * 5), P = (i, j) => { const f = i / m, u = -1 + j / 3; return [x + u * 26, Math.abs(u) > 0.99 ? y + 20 - 5 * hash(i, j) : H(f, u), lerp(z - 53, z + 40, f)]; }; for (let i = 0; i < m; i++) for (let j = 0; j < 6; j++) G.quad4('white', P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), UP, { tint: C, vary: 0.1, keep: true, k: (j === 0 || j === 5 ? 0.66 : j === 1 || j === 4 ? 0.86 : 1) * (i % 2 ? 1.04 : 0.95) }); }
  },
  r_lectern() {}, r_arbour() {}, r_gate() {},   // (without the pack: nothing stands there)
  /**
   * Light that falls on a floor in any direction: four corners [[x, z], ...] - the first two lie at the door or window it comes through, the last two where it ends. It fades along its way and to its sides;
   * at its rim it is the floor's own light, so no edge is seen. { at, y, mat (the floor's own material), c, k, base }
   */
  lightfall(G, x, y, z, o = {}) {
    const [A, B, C, D] = o.at, n = 8, m = 10, c = o.c ?? [0.3, 0.39, 0.56], k = o.k ?? 1, mat = o.mat ?? 'quarry', P = (u, f) => [lerp(lerp(A[0], B[0], u), lerp(D[0], C[0], u), f), y + 0.8, lerp(lerp(A[1], B[1], u), lerp(D[1], C[1], u), f)];
    const E = (u, f) => { const p = P(u, f), q = k * Math.pow(1 - f, 1.2) * sm(0, 0.03 + (o.soft ?? 0), f + 0.02) * (1 - Math.pow(Math.abs(2 * u - 1), 4)), l = G.litAt(p[0], y, p[2]), w = G.matWash?.[mat]?.(p[0], y, p[2]) ?? [1, 1, 1]; return [(c[0] * q + l[0] * 0.96) * w[0], (c[1] * q + l[1] * 0.95) * w[1], (c[2] * q + l[2] * 0.96) * w[2]]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) G.quad4(mat, P(i / n, j / m), P((i + 1) / n, j / m), P((i + 1) / n, (j + 1) / m), P(i / n, (j + 1) / m), UP, { ua: SX, va: SZ, vary: 0, emis: 1, tint: [1, 1, 1], mul: [E(i / n, j / m), E((i + 1) / n, j / m), E((i + 1) / n, (j + 1) / m), E(i / n, (j + 1) / m)], keep: true });
  },
  /**
   * The feast's garland along a wall that faces the camera: swags of leaves, wheat and pale roses between nails, a paper lantern under every nail. x0..x1, y = the nails, z = the wall's face. { at: [x of the nails], sag, lamps, seed }
   */
  garland(G, x, y, z, o = {}) {
    const at = o.at, sd = o.seed ?? 3, sag = o.sag ?? 26, LF = [[0.2, 0.32, 0.12], [0.3, 0.36, 0.13], [0.15, 0.25, 0.11], [0.52, 0.36, 0.12]];
    for (let q = 0; q + 1 < at.length; q++) { const a = at[q], b = at[q + 1], n = Math.max(6, Math.round((b - a) / 9)), S = (t) => [lerp(a, b, t), y - sag * 4 * t * (1 - t), z - 5]; let p = S(0); const L = G.litAt((a + b) / 2, y - 20, z - 20);
      for (let i = 1; i <= n; i++) { const r = S(i / n), id = q * 40 + i; for (let e = 0; e < 3; e++) { const an = (e - 1) * 1.15 + (hash(id, e) - 0.5) * 0.9 - 1.57, l = 8 + 5 * hash(e, id), cx = Math.cos(an), cy = Math.sin(an), w = 2.7, zz = r[2] - 1 - e * 0.8; G.quad4('white', [r[0], r[1] + 2, zz], [r[0] + cx * l * 0.5 - cy * w, r[1] + 2 + cy * l * 0.5 + cx * w, zz - 1.4], [r[0] + cx * l, r[1] + 2 + cy * l, zz - 0.5], [r[0] + cx * l * 0.5 + cy * w, r[1] + 2 + cy * l * 0.5 - cx * w, zz - 1.4], FWD, { tint: LF[(hash(id, e + 4) * 4) | 0], k: 0.9 + 0.6 * hash(e, id + 2), vary: 0, keep: true, L }); }
        if (i % 4 === 2) rose(G, r[0], r[1], r[2] - 3.4, 5.4 + 1.6 * hash(id, 1), id, hash(id, 8) > 0.4 ? [0.95, 0.76, 0.7] : [0.74, 0.16, 0.13], L); p = r; } }
    if (o.lamps !== false) for (const [i, a] of at.entries()) PROPS.paperlamp(G, a, y - 6, z - 9, { hang: true, seed: i + sd });
  },
  /** a paper lantern: hangs from y (hang) or stands on y */
  paperlamp(G, x, y, z, o = {}) {
    const r = o.r ?? 7.4, h = o.h ?? 17, y0 = o.hang ? y - h - 5 : y + 1, c = o.c ?? [1, 0.7, 0.34]; if (o.hang) G.tube('metal', [x, y + 4, z], [x, y0 + h, z], 0.7, 0.7, 3, { tint: [0.3, 0.27, 0.26], vary: 0 });
    for (const [a, b, ra, rb, ea, eb] of [[0, 0.3, 0.55, 0.95, 0.85, 1.25], [0.3, 0.7, 0.95, 0.95, 1.25, 1.1], [0.7, 1, 0.95, 0.5, 1.1, 0.6]]) G.lathe('white', x, z, [[r * ra, y0 + h * a], [r * rb, y0 + h * b]], 8, { emis: (p) => { const t = (p[1] - y0 - h * a) / (h * (b - a)), e = ea + (eb - ea) * t; return [c[0] * e, c[1] * e * 0.92, c[2] * e * 0.86]; }, vary: 0 });
    G.lathe('timber', x, z, [[r * 0.55, y0 - 1.5], [r * 0.55, y0 + 0.6]], 8, { tint: [0.4, 0.28, 0.2], vary: 0 }); G.lathe('timber', x, z, [[r * 0.54, y0 + h - 0.4], [r * 0.4, y0 + h + 2], [0, y0 + h + 2]], 8, { tint: [0.4, 0.28, 0.2], vary: 0 });
    fx(G).glows.push({ x, y: y0 + h * 0.5, z: z - 5, r: o.glow ?? 40, c, flicker: true });
  },
  /**
   * A house door that stands open that night: x = its middle, z = the wall's face; the warm room behind it (painted by light alone), two leaves of the pack swung out flat to the wall. { w, h, open }
   */
  opendoor(G, x, y, z, o = {}) {
    const w = o.w ?? 84, h = o.h ?? 124, r = w / 2, ys = h - r, zz = z + 5, N = 10, M = 9, half = (v) => (v <= ys ? r : Math.sqrt(Math.max(0, r * r - (v - ys) * (v - ys)))), glow = (px, v) => { const u = px / r, f = v / h, lamp = Math.exp(-((u * 1.5) ** 2) - ((f - 0.62) * 3.2) ** 2), fl = 1 - sm(0.1, 0.24, f), side = 1 - 0.55 * Math.abs(u) ** 2; const b = (0.34 + 0.95 * lamp + 0.4 * fl) * side; return [b * 1.02, b * (0.62 + 0.1 * lamp), b * (0.26 + 0.18 * lamp)]; };
    for (let j = 0; j < M; j++) { const v0 = h * j / M, v1 = h * (j + 1) / M, a = half(v0), b = half(v1); for (let i = 0; i < N; i++) { const u0 = -1 + 2 * i / N, u1 = -1 + 2 * (i + 1) / N; G.quad4('white', [x + u0 * a, y + v0, zz], [x + u1 * a, y + v0, zz], [x + u1 * b, y + v1, zz], [x + u0 * b, y + v1, zz], FWD, { emis: 1, tint: [1, 1, 1], keep: true, vary: 0, mul: [glow(u0 * a, v0), glow(u1 * a, v0), glow(u1 * b, v1), glow(u0 * b, v1)] }); } }
    const dk = (a, b, v0, v1, e) => G.quad4('white', [x + a, y + v0, zz - 0.6], [x + b, y + v0, zz - 0.6], [x + b, y + v1, zz - 0.6], [x + a, y + v1, zz - 0.6], FWD, { emis: 1, tint: e, keep: true, vary: 0 }); dk(-r * 0.86, r * 0.86, h * 0.17, h * 0.185, [0.24, 0.12, 0.05]); dk(-r * 0.62, -r * 0.2, h * 0.185, h * 0.36, [0.2, 0.1, 0.045]); dk(-r * 0.68, -r * 0.14, h * 0.36, h * 0.385, [0.34, 0.18, 0.08]);   // a sideboard at the back of the room
    if (o.leaves !== false && bakedDef('r_gate')) for (const s of [-1, 1]) { const d = bakedDef('r_gate'), H = h * 0.86, sc = H / d.h, lw = (d.hi[0] - d.lo[0]) * sc, kx = r / lw, a = s * 1.95; bakedProp(G, 'r_gate', x + s * (r + 2) + s * Math.cos(Math.PI - 1.95) * r / 2, y + 3, z - 3 - Math.sin(Math.PI - 1.95) * r / 2, { h: H, sx: kx, rot: -a, flip: s > 0, k: 1.05, tint: [1, 0.86, 0.72], shadow: false }); }
  },
});
