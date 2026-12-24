// env kit - pieces of PIECE 2 (2026-12-23, docs/v2/ENV_KIT.md 27 "the plaster house"): the hill, the convent, the inn. Same shape as props3.js: PROPS[name](G, x, y, z, o).
// CHANGING PARTS (AREA_FORMAT 17 b): a piece named by an area's `changing` row reads o.phase, 0 = its `from`, 1 = its `to`, anything between = on the way. Baked into the
// static mesh by world/live.js while PARTS_LIVE is false; drawn live by game/parts.js afterwards (it may call the same function once per phase).
// o.old = the same thing a hundred years on.
import { hash, sm, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { WEAR } from './wear.js';
import { tuft } from './life.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const shadow = (G, x, y, z, rx, rz = rx * 0.6, a = 0.5) => fx(G).shadows.push({ x, y, z, rx, rz, a });
const UP = [0, 1, 0], FWD = [0, 0, -1];
const IRON = [0.42, 0.43, 0.5], RUST = [0.72, 0.42, 0.29], OAK = [0.86, 0.72, 0.6], GREY = [0.52, 0.52, 0.58], CANE = [0.34, 0.24, 0.25], CANE97 = [0.42, 0.42, 0.28];
const LEAF = [0.1, 0.13, 0.12], LEAF97 = [0.17, 0.27, 0.14], ROSE = [0.36, 0.022, 0.05], ROSE97 = [0.92, 0.7, 0.68], SILVER = [0.78, 0.84, 0.96];
const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** a horizontal turn: (u along, v across) round (cx, cz) */
const turn = (cx, cz, a) => { const c = Math.cos(a), s = Math.sin(a); return (u, y, v) => [cx + c * u - s * v, y, cz + s * u + c * v]; };

// ───────── roses and thorns ─────────
/** one open rose (MEND 3): five broad petals whose rims roll over one another, four inside them, three round a closed heart: about 40 triangles, no square hub. L = the light of the place (G.litAt) */
export function rose(G, x, y, z, r, seed, tint, L) {
  const a0 = hash(seed, 3) * 6.283, tl = 0.35 + 0.4 * hash(seed, 5), P = (a, q, h) => [x + Math.cos(a) * q * r, y + Math.sin(a) * q * r * (1 - tl * 0.35) + h * r * 0.45 * tl, z - h * r * 0.45];
  for (const [n, R, q0, h0, h1, w, k, off] of [[5, 1, 0.3, 0, 0.1, 0.8, 0.86, 0], [4, 0.68, 0.2, 0.2, 0.62, 0.98, 1.04, 0.5], [3, 0.38, 0.05, 0.4, 0.95, 1.24, 0.92, 0.2]]) for (let i = 0; i < n; i++) {
    const a = a0 + off + i / n * 6.283, e = k * (0.86 + 0.28 * hash(seed + i, 7)), d = [e * 0.42, e * 0.3, e * 0.34], m = [e * 0.8, e * 0.66, e * 0.7], f = [e * 1.12, e * 1.12, e * 1.12], T = [P(a - w * 0.2, q0, h0), P(a - w, R * 0.78, h1 * 0.82), P(a - w * 0.42, R * 0.99, h1), P(a + w * 0.42, R * 0.96, h1 + 0.1), P(a + w, R * 0.74, h1 * 0.82 + 0.14)], o = { tint, vary: 0, keep: true, L };
    G.quad4('white', T[0], T[1], T[2], T[3], FWD, { ...o, mul: [d, m, f, f] }); if (n > 3) G.tri('white', T[0], T[3], T[4], FWD, { ...o, mul: [d, f, m] });
  }
}
/**
 * a cane of a rose: a bent tapering stem through pts, with thorns, leaves and flowers. o = { r (thickness at the root), n (pieces), thorns, leaves, roses (share 0..1 of the
 * places along it), size (flower), past }
 */
export function cane(G, pts, seed, o = {}) {
  const n = o.n ?? 7, r0 = o.r ?? 3.2, past = !!o.past, T = o.tint ?? (past ? CANE97 : CANE), at = (t) => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; return [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u)); };
  const mid = at(0.5), L = G.litAt(mid[0], mid[1], mid[2]); let p = at(0);
  if (r0 > 4.6) {   // MEND 3: an old trunk is ONE bent wood: its pieces share their rings, the ridges of the bark run along it (it was a row of square pipes with a break at every bend)
    const S = 6, M = n * 2, V = (t) => { const a = at(Math.max(0, t - 0.012)), b = at(Math.min(1, t + 0.012)), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]; }; let e = [0, 0, -1], R0 = null, D0 = null;
    for (let i = 0; i <= M; i++) {
      const c = at(i / M), d = V(i / M), w = e[0] * d[0] + e[1] * d[1] + e[2] * d[2]; e = [e[0] - d[0] * w, e[1] - d[1] * w, e[2] - d[2] * w]; const el = Math.hypot(e[0], e[1], e[2]) || 1; e = e.map((v) => v / el); const f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], r = r0 * (1 - 0.72 * i / M) * (1 + 0.13 * (hash(seed, (i >> 1) * 1.3) - 0.4)), R = [];
      for (let j = 0; j <= S; j++) { const a = j / S * 6.28319, q = 1 + 0.17 * Math.sin(a * 3 + seed + i * 0.12), cs = Math.cos(a), sn = Math.sin(a), N = [0, 1, 2].map((k) => e[k] * cs + f[k] * sn), g = (0.74 + 0.34 * (q - 0.83) / 0.34) * (0.92 + 0.2 * hash(j % S, seed)); R.push([[0, 1, 2].map((k) => c[k] + N[k] * r * q), N, [g, g, g]]); }
      if (R0) for (let j = 0; j < S; j++) { const A = R0[j], B = R0[j + 1], C = R[j + 1], D = R[j], N = [0, 1, 2].map((k) => (A[1][k] + B[1][k] + C[1][k] + D[1][k]) / 4); if (N[2] > 0.5) continue; G.quad4('timber', A[0], B[0], C[0], D[0], N, { tint: T, vary: 0, keep: true, L, ns: [A[1], B[1], C[1], D[1]], mul: [A[2], B[2], C[2], D[2]], ua: D0, va: B[1] }); }
      R0 = R; D0 = d;
    }
  }
  for (let i = 1; i <= n; i++) {
    const q = at(i / n), ra = r0 * (1 - 0.72 * (i - 1) / n), rb = r0 * (1 - 0.72 * i / n); if (r0 <= 4.6) { const e = r0 > 4 ? 0.055 * r0 / 10 : 0, u = [0, 1, 2].map((c) => q[c] - p[c]); G.tube('timber', e ? p.map((v, c) => v - u[c] * e * 2) : p, e ? q.map((v, c) => v + u[c] * e * 2) : q, ra, rb, r0 > 2.6 ? 5 : 4, { tint: T, vary: 0, k: 0.9 + 0.3 * hash(seed, i), L }); }
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    if (o.thorns !== 0) for (let j = 0; j < (o.thorns ?? 2); j++) { const f = (j + 0.5) / (o.thorns ?? 2), s = hash(seed + i, j) > 0.5 ? 1 : -1, m = [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)], h = (3 + r0 * 1.1) * (o.spike ?? 1), w = (1.2 + r0 * 0.24) * (o.spike ?? 1); G.tri('white', [m[0] - dx / l * w + nx * s * ra * 0.7, m[1] - dy / l * w + ny * s * ra * 0.7, m[2] - 1], [m[0] + dx / l * w + nx * s * ra * 0.7, m[1] + dy / l * w + ny * s * ra * 0.7, m[2] - 1], [m[0] + nx * s * (h + ra) + dx / l * 2.4, m[1] + ny * s * (h + ra) + dy / l * 2.4, m[2] - 3], FWD, { tint: past ? [0.36, 0.3, 0.2] : [0.2, 0.12, 0.13], vary: 0, keep: true, L }); }
    for (let j = 0; j < 2; j++) if (hash(seed * 1.7 + i, j + 9) < (o.leaves ?? 0.6)) { const s = j ? 1 : -1, z = p[2] - ra - 1.6, h = 7 + 6 * hash(i, seed + j), b = [p[0], p[1]], t = [b[0] + (nx * s + dx / l * 0.5) * h, b[1] + (ny * s + dy / l * 0.5) * h], wv = [dx / l * h * 0.3, dy / l * h * 0.3], c = past ? LEAF97 : LEAF, m = [(b[0] + t[0]) / 2, (b[1] + t[1]) / 2]; G.quad4('white', [b[0], b[1], z], [m[0] - wv[0], m[1] - wv[1], z - 1.6], [t[0], t[1], z - 0.6], [m[0] + wv[0], m[1] + wv[1], z - 1.6], [0, 0.5, -0.86], { tint: c, k: 0.75 + 0.8 * hash(seed + j, i), vary: 0, keep: true, L }); }
    if (i > 1 && hash(seed * 2.3, i * 3.1) < (o.roses ?? 0)) rose(G, q[0] + nx * 3, q[1] + ny * 3, q[2] - ra - 2, (o.size ?? 6.5) * (0.75 + 0.5 * hash(i, seed)), seed + i, o.rose ?? (past ? ROSE97 : ROSE), L);
    p = q;
  }
}

/** a bunch of n roses with a few leaves under them: the big one in the middle, the others round it and half behind */
export function roseBunch(G, x, y, z, n, seed, r = 7, past = false) {
  const L = G.litAt(x, y, z), c = past ? LEAF97 : [0.075, 0.1, 0.075]; for (let i = 0; i < 4; i++) { const a = i * 1.7 + hash(seed, i) * 1.2, l = r * (1.5 + 0.7 * hash(i, seed)), ca = Math.cos(a), sa = Math.sin(a), w = l * 0.3; G.quad4('white', [x, y, z + 1], [x + ca * l * 0.5 - sa * w, y + sa * l * 0.5 + ca * w, z], [x + ca * l, y + sa * l, z - 1], [x + ca * l * 0.5 + sa * w, y + sa * l * 0.5 - ca * w, z], FWD, { tint: c, k: 0.8 + 0.7 * hash(i, seed + 3), vary: 0, keep: true, L }); }
  for (let i = 0; i < n; i++) { const a = i * 2.2 + hash(seed, 9) * 6, d = i ? r * (1.15 + 0.5 * hash(i, seed)) : 0; rose(G, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, z - 2 + (i ? 1.6 : 0), r * (i ? 0.55 + 0.35 * hash(seed, i) : 1), seed + i * 3, past ? ROSE97 : i % 3 === 1 ? [0.27, 0.016, 0.04] : ROSE, L); }
}

