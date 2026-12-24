// env kit - props added by the WORLD-2 lane (docs/v2/ENV_KIT.md 18). Same shape as props2.js: PROPS[name](G, x, y, z, o).
// Code-built: the whip ring, the road-bell post, foot bridges, tower faces and timber, bone heaps - shapes that must be exact or change with story flags.
// The crypt furniture (sarcophagus, coffin stack, bone pile, skull wall, candelabrum, chandelier, altar, mourner, crypt door, wooden stairs) has a
// plain code-built stand-in here; when the baked pack holds a generated model of the same name, build.js uses that instead.
import { Frame, hash } from './geo.js';
import { TRIM } from './mats.js';
import { PROPS } from './props.js';
import { bakedDef, bakedProp } from './baked.js';
import { BAKED_ARGS, BAKED_EXTRA } from './props2.js';
import { cut } from './props6.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const shadow = (G, x, y, z, rx, rz = rx * 0.62, a = 0.5) => fx(G).shadows.push({ x, y, z, rx, rz, a });
const IRON = [0.46, 0.46, 0.52], RUST = [0.78, 0.44, 0.3], BRONZE = [1.55, 1.08, 0.5], VERDI = [0.62, 0.86, 0.72], WAX = [0.95, 0.9, 0.74], BONE = [1.06, 1.0, 0.86];
export const RING_GLOW = [0.62, 0.86, 1.0];   // the colour of every whip ring (pale bell-silver blue): readable at night in both eras
/** a ring of tube segments in the plane facing the camera (normal -z), centre (x, y, z) */
function torus(G, mat, x, y, z, R, r, seg, o) {
  for (let i = 0; i < seg; i++) { const a = i * 2 * Math.PI / seg, b = (i + 1) * 2 * Math.PI / seg; G.tube(mat, [x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], r, r, 4, { keep: true, ...o }); }
}
const candle = (G, cx, y, cz, ch, r = 2.6, lit = true) => {
  G.lathe('white', cx, cz, [[r, y], [r * 0.86, y + ch]], 5, { tint: WAX, vary: 0, cap: true });
  if (lit) G.tri('white', [cx - 2.2, y + ch, cz - 1], [cx + 2.2, y + ch, cz - 1], [cx, y + ch + 9, cz - 1], [0, 0, -1], { emis: 1.6, tint: [1, 0.8, 0.4], fog: 0.4, keep: true });
};

