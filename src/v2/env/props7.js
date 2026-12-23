// env kit - pieces of PIECE 2 (2026-12-23, docs/v2/ENV_KIT.md 27 "the plaster house"): the hill, the convent, the inn. Same shape as props3.js: PROPS[name](G, x, y, z, o).
// CHANGING PARTS (AREA_FORMAT 17 b): a piece named by an area's `changing` row reads o.phase, 0 = its `from`, 1 = its `to`, anything between = on the way. Baked into the
// static mesh by world/live.js while PARTS_LIVE is false; drawn live by game/parts.js afterwards (it may call the same function once per phase).
// o.old = the same thing a hundred years on.
import { hash, sm } from './geo.js';
import { PROPS } from './props.js';
import { WEAR } from './wear.js';
import { tuft } from './life.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const shadow = (G, x, y, z, rx, rz = rx * 0.6, a = 0.5) => fx(G).shadows.push({ x, y, z, rx, rz, a });
const UP = [0, 1, 0], FWD = [0, 0, -1];
const IRON = [0.42, 0.43, 0.5], RUST = [0.72, 0.42, 0.29], OAK = [0.86, 0.72, 0.6], GREY = [0.52, 0.52, 0.58], CANE = [0.34, 0.24, 0.25], CANE97 = [0.42, 0.42, 0.28];
const LEAF = [0.1, 0.13, 0.12], LEAF97 = [0.17, 0.27, 0.14], ROSE = [0.46, 0.035, 0.07], ROSE97 = [0.92, 0.7, 0.68], SILVER = [0.78, 0.84, 0.96];
const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** a horizontal turn: (u along, v across) round (cx, cz) */
const turn = (cx, cz, a) => { const c = Math.cos(a), s = Math.sin(a); return (u, y, v) => [cx + c * u - s * v, y, cz + s * u + c * v]; };

// ───────── roses and thorns ─────────
/** one open rose: two rings of petals round a dark heart. L = the light of the place (G.litAt) */
export function rose(G, x, y, z, r, seed, tint, L) {
  const a0 = hash(seed, 3) * 6.283, tl = 0.35 + 0.4 * hash(seed, 5), ring = (n, r0, r1, y0, y1, k, off) => { for (let i = 0; i < n; i++) { const a = a0 + off + i / n * 6.283, b = a + 6.283 / n * 1.12, m = (a + b) / 2, P = (t, q, h) => [x + Math.cos(t) * q, y + Math.sin(t) * q * (1 - tl * 0.35) + h * tl, z - h]; G.quad4('white', P(a, r0, y0), P(b, r0, y0), P(m + 0.34, r1, y1), P(m - 0.34, r1, y1), FWD, { tint, k: k * (0.82 + 0.36 * hash(seed + i, 7)), vary: 0, keep: true, L }); } };
  ring(5, r * 0.34, r, 1, 0, 0.92, 0); ring(4, r * 0.1, r * 0.62, 2.4, 2, 1.28, 0.6);
  G.quad4('white', [x - r * 0.2, y - r * 0.2, z - 3], [x + r * 0.2, y - r * 0.2, z - 3], [x + r * 0.2, y + r * 0.2, z - 3], [x - r * 0.2, y + r * 0.2, z - 3], FWD, { tint, k: 0.5, vary: 0, keep: true, L });
}
/**
 * a cane of a rose: a bent tapering stem through pts, with thorns, leaves and flowers. o = { r (thickness at the root), n (pieces), thorns, leaves, roses (share 0..1 of the
 * places along it), size (flower), past }
 */
