// env kit - pieces of PIECE 2, fifth part (ROOMS, 2026-12-23): the one large thing on each wall of tonight's convent. Same shape as props8.js. Loaded by build.js after props10.js. What only changes a wall's colour is in skins.js.
import { hash, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { KMATS } from './mats.js';
import { SKINS, skinTint } from './skins.js';
import { cane } from './props7.js';

const FWD = [0, 0, -1], SX = [1, 0, 0], SY = [0, 1, 0], v3 = (k) => [k, k, k];
/** the colour of the wall `skin` at a place (null = plain lime) */
const wallCol = (skin, x, y, z) => skin ? skinTint(skin, KMATS[SKINS[skin].mat].tint, x, y, z) : KMATS.lime.tint;

Object.assign(PROPS, {
  /**
   * A great field where the plaster has come down and the wall's bones show (or, with `proud`, the last plaster that still hangs on a bare wall). (x, y) = its middle on the far wall z.
   * { w, h (its whole width and height), seed, skin (the wall it lies on), mat = 'oldbrick', tint, proud }. In the wall's own light, not lifted like a thing: it belongs to the wall. About 450 triangles
   */
  barefield(G, x, y, z, o = {}) {
    const W = (o.w ?? 300) / 2, H = (o.h ?? 180) / 2, sd = o.seed ?? Math.round(x), n = o.proud ? 64 : 52, l0 = G.lift, base = o.skin ? SKINS[o.skin].mat : 'lime', mat = o.mat ?? 'oldbrick', T = o.tint ?? [1.5, 1.2, 1.08], q = { ua: SX, va: SY, keep: true, vary: 0.2 }; G.lift = false;
    const R = Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832, c = Math.cos(a), s = Math.sin(a); return 0.52 + 0.46 * vnoise(c * 1.6 + sd * 1.3, s * 1.6 + sd) + (o.proud ? 0.2 : 0.3) * (vnoise(c * 4.4 + sd, s * 4.4 + 7) - 0.5) + (o.proud ? 0.045 : 0.1) * (hash(k, sd) - 0.5); });
    const P = (k, g, d, add = 0) => { const a = (k % n) / n * 6.2832, r = R[k % n] * g; return [x + Math.cos(a) * (r * W + add), y + Math.sin(a) * (r * H + add), z - d]; }, up = (k) => Math.sin((k % n) / n * 6.2832), col = (p) => wallCol(o.skin, p[0], p[1], z);
    const hue = (p) => { const m = vnoise(p[0] / 110 + sd, p[1] / 90 + 3), w = vnoise(p[0] / 60 + sd, 1.5) * Math.max(0, Math.min(1, (p[1] - y) / H * 0.5 + 0.6)); return o.proud ? [1.12 - 0.3 * m - 0.4 * w, 1.06 - 0.3 * m - 0.38 * w, 0.98 - 0.32 * m - 0.36 * w] : v3(0.82 + 0.34 * m); };   // large soft clouds only: a small pattern would show the fan's rays
    for (let k = 0; k < n; k++) {
      const a = up(k), b = up(k + 1);
      if (o.proud) {   // an island of plaster a finger thick: its lower edge throws a shadow on the wall under it
        const s0 = 0.98 - 0.6 * Math.max(0, -a), s1 = 0.98 - 0.6 * Math.max(0, -b), p = P(k, 1, 0.5), r = P(k + 1, 1, 0.5); G.quad4(base, p, r, P(k + 1, 1, 0.5, 9), P(k, 1, 0.5, 9), FWD, { ...q, tint: col(p), mul: [v3(s0), v3(s1), v3(1), v3(1)] });
        const e0 = 1.08 + 0.34 * a, e1 = 1.08 + 0.34 * b; G.quad4(mat, P(k, 1, 1), P(k + 1, 1, 1), P(k + 1, 1, 1.7, -2.4), P(k, 1, 1.7, -2.4), FWD, { ...q, tint: T, mul: [v3(e0 * 0.8), v3(e1 * 0.8), v3(e0), v3(e1)] });
      } else {         // a hole in the plaster: its upper edge throws the shadow into the hole, its lower edge catches the light
        const p = P(k, 1, 1.5, 2.6), e0 = a > 0 ? 0.72 - 0.3 * a : 0.86 - 0.5 * a, e1 = b > 0 ? 0.72 - 0.3 * b : 0.86 - 0.5 * b; G.quad4(base, p, P(k + 1, 1, 1.5, 2.6), P(k + 1, 1, 0.9), P(k, 1, 0.9), FWD, { ...q, tint: col(p), mul: [v3(e0), v3(e1), v3(e1), v3(e0)] });
      }
      const s0 = o.proud ? 1 : 0.94 - 0.66 * Math.max(0, a), s1 = o.proud ? 1 : 0.94 - 0.66 * Math.max(0, b), d = o.proud ? 1.7 : 0.7, in0 = o.proud ? -2.4 : 0;
      G.quad4(mat, P(k, 1, d, in0), P(k + 1, 1, d, in0), P(k + 1, 1, d, -10), P(k, 1, d, -10), FWD, { ...q, tint: T, mul: [v3(s0), v3(s1), hue(P(k + 1, 1, 0, -10)), hue(P(k, 1, 0, -10))] });
      for (const [g, f, e] of [[1, 0.66, -10], [0.66, 0.33, 0]]) G.quad4(mat, P(k, g, d, e), P(k + 1, g, d, e), P(k + 1, f, d), P(k, f, d), FWD, { ...q, tint: T, mul: [hue(P(k, g, 0, e)), hue(P(k + 1, g, 0, e)), hue(P(k + 1, f, 0)), hue(P(k, f, 0))] }); G.tri(mat, P(k, 0.33, d), P(k + 1, 0.33, d), [x, y, z - d], FWD, { ...q, tint: T, mul: [hue(P(k, 0.33, 0)), hue(P(k + 1, 0.33, 0)), hue([x, y])] });
    }
    G.lift = l0;
  },
  /** A crack that has come down a wall from the roof, and the roots that made it. (x, y) = where it begins, at the top; { h (how far down), lean (px over its whole length), seed, roots = 4, r = 3.6, tint } */
  rootcrack(G, x, y, z, o = {}) {
    const h = o.h ?? 300, sd = o.seed ?? Math.round(x), m = 22, K = { emis: 1, tint: [0.012, 0.012, 0.018], vary: 0, keep: true }, C = [[x, y]]; for (let i = 1; i <= m; i++) C.push([C[i - 1][0] + (o.lean ?? 0) / m + (hash(i, sd) - 0.5) * 26, y - h * i / m]);
    const wd = (i) => 5.4 * Math.pow(1 - i / (m + 1), 0.7) * (0.7 + 0.6 * hash(sd, i)), seg = (a, b, u, v) => { G.quad4('white', [a[0] - u, a[1], z - 0.9], [a[0] + u, a[1], z - 0.9], [b[0] + v, b[1], z - 0.9], [b[0] - v, b[1], z - 0.9], FWD, K); G.quad4('white', [a[0] + u, a[1], z - 0.95], [a[0] + u + 1.5, a[1], z - 0.95], [b[0] + v + 1.3, b[1], z - 0.95], [b[0] + v, b[1], z - 0.95], FWD, { tint: [0.5, 0.5, 0.52], vary: 0, keep: true }); };
    for (let i = 0; i < m; i++) { seg(C[i], C[i + 1], wd(i), wd(i + 1)); if (i > 1 && hash(i * 2.1, sd) > 0.58) { let p = C[i], s = hash(i, sd + 3) > 0.5 ? 1 : -1, u = wd(i) * 0.6; for (let j = 0; j < 3; j++) { const q = [p[0] + s * (12 + 18 * hash(i, j)), p[1] - 8 - 22 * hash(j, i + sd)]; seg(p, q, u, u * 0.6); p = q; u *= 0.6; } } }
    const T = o.tint ?? [0.95, 0.82, 0.74]; for (let i = 0; i < (o.roots ?? 4); i++) { const s = i - ((o.roots ?? 4) - 1) / 2, e = 0.45 + 0.55 * hash(i, sd + 9), Q = []; for (let j = 0; j <= 6; j++) { const c = C[Math.min(m, Math.round(j / 6 * m * e))]; Q.push([c[0] + s * (3 + j * 2.2) + (hash(i * 7 + j, sd) - 0.5) * 9, c[1], z - 2.5 - 4 * hash(j, i) - (j === 0 ? 3 : 0)]); } cane(G, Q, sd + i * 11, { r: (o.r ?? 3.6) * (1 - 0.13 * i), n: 20, thorns: 0, leaves: 0, tint: T }); }
  },
  /** Gold stars on a painted sky, some lost. (x, y) = its lower left corner on the far wall; { w, h, n, off: [[u0, u1]] where none may lie } */
  starsky(G, x, y, z, o = {}) {
    const w = o.w ?? 600, h = o.h ?? 100, n = o.n ?? 40, sd = o.seed ?? 5, cols = Math.max(1, Math.round(Math.sqrt(n * w / h))), rows = Math.max(1, Math.round(n / cols));
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const u = w * (i + 0.5 + (r % 2) * 0.5 + 0.34 * (hash(i, r + sd) - 0.5)) / cols, v = h * (r + 0.5 + 0.3 * (hash(r, i + sd) - 0.5)) / rows, lost = vnoise(u / 90 + sd, v / 60); if (u > w - 6 || lost > 0.66 || (o.off ?? []).some(([a, b]) => u > a && u < b)) continue;
      const s = 3 + 3.4 * Math.pow(hash(i * 3 + r, sd), 2), e = s * 0.24, c = [x + u, y + v], k = 1.25 - 0.9 * lost, t = { tint: [1.0 * k, 0.74 * k, 0.34 * k], vary: 0, keep: true }, p = (a, b) => [c[0] + a, c[1] + b, z - 1];
      G.quad4('white', p(0, -s * 1.3), p(e, 0), p(0, s * 1.3), p(-e, 0), FWD, t); G.quad4('white', p(-s, 0), p(0, -e), p(s, 0), p(0, e), FWD, t);
    }
  },
});