// ───────────── MEND2: coffins and bones of the ossuary ─────────────
const CWOOD = [[0.66, 0.76, 0.96], [0.5, 0.56, 0.7], [0.74, 0.74, 0.8], [0.8, 0.92, 1.16], [0.46, 0.46, 0.54]], BONES = [[0.7, 0.62, 0.48], [0.56, 0.5, 0.4], [0.8, 0.73, 0.58]];
const TBR = TRIM.timber, tuv = (a, l) => [TBR[0] + Math.max(0, Math.min(1, a)) * (TBR[2] - TBR[0]), TBR[3] - Math.max(0, Math.min(1, l)) * (TBR[3] - TBR[1])];   // boards: a = across (4 boards), l = along the grain
/** One coffin: O = the middle of its bottom, U = towards the foot, V = across, N = up (unit vectors: it may lie, lean or stand). o.s scale, o.deco 0 cross | 1 iron bands | 2 plain, o.open: the lid is pushed aside */
function coffin6(G, O, U, V, N, o = {}) {
  const s = o.s ?? 1, L = 59 * s, sh = -21 * s, HW = 12.5 * s, W = 19 * s, FW = 10 * s, H = 21 * s, T = o.tint ?? CWOOD[0], sd = (o.seed ?? 0) * 0.137, keep = true;
  const mk = (O1, U1, V1) => (u, v, w) => [O1[0] + U1[0] * u + V1[0] * v + N[0] * w, O1[1] + U1[1] * u + V1[1] * v + N[1] * w, O1[2] + U1[2] * u + V1[2] * v + N[2] * w];
  const hex = (e) => [[-L - e, -HW - e], [-L - e, HW + e], [sh, W + e * 1.1], [L + e, FW + e], [L + e, -FW - e], [sh, -W - e * 1.1]];
  const nv = (U1, V1, a, b, c) => { const n = [U1[0] * a + V1[0] * b + N[0] * c, U1[1] * a + V1[1] * b + N[1] * c, U1[2] * a + V1[2] * b + N[2] * c], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
  const seen = (n) => n[2] < 0.62 && n[1] > -0.75;
  /** the sloping or upright faces between two outlines (ring a at height w0, ring b at w1), boards along the edge */
  const band = (P, U1, V1, A, w0, B, w1, k, b0, b1, up = 0) => { for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6, a = A[i], b = A[j], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv), n = nv(U1, V1, -dv / l, du / l, up); if (!seen(n)) continue;
    const t0 = hash(i, sd) * Math.max(0, 1 - l / (128 * s)), t1 = t0 + l / (128 * s);
    G.quad4('timber', P(a[0], a[1], w0), P(b[0], b[1], w0), P(B[j][0], B[j][1], w1), P(B[i][0], B[i][1], w1), n, { keep, vary: 0.22, k, tint: T, uv: [tuv(b0, t0), tuv(b0, t1), tuv(b1, t1), tuv(b1, t0)] });
  } };
  const P = mk(O, U, V), low = hex(-2.2 * s), mid = hex(0);
  band(P, U, V, low, 0, mid, H, 0.86, 0.02, 0.48);
  if (o.deco === 1) for (const u of [-0.62, 0.45]) for (const sd1 of [-1, 1]) {   // iron bands: up the sides
    const n = nv(U, V, 0, sd1, 0); if (!seen(n)) continue; const w = (u < sh / L ? HW + (W - HW) * (u * L + L) / (sh + L) : W + (FW - W) * (u * L - sh) / (L - sh)) + 0.9 * s, a = u * L - 2.6 * s, b = u * L + 2.6 * s;
    G.quad4('metal', P(a, sd1 * (w - 2.2 * s), 0), P(b, sd1 * (w - 2.2 * s), 0), P(b, sd1 * w, H), P(a, sd1 * w, H), n, { keep, vary: 0, tint: IRON });
  }
  // the lid
  let O2 = O, U2 = U, V2 = V;
  if (o.open) {
    const a = (0.34 + 0.2 * hash(sd, 2)) * (hash(sd, 5) > 0.5 ? 1 : -1), c = Math.cos(a), e = Math.sin(a); U2 = [U[0] * c + V[0] * e, U[1] * c + V[1] * e, U[2] * c + V[2] * e]; V2 = [V[0] * c - U[0] * e, V[1] * c - U[1] * e, V[2] * c - U[2] * e]; O2 = P(L * 0.3, 0, 0);
    // inside: the rim, dark boards, a shroud over what is left, a skull at the head
    const inn = hex(-2.6 * s), flo = hex(-4 * s);
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, a0 = mid[i], b0 = mid[j], n0 = nv(U, V, a0[1] - b0[1], b0[0] - a0[0], 0);
      G.quad4('timber', P(a0[0], a0[1], H), P(b0[0], b0[1], H), P(inn[j][0], inn[j][1], H), P(inn[i][0], inn[i][1], H), N, { keep, tint: T, k: 1.15, vary: 0.1, uv: [tuv(0.02, 0.1), tuv(0.02, 0.6), tuv(0.08, 0.6), tuv(0.08, 0.1)] });
      const ni = [-n0[0], -n0[1], -n0[2]]; if (seen(ni)) G.quad4('timber', P(inn[j][0], inn[j][1], H), P(inn[i][0], inn[i][1], H), P(flo[i][0], flo[i][1], 5 * s), P(flo[j][0], flo[j][1], 5 * s), ni, { keep, tint: T, k: 0.34, vary: 0, uv: [tuv(0.4, 0.6), tuv(0.4, 0.1), tuv(0.1, 0.1), tuv(0.1, 0.6)] }); }
    G.poly('white', flo.map((q) => P(q[0], q[1], 5 * s)), N, { keep, tint: [0.1, 0.085, 0.08], vary: 0 });
    const SH = [[-37, 4.5, 8.5], [-29, 11.5, 12], [-20, 13, 15], [-6, 11.5, 13], [10, 9, 12], [26, 7, 10]], F = [[-1, 0], [-0.72, 0.62], [-0.1, 1], [0.62, 0.7], [1, 0]];
    for (let i = 0; i + 1 < SH.length; i++) for (let k = 0; k < 4; k++) { const g = (q, m) => { const f = F[m], w = 1 + 0.16 * Math.sin(q * 2.7 + m * 1.9 + sd); return P(SH[q][0] * s, f[0] * SH[q][1] * s * w, (5 + f[1] * SH[q][2] * w * 0.86) * s); }, n = nv(U, V, 0, (F[k][0] + F[k + 1][0]) / 2, (F[k][1] + F[k + 1][1]) / 2 + 0.2); if (seen(n)) G.quad4('cloth', g(i, k), g(i + 1, k), g(i + 1, k + 1), g(i, k + 1), n, { keep, tint: [0.62, 0.58, 0.5], k: 0.6 + 0.14 * ((i + k) % 3), vary: 0.2 }); }
    const Q = P(-45 * s, 0, 13 * s); skull(G, Q, 8.2 * s, Math.atan2(-U[0], U[2]) * 0.25, -0.95, 0.25 * (hash(sd, 8) - 0.5), BONES[0]);
  }
  const Q = mk(O2, U2, V2), r1 = hex(1.8 * s), r3 = hex(-5.4 * s), t0 = H + (o.open ? 0.5 : 0) * s, t1 = t0 + 3.4 * s, t2 = t1 + 4.4 * s;
  band(Q, U2, V2, r1, t0, r1, t1, 1.12, 0.5, 0.56); band(Q, U2, V2, r1, t1, r3, t2, 1, 0.52, 0.7, 1.1);
  if (seen(N)) {
    const g = (q) => Q(q[0], q[1], t2), uq = (q) => tuv(0.5 + q[1] / (56 * s), 0.5 + q[0] / (128 * s));
    for (const f of [[0, 1, 2, 5], [5, 2, 3, 4]]) G.quad4('timber', ...f.map((i) => g(r3[i])), N, { keep, tint: T, k: 1.16, vary: 0.3, uv: f.map((i) => uq(r3[i])) });
    /** a thin batten on the lid */
    const slab = (mat, u0, u1, v0, v1, w, q) => { const w0 = t2 - 0.4 * s, w1 = t2 + w; G.quad4(mat, Q(u0, v0, w1), Q(u1, v0, w1), Q(u1, v1, w1), Q(u0, v1, w1), N, { keep, vary: 0.1, ...q });
      for (const [a, b, n] of [[[u0, v0], [u1, v0], [0, -1]], [[u1, v1], [u0, v1], [0, 1]], [[u0, v1], [u0, v0], [-1, 0]], [[u1, v0], [u1, v1], [1, 0]]]) { const nn = nv(U2, V2, n[0], n[1], 0); if (seen(nn)) G.quad4(mat, Q(a[0], a[1], w0), Q(b[0], b[1], w0), Q(b[0], b[1], w1), Q(a[0], a[1], w1), nn, { keep, vary: 0, ...q, k: 0.6 }); } };
    if (o.deco === 1) for (const u of [-0.62, 0.45]) slab('metal', u * L - 2.6 * s, u * L + 2.6 * s, -(u < 0 ? 11 : 8) * s, (u < 0 ? 11 : 8) * s, 1.1 * s, { tint: IRON });
    else if (o.deco !== 2) { const C = { tint: [T[0] * 1.6, T[1] * 1.62, T[2] * 1.7] }; slab('timber', -45 * s, 30 * s, -2.5 * s, 2.5 * s, 2 * s, C); slab('timber', -26 * s, -20.5 * s, -11.5 * s, 11.5 * s, 2.2 * s, C); }
  }
}
/** A thigh bone from a to b: a thin shaft with two knuckles */
function longbone(G, a, b, r, tint) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, e = d.map((v) => v / l), at = (t) => [a[0] + e[0] * t, a[1] + e[1] * t, a[2] + e[2] * t], q = { tint, vary: 0.15 }, sl = Math.hypot(e[0], e[2]) || 1, sx = -e[2] / sl * r * 0.95, sz = e[0] / sl * r * 0.95;
  G.tube('white', at(r * 1.2), at(l - r * 1.2), r, r * 0.92, 4, q);
  for (const [t, m] of [[0, 1], [l, -1]]) for (const k of [-1, 1]) { const p = at(t + m * r), f = at(t - m * r * 1.1), g = at(t + m * r * 2.8); G.tube('white', [g[0], g[1], g[2]], [p[0] + sx * k, p[1], p[2] + sz * k], r * 0.8, r * 1.3, 3, q); G.tube('white', [p[0] + sx * k, p[1], p[2] + sz * k], [f[0] + sx * k * 1.2, f[1], f[2] + sz * k * 1.2], r * 1.3, 0, 3, q); }
}
/** MEND3: a dressed stone in a wall's frame: front, sides and top, each face cut out of one painted block (no joint runs across it) */
function stone(G, F, u0, u1, y0, y1, w0, w1, seed, o = {}) {
  const q = { vary: 0.16, ...o }, W = u1 - u0, H = y1 - y0, D = w1 - w0;
  G.quad('stone', F.pt(u0, y0, w1), F.vec(W, 0, 0), [0, H, 0], F.n, { ...q, uv: cut(W, H, seed) });
  G.quad('stone', F.pt(u0, y1, w1), F.vec(W, 0, 0), F.vec(0, 0, -D), [0, 1, 0], { ...q, k: (o.k ?? 1) * 1.08, uv: cut(W, D, seed + 1) });
  G.quad('stone', F.pt(u0, y0, w0), F.vec(0, 0, D), [0, H, 0], F.vec(-1, 0, 0), { ...q, uv: cut(D, H, seed + 2) }); G.quad('stone', F.pt(u1, y0, w1), F.vec(0, 0, -D), [0, H, 0], F.vec(1, 0, 0), { ...q, uv: cut(D, H, seed + 3) });
}
/** A skull: C = its middle, R = half its height, yaw (0 = it looks at the camera, -z), pitch (> 0 looks down), roll */
function skull(G, C, R, yaw, pitch, roll, tint) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const rot = (a, b, c) => { const x1 = a * cr - b * sr, y1 = a * sr + b * cr, y2 = y1 * cp + c * sp, z2 = -y1 * sp + c * cp; return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy]; }, P = (a, b, c) => { const q = rot(a, b, c); return [C[0] + q[0] * R, C[1] + q[1] * R, C[2] + q[2] * R]; };   // local: x right, y up, -z = the face
  const T = { tint, vary: 0.12, keep: true }, D = { tint: [0.075, 0.06, 0.055], vary: 0, keep: true }, seen = (n) => n[2] < 0.62 && n[1] > -0.75, K = 7, rings = [[0.5, 0.02], [0.8, 0.34], [0.78, 0.72], [0.48, 1.03], [0, 1.14]];
  // the dome: wider behind the temples than at the brow
  const pt = (i, k) => { const a = i * 2 * Math.PI / K + Math.PI / 14, [r, h] = rings[k], c = Math.cos(a), e = Math.sin(a), bk = e > 0 ? 1.16 : 0.86; return [c * r * (e > 0.2 ? 0.98 : 0.86), h - 0.18, e * r * bk + 0.1]; };
  const old = (i, k) => { const f = [0.6, 0.84, 1, 0.94, 0.86][k] * (0.88 + 0.24 * hash((i % K) * 1.7 + k * 3.1, C[0] * 0.13 + C[2])); return [f, f * (0.93 + 0.07 * f), f * (0.8 + 0.2 * f)]; };   // the crown stained unevenly, browner towards the neck (one tone all over read as cut paper)
  for (let i = 0; i < K; i++) for (let k = 0; k + 1 < rings.length; k++) {
    const q = [pt(i + 1, k), pt(i, k), pt(i, k + 1), pt(i + 1, k + 1)], ns = q.map((p) => { const l = Math.hypot(p[0], p[1] - 0.4, p[2] - 0.1) || 1; return rot(p[0] / l, (p[1] - 0.4) / l, (p[2] - 0.1) / l); }), m = [0, 1, 2].map((w) => ns.reduce((a, n) => a + n[w], 0) / 4); if (!seen(m)) continue;
    if (k === rings.length - 2) G.tri('white', P(...q[0]), P(...q[1]), P(...q[2]), m, { ...T, ns: ns.slice(0, 3), mul: [old(i + 1, k), old(i, k), old(i, k + 1)] }); else G.quad4('white', ...q.map((p) => P(...p)), m, { ...T, ns, mul: [old(i + 1, k), old(i, k), old(i, k + 1), old(i + 1, k + 1)] });
  }
  // the face: brow, cheekbones, the upper jaw with its row of teeth
  const face = [[-0.6, 0.34, -0.5], [0.6, 0.34, -0.5], [0.66, -0.06, -0.52], [0.36, -0.4, -0.66], [0.32, -0.82, -0.62], [-0.32, -0.82, -0.62], [-0.36, -0.4, -0.66], [-0.66, -0.06, -0.52]], nf = rot(0, 0, -1);
  if (seen(nf)) {
    const c = P(0, 0.02, -0.76); for (let i = 0; i < 8; i++) { const a = face[i], b = face[(i + 1) % 8]; G.tri('white', P(...b), P(...a), c, nf, { ...T, k: i > 2 && i < 6 ? 0.9 : 1.02 }); }
    for (const e of [-1, 1]) { const o = [[0.1, 0.12], [0.3, 0.27], [0.54, 0.16], [0.5, -0.12], [0.24, -0.16]].map(([a, b]) => P(a * e, b, -0.82 + a * 0.24)); G.poly('white', o, nf, D); }
    G.tri('white', P(-0.13, -0.42, -0.79), P(0.13, -0.42, -0.79), P(0, -0.12, -0.83), nf, D);
    G.quad4('white', P(-0.27, -0.66, -0.7), P(0.27, -0.66, -0.7), P(0.27, -0.59, -0.71), P(-0.27, -0.59, -0.71), nf, D);
  }
  for (const e of [-1, 1]) { const n = rot(e, -0.1, 0.1); if (seen(n)) { G.quad4('white', P(e * 0.66, -0.06, -0.52), P(e * 0.6, -0.02, 0.25), P(e * 0.66, 0.34, 0.1), P(e * 0.6, 0.34, -0.5), n, { ...T, k: 0.86 }); G.quad4('white', P(e * 0.32, -0.82, -0.62), P(e * 0.3, -0.5, 0.1), P(e * 0.62, -0.04, 0.1), P(e * 0.66, -0.06, -0.52), n, { ...T, k: 0.72 }); } }
}