export function cane(G, pts, seed, o = {}) {
  const n = o.n ?? 7, r0 = o.r ?? 3.2, past = !!o.past, T = o.tint ?? (past ? CANE97 : CANE), at = (t) => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; return [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u)); };
  const mid = at(0.5), L = G.litAt(mid[0], mid[1], mid[2]); let p = at(0);
  for (let i = 1; i <= n; i++) {
    const q = at(i / n), ra = r0 * (1 - 0.72 * (i - 1) / n), rb = r0 * (1 - 0.72 * i / n); G.tube('timber', p, q, ra, rb, r0 > 2.6 ? 5 : 4, { tint: T, vary: 0, k: 0.9 + 0.3 * hash(seed, i), L });
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    if (o.thorns !== 0) for (let j = 0; j < (o.thorns ?? 2); j++) { const f = (j + 0.5) / (o.thorns ?? 2), s = hash(seed + i, j) > 0.5 ? 1 : -1, m = [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)], h = 3 + r0 * 1.5, w = 1.5 + r0 * 0.3; G.tri('white', [m[0] - dx / l * w + nx * s * ra * 0.7, m[1] - dy / l * w + ny * s * ra * 0.7, m[2] - 1], [m[0] + dx / l * w + nx * s * ra * 0.7, m[1] + dy / l * w + ny * s * ra * 0.7, m[2] - 1], [m[0] + nx * s * (h + ra) + dx / l * 2.4, m[1] + ny * s * (h + ra) + dy / l * 2.4, m[2] - 3], FWD, { tint: past ? [0.36, 0.3, 0.2] : [0.4, 0.26, 0.25], vary: 0, keep: true, L }); }
    for (let j = 0; j < 2; j++) if (hash(seed * 1.7 + i, j + 9) < (o.leaves ?? 0.6)) { const s = j ? 1 : -1, z = p[2] - ra - 1.6, h = 7 + 6 * hash(i, seed + j), b = [p[0], p[1]], t = [b[0] + (nx * s + dx / l * 0.5) * h, b[1] + (ny * s + dy / l * 0.5) * h], wv = [dx / l * h * 0.3, dy / l * h * 0.3], c = past ? LEAF97 : LEAF, m = [(b[0] + t[0]) / 2, (b[1] + t[1]) / 2]; G.quad4('white', [b[0], b[1], z], [m[0] - wv[0], m[1] - wv[1], z - 1.6], [t[0], t[1], z - 0.6], [m[0] + wv[0], m[1] + wv[1], z - 1.6], [0, 0.5, -0.86], { tint: c, k: 0.75 + 0.8 * hash(seed + j, i), vary: 0, keep: true, L }); }
    if (i > 1 && hash(seed * 2.3, i * 3.1) < (o.roses ?? 0)) rose(G, q[0] + nx * 3, q[1] + ny * 3, q[2] - ra - 2, (o.size ?? 6.5) * (0.75 + 0.5 * hash(i, seed)), seed + i, o.rose ?? (past ? ROSE97 : ROSE), L);
    p = q;
  }
}

