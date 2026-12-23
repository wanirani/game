// env kit - pieces of PIECE 2, sixth part (DRESS, 2026-12-23; docs/v2/ENV_KIT.md 27.13): the hill's bank and gorge, the feast's garlands. Same shape as props8.js. Loaded by build.js.
import { hash, sm, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { WEAR } from './wear.js';
import { tuft } from './life.js';
import { fieldrock } from './props7.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const UP = [0, 1, 0], FWD = [0, 0, -1], SX = [1, 0, 0], SY = [0, 1, 0], SZ = [0, 0, 1];
const lerp = (a, b, t) => a + (b - a) * t;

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
});