Object.assign(PROPS, {
  /**
   * Whip ring: an iron ring on a bracket with a faint glow (the hero's whip hooks onto it - AREA_FORMAT 13, interact kind 'ring').
   * o.h = height of the ring's centre above y (default 150). o.mount: 'post' (default: a stout post under the bracket) | 'wall' (bracket only: a wall or
   * a beam stands right behind, +z) | 'hang' (hangs on a chain from above, o.drop = chain length). o.c = glow colour. o.lit === false = dead ring.
   */
  whipring(G, x, y, z, o = {}) {
    const h = o.h ?? 150, R = o.R ?? 15, m = o.mount ?? 'post', lit = o.lit !== false, c = o.c ?? RING_GLOW, I = { tint: IRON, vary: 0, keep: true }, zr = z - 16, cy = y + h;
    if (m === 'post') {
      G.box('stone', x - 13, y, z - 13, x + 13, y + 16, z + 13, { faces: 'FLRT', top: 'trimstone' });
      G.box('timber', x - 6.5, y + 16, z - 6.5, x + 6.5, cy + R + 22, z + 6.5, { faces: 'FLRT', vary: 0.2 });
      for (const yy of [y + 40, cy - R - 20]) G.box('metal', x - 7.6, yy, z - 7.6, x + 7.6, yy + 5, z + 7.6, { faces: 'FLR', ...I });
      G.tube('metal', [x, cy + R + 12, z - 4], [x, cy + R + 10, zr], 3, 3, 4, I); G.tube('metal', [x, cy - R - 14, z - 6], [x, cy + R + 8, zr + 3], 2.2, 2.2, 4, I);
      shadow(G, x, y, z, 20, 14, 0.5);
    } else if (m === 'wall') {
      G.box('metal', x - 9, cy + R + 2, z - 3, x + 9, cy + R + 22, z + 1, { faces: 'FLRT', ...I });
      G.tube('metal', [x, cy + R + 14, z - 2], [x, cy + R + 10, zr], 3, 3, 4, I); G.tube('metal', [x, cy + R - 8, z - 2], [x, cy + R + 8, zr + 3], 2.2, 2.2, 4, I);
    } else {
      const top = cy + R + (o.drop ?? 120);
      for (let yy = cy + R + 4; yy < top; yy += 12) G.tube('metal', [x + ((yy / 12) & 1 ? 1.5 : -1.5), yy, zr], [x + ((yy / 12) & 1 ? -1.5 : 1.5), Math.min(top, yy + 12), zr], 1.7, 1.7, 4, I);
    }
    G.tube('metal', [x, cy + R + 10, zr], [x, cy + R - 2, zr], 2.4, 2.4, 4, I);                      // the eye the ring hangs from
    torus(G, 'metal', x, cy, zr, R, 3.1, 10, { tint: lit ? [0.62, 0.66, 0.78] : IRON, vary: 0 });       // the ring itself: thick, readable at 150 px distance
    if (lit) {
      torus(G, 'white', x, cy, zr - 2.6, R, 1.25, 10, { emis: 1.25, tint: c, fog: 0.5 });               // a thin lit line on the ring's face
      fx(G).glows.push({ x, y: cy, z: zr - 5, r: R * 2.6, c, flicker: false });
      if (m === 'post') fx(G).pools.push({ x, y, z: z - 10, r: 86, c, a: 0.2, flicker: false });
    }
  },
  /**
   * Road-bell post: a stone-footed oak post with an arm and a hook. o.state: 'empty' (default) | 'hung' (a new bronze bell) | 'rusty' (the same bell a hundred
   * years later: green and rust, the rope gone). o.h = post height (default 176).
   */
  roadbell(G, x, y, z, o = {}) {
    const h = o.h ?? 176, s = h / 176, st = o.state ?? 'empty', old = st === 'rusty' || o.old, T = { vary: 0.25, tint: old ? [0.62, 0.6, 0.62] : [0.95, 0.86, 0.8] }, I = { tint: old ? RUST : IRON, vary: 0.1, keep: true };
    G.box('stone', x - 20 * s, y, z - 18 * s, x + 20 * s, y + 12 * s, z + 18 * s, { faces: 'FLRT', top: 'trimstone' });
    G.box('stone', x - 14 * s, y + 12 * s, z - 13 * s, x + 14 * s, y + 26 * s, z + 13 * s, { faces: 'FLRT', top: 'trimstone' });
    for (let i = 0, y0 = y + 26 * s, q = (y + h - y0) / 6; i < 6; i++) G.box('timber', x - 8 * s, y0 + q * i, z - 8 * s, x + 8 * s, y0 + q * (i + 1), z + 8 * s, { faces: 'FLR', ...T, vary: 0 });   // VERIFY3: in six lengths: the lamps are baked on the corners, and one long board beside a bright bell was cut by a bright and a black triangle
    G.box('timber', x - 12 * s, y + h, z - 12 * s, x + 12 * s, y + h + 7 * s, z + 12 * s, { faces: 'FLRT', ...T });                    // cap
    const ax = x + 46 * s, ay = y + h - 22 * s;
    G.box('timber', x - 16 * s, ay, z - 6 * s, ax + 6 * s, ay + 12 * s, z + 6 * s, { faces: 'FLRT', ...T });                                // arm
    G.tube('timber', [x + 6 * s, ay - 44 * s, z - 2 * s], [ax - 10 * s, ay + 2 * s, z - 2 * s], 4.4 * s, 4.4 * s, 4, { keep: true, ...T });   // brace
    for (const u of [x - 9 * s, ax - 3 * s]) G.box('metal', u - 3 * s, ay - 2 * s, z - 7.5 * s, u + 3 * s, ay + 14 * s, z + 7.5 * s, { faces: 'FLRT', ...I });
    const bx = ax - 12 * s, hy = ay - 12 * s;
    G.tube('metal', [bx, ay, z - 3 * s], [bx, hy, z - 3 * s], 1.8 * s, 1.8 * s, 4, I);                                                        // hook
    G.tube('metal', [bx, hy, z - 3 * s], [bx + 4 * s, hy - 4 * s, z - 3 * s], 1.8 * s, 1.4 * s, 4, I);
    if (st !== 'empty') {
      const yb = hy - 42 * s, fine = o.fine && !old, B = fine ? { tint: [1.5, 1.02, 0.5], vary: 0.1, L: [0.5, 0.48, 0.46], keep: true, shade: (px, py) => { const t = (px - bx) / (15 * s), v = (py - yb) / (38 * s); return 0.24 + 0.95 * Math.pow(Math.max(0, 1 - Math.abs(t - 0.34) * 1.15), 1.6) + (v > 0.16 && v < 0.3 ? -0.1 : 0) + 0.12 * Math.max(0, -t - 0.7); } } : { tint: old ? VERDI : BRONZE, vary: old ? 0.45 : 0.22 };   // fine (HILL-2): a cast bell with a lit side and a dark one
      G.lathe('metal', bx, z - 3 * s, [[15 * s, yb], [14 * s, yb + 3 * s], [11 * s, yb + 9 * s], [9 * s, yb + 20 * s], [7.6 * s, yb + 29 * s], [4.4 * s, yb + 35 * s], [1.6 * s, yb + 38 * s]], 10, { ...B, cap: true });
      G.lathe('metal', bx, z - 3 * s, [[15.5 * s, yb + 0.8 * s], [15.5 * s, yb + 3.4 * s]], 10, fine ? { ...B, tint: [1.9, 1.34, 0.66] } : { tint: old ? [0.9, 0.56, 0.36] : [1.9, 1.4, 0.7], vary: 0 });
      G.lathe('metal', bx, z - 3 * s, [[2 * s, yb - 5 * s], [3 * s, yb - 1.5 * s], [1.6 * s, yb + 3 * s]], 5, { vary: 0, k: 0.7 });                 // clapper
      if (!old) G.tube('cloth', [bx, yb - 4 * s, z - 4 * s], [bx + 3 * s, yb - 44 * s, z - 6 * s], 1.7 * s, 1.7 * s, 4, { tint: fine ? [0.6, 0.5, 0.38] : [0.95, 0.82, 0.6], keep: true });
      fx(G).glows.push({ x: bx, y: yb + 16 * s, z: z - 20 * s, r: 34 * s, c: old ? [0.6, 0.86, 0.9] : fine ? [0.34, 0.25, 0.13] : [1, 0.82, 0.5], flicker: false });     // the bell sigil's faint light: this is a place to cross
    }
    shadow(G, x, y, z, 26 * s, 18 * s, 0.5);
  },
  /** Foot bridge laid over a gap (a walkable prop: give the part walk: true, solid = half width, solidZ = half length, solidH = thickness, y = top - thickness).
   *  o.kind: 'planks' (default: boards on two beams) | 'slab' (old stone slabs). o.w (x width), o.len (z length), o.th (thickness, default 12) */
  footbridge(G, x, y, z, o = {}) {
    const w = o.w ?? 70, L = o.len ?? 240, th = o.th ?? o.solidH ?? 12, top = y + th, x0 = x - w / 2, z0 = z - L / 2, stone = o.kind === 'slab';
    if (stone) {
      const n = Math.max(2, Math.round(L / 62));
      for (let i = 0; i < n; i++) { const a = z0 + L * i / n + 1.2, b = z0 + L * (i + 1) / n - 1.2, j = (hash(i, x) - 0.5) * 5; G.box('trimstone', x0 + j, y, a, x0 + w + j, top - 1.5 * hash(x, i), b, { faces: 'FLRT', vary: 0.3, k: 0.86 + 0.2 * hash(i + 3, z) }); }
    } else {
      for (const sx of [0.16, 0.84]) G.box('timber', x0 + w * sx - 5, y - 6, z0 - 8, x0 + w * sx + 5, top - 4, z0 + L + 8, { faces: 'FLRT', vary: 0.2, k: 0.8 });
      const n = Math.max(3, Math.round(L / 17));
      for (let i = 0; i < n; i++) { const a = z0 + L * i / n + 0.8, b = z0 + L * (i + 1) / n - 0.8, j = (hash(i, x + z) - 0.5) * 7; G.box('wood', x0 + j, top - 4, a, x0 + w + j, top - 1.2 * hash(z, i), b, { faces: 'FLRT', vary: 0.3, k: 0.8 + 0.3 * hash(i + 7, x), tint: o.tint ?? [0.82, 0.7, 0.62] }); }
    }
  },
  /** A wall face under a terrace edge (deco, no collision): dressed stone courses, a coping lip, oak joist ends. o.w, o.h; the face is at z, bottom y. o.mat */
  towerface(G, x, y, z, o = {}) {
    const w = o.w ?? 200, h = o.h ?? 110, x0 = x - w / 2, F = new Frame(x0, z, 0, -1);
    G.shade = (px, py) => 0.55 + 0.45 * Math.min(1, (py - y) / 60);
    F.face(G, o.mat ?? 'ashlar', 0, w, y, y + h - 8, 0.5, { cell: 44, vary: 0.3 });
    G.shade = null;
    F.box(G, 'trimstone', -2, w + 2, y + h - 8, y + h + 0.6, -1, 5, { faces: 'FLRT', vary: 0.12 });
    for (let u = 22; u < w - 10; u += o.step ?? 58) F.box(G, 'timber', u - 5.5, u + 5.5, y + h - 26, y + h - 12, 0, 8, { faces: 'FLRT', vary: 0.2, k: 0.9 });
    if (o.slit) for (const u of [].concat(o.slit)) { F.face(G, 'white', u - 5, u + 5, y + h * 0.3, y + h * 0.72, 0.9, { tint: [0.05, 0.05, 0.07], vary: 0 }); F.box(G, 'trimstone', u - 8, u + 8, y + h * 0.3 - 5, y + h * 0.3, 0, 4, { faces: 'FLRT', vary: 0.1 }); }
  },
  /** A heavy oak beam (deco): from (x, y, z) along +x for o.len, o.r thick; o.posts = add two posts down to o.floor. o.dz = along z instead */
  beam(G, x, y, z, o = {}) {
    const L = o.len ?? 300, r = o.r ?? 9, T = { faces: 'FLRTB', vary: 0.22, k: o.k ?? 0.9, tint: o.tint };
    if (o.dz) G.box('timber', x - r, y - r, z, x + r, y + r, z + L, T); else G.box('timber', x, y - r, z - r, x + L, y + r, z + r, T);
    if (o.posts != null) for (const u of [0.04, 0.96]) { const px = o.dz ? x : x + L * u, pz = o.dz ? z + L * u : z; G.box('timber', px - r, o.posts, pz - r, px + r, y - r, pz + r, { faces: 'FLR', vary: 0.22, k: 0.85 }); }
  },
  /** A long rope or chain hanging straight down from (x, y + o.len, z) to (x, y, z) (deco). o.chain */
  rope(G, x, y, z, o = {}) {
    const L = o.len ?? 300;
    if (o.chain) { for (let yy = y; yy < y + L; yy += 12) G.tube('metal', [x + ((yy / 12) & 1 ? 1.6 : -1.6), yy, z], [x + ((yy / 12) & 1 ? -1.6 : 1.6), Math.min(y + L, yy + 12), z], 1.8, 1.8, 4, { tint: IRON, vary: 0, keep: true }); return; }
    const r = o.r ?? 2.6;
    G.tube('cloth', [x + 3, y, z - 2], [x, y + L, z], r, r, 5, { tint: [0.95, 0.82, 0.6], keep: true, vary: 0.2 });
    G.lathe('cloth', x + 3, z - 2, [[r * 1.8, y - 14], [r * 2, y - 6], [r * 1.1, y + 2]], 6, { tint: [0.8, 0.3, 0.26], vary: 0.1 });   // the red grip at the end of the bell rope
  },
  /** A hanging bat cluster under a beam (deco): dark folded shapes, a few red eye points. o.n */
  roost(G, x, y, z, o = {}) {
    for (let i = 0; i < (o.n ?? 6); i++) {
      const bx = x + (i - (o.n ?? 6) / 2) * 15 + (hash(i, x) - 0.5) * 8, hh = 20 + 9 * hash(x, i), bw = 5 + 3 * hash(i + 2, z), zz = z - 2 - 5 * hash(i, z);
      G.lathe('cloth', bx, zz, [[0.6, y - hh], [bw, y - hh * 0.72], [bw * 0.9, y - hh * 0.3], [1.4, y]], 5, { tint: [0.17, 0.15, 0.2], vary: 0.2 });
      for (const sx of [-1, 1]) G.tri('white', [bx + sx * 1.2, y - hh * 0.8, zz - bw - 0.4], [bx + sx * 2.6, y - hh * 0.8, zz - bw - 0.4], [bx + sx * 1.9, y - hh * 0.8 + 1.6, zz - bw - 0.4], [0, 0, -1], { emis: 1.2, tint: [1, 0.25, 0.2], fog: 0.5, keep: true });
    }
  },
  /** Heap of rotten planks (what a wooden crate is after a hundred years). o.w */
  debris(G, x, y, z, o = {}) {
    const w = o.w ?? 90;
    for (let i = 0; i < 7; i++) { const a = hash(i, x) * 3.1, l = w * (0.3 + 0.3 * hash(x, i)), cx = x + (hash(i + 5, z) - 0.5) * w * 0.7, cz = z + (hash(z, i) - 0.5) * w * 0.4, dx = Math.cos(a) * l / 2, dz = Math.sin(a) * l / 4; G.tube('wood', [cx - dx, y + 2 + 5 * hash(i, 9), cz - dz], [cx + dx, y + 3 + 9 * hash(9, i), cz + dz], 3.4, 2.6, 4, { tint: [0.5, 0.42, 0.38], vary: 0.3, keep: true }); }
    G.lathe('dirt', x, z, [[w * 0.5, y], [w * 0.3, y + 5], [0, y + 8]], 8, { tint: [0.55, 0.48, 0.42], sq: 0.55, vary: 0.3 });
  },
  /** Heap of broken stone steps and blocks (the fallen stair). o.w, o.h */
  rubble(G, x, y, z, o = {}) {
    const w = o.w ?? 140, h = o.h ?? 60;
    G.lathe('fieldstone', x, z, [[w * 0.52, y], [w * 0.4, y + h * 0.35], [w * 0.2, y + h * 0.75], [0, y + h * 0.9]], 9, { sq: 0.6, vary: 0.4, k: 0.8 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + hash(i, x), rr = w * (0.1 + 0.34 * hash(x, i)), bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr * 0.5 - 6, t = 1 - rr / (w * 0.5), by = y + h * 0.75 * t, bw = 12 + 16 * hash(i + 3, z), bh = 7 + 9 * hash(z, i);
      G.box(i % 3 ? 'trimstone' : 'stone', bx - bw, by, bz - bw * 0.5, bx + bw, by + bh, bz + bw * 0.5, { faces: 'FLRT', vary: 0.3, k: 0.8 + 0.3 * hash(i, 7) });
    }
    shadow(G, x, y, z, w * 0.6, w * 0.34, 0.45);
  },
  /** A plain dressed stone block (a plinth, a stepping stone wedged into a gap). o.w, o.d, o.h; the block rises from y to y + h */
  stoneblock(G, x, y, z, o = {}) {
    const w = o.w ?? 120, d = o.d ?? 120, h = o.h ?? 60;
    G.box('ashlar', x - w / 2, y, z - d / 2, x + w / 2, y + h - 8, z + d / 2, { faces: 'FLR', cell: 44, vary: 0.3 });
    G.box('trimstone', x - w / 2 - 2, y + h - 8, z - d / 2 - 2, x + w / 2 + 2, y + h, z + d / 2 + 2, { faces: 'FLRT', vary: 0.2, top: 'slabs' });
  },
  // ───────────── stand-ins for the generated crypt furniture (used only while the pack has no model of that name) ─────────────
  sarcophagus(G, x, y, z, o = {}) {
    const h = o.h ?? 70, s = h / 70, w = 74 * s, d = 30 * s;
    G.box('stone', x - w - 8 * s, y, z - d - 8 * s, x + w + 8 * s, y + 10 * s, z + d + 8 * s, { faces: 'FLRT', top: 'trimstone' });
    G.box('ashlar', x - w, y + 10 * s, z - d, x + w, y + 52 * s, z + d, { faces: 'FLR', cell: 40 });
    G.box('trimstone', x - w - 5 * s, y + 52 * s, z - d - 5 * s, x + w + 5 * s, y + 62 * s, z + d + 5 * s, { faces: 'FLRT', vary: 0.15 });
    G.box('trimstone', x - w * 0.8, y + 62 * s, z - d * 0.6, x + w * 0.8, y + 70 * s, z + d * 0.6, { faces: 'FLRT', vary: 0.2 });
    shadow(G, x, y, z, w * 1.2, d * 1.3, 0.5);
  },
  /**
   * MEND2: coffins that are read as coffins - the six-sided outline, boards, a raised lid with a cross or iron bands, the top one often broken open with
   * a shroud and a skull inside. Built here (the parts say code: true), same box to bump into as the baked stack: about 1.28 h wide and 0.72 h deep.
   * o.h = height; o.v = 0 | 1 | 2 the arrangement (default: by place); o.flip = mirrored; o.open = false: all lids shut
   */
  coffinstack(G, x, y, z, o = {}) {
    const h = o.h ?? 120, n = Math.max(1, Math.round(h / 33)), s = Math.min(1.2, h / (n * 30.5)), sg = o.flip ? -1 : 1, v = o.v ?? Math.floor(hash(x, z) * 2.999), H = 30.5 * s;
    const put = (i, dx, yy, dz, rot, q = {}) => { const a = (rot + (hash(x + i, z) - 0.5) * 5) * Math.PI / 180, c = Math.cos(a) * sg, e = Math.sin(a); coffin6(G, [x + dx * s * sg, yy, z + dz * s], [c, 0, e], [-e * sg, 0, c * sg], [0, 1, 0], { s, tint: CWOOD[(i * 3 + Math.floor(hash(z, x) * 5)) % CWOOD.length], deco: (i + v) % 3, seed: x + z + i * 7, ...q }); };
    let i = 0;
    for (let k = 0; k < n; k++) {
      const top = k === n - 1, yy = y + k * H + (k ? 0.4 : 0);
      if (top && n > 1) { put(i++, v === 1 ? -5 : 4, yy, v === 2 ? 5 : -2, [-13, 9, 188][v], { open: o.open !== false && v !== 1 ? 1 : 0, deco: v }); if (v === 1 && n > 2) put(i++, 8, yy, 17, 176); }
      else { put(i++, (hash(k, x) - 0.5) * 7, yy, -16.5, k & 1 ? 183 : -2); put(i++, (hash(k, z) - 0.5) * 7, yy, 16.5, k & 1 ? 2 : 180); }
    }
    shadow(G, x, y, z, 74 * s, 42 * s, 0.6);
  },
  /** MEND2: a heap of bones: a low mound that is itself bones and skulls (the painted wall of them, k_bone), long bones lying on it, skulls on and before it, in the larger ones a rib cage half sunk in. o.h (about 2.6 h wide, 1.7 h deep) */
  bonepile(G, x, y, z, o = {}) {
    const h = o.h ?? 46, r = (o.w ?? h * 2.4) / 2, sd = x * 0.31 + z * 0.17, q = Math.max(0.9, Math.min(1.1, h / 50)), dz = 0.64, N = 13, up = (px, pz) => { const t = Math.hypot((px - x) / r, (pz - z) / (r * dz)); return y + h * (t < 0.26 ? 0.66 : t < 0.62 ? 0.66 - (t - 0.26) * 0.667 : Math.max(0, 0.42 - (t - 0.62) * 1.75)); };
    const R = (i, k) => r * k * (0.8 + 0.42 * hash(i % N + sd, 3)), pt = (i, k, f) => { const a = i * 2 * Math.PI / N; return [x + Math.cos(a) * R(i, k), y + h * f, z + Math.sin(a) * R(i, k) * dz]; }, ST = { vary: 0.22, tile: 78, tint: [1.0, 0.95, 0.86], ua: [1, 0, 0], va: [0, 0.86, 0.5] };
    for (let i = 0; i < N; i++) for (const [k0, f0, k1, f1, kk] of [[0.86, 0, 0.62, 0.42, 0.78], [0.62, 0.42, 0.26, 0.66, 0.95]]) { const a = (i + 0.5) * 2 * Math.PI / N; if (Math.sin(a) > 0.6) continue; G.quad4('bone', pt(i + 1, k0, f0), pt(i, k0, f0), pt(i, k1, f1), pt(i + 1, k1, f1), [Math.cos(a) * 0.6, 0.76, Math.sin(a) * 0.5], { ...ST, k: kk * 1.05 }); }
    { const c = []; for (let i = 0; i < N; i++) c.push(pt(i, 0.26, 0.66)); G.poly('bone', c, [0, 1, 0], { ...ST, k: 1.05 }); }
    const big = h >= 48, deep = (py) => 0.62 + 0.42 * Math.min(1, (py - y) / (h * 0.62)), dim = (c, py) => { const f = deep(py) * 0.84; return [c[0] * f, c[1] * f * (0.94 + 0.06 * f), c[2] * f * (0.86 + 0.14 * f)]; };
    const nb = big ? 7 : 5;
    for (let i = 0; i < nb; i++) {   // thigh and arm bones, lying as they fell: most of them on the side one sees, some over the edge of the heap
      const a = -Math.PI * (0.02 + 0.96 * ((i * 0.618 + 0.1) % 1)), rr = r * (0.16 + 0.6 * Math.sqrt((i + 0.5) / nb)), bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr * dz, d = a + 1.57 + (hash(i + 4, sd) - 0.5) * 1.3, l = (9 + 5 * hash(i, 7 + sd)) * q, ex = Math.cos(d) * l, ez = Math.sin(d) * l * 0.75, b0 = up(bx - ex, bz - ez) + 1.4, b1 = up(bx + ex, bz + ez) + 1.6 + 1.6 * hash(i, 2);
      longbone(G, [bx - ex, b0, bz - ez], [bx + ex, b1, bz + ez], (1.7 + 0.5 * hash(i, 5)) * q, dim(BONES[i % 3], (b0 + b1) / 2));
    }
    const side = hash(sd, 1) > 0.5 ? 1 : -1;
    if (big) {   // a rib cage: four bows and the breast bone they meet in
      const cx = x + r * 0.36 * side, cz = z - r * 0.02, cy = up(cx, cz) - 4, T = { tint: BONES[1], vary: 0.2 };
      for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 6 * q, w = (13 - Math.abs(i - 1.4) * 1.5) * q, hh = (17 - Math.abs(i - 1.2) * 2) * q; for (let k = 0; k < 4; k++) { const a = Math.PI * (0.06 + 0.88 * k / 4), b = Math.PI * (0.06 + 0.88 * (k + 1) / 4); G.tube('white', [cx + u + Math.cos(a) * 2, cy + Math.sin(a) * hh, cz - Math.cos(a) * w], [cx + u + Math.cos(b) * 2, cy + Math.sin(b) * hh, cz - Math.cos(b) * w], 1.3 * q, 1.3 * q, 3, T); } }
      G.tube('white', [cx - 13 * q, cy + 15 * q, cz], [cx + 12 * q, cy + 16.4 * q, cz], 2 * q, 1.7 * q, 4, T);
    }
    const S = big ? [[-0.1, 0.02, 1.14], [-0.42, -0.2, 1.02], [0.12, -0.36, 1.06], [-0.2, -0.62, 0.96], [0.46, -0.5, 1], [-0.72, -0.3, 0.9], [0.76, -0.12, 0.88]] : [[0.04, 0, 1.08], [-0.36, -0.26, 1], [0.4, -0.3, 0.98], [-0.04, -0.58, 0.92], [0.7, -0.24, 0.86]];
    S.forEach(([u, w, k], i) => { const px = x + u * side * r, pz = z + w * r * dz, R1 = 9 * k * q, py = up(px, pz) + R1 * 0.42; skull(G, [px, py, pz], R1, (hash(i, sd) - 0.5) * 2.2, (hash(sd, i + 3) - 0.45) * 0.9, (hash(i + 9, sd) - 0.5) * 1.5, dim(BONES[(i + 1) % 3], py)); });
    shadow(G, x, y, z, r * 1.12, r * 0.74, 0.55);
  },
  /**
   * MEND3: the charnel shelf, built (the parts say code: true; the generated one is a decimated mesh whose arches end in thin torn shards - it stands in the background of the queen's and
   * Elise's talks). A plinth, a body of dressed stone with three pointed niches in raised frames, the painted wall of skulls behind them with real skulls lying in front of it, a heavy slab on top
   * (flat, at y + h: candles stand on it). Same box as before: 1.4 h wide, 0.4 h deep, x z = its middle. ~620 triangles. { h = 170, rot, flip }
   */
  skullwall(G, x, y, z, o = {}) {
    const h = o.h ?? 170, s = h / 170, rot = o.rot ?? 0, F = new Frame(x, z, -Math.sin(rot), -Math.cos(rot)), sd = Math.round(x * 0.7 + z), hw = 112 * s, W0 = -34 * s, W1 = 25 * s, D = 13 * s, ua = F.vec(1, 0, 0), va = [0, 1, 0], N = F.n, bay = hw * 2 / 3, a = 25.5 * s, sill = y + 34 * s, spr = y + 98 * s, rise = 31 * s, top = y + 150 * s, m3 = (k) => [k, k, k];
    const R = (a * a + rise * rise) / (2 * a), arch = (e) => { const L = [[-a - e, sill], [-a - e, spr]], n = 5, am = Math.asin(rise / R); for (let i = 1; i <= n; i++) { const t = am * i / n; L.push([R - a - Math.cos(t) * (R + e), spr + Math.sin(t) * (R + e)]); } L[L.length - 1][0] = 0; return L; };   // the left half of a pointed arch from the sill to the point, e = grown outwards
    const old = G.shade; G.shade = (px, py) => 0.7 + 0.34 * Math.min(1, (py - y) / (70 * s));
    stone(G, F, -118 * s, 118 * s, y, y + 14 * s, W0, 34 * s, sd); stone(G, F, -115 * s, 115 * s, y + 14 * s, y + 27 * s, W0, 30.5 * s, sd + 9);
    for (const sg of [-1, 1]) G.quad('stone', F.pt(sg * hw, y + 27 * s, sg < 0 ? W0 : W1), F.vec(0, 0, sg < 0 ? W1 - W0 : W0 - W1), [0, top - y - 27 * s, 0], F.vec(sg, 0, 0), { vary: 0.25 });
    F.face(G, 'stone', -hw, hw, y + 27 * s, sill, W1, { vary: 0.2 });
    const I = arch(0), O = arch(5 * s), q = (u, yy, w) => F.pt(u, yy, w), OF = { keep: true, vary: 0.22, ua, va }, WF = W1 + 3.6 * s;
    for (let b = 0; b < 3; b++) {
      const c = -hw + bay * (b + 0.5);
      for (const e of [-1, 1]) {
        const P = (p, w) => q(c + e * -p[0], p[1], w), edge = (yy, w) => q(c + e * bay / 2, yy, w), four = (A, B, C, D1, n, o1) => (e > 0 ? G.quad4('stone', A, B, C, D1, n, o1) : G.quad4('stone', B, A, D1, C, n, o1));
        for (let i = 0; i + 1 < I.length; i++) {
          const i0 = I[i], i1 = I[i + 1], o0 = O[i], o1 = O[i + 1], ny = [i1[0] - i0[0], i1[1] - i0[1]], l = Math.hypot(ny[0], ny[1]), nu = -e * -ny[1] / l, nv = -ny[0] / l;
          four(P(o0, W1), edge(o0[1], W1), edge(o1[1], W1), P(o1, W1), N, OF);                                                                             // the wall beside the frame
          four(P(i0, WF), P(o0, WF), P(o1, WF), P(i1, WF), N, { ...OF, k: 1.2, vary: 0.1 });                                                             // the frame's face
          { const n = F.vec(-nu, 0, 0); n[1] = -nv; if (i) four(P(o0, W1), P(o0, WF), P(o1, WF), P(o1, W1), n, { ...OF, k: 0.95 }); }                      // its outer edge
          { const n = F.vec(nu, 0, 0); n[1] = nv; four(P(i0, WF), P(i0, D - 6 * s), P(i1, D - 6 * s), P(i1, WF), n, { ...OF, ua: F.vec(0, 0, 1), k: i > 3 ? 0.42 : 0.62 }); }   // the reveal
        }
        const oT = O[O.length - 1]; four(P(oT, W1), edge(oT[1], W1), edge(top, W1), q(c, top, W1), N, OF);
        // the dead: the painted wall of skulls, darker towards the point of the arch
        const K = (yy) => m3(1.06 - 0.66 * Math.max(0, (yy - sill) / (spr + rise - sill)) ** 1.6), wb = D - 6 * s;
        for (let i = 0; i + 1 < I.length; i++) { const i0 = I[i], i1 = I[i + 1], A = P(i0, wb), B = q(c, i0[1], wb), C = q(c, i1[1], wb), E = P(i1, wb), k0 = K(i0[1]), k1 = K(i1[1]), ob = { keep: true, vary: 0.12, tile: 88 * s, ua, va, tint: [0.94, 0.88, 0.78], mul: [k0, k0, k1, k1] }; if (e > 0) G.quad4('bone', B, A, E, C, N, ob); else G.quad4('bone', A, B, C, E, N, ob); }
      }
      stone(G, F, c - a - 7 * s, c + a + 7 * s, sill - 6 * s, sill, D - 6 * s, W1 + 7 * s, sd + 20 + b);
      const S = [[-15, 0.96], [2, 1.08], [17, 0.9]]; S.forEach(([u, k], i) => { const r = 8.8 * k * s, p = q(c + (u + 3 * (hash(b, i + sd) - 0.5)) * s, sill + r * 0.8, W1 - 7 * s - 3 * s * hash(i, b)); skull(G, p, r, rot * -1 + (hash(sd + i, b) - 0.5) * 1.1, (hash(b + 3, i + sd) - 0.55) * 0.35, (hash(i + 5, b + sd) - 0.5) * 0.6, BONES[(i + b) % 3].map((v) => v * 1.04)); });
    }
    G.shade = old;
    stone(G, F, -114.5 * s, 114.5 * s, top - 0.5 * s, y + 157 * s, W0, W1 + 4.5 * s, sd + 31, { k: 0.8 }); stone(G, F, -119 * s, 119 * s, y + 157 * s, y + h, W0, 34 * s, sd + 40, { k: 1.14 });
    shadow(G, x, y, z, Math.abs(Math.cos(rot)) > 0.5 ? 132 * s : 44 * s, Math.abs(Math.cos(rot)) > 0.5 ? 40 * s : 126 * s, 0.5);
  },
  candelabrum(G, x, y, z, o = {}) {
    const h = o.h ?? 150, s = h / 150, lit = o.lit !== false, I = { tint: IRON, vary: 0.1 };
    G.lathe('metal', x, z, [[20 * s, y], [18 * s, y + 5 * s], [6 * s, y + 14 * s], [5 * s, y + 60 * s], [8 * s, y + 66 * s], [5 * s, y + 72 * s], [5 * s, y + 112 * s], [22 * s, y + 124 * s], [24 * s, y + 130 * s]], 8, { ...I, cap: true });
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; candle(G, x + Math.cos(a) * 13 * s * (i ? 1 : 0), y + 130 * s, z + Math.sin(a) * 9 * s * (i ? 1 : 0) - 2, (12 + 8 * hash(i, x)) * s, 3.4 * s, lit); }
    if (lit) { fx(G).glows.push({ x, y: y + 150 * s, z: z - 10, r: 56 * s, c: [1, 0.74, 0.38], flicker: true }); fx(G).pools.push({ x, y, z, r: 150, c: [1, 0.66, 0.3], a: 0.3, flicker: true }); }
    shadow(G, x, y, z, 22 * s, 15 * s, 0.5);
  },
  chandelier(G, x, y, z, o = {}) {
    const h = o.h ?? 90, s = h / 90, R = 44 * s, lit = o.lit !== false, I = { tint: IRON, vary: 0.1, keep: true };
    if (G.round) {   // VERIFY3: a forged ring of iron with pans, four thin chains and a crossbar. The queen's film passes right beside it: ten corners and the brass flecks of the shared metal picture looked like a warning tape there
      const J = { tint: [0.17, 0.16, 0.18], vary: 0.04, keep: true, sq: 0.7 }, F = { ...J, sq: undefined }, P = (a, k, h2) => [x + Math.cos(a) * R * k, y + h2 * s, z + Math.sin(a) * R * k * 0.7];
      G.lathe('white', x, z, [[R - 1.6 * s, y + 1 * s], [R + 1.4 * s, y + 0.4 * s], [R + 2.6 * s, y + 1.8 * s], [R + 1.4 * s, y + 3.2 * s], [R + 1.4 * s, y + 8.4 * s], [R + 2.6 * s, y + 9.8 * s], [R + 1.4 * s, y + 11.2 * s], [R - 1.6 * s, y + 10.6 * s], [R - 1.6 * s, y + 1 * s]], 30, J);
      for (let i = 0; i < 2; i++) { const a = i * Math.PI / 2 + 0.6; G.tube('white', P(a, 1, 5), P(a + Math.PI, 1, 5), 1.5 * s, 1.5 * s, 6, F); }
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6, n = 9; for (let j = 0; j < n; j++) { const q0 = P(a, 1 - j / n, 10 + (h / s - 10) * j / n), q1 = P(a, 1 - (j + 0.86) / n, 10 + (h / s - 10) * (j + 0.86) / n); G.tube('white', q0, q1, (j % 2 ? 0.8 : 1.7) * s, (j % 2 ? 0.8 : 1.7) * s, 5, F); } }
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = P(a, 1, 0); G.lathe('white', q[0], q[2], [[1.4 * s, y + 9.4 * s], [5.4 * s, y + 11 * s], [6 * s, y + 12.6 * s], [5 * s, y + 12.2 * s]], 10, { ...F, cap: true }); candle(G, q[0], y + 12 * s, q[2], (lit ? 10 + 6 * hash(i, x) : 3 + 6 * hash(i, x)) * s, 3.2 * s, lit && !!G.flames); }
      if (lit) fx(G).glows.push({ x, y: y + 26 * s, z: z - R, r: 80 * s, c: [1, 0.74, 0.38], flicker: true });
      return;
    }
    G.lathe('metal', x, z, [[R, y], [R + 3 * s, y + 3 * s], [R + 3 * s, y + 9 * s], [R, y + 12 * s]], 10, { ...I, sq: 0.7 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; G.tube('metal', [x + Math.cos(a) * R, y + 10 * s, z + Math.sin(a) * R * 0.7], [x, y + h, z], 2 * s, 2 * s, 4, I); }
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (Math.sin(a) > 0.5) continue; candle(G, x + Math.cos(a) * R, y + 12 * s, z + Math.sin(a) * R * 0.7, (10 + 6 * hash(i, x)) * s, 3.2 * s, lit); }
    if (lit) fx(G).glows.push({ x, y: y + 26 * s, z: z - R, r: 80 * s, c: [1, 0.74, 0.38], flicker: true });
  },
  altar(G, x, y, z, o = {}) {
    const h = o.h ?? 78, s = h / 78, w = 70 * s, d = 28 * s;
    G.box('stone', x - w - 10 * s, y, z - d - 12 * s, x + w + 10 * s, y + 9 * s, z + d, { faces: 'FLRT', top: 'trimstone' });
    G.box('ashlar', x - w, y + 9 * s, z - d, x + w, y + 60 * s, z + d, { faces: 'FLR', cell: 40 });
    G.box('trimstone', x - w - 7 * s, y + 60 * s, z - d - 7 * s, x + w + 7 * s, y + 70 * s, z + d + 4 * s, { faces: 'FLRT', vary: 0.15 });
    for (const sx of [-1, 1]) candle(G, x + sx * w * 0.7, y + 70 * s, z - 4 * s, 18 * s, 4 * s, o.lit !== false);
    if (o.lit !== false) fx(G).glows.push({ x, y: y + 96 * s, z: z - d - 6, r: 60 * s, c: [1, 0.74, 0.38], flicker: true });
    shadow(G, x, y, z, w * 1.2, d * 1.3, 0.5);
  },
  mourner(G, x, y, z, o = {}) { PROPS.statue(G, x, y, z, o); },
  /**
   * MEND3: the door of a tomb, built (code: true, as skullwall): two piers of dressed blocks, an arch of nine cut stones with a bell carved on its key, two leaves of boards with iron bands, nails and
   * rings, a step. h = to the top of the key stone; 0.84 h wide, 0.28 h deep, x z = its middle. ~560 triangles. { h = 218, rot, flip }
   */
  cryptdoor(G, x, y, z, o = {}) {
    const h = o.h ?? 218, s = h / 218, rot = o.rot ?? 0, F = new Frame(x, z, -Math.sin(rot), -Math.cos(rot)), sd = Math.round(x + z * 0.7), W0 = -31 * s, N = F.n, ua = F.vec(1, 0, 0), va = [0, 1, 0], C = y + 124 * s, OI = { tint: [0.2, 0.19, 0.21], vary: 0.06, keep: true };
    const jit = (i, v) => (hash(sd + i, 3) - 0.5) * v * s;
    for (const e of [-1, 1]) {   // the piers
      const B = (u0, u1, y0, y1, w, k, i) => stone(G, F, e < 0 ? -u1 * s : u0 * s, e < 0 ? -u0 * s : u1 * s, y + y0 * s, y + y1 * s, W0, w * s + jit(i + (e > 0 ? 7 : 0), 2.4), sd + i + (e > 0 ? 50 : 0), { k });
      B(55, 92, 0, 43, 31, 1.06, 1); B(57.5, 87, 43.7, 77, 25, 1, 2); B(57.5, 86.5, 77.7, 110, 25, 1.04, 3); B(53.5, 91, 110.7, 124, 30, 1.18, 4);
    }
    // the arch: an ellipse, nine stones; behind their joints it is dark
    const E = (r, a) => [Math.cos(a) * (r ? 86 : 56.5) * s, C + Math.sin(a) * (r ? 80 : 47) * s], nst = 9, wf = 25 * s, P = (p, w) => F.pt(p[0], p[1], w);
    for (let i = 0; i < nst; i++) {
      const key = i === 4, g = 0.011, a0 = Math.PI * i / nst + (key ? -0.02 : g), a1 = Math.PI * (i + 1) / nst - (key ? -0.02 : g), am = (a0 + a1) / 2, w = key ? 32 * s : wf + jit(i + 20, 3), kk = 0.96 + 0.2 * hash(i, sd), uv = cut(46 * s, 34 * s, sd + i * 3);
      const i0 = E(0, a0), im = E(0, am), i1 = E(0, a1), o0 = E(1, a0), om = E(1, am), o1 = E(1, a1), OQ = { vary: 0.16, keep: true, k: kk }, mid = (A, B) => [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], ub = mid(uv[0], uv[1]), ut = mid(uv[3], uv[2]);
      if (key) { i0[1] -= 5 * s; im[1] -= 5 * s; i1[1] -= 5 * s; for (const q of [o0, om, o1]) q[1] = y + h; o0[0] *= 1.12; o1[0] *= 1.12; }
      G.quad4('stone', P(im, w), P(i0, w), P(o0, w), P(om, w), N, { ...OQ, uv: [ub, uv[1], uv[2], ut] }); G.quad4('stone', P(i1, w), P(im, w), P(om, w), P(o1, w), N, { ...OQ, uv: [uv[0], ub, ut, uv[3]] });
      for (const [A, B] of [[i0, im], [im, i1]]) { const n = F.vec(-Math.cos(am), 0, 0); n[1] = -Math.sin(am); G.quad4('stone', P(B, 2 * s), P(A, 2 * s), P(A, w), P(B, w), n, { ...OQ, k: 0.55, uv }); }
      for (const [A, B] of [[o0, om], [om, o1]]) { const n = F.vec(Math.cos(am), 0, 0); n[1] = Math.sin(am); G.quad4('stone', P(A, w), P(B, w), P(B, W0), P(A, W0), n, { ...OQ, k: kk * 1.06, uv }); }
      for (const [A, B, t, d] of [[i0, o0, a0, 1], [i1, o1, a1, -1]]) { const n = F.vec(Math.sin(t) * d, 0, 0); n[1] = -Math.cos(t) * d; G.quad4('stone', P(A, w), P(B, w), P(B, w - 7 * s), P(A, w - 7 * s), n, { ...OQ, k: 0.7, uv }); }   // its flanks: the joints have a depth
      if (!key) G.quad4('stone', P(E(0, a1 + g), 19 * s), P(E(0, a0 - g), 19 * s), P(E(1, a0 - g), 19 * s), P(E(1, a1 + g), 19 * s), N, { vary: 0, keep: true, k: 0.3, uv });
    }
    { const q = F.pt(0, 0, 31.6 * s), b = y + 178 * s, T = { tint: [0.62, 0.62, 0.64], vary: 0.06, keep: true }; G.lathe('white', q[0], q[2], [[9 * s, b], [8 * s, b + 2 * s], [5.6 * s, b + 8 * s], [4.6 * s, b + 14 * s], [2 * s, b + 18 * s], [0, b + 19 * s]], 10, { ...T, sq: Math.abs(N[2]) > 0.5 ? 0.42 : 1 }); const c = F.pt(0, 0, 33 * s); G.lathe('white', c[0], c[2], [[0, b - 4.6 * s], [2.2 * s, b - 2.4 * s], [0, b]], 6, T); }   // the bell on the key stone
    // the two leaves: eight boards, their heads under the arch
    const bw = 57 / 4 * s, yb = y + 8 * s, topAt = (u) => C + Math.sqrt(Math.max(0, 1 - (u / (62 * s)) ** 2)) * 53 * s, B4 = TRIM.timber;
    for (let i = 0; i < 8; i++) {
      const u0 = (i - 4) * bw + 0.5 * s, u1 = (i - 3) * bw - 0.5 * s, w = (2.4 + 1.2 * hash(i, sd)) * s, c = (i * 3) % 4, U = (f) => B4[0] + (c + 0.06 + 0.88 * f) / 4 * (B4[2] - B4[0]), V = (f) => B4[3] - f * (B4[3] - B4[1]), t0 = topAt(u0), t1 = topAt(u1), L = 160 * s;
      G.quad4('timber', F.pt(u0, yb, w), F.pt(u1, yb, w), F.pt(u1, t1, w), F.pt(u0, t0, w), N, { keep: true, vary: 0.2, k: 0.86 + 0.26 * hash(sd, i), tint: [1.02, 0.98, 0.98], uv: [[U(0), V(0)], [U(1), V(0)], [U(1), V((t1 - yb) / L)], [U(0), V((t0 - yb) / L)]] });
      F.box(G, 'white', u1, u1 + 1 * s, yb, Math.min(t0, t1), 0, 1.2 * s, { faces: 'F', tint: [0.05, 0.04, 0.04], vary: 0, keep: true });
    }
    for (const e of [-1, 1]) {
      const X = (u) => e * u * s, L0 = (u0, u1) => (e < 0 ? [X(u1), X(u0)] : [X(u0), X(u1)]);
      for (const [yy, u] of [[34, 56], [94, 56], [138, 52]]) {   // bands and their nails
        const [a, b] = L0(1.4, u); F.box(G, 'white', a, b, y + yy * s, y + (yy + 9.5) * s, 2 * s, 6 * s, { ...OI, faces: 'FTB' });
        for (const nu of [9, 29, 49]) { if (nu > u - 2) continue; const c = [X(nu), y + (yy + 4.75) * s], r = 2.7 * s, K = [[-r, 0], [0, -r], [r, 0], [0, r]].map(([p, q]) => F.pt(c[0] + p, c[1] + q, 6 * s)), t = F.pt(c[0], c[1], 8.6 * s); for (let k = 0; k < 4; k++) { const n = F.vec([-0.6, 0.6, 0.6, -0.6][k], 0, 0.6); n[1] = [-0.5, -0.5, 0.5, 0.5][k]; G.tri('white', K[k], K[(k + 1) % 4], t, n, { ...OI, tint: [0.42, 0.42, 0.46] }); } }
      }
      const rc = [X(17), y + 70 * s], rr = 9.4 * s, pr = (t) => F.pt(rc[0] + Math.cos(t) * rr, rc[1] + Math.sin(t) * rr, (6.4 - 1.6 * Math.sin(t)) * s); for (let k = 0; k < 12; k++) G.tube('white', pr(k * Math.PI / 6), pr((k + 1) * Math.PI / 6), 1.7 * s, 1.7 * s, 5, { ...OI, tint: [0.34, 0.33, 0.36] });   // the ring and the plate it hangs from
      F.box(G, 'white', rc[0] - 4 * s, rc[0] + 4 * s, rc[1] + 6.5 * s, rc[1] + 16 * s, 2 * s, 5.4 * s, { ...OI, faces: 'FLRT' });
    }
    stone(G, F, -56 * s, 56 * s, y, y + 9 * s, W0, 27 * s, sd + 77, { k: 1.06 });
    shadow(G, x, y, z, Math.abs(N[2]) > 0.5 ? 104 * s : 40 * s, Math.abs(N[2]) > 0.5 ? 36 * s : 100 * s, 0.45);
  },
  /**
   * MEND3: spare timbers for the bell frame, stacked crosswise with air between them: six layers of squared oak, sawn ends, a coil of rope on top. It stands where a wooden flight stood that
   * looked like a way up. { w = 88, d = 76: the lengths, h = 70, rot, seed }. ~330 triangles
   */
  beamstack(G, x, y, z, o = {}) {
    const w = o.w ?? 88, d = o.d ?? 76, h = o.h ?? 70, n = 6, lh = h / n, rot = o.rot ?? 0, sd = Math.round(x + z), F = new Frame(x, z, -Math.sin(rot), -Math.cos(rot)), T = TRIM.timber, U = (f) => T[0] + f * (T[2] - T[0]), V = (f) => T[3] - f * (T[3] - T[1]);
    for (let l = 0; l < n; l++) for (let i = 0; i < 3; i++) {
      const al = l % 2 === 0, L = (al ? w : d) * (0.94 + 0.12 * hash(l * 3 + i, sd)), half = 6.4 + 1.2 * hash(i, l + sd), off = (i - 1) * ((al ? d : w) / 2 - 10) + (hash(sd + l, i) - 0.5) * 5, sh = (hash(i + 7, l + sd) - 0.5) * 7, c = (l + i * 3 + sd) % 4, k = 0.86 + 0.3 * hash(sd, l * 5 + i), tint = [[1.02, 0.96, 0.9], [0.84, 0.82, 0.84], [1.1, 0.98, 0.86]][(l + i) % 3], y0 = y + l * lh, y1 = y0 + lh - 0.5, top = l === n - 1;
      const [u0, u1, w0, w1] = al ? [sh - L / 2, sh + L / 2, off - half, off + half] : [off - half, off + half, sh - L / 2, sh + L / 2], side = (e0, e1, f0, f1) => [[U(e0), V(f0)], [U(e0), V(f1)], [U(e1), V(f1)], [U(e1), V(f0)]], long = side((c + 0.08) / 4, (c + 0.92) / 4, 0.02, Math.min(0.98, L / 120)), Q = { tint, k, vary: 0.16, keep: true };
      const E = { tint: [0.94, 0.76, 0.54], k: k * 1.02, vary: 0.05, keep: true }, P = (u, yy, ww) => F.pt(u, yy, ww);   // the sawn ends are pale
      G.quad4(al ? 'timber' : 'white', P(u0, y0, w1), P(u1, y0, w1), P(u1, y1, w1), P(u0, y1, w1), F.n, al ? { ...Q, uv: long } : { ...E, tint: [0.42, 0.31, 0.2] });
      for (const [u, sg] of [[u0, -1], [u1, 1]]) G.quad4(al ? 'white' : 'timber', P(u, y0, sg < 0 ? w0 : w1), P(u, y0, sg < 0 ? w1 : w0), P(u, y1, sg < 0 ? w1 : w0), P(u, y1, sg < 0 ? w0 : w1), F.vec(sg, 0, 0), al ? { ...E, tint: [0.42, 0.31, 0.2] } : { ...Q, k: k * 0.85, uv: long });
      G.quad4('timber', ...(al ? [P(u0, y1, w1), P(u1, y1, w1), P(u1, y1, w0), P(u0, y1, w0)] : [P(u0, y1, w0), P(u0, y1, w1), P(u1, y1, w1), P(u1, y1, w0)]), [0, 1, 0], { ...Q, k: k * (top ? 1.12 : 0.8), uv: long });
      if (!al) for (const ww of [w1 + 0.15]) { const cx = (u0 + u1) / 2, m = (y0 + y1) / 2; for (const r of [4.4, 2.2]) G.poly('white', [0, 1, 2, 3, 4, 5].map((q) => { const a = q * Math.PI / 3 + l; return F.pt(cx + Math.cos(a) * r, m + Math.sin(a) * r * 0.9, ww + (4.4 - r) * 0.05); }), F.n, { ...E, tint: r > 3 ? [0.34, 0.24, 0.15] : [0.46, 0.34, 0.22] }); }   // rings of the wood
    }
    const c = F.pt(-14, 0, 6); for (const [r, yy, a0] of [[14, 1.9, 0], [12.6, 4.8, 0.3], [13.4, 7.6, 0.7]]) for (let i = 0; i < 11; i++) { const p = (j) => { const a = a0 + j * 2 * Math.PI / 11; return [c[0] + Math.cos(a) * r, y + h + yy, c[2] + Math.sin(a) * r * 0.86]; }; G.tube('white', p(i), p(i + 1), 1.9, 1.9, 5, { keep: true, vary: 0.2, tint: [0.42, 0.34, 0.23] }); }
    shadow(G, x, y, z, w * 0.62, d * 0.62, 0.6);
  },
  stairs(G, x, y, z, o = {}) {
    const h = o.h ?? 110, s = h / 110, w = 60 * s, L = 110 * s, n = 8;
    for (let i = 0; i < n; i++) G.box('wood', x - w, y, z - L / 2 + L * i / n, x + w, y + h * (i + 1) / n, z - L / 2 + L * (i + 1) / n, { faces: 'FLRT', vary: 0.3, tint: [0.8, 0.68, 0.6] });
  },
});