Object.assign(PROPS, {
  /**
   * A hedge of blood thorns, w wide, h high, d deep: canes as thick as an arm that arch over one another. phase 0 = grown shut, 1 = drawn back to its two ends (withered
   * stumps, `keep` px of them at each end; the way between is free). `past` = the hedge of a kept house in 1697: green, low, small pale roses.
   */
  thornhedge(G, x, y, z, o = {}) {
    const w = o.w ?? 300, h = o.h ?? 130, d = o.d ?? 50, ph = o.phase ?? 0, sd = o.seed ?? Math.round(x * 0.7 + z), past = !!o.past, n = Math.round((o.n ?? w / 11) * (1 - 0.6 * ph)), x0 = x - w / 2, keep = o.keep ?? 34;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, side = f < 0.5 ? 0 : 1, zz = z - d / 2 + d * hash(i, sd), hh = h * (0.5 + 0.55 * hash(sd, i * 3)) * (1 - 0.72 * ph), span = (46 + 66 * hash(i * 5, sd)) * (hash(i, sd + 4) > 0.5 ? 1 : -1) * (1 - 0.7 * ph);
      const bx = lerp(x0 + f * w, x0 + (side ? w - keep * hash(i, 7) : keep * hash(i, 7)), ph), lim = (v) => (ph > 0.5 ? (side ? Math.max(x0 + w - keep * 1.5, v) : Math.min(x0 + keep * 1.5, v)) : Math.max(x0 - 8, Math.min(x0 + w + 8, v)));
      cane(G, [[bx, y - 3, zz], [lim(bx + span * 0.2), y + hh * 0.62, zz - 7], [lim(bx + span * 0.62), y + hh, zz - 12 - 8 * hash(i, 3)], [lim(bx + span), y + hh * (0.45 + 0.3 * hash(i, 8)), zz - 9]], sd + i * 7, { r: past ? 1.7 : 2.4 + 2.6 * hash(sd, i), n: 6, thorns: past ? 0 : 2, leaves: ph > 0.5 ? 0.12 : past ? 1 : 0.62, roses: ph > 0.5 ? 0 : past ? 0.22 : 0.17, size: past ? 4.2 : 7.4, past, ...(ph > 0.5 ? { tint: [0.4, 0.36, 0.35] } : {}) });
    }
    if (ph < 0.5) shadow(G, x, y, z, w * 0.54, d * 0.8, 0.62); else for (const s of [0, 1]) shadow(G, s ? x0 + w - 18 : x0 + 18, y, z, 30, d * 0.6, 0.5);
  },
  /** Rose canes climbing a wall or a post: w wide, h high against the plane z (the canes stand 2..8 before it). dens = canes per 100 px */
  roseclimb(G, x, y, z, o = {}) {
    const w = o.w ?? 200, h = o.h ?? 160, sd = o.seed ?? Math.round(x + z), past = !!o.past, n = Math.max(2, Math.round(w / 100 * (o.dens ?? 5)));
    for (let i = 0; i < n; i++) { const bx = x - w / 2 + w * (i + 0.3 + 0.4 * hash(i, sd)) / n, hh = h * (0.45 + 0.6 * hash(sd, i)), s = (hash(i, sd + 2) - 0.5) * 90, zz = z - 3 - 6 * hash(i, 5), e = Math.max(x - w / 2, Math.min(x + w / 2, bx + s * 1.5)); cane(G, [[bx, y - 2, zz - 3], [bx + s * 0.3, y + hh * 0.4, zz], [bx - s * 0.1, y + hh * 0.75, zz - 2], [e, y + hh, zz - 1]], sd + i * 5, { r: past ? 1.6 : 2.2 + 1.5 * hash(i, sd), n: 7, thorns: past ? 0 : 1, leaves: past ? 1 : 0.8, roses: o.roses ?? (past ? 0.2 : 0.3), size: past ? 4.6 : 7, past }); }
  },

  // ───────── oak, iron and glass ─────────
  /** Two oak leaves of a gate: w (the opening), h; they hang on the outer edges and swing away from the camera (into the yard, +z). phase 0 = shut, 1 = open. old = grey, two boards gone, the straps rusted */
  oakgate(G, x, y, z, o = {}) {
    const w = o.w ?? 150, h = o.h ?? 176, ph = sm(0, 1, o.phase ?? 0), old = !!o.old, W = { tint: old ? GREY : OAK, vary: 0.22 }, I = { tint: old ? RUST : IRON, vary: 0.1, keep: true }, lw = w / 2 - 1.5, nb = 5;
    for (const s of [-1, 1]) {
      const P = turn(x + s * w / 2, z, ph * 1.48 * -s + (s > 0 ? Math.PI : 0)), sg = s > 0 ? -1 : 1, q = (u, yy, v) => P(u, y + yy, v * sg), n = (() => { const a = q(0, 0, 0), b = q(0, 0, -1); return [b[0] - a[0], 0, b[2] - a[2]]; })(), bk = [-n[0], 0, -n[2]], e = (() => { const a = q(0, 0, 0), b = q(1, 0, 0); return [b[0] - a[0], 0, b[2] - a[2]]; })();
      const slab = (u0, u1, y0, y1, v0, v1, m, t) => { G.quad4(m, q(u0, y0, v0), q(u1, y0, v0), q(u1, y1, v0), q(u0, y1, v0), n, { ...t, keep: true }); G.quad4(m, q(u0, y0, v1), q(u1, y0, v1), q(u1, y1, v1), q(u0, y1, v1), bk, { ...t, keep: true, k: 0.75 }); G.quad4(m, q(u1, y0, v0), q(u1, y0, v1), q(u1, y1, v1), q(u1, y1, v0), e, { ...t, keep: true, k: 0.8 }); G.quad4(m, q(u0, y1, v0), q(u1, y1, v0), q(u1, y1, v1), q(u0, y1, v1), UP, { ...t, keep: true }); };
      for (let i = 0; i < nb; i++) { const u0 = lw * i / nb + 0.6, u1 = lw * (i + 1) / nb - 0.6, top = h - 26 + 26 * Math.sin((i + 1) / nb * 1.45) - (old && hash(i, x + s) > 0.7 ? 34 + 20 * hash(i, 3) : 0); slab(u0, u1, 5 + (old ? 6 * hash(i, s + 4) : 0), top, -3, 3, 'wood', { ...W, k: 0.86 + 0.28 * hash(i, s + 9) }); }
      for (const fy of [0.16, 0.48, 0.8]) { const yy = h * fy; slab(1, lw * 0.92, yy - 4.4, yy + 4.4, -5.2, -3, 'metal', I); slab(-3, 4, yy - 8, yy + 8, -6, 2, 'metal', I); for (let i = 0; i < 4; i++) { const u = lw * (0.18 + 0.2 * i), a = 1.7; G.quad4('metal', q(u - a, yy - a, -6.3), q(u + a, yy - a, -6.3), q(u + a, yy + a, -6.3), q(u - a, yy + a, -6.3), n, { ...I, k: 1.4 }); } }
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, b = (i + 1) / 9 * 6.283, R = (t, r) => q(lw - 11 + Math.sin(t) * r, h * 0.42 + Math.cos(t) * r, -7.4); G.quad4('metal', R(a, 4.4), R(b, 4.4), R(b, 6.4), R(a, 6.4), n, { ...I, k: 1.2 }); }
    }
  },
  /** A tall mirror hung on (or standing before) a far wall: w x h of glass in a frame of dark oak and silver leaf. old = tarnished: black spots creep in from the rim. The glass itself is mirrors.js' (ENGINE); this is what is seen without it */
  tallmirror(G, x, y, z, o = {}) {
    const w = o.w ?? 96, h = o.h ?? 168, old = o.old ?? WEAR.age === 'now', x0 = x - w / 2, x1 = x + w / 2, y0 = y + (o.foot ?? 16), y1 = y0 + h, F = { tint: old ? [0.42, 0.4, 0.44] : [0.62, 0.5, 0.42], vary: 0.12 }, S = { tint: old ? [0.5, 0.54, 0.6] : SILVER, vary: 0.1 }, zg = z - 3;
    const g0 = old ? [0.1, 0.13, 0.18] : [0.2, 0.2, 0.24], g1 = old ? [0.2, 0.26, 0.34] : [0.4, 0.38, 0.4], N = 4, M = 6;
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const c = (a, b) => mix(g0, g1, Math.max(0, Math.min(1, 0.5 + 0.5 * Math.sin((a / N) * 2.6 + (b / M) * 3.1 - 0.6)))), q = (a, b) => [x0 + w * a / N, y0 + h * b / M, zg]; G.quad4('white', q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), FWD, { tint: [1, 1, 1], vary: 0, emis: (p) => c((p[0] - x0) / w * N, (p[1] - y0) / h * M), fog: 1 }); }
    if (old) for (let i = 0; i < 16; i++) { const a = hash(i, x), side = i % 4, u = side === 0 ? 3 + 6 * hash(i, 2) : side === 1 ? w - 3 - 6 * hash(i, 2) : a * w, v = side === 2 ? 3 + 7 * hash(i, 4) : side === 3 ? h - 3 - 7 * hash(i, 4) : a * h, r = 2.4 + 4.5 * hash(i, 9), c = [x0 + u, y0 + v]; const pt = []; for (let k = 0; k < 6; k++) { const t = k / 6 * 6.283, q = r * (0.7 + 0.5 * hash(k, i)); pt.push([Math.max(x0, Math.min(x1, c[0] + Math.cos(t) * q)), Math.max(y0, Math.min(y1, c[1] + Math.sin(t) * q)), zg - 0.5]); } G.poly('white', pt, FWD, { tint: [0.05, 0.05, 0.06], vary: 0 }); }
    G.box('timber', x0 - 9, y0 - 9, z - 7, x0, y1 + 9, z, { faces: 'FLRT', ...F }); G.box('timber', x1, y0 - 9, z - 7, x1 + 9, y1 + 9, z, { faces: 'FLRT', ...F }); G.box('timber', x0, y0 - 9, z - 7, x1, y0, z, { faces: 'FT', ...F }); G.box('timber', x0, y1, z - 7, x1, y1 + 9, z, { faces: 'FT', ...F });
    for (const [a, b, c, d] of [[x0 - 2, y0 - 2, x0 + 1.6, y1 + 2], [x1 - 1.6, y0 - 2, x1 + 2, y1 + 2], [x0, y0 - 2, x1, y0 + 1.6], [x0, y1 - 1.6, x1, y1 + 2]]) G.quad('metal', [a, b, z - 7.6], [c - a, 0, 0], [0, d - b, 0], FWD, S);
    const T = (u, v) => [x + u, y1 + 9 + v, z - 6]; G.poly('timber', [T(-w * 0.36, 0), T(w * 0.36, 0), T(w * 0.2, 12), T(0, 21), T(-w * 0.2, 12)], FWD, F); rose(G, x, y1 + 18, z - 8, 8, 5, S.tint, G.litAt(x, y1, z));
    for (const s of [-1, 1]) { G.lathe('metal', x + s * (w / 2 + 4.5), z - 6, [[2, y1 + 9], [4.4, y1 + 13], [2.4, y1 + 17], [0, y1 + 23]], 7, S); if (o.stand) { G.box('timber', x + s * w * 0.42 - 4, y, z - 16, x + s * w * 0.42 + 4, y0 - 6, z + 6, { faces: 'FLRT', ...F }); } }
    if (o.stand) shadow(G, x, y, z - 4, w * 0.6, 20, 0.5);
  },
  /** A lantern stand: a stone foot, an iron post with an arm and an empty hook, a drip dish. Sera's call is free beside it (r 120): the hook is where she hangs her lantern */
  lanternstand(G, x, y, z, o = {}) {
    const h = o.h ?? 138, old = o.old ?? WEAR.age === 'now', I = { tint: old ? [0.5, 0.42, 0.42] : IRON, vary: 0.08, keep: true }, B = { tint: [0.9, 0.72, 0.42], vary: 0, keep: true };
    G.lathe('trimstone', x, z, [[19, y], [19, y + 6], [15, y + 8], [13.5, y + 15], [9, y + 18]], 8, { cap: true, vary: 0.12 });
    G.lathe('metal', x, z, [[3.4, y + 18], [2.6, y + 24], [2.4, y + h * 0.5], [4.2, y + h * 0.52], [2.4, y + h * 0.56], [2.2, y + h - 8], [4, y + h - 6], [2, y + h], [0, y + h + 9]], 8, I);
    let p = [x + 2, y + h - 12, z - 1]; for (const q of [[x + 14, y + h - 2, z - 3], [x + 25, y + h - 3, z - 4], [x + 28, y + h - 12, z - 4], [x + 24, y + h - 16, z - 4], [x + 21, y + h - 12, z - 4]]) { G.tube('metal', p, q, 1.7, 1.5, 5, I); p = q; }
    G.tube('metal', [x + 2, y + h - 36, z - 1], [x + 15, y + h - 4, z - 3], 1.3, 1.3, 4, I);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; G.tri('metal', [x + Math.cos(a) * 3, y + h * 0.52, z + Math.sin(a) * 3 - 0.5], [x + Math.cos(a + 0.5) * 3, y + h * 0.52, z + Math.sin(a + 0.5) * 3 - 0.5], [x + Math.cos(a + 0.25) * 9, y + h * 0.56, z + Math.sin(a + 0.25) * 9 - 0.5], [0, 0.7, -0.7], B); }   // a small brass rose round the knop: the convent's sign
    if (old) for (let i = 0; i < 3; i++) tuft(G, x - 18 + i * 17, y, z - 13, 11, 4, Math.round(x + i * 7));
    shadow(G, x, y, z, 24, 15, 0.5);
  },
  /** A prayer candle on an iron pricket, unlit (the flame is the lights layer's): the wick stands at y + h */
  prayercandle(G, x, y, z, o = {}) {
    const h = o.h ?? 92, I = { tint: WEAR.age === 'now' ? [0.44, 0.4, 0.42] : IRON, vary: 0.08, keep: true };
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 2.1; G.tube('metal', [x + Math.cos(a) * 13, y, z + Math.sin(a) * 11], [x, y + 13, z], 1.6, 1.8, 4, I); }
    G.lathe('metal', x, z, [[2.4, y + 11], [1.8, y + 20], [1.7, y + h * 0.44], [3.6, y + h * 0.47], [1.7, y + h * 0.5], [1.8, y + h - 36], [8.5, y + h - 33], [9.4, y + h - 30]], 8, { ...I, cap: true });
    G.lathe('white', x, z, [[5.6, y + h - 30], [4.9, y + h - 27], [4.5, y + h - 4], [3.5, y + h - 2]], 9, { tint: [0.9, 0.86, 0.72], vary: 0, cap: true });
    G.tube('white', [x, y + h - 2, z], [x + 0.6, y + h + 2.4, z], 0.6, 0.4, 3, { tint: [0.1, 0.09, 0.09], vary: 0 });
    shadow(G, x, y, z, 14, 9, 0.4);
  },
});

