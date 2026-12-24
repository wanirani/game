// env kit - props added by the WORLD-2 lane (docs/v2/ENV_KIT.md 18). Same shape as props2.js: PROPS[name](G, x, y, z, o).
// Code-built: the whip ring, the road-bell post, foot bridges, tower faces and timber, bone heaps - shapes that must be exact or change with story flags.
// The crypt furniture (sarcophagus, coffin stack, bone pile, skull wall, candelabrum, chandelier, altar, mourner, crypt door, wooden stairs) has a
// plain code-built stand-in here; when the baked pack holds a generated model of the same name, build.js uses that instead.
import { Frame, hash } from './geo.js';
import { TRIM } from './mats.js';
import { PROPS } from './props.js';
import { bakedDef, bakedProp } from './baked.js';
import { BAKED_ARGS, BAKED_EXTRA } from './props2.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const shadow = (G, x, y, z, rx, rz = rx * 0.62, a = 0.5) => fx(G).shadows.push({ x, y, z, rx, rz, a });
const IRON = [0.46, 0.46, 0.52], RUST = [0.78, 0.44, 0.3], BRONZE = [1.55, 1.08, 0.5], VERDI = [0.62, 0.86, 0.72], WAX = [0.95, 0.9, 0.74], BONE = [1.06, 1.0, 0.86];
export const RING_GLOW = [0.62, 0.86, 1.0];   // the colour of every whip ring (pale bell-silver blue): readable at night in both eras
/** a ring of tube segments in the plane facing the camera (normal -z), centre (x, y, z) */
function torus(G, mat, x, y, z, R, r, seg, o) {
  for (let i = 0; i < seg; i++) { const a = i * 2 * Math.PI / seg, b = (i + 1) * 2 * Math.PI / seg; G.tube(mat, [x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], r, r, 4, { keep: true, ...o }); }
}
/** MEND3: a round ring in one piece (no open corners): its front four strips, -120 .. 120 degrees round the iron from the side that faces the camera. o.glow = [r, g, b]: a light that runs along its front and dies towards the sides (o.gmat: the strips it lies on) */
function ringIn(G, mat, x, y, z, R, r, seg, o) {
  const A = [-2.1, -0.62, 0, 0.62, 2.1], g = o.glow ?? null, nrm = (t, u) => [Math.cos(t) * Math.sin(u), Math.sin(t) * Math.sin(u), -Math.cos(u)];
  const pt = (t, u) => { const n = nrm(t, u); return [x + Math.cos(t) * R + n[0] * r, y + Math.sin(t) * R + n[1] * r, z + n[2] * r]; };
  for (let i = 0; i < seg; i++) {
    const a = i * 2 * Math.PI / seg, b = (i + 1) * 2 * Math.PI / seg;
    for (let j = 0; j < 4; j++) {
      const u = A[j], v = A[j + 1], mid = j === 1 || j === 2, k = (w) => (g ? (w === 0 ? g : Math.abs(w) < 1 ? [g[0] * 0.12, g[1] * 0.12, g[2] * 0.12] : [0, 0, 0]) : [0, 0, 0]);
      G.quad4(mid && g ? o.gmat ?? mat : mat, pt(a, u), pt(b, u), pt(b, v), pt(a, v), nrm((a + b) / 2, (u + v) / 2), { keep: true, vary: 0, tint: mid && g && o.gmat ? o.gtint : o.tint, ns: [nrm(a, u), nrm(b, u), nrm(b, v), nrm(a, v)], ...(g ? { add: [k(u), k(u), k(v), k(v)], fog: mid ? 0.6 : 1 } : {}) });
    }
  }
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
/** MEND3: a pixel of the prop atlas (2048 x 2048) as uv */
const PX = (a, b) => [a / 2048, b / 2048];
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
    ringIn(G, 'metal', x, cy, zr, R, 3.1, 20, lit ? { tint: [0.62, 0.66, 0.78], glow: [c[0] * 0.95, c[1] * 0.95, c[2] * 0.95], gmat: 'white', gtint: [0.15, 0.17, 0.22] } : { tint: IRON });   // the ring itself: thick, readable at 150 px distance; lit: a light runs along its front
    if (lit) {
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
    const n = Math.ceil(L / 10), at = (i, s) => { const f = i / n, a = i * 0.9 + s * 2.0944; return [x + 3 * (1 - f) + Math.cos(a) * r * 0.5, y + L * f, z - 2 * (1 - f) + Math.sin(a) * r * 0.5]; };   // three strands, twisted
    for (let s = 0; s < 3; s++) for (let i = 0; i < n; i++) G.tube('cloth', at(i, s), at(i + 1, s), r * 0.62, r * 0.62, 5, { tint: [0.95 - s * 0.06, 0.82 - s * 0.06, 0.6 - s * 0.05], keep: true, vary: 0.2 });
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
   * MEND3: the charnel shelf on a clean shape (the parts say code: true): the generated one was decimated until its arches ended in thin torn shards, and it stands behind the queen's and Elise's talks.
   * The painting of its front is the same (PX = pixels of the prop atlas), laid on a plinth, a body with three pointed niches in raised frames, a cornice and a slab; behind the arches the painted wall
   * of skulls. Same box: 1.4 h wide (or o.w), 0.4 h deep, flat on top at y + h (candles stand there); x z = its middle. ~470 triangles. { h = 170, w, rot, flip }
   */
  skullwall(G, x, y, z, o = {}) {
    const h = o.h ?? 170, s = h / 170, rot = o.rot ?? 0, F = new Frame(x, z, -Math.sin(rot), -Math.cos(rot)), N = F.n, W0 = -34 * s, W1 = 25 * s, CX = 853, SX = 410 / (o.w ?? 236 * s), SY = 252 / h, X = (px) => (px - CX) / SX, Y = (py) => y + (312 - py) / SY, uv = (px, py) => PX(o.flip ? 2 * CX - px : px, py);
    const Q = { keep: true, vary: 0.06 }, face = (a, b, c, d, w, q) => G.quad4('props', F.pt(X(a), Y(d), w), F.pt(X(b), Y(d), w), F.pt(X(b), Y(c), w), F.pt(X(a), Y(c), w), N, { ...Q, uv: [uv(a, d), uv(b, d), uv(b, c), uv(a, c)], ...q });   // px a..b x c..d (top, bottom) of the painting, upright
    const flat = (a, b, py, w0, w1, r, q) => G.quad4('props', F.pt(X(a), Y(py), w1), F.pt(X(b), Y(py), w1), F.pt(X(b), Y(py), w0), F.pt(X(a), Y(py), w0), [0, 1, 0], { ...Q, uv: [uv(a, r[1]), uv(b, r[1]), uv(b, r[0]), uv(a, r[0])], ...q });
    const flank = (px, c, d, w, q) => { for (const e of [-1, 1]) { const u = X(CX + e * px), f = e < 0 ? W0 : w, b = e < 0 ? w : W0; G.quad4('props', F.pt(u, Y(d), f), F.pt(u, Y(d), b), F.pt(u, Y(c), b), F.pt(u, Y(c), f), F.vec(e, 0, 0), { ...Q, uv: [PX(1067, 145), PX(1098, 145), PX(1098, 86), PX(1067, 86)], ...q }); } };
    face(655, 1051, 268, 312, 34 * s); flat(655, 1051, 268, W1, 34 * s, [255, 265]); flank(198, 268, 312, 34 * s);
    flank(193, 88, 268, W1);
    const a = 46, SP = 137, AP = 97, SILL = 256, R = (a * a + (SP - AP) ** 2) / (2 * a), am = Math.asin((SP - AP) / R), n = 6, arch = (e) => { const L = [[a + e, SILL], [a + e, SP]]; for (let i = 1; i <= n; i++) { const t = am * i / n; L.push([a - R + Math.cos(t) * (R + e), SP - Math.sin(t) * (R + e)]); } L[n + 1][0] = 0; return L; }, I = arch(0), O = arch(8), MX = [733, 855, 974], ED = [660, 794, 914, 1046], WF = W1 + 4 * s, WB = o.back ?? (7 * s);
    face(660, 1046, SILL, 268, W1, { uv: [uv(660, 291), uv(1046, 291), uv(1046, 282), uv(660, 282)] });
    MX.forEach((cx, b) => { for (const e of [-1, 1]) {
      const ed = e < 0 ? ED[b] : ED[b + 1], at = (p, w) => F.pt(X(cx + e * p[0]), Y(p[1]), w), mid = (py, w) => F.pt(X(cx), Y(py), w), edge = (py) => F.pt(X(ed), Y(py), W1), us = (p, i) => uv(ed + (cx + e * p[0] - ed) * 0.7, Math.max(90, p[1] - (i ? 5 : 0)));   // the wall's picture is drawn a little away from the arch: the painted opening is not as regular as this one
      const four = (A, B, C, D, n1, q, U) => (e > 0 ? G.quad4('props', A, B, C, D, n1, { ...Q, ...q, uv: U }) : G.quad4('props', B, A, D, C, n1, { ...Q, ...q, uv: [U[1], U[0], U[3], U[2]] })); let run = 0;
      for (let i = 0; i <= n; i++) {
        const i0 = I[i], i1 = I[i + 1], o0 = O[i], o1 = O[i + 1], tx = e * (i1[0] - i0[0]), ty = i0[1] - i1[1], l = Math.hypot(tx, ty) || 1, inn = F.vec(-e * ty / l, 0, 0), out = F.vec(e * ty / l, 0, 0); inn[1] = e * tx / l; out[1] = -inn[1];
        four(at(o0, W1), edge(o0[1]), edge(o1[1]), at(o1, W1), N, null, [us(o0, i), uv(ed, o0[1]), uv(ed, Math.max(90, o1[1])), us(o1, i)]);
        const r0 = 670 + run + b * 40, r1 = r0 + Math.hypot(o1[0] - o0[0], o1[1] - o0[1]), S = [PX(r0, 75), PX(r0, 63), PX(r1, 63), PX(r1, 75)]; run += r1 - r0;
        four(at(i0, WF), at(o0, WF), at(o1, WF), at(i1, WF), N, { k: 1.2 }, S); four(at(o0, WF), at(o0, W1), at(o1, W1), at(o1, WF), out, { k: 0.8 }, S);
        four(at(i0, WB), at(i0, WF), at(i1, WF), at(i1, WB), inn, { k: i > 2 ? 0.42 : 0.6 }, [PX(1070 + i * 3, 145), PX(1094, 145), PX(1094, 128), PX(1070, 128)]);
        const K = (py) => { const v = 1.02 - 0.62 * Math.max(0, (SILL - py) / (SILL - AP)) ** 1.6; return [v, v, v]; }, k0 = K(i0[1]), k1 = K(i1[1]), ob = { keep: true, vary: 0.12, tile: 92 * s, ua: F.vec(1, 0, 0), va: [0, 1, 0], tint: [0.84, 0.82, 0.78], mul: [k0, k0, k1, k1] };
        if (e > 0) G.quad4('bone', mid(i0[1], WB), at(i0, WB), at(i1, WB), mid(i1[1], WB), N, ob); else G.quad4('bone', at(i0, WB), mid(i0[1], WB), mid(i1[1], WB), at(i1, WB), N, ob);
      }
      four(at(O[n + 1], W1), edge(O[n + 1][1]), edge(80), mid(80, W1), N, null, [uv(cx, 91), uv(ed, 92), uv(ed, 88), uv(cx, 88)]);
    }
      flat(cx - a, cx + a, SILL, WB, W1 + 6 * s, [254, 265]); face(cx - a - 8, cx + a + 8, SILL, SILL + 8, W1 + 6 * s, { uv: [uv(cx - 50, 289), uv(cx + 50, 289), uv(cx + 50, 270), uv(cx - 50, 270)] }); });
    face(655, 1051, 74, 88, W1 + 5 * s); flank(198, 74, 88, W1 + 5 * s); G.quad4('props', F.pt(X(655), Y(88), W1), F.pt(X(1051), Y(88), W1), F.pt(X(1051), Y(88), W1 + 5 * s), F.pt(X(655), Y(88), W1 + 5 * s), [0, -1, 0], { ...Q, k: 0.5, uv: [uv(655, 88), uv(1051, 88), uv(1051, 80), uv(655, 80)] });
    face(653, 1053, 60, 75, 35 * s, { k: 1.1 }); flank(200, 60, 75, 35 * s); flat(653, 1053, 60, W0, 35 * s, [8, 56]);
    const side = Math.abs(N[0]) > 0.5; shadow(G, x, y, z, side ? 44 * s : 222 / SX, side ? 222 / SX : 40 * s, 0.5);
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
   * MEND3: the door of a tomb on a clean shape (code: true, as skullwall): the painting of the generated one laid on two piers of three blocks, a round arch with its key stone (a bell is painted on it),
   * two leaves with raised iron bands, a step - and forged rings in place of the crooked ones of the old mesh. 0.84 h wide, 0.28 h deep, x z = its middle. ~420 triangles. { h = 218, rot }
   */
  cryptdoor(G, x, y, z, o = {}) {
    const h = o.h ?? 218, s = h / 218, rot = o.rot ?? 0, F = new Frame(x, z, -Math.sin(rot), -Math.cos(rot)), N = F.n, W0 = -31 * s, CX = 1422, S = 1.704 / s, X = (px) => (px - CX) / S, Y = (py) => y + (370 - py) / S, P = (px, py, w) => F.pt(X(px), Y(py), w), Q = { keep: true, vary: 0.06 };
    const face = (a, b, c, d, w, q) => G.quad4('props', P(a, d, w), P(b, d, w), P(b, c, w), P(a, c, w), N, { ...Q, uv: [PX(a, d), PX(b, d), PX(b, c), PX(a, c)], ...q });
    const block = (a, b, c, d, w, top) => { face(a, b, c, d, w); const U = [PX(a, d), PX(b, d), PX(b, c), PX(a, c)];
      for (const e of [-1, 1]) { const px = e < 0 ? a : b, f = e < 0 ? W0 : w, g = e < 0 ? w : W0; G.quad4('props', P(px, d, f), P(px, d, g), P(px, c, g), P(px, c, f), F.vec(e, 0, 0), { ...Q, k: 0.8, uv: U }); }
      G.quad4('props', P(a, c, w), P(b, c, w), P(b, c, W0), P(a, c, W0), [0, 1, 0], { ...Q, uv: [PX(a + 2, top[1]), PX(b - 2, top[1]), PX(b - 2, top[0]), PX(a + 2, top[0])] }); };
    block(1277, 1333, 314, 370, 31 * s, [302, 312]); block(1517, 1568, 314, 370, 31 * s, [302, 312]); block(1281, 1328, 183, 314, 24 * s, [188, 236]); block(1520, 1564, 183, 314, 24 * s, [188, 236]); block(1277, 1335, 162, 183, 29 * s, [165, 180]); block(1513, 1567, 162, 183, 29 * s, [165, 180]);
    // the arch
    const E = (a, b, t) => [CX + (a < 100 ? 2 : 0) - Math.cos(t) * a, 162 - Math.sin(t) * b], n = 14, wa = 24 * s;
    for (let i = 0; i < n; i++) {
      const t0 = Math.PI * i / n, t1 = Math.PI * (i + 1) / n, i0 = E(88, 82, t0), i1 = E(88, 82, t1), o0 = E(141, 125, t0), o1 = E(141, 125, t1), u0 = E(152, 146, t0), u1 = E(152, 146, t1), v0 = E(96, 90, t0), v1 = E(96, 90, t1), tm = (t0 + t1) / 2, nn = F.vec(-Math.cos(tm), 0, 0), ni = F.vec(Math.cos(tm), 0, 0); nn[1] = Math.sin(tm); ni[1] = -nn[1]; const p = (q, w) => P(q[0], q[1], w), U = (q) => PX(q[0], q[1]);
      G.quad4('props', p(i1, wa), p(i0, wa), p(o0, wa), p(o1, wa), N, { ...Q, uv: [U(i1), U(i0), U(o0), U(o1)] });
      G.quad4('props', p(o0, wa), p(o1, wa), p(o1, W0), p(o0, W0), nn, { ...Q, uv: [U(o0), U(o1), U(u1), U(u0)] }); G.quad4('props', p(i0, 0), p(i1, 0), p(i1, wa), p(i0, wa), ni, { ...Q, k: 0.5, uv: [U(v0), U(v1), U(i1), U(i0)] });
    }
    { const wk = 31 * s, K = [[1404, 84], [1440, 84], [1453, 37], [1396, 37]], T = [[1450, 6], [1393, 6]], u = ([a, b]) => PX(a, b), p = ([a, b], w) => P(a, b, w);   // the key stone
      G.quad4('props', ...K.map((q) => p(q, wk)), N, { ...Q, k: 1.08, uv: K.map(u) }); G.quad4('props', p(K[3], wk), p(K[2], wk), p(K[2], W0), p(K[3], W0), [0, 1, 0], { ...Q, uv: [u(K[3]), u(K[2]), u(T[0]), u(T[1])] });
      for (const [a, b, e] of [[K[0], K[3], -1], [K[1], K[2], 1]]) { const m = F.vec(e, 0, 0); m[1] = -0.25; G.quad4('props', p(a, 10 * s), p(a, wk), p(b, wk), p(b, 10 * s), m, { ...Q, k: 0.66, uv: [PX(1412, 34), PX(1430, 34), PX(1430, 10), PX(1412, 10)] }); }
      G.quad4('props', p(K[0], 0), p(K[1], 0), p(K[1], wk), p(K[0], wk), [0, -1, 0], { ...Q, k: 0.42, uv: [PX(1410, 30), PX(1440, 30), PX(1440, 12), PX(1410, 12)] }); }
    // the leaves (the boards behind the old rings are drawn from the clean boards above them), the bands, the rings, the step
    const wd = 3 * s, wi = 6.4 * s, OI = { tint: [0.26, 0.25, 0.27], vary: 0.05, keep: true };
    face(1326, 1520, 294, 332, wd); G.quad4('props', P(1326, 267, wd), P(1520, 267, wd), P(1520, 191, wd), P(1326, 191, wd), N, { ...Q, uv: [PX(1341, 165), PX(1505, 165), PX(1505, 138), PX(1341, 138)] }); face(1326, 1520, 136, 167, wd, { uv: [PX(1341, 165), PX(1505, 165), PX(1505, 138), PX(1341, 138)] }); face(1326, 1520, 78, 113, wd);
    for (const [c, d] of [[267, 294], [167, 191], [113, 136]]) { const a = d < 140 ? 1339 : 1328, b = d < 140 ? 1512 : 1519; face(a, b, c, d, wi); for (const [py, sg] of [[c, 1], [d, -1]]) G.quad4('props', P(a, py, sg > 0 ? wi : wd), P(b, py, sg > 0 ? wi : wd), P(b, py, sg > 0 ? wd : wi), P(a, py, sg > 0 ? wd : wi), [0, sg, 0], { ...Q, k: sg > 0 ? 1.3 : 0.5, uv: [PX(a, c + 6), PX(b, c + 6), PX(b, c + 4), PX(a, c + 4)] }); }
    for (const cx of [1390, 1450]) {
      const ca = X(cx), cy = Y(231), rr = 10 * s, pr = (t) => F.pt(ca + Math.cos(t) * rr, cy + Math.sin(t) * rr, (7.6 - 1.8 * Math.sin(t)) * s); for (let k = 0; k < 14; k++) G.tube('white', pr((k - 0.09) * Math.PI / 7), pr((k + 1.09) * Math.PI / 7), (1.9 - 0.3 * Math.sin((k + 0.5) * Math.PI / 7)) * s, (1.9 - 0.3 * Math.sin((k + 0.5) * Math.PI / 7)) * s, 6, { ...OI, tint: [0.27, 0.258, 0.262], k: 1.05 + 0.5 * Math.cos((k + 0.5) * Math.PI / 7 - 2.2) });   // worn thick and bright where hands take it, the light from the upper left
      F.box(G, 'white', ca - 4.6 * s, ca + 4.6 * s, cy + 7 * s, cy + 17 * s, wd, 6 * s, { ...OI, faces: 'FLRT', tint: [0.2, 0.19, 0.205] }); F.box(G, 'white', ca - 2 * s, ca + 2 * s, cy + 8 * s, cy + 13 * s, 6 * s, 9 * s, { ...OI, faces: 'FLRTB' });
    }
    face(1333, 1517, 352, 370, 28 * s); G.quad4('props', P(1333, 352, 28 * s), P(1517, 352, 28 * s), P(1517, 352, 0), P(1333, 352, 0), [0, 1, 0], { ...Q, uv: [PX(1340, 350), PX(1512, 350), PX(1512, 331), PX(1340, 331)] });
    face(1326, 1520, 332, 352, wd, { k: 0.5 });
    const side = Math.abs(N[0]) > 0.5; shadow(G, x, y, z, side ? 40 * s : 104 * s, side ? 100 * s : 36 * s, 0.45);
  },
  /**
   * MEND3: spare timbers for the bell frame, stacked crosswise with air between them: six layers of squared oak, sawn ends, a coil of rope on top. It stands where a wooden flight stood that
   * looked like a way up. { w = 88, d = 76: the lengths, h = 70, rot, seed }. ~330 triangles
   */
  beamstack(G, x, y, z, o = {}) {
    const w = o.w ?? 88, d = o.d ?? 76, h = o.h ?? 70, n = 6, lh = h / n, rot = o.rot ?? 0, sd = Math.round(x + z), F = new Frame(x, z, -Math.sin(rot), -Math.cos(rot)), T = TRIM.timber, U = (f) => T[0] + f * (T[2] - T[0]), V = (f) => T[3] - f * (T[3] - T[1]);
    for (let l = 0; l < n; l++) for (let i = 0; i < 3; i++) {
      const al = l % 2 === 0, L = (al ? w : d) * (0.94 + 0.12 * hash(l * 3 + i, sd)), half = 6.4 + 1.2 * hash(i, l + sd), off = (i - 1) * ((al ? d : w) / 2 - 10) + (hash(sd + l, i) - 0.5) * 5, sh = (hash(i + 7, l + sd) - 0.5) * 7, c = (l + i * 3 + sd) % 4, k = 0.86 + 0.3 * hash(sd, l * 5 + i), tint = [[0.62, 0.6, 0.6], [0.5, 0.52, 0.56], [0.7, 0.64, 0.6]][(l + i) % 3], y0 = y + l * lh, y1 = y0 + lh - 0.5, top = l === n - 1;
      const [u0, u1, w0, w1] = al ? [sh - L / 2, sh + L / 2, off - half, off + half] : [off - half, off + half, sh - L / 2, sh + L / 2], side = (e0, e1, f0, f1) => [[U(e0), V(f0)], [U(e0), V(f1)], [U(e1), V(f1)], [U(e1), V(f0)]], long = side((c + 0.08) / 4, (c + 0.92) / 4, 0.02, Math.min(0.98, L / 120)), Q = { tint, k, vary: 0.16, keep: true };
      const E = { tint: [0.94, 0.76, 0.54], k: k * 1.02, vary: 0.05, keep: true }, P = (u, yy, ww) => F.pt(u, yy, ww);   // the sawn ends are pale
      G.quad4(al ? 'timber' : 'white', P(u0, y0, w1), P(u1, y0, w1), P(u1, y1, w1), P(u0, y1, w1), F.n, al ? { ...Q, uv: long } : { ...E, tint: [0.3, 0.235, 0.165] });
      for (const [u, sg] of [[u0, -1], [u1, 1]]) G.quad4(al ? 'white' : 'timber', P(u, y0, sg < 0 ? w0 : w1), P(u, y0, sg < 0 ? w1 : w0), P(u, y1, sg < 0 ? w1 : w0), P(u, y1, sg < 0 ? w0 : w1), F.vec(sg, 0, 0), al ? { ...E, tint: [0.3, 0.235, 0.165] } : { ...Q, k: k * 0.85, uv: long });
      G.quad4('timber', ...(al ? [P(u0, y1, w1), P(u1, y1, w1), P(u1, y1, w0), P(u0, y1, w0)] : [P(u0, y1, w0), P(u0, y1, w1), P(u1, y1, w1), P(u1, y1, w0)]), [0, 1, 0], { ...Q, k: k * (top ? 1.12 : 0.8), uv: long });
      if (!al) for (const ww of [w1 + 0.15]) { const cx = (u0 + u1) / 2, m = (y0 + y1) / 2; for (const r of [4.4, 2.2]) G.poly('white', [0, 1, 2, 3, 4, 5].map((q) => { const a = q * Math.PI / 3 + l; return F.pt(cx + Math.cos(a) * r, m + Math.sin(a) * r * 0.9, ww + (4.4 - r) * 0.05); }), F.n, { ...E, tint: r > 3 ? [0.24, 0.18, 0.12] : [0.34, 0.265, 0.185] }); }   // rings of the wood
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

// MEND3 Statues from close by: the generated figures were decimated to 640 .. 760 triangles, and in the talks beside them their shoulders, chins and wings are splinters. Here the same mesh is relaxed (its
// splinters are drawn back among their neighbours without losing volume), its normals are made anew and, with `fine`, every triangle becomes four on a smooth surface (Loop). What stands under the figure
// (its plinth: below `keep` of the model's height) keeps its edges. The parts say code: true with the solid of the pack written out.
const V3 = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
function sculpt(V, I, y0, h, keep, fine, relax) {
  const nv = V.length / 8, W = new Int32Array(nv), M = new Map(), P = []; for (let i = 0; i < nv; i++) { const q = i * 8, k = Math.round(V[q] * 50) + ',' + Math.round(V[q + 1] * 50) + ',' + Math.round(V[q + 2] * 50); let w = M.get(k); if (w === undefined) { M.set(k, w = P.length / 3); P.push(V[q], V[q + 1], V[q + 2]); } W[i] = w; }
  let p = Float64Array.from(P); const n = p.length / 3, B = Array.from({ length: n }, () => new Set()), free = new Float32Array(n); for (let t = 0; t < I.length; t += 3) for (let j = 0; j < 3; j++) { const a = W[I[t + j]], b = W[I[t + (j + 1) % 3]]; if (a !== b) { B[a].add(b); B[b].add(a); } }
  for (let i = 0; i < n; i++) { const f = ((p[i * 3 + 1] - y0) / h - keep) / 0.06; free[i] = f < 0 ? 0 : f > 1 ? 1 : f; }
  for (const lam of relax) { const q = Float64Array.from(p); for (let i = 0; i < n; i++) { if (!free[i] || !B[i].size) continue; for (let k = 0; k < 3; k++) { let m = 0; for (const b of B[i]) m += p[b * 3 + k]; q[i * 3 + k] += lam * free[i] * (m / B[i].size - p[i * 3 + k]); } } p = q; }
  let U = [], T = I, WW = W, vn = []; for (let i = 0; i < nv; i++) { U.push(V[i * 8 + 6], V[i * 8 + 7]); vn.push(V[i * 8 + 3], V[i * 8 + 4], V[i * 8 + 5]); }
  if (fine) {
    const ek = (a, b) => (a < b ? a * n + b : b * n + a), op = new Map(); for (let t = 0; t < I.length; t += 3) for (let j = 0; j < 3; j++) { const a = W[I[t + j]], b = W[I[t + (j + 1) % 3]], c = W[I[t + (j + 2) % 3]], k = ek(a, b); let o = op.get(k); if (!o) op.set(k, o = []); o.push(c); }
    const N = [], em = new Map(); for (let i = 0; i < n; i++) { const m = B[i].size, be = m === 3 ? 3 / 16 : m ? 3 / (8 * m) : 0, f = free[i]; for (let k = 0; k < 3; k++) { let u = 0; for (const b of B[i]) u += p[b * 3 + k]; N.push(p[i * 3 + k] * (1 - f) + f * (p[i * 3 + k] * (1 - m * be) + u * be)); } }
    const mid = (a, b) => { const k = ek(a, b); let e = em.get(k); if (e === undefined) { e = N.length / 3; em.set(k, e); const o = op.get(k), f = Math.min(free[a], free[b]); for (let c = 0; c < 3; c++) { const l = (p[a * 3 + c] + p[b * 3 + c]) / 2, q = o.length === 2 ? l * 0.75 + (p[o[0] * 3 + c] + p[o[1] * 3 + c]) / 8 : l; N.push(l + f * (q - l)); } } return e; };
    const vm = new Map(), T2 = []; WW = Array.from(W); const vmid = (i, j) => { const k = i < j ? i * nv + j : j * nv + i; let e = vm.get(k); if (e === undefined) { e = WW.length; vm.set(k, e); WW.push(mid(W[i], W[j])); U.push((U[i * 2] + U[j * 2]) / 2, (U[i * 2 + 1] + U[j * 2 + 1]) / 2); for (let c = 0; c < 3; c++) vn.push((vn[i * 3 + c] + vn[j * 3 + c]) / 2); } return e; };
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; if (W[a] === W[b] || W[b] === W[c] || W[a] === W[c]) continue; const x = vmid(a, b), y = vmid(b, c), z = vmid(c, a); T2.push(a, x, z, x, b, y, z, y, c, x, y, z); }
    p = Float64Array.from(N); T = T2;
  }
  const nn = new Float64Array(p.length); for (let t = 0; t < T.length; t += 3) { const a = V3(p, WW[T[t]]), b = V3(p, WW[T[t + 1]]), c = V3(p, WW[T[t + 2]]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) nn[WW[T[t + j]] * 3 + k] += x[k]; }
  const O = new Float32Array(WW.length * 8); for (let i = 0; i < WW.length; i++) { const w = WW[i], f = Math.max(0, Math.min(1, ((p[w * 3 + 1] - y0) / h - keep) / 0.06)), l = Math.hypot(nn[w * 3], nn[w * 3 + 1], nn[w * 3 + 2]) || 1; for (let k = 0; k < 3; k++) { O[i * 8 + k] = p[w * 3 + k]; O[i * 8 + 3 + k] = vn[i * 3 + k] * (1 - f) + f * nn[w * 3 + k] / l; } O[i * 8 + 6] = U[i * 2]; O[i * 8 + 7] = U[i * 2 + 1]; }
  return [O, T.length > 65535 * 3 ? T : Uint16Array.from(T)];
}
// MEND3 the altar's stone is the generated one; what lay on it (two candles and a book, melted into splinters) is made here: thick candles in iron saucers and a closed book with a clasp. The wicks are where candleSpots has them
const HANDALTAR = PROPS.altar;
function cleanAltar(G, x, y, z, o = {}) {
  const d = bakedDef('altar'); if (!d) return HANDALTAR(G, x, y, z, o);
  bakedProp(G, 'altar', x, y, z, { ...o, drop: (a, b) => b > 81.6 });
  const s = (o.h ?? d.h) / d.h, T = y + 80.4 * s, lit = o.lit !== false, WX = { tint: [0.92, 0.85, 0.68], vary: 0, k: lit ? 1.25 : 0.95 };
  G.quad4('props', [x - 60 * s, T - 0.7 * s, z - 27 * s], [x + 60 * s, T - 0.7 * s, z - 27 * s], [x + 60 * s, T - 0.7 * s, z + 32 * s], [x - 60 * s, T - 0.7 * s, z + 32 * s], [0, 1, 0], { keep: true, vary: 0, uv: [PX(1829, 1258), PX(1919, 1258), PX(1919, 1215), PX(1829, 1215)] });   // under the slab: closes what the splinters leave open
  for (const m of [-1, 1]) {
    const cx = x + m * 47 * s, e = m < 0 ? 0 : 0.7;
    G.lathe('metal', cx, z, [[10.5 * s, T - 0.4], [12.5 * s, T + 2.6 * s], [6 * s, T + 1.6 * s]], 10, { tint: [0.5, 0.48, 0.48], vary: 0.1, k: 1.1 });
    G.lathe('white', cx, z, [[7.6 * s, T + 1.2 * s], [6.6 * s, T + 4 * s], [5.8 * s, T + 9 * s], [5.6 * s, T + 21.6 * s], [4.6 * s, T + 23 * s]], 10, { ...WX, cap: true });
    for (let i = 0; i < 4; i++) { const a = e + i * 1.7, r = 5.7 * s, px = cx + Math.cos(a) * r, pz = z + Math.sin(a) * r, l = (7 + 9 * hash(i, m + 3)) * s; G.tube('white', [px, T + 21.8 * s, pz], [px + Math.cos(a) * 0.5 * s, T + 21.8 * s - l, pz + Math.sin(a) * 0.5 * s], 0.9 * s, 1.5 * s, 4, WX); }   // wax run down its side
  }
  const c = Math.cos(0.12), n = Math.sin(0.12), B = (u, v, w) => [x - 5 * s + (c * u + n * w) * s, T + v * s, z - 0.5 * s + (-n * u + c * w) * s], slab = (mat, u, w0, w1, v0, v1, q) => {
    G.quad4(mat, B(-u, v1, w0), B(u, v1, w0), B(u, v1, w1), B(-u, v1, w1), [0, 1, 0], q); G.quad4(mat, B(-u, v0, w0), B(u, v0, w0), B(u, v1, w0), B(-u, v1, w0), [-n, 0, -c], q);
    G.quad4(mat, B(u, v0, w0), B(u, v0, w1), B(u, v1, w1), B(u, v1, w0), [c, 0, -n], { ...q, keep: true }); G.quad4(mat, B(-u, v0, w1), B(-u, v0, w0), B(-u, v1, w0), B(-u, v1, w1), [-c, 0, n], { ...q, keep: true }); };
  const L = { tint: [0.34, 0.2, 0.15], vary: 0.06 }, M = { tint: [0.78, 0.66, 0.42], vary: 0 };
  slab('wood', 17.4, -13.6, 14.8, 0, 1.6, L); slab('white', 16.2, -12.6, 14, 1.6, 6.8, { tint: [0.6, 0.53, 0.4], vary: 0 }); slab('wood', 17.4, -13.6, 14.8, 6.8, 8.4, L);
  for (const u of [-9, 9]) { G.quad4('metal', B(u - 1.6, 0, -14), B(u + 1.6, 0, -14), B(u + 1.6, 8.6, -14), B(u - 1.6, 8.6, -14), [-n, 0, -c], M); G.quad4('metal', B(u - 1.6, 8.65, -14), B(u + 1.6, 8.65, -14), B(u + 1.6, 8.65, -7), B(u - 1.6, 8.65, -7), [0, 1, 0], M); }
}
// `shade`: triangles it accepts (middle, in the model's units) lie in deep shade: the mourner's face came out of the machine as a handful of splinters, so its hood is dark inside, as such weepers are often carved
const FIGURE = (name, keep, relax = [0.4, -0.3, 0.36, -0.3], shade = null) => (G, x, y, z, o = {}) => {
  const d = bakedDef(name); if (!d) return PROPS.statue(G, x, y, z, o);
  const h = o.h ?? d.h, g = Object.create(G); g.mesh = (mat, V, I, q) => { const [A, B] = sculpt(V, I, y - (o.sink ?? 0), h, keep, o.fine, relax); if (!shade) return void G.mesh(mat, A, B, q);
    const s = h / d.h, f = o.flip ? -1 : 1, c = Math.cos(o.rot ?? 0), n = Math.sin(o.rot ?? 0), J = [[], []]; for (let t = 0; t < B.length; t += 3) { let u = 0, v = 0, w = 0, ny = 0; for (let k = 0; k < 3; k++) { const p = B[t + k] * 8; u += A[p] - x; v += A[p + 1] - y; w += A[p + 2] - z; ny += A[p + 4]; } J[shade((c * u - n * w) * f / s / 3, v / s / 3, (n * u + c * w) / s / 3, ny / 3) ? 1 : 0].push(B[t], B[t + 1], B[t + 2]); }
    G.mesh(mat, A, Uint16Array.from(J[0]), q); G.mesh(mat, A, Uint16Array.from(J[1]), { ...q, k: (q.k ?? 1) * 0.2 }); };
  bakedProp(g, name, x, y, z, o);
};
/** the hay bales drawn `ox` beside their solid (the solid's place is frozen, and in the street of Eshville they lay round the foot of a lamp post) */
const bales = (G, x, y, z, o = {}) => PROPS.hay(G, x + (o.ox ?? 0), y, z, o);
Object.assign(PROPS, { bales, gargoyle: FIGURE('gargoyle', 0.4), angel: FIGURE('angel', 0.22, []), mourner: FIGURE('mourner', 0.2, undefined, (a, b, e, ny) => Math.abs(a - 1) < (ny < 0.12 ? 12.5 : 11.5 - Math.max(0, b - 179) * 0.7) && b > 172.5 && b < 191 && e > -21 && e < 4), altar: cleanAltar });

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