// MEND2 The generated bell in its frame: the inner sides of its two posts and half of its clapper wear the wrong part of the painting (a green, torn strip beside the bell; a clapper half of wood). Oak is laid
// over the posts' inner sides, and the clapper (model units: |x| < 9, y 54..86) is left out and made anew in iron.
BAKED_ARGS.bell = (o) => ({ ...o, drop: (mx, my, mz) => Math.abs(mx) < 9 && Math.abs(mz) < 12 && my > 53 && my < 88 });
BAKED_EXTRA.bell = (G, x, y, z, o, s) => {
  if (o.rot) return;
  const T = { tint: [1.1, 1.26, 1.2], vary: 0.14, keep: true };
  for (const e of [-1, 1]) for (const [p, a, q, b, k] of [[20, 41.6, 78, 42, 0.62], [78, 42, 134, 39.6, 0.7]]) { const P = (v, u, d) => [x + e * u * s, y + v * s, z + d * s]; G.quad4('timber', P(p, a, -17), P(p, a, 25), P(q, b, 25), P(q, b, -17), [-e, 0, 0], { ...T, k }); }
  G.lathe('metal', x, z, [[1.5 * s, y + 54 * s], [6 * s, y + 60 * s], [2.6 * s, y + 71 * s], [1.8 * s, y + 92 * s]], 6, { tint: [0.95, 0.9, 0.86], vary: 0.06, flat: true });
};