Object.assign(PROPS, {
  /**
   * A hedge of blood thorns, w wide, h high, d deep: canes as thick as an arm that arch over one another. phase 0 = grown shut, 1 = drawn back to its two ends (withered
   * stumps, `keep` px of them at each end; the way between is free). `past` = the hedge of a kept house in 1697: green, low, small pale roses.
   */
  thornhedge(G, x, y, z, o = {}) {
    const w = o.w ?? 300, h = (o.h ?? 130) * (o.tall ?? 1), d = o.d ?? 50, ph = o.phase ?? 0, sd = o.seed ?? Math.round(x * 0.7 + z), past = !!o.past, x0 = x - w / 2, keep = o.keep ?? 34, dry = ph > 0.5;
    // every point of the grown hedge is carried towards the nearer end and down as the phase grows: the live drawer may ask for any phase
    let side = 0; const P = (px, py, pz) => { const f = Math.max(0, Math.min(1, (px - x0) / w)), e = side ? x0 + w - keep * 1.3 * (1 - f) : x0 + keep * 1.3 * f; return [lerp(Math.max(x0 - 6, Math.min(x0 + w + 6, px)), e, ph), y + py * (1 - 0.66 * ph), pz]; };
    const look = (r, n) => ({ r, n, thorns: past ? 0 : r > 2.6 ? 2 : 1, leaves: dry ? 0.12 : past ? 1 : 0.66, roses: dry ? 0 : past ? 0.22 : 0.24, size: past ? 4.2 : 6.8, past, ...(dry ? { tint: [0.4, 0.36, 0.35] } : {}) });
    const n = Math.round(o.n ?? w / 13), m = Math.max(2, Math.round(w / 46)), few = ph > 0.8;   // (the same canes at every phase, so a live drawer never sees one jump; at the very end every other one is left out)
    for (let i = 0; i < n; i++) if (!few || i % 2 === 0) {   // the stems: each climbs its own crooked way, leans over and hangs
      const bx = x0 + w * (i + 0.15 + 0.7 * hash(i, sd)) / n, zz = z - d / 2 + d * hash(i, sd + 1), L = h * (1.05 + 0.6 * hash(sd, i * 3)), s = hash(i, sd + 4) > 0.5 ? 1 : -1; side = bx < x ? 0 : 1; const Q = [P(bx, -3, zz)]; let a = 1.57 - s * 0.35 * hash(i, 4), px = bx, py = 0, pz = zz;
      for (let k = 1; k <= 5; k++) { a += s * (0.12 + 0.13 * k) + (hash(i + sd, k * 3.1) - 0.5) * 0.9; const st = L / 5 * (0.8 + 0.4 * hash(k, i)); px += Math.cos(a) * st; py = Math.max(8, Math.min(h, py + Math.sin(a) * st)); pz = zz + (hash(k * 2.3, i) - 0.6) * 20; Q.push(P(px, py, pz)); }
      cane(G, Q, sd + i * 7, look(past ? 1.7 : 2.2 + 3.4 * Math.pow(hash(sd, i), 1.5), 8));
    }
    for (let i = 0; i < m; i++) if (!few || i % 3 === 0) {   // the runners: thin canes that weave the stems together from low to high
      const L = 120 + 90 * hash(i, sd + 6), a0 = x0 + (w - L * 0.7) * (i + hash(sd, i)) / m - 10, h0 = h * (0.14 + 0.62 * hash(i * 1.7, sd)), zz = z - d * (0.15 + 0.4 * hash(i, 9)), Q = []; side = a0 + L / 2 < x ? 0 : 1; for (let k = 0; k <= 4; k++) Q.push(P(a0 + L * k / 4, Math.max(5, h0 + h * 0.36 * (hash(k * 1.3, i + sd) - 0.5)), zz - 10 * hash(k, i)));
      cane(G, Q, sd + 300 + i * 11, look(past ? 1.3 : 2.1, 9));
    }
    if (ph < 0.5) shadow(G, x, y, z, w * 0.54, d * 0.8, 0.62); else for (const s of [0, 1]) shadow(G, s ? x0 + w - 18 : x0 + 18, y, z, 30, d * 0.6, 0.5);
  },
  /** Rose canes climbing a wall or a post: w wide, h high against the plane z (the canes stand 2..8 before it). dens = canes per 100 px */
  roseclimb(G, x, y, z, o = {}) {
    const w = o.w ?? 200, h = o.h ?? 160, sd = o.seed ?? Math.round(x + z), past = !!o.past, n = Math.max(2, Math.round(w / 100 * (o.dens ?? 5)));
    for (let i = 0; i < n; i++) { const bx = x - w / 2 + w * (i + 0.3 + 0.4 * hash(i, sd)) / n, hh = h * (0.45 + 0.6 * hash(sd, i)), s = (hash(i, sd + 2) - 0.5) * 90, zz = z - 3 - 6 * hash(i, 5), e = Math.max(x - w / 2, Math.min(x + w / 2, bx + s * 1.5)); cane(G, [[bx, y - 2, zz - 3], [bx + s * 0.3, y + hh * 0.4, zz], [bx - s * 0.1, y + hh * 0.75, zz - 2], [e, y + hh, zz - 1]], sd + i * 5, { r: past ? 1.6 : 2.2 + 1.5 * hash(i, sd), n: 7, thorns: past ? 0 : 1, leaves: past ? 1 : 0.8, roses: o.roses ?? (past ? 0.2 : 0.3), size: past ? 4.6 : 7, past });
      if (o.wild) for (let j = 0; j < 2; j++) {   // (ROOMS) a hundred years without a gardener: every cane throws shoots to its sides, which hang over with a bunch at the end
        const f = 0.36 + 0.3 * j + 0.1 * hash(i, j + 3), sx = (i + j) % 2 ? 1 : -1, ln = 26 + 30 * hash(j, i + sd), X = bx + s * 0.3 * Math.sin(f * 3), Y = y + hh * f, end = [X + sx * ln, Y + 14 - 18 * hash(i, j), zz - 11]; cane(G, [[X, Y, zz - 1], [X + sx * ln * 0.4, Y + 17, zz - 5], [X + sx * ln * 0.8, Y + 20, zz - 9], end], sd + i * 31 + j, { r: 1.7, n: 4, thorns: 1, spike: 1.3, leaves: 1, roses: 0 }); roseBunch(G, end[0], end[1], end[2] - 2, 2 + (i + j) % 2, sd + i * 7 + j, 6.6); }
    }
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

const SX = [1, 0, 0], SZ = [0, 0, 1], SY = [0, 1, 0];
/** points along a polyline every `st` px, rounded at the corners: [x, z, tx, tz] */
const along = (pts, st) => { const out = [], n = pts.length - 1, P = (i) => pts[Math.max(0, Math.min(n, i))]; for (let i = 0; i < n; i++) { const m = Math.max(1, Math.round(Math.hypot(P(i + 1)[0] - P(i)[0], P(i + 1)[1] - P(i)[1]) / st)); for (let j = 0; j < m + (i === n - 1 ? 1 : 0); j++) { const u = j / m, c = (k) => 0.5 * (2 * P(i)[k] + (P(i + 1)[k] - P(i - 1)[k]) * u + (2 * P(i - 1)[k] - 5 * P(i)[k] + 4 * P(i + 1)[k] - P(i + 2)[k]) * u * u + (3 * P(i)[k] - P(i - 1)[k] - 3 * P(i + 1)[k] + P(i + 2)[k]) * u * u * u); out.push([c(0), c(1)]); } } return out.map((q, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0], q[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l]; }); };

// ───────── leaves, field stones, old tiles, broken limewash: what the hill and the convent's court are dressed with (HILL-2) ─────────
const MOONW = [0.447, 0.745, -0.496], viaSoil = (c) => [c[0] / 0.27, c[1] / 0.24, c[2] / 0.2];
/**
 * A mass of leaves, rx wide, ry high, rz deep: a dark ragged heart and n leaves that stand out of it, lit from above and from the moon's side, dark underneath.
 * o = { C: [leaf colours], size (length of a leaf), seed, k, core (0 = no heart), low (light on the underside, 0..1), a0, a1 (the part of the round that is dressed, camera side = 3.14 .. 6.28), mat ('white' | 'soil'), sway }
 */
export function leafMass(G, cx, cy, cz, rx, ry, rz, n, o = {}) {
  const sd = o.seed ?? Math.round(cx * 1.3 + cz + cy), C = o.C, sz = o.size ?? 10, k = o.k ?? 1, mat = o.mat ?? 'white', low = o.low ?? 0.3, col = mat === 'soil' ? C.map(viaSoil) : C, L = G.litAt(cx, cy, cz), a0 = o.a0 ?? 2.5, a1 = o.a1 ?? 6.95, sw = o.sway ?? 0;
  if (o.shag) { // the heart as leaves in shade: lumpy and dark, so the leaves in front of it stand out and no smooth ball shows between them
    const q = o.core ?? 0.8, m = o.shag === 2 ? 7 : 9, R = o.shag === 2 ? [-0.8, -0.2, 0.4, 0.84] : [-0.84, -0.42, 0.06, 0.5, 0.86], d = col[0].map((v) => v * 0.62), P = (i, j) => { const f = R[j], c = Math.sqrt(1 - f * f), w = q * (0.84 + 0.32 * hash((i % m) + sd, j * 3.7)), a = ((i % m) + 0.35 * hash(j, sd + (i % m))) / m * 6.283; return [cx + Math.cos(a) * c * rx * w, cy + f * ry * w, cz + Math.sin(a) * c * rz * w]; }, T = (i, j) => { const v = (0.2 + 0.15 * j) * (0.72 + 0.6 * hash(i % m, j + sd)); return [v, v, v]; };
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < m; i++) { const A = P(i, j), B = P(i + 1, j), nx = (A[0] + B[0]) / 2 - cx, nz = (A[2] + B[2]) / 2 - cz; if (nz > rz * 0.45) continue; G.quad4(mat, A, B, P(i + 1, j + 1), P(i, j + 1), [nx / rx, R[j], nz / rz], { tint: d, vary: 0.12, keep: true, L, k, mul: [T(i, j), T(i + 1, j), T(i + 1, j + 1), T(i, j + 1)] }); }
  } else if (o.core !== 0) { const q = o.core ?? 0.74, d = col[0].map((v) => v * 0.8); G.lathe(mat, cx, cz, [[rx * q * 0.5, cy - ry * 0.78], [rx * q, cy - ry * 0.3], [rx * q * 0.94, cy + ry * 0.3], [rx * q * 0.4, cy + ry * 0.76], [0, cy + ry * 0.8]], 6, { a0: hash(sd, 2) * 2, sq: rz / rx, flat: true, tint: d, vary: 0, L, shade: (px, py) => 0.34 + 0.76 * Math.max(0, Math.min(1, (py - cy) / ry * 0.5 + 0.5)) }); }
  for (let j = 0; j < n; j++) {
    const f = -0.82 + 1.8 * (j + 0.5) / n, u = (j * 0.618034 + hash(sd, 7)) % 1, a = a0 + (a1 - a0) * u, c = Math.sqrt(Math.max(0.03, 1 - Math.min(1, f * f))), d = [Math.cos(a) * c, f, Math.sin(a) * c], inn = o.shag && hash(j * 2.3, sd + 1) < 0.42, q = inn ? 0.76 + 0.16 * hash(j, sd) : (o.shag ? 0.9 : 0.8) + (o.shag ? 0.26 : 0.34) * hash(j, sd), p = [cx + d[0] * rx * q, cy + d[1] * ry * q, cz + d[2] * rz * q];
    const l = sz * (0.65 + 0.75 * hash(sd + 3, j)), t = (hash(j, sd + 9) - 0.5) * 2.6; let ax = d[0] * 0.9 + Math.cos(t) * 0.25 - Math.sin(t) * 0.5, ay = d[1] * 0.7 - 0.35 + Math.sin(t) * 0.75; const m = Math.hypot(ax, ay) || 1; ax /= m; ay /= m; const w = l * (0.24 + 0.1 * hash(j, 4)), z = p[2] - 1.5;
    const li = Math.max(0, d[0] * MOONW[0] + d[1] * MOONW[1] + d[2] * MOONW[2]), kk = k * (low + (1.32 - low) * Math.pow(li, 0.8)) * (0.78 + 0.44 * hash(sd + j, 5)) * (inn ? 0.62 : 1), r = [0.6 * kk, 0.6 * kk, 0.6 * kk], e = [1.2 * kk, 1.2 * kk, 1.12 * kk], b = [0.9 * kk, 0.9 * kk, 0.9 * kk], b2 = o.shag ? [0.66 * kk, 0.66 * kk, 0.66 * kk] : b; // a leaf with a rib: one half in the shade of the other
    G.quad4(mat, [p[0] - ax * l * 0.4, p[1] - ay * l * 0.4, z], [p[0] + ay * w, p[1] - ax * w, z - 1.2], [p[0] + ax * l * 0.6, p[1] + ay * l * 0.6, z - 2.2], [p[0] - ay * w, p[1] + ax * w, z - 0.4], FWD, { tint: col[(hash(j * 1.9, sd) * col.length) | 0], vary: 0, keep: true, L, mul: [r, b, e, b2], ...(sw ? { sway: [0, sw, sw * 2, sw] } : {}) });
  }
}
/** a stone of the field, half sunk: no two alike. r = its size, h = how far it looks out, moss = 0..1 */
export function fieldrock(G, x, y, z, r, h, seed, moss = 0) {
  const n = r > 7 ? 7 : 5, a0 = hash(seed, 1) * 6.28, sq = 0.62 + 0.3 * hash(seed, 2), L = G.litAt(x, y + 3, z), T = [[1, 0.98, 1.02], [0.92, 0.86, 0.8], [0.84, 0.88, 0.98], [1.08, 1.04, 0.98]][(hash(seed, 3) * 4) | 0], P = [], Q = [], tl = (hash(seed, 6) - 0.5) * 0.5;
  for (let i = 0; i < n; i++) { const a = a0 + (i + 0.5 * (hash(seed, i + 8) - 0.5)) / n * 6.283, q = r * (0.78 + 0.34 * hash(i, seed)), c = Math.cos(a) * q, s = Math.sin(a) * q * sq; P.push([x + c, y + 0.2, z + s]); Q.push([x + c * 0.8, y + h * (0.8 + tl * c / r), z + s * 0.8]); }
  const top = [x, y + h, z], o = { vary: 0.1, keep: true, L, k: 0.8 + 0.3 * hash(seed, 5) }, M = [0.5, 0.64, 0.32];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, nx = (P[i][0] + P[j][0]) / 2 - x, nz = (P[i][2] + P[j][2]) / 2 - z, gr = moss > 0 && nx - nz * 0.4 < r * (moss * 1.6 - 1), t = gr ? M : T;
    if (nz < r * 0.35) G.quad4('fieldstone', P[i], P[j], Q[j], Q[i], [nx / r, 0.5, nz / r], { ...o, tint: t, ua: SX, va: SY, mul: [[0.34, 0.34, 0.36], [0.34, 0.34, 0.36], [0.95, 0.95, 0.95], [0.95, 0.95, 0.95]] });
    G.tri('fieldstone', Q[i], Q[j], top, UP, { ...o, tint: t, mul: [[0.98, 0.98, 0.98], [0.98, 0.98, 0.98], [1.2, 1.2, 1.2]] }); }
}
/**
 * One slope of a clay tile roof, along x from x0 to x1: eave [y, z], ridge(x) -> [y, z]. A column of tiles is 22 wide, a course 29 high (the painted ones), so what is missing is missing
 * by whole tiles. old = a hundred years: soot, lichen and moss, holes = [[x, f (0 eave .. 1 ridge), rx, rf]] with broken laths over the dark, single tiles gone, some slipped.
 */
