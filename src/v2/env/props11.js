// env kit - pieces of PIECE 2, fifth part (ROOMS, 2026-12-23): the one large thing on each wall of tonight's convent. Same shape as props8.js. Loaded by build.js after props10.js. What only changes a wall's colour is in skins.js.
import { hash, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { KMATS } from './mats.js';
import { SKINS, skinTint } from './skins.js';
import { WEAR } from './wear.js';
import { pic, wallPlane } from './props9.js';
import { cane } from './props7.js';

const FWD = [0, 0, -1], SX = [1, 0, 0], SY = [0, 1, 0], SZ = [0, 0, 1], v3 = (k) => [k, k, k];
/** the colour of the wall `skin` at a place (null = plain lime) */
const wallCol = (skin, x, y, z) => skin ? skinTint(skin, KMATS[SKINS[skin].mat].tint, x, y, z) : KMATS.lime.tint;

Object.assign(PROPS, {
  /**
   * The wall at the camera's back. Every face of it looks north: play never draws it (back faces are culled), only a story's picture that looks south sees it - there was black nothing behind the hunter at the supper.
   * (x = its west end, z = its face) { w, h = 330, panel = 112: oak to that height, win: [x of each window], mat, tint, gone, seed }. side: 'L' = the same for the east end of a room, which stands open towards the camera of play: it looks west, (x, z) = its north end; play sees it only from inside the room
   */
  southwall(G, x, y, z, o = {}) {
    const w = o.w ?? 600, h = o.h ?? 330, p = o.panel ?? 112, old = o.old ?? WEAR.age === 'now', side = o.side ?? 'B', W = side === 'B' ? wallPlane(x + w, y, z, 'B') : wallPlane(x, y, z, side), { N } = W, n = Math.ceil(w / 64), m = Math.ceil((h - p) / 56), T = o.tint ?? (old ? [0.86, 0.8, 0.78] : [1.04, 1.1, 1.24]), at = (i, j) => W.P(w * i / n, p + (h - p) * j / m, 0), sh = (px, py, pz) => (o.k ?? 1) * (0.72 + 0.28 * Math.min(1, (py - y - p) / 60)) * (0.62 + 0.38 * Math.min(1, (y + h - py) / 70)) * (0.9 + 0.2 * vnoise((px + pz) / 90, py / 70));
    const sk = old && o.skin ? SKINS[o.skin] : null, tint = sk ? undefined : T, was = G.wash, l0 = G.lift; if (side !== 'B') G.lift = false;   // a side wall that play sees stands in the wall's own light: lifted like a thing it was a white sheet beside its brown neighbour
    if (sk) G.wash = side === 'B' ? (a, b, c) => sk.at(a, b, c) : (a, b, c) => sk.at(c, b, c);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) G.quad4(sk ? sk.mat : o.mat ?? (old ? 'lime' : 'wall97'), at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), N, { ua: W.ua, va: [0, 1, 0], keep: true, vary: 0, tint, shade: sh });
    G.wash = was; G.lift = l0;
    if (p) { const c = W.P(0, 0, 0); PROPS.panelling(G, c[0], c[1], c[2], { w, h: p, side, gone: o.gone ?? 0.1, seed: o.seed ?? 31, face: side === 'B' }); }
    for (const wx of o.win ?? []) {
      const a = wx - 38, b = wx + 38, c = y + 146, d = y + 268, F = (u, v, e) => [b - (b - a) * u, c + (d - c) * v, z + e], R = { tint: old ? [0.5, 0.46, 0.46] : [0.84, 0.68, 0.56], keep: true, vary: 0.12 };
      pic(G, old ? 'window_now' : 'window97', (s, t) => F(s, t, 1.2), N, { nu: 1, nv: 2, sub: [0, 0, 0.66, 0.68], emis: old ? 0.8 : 1.15, tint: old ? [1, 0.86, 0.9] : [0.92, 0.98, 1.05] });
      for (const [u0, u1, v0, v1] of [[-0.1, 0, -0.06, 1.06], [1, 1.1, -0.06, 1.06], [0, 1, 1, 1.06], [-0.16, 1.16, -0.13, -0.06]]) { G.quad4('timber', F(u0, v0, 7), F(u1, v0, 7), F(u1, v1, 7), F(u0, v1, 7), N, R); }
    }
  },
  /**
   * A great field where the plaster has come down and the wall's bones show (or, with `proud`, the last plaster that still hangs on a bare wall). (x, y) = its middle on the far wall z.
   * { w, h (its whole width and height), seed, skin (the wall it lies on), mat = 'oldbrick', tint, proud }. In the wall's own light, not lifted like a thing: it belongs to the wall. About 270 triangles (proud 400)
   */
  barefield(G, x, y, z, o = {}) {
    if (o.proud) return PROPS.lastplaster(G, x, y, z, o);   // MEND 2: it was a thick plate laid on the wall
    const W = (o.w ?? 300) / 2, H = (o.h ?? 180) / 2, sd = o.seed ?? Math.round(x), n = o.proud ? 44 : 38, l0 = G.lift, base = o.skin ? SKINS[o.skin].mat : 'lime', mat = o.mat ?? 'oldbrick', T = o.tint ?? [1.5, 1.2, 1.08], q = { ua: SX, va: SY, keep: true, vary: 0.2 }; G.lift = false;
    const R = Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832, c = Math.cos(a), s = Math.sin(a); return 0.52 + 0.46 * vnoise(c * 1.6 + sd * 1.3, s * 1.6 + sd) + (o.proud ? 0.2 : 0.3) * (vnoise(c * 4.4 + sd, s * 4.4 + 7) - 0.5) + (o.proud ? 0.045 : 0.1) * (hash(k, sd) - 0.5); });
    const P = (k, g, d, add = 0) => { const a = (k % n) / n * 6.2832, r = R[k % n] * g; return [x + Math.cos(a) * (r * W + add), y + Math.sin(a) * (r * H + add), z - d]; }, up = (k) => Math.sin((k % n) / n * 6.2832), col = (p) => wallCol(o.skin, p[0], p[1], z);
    const hue = (p) => { const m = vnoise(p[0] / 110 + sd, p[1] / 90 + 3), w = vnoise(p[0] / 60 + sd, 1.5) * Math.max(0, Math.min(1, (p[1] - y) / H * 0.5 + 0.6)); return o.proud ? [1.12 - 0.3 * m - 0.4 * w, 1.06 - 0.3 * m - 0.38 * w, 0.98 - 0.32 * m - 0.36 * w] : v3(0.82 + 0.34 * m); };   // large soft clouds only: a small pattern would show the fan's rays
    for (let k = 0; k < n; k++) {
      const a = up(k), b = up(k + 1);
      if (o.proud) {   // an island of plaster a finger thick: its lower edge throws a shadow on the wall under it
        const s0 = 0.98 - 0.6 * Math.max(0, -a), s1 = 0.98 - 0.6 * Math.max(0, -b), p = P(k, 1, 0.5), r = P(k + 1, 1, 0.5); G.quad4(base, p, r, P(k + 1, 1, 0.5, 9), P(k, 1, 0.5, 9), FWD, { ...q, tint: col(p), mul: [v3(s0), v3(s1), v3(1), v3(1)] });
        const e0 = 1.08 + 0.34 * a, e1 = 1.08 + 0.34 * b; G.quad4(mat, P(k, 1, 1), P(k + 1, 1, 1), P(k + 1, 1, 1.7, -2.4), P(k, 1, 1.7, -2.4), FWD, { ...q, tint: T, mul: [v3(e0 * 0.8), v3(e1 * 0.8), v3(e0), v3(e1)] });
      } else {         // a hole in the plaster: its upper edge throws the shadow into the hole, its lower edge catches the light
        const wd = (i) => 0.9 + 1.9 * hash(i % n, sd + 6), p = P(k, 1, 1.5, wd(k)), t = col(p), e0 = a > 0 ? 0.66 - 0.3 * a : 0.62 - 0.12 * a, e1 = b > 0 ? 0.66 - 0.3 * b : 0.62 - 0.12 * b; G.quad4(base, p, P(k + 1, 1, 1.5, wd(k + 1)), P(k + 1, 1, 0.9), P(k, 1, 0.9), FWD, { ...q, tint: [t[0] * 0.5 + 0.5, t[1] * 0.5 + 0.46, t[2] * 0.5 + 0.4], mul: [v3(e0), v3(e1), v3(e1), v3(e0)] });
      }
      const s0 = o.proud ? 1 : 0.94 - 0.66 * Math.max(0, a), s1 = o.proud ? 1 : 0.94 - 0.66 * Math.max(0, b), d = o.proud ? 1.7 : 0.7, in0 = o.proud ? -2.4 : 0;
      G.quad4(mat, P(k, 1, d, in0), P(k + 1, 1, d, in0), P(k + 1, 1, d, -10), P(k, 1, d, -10), FWD, { ...q, tint: T, mul: [v3(s0), v3(s1), hue(P(k + 1, 1, 0, -10)), hue(P(k, 1, 0, -10))] });
      for (const [g, f, e] of [[1, 0.5, -10]]) G.quad4(mat, P(k, g, d, e), P(k + 1, g, d, e), P(k + 1, f, d), P(k, f, d), FWD, { ...q, tint: T, mul: [hue(P(k, g, 0, e)), hue(P(k + 1, g, 0, e)), hue(P(k + 1, f, 0)), hue(P(k, f, 0))] }); G.tri(mat, P(k, 0.5, d), P(k + 1, 0.5, d), [x, y, z - d], FWD, { ...q, tint: T, mul: [hue(P(k, 0.5, 0)), hue(P(k + 1, 0.5, 0)), hue([x, y])] });
    }
    G.lift = l0;
  },
  /**
   * MEND 2: the last plaster on a bare wall: a thin skin that still holds under the ceiling and comes down in torn tongues and islands, stained by water, grey where it lets go; the masonry of the wall begins at its broken
   * edge (no plate, no rim). (x, y) = the middle of the field it may cover, z = the wall's face. { w, h, top = 398 (the ceiling line it hangs from), seed, skin, mat, tint, floor = 0 (what fell lies there), heap: false }
   */
  lastplaster(G, x, y, z, o = {}) {
    const w = o.w ?? 300, top = o.top ?? 398, y0 = y - (o.h ?? 180) / 2 - 24, h = top - y0, x0 = x - w / 2, sd = o.seed ?? 3, C = 13, nx = Math.ceil(w / C), ny = Math.ceil(h / C), mat = o.mat ?? 'wall97', T = o.tint ?? [1.62, 1.4, 1.1], l0 = G.lift, base = o.skin ? SKINS[o.skin].mat : 'lime'; G.lift = false;
    const f = (a, b) => { const u = Math.abs((a - x) / (w / 2)), v = (top - b) / h; return 0.5 - 0.86 * v - 0.62 * Math.pow(u, 4) + 1.15 * (vnoise(a / 66 + sd, b / 80 + 3) - 0.5) + 0.55 * (vnoise(a / 29 + sd, b / 25 + 9) - 0.5) + 0.26 * (vnoise(a / 11 + sd, b / 10) - 0.5); };
    const tone = (a, b, v) => { const m = vnoise(a / 62 + sd, b / 46), r = vnoise(a / 17 + sd * 2, 3.7), run = Math.max(0, r - 0.45) * 1.1 * vnoise(a / 40, b / 130 + sd), rim = 0.03 + 0.26 * vnoise(a / 24 + sd, b / 21 + 4), u = Math.min(1, Math.max(0, (v - rim) / 0.05)), k = (1.02 - 0.42 * m - 0.6 * run) * (0.7 + 0.3 * u), g = 1 - u; return [k * T[0], k * T[1] * (0.99 - 0.05 * m - 0.1 * g), k * T[2] * (0.97 - 0.12 * m - 0.14 * g)]; };   // near the torn edge the white skim is gone and the brown first coat shows
    const q = { ua: SX, va: SY, keep: true, vary: 0.1 }, at = (p, d) => [p[0], p[1], z - d], put = (P) => { const M = P.map((p) => tone(p[0], p[1], p[2])); for (let i = 1; i + 1 < P.length; i++) G.tri(mat, at(P[0], 1.1), at(P[i], 1.1), at(P[i + 1], 1.1), FWD, { ...q, mul: [M[0], M[i], M[i + 1]] }); };
    const V = []; for (let i = 0; i <= nx; i++) { V.push([]); for (let j = 0; j <= ny; j++) { const a = x0 + w * i / nx + (i && i < nx ? (hash(i, j + sd) - 0.5) * 7 : 0), b = y0 + h * j / ny + (j && j < ny ? (hash(j, i + sd) - 0.5) * 7 : 0); V[i].push([a, b, i === 0 || i === nx || j === 0 ? -0.2 : f(a, b)]); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (const t of [[V[i][j], V[i + 1][j], V[i + 1][j + 1]], [V[i][j], V[i + 1][j + 1], V[i][j + 1]]]) {
      const n = t.filter((p) => p[2] > 0).length; if (!n) continue; if (n === 3) { put(t); continue; }
      const I = [], X = []; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (a[2] > 0) I.push(a); if (a[2] > 0 !== b[2] > 0) { const s = a[2] / (a[2] - b[2]), m = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, 0]; I.push(m); X.push(m); } } put(I);
      const [a, b] = X, c = t.find((p) => (p[2] > 0) !== (n === 2)), sg = n === 2 ? 1 : -1; let ox = c[0] - (a[0] + b[0]) / 2, oy = c[1] - (a[1] + b[1]) / 2; { const ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1, nxx = -ey / l, nyy = ex / l, d = (ox * nxx + oy * nyy) * sg < 0 ? -1 : 1; ox = nxx * d; oy = nyy * d; }   // (ox, oy) = out of the plaster
      const dn = Math.max(0, -oy), lt = Math.max(0, oy * 0.7 + ox * 0.4), sh = 0.86 - 0.42 * dn, wd = 2 + 4 * dn, R = (p, e) => [p[0] + ox * e, p[1] + oy * e];   // under a torn edge the wall lies in its thin shadow; an edge that looks up to the light is a pale broken line
      const wc = (p) => wallCol(o.skin, p[0], p[1], z); G.quad4(base, at(a, 0.5), at(b, 0.5), at(R(b, wd), 0.5), at(R(a, wd), 0.5), FWD, { ...q, tint: wc(a), mul: [v3(sh), v3(sh), v3(1), v3(1)] }); const e = 0.72 + 0.24 * lt - 0.22 * dn; G.quad4(mat, at(a, 1.2), at(b, 1.2), at(R(b, -1.5), 1.2), at(R(a, -1.5), 1.2), FWD, { ...q, mul: [v3(e), v3(e), tone(b[0], b[1], 0.06), tone(a[0], a[1], 0.06)] });
    }
    // fine cracks run on through what still holds
    for (let i = 0; i < 4; i++) { let p = [x0 + w * (0.16 + 0.68 * hash(i, sd)), top - 6], s = hash(sd, i) > 0.5 ? 1 : -1; for (let j = 0; j < 9; j++) { const b = [p[0] + s * 5 + (hash(i * 9 + j, sd) - 0.5) * 17, p[1] - 9 - 8 * hash(j, i)]; if (f(p[0], p[1]) < 0.03 || f(b[0], b[1]) < 0.03) break; const u = 0.42 - 0.03 * j; G.quad4('white', at([p[0] - u, p[1]], 1.4), at([p[0] + u, p[1]], 1.4), at([b[0] + u, b[1]], 1.4), at([b[0] - u, b[1]], 1.4), FWD, { tint: [0.3, 0.25, 0.2], vary: 0, keep: true }); p = b; } }
    // what came down lies along the foot of the wall
    if (o.heap !== false) for (let k = 0; k < 24; k++) { const px = x + (hash(k, sd) - 0.5) * w * 0.9, u = hash(k * 1.7, sd + 2), pz = z - 10 - 46 * u * u, a = hash(k, sd + 4) * 6.28, r = 1.6 + 8 * hash(sd, k) ** 2.2, fl = o.floor ?? 0, h1 = 0.9 + r * 0.16, c = [0, 1, 2, 3].map((j) => [px + Math.cos(a + j * 1.57) * r * (0.7 + 0.5 * hash(j, k)), fl + 0.3, pz + Math.sin(a + j * 1.57) * r * 0.8]); for (let j = 0; j < 4; j++) { const A = c[j], B = c[(j + 1) % 4]; if ((A[2] + B[2]) / 2 > pz + r * 0.3) continue; G.tri(mat, A, B, [px, fl + h1, pz], [Math.cos(a + (j + 0.5) * 1.57) * 0.6, 0.7, -0.4], { ua: SX, va: SZ, keep: true, vary: 0.3, k: 0.34 + 0.16 * hash(k, 8), tint: T }); } }
    G.lift = l0;
  },
  /** A crack that has come down a wall from the roof, and the roots that made it. (x, y) = where it begins, at the top; { h (how far down), lean (px over its whole length), seed, roots = 4, r = 3.6, tint } */
  rootcrack(G, x, y, z, o = {}) {
    const h = o.h ?? 300, sd = o.seed ?? Math.round(x), m = 22, K = { tint: [0.03, 0.026, 0.03], vary: 0, keep: true }, C = [[x, y]]; for (let i = 1; i <= m; i++) C.push([C[i - 1][0] + (o.lean ?? 0) / m + (hash(i, sd) - 0.5) * 26, y - h * i / m]);
    const wd = (i) => 5.4 * Math.pow(1 - i / (m + 1), 0.7) * (0.7 + 0.6 * hash(sd, i)), seg = (a, b, u, v) => { G.quad4('white', [a[0] - u, a[1], z - 0.9], [a[0] + u, a[1], z - 0.9], [b[0] + v, b[1], z - 0.9], [b[0] - v, b[1], z - 0.9], FWD, K); G.quad4('white', [a[0] + u, a[1], z - 0.95], [a[0] + u + 1.5, a[1], z - 0.95], [b[0] + v + 1.3, b[1], z - 0.95], [b[0] + v, b[1], z - 0.95], FWD, { tint: [0.5, 0.5, 0.52], vary: 0, keep: true }); };
    for (let i = 0; i < m; i++) { seg(C[i], C[i + 1], wd(i), wd(i + 1)); if (i > 1 && hash(i * 2.1, sd) > 0.58) { let p = C[i], s = hash(i, sd + 3) > 0.5 ? 1 : -1, u = wd(i) * 0.6; for (let j = 0; j < 3; j++) { const q = [p[0] + s * (12 + 18 * hash(i, j)), p[1] - 8 - 22 * hash(j, i + sd)]; seg(p, q, u, u * 0.6); p = q; u *= 0.6; } } }
    const T = o.tint ?? [0.95, 0.82, 0.74]; for (let i = 0; i < (o.roots ?? 4); i++) { const s = i - ((o.roots ?? 4) - 1) / 2, e = 0.45 + 0.55 * hash(i, sd + 9), Q = []; for (let j = 0; j <= 6; j++) { const c = C[Math.min(m, Math.round(j / 6 * m * e))]; Q.push([c[0] + s * (3 + j * 2.2) + (hash(i * 7 + j, sd) - 0.5) * 9, c[1], z - 2.5 - 4 * hash(j, i) - (j === 0 ? 3 : 0)]); } cane(G, Q, sd + i * 11, { r: (o.r ?? 3.6) * (1 - 0.13 * i), n: 13, thorns: 0, leaves: 0, tint: T }); }
  },
  /** Gold stars on a painted sky, some lost. (x, y) = its lower left corner on the far wall; { w, h, n, off: [[u0, u1]] where none may lie } */
  starsky(G, x, y, z, o = {}) {
    const w = o.w ?? 600, h = o.h ?? 100, n = o.n ?? 40, sd = o.seed ?? 5, cols = Math.max(1, Math.round(Math.sqrt(n * w / h))), rows = Math.max(1, Math.round(n / cols));
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const u = w * (i + 0.5 + (r % 2) * 0.5 + 0.34 * (hash(i, r + sd) - 0.5)) / cols, v = h * (r + 0.5 + 0.3 * (hash(r, i + sd) - 0.5)) / rows, lost = vnoise(u / 90 + sd, v / 60); if (u > w - 6 || lost > 0.66 || (o.off ?? []).some(([a, b]) => u > a && u < b)) continue;
      if ((o.hole ?? []).some(([a, b, p, q]) => ((x + u - a) / p) ** 2 + ((y + v - b) / q) ** 2 < 1)) continue;   // no painted star where the plaster it was painted on is gone
      const s = 3 + 3.4 * Math.pow(hash(i * 3 + r, sd), 2), e = s * 0.24, c = [x + u, y + v], k = 1.25 - 0.9 * lost, t = { tint: [1.0 * k, 0.74 * k, 0.34 * k], vary: 0, keep: true }, p = (a, b) => [c[0] + a, c[1] + b, z - 1];
      G.quad4('white', p(0, -s * 1.3), p(e, 0), p(0, s * 1.3), p(-e, 0), FWD, t); G.quad4('white', p(-s, 0), p(0, -e), p(s, 0), p(0, e), FWD, t);
    }
  },
});