// The generated cart: the decimated model joins its two thin shafts into one flat wedge (ENV_KIT 17 "still weak"). The wedge's 13 triangles are left out
// (model units: beyond x 27, under y 56) and two tapered shafts are built in their place.
BAKED_ARGS.cart = (o) => ({ ...o, drop: (mx, my) => mx > 27 && my < 56 });
BAKED_EXTRA.cart = (G, x, y, z, o, s) => {
  const fl = o.flip ? -1 : 1, c = Math.cos(o.rot ?? 0), sn = Math.sin(o.rot ?? 0), P = (mx, my, mz) => [x + c * mx * fl * s + sn * mz * s, y + my * s, z - sn * mx * fl * s + c * mz * s];
  for (const mz of [-30, 31]) {
    G.tube('timber', P(18, 47, mz), P(88, 33, mz), 3.3 * s, 2.5 * s, 4, { keep: true, vary: 0.25, tint: [0.78, 0.66, 0.56] });   // 4 sides: the two shafts cost about what the wedge did (Eshville has under 100 triangles to spare)
  }
};

/** names of generated models that take over a code-built prop under another name when the pack has them (build.js FALLBACK goes the other way) */
export const GEN_ALIAS = { stall: 'stall2', wreck: 'wreck2', niche: 'skullwall' };
export { bakedDef, bakedProp };