export function tileSlope(G, x0, x1, eave, ridge, o = {}) {
  const old = !!o.old, W = 22, sd = o.seed ?? 3, mid = ridge((x0 + x1) / 2), len = Math.hypot(mid[0] - eave[0], mid[1] - eave[1]), m = Math.max(1, Math.round(len / 29)), va = [0, (mid[0] - eave[0]) / len, (mid[1] - eave[1]) / len], N = [0, va[2], -va[1]], k = o.k ?? 1, H = o.holes ?? [];
  const at = (x, f, d = 0) => { const r = ridge(x), b = old ? -5 * Math.sin(f * 3.14) * vnoise(x / 70 + sd, 2) * Math.min(1, len / 80) : 0; return [x, lerp(eave[0], r[0], f) + b + N[1] * d, lerp(eave[1], r[1], f) + N[2] * d]; };
  const gone = (c, r) => { if (!old) return false; if (hash(c * 1.7 + sd, r * 3.3) < (o.miss ?? 0.05)) return true; const x = (c + 0.5) * W, f = (r + 0.5) / m; return H.some(([hx, hf, rx, rf]) => ((x - hx) / rx) ** 2 + ((f - hf) / rf) ** 2 < 0.7 + 0.6 * hash(c, r + sd)); };
  const tone = (x, f) => { if (!old) { const v = 0.94 + 0.16 * vnoise(x / 40 + sd, f * 4); return [v, v, v]; } const v = 0.34 + 0.24 * vnoise(x / 52 + sd, f * 2.4 + 3), g = Math.max(0, Math.min(1, (vnoise(x / 36 + sd * 2, f * 3.1 + 9) - 0.46) * 3.2)) * (1.05 - 0.5 * f); return [lerp(v, v * 0.86, g), lerp(v * 0.98, v * 1.45, g), lerp(v * 1.06, v * 0.98, g)]; };
  for (let c = Math.floor(x0 / W); c * W < x1; c++) {
    const a = Math.max(x0, c * W), b = Math.min(x1, (c + 1) * W); if (b - a < 3) continue; let r0 = 0;
    while (r0 < m) { const g = gone(c, r0); let r1 = r0 + 1; while (r1 < m && r1 - r0 < 3 && gone(c, r1) === g) r1++; const f0 = r0 / m, f1 = r1 / m;
      if (!g) G.quad4('claytile', at(a, f0), at(b, f0), at(b, f1), at(a, f1), N, { ua: SX, va, vary: 0.12, k, mul: [tone(a, f0), tone(b, f0), tone(b, f1), tone(a, f1)], fog: o.fog });
      else { G.quad4('white', at(a - 1, f0, -4.2), at(b + 1, f0, -4.2), at(b + 1, f1, -4.2), at(a - 1, f1, -4.2), N, { tint: [0.035, 0.03, 0.045], vary: 0, keep: true });
        for (let r = r0; r < r1; r++) for (const u of [0.2, 0.7]) if (hash(c + u, r + sd) > 0.26) { const f = (r + u) / m, d = 4 / len, sl = (hash(r, c) - 0.5) * 5 / len; G.quad4('timber', at(a - 1, f + sl, -1.8), at(b + 1, f - sl, -1.8), at(b + 1, f + d - sl, -1.8), at(a - 1, f + d + sl, -1.8), N, { tint: [0.6, 0.54, 0.52], vary: 0.2, keep: true, k: 0.8 }); }
        if (c % 2 === 0) G.quad4('timber', at(a + 2, f0, -3), at(a + 8, f0, -3), at(a + 8, f1, -3), at(a + 2, f1, -3), N, { tint: [0.44, 0.4, 0.4], vary: 0.1, keep: true, k: 0.7 }); }
      r0 = r1; }
    if (!gone(c, 0)) { const q = at(a + 8.2, 0, 1), t = tone(a, 0), R = 6.2; G.poly('claytile', [[q[0] - R, q[1] - 2, q[2] - 1], [q[0] + R, q[1] - 2, q[2] - 1], [q[0] + R * 0.6, q[1] + 3.4, q[2] - 1], [q[0] - R * 0.6, q[1] + 3.4, q[2] - 1]], FWD, { k: k * 0.9 * t[1], vary: 0.1, keep: true }); }
    if (old && hash(c, sd + 5) < (o.slip ?? 0.12)) { const f = 0.12 + 0.6 * hash(sd, c), t = (hash(c, 2) - 0.5) * 1.1, cs = Math.cos(t), sn = Math.sin(t), P = (u, v) => { const q = at((a + b) / 2 + u * cs - v * sn, f, 3); const w = u * sn + v * cs; return [q[0], q[1] + va[1] * w, q[2] + va[2] * w]; }; G.quad4('claytile', P(-7, -13), P(7, -13), P(6, 13), P(-6, 13), N, { uv: [[0.03, 0.16], [0.07, 0.16], [0.07, 0.01], [0.03, 0.01]], vary: 0.2, k: k * 0.4, tint: [0.98, 0.98, 0.9], keep: true }); }
  }
}
/** limewash fallen off a wall that faces the camera (plane z, from x0 to x1, y0 to y1): maps of bare field stone with a broken rim of plaster, grey runs from the eaves (grime: 0 = none). { n, r, k (the wall's own), seed } */
export function limefall(G, x0, x1, y0, y1, z, o = {}) {
  const sd = o.seed ?? 2, k = o.k ?? 1, n = o.n ?? 6, cl = (x, y) => [Math.max(x0, Math.min(x1, x)), Math.max(y0, Math.min(y1, y))];
  if (o.grime !== 0) {   // a hundred years of rain: the whole face goes grey in runs from the eaves, green and brown at the foot
    const nx = Math.max(2, Math.round((x1 - x0) / 17)), ny = 4, F = (i, j) => { const x = lerp(x0, x1, i / nx), v = j / ny, run = vnoise(x / 15 + sd, 3.1), big = vnoise(x / 90 + sd, v * 1.6), g = lerp(0.92, 0.42 + 0.3 * (1 - run), Math.pow(v, 0.8) * (0.35 + 0.65 * run)) * (0.7 + 0.42 * big), ft = Math.max(0, 1 - v * 2.4) * (0.4 + 0.6 * vnoise(x / 30, sd)); return [k * g * (1 - 0.42 * ft), k * g * (1 - 0.3 * ft), k * g * (0.97 - 0.5 * ft)]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const X = (a) => lerp(x0, x1, a / nx), Y = (b) => lerp(y0, y1, b / ny); G.quad4('lime', [X(i), Y(j), z - 0.35], [X(i + 1), Y(j), z - 0.35], [X(i + 1), Y(j + 1), z - 0.35], [X(i), Y(j + 1), z - 0.35], FWD, { ua: SX, va: SY, vary: 0.12, mul: [F(i, j), F(i + 1, j), F(i + 1, j + 1), F(i, j + 1)] }); }
  }
  for (let i = 0; i < n; i++) {
    const low = hash(i, sd + 4) > 0.42, R = (o.r ?? 26) * (0.55 + 0.9 * hash(i, sd)), cx = lerp(x0, x1, (i + 0.15 + 0.7 * hash(sd, i)) / n), cy = low ? y0 + R * 0.35 : lerp(y0, y1, 0.3 + 0.6 * hash(i, sd + 7)), m = 13, A = [], B = [];
    for (let j = 0; j < m; j++) { const a = j / m * 6.283, q = R * (0.5 + 0.75 * vnoise(j * 0.9 + i * 5, sd * 3.3) + 0.22 * (hash(j, i + sd) - 0.5)) * (j === 0 ? 1 : 1), c = Math.cos(a) * 1.35, s = Math.sin(a); A.push([...cl(cx + c * q, cy + s * q), z - 0.9]); B.push([...cl(cx + c * (q + 2.6), cy + s * (q + 2.6)), z - 0.5]); }
    for (let j = 0; j < m; j++) { const e = (j + 1) % m, up = (v) => (v[1] > cy ? 0.42 : 0.86), K = (v) => { const q = up(v) * k; return [q, q, q * 1.02]; }; G.tri('fieldstone', [cx, cy, z - 0.9], A[j], A[e], FWD, { ua: SX, va: SY, vary: 0.2, mul: [[0.86 * k, 0.84 * k, 0.86 * k], K(A[j]), K(A[e])] }); if (A[j][1] <= y0 + 0.5 || A[e][1] <= y0 + 0.5 || A[j][1] >= y1 - 0.5 || Math.abs(A[j][0] - x0) < 0.5 || Math.abs(A[j][0] - x1) < 0.5) continue; const w = A[j][1] + A[e][1] > cy * 2 ? 0.5 : 0.96; G.quad4('lime', A[j], A[e], B[e], B[j], FWD, { ua: SX, va: SY, vary: 0.12, k: w * k, keep: true }); }
  }
}

