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
   * shows, stones, long grass in clumps, a root that loops over the edge. { seed, wild (how long the grass is), left, corner }. Nothing of it is a box.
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
    run((u) => [x + u, z], g[0], 0, -1, 1); if (g[1] < w) run((u) => [x + g[1] + u, z], w - g[1], 0, -1, 40); if (o.right !== false) run((u) => [x + w, z + u], d, 1, 0, 80); if (o.left) run((u) => [x, z + u], d, -1, 0, 120);   // MEND 2: the side that turns away from the camera: only its brow is seen, and without it the edge is a ruler's line
    if (o.corner !== undefined) {   // MEND 2: the front and the right side of an `earthbank` leave a slit at their corner in which the bare masonry of the floor stood: earth and turf go round it (corner = the length of the front's last run; the outline is the bank's own, props7.js)
      const O = (u, k) => { const c = Math.round(u), m = 0.5 + 0.5 * Math.sin(c / 47 + 1.3 * Math.sin(c / 81 + k)); return k ? 5 + 9 * hash(c, k + 3) : 10 + 11 * m + 4 * hash(c, 3); }, hang = (u) => 0.5 + 0.34 * hash(Math.round(u / 34), 2) * (0.6 + 0.4 * Math.sin(u / 61)), lip = (u) => 7 + 8 * hash(Math.round(u / 34), 6), n = 6, A = o.corner, mx = (f, i) => lerp(f(A), f(0), i / n) * (1 + 0.1 * (hash(i % n ? i : 0, sd) - 0.3) * (i % n ? 1 : 0));
      const at = (i, out, yy) => { const a = i / n * 1.5708; return [x + w + Math.sin(a) * out, yy, z - Math.cos(a) * out]; }, N = (i) => { const a = (i + 0.5) / n * 1.5708; return [Math.sin(a), 0.3, -Math.cos(a)]; }, M = (a, b) => [a, a, b, b].map((k) => [k, k, k * 1.01]), T = { vary: 0.24, tint: [1.05, 1.02, 1.0], va: SY, keep: true };
      for (let i = 0; i < n; i++) { const ua = i < n / 2 ? SX : SZ, j = i + 1, F = (k, a) => mx((u) => O(u, 0) + 6, a), G1 = (a) => mx((u) => O(u, 1) + 2, a), H = (a) => Y - h + h * mx(hang, a), P1 = (a) => mx(lip, a);
        G.quad4('soil', at(i, F(0, i), y), at(j, F(0, j), y), at(j, G1(j), y + h * 0.5), at(i, G1(i), y + h * 0.5), N(i), { ...T, ua, mul: M(0.6, 0.9) }); G.quad4('soil', at(i, G1(i), y + h * 0.5), at(j, G1(j), y + h * 0.5), at(j, 1, y + h * 0.93), at(i, 1, y + h * 0.93), N(i), { ...T, ua, mul: M(0.92, 0.56) });
        G.quad4('sod', at(i, P1(i) + 5, H(i)), at(j, P1(j) + 5, H(j)), at(j, P1(j), Y), at(i, P1(i), Y), [N(i)[0] * 0.5, 0.8, N(i)[2] * 0.5], { ua, va: SY, vary: 0.2, k: 0.9, keep: true }); G.tri('sod', at(i, P1(i), Y), at(j, P1(j), Y), [x + w - 8, Y + 0.9, z + 8], UP, { ua: SX, va: SZ, vary: 0.2, k: 1 }); }
      const c = at(n / 2, 17, y); fieldrock(G, c[0] - 6, y, c[2] - 6, 15, 12, 31, 0.5); fieldrock(G, c[0] + 16, y, c[2] + 6, 8, 6, 37, 0.3); tuft(G, c[0] + 4, y, c[2] - 12, 15 * wild, 6, 71); const e = at(n / 2, 2, Y); tuft(G, e[0], Y, e[2], 24 * wild, 7, 73);
    }
  },
  /**
   * MEND 2: the open land beside an area, as ONE meadow with its floors: the same material, the same pattern and the same colour at the shared edge (`side` 'L' = the land lies to the left of x, 'R' = to the right),
   * coarse only far away. x = the shared edge, z..z + d along it (cut like a floor of cell 44, so both have the same corners), w = how far it reaches; it sinks to y a little away from the edge. Tufts stand over the line.
   */
  meadow(G, x, y, z, o = {}) {
    const s = o.side === 'L' ? -1 : 1, d = o.d, n = Math.max(1, Math.round(d / (o.cell ?? 44))), w = o.w ?? 3000, X = [0, 44, 92, 150, 240, 400, 700, 1300, w].filter((v, i, a) => v < w || i === a.length - 1), k0 = o.k ?? 0.84, l0 = G.lift, s0 = G.shade; G.lift = false; G.shade = null;
    const P = (i, j) => [x + s * X[i], (o.y0 ?? -0.3) + (y - (o.y0 ?? -0.3)) * sm(0, 240, X[i]), z + d * j / n], K = (i) => { const k = lerp(1, k0, sm(60, 800, X[i])); return [k, k, k]; };
    for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j < n; j += i > 4 ? 2 : 1) { const e = Math.min(n, j + (i > 4 ? 2 : 1)); G.quad4('sod', P(i, j), P(i + 1, j), P(i + 1, e), P(i, e), UP, { ua: SX, va: SZ, vary: 0.22, mul: [K(i), K(i + 1), K(i + 1), K(i)] }); }
    G.lift = true; const m = Math.round(d / (o.gap ?? 46)); for (let i = 0; i < m; i++) { const u = d * (i + hash(i, x)) / m, v = (hash(x + 3, i) - 0.35) * 190; if (vnoise((x + s * v) / 130 + 11, (z + u) / 110 + 4.4) < 0.4) continue; tuft(G, x + s * v, -0.5, z + u, 9 + 9 * hash(i, 4), 5, i * 7 + Math.round(x), undefined, 1.2); }
    G.lift = l0; G.shade = s0;
  },
  /**
   * MEND 3: what stands on the horizon, in an arc round the place (x, z = its middle), in two layers with haze between them: a mountain whose faces catch the moon, and before it wooded hills with fir tops
   * against the sky. peaks = [[degrees from straight ahead, height], ...] of the mountain (the talks' cameras turn far to the side: it goes round to where they look and falls to nothing at its ends); R, Rw = how
   * far the mountain and the woods stand; colours (as they shall appear): rock, lit, wood, haze (= the fog at the foot). Drawn in the backdrop's one texture (`soil`).
   */
  skyline(G, x, y, z, o = {}) {
    const l0 = G.lift, S = (c) => [c[0] / 0.274, c[1] / 0.24, c[2] / 0.198], q = { vary: 0, keep: true, emis: 1, tile: 9, tint: [1, 1, 1], fog: 0.1 }, R = o.R ?? 6500, Rw = o.Rw ?? 4900, r1 = Math.PI / 180, K = o.peaks, sd = o.seed ?? 3, mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)); G.lift = false;
    const A = (d, v, r) => [x + Math.sin(d * r1) * r, v, z + Math.cos(d * r1) * r], N = (d) => [-Math.sin(d * r1), 0, -Math.cos(d * r1)], d0 = K[0][0], d1 = K[K.length - 1][0], end = (d) => sm(d0, d0 + 8, d) * sm(-d1, -d1 + 8, -d), front = (d) => Math.abs(d) < 38;
    const base = (d) => { let i = 0; while (i < K.length - 2 && d > K[i + 1][0]) i++; return lerp(K[i][1], K[i + 1][1], sm(K[i][0], K[i + 1][0], d)); }, D = []; for (let d = d0; d < d1; d += front(d) ? 1.5 : 4) D.push(d + (D.length ? (hash(D.length, sd) - 0.5) * 0.7 : 0)); D.push(d1);
    const n = D.length - 1, H = (i) => base(D[i]) * end(D[i]) * (0.86 + 0.2 * vnoise(D[i] * 0.2 + 40, sd) + 0.17 * hash(i, sd + 4));
    // its body: five courses of broken faces; each corner is lit by how the rock turns there (a noise and the same noise a little to the right and below: ribs and gullies that run down slantwise)
    const F = [0, 0.3, 0.52, 0.72, 0.88, 1], V = (d, f) => vnoise(d / 3 + f * 1.7 + sd + 50, f * 2.3 + d / 23 + 9) * 0.65 + vnoise(d / 1.15 - f * 2.4 + 120, f * 5.1 + sd) * 0.35, P = (i, j) => A(D[i] + (j && j < 5 ? (hash(i, j + 7) - 0.5) : 0), y + H(i) * (F[j] + (j && j < 5 ? (hash(i * 3, j) - 0.5) * 0.08 : 0)), R);
    const C = (i, j) => { const d = D[i], f = F[j], e = V(d, f) - V(d + 0.85, f - 0.05), a = Math.max(0, i - 1), b = Math.min(n, i + 1), sl = (H(a) - H(b)) / ((D[b] - D[a]) * 113), li = Math.max(0, Math.min(1, 0.3 + sl * 0.45 + e * 2.1)); return S(mixc(o.haze, mixc(o.rock, o.lit, li * (0.4 + 0.6 * f)), Math.min(1, f * 1.35))); };
    for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) G.quad4('soil', P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), N(D[i]), { ...q, mul: [C(i, j), C(i + 1, j), C(i + 1, j + 1), C(i, j + 1)] });
    const Y = (d) => y + (o.wh ?? 300) * end(d) * (0.5 + 0.75 * vnoise(d / 12 + sd + 20, 4.4) + 0.12 * vnoise(d / 2.7 + 60, sd)), w0 = S(o.haze), w1 = S(mixc(o.haze, o.wood, 0.55)), w2 = S(o.wood);
    for (let a = d0; a < d1; a += 2.5) { const b = Math.min(d1, a + 2.5), p = Y(a), r = Y(b), c = y + (p - y) * 0.5, e = y + (r - y) * 0.5; G.quad4('soil', A(a, y, Rw), A(b, y, Rw), A(b, e, Rw), A(a, c, Rw), N(a), { ...q, mul: [w0, w0, w1, w1] }); G.quad4('soil', A(a, c, Rw), A(b, e, Rw), A(b, r + 14, Rw), A(a, p + 14, Rw), N(a), { ...q, mul: [w1, w1, w2, w2] }); }
    for (let i = 0, d = d0 + 5; d < d1 - 5; i++) {   // the firs along its crest: a dark side and one the moon touches; in groups, with gaps
      const g = vnoise(d / 3.8 + 37, sd), h = (120 + 150 * hash(i, sd + 1)) * (0.6 + 0.7 * g) * (Rw / 4800), w0 = h * 0.2 / Rw / r1, v = Y(d) - 6, e = 0.8 + 0.4 * hash(sd, i), k = S(o.wood.map((c) => c * e)), l = S(mixc(o.wood, o.lit, 0.3 * e)), nn = N(d), B = (u, f) => A(d + u, v + h * f, Rw - 4);
      for (const [w, a, b] of front(d) ? [[w0, 0, 0.5], [w0 * 0.78, 0.26, 0.74], [w0 * 0.5, 0.54, 1]] : [[w0, 0, 1]]) { G.tri('soil', B(-w, a), B(w * 0.12, a + 0.03), B(0, b), nn, { ...q, mul: [k, k, k] }); G.tri('soil', B(w * 0.12, a + 0.03), B(w, a), B(0, b), nn, { ...q, mul: [k, l, l] }); }
      d += (0.4 + 0.7 * hash(i, sd + 9)) * (g < 0.34 ? 3.4 : 1) * (front(d) ? 1 : 1.6);
    }
    G.lift = l0;
  },
  /**
   * MEND 2: the far wall of a gorge and the lip of turf over it, along x from x to x1 (both ends far outside the picture), in one piece: buttresses, clefts and ledges of bare rock, lit under the edge, cooler and darker
   * with every step down, black below -200. x..x1, y = the level of the land, z = its edge; core [a, b] = where it is cut finely; h = how deep. The rock is the plain face of ONE dressed block of the kit's stone.
   */
  gorgewall(G, x, y, z, o = {}) {
    const [ca, cb] = o.core ?? [-300, 1500], sd = o.seed ?? 4, cut = (st) => { const L = []; let v = ca; for (let g = st; v > x; g *= 1.32) { v -= g; L.unshift(Math.max(x, v)); } for (v = ca; v < cb - st * 0.5; v += st) L.push(v); L.push(cb); v = cb; for (let g = st; v < o.x1; g *= 1.32) { v += g; L.push(Math.min(o.x1, v)); } return L; };
    const lip = (u) => 5 + 24 * vnoise(u / 74 + sd, 3.1) + 13 * vnoise(u / 24 + sd, 8.7), Y = [-7, -26, -56, -92, -134, -190, -o.h], X = cut(o.seg ?? 34), m = Y.length - 1, T = o.tint ?? [0.92, 0.9, 0.96], l0 = G.lift, s0 = G.shade; G.lift = false; G.shade = null;
    const cleft = (i) => hash(i * 3.1 + sd, 6) < 0.2, bay = (u) => vnoise(u / 150 + sd * 3, 1.7), R = (i, j) => { const u = X[i], jx = j ? (hash(i, j + sd) - 0.5) * 24 : 0, b = 44 * sm(0.3, 0.75, bay(u + jx)) + 14 * vnoise(u / 41 + sd, j * 0.9) + (j % 2 ? 17 : 5) * (0.5 + hash(i * 1.7 + sd, j * 2.3)) - (cleft(i) ? 26 : 0); return [u + jx, y + Y[j] + (j && j < m ? 13 * (hash(sd + i, j) - 0.5) : 0), z - (j ? b * (0.65 + 0.12 * j) : Math.min(8, lip(u) * 0.4))]; };
    const V = X.map((_, i) => Y.map((_, j) => R(i, j))), cool = (p) => { const t = sm(0, 1, (y - p[1] - 6) / 150), q = lerp(1.12, 0.3, t) * (0.7 + 0.5 * vnoise(p[0] / 33 + sd, p[1] / 20)) * (0.55 + 0.45 * sm(0.2, 0.5, bay(p[0]))); return [q * lerp(1.02, 0.56, t), q * lerp(0.92, 0.74, t), q * lerp(0.84, 1.08, t)]; };
    const uv = (p, i, j) => { const a = 0.32 + 0.3 * hash(i, j + 3), b = 0.3 + 0.03 * hash(j, i), c = V[i][j]; return [a + Math.max(-0.03, Math.min(0.24, (p[0] - c[0]) / 330)), b + Math.max(-0.02, Math.min(0.15, (c[1] - p[1]) / 330))]; };
    const tri = (a, b, c, i, j) => { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...N) || 1, g = N[2] > 0 ? -1 / l : 1 / l; N = [N[0] * g, N[1] * g, N[2] * g]; const w = (0.42 + 1.12 * Math.max(0, N[0] * 0.62 + N[1] * 0.62 - N[2] * 0.48)) * (cleft(i) || cleft(i + 1) ? 0.6 : 1) * (0.84 + 0.32 * hash(i * 2 + sd, j)); G.tri('stone', a, b, c, FWD, { k: w, keep: true, tint: T, vary: 0, uv: [uv(a, i, j), uv(b, i, j), uv(c, i, j)], mul: [cool(a), cool(b), cool(c)] }); };
    for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j < m; j++) { const a = V[i][j + 1], b = V[i + 1][j + 1], c = V[i + 1][j], d = V[i][j]; if (hash(i, j * 3 + sd) > 0.5) { tri(a, b, c, i, j); tri(a, c, d, i, j); } else { tri(a, b, d, i, j); tri(b, c, d, i, j); } }
    // the lip: the meadow runs out over the edge in tongues, sags, and breaks off in a thick torn rim of roots and earth
    const S = cut(26); for (let i = 0; i + 1 < S.length; i++) { const a = S[i], b = S[i + 1], da = lip(a), db = lip(b), sa = 0.6 + da * 0.12, sb = 0.6 + db * 0.12, ta = 7 + 7 * hash(a, 2), tb = 7 + 7 * hash(b, 2), q = { ua: SX, va: SZ, vary: 0.22 }, D = [0.78, 0.78, 0.8], Fk = [0.62, 0.56, 0.52], F0 = [0.2, 0.18, 0.19], y1 = y - 0.2;
      G.quad4('sod', [a, y1 + 0.5, z + 14], [b, y1 + 0.5, z + 14], [b, y1 + 0.3, z - 2], [a, y1 + 0.3, z - 2], UP, { ...q, mul: [[1, 1, 1], [1, 1, 1], [1.08, 1.08, 1.04], [1.08, 1.08, 1.04]] }); G.quad4('sod', [a, y1 + 0.3, z - 2], [b, y1 + 0.3, z - 2], [b, y - sb, z - db], [a, y - sa, z - da], UP, { ...q, mul: [[1.08, 1.08, 1.04], [1.08, 1.08, 1.04], D, D] });
      G.quad4('sod', [a, y - sa, z - da], [b, y - sb, z - db], [b, y - sb - tb, z - db * 0.86 + 2], [a, y - sa - ta, z - da * 0.86 + 2], FWD, { ua: SX, va: SY, vary: 0.2, mul: [Fk, Fk, F0, F0] });
      if (a > ca && b < cb) { G.lift = true; if (hash(i, sd + 3) > 0.42) tuft(G, (a + b) / 2, y - 1, z - da * 0.5, 9 + 9 * hash(i, 6), 5, i * 3 + sd); G.lift = false; if (hash(sd, i * 1.9) > 0.66) { const k = (hash(i, 9) - 0.5) * 26, zz = z - da * 0.9 - 1; G.tube('timber', [a, y - 6, zz], [a + k * 0.5, y - 22, zz - 5], 1.5, 1, 3, { tint: [1, 0.84, 0.7], vary: 0.1 }); G.tube('timber', [a + k * 0.5, y - 22, zz - 5], [a + k, y - 34 - 18 * hash(i, 4), zz - 1], 1, 0.3, 3, { tint: [0.9, 0.76, 0.66], vary: 0.1 }); } } }
    G.lift = l0; G.shade = s0;
  },
  /**
   * MEND 2: the end wall of a room (its face looks to -x, along z) gets the order of the back wall: pilasters at `at` (z) and one string course over them. (x, y) = the wall's face, z = 0;
   * { from, to (z of the course), at, h = 330, roses: [[z, w, h]] (canes that climb it) }. It lays the things of the back wall on the end wall by a quarter turn round their foot.
   */
  endwall(G, x, y, z, o = {}) {
    const h = o.h ?? 330, lay = (name, cz, q) => { const R = Object.create(G), m = (p) => [x + (p[2] - cz), p[1], cz - (p[0] - x)], v = (n) => [n[2], n[1], -n[0]]; R._m = (k) => G._m(k); R._hidden = (n, yy, e) => G._hidden(v(n), yy, e); R._emit = (M, P, UV, N, e, fl) => G._emit(M, P.map(m), UV, Array.isArray(N[0]) ? N.map(v) : v(N), e, fl); PROPS[name](R, x, y, cz, q); };
    fx(G); for (const c of o.at) lay('pilaster', c, { h, w: o.w ?? 36, ribs: [] });
    G.box('trimstone', x - 9, y + h, o.from, x, y + h + 7, o.to, { faces: 'FLT', vary: 0.13, cell: 60 }); G.box('trimstone', x - 14, y + h + 7, o.from, x, y + h + 13, o.to, { faces: 'FLT', vary: 0.13, k: 1.1, cell: 60 });
    for (const [c, w, hh] of o.roses ?? []) lay('roseclimb', c, { w, h: hh, dens: 7, roses: 0.4, past: o.past });
  },
  /**
   * MEND 2: the round hollow of an arched niche (`guardniche`), laid on its flat dark sheet: courses of stone that run round it and close in a half dome, drawn in the light that falls into a hollow (it was one sheet with a black
   * fold down its middle). (x, y, z) and { w, h } as the niche's; { foot = 20: where its plinth ends, k = 1, lit = -1 (the light comes from the left: the right inside is lit) .. 1 }
   */
  nichehollow(G, x, y, z, o = {}) {
    const r = (o.w ?? 112) / 2, h = o.h ?? 196, ys = h - r, y0 = o.foot ?? 14, k0 = o.k ?? 1, s = -(o.lit ?? -1), n = 14, m1 = 5, m2 = 7, T = 118, l0 = G.lift; G.lift = false;
    const at = (i, j) => { const t = (i / n - 0.5) * 3.1416, up = j > m1 ? (j - m1) / m2 * 1.5708 : 0, py = j <= m1 ? y0 + (ys - y0) * j / m1 : ys + r * Math.sin(up), q = r * Math.cos(up), v = j <= m1 ? py : ys + r * up, sd = Math.sin(t) * s, dp = Math.cos(t), k = k0 * (0.2 + 0.95 * Math.max(0, sd) ** 1.6 + 0.16 * Math.max(0, -sd) ** 3) * (1 - 0.72 * Math.pow(Math.min(1, v / (ys + r * 1.5708)), 2.2)) * (0.72 + 0.28 * Math.min(1, (py - y0) / 30)) * (1 - 0.3 * dp * Math.min(1, v / ys)); return { p: [x + q * Math.sin(t), y + py, z - 1], uv: [0.13 + (t * r + 60) / T * 0.5, -(v - dp * 11) / T * 0.5], k: [k, k, k * 1.04] }; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m1 + m2; j++) { const A = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], tip = j === m1 + m2 - 1, B = tip ? A.slice(0, 3) : A, e = { uv: B.map((q) => q.uv), mul: B.map((q) => q.k), vary: 0.1, keep: true }; if (tip) G.tri('stone', A[0].p, A[1].p, A[2].p, FWD, e); else G.quad4('stone', A[0].p, A[1].p, A[2].p, A[3].p, FWD, e); }
    G.lift = l0;
  },
  /**
   * MEND 2: where a room is cut open towards the camera: the foot of the wall that stood there. Two rows of squared stones, broken off just under the floor (they shift, some are gone and the rubble of the core shows),
   * their front, a gutter's shadow and worn paving that is lost in the dark before the picture ends. So no lawn begins at an indoor floor. (x, z) = the floor's front left corner, y = the floor. { w (along x), th = 44 (the wall's
   * thickness), dep = 30 (how far the paving lies under the floor), out = 330 (where it is black), seed }. Nothing of it is higher than the floor. core, pave = other materials (a part of the house that has no rubble or flags yet would pay a draw for them), rocks: false. side: 'L' = the same foot along z beside a floor that ends to the left (w runs from z away, no paving)
   */
  cutfoot(G, x, y, z, o = {}) {
    const w = o.w, t = o.th ?? 44, dep = o.dep ?? 30, out = o.out ?? 330, sd = o.seed ?? Math.round(x * 0.1), side = o.side === 'L', l0 = G.lift; G.lift = false;
    const P = side ? (u, h, v) => [x - v, y + h, z + u] : (u, h, v) => [x + u, y + h, z - v], ax = side ? SZ : SX, bx = side ? SX : SZ, F = side ? [-1, 0, 0] : FWD, U = (a, b, i, j) => { const u = 0.3 + 0.3 * hash(i, j + sd), v = 0.285 + 0.06 * hash(j, i + sd), q = Math.min(0.26, (b - a) / 256); return (h) => [[u, v + h], [u + q, v + h], [u + q, v], [u, v]]; };
    for (let r = 0; r < 2; r++) { const v0 = t * r / 2, v1 = t * (r + 1) / 2; for (let u = r * 17, i = 0; u < w - 1; i++) { const a = u, b = Math.min(w, u + 34 + 30 * hash(i + r * 40, sd)), g = hash(i * 1.7 + r * 9, sd + 3), lost = g > (r ? 0.72 : 0.9), top = lost ? -dep * (0.55 + 0.25 * g) : -6 - 7 * g - r * 4, fr = r ? -dep : -20, kk = (0.7 + 0.4 * hash(i, r + sd)) * (lost ? 0.5 : 1), q = U(a, b, i, r), k2 = kk * 1.16, s = lost ? o.core ?? 'fieldstone' : 'stone', jt = lost ? 0 : 0.8, jz = lost ? 0 : 3 * hash(sd, i + r); u = b;
      G.quad4(s, P(a + jt, top, v1 - jz), P(b - jt, top - (lost ? 3 : 1.6) * hash(i, 4), v1 - jz), P(b - jt, top, v0), P(a + jt, top, v0), UP, { ...(lost ? { ua: ax, va: bx } : { uv: q(0.085) }), vary: 0.2, k: 1, mul: [[k2, k2, k2], [k2, k2, k2], [kk * 0.62, kk * 0.62, kk * 0.64], [kk * 0.62, kk * 0.62, kk * 0.64]] });
      if (top > fr) G.quad4(s, P(a + jt, fr, v1 - jz), P(b - jt, fr, v1 - jz), P(b - jt, top - (lost ? 3 : 1.6) * hash(i, 4), v1 - jz), P(a + jt, top, v1 - jz), F, { ...(lost ? { ua: ax, va: SY } : { uv: q(0.09) }), vary: 0.2, k: 1, mul: [[0.3 * kk, 0.3 * kk, 0.32 * kk], [0.3 * kk, 0.3 * kk, 0.32 * kk], [0.8 * kk, 0.8 * kk, 0.82 * kk], [0.8 * kk, 0.8 * kk, 0.82 * kk]] }); } }
    if (!side) { const n = Math.max(1, Math.round(w / 110)), V = [t - 6, t + 14, t + 70, t + 150, out], K = [0.3, 0.62, 0.5, 0.22, 0], c = (k) => [k, k, k * 1.02]; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) G.quad4(o.pave ?? 'slabs', P(w * i / n, -dep, V[j + 1]), P(w * (i + 1) / n, -dep, V[j + 1]), P(w * (i + 1) / n, -dep, V[j]), P(w * i / n, -dep, V[j]), UP, { ua: SX, va: SZ, vary: 0.24, mul: [c(K[j + 1]), c(K[j + 1]), c(K[j]), c(K[j])] });
      for (let i = 0; o.rocks !== false && i < w / 150; i++) { const u = w * hash(i, sd + 5), v = t + 8 + 40 * hash(sd, i), r = 5 + 8 * hash(i, 3), p = P(u, -dep, v); fieldrock(G, p[0], p[1], p[2], r, r * 0.6, i * 7 + sd, 0.3); } }
    G.lift = l0;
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