// ───────── the hill ─────────
Object.assign(PROPS, {
  /** The side gate of the graveyard, across x (the way runs along x): two capped piers at z -+ w / 2 and an iron leaf at each, swung out along the way. old = rust, one leaf off its hinge, the first wild rose */
  sidegate(G, x, y, z, o = {}) {
    const w = o.w ?? 140, h = o.h ?? 132, old = o.old ?? WEAR.age === 'now', I = { tint: old ? [0.46, 0.34, 0.3] : IRON, vary: 0.1, keep: true };
    for (const s of [-1, 1]) {
      const zc = z + s * (w / 2 - 2), H = h * (old && s < 0 ? 0.86 : 1);
      G.box('ashlar', x - 17, y, zc - 15, x + 17, y + H, zc + 15, { faces: 'FLRT', vary: 0.2, cell: 40 }); G.box('trimstone', x - 21, y, zc - 19, x + 21, y + 12, zc + 19, { faces: 'FLRT', vary: 0.12 });
      if (!(old && s < 0)) { G.box('trimstone', x - 22, y + H, zc - 20, x + 22, y + H + 7, zc + 20, { faces: 'FLRT', vary: 0.12 }); G.lathe('trimstone', x, zc, [[9, y + H + 7], [6, y + H + 12], [11, y + H + 20], [9, y + H + 29], [0, y + H + 34]], 10, { vary: 0.1 }); }
      const lean = old && s > 0 ? 0.16 : 0, L = 58, zl = zc - s * 15;
      for (let i = 0; i <= 6; i++) { const u = 20 + L * i / 6, hh = h * (0.7 + 0.14 * Math.sin(i / 6 * 3.14)); G.tube('metal', [x + u, y + 5 - lean * u * 0.4, zl], [x + u + lean * 16, y + hh - lean * u, zl], 1.7, 1.5, 4, I); G.lathe('metal', x + u + lean * 16, zl, [[2.4, y + hh - lean * u], [1.6, y + hh - lean * u + 4], [0, y + hh - lean * u + 10]], 4, I); }
      for (const f of [0.12, 0.6]) G.tube('metal', [x + 18, y + h * f, zl], [x + 20 + L, y + h * f - lean * (20 + L), zl], 2, 2, 4, I);
    }
    if (old) { cane(G, [[x - 24, y, z - w / 2 + 6], [x - 30, y + 50, z - w / 2 - 8], [x - 10, y + 104, z - w / 2 - 20], [x + 14, y + 126, z - w / 2 - 12]], 7, { r: 2.4, n: 8, roses: 0.4, size: 6 }); for (let i = 0; i < 5; i++) tuft(G, x - 26 + i * 12, y, z - w / 2 - 20, 15, 5, i * 3 + 2); }
  },
});