Object.assign(PROPS, {
  /**
   * A country track worn into the grass along pts [[x, z], ...] (world coordinates; x, z of the part are only its place in the list): two light ruts, a stony middle, an edge that wanders and
   * breaks, tongues and tufts of turf that grow over it, loose stones and earth beside it. { w, kerb: true = field stones set along both edges, each different, some gone (1697), green: true =
   * grass between the ruts (tonight), seed, gap } Flat (never over 1.2) but for the stones and the grass. The moon stands to the right: the right edge throws a shadow into the track, the left one is lit.
   */
  hillroad(G, x, y, z, o = {}) {
    const w = o.w ?? 150, mat = o.mat ?? 'cobworn', sd = o.seed ?? 3, st = 20, R = along(o.pts, st), l0 = G.lift, green = o.green ?? !o.kerb, n = R.length, hw = w * (green ? 0.44 : 0.47); G.lift = false;
    const E = (i, s) => { const u = i * st; return hw + 38 * (vnoise(u / 120 + sd, s * 7.7 + 3) - 0.5) + 17 * (vnoise(u / 52 + sd * 2, s * 3.1 + 8) - 0.5) + 4 * (hash(i + sd, s * 5 + 2) - 0.5); };
    const at = (i, u, dy = 0.5) => { const [px, pz, tx, tz] = R[Math.max(0, Math.min(n - 1, i))]; return [px + tz * u, y + dy, pz - tx * u]; }, side = (s) => (o.pts[o.pts.length - 1][1] >= o.pts[0][1] ? s : -s);   // u > 0 = to the right on the screen
    const rows = (i) => { const l = E(i, -1), r = E(i, 1), ru = 27 + 5 * (vnoise(i * 0.31, sd) - 0.5), v = 0.88 + 0.26 * vnoise(i * 0.43, sd + 2); return [[-l, 0.74], [-l + 7, 0.84], [-l + 22, 1.08], [-ru - 9, 1.16], [-ru, 1.5], [-ru + 10, 1.16], [0, 1.06], [ru - 10, 1.14], [ru, 1.46], [ru + 9, 1.12], [r - 24, 0.98], [r - 9, 0.74], [r, 0.58]].map(([u, k]) => [u, k * v]); }, tone = (k) => [k * 1.05, k, k * 0.92];
    let A = rows(0); for (let i = 0; i + 1 < n; i++) { const B = rows(i + 1); for (let j = 0; j + 1 < A.length; j++) G.quad4(mat, at(i, A[j][0]), at(i, A[j + 1][0]), at(i + 1, B[j + 1][0]), at(i + 1, B[j][0]), UP, { ua: SX, va: SZ, vary: 0.12, mul: [tone(A[j][1]), tone(A[j + 1][1]), tone(B[j + 1][1]), tone(B[j][1])] });
      for (const s of [-1, 1]) { const a = E(i, s), b = E(i + 1, s), k = side(s) > 0 ? 1.14 : 1.24, q = [k, k, k * 0.96]; G.quad4('sod', at(i, s * (a - 1), 0.8), at(i + 1, s * (b - 1), 0.8), at(i + 1, s * (b + 15), 0.3), at(i, s * (a + 15), 0.3), UP, { ua: SX, va: SZ, vary: 0.22, mul: [q, q, [1, 1, 1], [1, 1, 1]] }); }   // the lip of the turf
      A = B; }
    /** a ragged patch of turf lying over the track */
    const turf = (c, ra, rb, a, id, k = 1.08) => { const m = 9, cs = Math.cos(a), sn = Math.sin(a), P = []; for (let q = 0; q < m; q++) { const t = q / m * 6.283, r = 0.76 + 0.38 * hash(q * 2.7 + id, sd), u = Math.cos(t) * ra * r, v = Math.sin(t) * rb * r; P.push([c[0] + u * cs - v * sn, y + 0.95, c[2] + u * sn + v * cs]); } for (let q = 0; q < m; q++) G.tri('sod', [c[0], y + 1.1, c[2]], P[q], P[(q + 1) % m], UP, { ua: SX, va: SZ, vary: 0.22, mul: [[k, k, k * 0.96], [0.74, 0.76, 0.72], [0.74, 0.76, 0.72]] }); };
    const inGap = (p) => o.gap?.some(([x0, x1, z0, z1]) => p[0] > x0 && p[0] < x1 && p[2] > z0 && p[2] < z1);
    for (let i = 1; i + 1 < n; i++) { const [, , tx, tz] = R[i], ang = Math.atan2(-tx, tz);
      for (const s of [-1, 1]) { const e = E(i, s), h = hash(i * 1.3 + sd, s * 9); if (h > (green ? 0.52 : s === side(1) ? 0.5 : 0.7)) turf(at(i, s * (e - 5 - 8 * hash(i, s))), 14 + 18 * hash(s + 2, i), 8 + 9 * hash(i, s + 5), ang + (hash(i, s * 2) - 0.5) * 0.9, i * 3 + s); }
      if (green) { const v = vnoise(i * 0.37 + sd, 5.5); if (v > 0.4) turf(at(i, (hash(i, 3) - 0.5) * 8), 6 + 11 * v, 15 + 6 * v, ang, i + 500, 0.98); } }
    G.lift = true;
    for (let i = 1; i + 1 < n; i++) for (const s of [-1, 1]) { const e = E(i, s), h = hash(i + sd, s * 3 + 11), p = at(i, s * (e + 1 + 9 * (hash(i, s + 8) - 0.35))); if (h > (green ? 0.3 : 0.55)) tuft(G, p[0], y, p[2], (green ? 13 : 9) * (0.7 + 0.7 * hash(s, i)), green ? 5 : 4, i * 7 + s * 3 + sd, undefined, 1.3); if (green && s > 0 && vnoise(i * 0.37 + sd, 5.5) > 0.52) { const q = at(i, (hash(i, 6) - 0.5) * 16); tuft(G, q[0], y, q[2], 8 + 5 * hash(i, 2), 4, i * 5 + sd, undefined, 1.2); }
      if (hash(i * 2.1, s + sd) > 0.62) { const q = at(i, s * (e + 26 * (hash(i, s * 6) - 0.55))), r = 2 + 4.6 * Math.pow(hash(s * 4, i), 2); if (!inGap(q)) fieldrock(G, q[0], y, q[2], r, r * 0.45 + 0.5, i * 9 + s, green ? 0.4 : 0.1); } }
    if (o.kerb) for (const s of [-1, 1]) { const T = (n - 1) * st; for (let u = 6, id = 0; u < T - 6; id++) { const big = Math.pow(hash(id + sd, s * 7), 1.7), r = 5.5 + 11 * big; u += r * 0.95; const f = Math.min(n - 2, Math.floor(u / st)), t = u / st - f, run = vnoise(u / 75 + sd, s * 5.3 + 1);
      if (run > 0.3 && hash(id, s + sd * 3) > 0.12) { const a = at(f, s * (E(f, s) + 1)), b = at(f + 1, s * (E(f + 1, s) + 1)), j = (hash(id, s) - 0.5) * 9, p = [lerp(a[0], b[0], t) + (s * j) * R[f][3], 0, lerp(a[2], b[2], t) - (s * j) * R[f][2]]; if (!inGap(p)) fieldrock(G, p[0], y, p[2], r, 1 + r * (0.12 + 0.34 * hash(id, 5)), id * 5 + s * 3 + sd, hash(id, s + 6) > 0.5 ? 0.75 : 0.15); }
      u += r * 0.95 + (run > 0.3 ? 5 * hash(s, id) : 16); } }
    G.lift = l0;
  },
  /** The edge of the land over a gorge, along x: tongues of turf and earth broken off the edge (they hang over it, no collision). dir -1 = the pit lies towards the camera (the far bank's lip), 1 = beyond (the near bank's) */
  brokenedge(G, x, y, z, o = {}) {
    const w = o.w ?? 600, dir = o.dir ?? 1, n = Math.round(w / 26), sd = o.seed ?? 2, mat = o.mat ?? 'sod', x0 = x - w / 2, D = (i) => (5 + 26 * vnoise(i * 0.41 + sd, 3.1) + 8 * hash(i, sd)) * (i === 0 || i === n ? 0.4 : 1);
    for (let i = 0; i < n; i++) { const a = x0 + w * i / n, b = x0 + w * (i + 1) / n, da = D(i), db = D(i + 1), q = { ua: SX, va: SZ, vary: 0.16 };
      G.quad4(mat, [a, y + 0.6, z - dir * 10], [b, y + 0.6, z - dir * 10], [b, y - 0.4 - db * 0.1, z + dir * db], [a, y - 0.4 - da * 0.1, z + dir * da], UP, { ...q, mul: [[1, 1, 1], [1, 1, 1], [0.66, 0.66, 0.7], [0.66, 0.66, 0.7]] });
      if (dir < 0) G.quad4('soil', [a, y - da * 0.1, z + dir * da], [b, y - db * 0.1, z + dir * db], [b, y - 16 - db * 0.7, z + dir * db * 0.55], [a, y - 16 - da * 0.7, z + dir * da * 0.55], FWD, { ua: SX, va: SY, vary: 0.2, mul: [[0.8, 0.76, 0.74], [0.8, 0.76, 0.74], [0.4, 0.4, 0.44], [0.4, 0.4, 0.44]] });
      if (hash(i, sd + 3) > 0.35) tuft(G, (a + b) / 2, y, z + dir * da * 0.4, 13, 4, i * 3 + sd); if (dir < 0 && hash(sd, i * 1.9) > 0.55) G.tube('timber', [a, y - 6, z - da * 0.7], [a + 14 * (hash(i, 9) - 0.5), y - 34 - 20 * hash(i, 4), z - da * 0.5], 1.3, 0.4, 3, { tint: [0.6, 0.5, 0.42], vary: 0.1 }); }
  },
  /** A rock face along x from (x, y = its foot, z) to x1, h high, facing the camera: ledges and clefts, dark towards the foot. { x1, h, mat, tint, seg, rows, seed, bulge } */
  crag(G, x, y, z, o = {}) {
    const x1 = o.x1, h = o.h ?? 300, n = Math.max(2, Math.round((x1 - x) / (o.seg ?? 62))), m = o.rows ?? 5, sd = o.seed ?? 4, mat = o.mat ?? 'soil', T = o.tint ?? [0.95, 1.0, 1.16], bu = o.bulge ?? 34, kd = o.k ?? 1;
    const P = (i, j) => { const f = j / m; return [x + (x1 - x) * i / n + (j % m ? (hash(i, j + sd) - 0.5) * 26 : 0), y + h * (f + (j % m ? 0.09 * (hash(sd + i, j) - 0.5) : 0)), z - (j === m ? 3 : 6 + bu * hash(i * 1.7 + sd, j * 2.3) + (1 - f) * bu * 0.7)]; }, K = (j) => { const q = kd * (0.03 + 0.77 * Math.pow(j / m, 3)); return [q, q, q * 1.08]; };
    const hz = o.haze, A = (v) => { const f = 1 - sm(o.hazeY?.[0] ?? -130, o.hazeY?.[1] ?? -14, v[1] + 22 * (vnoise(v[0] / 170 + sd, v[1] / 90) - 0.5) * 2); return [hz[0] * f, hz[1] * f, hz[2] * f]; }, T3 = (p, q, r, nn, vv) => G.tri(mat, p, q, r, nn, hz ? { ...vv, add: [A(p), A(q), A(r)] } : vv);   // DRESS: haze = the mist that lies in a gorge: the rock drowns in it with depth
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), nz = [(a[2] - b[2]) * 0.02, (d[2] - a[2]) * -0.02 + 0.1, -1], v = { tint: T, ua: SX, va: SY, vary: 0.34, tile: o.tile ?? 380 }; if (hash(i, j * 3 + sd) > 0.5) { T3(a, b, c, [nz[0] + 0.3, nz[1], -1], { ...v, mul: [K(j), K(j), K(j + 1)] }); T3(a, c, d, [nz[0] - 0.3, nz[1] + 0.2, -1], { ...v, mul: [K(j), K(j + 1), K(j + 1)] }); } else { T3(a, b, d, [nz[0] - 0.3, nz[1], -1], { ...v, mul: [K(j), K(j), K(j + 1)] }); T3(b, c, d, [nz[0] + 0.3, nz[1] + 0.2, -1], { ...v, mul: [K(j), K(j + 1), K(j + 1)] }); } }
  },
  /** The earth bank by the road: its front (along x) and its right side (along z, going away) as a slope of soil and stones under a lip of turf. { w, d, h, gap: [u0, u1] (the steps in the front) } */
  earthbank(G, x, y, z, o = {}) {
    const w = o.w, d = o.d, h = o.h, run = (P, len, nx, nz) => { const n = Math.max(1, Math.round(len / 34)); for (let i = 0; i < n; i++) { const a = len * i / n, b = len * (i + 1) / n; const q = (u, f, out) => { const p = P(u); return [p[0] + nx * out, y + h * f, p[1] + nz * out]; }, O = (u, k) => { const c = Math.round(u), m = 0.5 + 0.5 * Math.sin(c / 47 + 1.3 * Math.sin(c / 81 + k)); return k ? 5 + 9 * hash(c, k + 3) : 10 + 11 * m + 4 * hash(c, 3); }, hang = (u) => 0.5 + 0.34 * hash(Math.round(u / 34), 2) * (0.6 + 0.4 * Math.sin(u / 61)), lip = (u) => 7 + 8 * hash(Math.round(u / 34), 6), ax = nx ? SZ : SX, v = { ua: ax, va: SY, vary: 0.24, tint: [1.05, 1.02, 1.0] };
      G.quad4('soil', q(a, 0, O(a, 0) + 6), q(b, 0, O(b, 0) + 6), q(b, 0.5, O(b, 1) + 2), q(a, 0.5, O(a, 1) + 2), [nx, 0.3, nz], { ...v, mul: [[0.6, 0.6, 0.62], [0.6, 0.6, 0.62], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9]] }); G.quad4('soil', q(a, 0.5, O(a, 1) + 2), q(b, 0.5, O(b, 1) + 2), q(b, 0.93, 1), q(a, 0.93, 1), [nx, 0.3, nz], { ...v, mul: [[0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.56, 0.54, 0.54], [0.56, 0.54, 0.54]] });
      G.quad4('sod', q(a, hang(a), lip(a) + 5), q(b, hang(b), lip(b) + 5), q(b, 1, lip(b)), q(a, 1, lip(a)), [nx * 0.5, 0.8, nz * 0.5], { ua: ax, va: SY, vary: 0.2, k: 0.9 }); G.quad4('sod', q(a, 1, lip(a)), q(b, 1, lip(b)), q(b, 1.02, -12), q(a, 1.02, -12), UP, { ua: ax, va: nx ? SX : SZ, vary: 0.2, k: 1 });
      const s = q((a + b) / 2, 0, 12); if (hash(i, len) > 0.4) G.lathe('fieldstone', s[0], s[2], [[9 + 5 * hash(i, 1), y - 1], [8, y + 6], [3, y + 11], [0, y + 12]], 6, { a0: i, sq: 0.7, vary: 0.2, flat: true, k: 0.8 }); const t = q(a + 8, 1, 0); tuft(G, t[0], y + h, t[2], 14, 5, i * 5 + 1); if (i % 2) tuft(G, s[0] + 9, y, s[2] - 4, 11, 4, i * 3); } };
    const g = o.gap ?? [w, w]; run((u) => [x + u, z], g[0], 0, -1); if (g[1] < w) run((u) => [x + g[1] + u, z], w - g[1], 0, -1); run((u) => [x + w, z + u], d, 1, 0);
    // roots that hang out of the broken edge
    const roots = (P, len, nx, nz) => { for (let i = 0; i < Math.round(len / 46); i++) { const u = len * (i + 0.2 + 0.6 * hash(i, len)) / Math.round(len / 46), p = P(u), f = 0.78 + 0.1 * hash(i, 5), e = (q, dn, sd) => [p[0] + nx * q + (nx ? 0 : sd), y + h * f - dn, p[1] + nz * q + (nx ? sd : 0)], k = (hash(i, 9) - 0.5) * 22; G.tube('timber', e(4, 0, 0), e(15, 9 + 7 * hash(i, 1), k * 0.5), 2.2, 1.5, 4, { tint: [0.62, 0.5, 0.42], vary: 0.2 }); G.tube('timber', e(15, 9 + 7 * hash(i, 1), k * 0.5), e(12, 22 + 14 * hash(i, 1), k), 1.5, 0.5, 4, { tint: [0.6, 0.48, 0.4], vary: 0.2 }); } };
    roots((u) => [x + u, z], g[0], 0, -1); if (g[1] < w) roots((u) => [x + g[1] + u, z], w - g[1], 0, -1); roots((u) => [x + w, z + u], d, 1, 0);
  },
  /** The bridge over the gorge that night, along z: { len, w }. Boards, heavy side beams on stone shoulders, a rail breast-high on posts, a lamp at its middle, sheaves tied to the posts. The walked top is the floor under it (y) */
  hillbridge(G, x, y, z, o = {}) {
    const L = o.len, w = o.w, z0 = z - L / 2, z1 = z + L / 2, O = { tint: [0.98, 0.84, 0.7], vary: 0.22 }, n = Math.round(L / 15);
    for (let i = 0; i < n; i++) { const a = z0 + L * i / n + 0.7, b = z0 + L * (i + 1) / n - 0.7, j = (hash(i, x) - 0.5) * 8; G.box('planks', x - w / 2 - 3 + j, y - 5, a, x + w / 2 + 3 + j, y + 0.8 + 0.5 * hash(i, 2), b, { faces: 'FLRT', vary: 0.2, k: 0.84 + 0.36 * hash(i + 7, x), tint: [1.05, 0.95, 0.84], cell: 200 }); }
    for (const s of [-1, 1]) {
      const bx = x + s * (w / 2 + 6), m = Math.round(L / 54); G.box('timber', bx - 8, y - 26, z0 - 10, bx + 8, y - 3, z1 + 10, { faces: 'FLRT', ...O, k: 0.86 });
      for (let i = 0; i <= m; i++) { const pz = z0 + 4 + (L - 8) * i / m; G.box('timber', bx - 4.5, y - 20, pz - 4.5, bx + 4.5, y + 66, pz + 4.5, { faces: 'FLRT', ...O }); G.box('timber', bx - 6, y + 66, pz - 6, bx + 6, y + 70, pz + 6, { faces: 'FLRT', ...O, k: 1.1 }); if (i < m) G.tube('timber', [bx, y + 4, pz + 4], [bx, y + 56, pz + (L - 8) / m - 4], 2.6, 2.6, 5, O); }
      G.box('timber', bx - 3.6, y + 56, z0, bx + 3.6, y + 63, z1, { faces: 'FLRT', ...O, k: 1.05 }); G.box('timber', bx - 2.6, y + 28, z0, bx + 2.6, y + 33, z1, { faces: 'FLRT', ...O });
      for (const [zz, dz] of [[z0 - 14, 26], [z1 - 12, 26]]) G.box('fieldstone', bx - 17, y - 60, zz, bx + 17, y + 17, zz + dz, { faces: 'FLRT', vary: 0.2, cell: 40 });
      for (const i of s < 0 ? [1, 4] : [0, 3]) { const pz = z0 + 4 + (L - 8) * i / m, cx = bx - s * 13; for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, r = 5; G.tube('straw', [cx + Math.cos(a) * r * 1.7, y + 1, pz + Math.sin(a) * r * 1.5], [cx + Math.cos(a) * r * 0.6, y + 30, pz + Math.sin(a) * r * 0.6], 2.8, 2.2, 4, { tint: [0.86, 0.68, 0.42], vary: 0.3, k: 0.72 + 0.42 * hash(k, i + 3), shade: (px, py) => 0.42 + 0.62 * Math.min(1, Math.max(0, (py - y) / 30)) }); G.tri('straw', [cx + Math.cos(a) * 3 - 2, y + 28, pz + Math.sin(a) * 3], [cx + Math.cos(a) * 3 + 2, y + 28, pz + Math.sin(a) * 3], [cx + Math.cos(a) * 13, y + 52 + 6 * hash(k, i), pz + Math.sin(a) * 10], FWD, { tint: [0.92, 0.74, 0.46], vary: 0.3, k: 0.7 + 0.5 * hash(i, k + 5), keep: true, sway: [0, 0, 20], mul: [[0.6, 0.56, 0.5], [0.6, 0.56, 0.5], [1.2, 1.16, 1.05]] }); } G.lathe('cloth', cx, pz, [[5.4, y + 27], [5.8, y + 30], [5.4, y + 33]], 8, { tint: [0.6, 0.42, 0.3], vary: 0 }); }
    }
    const lx = x + w / 2 + 6; G.tube('metal', [lx, y + 66, z], [lx, y + 118, z], 2.2, 1.8, 6, { tint: IRON }); G.tube('metal', [lx, y + 116, z], [lx - 15, y + 122, z], 1.6, 1.4, 5, { tint: IRON }); PROPS.hanglamp(G, lx - 15, y + 121, z, {});
  },
  /** A small iron lantern hanging from (x, y, z): lit = a warm pane */
  hanglamp(G, x, y, z, o = {}) {
    const lit = o.lit ?? true, I = { tint: lit ? IRON : [0.44, 0.32, 0.28], vary: 0, keep: true }, c = o.c ?? [1, 0.72, 0.36], y1 = y - 9, y0 = y1 - 17; G.tube('metal', [x, y, z], [x, y1 + 7, z], 0.8, 0.8, 3, I); G.lathe('metal', x, z, [[8, y1], [3, y1 + 6], [0, y1 + 8]], 6, I); G.lathe('metal', x, z, [[0, y0 - 3], [6.4, y0 - 2], [6.4, y0]], 6, I);
    G.lathe('glass', x, z, [[5.2, y0], [5.8, y1]], 6, lit ? { emis: (p) => (p[1] < y0 + 1 ? c.map((v) => 0.45 + 1.15 * v) : c.map((v) => 0.8 * v ** 1.7)), vary: 0, flat: true } : { tint: [0.16, 0.18, 0.22], vary: 0, flat: true }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.52; G.tube('metal', [x + Math.cos(a) * 5.6, y0, z + Math.sin(a) * 5.6], [x + Math.cos(a) * 6.2, y1, z + Math.sin(a) * 6.2], 0.7, 0.7, 3, I); }
    if (lit) fx(G).glows.push({ x, y: y1 - 8, z: z - 4, r: 60, c, a: 0.55 });
  },
  /** What is left of the bridge tonight at one bank: broken beams that hang into the gorge, three boards, a post with a rope end. dir 1 = the near bank's (the gorge lies beyond it), -1 = the far bank's */
  hillstump(G, x, y, z, o = {}) {
    const w = o.w ?? 170, dir = o.dir ?? 1, O = { tint: [0.6, 0.58, 0.6], vary: 0.3 }, B = { tint: [0.66, 0.62, 0.62], vary: 0.3, keep: true }, sd = o.seed ?? (dir > 0 ? 3 : 8);
    for (const s of [-1, 1]) {
      const bx = x + s * (w / 2 + 6), L = 62 + 34 * hash(s + 2, sd), dr = -10 + 26 * hash(sd, s + 3); G.box('fieldstone', bx - 17, y - 60, z - 14, bx + 17, y + 15 - 5 * hash(s + 4, sd), z + 14, { faces: 'FLRT', vary: 0.24, cell: 40, k: 0.86 });
      const tip = [bx - s * 7, y - 12 - dr, z + dir * L]; G.tube('timber', [bx, y - 10, z - dir * 10], tip, 9, 7, 6, O);
      for (let i = 0; i < 5; i++) { const a = i * 1.256; G.tube('timber', [tip[0] + Math.cos(a) * 4, tip[1] + Math.sin(a) * 4, tip[2] - dir * 2], [tip[0] + Math.cos(a) * 3, tip[1] + Math.sin(a) * 3 - 3, tip[2] + dir * (6 + 14 * hash(i, sd + s))], 2.6, 0.3, 4, { ...O, k: 1.35 }); }   // the splintered end
      const ph = s < 0 === dir > 0 ? 72 : 40, lean = s * -7; G.tube('timber', [bx, y - 8, z + dir * 3], [bx + lean, y + ph, z + dir * 6], 5, 4.4, 6, O);
      if (ph > 50) { let p = [bx + lean, y + ph - 12, z + dir * 6]; for (let k = 0; k < 7; k++) { const q = [p[0] - s * (k < 3 ? 6 : 1.5), p[1] - 7 - k * 4.4, p[2] + dir * (k < 3 ? 6 : 1.6)]; G.tube('straw', p, q, 1.7, 1.7, 4, { tint: [0.4, 0.36, 0.32], vary: 0.1 }); p = q; } for (let k = 0; k < 3; k++) G.tube('straw', p, [p[0] + (k - 1) * 4, p[1] - 11, p[2] + k], 0.9, 0.4, 3, { tint: [0.46, 0.4, 0.35], vary: 0 }); }
    }
    for (let i = 0; i < 5; i++) { const zz = z + dir * (6 + i * 13), x0 = x - w / 2 + (i > 2 ? w * 0.36 * hash(i, sd) + 20 : 6 * hash(i, 2)), x1 = x + w / 2 - (i > 1 ? w * 0.55 * hash(sd, i) + 10 * i : 4), yy = y - 1 - i * i * 1.9, j = (hash(i, sd + 5) - 0.5) * 9; if (i === 3 && dir < 0) continue; G.quad4('planks', [x0, yy + 1, zz], [x1, yy + 1 - j, zz + j], [x1, yy - 2 - j, zz + 11 + j], [x0, yy - 2, zz + 11], UP, { ...B, ua: SZ, va: SX, k: 1.1 - 0.05 * i }); G.quad4('planks', [x0, yy - 4, zz], [x1, yy - 4 - j, zz + j], [x1, yy + 1 - j, zz + j], [x0, yy + 1, zz], FWD, { ...B, ua: SX, va: SY, k: 0.6 }); }
  },
  /** Clay tiles laid along a wall's top, along x: two slopes and a ridge; old = dark, mossy, some gone, the ridge in waves. { w, d, rise } y = the top of the wall */
  tilecope(G, x, y, z, o = {}) {
    const w = o.w, d = o.d ?? 56, ri = o.rise ?? 18, old = o.old ?? WEAR.age === 'now', x0 = x - w / 2, x1 = x0 + w, sd = Math.round(x * 0.1), zf = z - d / 2, zb = z + d / 2, sag = (u) => (old ? 5 * vnoise(u / 60 + sd, 1.7) : 0), n = Math.round(w / 30), OT = [0.5, 0.48, 0.47];
    tileSlope(G, x0, x1, [y - 5, zf], (u) => [y + ri - sag(u), z], { old, seed: sd, miss: 0.13, slip: 0.1, k: 1.06 });
    for (let i = 0; i < n; i++) { const a = x0 + w * i / n, b = x0 + w * (i + 1) / n, t = old ? { tint: OT, vary: 0.4 } : { vary: 0.24 }; if (i % 2 === 0) { const c = Math.min(x1, x0 + w * (i + 2) / n); G.quad4('claytile', [a, y + ri - sag(a), z], [c, y + ri - sag(c), z], [c, y - 5, zb], [a, y - 5, zb], [0, 0.85, 0.5], { ...t, ua: SX, va: [0, -0.5, 0.86], k: 1.06 }); }
      if (!(old && hash(i, sd) > 0.8)) { const j = old ? (hash(i, sd + 2) - 0.5) * 3 : 0; G.tube('claytile', [a + 1, y + ri + 1.5 - sag(a) + j, z], [b - 1, y + ri + 1.5 - sag(b) - j, z], 5.6, 4.8, 6, { ...t, k: old ? 0.9 + 0.4 * hash(i, 3) : 1.1 }); } else G.quad4('lime', [a, y + ri + 1 - sag(a), z - 4], [b, y + ri + 1 - sag(b), z - 4], [b, y + ri + 1 - sag(b), z + 4], [a, y + ri + 1 - sag(a), z + 4], UP, { k: 0.45, vary: 0.2 }); }
    G.box('timber', x0, y - 12, zf + 5, x1, y - 5, zf + 11, { faces: 'FLR', k: 0.6, vary: 0.2 });
  },
  /** The gate of the rose convent: two whitewashed piers, an oak lintel, a little roof of clay tiles over it with a bell under its ridge, the house's rose in stone. The leaves are the part `oakgate`. { w (the opening), h (to the lintel), d } */
  rosegate(G, x, y, z, o = {}) {
    const w = o.w ?? 132, h = o.h ?? 160, d = o.d ?? 56, old = o.old ?? WEAR.age === 'now', pw = 40, zf = z - d / 2, zb = z + d / 2, O = { tint: old ? [0.64, 0.6, 0.6] : [0.92, 0.78, 0.66], vary: 0.18 };
    for (const s of [-1, 1]) { const a = s < 0 ? x - w / 2 - pw : x + w / 2; G.box('lime', a, y, zf, a + pw, y + h, zb, { faces: 'FLR', vary: 0.12, cell: 44 }); G.box('trimstone', a - 4, y, zf - 4, a + pw + 4, y + 20, zb, { faces: 'FLRT', vary: 0.14, k: 0.9 }); G.box('trimstone', a - 3, y + h - 12, zf - 3, a + pw + 3, y + h - 4, zb, { faces: 'FLRT', vary: 0.12 });
      G.tube('timber', [x + s * w / 2, y + h - 44, zf + 9], [x + s * (w / 2 - 34), y + h - 6, zf + 9], 5, 5, 6, O); }
    G.box('timber', x - w / 2 - pw - 12, y + h - 4, zf - 6, x + w / 2 + pw + 12, y + h + 14, zb, { faces: 'FLR', ...O, cell: 60 }); G.quad('timber', [x - w / 2, y + h - 4, zf], [w, 0, 0], [0, 0, d], [0, -1, 0], { k: 0.4, vary: 0, keep: true });
    const W2 = w / 2 + pw + 26, y0 = y + h + 12, yr = y0 + 62, n = 6, RR = (u) => yr - (old ? 13 * Math.sin((u - x + W2) / (2 * W2) * 3.14) ** 2 + 5 * vnoise(u / 40, 3) : 0), OT = old ? { tint: [0.48, 0.46, 0.46], vary: 0.4 } : { vary: 0.2 };
    tileSlope(G, x - W2, x + W2, [y0 - 6, zf - 24], (u) => [RR(u), z], { old, seed: 7, miss: 0.04, slip: 0.3, holes: [[x + 62, 0.72, 34, 0.42], [x - 104, 0.12, 24, 0.3]], k: 1.08 });
    for (let i = 0; i < n; i++) { const a = x - W2 + 2 * W2 * i / n, b = x - W2 + 2 * W2 * (i + 1) / n; G.quad4('claytile', [a, RR(a), z], [b, RR(b), z], [b, y0 - 6, zb + 20], [a, y0 - 6, zb + 20], [0, 0.7, 0.7], { ...OT, ua: SX, va: [0, -0.75, 0.66] }); if (!(old && i === 4)) G.tube('claytile', [a, RR(a) + 2, z], [b, RR(b) + 2, z], 7, 7, 6, { ...OT, k: 1.1 }); G.box('timber', (a + b) / 2 - 3.4, y0 - 15, zf - 21, (a + b) / 2 + 3.4, y0 - 7, zf, { faces: 'FLR', ...O, k: 0.7 }); }
    if (old) for (const s of [-1, 1]) { const a = s < 0 ? x - w / 2 - pw : x + w / 2; limefall(G, a + 1, a + pw - 1, y + 20, y + h - 13, zf, { n: 2, r: 17, seed: s + 4 }); }
    G.box('timber', x - W2, y0 - 12, zf - 25, x + W2, y0 - 5, zf - 21, { faces: 'FLR', ...O, k: 0.8 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, b = (k + 1) / 8 * 6.283, c = [x, y + h + 5, zf - 8.5], P = (t, r, q = 0) => [c[0] + Math.sin(t) * r, c[1] + Math.cos(t) * r, c[2] - q]; G.quad4('trimstone', P(a, 5, 2), P(b, 5, 2), P(b - 0.1, 14), P(a + 0.1, 14), FWD, { k: 1.1 + 0.2 * (k % 2), vary: 0.1, keep: true }); } G.lathe('trimstone', x, zf - 9, [[0, y + h], [5, y + h + 3], [5, y + h + 7], [0, y + h + 10]], 8, { sq: 0.6, vary: 0 });
    shadow(G, x - w / 2 - 20, y, zf, 34, 16, 0.5); shadow(G, x + w / 2 + 20, y, zf, 34, 16, 0.5);
  },
  /** An apple tree of 1697 in autumn: a leaning trunk that forks low, boughs that carry clumps of leaf with sky between them, dark undersides, red apples in the leaves and in the grass. { h, seed, k, apples, leaves (a clump), mat } */
  appletree(G, x, y, z, o = {}) {
    const h = o.h ?? 250, sd = o.seed ?? Math.round(x + z), k = o.k ?? 1, R = h * 0.36, far = o.apples === false, fl = hash(sd, 4) > 0.5 ? 1 : -1, lean = fl * h * (0.03 + 0.05 * hash(sd, 1)), W = { tint: [0.6, 0.5, 0.45], vary: 0.14, k }, C = [[0.17, 0.215, 0.085], [0.2, 0.235, 0.09], [0.235, 0.24, 0.085], [0.15, 0.2, 0.08], [0.19, 0.22, 0.085], [0.3, 0.235, 0.075]];
    const p0 = [x, y - 3, z], p1 = [x + lean * 0.7, y + h * 0.14, z], p2 = [x + lean * 0.5, y + h * 0.27, z + 3]; G.tube('timber', p0, p1, h * 0.05, h * 0.037, 7, W); G.tube('timber', p1, p2, h * 0.037, h * 0.033, 7, W);
    if (!far) for (let i = 0; i < 4; i++) { const a = 2.7 + i * 1.25, r = h * 0.1; G.tube('timber', [x + Math.cos(a) * 4, y + h * 0.045, z + Math.sin(a) * 3], [x + Math.cos(a) * r, y - 2, z + Math.sin(a) * r * 0.6], h * 0.021, h * 0.006, 4, { ...W, k: k * 0.85 }); }
    const M = [[-0.98, 0.55, -0.05, 0.4], [-0.62, 0.75, 0.2, 0.42], [-0.12, 0.88, 0.05, 0.44], [0.46, 0.83, 0.2, 0.4], [0.9, 0.64, -0.05, 0.42], [0.5, 0.56, -0.42, 0.34], [-0.42, 0.54, -0.45, 0.36], [0.06, 0.69, -0.32, 0.4], [1.2, 0.47, 0.1, 0.24], [-1.22, 0.42, 0, 0.22]].filter((_, i) => !far || i < 8), kn = [lerp(p2[0], x, 0.3), y + h * 0.42, z];
    for (const s of [-1, 1]) G.tube('timber', p2, [p2[0] + s * R * 0.36, y + h * (0.44 + 0.03 * s), z - 3], h * 0.027, h * 0.018, 6, W); G.tube('timber', p2, kn, h * 0.026, h * 0.016, 6, W);
    M.forEach(([u0, v, w, q], i) => { const u = u0 * fl, c = [x + lean * 0.5 + u * R + (hash(i, sd) - 0.5) * R * 0.16, y + h * (v + 0.05 * (hash(sd, i) - 0.5)), z + w * R], r = R * q * (0.92 + 0.2 * hash(i, sd + 2)), from = Math.abs(u) > 0.35 ? [p2[0] + Math.sign(u) * R * 0.34, y + h * (0.43 + 0.03 * Math.sign(u)), z - 3] : kn, mid = [lerp(from[0], c[0], 0.55) + (hash(i, 7) - 0.5) * 12, lerp(from[1], c[1], 0.5) - 5, lerp(from[2], c[2], 0.5)];
      G.tube('timber', from, mid, h * 0.016, h * 0.01, 5, W); G.tube('timber', mid, [c[0], c[1] + r * 0.3, c[2]], h * 0.01, h * 0.004, 4, W);
      leafMass(G, c[0], c[1], c[2], r * 1.12, r * 0.74, r * 0.95, o.leaves ?? (far ? 26 : 92), { C, size: h * (far ? 0.06 : 0.043), seed: sd + i * 7, k: k * 1.25, core: 0.8, low: 0.3, sway: far ? 0 : 5, shag: far ? 2 : 1 });
      if (!far) for (let j = 0; j < 2; j++) { const a = Math.PI * (1.12 + 0.76 * hash(j, i + sd * 2)), ap = [c[0] + Math.cos(a) * r * 1.02, c[1] - r * (0.15 + 0.5 * hash(i, j + 3)), c[2] + Math.sin(a) * r * 0.95 - 4]; G.lathe('white', ap[0], ap[2], [[1.6, ap[1] - 3.8], [4.2, ap[1] - 0.4], [3.2, ap[1] + 3], [0, ap[1] + 3.4]], 6, { flat: true, tint: [0.46, 0.075, 0.045], vary: 0.2, k, shade: (px, py) => 0.6 + 0.5 * Math.max(0, Math.min(1, (py - ap[1] + 4) / 7)) }); } });
    if (!far) for (let i = 0; i < 6; i++) { const a = hash(i, sd) * 6.28, r = R * (0.4 + 0.8 * hash(sd, i + 1)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * 0.6; G.lathe('white', px, pz, [[2, y], [4.2, y + 3], [2.6, y + 6.4], [0, y + 6]], 6, { flat: true, tint: [0.36, 0.07, 0.045], vary: 0.3, k: 0.8 * k }); }
    shadow(G, x - 10, y, z - 6, R * 1.2, R * 0.55, 0.5);
  },
  /**
   * A hedge of the house along z, from z to z + len: { len, w, h, old, seed }. That night: clipped square, its small leaves lit on top and dark at the foot, where the stems show. Tonight (old): a
   * hundred years without shears - bare stems that fan out, dry leaves in patches, dead twigs over the top, long canes with their roses in bunches.
   */
  gardenhedge(G, x, y, z, o = {}) {
    const L = o.len, w = o.w ?? 36, h = o.h ?? 74, old = o.old ?? WEAR.age === 'now', sd = o.seed ?? Math.round(x), hw = w / 2, Lt = (zz) => G.litAt(x, y + h, zz);
    if (!old) {
      const m = Math.max(3, Math.round(L / 20)), prof = [[0.6, 0.1], [0.94, 0.2], [1, 0.55], [0.95, 0.88], [0.66, 0.99]], P = (i, j, s) => { const q = 1 + 0.16 * (vnoise(i * 0.7 + sd, j * 1.1 + s) - 0.5), e = i === 0 || i === m ? 0.84 : 1; return [x + s * hw * prof[j][0] * q * e, y + h * prof[j][1] * (1 + 0.07 * (vnoise(i * 0.6, sd + 3) - 0.5)), z + L * i / m]; }, D = [0.075, 0.115, 0.055], K = (j) => { const q = 0.3 + 0.2 * j; return [q, q, q]; };
      for (let i = 0; i < m; i++) { const l = Lt(z + L * (i + 0.5) / m), b = { tint: D, vary: 0.4, L: l, keep: true }; for (const s of [-1, 1]) for (let j = 0; j < 4; j++) G.quad4('white', P(i, j, s), P(i + 1, j, s), P(i + 1, j + 1, s), P(i, j + 1, s), [s, 0.2, 0], { ...b, mul: [K(j), K(j), K(j + 1), K(j + 1)] }); G.quad4('white', P(i, 4, -1), P(i, 4, 1), P(i + 1, 4, 1), P(i + 1, 4, -1), UP, { ...b, k: 1.3 }); G.tube('timber', [x + (hash(i, sd) - 0.5) * w * 0.7, y - 1, z + L * (i + 0.4) / m], [x + (hash(sd, i) - 0.5) * w * 0.8, y + h * 0.18, z + L * (i + 0.5) / m], 2.4, 1.8, 4, { tint: [0.5, 0.42, 0.36], vary: 0.1 }); }
      for (let j = 0; j < 4; j++) G.quad4('white', P(0, j, -1), P(0, j, 1), P(0, j + 1, 1), P(0, j + 1, -1), FWD, { tint: D, vary: 0.3, L: Lt(z), keep: true, mul: [K(j), K(j), K(j + 1), K(j + 1)] });
      const C = [[0.14, 0.24, 0.085], [0.18, 0.29, 0.1], [0.12, 0.2, 0.08], [0.23, 0.32, 0.12]], n = Math.round((L * (h * 2 + w) + w * h * 1.6) / 44);
      for (let i = 0; i < n; i++) { const fr = (q) => q - Math.floor(q), u = fr(i * 0.618034 + hash(sd, 1) + 0.16 * hash(i, 11)), v = fr(i * 0.754878 + hash(sd, 2) + 0.3 * hash(i, 12)), per = [L * h, L * w * 1.25, L * h, w * h * 1.6], tot = per[0] + per[1] + per[2] + per[3]; let t = (i + 0.5) / n * tot, f = 0; while (f < 3 && t > per[f]) t -= per[f++];
        const jx = hash(i, sd), fy = 0.14 + 0.86 * v, bu = 1 + 0.16 * (vnoise(u * m * 0.7 + sd, fy * 4) - 0.5), p = f === 3 ? [x + (u - 0.5) * w * 0.98, y + h * fy, z - 1.5] : f === 1 ? [x + (v - 0.5) * w * 0.92, y + h * (0.99 + 0.05 * vnoise(u * m * 0.6, sd + 3)), z + L * u] : [x + (f ? 1 : -1) * hw * bu * (fy > 0.86 ? 0.93 : fy < 0.22 ? 0.86 : 1), y + h * fy, z + L * u], top = f === 1;
        const s = 5.6 + 4 * hash(sd, i), a = top ? 1.57 + (jx - 0.5) * 2 : f === 3 ? jx * 6.28 : (f ? 0 : 3.14) + (jx - 0.5) * 2.4, ax = Math.cos(a), ay = Math.sin(a), ww = s * 0.36, g = (top ? 1.24 : (f === 2 ? 0.94 : f === 3 ? 0.86 : 0.66) * (0.42 + 0.68 * fy)) * (0.74 + 0.52 * hash(i, 3)), kk = [g * 0.62, g, g * 1.2, g].map((q) => [q, q, q]);
        G.quad4('white', [p[0] - ax * s * 0.35, p[1] - ay * s * 0.35, p[2]], [p[0] + ay * ww, p[1] - ax * ww, p[2] - 1.4], [p[0] + ax * s * 0.65, p[1] + ay * s * 0.65, p[2] - 2.4], [p[0] - ay * ww, p[1] + ax * ww, p[2] - 1.4], FWD, { tint: C[(hash(i, 8) * 4) | 0], vary: 0, keep: true, L: Lt(p[2]), mul: kk }); }
      for (let i = 0; i < Math.round(L / 34); i++) { const q = z + L * (i + 0.3 + 0.5 * hash(i, sd)) / Math.round(L / 34), s = hash(i, sd + 2) > 0.5 ? 1 : -1; if (hash(i, sd + 9) > 0.35) rose(G, x + s * hw * (0.4 + 0.6 * hash(i, 6)), y + h * (0.6 + 0.36 * hash(sd, i)), q - 5, 4 + 1.4 * hash(i, 5), i + sd, ROSE97, Lt(q)); }
    } else {
      const m = Math.round(L / 13), T = { tint: [0.52, 0.45, 0.44], vary: 0.2 }, C = [[0.115, 0.105, 0.05], [0.17, 0.115, 0.055], [0.08, 0.09, 0.055], [0.2, 0.1, 0.05]];
      for (let i = 0; i < m; i++) { const zz = z + L * (i + 0.5) / m, bx = x + (hash(i, sd) - 0.5) * w * 0.5, H = h * (0.62 + 0.75 * vnoise(i * 0.45 + sd, 4)); for (let j = 0; j < 3; j++) { const s = (j - 1) * 0.8 + (hash(i, j + sd) - 0.5) * 0.9, a = [bx + s * 3, y - 2, zz], b = [bx + s * w * 0.36, y + H * 0.5, zz - 4 * hash(j, i)], c = [bx + s * w * (0.62 + 0.3 * hash(i, j)), y + H * (0.86 + 0.34 * hash(j, i + sd)), zz - 9 * hash(i, 5)]; G.tube('timber', a, b, 2.5, 1.7, 4, { ...T, k: 0.7 }); G.tube('timber', b, c, 1.7, 0.4, 3, T); G.tube('timber', b, [b[0] + (hash(i + 2, j) - 0.5) * 34, b[1] + H * 0.34, b[2] - 5], 1.1, 0.2, 3, T); } }
      const nb = Math.round(L / 27); for (let i = 0; i < nb; i++) { const zz = z + L * (i + 0.5) / nb, v = vnoise(i * 0.9 + sd, 7.7), H = h * (0.36 + 0.3 * v); leafMass(G, x + (hash(i, sd) - 0.5) * 12, y + H * 0.72, zz, w * (0.44 + 0.2 * v), H * 0.72, 15, 24 + Math.round(18 * v), { C, size: 8.5, seed: sd + i * 3, k: 1.15, core: 0.62, low: 0.3, a0: 2.2, a1: 7.2 }); }
      for (let i = 0; i < Math.max(2, Math.round(L / 60)); i++) { const zz = z + L * (i + 0.4) / Math.max(2, Math.round(L / 60)), s = hash(i, sd + 6) > 0.45 ? 1 : -1, e = [x + s * (26 + 16 * hash(i, 3)), y + h * (0.5 + 0.3 * hash(sd, i)), zz - 26]; cane(G, [[x, y + 4, zz], [x + s * 6, y + h * 1.0, zz - 4], [x + s * 18, y + h * (1.25 + 0.2 * hash(i, 2)), zz - 14], e], sd + i * 5, { r: 2.5, n: 7, thorns: 1, leaves: 0.5, roses: 0 }); roseBunch(G, x + s * 17, y + h * 1.2, zz - 17, 3, sd + i, 6.4); }
    }
    shadow(G, x, y, z + L / 2, w * 0.8, L * 0.52, old ? 0.5 : 0.45);
  },
  /**
   * The thorns of a hundred years on the rose wall and over its gate, x = the gate's middle, z = the wall's face: a few trunks as thick as an arm that come out of the ground and go over the wall and
   * the gate's roof, runners between them, dense at the gate and thin at the ends, roses in bunches. { x0, x1 (how far they reach along the wall), h (the wall), open: true = the gate itself is free, the
   * trunks before it cut and withered }
   */
  thorncrown(G, x, y, z, o = {}) {
    const x0 = o.x0, x1 = o.x1, H = o.h ?? 150, sd = o.seed ?? 5, open = !!o.open, q = (r, n, e = {}) => ({ r, n, thorns: 2, leaves: 0.22, roses: 0, ...e }), P = (L) => L.map(([a, b, c]) => [x + a, y + b, z + c]);
    // the trunks: [points (from the gate's middle, up, before (-) or over (+) the wall), thickness]
    const T = [
      [[[-132, -5, -34], [-150, 60, -44], [-112, 128, -40], [-30, 176, -52], [52, 222, -8], [96, 236, 30]], 10, 1], [[[118, -5, -40], [128, 48, -52], [84, 104, -46], [6, 132, -40], [-64, 182, -46], [-118, 226, 6]], 9, 1],
      [[[-60, -5, -46], [-74, 40, -50], [-30, 86, -46], [46, 96, -44], [90, 150, -50], [140, 214, -14]], 7.4, 1], [[[66, -5, -32], [44, 52, -38], [-20, 72, -36], [-74, 120, -40], [-130, 170, -30], [-196, 158, 14]], 6.4, 1],
      [[[-246, -5, -30], [-270, 58, -42], [-226, 118, -38], [-168, 168, -22], [-150, 196, 26]], 8.4, 0], [[[232, -5, -30], [262, 66, -44], [214, 124, -40], [178, 176, -18], [208, 190, 34]], 8, 0],
      [[[-352, -5, -26], [-330, 56, -36], [-366, 112, -30], [-330, 162, -14], [-280, 170, 26]], 5.4, 0], [[[352, -5, -26], [336, 60, -36], [380, 108, -30], [350, 164, -12], [400, 168, 26]], 5.2, 0],
    ];
    const crook = (p, i, r) => { const out = [p[0]]; for (let j = 1; j < p.length; j++) { const A = p[j - 1], B = p[j], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; for (const [f, e] of [[0.36, 1], [0.7, -1]]) { const w = e * (j % 2 ? 1 : -1) * (5 + 11 * hash(i * 3 + j, f * 9 + sd)) * Math.min(1.1, l / 60); out.push([lerp(A[0], B[0], f) - dy / l * w, lerp(A[1], B[1], f) + dx / l * w, lerp(A[2], B[2], f) - 3 * hash(j, i)]); } out.push(B); } return out; };   // old wood is never a clean bow: two knees in every stretch (ROOMS: the arches read as hoops)
    T.forEach(([L, r, gate], i) => { const p = P(L); if (gate && open) { cane(G, [p[0], [p[1][0], y + 34, p[1][2]], [p[1][0] + 10, y + 50 + 14 * hash(i, 2), p[1][2] + 4]], sd + i, { ...q(r, 5, { leaves: 0 }), tint: [0.42, 0.37, 0.36] }); return; }
      const pk = crook(p, i, r); cane(G, pk, sd + i * 7, q(r, 24, { spike: 1.15, thorns: 1 }));
      { const tw = pk.map((v, j) => { const a = j * 1.9 + i, R = r * 1.5 * (1 - 0.4 * j / pk.length) + 2; return [v[0] + Math.cos(a) * R, Math.max(y - 3, v[1] + Math.sin(a) * R * 0.6), v[2] - 3 - Math.abs(Math.sin(a * 1.3)) * R]; }).slice(0, Math.round(pk.length * (0.62 + 0.3 * hash(i, 8)))); cane(G, tw, sd * 3 + i * 13, { r: r * 0.42, n: 14, thorns: 1, spike: 1.5, leaves: 0.4, roses: 0 }); }
      shadow(G, p[0][0], y, p[0][2], 26, 13, 0.6); for (let j = 1; j < L.length; j++) if (hash(i, j + sd) > (gate ? 0.3 : 0.5)) roseBunch(G, p[j][0] + (hash(j, i) - 0.5) * 20, p[j][1] + 6, p[j][2] - r - 6, 3 + (hash(i, j) * 3 | 0), sd + i * 11 + j, 7.6);
      for (let k = 0; k < 3; k++) { const a = -2.6 + k * 1.05; G.tube('timber', [p[0][0], y + 5, p[0][2]], [p[0][0] + Math.cos(a) * r * 3.4, y - 3, p[0][2] + Math.sin(a) * r * 1.8], r * 0.6, r * 0.2, 4, { tint: CANE, vary: 0.1 }); } });
    // the runners: each gropes its own way; their places are drawn so that most stand by the gate
    const n = o.n ?? 34; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, f = Math.pow((i + 0.5) / n, 1.5), bx = x + s * lerp(open ? 104 : 8, s < 0 ? x - x0 : x1 - x, f) + (hash(i, sd) - 0.5) * 22, near = 1 - Math.min(1, Math.abs(bx - x) / 330), low = open && Math.abs(bx - x) < 100; if (low) continue; let a = 1.57 + (hash(i, 4) - 0.5) * 1.2, px = bx, py = y + (i % 3 === 2 ? H * 0.55 * hash(i, 8) : -3), zz = z - 9 - 22 * hash(i, 5) - 14 * near; const tn = (hash(sd, i) > 0.5 ? 1 : -1) * (0.3 + 0.5 * hash(i, 6)), L = (90 + 90 * hash(i, 1)) * (0.7 + 0.6 * near), Q = [[px, py, zz]];
      for (let k = 1; k <= 5; k++) { a += tn * (0.1 + 0.1 * k) + (hash(i, k * 3.1) - 0.5) * 0.8; const st = L / 5 * (0.75 + 0.5 * hash(k, i)); px += Math.cos(a) * st; if (open && Math.abs(px - x) < 96) px = x + Math.sign(px - x || 1) * 96; py = Math.max(y + 5, Math.min(y + H + 34, py + Math.sin(a) * st)); Q.push([Math.max(x0, Math.min(x1, px)), py, zz + (hash(k * 2.3, i) - 0.6) * 15]); }
      cane(G, Q, sd * 9 + i * 5, { r: 1.7 + 2.1 * Math.pow(hash(i, 2), 1.4), n: 8, thorns: 1, leaves: 0.6, roses: 0 }); if (hash(i, sd + 9) > 0.62) { const e = Q[3]; roseBunch(G, e[0], e[1], e[2] - 6, 2 + (hash(i, 7) * 3 | 0), sd + i * 3, 6.2); } }
  },
  /** Rows of firs from (x, z) to (x1, z1): a bare foot, boughs that droop in seven or eight whorls with gaps between them, each tree its own height and lean. { n, h, hv, wob, tint, k, seed, mat } */
  firs(G, x, y, z, o = {}) {
    const l0 = G.lift; G.lift = false; const n = o.n ?? 8, sd = o.seed ?? 3, dx = o.x1 - x, dz = o.z1 - z, len = Math.hypot(dx, dz) || 1, mat = o.mat ?? 'soil', T = mat === 'soil' ? viaSoil(o.tint) : o.tint, dim = T.map((v) => v * 0.42);
    for (let i = 0; i < n; i++) { const t = (i + 0.15 + 0.7 * hash(i + sd, sd * 3.1)) / n, w = (hash(sd, i * 1.7) - 0.5) * 2 * (o.wob ?? 60), px = x + dx * t - dz / len * w, pz = z + dz * t + dx / len * w, h = (o.h ?? 380) * (1 - (o.hv ?? 0.34) * hash(i * 2.3, sd + 5)), R = h * (0.17 + 0.05 * hash(i, sd + 1)), m = o.m ?? 8, lean = (hash(i, 6) - 0.5) * h * 0.05, L = G.litAt(px, y + h * 0.5, pz), k = (o.k ?? 1) * (0.82 + 0.36 * hash(sd, i + 9));
      G.tube(mat, [px, y, pz], [px + lean * 0.4, y + h * 0.5, pz], h * 0.018, h * 0.01, 4, { tint: T.map((v, q) => v * [0.9, 0.7, 0.66][q]), vary: 0, k: k * 0.7, L }); G.lathe(mat, px + lean * 0.4, pz, [[R * 0.5, y + h * 0.17], [R * 0.2, y + h * 0.62], [0, y + h * 0.95]], 4, { flat: true, tint: dim, vary: 0, k, L, a0: 0.785 });
      for (let j = 0; j < m; j++) { const f = j / m, yy = y + h * (0.17 + 0.76 * Math.pow(f, 0.94)), r = R * (Math.pow(1 - f, 0.82) + 0.05), nb = f > 0.68 ? 5 : 7, a0 = hash(i + j, sd) * 6.28; for (let b = 0; b < nb; b++) { const a = a0 + b / nb * 6.283 + (hash(b, i * 3 + j) - 0.5) * 0.5, c = Math.cos(a), s = Math.sin(a); if (s > 0.5) continue; const q = r * (0.72 + 0.5 * hash(j * 3 + b, i + sd)), dr = h * 0.052 * (1.1 - f * 0.5), cx = px + lean * f, ww = q * 0.36, e = 0.86 + 0.5 * Math.max(0, c * 0.5 - s * 0.4) + 0.2 * f, u = [e * 0.4, e * 0.4, e * 0.42], v = [e, e, e];
        G.quad4(mat, [cx, yy + h * 0.045, pz], [cx + c * q * 0.6 - s * ww, yy - dr * 0.35, pz + s * q * 0.6 + c * ww], [cx + c * q, yy - dr, pz + s * q], [cx + c * q * 0.6 + s * ww, yy - dr * 0.35, pz + s * q * 0.6 - c * ww], [c * 0.4, 0.75, s * 0.4 - 0.3], { tint: T, vary: 0, k, L, keep: true, mul: [u, v, [e * 1.25, e * 1.25, e * 1.2], v] }); } }
      G.tube(mat, [px + lean * 0.9, y + h * 0.9, pz], [px + lean, y + h, pz], h * 0.008, 0, 3, { tint: T, vary: 0, k, L }); }
    G.lift = l0;
  },
  /** A rick of hay seen from near: hay below, a thatched cap with ragged eaves held by ropes with stones, the pole. { h, seed, tint } (the baked `hayrick` is for far away: its picture is 100 px wide) */
  rick(G, x, y, z, o = {}) {
    const h = o.h ?? 130, R = h * 0.44, sd = o.seed ?? 3, T = o.tint ?? [0.62, 0.6, 0.56], hay = T.map((v, i) => v * [0.8, 0.8, 0.84][i]), ye = y + h * 0.44, S = { vary: 0.34 }, back = (a) => Math.sin(a) > 0.55, sk = 1 - 0.1 * hash(sd, 1);
    G.lathe('straw', x, z, [[R * 0.9, y], [R, y + h * 0.13], [R * 1.03, y + h * 0.28], [R * 0.98, y + h * 0.42]], 14, { ...S, tint: hay, shade: (px, py) => 0.62 + 0.5 * Math.min(1, (py - y) / (h * 0.3)) - 0.55 * Math.max(0, (py - y - h * 0.3) / (h * 0.14)) });
    G.lathe('straw', x, z, [[R * 1.12, ye - h * 0.02], [R * 1.0, y + h * 0.54], [R * 0.74, y + h * 0.7], [R * 0.4, y + h * 0.86], [R * 0.13, y + h * 0.965], [0, y + h * 0.99]], 14, { ...S, tint: T, shade: (px, py) => 0.82 + 0.34 * Math.min(1, Math.max(0, (py - ye) / (h * 0.5))) });
    for (const [n, r0, r1, yy, l, k] of [[34, 1.12, 1.17, ye, 0.12, 0.92], [26, 0.86, 0.95, y + h * 0.64, 0.08, 1.12], [16, 0.5, 0.58, y + h * 0.82, 0.07, 1.22]]) for (let i = 0; i < n; i++) {   // the cut ends of three layers of straw, no two alike
      const a = (i + 0.4 * hash(i, sd)) / n * 6.283, b = a + 6.283 / n * 1.25, m = (a + b) / 2, L = h * l * (0.45 + 0.9 * hash(sd + i, yy)), e = k * (0.78 + 0.5 * hash(i * 3, sd)); if (back(m)) continue;
      G.tri('straw', [x + Math.cos(b) * R * r0, yy, z + Math.sin(b) * R * r0], [x + Math.cos(a) * R * r0, yy, z + Math.sin(a) * R * r0], [x + Math.cos(m) * R * r1, yy - L, z + Math.sin(m) * R * r1], [Math.cos(m), 0.3, Math.sin(m)], { tint: T, k: e, vary: 0.1, keep: true, uv: undefined });
    }
    for (let i = 0; i < 4; i++) { const a = -2.75 + i * 0.86 + hash(i, sd) * 0.2, c = Math.cos(a), e = Math.sin(a), P = [[0.03, 1.0], [0.42, 0.875], [0.78, 0.71], [1.05, 0.55], [1.16, 0.45]].map(([q, f]) => [x + c * R * q, y + h * f, z + e * R * q]), end = [x + c * R * 1.18, y + h * (0.3 - 0.05 * hash(sd, i)), z + e * R * 1.18];
      for (let j = 0; j < 4; j++) G.tube('cloth', P[j], P[j + 1], 1, 1, 4, { tint: [0.56, 0.47, 0.34], vary: 0 }); G.tube('cloth', P[4], end, 0.9, 0.8, 4, { tint: [0.52, 0.44, 0.32], vary: 0 }); fieldrock(G, end[0], end[1] - h * 0.085, end[2], h * 0.05, h * 0.09, sd + i * 5, 0.2); }
    G.tube('timber', [x, y + h * 0.92, z], [x + h * 0.012, y + h * (1.08 + 0.05 * sk), z], h * 0.017, h * 0.011, 6, { vary: 0, k: 1.1 }); fx(G).shadows.push({ x, y, z, rx: R * 1.35, rz: R * 0.95, a: 0.55 });
    for (let i = 0; i < 9; i++) { const a = -3.3 + i * 0.42, r = R * (1.05 + 0.3 * hash(i, sd + 4)); tuft(G, x + Math.cos(a) * r, y, z + Math.sin(a) * r * 0.9, 9 + 6 * hash(sd, i), 4, sd + i * 7); }
  },
  /** A wild hedgerow from (x, z) to (x1, z1), clump by clump, with gaps: { h, n, tint (leaf colours [[r, g, b], ...]), k, seed } */
  hedgerow(G, x, y, z, o = {}) {
    const l0 = G.lift; G.lift = false; const len = Math.hypot(o.x1 - x, o.z1 - z), n = o.n ?? Math.round(len / 90), sd = o.seed ?? 3, H = o.h ?? 56;
    for (let i = 0; i < n; i++) { const t = (i + 0.5 + 0.5 * (hash(i, sd) - 0.5)) / n, v = hash(sd, i * 1.9), h = H * (0.6 + 0.75 * v), r = h * (0.8 + 0.5 * hash(i, sd + 2)); if (v < 0.12) continue; if (o.bare) { const cx = lerp(x, o.x1, t), cz = lerp(z, o.z1, t) + (hash(i, 4) - 0.5) * (o.wob ?? 40), L = G.litAt(cx, y + h, cz), T = viaSoil([0.16, 0.125, 0.12]), nt = o.twigs ?? 9; for (let j = 0; j < nt; j++) { const f = (j + 0.5) / nt * 2 - 1, s = f + (hash(i, j + sd) - 0.5) * 0.3, H1 = h * (1.25 - 0.55 * f * f) * (0.75 + 0.5 * hash(j, i)), a = [cx + s * r * 0.3, y, cz + (hash(j, i + 2) - 0.5) * r * 0.5], b = [cx + s * r * 0.7, y + H1 * 0.55, a[2]], c = [cx + s * r * 1.15 + (hash(i + 5, j) - 0.5) * r * 0.3, y + H1, a[2] - 6], q = { tint: T, vary: 0.2, L }; G.tube('soil', a, b, h * 0.045, h * 0.03, 3, { ...q, k: 0.7 }); G.tube('soil', b, c, h * 0.03, h * 0.006, 3, q); G.tube('soil', b, [b[0] + (s > 0 ? -1 : 1) * r * 0.35, b[1] + H1 * 0.34, b[2] - 4], h * 0.02, h * 0.005, 3, q); } leafMass(G, cx, y + h * 0.36, cz, r * 0.8, h * 0.34, r * 0.5, o.leaves ?? 14, { C: o.tint, size: h * 0.2, seed: sd + i * 3, k: o.k ?? 1, core: 0.7, low: 0.45, mat: 'soil' }); continue; } leafMass(G, lerp(x, o.x1, t), y + h * 0.5, lerp(z, o.z1, t) + (hash(i, 4) - 0.5) * (o.wob ?? 40), r, h * 0.62, r * 0.7, o.leaves ?? 18, { C: o.tint, size: h * 0.3, seed: sd + i * 3, k: o.k ?? 1, core: 0.8, low: 0.55, mat: 'soil' }); }
    G.lift = l0;
  },
  /** Old steps set into the bank, seen from the front, going up along +z: worn slabs with light treads over dark risers, none quite level, earth and grass at both sides. { w, d, h, steps, old } */
  banksteps(G, x, y, z, o = {}) {
    const n = o.steps ?? 4, w = o.w ?? 96, sh = o.h / n, sd = 4, dz = o.d / n, old = o.old ?? WEAR.age === 'now';
    for (let i = 0; i < n; i++) { const z0 = z + dz * i - 5 - 3 * hash(i, sd), z1 = z + dz * (i + 1) + 2, yt = y + sh * (i + 1), a = x - w / 2 - 8 + 15 * hash(i, 2), b = x + w / 2 + 8 - 15 * hash(i, 5), m = i % 2 ? 2 : 3, cu = [a]; for (let q = 1; q < m; q++) cu.push(lerp(a, b, (q + (hash(i, q + 6) - 0.5) * 0.4) / m)); cu.push(b);
      for (let q = 0; q < m; q++) { const p = cu[q] + 0.8, r = cu[q + 1] - 0.8, u = 0.7 + 1.1 * hash(i, q), j = (hash(q, i) - 0.5) * 5, l = [0.74, 0.68, 0.6], t = 0.98 + 0.3 * hash(q, i + 3), hi = [t * 1.3, t * 1.2, t * 1.04], mo = old && hash(i, q + 9) > 0.5 ? [t * 0.72, t * 0.9, t * 0.5] : hi;
        G.quad4('trimstone', [p + 2, yt + u - 1, z0 + j * 0.4], [r - 2, yt + u - 1, z0 - j * 0.4], [r, yt + u, z1], [p, yt + u, z1], UP, { ua: SX, va: SZ, vary: 0.16, mul: [hi, hi, l, mo] }); G.quad4('fieldstone', [p + 2, yt - sh - 1, z0 + 5], [r - 2, yt - sh - 1, z0 + 5], [r - 2, yt + u - 1, z0 - j * 0.4], [p + 2, yt + u - 1, z0 + j * 0.4], FWD, { ua: SX, va: SY, vary: 0.2, mul: [[0.4, 0.37, 0.35], [0.4, 0.37, 0.35], [0.86, 0.8, 0.74], [0.86, 0.8, 0.74]] }); }   // 12-23: the risers catch some light (black gaps under light treads read as a wooden pallet)
      for (const s of [-1, 1]) { fieldrock(G, x + s * (w / 2 + 11 + 5 * hash(i, s)), yt - sh * 0.8, z0 + 6, 9 + 4 * hash(s + 2, i), sh * 0.9 + 3, i * 3 + s, old ? 0.6 : 0.2); tuft(G, x + s * (w / 2 + 6), yt - 2, z0 + 2, old ? 14 : 9, 5, i * 7 + s); } }
  },
  /** Tonight's far land under the red moon: a jagged ridge from (x, z) to (x1, z) whose crest burns dull red towards the moon (at x = mx): its foot melts into the haze. { h, seg, seed, mx, foot (the colour of the haze) } */
  moonridge(G, x, y, z, o = {}) {
    const l0 = G.lift, S = viaSoil; G.lift = false; const n = Math.round((o.x1 - x) / (o.seg ?? 380)), sd = o.seed ?? 3, h = o.h ?? 400, X = (i) => x + (o.x1 - x) * i / n, H = (i) => h * (0.62 + 0.5 * vnoise(i * 0.27 + sd, 2.2) + 0.2 * vnoise(i * 1.4, sd)), W = (u) => Math.exp(-(((u - o.mx) / 3600) ** 2)), q = { vary: 0, keep: true, emis: 1, tile: 40, tint: [1, 1, 1], fog: 0.12 }, lo = S(o.foot ?? [0.13, 0.125, 0.16]), md = S([0.072, 0.055, 0.075]), hi = (u, k) => S([0.075 + 0.26 * W(u) * k, 0.052 + 0.03 * W(u) * k, 0.07 + 0.02 * W(u) * k]);
    for (let i = 0; i < n; i++) { const a = X(i), b = X(i + 1), p = y + H(i), r = y + H(i + 1), k = 0.5 + 0.7 * hash(i, sd), f = 26 + 60 * hash(sd, i), v = 26 + 60 * hash(sd, i + 1); const c0 = y + (p - f - y) * 0.45, c1 = y + (r - v - y) * 0.45; G.quad4('soil', [a, y, z], [b, y, z], [b, c1, z], [a, c0, z], FWD, { ...q, mul: [lo, lo, md, md] }); G.quad4('soil', [a, c0, z], [b, c1, z], [b, r - v, z], [a, p - f, z], FWD, { ...q, mul: [md, md, hi(b, 0.3), hi(a, 0.3)] }); G.quad4('soil', [a, p - f, z], [b, r - v, z], [b, r, z], [a, p, z], FWD, { ...q, mul: [hi(a, 0.3), hi(b, 0.3), hi(b, k), hi(a, k)] }); }
    G.lift = l0;
  },
  /** Broken tiles in the grass at a wall's foot: { w, d, n } */
  tilebits(G, x, y, z, o = {}) { for (let i = 0; i < (o.n ?? 12); i++) { const px = x + (hash(i, 3) - 0.5) * o.w, pz = z + (hash(i * 1.7, 5) - 0.5) * (o.d ?? 30), a = hash(i, 7) * 6.28, c = Math.cos(a), s = Math.sin(a), l = 6 + 9 * hash(i, 9), w = 5.5, t = 2 + 3 * hash(i, 11), P = (u, v, h) => [px + u * c - v * s, y + h, pz + (u * s + v * c) * 0.9]; for (const e of [-1, 1]) G.quad4('claytile', P(-l, e * w, 0.8), P(l * (0.4 + 0.6 * hash(i, e + 2)), e * w, 1), P(l, 0, t + 1), P(-l, 0, t), [0, 0.9, -0.3], { uv: [[0.02, 0.15], [0.02, 0.02], [0.045, 0.02], [0.045, 0.15]], k: (e < 0 ? 0.62 : 0.5), vary: 0.3, keep: true }); } },
  /** Limewash fallen off a wall that faces the camera (see limefall): x = its middle, y = its foot, z = its face. { w, h, n, r, k, seed } */
  limeworn(G, x, y, z, o = {}) { const l0 = G.lift; G.lift = !!o.lift; limefall(G, x - o.w / 2, x + o.w / 2, y, y + o.h, z, o); G.lift = l0; },
  /** The house behind the wall, seen from the hill: the hall's long roof, the chapel with its rose window and its bell turret (whitewash, clay tile). { old, lit }. x, z = the middle of the chapel's front */
  farconvent(G, x, y, z, o = {}) {
    const old = o.old ?? WEAR.age === 'now', lit = o.lit ?? !old, k = o.k ?? 1, TL = { ua: SX, vary: 0.24, k, fog: o.fog }, wall = (a, b, h, zz, dd) => { G.box('lime', a, y, zz, b, y + h, zz + dd, { faces: 'FLR', cell: 120, vary: 0.12, k: 0.86 * k }); }, OT = old ? { tint: [0.46, 0.45, 0.46], vary: 0.44 } : { vary: 0.2 }, roof = (a, b, y0, rh, zz, dd, holes) => { const R = (u) => y0 + rh - (old ? 20 * Math.sin((u - a) / (b - a) * 3.14) ** 2 * (0.6 + 0.5 * vnoise(u / 90, 2)) + 7 * vnoise(u / 44 + a, 5) : 0); tileSlope(G, a, b, [y0 - 8, zz - 16], (u) => [R(u), zz + dd / 2], { old, seed: Math.round(a) % 17, holes, miss: 0.03, slip: 0.22, k: k * 1.04, fog: o.fog }); const n = Math.max(3, Math.round((b - a) / 48)); for (let i = 0; i < n; i++) if (!(old && hash(i, a) > 0.78)) { const u = a + (b - a) * i / n, v = a + (b - a) * (i + 1) / n; G.tube('claytile', [u, R(u) + 1, zz + dd / 2], [v, R(v) + 1, zz + dd / 2], 7, 6.4, 5, { ...OT, k: k * (old ? 0.8 + 0.5 * hash(i, 4) : 1.05) }); } };
    const win = (cx, y0, w, h, zz, on, dim = 0) => { const p = [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.7], [w * 0.27, h * 0.92], [0, h], [-w * 0.27, h * 0.92], [-w / 2, h * 0.7]].map(([a, b]) => [cx + a, y0 + b, zz - 2]); if (on || dim) { const c = [cx + w * 0.06, y0 + h * 0.24, zz - 2], L = (q) => { const t = (q[1] - y0) / h; return [1.05 - 0.5 * t, 0.98 - 0.56 * t, 0.9 - 0.56 * t]; }, e = { emis: on ? 1 : dim, tint: on ? [0.92, 0.5, 0.2] : [0.86, 0.43, 0.17], vary: 0, keep: true, fog: on ? 0.6 : 0.5 }; for (let i = 0; i < 7; i++) { const q = p[i], r = p[(i + 1) % 7]; G.tri('white', c, q, r, FWD, { ...e, mul: [[1.12, 1.45, 1.9], L(q), L(r)] }); } }   // a lamp stands on the sill inside: bright there, dying up into the arch
      else G.poly('white', p, FWD, { tint: [0.06, 0.06, 0.09], vary: 0, keep: true }); G.box('trimstone', cx - w / 2 - 3, y0 - 5, zz - 5, cx + w / 2 + 3, y0, zz, { faces: 'FT', k: 0.9 });
      const BAR = { faces: 'F', vary: 0, tint: [0.3, 0.26, 0.24], k: 0.7 }; G.box('timber', cx - 1.2, y0, zz - 4, cx + 1.2, y0 + h * 0.97, zz - 3, BAR); for (const q of [0.33, 0.66]) G.box('timber', cx - w / 2, y0 + h * q - 0.9, zz - 4, cx + w / 2, y0 + h * q + 0.9, zz - 3, BAR);   // its casement: a post and two rails before the light
      for (const s of [-1, 1]) { G.box('trimstone', cx + (s < 0 ? -w / 2 - 4 : w / 2), y0, zz - 5, cx + (s < 0 ? -w / 2 : w / 2 + 4), y0 + h * 0.7, zz, { faces: s < 0 ? 'FR' : 'FL', vary: 0.12, k: 0.9 * k }); const J = [[w / 2, 0.7], [w * 0.27, 0.92], [0, 1]]; for (let i = 0; i < 2; i++) { const [a0, b0] = J[i], [a1, b1] = J[i + 1]; G.quad4('trimstone', [cx + s * a0, y0 + h * b0, zz - 5], [cx + s * a1, y0 + h * b1, zz - 5], [cx + s * (a1 + (i ? 0 : 3)), y0 + h * b1 + 5, zz - 5], [cx + s * (a0 + 4), y0 + h * b0 + (i ? 4 : 0), zz - 5], FWD, { vary: 0.12, k: 0.9 * k }); } } };   // and the stone round it
    wall(x - 560, x - 110, 190, z + 60, 170); roof(x - 580, x - 100, y + 190, 110, z + 60, 170, [[x - 402, 0.52, 58, 0.5], [x - 212, 0.86, 46, 0.4], [x - 552, 0.1, 40, 0.3]]); if (old) limefall(G, x - 558, x - 112, y + 4, y + 180, z + 60, { n: 6, r: 34, k: 0.86 * k, seed: 11 }); const gl = o.glim ?? []; for (let i = 0; i < 5; i++) win(x - 510 + i * 86, y + 84, 26, 62, z + 60, lit && i !== 1, gl.includes(i) ? 1 - 0.3 * hash(i, 5) : 0);
    wall(x + 120, x + 420, 170, z + 90, 160); roof(x + 112, x + 440, y + 170, 96, z + 90, 160, [[x + 330, 0.6, 62, 0.55]]); if (old) limefall(G, x + 122, x + 418, y + 40, y + 160, z + 90, { n: 4, r: 32, k: 0.86 * k, seed: 5 }); for (let i = 0; i < 3; i++) win(x + 180 + i * 90, y + 76, 24, 58, z + 90, lit && i === 1, gl.includes(5 + i) ? 0.8 : 0);
    if (o.door != null) { const dx = o.door, dz = z + 60, dh = 76, dw = 30; G.box('trimstone', dx - dw - 9, y, dz - 8, dx - dw, y + dh + 4, dz, { faces: 'FLR', vary: 0.14, k }); G.box('trimstone', dx + dw, y, dz - 8, dx + dw + 9, y + dh + 4, dz, { faces: 'FLR', vary: 0.14, k }); G.box('trimstone', dx - dw - 13, y + dh, dz - 11, dx + dw + 13, y + dh + 11, dz, { faces: 'FLRT', vary: 0.1, k }); G.box('stone', dx - 52, y, dz - 26, dx + 52, y + 7, dz, { faces: 'FLRT', vary: 0.1, k });
      if (lit) { const e = { emis: 1, tint: [0.9, 0.5, 0.22], vary: 0, keep: true, fog: 0.6 }, fl = y + 22, c = [dx + dw * 0.52, y + dh * 0.62, dz - 2], q = [[dx - 1, fl], [dx + dw, fl], [dx + dw, y + dh], [dx - 1, y + dh]], m = [[0.62, 0.52, 0.46], [0.5, 0.4, 0.36], [0.42, 0.32, 0.28], [0.56, 0.44, 0.38]];   // the hall behind the open leaf: a lamp in the middle of it, the corners brown, its boards running in
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; G.tri('white', c, [...q[i], dz - 2], [...q[j], dz - 2], FWD, { ...e, mul: [[1.1, 1.36, 1.7], m[i], m[j]] }); } G.quad4('white', [dx - 1, y + 7, dz - 2], [dx + dw, y + 7, dz - 2], [dx + dw, fl, dz - 2], [dx - 1, fl, dz - 2], FWD, { ...e, tint: [0.42, 0.2, 0.085] }); } for (const s of lit ? [-1] : [-1, 1]) G.box('timber', s < 0 ? dx - dw : dx + 2, y + 7, dz - 5, s < 0 ? dx - 1 : dx + dw - (old ? 5 : 0), y + dh - (s > 0 && old ? 9 : 0), dz - 2, { faces: 'FR', cell: 9, vary: 0.24, tint: old ? GREY : OAK, k: k * 0.9 });
      for (const s of lit ? [-1] : [-1, 1]) for (const v of [0.2, 0.74]) { const a0 = s < 0 ? dx - dw + 1 : dx + 3, a1 = s < 0 ? dx - 3 : dx + dw - 7; G.box('metal', a0, y + dh * v, dz - 6, a1, y + dh * v + 4, dz - 5, { faces: 'FT', vary: 0.1, tint: old ? RUST : IRON }); } }   // its iron bands
    const hw = 104, ch = 268, rh = 150, zz = z; G.box('lime', x - hw, y, zz, x + hw, y + ch, zz + 240, { faces: 'FLR', cell: 110, vary: 0.12, k: 0.96 * k }); G.poly('lime', [[x - hw, y + ch, zz], [x + hw, y + ch, zz], [x, y + ch + rh, zz]], FWD, { vary: 0.1, k: 0.96 * k, ...(old ? { mul: [[0.5, 0.5, 0.49], [0.56, 0.54, 0.52], [0.34, 0.33, 0.35]] } : {}) });
    for (const s of [-1, 1]) { G.quad4('claytile', [x + s * (hw + 16), y + ch - 22, zz - 12], [x + s * (hw + 16), y + ch - 22, zz + 250], [x, y + ch + rh + 4, zz + 250], [x, y + ch + rh + 4, zz - 12], [s * 0.8, 0.6, 0], { ua: SZ, va: [-s * 0.6, 0.8, 0], ...OT, k }); G.quad4('trimstone', [x + s * (hw + 17), y + ch - 24, zz - 13], [x, y + ch + rh + 6, zz - 13], [x, y + ch + rh - 12, zz - 13], [x + s * (hw + 5), y + ch - 30, zz - 13], FWD, { vary: 0.1, k: 0.9 }); G.box('trimstone', x + s * hw - 13, y, zz - 12, x + s * hw + 13, y + ch - 60, zz + 4, { faces: 'FLRT', vary: 0.14, k: 0.86, cell: 70 }); }
    if (old) limefall(G, x - hw + 13, x + hw - 13, y + 70, y + ch, zz, { n: 4, r: 32, k: 0.92 * k, seed: 8 }); const rc = [x, y + ch - 24, zz - 3], Q = (t, r, q = 0) => [rc[0] + Math.sin(t) * r, rc[1] + Math.cos(t) * r, rc[2] - q]; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283; G.tri('white', Q(a, 46), Q(b, 46), rc, FWD, lit ? { emis: 1, mul: i % 2 ? [[0.5, 0.1, 0.1], [0.5, 0.1, 0.1], [1, 0.52, 0.24]] : [[0.72, 0.34, 0.12], [0.72, 0.34, 0.12], [1, 0.6, 0.28]], vary: 0, keep: true, fog: 0.6 } : o.ember ? { emis: 1, mul: i % 2 ? [[0.16, 0.02, 0.03], [0.16, 0.02, 0.03], [0.62, 0.1, 0.06]] : [[0.27, 0.035, 0.035], [0.27, 0.035, 0.035], [0.62, 0.1, 0.06]], vary: 0, keep: true, fog: 0.5 } : { tint: i % 3 ? [0.07, 0.06, 0.1] : [0.2, 0.07, 0.1], vary: 0, keep: true }); G.quad4('trimstone', Q(a, 46, 2), Q(b, 46, 2), Q(b, 58, 2), Q(a, 58, 2), FWD, { vary: 0.1, keep: true }); G.tube('trimstone', Q(a, 10, 3), Q(a, 47, 3), 2.6, 2.6, 4, { vary: 0 }); }
    const tx = x, ty = y + ch + rh - 6, tz = zz + 60; for (const s of [-1, 1]) G.box('lime', tx + s * 24 - 7, ty - 20, tz - 24, tx + s * 24 + 7, ty + 66, tz + 24, { faces: 'FLR', vary: 0.1, k: old ? k * 0.56 : k }); G.box('lime', tx - 32, ty - 40, tz - 26, tx + 32, ty - 4, tz + 26, { faces: 'FLR', vary: 0.1, k: old ? k * 0.5 : k }); G.lathe('claytile', tx, tz, [[52, ty + 62], [30, ty + 92], [0, ty + 148]], 4, { a0: 0.785, ...OT, k, flat: true });
    if (!old) { const cx = x + 352, cy = y + 214, cz = z + 150; G.box('lime', cx - 13, cy, cz - 13, cx + 13, cy + 74, cz + 13, { faces: 'FLR', vary: 0.14, k: 0.8 * k }); G.box('trimstone', cx - 16, cy + 74, cz - 16, cx + 16, cy + 80, cz + 16, { faces: 'FLRT', k: 0.8 * k }); }   // the kitchen's chimney: its smoke is an anchor of the area
    if (!old) G.lathe('metal', tx, tz, [[17, ty + 12], [12, ty + 26], [9, ty + 40], [0, ty + 46]], 9, { tint: [1.0, 0.76, 0.4] }); G.tube('metal', [tx, ty + 146, tz], [tx, ty + 182, tz], 2.4, 1.6, 4, { tint: IRON }); G.tube('metal', [tx - 11, ty + 168, tz], [tx + 11, ty + 168, tz], 2, 2, 4, { tint: IRON });
  },
});
